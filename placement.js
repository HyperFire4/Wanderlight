import * as THREE from 'three';
import {C,clamp,fbm,fbm3,rnd} from '../core/util.js';
import {DIR,H} from '../world/island.js';
import {nearAny,reef,seaLam,seaMat,seaScatter} from './materials.js';
import {JET} from '../world/plan.js';
import {scene} from '../engine/scene.js';
import {Bx,chestGeo,cityGeo,pillar,shipGeo,stone,templeGeo} from './structures.js';
import {blob,jit,merge,plant} from '../nature/helpers.js';
import {FAN,archGeo,brainGeo,branchCoralGeo,crystalGeo,kelpGeo,rockCol,seagrassGeo,stackGeo,tableGeo,tubeGeo} from './life.js';
import {rockGeo} from '../nature/trees.js';

export const SITES=[];
export const SEAOBJ=[];
export function seaSite(minR,maxR,minH,maxH,avoidR=40){for(let t=0;t<4000;t++){const a=Math.random()*6.283,r=rnd(minR,maxR),x=Math.cos(a)*r,z=Math.sin(a)*r,h=H(x,z);
  if(h>minH&&h<maxH&&!nearAny(x,z,SITES,avoidR)&&!(Math.hypot(x-JET.ox,z-JET.oz)<30))return {x,z,h}}return null}
export function addSea(geo,mat,x,y,z,ry=0,rx=0,rz=0,s=1,dist=200,shadow=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ');m.scale.setScalar(s);
  m.castShadow=shadow;m.receiveShadow=true;scene.add(m);SEAOBJ.push({m,x,z,dist});return m}
export function wallSeg(P,x1,z1,x2,z2,h,t,S){const dx=x2-x1,dz=z2-z1,L=Math.hypot(dx,dz),n=Math.max(1,Math.round(L/2.2));
  for(let i=0;i<n;i++){if(Math.random()<.12)continue;const f=(i+.5)/n,hh=h*rnd(.35,1);P.push([Bx(L/n+.05,hh,t,x1+dx*f,hh/2,z1+dz*f,0,-Math.atan2(dz,dx)),S])}}
export function ruinedCityGeo(seed){const P=[],S=stone(seed);
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){if((i===0)||(j===0)||Math.random()<.18)continue;
    const cx=i*9+rnd(-1,1),cz=j*9+rnd(-1,1),w=rnd(4.5,6.5),d=rnd(4.5,6.5),h=rnd(2,4.8);
    P.push([Bx(w+.6,.4,d+.6,cx,.2,cz),S]);
    wallSeg(P,cx-w/2,cz-d/2,cx+w/2,cz-d/2,h,.5,S);wallSeg(P,cx-w/2,cz+d/2,cx-.6,cz+d/2,h,.5,S);wallSeg(P,cx+.6,cz+d/2,cx+w/2,cz+d/2,h,.5,S);
    wallSeg(P,cx-w/2,cz-d/2,cx-w/2,cz+d/2,h,.5,S);wallSeg(P,cx+w/2,cz-d/2,cx+w/2,cz+d/2,h,.5,S);
    if(Math.random()<.3)P.push([Bx(w*.9,.35,d*.6,cx,h*.6,cz,rnd(-.5,.5),0,rnd(-.3,.3)),S])}
  for(let k=-30;k<=30;k+=5)if(Math.abs(k)>4){pillar(P,k,0,-2.6,rnd(2,4.6),.38,S,Math.random()<.5);pillar(P,k,0,2.6,rnd(2,4.6),.38,S,Math.random()<.5)}
  for(let s=-1;s<=1;s+=2){wallSeg(P,-33,s*33,33,s*33,6,1.2,S);wallSeg(P,s*33,-33,s*33,33,6,1.2,S)}
  for(const [x,z] of [[-33,-33],[33,-33],[-33,33],[33,33],[-4,33],[4,33]])P.push([Bx(3.2,rnd(5,8.5),3.2,x,3.5,z),S]);
  for(let i=0;i<5;i++){const s=12-i*2.2;P.push([Bx(s,1.3,s,0,.65+i*1.3,0),S])}
  P.push([Bx(2.4,2.6,2.4,0,7.8,0),S],[blob(.9,0,9.6,0,1,seed,.03,10,8),S]);
  for(let k=0;k<26;k++){const a=Math.random()*6.3,r=rnd(4,32);P.push([Bx(rnd(.7,1.8),rnd(.4,1),rnd(.7,1.6),Math.cos(a)*r,.3,Math.sin(a)*r,rnd(-.4,.4),rnd(0,3),rnd(-.4,.4)),S])}
  return merge(P)}
