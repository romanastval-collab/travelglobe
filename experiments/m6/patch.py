"""M6 exploratory terminal pagehide disposal; not enabled by default.
Do not lose any WebGL context if a document will enter BFCache.
"""

def app(s):
 a="  MARK('m5-loop');\n  setSheetY(0);"
 assert s.count(a)==1
 replacement="""  // M6 test: release active contexts only when a document is truly leaving.
  // No side effects on regular visibility changes or persisted pagehide.
  addEventListener('pagehide',event=>{
    if(event.persisted){performance.mark('m6-preserved');return;}
    performance.mark('m6-release-start');
    const F=window._fields;
    if(F){F.ok=false;F.ready=false;F.initEpoch=(F.initEpoch||0)+1;}
    for(const obj of [F,earth])try{
      const gl=obj?.gl;
      if(gl&&!gl.isContextLost())gl.getExtension('WEBGL_lose_context')?.loseContext();
    }catch(_){}
    performance.mark('m6-release-end');
  },{once:false});
"""+a
 return s.replace(a,replacement)
