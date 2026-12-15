import * as THREE from 'three';
import {C,DETAIL,clamp,fbm,fbm3,rnd,vn} from './util.js';
import {DIR,H} from './island.js';
import {nearAny,reef,seaLam,seaMat,seaScatter} from './materials.js';
import {JET} from './worldplan.js';
import {scene} from './scene.js';
import {Bx,chestGeo,cityGeo,pillar,shipGeo,stone,templeGeo} from './structures.js';
import {blob,jit,merge,plant} from './helpers.js';
import {FAN,archGeo,brainGeo,branchCoralGeo,crystalGeo,kelpGeo,rockCol,seagrassGeo,stackGeo,tableGeo,tubeGeo} from './life.js';
import {rockGeo} from './trees.js';

export const SITES=[];
export const SEAOBJ=[];
/* lowest and highest seabed under a round footprint */
export function footprint(x,z,fr){let lo=H(x,z),hi=lo;for(const f of[.45,1])for(let k=0;k<10;k++){const a=k/10*6.283+f,h=H(x+Math.cos(a)*fr*f,z+Math.sin(a)*fr*f);lo=Math.min(lo,h);hi=Math.max(hi,h)}return {lo,hi}}
export function seaSite(minR,maxR,minH,maxH,avoidR=40,fr=0){
  for(let pass=0;pass<3;pass++){const lim=fr?(fr*.12+1.5)*(1+pass*1.5):1e9;
    for(let t=0;t<2500;t++){const a=Math.random()*6.283,r=rnd(minR,maxR),x=Math.cos(a)*r,z=Math.sin(a)*r,h=H(x,z);
      if(!(h>minH&&h<maxH)||nearAny(x,z,SITES,avoidR)||Math.hypot(x-JET.ox,z-JET.oz)<30+fr)continue;
      if(!fr)return {x,z,h};const f=footprint(x,z,fr);if(f.hi-f.lo<lim&&f.lo>minH-6)return {x,z,h:f.lo,hi:f.hi}}}
  return null}
export function addSea(geo,mat,x,y,z,ry=0,rx=0,rz=0,s=1,dist=200,shadow=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ');if(Array.isArray(s))m.scale.set(...s);else m.scale.setScalar(s);
  m.castShadow=shadow;m.receiveShadow=true;scene.add(m);SEAOBJ.push({m,x,z,dist});return m}
export const RUINS=[];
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
  const smat=seaLam({},'stone',1),wmat=seaLam({side:THREE.DoubleSide},'none',1,true);
  let tx=JET.ox+DIR.x*(JET.len+40),tz=JET.oz+DIR.y*(JET.len+40);for(let k=0;k<60&&H(tx,tz)>-19;k++){tx+=DIR.x*4;tz+=DIR.y*4}
  const T=templeGeo(),tf=footprint(tx,tz,22),th=tf.lo,tsy=clamp((-1.6-(th-.6))/T.top,.7,1.35),tsx=Math.max(1.55,tsy);
  RUINS.push(addSea(T.geo,smat,tx,th-.6,tz,Math.atan2(-DIR.x,-DIR.y),0,0,[tsx,tsy,tsx],300));SITES.push({x:tx,z:tz,r:16*tsx,k:'temple',big:true});
  const place1=(k,geo,mat,minR,maxR,minH,maxH,avoid,yo,sc,tilt,dist,fr=0)=>{const s=seaSite(minR,maxR,minH,maxH,avoid,fr);if(!s)return null;
    const m=addSea(geo,mat,s.x,s.h+yo,s.z,Math.random()*6.3,tilt?rnd(-tilt,tilt):0,tilt?rnd(-tilt,tilt):0,sc,dist);if(mat===smat)RUINS.push(m);SITES.push({x:s.x,z:s.z,r:Math.max(avoid*.4,fr),k,big:fr>10});return s};
  place1('ruins',ruinedCityGeo(11),smat,170,330,-26,-14,90,-.5,[1.6,1.45,1.6],0,340,56);
  for(let i=0;i<2;i++){const sc=rnd(.62,.72);place1('shrine',templeGeo().geo,smat,140,340,-27,-17,50,-.5,[sc*1.25,sc,sc*1.25],.06,240,15*sc)}
  for(let i=0;i<2;i++)place1('city',cityGeo(),smat,160,360,-26,-15,60,-.4,[1.55,1.4,1.55],0,260,24);
  for(let i=0;i<2;i++)place1('wheel',wheelGeo(i*4+2),smat,140,330,-24,-10,30,2.6,rnd(1.3,1.7),.3,220,4);
  for(let i=0;i<4;i++){const s=place1('ship',shipGeo(i*5+1),wmat,150,400,-26,-12,40,1.3,rnd(.9,1.2),.3,220,9);
    if(s&&i===0){const cx=s.x+6,cz=s.z+3;addSea(chestGeo(),seaLam({},'none',1),cx,H(cx,cz)-.1,cz,Math.random()*6,0,0,1,80,false);
      const gm=new THREE.Mesh(new THREE.SphereGeometry(.9,12,8),new THREE.MeshBasicMaterial({color:'#ffd27a',transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));gm.position.set(cx+.2,H(cx,cz)+.5,cz+.4);scene.add(gm);SEAOBJ.push({m:gm,x:cx,z:cz,dist:80})}}
  const b=seaSite(160,380,-24,-12,45,12);if(b){const ry=Math.random()*6.3;addSea(shipGeo(31,1),wmat,b.x,b.h+1.3,b.z,ry,.1,.5,1,200);
    addSea(shipGeo(31,2),wmat,b.x+Math.cos(ry)*9+4,b.h+1.1,b.z-Math.sin(ry)*9+3,ry+.6,-.15,-.35,1,200);SITES.push({x:b.x,z:b.z,r:16,k:'ship'})}
}

