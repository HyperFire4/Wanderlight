import * as THREE from 'three';
import {C,clamp,fbm,hash,smooth,vn} from '../core/util.js';
import {pathD,shadeAt} from './plan.js';
import {slope} from './island.js';
import {CAUS,CAUSTIC,GLNOISE,TIME} from '../engine/scene.js';

export const cA=new THREE.Color(),cB=new THREE.Color();
export const PAL={deep:C('#2b6c86'),shal:C('#4fb5aa'),wet:C('#cfa77a'),sand:C('#efcb98'),gold:C('#bdb752'),grass:C('#79a345'),deepg:C('#57823f'),dry:C('#d3b660'),rock:C('#9a8378'),rock2:C('#7a6a6a'),dirt:C('#d2ad80'),dirt2:C('#bf986c'),moss:C('#4e7438')};
export function groundColor(h,sl,x,z,out,island){
  if(h<-.2){const t=clamp(-h/22,0,1);out.copy(PAL.wet).lerp(cB.set('#dcc79c'),smooth(0,.06,t)).lerp(cB.set('#b4a688'),smooth(.15,.95,t));
    out.lerp(cA.set('#6f8d5c'),smooth(.55,.75,fbm(x*.05,z*.05,3))*.5*smooth(.05,.3,t));
    if(sl>.4)out.lerp(cA.set('#615a56').lerp(cB.set('#4f5c58'),vn(x*.2,z*.2)),smooth(.4,.9,sl)*.9);
    out.multiplyScalar(.93+.14*hash(x*.3,z*.7));return out}
  out.copy(PAL.wet).lerp(PAL.sand,smooth(-.2,.7,h));
  const g=cA.copy(PAL.gold).lerp(PAL.grass,smooth(2,10,h)).lerp(PAL.deepg,smooth(12,34,h));
  g.lerp(PAL.dry,smooth(.55,.75,fbm(x*.03,z*.03,3))*.6);
  out.lerp(g,smooth(1.3,2.6,h));
  if(island){
    const sh=shadeAt(x,z);if(sh>0){out.lerp(PAL.moss,sh*.6);out.multiplyScalar(1-sh*.55)}
    const pd=pathD(x,z);if(pd<2.2&&h>.4){out.lerp(cB.copy(PAL.dirt).lerp(PAL.dirt2,vn(x*.8,z*.8)),(1-smooth(.7+.4*vn(x*.3,z*.3),2.2,pd))*.9)}
  }
  if(h>2)out.lerp(cB.copy(PAL.rock).lerp(PAL.rock2,hash(x,z)),smooth(.65,1.05,sl));
  const j=(hash(x*.7,z*.3)-.5)*.05;out.r+=j;out.g+=j;out.b+=j*.5;
  return out;
}
export function terrainMesh(size,seg,fn,cx=0,cz=0,island=false){
  const g=new THREE.PlaneGeometry(size,size,seg,seg);g.rotateX(-Math.PI/2);
  const p=g.attributes.position,col=new Float32Array(p.count*3),c=new THREE.Color();
  for(let i=0;i<p.count;i++){const x=p.getX(i)+cx,z=p.getZ(i)+cz,h=fn(x,z);p.setY(i,h);
    groundColor(h,island?slope(x,z):.3,x,z,c,island);col.set([c.r,c.g,c.b],i*3)}
  g.setAttribute('color',new THREE.BufferAttribute(col,3));g.computeVertexNormals();
  const mt=new THREE.MeshLambertMaterial({vertexColors:true});
  if(island)mt.onBeforeCompile=sh=>{sh.uniforms.uTime=TIME;sh.uniforms.uCaus=CAUS;sh.vertexShader='varying vec3 vWP;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vWP=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader='uniform float uTime,uCaus;varying vec3 vWP;\n'+GLNOISE+CAUSTIC+'\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n if(vWP.y<.3)totalEmissiveRadiance+=caus(vWP.xz)*uCaus*smoothstep(-40.,-.2,vWP.y)*(1.-smoothstep(-.2,.3,vWP.y))*vec3(.5,.72,.68);').replace('#include <color_fragment>',`#include <color_fragment>
     float n1=fb3(vWP.xz*.35),n2=nz(vWP.xz*3.1),n3=nz(vWP.xz*11.);
     diffuseColor.rgb*=.86+.26*n1;diffuseColor.rgb*=.94+.1*n2+.06*n3;
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.04,.86),smoothstep(.55,.8,n1)*.6);`)};
  const m=new THREE.Mesh(g,mt);m.position.set(cx,0,cz);m.receiveShadow=true;return m;
}
export const ISLES=[[-430,-390,95,55],[390,-470,130,85],[540,-60,75,38],[-560,170,110,50],[120,-690,170,120],[-160,-560,80,44]];
export function isleH(x,z,cx,cz,r,ht){const d=Math.hypot(x-cx,z-cz)/r;const m=1-smooth(.35,1,d+(fbm(x*.02,z*.02,3)-.5)*.5);return m*m*ht*(.6+.6*fbm(x*.015,z*.015,4))-3}
