/* Phone controller (via PeerJS) and gamepad support for the game screen */
import Peer from 'peerjs';
/* optional self-hosted PeerJS server for development: ?peerhost=localhost:9000 */
function peerOpts(ice){const o={debug:0};if(ice)o.config={iceServers:ice};const h=new URLSearchParams(location.search).get('peerhost');if(!h)return o;const [host,port]=h.split(':');return {...o,host,port:+port||443,path:'/',secure:location.protocol==='https:'}}
/* ICE servers (STUN, plus TURN when configured on the server) so direct links work across networks */
async function getIce(){try{const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),2500);
  const r=await fetch('./api/turn',{signal:ctl.signal,cache:'no-store'});clearTimeout(t);if(!r.ok)return null;const j=await r.json();return Array.isArray(j.iceServers)?j.iceServers:null}catch(e){return null}}

import QRCode from 'qrcode';
import {openRelay} from './relay.js';
import {rideAction} from './mounts.js';
import {toggleMap} from './minimap.js';
import {$,clamp} from './util.js';
import {look,jump,keys,toggleUI,started} from './player.js';
import {toggleTime} from './time.js';
import {toggleSound,ac} from './audio.js';

/* extra input merged into movement every frame */
export const pad={mx:0,mz:0,run:false,up:false,down:false};
const remote={mx:0,mz:0,run:false,up:false,down:false};
const gp={mx:0,mz:0,run:false,up:false,down:false};
let conn=null,peer=null,code='',relay=null,relayLast=0;

function merge(){pad.mx=clamp(remote.mx+gp.mx,-1,1);pad.mz=clamp(remote.mz+gp.mz,-1,1);
  pad.run=remote.run||gp.run;pad.up=remote.up||gp.up;pad.down=remote.down||gp.down}
function startGame(){const g=$('go');if(g&&!g.disabled&&!started)g.click()}
function toast(t){const el=$('toast');if(!el)return;el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),3200)}
function setStatus(t,ok){for(const id of ['padStatus','padStatus2']){const el=$(id);if(el){el.textContent=t;el.classList.toggle('ok',!!ok)}}}
function out(m){try{if(conn&&conn.open)conn.send(m);else if(relay&&relayLast&&performance.now()-relayLast<20000)relay.send(m)}catch(e){}}
export function buzz(ms=60){out({t:'buzz',ms})}

/* audio may only start after a gesture on this device: resume on the first key or click here */
const resume=()=>{try{if(ac&&ac.state==='suspended')ac.resume()}catch(e){}};
addEventListener('pointerdown',resume);addEventListener('keydown',resume);

function onData(d,via){if(!d||typeof d!=='object')return;
  if(d.t==='ping'){const m={t:'pong',ts:d.ts};if(via==='r')relay&&relay.send(m);else try{conn&&conn.open&&conn.send(m)}catch(e){}return}
  if(d.t==='join'){relay&&relay.send({t:'hello',started});if(!(conn&&conn.open)){setStatus('Phone connected (via relay)',true);toast('Phone controller connected')}return}
  if(d.t==='in'){remote.mx=clamp(+d.mx||0,-1,1);remote.mz=clamp(+d.mz||0,-1,1);remote.run=!!d.run;remote.up=!!d.up;remote.down=!!d.down;
    if(d.lx||d.ly)look(clamp(+d.lx||0,-400,400),clamp(+d.ly||0,-400,400));merge()}
  else if(d.t==='jump')jump();
  else if(d.t==='scoot')rideAction('scooter');
  else if(d.t==='ride'&&['dragon','scooter','view'].includes(d.k))rideAction(d.k);
  else if(d.t==='start')startGame();
  else if(d.t==='time')toggleTime();
  else if(d.t==='photo')toggleUI();
  else if(d.t==='map'){if(started)toggleMap()}
  else if(d.t==='sound')toggleSound();
  else if(d.t==='preset'){const b=$('time');if(b)b.click()}}

export function initRemote(){
  const box=$('pad');if(!box)return;
  const ok=location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1';
  if(!ok||!window.RTCPeerConnection){box.style.display='none';const hb=$('phoneBtn');if(hb)hb.style.display='none';return}
  code=Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>'abcdefghjkmnpqrstuvwxyz23456789'[b%31]).join('');

  const url=new URL('controller.html',location.href);url.search=location.search;url.hash=code;
  $('padCode').textContent=code.toUpperCase();$('padLink').textContent=url.host+url.pathname;
  for(const id of ['padQR','padQR2'])QRCode.toCanvas($(id),url.toString(),{width:148,margin:1,color:{dark:'#2a2547',light:'#fff7ec'}}).catch(()=>{});
  setStatus('Waiting for phone…');
  relay=openRelay(code,'h',d=>{relayLast=performance.now();if(!(conn&&conn.open)||d.t==='ping')onData(d,'r')});
  getIce().then(ice=>{try{peer=new Peer('wanderlight-'+code,peerOpts(ice))}catch(e){return}
  peer.on('error',e=>{if(e&&e.type==='unavailable-id')setStatus('Code clash, reload the page')});
  peer.on('connection',c=>{if(conn&&conn.open){c.on('open',()=>{c.send({t:'busy'});setTimeout(()=>c.close(),300)});return}
    conn=c;c.on('open',()=>{setStatus('Phone connected',true);toast('Phone controller connected');c.send({t:'hello',started})});
    c.on('data',onData);
    c.on('close',()=>{conn=null;Object.assign(remote,{mx:0,mz:0,run:false,up:false,down:false});merge();setStatus('Phone disconnected — scan again to reconnect');toast('Phone controller disconnected')})});
  peer.on('disconnected',()=>{try{peer.reconnect()}catch(e){}});
  });
  const hb=$('phoneBtn');if(hb)hb.onclick=()=>$('padPanel').classList.toggle('open');
  const cl=$('padClose');if(cl)cl.onclick=()=>$('padPanel').classList.remove('open');
}
export function notifyStarted(){out({t:'started'})}

/* Xbox / PlayStation / generic gamepads connected to this device */
const prev={};
const dz=v=>Math.abs(v)<.16?0:(v-Math.sign(v)*.16)/.84;
export function pollGamepads(dt){
  const list=navigator.getGamepads?navigator.getGamepads():[];let g=null;for(const p of list)if(p&&p.connected){g=p;break}
  if(!g){if(gp.mx||gp.mz||gp.up||gp.down||gp.run){Object.assign(gp,{mx:0,mz:0,run:false,up:false,down:false});merge()}return}
  const b=i=>!!(g.buttons[i]&&(g.buttons[i].pressed||g.buttons[i].value>.5));
  const edge=i=>{const v=b(i),was=prev[i];prev[i]=v;return v&&!was};
  gp.mx=dz(g.axes[0]||0);gp.mz=dz(g.axes[1]||0);
  const rx=dz(g.axes[2]||0),ry=dz(g.axes[3]||0);if(rx||ry)look(rx*900*dt,ry*650*dt);
  gp.run=b(10)||b(7);gp.up=b(0);gp.down=b(1)||b(6);
  if(edge(0)){if(!started)startGame();else jump()}
  if(edge(9))startGame();
  if(edge(3))toggleTime();
  if(edge(4))rideAction('dragon');
  if(edge(13))rideAction('scooter');
  if(edge(11))rideAction('view');
  if(edge(8))toggleUI();
  if(edge(12)&&started)toggleMap();
  if(edge(2)){const t=$('time');if(t&&started)t.click()}
  merge();
}
addEventListener('gamepadconnected',()=>toast('Gamepad connected'));
addEventListener('gamepaddisconnected',()=>toast('Gamepad disconnected'));
