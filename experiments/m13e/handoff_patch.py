"""M13e, applied only to the 248-file pinned M12k copy. Never enables M13b/c."""
def once(s,a,b):
    if s.count(a)!=1: raise ValueError(f'anchor {a[:90]!r}: {s.count(a)}')
    return s.replace(a,b)

def early(s):
    return once(s,"  document.documentElement.classList.add('still388');", """  document.documentElement.classList.add('still388');
  // Pre-paint only, opt-in. Diagnostic trace is required to prove a real draw.
  if(q.get('m13e')==='1'&&q.get('m12ktrace')==='1'){
    try{if(localStorage.getItem('world-view')==='map')return;}catch{return;}
    document.documentElement.classList.add('m13e-handoff','m13e-wait');
  }""")

def css(s):
    return s+"""
/* M13e: shorten only the static presentation. Existing layers, colors, curves
   and keyframes are unchanged. All animations are held before the receipt. */
html.still388.m13e-handoff #splash::before {animation-delay:120ms;animation-duration:560ms}
html.still388.m13e-handoff #splash::after {animation-delay:160ms;animation-duration:600ms}
html.still388.m13e-handoff #splash .wm {animation-delay:0ms;animation-duration:460ms}
html.still388.m13e-handoff body .lights {animation-delay:60ms;animation-duration:500ms}
html.still388.m13e-handoff #sheet,html.still388.m13e-handoff #tiles,html.still388.m13e-handoff #topbar {
  animation-delay:780ms;animation-duration:280ms
}
html.still388.m13e-handoff.m13e-wait #splash::before,html.still388.m13e-handoff.m13e-wait #splash::after,
html.still388.m13e-handoff.m13e-wait #splash .wm,html.still388.m13e-handoff.m13e-wait body .lights,
html.still388.m13e-handoff.m13e-wait #sheet,html.still388.m13e-handoff.m13e-wait #tiles,html.still388.m13e-handoff.m13e-wait #topbar{
  animation-play-state:paused
}
"""

