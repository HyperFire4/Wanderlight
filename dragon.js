/* Nila, the indigo dragon: called from anywhere, flies, walks, lands on sky islands and dives into the sea.
   The body is a tube rebuilt every frame along an animated spine; wings are bones with a membrane between them. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {camera,scene} from './scene.js';
import {H,SEA_R,WORLD_R} from './island.js';
import {skim,splashBurst} from './waterfx.js';
import {JET,onJetty} from './worldplan.js';
import {pl,SURF} from './player.js';
import {gear} from './gear.js';
import {pushOut,surfaceBelow} from './solids.js';
import {groundH} from './terrain.js';
import {ac,master,soundOn,splash} from './audio.js';
import {$,MOBILE,clamp} from './util.js';

export const NAME='Nila';
export const ride={on:false,view:1,roll:0};   // chase camera only for now; the riding view comes back later
const D={mode:'off',x:0,y:0,z:0,yaw:0,pitch:0,roll:0,v:0,vx:0,vy:0,vz:0,t:0,ph:0,fold:0,legs:0,neck:0,flap:0,tailA:.3,leaveT:0,lastDown:0};
export const dragonState=D;
const BODY_H=2.4;   // height of the spine above the feet when standing

/* highest ground or platform under a point */
export function floorAt(x,z,y){let g=groundH(x,z);if(onJetty(x,z)&&y>JET.y-1)g=Math.max(g,JET.y+.07);const s=surfaceBelow(x,z,y);return s>g?s:g}

/* ---------- model ---------- */
const N=MOBILE?44:64,M=MOBILE?10:14;
let grp,tube,tubePos,spikes,head,wings=[],legs=[],eyeMat;
const P=[],T=[],Rr=[],U=[],RAD=[];for(let i=0;i<N;i++){P.push(new THREE.Vector3());T.push(new THREE.Vector3());Rr.push(new THREE.Vector3());U.push(new THREE.Vector3());RAD.push(0)}
const INDIGO=new THREE.Color('#121a42'),SIDE=new THREE.Color('#1c285c'),BELLY=new THREE.Color('#46558c'),RIDGE=new THREE.Color('#0a0f2c');
const radius=s=>s<.22?.36+(.78-.36)*Math.pow(s/.22,1.4):s<.5?.78+.5*Math.sin((s-.22)/.28*Math.PI)*.9-.06*(s-.22)/.28:.82*Math.pow(1-(s-.5)/.5,1.35)+.04;

/* degenerate triangles give zero normals, which turn into NaN in the shader and blank the screen through bloom */
function safeNormals(g){g.computeVertexNormals();const n=g.attributes.normal.array;for(let i=0;i<n.length;i+=3){const l=n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2];if(!(l>1e-10)){n[i]=0;n[i+1]=1;n[i+2]=0}}}
function taperedBoneGeo(){return new THREE.CylinderGeometry(.55,1,1,7,1).translate(0,.5,0)}
const _a=new THREE.Vector3(),_b=new THREE.Vector3(),_d=new THREE.Vector3(),_q=new THREE.Quaternion(),_Y=new THREE.Vector3(0,1,0),_m=new THREE.Matrix4();
function setBone(m,a,b,r){_d.subVectors(b,a);const L=_d.length();if(!(L>1e-4)){m.scale.set(1e-3,1e-3,1e-3);return}m.position.copy(a);m.quaternion.setFromUnitVectors(_Y,_d.multiplyScalar(1/L));m.scale.set(r,L,r)}

function headGeo(){const parts=[];const add=(g,c)=>{g.computeVertexNormals();const n=g.attributes.position.count,col=new Float32Array(n*3),cc=new THREE.Color(c);for(let i=0;i<n;i++)col.set([cc.r,cc.g,cc.b],i*3);g.setAttribute('color',new THREE.BufferAttribute(col,3));parts.push(g.index?g.toNonIndexed():g)};
  add(new THREE.SphereGeometry(.55,16,12).scale(1,.78,1.35).translate(0,.08,0),'#18214f');
  add(new THREE.SphereGeometry(.4,14,10).scale(.78,.6,1.9).translate(0,-.02,-1.05),'#18214f');
  add(new THREE.SphereGeometry(.34,12,8).scale(.8,.36,1.8).translate(0,-.3,-.8),'#3c4a80');
  for(const s of[-1,1]){add(new THREE.SphereGeometry(.16,10,6).scale(1.3,.6,2.2).translate(s*.3,.32,-.42),'#0e1540');
    const pts=[new THREE.Vector3(s*.28,.36,.1),new THREE.Vector3(s*.46,.78,.85),new THREE.Vector3(s*.56,.96,1.8),new THREE.Vector3(s*.52,.82,2.7)];
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),12,.13,7).scale(1,1,1),'#2b3870');
    for(let k=0;k<3;k++)add(new THREE.ConeGeometry(.09,.75-k*.15,5).rotateX(Math.PI/2+.3).translate(s*(.48+k*.05),-.18+k*.16,.35+k*.25),'#1f2b62');
    for(let k=0;k<3;k++)add(new THREE.ConeGeometry(.04,.16,4).rotateX(Math.PI).translate(s*.17,-.12,-1.5+k*.22),'#dfe6ff')}
  for(let k=0;k<4;k++)add(new THREE.ConeGeometry(.08,.5-k*.07,5).rotateX(-.9).translate(0,.5-k*.04,-.25+k*.32),'#0c1238');
  const pos=[],col=[];for(const g of parts){pos.push(...g.attributes.position.array);col.push(...g.attributes.color.array)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g}

