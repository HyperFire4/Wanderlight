import {fbm,smooth,vn} from '../core/noise.js';

export const PEAK={x:-70,z:5}, KNOLL={x:32,z:58};
export function Hproc(x,z){
  const wx=x+(fbm(x*.004+10,z*.004)-.5)*120, wz=z+(fbm(x*.004,z*.004+20)-.5)*120;
  const d=Math.hypot(wx,wz*1.12)/190;
  const m=1-smooth(.5,1.02,d);
  const hills=fbm(x*.011,z*.011)*20;
  const pk=Math.exp(-((x-PEAK.x)**2+(z-PEAK.z)**2)/(2*42*42))*40;
  const kn=Math.exp(-((x-KNOLL.x)**2+(z-KNOLL.z)**2)/(2*30*30))*9;
  let h=m*(3+hills*m+pk+kn)-(1-m)*16-2.2;
  const dw=1-smooth(0,.25,m);
  if(dw>0){h+=dw*((fbm(x*.011+40,z*.011-7,4)-.5)*20+(vn(x*.06,z*.06)-.5)*1.6);const r=Math.hypot(x,z);h-=smooth(390,480,r)*22;
    const th=Math.atan2(z,x),c=300+22*Math.sin(th*3+.7)+12*Math.sin(th*7),dd=(r-c)/(8+3*vn(th*5,2));
    h-=dw*Math.exp(-dd*dd*dd*dd)*(18+8*vn(th*9,4))*smooth(-.35,.15,Math.sin(th*2+1))}
  return h;
}
