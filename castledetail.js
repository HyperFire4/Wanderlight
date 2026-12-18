/* Highcrest in full detail: bastions with battlements, the gatehouse, palace ranges, the chapel and towers with
   windows, doors, spires, lanterns and flags. Downloaded only when you come near, then built a few pieces per
   frame so the game never stutters (see castle.js). Everything is in the castle's local frame (castleplan.js). */
import * as THREE from 'three';
import {MOBILE} from './util.js';
import {TIME} from './scene.js';
import {merge} from './helpers.js';
import {BASTION,BASTION_TOWERS,BUILDINGS,FOUNTAIN,GATE,GATEHOUSE,RAMP,WALL,bounds} from './castleplan.js';
import {PAL,SAND,BAST,TRIM,slate,Bx,Cy,Cone,gable,gableEnds} from './castle.js';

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
function doorway(B,M,u,w,h){const a=h-w/2;B.s.push([on(M,Bx(w,a,.16,u,a/2,.06)),WOOD]);
  const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.Float32BufferAttribute([u-w/2,a,.14, u+w/2,a,.14, u,h,.14],3));tg.computeVertexNormals();B.s.push([on(M,tg),WOOD]);
  for(const y of[.9,a-.9])B.s.push([on(M,Bx(w,.12,.1,u,y,.2)),IRON]);B.s.push([on(M,Bx(.06,a,.1,u,a/2,.2)),IRON]);
  for(const s of[-1,1])B.s.push([on(M,Bx(.42,a,.4,u+s*(w/2+.21),a/2,.14)),TRIM]);
  const L=(w/2+.42)*1.42;for(const s of[-1,1]){const b=new THREE.BoxGeometry(L,.34,.4);b.rotateZ(-s*Math.PI/4);b.translate(u+s*w/4,a+w/4+.1,.14);B.s.push([on(M,b),TRIM])}
  B.s.push([on(M,Bx(w+2,.3,1.4,u,.15,.7)),TRIM]);
  for(const s of[-1,1])lamp(B,M,u+s*(w/2+.9),a+.2,.45)}
function lamp(B,M,u,v,w){B.s.push([on(M,Bx(.08,.08,w,u,v-.05,w/2)),IRON],[on(M,Bx(.32,.06,.32,u,v+.3,w)),IRON],[on(M,Bx(.32,.06,.32,u,v-.28,w)),IRON]);B.lamp.push([on(M,Bx(.24,.5,.24,u,v,w)),'#ffd394'])}
/* battlements along a face: a parapet and merlons, from u0 to u1 at height y */
function merlons(B,M,u0,u1,y,col,th=.6,step=2.1){const L=u1-u0;B.s.push([on(M,Bx(L,1.05,th,(u0+u1)/2,y+.52,-th/2)),col]);
  const n=Math.max(1,Math.floor(L/step));for(let i=0;i<n;i++){const u=u0+(i+.5)*L/n;B.s.push([on(M,Bx(.95,.75,th,u,y+1.05+.37,-th/2)),col])}}
