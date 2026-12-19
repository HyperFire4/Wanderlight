/* Highcrest in full detail: bastions with battlements, the gatehouse, palace ranges, the chapel and towers with
   windows, doors, spires, lanterns and flags. Downloaded only when you come near, then built a few pieces per
   frame so the game never stutters (see castle.js). Everything is in the castle's local frame (castleplan.js). */
import * as THREE from 'three';
import {MOBILE,vn} from './util.js';
import {TIME,FOG,FOGD,GLNOISE,W} from './scene.js';
import {merge} from './helpers.js';
import {BASTION,BASTION_TOWERS,BUILDINGS,FOUNTAIN,GATE,GATEHOUSE,RAMP,WALL,bounds,FLYING,ARCADE,rampY} from './castleplan.js';
import {PAL,SAND,BAST,TRIM,slate,Bx,Cy,Cone,gable,gableEnds,lanternParts,postLamp} from './castle.js';
import {triUV} from './castletex.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

let seed=777;const R=()=>{seed=seed*16807%2147483647;return (seed-1)/2147483646};
const LO=MOBILE;
const WOOD=(x,y,z,nx,ny,nz,c)=>{c.copy(PAL.wood).lerp(PAL.wood2,Math.abs(Math.sin((x+z)*9)))},IRON='#3a3634',GOLD='#d8b25a';
const glassCol=(x,y,z,nx,ny,nz,c)=>{c.copy(PAL.glass).lerp(new THREE.Color('#5a6f8c'),Math.max(0,ny)*.3+.25*Math.abs(Math.sin(x*3+y*2+z)))};

/* a wall face: centre (cx,cz) of the building, outward normal n, distance off from the centre. Parts are built
   in face space (u along the wall, v up, w outward) and moved into place with this matrix. */
const faceM=(cx,cz,nx,nz,off)=>new THREE.Matrix4().set(nz,0,nx,cx+nx*off, 0,1,0,0, -nx,0,nz,cz+nz*off, 0,0,0,1);
const on=(M,g)=>g.applyMatrix4(M);

/* pointed (gothic) window: glass, side jambs, sill and an arched hood */
function lancet(B,M,u,v,w,h,lit){const g=new THREE.BufferGeometry(),a=h-w/2,W=.05;
  g.setAttribute('position',new THREE.Float32BufferAttribute([u-w/2,v,W, u+w/2,v,W, u+w/2,v+a,W, u-w/2,v,W, u+w/2,v+a,W, u-w/2,v+a,W, u-w/2,v+a,W, u+w/2,v+a,W, u,v+h,W],3));
  g.computeVertexNormals();(lit?B.lit:B.dark).push([on(M,g),glassCol]);
  B.s.push([on(M,Bx(w+.5,.16,.34,u,v-.08,.13)),TRIM]);
  if(LO)return;
  for(const s of[-1,1])B.s.push([on(M,Bx(.17,a,.24,u+s*(w/2+.08),v+a/2,.08)),TRIM]);
  const L=(w/2+.17)*1.42;for(const s of[-1,1]){const b=new THREE.BoxGeometry(L,.17,.24);b.rotateZ(-s*Math.PI/4);b.translate(u+s*w/4,v+a+w/4+.04,.08);B.s.push([on(M,b),TRIM])}
  if(w>1.4)B.s.push([on(M,Bx(.1,a,.1,u,v+a/2,.08)),TRIM])}
/* a round window (the chapel's rose) */
function rose(B,M,u,v,r){const g=new THREE.CircleGeometry(r,LO?10:18).translate(u,v,.06);B.lit.push([on(M,g),glassCol]);
  const ring=new THREE.TorusGeometry(r+.12,.16,4,LO?10:18).translate(u,v,.08);B.s.push([on(M,ring),TRIM])}
/* shut double door under a pointed arch, with a step and two lanterns */
/* every door stands on a landing 0.9 m up, reached by four steps, with a statue in a niche either side */
export const STEP={rise:.225,n:4,tread:.38,land:.9};
function doorway(B,M0,u,w,h,grand=false){const M=M0.clone().multiply(new THREE.Matrix4().makeTranslation(0,STEP.rise*STEP.n,0)),a=h-w/2,sw=w+(grand?5:1.8);
  for(let k=1;k<=STEP.n;k++){const d=STEP.land+STEP.tread*(STEP.n-k),hh=STEP.rise*k;B.s.push([on(M0,Bx(sw,hh,d,u,hh/2,d/2)),TRIM])}
  if(grand)for(const s2 of[-1,1]){const d=STEP.land+STEP.tread*STEP.n,cu=u+s2*(sw/2+.25);B.s.push([on(M0,Bx(.5,1.9,d,cu,.95,d/2)),SAND],[on(M0,Bx(.62,.18,d+.1,cu,1.95,d/2)),TRIM]);
    /* a stone ball on each cheek wall, where statues used to stand */
    B.s.push([on(M0,new THREE.SphereGeometry(.24,10,8).translate(cu,2.28,d-.45)),TRIM])}
  B.s.push([on(M,Bx(w,a,.16,u,a/2,.06)),WOOD]);
  const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute([u-w/2,a,.14, u+w/2,a,.14, u,h,.14],3));tg.computeVertexNormals();B.s.push([on(M,tg),WOOD]);
  for(const y of[.9,a-.9])B.s.push([on(M,Bx(w,.12,.1,u,y,.2)),IRON]);B.s.push([on(M,Bx(.06,a,.1,u,a/2,.2)),IRON]);
  for(const s of[-1,1])B.s.push([on(M,Bx(.42,a,.4,u+s*(w/2+.21),a/2,.14)),TRIM]);
  const L=(w/2+.42)*1.42;for(const s of[-1,1]){const b=new THREE.BoxGeometry(L,.34,.4);b.rotateZ(-s*Math.PI/4);b.translate(u+s*w/4,a+w/4+.1,.14);B.s.push([on(M,b),TRIM])}
  for(const s of[-1,1])lamp(B,M,u+s*(w/2+.9),a+.2,.45)}

