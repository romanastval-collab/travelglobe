"""M12g: bounded streaming of exact original base pack and generation-isolated recovery."""
def rep(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a));return s.replace(a,b)

PACK=r"""// M12g pack helper: one response, one exact retained buffer. The callback
// only exposes a completed half. The last half is withheld until verified EOF.
async function m12gReadPack(response,manifest,onHalf,mark){
  const bj=await manifest.catch(()=>null),e=[bj?.pk?.base?.b0,bj?.pk?.base?.b1];
  const valid=e.every(x=>Array.isArray(x)&&x.length===4&&x.every(Number.isSafeInteger)&&x[0]>=0&&x[1]>0&&x[2]>=0&&x[3]>0)&&
    e[0][0]===0&&e[0][2]===e[0][1]&&e[1][0]===e[0][2]+e[0][3]&&e[1][2]===e[1][0]+e[1][1]&&e[1][2]+e[1][3]<=4*1024*1024;
  if(!valid||!response.body?.getReader||typeof Uint8Array!=='function'){
    mark('pack-fallback');const buf=await response.arrayBuffer();onHalf(0,buf);onHalf(1,buf);return buf;
  }
  const ends=e.map(x=>x[2]+x[3]),length=ends[1],all=new Uint8Array(length),view=new DataView(all.buffer);
  const verify=(i)=>{
    for(const k of [0,2]){
      const off=e[i][k],size=e[i][k+1];
      // Validate RIFF/WebP boundaries before handing off bytes, without altering any bytes.
      if(size<12||view.getUint32(off)!==0x52494646||view.getUint32(off+8)!==0x57454250||view.getUint32(off+4,true)+8!==size)throw Error('M12g invalid RIFF half '+i);
    }
  };
  const reader=response.body.getReader();let offset=0,first=false;
  try{
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      if(!(value instanceof Uint8Array)||offset+value.byteLength>length)throw Error('M12g pack size');
      all.set(value,offset);offset+=value.byteLength;
      if(!first&&offset>=ends[0]){verify(0);first=true;mark('pack-half-0');onHalf(0,all.buffer);}
    }
    if(offset!==length||!first)throw Error('M12g truncated pack');
    verify(1);mark('pack-eof');onHalf(1,all.buffer);return all.buffer;
  }catch(e){try{await reader.cancel(e);}catch{}throw e;}
  finally{reader.releaseLock();}
}
"""
def early(s):
    # Helper in same existing classic script so no new network dependency.
    s=rep(s,"  const bytes=get('img/fv4/base.webp','arrayBuffer').then(v=>{mark('bytes');return v;});\n  const blocks=get('img/fv4/blocks.json','json');", """  const params=new URLSearchParams(location.search);
  const m12g=params.get('m12gstream')==='1'&&params.get('m12coldnative')==='1'&&params.get('m10cpu')!=='1'&&!navigator.serviceWorker?.controller;
  const m12gRecover=params.get('m12grecovery')==='1'&&params.get('m12frecovery')==='1';
  const baseResponse=m12g?fetch('img/fv4/base.webp',{priority:'high'}):get('img/fv4/base.webp','arrayBuffer');baseResponse.catch(()=>{});
  const blocks=get('img/fv4/blocks.json','json');
"""+PACK+"""  const defer=()=>{let resolve,reject;const p=new Promise((a,b)=>{resolve=a;reject=b;});p.catch(()=>{});return {p,resolve,reject};};
  const halves=m12g?[defer(),defer()]:null,posted=m12g?[defer(),defer()]:null;
  let released=false;
  const bytes=(m12g?baseResponse.then(r=>{
    if(!r.ok)throw Error('base '+r.status);
    return m12gReadPack(r,blocks,(i,b)=>halves[i].resolve(b),mark);
  }).catch(e=>{for(const h of halves)h.reject(e);throw e;}):baseResponse).then(v=>{mark('bytes');return v;});""")
    s=rep(s,"  const pending=new Map(), ready=new Map();\n  const params=new URLSearchParams(location.search);","  const pending=new Map(), ready=new Map();")
    s=rep(s,"  }):Promise.all([bytes,blocks]).then(([buf,bj])=>{","  }):Promise.all([m12g?halves[i].p:bytes,blocks]).then(([buf,bj])=>{")
    s=s.replace("if(failed||disposed)throw Error('early worker unavailable');","if(failed||disposed||released)throw Error('early worker unavailable');").replace("if(failed||disposed)throw Error('M7 early worker unavailable');","if(failed||disposed||released)throw Error('M7 early worker unavailable');")
    s=rep(s,"parts.map(p=>p.buf));mark('post-'+i);","parts.map(p=>p.buf));mark('post-'+i);posted?.[i].resolve();")
    s=rep(s,"  for(const p of dec)p.catch(()=>{});","  for(let i=0;i<dec.length;i++)dec[i].catch(e=>posted?.[i].reject(e));")
    s=rep(s,"const gate=(stream||qs.get('m12relief')==='1'||!warm&&qs.get('m10relief')==='1')?Promise.all([bytes,blocks]):Promise.all(dec);","const gate=m12g?Promise.all([bytes,blocks,...posted.map(x=>x.p)]):(stream||qs.get('m12relief')==='1'||!warm&&qs.get('m10relief')==='1')?Promise.all([bytes,blocks]):Promise.all(dec);")
    s=rep(s,"      take(i){return dec[i].then(out=>{ready.delete(-i-1);mark('take-'+i);return out;});},","""      take(i){if(!m12g&&!m12gRecover)return dec[i].then(out=>{ready.delete(-i-1);mark('take-'+i);return out;});return dec[i].then(async out=>{
        // Decoding is speculative until the entire original pack is verified.
        // Never upload a half from a truncated/inconsistent response.
        if(m12g)try{await bytes;}catch(e){if(ready.delete(-i-1))close(out);throw e;}
        if(released){if(ready.delete(-i-1))close(out);throw Error('M12g released');}
        ready.delete(-i-1);mark('take-'+i);return out;
      });},""")
    s=rep(s,"height:height?()=>height.then(out=>{ready.delete(-3);mark('hl-take');return out;}):null,","height:height?()=>height.then(out=>{if(released){if(ready.delete(-3))close(out);throw Error('M12g released');}ready.delete(-3);mark('hl-take');return out;}):null,")
    # Guard early native pending operations on context loss. Keep compressed bytes.
    s=rep(s,"      release(){if(stream)for(const id of [-1,-2])","""      release(){if(m12gRecover){
        released=true;
        for(const [id,d] of pending){pending.delete(id);if(stream&&id!==-3)cancelStream(id);d.reject(Error('M12g early released'));}
        for(const [id,out] of ready){ready.delete(id);close(out);}
        for(const p of posted||[])p.reject(Error('M12g early released'));
      }if(stream)for(const id of [-1,-2])""")
    return s

