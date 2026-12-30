// Six balls let loose on every hole, knocking into each other: none may get stuck, lost or gain speed from nothing. MS per hole.
const{P}=require("./core");const[a,z]=[+process.argv[2]||1,+process.argv[3]||45],MS=+process.env.MS||700;let bad=0,hits=0;let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
for(let i=a;i<=z;i++){const h=P.HOLES[i-1],T0=Date.now();let n=0,wet=0,inn=0,lost=0,gain=0,long=0;while(Date.now()-T0<MS){const B=Array.from({length:6},()=>P.newBall(h));let t=r()*300;
 for(let k=0;k<6;k++){const b=B[(r()*6)|0];if(b.state==="rest")P.strike(b,r()*6.283,.1+r()*.9);else if(b.state==="loaded")P.fire(h,b,t);let u=0;for(;u<20*240;u++){t+=P.DT;for(const q of B){P.step(h,q,t);if(q.free&&q.state==="rest")q.free=false;if(q.state==="splash"){wet++;P.toSafe(h,q,t);}if(!isFinite(q.x+q.y+q.vx+q.vy))lost++;}
  for(let x=0;x<6;x++)for(let y=x+1;y<6;y++){const e=(q)=>q.vx*q.vx+q.vy*q.vy,E=e(B[x])+e(B[y]);if(P.knock(B[x],B[y])){n++;if(e(B[x])+e(B[y])>E*1.001+1)gain++;}}
  if(!B.some(q=>q.state==="roll"||q.state==="pipe"))break;}if(u>=20*240)long++;}
 for(const q of B)if(q.state!=="sunk"&&(!P.deckAt(h,q.x,q.y)&&!q.carried&&!(q.floe>=0)&&q.state==="rest"&&!P.onTurtle(h,q.x,q.y,t)))lost++;
 inn+=B.filter(q=>q.state==="sunk").length;}hits+=n;const p=lost||gain||long;if(p)bad++;console.log(String(i).padStart(2),h.name.padEnd(16),n,"knocks",wet,"wet",inn,"in",p?`PROBLEM lost ${lost} gain ${gain} long ${long}`:"");}
console.log(hits,"knocks,",bad,"holes with a problem");
