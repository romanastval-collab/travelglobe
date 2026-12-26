// Visual branch baseline: validate the published 401d comet paths, not the older 400 renderer.
import assert from 'node:assert/strict';
const {arc,nextComet}=await import(new URL('../js/sky401.js', import.meta.url).href);
for(const w of [320,375,390,393,414,430,440])for(const scale of [.35,.44,.459]){
 const r=w*scale;
 for(let n=0;n<3;n++){
   const {at,len}=arc(n,w/2,r+105,r);
   let behind=0,prev;
   for(let i=0;i<=500;i++){
    const [x,y]=at(i/500);if(prev)assert(Math.abs(Math.hypot(x-prev[0],y-prev[1])*500/len-1)<.01)
    assert(y>10);const clearance=Math.hypot(x-w/2,y-r-105)-r;
    if(clearance<1)behind++;
    if(n!==2)assert(clearance>5)
    prev=[x,y]
   }
   if(n===2)assert(behind>35 && behind<105)
 }
}
console.log('63 paths OK')
let seed=396, last=-1, counts=[0,0,0];
for(let i=0;i<100000;i++){
  seed=seed*16807%2147483647;
  const n=nextComet(last,seed/2147483647);
  assert.notEqual(n,last);counts[n]++;last=n;
}
console.log(counts);
counts.forEach((v,i)=>assert(Math.abs(v/100000-[.35,.45,.20][i])<.005));
