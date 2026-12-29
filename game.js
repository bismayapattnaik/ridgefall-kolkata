'use strict';
import {startGPU} from './gpu.js?v=10';
import {getGraphicsProfile,getRenderPixelRatio} from './renderer/quality.js?v=2';
import {addPhotorealWorld} from './renderer/photoreal-world.js?v=2';
import {Coast,city,zone} from './rules.js?v=4';
import {crowd} from './walkers.js?v=2';
import {streets,shops,makeHead} from './town.js?v=2';
import {panels as marketPanels,alertPaan} from './paan.js';
marketPanels();
let portraitView=false;
const routes=['Sonagachi','Sona Bay','Kesar Pass','Neelvan'];
const route=document.getElementById('route');
for(const a of route.querySelectorAll('a')){
 const url=new URL(location.href);url.hash='';url.searchParams.set('map',a.dataset.map);
 a.href=url.href;
 if(Number(a.dataset.map)===zone)a.setAttribute('aria-current','page')
}
if(!city)document.querySelector('#guide').textContent='A / D steer   ·   W tuck   ·   S slide   ·   F kick   ·   G guard   ·   V camera';
document.querySelector('.micro').textContent=city?'Sonagachi  /  Kolkata     •     688 m':routes[zone]+'   /   1.56 km';
document.getElementById('intro').textContent=['Race through Kolkata as Bhairav Kaka. Watch the footpaths and duck the paan spray.','Chase the sunset along the sea cliffs. Catch the slipstream and pass before the lighthouse.','Brake early on the wet hairpins. Thread the gap between the red cliffs and oncoming traffic.','Cut through the snowy hill forest. Watch the next bend for barriers behind the trees.'][zone];
document.querySelector('#pad [data-bit="64"]').hidden=!city;
const T=THREE,{sin,cos,min,max,abs,floor,PI,atan,exp}=Math,{x,y,road,turn,slope,length:distance,cap}=Coast,$=s=>document.getElementById(s);
let seed=34871;function rng(){return (seed=(1664525*seed+1013904223)>>>0)/4294967296}
const graphicsProfile=getGraphicsProfile();
const gpu=await startGPU($('scene'),graphicsProfile).catch(error=>{console.warn('WebGPU unavailable:',error.message);return null});
document.body.dataset.renderer=gpu?'WebGPU':'WebGL';
document.body.dataset.quality=graphicsProfile.key;
$('graphics').textContent=document.body.dataset.renderer+' · '+graphicsProfile.label;
const qualitySelect=$('quality');
if(qualitySelect){
 qualitySelect.value=graphicsProfile.requested;
 qualitySelect.addEventListener('change',()=>{
  const url=new URL(location.href);
  if(qualitySelect.value==='auto')url.searchParams.delete('quality');
  else url.searchParams.set('quality',qualitySelect.value);
  location.href=url.href;
 });
}
const vec=(...v)=>new T.Vector3(...v),scene=new T.Scene(),renderer=gpu||new T.WebGLRenderer({canvas:$('scene'),antialias:true,powerPreference:'high-performance'});
const red=0xfc492b,mint=0x19ebce,white=0xffefd2,ink=0x191f2e,honey=0xffaf28;
const box=new T.BoxGeometry(),ball=new T.SphereGeometry(1,14,10),pipe=new T.CylinderGeometry(1,1,1,10),leaf=new T.ConeGeometry(1,1,8),rock=new T.DodecahedronGeometry(1);
const mats=new Map();
let sharedSurfaceDetail;
function surfaceDetail(){
 if(sharedSurfaceDetail)return sharedSurfaceDetail;
 const size=128,heights=new Float32Array(size*size);
 const color=tex(size,size,(ctx,w,h)=>{
  const pixels=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const grain=Math.sin(x*12.9898+y*78.233)*43758.5453;
   const n=grain-Math.floor(grain);
   const fleck=Math.sin(x*.41+y*.73)*Math.cos(y*.29-x*.17);
   const v=Math.max(0,Math.min(255,239+n*13+fleck*3));
   const i=(y*w+x)*4;
   pixels.data[i]=v;pixels.data[i+1]=v;pixels.data[i+2]=v;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
 });
 color.wrapS=color.wrapT=T.RepeatWrapping;color.repeat.set(2.4,2.4);
 const normal=tex(size,size,(ctx,w,h)=>{
  const pixels=ctx.createImageData(w,h),tau=Math.PI*2;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   heights[y*w+x]=.5+.17*Math.sin(x*tau/16)*Math.cos(y*tau/16)+.075*Math.sin((x+y)*tau/8)+.035*Math.cos((x-y)*tau/4);
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const dx=heights[y*w+(x+1)%w]-heights[y*w+(x+w-1)%w];
   const dy=heights[((y+1)%h)*w+x]-heights[((y+h-1)%h)*w+x];
   let nx=-dx*5,ny=-dy*5,nz=1,len=Math.hypot(nx,ny,nz);nx/=len;ny/=len;nz/=len;
   const i=(y*w+x)*4;
   pixels.data[i]=(nx*.5+.5)*255;pixels.data[i+1]=(ny*.5+.5)*255;
   pixels.data[i+2]=(nz*.5+.5)*255;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
 });
 normal.colorSpace=T.NoColorSpace;normal.wrapS=normal.wrapT=T.RepeatWrapping;normal.repeat.set(2.4,2.4);
 const roughness=tex(size,size,(ctx,w,h)=>{
  const pixels=ctx.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const n=(Math.sin(x*17.13+y*41.7)*.5+.5),v=198+n*48,i=(y*w+x)*4;
   pixels.data[i]=255;pixels.data[i+1]=v;pixels.data[i+2]=v;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
 });
 roughness.colorSpace=T.NoColorSpace;roughness.wrapS=roughness.wrapT=T.RepeatWrapping;roughness.repeat.set(2.4,2.4);
 sharedSurfaceDetail={color,normal,roughness};return sharedSurfaceDetail;
}
function mat(c){
 if(c.isMaterial)return c;
 if(!mats.has(c)){
  const detail=surfaceDetail();
  mats.set(c,new T.MeshStandardMaterial({
   color:c,map:detail.color,normalMap:detail.normal,roughnessMap:detail.roughness,
   roughness:.88,metalness:.025,normalScale:new T.Vector2(.11,.11)
  }));
 }
 return mats.get(c)
}
const bright=c=>new T.MeshBasicMaterial({color:c});
const group=(p=scene,a=0,b=0,c=0)=>{let o=new T.Group();p.add(o);o.position.set(a,b,c);return o};
function obj(parent,g,c,a,b,d,w,h,l){
 let o=new T.Mesh(g,mat(c));parent.add(o);o.position.set(a,b,d);o.scale.set(w,h,l);return o
}
const cube=(p,...a)=>obj(p,box,...a),sphere=(p,...a)=>obj(p,ball,...a);
function tex(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=graphicsProfile.anisotropy;return t}
function roughnessTexture(seed,base,variation){
 const t=tex(128,128,(c,w,h)=>{
  const pixels=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const wave=Math.sin((x+seed)*.31)*Math.cos((y-seed)*.27)+Math.sin((x+y+seed)*.11)*.5;
   const value=Math.max(0,Math.min(255,base+wave*variation));
   const i=(y*w+x)*4;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=255;
  }
  c.putImageData(pixels,0,0)
 });
 t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
scene.fog=new T.FogExp2(0xe4cba7,.0037);
const bounce=new T.DirectionalLight(0xffe7cb,.64);bounce.position.set(-2,3,1);if(city){bounce.color.setHex(0xc3d5ef);bounce.intensity=.27}scene.add(bounce);
const skyFill=new T.HemisphereLight(city?0xd4e4ff:0xf2f5ff,city?0xa2938c:0xe3cbb2,1.69);
scene.add(skyFill);
const sun=new T.DirectionalLight(city?0xffebd3:0xffdfad,4.21);
const solar=city?vec(.17,.42,-.89).normalize():vec(.19,.33,-.94).normalize();
const shadowInterval=graphicsProfile.key==='ultra'?1:graphicsProfile.key==='high'?2:graphicsProfile.key==='medium'?3:0;
renderer.shadowMap.enabled=!gpu&&shadowInterval>0;renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
scene.add(sun,sun.target);sun.castShadow=!!gpu||shadowInterval>0;sun.shadow.mapSize.set(graphicsProfile.shadowMapSize,graphicsProfile.shadowMapSize);
let shadowTick=0;
Object.assign(sun.shadow.camera,{left:-26,right:26,top:22,bottom:-22,near:2,far:136});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00036;sun.shadow.normalBias=.023; if(city){Object.assign(sun.shadow.camera,{left:-16,right:16,top:14,bottom:-14});sun.shadow.camera.updateProjectionMatrix()}
const skytex=new T.TextureLoader().load(typeof scans!=='undefined'?scans['kiara.jpg']:'assets/kiara.jpg',texture=>{
 if(!gpu){
  try{
   const environment=texture.clone();environment.mapping=T.EquirectangularReflectionMapping;environment.needsUpdate=true;
   const pmrem=new T.PMREMGenerator(renderer);pmrem.compileEquirectangularShader();
   scene.environment=pmrem.fromEquirectangular(environment).texture;scene.environmentIntensity=1.05;
   environment.dispose();pmrem.dispose();
  }catch(error){console.warn('Environment reflections unavailable:',error)}
 }
});
skytex.colorSpace=T.SRGBColorSpace;skytex.anisotropy=graphicsProfile.anisotropy;
let sky=new T.Mesh(new T.SphereGeometry(2400,80,44),new T.MeshBasicMaterial({map:skytex,side:T.BackSide,fog:false,depthWrite:false}));sky.rotation.y=.26;sky.renderOrder=-10;scene.add(sky);
if(city){
 // Fade the panorama's distant mountains into haze at lane level.
 sky.material.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
    #include <map_fragment>
    diffuseColor.rgb=mix(vec3(.66,.735,.795)*diffuse,diffuseColor.rgb,smoothstep(.496,.58,vMapUv.y));
  `)
 }
}
const glowtex=tex(512,512,c=>{
 let g=c.createRadialGradient(256,256,0,256,256,256);
 ['#fffffc','#fffef4','#ffdfa4aa','#ffc68352','#ffa65018','#ffae4200'].forEach((v,i)=>g.addColorStop([0,.031,.056,.16,.43,1][i],v));c.fillStyle=g;c.fillRect(0,0,512,512);
 c.translate(256,256);
 for(let i=0;i<14;i++){c.rotate(PI/7);let m=c.createLinearGradient(0,0,132,0);m.addColorStop(0,'#fffce6c0');m.addColorStop(1,'#ffedbc00');c.fillStyle=m;c.beginPath();c.moveTo(0,-2.7);c.lineTo(i%2?136:97,0);c.lineTo(0,2.7);c.fill()}
});
const orb=new T.Sprite(new T.SpriteMaterial({map:glowtex,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending}));orb.scale.set(739,739,1);scene.add(orb);
const ocean=new T.Mesh(new T.PlaneGeometry(8000,8000),new T.ShaderMaterial({
 uniforms:{time:{value:0}},
 vertexShader:`varying vec3 wp;void main(){wp=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);}`,
 fragmentShader:`varying vec3 wp;uniform float time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(23.72,55.31)))*4398.13);}
 void main(){
 vec3 dir=normalize(wp-cameraPosition);vec2 q=wp.xz;float s=hash(floor(q*vec2(.17,.77)+time*.35));
 float t=sin(q.y*2.5+sin(q.x*.33)+time)*.043+sin(.43*q.y+.54*abs(sin(.22*q.x))+time*.82)*.04;
 float waves=cos(q.x*.065+q.y*.2+.33*sin(q.y*.31)+time*.4);
 float shine=pow(max(0.,dot(normalize(dir.xz),normalize(vec2(.5,-1.)))),34.);
 vec3 c=mix(vec3(.07,.28,.36),vec3(.23,.56,.71),.28+s*.22+t);
 c=mix(c,vec3(.84,.79,.7),exp(-abs(dir.y)*11.));
 c+=vec3(.024,.035,.04)*waves;
 c+=vec3(1.,.52,.17)*shine*(.24+step(.87,s+t)*.84);
 float dist=length(q-cameraPosition.xz);
 c=mix(c,vec3(.23,.38,.48),smoothstep(470.,2360.,dist)*.76);
 gl_FragColor=vec4(c,1.);
 }`
}));ocean.rotation.x=-PI/2;ocean.position.y=-198;scene.add(ocean);

function scanned(name,repeat,shade){
 function load(m){
  const t=new T.TextureLoader().load('assets/'+name+'-'+m+'.jpg');
  if(m==='Diffuse')t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(repeat);t.anisotropy=graphicsProfile.anisotropy;return t
 }
 const material=new T.MeshStandardMaterial({map:load('Diffuse'),normalMap:load('nor_gl'),color:shade,normalScale:new T.Vector2(.63,.63),roughness:.86,metalness:.015,side:T.DoubleSide});
 const seed=[...name].reduce((n,ch)=>n+ch.charCodeAt(0),0);
 material.roughnessMap=roughnessTexture(seed,name.includes('asphalt')?214:232,name.includes('asphalt')?27:17);
 return material
}
const roadmat=scanned('asphalt_02',2,0xaaa8a5),cliffMat=scanned('rock_face_03',1,0xffd5ae),grit=scanned('aerial_rocks_02',1,0xffdcaa);
if(city){
 roadmat.color.setRGB(1.07,1.07,1.09);roadmat.normalScale.set(.19,.19);
 roadmat.onBeforeCompile=sh=>{
   sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
    float u=abs(vMapUv.x-1.);
    float edge=smoothstep(.68,1.,u);
    float dust=.9+.055*sin(u*36.)+.045*sin(u*63.+sin(vMapUv.y*.47));
    float streak=pow(1.-abs(dot(normal,normalize(vViewPosition))),5.);
    outgoingLight=outgoingLight*dust*(1.-edge*.44)+vec3(.095,.103,.114)*streak*(1.-edge*.6);
    outgoingLight+=diffuseColor.rgb*vec3(.34,.39,.46)*(1.-edge*.72);
    #include <opaque_fragment>`)
 }
}
// MeshStandardMaterial uses roughness/metalness; MeshPhongMaterial specular APIs do not exist here.
roadmat.roughness=.84;roadmat.metalness=.015;
// Layer the headlands between the moving camera and the distant photograph.
if(!city){
for(let j=0;j<3;j++){
 let geo=new T.PlaneGeometry(3100,160,660,15),p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  let z=p.getX(i),k=(p.getY(i)+80)/160,u=z+j*853;
  let r=62+26*sin(u*.012)+9*cos(u*.038)+3*cos(u*.077)+1.9*sin(u*.134)+1.6*sin(u*.5);
  p.setXYZ(i,z,-214+k*(r*(.45+j*.29)), -840-j*300+55*sin(.017*u)+k*144+8*sin(.1*u+k)+4*cos(u*.3+5*k))
 }
 geo.computeVertexNormals();
 const terrain=geo.attributes.uv;for(let k=0;k<terrain.count;k++)terrain.setXY(k,terrain.getX(k)*42,terrain.getY(k)*2.6);
 let ridge=new T.Mesh(geo,new T.MeshLambertMaterial({map:cliffMat.map,color:0x6c7371,emissive:[0x393c42,0x454851,0x505762][j],fog:false,side:T.DoubleSide}));
 ridge.rotation.y=-PI/2;ridge.position.z=-800;scene.add(ridge)
}
}

