import * as THREE from 'three';
import {fbm,smooth,vn} from './util.js';

import {Hproc,PEAK,KNOLL,islesAt} from './terrainfn.js';
export {Hproc,PEAK,KNOLL};
/* the explorable world now reaches about 1350 m from Kinara */
export const WORLD_R=1350;
/* past this the sea is open and empty: no swimming, scooting or diving */
export const SEA_R=460;
/* heightfield: computed once in background workers, then every height query is a fast lookup */
export const HE=450;let HG=null,HN=0,HC=1;
export function H(x,z){return islesAt(x,z,Hgrid(x,z))}
function Hgrid(x,z){if(!HG||x<-HE||x>HE||z<-HE||z>HE)return Hproc(x,z);
  let fx=(x+HE)/HC,fz=(z+HE)/HC;if(fx<0)fx=0;if(fz<0)fz=0;if(fx>HN-1.001)fx=HN-1.001;if(fz>HN-1.001)fz=HN-1.001;
  const i=fx|0,j=fz|0,tx=fx-i,tz=fz-j,k=j*HN+i,a=HG[k],b=HG[k+1],c=HG[k+HN],d=HG[k+HN+1];
  return (a+(b-a)*tx)*(1-tz)+(c+(d-c)*tx)*tz}
export function initHeightfield(N,onProgress){return new Promise(res=>{
  const grid=new Float32Array(N*N),W=Math.max(1,Math.min(4,(navigator.hardwareConcurrency||2)-1)),rows=Math.ceil(N/W);let done=0,prog=new Array(W).fill(0);
  for(let w=0;w<W;w++){const wk=new Worker(new URL('./heightfield.worker.js',import.meta.url),{type:'module'});
    const j0=w*rows,j1=Math.min(N,j0+rows);
    wk.onmessage=e=>{if(e.data.p!==undefined){prog[w]=e.data.p;onProgress&&onProgress(prog.reduce((s,v)=>s+v,0)/W);return}
      grid.set(e.data.a,j0*N);wk.terminate();if(++done===W){HG=grid;HN=N;HC=2*HE/(N-1);res()}};
    wk.onerror=()=>{if(++done===W)res()};
    wk.postMessage({N,E:HE,j0,j1})}})}
export const slope=(x,z)=>Math.hypot(H(x+1,z)-H(x-1,z),H(x,z+1)-H(x,z-1))/2;
export const nearStart=(x,z,r)=>Math.hypot(x-KNOLL.x,z-KNOLL.z)<r;
export const SET=new THREE.Vector3(-.35,0,-1).normalize(), RISE=SET.clone().negate();
export const NOON=new THREE.Vector3(0,1,0).multiplyScalar(Math.cos(.42)).add(new THREE.Vector3(-SET.z,0,SET.x).multiplyScalar(Math.sin(.42))).normalize();
export const sunAt=(tod,out)=>{const a=(tod-6)/12*Math.PI;return out.copy(RISE).multiplyScalar(Math.cos(a)).addScaledVector(NOON,Math.sin(a)).normalize()};
export const SUN=sunAt(17.6,new THREE.Vector3());
export const DIR=new THREE.Vector2(SET.x,SET.z).normalize();
