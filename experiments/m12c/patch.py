"""M12c: bounded hidden pre-upload with neutral LUT; publish readiness only after real LUT.
No new assets, no resolution/shader change, no active-scene scheduler changes.
Experimental cold flag only: never use stale user data or expose neutral-mask base.
"""
def rep(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a));return s.replace(a,b)
def fields(s):
    s=rep(s,"      this.m11TransferStats=null;","""      this.m11TransferStats=null;
      const q12c=new URLSearchParams(location.search);
      this.m12cEarly=epoch===1&&!!early&&!m10cpu&&!navigator.serviceWorker?.controller&&
        ['m12c','m12prewarm','m12coldnative','m12frame','m12relief'].every(k=>q12c.get(k)==='1')&&
        !q12c.has('intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.m12cRealLut=false;this.m12cFinalize=null;""")
    s=rep(s,"          this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();this.m12PendingHeight?.();\n          for(const g of this.wait)g.dirty=true;this.wait.clear();","""          const ready=()=>{
            this.m12cFinalize=null;
            this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();this.m12PendingHeight?.();
            for(const g of this.wait)g.dirty=true;this.wait.clear();
          };
          if(this.m12cEarly){
            // No extra GPU memory overlap: correct alpha using the same scratch
            // before releasing it and admitting the packed height texture.
            this.m12cFinalize=()=>{
              if(!current()||!this.m12cRealLut)return;
              for(let i=0;i<2;i++)if(this.baseGen[i]!==this.gen){
                const o={gen:this.baseGen[i]};this.catchUp(o,this.tBase,0,i*2048,0,4096,2048,i*.5,0,.5,1);this.baseGen[i]=o.gen;
              }
              mark('w-m12c-lut-correct');ready();
            };
            mark('w-m12c-rgb-ready');this.m12cFinalize();
          }else ready();""")
    s=rep(s,"        if(m12Relief){mark('w-m12-relief-parallel');hlGo();}","""        if(m12Relief){mark('w-m12-relief-parallel');hlGo();}
        if(this.m12cEarly&&direct&&!this.lastG&&!this.lutKey&&document.body?.classList.contains('intro')&&document.querySelector('#splash')){
          this.setLut(null,new Map(),null,0,()=>null,null);
          mark('w-m12c-neutral-lut');
        }else this.m12cEarly=false;""")
    s=rep(s,"    if (!this.ids) return;\n    this.plans = plans;","""    if (!this.ids) return;
    if(this.m12cEarly&&g)this.m12cRealLut=true;
    this.plans = plans;""")
    s=rep(s,"    if (styles === this._st && this._lv === this.lutV) return;","    if (styles === this._st && this._lv === this.lutV) {this.m12cFinalize?.();return;}")
    s=rep(s,"    if (key === this.lutKey) return;","    if (key === this.lutKey) {this.m12cFinalize?.();return;}")
    s=rep(s,"    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, L);","    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, L);\n    this.m12cFinalize?.();")
    s=rep(s,"    if(this.m11Task||!eligible())return;","""    const preApp=()=>this.m12cEarly&&!this.m12cRealLut&&!this.lastG&&this.ok&&this.ids&&this.lutKey&&
      !document.hidden&&document.body?.classList.contains('intro')&&document.querySelector('#splash')&&
      this.jobs[0]?.type==='boot';
    if(this.m11Task||!(eligible()||preApp()))return;""")
    s=rep(s,"      this.m11Task=0;if(this.initEpoch!==epoch||!eligible())return;","""      this.m11Task=0;if(this.initEpoch!==epoch||!(eligible()||preApp()))return;
      if(preApp())performance.mark('w-m12c-early-stripe');""")
    # A pending finalizer must never survive loss.
    s=rep(s,"    this.ok = false; this.ready = false; this.lost = false; this.restoredN", "    this.m12cFinalize=null;this.m12cEarly=false;\n    this.ok = false; this.ready = false; this.lost = false; this.restoredN")
    return s
