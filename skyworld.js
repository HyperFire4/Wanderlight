/* The Skyward Reaches: towering sea stacks, giant stone arches and floating islands around Kinara and beyond.
   Layout comes from a fixed seed, so the world is the same every visit. */
import * as THREE from 'three';
import {BIO,FOG,FOGD,GLNOISE,TIME,W,scene} from './scene.js';
import {H,WORLD_R} from './island.js';
import {ISLES} from './terrainfn.js';
import {C,MOBILE,clamp,fbm,smooth,vn} from './util.js';
import {canvasTex,foliage,frondTex,jit,LEAF,plant,sway} from './helpers.js';
import {bushGeo,cypressGeo,frondGeo,oakGeo,pineGeo} from './trees.js';
import {addColumn,addIsle,addSphere,addObb} from './solids.js';
import {decorateIsles} from './skydecor.js';

let seed=20261215;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rr=(a,b)=>a+R()*(b-a);
/* a second stream of random numbers for decoration, so new details never move the islands, stacks and arches */
let seed2=777;const R2=()=>{seed2=seed2+0x6D2B79F5|0;let t=Math.imul(seed2^seed2>>>15,1|seed2);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};const r2=(a,b)=>a+R2()*(b-a);
export const SKY={pillars:[],isles:[],arches:[],rocks:[]};
const K=MOBILE?.6:1;

/* ---------- a small indexed-geometry builder ---------- */
export class GB{constructor(){this.p=[];this.c=[];this.i=[]}
  v(x,y,z,c){this.p.push(x,y,z);this.c.push(c.r,c.g,c.b);return this.p.length/3-1}
  quad(a,b,c,d,up){if(up)this.i.push(a,b,c,b,d,c);else this.i.push(a,c,b,b,c,d)}
  rings(rs,up){for(let k=0;k<rs.length-1;k++){const lo=rs[k],hi=rs[k+1],n=lo.length;for(let a=0;a<n;a++){const b=(a+1)%n;this.quad(lo[a],lo[b],hi[a],hi[b],up)}}}
  fan(center,ring,up){const n=ring.length;for(let a=0;a<n;a++){const b=(a+1)%n;if(up)this.i.push(center,ring[a],ring[b]);else this.i.push(center,ring[b],ring[a])}}
  geo(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setIndex(this.i);g.computeVertexNormals();return g}}

export const CHARC=C('#3b3834'),SLATE=C('#504b45'),TAN=C('#b38d5c'),TAN2=C('#8a6a44');
export const LIME=C('#a39885'),GREY=C('#77736a'),DARK=C('#4d4943'),MOSS=C('#5c8a42'),MOSS2=C('#7fa34e'),WET=C('#4b5249'),EARTH=C('#7d6650'),EARTH2=C('#5e5246'),GRASS=C('#6f9a46'),GRASS2=C('#8cb257'),VINE=C('#3f6e35'),VINE2=C('#6a9a45'),ROOT=C('#5b4634');
const col=new THREE.Color(),c2=new THREE.Color();
function rockCol(th,y,t,sd,out){out.copy(LIME).lerp(GREY,vn(th*3+sd,y*.02));
  if(vn(th*7.3+sd,y*.004)>.6)out.lerp(DARK,.45);
  out.lerp(MOSS,smooth(.58,.72,vn(th*2.1+sd,y*.09))*(.35+.55*t));
  if(y<2)out.lerp(WET,smooth(2,-3,y)*.75);
  /* sedimentary layers: pale and dark bands, and darker streaks where water runs down from the ledges */
  const bnd=Math.sin(y*.29+vn(th*1.3+sd,y*.01)*4);if(bnd>.5)out.lerp(BANDL,.42*smooth(.5,.92,bnd));else if(bnd<-.72)out.lerp(DARK,.34);
  if(vn(th*26+sd,y*.012)>.7)out.multiplyScalar(.86);
  if(y>-1&&y<1.4)out.lerp(KELP,.5*smooth(1.4,.2,y));
  out.multiplyScalar(.92+.16*vn(th*11+sd,y*.3));return out}
const BANDL=C('#c3ae86'),KELP=C('#3d4a2e');
/* where rock meets the sea: positions and radii for the foam rings */
export const FOAM=[];

/* hanging vines or roots: ribbons that start at (x,y,z) and hang down, facing outward along (nx,nz) */
export function ribbon(b,x,y,z,nx,nz,L,w,c0,c1,segs=5){const tx=-nz,tz=nx,ph=R()*6;const ring=[];
  for(let s=0;s<=segs;s++){const t=s/segs,yy=y-L*t,sw=Math.sin(t*4+ph)*.6*t,ww=w*(1-t*.55),o=.25+t*.6;
    c2.copy(c0).lerp(c1,t);ring.push([b.v(x+nx*o+tx*(sw-ww/2),yy,z+nz*o+tz*(sw-ww/2),c2),b.v(x+nx*o+tx*(sw+ww/2),yy,z+nz*o+tz*(sw+ww/2),c2)])}
  for(let s=0;s<segs;s++)b.i.push(ring[s][0],ring[s+1][0],ring[s][1],ring[s][1],ring[s+1][0],ring[s+1][1])}

