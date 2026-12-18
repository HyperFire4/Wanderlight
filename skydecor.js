/* Variety for the floating islands you can land on: some carry old ruins, some glowing crystal clusters, some a
   small shrine with a lantern, and a few neighbours are joined by rope bridges. Uses its own random numbers so the
   islands themselves stay where they always were. */
import * as THREE from 'three';
import {W,scene} from './scene.js';
import {C,MOBILE,vn} from './util.js';
import {merge} from './helpers.js';
import {SKY} from './skyworld.js';
import {addBox,addObb} from './solids.js';

let seed=4242;const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rr=(a,b)=>a+R()*(b-a);
const cA=new THREE.Color();
const OLD=(x,y,z,nx,ny,nz,c)=>{c.set('#aa9c84').lerp(cA.set('#7c7262'),vn(x*.5+z*.3,y*.6));if(ny>.6)c.lerp(cA.set('#6d8a48'),.4*vn(x*.3,z*.3));if(((y%.8)+.8)%.8<.06)c.multiplyScalar(.88)};
const WOOD=(x,y,z,nx,ny,nz,c)=>{c.set('#7a5a3c').lerp(cA.set('#5a4029'),Math.abs(Math.sin(x*3+z*5)))};
const Bx=(w,h,d,x,y,z,ry=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);return g.translate(x,y,z)};

/* glowing at night, softly lit by day */
function glowMat(){const m=new THREE.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.92});
  m.onBeforeCompile=sh=>{sh.uniforms.uNight=W.night;sh.fragmentShader='uniform float uNight;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*(.25+1.6*uNight);')};
  m.customProgramCacheKey=()=>'skycrystal';return m}

/* returns the flora spots with the decorated places cleared */
export function decorateIsles(tops){const stone=[],glow=[],lamp=[],clear=[];
  const isles=SKY.isles.filter(i=>i.topF);
  isles.forEach((I,n)=>{const k=R(),at=(f,a)=>{const x=I.x+Math.cos(a)*I.r*f,z=I.z+Math.sin(a)*I.r*f;return [x,I.topF(x,z),z]};
    if(k<.34){/* ruins: a ring of columns, a few still carrying their lintels, and fallen blocks */
      const [cx,cy,cz]=at(rr(0,.25),R()*6.28),rad=Math.min(9,I.r*.32),nc=7;clear.push([cx,cz,rad+4]);
      const hs=[];for(let i=0;i<nc;i++){const a=i/nc*6.2832,x=cx+Math.cos(a)*rad,z=cz+Math.sin(a)*rad,y=I.topF(x,z),h=R()<.3?rr(1.2,2.5):rr(4.5,6);hs.push([x,y,z,h]);
        stone.push([Bx(1.4,.5,1.4,x,y+.1,z),OLD],[new THREE.CylinderGeometry(.48,.55,h,MOBILE?6:9).translate(x,y+.35+h/2,z),OLD]);if(h>4)stone.push([Bx(1.3,.45,1.3,x,y+.35+h+.2,z),OLD]);addBox(x,z,y-1,y+h,.55,.55)}
      for(let i=0;i<nc;i++){const a=hs[i],b=hs[(i+1)%nc];if(a[3]>4&&b[3]>4&&R()<.7){const mx=(a[0]+b[0])/2,mz=(a[2]+b[2])/2,L=Math.hypot(b[0]-a[0],b[2]-a[2]);stone.push([Bx(L+1,.7,1.1,mx,Math.min(a[1]+a[3],b[1]+b[3])+.75,mz,-Math.atan2(b[2]-a[2],b[0]-a[0])),OLD])}}
      for(let i=0;i<5;i++){const a=R()*6.28,d=rad*rr(.3,1.6),x=cx+Math.cos(a)*d,z=cz+Math.sin(a)*d;stone.push([Bx(rr(.9,1.8),rr(.5,.9),rr(.8,1.4),x,I.topF(x,z)+.25,z,R()*3),OLD])}}
    else if(k<.62){/* crystal clusters that glow after dark */
      const cols=['#b48cff','#7fe3ff','#ff8fd0','#8affd5'];for(let c=0;c<3+(R()*3|0);c++){const [cx,cy,cz]=at(rr(.1,.6),R()*6.28),col=cols[R()*cols.length|0];clear.push([cx,cz,3.5]);
        for(let i=0;i<5+(R()*5|0);i++){const h=rr(1.2,4.2),r=h*.16,g=new THREE.CylinderGeometry(r*.8,r,h,6).translate(0,h/2,0),tip=new THREE.ConeGeometry(r*.8,r*2.4,6).translate(0,h+r*1.2,0);
          const m=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rr(-.5,.5),R()*6,rr(-.5,.5))).setPosition(cx+rr(-1.2,1.2),cy-.3,cz+rr(-1.2,1.2));
          glow.push([g.applyMatrix4(m),cA.set(col).clone().lerp(new THREE.Color('#ffffff'),R()*.3)],[tip.applyMatrix4(m),col])}}}
    else if(k<.8){/* a little shrine: stepped base, four posts, a tiled cap and a lantern */
      const [cx,cy,cz]=at(rr(0,.3),R()*6.28),ry=R()*6.28;clear.push([cx,cz,5]);
      stone.push([Bx(4.4,.4,4.4,cx,cy+.1,cz,ry),OLD],[Bx(3.6,.4,3.6,cx,cy+.5,cz,ry),OLD]);
      for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]]){const c=Math.cos(ry),s=Math.sin(ry),x=cx+(dx*c-dz*s)*1.4,z=cz+(dx*s+dz*c)*1.4;stone.push([Bx(.35,2.6,.35,x,cy+2,z,ry),OLD])}
      stone.push([Bx(3.8,.35,3.8,cx,cy+3.4,cz,ry),OLD],[new THREE.ConeGeometry(2.8,1.6,4).rotateY(ry+Math.PI/4).translate(cx,cy+4.4,cz),'#5b6678'],[Bx(.12,1,.12,cx,cy+2.7,cz),'#3a3634']);
      lamp.push([Bx(.5,.6,.5,cx,cy+2.1,cz,ry),'#ffd394']);addBox(cx,cz,cy-1,cy+.7,1.8,1.8,ry)}});
  /* rope bridges between near neighbours of about the same height */
  const pairs=[];for(let i=0;i<isles.length;i++)for(let j=i+1;j<isles.length;j++){const a=isles[i],b=isles[j],d=Math.hypot(a.x-b.x,a.z-b.z)-a.r*.88-b.r*.88;
    if(d>12&&d<120&&Math.abs(a.top-b.top)<32)pairs.push([d,a,b])}
  pairs.sort((p,q)=>p[0]-q[0]);const used=new Set();let nb=0;
  for(const [d,a,b] of pairs){if(nb>=4||used.has(a)||used.has(b))continue;
    /* does the bridge pass through another island? */
    used.add(a);used.add(b);nb++;bridge(stone,a,b)}
  const out=tops.filter(p=>!clear.some(([x,z,r])=>Math.hypot(p[0]-x,p[2]-z)<r));
  const add=(parts,mat,sh)=>{if(!parts.length)return null;const m=new THREE.Mesh(merge(parts),mat);m.castShadow=sh;m.receiveShadow=true;scene.add(m);return m};
  add(stone,new THREE.MeshLambertMaterial({vertexColors:true}),true);add(glow,glowMat(),false);
  LAMPS.mesh=add(lamp,new THREE.MeshBasicMaterial({color:'#ffd394'}),false);
  return out}