/* a robed stone figure on a small base: one holds a staff, one a book, one rests on a sword */
const MARBLE=(x,y,z,nx,ny,nz,c)=>{c.set('#e2dbcd').lerp(cM.set('#b3aa98'),vn(x*2.1+z*1.7,y*2.3)*.55);if(ny<-.3)c.multiplyScalar(.82)};const cM=new THREE.Color();
function statue(B,pos,M,_,s=1,pose=0){const P=[],seg=LO?6:9;
  P.push(new THREE.CylinderGeometry(.24,.43,1.25,seg).translate(0,.62,0),new THREE.CylinderGeometry(.25,.24,.58,seg).translate(0,1.52,0),new THREE.BoxGeometry(.64,.17,.3).translate(0,1.8,0),
    new THREE.CylinderGeometry(.07,.08,.12,6).translate(0,1.94,0),new THREE.SphereGeometry(.135,seg,6).translate(0,2.08,0),new THREE.BoxGeometry(.5,.12,.5).translate(0,.06,0));
  if(pose===0){P.push(new THREE.BoxGeometry(.12,.62,.13).rotateZ(.12).translate(.34,1.48,0),new THREE.BoxGeometry(.12,.6,.13).rotateZ(-2.5).translate(-.42,1.95,.05),new THREE.CylinderGeometry(.025,.025,2.3,4).translate(-.56,1.25,.08))}
  else if(pose===1){P.push(new THREE.BoxGeometry(.5,.12,.22).translate(0,1.42,.2),new THREE.BoxGeometry(.26,.32,.07).rotateX(-.4).translate(0,1.55,.3),new THREE.BoxGeometry(.3,.08,.3).translate(0,2.2,0))}
  else{P.push(new THREE.BoxGeometry(.07,1.15,.03).translate(0,.88,.3),new THREE.BoxGeometry(.36,.05,.06).translate(0,1.47,.3),new THREE.BoxGeometry(.3,.13,.16).translate(0,1.55,.25),new THREE.ConeGeometry(.15,.22,seg).translate(0,2.24,0))}
  /* face the same way as the wall it stands at */
  const e=new THREE.Vector3(0,0,1).transformDirection(M),yaw=Math.atan2(e.x,e.z);for(const g of P)B.s.push([g.scale(s,s,s).rotateY(yaw).translate(pos.x,pos.y,pos.z),MARBLE])}
/* a shallow pointed niche: a darker recess with a moulded hood and a shelf */
function niche(B,M,u,v,w,h){const a=h-w/2;B.s.push([on(M,Bx(w,a,.04,u,v+a/2,.03)),'#7a6f60']);const t=new THREE.BufferGeometry();t.setAttribute('position',new THREE.Float32BufferAttribute([u-w/2,v+a,.05, u+w/2,v+a,.05, u,v+h,.05],3));t.computeVertexNormals();B.s.push([on(M,t),'#7a6f60']);
  const L=(w/2+.16)*1.42;for(const s of[-1,1]){const b=new THREE.BoxGeometry(L,.16,.2);b.rotateZ(-s*Math.PI/4);b.translate(u+s*w/4,v+a+w/4+.06,.1);B.s.push([on(M,b),TRIM])}
  for(const s of[-1,1])B.s.push([on(M,Bx(.14,a,.18,u+s*(w/2+.07),v+a/2,.09)),TRIM]);B.s.push([on(M,Bx(w+.4,.2,.5,u,v-.1,.25)),TRIM])}
/* corner stones: alternately long and short blocks standing proud at a building's corners */
function quoins(B,x,z,sx,sz,h){if(LO)return;for(let y=1,k=0;y<h-.6;y+=.56,k++){const l=k%2?.9:.5;B.s.push([Bx(l,.5,.1,x-sx*l/2,y+.25,z+sz*.05),TRIM],[Bx(.1,.5,k%2?.5:.9,x+sx*.05,y+.25,z-sz*(k%2?.25:.45)),TRIM])}}
/* a band of little pointed arches under the cornice */
function frieze(B,M,u0,u1,y){if(LO)return;for(let u=u0+.6;u<u1-.5;u+=1.1){for(const s of[-1,1]){const b=new THREE.BoxGeometry(.5,.09,.1);b.rotateZ(-s*.9);b.translate(u+s*.17,y,.06);B.s.push([on(M,b),TRIM])}B.s.push([on(M,Bx(.09,.5,.1,u-.55,y-.3,.06)),TRIM])}}
/* a wall lantern: a back plate fixed to the wall, an iron arm, and the lantern hanging from its tip */
function lamp(B,M,u,v,w){const S=[],G=[],k=.8;w=Math.max(w,.5);
  S.push([Bx(.3,.55,.06,u,v+.28,.03),IRON],[Bx(.07,.07,w,u,v+.5,w/2),IRON],[Bx(.05,.36,.05,u,v+.32,w*.45).rotateX(0),IRON],[Bx(.04,.22,.04,u,v+.38,w),IRON]);
  lanternParts(S,G,u,v-.62,w,k);for(const [g,c] of S)B.s.push([on(M,g),c]);for(const [g,c] of G)B.lamp.push([on(M,g),c])}
/* a lamp post standing on the ground (courtyard frame) */
function lampPost(B,x,y,z,s=1){const S=[],G=[];postLamp(S,G,x,y,z,s,TRIM);B.s.push(...S);B.lamp.push(...G)}
/* battlements along a face: a parapet and merlons, from u0 to u1 at height y */
function merlons(B,M,u0,u1,y,col,th=.6,step=2.1){const L=u1-u0;B.s.push([on(M,Bx(L,1.05,th,(u0+u1)/2,y+.52,-th/2)),col]);
  const n=Math.max(1,Math.floor(L/step));for(let i=0;i<n;i++){const u=u0+(i+.5)*L/n;B.s.push([on(M,Bx(.95,.75,th,u,y+1.05+.37,-th/2)),col])}}
