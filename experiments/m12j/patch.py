"""M12j opt-in: init ordering, exact hidden buffer size, real-generation handoff,
one-shot profiling, conservative comet clear. M12i remains independent."""
def once(s,a,b):
    assert s.count(a)==1,(a[:150],s.count(a));return s.replace(a,b,1)

def early(s):
    return once(s,"  const mode=new URLSearchParams(location.search).get('m12prewarm');","""  const q=new URLSearchParams(location.search),mode=q.get('m12prewarm');
  // Leave the first IIFE (all original transfers and Worker decodes) untouched.
  // Let app's existing boot own GL creation after it starts catalogue requests.
  if(q.get('m12jorder')==='1'){performance.mark('w-m12j-prewarm-deferred');return;}""")

def app(s):
    s=once(s,"  if (!MAP_MODES_ON) try { fields(); } catch (e) { console.warn('fields', e); }","""  const m12jOrder=ARTQ.get('m12jorder')==='1';
  if (!MAP_MODES_ON&&!m12jOrder) try { fields(); } catch (e) { console.warn('fields', e); }""")
    s=once(s,"  const [catJson, lo, caps, pops, ars] = await Promise.all([","  const bootCatalog = Promise.all([")
    s=once(s,"  ]);\n  MARK('json');","""  ]);
  if(!MAP_MODES_ON&&m12jOrder){
    MARK('m12j-catalog-dispatched');
    try{fields();}catch(e){console.warn('fields',e);}
  }
  const [catJson, lo, caps, pops, ars] = await bootCatalog;
  MARK('json');""")
    s=once(s,"          performance.mark('w-m12b-ready-frame',{detail:{base:!!f.ready,relief:!!f.tHL,full:!!full}});","""          if(f.m12jVerify&&passMode()){
            // A placeholder/dark fallback can set globe._FG=true. Do not
            // mistake it (or a previous GL generation) for an actual submission.
            if(f.ok&&!f.m12jFrameSubmitted(globe,frameGate,full)){globe.dirty=true;return;}
            if(!f.ok||f.lost||f.m12hLost)full=false;
          }
          performance.mark('w-m12b-ready-frame',{detail:{base:!!f.ready,relief:!!f.tHL&&(!f.m12jVerify||f.ok&&!f.lost&&!f.m12hLost),full:!!full}});""")
    s=s.replace("    window._fields?.m12iDisarm(frameGate);","    window._fields?.m12iDisarm(frameGate);\n    window._fields?.m12jDisarm(frameGate);")
    s=once(s,"        if(window._fields?.m12iKick)window._fields.m12iArm(globe,frameGate);","""        if(window._fields?.m12jSize)window._fields.m12jPrepareBuffer(globe,frameGate);
        if(window._fields?.m12iKick)window._fields.m12iArm(globe,frameGate);""")
    s=once(s,"      globe.render(); loop.drawn=t; globe._msR=performance.now()-_t0;globe._nR=(globe._nR||0)+1;stepProbe(t,moving&&!onlyAuto);","""      const m12jGate=m12Gate&&stillHidden&&canRender&&F;
      if(m12jGate&&F.m12jVerify)F.m12jSubmission=null;
      const m12jProf=m12jGate&&F.m12jProfile&&F.m12jRenderGate!==m12Gate;
      if(m12jProf){F.m12jRenderGate=m12Gate;performance.mark('w-m12j-render-start');}
      globe.render(); loop.drawn=t; globe._msR=performance.now()-_t0;globe._nR=(globe._nR||0)+1;stepProbe(t,moving&&!onlyAuto);
      if(m12jProf)performance.mark('w-m12j-render-end',{detail:{fields:globe._msF,render:globe._msR}});""")
    return s

