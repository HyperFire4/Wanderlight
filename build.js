import {initHeightfield} from './island.js';
import * as THREE from 'three';
import {FLOWER,LEAF,LEAFF,LEAFW,PALMTEX,PALMTEX2,canvasTex,foliage,frondTex,jit,merge,plant,scatter,sway,vary} from './helpers.js';
import {P,plan} from './natureplan.js';
import {scene} from './scene.js';
import {ISLES,isleH,terrainMesh} from './terrain.js';
import {Hproc} from './terrainfn.js';
import {buildSkyworld} from './skyworld.js';
import {buildCastle} from './castle.js';
import {C,DETAIL,MOBILE,fbm,rnd,status} from './util.js';
import {DIR,H,slope} from './island.js';
import {makeWater} from './water.js';
import {banyanGeo,birchGeo,bushGeo,cypressGeo,frondGeo,gulmoharGeo,jacarandaGeo,mangoGeo,oakGeo,palm2CrownGeo,palm2TrunkGeo,pineGeo,rockGeo} from './trees.js';
import {JET,onJetty,pathD,shadeAt} from './worldplan.js';
import {nearGrass} from './meadow.js';
import {buildReef,buildRuins} from './placement.js';

export let motes,birds=[],lantern=null,lanternGlow=[];
export const plainLeaf=(amt=.25)=>({mat:sway(new THREE.MeshLambertMaterial({vertexColors:true}),amt,'leaf')});
export const steps=[
 ['Shaping the world',()=>initHeightfield(MOBILE?640:900,p=>status('Shaping the world… '+Math.round(p*100)+'%'))],
 ['Planning the island',plan],
 ['Raising the island',()=>{scene.add(terrainMesh(900,MOBILE?260:420,H,0,0,true));scene.add(makeWater())}],
 ['Drawing the far shores',()=>{
   /* the deep seabed of the wider world; it dips under Kinara's own terrain and under the outer islands */
   const inIsle=(x,z)=>ISLES.some(([cx,cz,r])=>Math.hypot(x-cx,z-cz)<r*1.15);
   scene.add(terrainMesh(3000,MOBILE?150:230,(x,z)=>Math.abs(x)<446&&Math.abs(z)<446?H(x,z)-4:Hproc(x,z)-(inIsle(x,z)?3:0),0,0));
   for(const[cx,cz,r,ht]of ISLES)scene.add(terrainMesh(r*2.4,MOBILE?40:64,(x,z)=>Math.max(isleH(x,z,cx,cz,r,ht),Hproc(x,z)),cx,cz,false,'isle'))}],
 ['Raising the sky stacks and floating islands',buildSkyworld],
 ['Lifting the castle island',buildCastle],
 ['Planting the forest',()=>{
   /* about a third of the pine spots now grow gulmohar, jacaranda or banyan instead */
   const keep0=(a)=>a.filter((_,i)=>i%3!==2),swap=[...P.pine,...P.pineT].filter((_,i)=>i%3===2),G={pine:keep0(P.pine),pineT:keep0(P.pineT),gul:swap.filter((_,i)=>i%3===0),jac:swap.filter((_,i)=>i%3===1),ban:swap.filter((_,i)=>i%3===2)};
   /* give every tree room: bigger canopies claim their space first, anything that would sit inside another canopy is dropped */
   {const R={ban:5.8,gul:4.4,oak:3.8,mango:3.4,jac:3.3,palm:2.1,pineT:2.5,birchG:2.3,birchY:2.3,pine:2.1,cyp:1.3},all=[];
    for(const k of['oak','birchG','birchY','cyp','mango','palm'])G[k]=P[k];
    for(const k in G)for(const p of G[k])all.push({k,p,r:R[k]});all.sort((a,b)=>b.r-a.r);
    const cell=new Map(),key=(x,z)=>Math.floor(x/8)*1000+Math.floor(z/8),kept={};for(const k in G)kept[k]=[];
    for(const e of all){const [x,,z]=e.p;let ok=true;for(let i=-1;i<=1&&ok;i++)for(let j=-1;j<=1&&ok;j++){const c=cell.get(key(x+i*8,z+j*8));if(c)for(const o of c){if(Math.hypot(o.p[0]-x,o.p[2]-z)<(o.r+e.r)*.66){ok=false;break}}}
      if(ok){kept[e.k].push(e.p);const k=key(x,z);if(!cell.has(k))cell.set(k,[]);cell.get(k).push(e)}}
    for(const k in kept)G[k]=kept[k];for(const k of['oak','birchG','birchY','cyp','mango','palm'])P[k]=G[k]}
   const keep=a=>a===P.pine?G.pine:G.pineT,pick=k=>[G.gul,G.jac,G.ban][k];
   plant([{geo:pineGeo(false),...plainLeaf()}],keep(P.pine),{scale:()=>rnd(.75,1.3),collide:'trunk'});
   plant([{geo:pineGeo(true),...plainLeaf()}],keep(P.pineT),{scale:()=>rnd(.8,1.35),collide:'trunk'});
   plant([{geo:gulmoharGeo(4),...foliage(LEAFW,.22)}],pick(0),{scale:()=>rnd(.85,1.2),collide:'trunk'});
   plant([{geo:jacarandaGeo(6),...foliage(LEAFW,.28)}],pick(1),{scale:()=>rnd(.85,1.2),collide:'trunk'});
   plant([{geo:banyanGeo(2),...foliage(LEAF,.15)}],pick(2),{scale:()=>rnd(.8,1.05),collide:'trunk'});
   plant([{geo:oakGeo(1),...foliage(LEAF,.2)}],P.oak,{scale:()=>rnd(.8,1.25),collide:'trunk'});
   plant([{geo:birchGeo(true,5),...foliage(LEAF,.35)}],P.birchG,{scale:()=>rnd(.8,1.2),collide:'trunk'});
   plant([{geo:birchGeo(false,9),...foliage(LEAF,.35)}],P.birchY,{scale:()=>rnd(.8,1.2),collide:'trunk'});
   plant([{geo:cypressGeo(3),...plainLeaf(.2)}],P.cyp,{scale:()=>rnd(.8,1.3),collide:'trunk'});
   plant([{geo:mangoGeo(7),...foliage(LEAF,.18)}],P.mango,{scale:()=>rnd(.85,1.2),collide:'trunk'});
 }],
 ['Growing coconut palms',()=>{
   /* curved, ringed palms with broad fronds: tall S-curves, low leaners over the sand, gentle leans and clusters of three */
   const fm=new THREE.MeshLambertMaterial({map:PALMTEX2,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true,emissive:'#12200a'}),tm=sway(new THREE.MeshLambertMaterial({vertexColors:true}),.1,'palm'),cm=sway(fm,.4,'palm',true),dm=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:PALMTEX2,alphaTest:.45});
   const share=[.36,.22,.27,.15];let from=0;
   share.forEach((f,v)=>{const pts=P.palm.slice(Math.round(from*P.palm.length),Math.round((from+f)*P.palm.length));from+=f;
     plant([{geo:palm2TrunkGeo(v),mat:tm},{geo:palm2CrownGeo(v),mat:cm,depth:dm}],pts,{collide:'trunk',scale:()=>rnd(.8,1.15),tilt:.06,sink:.15,yaw:p=>Math.atan2(-p[2],p[0])+(Math.random()-.5)*1.2,color:j=>j?jit('#ffffff',.12):vary(.1)})});
 }],
 ['Placing boulders, stones and bushes',()=>{
   const rmat=new THREE.MeshLambertMaterial({vertexColors:true});
   for(let v=0;v<4;v++){const rp=scatter(55,(x,z,h)=>h>-1.5&&(slope(x,z)>.45||h<1.6||Math.random()<.12)&&pathD(x,z)>2&&!onJetty(x,z));
     plant([{geo:rockGeo(v*7.3,v%3),mat:rmat}],rp,{scale:()=>.35+Math.random()**2*2.4,tilt:.6,sink:.25,collide:'rock'})}
   const cl=[];for(let i=0;i<26*DETAIL;i++){const p=scatter(1,(x,z,h)=>h>2&&h<30&&slope(x,z)>.25&&pathD(x,z)>3)[0];if(!p)continue;
     for(let k=0;k<5;k++){const x=p[0]+rnd(-3,3),z=p[2]+rnd(-3,3);cl.push([x,H(x,z),z])}}
   plant([{geo:rockGeo(3.1,0),mat:rmat}],cl,{scale:()=>rnd(.3,1.4),tilt:.7,sink:.25,collide:'rock'});
   const pb=scatter(1400,(x,z,h)=>(h>-.6&&h<1.4)||(pathD(x,z)<2.4&&pathD(x,z)>.9),15);
   plant([{geo:rockGeo(9.9,1),mat:rmat,shadow:false}],pb,{scale:()=>rnd(.06,.22),tilt:1,sink:.03,maxDist:90});
   for(let v=0;v<3;v++){const bp=scatter(110,(x,z,h)=>h>2&&h<28&&slope(x,z)<.7&&(fbm(x*.03,z*.03+9)>.45||shadeAt(x,z)>.1)&&pathD(x,z)>2.2);
     plant([{geo:bushGeo(v*5,v===2),...foliage(v===2?LEAFF:LEAF,.15)}],bp,{scale:()=>rnd(.6,1.45),maxDist:260})}
 }],
 ['Ferns, reeds and grass',()=>{
   const ft=frondTex('#2f6a32','#6aa042',18,.9);
   const fp=scatter(650,(x,z,h)=>h>2&&h<30&&slope(x,z)<.7&&shadeAt(x,z)>.08&&pathD(x,z)>1.8);
   plant([{geo:frondGeo(8,1.5,.75,.36,1.25),mat:sway(new THREE.MeshLambertMaterial({map:ft,alphaTest:.45,side:THREE.DoubleSide,vertexColors:true,emissive:'#1c2e12'}),.5,'grass',true),shadow:false}],
     fp,{scale:()=>rnd(.6,1.3),color:()=>jit('#ffffff',.2),tilt:.2,sink:.05,maxDist:120});
   const rb=[];for(let k=0;k<7;k++){const g=new THREE.PlaneGeometry(.06,1.7,1,2).translate(0,.85,0);const q=g.attributes.position;for(let i=0;i<q.count;i++)if(q.getY(i)>1.6)q.setX(i,0);
     g.rotateZ((Math.random()-.5)*.35);g.rotateY(Math.random()*3);g.translate(rnd(-.3,.3),0,rnd(-.3,.3));rb.push([g,'#ffffff'])}
   const rp=scatter(900,(x,z,h)=>h>-.4&&h<1.2&&!onJetty(x,z)&&fbm(x*.05,z*.05+2,3)>.45);
   plant([{geo:merge(rb),mat:sway(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),.4,'grass',true),shadow:false}],rp,{scale:()=>rnd(.7,1.2),color:()=>jit('#97a456',.15),tilt:.1,sink:.1,maxDist:120});
   const blades=[];for(let k=0;k<5;k++){const g=new THREE.PlaneGeometry(.07,.85,1,2).translate(0,.425,0);const gp=g.attributes.position;
     for(let i=0;i<gp.count;i++)if(gp.getY(i)>.8)gp.setX(i,0);else if(gp.getY(i)>.4)gp.setX(i,gp.getX(i)*.6);
     g.rotateZ((Math.random()-.5)*.5);g.rotateY(k*.8+Math.random());g.translate((Math.random()-.5)*.35,0,(Math.random()-.5)*.35);blades.push([g,'#ffffff'])}
   const pts=scatter(30000,(x,z,h)=>h>1.6&&h<34&&slope(x,z)<.65&&pathD(x,z)>1.4+Math.random()*.6&&fbm(x*.04,z*.04+3,3)>.33+Math.random()*.12,25);
   plant([{geo:merge(blades),mat:sway(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true}),.32,'grass',true),shadow:false}],pts,
     {scale:()=>.7+Math.random()*.7,color:(j,p)=>jit(p[1]<4?'#c2bf5e':'#8fbf4f',.16),sink:.15,maxDist:150,frac:'grass'});
   const fl=scatter(4200,(x,z,h)=>h>2&&h<26&&slope(x,z)<.5&&pathD(x,z)>1.5&&fbm(x*.05+7,z*.05,3)>.5);
   const fg=merge([[new THREE.PlaneGeometry(.24,.24).rotateX(-Math.PI/2).translate(0,.5,0),'#ffffff'],[new THREE.CylinderGeometry(.012,.012,.5,3,1,true).translate(0,.25,0),'#5d8a3a']]);
   const fc=['#ffd1dc','#fff3b0','#ffffff','#f7a8c4','#ffc27a','#d9c2ff'];
   plant([{geo:fg,mat:sway(new THREE.MeshLambertMaterial({map:FLOWER,alphaTest:.5,side:THREE.DoubleSide,vertexColors:true}),.25,'tree'),shadow:false}],fl,
     {scale:()=>rnd(.7,1.3),color:()=>C(fc[Math.random()*fc.length|0]),tilt:.5,sink:.05,maxDist:100});
 }],
 ['Thickening the meadows',nearGrass],
 ['Raising sunken ruins',buildRuins],
 ['Growing the coral reefs',buildReef],
 ['Building the jetty',()=>{
   const parts=[],wood=['#8a6a4c','#7a5c42','#967453'];
   for(let z=0;z<JET.len;z+=.34)parts.push([new THREE.BoxGeometry(JET.w,.12,.28).translate(rnd(-.04,.04),JET.y,z),wood[Math.random()*3|0]]);
   for(let z=0;z<=JET.len;z+=3.1)for(const s of[-1,1])parts.push([new THREE.CylinderGeometry(.13,.15,JET.y+4.2,8).translate(s*(JET.w/2-.05),JET.y-1.8+.45,z),'#5e4634']);
   for(const s of[-1,1])parts.push([new THREE.BoxGeometry(.12,.1,JET.len).translate(s*(JET.w/2-.05),JET.y+.6,JET.len/2),'#6e523c']);
   for(const s of[-1,1])parts.push([new THREE.CylinderGeometry(.07,.08,1.9,8).translate(s*(JET.w/2-.05),JET.y+.95,JET.len-.3),'#4a3828']);
   const g=merge(parts);g.rotateY(Math.atan2(DIR.x,DIR.y));g.translate(JET.ox,0,JET.oz);
   const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true}));m.castShadow=m.receiveShadow=true;scene.add(m);
   const lg=new THREE.MeshBasicMaterial({color:'#ffcf7a'});
   for(const s of[-1,1]){const lp=new THREE.Mesh(new THREE.SphereGeometry(.16,12,8),lg);
     const lx=s*(JET.w/2-.05),lz=JET.len-.3;lp.position.set(JET.ox+lz*DIR.x+lx*DIR.y,JET.y+2.0,JET.oz+lz*DIR.y-lx*DIR.x);scene.add(lp);lanternGlow.push(lp)}
   lantern=new THREE.PointLight('#ffb35c',0,22,2);lantern.position.set(JET.ox+(JET.len-.3)*DIR.x,JET.y+2,JET.oz+(JET.len-.3)*DIR.y);scene.add(lantern);
   const wing=new THREE.BufferGeometry();wing.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.22, 0,0,-.18, 1.1,.05,-.1, 0,0,.22, 1.1,.05,-.1, .55,0,.12],3));wing.computeVertexNormals();
   const bm=new THREE.MeshBasicMaterial({color:'#3d2f42',side:THREE.DoubleSide});
   for(let i=0;i<7;i++){const b=new THREE.Group(),l=new THREE.Mesh(wing,bm),r=new THREE.Mesh(wing,bm);r.scale.x=-1;b.add(l,r);
     b.add(new THREE.Mesh(new THREE.SphereGeometry(.13,8,6).scale(1,1,2.6),bm));b.scale.setScalar(1.3);b.userData={l,r,i};scene.add(b);birds.push(b)}
 }],
 ['Lighting the evening',()=>{
   const tex=canvasTex(32,32,(x)=>{const g=x.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.35,'rgba(255,255,255,.5)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,32,32)});
   const n=MOBILE?260:500,a=new Float32Array(n*3);for(let i=0;i<n*3;i++)a[i]=(Math.random()-.5)*60;
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(a,3));
   motes=new THREE.Points(g,new THREE.PointsMaterial({size:.2,map:tex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.7,color:'#ffe2b0'}));
   motes.frustumCulled=false;scene.add(motes);
 }],
];
