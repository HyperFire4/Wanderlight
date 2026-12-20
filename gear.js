/* Travel gear: a paraglider for flying off high ground, and an underwater scooter for fast diving */
import * as THREE from 'three';
import {camera,scene} from './scene.js';
import {H,PEAK,WORLD_R} from './island.js';
import {pushOut,surfaceBelow,pushProps} from './solids.js';
import {JET,onJetty} from './worldplan.js';
import {pl,SURF} from './player.js';
import {ac,master,soundOn} from './audio.js';
import {$,clamp,MOBILE} from './util.js';

export const gear={vmax:0,glide:false,scoot:false,v:0,bank:0,lastYaw:0,hinted:false};
/* hand holds for the player character: [left, right] */
export const GRIPS={glide:[null,null],scoot:[null,null]};
let riserGeo=null;const TOG=[],_gh=new THREE.Vector3();
/* put the riser handles at the hands (world points); null puts them where hands would be */
/* the hands are measured before the rig moves this frame, so they're kept and applied at the end of updateGear */
const HANDP=[null,null].map(()=>new THREE.Vector3());let handsSet=false;
export function setGlideHands(L,R){if(L&&R){HANDP[0].copy(L);HANDP[1].copy(R);handsSet=true}else handsSet=false}
function applyGlideHands(L,R){if(!riserGeo)return;rig.updateMatrixWorld(true);const pa=riserGeo.attributes.position;
  [[L,-1],[R,1]].forEach(([p,sg],i)=>{if(p)_gh.copy(wing.worldToLocal(_gh.copy(p)));else _gh.set(sg*.3,-6.3,.15);
    pa.setXYZ(i*2,sg*.55,-5.2,.1);pa.setXYZ(i*2+1,_gh.x,_gh.y+.06,_gh.z);TOG[i].position.copy(_gh);TOG[i].lookAt(wing.localToWorld(new THREE.Vector3(sg*.55,-5.2,.1)));TOG[i].rotateX(Math.PI/2)});
  pa.needsUpdate=true}
let rig,pivot,hands,lastYawS=0,props=[],wing,scooter,lamp=null,openT=0,hum=null,humG=null;

function say(t){const el=$('toast');if(!el)return;el.textContent=t;el.classList.add('show');clearTimeout(say.t);say.t=setTimeout(()=>el.classList.remove('show'),3400)}

