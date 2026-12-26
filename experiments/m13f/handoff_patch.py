"""M13f, applied only to the 248-file pinned M12k copy. Never enables M13b/c."""
def once(s,a,b):
    if s.count(a)!=1: raise ValueError(f'anchor {a[:90]!r}: {s.count(a)}')
    return s.replace(a,b)

def early(s):
    return once(s,"  document.documentElement.classList.add('still388');", """  document.documentElement.classList.add('still388');
  // Pre-paint only, opt-in. Diagnostic trace is required to prove a real draw.
  if(q.get('m13f')==='1'&&q.get('m12ktrace')==='1'){
    try{if(localStorage.getItem('world-view')==='map')return;}catch{return;}
    document.documentElement.classList.add('m13f-handoff','m13f-wait');
  }""")

def css(s):
    return s+"""
/* M13f: shorten only the static presentation. Existing layers, colors, curves
   and keyframes are unchanged. All animations are held before the receipt. */
html.still388.m13f-handoff #splash::before {animation-delay:120ms;animation-duration:560ms}
html.still388.m13f-handoff #splash::after {animation-delay:160ms;animation-duration:600ms}
html.still388.m13f-handoff #splash .wm {animation-delay:0ms;animation-duration:460ms}
html.still388.m13f-handoff body .lights {animation-delay:60ms;animation-duration:500ms}
html.still388.m13f-handoff #sheet,html.still388.m13f-handoff #tiles,html.still388.m13f-handoff #topbar {
  animation-delay:780ms;animation-duration:280ms
}
html.still388.m13f-handoff.m13f-wait #splash::before,html.still388.m13f-handoff.m13f-wait #splash::after,
html.still388.m13f-handoff.m13f-wait #splash .wm,html.still388.m13f-handoff.m13f-wait body .lights,
html.still388.m13f-handoff.m13f-wait #sheet,html.still388.m13f-handoff.m13f-wait #tiles,html.still388.m13f-handoff.m13f-wait #topbar{
  animation-play-state:paused
}
"""

