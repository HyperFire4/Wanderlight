/* Highcrest: the floating castle island. This file builds what is always there (the hilltop island, its forest,
   waterfalls and a light outline of the castle) and streams in the full castle when you come near:
   castledetail.js is downloaded and built a little at a time from about LOAD metres, swapped in at SHOW metres,
   and cleared away again past UNLOAD metres. */
import * as THREE from 'three';
import {FOG,FOGD,GLNOISE,TIME,W,camera,scene} from './scene.js';
import {C,MOBILE,fbm,smooth,vn} from './util.js';
import {GB,rock,rootClump,ribbon,fallMesh,clouds,CHARC,SLATE,TAN,TAN2,MOSS,EARTH,EARTH2,GRASS,GRASS2,VINE,VINE2} from './skyworld.js';
import {CHUNKS,LEAF,foliage,jit,merge,plant,sway} from './helpers.js';
import {oakGeo,pineGeo,cypressGeo,bushGeo} from './trees.js';
import {CASTLE,BASTION,BASTION_TOWERS,BUILDINGS,GATE,GATEHOUSE,RAMP,WALL,bastionDist,bounds,placeCastle,addCastleSolids,rimLocal,topLocal,toWorld} from './castleplan.js';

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
export function floodMat(){const m=new THREE.MeshLambertMaterial({vertexColors:true});
  m.onBeforeCompile=sh=>{sh.uniforms.uNight=W.night;
    sh.vertexShader='varying float vLy;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vLy=position.y;');
    sh.fragmentShader='uniform float uNight;varying float vLy;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.72,.46)*uNight*(.12+.55*(1.-smoothstep(-6.,42.,vLy)));')};
  m.customProgramCacheKey=()=>'castleflood';return m}
export const MAT={};
export function mats(){if(MAT.stone)return MAT;
  MAT.stone=floodMat();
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
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return g}
/* the gable end walls (triangles of stone under the roof ends) */
export function gableEnds(x0,x1,z0,z1,y,rise,alongX=true){const g=new THREE.BufferGeometry();let P;
  if(alongX){const m=(z0+z1)/2;P=[x0,y,z0, x0,y,z1, x0,y+rise,m,  x1,y,z1, x1,y,z0, x1,y+rise,m]}else{const m=(x0+x1)/2;P=[x1,y,z0, x0,y,z0, m,y+rise,z0,  x0,y,z1, x1,y,z1, m,y+rise,z1]}
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.computeVertexNormals();return g}

