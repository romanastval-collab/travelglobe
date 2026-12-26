"""M12k: opt-in real viewport sizing *before* context creation, plus neutral receipts.
No render quality, shader, asset, cache or splash-clock changes."""
def once(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b,1)

def fields(s):
    s=once(s,'export class Fields {', '''// Only cold, ordinary browser still-scene startup. Standalone appH() can
// differ from innerHeight, so do not predict it. A changed viewport is handled
// by the original authoritative draw sizing. Never set DPR/step/geometry.
export function m12kTarget({w,h,dpr,step,scale=1,standalone=false,hidden=false,
    initial=true,ordinary=true,main=true,layoutStable=true}){
  if(!initial||!ordinary||!main||!layoutStable||standalone||hidden||scale!==1||
     ![w,h,dpr,step].every(Number.isFinite)||w<2||h<2||dpr<=0||step<=0||step>1)return null;
  const s=Math.min(2,dpr,3000/Math.max(w,h))*step;
  const width=Math.round(w*s),height=Math.round(h*s);
  return width>=1&&height>=1?{w:width,h:height}:null;
}
// If the first draw lands on the exact upload timestamp (hw=0), the
// existing positive-only fade guard cannot keep an otherwise idle globe awake.
export function m12kZeroReliefWake(hasHeight,hw,enabled){return !!(enabled&&hasHeight&&hw===0); }
export class Fields {''')
    s=once(s,"      phase('context-start');",'''      this.m12kTrace=hq.get('m12ktrace')==='1';
      this.m12kReliefWake=hq.get('m12kreliefwake')==='1';
      this.m12kReceipt={base:false,full:false};
      if(hq.get('m12kbuffer')==='1'&&!this.initEpoch&&dom===c&&
         c.id==='fields'&&document.getElementById('globe')?.isConnected){
        let ordinary=false;
        try{ordinary=document.body?.classList.contains('intro')&&window.top===window.self&&
          !matchMedia('(prefers-reduced-motion: reduce)').matches&&
          !sessionStorage.getItem('world-theme-reload')&&localStorage.getItem('world-view')!=='map'&&
          !hq.has('step')&&!hq.has('hold')&&!hq.has('at')&&(!hq.get('intro')||hq.get('intro')==='O')&&
          !navigator.serviceWorker?.controller;}catch{} // fail closed
        const vv=window.visualViewport,w=window.innerWidth,h=window.innerHeight;
        const target=m12kTarget({w,h,dpr:Math.min(window.devicePixelRatio||1,3),step:this.step,
          scale:vv?.scale??1,standalone:!!navigator.standalone||matchMedia('(display-mode: standalone)').matches,
          hidden:document.hidden,ordinary,layoutStable:!vv||Math.abs(vv.width-w)<1&&Math.abs(vv.height-h)<1});
        if(target){
          const t=performance.now(),before=[c.width,c.height];
          // Canvas attributes only; no CSS sizing, GL calls or extra draws.
          if(c.width!==target.w)c.width=target.w;
          if(c.height!==target.h)c.height=target.h;
          this.m12kInitialBuffer=target;
          performance.mark('w-m12k-initial-buffer',{detail:{before,target:[target.w,target.h],ms:performance.now()-t}});
        }else performance.mark('w-m12k-buffer-skipped');
      }
      phase('context-start');''')
    # Just insert before the existing resize, preserving its fallback behavior.
    a="      if(jProf)performance.mark('w-m12j-buffer-start'"
    s=once(s,a,'''      if(this.m12kTrace&&!this.m12kReceipt.buffer){
        this.m12kReceipt.buffer=true;
        performance.mark('w-m12k-first-buffer',{detail:{before:[c.width,c.height],target:[CW,CH],
           exact:c.width===CW&&c.height===CH,initial:!!this.m12kInitialBuffer,epoch:this.initEpoch}});
      }
'''+a)
    s=once(s,"      if(this.m12jVerify&&g._m12FrameGate)this.m12jRecordSubmission(g,g._m12FrameGate,hw);",'''      if(this.m12jVerify&&g._m12FrameGate)this.m12jRecordSubmission(g,g._m12FrameGate,hw);
      // Same trace for control and candidate, only during initial/restore first
      // real GL draws. Submission is not presentation. No readPixels/finish.
      if(this.m12kTrace&&!this.m12kReceipt.full&&this.ok&&!this.lost&&!this.m12hLost&&
          this.ready&&this.baseGen.every(x=>x===this.gen)&&!gl.isContextLost()){
        const detail={epoch:this.initEpoch,gen:this.gen,step:this.step,buffer:[c.width,c.height],
          hidden:g.canvas.style.visibility==='hidden',height:!!this.tHL,ice:!!this.iceOn,hw};
        if(!this.m12kReceipt.base){this.m12kReceipt.base=true;performance.mark('w-m12k-base-submitted',{detail});}
        if(this.tHL&&this.iceOn&&hw>=1&&!window._fnohl){
          this.m12kReceipt.full=true;performance.mark('w-m12k-full-submitted',{detail});
        }
      }''')
    s=once(s,"    const hw = this.tHL ? Math.min(1, (now - this.hlT0) / 400) : 0; if (hw > 0 && hw < 1) g.dirty = g._fAgain = true;", """    const hw = this.tHL ? Math.min(1, (now - this.hlT0) / 400) : 0;
    if(hw > 0 && hw < 1)g.dirty=g._fAgain=true;
    else if(this.m12kReliefWake&&m12kZeroReliefWake(this.tHL,hw,true)){
      // Preserve the actual 400ms blend. At its exact zero endpoint only,
      // keep the already-existing render loop alive until the next sample.
      g.dirty=g._fAgain=true;
      if(this.m12kTrace)performance.mark('w-m12k-relief-zero-wake',{detail:{epoch:this.initEpoch}});
    }""")
    return s
