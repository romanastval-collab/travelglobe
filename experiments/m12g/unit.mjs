import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import crypto from 'node:crypto';
const dir=path.resolve(process.argv[2]), src=fs.readFileSync(path.join(dir,'js/fields-early-m3.js'),'utf8');
const read=new Function(src.slice(src.indexOf('async function m12gReadPack'),src.indexOf('  const defer='))+'\nreturn m12gReadPack')();
const raw=fs.readFileSync(path.join(dir,'img/fv4/base.webp')), manifest=JSON.parse(fs.readFileSync(path.join(dir,'img/fv4/blocks.json'))),mid=399412;
const sha=x=>crypto.createHash('sha256').update(Buffer.from(x)).digest('hex'),tick=()=>new Promise(r=>setImmediate(r));
const report={pack:[],worker:[],sky:[]};
async function check(mode){
 let ctrl,halves=[],marks=[],fallback=0;const body=new ReadableStream({start(c){ctrl=c}});
 const resp={body,arrayBuffer:async()=>{fallback++;return raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)}};
 const m=mode==='invalid-manifest'?{}:manifest;if(mode==='no-stream')resp.body=null;
 const p=read(resp,Promise.resolve(m),(i,b)=>halves.push({i,sha:sha(b.slice(i?mid:0,i?raw.length:mid))}),x=>marks.push(x));p.catch(()=>{});
 await tick();
 if(['invalid-manifest','no-stream'].includes(mode)){assert.equal(sha(await p),sha(raw));assert.equal(fallback,1);assert.deepEqual(halves.map(x=>x.i),[0,1]);}
 else{
  let b=Buffer.from(raw);if(mode==='invalid-first')b[0]=0;if(mode==='invalid-second')b[mid]=0;
  for(let i=0;i<mid;){let n=Math.min(mid-i,mode==='tiny'?997:65536);ctrl.enqueue(b.subarray(i,i+n));i+=n;}
  await tick();
  if(mode==='invalid-first'){await assert.rejects(p,/RIFF/);assert.equal(halves.length,0);}
  else{
   assert.deepEqual(halves,[{i:0,sha:sha(raw.subarray(0,mid))}]);
   if(mode==='network-error'){ctrl.error(Error('network'));await assert.rejects(p,/network/);}
   else if(mode==='truncated'){ctrl.close();await assert.rejects(p,/truncated/);}
   else{
    ctrl.enqueue(b.subarray(mid));
    if(mode==='overrun'){ctrl.enqueue(Uint8Array.of(0));await assert.rejects(p,/size/);}
    else {await tick();assert.equal(halves.length,1);ctrl.close();if(mode==='invalid-second')await assert.rejects(p,/RIFF/);else{assert.equal(sha(await p),sha(raw));assert.deepEqual(halves,[{i:0,sha:sha(raw.subarray(0,mid))},{i:1,sha:sha(raw.subarray(mid))}]);}}
   }
  }
  assert.equal(fallback,0);assert.equal(body.locked,false);
 }
 report.pack.push({mode,halves,marks,fallback});
}
for(const mode of ['normal','tiny','truncated','overrun','invalid-first','invalid-second','no-stream','invalid-manifest','network-error'])await check(mode);
globalThis.document={querySelector:()=>null,documentElement:{style:{setProperty(){}},dataset:{}}};globalThis.location={search:''};globalThis.createImageBitmap=()=>{};
class FakeWorker{constructor(){this.posts=[];this.terminated=0;}postMessage(m){this.posts.push(m);}terminate(){this.terminated++;}}
globalThis.Worker=FakeWorker;
const {Fields}=await import(pathToFileURL(path.join(dir,'js/fields.js')));
let fallback=0,closed=0;
const f=Object.assign(Object.create(Fields.prototype),{m12gRecovery:true,m12fRecovery:true,ok:true,lost:false,initEpoch:1,pic:async()=>{fallback++;return {}},strips:async()=>['fallback']});
const make=()=>[{buf:new ArrayBuffer(8),w:1,h:1}],image=()=>({close(){closed++}});
f.ensureWorker();const old=f.wk;assert.equal(f.m12gRetireWorker(),false);report.worker.push('idle retained');
const pending=f.bitmaps(make);pending.catch(()=>{});assert.equal(f.wkQ.size,1);
f.ok=false;f.lost=true;assert(f.m12gRetireWorker());await assert.rejects(pending,e=>e.m12gStale);assert.equal(old.terminated,1);assert.equal(fallback,0);report.worker.push('pending retired without fallback');
f.initEpoch++;f.ok=true;f.lost=false;const fresh=f.bitmaps(make),w=f.wk;assert.notEqual(w,old);assert.equal(w.posts[0].id,old.posts[0].id);
old.onmessage({data:{id:1,out:[[image()]]}});old.onerror({message:'old'});assert.equal(closed,1);assert.equal(f.wk,w);assert.equal(f.wkQ.size,1);
const result=[[image()]];w.onmessage({data:{id:1,out:result}});assert.equal(await fresh,result);report.worker.push('old reused ID isolated');
w.onmessage({data:{id:123,out:[[image()]]}});w.onmessage({data:{id:-1,out:[[image()]]}});assert.equal(closed,2);report.worker.push('unknown positive disposed, active negative retained');
const live=f.bitmaps(make);w.onerror({message:'live'});assert.deepEqual(await live,[['fallback']]);assert.equal(fallback,1);report.worker.push('live error keeps exact fallback');
const g=Object.assign(Object.create(Fields.prototype),{m12gRecovery:true,wkEarly:new FakeWorker()});const early=g.wkEarly;assert(g.m12gRetireWorker(true));assert.equal(early.terminated,1);report.worker.push('early-only retired');
const {arc}=await import(pathToFileURL(path.join(dir,'js/sky401.js')));
let tests=0;for(let n=0;n<3;n++)for(const [cx,cy,r] of [[80,160,70],[190,450,174],[200,250,360],[150,750,100],[500,500,499]]){const c=arc(n,cx,cy,r);for(let k=-5;k<=105;k++)for(let frac of [.005,.04,.12,.24,.61]){const t=k/100,far=c.len*frac,out=Array.from({length:17},()=>[0,0]);assert.deepEqual(c.sampleTail(t,far,out),Array.from({length:17},(_,j)=>c.at(t-far*j/(16*c.len))));tests++;}}
report.sky.push({cases:tests,points:tests*17,exact:true});console.log(JSON.stringify(report,null,2));
