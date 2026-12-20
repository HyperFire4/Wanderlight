/* Highcrest: the floating castle island. This file builds what is always there (the hilltop island, its forest,
   waterfalls and a light outline of the castle) and streams in the full castle when you come near:
   castledetail.js is downloaded and built a little at a time from about LOAD metres, swapped in at SHOW metres,
   and cleared away again past UNLOAD metres. */
import * as THREE from 'three';
import {FOG,FOGD,GLNOISE,TIME,W,camera,scene} from './scene.js';
import {C,MOBILE,fbm,smooth,vn} from './util.js';
import {GB,rock,rootClump,ribbon,fallMesh,clouds,CHARC,SLATE,TAN,TAN2,MOSS,EARTH,EARTH2,GRASS,GRASS2,VINE,VINE2} from './skyworld.js';
import {LAMPS} from './skydecor.js';
import {castleTextures,triUV} from './castletex.js';
import {CHUNKS,LEAF,foliage,jit,merge,plant,sway} from './helpers.js';
import {oakGeo,pineGeo,cypressGeo,bushGeo} from './trees.js';
import {addBox,addCyl} from './solids.js';
import {CASTLE,BASTION,BASTION_TOWERS,BUILDINGS,GATE,GATEHOUSE,RAMP,WALL,LAKE,RUINS,bastionDist,bounds,placeCastle,addCastleSolids,rimLocal,topLocal,toWorld} from './castleplan.js';

const LOAD=360,SHOW=300,UNLOAD=470;
let seed=20261218;
const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rr=(a,b)=>a+R()*(b-a);
const K=MOBILE?.6:1;

/* ---------- colours ---------- */
const cA=new THREE.Color(),cB=new THREE.Color();
export const PAL={sand:C('#c9a26b'),sand2:C('#a9824f'),sandL:C('#dcbd8a'),bast:C('#b98a62'),bast2:C('#94704f'),trim:C('#dcc49c'),
  slate:C('#5b6678'),slate2:C('#465063'),wood:C('#6b4a30'),wood2:C('#4e3522'),iron:C('#3a3634'),glass:C('#2f3a52'),pave:C('#a89c88'),pave2:C('#8c826f'),moss:C('#6d8a48')};
/* painted stone: sandstone with courses, weathering low down and a little moss */
export function sandstone(base,dark,course=.62){return (x,y,z,nx,ny,nz,c)=>{const n=vn(x*.35+z*.21,y*.5)*.65+vn(x*1.3+z*1.1,y*1.7)*.35;
  c.copy(base).lerp(dark,n*.75);const f=((y%course)+course)%course;if(f<.07)c.multiplyScalar(.86);
  if(Math.abs(Math.sin((x+z)*2.9+Math.floor(y/course)*1.7))>.985)c.multiplyScalar(.9);
  c.lerp(cA.copy(dark).multiplyScalar(.7),smooth(2,-6,y)*.45);if(ny>.6)c.lerp(PAL.moss,.25*smooth(.5,.8,vn(x*.4,z*.4)));c.multiplyScalar(.95+.1*vn(x*3.1,y*3.3+z))}}
export function slate(x,y,z,nx,ny,nz,c){c.copy(PAL.slate).lerp(PAL.slate2,vn(x*.5+z*.4,y*.8));if(((y*2.6)%1+1)%1<.12)c.multiplyScalar(.85);c.lerp(PAL.moss,.08*vn(x,z))}
export const SAND=sandstone(PAL.sand,PAL.sand2),BAST=sandstone(PAL.bast,PAL.bast2,.8),TRIM=sandstone(PAL.trim,PAL.sand,.9);

/* stone that glows warm at night, brighter near its foot, like a floodlit castle */
export function floodMat(o={}){const m=new THREE.MeshLambertMaterial({vertexColors:true,...o});
  m.onBeforeCompile=sh=>{sh.uniforms.uNight=W.night;
    sh.vertexShader='varying float vLy;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLy=position.y;');
    sh.fragmentShader='uniform float uNight;varying float vLy;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.46)*uNight*(.12+.55*(1.-smoothstep(-6.,42.,vLy)));')};
  m.customProgramCacheKey=()=>'castleflood'+(o.map?'m':'')+(o.bumpMap?'b':'');return m}
export const MAT={};
export function mats(){if(MAT.stone)return MAT;const T=castleTextures();
  /* dressed stone with mortar joints, slate roofs, and plain smooth stone for trim, ledges and carving */
  MAT.stone=floodMat({map:T.stone,bumpMap:T.stoneBump,bumpScale:MOBILE?0:1.2});MAT.roof=floodMat({map:T.slate,bumpMap:T.slate,bumpScale:MOBILE?0:.8});MAT.trim=floodMat();
  MAT.pave=new THREE.MeshLambertMaterial({map:T.flags,bumpMap:T.flags,bumpScale:MOBILE?0:.6,color:'#e4dccd',polygonOffset:true,polygonOffsetFactor:-2});
  MAT.lit=new THREE.MeshLambertMaterial({vertexColors:true,emissive:new THREE.Color('#ffb15a'),emissiveIntensity:0});
  MAT.dark=new THREE.MeshLambertMaterial({vertexColors:true});
  MAT.lamp=new THREE.MeshBasicMaterial({color:'#ffd394'});
  return MAT}

/* geometry shortcuts in the castle's local frame */
export const Bx=(w,h,d,x,y,z,ry=0)=>{const g=new THREE.BoxGeometry(w,h,d);if(ry)g.rotateY(ry);g.translate(x,y,z);return g};
export const Cy=(r0,r1,h,x,y,z,seg=12,open=false)=>new THREE.CylinderGeometry(r1,r0,h,seg,1,open).translate(x,y+h/2,z);
export const Cone=(r,h,x,y,z,seg=8,rot=0)=>{const g=new THREE.ConeGeometry(r,h,seg);if(rot)g.rotateY(rot);return g.translate(x,y+h/2,z)};
/* a gable roof over [x0,x1]x[z0,z1] at height y, ridge along x (or z), with overhang */
export function gable(x0,x1,z0,z1,y,rise,alongX=true,ov=.6){const g=new THREE.BufferGeometry();
  let P;if(alongX){const a=x0-ov,b=x1+ov,c=z0-ov,d=z1+ov,m=(z0+z1)/2;P=[a,y,c, b,y,c, a,y+rise,m, b,y,c, b,y+rise,m, a,y+rise,m,  b,y,d, a,y,d, b,y+rise,m, a,y,d, a,y+rise,m, b,y+rise,m,  a,y,c, a,y+rise,m, a,y,d,  b,y,c, b,y,d, b,y+rise,m]}
  else{const a=z0-ov,b=z1+ov,c=x0-ov,d=x1+ov,m=(x0+x1)/2;P=[c,y,b, c,y,a, m,y+rise,b, c,y,a, m,y+rise,a, m,y+rise,b,  d,y,a, d,y,b, m,y+rise,a, d,y,b, m,y+rise,b, m,y+rise,a,  c,y,a, d,y,a, m,y+rise,a,  d,y,b, c,y,b, m,y+rise,b]}
  /* wound so the slopes face outwards (they used to face in, so up close a roof looked hollow) */
  for(let i=0;i<P.length;i+=9)for(let k=0;k<3;k++){const t=P[i+3+k];P[i+3+k]=P[i+6+k];P[i+6+k]=t}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return g}
