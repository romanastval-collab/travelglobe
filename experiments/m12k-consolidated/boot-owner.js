/* M15 Single Flight — only the four immutable startup assets.
 * One response, one owner; no cloning, byte copying, Cache API or GL changes.
 * This exact source is embedded after the CSP meta with an explicit SHA-256 hash.
 */
(()=>{
  if(window.top!==window.self||typeof fetch!=='function'||typeof AbortController!=='function')return;
  const owner=new Map(),q=new URLSearchParams(location.search);
  let timer=0,active=true;
  const mark=(kind,id)=>{try{performance.mark('w-m15-single-'+kind+'-'+id)}catch{}};
  const release=()=>{
    if(!active)return;
    active=false;clearTimeout(timer);window.removeEventListener('pagehide',release);
    for(const entry of owner.values())entry.controller.abort();
    owner.clear();
    if(window.__m15TakeStartup===take)delete window.__m15TakeStartup;
  };
  const take=(url,retry=false)=>{
    const entry=owner.get(url);if(!entry)return;
    owner.delete(url);mark('take',entry.id);
    // Hand the original Response promise to its sole consumer, including its body.
    // Once claimed the request is not owned (or aborted) by this dispatcher.
    if(!owner.size)release();
    if(!retry)return entry.promise;
    // The ordinary path would have fetched after a failed preload. Preserve that
    // one recovery attempt if the speculative request was unusable; no retry on success.
    const recover=()=>{mark('retry',entry.id);return fetch(url,{priority:entry.priority});};
    return entry.promise.then(r=>{
      if(r.ok)return r;
      try{r.body?.cancel().catch(()=>{});}catch{}
      return recover();
    },recover);
  };
  const start=(id,url,priority)=>{
    const controller=new AbortController();
    try{
      const promise=fetch(url,{priority,signal:controller.signal});
      promise.catch(()=>{}); // No unhandled failure while the original loader starts.
      owner.set(url,{id,promise,controller,priority});mark('start',id);
    }catch{controller.abort();} // Ordinary loader still has its original fetch fallback.
  };
  window.__m15TakeStartup=take;
  window.addEventListener('pagehide',release,{once:true});
  timer=setTimeout(release,20000);
  start('base','img/fv4/base.webp','high');
  start('blocks','img/fv4/blocks.json','high');
  start('ids','img/fields_ids.json','high');
  if(q.get('packedhl')!=='0'&&!/[?&]hl=4096\b/.test(location.search))
    start('relief','img/hl6-2048-packed-experiment.webp','low');
  if(!owner.size)release();
})();
