"""M12h: immutable packed relief source, early context lifecycle and one-time startup profile."""
def rep(s,a,b):
    assert s.count(a)==1,(a[:110],s.count(a));return s.replace(a,b)

# Same code in existing early script and Fields module; no additional request.
RELIEF=r"""
// Original immutable WebP, bounded to 2 MiB. Only inspect the 12-byte header.
// The ordinary decoder still verifies image dimensions; invalid or oversized
// sources follow the same ArrayBuffer decoder/fallback rather than being kept.
const m12hBlobOK=b=>typeof Blob==='function'&&b instanceof Blob&&b.size>=12&&b.size<=2*1024*1024;
async function m12hReadRelief(r){
  if(!r.ok)throw Error('M12h packed relief '+r.status);
  if(typeof Blob!=='function'||typeof Blob.prototype.arrayBuffer!=='function'||typeof r.blob!=='function')return r.arrayBuffer();
  const b=await r.blob();
  if(m12hBlobOK(b)&&typeof b.arrayBuffer==='function'){
    const v=new DataView(await b.slice(0,12).arrayBuffer());
    if(v.getUint32(0)===0x52494646&&v.getUint32(8)===0x57454250&&v.getUint32(4,true)+8===b.size)
      return b.type==='image/webp'?b:b.slice(0,b.size,'image/webp');
  }
  return b.arrayBuffer();
}
"""
def early(s):
    s=rep(s,"  const m12gRecover=params.get('m12grecovery')==='1'&&params.get('m12frecovery')==='1';","  const m12gRecover=params.get('m12grecovery')==='1'&&params.get('m12frecovery')==='1';\n  const m12hRetain=m12gRecover&&params.get('m12hretain')==='1';\n"+RELIEF)
    s=rep(s,"  let height=null;\n  if(heightEnabled){","  let height=null,heightSource=null;\n  if(heightEnabled){")
    s=rep(s,"return r.arrayBuffer()});\n    raw.catch(()=>{});","return m12hRetain?m12hReadRelief(r):r.arrayBuffer()});\n    if(m12hRetain){heightSource=raw.then(v=>m12hBlobOK(v)?v:null);heightSource.catch(()=>{});}\n    raw.catch(()=>{});")
    s=rep(s,"try{wk.postMessage({id:-3,strip:1024,parts:[{buf,w:2048,h:1024}]},[buf]);mark('hl-post');}","""try{
          if(m12hRetain&&m12hBlobOK(buf)){wk.postMessage({id:-3,strip:1024,parts:[{blob:buf,w:2048,h:1024}]});mark('m12h-hl-blob-post');}
          else wk.postMessage({id:-3,strip:1024,parts:[{buf,w:2048,h:1024}]},[buf]);
          mark('hl-post');
        }""")
    s=rep(s,"return {bytes,blocks,ids,worker:failed?null:wk,","return {bytes,blocks,ids,worker:failed?null:wk,heightSource,")
    return s

def worker(s):
    return rep(s,"const im = await createImageBitmap(new Blob([p.buf], { type: p.type || 'image/webp' }), OPT);live.add(im);","""// Immutable compressed WebP can be structured-cloned as a Blob reference.
      // ArrayBuffer route for all other assets and old callers is unchanged.
      const source=p.blob instanceof Blob?p.blob:new Blob([p.buf], { type: p.type || 'image/webp' });
      const im = await createImageBitmap(source, OPT);live.add(im);""")