/* the gable end walls (triangles of stone under the roof ends) */
export function gableEnds(x0,x1,z0,z1,y,rise,alongX=true){const g=new THREE.BufferGeometry();let P;
  if(alongX){const m=(z0+z1)/2;P=[x0,y,z0, x0,y,z1, x0,y+rise,m,  x1,y,z1, x1,y,z0, x1,y+rise,m]}else{const m=(x0+x1)/2;P=[x1,y,z0, x0,y,z0, m,y+rise,z0,  x0,y,z1, x1,y,z1, m,y+rise,z1]}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return g}


/* ---------- lanterns: an iron housing with corner bars, a pyramid cap and a ring, the glow inside ----------
   push parts as [geometry, colour] into S (iron) and G (glow). y is the bottom of the housing. */
const IRONC='#2e2a28';
export function lanternParts(S,G,x,y,z,s=1){const b=.17*s;
  S.push([Bx(.44*s,.07*s,.44*s,x,y+.035*s,z),IRONC],[Bx(.48*s,.07*s,.48*s,x,y+.6*s,z),IRONC],[Cone(.38*s,.34*s,x,y+.635*s,z,4,Math.PI/4),IRONC],
    [new THREE.TorusGeometry(.07*s,.02*s,4,8).translate(x,y+1.04*s,z),IRONC]);
  for(const [dx,dz] of [[-1,-1],[1,-1],[-1,1],[1,1]])S.push([Bx(.05*s,.53*s,.05*s,x+dx*b,y+.32*s,z+dz*b),IRONC]);
  G.push([Bx(.28*s,.5*s,.28*s,x,y+.32*s,z),'#ffd394'])}
/* a lamp post: a stone footing sunk into the ground, a tapered iron post with a collar and the lantern on top */
export function postLamp(S,G,x,y,z,s=1,foot='#8c8170'){S.push([Bx(.55*s,.9*s,.55*s,x,y-.3*s,z),foot],[Bx(.42*s,.12*s,.42*s,x,y+.21*s,z),foot],
    [Cy(.075*s,.05*s,2.3*s,x,y+.2*s,z,6),IRONC],[Cy(.11*s,.11*s,.12*s,x,y+.45*s,z,6),IRONC],[Cy(.09*s,.13*s,.14*s,x,y+2.45*s,z,6),IRONC]);
  lanternParts(S,G,x,y+2.57*s,z,s)}

/* ---------- the far outline: blocks, towers and spires, a few thousand triangles ---------- */
function proxyParts(){const P=[];const n=BASTION.length;
  for(let i=0;i<n;i++){const [x0,z0]=BASTION[i],[x1,z1]=BASTION[(i+1)%n],L=Math.hypot(x1-x0,z1-z0),yaw=-Math.atan2(z1-z0,x1-x0),nx=(z1-z0)/L,nz=-(x1-x0)/L,o=WALL.thick/2-.35,h=WALL.parapet-WALL.down;
    if(x0===GATE.x&&x1===GATE.x){for(const s of[-1,1])P.push([Bx(WALL.thick,h,12-GATE.w/2,GATE.x+nx*o,WALL.down+h/2,s*(12+GATE.w/2)/2),BAST]);continue}
    P.push([Bx(L+1,h,WALL.thick,(x0+x1)/2+nx*o,WALL.down+h/2,(z0+z1)/2+nz*o,yaw),BAST])}
  for(const [x,z,r] of BASTION_TOWERS){P.push([Cy(r,r,4.2-WALL.down,x,WALL.down,z,10),BAST]);if(x===50||x===-40)P.push([Cone(r*.75,x===50?9:12,x,6.1,z,10),slate])}
  for(const g of GATEHOUSE)P.push([Bx(g.s,g.h-WALL.down,g.s,g.x,(g.h+WALL.down)/2,g.z),BAST],[Cone(g.s*.75,g.roof,g.x,g.h,g.z,4,Math.PI/4),slate]);
  P.push([Bx(3.2,11-GATE.h,GATE.w+1.6,GATE.x,(11+GATE.h)/2,0),BAST]);for(const sg of[-1,1])P.push([Bx(5.2,11-WALL.down,.8,GATE.x-1,(11+WALL.down)/2,sg*(GATE.w/2+.38)),BAST]);
  for(const b of BUILDINGS){const bb=bounds(b),cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,w=bb.x1-bb.x0,d=bb.z1-bb.z0;
    const band=(x,y,z,nx,ny,nz,c)=>c.copy(PAL.sand).lerp(PAL.glass,.45);
    if(b.kind==='hall'){P.push([Bx(w,b.h,d,cx,b.h/2,cz),SAND],[gable(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof,true,.4),slate],[gableEnds(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof),SAND]);
      if(b.apse)P.push([Cy(d*.5,d*.5,b.h,bb.x1,0,cz,8),SAND],[Cone(d*.55,b.roof*.8,bb.x1,b.h,cz,8),slate]);
      if(b.fleche)P.push([Cone(1.2,16,cx-2,b.h+b.roof+1,cz,6),slate]);
      if(b.turrets)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]])P.push([Cy(1.3,1.3,5,x,b.h-3,z,6),SAND],[Cone(1.6,5,x,b.h+2,z,6),slate])}
    else if(b.kind==='tower'){P.push([Bx(w,b.h,d,cx,b.h/2,cz),SAND],[Bx(w+.8,2.3,d+.8,cx,b.h+1.15,cz),SAND],[Cone(Math.min(w,d)*.575,b.roof,cx,b.h+.9,cz,4,Math.PI/4),slate]);
      if(b.bartizans)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]])P.push([Cone(1.3,4.5,x,b.h,z,6),slate])}
    else{const seg=b.kind==='oct'?8:10;P.push([Cy(b.r+.3,b.r+.3,b.h+2,b.x,0,b.z,seg),SAND],[Cone(b.r*1.02,b.roof,b.x,b.h+2.2,b.z,seg,b.kind==='oct'?Math.PI/8:0),slate])}}
  return P}

