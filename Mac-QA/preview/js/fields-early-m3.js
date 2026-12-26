// Test-only: start the *existing* base decode before render-blocking CSS and app modules.
// One original Worker, original compressed pack and original blocks metadata.
// No user data, cache write, image format conversion or geographic approximation.
(() => {
  if (window.top !== window.self || !window.Worker || !window.createImageBitmap) return;
  const mark = n => {try {performance.mark('w-m3-'+n);}catch{}};
  const get = (u, format) => fetch(u,{priority:'high'}).then(r=>{if(!r.ok)throw Error(u+' '+r.status); return r[format]();});
  const close = out => {for(const group of out||[])for(const b of group||[])b?.close?.();};
  let wk;
  try {wk=new Worker('js/fields-worker.js');} catch {return;}
  mark('early');
  const params=new URLSearchParams(location.search);
  const m12g=params.get('m12gstream')==='1'&&params.get('m12coldnative')==='1'&&params.get('m10cpu')!=='1'&&!navigator.serviceWorker?.controller;
  const m12gRecover=params.get('m12grecovery')==='1'&&params.get('m12frecovery')==='1';
  const m12hRetain=m12gRecover&&params.get('m12hretain')==='1';

// Original immutable WebP, bounded to 2 MiB. Only inspect the 12-byte header.
// The ordinary decoder still verifies image dimensions; invalid or oversized
// sources follow the same ArrayBuffer decoder/fallback rather than being kept.
const m12hBlobOK=b=>typeof Blob==='function'&&b instanceof Blob&&b.size>=12&&b.size<=2*1024*1024;
async function m12hReadRelief(r){
  if(!r.ok)throw Error('M12h packed relief '+r.status);
  if(typeof Blob!=='function'||typeof Blob.prototype.arrayBuffer!=='function'||typeof r.blob!=='function')return r.arrayBuffer();
  const b=await r.blob();
  if(m12hBlobOK(b)&&typeof b.arrayBuffer==='function'){
    const v=new DataView(await b.slice(0,12).arrayBuffer());
    if(v.getUint32(0)===0x52494646&&v.getUint32(8)===0x57454250&&v.getUint32(4,true)+8===b.size)
      return b.type==='image/webp'?b:b.slice(0,b.size,'image/webp');
  }
  return b.arrayBuffer();
}

  const baseResponse=m12g?fetch('img/fv4/base.webp',{priority:'high'}):get('img/fv4/base.webp','arrayBuffer');baseResponse.catch(()=>{});
  const blocks=get('img/fv4/blocks.json','json');
// M12g pack helper: one response, one exact retained buffer. The callback
// only exposes a completed half. The last half is withheld until verified EOF.
async function m12gReadPack(response,manifest,onHalf,mark){
  const bj=await manifest.catch(()=>null),e=[bj?.pk?.base?.b0,bj?.pk?.base?.b1];
  const valid=e.every(x=>Array.isArray(x)&&x.length===4&&x.every(Number.isSafeInteger)&&x[0]>=0&&x[1]>0&&x[2]>=0&&x[3]>0)&&
    e[0][0]===0&&e[0][2]===e[0][1]&&e[1][0]===e[0][2]+e[0][3]&&e[1][2]===e[1][0]+e[1][1]&&e[1][2]+e[1][3]<=4*1024*1024;
  if(!valid||!response.body?.getReader||typeof Uint8Array!=='function'){
    mark('pack-fallback');const buf=await response.arrayBuffer();onHalf(0,buf);onHalf(1,buf);return buf;
  }
  const ends=e.map(x=>x[2]+x[3]),length=ends[1],all=new Uint8Array(length),view=new DataView(all.buffer);
  const verify=(i)=>{
    for(const k of [0,2]){
      const off=e[i][k],size=e[i][k+1];
      // Validate RIFF/WebP boundaries before handing off bytes, without altering any bytes.
      if(size<12||view.getUint32(off)!==0x52494646||view.getUint32(off+8)!==0x57454250||view.getUint32(off+4,true)+8!==size)throw Error('M12g invalid RIFF half '+i);
    }
  };
  const reader=response.body.getReader();let offset=0,first=false;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(!(value instanceof Uint8Array)||offset+value.byteLength>length)throw Error('M12g pack size');
      all.set(value,offset);offset+=value.byteLength;
      if(!first&&offset>=ends[0]){verify(0);first=true;mark('pack-half-0');onHalf(0,all.buffer);}
    }
    if(offset!==length||!first)throw Error('M12g truncated pack');
    verify(1);mark('pack-eof');onHalf(1,all.buffer);return all.buffer;
  }catch(e){try{await reader.cancel(e);}catch{}throw e;}
  finally{reader.releaseLock();}
}
  const defer=()=>{let resolve,reject;const p=new Promise((a,b)=>{resolve=a;reject=b;});p.catch(()=>{});return {p,resolve,reject};};
  const halves=m12g?[defer(),defer()]:null,posted=m12g?[defer(),defer()]:null;
  let released=false;
  const bytes=(m12g?baseResponse.then(r=>{
    if(!r.ok)throw Error('base '+r.status);
    return m12gReadPack(r,blocks,(i,b)=>halves[i].resolve(b),mark);
  }).catch(e=>{for(const h of halves)h.reject(e);throw e;}):baseResponse).then(v=>{mark('bytes');return v;});
  const ids=get('img/fields_ids.json','json');
  for(const p of [bytes,blocks,ids])p.catch(()=>{});
  const pending=new Map(), ready=new Map();
  // A controlled startup already has the original files in the installed cache.
  // Keep the original loader on that route instead of risking extra CPU work.
  const warm=params.get('m11adaptive')==='1'&&!!navigator.serviceWorker?.controller;
  // Static cache hint is written only after successful explicit hydration.
  // Missing/evicted/unsupported state takes the prior original route immediately.
  const m12Hint='world-m12-planar-v1-975d0716';
  const m12Eligible=params.get('m12cache')==='1'&&!!navigator.serviceWorker?.controller&&!!window.DecompressionStream&&!!window.caches;
  let m12Installed=false;if(m12Eligible)try{m12Installed=localStorage.getItem(m12Hint)==='1';}catch{}
  const m12cache=m12Eligible&&m12Installed;
  // Only uncontrolled cold documents change route. Existing native bitmap/GPU
  // decode path, no new format or network bytes.
  const coldNative=params.get('m12coldnative')==='1'&&!navigator.serviceWorker?.controller&&params.get('m10cpu')!=='1';
  const stream=m12cache||params.get('m11stream')==='1'&&!warm&&!coldNative;
  if(coldNative)mark('m12b-cold-native');
  if(m12cache)mark('m12-cache-attempt');
  if(params.get('m11adaptive')==='1')mark(warm||coldNative?'m11-route-original':'m11-route-stream');
  const readers=new Map(),waiting=new Map(),counts=new Map();
  let held=0,peak=0;
  const cancelStream=id=>{
    const p=waiting.get(id);if(p){waiting.delete(id);p.rgba=null;held--;}
    readers.delete(id);try{wk.postMessage({id,m11cancel:true});}catch{}
  };
  const drain=id=>{
    const p=waiting.get(id),fn=readers.get(id);
    if(!p||!fn)return;
    waiting.delete(id); // Hold accounting includes in-flight upload.
    Promise.resolve().then(()=>fn(p)).then(()=>{
      if(!pending.has(id))return;
      counts.set(id,p.seq+1);wk.postMessage({id,m11ack:p.seq});
    }).catch(e=>{
      const d=pending.get(id);pending.delete(id);cancelStream(id);d?.reject(e);
    }).finally(()=>{p.rgba=null;held--;});
  };
  let failed=false, claimed=false, disposed=false;
  const dispose = () => {
    if(claimed||disposed)return;disposed=true;
    for(const d of pending.values())d.reject(Error('early disposed'));
    pending.clear();for(const id of [-1,-2])cancelStream(id);for(const out of ready.values())close(out);ready.clear();
    wk.terminate();if(window.__m3Early===api)delete window.__m3Early;
  };
  const error = () => {
    failed=true;
    for(const d of pending.values())d.reject(Error('early worker error'));
    pending.clear();for(const id of [-1,-2])cancelStream(id);
    if(!claimed)wk.terminate();
  };
  const onmessage=e=>{
    const m=e.data;if(m.id!==-1&&m.id!==-2&&m.id!==-3)return;
    const d=pending.get(m.id);if(!d){if(m.m11piece){m.m11piece.rgba=null;try{wk.postMessage({id:m.id,m11cancel:true});}catch{}}else close(m.out);return;}
    if(m.m11piece){
      const p=m.m11piece;
      if(!stream||m.id===-3||waiting.has(m.id)||p.seq!==(counts.get(m.id)||0)||p.y!==p.seq*512||p.seq>=4||p.width!==2048||p.height!==512||!(p.rgba instanceof ArrayBuffer)||p.rgba.byteLength!==2048*512*4){
        pending.delete(m.id);cancelStream(m.id);d.reject(Error('M11 invalid piece'));return;
      }
      waiting.set(m.id,p);peak=Math.max(peak,++held);mark('m11-piece-'+(-m.id-1)+'-'+p.seq);drain(m.id);return;
    }
    pending.delete(m.id);
    if(m.err){if(m12cache&&m.id!==-3)try{localStorage.removeItem(m12Hint);}catch{}cancelStream(m.id);d.reject(Error(m.err));return;}
    if(stream&&m.id!==-3){
      readers.delete(m.id);
      if(m.m11done!==4||counts.get(m.id)!==4){cancelStream(m.id);d.reject(Error('M11 incomplete'));return;}
      if(m.m12hit)mark('m12-cache-hit-'+(-m.id-1));
      mark('decode-'+(-m.id-1));d.resolve(null);return;
    }
    ready.set(m.id,m.out);mark('decode-'+(-m.id-1));d.resolve(m.out);
  };
  wk.addEventListener('message',onmessage);
  wk.addEventListener('error',error);
  const dec=[0,1].map(i=>m12cache?new Promise((resolve,reject)=>{
    pending.set(-i-1,{resolve,reject});
    try{wk.postMessage({id:-i-1,m11stream:true,m12cache:true});mark('post-'+i);}
    catch(e){pending.delete(-i-1);reject(e);}
  }):Promise.all([m12g?halves[i].p:bytes,blocks]).then(([buf,bj])=>{
    if(failed||disposed||released)throw Error('early worker unavailable');
    const e=bj.pk?.base?.['b'+i];
    if(!e||e.length!==4||e.some(x=>!Number.isInteger(x)||x<0)||e[1]===0||e[3]===0||e[0]+e[1]>buf.byteLength||e[2]+e[3]>buf.byteLength)throw Error('invalid base manifest');
    const parts=[{buf:buf.slice(e[0],e[0]+e[1]),w:2048,h:2048},{buf:buf.slice(e[2],e[2]+e[3]),w:2048,h:2048}];
    return new Promise((resolve,reject)=>{
      pending.set(-i-1,{resolve,reject});
      try{wk.postMessage({id:-i-1,strip:1024,parts,m10cpu:stream||!warm&&params.get('m10cpu')==='1',m11stream:stream},parts.map(p=>p.buf));mark('post-'+i);posted?.[i].resolve();}
      catch(e){pending.delete(-i-1);reject(e);}
    });
  }));
  for(let i=0;i<dec.length;i++)dec[i].catch(e=>posted?.[i].reject(e));
  // A low-priority fetch during module startup; decode only after both base halves.
  const qs=new URLSearchParams(location.search);
  const heightEnabled=qs.get('m7early')==='1'&&qs.get('packedhl')!=='0'&&!/[?&]hl=4096\b/.test(location.search);
  let height=null,heightSource=null;
  if(heightEnabled){
    const raw=fetch('img/hl6-2048-packed-experiment.webp',{priority:'low'}).then(r=>{if(!r.ok)throw Error('M7 packed HL '+r.status);return m12hRetain?m12hReadRelief(r):r.arrayBuffer()});
    if(m12hRetain){heightSource=raw.then(v=>m12hBlobOK(v)?v:null);heightSource.catch(()=>{});}
    raw.catch(()=>{});
    // M10: when selected, enqueue height after the base inputs have been
    // posted, not after their decoding. Still one worker; base GPU queue stays first.
    const gate=m12g?Promise.all([bytes,blocks,...posted.map(x=>x.p)]):(stream||qs.get('m12relief')==='1'||!warm&&qs.get('m10relief')==='1')?Promise.all([bytes,blocks]):Promise.all(dec);
    height=Promise.all([gate,raw]).then(([,buf])=>{
      if(failed||disposed||released)throw Error('M7 early worker unavailable');
      return new Promise((resolve,reject)=>{
        pending.set(-3,{resolve,reject});
        try{
          if(m12hRetain&&m12hBlobOK(buf)){wk.postMessage({id:-3,strip:1024,parts:[{blob:buf,w:2048,h:1024}]});mark('m12h-hl-blob-post');}
          else wk.postMessage({id:-3,strip:1024,parts:[{buf,w:2048,h:1024}]},[buf]);
          mark('hl-post');
        }
        catch(e){pending.delete(-3);reject(e);}
      });
    });
    height.catch(()=>{});
  }
  const releaseListeners=()=>{wk.removeEventListener('message',onmessage);wk.removeEventListener('error',error);};
  Promise.allSettled(height?[...dec,height]:dec).then(releaseListeners);
  const api={bytes,blocks,ids,cancel:dispose,claim(){
    if(claimed||disposed)return null;
    claimed=true;clearTimeout(timer);delete window.__m3Early;mark('claim');
    return {bytes,blocks,ids,worker:failed?null:wk,heightSource,
      height:height?()=>height.then(out=>{if(released){if(ready.delete(-3))close(out);throw Error('M12g released');}ready.delete(-3);mark('hl-take');return out;}):null,
      m11Warm:warm,stream:stream?(i,fn)=>{const id=-i-1;readers.set(id,fn);drain(id);return dec[i];}:null,
      streamStats:()=>({held,peak}),
      take(i){if(!m12g&&!m12gRecover)return dec[i].then(out=>{ready.delete(-i-1);mark('take-'+i);return out;});return dec[i].then(async out=>{
        // Decoding is speculative until the entire original pack is verified.
        // Never upload a half from a truncated/inconsistent response.
        if(m12g)try{await bytes;}catch(e){if(ready.delete(-i-1))close(out);throw e;}
        if(released){if(ready.delete(-i-1))close(out);throw Error('M12g released');}
        ready.delete(-i-1);mark('take-'+i);return out;
      });},
      // On an init failure close available bitmaps, including any still resolving.
      release(){if(m12gRecover){
        released=true;
        for(const [id,d] of pending){pending.delete(id);if(stream&&id!==-3)cancelStream(id);d.reject(Error('M12g early released'));}
        for(const [id,out] of ready){ready.delete(id);close(out);}
        for(const p of posted||[])p.reject(Error('M12g early released'));
      }if(stream)for(const id of [-1,-2]){const d=pending.get(id);pending.delete(id);cancelStream(id);d?.reject(Error('M11 released'));}for(let i=0;i<2;i++)dec[i].then(out=>{if(ready.delete(-i-1))close(out);},()=>{});height?.then(out=>{if(ready.delete(-3))close(out);},()=>{});}
    };
  }};
  window.__m3Early=api;
  const timer=setTimeout(dispose,20000);
  window.addEventListener('pagehide',dispose,{once:true});
})();

