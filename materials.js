import * as THREE from 'three';
import {BIO,CAUS,CAUSTIC,GLNOISE,TIME} from '../engine/scene.js';
import {DETAIL,fbm} from '../core/util.js';
import {H} from '../world/island.js';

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
    sh.fragmentShader='uniform float uTime,uCaus,uBio;varying vec3 vWP;varying float vH;\n'+GLNOISE+CAUSTIC+'\n'+f.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      totalEmissiveRadiance+=caus(vWP.xz)*uCaus*smoothstep(-40.,-.2,vWP.y)*(1.-smoothstep(-.2,.3,vWP.y))*vec3(.5,.72,.68)*diffuseColor.rgb*1.6;
      ${mode==='coral'?'totalEmissiveRadiance+=diffuseColor.rgb*vH*vH*uBio;':mode==='glow'?'totalEmissiveRadiance+=diffuseColor.rgb*(.35+uBio*1.2);':''}`)};
  return mat}
export const seaLam=(o={},mode,amt,front)=>seaMat(new THREE.MeshLambertMaterial(Object.assign({vertexColors:true},o)),mode,amt,front);
export function seaScatter(n,test,tries=40,rmax=445){n=Math.round(n*DETAIL);const out=[];let t=0;
  while(out.length<n&&t<n*tries){t++;const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*rmax;
    const x=Math.cos(a)*r,z=Math.sin(a)*r,h=H(x,z);if(test(x,z,h))out.push([x,h,z])}return out}
export const reef=(x,z)=>fbm(x*.03+17,z*.03-4,3);
export function nearAny(x,z,list,r){for(const s of list)if(Math.hypot(x-s.x,z-s.z)<r+(s.r||0))return true;return false}