export function initDragon(){
  grp=new THREE.Group();grp.visible=false;scene.add(grp);
  const mat=new THREE.MeshLambertMaterial({vertexColors:true});
  /* body tube */
  const g=new THREE.BufferGeometry(),pos=new Float32Array(N*M*3),col=new Float32Array(N*M*3),idx=[];
  for(let i=0;i<N;i++)for(let a=0;a<M;a++){const q=a/M*6.2832,s=Math.sin(q),c=new THREE.Color().copy(SIDE).lerp(INDIGO,Math.max(0,s)).lerp(BELLY,Math.max(0,-s)*.85);
    if(s>.92)c.lerp(RIDGE,.6);c.multiplyScalar(.9+.2*Math.random());col.set([c.r,c.g,c.b],(i*M+a)*3)}
  for(let i=0;i<N-1;i++)for(let a=0;a<M;a++){const b=(a+1)%M,A=i*M+a,B=i*M+b,C=(i+1)*M+a,Dd=(i+1)*M+b;idx.push(A,C,B,B,C,Dd)}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,3));g.setIndex(idx);
  tube=new THREE.Mesh(g,mat);tube.frustumCulled=false;tube.castShadow=true;tubePos=pos;grp.add(tube);
  /* dorsal spikes and the spiky tail tip */
  const sg=new THREE.ConeGeometry(.5,1,4).translate(0,.5,0);
  spikes=new THREE.InstancedMesh(sg,new THREE.MeshLambertMaterial({color:'#0c1236'}),60);spikes.frustumCulled=false;grp.add(spikes);
  /* head */
  head=new THREE.Mesh(headGeo(),mat);grp.add(head);
  eyeMat=new THREE.MeshBasicMaterial({color:'#a6ecff'});
  for(const s of[-1,1]){const e=new THREE.Mesh(new THREE.SphereGeometry(.075,8,6),eyeMat);e.position.set(s*.37,.14,-.5);head.add(e)}
  /* wings */
  const bone=taperedBoneGeo(),bm=new THREE.MeshLambertMaterial({color:'#121a44'});
  const memMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#0a1030'});
  for(const sgn of[-1,1]){const w={sgn,bones:[],mem:null};for(let k=0;k<7;k++){const m=new THREE.Mesh(bone,bm);grp.add(m);w.bones.push(m)}
    const mg=new THREE.BufferGeometry(),mp=new Float32Array(13*3),mc=new Float32Array(13*3);
    const cols=['#1a2452','#1a2452','#1a2452','#6c7cb4','#6474ac','#5c6ca6','#5464a0','#4a5a96','#465692','#42528e','#3c4c88','#22305e','#202c5a'];
    cols.forEach((c,i)=>{const cc=new THREE.Color(c);mc.set([cc.r,cc.g,cc.b],i*3)});
    mg.setAttribute('position',new THREE.BufferAttribute(mp,3));mg.setAttribute('color',new THREE.BufferAttribute(mc,3));
    mg.setIndex([0,1,2, 2,3,7, 2,7,4, 2,4,8, 2,8,5, 2,5,9, 2,9,6, 2,6,10, 2,10,11, 0,2,12, 12,2,11]);
    w.mem=new THREE.Mesh(mg,memMat);w.mem.frustumCulled=false;w.mem.castShadow=true;grp.add(w.mem);
    const claw=new THREE.Mesh(new THREE.ConeGeometry(.08,.45,5),new THREE.MeshLambertMaterial({color:'#d9def5'}));grp.add(claw);w.claw=claw;wings.push(w)}
  /* legs */
  const foot=new THREE.Group();
  for(const [front,sgn] of [[1,-1],[1,1],[0,-1],[0,1]]){const l={front,sgn,b:[]};for(let k=0;k<3;k++){const m=new THREE.Mesh(bone,bm);grp.add(m);l.b.push(m)}
    const f=new THREE.Mesh(new THREE.SphereGeometry(.28,8,6).scale(1,.55,1.5),bm);grp.add(f);l.foot=f;
    for(let k=0;k<3;k++){const c=new THREE.Mesh(new THREE.ConeGeometry(.06,.35,4).rotateX(-Math.PI/2),new THREE.MeshLambertMaterial({color:'#d9def5'}));c.position.set((k-1)*.14,-.05,-.4);f.add(c)}
    legs.push(l)}
  void foot;
}


/* The model only ships with a run. Build a walk from it: one stride, smaller swings around the run's average pose,
   and left and right limbs set half a stride apart so the feet alternate instead of galloping. */
function makeWalk(run){const P=run.duration/10,N=32,dt=P/N,ip={};
  const side=n=>{const m=n.match(/^([lr])_(hipClav|hip|knee|ankle|ball|toe\w*|dewclaw|clavicle|shoulderTwist|shoulder|forearm|hand\w*|finger\w*|wingFlap\w*)/);return m?{s:m[1],arm:/clav|shoulder|forearm|hand|finger|wingFlap/.test(m[2])&&!/hipClav/.test(m[2])}:null};
  for(const t of run.tracks)ip[t.name]=t.createInterpolant();
  const ev=(name,t)=>Array.from(ip[name].evaluate(((t%P)+P)%P));
  const angleTrace=re=>{const tr=run.tracks.find(t=>re.test(t.name)&&t.name.endsWith('.quaternion'));if(!tr)return null;const q0=ev(tr.name,0);
    return Array.from({length:N},(_,i)=>{const q=ev(tr.name,i*dt);return 2*Math.acos(Math.min(1,Math.abs(q[0]*q0[0]+q[1]*q0[1]+q[2]*q0[2]+q[3]*q0[3])))})};
  const lag=(a,b)=>{if(!a||!b)return 0;let best=0,bv=-1e9;for(let k=0;k<N;k++){let s=0;for(let i=0;i<N;i++)s+=a[i]*b[(i+k)%N];if(s>bv){bv=s;best=k}}return best*dt};
  const shiftLeg=lag(angleTrace(/^l_hip(?!Clav)/),angleTrace(/^r_hip(?!Clav)/))-P/2,shiftArm=lag(angleTrace(/^l_hand/),angleTrace(/^r_hand/))-P/2;
  const tracks=[],times=new Float32Array(N+1);for(let i=0;i<=N;i++)times[i]=i*dt;
  for(const tr of run.tracks){const sd=side(tr.name),isQ=tr.name.endsWith('.quaternion'),isP=tr.name.endsWith('.position');if(!isQ&&!isP)continue;
    const off=sd&&sd.s==='r'?(sd.arm?shiftArm:shiftLeg):0,amp=sd?.55:/^(spine|neck|head|tail|hips|pelvis)/.test(tr.name)?.35:.5;
    const samples=[];for(let i=0;i<=N;i++)samples.push(ev(tr.name,i*dt+off));
    const W=isQ?4:3,mean=new Array(W).fill(0);for(let i=0;i<N;i++){const s=samples[i];const sg=isQ&&(s[0]*samples[0][0]+s[1]*samples[0][1]+s[2]*samples[0][2]+s[3]*samples[0][3])<0?-1:1;for(let k=0;k<W;k++)mean[k]+=s[k]*sg/N}
    const vals=new Float32Array((N+1)*W);
    for(let i=0;i<=N;i++){const s=samples[i];if(isQ){const a=new THREE.Quaternion(...mean).normalize(),b=new THREE.Quaternion(...s);a.slerp(b,amp);vals.set([a.x,a.y,a.z,a.w],i*4)}
      else{const a=/^pelvis/.test(tr.name)?.3:amp;for(let k=0;k<3;k++)vals[i*3+k]=mean[k]+(s[k]-mean[k])*a}}
    tracks.push(isQ?new THREE.QuaternionKeyframeTrack(tr.name,times,vals):new THREE.VectorKeyframeTrack(tr.name,times,vals))}
  return new THREE.AnimationClip('walking',P,tracks)}
