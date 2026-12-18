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
import {addBox,addIsle} from './solids.js';
import {fbm,smooth,vn} from './util.js';

export const CASTLE={x:0,z:0,y:100,yaw:0,ca:1,sa:0,R:84,depth:150,ready:false};

/* ---------- the bastion ring: an elongated octagon the courtyard sits inside ---------- */
export const BASTION=[[-46,-12],[-40,-27],[32,-29],[47,-17],[50,0],[47,17],[32,29],[-40,27],[-46,12]];
export const BASTION_TOWERS=[[-40,-27,5.5],[32,-29,5.5],[32,29,5.5],[-40,27,5.5],[50,0,4.5]];
export const GATE={x:-46,w:6,h:5.6};          // gate opening in the west wall, centred on z=0
export const RAMP={x0:-46,x1:-68,y1:-12,w:5}; // the ramp climbs from the landing meadow at x1 up to the gate
export const WALL={down:-11,top:0,thick:2.6,parapet:1.35,merlon:.75};

/* ---------- buildings ----------
   kind 'hall': a block with a pitched roof; 'tower': square tower; 'oct'/'round': many-sided towers.
   floors: storey height. door: which side faces the courtyard ('-x','+x','-z','+z') and where along it. */
export const BUILDINGS=[
  {id:'palace',name:'Palace range',kind:'hall',x0:-24,x1:21.5,z0:9,z1:22,h:16,floors:3,roof:8,door:{side:'-z',at:-1,w:2.6,h:4.2},turrets:true},
  {id:'south',name:'South range',kind:'hall',x0:-14,x1:20,z0:-23,z1:-11,h:11,floors:2,roof:6,door:{side:'+z',at:3,w:2.4,h:3.8},turrets:true},
  {id:'chapel',name:'Chapel',kind:'hall',x0:23,x1:37,z0:-8,z1:7,h:13,floors:1,roof:9,door:{side:'-x',at:-.5,w:2.8,h:5},apse:true,fleche:true,buttress:true},
  {id:'keep',name:'Great tower',kind:'tower',x0:21.5,x1:30.5,z0:10.5,z1:19.5,h:31,floors:6,roof:17,door:{side:'-z',at:0,w:2.2,h:3.6},bartizans:true,flag:true},
  {id:'watch',name:'Watch tower',kind:'oct',x:-20,z:-16,r:5,h:27,floors:5,roof:14,door:{side:'+z',w:2,h:3.4},flag:true},
  {id:'bishop',name:'Bishop tower',kind:'tower',x0:-33.5,x1:-26.5,z0:11,z1:18,h:22,floors:4,roof:12,door:{side:'-z',at:0,w:2,h:3.4},bartizans:true},
  {id:'round',name:'Round tower',kind:'round',x:23.5,z:-17,r:4.2,h:22,floors:4,roof:10,door:{side:'+z',w:1.8,h:3.2}},
];
/* gatehouse: two towers either side of the gate arch */
export const GATEHOUSE=[{x:-47,z:-6.2,s:5.2,h:11,roof:6},{x:-47,z:6.2,s:5.2,h:11,roof:6}];
export const FOUNTAIN={x:-8,z:-1,r:3.2};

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
export function rimLocal(th){const c=Math.cos(th),s=Math.sin(th);return Math.hypot(c*74,s*58)*(1+.08*(vn(c*1.6+3,s*1.6+5)-.5)*2)+(c<-.6?8:0)}
/* hilltop height in local space (relative to the courtyard): flat inside the bastions, a wooded slope outside,
   and the ramp from the landing meadow up to the gate */
/* the ramp meets the courtyard level where the flat ground under the gate begins (2 m outside the wall line) */
export const rampY=x=>RAMP.y1*Math.min(1,Math.max(0,(RAMP.x0-2-x)/(RAMP.x0-2-RAMP.x1)));
export function topLocal(x,z){let d=bastionDist(x,z);if(d<=2)return 0;d-=2;   // flat under the bastion wall too
  const th=Math.atan2(z,x),rim=rimLocal(th),r=Math.hypot(x,z),u=Math.min(1,r/rim);
  const m=Math.max(1,rim-Math.hypot(...edgeAt(th)));
  let h=-5.5-16*smooth(0,1,d/m)-(fbm(x*.05+11,z*.05,3)-.5)*3.2*smooth(0,6,d)-4*Math.pow(u,8);
  /* the landing meadow at the west end, flatter, and the ramp */
  if(x<RAMP.x1+4){h=Math.max(h,RAMP.y1-2.5+(x-RAMP.x1)*.12-(fbm(x*.08,z*.08+4,2)-.5)*1.2-2*Math.pow(u,8))}
  if(x<RAMP.x0&&x>RAMP.x1-6&&Math.abs(z)<RAMP.w/2+3){const k=smooth(RAMP.w/2+3,RAMP.w/2,Math.abs(z));h=h*(1-k)+rampY(x)*k}
  return h}
/* where the bastion outline crosses a ray from the centre */
const _e=[0,0];function edgeAt(th){const c=Math.cos(th),s=Math.sin(th);let lo=0,hi=60;for(let i=0;i<14;i++){const m=(lo+hi)/2;if(bastionDist(c*m,s*m)<0)lo=m;else hi=m}_e[0]=c*lo;_e[1]=s*lo;return _e}

