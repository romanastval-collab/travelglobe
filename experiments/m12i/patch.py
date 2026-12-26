"""M12i: opt-in, exact hidden-surface startup only; layered on M12h."""
def once(s,a,b):
    assert s.count(a)==1,(a[:150],s.count(a))
    return s.replace(a,b,1)

def fields(s):
    s=once(s,"      const hq=new URLSearchParams(location.search);","""      const hq=new URLSearchParams(location.search);
      this.m12iKick=hq.get('m12ikick')==='1'&&hq.get('m11pump')==='1';
      this.m12iFast=hq.get('m12ifast')==='1';""")
    s=once(s,"        try { performance.mark('w-fj'); } catch { }","""        try { performance.mark('w-fj'); } catch { }
        if(this.m12iKick){this.m12iMetaEpoch=epoch;this.m12iKickHidden();}""")
    s=once(s,"  m11Schedule(){","""  // Exactly the existing still scene and actual current styles; never prepaint
  // an empty/guessed LUT or touch a visible, interactive, or lost context.
  m12iEligible(g,gate){
    return !!(gate&&g&&g._m12FrameGate===gate&&this.ok&&!this.lost&&!this.m12hLost&&
      !document.hidden&&!g.interacting&&!g.mapMode&&!g.ignite&&g.styles instanceof Map&&
      g.canvas?.style.visibility==='hidden'&&document.documentElement.classList.contains('still-wait-surface')&&
      !this.gl?.isContextLost());
  }
  m12iArm(g,gate){
    if(!this.m12iKick||!this.m11Pump||!this.m12iEligible(g,gate))return false;
    if(this.m12iGate!==gate||this.m12iArmEpoch!==this.initEpoch){
      this.m12iGate=gate;this.m12iArmEpoch=this.initEpoch;this.lastG=g;
      performance.mark('w-m12i-arm');
    }
    return this.m12iKickHidden();
  }
  m12iKickHidden(){
    const g=this.lastG,gate=this.m12iGate;
    if(!this.m12iKick||!this.m11Pump||this.m12iArmEpoch!==this.initEpoch||
       this.m12iMetaEpoch!==this.initEpoch||!this.ids||!this.m12iEligible(g,gate))return false;
    const first=!this.lutKey;
    this.setLut(g,g.styles,g.selected,g.plans||0,g.isoOf||(()=>null),null);
    if(first&&this.lutKey)performance.mark('w-m12i-lut');
    if(this.lutKey&&this.jobs.length){this.m11Schedule();performance.mark('w-m12i-queue');}
    return !!this.lutKey;
  }
  m12iDisarm(gate){
    if(gate&&this.m12iGate===gate){this.m12iGate=null;this.m12iArmEpoch=0;}
  }
  // One existing draw, not an extra render. Leave expensive uploads to the
  // next animation frame; don't spend more than half a 60Hz frame pre-draw.
  m12iCanHandoff(g,gate,start,now){
    if(!this.m12iFast||!this.m12iEligible(g,gate)||!this.ready||!this.tHL||!this.iceOn||
      !this.lutKey||this.jobs.length||!this.baseGen.every(x=>x===this.gen)||!gate.canRender())return false;
    const elapsed=now-start;
    if(!(elapsed>=0&&elapsed<=8)){performance.mark('w-m12i-yield');return false;}
    performance.mark('w-m12i-same-frame');return true;
  }
  m11Schedule(){""")
    # Invalidate stale arm (on next hidden frame it can be re-armed for the new epoch).
    s=once(s,"  m12fInvalidateDetail(){\n","  m12fInvalidateDetail(){\n    this.m12iDisarm(this.m12iGate);\n")
    return s

def app(s):
    s=once(s,"    if(globe._m12FrameGate===frameGate)globe._m12FrameGate=null;\n    clearTimeout(surfaceTimer);","    window._fields?.m12iDisarm(frameGate);\n    if(globe._m12FrameGate===frameGate)globe._m12FrameGate=null;\n    clearTimeout(surfaceTimer);")
    s=once(s,"        globe._m12FrameGate=frameGate;globe.dirty=true;","        globe._m12FrameGate=frameGate;globe.dirty=true;\n        if(window._fields?.m12iKick)window._fields.m12iArm(globe,frameGate);")
    s=once(s,"    root.classList.remove('still-wait-surface');\n    if(globe._m12FrameGate===frameGate)","    root.classList.remove('still-wait-surface');\n    window._fields?.m12iDisarm(frameGate);\n    if(globe._m12FrameGate===frameGate)")
    s=once(s,"    const canRender=m12Gate&&stillHidden?m12Gate.canRender():false;","    let canRender=m12Gate&&stillHidden?m12Gate.canRender():false;")
    s=once(s,"    if(hidden){\n      F.lastG=globe;","    let renderNow=!hidden;\n    if(hidden){\n      if(F.m12iKick&&m12Gate&&(F.m12iGate!==m12Gate||F.m12iArmEpoch!==F.initEpoch))F.m12iArm(globe,m12Gate);\n      F.lastG=globe;")
    s=once(s,"      globe.dirty=true;\n    }else{\n      // If the single packed-height","      globe.dirty=true;\n      if(F.m12iFast&&m12Gate&&F.m12iCanHandoff(globe,m12Gate,_t0,performance.now()))canRender=renderNow=true;\n    }\n    if(renderNow){\n      // If the single packed-height")
    return s
