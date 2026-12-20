/* The player character: "Animated Stylized Character - Rogue Warrior" by Karthik Naidu (CC BY 4.0).
   Idle, walk, jog, sprint, swim, tread water and the jump are motion capture from Quaternius' Universal
   Animation Library (CC0), retargeted to this skeleton by tools/retarget.js into hero_anims.json.
   Falling, diving, riding Nila, the scooter and the glider are posed here from limb directions.
   Directions are in the character's own frame: +x his left, +y up, +z forward. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {scene,camera} from './scene.js';
import {pl,started} from './player.js';
import {gear,GRIPS} from './gear.js';
import {ride,riderFrame} from './dragon.js';
import {pushOut,surfaceBelow} from './solids.js';
import {groundH} from './terrain.js';
import {clamp} from './util.js';

const EYE=1.68;
/* first person: fragments of his own body within FADE.r of the camera are dropped (collar, shoulders) */
const FADE={c:{value:new THREE.Vector3()},r:{value:0}};   // the camera height above the feet when standing
export const HERO={ready:false,loading:null,view:'first',state:'',bones:{},act:{}};
try{if(localStorage.getItem('wl.view')==='third')HERO.view='third'}catch(e){}
const holder=new THREE.Group(),tilt=new THREE.Group();holder.add(tilt);holder.visible=false;
let model=null,mixer=null,cur=null,eyeRest=new THREE.Vector3(),hipsRest=new THREE.Vector3(),headBone=null;

export function loadHero(){if(HERO.loading)return HERO.loading;
  HERO.loading=new Promise(res=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);
    l.load('./hero.glb',g=>{try{setup(g)}catch(e){console.error('hero',e)}res()},undefined,e=>{console.error('hero load',e);res()})});
  return HERO.loading}

/* ---------- posing: aim each limb along a direction, top down, then read back the local rotations ---------- */
const B=HERO.bones,REST=new Map();
const _a=new THREE.Vector3(),_c=new THREE.Vector3(),_d=new THREE.Vector3(),_pq=new THREE.Quaternion(),_wq=new THREE.Quaternion(),_q=new THREE.Quaternion(),_e=new THREE.Euler();
function worldRot(b,q){b.parent.getWorldQuaternion(_pq);b.getWorldQuaternion(_wq);_wq.premultiply(q);b.quaternion.copy(_pq.invert().multiply(_wq));b.updateMatrixWorld(true)}
function turn(b,r){if(!r)return;_q.setFromEuler(_e.set(r[0],r[1]||0,r[2]||0));worldRot(b,_q)}
function aim(b,child,dir){if(!dir)return;b.getWorldPosition(_a);child.getWorldPosition(_c);_c.sub(_a).normalize();_d.set(dir[0],dir[1],dir[2]).normalize();
  _q.setFromUnitVectors(_c,_d);worldRot(b,_q)}
const SIDES=[['Left',1],['Right',-1]];
const mir=(v,s)=>v&&[v[0]*s,v[1],v[2]];
/* pose spec: {hips:{p:[x,y,z] metres, r:[x,y,z]}, spine:[x,y,z], head:[x,y,z],
   L:{arm:[upper,fore,hand], leg:[thigh,shin,foot]}, R:{...}} — R defaults to a mirror of L */
function applyPose(P){for(const [b,r] of REST){b.quaternion.copy(r.q);b.position.copy(r.p)}model.updateMatrixWorld(true);
  const h=B.Hips;if(P.hips&&P.hips.p){h.getWorldPosition(_a);_a.x+=P.hips.p[0];_a.y+=P.hips.p[1];_a.z+=P.hips.p[2];h.position.copy(h.parent.worldToLocal(_a));h.updateMatrixWorld(true)}
  if(P.hips)turn(h,P.hips.r);
  if(P.spine)for(const n of ['Spine','Spine1','Spine2'])turn(B[n],P.spine.map(v=>v/3));
  if(P.head){turn(B.Neck,P.head.map(v=>v/2));turn(B.Head,P.head.map(v=>v/2))}
  for(const [S,s] of SIDES){const k=S==='Left'?'L':'R',side=P[k]||(P.L?{arm:P.L.arm&&P.L.arm.map(v=>mir(v,-1)),leg:P.L.leg&&P.L.leg.map(v=>mir(v,-1))}:null);if(!side)continue;
    if(side.arm){aim(B[S+'Arm'],B[S+'ForeArm'],side.arm[0]);aim(B[S+'ForeArm'],B[S+'Hand'],side.arm[1]);if(side.arm[2]&&B[S+'HandMiddle1'])aim(B[S+'Hand'],B[S+'HandMiddle1'],side.arm[2])}
    if(side.leg){aim(B[S+'UpLeg'],B[S+'Leg'],side.leg[0]);aim(B[S+'Leg'],B[S+'Foot'],side.leg[1]);
      aim(B[S+'Foot'],B[S+'ToeBase'],side.leg[2]||[0,-.25,1])}}}
