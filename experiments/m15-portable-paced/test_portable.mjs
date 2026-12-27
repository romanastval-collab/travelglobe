import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {MessageChannel} from 'node:worker_threads';
const file=process.argv[2],s=fs.readFileSync(file,'utf8'),source=fs.readFileSync(process.argv[3],'utf8');
const helper=s.slice(s.indexOf('// M15 portable startup-only'),s.indexOf('export class Fields {'));
const methods=s.slice(s.indexOf('  m11Eligible(){'),s.indexOf('  m10Schedule(){'));
const tests=[];
const check=(k,v)=>{assert.ok(v,k);tests.push(k)};
const marks=[];let hidden=false,visible='hidden',taskQueue=[],ports=[],fail=false;
class TestChannel {
 constructor(){const a=this.port1={onmessage:null,onmessageerror:null,close(){this.closed=true}},b=this.port2={close(){this.closed=true},postMessage(){if(fail)throw Error('channel fail');taskQueue.push(()=>a.onmessage?.({data:null}))}};ports.push([a,b]);}
}
const doc={get hidden(){return hidden},documentElement:{classList:{contains:()=>true}}};
const ctx=vm.createContext({AbortController,MessageChannel:TestChannel,document:doc,performance:{mark:(n,o)=>marks.push({name:n,detail:o?.detail})},setTimeout,clearTimeout,console});
vm.runInContext(helper+'\nclass TestFields {\n'+methods+'\n}\nglobalThis.F=TestFields;globalThis.pick=m15PacedBackend;globalThis.post=m15PostTask;',ctx);
const awaitTick=()=>new Promise(r=>setImmediate(r));
const make=()=>{const f=new ctx.F();Object.assign(f,{ok:true,ids:{},lutKey:'a',jobs:[{type:'boot'},{type:'boot-cpu'},{type:'hl-direct'}],initEpoch:1,m15PacedBoot:true,m15PacedBackend:'message-channel',m15PacedStarted:false,lastG:{interacting:false,mapMode:false,canvas:{style:{get visibility(){return visible}}}},calls:[]});f.pump=(g,single)=>{assert.equal(g,null);assert.equal(single,true);f.calls.push(f.jobs.shift().type);f.m11Schedule()};return f};
check('native scheduler absent selects channel only with opt-in',ctx.pick(true)==='message-channel'&&ctx.pick(false)===null);
ctx.scheduler={postTask:(fn,opts)=>{assert.equal(opts.priority,'user-visible');return Promise.resolve().then(()=>{if(opts.signal.aborted)throw opts.signal.reason;fn()})}};
check('native scheduler stays preferred on supported browsers',ctx.pick(true)==='scheduler');delete ctx.scheduler;
const oldAbort=ctx.AbortController;ctx.AbortController=undefined;check('no AbortController fails closed',ctx.pick(true)===null);ctx.AbortController=oldAbort;
const chBefore=ports.length;const already=new AbortController();already.abort();await assert.rejects(ctx.post('message-channel',()=>assert.fail('ran aborted'),already.signal));check('pre-aborted task allocates no ports',ports.length===chBefore);
const a=new AbortController();let executed=0;const p=ctx.post('message-channel',()=>++executed,a.signal);check('callback deferred to separate task',executed===0);taskQueue.shift()();await p;check('callback runs exactly once; both ports closed',executed===1&&ports.at(-1).every(x=>x.closed));
const b=new AbortController();const p2=ctx.post('message-channel',()=>++executed,b.signal);b.abort();await assert.rejects(p2);taskQueue.shift()();check('abort after enqueue closes ports and prevents queued callback',executed===1&&ports.at(-1).every(x=>x.closed));
fail=true;await assert.rejects(ctx.post('message-channel',()=>assert.fail('ran failing'),new AbortController().signal));fail=false;check('a failed post closes both ports',ports.at(-1).every(x=>x.closed));
const p3=ctx.post('message-channel',()=>{throw Error('pump fault')},new AbortController().signal);taskQueue.shift()();await assert.rejects(p3);check('callback exception closes channel',ports.at(-1).every(x=>x.closed));
let f=make();check('hidden boot queues once',f.m15QueueHiddenBoot()===true&&taskQueue.length===1);f.m11Schedule();check('repeated schedule does not enqueue duplicates',taskQueue.length===1);
while(taskQueue.length){taskQueue.shift()();await awaitTick()}
check('FIFO, one original stripe per distinct task',f.calls.join(',')==='boot,boot-cpu,hl-direct'&&f.jobs.length===0&&f.m11Task===0);
check('actual message-channel backend recorded only on real callback',marks.filter(x=>x.name==='w-m15-paced-start'&&x.detail?.backend==='message-channel').length===1);
f=make();f.m11Schedule();f.initEpoch=2;taskQueue.shift()();await awaitTick();check('old epoch never uploads',f.calls.length===0);
f=make();f.m11Schedule();hidden=true;taskQueue.shift()();await awaitTick();check('backgrounded document never uploads',f.calls.length===0);hidden=false;
f=make();f.m11Schedule();visible='visible';taskQueue.shift()();await awaitTick();check('handoff prevents hidden upload',f.calls.length===0);visible='hidden';
f=make();f.m11Schedule();f.lastG.interacting=true;taskQueue.shift()();await awaitTick();check('gesture stops hidden upload',f.calls.length===0);
f=make();f.m11Schedule();f.ok=false;f.m11Task.controller.abort();f.m11Task=null;taskQueue.shift()();await awaitTick();check('context-loss cancellation prevents stale upload',f.calls.length===0&&f.m11Task===null);
f=make();f.m15PacedBoot=false;check('disabled candidate does not bypass ordinary app pump',f.m15QueueHiddenBoot()===false);
f=make();f.jobs=[{type:'merge'}];check('detail jobs not eligible for portable pacing',f.m15QueueHiddenBoot()===false&&taskQueue.length===0);
f=make();ctx.setTimeout=()=>123;fail=true;f.m11Schedule();await awaitTick();fail=false;check('scheduler failure recorded and original timer path restored',f.m15PacedBoot===false&&f.m11Task===123&&marks.some(x=>x.name==='w-m15-paced-fallback'));
ctx.MessageChannel=MessageChannel;
let real=false;const realP=ctx.post('message-channel',()=>{real=true},new AbortController().signal);check('real Node MessageChannel yields',!real);await realP;check('real Node MessageChannel completes',real);
ctx.scheduler={postTask:(fn,{signal})=>Promise.resolve().then(()=>{if(signal.aborted)throw signal.reason;return fn()})};
f=make();f.m15PacedBackend='scheduler';f.m11Schedule();await awaitTick();check('native scheduler route continues original FIFO',f.calls.length===3&&marks.some(x=>x.name==='w-m15-paced-start'&&x.detail?.backend==='scheduler'));
const exact=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b))===source.slice(source.indexOf(a),source.indexOf(b));
check('GPU pump and strip unchanged byte-for-byte',exact('  pump(g,single=false)', '  // блоки 60°'));
check('WebGL invalidation lifecycle unchanged byte-for-byte',exact('  m12fInvalidateDetail(){','  m12fDecode('));
check('no scheduler monkeypatch',!s.includes('globalThis.scheduler='));
console.log(JSON.stringify({status:'software-only',count:tests.length,tests,hardware:false,accepted:false},null,2));
