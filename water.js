import * as THREE from 'three';
import {MOBILE,clamp} from '../core/util.js';
import {H} from './island.js';
import {FOG,FOGD,GLNOISE,TIME,W} from '../engine/scene.js';

export const HT=256,htData=new Uint8Array(HT*HT*4);
export let water;
export function makeWater(){
  for(let j=0;j<HT;j++)for(let i=0;i<HT;i++){const x=i/(HT-1)*560-280,z=j/(HT-1)*560-280,v=clamp((H(x,z)+20)/25,0,1)*255;const k=(j*HT+i)*4;htData[k]=htData[k+1]=htData[k+2]=v;htData[k+3]=255}
  const tex=new THREE.DataTexture(htData,HT,HT,THREE.RGBAFormat);tex.magFilter=tex.minFilter=THREE.LinearFilter;tex.needsUpdate=true;
  const rings=MOBILE?110:150,segs=MOBILE?120:180,pos=[0,0,0],idx=[],gr=MOBILE?1.075:1.058;
  for(let i=1;i<=rings;i++){const r=.9*(Math.pow(gr,i)-1);for(let k=0;k<segs;k++){const a=k/segs*Math.PI*2;pos.push(Math.cos(a)*r,0,Math.sin(a)*r)}}
  for(let k=0;k<segs;k++)idx.push(0,1+(k+1)%segs,1+k);
  for(let i=1;i<rings;i++)for(let k=0;k<segs;k++){const a=1+(i-1)*segs+k,b=1+(i-1)*segs+(k+1)%segs,c=1+i*segs+k,d=1+i*segs+(k+1)%segs;idx.push(a,b,d,a,d,c)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const WAVES=`const int NW=5;
  vec4 WV[5];void setW(){WV[0]=vec4(normalize(vec2(1.,.55)),24.,.30);WV[1]=vec4(normalize(vec2(.75,-1.)),14.,.24);WV[2]=vec4(normalize(vec2(-.45,1.)),8.5,.2);WV[3]=vec4(normalize(vec2(.25,.95)),5.,.16);WV[4]=vec4(normalize(vec2(-.9,-.3)),3.2,.12);}
  float depthAt(vec2 p){vec2 t=(p+280.)/560.;if(t.x<0.||t.y<0.||t.x>1.||t.y>1.)return 20.;return max(0.,-(texture2D(uHt,t).r*25.-20.));}`;
  water=new THREE.Mesh(g,new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,side:THREE.DoubleSide,
  uniforms:{uTime:TIME,uSun:W.light,uSunCol:W.lightCol,uDeep:W.deep,uShal:W.shal,uSky:W.skyRef,uFog:{value:FOG},uDen:FOGD,uHt:{value:tex},uNight:W.night,uAmp:{value:.42}},
  vertexShader:`uniform float uTime,uAmp;uniform sampler2D uHt;varying vec3 vW;varying float vA,vCrest;${WAVES}
   void main(){setW();vec4 w=modelMatrix*vec4(position,1.);vec2 p=w.xz;
    float dist=length(p-cameraPosition.xz);float dep=depthAt(p);
    float amp=uAmp*(1.-smoothstep(90.,260.,dist))*smoothstep(.15,4.5,dep);vA=amp;
    vec3 o=vec3(0.);for(int i=0;i<NW;i++){float k=6.2832/WV[i].z,c=sqrt(9.8/k),f=k*(dot(WV[i].xy,p)-c*uTime),a=WV[i].w/k*amp;
      o.xz+=WV[i].xy*a*cos(f)*.8;o.y+=a*sin(f);}
    w.xyz+=o;vW=w.xyz;vCrest=o.y/(uAmp*1.4+.001);gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uTime,uDen,uNight;uniform vec3 uSun,uSunCol,uDeep,uShal,uSky,uFog;uniform sampler2D uHt;varying vec3 vW;varying float vA,vCrest;${GLNOISE}${WAVES}
   void main(){setW();vec2 p=vW.xz;float depth=depthAt(p);
    if(!gl_FrontFacing){vec3 V=normalize(cameraPosition-vW);float up=clamp(-V.y,0.,1.),dist=length(cameraPosition-vW);
      float win=smoothstep(.5,.82,up);float rp=nz(p*1.4+uTime*.5)*nz(p*.7-uTime*.3);
      vec3 c=mix(uFog*1.25,uSky*1.15+vec3(.12,.2,.2),win)+vec3(.7,.9,.9)*pow(rp,2.)*win*.7;
      c+=uSunCol*pow(max(dot(-V,uSun),0.),40.)*1.6;
      float f=1.-exp(-pow(uDen*dist,2.));c=mix(c,uFog,f*.85);
      gl_FragColor=vec4(c,mix(.97,.82,win));return;}
    vec2 gr=vec2(0.);for(int i=0;i<NW;i++){float k=6.2832/WV[i].z,c=sqrt(9.8/k),f=k*(dot(WV[i].xy,p)-c*uTime);gr+=WV[i].xy*WV[i].w*vA*cos(f);}
    float e=.15;vec2 q=p*1.1+uTime*vec2(.3,.18);
    vec2 dn=vec2(nz(q+vec2(e,0.))-nz(q-vec2(e,0.)),nz(q+vec2(0.,e))-nz(q-vec2(0.,e)))/(2.*e);
    vec2 q2=p*3.3-uTime*vec2(.25,.4);dn+=.5*vec2(nz(q2+vec2(e,0.))-nz(q2-vec2(e,0.)),nz(q2+vec2(0.,e))-nz(q2-vec2(0.,e)))/(2.*e);
    vec3 V=normalize(cameraPosition-vW);float dist=length(cameraPosition-vW);
    vec3 n=normalize(vec3(-gr.x-dn.x*.14,1.,-gr.y-dn.y*.14));
    n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(80.,1100.,dist)));
    float fr=pow(1.-max(dot(n,V),0.),4.);
    vec3 base=mix(uShal,uDeep,smoothstep(.3,6.,depth));
    base+=uDeep*.35*clamp(vCrest,0.,1.)+vec3(.1,.25,.22)*max(0.,dot(n,normalize(vec3(-uSun.x,.2,-uSun.z))))*.25*(1.-uNight);
    vec3 c=mix(base,uSky,clamp(fr*1.1+.08,0.,1.));
    vec3 R=reflect(-V,n);float s=max(dot(R,uSun),0.);
    c+=uSunCol*(pow(s,10.)*.32+pow(s,260.)*3.);
    float br=nz(p*.9+uTime*.25);
    float foam=(1.-smoothstep(.0,.45+.25*br,depth));
    foam+=smoothstep(.82,.97,sin(depth*7.-uTime*1.8))*(1.-smoothstep(.3,1.8,depth))*smoothstep(.35,.6,br);
    foam+=smoothstep(.62,.95,vCrest)*smoothstep(.45,.75,nz(p*1.7+uTime*.4))*.6;
    c=mix(c,mix(vec3(1.,.97,.93),uSky*.6+.2,uNight*.6),clamp(foam,0.,1.)*.85);
    float a=mix(mix(.5,.97,fr),.97,smoothstep(.2,3.5,depth));a=max(a,clamp(foam,0.,1.)*.9);
    float f=1.-exp(-pow(uDen*dist,2.));c=mix(c,uFog,f);
    gl_FragColor=vec4(c,mix(a,1.,f));}`
  }));water.renderOrder=1;water.frustumCulled=false;return water;
}
