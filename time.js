import * as THREE from 'three';
import {$,C,rnd,smooth,vn} from './util.js';
import {sunAt} from './island.js';
import {BIO,CAUS,FOG,FOGD,GLOW,TIME,W,scene} from './scene.js';
import {hemi,sky,sun} from './sky.js';
import {bloom,grade} from './post.js';
import {birds,lantern,lanternGlow,motes} from './build.js';

export const KEYS=[
 {e:-.5, H:'#16214a',M:'#0e1638',Z:'#04071a',fog:'#17224a',hs:'#34438a',hg:'#151a2c',hi:.72,wd:'#0a1d33',cl:'#1c2340',ca:.5,fd:.0022,bl:.55,wm:0},
 {e:-.14,H:'#2a2f66',M:'#1a2250',Z:'#070c26',fog:'#262c5c',hs:'#40498a',hg:'#1c1c2e',hi:.66,wd:'#10284a',cl:'#2a2f58',ca:.55,fd:.0024,bl:.5,wm:.2},
 {e:-.03,H:'#c47c88',M:'#6a5490',Z:'#1f2a5c',fog:'#9a7593',hs:'#8a7fb8',hg:'#5a4050',hi:.62,wd:'#1f4a66',cl:'#8a6488',ca:.7,fd:.0026,bl:.45,wm:.8},
 {e:.1,  H:'#f3b88e',M:'#e88f8e',Z:'#4a5794',fog:'#f3b88e',hs:'#b3ade6',hg:'#c98a5e',hi:.8, wd:'#2d6a8a',cl:'#f0a0a8',ca:.8,fd:.0026,bl:.42,wm:1},
 {e:.3,  H:'#f1dcc8',M:'#a6c4e6',Z:'#4a80c8',fog:'#e3dccf',hs:'#c9d6f2',hg:'#bfa07a',hi:.66,wd:'#2f7a96',cl:'#fff4ea',ca:.75,fd:.0021,bl:.28,wm:.35},
 {e:.75, H:'#bcd8ec',M:'#86bbe8',Z:'#3577d0',fog:'#c3d9ea',hs:'#c4d8f6',hg:'#a89670',hi:.58,wd:'#2a809f',cl:'#ffffff',ca:.7,fd:.0017,bl:.2,wm:0}].map(k=>{const o={};for(const n in k)o[n]=typeof k[n]==='string'?C(k[n]):k[n];return o});
export const tmpC=new THREE.Color();
export function keyAt(e,name,out){let i=0;while(i<KEYS.length-2&&e>KEYS[i+1].e)i++;const a=KEYS[i],b=KEYS[i+1],t=smooth(a.e,b.e,e);
  return typeof out==='object'?out.copy(a[name]).lerp(b[name],t):a[name]+(b[name]-a[name])*t}