/* ---- ruin dressing: algae tufts on ledges, drapes of weed over edges, kelp at the walls, fallen drums and statue heads ---- */
function hangGeo(){const parts=[];for(let k=0;k<6;k++){const L=rnd(.8,2.4),w=rnd(.1,.2),g=new THREE.PlaneGeometry(w,L,1,5).translate(rnd(-.45,.45),-L/2,rnd(-.08,.08));
  const q=g.attributes.position;for(let i=0;i<q.count;i++){const y=q.getY(i);q.setZ(i,q.getZ(i)+Math.sin(y*2.2+k)*.06-y*.07);q.setX(i,q.getX(i)*(1+y*.12))}
  g.computeVertexNormals();parts.push([g,'#ffffff'])}return merge(parts)}
function drumGeo(seed){const g=new THREE.CylinderGeometry(.62,.62,rnd(.7,1.3),18,3);const q=g.attributes.position;
  for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),r=Math.hypot(q.getX(i),q.getZ(i));if(r>.1){const f=1-.07*Math.pow(Math.abs(Math.sin(a*9)),.5)-(q.getY(i)>0?.12*vn(a*2+seed,0):0);q.setX(i,q.getX(i)*f);q.setZ(i,q.getZ(i)*f)}
    if(q.getY(i)>0)q.setY(i,q.getY(i)-.25*vn(q.getX(i)*2+seed,q.getZ(i)*2))}
  g.computeVertexNormals();return merge([[g,stone(seed)]])}
function headGeo(seed){const P=[],S=stone(seed);
  const h=blob(1.6,0,2,0,1.32,seed,.04,22,16);const q=h.attributes.position;for(let i=0;i<q.count;i++){if(q.getZ(i)>0)q.setZ(i,q.getZ(i)*.82)}h.computeVertexNormals();P.push([h,S]);
  P.push([Bx(.42,1.2,.5,0,1.75,1.2,-.25),S],[Bx(2.2,.32,.45,0,2.55,1.15),S],[Bx(1.1,.22,.3,0,.9,1.25),S]);         // nose, brow, lips
  for(const s of[-1,1])P.push([Bx(.75,.18,.2,s*.62,2.25,1.27),'#4a463c'],[Bx(.35,1.5,.4,s*1.55,1.95,.1),S]);        // closed eyes, long ears
  for(let i=0;i<4;i++){const r=1.25-i*.24;P.push([new THREE.CylinderGeometry(r*.85,r,.55,16).translate(0,3.9+i*.55,0),S])}
  P.push([blob(.32,0,6.3,0,1.3,seed+1,.05,10,8),S]);
  for(let k=0;k<8;k++){const a=k/8*6.283;P.push([blob(.22,Math.cos(a)*1.25,3.95,Math.sin(a)*1.25,1.4,k,.05,8,6),S])}
  return merge(P)}
