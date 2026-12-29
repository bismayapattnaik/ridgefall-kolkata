// Shared deterministic race interaction. All time values are simulation seconds.
export const stations=[84,192,304,412,538,645];
const sat=x=>Math.max(0,Math.min(1,x));
export function prepare(p){
 Object.assign(p,{spot:0,duckTimer:0,restB:0,duckWeight:0,pressB:false,warn:0,shot:null,stain:0,dodges:0})
}
export function paan(p,s,dt,button,feedback){
 if(p.spot===undefined)prepare(p);
 p.duckTimer=Math.max(0,p.duckTimer-dt);p.restB=Math.max(0,p.restB-dt);p.stain=Math.max(0,p.stain-dt);
 if(button&&!p.pressB&&!p.restB){p.duckTimer=1.94;p.restB=2.45}
 p.pressB=!!button;
 p.duckWeight=sat(Math.min((1.94-p.duckTimer)/.125,p.duckTimer/.21));p.duckWeight*=p.duckWeight*(3-2*p.duckWeight);
 const target=stations[p.spot],left=target-s,eta=left/Math.max(7,p.v);
 const side=p.spot%2?1:-1;
 p.warn=eta<=1.48&&left>0?side:0;
 if(!p.shot&&left>0&&eta<=.54)p.shot={s:target,u:p.u,side,range:left,f:0};
 if(p.shot)p.shot.f=sat(1-left/p.shot.range);
 if(left<=0){
  const safe=p.duckWeight>.4||p.shot&&Math.abs(p.shot.u-p.u)>1.42;
  if(safe){p.v=Math.min(38,p.v+1.6);p.dodges++}
  else {p.stain=.88;p.v=Math.max(6,p.v*.73)}
  p.spot++;p.shot=null;p.warn=0;
  feedback(safe?'CLEAN DODGE':'PAAN HIT',safe)
 }
}
export function alertPaan(p){
 const b=document.getElementById('betel');
 if(!b)return;
 const tag=p.warn?(p.duckWeight>.4?'STAY LOW':(p.warn<0?'↙ LEFT':'RIGHT ↘')+'  ·  PAAN    B   DUCK'):p.stain>0?'PAAN HIT  ·  −27%':'';
 if(b.textContent!==tag)b.textContent=tag;
 b.hidden=!tag;b.className=p.stain?'stained':p.duckWeight>.4?'safe':'';
 const d=document.getElementById('droplets');
 d.style.opacity=Math.min(1,p.stain*2);d.style.transform='translateY('+(1-p.stain)*4+'vh)';
}
export function panels(){
 const a=document.createElement('div');a.id='betel';a.hidden=true;a.setAttribute('role','status');document.body.appendChild(a);
 const d=document.createElement('div');d.id='droplets';d.style.opacity=0;
 for(let i=0;i<32;i++){
  const q=document.createElement('i'),x=Math.sin(i*431)*29,y=Math.cos(i*3.83)*24;
  q.style.cssText='left:'+(50+x)+'%;top:'+(45+y)+'%;width:'+(i%5===0?4.5:1+(i%3)*.7)+'vmin;transform:rotate('+i*26+'deg)';d.appendChild(q)
 }
 document.body.appendChild(d)
}