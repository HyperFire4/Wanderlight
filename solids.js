/* Simple shapes that the player, glider and dragon can stand on or bump into:
   columns (sea stacks), floating islands and chains of spheres (arches). */
export const SOLIDS=[];
const CELLS=new Map(),CS=90;
const key=(i,j)=>i*4096+j;
function index(s){const i0=Math.floor((s.x-s.br)/CS),i1=Math.floor((s.x+s.br)/CS),j0=Math.floor((s.z-s.br)/CS),j1=Math.floor((s.z+s.br)/CS);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=key(i,j);if(!CELLS.has(k))CELLS.set(k,[]);CELLS.get(k).push(s)}}
const near=(x,z)=>CELLS.get(key(Math.floor(x/CS),Math.floor(z/CS)))||[];

/* column: radius r(y) between y0 and y1, a domed top of radius rt rising dome metres at the centre */
export function addColumn(x,z,y0,y1,prof,rt,dome){const s={k:'col',x,z,y0,y1,prof,rt,dome,br:Math.max(...prof)+2};SOLIDS.push(s);index(s);return s}
const colR=(s,y)=>{const t=Math.min(1,Math.max(0,(y-s.y0)/(s.y1-s.y0)))*(s.prof.length-1),i=Math.min(s.prof.length-2,t|0),f=t-i;return s.prof[i]*(1-f)+s.prof[i+1]*f};
const colTop=(s,d)=>s.y1+s.dome*Math.max(0,1-(d/s.rt)**2);

/* floating island: outline R(angle), top height top(x,z), underside reaching depth below the rim */
export function addIsle(x,z,yTop,R,top,depth,rMax,bot=null){const s={k:'isle',x,z,yTop,R,top,depth,bot,br:rMax+2};SOLIDS.push(s);index(s);return s}
const isleBottom=(s,d,r,th)=>s.bot?s.bot(Math.min(1,d/r),th):s.yTop-1.5-s.depth*Math.pow(Math.max(0,1-d/r),.65);

/* box: centre (x,z), half sizes hx,hz turned by yaw, from y0 to y1. Walls, towers, doors and roofs of the castle.
   Each box may carry an id (for example a door that a later update can open with removeSolid). */
export function addBox(x,z,y0,y1,hx,hz,yaw=0,id=null){const c=Math.cos(yaw),s=Math.sin(yaw),b={k:'box',x,z,y0,y1,hx,hz,c,s,id,br:Math.hypot(hx,hz)+1};SOLIDS.push(b);index(b);return b}
/* upright cylinder: round towers, bastion towers, the fountain basin */
export function addCyl(x,z,y0,y1,r){const b={k:'cyl',x,z,y0,y1,r,br:r+1};SOLIDS.push(b);index(b);return b}
export function removeSolid(b){const i=SOLIDS.indexOf(b);if(i>=0)SOLIDS.splice(i,1);for(const l of CELLS.values()){const j=l.indexOf(b);if(j>=0)l.splice(j,1)}}
const boxLocal=(s,x,z)=>{const dx=x-s.x,dz=z-s.z;return [dx*s.c+dz*s.s,-dx*s.s+dz*s.c]};

/* oriented box: centre c, three unit axes a (array of 3 [x,y,z]) and half sizes h. Pieces of the giant arches. */
export function addObb(c,a,h){const s={k:'obb',x:c[0],y:c[1],z:c[2],a,h,br:Math.hypot(h[0],h[1],h[2])+1};SOLIDS.push(s);index(s);return s}
const obbTop=(s,x,z)=>{let t0=-1e9,t1=1e9;const ox=x-s.x,oz=z-s.z;for(let i=0;i<3;i++){const a=s.a[i],o=ox*a[0]+oz*a[2]-s.y*a[1],d=a[1];
    if(Math.abs(d)<1e-6){if(Math.abs(o)>s.h[i])return -Infinity;continue}let ta=(-s.h[i]-o)/d,tb=(s.h[i]-o)/d;if(ta>tb){const q=ta;ta=tb;tb=q}if(ta>t0)t0=ta;if(tb<t1)t1=tb}
  return t1>=t0?t1:-Infinity};

export function addSphere(x,y,z,r){const s={k:'sph',x,y,z,r,br:r+1};SOLIDS.push(s);index(s);return s}

/* highest surface under (x,z) that is no higher than y */
export function surfaceBelow(x,z,y){let best=-Infinity;
  for(const s of near(x,z)){const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz);
    if(s.k==='col'){if(d<s.rt){const t=colTop(s,d);if(t<=y&&t>best)best=t}}
    else if(s.k==='isle'){const r=s.R(Math.atan2(dz,dx));if(d<r){const t=s.top(x,z);if(t<=y&&t>best)best=t}}
    else if(s.k==='box'){const [lx,lz]=boxLocal(s,x,z);if(Math.abs(lx)<s.hx&&Math.abs(lz)<s.hz&&s.y1<=y&&s.y1>best)best=s.y1}
    else if(s.k==='obb'){const t=obbTop(s,x,z);if(t<=y&&t>best)best=t}
    else if(s.k==='cyl'){if(d<s.r&&s.y1<=y&&s.y1>best)best=s.y1}
    else{if(d<s.r){const t=s.y+Math.sqrt(s.r*s.r-d*d);if(t<=y&&t>best)best=t}}}
  return best}