export function dressRuins(){
  if(!RUINS.length)return;
  const rc=new THREE.Raycaster(),dn=new THREE.Vector3(0,-1,0),o=new THREE.Vector3();
  const tops=[],hangs=[],kelpPts=[],rub=[],heads=[];
  const hit=(x,y,z,far)=>{o.set(x,y,z);rc.set(o,dn);rc.far=far;const r=rc.intersectObjects(RUINS,false);return r[0]||null};
  for(const m of RUINS){m.updateMatrixWorld(true);m.geometry.computeBoundingSphere()}
  for(const m of RUINS){const bs=m.geometry.boundingSphere,s=Math.max(m.scale.x,m.scale.z),R=bs.radius*s*.85,cx=m.position.x,cz=m.position.z,top=m.position.y+(bs.center.y+bs.radius)*m.scale.y+2;
    const n=Math.round(Math.min(160,R*3.2)*DETAIL);
    for(let i=0;i<n;i++){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*R,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
      const h=hit(x,top,z,top-H(x,z)+1);if(!h)continue;const ny=h.face?h.face.normal.clone().transformDirection(m.matrixWorld).y:1;
      if(ny<.7||h.point.y<H(x,z)+.6)continue;
      tops.push([h.point.x,h.point.y,h.point.z]);
      if(Math.random()<.55)for(let k=0;k<4;k++){const b=k*1.571+Math.random()*.6,dx=Math.cos(b),dz=Math.sin(b),ex=x+dx*.7,ez=z+dz*.7;
        const h2=hit(ex,h.point.y+.3,ez,40);const below=h2?h2.point.y:H(ex,ez);
        if(h.point.y-below>1.8){hangs.push([[x+dx*.42,h.point.y+.02,z+dz*.42],Math.atan2(dx,dz)]);break}}}
    for(let i=0;i<Math.round(R*1.1);i++){const a=Math.random()*6.283,r=R*rnd(.55,1.15),x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
      if(!hit(x,H(x,z)+30,z,30.2))(Math.random()<.6?kelpPts:rub).push([x,H(x,z),z])}}
  plant([{geo:seagrassGeo(),mat:seaLam({side:THREE.DoubleSide},'kelp',.6,true),shadow:false}],tops,{sea:true,scale:()=>rnd(.6,1.3),color:()=>jit('#7fae4a',.2),sink:.02,maxDist:120});
  const tp=tops.filter(()=>Math.random()<.18);
  plant([{geo:brainGeo(17),mat:seaLam({},'brain'),shadow:false}],tp,{sea:true,scale:()=>rnd(.18,.4),color:()=>C(['#e8a0b8','#9fd38a','#c9a0e6','#f0b070'][Math.random()*4|0]),sink:.05,maxDist:90});
  {const hm=seaLam({side:THREE.DoubleSide},'kelp',.25,true),hg=hangGeo();
    plant([{geo:hg,mat:hm,shadow:false}],hangs.map(h=>h[0]),{sea:true,yaw:p=>{const f=hangs.find(h=>h[0]===p);return f?f[1]:0},scale:()=>rnd(.8,1.4),color:()=>jit('#5f8a3a',.25),sink:0,maxDist:110})}
  plant([{geo:kelpGeo(),mat:seaLam({side:THREE.DoubleSide},'kelp',1,true),shadow:false}],kelpPts,{sea:true,scale:()=>rnd(.5,1.1),color:()=>jit('#7f9a3e',.2),sink:.1,maxDist:130});
  plant([{geo:drumGeo(3),mat:seaLam({},'stone'),shadow:true}],rub,{sea:true,scale:()=>rnd(.8,1.6),tilt:2.4,color:()=>C('#c2ad8a').lerp(C('#8f8775'),Math.random()*.6),sink:.25,maxDist:150});
  /* giant fallen heads, half sunk in the sand beside the two largest sites */
  const big=SITES.filter(s=>s.big).slice(0,3);let i=0;
  for(const s of big){const a=Math.random()*6.283,r=s.r*.95+6,x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r,f=footprint(x,z,4);
    addSea(headGeo(i*7+5),seaLam({},'stone',1),x,f.lo-1.1,z,Math.random()*6.3,rnd(-.5,.5),rnd(.35,.75)*(Math.random()<.5?-1:1),rnd(1.4,1.9),220);i++}
}
export function buildReef(){
  const sea=o=>Object.assign({sea:true},o);
  const far=(x,z)=>!nearAny(x,z,SITES,4);
  const CC=['#ff7aa8','#ff9a4a','#b07aff','#ffd24a','#4ae0c8','#ff5a6e','#7ab0ff','#ffb6d0'];
  const cc=()=>C(CC[Math.random()*CC.length|0]).lerp(C('#ffffff'),rnd(0,.2));
  for(let v=0;v<3;v++){const pts=seaScatter(230,(x,z,h)=>h<-1.6&&h>-20&&reef(x,z)>.44&&far(x,z),60,330);
    plant([{geo:branchCoralGeo(v*3),mat:seaLam({},'coral'),shadow:false}],pts,sea({scale:()=>rnd(.6,1.7),color:cc,sink:.05,maxDist:110}))}
  for(let v=0;v<2;v++){const pts=seaScatter(220,(x,z,h)=>h<-1.8&&h>-22&&reef(x,z)>.4&&far(x,z),60,330);
    plant([{geo:brainGeo(v*9),mat:seaLam({},'brain'),shadow:false}],pts,sea({scale:()=>rnd(.5,1.6),color:()=>C(['#e6d36a','#9fd38a','#e8a0b8','#c9a0e6','#f0b070'][Math.random()*5|0]),sink:.1,tilt:.3,maxDist:110}))}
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
  const form=(k,fn,n,minR,maxR,minH,maxH,avoid,yo,s0,s1,dist)=>{for(let i=0;i<n;i++){const s=seaSite(minR,maxR,minH,maxH,avoid,avoid*.2);if(s){addSea(fn(i),am,s.x,s.h+yo,s.z,Math.random()*6.3,0,0,rnd(s0,s1),dist);SITES.push({x:s.x,z:s.z,r:avoid*.35,k})}}};
  form('arch',i=>archGeo(i*3+1),6,140,420,-30,-9,30,0,.8,1.3,220);
  form('bridge',i=>{const g=archGeo(i*5+9);g.scale(1.8,.75,1);return g},2,180,420,-30,-12,40,0,1,1.2,260);
  form('ring',i=>ringGeo(i*7+3),2,150,420,-30,-10,30,-1,.9,1.2,220);
  form('stack',i=>stackGeo(i*7+2),8,150,435,-34,-12,22,-1,.8,1.4,240);
  form('mushroom',i=>mushroomGeo(i*5+4),6,150,430,-30,-10,22,-.5,.8,1.3,220);
  form('spires',i=>spireGeo(i*11+6),5,170,435,-34,-12,25,-.5,.9,1.4,240);
  dressRuins();
  const cr=[];SITES.forEach(s=>{if(['temple','city','ruins','shrine','arch','ring','wheel'].includes(s.k))for(let k=0;k<(s.k==='arch'?4:9);k++){const a=Math.random()*6.3,r=rnd(s.r*.6,s.r*1.3),x=s.x+Math.cos(a)*r,z=s.z+Math.sin(a)*r;cr.push([x,H(x,z),z])}});
  cr.push(...seaScatter(40,(x,z,h)=>h<-6&&reef(x,z)>.45));
  cr.push(...seaScatter(120,(x,z,h)=>h<-30&&h>-60,80,440));
  plant([{geo:crystalGeo(),mat:seaMat(new THREE.MeshLambertMaterial({vertexColors:true,emissive:'#000000'}),'glow'),shadow:false}],cr,sea({scale:()=>rnd(.6,1.4),color:()=>C(['#5ff4ff','#b98cff','#ff8ad8','#7affc8'][Math.random()*4|0]),sink:.2,tilt:.3,maxDist:130}));
}
