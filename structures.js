import * as THREE from 'three';
import {hash3,rnd,smooth,vn3} from '../core/util.js';
import {cA} from '../world/terrain.js';
import {blob,merge} from '../nature/helpers.js';
import {cyl} from './life.js';

export const Bx=(w,h,d,x,y,z,rx=0,ry=0,rz=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);g.translate(x,y,z);return g};
export const Cy=(r0,r1,h,x,y,z,seg=12,rx=0,rz=0)=>{const g=new THREE.CylinderGeometry(r1,r0,h,seg,1);if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);return g};
export function stone(seed){return (x,y,z,nx,ny,nz,c)=>{const n=vn3(x*.45+seed,y*.45,z*.45);c.set('#c2ad8a').lerp(cA.set('#8f8775'),n*.8);
  if(Math.sin(y*7.3)>.86)c.multiplyScalar(.8);if(Math.abs(Math.sin(x*3.1+z*2.3))>.97)c.multiplyScalar(.88);
  if(ny>.6)c.lerp(cA.set('#6c8c58'),.5*smooth(.4,.7,vn3(x*.7,y*.7+seed,z*.7)));
  c.lerp(cA.set('#5d7d56'),smooth(3,0,y)*.35);
  const k=vn3(x*1.7+seed,y*1.7,z*1.7);if(k>.74)c.lerp(cA.set(['#ea8aa6','#ffa060','#b08cff'][Math.floor(hash3(Math.floor(x*2),Math.floor(y*2),seed)*3)]),smooth(.74,.82,k)*.8)}}
export function pillar(parts,x,y,z,h,r,col,broken=false){parts.push([Bx(r*2.6,.4,r*2.6,x,y+.2,z),col]);
  const g=new THREE.CylinderGeometry(r*.9,r,h,12,4);const q=g.attributes.position;for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),f=1+.06*Math.abs(Math.sin(a*8));q.setX(i,q.getX(i)*f);q.setZ(i,q.getZ(i)*f)}
  g.computeVertexNormals();g.translate(x,y+.4+h/2,z);parts.push([g,col]);
  if(!broken){parts.push([Bx(r*2.8,.35,r*2.8,x,y+.4+h+.18,z),col]);parts.push([Cy(r*1.2,r*1.5,.3,x,y+.4+h-.1,z,12),col])}}
export function templeGeo(){const P=[],S=stone(1);
  P.push([Bx(21,1.3,21,0,.65,0),S],[Bx(17.5,1.1,17.5,0,1.85,0),S],[Bx(14,1,14,0,2.9,0),S]);
  for(let i=0;i<6;i++)P.push([Bx(5,.57*(i+1),1,0,.57*(i+1)/2,11-i*.95),S]);
  const b=3.4;P.push([Bx(7,5.6,.8,0,b+2.8,-3.1),S],[Bx(.8,5.6,7,-3.1,b+2.8,0),S],[Bx(.8,5.6,7,3.1,b+2.8,0),S],[Bx(2.2,5.6,.8,-2.4,b+2.8,3.1),S],[Bx(2.2,5.6,.8,2.4,b+2.8,3.1),S],[Bx(2.8,1.3,.9,0,b+4.95,3.1),S]);
  for(let k=0;k<3;k++)for(const s of[-1,1])P.push([Bx(.5,4.6,.3,s*3.6,b+2.6,-2+k*2),S]);
  P.push([Bx(7.8,.6,7.8,0,b+5.9,0),S]);let y=b+6.2;
  for(let i=0;i<8;i++){const s=6.9*(1-i*.105);P.push([Bx(s,.95,s,0,y+.47,0),S]);
    for(const [cx,cz] of [[1,1],[1,-1],[-1,1],[-1,-1]])P.push([blob(.28+.05*(8-i),cx*s/2,y+1.05,cz*s/2,1,i,.05,8,6),S]);
    for(const [cx,cz] of [[1,0],[-1,0],[0,1],[0,-1]])P.push([Bx(cx?.4:1.4,.7,cz?.4:1.4,cx*s/2,y+.45,cz*s/2),S]);y+=1}
  const am=new THREE.CylinderGeometry(1.55,1.55,.9,24,2);const q=am.attributes.position;
  for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),r=Math.hypot(q.getX(i),q.getZ(i));if(r>.1){const f=(1+.12*Math.abs(Math.sin(a*12)))*(1-Math.abs(q.getY(i))*.35);q.setX(i,q.getX(i)*f);q.setZ(i,q.getZ(i)*f)}}
  am.computeVertexNormals();am.translate(0,y+.45,0);P.push([am,S],[blob(.6,0,y+1.4,0,1,3,.02,10,8),S],[Cy(.05,.32,.9,0,y+2.1,0,8),S]);
  for(const x of[-2.4,2.4])for(const z of[5.2,7.4,9.6])pillar(P,x,b,z,3.6,.34,S,x>0&&z>9);
  P.push([Bx(6.4,.45,5.6,-.3,b+4.4,7.2,.06,0,-.12),S]);
  P.push([Cy(.36,.34,3.4,5.2,b+.36,7,12,0,Math.PI/2),S]);
  for(const s of[-1,1]){P.push([Cy(.32,.45,6.5,s*6.8,3.25,13.2,10),S]);for(let k=0;k<5;k++)P.push([Cy(.75,.75,.14,s*6.8,1.6+k*1.1,13.2,14),S]);P.push([Bx(1.4,.3,1.4,s*6.8,6.6,13.2),S])}
  return {geo:merge(P),top:y+2.55}}
