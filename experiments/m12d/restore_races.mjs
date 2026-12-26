// Execute real Fields prototype callbacks against deterministic delayed decodes.
// Stub only geometry/network/GPU allocation: no user data nor GPU driver needed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
globalThis.document={querySelector:()=>null,documentElement:{style:{setProperty(){}},dataset:{}}};
const {Fields}=await import(pathToFileURL(path.resolve(process.argv[2],'js/fields.js')));
const tick=()=>new Promise(r=>setImmediate(r));
const report={cases:[]};
function make(flag){
 const f=Object.create(Fields.prototype),calls={place:0,place2:0,pk:0,closed:0,create:0};
 Object.assign(f,{m12dRestore:flag,initEpoch:1,ok:true,ready:true,lost:false,blocks:new Map(),blocks2:new Map(),slots:[null,null,null,null],slots2:[null,null,null,null],loading:0,loading2:0,at1:true,at2:true,have:new Set(['3_0']),have2:new Map([['9_2',['atlas']]]),peaks:[],place(){calls.place++},place2(){calls.place2++},alloc(){},addJob(){calls.pk++},gl:{createTexture(){calls.create++;return {}}}});
 const g={k:10,w:393,h:852,cx:196,cy:426,moving:false,interacting:false,invert:()=>[15,40],dirty:false};
 return {f,g,calls,bitmap:()=>({close(){calls.closed++}})};
}
for(const mode of ['live','lost','restoring','restored','replaced'])for(const flag of [false,true]){
 const {f,g,calls,bitmap}=make(flag),pending=[];
 f.decode=(name,key)=>new Promise(resolve=>pending.push({name,key,resolve}));
 f.stream(g);assert.equal(pending.length,2);assert.equal(f.loading,1);assert.equal(f.loading2,1);
 if(mode==='lost')Object.assign(f,{ok:false,ready:false,lost:true});
 if(mode==='restoring')Object.assign(f,{initEpoch:2,ok:true,ready:false});
 if(mode==='restored')Object.assign(f,{initEpoch:2,ok:true,ready:true});
 if(mode==='replaced'){f.blocks.set('3_0',{key:'3_0',new:true});f.blocks2.set('9_2',{key:'9_2',new:true});}
 for(const p of pending)p.resolve([[bitmap()],[bitmap()]]);
 await tick();assert.equal(f.loading,0);assert.equal(f.loading2,0);
 const reject=flag&&mode!=='live';
 assert.equal(calls.place+calls.place2,reject?0:2);
 assert.equal(calls.closed,reject?4:0);
 if(mode==='replaced'&&flag){assert(f.blocks.get('3_0').new);assert(f.blocks2.get('9_2').new);}
 report.cases.push({kind:'L1/L2 delayed callbacks',mode,flag,calls,discarded:f.m12dDiscarded||0});
}
for(const mode of ['live','lost','restoring','restored','replaced'])for(const flag of [false,true]){
 const {f,g,calls,bitmap}=make(flag);
 f.peaks=[{id:'test',lon:15,lat:40,half:.5}];
 globalThis.fetch=async()=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)});
 let finish;f.bitmaps=()=>new Promise(r=>finish=r);
 f.streamPeak(g);await tick();assert.equal(typeof finish,'function');
 if(mode==='lost')Object.assign(f,{ok:false,ready:false,lost:true});
 if(mode==='restoring')Object.assign(f,{initEpoch:2,ok:true,ready:false,pkP:null});
 if(mode==='restored')Object.assign(f,{initEpoch:2,ok:true,ready:true,pkP:null});
 if(mode==='replaced')f.pkP={id:'new',loading:true};
 finish([[bitmap(),bitmap()]]);await tick();
 const reject=flag&&mode!=='live';
 assert.equal(calls.pk,reject?0:1);assert.equal(calls.create,reject?0:1);
 assert.equal(calls.closed,reject?2:0);
 if(mode==='replaced'&&flag)assert.equal(f.pkP.id,'new');
 report.cases.push({kind:'peak delayed callback',mode,flag,calls,discarded:f.m12dDiscarded||0});
}
report.status='PASS';report.count=report.cases.length;
fs.writeFileSync(new URL('./restore-races.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify({status:report.status,count:report.count,baselineStaleCases:report.cases.filter(x=>!x.flag&&x.mode!=='live'&&(x.calls.place+x.calls.place2+x.calls.pk)>0).length,guardedStaleCases:report.cases.filter(x=>x.flag&&x.mode!=='live'&&x.discarded>0).length}));
