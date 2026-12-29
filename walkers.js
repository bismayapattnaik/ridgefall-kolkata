import {stations} from './paan.js';
// Surface of revolution in a local walking frame. Limb rings follow separate
// shoulder, elbow, knee and ankle pivots. The UVs refer to the cast texture sheet.
const sin=Math.sin,cos=Math.cos,TAU=Math.PI*2;
export function crowd(place,edge,limit=688){
 const people=[];
 for(let i=-2;i<limit/6.6+2;i++){
  let s=6.6*i+1.25*sin(i*638);
  if(stations.every(t=>Math.abs(t+5-s)>4))people.push([s,cos(i*7.72)>0?1:-1,(i+20)%4,-1])
 }
 stations.forEach((a,i)=>people.push([a+5,i%2?1:-1,i%3===1?0:2,i]));
 const v=new Float32Array(40000*12),idx=new Uint32Array(230000);
 return function frame(t,mid,riders){
  let n=0,k=0;
  function rings(origin,yaw,style,rows,px,wide,N=8,color=null){
   const C=cos(yaw),S=sin(yaw),cx=[165,472,779,1088][style];
   let start=n;
   for(let j=0;j<rows.length;j++){
    const [x,y,z,w,d,b]=rows[j],prev=rows[j-1]||rows[0],next=rows[j+1]||rows[j],nz=(prev[3]-next[3])/Math.max(.003,next[2]-prev[2]);
    for(let i=0;i<=N;i++){
     const a=i*TAU/N,ux=sin(a),uy=cos(a),X=x+w*ux,Y=y+d*uy,q=n*12;
     v[q]=origin[0]+X*C+Y*S;v[q+1]=origin[1]-X*S+Y*C;v[q+2]=origin[2]+z;
     v[q+3]=ux*C+uy*S;v[q+4]=-ux*S+uy*C;v[q+5]=nz;
     v[q+6]=color?color[0]:(cx+px-wide*ux)/1254;
     v[q+7]=color?color[1]:b/1254;
     v[q+8]=color?color[2]:uy<-.3&&b<226?1:0;v[q+9]=color?14:13;
     if(j&&i){let a=n-N-1;idx[k++]=a-1;idx[k++]=a;idx[k++]=n;idx[k++]=n;idx[k++]=n-1;idx[k++]=a-1}
     n++
    }
   }
  }
  for(const [base,side,id,attacker] of people){
   if(base<mid-22||base>mid+76)continue;
   const stride=t*1.08+base*.51,walking=attacker<0,s=base+(walking?2.45*sin(stride*.46):0);
   const foot=walking?sin(s*3.96+base)*cos(stride*.46):0;
   const focus=attacker>=0&&riders.some(p=>p.spot===attacker&&p.warn);
   const spit=attacker>=0?Math.max(0,...riders.map(p=>p.spot===attacker&&p.shot?Math.sin(Math.PI*Math.min(1,p.shot.f*3)):0)):0;
   const O=place(s,side*(edge+(walking?.72+.32*cos(base):.34)),.13);
   const yaw=walking?Math.PI/2*(1-Math.tanh(4*cos(stride*.46)))-side*.2:Math.PI+side*(focus?.52:1.21);
   const h=.84+Math.abs(foot)*.037,reach=spit*.09;
   const body=(rows,cx,w,N)=>rings(O,yaw,id,rows,cx,w,N);
   for(const sign of [-1,1]){
    const d=foot*sign,lift=Math.max(0,-d)*.07;
    const f=.28*d,z=.085+lift,ky=f*.52+.055;
    body([[sign*.115,f,z,.067,.074,1110],[sign*.11,ky,.43,.083,.092,862],[sign*.09,0,h,.096,.11,662]],sign*62,32);
    body([[sign*.115,f+.04,z-.072,.064,.128,1154],[sign*.115,f+.04,z-.022,.068,.135,1130],[sign*.115,f,z+.029,.045,.068,1106]],sign*66,32);
    const arm=-d*.21+(focus?.13:0);
    body([[sign*.235,arm+.05,h-.175,.023,.028,703],[sign*.239,arm+.04,h-.1,.039,.049,659],[sign*.232,arm*.51,h+.11,.05,.053,511],[sign*.224,arm*.24,h+.26,.067,.075,394],[sign*.185,0,h+.5,.069,.082,300]],sign*119,16)
   }
   if(id===1)body([[0,0,.087,.191,.166,1108],[0,.02,.44,.191,.149,847],[0,0,h,.18,.15,633]],0,89,12);
   body([[0,0,h-(id===3?.32:.046),.19,.14,id===3?825:625],[0,.01,h+.12,.178,.136,527],[0,.012,h+.374,.202,.13,364],[0,0,h+.486,.214,.116,291],[0,0,h+.555,.095,.083,250],[0,reach*.27,h+.612,.071,.079,229]],0,86,12);
   body([[0,reach,h+.57,.067,.085,226],[0,reach+.016,h+.64,.093,.115,191],[0,reach+.012,h+.734,.097,.113,136],[0,reach,h+.795,.077,.091,107],[0,reach,h+.821,.009,.014,96]],0,48,12)
   // A few commuters carry compact backpacks, adding a more varied street silhouette.
   if(walking&&Math.abs(Math.floor(base/6.6))%5===0){
    body([[0,-.105,h-.16,.105,.052,618],[0,-.139,h-.035,.119,.063,584],[0,-.118,h+.105,.092,.05,548]],0,74,8);
    for(const strap of [-1,1])body([[strap*.105,-.065,h-.12,.014,.024,612],[strap*.091,-.07,h+.035,.014,.022,575]],strap*12,12,6)
   }
  }
  for(const p of riders){
   const shot=p.shot;if(!shot)continue;
   for(let j=0;j<16;j++){
    const f=shot.f-.009*j;if(f<0)break;
    const u=shot.side*(edge+.34)*(1-f)+shot.u*f+.054*sin(13*j)*f;
    const z=1.63-.45*f+.67*f*(1-f)+.083*cos(j*13)*f;
    const origin=place(shot.s+5*(1-f)+.11*sin(j*17),u,z),r=j?.02+.012*sin(j*7):.075;
    rings(origin,0,0,[[0,0,-r,.006,.006],[0,0,0,r,r],[0,0,r,.006,.006]],0,0,6,[.75,.043,.007])
   }
  }
  return {v:v.subarray(0,n*12),i:idx.subarray(0,k)}
 }
}