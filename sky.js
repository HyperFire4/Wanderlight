import * as THREE from 'three';
import {GLNOISE,TIME,W,scene} from './scene.js';

export const sky=new THREE.Mesh(new THREE.SphereGeometry(2500,48,24),new THREE.ShaderMaterial({
  side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{uTime:TIME,uSun:W.sun,uMoon:W.moon,uH:W.sH,uM:W.sM,uZ:W.sZ,uCloud:W.cloud,uCA:W.cloudAmt,uNight:W.night,uAur:W.aur,uSunVis:W.sunVis,uWarm:W.warm,uSteps:W.steps,uLow:W.low},
  vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 uSun,uMoon,uH,uM,uZ,uCloud;uniform float uTime,uNight,uAur,uSunVis,uSteps,uLow,uCA,uWarm;varying vec3 vD;${GLNOISE}
  float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
  vec3 stars(vec3 d,float sc,float thr){vec3 p=d*sc,c=floor(p),f=fract(p)-.5;float h=h3(c);if(h<thr)return vec3(0.);
    vec3 o=vec3(h3(c+1.3),h3(c+2.7),h3(c+5.1))-.5;float r=length(f-o*.55);
    float b=smoothstep(.14,0.,r)*pow((h-thr)/(1.-thr),.7);float tw=.55+.45*sin(uTime*(1.5+h*5.)+h*60.);
    return mix(vec3(.68,.78,1.),vec3(1.,.82,.66),h3(c+9.))*b*tw*4.2;}
  vec3 galaxy(vec3 d,vec3 cen,float size,float tilt,float seed){float k=dot(d,cen);if(k<.9)return vec3(0.);
    vec3 t1=normalize(cross(cen,vec3(0.,1.,0.))),t2=cross(cen,t1);vec2 q=vec2(dot(d,t1),dot(d,t2))/size;
    q=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*q;q.y*=2.4;float r=length(q),a=atan(q.y,q.x);
    float arms=.5+.5*sin(a*2.-log(r+.02)*4.5+seed);float disk=exp(-r*2.4)*(.35+.65*arms)*smoothstep(1.4,.3,r);
    return vec3(.72,.68,1.)*disk*.32+vec3(1.,.9,.75)*exp(-r*r*22.)*.9;}
  void main(){vec3 d=normalize(vD);float y=d.y;
   vec3 c=mix(uH,uM,smoothstep(.0,.22,y));c=mix(c,uZ,smoothstep(.18,.85,y));
   if(y<0.)c=uH;
   float s=max(dot(d,uSun),0.);
   c+=mix(vec3(1.,.97,.9),vec3(1.,.78,.5),uWarm)*(pow(s,6.)*mix(.12,.26,uWarm)+pow(s,60.)*.4)*uSunVis;
   if(uNight>.001){
     float an=uTime*.0035;vec3 sd=d;sd.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*sd.xz;
     vec3 N=normalize(vec3(.42,.3,.86));float g=dot(sd,N);float band=exp(-g*g*13.);
     vec3 T1=normalize(cross(N,vec3(0.,1.,0.))),T2=cross(N,T1);vec2 bp=vec2(dot(sd,T1),dot(sd,T2))*2.6+vec2(g*5.,-g*3.);
     float neb=fb(bp*1.3),dust=fb3(bp*2.4+3.);
     vec3 mw=mix(vec3(.25,.33,.75),vec3(.9,.5,.8),neb)*band*(.3+.7*neb)*1.7;
     mw*=1.-smoothstep(.45,.72,dust)*.8*band;
     mw+=vec3(1.,.88,.76)*exp(-g*g*140.)*smoothstep(.4,.85,neb)*.3;
     vec3 st=stars(sd,150.,.975)+stars(sd,380.,.982)*.8;
     if(uLow<.5){st+=stars(sd,900.,.985-band*.06)*.5*(1.+band*3.);
       st+=galaxy(sd,normalize(vec3(-.62,.5,.42)),.07,.6,1.)+galaxy(sd,normalize(vec3(.55,.68,-.3)),.04,2.1,4.)+galaxy(sd,normalize(vec3(.1,.85,.6)),.028,-.4,7.);}
     vec3 nt=(mw*.95+st)*smoothstep(-.02,.14,y);
     float mt=uTime/6.5,id=floor(mt),f=fract(mt);
     if(f<.16&&hh(vec2(id,3.))>.35){vec3 a=normalize(vec3(hh(vec2(id,1.))*2.-1.,.35+hh(vec2(id,2.))*.45,hh(vec2(id,5.))*2.-1.));
       vec3 b=normalize(a+normalize(vec3(.3,-.16,.12))*.35);float tt=f/.16;vec3 hd=normalize(mix(a,b,tt)),tl=normalize(mix(a,b,max(tt-.22,0.)));
       vec3 ab=hd-tl;float u=clamp(dot(d-tl,ab)/dot(ab,ab),0.,1.);float dl=length(d-(tl+ab*u));
       nt+=vec3(1.,.95,.85)*smoothstep(.0022,0.,dl)*u*(1.-tt)*2.5;}
     c+=nt*uNight;
     float m=dot(d,uMoon);
     c+=vec3(.55,.65,1.)*(pow(max(m,0.),24.)*.16+pow(max(m,0.),400.)*.35)*uNight;
     float md=smoothstep(.99952,.99968,m);vec2 mq=vec2(dot(d,normalize(cross(uMoon,vec3(0.,1.,0.)))),d.y-uMoon.y)*900.;
     c=mix(c,vec3(.96,.95,.9)*(.82+.18*nz(mq*.35)),md*uNight);
   }
   if(uAur>.005&&y>0.){vec3 acc=vec3(0.);float jt=hh(gl_FragCoord.xy*.71+fract(uTime));
     for(int i=0;i<40;i++){if(float(i)>=uSteps)break;float fi=(float(i)+jt)/uSteps;float hgt=.9+fi*1.25;
       vec2 p=d.xz*hgt/(y+.03)+vec2(uTime*.015,0.);
       float r=fb3(vec2(p.x*.2,p.y*.5)+vec2(0.,uTime*.01));
       float rib=1.-smoothstep(0.,.03+fi*.02,abs(r-.5));
       vec3 col=mix(vec3(.1,1.,.48),vec3(.8,.2,1.),pow(fi,1.1));
       acc+=col*rib*pow(1.-fi,1.4)*(5.5/uSteps);}
     acc*=smoothstep(.015,.12,y)*(1.-smoothstep(.6,.95,y))*(.65+.35*sin(uTime*.25+d.x*2.5+d.z));
     c+=acc*uAur;}
   if(y>0.){vec2 uv=d.xz/(y+.12)+vec2(uTime*.004,0.);
     float n=uLow>.5?fb3(uv*vec2(.55,1.9)):fb(uv*vec2(.55,1.9));
     float puff=uLow>.5?.5:fb3(d.xz/(y+.25)*1.3+3.);
     float k=smoothstep(.56-.06*puff,.82,n)*smoothstep(.01,.12,y)*(1.-smoothstep(.32,.7,y));
     vec3 cc=mix(uCloud,vec3(1.,.86,.62),pow(s,3.)*uSunVis*uWarm);
     cc*=mix(1.,.82+.18*puff,1.-uNight);
     /* lit rims towards the sun, warm pink-orange undersides at golden hour and dusk */
     cc+=vec3(1.,.9,.75)*pow(s,10.)*(1.-k)*.5*uSunVis;
     cc=mix(cc,vec3(1.,.58,.46),uWarm*(1.-smoothstep(.04,.3,y))*.45*(1.-uNight));
     c=mix(c,cc,k*uCA);
     /* sun rays: soft shafts fanning out from the sun when it is low, broken up by the clouds */
     if(uSunVis>.01&&uLow<.5){vec3 t1=normalize(cross(uSun,vec3(0.,1.,0.))),t2=cross(uSun,t1);vec3 v=d-uSun*dot(d,uSun);float an=atan(dot(v,t2),dot(v,t1));
       float sh=pow(nz(vec2(an*9.,uTime*.03)),2.)*.7+pow(nz(vec2(an*23.+5.,uTime*.05)),3.)*.5;
       c+=vec3(1.,.86,.62)*sh*smoothstep(.55,.985,s)*(1.-smoothstep(.9995,1.,s))*uWarm*uSunVis*(1.-k*.6)*.22;}}
   c=mix(c,vec3(1.,.98,.92),smoothstep(.99935,.9997,s)*uSunVis);
   gl_FragColor=vec4(c,1.);}`
}));
scene.add(sky);
export const hemi=new THREE.HemisphereLight('#b3ade6','#c98a5e',.8);
scene.add(hemi);
export const sun=new THREE.DirectionalLight('#ffb878',1.35);
sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-80,right:80,top:80,bottom:-80,near:1,far:500});
sun.shadow.bias=-.0006;
sun.shadow.normalBias=.06;
scene.add(sun);
scene.add(sun.target);
