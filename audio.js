import {W} from '../engine/scene.js';
import {$} from '../core/util.js';

export let ac=null,master,oceanG,windG,soundOn=true,lpf=null,NBUF=null;
export function splash(){if(!ac||!soundOn)return;try{const n=ac.sampleRate*.6,b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,3);
  const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();s.buffer=b;f.type='bandpass';f.frequency.value=900;g.gain.value=.5;s.connect(f);f.connect(g);g.connect(ac.destination);s.start()}catch(e){}}
export function startAudio(){try{
  ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.7;lpf=ac.createBiquadFilter();lpf.type='lowpass';lpf.frequency.value=20000;master.connect(lpf);lpf.connect(ac.destination);NBUF=null;
  const buf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate),d=buf.getChannelData(0);let b=0;
  for(let i=0;i<d.length;i++){const w=Math.random()*2-1;b=(b+.02*w)/1.02;d[i]=b*3.5+w*.15}
  const src=f=>{const s=ac.createBufferSource();s.buffer=buf;s.loop=true;s.playbackRate.value=f;s.start();return s};
  const lfo=(hz,amt,param)=>{const o=ac.createOscillator();o.frequency.value=hz;const g=ac.createGain();g.gain.value=amt;o.connect(g);g.connect(param);o.start()};
  oceanG=ac.createGain();oceanG.gain.value=.5;oceanG.connect(master);
  const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=520;const wg=ac.createGain();wg.gain.value=.55;
  src(1).connect(lp);lp.connect(wg);wg.connect(oceanG);lfo(.085,.4,wg.gain);lfo(.085,260,lp.frequency);
  windG=ac.createGain();windG.gain.value=.12;windG.connect(master);
  const bp=ac.createBiquadFilter();bp.type='bandpass';bp.frequency.value=650;bp.Q.value=.6;
  src(.7).connect(bp);bp.connect(windG);lfo(.04,320,bp.frequency);lfo(.06,.06,windG.gain);
  const chirp=()=>{if(ac&&soundOn&&W.night.value<.4&&Math.random()<.7){const n=2+Math.random()*3|0;for(let i=0;i<n;i++){const t=ac.currentTime+i*.13,o=ac.createOscillator(),g=ac.createGain();
      const f=2200+Math.random()*1400;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*1.35,t+.08);
      g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.025,t+.02);g.gain.linearRampToValueAtTime(0,t+.1);o.connect(g);g.connect(master);o.start(t);o.stop(t+.12)}}
    setTimeout(chirp,3000+Math.random()*7000)};setTimeout(chirp,2500);
  const cricket=()=>{if(ac&&soundOn&&W.night.value>.5){const f=4200+Math.random()*500,base=ac.currentTime;
      for(let r=0;r<3;r++)for(let i=0;i<4;i++){const t=base+r*.32+i*.045,o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;
        g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.012,t+.01);g.gain.linearRampToValueAtTime(0,t+.035);o.connect(g);g.connect(master);o.start(t);o.stop(t+.04)}}
    setTimeout(cricket,900+Math.random()*1800)};setTimeout(cricket,1500);
}catch(e){ac=null}}
export function toggleSound(){soundOn=!soundOn;if(ac)master.gain.setTargetAtTime(soundOn?.7:0,ac.currentTime,.2);$('snd').textContent='Sound: '+(soundOn?'on':'off')}
$('snd').onclick=toggleSound;