def fields(s):
    s=once(s,"      this.m12iFast=hq.get('m12ifast')==='1';","""      this.m12iFast=hq.get('m12ifast')==='1';
      this.m12jSize=hq.get('m12jsize')==='1';
      this.m12jVerify=hq.get('m12jverify')==='1';
      this.m12jProfile=hq.get('m12jprofile')==='1';
      this.m12jPrepared=null;this.m12jSubmission=null;this.m12jRenderGate=null;this.m12jProfileGate=null;""")
    s=once(s,"  m11Schedule(){","""  // Same sizing formula as draw() for the real main canvas. No extra clear,
  // draw, texture or forced GPU synchronization, and no speculative geometry.
  m12jPrepareBuffer(g,gate){
    if(!this.m12jSize||this.initEpoch!==1||this.shown||this.m12jPrepared||
      !this.m12iEligible(g,gate)||!this.isMain(g)||!g.orbitActive||g.k!==1||
      this.c.style.visibility!=='hidden'||!Number.isFinite(g.w)||!Number.isFinite(g.h)||
      g.w<2||g.h<2||!(this.step>0))return false;
    const scale=Math.min(g.orbitActive?2:3,g.dpr||1,3000/Math.max(g.w,g.h))*this.step;
    const w=Math.round(g.w*scale),h=Math.round(g.h*scale),c=this.c;
    if(!Number.isFinite(w)||!Number.isFinite(h)||w<1||h<1)return false;
    const start=performance.now();
    // Assign only changed dimensions; the original first draw will clear
    // exactly as before and remains authoritative if the viewport changed.
    if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;
    this.m12jPrepared={epoch:this.initEpoch,w,h,gate};
    performance.mark('w-m12j-buffer-prepared',{detail:{w,h,ms:performance.now()-start}});
    return true;
  }
  m12jRecordSubmission(g,gate,hw){
    if(!this.m12jVerify||!this.m12iEligible(g,gate)||!this.isMain(g)||
       !this.ready||!this.baseGen.every(x=>x===this.gen)){
      this.m12jSubmission=null;return false;
    }
    this.m12jSubmission={gate,epoch:this.initEpoch,gen:this.gen,
      full:!!(this.tHL&&this.iceOn&&hw>=1&&!window._fnohl)};
    return true;
  }
  m12jFrameSubmitted(g,gate,full){
    const r=this.m12jSubmission;
    return !!(r&&r.gate===gate&&r.epoch===this.initEpoch&&r.gen===this.gen&&
      this.m12iEligible(g,gate)&&this.ready&&this.baseGen.every(x=>x===this.gen)&&
      (!full||r.full));
  }
  m12jDisarm(gate){
    if(!gate)return;
    if(this.m12jPrepared?.gate===gate)this.m12jPrepared=null;
    if(this.m12jSubmission?.gate===gate)this.m12jSubmission=null;
    if(this.m12jRenderGate===gate)this.m12jRenderGate=null;
    if(this.m12jProfileGate===gate)this.m12jProfileGate=null;
  }
  m11Schedule(){""")
    s=once(s,"    this.m12iDisarm(this.m12iGate);\n","    this.m12iDisarm(this.m12iGate);\n    this.m12jSubmission=null;this.m12jPrepared=null;\n")
    s=once(s,"    this.stream(g);\n    const RE", """    const jGate=this.m12jProfile&&g._m12FrameGate;
    const jProf=!!(jGate&&this.m12jProfileGate!==jGate&&g.canvas.style.visibility==='hidden');
    if(jProf){this.m12jProfileGate=jGate;performance.mark('w-m12j-field-start');}
    this.stream(g);
    const RE""")
    s=once(s,"      if (c.width !== CW || c.height !== CH) { c.width = CW; c.height = CH; }","""      if(jProf)performance.mark('w-m12j-buffer-start',{detail:{before:[c.width,c.height],target:[CW,CH],prepared:!!this.m12jPrepared}});
      if (c.width !== CW || c.height !== CH) {
        if(this.m12jSize&&g._m12FrameGate&&g.canvas.style.visibility==='hidden'){if(c.width!==CW)c.width=CW;if(c.height!==CH)c.height=CH;}
        else {c.width = CW; c.height = CH;}
      }
      if(jProf)performance.mark('w-m12j-buffer-end');""")
    s=once(s,"    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);\n    if (main) {","""    if(jProf)performance.mark('w-m12j-gl-submit-start');
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if(jProf)performance.mark('w-m12j-gl-submit-end');
    if (main) {
      if(this.m12jVerify&&g._m12FrameGate)this.m12jRecordSubmission(g,g._m12FrameGate,hw);""")
    s=once(s,"      return true;\n    }\n    const px = new Uint8Array(W * H * 4);","      if(jProf)performance.mark('w-m12j-field-end');\n      return true;\n    }\n    const px = new Uint8Array(W * H * 4);")
    return s

