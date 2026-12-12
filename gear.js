/* Travel gear: a paraglider for flying off high ground, and an underwater scooter for fast diving */
import * as THREE from 'three';
import {camera,scene} from './scene.js';
import {H,PEAK} from './island.js';
import {JET,onJetty} from './worldplan.js';
import {pl,SURF} from './player.js';
import {ac,master,soundOn} from './audio.js';
import {$,clamp,MOBILE} from './util.js';

export const gear={glide:false,scoot:false,v:0,bank:0,lastYaw:0,hinted:false};
let wing,scooter,lamp=null,prop,hum=null,humG=null;

function say(t){const el=$('toast');if(!el)return;el.textContent=t;el.classList.add('show');clearTimeout(say.t);say.t=setTimeout(()=>el.classList.remove('show'),3400)}

export function initGear(){
  scene.add(camera);
  /* paraglider canopy: an arched wing of coloured cells framing the top of the view */
  const g=new THREE.PlaneGeometry(1,1,28,3),p=g.attributes.position,col=[],R=3.4,span=2.3,chord=1.7,cA=new THREE.Color('#ff8a4a'),cB=new THREE.Color('#fff1d8'),cC=new THREE.Color('#3a6f8f');
  for(let i=0;i<p.count;i++){const u=p.getX(i),v=p.getY(i),a=u*span;
    const x=Math.sin(a)*R,y=(Math.cos(a)-1)*R*.62+Math.sin((v+.5)*Math.PI)*.18,z=-v*chord;p.setXYZ(i,x,y,z);
    const cell=Math.floor((u+.5)*14);const c=cell===6||cell===7?cC:(cell%2?cA:cB);col.push(c.r,c.g,c.b)}
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.computeVertexNormals();
  wing=new THREE.Group();
  wing.add(new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#3a2414'})));
  const lm=new THREE.LineBasicMaterial({color:'#2a2547',transparent:true,opacity:.5}),lp=[];
  for(const s of[-1,1])for(let k=0;k<5;k++){const a=s*(.15+k*.2)*span*.5;lp.push(Math.sin(a)*R,(Math.cos(a)-1)*R*.62,-.4, s*.35,-3.2,.4)}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(lp,3));wing.add(new THREE.LineSegments(lg,lm));
  wing.position.set(0,1.75,-2.6);wing.visible=false;camera.add(wing);
  /* underwater scooter: a rounded hull with handles and a glowing propeller ring, low in the view */
  scooter=new THREE.Group();
  const hull=new THREE.Mesh(new THREE.CapsuleGeometry(.17,.5,8,16).rotateX(Math.PI/2),new THREE.MeshLambertMaterial({color:'#ffc23a'}));
  const nose=new THREE.Mesh(new THREE.SphereGeometry(.12,16,10),new THREE.MeshLambertMaterial({color:'#7fd8e8',emissive:'#1a4a55'}));nose.position.z=-.42;
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.2,.03,8,24),new THREE.MeshLambertMaterial({color:'#2a2547'}));ring.position.z=.36;
  prop=new THREE.Mesh(new THREE.CircleGeometry(.17,20),new THREE.MeshBasicMaterial({color:'#5ff4ff',transparent:true,opacity:.55,side:THREE.DoubleSide}));prop.position.z=.37;
  const bar=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,.72,8).rotateZ(Math.PI/2),new THREE.MeshLambertMaterial({color:'#2a2547'}));bar.position.set(0,.12,.12);
  for(const s of[-1,1]){const grip=new THREE.Mesh(new THREE.CylinderGeometry(.04,.04,.14,8).rotateZ(Math.PI/2),new THREE.MeshLambertMaterial({color:'#3b3466'}));grip.position.set(s*.38,.12,.12);scooter.add(grip)}
  scooter.add(hull,nose,ring,prop,bar);scooter.position.set(0,-.5,-.95);scooter.rotation.x=.12;scooter.visible=false;camera.add(scooter);
}

