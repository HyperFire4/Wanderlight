import * as THREE from 'three';
import {C,DETAIL,rnd,vn} from './util.js';
import {GLOW,TIME,scene} from './scene.js';
import {H} from './island.js';
import {addProp} from './solids.js';

export function merge(parts){
  const pos=[],nor=[],uv=[],col=[],c=new THREE.Color();
  for(const [g0,cl,solid] of parts){if(!g0.attributes.normal)g0.computeVertexNormals();const g=g0.index?g0.toNonIndexed():g0;
    const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv;
    for(let i=0;i<P.count;i++){pos.push(P.getX(i),P.getY(i),P.getZ(i));nor.push(N.getX(i),N.getY(i),N.getZ(i));
      if(solid)uv.push(.03,.97);else uv.push(U?U.getX(i):0,U?U.getY(i):0);
      if(cl==='attr'){const A=g.attributes.color;c.setRGB(A.getX(i),A.getY(i),A.getZ(i))}else if(typeof cl==='function')cl(P.getX(i),P.getY(i),P.getZ(i),N.getX(i),N.getY(i),N.getZ(i),c);else c.set(cl||'#ffffff');
      col.push(c.r,c.g,c.b)}}
  const out=new THREE.BufferGeometry();
  out.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));out.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));
  out.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));out.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return out;
}
export function blob(r,x,y,z,sy=1,seed=0,amt=.2,ws=12,hs=8){const g=new THREE.SphereGeometry(r,ws,hs);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const a=p.getX(i),b=p.getY(i),c=p.getZ(i);const f=1+amt*((vn(a*1.4+seed,c*1.4+b*.9+seed)-.5)*2+(vn(a*3.1+b+seed,c*3.1)-.5)*.6);p.setXYZ(i,a*f,b*f*sy,c*f)}
  g.computeVertexNormals();g.translate(x,y,z);return g}
export function trunk(r0,r1,h,bend=0,seg=9,hs=5){const g=new THREE.CylinderGeometry(r1,r0,h,seg,hs,true);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i)+h/2;p.setY(i,y);p.setX(i,p.getX(i)+bend*y*y/h)}g.computeVertexNormals();return g}
export const _up=new THREE.Vector3(0,1,0);
export function limb(x0,y0,z0,x1,y1,z1,r){const d=new THREE.Vector3(x1-x0,y1-y0,z1-z0),L=d.length();const g=new THREE.CylinderGeometry(r*.5,r,L,6,1,true).translate(0,L/2,0);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(_up,d.normalize())));g.translate(x0,y0,z0);return g}
export function branch(r,len,ang,yaw,y){const g=trunk(r,r*.55,len,0,7,3);g.rotateZ(-ang);g.rotateY(yaw);g.translate(0,y,0);return g}
export const _m4=new THREE.Matrix4(),_q=new THREE.Quaternion(),_z=new THREE.Vector3(0,0,1),_d=new THREE.Vector3();
export function leafy(parts,r,x,y,z,sy,col,n,seed,core=true,coreCol=null){
  const base=C(col);
  if(core)parts.push([blob(r*.86,x,y,z,sy,seed,.16,10,7),coreCol||'#'+base.clone().multiplyScalar(.62).getHexString(),true]);
  for(let i=0;i<n;i++){const u=rnd(-.35,1),a=Math.random()*6.283,sq=Math.sqrt(1-u*u);_d.set(sq*Math.cos(a),u,sq*Math.sin(a));
    const k=rnd(.55,.82),s=r*rnd(.62,.85);const cx=x+_d.x*r*k,cy=y+_d.y*r*k*sy,cz=z+_d.z*r*k;
    const g=new THREE.PlaneGeometry(s,s);g.rotateZ(Math.random()*6.283);_q.setFromUnitVectors(_z,_d);g.applyMatrix4(_m4.makeRotationFromQuaternion(_q));g.translate(cx,cy,cz);
    const P=g.attributes.position,N=g.attributes.normal;for(let j=0;j<P.count;j++){_d.set(P.getX(j)-x,(P.getY(j)-y)/sy,P.getZ(j)-z).normalize();N.setXYZ(j,_d.x,_d.y,_d.z)}
    const shade=rnd(.88,1.12);parts.push([g,(px,py,pz,nx,ny,nz,c)=>c.copy(base).multiplyScalar((.8+.32*ny)*shade)])}}