def fields(s):
    s=rep(s,"      this.m12fRecovery=new URLSearchParams(location.search).get('m12frecovery')==='1';","""      this.m12fRecovery=new URLSearchParams(location.search).get('m12frecovery')==='1';
      this.m12gRecovery=this.m12fRecovery&&new URLSearchParams(location.search).get('m12grecovery')==='1';""")
    s=rep(s,"c.addEventListener('webglcontextlost', (e) => { e.preventDefault();this.m3EarlyRelease?.();","c.addEventListener('webglcontextlost', (e) => { e.preventDefault();const earlyPending=!!this.m3EarlyRelease;this.m3EarlyRelease?.();")
    s=rep(s,"          if(this.m12fRecovery)this.m12fInvalidateDetail();","          if(this.m12gRecovery)this.m12gRetireWorker(earlyPending);\n          if(this.m12fRecovery)this.m12fInvalidateDetail();")
    s=rep(s,"  ensureWorker() {","""  m12gRetireWorker(earlyPending=false){
    // A settled idle worker is reusable. A worker with stale work is not:
    // prevent duplicate expensive fallback decodes and old-ID collisions.
    const w=this.wk||this.wkEarly,q=this.wkQ;
    if(!w||(!earlyPending&&!q?.size))return false;
    this.wk=undefined;this.wkEarly=null;
    const err=Error('M12g stale worker generation');err.m12gStale=true;
    for(const p of q?.values()||[])p.rej(err);q?.clear();
    // Leave the identity-guarded message callback to dispose any already queued
    // positive results. A terminated worker cannot populate a new job map.
    try{w.terminate();}catch{}
    this.m12gRetired=(this.m12gRetired||0)+1;
    performance.mark('w-m12g-worker-retired');return true;
  }
  ensureWorker() {""")
    s=rep(s,"          w.onmessage = (ev) => { const m = ev.data, q = this.wkQ.get(m.id); if (!q) return; this.wkQ.delete(m.id); if (m.err) q.rej(new Error(m.err)); else q.res(m.out); };\n          w.onerror = (e) => { console.warn('fields worker', e && e.message); this.wk = null; for (const q of this.wkQ.values()) q.rej(new Error('worker')); this.wkQ.clear(); };","""          if(this.m12gRecovery){
            const jobs=this.wkQ,close=m=>{if(m.id>0||this.wk!==w)for(const part of m.out||[])for(const b of part||[])b?.close?.();};
            w.onmessage=ev=>{const m=ev.data;if(this.wk!==w){close(m);return;}const q=jobs.get(m.id);if(!q){close(m);return;}jobs.delete(m.id);if(m.err)q.rej(Error(m.err));else q.res(m.out);};
            w.onerror=e=>{if(this.wk!==w)return;console.warn('fields worker',e&&e.message);this.wk=null;for(const q of jobs.values())q.rej(Error('worker'));jobs.clear();};
          }else{
            w.onmessage = (ev) => { const m = ev.data, q = this.wkQ.get(m.id); if (!q) return; this.wkQ.delete(m.id); if (m.err) q.rej(new Error(m.err)); else q.res(m.out); };
            w.onerror = (e) => { console.warn('fields worker', e && e.message); this.wk = null; for (const q of this.wkQ.values()) q.rej(new Error('worker')); this.wkQ.clear(); };
          }""")
    s=rep(s,"    this.ensureWorker();\n    const slow =","    this.ensureWorker();\n    const epoch=this.initEpoch,token=this.m12fDetailToken||0;\n    const slow =")
    s=rep(s,".catch(e => { console.warn('fields worker →', e && e.message); this.lastErr = 'worker ' + (e && e.message || e); return slow(); });",""".catch(e => {
        if(this.m12gRecovery&&(e?.m12gStale||this.initEpoch!==epoch||(this.m12fDetailToken||0)!==token||!this.ok||this.lost))throw e;
        console.warn('fields worker →', e && e.message); this.lastErr = 'worker ' + (e && e.message || e); return slow();
      });""")
    return s