const TRACKED=['Hips','Spine','Spine1','Spine2','Neck','Head',...['Left','Right'].flatMap(S=>['Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'].map(n=>S+n))];
function makeClip(name,keys,loop=true){const times=keys.map(k=>k[0]),tr=[];
  const vals={};for(const n of TRACKED)if(B[n])vals[n]=[];const hp=[];
  for(const [,P] of keys){applyPose(P);for(const n in vals){const q=B[n].quaternion,a=vals[n];
      if(a.length>=4&&q.x*a[a.length-4]+q.y*a[a.length-3]+q.z*a[a.length-2]+q.w*a[a.length-1]<0)a.push(-q.x,-q.y,-q.z,-q.w);else a.push(q.x,q.y,q.z,q.w)}
    hp.push(B.Hips.position.x,B.Hips.position.y,B.Hips.position.z)}
  for(const n in vals)tr.push(new THREE.QuaternionKeyframeTrack(B[n].name+'.quaternion',times,vals[n]));
  tr.push(new THREE.VectorKeyframeTrack(B.Hips.name+'.position',times,hp));
  const c=new THREE.AnimationClip(name,times[times.length-1],tr);c.loopMode=loop;return c}

/* ---------- the poses ---------- */
const ARMS_DOWN={arm:[[.22,-.97,.05],[.12,-.97,.2]]},LEGS_STAND={leg:[[.05,-1,0],[.02,-1,-.03]]};
const STAND={L:{...ARMS_DOWN,...LEGS_STAND}};
function clips(){const C=[];
  /* jump: crouch, spring up with the arms swinging forward, tuck one knee at the top, open out to fall */
  C.push(makeClip('jump',[
    [0,{hips:{p:[0,-.2,0],r:[.3,0,0]},spine:[.12,0,0],head:[-.3,0,0],L:{arm:[[.25,-.55,-.8],[.1,-.6,-.75]],leg:[[.14,-.62,.77],[0,-.84,-.55]]}}],
    [.16,{hips:{p:[0,.04,0],r:[.08,0,0]},spine:[-.05,0,0],L:{arm:[[.3,.65,.7],[.1,.85,.5]],leg:[[.07,-.99,-.12],[0,-.97,-.22],[0,-.85,.5]]}}],
    [.42,{hips:{p:[0,.06,0],r:[.12,0,0]},spine:[.05,0,0],head:[-.1,0,0],L:{arm:[[.8,.45,.35],[.55,.65,.5]],leg:[[.14,-.3,.95],[0,-.96,-.25]]},R:{arm:[[-.8,.4,.25],[-.6,.6,.45]],leg:[[-.1,-.82,.55],[0,-.9,-.42]]}}],
    [.8,{hips:{p:[0,0,0],r:[-.08,0,0]},L:{arm:[[.85,.28,.12],[.7,.5,.1]],leg:[[.12,-.84,.45],[0,-.95,-.28]]},R:{arm:[[-.85,.25,.12],[-.7,.48,.1]],leg:[[-.1,-.95,.2],[0,-.96,-.2]]}}]],false));
  /* falling: arms spread for balance, legs pedalling slowly */
  const fa=(a,b)=>({hips:{r:[-.12,0,0]},spine:[-.08,0,0],L:{arm:[[.88,.3+a*.12,.12],[.62,.62+a*.12,.15]],leg:[[.12,-.82+a*.1,.5-a*.2],[0,-.92,-.35]]},R:{arm:[[-.88,.3-a*.1,.12],[-.62,.62-a*.1,.15]],leg:[[-.12,-.92-a*.05,.25+a*.2],[0,-.95,-.25]]}});
  C.push(makeClip('fall',[[0,fa(1)],[.6,fa(-1)],[1.2,fa(1)]]));
  /* landing: soak it up in the knees and stand */
  C.push(makeClip('land',[[0,{hips:{p:[0,-.24,0],r:[.32,0,0]},spine:[.15,0,0],head:[-.35,0,0],L:{arm:[[.4,-.6,.6],[.2,-.4,.9]],leg:[[.15,-.6,.79],[0,-.82,-.57]]}}],
    [.12,{hips:{p:[0,-.16,0],r:[.22,0,0]},spine:[.1,0,0],head:[-.25,0,0],L:{arm:[[.32,-.75,.45],[.15,-.6,.75]],leg:[[.12,-.75,.65],[0,-.9,-.45]]}}],
    [.4,STAND]],false));
  /* treading water: upright, hands sculling side to side, legs cycling */
  const tr=(a)=>({spine:[.08,0,0],head:[-.1,0,0],L:{arm:[[.8,-.35,.45],[.35+a*.45,-.15,.85-a*.35]],leg:[[.12,-.82+a*.12,.5+a*.2],[0,-.85,-.5]]},R:{arm:[[-.8,-.35,.45],[-.35-a*.45,-.15,.85-a*.35]],leg:[[-.12,-.82-a*.12,.5-a*.2],[0,-.85,-.5]]}});
  C.push(makeClip('tread',[[0,tr(1)],[.75,tr(-1)],[1.5,tr(1)]]));
  /* breaststroke, posed upright (the body is tilted forward in the water): glide, pull, hands in, kick */
  const bs=head=>[[0,{head,L:{arm:[[.12,.98,.12],[.08,.99,.06],[.05,1,.1]],leg:[[.08,-1,-.02],[.04,-1,-.05],[.02,-1,-.15]]}}],
    [.38,{head,L:{arm:[[.72,.5,.48],[.5,.25,.83]],leg:[[.1,-1,.0],[.05,-1,-.05],[.02,-1,-.15]]}}],
    [.62,{head,spine:[.12,0,0],L:{arm:[[.6,-.1,.8],[-.55,.55,.62]],leg:[[.42,-.72,.55],[.2,-.35,-.92],[.3,-.2,-.9]]}}],
    [.9,{head,L:{arm:[[.18,.95,.25],[.1,.98,.15]],leg:[[.32,-.94,.08],[.22,-.97,-.05],[.1,-.9,-.4]]}}],
    [1.3,{head,L:{arm:[[.12,.98,.12],[.08,.99,.06],[.05,1,.1]],leg:[[.08,-1,-.02],[.04,-1,-.05],[.02,-1,-.15]]}}]];
  C.push(makeClip('swim',bs([-.85,0,0])));
  C.push(makeClip('dive',bs([-.5,0,0]).map(([t,p])=>[t*1.25,p])));
  /* hanging under the glider: hands up on the risers, legs together and a little forward */
  const gl=a=>({hips:{r:[-.05,0,a*.04]},head:[-.1,0,0],L:{arm:[[.32,.94,-.05],[.05,.99,.05]],leg:[[.05,-.9+a*.03,.42+a*.04],[0,-.94,-.3]]},R:{arm:[[-.32,.94,-.05],[-.05,.99,.05]],leg:[[-.05,-.9-a*.03,.42-a*.04],[0,-.94,-.3]]}});
  C.push(makeClip('glide',[[0,gl(1)],[1.1,gl(-1)],[2.2,gl(1)]]));
  /* riding Nila: astride, knees gripping, leaning into the flight, hands on the spines in front */
  const rd=a=>({hips:{r:[.12,0,0]},spine:[.22+a*.05,0,0],head:[-.32-a*.04,0,0],L:{arm:[[.3,-.45,.84],[.08,-.5,.86]],leg:[[.55,-.3,.78],[.25,-.88,-.4],[.1,-.5,.85]]}});
  C.push(makeClip('ride',[[0,rd(1)],[.7,rd(-1)],[1.4,rd(1)]]));
  /* on the scooter: posed upright, tilted face-down in the water; arms out to the grips, a slow flutter kick */
  const sc=a=>({head:[-.95,0,0],L:{arm:[[.3,.86,.42],[.1,.88,.46]],leg:[[.07,-.99,.06+a*.14],[.04,-.98,-.12-a*.1],[.02,-.9,-.35]]},R:{arm:[[-.3,.86,.42],[-.1,.88,.46]],leg:[[-.07,-.99,.06-a*.14],[-.04,-.98,-.12+a*.1],[-.02,-.9,-.35]]}});
  C.push(makeClip('scoot',[[0,sc(1)],[.45,sc(-1)],[.9,sc(1)]]));
  return C}

