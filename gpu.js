// WebGPU renderer for the Three.js scene graph. The physics and all network
// messages are shared with the WebGL path.
export async function startGPU(canvas,quality={}){
 const p=new URLSearchParams(location.search);
 if(!navigator.gpu||p.get('graphics')==='gl')return null;
 const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
 if(!adapter)return null;
 const d=await adapter.requestDevice(),queue=d.queue;
 const U=GPUBufferUsage, Tex=GPUTextureUsage,S=GPUShaderStage;
 const format=navigator.gpu.getPreferredCanvasFormat();
 const A='rgba16float';
 d.pushErrorScope('validation');
 const layout=entries=>d.createBindGroupLayout({entries:entries.map((entry,binding)=>({binding,visibility:S.FRAGMENT,...entry}))});
 const uniform={visibility:S.VERTEX|S.FRAGMENT,buffer:{type:'uniform'}},sample={sampler:{}},img={texture:{}},depth={texture:{sampleType:'depth'}};
 const group=(layout,...resources)=>d.createBindGroup({layout,entries:resources.map((resource,binding)=>({binding,resource}))});
 const objects=layout([uniform,{visibility:S.VERTEX|S.FRAGMENT,buffer:{type:'read-only-storage'}},sample]);
 const material=layout([img,img,img,img]);
 const environmentLayout=layout([sample,img]);
 const details=layout([depth,{sampler:{type:'comparison'}},img,img,img,img]);
 const tone=layout([uniform,sample,img,depth]);
 const module=d.createShaderModule({code:sceneShader}),post=d.createShaderModule({code:gradeShader});
 for(const shader of [module,post]){
   const info=await shader.getCompilationInfo(),errors=info.messages.filter(m=>m.type==='error');
   if(errors.length)throw Error(errors.map(m=>m.lineNum+' '+m.message).join('\n'))
 }
 const pipeline=(layouts,vertex,fragment,depthStencil)=>d.createRenderPipelineAsync({
  layout:d.createPipelineLayout({bindGroupLayouts:layouts}),vertex,fragment,depthStencil
 });
 const buffers=[{arrayStride:48,attributes:[{shaderLocation:0,format:'float32x3',offset:0},{shaderLocation:1,format:'float32x3',offset:12},{shaderLocation:2,format:'float32x4',offset:24}]}];
 const z={format:'depth24plus',depthWriteEnabled:true,depthCompare:'less-equal'};
 const blend={color:{srcFactor:'src-alpha',dstFactor:'one-minus-src-alpha'},alpha:{srcFactor:'one',dstFactor:'one-minus-src-alpha'}};
 const [solid,shadow,finish]=await Promise.all([
  pipeline([objects,material,details,environmentLayout],{module,entryPoint:'vs',buffers},{module,entryPoint:'fs',targets:[{format:A,blend}]},z),
  pipeline([objects,material],{module,entryPoint:'sunVS',buffers},{module,entryPoint:'sunFS',targets:[]},{...z,depthBias:2,depthBiasSlopeScale:1.2}),
  pipeline([tone],{module:post,entryPoint:'tri'},{module:post,entryPoint:'finish',targets:[{format}]})
 ]);
 const sampler=d.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',addressModeU:'repeat',addressModeV:'repeat',maxAnisotropy:Math.max(1,Math.min(16,quality.anisotropy||4))});
 const clamp=d.createSampler({minFilter:'linear',magFilter:'linear'});
 const compare=d.createSampler({compare:'less-equal',magFilter:'linear',minFilter:'linear'});
 const tex=(w,h,format)=>d.createTexture({size:[w,h],format,usage:Tex.RENDER_ATTACHMENT|Tex.TEXTURE_BINDING});
 const shadowLimit=d.limits.maxTextureDimension2D||2048;
 const shadowSize=Math.max(512,Math.min(shadowLimit,quality.shadowMapSize||2048));
 const shadowView=tex(shadowSize,shadowSize,z.format).createView();
 function alloc(size,use){return d.createBuffer({size:Math.max(4,Math.ceil(size/4)*4),usage:use|U.COPY_DST})}
 const frames=alloc(56*4,U.UNIFORM),items=new Float32Array(32*96000),storage=alloc(items.byteLength,U.STORAGE);
 const globals=group(objects,{buffer:frames},{buffer:storage},sampler);
 const white=d.createTexture({size:[1,1],format:'rgba8unorm',usage:Tex.TEXTURE_BINDING|Tex.COPY_DST});
 queue.writeTexture({texture:white},new Uint8Array([255,255,255,255]),{},[1,1]);
 const blank=white.createView();
 const blackTexture=d.createTexture({size:[1,1],format:'rgba8unorm',usage:Tex.TEXTURE_BINDING|Tex.COPY_DST});
 queue.writeTexture({texture:blackTexture},new Uint8Array([0,0,0,255]),{},[1,1]);
 const black=blackTexture.createView(),textures=new WeakMap(),materials=new WeakMap(),meshes=new WeakMap();
 const canvas2d=document.createElement('canvas'),pen=canvas2d.getContext('2d');
 const envCanvas=document.createElement('canvas');envCanvas.width=512;envCanvas.height=256;
 const envPen=envCanvas.getContext('2d');
 const skyGradient=envPen.createLinearGradient(0,0,0,256);
 skyGradient.addColorStop(0,'#243d62');skyGradient.addColorStop(.42,'#9bb6c6');skyGradient.addColorStop(.68,'#d5c4a2');skyGradient.addColorStop(1,'#39434a');
 envPen.fillStyle=skyGradient;envPen.fillRect(0,0,512,256);
 const sunGlow=envPen.createRadialGradient(350,76,2,350,76,72);
 sunGlow.addColorStop(0,'rgba(255,242,207,1)');sunGlow.addColorStop(.12,'rgba(255,221,164,.8)');sunGlow.addColorStop(1,'rgba(255,205,145,0)');
 envPen.fillStyle=sunGlow;envPen.fillRect(270,0,160,160);
 envPen.fillStyle='rgba(238,218,184,.22)';envPen.fillRect(0,164,512,7);
 const envLevels=10,envTexture=d.createTexture({size:[512,256],format:'rgba8unorm',mipLevelCount:envLevels,usage:Tex.TEXTURE_BINDING|Tex.COPY_DST});
 const envMip=document.createElement('canvas'),envMipPen=envMip.getContext('2d');
 for(let level=0;level<envLevels;level++){const w=Math.max(1,512>>level),h=Math.max(1,256>>level);envMip.width=w;envMip.height=h;envMipPen.drawImage(envCanvas,0,0,w,h);queue.copyExternalImageToTexture({source:envMip},{texture:envTexture,mipLevel:level},[w,h]);}
 // Replace the placeholder studio gradient with Ridgefall's own loaded sky
 // panorama. This makes diffuse IBL and rough reflections agree with the
 // visible course lighting instead of reflecting an unrelated environment.
 let envSource=null;
 function syncEnvironment(source){
  if(!source||source.complete===false||!source.width||source===envSource)return;
  envPen.clearRect(0,0,512,256);
  envPen.drawImage(source,0,0,512,256);
  for(let level=0;level<envLevels;level++){
   const w=Math.max(1,512>>level),h=Math.max(1,256>>level);
   envMip.width=w;envMip.height=h;envMipPen.clearRect(0,0,w,h);
   // Low Sun-style roughness prefilter: progressively blur the environment
   // at each mip instead of using plain box-downsampled panorama levels.
   // The GGX reflection lookup below selects these levels by material roughness.
   envMipPen.filter=level===0?'none':`blur(${Math.max(.35,level*.72)}px)`;
   envMipPen.drawImage(envCanvas,0,0,w,h);
   envMipPen.filter='none';
   queue.copyExternalImageToTexture({source:envMip},{texture:envTexture,mipLevel:level},[w,h]);
  }
  envSource=source;
 }
 const envSampler=d.createSampler({minFilter:'linear',magFilter:'linear',mipmapFilter:'linear',addressModeU:'repeat',addressModeV:'clamp-to-edge',maxAnisotropy:Math.max(1,Math.min(16,quality.anisotropy||4))});
 const environment=group(environmentLayout,envSampler,envTexture.createView());
 function image(t){
  if(!t)return blank;
  const cached=textures.get(t);if(cached)return cached;
  const src=t.image;
  if(!src?.width||!src.height||src.complete===false)return blank;
  const w=src.width,h=src.height,levels=1+Math.floor(Math.log2(Math.max(w,h)));
  const target=d.createTexture({size:[w,h],format:t.colorSpace==='srgb'?'rgba8unorm-srgb':'rgba8unorm',mipLevelCount:levels,usage:Tex.TEXTURE_BINDING|Tex.COPY_DST|Tex.RENDER_ATTACHMENT});
  for(let level=0;level<levels;level++){
    const width=Math.max(1,w>>level),height=Math.max(1,h>>level);
    let source=src;
    if(level){canvas2d.width=width;canvas2d.height=height;pen.drawImage(src,0,0,width,height);source=canvas2d}
    queue.copyExternalImageToTexture({source,flipY:t.flipY},{texture:target,mipLevel:level},[width,height])
  }
  const view=target.createView();textures.set(t,view);return view
 }
 function binding(m){
  const a=image(m.map),b=image(m.normalMap),r=image(m.roughnessMap),metal=m.metalnessMap?image(m.metalnessMap):black,old=materials.get(m);
  if(old&&a===old.a&&b===old.b&&r===old.r&&metal===old.metal)return old.bind;
  const bind=group(material,a,b,r,metal);materials.set(m,{a,b,r,metal,bind});return bind
 }
 let lastMaps=[],extra;
 function maps(textures){
  const views=textures.map(image);
  if(!extra||views.some((v,i)=>lastMaps[i]!==v)){
    extra=group(details,shadowView,compare,...views);lastMaps=views
  }
 }
 function geometry(g){
  const {position:P,normal:N,uv,paint}=g.attributes,I=g.index;
  let mesh=meshes.get(g),version=paint?P.data.version:P.version;
  if(!mesh){
    const data=paint?P.data.array:new Float32Array(P.count*12);
    mesh={data,version:-1,ib:I?alloc(I.array.byteLength,U.INDEX):null,vb:alloc(data.byteLength,U.VERTEX),index:I?.array instanceof Uint16Array?'uint16':'uint32'};
    meshes.set(g,mesh)
  }
  if(mesh.version!==version){
   const data=mesh.data;
   if(!paint)for(let i=0;i<P.count;i++){
    const j=12*i;
    data[j]=P.getX(i);data[j+1]=P.getY(i);data[j+2]=P.getZ(i);
    if(N){data[j+3]=N.getX(i);data[j+4]=N.getY(i);data[j+5]=N.getZ(i)}
    if(uv){data[j+6]=uv.getX(i);data[j+7]=uv.getY(i)}
   }
   const count=paint?P.data.updateRanges[0]?.count||data.length:data.length;
   queue.writeBuffer(mesh.vb,0,data,0,count);
   if(I&&(mesh.version<0||mesh.iv!==I.version)){
    const n=I.updateRanges[0]?.count||I.count;
    if(I.array.BYTES_PER_ELEMENT===2&&n%2){const a=new Uint16Array(n+1);a.set(I.array);queue.writeBuffer(mesh.ib,0,a)}
    else queue.writeBuffer(mesh.ib,0,I.array,0,n);
    mesh.iv=I.version
   }
   mesh.version=version;
  }
  return mesh
 }
 const err=await d.popErrorScope();if(err)throw Error(err.message);
 const context=canvas.getContext('webgpu');context.configure({device:d,format,alphaMode:'opaque'});
 let stop=false;
 const fallback=error=>{
   if(stop)return;stop=true;console.error('GPU frame: '+error);
   const url=new URL(location.href);url.searchParams.set('graphics','gl');location.replace(url.href)
 };
 d.onuncapturederror=e=>fallback(e.error.message);
 d.lost.then(e=>{if(e.reason!=='destroyed')fallback(e.message)});
 let color,depthTex,output,view,zView;
 const VP=new THREE.Matrix4(),lightVP=new THREE.Matrix4(),f32=new Float32Array(56);
 const visible=new THREE.Frustum(),center=new THREE.Vector3(),screenSun=new THREE.Vector3();
 const colorPass=view=>({view,clearValue:[.11,.16,.24,1],loadOp:'clear',storeOp:'store'});
 const depthPass=view=>({view,depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'store'});
 function render(scene,cam,sun,refs,env){
  if(stop)return;
  syncEnvironment(refs.sky?.material?.map?.image);
  const w=canvas.width,h=canvas.height;
  if(!color||color.width!==w||color.height!==h){
   color?.destroy();depthTex?.destroy();
   color=tex(w,h,A);depthTex=tex(w,h,z.format);view=color.createView();zView=depthTex.createView();
   output=group(tone,{buffer:frames},clamp,view,zView)
  }
  scene.updateMatrixWorld();cam.updateMatrixWorld();
  VP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);visible.setFromProjectionMatrix(VP);
  const light=sun.shadow.camera;
  light.position.copy(sun.position);light.lookAt(sun.target.position);light.updateMatrixWorld();
  lightVP.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse);
  const L=sun.position.clone().sub(sun.target.position).normalize();
  screenSun.copy(cam.position).addScaledVector(L,80).project(cam);
  f32.set(VP.elements);f32.set(lightVP.elements,16);
  f32.set([...cam.position.toArray(),env.time,...L.toArray(),sun.intensity/3.14,...scene.fog.color.toArray(),scene.fog.density],32);
  f32.set([env.rain,env.snow,1-env.rain*.85-env.snow*.63,env.zone,w,h,env.blur,quality.scale||1,.5+screenSun.x*.5,.5-screenSun.y*.5,0,0],44);
  queue.writeBuffer(frames,0,f32);
  maps(refs.atlas);
  const cmds=[],trans=[];
  let n=0;
  scene.traverseVisible(o=>{
    if(!o.isMesh)return;
    const g=o.geometry,m=o.material;
    if(!m.visible||!g.drawRange.count)return;
    const special=o===refs.sky||o===refs.ocean;
    const near=o.position.distanceToSquared(cam.position)<55*55;
    const shadowed=o.castShadow&&!special&&(o.userData.station===undefined||Math.abs(o.userData.station+cam.position.z)<75);
    if(!shadowed&&!special&&o.frustumCulled&&!visible.intersectsObject(o))return;
    const count=o.isInstancedMesh?o.count:1;
    if(n+count>items.length/32)throw Error('Scene instance capacity exceeded');
    const kind=o===refs.sky?1:o===refs.ocean?2:g.attributes.paint?3:m===refs.road?4:m.normalMap?5:m.alphaTest>0?6:0;
    const first=n,mat=o.matrixWorld.elements;
    const detail=m.map?.repeat,em=m.emissive;
    // Convert legacy Phong shininess into a perceptual roughness estimate for GGX.
    const roughness=m.isMeshPhongMaterial?Math.sqrt(2/((m.shininess||30)+2)):m.isMeshStandardMaterial?Math.max(.045,Math.min(.98,m.roughness??.88)):.88;
    const gloss=Math.max(0,Math.min(1,(.82-Math.max(.12,Math.min(.92,roughness)))/.78));
    const props=[m.color?.r??1,m.color?.g??1,m.color?.b??1,m.opacity,kind,m.alphaTest||0,detail?.x||1,detail?.y||1,em?.r||0,em?.g||0,em?.b||0,gloss];
    for(let j=0;j<count;j++){
      const offset=n*32;
      if(o.isInstancedMesh){
        const a=o.instanceMatrix.array,i=j*16;
        const dz=a[i+14]-cam.position.z;
        if(dz>70||dz<(m.alphaTest?-138:-280))continue;
        for(let k=0;k<16;k++)items[offset+k]=a[i+k]
      }else items.set(mat,offset);
      items.set(props,offset+16);items.set([m.metalness??0,m.isMeshStandardMaterial?m.roughness??.88:1,0,0],offset+28);n++
    }
    if(n===first)return;
    const mesh=geometry(g);
    const cmd={mesh,first,count:n-first,material:binding(m),num:Math.min(g.drawRange.count,g.index?.count??g.attributes.position.count),shadowed};
    (m.transparent?trans:cmds).push(cmd);
  });
  queue.writeBuffer(storage,0,items,0,n*32);
  const encoder=d.createCommandEncoder();
  function draws(pass,commands,lightPass){
   for(const cmd of commands){
    if(lightPass&&!cmd.shadowed)continue;
    const {mesh,count,first,num}=cmd;
    pass.setBindGroup(1,cmd.material);pass.setVertexBuffer(0,mesh.vb);
    if(mesh.ib){pass.setIndexBuffer(mesh.ib,mesh.index);pass.drawIndexed(num,count,0,0,first)}
    else pass.draw(num,count,0,first)
   }
  }
  const sh=encoder.beginRenderPass({colorAttachments:[],depthStencilAttachment:depthPass(shadowView)});
  sh.setPipeline(shadow);sh.setBindGroup(0,globals);draws(sh,cmds,true);sh.end();
  const main=encoder.beginRenderPass({colorAttachments:[colorPass(view)],depthStencilAttachment:depthPass(zView)});
  main.setPipeline(solid);main.setBindGroup(0,globals);main.setBindGroup(2,extra);main.setBindGroup(3,environment);
  draws(main,cmds,false);draws(main,trans,false);main.end();
  const final=encoder.beginRenderPass({colorAttachments:[colorPass(context.getCurrentTexture().createView())]});
  final.setPipeline(finish);final.setBindGroup(0,output);final.draw(3);final.end();queue.submit([encoder.finish()])
 }
 let ratio=1;
 return {render(...args){try{render(...args)}catch(e){fallback(e.stack)}},shadowMap:{},
   setPixelRatio(r){ratio=r},getPixelRatio(){return ratio},
   setSize(w,h){canvas.width=Math.floor(w*ratio);canvas.height=Math.floor(h*ratio)},
   setScissorTest(){},setScissor(){},setViewport(){}
 }
}
const sceneShader=`struct Frame {
  vp:mat4x4f, light:mat4x4f, eye:vec4f, sun:vec4f,
  mist:vec4f, weather:vec4f, screen:vec4f, beam:vec4f
}
struct ObjectData { world:mat4x4f, tint:vec4f, props:vec4f, extra:vec4f, surface:vec4f }
@group(0) @binding(0) var<uniform> F:Frame;
@group(0) @binding(1) var<storage,read> list:array<ObjectData>;
@group(0) @binding(2) var tile:sampler;
@group(1) @binding(0) var albedo:texture_2d<f32>;
@group(1) @binding(1) var normalMap:texture_2d<f32>;
@group(1) @binding(2) var roughnessMap:texture_2d<f32>;
@group(1) @binding(3) var metalnessMap:texture_2d<f32>;
@group(2) @binding(0) var occluders:texture_depth_2d;
@group(2) @binding(1) var compare:sampler_comparison;
@group(2) @binding(2) var market:texture_2d<f32>;
@group(2) @binding(3) var face:texture_2d<f32>;
@group(2) @binding(4) var people:texture_2d<f32>;
@group(2) @binding(5) var signs:texture_2d<f32>;
@group(3) @binding(0) var envSampler:sampler;
@group(3) @binding(1) var envMap:texture_2d<f32>;
struct Input {
 @location(0) pos:vec3f,@location(1) normal:vec3f,@location(2) paint:vec4f,
 @builtin(instance_index) id:u32
}
struct Vary {
 @builtin(position) pos:vec4f,@location(0) p:vec3f,@location(1) n:vec3f,
 @location(2) a:vec4f,@location(3) @interpolate(flat) id:u32
}
fn project(m:mat4x4f,p:vec4f)->vec4f{
 let c=m*p;
 return vec4f(c.xy,.5*(c.z+c.w),c.w);
}
@vertex fn vs(v:Input)->Vary{
 let item=list[v.id];let m=item.world;
 // Alpha-tested foliage receives subtle vertex wind. The same deformation is
 // mirrored in the shadow pass so leaves do not detach from their shadows.
 let phase=F.eye.w*1.35+v.pos.x*.17+v.pos.z*.11;
 let bend=select(0.,1.,item.props.x==6.);
 let local=v.pos+vec3f(sin(phase)*.042*bend*max(v.pos.y,0.),0.,cos(phase*.83)*.021*bend*max(v.pos.y,0.));
 let p=m*vec4f(local,1.);
 // Inverse transpose for rotated, nonuniformly scaled limb and prop matrices.
 let a=m[0].xyz;let b=m[1].xyz;let c=m[2].xyz;
 let n=mat3x3f(a/max(dot(a,a),1e-9),b/max(dot(b,b),1e-9),c/max(dot(c,c),1e-9))*v.normal;
 return Vary(project(F.vp,p),p.xyz,n,v.paint,v.id);
}
@vertex fn sunVS(v:Input)->Vary{
 let item=list[v.id];
 let phase=F.eye.w*1.35+v.pos.x*.17+v.pos.z*.11;
 let bend=select(0.,1.,item.props.x==6.);
 let local=v.pos+vec3f(sin(phase)*.042*bend*max(v.pos.y,0.),0.,cos(phase*.83)*.021*bend*max(v.pos.y,0.));
 let p=item.world*vec4f(local,1.);
 return Vary(project(F.light,p),p.xyz,v.normal,v.paint,v.id);
}
@fragment fn sunFS(o:Vary){
 let a=list[o.id].props.y;
 if(a>0.0 && textureSampleLevel(albedo,tile,o.a.xy,1.).a<a){discard;}
}
fn shade(p:vec3f,n:vec3f)->f32{
 let q=project(F.light,vec4f(p+.023*n,1.));
 let uv=q.xy*vec2f(.5,-.5)+.5;
 let edge=max(abs(q.x),abs(q.y));
 if(edge>=1. || q.z>1. || q.z<0.){return 1.;}
 var result=0.;
 let ndl=max(dot(normalize(n),normalize(F.sun.xyz)),0.);
 let bias=.00018+.00042*(1.-ndl);
 // Rotated Poisson taps soften foliage and prop shadows without the square
 // footprint of a fixed 3x3 kernel. The rotation changes over the ground so
 // the sample pattern does not repeat as a visible grid.
 let taps=array<vec2f,12>(
  vec2f(-.326,-.406),vec2f(-.840,-.074),vec2f(-.696,.457),
  vec2f(-.203,.621),vec2f(.962,-.195),vec2f(.473,-.480),
  vec2f(.519,.767),vec2f(.185,-.893),vec2f(.507,.064),
  vec2f(-.321,.893),vec2f(-.791,.190),vec2f(.821,.452));
 let angle=noise(p.xz*vec2f(.71,.93))*6.2831853;
 let cs=cos(angle);let sn=sin(angle);
 for(var i=0;i<12;i++){
  let tap=taps[i];
  let offset=vec2f(tap.x*cs-tap.y*sn,tap.x*sn+tap.y*cs)*.00078;
  result+=textureSampleCompareLevel(occluders,compare,uv+offset,q.z-bias);
 }
 return mix(result/12.,1.,smoothstep(.83,1.,edge));
}
fn envUV(v:vec3f)->vec2f{
 let d=normalize(v);
 return vec2f(atan2(d.z,d.x)*.15915494+.5,acos(clamp(d.y,-1.,1.))*.31830989);
}
fn noise(p:vec2f)->f32{
 let q=fract(vec3f(p.xyx)*.1031);
 let a=q+dot(q,q.zyx+33.33);
 return fract((a.x+a.y)*a.z);
}
fn valueNoise(p:vec2f)->f32{
 let cell=floor(p);let f=fract(p);let u=f*f*(vec2f(3.)-2.*f);
 let a=noise(cell);let b=noise(cell+vec2f(1.,0.));
 let c=noise(cell+vec2f(0.,1.));let d=noise(cell+vec2f(1.,1.));
 return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);
}
@fragment fn fs(o:Vary,@builtin(front_facing) front:bool)->@location(0) vec4f{
 let obj=list[o.id];let kind=i32(obj.props.x);
 let uv=o.a.xy*obj.props.zw;
 let V=normalize(F.eye.xyz-o.p);
 let L=F.sun.xyz;
 let d=length(F.eye.xyz-o.p);
 let rain=F.weather.x;let snow=F.weather.y;
 var n=normalize(o.n);
 if(dot(n,V)<0.){n=-n;}
 let dx=dpdx(uv);let dy=dpdy(uv);let px=dpdx(o.p);let py=dpdy(o.p);
 var tex=textureSampleGrad(albedo,tile,uv,dx,dy);
 if(tex.a<obj.props.y){discard;}
 var base=tex.rgb*obj.tint.rgb;
 var emit=obj.extra.rgb;
 var gloss=obj.extra.w;
 var trans=0.;
 if(kind==1){
   // Preserve the course panorama, then add a restrained atmospheric scattering
   // layer so the skyline and distant terrain sit in the same light as the road.
   let horizon=pow(clamp(1.-abs(V.y),0.,1.),3.2);
   let warm=select(vec3f(.78,.83,.91),vec3f(1.,.78,.55),F.weather.w==1.);
   let sky=mix(base,base*warm+horizon*vec3f(.105,.082,.061),.19+horizon*.31);
   let disc=max(dot(-V,L),0.);
   let halo=pow(disc,9.)*.11+pow(disc,24.)*.27+pow(disc,88.)*.62;
   let flare=vec3f(1.,.77,.54)*(halo+pow(disc,700.)*4.+smoothstep(.9997,.9999,disc)*10.);
   let haze=horizon*vec3f(.095,.105,.12)*(1.-F.weather.z);
   return vec4f((sky+flare+haze)*F.weather.z,1.);
 }
 if(kind==2){
   let ripple=vec2f(sin(o.p.x*.73+F.eye.w)*cos(o.p.z*.21+F.eye.w),sin(o.p.z*.7+F.eye.w));
   n=normalize(vec3f(ripple.x*.12,1.,ripple.y*.15));
   base=mix(vec3f(.018,.16,.21),vec3f(.19,.44,.46),pow(1.-max(dot(n,V),0.),3.));
   gloss=.79;
 }else if(kind==3){
   let m=i32(o.a.w+.5);base=o.a.xyz;
   if(m==10){
    let u=uv*.98+.01;let ratio=select(.5,.23,o.a.z>=4.);
    let coord=vec2f(u.x*.5,u.y*ratio)+vec2f(o.a.z%2.,floor(o.a.z*.5)%2.)*.5;
    base=textureSampleGrad(market,tile,coord,dx*.5,dy*.5).rgb;
    base*=.93-.37*pow(abs(2.*u.x-1.),6.);
   }else if(m==11){
    base=textureSampleGrad(face,tile,uv,dx,dy).rgb;emit=base*.18;
   }else if(m==13){
    base=select(textureSampleGrad(people,tile,uv,dx,dy).rgb,vec3f(.026,.021,.017),o.a.z>.5);
   }else if(m==5){
    base=textureSampleGrad(signs,tile,vec2f(select(1.-uv.x,uv.x,front),(uv.y*.95+.025+o.a.z)/8.),dx,dy).rgb;
   }else if(m==14 || m==3){emit=base*1.8;}
   else if(m==1||m==8){base*=.81+.28*noise(floor(o.p.xy*95.+o.p.z*125.));}
 }else if(kind==4||kind==5){
   let t=normalize(px*dy.y-py*dx.y);let b=normalize(py*dx.x-px*dy.x);
   let bump=textureSampleGrad(normalMap,tile,uv,dx,dy).xyz*2.-1.;
   let weight=select(.54,.23,kind==4);
   n=normalize(n+weight*(t*bump.x+b*bump.y)*sign(dx.x*dy.y-dy.x*dx.y));
   if(kind==4){
    let e=abs(uv.x-1.);
    let wear=valueNoise(o.p.xz*vec2f(.31,.12));
    let grain=valueNoise(o.p.xz*vec2f(2.7,1.9));
    let dust=.94+.055*sin(e*43.)+.045*cos(e*29.+uv.y*.7);
    base*=dust*(.965+.07*(grain-.5))*(1.-.49*rain)*(1.-.43*smoothstep(.78,1.,e));
    // Rain gathers in shallow irregular patches; their lower roughness creates
    // broken, road-aligned highlights instead of a uniform plastic wet sheen.
    let puddle=smoothstep(.56,.82,wear)*rain;
    base=mix(base,base*vec3f(.69,.78,.83),puddle*.24);
    base=mix(base,vec3f(.58,.66,.74),snow*smoothstep(.61,.97,e+.08*noise(floor(o.p.xz*7.))));
    gloss=mix(.19,.91,rain*(.52+puddle*.38));
   }else{
    let stoneGrain=valueNoise(o.p.xz*vec2f(.47,.63));
    base*=.94+.12*stoneGrain;
   }
 }else if(kind==6){
   trans=.46*max(dot(-L,n),0.);base=mix(base,vec3f(.76,.82,.85),snow*.45);
 }
 let sh=shade(o.p,n);
 let roughTex=textureSampleGrad(roughnessMap,tile,uv,dx,dy).g;
 let metalTex=textureSampleGrad(metalnessMap,tile,uv,dx,dy).b;
 let metalness=clamp(obj.surface.x*metalTex,0.,1.);
 let nl=max(0.,dot(n,L));
 let nv=max(0.001,dot(n,V));
 let H=normalize(V+L);
 let nh=max(0.,dot(n,H));
 let vh=max(0.,dot(V,H));
 let daylight=select(vec3f(1.,.86,.73),vec3f(1.48,.93,.46),F.weather.w==1.);let light=F.sun.w*daylight;
 // GGX/Trowbridge-Reitz microfacet BRDF with Schlick Fresnel and Smith masking.
 let wetRoad=select(0.,rain,kind==4);
 let rough=clamp((.82-.78*gloss)*obj.surface.y*roughTex*(1.-.24*wetRoad),.045,.98);
 let alpha=rough*rough;
 let alpha2=alpha*alpha;
 let denom=nh*nh*(alpha2-1.)+1.;
 let distribution=alpha2/max(3.14159265*denom*denom,.0001);
 let k=pow(rough+1.,2.)*.125;
 let gv=nv/(nv*(1.-k)+k);
 let gl=nl/(nl*(1.-k)+k);
 let F0=mix(vec3f(.04),base,metalness);
 let Fv=F0+(vec3f(1.)-F0)*pow(1.-vh,5.);
 let specular=distribution*gv*gl*Fv/max(4.*nv*max(nl,.001),.001);
 let fres=pow(1.-clamp(nv,0.,1.),4.);
 if(F.weather.w==2. && kind==5){base*=vec3f(1.46,.84,.56);}
 if(F.weather.w==3. && kind==6){base*=vec3f(.65,1.15,.72);}
 let diffuseColor=base*(1.-metalness)*(vec3f(1.)-Fv);
 let R=reflect(-V,n);
 let irradiance=textureSampleLevel(envMap,envSampler,envUV(n),5.).rgb;
 let reflected=textureSampleLevel(envMap,envSampler,envUV(R),rough*8.).rgb;
 let ambient=irradiance*(1.-.18*rain)*(1.-.12*snow);
 // Thin foliage transmits warm sunlight through the leaf instead of
 // shading like opaque plastic; this is especially visible against the sun.
 let leafTransmission=base*vec3f(.98,1.12,.55)*trans*light*sh*.24;
 var col=base*ambient*(1.-metalness)+diffuseColor*.3183099*nl*light*sh+leafTransmission;
 // Split-sum GGX environment BRDF (Epic/Filament approximation). The
 // roughness-prefiltered panorama supplies radiance; this fit supplies the
 // view-dependent Fresnel/visibility term instead of a hand-tuned reflection.
 let brdf=rough*vec4f(-1.,-.0275,-.572,.022)+vec4f(1.,.0425,1.04,-.04);
 let a004=min(brdf.x*brdf.x,exp2(-9.28*nv))*brdf.x+brdf.y;
 let envAB=vec2f(-1.04,1.04)*a004+brdf.zw;
 let envSpecular=reflected*(F0*envAB.x+vec3f(envAB.y));
 let coatFresnel=.04+.96*pow(1.-nv,5.);
 let coatEnv=textureSampleLevel(envMap,envSampler,envUV(R),1.25).rgb;
 let wetCoat=coatEnv*coatFresnel*wetRoad*.24;
 col+=specular*nl*light*sh+envSpecular+wetCoat + gloss*.08*fres*vec3f(.68,.8,.96)+emit;
 if(kind==4){col+=vec3f(.09,.095,.10)*fres;}
 if(F.weather.w==1.){col+=vec3f(1.,.62,.27)*pow(max(0.,dot(-V,L)),12.)*.14*sh;}
 // Height-aware aerial perspective: distant objects fade toward the lit
 // horizon instead of disappearing into a flat, uniform fog colour.
 let horizonLift=pow(clamp(1.-abs(V.y),0.,1.),2.);
 let mist=1.-exp(-pow(d*F.mist.w,2.)*(.82+.24*horizonLift));
 let sunScatter=pow(max(dot(V,-L),0.),5.)*mist*.075;
 let hazeColour=mix(F.mist.rgb,F.mist.rgb*vec3f(1.12,1.045,.91),horizonLift*.42);
 col=mix(col,hazeColour,mist);
 col+=sunScatter*vec3f(1.,.73,.48);
 return vec4f(col,obj.tint.a*tex.a);
}`;
const gradeShader=`struct Frame {
  vp:mat4x4f, light:mat4x4f, eye:vec4f, sun:vec4f,
  mist:vec4f, weather:vec4f, screen:vec4f, beam:vec4f
}

@group(0) @binding(0) var<uniform> F:Frame;
@group(0) @binding(1) var s:sampler;
@group(0) @binding(2) var image:texture_2d<f32>;
@group(0) @binding(3) var depth:texture_depth_2d;
@vertex fn tri(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 return vec4f(f32(i&1u)*4.-1.,f32(i&2u)*2.-1.,0.,1.);
}
fn sampleZ(p:vec2f)->f32{
 let idx=clamp(vec2i(p),vec2i(0),vec2i(F.screen.xy)-1);
 return .071/max(1.-textureLoad(depth,idx,0),.00002);
}
fn noise(p:vec2f)->f32{
 let q=fract(vec3f(p.xyx)*.1031);
 let a=q+dot(q,q.zyx+33.33);
 return fract((a.x+a.y)*a.z);
}
@fragment fn finish(@builtin(position) p:vec4f)->@location(0) vec4f{
 let uv=p.xy/F.screen.xy;let ray=uv-vec2f(.5,.55);
 let z=sampleZ(p.xy);
 let blur=ray*F.screen.z*smoothstep(.13,.55,length(ray*vec2f(1.,.64)))*smoothstep(2.,5.,z);
 let beam=F.beam.xy-uv;
 var light=vec3f(0.);var c=vec3f(0.);var ao=0.;var samples=0.;
 let taps=i32(clamp(round(3.+5.*clamp(F.screen.w,0.,1.)),3.,8.));
 for(var j=0;j<8;j++){
   if(j>=taps){continue;}
   let i=f32(j);samples+=1.;let a=i*2.39996;
   let dist=clamp(.14*F.screen.y/z,2.,15.)*(.23+.11*i);
   let h=z-sampleZ(p.xy+vec2f(sin(a),cos(a))*dist);
   ao+=smoothstep(.025,.17,h)*(1.-smoothstep(.22,1.1,h));
   c+=textureSampleLevel(image,s,uv-blur*(i/7.-.28),0.).rgb;
   light+=max(vec3f(0.),textureSampleLevel(image,s,uv+beam*.028*i,0.).rgb-.84);
 }
 c/=max(samples,1.);c*=1.-.076*ao/max(samples/8.,.375);
 // Resolve high-contrast boundaries in the slow centre of the frame.
 let pixel=vec2f(.67)/F.screen.xy;
 let side=textureSampleLevel(image,s,uv+pixel,0.).rgb+textureSampleLevel(image,s,uv-pixel,0.).rgb+
          textureSampleLevel(image,s,uv+vec2f(pixel.x,-pixel.y),0.).rgb+textureSampleLevel(image,s,uv+vec2f(-pixel.x,pixel.y),0.).rgb;
 c=mix(c,side*.25,.46*(1.-smoothstep(.002,.012,length(blur))));
 let radial=exp(-4.*length(beam*vec2f(F.screen.x/F.screen.y,1.)))*F.weather.z;
 c+=radial*(light*.056+vec3f(.112,.084,.052));
 c*=1.13-.42*dot(ray,ray);
 c=mix(vec3f(dot(c,vec3f(.22,.68,.1))),c,.91);
 let snow=F.weather.y;
 for(var i=1;i<3;i++){
   let k=f32(i);
   var pos=vec2f(p.x+.16*p.y+sin(F.eye.w*.7)*snow*36.,p.y-F.eye.w*mix(665.,96.,snow))*k/54.;
   let cell=floor(pos);
   let d=fract(pos)-vec2f(noise(cell),noise(cell+71.));
   let sz=mix(vec2f(65.,4.),vec2f(24.),snow);
   c+=vec3f(.83,.92,1.)*max(F.weather.x,snow)*max(0.,1.-length(d*sz))*.77;
 }
 // Low Sun's fitted ACES transform: a wide-gamut input matrix, rational
 // shoulder/toe curve, and output matrix retain warm highlight colour.
 let m1=mat3x3f(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777);
 let m2=mat3x3f(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
 let wide=m1*(c*1.06);
 let mapped=(wide*(wide+.0245786)-.000090537)/(wide*(.983729*wide+.4329510)+.238081);
 c=clamp(m2*mapped,vec3f(0.),vec3f(1.));
 // Match the reference's sRGB transfer curve rather than a generic gamma.
 // A restrained lens vignette and fine grain preserve texture without
 // obscuring the racing line or HUD.
 let vignette=1.-.105*smoothstep(.22,.86,length(ray*vec2f(F.screen.x/F.screen.y,1.)));
 let grain=(noise(p.xy+vec2f(F.eye.w*37.,F.eye.w*19.))-.5)*.012;
 c=max(c*vignette+grain,vec3f(0.));
 let srgb=select(1.055*pow(c,vec3f(1./2.4))-.055,c*12.92,c<vec3f(.0031308));
 return vec4f(srgb,1.);
}`;
