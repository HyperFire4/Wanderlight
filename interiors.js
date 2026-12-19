/* Castle interiors live in their own space, the way many games do it: walking up to a door will move you into a
   separate room built elsewhere (out of sight, far below the world), and leaving through its door brings you back
   out onto the landing. Seen from outside, the castle stays solid and simple to draw.

   For now no interior exists yet, so a door just tells you it is shut. To add one later:
     INTERIORS.palace = {build(group){...}, spawn:{x,y,z,yaw}, exit:{x,z,r}}
   and enterDoor() will build it once, place you at its spawn and remember the door to return to. */
import {CASTLE,DOORS,toLocal} from './castleplan.js';
import {pl} from './player.js';

export const INTERIORS={};
let last=null,cool=0;
/* call every frame with a toast function; returns the door you are standing at, if any */
export function checkDoors(dt,toast){if(!CASTLE.ready||!DOORS.length)return null;cool-=dt;
  const [lx,lz]=toLocal(pl.x,pl.z),y=pl.y-1.7-CASTLE.y;if(y<.5||y>2.5){last=null;return null}
  for(const d of DOORS){const fx=d.x-d.nx*.4,fz=d.z-d.nz*.4;if(Math.hypot(lx-fx,lz-fz)<Math.max(1.3,d.w*.7)){
      if(last!==d.id&&cool<=0){last=d.id;cool=4;if(INTERIORS[d.id])enterDoor(d);else toast&&toast(d.name+': the door is shut for now')}return d}}
  last=null;return null}
export function enterDoor(d){/* filled in with the first interior */}