/* ---------- the animated model: "Demon_dragon" by endlessvoidmc (CC BY 4.0), recoloured red, gold and black ---------- */
export const GLB={ready:false,loading:null,root:null,mixer:null,act:{},cur:null,seatBone:null,scale:32};
export function loadDragonModel(){if(GLB.loading)return GLB.loading;
  GLB.loading=new Promise(res=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);
    l.load('./nila.glb',g=>{try{const m=g.scene,S=GLB.scale;m.scale.setScalar(S);m.rotation.y=Math.PI;m.position.y=-BODY_H;
        const mat=new THREE.MeshPhongMaterial({vertexColors:true,shininess:28,specular:new THREE.Color('#3a2a14'),side:THREE.DoubleSide});
        m.traverse(o=>{if(o.isMesh){if(o.material.aoMap){mat.aoMap=o.material.aoMap;mat.aoMapIntensity=.8}o.material=mat;o.castShadow=true;o.frustumCulled=false}
          if(o.isBone&&/^spine_08/.test(o.name))GLB.seatBone=o});
        /* the clips lift the whole body with the pelvis; keep the body where the physics puts it */
        const clips=g.animations,base=clips.find(c=>c.name==='idle');const pv=c=>c.tracks.find(t=>/^pelvis.*\.position$/.test(t.name));
        const b0=base&&pv(base);for(const c of clips){const t=pv(c);if(!t||!b0)continue;const dy=t.values[1]-b0.values[1],dz=t.values[2]-b0.values[2];
          for(let i=0;i<t.values.length;i+=3){t.values[i+1]-=dy;t.values[i+2]-=dz}}
        const runClip=clips.find(c=>c.name==='running');if(runClip){try{clips.push(makeWalk(runClip))}catch(e){console.error('walk',e)}}
        GLB.mixer=new THREE.AnimationMixer(m);for(const c of clips)GLB.act[c.name]=GLB.mixer.clipAction(c);
        grp.add(m);GLB.root=m;GLB.ready=true;measureFeet();makeMount();
        for(const o of [tube,spikes,head])o.visible=false;for(const w of wings){w.mem.visible=false;w.claw.visible=false;w.bones.forEach(b=>b.visible=false)}
        for(const l of legs){l.foot.visible=false;l.b.forEach(b=>b.visible=false)}
      }catch(e){console.error(e)}res()},undefined,e=>{console.error('dragon model',e);res()})});
  return GLB.loading}
/* where her four feet stand, in her own frame: hind feet and the wing-hands she walks on */
const FB=[];
let FEET=[{x:-1.6,z:1.4,f:0},{x:1.6,z:1.4,f:0},{x:-2.2,z:-2.4,f:1},{x:2.2,z:-2.4,f:1}];
/* ---------- the rider's seat, fixed to a bone in her back so rider and dragon move as one ----------
   Measured once in her idle pose: the top of her back just behind the neck, and how wide she is where his legs go.
   The mount's frame matches the rider's: +x his left, +y up, +z forward. */
export const MOUNT={obj:null,half:.55,spikes:[]};
const SEAT_Z=-1.82;
function makeMount(){try{grp.updateMatrixWorld(true);const rc=new THREE.Raycaster(),q=grp.getWorldQuaternion(new THREE.Quaternion());
  const W=v=>grp.localToWorld(v.clone()),dn=new THREE.Vector3(0,-1,0).applyQuaternion(q);
  const topAt=(x,z)=>{rc.set(W(new THREE.Vector3(x,20,z)),dn);rc.far=60;let best=null;for(const h of rc.intersectObject(GLB.root,true)){const y=grp.worldToLocal(h.point.clone()).y;if(y<1.2&&(best===null||y>best))best=y}return best};
  /* the body surface beside the spine (the centre line has spikes) */
  const ys=[-.16,.16].map(x=>topAt(x,SEAT_Z)).filter(y=>y!==null),top=ys.length?Math.max(...ys):-.2;
  const side=sg=>{rc.set(W(new THREE.Vector3(sg*20,top-.38,SEAT_Z)),new THREE.Vector3(-sg,0,0).applyQuaternion(q));rc.far=40;const h=rc.intersectObject(GLB.root,true).find(h=>Math.abs(grp.worldToLocal(h.point.clone()).x)<1.2);return h?Math.abs(grp.worldToLocal(h.point.clone()).x):.55};
  MOUNT.half=Math.min(.75,Math.max(.35,(side(1)+side(-1))/2));
  let bone=null,bd=1e9;GLB.root.traverse(o=>{if(o.isBone&&/^spine_0/.test(o.name)){const p=grp.worldToLocal(o.getWorldPosition(new THREE.Vector3()));const d=Math.abs(p.z-SEAT_Z);if(d<bd){bd=d;bone=o}}
    if(o.isBone&&/^spineSpike_0[12]/.test(o.name))MOUNT.spikes.push(o)});
  const m=new THREE.Object3D();m.position.copy(W(new THREE.Vector3(0,top,SEAT_Z)));m.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI));
  scene.add(m);m.updateMatrixWorld(true);bone.attach(m);MOUNT.obj=m;MOUNT.top=top}catch(e){console.error('mount',e)}}
/* fold the back spikes under the rider while he's on */
let spikesDown=false;export function spikesForRider(on){if(on===spikesDown)return;spikesDown=on;for(const b of MOUNT.spikes)b.scale.setScalar(on?.08:1)}
function measureFeet(){try{const a=GLB.act.idle;if(a){a.play();GLB.mixer.update(0)}grp.updateMatrixWorld(true);const out=[],v=new THREE.Vector3();FB.length=0;
  GLB.root.traverse(o=>{if(!o.isBone)return;const m=o.name.match(/^([lr])_(ball|hand)(?![A-Za-z])/);if(!m)return;o.getWorldPosition(v);grp.worldToLocal(v);out.push({x:v.x,z:v.z,f:m[2]==='hand'?1:0});FB.push({b:o,f:m[2]==='hand'?1:0,l:v.x<0})});
  if(out.length===4)FEET=out}catch(e){console.error(e)}}
/* ground under each foot: fit a plane to them so she stands level on slopes instead of sinking on the uphill side */
const _fw=[];
function groundFit(x,z,yaw,yRef){const c=Math.cos(yaw),s=Math.sin(yaw);let fr=0,hi=0,nf=0,nh=0,zf=0,zh=0,lt=0,rt=0,nl=0,nr=0,xl=0,xr=0,top=-1e9;
  for(const f of FEET){const wx=x+f.x*c+f.z*s,wz=z-f.x*s+f.z*c,g=floorAt(wx,wz,yRef);top=Math.max(top,g);
    if(f.f){fr+=g;nf++;zf+=f.z}else{hi+=g;nh++;zh+=f.z}if(f.x<0){lt+=g;nl++;xl+=f.x}else{rt+=g;nr++;xr+=f.x}}
  fr/=nf||1;hi/=nh||1;zf/=nf||1;zh/=nh||1;lt/=nl||1;rt/=nr||1;xl/=nl||1;xr/=nr||1;
  const pitch=Math.atan2(fr-hi,Math.max(1,zh-zf)),roll=Math.atan2(rt-lt,Math.max(1,xr-xl)),y0=hi+(fr-hi)*(0-zh)/(zf-zh||1);
  return {y:y0,pitch:clamp(pitch,-.55,.55),roll:clamp(roll,-.4,.4),top}}
