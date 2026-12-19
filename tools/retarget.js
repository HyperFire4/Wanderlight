/* Dev tool: retargets Quaternius' Universal Animation Library (CC0, UE-style skeleton) onto the
   Rogue Warrior's Mixamo skeleton and returns compact clip JSON for public/hero_anims.json.
   Limbs are matched by bone direction (so T-pose vs A-pose rests don't matter), hands also by palm roll,
   pelvis/spine/neck/head by world-space rotation change from the bind pose. Run with `npx vite`, open /tools/retarget.html. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
const load=u=>new Promise((r,j)=>{const l=new GLTFLoader();l.setMeshoptDecoder(MeshoptDecoder);l.load(u,r,undefined,j)});
const EYE=1.68,FPS=30;
async function run(){
  const [H,U,R]=await Promise.all([load('../public/hero.glb'),load('./ual.glb'),load('./ual_rm.glb')]);
  const T={},S={};
  H.scene.traverse(o=>{if(o.isBone){const m=o.name.match(/mixamorig:?([A-Za-z0-9]+?)_\d+$/);if(m&&!T[m[1]])T[m[1]]=o}});
  U.scene.traverse(o=>{if(o.isBone||o.type==='Bone'||o.isObject3D)S[o.name]=o});
  const tm=H.scene,sm=U.scene;tm.updateMatrixWorld(true);
  const v=new THREE.Vector3(),w=new THREE.Vector3();T.Head.getWorldPosition(v);tm.scale.setScalar(EYE/(v.y+.0075));tm.updateMatrixWorld(true);sm.updateMatrixWorld(true);
  const wp=(o,out=new THREE.Vector3())=>o.getWorldPosition(out),wq=(o,out=new THREE.Quaternion())=>o.getWorldQuaternion(out);
  /* rests */
  const TREST=new Map();tm.traverse(o=>{if(o.isBone)TREST.set(o,{q:o.quaternion.clone(),p:o.position.clone()})});
  const SBIND=new Map();sm.traverse(o=>SBIND.set(o,{q:o.quaternion.clone(),p:o.position.clone(),s:o.scale.clone()}));
  const sBindW={},tRestW={};
  for(const n of ['pelvis','spine_01','spine_02','spine_03','neck_01','Head'])sBindW[n]=wq(S[n]);
  for(const n of ['Hips','Spine','Spine1','Spine2','Neck','Head'])tRestW[n]=wq(T[n]);
  const sPel0=wp(S.pelvis),tHip0=wp(T.Hips);
  /* facing: Mixamo faces +z with its left on +x */
  const sLeft=wp(S.thigh_l).sub(wp(S.thigh_r)),sFwd=wp(S.ball_l).sub(wp(S.foot_l));
  const flip=sLeft.x<0;const RQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),flip?Math.PI:0),RQi=RQ.clone().invert();
  const k=tHip0.y/sPel0.y;
  const info={flip,sLeft:sLeft.toArray(),sFwd:sFwd.toArray(),k,sPel0:sPel0.toArray(),tHip0:tHip0.toArray()};
  /* pose matching */
  const _pq=new THREE.Quaternion(),_w=new THREE.Quaternion(),_q=new THREE.Quaternion(),a=new THREE.Vector3(),c=new THREE.Vector3(),d=new THREE.Vector3();
  const setWorld=(b,W)=>{b.parent.getWorldQuaternion(_pq);b.quaternion.copy(_pq.invert().multiply(W));b.updateMatrixWorld(true)};
  const rotW=(b,q)=>{b.getWorldQuaternion(_w);_w.premultiply(q);setWorld(b,_w)};
  const dirS=(p,ch,out)=>out.copy(wp(ch,c)).sub(wp(p,a)).normalize().applyQuaternion(RQ);
  const aim=(b,ch,dir)=>{wp(b,a);wp(ch,c);c.sub(a).normalize();_q.setFromUnitVectors(c,dir);rotW(b,_q)};
  /* roll a bone about its own aim axis so a side vector lines up */
  const roll=(b,axisCh,sideA,sideB,want)=>{const ax=wp(axisCh,new THREE.Vector3()).sub(wp(b,a)).normalize();
    const cur=wp(sideA,new THREE.Vector3()).sub(wp(sideB,c));cur.addScaledVector(ax,-cur.dot(ax)).normalize();
    const wv=want.clone().addScaledVector(ax,-want.dot(ax)).normalize();if(!isFinite(cur.x)||!isFinite(wv.x))return;
    const ang=Math.atan2(new THREE.Vector3().crossVectors(cur,wv).dot(ax),cur.dot(wv));_q.setFromAxisAngle(ax,ang);rotW(b,_q)};
  const ROT=[['pelvis','Hips'],['spine_01','Spine'],['spine_02','Spine1'],['spine_03','Spine2'],['neck_01','Neck'],['Head','Head']];
  const FING=[['thumb','Thumb'],['index','Index'],['middle','Middle'],['ring','Ring'],['pinky','Pinky']];
  function match(){
    for(const [b,r] of TREST){b.quaternion.copy(r.q);b.position.copy(r.p)}tm.updateMatrixWorld(true);sm.updateMatrixWorld(true);
    /* pelvis height and sway */
    const dp=wp(S.pelvis).sub(sPel0).multiplyScalar(k).applyQuaternion(RQ);const hp=tHip0.clone().add(dp);T.Hips.position.copy(T.Hips.parent.worldToLocal(hp));T.Hips.updateMatrixWorld(true);
    for(const [s,t] of ROT){const D=wq(S[s]).multiply(sBindW[s].clone().invert());D.premultiply(RQ).multiply(RQi);setWorld(T[t],D.multiply(tRestW[t].clone()))}
    for(const [sd,TD] of [['l','Left'],['r','Right']]){
      aim(T[TD+'Shoulder'],T[TD+'Arm'],dirS(S['clavicle_'+sd],S['upperarm_'+sd],d));
      aim(T[TD+'Arm'],T[TD+'ForeArm'],dirS(S['upperarm_'+sd],S['lowerarm_'+sd],d));
      aim(T[TD+'ForeArm'],T[TD+'Hand'],dirS(S['lowerarm_'+sd],S['hand_'+sd],d));
      aim(T[TD+'Hand'],T[TD+'HandMiddle1'],dirS(S['hand_'+sd],S['middle_01_'+sd],d));
      const side=wp(S['index_01_'+sd]).sub(wp(S['pinky_01_'+sd])).applyQuaternion(RQ);
      roll(T[TD+'Hand'],T[TD+'HandMiddle1'],T[TD+'HandIndex1'],T[TD+'HandPinky1'],side);
      for(const [f,F] of FING){const n=['01','02','03','04_leaf'];for(let i=0;i<3;i++){const tb=T[TD+'Hand'+F+(i+1)],tc=T[TD+'Hand'+F+(i+2)];const sb=S[f+'_'+n[i]+'_'+sd],sc=S[f+'_'+n[i+1]+'_'+sd];if(tb&&tc&&sb&&sc)aim(tb,tc,dirS(sb,sc,d))}}
      aim(T[TD+'UpLeg'],T[TD+'Leg'],dirS(S['thigh_'+sd],S['calf_'+sd],d));
      aim(T[TD+'Leg'],T[TD+'Foot'],dirS(S['calf_'+sd],S['foot_'+sd],d));
      aim(T[TD+'Foot'],T[TD+'ToeBase'],dirS(S['foot_'+sd],S['ball_'+sd],d));
      if(T[TD+'ToeEnd']||T[TD+'Toe'])0;}
  }
  const TRK=[...new Set([...TREST.keys()])].filter(b=>!/End$|_end/i.test(b.name)&&!/HeadTop/.test(b.name));
  const NAMES={Idle_Loop:'idle',Walk_Loop:'walk',Jog_Fwd_Loop:'jog',Sprint_Loop:'sprint',Swim_Fwd_Loop:'swim',Swim_Idle_Loop:'tread',Jump_Start:'jumpStart',Jump_Loop:'jumpLoop',Jump_Land:'land'};
  const mixer=new THREE.AnimationMixer(sm),out=[],r4=x=>Math.round(x*1e4)/1e4;
  for(const clip of U.animations){const nm=NAMES[clip.name];if(!nm)continue;
    mixer.stopAllAction();const act=mixer.clipAction(clip);act.reset().play();
    const n=Math.max(2,Math.round(clip.duration*FPS)+1),times=[],Q=new Map(TRK.map(b=>[b,[]])),HP=[];
    for(let i=0;i<n;i++){const t=Math.min(clip.duration,i/FPS);mixer.setTime(t);match();times.push(r4(t));
      for(const b of TRK){const q=b.quaternion,A=Q.get(b),L=A.length;let s=1;if(L&&(q.x*A[L-4]+q.y*A[L-3]+q.z*A[L-2]+q.w*A[L-1])<0)s=-1;A.push(r4(q.x*s),r4(q.y*s),r4(q.z*s),r4(q.w*s))}
      HP.push(r4(T.Hips.position.x),r4(T.Hips.position.y),r4(T.Hips.position.z))}
    const tracks=TRK.map(b=>new THREE.QuaternionKeyframeTrack(b.name+'.quaternion',times,Q.get(b).map(x=>Math.round(x*2000)/2000)));tracks.push(new THREE.VectorKeyframeTrack(T.Hips.name+'.position',times,HP));
    /* drop keys that a straight line through their neighbours already gives, and bones that never move */
    const kept=[];for(const t of tracks){t.optimize();const vv=t.values,sz=t.getValueSize();let still=true;for(let i=sz;i<vv.length;i++)if(Math.abs(vv[i]-vv[i%sz])>1e-3){still=false;break}
      if(still&&!/Hips/.test(t.name)&&T.Hips.name&&TREST.has(tm.getObjectByName(t.name.split('.')[0]))){const b=tm.getObjectByName(t.name.split('.')[0]),r=TREST.get(b).q;if(Math.abs(vv[0]-r.x)+Math.abs(vv[1]-r.y)+Math.abs(vv[2]-r.z)+Math.abs(vv[3]-r.w)<2e-3)continue}
      kept.push(t)}
    out.push(THREE.AnimationClip.toJSON(new THREE.AnimationClip(nm,clip.duration,kept)));act.stop()}
  /* ground speed of each loop from the root-motion file, at the warrior's size */
  const speed={};for(const clip of R.animations){const tr=clip.tracks.find(t=>/^root\.position$/.test(t.name));const nm=NAMES[clip.name];if(!tr||!nm)continue;
    const vv=tr.values,L=vv.length;const sc=R.scene.getObjectByName('root');const ws=new THREE.Vector3();sc.parent.getWorldScale(ws);
    const dx=(vv[L-3]-vv[0])*ws.x,dy=(vv[L-2]-vv[1])*ws.y,dz=(vv[L-1]-vv[2])*ws.z;speed[nm]=+(Math.hypot(dx,dy,dz)/clip.duration*k).toFixed(3);info['rm_'+nm]=[dx,dy,dz]}
  window.RESULT={info,speed,clips:out}}
run().catch(e=>{window.RESULT={error:String(e)+e.stack}});
