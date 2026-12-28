/* Integration of actual original asset bytes + real HTTP, with a VM for browser APIs.
 * Worker and SW are test doubles; not a WebGL or hardware benchmark. */
import fs from 'node:fs';
import vm from 'node:vm';
import http from 'node:http';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
const root=new URL('./candidate/',import.meta.url), local=f=>fs.readFileSync(new URL(f,root));
const manifest=JSON.parse(fs.readFileSync(new URL('./manifest.json',import.meta.url)));
const paths=Object.keys(manifest.assets);
const [base,blocks,ids,relief]=paths;
const payload=new Map(paths.map(p=>[p,local(p)]));
const blockObject=JSON.parse(payload.get(blocks));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const early=local('js/fields-early-m3.js').toString().split('// M6: use promises')[0];
const boot=fs.readFileSync(new URL('./boot-owner.js',import.meta.url),'utf8');
const field=local('js/fields.js').toString(), html=local('index.html').toString();
const fieldDefs=field.slice(field.indexOf('const m12hBlobOK='),field.indexOf('// Only cold, ordinary browser still-scene startup.'));
const fallbackDefs=field.slice(field.indexOf('      const startupFetch='),field.indexOf("      mark('w-fstart');"));
const binMethod=field.slice(field.indexOf('  bin(fn) {'),field.indexOf('  pic(blob) {'));
const heightDef=field.match(/      const fetchHeight=.*;/)[0];
const reqs=[], failures=new Map();
const srv=http.createServer((req,res)=>{
  const raw=req.url.split('?')[0];const [_,test,...parts]=raw.split('/');const p=parts.join('/');
  reqs.push({test,p});
  if(!payload.has(p)){res.writeHead(404);res.end();return}
  const key=test+'/'+p,n=failures.get(key)||0;
  if(n){failures.set(key,n-1);res.writeHead(503);res.end('test transient failure');return}
  const b=payload.get(p);
  res.writeHead(200,{'Content-Type':p.endsWith('.json')?'application/json':'image/webp','Content-Length':b.length,'Cache-Control':'no-store'});
  // Real data and streamed response, backpressure respected by Node.
  let off=0;const pump=()=>{while(off<b.length){let end=Math.min(off+65536,b.length);const ok=res.write(b.subarray(off,end));off=end;if(!ok){res.once('drain',pump);return}}res.end()};pump();
});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+srv.address().port;
const records=[];
const standard='?m12gstream=1&m12coldnative=1&m12grecovery=1&m12frecovery=1&m12hretain=1&m11adaptive=1&m7early=1&m12relief=1';
function fixture(name,opt={}){
  const marks=[],calls=[],events=new Map(),timers=new Map(),decoded=[],stored=new Map(),workerErrors=[];
  let tid=0,workerCount=0;
  const response=(p)=>new Response(payload.get(p),{headers:{'Content-Type':p.endsWith('.json')?'application/json':'image/webp'}});
  class Worker {
    constructor(url){if(opt.workerFail)throw Error('constructor failure');workerCount++;this.events=new Map();}
    addEventListener(k,f){this.events.set(k,f)}
    removeEventListener(k){this.events.delete(k)}
    terminate(){}
    postMessage(m){
      if(m.m11cancel)return;
      // Validate the same encoded bytes delivered to the existing decoder.
      Promise.resolve().then(async()=>{
        if(m.id===-3){
          const value=m.parts[0].blob?await m.parts[0].blob.arrayBuffer():m.parts[0].buf;
          assert.equal(digest(Buffer.from(value)),manifest.assets[relief].sha256);
          decoded.push('relief');this.events.get('message')?.({data:{id:m.id,out:[[{width:2048,height:1024,close(){}}]]}});return;
        }
        const i=-m.id-1,e=blockObject.pk.base['b'+i],expected=payload.get(base);
        assert.equal(m.parts.length,2);
        for(let j=0;j<2;j++)assert.equal(digest(Buffer.from(m.parts[j].buf)),digest(expected.subarray(e[j*2],e[j*2]+e[j*2+1])));
        decoded.push('base-half-'+i);
        const bitmap=()=>({width:2048,height:1024,close(){}});
        this.events.get('message')?.({data:{id:m.id,out:[[bitmap(),bitmap()],[bitmap(),bitmap()]]}});
      }).catch(e=>{workerErrors.push(e);this.events.get('error')?.(e)});
    }
  }
  const ctx={URLSearchParams,URL,ArrayBuffer,Uint8Array,DataView,Blob,Promise,Map,Error, console,
   AbortController:opt.noAbort?undefined:AbortController,
   Worker:opt.noWorker?undefined:Worker,createImageBitmap:opt.noBitmap?undefined:()=>{},
   navigator:{serviceWorker:{controller:opt.controlled?{}:null}},
   location:{search:opt.search??standard},performance:{mark:n=>marks.push(n)},
   localStorage:{getItem:k=>stored.get(k),setItem:(k,v)=>stored.set(k,v),removeItem:k=>stored.delete(k)},
   addEventListener:(k,f)=>{if(!events.has(k))events.set(k,new Set());events.get(k).add(f)},removeEventListener:(k,f)=>{events.get(k)?.delete(f);if(events.get(k)?.size===0)events.delete(k)},
   setTimeout:(f,ms)=>{timers.set(++tid,f);return tid},clearTimeout:token=>timers.delete(token),
   fetch:(p,args={})=>{calls.push({p,priority:args.priority,signal:args.signal});return opt.cache?Promise.resolve(response(p)):fetch(origin+'/'+name+'/'+p,args)}
  };
  ctx.window=ctx;ctx.self=ctx;ctx.top=opt.frame?{}:ctx;
  vm.createContext(ctx);
  return {ctx,marks,calls,events,timers,decoded,workerErrors,get workers(){return workerCount},
    run:s=>vm.runInContext(s,ctx),
    counts:()=>Object.fromEntries(paths.map(p=>[p,reqs.filter(x=>x.test===name&&x.p===p).length]))};
}
function once(f){assert.deepEqual(Object.values(f.counts()),[1,1,1,1]);assert.equal(f.calls.length,4);assert(!f.ctx.__m15TakeStartup)}
function log(name,f,extra={}){records.push({name,counts:f?.counts(),calls:f?.calls.length,...extra});console.log('PASS',name,JSON.stringify(f?.counts()??{}))}
async function earlyRoute(name,opt={}){
  const f=fixture(name,opt);f.run(boot);f.run(early);
  const api=f.ctx.__m3Early.claim();assert(api);assert(!f.events.has('pagehide'),'claimed dispatcher must not retain an obsolete pagehide listener');
  const [b,bj,id,h,hsrc]=await Promise.all([api.bytes,api.blocks,api.ids,api.height(),api.heightSource,api.take(0),api.take(1)]);
  assert.equal(digest(Buffer.from(b)),manifest.assets[base].sha256);
  assert.equal(JSON.stringify(bj),JSON.stringify(blockObject));
  assert.equal(JSON.stringify(id),JSON.stringify(JSON.parse(payload.get(ids))));
  assert.equal(digest(Buffer.from(await hsrc.arrayBuffer())),manifest.assets[relief].sha256);
  assert.equal(h[0][0].width,2048);
  assert.deepEqual(f.workerErrors,[]);assert.equal(f.workers,1);assert.deepEqual(f.decoded.sort(),['base-half-0','base-half-1','relief']);
  return f;
}
async function ordinary(name,opt={}){
  let f=fixture(name,opt);f.run(boot);f.run(early);
  assert(!f.ctx.__m3Early,'ordinary path must not use early Worker');
  f.run(fieldDefs+'\nconst BASE="img/fv4/",epoch=1,packedHL=true,m12hRetain=true,hURL="'+relief+'",HLURL="img/hl6-2048.webp",mark=n=>performance.mark(n);\n'+fallbackDefs+'\n'+heightDef+'\nclass TestFields {constructor(){this.bins=new Map();this.initEpoch=1;}\n'+binMethod+'}\nwindow.result=Promise.all([new TestFields().bin("base"),json("'+blocks+'"),json("'+ids+'"),fetchHeight()]);');
  const [b,bj,id,h]=await f.ctx.result;
  assert.equal(digest(Buffer.from(b)),manifest.assets[base].sha256);
  assert.equal(JSON.stringify(bj),JSON.stringify(blockObject));
  assert.equal(JSON.stringify(id),JSON.stringify(JSON.parse(payload.get(ids))));
  assert.equal(digest(Buffer.from(h instanceof ArrayBuffer?h:await h.arrayBuffer())),manifest.assets[relief].sha256);
  return f;
}
try{
  // Static CSP, original bytes and exactly three changed source files.
  const hash=crypto.createHash('sha256').update(boot).digest('base64');
  assert(html.includes("script-src 'self' 'sha256-"+hash+"';"));
  assert(html.includes('<script>'+boot+'</script>'));
  for(const p of paths){assert(!html.includes('rel="preload" href="'+p+'"'));assert.equal(digest(payload.get(p)),manifest.assets[p].sha256)}
  assert.equal(manifest.unchangedFiles,247);
  log('CSP hash, no competing preloads, all four original asset hashes',null);
  const c=await earlyRoute('cold');once(c);log('cold: original streamed base halves and one packed relief',c);
  const w=await earlyRoute('warm',{controlled:true});once(w);log('controlled-route simulation: unchanged ordinary base decode',w);
  const offline=await earlyRoute('cached',{controlled:true,cache:true});assert.equal(offline.calls.length,4);assert.deepEqual(Object.values(offline.counts()),[0,0,0,0]);log('cache response simulation: four requests satisfied from cache double',offline);
  for(const [name,opt] of [['no-worker',{noWorker:true}],['worker-fail',{workerFail:true}],['no-bitmap',{noBitmap:true}]]){
    const f=await ordinary(name,opt);once(f);log('fallback '+name+': same response bytes, one request each',f);
  }
  failures.set('retry/'+relief,1);
  const retry=await ordinary('retry',{noWorker:true});assert.deepEqual(Object.values(retry.counts()),[1,1,1,2]);assert(retry.marks.includes('w-m15-single-retry-relief'));log('failed prefetch: bounded ordinary recovery, same relief hash',retry);
  failures.set('early-base-fail/'+base,1);
  const partial=fixture('early-base-fail');partial.run(boot);partial.run(early);
  const priorEarly=partial.ctx.__m3Early.claim();
  // Exact original fields.js retry after a failed early base response.
  partial.ctx.testEarly=priorEarly;partial.run('window.baseRecovered=testEarly.bytes.catch(()=>fetch("'+base+'").then(r=>{if(!r.ok)throw Error("fields base");return r.arrayBuffer()}))');
  assert.equal(digest(Buffer.from(await partial.ctx.baseRecovered)),manifest.assets[base].sha256);
  await assert.rejects(priorEarly.height());
  const retained=await priorEarly.heightSource;
  assert.equal(digest(Buffer.from(await retained.arrayBuffer())),manifest.assets[relief].sha256);
  assert.deepEqual(Object.values(partial.counts()),[2,1,1,1]);priorEarly.release();log('early base failure: original retry, valid retained relief without re-download',partial);
  const noAbort=await earlyRoute('no-abort',{noAbort:true});once(noAbort);log('unsupported AbortController: original early loader',noAbort);
  for(const [name,q] of [['legacy-4096','?hl=4096'],['legacy-unpacked','?packedhl=0']]){
    const f=fixture(name,{search:q});f.run(boot);
    assert(!f.ctx.__m15TakeStartup(relief));
    const a=await Promise.all(paths.slice(0,3).map(p=>f.ctx.__m15TakeStartup(p)));
    const data=await Promise.all(a.map(r=>r.arrayBuffer()));
    assert.deepEqual(data.map(x=>digest(Buffer.from(x))),paths.slice(0,3).map(p=>manifest.assets[p].sha256));
    assert.deepEqual(Object.values(f.counts()),[1,1,1,0]);log('no unused packed relief '+name,f);
  }
  const frame=fixture('iframe',{frame:true});frame.run(boot);assert.equal(frame.calls.length,0);assert(!frame.ctx.__m15TakeStartup);log('iframe does not speculatively load resources',frame);
  const page=fixture('pagehide');page.run(boot);const owned=page.ctx.__m15TakeStartup(base);
  assert(!page.ctx.__m15TakeStartup(base));for(const fn of [...page.events.get('pagehide')])fn();
  assert(!page.ctx.__m15TakeStartup);assert(!page.calls[0].signal.aborted);assert(page.calls.slice(1).every(x=>x.signal.aborted));
  assert.equal(digest(Buffer.from(await (await owned).arrayBuffer())),manifest.assets[base].sha256);log('pagehide: abort only unclaimed; handed response stays valid; no double claim',page);
  const timeout=fixture('timeout');timeout.run(boot);[...timeout.timers.values()][0]();assert(!timeout.ctx.__m15TakeStartup);assert(timeout.calls.every(x=>x.signal.aborted));log('timeout releases all unclaimed responses',timeout);
  const disposed=fixture('early-disposed',{noAbort:true,cache:true});disposed.run(boot);disposed.run(early);const timer=[...disposed.timers.values()][0];timer();assert(!disposed.ctx.__m3Early);assert(!disposed.events.has('pagehide'));log('unclaimed early worker timeout removes dead pagehide listener',disposed);
  const restore=await ordinary('restore',{noWorker:true});
  // epoch!=1 does not consume any stale broker entry: the normal bin method is unchanged for subsequent epochs.
  restore.run('window.restoreResult=(new (class {constructor(){this.bins=new Map();this.initEpoch=2;} '+binMethod+'})()).bin("base")');
  assert.equal(digest(Buffer.from(await restore.ctx.restoreResult)),manifest.assets[base].sha256);
  assert.deepEqual(Object.values(restore.counts()),[2,1,1,1]);log('subsequent epoch uses original base request (no stale response)',restore);
  fs.writeFileSync(new URL('./test-results.json',import.meta.url),JSON.stringify({result:'pass',checks:records.length,tests:records,evidence:'real HTTP and real encoded assets, VM browser APIs, simulated Worker and SW; no rendering, no hardware'},null,2));
  console.log('TOTAL',records.length,'/',records.length);
}finally{srv.closeAllConnections();await new Promise(r=>srv.close(r))}
