"""M12d: native RGBA bitmap upload, 512-row boot scratch. Opt-in only."""
def rep(s,a,b):
    assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b)
def early(s):
    return rep(s,"      try{wk.postMessage({id:-i-1,strip:1024,parts,m10cpu:stream||!warm&&params.get('m10cpu')==='1',m11stream:stream}","      try{wk.postMessage({id:-i-1,strip:params.get('m12dstripe')==='1'&&coldNative&&!m12cache?512:1024,parts,m10cpu:stream||!warm&&params.get('m10cpu')==='1',m11stream:stream}")
def fields(s):
    s=rep(s,"      this.m11TransferStats=null;","""      this.m11TransferStats=null;
      // Only change boot staging, not the final textures or rendering shader.
      // 2 RGBA scratch surfaces at 2048x512 = 8 MiB, versus 10 MiB
      // for RGBA+LUMINANCE 2048x1024. No additional network data.
      const qs12d=new URLSearchParams(location.search);
      let m12d=epoch===1&&!!early&&!m10cpu&&!navigator.serviceWorker?.controller&&
        qs12d.get('m12dstripe')==='1'&&qs12d.get('m12coldnative')==='1'&&qs12d.get('m12relief')==='1';
      this.m12dStripe=m12d?512:BOOT_STRIP;
      this.m12dActive=m12d;""")
    s=rep(s,"      this.tScr = this.mk(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2048, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);","      this.tScr = this.mk(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2048, this.m12dStripe, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);")
    s=rep(s,"        if(direct){if(!m10cpu){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,BOOT_STRIP,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,null);}}\n        else {gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}","""        if(direct){if(!m10cpu){
          this.tBootG=this.mk(5);const fmt=m12d?gl.RGBA:gl.LUMINANCE;
          gl.texImage2D(gl.TEXTURE_2D,0,fmt,2048,this.m12dStripe,0,fmt,gl.UNSIGNED_BYTE,null);
          if(m12d)mark('w-m12d-rgba-boot');
        }}else {
          gl.deleteFramebuffer(this.fbBase);this.fbBase=null;
          if(m12d){this.m4DropScratch();m12d=this.m12dActive=false;this.m12dStripe=BOOT_STRIP;this.m4EnsureScratch();}
        }""")
    s=rep(s,"          mark('w-fhalf'+i);const g0=this.gen;", """          if(m12d&&!(rb.length===gi.length&&rb.length===4&&rb.every((p,k)=>p.width===2048&&p.height===512&&gi[k].height===512))){
            this.m4DropScratch();if(this.tBootG){gl.deleteTexture(this.tBootG);this.tBootG=null;}
            m12d=this.m12dActive=false;this.m12dStripe=BOOT_STRIP;this.m4EnsureScratch();mark('w-m12d-legacy-stripes');
          }
          mark('w-fhalf'+i);const g0=this.gen;""")
    # Strict complete half: bounds and matching stripes. If early fails use original decode with candidate size.
    s=rep(s,"direct&&rb.length===gi.length&&rb.every((p,i)=>p.height<=BOOT_STRIP&&p.height===gi[i].height)?'boot':'merge'","direct&&rb.length===gi.length&&rb.every((p,i)=>p.height<=this.m12dStripe&&p.height===gi[i].height)?'boot':'merge'")
    s=rep(s,"if(direct&&rb.length===gi.length&&rb.every((p,i)=>p.width===2048&&p.height<=BOOT_STRIP&&p.height===gi[i].height))return [rb,gi];","if(direct&&rb.length===gi.length&&rb.every((p,i)=>p.width===2048&&p.height<=this.m12dStripe&&p.height===gi[i].height))return [rb,gi];")
    # Both normal fallback occurrences on this line, plus progressive fallback.
    assert s.count("baseBytes,direct?BOOT_STRIP:STRIP)")==3
    s=s.replace("baseBytes,direct?BOOT_STRIP:STRIP)","baseBytes,direct?this.m12dStripe:STRIP)")
    s=rep(s,"      if(!this.tBootG){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,BOOT_STRIP,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,null);}","""      const grayFmt=this.m12dActive?gl.RGBA:gl.LUMINANCE;
      if(!this.tBootG){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,grayFmt,2048,this.m12dStripe,0,grayFmt,gl.UNSIGNED_BYTE,null);}""")
    s=rep(s,"gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,q);q.close?.();","gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,grayFmt,gl.UNSIGNED_BYTE,q);q.close?.();")
    s=rep(s,"gl.uniform2f(u.uSz,2048,1024);gl.uniform2f(u.uGs,2048,BOOT_STRIP);","gl.uniform2f(u.uSz,2048,this.m12dStripe);gl.uniform2f(u.uGs,2048,this.m12dStripe);")
    # Once boot scratch is freed, all normal high zoom / rebake paths stay unchanged.
    s=rep(s,"          this.m4DropScratch();this.ready=true;mark('w-fields');","          this.m4DropScratch();this.m12dActive=false;this.m12dStripe=BOOT_STRIP;this.ready=true;mark('w-fields');")
    return s

