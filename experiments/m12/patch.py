from pathlib import Path
HERE=Path(__file__).resolve().parent
def replace(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a))
    return s.replace(a,b)
def worker(s):
    # m12 cache route uses the existing bounded ACK channel, and normal error
    # handling overwrites partially uploaded halves with the original decode.
    s=replace(s,'self.onmessage = async (ev) => {',(HERE/'cache_worker.js').read_text()+'\nself.onmessage = async (ev) => {')
    s=replace(s,'  if(m11stream)activeStreams.add(id);','''  if(ev.data.m12build){
    try{self.postMessage({id,m12built:await m12Build(ev.data.buf,ev.data.blocks)});}
    catch(e){self.postMessage({id,err:String(e.message||e)});}return;
  }
  if(m11stream)activeStreams.add(id);''')
    s=replace(s,'    if(m10cpu){','    if(ev.data.m12cache){await m12Read(id);return;}\n    if(m10cpu){')
    return s
def early(s):
    s=replace(s,"  const stream=params.get('m11stream')==='1'&&!warm;",'''  // Static cache hint is written only after successful explicit hydration.
  // Missing/evicted/unsupported state takes the prior original route immediately.
  const m12Hint='world-m12-planar-v1-975d0716';
  const m12Eligible=params.get('m12cache')==='1'&&!!navigator.serviceWorker?.controller&&!!window.DecompressionStream&&!!window.caches;
  let m12Installed=false;if(m12Eligible)try{m12Installed=localStorage.getItem(m12Hint)==='1';}catch{}
  const m12cache=m12Eligible&&m12Installed;
  const stream=m12cache||params.get('m11stream')==='1'&&!warm;
  if(m12cache)mark('m12-cache-attempt');''')
    s=replace(s,"if(m.err){cancelStream(m.id);d.reject(Error(m.err));return;}","if(m.err){if(m12cache&&m.id!==-3)try{localStorage.removeItem(m12Hint);}catch{}cancelStream(m.id);d.reject(Error(m.err));return;}")
    s=replace(s,"      mark('decode-'+(-m.id-1));d.resolve(null);return;","      if(m.m12hit)mark('m12-cache-hit-'+(-m.id-1));\n      mark('decode-'+(-m.id-1));d.resolve(null);return;")
    s=replace(s,"const dec=[0,1].map(i=>Promise.all([bytes,blocks]).then(([buf,bj])=>{", """const dec=[0,1].map(i=>m12cache?new Promise((resolve,reject)=>{
    pending.set(-i-1,{resolve,reject});
    try{wk.postMessage({id:-i-1,m11stream:true,m12cache:true});mark('post-'+i);}
    catch(e){pending.delete(-i-1);reject(e);}
  }):Promise.all([bytes,blocks]).then(([buf,bj])=>{""")

    s=replace(s,"const gate=(stream||!warm&&qs.get('m10relief')==='1')?Promise.all([bytes,blocks]):Promise.all(dec);","const gate=(stream||qs.get('m12relief')==='1'||!warm&&qs.get('m10relief')==='1')?Promise.all([bytes,blocks]):Promise.all(dec);")
    return s+'\n'+(HERE/'hydrate.js').read_text()
