import {DIR,H,KNOLL,PEAK} from './island.js';
import {clamp,fbm} from '../core/util.js';

export let shore={x:KNOLL.x,z:KNOLL.z};
for(let t=0;t<400;t++){const x=KNOLL.x+DIR.x*t,z=KNOLL.z+DIR.y*t;if(H(x,z)<-.2){shore={x,z};break}}
export const JET={ox:shore.x-DIR.x*5,oz:shore.z-DIR.y*5,len:27,w:2.6,y:1.15};
export const SEG=[];
export function trail(pts){for(let i=0;i<pts.length-1;i++){const [ax,az]=pts[i],[bx,bz]=pts[i+1];let px=ax,pz=az;
  for(let k=1;k<=8;k++){const t=k/8;let x=ax+(bx-ax)*t,z=az+(bz-az)*t;
    if(k<8){const w=(fbm(x*.05,z*.05,3)-.5)*14;x+=-(bz-az)/Math.hypot(bx-ax,bz-az)*w;z+=(bx-ax)/Math.hypot(bx-ax,bz-az)*w}
    SEG.push([px,pz,x,z]);px=x;pz=z}}}
export const mid=(a,b,t)=>[a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t];
trail([[KNOLL.x,KNOLL.z],mid(KNOLL,{x:JET.ox,z:JET.oz},.35),mid(KNOLL,{x:JET.ox,z:JET.oz},.7),[JET.ox,JET.oz]]);
trail([[KNOLL.x,KNOLL.z],[8,40],[-22,30],[-45,18],[PEAK.x+14,PEAK.z+6]]);
export function pathD(x,z){let m=1e9;for(const [ax,az,bx,bz] of SEG){const dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
  const d=Math.hypot(x-ax-t*dx,z-az-t*dz);if(d<m)m=d}return m}
export function onJetty(x,z){const dx=x-JET.ox,dz=z-JET.oz,lz=dx*DIR.x+dz*DIR.y,lx=-dx*DIR.y+dz*DIR.x;return Math.abs(lx)<JET.w/2+.1&&lz>-.3&&lz<JET.len}
export const SG=220,SS=560/SG,SHADE=new Float32Array(SG*SG);
export function addShade(x,z,r,a){const ci=Math.round((x+280)/SS),cj=Math.round((z+280)/SS),cr=Math.ceil(r*1.6/SS);
  for(let j=cj-cr;j<=cj+cr;j++)for(let i=ci-cr;i<=ci+cr;i++){if(i<0||j<0||i>=SG||j>=SG)continue;
    const d=Math.hypot(i*SS-280-x,j*SS-280-z);SHADE[j*SG+i]=Math.min(.5,SHADE[j*SG+i]+a*Math.exp(-(d*d)/(r*r)))}}
export function shadeAt(x,z){const fx=(x+280)/SS,fz=(z+280)/SS,i=Math.floor(fx),j=Math.floor(fz);if(i<0||j<0||i>=SG-1||j>=SG-1)return 0;
  const tx=fx-i,tz=fz-j,a=SHADE[j*SG+i],b=SHADE[j*SG+i+1],c=SHADE[(j+1)*SG+i],d=SHADE[(j+1)*SG+i+1];
  return (a*(1-tx)+b*tx)*(1-tz)+(c*(1-tx)+d*tx)*tz}