/* ---------- placement: a free spot 380-460 m out, preferring a side view from where you start ---------- */
export function placeCastle(){const want=Math.atan2(DIR.y,DIR.x);let best=null;
  for(let i=0;i<72;i++){const a=i/72*6.2832;for(const r of[455,480,505]){const x=Math.cos(a)*r,z=Math.sin(a)*r;let clear=1e9;
      for(const [cx,cz,rr] of ISLES)clear=Math.min(clear,Math.hypot(x-cx,z-cz)-rr*1.1);
      for(const p of SKY.isles)clear=Math.min(clear,Math.hypot(x-p.x,z-p.z)-p.r*1.6);
      for(const p of SKY.pillars)clear=Math.min(clear,Math.hypot(x-p.x,z-p.z)-p.r);
      for(const p of SKY.rocks)clear=Math.min(clear,Math.hypot(x-p.x,z-p.z)-p.r-25);
      for(const q of SKY.arches){const ax=q.a.x,az=q.a.z,ex=q.b.x-ax,ez=q.b.z-az,t=Math.max(0,Math.min(1,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)));clear=Math.min(clear,Math.hypot(x-ax-ex*t,z-az-ez*t)-40)}
      const off=Math.abs(Math.atan2(Math.sin(a-want),Math.cos(a-want)));
      const score=Math.min(clear,140)-Math.abs(off-.75)*60-(r-455)*.2;
      if(clear>95&&(!best||score>best.score))best={x,z,a,score}}}
  if(!best)best={x:Math.cos(want+.8)*470,z:Math.sin(want+.8)*470,a:want+.8};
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
  addIsle(CASTLE.x,CASTLE.z,Y,R,top,CASTLE.depth*.9,CASTLE.R*1.25);
  const box=(lx,lz,y0,y1,hx,hz,yaw=0,id)=>{const [x,z]=toWorld(lx,lz);return addBox(x,z,Y+y0,Y+y1,hx,hz,CASTLE.yaw+yaw,id)};
  /* bastion parapets (the retaining wall below is part of the hill), with a gap at the gate */
  const n=BASTION.length;for(let i=0;i<n;i++){const [x0,z0]=BASTION[i],[x1,z1]=BASTION[(i+1)%n],L=Math.hypot(x1-x0,z1-z0),yaw=Math.atan2(z1-z0,x1-x0),nx=(z1-z0)/L,nz=-(x1-x0)/L;
    const o=WALL.thick/2-.35;
    if(x0===GATE.x&&x1===GATE.x){for(const s of[-1,1]){const za=s*GATE.w/2,zb=s*12;box(GATE.x+nx*o,(za+zb)/2,WALL.down,WALL.parapet,WALL.thick/2,Math.abs(zb-za)/2,0)}continue}
    box((x0+x1)/2+nx*o,(z0+z1)/2+nz*o,WALL.down,WALL.parapet,L/2,WALL.thick/2,yaw)}
  for(const [x,z,r] of BASTION_TOWERS)box(x,z,WALL.down,4.2,r*.82,r*.82);
  for(const g of GATEHOUSE)box(g.x,g.z,WALL.down,g.h,g.s/2,g.s/2);
  box(GATE.x,0,GATE.h,11,1.6,GATE.w/2);   // the arch over the gate
  for(const b of BUILDINGS){const bb=bounds(b),cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,hx=(bb.x1-bb.x0)/2,hz=(bb.z1-bb.z0)/2,t=.8;
    const roofTop=b.kind==='hall'?b.h+b.roof*.45:b.h+.8;
    /* outer walls as four slabs so the inside stays hollow, a roof lid on top */
    const door=b.door,side=door.side;
    const wall=(s,lx,lz,hx2,hz2)=>{
      if(s!==side){box(lx,lz,0,b.h,hx2,hz2);return}
      /* split the door wall around the opening and fill the opening with a shut door */
      const along=s[1]==='x'?'z':'x',c=along==='x'?cx:cz,half=along==='x'?hx:hz,at=c+(door.at||0),w=door.w/2;
      const segs=[[c-half,at-w],[at+w,c+half]];
      for(const [a,b2] of segs)if(b2-a>.05){const m=(a+b2)/2,hl=(b2-a)/2;if(along==='x')box(m,lz,0,b.h,hl,hz2);else box(lx,m,0,b.h,hx2,hl)}
      if(along==='x')box(at,lz,door.h,b.h,w,hz2);else box(lx,at,door.h,b.h,hx2,w);
      const d=along==='x'?box(at,lz,0,door.h,w,hz2*.5,0,'door:'+b.id):box(lx,at,0,door.h,hx2*.5,w,0,'door:'+b.id);DOORS.push({id:b.id,solid:d})};
    wall('-x',cx-hx+t/2,cz,t/2,hz);wall('+x',cx+hx-t/2,cz,t/2,hz);wall('-z',cx,cz-hz+t/2,hx-t,t/2);wall('+z',cx,cz+hz-t/2,hx-t,t/2);
    box(cx,cz,b.h-.4,roofTop,hx,hz);
    if(b.apse)box(bb.x1+2.4,cz,0,b.h,2.6,hz*.62)}
  box(FOUNTAIN.x,FOUNTAIN.z,0,.75,FOUNTAIN.r*.75,FOUNTAIN.r*.75);
  for(const s of[-1,1])box(RAMP.x1,s*(RAMP.w/2+.8),RAMP.y1-2,RAMP.y1+5,.65,.65);   // the outer gate's pillars
  CASTLE.ready=true}
