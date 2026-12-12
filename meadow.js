import * as THREE from 'three';
import {GLOW,TIME,renderer,scene} from '../engine/scene.js';
import {MOBILE,fbm,rnd,smooth} from '../core/util.js';
import {H} from '../world/island.js';
import {pathD,shadeAt} from '../world/plan.js';
import {E,M4,Q,S3,V3,jit,merge} from './helpers.js';

export let near=null;
export function nearGrass(){
  
  const N=MOBILE?384:512,cell=560/(N-1),hs=new Float32Array(N*N),data=new Uint16Array(N*N*4),hf=THREE.DataUtils.toHalfFloat;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++)hs[j*N+i]=H(i*cell-280,j*cell-280);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,h=hs[k],x=i*cell-280,z=j*cell-280;let m=0;
    if(h>1.5&&h<34&&i>0&&j>0&&i<N-1&&j<N-1){const sl=Math.hypot(hs[k+1]-hs[k-1],hs[k+N]-hs[k-N])/(2*cell);
      if(sl<.7){m=smooth(.3,.46,fbm(x*.04,z*.04+3,3))*.6+.4;m*=1-smooth(.5,.7,sl);m*=smooth(1.5,2.3,h);m*=smooth(1,2.1,pathD(x,z));m*=1-shadeAt(x,z)*.8}}
    data[k*4]=hf(h);data[k*4+1]=hf(m);data[k*4+2]=0;data[k*4+3]=hf(1)}
  const tex=new THREE.DataTexture(data,N,N,THREE.RGBAFormat,THREE.HalfFloatType);tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  const blades=[];for(let k=0;k<5;k++){const g=new THREE.PlaneGeometry(.065,.8,1,2).translate(0,.4,0);const gp=g.attributes.position;
    for(let i=0;i<gp.count;i++){const y=gp.getY(i);gp.setX(i,gp.getX(i)*(1-y/.85))}
    g.rotateZ((Math.random()-.5)*.6);g.rotateY(k*1.3+Math.random());g.translate((Math.random()-.5)*.3,0,(Math.random()-.5)*.3);blades.push([g,'#ffffff'])}
  const R=MOBILE?28:34,n=MOBILE?16000:30000,U={uCam:{value:new THREE.Vector3()},uGT:{value:tex},uR:{value:R}};
  const mat=new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true});
  mat.onBeforeCompile=sh=>{sh.uniforms.uTime=TIME;sh.uniforms.uGlow=GLOW;Object.assign(sh.uniforms,U);
    sh.vertexShader='uniform float uTime,uR;uniform vec3 uCam;uniform sampler2D uGT;varying float vH;\n'+sh.vertexShader
     .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);')
     .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec2 base=instanceMatrix[3].xz;vec2 wp=uCam.xz+mod(base-uCam.xz+uR,2.*uR)-uR;
      vec4 g=texture2D(uGT,(wp+280.)/560.);
      float rn=fract(sin(dot(base,vec2(12.9898,78.233)))*43758.5453);
      float d=length(wp-uCam.xz);
      transformed*=step(rn,g.g)*(1.-smoothstep(uR*.72,uR,d))*(.75+.5*g.g);
      vH=uv.y;
      float w=sin(uTime*1.6+wp.x*.13+wp.y*.09)*.6+sin(uTime*2.9+wp.x*.45+wp.y*.2)*.25+.25;
      transformed.x+=w*uv.y*uv.y*.3;transformed.z+=w*uv.y*uv.y*.13;
      vec3 gS=vec3(wp.x-base.x,g.r-.08,wp.y-base.y);`)
     .replace('#include <project_vertex>','vec4 mvPosition=instanceMatrix*vec4(transformed,1.);mvPosition.xyz+=gS;mvPosition=modelViewMatrix*mvPosition;gl_Position=projectionMatrix*mvPosition;')
     .replace('#include <worldpos_vertex>','vec4 worldPosition=instanceMatrix*vec4(transformed,1.);worldPosition.xyz+=gS;worldPosition=modelMatrix*worldPosition;');
    sh.fragmentShader='uniform float uGlow;\nvarying float vH;\n'+sh.fragmentShader.replace(/gl_FrontFacing/g,'true')
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.2,.16,.05)*vH*vH*uGlow;')
     .replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb*=mix(.55,1.3,vH);')};
  near=new THREE.InstancedMesh(merge(blades),mat,n);near.frustumCulled=false;near.receiveShadow=true;near.userData={full:n,U};
  for(let i=0;i<n;i++){E.set(0,Math.random()*6.3,0);Q.setFromEuler(E);const s=rnd(.7,1.35);
    M4.compose(V3.set(rnd(-R,R),0,rnd(-R,R)),Q,S3.set(s,s*rnd(.85,1.3),s));near.setMatrixAt(i,M4);
    near.setColorAt(i,jit(Math.random()<.25?'#bcbd5c':Math.random()<.5?'#8fbf4f':'#7fb04a',.14))}
  scene.add(near);
}