/* a faceted boulder */
export function rock(b,x,y,z,r,detail,rnd=R){const g=new THREE.IcosahedronGeometry(1,detail),P=g.attributes.position,sd=rnd()*50,sx=.8+rnd()*.45,sy=.6+rnd()*.4,sz=.8+rnd()*.45;const vs=[];
  for(let i=0;i<P.count;i++){const px=P.getX(i),py=P.getY(i),pz=P.getZ(i),n=.78+.4*vn(px*1.7+sd,pz*1.7+py*1.3);
    const c=col.copy(CHARC).lerp(SLATE,vn(px*2+sd,py*2)).multiplyScalar(.85+.3*n);if(py>.5&&vn(px*3,pz*3+sd)>.55)c.lerp(MOSS,.5);
    vs.push(b.v(x+px*r*n*sx,y+py*r*n*sy,z+pz*r*n*sz,c))}
  for(let i=0;i<vs.length;i+=3)b.i.push(vs[i],vs[i+1],vs[i+2])}
/* a root bundle: one thick root (two crossed ribbons for volume) splitting into thinner strands */
export function rootClump(b,x,y,z,nx,nz,L){const tx=-nz,tz=nx;ribbon(b,x,y,z,nx,nz,L,rr(.8,1.3),TAN,TAN2,6);ribbon(b,x+tx*.01,y,z+tz*.01,tx,tz,L*.95,rr(.7,1.1),TAN,TAN2,6);
  const n=2+(R()*3|0);for(let k=0;k<n;k++){const a=R()*6.28,yy=y-L*rr(.35,.7),ox=Math.cos(a)*.3,oz=Math.sin(a)*.3;ribbon(b,x+ox,yy,z+oz,Math.cos(a),Math.sin(a),L*rr(.35,.6),rr(.18,.35),TAN2,ROOT,4)}}
/* ---------- sea stacks: tall, squarish limestone columns with flat green tops ---------- */
function pillar(b,bv,x,z,y0,y1,Rb,lo){const sd=R()*100,A=lo?12:(MOBILE?16:24),hgt=y1-y0,V=Math.max(5,Math.min(lo?8:(MOBILE?24:40),Math.round(hgt/(MOBILE?8:5.5))));
  /* ledges where the rock layers overhang, and the wave-cut notch at the waterline */
  const L=r2(7,12),ph=R2()*20,sea=!lo&&y0<-1;
  const shape=y=>{const fr=(((y+ph)/L)%1+1)%1;return 1+(lo?0:.055*smooth(.7,.9,fr)*(1-smooth(.9,.975,fr))-.015)+(sea?-.17*smooth(-1,.8,y)*smooth(4.4,2.2,y)+.07*smooth(-.8,-3,y):0)};
  const sq=2.3+R()*1.8,rot=R()*6.28,taper=rr(.12,.38);
  const Rt=t=>Rb*(1-taper*t)*(1+.07*Math.sin(t*11+sd))*(t>.94?1+(t-.94)*1.6:1);
  const rad=(t,th)=>{const ct=Math.cos(th-rot),st=Math.sin(th-rot),k=Math.pow(Math.pow(Math.abs(ct),sq)+Math.pow(Math.abs(st),sq),-1/sq);
    return Rt(t)*k*(.88+(vn(Math.cos(th)*1.7+sd,t*hgt*.035+sd)-.5)*.32-.06*Math.abs(Math.sin(th*9+vn(t*3,sd)*3))+(vn(t*hgt*.12+sd,th*.5)>.72?.05:0))};
  const rings=[],prof=[];
  /* ring heights: evenly spaced, plus extra rings to shape the waterline notch */
  const ts=[];for(let v=0;v<=V;v++)ts.push(v/V);if(sea)for(const yy of[-2.2,-.6,.8,2.4,4.6])if(yy>y0+1&&yy<y1-2)ts.push((yy-y0)/hgt);ts.sort((p,q)=>p-q);
  for(const t of ts){const y=y0+t*hgt,ring=[],k=shape(y);for(let a=0;a<A;a++){const th=a/A*6.2832,r=rad(t,th)*k;ring.push(b.v(x+Math.cos(th)*r,y,z+Math.sin(th)*r,rockCol(th,y,t,sd,col)))}rings.push(ring)}
  /* the collision profile stays evenly spaced */
  for(let v=0;v<=V;v++){const t=v/V,k=shape(y0+t*hgt);let sum=0,mx=0;for(let a=0;a<A;a+=2){const r=rad(t,a/A*6.2832)*k;sum+=r;if(r>mx)mx=r}prof.push((sum/(A/2)+mx)*.5)}
  b.rings(rings,false);
  if(sea){const t0=-y0/hgt;let sum=0;for(let a=0;a<A;a++)sum+=rad(t0,a/A*6.2832);const r0=sum/A*shape(0);FOAM.push([x,z,r0]);
    /* fallen blocks around the foot, washed by the waves */
    const nb=Math.round(r2(4,9)*K);for(let k=0;k<nb;k++){const a=R2()*6.2832,d=r0*r2(.95,1.3),rs=r2(1.1,3.4);rock(b,x+Math.cos(a)*d,r2(-1.4,.2),z+Math.sin(a)*d,rs,rs>2.2?1:0,R2);if(rs>2)addSphere(x+Math.cos(a)*d,0,z+Math.sin(a)*d,rs*.8)}}
  /* domed green top */
  const dome=Rt(1)*rr(.06,.16),cap=[];
  for(const f of[1,.97,.7,.38]){const ring=[];for(let a=0;a<A;a++){const th=a/A*6.2832,r=rad(1,th)*f,yy=y1+dome*(1-f*f)+(f<1?(vn(Math.cos(th)*3+sd,f*4)-.5)*1.4:0);
    col.copy(GRASS).lerp(GRASS2,vn(th*2+sd,f*3)).lerp(MOSS,f>.95?.5:0);ring.push(b.v(x+Math.cos(th)*r,yy,z+Math.sin(th)*r,col))}cap.push(ring)}
  for(let k=0;k<cap.length-1;k++){const o=cap[k],n=cap[k+1];for(let a=0;a<A;a++){const c=(a+1)%A;b.i.push(o[a],n[a],o[c],o[c],n[a],n[c])}}
  b.fan(b.v(x,y1+dome,z,GRASS),cap[cap.length-1],false);
  /* vines down the walls */
  if(bv&&!lo){const nv=Math.round(rr(3,12)*K);for(let k=0;k<nv;k++){const th=R()*6.2832,r=rad(1,th);
    ribbon(bv,x+Math.cos(th)*r,y1+.3,z+Math.sin(th)*r,Math.cos(th),Math.sin(th),rr(8,Math.min(45,hgt*.4)),rr(.7,1.6),VINE,VINE2)}}
  if(!lo&&LEDGE){const nl=Math.round(hgt/45*K*rr(.5,1.5));for(let k=0;k<nl;k++){const t=rr(.35,.9),th=R()*6.2832,r=rad(t,th),y=y0+t*hgt;if(y<8)continue;LEDGE.push([x+Math.cos(th)*(r-.4),y,z+Math.sin(th)*(r-.4),th])}}
  const rt=prof[prof.length-1]*.92;
  if(!lo){addColumn(x,z,y0,y1,prof,rt,dome);SKY.pillars.push({x,z,r:Rb,top:y1})}
  const pts=[];if(!lo){const n=Math.max(1,Math.round(rt*rt*.028));for(let i=0;i<n;i++){const a=R()*6.28,d=Math.sqrt(R())*rt*.85;pts.push([x+Math.cos(a)*d,y1+dome*(1-(d/rt)**2),z+Math.sin(a)*d])}}
  return pts}

