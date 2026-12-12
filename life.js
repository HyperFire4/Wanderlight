import * as THREE from 'three';
import {_up,canvasTex,merge} from '../nature/helpers.js';
import {C,clamp,fbm3,hash3,rnd,smooth,vn3} from '../core/util.js';
import {cA} from '../world/terrain.js';

export function cyl(r0,r1,len,seg,from,dir,open=false){const g=new THREE.CylinderGeometry(r1,r0,len,seg,1,open).translate(0,len/2,0);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(_up,dir.clone().normalize())));g.translate(from.x,from.y,from.z);return g}
export function branchCoralGeo(seed){const parts=[];
  const rec=(p,d,len,r,depth)=>{const e=p.clone().addScaledVector(d,len);
    parts.push([cyl(r,depth?r*.72:r*.35,len,5,p,d),'#'+C('#9a9a9a').lerp(C('#ffffff'),1-depth/3).getHexString()]);
    if(depth>0){const n=2+(Math.random()<.35?1:0);for(let i=0;i<n;i++){const nd=d.clone().add(new THREE.Vector3(rnd(-.7,.7),rnd(.05,.5),rnd(-.7,.7))).normalize();rec(e,nd,len*rnd(.65,.85),r*.68,depth-1)}}};
  for(let k=0;k<3;k++){const a=k*2.1+seed;rec(new THREE.Vector3(Math.cos(a)*.25,0,Math.sin(a)*.25),new THREE.Vector3(Math.cos(a)*.35,1,Math.sin(a)*.35).normalize(),rnd(.8,1.1),.15,3)}
  return merge(parts)}
export function brainGeo(seed){const g=new THREE.SphereGeometry(1,26,16);const p=g.attributes.position,gr=[];
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);const v=Math.abs(Math.sin(fbm3(x*1.6+seed,y*1.6,z*1.6)*26));
    const f=1-.05*(1-v)+.08*(vn3(x*1.2+seed,y,z)-.5);p.setXYZ(i,x*f*1.15,Math.max(y*f*.62,-.15),z*f)}
  g.computeVertexNormals();
  return merge([[g,(x,y,z,nx,ny,nz,c)=>{const v=Math.abs(Math.sin(fbm3(x/1.15*1.6+seed,y/.62*1.6,z*1.6)*26));c.set('#7d7d7d').lerp(cA.set('#ffffff'),smooth(.15,.75,v))}]])}
export function tableGeo(seed){const parts=[[new THREE.CylinderGeometry(.1,.18,.9,6).translate(0,.45,0),'#8a8a8a']];
  [[0,.95,0,1.5],[.4,1.25,.2,1.0],[-.3,1.5,-.1,.6]].forEach(([x,y,z,r],k)=>{const g=new THREE.CylinderGeometry(r,r*.82,.13,22,1);const q=g.attributes.position;
    for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),rr=Math.hypot(q.getX(i),q.getZ(i));if(rr>.05){const f=1+.12*Math.sin(a*5+seed+k)+.06*Math.sin(a*11);q.setX(i,q.getX(i)*f);q.setZ(i,q.getZ(i)*f);q.setY(i,q.getY(i)+rr*rr*.06)}}
    g.computeVertexNormals();g.translate(x,y,z);parts.push([g,k?'#ffffff':'#e6e6e6'])});
  return merge(parts)}
export const FAN=canvasTex(256,256,(x)=>{x.strokeStyle='#ffffff';x.lineCap='round';
  const br=(px,py,a,len,w,d)=>{const ex=px+Math.cos(a)*len,ey=py-Math.sin(a)*len;x.lineWidth=w;x.beginPath();x.moveTo(px,py);x.lineTo(ex,ey);x.stroke();
    if(d>0){br(ex,ey,a+rnd(.25,.55),len*.78,w*.72,d-1);br(ex,ey,a-rnd(.25,.55),len*.78,w*.72,d-1)}};
  br(128,250,Math.PI/2,52,7,6);
  x.lineWidth=1.2;x.globalAlpha=.85;for(let i=0;i<70;i++){const a=Math.random()*Math.PI,r=rnd(40,120);x.beginPath();x.arc(128,250,r,Math.PI+a*.2,2*Math.PI-a*.2);x.stroke()}});
