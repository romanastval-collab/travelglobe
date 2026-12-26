// Exact input/output geometry and real Fields prototype recovery/uniform methods.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import crypto from 'node:crypto';
globalThis.document={querySelector:()=>null,documentElement:{style:{setProperty(){}},dataset:{}}};
globalThis.location={search:''};
const [A,B]=process.argv.slice(2).map(p=>path.resolve(p));
const imp=(p,n)=>import(pathToFileURL(path.join(p,'js',n)));
const old=await imp(A,'globe.js'),core=await imp(B,'rings-core.js'),globe=await imp(B,'globe.js'),{Fields,DISPUTED_AS}=await imp(B,'fields.js');
assert.equal(globe.prepareRings,core.prepareRings);assert.equal(globe.toVec,core.toVec);assert.equal(DISPUTED_AS,core.DISPUTED_AS);
const report={geometry:[],uniform:[],recovery:[]};
for(const name of ['borders-lo.json','borders-hi.json','synthetic-antimeridian']){
 const raw=name.startsWith('synthetic')?{'NCY':[[179,30,-179,31,-179,35,179,30]],'abc':[[0,0,2,2,0,2,0,0]]}:JSON.parse(fs.readFileSync(path.join(A,'data',name)));
 const base=old.prepareRings(raw),candidate=core.prepareRings(raw);
 assert.deepEqual(candidate,base);
 const buffers=[...candidate.values()].flatMap(rs=>rs.map(r=>r.xyz.buffer)),size=buffers.reduce((n,b)=>n+b.byteLength,0);
 const clone=structuredClone(candidate,{transfer:buffers});
 assert.deepEqual(clone,base);assert(buffers.every(b=>b.byteLength===0));
 const h=crypto.createHash('sha256');for(const rs of clone.values())for(const r of rs)h.update(Buffer.from(r.xyz.buffer));
 report.geometry.push({name,groups:clone.size,xyzBytes:size,xyzSHA256:h.digest('hex'),exact:true,transfer:true});
}
const f=Object.create(Fields.prototype),sent=[];
f.gl={uniform1f:(...a)=>sent.push([1,...a]),uniform2f:(...a)=>sent.push([2,...a]),uniform3f:(...a)=>sent.push([3,...a]),uniform4f:(...a)=>sent.push([4,...a])};
f.m12fUniformCache=new Map();f.m12fUniformSent=f.m12fUniformSkipped=0;
const locations=[{}, {}, {}, {}];for(let n=1;n<=4;n++){
  let l=locations[n-1];f.m12fSetUniform(l,n,1,2,3,4);f.m12fSetUniform(l,n,1,2,3,4);
  f.m12fSetUniform(l,n,-0,2,3,4);f.m12fSetUniform(l,n,0,2,3,4);
}
f.m12fSetUniform(null,1,1);
assert.equal(f.m12fUniformSent,12);assert.equal(f.m12fUniformSkipped,4);assert.equal(sent.length,12);
f.m12fUniformCache=new Map();f.m12fSetUniform(locations[0],1,0);assert.equal(f.m12fUniformSent,13);
report.uniform.push({sent:f.m12fUniformSent,skipped:f.m12fUniformSkipped,reset:true,signedZero:true});
const tick=()=>new Promise(r=>setImmediate(r));
function fixture(){
 const f=Object.create(Fields.prototype),calls={place:0,place2:0,pk:0,closed:0,create:0},pending=[];
 Object.assign(f,{m12fRecovery:true,initEpoch:1,ok:true,ready:true,lost:false,blocks:new Map(),blocks2:new Map(),slots:[null,null,null,null],slots2:[null,null,null,null],loading:0,loading2:0,jobs:[],at1:true,at2:true,have:new Set(['3_0']),have2:new Map([['9_2',['atlas']]]),peaks:[],place(){calls.place++},place2(){calls.place2++},alloc(){},addJob(){calls.pk++},gl:{createTexture(){calls.create++;return {}}}});
 f.decode=(name,key)=>new Promise((resolve,reject)=>pending.push({name,key,resolve,reject}));
 const g={k:10,w:393,h:852,cx:196,cy:426,moving:false,interacting:false,invert:()=>[15,40],project:()=>({visible:false}),dirty:false};
 return {f,g,calls,pending,bitmap:()=>({close(){calls.closed++}})};
}
for(const mode of ['live','lost','restored','replaced','staleReject','newDuringOld','placementThrow']){
 for(const level of [1,2]){
  const {f,g,calls,pending,bitmap}=fixture();const map=level===1?f.blocks:f.blocks2,key='test',b={key,loading:true},counter=level===1?'loading':'loading2';
  map.set(key,b);f[counter]++;
  f.m12fDecode(map,b,level,'file',key,()=>{if(mode==='placementThrow')throw Error('test placement');calls.place++;});
  if(['lost','restored','staleReject','newDuringOld'].includes(mode)){
    f.ready=false;f.ok=false;f.lost=true;f.m12fInvalidateDetail();
    if(mode!=='lost'){f.initEpoch++;f.ready=f.ok=true;f.lost=false;}
  }
  if(mode==='replaced')map.set(key,{key,new:true});
  if(mode==='newDuringOld'){
    const b2={key,loading:true};map.set(key,b2);f[counter]++;
    f.m12fDecode(map,b2,level,'file',key,()=>calls.place++);
    pending[0].resolve([[bitmap()],[bitmap()]]);await tick();
    assert.equal(f[counter],1);assert.equal(map.get(key),b2);assert.equal(calls.closed,2);
    pending[1].resolve([[bitmap()],[bitmap()]]);await tick();
    assert.equal(calls.place,1);assert.equal(f[counter],0);
  }else if(mode==='staleReject'){
    pending[0].reject(Error('stale decode'));await tick();assert.equal(f[counter],0);assert.equal(calls.place,0);
  }else{
    pending[0].resolve([[bitmap()],[bitmap()]]);await tick();
    assert.equal(f[counter],0);assert.equal(calls.place,mode==='live'?1:0);
    assert.equal(calls.closed,mode==='live'?0:2);
    if(mode==='replaced')assert(map.get(key).new);
  }
  report.recovery.push({mode,level,calls,counter:f[counter]});
 }
}
// Real stream callback scheduling and all four slot routes are preserved.
{
 const {f,g,calls,pending,bitmap}=fixture();f.stream(g);assert.equal(pending.length,2);
 f.m12fInvalidateDetail();f.initEpoch++;f.stream(g);assert.equal(pending.length,4);
 for(const p of pending.slice(0,2))p.resolve([[bitmap()],[bitmap()]]);
 await tick();assert.equal(f.loading,1);assert.equal(f.loading2,1);assert.equal(calls.closed,4);
 for(const p of pending.slice(2))p.resolve([[bitmap()],[bitmap()]]);
 await tick();assert.equal(f.loading+f.loading2,0);assert.equal(calls.place+calls.place2,2);
 report.recovery.push({mode:'actual-stream-new-while-old',calls});
}
for(const mode of ['live','lost','restored','replaced']){
 const {f,g,calls,bitmap}=fixture();f.peaks=[{id:'test',lon:15,lat:40,half:.5}];
 globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
 let finish;f.bitmaps=()=>new Promise(r=>finish=r);f.streamPeak(g);await tick();assert(finish);
 if(mode==='lost'||mode==='restored'){f.ok=false;f.ready=false;f.lost=true;f.m12fInvalidateDetail();}
 if(mode==='restored'){f.initEpoch++;f.ok=f.ready=true;f.lost=false;}
 if(mode==='replaced')f.pkP={id:'new',loading:true};
 finish([[bitmap(),bitmap()]]);await tick();
 assert.equal(calls.pk,mode==='live'?1:0);assert.equal(calls.closed,mode==='live'?0:2);
 report.recovery.push({mode:'peak-'+mode,calls});
}
{
 const {f,calls,bitmap}=fixture();let resolved=0;f._readyRes=()=>resolved++;
 f.m12fReadySettled=false;f.jobs=[{parts:[bitmap(),bitmap()],gi:[bitmap()],i:1}];
 f.blocks.set('pending',{img:[[bitmap()]]});f.m12fInvalidateDetail();
 assert.equal(calls.closed,2);assert.equal(f.jobs.length,0);assert.equal(f.blocks.size,0);
 f._readyRes();assert.equal(resolved,1);
 f.m12fReadySettled=true;f.m12fInvalidateDetail();assert.equal(f.m12fReadySettled,false);
 let done=false;f.readyP.then(()=>done=true);await tick();assert.equal(done,false);f._readyRes();await tick();assert(done);
 report.recovery.push({mode:'queue release and readiness continuity',calls});
}
report.status='PASS';
fs.writeFileSync(new URL('./unit-results.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify({status:report.status,geometry:report.geometry,uniform:report.uniform,recoveryCases:report.recovery.length}));
