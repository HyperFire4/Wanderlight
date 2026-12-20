import * as THREE from 'three';
import {STATE} from './scene.js';
import {TIME,W,camera,renderer,scene} from './scene.js';
import {composer} from './post.js';
import {DIR,H,KNOLL} from './island.js';
import {UW,updateTime} from './time.js';
import {SURF,keys,pl,started,touch} from './player.js';
import {pad,pollGamepads,buzz} from './remote.js';
import {JET,onJetty} from './worldplan.js';
import {ac,lpf,oceanG,splash,windG} from './audio.js';
import {$,MOBILE,clamp} from './util.js';
import {QUAL,adapt,qi} from './quality.js';
import {sky,sun} from './sky.js';
import {near} from './meadow.js';
import {water} from './water.js';
import {CELL,CHUNKS} from './helpers.js';
import {SEAOBJ} from './placement.js';
import {birds,motes} from './build.js';
import {drawMinimap} from './minimap.js';
import {ride,rideStep,rideCamera,updateDragon,floorAt,callDragon,NAME} from './dragon.js';
import {splashBurst,updateWaterFx} from './waterfx.js';
import {SEA_R} from './island.js';
/* start screen: a slow drift around Kinara, rising and falling, always looking back at the island */
let cine=null,cineT0=null;
function cinematic(T){if(!cine)cine={x:pl.x,y:pl.y,z:pl.z,yaw:pl.yaw,pitch:pl.pitch};if(cineT0===null)cineT0=T;const t=(T-cineT0)*.028+2.2;
  const r=255+25*Math.sin(t*1.7),x=Math.cos(t)*r,z=Math.sin(t)*r,y=48+16*Math.sin(t*1.3);pl.x=x;pl.z=z;pl.y=y;
  camera.position.set(x,y,z);camera.lookAt(Math.cos(t+.55)*90,14,Math.sin(t+.55)*90)}
export function endCinematic(){if(cine){pl.x=cine.x;pl.y=cine.y;pl.z=cine.z;pl.yaw=cine.yaw;pl.pitch=cine.pitch;cine=null}}
function toast(t){const el=$('toast');if(!el)return;el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),4200)}
import {pushOut,surfaceBelow,pushProps,propBelow} from './solids.js';
import {lakeAt} from './castleplan.js';
import {groundH} from './terrain.js';
import {WORLD_R} from './island.js';
import {updateCastle} from './castle.js';
import {updateHero,heroCamera,heroFirstPerson} from './hero.js';
import {updateAmbience} from './ambience.js';
import {checkDoors} from './interiors.js';
import {gear,glideStep,canGlide,openGlider,closeGlider,fallHint,updateGear} from './gear.js';

export function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);
  if(composer){composer.setPixelRatio&&composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight)}}