def sky(s):
    s=once(s," const m12gSky=m12fSky&&new URLSearchParams(location.search).get('m12gsky')==='1';",""" const m12gSky=m12fSky&&new URLSearchParams(location.search).get('m12gsky')==='1';
 const m12jComet=m12gSky&&new URLSearchParams(location.search).get('m12jcomet')==='1';""")
    s=once(s," function play(n,fixedPhase=null){"," function play(n,fixedPhase=null,inspect=null){")
    s=once(s,"   function frame(now){\n     const u=clamp((now-start)/duration);\n     ctx.clearRect(left,top,w,h);","""   // Clear the union of ALL prior painted areas, not merely last frame:
   // antialiased clip-edge residuals receive the same repeated clears.
   // 8 CSS pixels conservatively cover the 5px glow rect, strokes, AA,
   // and the <1px ribbon. Fresh size() resets all pixels.
   const dirty=m12jComet&&m6C()?{x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity}:null;
   let testClear=0,testFull=0;
   const include=(a,b)=>{dirty.x0=Math.min(dirty.x0,a);dirty.y0=Math.min(dirty.y0,b);dirty.x1=Math.max(dirty.x1,a);dirty.y1=Math.max(dirty.y1,b);};
   function frame(now){
     const u=clamp((now-start)/duration);
     let l=left,t=top,rr=left+w,bb=top+h;
     if(dirty&&Number.isFinite(dirty.x0)){
       l=Math.max(left,Math.floor(dirty.x0-8));t=Math.max(top,Math.floor(dirty.y0-8));
       rr=Math.min(left+w,Math.ceil(dirty.x1+8));bb=Math.min(top+h,Math.ceil(dirty.y1+8));
     }
     ctx.clearRect(l,t,rr-l,bb-t);
     if(inspect){testClear+=(rr-l)*(bb-t);testFull+=w*h;}""")
    s=once(s,"     const glow=ctx.createRadialGradient(a,b,0,a,b,polished()?3.4:4.2);","     if(dirty)include(a,b);\n     const glow=ctx.createRadialGradient(a,b,0,a,b,polished()?3.4:4.2);")
    s=once(s,"       const end=m6Points?m6Points[16]:curve.at(progress-far/curve.len);","""       if(dirty){
         // Candidate only in C/D (tail array already computed), guard any
         // unusual live variant change by clearing the whole canvas thereafter.
         if(m6Points)for(const q of m6Points)include(q[0],q[1]);
         else {include(left,top);include(left+w,top+h);}
       }
       const end=m6Points?m6Points[16]:curve.at(progress-far/curve.len);""")
    s=once(s,"   if(fixedPhase==null)raf=requestAnimationFrame(frame);else frame(start+duration*fixedPhase);","""   if(fixedPhase==null)raf=requestAnimationFrame(frame);
   else if(Array.isArray(fixedPhase)){
     // Only the existing explicit diagnostic hook can pass this array.
     for(const u of fixedPhase){frame(start+duration*u);inspect?.(ctx,testClear,testFull);}
   }else frame(start+duration*fixedPhase);""")
    s=once(s,"     state(){return {sx,sy,active,valid,","""     async sequence(n,phases){
       if(!valid||g.mapMode||g.k>1.06||g.interacting)throw Error('not a valid overview');
       const hashes=[];let clear=0,full=0;
       play(n,phases,(ctx,c,f)=>{
         clear=c;full=f;const image=ctx.getImageData(0,0,trail.width,trail.height);
         hashes.push(crypto.subtle.digest('SHA-256',image.data).then(v=>Array.from(new Uint8Array(v),x=>x.toString(16).padStart(2,'0')).join('')));
       });
       return {hashes:await Promise.all(hashes),clear,full,rect:[trail.width,trail.height]};
     },
     state(){return {sx,sy,active,valid,""")
    return s
