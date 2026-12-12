import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import * as THREE from 'three';
import {GLNOISE,camera,renderer,scene} from './scene.js';
import {MOBILE} from '../core/util.js';

export let composer=null,bloom=null,grade=null;
{
  const rt=new THREE.WebGLRenderTarget(innerWidth,innerHeight,{type:THREE.HalfFloatType,samples:MOBILE?0:4});
  composer=new EffectComposer(renderer,rt);
  composer.addPass(new RenderPass(scene,camera));
  bloom=new UnrealBloomPass(new THREE.Vector2(innerWidth/2,innerHeight/2),.42,.55,.86);composer.addPass(bloom);
  composer.addPass(grade=new ShaderPass({uniforms:{tDiffuse:{value:null},uNight:{value:0},uWarm:{value:1},uUnder:{value:0},uTime:{value:0},uRay:{value:1}},
    vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D tDiffuse;uniform float uNight,uWarm,uUnder,uTime,uRay;varying vec2 vUv;${GLNOISE}void main(){
     vec2 uv=vUv+vec2(sin(vUv.y*22.+uTime*1.5),cos(vUv.x*18.+uTime*1.2))*.0022*uUnder;vec3 c=texture2D(tDiffuse,uv).rgb;
     float l=dot(c,vec3(.299,.587,.114));float w=max(uWarm,uNight*.6);
     c=mix(c,c*mix(vec3(.95,.95,1.),vec3(.86,.8,1.06),w)+vec3(.035,0.,.07)*w*(1.-uNight*.6),1.-smoothstep(.05,.5,l));
     c=mix(c,c*vec3(1.05,1.,.9),smoothstep(.55,1.,l)*uWarm*(1.-uNight));
     c=mix(vec3(l),c,1.08+.04*uWarm);
     if(uUnder>0.){float sh=fb3(vec2(vUv.x*6.+vUv.y*2.4+uTime*.03,uTime*.07));float rays=pow(sh,2.6)*smoothstep(.1,1.,vUv.y)*uRay;
       c+=vec3(.5,.85,.85)*rays*.55*uUnder;c*=mix(vec3(1.),vec3(.84,1.,1.04),uUnder);}
     c*=mix(1.,.74+(-.14*uUnder),smoothstep(.45,1.,length((vUv-.5)*vec2(1.25,1.))*1.35));
     gl_FragColor=vec4(c,1.);}`}));
}