export function initGear(){
  scene.add(camera);
  /* both rigs hang off the player (not the camera), so a player body can be added later */
  rig=new THREE.Group();scene.add(rig);
  /* paraglider: a full-size wing about 7 m overhead, joined by lines to two carabiners at the shoulders */
  pivot=new THREE.Group();pivot.position.set(0,-.35,0);rig.add(pivot);wing=new THREE.Group();pivot.add(wing);
  const SPAN=11.5,R=6.8,CH=2.7,half=SPAN/2/R;
  const surf=(lift,cells)=>{const g=new THREE.PlaneGeometry(1,1,48,6),p=g.attributes.position,col=[];
    const cA=new THREE.Color('#ff7a3a'),cB=new THREE.Color('#fff1d8'),cC=new THREE.Color('#2e6f95'),cD=new THREE.Color('#ffb347');
    for(let i=0;i<p.count;i++){const u=p.getX(i)+.5,v=p.getY(i)+.5,a=(u-.5)*2*half;
      const prof=Math.sin(Math.min(1,v*1.15)*Math.PI)*.32*(1-.4*Math.abs(u-.5)*2)*lift;   // aerofoil thickness, thinner at the tips
      const r=R+prof,tip=Math.pow(Math.abs(u-.5)*2,3);
      p.setXYZ(i,Math.sin(a)*r,Math.cos(a)*r-R,(v-.5)*CH*(1-.35*tip)+tip*.4);
      const cell=Math.floor(u*cells),c=Math.abs(cell-cells/2+.5)<1.1?cC:cell%4===1?cD:(cell%2?cA:cB);
      const shade=lift>0?1:.72;col.push(c.r*shade,c.g*shade,c.b*shade)}
    g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();return g};
  const wm=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  wing.add(new THREE.Mesh(surf(1,24),wm),new THREE.Mesh(surf(-.25,24),wm));
  const lp=[],att=[];for(const s of[-1,1])for(let k=0;k<7;k++){const a=s*(.08+k*.135)*half,r=R-.05;for(const z of[-.8,.5])att.push([s,Math.sin(a)*r,Math.cos(a)*r-R,z])}
  /* lines: canopy -> riser splits about 1.6 m above the harness -> carabiner */
  for(const [s,x,y,z] of att){lp.push(x,y,z, s*.55,-5.2,.1)}

  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));
  wing.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:'#2a2547',transparent:true,opacity:.55})));
  /* risers: from each line split down to a handle in each hand. They follow the hands (setGlideHands), so he always holds them */
  riserGeo=new THREE.BufferGeometry();riserGeo.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(12),3));
  const riser=new THREE.LineSegments(riserGeo,new THREE.LineBasicMaterial({color:'#1d1a33'}));riser.frustumCulled=false;wing.add(riser);
  const hm=new THREE.MeshLambertMaterial({color:'#e8e2d4'}),hd=new THREE.MeshLambertMaterial({color:'#2a2547'});
  for(const sg of[-1,1]){const t=new THREE.Group();t.add(new THREE.Mesh(new THREE.CapsuleGeometry(.03,.11,4,8).rotateZ(Math.PI/2),hd));
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.045,.012,6,12),hm);ring.position.y=.06;t.add(ring);wing.add(t);TOG.push(t)}
  applyGlideHands(null,null);
  wing.position.set(0,6.95,-.15);wing.visible=false;
  /* underwater scooter: sleek pearl hull, twin glowing thrusters, swept fins, lit visor */
  hands=new THREE.Group();rig.add(hands);scooter=new THREE.Group();hands.add(scooter);
  const pearl=new THREE.MeshLambertMaterial({color:'#cfd8de'}),dark=new THREE.MeshLambertMaterial({color:'#23263a'}),
    teal=new THREE.MeshBasicMaterial({color:'#38f2ff'}),glass=new THREE.MeshLambertMaterial({color:'#123a52',emissive:'#06202e'});
  const prof=[];for(let i=0;i<=24;i++){const t=i/24;prof.push(new THREE.Vector2(.21*Math.pow(Math.sin(Math.PI*Math.pow(t,.8)),.7)*(1-.25*t)+.001,(t-.5)*1.15))}
  const body=new THREE.Mesh(new THREE.LatheGeometry(prof,28).rotateX(-Math.PI/2).scale(1.15,.8,1),pearl);
  const visor=new THREE.Mesh(new THREE.SphereGeometry(.17,20,12,0,Math.PI*2,0,Math.PI/2).scale(1,.55,1.6),glass);visor.position.set(0,.1,-.12);
  const stripe=new THREE.Mesh(new THREE.TorusGeometry(.215,.012,6,40).scale(1.15,.8,1),teal);stripe.position.z=.12;
  const stripe2=stripe.clone();stripe2.position.z=-.2;stripe2.scale.multiplyScalar(.93);
  scooter.add(body,visor,stripe,stripe2);props=[];
  for(const s of[-1,1]){const pod=new THREE.Group();pod.position.set(s*.36,-.04,.12);
    const shell=new THREE.Mesh(new THREE.CylinderGeometry(.085,.1,.42,18,1,true).rotateX(Math.PI/2),pearl);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.095,.016,8,24),teal);ring.position.z=.21;
    const core=new THREE.Mesh(new THREE.CircleGeometry(.085,18),new THREE.MeshBasicMaterial({color:'#7ff9ff',transparent:true,opacity:.6,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,depthWrite:false}));core.position.z=.2;
    const blade=new THREE.Mesh(new THREE.BoxGeometry(.16,.018,.01),dark);blade.position.z=.18;const blade2=blade.clone();blade2.rotation.z=Math.PI/2;
    const arm=new THREE.Mesh(new THREE.BoxGeometry(.2,.03,.16),pearl);arm.position.set(-s*.12,0,0);
    pod.add(shell,ring,core,blade,blade2,arm);scooter.add(pod);props.push({blade,blade2,core})}
  for(const s of[-1,1]){const fin=new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,-.1),new THREE.Vector3(s*.3,-.06,.32),new THREE.Vector3(0,0,.3)]),pearl);fin.material.side=THREE.DoubleSide;fin.position.y=-.06;scooter.add(fin)}
  const tail=new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,0,.05),new THREE.Vector3(0,.2,.45),new THREE.Vector3(0,0,.45)]),pearl);tail.position.y=.08;scooter.add(tail);
  for(const s of[-1,1]){const grip=new THREE.Mesh(new THREE.CapsuleGeometry(.032,.1,4,8).rotateZ(Math.PI/2),dark);grip.position.set(s*.27,.1,.28);
    const post=new THREE.Mesh(new THREE.BoxGeometry(.03,.1,.03),dark);post.position.set(s*.2,.06,.28);scooter.add(grip,post);
    const m=new THREE.Object3D();m.position.set(s*.27,.1,.3);scooter.add(m);GRIPS.scoot[s>0?1:0]=m}
  const lampLens=new THREE.Mesh(new THREE.CircleGeometry(.07,16),new THREE.MeshBasicMaterial({color:'#e9fdff'}));lampLens.position.set(0,-.02,-.66);lampLens.rotation.y=Math.PI;scooter.add(lampLens);
  scooter.position.set(0,-.72,-1.3);scooter.rotation.x=.18;scooter.scale.setScalar(.85);scooter.visible=false;
}