/* a ring of battlements on a round tower */
function ringMerlons(B,x,z,r,y,col){B.s.push([Cy(r+.35,r+.35,1.05,x,y,z,LO?12:20,true),col],[Cy(r+.05,r+.05,1.05,x,y,z,LO?12:20,true).scale(1,1,1),col]);
  const n=Math.max(6,Math.round(r*2*Math.PI/2.1));for(let i=0;i<n;i++){const a=i/n*6.2832;B.s.push([Bx(.9,.75,.5,x+Math.cos(a)*(r+.1),y+1.05+.37,z+Math.sin(a)*(r+.1),-a+Math.PI/2),col])}}
/* ornament: a pinnacle (slim shaft, steep cap, gilded knob), a finial with a weather vane, a row of corbels, ridge cresting, a gargoyle */
function pinnacle(B,x,y,z,s=1){B.s.push([Bx(.55*s,1.6*s,.55*s,x,y+.8*s,z),SAND],[Cone(.42*s,2.4*s,x,y+1.6*s,z,4,Math.PI/4),slate]);if(!LO)B.s.push([new THREE.SphereGeometry(.13*s,5,3).translate(x,y+4.1*s,z),GOLD])}
function finial(B,x,y,z,s=1,vane=false){B.s.push([Cy(.05*s,.03*s,1.8*s,x,y,z,4),GOLD],[new THREE.SphereGeometry(.2*s,6,4).translate(x,y+.5*s,z),GOLD]);
  if(vane&&!LO)B.s.push([Bx(1.4*s,.5*s,.04,x+.5*s,y+1.4*s,z),GOLD],[Bx(.06,.06,.9*s,x,y+1.1*s,z),GOLD])}
function goldBand(B,x,y,z,r,seg){B.s.push([Cy(r,r*.97,.35,x,y,z,seg,true),GOLD])}
function corbels(B,M,u0,u1,y,col=TRIM){if(LO)return;const n=Math.max(1,Math.round((u1-u0)/1.05));for(let i=0;i<n;i++){const u=u0+(i+.5)*(u1-u0)/n;B.s.push([on(M,Bx(.34,.7,.55,u,y-.35,.2)),col]);B.s.push([on(M,Bx(.34,.25,.35,u,y-.82,.12)),col])}}
function ringCorbels(B,x,z,r,y,col=TRIM){if(LO)return;const n=Math.max(8,Math.round(r*2*Math.PI/1.05));for(let i=0;i<n;i++){const a=i/n*6.2832;B.s.push([Bx(.34,.7,.55,x+Math.cos(a)*(r+.2),y-.35,z+Math.sin(a)*(r+.2),-a+Math.PI/2),col])}}
function cresting(B,x0,x1,y,z){if(LO)return;for(let v=.8;v<x1-x0-.5;v+=1.4)B.s.push([Cone(.11,.75,x0+v,y,z,4),v%4.2<1.5?GOLD:'#2d333f'])}
function gargoyle(B,x,y,z,dx,dz){if(LO)return;const a=Math.atan2(dz,dx);B.s.push([Bx(1.6,.35,.38,x+dx*.8,y,z+dz*.8,-a),TRIM],[Bx(.45,.5,.5,x+dx*1.55,y+.05,z+dz*1.55,-a),TRIM])}

