"""M14b isolated diagnostic derivative of the exact 248-file M12k build.
No production activation, no M13 candidate. Source hash verification precedes this.
"""
from pathlib import Path
import hashlib, shutil

def once(s,a,b):
    if s.count(a)!=1: raise ValueError(f'expected unique anchor: {a[:90]!r}, got {s.count(a)}')
    return s.replace(a,b,1)

def camera(s):
    # Existing public paths deliberately own their camera destination: preserve
    # their sheet/layout/path-back sequence. A bare deselection owns its own
    # overview return instead of silently leaving a country-scale camera.
    if s.count('select(null);') != 5: raise ValueError('deselect call sites changed')
    s=s.replace('select(null);','select(null, null, {keepCamera:true});')
    return once(s,"  } else if (id && changed) openCountrySheet(id);\n}",
      """  } else if (id && changed) openCountrySheet(id);
  else if (!id && changed && !opts.keepCamera) flyOverview();
}""")

def fields(s):
    s=once(s,'main && g.orbitActive ? 2 : 3','main && g.orbitActive && !g._m14NativeRequest ? 2 : 3')
    return once(s,'    if(jProf)performance.mark(\'w-m12j-gl-submit-end\');\n    if (main) {',
    """    if(jProf)performance.mark('w-m12j-gl-submit-end');
    if (main) {
      // Only after a real main-canvas draw, once per startup. The usual first
      // M12k submission remains the comparable baseline metric.
      const m14=g._m14NativeRequest;
      if(m14&&!m14.proof&&this.ok&&!this.lost&&!this.m12hLost&&this.ready&&
          this.step===1&&this.tHL&&this.iceOn&&hw>=1&&!window._fnohl&&
          this.baseGen.every(x=>x===this.gen)&&!gl.isContextLost()&&
          c.width===m14.w&&c.height===m14.h){
        const at=performance.now();
        m14.proof={epoch:this.initEpoch,gen:this.gen,w:c.width,h:c.height,at};
        performance.mark('w-m14b-native-submitted',{detail:m14.proof});
      }""")