function playClip(name,ts){const a=GLB.act[name];if(!a)return;a.timeScale+=(ts-a.timeScale)*.1;
  if(GLB.cur===a)return;a.reset().setEffectiveWeight(1).fadeIn(.4).play();if(GLB.cur)GLB.cur.fadeOut(.4);GLB.cur=a}
function animateModel(dt){
  const spd=Math.hypot(D.vx,D.vz);
  if(D.mode==='walk'){const walkClip=GLB.act.walking?'walking':'running';if(spd>11.5)playClip('running',clamp(spd/15,.7,1.3));else if(spd>1.2)playClip(walkClip,clamp(spd/9,.35,1.05));else playClip('idle',1)}
  else if(D.mode==='swim')playClip('running',.45);
  else{const climb=D.mode==='fly'?(tFlapAmp>.9?1.35:D.pitch<-.3?.55:1):1.1;playClip('flying',climb)}
  GLB.mixer.update(dt);
  if((D.mode==='walk'||D.mode==='swim')&&FB.length===4){GLB.root.updateMatrixWorld(true);const v=new THREE.Vector3();let mf=1e9,mh=1e9,ml=1e9,mr=1e9,mn=1e9;
    for(const f of FB){f.b.getWorldPosition(v);const gap=v.y-floorAt(v.x,v.z,v.y+2);mn=Math.min(mn,gap);if(f.f)mf=Math.min(mf,gap);else mh=Math.min(mh,gap);if(f.l)ml=Math.min(ml,gap);else mr=Math.min(mr,gap)}
    const k=Math.min(1,dt*6);
    if(D.mode==='walk'){D.fAdj=clamp((D.fAdj||0)-mn*k,-2.5,2.5);D.pAdj=clamp((D.pAdj||0)+(mh-mf)/4.5*k,-.35,.35);D.rAdj=clamp((D.rAdj||0)+(ml-mr)/3.5*k,-.25,.25)}
    else if(mn<.35)D.y+=(.35-mn)*Math.min(1,dt*8)}
  else{D.fAdj=(D.fAdj||0)*.9;D.pAdj=(D.pAdj||0)*.9;D.rAdj=(D.rAdj||0)*.9}}

/* ---------- pose ---------- */
const v1=new THREE.Vector3(),v2=new THREE.Vector3(),v3=new THREE.Vector3();
function spine(t){
  /* neck: from the shoulders forward and up, then levelling at the head */
  const neckL=6.6,torsoA=new THREE.Vector3(0,.45,-3.1),torsoB=new THREE.Vector3(0,0,3.2),tailL=14;
  const nN=Math.round(N*.24),nT=Math.round(N*.22),nL=N-nN-nT;
  let p=torsoA.clone(),k=0;const neck=[];
  for(let i=0;i<nN;i++){const u=i/(nN-1);neck.push(p.clone());const a=D.neck*(1.05-1.5*u)+.18*(1-u)-.05,sw=Math.sin(t*1.1+u*2)*.25*u*(1-D.fold*.5);
    p=p.clone().add(v1.set(sw*.12,Math.sin(a)*neckL/nN,-Math.cos(a)*neckL/nN))}
  neck.reverse();for(const q of neck)P[k++].copy(q);
  for(let i=1;i<=nT;i++){const u=i/nT;P[k++].lerpVectors(torsoA,torsoB,u).add(v1.set(0,Math.sin(u*Math.PI)*.25,0))}
  p=torsoB.clone();let hd=0;
  for(let i=1;i<=nL&&k<N;i++){const u=i/nL;hd=-.08+Math.sin(t*1.7-u*5)*D.tailA*.25*u+D.legs*.1*(1-u);
    const lat=Math.sin(t*1.9-u*6)*D.tailA*u*1.6;p=p.clone().add(v1.set(0,Math.sin(hd)*tailL/nL*.6,tailL/nL));P[k++].set(lat,p.y,p.z)}
  for(let i=0;i<N;i++){const a=P[Math.max(0,i-1)],b=P[Math.min(N-1,i+1)];T[i].subVectors(b,a).normalize();
    Rr[i].crossVectors(T[i],_Y).normalize();if(Rr[i].lengthSq()<.5)Rr[i].set(1,0,0);U[i].crossVectors(Rr[i],T[i]).normalize();RAD[i]=radius(i/(N-1))}}

function ik(hip,foot,L1,L2,bend,out){_d.subVectors(foot,hip);const d=Math.min(_d.length(),L1+L2-.01),a=(L1*L1+d*d-L2*L2)/(2*L1*d),h=Math.sqrt(Math.max(0,L1*L1-(a*L1)**2*1));
  _d.normalize();const perp=v3.copy(bend).addScaledVector(_d,-bend.dot(_d)).normalize();return out.copy(hip).addScaledVector(_d,a*L1).addScaledVector(perp,h)}

const S=new THREE.Vector3(),E=new THREE.Vector3(),Wr=new THREE.Vector3(),F=[0,1,2,3].map(()=>new THREE.Vector3()),Mm=[0,1,2,3].map(()=>new THREE.Vector3()),Hp=new THREE.Vector3(),Bm=new THREE.Vector3();
const OPEN={E:[3,.4,-.6],W:[7,.4,.2],F:[[13.2,.7,-1.4],[14.2,.3,2.1],[12.4,.1,4.6],[10,.1,6.4]]},
      FOLD={E:[1,1,1.6],W:[1.3,1.6,-1.2],F:[[1.6,1.3,5.4],[1.8,1.1,5.9],[1.7,.9,6.3],[1.5,.7,6.6]]};