export function sway(mat,amt,mode,front=false){
  mat.onBeforeCompile=sh=>{sh.uniforms.uTime=TIME;sh.uniforms.uGlow=GLOW;
    sh.vertexShader='uniform float uTime;\nvarying float vH;\n'+sh.vertexShader
     .replace('#include <beginnormal_vertex>',mode==='grass'?'vec3 objectNormal=vec3(0.,1.,0.);':'#include <beginnormal_vertex>')
     .replace('#include <begin_vertex>',`#include <begin_vertex>
      vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);
      float k=${mode==='grass'?'uv.y*uv.y':mode==='palm'?'max(position.y-5.,0.)*.09':'max(position.y-1.,0.)*.06'};vH=${mode==='grass'?'uv.y':'clamp(position.y*.08,0.,1.)'};
      float w=sin(uTime*1.6+ip.x*.13+ip.z*.09)*.6+sin(uTime*2.9+ip.x*.45+ip.z*.2)*.25+.25;
      transformed.x+=w*k*${amt};transformed.z+=w*k*${amt}*.45;${mode==='palm'?'transformed.y+=sin(uTime*2.3+ip.x+position.z)*k*.12;':''}`);
    let f=sh.fragmentShader;if(front)f=f.replace(/gl_FrontFacing/g,'true');
    sh.fragmentShader='uniform float uGlow;\nvarying float vH;\n'+f
     .replace('#include <emissivemap_fragment>',mode==='grass'?'#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.2,.16,.05)*vH*vH*uGlow;':
       (mode==='leaf'||mode==='palm')?'#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*vec3(.22,.14,.05)*vH*uGlow;':'#include <emissivemap_fragment>')
     .replace('#include <color_fragment>',mode==='grass'?'#include <color_fragment>\n diffuseColor.rgb*=mix(.6,1.35,vH);':'#include <color_fragment>');
  };return mat;
}
export function scatter(n,test,tries=40){n=Math.round(n*DETAIL);const out=[];let t=0;
  while(out.length<n&&t<n*tries){t++;const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*215;
    const x=Math.cos(a)*r,z=Math.sin(a)*r*.95,h=H(x,z);if(test(x,z,h))out.push([x,h,z])}return out}
export const CELL=140,CHUNKS=[];
export const M4=new THREE.Matrix4(),Q=new THREE.Quaternion(),E=new THREE.Euler(),V3=new THREE.Vector3(),S3=new THREE.Vector3();
export function plant(parts,pts,o={}){
  const sc=o.scale||(()=>1),tilt=o.tilt||0,sink=o.sink??.15,maxDist=o.maxDist||1e9,shadow=o.shadow!==false;
  for(const p of parts){const g=p.geo;g.computeBoundingSphere();const bs=g.boundingSphere;
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,bs.center.y,0),CELL*.72+(bs.radius+Math.hypot(bs.center.x,bs.center.z))*1.45)}
  /* solid trunks and boulders for the player: radius from the geometry near the ground, height from its bounding box */
  let col=null;if(o.collide){const g=parts[0].geo,pa=g.attributes.position,rs=[];let ymax=0,ymin=1e9;
    for(let i=0;i<pa.count;i++){const y=pa.getY(i);ymax=Math.max(ymax,y);ymin=Math.min(ymin,y);if(o.collide==='rock'||(y>.3&&y<1.3))rs.push(Math.hypot(pa.getX(i),pa.getZ(i)))}
    rs.sort((a,b)=>a-b);col={r:o.collide==='rock'?rs[Math.floor(rs.length*.8)]*.82:Math.max(.12,rs[Math.floor(rs.length*.5)]||.2),h:o.collide==='rock'?ymax:Math.min(ymax,4),lo:ymin}}
  const cells=new Map();
  pts.forEach(p=>{const s=sc();if(col)addProp(p[0],p[1]-(o.sink??.15)+col.lo*s,p[2],col.r*s,p[1]-(o.sink??.15)+col.h*s);E.set((Math.random()-.5)*tilt,o.yaw?o.yaw(p):Math.random()*Math.PI*2,(Math.random()-.5)*tilt,'YXZ');
    const key=Math.floor((p[0]+280)/CELL)+','+Math.floor((p[2]+280)/CELL);
    if(!cells.has(key))cells.set(key,[]);cells.get(key).push([p,s,E.x,E.y,E.z,parts.map((_,j)=>o.color?o.color(j,p):vary(.12))])});
  for(const [key,list] of cells){const [ci,cj]=key.split(',').map(Number),cx=(ci+.5)*CELL-280,cz=(cj+.5)*CELL-280;
    parts.forEach((part,j)=>{const m=new THREE.InstancedMesh(part.geo,part.mat,list.length);m.position.set(cx,0,cz);
      m.castShadow=shadow&&part.shadow!==false;m.receiveShadow=true;if(part.depth)m.customDepthMaterial=part.depth;
      list.forEach(([p,s,ex,ey,ez,cols],i)=>{E.set(ex,ey,ez,'YXZ');Q.setFromEuler(E);M4.compose(V3.set(p[0]-cx,p[1]-sink,p[2]-cz),Q,S3.set(s,s,s));m.setMatrixAt(i,M4);m.setColorAt(i,cols[j])});
      m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
      m.userData.full=list.length;m.userData.frac=o.frac||null;scene.add(m);CHUNKS.push({m,cx,cz,maxDist,sea:!!o.sea})})}
}
export const vary=a=>new THREE.Color(1-Math.random()*a,1-Math.random()*a,1-Math.random()*a*1.2);
export const jit=(hex,a)=>{const c=C(hex);c.offsetHSL((Math.random()-.5)*a*.3,(Math.random()-.5)*a,(Math.random()-.5)*a);return c};
export function canvasTex(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);const t=new THREE.CanvasTexture(cv);t.anisotropy=4;return t}
export function frondTex(c1,c2,n,spread){return canvasTex(128,512,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,c2);g.addColorStop(1,c1);x.strokeStyle=g;x.fillStyle=g;x.lineCap='round';
  x.lineWidth=5;x.beginPath();x.moveTo(w/2,h);x.lineTo(w/2,6);x.stroke();
  for(let i=0;i<n;i++){const t=i/n,y=h-12-t*(h-30),L=(w/2-6)*spread*Math.sin(Math.PI*(.12+.88*t))**.6;
    for(const s of[-1,1]){x.lineWidth=7*(1-t*.6);x.beginPath();x.moveTo(w/2,y);x.quadraticCurveTo(w/2+s*L*.5,y-10,w/2+s*L,y-26-12*(1-t));x.stroke()}}})}