function setup(g){model=g.scene;scene.add(holder);tilt.add(model);
  model.traverse(o=>{if(o.isBone){const m=o.name.match(/mixamorig:?([A-Za-z0-9]+?)_\d+$/);if(m&&!B[m[1]])B[m[1]]=o}
    if(o.isMesh){const om=o.material;o.material=new THREE.MeshLambertMaterial({map:om.map,emissive:'#ffffff',emissiveMap:om.map,emissiveIntensity:.22,side:THREE.DoubleSide});
      o.material.onBeforeCompile=sh=>{sh.uniforms.uFadeC=FADE.c;sh.uniforms.uFadeR=FADE.r;
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vHW;').replace('#include <project_vertex>','#include <project_vertex>\nvHW=(modelMatrix*vec4(transformed,1.)).xyz;');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vHW;uniform vec3 uFadeC;uniform float uFadeR;').replace('void main() {','void main() {\nif(uFadeR>0.&&distance(vHW,uFadeC)<uFadeR)discard;')};if(om.map)om.map.colorSpace=THREE.NoColorSpace;
      o.castShadow=true;o.receiveShadow=false;o.frustumCulled=false}});
  model.updateMatrixWorld(true);B.Head.getWorldPosition(_a);const S=EYE/(_a.y+.0075);model.scale.setScalar(S);model.updateMatrixWorld(true);
  model.traverse(o=>{if(o.isBone)REST.set(o,{q:o.quaternion.clone(),p:o.position.clone()})});
  B.Head.getWorldPosition(eyeRest);eyeRest.y=EYE;eyeRest.z+=.06;B.Hips.getWorldPosition(hipsRest);headBone=B.Head;
  mixer=new THREE.AnimationMixer(model);
  for(const c of g.animations){const n=c.name.split('|').pop().toLowerCase();if(n==='attack')continue;HERO.act[n]=mixer.clipAction(c)}
  for(const c of clips()){const a=mixer.clipAction(c);if(!c.loopMode){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true}HERO.act[c.name]=a}
  for(const [b,r] of REST){b.quaternion.copy(r.q);b.position.copy(r.p)}
  swordToBack();buildSaddle();
  HERO.holder=holder;HERO.ready=true;play('idle',0);
  fetch('./hero_anims.json').then(r=>r.json()).then(j=>{HERO.speed=j.speed;for(const c of j.clips){const clip=THREE.AnimationClip.parse(c);
      const a=mixer.clipAction(clip);if(/^(jumpStart|land)$/.test(clip.name)){a.setLoop(THREE.LoopOnce,1);a.clampWhenFinished=true}
      const old=HERO.act[clip.name];HERO.act[clip.name]=a;if(old&&cur===old){HERO.state='';play(clip.name,.2)}}HERO.mocap=true}).catch(e=>console.error('hero anims',e))}

/* the sword goes on his back, hilt up over the right shoulder, blade flat against the back */
function swordToBack(){const sw=model.getObjectByName('Sword');if(!sw)return;let mesh=null;sw.traverse(o=>{if(o.isMesh&&!mesh)mesh=o});if(!mesh)return;
  model.updateMatrixWorld(true);mesh.geometry.computeBoundingBox();const bb=mesh.geometry.boundingBox,sz=bb.getSize(new THREE.Vector3()),ctr=bb.getCenter(new THREE.Vector3());
  const ax=['x','y','z'],li=ax.reduce((m,k)=>sz[k]>sz[m]?k:m,'x'),ti=ax.reduce((m,k)=>sz[k]<sz[m]?k:m,'x');
  const L=new THREE.Vector3(),Tn=new THREE.Vector3();L[li]=1;Tn[ti]=1;
  const e1=ctr.clone(),e2=ctr.clone();e1[li]=bb.max[li];e2[li]=bb.min[li];e1.applyMatrix4(mesh.matrixWorld);e2.applyMatrix4(mesh.matrixWorld);
  const hand=B.RightHand.getWorldPosition(new THREE.Vector3()),hilt=e1.distanceTo(hand)<e2.distanceTo(hand)?e1:e2,tip=hilt===e1?e2:e1;
  const cur=tip.clone().sub(hilt).normalize(),want=new THREE.Vector3(.42,-.9,-.08).normalize();
  const q=new THREE.Quaternion().setFromUnitVectors(cur,want);
  const flat=Tn.clone().transformDirection(mesh.matrixWorld).applyQuaternion(q);flat.addScaledVector(want,-flat.dot(want)).normalize();
  const fz=new THREE.Vector3(0,0,1).addScaledVector(want,-want.z).normalize();const ang=Math.atan2(new THREE.Vector3().crossVectors(flat,fz).dot(want),flat.dot(fz));
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(want,ang));
  const wq=sw.getWorldQuaternion(new THREE.Quaternion()).premultiply(q),wp=sw.getWorldPosition(new THREE.Vector3());
  const mid=hilt.clone().add(tip).multiplyScalar(.5),off=wp.clone().sub(mid).applyQuaternion(q);
  const back=B.Spine2.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,-.08,-.2));
  sw.position.copy(sw.parent.worldToLocal(back.add(off)));sw.quaternion.copy(sw.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(wq));
  B.Spine2.attach(sw);HERO.sword=sw}

