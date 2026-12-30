// node sd.js hole... : where the less exact player's strokes go (splash count, rest spots)
const C=require("./core"),{P}=C;for(const i of process.argv.slice(2).map(Number)){const h=P.HOLES[i-1],r=C.rng(5+i);for(let g=0;g<6;g++){const o=C.best;C.best=(...a)=>{const m=o(...a);m.t1+=(r()-.5)*.4;return m;};const x=C.play(h,r,45,.12);C.best=o;console.log(i,x.s,x.log.join(" "));}}