/* ---------- the far outline: blocks, towers and spires, a few thousand triangles ---------- */
function proxyParts(){const P=[];const n=BASTION.length;
  for(let i=0;i<n;i++){const [x0,z0]=BASTION[i],[x1,z1]=BASTION[(i+1)%n],L=Math.hypot(x1-x0,z1-z0),yaw=-Math.atan2(z1-z0,x1-x0),nx=(z1-z0)/L,nz=-(x1-x0)/L,o=WALL.thick/2-.35,h=WALL.parapet-WALL.down;
    if(x0===GATE.x&&x1===GATE.x){for(const s of[-1,1])P.push([Bx(WALL.thick,h,12-GATE.w/2,GATE.x+nx*o,WALL.down+h/2,s*(12+GATE.w/2)/2),BAST]);continue}
    P.push([Bx(L+1,h,WALL.thick,(x0+x1)/2+nx*o,WALL.down+h/2,(z0+z1)/2+nz*o,yaw),BAST])}
  for(const [x,z,r] of BASTION_TOWERS)P.push([Cy(r,r,4.2-WALL.down,x,WALL.down,z,10),BAST]);
  for(const g of GATEHOUSE)P.push([Bx(g.s,g.h-WALL.down,g.s,g.x,(g.h+WALL.down)/2,g.z),BAST],[Cone(g.s*.75,g.roof,g.x,g.h,g.z,4,Math.PI/4),slate]);
  P.push([Bx(3.2,11-GATE.h,GATE.w,GATE.x,(11+GATE.h)/2,0),BAST]);
  for(const b of BUILDINGS){const bb=bounds(b),cx=(bb.x0+bb.x1)/2,cz=(bb.z0+bb.z1)/2,w=bb.x1-bb.x0,d=bb.z1-bb.z0;
    const band=(x,y,z,nx,ny,nz,c)=>c.copy(PAL.sand).lerp(PAL.glass,.45);
    if(b.kind!=='oct'&&b.kind!=='round')for(let f=b.kind==='tower'?1:0;f<b.floors;f++)if(b.id!=='chapel')P.push([Bx(w+.08,Math.min(b.h/b.floors*.45,2.2),d+.08,cx,f*b.h/b.floors+b.h/b.floors*.48,cz),band]);
    if(b.id==='chapel')P.push([Bx(w-3,6,d+.08,cx,6.8,cz),band]);
    if(b.kind==='hall'){P.push([Bx(w,b.h,d,cx,b.h/2,cz),SAND],[gable(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof,true,.4),slate],[gableEnds(bb.x0,bb.x1,bb.z0,bb.z1,b.h,b.roof),SAND]);
      if(b.apse)P.push([Cy(d*.5,d*.5,b.h,bb.x1,0,cz,8),SAND],[Cone(d*.55,b.roof*.8,bb.x1,b.h,cz,8),slate]);
      if(b.fleche)P.push([Cone(1.2,9,cx,b.h+b.roof-1,cz,6),slate]);
      if(b.turrets)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]])P.push([Cy(1.3,1.3,5,x,b.h-3,z,6),SAND],[Cone(1.6,5,x,b.h+2,z,6),slate])}
    else if(b.kind==='tower'){P.push([Bx(w,b.h,d,cx,b.h/2,cz),SAND],[Bx(w+.8,2.3,d+.8,cx,b.h+1.15,cz),SAND],[Cone(Math.min(w,d)*.575,b.roof,cx,b.h+.9,cz,4,Math.PI/4),slate]);
      if(b.bartizans)for(const [x,z] of [[bb.x0,bb.z0],[bb.x1,bb.z0],[bb.x0,bb.z1],[bb.x1,bb.z1]])P.push([Cone(1.3,4.5,x,b.h,z,6),slate])}
    else{const seg=b.kind==='oct'?8:10;P.push([Cy(b.r+.3,b.r+.3,b.h+2,b.x,0,b.z,seg),SAND],[Cone(b.r*1.02,b.roof,b.x,b.h+2.2,b.z,seg,b.kind==='oct'?Math.PI/8:0),slate])}}
  return P}

