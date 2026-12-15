/* Corner mini map: a painted chart of Kinara baked once from the heightfield, drawn heading-up around the player.
   Tap it (or press N) for the whole-island view. */
import {DIR,H,PEAK} from './island.js';
import {JET} from './worldplan.js';
import {SITES} from './placement.js';
import {pl} from './player.js';
import {gear} from './gear.js';
import {$,MOBILE} from './util.js';

const EXT=450,RES=320;let base=null,cv,ctx,big=false,frame=0,size=0;
const lerp=(a,b,t)=>a+(b-a)*t,mix=(c1,c2,t)=>[lerp(c1[0],c2[0],t),lerp(c1[1],c2[1],t),lerp(c1[2],c2[2],t)];
const DEEP=[18,46,82],MID=[34,110,140],SHAL=[78,190,196],SAND=[236,214,160],GRASS=[122,168,88],FOREST=[78,122,70],ROCK=[150,138,122],SNOW=[236,232,224];

function bake(){base=document.createElement('canvas');base.width=base.height=RES;const b=base.getContext('2d'),img=b.createImageData(RES,RES),d=img.data,k=2*EXT/RES;
  const hs=new Float32Array(RES*RES);for(let j=0;j<RES;j++)for(let i=0;i<RES;i++)hs[j*RES+i]=H(-EXT+(i+.5)*k,-EXT+(j+.5)*k);
  for(let j=0;j<RES;j++)for(let i=0;i<RES;i++){const h=hs[j*RES+i];let c;
    if(h<-.2){const t=Math.min(1,-h/30);c=t<.25?mix(SHAL,MID,t/.25):mix(MID,DEEP,(t-.25)/.75)}
    else if(h<1.6)c=SAND;else if(h<9)c=mix(GRASS,FOREST,(h-1.6)/7.4);else if(h<26)c=mix(FOREST,ROCK,(h-9)/17);else c=mix(ROCK,SNOW,Math.min(1,(h-26)/14));
    /* hill shading from the north-west */
    const hx=hs[j*RES+Math.min(RES-1,i+1)]-hs[j*RES+Math.max(0,i-1)],hz=hs[Math.min(RES-1,j+1)*RES+i]-hs[Math.max(0,j-1)*RES+i];
    const sh=Math.max(.55,Math.min(1.35,1-(hx+hz)*(h<0?.03:.09)));
    const o=(j*RES+i)*4;d[o]=c[0]*sh;d[o+1]=c[1]*sh;d[o+2]=c[2]*sh;d[o+3]=255;
    if(h>-.2&&h<.4){d[o]=d[o]*.6+255*.4;d[o+1]=d[o+1]*.6+250*.4;d[o+2]=d[o+2]*.6+240*.4}}
  b.putImageData(img,0,0);
  const P=(x,z)=>[(x+EXT)/k,(z+EXT)/k];
  /* jetty */
  b.strokeStyle='#7a5a3c';b.lineWidth=2.2;b.beginPath();b.moveTo(...P(JET.ox,JET.oz));b.lineTo(...P(JET.ox+DIR.x*JET.len,JET.oz+DIR.y*JET.len));b.stroke();
  /* landmarks */
  const ICON={temple:'#ffd27a',ruins:'#ffd27a',shrine:'#ffe2a8',city:'#ffe2a8',wheel:'#ffe2a8',ship:'#c8935a',arch:'#bfe8f0',ring:'#bfe8f0',bridge:'#bfe8f0'};
  for(const s of SITES){const col=ICON[s.k];if(!col)continue;const [x,y]=P(s.x,s.z),r=s.big?4:2.6;
    b.fillStyle=col;b.strokeStyle='rgba(20,18,40,.75)';b.lineWidth=1;b.beginPath();
    if(s.k==='ship'){b.arc(x,y,r,0,7)}else{b.moveTo(x,y-r);b.lineTo(x+r,y);b.lineTo(x,y+r);b.lineTo(x-r,y);b.closePath()}b.fill();b.stroke()}
  const [px,py]=P(PEAK.x,PEAK.z);b.fillStyle='#fff7ec';b.beginPath();b.moveTo(px,py-4);b.lineTo(px+3.5,py+2.5);b.lineTo(px-3.5,py+2.5);b.closePath();b.fill()}

export function initMinimap(){
  cv=$('map');ctx=cv.getContext('2d');bake();resize();addEventListener('resize',resize);
  cv.addEventListener('click',toggleMap);addEventListener('keydown',e=>{if(e.code==='KeyN')toggleMap()})}
function resize(){size=(big?(MOBILE?230:300):(MOBILE?112:156));cv.style.width=cv.style.height=size+'px';const dpr=Math.min(2,devicePixelRatio||1);cv.width=cv.height=Math.round(size*dpr)}
export function toggleMap(){big=!big;cv.classList.toggle('big',big);resize();frame=0}

export function drawMinimap(){if(!ctx||(frame++%2))return;
  const W=cv.width,c=W/2,k=RES/(2*EXT);ctx.clearRect(0,0,W,W);ctx.save();ctx.beginPath();ctx.arc(c,c,c-1,0,7);ctx.clip();
  ctx.fillStyle='#122a48';ctx.fillRect(0,0,W,W);
  const view=big?EXT*1.02:(gear.glide?230:pl.swim?140:110),s=c/view;   // pixels per metre
  ctx.translate(c,c);
  if(!big)ctx.rotate(pl.yaw);
  ctx.scale(s/k,s/k);ctx.imageSmoothingEnabled=true;
  const cx=big?0:pl.x,cz=big?0:pl.z;ctx.drawImage(base,-(cx+EXT)*k,-(cz+EXT)*k);
  ctx.restore();
  /* player arrow */
  ctx.save();ctx.translate(c,c);
  if(big){ctx.translate(pl.x*s,pl.z*s);ctx.rotate(-pl.yaw)}
  const a=Math.max(6,W*.05);ctx.fillStyle='#ff7a3a';ctx.strokeStyle='#fff7ec';ctx.lineWidth=Math.max(1.5,W*.012);
  ctx.beginPath();ctx.moveTo(0,-a*1.25);ctx.lineTo(a*.85,a);ctx.lineTo(0,a*.45);ctx.lineTo(-a*.85,a);ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  /* north marker on the rim */
  const na=big?0:pl.yaw,r=c-W*.085;
  const nx=c+Math.sin(na)*r,ny=c-Math.cos(na)*r;
  ctx.fillStyle='rgba(30,27,58,.85)';ctx.beginPath();ctx.arc(nx,ny,W*.065,0,7);ctx.fill();
  ctx.fillStyle='#fff7ec';ctx.font=`600 ${Math.round(W*.08)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('N',nx,ny+1);
  ctx.strokeStyle='rgba(255,247,236,.55)';ctx.lineWidth=Math.max(1.5,W*.012);ctx.beginPath();ctx.arc(c,c,c-1.5,0,7);ctx.stroke()}
