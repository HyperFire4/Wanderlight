import {Hproc} from './terrainfn.js';
self.onmessage=e=>{const {N,E,j0,j1}=e.data,c=2*E/(N-1),a=new Float32Array((j1-j0)*N);
  for(let j=j0;j<j1;j++){for(let i=0;i<N;i++)a[(j-j0)*N+i]=Hproc(i*c-E,j*c-E);if((j-j0)%16===0)self.postMessage({p:(j-j0)/(j1-j0)})}
  self.postMessage({a},[a.buffer])};