const span=city?.735:1;
const position=(s,u=0,z=0)=>vec(x(s)+u*road(s)*span,y(s)+z,-s);
function ribbon(a,b,c,ya,yb,step=1){
 const pts=[],uv=[],idx=[];
 for(let s=-36,i=0;s<=distance+164;s+=step,i++){
  for(let [l,v] of [[a,ya],[b,yb]]){let u=typeof l==='number'?l:l(s);let p=position(s,u,typeof v==='number'?v:v(s));pts.push(...p.toArray());uv.push(l===a?0:1,s/12)}
  let j=i*2;if(i)idx.push(j-2,j-1,j,j,j-1,j+1)
 }
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();let m=new T.Mesh(geo,mat(c));scene.add(m);return m
}
ribbon(-5.6,5.6,roadmat,0,0);
if(!city){
ribbon(-8,-5.59,grit,.14,-.02);ribbon(5.59,9,grit,-.02,-.44);
ribbon(-16,-7,cliffMat,s=>3+2.9*sin(s*.058),-.4);
ribbon(-44,-15,cliffMat,s=>8+sin(s*.04)*7,s=>3+2.9*sin(s*.058));
ribbon(8,30,cliffMat,-.2,-31);ribbon(29,52,0x673d33,-29,-220);
}
// Continuous roadside terrain closes the gap between the road ribbons and the
// larger headlands. The terrain is visual-only and never changes race physics.
if(!city){
 const terrainMaterial=new T.MeshStandardMaterial({
  map:grit.map,normalMap:grit.normalMap,roughnessMap:grit.roughnessMap,
  color:zone===3?0x777b62:zone===2?0x8b7564:0x9a8975,
  normalScale:new T.Vector2(.34,.34),roughness:.98,metalness:0,side:T.DoubleSide
 });
 function roadsideTerrain(side){
  // Denser near-field terrain keeps rock silhouettes and road shoulders
  // from collapsing into broad triangles at the high/ultra render tiers.
  const terrainStep=graphicsProfile.key==='ultra'?3.5:graphicsProfile.key==='high'?4.5:7;
  const stations=Math.ceil((distance+220)/terrainStep);
  const cross=[5.72,5.95,6.15,6.5,6.9,7.4,8.2,9.2,10.4,11.8,13.8,16,18.5,21.5,24.5,28,32];
  const vertices=[],uv=[],indices=[];
  for(let i=0;i<=stations;i++){
   const s=-40+i*terrainStep;
   for(let j=0;j<cross.length;j++){
    const t=j/(cross.length-1),u=side*cross[j];
    const broad=sin(s*.017+side*1.7)*.58+sin(s*.0063+side)*1.05;
    const ridge=sin(s*.041+t*7.4+side)*(.12+t*.52)+cos(s*.093-t*5.2)*(.045+t*.17);
    const micro=sin(s*.17+t*11.7+side*3)*(.045+t*.095)+cos(s*.31-t*8.2+side)*(.018+t*.055);
    const berm=Math.sin(t*PI)*(.24+zone*.08);
    const height=-.42+broad*(.2+t*.72)+ridge+micro+berm;
    const p=position(s,u,height);
    vertices.push(p.x,p.y,p.z);uv.push(s/19,t*5.5);
    if(i&&j){
     const a=i*cross.length+j,b=a-cross.length;
     indices.push(b-1,b,a,a,b,a+1);
    }
   }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,terrainMaterial);mesh.receiveShadow=true;mesh.castShadow=false;scene.add(mesh);
 }
 roadsideTerrain(-1);roadsideTerrain(1);
}
for(let k of [-1,1]){ribbon(k*5.23-.062,k*5.23+.062,0xd1cbb8,.025,.025);ribbon(k*.101-.05,k*.101+.05,city?0xbda56d:0xd2aa59,.023,.023)}
const batches=new Map(),helper=new T.Object3D();
function put(g,c,p,w,h,d,rx=0,ry=0,rz=0){
 let m=mat(c),id=g.id+'-'+m.id;if(!batches.has(id))batches.set(id,{g,m,list:[]});
 helper.position.copy(p);helper.scale.set(w,h,d);helper.rotation.set(rx,ry,rz,'YXZ');helper.updateMatrix();batches.get(id).list.push(helper.matrix.clone())
}
const scenery=[];function bake(parent=scene){
 for(let {g,m,list} of batches.values()){
  if(list.length<48){let im=new T.InstancedMesh(g,m,list.length);list.forEach((a,i)=>im.setMatrixAt(i,a));parent.add(im);continue}
  const groups=new Map();
  for(let matrix of list){let n=floor(-matrix.elements[14]/88);if(!groups.has(n))groups.set(n,[]);groups.get(n).push(matrix)}
  for(let [chunk,items] of groups){let im=new T.InstancedMesh(g,m,items.length);items.forEach((a,i)=>im.setMatrixAt(i,a));im.userData.station=chunk*88+44;scenery.push(im);parent.add(im)}
 }
 batches.clear()
}
function bar(a,b,w,c,g=pipe){
 const d=b.clone().sub(a);let m=mat(c),id=g.id+'-'+m.id;if(!batches.has(id))batches.set(id,{g,m,list:[]});
 let mid=a.clone().lerp(b,.5);
 batches.get(id).list.push(new T.Matrix4().compose(mid,new T.Quaternion().setFromUnitVectors(vec(0,1,0),d.clone().normalize()),vec(w,d.length()+.04,w)))
}
const timber=0x68443b,metal=0xb2aba3,greens=[0x21473e,0x375936,0x617538,0x7a8237];
const plane=new T.PlaneGeometry();
if(!city){
for(let j=0;j<(graphicsProfile.key==='low'?22:41);j++){
 const s=j*54,u=145+sin(s)*62;
 put(rock,cliffMat,vec(u,-212,-s),46,60+sin(s*.02)*32,59,0,.8)
}
for(let j=0;j<(graphicsProfile.key==='low'?32:60);j++){
 const s=j*39;
 put(rock,grit,vec(-114,-18+y(s),-s),61,42+cos(s*.05)*14,69,.2,.7)
}
for(let s of [181,722,1396]){
 const base=position(s,19,-.9);
 put(rock,cliffMat,base.clone().add(vec(0,-41,0)),11.6,43,16);
 for(let j=0;j<5;j++)put(pipe,j%2?0xe64828:0xfff1d5,base.clone().add(vec(0,j*3.3+2,0)),3-j*.263,3.32,3-j*.263);
 put(pipe,ink,base.clone().add(vec(0,17,0)),2.61,.41,2.61);
 put(pipe,bright(0xffdd83),base.clone().add(vec(0,18,0)),1.3,1.8,1.3);
 put(leaf,0xb32719,base.clone().add(vec(0,19.86,0)),2.15,2,2.15)
}
for(let j=0;j<(graphicsProfile.key==='low'?16:29);j++){
 let a=110+sin(j*32)*27,b=-72*j;
 put(rock,0x414152,vec(a,-206,b),18,24,26);
 put(rock,0x716049,vec(a+12,-201,b+12),7,33,11)
}
}
const leafMat=[];
for(let n=0;n<3;n++){
 let map=tex(graphicsProfile.key==='ultra'?1024:graphicsProfile.key==='high'?768:512,graphicsProfile.key==='ultra'?1024:graphicsProfile.key==='high'?768:512,(c,w,h)=>{
  c.translate(256,494);c.scale(.642,.802);c.translate(-256,-494);
  function twig(x,y,a,d,depth){
   let X=x+cos(a)*d,Y=y+sin(a)*d;
   c.strokeStyle=depth>1?'#463322':'#5f502b';c.lineWidth=1.5+depth*depth*.28;
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+X)*.5+rng()*9,(y+Y)*.5-3,X,Y);c.stroke();
   if(depth<=1)for(let j=0;j<45;j++){
    let b=rng()*PI*2,r=rng()**.6*(depth?34:23);
    let px=X+r*cos(b),py=Y+r*.85*sin(b);
    const l=18+(512-py)*.039+(-sin(b)+.5)*4+rng()*18;
    c.fillStyle='hsl('+(39+n*9+rng()*14)+', '+(24+rng()*26)+'%, '+l+'%)';
    c.beginPath();c.ellipse(px,py,1+rng()*3.5,.7+rng()*1.4,b+.53,0,PI*2);c.fill()
   }
   if(depth)for(let j=-1;j<=1;j++)twig(X,Y,a+j*(.35+.58*rng())+rng()*.42-.21,d*(.58+rng()*.24),depth-1)
  }
  for(let j=-1;j<=1;j++)twig(256,495,-PI*.5+j*.63,98+rng()*32,4)
 });
 map.anisotropy=graphicsProfile.anisotropy;
 leafMat.push(new T.MeshLambertMaterial({map,alphaTest:.36,side:T.DoubleSide,color:0xb4ad76,emissive:0x131207}))
}
const field=tex(512,256,c=>{
 for(let i=0;i<630;i++){
  let v=rng(),x=34+rng()*434,d=(.13+rng()*.85)*207,Y=256-d,t=rng()*94-32;
  c.lineWidth=rng()*2.4+.72;
  let m=c.createLinearGradient(0,256,0,Y);
  m.addColorStop(0,'#3a2a18');m.addColorStop(.55,'hsl('+(32+22*v)+',42%,'+(29+25*rng())+'%)');m.addColorStop(1,'hsl(43,62%,'+(53+rng()*30)+'%)');
  c.strokeStyle=m;c.beginPath();c.moveTo(x,256);c.quadraticCurveTo(x+t*.15,Y+d*.33,x+t,Y);c.stroke();
  if(i%3===0){c.fillStyle='#fbd687';c.beginPath();c.ellipse(x+t,Y,1.55,6+rng()*6,t*.01,0,PI*2);c.fill()}
 }
});
const grassMat=new T.MeshLambertMaterial({map:field,side:T.DoubleSide,alphaTest:.4,emissive:0x372309});
const bark=new T.MeshLambertMaterial({color:0x674637,map:tex(128,256,(c,w,h)=>{
 c.fillStyle='#b39986';c.fillRect(0,0,w,h);
 for(let i=0;i<1000;i++){let a=sin(i*935)*62+64,y=128+sin(i*11.23)*125;c.fillStyle=i%3?'#180b0866':'#f7deb287';c.fillRect(a,y,.7+(i%4),7+i%47)}
})});
function oak(s,u,h){
 let p=position(s,u,-.61);
 let sway=rng()*1.4-.7,b=p.clone().add(vec(sway,h*.32,.32));
 let m=p.clone().lerp(b,.48);m.x+=.2*sin(s);bar(p,m,h*.029,bark);bar(m,b,h*.023,bark);
 put(rock,bark,m,h*.028,h*.044,h*.028);put(rock,bark,b,h*.026,h*.037,h*.026);
 let count=4+floor(rng()*3);
 for(let j=0;j<count;j++){
  let a=j*2.4,r=h*(.12+rng()*.26),t=b.clone().add(vec(r*cos(a)*.69,h*(.13+rng()*.16),r*sin(a)*.69));
  bar(b,t,.096,bark);
  for(let i=0;i<2;i++){
   let ang=a+i*.68;
   let q=t.clone().add(vec(cos(ang)*r*.65,h*(.13+rng()*.16),sin(ang)*r*.66));
   bar(t,q,.059,bark);
   let size=h*(.46+.31*rng());
   for(let n=0;n<3;n++)put(plane,leafMat[(i+j+n)%3],q.clone().add(vec((n-1)*size*.13,size*(.24+n*.075),(n-1)*size*.08)),size*(.72+n*.13),size*(.74+n*.08),1,rng()*.81-.5,ang+n*1.31,1.45*(rng()-.5))
  }
 }
}
const pineMaterials=[0x172f28,0x244234,0x34543b,0x49613e].map(color=>new T.MeshStandardMaterial({color,roughness:.96,metalness:0}));
function pine(s,u,h){
 const base=position(s,u,-.58),trunk=.105+h*.005;
 put(pipe,bark,base.clone().add(vec(0,h*.49,0)),trunk,h*.98,trunk);
 for(let j=0;j<(graphicsProfile.key==='low'?5:7);j++){
  const y=h*(.36+j*.105),radius=h*(.19-j*.013);
  put(leaf,pineMaterials[(j+floor(rng()*2))%pineMaterials.length],
   base.clone().add(vec(0,y,0)),radius,h*.27,radius,0,rng()*PI*2,0);
 }
}
function verge(s){
 for(let k of [-1,1]){
  for(let i=0;i<10;i++){
   let z=s+rng()*4,u=k*(5.94+rng()*1.85),size=.41+rng()**2*1.08;
   put(plane,grassMat,position(z,u,size*.34-(k>0?.13:.032)),1.17+rng()*1.85,size,1,.02,rng()*2.4-1.2,rng()*.13-.065)
  }
  if(rng()<.62){
   let p=position(s,k*(6.58+rng()),.46);
   for(let t=0;t<4;t++)put(plane,leafMat[t%3],p,1.62,1.44,1,-.21,t*1.13,.17)
  }
  for(let j=0;j<7;j++){
   let a=rng()**2*.132+.024;
   put(rock,grit,position(s+rng()*4,k*(5.42+rng()*.61),.038),a,a*.52,a*.76,0,j)
  }
 }
}
function wires(){
 for(let s=8;s<distance+90;s+=38){
  let base=position(s,-6.25,-.4);bar(base,base.clone().add(vec(0,9.35,0)),.118,bark);
  for(let k of [7.83,8.57])put(box,timber,base.clone().add(vec(0,k,0)),2.56,.116,.156);
  for(let k of [-1,0,1]){
   const pole=(a,t)=>position(a,-6.25,8.38-.49*abs(k)-.78*sin(PI*t)).add(vec(k*1.03,0,0));
   let start=pole(s,0);put(pipe,ink,start,.084,.36,.084);
   let end=pole(s+38,0);
   for(let j=0;j<8;j++){
    let at=t=>start.clone().lerp(end,t).add(vec(0,-.93*sin(PI*t),0));
    bar(at(j/8),at((j+1)/8),.017,ink)
   }
  }
 }
}
if(!city)wires();
// Layered understory: low shrubs, saplings and ground cover add depth between
// the larger trees without touching the collision or hazard systems.
if(zone===1||zone===3){
 const shrubMat=[0x334b32,0x4e6038,0x697342,0x8a8050].map(c=>new T.MeshLambertMaterial({color:c,roughness:1}));
 const shrubStep=zone===3?(graphicsProfile.key==='low'?4.6:graphicsProfile.key==='medium'?2.35:1.65):(graphicsProfile.key==='low'?5:graphicsProfile.key==='medium'?3.25:2.35);
 for(let s=-24;s<distance+120;s+=shrubStep){
  for(const side of [-1,1]){
   const count=zone===3?(graphicsProfile.key==='low'?4:6):(graphicsProfile.key==='low'?3:5);
   for(let n=0;n<count;n++){
    const u=side*(7.2+rng()*(zone===3?9.5:7.2));
    const z=.15+rng()*.18,h=(zone===3?1.05:0.72)+rng()*(zone===3?1.15:.72);
    const p=position(s+rng()*2.1,u,z);
    put(leaf,shrubMat[floor(rng()*shrubMat.length)],p,h*.56,h,h*.56,rng()*.18,rng()*PI*2,rng()*.18);
    if(rng()<.62)put(leaf,shrubMat[floor(rng()*shrubMat.length)],p.clone().add(vec((rng()-.5)*.8,h*.25,(rng()-.5)*.8)),h*.34,h*.7,h*.34,rng()*.2,rng()*PI*2,rng()*.2);
   }
   for(let n=0;n<(graphicsProfile.key==='low'?5:9);n++){
    const u=side*(6.05+rng()*2.3),p=position(s+rng()*shrubStep,u,.11);
    const h=.28+rng()*.42;
    put(leaf,shrubMat[n%shrubMat.length],p,h*.34,h,h*.34,.1,rng()*PI*2,.1);
   }
  }
 }
}
const chevrons=[-1,1].map(k=>new T.MeshBasicMaterial({map:tex(128,128,c=>{
 c.fillStyle='#ffb41a';c.fillRect(0,0,128,128);c.translate(64,64);c.scale(k,1);c.beginPath();c.moveTo(-48,-57);c.lineTo(-7,-57);c.lineTo(50,0);c.lineTo(-7,57);c.lineTo(-48,57);c.lineTo(8,0);c.fillStyle='#16151e';c.fill()
})}));
if(!city){
for(let s=-25;s<distance+118;s+=(graphicsProfile.key==='low'?6.5:4)){
 let a=position(s,5.88,.73),b=position(s+4,5.88,.73);
 bar(a,b,.16,metal,box);bar(a.clone().add(vec(0,-.23,0)),b.clone().add(vec(0,-.23,0)),.105,metal,box);
 put(box,timber,position(s,5.88,.34),.17,1.16,.16);
 put(box,white,position(s,5.88,.83),.18,.19,.16);
 if(abs(turn(s))>.015&&s%12===7){
  let k=turn(s)>0?1:-1;
  put(box,timber,position(s,-k*6.24,.74),.104,1.6,.1);
  put(box,chevrons[(k+1)/2],position(s,-k*6.24,1.68),1.02,1.02,.09,0,-atan(slope(s)))
 }
 if(zone!==2&&zone!==3&&rng()<.57)oak(s,-6.93-rng(),5.7+rng()*5.3);
 if(zone!==2&&zone!==3&&(rng()<.32||s===7||s===23))oak(s,7.28,5.5+rng()*4.6);
 verge(s);
 let r=.33+rng()**2*3.54;
 rng();put(rock,cliffMat,position(s,-8.5-r*.42,r*.46),r,r*1.38,r*1.4,rng()*.48,rng());
}
 if(zone===2||zone===3)for(let s=-25;s<distance+106;s+=(graphicsProfile.key==='low'?8.2:4.6))for(let z of [-1,1]){
 if(zone===3){pine(s,z*(7.6+rng()*2),23+rng()*13);if(rng()<.84)pine(s,z*(13+rng()*6),28+rng()*14)}
 else put(rock,cliffMat,position(s,z*(11+rng()*2),1),4.4,7+rng()*12,5,rng()*.4,rng())
 }
}
const photo=file=>{const map=new T.TextureLoader().load('assets/'+file+'.png');map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=graphicsProfile.anisotropy;return map};
const faces=photo('walkers'),portrait=photo('bhairav'),facades=photo('market'),signs=new T.CanvasTexture(shops());signs.flipY=false;signs.colorSpace=T.SRGBColorSpace;
const streetMat=new T.MeshLambertMaterial({side:T.DoubleSide});
streetMat.onBeforeCompile=sh=>{
 for(let [id,value] of Object.entries({faces,portrait,facades,signs}))sh.uniforms[id]={value};
 sh.vertexShader='attribute vec4 paint; varying vec4 dye;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ndye=paint;');
 sh.fragmentShader='uniform sampler2D faces,portrait,facades,signs;varying vec4 dye;\n'+sh.fragmentShader.replace('#include <color_fragment>',`
 vec3 col=dye.rgb;
 float m=floor(dye.w+.5);
 vec2 uv=dye.xy;
 if(m==10.){
   vec2 a=(uv*.982+.009)*vec2(1.,dye.z>=4.?.46:1.);
   a=(a+vec2(mod(dye.z,2.),mod(floor(dye.z*.5),2.)))*.5;
   col=texture2D(facades,a).rgb*.84;
 }else if(m==5.) col=texture2D(signs,vec2(gl_FrontFacing?uv.x:1.-uv.x,(uv.y*.95+.025+dye.z)/8.)).rgb;
 else if(m==13.)col=dye.z>.5?vec3(.025,.018,.012):texture2D(faces,uv).rgb;
 else if(m==11.)col=texture2D(portrait,uv).rgb*1.32;
 else if(m==3.||m==14.)col*=2.7;
 diffuseColor.rgb=col;
 `)
};
function surface(m,parent=scene,dynamic=false){
 const geo=new T.BufferGeometry();
 let arr=new T.InterleavedBuffer(dynamic?new Float32Array(40000*12):new Float32Array(m.v),12);
 const index=new T.BufferAttribute(dynamic?new Uint32Array(230000):new Uint32Array(m.i),1);
 geo.setIndex(index);
 for(const [key,offset,size]of [['position',0,3],['normal',3,3],['paint',6,4]])geo.setAttribute(key,new T.InterleavedBufferAttribute(arr,size,offset));
 const obj=new T.Mesh(geo,streetMat);parent.add(obj);obj.castShadow=obj.receiveShadow=true;
 obj.rotation.x=-Math.PI/2;
 if(dynamic){
   obj.frustumCulled=false;arr.setUsage(T.DynamicDrawUsage);index.setUsage(T.DynamicDrawUsage);
   return ({v,i})=>{
    arr.array.set(v);index.array.set(i);geo.setDrawRange(0,i.length);
    arr.clearUpdateRanges();index.clearUpdateRanges();arr.addUpdateRange(0,v.length);index.addUpdateRange(0,i.length);
    arr.needsUpdate=index.needsUpdate=true
   }
 }
 return obj
}
const coord=(s,u,z)=>[x(s)+u*road(s)*span,s,y(s)+z];
const folk=crowd(coord,5.59),upload=surface(null,scene,true);
if(city)streets((s,u,z)=>coord(s,u*1.475,z),(m,station)=>{
 const panel=surface(m);panel.userData.station=station;scenery.push(panel)
});
const checks=tex(256,256,(ctx,w,h)=>{
 ctx.fillStyle='#17414a';ctx.fillRect(0,0,w,h);
 for(const t of [0,1]){
  ctx.rotate(t*PI/2);if(t)ctx.translate(0,-w);
  for(let i=0;i<w;i+=32){ctx.fillStyle='#020b1749';ctx.fillRect(i,0,17,h);ctx.fillStyle='#768c91';ctx.fillRect(i,0,1.4,h)}
  ctx.fillStyle='#c09852';ctx.fillRect(6,0,3,h)
 }
});
checks.wrapS=checks.wrapT=T.RepeatWrapping;checks.anisotropy=4;
const plaid=new T.MeshStandardMaterial({map:checks,side:T.DoubleSide,roughness:.91,metalness:0});
function kaka(parent){
 const head=surface(makeHead(),parent);
 head.rotation.order='YXZ';head.rotation.y=PI;head.scale.setScalar(.92);head.position.y=.019
}
const drops=new Float32Array(3*850);
const precipitation=new T.BufferGeometry();
precipitation.setAttribute('position',new T.BufferAttribute(drops,3));
const shower=new T.Points(precipitation,new T.PointsMaterial({size:.044,color:0xddeeff,opacity:.7,transparent:true,depthWrite:false}));
shower.frustumCulled=false;scene.add(shower);
let air={};
function atmosphere(t,p){
 t+=[0,0,11,22][zone];
 let rain=cap(Math.min((t%33-7)/4,(22-t%33)/4),0,1),snow=cap(Math.min((t%33-18)/4,(33-t%33)/4),0,1),cover=rain+snow;
 air={time:t,rain,snow,zone};
 shower.visible=cover>.01;shower.material.size=.034+snow*.054;shower.material.opacity=cover*.83;
 sun.intensity=(city?4.56:3.5)-2.9*cover;sky.material.color.setScalar(1-.58*cover);skyFill.intensity=1.45-.35*rain;
 scene.fog.color.set(city?0xbac4d3:0xf5d5b0).lerp(new T.Color(0x8d9aab),rain).lerp(new T.Color(0xe1e8f3),snow);
 scene.fog.density=(city?.0069:.0037)+snow*.013+rain*.007;roadmat.roughness=city?.88:.82;roadmat.roughness=Math.max(.42,roadmat.roughness-rain*.28);roadmat.metalness=.015;
 if(shower.visible){
 for(let i=0;i<850;i++){
 const z=36*((i*.754877666)%1)-6;
 drops[3*i]=x(p.s+z)+7*sin(i*3.42)+.45*sin(t+i);
 drops[3*i+1]=y(p.s+z)+9*((200+i*.213-t*(snow>.5?.22:1.46))%1);
 drops[3*i+2]=-p.s-z;
 }
 precipitation.attributes.position.needsUpdate=true
 }
}
const stripe=new T.MeshLambertMaterial({map:tex(384,96,(c,w,h)=>{
 c.fillStyle='#ef3818';c.fillRect(0,0,w,h);c.fillStyle='#fff4ce';c.transform(1,0,-.58,1,0,0);
 for(let i=0;i<8;i++)c.fillRect(65*i,0,30,96)
})});
const checkers=new T.MeshBasicMaterial({map:tex(512,64,c=>{for(let i=0;i<32;i++)for(let j=0;j<4;j++){
 c.fillStyle=(i+j)%2?'#fbecd2':'#1a1523';c.fillRect(i*16,j*16,16,16)
}})});
for(let k of [-1,1])put(box,red,position(distance,5.49*k,2.6),.32,5.35,.32);
put(box,checkers,position(distance,0,4.75),11.8,1.07,.28,0,-atan(slope(distance)));
ribbonFinish();
function ribbonFinish(){
 let o=cube(scene,checkers,0,0,0,11.1,.023,1.4);o.position.copy(position(distance,0,.06));o.rotation.order='YXZ';o.rotation.y=-atan(slope(distance));o.rotation.x=-.105
}
bake();
// Add a dense, fully 3D forest layer on top of the original course scenery.
// It is visual-only and leaves all race rules and collision geometry unchanged.
addPhotorealWorld({T,scene,position,zone,quality:graphicsProfile});
const easyHide=group();
for(let reduced of [true,false]){
for(let h of Coast.hazards){
 if(Coast.enabled(h,0)!==reduced)continue;
 if(h.type==='car')continue;
 if(h.type==='gate'){
  for(let k of [-1,1]){
   put(box,ink,position(h.s,h.u+k*1.03,.52),.118,1.06,.148);
   put(box,ink,position(h.s,h.u+k*1.03,.09),.42,.18,.84);
   put(ball,honey,position(h.s,h.u+k*1.03,1.1),.13,.15,.13)
  }
  for(let z of [.35,.85])put(box,stripe,position(h.s,h.u,z),2.73,.34,.12,0,-atan(slope(h.s)))
 }else if(h.type==='oil'){
  for(let i=0;i<10;i++)put(plane,i%3?0x34223b:0x224064,position(h.s+rng()-.5,h.u+rng()-.5,.055+i*.002),1.4,2.8,1,-PI/2+.103,rng()*.15);
  for(let k of [-1,1])put(leaf,red,position(h.s,h.u+k*1.27,.32),.21,.7,.23)
 }else{
  put(rock,cliffMat,position(h.s,h.u,.49),1.02,.89,1,.31,.68);
  for(let k of [-1,1])put(rock,grit,position(h.s+.4,h.u+k*.85,.18),.44,.4,.42)
 }
}
bake(reduced?scene:easyHide)}
const cars=Coast.hazards.filter(h=>h.type==='car').map((h,i)=>{
 let o=group(),c=i%2?0xb64334:0xf3b455;
 cube(o,c,0,.55,0,1.94,.68,4.04);cube(o,ink,0,1.074,-.26,1.73,.63,2.47);cube(o,c,0,1.41,-.26,1.81,.13,2.57);
 cube(o,ink,0,.51,2.032,1.66,.29,.04);
 cube(o,metal,0,.275,2.058,1.98,.135,.11);
 for(let s of [-1,1]){
  for(let k of [-1,1]){
   obj(o,pipe,ink,.96*s,.312,k*1.36,.345,.19,.345).rotation.z=PI/2;
   obj(o,pipe,metal,1.066*s,.312,k*1.36,.181,.028,.181).rotation.z=PI/2
  }
  cube(o,c,s*.865,1.14,0,.05,.54,.105);
  cube(o,bright(0xfff6ce),s*.68,.574,2.055,.36,.18,.045);
  cube(o,c,s*.876,1.12,.94,.072,.59,.096)
 }
 return {h,o}
});
function fabric(color,pattern=false){
 const t=tex(512,512,(c,w,h)=>{
  c.fillStyle='#'+color.toString(16).padStart(6,'0');c.fillRect(0,0,w,h);
  if(pattern){
   c.fillStyle='#182837';c.fillRect(0,81,512,12);
   c.fillStyle='#fff5dc';c.fillRect(0,97,512,6);
   c.textAlign='center';c.fillStyle='#172535';c.font='italic 900 39px Arial';c.fillText('RIDGE',256,178);
   c.fillStyle='#fff7d8';c.font='italic 900 111px Arial';c.fillText(pattern,256,288);
   c.fillStyle='#1c2c38';c.fillRect(174,305,164,8);c.fillStyle='#111920';c.font='bold 22px Arial';c.fillText('FALL',256,347)
  }
  for(let i=0;i<31000;i++){let x=rng()*512,y=rng()*512;c.fillStyle=i%2?'#ffffff14':'#00000015';c.fillRect(x,y,2,1)}
  for(let i=0;i<16;i++){
   let y=rng()*500;let a=c.createLinearGradient(0,y,0,y+17);
   a.addColorStop(0,'#05081000');a.addColorStop(.42,'#130f1817');a.addColorStop(.68,'#fffce414');a.addColorStop(1,'#39282000');
   c.fillStyle=a;c.fillRect(0,y,512,17)
  }
 });
 const m=new T.MeshStandardMaterial({map:t,roughness:.76,metalness:.015,side:T.DoubleSide});
 m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
  float wrap=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
  float rim=max(.0,dot(normal,vec3(.46,.88,.05)));
  outgoingLight+=vec3(1.,.64,.34)*wrap*(.05+rim*.82);
  #include <opaque_fragment>`)};
 return m
}
function tailor(o,material,rows,crinkle=0){
 let vertex=[],texcoord=[],index=[],n=28;
 for(let i=0;i<rows.length;i++){
  let [h,w,d,z=0]=rows[i];
  for(let j=0;j<=n;j++){
   let a=(j/n-.5)*2*PI,fold=crinkle*(.5*sin(3*a+17*h)+.66*sin(6*a-4*h)+.44*sin(11*a+39*h));
   vertex.push(sin(a)*(w+fold),h,cos(a)*(d+fold)+z);
   texcoord.push(j/n,(h-rows[0][0])/(rows[rows.length-1][0]-rows[0][0]));
   if(i&&j){let t=i*(n+1)+j;index.push(t-n-2,t-n-1,t,t-n-2,t,t-1)}
  }
 }
 let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertex,3));g.setAttribute('uv',new T.Float32BufferAttribute(texcoord,2));g.setIndex(index);g.computeVertexNormals();
 return obj(o,g,material,0,0,0,1,1,1)
}
const denim=fabric(0x334156),skin=new T.MeshStandardMaterial({color:0xa46642,roughness:.82,metalness:0});
function segment(parent,c,r1,r2){
 const o=tailor(parent,c,[[-.54,.01,.01],[-.49,r2,r2],[-.36,r2*.91,r2*.97],[-.12,r2*.89+r1*.19,r2+.012],[.15,r1*1.035,r1*1.08],[.4,r1,r1],[.51,r1*.92,r1*.91],[.56,.01,.01]],c===skin?0:.003);
 return (a,b)=>{o.position.lerpVectors(a,b,.5);o.scale.y=a.distanceTo(b);o.quaternion.setFromUnitVectors(vec(0,1,0),a.clone().sub(b).normalize())}
}
// The wrapped fabric follows both legs. Convex rings span the knees during a turn.
function wovenWrap(root){
 const K=44,J=14,verts=new Float32Array((K+1)*(J+1)*3),uv=[],idx=[];
 for(let j=0;j<=J;j++)for(let k=0;k<=K;k++){
   uv.push(k/K*2.15,1-j/J);
   const q=j*(K+1)+k,a=q-K-1;
   if(j&&k)idx.push(a-1,a,q,q,q-1,a-1)
 }
 const geo=new T.BufferGeometry(),attribute=new T.BufferAttribute(verts,3);
 geo.setAttribute('position',attribute);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
 const cloth=new T.Mesh(geo,plaid);root.add(cloth);cloth.frustumCulled=false;
 return (hip,limbs,pose,t)=>{
  for(let j=0;j<=J;j++){
   let v=j/J,step=cap((v-.08)*1.43,0,1),hem=cap((v-.78)/.22,0,1);
   const points=limbs.map(l=>{
    const a=hip.clone().add(vec(l.k*.079,.041,l.k*.026));
    a.lerp(l.knee.position,step);
    return a.lerp(l.shoe.position,.33*hem)
   });
   const [a,b]=points,c=a.clone().lerp(b,.5),r=b.clone().sub(a);
   r.y*=.72;
   const width=max(.056,r.length()*.5);r.normalize();
   let f=vec(-r.z,0,r.x).normalize();
   const up=vec().crossVectors(f,r).normalize();
   const radius=.139+.013*sin(v*PI)+.012*t*sin(v*PI)-.018*(1-step)**3;
   for(let k=0;k<=K;k++){
    const ang=2*PI*k/K,dx=cos(ang),dz=sin(ang);
    const puff=.008*sin(ang*13+v*2.4)+.009*v*sin(ang*7+pose.s*.35)+.005*cos(ang*16-v*5);
    const u=width*Math.tanh(dx*3.9)+dx*(radius+puff);
    const z=dz*(radius+.049-.016*v+puff)+.025*(1-step);
    const lift=.033*(1-step)**2+v**3*(.013*sin(5*ang+pose.s*.14)+.012*cos(ang*7))-.036*hem;
    const offset=(j*(K+1)+k)*3;
    verts[offset]=c.x+u*r.x+z*f.x+up.x*lift;
    verts[offset+1]=c.y+u*r.y+up.y*lift;
    verts[offset+2]=c.z+u*r.z+z*f.z+up.z*lift
   }
  }
  attribute.needsUpdate=true;geo.computeVertexNormals()
 }
}
function rider(i){
 const root=group(),deck=group(root),coat=city&&!i?fabric(0xeee4d3):fabric(i?0xdc4926:0x258b8b,i?'02':'01'),sleeveMat=city&&!i?coat:fabric(i?0xe24720:0x247e80),trim=i?0xffae3c:0x53ffe1;
 const wheel=new T.MeshStandardMaterial({color:i?0xef5533:city?0xbade39:0xf58a1a,roughness:.34,metalness:.48});
 cube(deck,0xb47543,0,.116,0,.258,.037,1.05);cube(deck,0x232324,0,.143,0,.254,.022,1.054);
 for(let k of [-1,1]){
  let end=sphere(deck,ink,0,.139,.509*k,.137,.025,.095);end.rotation.x=-k*.12;
  cube(deck,metal,0,.083,k*.39,.34,.048,.066);
  for(let s of [-1,1]){
   obj(deck,pipe,wheel,s*.136,.056,k*.39,.057,.069,.057).rotation.z=PI/2;
   obj(deck,pipe,0x493631,s*.173,.056,k*.39,.028,.012,.028).rotation.z=PI/2
  }
 }
 let chest=group(root);
 tailor(chest,coat,[[-.053,.156,.098],[-.022,.16,.108],[.016,.169,.114],[.052,.172,.125],[.08,.182,.14],[.132,.163,.123],[.183,.17,.137],[.23,.179,.138],[.29,.199,.139],[.35,.213,.132],[.396,.238,.126],[.433,.192,.12],[.46,.132,.104],[.49,.085,.073]],.008);
 const hips=group(root);
 if(!city||i)tailor(hips,denim,[[-.153,.116,.092],[-.105,.182,.125],[-.066,.188,.143],[.025,.178,.132],[.089,.15,.103]],.004);
 for(let j of [-1,1]){
  if(city&&!i)continue;let patch=cube(hips,denim,j*.087,-.054,.122,.091,.085,.016);patch.rotation.y=j*.45;patch.rotation.z=-j*.08;
  cube(hips,0x846949,j*.074,-.019,.149,.052,.003,.006).rotation.y=j*.45
 }
 obj(chest,pipe,skin,0,.497,0,.076,.12,.075);
 obj(chest,pipe,ink,0,.477,0,.114,.021,.095);
 const head=group(chest,0,.564,-.023);
 const uncle=city&&!i;
 const wrap=uncle?wovenWrap(root):null;
 if(uncle)kaka(head);else{
 const enamel=new T.MeshStandardMaterial({color:i?0xfaf2d6:0x1c3446,roughness:.22,metalness:.28});
 // Wrap the rival's face in a full-shell racing helmet and smoked visor.
 sphere(head,enamel,0,.006,-.018,.119,.124,.125);
 const visor=new T.MeshStandardMaterial({color:0x132838,roughness:.13,metalness:.52,emissive:0x07141d});
 sphere(head,visor,0,.025,-.085,.128,.06,.097);
 sphere(head,ink,0,-.068,-.106,.107,.048,.074);
 for(let j=-2;j<=2;j++)sphere(head,0x060b10,.023*j,-.066,-.178+.002*j*j,.006,.016,.005);
 sphere(head,trim,0,-.099,-.058,.091,.012,.098);
 sphere(head,ink,0,.032,.03,.117,.088,.101);
 sphere(head,enamel,0,.097,0,.137,.147,.146);
 sphere(head,trim,0,.077,.007,.139,.014,.148);
 for(let t of [-1,1]){
  sphere(head,0x131724,t*.123,.04,-.023,.023,.051,.047);
  for(let j=0;j<3;j++)sphere(head,ink,t*.062,.118+j*.031,.127-j*.016,.014,.008,.009)
 }
}
 const limbs=[-1,1].map(k=>{
  const shoe=group(deck,0,.212,k*.326);shoe.rotation.y=k*.29;
  sphere(shoe,white,0,-.026,0,.151,.03,.065);sphere(shoe,ink,0,.013,0,.151,.057,.061);
  for(let j=0;j<4;j++)cube(shoe,white,-.068+j*.018,.061,.0,.008,.006,.064);
  const glove=group(root);sphere(glove,ink,0,0,0,.058,.068,.07);
  for(let j=0;j<4;j++)sphere(glove,0x24232b,k*.034,-.052,.024*j-.033,.026,.048,.014);
  glove.scale.setScalar(.79);sphere(glove,0xcdcab9,k*.01,-.006,.059,.043,.04,.018);
  return {k,shoe,glove,thigh:segment(root,uncle?plaid:denim,.103,.081),calf:segment(root,uncle?skin:denim,.076,.049),arm:segment(root,sleeveMat,.084,.075),upper:segment(root,skin,.059,.049),sleeve:segment(root,skin,.049,.032),knee:sphere(root,uncle?plaid:denim,0,0,0,.082,.087,.082),elbow:sphere(root,skin,0,0,0,.049,.049,.049)}
 });
 const shadow=tex(64,64,ctx=>{
    const falloff=ctx.createRadialGradient(32,32,1,32,32,31);
    falloff.addColorStop(0,'#080716e6');falloff.addColorStop(.5,'#100e18a2');falloff.addColorStop(1,'#100e1800');
    ctx.fillStyle=falloff;ctx.fillRect(0,0,64,64)
  });
  const contact=obj(root,new T.PlaneGeometry(),new T.MeshBasicMaterial({map:shadow,transparent:true,depthWrite:false}),0,.012,0,.88,1.81,1);
 contact.rotation.order='YXZ';contact.rotation.x=-PI/2;
 let shield=obj(root,new T.SphereGeometry(1,21,16),new T.MeshBasicMaterial({color:trim,opacity:.16,transparent:true,depthWrite:false}),0,.79,0,.94,1.05,.94);
 let ring=obj(root,new T.TorusGeometry(.89,.026,7,48),bright(trim),0,.29,0,1,1,1);ring.rotation.x=PI/2;
 return p=>{
  // Let the rider follow the road's bank with the deck under the supporting foot.
  const bend=p.duckWeight||0,hand=p.slide*(1-bend),stride=sin(p.s*.34+i*2);
  const bank=cap(turn(p.s+7)*p.v*.82,-.40,.40);
  const lean=cap(p.steer*.23+p.du*.023+bank*.56+.036*stride,-.53,.53);
  const side=lean<0?-1:1,cruise=playing?(.70+.17*cap((p.v-13)/12,0,1))*(1-.95*cap(abs(lean)*1.9+hand,0,1)):0;
  const t=max(p.tuck,cruise)*(1-bend)+1.07*bend;
  const hip=vec(lean*.53+side*hand*.22,.952-.065*bend-.197*t-.363*hand+.012*stride,.06+.025*t);
  root.position.copy(position(p.s,p.u,.021));root.rotation.order='YXZ';root.rotation.set(city?-.015:-.095,-atan(slope(p.s)),0);
  deck.rotation.y=-p.du*.032+side*hand*.82;deck.rotation.z=-lean*.14;contact.rotation.y=deck.rotation.y;
  hips.position.copy(hip);hips.rotation.set(-.12-t*.17-hand*.21,.21,lean*-.09);chest.position.copy(hip);chest.rotation.order='ZXY';chest.rotation.set(-.18-.85*t-.74*hand,.37,-lean*.57-side*hand*.4);
  head.rotation.x=.16+t*.54+hand*.21;head.rotation.y=-.18-lean*.54;
  if(wrap){head.rotation.y=-.30-lean*.36;head.rotation.x=.24+t*.83+hand*.51}
  for(let l of limbs){
   let k=l.k,foot=vec(0,.223,k*.291).applyQuaternion(deck.quaternion);
   let q=hip.clone().add(vec(k*.086,-.075,k*.039));
   let strike=p.leg===k?sin(PI*cap(p.kick/.42,0,1)):0;
   foot.lerp(vec(k*.99,.83,.02),strike);
   l.shoe.position.copy(deck.worldToLocal(root.localToWorld(foot.clone())));l.shoe.position.y-=.028;
   l.shoe.rotation.z=k*.72*strike;
   let knee=foot.clone().lerp(q,.5).add(uncle?vec(k*.051+.03,-.025,-.10-.104*t-.07*hand):vec(k*.089+.101,-.025,-.18-.175*t-.11*hand));if(uncle)l.knee.visible=false;
   knee.lerp(q.clone().lerp(foot,.51),strike);l.thigh(q,knee);l.knee.position.copy(knee);l.calf(knee,foot);
   let shoulder=vec(k*.186,.388,0).applyQuaternion(chest.quaternion).add(hip);
   const down=k===side?hand:0;
   const sway=sin(p.s*.27+k*2.7)*.026,balance=cap(abs(lean)*1.8+hand*.38,0,1)*(1-t*.72);
   const clasp=cap((t-.13)/.67,0,1);
   const elbow=shoulder.clone().add(vec(k*(.138+.132*balance),-.205+.12*balance-.085*k*lean,.133+sway));
   elbow.lerp(hip.clone().add(vec(k*.275,.224,-.08)),clasp);
   const palm=elbow.clone().add(vec(k*(.061+.152*balance),-.26+.128*balance-.16*k*lean,.014+sway*1.6));
   palm.lerp(hip.clone().add(vec(k*.049,.114+k*.022,.225)),clasp);
   palm.lerp(vec(side*.958,.069,-.17),down);
   elbow.lerp(shoulder.clone().lerp(palm,.51).add(vec(k*.075,.017,-.046)),down);
   const cuff=shoulder.clone().lerp(elbow,.54);
   l.glove.rotation.x=-.39-.85*clasp-.48*hand;l.glove.rotation.z=k*(.23+clasp*.52);
   l.elbow.position.copy(elbow);l.arm(shoulder,cuff);l.upper(cuff,elbow);l.sleeve(elbow,palm);l.glove.position.copy(palm)
  }
  if(wrap)wrap(hip,limbs,p,t);
  ring.visible=shield.visible=p.guard>0;ring.position.y=.36+.32*sin(p.guard*10)
 }
}
const riders=[rider(0),rider(1)],cam=new T.PerspectiveCamera(60,1,.071,4200);
scene.traverse(m=>{
 if(m.isMesh&&m!==sky&&m!==ocean&&!m.material.transparent){
  m.castShadow=m.material===streetMat||m.isInstancedMesh||m.parent!==scene;
  m.receiveShadow=true;
 }
});
const grade=new T.Scene(),screenCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
const film=new T.WebGLRenderTarget(16,16,{depthBuffer:true,samples:graphicsProfile.key==='low'?0:renderer.capabilities?.isWebGL2?2:0});
const uniforms={texel:{value:film.texture},strength:{value:0},light:{value:new T.Vector2()},dimensions:{value:new T.Vector2()}};
const canBlur=graphicsProfile.key!=='low'&&!matchMedia('(prefers-reduced-motion:reduce)').matches;
const finalPass=new T.ShaderMaterial({
 uniforms,depthTest:false,depthWrite:false,
 vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
 fragmentShader:`uniform sampler2D texel;uniform float strength;uniform vec2 light;uniform vec2 dimensions;
 varying vec2 st;
 void main(){
 vec2 v=st-vec2(.50,.55);vec2 cone=(light-st);
 vec2 smear=v*strength*smoothstep(.15,.62,length(v*vec2(1.,.55)));
 vec3 c=texture2D(texel,st).rgb;
 if(strength>.0001&&dot(smear,smear)>.0000001){
   c*=.35;
   for(int i=1;i<=5;i++)c+=.13*texture2D(texel,st-smear*float(i)*.20).rgb;
 }
 vec3 halo=vec3(0.);
 for(int j=1;j<=9;j++){
   vec3 tap=texture2D(texel,st+cone*(.035*float(j))).rgb;
   halo+=max(tap-.59,0.)*.064;
 }
 float glow=exp(-length(cone*vec2(dimensions.x/dimensions.y,1.))*3.65);
 c+=glow*(halo*vec3(1.,.86,.62)+vec3(.048,.051,.052));
 c*=1.05;
 c=c*(1.08-.47*dot(v,v));
 c=mix(vec3(dot(c,vec3(.24,.63,.13))),c,.86);
 c=pow(max(c,vec3(.0)),vec3(1.04,1.054,1.084));
 c=c*(1.0+.07*c)/(.96+.15*c);
 // Keep the WebGL fallback visually aligned with the WebGPU film finish.
 float vignette=1.0-.105*smoothstep(.22,.86,length(v*vec2(dimensions.x/dimensions.y,1.)));
 float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
 c=max(c*vignette+grain*.012,vec3(0.));
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`
});
grade.add(new T.Mesh(new T.PlaneGeometry(2,2),finalPass));
function expose(width,height,i,p,menu){
 if(gpu){
   const blur=canBlur&&!menu?cap((p.v-7)*.0046,0,.066):0;
   gpu.render(scene,cam,sun,{sky,ocean,road:roadmat,atlas:city?[facades,portrait,faces,signs]:[null,null,null,null]},{...air,blur});
   return
 }
 const ratio=renderer.getPixelRatio(),w=floor(width*ratio),h=floor(height*ratio);
 if(film.width!==w||film.height!==h)film.setSize(w,h);
 const sunUV=orb.position.clone().project(cam);
 if(renderer.shadowMap.enabled&&++shadowTick%shadowInterval===0)renderer.shadowMap.needsUpdate=true;
 uniforms.light.value.set(sunUV.x*.5+.5,sunUV.y*.5+.5);uniforms.dimensions.value.set(w,h);
 uniforms.strength.value=canBlur&&!menu?cap((p.v-7)*(city?.0046:.0024),0,.075):0;
 renderer.setRenderTarget(film);renderer.render(scene,cam);
 renderer.setRenderTarget(null);renderer.setViewport(width*i,0,width,height);renderer.setScissor(width*i,0,width,height);renderer.render(grade,screenCam)
}

