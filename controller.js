/* Wanderlight phone controller: sends stick, look and button input to the game screen over PeerJS */
import Peer from 'peerjs';
import {openRelay} from './relay.js';
/* optional self-hosted PeerJS server for development: ?peerhost=localhost:9000 */
function peerOpts(){const h=new URLSearchParams(location.search).get('peerhost');if(!h)return {debug:0};const [host,port]=h.split(':');return {debug:0,host,port:+port||443,path:'/',secure:location.protocol==='https:'}}
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let peer=null,conn=null,relay=null,linked=false,lookX=0,lookY=0,tilt=false,wake=null,joinT=null;
const st={mx:0,mz:0,run:false,up:false,down:false};

function setConn(ok){$('dot').classList.toggle('ok',ok)}
function send(m){try{if(conn&&conn.open)conn.send(m);else if(relay)relay.send(m)}catch(e){}}
function onMsg(d){if(!d)return;if(d.t==='hello'){link()}if(d.t==='buzz'&&navigator.vibrate)navigator.vibrate(clamp(d.ms||60,10,400));
  if(d.t==='hello')$('startBar').classList.toggle('hide',!!d.started);if(d.t==='started')$('startBar').classList.add('hide');
  if(d.t==='busy'){$('err').textContent='Another phone is already connected to this game';$('gate').classList.remove('hide')}}
function link(){if(linked)return;linked=true;setConn(true);$('gate').classList.add('hide');keepAwake()}
function connect(code){
  code=(code||'').toLowerCase().replace(/[^a-z0-9]/g,'');
  if(code.length!==6){$('err').textContent='Enter the 6-letter code from the game screen';return}
  $('err').textContent='Connecting…';$('bConnect').disabled=true;linked=false;
  try{if(peer)peer.destroy()}catch(e){}try{if(relay)relay.close()}catch(e){}clearInterval(joinT);
  history.replaceState(null,'',location.search+'#'+code);
  relay=openRelay(code,'c',onMsg);
  joinT=setInterval(()=>{if(relay.ready&&!(conn&&conn.open))relay.send({t:'join'});if(linked&&!(conn&&conn.open))clearInterval(joinT)},1200);
  setTimeout(()=>{if(!linked){$('err').textContent='Could not reach the game. Check the code on the game screen and that both devices are online.';$('bConnect').disabled=false}},15000);
  peer=new Peer(peerOpts());
  peer.on('open',()=>{conn=peer.connect('wanderlight-'+code,{reliable:true,serialization:'json'});
    conn.on('open',()=>link());
    conn.on('data',onMsg);
    conn.on('close',()=>{conn=null})});
  peer.on('error',()=>{});
}
async function keepAwake(){try{if('wakeLock' in navigator)wake=await navigator.wakeLock.request('screen')}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&conn&&conn.open)keepAwake()});

/* stick */
const stick=$('stick'),base=$('base'),nub=$('nub');let sid=null,sx=0,sy=0;const R=56;
stick.addEventListener('pointerdown',e=>{sid=e.pointerId;(()=>{try{stick.setPointerCapture(sid)}catch(_){}})();const r=stick.getBoundingClientRect();sx=e.clientX;sy=e.clientY;
  base.style.left=(e.clientX-r.left)+'px';base.style.top=(e.clientY-r.top)+'px';nub.style.transform=''});
stick.addEventListener('pointermove',e=>{if(e.pointerId!==sid)return;let dx=e.clientX-sx,dy=e.clientY-sy;const d=Math.hypot(dx,dy);if(d>R){dx*=R/d;dy*=R/d}
  nub.style.transform=`translate(${dx}px,${dy}px)`;st.mx=dx/R;st.mz=dy/R;st.run=d>R*1.15});
const sEnd=e=>{if(e.pointerId!==sid)return;sid=null;st.mx=st.mz=0;st.run=false;nub.style.transform=''};
stick.addEventListener('pointerup',sEnd);stick.addEventListener('pointercancel',sEnd);

/* look pad */
const lp=$('lookpad');let lid=null,lx=0,ly=0;
lp.addEventListener('pointerdown',e=>{lid=e.pointerId;(()=>{try{lp.setPointerCapture(lid)}catch(_){}})();lx=e.clientX;ly=e.clientY});
lp.addEventListener('pointermove',e=>{if(e.pointerId!==lid)return;lookX+=(e.clientX-lx)*1.8;lookY+=(e.clientY-ly)*1.8;lx=e.clientX;ly=e.clientY});
const lEnd=e=>{if(e.pointerId===lid)lid=null};lp.addEventListener('pointerup',lEnd);lp.addEventListener('pointercancel',lEnd);

/* hold buttons */
function hold(id,key,onPress){const b=$(id);
  b.addEventListener('pointerdown',e=>{e.preventDefault();(()=>{try{b.setPointerCapture(e.pointerId)}catch(_){}})();b.classList.add('down');st[key]=true;onPress&&onPress();if(navigator.vibrate)navigator.vibrate(12)});
  const up=()=>{b.classList.remove('down');st[key]=false};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)}
hold('bJump','up',()=>send({t:'jump'}));hold('bDive','down');
$('bTime').onclick=()=>send({t:'preset'});$('bPhoto').onclick=()=>send({t:'photo'});$('bSound').onclick=()=>send({t:'sound'});
$('bStart').onclick=()=>{send({t:'start'});$('startBar').classList.add('hide')};

/* tilt to look (gyroscope) */
function onMotion(e){if(!tilt||!e.rotationRate)return;const r=e.rotationRate,a=(screen.orientation&&screen.orientation.angle)||window.orientation||0,dt=(e.interval||16)/1000;
  let yaw,pitch;
  if(a===90){yaw=r.beta;pitch=-r.gamma}else if(a===-90||a===270){yaw=-r.beta;pitch=r.gamma}else{yaw=r.gamma;pitch=r.beta}
  lookX-=(yaw||0)*dt*9;lookY-=(pitch||0)*dt*9}
$('bTilt').onclick=async()=>{
  if(!tilt&&typeof DeviceMotionEvent!=='undefined'&&typeof DeviceMotionEvent.requestPermission==='function'){try{if(await DeviceMotionEvent.requestPermission()!=='granted')return}catch(e){return}}
  tilt=!tilt;$('bTilt').classList.toggle('on',tilt);if(tilt)addEventListener('devicemotion',onMotion);else removeEventListener('devicemotion',onMotion)};

/* send input ~30 times a second */
setInterval(()=>{if(!linked)return;send({t:'in',mx:+st.mx.toFixed(3),mz:+st.mz.toFixed(3),run:st.run,up:st.up,down:st.down,lx:Math.round(lookX),ly:Math.round(lookY)});lookX=lookY=0},33);

$('bConnect').onclick=()=>connect($('code').value);
$('code').addEventListener('keydown',e=>{if(e.key==='Enter')connect($('code').value)});
const h=location.hash.slice(1);if(h){$('code').value=h.toUpperCase();connect(h)}
