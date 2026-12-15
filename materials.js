import * as THREE from 'three';
import {BIO,CAUS,CAUSTIC,GLNOISE,TIME} from './scene.js';
import {DETAIL,fbm} from './util.js';
import {H} from './island.js';

const STONEFN=`
float sh3(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*15731.743);}
float vor2(vec2 p){vec2 i=floor(p),f=fract(p);float d1=8.,d2=8.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 g=vec2(x,y),o=vec2(sh3(i+g),sh3(i+g+7.7));float d=length(g+o-f);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return d2-d1;}

/* Avatar-style night glow: colour zones drift across the reef, spots and tips light up, slow waves of light pass through */
vec3 neonCol(vec2 p){float z=nz(p*.045+7.3)*1.6+nz(p*.11)*.5;
  vec3 a=vec3(.1,.95,1.),b=vec3(.55,.3,1.),c=vec3(1.,.25,.85),d=vec3(.2,1.,.6);
  return z<.55?mix(d,a,smoothstep(.3,.55,z)):z<.95?mix(a,b,smoothstep(.55,.95,z)):mix(b,c,smoothstep(.95,1.3,z));}
float bioPulse(vec3 p){return .65+.35*sin(uTime*1.3-length(p.xz)*.12+nz(p.xz*.05)*6.);}
`;
export function seaMat(mat,mode='none',amt=1,front=false){amt=(+amt).toFixed(2);
  mat.onBeforeCompile=sh=>{sh.uniforms.uTime=TIME;sh.uniforms.uCaus=CAUS;sh.uniforms.uBio=BIO;
    sh.vertexShader='uniform float uTime;varying vec3 vWP;varying float vH;\n'+sh.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vH=clamp(position.y*${mode==='coral'?'.5':mode==='glow'?'1.':'.1'},0.,1.);
      vec4 ip=vec4(0.,0.,0.,1.);
      #ifdef USE_INSTANCING
        ip=instanceMatrix*ip;
      #endif
      ${mode==='kelp'?`float kk=max(position.y,0.);transformed.x+=sin(uTime*.8+ip.x*.2+kk*.32)*kk*.07*${amt};transformed.z+=cos(uTime*.6+ip.z*.2+kk*.28)*kk*.05*${amt};`:
        mode==='fan'?`transformed.z+=sin(uTime*1.1+ip.x*.3)*position.y*.1*${amt};`:''}
      #ifdef USE_INSTANCING
        vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        vWP=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif`);
    let f=sh.fragmentShader;if(front)f=f.replace(/gl_FrontFacing/g,'true');
    if(mode==='stone')f=f.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 sWN=normalize(cross(dFdx(vWP),dFdy(vWP)));vec3 sAN=abs(sWN);
      bool sTop=sAN.y>max(sAN.x,sAN.z);
      vec2 sT=normalize(vec2(-sWN.z,sWN.x)+1e-5);vec2 sUV=sTop?vWP.xz:vec2(dot(vWP.xz,sT),vWP.y);
      {float l=dot(diffuseColor.rgb,vec3(.3,.55,.15));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(l)*vec3(1.08,1.,.86),.55);}
      /* masonry: offset courses on walls, square slabs on floors */
      vec2 sB=sTop?sUV*.75:sUV*vec2(.85,1.45);sB.x+=sTop?0.:step(1.,mod(floor(sB.y),2.))*.5;
      vec2 sF=fract(sB);float sE=min(min(sF.x,1.-sF.x)/(sTop?.75:.85),min(sF.y,1.-sF.y)/(sTop?.75:1.45));
      float sMortar=1.-smoothstep(.012,.045,sE);
      diffuseColor.rgb*=.86+.24*sh3(floor(sB)+.5);
      diffuseColor.rgb*=1.-.38*sMortar;
      /* weathering: pitting, cracks that wander across blocks, chipped corners */
      float sPit=fb3(sUV*2.3);diffuseColor.rgb*=.82+.3*sPit;
      float sCrk=1.-smoothstep(.0,.045,vor2(sUV*.55+fb3(sUV*.4)*1.3));sCrk*=smoothstep(.48,.62,nz(sUV*.18+3.1));
      float sLine=1.-smoothstep(.0,.02,abs(fb(sUV*.22+vec2(5.,1.))-.5));sLine*=smoothstep(.5,.7,nz(sUV*.09));
      diffuseColor.rgb*=1.-.75*max(sCrk,sLine);
      /* algae: carpets on top faces, green-brown streaks running down the walls, thicker near the seabed */
      float sAlg=smoothstep(.42,.7,fb(sUV*.35+9.))*smoothstep(.35,.85,sWN.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.22,.42,.2),vec3(.36,.5,.18),nz(sUV*3.)),sAlg*.85);
      float sDrip=smoothstep(.55,.85,nz(vec2(sUV.x*3.2,vWP.y*.22+nz(vec2(sUV.x*.7,0.))*2.)))*(1.-sAN.y);
      float sLow=1.-smoothstep(.0,.5,vH);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.32,.2),clamp(sDrip*.55+sLow*.35*nz(sUV*1.7),0.,.8));
      /* barnacles and pale encrusting speckle */
      vec2 sQ=sUV*20.,sQf=fract(sQ)-.5;float sSp=smoothstep(.22,.1,length(sQf-(vec2(sh3(floor(sQ)),sh3(floor(sQ)+1.7))-.5)*.5))*step(.86,sh3(floor(sQ)+4.2));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.84,.74),sSp*.45*(1.-sAlg));
      vec2 sG=sUV*7.,sGf=fract(sG)-.5;float sGlowSpot=smoothstep(.16,.02,length(sGf-(vec2(sh3(floor(sG)+3.),sh3(floor(sG)+9.1))-.5)*.6))*step(.8,sh3(floor(sG)+5.5))*max(sAlg,sDrip*.7);`);
    sh.fragmentShader='uniform float uTime,uCaus,uBio;varying vec3 vWP;varying float vH;\n'+GLNOISE+CAUSTIC+STONEFN+'\n'+f.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=caus(vWP.xz)*uCaus*smoothstep(-40.,-.2,vWP.y)*(1.-smoothstep(-.2,.3,vWP.y))*vec3(.5,.72,.68)*diffuseColor.rgb*1.6;
      float nt=smoothstep(.25,1.,uBio);
      ${mode==='coral'?`{vec3 nc=mix(neonCol(vWP.xz),diffuseColor.rgb*1.3,.3);float sp=smoothstep(.62,.8,nz(vWP.xy*4.1+vWP.z*3.3));
        totalEmissiveRadiance+=diffuseColor.rgb*vH*vH*uBio*.35+nc*(vH*vH*1.5+sp*.9+.12)*bioPulse(vWP)*nt*1.5;}`:
      mode==='fan'?`{vec3 nc=neonCol(vWP.xz+20.);float vein=smoothstep(.7,.95,nz(vWP.xy*6.+vWP.z*5.));totalEmissiveRadiance+=nc*(.25+vein*1.4)*bioPulse(vWP)*nt*1.3;}`:
      mode==='kelp'?`{float tip=smoothstep(.55,1.,fract(vWP.y*.33+nz(vWP.xz*.3)));totalEmissiveRadiance+=mix(vec3(.15,1.,.7),vec3(.3,.6,1.),nz(vWP.xz*.08))*(tip*tip*.9+.06)*bioPulse(vWP)*nt*${amt};}`:
      mode==='brain'?`{vec3 nc=neonCol(vWP.xz-11.);float gr=smoothstep(.5,.75,abs(sin(nz(vWP.xz*2.)*9.+vWP.y*6.)));totalEmissiveRadiance+=nc*(.15+gr*.9)*bioPulse(vWP)*nt*1.2;}`:
      mode==='stone'?`totalEmissiveRadiance+=mix(vec3(.15,1.,.9),vec3(.5,.45,1.),nz(vWP.xz*.07))*sGlowSpot*nt*1.6*bioPulse(vWP);`:
      mode==='glow'?'totalEmissiveRadiance+=diffuseColor.rgb*(.35+uBio*1.2);':''}`)};
  return mat}
export const seaLam=(o={},mode,amt,front)=>seaMat(new THREE.MeshLambertMaterial(Object.assign({vertexColors:true},o)),mode,amt,front);
export function seaScatter(n,test,tries=40,rmax=445){n=Math.round(n*DETAIL);const out=[];let t=0;
  while(out.length<n&&t<n*tries){t++;const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*rmax;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,h=H(x,z);if(test(x,z,h))out.push([x,h,z])}return out}
export const reef=(x,z)=>fbm(x*.03+17,z*.03-4,3);
export function nearAny(x,z,list,r){for(const s of list)if(Math.hypot(x-s.x,z-s.z)<r+(s.r||0))return true;return false}