/* ---------- the island: a wooded hilltop with the castle plateau, its rocky underside and hanging roots ---------- */
function islandGeo(){const b=new GB(),bv=new GB(),A=MOBILE?96:144,Nr=MOBILE?26:42,Y=0,col=new THREE.Color();
  const topCol=(x,z,h,c)=>{const d=bastionDist(x,z);
    if(d<2){c.copy(PAL.pave).lerp(PAL.pave2,vn(x*.6,z*.6)*.7);if(Math.abs(Math.sin(x*1.7)*Math.sin(z*1.7))>.92)c.multiplyScalar(.9);c.lerp(GRASS,.35*smooth(.55,.75,vn(x*.12+4,z*.12)));return c}
    const onRamp=x<RAMP.x0+1&&x>RAMP.x1-1&&Math.abs(z)<RAMP.w/2+.4;if(onRamp)return c.copy(PAL.pave).lerp(PAL.pave2,vn(x*.8,z*.8));
    {const pd=pathDist(x,z);if(pd<2.4)return c.copy(EARTH).lerp(PAL.pave2,.35+.3*vn(x*.7,z*.7)).lerp(GRASS,smooth(1.2,2.4,pd))}
    const dl=Math.hypot(x-LAKE.x,z-LAKE.z)/LAKE.r;if(dl<1.35)return dl<1?c.copy(PAL.pave2).lerp(EARTH2,.6):c.copy(PAL.sandL).lerp(EARTH,.35+.3*vn(x*.4,z*.4));
    c.copy(GRASS).lerp(GRASS2,vn(x*.05,z*.05)).lerp(MOSS,smooth(.45,.7,vn(x*.09+2,z*.09))*.55);
    if(h<-20)c.lerp(GRASS2,.25*smooth(.4,.7,vn(x*.03+9,z*.03)));
    if(x<RAMP.x1+6)c.lerp(GRASS2,.35);if(Math.abs(z)<RAMP.w/2+1.6&&x<RAMP.x0&&x>RAMP.x1-2)c.lerp(EARTH,.45);
    return c.lerp(EARTH,smooth(.6,.95,Math.hypot(x,z)/rimLocal(Math.atan2(z,x)))*.35)};
  const rings=[];
  for(let k=Nr;k>=1;k--){const u=Math.pow(k/Nr,.85),ring=[];for(let a=0;a<A;a++){const th=a/A*6.2832,r=rimLocal(th)*u,x=Math.cos(th)*r,z=Math.sin(th)*r,h=topLocal(x,z);ring.push(b.v(x,Y+h,z,topCol(x,z,h,col)))}rings.push(ring)}
  for(let k=0;k<rings.length-1;k++){const o=rings[k],n=rings[k+1];for(let a=0;a<A;a++){const c=(a+1)%A;b.i.push(o[a],n[a],o[c],o[c],n[a],n[c])}}
  b.fan(b.v(0,Y,0,topCol(0,0,0,col)),rings[rings.length-1],false);
  /* underside */
  const Nd=MOBILE?10:15,depth=CASTLE.depth,sd=7.7,under=[rings[0]];
  /* a rounded lip of earth and roots just under the grass, so the edge doesn't read as a flat wall */
  {const ring=[];for(let a=0;a<A;a++){const th=a/A*6.2832,rim=rimLocal(th),top=topLocal(Math.cos(th)*rim*.99,Math.sin(th)*rim*.99);col.copy(EARTH).lerp(GRASS,.35).multiplyScalar(.9+.2*vn(th*9,1));
    ring.push(b.v(Math.cos(th)*rim*1.02,top-2.6,Math.sin(th)*rim*1.02,col))}under.push(ring)}
  for(let j=1;j<=Nd;j++){const f=1-j/(Nd+1),ring=[];
    for(let a=0;a<A;a++){const th=a/A*6.2832,rim=rimLocal(th),r=rim*f*(j===1?1.05:1)*(1+.12*(vn(th*4+sd,j*.7)-.5));
      const lump=vn(Math.cos(th)*2.4+sd,j*.9+Math.sin(th)*2.4)*.55+vn(Math.cos(th)*5.5,j*2.1+sd+Math.sin(th)*5.5)*.35,k=j>1?.78+.42*lump:1;
      const top=topLocal(Math.cos(th)*rim*.99,Math.sin(th)*rim*.99),y=top-1.5-depth*Math.pow(1-f,.65)+(j>1?(vn(th*3+sd,j)-.5)*depth*.1:0);
      col.copy(CHARC).lerp(SLATE,lump).lerp(EARTH2,.15);if(j<=2){col.lerp(EARTH,j===1?.45:.25);if(vn(th*38+sd,j)>.62)col.lerp(MOSS,.45)}else if(vn(th*7,y*.3+sd)>.72)col.lerp(MOSS,.35);
      col.multiplyScalar(.85+.3*lump);ring.push(b.v(Math.cos(th)*r*k,y,Math.sin(th)*r*k,col))}under.push(ring)}
  b.rings(under.slice().reverse(),false);b.fan(b.v(0,-30-depth*1.02,0,EARTH2),under[under.length-1],true);
  /* boulders, loose rocks, roots and vines */
  for(let k=0;k<Math.round(80*K);k++){const th=R()*6.2832,f=rr(.15,.92),r=rimLocal(th)*f*.9,y=-30-depth*Math.pow(1-f,.65);rock(b,Math.cos(th)*r,y,Math.sin(th)*r,rr(9,22)*(1-f*.4),1)}
  for(let k=0;k<Math.round(90*K);k++){const th=R()*6.2832,dr=Math.pow(R(),.7),rad=150*(.2+dr*1.1),yy=-depth*rr(.3,1.3)-dr*30;rock(b,Math.cos(th)*rad,yy,Math.sin(th)*rad,Math.max(.5,7*Math.pow(R(),1.8)+.4),R()<.5?0:1)}
  for(let k=0;k<Math.round(60*K);k++){const th=R()*6.2832,r=rimLocal(th)*rr(.55,.97),x=Math.cos(th)*r,z=Math.sin(th)*r,h=topLocal(x,z);if(bastionDist(x,z)<8)continue;rock(b,x,h-.4,z,rr(.8,2.4),1)}
  for(let k=0;k<Math.round(110*K);k++){const th=R()*6.2832,f=rr(.2,.95),r=rimLocal(th)*f,x=Math.cos(th)*r,z=Math.sin(th)*r,y=-30-depth*Math.pow(1-f,.65)+6;
    if(R()<.72)rootClump(bv,x,y,z,Math.cos(th),Math.sin(th),rr(6,40));else ribbon(bv,x,y,z,Math.cos(th),Math.sin(th),rr(6,36),rr(.5,1.3),VINE,VINE2)}
  for(let k=0;k<Math.round(55*K);k++){const th=R()*6.2832,r=rimLocal(th),x=Math.cos(th)*r,z=Math.sin(th)*r;ribbon(bv,x,topLocal(x,z)-.3,z,Math.cos(th),Math.sin(th),rr(8,40),rr(.8,1.6),VINE,VINE2)}
  return [b.geo(),bv.geo()]}