// M6: use promises for exact JSON while modules are loading. If the early
// script or any fetch fails, app boot follows its ordinary error path.
(()=>{
  if(window.top!==window.self)return;
  const files=['data/catalog.json','data/borders-lo.json','data/capitals.json','data/population.json','data/area.json'];
  const pending={};
  for(const u of files){
    const opt=new URLSearchParams(location.search).get('m12frings');
    if(u==='data/borders-lo.json'&&(opt==='2'||opt==='1'&&!navigator.serviceWorker?.controller)&&typeof Worker==='function'){
      // Opt-in, bounded, exact same URL & fallback. Worker is terminated on all outcomes.
      const p=pending[u]=new Promise((resolve,reject)=>{
        let wk,timer,done=false;
        const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);wk?.terminate();window.removeEventListener('pagehide',onHide);err?reject(err):resolve(value)};
        const onHide=()=>finish(Error('M12f pagehide'));
        try{
          wk=new Worker('js/rings-worker.js',{type:'module'});
          timer=setTimeout(()=>finish(Error('M12f rings timeout')),3500);
          window.addEventListener('pagehide',onHide,{once:true});
          wk.onerror=()=>finish(Error('M12f rings worker'));
          wk.onmessage=e=>{
            const v=e.data;if(v.error||!(v.rings instanceof Map)){finish(Error(v.error||'M12f malformed rings'));return;}
            performance.mark('w-m12f-rings-ready',{detail:{prepareMs:v.prepareMs,groups:v.rings.size}});
            performance.mark('w-m6-geo-borders-lo.json');finish(null,v.rings);
          };
        }catch(e){finish(e);}
      });p.catch(()=>{performance.mark('w-m12f-rings-fallback')});continue;
    }
    const p=pending[u]=fetch(u).then(r=>{if(!r.ok)throw Error(u+': '+r.status);return r.json();}).then(v=>{performance.mark('w-m6-geo-'+u.split('/').pop());return v;});
    p.catch(()=>{});
  }
  window.__m6Geo=pending;
})();

