import * as THREE from 'three';
import {blob,branch,leafy,limb,merge,trunk} from './helpers.js';
import {C,fbm3,smooth,vn,vn3} from '../core/util.js';
import {cA} from '../world/terrain.js';

export function pineGeo(tall){const parts=[[trunk(.34,.18,3.4,0,8,3),'#4a3a33']];const tiers=tall?8:7;
  for(let t=0;t<tiers;t++){const k=t/(tiers-1),r=(tall?2.2:2.9)*(1-k*.8)+.25,h=2.4*(1-k*.3),y=2.1+t*(tall?1.25:1.06);
    const pts=[[0,.3],[r*.6,0],[r,-.4],[r*.88,-.2],[r*.55,h*.35],[r*.25,h*.7],[.02,h]].map(([a,b])=>new THREE.Vector2(a,b));
    const g=new THREE.LatheGeometry(pts,14);const p=g.attributes.position;
    for(let i=0;i<p.count;i++){const a=Math.atan2(p.getZ(i),p.getX(i)),f=1+.13*Math.sin(a*5+t*1.7)+.06*Math.sin(a*9+t*3);p.setX(i,p.getX(i)*f);p.setZ(i,p.getZ(i)*f)}
    g.computeVertexNormals();g.rotateY(t*.7);g.rotateX((Math.random()-.5)*.1);g.translate((Math.random()-.5)*.15,y,(Math.random()-.5)*.15);
    parts.push([g,'#'+C('#2a5345').lerp(C('#437559'),k).getHexString()])}
  return merge(parts)}
export function oakGeo(s){const p=[[trunk(.42,.26,4.2,.25,10),'#5b4636',true],[branch(.2,2.6,.75,s,3.2),'#5b4636',true],[branch(.18,2.3,.8,s+2.4,3.5),'#5b4636',true]];
  const G=['#5b8a3a','#6a9640','#4f7c36','#729b44'];
  [[0,6.2,0,2.4],[1.8,5.4,.6,1.8],[-1.7,5.6,-.5,1.9],[.4,5.3,1.8,1.7],[-.5,5.2,-1.9,1.7],[.3,7.3,.2,1.6]].forEach(([x,y,z,r],i)=>{if(i)p.push([limb(0,3.6,0,x*.85,y-.3,z*.85,.16),'#5b4636',true]);leafy(p,r,x,y,z,.85,G[i%4],14,s+i)});
  return merge(p)}
export function birchGeo(gold,s){const bark=(x,y,z,nx,ny,nz,c)=>c.set(vn(y*3.3+s,Math.atan2(z,x)*2)>.72?'#3d3632':'#ece6da');
  const p=[[trunk(.17,.11,6.2,.18,8),bark,true],[branch(.07,1.6,.6,s,4.2),'#ece6da',true]];
  const G=gold?['#e5b64a','#d99a3b','#efc95e']:['#a9bb4c','#c2c456','#93ad45'];
  [[0,6.6,0,1.35],[.8,5.7,.4,1.05],[-.7,5.9,-.3,1.1],[.1,7.6,.1,.95],[-.2,5.2,.8,.9]].forEach(([x,y,z,r],i)=>leafy(p,r,x,y,z,1.25,G[i%3],10,s+i*3));
  return merge(p)}
export function cypressGeo(s){return merge([[trunk(.25,.18,1.6,0,8,2),'#4a3a33'],[blob(1.25,0,4.2,0,3.1,s,.14,14,12),'#2e5a3f'],[blob(.8,.2,7.2,.1,2.2,s+3,.15,12,9),'#386848']])}
export function mangoGeo(s){const bk='#4e3c2e',p=[[trunk(.5,.32,2.6,.12,10),bk,true],[branch(.24,2.4,.75,s,2.1),bk,true],[branch(.22,2.3,.8,s+2.1,2.3),bk,true],[branch(.21,2.2,.85,s+4.2,2.4),bk,true]];
  const G=['#3f6e2e','#4b7d33','#365f28','#4f8236'];
  [[0,4.9,0,2.7],[2.1,4.2,.5,2.1],[-2,4.3,-.6,2.2],[.4,4.1,2.1,2],[-.5,4,-2.2,2],[.2,6.1,.1,2]].forEach(([x,y,z,r],i)=>{if(i)p.push([limb(0,2.4,0,x*.85,y-.4,z*.85,.18),'#4e3c2e',true]);leafy(p,r,x,y,z,.72,G[i%4],16,s+i*2)});
  return merge(p)}
export function bushGeo(s,flower){const G=flower?['#ffffff','#f2f2ea']:['#5a8a37','#66963f','#4f7d31'];const p=[];
  [[0,.62,0,1],[.85,.48,.3,.8],[-.72,.45,-.35,.78],[.1,.42,-.8,.7]].forEach(([x,y,z,r],i)=>leafy(p,r,x,y,z,.78,G[i%G.length],flower?11:12,s+i,i<2,flower?'#3f6a2c':null));
  return merge(p)}
