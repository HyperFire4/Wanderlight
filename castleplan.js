/* Highcrest: a castle on a floating hilltop, a few hundred metres off Kinara's coast.
   Inspired by the layout of Hohenzollern Castle: a ring of sandstone bastions around a hilltop, a gatehouse at the
   end of a climbing ramp, palace ranges around a courtyard, a chapel and tall towers with slate spires.

   This file is the plan only: where the island floats, the shape of its hilltop, every building, and the solid
   boxes the player and Nila bump into. castle.js builds what you see from far away; castledetail.js (downloaded
   only when you come near) builds the full detail.

   Local frame: x runs along the castle (the gate is at -x), z across it, y is height above the courtyard.
   The whole plan is turned by CASTLE.yaw and floats at CASTLE.y.

   Interiors (a later update): every building is a hollow shell. ROOMS lists each one's floor levels, inside size
   and its door, which is shut for now (a solid box with an id, see doors). Opening a door = removeSolid(door) and
   swinging its panel. Nothing inside is built yet, so the space is free for halls, stairs and rooms. */
import {SKY} from './skyworld.js';
import {ISLES} from './terrainfn.js';
import {DIR} from './island.js';
import {addBox,addCyl,addIsle,addObb} from './solids.js';
import {fbm,smooth,vn} from './util.js';

export const CASTLE={x:0,z:0,y:178,yaw:0,ca:1,sa:0,R:172,depth:138,ready:false};

/* ---------- the bastion ring: an elongated octagon the courtyard sits inside ---------- */
export const BASTION=[[-46,-12],[-40,-27],[32,-29],[47,-17],[50,0],[47,17],[32,29],[-40,27],[-46,12]];
export const BASTION_TOWERS=[[-40,-27,5.5],[32,-29,5.5],[32,29,5.5],[-40,27,5.5],[50,0,4.5]];
export const GATE={x:-46,w:6,h:5.6};          // gate opening in the west wall, centred on z=0
export const RAMP={x0:-46,x1:-84,y1:-24,w:5.5}; // the ramp climbs from the landing meadow at x1 up to the gate
/* the lowland around the castle hill: a lake fed by one of the streams, and old ruins */
export const LAKE={x:30,z:-80,r:15,y:-27.2};
/* the old ruins are taken out for now (they were {k:'tower'|'stones'|'arch'|'wall',x,z,...}) */
export const RUINS=[];
export const WALL={down:-11,top:0,thick:2.6,parapet:1.35,merlon:.75};

/* ---------- buildings ----------
   kind 'hall': a block with a pitched roof; 'tower': square tower; 'oct'/'round': many-sided towers.
   floors: storey height. door: which side faces the courtyard ('-x','+x','-z','+z') and where along it. */
export const BUILDINGS=[
  {id:'palace',name:'Palace range',kind:'hall',x0:-24,x1:21.5,z0:9,z1:22,h:16,floors:3,roof:9,arcade:true,oriels:true,door:{side:'-z',at:-1,w:2.6,h:4.2},turrets:true},
  {id:'south',name:'South range',kind:'hall',x0:-14,x1:20,z0:-23,z1:-11,h:12,floors:2,roof:7,stepGables:true,door:{side:'+z',at:3,w:2.4,h:3.8},turrets:true},
  {id:'chapel',name:'Chapel',kind:'hall',x0:23,x1:37,z0:-8,z1:7,h:13,floors:1,roof:10,door:{side:'-x',at:-.5,w:2.8,h:5},apse:true,fleche:true,buttress:true,flying:true},
  {id:'keep',name:'Great tower',kind:'tower',x0:21.5,x1:30.5,z0:10.5,z1:19.5,h:40,floors:8,roof:23,door:{side:'-z',at:0,w:2.2,h:3.6},bartizans:true,flag:true},
  {id:'watch',name:'Watch tower',kind:'oct',x:-20,z:-16,r:5,h:35,floors:7,roof:19,door:{side:'+z',w:2,h:3.4},flag:true},
  {id:'bishop',name:'Bishop tower',kind:'tower',x0:-33.5,x1:-26.5,z0:11,z1:18,h:28,floors:5,roof:16,door:{side:'-z',at:0,w:2,h:3.4},bartizans:true},
  {id:'round',name:'Round tower',kind:'round',x:23.5,z:-17,r:4.2,h:28,floors:5,roof:14,door:{side:'+z',w:1.8,h:3.2},flag:true},
  {id:'stair',name:'Stair tower',kind:'round',x:-8,z:6.9,r:2.3,h:30,floors:6,roof:13,door:{side:'-z',w:1.4,h:2.8},slim:true},
];
/* gatehouse: two towers either side of the gate arch */
export const GATEHOUSE=[{x:-47,z:-6.2,s:5.2,h:14,roof:10},{x:-47,z:6.2,s:5.2,h:14,roof:10}];
export const FOUNTAIN={x:-8,z:-1,r:3.2};

