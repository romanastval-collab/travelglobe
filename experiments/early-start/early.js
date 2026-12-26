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
    const m=e.data;if(m.id!==-1&&m.id!==-2)return;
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
      try{wk.postMessage({id:-i-1,strip:1024,parts},parts.map(p=>p.buf));mark('post-'+i);}
      catch(e){pending.delete(-i-1);reject(e);}
    });
  }));
  for(const p of dec)p.catch(()=>{});
  const releaseListeners=()=>{wk.removeEventListener('message',onmessage);wk.removeEventListener('error',error);};
  Promise.allSettled(dec).then(releaseListeners);
  const api={bytes,blocks,ids,cancel:dispose,claim(){
    if(claimed||disposed)return null;
    claimed=true;clearTimeout(timer);delete window.__m3Early;mark('claim');
    return {bytes,blocks,ids,worker:failed?null:wk,
      take(i){return dec[i].then(out=>{ready.delete(-i-1);mark('take-'+i);return out;});},
      // On an init failure close available bitmaps, including any still resolving.
      release(){for(let i=0;i<2;i++)dec[i].then(out=>{if(ready.delete(-i-1))close(out);},()=>{});}
    };
  }};
  window.__m3Early=api;
  const timer=setTimeout(dispose,20000);
  window.addEventListener('pagehide',dispose,{once:true});
})();
