if(window.orbitIsolated){
  const trip=new URLSearchParams(location.search).has('trip');
  if(trip)localStorage.setItem('moy-globus-data-v1',JSON.stringify({gender:'m',countries:[{id:'380',iso2:'IT',name:'Италия',continent:'europe',region:'Южная Европа',status:'visited',years:[2025],cities:[]}]}));
  import('./preview401.mjs').catch(e=>{window.worldFail?.();console.error(e)});
}else document.body.textContent='Не удалось запустить изолированный просмотр.';
