'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const path=require('node:path');
const src=fs.readFileSync(process.argv[2],'utf8').split('// M6: use promises')[0];
const isPatched=process.argv[3]!=='original';
function fixture({hold=false,error=false}={}) {
  const timers=new Map(), listeners=new Map(), bitmaps=[], queue=[], marks=[];
  let id=0, worker;
  function add(map,n,f){if(!map.has(n))map.set(n,new Set());map.get(n).add(f);}
  function rm(map,n,f){map.get(n)?.delete(f);}
  class Worker {
    constructor(){worker=this;this.events=new Map();this.terminated=0;}
    addEventListener(n,f){add(this.events,n,f);}
    removeEventListener(n,f){rm(this.events,n,f);}
    terminate(){this.terminated++;}
    postMessage(m){
      if(m.m11cancel)return;
      const send=()=>{
        if(this.terminated)return;
        if(error && m.id===-1){
          for(const f of this.events.get('message')||[])f({data:{id:m.id,err:'decode failure'}});
          return;
        }
        const bm={closed:0,close(){this.closed++}};bitmaps.push(bm);
        for(const f of this.events.get('message')||[])f({data:{id:m.id,out:[[bm]]}});
      };
      if(hold)queue.push(send);else queueMicrotask(send);
    }
  }
  const w={Worker,createImageBitmap(){},
    addEventListener(n,f){add(listeners,n,f)},
    removeEventListener(n,f){rm(listeners,n,f)}};
  w.top=w.self=w;
  const fetch=async u=>({ok:true,arrayBuffer:async()=>new ArrayBuffer(16),
    json:async()=>u.includes('blocks.json')?{pk:{base:{b0:[0,2,2,2],b1:[4,2,6,2]}}}:{}});
  vm.runInNewContext(src,{window:w,Worker,createImageBitmap:w.createImageBitmap,fetch,
    location:{search:'?m7early=1&m12grecovery=1&m12frecovery=1&m11adaptive=1'},
    navigator:{serviceWorker:{controller:{}}},URLSearchParams,ArrayBuffer,Uint8Array,DataView,
    performance:{mark:n=>marks.push(n)},
    setTimeout:f=>{timers.set(++id,f);return id},clearTimeout:n=>timers.delete(n)});
  return {w,timers,listeners,bitmaps,queue,marks,worker,
    handlers:()=>listeners.get('pagehide')?.size||0,
    flush:async()=>{for(let i=0;i<5;i++){await new Promise(setImmediate);while(queue.length)queue.shift()();}},
    pagehide:()=>{for(const f of [...(listeners.get('pagehide')||[])]){rm(listeners,'pagehide',f);f();}},
    timeout:()=>{for(const [n,f] of [...timers]){timers.delete(n);f();}}};
}
async function main(){
  let passed=0;
  async function test(name,f){await f();passed++;console.log('PASS '+name)}
  const expected=isPatched?0:1;
  await test('claim removes obsolete pagehide owner; native worker ownership and decode preserved',async()=>{
    const x=fixture();assert.equal(x.handlers(),1);assert.equal(x.timers.size,1);
    const api=x.w.__m3Early, c=api.claim();assert.ok(c);
    assert.equal(x.handlers(),expected);assert.equal(x.timers.size,0);
    assert.equal(x.w.__m3Early,undefined);assert.equal(api.claim(),null);
    x.pagehide();api.cancel();assert.equal(x.worker.terminated,0);
    await x.flush();const parts=await Promise.all([c.take(0),c.take(1),c.height()]);
    assert.equal(parts.length,3);assert.equal(x.bitmaps.length,3);
    c.release();await x.flush();assert.ok(x.bitmaps.every(b=>b.closed===0));
    assert.equal(x.worker.events.get('message').size,0);
    assert.equal(x.worker.events.get('error').size,0);
  });
  for (const reason of ['cancel','timeout','pagehide']){
    await test('unclaimed '+reason+' closes decoded bitmaps, removes ownership and terminates',async()=>{
      const x=fixture();await x.flush();assert.equal(x.bitmaps.length,3);
      const api=x.w.__m3Early;
      if(reason==='cancel')api.cancel();else x[reason]();
      const removes=reason==='pagehide'||isPatched;
      assert.equal(x.handlers(),removes?0:1);
      assert.equal(x.timers.size,(reason==='timeout'||isPatched)?0:1);
      assert.equal(x.worker.terminated,1);
      assert.ok(x.bitmaps.every(b=>b.closed===1));
      assert.equal(x.w.__m3Early,undefined);assert.equal(api.claim(),null);
      api.cancel();assert.equal(x.worker.terminated,1);
    });
  }
  await test('claimed release handles pending decode without terminating transferred worker',async()=>{
    const x=fixture({hold:true});const c=x.w.__m3Early.claim();const a=c.take(0);
    await new Promise(setImmediate);
    c.release();await assert.rejects(a);await x.flush();
    assert.equal(x.worker.terminated,0);assert.equal(x.handlers(),expected);
    // Original code removes decode listeners when rejected promises settle.
    // Do not infer native disposal of a late, undelivered message from this VM.
    assert.equal(x.worker.events.get('message').size,0);
  });
  await test('claimed release closes completed unconsumed results',async()=>{
    const x=fixture();const c=x.w.__m3Early.claim();await x.flush();
    const [taken]=await c.take(0);c.release();await x.flush();
    assert.equal(taken[0].closed,0);
    assert.equal(x.bitmaps.filter(b=>b.closed===1).length,2);
    assert.equal(x.worker.terminated,0);assert.equal(x.handlers(),expected);
  });
  await test('failure keeps ordinary consumer rejection and claimed worker ownership',async()=>{
    const x=fixture({error:true});const c=x.w.__m3Early.claim();
    await assert.rejects(c.take(0),/decode failure/);
    await x.flush();c.release();await x.flush();
    assert.equal(x.handlers(),expected);assert.equal(x.worker.terminated,0);
    assert.equal(x.worker.events.get('message').size,0);
  });
  console.log(JSON.stringify({passed,variant:isPatched?'patched':'original',hardware:false}));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
