// Balls that knock into each other, and chosen balls, between two phones. node knock.js [room] : on relays, or on the Claude page's stand-in
(async()=>{setTimeout(()=>{console.log("TIMEOUT");process.exit(2)},110000);const ROOM=process.argv[2]==="room";if(ROOM)process.env.ROOT="../claude";const L=require("./lib"),port=8400+(Math.random()*90|0);let pass=0,fail=0;const ok=(c,m,x)=>{c?pass++:fail++;console.log((c?"PASS ":"FAIL ")+m,c?"":JSON.stringify(x)||"");};
if(!ROOM){const{spawn}=require("child_process"),mq=spawn("/usr/sbin/mosquitto",["-c",__dirname+"/mosq.conf"],{stdio:"ignore"});process.on("exit",()=>mq.kill());await new Promise(r=>setTimeout(r,500));}
await L.serve(port,!ROOM);const b=await L.launch(),U=`http://127.0.0.1:${port}/golf/`;const phone=ROOM?require("./roomstub")(b,L).phone:(n)=>L.phone(b,n);
const stars=(p,ball)=>p.evaluate(ball=>{},ball);const A=await phone("Ben","u_a"),B=await phone("Sam","u_b");
await A.goto(U);await A.tap("#friendsBtn");await A.tap("#onlineBtn");await A.fill("#nameIn","Ben");await A.tap("#hostBtn");await A.waitForSelector("#goBtn:not([disabled])");const code=await A.textContent("#codeOut");
ok(await A.getAttribute("#bumpOff","aria-checked")==="true","balls pass through each other unless someone picks otherwise");
await B.goto(U);await B.tap("#friendsBtn");await B.tap("#onlineBtn");await B.fill("#nameIn","Sam");await B.fill("#codeIn",code);await B.tap("#joinBtn");await B.waitForSelector("#goBtn",{timeout:9000});
await A.tap("#bumpOn");await B.waitForFunction(()=>document.querySelector("#bumpOn")?.getAttribute("aria-checked")==="true",null,{timeout:4000}).catch(()=>{});ok(await B.getAttribute("#bumpOn","aria-checked")==="true","the choice shows on the other phone");
// a ball won in the past, then chosen in the lobby
await A.evaluate(()=>{for(const h of PP.HOLES.slice(0,12))PP.game.prefs.holes[h.id]=1;});await A.tap("#lobbyBall");await A.locator(".ballc").nth(5).tap();await A.waitForTimeout(300);await A.screenshot({path:"/tmp/s/kn_balls.png"});await A.tap("#ballsDone");ok(await A.isVisible("#goBtn"),"Done goes back to the lobby");await A.screenshot({path:"/tmp/s/kn_lobby.png"});
const seen=(p,n)=>p.waitForFunction(n=>[...PP.game.net.players.values()][0].ball===n,n,{timeout:4000}).then(()=>1,()=>0);ok(await seen(B,"ladybird"),"the ball chosen in the lobby reaches the other phone");
await A.tap("#goBtn");await B.waitForFunction(()=>PP.game.S.phase==="play");await A.waitForFunction(()=>PP.game.scene.introT<=0);
await A.tap("#menuBtn");await A.tap("#menuBall");await A.locator(".ballc").nth(2).tap();await A.tap("#ballsDone");ok(await seen(B,"beach"),"changing it in the middle of a hole reaches the other phone too");ok(await A.evaluate(()=>PP.game.S.phase==="play"&&!PP.game.sheet),"and the game goes on");
// put the balls where the test wants them: Sam's at rest up the lane, Ben's below it
const put=(p,x,y,k=1)=>p.evaluate(([x,y,k])=>{const g=PP.game,b=g.ball;b.x=b.sx=x;b.y=b.sy=y;b.vx=b.vy=0;b.state="rest";b.free=false;b.z=PP.heightAt(g.h,x,y,g.simT);g.S.strokes=k;g.card();},[x,y,k]);
const at=(p)=>p.evaluate(()=>{const g=PP.game,q=[...g.net.players.values()][0];return{x:g.ball.x,y:g.ball.y,st:g.ball.state,k:g.S.strokes,ph:g.S.phase,px:q.x,py:q.y,lucky:g.S.lucky,scores:g.S.scores,toast:document.querySelector("#toasts").textContent}});
const still=async()=>{for(const p of[A,B])await p.waitForFunction(()=>PP.game.ball.state!=="roll"&&PP.game.ball.state!=="splash",null,{timeout:15000});await A.waitForTimeout(700);};
const T=await A.evaluate(()=>PP.game.h.tee);await put(A,T[0],T[1]);await put(B,T[0],T[1]-130);await A.waitForTimeout(700);
// Sam is aiming when the ball is hit
const hold=(async()=>{const c=await B.aimAt(-Math.PI/2,.4);B.beforeRelease=()=>B.waitForTimeout(2200);await B.drag(c.dx,c.dy,10,c.x,c.y);B.beforeRelease=null;})();await B.waitForTimeout(400);
await A.putt(-Math.PI/2,.42);ok(await B.waitForSelector(".toast",{timeout:4000}).then(async e=>/Ben knocked your ball/.test(await e.textContent()),()=>0),"Sam is told whose ball it was");await hold;await still();let a=await at(A),c=await at(B);
ok(c.y<T[1]-170,"Sam's resting ball is knocked up the lane",c);ok(c.k===1,"it costs Sam no stroke, and the putt being aimed is called off",c);ok(a.y>c.y+20,"Ben's ball gives up its speed",{a,c});
ok(Math.hypot(a.px-c.x,a.py-c.y)<2&&Math.hypot(c.px-a.x,c.py-a.y)<2,"both phones agree where both balls stopped",{a,c});
for(const p of[A,B])await p.screenshot({path:`/tmp/s/kn_${p===A?"a":"b"}.png`});
// a ball that hasn't been putted yet is out of the way
await put(A,T[0],T[1]);await put(B,T[0],T[1]-130,0);await A.waitForTimeout(700);await A.putt(-Math.PI/2,.4);await still();c=await at(B);a=await at(A);ok(Math.abs(c.y-(T[1]-130))<1&&a.y<T[1]-160,"a ball still to be putted is not hit",{a,c});
// knocked into the cup: aim Ben's ball so that Sam's goes in
const cup=await A.evaluate(()=>PP.game.h.cup);await put(B,cup[0],cup[1]-45,3);await put(A,cup[0],cup[1]-95);await A.waitForTimeout(700);await A.putt(Math.PI/2,.24);await B.waitForFunction(()=>PP.game.S.phase==="holed",null,{timeout:8000}).catch(()=>{});await still();c=await at(B);a=await at(A);
ok(c.ph==="holed"&&c.scores[0]===3&&c.lucky,"Sam's ball is knocked in: it counts, with the strokes so far",{a,c});await B.waitForSelector("#nextBtn",{timeout:5000}).catch(()=>{});await B.screenshot({path:"/tmp/s/kn_in.png"});ok(/Knocked in!/.test(await B.textContent("#sheet")),"and the card says so");ok(await B.evaluate(()=>!PP.game.prefs.holes.slipway),"without winning stars for it");
ok(!A.errs.length&&!B.errs.length,"no page errors",[A.errs,B.errs]);console.log(pass,"passed",fail,"failed");process.exit(fail?1:0);})().catch(e=>{console.error(e.message.slice(0,400),e.stack.split("\n").filter(l=>/knock.js/.test(l))[0]);process.exit(1)});