function pose(t){
  spine(t);
  /* tube */
  let o=0;for(let i=0;i<N;i++){const r=RAD[i];for(let a=0;a<M;a++){const q=a/M*6.2832,c=Math.cos(q)*r,s=Math.sin(q)*r*1.12;
    tubePos[o++]=P[i].x+Rr[i].x*c+U[i].x*s;tubePos[o++]=P[i].y+Rr[i].y*c+U[i].y*s;tubePos[o++]=P[i].z+Rr[i].z*c+U[i].z*s}}
  tube.geometry.attributes.position.needsUpdate=true;safeNormals(tube.geometry);
  /* spikes along the ridge, then a fan of blades at the tail tip */
  let n=0;const put=(i,dir,h,w)=>{v1.copy(dir).normalize();v2.crossVectors(Rr[i],v1).normalize();_m.makeBasis(Rr[i],v1,v2);_m.scale(v3.set(w,h,w));
    _m.setPosition(v2.copy(P[i]).addScaledVector(U[i],RAD[i]*1.02));spikes.setMatrixAt(n++,_m)};
  for(let i=2;i<N-3;i+=Math.max(1,Math.round(N/40))){const s=i/(N-1);if(s>.24&&s<.37)continue;const h=s<.22?.55:s<.5?.9:.75*(1-(s-.5)*1.3)+.15;put(i,v3.copy(U[i]).addScaledVector(T[i],.9),h,.32*h+.06)}
  for(let k=0;k<5;k++){const i=N-1-k,s=k/4;for(const sg of[-1,1]){if(n>=60)break;v3.copy(Rr[i]).multiplyScalar(sg).addScaledVector(T[i],.8).addScaledVector(U[i],.25);
      _m.makeBasis(Rr[i],v3.normalize(),v2.crossVectors(Rr[i],v3).normalize());_m.scale(v1.set(.16,.75-s*.35,.16));_m.setPosition(P[i]);spikes.setMatrixAt(n++,_m)}}
  spikes.count=n;spikes.instanceMatrix.needsUpdate=true;
  /* head */
  head.position.copy(P[0]);v1.copy(T[0]);v2.copy(U[0]);v3.crossVectors(v2,v1).normalize();_m.makeBasis(v3,v2,v1);head.quaternion.setFromRotationMatrix(_m);head.rotateX(-D.neck*.35);
  /* wings */
  const si=Math.round(N*.31),hi=Math.round(N*.47),mi=Math.round(N*.4),fl=D.flap,fo=D.fold;
  for(const w of wings){const sg=w.sgn;S.copy(P[si]).addScaledVector(Rr[si],sg*RAD[si]*.55).addScaledVector(U[si],RAD[si]*.75);
    const L=(a,b,out)=>out.set(sg*(a[0]*(1-fo)+b[0]*fo),a[1]*(1-fo)+b[1]*fo,a[2]*(1-fo)+b[2]*fo);
    const rot=(p,ang)=>{const x=p.x*sg,y=p.y,c=Math.cos(ang),s=Math.sin(ang);p.x=(x*c-y*s)*sg;p.y=x*s+y*c;return p};
    rot(L(OPEN.E,FOLD.E,E),fl*.7).add(S);rot(L(OPEN.W,FOLD.W,Wr),fl).add(S);
    const lag=Math.sin(D.ph-.9)*.22*(1-fo)*D.flapAmp;
    for(let k=0;k<4;k++){rot(L(OPEN.F[k],FOLD.F[k],F[k]),fl+lag).add(S)}
    for(let k=0;k<3;k++)Mm[k].lerpVectors(F[k],F[k+1],.5).lerp(Wr,.32).y-=.25*(1-fo);
    Hp.copy(P[hi]).addScaledVector(Rr[hi],sg*RAD[hi]*.6).addScaledVector(U[hi],RAD[hi]*.4);
    Mm[3].lerpVectors(F[3],Hp,.5).lerp(Wr,.25);Bm.copy(P[mi]).addScaledVector(Rr[mi],sg*RAD[mi]*.8).addScaledVector(U[mi],RAD[mi]*.5);
    const mp=w.mem.geometry.attributes.position,pts=[S,E,Wr,F[0],F[1],F[2],F[3],Mm[0],Mm[1],Mm[2],Mm[3],Hp,Bm];
    pts.forEach((p,i)=>mp.setXYZ(i,p.x,p.y,p.z));mp.needsUpdate=true;safeNormals(w.mem.geometry);w.mem.geometry.computeBoundingSphere();
    setBone(w.bones[0],S,E,.3);setBone(w.bones[1],E,Wr,.24);for(let k=0;k<4;k++)setBone(w.bones[2+k],Wr,F[k],.12);
    w.claw.position.copy(Wr).add(v1.set(0,.35,-.2));setBone(w.bones[6],Wr,w.claw.position,.1)}
  /* legs: tucked back in flight, stepping on the ground */
  const lg=D.legs,stride=Math.min(1.6,Math.hypot(D.vx,D.vz)*.12);
  for(const l of legs){const i=l.front?Math.round(N*.29):Math.round(N*.47),sg=l.sgn;
    const hip=_a.copy(P[i]).addScaledVector(Rr[i],sg*RAD[i]*.72).addScaledVector(U[i],-RAD[i]*.25);
    const ph=D.ph2+(l.front?0:Math.PI)+(sg>0?Math.PI:0),L1=l.front?1.2:1.45,L2=l.front?1.1:1.3;
    const stand=v1.set(hip.x+sg*.25,-BODY_H+.25+Math.max(0,Math.sin(ph))*.45*Math.min(1,stride),hip.z+Math.cos(ph)*stride*(l.front?.8:1));
    const tuck=v2.set(hip.x+sg*.1,hip.y-.9,hip.z+(l.front?.6:2.2));
    const footP=_b.copy(tuck).lerp(stand,lg);const knee=ik(hip,footP,L1,L2,v3.set(0,.2,l.front?.8:-1).normalize(),new THREE.Vector3());
    setBone(l.b[0],hip,knee,l.front?.26:.36);setBone(l.b[1],knee,footP,l.front?.2:.24);l.b[2].visible=false;
    l.foot.position.copy(footP);l.foot.rotation.set(lg<.5?-.9:0,0,0)}
}

/* ---------- control ---------- */
const fwd=new THREE.Vector3();
function say(t){const el=$('toast');if(!el)return;el.textContent=t;el.classList.add('show');clearTimeout(say.t);say.t=setTimeout(()=>el.classList.remove('show'),4200)}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function callDragon(){
  if(ride.on){dismount();return}
  if(!GLB.ready&&!GLB.failed){say(NAME+' is waking up…');loadDragonModel().then(()=>{GLB.failed=!GLB.ready;callDragon()});return}
  if(D.mode==='arrive'){say(NAME+' is on the way');return}
  const back=pl.yaw+Math.PI+(Math.random()-.5)*1.2;
  D.x=pl.x-Math.sin(back)*-150;D.z=pl.z-Math.cos(back)*-150;D.y=Math.max(pl.y+60,80);D.mode='arrive';D.v=34;D.fold=0;D.legs=0;D.t=0;grp.visible=true;
  D.yaw=Math.atan2(D.x-pl.x,D.z-pl.z);
  say(NAME+' heard you. Here she comes…');roar()}
