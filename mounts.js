/* "Mounts" menu: one place for every ride, so new ones (horse, boat…) can be added here later */
import {callDragon,dismount,ride,toggleView,NAME} from './dragon.js';
import {gear,toggleScooter} from './gear.js';
import {$} from './util.js';

export function rideAction(k){
  if(k==='dragon')callDragon();
  else if(k==='scooter'){if(ride.on)dismount();toggleScooter()}
  else if(k==='view')toggleView();
  closeMenu();refresh()}
function refresh(){const d=$('mDragon'),s=$('mScoot'),v=$('mView');if(!d)return;
  d.querySelector('small').textContent=ride.on?'Get off':'Call '+NAME;
  s.querySelector('small').textContent=gear.scoot?'Turn off':'Use in the water';
  v.disabled=!ride.on;v.querySelector('small').textContent=ride.view?'Chase camera':'Riding view'}
export function toggleMenu(){const m=$('mountMenu');if(!m)return;refresh();m.classList.toggle('open')}
export function closeMenu(){const m=$('mountMenu');if(m)m.classList.remove('open')}
export function initMounts(){
  for(const [id,k] of [['mDragon','dragon'],['mScoot','scooter'],['mView','view']])$(id).onclick=e=>{e.stopPropagation();rideAction(k)};
  $('mountsBtn').onclick=e=>{e.stopPropagation();toggleMenu()};
  const mb=$('mounts');if(mb)mb.onclick=e=>{e.stopPropagation();toggleMenu()};
  addEventListener('keydown',e=>{if(e.code==='Escape')closeMenu()})}
