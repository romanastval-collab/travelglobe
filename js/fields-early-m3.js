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
  const bytes=get('img/fv4/base.webp','arrayBuffer').then(v=>{mark('bytes');return v;});
  const blocks=get('img/fv4/blocks.json','json');
  const ids=get('img/fields_ids.json','json');
  for(const p of [bytes,blocks,ids])p.catch(()=>{});
  const pending=new Map(), ready=new Map();
  let failed=false, claimed=false, disposed=false;
  const dispose = () => {
    if(claimed||disposed)return;disposed=true;
    for(const d of pending.values())d.reject(Error('early disposed'));
    pending.clear();for(const out of ready.values())close(out);ready.clear();
    wk.terminate();if(window.__m3Early===api)delete window.__m3Early;
  };
  const error = () => {
    failed=true;
    for(const d of pending.values())d.reject(Error('early worker error'));
    pending.clear();
    if(!claimed)wk.terminate();
  };
  const onmessage=e=>{
    const m=e.data;if(m.id!==-1&&m.id!==-2&&m.id!==-3)return;
    const d=pending.get(m.id);if(!d){close(m.out);return;}
    pending.delete(m.id);
    if(m.err){d.reject(Error(m.err));return;}
    ready.set(m.id,m.out);mark('decode-'+(-m.id-1));d.resolve(m.out);
  };
  wk.addEventListener('message',onmessage);
  wk.addEventListener('error',error);
  const dec=[0,1].map(i=>Promise.all([bytes,blocks]).then(([buf,bj])=>{
    if(failed||disposed)throw Error('early worker unavailable');
    const e=bj.pk?.base?.['b'+i];
    if(!e||e.length!==4||e.some(x=>!Number.isInteger(x)||x<0)||e[1]===0||e[3]===0||e[0]+e[1]>buf.byteLength||e[2]+e[3]>buf.byteLength)throw Error('invalid base manifest');
    const parts=[{buf:buf.slice(e[0],e[0]+e[1]),w:2048,h:2048},{buf:buf.slice(e[2],e[2]+e[3]),w:2048,h:2048}];
    return new Promise((resolve,reject)=>{
      pending.set(-i-1,{resolve,reject});
      try{wk.postMessage({id:-i-1,strip:1024,parts,m10cpu:new URLSearchParams(location.search).get('m10cpu')==='1'},parts.map(p=>p.buf));mark('post-'+i);}
      catch(e){pending.delete(-i-1);reject(e);}
    });
  }));
  for(const p of dec)p.catch(()=>{});
  // A low-priority fetch during module startup; decode only after both base halves.
  const qs=new URLSearchParams(location.search);
  const heightEnabled=qs.get('m7early')==='1'&&qs.get('packedhl')!=='0'&&!/[?&]hl=4096\b/.test(location.search);
  let height=null;
  if(heightEnabled){
    const raw=fetch('img/hl6-2048-packed-experiment.webp',{priority:'low'}).then(r=>{if(!r.ok)throw Error('M7 packed HL '+r.status);return r.arrayBuffer()});
    raw.catch(()=>{});
    // M10: when selected, enqueue height after the base inputs have been
    // posted, not after their decoding. Still one worker; base GPU queue stays first.
    const gate=qs.get('m10relief')==='1'?Promise.all([bytes,blocks]):Promise.all(dec);
    height=Promise.all([gate,raw]).then(([,buf])=>{
      if(failed||disposed)throw Error('M7 early worker unavailable');
      return new Promise((resolve,reject)=>{
        pending.set(-3,{resolve,reject});
        try{wk.postMessage({id:-3,strip:1024,parts:[{buf,w:2048,h:1024}]},[buf]);mark('hl-post');}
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
    return {bytes,blocks,ids,worker:failed?null:wk,
      height:height?()=>height.then(out=>{ready.delete(-3);mark('hl-take');return out;}):null,
      take(i){return dec[i].then(out=>{ready.delete(-i-1);mark('take-'+i);return out;});},
      // On an init failure close available bitmaps, including any still resolving.
      release(){for(let i=0;i<2;i++)dec[i].then(out=>{if(ready.delete(-i-1))close(out);},()=>{});height?.then(out=>{if(ready.delete(-3))close(out);},()=>{});}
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
    const p=pending[u]=fetch(u).then(r=>{if(!r.ok)throw Error(u+': '+r.status);return r.json();}).then(v=>{performance.mark('w-m6-geo-'+u.split('/').pop());return v;});
    p.catch(()=>{});
  }
  window.__m6Geo=pending;
})();