export const LAMPS={mesh:null};

/* a sagging bridge of planks between two islands, with rope rails and posts at each end */
function bridge(P,a,b){const ang=Math.atan2(b.z-a.z,b.x-a.x),ax=a.x+Math.cos(ang)*a.r*.86,az=a.z+Math.sin(ang)*a.r*.86,bx=b.x-Math.cos(ang)*b.r*.86,bz=b.z-Math.sin(ang)*b.r*.86;
  const ay=a.topF(ax,az),by=b.topF(bx,bz),L=Math.hypot(bx-ax,bz-az),sag=Math.min(9,L*.07),n=Math.max(8,Math.round(L/.95)),side=[-Math.sin(ang),Math.cos(ang)];
  const pt=t=>[ax+(bx-ax)*t,ay+(by-ay)*t-sag*4*t*(1-t),az+(bz-az)*t];
  for(let i=0;i<n;i++){const t=(i+.5)/n,[x,y,z]=pt(t),[x1,y1,z1]=pt(Math.min(1,t+.01)),[x0,y0,z0]=pt(Math.max(0,t-.01)),pitch=Math.atan2(y1-y0,Math.hypot(x1-x0,z1-z0));
    const g=new THREE.BoxGeometry(.72,.12,2.1).rotateZ(pitch).rotateY(-ang).translate(x,y,z);P.push([g,WOOD])}
  /* rope rails: short segments following the sag, a little above the planks */
  for(const s of[-1,1])for(let i=0;i<n;i+=2){const t0=i/n,t1=Math.min(1,(i+2)/n),p0=pt(t0),p1=pt(t1),dx=p1[0]-p0[0],dy=p1[1]-p0[1],dz=p1[2]-p0[2],l=Math.hypot(dx,dy,dz);
    const g=new THREE.CylinderGeometry(.05,.05,l,4).rotateZ(-Math.PI/2).rotateZ(Math.atan2(dy,Math.hypot(dx,dz))).rotateY(-ang).translate((p0[0]+p1[0])/2+side[0]*s*1.05,(p0[1]+p1[1])/2+1.05,(p0[2]+p1[2])/2+side[1]*s*1.05);P.push([g,'#8a7350'])}
  for(const [x,y,z] of [[ax,ay,az],[bx,by,bz]])for(const s of[-1,1])P.push([new THREE.CylinderGeometry(.13,.16,2.2,6).translate(x+side[0]*s*1.05,y+.8,z+side[1]*s*1.05),WOOD]);
  /* walkable: a run of tilted boxes under the planks, and low rails at the ropes */
  const segs=Math.max(4,Math.round(L/6));for(let i=0;i<segs;i++){const p0=pt(i/segs),p1=pt((i+1)/segs),dx=p1[0]-p0[0],dy=p1[1]-p0[1],dz=p1[2]-p0[2],l=Math.hypot(dx,dy,dz);
    const T=[dx/l,dy/l,dz/l],S=[side[0],0,side[1]],N=[T[1]*S[2]-T[2]*S[1],T[2]*S[0]-T[0]*S[2],T[0]*S[1]-T[1]*S[0]];const m=[(p0[0]+p1[0])/2,(p0[1]+p1[1])/2,(p0[2]+p1[2])/2];
    const up=N[1]<0?N.map(v=>-v):N;addObb([m[0]-up[0]*.2,m[1]-up[1]*.2,m[2]-up[2]*.2],[T,up,S],[l*.52,.26,1.05]);
    for(const s of[-1,1])addObb([m[0]+S[0]*s*1.15+up[0]*.6,m[1]+up[1]*.6,m[2]+S[2]*s*1.15+up[2]*.6],[T,up,S],[l*.52,.6,.08])}}