function play(n,fade=.2){const a=HERO.act[n];if(!a||HERO.state===n)return;const prev=cur;HERO.state=n;cur=a;
  a.enabled=true;a.reset();if(n==='jumpStart'&&HERO.mocap)a.time=.03;a.setEffectiveTimeScale(1);a.setEffectiveWeight(1);a.play();if(prev&&fade>0)prev.crossFadeTo(a,fade,false);else if(prev)prev.stop()}

/* ---------- the saddle on Nila: leather seat with pommel and cantle, a blanket over her back, stirrups ---------- */
const saddle=new THREE.Group();saddle.visible=false;const SADDLE={L:new THREE.Object3D(),R:new THREE.Object3D(),FL:new THREE.Object3D(),FR:new THREE.Object3D()};
function buildSaddle(){const leather=new THREE.MeshLambertMaterial({color:'#5b3421'}),dark=new THREE.MeshLambertMaterial({color:'#2e1a12'}),
    gold=new THREE.MeshLambertMaterial({color:'#d9a93a',emissive:'#3a2508'}),cloth=new THREE.MeshLambertMaterial({color:'#7c1419',side:THREE.DoubleSide});
  const add=(g,m,x,y,z,rx=0,ry=0,rz=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);o.castShadow=true;saddle.add(o);return o};
  /* blanket draped over the back, gold edge */
  add(new THREE.CylinderGeometry(.78,.78,1.4,20,1,true,-1.2,2.4).rotateX(Math.PI/2).rotateZ(Math.PI/2),cloth,0,-.9,0);
  for(const e of[-1,1])add(new THREE.CylinderGeometry(.8,.8,.07,20,1,true,-1.2,2.4).rotateX(Math.PI/2).rotateZ(Math.PI/2),gold,0,-.9,e*.69);
  /* seat: a dished leather pad, a raised pommel in front with a horn, a curved cantle behind */
  add(new THREE.SphereGeometry(.5,16,8,0,Math.PI*2,Math.PI*.55,Math.PI*.45).scale(.62,.6,.95),leather,0,.18,0);
  add(new THREE.BoxGeometry(.5,.08,.9),leather,0,-.08,0);
  add(new THREE.CylinderGeometry(.05,.07,.34,10),dark,0,.1,.42,.25);
  add(new THREE.SphereGeometry(.075,10,8),gold,0,.29,.46);
  add(new THREE.TorusGeometry(.21,.05,6,16,Math.PI).rotateZ(0),leather,0,.02,-.4,0,0,0);
  add(new THREE.BoxGeometry(.46,.3,.07),leather,0,.1,-.43,-.25);
  /* stirrups hanging on straps */
  for(const sx of[-1,1]){add(new THREE.BoxGeometry(.04,.62,.05),dark,sx*.33,-.36,.12,0,0,sx*-.12);
    add(new THREE.TorusGeometry(.08,.016,6,12).rotateY(Math.PI/2),gold,sx*.37,-.7,.12)}
  /* where the hands hold (each side of the pommel) and where the feet rest */
  SADDLE.R.position.set(-.09,.22,.42);SADDLE.L.position.set(.09,.22,.42);SADDLE.FR.position.set(-.37,-.66,.16);SADDLE.FL.position.set(.37,-.66,.16);
  saddle.add(SADDLE.L,SADDLE.R,SADDLE.FL,SADDLE.FR);scene.add(saddle)}