export function toggleScooter(){gear.scoot=!gear.scoot;const b=$('scoot');if(b)b.classList.toggle('on',gear.scoot);
  say(gear.scoot?(pl.swim?'Scooter on: look where you want to go':'Scooter ready: it starts when you are in the water'):'Scooter off')}

/* height of your feet above whatever is below: Kinara, the sea, or a sky island, the castle and its buildings
   (it used to look at Kinara only, so on a sky island every jump opened the glider instead) */
function altitude(){const g=onJetty(pl.x,pl.z)?Math.max(H(pl.x,pl.z),JET.y+.07):H(pl.x,pl.z);return pl.y-1.7-Math.max(g,0,surfaceBelow(pl.x,pl.z,pl.y-1.5))}
export function canGlide(){return !pl.ground&&!pl.swim&&!gear.glide&&altitude()>1.6}
export function openGlider(){gear.glide=true;openT=0;gear.v=Math.max(9,Math.hypot(pl.vx,pl.vz));gear.lastYaw=pl.yaw;pl.vy=Math.max(pl.vy,-1);
  if(!gear.hinted){gear.hinted=true;say('Glider open (look up to see the wing). Look down to dive faster, up to slow down. Space to let go.')}}
export function closeGlider(){gear.glide=false;pl.vy=-1.5;pl.vx=pl.vz=0}
export function fallHint(){if(!gear.hinted&&altitude()>4){gear.hinted=true;say(MOBILE?'Tap Jump in the air to open your glider':'Press Space in the air to open your glider')}}