/* a waving banner on a pole */
function flag(B,x,y,z,s=1){B.s.push([Cy(.07,.05,3.2*s,x,y,z,5),IRON],[new THREE.SphereGeometry(.16*s,6,4).translate(x,y+3.2*s,z),GOLD]);
  const g=new THREE.PlaneGeometry(2.4*s,1.4*s,8,2).translate(1.2*s,0,0);const c=[],P=g.attributes.position;
  for(let i=0;i<P.count;i++){const yy=P.getY(i);const k=Math.abs(yy)<.18*s?1:0;c.push(k?.85:.12,k?.68:.42,k?.32:.48)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.translate(x,y+2.5*s,z);B.flag.push([g,'attr'])}

/* ---------- the parts, as a list of tasks ---------- */
function tasks(B){const T=[];
  /* bastions: a sandstone retaining wall around the hilltop with a crenellated parapet on its outer edge */
  const n=BASTION.length;
  for(let i=0;i<n;i++)T.push(()=>{const [x0,z0]=BASTION[i],[x1,z1]=BASTION[(i+1)%n],L=Math.hypot(x1-x0,z1-z0),nx=(z1-z0)/L,nz=-(x1-x0)/L,cx=(x0+x1)/2,cz=(z0+z1)/2,M=faceM(cx,cz,nx,nz,0);
    const gate=x0===GATE.x&&x1===GATE.x,spans=gate?[[-L/2,-GATE.w/2],[GATE.w/2,L/2]]:[[-L/2-.4,L/2+.4]];
    for(const [a,b] of spans){const m=(a+b)/2,l=b-a;
      B.s.push([on(M,Bx(l,-WALL.down+.01,WALL.thick,m,WALL.down/2,-.35+WALL.thick/2)),BAST]);
      B.s.push([on(M,Bx(l,.4,.5,m,-.2,WALL.thick-.35+.12)),TRIM]);
      B.s.push([on(M,Bx(l,1.2,1.2,m,WALL.down+3,WALL.thick-.35+.3)),BAST]);
      merlons(B,M.clone().multiply(new THREE.Matrix4().makeTranslation(0,0,WALL.thick-.35)),a,b,0,BAST,.7);
      /* lanterns along the inner edge of the parapet */
      for(let u=a+6;u<b-3;u+=14){const p=new THREE.Vector3(u,0,WALL.thick-1.45).applyMatrix4(M);lampPost(B,p.x,0,p.z,.9)}}});
  for(const [x,z,r] of BASTION_TOWERS)T.push(()=>{B.s.push([Cy(r,r,2.6-WALL.down,x,WALL.down,z,LO?14:24),BAST],[Cy(r+.35,r,.8,x,2.4,z,LO?14:24),TRIM]);ringMerlons(B,x,z,r,2.9,BAST);
    B.s.push([Cy(r-.4,r-.4,.2,x,2.6,z,LO?14:24),'#9b8f7c']);if(x===50||x===-40){const tall=x===50?9:12;B.s.push([Cy(r*.62,r*.62,3.2,x,2.9,z,12),SAND],[Cone(r*.75,tall,x,6.1,z,LO?10:16),slate]);goldBand(B,x,6.1+tall*.35,z,r*.5,LO?10:16);finial(B,x,6.1+tall-.2,z,1)}else ringCorbels(B,x,z,r,2.4,BAST)});
  /* gatehouse: two square towers, the arch between them, a raised portcullis and the open gates */
  T.push(()=>{for(const g of GATEHOUSE){const h=g.h-WALL.down;B.s.push([Bx(g.s,h,g.s,g.x,WALL.down+h/2,g.z),BAST],[Bx(g.s+.5,.4,g.s+.5,g.x,g.h-.2,g.z),TRIM],[Cone(g.s*.78,g.roof,g.x,g.h,g.z,4,Math.PI/4),slate]);finial(B,g.x,g.h+g.roof-.2,g.z,.9);for(const [dx,dz] of[[-1,-1],[1,-1],[-1,1],[1,1]])pinnacle(B,g.x+dx*g.s/2,g.h,g.z+dz*g.s/2,.8);for(const [nx,nz] of[[-1,0],[1,0],[0,-1],[0,1]])corbels(B,faceM(g.x,g.z,nx,nz,g.s/2),-g.s/2,g.s/2,g.h-.4);
      for(const [nx,nz] of [[-1,0],[1,0],[0,Math.sign(g.z)]]){const M=faceM(g.x,g.z,nx,nz,g.s/2);lancet(B,M,0,5.4,.9,2.2,R()<.6);if(!LO)lancet(B,M,0,1.3,.6,1.6,false)}}
    const M=faceM(GATE.x,0,-1,0,1.4);B.s.push([on(M,Bx(GATE.w+1.6,11-GATE.h,2.8,0,(11+GATE.h)/2,-1.4)),BAST]);
    /* jambs: solid stone between the gate opening and each tower, so no sky shows through */
    for(const sg of[-1,1])B.s.push([Bx(5.2,11-WALL.down,.8,GATE.x-1,(11+WALL.down)/2,sg*(GATE.w/2+.38)),BAST]);
    const ag=new THREE.BufferGeometry(),a=GATE.h-1.6,w=GATE.w/2;ag.setAttribute('position',new THREE.Float32BufferAttribute([-w,a,.02, 0,GATE.h,.02, -w,GATE.h,.02, w,a,.02, w,GATE.h,.02, 0,GATE.h,.02],3));ag.computeVertexNormals();B.s.push([on(M,ag),BAST]);
    const L=w*1.12;for(const s of[-1,1]){const b=new THREE.BoxGeometry(L+.6,.45,.5);b.rotateZ(-s*Math.atan2(1.6,w));b.translate(s*w/2,a+.8,.15);B.s.push([on(M,b),TRIM])}
    for(let i=-5;i<=5;i++)B.s.push([on(M,Bx(.1,2.2,.1,i*w/5.5,GATE.h-.6,-.9)),IRON]);for(let k=0;k<2;k++)B.s.push([on(M,Bx(GATE.w,.1,.1,0,GATE.h-.2-k*.9,-.9)),IRON]);
    for(const s of[-1,1])B.s.push([Bx(2.5,GATE.h-.9,.2,GATE.x+.2,(GATE.h-.9)/2,s*(w-.25)),WOOD]);
    merlons(B,faceM(GATE.x,0,-1,0,1.4),-GATE.w/2-.2,GATE.w/2+.2,11,BAST,.6,1.6);
    {const MT=faceM(GATE.x,0,-1,0,GATE.x-GATEHOUSE[0].x+GATEHOUSE[0].s/2);for(const s of[-1,1])lamp(B,MT,s*(w+1.45),4.3,.5)}
    /* a carved panel over the arch in place of the old statues */
    B.s.push([on(M,Bx(3.6,1.6,.2,0,7.3,.1)),TRIM],[on(M,Bx(3.1,1.15,.12,0,7.3,.24)),BAST]);});
  /* the ramp up to the gate: paving edged with low walls, and an outer gate at its foot */
  T.push(()=>{const dx=RAMP.x0-RAMP.x1,dy=-RAMP.y1,L=Math.hypot(dx,dy),ang=Math.atan2(dy,dx),mx=(RAMP.x0+RAMP.x1)/2,my=RAMP.y1/2;
    for(const s of[-1,1]){const b=new THREE.BoxGeometry(L,7,.6);b.translate(0,-2.6,0);b.rotateZ(ang);b.translate(mx,my,s*(RAMP.w/2+.3));B.s.push([b,BAST]);
      const c=new THREE.BoxGeometry(L,.25,.8);c.translate(0,.95,0);c.rotateZ(ang);c.translate(mx,my,s*(RAMP.w/2+.3));B.s.push([c,TRIM]);
      B.s.push([Bx(1.3,7,1.3,RAMP.x1,RAMP.y1+1.5,s*(RAMP.w/2+.8)),BAST],[Cone(1.05,1.8,RAMP.x1,RAMP.y1+5,s*(RAMP.w/2+.8),4,Math.PI/4),slate]);
      lamp(B,faceM(RAMP.x1,s*(RAMP.w/2+.8),-1,0,.65),0,RAMP.y1+3.3,.3)}
    B.s.push([Bx(1.5,1.1,RAMP.w+2.9,RAMP.x1,RAMP.y1+4.5,0),BAST])});
  /* the fountain in the courtyard */
  /* the fountain: a basin, a pedestal with a bowl that spills a curtain of water, a figure on top, and four arcing jets */
  T.push(()=>{const {x,z,r}=FOUNTAIN,s=LO?14:24;B.s.push([Cy(r,r,.75,x,0,z,s,true),TRIM],[Cy(r-.35,r-.35,.75,x,0,z,s,true),TRIM],[new THREE.RingGeometry(r-.35,r,s).rotateX(-Math.PI/2).translate(x,.75,z),TRIM],
      [Cy(r+.2,r+.2,.18,x,0,z,s),TRIM],[Cy(.45,.35,2.2,x,0,z,10),TRIM],[Cy(.4,1.3,.5,x,2,z,14),TRIM],[Cy(1.32,1.3,.14,x,2.5,z,14),TRIM],[Cy(.28,.2,.5,x,2.5,z,8),TRIM]);
    B.s.push([Cy(.18,.7,.32,x,3,z,14),TRIM],[Cy(.72,.7,.1,x,3.32,z,14),TRIM],[Cy(.12,.09,.55,x,3.4,z,8),TRIM],[new THREE.SphereGeometry(.2,10,8).scale(1,1.3,1).translate(x,4.12,z),TRIM]);
    for(let i=0;i<4;i++){const a=i/4*6.2832+.4;B.s.push([new THREE.SphereGeometry(.22,8,6).scale(1,.8,1.3).rotateY(-a).translate(x+Math.cos(a)*(r-.15),.95,z+Math.sin(a)*(r-.15)),TRIM])}
    B.fx.push(waterMesh(new THREE.CircleGeometry(r-.35,s).rotateX(-Math.PI/2).translate(x,.62,z),'pool'),waterMesh(new THREE.CylinderGeometry(1.3,1.75,1.9,s,1,true).translate(x,1.55,z),'fall'));
    for(let i=0;i<4;i++){const a=i/4*6.2832+.4,c=Math.cos(a),sn=Math.sin(a),p0=new THREE.Vector3(x+c*(r-.6),.95,z+sn*(r-.6)),p2=new THREE.Vector3(x+c*.6,.62,z+sn*.6),p1=new THREE.Vector3(x+c*(r*.55),2.3,z+sn*(r*.55));
      B.fx.push(waterMesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0,p1,p2),LO?8:16,.06,5,false),'jet'))}
    /* flagstones over the courtyard and up the ramp */
    const sh=new THREE.Shape(BASTION.map(([bx,bz])=>new THREE.Vector2(bx,-bz)));B.pave.push(new THREE.ShapeGeometry(sh).rotateX(-Math.PI/2).translate(0,.05,0));
    const n=24;for(let i=0;i<n;i++){const xa=RAMP.x1+(RAMP.x0-2-RAMP.x1)*i/n,xb=RAMP.x1+(RAMP.x0-2-RAMP.x1)*(i+1)/n,ya=rampY(xa)+.06,yb=rampY(xb)+.06,w=RAMP.w/2,g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute([xa,ya,-w, xa,ya,w, xb,yb,w, xa,ya,-w, xb,yb,w, xb,yb,-w],3));g.computeVertexNormals();B.pave.push(g)}
    B.pave.push(new THREE.PlaneGeometry(GATE.w+.4,4.6).rotateX(-Math.PI/2).translate(GATE.x-.6,.06,0))});
  for(const b of BUILDINGS)T.push(...building(B,b));
  return T}