/* ---------- floating islands: green tops, strata sides, a tapering underside with hanging roots ---------- */
export const FALLS=[];const LEDGE=[];
function isle(b,bv,cx,yTop,cz,R0,depth,o={}){const sd=R()*100,A=o.lo?14:(MOBILE?26:40),Nr=o.lo?3:7,Nd=o.lo?5:12;
  const Rth=th=>R0*(1+.2*(vn(Math.cos(th)*1.3+sd,Math.sin(th)*1.3+sd)-.5)*2+.07*Math.sin(th*3+sd));
  const topF=(x,z)=>{const dx=x-cx,dz=z-cz,u=Math.min(1,Math.hypot(dx,dz)/Rth(Math.atan2(dz,dx)));
    return yTop+(fbm(x*.03+sd,z*.03,3)-.5)*Math.min(8,R0*.25)*(1-u*u)+(vn(x*.11,z*.11)-.5)*1.1-2.5*Math.pow(u,6)};
  const top=[];
  for(let k=Nr;k>=1;k--){const u=k/Nr,ring=[];for(let a=0;a<A;a++){const th=a/A*6.2832,r=Rth(th)*u,x=cx+Math.cos(th)*r,z=cz+Math.sin(th)*r,y=topF(x,z);
    col.copy(GRASS).lerp(GRASS2,vn(x*.05+sd,z*.05)).lerp(MOSS,smooth(.5,.7,vn(x*.09,z*.09+sd))*.6);if(u===1)col.lerp(EARTH,.35);
    ring.push(b.v(x,y,z,col))}top.push(ring)}
  for(let k=0;k<top.length-1;k++){const o2=top[k],n=top[k+1];for(let a=0;a<A;a++){const c=(a+1)%A;b.i.push(o2[a],n[a],o2[c],o2[c],n[a],n[c])}}
  b.fan(b.v(cx,topF(cx,cz),cz,GRASS),top[top.length-1],false);
  /* underside: rings from the rim down to the tip */
  const under=[top[0]];
  for(let j=1;j<=Nd;j++){const f=1-j/(Nd+1),ring=[];
    for(let a=0;a<A;a++){const th=a/A*6.2832,rim=Rth(th),bulge=j===1?1.06:1,r=rim*f*bulge*(1+.12*(vn(th*4+sd,j*.7)-.5)),x=cx+Math.cos(th)*r,z=cz+Math.sin(th)*r;
      const lump=vn(Math.cos(th)*2.4+sd,j*.9+Math.sin(th)*2.4)*.55+vn(Math.cos(th)*5.5,j*2.1+sd+Math.sin(th)*5.5)*.35,rr2=j>1?.78+.42*lump:1;
      const y=yTop-1.5-depth*Math.pow(1-f,.65)+(vn(th*3+sd,j)-.5)*depth*.12;
      const xx=cx+(x-cx)*rr2,zz=cz+(z-cz)*rr2;
      col.copy(CHARC).lerp(SLATE,lump).lerp(EARTH2,.15);if(j<=1)col.copy(EARTH).lerp(MOSS,.5);else if(vn(th*7,y*.3+sd)>.72)col.lerp(MOSS,.35);
      col.multiplyScalar(.85+.3*lump);ring.push(b.v(xx,y,zz,col))}under.push(ring)}
  b.rings(under.slice().reverse(),false);
  b.fan(b.v(cx,yTop-1.5-depth*1.02,cz,EARTH2),under[under.length-1],true);
  /* boulders fused into the underside */
  {const nb=Math.round((o.lo?R0*.12:R0*.55)*K);for(let k=0;k<nb;k++){const th=R()*6.2832,f=rr(.15,.92),r=Rth(th)*f*.9,y=yTop-1.5-depth*Math.pow(1-f,.65);
    const br2=R0*rr(.1,.22)*(1-f*.4);rock(b,cx+Math.cos(th)*r,y,cz+Math.sin(th)*r,br2,o.lo?0:1);if(!o.lo)addSphere(cx+Math.cos(th)*r,y,cz+Math.sin(th)*r,br2*.85)}}
  /* a cloud of loose rocks drifting around and below */
  {const nr=Math.round(Math.min(70,o.lo?R0*.12:o.scenery?R0*.9:R0*1.4)*K);for(let k=0;k<nr;k++){const th=R()*6.2832,dr=Math.pow(R(),.7),rad=R0*(.15+dr*1.15),yy=yTop-depth*rr(.25,1.6)-dr*depth*.2;
    const rs=Math.max(.35,R0*.075*Math.pow(R(),1.8)+.25),x=cx+Math.cos(th)*rad,z=cz+Math.sin(th)*rad;rock(b,x,yy,z,rs,o.lo||rs<1.2?0:1);
    if(!o.lo&&rs>1.1)addSphere(x,yy,z,rs*.85)}}
  /* roots: tan bundles that fray into thin strands, plus a few green vines */
  if(bv){const nr=Math.round((o.lo?R0*.25:R0*.8)*K);for(let k=0;k<nr;k++){const th=R()*6.2832,f=rr(.2,.95),r=Rth(th)*f,x=cx+Math.cos(th)*r,z=cz+Math.sin(th)*r,y=yTop-1.5-depth*Math.pow(1-f,.65);
    if(R()<.72)rootClump(bv,x,y,z,Math.cos(th),Math.sin(th),rr(4,o.lo?10:Math.max(6,R0*.7)));else ribbon(bv,x,y,z,Math.cos(th),Math.sin(th),rr(4,o.lo?10:R0*.6),rr(.4,1.2),VINE,VINE2)}
    const nv=Math.round(R0*.25*K);for(let k=0;k<nv;k++){const th=R()*6.2832,r=Rth(th),x=cx+Math.cos(th)*r,z=cz+Math.sin(th)*r;
      ribbon(bv,x,topF(x,z)-.3,z,Math.cos(th),Math.sin(th),rr(6,depth*.7),rr(.8,1.6),VINE,VINE2)}}
  if(o.falls)for(let k=0;k<o.falls;k++){const th=R()*6.2832,r=Rth(th)*.98,x=cx+Math.cos(th)*r,z=cz+Math.sin(th)*r;FALLS.push({x,y:topF(x,z)-.4,z,nx:Math.cos(th),nz:Math.sin(th),L:rr(110,190),w:rr(3,6)})}
  if(!o.lo)addIsle(cx,cz,yTop,Rth,topF,depth,R0*1.3);
  if(!o.lo&&!o.scenery)SKY.isles.push({x:cx,z:cz,r:R0,top:yTop,topF});else SKY.rocks.push({x:cx,z:cz,r:R0});
  const pts=[];if(!o.lo&&!o.scenery){const n=Math.round(R0*R0*.02);for(let i=0;i<n;i++){const a=R()*6.28,d=Math.sqrt(R())*.82,r=Rth(a)*d,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;pts.push([x,topF(x,z),z])}}
  return pts}

