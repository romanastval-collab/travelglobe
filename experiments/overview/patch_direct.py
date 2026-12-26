"""Second isolated candidate: direct RGB overview + dynamic ownership LUT, optional exact packed HL."""
from patch import render as fbo_render

def render(source: str) -> str:
    s=fbo_render(source)
    def rep(a,b,n=1):
        nonlocal s
        if s.count(a)<n:raise RuntimeError('Baseline has changed: '+a[:120])
        s=s.replace(a,b,n)
    # Unit 4 is reserved for local peak detail at high zoom; while the
    # temporary overview is displayed it instead reads the 256x1 ownership LUT.
    rep("uniform vec2 uBaseSize;","uniform vec2 uBaseSize;uniform float uOverview;")
    rep("float v=floor(c.a*255.+.5), id=floor(c.r*255.+.5); float vis=", "float id=floor(c.r*255.+.5);float v=floor((uOverview>.5?texture2D(uPK,vec2((id+.5)/256.,.5)).r:c.a)*255.+.5); float vis=")
    rep("'uBaseSize', 'uAt'","'uBaseSize', 'uOverview', 'uAt'")
    # Auxiliary blur uses the same lookup while the temporary texture is active.
    rep("uniform float uOverview;\nvec3 bits(vec2 p){ float v=floor(texture2D(uSrc,p).a*255.+.5);", "uniform float uOverview;uniform sampler2D uLut;\nvec3 bits(vec2 p){vec4 c=texture2D(uSrc,p);float v=floor((uOverview>.5?texture2D(uLut,vec2((c.r*255.+.5)/256.,.5)).r:c.a)*255.+.5);")
    rep("'uScale','uOverview'].map","'uScale','uOverview','uLut'].map")
    rep("gl.uniform1i(this.uB.uSrc, 0);", "gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.tLut);gl.uniform1i(this.uB.uLut,3);gl.uniform1i(this.uB.uSrc, 0);")
    # Avoid allocation after decode and avoid the overview FBO entirely.
    start=s.index("          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tBase);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);")
    end=s.index("          const g0=this.gen;",start)
    s=s[:start]+s[end:]
    rep("gl.deleteFramebuffer(this.fbBase);this.fbBase=null;\n            this.baseW=2048;","this.baseW=2048;")
    a=s.index("    if(j.type==='overview'){")
    b=s.index("    }else if(j.type==='boot'){",a)
    s=s[:a]+"""    if(j.type==='overview'){
      // Upload the already-packed opaque RGB directly to the displayed base.
      // Ownership is evaluated by exact territory ID through the LUT.
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tBase);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,p);
      try{performance.mark('w-overview-uploaded');}catch{}
"""+s[b:]
    rep("if(this.baseGen[0]!==this.gen||this.baseGen[1]!==this.gen){this.bakeA(this.tBase,0,0,0,2048,1024,[0,0,2048,1024]);this.baseGen=[this.gen,this.gen];spend(2048*1024);}","if(this.baseGen[0]!==this.gen||this.baseGen[1]!==this.gen)this.baseGen=[this.gen,this.gen];")
    rep("gl.uniform2f(u.uBaseSize,this.baseW,this.baseW/2);","gl.uniform2f(u.uBaseSize,this.baseW,this.baseW/2);gl.uniform1f(u.uOverview,this.baseW===2048?1:0);")
    rep("const pk = this.pkP, pkOn = pk && !pk.loading && this.tPK && g.k > 8;","const pk = this.pkP, pkOn = this.baseW!==2048&&pk && !pk.loading && this.tPK && g.k > 8;")
    rep("else { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tTab); gl.uniform4f(u.uPk, 0, 0, 1, 0); }","else { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.baseW===2048?this.tLut:this.tTab); gl.uniform4f(u.uPk, 0, 0, 1, 0);gl.uniform1f(u.uPh,0); }")
    # Start height transfer in parallel with overview (low network priority).
    rep("const heightBytes=critical.then(()=>{mark('w-hl-download-start');return read(HLURL,'low');});\n      const iceBytes=critical.then(()=>read('img/ice6.webp','low'));", """const packedHL=experiment&&HLW===2048&&new URLSearchParams(location.search).get('packedhl')==='1';
      const heightStart=()=>{mark('w-hl-download-start');return read(packedHL?'img/hl6-2048-packed-experiment.webp':HLURL,'low');};
      const heightBytes=experiment?heightStart():critical.then(heightStart);
      const iceBytes=packedHL?Promise.resolve(null):experiment?read('img/ice6.webp','low'):critical.then(()=>read('img/ice6.webp','low'));""")
    # Optional direct HL path: exact alpha bytes already prepared offline.
    rep("mark('w-hl-decode-start');\n      const iceP=", """mark('w-hl-decode-start');
      if(packedHL){
        heightBytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null]).then(([parts])=>{
          if(!current()){closeParts(parts);return;}
          if(!parts||parts.length!==1||parts[0].width!==2048||parts[0].height!==1024){closeParts(parts);throw Error('packed HL dimensions');}
          mark('w-hl-decoded');
          this.addJob({type:'hl-direct',parts,i:0,y:0,done:()=>{
            if(!current())return;
            const t=this.tHLLoading;this.tHLLoading=null;gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,t);
            gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
            this.tHL=t;this.iceOn=true;this.hlSettled=true;this.hlT0=performance.now();mark('w-hl');if(this.lastG)this.lastG.dirty=true;upgrade?.();
          }});
        }).catch(e=>{if(current()){this.hlSettled=true;console.warn('packed HL failed',e);upgrade?.();}});
        return;
      }
      const iceP=""")
    rep("}else if(j.type==='boot'){","""}else if(j.type==='hl-direct'){
      this.tHLLoading=this.mk(3,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,p);
      try{performance.mark('w-hl-uploaded');}catch{}
    }else if(j.type==='boot'){""")
    return s
if __name__=='__main__':
    from pathlib import Path
    root=Path(__file__).resolve().parents[2]
    p=root/'.baseline-out/fields-overview-direct.js'
    p.write_text(render((root/'js/fields.js').read_text()));print(p)
