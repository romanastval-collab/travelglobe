"""Opt-in M7 tests; preserve default M6 graphics and startup."""
def early(s):
 def rep(a,b):
  nonlocal s
  assert s.count(a)==1,a;s=s.replace(a,b)
 rep("const m=e.data;if(m.id!==-1&&m.id!==-2)return;","const m=e.data;if(m.id!==-1&&m.id!==-2&&m.id!==-3)return;")
 rep("  const releaseListeners=()=>", """  // A low-priority fetch during module startup; decode only after both base halves.
  const qs=new URLSearchParams(location.search);
  const heightEnabled=qs.get('m7early')==='1'&&qs.get('packedhl')!=='0'&&!/[?&]hl=4096\\b/.test(location.search);
  let height=null;
  if(heightEnabled){
    const raw=fetch('img/hl6-2048-packed-experiment.webp',{priority:'low'}).then(r=>{if(!r.ok)throw Error('M7 packed HL '+r.status);return r.arrayBuffer()});
    raw.catch(()=>{});
    height=Promise.all([Promise.all(dec),raw]).then(([,buf])=>{
      if(failed||disposed)throw Error('M7 early worker unavailable');
      return new Promise((resolve,reject)=>{
        pending.set(-3,{resolve,reject});
        try{wk.postMessage({id:-3,strip:1024,parts:[{buf,w:2048,h:1024}]},[buf]);mark('hl-post');}
        catch(e){pending.delete(-3);reject(e);}
      });
    });
    height.catch(()=>{});
  }
  const releaseListeners=()=>""")
 rep("Promise.allSettled(dec).then(releaseListeners);","Promise.allSettled(height?[...dec,height]:dec).then(releaseListeners);")
 rep("return {bytes,blocks,ids,worker:failed?null:wk,","return {bytes,blocks,ids,worker:failed?null:wk,\n      height:height?()=>height.then(out=>{ready.delete(-3);mark('hl-take');return out;}):null,")
 rep("release(){for(let i=0;i<2;i++)dec[i].then(out=>{if(ready.delete(-i-1))close(out);},()=>{});}","release(){for(let i=0;i<2;i++)dec[i].then(out=>{if(ready.delete(-i-1))close(out);},()=>{});height?.then(out=>{if(ready.delete(-3))close(out);},()=>{});}")
 return s

def fields(s):
 def rep(a,b):
  nonlocal s
  assert s.count(a)==1,a;s=s.replace(a,b)
 rep("const heightBytes=packedHL?heightStart():baseBytes.then(heightStart);","const earlyHeight=packedHL&&early?.height;\n      const heightBytes=earlyHeight?Promise.resolve(null):packedHL?heightStart():baseBytes.then(heightStart);")
 rep("heightBytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null]).then(([parts])=>{","(earlyHeight?earlyHeight():heightBytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null])).then(([parts])=>{")
 # Keep release alive until the early height promise is taken, including context loss.
 rep("if(decoded===2){this.m3EarlyRelease=null;hlGo();}","if(decoded===2){if(!earlyHeight)this.m3EarlyRelease=null;hlGo();}")
 rep("mark('w-hl-decoded');\n        this.addJob", "this.m3EarlyRelease=null;mark('w-hl-decoded');\n        this.addJob")
 rep("}).catch(e=>{if(current()){console.warn('packed HL fallback',e);originalHL(read(HLURL,'low'),read('img/ice6.webp','low'));}});","}).catch(e=>{if(current()){this.m3EarlyRelease=null;console.warn('packed HL fallback',e);originalHL(read(HLURL,'low'),read('img/ice6.webp','low'));}});")
 # Optional snow shader: identical masks, heights, channels and texture count.
 rep("const FS = fsSrc(true);","const M7_SNOW = typeof location!=='undefined'&&new URLSearchParams(location.search).get('m7snow')==='1';\nconst FS = fsSrc(true);")
 # fsSrc is declared before M7_SNOW but called after it.
 a="float closeSnow=smoothstep(7.,28.,uK), relief=slope/(54.+abs(slope));"
 assert s.count(a)==2
 s=s.replace(a,"float closeSnow=smoothstep(${M7_SNOW?'3.5,19.':'7.,28.'},uK), relief=slope/(54.+abs(slope));")
 # earlier contrast; same frost formula, snow coverage unchanged.
 return s