/* a stream that runs from a culvert under the bastion to the island's edge, where it falls */
function streamMesh(paths){const pos=[],uv=[],idx=[];
  for(const p of paths){const n=p.length,b0=pos.length/3;
    for(let i=0;i<n;i++){const [x,y,z]=p[i],[x2,,z2]=p[Math.min(n-1,i+1)],[x1,,z1]=p[Math.max(0,i-1)],dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz)||1,w=1.1+i/n*.6;
      for(const e of[-1,1]){pos.push(x-dz/L*w*e,y,z+dx/L*w*e);uv.push((e+1)/2,i/(n-1))}}
    for(let i=0;i<n-1;i++){const a=b0+i*2;idx.push(a,a+2,a+1,a+1,a+2,a+3)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
  return new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    uniforms:{uTime:TIME,uDen:FOGD,uFog:{value:FOG},uNight:W.night},
    vertexShader:`varying vec2 vUv;varying vec3 vWP;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`uniform float uTime,uDen,uNight;uniform vec3 uFog;varying vec2 vUv;varying vec3 vWP;${GLNOISE}
      void main(){float s=nz(vec2(vUv.x*5.,vUv.y*40.-uTime*3.))*.6+nz(vec2(vUv.x*13.,vUv.y*90.-uTime*5.))*.4;float edge=smoothstep(0.,.25,vUv.x)*smoothstep(1.,.75,vUv.x);
       vec3 c=mix(vec3(.36,.62,.7),vec3(.92,.97,1.),smoothstep(.55,.85,s))*mix(1.,.25,uNight);float d=length(cameraPosition-vWP),f=1.-exp(-pow(uDen*d,2.));
       gl_FragColor=vec4(mix(c,uFog,f),edge*(.55+.35*s));}`}))}

let proxy=null,detail=null,loading=false,builder=null,fno=0;
export function buildCastle(){placeCastle();addCastleSolids();const M=mats(),Y=CASTLE.y;
  const root=new THREE.Group();root.position.set(CASTLE.x,Y,CASTLE.z);root.rotation.y=-CASTLE.yaw;scene.add(root);
  const [ig,vg]=islandGeo();const rockMat=new THREE.MeshLambertMaterial({vertexColors:true}),vineMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const im=new THREE.Mesh(ig,rockMat);im.castShadow=im.receiveShadow=true;root.add(im);root.add(new THREE.Mesh(vg,vineMat));
  {const pp=proxyParts();proxy=new THREE.Group();for(const [parts,mat,sz] of [[pp.filter(p=>p[1]!==slate),M.stone,4],[pp.filter(p=>p[1]===slate),M.roof,3]]){const m=new THREE.Mesh(triUV(merge(parts),sz),mat);m.castShadow=m.receiveShadow=true;proxy.add(m)}}
  root.add(proxy);CASTLE.root=root;
  /* streams: one leaves the bastion and falls off the edge; the other runs down into the lake, and the lake spills over the edge */
  const thL=Math.atan2(LAKE.z,LAKE.x),dL=Math.hypot(LAKE.x,LAKE.z),stream=[];
  const edge0=th=>{const c=Math.cos(th),s=Math.sin(th);let r=0;while(bastionDist(c*r,s*r)<0)r+=.5;return r+2.4};
  const run=(th,r0,r1,n)=>{const c=Math.cos(th),s=Math.sin(th),pts=[];for(let i=0;i<=n;i++){const r=r0+(r1-r0)*i/n,w=Math.sin(i*.7+th*3)*1.6*(i>0&&i<n?1:0);pts.push([c*r-s*w,s*r+c*w])}return pts};
  stream.push({pts:run(.55,edge0(.55),rimLocal(.55)*.985,40),fall:true,th:.55});
  stream.push({pts:run(thL,edge0(thL),dL-LAKE.r*.92,26),fall:false,th:thL});
  stream.push({pts:run(thL,dL+LAKE.r*.92,rimLocal(thL)*.985,14),fall:true,th:thL});
  const nearStream=(x,z)=>stream.some(st=>st.pts.some(([px,pz])=>Math.hypot(px-x,pz-z)<4.5));
  /* the forest: clumps of broadleaves and pines on the hill and lowland, clearings for the meadow, lake and ruins */
  const n=Math.round(250*K),CH=3,cell=(x,z)=>Math.min(CH-1,Math.max(0,Math.floor((x+178)/356*CH)))*CH+Math.min(CH-1,Math.max(0,Math.floor((z+145)/290*CH)));
  const P=[...Array(CH*CH)].map(()=>[[],[],[],[]]);
  for(let i=0,t=0;i<n&&t<n*8;t++){const th=R()*6.2832,u=Math.sqrt(R()),rim=rimLocal(th),x=Math.cos(th)*rim*u,z=Math.sin(th)*rim*u,d=bastionDist(x,z);
    if(d<5||u>.95)continue;if(x<RAMP.x0+2&&x>RAMP.x1-4&&Math.abs(z)<RAMP.w/2+4)continue;if(x<RAMP.x1+6&&R()<.9)continue;
    if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r*1.45)continue;if(RUINS.some(r=>Math.hypot(x-r.x,z-r.z)<(r.r||5)+7))continue;if(EXTRA.some(([ex,ez,er])=>Math.hypot(x-ex,z-ez)<er))continue;if(pathDist(x,z)<4)continue;if(nearStream(x,z))continue;
    if(fbm(x*.025,z*.025+7,3)<.5&&R()>.12)continue;
    const [wx,wz]=toWorld(x,z),p=[wx,Y+topLocal(x,z),wz],k=R();P[cell(x,z)][k<.5?0:k<.78?1:k<.88?2:3].push(p);i++}
  for(const [x,z] of [[-38,-18],[-39,18],[-28,-21]]){const [wx,wz]=toWorld(x,z);P[cell(x,z)][0].push([wx,Y,wz])}
  const leaf=a=>({mat:sway(new THREE.MeshLambertMaterial({vertexColors:true}),a,'leaf')});
  const autumn=()=>{const k=R();return k<.72?jit('#ffffff',.18):k<.86?jit('#e9c26a',.2):jit('#d98a52',.2)};
  /* near trees are the full models; from further away a light stand-in with the same spot, size and colour
     takes over, patch by patch, so the forest costs little until you are among it */
  const kinds=[{geo:oakGeo(4),...foliage(LEAF,.2)},{geo:pineGeo(true),...leaf(.18)},{geo:cypressGeo(5),...leaf(.15)},{geo:bushGeo(2,false),...foliage(LEAF,.15)}];
  const sc=[()=>rr(1.2,1.75),()=>rr(1.2,1.9),()=>rr(1.1,1.7),()=>rr(1.2,2.4)],co=[autumn,()=>jit('#ffffff',.12),()=>jit('#ffffff',.12),()=>jit('#ffffff',.12)];
  const farGeo=[merge([[Cy(.32,.22,4.6,0,-.4,0,5),'#5b4636'],[new THREE.IcosahedronGeometry(3.1,0).scale(1,.82,1).translate(0,6.4,0),'#63923f']]),
    merge([[Cy(.3,.2,3,0,-.4,0,5),'#4a3a33'],[Cone(3,11.2,0,1.6,0,7),'#3e6e48']]),merge([[Cone(1.15,8.8,0,.2,0,6),'#456f3d']])];
  const farMat=new THREE.MeshLambertMaterial({vertexColors:true}),M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),SC=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
  PATCH.length=0;
  /* one instanced mesh per stand-in kind for the whole island (3 draw calls); a patch that switches to the full
     trees hides its stand-ins by shrinking them to nothing */
  const tot=[0,0,0];P.forEach(g4=>{for(let g=0;g<3;g++)tot[g]+=g4[g].length});
  const FARM=tot.map((n,g)=>{if(!n)return null;const m=new THREE.InstancedMesh(farGeo[g],farMat,n);m.castShadow=true;m.receiveShadow=true;scene.add(m);m.userData.k=0;return m});
  P.forEach((g4,ci)=>{const all=g4.flat();if(!all.length)return;const patch={x:all.reduce((a,p)=>a+p[0],0)/all.length,z:all.reduce((a,p)=>a+p[2],0)/all.length,near:[],far:[],on:false};
    g4.forEach((pts,g)=>{if(!pts.length)return;const S=pts.map(()=>[sc[g](),co[g](),R()*6.2832]);let i=0;const from=CHUNKS.length;
      /* plant asks for the scale, then the turn, then the colour of each tree */
      plant([kinds[g]],pts,{scale:()=>S[i][0],yaw:()=>S[i][2],color:()=>S[i++][1],maxDist:1e9,sink:g===2||g===3?.3:.4,tilt:.05,collide:'trunk'});
      for(const c of CHUNKS.slice(from)){c.m.visible=false;patch.near.push(c.m)}
      if(g<3){const m=FARM[g],i0=m.userData.k;pts.forEach((p,k)=>{Q.setFromAxisAngle(UP,S[k][2]);M4.compose(V.set(p[0],p[1]-.4,p[2]),Q,SC.set(S[k][0],S[k][0],S[k][0]));m.setMatrixAt(i0+k,M4);m.setColorAt(i0+k,S[k][1])});
        m.userData.k+=pts.length;const saved=new Float32Array(m.instanceMatrix.array.subarray(i0*16,(i0+pts.length)*16));patch.far.push({m,i0,n:pts.length,saved})}});
    PATCH.push(patch)});
  /* the lake, its streams and waterfalls */
  const lake=new THREE.Mesh(new THREE.CircleGeometry(LAKE.r*1.04,MOBILE?28:48).rotateX(-Math.PI/2).translate(LAKE.x,LAKE.y,LAKE.z),lakeMat());lake.renderOrder=1;root.add(lake);
  const falls=[],paths=[],cl=[];
  for(const st of stream){const path=st.pts.map(([x,z])=>{const [wx,wz]=toWorld(x,z);return [wx-CASTLE.x,Y+Math.max(topLocal(x,z),Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r*1.1?LAKE.y:-99)+.18,wz-CASTLE.z]});paths.push(path);
    if(!st.fall)continue;const [ex,ey,ez]=path[path.length-1],fx=ex+CASTLE.x,fz=ez+CASTLE.z,[ox,oz]=toWorld(Math.cos(st.th),Math.sin(st.th)),nx=ox-CASTLE.x,nz=oz-CASTLE.z;
    falls.push({x:fx,y:ey-.2,z:fz,nx,nz,L:rr(150,200),w:3.8});cl.push([fx+nx*16,ey-80,fz+nz*16,rr(60,90)],[fx+nx*12,ey-140,fz+nz*12,rr(80,110)]);FALLS_AT.push([fx+nx*8,ey-30,fz+nz*8])}
  fallMesh(falls);const sm=streamMesh(paths);sm.position.set(CASTLE.x,0,CASTLE.z);sm.renderOrder=2;scene.add(sm);
  for(let k=0;k<7;k++)cl.push([CASTLE.x+rr(-150,150),Y-rr(70,150),CASTLE.z+rr(-150,150),rr(100,160)]);
  clouds(cl);
  /* old ruins in the lowland */
  if(RUINS.length){const rm=new THREE.Mesh(merge(ruinParts()),rockMat);rm.castShadow=rm.receiveShadow=true;root.add(rm)}
  /* the hamlet, windmill, lakeside pavilion, bridge, lanterns along the paths, flowers and boulders */
  const ex=extras(),em=new THREE.Mesh(merge(ex.parts),rockMat);em.castShadow=em.receiveShadow=true;root.add(em);
  if(ex.lit.length){const lm=new THREE.Mesh(merge(ex.lit),M.lit);root.add(lm)}
  EX.lamps=new THREE.Mesh(merge(ex.lamps),M.lamp);root.add(EX.lamps);
  EX.sails=new THREE.Mesh(merge(ex.sails),rockMat);EX.sails.position.copy(ex.hub);EX.sails.castShadow=true;root.add(EX.sails);
  EX.flowers=ex.flowers;root.add(ex.flowers)}
const EX={};
const NEAR_TREES=190,PATCH=[];export const FALLS_AT=[];

/* still water with a soft sky sheen and slow ripples */
function lakeMat(){return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{uTime:TIME,uDen:FOGD,uFog:{value:FOG},uNight:W.night,uSky:W.skyRef},
  vertexShader:`varying vec3 vWP;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform float uTime,uDen,uNight;uniform vec3 uFog,uSky;varying vec3 vWP;${GLNOISE}
    void main(){vec3 V=normalize(cameraPosition-vWP);float fr=pow(1.-max(V.y,0.),3.);float r=nz(vWP.xz*.5+uTime*.2)*nz(vWP.xz*.9-uTime*.15);
     vec3 c=mix(vec3(.13,.32,.36),uSky*1.05,.35+.55*fr)+vec3(.5,.6,.6)*pow(r,3.)*.6;c*=mix(1.,.3,uNight);float d=length(cameraPosition-vWP),f=1.-exp(-pow(uDen*d,2.));
     gl_FragColor=vec4(mix(c,uFog,f),.88);}`})}

/* ---------- the lowland's life: where things stand, and the paths between them (local coordinates) ---------- */
const HAMLET=[[-78,-62,.4],[-66,-74,1.1],[-86,-80,.9],[-56,-60,-.3],[-74,-92,1.6]],MILL=[100,-40],GAZEBO=[47,-73],WELL=[-70,-74];
const PATHS=[[[-92,0],[-86,-28],[-76,-50],[-70,-66],[-44,-78],[-12,-84],[14,-80]],[[-92,0],[-86,30],[-74,62]],[[-70,-66],[-30,-52],[20,-56],[60,-52],[96,-40]]];
const EXTRA=[...HAMLET.map(h=>[h[0],h[1],9]),[MILL[0],MILL[1],10],[GAZEBO[0],GAZEBO[1],7],[WELL[0],WELL[1],4]];
function pathDist(x,z){let d=1e9;for(const p of PATHS)for(let i=0;i<p.length-1;i++){const [ax,az]=p[i],[bx,bz]=p[i+1],ex=bx-ax,ez=bz-az,t=Math.max(0,Math.min(1,((x-ax)*ex+(z-az)*ez)/(ex*ex+ez*ez)));d=Math.min(d,Math.hypot(x-ax-ex*t,z-az-ez*t))}return d}
function extras(){const P=[],L=[],LIT=[],S=[],Y=CASTLE.y,PLAST=sandstone(C('#e8e0cf'),C('#cfc4ad'),9),TIMB='#4a3526',THATCH=(x,y,z,nx,ny,nz,c)=>c.set('#8a6a3e').lerp(cA.set('#6e5330'),vn(x*2,y*3+z)),OLD=sandstone(C('#a89a83'),C('#7a7060'),.7);
  /* yaw here follows three.js rotateY, which turns the opposite way to the solids' yaw */
  const box=(lx,lz,y0,y1,hx,hz,yaw=0)=>{const [x,z]=toWorld(lx,lz);addBox(x,z,Y+y0,Y+y1,hx,hz,CASTLE.yaw-yaw)},cyl=(lx,lz,y0,y1,r)=>{const [x,z]=toWorld(lx,lz);addCyl(x,z,Y+y0,Y+y1,r)};
  const rot=(g,yaw,x,y,z)=>g.rotateY(yaw).translate(x,y,z);
  /* cottages: whitewashed walls with dark timber framing, steep thatched roofs, a chimney, lit windows at night */
  for(const [x,z,yaw] of HAMLET){const y=topLocal(x,z)-.2,w=6.5,d=4.8,h=3.6;P.push([rot(new THREE.BoxGeometry(w+.6,2.5,d+.6),yaw,x,y-.9,z),OLD],[rot(new THREE.BoxGeometry(w,h,d),yaw,x,y+h/2,z),PLAST]);
    for(const k of[-1,1]){P.push([rot(new THREE.BoxGeometry(.22,h,.22),yaw,x+(Math.cos(yaw)*k*w/2),y+h/2,z-Math.sin(yaw)*k*w/2),TIMB])}
    for(const sd of[-1,1]){P.push([rot(new THREE.BoxGeometry(w+.1,.2,.12),yaw,x-Math.sin(yaw)*sd*d/2,y+h-.1,z-Math.cos(yaw)*sd*d/2),TIMB],[rot(new THREE.BoxGeometry(w+.1,.18,.12),yaw,x-Math.sin(yaw)*sd*d/2,y+1.5,z-Math.cos(yaw)*sd*d/2),TIMB]);
      for(let i=-2;i<=2;i++){const ox=i*1.4;P.push([rot(new THREE.BoxGeometry(.16,h,.12),yaw,x+Math.cos(yaw)*ox-Math.sin(yaw)*sd*d/2,y+h/2,z-Math.sin(yaw)*ox-Math.cos(yaw)*sd*d/2),TIMB]);
        if(i!==0&&Math.abs(i)<3)LIT.push([rot(new THREE.BoxGeometry(.7,.8,.06),yaw,x+Math.cos(yaw)*(ox+.7)-Math.sin(yaw)*sd*(d/2+.05),y+2.4,z-Math.sin(yaw)*(ox+.7)-Math.cos(yaw)*sd*(d/2+.05)),'#3a4660'])}}
    P.push([rot(new THREE.BoxGeometry(1.1,2.1,.1),yaw,x-Math.sin(yaw)*(d/2+.05),y+1.05,z-Math.cos(yaw)*(d/2+.05)),TIMB]);
    const rf=gable(-w/2,w/2,-d/2,d/2,h,3.2,true,.55);rf.rotateY(yaw).translate(x,y,z);P.push([rf,THATCH]);const ge=gableEnds(-w/2,w/2,-d/2,d/2,h,3.2,true);ge.rotateY(yaw).translate(x,y,z);P.push([ge,PLAST]);
    P.push([rot(new THREE.BoxGeometry(.8,2.6,.8),yaw,x+Math.cos(yaw)*2,y+h+1.6,z-Math.sin(yaw)*2),OLD]);box(x,z,-1,h+1.5,w/2+.1,d/2+.1,yaw);
    /* a little fenced garden in front */
    for(let i=0;i<7;i++){const ox=-4.5+i*1.5;const fx=x+Math.cos(yaw)*ox-Math.sin(yaw)*(d/2+4),fz=z-Math.sin(yaw)*ox-Math.cos(yaw)*(d/2+4),fy=topLocal(fx,fz);P.push([rot(new THREE.BoxGeometry(.12,.95,.12),yaw,fx,fy+.4,fz),TIMB]);if(i<6)P.push([rot(new THREE.BoxGeometry(1.5,.08,.06),yaw,fx+Math.cos(yaw)*.75,fy+.7,fz-Math.sin(yaw)*.75),TIMB])}}
  /* the village well */
  {const [x,z]=WELL,y=topLocal(x,z);P.push([Cy(1,1,.9,x,y-.2,z,14,true),OLD],[Cy(.75,.75,.95,x,y-.2,z,14,true),OLD],[new THREE.CircleGeometry(.75,14).rotateX(-Math.PI/2).translate(x,y+.35,z),'#203038']);
    for(const s2 of[-1,1])P.push([Bx(.14,2.2,.14,x+s2*.95,y+1,z),TIMB]);P.push([Bx(2.2,.12,.12,x,y+2.05,z),TIMB],[gable(-1.3,1.3,-.9,.9,y+2.1,1,true,.1).translate(x,0,z),THATCH]);cyl(x,z,-1,.75,1.05)}
  /* a windmill on its knoll; its sails turn */
  {const [x,z]=MILL,y=topLocal(x,z)-.3;P.push([Cy(3.4,2.4,10,x,y,z,14),PLAST],[Cy(3.6,3.6,.6,x,y,z,14),OLD],[Cone(2.9,3.6,x,y+10,z,14),THATCH],[Bx(1.1,2,.2,x,y+1,z+3.1),TIMB]);
    for(let k=0;k<3;k++){const a=k/3*6.28+.4;LIT.push([Bx(.6,.8,.1,x+Math.sin(a)*2.95,y+4+k*2,z+Math.cos(a)*2.95,a),'#3a4660'])}
    const hub=new THREE.Vector3(x+3.1,y+9,z);for(let k=0;k<4;k++){const g=new THREE.Group();const a=k/4*6.2832;
      const arm=new THREE.BoxGeometry(.25,7.5,.25).translate(0,3.9,0),sail=new THREE.BoxGeometry(.06,6,1.5).translate(0,4.4,.85);for(const q of [arm,sail]){q.rotateX(a);S.push([q,q===sail?'#e8dcc4':TIMB])}}
    S.push([new THREE.SphereGeometry(.45,8,6),TIMB]);cyl(x,z,-1,10,3.4);extras.hub=hub}
  /* a pavilion on the lake shore: eight columns and a dome */
  {const [x,z]=GAZEBO,y=topLocal(x,z)-.1,r=3.2;P.push([Cy(r+.5,r+.5,.5,x,y-.2,z,16),OLD]);for(let k=0;k<8;k++){const a=k/8*6.2832,cx2=x+Math.cos(a)*r,cz2=z+Math.sin(a)*r;P.push([Cy(.18,.18,3,cx2,y+.3,cz2,8),PLAST]);cyl(cx2,cz2,0,3,.25)}
    P.push([Cy(r+.4,r+.4,.4,x,y+3.3,z,16),PLAST],[new THREE.SphereGeometry(r+.3,16,8,0,6.2832,0,Math.PI/2).scale(1,.7,1).translate(x,y+3.7,z),'#7f9aa0'],[Cy(.12,.05,1.2,x,y+5.9,z,6),'#d8b25a'])}
  /* a stone bridge where the north-east stream crosses the path */
  {const a=.55,r=100,x=Math.cos(a)*r,z=Math.sin(a)*r,y=topLocal(x,z),yaw=-a;P.push([rot(new THREE.BoxGeometry(3.4,.5,8),yaw,x,y+.9,z),OLD]);
    for(const s2 of[-1,1]){P.push([rot(new THREE.BoxGeometry(.4,.8,8),yaw,x+Math.cos(yaw)*s2*1.5,y+1.5,z-Math.sin(yaw)*s2*1.5),OLD]);box(x+Math.cos(yaw)*s2*1.5,z-Math.sin(yaw)*s2*1.5,y,y+1.9,.2,4,yaw)}
    box(x,z,y-1,y+1.15,1.7,4,yaw)}
  /* lanterns along the paths */
  for(const p of PATHS)for(let i=0;i<p.length-1;i++){const [ax,az]=p[i],[bx,bz]=p[i+1],l=Math.hypot(bx-ax,bz-az);for(let t=6;t<l;t+=16){const x=ax+(bx-ax)*t/l+(bz-az)/l*2,z=az+(bz-az)*t/l-(bx-ax)/l*2,y=topLocal(x,z);
      const yl=Math.min(y,topLocal(x+.4,z),topLocal(x-.4,z),topLocal(x,z+.4),topLocal(x,z-.4));postLamp(P,L,x,yl,z,1,OLD)}}
  /* boulders scattered over the lowland */
  {const b=new GB();for(let k=0;k<Math.round(40*K);k++){const th=R()*6.2832,u=Math.sqrt(rr(.25,.85)),x=Math.cos(th)*rimLocal(th)*u,z=Math.sin(th)*rimLocal(th)*u;if(bastionDist(x,z)<40||pathDist(x,z)<4||EXTRA.some(([ex,ez,er])=>Math.hypot(x-ex,z-ez)<er))continue;rock(b,x,topLocal(x,z)-.3,z,rr(.6,2.2),R()<.4?1:0)}P.push([b.geo(),'attr'])}
  /* flowers in drifts over the meadows: poppies, buttercups, cornflowers and daisies */
  const fg=merge([[Cy(.02,.02,.55,0,0,0,3),'#4f7a2e'],[new THREE.IcosahedronGeometry(.11,0).scale(1,.6,1).translate(0,.58,0),'#ffffff']]),n=Math.round((MOBILE?900:2200)),fm=new THREE.InstancedMesh(fg,new THREE.MeshLambertMaterial({vertexColors:true}),n);
  const FC=['#d6453a','#f2c94c','#5b7fd6','#f4f1e8','#c46bd1'].map(c=>new THREE.Color(c)),M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),SC=new THREE.Vector3();let k=0;
  for(let t=0;t<n*6&&k<n;t++){const th=R()*6.2832,u=Math.sqrt(R())*.93,x=Math.cos(th)*rimLocal(th)*u,z=Math.sin(th)*rimLocal(th)*u;if(bastionDist(x,z)<6||fbm(x*.05+20,z*.05,2)<.52)continue;if(Math.hypot(x-LAKE.x,z-LAKE.z)<LAKE.r*1.1)continue;
    const s2=rr(.7,1.4);Q.setFromAxisAngle(V.set(0,1,0),R()*6);M4.compose(V.set(x,topLocal(x,z)-.05,z),Q,SC.set(s2,s2,s2));fm.setMatrixAt(k,M4);fm.setColorAt(k,FC[(fbm(x*.08,z*.08+3,2)*9|0)%5]);k++}
  fm.count=k;fm.visible=false;
  return {parts:P,lamps:L,lit:LIT,sails:S,hub:extras.hub,flowers:fm}}

/* a ruined round tower, a circle of standing stones, a lone broken arch and a length of old wall */
function ruinParts(){const P=[],OLD=sandstone(C('#a89a83'),C('#7a7060'),.7);
  for(const r of RUINS){const y=topLocal(r.x,r.z);
    if(r.k==='tower'){const n=MOBILE?10:16;for(let i=0;i<n;i++){const a=i/n*6.2832,h=4+6*Math.abs(Math.sin(i*1.9))*(i%5===0?.3:1);P.push([Bx(2.2,h,1.2,r.x+Math.cos(a)*r.r,y-1+h/2,r.z+Math.sin(a)*r.r,-a+Math.PI/2),OLD])}
      for(let i=0;i<7;i++)P.push([Bx(rr(.8,1.6),rr(.5,1),rr(.8,1.4),r.x+rr(-r.r,r.r)*1.4,y+.2,r.z+rr(-r.r,r.r)*1.4,R()*3),OLD])}
    else if(r.k==='stones'){for(let i=0;i<9;i++){const a=i/9*6.2832,h=rr(2.6,4);if(i===4){P.push([Bx(1.1,.9,3,r.x+Math.cos(a)*r.r,y+.3,r.z+Math.sin(a)*r.r,a),OLD]);continue}
        P.push([Bx(1.3,h,.9,r.x+Math.cos(a)*r.r,y-.4+h/2,r.z+Math.sin(a)*r.r,-a+Math.PI/2),OLD])}
      for(let i=0;i<3;i+=2){const a=(i+.5)/9*6.2832;P.push([Bx(1.2,.7,4.2,r.x+Math.cos(a)*r.r,y+3.8,r.z+Math.sin(a)*r.r,-a),OLD])}}
    else if(r.k==='arch'){const c=Math.cos(r.yaw),s=Math.sin(r.yaw);for(const k of[-1,1])P.push([Bx(1.5,7,1.5,r.x+c*k*3,y+2.5,r.z+s*k*3,-r.yaw),OLD]);
      const half=new THREE.BoxGeometry(3.6,1,1.5);for(const k of[-1,1]){const g=half.clone().rotateZ(-k*.55).translate(k*1.4,y+6.6,0).rotateY(-r.yaw).translate(r.x,0,r.z);if(k<0)P.push([g,OLD])}}
    else{const c=Math.cos(r.yaw),s=Math.sin(r.yaw);for(let i=0;i<6;i++){const u=(i-2.5)*r.len/6,h=1.2+2.2*Math.abs(Math.sin(i*2.3));P.push([Bx(r.len/6+.1,h,1.3,r.x+c*u,y-.5+h/2,r.z+s*u,-r.yaw),OLD])}}}
  return P}

/* ---------- streaming the full castle in and out ---------- */
export function castleDist(){if(!CASTLE.root)return 1e9;const p=camera.position;return Math.hypot(p.x-CASTLE.x,(p.y-CASTLE.y)*.8,p.z-CASTLE.z)}
export function updateCastle(dt){if(LAMPS.mesh)LAMPS.mesh.visible=W.night.value>.08;if(!CASTLE.root)return;fno++;
  /* lit windows follow the night */
  if(MAT.lit)MAT.lit.emissiveIntensity=smooth(.15,.7,W.night.value)*1.7;
  if(detail&&detail.userData.lamps)detail.userData.lamps.visible=W.night.value>.08;
  if(EX.lamps){EX.lamps.visible=W.night.value>.08;EX.sails.rotation.x+=dt*.35;if(fno%10===0)EX.flowers.visible=castleDist()<320}
  if(detail&&detail.userData.tick)detail.userData.tick(dt);
  if(builder){builder.step(MOBILE?4:6);if(builder.done){detail=builder.group;builder=null;loading=false;CASTLE.root.add(detail);detail.visible=false}}
  if(fno%10)return;const d=castleDist(),cp=camera.position;
  for(const p of PATCH){const want=Math.hypot(cp.x-p.x,cp.z-p.z,(cp.y-CASTLE.y)*.6)<(p.on?NEAR_TREES+25:NEAR_TREES);if(want!==p.on){p.on=want;for(const m of p.near)m.visible=want;for(const f of p.far){const a=f.m.instanceMatrix.array;if(want)a.fill(0,f.i0*16,(f.i0+f.n)*16);else a.set(f.saved,f.i0*16);f.m.instanceMatrix.needsUpdate=true}}}
  if(!detail&&!loading&&d<LOAD){loading=true;import('./castledetail.js').then(m=>{builder=m.makeBuilder(mats())}).catch(e=>{console.error(e);loading=false})}
  if(detail){const show=d<(detail.visible?SHOW+40:SHOW);detail.visible=show;proxy.visible=!show}
  if(detail&&d>UNLOAD){CASTLE.root.remove(detail);detail.traverse(o=>{if(o.geometry)o.geometry.dispose()});detail=null;proxy.visible=true}}
/* for tests: load and finish the full castle at once, reporting how long the build took */
export async function castleForce(){if(detail)return castleState();const m=await import('./castledetail.js');const t=performance.now();builder=m.makeBuilder(mats());while(!builder.done)builder.step(1e9);
  detail=builder.group;builder=null;loading=false;CASTLE.root.add(detail);detail.visible=false;CASTLE.buildMs=Math.round(performance.now()-t);fno=9;return castleState()}
export const castleState=()=>({detail:!!detail,shown:!!(detail&&detail.visible),loading,dist:Math.round(castleDist()),tris:detail?detail.userData.tris:0,buildMs:detail?detail.userData.buildMs:0,clear:CASTLE.clear,frames:detail?detail.userData.frames:0,x:CASTLE.x,z:CASTLE.z,y:CASTLE.y,yaw:CASTLE.yaw});
