const panel=document.getElementById('review381');
panel.querySelector('button').onclick=()=>location.reload();
const show=()=>panel.classList.add('visible');
if(window.orbitIsolated){
  const done=new MutationObserver(()=>{
    if(!document.getElementById('splash')){done.disconnect();show()}
  });
  done.observe(document.body,{childList:true});
  setTimeout(show,8000);
  const old=location.pathname.endsWith('/home-388.html');
  import(old?'../js/orbit-388.mjs':'../js/orbit-390.mjs').catch(e=>{show();window.worldFail?.();console.error(e)});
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
// Optional local inspection on the comparison page. No network reporting.
if (new URLSearchParams(location.search).has('measure') && document.documentElement.classList.contains('still389')) {
  const title=document.querySelector('#splash .wm svg'), curtain=document.getElementById('splash');
  const checkpoints=[480,1010,1430,1840,1950,2110,2450,3000,3120,3300];
  const samplePhases=()=>{
    const first=performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    if(!curtain.isConnected || !checkpoints.length)return;
    const ms=performance.now()-first;
    if(ms>=checkpoints[0]){
      checkpoints.shift();
      const bounds=title.getBoundingClientRect();
      const op=(q,pseudo)=>Number(getComputedStyle(document.querySelector(q),pseudo).opacity).toFixed(2);
      console.info('TL phase '+JSON.stringify([Math.round(ms),Math.round(100*bounds.width/innerWidth),
        Math.round(bounds.y+bounds.height/2-innerHeight/2),op('.wm'),[...document.querySelectorAll('.lights i')].slice(0,8).map(e=>e.hidden?'-':+getComputedStyle(e).opacity.toFixed(2)),op('#splash','::after'),op('.limb389'),op('#topbar'),op('#sheet'),op('#tiles')]));
    }
    requestAnimationFrame(samplePhases);
  };
  requestAnimationFrame(samplePhases);
}