/* free-standing piers of the chapel's flying buttresses, and the columns of the palace's courtyard arcade */
export const FLYING=()=>{const b=BUILDINGS.find(q=>q.id==='chapel'),out=[];const n=Math.floor((b.x1-b.x0)/4);for(let i=0;i<=n;i++){const x=b.x0+i*(b.x1-b.x0)/n;for(const z of[b.z0-3.6,b.z1+3.6]){if(BUILDINGS.some(o=>{const q=bounds(o);return o!==b&&x>q.x0-1.2&&x<q.x1+1.2&&z>q.z0-1.2&&z<q.z1+1.2}))continue;out.push([x,z,b.h*.78])}}return out};
/* the arcade's columns are spaced so the palace door sits in the middle of a bay */
export const ARCADE=()=>{const b=BUILDINGS.find(q=>q.id==='palace'),out=[],dx=(b.x0+b.x1)/2+(b.door.at||0)-1.8,x0=dx-3.6*Math.floor((dx-b.x0-1)/3.6);for(let x=x0;x<=b.x1-1;x+=3.6){if(Math.abs(x+8)<3.2)continue;out.push([x,b.z0-3.4])}return out};
/* inside each building, for the interior update */
export const ROOMS=BUILDINGS.map(b=>{const bb=bounds(b),t=.8;
  return {id:b.id,name:b.name,inner:{x0:bb.x0+t,x1:bb.x1-t,z0:bb.z0+t,z1:bb.z1-t},levels:Array.from({length:b.floors},(_,i)=>i*b.h/b.floors),ceiling:b.h,door:b.door}});

export function bounds(b){if(b.kind==='oct'||b.kind==='round')return {x0:b.x-b.r,x1:b.x+b.r,z0:b.z-b.r,z1:b.z+b.r};return b}

/* ---------- local <-> world ---------- */
export const toWorld=(lx,lz)=>[CASTLE.x+lx*CASTLE.ca-lz*CASTLE.sa,CASTLE.z+lx*CASTLE.sa+lz*CASTLE.ca];
export const toLocal=(x,z)=>{const dx=x-CASTLE.x,dz=z-CASTLE.z;return [dx*CASTLE.ca+dz*CASTLE.sa,-dx*CASTLE.sa+dz*CASTLE.ca]};

/* signed distance from the bastion outline: negative inside the courtyard, positive outside */
export function bastionDist(x,z){let d=1e9,inside=false;const n=BASTION.length;
  for(let i=0,j=n-1;i<n;j=i++){const [xi,zi]=BASTION[i],[xj,zj]=BASTION[j];
    if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;
    const ex=xi-xj,ez=zi-zj,t=Math.max(0,Math.min(1,((x-xj)*ex+(z-zj)*ez)/(ex*ex+ez*ez)));d=Math.min(d,Math.hypot(x-xj-ex*t,z-zj-ez*t))}
  return inside?-d:d}

/* island outline in local space: an egg around the bastion with a wooded margin of 24 to 36 m */
export function rimLocal(th){const c=Math.cos(th),s=Math.sin(th);return Math.hypot(c*163,s*131)*(1+.07*(vn(c*1.6+3,s*1.6+5)-.5)*2+.03*Math.sin(th*5+1))+(c<-.6?10:0)}
/* hilltop height in local space (relative to the courtyard): flat inside the bastions, a wooded slope outside,
   and the ramp from the landing meadow up to the gate */