addEventListener('resize',resize);
export const clock=new THREE.Clock();
export const BC={x:KNOLL.x+DIR.x*150,z:KNOLL.z+DIR.y*150};
export let fno=0;
export function frame(){
  const dt=Math.min(clock.getDelta(),.05);TIME.value+=dt;const T=TIME.value;fno++;
  pollGamepads(dt);
  updateTime(started?dt:0);
  if(started){
    let mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+touch.mx+pad.mx;
    let mz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-touch.mz-pad.mz;
    const len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len}
    const run=keys.ShiftLeft||keys.ShiftRight||Math.hypot(touch.mx,touch.mz)>.95||pad.run;
    const up=keys.Space||keys.BtnUp||pad.up,down=keys.KeyC||keys.KeyQ||keys.ControlLeft||keys.BtnDown||pad.down;
    const upEdge=up&&!pl.prevUp;pl.prevUp=up;
    if(ride.on){rideStep(dt,mx,mz,run,up,down,upEdge);if(MOBILE){$('dive').style.display='block';$('jump').textContent='Up'}}
    else{
    const sy=Math.sin(pl.yaw),cy=Math.cos(pl.yaw);
    const h=H(pl.x,pl.z),jet=onJetty(pl.x,pl.z),deck=JET.y+.07+1.7;
    /* the lake on Highcrest is swimmable too: its level stands in for the sea's */
    const lk=lakeAt(pl.x,pl.z),wl=lk===null?0:lk,surf=wl+SURF;pl.surf=surf;
    const swim=lk!==null?pl.y<surf+.05&&surfaceBelow(pl.x,pl.z,wl)<wl-1.35:h<-1.35&&!(jet&&pl.y>=deck-.05)&&pl.y<SURF+.05&&!(surfaceBelow(pl.x,pl.z,pl.y)>SURF-1.7);
    if(swim!==pl.swim){pl.swim=swim;{const b=$('scoot');if(b)b.style.display=swim&&MOBILE?'block':'none'}if(swim){pl.vy*=.25;if(pl.vy<-1){splash();if(lk===null)splashBurst(pl.x,pl.z,.5);buzz(120)}}$('dive').style.display=swim&&MOBILE?'block':'none';$('jump').textContent=swim?'Up':'Jump'}
    if(gear.glide){if(upEdge)closeGlider();else glideStep(dt,mx,mz,run)}
    else if(swim){
      /* the open sea: too rough to swim; if you end up out there, Nila comes to fetch you */
      if(lk===null){const rr=Math.hypot(pl.x,pl.z);if(rr>SEA_R+10){if(!pl.stranded){pl.stranded=true;toast('The open sea is too rough to swim. '+NAME+' is coming for you');callDragon()}pl.vx=pl.vz=0;pl.y=SURF}
       else if(rr>SEA_R){pl.x*=SEA_R/rr;pl.z*=SEA_R/rr;pl.vx*=.3;pl.vz*=.3;if(!pl.seaWarn||T-pl.seaWarn>8){pl.seaWarn=T;toast('The open sea is too rough to swim. Fly out with '+NAME+' (F)')}}}
      if(pl.stranded){}else{const sub=pl.y<-.45,sc=gear.scoot,spd=sc?(run?24:15):(run?5.4:3.1),dive=sub||pl.pitch<-.32;
      const cp=dive?Math.cos(pl.pitch):1,spv=dive?Math.sin(pl.pitch):0;
      const tvx=(-sy*mz*cp+cy*mx)*spd,tvz=(-cy*mz*cp-sy*mx)*spd;let tvy=mz*spv*spd+((up?1:0)-(down?1:0))*spd*.85;
      if(sub&&!up&&!down&&Math.abs(mz)<.1)tvy+=.12;
      const k=Math.min(1,dt*(sc?1.6:3));pl.vx+=(tvx-pl.vx)*k;pl.vz+=(tvz-pl.vz)*k;pl.vy+=(tvy-pl.vy)*Math.min(1,dt*4);
      let nx=pl.x+pl.vx*dt,nz=pl.z+pl.vz*dt;if(Math.hypot(nx,nz)>WORLD_R){nx=pl.x;nz=pl.z;pl.vx=pl.vz=0}
      pl.x=nx;pl.z=nz;pl.y+=pl.vy*dt;pushOut(pl,.5);pushProps(pl,.4);
      let fl=(lk===null?groundH(pl.x,pl.z):surfaceBelow(pl.x,pl.z,pl.y+.6))+.6;
      if(gear.scoot&&lk===null){const sp=Math.sin(pl.pitch),cp=Math.cos(pl.pitch),fwd=1.3*cp+.72*sp,drop=.72*cp-1.3*sp+.35,ax=pl.x-Math.sin(pl.yaw)*fwd,az=pl.z-Math.cos(pl.yaw)*fwd;fl=Math.max(fl,groundH(ax,az)+drop,groundH(pl.x,pl.z)+.95)}
      if(pl.y<fl){pl.y=fl;pl.vy=Math.max(pl.vy,0)}
      if(pl.y>surf){pl.y=surf;pl.vy=Math.min(pl.vy,0)}
      pl.ground=false;pl.bob+=dt*(len>.1?3:1.4);}
    }else{
      const sp=(run?9:4.2)*dt;pl.vx=pl.vz=0;
      let nx=pl.x+(-sy*mz+cy*mx)*sp,nz=pl.z+(-cy*mz-sy*mx)*sp;if(Math.hypot(nx,nz)>WORLD_R){nx=pl.x;nz=pl.z}
      pl.x=nx;pl.z=nz;pushOut(pl,.45);pushProps(pl,.32);
      const hh=H(pl.x,pl.z),onj=onJetty(pl.x,pl.z)&&pl.y>=deck-.4;let sf=Math.max(surfaceBelow(pl.x,pl.z,pl.y-1.1),propBelow(pl.x,pl.z,pl.y-1.1));
      /* on steep island ground a quick stride can rise more than a step: if you were standing, keep climbing onto ground up to 2 m above your feet */
      if(pl.ground){const hi=Math.max(surfaceBelow(pl.x,pl.z,pl.y+.3),propBelow(pl.x,pl.z,pl.y-1.2));if(hi>sf)sf=hi}
      const gy=Math.max((onj?JET.y+.07:hh),sf)+1.7,stand=hh>-1.35||onj||sf>-1e9;
      pl.vy-=12*dt;pl.y+=pl.vy*dt;
      if(stand&&pl.y<=gy){if(gy-pl.y>.3&&pl.vy<=0)pl.y+=(gy-pl.y)*Math.min(1,dt*6);else pl.y=gy;pl.vy=0;pl.ground=true}else if(!stand||pl.y>gy+.35)pl.ground=false;
      if(len>.1&&pl.ground)pl.bob+=dt*(run?13:9);
      if(!pl.ground){fallHint();if(upEdge&&canGlide())openGlider()}
    }
    }
    adapt(dt);
  }else{pl.yaw+=dt*.012}
  camera.position.set(pl.x,pl.y+(pl.swim?(pl.y>(pl.surf??SURF)-.1?Math.sin(T*1.3)*.09:Math.sin(pl.bob)*.04):Math.sin(pl.bob)*.045),pl.z);
  camera.rotation.set(0,0,0);camera.rotateY(pl.yaw);camera.rotateX(pl.pitch);if(gear.bank)camera.rotateZ(gear.bank);
  if(ride.on&&ride.roll)camera.rotateZ(ride.roll);
  updateDragon(dt,T);rideCamera();updateHero(dt);heroCamera();heroFirstPerson(dt);updateWaterFx(dt);
  /* test hook: a fixed camera for screenshots (window.__cam=[x,y,z, lookX,lookY,lookZ]) */
  if(window.__cam){const c=window.__cam;camera.position.set(c[0],c[1],c[2]);camera.lookAt(c[3],c[4],c[5])}
  if(!started&&STATE.ready)cinematic(T);
  updateGear(dt,T);updateCastle(dt);if(!ride.on)checkDoors(dt,toast);
  sky.position.copy(camera.position);if(near)near.userData.U.uCam.value.copy(camera.position);
  if(water)water.position.set(Math.round(pl.x/4)*4,0,Math.round(pl.z/4)*4);
  const L=W.light.value;sun.position.set(pl.x+L.x*220,Math.max(L.y,.05)*220+20,pl.z+L.z*220);sun.target.position.set(pl.x,0,pl.z);
    const uw=camera.position.y<-.08;if(uw!==UW.under){UW.under=uw;fno=0;if(uw){splash();buzz(80)}}
  if(fno%10===0){for(const c of CHUNKS){if(c.maxDist<1e8){const md=c.sea?(UW.under?c.maxDist:Math.min(c.maxDist,65)):c.maxDist;c.m.visible=Math.hypot(c.cx-pl.x,c.cz-pl.z)<md+CELL*.72}}
    for(const o of SEAOBJ)o.m.visible=Math.hypot(o.x-pl.x,o.z-pl.z)<(UW.under?o.dist:Math.min(o.dist,o.dist>200?400:90))}
  if(ac&&lpf)lpf.frequency.setTargetAtTime(UW.under?420:20000,ac.currentTime,.12);
  if(sun.castShadow&&fno%QUAL[qi].every===0)renderer.shadowMap.needsUpdate=true;
  for(const b of birds){if(!b.visible)continue;const i=b.userData.i,a=T*.11+i*.9,r=26+i*5;
    b.position.set(BC.x+Math.cos(a)*r,44+Math.sin(T*.5+i)*3+i,BC.z+Math.sin(a)*r);b.rotation.set(0,-a,0);
    const f=Math.sin(T*7+i*1.7)*.55;b.userData.l.rotation.z=f;b.userData.r.rotation.z=-f}
  /* motes: pollen by day, fireflies at night, specks underwater. Above water they only live over land, a few metres off the shore, and on sky islands and stack tops */
  if(motes&&fno%2===0){const a=motes.geometry.attributes.position,nt=W.night.value,ub=UW.under;if(!motes.base)motes.base=new Float32Array(a.count).fill(-1e9);const base=motes.base;
    for(let i=0;i<a.count;i++){let x=a.getX(i),y=a.getY(i),z=a.getZ(i);
      if(ub){x+=Math.sin(T*2+i)*.01;y+=.05+(i%5)*.012;z+=Math.cos(T*.25+i)*.01;const dx=x-pl.x,dz=z-pl.z;if(dx>30)x-=60;if(dx<-30)x+=60;if(dz>30)z-=60;if(dz<-30)z+=60;if(y>pl.y+12)y=pl.y-4;if(y<pl.y-6)y=pl.y+8;base[i]=-1e9;a.setXYZ(i,x,y,z);continue}
      x+=Math.sin(T*.3+i)*(.008+nt*.04);y+=.006+Math.sin(T*.7+i*1.3)*nt*.02;z+=Math.cos(T*.25+i)*nt*.04;
      const out=Math.abs(x-pl.x)>32||Math.abs(z-pl.z)>32||y>base[i]+7||y<base[i]+.15;
      if(out||base[i]===-1e9){if(((i+fno)&7)!==0&&!out){a.setXYZ(i,x,y,z);continue}
        const nx=pl.x+(Math.random()-.5)*60,nz=pl.z+(Math.random()-.5)*60,g=groundH(nx,nz),s=surfaceBelow(nx,nz,pl.y+40);let b=-1e9;
        if(s>SURF&&s>g)b=s;else if(g>-2.2)b=Math.max(g,SURF);
        if(b>-1e9){base[i]=b;x=nx;z=nz;y=b+.4+Math.random()*4.5}else{base[i]=-1e9;y=-9999}}
      a.setXYZ(i,x,y,z)}a.needsUpdate=true}
  if(ac&&started&&fno%15===7)updateAmbience(T);
  if(ac&&started&&fno%15===0){const h=H(pl.x,pl.z);oceanG.gain.setTargetAtTime(clamp(1-(h-1)/26,.12,1)*.55,ac.currentTime,.5);
    windG.gain.setTargetAtTime(.06+clamp(h/40,0,1)*.2+(gear.glide?clamp(gear.v/40,0,.45):0),ac.currentTime,.3)}
  if(STATE.ready){if(composer&&QUAL[qi].post)composer.render();else renderer.render(scene,camera);if(started)drawMinimap()}
  requestAnimationFrame(frame);
}
