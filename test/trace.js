require("../src/js/physics.js");const P=globalThis.PP,h=P.HOLES[1],DT=P.DT;let seed=99;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
function shot(b,t,a,p){P.strike(b,a,p);while(b.state==="roll"){t+=DT;P.step(h,b,t);}return t;}
for(let g=0;g<14;g++){let b=P.newBall(h),t=rnd()*100,s=0,log=[];
 while(b.state!=="sunk"&&s<10){let best=null;for(let k=0;k<120;k++){const c={...b},a=rnd()*6.283,p=.1+rnd()*.9;shot(c,t,a,p);const w=c.state==="sunk"?-1e3:c.state==="splash"?1e4:Math.abs(c.y-96)+Math.abs(c.x-190);if(!best||w<best.w)best={w,a,p};}
 s++;t=shot(b,t,best.a+(rnd()-.5)*.05,best.p*(1+(rnd()-.5)*.06));log.push(`${b.x|0},${b.y|0}${b.state[0]}${b.carried?'F':''}`);if(b.state==="splash"){s++;P.toSafe(b);} }
 console.log(s,log.join(" "));}