// M12 testing utility, never automatic. The caller explicitly opts in and
// invokes the function only when intro and base/relief are settled.
(()=>{
  if(new URLSearchParams(location.search).get('m12hydrate')!=='1')return;
  window.__m12Hydrate=async()=>{
    if(!navigator.serviceWorker?.controller||!navigator.locks||document.hidden||
       document.querySelector('#splash')||!performance.getEntriesByName('w-fields').length||
       !performance.getEntriesByName('w-hl').length)throw Error('M12 hydrate requires a settled controlled page');
    return navigator.locks.request('travel-lights-m12-base-planar-v1',{ifAvailable:true},async lock=>{
      if(!lock)throw Error('M12 hydration busy');
      const ac=new AbortController();let wk,timer;
      const stop=()=>ac.abort();
      // Cancel immediately on navigation, visibility change or interaction.
      for(const n of ['pointerdown','keydown','wheel','pagehide','visibilitychange'])window.addEventListener(n,stop,{capture:true,once:true});
      document.addEventListener('visibilitychange',stop,{once:true});
      try{
        const get=(u,format)=>fetch(u,{priority:'low',signal:ac.signal}).then(r=>{if(!r.ok)throw Error(u);return r[format]();});
        const [buf,blocks]=await Promise.all([get('img/fv4/base.webp','arrayBuffer'),get('img/fv4/blocks.json','json')]);
        if(ac.signal.aborted)throw Error('M12 aborted');
        wk=new Worker('js/fields-worker.js');
        const result=await new Promise((resolve,reject)=>{
          ac.signal.addEventListener('abort',()=>reject(Error('M12 aborted')),{once:true});
          wk.onmessage=e=>e.data.m12built?resolve(e.data.m12built):reject(Error(e.data.err||'M12 build'));
          wk.onerror=()=>reject(Error('M12 worker error'));
          timer=setTimeout(()=>reject(Error('M12 hydration timeout')),30000);
          wk.postMessage({id:-12,m12build:true,buf,blocks},[buf]);
        });
        try{localStorage.setItem('world-m12-planar-v1-975d0716','1');}catch{}
        return result;
      }finally{clearTimeout(timer);wk?.terminate();for(const n of ['pointerdown','keydown','wheel','pagehide','visibilitychange'])window.removeEventListener(n,stop,true);document.removeEventListener('visibilitychange',stop);}
    });
  };
})();

