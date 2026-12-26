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
