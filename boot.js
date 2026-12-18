import * as THREE from 'three';
import {initMinimap} from './minimap.js';
import {RUINS} from './placement.js';
import {initGear,gear} from './gear.js';
import {initDragon,dragonState,callDragon,ride,loadDragonModel,feetGap} from './dragon.js';
import {initMounts} from './mounts.js';
import {READY_TEXT} from './startmenu.js';
import {initWaterFx} from './waterfx.js';
import {endCinematic} from './loop.js';
import {SKY} from './skyworld.js';
import {SOLIDS,surfaceBelow,pushOut} from './solids.js';
import {initRemote,notifyStarted} from './remote.js';
import {STATE,renderer,scene,camera} from './scene.js';
import {steps} from './build.js';
import {$,MOBILE,status} from './util.js';
import {applyQuality} from './quality.js';
import {aurora,setTod,stopTime,updateTime} from './time.js';
import {frame} from './loop.js';
import {pl,setStarted,uiHidden} from './player.js';
import {startAudio} from './audio.js';
import {reef} from './materials.js';
import {SITES} from './placement.js';
import {DIR,H} from './island.js';
import {P} from './natureplan.js';
import {JET} from './worldplan.js';
import {CHUNKS} from './helpers.js';
import {castleState,castleForce} from './castle.js';
import {CASTLE} from './castleplan.js';

export let si=0,ready=false;
const T0=performance.now();
export function build(){if(si<steps.length){status(steps[si][0]+'…');setTimeout(()=>{const t=performance.now();let r;try{r=steps[si][1]()}catch(e){console.error(e)}Promise.resolve(r).catch(e=>console.error(e)).then(()=>{(window.__steps=window.__steps||[]).push(steps[si][0]+': '+Math.round(performance.now()-t));si++;build()})},20)}
  else{applyQuality();status('Preparing shaders…');updateTime(0);camera.position.set(pl.x,pl.y,pl.z);
    Promise.resolve(renderer.compileAsync?renderer.compileAsync(scene,camera):0).catch(()=>{}).then(()=>{STATE.ready=true;ready=true;try{initMinimap()}catch(e){console.error(e)}window.__loadMs=Math.round(performance.now()-T0);console.info('Wanderlight ready in',window.__loadMs,'ms');status('');const g=$('go');g.disabled=false;g.textContent=READY_TEXT;g.focus()})}}
applyQuality();
updateTime(0);
requestAnimationFrame(frame);
initRemote();
initGear();
initDragon();
initMounts();
initWaterFx();
build();
$('go').onclick=()=>{if(!ready)return;endCinematic();$('sheetBg').classList.remove('open');setStarted(true);notifyStarted();$('start').classList.add('gone');
  ['hud','hint','clock','map'].forEach(i=>$(i).classList.remove('hidden'));if(MOBILE){$('jump').style.display='block';$('mounts').style.display='block';$('hint').textContent='Left thumb to walk · right thumb to look'}
  startAudio();setTimeout(()=>loadDragonModel(),4000);setTimeout(()=>{if(!uiHidden)$('hint').classList.add('hidden')},9000)};
window.__wl={THREE,pushOut,castleState,castleForce,CASTLE,P,feetGap,gear,surfaceBelow,camera,renderer,scene,dragon:dragonState,callDragon,ride,SKY,SOLIDS,RUINS,reef,SITES,H,P,pl,JET,DIR,setTod:(t,a)=>{setTod(t);if(a){aurora.decided=true;aurora.has=true;aurora.start=0;aurora.v=1}else{aurora.v=0}},stopTime};