export function wheelGeo(seed){const P=[],S=stone(seed);
  const rim=new THREE.TorusGeometry(4,.55,10,44);P.push([rim,S],[new THREE.TorusGeometry(3.3,.28,8,40),S]);
  const hub=new THREE.CylinderGeometry(.95,.95,1.3,20);hub.rotateX(Math.PI/2);P.push([hub,S],[new THREE.TorusGeometry(1.1,.18,8,24),S]);
  for(let k=0;k<16;k++){const a=k/16*Math.PI*2,big=k%2===0,len=3.2;const g=new THREE.BoxGeometry(big?.42:.2,len,big?.5:.3);g.translate(0,len/2+.7,0);g.rotateZ(a);P.push([g,S]);
    if(big){const b=blob(.32,Math.cos(a+Math.PI/2)*2.2,Math.sin(a+Math.PI/2)*2.2,0,1,k,.05,8,6);P.push([b,S])}}
  for(let k=0;k<32;k++){const a=k/32*Math.PI*2;P.push([blob(.22,Math.cos(a)*4.55,Math.sin(a)*4.55,0,1,k,.05,6,5),S])}
  return merge(P)}
export function mushroomGeo(seed){const st=new THREE.CylinderGeometry(1.1,2,7,12,8);const p=st.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+.3*(fbm3(x*.4+seed,y*.3,z*.4)-.5)*2;p.setX(i,x*f);p.setZ(i,z*f)}st.translate(0,3.5,0);st.computeVertexNormals();
  const cap=blob(4,0,8,0,.45,seed,.35,18,12);return merge([[st,rockCol(seed)],[cap,rockCol(seed+1)]])}
export function spireGeo(seed){const parts=[];for(let k=0;k<6;k++){const h=rnd(6,16),g=new THREE.ConeGeometry(rnd(.9,1.8),h,9,8);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+.35*(fbm3(x*.6+seed+k,y*.4,z*.6)-.5)*2;p.setX(i,x*f);p.setZ(i,z*f)}
  g.translate(0,h/2-.5,0);g.rotateZ(rnd(-.15,.15));g.translate(rnd(-3,3),0,rnd(-3,3));g.computeVertexNormals();parts.push([g,rockCol(seed+k)])}return merge(parts)}
export function ringGeo(seed){const g=new THREE.TorusGeometry(6,2,12,40);const p=g.attributes.position,cp=new THREE.Vector3(),v=new THREE.Vector3();
  for(let i=0;i<p.count;i++){v.set(p.getX(i),p.getY(i),p.getZ(i));const th=Math.atan2(v.y,v.x);cp.set(Math.cos(th)*6,Math.sin(th)*6,0);
    const f=1+.45*(fbm3(v.x*.3+seed,v.y*.3,v.z*.3)-.5)*2;v.sub(cp).multiplyScalar(f).add(cp);p.setXYZ(i,v.x,v.y,v.z)}
  g.translate(0,4.5,0);g.computeVertexNormals();return merge([[g,rockCol(seed)]])}
