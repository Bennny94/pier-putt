// Lets go for real with the ball on each hole's lowest and side walls: launch speed must be the top speed.
(async()=>{setTimeout(()=>process.exit(2),50000);const L=require("./lib");await L.serve(8290);const b=await L.launch(),p=await L.phone(b,"r");await p.goto("http://127.0.0.1:8290/golf/");await p.tap("#soloBtn");
await p.evaluate(()=>{const o=PP.strike;PP.strike=(b,a,w)=>{o(b,a,w);window.V=[Math.hypot(b.vx,b.vy)/PP.VMAX,a];};});
for(const[x,y,ux,uy,m]of[[90,557,0,1,"bottom wall, pull down"],[48,300,-1,0,"left wall, pull left"],[312,300,1,0,"right wall, pull right"],[180,69,0,-1,"top wall, pull up"],[48,557,-.707,.707,"corner, pull to the corner"],[90,300,0,1,"short putt, 22px"]]){
 await p.waitForFunction(()=>PP.game.ball.state==="rest"||PP.game.ball.state==="roll");const[sx,sy]=await p.evaluate(([x,y])=>{const b=PP.game.ball;Object.assign(b,{x,y,sx:x,sy:y,vx:0,vy:0,state:"rest"});return PP.game.scene.toScreen(x,y)},[x,y]);
 const r=Math.min(ux>0?(390-sx)/ux:ux<0?-sx/ux:999,uy>0?(664-sy)/uy:uy<0?-sy/uy:999)-12,d=/short/.test(m)?22:Math.min(r,200);await p.evaluate(()=>window.V=null);await p.drag(ux*d,uy*d,20,sx,sy);await p.waitForFunction(()=>window.V);console.log(m,"-> speed",(100*(await p.evaluate(()=>V[0]))).toFixed(0)+"%");}
console.log(p.errs);process.exit(0)})()
