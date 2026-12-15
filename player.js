import {rideAction} from './mounts.js';
import {DIR,H,KNOLL} from './island.js';
import {JET,onJetty} from './worldplan.js';
import {toggleSound} from './audio.js';
import {toggleTime} from './time.js';
import {renderer} from './scene.js';
import {$,MOBILE,clamp} from './util.js';

export const SURF=.35;
export const pl={x:KNOLL.x,z:KNOLL.z,y:0,vx:0,vz:0,swim:false,vy:0,yaw:Math.atan2(-DIR.x,-DIR.y)+.12,pitch:.02,ground:true,bob:0};
export const groundY=(x,z)=>Math.max(H(x,z),-1.1,onJetty(x,z)?JET.y+.07:-99);
export const walkable=(x,z)=>H(x,z)>-1.1||onJetty(x,z);
pl.y=groundY(pl.x,pl.z)+1.7;
export const keys={};
export let started=false,uiHidden=false;
export function setStarted(v){started=v}
export const jump=()=>{if(pl.ground){pl.vy=4.6;pl.ground=false}};
addEventListener('keydown',e=>{keys[e.code]=true;
  if(!started)return;
  if(e.code==='KeyH')toggleUI();if(e.code==='KeyM')toggleSound();if(e.code==='KeyT')toggleTime();if(e.code==='KeyR')rideAction('scooter');if(e.code==='KeyF')rideAction('dragon');if(e.code==='KeyV')rideAction('view');
  if(e.code==='Space'){jump();e.preventDefault()}if(e.code==='ControlLeft')e.preventDefault()});
addEventListener('keyup',e=>{keys[e.code]=false});
export const cvs=renderer.domElement;
export let drag=false;
export function look(dx,dy){pl.yaw-=dx*.0022;pl.pitch=clamp(pl.pitch-dy*.0022,-1.35,1.35)}
cvs.addEventListener('mousedown',()=>{if(!started||MOBILE)return;drag=true;try{const r=cvs.requestPointerLock&&cvs.requestPointerLock();if(r&&r.catch)r.catch(()=>{})}catch(e){}});
addEventListener('mouseup',()=>drag=false);
addEventListener('mousemove',e=>{if(!started)return;if(document.pointerLockElement===cvs||drag)look(e.movementX,e.movementY)});
document.addEventListener('pointerlockchange',()=>{const on=document.pointerLockElement===cvs;$('dot').classList.toggle('hidden',!on||uiHidden);
  $('hint').textContent=on?'Esc to free the mouse':'Click to look around'});
export const touch={move:null,look:null,mx:0,mz:0};
export const joy=$('joy'),knob=$('knob');
cvs.addEventListener('touchstart',e=>{for(const t of e.changedTouches){if(t.clientX<innerWidth/2&&!touch.move){touch.move={id:t.identifier,x:t.clientX,y:t.clientY};
    joy.style.left=t.clientX+'px';joy.style.top=t.clientY+'px';joy.style.display='block';knob.style.transform=''}
  else if(!touch.look)touch.look={id:t.identifier,x:t.clientX,y:t.clientY}}},{passive:true});
cvs.addEventListener('touchmove',e=>{for(const t of e.changedTouches){
  if(touch.move&&t.identifier===touch.move.id){const dx=clamp(t.clientX-touch.move.x,-50,50),dy=clamp(t.clientY-touch.move.y,-50,50);touch.mx=dx/50;touch.mz=dy/50;knob.style.transform=`translate(${dx}px,${dy}px)`}
  if(touch.look&&t.identifier===touch.look.id){look((t.clientX-touch.look.x)*1.7,(t.clientY-touch.look.y)*1.7);touch.look.x=t.clientX;touch.look.y=t.clientY}}},{passive:true});
export const tend=e=>{for(const t of e.changedTouches){if(touch.move&&t.identifier===touch.move.id){touch.move=null;touch.mx=touch.mz=0;joy.style.display='none'}if(touch.look&&t.identifier===touch.look.id)touch.look=null}};
cvs.addEventListener('touchend',tend);
cvs.addEventListener('touchcancel',tend);
$('jump').addEventListener('touchstart',e=>{e.preventDefault();jump();keys.BtnUp=true});
$('jump').addEventListener('touchend',()=>keys.BtnUp=false);
$('jump').onclick=jump;
$('dive').addEventListener('touchstart',e=>{e.preventDefault();keys.BtnDown=true});
$('dive').addEventListener('touchend',()=>keys.BtnDown=false);
export function toggleUI(){uiHidden=!uiHidden;['hud','hint','clock','map'].forEach(i=>$(i).classList.toggle('hidden',uiHidden));
  $('dot').classList.toggle('hidden',uiHidden||document.pointerLockElement!==cvs)}
$('photo').onclick=toggleUI;
