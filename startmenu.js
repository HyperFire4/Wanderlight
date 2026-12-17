/* Start screen: any key or tap begins; Controls, Phone, Settings and Credits live in one tabbed sheet */
import {$,MOBILE} from './util.js';
const bg=$('sheetBg');
function show(tab){bg.classList.add('open');for(const b of bg.querySelectorAll('.tabs [data-tab]'))b.classList.toggle('on',b.dataset.tab===tab);
  for(const s of bg.querySelectorAll('section'))s.classList.toggle('on',s.dataset.sec===tab);syncSettings()}
function hide(){bg.classList.remove('open')}
const open=()=>bg.classList.contains('open');
for(const b of document.querySelectorAll('.links [data-tab],#sheet2 .tabs [data-tab]'))b.addEventListener('click',e=>{e.stopPropagation();show(b.dataset.tab)});
$('sheetX').onclick=e=>{e.stopPropagation();hide()};
bg.addEventListener('click',e=>{if(e.target===bg)hide()});
$('sheet2').addEventListener('click',e=>e.stopPropagation());
/* settings mirror the in-game quality and sound buttons */
function syncSettings(){const q=$('q'),s=$('snd');if(q)$('sQ').textContent=q.textContent.replace('Quality: ','');if(s)$('sSnd').textContent=s.textContent.replace('Sound: ','').replace(/^./,c=>c.toUpperCase())}
$('sQ').onclick=()=>{$('q').click();syncSettings()};
$('sSnd').onclick=()=>{$('snd').click();syncSettings()};
/* begin on any key, click or tap, once the world is ready */
const begin=()=>{const g=$('go');if(!g.disabled&&!$('start').classList.contains('gone'))g.click()};
$('start').addEventListener('click',e=>{if(e.target.closest('.links'))return;begin()});
addEventListener('keydown',e=>{if($('start').classList.contains('gone'))return;
  if(e.code==='Escape'){hide();return}if(open()||e.repeat||e.metaKey||e.ctrlKey||e.altKey||e.code==='Tab')return;begin()});
export const READY_TEXT=MOBILE?'Tap to begin':'Press any key to begin';
