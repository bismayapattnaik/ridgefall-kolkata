import {paan,prepare} from './paan.js';
const chosen=Number(new URLSearchParams(location.search).get('map'));
export const zone=[1,2,3].includes(chosen)?chosen:0;
export const city=zone===0;
export const Coast=(()=>{
const {sin,cos,abs,max,min,sign,atan}=Math,cap=(v,a,b)=>min(b,max(a,v));
const length=city?688:1560,step=1/60;
const x=s=>city?14*sin(s/49)+6*sin(s/28)+3.7*sin(s/18):zone===2?24*sin(s/42)+9*sin(s/23+1.3)+11*sin(s/91):zone===3?18*sin(s/64)+10*sin(s/29+1.6)+4*sin(s/17):31*sin(s/75)+12*sin(s/38+.2)+6*sin(s/23+1.1),y=s=>city?-s*.015:-s*.105+1.6*sin(s/53);
const slope=s=>(x(s+.2)-x(s-.2))/.4;
const turn=s=>(atan(slope(s+3))-atan(slope(s-3)))/6;
const road=s=>Math.sqrt(1+slope(s)**2);
const hazards=[
 [118,-2,'gate'],[172,2.3,'rock'],[248,0,'gate'],[296,-3,'rock'],[334,2.6,'gate'],
 [428,-1.1,'oil'],[485,2.7,'rock'],[511,-2.8,'gate'],[611,.5,'gate'],[683,-3,'oil'],[723,2.3,'gate'],
 [808,-1,'rock'],[842,3,'gate'],[918,-2.1,'gate'],[970,1.4,'oil'],[1004,-3.5,'rock'],
 [1092,0,'gate'],[1152,2.4,'oil'],[1195,-2.9,'rock'],[1274,2.1,'gate'],[1305,-1.5,'gate'],
 [1378,2.2,'rock'],[1426,-2.7,'oil'],[1492,.15,'gate']
].map(([s,u,type])=>({s,u,type,w:type==='gate'?1.75:type==='oil'?1.6:1.26}));
if(city)hazards.splice(10);for(let i=0;i<(city?3:6);i++)hazards.push({s:385+i*341,u:i%2?2.55:-2.55,type:'car',w:1.43});
const enabled=(h,l)=>l>0||hazards.indexOf(h)%2===0;
const at=(h,t)=>h.s-(h.type==='car'?12*max(0,t):0);
function rider(i){return {duckWeight:0,i,s:0,u:i?1.1:-1.1,du:0,v:15,steer:0,slide:0,tuck:0,guard:0,cool:0,stun:0,flash:0,pass:0,blocks:0,kicks:0,kick:0,leg:1,kcd:0,latch:0,draft:false,msg:'',ttl:0,seen:[],pressed:0}}
function init(level=1){return {level,t:-3,p:[rider(0),rider(1)],win:-1}}
function say(p,msg){p.msg=msg;p.ttl=1.1}
function impact(p,reason){
 if(p.guard>0){say(p,'BLOCKED');p.blocks++;p.guard=0;p.v=min(36,p.v+1.5);return}
 p.v=max(6,p.v*(reason==='OIL'?.72:.43));p.flash=.54;p.stun=reason==='OIL'?.86:.37;
 p.du=p.u>0?-3:3;say(p,reason+'  /  −SPEED')
}
function tick(g,keys){
 if(g.win>=0)return;
 const dt=step;g.t+=dt;if(g.t<0)return;
 let finish=2;
 const lv=g.level;
 const riders=g.p.map(p=>({...p}));
 for(let p of g.p){
  let k=keys[p.i]||0,b=riders[1-p.i],last=p.s;
  for(let f of ['guard','cool','stun','flash','ttl','kick','kcd'])p[f]=max(0,p[f]-dt);
  if((k&16)&&!p.pressed&&!p.cool){p.guard=1.12;p.cool=[4,5.5,6.5][lv];say(p,'GUARD')}
  p.pressed=k&16;
  let steer=Number(!!(k&2))-Number(!!(k&1)),slide=!!(k&8),tuck=!!(k&4)&&!slide;
  p.slide+=(Number(slide)-p.slide)*.18;p.tuck+=(Number(tuck)-p.tuck)*.13;
  p.steer+=(steer-p.steer)*.128;
  p.draft=b.s>p.s+1.5&&b.s<p.s+16&&abs(b.u-p.u)<1.46;
  let accel=[3.65,4.7,6.1][lv]+(p.draft?1.6:0)+.44*sin(p.s/47)-p.v*p.v*(tuck?.00395:.0075)-(slide?10:0);
  p.v=cap(p.v+accel*dt,7,38);
  const drift=turn(p.s)*p.v*p.v*(slide?.035:[.105,.194,.253][lv]);
  const target=p.steer*(slide?10.6:8.2)*(p.stun?.18:1)-drift;
  p.du+=(target-p.du)*(slide?.185:.098);p.u+=p.du*dt;
  if(abs(p.u)>5.02){p.u=sign(p.u)*4.93;p.du=-sign(p.u)*3.4;
   if(!p.flash){impact(p,'RAIL');p.flash=.58}}
  p.s+=dt*p.v/road(p.s);
  hazards.forEach((h,j)=>{
   if(!enabled(h,lv))return;let d=at(h,g.t)-p.s;
   if(p.seen[j]||d>0||d< -3)return;
   p.seen[j]=1;let gap=abs(h.u-p.u)-h.w;
   if(gap<0)impact(p,h.type==='car'?'TRAFFIC':h.type.toUpperCase());
   else if(gap<.81){say(p,'CLOSE PASS  +3');p.pass++;p.v=min(38,p.v+3);p.cool=max(0,p.cool-.7)}
  });
  if(city)paan(p,p.s,dt,!!(k&64),(text,safe)=>{say(p,text);if(!safe)p.flash=.31});
  if(p.s>=length){
   let f=(length-last)/(p.s-last);
   if(Math.abs(f-finish)<1e-6)g.win=2;else if(f<finish){g.win=p.i;finish=f}
  }
 }
 const [a,b]=g.p;
 const hits=[];
 for(let p of g.p){
  const q=g.p[1-p.i],press=keys[p.i]&32;
  if(press&&!p.latch&&!p.stun&&!p.kcd&&!p.guard){
   p.kcd=2.1;p.leg=q.u>=p.u?1:-1;p.kick=.42;
   if(abs(p.s-q.s)<2.25&&abs(q.u-p.u)<2.55)hits.push(p);else say(p,'OUT OF REACH')
  }
  p.latch=press
 }
 if(hits.length===2){for(let p of hits){p.du=-p.leg*7;p.v*=.91;say(p,'CLASH')}}
 else if(hits.length){
  const p=hits[0],q=g.p[1-p.i],block=q.guard>0;
  const target=block?p:q;target.stun=.42;target.flash=.45;target.du=(block?-1:1)*p.leg*13;target.v*=.69;
  if(block){q.guard=0;q.blocks++;say(q,'COUNTER!');say(p,'KICK BLOCKED')}
  else{p.kicks++;say(q,'KICKED');say(p,'SIDE KICK')}
 }
 if(abs(a.s-b.s)<1.55&&abs(a.u-b.u)<.76){
  const n=a.u>b.u?1:-1;
  for(let p of g.p){
   let other=g.p[1-p.i];p.du=(p.i?-n:n)*(other.guard?9:3.2);
   p.u=cap(p.u+(p.i?-n:n)*.08,-5,5);
   if(!p.guard&&other.guard&&!p.stun){p.v*=.82;p.stun=.35;say(p,'BUMPED')}
  }
 }
}
return {enabled,tick,init,at,hazards,length,x,y,slope,turn,road,step,cap}
})();