export function tubeGeo(seed){const parts=[];for(let k=0;k<6;k++){const h=rnd(.6,1.6),r=rnd(.12,.22),a=k*1.1+seed,d=k?rnd(.15,.45):0;
  const g=new THREE.CylinderGeometry(r,r*.75,h,10,2,true);g.translate(0,h/2,0);g.rotateZ(rnd(-.2,.2));g.rotateX(rnd(-.2,.2));g.translate(Math.cos(a)*d,0,Math.sin(a)*d);
  parts.push([g,(x,y,z,nx,ny,nz,c)=>c.set('#8a8a8a').lerp(cA.set('#ffffff'),clamp(y/h,0,1))])}return merge(parts)}
export function kelpGeo(){const parts=[];for(let k=0;k<3;k++){const L=rnd(6,10),g=new THREE.PlaneGeometry(.42,L,1,14).translate(0,L/2,0);const q=g.attributes.position;
  for(let i=0;i<q.count;i++){const y=q.getY(i);q.setX(i,q.getX(i)*(.6+.5*Math.sin(y*.9))+Math.sin(y*.45+k)*.35);q.setZ(i,Math.cos(y*.4+k*2)*.25)}
  g.computeVertexNormals();g.rotateY(k*2.1);g.translate(rnd(-.4,.4),0,rnd(-.4,.4));parts.push([g,(x,y,z,nx,ny,nz,c)=>c.set('#8a8a8a').lerp(cA.set('#ffffff'),clamp(y/8,0,1))])}
  return merge(parts)}
export function seagrassGeo(){const parts=[];for(let k=0;k<7;k++){const L=rnd(.8,1.5),g=new THREE.PlaneGeometry(.08,L,1,3).translate(0,L/2,0);const q=g.attributes.position;
  for(let i=0;i<q.count;i++){const y=q.getY(i);if(y>L-.01)q.setX(i,0);q.setZ(i,y*y*.12)}g.computeVertexNormals();g.rotateY(Math.random()*6.3);g.translate(rnd(-.3,.3),0,rnd(-.3,.3));parts.push([g,'#ffffff'])}
  return merge(parts)}
export function archGeo(seed){const g=new THREE.TorusGeometry(7,2.1,12,30,Math.PI);const p=g.attributes.position,cp=new THREE.Vector3(),v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.set(p.getX(i),p.getY(i),p.getZ(i));const th=Math.atan2(v.y,v.x);cp.set(Math.cos(th)*7,Math.sin(th)*7,0);
    const f=1+.5*(fbm3(v.x*.25+seed,v.y*.25,v.z*.25)-.5)*2;v.sub(cp).multiplyScalar(f).add(cp);p.setXYZ(i,v.x,v.y,v.z)}
  g.translate(0,-1.2,0);g.computeVertexNormals();return merge([[g,rockCol(seed)]])}
export function stackGeo(seed){const g=new THREE.CylinderGeometry(2,3.3,16,16,14);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),r=Math.hypot(x,z);if(r<.01)continue;const f=1+.35*(fbm3(x*.35+seed,y*.18,z*.35)-.5)*2;p.setX(i,x*f);p.setZ(i,z*f)}
  g.translate(0,7,0);g.computeVertexNormals();return merge([[g,rockCol(seed)]])}
export function rockCol(seed){return (x,y,z,nx,ny,nz,c)=>{const n=vn3(x*.4+seed,y*.4,z*.4);c.set('#8f8378').lerp(cA.set('#6c625c'),n);c.multiplyScalar(.9+.1*Math.sin(y*3+n*4));
  if(ny>.35)c.lerp(cA.set('#5f8452'),smooth(.35,.8,ny)*.7);const k=vn3(x*.9,y*.9+seed,z*.9);
  if(k>.7)c.lerp(cA.set(['#f08aa8','#ffa25a','#b98cff','#ffd25a'][Math.floor(hash3(Math.floor(x),Math.floor(y),Math.floor(z))*4)]),smooth(.7,.8,k)*.85)}}
export function crystalGeo(){const parts=[];for(let k=0;k<6;k++){const h=rnd(.8,2.2),g=new THREE.OctahedronGeometry(.3,0).scale(1,h*1.6,1);g.translate(0,h*.35,0);g.rotateZ(rnd(-.45,.45));g.rotateX(rnd(-.45,.45));g.translate(rnd(-.4,.4),0,rnd(-.4,.4));parts.push([g,'#ffffff'])}return merge(parts)}