function building(B,b){const T=[],bb=bounds(b),cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,hx=(bb.x1-bb.x0)/2,hz=(bb.z1-bb.z0)/2,t=.8,fh=b.h/b.floors;
  const sides={'-x':[-1,0,hx,hz],'+x':[1,0,hx,hz],'-z':[0,-1,hz,hx],'+z':[0,1,hz,hx]};
  if(b.kind==='hall'||b.kind==='tower'){
    T.push(()=>{/* hollow shell: four walls, a plinth, string courses at each floor and a cornice */
      B.s.push([Bx(2*hx,b.h,t,cx,b.h/2,bb.z0+t/2),SAND],[Bx(2*hx,b.h,t,cx,b.h/2,bb.z1-t/2),SAND],[Bx(t,b.h,2*hz-2*t,bb.x0+t/2,b.h/2,cz),SAND],[Bx(t,b.h,2*hz-2*t,bb.x1-t/2,b.h/2,cz),SAND]);
      B.s.push([Bx(2*hx+.5,1,2*hz+.5,cx,.5,cz),BAST]);
      for(let k=1;k<b.floors;k++)if(b.kind==='hall'||k%2===0)B.s.push([Bx(2*hx+.3,.28,2*hz+.3,cx,k*fh,cz),TRIM]);
      B.s.push([Bx(2*hx+.6,.45,2*hz+.6,cx,b.h-.2,cz),TRIM]);
      for(const [x,z,sx,sz] of [[bb.x0,bb.z0,-1,-1],[bb.x1,bb.z0,1,-1],[bb.x0,bb.z1,-1,1],[bb.x1,bb.z1,1,1]])quoins(B,x,z,sx,sz,b.h-.6)});
    /* windows and the door on each face */
    for(const k in sides)T.push(()=>{const [nx,nz,off,half]=sides[k],M=faceM(cx,cz,nx,nz,off),door=b.door.side===k;
      const tall=b.id==='chapel',bt=b.buttress&&(nz!==0);
      /* u runs along (nz,-nx), so a door offset along the wall maps to u like this */
      const du=door?(nz!==0?(b.door.at||0)*nz:-(b.door.at||0)*nx):1e9;if(door)doorway(B,M,du,b.door.w,b.door.h,b.id==='chapel');
      frieze(B,M,-half,half,b.h-1.05);
      if(k==='+x'&&(b.apse||b.id==='palace'))return;
      if(tall){if(bt){const n=Math.floor(half*2/4);for(let i=0;i<=n;i++){const u=-half+i*(2*half/n);B.s.push([on(M,Bx(.9,b.h*.82,1.3,u,b.h*.41,.65)),SAND],[on(M,Bx(.95,.4,1.45,u,b.h*.82,.6)),TRIM]);{const q=new THREE.Vector3(u,b.h*.82+.2,.65).applyMatrix4(M);pinnacle(B,q.x,q.y,q.z,.9)}
            if(i<n){const um=u+half/n;lancet(B,M,um,3.2,1.7,7.2,R()<.8)}}}
        else if(door){rose(B,M,du,b.door.h+3.9,2.2);for(const sd of[-1,1]){const bx=new THREE.BoxGeometry(3.4,.35,.4);bx.rotateZ(-sd*.85);bx.translate(du+sd*1.05,b.door.h+1.8,.35);B.s.push([on(M,bx),TRIM])}{const q=new THREE.Vector3(du,b.door.h+3.1,.35).applyMatrix4(M);finial(B,q.x,q.y,q.z,.7)}}else lancet(B,M,0,3.2,1.7,7.2,true);return}
      const step=b.kind==='tower'?(2*half>8?3.2:7):3.7,n=Math.max(1,Math.floor((2*half-1.6)/step));
      for(let f=0;f<b.floors;f++){if(b.kind==='tower'&&f===0)continue;for(let i=0;i<n;i++){const u=-half+.8+(i+.5)*(2*half-1.6)/n;if(Math.abs(u-du)<b.door.w/2+(b.id==='chapel'?4:2.8)&&f<1)continue;
          const w=b.kind==='tower'?1:1.25,h=Math.min(fh*.55,2.7);lancet(B,M,u,f*fh+fh*.3,w,h,R()<.62);
}}});
    T.push(()=>{if(b.kind==='hall'){const alongX=hx>=hz||b.apse;B.s.push([gable(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof,alongX,.6),slate],[gableEnds(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof,alongX),SAND]);
        B.s.push([alongX?Bx(2*hx+1.4,.3,.3,cx,b.h+b.roof+.05,cz):Bx(.3,.3,2*hz+1.4,cx,b.h+b.roof+.05,cz),'#3d4554']);
        if(alongX)cresting(B,bb.x0-.4,bb.x1+.4,b.h+b.roof+.2,cz);
        /* gable ends: crow-stepped edges on the south range, a pinnacle on every peak */
        for(const ex of alongX?[bb.x0,bb.x1]:[]){if(b.apse&&ex===bb.x1)continue;if(b.id==='palace'&&ex===bb.x1)continue;
          if(b.stepGables){const n=5;for(const sd of[-1,1])for(let i=0;i<n;i++){const zc=cz+sd*hz*(1-(i+.5)/n),y=b.h+b.roof*(i+1)/n;B.s.push([Bx(.9,1.1,hz/n,ex,y-.2,zc),SAND],[Bx(1,.2,hz/n+.1,ex,y+.4,zc),TRIM])}}
          pinnacle(B,ex,b.h+b.roof-.2,cz,1.1)}
        for(const [x,z,dx,dz] of [[bb.x0,bb.z0,-1,-1],[bb.x1,bb.z0,1,-1],[bb.x0,bb.z1,-1,1],[bb.x1,bb.z1,1,1]])if(!b.turrets)gargoyle(B,x,b.h-.5,z,dx*.7,dz*.7);
        if(b.arcade){/* a pointed-arch arcade along the courtyard side of the palace, with a lean-to slate roof */
          const zc=bb.z0-3.4,cols=ARCADE().map(c=>c[0]);for(const x of cols)B.s.push([Cy(.3,.3,3.5,x,.35,zc,LO?6:10),TRIM],[Bx(.75,.35,.75,x,.18,zc),TRIM],[Bx(.8,.4,.8,x,4,zc),TRIM]);
          for(let i=0;i<cols.length-1;i++){const xa=cols[i],xb=cols[i+1];if(xb-xa>4.5)continue;const w=(xb-xa)/2,m=(xa+xb)/2;
            for(const sg of[1,-1]){const g=new THREE.BufferGeometry(),zf=zc-sg*.3;g.setAttribute('position',new THREE.Float32BufferAttribute(sg>0?[xa,4.2,zf, m,5.1,zf, xa,5.3,zf, xb,4.2,zf, xb,5.3,zf, m,5.1,zf]:[xa,4.2,zf, xa,5.3,zf, m,5.1,zf, xb,4.2,zf, m,5.1,zf, xb,5.3,zf],3));g.computeVertexNormals();B.s.push([g,SAND])}
            for(const k of[-1,1]){const bx=new THREE.BoxGeometry(w*1.12,.22,.66);bx.rotateZ(-k*Math.atan2(.9,w));bx.translate(m+k*w/2,4.66,zc);B.s.push([bx,TRIM])}}
          const xa=cols[0]-.6,xb=cols[cols.length-1]+.6;B.s.push([Bx(xb-xa,.6,.7,(xa+xb)/2,5.6,zc),TRIM]);
          const rf=new THREE.BufferGeometry();rf.setAttribute('position',new THREE.Float32BufferAttribute([xa,5.9,zc-.4, xa,7.1,bb.z0, xb,5.9,zc-.4, xb,5.9,zc-.4, xa,7.1,bb.z0, xb,7.1,bb.z0],3));rf.computeVertexNormals();B.s.push([rf,slate]);
          B.s.push([Bx(xb-xa,.15,3.4,(xa+xb)/2,5.35,zc+1.7),WOOD])}
        if(b.oriels&&!LO)for(const x of[-15,-1,13]){/* bay windows on corbels, overlooking the outer wall */
          const z=bb.z1+.7,y0=fh*1.05,y1=fh*2.6;B.s.push([Bx(3,y1-y0,1.4,x,(y0+y1)/2,z),SAND],[new THREE.ConeGeometry(1.7,2.2,4).rotateY(Math.PI/4).rotateX(Math.PI).translate(x,y0-1.1,z),SAND],
            [Cone(2.2,3.2,x,y1,z,4,Math.PI/4),slate],[Bx(3.3,.3,1.7,x,y1,z),TRIM]);finial(B,x,y1+3.1,z,.8);lancet(B,faceM(x,z,0,1,.7),0,y0+.7,1.2,2.6,R()<.7);
          for(const sd of[-1,1])lancet(B,faceM(x,z,sd,0,1.5),0,y0+.9,.6,2,R()<.6)}
        if(b.id==='palace'&&!LO)for(let i=0;i<4;i++){const x=bb.x0+6+i*(2*hx-12)/3,z=bb.z0+1.6;B.s.push([Bx(1.8,2,1.6,x,b.h+1,z),SAND],[gable(x-.9,x+.9,z-.8,z+.8,b.h+2,1.2,false,.15),slate]);lancet(B,faceM(x,z,0,-1,.8),0,b.h+.3,.8,1.4,R()<.6)}
        if(b.apse){const r=hz*.9,s=LO?6:8,ex=bb.x1;B.s.push([new THREE.CylinderGeometry(r,r,b.h,s,1,true,0,Math.PI).translate(ex,b.h/2,cz),SAND],
            [new THREE.ConeGeometry(r+.5,b.roof*.85,s,1,true,0,Math.PI).translate(ex,b.h+b.roof*.425,cz),slate],[Bx(.8,.6,2*r+.6,ex,b.h,cz),TRIM]);
          for(let i=0;i<3;i++){const a=(i+.5)/3*Math.PI-Math.PI/2,nx=Math.cos(a),nz=Math.sin(a);lancet(B,faceM(ex,cz,nx,nz,r*.92),0,3.2,1.3,6.4,R()<.8)}}
        if(b.fleche){const fx=cx-2,y=b.h+b.roof;B.s.push([Cy(1,1,3.2,fx,y-1.4,cz,8),SAND],[Cy(1.25,1.25,.3,fx,y+1.8,cz,8),TRIM],[Cone(1.15,16,fx,y+2,cz,8),slate]);goldBand(B,fx,y+5,cz,.86,8);finial(B,fx,y+17.6,cz,1,true);
          for(let i=0;i<8;i++){const a=i/8*6.2832;pinnacle(B,fx+Math.cos(a)*1.25,y+1.8,cz+Math.sin(a)*1.25,.45)}}
        if(b.flying&&!LO)for(const [x,z,ph] of FLYING()){/* flying buttresses: free-standing piers, struts leaning onto the walls */
          const zw=z<cz?bb.z0:bb.z1,sg=z<cz?-1:1;B.s.push([Bx(.95,ph,1.05,x,ph/2,z),SAND],[Bx(1.2,.8,1.3,x,.4,z),BAST]);pinnacle(B,x,ph,z,.9);
          const y0=ph-1.2,y1=b.h*.9,L=Math.hypot(z-zw,y1-y0),st=new THREE.BoxGeometry(.55,.6,L);st.rotateX(sg*Math.atan2(y1-y0,Math.abs(z-zw)));st.translate(x,(y0+y1)/2,(z+zw)/2);B.s.push([st,SAND])}
        if(b.turrets)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]]){if(b.id==='palace'&&x===bb.x1&&z===bb.z1)continue;
          B.s.push([new THREE.ConeGeometry(1.45,1.6,10).rotateX(Math.PI).translate(x,b.h-5.8,z),SAND],[Cy(1.45,1.45,7.5,x,b.h-5,z,LO?8:12),SAND],[Cy(1.7,1.7,.3,x,b.h+2.4,z,12),TRIM],[Cone(1.8,6,x,b.h+2.5,z,LO?8:12),slate],[new THREE.SphereGeometry(.14,6,4).translate(x,b.h+8.6,z),GOLD])}}
      else{/* square tower: corbelled battlements, corner bartizans and a tall slate spire */
        B.s.push([Bx(2*hx+.8,.9,2*hz+.8,cx,b.h+.45,cz),TRIM]);for(const k in sides){const [nx,nz,off,half]=sides[k];merlons(B,faceM(cx,cz,nx,nz,off+.4),-half-.4,half+.4,b.h+.9,SAND,.5);corbels(B,faceM(cx,cz,nx,nz,off),-half,half,b.h)}
        const sr=Math.min(hx,hz)*1.15;B.s.push([Cone(sr,b.roof,cx,b.h+.9,cz,4,Math.PI/4),slate]);goldBand(B,cx,b.h+.9+b.roof*.42,cz,sr*.58*.82,4);finial(B,cx,b.h+.9+b.roof-.3,cz,1.3,b.id==='keep');
        if(!LO)for(const k in sides){const [nx,nz]=sides[k],y=b.h+.9+b.roof*.2,o=sr*.71*.78;B.s.push([Bx(1.3,1.6,1.3,cx+nx*o,y+.8,cz+nz*o),SAND],[Cone(1.1,2.4,cx+nx*o,y+1.6,cz+nz*o,4,Math.PI/4),slate]);
          lancet(B,faceM(cx+nx*o,cz+nz*o,nx,nz,.65),0,y+.25,.6,1.1,R()<.7)}
        if(b.bartizans)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]])B.s.push([new THREE.ConeGeometry(1.25,1.5,10).rotateX(Math.PI).translate(x,b.h-3.2,z),SAND],[Cy(1.25,1.25,4.2,x,b.h-2.5,z,LO?8:12),SAND],[Cone(1.55,8.5,x,b.h+1.7,z,LO?8:12),slate]);
        if(b.flag)flag(B,cx,b.h+b.roof+.4,cz,1.2)}});
  }else{
    /* many-sided towers: a round or octagonal shaft, windows winding up, battlements and a cone spire */
    const seg=b.kind==='oct'?8:(LO?12:18),r=b.r;
    const sh=b.kind==='oct'?Math.PI/8:0,C2=(r0,h,y,open)=>new THREE.CylinderGeometry(r0,r0,h,seg,1,open).rotateY(sh).translate(b.x,y+h/2,b.z);
    T.push(()=>{B.s.push([C2(r,b.h,0,true),SAND],[C2(r+.3,1,0),BAST]);for(let k=2;k<b.floors;k+=2)B.s.push([Cy(r+.15,r+.15,.25,b.x,k*fh,b.z,seg),TRIM]);
      B.s.push([new THREE.ConeGeometry(r+.6,1.4,seg,1,true).rotateX(Math.PI).translate(b.x,b.h-.4,b.z),TRIM]);if(!b.slim){ringMerlons(B,b.x,b.z,r+.2,b.h,SAND);ringCorbels(B,b.x,b.z,r,b.h-.5)}
      B.s.push([Cy(r*.86,r*.86,2.2,b.x,b.h,b.z,seg),SAND],[Cone(r*1.02,b.roof,b.x,b.h+2.2,b.z,seg,b.kind==='oct'?Math.PI/8:0),slate]);goldBand(B,b.x,b.h+2.2+b.roof*.4,b.z,r*.62,seg);finial(B,b.x,b.h+b.roof+1.9,b.z,1.1,b.id==='watch');
      const ap=Math.cos(Math.PI/seg)*r;
      for(let f=0;f<b.floors;f++){for(let i=0;i<(b.kind==='oct'?8:6);i+=2){const a=(i+(f%2))/(b.kind==='oct'?8:6)*6.2832,M=faceM(b.x,b.z,Math.cos(a),Math.sin(a),b.kind==='oct'?ap:r);
        if(f===0&&Math.abs(Math.sin(a)-(b.door.side==='-z'?-1:1))<.1)continue;lancet(B,M,0,f*fh+fh*.32,.85,Math.min(2.2,fh*.5),R()<.6)}}
      const M=faceM(b.x,b.z,0,b.door.side==='-z'?-1:1,b.kind==='oct'?ap:r);doorway(B,M,0,b.door.w,b.door.h);
      if(b.flag)flag(B,b.x,b.h+b.roof+2.6,b.z,1)})}
  return T}