/* ---------- the island: a wooded hilltop with the castle plateau, its rocky underside and hanging roots ---------- */
function islandGeo(){const b=new GB(),bv=new GB(),A=MOBILE?84:132,Nr=MOBILE?22:36,Y=0,col=new THREE.Color();
  const topCol=(x,z,h,c)=>{const d=bastionDist(x,z);
    if(d<2){c.copy(PAL.pave).lerp(PAL.pave2,vn(x*.6,z*.6)*.7);if(Math.abs(Math.sin(x*1.7)*Math.sin(z*1.7))>.92)c.multiplyScalar(.9);c.lerp(GRASS,.35*smooth(.55,.75,vn(x*.12+4,z*.12)));return c}
    const onRamp=x<RAMP.x0+1&&x>RAMP.x1-1&&Math.abs(z)<RAMP.w/2+.4;if(onRamp)return c.copy(PAL.pave).lerp(PAL.pave2,vn(x*.8,z*.8));
    c.copy(GRASS).lerp(GRASS2,vn(x*.05,z*.05)).lerp(MOSS,smooth(.45,.7,vn(x*.09+2,z*.09))*.55);
    if(x<RAMP.x1+6)c.lerp(GRASS2,.35);if(Math.abs(z)<RAMP.w/2+1.6&&x<RAMP.x0&&x>RAMP.x1-2)c.lerp(EARTH,.45);
    return c.lerp(EARTH,smooth(.6,.95,Math.hypot(x,z)/rimLocal(Math.atan2(z,x)))*.35)};
  const rings=[];
  for(let k=Nr;k>=1;k--){const u=Math.pow(k/Nr,.85),ring=[];for(let a=0;a<A;a++){const th=a/A*6.2832,r=rimLocal(th)*u,x=Math.cos(th)*r,z=Math.sin(th)*r,h=topLocal(x,z);ring.push(b.v(x,Y+h,z,topCol(x,z,h,col)))}rings.push(ring)}
  for(let k=0;k<rings.length-1;k++){const o=rings[k],n=rings[k+1];for(let a=0;a<A;a++){const c=(a+1)%A;b.i.push(o[a],n[a],o[c],o[c],n[a],n[c])}}
  b.fan(b.v(0,Y,0,topCol(0,0,0,col)),rings[rings.length-1],false);
  /* underside */
  const Nd=MOBILE?10:15,depth=CASTLE.depth,sd=7.7,under=[rings[0]];
  for(let j=1;j<=Nd;j++){const f=1-j/(Nd+1),ring=[];
    for(let a=0;a<A;a++){const th=a/A*6.2832,rim=rimLocal(th),r=rim*f*(j===1?1.05:1)*(1+.12*(vn(th*4+sd,j*.7)-.5));
      const lump=vn(Math.cos(th)*2.4+sd,j*.9+Math.sin(th)*2.4)*.55+vn(Math.cos(th)*5.5,j*2.1+sd+Math.sin(th)*5.5)*.35,k=j>1?.78+.42*lump:1;
      const top=topLocal(Math.cos(th)*rim*.99,Math.sin(th)*rim*.99),y=top-1.5-depth*Math.pow(1-f,.65)+(j>1?(vn(th*3+sd,j)-.5)*depth*.1:0);
      col.copy(CHARC).lerp(SLATE,lump).lerp(EARTH2,.15);if(j<=1)col.copy(EARTH).lerp(MOSS,.35);else if(j===2)col.lerp(EARTH,.3).lerp(MOSS,.2);else if(vn(th*7,y*.3+sd)>.72)col.lerp(MOSS,.35);
      col.multiplyScalar(.85+.3*lump);ring.push(b.v(Math.cos(th)*r*k,y,Math.sin(th)*r*k,col))}under.push(ring)}
  b.rings(under.slice().reverse(),false);b.fan(b.v(0,-20-depth*1.02,0,EARTH2),under[under.length-1],true);
  /* boulders, loose rocks, roots and vines */
  for(let k=0;k<Math.round(46*K);k++){const th=R()*6.2832,f=rr(.15,.92),r=rimLocal(th)*f*.9,y=-20-depth*Math.pow(1-f,.65);rock(b,Math.cos(th)*r,y,Math.sin(th)*r,rr(7,16)*(1-f*.4),1)}
  for(let k=0;k<Math.round(60*K);k++){const th=R()*6.2832,dr=Math.pow(R(),.7),rad=84*(.2+dr*1.1),yy=-depth*rr(.3,1.3)-dr*30;rock(b,Math.cos(th)*rad,yy,Math.sin(th)*rad,Math.max(.5,7*Math.pow(R(),1.8)+.4),R()<.5?0:1)}
  for(let k=0;k<Math.round(26*K);k++){const th=R()*6.2832,r=rimLocal(th)*rr(.86,.97),x=Math.cos(th)*r,z=Math.sin(th)*r,h=topLocal(x,z);if(bastionDist(x,z)<8)continue;rock(b,x,h-.4,z,rr(.8,2.4),1)}
  for(let k=0;k<Math.round(64*K);k++){const th=R()*6.2832,f=rr(.2,.95),r=rimLocal(th)*f,x=Math.cos(th)*r,z=Math.sin(th)*r,y=-20-depth*Math.pow(1-f,.65)+6;
    if(R()<.72)rootClump(bv,x,y,z,Math.cos(th),Math.sin(th),rr(6,40));else ribbon(bv,x,y,z,Math.cos(th),Math.sin(th),rr(6,36),rr(.5,1.3),VINE,VINE2)}
  for(let k=0;k<Math.round(30*K);k++){const th=R()*6.2832,r=rimLocal(th),x=Math.cos(th)*r,z=Math.sin(th)*r;ribbon(bv,x,topLocal(x,z)-.3,z,Math.cos(th),Math.sin(th),rr(8,40),rr(.8,1.6),VINE,VINE2)}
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
  proxy=new THREE.Mesh(merge(proxyParts()),M.stone);proxy.castShadow=proxy.receiveShadow=true;root.add(proxy);CASTLE.root=root;
  /* the forest on the slopes: mostly green broadleaves and pines, a few turning gold and rust */
  const tp=[],pp=[],cp=[],bp=[];const n=Math.round(300*K);
  for(let i=0,t=0;i<n&&t<n*6;t++){const th=R()*6.2832,u=Math.sqrt(R()),rim=rimLocal(th),x=Math.cos(th)*rim*u,z=Math.sin(th)*rim*u,d=bastionDist(x,z);
    if(d<5||u>.95)continue;if(x<RAMP.x0+2&&x>RAMP.x1-4&&Math.abs(z)<RAMP.w/2+4)continue;if(x<RAMP.x1+2&&R()<.85)continue;if(STREAMS.some(s=>Math.abs(Math.atan2(Math.sin(th-s),Math.cos(th-s)))<.07))continue;
    const [wx,wz]=toWorld(x,z),p=[wx,Y+topLocal(x,z),wz],k=R();(k<.5?tp:k<.78?pp:k<.88?cp:bp).push(p);i++}
  for(const [x,z] of [[-38,-18],[-39,18],[-28,-21]]){const [wx,wz]=toWorld(x,z);tp.push([wx,Y,wz])}
  const leaf=a=>({mat:sway(new THREE.MeshLambertMaterial({vertexColors:true}),a,'leaf')});
  const autumn=()=>{const k=R();return k<.72?jit('#ffffff',.18):k<.86?jit('#e9c26a',.2):jit('#d98a52',.2)};
  /* near trees are the full models; from far away (and on the way in) a light stand-in with the same spots,
     sizes and colours takes their place, so the forest costs little until you arrive */
  const groups=[[tp,()=>rr(1.2,1.75),autumn],[pp,()=>rr(1.2,1.9),()=>jit('#ffffff',.12)],[cp,()=>rr(1.1,1.7),()=>jit('#ffffff',.12)],[bp,()=>rr(1.2,2.4),()=>jit('#ffffff',.12)]];
  const S=groups.map(([pts,sc,co])=>pts.map(()=>[sc(),co(),R()*6.2832]));let gi=0;const from=CHUNKS.length;
  /* plant asks for the scale, then the turn, then the colour of each tree */
  const use=g=>{let i=0;const a=S[g];return {scale:()=>a[i][0],yaw:()=>a[i][2],color:()=>a[i++][1]}};
  plant([{geo:oakGeo(4),...foliage(LEAF,.2)}],tp,{...use(0),maxDist:1e9,sink:.4,tilt:.05});
  plant([{geo:pineGeo(true),...leaf(.18)}],pp,{...use(1),maxDist:1e9,sink:.4,tilt:.05});
  plant([{geo:cypressGeo(5),...leaf(.15)}],cp,{...use(2),maxDist:1e9,sink:.3,tilt:.05});
  plant([{geo:bushGeo(2,false),...foliage(LEAF,.15)}],bp,{...use(3),maxDist:1e9,sink:.3,tilt:.05});
  NEAR.length=0;for(const c of CHUNKS.slice(from)){NEAR.push(c.m);c.m.visible=false}
  const farGeo=[merge([[Cy(.32,.22,4.6,0,-.4,0,5),'#5b4636'],[new THREE.IcosahedronGeometry(3.1,0).scale(1,.82,1).translate(0,6.4,0),'#63923f']]),
    merge([[Cy(.3,.2,3,0,-.4,0,5),'#4a3a33'],[Cone(3,11.2,0,1.6,0,7),'#3e6e48']]),merge([[Cone(1.15,8.8,0,.2,0,6),'#456f3d']])];
  const farMat=new THREE.MeshLambertMaterial({vertexColors:true}),M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),V=new THREE.Vector3(),SC=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0);
  FAR.length=0;[tp,pp,cp].forEach((pts,g)=>{if(!pts.length)return;const m=new THREE.InstancedMesh(farGeo[g],farMat,pts.length);
    pts.forEach((p,i)=>{const [s,c,y]=S[g][i];Q.setFromAxisAngle(UP,y);M4.compose(V.set(p[0],p[1]-.4,p[2]),Q,SC.set(s,s,s));m.setMatrixAt(i,M4);m.setColorAt(i,c)});
    m.castShadow=true;m.receiveShadow=true;scene.add(m);FAR.push(m)});
  /* waterfalls: streams leave culverts in the bastion, cross the slope and pour off the edge */
  const falls=[],paths=[],cl=[];
  for(const th of STREAMS){const c=Math.cos(th),s=Math.sin(th);let r0=0;while(bastionDist(c*r0,s*r0)<0)r0+=.5;const rim=rimLocal(th)*.985,path=[];
    for(let i=0;i<=24;i++){const r=r0+2.4+(rim-r0-2.4)*i/24,wig=Math.sin(i*.7+th*3)*1.4*(i>0&&i<24?1:0),x=c*r-s*wig,z=s*r+c*wig,[wx,wz]=toWorld(x,z);path.push([wx-CASTLE.x,Y+topLocal(x,z)+.18,wz-CASTLE.z])}
    paths.push(path);const [ex,,ez]=path[path.length-1],[fx,fz]=[ex+CASTLE.x,ez+CASTLE.z],[ox,oz]=toWorld(c,s),nx=ox-CASTLE.x,nz=oz-CASTLE.z;
    falls.push({x:fx,y:path[path.length-1][1]-.2,z:fz,nx,nz,L:rr(170,230),w:3.4});cl.push([fx+nx*16,Y-90,fz+nz*16,rr(60,90)],[fx+nx*12,Y-150,fz+nz*12,rr(80,110)])}
  fallMesh(falls);const sm=streamMesh(paths);sm.position.set(CASTLE.x,0,CASTLE.z);sm.renderOrder=2;scene.add(sm);
  for(let k=0;k<5;k++)cl.push([CASTLE.x+rr(-90,90),Y-rr(60,120),CASTLE.z+rr(-90,90),rr(90,140)]);
  clouds(cl)}