def fields(s):
    s=replace(s,"      const earlyHeight=packedHL&&early?.height;","      const earlyHeight=packedHL&&early?.height;\n      const m12Relief=packedHL&&new URLSearchParams(location.search).get('m12relief')==='1';")
    s=replace(s,"      const hlGo = () => {\n      mark('w-hl-decode-start');","""      let hlStarted=false, m12BaseDecoded=false, m12HeightTaken=false;
      const m12HeightRelease=()=>{m12HeightTaken=true;if(!m12Relief||m12BaseDecoded)this.m3EarlyRelease=null;};
      const hlGo = () => {
      if(hlStarted)return;hlStarted=true;
      mark('w-hl-decode-start');""")
    s=replace(s,"const retryPacked=m10cpu||","const retryPacked=m12Relief||m10cpu||")
    s=replace(s,"this.m3EarlyRelease=null;mark('w-hl-decoded');","m12HeightRelease();mark('w-hl-decoded');")
    s=replace(s,"if(current()){this.m3EarlyRelease=null;console.warn('packed HL fallback',e);","if(current()){m12HeightRelease();console.warn('packed HL fallback',e);")
    s=replace(s,"        this.addJob({type:'hl-direct',parts,i:0,y:0,done:()=>{","        const enqueuePacked=()=>this.addJob({type:'hl-direct',parts,i:0,y:0,done:()=>{")
    s=replace(s,"        }});\n      }).catch(e=>{if(current()){m12HeightRelease();", """        }});
        if(m12Relief&&!this.ready){
          this.m12PendingHeight=()=>{this.m12DropHeight=null;this.m12PendingHeight=null;if(current())enqueuePacked();else closeParts(parts);};
          this.m12DropHeight=()=>{closeParts(parts);this.m12DropHeight=null;this.m12PendingHeight=null;};
        }else enqueuePacked();
      }).catch(e=>{if(current()){m12HeightRelease();""")
    s=replace(s,"this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();","this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();this.m12PendingHeight?.();")
    s=replace(s,"        early?.release();this.m3EarlyRelease=null;console.warn('fields base',e);","        early?.release();this.m12DropHeight?.();this.m3EarlyRelease=null;console.warn('fields base',e);")
    s=replace(s,"this.m3EarlyRelease?.();this.m3EarlyRelease=null; this.ok = false;","this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null; this.ok = false;")
    s=replace(s,"} catch (e) { this.m3EarlyRelease?.();this.m3EarlyRelease=null;window.__m3Early?.cancel();","} catch (e) { this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null;window.__m3Early?.cancel();")
    s=replace(s,"const bothDecoded=()=>{if(++decoded===2){this.m11TransferStats=early?.streamStats?.()||null;mark('w-fd');if(!earlyHeight)this.m3EarlyRelease=null;hlGo();}};","""const bothDecoded=()=>{if(++decoded===2){m12BaseDecoded=true;this.m11TransferStats=early?.streamStats?.()||null;mark('w-fd');if(!earlyHeight||m12HeightTaken)this.m3EarlyRelease=null;hlGo();}};
        // Start the exact packed height path when the base GPU texture is
        // allocated, not after the last base half. GPU upload waits for scratch release.
        // Both early handles stay cancellable until their consumers finish.
        if(m12Relief){mark('w-m12-relief-parallel');hlGo();}""")
    return s
def app(s):
    # Observability only. Do not modify splash dwell, animation clock, skip or FPS.
    s=replace(s,"    MARK('go');\n\n    await new Promise(resolve=>{","""    MARK('go');
    const m12Observe=new URLSearchParams(location.search).get('m12relief')==='1'||new URLSearchParams(location.search).get('m12cache')==='1';


    await new Promise(resolve=>{""")
    s=replace(s,"        origin=fcp ?? splashClock?.startTime ?? origin;","        origin=fcp ?? splashClock?.startTime ?? origin;\n        if(m12Observe)performance.mark('w-m12-splash-clock',{detail:{origin,plannedEnd:origin+3500}});")
    s=replace(s,"  sp.remove();\n  return false;\n}\n\nasync function runIntro()", """  if(new URLSearchParams(location.search).get('m12relief')==='1'||new URLSearchParams(location.search).get('m12cache')==='1'){
    const f=fields(),at=performance.now();
    performance.mark('w-m12-handoff',{detail:{base:!!f.ready,relief:!!f.tHL,
      reliefFullyFaded:!!f.tHL&&at-f.hlT0>=400,plannedEnd:origin+3500,lateBy:Math.max(0,at-origin-3500)}});
  }
  sp.remove();
  return false;
}

async function runIntro()""")
    return s
