"""M10 opt-in startup candidates. Original network assets and fallback remain intact."""
def once(s,a,b):
    if s.count(a)!=1:raise ValueError(a[:160])
    return s.replace(a,b)
def early(s):
    s=once(s,"wk.postMessage({id:-i-1,strip:1024,parts},parts.map(p=>p.buf));mark('post-'+i);","wk.postMessage({id:-i-1,strip:1024,parts,m10cpu:new URLSearchParams(location.search).get('m10cpu')==='1'},parts.map(p=>p.buf));mark('post-'+i);")
    s=once(s,"height=Promise.all([Promise.all(dec),raw]).then(([,buf])=>{","""// M10: when selected, enqueue height after the base inputs have been
    // posted, not after their decoding. Still one worker; base GPU queue stays first.
    const gate=qs.get('m10relief')==='1'?Promise.all([bytes,blocks]):Promise.all(dec);
    height=Promise.all([gate,raw]).then(([,buf])=>{""")
    return s
def worker(s):
    s=once(s,"const { id, parts, strip } = ev.data;","const { id, parts, strip, m10cpu } = ev.data;")
    s=once(s,"    const out = [], tr = [];","""    if(m10cpu){
      // Only for the original two opaque 2048-square base source images.
      // No new file or data transfer; retain original WebP payload and RGB rule.
      if(typeof OffscreenCanvas!=='function'||parts.length!==2)throw Error('M10 CPU unavailable');
      const images=[];
      for(const src of parts){
        const im=await createImageBitmap(new Blob([src.buf],{type:src.type||'image/webp'}),OPT);
        live.add(im);images.push(im);
        if(im.width!==2048||im.height!==2048)throw Error('M10 base dimensions');
      }
      const h=512,cv=new OffscreenCanvas(2048,h),ctx=cv.getContext('2d',{alpha:false,willReadFrequently:true,colorSpace:'srgb'});
      if(!ctx)throw Error('M10 canvas unavailable');
      const out=[], tr=[];
      for(let y=0;y<2048;y+=h){
        ctx.drawImage(images[0],0,y,2048,h,0,0,2048,h);
        const rb=ctx.getImageData(0,0,2048,h).data;
        ctx.drawImage(images[1],0,y,2048,h,0,0,2048,h);
        const gray=ctx.getImageData(0,0,2048,h).data;
        for(let i=0;i<rb.length;i+=4){
          rb[i+1]=rb[i+1]>127?255:Math.min(gray[i],254);
          rb[i+3]=0; // Dynamic alpha is applied from the current LUT on upload.
        }
        out.push({width:2048,height:h,rgba:rb.buffer});tr.push(rb.buffer);
      }
      for(const im of images)close(im);
      self.postMessage({id,out:[out,[]]},tr);return;
    }
    const out = [], tr = [];""")
    return s
