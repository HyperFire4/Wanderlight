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
export function addIsle(x,z,yTop,R,top,depth,rMax){const s={k:'isle',x,z,yTop,R,top,depth,br:rMax+2};SOLIDS.push(s);index(s);return s}
const isleBottom=(s,d,r)=>s.yTop-1.5-s.depth*Math.pow(Math.max(0,1-d/r),.65);

export function addSphere(x,y,z,r){const s={k:'sph',x,y,z,r,br:r+1};SOLIDS.push(s);index(s);return s}

/* highest surface under (x,z) that is no higher than y */
export function surfaceBelow(x,z,y){let best=-Infinity;
  for(const s of near(x,z)){const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz);
    if(s.k==='col'){if(d<s.rt){const t=colTop(s,d);if(t<=y&&t>best)best=t}}
    else if(s.k==='isle'){const r=s.R(Math.atan2(dz,dx));if(d<r){const t=s.top(x,z);if(t<=y&&t>best)best=t}}
    else{if(d<s.r){const t=s.y+Math.sqrt(s.r*s.r-d*d);if(t<=y&&t>best)best=t}}}
  return best}

/* push a body of radius rad (centre p) out of any solid; returns true if it touched something */
export function pushOut(p,rad){let hit=false;
  for(const s of near(p.x,p.z)){const dx=p.x-s.x,dz=p.z-s.z,d=Math.hypot(dx,dz)||1e-3;
    if(s.k==='col'){if(p.y<s.y0||p.y>colTop(s,Math.min(d,s.rt))-.4)continue;const r=colR(s,p.y)+rad;if(d<r){p.x=s.x+dx/d*r;p.z=s.z+dz/d*r;hit=true}}
    else if(s.k==='isle'){const r=s.R(Math.atan2(dz,dx));if(d>r+rad)continue;const t=s.top(p.x,p.z);if(p.y>t-.4)continue;
      const b=isleBottom(s,Math.min(d,r),r);if(p.y<b-rad)continue;
      const side=r+rad-d,under=p.y+rad-b;
      if(under<side){p.y=b-rad;if(p.vy>0)p.vy=0}else{p.x=s.x+dx/d*(r+rad);p.z=s.z+dz/d*(r+rad)}hit=true}
    else{const dy=p.y-s.y,dd=Math.hypot(dx,dy,dz),r=s.r+rad;if(dd<r&&dd>1e-3){const k=r/dd;
      if(dy>0&&dy/dd>.6)continue;   // standing on top is handled by surfaceBelow
      p.x=s.x+dx*k;p.y=s.y+dy*k;p.z=s.z+dz*k;hit=true}}}
  return hit}
