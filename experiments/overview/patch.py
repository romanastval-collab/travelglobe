"""Generate an opt-in experimental fields.js from the checked 401-visual-m1 source.
Only the browser probe serves this generated module. Production JS/SW unmodified.
Modes: hold (overview only), progressive (full-res replacement after HL/first zoom).
"""
from pathlib import Path
import sys
ROOT=Path(__file__).resolve().parents[2]

def render(source: str) -> str:
    s=source
    def rep(a,b,n=1):
        nonlocal s
        if s.count(a)<n:raise RuntimeError('Baseline has changed: '+a[:120])
        s=s.replace(a,b,n)
    # Dynamic base dimensions; remaining 4096 constants in detail/HL code untouched.
    rep('uniform sampler2D uBase;uniform sampler2D uAt;', 'uniform sampler2D uBase;uniform vec2 uBaseSize;uniform sampler2D uAt;')
    rep("vec2 tp=vec2(u*4096.,v*2048.),", "vec2 tp=vec2(u,v)*uBaseSize,")
    rep('if(abs(tdx.x)>2048.) tdx=vec2(0.); if(abs(tdy.x)>2048.)', 'if(abs(tdx.x)>uBaseSize.x*.5) tdx=vec2(0.); if(abs(tdy.x)>uBaseSize.x*.5)')
    rep('quad(uBase,vec2(u*4096.,v*2048.),vec2(-1.,0.),vec2(4096.,2047.),vec2(0.),vec2(4096.,2048.),0.)','quad(uBase,tp,vec2(-1.,0.),vec2(uBaseSize.x,uBaseSize.y-1.),vec2(0.),uBaseSize,0.)')
    for expr in ['tp+dx+dy','tp-dx-dy','tp+dx-dy','tp-dx+dy']:
        rep(f'texture2D(uBase,(floor({expr})+.5)/vec2(4096.,2048.))',f'texture2D(uBase,(floor({expr})+.5)/uBaseSize)')
    rep("'uS', 'uBase', 'uAt'","'uS', 'uBase', 'uBaseSize', 'uAt'")
    rep('uniform vec2 uScale;','uniform vec2 uScale;uniform float uOverview;')
    rep('if(uFirst>.5){ vec2 t=o*vec2(4096.,2048.);','if(uFirst>.5){ if(uOverview>.5)return bits(o); vec2 t=o*vec2(4096.,2048.);')
    rep("'uFirst','uScale'].map","'uFirst','uScale','uOverview'].map")
    rep("gl.uniform2f(this.uB.uScale, 1, 1);","gl.uniform2f(this.uB.uScale, 1, 1);gl.uniform1f(this.uB.uOverview,this.baseW===2048?1:0);")
    rep("const baseBytes=this.bin('base'), metadata=Promise.all([json(BASE+'blocks.json'),json('img/fields_ids.json')]);", """const mode=new URLSearchParams(location.search).get('overview');
      const experiment=mode==='hold'||mode==='progressive';
      this.baseW=4096;this.fullReady=false;this.overviewFailed=false;this.fullLoadError=false;this._overviewUpgrade=null;
      let baseBytes=null, upgrade=null;
      const getBase=()=>baseBytes||(baseBytes=this.bin('base'));
      const overviewBytes=experiment?read(BASE+'overview2048.webp','high'):null;
      // The full-resolution download is postponed until the critical surface.
      const critical=overviewBytes?overviewBytes.catch(()=>getBase()):getBase();
      const metadata=Promise.all([json(BASE+'blocks.json'),json('img/fields_ids.json')]);""")
    rep("const heightBytes=baseBytes.then", "const heightBytes=critical.then")
    rep("const iceBytes=baseBytes.then", "const iceBytes=critical.then")
    rep("if(current())this.hlSettled=true;return;", "if(current()){this.hlSettled=true;upgrade?.();}return;")
    rep("if (ice) this.addJob({ type: 'ice'", "mark('w-hl-decoded');if (ice) this.addJob({ type: 'ice'")
    rep("this.tHL = t; this.hlSettled=true;", "this.tHL = t; this.hlSettled=true;upgrade?.();")
    # Keep the existing high-res path, wrapped as a delayed full upload into a
    # separate texture. Its FBO never writes into the displayed overview.
    rep("        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tBase); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 2048, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);", """        let started=false;
        const loadFull=(secondary=false)=>{
        if(started||!current())return;started=true;
        const bytes=getBase();bytes.catch(()=>{});
        const fullTex=secondary?this.mk(0):this.tBase;
        this.tBasePending=secondary?fullTex:null;
        const fullGen=[0,0];mark('w-full-start');
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, fullTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 2048, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);""")
    rep("gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tBase,0);","gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,fullTex,0);")
    rep("this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP)","this.decode('base','b'+i,bytes,direct?BOOT_STRIP:STRIP)")
    rep("this.merge(this.tBase,0,i*2048", "this.merge(fullTex,0,i*2048")
    rep("this.baseGen[i]=g0;mark('w-fmerge'+i);","fullGen[i]=g0;mark('w-fmerge'+i);")
    rep("this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();", """if(secondary){const old=this.tBase;this.tBase=fullTex;this.tBasePending=null;gl.deleteTexture(old);this.obGen=0;}
            this.baseW=4096;this.baseGen=fullGen;this.fullReady=true;
            if(secondary)mark('w-full-swap');else{this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();}""")
    rep("if(decoded===2)hlGo();","if(decoded===2&&!secondary)hlGo();")
    rep("""        }))).catch(failBase);
      }).catch(failBase);""", """        }))).catch(e=>{
          if(!secondary){failBase(e);return;}
          if(!current())return;
          this.fullLoadError=true;console.warn('overview full upgrade',e);
          this.jobs=this.jobs.filter(j=>{if(j.tex!==fullTex)return true;closeParts(j.parts?.slice(j.i));closeParts(j.gi?.slice(j.i));return false;});
          if(this.fbBase){gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}if(this.tBootG){gl.deleteTexture(this.tBootG);this.tBootG=null;}
          gl.deleteTexture(fullTex);this.tBasePending=null;
        });
        };
        if(!experiment){loadFull();return;}
        upgrade=()=>{if(mode==='progressive'&&this.ready&&this.baseW===2048)loadFull(true);};
        this._overviewUpgrade=upgrade;
        overviewBytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null]).then(([parts])=>{
          if(!current()){closeParts(parts);return;}
          if(!parts||parts.length!==1||parts[0].width!==2048||parts[0].height!==1024){closeParts(parts);throw Error('overview dimensions');}
          mark('w-overview-decoded');
          gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.tBase);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,2048,1024,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
          this.fbBase=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbBase);
          gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.tBase,0);
          const complete=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
          if(!complete){closeParts(parts);gl.deleteFramebuffer(this.fbBase);this.fbBase=null;throw Error('overview FBO');}
          const g0=this.gen;
          this.addJob({type:'overview',tex:this.tBase,parts,i:0,y:0,done:()=>{
            if(!current())return;
            gl.deleteFramebuffer(this.fbBase);this.fbBase=null;
            this.baseW=2048;this.baseGen=[g0,g0];this.ready=true;mark('w-overview-ready');mark('w-fields');
            this._readyRes?.();for(const g of this.wait)g.dirty=true;this.wait.clear();if(this.lastG)this.lastG.dirty=true;
            if(this.hlSettled)upgrade();
          }});
          hlGo(); // Decode full heights in parallel; the overview GPU job is first.
        }).catch(e=>{if(current()){this.overviewFailed=true;console.warn('overview fallback',e);loadFull(false);}});
      }).catch(failBase);""")
    rep("if(j.type==='boot'){","""if(j.type==='overview'){
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,this.tScr);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,p);
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,this.tLut);
      gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,this.tAt2);
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbBase);gl.useProgram(this.prA);gl.disable(gl.BLEND);gl.disable(gl.SCISSOR_TEST);
      gl.viewport(0,0,2048,1024);
      const u=this.uA;gl.uniform1i(u.uSrc,4);gl.uniform1i(u.uG,5);gl.uniform1i(u.uLut,3);
      gl.uniform2f(u.uSz,2048,1024);gl.uniform2f(u.uGs,2048,1024);gl.uniform2f(u.uOrg,0,0);gl.uniform2f(u.uGo,0,0);gl.uniform1f(u.uGm,0);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.useProgram(this.pr);
    }else if(j.type==='boot'){""")
    rep("    this.stream(g);\n    const RE", "    if(this.baseW===2048&&g.k>1.08)this._overviewUpgrade?.();\n    this.stream(g);\n    const RE")
    rep("    if (uDw < 0.999 || (uBv > 0 && uBe > 0)) for (let i", """    if(this.baseW===2048){
      if(this.baseGen[0]!==this.gen||this.baseGen[1]!==this.gen){this.bakeA(this.tBase,0,0,0,2048,1024,[0,0,2048,1024]);this.baseGen=[this.gen,this.gen];spend(2048*1024);}
    }else if (uDw < 0.999 || (uBv > 0 && uBe > 0)) for (let i""")
    rep("gl.uniform1f(u.uDw, uDw);","gl.uniform2f(u.uBaseSize,this.baseW,this.baseW/2);gl.uniform1f(u.uDw, uDw);")
    return s
if __name__=='__main__':
    dest=Path(sys.argv[1]) if len(sys.argv)>1 else ROOT/'.baseline-out/fields-overview.js'
    dest.write_text(render((ROOT/'js/fields.js').read_text()))
    print(dest)