/* the two streams leave at these angles (local, radians) */
const STREAMS=[.55,-1.85],NEAR=[],FAR=[];const TREES=330;let nearOn=false;

/* ---------- streaming the full castle in and out ---------- */
export function castleDist(){if(!CASTLE.root)return 1e9;const p=camera.position;return Math.hypot(p.x-CASTLE.x,(p.y-CASTLE.y)*.8,p.z-CASTLE.z)}
export function updateCastle(dt){if(!CASTLE.root)return;fno++;
  /* lit windows follow the night */
  if(MAT.lit)MAT.lit.emissiveIntensity=smooth(.15,.7,W.night.value)*1.7;
  if(detail&&detail.userData.lamps)detail.userData.lamps.visible=W.night.value>.08;
  if(detail&&detail.userData.tick)detail.userData.tick(dt);
  if(builder){builder.step(MOBILE?4:6);if(builder.done){detail=builder.group;builder=null;loading=false;CASTLE.root.add(detail);detail.visible=false}}
  if(fno%10)return;const d=castleDist();
  const wantNear=d<(nearOn?TREES+30:TREES);if(wantNear!==nearOn){nearOn=wantNear;for(const m of NEAR)m.visible=nearOn;for(const m of FAR)m.visible=!nearOn}
  if(!detail&&!loading&&d<LOAD){loading=true;import('./castledetail.js').then(m=>{builder=m.makeBuilder(mats())}).catch(e=>{console.error(e);loading=false})}
  if(detail){const show=d<(detail.visible?SHOW+40:SHOW);detail.visible=show;proxy.visible=!show}
  if(detail&&d>UNLOAD){CASTLE.root.remove(detail);detail.traverse(o=>{if(o.geometry)o.geometry.dispose()});detail=null;proxy.visible=true}}
/* for tests: load and finish the full castle at once, reporting how long the build took */
export async function castleForce(){if(detail)return castleState();const m=await import('./castledetail.js');const t=performance.now();builder=m.makeBuilder(mats());while(!builder.done)builder.step(1e9);
  detail=builder.group;builder=null;loading=false;CASTLE.root.add(detail);detail.visible=false;CASTLE.buildMs=Math.round(performance.now()-t);fno=9;return castleState()}
export const castleState=()=>({detail:!!detail,shown:!!(detail&&detail.visible),loading,dist:Math.round(castleDist()),tris:detail?detail.userData.tris:0,buildMs:detail?detail.userData.buildMs:0,frames:detail?detail.userData.frames:0,x:CASTLE.x,z:CASTLE.z,y:CASTLE.y,yaw:CASTLE.yaw});
