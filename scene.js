import * as THREE from 'three';
import {$,C} from '../core/util.js';
import {SUN} from '../world/island.js';

export const view=$('view');
export const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
view.appendChild(renderer.domElement);
export const scene=new THREE.Scene();
export const FOG=new THREE.Color('#f3b88e');
scene.fog=new THREE.FogExp2(FOG,.0026);
scene.fog.color=FOG;
scene.background=FOG;
export const FOGD={value:.0026};
export const camera=new THREE.PerspectiveCamera(70,innerWidth/innerHeight,.1,3200);
export const STATE={ready:false};
export const TIME={value:0},GLOW={value:1};
export const W={sun:{value:SUN.clone()},moon:{value:new THREE.Vector3()},light:{value:SUN.clone()},lightCol:{value:C('#ffd2a0')},
  sH:{value:C('#f3b88e')},sM:{value:C('#e88f8e')},sZ:{value:C('#4a5794')},cloud:{value:C('#f0a0a8')},cloudAmt:{value:.8},
  night:{value:0},aur:{value:0},sunVis:{value:1},warm:{value:1},deep:{value:C('#2d6a8a')},shal:{value:C('#5cc4b2')},skyRef:{value:C('#f4b38c')},steps:{value:28},low:{value:0}};
export const CAUS={value:0},BIO={value:.1};
export const GLNOISE=`float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float nz(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*nz(p);p*=2.03;a*=.5;}return v;}
float fb3(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*nz(p);p*=2.07;a*=.5;}return v;}`;
export const CAUSTIC=`float caus(vec2 p){p*=.3;float t=uTime*.32;
  float a=nz(p+vec2(t,t*.6)),b=nz(p+vec2(-t*.7,t*.45)+7.3);float c=pow(clamp(1.-abs(a-b)*4.2,0.,1.),5.);
  float a2=nz(p*2.3+vec2(t*.8,-t)),b2=nz(p*2.3+vec2(-t,t*.9)+3.1);return c+.55*pow(clamp(1.-abs(a2-b2)*4.2,0.,1.),5.);}`;
