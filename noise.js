export const hash=(x,y)=>{const s=Math.sin(x*127.1+y*311.7)*43758.5453;return s-Math.floor(s)};
export const hash3=(x,y,z)=>{const s=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return s-Math.floor(s)};
export const sm=t=>t*t*(3-2*t);
export function vn(x,y){const ix=Math.floor(x),iy=Math.floor(y),fx=sm(x-ix),fy=sm(y-iy);
  const a=hash(ix,iy),b=hash(ix+1,iy),c=hash(ix,iy+1),d=hash(ix+1,iy+1);
  return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy}
export function vn3(x,y,z){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=sm(x-ix),fy=sm(y-iy),fz=sm(z-iz);
  const l=(a,b,t)=>a+(b-a)*t,h=(i,j,k)=>hash3(ix+i,iy+j,iz+k);
  return l(l(l(h(0,0,0),h(1,0,0),fx),l(h(0,1,0),h(1,1,0),fx),fy),l(l(h(0,0,1),h(1,0,1),fx),l(h(0,1,1),h(1,1,1),fx),fy),fz)}
export const fbm3=(x,y,z)=>vn3(x,y,z)*.55+vn3(x*2.1,y*2.1,z*2.1)*.28+vn3(x*4.3,y*4.3,z*4.3)*.17;
export function fbm(x,y,o=5){let v=0,a=.5;for(let i=0;i<o;i++){v+=a*vn(x,y);x*=2.03;y*=2.03;a*=.5}return v}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
export const rnd=(a,b)=>a+Math.random()*(b-a);