export function cityGeo(){const P=[],S=stone(7);
  for(let i=-3;i<3;i++)for(let j=-2;j<2;j++){if(Math.random()<.14)continue;P.push([Bx(3.9,.5,3.9,i*4+2,.25,j*4+2,rnd(-.06,.06),rnd(-.05,.05),rnd(-.06,.06)),S])}
  const cols=[];for(let i=0;i<=6;i++){cols.push([-12+i*4,-8],[-12+i*4,8])}for(let j=1;j<4;j++){cols.push([-12,-8+j*4],[12,-8+j*4])}
  const intact=[];cols.forEach(([x,z])=>{const br=Math.random()<.4;const h=br?rnd(1.2,3.8):5.4;pillar(P,x,.5,z,h,.42,S,br);if(!br)intact.push([x,z])});
  for(let k=0;k<intact.length-1;k++){const [x1,z1]=intact[k],[x2,z2]=intact[k+1];if(Math.abs(z1-z2)<.1&&Math.abs(x2-x1)<4.5)P.push([Bx(Math.abs(x2-x1)+1.2,.7,1.1,(x1+x2)/2,.5+.4+5.4+.7,z1),S])}
  for(const s of[-1,1]){P.push([Cy(.5,.5,7,s*2.7,4,13,12),S]);P.push([Bx(1.4,.6,1.4,s*2.7,.3+.5,13),S])}
  P.push([Bx(8.2,.7,1,0,7.7,13),S],[Bx(9.2,.55,.9,0,8.8,13,0,0,0),S],[blob(.4,0,9.6,13,1,2,.02,8,6),S],[blob(.3,-4,9.4,13,1,3,.02,8,6),S],[blob(.3,4,9.4,13,1,4,.02,8,6),S]);
  P.push([Bx(5,1,5,0,1,0),S],[Bx(3.6,1.2,3.6,0,2.1,0),S]);
  const lotus=new THREE.CylinderGeometry(1.8,1.2,.8,32,2);const q=lotus.attributes.position;
  for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),r=Math.hypot(q.getX(i),q.getZ(i));if(r>.1){const f=1+.16*Math.abs(Math.sin(a*8));q.setX(i,q.getX(i)*f);q.setZ(i,q.getZ(i)*f)}}
  lotus.computeVertexNormals();lotus.rotateZ(.12);lotus.translate(.2,3.1,0);P.push([lotus,S]);
  for(let k=0;k<7;k++){const a=Math.random()*6.3,r=rnd(6,16);P.push([Cy(.42,.4,rnd(1.4,3),Math.cos(a)*r,.45,Math.sin(a)*r,12,rnd(-.2,.2)+Math.PI/2,0),S])}
  for(let k=0;k<10;k++){const a=Math.random()*6.3,r=rnd(10,20);P.push([Bx(rnd(.8,1.8),rnd(.5,1),rnd(.8,1.6),Math.cos(a)*r,.3,Math.sin(a)*r,rnd(-.4,.4),rnd(0,3),rnd(-.4,.4)),S])}
  return merge(P)}
