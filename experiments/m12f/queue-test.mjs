// Actual Fields.m11Schedule with an isolated task scheduler and hidden-state gate.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
let hiddenRoot=true;
globalThis.document={hidden:false,querySelector:()=>null,documentElement:{classList:{contains:()=>hiddenRoot},style:{setProperty(){}},dataset:{}}};
globalThis.location={search:''};
const {Fields}=await import(pathToFileURL(path.resolve(process.argv[2],'js/fields.js')));
const report=[];
function make(){
 const pending=[],calls=[];
 globalThis.scheduler={postTask(fn,opts){return new Promise((res,rej)=>pending.push({fn,opts,res,rej}));}};
 const f=Object.create(Fields.prototype);
 Object.assign(f,{m12fQueue:true,initEpoch:1,ok:true,lastG:{interacting:false,mapMode:false,canvas:{style:{visibility:'hidden'}}},ids:{},lutKey:'1',jobs:[{type:'boot'},{type:'boot'},{type:'hl-direct'}],m11Task:0,pump(g,single){assert.equal(g,null);assert.equal(single,true);calls.push(this.jobs.shift().type);this.m11Schedule();}});
 return{f,pending,calls};
}
const tick=()=>new Promise(r=>setImmediate(r));
for(const mode of ['live','visible','gesture','epoch','abort','schedulerFailure']){
 let {f,pending,calls}=make();hiddenRoot=true;document.hidden=false;f.m11Schedule();f.m11Schedule();assert.equal(pending.length,1);
 const p=pending.shift();assert.equal(p.opts.priority,'user-visible');
 if(mode==='visible')f.lastG.canvas.style.visibility='visible';
 if(mode==='gesture')f.lastG.interacting=true;
 if(mode==='epoch')f.initEpoch++;
 if(mode==='abort'){f.m11Task.controller.abort();f.m11Task=null;assert(p.opts.signal.aborted);}
 if(mode==='schedulerFailure'){p.rej(Error('scheduler fail'));await new Promise(r=>setTimeout(r,30));assert.equal(f.m12fQueue,false);assert.deepEqual(calls,['boot','boot','hl-direct']);}
 else{p.fn();p.res();await tick();
   if(mode==='live'){while(pending.length){const n=pending.shift();n.fn();n.res();await tick();}assert.deepEqual(calls,['boot','boot','hl-direct']);}
   else assert.equal(calls.length,0);
 }
 report.push({mode,calls});
}
fs.writeFileSync(new URL('./queue-unit-results.json',import.meta.url),JSON.stringify({status:'PASS',cases:report},null,2));console.log('6/6 queue scheduling cases passed');
