import {Mesh,paint,TAU} from './lane-geometry.js';
const FINISH=688;
export function streets(place,build){
 let state=1739;
 const rng=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296),pick=a=>a[Math.floor(a.length*rng())];
 const paintwork=['de9b62','89b6a1','ceb778','bc796b','edd39d','6bafa7','e4c3a8','c18e70','a4b7b9','c8c182','d68152'];
 const shutters=['18413a','255b54','334856','774638','106457','4f4638'],cloth=['a3223d','e38e21','fcde97','0c6776','285e45','d65537','ffe0c9'];
 const iron=paint('303432',2),stone=paint('988775',1),warm=paint('ffd694',3),void_='1f1d1b';
 for(let from=-48;from<800;from+=16){
  const m=new Mesh(),block=from/16;
  const box=(...p)=>m.box(...p),rod=(a,b,w,color=iron)=>m.tube(a,b,w,color,4);
  const span=(x,y,h,X,Y,H,sag,w,color)=>{
    let prev=[x,y,h];for(let i=1;i<=9;i++){let t=i/9,next=[x+t*(X-x),y+t*(Y-y),h+t*(H-h)-sag*4*t*(1-t)];rod(prev,next,w,color);prev=next}
  };
  for(const side of [-1,1]){
   m.transform=([x,y,z])=>place(from+y,side*x,z);
   for(let k=0;k<8;k++){
    box(5.41,k*2+1,.045,3.34,1.99,.16,paint('71685d',8));
    for(let e=0;e<3;e++)box(3.8,k*2+.335+e*.666,.068,.19,.65,.17,paint(e===1?'244360':'ada89a',1))
   }
   const X=5.18+rng()*.67,stories=2+Math.floor(rng()*3);
   for(let part=0;part<2;part++){
    const y=4+part*8,x=X+rng()*.43,H=stories*3.08+1.15+(part?.64:0),facade=paint(pick(paintwork),1),trim=paint(pick(['eed4a6','cebca0','b7a484','e0b78d']),1),shut=paint(pick(shutters),4);
    const lane=block%6===2&&part===1;
    if(lane){
     box(12,y,6,6,9,12,facade);box(8,y,.01,9,8,.14,stone);
     for(let i=0;i<4;i++)box(8.8,y,2.3+2.6*i,.45,8,.23,trim);
     continue
    }
    box(x+2.9,y,H/2-1,5.8,8.08,H+2,facade);
    box(x-.09,y,H,.34,8.2,.29,trim);box(x-.02,y,H+.34,.21,8,.44,facade);
    rod([x+1.27,y-2,H+.05],[x+1.27,y-2,H+1.36],.78,iron);
    if((block+part)%3===0){
     rod([x+2,y,H],[x+2,y,H+3.2],.031);
     for(let i=0;i<3;i++)rod([x+2,y-.56,H+2.95-.19*i],[x+2,y+.56,H+2.95-.19*i],.017)
    }
    // Angle returns into the alleys give the street wall thickness.
    for(const sgn of [-1,1]){
     const Y=y+sgn*4.05;
     for(let f=0;f<stories;f++){
      const z=.11+3.08*f;
      m.quad([x,Y,z],[x+5.8,Y,z],[x+5.8,Y,z+3.09],[x,Y,z+3.09],[4+(f+part+block)%4,0,0,10],true)
     }
    }
    const section=(block*2+part+2*(side+1));
    const tile=(section+Math.floor(block/2)+(side===1?2:0)+Math.floor(block/6))%4;
    const face=(Z,h,which,half)=>{
      const a=y+4.016*side,b=y-4.016*side,X=x-.048;
      m.quad([X,a,Z],[X,b,Z],[X,b,Z+h],[X,a,Z+h],[which+half*4,0,0,10],true)
    };
    face(.11,6.44,tile,0);
    // Projecting timber, aged metalwork, and deep cloth canopies cast real shadows.
    if(tile!==2&&rng()<.71){
      const col=pick(['794434','af926c','523d33','373a32','6e493a','776144']);
      const A=y-3.41,B=y+3.41,depth=.86+rng()*.52;
      for(let j=0;j<19;j++){
        const a=A+(B-A)*j/19,b=a+.361,Z=2.62+.04*Math.sin(j*2);
        m.quad([x-.08,a,3.21],[x-depth,a,Z],[x-depth,b,Z],[x-.08,b,3.21],paint(col,1));
        m.quad([x-depth,a,Z],[x-depth,a,Z-.14],[x-depth,b,Z-.15],[x-depth,b,Z],paint(col,1));
      }
      for(const a of [A,B])rod([x-.11,a,2.15],[x-depth,a,2.65],.023)
    }
    if(rng()>.68){
     const A=x-1.25,B=x-.16,Y=y-3.48;
     rod([x,Y,3.49],[A,Y,3.49],.023);
     box((A+B)*.5,Y,3.17,B-A,.095,.62,'37291d');
     m.quad([A,Y-.06,2.9],[B,Y-.06,2.9],[B,Y-.06,3.43],[A,Y-.06,3.43],[tile,0,0,5],true)
    }
    for(let fl=1;fl<stories;fl++){
     const z=fl*3.08+.36,bal=rng()>.53;
     if(fl>1)face(z,3.1,(tile+2)%4,1);
     box(x-.09,y,z,.34,8.07,.15,trim);
     if(bal){
      box(x-.44,y,z+.08,1.2,7.64,.18,trim);
      for(const h of [.26,.88,1.02])box(x-.99,y,z+h,.046,7.56,.045,iron);
      for(let j=0;j<31;j++)box(x-.99,y-3.75+j*.25,z+.58,.026,.026,.85,iron);
      for(let j=0;j<4;j++){const u=y-3.74+j*2.49;
       box(x-.82,u,z+1.5,.18,.21,3.1,facade);box(x-.82,u,z+2.76,.36,.43,.18,trim)}
      if(rng()>.64){
       span(x-1.04,y-3.7,z+2.05,x-1.04,y+3.7,z+2.05,.21,.012,iron);
       for(let j=0;j<6;j++){
        const u=y-3.44+j*1.11,C=pick(cloth),ht=.5+rng()*.9,Z=z+1.85+.17*((u-y)/3.4)**2;
        for(let l=0;l<5;l++){
         const p=k=>[x-1.1+.065*Math.sin(k*3.6),u+k*.16,Z-.015*Math.sin(k)];
         const d=p=>[p[0]-.11,p[1]+.07,p[2]-ht];
         m.quad(p(l),p(l+1),d(p(l+1)),d(p(l)),C)
        }
       }
      }
     }
    }
    rod([x-.31,y+3.59,.1],[x-.31,y+3.59,H],.065,'535047');
    for(let i=0;i<3;i++)box(x-.28,y+3.54,1+i*2.4,.17,.19,.09,iron);
    if(rng()<.68){box(x-.46,y+1.34,5.42,.51,.84,.55,'cdc3a8');box(x-.725,y+1.34,5.42,.02,.68,.41,paint('595349',4))}
    // Rooftop water tanks, vent stacks and service pipes break up the repeated skyline.
    if(rng()<.42){
     const tx=x+4.28,ty=y+(rng()-.5)*4.8,tz=H+.34,steel=paint(pick(['42565b','53666a','465b64']),2);
     m.ell(tx,ty,tz,.58,.43,.58,steel,12,8);
     rod([tx,ty,tz-.32],[tx,ty,tz+.39],.035,iron);
     rod([tx-.43,ty,tz+.16],[tx+.43,ty,tz+.16],.022,trim);
     for(let q=0;q<3;q++)rod([tx-.36+q*.36,ty-.34,tz-.3],[tx-.36+q*.36,ty+.34,tz-.3],.018,iron);
    }
    if(rng()<.36){
     const vx=x+3.2,vy=y+(rng()-.5)*5;
     rod([vx,vy,H],[vx,vy,H+.88+rng()*.42],.075,stone);
     box(vx,vy,H+.92,.22,.22,.09,iron);
    }
   }
   // Lamp posts and sagging service wires.
   rod([4.17,.5,0],[4.17,.5,7.34],.079,iron);
   for(let j=0;j<5;j++)span(4.2+j*.075,.5,5.36+j*.4,4.2+j*.075,16.5,5.36+j*.4,.47+j*.14,.016,'221e19');
   if(block%2===0){rod([4.17,.5,5.14],[3,.5,5.44],.055);box(2.94,.5,5.37,.78,.31,.11,warm)}
   if(block%3===1){const X=4.58;
     box(X,7,.32,.6,.72,.39,paint('65472c',1));
     for(let r=0;r<4;r++)box(X,7,.18+.097*r,.62,.74,.025,iron);
     for(let i=0;i<12;i++)m.ell(X+rng()*.4-.2,6.76+rng()*.46,.54,.088,.09,.094,pick(['85391d','c68027','557336']),6,4)}
  }
  m.transform=([x,y,z])=>place(from+y,x,z);
  // Facade at the T-junction closes the start of the lane behind the rider.
  if(from===-48){
   box(0,1,6.5,18,2,14,paint('d48863',1));
   for(let level=0;level<2;level++){
    const h=6.52*level+.09;
    box(0,2.25,h,16,.67,.2,stone);
    for(let j=-1;j<2;j++){
     const x=7.51*j;
     m.quad([x+3.76,2.13,h],[x-3.76,2.13,h],[x-3.76,2.13,h+6.52],[x+3.76,2.13,h+6.52],[1+j+level,0,0,10],true)
    }
   }
  }
  span(-5,2,6,5,4,6.6,.93,.023,'211e17');
  if(block%9===0){
    span(-5,6,6.36,5,6,6.36,1.36,.02,'392619');
    for(let i=0;i<22;i++){let t=i/22,x=10*t-5,z=6.36-1.36*4*t*(1-t);
     m.quad([x,6,z],[x+.36,6,z+.43*(t-.5)],[x+.18,6.1,z-.48],[x+.15,6.1,z-.47],pick(cloth))}
  }
  if(from===16||from===272||from===FINISH){
   const y=from===688?0:10;
   m.quad([-3.55,y,4.26],[3.55,y,4.26],[3.55,y,5.33],[-3.55,y,5.33],[from===688?7:5,0,0,5],true);
   for(const z of [4.25,5.34])rod([-5.9,y,z],[5.9,y,z],.033)
  }
  if(from===688)for(let i=0;i<20;i++)for(let j=0;j<2;j++)box((i-9.5)*.37,4+j*.36,.049,.37,.36,.01,(i+j)%2?'22232a':'faf8de');
  build(m,from)
 }
}
export function shops(){
 const c=document.createElement('canvas');c.width=c.height=1024;
 const g=c.getContext('2d'),names=[
 ['চা ও জলখাবার','GALI  •  CHAI HOUSE','#a43322','#ffdf86'],
 ['মিষ্টি মুখ','MISHTI MUKH   /   SWEETS','#15433a','#ffedbf'],
 ['বই ঘর','BENGAL BOOKS','#264365','#f2eadd'],
 ['ফুল বাজার','FRESH FLOWERS','#972e41','#ffce5d'],
 ['বস্ত্রালয়','SEN & SONS   •   TEXTILES','#eda736','#37261c'],
 ['সোনাগাছি','SONAGACHI   •   KOLKATA','#074b43','#fcf3db'],
 ['সাইকেল ঘর','CYCLE REPAIRS','#1b354a','#f7c85b'],
 ['কলকাতা','RIDGEFALL  /  FINISH','#10222a','#dbff3e']
 ];
 for(let i=0;i<8;i++){const [bn,en,bg,ink]=names[i];g.save();g.translate(0,i*128);g.fillStyle=bg;g.fillRect(0,0,1024,128);
 g.strokeStyle=ink;g.lineWidth=3;g.strokeRect(12,9,1000,110);g.textAlign='center';g.fillStyle=ink;
 g.font='bold 69px "Nirmala UI", "Noto Sans Bengali", sans-serif';g.fillText(bn,274,87,486);
 g.font='bold 42px Arial';g.fillText(en,757,78,445);
 g.fillRect(521,26,3,76);g.restore()}
 return c
}
export function makeHead(){
 const m=new Mesh,skin=paint('b46a40',7),shade=paint('88462c',7),hair='22181a',b=(...p)=>m.ell(...p)
 b(0,.025,.018,.085,.086,.099,skin,20,14);
 for(const s of [-1,1]){
   b(.084*s,-.001,0,.014,.019,.03,skin);
   b(.077*s,.031,.018,.022,.062,.064,hair);
 }
 // Sculpt the nose, brow, cheekbones and chin into the portrait surface.
 const cols=40,rows=38,idx=m.v.length/12;
 const point=(u,v)=>{
   const a=(u-.5)*2.62,z=.061-v*.165;
   const bump=(x,y,w,h)=>Math.exp(-(((u-x)/w)**2+((v-y)/h)**2));
   const x=.091*Math.sin(a)*(1-.23*Math.max(0,(v-.61)/.39)**2);
   const bridge=.018*bump(.5,.345,.082,.21)+.022*bump(.5,.485,.13,.073);
   const y=.002-.115*Math.cos(a)-bridge-.007*bump(.5,.59,.32,.09)-.005*bump(.5,.84,.31,.085)
     +.008*(bump(.25,.22,.14,.061)+bump(.75,.22,.14,.061))+.028*v**10;
   return [x,y,z]
 };
 for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
   const u=i/cols,v=j/rows,p=point(u,v),normal=normalize3(cp(minus(point(u,v+.001),p),minus(point(u+.001,v),p)));
   m.v.push(...p,...normal,u,v,0,11,0,0);
   if(i&&j){let x=idx+i+j*(cols+1),y=x-cols-1;m.i.push(y-1,y,x,x,x-1,y-1)}
 }
 b(0,-.029,-.065,.068,.044,.038,shade,15,8);
 // Leheriya-inspired layers run in alternating diagonals around a folded crown.
 b(0,.007,.118,.151,.151,.102,'ba1c20',28,12);
 for(let i=0;i<8;i++){
   const r=.142+.014*Math.sin(Math.PI*i/8)-Math.max(i-5,0)*.016;
   const P=t=>[r*Math.sin(t),.008+r*Math.cos(t),.056+.016*i+(.033-.004*i)*Math.cos(t*2+.45)+.022*Math.sin(t+i*.49)+.005*Math.sin(3*t-i*.8)];
   const dye=['a92022','ef5621','ffab16','d92725','e43d17','ffc33c','ee5720','b21633'][i];
   for(let j=0;j<30;j++){const a=P(j*TAU/30),d=P((j+1)*TAU/30);m.tube(a,d,.023,dye,9);
    if(i%3===0)m.tube(plus(a,[0,0,.014]),plus(d,[0,0,.014]),.018,'ffbe33',6)
   }
 }
 b(.099,.094,.097,.069,.064,.068,'ee5b17',11,8,.3);
 for(let j=0;j<3;j++)b(.112+.017*j,.129,.004,.018,.023,.108-j*.013,j===1?'ffad14':'c9232b',8,6,.12);
 for(let i=0;i<m.v.length;i+=12){
  if(m.v[i+9]===0&&m.v[i+6]>.1){
   m.v[i+9]=12;
   m.v[i+6]*=.43;m.v[i+7]*=.3;m.v[i+8]*=.49
  }
  m.v[i]*=.87;m.v[i+1]*=.935;m.v[i+2]*=.955;
 }
 return m
}

import {plus,minus,unit as normalize3,cp} from './lane-geometry.js';