/* push a body of radius rad (centre p) out of any solid; returns true if it touched something */
export function pushOut(p,rad){let hit=false;
  for(const s of near(p.x,p.z)){const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz)||1e-3;
    if(s.k==='col'){if(p.y<s.y0||p.y>colTop(s,Math.min(d,s.rt))-.4)continue;const r=colR(s,p.y)+rad;if(d<r){p.x=s.x+dx/d*r;p.z=s.z+dz/d*r;hit=true}}
    else if(s.k==='isle'){const r=s.R(Math.atan2(dz,dx));if(d>r+rad)continue;const t=s.top(p.x,p.z);if(p.y>t-.4)continue;
      const b=isleBottom(s,Math.min(d,r),r,Math.atan2(dz,dx));if(p.y<b-rad)continue;
      const side=r+rad-d,under=p.y+rad-b;
      if(under<side){p.y=b-rad;if(p.vy>0)p.vy=0}else{p.x=s.x+dx/d*(r+rad);p.z=s.z+dz/d*(r+rad)}hit=true}
    else if(s.k==='box'){
      /* the body reaches from about knee height (anything lower is a step it climbs) to just above the eye */
      if(s.y1<=p.y-Math.max(1.1,rad)||s.y0>=p.y+Math.max(.3,rad*.6))continue;
      const [lx,lz]=boxLocal(s,p.x,p.z),ox=s.hx+rad-Math.abs(lx),oz=s.hz+rad-Math.abs(lz);if(ox<=0||oz<=0)continue;
      const under=p.y+Math.max(.3,rad*.6)-s.y0;
      if(p.y<s.y0&&under<Math.min(ox,oz)){p.y=s.y0-Math.max(.3,rad*.6);if(p.vy>0)p.vy=0}
      else{let qx=0,qz=0;if(ox<oz)qx=Math.sign(lx||1)*ox;else qz=Math.sign(lz||1)*oz;p.x+=qx*s.c-qz*s.s;p.z+=qx*s.s+qz*s.c}hit=true}
    else if(s.k==='cyl'){if(s.y1<=p.y-Math.max(1.1,rad)||s.y0>=p.y+Math.max(.3,rad*.6))continue;const pen=s.r+rad-d;if(pen<=0)continue;
      const under=p.y+Math.max(.3,rad*.6)-s.y0;if(p.y<s.y0&&under<pen){p.y=s.y0-Math.max(.3,rad*.6);if(p.vy>0)p.vy=0}else{const k=d>1e-4?1/d:0;p.x+=(d>1e-4?dx*k:1)*pen;p.z+=dz*k*pen}hit=true}
    else if(s.k==='obb'){const ox=p.x-s.x,oy=p.y-s.y,oz=p.z-s.z;let best=1e9,bi=-1,bs=1;
      for(let i=0;i<3;i++){const a=s.a[i],l=ox*a[0]+oy*a[1]+oz*a[2],pen=s.h[i]+rad-Math.abs(l);if(pen<=0){bi=-2;break}if(pen<best){best=pen;bi=i;bs=l<0?-1:1}}
      if(bi<0)continue;const a=s.a[bi];if(a[1]*bs>.6&&best<rad+1.8)continue;   // standing on top is handled by surfaceBelow
      p.x+=a[0]*bs*best;p.y+=a[1]*bs*best;p.z+=a[2]*bs*best;if(a[1]*bs<-.3&&p.vy>0)p.vy=0;hit=true}
    else{const dy=p.y-s.y,dd=Math.hypot(dx,dy,dz),r=s.r+rad;if(dd<r&&dd>1e-3){const k=r/dd;
      if(dy>0&&dy/dd>.6)continue;   // standing on top is handled by surfaceBelow
      p.x=s.x+dx*k;p.y=s.y+dy*k;p.z=s.z+dz*k;hit=true}}}
  return hit}

/* ---------- props: tree trunks and boulders. Only the player bumps into these (Nila flies through) ----------
   each is an upright cylinder from y0 to top; low ones (knee height) can be stepped over, any can be stood on */
const PROPS=new Map(),PS=8;export const PROPLIST=[];
export function addProp(x,y0,z,r,top){const p={x,z,y0,top,r};PROPLIST.push(p);const i0=Math.floor((x-r)/PS),i1=Math.floor((x+r)/PS),j0=Math.floor((z-r)/PS),j1=Math.floor((z+r)/PS);
  for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=i*65536+j;if(!PROPS.has(k))PROPS.set(k,[]);PROPS.get(k).push(p)}return p}
const propsNear=(x,z)=>PROPS.get(Math.floor(x/PS)*65536+Math.floor(z/PS))||[];
/* p is the eye: the body runs from p.y-1.7 (feet) to p.y+.1 */
export function pushProps(p,rad){let hit=false;
  for(let di=-1;di<=1;di++)for(let dj=-1;dj<=1;dj++)for(const s of PROPS.get((Math.floor(p.x/PS)+di)*65536+Math.floor(p.z/PS)+dj)||[]){
    const feet=p.y-1.7;if(s.top<=feet+.45||s.y0>=p.y+.1)continue;
    const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz),rr=s.r+rad;if(d>=rr)continue;
    if(d<1e-4){p.x+=rr;continue}p.x=s.x+dx/d*rr;p.z=s.z+dz/d*rr;hit=true}
  return hit}
/* the top of a boulder under the player, if any, no higher than y */
export function propBelow(x,z,y){let best=-Infinity;for(const s of propsNear(x,z)){if(s.top>y||s.top<=best)continue;if(Math.hypot(x-s.x,z-s.z)<s.r*.8)best=s.top}return best}
