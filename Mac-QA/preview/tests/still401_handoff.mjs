// Run the actual stillIntro function with deterministic timers and DOM effects.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(new URL('../js/app.js',import.meta.url),'utf8');
const fn=src.slice(src.indexOf('async function stillIntro('),src.indexOf('\nasync function runIntro()'));
assert(fn.startsWith('async function stillIntro('));
function fixture({start=100,ready=0,skipAt=Infinity,failAt=Infinity,rafBlocked=false,origin=0}={}){
  let now=start,id=0,finished=false,result,over=false,preparedAt=null,skip;
  const q=new Map(),marks={},listeners=new Set(),animations=[];
  const schedule=(f,t)=>{q.set(++id,{f,t});return id};
  const cancel=i=>q.delete(i);
  function cls(initial=[]){const set=new Set(initial);return {add:(...vs)=>vs.forEach(v=>set.add(v)),remove:(...vs)=>vs.forEach(v=>set.delete(v)),contains:v=>set.has(v)}}
  function el(name,animationName){const effects=animationName?[{animationName,startTime:origin}]:[];
    return {name,style:{visibility:'',setProperty(){}},classList:cls(),effects,getAnimations(){return effects},querySelector(){return this},animate(_,opts){animations.push({name,t:now,duration:opts.duration})},remove(){this.removed=true}}}
  const root={classList:cls(['still388'])},body={classList:cls(['intro'])};
  const els={'#sheet':el('sheet','tlSoftIn'),'#tiles':el('tiles','tlSoftIn'),'#topbar':el('topbar','tlSoftIn'),'.lights':el('lights','tlSoftIn'),'#globe':el('globe'),'#fields':el('fields'),'#earth':el('earth')};
  els['#earth'].style.visibility='hidden'; // preserve pre-existing non-intro visibility
  const sp=el('splash','tlDarkOut'),globe={dirty:false};
  const context={performance:{now:()=>now,getEntriesByName:()=>[{startTime:origin}]},document:{documentElement:root,body},window:{addEventListener:(k)=>listeners.add(k),removeEventListener:k=>listeners.delete(k)},
    $:s=>els[s],globe,introLayout:null,applyGlobeLayout(){},drawMask(){},renderStats(){preparedAt=now},statsShown:false,appH:()=>852,sheet:{snaps:{peek:70}},
    MARK:n=>marks[n]=now,setTimeout:(f,ms)=>schedule(f,now+Math.max(0,ms)),clearTimeout:cancel,requestAnimationFrame:f=>schedule(()=>f(now),rafBlocked?Infinity:(Math.floor(now/16)+1)*16),cancelAnimationFrame:cancel};
  const run=vm.runInNewContext('('+fn+')',context);
  const skipped=new Promise(r=>skip=r);if(Number.isFinite(skipAt))schedule(skip,skipAt);if(Number.isFinite(failAt))schedule(()=>{over=true},failAt);
  const promise=run({sp,L:{cx:196,cy:426,baseR:175},endLon:10,finalLat:33,target:'peek',day:{done(){}},skipped,surfOk:()=>now>=ready,isOver:()=>over}).then(r=>{finished=true;result=r});
  async function advance(t){
    for(let i=0;i<10000;i++){await Promise.resolve();const next=[...q].filter(([,v])=>v.t<=t).sort((a,b)=>a[1].t-b[1].t||a[0]-b[0])[0];if(!next){now=t;break;}q.delete(next[0]);now=next[1].t;next[1].f();}
    for(let i=0;i<6;i++)await Promise.resolve();
  }
  return {advance,promise,marks,els,root,body,sp,animations,listeners,q,get preparedAt(){return preparedAt},get finished(){return finished},get result(){return result}};
}
const cases=[];
async function check(name,opts,fn){const x=fixture(opts);await fn(x);assert(x.finished,name+' must complete');await x.promise;assert(!x.root.classList.contains('still-wait-surface'),name+' controls unblocked');assert.equal(x.els['#globe'].style.visibility,'',name+' globe restored');assert.equal(x.els['#earth'].style.visibility,'hidden',name+' original hidden earth preserved');assert.equal(x.listeners.size,0,name+' listener removed');cases.push(name);}
await check('ready at start',{},async x=>{await x.advance(2899);assert.equal(x.preparedAt,null);await x.advance(2900);assert.equal(x.preparedAt,2900);await x.advance(3499);assert(!x.finished);await x.advance(3500);assert(x.sp.removed);assert.equal(x.els['#sheet'].effects[0].startTime,0)});
await check('early asynchronous fields', {ready:1500},async x=>{assert.equal(x.els['#globe'].style.visibility,'hidden');await x.advance(2000);assert(x.marks['intro-surface-visible']>=1500);assert(!x.root.classList.contains('still-wait-surface'));await x.advance(3500);assert.equal(x.preparedAt,2900);assert.equal(x.animations.length,0)});
await check('late fields hold controls', {ready:4200},async x=>{await x.advance(3500);assert(!x.finished);assert(x.root.classList.contains('still-wait-surface'));assert.equal(x.preparedAt,null);assert.equal(x.els['#globe'].style.visibility,'hidden');await x.advance(4400);let t=x.marks['intro-surface-visible'];assert(t>=4200);assert.equal(x.preparedAt,t);assert.equal(x.els['#sheet'].effects[0].startTime,t-3100);assert(!x.finished);await x.advance(t+400);assert(x.finished);assert.equal(x.animations.length,3)});
await check('unavailable fields bounded fallback', {ready:Infinity},async x=>{await x.advance(5599);assert(!x.finished);assert(x.root.classList.contains('still-wait-surface'));await x.advance(5600);assert.equal(x.marks['intro-surface-timeout'],5600);assert(!x.finished);await x.advance(6000);assert(x.finished)});
await check('skip during pending fields', {ready:Infinity,skipAt:1200},async x=>{await x.advance(1200);assert.equal(x.marks['intro-surface-skipped'],1200);assert(x.finished);assert.equal(x.animations.length,0);await x.advance(7000);assert(!x.marks['intro-surface-timeout'])});
await check('render-frame starvation uses hard timeout', {ready:200,rafBlocked:true},async x=>{await x.advance(6000);assert.equal(x.marks['intro-surface-timeout'],5600);assert(x.finished)});
await check('watchdog cancellation cleans visibility', {ready:Infinity,failAt:2000},async x=>{await x.advance(2100);assert(x.finished);assert.equal(x.result,true);assert(x.marks['intro-surface-cancel'])});
await check('app initialized after nominal end with fields ready', {start:4300},async x=>{await x.advance(4300);assert(x.finished);assert.equal(x.preparedAt,4300);assert.equal(x.els['#sheet'].effects[0].startTime,0)});
console.log(`${cases.length}/${cases.length} 401d still-intro handoff scenarios passed`);for(const name of cases)console.log('  OK',name);
