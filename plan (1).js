import {JET,addShade,onJetty,pathD} from '../world/plan.js';
import {nearStart,slope} from '../world/island.js';
import {scatter} from './helpers.js';
import {fbm} from '../core/util.js';

export const P={};
export function plan(){
  const free=(x,z,r)=>pathD(x,z)>r&&!nearStart(x,z,12);
  P.pine=scatter(140,(x,z,h)=>h>8&&slope(x,z)<.8&&fbm(x*.025+5,z*.025)>.5&&free(x,z,3)&&!nearStart(x,z,46));
  P.pineT=scatter(90,(x,z,h)=>h>14&&slope(x,z)<.85&&fbm(x*.025+5,z*.025)>.48&&free(x,z,3));
  P.oak=scatter(60,(x,z,h)=>h>3&&h<18&&slope(x,z)<.6&&fbm(x*.02+11,z*.02)>.52&&free(x,z,4)&&!nearStart(x,z,30));
  P.birchG=scatter(50,(x,z,h)=>h>4&&h<22&&slope(x,z)<.6&&fbm(x*.03,z*.03+31)>.56&&free(x,z,3)&&!nearStart(x,z,24));
  P.birchY=scatter(32,(x,z,h)=>h>4&&h<22&&slope(x,z)<.6&&fbm(x*.03,z*.03+31)>.54&&free(x,z,3)&&!nearStart(x,z,24));
  P.cyp=scatter(36,(x,z,h)=>h>3&&h<20&&slope(x,z)<.6&&Math.random()<.5&&free(x,z,3)&&!nearStart(x,z,20));
  P.mango=scatter(34,(x,z,h)=>h>2.2&&h<11&&slope(x,z)<.45&&free(x,z,4)&&!nearStart(x,z,18));
  P.palm=scatter(130,(x,z,h)=>h>.4&&h<5&&slope(x,z)<.5&&free(x,z,2.5)&&!onJetty(x,z)&&Math.hypot(x-JET.ox,z-JET.oz)>4);
  for(const[k,r,a]of[['pine',3.2,.3],['pineT',2.8,.3],['oak',4.2,.32],['birchG',2.2,.22],['birchY',2.2,.22],['cyp',1.8,.25],['mango',4.6,.36],['palm',2.4,.12]])for(const p of P[k])addShade(p[0],p[2],r,a);
}