def fields(s):
    s=once(s,"this.m3EarlyClaim=!!early;this.m3EarlyRelease=early?.release||null;","""this.m3EarlyClaim=!!early;this.m3EarlyRelease=early?.release||null;
      const m10cpu=!!early&&new URLSearchParams(location.search).get('m10cpu')==='1';
      this.m10Pump=new URLSearchParams(location.search).get('m10pump')==='1';""")
    a="""      this.tScr = this.mk(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2048, 1024, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);   // pN: 2048×1024 (полосы), было 2048²
      this.fbScr = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbScr); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tScr, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);"""
    s=once(s,a,"""      if(m10cpu){this.tScr=this.fbScr=null;}else{
"""+a+"""
      }""")
    s=once(s,"if(direct){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,BOOT_STRIP,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,null);}\n        else {gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}","""if(direct){if(!m10cpu){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,BOOT_STRIP,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,null);}}
        else {gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}""")
    s=once(s,"(earlyHeight?earlyHeight():heightBytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null])).then(([parts])=>{",
        """const decodePacked=bytes=>bytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null]);
      const retryPacked=m10cpu||new URLSearchParams(location.search).get('m10relief')==='1';
      // A failure in the early BASE worker must not unnecessarily switch valid
      // packed relief to the heavier legacy two-texture path. One bounded retry.
      const packedDecode=earlyHeight?(retryPacked?earlyHeight().catch(e=>{if(!current())throw e;mark('w-m10-height-retry');return decodePacked(heightStart());}):earlyHeight()):decodePacked(heightBytes);
      packedDecode.then(([parts])=>{""")
    s=once(s,"if(direct&&rb.length===gi.length&&rb.every((p,i)=>p.width===2048&&p.height<=BOOT_STRIP&&p.height===gi[i].height))return [rb,gi];","""if(m10cpu&&rb.length===4&&gi.length===0&&rb.every(p=>p.width===2048&&p.height===512&&p.rgba instanceof ArrayBuffer&&p.rgba.byteLength===2048*512*4))return [rb,gi];
          if(direct&&rb.length===gi.length&&rb.every((p,i)=>p.width===2048&&p.height<=BOOT_STRIP&&p.height===gi[i].height))return [rb,gi];""")
    s=once(s,"},direct&&rb.length===gi.length&&rb.every((p,i)=>p.height<=BOOT_STRIP&&p.height===gi[i].height)?'boot':'merge');","""},m10cpu&&rb[0]?.rgba?'boot-cpu':direct&&rb.length===gi.length&&rb.every((p,i)=>p.height<=BOOT_STRIP&&p.height===gi[i].height)?'boot':'merge');""")
    s=once(s,"  addJob(j) { this.jobs.push(j); if (this.lastG) this.lastG.dirty = true; }","""  addJob(j) { this.jobs.push(j); if (this.lastG) this.lastG.dirty = true; if(this.m10Pump)this.m10Schedule(); }
  m10Schedule(){
    // Only during existing splash, never during a gesture or after handoff.
    // Yield to the browser between individual uploads; normal renderer remains fallback.
    const eligible=()=>this.ok&&!document.hidden&&this.lastG&&this.lutKey&&
      !this.lastG.moving&&!this.lastG.interacting&&document.querySelector('#splash')&&
      ['boot','boot-cpu','hl-direct'].includes(this.jobs[0]?.type);
    if(this.m10Task||!eligible())return;
    const epoch=this.initEpoch;
    this.m10Task=setTimeout(()=>{
      this.m10Task=0;if(this.initEpoch!==epoch||!eligible())return;
      performance.mark('w-m10-boot-task');this.pump(this.lastG,true);
    },0);
  }""")
    s=once(s,"  pump(g) {","  pump(g,single=false) {")
    s=once(s,"nMax = boot ? 32 : 8; let n = 0;","nMax = single ? 1 : boot ? 32 : 8; let n = 0;")
    s=once(s,"const j = this.jobs[0], bootType=j.type==='boot'||j.type==='hl-direct';","const j = this.jobs[0], bootType=j.type==='boot'||j.type==='boot-cpu'||j.type==='hl-direct';")
    s=once(s,"(j.type==='boot'||j.type==='merge')","(j.type==='boot'||j.type==='boot-cpu'||j.type==='merge')")
    s=once(s,"if (this.jobs.length && g) g.dirty = g._fAgain = true;","if (this.jobs.length && g) g.dirty = g._fAgain = true;\n    if(this.m10Pump)this.m10Schedule();")
    s=once(s,"    }else if(j.type==='boot'){","""    }else if(j.type==='boot-cpu'){
      // Current LUT, same generation bookkeeping as the original GPU merge.
      // No user state leaves the main document and no retained decoded asset.
      const bytes=new Uint8Array(p.rgba),L=this.lut;
      for(let i=0;i<bytes.length;i+=4)bytes[i+3]=L[bytes[i]*4];
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tBase);
      gl.texSubImage2D(gl.TEXTURE_2D,0,j.ox,y,2048,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
      p.rgba=null;this.m10CPUUploads=(this.m10CPUUploads||0)+1;
    }else if(j.type==='boot'){
      // Lazy scratch is only needed if the candidate is unavailable or fails.
      if(!this.tScr)this.m4EnsureScratch();
      if(!this.tBootG){this.tBootG=this.mk(5);gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,2048,BOOT_STRIP,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,null);}""")
    return s