/* ---------- two-bone IK: put a hand (or foot) on a target, elbow (or knee) bent toward a pole ---------- */
const _ia=new THREE.Vector3(),_ib=new THREE.Vector3(),_ic=new THREE.Vector3(),_it=new THREE.Vector3(),_id=new THREE.Vector3(),_ip=new THREE.Vector3(),_ie=new THREE.Vector3();
function aimW(b,child,dir){b.getWorldPosition(_a);child.getWorldPosition(_c);_c.sub(_a).normalize();_q.setFromUnitVectors(_c,_d.copy(dir).normalize());worldRot(b,_q)}
function ik(up,lo,end,target,pole,w=1){up.getWorldPosition(_ia);lo.getWorldPosition(_ib);end.getWorldPosition(_ic);
  const l1=_ia.distanceTo(_ib),l2=_ib.distanceTo(_ic);_it.copy(target);if(w<1)_it.lerp(_ic,1-w);
  _id.copy(_it).sub(_ia);const d=clamp(_id.length(),.05,l1+l2-.002);_id.normalize();
  const ca=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),sa=Math.sqrt(1-ca*ca);
  _ip.copy(pole).sub(_ia);_ip.addScaledVector(_id,-_ip.dot(_id)).normalize();
  _ie.copy(_ia).addScaledVector(_id,l1*ca).addScaledVector(_ip,l1*sa);
  aimW(up,lo,_ie.clone().sub(_ia));lo.getWorldPosition(_ib);aimW(lo,end,_it.clone().sub(_ib))}