/* moving water for the fountain: a rippling pool, a falling curtain, and jets that flow along their arc */
function waterMesh(g,kind){const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:kind==='pool'?THREE.FrontSide:THREE.DoubleSide,
  uniforms:{uTime:TIME,uDen:FOGD,uFog:{value:FOG},uNight:W.night,uK:{value:kind==='pool'?0:kind==='fall'?1:2}},
  vertexShader:`varying vec2 vUv;varying vec3 vWP;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uTime,uDen,uNight,uK;uniform vec3 uFog;varying vec2 vUv;varying vec3 vWP;${GLNOISE}
    void main(){float a;vec3 c;
      if(uK<.5){float r=length(vUv-.5)*2.;float rip=.5+.5*sin(r*28.-uTime*5.);float n=nz(vWP.xz*3.+uTime*.6);c=mix(vec3(.18,.42,.48),vec3(.75,.9,.95),rip*.35+n*.25+smoothstep(.75,1.,r)*.3);a=.82;}
      else if(uK<1.5){float s=nz(vec2(vUv.x*60.,vUv.y*6.+uTime*4.))*.6+nz(vec2(vUv.x*140.,vUv.y*14.+uTime*7.))*.4;c=mix(vec3(.55,.75,.82),vec3(.95,.98,1.),s);a=(.25+.45*s)*smoothstep(0.,.12,vUv.y)*smoothstep(1.,.9,vUv.y);}
      else{float s=nz(vec2(vUv.y*8.,vUv.x*30.-uTime*6.));c=mix(vec3(.6,.8,.88),vec3(1.),s);a=.45+.35*s;}
      c*=mix(1.,.3,uNight);float d=length(cameraPosition-vWP),f=1.-exp(-pow(uDen*d,2.));gl_FragColor=vec4(mix(c,uFog,f),a);}`}));m.renderOrder=3;return m}