/* the ramp meets the courtyard level where the flat ground under the gate begins (2 m outside the wall line) */
export const rampY=x=>RAMP.y1*Math.min(1,Math.max(0,(RAMP.x0-2-x)/(RAMP.x0-2-RAMP.x1)));
export function topLocal(x,z){let d=bastionDist(x,z);if(d<=2)return 0;d-=2;   // flat under the bastion wall too
  const th=Math.atan2(z,x),u=Math.min(1,Math.hypot(x,z)/rimLocal(th));
  /* the castle hill falls away over about 35 m to a rolling lowland, rounded off at the island's edge */
  const hill=-5.5-20*smooth(0,1,d/34)-(fbm(x*.05+11,z*.05,3)-.5)*3*smooth(0,6,d)*(1-smooth(28,44,d));
  const low=-25.5+(fbm(x*.017+3,z*.017-5,3)-.5)*7+(vn(x*.06,z*.06)-.5)*1.2;
  let h=hill+(low-hill)*smooth(26,48,d)-6*Math.pow(u,8);
  /* the landing meadow at the west end, flatter, where the ramp starts */
  if(x<RAMP.x1+10){const m=RAMP.y1-1.3+(fbm(x*.04,z*.04+4,2)-.5)*1.6-6*Math.pow(u,8);h=h+(m-h)*smooth(RAMP.x1+10,RAMP.x1-2,x)}
  /* the lake: a bowl with a shallow shore */
  {const dl=Math.hypot(x-LAKE.x,z-LAKE.z)/LAKE.r;if(dl<1.7){const shore=LAKE.y+.35+(dl-1)*1.2;if(dl<1)h=Math.min(h,LAKE.y-.6-2.6*(1-dl*dl));else h=shore+(h-shore)*smooth(1,1.7,dl)}}
  if(x<RAMP.x0&&x>RAMP.x1-6&&Math.abs(z)<RAMP.w/2+3){const k=smooth(RAMP.w/2+3,RAMP.w/2,Math.abs(z));h=h*(1-k)+rampY(x)*k}
  return h}
/* where the bastion outline crosses a ray from the centre */
const _e=[0,0];function edgeAt(th){const c=Math.cos(th),s=Math.sin(th);let lo=0,hi=60;for(let i=0;i<14;i++){const m=(lo+hi)/2;if(bastionDist(c*m,s*m)<0)lo=m;else hi=m}_e[0]=c*lo;_e[1]=s*lo;return _e}

/* ---------- placement: a free spot 380-460 m out, preferring a side view from where you start ---------- */
export function placeCastle(){const want=Math.atan2(DIR.y,DIR.x);let best=null;
  /* the island reaches about 190 m from its centre: keep everything else at least that far plus a margin, trying
     further out until a free spot turns up, and otherwise taking the emptiest spot found */
  const need=CASTLE.R*1.12+30;
  for(let r=620;r<=1100;r+=30)for(let i=0;i<96;i++){const a=i/96*6.2832,x=Math.cos(a)*r,z=Math.sin(a)*r;let clear=1e9;
      for(const [cx,cz,rr] of ISLES)clear=Math.min(clear,Math.hypot(x-cx,z-cz)-rr*1.15);
      for(const p of SKY.isles)clear=Math.min(clear,Math.hypot(x-p.x,z-p.z)-p.r*2.3);
      for(const p of SKY.pillars)clear=Math.min(clear,Math.hypot(x-p.x,z-p.z)-p.r*1.4);
      for(const p of SKY.rocks)clear=Math.min(clear,Math.hypot(x-p.x,z-p.z)-p.r*2.3-10);
      for(const q of SKY.arches){const ax=q.a.x,az=q.a.z,ex=q.b.x-ax,ez=q.b.z-az,t=Math.max(0,Math.min(1,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)));clear=Math.min(clear,Math.hypot(x-ax-ex*t,z-az-ez*t)-50)}
      const off=Math.abs(Math.atan2(Math.sin(a-want),Math.cos(a-want)));
      const ok=clear>need,score=(ok?1e4:0)+Math.min(clear,need+60)-Math.abs(off-.75)*40-(r-620)*.35;
      if(!best||score>best.score)best={x,z,a,score,clear}}
  CASTLE.clear=Math.round(best.clear);
  CASTLE.x=best.x;CASTLE.z=best.z;
  /* the gate end turns towards Kinara, so from the shore you see the ramp, the gatehouse and the long palace side */
  CASTLE.yaw=best.a+.55;CASTLE.ca=Math.cos(CASTLE.yaw);CASTLE.sa=Math.sin(CASTLE.yaw);
  SKY.castle={x:CASTLE.x,z:CASTLE.z,r:CASTLE.R,top:CASTLE.y,yaw:CASTLE.yaw};
  return CASTLE}