export function toggleScooter(){gear.scoot=!gear.scoot;const b=$('scoot');if(b)b.classList.toggle('on',gear.scoot);
  say(gear.scoot?(pl.swim?'Scooter on: look where you want to go':'Scooter ready: it starts when you are in the water'):'Scooter off')}

function altitude(){const g=onJetty(pl.x,pl.z)?Math.max(H(pl.x,pl.z),JET.y+.07):H(pl.x,pl.z);return pl.y-1.7-Math.max(g,0)}
export function canGlide(){return !pl.ground&&!pl.swim&&!gear.glide&&altitude()>1.6}
export function openGlider(){gear.glide=true;gear.v=Math.max(9,Math.hypot(pl.vx,pl.vz));gear.lastYaw=pl.yaw;pl.vy=Math.max(pl.vy,-1);
  if(!gear.hinted){gear.hinted=true;say('Glider open: look down to speed up, up to slow down. Space to let go.')}}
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
  if(r>425){const want=Math.atan2(nx,nz);pl.yaw+=Math.sign(Math.sin(want-pl.yaw))*dt*1.4}
  if(r<440){pl.x=nx;pl.z=nz}
  pl.vx=-sy*gear.v;pl.vz=-cy*gear.v;pl.y+=vy*dt;pl.vy=vy;
  const yr=(pl.yaw-gear.lastYaw)/Math.max(dt,1e-3);gear.lastYaw=pl.yaw;gear.bank+=(clamp(-yr*.22,-.45,.45)-gear.bank)*Math.min(1,dt*3);
  const h=H(pl.x,pl.z),deck=onJetty(pl.x,pl.z)?JET.y+.07:-99,ground=Math.max(h,deck);
  if(ground>-1.35&&pl.y-1.7<=ground+.15){gear.glide=false;pl.y=ground+1.7;pl.vy=0;pl.ground=true;pl.vx=pl.vz=0;say('Landed')}
  else if(ground<=-1.35&&pl.y<=SURF+.5){gear.glide=false;pl.vy=-2.5}
}

/* visuals, camera feel and sound */
let fovNow=70;
export function updateGear(dt,T){
  wing.visible=gear.glide;scooter.visible=gear.scoot&&pl.swim;
  if(!gear.glide)gear.bank+=(0-gear.bank)*Math.min(1,dt*4);
  if(gear.glide){wing.rotation.z=-gear.bank*.4+Math.sin(T*1.7)*.015;wing.position.y=1.75+Math.sin(T*2.3)*.03}
  const moving=Math.hypot(pl.vx,pl.vz);
  if(scooter.visible){prop.rotation.z+=dt*30;prop.material.opacity=.35+.3*Math.min(1,moving/8);scooter.position.y=-.5+Math.sin(T*3)*.01}
  if(scooter.visible&&!lamp){lamp=new THREE.SpotLight('#cff6ff',0,38,.5,.55,1.2);lamp.position.set(0,-.3,-.6);const tgt=new THREE.Object3D();tgt.position.set(0,-1,-10);camera.add(lamp,tgt);lamp.target=tgt}
  if(lamp)lamp.intensity=scooter.visible?Math.PI*4:0;
  const fov=70+(gear.glide?clamp((gear.v-9)*.9,0,14):0)+(scooter.visible?clamp(moving*.6,0,7):0);
  if(Math.abs(fov-fovNow)>.05){fovNow+=(fov-fovNow)*Math.min(1,dt*3);camera.fov=fovNow;camera.updateProjectionMatrix()}
  if(ac&&!hum){try{hum=ac.createOscillator();const f=ac.createBiquadFilter();humG=ac.createGain();hum.type='sawtooth';hum.frequency.value=90;f.type='lowpass';f.frequency.value=380;humG.gain.value=0;hum.connect(f);f.connect(humG);humG.connect(master);hum.start()}catch(e){hum=null}}
  if(humG){humG.gain.setTargetAtTime(scooter.visible&&soundOn?.025+.03*Math.min(1,moving/9):0,ac.currentTime,.15);hum.frequency.setTargetAtTime(80+moving*6,ac.currentTime,.2)}
}
