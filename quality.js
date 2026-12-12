import {$,MOBILE} from '../core/util.js';
import {W,renderer} from './scene.js';
import {near} from '../nature/meadow.js';
import {CHUNKS} from '../nature/helpers.js';
import {sun} from '../world/sky.js';
import {resize} from '../game/loop.js';

export const DPR=Math.min(devicePixelRatio||1,2);
export const QUAL=[{n:'Low',pr:Math.min(DPR,MOBILE?1:.85),grass:.3,far:0,shadow:0,post:false,aur:12,every:3},
            {n:'Medium',pr:Math.min(DPR,MOBILE?1.25:1.25),grass:.65,far:.6,shadow:2048,post:true,aur:22,every:2},
            {n:'High',pr:DPR,grass:1,far:1,shadow:4096,post:true,aur:36,every:1}];
export let qi=MOBILE?0:1,resScale=1;
export function applyQuality(){const q=QUAL[qi];renderer.setPixelRatio(q.pr*resScale);W.steps.value=q.aur;W.low.value=qi===0?1:0;
  if(near)near.count=Math.floor(near.userData.full*q.grass);
  for(const c of CHUNKS)if(c.m.userData.frac)c.m.count=Math.floor(c.m.userData.full*q.far);
  sun.castShadow=q.shadow>0;
  if(q.shadow&&sun.shadow.mapSize.x!==q.shadow){sun.shadow.mapSize.set(q.shadow,q.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
  renderer.shadowMap.needsUpdate=true;resize();$('q').textContent='Quality: '+q.n}
$('q').onclick=()=>{qi=(qi+1)%3;resScale=1;applyQuality()};
export let perfT=0,perfN=0,perfSum=0;
export function adapt(dt){perfT+=dt;perfN++;perfSum+=dt;if(perfT<1.6)return;const avg=perfSum/perfN;perfT=perfN=perfSum=0;
  const old=resScale;if(avg>1/38)resScale=Math.max(.55,resScale-.1);else if(avg<1/57&&resScale<1)resScale=Math.min(1,resScale+.05);
  if(old!==resScale){renderer.setPixelRatio(QUAL[qi].pr*resScale);resize()}}