/* testing aid: mount straight away where you stand */
export function mountNow(){if(!GLB.ready||!grp)return false;D.x=pl.x;D.z=pl.z;D.y=floorAt(pl.x,pl.z,pl.y)+BODY_H;D.yaw=pl.yaw;grp.visible=true;mount();return true}
function mount(){ride.on=true;gear.glide=false;gear.scoot=false;pl.stranded=false;D.mode=pl.swim?'swim':(pl.ground?'walk':'fly');
  if(D.mode==='swim'&&Math.hypot(pl.x,pl.z)>SEA_R){D.mode='fly';D.y=SURF+4;D.v=16;D.pitch=.3}
  D.yaw=pl.yaw;D.pitch=0;if(D.mode==='fly')D.v=Math.max(18,gear.v||0);
  if(D.mode==='walk'){D.x=pl.x;D.z=pl.z;D.y=floorAt(D.x,D.z,pl.y)+BODY_H}
  if(D.mode==='swim'){D.x=pl.x;D.z=pl.z;D.y=SURF-.6}
  if(D.mode==='fly'&&pl.y<SURF+2){D.x=pl.x;D.z=pl.z}
  if(!localStorage.getItem('wl-dragon-hint')){try{localStorage.setItem('wl-dragon-hint','1')}catch(e){}}
  say(MOBILE?'Look to steer · Up to climb or take off · Down to dive or land · Mounts to get off':'Look to steer · W faster, S slower · Space climb or take off · C dive or land · F get off');}
export function dismount(){if(!ride.on)return;ride.on=false;const sx=Math.cos(D.yaw)*6,sz=-Math.sin(D.yaw)*6;
  pl.x=D.x+sx;pl.z=D.z+sz;
  if(D.mode==='walk'){pl.y=floorAt(pl.x,pl.z,D.y+2)+1.7;pl.ground=true}else if(D.mode==='swim'){pl.y=SURF;pl.ground=false}else{pl.y=D.y+1;pl.vy=0;pl.ground=false}
  pl.vx=pl.vz=0;D.mode='leave';D.leaveT=0;D.v=Math.max(D.v,14);ride.roll=0;
  say(D.y>pl.y+50?'Space to open your glider':NAME+' flies off. Call her again any time')}
export function toggleView(){}

let lastFlapSnd=0;
function flapSound(){if(!ac||!soundOn)return;const tt=ac.currentTime;if(tt-lastFlapSnd<.3)return;lastFlapSnd=tt;try{const n=ac.sampleRate*.5|0,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
  for(let i=0;i<n;i++){const k=i/n;d[i]=(Math.random()*2-1)*Math.sin(Math.PI*Math.min(1,k*2.5))*Math.pow(1-k,2)}
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type='lowpass';f.frequency.value=380;g.gain.value=ride.on?.55:.25;s.connect(f);f.connect(g);g.connect(master);s.start()}catch(e){}}
function roar(){if(!ac||!soundOn)return;try{const t=ac.currentTime+.6,o=ac.createOscillator(),o2=ac.createOscillator(),f=ac.createBiquadFilter(),g=ac.createGain();
  o.type='sawtooth';o2.type='square';o.frequency.setValueAtTime(110,t);o.frequency.linearRampToValueAtTime(70,t+1.4);o2.frequency.setValueAtTime(57,t);o2.frequency.linearRampToValueAtTime(40,t+1.4);
  f.type='lowpass';f.frequency.value=700;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+.15);g.gain.linearRampToValueAtTime(0,t+1.5);
  o.connect(f);o2.connect(f);f.connect(g);g.connect(master);o.start(t);o2.start(t);o.stop(t+1.6);o2.stop(t+1.6)}catch(e){}}

const body={x:0,y:0,z:0,vy:0};
function collide(rad){body.x=D.x;body.y=D.y;body.z=D.z;body.vy=D.vy;let hit=false;if(pushOut(body,rad)){D.x=body.x;D.y=body.y;D.z=body.z;if(body.vy!==D.vy)D.vy=body.vy;hit=true}
  /* her head and wingtips reach well beyond her body: keep them out of rock too, moving her by however far they were pushed */
  if(D.mode==='fly'||D.mode==='arrive'||D.mode==='leave'){const cy=Math.cos(D.yaw),sy=Math.sin(D.yaw),cp=Math.cos(D.pitch),fx=-sy*cp,fz=-cy*cp,fy=Math.sin(D.pitch);
    for(const [ox,oy,oz,r] of [[fx*7,fy*7+.6,fz*7,2.2],[cy*7.5,.4,-sy*7.5,1.8],[-cy*7.5,.4,sy*7.5,1.8],[-fx*6,-fy*6,-fz*6,1.8]]){
      body.x=D.x+ox;body.y=D.y+oy;body.z=D.z+oz;body.vy=D.vy;if(pushOut(body,r)){D.x=body.x-ox;D.y=body.y-oy;D.z=body.z-oz;if(body.vy!==D.vy)D.vy=body.vy;hit=true}}}
  return hit}
function keepInside(){const r=Math.hypot(D.x,D.z);if(r>WORLD_R){D.x*=WORLD_R/r;D.z*=WORLD_R/r;if(ride.on){const want=Math.atan2(D.x,D.z);pl.yaw+=wrap(want-pl.yaw)*.05}}}

/* animation targets per mode */
let tFold=0,tLegs=0,tNeck=0,tTail=.3,tFlapAmp=.6,tRate=1;
function flyPhysics(dt,mx,mz,run,up,down){
  pl.yaw-=mx*dt*1.0;
  const dy=wrap(pl.yaw-D.yaw),yr=clamp(dy*2.2,-1.4,1.4);D.yaw+=yr*dt;
  const tp=clamp(pl.pitch*.85+(up?.45:0)-(down?.55:0),-1.1,.85);D.pitch+=(tp-D.pitch)*Math.min(1,dt*2.2);
  const target=24+(mz>0?16:0)+(run?22:0)-(mz<0?14:0);
  D.v+=(target-D.v)*Math.min(1,dt*.55)-Math.sin(D.pitch)*9.8*dt*.85;D.v=clamp(D.v,7,62);
  const cp=Math.cos(D.pitch);fwd.set(-Math.sin(D.yaw)*cp,Math.sin(D.pitch),-Math.cos(D.yaw)*cp);
  let vy=fwd.y*D.v+(up?5:0)-Math.max(0,13-D.v)*.5;D.vy=vy;
  D.x+=fwd.x*D.v*dt;D.z+=fwd.z*D.v*dt;D.y+=vy*dt;D.vx=fwd.x*D.v;D.vz=fwd.z*D.v;
  D.roll+=(clamp(yr*.5-mx*.25,-.75,.75)-D.roll)*Math.min(1,dt*3);
  if(D.y>440){D.y=440;D.pitch=Math.min(D.pitch,0)}
  collide(3.2);keepInside();
  const g=floorAt(D.x,D.z,D.y+1),water=H(D.x,D.z)<-1.35&&g<SURF;
  const open=Math.hypot(D.x,D.z)>SEA_R;
  if(water&&open&&D.y<SURF+2.6){D.y=SURF+2.6;D.pitch=Math.max(D.pitch,.06);if(!flyPhysics.warned){flyPhysics.warned=1;say('The open sea is too rough for '+NAME+' to dive here')}}
  else if(water&&D.y<SURF+.4){D.mode='swim';D.vy=Math.min(D.vy,-2);splash();splashBurst(D.x,D.z,1.6);say(NAME+' dives in. Up to surface, Up again at the surface to take off')}
  else if(!water&&D.y<g+BODY_H+.6){if(D.v<15||down){D.mode='walk';D.y=Math.max(g,groundFit(D.x,D.z,D.yaw,D.y+1).y)+BODY_H;D.vx*=.3;D.vz*=.3}else{D.y=g+BODY_H+.6;D.pitch=Math.max(D.pitch,.2)}}
  tFold=down&&D.pitch<-.45?.55:0;tLegs=clamp(1-(D.y-g-BODY_H)/6,0,1)*.6;tNeck=.05;tTail=.35;
  tFlapAmp=up?1:D.pitch<-.3?.08:D.v<16?.9:.45;tRate=up?1.6:D.v<16?1.3:.9}
