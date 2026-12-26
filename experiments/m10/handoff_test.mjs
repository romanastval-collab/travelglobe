// Run actual exported stillIntro function under a deterministic DOM clock.
// Compare original A and optional C, including light fallback. No fake shader.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(process.argv[2],'utf8');
const fn=src.slice(src.indexOf('async function stillIntro('),src.indexOf('\nasync function runIntro()'));
assert(fn.startsWith('async function stillIntro('));
function fixture({start=100,ready=0,skipAt=Infinity,failAt=Infinity,rafBlocked=false,origin=0,variant='A',light=false}={}){
 let now=start,id=0,finished=false,result,over=false,preparedAt=null,skip;
 const q=new Map(),marks={},listeners=new Set(),animations=[],veils=[];
 const schedule=(f,t)=>{q.set(++id,{f,t});return id},cancel=i=>q.delete(i);
 function cls(initial=[]){const set=new Set(initial);return {add:(...vs)=>vs.forEach(v=>set.add(v)),remove:(...vs)=>vs.forEach(v=>set.delete(v)),contains:v=>set.has(v)}}
 function el(name,animationName){const effects=animationName?[{animationName,startTime:origin}]:[];
  return {name,style:{visibility:'',setProperty(){}},classList:cls(),effects,getAnimations(){return effects},querySelector(){return this},append(x){veils.push(x)},animate(_,opts){animations.push({name,t:now,duration:opts.duration});return {finished:new Promise(r=>schedule(r,now+opts.duration))}},remove(){this.removed=true}}}
 const root={classList:cls(['still388'])},body={classList:cls(['intro'])};
 const els={'#sheet':el('sheet','tlSoftIn'),'#tiles':el('tiles','tlSoftIn'),'#topbar':el('topbar','tlSoftIn'),'.lights':el('lights','tlSoftIn'),'#globe':el('globe'),'#fields':el('fields'),'#earth':el('earth')};els['#earth'].style.visibility='hidden';
 const sp=el('splash','tlDarkOut'),globe={dirty:false};
 const context={performance:{now:()=>now,getEntriesByName:()=>[{startTime:origin}]},document:{documentElement:root,body,createElement:n=>el('veil')},window:{__m6Visual:variant,addEventListener:k=>listeners.add(k),removeEventListener:k=>listeners.delete(k)},isLight:()=>light,
 $:s=>els[s],globe,introLayout:null,applyGlobeLayout(){},drawMask(){},renderStats(){preparedAt=now},statsShown:false,appH:()=>852,sheet:{snaps:{peek:70}},
 MARK:n=>marks[n]=now,setTimeout:(f,ms)=>schedule(f,now+Math.max(0,ms)),clearTimeout:cancel,requestAnimationFrame:f=>schedule(()=>f(now),rafBlocked?Infinity:(Math.floor(now/16)+1)*16),cancelAnimationFrame:cancel};
 const run=vm.runInNewContext('('+fn+')',context),skipped=new Promise(r=>skip=r);if(Number.isFinite(skipAt))schedule(skip,skipAt);if(Number.isFinite(failAt))schedule(()=>{over=true},failAt);
 const promise=run({sp,L:{cx:196,cy:426,baseR:175},endLon:10,finalLat:33,target:'peek',day:{done(){}},skipped,surfOk:()=>now>=ready,isOver:()=>over}).then(r=>{finished=true;result=r});
 async function advance(t){for(let i=0;i<10000;i++){await Promise.resolve();const next=[...q].filter(([,v])=>v.t<=t).sort((a,b)=>a[1].t-b[1].t||a[0]-b[0])[0];if(!next){now=t;break}q.delete(next[0]);now=next[1].t;next[1].f()}for(let i=0;i<8;i++)await Promise.resolve()}
 return {advance,promise,marks,els,root,body,sp,animations,veils,listeners,get preparedAt(){return preparedAt},get finished(){return finished},get result(){return result}};
}
const report=[];
for(const variant of ['C','C-light','D','D-light'])for(const [name,opts,end,hasLate] of [
 ['ready',{},3500,false],['early',{ready:1500},3500,false],['late',{ready:4200},4700,true],['fallback',{ready:Infinity},6000,true],['skip',{ready:Infinity,skipAt:1200},1250,false],['starved',{ready:200,rafBlocked:true},6000,true],['watchdog',{ready:Infinity,failAt:2000},2100,false],['late app',{start:4300},4300,false]]){
 const x=fixture({...opts,variant:variant.startsWith('D')?'D':'C',light:variant.endsWith('-light')});await x.advance(end);assert(x.finished,name+' must complete');await x.promise;
 assert(!x.root.classList.contains('still-wait-surface')&&x.els['#globe'].style.visibility===''&&x.els['#earth'].style.visibility==='hidden'&&!x.listeners.size,`${variant}/${name}: cleanup`);
 assert(x.veils.every(v=>v.removed),`${variant}/${name}: leftover veil`);
 let useVeil=(variant==='C'||variant==='D')&&hasLate;assert.equal(!!x.marks['m6-composite-reveal'],useVeil);assert.equal(x.animations.length,hasLate?(useVeil?1:3):0);if(useVeil){assert.equal(x.animations[0].name,'veil');if(variant==='D')assert(x.animations[0].duration<=520);}
 report.push({variant,name,marks:x.marks,animations:x.animations,veils:x.veils.length,prepared:x.preparedAt});
}
console.log(JSON.stringify(report,null,2));