/* a point in the character's own frame (x his left, y up, z forward) relative to a bone, in world space */
const _hq=new THREE.Quaternion();
function charPt(bone,x,y,z,out){holder.getWorldQuaternion(_hq);bone.getWorldPosition(out);return out.add(_ie.set(x,y,z).applyQuaternion(_hq))}
function charDir(x,y,z,out){holder.getWorldQuaternion(_hq);return out.set(x,y,z).applyQuaternion(_hq)}

/* ---------- each frame ---------- */
const last={x:0,y:0,z:0},rf={p:new THREE.Vector3(),q:new THREE.Quaternion()},qY=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI);
let face=0,air=0,jumpT=9,wasGround=true,spd=0,tiltX=0,headHidden=false,fallV=0;
const _g1=new THREE.Vector3(),_g2=new THREE.Vector3(),_pole=new THREE.Vector3(),_hp=new THREE.Vector3();
export function toggleHeroView(){HERO.view=HERO.view==='first'?'third':'first';try{localStorage.setItem('wl.view',HERO.view)}catch(e){}return HERO.view}
export function updateHero(dt){if(!HERO.ready)return;
  holder.visible=started||!!window.__heroShow;
  const vx=(pl.x-last.x)/Math.max(dt,1e-3),vz=(pl.z-last.z)/Math.max(dt,1e-3),vy=(pl.y-last.y)/Math.max(dt,1e-3);last.x=pl.x;last.y=pl.y;last.z=pl.z;
  const hs=Math.hypot(vx,vz);spd+=(Math.min(hs,30)-spd)*Math.min(1,dt*8);
  const first=HERO.view==='first'&&!ride.on,moving=spd>.6,M=HERO.mocap;
  /* which way the body faces: the look direction in first person, the travel direction in third */
  let want=pl.yaw+Math.PI;if(!first&&!ride.on&&moving&&!gear.glide&&!gear.scoot)want=Math.atan2(vx,vz);
  let d=want-face;d=Math.atan2(Math.sin(d),Math.cos(d));face+=d*Math.min(1,dt*(first?30:9));
  /* pick the state */
  let st='idle',anchor='eye',tx=0,yOff=0;
  if(ride.on){st=M&&HERO.act.sit?'sit':'ride';anchor='seat'}
  else if(gear.glide){st=M&&HERO.act.hang?'hang':'glide';tx=.06;yOff=M?-.1:0}
  else if(pl.swim){const deep=pl.y<(pl.surf??.35)-.55;
    if(gear.scoot){st='scoot';tx=clamp(1.38-pl.pitch,.3,2.6);yOff=-.12}
    else if(M){/* the captured swim and tread are placed relative to the water line */
      anchor='water';st=moving?'swim':'tread';if(deep){tx=moving?clamp(-pl.pitch,-1.3,1.3):0;yOff=pl.y-(pl.surf??.35)-.1}}
    else if(deep){st=moving?'dive':'tread';tx=moving?clamp(1.4-pl.pitch,.25,2.7):.15;yOff=moving?-.25:0}
    else{st=moving?'swim':'tread';tx=moving?1.2:.1;yOff=moving?-.22:0}}
  else{if(!pl.ground)fallV=Math.min(fallV,vy);
    if(pl.ground&&!wasGround&&air>.55){const big=air>1.1||fallV<-9;HERO.landT=moving?(big?.3:.18):big?.85:.3;HERO.landBig=big&&M&&!!HERO.act.fallLand;HERO.landTs=big?1.6:2.4}
    if(pl.ground)fallV=0;
    if(!pl.ground&&wasGround&&vy>2.5)jumpT=0;wasGround=pl.ground;
    if(!pl.ground)air+=dt;else air=0;jumpT+=dt;
    if(jumpT<(M?.45:.75))st=M?'jumpStart':'jump';
    else if(!pl.ground&&air>.22)st=M?(air>.75&&vy<-5&&HERO.act.fallIdle?'fallIdle':'jumpLoop'):'fall';
    else if(HERO.landT>0){HERO.landT-=dt;st=HERO.landBig?'fallLand':'land'}
    else if(moving)st=!M?(spd<2.6?'walk':'run'):spd<2.4?'walk':spd<7?'jog':'sprint'}
  play(st,/^(land|jump|jumpStart|fallLand)$/.test(st)?.1:/^(jumpLoop|fallIdle)$/.test(st)?.3:.22);
  /* match the stride to the ground speed */
  if(cur){let ts=1;const V=HERO.speed||{};if(st==='walk')ts=clamp(spd/(V.walk||1.5),.6,M?2.1:1.8);else if(st==='run')ts=clamp(spd/4.4,.85,1.75);
    else if(st==='jog')ts=clamp(spd/(V.jog||6.2),.78,1.25);else if(st==='sprint')ts=clamp(spd/(V.sprint||9.6),.75,1.3);else if(st==='land')ts=HERO.landTs||1.6;else if(st==='jumpStart')ts=1.3;
    else if(st==='swim'||st==='dive')ts=clamp(spd/(M?(V.swim||2.5):2.2),.7,1.6);else if(st==='scoot')ts=clamp(spd/8,.6,2.2);else if(st==='fallLand')ts=1.15;
    if(first&&/^(walk|run|jog|sprint)$/.test(st)){const fw=-Math.sin(pl.yaw)*vx-Math.cos(pl.yaw)*vz;if(fw<-.5)ts=-ts}cur.setEffectiveTimeScale(ts)}
  mixer.update(dt);
  /* place the body */
  tiltX+=(tx-tiltX)*Math.min(1,dt*5);
  const dragonUp=riderFrame(rf.p,rf.q);
  if(dragonUp){saddle.visible=true;saddle.position.copy(rf.p);saddle.quaternion.copy(rf.q).multiply(qY);saddle.updateMatrixWorld(true)}else saddle.visible=false;
  if(anchor==='seat'&&dragonUp){holder.position.copy(rf.p);holder.quaternion.copy(rf.q).multiply(qY);tilt.rotation.set(0,0,0);tilt.position.set(0,0,0);model.position.set(-hipsRest.x,-hipsRest.y,-hipsRest.z);
    /* sit his hips into the seat, whatever height the sitting clip puts them at */
    holder.updateMatrixWorld(true);B.Hips.getWorldPosition(_hp);holder.worldToLocal(_hp);model.position.y-=_hp.y-.12;model.position.z-=_hp.z+.02;holder.updateMatrixWorld(true);
    /* legs astride the saddle with feet in the stirrups, hands on the pommel */
    for(const [S,sg] of [['Left',1],['Right',-1]]){
      ik(B[S+'UpLeg'],B[S+'Leg'],B[S+'Foot'],SADDLE[sg>0?'FL':'FR'].getWorldPosition(_g1),charPt(B[S+'Leg'],sg*.6,.1,.9,_pole));
      ik(B[S+'Arm'],B[S+'ForeArm'],B[S+'Hand'],SADDLE[sg>0?'L':'R'].getWorldPosition(_g1),charPt(B[S+'ForeArm'],sg*.6,-.6,-.3,_pole))}}
  else if(anchor==='water'){holder.position.set(pl.x,(pl.surf??.35)-.35+yOff,pl.z);holder.quaternion.setFromAxisAngle(_a.set(0,1,0),face);
    tilt.rotation.set(tiltX,0,0);tilt.position.set(0,0,0);model.position.set(-eyeRest.x,0,-eyeRest.z);
    /* first person in the water: slide the body so his head sits just behind and below the camera, wherever the stroke puts it */
    if(first){holder.updateMatrixWorld(true);headBone.getWorldPosition(_c);const fx=-Math.sin(pl.yaw),fz=-Math.cos(pl.yaw);
      holder.position.x+=pl.x-fx*.28-_c.x;holder.position.y+=pl.y-.18-_c.y;holder.position.z+=pl.z-fz*.28-_c.z}}
  else{holder.position.set(pl.x,pl.y+yOff,pl.z);holder.quaternion.setFromAxisAngle(_a.set(0,1,0),face);
    tilt.rotation.set(tiltX,0,gear.glide?-gear.bank*.6:0);tilt.position.set(0,0,0);model.position.set(-eyeRest.x,-eyeRest.y,-eyeRest.z);
    /* hands on the glider risers or the scooter grips */
    const G=gear.glide?GRIPS.glide:gear.scoot&&pl.swim?GRIPS.scoot:null;
    if(G&&G[0]&&G[0].parent&&G[0].parent.visible!==false){holder.updateMatrixWorld(true);
      for(const [S,sg,gi] of [['Left',1,0],['Right',-1,1]])
        ik(B[S+'Arm'],B[S+'ForeArm'],B[S+'Hand'],G[gi].getWorldPosition(_g1),charPt(B[S+'ForeArm'],sg*.8,gear.glide?0:-.7,gear.glide?-.4:-.2,_pole))}}
  /* first person: no head (it would fill the view), and the body near the eye fades out (see the shader patch) */
  const hide=first;if(hide!==headHidden){headHidden=hide;headBone.scale.setScalar(hide?.001:1)}
  FADE.r.value=first&&anchor==='eye'?.34:0;
}

