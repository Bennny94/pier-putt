(async()=>{setTimeout(()=>{console.log('TIMEOUT');process.exit(2)},118000);const L=require("./lib"),{spawn}=require("child_process"),jsQR=require("jsqr"),{PNG}=require("pngjs");const D=jsQR.default||jsQR;
let pass=0,failn=0;const ok=(c,m,x)=>{c?pass++:failn++;console.log((c?"PASS ":"FAIL ")+m,c?"":JSON.stringify(x)||"");};
const mq=spawn("/usr/sbin/mosquitto",["-c",__dirname+"/mosq.conf"],{stdio:"ignore"});process.on("exit",()=>mq.kill());await new Promise(r=>setTimeout(r,500));
const s=await L.serve(8190);const b=await L.launch(),U="http://127.0.0.1:8190/golf/";
const A=await L.phone(b,"Ben"),B=await L.phone(b,"Sam"),C=await L.phone(b,"Kit");
await A.goto(U);await A.tap("#friendsBtn");await A.tap("#onlineBtn");await A.tap("#hostBtn");ok(await A.isVisible(".err"),"nickname is asked for");await A.fill("#nameIn","Ben");await A.tap("#hostBtn");
await A.waitForSelector("#goBtn:not([disabled])");const code=await A.textContent("#codeOut");
await A.waitForTimeout(500);const png=PNG.sync.read(await A.screenshot({path:"/tmp/m_lobby.png"}));const q=D(new Uint8ClampedArray(png.data),png.width,png.height);
ok(q&&q.data===U+"#"+code,"QR decoded from the screen gives the join link",{got:q&&q.data,code});
// B by the QR's link, C by typing a code (lower case)
await B.goto(q.data);ok((await B.inputValue("#codeIn"))===code,"QR link fills the code in");await B.fill("#nameIn","Sam");await B.tap("#joinBtn");await B.waitForSelector("#goBtn");
await C.goto(U);await C.tap("#friendsBtn");await C.tap("#onlineBtn");await C.fill("#nameIn","<b>Kit</b>");await C.fill("#codeIn",code.toLowerCase());await C.tap("#joinBtn");await C.waitForSelector("#goBtn");
await A.waitForFunction(()=>PP.game.net.players.size===2);await C.waitForTimeout(1200);
let a=await A.st(),bb=await B.st(),c=await C.st();ok(new Set([a.color,bb.color,c.color]).size===3,"three players, three ball colours",[a.color,bb.color,c.color]);ok(!(await A.$(".people b")),"names are shown as plain text");
await A.screenshot({path:"/tmp/m_lobby3.png"});
await A.tap("#goBtn");await Promise.all([B,C].map(p=>p.waitForFunction(()=>PP.game.S.phase==="play")));ok(true,"one tap on Tee off starts every phone");
// ferry/boom clock agree
const cl=await Promise.all([A,B].map(p=>p.evaluate(()=>PP.ferryX(PP.HOLES[1].ferry,Date.now()/1000))));ok(Math.abs(cl[0]-cl[1])<4,"ferry is in the same place on both phones",cl);
// live ball
await A.putt(-Math.PI/2,.35);let moved=0,prev=null;for(let i=0;i<14;i++){await B.waitForTimeout(100);const y=(await B.st()).pl.find(p=>p.n==="Ben").y;if(prev!==null&&Math.abs(y-prev)>1)moved++;prev=y;}
await A.waitForFunction(()=>PP.game.ball.state==="rest");await B.waitForTimeout(900);a=await A.st();bb=await B.st();const g=bb.pl.find(p=>p.n==="Ben");
ok(moved>=3,"Sam sees Ben's ball rolling",moved);ok(Math.hypot(g.x-a.b.x,g.y-a.b.y)<2,"and it stops in the same spot",{g,b:a.b});await B.screenshot({path:"/tmp/m_play.png"});
// play hole 1 together
await Promise.all([A,B].map(p=>L.playHole(p)));await A.waitForSelector("#nextBtn");await A.waitForTimeout(600);a=await A.st();bb=await B.st();ok(a.pl.find(p=>p.n==="Sam").s[0]===bb.scores[0],"scores reach the other phone");ok(/Kit.*still playing/.test(await A.textContent("#sheet")),"it says who is still playing",await A.textContent("#sheet"));
await A.tap(".cheer");await B.waitForSelector(".toast",{timeout:3000});ok(/Ben: Nice one!/.test(await B.textContent("#toasts")),"a cheer reaches the others",await B.textContent("#toasts"));await A.waitForTimeout(200);await A.screenshot({path:"/tmp/m_holed.png"});await B.screenshot({path:"/tmp/m_cheer.png"});
await Promise.all([A,B].map(p=>p.tap("#nextBtn")));
// B reloads mid-hole
await L.playHole(B,{max:1});const r0=await B.st();await B.reload();await B.waitForFunction(()=>PP.game.net&&PP.game.net.online&&PP.game.net.players.size===2,null,{timeout:9000});const r1=await B.st();ok(r1.hole===r0.hole&&r1.strokes===r0.strokes&&r1.scores[0]===r0.scores[0]&&r1.color===r0.color,"Sam reloads and carries on in the same place",{r0,r1});
await A.waitForTimeout(500);a=await A.st();ok(a.pl.length===2&&a.pl.filter(p=>p.n==="Sam").length===1,"no duplicate Sam after the reload",a.pl);
// C leaves
await C.tap("#menuBtn");await C.tap("#sheet .link");await A.waitForFunction(()=>PP.game.net.players.size===1,null,{timeout:5000});ok((await C.st()).phase==="home","Kit leaves and goes home; others drop Kit");
// relay outage: kill mosquitto and bring back
mq.kill();await A.waitForFunction(()=>!PP.game.net.online);ok(await A.isVisible("#net"),"shows Reconnecting when the relay drops");const s0=(await A.st()).strokes;await A.waitForFunction(()=>PP.game.ball.state==="rest"&&!PP.game.sheet);await A.putt(1.2,.2);await A.waitForTimeout(200);ok((await A.st()).strokes===s0+1,"can keep putting while offline");
const mq2=spawn("/usr/sbin/mosquitto",["-c",__dirname+"/mosq.conf"],{stdio:"ignore"});process.on("exit",()=>mq2.kill());await A.waitForFunction(()=>PP.game.net.online,null,{timeout:9000});await B.waitForFunction(()=>PP.game.net.online,null,{timeout:9000});
for(const p of[A,B]){await p.evaluate(()=>{const g=JSON.parse(localStorage["pier-putt"]);g.game.hole=8;g.game.strokes=0;g.game.phase="play";g.game.x=g.game.y=null;g.game.scores=[...g.game.scores.slice(0,1),3,3,3,3,3,3,3];sessionStorage.x=JSON.stringify(g);});await p.addInitScript(()=>{if(sessionStorage.x){localStorage["pier-putt"]=sessionStorage.x;sessionStorage.removeItem("x");}});await p.reload();await p.waitForFunction(()=>PP.game.net&&PP.game.net.online,null,{timeout:9000});}
await Promise.all([A,B].map(async p=>{for(let h=8;h<9;h++){await L.playHole(p);await p.waitForSelector("#nextBtn");await p.tap("#nextBtn");}}));
await A.waitForSelector("#againBtn:not([disabled])");await B.waitForSelector("#againBtn:not([disabled])");await B.waitForTimeout(400);
const [ta,tb]=[await A.textContent("#sheetTitle"),await B.textContent("#sheetTitle")];a=await A.st();bb=await B.st();const T=x=>x.reduce((p,q)=>p+q,0),x=T(a.scores),y=T(bb.scores);ok(x===y?/tie/.test(ta+tb):x<y?ta==="You win!"&&tb==="Ben wins!":tb==="You win!"&&ta==="Sam wins!","the right winner on both phones",{ta,tb,x,y});await A.screenshot({path:"/tmp/m_res.png"});
await B.tap("#againBtn");await A.waitForFunction(()=>PP.game.S.phase==="play"&&PP.game.S.round===2&&PP.game.S.hole===0,null,{timeout:4000});ok(true,"Play again restarts both phones");
// late joiner
await C.goto(U+"#"+code);await C.tap("#joinBtn");await C.waitForFunction(()=>PP.game.S.phase==="play",null,{timeout:6000});await A.waitForFunction(()=>PP.game.net.players.size===2);ok((await C.st()).hole===0&&(await C.st()).round===2,"a friend can join late");
await C.context().close();
const E=await L.phone(b,"x");await E.goto(U);await E.tap("#friendsBtn");await E.tap("#onlineBtn");await E.fill("#nameIn","Zed");await E.fill("#codeIn",code==="QQQQ"?"WWWW":"QQQQ");await E.tap("#joinBtn");await E.waitForSelector(".err:not([hidden])",{timeout:12000});ok(/No game found/.test(await E.textContent(".err")),"a wrong code is explained");
await A.waitForFunction(()=>![...PP.game.net.players.values()].every(p=>PP.game.net.here(p)),null,{timeout:16000});ok(true,"a phone that vanishes is marked away, and nobody waits for it");
const errs=[A,B,E].flatMap(p=>p.errs);ok(!errs.length,"no page errors",errs);console.log(pass,"passed",failn,"failed");process.exit(failn?1:0);})().catch(e=>{console.error(e.message,e.stack.split("\n").filter(l=>/multi.js|lib.js/.test(l))[0]);process.exit(1)});