def app(s):
    s=camera(s)
    s=once(s,"  let m6Veil=null;",
    """  let m6Veil=null;
  // M14b: the M12k initial DPR2 upload/draw stays untouched. Only after a
  // verified full submission do we move the normal native-DPR resize forward.
  // No early WAAPI/CSS modifications, no paused animations or per-frame marks.
  const m14fast=new URLSearchParams(location.search).get('m14fast')==='1'&&
    passMode()&&!globe.mapMode&&!!fields().m12kTrace&&!document.hidden;
  let m14raf=0,m14admitted=false,m14cancelled=false,m14observed=null,m14restore=null;
  let m14poll=()=>{},m14abort=()=>{};
  const vv14=window.visualViewport;
  const geometry14=()=>[innerWidth,innerHeight,devicePixelRatio,
    vv14?.width??innerWidth,vv14?.height??innerHeight,vv14?.scale??1,
    vv14?.offsetLeft??0,vv14?.offsetTop??0,globe.w,globe.h,globe.dpr||1,
    globe.canvas.width,globe.canvas.height];
  const same14=(a,b)=>a?.length===b?.length&&a.every((x,i)=>Number.isFinite(x)&&x===b[i]);
  let m14geometry=null;
  const full14=()=>{
    const f=fields();
    return surfaceVisible&&f.ok&&!f.lost&&!f.m12hLost&&f.ready&&f.tHL&&f.iceOn&&
      f.step===1&&f.baseGen.every(x=>x===f.gen)&&!window._fnohl&&
      !!f.m12kReceipt?.full&&!!globe._FG&&!document.hidden&&!globe.mapMode&&passMode()&&
      !globe.interacting&&!f.gl?.isContextLost()&&performance.now()-f.hlT0>=400;
  };
  const proof14=()=>{
    const f=fields(),r=globe._m14NativeRequest,p=r?.proof;
    return full14()&&p&&p.epoch===f.initEpoch&&p.gen===f.gen&&
      p.w===f.c.width&&p.h===f.c.height&&same14(m14geometry,geometry14())&&
      canvases.every(el=>el.style.visibility!=='hidden')?p:null;
  };
  const change14=()=>{if(m14geometry&&!same14(m14geometry,geometry14()))m14abort('viewport-change');};
  const lost14=()=>m14abort('context-lost');
  const visibility14=()=>{if(document.hidden)m14abort('document-hidden');};
  const detach14=()=>{
    cancelAnimationFrame(m14raf);m14raf=0;
    window.removeEventListener('resize',change14);
    vv14?.removeEventListener('resize',change14);
    vv14?.removeEventListener('scroll',change14);
    $('#fields')?.removeEventListener('webglcontextlost',lost14);
    document.removeEventListener('visibilitychange',visibility14);
  };""")
    s=once(s,"      resume=()=>{\n        if(stopped||!synced||!surfaceVisible)return;",
    """      const legacyResume=()=>{
        if(stopped||!synced||!surfaceVisible)return;""")
    s=once(s,"        tick();\n      };\n      skipped.then(()=>{showSurface('skipped',false);finish();});",
    """        tick();
      };
      m14abort=reason=>{
        if(!m14fast||m14cancelled||stopped)return;
        m14cancelled=true;detach14();
        const wasAdmitted=m14admitted;
        if(wasAdmitted){
          clearTimeout(timer);clearTimeout(headerTimer);
          m14restore?.();m14restore=null;m14admitted=false;
          if(prepared){prepared=false;document.body.classList.add('intro');
            $('#sheet').style.transform='translateY('+appH()+'px)';}
        }
        // If native sizing already happened, keep it until the original
        // handoff to avoid a second allocation. Never count fallback as fast.
        performance.mark('w-m14b-fallback',{detail:{reason}});
        if(wasAdmitted)legacyResume();
      };
      const admit14=(proof,now)=>{
        const elapsed=Math.max(0,now-origin),endAt=Math.max(origin+1600,now+1050);
        // Keep the entire original visual sequence and its easing. Compress
        // only remaining delay/duration while every layer is still at its
        // initial keyframe. Do not jump the wordmark or reveal partial relief.
        if(endAt>1850||!layers.length||layers.some(a=>!a.effect?.updateTiming))return m14abort('animation-budget');
        const timings=layers.map(a=>[a,a.effect.getTiming()]);
        if(timings.some(([a,t])=>!Number.isFinite(t.delay)||!Number.isFinite(t.duration)||t.delay<elapsed))return m14abort('animation-already-started');
        const rate=(3500-elapsed)/(endAt-now);
        if(!(rate>1&&rate<=4))return m14abort('animation-rate');
        m14restore=()=>{for(const [a,t] of timings){a.effect.updateTiming(t);a.startTime=origin;}};
        try{
          for(const [a,t] of timings){a.effect.updateTiming({delay:elapsed+(t.delay-elapsed)/rate,duration:t.duration/rate});a.startTime=origin;}
        }catch(e){m14restore();m14restore=null;return m14abort('animation-unsupported');}
        m14admitted=true;
        clearTimeout(timer);clearTimeout(headerTimer);
        const prepareAt=now+(2900-elapsed)/rate;
        headerTimer=setTimeout(prepare,Math.max(0,Math.ceil(prepareAt-performance.now())));
        performance.mark('w-m14b-fast-admit',{detail:{at:now,plannedEnd:endAt,rate,native:proof}});
        const tick=()=>{
          if(stopped||m14cancelled)return;
          const left=endAt-performance.now();
          if(left>0){timer=setTimeout(tick,Math.ceil(left));return;}
          if(proof14()!==proof){m14abort('proof-invalid');return;}
          performance.mark('w-m14b-fast-complete',{detail:{plannedEnd:endAt,native:proof}});
          finish();
        };
        tick();
      };
      m14poll=()=>{
        m14raf=0;
        if(stopped||m14cancelled||m14admitted)return;
        if(isOver()){finish();return;}
        const now=performance.now();
        if(now>800){m14abort('native-proof-deadline');return;}
        if(full14()){
          if(!globe._m14NativeRequest){
            if((vv14?.scale??1)!==1)return m14abort('viewport-scale');
            const scale=Math.min(3,globe.dpr||1,3000/Math.max(globe.w,globe.h));
            const w=Math.round(globe.w*scale),h=Math.round(globe.h*scale);
            if(!(w>0&&h>0&&Number.isFinite(w)&&Number.isFinite(h)))return m14abort('geometry');
            m14geometry=geometry14();
            globe._m14NativeRequest={w,h,proof:null};globe.dirty=true;
            window.addEventListener('resize',change14,{passive:true});
            vv14?.addEventListener('resize',change14,{passive:true});
            vv14?.addEventListener('scroll',change14,{passive:true});
            $('#fields')?.addEventListener('webglcontextlost',lost14);
            document.addEventListener('visibilitychange',visibility14);
            performance.mark('w-m14b-native-request',{detail:{w,h}});
          }else{
            const p=proof14();
            if(p&&m14observed===p){admit14(p,now);return;}
            m14observed=p;
          }
        }
        m14raf=requestAnimationFrame(m14poll);
      };
      resume=()=>{
        legacyResume(); // keeps the original timer and fallback until admission
        if(m14fast&&synced&&surfaceVisible&&!m14cancelled&&!m14admitted&&!m14raf)m14raf=requestAnimationFrame(m14poll);
      };
      skipped.then(()=>{detach14();showSurface('skipped',false);finish();});""")
    s=once(s,"    stopped=true;clearTimeout(timer);clearTimeout(headerTimer);cancelAnimationFrame(raf);\n    if(!surfaceVisible)",
    """    stopped=true;clearTimeout(timer);clearTimeout(headerTimer);cancelAnimationFrame(raf);
    detach14();globe._m14NativeRequest=null;
    if(!surfaceVisible)""")
    return s

FLAG_SHA={'es.webp':'ecdb7ca29d4684d12620d311c980c6ca12a64622','nz.svg':'060d454ff163c26d0eed89b32c831bb8ade580be'}
def git_blob(data):return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
def derive(dest,repo,variant):
    dest=Path(dest);repo=Path(repo);out=[]
    for name,sha in FLAG_SHA.items():
        rel='img/flags-svg/4x3/'+name
        data=(repo/rel).read_bytes()
        if git_blob(data)!=sha:raise ValueError('flag git blob mismatch: '+rel)
        p=dest/rel
        if p.exists():raise ValueError('unexpected flag in pinned kit')
        p.write_bytes(data);out.append({'path':rel,'sha256':hashlib.sha256(data).hexdigest(),'gitBlob':sha})
    if variant in ('camera','fast'):
        for rel,fn in [('js/app.js',app if variant=='fast' else camera)]+([('js/fields.js',fields)] if variant=='fast' else []):
            p=dest/rel;before=p.read_bytes();after=fn(before.decode()).encode()
            p.write_bytes(after);out.append({'path':rel,'before':hashlib.sha256(before).hexdigest(),'after':hashlib.sha256(after).hexdigest()})
    return out