export const PRESETS=[{n:'Golden hour',t:17.6},{n:'Dusk',t:19.1},{n:'Night',t:23.2},{n:'Dawn',t:6.25},{n:'Morning',t:8.6},{n:'Noon',t:12.5},{n:'Afternoon',t:15.3}];
export function toggleTime(){timeRun=!timeRun}
export function setTod(t){tod=t;todTarget=null}
export function stopTime(){timeRun=false}
export let tod=17.6,todTarget=null,timeRun=true,forceAur=false,pi=0;
export const phase=t=>t>=5&&t<7.2?'Dawn':t>=7.2&&t<10.8?'Morning':t>=10.8&&t<13.8?'Noon':t>=13.8&&t<16.4?'Afternoon':t>=16.4&&t<18.7?'Golden hour':t>=18.7&&t<19.8?'Dusk':'Night';
$('time').onclick=()=>{pi=(pi+1)%PRESETS.length;todTarget=PRESETS[pi].t;if(PRESETS[pi].n==='Night')forceAur=true};
export const aurora={v:0,decided:false,has:false,start:0};
export const UW={under:false,v:0};
export function updateTime(dt){
  if(todTarget!==null){let d=(todTarget-tod+24)%24;const st=Math.min(d,dt*3.2);tod=(tod+st)%24;if(d<.01)todTarget=null}
  else if(timeRun)tod=(tod+dt/120)%24;
  const s=sunAt(tod,W.sun.value),e=s.y;
  sunAt((tod+8.5)%24,W.moon.value);
  const night=smooth(-.02,-.16,e);W.night.value=night;W.sunVis.value=smooth(-.06,.02,e);
  keyAt(e,'H',W.sH.value);keyAt(e,'M',W.sM.value);keyAt(e,'Z',W.sZ.value);keyAt(e,'cl',W.cloud.value);W.cloudAmt.value=keyAt(e,'ca');
  keyAt(e,'fog',FOG);keyAt(e,'wd',W.deep.value);W.skyRef.value.copy(W.sH.value).lerp(W.sM.value,.25);
  const fd=keyAt(e,'fd')*.55;scene.fog.density=FOGD.value=fd;   // thinner haze so the far stacks and arches showW.warm.value=keyAt(e,'wm');
  W.shal.value.set('#5cc4b2').lerp(tmpC.set('#0e3d4c'),night*.9).lerp(tmpC.set('#e08a6a'),smooth(.25,.08,e)*(1-night)*.25);
  keyAt(e,'hs',hemi.color);keyAt(e,'hg',hemi.groundColor);hemi.intensity=keyAt(e,'hi');
  const useSun=e>-.04,dir=useSun?s:W.moon.value;W.light.value.copy(dir);
  if(useSun){sun.color.set('#ff9a5a').lerp(tmpC.set('#ffc488'),smooth(0,.12,e)).lerp(tmpC.set('#fff3e2'),smooth(.12,.5,e));sun.intensity=smooth(-.04,.08,e)*(1.35-.5*smooth(.15,.55,e))}
  else{sun.color.set('#9fb4ff');sun.intensity=smooth(-.04,-.2,e)*smooth(0,.12,W.moon.value.y)*.6}
  W.lightCol.value.copy(sun.color).multiplyScalar(useSun?1:.7);
  if(grade){grade.uniforms.uNight.value=night;grade.uniforms.uWarm.value=W.warm.value}
  if(bloom){bloom.strength=keyAt(e,'bl');bloom.threshold=.86+.06*smooth(.3,.7,e)}
  GLOW.value=smooth(-.02,.06,e)*(1-smooth(.2,.45,e)*.8);
  if(night>.5&&!aurora.decided){aurora.decided=true;aurora.has=forceAur||Math.random()<.75;aurora.start=TIME.value+(forceAur?3:rnd(6,40));forceAur=false}
  if(night<.2&&aurora.decided&&todTarget===null)aurora.decided=false;
  const want=aurora.decided&&aurora.has&&TIME.value>aurora.start?(.55+.45*smooth(.3,.7,vn(TIME.value*.02,7.3))):0;
  aurora.v+=(want*night-aurora.v)*Math.min(1,dt*(night<.05?2:.15));W.aur.value=aurora.v;
  hemi.color.lerp(tmpC.set('#3aff9a'),aurora.v*.12);W.skyRef.value.lerp(tmpC.set('#2bd88a'),aurora.v*.25);
  if(lantern){const L=smooth(-.0,-.1,e);lantern.intensity=L*1.6;lanternGlow.forEach(g=>g.visible=L>.05)}
  if(motes){const m=motes.material;if(UW.under){m.color.set('#e6fbff');m.opacity=.6;m.size=.11}else{m.color.set('#ffe2b0').lerp(tmpC.set('#d9ff7a'),night);m.opacity=(.55+.45*night)*(1-smooth(.25,.5,e)*.6);m.size=.18+.1*night}}
  birds.forEach(b=>b.visible=e>-.03&&!UW.under);
  CAUS.value=W.sunVis.value*(.25+.75*smooth(0,.4,e))+night*.06;BIO.value=.12+.9*night;
  UW.v+=((UW.under?1:0)-UW.v)*Math.min(1,dt*6+(dt===0?1:0));
  if(UW.under){FOG.set('#1a8f9c').lerp(tmpC.set('#2a6a86'),smooth(.35,.05,e)*(1-night)).lerp(tmpC.set('#05192a'),night);
    scene.fog.density=FOGD.value=.026;hemi.color.lerp(tmpC.set('#7fe0e0'),.5);hemi.intensity*=.85;sun.intensity*=.7}
  sky.visible=!UW.under;
  if(grade){grade.uniforms.uUnder.value=UW.v;grade.uniforms.uTime.value=TIME.value;grade.uniforms.uRay.value=W.sunVis.value*(1-night)}
  const hh=Math.floor(tod),mm=Math.floor((tod-hh)*60);{const t=String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0'),p=phase(tod)+(timeRun?'':' · paused'),c=$('clock');if(c.dataset.t!==t+p){c.dataset.t=t+p;$('ctime').textContent=t;$('cphase').textContent=p;c.classList.toggle('night',tod<5.5||tod>=19)}}
  $('time').textContent='Time: '+phase(tod);
  hemi.intensity*=Math.PI;sun.intensity*=Math.PI;if(lantern)lantern.intensity*=Math.PI*14;
}