/* first-person camera on foot: the camera rides on his head as he runs, smoothed so it doesn't jolt */
const fpOff=new THREE.Vector3(),_ho=new THREE.Vector3();let fpInit=false;
export function heroFirstPerson(dt){FADE.c.value.copy(camera.position);if(!HERO.ready||HERO.view!=='first'||ride.on||!started||window.__cam||pl.swim||gear.glide||gear.scoot){fpInit=false;return}
  holder.updateMatrixWorld(true);headBone.getWorldPosition(_ho);_ho.sub(holder.position);
  /* follow the head's bob and lean, softened, in place of the fixed eye */
  if(!fpInit){fpOff.copy(_ho);fpInit=true}else fpOff.lerp(_ho,Math.min(1,dt*14));
  const fx=-Math.sin(pl.yaw)*Math.cos(pl.pitch),fy=Math.sin(pl.pitch),fz=-Math.cos(pl.yaw)*Math.cos(pl.pitch);
  camera.position.set(holder.position.x+fpOff.x+fx*.1,holder.position.y+fpOff.y+.08+fy*.08,holder.position.z+fpOff.z+fz*.1);
  FADE.c.value.copy(camera.position)}

/* third-person camera: over the shoulder, orbiting with the look direction, pulled in by walls and rock */
const cam={x:0,y:0,z:0,vy:0};let camK=1;const _t=new THREE.Vector3(),_v=new THREE.Vector3();
export function heroCamera(){if(!HERO.ready||HERO.view!=='third'||ride.on||!started||window.__cam)return;
  const cp=Math.cos(pl.pitch),dist=gear.glide?6:pl.swim?4:3.4;_v.set(Math.sin(pl.yaw)*cp,-Math.sin(pl.pitch),Math.cos(pl.yaw)*cp);
  const rx=Math.cos(pl.yaw),rz=-Math.sin(pl.yaw),sh=gear.glide?0:.45;
  _t.set(pl.x+rx*sh,pl.y+(pl.swim?.1:-.12)+(gear.glide?-.6:0),pl.z+rz*sh);
  let k=1;for(let i=1;i<=10;i++){const f=i/10;cam.x=_t.x+_v.x*dist*f;cam.y=_t.y+_v.y*dist*f;cam.z=_t.z+_v.z*dist*f;cam.vy=0;if(pushOut(cam,.3)){k=Math.max(.12,(i-1)/10);break}}
  camK+=(k-camK)*(k<camK?.6:.08);camera.position.copy(_t).addScaledVector(_v,dist*camK);
  const g=Math.max(groundH(camera.position.x,camera.position.z),surfaceBelow(camera.position.x,camera.position.z,camera.position.y+.4))+.35;
  const under=pl.swim&&pl.y<(pl.surf??.35)-.3;if(camera.position.y<g&&!under)camera.position.y=g;
  /* diving: keep the camera under the surface with you, so the water doesn't hide you */
  if(under)camera.position.y=Math.min(camera.position.y,(pl.surf??.35)-.6);
  camera.lookAt(_t);if(gear.bank)camera.rotateZ(gear.bank*.5)}
export {holder as heroHolder};
