// Non-index-shared patches let neighbouring materials keep sharp edges.
export const plus=(a,b)=>a.map((x,i)=>x+b[i]),minus=(a,b)=>a.map((x,i)=>x-b[i]),times=(a,k)=>a.map(x=>x*k),unit=a=>times(a,1/(Math.hypot(...a)||1)),cp=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const TAU=Math.PI*2;
const colors=new Map;
export function paint(hex,kind=0){if(typeof hex!=='string')return hex;let c=colors.get(hex);if(!c){c=[0,2,4].map(i=>(parseInt(hex.slice(i,i+2),16)/255)**2.2);colors.set(hex,c)}return [...c,kind]}
export class Mesh{
 constructor(){this.v=[];this.i=[];this.transform=p=>p}
 quad(a,b,c,d,color,uv=false){
 const P=[a,b,c,d].map(this.transform),N=unit(cp(minus(P[1],P[0]),minus(P[3],P[0]))),j=this.v.length/12;
 const opt=paint(color);
 for(let i=0;i<4;i++)this.v.push(...P[i],...N,...(uv?[+(i===1||i===2),+(i<2),opt[0],opt[3]]:opt),0,0);
 this.i.push(j,j+1,j+2,j,j+2,j+3)
 }
 box(x,y,z,w,h,d,color){
 const A=x-w/2,B=x+w/2,C=y-h/2,D=y+h/2,E=z-d/2,F=z+d/2;
 const a=[A,C,E],b=[B,C,E],c=[B,D,E],e=[A,D,E],f=[A,C,F],g=[B,C,F],j=[B,D,F],k=[A,D,F];
 this.quad(a,b,g,f,color);this.quad(b,c,j,g,color);this.quad(c,e,k,j,color);this.quad(e,a,f,k,color);this.quad(f,g,j,k,color);this.quad(e,c,b,a,color)
 }
 tube(a,b,r,color,n=5,r2=r){
 const u=unit(minus(b,a)),e=unit(cp(u,Math.abs(u[2])<.85?[0,0,1]:[1,0,0])),f=cp(e,u);
 const rim=i=>plus(times(e,Math.sin(i*TAU/n)),times(f,Math.cos(i*TAU/n)));
 for(let i=0;i<n;i++){const q=rim(i),p=rim(i+1);this.quad(plus(a,times(q,r)),plus(a,times(p,r)),plus(b,times(p,r2)),plus(b,times(q,r2)),color)}
 }
 ell(x,y,z,a,b,c,color,N=10,M=7,roll=0){
 const p=(i,j)=>{const v=(j/M-.5)*Math.PI,u=i/N*TAU,X=a*Math.cos(u)*Math.cos(v),Z=c*Math.sin(v);return [x+X*Math.cos(roll)-Z*Math.sin(roll),y+b*Math.sin(u)*Math.cos(v),z+Z*Math.cos(roll)+X*Math.sin(roll)]};
 for(let i=0;i<N;i++)for(let j=0;j<M;j++)this.quad(p(i,j),p(i+1,j),p(i+1,j+1),p(i,j+1),color)
 }
}