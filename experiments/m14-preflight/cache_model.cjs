/* Exercise the exact pinned service-worker source with a deterministic Cache API
 * and on-disk fixture. No browser, real network, device data or timing claim. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(process.argv[2]||'');
const scope='https://qa.invalid/travelglobe/';
const sw=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const src=sw+'\n;globalThis.audit={VERSION,MEDIA,FLAGS,GLOBE,SHELL,MEDIA_SHELL,GLOBE_SHELL,MEDIA_LAZY,FLAG_FILES,HL};';
function fixture({blocked=[],badVersion=false}={}){
 const maps=new Map(),events={},calls=[],trace=[];let online=true,skip=0,claim=0,active=0,peak=0;
 const canonical=v=>new URL(typeof v==='string'?v:v.url,scope).href;
 class Req{constructor(v,o={}){this.url=canonical(v);this.method=o.method||'GET';this.mode=o.mode||'cors';this.cache=o.cache||'default';}}
 class Res{constructor(body,status=200){this.body=body;this.status=status;this.ok=status>=200&&status<300;}clone(){return new Res(this.body,this.status)}async text(){return this.body.toString()}}
 class Cache{
  constructor(){this.data=new Map()}
  async match(v,o={}){const u=new URL(canonical(v));for(const [k,r] of this.data){const w=new URL(k);if(o.ignoreSearch?u.origin===w.origin&&u.pathname===w.pathname:u.href===w.href)return r.clone()}}
  async put(v,r){this.data.set(canonical(v),r.clone())}
  async keys(){return [...this.data.keys()].map(x=>new Req(x))}
  async delete(v){return this.data.delete(canonical(v))}
 }
 const caches={async open(k){if(!maps.has(k))maps.set(k,new Cache());return maps.get(k)},async keys(){return [...maps.keys()]},async delete(k){return maps.delete(k)},async match(v,o={}){if(o.cacheName)return maps.get(o.cacheName)?.match(v,o);for(const c of maps.values()){const a=await c.match(v,o);if(a)return a}}};
 const fetch=async v=>{
  const u=new URL(canonical(v)),rel=decodeURIComponent(u.pathname.slice(new URL(scope).pathname.length))||'index.html';
  calls.push({rel,search:u.search,cache:v.cache||'default'});if(!online)throw Error('offline');
  if(blocked.includes(rel))return new Res(Buffer.from('missing'),404);
  if(u.origin!==new URL(scope).origin||!u.pathname.startsWith(new URL(scope).pathname))throw Error('external request');
  const flag=rel.startsWith('img/flags-svg/');
  if(flag){active++;peak=Math.max(peak,active);await Promise.resolve();active--;}
  const f=path.join(root,rel);if(!fs.existsSync(f)||!fs.statSync(f).isFile())return new Res(Buffer.from('not here'),404);
  const bytes=badVersion&&rel==='js/app.js'?Buffer.from("const VERSION = 'other';"):fs.readFileSync(f);
  return new Res(bytes);
 };
 const sb={URL,Request:Req,location:new URL('sw.js',scope),caches,fetch,self:{addEventListener:(k,fn)=>events[k]=fn,async skipWaiting(){skip++},clients:{async claim(){claim++}}}};
 vm.createContext(sb);vm.runInContext(src,sb);
 const life=async(name,data)=>{let p;events[name]({data,waitUntil:x=>p=x});if(p)await p};
 const get=async(rel,opts={})=>{let response;events.fetch({request:new Req(rel,opts),respondWith:v=>response=v});return response===undefined?undefined:await response};
 return {a:sb.audit,maps,caches,calls,life,get,Res,Req,trace,offline:()=>online=false,online:()=>online=true,get skip(){return skip},get claim(){return claim},get peak(){return peak}};
}
(async()=>{
 const tests=[],test=async(name,fn)=>{await fn();tests.push(name);console.log('PASS',name)};
 const f=fixture(),a=f.a;
 const required=[...new Set([...a.SHELL,...a.MEDIA_SHELL,...a.GLOBE_SHELL])],missing=required.filter(x=>x!=='./'&&!fs.existsSync(path.join(root,x)));
 await test('all install assets exist and version agrees',async()=>{assert.equal(missing.length,0);assert(fs.readFileSync(path.join(root,'js/app.js'),'utf8').includes("const VERSION = '"+a.VERSION.replace('world-v','')+"';"))});
 await test('fresh install caches exact bytes; no flag burst',async()=>{
  await f.life('install');assert.equal(f.skip,1);assert(!f.calls.some(c=>c.rel.startsWith('img/flags-svg/')));
  for(const [name,list] of [[a.VERSION,a.SHELL],[a.MEDIA,a.MEDIA_SHELL],[a.GLOBE,a.GLOBE_SHELL]]){
   const c=f.maps.get(name);for(const rel of list){const r=await c.match(rel);assert(r?.ok,rel);assert(r.body.equals(fs.readFileSync(path.join(root,rel==='./'?'index.html':rel))),rel)}
  }
  assert(f.calls.every(c=>c.cache==='reload'&&c.search.startsWith('?v=')))
 });
 await test('persistent texture/media reused on second install; shell version replaced',async()=>{
  f.calls.length=0;await f.life('install');assert.equal(f.calls.length,a.SHELL.length);assert.equal(f.skip,2);
  assert(!f.calls.some(x=>x.rel==='img/fv4/base.webp'||x.rel===a.HL));
 });
 await test('activate preserves current caches and planar cache; removes legacy entries',async()=>{
  for(const k of ['old-version','travel-lights-m12-base-planar-v1',a.FLAGS])await f.caches.open(k);
  const c=f.maps.get(a.GLOBE);for(const rel of ['img/fv/obsolete.webp','img/hl6.webp'])await c.put(rel,new f.Res(Buffer.from('old')));
  await f.life('activate');assert.equal(f.claim,1);assert(!f.maps.has('old-version'));assert(f.maps.has('travel-lights-m12-base-planar-v1'));assert(f.maps.has(a.FLAGS));assert(!await c.match('img/fv/obsolete.webp'));assert(!await c.match('img/hl6.webp'));assert(await c.match(a.HL));
 });
 await test('offline navigation and required assets, including versioned queries',async()=>{
  f.offline();f.calls.length=0;const r=await f.get('./?demo=1&m14fast=1',{mode:'navigate'});assert(r?.ok);
  for(const x of ['js/app.js','img/fv4/base.webp','img/fv4/blocks.json','img/fields_ids.json','img/hl6-2048-packed-experiment.webp',a.HL,'img/ice6.webp','fonts/manrope.woff2']){const hit=await f.get(x+'?diagnostic=1');assert(hit?.ok,x);assert(hit.body.equals(fs.readFileSync(path.join(root,x))),x);}
  assert.equal(f.calls.length,0);
 });
 await test('unrelated navigation, non-GET and external requests not intercepted',async()=>{
  assert.equal(await f.get('help.html',{mode:'navigate'}),undefined);assert.equal(await f.get('js/app.js',{method:'POST'}),undefined);assert.equal(await f.get('https://other.invalid/site'),undefined);
 });
 await test('failed critical fetch does not activate incomplete installation',async()=>{
  const x=fixture({blocked:['img/fv4/base.webp']});await assert.rejects(x.life('install'),/base.webp/);assert.equal(x.skip,0);
 });
 await test('stale app version rejected before waiting-worker promotion',async()=>{
  const x=fixture({badVersion:true});await assert.rejects(x.life('install'),/другой версии/);assert.equal(x.skip,0);assert(!x.maps.has(x.a.VERSION));
 });
 await test('offline uncached non-startup texture is not reported as a successful hit',async()=>{
  await assert.rejects(f.get('img/pk/__qa_missing__.webp'),/offline/);
 });
 await test('flag prefetch deferred, bounded to three fetches, incomplete fixture honest',async()=>{
  f.online();f.calls.length=0;await f.life('message','flags');assert(f.peak<=3&&f.peak>0);
  const existing=a.FLAG_FILES.filter(rel=>fs.existsSync(path.join(root,rel)));const c=f.maps.get(a.FLAGS);
  assert.equal((await c.keys()).length,existing.length);
  f.offline();if(existing.length)assert(await f.get(existing[0]+'?x=1'));
 });
 const result={status:'model-checks-only',passed:tests.length,tests,counts:{shell:a.SHELL.length,media:a.MEDIA_SHELL.length,globe:a.GLOBE_SHELL.length,
  flagExpected:a.FLAG_FILES.length,flagPresent:a.FLAG_FILES.filter(p=>fs.existsSync(path.join(root,p))).length},
  missingFlags:a.FLAG_FILES.filter(p=>!fs.existsSync(path.join(root,p))),
  limits:'Mocked browser service worker/cache contract; not physical Safari/Chrome, storage eviction, network timing or GPU evidence.'};
 console.log('RESULT_JSON '+JSON.stringify(result));if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2));
})().catch(err=>{console.error(err);process.exitCode=1});