/* a ring of battlements on a round tower */
function ringMerlons(B,x,z,r,y,col){B.s.push([Cy(r+.35,r+.35,1.05,x,y,z,LO?12:20,true),col],[Cy(r+.05,r+.05,1.05,x,y,z,LO?12:20,true).scale(1,1,1),col]);
  const n=Math.max(6,Math.round(r*2*Math.PI/2.1));for(let i=0;i<n;i++){const a=i/n*6.2832;B.s.push([Bx(.9,.75,.5,x+Math.cos(a)*(r+.1),y+1.05+.37,z+Math.sin(a)*(r+.1),-a+Math.PI/2),col])}}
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
      for(let u=a+6;u<b-3;u+=14)lamp(B,M.clone().multiply(new THREE.Matrix4().makeTranslation(0,0,WALL.thick-1.1)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)),-u,1.65,.3)}});
  for(const [x,z,r] of BASTION_TOWERS)T.push(()=>{B.s.push([Cy(r,r,2.6-WALL.down,x,WALL.down,z,LO?14:24),BAST],[Cy(r+.35,r,.8,x,2.4,z,LO?14:24),TRIM]);ringMerlons(B,x,z,r,2.9,BAST);
    B.s.push([Cy(r-.4,r-.4,.2,x,2.6,z,LO?14:24),'#9b8f7c']);if(x===50)B.s.push([Cy(2,2,4,x,2.9,z,12),SAND],[Cone(2.4,5,x,6.9,z,12),slate])});
  /* gatehouse: two square towers, the arch between them, a raised portcullis and the open gates */
  T.push(()=>{for(const g of GATEHOUSE){const h=g.h-WALL.down;B.s.push([Bx(g.s,h,g.s,g.x,WALL.down+h/2,g.z),BAST],[Bx(g.s+.5,.4,g.s+.5,g.x,g.h-.2,g.z),TRIM],[Cone(g.s*.78,g.roof,g.x,g.h,g.z,4,Math.PI/4),slate]);
      for(const [nx,nz] of [[-1,0],[1,0],[0,Math.sign(g.z)]]){const M=faceM(g.x,g.z,nx,nz,g.s/2);lancet(B,M,0,5.4,.9,2.2,R()<.6);if(!LO)lancet(B,M,0,1.3,.6,1.6,false)}}
    const M=faceM(GATE.x,0,-1,0,1.4);B.s.push([on(M,Bx(GATE.w+.1,11-GATE.h,2.8,0,(11+GATE.h)/2,-1.4)),BAST]);
    const ag=new THREE.BufferGeometry(),a=GATE.h-1.6,w=GATE.w/2;ag.setAttribute('position',new THREE.Float32BufferAttribute([-w,a,.02, 0,GATE.h,.02, -w,GATE.h,.02, w,a,.02, w,GATE.h,.02, 0,GATE.h,.02],3));ag.computeVertexNormals();B.s.push([on(M,ag),BAST]);
    const L=w*1.12;for(const s of[-1,1]){const b=new THREE.BoxGeometry(L+.6,.45,.5);b.rotateZ(-s*Math.atan2(1.6,w));b.translate(s*w/2,a+.8,.15);B.s.push([on(M,b),TRIM])}
    for(let i=-5;i<=5;i++)B.s.push([on(M,Bx(.1,2.2,.1,i*w/5.5,GATE.h-.6,-.9)),IRON]);for(let k=0;k<2;k++)B.s.push([on(M,Bx(GATE.w,.1,.1,0,GATE.h-.2-k*.9,-.9)),IRON]);
    for(const s of[-1,1])B.s.push([Bx(2.5,GATE.h-.9,.2,GATE.x+.2,(GATE.h-.9)/2,s*(w-.25)),WOOD]);
    merlons(B,faceM(GATE.x,0,-1,0,1.4),-GATE.w/2-.2,GATE.w/2+.2,11,BAST,.6,1.6);
    for(const s of[-1,1])lamp(B,M,s*(w+1.2),4.3,.5);flag(B,GATEHOUSE[0].x,GATEHOUSE[0].h+GATEHOUSE[0].roof-.4,GATEHOUSE[0].z,.8)});
  /* the ramp up to the gate: paving edged with low walls, and an outer gate at its foot */
  T.push(()=>{const dx=RAMP.x0-RAMP.x1,dy=-RAMP.y1,L=Math.hypot(dx,dy),ang=Math.atan2(dy,dx),mx=(RAMP.x0+RAMP.x1)/2,my=RAMP.y1/2;
    for(const s of[-1,1]){const b=new THREE.BoxGeometry(L,7,.6);b.translate(0,-2.6,0);b.rotateZ(ang);b.translate(mx,my,s*(RAMP.w/2+.3));B.s.push([b,BAST]);
      const c=new THREE.BoxGeometry(L,.25,.8);c.translate(0,.95,0);c.rotateZ(ang);c.translate(mx,my,s*(RAMP.w/2+.3));B.s.push([c,TRIM]);
      B.s.push([Bx(1.3,7,1.3,RAMP.x1,RAMP.y1+1.5,s*(RAMP.w/2+.8)),BAST],[Cone(1.05,1.8,RAMP.x1,RAMP.y1+5,s*(RAMP.w/2+.8),4,Math.PI/4),slate]);
      lamp(B,faceM(RAMP.x1,s*(RAMP.w/2+.8),-1,0,.65),0,RAMP.y1+3.3,.3)}
    B.s.push([Bx(1.5,1.1,RAMP.w+2.9,RAMP.x1,RAMP.y1+4.5,0),BAST])});
  /* the fountain in the courtyard */
  T.push(()=>{const {x,z,r}=FOUNTAIN,s=LO?14:24;B.s.push([Cy(r,r,.75,x,0,z,s,true),TRIM],[Cy(r-.35,r-.35,.75,x,0,z,s,true),TRIM],[new THREE.RingGeometry(r-.35,r,s).rotateX(-Math.PI/2).translate(x,.75,z),TRIM],
      [Cy(.45,.35,2.2,x,0,z,10),TRIM],[Cy(.4,1.3,.5,x,2,z,14),TRIM],[Cy(.25,.18,1,x,2.5,z,8),TRIM]);
    B.dark.push([new THREE.CircleGeometry(r-.35,s).rotateX(-Math.PI/2).translate(x,.6,z),'#4f8fa3'],[new THREE.CircleGeometry(1.15,12).rotateX(-Math.PI/2).translate(x,2.45,z),'#5b9ab0'])});
  for(const b of BUILDINGS)T.push(...building(B,b));
  return T}

