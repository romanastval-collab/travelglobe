'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const original=fs.readFileSync(process.argv[2],'utf8');
const patched=fs.readFileSync(process.argv[3],'utf8');
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const sched=section(patched,'  m11Eligible(){','  m10Schedule(){');
const pump=section(patched,'  pump(g,single=false) {','  strip(j) {');
const strip=s=>section(s,'  strip(j) {','  // RB →');
function mock(){
 let queue=[],marks=[],calls=[],timer=[],now=0,mode='ok',reject=null;
 const windowDoc={hidden:false,documentElement:{classList:{contains:()=>true}}};
 const ctx={document:windowDoc,performance:{now:()=>now,mark:m=>marks.push(m)},AbortController,
  scheduler:{postTask(fn,{signal}){return new Promise((resolve,rej)=>{queue.push(()=>{if(signal.aborted)rej(Error('aborted'));else if(mode==='reject')rej(Error('fail'));else{fn();resolve()}})})}},
  setTimeout:fn=>{timer.push(fn);return timer.length},clearTimeout:()=>{}};
 const C=vm.runInNewContext('class X{'+sched+pump+'};X',ctx);
 let g={canvas:{style:{visibility:'hidden'}},interacting:false,mapMode:false};
 let f=Object.assign(new C(),{ok:true,initEpoch:1,lastG:g,ids:{},lutKey:'known',jobs:[],m11Pump:true,m15PacedBoot:true,
   strip(j){calls.push(j.i);now+=11;j.i++},ready:false});
 function jobs(){f.jobs.push({type:'boot',i:0,parts:[1,2,3,4],done:()=>calls.push('done')})}
 return {f,g,queue,timer,marks,calls,doc:windowDoc,jobs,mode:m=>mode=m,
   flush:async()=>{const fn=queue.shift();assert.ok(fn);fn();await new Promise(setImmediate)}}
}
function testStrip(s,type){
 const calls=[];
 const gl=new Proxy({TEXTURE0:0,TEXTURE2:2,TEXTURE3:3,TEXTURE4:4,TEXTURE5:5,TEXTURE_2D:6,RGBA:7,LUMINANCE:8,UNSIGNED_BYTE:9,LINEAR:10,FRAMEBUFFER:11,BLEND:12,SCISSOR_TEST:13,TRIANGLE_STRIP:14},
 {get(t,k){if(k in t)return t[k];return (...args)=>{calls.push([k,...args.map(a=>a&&typeof a==='object'?a.tag||a.constructor.name:a)])}}});
 const C=vm.runInNewContext('class X{'+strip(s)+'};X',{performance:{mark:n=>calls.push(['mark',n])},Uint8Array,STRIP:256,BOOT_STRIP:1024});
 const f=Object.assign(new C(),{gl,tScr:'scr',fbBase:'fb',tBootG:'g',tLut:'lut',tBase:'base',prA:'prA',pr:'pr',lut:new Uint8Array(1024),uA:{uSrc:'src',uG:'g',uLut:'lut',uSz:'sz',uGs:'gs',uOrg:'org',uGo:'go',uGm:'gm'},
  mk(){return 'htex'}});
 let p={tag:'rb',height:1024,rgba:new ArrayBuffer(4),close(){calls.push(['close','rb'])}};
 let q={tag:'gi',height:1024,close(){calls.push(['close','gi'])}};
 let next={tag:'next',height:1024},nextG={tag:'nextG',height:1024};
 let j={type,tex:'base',unit:0,ox:0,oy:0,tw:4096,th:2048,parts:[p,next],gi:type==='boot'?[q,nextG]:[],i:0,y:0};
 f.strip(j);
 return {calls,consumed:j.parts[0]===null,giConsumed:j.gi[0]===null,next:j.parts[1]===next,nextG:j.gi.length===0||j.gi[1]===nextG,i:j.i,y:j.y};
}
(async()=>{
 let count=0;
 const test=async(name,fn)=>{await fn();count++;console.log('PASS',name)};
 await test('one original stripe per scheduled task; no double scheduling',async()=>{
  const x=mock();x.jobs();assert.equal(x.f.m15QueueHiddenBoot(),true);assert.equal(x.queue.length,1);
  assert.equal(x.f.m15QueueHiddenBoot(),true);assert.equal(x.queue.length,1);
  for(let i=0;i<4;i++){await x.flush();assert.equal(x.calls.filter(Number.isInteger).length,i+1)}
  assert.deepEqual(x.calls,[0,1,2,3,'done']);assert.equal(x.f.jobs.length,0);assert.equal(x.queue.length,0);
  assert.equal(x.marks.filter(x=>x==='w-m15-paced-start').length,1);
 });
 for(const [name,change] of [
  ['visible canvas',x=>x.g.canvas.style.visibility='visible'],
  ['document hidden',x=>x.doc.hidden=true],['interaction',x=>x.g.interacting=true],
  ['map',x=>x.g.mapMode=true],['context lost',x=>x.f.ok=false],['epoch changed',x=>x.f.initEpoch++]])
  await test(name+' cancels queued work',async()=>{const x=mock();x.jobs();x.f.m15QueueHiddenBoot();change(x);await x.flush();assert.equal(x.calls.length,0)});
 await test('scheduler rejection returns to original scheduling and records fallback',async()=>{const x=mock();x.jobs();x.mode('reject');x.f.m15QueueHiddenBoot();await x.flush();assert.equal(x.f.m15PacedBoot,false);assert.equal(x.timer.length,1);assert.ok(x.marks.includes('w-m15-paced-fallback'));assert.equal(x.f.m15QueueHiddenBoot(),false);x.timer.shift()();assert.equal(x.calls.length,1)});
 await test('ordinary path or non-boot job never diverted',async()=>{const x=mock();x.jobs();x.f.m15PacedBoot=false;assert.equal(x.f.m15QueueHiddenBoot(),false);x.f.m15PacedBoot=true;x.f.jobs[0].type='merge';assert.equal(x.f.m15QueueHiddenBoot(),false)});
 for(const type of ['boot','boot-cpu','hl-direct'])await test(type+' identical GL trace and consumed-only references cleared',async()=>{const a=testStrip(original,type),b=testStrip(patched,type);assert.deepEqual(a.calls,b.calls);assert.equal(a.consumed,false);assert.equal(b.consumed,true);if(type==='boot')assert.equal(b.giConsumed,true);assert.ok(b.next&&b.nextG);assert.equal(a.i,b.i);assert.equal(a.y,b.y)});
 console.log(JSON.stringify({passed:count,hardware:false}))
})().catch(e=>{console.error(e);process.exitCode=1});