export function leafTex(flowers){return canvasTex(256,256,(x)=>{
  if(!flowers){x.fillStyle='hsl(95,16%,52%)';x.beginPath();for(let k=0;k<=40;k++){const a=k/40*6.283,r=56+10*Math.sin(a*5)+6*Math.sin(a*9);x.lineTo(128+Math.cos(a)*r,128+Math.sin(a)*r)}x.fill()}
  else{x.fillStyle='hsl(100,40%,30%)';x.beginPath();x.arc(128,128,58,0,6.283);x.fill()}
  for(let i=0;i<230;i++){const a=Math.random()*6.283,r=Math.pow(Math.random(),.55)*70,px=128+Math.cos(a)*r,py=128+Math.sin(a)*r,ang=a+rnd(-.9,.9);
    const L=rnd(13,22),Wd=L*rnd(.36,.5),l=flowers?rnd(26,42):rnd(58,92);
    x.save();x.translate(px,py);x.rotate(ang);x.fillStyle=flowers?`hsl(${rnd(88,112)},${rnd(35,55)}%,${l}%)`:`hsl(${rnd(70,110)},${rnd(8,22)}%,${l}%)`;
    x.beginPath();x.moveTo(-L*.5,0);x.quadraticCurveTo(0,-Wd,L*.5,0);x.quadraticCurveTo(0,Wd,-L*.5,0);x.fill();
    x.strokeStyle=flowers?'rgba(20,50,20,.35)':'rgba(60,70,50,.25)';x.lineWidth=1;x.beginPath();x.moveTo(-L*.45,0);x.lineTo(L*.45,0);x.stroke();x.restore()}
  if(flowers)for(let i=0;i<34;i++){const a=Math.random()*6.283,r=Math.pow(Math.random(),.7)*96,px=128+Math.cos(a)*r,py=128+Math.sin(a)*r;
    x.fillStyle=['#ffffff','#fff1a8','#ffd8e6'][i%3];for(let k=0;k<5;k++){x.beginPath();x.arc(px+Math.cos(k*1.256)*3.2,py+Math.sin(k*1.256)*3.2,2.6,0,6.283);x.fill()}
    x.fillStyle='#f3c34a';x.beginPath();x.arc(px,py,1.8,0,6.283);x.fill()}
  x.fillStyle='#ffffff';x.fillRect(0,0,22,22)})}