def sky(s):
    s=rep(s,"  return {at,len,points}", """  // Monotone arc-length samples: same exact interpolation as at(), but only
  // one binary search and a backwards cursor for the whole comet tail.
  function sampleTail(progress,far,out){
    let a=0,b=180,d=clamp(progress)*len;
    while(b-a>1){let m=(a+b)>>1;if(points[m].len<d)a=m;else b=m}
    for(let j=0;j<=16;j++){
      d=clamp(progress-far*j/(16*len))*len;
      while(b>1&&points[b-1].len>=d)b--;
      const p=points[b-1],q=points[b],k=(d-p.len)/(q.len-p.len);
      out[j][0]=p.x+k*(q.x-p.x);out[j][1]=p.y+k*(q.y-p.y);
    }
    return out;
  }
  return {at,len,points,sampleTail}""")
    s=rep(s," const m12fSky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m12fsky')==='1';"," const m12fSky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m12fsky')==='1';\n const m12gSky=m12fSky&&new URLSearchParams(location.search).get('m12gsky')==='1';")
    s=rep(s,"if(tail){for(let j=0;j<=16;j++)curve.at(progress-far*j/(16*curve.len),tail[j]);m6Points=tail;}","if(tail){if(m12gSky)curve.sampleTail(progress,far,tail);else for(let j=0;j<=16;j++)curve.at(progress-far*j/(16*curve.len),tail[j]);m6Points=tail;}")
    return s