/* ---------- solids: the hilltop, the walls, every building and the shut doors ---------- */
export const DOORS=[];
export function addCastleSolids(){const Y=CASTLE.y;
  const R=th=>{const [lx,lz]=[Math.cos(th),Math.sin(th)];const t=Math.atan2(-lx*CASTLE.sa+lz*CASTLE.ca,lx*CASTLE.ca+lz*CASTLE.sa);return rimLocal(t)};
  const top=(x,z)=>{const [lx,lz]=toLocal(x,z);return Y+topLocal(lx,lz)};
  const bot=(f,thw)=>{const t=thw-CASTLE.yaw,rim=rimLocal(t);return Y+topLocal(Math.cos(t)*rim*.99,Math.sin(t)*rim*.99)-1.5-CASTLE.depth*Math.pow(Math.max(0,1-f),.65)*.95};
  addIsle(CASTLE.x,CASTLE.z,Y,R,top,CASTLE.depth,CASTLE.R*1.2,bot);
  const box=(lx,lz,y0,y1,hx,hz,yaw=0,id)=>{const [x,z]=toWorld(lx,lz);return addBox(x,z,Y+y0,Y+y1,hx,hz,CASTLE.yaw+yaw,id)};
  /* bastion parapets (the retaining wall below is part of the hill), with a gap at the gate */
  const n=BASTION.length;for(let i=0;i<n;i++){const [x0,z0]=BASTION[i],[x1,z1]=BASTION[(i+1)%n],L=Math.hypot(x1-x0,z1-z0),yaw=Math.atan2(z1-z0,x1-x0),nx=(z1-z0)/L,nz=-(x1-x0)/L;
    const o=WALL.thick/2-.35;
    if(x0===GATE.x&&x1===GATE.x){for(const s of[-1,1]){const za=s*GATE.w/2,zb=s*12;box(GATE.x+nx*o,(za+zb)/2,WALL.down,WALL.parapet,WALL.thick/2,Math.abs(zb-za)/2,0)}continue}
    box((x0+x1)/2+nx*o,(z0+z1)/2+nz*o,WALL.down,WALL.parapet,L/2,WALL.thick/2,yaw)}
  const cyl=(lx,lz,y0,y1,r)=>{const [x,z]=toWorld(lx,lz);return addCyl(x,z,Y+y0,Y+y1,r)};
  for(const [x,z,r] of BASTION_TOWERS)cyl(x,z,WALL.down,4.2,r+.3);
  for(const g of GATEHOUSE)box(g.x,g.z,WALL.down,g.h,g.s/2+.1,g.s/2+.1);
  box(GATE.x,0,GATE.h,11,1.6,GATE.w/2+.8);   // the arch over the gate
  for(const sg of[-1,1])box(GATE.x-1,sg*(GATE.w/2+.38),WALL.down,11,2.6,.4);   // the jambs that close the gap between the gate and its towers
  /* every building is solid: its inside will be a separate place you step into through its door (see DOORS) */
  for(const b of BUILDINGS){const bb=bounds(b),cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,hx=(bb.x1-bb.x0)/2,hz=(bb.z1-bb.z0)/2;
    if(b.kind==='oct'||b.kind==='round')cyl(b.x,b.z,0,b.h+2,b.r+.35);
    else{box(cx,cz,0,b.h,hx+.15,hz+.15);box(cx,cz,b.h-.4,b.kind==='hall'?b.h+b.roof*.45:b.h+.8,hx,hz)}
    if(b.apse)cyl(bb.x1,cz,0,b.h,hz*.9+.2);
    if(b.buttress){const n=Math.floor((bb.x1-bb.x0)/4);for(let i=0;i<=n;i++){const x=bb.x0+i*(bb.x1-bb.x0)/n;for(const z of[bb.z0-.65,bb.z1+.65])box(x,z,0,b.h*.82,.5,.7)}}
    /* the door: a spot just outside it, facing out, where stepping in will one day take you inside */
    const sd=b.door.side,n2=sd==='-x'?[-1,0]:sd==='+x'?[1,0]:sd==='-z'?[0,-1]:[0,1],off=(b.kind==='oct'||b.kind==='round')?b.r:(n2[0]?hx:hz),at=b.door.at||0;
    DOORS.push({id:b.id,name:b.name,x:(n2[0]?cx:cx+at)+n2[0]*(off+.9),z:(n2[1]?cz:cz+at)+n2[1]*(off+.9),nx:n2[0],nz:n2[1],w:b.door.w})
    /* the flight of steps up to the door's landing (see castledetail.js doorway), and the chapel's cheek walls */
    const fx=(n2[0]?cx:cx+at)+n2[0]*off,fz=(n2[1]?cz:cz+at)+n2[1]*off,grand=b.id==='chapel',sw=b.door.w+(grand?5:1.8);
    for(let k=1;k<=4;k++){const d=.9+.38*(4-k),mx=fx+n2[0]*d/2,mz=fz+n2[1]*d/2;if(n2[0])box(mx,mz,0,.225*k,d/2,sw/2);else box(mx,mz,0,.225*k,sw/2,d/2)}
    if(grand)for(const s2 of[-1,1]){const u=sw/2+.25,d=(.9+.38*4)/2,ox=fx+n2[0]*d+(n2[1]?s2*u:0),oz=fz+n2[1]*d+(n2[0]?s2*u:0);
      if(n2[0])box(ox,oz,0,2.1,d,.3);else box(ox,oz,0,2.1,.3,d)}}
  /* low walls along the ramp, following its slope */
  {const dx=RAMP.x0-2-RAMP.x1,dy=-RAMP.y1,L=Math.hypot(dx,dy),T=[dx/L*CASTLE.ca,dy/L,dx/L*CASTLE.sa],U=[-dy/L*CASTLE.ca,dx/L,-dy/L*CASTLE.sa],S=[-CASTLE.sa,0,CASTLE.ca];
    for(const s of[-1,1]){const [wx,wz]=toWorld((RAMP.x0-2+RAMP.x1)/2,s*(RAMP.w/2+.3));addObb([wx+U[0]*.4,Y+RAMP.y1/2+U[1]*.4,wz+U[2]*.4],[T,U,S],[L/2,1,.35])}}
  cyl(FOUNTAIN.x,FOUNTAIN.z,0,.75,FOUNTAIN.r+.05);
  for(const s of[-1,1])box(RAMP.x1,s*(RAMP.w/2+.8),RAMP.y1-2,RAMP.y1+5,.65,.65);   // the outer gate's pillars
  for(const p of FLYING())box(p[0],p[1],0,p[2],.5,.5);
  for(const c of ARCADE())box(c[0],c[1],0,4.6,.35,.35);
  for(const r of RUINS){const y=topLocal(r.x,r.z);if(r.k==='tower')cyl(r.x,r.z,y-2,y+6,r.r+.7);else if(r.k==='wall')box(r.x,r.z,y-1,y+3.5,r.len/2,.7,r.yaw);
    else if(r.k==='arch')for(const s of[-1,1])box(r.x+Math.cos(r.yaw)*s*3,r.z+Math.sin(r.yaw)*s*3,y-1,y+6.5,.8,.8);
    else for(let i=0;i<9;i++){const a=i/9*6.2832;box(r.x+Math.cos(a)*r.r,r.z+Math.sin(a)*r.r,y-1,y+3.6,.6,.45,a)}}
  CASTLE.ready=true}

/* the lake's water level (world y) if (x,z) is over it, otherwise null: you can swim in it */
export function lakeAt(x,z){if(!CASTLE.ready)return null;const [lx,lz]=toLocal(x,z);return Math.hypot(lx-LAKE.x,lz-LAKE.z)<LAKE.r*1.02?CASTLE.y+LAKE.y:null}
