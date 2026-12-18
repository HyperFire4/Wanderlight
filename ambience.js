/* Sounds of the places around you: the roar of waterfalls, waves slapping the rock stacks, wind that rises the
   higher you fly, gulls wheeling round the stacks by day and an owl now and then at night. Everything is
   synthesised from noise and tones, nothing is downloaded. */
import {ac,master,soundOn} from './audio.js';
import {W,camera} from './scene.js';
import {FALLS,FOAM} from './skyworld.js';
import {FALLS_AT} from './castle.js';
import {ride} from './dragon.js';

let ready=false,fallG,fallPan,waveG,highG,noise,t0=0;
function noiseBuf(){const n=ac.sampleRate*4,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);let p=0;for(let i=0;i<n;i++){const w=Math.random()*2-1;p=(p+.04*w)/1.04;d[i]=w*.6+p*2}return b}
function loop(rate){const s=ac.createBufferSource();s.buffer=noise;s.loop=true;s.playbackRate.value=rate;s.start(ac.currentTime+Math.random());return s}
function setup(){noise=noiseBuf();
  /* waterfall: broadband roar, panned towards the nearest fall */
  fallG=ac.createGain();fallG.gain.value=0;fallPan=ac.createStereoPanner?ac.createStereoPanner():null;
  const hp=ac.createBiquadFilter();hp.type='highpass';hp.frequency.value=180;const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2600;
  loop(1).connect(hp);hp.connect(lp);lp.connect(fallG);if(fallPan){fallG.connect(fallPan);fallPan.connect(master)}else fallG.connect(master);
  /* waves on rock: a low wash that swells and breaks */
  waveG=ac.createGain();waveG.gain.value=0;const wl=ac.createBiquadFilter();wl.type='lowpass';wl.frequency.value=900;loop(.8).connect(wl);wl.connect(waveG);waveG.connect(master);
  /* high wind: a hollow, rising whistle */
  highG=ac.createGain();highG.gain.value=0;const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=420;bp.Q.value=1.4;loop(.5).connect(bp);bp.connect(highG);highG.connect(master);
  const o=ac.createOscillator(),og=ac.createGain();o.frequency.value=.11;og.gain.value=160;o.connect(og);og.connect(bp.frequency);o.start();
  ready=true}
function nearest(list,px,pz,get){let best=1e9,bx=0,bz=0;for(const f of list){const [x,z]=get(f),d=Math.hypot(x-px,z-pz);if(d<best){best=d;bx=x;bz=z}}return {d:best,x:bx,z:bz}}
function gull(dist){const t=ac.currentTime,g=ac.createGain(),o=ac.createOscillator(),f=ac.createBiquadFilter();f.type='bandpass';f.frequency.value=1500;f.Q.value=2;o.type='sawtooth';
  const n=1+(Math.random()*3|0);for(let i=0;i<n;i++){const s=t+i*.42;o.frequency.setValueAtTime(1350,s);o.frequency.exponentialRampToValueAtTime(760,s+.34);g.gain.setValueAtTime(0,s);g.gain.linearRampToValueAtTime(.05*dist,s+.04);g.gain.linearRampToValueAtTime(0,s+.36)}
  o.connect(f);f.connect(g);g.connect(master);o.start(t);o.stop(t+n*.42+.1)}
function owl(){const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type='sine';
  for(const [s,l] of [[0,.35],[.55,.25],[.85,.6]]){o.frequency.setValueAtTime(410,t+s);o.frequency.linearRampToValueAtTime(370,t+s+l);g.gain.setValueAtTime(0,t+s);g.gain.linearRampToValueAtTime(.035,t+s+.06);g.gain.linearRampToValueAtTime(0,t+s+l)}
  o.connect(g);g.connect(master);o.start(t);o.stop(t+1.6)}
let next=0;
export function updateAmbience(T){if(!ac||!soundOn)return;if(!ready)setup();const p=camera.position,ct=ac.currentTime;
  /* waterfalls */
  const fa=nearest([...FALLS.map(f=>[f.x+f.nx*6,f.z+f.nz*6,f.y-f.L*.4]),...FALLS_AT],p.x,p.z,f=>[f[0],f[2]]);
  const fv=Math.max(0,1-fa.d/260)**2*.55;fallG.gain.setTargetAtTime(fv,ct,.4);
  if(fallPan){const a=Math.atan2(fa.x-p.x,fa.z-p.z),fwd=Math.atan2(-Math.sin(camera.rotation.y),-Math.cos(camera.rotation.y));fallPan.pan.setTargetAtTime(Math.max(-.8,Math.min(.8,-Math.sin(a-fwd)*.8)),ct,.3)}
  /* waves on the rocks: close to the sea and near a stack or arch foot */
  const fo=nearest(FOAM,p.x,p.z,f=>[f[0],f[1]]),low=Math.max(0,1-Math.max(0,p.y-2)/45),near=Math.max(0,1-Math.max(0,fo.d-20)/120);
  const swell=.55+.45*Math.sin(T*.9+p.x*.05+p.z*.04);waveG.gain.setTargetAtTime(near*low*.42*swell,ct,.25);
  /* wind high up, stronger at speed on Nila */
  const alt=Math.max(0,Math.min(1,(p.y-35)/160));highG.gain.setTargetAtTime(alt*(.09+(ride.on?.08:0)),ct,.6);
  /* gulls round the stacks by day, an owl at night */
  if(T>next){next=T+4+Math.random()*9;if(W.night.value<.3&&fo.d<260&&Math.random()<.65)gull(Math.max(.25,1-fo.d/260));else if(W.night.value>.6&&Math.random()<.35)owl()}}
