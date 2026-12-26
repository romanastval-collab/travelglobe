// M12b: experiment only. Start the existing ES module and singleton earlier,
// on the real canvas after parsing it. No second context, assets or pixel data.
(()=>{
  if(window.top!==window.self||document.hidden)return;
  const mode=new URLSearchParams(location.search).get('m12prewarm');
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
