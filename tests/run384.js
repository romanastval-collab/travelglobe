const panel=document.getElementById('review381');
panel.querySelector('button').onclick=()=>location.reload();
const show=()=>panel.classList.add('visible');
if(window.orbitIsolated){
  const done=new MutationObserver(()=>{
    if(!document.getElementById('splash')){done.disconnect();show()}
  });
  done.observe(document.body,{childList:true});
  setTimeout(show,8000);
  const old=location.pathname.endsWith('/home-382.html');
  import(old?'../js/orbit-382.mjs':'../js/orbit-384.mjs').catch(e=>{show();window.worldFail?.();console.error(e)});
}else{
  show();document.getElementById('splash')?.remove();
  document.body.prepend('Не удалось запустить безопасное сравнение.');
}