/* ---------- giant stone arches ---------- */
function arch(b,cx,cz,ang,span,ht,thick,o={}){const sd=R()*100,S=MOBILE?34:56,A=MOBILE?12:18,phi1=o.broken?Math.PI*.58:Math.PI;
  const ux=Math.cos(ang),uz=Math.sin(ang),base=-42;
  const P=f=>{const ph=f*phi1;return new THREE.Vector3(cx-Math.cos(ph)*span/2*ux,base+Math.sin(ph)*(ht-base),cz-Math.cos(ph)*span/2*uz)};
  const rings=[],pts=[];const Bn=new THREE.Vector3(-uz,0,ux);
  for(let s=0;s<=S;s++){const f=s/S,c=P(f),T=P(Math.min(1,f+.01)).sub(P(Math.max(0,f-.01))).normalize(),N=new THREE.Vector3().crossVectors(Bn,T).normalize();if(N.y<0)N.negate();
    const sinp=Math.sin(f*phi1),tn=thick*(1.3-.55*sinp)*(o.broken&&f>.93?1-(f-.93)*8:1),tb=thick*2.1*(1.3-.4*sinp),ring=[];
    for(let a=0;a<A;a++){const q=a/A*6.2832,cq=Math.cos(q),sq=Math.sin(q),k=Math.pow(Math.pow(Math.abs(cq),3)+Math.pow(Math.abs(sq),3),-1/3),
      n=(1+.3*(vn(f*9+sd,1.7)-.5))*(1+(vn(q*2+sd,f*14)-.5)*.6+(vn(q*6,f*40+sd)-.5)*.28)+(Math.abs(Math.sin(f*90+q*3))<.2?-.06:0),p=c.clone().addScaledVector(N,cq*tn*.5*k*n).addScaledVector(Bn,sq*tb*.5*k*n);
      rockCol(q,p.y,.5,sd,col);if(cq>.55)col.lerp(MOSS2,smooth(.55,.9,cq)*.85*smooth(.2,.5,sinp));ring.push(b.v(p.x,p.y,p.z,col))}
    rings.push(ring);
    if(s>0&&(P((s-1)/S).y<0)!==(c.y<0)){FOAM.push([c.x,c.z,Math.max(tn,tb)*.52]);for(let k=0;k<Math.round(5*K);k++){const a=R2()*6.2832,d=Math.max(tn,tb)*r2(.55,.8);rock(b,c.x+Math.cos(a)*d,r2(-1.2,.2),c.z+Math.sin(a)*d,r2(1.4,3.6),1,R2)}}
    if(c.y>-15&&s<S){const c2=P((s+1)/S),m=c.clone().add(c2).multiplyScalar(.5),T2=c2.clone().sub(c),L=T2.length();T2.normalize();const N2=new THREE.Vector3().crossVectors(Bn,T2).normalize(),nf=1+.3*(vn(f*9+sd,1.7)-.5),tn2=thick*(1.3-.55*Math.sin((f+.5/S)*phi1));
      addObb([m.x,m.y,m.z],[[T2.x,T2.y,T2.z],[N2.x,N2.y,N2.z],[Bn.x,Bn.y,Bn.z]],[L*.55,tn2*.5*nf*1.08,thick*2.1*(1.3-.4*Math.sin((f+.5/S)*phi1))*.5*nf*1.05])}
    if(o.bv&&c.y>20&&R()<.45){const p=c.clone().addScaledVector(N,-tn*.45);ribbon(o.bv,p.x+(R()-.5)*tb*.6,p.y,p.z,Bn.x,Bn.z,rr(8,30),rr(.8,1.8),VINE,VINE2)}
    if(sinp>.45&&R()<.55)pts.push([c.x+(R()-.5)*tb*.5,c.y+tn*.47,c.z]);}
  b.rings(rings,true);
  if(o.broken){const last=rings[rings.length-1],c=P(1);b.fan(b.v(c.x,c.y,c.z,GREY),last,true)}
  SKY.arches.push({a:P(0),b:P(1)});return pts}