function building(B,b){const T=[],bb=bounds(b),cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,hx=(bb.x1-bb.x0)/2,hz=(bb.z1-bb.z0)/2,t=.8,fh=b.h/b.floors;
  const sides={'-x':[-1,0,hx,hz],'+x':[1,0,hx,hz],'-z':[0,-1,hz,hx],'+z':[0,1,hz,hx]};
  if(b.kind==='hall'||b.kind==='tower'){
    T.push(()=>{/* hollow shell: four walls, a plinth, string courses at each floor and a cornice */
      B.s.push([Bx(2*hx,b.h,t,cx,b.h/2,bb.z0+t/2),SAND],[Bx(2*hx,b.h,t,cx,b.h/2,bb.z1-t/2),SAND],[Bx(t,b.h,2*hz-2*t,bb.x0+t/2,b.h/2,cz),SAND],[Bx(t,b.h,2*hz-2*t,bb.x1-t/2,b.h/2,cz),SAND]);
      B.s.push([Bx(2*hx+.5,1,2*hz+.5,cx,.5,cz),BAST]);
      for(let k=1;k<b.floors;k++)if(b.kind==='hall'||k%2===0)B.s.push([Bx(2*hx+.3,.28,2*hz+.3,cx,k*fh,cz),TRIM]);
      B.s.push([Bx(2*hx+.6,.45,2*hz+.6,cx,b.h-.2,cz),TRIM])});
    /* windows and the door on each face */
    for(const k in sides)T.push(()=>{const [nx,nz,off,half]=sides[k],M=faceM(cx,cz,nx,nz,off),door=b.door.side===k;
      const tall=b.id==='chapel',bt=b.buttress&&(nz!==0);
      /* u runs along (nz,-nx), so a door offset along the wall maps to u like this */
      const du=door?(nz!==0?(b.door.at||0)*nz:-(b.door.at||0)*nx):1e9;if(door)doorway(B,M,du,b.door.w,b.door.h);
      if(k==='+x'&&(b.apse||b.id==='palace'))return;
      if(tall){if(bt){const n=Math.floor(half*2/4);for(let i=0;i<=n;i++){const u=-half+i*(2*half/n);B.s.push([on(M,Bx(.9,b.h*.82,1.3,u,b.h*.41,.65)),SAND],[on(M,Bx(.95,.7,1.45,u,b.h*.82+.1,.6)),TRIM]);
            if(i<n){const um=u+half/n;lancet(B,M,um,3.2,1.7,7.2,R()<.8)}}}
        else if(door)rose(B,M,du,b.door.h+2.4,1.7);else lancet(B,M,0,3.2,1.7,7.2,true);return}
      const step=b.kind==='tower'?(2*half>8?3.2:7):3.7,n=Math.max(1,Math.floor((2*half-1.6)/step));
      for(let f=0;f<b.floors;f++){if(b.kind==='tower'&&f===0)continue;for(let i=0;i<n;i++){const u=-half+.8+(i+.5)*(2*half-1.6)/n;if(Math.abs(u-du)<b.door.w/2+1.2&&f<1)continue;
          const w=b.kind==='tower'?1:1.25,h=Math.min(fh*.55,2.7);lancet(B,M,u,f*fh+fh*.3,w,h,R()<.62)}}});
    T.push(()=>{if(b.kind==='hall'){const alongX=hx>=hz||b.apse;B.s.push([gable(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof,alongX,.6),slate],[gableEnds(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof,alongX),SAND]);
        B.s.push([alongX?Bx(2*hx+1.4,.3,.3,cx,b.h+b.roof+.05,cz):Bx(.3,.3,2*hz+1.4,cx,b.h+b.roof+.05,cz),'#3d4554']);
        if(b.id==='palace'&&!LO)for(let i=0;i<4;i++){const x=bb.x0+6+i*(2*hx-12)/3,z=bb.z0+1.6;B.s.push([Bx(1.8,2,1.6,x,b.h+1,z),SAND],[gable(x-.9,x+.9,z-.8,z+.8,b.h+2,1.2,false,.15),slate]);lancet(B,faceM(x,z,0,-1,.8),0,b.h+.3,.8,1.4,R()<.6)}
        if(b.apse){const r=hz*.9,s=LO?6:8,ex=bb.x1;B.s.push([new THREE.CylinderGeometry(r,r,b.h,s,1,true,0,Math.PI).translate(ex,b.h/2,cz),SAND],
            [new THREE.ConeGeometry(r+.5,b.roof*.85,s,1,true,0,Math.PI).translate(ex,b.h+b.roof*.425,cz),slate],[Bx(.8,.6,2*r+.6,ex,b.h,cz),TRIM]);
          for(let i=0;i<3;i++){const a=(i+.5)/3*Math.PI-Math.PI/2,nx=Math.cos(a),nz=Math.sin(a);lancet(B,faceM(ex,cz,nx,nz,r*.92),0,3.2,1.3,6.4,R()<.8)}}
        if(b.fleche){B.s.push([Cy(.9,.9,2.2,cx-2,b.h+b.roof-1.4,cz,8),SAND],[Cone(1.1,9,cx-2,b.h+b.roof+.8,cz,8),slate],[new THREE.SphereGeometry(.22,6,4).translate(cx-2,b.h+b.roof+10,cz),GOLD])}
        if(b.turrets)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]]){if(b.id==='palace'&&x===bb.x1&&z===bb.z1)continue;
          B.s.push([new THREE.ConeGeometry(1.45,1.6,10).rotateX(Math.PI).translate(x,b.h-5.8,z),SAND],[Cy(1.45,1.45,7.5,x,b.h-5,z,LO?8:12),SAND],[Cy(1.7,1.7,.3,x,b.h+2.4,z,12),TRIM],[Cone(1.8,6,x,b.h+2.5,z,LO?8:12),slate],[new THREE.SphereGeometry(.14,6,4).translate(x,b.h+8.6,z),GOLD])}}
      else{/* square tower: corbelled battlements, corner bartizans and a tall slate spire */
        B.s.push([Bx(2*hx+.8,.9,2*hz+.8,cx,b.h+.45,cz),TRIM]);for(const k in sides){const [nx,nz,off,half]=sides[k];merlons(B,faceM(cx,cz,nx,nz,off+.4),-half-.4,half+.4,b.h+.9,SAND,.5)}
        B.s.push([Cone(Math.min(hx,hz)*1.15,b.roof,cx,b.h+.9,cz,4,Math.PI/4),slate],[new THREE.SphereGeometry(.3,6,4).translate(cx,b.h+b.roof+1,cz),GOLD]);
        if(b.bartizans)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]])B.s.push([new THREE.ConeGeometry(1.25,1.5,10).rotateX(Math.PI).translate(x,b.h-3.2,z),SAND],[Cy(1.25,1.25,4.2,x,b.h-2.5,z,LO?8:12),SAND],[Cone(1.55,5,x,b.h+1.7,z,LO?8:12),slate]);
        if(b.flag)flag(B,cx,b.h+b.roof+.4,cz,1.2)}});
  }else{
    /* many-sided towers: a round or octagonal shaft, windows winding up, battlements and a cone spire */
    const seg=b.kind==='oct'?8:(LO?12:18),r=b.r;
    const sh=b.kind==='oct'?Math.PI/8:0,C2=(r0,h,y,open)=>new THREE.CylinderGeometry(r0,r0,h,seg,1,open).rotateY(sh).translate(b.x,y+h/2,b.z);
    T.push(()=>{B.s.push([C2(r,b.h,0,true),SAND],[C2(r+.3,1,0),BAST]);for(let k=2;k<b.floors;k+=2)B.s.push([Cy(r+.15,r+.15,.25,b.x,k*fh,b.z,seg),TRIM]);
      B.s.push([new THREE.ConeGeometry(r+.6,1.4,seg,1,true).rotateX(Math.PI).translate(b.x,b.h-.4,b.z),TRIM]);ringMerlons(B,b.x,b.z,r+.2,b.h,SAND);
      B.s.push([Cy(r*.86,r*.86,2.2,b.x,b.h,b.z,seg),SAND],[Cone(r*1.02,b.roof,b.x,b.h+2.2,b.z,seg,b.kind==='oct'?Math.PI/8:0),slate],[new THREE.SphereGeometry(.26,6,4).translate(b.x,b.h+b.roof+2.4,b.z),GOLD]);
      const ap=Math.cos(Math.PI/seg)*r;
      for(let f=0;f<b.floors;f++){for(let i=0;i<(b.kind==='oct'?8:6);i+=2){const a=(i+(f%2))/(b.kind==='oct'?8:6)*6.2832,M=faceM(b.x,b.z,Math.cos(a),Math.sin(a),b.kind==='oct'?ap:r);
        if(f===0&&Math.abs(Math.sin(a)-1)<.1)continue;lancet(B,M,0,f*fh+fh*.32,.85,Math.min(2.2,fh*.5),R()<.6)}}
      const M=faceM(b.x,b.z,0,1,b.kind==='oct'?ap:r);doorway(B,M,0,b.door.w,b.door.h);
      if(b.flag)flag(B,b.x,b.h+b.roof+2.6,b.z,1)})}
  return T}