/* one physics step while gliding */
export function glideStep(dt,mx,mz,run){
  const tgt=clamp(13-pl.pitch*15+(mz<-.5?-4:0)+(run?3:0),7,26);gear.v+=(tgt-gear.v)*Math.min(1,dt*.9);
  pl.yaw-=mx*dt*1.1;
  const sy=Math.sin(pl.yaw),cy=Math.cos(pl.yaw);
  let vy=-1.55-Math.max(0,-pl.pitch)*gear.v*.5+Math.max(0,pl.pitch)*.9;
  const dp=Math.hypot(pl.x-PEAK.x,pl.z-PEAK.z);vy+=2.6*Math.exp(-dp*dp/(2*45*45));
  let nx=pl.x-sy*gear.v*dt,nz=pl.z-cy*gear.v*dt;const r=Math.hypot(nx,nz);
  if(r>WORLD_R-15){const want=Math.atan2(nx,nz);pl.yaw+=Math.sign(Math.sin(want-pl.yaw))*dt*1.4}
  if(r<WORLD_R){pl.x=nx;pl.z=nz}
  pl.vx=-sy*gear.v;pl.vz=-cy*gear.v;pl.y+=vy*dt;pl.vy=vy;
  const yr=(pl.yaw-gear.lastYaw)/Math.max(dt,1e-3);gear.lastYaw=pl.yaw;gear.bank+=(clamp(-yr*.22,-.45,.45)-gear.bank)*Math.min(1,dt*3);
  const h=H(pl.x,pl.z),deck=onJetty(pl.x,pl.z)?JET.y+.07:-99,sf=surfaceBelow(pl.x,pl.z,pl.y-1.2),ground=Math.max(h,deck,sf);pushOut(pl,.6);pushProps(pl,.5);
  if((ground>-1.35||sf>-1e9)&&pl.y-1.7<=ground+.15){gear.glide=false;pl.y=ground+1.7;pl.vy=0;pl.ground=true;pl.vx=pl.vz=0;say('Landed')}
  else if(ground<=-1.35&&pl.y<=SURF+.5){gear.glide=false;pl.vy=-2.5}
}

/* visuals, camera feel and sound */
let fovNow=70;
export function updateGear(dt,T){
  rig.position.set(pl.x,pl.y,pl.z);rig.rotation.set(0,pl.yaw,0);hands.rotation.set(pl.pitch,0,0);
  wing.visible=gear.glide;scooter.visible=gear.scoot&&pl.swim;
  if(!gear.glide)gear.bank+=(0-gear.bank)*Math.min(1,dt*4);
  if(gear.glide){openT=Math.min(1,openT+dt*1.4);const e=1-Math.pow(1-openT,3);
    wing.scale.set(.3+.7*e,1,.5+.5*e);
    /* the wing rises from behind on opening, swings out on the turn side, and sways gently */
    pivot.rotation.set(.9*(1-e)+Math.sin(T*.9)*.02,0,gear.bank*.85+Math.sin(T*.6)*.015)}
  {const yr=(pl.yaw-lastYawS)/Math.max(dt,1e-3);lastYawS=pl.yaw;gear.turn=(gear.turn||0)+(yr*.12-(gear.turn||0))*Math.min(1,dt*5)}
  const moving=Math.hypot(pl.vx,pl.vz);
  if(scooter.visible){for(const p of props){p.blade.rotation.z+=dt*40;p.blade2.rotation.z=p.blade.rotation.z+Math.PI/2;p.core.material.opacity=.35+.55*Math.min(1,moving/12)}scooter.position.y=-.72+Math.sin(T*3)*.012;scooter.rotation.z=-clamp(gear.turn||0,-.3,.3)}
  if(scooter.visible&&!lamp){lamp=new THREE.SpotLight('#cff6ff',0,38,.5,.55,1.2);lamp.position.set(0,0,-.7);const tgt=new THREE.Object3D();tgt.position.set(0,-.6,-10);scooter.add(lamp,tgt);lamp.target=tgt}
  if(lamp)lamp.intensity=scooter.visible?Math.PI*4:0;
  if(gear.glide)applyGlideHands(handsSet?HANDP[0]:null,handsSet?HANDP[1]:null);
  const fov=70+(gear.glide?clamp((gear.v-9)*.9,0,14):0)+(scooter.visible?clamp(moving*.6,0,7):0);
  if(Math.abs(fov-fovNow)>.05){fovNow+=(fov-fovNow)*Math.min(1,dt*3);camera.fov=fovNow;camera.updateProjectionMatrix()}
  if(ac&&!hum){try{hum=ac.createOscillator();const f=ac.createBiquadFilter();humG=ac.createGain();hum.type='sawtooth';hum.frequency.value=90;f.type='lowpass';f.frequency.value=380;humG.gain.value=0;hum.connect(f);f.connect(humG);humG.connect(master);hum.start()}catch(e){hum=null}}
  if(humG){humG.gain.setTargetAtTime(scooter.visible&&soundOn?.025+.03*Math.min(1,moving/9):0,ac.currentTime,.15);hum.frequency.setTargetAtTime(80+moving*6,ac.currentTime,.2)}
}
