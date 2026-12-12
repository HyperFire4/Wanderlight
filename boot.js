import {STATE,renderer,scene,camera} from '../engine/scene.js';
import {steps} from './build.js';
import {$,MOBILE,status} from '../core/util.js';
import {applyQuality} from '../engine/quality.js';
import {aurora,setTod,stopTime,updateTime} from '../world/time.js';
import {frame} from './loop.js';
import {pl,setStarted,uiHidden} from '../player/player.js';
import {startAudio} from '../audio/audio.js';
import {reef} from '../sea/materials.js';
import {SITES} from '../sea/placement.js';
import {DIR,H} from '../world/island.js';
import {P} from '../nature/plan.js';
import {JET} from '../world/plan.js';
import {CHUNKS} from '../nature/helpers.js';

export let si=0,ready=false;
const T0=performance.now();
export function build(){if(si<steps.length){status(steps[si][0]+'…');setTimeout(()=>{const t=performance.now();let r;try{r=steps[si][1]()}catch(e){console.error(e)}Promise.resolve(r).catch(e=>console.error(e)).then(()=>{(window.__steps=window.__steps||[]).push(steps[si][0]+': '+Math.round(performance.now()-t));si++;build()})},20)}
  else{applyQuality();status('Preparing shaders…');updateTime(0);camera.position.set(pl.x,pl.y,pl.z);
    Promise.resolve(renderer.compileAsync?renderer.compileAsync(scene,camera):0).catch(()=>{}).then(()=>{STATE.ready=true;ready=true;window.__loadMs=Math.round(performance.now()-T0);console.info('Wanderlight ready in',window.__loadMs,'ms');status('');const g=$('go');g.disabled=false;g.textContent='Begin exploring';g.focus()})}}
applyQuality();
updateTime(0);
requestAnimationFrame(frame);
build();
$('go').onclick=()=>{if(!ready)return;setStarted(true);$('start').classList.add('gone');
  ['hud','hint','clock'].forEach(i=>$(i).classList.remove('hidden'));if(MOBILE){$('jump').style.display='block';$('hint').textContent='Left thumb to walk · right thumb to look'}
  startAudio();setTimeout(()=>{if(!uiHidden)$('hint').classList.add('hidden')},9000)};
window.__wl={reef,SITES,H,P,pl,JET,DIR,setTod:(t,a)=>{setTod(t);if(a){aurora.decided=true;aurora.has=true;aurora.start=0;aurora.v=1}else{aurora.v=0}},stopTime};