export function shipGeo(seed,part=0){const P=[],L=22,N=24,M=11,wood=(x,y,z,nx,ny,nz,c)=>{c.set('#9a7556').lerp(cA.set('#6e543f'),vn3(x*.5+seed,y*3,z*.2));if(Math.sin(y*9)>.8)c.multiplyScalar(.72);
    if(ny>.4)c.lerp(cA.set('#5c7a4c'),smooth(.4,.8,ny)*.7);if(vn3(x*2.2,y*2.2+seed,z*2.2)>.78)c.lerp(cA.set('#d8d0bc'),.6)};
  const ring=t=>{const tt=t>0?t:t*1.28,w=3.1*Math.sqrt(Math.max(.03,1-tt*tt)),d=2.7*(1-.25*t*t),gun=.45*t*t,pts=[];
    for(let k=0;k<M;k++){const a=k/(M-1)*Math.PI;pts.push(new THREE.Vector3(w*Math.cos(a),gun-d*Math.pow(Math.sin(a),.75),t*L/2))}return pts};
  const pos=[],rings=[];for(let i=0;i<N;i++)rings.push(ring(-.78+i/(N-1)*1.78));
  const i0=part===2?Math.floor(N/2)-1:0,i1=part===1?Math.floor(N/2):N-1;
  for(let i=i0;i<i1;i++)for(let k=0;k<M-1;k++){const a=rings[i][k],b=rings[i][k+1],c=rings[i+1][k],d=rings[i+1][k+1];
    const mx=(a.x+d.x)/2,my=(a.y+d.y)/2,mz=(a.z+d.z)/2;if(vn3(mx*.5+seed,my*.5,mz*.35)>.66&&mx>0&&my>-2)continue;
    pos.push(a.x,a.y,a.z,c.x,c.y,c.z,b.x,b.y,b.z,b.x,b.y,b.z,c.x,c.y,c.z,d.x,d.y,d.z)}
  const r0=rings[0];if(part!==2)for(let k=1;k<M-1;k++)pos.push(0,r0[0].y,r0[0].z,r0[k].x,r0[k].y,r0[k].z,r0[k+1].x,r0[k+1].y,r0[k+1].z);
  const hull=new THREE.BufferGeometry();hull.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));hull.computeVertexNormals();P.push([hull,wood]);
  for(let i=Math.max(2,i0);i<Math.min(N-2,i1);i+=3){const rg=rings[i];for(let k=0;k<M-1;k++){const a=rg[k].clone().multiplyScalar(.96),b=rg[k+1].clone().multiplyScalar(.96);a.z=b.z=rg[k].z;
    const d=b.clone().sub(a);P.push([cyl(.13,.13,d.length(),4,a,d),'#3e2f25'])}}
  if(part===2){const g=merge(P);g.translate(0,0,-6);return g}
  for(let z=-8;z<-2;z+=.42)P.push([Bx(5.2*Math.sqrt(Math.max(.1,1-(z/11)*(z/11)*1.6)),.1,.34,0,.15,z),wood]);
  P.push([Bx(5,2.2,3.8,0,1.2,-6.3),wood],[Bx(5.4,.25,4.2,0,2.4,-6.3,.05),wood]);
  if(part===1){const g=merge(P);g.translate(0,0,6);return g}
  P.push([Cy(.26,.2,13,0,5.6,1.5,8,0,.08),'#4a382b'],[Cy(.12,.12,8,0,9.5,1.5,6,0,Math.PI/2),'#4a382b'],[Cy(.24,.22,3,0,.6,-3.5,8),'#4a382b']);
  P.push([Cy(.22,.18,10,5.2,-1.8,-2,8,0,Math.PI/2-.08),'#4a382b'],[Cy(.12,.08,6,0,1.4,11.6,6,Math.PI/2-.35,0),'#4a382b']);
  return merge(P)}
export function chestGeo(){const P=[[Bx(1.1,.6,.7,0,.3,0),'#6b4a2a'],[Bx(1.14,.08,.74,0,.62,0),'#c9a24a'],[Bx(1.1,.12,.7,0,.85,-.28,-1.1),'#6b4a2a']];
  for(let k=0;k<26;k++){const a=Math.random()*6.3,r=Math.random()*1.1;P.push([Cy(.09,.09,.03,Math.cos(a)*r+.2,.03+Math.random()*.18*(1.2-r),Math.sin(a)*r+.5,10,rnd(-.4,.4),rnd(-.4,.4)),'#ffd25a'])}
  P.push([blob(.32,.05,.62,0,.6,1,.05,8,6),'#ffd25a']);return merge(P)}
