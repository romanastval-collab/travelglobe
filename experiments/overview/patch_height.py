"""Exact packed-height experiment, full original base, no overview shader changes."""
from pathlib import Path

def render(source: str) -> str:
    s=source
    def rep(a,b):
        nonlocal s
        if s.count(a)!=1: raise RuntimeError('Baseline has changed: '+a[:120])
        s=s.replace(a,b,1)
    rep("const heightBytes=baseBytes.then(()=>{mark('w-hl-download-start');return read(HLURL,'low');});\n      const iceBytes=baseBytes.then(()=>read('img/ice6.webp','low'));", """const packedHL=HLW===2048&&new URLSearchParams(location.search).get('packedhl')==='1';
      const heightStart=()=>{mark('w-hl-download-start');return read(packedHL?'img/hl6-2048-packed-experiment.webp':HLURL,'low');};
      const heightBytes=packedHL?heightStart():baseBytes.then(heightStart);
      const iceBytes=packedHL?Promise.resolve(null):baseBytes.then(()=>read('img/ice6.webp','low'));""")
    # Keep the existing source algorithm for the non-experiment path; on
    # experimental asset failure fall back to the original pair.
    rep("const hlGo = () => {\n      mark('w-hl-decode-start');\n      const iceP=", """const hlGo = () => {
      mark('w-hl-decode-start');
      const originalHL=(heightSrc,iceSrc)=>{
      const iceP=""")
    rep("const heightP=heightBytes.then(buf=>current()?", "const heightP=heightSrc.then(buf=>current()?")
    rep("const iceP=iceBytes.then(buf=>current()?", "const iceP=iceSrc.then(buf=>current()?")
    # Add the exact direct upload as a single job, behind all queued base jobs.
    anchor="""      }).catch(e => console.warn('fields hl', e));
      };"""
    if anchor not in s:
        # Match the checked source, fail rather than guess on later versions.
        a=s.index("      const hlGo = () => {");b=s.index("      metadata.then",a)
        raise RuntimeError(s[a:b][-900:])
    rep(anchor,anchor[:-len("      };")]+"""      };
      if(!packedHL){originalHL(heightBytes,iceBytes);return;}
      heightBytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null]).then(([parts])=>{
        if(!current()){closeParts(parts);return;}
        if(!parts||parts.length!==1||parts[0].width!==2048||parts[0].height!==1024){closeParts(parts);throw Error('packed HL dimensions');}
        mark('w-hl-decoded');
        this.addJob({type:'hl-direct',parts,i:0,y:0,done:()=>{
          if(!current())return;
          const t=this.tHLLoading;this.tHLLoading=null;gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);
          gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
          this.tHL=t;this.iceOn=true;this.hlSettled=true;this.hlT0=performance.now();mark('w-hl');
          for(const g of this.wait)g.dirty=true;if(this.lastG)this.lastG.dirty=true;
        }});
      }).catch(e=>{if(current()){console.warn('packed HL fallback',e);originalHL(read(HLURL,'low'),read('img/ice6.webp','low'));}});
      };""")
    rep("if(j.type==='boot'){","""if(j.type==='hl-direct'){
      this.tHLLoading=this.mk(3,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,p);
      try{performance.mark('w-hl-uploaded');}catch{}
    }else if(j.type==='boot'){""")
    return s
if __name__=='__main__':
    root=Path(__file__).resolve().parents[2]
    p=root/'.baseline-out/fields-height-only.js'
    p.write_text(render((root/'js/fields.js').read_text()));print(p)