function view(p,i,width,height,menu){
 for(let chunk of scenery){let dz=chunk.userData.station-p.s;chunk.visible=dz<(chunk.material===grassMat?128:374)&&dz>-80}
 const s=p.s,k=atan(slope(s)),v=p.v;
 let pos=position(s,p.u,.93),dir=vec(sin(k),city?-.015:-.102,-cos(k));
 const wide=width/height>1.28;const back=menu?3.27:city?(wide?3.43:3.68)+v*.007:(wide?3.29:3.57)+v*.012+p.slide*.25;
 cam.position.copy(pos).addScaledVector(dir,-back);
 cam.position.y+=menu?.52:(wide?.51:.69)+p.slide*.23;cam.position.x+=menu?-1.45:-p.du*.079+(wide?.48:0);
 let aim=position(s+9,p.u*.91,.26+p.tuck*.17-p.slide*.27);if(wide&&!menu){aim.x+=.65;aim.y-=.18}
 if(menu){aim.copy(pos);aim.x-=1.28;aim.y+=.032}
 if(!menu&&!portraitView){
   const side=vec(cos(k),0,sin(k));
   const offset=cap(-p.du*.054-.034,-.48,.48);
   cam.position.copy(pos).addScaledVector(dir,-back).addScaledVector(side,offset);
   cam.position.y+=.335+.093*p.slide;
   aim.copy(pos).addScaledVector(dir,3.8).addScaledVector(side,.12+cap(turn(s+6)*8,-.23,.23));
   aim.y-=.31+.07*max(p.duckWeight,p.tuck);
 }
 if(city&&menu||portraitView&&!menu){
   cam.position.copy(pos).addScaledVector(dir,menu?2.94:3.2);
   cam.position.y+=menu?.22:.13;cam.position.x+=menu?.95:.34;
   aim.copy(pos);aim.y+=menu?.075:-.04;
   if(menu)aim.x+=.92
 }
 cam.aspect=width/height;cam.fov=menu?48:city?min(61,43+v*.145+(cam.aspect<1?11:0)):min(66,44+v*.19+(cam.aspect<.86?10:0));cam.updateProjectionMatrix();
 if(!menu){const lane=-cam.position.z;cam.position.x=cap(cam.position.x,x(lane)-5.22*span*road(lane),x(lane)+5.22*span*road(lane))}cam.lookAt(aim);cam.rotateZ(-.057*p.steer);
 orb.visible=!city;sky.position.copy(cam.position);orb.position.copy(cam.position).add(vec(490,161,-875));
 sun.target.position.copy(pos).addScaledVector(dir,12);
 sun.position.copy(sun.target.position).addScaledVector(solar,72);
 renderer.setViewport(width*i,0,width,height);renderer.setScissor(width*i,0,width,height);
 expose(width,height,i,p,menu)
}
let level=1,edge=[0,0];
for(let b of document.querySelectorAll('[data-level]'))b.onclick=()=>{level=Number(b.dataset.level);for(let btn of document.querySelectorAll('[data-level]'))btn.setAttribute('aria-pressed',String(btn===b))};
let g=Coast.init(),mode='menu',paused=false,playing=false,hiddenHud=false,last=0,acc=0,mask=[0,0],id='',me=0,seq=0,stream=null,online=false,want=false,clock=0,held=new Set(),touch=0,panels=[],soundOn=true,ac,noiseGain,noiseLP;
const label=i=>i?'EMBER':city?'KAKA':'TIDE';
function audio(){
 if(ac){ac.resume();return}
 try{
 ac=new AudioContext();let b=ac.createBuffer(1,ac.sampleRate,ac.sampleRate),a=b.getChannelData(0);
 for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
 let n=ac.createBufferSource();n.buffer=b;n.loop=true;noiseGain=ac.createGain();noiseGain.gain.value=0;noiseLP=ac.createBiquadFilter();noiseLP.type='lowpass';n.connect(noiseLP).connect(noiseGain).connect(ac.destination);n.start()
 }catch{}
}
function beep(f,d=.13){
 if(!ac||!soundOn)return;let o=ac.createOscillator(),v=ac.createGain(),t=ac.currentTime;
 o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.55,t+d);v.gain.setValueAtTime(.15,t);v.gain.exponentialRampToValueAtTime(.001,t+d);
 o.connect(v).connect(ac.destination);o.start();o.stop(t+d)
}
function layout(){
 const w=innerWidth,h=innerHeight;
 renderer.setPixelRatio(getRenderPixelRatio(w,h,graphicsProfile));renderer.setSize(w,h,false);renderer.setScissorTest(true)
}
layout();addEventListener('resize',layout);
document.body.classList.add('market');$('trackName').textContent=routes[zone];$('crouch').hidden=!city;$('score').hidden=!city;
$('tools').title='Pause (Esc)';
$('leave').onclick=menu;
function compactHUD(p,diff){
 const weather=['Sun','Rain','Snow'],phase=(floor(max(0,g.t)/11)+[0,0,1,2][zone])%3;
 const update=(id,v)=>{const el=$(id);if(el.textContent!==v)el.textContent=v};
 update('outlook',weather[phase]+'  →  '+weather[(phase+1)%3]);
 update('margin',abs(diff)<.5?'EVEN':(diff>0?'+':'')+Math.round(diff)+' M');
 update('score',String(p.dodges||0));
 const button=(id,txt,cool,active)=>{update(id,cool>0&&!active?cool.toFixed(1)+' s':txt);$(id).classList.toggle('ready',active);$(id).classList.toggle('cool',cool>0&&!active)};
 button('strike','F　 Kick',p.kcd,abs(diff)<2.25&&abs(p.u-g.p[1-p.i].u)<2.55&&!p.kcd);
 button('protect',p.guard?'Guarding':'G　 Guard',p.cool,p.guard>0);
 button('crouch',p.duckWeight>.4?'Duck!':'B　 Duck',p.restB,p.duckWeight>.4||!!p.warn&&!p.restB);
}
function panel(i){
 let p=document.createElement('div');p.className='panel';p.style.setProperty('--team',i?'#ff9868':'#65ffe9');
 p.innerHTML='<div class="veil"></div><div class="name"></div><div class="progress"><span></span><span></span></div><div class="warning"></div><div class="call"></div><div class="guard"><small></small><b></b><i></i></div><div class="speed"><b></b><small>KM/H</small></div><div class="hint"></div><canvas class="route" width="180" height="260"></canvas>';
 if(city)p.querySelector('.speed small').textContent='mph';$('hud').append(p);let q=s=>p.querySelector('.'+s);
 q('hint').textContent=city?'← →  STEER   W  TUCK   S  SLIDE    F  KICK    G  GUARD    B  DUCK    V  CAMERA':mode!=='local'?'← →  STEER    ↑  TUCK    SPACE  SLIDE    G  GUARD   F  KICK':i?'← →  STEER    ↑  TUCK    ↓  SLIDE    /  GUARD   .  KICK':'A D  STEER    W  TUCK    S  SLIDE    F  GUARD    G  KICK';
 return {speed:q('speed b'),name:q('name'),kick:q('guard small'),guard:q('guard b'),bar:q('guard i'),warning:q('warning'),call:q('call'),track:q('progress').children,veil:q('veil'),map:q('route').getContext('2d')}
}
function info(ui,p){
 let other=g.p[1-p.i],diff=p.s-other.s;
 ui.name.textContent=(peer?'YOU · ':'')+label(p.i)+'  /  '+(abs(diff)<.5?'EVEN':diff>0?'+'+Math.round(diff)+' m':Math.round(diff)+' m');
 compactHUD(p,diff);ui.speed.textContent=Math.round(p.v*(city?2.237:3.6));
 ui.kick.textContent=p.kcd?'KICK '+p.kcd.toFixed(1):abs(diff)<2.25&&abs(p.u-other.u)<2.55?'IN REACH  /  KICK':'KICK READY';
 ui.guard.textContent=p.guard?'GUARD UP':p.cool?'GUARD  '+p.cool.toFixed(1):'GUARD READY';
 ui.bar.style.transform='scaleX('+(p.guard?p.guard/1.12:1-p.cool/[4,5.5,6.5][g.level])+')';
 ui.call.textContent=g.t<.55||city&&(p.warn||!p.ttl)?'':p.ttl?p.msg:p.draft?'SLIPSTREAM':p.slide>.5?'POWERSLIDE':'';
 ui.veil.style.opacity=p.flash;
 for(let r of g.p)ui.track[r.i].style.left=min(99.5,100*r.s/distance)+'%';
 let c=ui.map;c.clearRect(0,0,180,260);c.beginPath();
 const line=(s,u=0)=>[90+(x(s)-x(p.s)+u)*1.04,225-(s-p.s)*1.54];
 for(let a=p.s;a<=p.s+132;a+=2)c.lineTo(...line(a));
 c.lineJoin='round';c.lineWidth=15;c.strokeStyle='#111e32a1';c.stroke();c.lineWidth=3;c.strokeStyle='#fff4d0';c.stroke();
 function dot(pt,col,r){c.fillStyle=col;c.beginPath();c.arc(...pt,r,0,PI*2);c.fill()}
 let closest=200,msg='';
 for(let h of Coast.hazards){
  if(!Coast.enabled(h,g.level))continue;let z=Coast.at(h,g.t),d=z-p.s;
  if(d>0&&d<132)dot(line(z,h.u),'#ff5426',6);
  if(d>0&&d<closest&&d<(h.type==='car'?66:49)){
   closest=d;msg=(h.type==='car'?'TRAFFIC':h.type.toUpperCase())+' · '+(abs(h.u)<1.55?'CENTER':h.u<0?'LEFT':'RIGHT')+' '+Math.ceil(d)+'m'
  }
 }
 if(!msg&&abs(turn(p.s+22))>.017&&p.v>24)msg=turn(p.s+22)>0?'RIGHT BEND  ↗':'↖  LEFT BEND';
 ui.warning.hidden=!msg||city&&(!!p.warn||closest>30);ui.warning.textContent=msg;
 if(abs(diff)<120)dot(line(other.s,other.u),other.i?'#ff6943':'#4effdf',8);dot(line(p.s,p.u),'white',9);if(city){c.fillStyle='#fff';c.beginPath();c.moveTo(90,208);c.lineTo(79,236);c.lineTo(90,231);c.lineTo(101,236);c.fill()}
}
function dialog(tag,title,desc,choices){
 $('roomcode').hidden=true;$('heading').className='';
 $('dialog').hidden=false;$('label').textContent=tag;$('heading').textContent=title;$('copy').textContent=desc;
 $('buttons').replaceChildren();choices.forEach(([s,fn],i)=>{let b=document.createElement('button');b.textContent=s;b.onclick=fn;if(!i)b.className='main';$('buttons').append(b)})
}
function inactive(){return !playing||paused||g.win>=0}
function hud(){
 document.body.classList.toggle('racing',!hiddenHud&&!inactive());
 $('title').hidden=mode!=='menu'||!$('dialog').hidden;
 $('tools').hidden=$('hud').hidden=hiddenHud||inactive();
 $('pad').hidden=mode==='local'||inactive();
 document.body.classList.toggle('net',mode==='net'||mode==='solo');
 if(inactive())$('go').textContent=''
}
function menu(){
 teardown();
 if(id){post('leave').catch(()=>{});id=''}
 stream?.close();stream=null;mode='menu';playing=online=paused=want=false;g=Coast.init(level);$('dialog').hidden=true;held.clear();hud()
}
function setup(){portraitView=false;
 audio();held.clear();edge=[0,0];touch=0;mask=[0,0];playing=true;paused=want=hiddenHud=false;acc=0;last=performance.now();
 $('hud').replaceChildren();panels=mode==='local'?[panel(0),panel(1)]:[panel(me)];$('dialog').hidden=true;hud()
}
let brain;
function solo(){
 mode='solo';me=0;g=Coast.init(level);brain={next:0,keys:0,lane:1};setup()
}
$('solo').onclick=solo;
function botKeys(g){
 const lv=g.level,p=g.p[1],q=g.p[0],b=brain;
 if(g.t<b.next)return b.keys&15;
 b.next=g.t+[.29,.16,.085][lv];
 let danger=null,soon=1.55;
 for(const h of Coast.hazards){
  if(!Coast.enabled(h,lv))continue;
  const t=(Coast.at(h,g.t)-p.s)/(p.v/Coast.road(p.s)+(h.type==='car'?12:0));
  if(t>0&&t<soon){danger=h;soon=t}
 }
 let aim=Math.abs(q.s-p.s)<12?q.u*.72:Math.sin(p.s*.018)*1.25;
 if(danger&&soon<[.66,.93,1.13][lv]){
  if(b.h!==danger){b.h=danger;b.lane=danger.u>1?-1:danger.u< -1?1:p.u<danger.u?-1:1}
  aim=Coast.cap(danger.u+b.lane*(danger.w+.53),-3.72,3.72)
 }
 const turn=Coast.turn(p.s+4),e=aim-p.u-p.du*.24+turn*p.v*p.v*[.03,.062,.083][lv];
 const slide=Math.abs(turn)*p.v*p.v>26&&turn*p.u<-.048;
 let k=(e>.54?2:e<-.54?1:0)|(slide?8:Math.sin(g.t*1.44)<[.06,.52,1][lv]?4:0);
 if(!p.cool&&danger&&soon<.32&&Math.abs(danger.u-p.u-p.du*soon)<danger.w+.14)k|=16;
 else if(!p.kcd&&g.t>[3,1.9,.8][lv]&&Math.abs(p.s-q.s)<2.18&&Math.abs(p.u-q.u)<2.49&&(!q.guard||!lv))k|=32;
 if(city&&p.warn&&!p.restB&&(p.spot+lv)%3<=lv)k|=64;
 return b.keys=k
}
function local(){me=0;mode='local';g=Coast.init(level);setup()}
$('local').onclick=local;
$('help').onclick=()=>{
 dialog('Rider guide','CONTROLS','Steer with A/D or arrows. W tucks. S or Space slides. F kicks a nearby rival and G guards against kicks. On Sonagachi, tap B when the paan warning appears. Dodge for speed. V switches cameras. Esc pauses. M mutes.',[['Back',menu]])
}
function results(){
 let title=g.win===2?'PHOTO TIE':label(g.win)+' WINS';
 const stats=g.p.map(p=>label(p.i)+' • '+p.kicks+' kicks, '+p.pass+' passes, '+p.blocks+' blocks').join('    /    ');
 if((peer||mode==='solo')&&g.win!==2)title=g.win===me?'YOU WIN':mode==='solo'?'BOT WINS':'RIVAL WINS';
 dialog('Finish  /  '+g.t.toFixed(2)+' s',title,stats,[[want?'Waiting for rival':'Rematch',()=>{if(mode==='local')local();else if(mode==='solo')solo();else vote()}],['Exit',menu]]);hud()
}
function pauseUI(f){
 paused=f;held.clear();touch=0;inputs();if(f)dialog('Ridgefall','PAUSED','Both riders are stopped. Resume when you’re ready.',[['Resume',pause],['Exit race',menu]]);
 else $('dialog').hidden=true;hud()
}
function pause(){if(!playing||g.win>=0)return;if(peer){if(me)transmit({type:'pause',value:!paused,round});else{pauseUI(!paused);syncRoom()}}else if(mode==='net')post('pause');else pauseUI(!paused)}
$('tools').onclick=pause;
function post(path,extra=''){return fetch('/'+path+'?id='+id+extra,{method:'POST',keepalive:true}).then(async r=>{let value=await r.json();if(!r.ok)throw Error(value.error||'Race unavailable');return value})}
function waiting(){
 playing=false;dialog('Wi-Fi  /  '+label(me),'RIDERS  1 / 2','Open '+location.origin+' on the other device and choose Wi-Fi race. If this address is localhost, use the Wi-Fi address shown in the host window on the second device.',[['Leave',menu]]);hud()
}
$('join').onclick=async()=>{
 if(location.protocol==='file:'){
  dialog('Two devices','WI-FI RACE','Extract the ZIP and run Host race.cmd on one computer. Open the Wi-Fi address printed there on both devices, then choose Wi-Fi race on each.',[['Back',menu]]);hud();return
 }
 audio();$('join').disabled=true;
 try{
  let seat=await post('join','&level='+level);me=seat.i;id=seat.id;mode='net';waiting();
  stream=new EventSource('/live?id='+id);
  stream.onmessage=e=>{
   const data=JSON.parse(e.data),oldWin=g.win;g=data.g;
   if(data.connected<2){if(playing||online)waiting();online=false;return}
   if(!online||!playing||(oldWin>=0&&g.win<0)){online=true;setup()}
   if(g.win>=0){if(oldWin<0)results();return}
   if(paused!==data.paused)pauseUI(data.paused)
  };
  stream.onerror=()=>{menu();dialog('Wi-Fi','LINK LOST','Reconnect on the same Wi-Fi network, then join the race again.',[['Back',menu]]);hud()}
 }catch(e){dialog('Wi-Fi','NO SEAT',e.message,[['Back',menu]]);hud()}finally{$('join').disabled=false}
};
function send(){if(peer){if(me&&playing)transmit({type:'keys',k:mask[0],round});return}if(mode==='net'&&id&&playing)post('key','&seq='+(++seq)+'&k='+mask[0]).catch(()=>{})}
function inputs(){
 const bits=map=>map.reduce((v,[s,k])=>held.has(s)?v|k:v,0);
 let a=bits([['KeyA',1],['KeyD',2],['KeyW',4],['KeyS',8],['KeyG',16],['KeyB',64],['ShiftLeft',16],['KeyF',32]]),
 b=bits([['ArrowLeft',1],['ArrowRight',2],['ArrowUp',4],['ArrowDown',8],['Space',8],['Slash',16],['ShiftRight',16],['Enter',16],['Period',32],['Numpad0',32]]);
 if(mode==='solo')edge[0]|=((a|b|touch)&~mask[0])&112;else if(mode==='local'||(peer&&!me)){edge[0]|=(a&~mask[0])&112;if(peer)edge[0]|=(b&~mask[0])&112;else edge[1]|=(b&~mask[1])&112}
 mask=mode!=='local'?[a|b|touch,0]:[a,b];send()
}
setInterval(send,330);
window.addEventListener('pagehide',()=>{teardown();if(id)post('leave').catch(()=>{})});
addEventListener('keydown',e=>{
 if(e.target===roomField&&e.code!=='Escape')return;
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.code==='KeyM')soundOn=!soundOn;
 if(e.code==='KeyV')portraitView=!portraitView;
 if(e.code==='Escape'||e.code==='KeyP'){if(playing)pause();else menu();return}
 if(e.code==='KeyH'){hiddenHud=!hiddenHud;hud()}
 if(inactive())return;
 e.preventDefault();held.add(e.code);inputs()
});
addEventListener('keyup',e=>{held.delete(e.code);inputs()});
addEventListener('blur',()=>{held.clear();touch=0;inputs();if((mode==='local'||mode==='solo')&&!inactive())pause()});
for(let b of document.querySelectorAll('[data-bit]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('active');touch|=Number(b.dataset.bit);inputs()};
 b.onlostpointercapture=()=>{b.classList.remove('active');touch&=~Number(b.dataset.bit);inputs()}
}
let peer=null,channel=null,code='',roomTimer=0,remoteMask=0,remoteEdge=0,remoteWants=false,remoteTime=0,round=0,nextFrame=0,remoteFrame=0,viewState=null;
const levels=['Easy','Intermediate','Hard'],roomPrefix='ridgefall-four-v1-';
const roomField=$('roomcode');
function freshCode(){return "KSPN"[zone]+Array.from(crypto.getRandomValues(new Uint8Array(5)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')}
function teardown(){
 const old=peer;peer=null;channel=null;code='';viewState=null;clearTimeout(roomTimer);old?.destroy();
 if(location.hash.startsWith('#room='))history.replaceState(null,'',location.pathname+location.search)
}
function roomError(text){
 const retry=me?enterRoom:()=>openRoom('');
 menu();dialog('Online 1v1','NO LINK',text,[['Try again',retry],['Back',menu]]);hud()
}
function enterRoom(initial=''){
 dialog('Online 1v1','JOIN ROOM','Enter the six characters shown on the other screen.',[['Join race',joinCode],['Back',menu]]);
 hud();roomField.hidden=false;roomField.value=typeof initial==='string'?initial:'';roomField.focus()
}
function joinCode(){
 const v=roomField.value.trim().toUpperCase();
 if(!/^[A-Z2-9]{6}$/.test(v)){$('copy').textContent='Use the six letters or numbers from the host.';roomField.focus();return}
 const target="KSPN".indexOf(v[0]);if(target>=0&&target!==zone){location.href="?v=all4&map="+target+"#room="+v;return}
 openRoom(v)
}
roomField.oninput=()=>roomField.value=roomField.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
roomField.onkeydown=e=>{if(e.code==='Enter'){e.stopPropagation();joinCode()}};
$('enter').onclick=()=>enterRoom();$('create').onclick=()=>openRoom('');
function shareRoom(){
 const v=location.protocol==='file:'?code:location.origin+location.pathname+location.search+'#room='+code;
 navigator.clipboard?.writeText(v).then(()=>{if(!playing)$('copy').textContent='Copied. Send it to one friend and keep this tab open.'}).catch(()=>{$('copy').textContent='Share the code above with the other player.'})
}
function lobby(){
 dialog(levels[level]+'   /   Room code',code,'Waiting for a rival. Open this game on another device, choose Join with code and enter the code above.',[[location.protocol==='file:'?'Copy code':'Copy invite link',shareRoom],['Cancel',menu]]);
 $('heading').className='code';hud()
}
function openRoom(join,attempt=0){
 teardown();audio();me=join?1:0;mode='net';playing=false;round=0;code=join||freshCode();
 dialog('Online 1v1',join?'JOINING':'CONNECTING',join?'Looking for room '+code+'…':'Creating your room…',[['Cancel',menu]]);hud();
 if(typeof Peer!=='function'||!window.RTCPeerConnection){roomError('Online play needs WebRTC. Try a current browser with an internet connection.');return}
 const current=peer=new Peer(join?undefined:roomPrefix+code,{debug:0});
 function fail(text){if(peer===current)roomError(text)}
 roomTimer=setTimeout(()=>fail('Connection timed out. Check the code and try a different network.'),23000);
 current.on('open',()=>{
  if(peer!==current)return;
  if(!join){clearTimeout(roomTimer);lobby();return}
  bind(current.connect(roomPrefix+code,{reliable:true,serialization:'json'}))
 });
 current.on('connection',c=>{
  if(!join&&peer===current&&!channel){bind(c);return}
  c.on('open',()=>{c.send({type:'full'});setTimeout(()=>c.close(),350)})
 });
 current.on('error',err=>{
  if(peer!==current||channel?.open)return;
  if(err.type==='unavailable-id'&&!join&&attempt<3){openRoom('',attempt+1);return}
  fail(err.type==='peer-unavailable'?'No open room has that code. Check it with your friend.':'Could not reach the room service. Check your connection or try another network.')
 });
 current.on('disconnected',()=>{if(!channel?.open)fail('The room is offline. Create a new room to reconnect.')});
 function bind(c){
  channel=c;remoteTime=performance.now();
  c.on('open',()=>{
   if(peer!==current||channel!==c){c.close();return}
   clearTimeout(roomTimer);remoteTime=performance.now();
   if(!me)startRound();
  });
  c.on('data',packet=>{if(peer===current&&c===channel)receive(packet)});
  c.on('close',()=>fail('Your rival left the room. Start a new room to race again.'));
  c.on('error',()=>fail('Could not connect both riders. Some networks block direct play.'));
  if(!join)roomTimer=setTimeout(()=>fail('Your rival could not connect. Try a different network.'),20500)
 }
}
function transmit(packet){if(channel?.open)channel.send(packet)}
function startRound(){
 round++;remoteMask=remoteEdge=remoteFrame=0;remoteWants=false;nextFrame=0;
 g=Coast.init(level);viewState=null;setup();syncRoom()
}
function syncRoom(){
 if(!peer||me||!playing||!channel?.open)return;
 if(channel.dataChannel?.bufferedAmount>16384&&!paused&&g.win<0)return;
 transmit({type:'state',g,paused,round})
}
function receive(data){
 if(!data||typeof data!=='object')return;
 remoteTime=performance.now();
 if(data.type==='full'){roomError('Two riders are already in this room. Create another room.');return}
 if(!me){
  if(data.round!==round)return;
  if(data.type==='keys'&&Number.isInteger(data.k)&&!inactive()){
   remoteEdge|=(data.k&~remoteMask)&112;remoteMask=data.k&127
  }else if(data.type==='pause'&&g.win<0){pauseUI(!!data.value);syncRoom()}
  else if(data.type==='again'&&g.win>=0){remoteWants=true;if(want)startRound()}
  return
 }
 const world=data.g;
 if(data.type!=='state'||!world||!Array.isArray(world.p)||world.p.length!==2||!Number.isFinite(world.t)||![0,1,2].includes(world.level)||![-1,0,1,2].includes(world.win))return;
 if(world.p.some((p,i)=>!p||p.i!==i||typeof p.msg!=='string'||p.msg.length>64||!['duckWeight','s','u','du','v','steer','slide','tuck','guard','cool','stun','flash','pass','blocks','kicks','kick','leg','kcd','ttl'].every(k=>Number.isFinite(p[k])&&abs(p[k])<10000)))return;
 const fresh=round!==data.round,done=g.win>=0;
 g=world;remoteFrame=performance.now();
 if(fresh){round=data.round;viewState=null;setup()}
 if(paused!==data.paused)pauseUI(data.paused);
 if(g.win>=0&&(fresh||!done))results()
}
function vote(){
 if(want)return;want=true;
 if(!peer)post('again');
 else if(me)transmit({type:'again',round});
 else if(remoteWants){startRound();return}
 results()
}
setInterval(()=>{
 if(!peer||!channel?.open||!playing)return;
 if(performance.now()-remoteTime>15000){roomError('The connection stopped. Reopen the game on both devices.');return}
 if(!me)syncRoom();else send()
},800);
const invite=location.hash.match(/^#room=([A-Z2-9]{6})$/);
if(invite)setTimeout(()=>enterRoom(invite[1]),0);

document.addEventListener('visibilitychange',()=>{if(document.hidden&&peer&&!inactive())pause()});
let prev=4,crash=0;
function frame(now){
 let dt=min(.1,max(0,(now-last)/1000));last=now;clock+=dt;
 if((mode==='local'||mode==='solo'||peer&&!me)&&!inactive()){
  acc+=dt;while(acc>=Coast.step){Coast.tick(g,[mask[0]|edge[0],mode==='solo'?botKeys(g):peer?remoteMask|remoteEdge:mask[1]|edge[1]]);edge=[0,0];remoteEdge=0;acc-=Coast.step}
  if(peer&&(now>=nextFrame||g.win>=0)){syncRoom();nextFrame=now+32}
  if(g.win>=0)results()
 }
 let preview=mode==='menu'||!playing;
 if(preview){
  let s=(city?36:0)+clock*8%220;
  g.p.forEach((p,i)=>{p.s=s+i*10;p.u=i?2:-.88;p.tuck=i?.8:.20;p.steer=.24*sin(clock)})
 }
 if(!inactive()){
  let count=Math.ceil(-g.t);
  if(count!==prev&&count>=0)beep(count?520:910);
  prev=count;$('go').textContent=count>0?count:g.t<.74?'GO':'';
  let hit=max(...g.p.map(p=>p.flash));if(hit>crash+.1)beep(117,.32);crash=hit;
 }
 if(noiseGain){noiseGain.gain.value=inactive()||!soundOn?0:.059;noiseLP.frequency.value=g.p[me]?.v*32+110}
 ocean.material.uniforms.time.value=clock;
 cars.forEach(({h,o})=>{o.visible=Coast.enabled(h,g.level);let s=Coast.at(h,g.t);o.position.copy(position(s,h.u,.027));o.rotation.order='YXZ';o.rotation.set(city?-.015:-.1,-atan(slope(s)),0)});
 easyHide.visible=g.level!==0;
 let drawn=g.p;
 if(peer&&me&&!inactive()){
  if(!viewState)viewState=g.p.map(r=>({...r}));
  const advance=cap((now-remoteFrame)/1000,0,.095),mix=1-exp(-dt*22);
  drawn=g.p.map((r,i)=>{
   let old=viewState[i],q={...r};
   if(g.t>0){q.s=old.s+(r.s+r.v/road(r.s)*advance-old.s)*mix;q.u=old.u+(r.u+r.du*advance-old.u)*mix}
   return q
  });
  viewState=drawn
 }
 riders.forEach((fn,i)=>fn(drawn[i]));
 const focus=drawn[preview?0:me]||drawn[0],worldTime=preview?clock:Math.max(g.t,0);
 atmosphere(worldTime,focus);
 if(city){
  upload(folk(worldTime,focus.s,drawn));
  alertPaan(inactive()?{stain:0}:focus)
 }
 let count=preview||mode!=='local'?1:2;
 for(let i=0;i<count;i++){
  let p=drawn[preview?0:mode==='local'?i:me];
  view(p,i,innerWidth/count,innerHeight,preview);
  if(!preview&&!hiddenHud)info(panels[i],p)
 }
 if(!inactive())$('tools').textContent=max(0,g.t).toFixed(1);
 requestAnimationFrame(frame)
}
document.body.classList.add('interactive');menu();requestAnimationFrame(frame);
