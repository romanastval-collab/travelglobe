const panel=document.getElementById('review381');
panel.querySelector('#again381').onclick=()=>location.reload();
const show=()=>panel.classList.add('visible');
if(window.orbitIsolated){
  const done=new MutationObserver(()=>{
    if(!document.getElementById('splash')){done.disconnect();show()}
  });
  done.observe(document.body,{childList:true});
  setTimeout(show,8000);
  const trip=new URLSearchParams(location.search).has('trip');
  if(trip){const link=document.getElementById('trip397');link.href='tests/orbit-381.html?v=398';link.textContent='Без поездок'}
  if(trip)localStorage.setItem('moy-globus-data-v1',JSON.stringify({gender:'m',countries:[{id:'380',iso2:'IT',name:'Италия',continent:'europe',region:'Южная Европа',status:'visited',years:[2025],cities:[]}]}));
  import('./preview397.mjs?v=398').catch(e=>{show();window.worldFail?.();console.error(e)});
}else{
  show();document.getElementById('splash')?.remove();
  document.body.prepend('Не удалось запустить безопасное сравнение.');
}
// Local performance measurements only. The comparison never sends telemetry.
if (window.orbitIsolated) {
  const frames=[];
  function sample(t) {
    frames.push(t);
    const end=performance.getEntriesByName('w-end')[0]?.startTime;
    if(!end && t<15000) return requestAnimationFrame(sample);
    const start=performance.getEntriesByName('first-contentful-paint')[0]?.startTime
      ?? document.querySelector('.lights b')?.getAnimations?.()[0]?.startTime;
    if(end==null || start==null) return;
    const gaps=frames.slice(1).map((v,i)=>v-frames[i]).sort((a,b)=>a-b);
    const stats={duration:Math.round(end-start),frames:frames.length,
      p95:Math.round(gaps[Math.floor(gaps.length*.95)]||0),peak:Math.round(gaps.at(-1)||0)};
    console.info('TL Orbit '+JSON.stringify(stats));
    if(new URLSearchParams(location.search).has('measure')){
      const label=document.createElement('output');
      label.textContent=stats.duration+' мс · p95 '+stats.p95+' мс · макс. '+stats.peak+' мс';
      Object.assign(label.style,{position:'absolute',top:'100%',marginTop:'5px',left:'0',right:'0',
        font:'12px system-ui',textAlign:'center',color:'white',background:'#090a10',borderRadius:'14px',padding:'5px'});
      panel.append(label);
    }
  }
  requestAnimationFrame(sample);
}