export const LEAF=leafTex(false),LEAFF=leafTex(true);
/* pale leaf cards, tinted by vertex colour: lets flowering trees be truly orange or violet */
export const LEAFW=canvasTex(256,256,(x)=>{x.fillStyle='hsl(0,0%,74%)';x.beginPath();for(let k=0;k<=40;k++){const a=k/40*6.283,r=56+10*Math.sin(a*5)+6*Math.sin(a*9);x.lineTo(128+Math.cos(a)*r,128+Math.sin(a)*r)}x.fill();
  for(let i=0;i<240;i++){const a=Math.random()*6.283,r=Math.pow(Math.random(),.55)*70,px=128+Math.cos(a)*r,py=128+Math.sin(a)*r,ang=a+rnd(-.9,.9),L=rnd(12,20),Wd=L*rnd(.4,.6);
    x.save();x.translate(px,py);x.rotate(ang);x.fillStyle=`hsl(0,0%,${rnd(66,100)}%)`;x.beginPath();x.moveTo(-L*.5,0);x.quadraticCurveTo(0,-Wd,L*.5,0);x.quadraticCurveTo(0,Wd,-L*.5,0);x.fill();x.restore()}
  x.fillStyle='#ffffff';x.fillRect(0,0,22,22)});
/* broad tropical frond: bright blade, lighter midrib, pale jagged edges */
export const PALMTEX2=canvasTex(256,1024,(x,w,h)=>{const cx=w/2;
  const edge=(s,k)=>{x.beginPath();x.moveTo(cx,h-6);for(let i=0;i<=60;i++){const t=i/60,y=h-6-t*(h-14),half=(cx-10)*Math.pow(Math.sin(Math.PI*Math.min(1,t*1.05)),.7)*k,j=(i%3===0?-.16:0)*half;x.lineTo(cx+s*(half+j),y)}x.lineTo(cx,8)};
  x.fillStyle='#f3efd9';edge(1,1);x.fill();edge(-1,1);x.fill();
  const g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'#3f8f2a');g.addColorStop(.5,'#7cc444');g.addColorStop(1,'#3f8f2a');x.fillStyle=g;edge(1,.86);x.fill();edge(-1,.86);x.fill();
  for(let i=0;i<28;i++){const y=h-30-i*(h-60)/28;x.strokeStyle='rgba(20,60,10,.35)';x.lineWidth=2;for(const s of[-1,1]){x.beginPath();x.moveTo(cx,y);x.lineTo(cx+s*(cx-30)*Math.sin(Math.PI*(1-i/28)*.95+.1),y-40);x.stroke()}}
  x.strokeStyle='#d8e89a';x.lineWidth=6;x.beginPath();x.moveTo(cx,h);x.lineTo(cx,10);x.stroke()});
export const PALMTEX=canvasTex(256,1024,(x,w,h)=>{const cx=w/2;
  for(let i=0;i<58;i++){const t=i/57,y=h-18-t*(h-40),L=(cx-6)*Math.pow(Math.sin(Math.PI*(.06+.94*t)),.55)*(.9+Math.random()*.15);
    for(const s of[-1,1]){const ex=cx+s*L,ey=y-L*.62,wd=5.5*(1-t*.5)+Math.random()*1.5;
      x.fillStyle=`hsl(${88+Math.random()*16+t*8},${42+Math.random()*10}%,${27+t*16+Math.random()*7}%)`;
      x.beginPath();x.moveTo(cx,y+wd*.4);x.quadraticCurveTo(cx+s*L*.5,y-L*.22+wd,ex,ey);x.quadraticCurveTo(cx+s*L*.5,y-L*.22-wd,cx,y-wd*.6);x.fill()}}
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#c9c470');g.addColorStop(1,'#8c8a40');x.strokeStyle=g;x.lineCap='round';
  x.lineWidth=7;x.beginPath();x.moveTo(cx,h);x.lineTo(cx,4);x.stroke()});
export const FLOWER=canvasTex(64,64,(x)=>{x.fillStyle='#ffffff';for(let i=0;i<5;i++){x.save();x.translate(32,32);x.rotate(i*Math.PI*2/5);x.beginPath();x.ellipse(0,-14,8,14,0,0,Math.PI*2);x.fill();x.restore()}
  x.fillStyle='#ffd35a';x.beginPath();x.arc(32,32,7,0,Math.PI*2);x.fill()});
export const foliage=(tex,amt=.25)=>({mat:sway(new THREE.MeshLambertMaterial({map:tex,alphaTest:.5,side:THREE.DoubleSide,vertexColors:true}),amt,'leaf',true),
  depth:new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tex,alphaTest:.5})});
