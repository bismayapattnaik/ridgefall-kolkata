// Dense, instanced 3D vegetation for Ridgefall's forest and coastal courses.
// Visual-only: it does not touch course collision, hazards, physics, or scoring.
export function addPhotorealWorld({T,scene,position,zone,quality={}}){
  if(zone!==1&&zone!==3)return {trees:0,clusters:0};
  const mobile=matchMedia('(pointer:coarse)').matches;
  const tier=quality.key||'high';
  const spacing=mobile?(tier==='low'?62:tier==='medium'?38:30):(tier==='low'?48:tier==='medium'?30:24);
  const broadleaf=zone===1;
  const count=mobile?(tier==='low'?2:4):(tier==='low'?3:tier==='medium'?4:7);
  let seed=9137+zone*173;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const helper=new T.Object3D();
  const sphere=new T.SphereGeometry(1,tier==='low'?10:14,tier==='low'?7:10);
  const trunkGeo=new T.CylinderGeometry(.78,1,1,10,2);
  const branchGeo=new T.CylinderGeometry(.52,1,1,7,1);
  const leafCanvas=document.createElement('canvas');
  leafCanvas.width=leafCanvas.height=512;
  const ctx=leafCanvas.getContext('2d');
  ctx.clearRect(0,0,512,512);
  for(let i=0;i<1550;i++){
    const x=rand()*512,y=rand()*512,w=2+rand()*7,h=5+rand()*13;
    const hue= broadleaf? 78+rand()*38 : 92+rand()*27;
    const light= broadleaf? 24+rand()*34 : 19+rand()*31;
    ctx.fillStyle='hsla('+hue+', '+(31+rand()*43)+'%, '+light+'%, '+(.52+rand()*.48)+')';
    ctx.beginPath();ctx.ellipse(x,y,w,h,rand()*Math.PI,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='rgba(34,48,22,.28)';ctx.lineWidth=.7;
    ctx.beginPath();ctx.moveTo(x,y+h*.8);ctx.lineTo(x,y-h*.8);ctx.stroke();
  }
  const leafMap=new T.CanvasTexture(leafCanvas);
  leafMap.colorSpace=T.SRGBColorSpace;
  leafMap.wrapS=leafMap.wrapT=T.RepeatWrapping;
  leafMap.anisotropy=quality.anisotropy||8;
  const leafColors=broadleaf?[0x75824a,0x899052,0x596e3e,0xa0a064,0x465c37]:[0x294a35,0x365b3d,0x486844,0x5a7546,0x203d31];
  const leafMats=leafColors.map(color=>new T.MeshStandardMaterial({
    color,map:leafMap,alphaTest:.18,side:T.DoubleSide,roughness:.94,metalness:0
  }));
  const barkCanvas=document.createElement('canvas');
  barkCanvas.width=256;barkCanvas.height=512;
  const barkCtx=barkCanvas.getContext('2d');
  const barkGrad=barkCtx.createLinearGradient(0,0,256,0);
  barkGrad.addColorStop(0,'#30231d');barkGrad.addColorStop(.23,'#76513a');
  barkGrad.addColorStop(.5,'#4b3428');barkGrad.addColorStop(.76,'#876044');barkGrad.addColorStop(1,'#2b211c');
  barkCtx.fillStyle=barkGrad;barkCtx.fillRect(0,0,256,512);
  for(let i=0;i<950;i++){
    const x=rand()*256,y=rand()*512;
    barkCtx.fillStyle=i%3?'rgba(19,13,10,.25)':'rgba(226,183,130,.22)';
    barkCtx.fillRect(x,y,.5+rand()*2,7+rand()*48);
  }
  const barkMap=new T.CanvasTexture(barkCanvas);barkMap.colorSpace=T.SRGBColorSpace;
  barkMap.wrapS=barkMap.wrapT=T.RepeatWrapping;barkMap.repeat.set(1,2);
  barkMap.anisotropy=quality.anisotropy||8;
  const barkMat=new T.MeshStandardMaterial({map:barkMap,color:0xb5a18b,roughness:.96,metalness:0});
  const trunks=[],branches=[],canopies=leafMats.map(()=>[]),leafCards=leafMats.map(()=>[]);
  const leafCardGeo=new T.PlaneGeometry(1,1);
  const treeStations=Math.ceil(1500/spacing);
  const total=Math.min(treeStations,Math.ceil((1500+100)/spacing));
  const addBranch=(a,b,r)=>{
    const delta=b.clone().sub(a),len=delta.length();
    helper.position.copy(a).add(b).multiplyScalar(.5);
    helper.quaternion.setFromUnitVectors(vec(0,1,0),delta.normalize());
    helper.scale.set(r,len,r);helper.updateMatrix();branches.push(helper.matrix.clone());
  };
  const addLeaf=(idx,at,scale,rotation)=>{
    helper.position.copy(at);helper.rotation.set(rotation[0],rotation[1],rotation[2]);
    helper.scale.set(scale[0],scale[1],scale[2]);helper.updateMatrix();
    canopies[idx].push(helper.matrix.clone());
    // Crossed alpha-tested cards fill gaps between rounded leaf clusters.
    // Their varied orientation catches direct sun and avoids smooth crowns.
    const cardCount=broadleaf?4:3;
    for(let card=0;card<cardCount;card++){
      helper.position.copy(at).add(vec((rand()-.5)*scale[0]*.72,(rand()-.5)*scale[1]*.5,(rand()-.5)*scale[2]*.72));
      helper.rotation.set(rotation[0]+(rand()-.5)*.9,rotation[1]+card*Math.PI*.5+(rand()-.5)*.65,rotation[2]+(rand()-.5)*.8);
      const spread=.58+rand()*.72;
      helper.scale.set(scale[0]*spread,scale[1]*(.72+rand()*.58),1);
      helper.updateMatrix();leafCards[idx].push(helper.matrix.clone());
    }
  };
  for(let i=0;i<total;i++){
    const s=-34+i*spacing+(rand()-.5)*spacing*.38;
    for(const side of [-1,1]){
      const u=side*(broadleaf?8.2+rand()*9.5:8.1+rand()*12.5);
      const base=position(s,u,-.62);
      const h=broadleaf?7.5+rand()*5.5:23+rand()*15;
      const radius=broadleaf?.20+rand()*.12:.17+rand()*.1;
      helper.position.copy(base).add(vec(0,h*.49,0));helper.rotation.set(0,rand()*Math.PI*2,0);
      helper.scale.set(radius*1.55,h,radius*1.55);helper.updateMatrix();trunks.push(helper.matrix.clone());
      const crown=base.clone().add(vec((rand()-.5)*.8,h*(broadleaf?.73:.91),0));
      const levels=broadleaf?(tier==='low'?2:3):(tier==='low'?4:tier==='medium'?5:6);
      for(let level=0;level<levels;level++){
        const t=(level+1)/(levels+1);
        const ringRadius=broadleaf?h*(.18+rand()*.13):h*(.27*(1-t)+.035);
        const y=h*(broadleaf?.48+t*.31:.34+t*.58);
        const limbs=broadleaf?3+Math.floor(rand()*(tier==='high'?2:1)):(tier==='low'?3:4);
        for(let limb=0;limb<limbs;limb++){
          const angle=limb/limbs*Math.PI*2+rand()*.42;
          const start=base.clone().add(vec(0,y-h*.11,0));
          const end=base.clone().add(vec(Math.cos(angle)*ringRadius,y+h*(broadleaf?.12:.025),Math.sin(angle)*ringRadius));
          addBranch(start,end,radius*(broadleaf?.42:.28));
          const leafCount=2;
          for(let q=0;q<leafCount;q++){
            const at=start.clone().lerp(end,.58+q*.28).add(vec(0,h*(broadleaf?.035:.02),0));
            const size=broadleaf?.95+rand()*.85:1.2+rand()*1.15;
            const idx=Math.floor(rand()*leafMats.length);
            addLeaf(idx,at,[size*(broadleaf?1.18:.78),size*(broadleaf?.72:1.48),size*(broadleaf?1.08:.78)],
              [rand()*.4-.2,angle+rand()*.5,rand()*.3-.15]);
          }
        }
      }
      if(broadleaf){
        for(let q=0;q<(tier==='low'?10:18);q++){
          const a=rand()*Math.PI*2,rad=h*(.12+rand()*.2);
          const at=crown.clone().add(vec(Math.cos(a)*rad,(rand()-.5)*h*.13,Math.sin(a)*rad));
          const size=1.45+rand()*1.65,idx=Math.floor(rand()*leafMats.length);
          addLeaf(idx,at,[size*1.22,size*.86,size*1.15],[rand()*.5,rand()*Math.PI,rand()*.4]);
        }
      }else{
        for(let q=0;q<(tier==='low'?2:4);q++){
          const a=rand()*Math.PI*2,rad=h*(.045+rand()*.085);
          const at=crown.clone().add(vec(Math.cos(a)*rad,(rand()-.5)*h*.08,Math.sin(a)*rad));
          const size=1.8+rand()*1.5,idx=Math.floor(rand()*leafMats.length);
          addLeaf(idx,at,[size*.85,size*1.8,size*.85],[rand()*.12,a,rand()*.12]);
        }
      }
    }
  }
  function addInstances(geometry,material,matrices){
    if(!matrices.length)return;
    const mesh=new T.InstancedMesh(geometry,material,matrices.length);
    matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));
    mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.frustumCulled=false;scene.add(mesh);
  }
  addInstances(trunkGeo,barkMat,trunks);
  addInstances(branchGeo,barkMat,branches);
  canopies.forEach((matrices,i)=>addInstances(sphere,leafMats[i],matrices));
  leafCards.forEach((matrices,i)=>addInstances(leafCardGeo,leafMats[i],matrices));
  // Low fern and scrub clusters visually bridge the gaps between trunks.
  const scrubGeo=new T.IcosahedronGeometry(1,2);
  const scrubMats=leafColors.slice(0,3).map(color=>new T.MeshStandardMaterial({color,roughness:1}));
  const scrub=scrubMats.map(()=>[]);
  for(let s=-30;s<1500;s+=spacing*.48){
    for(const side of [-1,1]){
      for(let n=0;n<count;n++){
        const u=side*(6.8+rand()*12),p=position(s+rand()*spacing*.45,u,.05);
        const size=.28+rand()*.82,idx=Math.floor(rand()*scrub.length);
        helper.position.copy(p);helper.rotation.set(rand(),rand()*Math.PI,rand());
        helper.scale.set(size*1.2,size*.62,size);helper.updateMatrix();scrub[idx].push(helper.matrix.clone());
      }
    }
  }
  scrub.forEach((matrices,i)=>addInstances(scrubGeo,scrubMats[i],matrices));
  return {trees:total*2,clusters:canopies.reduce((n,a)=>n+a.length,0),mobile};
}
