import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import crypto from 'node:crypto';
const P=path.resolve(process.argv[2]),src=fs.readFileSync(path.join(P,'js/fields.js'),'utf8'),raw=fs.readFileSync(path.join(P,'img/hl6-2048-packed-experiment.webp'));
const {read,ok}=new Function(src.slice(src.indexOf('const m12hBlobOK='),src.indexOf('export class Fields'))+'\nreturn {read:m12hReadRelief,ok:m12hBlobOK}')();
const sha=buf=>crypto.createHash('sha256').update(Buffer.from(buf)).digest('hex'),tick=()=>new Promise(r=>setImmediate(r));
const report={source:[],cache:[],worker:[],lifecycle:[]};
for(const name of ['webp','octet-stream','bad-header','bad-size','oversize','short','no-blob','http-error']){
 let bytes=Buffer.from(raw),type=name==='octet-stream'?'application/octet-stream':'image/webp';
 if(name==='bad-header')bytes[0]=0;if(name==='bad-size')bytes[4]^=1;
 if(name==='oversize')bytes=Buffer.alloc(2*1024*1024+1);if(name==='short')bytes=Buffer.alloc(5);
 let response=new Response(bytes,{status:name==='http-error'?503:200,headers:{'Content-Type':type}});
 if(name==='no-blob')response={ok:true,arrayBuffer:()=>Promise.resolve(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))};
 if(name==='http-error'){await assert.rejects(read(response),/503/);report.source.push({name,rejected:true});continue;}
 const got=await read(response),isBlob=got instanceof Blob;
 assert.equal(isBlob,['webp','octet-stream'].includes(name));if(isBlob){assert.equal(got.type,'image/webp');assert(ok(got));}
 assert.equal(sha(isBlob?await got.arrayBuffer():got),sha(bytes));report.source.push({name,isBlob,exact:true,bytes:bytes.length});
}
globalThis.location={search:'?m12frecovery=1&m12grecovery=1&m12hretain=1&m12hlifecycle=1'};
globalThis.document={querySelector:()=>null,documentElement:{style:{setProperty(){}},dataset:{}}};
globalThis.window={};globalThis.createImageBitmap=()=>{};
const {Fields}=await import(pathToFileURL(path.join(P,'js/fields.js')));
const f=Object.create(Fields.prototype),blob=new Blob([raw],{type:'image/webp'});
let resolve,loads=0;
const load=()=>{loads++;return new Promise(r=>resolve=r);};
const pending=f.m12hSource('height',load,ok),same=f.m12hSource('height',load,ok);assert.equal(same,pending);assert.equal(loads,1);resolve(blob);assert.equal(await pending,blob);assert.equal(await f.m12hSource('height',load,ok),blob);assert.equal(loads,1);report.cache.push('pending and resolved exact identity');
let reject;const bad=f.m12hSource('bad',()=>new Promise((_,r)=>reject=r),ok);reject(Error('offline'));await assert.rejects(bad);await tick();assert(!f.m12hSources.has('bad'));assert.equal(await f.m12hSource('bad',()=>blob,ok),blob);report.cache.push('reject cleared and retry succeeds');
await f.m12hSource('invalid',()=>null,ok);await tick();assert(!f.m12hSources.has('invalid'));report.cache.push('invalid cleared');
let rejectOld;const old=f.m12hSource('replace',()=>new Promise((_,r)=>rejectOld=r),ok);f.m12hSources.delete('replace');const replacement=f.m12hSource('replace',()=>blob,ok);rejectOld(Error('old'));await assert.rejects(old);await tick();assert.equal(f.m12hSources.get('replace'),replacement);report.cache.push('late error cannot erase replacement');
const meta=[{blocks:[],pk:{}},{US:1}];assert.equal(await f.m12hSource('metadata',()=>meta,v=>Array.isArray(v[0].blocks)),meta);assert.equal(await f.m12hSource('metadata',()=>{throw Error('network')},()=>true),meta);report.cache.push('metadata reused offline');
let workers=[],fallback=0;
class WorkerMock{constructor(){this.terminated=0;this.posts=[];workers.push(this);}postMessage(m,t){this.posts.push([m,t]);if(this.throw)throw Error('DataCloneError');}terminate(){this.terminated++;}}
globalThis.Worker=WorkerMock;
const fw=Object.assign(Object.create(Fields.prototype),{m12gRecovery:true,m12fRecovery:true,ok:true,lost:false,initEpoch:1,pic:async b=>{assert.equal(b,blob);fallback++;return {width:2048,height:1024}},strips:async im=>[im]});
const make=()=>[{blob,w:2048,h:1024}],task=fw.bitmaps(make,1024),w=fw.wk;
assert.equal(w.posts[0][0].parts[0].blob,blob);assert.deepEqual(w.posts[0][1],[]);w.onmessage({data:{id:1,out:[[{}]]}});await task;assert.equal(fw.wkQ.size,0);report.worker.push('Blob immutable message, no ArrayBuffer transfer');
w.throw=true;assert.equal((await fw.bitmaps(make,1024))[0][0].width,2048);assert.equal(fw.wkQ.size,0);assert.equal(fallback,1);report.worker.push('synchronous clone failure clears job and live fallback uses Blob');
w.throw=false;const slow=fw.bitmaps(make);slow.catch(()=>{});fw.ok=false;fw.lost=true;assert(fw.m12gRetireWorker());await assert.rejects(slow,e=>e.m12gStale);assert.equal(fallback,1);report.worker.push('loss retires Blob decode without stale fallback');
function fixture(){
 const handlers={},calls={early:0,height:0,restore:0,retire:0,prevent:0},c={addEventListener:(n,fn)=>{assert(!handlers[n]);handlers[n]=fn;},getContext(){assert(handlers.webglcontextlost&&handlers.webglcontextrestored);return null;}};
 const f=Object.assign(Object.create(Fields.prototype),{c,ok:true,ready:true,readyP:Promise.resolve(),m12fReadySettled:true,blocks:new Map(),blocks2:new Map(),jobs:[],slots:[],slots2:[],loading:0,loading2:0,m3EarlyRelease(){calls.early++},m12DropHeight(){calls.height++},m12gRetireWorker(p){assert(p);calls.retire++},restore(){calls.restore++}});
 return {f,c,handlers,calls};
}
{
 const {f,c,handlers,calls}=fixture();document.getElementById=()=>c;f.init();assert(f._ctxL);report.lifecycle.push('listeners bound before first getContext');
 const e={preventDefault(){calls.prevent++}};handlers.webglcontextlost(e);handlers.webglcontextlost(e);assert(f.m12hLost&&f.lost&&!f.ready&&!f.ok);assert.equal(f.lostN,1);assert.equal(calls.early,1);assert.equal(calls.height,1);assert.equal(calls.retire,1);assert.equal(calls.prevent,2);
 handlers.webglcontextrestored();handlers.webglcontextrestored();assert.equal(calls.restore,1);assert(!f.m12hLost);clearTimeout(f._lostT);report.lifecycle.push('duplicate loss/restore ignored, pending tasks retired once');
 const same=f.readyP;f.m12fReadySettled=false;f.m12hBindContext(c);assert.equal(f.readyP,same);report.lifecycle.push('no duplicate registration');
}
report.status='PASS';console.log(JSON.stringify(report,null,2));
