/* Model exact M12k stillIntro with explicit renderer receipts. Does not
 * simulate shaders, pixels, compositor, physical time or browser FPS. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const src=fs.readFileSync(path.join(process.argv[2],'js/app.js'),'utf8');
const body=src.slice(src.indexOf('async function stillIntro('),src.indexOf('\nasync function runIntro()'));
assert(body.startsWith('async function stillIntro('));
function fixture({start=100,ready=0,relief=0,skipAt=Infinity,failAt=Infinity,rafBlocked=false,origin=0,frameMode=false,controlled=false,verified=true,invalidUntil=0,failedGL=false}={}){
 let now=start,id=0,finished=false,result,error,over=false,preparedAt=null,skip;
 const q=new Map(),marks={},details={},listeners=new Set(),animations=[],receipts=[];
 const schedule=(f,t)=>{q.set(++id,{f,t});return id};
 const cancel=i=>q.delete(i);
 function cls(initial=[]){const set=new Set(initial);return {add:(...vs)=>vs.forEach(v=>set.add(v)),remove:(...vs)=>vs.forEach(v=>set.delete(v)),contains:v=>set.has(v)}}
 function el(name,animationName){
  const effects=animationName?[{animationName,startTime:origin}]:[];
  return {name,style:{visibility:'',setProperty(){}},classList:cls(),effects,getAnimations(){return effects},querySelector(){return this},animate(_,opts){animations.push({name,t:now,duration:opts.duration});return {finished:Promise.resolve()}},remove(){this.removed=true}}
 }
 const root=el('root'),bodyEl=el('body');root.classList.add('still388');bodyEl.classList.add('intro');
 const els={'#sheet':el('sheet','tlSoftIn'),'#tiles':el('tiles','tlSoftIn'),'#topbar':el('topbar','tlSoftIn'),'.lights':el('lights','tlSoftIn'),'#globe':el('globe'),'#fields':el('fields'),'#earth':el('earth')};
 els['#earth'].style.visibility='hidden';
 const sp=el('splash','tlDarkOut'),globe={dirty:false,_FG:true};
 const f={ok:!failedGL,ready:true,get tHL(){return now>=relief?{}:null},hlT0:relief,hlSettled:false,baseGen:[1,1],gen:1,m12jVerify:verified,m12jSize:false,m12iKick:false,m12iDisarm(){},m12jDisarm(){},m12jFrameSubmitted(_g,gate,full){receipts.push({time:now,full});return now>=invalidUntil&&gate===globe._m12FrameGate}};
 const context={
  URLSearchParams,location:{search:frameMode?'?m12frame=1&m12relief=1':'?m12relief=1'},
  navigator:{serviceWorker:{controller:controlled?{}:null}},
  performance:{now:()=>now,getEntriesByName:k=>k==='first-contentful-paint'?[{startTime:origin}]:[],mark:(n,o)=>{marks[n]=now;details[n]=o?.detail}},
  document:{documentElement:root,body:bodyEl},window:{_fields:f,addEventListener:k=>listeners.add(k),removeEventListener:k=>listeners.delete(k)},
  $:s=>els[s],globe,fields:()=>f,passMode:()=>true,isLight:()=>false,introLayout:null,applyGlobeLayout(){},drawMask(){},renderStats(){preparedAt=now},statsShown:false,appH:()=>852,sheet:{snaps:{peek:70}},
  MARK:n=>marks[n]=now,setTimeout:(fn,ms)=>schedule(fn,now+Math.max(0,ms)),clearTimeout:cancel,
  requestAnimationFrame:fn=>schedule(()=>fn(now),rafBlocked?Infinity:(Math.floor(now/16)+1)*16),cancelAnimationFrame:cancel
 };
 const run=vm.runInNewContext('('+body+')',context);
 const skipped=new Promise(r=>skip=r);if(Number.isFinite(skipAt))schedule(skip,skipAt);if(Number.isFinite(failAt))schedule(()=>{over=true},failAt);
 const promise=run({sp,L:{cx:196,cy:426,baseR:175},endLon:10,finalLat:33,target:'peek',day:{done(){}},skipped,surfOk:()=>now>=ready,isOver:()=>over}).then(r=>{finished=true;result=r},e=>{error=e;finished=true});
 // Fake the existing caller: ask canRender on each frame and invoke afterRender;
 // never claim a real renderer, and don't skip the actual readiness predicate.
 if(frameMode&&!controlled&&!rafBlocked){
  const render=()=>{if(finished)return;const gate=globe._m12FrameGate;if(gate?.canRender())gate.afterRender(!!f.tHL);schedule(render,now+16)};
  schedule(render,(Math.floor(start/16)+1)*16);
 }
 async function advance(t){
  for(let i=0;i<10000;i++){await Promise.resolve();if(error)throw error;
   const next=[...q].filter(([,v])=>v.t<=t).sort((a,b)=>a[1].t-b[1].t||a[0]-b[0])[0];
   if(!next){now=t;break;}q.delete(next[0]);now=next[1].t;next[1].f();
  }
  for(let i=0;i<8;i++)await Promise.resolve();if(error)throw error;
 }
 return {advance,promise,marks,details,els,root,body:bodyEl,sp,animations,listeners,globe,receipts,get preparedAt(){return preparedAt},get finished(){return finished},get result(){return result}};
}
(async()=>{
 const cases=[];
 async function check(name,opts,fn){const x=fixture(opts);await fn(x);assert(x.finished,name+' must complete');await x.promise;assert(!x.root.classList.contains('still-wait-surface'),name+' controls unblocked');assert.equal(x.els['#globe'].style.visibility,'',name+' globe restored');assert.equal(x.els['#earth'].style.visibility,'hidden',name+' original hidden earth preserved');assert.equal(x.listeners.size,0,name+' listener removed');assert.equal(x.globe._m12FrameGate??null,null);cases.push(name);console.log('PASS',name)}
 await check('ready at start',{},async x=>{await x.advance(2899);assert.equal(x.preparedAt,null);await x.advance(2900);assert.equal(x.preparedAt,2900);await x.advance(3499);assert(!x.finished);await x.advance(3500);assert(x.sp.removed);assert.equal(x.els['#sheet'].effects[0].startTime,0)});
 await check('early asynchronous fields', {ready:1500},async x=>{assert.equal(x.els['#globe'].style.visibility,'hidden');await x.advance(2000);assert(x.marks['intro-surface-visible']>=1500);assert(!x.root.classList.contains('still-wait-surface'));await x.advance(3500);assert.equal(x.preparedAt,2900);assert.equal(x.animations.length,0)});
 await check('late fields hold controls', {ready:4200},async x=>{await x.advance(3500);assert(!x.finished);assert(x.root.classList.contains('still-wait-surface'));assert.equal(x.preparedAt,null);assert.equal(x.els['#globe'].style.visibility,'hidden');await x.advance(4400);let t=x.marks['intro-surface-visible'];assert(t>=4200);assert.equal(x.preparedAt,t);assert.equal(x.els['#sheet'].effects[0].startTime,t-3100);assert(!x.finished);await x.advance(t+400);assert(x.finished);assert.equal(x.animations.length,3)});
 await check('unavailable fields bounded fallback', {ready:Infinity},async x=>{await x.advance(5599);assert(!x.finished);assert(x.root.classList.contains('still-wait-surface'));await x.advance(5600);assert.equal(x.marks['intro-surface-timeout'],5600);assert(!x.finished);await x.advance(6000);assert(x.finished)});
 await check('skip during pending fields', {ready:Infinity,skipAt:1200},async x=>{await x.advance(1200);assert.equal(x.marks['intro-surface-skipped'],1200);assert(x.finished);assert.equal(x.animations.length,0);await x.advance(7000);assert(!x.marks['intro-surface-timeout'])});
 await check('render-frame starvation uses hard timeout', {ready:200,rafBlocked:true},async x=>{await x.advance(6000);assert.equal(x.marks['intro-surface-timeout'],5600);assert(x.finished)});
 await check('watchdog cancellation cleans visibility', {ready:Infinity,failAt:2000},async x=>{await x.advance(2100);assert(x.finished);assert.equal(x.result,true);assert(x.marks['intro-surface-cancel'])});
 await check('app initialized after nominal end with fields ready', {start:4300},async x=>{await x.advance(4300);assert(x.finished);assert.equal(x.preparedAt,4300);assert.equal(x.els['#sheet'].effects[0].startTime,0)});
 await check('cold frame gate waits for full relief and real receipt', {frameMode:true,ready:300,relief:700,invalidUntil:900},async x=>{
   await x.advance(699);assert(!x.marks['intro-surface-visible']);await x.advance(899);assert(!x.marks['intro-surface-visible']);assert(x.receipts.length>0);
   await x.advance(1000);assert(x.details['w-m12b-ready-frame'].full);assert(x.marks['intro-surface-frame-ready']>=900);await x.advance(3500)
 });
 await check('cold relief deadline does not claim incomplete relief as full', {frameMode:true,ready:300,relief:Infinity},async x=>{
   await x.advance(3099);assert(!x.marks['intro-surface-visible']);await x.advance(3200);assert.equal(x.details['w-m12b-ready-frame'].full,false);assert(x.marks['intro-surface-frame-ready']>=3100);await x.advance(3600)
 });
 await check('controlled warm path uses original frame polling', {frameMode:true,controlled:true,ready:500,relief:600},async x=>{
   await x.advance(1000);assert(x.marks['intro-surface-visible']>=500);assert.equal(x.details['w-m12b-ready-frame'],undefined);await x.advance(3500)
 });
 await check('failed GL is not counted as full on frame gate', {frameMode:true,ready:300,relief:400,failedGL:true},async x=>{
   await x.advance(1000);assert.equal(x.details['w-m12b-ready-frame'].full,false);await x.advance(3500)
 });
 console.log(cases.length+'/'+cases.length+' exact-source handoff model scenarios passed (not device QA)');
})().catch(err=>{console.error(err);process.exitCode=1});
