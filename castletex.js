/* Painted-in-code textures for the castle: dressed stone blocks with mortar joints, slate tiles, and courtyard
   flagstones. Each is drawn once on a canvas at start-up (no downloads) and also used as a bump map, so the joints
   catch the light. Geometry gets world-scaled UVs from triUV, so a block is the same size on every wall. */
import * as THREE from 'three';
import {MOBILE} from './util.js';

let seed=99;const R=()=>{seed=seed*16807%2147483647;return (seed-1)/2147483646};
const S=MOBILE?256:512;
function canvas(){const c=document.createElement('canvas');c.width=c.height=S;return [c,c.getContext('2d')]}
function grain(g,amt){const d=g.getImageData(0,0,S,S),p=d.data;for(let i=0;i<p.length;i+=4){const n=(R()-.5)*amt;p[i]+=n;p[i+1]+=n;p[i+2]+=n}g.putImageData(d,0,0)}
function tex(c,rep=1){const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=4;t.colorSpace=THREE.NoColorSpace;return t}

/* ashlar: courses of dressed blocks of varying length, pale mortar, a little chipping on the edges */
function ashlar(){const [c,g]=canvas(),rows=8,h=S/rows;g.fillStyle='#a8a39a';g.fillRect(0,0,S,S);
  for(let r=0;r<rows;r++){let x=-(R()*S*.2);while(x<S){const w=h*(1.4+R()*1.6),v=212+R()*40|0,y=r*h;
      for(const ox of[0,S,-S]){g.fillStyle=`rgb(${v},${v-4},${v-12})`;g.fillRect(x+ox+2,y+2,w-4,h-4);
        const gr=g.createLinearGradient(0,y,0,y+h);gr.addColorStop(0,'rgba(255,255,255,.10)');gr.addColorStop(.85,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.18)');g.fillStyle=gr;g.fillRect(x+ox+2,y+2,w-4,h-4)}
      x+=w}}
  grain(g,26);return c}
/* height map for the stone: blocks raised, joints sunk */
function ashlarBump(src){const [c,g]=canvas();g.drawImage(src,0,0);const d=g.getImageData(0,0,S,S),p=d.data;for(let i=0;i<p.length;i+=4){const v=p[i]>185?255:60;p[i]=p[i+1]=p[i+2]=v*.75+p[i]*.25}g.putImageData(d,0,0);return c}
/* slate: overlapping rows of small tiles with rounded lower edges */
function slateTex(){const [c,g]=canvas(),rows=16,h=S/rows,w=h*1.1;g.fillStyle='#2f343c';g.fillRect(0,0,S,S);
  for(let r=0;r<rows;r++)for(let x=(r%2)*w/2-w;x<S+w;x+=w){const v=150+R()*70|0;g.fillStyle=`rgb(${v},${v+4},${v+12})`;g.beginPath();g.moveTo(x+1,r*h);g.lineTo(x+w-1,r*h);g.lineTo(x+w-1,r*h+h*.7);g.quadraticCurveTo(x+w/2,r*h+h*1.15,x+1,r*h+h*.7);g.closePath();g.fill()}
  grain(g,20);return c}
/* flagstones: big irregular slabs in staggered rows */
function flags(){const [c,g]=canvas(),rows=4,h=S/rows;g.fillStyle='#8a8478';g.fillRect(0,0,S,S);
  for(let r=0;r<rows;r++){let x=-R()*h;while(x<S){const w=h*(.8+R()*.9),v=190+R()*45|0;for(const ox of[0,S,-S]){g.fillStyle=`rgb(${v},${v-6},${v-16})`;g.fillRect(x+ox+3,r*h+3,w-6,h-6)}x+=w}}
  grain(g,30);return c}

export const TEX={};
export function castleTextures(){if(TEX.stone)return TEX;const a=ashlar();
  TEX.stone=tex(a);TEX.stoneBump=tex(ashlarBump(a));TEX.slate=tex(slateTex());TEX.flags=tex(flags());return TEX}

/* world-scaled UVs: walls take x or z across and y up, floors and roofs take x and z, one texture per `size` metres */
export function triUV(g,size=4){const p=g.attributes.position,n=g.attributes.normal,uv=new Float32Array(p.count*2);
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(n.getX(i)),ay=Math.abs(n.getY(i)),az=Math.abs(n.getZ(i));
    let u,v;if(ay>.75){u=x;v=z}else if(ax>az){u=z;v=y}else{u=x;v=y}uv[i*2]=u/size;uv[i*2+1]=v/size}
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));return g}