function walkPhysics(dt,mx,mz,run,upEdge){
  const sy=Math.sin(pl.yaw),cy=Math.cos(pl.yaw),sp=run?17:8,tvx=(-sy*mz+cy*mx)*sp,tvz=(-cy*mz-sy*mx)*sp;
  D.vx+=(tvx-D.vx)*Math.min(1,dt*3);D.vz+=(tvz-D.vz)*Math.min(1,dt*3);const spd=Math.hypot(D.vx,D.vz);
  if(spd>.5)D.yaw+=wrap(Math.atan2(-D.vx,-D.vz)-D.yaw)*Math.min(1,dt*3.5);
  D.x+=D.vx*dt;D.z+=D.vz*dt;collide(2.6);keepInside();
  const fit=groundFit(D.x,D.z,D.yaw,D.y+1.5),g=fit.y+BODY_H+(D.fAdj||0);
  D.pitch+=(clamp(fit.pitch+(D.pAdj||0),-.6,.6)-D.pitch)*Math.min(1,dt*6);D.roll+=(clamp(fit.roll+(D.rAdj||0),-.45,.45)-D.roll)*Math.min(1,dt*6);
  if(g<D.y-4){D.mode='fly';D.v=Math.max(14,spd);say('Up to climb, look to steer');return}
  D.y+=(g-D.y)*Math.min(1,dt*12);
  if(H(D.x,D.z)<-2.4&&g-BODY_H<-1.5){if(Math.hypot(D.x,D.z)>SEA_R){D.mode='fly';D.v=15;D.y+=2;D.pitch=.4;flapSound();return}D.mode='swim';D.y=SURF-.6;splash();splashBurst(D.x,D.z,1.2);return}
  D.ph2+=dt*spd*.75;
  if(upEdge){D.mode='fly';D.v=17;D.y+=1.5;D.pitch=.45;flapSound()}
  tFold=1;tLegs=1;tNeck=.75;tTail=.25;tFlapAmp=0;tRate=1}
function swimPhysics(dt,mx,mz,run,up,down,upEdge){
  pl.yaw-=mx*dt*.9;D.yaw+=wrap(pl.yaw-D.yaw)*Math.min(1,dt*2.5);
  const sub=D.y<SURF-1.2,tp=clamp(pl.pitch,-1,sub?.9:0)+(up?.5:0)-(down?.5:0);D.pitch+=(clamp(tp,-1,.9)-D.pitch)*Math.min(1,dt*2);
  const spd=(mz>0?(run?24:14):mz<0?-3:0)+(mz===0&&!sub?0:0);D.v+=(spd-D.v)*Math.min(1,dt*1.5);
  const cp=Math.cos(D.pitch);fwd.set(-Math.sin(D.yaw)*cp,Math.sin(D.pitch),-Math.cos(D.yaw)*cp);
  D.x+=fwd.x*D.v*dt;D.z+=fwd.z*D.v*dt;D.y+=(fwd.y*D.v+(up?5:0)-(down?5:0))*dt;D.vx=fwd.x*D.v;D.vz=fwd.z*D.v;
  if(D.y>SURF-.6){D.y=SURF-.6;D.pitch=Math.min(D.pitch,.1)}
  const fl=Math.max(groundFit(D.x,D.z,D.yaw,D.y).top,floorAt(D.x,D.z,D.y))+BODY_H+.4;if(D.y<fl)D.y+=(fl-D.y)*Math.min(1,dt*10)+(D.y<fl-.5?fl-.5-D.y:0);collide(2.8);keepInside();D.roll*=.9;
  if(H(D.x,D.z)>-1.2){D.mode='walk';return}
  {const r=Math.hypot(D.x,D.z);if(r>SEA_R){D.x*=SEA_R/r;D.z*=SEA_R/r}}
  if(upEdge&&D.y>SURF-1.4){D.mode='fly';D.v=20;D.y=SURF+1;D.pitch=.55;splash();splashBurst(D.x,D.z,1.8);flapSound()}
  tFold=1;tLegs=0;tNeck=-.05;tTail=1.1;tFlapAmp=0;tRate=1}

/* the dragon flying to you, and flying away afterwards */
function arrive(dt){const tx=pl.x+Math.cos(pl.yaw)*4,tz=pl.z-Math.sin(pl.yaw)*4,ty=pl.swim?SURF:pl.ground?floorAt(pl.x,pl.z,pl.y)+BODY_H+3:pl.y-1;
  const dx=tx-D.x,dy=ty-D.y,dz=tz-D.z,d=Math.hypot(dx,dy,dz);D.t+=dt;
  D.yaw+=wrap(Math.atan2(-dx,-dz)-D.yaw)*Math.min(1,dt*2.5);D.pitch+=(clamp(Math.atan2(dy,Math.hypot(dx,dz)),-.8,.6)-D.pitch)*Math.min(1,dt*2);
  D.v=clamp(d*.6,8,38);const k=Math.min(1,D.v*dt/d);D.x+=dx*k;D.y+=dy*k;D.z+=dz*k;D.vx=dx/d*D.v;D.vz=dz/d*D.v;collide(3);
  D.roll*=.9;tFold=0;tLegs=d<25?.8:.2;tNeck=.15;tTail=.35;tFlapAmp=d<30?1:.55;tRate=d<30?1.5:1;
  if(d<4||D.t>14)mount()}
function leave(dt){D.leaveT+=dt;D.pitch+=(.45-D.pitch)*Math.min(1,dt);D.v=Math.min(36,D.v+dt*8);
  const cp=Math.cos(D.pitch);D.x+=-Math.sin(D.yaw)*cp*D.v*dt;D.z+=-Math.cos(D.yaw)*cp*D.v*dt;D.y+=Math.sin(D.pitch)*D.v*dt+(D.leaveT<1.2?9*dt:0);D.yaw+=dt*.25;
  tFold=D.leaveT<.8?.8:0;tLegs=0;tNeck=.1;tTail=.35;tFlapAmp=.9;tRate=1.2;if(D.leaveT>12){D.mode='off';grp.visible=false}}

