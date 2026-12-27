/* Diagnostic fixture only. No app state writes, no timing verdict. */
(()=>{
  const LIMIT=12000,RLIMIT=30000;let rows=[],raf=[],dropped=0,rafDropped=0,current=null;
  const readStep=()=>{try{return sessionStorage.getItem('world-gstep')}catch{return null}};
  const origin=performance.timeOrigin,initialStored=readStep();
  const rafTick=t=>{if(raf.length<RLIMIT)raf.push(t);else rafDropped++;requestAnimationFrame(rafTick)};requestAnimationFrame(rafTick);
  window.__m14AdaptiveTrace={
    before(t,previousLoop,moving,f,p,g,phase){
      if(rows.length>=LIMIT){dropped++;current=null;return;}
      current={t,previousLoop,moving,phase,hidden:document.hidden,step:f?.step??null,ready:!!f?.ready,full:!!(f?.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)),pumped:f?.pumped??0,jobs:f?.jobs?.length??null,pumpCount:f?.pumpN??0,frame:g._nR,renderMs:g._msR??null,fieldMs:g._msF??null,zoom:g.k,curvature:g.curv,buffer:f?.c?[f.c.width,f.c.height]:null,previousRender:p.last??0,nBefore:p.n||0,sumBefore:p.sum||0,doneBefore:!!p.done};
    },
    after(f,p){if(!current)return;current.stepAfter=f?.step??null;current.nAfter=p.n||0;current.sumAfter=p.sum||0;current.avg=p.avg??null;current.doneAfter=!!p.done;if(current.stepAfter!==current.step)current.storedAfter=readStep();rows.push(current);current=null;},
    drain(){const d={origin,initialStored,storedNow:readStep(),t:performance.now(),focus:document.hasFocus(),visibility:document.visibilityState,rows,raf,dropped,rafDropped};rows=[];raf=[];dropped=rafDropped=0;return d;}
  };
})();