export function rockGeo(s,kind){const g=new THREE.SphereGeometry(1,22,16);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    const n=fbm3(x*1.5+s,y*1.5,z*1.5),rg=1-Math.abs(vn3(x*3.2+s,y*3.2,z*3.2)*2-1);
    let f=.72+.42*n+.1*rg;let X=x*f,Y=y*f,Z=z*f;
    if(kind===1){Y*=.48;X*=1.25}else if(kind===2){Y*=1.05;X*=.85;Z*=.9}else Y*=.78;
    if(Y>.42*(kind===1?.5:1))Y=.42*(kind===1?.5:1)+(Y-.42*(kind===1?.5:1))*.35;
    Y=Math.max(Y,-.3);p.setXYZ(i,X*1.3,Y,Z)}
  g.computeVertexNormals();
  return merge([[g,(x,y,z,nx,ny,nz,c)=>{const n=fbm3(x*1.2+s,y*1.2,z*1.2),st=Math.sin(y*16+n*5);
    c.set('#a7968c').lerp(cA.set('#8d7d77'),vn3(x*2+s,y*2,z*2));
    c.multiplyScalar(.93+.07*st);
    c.lerp(cA.set('#62554f'),smooth(.42,.28,n)*.7);
    if(vn3(x*7+s,y*7,z*7)>.78)c.lerp(cA.set('#cdbf94'),.55);
    if(ny>.45)c.lerp(cA.set('#5f8a3c'),smooth(.45,.85,ny)*smooth(.35,.6,vn3(x*2.3,y*2.3+s,z*2.3))*.9);
    if(y<-.15)c.multiplyScalar(.8)}]])}
export function frondGeo(n,len,wid,arch,lift){const parts=[];for(let k=0;k<n;k++){const g=new THREE.PlaneGeometry(wid,len,1,5);const q=g.attributes.position;
  for(let i=0;i<q.count;i++){const v=q.getY(i)+len/2,x=q.getX(i);q.setXYZ(i,x,-arch*v*v+lift*v-Math.abs(x)*.25,v)}
  g.computeVertexNormals();g.rotateY(k/n*Math.PI*2+Math.random()*.35);parts.push([g,'#ffffff'])}return merge(parts)}
export const PALM_H=8.6,PALM_B=.3,CROWN=new THREE.Vector3(PALM_B*PALM_H,PALM_H,0);
export function palmTrunkGeo(){const g=trunk(.3,.19,PALM_H,PALM_B,10,22);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i),cx=PALM_B*y*y/PALM_H,f=(1+.55*Math.exp(-y*1.6))*(1+.045*Math.sin(y*13));
    p.setX(i,(p.getX(i)-cx)*f+cx);p.setZ(i,p.getZ(i)*f)}g.computeVertexNormals();
  const parts=[[g,(x,y,z,nx,ny,nz,c)=>{c.set('#9b7b5a').lerp(cA.set('#6c5238'),Math.pow(.5+.5*Math.sin(y*13),3)*.8);if(y>PALM_H-.8)c.lerp(cA.set('#7a6a3a'),.6)}]];
  for(let i=0;i<5;i++){const a=i*1.3;parts.push([blob(.2,CROWN.x+Math.cos(a)*.32,PALM_H-.35-Math.random()*.15,Math.sin(a)*.32,1.1,i,.06,8,6),i%2?'#6b5a2c':'#8a8a3a'])}
  parts.push([blob(.38,CROWN.x,PALM_H+.05,0,.7,3,.1,8,6),'#6e6a36']);
  return merge(parts)}
export function palmCrownGeo(){const parts=[];
  const frond=(len,wid,elev,az,lift,droop,col)=>{const g=new THREE.PlaneGeometry(wid,len,2,10);const q=g.attributes.position;
    for(let i=0;i<q.count;i++){const v=q.getY(i)+len/2,t=v/len,x=q.getX(i)*smooth(0,.12,t);
      const y=lift*v-droop*v*v-Math.abs(x)*(.35+.5*t),tw=.18*t;q.setXYZ(i,x*Math.cos(tw)-y*Math.sin(tw)*.3,y,v)}
    g.computeVertexNormals();g.rotateX(-elev);g.rotateY(az);g.translate(CROWN.x,CROWN.y,CROWN.z);parts.push([g,col])};
  for(let k=0;k<6;k++)frond(4.6,2.3,.55,k/6*6.283+.3,.42,.05,'#ffffff');
  for(let k=0;k<9;k++)frond(5.6,2.7,.12,k/9*6.283,.32,.085,'#f2f2e6');
  for(let k=0;k<3;k++)frond(4.2,1.8,-.75,k*2.1+1,.1,.02,'#b09060');
  return merge(parts)}