D.ph2=0;D.flapAmp=.6;
export function rideStep(dt,mx,mz,run,up,down,upEdge){
  if(D.mode==='fly')flyPhysics(dt,mx,mz,run,up,down);else if(D.mode==='walk')walkPhysics(dt,mx,mz,run,upEdge);else if(D.mode==='swim')swimPhysics(dt,mx,mz,run,up,down,upEdge);
  /* the rider sits between the shoulders */
  place();seat(_a);pl.x=_a.x;pl.y=_a.y;pl.z=_a.z;pl.swim=false;pl.ground=false;pl.vy=0;ride.roll=D.roll*.6}
/* where the rider's hips sit, and the saddle's orientation (for the player character) */
export function riderFrame(pos,quat){if(!grp||!grp.visible)return false;place();if(GLB.ready&&GLB.seatBone){GLB.seatBone.getWorldPosition(pos);pos.add(_r.set(0,RIDE_H,-.6).applyEuler(grp.rotation))}
  else pos.copy(SEAT).applyEuler(grp.rotation).add(grp.position).add(_r.set(0,-.85,0));quat.copy(grp.quaternion);return true}
const _r=new THREE.Vector3();export let RIDE_H=1.0;
/* the rider sits straight on her back: cast a few rays down onto her body (skinned, so it follows the pose) and use
   the body surface, not the spines. Rays are costly on a skinned mesh, so it's measured when the gait changes and every few seconds */
const _rc=new THREE.Raycaster(),_up=new THREE.Vector3(),_o=new THREE.Vector3(),_dn=new THREE.Vector3(),_sd=new THREE.Vector3();let backOff=null,backKey='',backT=0;
export function dragonBack(pos,quat){if(!GLB.ready||!GLB.root)return;_up.set(0,1,0).applyQuaternion(quat);const now=performance.now();
  if(backOff===null||backKey!==D.mode||now-backT>3000){backKey=D.mode;backT=now;GLB.root.updateMatrixWorld(true);let best=Infinity;
    for(const sx of[-.22,0,.22]){_sd.set(sx,0,0).applyQuaternion(quat);_o.copy(pos).add(_sd).addScaledVector(_up,4);_rc.set(_o,_dn.copy(_up).negate());_rc.far=8;
      let top=-Infinity;for(const h of _rc.intersectObject(GLB.root,true)){const off=4-h.distance;if(off<1.4&&off>-3&&off>top)top=off}
      if(top>-Infinity)best=Math.min(best,top)}
    if(best<Infinity)backOff=backOff===null?best:backOff+(best-backOff)*.6}
  if(backOff!==null)pos.addScaledVector(_up,backOff)}export function setRideH(v){RIDE_H=v}
function place(){grp.position.set(D.x,D.y,D.z);grp.rotation.set(D.pitch*(D.mode==='walk'?1:.85),D.yaw,D.roll,'YXZ');grp.updateMatrixWorld()}
const SEAT=new THREE.Vector3(0,3.0,-2.7);
const _s=new THREE.Vector3();
function seat(out){if(GLB.ready&&GLB.seatBone){GLB.seatBone.getWorldPosition(_s);out.set(0,1.9,-.6).applyEuler(grp.rotation).add(_s);seat.y=(seat.y??out.y)+(out.y-(seat.y??out.y))*.25;out.y=seat.y;return out}
  return out.copy(SEAT).applyEuler(grp.rotation).add(grp.position)}

/* called every frame: animation and the unmounted behaviours */
export function updateDragon(dt,T){
  if(D.mode==='off'||!grp)return;
  if(!ride.on){if(D.mode==='arrive')arrive(dt);else if(D.mode==='leave')leave(dt)}
  D.fold+=(tFold-D.fold)*Math.min(1,dt*3);D.legs+=(tLegs-D.legs)*Math.min(1,dt*3);D.neck+=(tNeck-D.neck)*Math.min(1,dt*2.5);D.tailA+=(tTail-D.tailA)*Math.min(1,dt*2);
  D.flapAmp+=(tFlapAmp-D.flapAmp)*Math.min(1,dt*3);
  const prev=Math.sin(D.ph);D.ph+=dt*Math.PI*2*.55*tRate;const now=Math.sin(D.ph);if(prev>0&&now<=0&&D.flapAmp>.3&&D.mode!=='walk')flapSound();
  D.flap=Math.sin(D.ph)*.75*D.flapAmp+.08*(1-D.fold);
  place();
  if(D.mode==='fly'||D.mode==='arrive'||D.mode==='leave'){const over=groundH(D.x,D.z)<-1&&!(surfaceBelow(D.x,D.z,D.y)>SURF);
    if(over)skim(D.x,D.z,D.y-SURF-1.2,-Math.sin(D.yaw)*D.v,-Math.cos(D.yaw)*D.v,11,D.yaw,dt)}
  if(GLB.ready)animateModel(dt);else pose(T);
  eyeMat.color.setHSL(.53,.9,.72+.08*Math.sin(T*2))}

/* camera for riding: first person between the shoulders, or a chase camera that orbits with the look direction */
const cam={x:0,y:0,z:0,vy:0};let camK=1;
export function rideCamera(){if(!ride.on)return;
  if(ride.view===1){const cp=Math.cos(pl.pitch),dist=26;v1.set(Math.sin(pl.yaw)*cp,-Math.sin(pl.pitch),Math.cos(pl.yaw)*cp);
    const tgt=v2.set(D.x,D.y+3,D.z);
    /* pull the camera in when rock, an island or a wall stands between it and Nila, so it never ends up inside one */
    let k=1;for(let i=1;i<=12;i++){const f=i/12;cam.x=tgt.x+v1.x*dist*f;cam.y=tgt.y+v1.y*dist*f;cam.z=tgt.z+v1.z*dist*f;cam.vy=0;if(pushOut(cam,1.4)){k=Math.max(.18,(i-1)/12);break}}
    camK+=(k-camK)*(k<camK?.5:.06);camera.position.copy(tgt).addScaledVector(v1,dist*camK);
    const g=floorAt(camera.position.x,camera.position.z,camera.position.y)+1.5;if(camera.position.y<g&&D.mode!=='swim')camera.position.y=g;
    camera.lookAt(tgt)}}
export function dragonInfo(){return {on:D.mode!=='off',x:D.x,z:D.z,yaw:D.yaw}}
/* debugging aid: how far each foot is above (+) or below (-) the drawn ground */
export function feetGap(){if(!GLB.ready)return null;const v=new THREE.Vector3(),out=[];GLB.root.traverse(o=>{if(o.isBone&&/^[lr]_(ball|hand)(?![A-Za-z])/.test(o.name)){o.getWorldPosition(v);out.push(+(v.y-groundH(v.x,v.z)).toFixed(2))}});return out}