def app(s):
    # Early opt-in class may exist before the mode has been read. Remove it
    # from non-still/non-Passport branches so legacy/map/accessibility are exact.
    s=once(s,"document.documentElement.classList.toggle('still388',still);",
        """document.documentElement.classList.toggle('still388',still);
  if(!still||!passMode()||globe.mapMode)document.documentElement.classList.remove('m13e-handoff','m13e-wait');""")
    s=once(s,"document.documentElement.classList.remove('still388','still-wait-surface');",
        "document.documentElement.classList.remove('still388','still-wait-surface','m13e-handoff','m13e-wait');")
    s=once(s,"  const root=document.documentElement;\n  sp.style.setProperty('--cx',L.cx+'px');",
        """  const root=document.documentElement;
  const fast=root.classList.contains('m13e-handoff')&&passMode()&&!globe.mapMode&&!!fields().m12kTrace;
  if(!fast)root.classList.remove('m13e-handoff','m13e-wait');
  const fastEntered=performance.now();
  // Static composition is already at its final pose. The old orbitActive bit
  // only caps the fields draw at DPR 2; let its existing DPR3 sizing path run
  // from the very first actual draw. No texture, shader or step change.
  if(fast)globe.orbitActive=false;
  sp.style.setProperty('--cx',L.cx+'px');""")
    s=once(s,"  let timer=0, headerTimer=0, raf=0, stopped=false, synced=false, prepared=false, resume=()=>{};",
        """  let timer=0, headerTimer=0, raf=0, stopped=false, synced=false, prepared=false, resume=()=>{};
  let fastFrame=0,fastTimer=0,fastAbandoned=false,fastStarted=false,fastPlanned=null,confirmedAt=null;
  let fastProof=null,fastReadyFrames=0;
  let fastAbort=()=>{};
  const fieldCanvas=$('#fields');
  const cancelFast=()=>{clearTimeout(fastTimer);cancelAnimationFrame(fastFrame);fastTimer=fastFrame=0;};
  const lostDuringIntro=()=>{if(fast&&!stopped&&!fastAbandoned)fastAbort('context-lost');};
  const resizedDuringIntro=()=>{if(fast&&!stopped&&!fastAbandoned)fastAbort('viewport-changed');};
  if(fast){
    fieldCanvas?.addEventListener('webglcontextlost',lostDuringIntro);
    window.addEventListener('resize',resizedDuringIntro,{passive:true});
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
    const entries=performance.getEntriesByName('w-m12k-full-submitted');
    const m=entries[entries.length-1],d=m?.detail;
    if(!d||m.startTime<fastEntered||d.epoch!==f.initEpoch||d.gen!==f.gen||d.step!==1||
       !d.height||!d.ice||d.hw<1||d.buffer?.[0]!==w||d.buffer?.[1]!==h)return null;
    return {epoch:d.epoch,gen:d.gen,buffer:[w,h],step:d.step,fullSubmitMs:m.startTime};
  };""")
    # Keep late veil/fallback from baseline; do not make a late scene use a new
    # compositing effect. On slow starts the fast branch is abandoned at .9s.
    a="""      resume=()=>{
        if(stopped||!synced||!surfaceVisible)return;"""
    b="""      // M13e is admitted only early enough to finish the complete timeline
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
        fastAbandoned=true;fastStarted=false;fastPlanned=null;cancelFast();
        clearTimeout(timer);clearTimeout(headerTimer);
        root.classList.remove('m13e-handoff','m13e-wait');
        // Restore the original animation names, timing, start clock and
        // existing resource watchdog. No early success receipt on fallback.
        for(const a of layers){a.play();a.startTime=origin;}
        performance.mark('w-m13e-fallback',{detail:{reason,origin}});
        if(m12Observe)performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:origin+3500}});
        legacyResume();
      };
      const fastStart=proof=>{
        if(stopped||fastStarted||fastAbandoned)return;
        fastStarted=true;fastProof=proof;cancelFast();
        const at=performance.now(),controlAt=at+780,endAt=at+1060;
        fastPlanned=endAt;
        root.classList.remove('m13e-wait');
        // Same CSS animation objects/easing. Explicit shared navigation clock,
        // starting after two consecutive verified frame opportunities.
        for(const a of layers){a.currentTime=0;a.play();a.startTime=at;}
        root.classList.remove('still-wait-surface');
        performance.mark('w-m13e-reveal-start',{detail:{...proof,firstConfirmedAt:confirmedAt,origin,plannedEnd:endAt}});
        if(m12Observe)performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:endAt}});
        headerTimer=setTimeout(prepare,Math.max(0,Math.ceil(controlAt-200-performance.now())));
        const tick=()=>{
          if(stopped||fastAbandoned)return;
          const left=endAt-performance.now();
          if(left>0)timer=setTimeout(tick,Math.ceil(left));
          else if(!receipt())fastAbort('receipt-invalid-at-end');
          else finish();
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
      skipped.then(()=>{if(fast){fastAbandoned=true;fastStarted=false;fastPlanned=null;cancelFast();MARK('m13e-skip');}showSurface('skipped',false);finish();});"""
    s=once(s,a,b)
    s=once(s,"        if(m12Observe)performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:origin+3500}});\n        for(const effect of layers)effect.startTime=origin;\n        synced=true;resume();",
      """        if(m12Observe&&(!fast||fastAbandoned))performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:origin+3500}});
        if(!fast||fastAbandoned)for(const effect of layers)effect.startTime=origin;
        synced=true;
        if(fast&&!fastAbandoned)fastTimer=setTimeout(()=>fastAbort('admission-timer'),Math.max(0,900-performance.now()));
        resume();""")
    s=once(s,"    stopped=true;clearTimeout(timer);clearTimeout(headerTimer);cancelAnimationFrame(raf);\n    if(!surfaceVisible)",
      """    stopped=true;clearTimeout(timer);clearTimeout(headerTimer);cancelAnimationFrame(raf);
    cancelFast();
    fieldCanvas?.removeEventListener('webglcontextlost',lostDuringIntro);
    window.removeEventListener('resize',resizedDuringIntro);
    if(!surfaceVisible)""")
    s=once(s,"  root.classList.remove('still388');\n  if(new URLSearchParams(location.search).get('m12relief')",
      "  root.classList.remove('still388','m13e-handoff','m13e-wait');\n  if(new URLSearchParams(location.search).get('m12relief')")
    s=once(s,"reliefFullyFaded:!!f.tHL&&at-f.hlT0>=400,plannedEnd:origin+3500,lateBy:Math.max(0,at-origin-3500)}});",
      """reliefFullyFaded:!!f.tHL&&at-f.hlT0>=400,plannedEnd:fastPlanned??origin+3500,lateBy:Math.max(0,at-(fastPlanned??origin+3500))}});
    if(fastStarted&&!fastAbandoned&&fastProof)performance.mark('w-m13e-handoff',{detail:{...fastProof,plannedEnd:fastPlanned,actualEnd:at}});""")
    return s

PATCH={'js/still396.js':early,'css/still388.css':css,'js/app.js':app}