def fields(s):
    s=rep(s,"export class Fields {",RELIEF+"\nexport class Fields {")
    s=rep(s,"      const gl = this.gl = c.getContext('webgl',", """      const hq=new URLSearchParams(location.search);
      this.m12hLifecycle=hq.get('m12hlifecycle')==='1'&&hq.get('m12grecovery')==='1'&&hq.get('m12frecovery')==='1';
      this.m12hRetain=hq.get('m12hretain')==='1'&&hq.get('m12grecovery')==='1'&&hq.get('m12frecovery')==='1';
      const prof=hq.get('m12hprofile')==='1',phase=n=>{if(prof)performance.mark('w-m12h-'+n);};
      // Install before any GL call, including failed context/shader creation.
      if(this.m12hLifecycle){this.m12fRecovery=this.m12gRecovery=true;this.m12hBindContext(c);}
      phase('context-start');
      const gl = this.gl = c.getContext('webgl',""")
    s=rep(s,"      if (!gl || !gl.getExtension('OES_standard_derivatives')) {window.__m3Early?.cancel();return;}","      if (!gl || !gl.getExtension('OES_standard_derivatives')) {window.__m3Early?.cancel();return;}\n      phase('context-end');")
    s=rep(s,"const current=()=>this.initEpoch===epoch&&this.ok;","const current=()=>this.initEpoch===epoch&&this.ok&&!this.m12hLost;")
    s=rep(s,"      const baseBytes=this.bin('base'), metadata=Promise.all([\n        early?early.blocks.catch(()=>json(BASE+'blocks.json')):json(BASE+'blocks.json'),\n        early?early.ids.catch(()=>json('img/fields_ids.json')):json('img/fields_ids.json')]);","""      const baseBytes=this.bin('base'),loadMetadata=()=>Promise.all([
        early?early.blocks.catch(()=>json(BASE+'blocks.json')):json(BASE+'blocks.json'),
        early?early.ids.catch(()=>json('img/fields_ids.json')):json('img/fields_ids.json')]);
      const metadata=this.m12hRetain?this.m12hSource('metadata',loadMetadata,v=>Array.isArray(v?.[0]?.blocks)&&!!v[0].pk&&!!v[1]&&typeof v[1]==='object'):loadMetadata();""")
    s=rep(s,"      const heightStart=()=>{mark('w-hl-download-start');return read(packedHL?'img/hl6-2048-packed-experiment.webp':HLURL,'low');};","""      const hURL='img/hl6-2048-packed-experiment.webp';
      if(packedHL&&this.m12hRetain&&early?.heightSource)this.m12hSource('height',()=>early.heightSource,m12hBlobOK);
      const fetchHeight=()=>{mark('w-hl-download-start');return packedHL&&this.m12hRetain?fetch(hURL,{priority:'low'}).then(m12hReadRelief):read(packedHL?hURL:HLURL,'low');};
      const heightStart=()=>packedHL&&this.m12hRetain?
        this.m12hSource('height',fetchHeight,m12hBlobOK).then(v=>v??this.m12hSource('height',fetchHeight,m12hBlobOK)):fetchHeight();""")
    s=rep(s,"        if(this.initEpoch!==epoch)return;\n        early?.release();","        if(this.initEpoch!==epoch||this.m12hLost)return;\n        early?.release();")
    s=rep(s,"      mark('w-m9-shaders-end');\n      const b","      mark('w-m9-shaders-end');phase('state-start');\n      const b")
    s=rep(s,"      const px1 = new Uint8Array(4);","      phase('state-end');phase('scratch-start');\n      const px1 = new Uint8Array(4);")
    s=rep(s,"      this.ok = true;\n      // текстура","      phase('scratch-end');\n      this.ok = true;\n      // текстура")
    s=rep(s,"        this.have = new Set(bj.blocks.map","        phase('metadata-ready');\n        this.have = new Set(bj.blocks.map")
    s=rep(s,"        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tBase); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 2048, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);","        phase('basealloc-start');\n        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tBase); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 4096, 2048, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);")
    s=rep(s,"        try { performance.mark('w-fj'); } catch { }","        phase('basealloc-end');\n        try { performance.mark('w-fj'); } catch { }")
    s=rep(s,"const decodePacked=bytes=>bytes.then(buf=>current()?this.bitmaps(()=>[{buf:buf.slice(0),w:2048,h:1024}],1024):[null]);","""const decodePacked=bytes=>bytes.then(buf=>current()?this.bitmaps(()=>[m12hBlobOK(buf)?{blob:buf,w:2048,h:1024}:{buf:buf.slice(0),w:2048,h:1024}],1024):[null]);""")
    # On ordinary live decode failure keep the baseline alternate route and don't
    # keep a potentially corrupt source for a future generation. Stale failures
    # do not clear the current generation cache.
    s=rep(s,"if(current()){m12HeightRelease();console.warn('packed HL fallback',e);originalHL","if(current()){if(this.m12hRetain)this.m12hSources?.delete('height');m12HeightRelease();console.warn('packed HL fallback',e);originalHL")
    s=rep(s,"          const t=this.tHLLoading;this.tHLLoading=null;gl.activeTexture","          phase('mipmap-start');\n          const t=this.tHLLoading;this.tHLLoading=null;gl.activeTexture")
    s=rep(s,"          this.tHL=t;this.iceOn=true;this.hlSettled=true;","          phase('mipmap-end');\n          this.tHL=t;this.iceOn=true;this.hlSettled=true;")
    s=rep(s,"    } catch (e) { this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null;window.__m3Early?.cancel();console.warn('fields', e); this.ok = false; }","    } catch (e) { const earlyPending=!!this.m3EarlyRelease;this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null;window.__m3Early?.cancel();console.warn('fields', e); this.ok = false; if(this.m12hLifecycle&&this.gl?.isContextLost())this.m12gRetireWorker(earlyPending); }")
    s=rep(s,"  restore() {","""  // In-memory source cache only; no service-worker, IndexedDB or user data writes.
  // A rejected/invalid source must not poison the next attempt. Promise identity
  // prevents a late failure from evicting a replacement source.
  m12hSource(key,load,valid){
    const sources=this.m12hSources??(this.m12hSources=new Map());
    if(sources.has(key)){performance.mark('w-m12h-reuse-'+key);return sources.get(key);}
    let p;try{p=Promise.resolve(load());}catch(e){p=Promise.reject(e);}
    sources.set(key,p);
    const drop=()=>{if(sources.get(key)===p)sources.delete(key);};
    p.then(v=>{try{if(!valid(v))drop();}catch{drop();}},drop);
    return p;
  }
  m12hBindContext(c){
    if(this._ctxL)return;this._ctxL=true;
    c.addEventListener('webglcontextlost',e=>{
      e.preventDefault();if(this.m12hLost)return;
      this.m12hLost=true;this.ok=false;this.ready=false;this.lost=true;this.lostN=(this.lostN||0)+1;
      const earlyPending=!!this.m3EarlyRelease;
      this.m3EarlyRelease?.();this.m12DropHeight?.();this.m3EarlyRelease=null;
      this.m12gRetireWorker(earlyPending);this.m12fInvalidateDetail();
      performance.mark('w-m12h-context-lost');
      clearTimeout(this._lostT);this._lostT=setTimeout(()=>{this.lost=false;if(this.lastG)this.lastG.dirty=true;},4000);
    });
    c.addEventListener('webglcontextrestored',()=>{
      if(!this.m12hLost)return;clearTimeout(this._lostT);this.m12hLost=false;
      performance.mark('w-m12h-context-restored');this.restore();
    });
  }
  restore() {""")
    s=rep(s,"const slow = () => Promise.all(make().map(p => this.pic(new Blob([p.buf], { type: p.type || 'image/webp' })).then(im => this.strips(im, p.w, p.h,strip))));","const slow = () => Promise.all(make().map(p => this.pic(p.blob instanceof Blob?p.blob:new Blob([p.buf], { type: p.type || 'image/webp' })).then(im => this.strips(im, p.w, p.h,strip))));")
    s=rep(s,"return new Promise((res, rej) => { this.wkQ.set(id, { res, rej }); this.wk.postMessage({ id, strip, parts }, parts.map(p => p.buf)); })","""return new Promise((res, rej) => {
      this.wkQ.set(id,{res,rej});
      try{this.wk.postMessage({id,strip,parts},parts.length===1&&parts[0].blob instanceof Blob?[]:parts.map(p=>p.buf));}
      catch(e){this.wkQ.delete(id);rej(e);}
    })""")
    return s