/* ---------- waterfalls ---------- */
export function fallMesh(list=FALLS){if(!list.length)return;const pos=[],uv=[],sd=[],idx=[];
  for(const f of list){const segs=16,tx=-f.nz,tz=f.nx,s=Math.random(),b0=pos.length/3;
    for(let i=0;i<=segs;i++){const t=i/segs,out=3+Math.sqrt(t)*10,w=f.w*(1+t*2.2),y=f.y-f.L*t*t*.25-f.L*t*.75;
      for(const e of[-.5,.5]){pos.push(f.x+f.nx*out+tx*e*w,y,f.z+f.nz*out+tz*e*w);uv.push(e+.5,t);sd.push(s)}}
    for(let i=0;i<segs;i++){const a=b0+i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aSeed',new THREE.Float32BufferAttribute(sd,1));g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uTime:TIME,uDen:FOGD,uFog:{value:FOG},uNight:W.night},
    vertexShader:`attribute float aSeed;varying vec2 vUv;varying float vS;varying vec3 vWP;void main(){vUv=uv;vS=aSeed;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform float uTime,uDen,uNight;uniform vec3 uFog;varying vec2 vUv;varying float vS;varying vec3 vWP;${GLNOISE}
     void main(){float v=vUv.y,x=vUv.x;float s=nz(vec2(x*6.+vS*13.,v*10.-uTime*2.4))*.6+nz(vec2(x*17.+vS*5.,v*26.-uTime*3.4))*.4;
      float edge=smoothstep(0.,.3,x)*smoothstep(1.,.7,x);float a=edge*(.3+.7*s)*(1.-smoothstep(.45,1.,v))*smoothstep(0.,.02,v);
      vec3 c=mix(vec3(.72,.86,.94),vec3(1.),s)*mix(1.,.22,uNight);float d=length(cameraPosition-vWP),f=1.-exp(-pow(uDen*d,2.));c=mix(c,uFog,f);
      gl_FragColor=vec4(c,a*.85*(1.-f*.5));}`}));
  m.frustumCulled=false;m.renderOrder=2;scene.add(m)}