// M12b: experiment only. Start the existing ES module and singleton earlier,
// on the real canvas after parsing it. No second context, assets or pixel data.
(()=>{
  if(window.top!==window.self||document.hidden)return;
  const q=new URLSearchParams(location.search),mode=q.get('m12prewarm');
  // Leave the first IIFE (all original transfers and Worker decodes) untouched.
  // Let app's existing boot own GL creation after it starts catalogue requests.
  if(q.get('m12jorder')==='1'){performance.mark('w-m12j-prewarm-deferred');return;}
  if(mode!=='1'&&mode!=='2'||mode==='1'&&navigator.serviceWorker?.controller)return;
  const mark=n=>performance.mark('w-m12b-'+n);
  mark('prewarm-start');
  const canvases=()=>document.getElementById('fields')?.isConnected&&document.getElementById('globe')?.isConnected;
  const dom=canvases()?Promise.resolve(true):new Promise(resolve=>{
    let timer;const done=v=>{clearTimeout(timer);ob.disconnect();resolve(v);};
    const ob=new MutationObserver(()=>{if(canvases())done(true);});
    ob.observe(document.documentElement,{childList:true,subtree:true});
    timer=setTimeout(()=>done(false),2000);
  });
  // Same resolved ES-module URL the app imports; browser module map deduplicates.
  Promise.all([import('./fields.js'),dom]).then(([mod,ok])=>{
    if(!ok||document.hidden||window._fields||!canvases())return;
    mark('prewarm-init');
    const f=mod.fields();
    performance.mark('w-m12b-prewarm-done',{detail:{ok:!!f.ok}});
  }).catch(()=>mark('prewarm-fallback'));
})();
