(async()=>{const L=require("./lib");const s=await L.serve(8101);const b=await L.launch();const p=await L.phone(b,"a");await p.goto("http://127.0.0.1:8101/golf/");await p.waitForTimeout(600);await p.screenshot({path:"/tmp/s_home.png"});
await p.tap("#soloBtn");await p.waitForTimeout(500);
await p.screenshot({path:"/tmp/s_h1.png"});
for(const i of[1,2]){await p.evaluate(i=>{const g=JSON.parse(localStorage["pier-putt"]);g.game.hole=i;g.game.scores=[2,3].slice(0,i);g.game.x=null;g.game.y=null;g.game.strokes=0;window.__g=JSON.stringify(g);},i);const st=await p.evaluate(()=>window.__g);await p.addInitScript(s=>{localStorage["pier-putt"]=s},st);await p.reload();await p.waitForTimeout(700);
 if(i==1){p.beforeRelease=()=>p.screenshot({path:"/tmp/s_aim.png"});await p.drag(10,120);p.beforeRelease=null;}else await p.screenshot({path:"/tmp/s_h3.png"});}
console.log(p.errs,await p.st());await b.close();s.close();})().catch(e=>{console.error(e);process.exit(1)});
