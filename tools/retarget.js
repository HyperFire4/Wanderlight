/* Dev tool: retargets animations onto the Rogue Warrior's Mixamo skeleton and returns compact clip JSON for
   public/hero_anims.json. Sources:
   - Quaternius' Universal Animation Library (CC0, UE-style skeleton): tools/ual.glb, tools/ual_rm.glb (root motion, for speeds)
   - Mixamo FBX clips ("without skin"): tools/mx/*.fbx
   Limbs are matched by bone direction (so T-pose vs A-pose rests don't matter), hands also by palm roll,
   hips/spine/neck/head by world-space rotation change from the bind pose.
   Run with `npx vite --port 4196`, open /tools/retarget.html, read window.RESULT. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const load=u=>new Promise((r,j)=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);l.load(u,r,undefined,j)});
const loadF=u=>new Promise((r,j)=>new FBXLoader().load(u,r,undefined,j));
const EYE=1.68,FPS=30;
const SIDES=[['Left','l'],['Right','r']];
/* canonical (Mixamo) bone name -> UAL bone name */
const UALMAP={Hips:'pelvis',Spine:'spine_01',Spine1:'spine_02',Spine2:'spine_03',Neck:'neck_01',Head:'Head'};
for(const [S,s] of SIDES){Object.assign(UALMAP,{[S+'Shoulder']:'clavicle_'+s,[S+'Arm']:'upperarm_'+s,[S+'ForeArm']:'lowerarm_'+s,[S+'Hand']:'hand_'+s,
  [S+'UpLeg']:'thigh_'+s,[S+'Leg']:'calf_'+s,[S+'Foot']:'foot_'+s,[S+'ToeBase']:'ball_'+s,[S+'ToeEnd']:'ball_leaf_'+s});
  for(const [f,F] of [['thumb','Thumb'],['index','Index'],['middle','Middle'],['ring','Ring'],['pinky','Pinky']])['01','02','03','04_leaf'].forEach((n,i)=>UALMAP[S+'Hand'+F+(i+1)]=f+'_'+n+'_'+s)}