/* ---------- builder: runs the tasks a few milliseconds per frame, then merges them into a handful of meshes ---------- */
export function makeBuilder(M){const B={s:[],lit:[],dark:[],lamp:[],flag:[],fx:[],pave:[]},group=new THREE.Group(),list=tasks(B);let i=0,phase=0;
  const flagMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  flagMat.onBeforeCompile=sh=>{sh.uniforms.uTime=TIME;sh.vertexShader='uniform float uTime;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n float fu=clamp(uv.x,0.,1.);transformed.z+=sin(uTime*4.+uv.x*6.+position.x)*.35*fu;transformed.y-=fu*fu*.25;')};
  flagMat.customProgramCacheKey=()=>'castleflag';
  const add=(parts,mat,shadow,name,uv)=>{if(!parts.length)return;const g=merge(parts);if(uv)triUV(g,uv);const m=new THREE.Mesh(g,mat);m.castShadow=!!shadow;m.receiveShadow=true;m.name=name;group.add(m);return m};
  const kind=p=>p[1]===slate?'roof':(p[1]===SAND||p[1]===BAST)?'stone':'trim';
  const self={group,done:false,ms:0,frames:0,
    step(ms){const t0=performance.now();self.frames++;
      while(performance.now()-t0<ms){
        if(phase===0){if(i<list.length){list[i++]();continue}phase=1;continue}
        /* merge the stone in batches so no single frame does too much */
        if(phase===1){const chunk=B.s.splice(0,LO?260:380);add(chunk.filter(p=>kind(p)==='stone'),M.stone,true,'stone',4);add(chunk.filter(p=>kind(p)==='roof'),M.roof,true,'roof',3);add(chunk.filter(p=>kind(p)==='trim'),M.trim,true,'trim');if(!B.s.length)phase=2;continue}
        if(phase===2){for(const m of B.fx)group.add(m);
          if(B.pave.length){const pm=new THREE.Mesh(triUV(mergeGeometries(B.pave.map(g=>g.index?g.toNonIndexed():g).map(g=>{g.deleteAttribute('uv');return g})),3),M.pave);pm.receiveShadow=true;pm.name='paving';group.add(pm)}
          add(B.lit,M.lit,false,'lit');add(B.dark,M.dark,false,'dark');add(B.flag,flagMat,true,'flags');group.userData.lamps=add(B.lamp,M.lamp,false,'lamps');
          let tri=0;group.traverse(o=>{if(o.geometry)tri+=o.geometry.attributes.position.count/3});group.userData.tris=tri;self.done=true;self.ms+=performance.now()-t0;group.userData.buildMs=Math.round(self.ms);group.userData.frames=self.frames;return}}
      self.ms+=performance.now()-t0}};
  return self}
