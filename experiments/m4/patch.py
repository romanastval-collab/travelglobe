"""M4 exact boot-generation bookkeeping and lazy scratch allocation.
Applied only to the M3 experimental overlay, never to deployed source.
"""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'experiments'/'early-start'))
import hidden_pump
def fields(source: str) -> str:
    s=source
    def rep(a,b):
        nonlocal s
        assert s.count(a)==1,a[:110]
        s=s.replace(a,b)
    # Every strip has already baked the actual LUT. Do not mark the entire
    # half stale merely because its job was enqueued before the initial LUT.
    # A mid-half LUT change instead retains the conservative enqueue generation.
    rep("rb,gi,()=>{\n            if(!current())return;\n            this.baseGen[i]=g0;mark('w-fmerge'+i);",
        "rb,gi,(j)=>{\n            if(!current())return;\n            this.baseGen[i]=j.m4Mixed?0:(j.m4Gen??g0);mark('w-fmerge'+i);")
    rep("      this.strip(j);\n      if(q)performance.mark",
        """      if(j.tex===this.tBase&&(j.type==='boot'||j.type==='merge')){
        if(j.m4Gen==null)j.m4Gen=this.lutKey?this.gen:0;
        else if(j.m4Gen!==this.gen||!this.lutKey)j.m4Mixed=true;
      }
      this.strip(j);
      if(q)performance.mark""")
    rep("if (j.done) j.done();","if (j.done) j.done(j);")
    # Keep the existing scratch in boot; release it immediately afterwards;
    # normal country-mask updates, tiles, and overlay use the original 8 MiB
    # scratch lazily. No change to the allocation dimensions or tile budgets.
    rep("this.ready=true;mark('w-fields');","this.m4DropScratch();this.ready=true;mark('w-fields');")
    rep("  bakeA(tex, unit, ox, oy, tw, th, r, gm) {","""  m4EnsureScratch(){
    if(this.tScr&&this.fbScr)return;
    const gl=this.gl;
    this.tScr=this.mk(4);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    this.fbScr=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbScr);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tScr,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    this.m4ScratchCreates=(this.m4ScratchCreates||0)+1;
  }
  m4DropScratch(){
    const gl=this.gl;
    if(this.fbScr)gl.deleteFramebuffer(this.fbScr);
    if(this.tScr)gl.deleteTexture(this.tScr);
    this.fbScr=this.tScr=null;
    this.m4ScratchDrops=(this.m4ScratchDrops||0)+1;
    performance.mark('w-m4-scratch-drop');
  }
  bakeA(tex, unit, ox, oy, tw, th, r, gm) {
    this.m4EnsureScratch();""")
    rep("  bakeOB(r) {","  bakeOB(r) {\n    this.m4EnsureScratch();")
    return s
def app(source):
    # The M3 still-intro handoff already permits a real surface render as
    # soon as the base is ready. Do not skip that first submitted frame.
    return source