/* ---------- builder: runs the tasks a few milliseconds per frame, then merges them into a handful of meshes ---------- */
export function makeBuilder(M){const B={s:[],lit:[],dark:[],lamp:[],flag:[]},group=new THREE.Group(),list=tasks(B);let i=0,phase=0;
  const flagMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  flagMat.onBeforeCompile=sh=>{sh.uniforms.uTime=TIME;sh.vertexShader='uniform float uTime;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n float fu=clamp(uv.x,0.,1.);transformed.z+=sin(uTime*4.+uv.x*6.+position.x)*.35*fu;transformed.y-=fu*fu*.25;')};
  flagMat.customProgramCacheKey=()=>'castleflag';
  const add=(parts,mat,shadow,name)=>{if(!parts.length)return;const m=new THREE.Mesh(merge(parts),mat);m.castShadow=!!shadow;m.receiveShadow=true;m.name=name;group.add(m);return m};
  const self={group,done:false,ms:0,frames:0,
    step(ms){const t0=performance.now();self.frames++;
      while(performance.now()-t0<ms){
        if(phase===0){if(i<list.length){list[i++]();continue}phase=1;continue}
        /* merge the stone in batches so no single frame does too much */
        if(phase===1){const chunk=B.s.splice(0,LO?260:380);add(chunk,M.stone,true,'stone');if(!B.s.length)phase=2;continue}
        if(phase===2){add(B.lit,M.lit,false,'lit');add(B.dark,M.dark,false,'dark');add(B.flag,flagMat,true,'flags');group.userData.lamps=add(B.lamp,M.lamp,false,'lamps');
          let tri=0;group.traverse(o=>{if(o.geometry)tri+=o.geometry.attributes.position.count/3});group.userData.tris=tri;self.done=true;self.ms+=performance.now()-t0;group.userData.buildMs=Math.round(self.ms);group.userData.frames=self.frames;return}}
      self.ms+=performance.now()-t0}};
  return self}
