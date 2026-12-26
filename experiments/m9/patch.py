"""M9: optional batched compilation of the identical existing GLSL.
No shader logic, resolution, quality, texture, layout or rendering cadence change.
"""
def fields(s):
    anchor="""      const pr = this.pr = prog(FS); this.prA = prog(FS_A); this.prB = null; this.prH = null;"""
    repl="""      // M9: queue both independent startup links before querying link status.
      // Shared vertex shader, identical fragment sources and attribute binding.
      // A linked executable does not need its source shader objects attached.
      const m9= new URLSearchParams(location.search).get('m9shader')==='1';
      const batch = sources => {
        const shaders=[], programs=[], attachments=[];
        const compile=(type,source)=>{
          const shader=gl.createShader(type);
          if(!shader)throw Error('M9 createShader');
          shaders.push(shader);gl.shaderSource(shader,source);gl.compileShader(shader);
          return shader;
        };
        let success=false;
        try{
          const vs=compile(gl.VERTEX_SHADER,VS);
          for(const source of sources){
            const fs=compile(gl.FRAGMENT_SHADER,source), p=gl.createProgram();
            if(!p)throw Error('M9 createProgram');
            programs.push(p);
            gl.attachShader(p,vs);attachments.push([p,vs]);
            gl.attachShader(p,fs);attachments.push([p,fs]);
            gl.bindAttribLocation(p,0,'p');gl.linkProgram(p);
          }
          // Linking validates compilation. Avoid separate synchronous status
          // round trips for each successfully linked vertex/fragment object.
          for(const p of programs)if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
            throw Error(gl.getProgramInfoLog(p)||'M9 link failed');
          }
          if(gl.isContextLost())throw Error('M9 context lost');
          success=true;return programs;
        }finally{
          for(const [p,sh] of attachments)gl.detachShader(p,sh);
          for(const sh of shaders)gl.deleteShader(sh);
          if(!success)for(const p of programs)gl.deleteProgram(p);
        }
      };
      let make=prog, initial=null;
      mark('w-m9-shaders-start');
      if(m9){
        try{
          initial=batch([FS,FS_A]);
          make=fs=>{try{return batch([fs])[0];}catch(e){if(gl.isContextLost())throw e;mark('w-m9-lazy-fallback');return prog(fs);}};
          mark('w-m9-shaders-batched');
        }catch(e){
          if(gl.isContextLost())throw e;
          mark('w-m9-shaders-fallback');
        }
      }
      const pr = this.pr = initial?initial[0]:prog(FS); this.prA = initial?initial[1]:prog(FS_A); this.prB = null; this.prH = null;
      mark('w-m9-shaders-end');"""
    assert s.count(anchor)==1
    s=s.replace(anchor,repl)
    assert s.count('this._prog = prog;')==1
    s=s.replace('this._prog = prog;','this._prog = make;')
    assert s.count('this.prH=prog(FS_H);')==1
    s=s.replace('this.prH=prog(FS_H);','this.prH=make(FS_H);')
    return s