async function run(){
  const [H,U,R,...MX]=await Promise.all([load('../public/hero.glb'),load('./ual.glb'),load('./ual_rm.glb'),
    ...['Falling_Idle','Falling_To_Landing','Hanging_Idle','Male_Sitting_Pose','Start_Walking','Walking','Stop_Walking','Swimming','Treading_Water','Swimming_To_Edge'].map(n=>loadF('./mx/'+n+'.fbx').then(o=>(o.userData.nm=n,o)))]);
  const T={};H.scene.traverse(o=>{if(o.isBone){const m=o.name.match(/mixamorig:?([A-Za-z0-9]+?)_\d+$/);if(m&&!T[m[1]])T[m[1]]=o}});
  const tm=H.scene;tm.updateMatrixWorld(true);
  const v=new THREE.Vector3();T.Head.getWorldPosition(v);tm.scale.setScalar(EYE/(v.y+.0075));tm.updateMatrixWorld(true);
  const wp=(o,out=new THREE.Vector3())=>o.getWorldPosition(out),wq=(o,out=new THREE.Quaternion())=>o.getWorldQuaternion(out);
  const TREST=new Map();tm.traverse(o=>{if(o.isBone)TREST.set(o,{q:o.quaternion.clone(),p:o.position.clone()})});
  const tRestW={};for(const n of ['Hips','Spine','Spine1','Spine2','Neck','Head'])tRestW[n]=wq(T[n]);
  const tHip0=wp(T.Hips);
  const TRK=[...TREST.keys()].filter(b=>!/End|HeadTop|Toe_End|4_/i.test(b.name));
  const _pq=new THREE.Quaternion(),_w=new THREE.Quaternion(),_q=new THREE.Quaternion(),a=new THREE.Vector3(),c=new THREE.Vector3(),d=new THREE.Vector3();
  const setWorld=(b,W)=>{b.parent.getWorldQuaternion(_pq);b.quaternion.copy(_pq.invert().multiply(W));b.updateMatrixWorld(true)};
  const rotW=(b,q)=>{b.getWorldQuaternion(_w);_w.premultiply(q);setWorld(b,_w)};
  const aim=(b,ch,dir)=>{wp(b,a);wp(ch,c);c.sub(a).normalize();_q.setFromUnitVectors(c,dir);rotW(b,_q)};
  const roll=(b,axisCh,sideA,sideB,want)=>{const ax=wp(axisCh,new THREE.Vector3()).sub(wp(b,a)).normalize();
    const cur=wp(sideA,new THREE.Vector3()).sub(wp(sideB,c));cur.addScaledVector(ax,-cur.dot(ax)).normalize();
    const wv=want.clone().addScaledVector(ax,-want.dot(ax)).normalize();if(!isFinite(cur.x)||!isFinite(wv.x))return;
    const ang=Math.atan2(new THREE.Vector3().crossVectors(cur,wv).dot(ax),cur.dot(wv));_q.setFromAxisAngle(ax,ang);rotW(b,_q)};
  const info={};

  /* one source skeleton: S(name) gives its bone for a canonical name */
  function retarget(sm,S,clips,names,keepRootY=true,keepXZ=true){
    sm.updateMatrixWorld(true);
    const bindW={};for(const n of ['Hips','Spine','Spine1','Spine2','Neck','Head'])bindW[n]=wq(S('Hips')&&S(n));
    const sHip0=wp(S('Hips'));
    const sLeft=wp(S('LeftUpLeg')).sub(wp(S('RightUpLeg'))),flip=sLeft.x<0;
    const RQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),flip?Math.PI:0),RQi=RQ.clone().invert();
    /* leg length ratio for hip movement */
    const sLeg=wp(S('LeftUpLeg')).distanceTo(wp(S('LeftLeg')))+wp(S('LeftLeg')).distanceTo(wp(S('LeftFoot')));
    const tLeg=wp(T.LeftUpLeg).distanceTo(wp(T.LeftLeg))+wp(T.LeftLeg).distanceTo(wp(T.LeftFoot)),k=tLeg/sLeg;
    const dirS=(p,ch,out)=>out.copy(wp(ch,c)).sub(wp(p,a)).normalize().applyQuaternion(RQ);
    const pair=(tb,tc,sb,sc)=>{const B=T[tb],C=T[tc],SB=S(sb),SC=S(sc);if(B&&C&&SB&&SC)aim(B,C,dirS(SB,SC,d))};
    function match(){
      for(const [b,r] of TREST){b.quaternion.copy(r.q);b.position.copy(r.p)}tm.updateMatrixWorld(true);sm.updateMatrixWorld(true);
      const dp=wp(S('Hips')).sub(sHip0).multiplyScalar(k).applyQuaternion(RQ);if(!keepRootY)dp.y=0;if(!keepXZ){dp.x=0;dp.z=0}
      const hp=tHip0.clone().add(dp);T.Hips.position.copy(T.Hips.parent.worldToLocal(hp));T.Hips.updateMatrixWorld(true);
      for(const n of ['Hips','Spine','Spine1','Spine2','Neck','Head']){const D=wq(S(n)).multiply(bindW[n].clone().invert());D.premultiply(RQ).multiply(RQi);setWorld(T[n],D.multiply(tRestW[n].clone()))}
      for(const [X] of SIDES){
        pair(X+'Shoulder',X+'Arm',X+'Shoulder',X+'Arm');pair(X+'Arm',X+'ForeArm',X+'Arm',X+'ForeArm');pair(X+'ForeArm',X+'Hand',X+'ForeArm',X+'Hand');
        pair(X+'Hand',X+'HandMiddle1',X+'Hand',X+'HandMiddle1');
        if(S(X+'HandIndex1')&&S(X+'HandPinky1')){const side=wp(S(X+'HandIndex1')).sub(wp(S(X+'HandPinky1'))).applyQuaternion(RQ);roll(T[X+'Hand'],T[X+'HandMiddle1'],T[X+'HandIndex1'],T[X+'HandPinky1'],side)}
        for(const F of ['Thumb','Index','Middle','Ring','Pinky'])for(let i=1;i<=3;i++)pair(X+'Hand'+F+i,X+'Hand'+F+(i+1),X+'Hand'+F+i,X+'Hand'+F+(i+1));
        pair(X+'UpLeg',X+'Leg',X+'UpLeg',X+'Leg');pair(X+'Leg',X+'Foot',X+'Leg',X+'Foot');pair(X+'Foot',X+'ToeBase',X+'Foot',X+'ToeBase')}}
    const mixer=new THREE.AnimationMixer(sm),out=[],r4=x=>Math.round(x*1e4)/1e4;
    const speeds={};
    for(const clip of clips){const nm=names[clip.name]||names['*'];if(!nm)continue;
      mixer.stopAllAction();const act=mixer.clipAction(clip);act.reset().play();
      /* ground speed from the hips' travel over the clip (the clip itself is made in place) */
      mixer.setTime(0);sm.updateMatrixWorld(true);const h0=wp(S('Hips'));mixer.setTime(clip.duration-1e-4);sm.updateMatrixWorld(true);const h1=wp(S('Hips'));
      speeds[nm]=+(Math.hypot(h1.x-h0.x,h1.z-h0.z)*k/clip.duration).toFixed(3);
      const n=Math.max(2,Math.round(clip.duration*FPS)+1),times=[],Q=new Map(TRK.map(b=>[b,[]])),HP=[];
      for(let i=0;i<n;i++){const t=Math.min(clip.duration,i/FPS);mixer.setTime(t);match();times.push(r4(t));
        for(const b of TRK){const q=b.quaternion,A=Q.get(b),L=A.length;let s=1;if(L&&(q.x*A[L-4]+q.y*A[L-3]+q.z*A[L-2]+q.w*A[L-1])<0)s=-1;A.push(r4(q.x*s),r4(q.y*s),r4(q.z*s),r4(q.w*s))}
        HP.push(r4(T.Hips.position.x),r4(T.Hips.position.y),r4(T.Hips.position.z))}
      const tracks=TRK.map(b=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',times,Q.get(b).map(x=>Math.round(x*2000)/2000)));tracks.push(new THREE.VectorKeyframeTrack(T.Hips.name+'.position',times,HP));
      const kept=[];for(const t of tracks){t.optimize();const vv=t.values,sz=t.getValueSize();let still=true;for(let i=sz;i<vv.length;i++)if(Math.abs(vv[i]-vv[i%sz])>1e-3){still=false;break}
        const b=tm.getObjectByName(t.name.split('.')[0]);if(still&&!/Hips/.test(t.name)&&b&&TREST.has(b)){const r=TREST.get(b).q;if(Math.abs(vv[0]-r.x)+Math.abs(vv[1]-r.y)+Math.abs(vv[2]-r.z)+Math.abs(vv[3]-r.w)<2e-3)continue}
        kept.push(t)}
      out.push(THREE.AnimationClip.toJSON(new THREE.AnimationClip(nm,clip.duration,kept)));act.stop()}
    info[names['*']||Object.values(names)[0]]={flip,k,hip:sHip0.toArray()};
    return {out,k,speeds}}

  /* UAL */
  const UB={};U.scene.traverse(o=>UB[o.name]=o);
  const NAMES={Idle_Loop:'idle',Jog_Fwd_Loop:'jog',Sprint_Loop:'sprint',Jump_Start:'jumpStart',Jump_Loop:'jumpLoop',Jump_Land:'land'};
  const u=retarget(U.scene,n=>UB[UALMAP[n]],U.animations,NAMES);
  const speed={};for(const clip of R.animations){const tr=clip.tracks.find(t=>/^root\.position$/.test(t.name));const nm=NAMES[clip.name];if(!tr||!nm)continue;
    const vv=tr.values,L=vv.length;const ws=new THREE.Vector3();R.scene.getObjectByName('root').parent.getWorldScale(ws);
    speed[nm]=+(Math.hypot((vv[L-3]-vv[0])*ws.x,(vv[L-2]-vv[1])*ws.y,(vv[L-1]-vv[2])*ws.z)/clip.duration*u.k).toFixed(3)}
  /* Mixamo */
  const MXN={Falling_Idle:'fallIdle',Falling_To_Landing:'fallLand',Hanging_Idle:'hang',Male_Sitting_Pose:'sit',Start_Walking:'walkStart',Walking:'walk',Stop_Walking:'walkStop',Swimming:'swim',Treading_Water:'tread',Swimming_To_Edge:'swimEdge'};
  const INPLACE=new Set(['walkStart','walk','walkStop','swim','tread','swimEdge']);
  const mx=[];for(const o of MX){const B={};o.traverse(b=>{const m=b.name.match(/mixamorig\d*:?([A-Za-z0-9]+)$/);if(m&&!B[m[1]])B[m[1]]=b});
    info['clips_'+o.userData.nm]=o.animations.map(c=>[c.name,c.duration]);
    const nm=MXN[o.userData.nm],r=retarget(o,n=>B[n],o.animations.slice(0,1),{'*':nm},true,!INPLACE.has(nm));mx.push(...r.out);if(INPLACE.has(nm))speed[nm]=r.speeds[nm]}
  window.RESULT={info,speed,clips:[...u.out,...mx]}}
run().catch(e=>{window.RESULT={error:String(e)+e.stack}});