/* ---------- foam rings: white water swirling where the sea meets the rock, pulsing outward with the swell ---------- */
export function foamMesh(list=FOAM){const n=list.length;if(!n)return;const seg=MOBILE?24:34,ringN=3,pos=[],idx=[];
  for(let j=0;j<ringN;j++)for(let i=0;i<seg;i++){const a=i/seg*6.2832;pos.push(Math.cos(a),j/(ringN-1),Math.sin(a))}
  for(let j=0;j<ringN-1;j++)for(let i=0;i<seg;i++){const a=j*seg+i,b=j*seg+(i+1)%seg,c=a+seg,d=b+seg;idx.push(a,b,c,b,d,c)}
  const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
  const off=new Float32Array(n*4);list.forEach((f,i)=>off.set([f[0],f[1],f[2],Math.random()],i*4));g.setAttribute('aF',new THREE.InstancedBufferAttribute(off,4));g.instanceCount=n;
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,
    uniforms:{uTime:TIME,uFog:{value:FOG},uDen:FOGD,uNight:W.night,uSunCol:W.lightCol},
    vertexShader:`attribute vec4 aF;varying float vT,vA;varying vec3 vW;
      void main(){float r=aF.z,w=6.+r*.55;float rad=r*.9+position.y*w;vT=position.y;vA=atan(position.z,position.x);vec3 p=vec3(aF.x+position.x*rad,.22,aF.y+position.z*rad);vW=p;
       gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`uniform float uTime,uDen,uNight;uniform vec3 uFog,uSunCol;varying float vT,vA;varying vec3 vW;${GLNOISE}
      void main(){float d=vT;float t=uTime;vec2 q=vec2(vA*7.,d*6.);
       float swell=.5+.5*sin(t*.9+vW.x*.05+vW.z*.04);
       float rings=smoothstep(.55,.95,sin((d*9.-t*1.6)+nz(q+vec2(0.,-t*.6))*3.));
       float lace=smoothstep(.45,.85,nz(vec2(vA*12.+t*.15,d*14.-t*1.1)))*nz(vec2(vA*30.,d*30.-t*2.));
       float edge=pow(max(1.-d,.001),1.3);float a=edge*(.6+.4*swell)*clamp(rings*.75+lace*1.4+(1.-smoothstep(0.,.3,d))*1.1,0.,1.);
       vec3 c=mix(vec3(.92,.96,.97),uSunCol,.15)*mix(1.,.28,uNight);float dist=length(cameraPosition-vW),f=1.-exp(-pow(uDen*dist,2.));
       gl_FragColor=vec4(clamp(mix(c,uFog,f),0.,1.),clamp(a*.95*(1.-f),0.,1.));}`}));
  m.frustumCulled=false;m.renderOrder=2;scene.add(m)}

/* ---------- mist and clouds: soft billboards ---------- */
export function clouds(list){const n=list.length;if(!n)return;const g=new THREE.InstancedBufferGeometry();const q=new THREE.PlaneGeometry(1,1);
  g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
  const off=new Float32Array(n*4),sd=new Float32Array(n);list.forEach((c,i)=>{off.set(c,i*4);sd[i]=Math.random()});
  g.setAttribute('aOff',new THREE.InstancedBufferAttribute(off,4));g.setAttribute('aSeed',new THREE.InstancedBufferAttribute(sd,1));g.instanceCount=n;
  const tex=canvasTex(128,128,(x)=>{for(let i=0;i<26;i++){const px=64+(Math.random()-.5)*44,py=64+(Math.random()-.5)*24,r=12+Math.random()*18;
    const gr=x.createRadialGradient(px,py,0,px,py,r);gr.addColorStop(0,'rgba(255,255,255,.32)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.beginPath();x.arc(px,py,r,0,7);x.fill()}});
  const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{uTime:TIME,uTex:{value:tex},uCol:W.cloud,uFog:{value:FOG},uDen:FOGD,uNight:W.night},
    vertexShader:`attribute vec4 aOff;attribute float aSeed;uniform float uTime;varying vec2 vUv;varying float vA;varying vec3 vWP;
      void main(){vec3 c=aOff.xyz;c.x+=sin(uTime*.015+aSeed*6.)*14.;c.z+=cos(uTime*.012+aSeed*4.)*10.;vec4 mv=viewMatrix*vec4(c,1.);
       mv.xy+=position.xy*aOff.w*vec2(1.6,.8);vUv=uv;vWP=c;vA=smoothstep(aOff.w*.25,aOff.w*1.1,-mv.z);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform sampler2D uTex;uniform vec3 uCol,uFog;uniform float uDen,uNight;varying vec2 vUv;varying float vA;varying vec3 vWP;
      void main(){vec4 t=texture2D(uTex,vUv);t.a*=smoothstep(.5,.25,length(vUv-.5));vec3 c=mix(uCol,uFog,.35)*.82*mix(1.,.45,uNight);float d=length(cameraPosition-vWP),f=1.-exp(-pow(uDen*d*.7,2.));c=mix(c,uFog,f);
       gl_FragColor=vec4(c,t.a*vA*(1.-f*.4)*.55);}`}));
  m.frustumCulled=false;m.renderOrder=3;scene.add(m)}

/* ---------- flora ---------- */
const glowy=(mat,amt,mode)=>{const prev=mat.onBeforeCompile;mat.onBeforeCompile=sh=>{prev(sh);sh.uniforms.uBio=BIO;
  sh.fragmentShader='uniform float uBio;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*smoothstep(.3,1.,uBio)*.75;')};
  mat.customProgramCacheKey=()=>'skyglow'+amt+mode;return mat};
const PETAL=canvasTex(256,256,(x)=>{for(let i=0;i<200;i++){const a=Math.random()*6.283,r=Math.pow(Math.random(),.55)*90,px=128+Math.cos(a)*r,py=128+Math.sin(a)*r,L=14+Math.random()*12;
  x.save();x.translate(px,py);x.rotate(a+(Math.random()-.5)*1.5);x.fillStyle=`hsl(0,0%,${68+Math.random()*32}%)`;x.beginPath();x.moveTo(-L*.5,0);x.quadraticCurveTo(0,-L*.32,L*.5,0);x.quadraticCurveTo(0,L*.32,-L*.5,0);x.fill();x.restore()}});
const FLORA=['#d8408f','#9a4fe0','#4f74e8','#e8609e','#6a5cf0','#e04a6a'];
function flora(pts){if(!pts.length)return;
  /* keep plants on the sky tops from growing into each other */
  {const kept=[],cell=new Map(),k=(x,z)=>Math.floor(x/4)*100000+Math.floor(z/4);for(const p of pts){let ok=true;for(let i=-1;i<=1&&ok;i++)for(let j=-1;j<=1&&ok;j++){const c=cell.get(k(p[0]+i*4,p[2]+j*4));if(c)for(const q of c)if(Math.hypot(q[0]-p[0],q[2]-p[2])<3.4){ok=false;break}}
    if(ok){kept.push(p);const kk=k(p[0],p[2]);if(!cell.has(kk))cell.set(kk,[]);cell.get(kk).push(p)}}pts=kept}const sh=R;
  const pick=(p,f)=>p.filter(()=>R()<f);
  const trees=[],bush=[],fern=[],tall=[];for(const p of pts){const u=R();(u<.42?trees:u<.52?tall:u<.78?bush:fern).push(p)}
  const leaf=a=>({mat:sway(new THREE.MeshLambertMaterial({vertexColors:true}),a,'leaf')});
  const half=Math.ceil(trees.length/2);
  plant([{geo:pineGeo(true),...leaf(.2)}],trees.slice(0,half),{scale:()=>rr(1.2,2.3),maxDist:1500,sink:.4,collide:'trunk'});
  plant([{geo:pineGeo(false),...leaf(.2)}],trees.slice(half),{scale:()=>rr(1.1,2),maxDist:1500,sink:.4,collide:'trunk'});
  plant([{geo:cypressGeo(5),...leaf(.15)}],tall,{scale:()=>rr(1.2,2),maxDist:1500,sink:.3,collide:'trunk'});
  plant([{geo:bushGeo(3,true),mat:glowy(sway(new THREE.MeshLambertMaterial({map:PETAL,alphaTest:.5,side:THREE.DoubleSide,vertexColors:true}),.2,'leaf',true),.2,'leaf'),
    depth:new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:PETAL,alphaTest:.5})}],bush,{scale:()=>rr(1,2.4),color:()=>jit(FLORA[R()*FLORA.length|0],.2),maxDist:700,sink:.2});
  const ft=frondTex('#a8a8a8','#ffffff',18,.95);
  plant([{geo:frondGeo(10,2.2,1,.3,1.4),mat:glowy(sway(new THREE.MeshLambertMaterial({map:ft,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true}),.5,'grass',true),.5,'grass'),shadow:false}],
    fern,{scale:()=>rr(.9,2),color:()=>jit(FLORA[R()*FLORA.length|0],.25),tilt:.2,maxDist:500,sink:.05})}

/* ---------- placement ---------- */
const clearOfIsles=(x,z,pad)=>ISLES.every(([cx,cz,r])=>Math.hypot(x-cx,z-cz)>r+pad);
export function buildSkyworld(){
  const rockMat=new THREE.MeshLambertMaterial({vertexColors:true}),vineMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const add=(b,mat,shadow)=>{if(!b.i.length)return;const m=new THREE.Mesh(b.geo(),mat);m.castShadow=!!shadow;m.receiveShadow=true;scene.add(m);return m};
  const tops=[],cl=[],placed=[];
  const free=(x,z,r)=>placed.every(p=>Math.hypot(x-p.x,z-p.z)>r+p.r+10);
  /* clusters of sea stacks */
  const nC=9;for(let c=0;c<nC;c++){const a=c/nC*6.2832+rr(-.25,.25),rc=rr(640,1180),cx=Math.cos(a)*rc,cz=Math.sin(a)*rc;
    const b=new GB(),bv=new GB(),n=Math.round(rr(6,11)*K);
    for(let i=0,t=0;i<n&&t<80;t++){const pa=R()*6.28,pd=Math.sqrt(R())*150,x=cx+Math.cos(pa)*pd,z=cz+Math.sin(pa)*pd,Rb=rr(9,24),h=H(x,z);
      if(h>-14||!clearOfIsles(x,z,Rb+40)||!free(x,z,Rb)||Math.hypot(x,z)>WORLD_R-30)continue;
      const top=rr(55,95)+R()*R()*170*(.55+.45*smooth(600,1250,Math.hypot(x,z)));
      tops.push(...pillar(b,bv,x,z,h-3,top,Rb));placed.push({x,z,r:Rb});i++;
      if(R()<.6)cl.push([x+rr(-30,30),rr(4,18),z+rr(-30,30),rr(60,120)])}
    add(b,rockMat,true);add(bv,vineMat);
    for(let k=0;k<4*K;k++)cl.push([cx+rr(-160,160),rr(60,190),cz+rr(-160,160),rr(90,170)])}
  /* a few lone stacks you can see from Kinara's shore */
  {const b=new GB(),bv=new GB();for(let i=0,t=0;i<9*K&&t<300;t++){const a=R()*6.28,r=rr(470,600),x=Math.cos(a)*r,z=Math.sin(a)*r,Rb=rr(6,13),h=H(x,z);
      if(h>-12||!clearOfIsles(x,z,Rb+40)||!free(x,z,Rb))continue;tops.push(...pillar(b,bv,x,z,h-3,rr(26,70),Rb));placed.push({x,z,r:Rb});i++}
    add(b,rockMat,true);add(bv,vineMat)}
  /* giant arches: a gate of three, plus two lone ones (one broken) */
  {const b=new GB();const ga=rr(0,6.28),gx=Math.cos(ga)*900,gz=Math.sin(ga)*900;
    const bv=new GB();tops.push(...arch(b,gx,gz,ga+1.2,300,215,22,{bv}),...arch(b,gx+Math.cos(ga)*70,gz+Math.sin(ga)*70,ga+1.75,240,170,18,{bv}),...arch(b,gx-Math.cos(ga)*60,gz-Math.sin(ga)*60,ga+.7,200,150,16,{bv}));
    placed.push({x:gx,z:gz,r:150});
    for(const [r,sp,ht,br] of [[720,170,120,false],[1180,220,160,true]]){for(let t=0;t<60;t++){const a=R()*6.28,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z,sp*.6)||!clearOfIsles(x,z,sp*.6))continue;
      tops.push(...arch(b,x,z,R()*6.28,sp,ht,rr(14,18),{broken:br,bv}));placed.push({x,z,r:sp*.6});break}}
    add(b,rockMat,true);add(bv,vineMat);
    for(let k=0;k<8*K;k++)cl.push([gx+rr(-200,200),rr(8,40),gz+rr(-200,200),rr(80,150)])}
  /* floating islands you can land on */
  {const b=new GB(),bv=new GB();
    const spots=[];for(let i=0;i<3;i++){const a=i/3*6.28+rr(.2,1.5);spots.push([Math.cos(a)*rr(380,500),rr(70,105),Math.sin(a)*rr(380,500),rr(22,34)])}
    for(let i=0;i<7;i++){const a=i/7*6.28+rr(-.3,.3),r=rr(650,1200);spots.push([Math.cos(a)*r,rr(110,180),Math.sin(a)*r,rr(26,52)])}
    for(const a of[spots[0]?Math.atan2(spots[0][2],spots[0][0])+2.1:1,spots[1]?Math.atan2(spots[1][2],spots[1][0])+2.1:4])spots.push([Math.cos(a)*rr(470,560),rr(100,135),Math.sin(a)*rr(470,560),rr(26,36),2]);
    for(const [x,y,z,R0,fl] of spots){const pil=SKY.pillars.find(p=>Math.hypot(p.x-x,p.z-z)<p.r+R0+15&&p.top>y-R0*2.4);if(pil)continue;
      tops.push(...isle(b,bv,x,y,z,R0,R0*rr(1.3,2),{falls:fl||(R()<.65?1+(R()<.4?1:0):0)}));
      for(let k=0;k<3;k++){const a=R()*6.28,d=R0*rr(1.4,2.2);isle(b,bv,x+Math.cos(a)*d,y+rr(-25,20),z+Math.sin(a)*d,rr(3,8),rr(5,12),{scenery:true})}
      cl.push([x+rr(-20,20),y-R0*1.6,z+rr(-20,20),rr(70,110)])}
    add(b,rockMat,true);add(bv,vineMat)}
  /* scattered small floating rocks, scenery only */
  {const b=new GB(),bv=new GB();for(let i=0;i<55*K;i++){const a=R()*6.28,r=rr(420,1300),x=Math.cos(a)*r,z=Math.sin(a)*r;
      if(!free(x,z,15))continue;isle(b,bv,x,rr(45,230),z,rr(3,12),rr(5,16),{scenery:true})}
    add(b,rockMat);add(bv,vineMat)}
  /* the far horizon: more stacks and floating mountains beyond reach */
  {const b=new GB();for(let i=0;i<34*K;i++){const a=R()*6.28,r=rr(1500,2300),x=Math.cos(a)*r,z=Math.sin(a)*r;pillar(b,null,x,z,-40,rr(120,360),rr(25,60),true)}
    for(let i=0;i<12*K;i++){const a=R()*6.28,r=rr(1500,2200);isle(b,null,Math.cos(a)*r,rr(160,320),Math.sin(a)*r,rr(40,90),rr(60,140),{lo:true,scenery:true})}
    add(b,rockMat)}
  fallMesh();foamMesh();
  for(const f of FALLS)cl.push([f.x+f.nx*14,f.y-f.L*.95,f.z+f.nz*14,rr(40,70)]);
  /* banks of cloud drifting between the far stacks, above the islands */
  for(let k=0;k<Math.round(34*K);k++){const a=R2()*6.2832,r=r2(650,1300);cl.push([Math.cos(a)*r,r2(170,300),Math.sin(a)*r,r2(150,270)])}
  clouds(cl);flora(decorateIsles(tops));
  /* small pines and shrubs clinging to ledges, leaning out from the walls */
  {const leaf=a=>({mat:sway(new THREE.MeshLambertMaterial({vertexColors:true}),a,'leaf')});
    plant([{geo:pineGeo(false),...leaf(.15)}],LEDGE.map(l=>[l[0],l[1],l[2]]),{scale:()=>rr(.7,1.4),tilt:.9,maxDist:900,sink:.3});
    plant([{geo:bushGeo(7,false),...foliage(LEAF,.15)}],LEDGE.filter(()=>R()<.6).map(l=>[l[0],l[1]-rr(3,9),l[2]]),{scale:()=>rr(1,2.2),tilt:.6,maxDist:700,sink:.4})}}