def app(s):
    # Early opt-in class may exist before the mode has been read. Remove it
    # from non-still/non-Passport branches so legacy/map/accessibility are exact.
    s=once(s,"document.documentElement.classList.toggle('still388',still);",
        """document.documentElement.classList.toggle('still388',still);
  if(!still||!passMode()||globe.mapMode)document.documentElement.classList.remove('m13f-handoff','m13f-wait');""")
    s=once(s,"document.documentElement.classList.remove('still388','still-wait-surface');",
        "document.documentElement.classList.remove('still388','still-wait-surface','m13f-handoff','m13f-wait');")
    s=once(s,"  const root=document.documentElement;\n  sp.style.setProperty('--cx',L.cx+'px');",
        """  const root=document.documentElement;
  const fast=root.classList.contains('m13f-handoff')&&passMode()&&!globe.mapMode&&!!fields().m12kTrace;
  if(!fast)root.classList.remove('m13f-handoff','m13f-wait');
  const fastEntered=performance.now();
  // Static composition is already at its final pose. The old orbitActive bit
  // only caps the fields draw at DPR 2; let its existing DPR3 sizing path run
  // from the very first actual draw. No texture, shader or step change.
  if(fast)globe.orbitActive=false;
  sp.style.setProperty('--cx',L.cx+'px');""")
    s=once(s,"  let timer=0, headerTimer=0, raf=0, stopped=false, synced=false, prepared=false, resume=()=>{};",
        """  let timer=0, headerTimer=0, raf=0, stopped=false, synced=false, prepared=false, resume=()=>{};
  let fastFrame=0,fastTimer=0,fastAbandoned=false,fastStarted=false,fastPlanned=null,confirmedAt=null;
  let fastProof=null,fastReadyFrames=0,cachedReceipt=null,resizeFrame=0;
  let fastAbort=()=>{};
  const fieldCanvas=$('#fields'),vv=window.visualViewport;
  const cancelFast=()=>{clearTimeout(fastTimer);cancelAnimationFrame(fastFrame);fastTimer=fastFrame=0;};
  // Window, visual viewport, layout and renderer must all remain identical.
  // Read only at admission, resize/scroll, and handoff, never on every RAF.
  const snapshot=()=>{
    const scale=Math.min(3,globe.dpr||1,3000/Math.max(globe.w,globe.h));
    return {geometry:[innerWidth,innerHeight,devicePixelRatio,root.clientWidth,root.clientHeight,
      vv?1:0,...(vv?[vv.width,vv.height,vv.scale,vv.offsetLeft,vv.offsetTop]:[]),
      globe.w,globe.h,globe.dpr,globe.canvas.width,globe.canvas.height,
      Math.round(globe.w*scale),Math.round(globe.h*scale)],
      buffer:[fieldCanvas?.width,fieldCanvas?.height]};
  };
  const identical=(a,b)=>a.length===b.length&&a.every((x,i)=>Number.isFinite(x)&&x===b[i]);
  const initialViewport=fast?snapshot():null;
  let lastBuffer=initialViewport?.buffer,fullBufferSeen=fast&&identical(lastBuffer,initialViewport.geometry.slice(-2));
  if(fast)performance.mark('w-m13f-viewport-initial',{detail:initialViewport});
  const checkViewport=(stage,log=false)=>{
    if(!fast||stopped||fastAbandoned)return false;
    const after=snapshot(),before={geometry:initialViewport.geometry,buffer:lastBuffer};
    const expected=initialViewport.geometry.slice(-2);
    const sameGeometry=identical(before.geometry,after.geometry),sameBuffer=identical(lastBuffer,after.buffer);
    // Initial WebGL sizing may make exactly one transition to the exact full
    // target. Never allow any other change, a downgrade, or a stale receipt.
    const initialized=!fullBufferSeen&&!fastStarted&&identical(after.buffer,expected);
    const accepted=sameGeometry&&(sameBuffer||initialized);
    if(log||!accepted)performance.mark('w-m13f-viewport-check',{detail:{stage,before,after,expected,sameGeometry,sameBuffer,
      decision:accepted?(sameBuffer?'unchanged':'expected-initialization'):'abort'}});
    if(!accepted){fastAbort('viewport-changed');return false;}
    lastBuffer=after.buffer;
    if(identical(after.buffer,expected))fullBufferSeen=true;
    return true;
  };
  const lostDuringIntro=()=>{if(fast&&!stopped&&!fastAbandoned)fastAbort('context-lost');};
  const resizedDuringIntro=e=>{
    if(!fast||stopped||fastAbandoned)return;
    const stage=e.target===vv?'visualViewport-'+e.type:'window-'+e.type;
    if(!checkViewport(stage,true))return;
    // The app may update layout later in the same event. Recheck once before
    // a subsequent paint; an actual resize always abandons the fast path.
    if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;checkViewport('resize-frame',true);});
  };
  const detachFast=()=>{
    cancelAnimationFrame(resizeFrame);resizeFrame=0;
    fieldCanvas?.removeEventListener('webglcontextlost',lostDuringIntro);
    window.removeEventListener('resize',resizedDuringIntro);
    vv?.removeEventListener('resize',resizedDuringIntro);
    vv?.removeEventListener('scroll',resizedDuringIntro);
  };
  if(fast){
    fieldCanvas?.addEventListener('webglcontextlost',lostDuringIntro);
    window.addEventListener('resize',resizedDuringIntro,{passive:true});
    vv?.addEventListener('resize',resizedDuringIntro,{passive:true});
    vv?.addEventListener('scroll',resizedDuringIntro,{passive:true});
  }
  const receipt=()=>{
    if(!surfaceVisible||document.hidden||!passMode()||globe.mapMode||globe.orbitActive||!globe._FG)return null;
    const f=fields();
    if(!f.ok||f.lost||f.m12hLost||!f.ready||!f.tHL||!f.iceOn||f.step!==1||
       !f.baseGen.every(x=>x===f.gen)||f.gl?.isContextLost()||!f.m12kReceipt?.full||
       window._fnohl||canvases.some(el=>el.style.visibility==='hidden'))return null;
    const scale=Math.min(3,globe.dpr||1,3000/Math.max(globe.w,globe.h))*f.step;
    const w=Math.round(globe.w*scale),h=Math.round(globe.h*scale);
    if(f.c.width!==w||f.c.height!==h)return null;
    if(cachedReceipt&&cachedReceipt.epoch===f.initEpoch&&cachedReceipt.gen===f.gen&&
       cachedReceipt.buffer[0]===w&&cachedReceipt.buffer[1]===h)return cachedReceipt;
    cachedReceipt=null;
    const entries=performance.getEntriesByName('w-m12k-full-submitted');
    const m=entries[entries.length-1],d=m?.detail;
    if(!d||m.startTime<fastEntered||d.epoch!==f.initEpoch||d.gen!==f.gen||d.step!==1||
       !d.height||!d.ice||d.hw<1||d.buffer?.[0]!==w||d.buffer?.[1]!==h)return null;
    return cachedReceipt={epoch:d.epoch,gen:d.gen,buffer:[w,h],step:d.step,fullSubmitMs:m.startTime};
  };""")
    # Keep late veil/fallback from baseline; do not make a late scene use a new
    # compositing effect. On slow starts the fast branch is abandoned at .9s.
    a="""      resume=()=>{
        if(stopped||!synced||!surfaceVisible)return;"""
    b="""      // M13f is admitted only early enough to finish the complete timeline
      // by the 2s navigation budget. Slow/no-GL/lost paths go back to M12k.
      const legacyResume=()=>{
        if(stopped||!synced||!surfaceVisible)return;"""
    s=once(s,a,b)
    a="""        tick();
      };
      skipped.then(()=>{showSurface('skipped',false);finish();});"""
    b="""        tick();
      };
      fastAbort=reason=>{
        if(!fast||fastAbandoned||stopped)return;
        fastAbandoned=true;fastStarted=false;fastPlanned=null;cancelFast();detachFast();cachedReceipt=null;
        clearTimeout(timer);clearTimeout(headerTimer);
        // A late resize/loss may happen after controls were prepared. Re-arm
        // the original intro interaction guard before restoring its clock.
        if(prepared){
          prepared=false;
          document.body.classList.add('intro');
          $('#sheet').style.transform='translateY('+appH()+'px)';
        }
        root.classList.remove('m13f-handoff','m13f-wait');
        // Restore the original animation names, timing, start clock and
        // existing resource watchdog. No early success receipt on fallback.
        for(const a of layers){a.play();a.startTime=origin;}
        performance.mark('w-m13f-fallback',{detail:{reason,origin}});
        if(m12Observe)performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:origin+3500}});
        legacyResume();
      };
      const fastStart=proof=>{
        if(stopped||fastStarted||fastAbandoned)return;
        if(!checkViewport('admission'))return;
        fastStarted=true;fastProof=proof;cancelFast();
        const at=performance.now(),controlAt=at+780,endAt=at+1060;
        fastPlanned=endAt;
        root.classList.remove('m13f-wait');
        // Same CSS animation objects/easing. Explicit shared navigation clock,
        // starting after two consecutive verified frame opportunities.
        for(const a of layers){a.currentTime=0;a.play();a.startTime=at;}
        root.classList.remove('still-wait-surface');
        performance.mark('w-m13f-reveal-start',{detail:{...proof,firstConfirmedAt:confirmedAt,origin,plannedEnd:endAt}});
        if(m12Observe)performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:endAt}});
        headerTimer=setTimeout(prepare,Math.max(0,Math.ceil(controlAt-200-performance.now())));
        const tick=()=>{
          if(stopped||fastAbandoned)return;
          const left=endAt-performance.now();
          if(left>0)timer=setTimeout(tick,Math.ceil(left));
          else {
            if(!checkViewport('handoff'))return;
            const final=receipt();
            if(!final||final!==fastProof)fastAbort('receipt-invalid-at-end');
            else finish();
          }
        };
        tick();
      };
      const pollFast=()=>{
        fastFrame=0;
        if(stopped||fastAbandoned||fastStarted||!synced)return;
        if(isOver()){finish();return;}
        const now=performance.now();
        // Keep a minimum 350ms wordmark hold after FCP; reserve 1060ms for
        // fades, plus 40ms for final scheduling. No fast path after 900ms.
        if(now>=900){fastAbort('admission-deadline');return;}
        const proof=receipt();
        if(proof){
          if(!confirmedAt)confirmedAt=now;
          fastReadyFrames++;
        }else{confirmedAt=null;fastReadyFrames=0;}
        if(proof&&fastReadyFrames>=2&&now>=origin+350){fastStart(proof);return;}
        fastFrame=requestAnimationFrame(pollFast);
      };
      resume=()=>{
        if(stopped||!synced)return;
        if(!fast||fastAbandoned){legacyResume();return;}
        if(!fastStarted&&!fastFrame)pollFast();
      };
      skipped.then(()=>{if(fast){fastAbandoned=true;fastStarted=false;fastPlanned=null;cancelFast();detachFast();MARK('m13f-skip');}showSurface('skipped',false);finish();});"""
    s=once(s,a,b)
    s=once(s,"        if(m12Observe)performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:origin+3500}});\n        for(const effect of layers)effect.startTime=origin;\n        synced=true;resume();",
      """        if(m12Observe&&(!fast||fastAbandoned))performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:origin+3500}});
        if(!fast||fastAbandoned)for(const effect of layers)effect.startTime=origin;
        synced=true;
        if(fast&&!fastAbandoned)fastTimer=setTimeout(()=>fastAbort('admission-timer'),Math.max(0,900-performance.now()));
        resume();""")
    s=once(s,"    stopped=true;clearTimeout(timer);clearTimeout(headerTimer);cancelAnimationFrame(raf);\n    if(!surfaceVisible)",
      """    stopped=true;clearTimeout(timer);clearTimeout(headerTimer);cancelAnimationFrame(raf);
    cancelFast();detachFast();cachedReceipt=null;
    if(!surfaceVisible)""")
    s=once(s,"  root.classList.remove('still388');\n  if(new URLSearchParams(location.search).get('m12relief')",
      "  root.classList.remove('still388','m13f-handoff','m13f-wait');\n  if(new URLSearchParams(location.search).get('m12relief')")
    s=once(s,"reliefFullyFaded:!!f.tHL&&at-f.hlT0>=400,plannedEnd:origin+3500,lateBy:Math.max(0,at-origin-3500)}});",
      """reliefFullyFaded:!!f.tHL&&at-f.hlT0>=400,plannedEnd:fastPlanned??origin+3500,lateBy:Math.max(0,at-(fastPlanned??origin+3500))}});
    if(fastStarted&&!fastAbandoned&&fastProof)performance.mark('w-m13f-handoff',{detail:{...fastProof,plannedEnd:fastPlanned,actualEnd:at}});""")
    return s

PATCH={'js/still396.js':early,'css/still388.css':css,'js/app.js':app}