def restore(s):
    s=rep(s,"      this.m12dActive=m12d;","      this.m12dActive=m12d;\n      this.m12dRestore=qs12d.get('m12drestore')==='1';")
    s=rep(s,"  stream(g) {\n    this.lastG = g; this.streamPeak(g);","""  m12dAcceptDetail(epoch,map,b,ims){
    if(!this.m12dRestore||this.initEpoch===epoch&&this.ok&&!this.lost&&this.ready&&map.get(b.key)===b)return true;
    for(const parts of ims||[])for(const p of parts||[])p.close?.();
    if(map.get(b.key)===b)map.delete(b.key);
    this.m12dDiscarded=(this.m12dDiscarded||0)+1;
    if(this.lastG)this.lastG.dirty=true;
    return false;
  }
  stream(g) {
    const decodeEpoch=this.initEpoch;
    this.lastG = g; this.streamPeak(g);""")
    s=rep(s,"this.loading--; b.loading = false; b.img = ims; this.place(b, want, g);","this.loading--; b.loading = false; if(!this.m12dAcceptDetail(decodeEpoch,this.blocks,b,ims))return; b.img = ims; this.place(b, want, g);")
    s=rep(s,"this.loading--; b.loading = false; b.img = ims; if (this.lastG)","this.loading--; b.loading = false; if(!this.m12dAcceptDetail(decodeEpoch,this.blocks,b,ims))return; b.img = ims; if (this.lastG)")
    s=rep(s,"this.loading2--; b.loading = false; b.img = ims; this.place2(b, want2, g);","this.loading2--; b.loading = false; if(!this.m12dAcceptDetail(decodeEpoch,this.blocks2,b,ims))return; b.img = ims; this.place2(b, want2, g);")
    s=rep(s,"this.loading2--; b.loading = false; b.img = ims; if (this.lastG)","this.loading2--; b.loading = false; if(!this.m12dAcceptDetail(decodeEpoch,this.blocks2,b,ims))return; b.img = ims; if (this.lastG)")
    s=rep(s,"    const pk = { id: p.id, p, loading: true, t0: 0 }; this.pkP = pk;","    const pk = { id: p.id, p, loading: true, t0: 0 }, decodeEpoch=this.initEpoch; this.pkP = pk;")
    s=rep(s,"      const gl = this.gl; if (!this.tPK) this.tPK = gl.createTexture();","""      if(this.m12dRestore&&(this.initEpoch!==decodeEpoch||!this.ok||this.lost||!this.ready||this.pkP!==pk)){
        for(const p of parts||[])p.close?.();if(this.pkP===pk)this.pkP=null;
        this.m12dDiscarded=(this.m12dDiscarded||0)+1;if(this.lastG)this.lastG.dirty=true;return;
      }
      const gl = this.gl; if (!this.tPK) this.tPK = gl.createTexture();""")
    s=rep(s,"          clearTimeout(this._lostT); this._lostT = setTimeout","""          if(this.m12dRestore){
            // Lost GPU objects are already invalid. Release unconsumed CPU bitmaps
            // and cancel pending callbacks rather than waiting for restoration.
            for(const j of this.jobs){for(const p of j.parts?.slice(j.i)||[])p.close?.();for(const p of j.gi?.slice(j.i)||[])p.close?.();}
            this.jobs=[];
            for(const k of ['_l1T','_l2T','m10Task','m11Task']){clearTimeout(this[k]);this[k]=null;}
          }
          clearTimeout(this._lostT); this._lostT = setTimeout""")
    return s
