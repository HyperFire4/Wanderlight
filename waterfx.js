/* Spray, wake and ripples on the sea: kicked up when Nila skims low, and bursts when anything splashes in */
import * as THREE from 'three';
import {camera,renderer,scene} from './scene.js';
import {MOBILE} from './util.js';

const SURF=.35,N=MOBILE?700:1400,RINGS=48;
let pts,P,V,L,S,A,ages,geo,rings,ringT=[],ringOn=false,mat,scaleU;
export function initWaterFx(){
  P=new Float32Array(N*3);V=new Float32Array(N*3);L=new Float32Array(N);ages=new Float32Array(N).fill(1e9);S=new Float32Array(N);A=new Float32Array(N);
  geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(P,3));geo.setAttribute('aSize',new THREE.BufferAttribute(S,1));geo.setAttribute('aAlpha',new THREE.BufferAttribute(A,1));
  scaleU={value:500};
  mat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uScale:scaleU},
    vertexShader:`attribute float aSize,aAlpha;uniform float uScale;varying float vA;void main(){vA=aAlpha;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aSize*uScale/max(1.,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`varying float vA;void main(){vec2 d=gl_PointCoord-.5;float r=length(d);if(r>.5)discard;float a=smoothstep(.5,.1,r)*vA;gl_FragColor=vec4(mix(vec3(.72,.84,.9),vec3(.9),smoothstep(.4,0.,r)),a*.85);}`});
  pts=new THREE.Points(geo,mat);pts.frustumCulled=false;pts.renderOrder=4;scene.add(pts);
  /* ripple rings lying on the water */
  const rg=new THREE.RingGeometry(.94,1,48).rotateX(-Math.PI/2);
  rings=new THREE.InstancedMesh(rg,new THREE.MeshBasicMaterial({color:'#ffffff',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}),RINGS);
  rings.instanceColor=new THREE.InstancedBufferAttribute(new Float32Array(RINGS*3),3);rings.frustumCulled=false;rings.renderOrder=3;scene.add(rings);
  for(let i=0;i<RINGS;i++)ringT.push({x:0,z:0,t:1e9,life:2,r0:1,r1:8,a:.4})}
let next=0;
function emit(x,y,z,vx,vy,vz,life,size){const i=next;next=(next+1)%N;P[i*3]=x;P[i*3+1]=y;P[i*3+2]=z;V[i*3]=vx;V[i*3+1]=vy;V[i*3+2]=vz;L[i]=life;ages[i]=0;S[i]=size}
let nr=0;
export function ripple(x,z,r0,r1,life,a){const g=ringT[nr];nr=(nr+1)%RINGS;g.x=x;g.z=z;g.r0=r0;g.r1=r1;g.life=life;g.t=0;g.a=a;ringOn=true}
/* a burst of spray, for dives, take-offs and landings in the water */
export function splashBurst(x,z,power=1){if(!P)return;const n=Math.round(90*power*(MOBILE?.6:1));
  for(let k=0;k<n;k++){const a=Math.random()*6.283,s=Math.random()*5*power;emit(x+Math.cos(a)*Math.random()*2*power,SURF,z+Math.sin(a)*Math.random()*2*power,Math.cos(a)*s,4+Math.random()*9*power,Math.sin(a)*s,1+Math.random()*1.2,.8+Math.random()*1.6*power)}
  ripple(x,z,1,10*power,2.6,.18);ripple(x,z,.5,6*power,1.8,.14)}
/* low pass: called each frame with where her body and wingtips are and how fast she goes */
let acc=0,racc=0;
export function skim(x,z,h,vx,vz,span,yaw,dt){if(!P)return;const spd=Math.hypot(vx,vz);if(h>9||spd<6)return;
  const k=(1-h/9)*Math.min(1,spd/22);acc+=dt*k*(MOBILE?90:170);racc+=dt*k;
  const rx=Math.cos(yaw),rz=-Math.sin(yaw);
  while(acc>1){acc--;const side=Math.random()<.5?-1:1,w=Math.random()<.55?0:side*span*(.6+Math.random()*.4),px=x+rx*w,pz=z+rz*w;
    emit(px+(Math.random()-.5)*2,SURF+.1,pz+(Math.random()-.5)*2,-vx*.25+(Math.random()-.5)*4+rx*side*3*k,2+Math.random()*7*k,-vz*.25+(Math.random()-.5)*4+rz*side*3*k,.8+Math.random(),.6+Math.random()*1.4*k)}
  if(racc>.16){racc=0;ripple(x,z,1.5,7+7*k,2.4,.11*k);if(h<4){ripple(x+rx*span*.8,z+rz*span*.8,.8,5,1.8,.07*k);ripple(x-rx*span*.8,z-rz*span*.8,.8,5,1.8,.07*k)}}}
const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),sv=new THREE.Vector3(),pv=new THREE.Vector3();
export function updateWaterFx(dt){if(!P)return;
  scaleU.value=renderer.domElement.height*.5/Math.tan(camera.fov*Math.PI/360);
  for(let i=0;i<N;i++){if(ages[i]>L[i]){A[i]=0;continue}ages[i]+=dt;V[i*3+1]-=11*dt;const d=1-dt*.6;V[i*3]*=d;V[i*3+2]*=d;
    P[i*3]+=V[i*3]*dt;P[i*3+1]+=V[i*3+1]*dt;P[i*3+2]+=V[i*3+2]*dt;const t=ages[i]/L[i];A[i]=Math.min(1,ages[i]*8)*(1-t)*.75;S[i]*=1+dt*.8;
    if(P[i*3+1]<SURF-.2){ages[i]=1e9;A[i]=0}}
  geo.attributes.position.needsUpdate=true;geo.attributes.aSize.needsUpdate=true;geo.attributes.aAlpha.needsUpdate=true;
  if(!ringOn)return;let any=false;
  for(let i=0;i<RINGS;i++){const g=ringT[i];g.t+=dt;const t=g.t/g.life;if(t>=1){m4.makeScale(0,0,0);rings.setMatrixAt(i,m4);continue}any=true;
    const r=g.r0+(g.r1-g.r0)*(1-Math.pow(1-t,2));m4.compose(pv.set(g.x,SURF+.28,g.z),q,sv.set(r,1,r));rings.setMatrixAt(i,m4);const f=g.a*(1-t);rings.instanceColor.setXYZ(i,f,f,f)}
  rings.instanceMatrix.needsUpdate=true;rings.instanceColor.needsUpdate=true;ringOn=any}