export function buildRuins(){
  const smat=seaLam({},'none',1),wmat=seaLam({side:THREE.DoubleSide},'none',1,true);
  let tx=JET.ox+DIR.x*(JET.len+40),tz=JET.oz+DIR.y*(JET.len+40);for(let k=0;k<40&&H(tx,tz)>-13;k++){tx+=DIR.x*4;tz+=DIR.y*4}
  const th=H(tx,tz),T=templeGeo(),ts=clamp((1.1-(th-1.2))/T.top,.6,1.5);
  addSea(T.geo,smat,tx,th-1.2,tz,Math.atan2(-DIR.x,-DIR.y),0,0,ts,260);SITES.push({x:tx,z:tz,r:16*ts,k:'temple'});
  const place1=(k,geo,mat,minR,maxR,minH,maxH,avoid,yo,sc,tilt,dist)=>{const s=seaSite(minR,maxR,minH,maxH,avoid);if(!s)return null;
    addSea(geo,mat,s.x,s.h+yo,s.z,Math.random()*6.3,tilt?rnd(-tilt,tilt):0,tilt?rnd(-tilt,tilt):0,sc,dist);SITES.push({x:s.x,z:s.z,r:avoid*.4,k});return s};
  place1('ruins',ruinedCityGeo(11),smat,170,300,-20,-12,70,-.4,1,0,260);
  for(let i=0;i<2;i++)place1('shrine',templeGeo().geo,smat,140,320,-16,-8,40,-1,rnd(.4,.55),.12,200);
  for(let i=0;i<2;i++)place1('city',cityGeo(),smat,160,340,-22,-12,50,-.3,1,0,200);
  for(let i=0;i<2;i++)place1('wheel',wheelGeo(i*4+2),smat,140,330,-20,-8,30,1.8,rnd(.9,1.3),.35,180);
  for(let i=0;i<4;i++){const s=place1('ship',shipGeo(i*5+1),wmat,150,400,-26,-12,40,1.5,rnd(.8,1.15),.35,200);
    if(s&&i===0){const cx=s.x+6,cz=s.z+3;addSea(chestGeo(),seaLam({},'none',1),cx,H(cx,cz)-.1,cz,Math.random()*6,0,0,1,80,false);
      const gm=new THREE.Mesh(new THREE.SphereGeometry(.9,12,8),new THREE.MeshBasicMaterial({color:'#ffd27a',transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));gm.position.set(cx+.2,H(cx,cz)+.5,cz+.4);scene.add(gm);SEAOBJ.push({m:gm,x:cx,z:cz,dist:80})}}
  const b=seaSite(160,380,-24,-12,45);if(b){const ry=Math.random()*6.3;addSea(shipGeo(31,1),wmat,b.x,b.h+1.3,b.z,ry,.1,.5,1,200);
    addSea(shipGeo(31,2),wmat,b.x+Math.cos(ry)*9+4,b.h+1.1,b.z-Math.sin(ry)*9+3,ry+.6,-.15,-.35,1,200);SITES.push({x:b.x,z:b.z,r:16,k:'ship'})}
}
export function buildReef(){
  const sea=o=>Object.assign({sea:true},o);
  const far=(x,z)=>!nearAny(x,z,SITES,4);
  const CC=['#ff7aa8','#ff9a4a','#b07aff','#ffd24a','#4ae0c8','#ff5a6e','#7ab0ff','#ffb6d0'];
  const cc=()=>C(CC[Math.random()*CC.length|0]).lerp(C('#ffffff'),rnd(0,.2));
  for(let v=0;v<3;v++){const pts=seaScatter(230,(x,z,h)=>h<-1.6&&h>-20&&reef(x,z)>.44&&far(x,z),60,330);
    plant([{geo:branchCoralGeo(v*3),mat:seaLam({},'coral'),shadow:false}],pts,sea({scale:()=>rnd(.6,1.7),color:cc,sink:.05,maxDist:110}))}
  for(let v=0;v<2;v++){const pts=seaScatter(220,(x,z,h)=>h<-1.8&&h>-22&&reef(x,z)>.4&&far(x,z),60,330);
    plant([{geo:brainGeo(v*9),mat:seaLam({},'none'),shadow:false}],pts,sea({scale:()=>rnd(.5,1.6),color:()=>C(['#e6d36a','#9fd38a','#e8a0b8','#c9a0e6','#f0b070'][Math.random()*5|0]),sink:.1,tilt:.3,maxDist:110}))}
  {const pts=seaScatter(220,(x,z,h)=>h<-2.5&&h>-18&&reef(x,z)>.46&&far(x,z),60,330);
    plant([{geo:tableGeo(2),mat:seaLam({},'coral'),shadow:false}],pts,sea({scale:()=>rnd(.6,1.5),color:cc,sink:.05,tilt:.25,maxDist:110}))}
  {const pts=seaScatter(380,(x,z,h)=>h<-2.5&&h>-22&&reef(x,z)>.42&&far(x,z),60,330);
    plant([{geo:merge([[new THREE.PlaneGeometry(2.2,2,1,4).translate(0,1,0),'#ffffff']]),mat:seaLam({map:FAN,alphaTest:.4,side:THREE.DoubleSide},'fan',1,true),shadow:false}],pts,
      sea({scale:()=>rnd(.6,1.6),color:()=>C(['#c24aff','#ff4a7a','#ff8a3a','#ffd04a'][Math.random()*4|0]),sink:0,tilt:.2,maxDist:100}))}
  {const pts=seaScatter(300,(x,z,h)=>h<-2&&h>-20&&reef(x,z)>.46&&far(x,z),60,330);
    plant([{geo:tubeGeo(4),mat:seaLam({side:THREE.DoubleSide},'coral'),shadow:false}],pts,sea({scale:()=>rnd(.6,1.4),color:()=>C(['#ffb34a','#ffe04a','#a67aff','#ff6aa0'][Math.random()*4|0]),sink:.05,maxDist:100}))}
  {const pts=seaScatter(650,(x,z,h)=>h<-9&&h>-30&&fbm(x*.02-9,z*.02+5,3)>.5&&far(x,z),30);
    plant([{geo:kelpGeo(),mat:seaLam({side:THREE.DoubleSide},'kelp',1,true),shadow:false}],pts,sea({scale:()=>rnd(.7,1.5),color:()=>jit('#7f9a3e',.2),sink:.1,maxDist:120}))}
  {const pts=seaScatter(2600,(x,z,h)=>h<-1.2&&h>-7&&fbm(x*.04+2,z*.04,3)>.45,20);
    plant([{geo:seagrassGeo(),mat:seaLam({side:THREE.DoubleSide},'kelp',.5,true),shadow:false}],pts,sea({scale:()=>rnd(.7,1.4),color:()=>jit('#6fae58',.18),sink:.05,maxDist:80}))}
  {const pts=seaScatter(240,(x,z,h)=>h<-2&&reef(x,z)<.5);
    plant([{geo:rockGeo(5.5,0),mat:seaLam({},'none')}],pts,sea({scale:()=>rnd(.8,3.6),tilt:.7,sink:.4,maxDist:160}))}
  const am=seaLam({},'none');
  const form=(k,fn,n,minR,maxR,minH,maxH,avoid,yo,s0,s1,dist)=>{for(let i=0;i<n;i++){const s=seaSite(minR,maxR,minH,maxH,avoid);if(s){addSea(fn(i),am,s.x,s.h+yo,s.z,Math.random()*6.3,0,0,rnd(s0,s1),dist);SITES.push({x:s.x,z:s.z,r:avoid*.35,k})}}};
  form('arch',i=>archGeo(i*3+1),6,140,420,-30,-9,30,0,.8,1.3,220);
  form('bridge',i=>{const g=archGeo(i*5+9);g.scale(1.8,.75,1);return g},2,180,420,-30,-12,40,0,1,1.2,260);
  form('ring',i=>ringGeo(i*7+3),2,150,420,-30,-10,30,-1,.9,1.2,220);
  form('stack',i=>stackGeo(i*7+2),8,150,435,-34,-12,22,-1,.8,1.4,240);
  form('mushroom',i=>mushroomGeo(i*5+4),6,150,430,-30,-10,22,-.5,.8,1.3,220);
  form('spires',i=>spireGeo(i*11+6),5,170,435,-34,-12,25,-.5,.9,1.4,240);
  const cr=[];SITES.forEach(s=>{if(['temple','city','ruins','shrine','arch','ring','wheel'].includes(s.k))for(let k=0;k<(s.k==='arch'?4:9);k++){const a=Math.random()*6.3,r=rnd(s.r*.6,s.r*1.3),x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r;cr.push([x,H(x,z),z])}});
  cr.push(...seaScatter(40,(x,z,h)=>h<-6&&reef(x,z)>.45));
  cr.push(...seaScatter(120,(x,z,h)=>h<-30&&h>-60,80,440));
  plant([{geo:crystalGeo(),mat:seaMat(new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#000000'}),'glow'),shadow:false}],cr,sea({scale:()=>rnd(.6,1.4),color:()=>C(['#5ff4ff','#b98cff','#ff8ad8','#7affc8'][Math.random()*4|0]),sink:.2,tilt:.3,maxDist:130}));
}
