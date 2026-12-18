import * as THREE from 'three';
THREE.ColorManagement.enabled=false;
export * from './noise.js';

export const $=id=>document.getElementById(id);
export const status=t=>{$('status').textContent=t};
export const MOBILE=(matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<900)||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
export const DETAIL=MOBILE?.6:1;
if(MOBILE&&$('keys')){$('keys').innerHTML='<span><b>Left thumb</b>walk / swim</span><span><b>Right thumb</b>look</span><span><b>Up · Dive</b>buttons in water</span>';}
export const C=s=>new THREE.Color(s);
