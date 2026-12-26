"""M12f independent opt-ins: early exact contour worker, uniform dedup, recovery generations."""
import re
def rep(s,a,b):
    assert s.count(a)==1,(a[:100],s.count(a));return s.replace(a,b)
def move_rings(globe,fields):
    # Single shared implementation and disputed-territory policy, no precision changes.
    a=globe.index('export function toVec(');b=globe.index('\nexport function angularDistance',a)
    vec=globe[a:b];globe=globe[:a]+globe[b:]
    a=globe.index('// Готовим контуры: xyz-векторы');b=globe.index('\nfunction pointInRing',a)
    rings=globe[a:b];globe=globe[:a]+globe[b:]
    policy="export const DISPUTED_AS = { NCY: '901' };"
    fields=rep(fields,policy,"import { DISPUTED_AS } from './rings-core.js';\nexport { DISPUTED_AS } from './rings-core.js';")
    globe=rep(globe,"import { fields, DISPUTED_AS } from './fields.js';","import { fields } from './fields.js';\nimport { prepareRings, toVec } from './rings-core.js';\nexport { prepareRings, toVec } from './rings-core.js';")
    core="// Shared exact original border geometry. Used on the main thread and in a module worker.\nconst D2R = Math.PI / 180;\n"+policy+"\n"+vec+"\n"+rings+"\n"
    worker="""// Only low contour JSON; no view, user state or GPU work in the worker.
import { prepareRings } from './rings-core.js';
(async()=>{
  try{
    const response=await fetch(new URL('../data/borders-lo.json',import.meta.url));
    if(!response.ok)throw Error('borders '+response.status);
    const raw=await response.json(),t=performance.now(),rings=prepareRings(raw);
    const buffers=[];for(const rs of rings.values())for(const r of rs)buffers.push(r.xyz.buffer);
    postMessage({rings,prepareMs:performance.now()-t},buffers);
  }catch(e){postMessage({error:String(e)});}
})();
"""
    return globe,fields,core,worker

def early(s):
    return rep(s,"    const p=pending[u]=fetch(u).then(r=>", """    const opt=new URLSearchParams(location.search).get('m12frings');
    if(u==='data/borders-lo.json'&&(opt==='2'||opt==='1'&&!navigator.serviceWorker?.controller)&&typeof Worker==='function'){
      // Opt-in, bounded, exact same URL & fallback. Worker is terminated on all outcomes.
      const p=pending[u]=new Promise((resolve,reject)=>{
        let wk,timer,done=false;
        const finish=(err,value)=>{if(done)return;done=true;clearTimeout(timer);wk?.terminate();window.removeEventListener('pagehide',onHide);err?reject(err):resolve(value)};
        const onHide=()=>finish(Error('M12f pagehide'));
        try{
          wk=new Worker('js/rings-worker.js',{type:'module'});
          timer=setTimeout(()=>finish(Error('M12f rings timeout')),3500);
          window.addEventListener('pagehide',onHide,{once:true});
          wk.onerror=()=>finish(Error('M12f rings worker'));
          wk.onmessage=e=>{
            const v=e.data;if(v.error||!(v.rings instanceof Map)){finish(Error(v.error||'M12f malformed rings'));return;}
            performance.mark('w-m12f-rings-ready',{detail:{prepareMs:v.prepareMs,groups:v.rings.size}});
            performance.mark('w-m6-geo-borders-lo.json');finish(null,v.rings);
          };
        }catch(e){finish(e);}
      });p.catch(()=>{performance.mark('w-m12f-rings-fallback')});continue;
    }
    const p=pending[u]=fetch(u).then(r=>""")

def app(s):
    return rep(s,"  globe.lo = prepareRings(lo);","  globe.lo = lo instanceof Map ? lo : prepareRings(lo);\n  if(lo instanceof Map)performance.mark('w-m12f-rings-claimed');")

def uniform(s):
    s=rep(s,"      this.m8Tables=null;\n      this.tTab","""      this.m8Tables=null;
      // Reset for every new WebGL context/program generation, including restore.
      this.m12fUniforms=new URLSearchParams(location.search).get('m12funiform')==='1';
      this.m12fUniformCache=new Map();this.m12fUniformSent=0;this.m12fUniformSkipped=0;
      this.tTab""")
    # Cache only Main FS uniforms set by draw; merge/bake programs remain untouched.
    # No shader source, texture or frame-size changes. Rotation is always sent.
    a=s.index('    const u = this.u;\n    let W, H, sx;');b=s.index('    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);',a)
    body=s[a:b]
    # Known location handles are stable per program. Null uniforms are true noops.
    # Use wrapper only on explicit candidate and only on stable uniforms.
    # Parse balanced calls (including nested calls and commas).
    names={'uO','uH','uC','uR','uSm','uOS','uAc','uAcD','uAcL','uAcE','uAcS','uFl','uOcean','uGlow','uLit','uCv','uDim','uMap','uMC','uMY','uML','uS','uK','uFr','uDw','uDw2','uBs','uBs2','uP','uBv','uBe','uSel','uIgn','uIgA','uIg','uIce','uHw','uBro','uDbg','uNt','uPk','uPh'}
    pattern=re.compile(r'gl\.uniform(1f|2f|3fv|4f)\(u\.(\w+)')
    repls=[]
    for m in pattern.finditer(body):
        if m[2] not in names:continue
        i=body.index('(',m.start());depth=1;j=i+1
        while depth:
            depth+=(body[j]=='(')-(body[j]==')');j+=1
        args=body[i+1:j-1];orig=body[m.start():j]
        k=m[1];n=int(k[0])
        if k=='3fv':cand=f'this.m12fSetVector({args})'
        else:cand=f'this.m12fSetUniform(u.{m[2]},{n},'+args.split(',',1)[1]+')'
        repls.append((m.start(),j,f'(this.m12fUniforms?{cand}:{orig})'))
    assert len(repls)>=40,len(repls)
    for i,j,r in reversed(repls):body=body[:i]+r+body[j:]
    s=s[:a]+body+s[b:]
    return rep(s,"  draw(ctx, g) {","""  m12fSetVector(l,v){this.m12fSetUniform(l,3,v[0],v[1],v[2]);}
  m12fSetUniform(l,n,a,b,c,d){
    if(l==null)return;
    const p=this.m12fUniformCache.get(l),eq=Object.is;
    if(p&&p.n===n&&eq(p.a,a)&&(n<2||eq(p.b,b))&&(n<3||eq(p.c,c))&&(n<4||eq(p.d,d))){this.m12fUniformSkipped++;return;}
    const gl=this.gl;
    if(n===1)gl.uniform1f(l,a);else if(n===2)gl.uniform2f(l,a,b);else if(n===3)gl.uniform3f(l,a,b,c);else gl.uniform4f(l,a,b,c,d);
    if(p){p.n=n;p.a=a;p.b=b;p.c=c;p.d=d;}else this.m12fUniformCache.set(l,{n,a,b,c,d});
    this.m12fUniformSent++;
  }
  draw(ctx, g) {""")

def recovery(s):
    s=rep(s,"      this.m11TransferStats=null;","""      this.m11TransferStats=null;
      this.m12fRecovery=new URLSearchParams(location.search).get('m12frecovery')==='1';""")
    s=rep(s,"this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();this.m12PendingHeight?.();","this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();if(this.m12fRecovery)this.m12fReadySettled=true;this.m12PendingHeight?.();")
    s=rep(s,"          clearTimeout(this._lostT); this._lostT = setTimeout", """          if(this.m12fRecovery)this.m12fInvalidateDetail();
          clearTimeout(this._lostT); this._lostT = setTimeout""")
    s=rep(s,"  restore() {\n    this.ok = false;","  restore() {\n    if(this.m12fRecovery)this.m12fInvalidateDetail();\n    this.ok = false;")
    s=rep(s,"  streamPeak(g) {","""  // Generation-scoped detail jobs: no previously decoded tile may repopulate
  // a lost/recreated GPU or hold an old slot/counter hostage after restoration.
  m12fInvalidateDetail(){
    this.m12fDetailToken=(this.m12fDetailToken||0)+1;
    for(const j of this.jobs){for(const p of j.parts?.slice(j.i)||[])p?.close?.();for(const p of j.gi?.slice(j.i)||[])p?.close?.();}
    this.jobs=[];
    for(const map of [this.blocks,this.blocks2]){
      for(const b of map.values())for(const list of b.img||[])for(const p of list)p?.close?.();
      map.clear();
    }
    this.slots=[null,null,null,null];this.slots2=[null,null,null,null];
    this.loading=0;this.loading2=0;this.pkP=null;
    for(const k of ['_l1T','_l2T','m10Task','m11Task']){clearTimeout(this[k]);this[k]=null;}
    // Keep unresolved promises alive if context loss occurs during first boot.
    if(this.m12fReadySettled){this.readyP=new Promise(r=>{this._readyRes=r});this.m12fReadySettled=false;}
    if(this.lastG)this.lastG.dirty=true;
  }
  m12fDecode(map,b,level,fn,key,place){
    const token=this.m12fDetailToken||0,epoch=this.initEpoch,counter=level===1?'loading':'loading2';
    const same=()=>token===(this.m12fDetailToken||0)&&epoch===this.initEpoch;
    const live=()=>same()&&this.ok&&!this.lost&&this.ready&&map.get(key)===b;
    const close=ims=>{for(const list of ims||[])for(const p of list||[])p?.close?.()};
    const retire=()=>{if(same())this[counter]=Math.max(0,this[counter]-1);b.loading=false;};
    const fail=e=>{retire();if(!live())return;b.bad=true;this.lastErr='l'+level+' '+(e&&e.message||e);console.warn('fields l'+level,e);};
    this.decode(fn,key).then(ims=>{
      retire();
      if(!live()){close(ims);this.m12fDiscarded=(this.m12fDiscarded||0)+1;if(same()&&map.get(key)===b)map.delete(key);if(this.lastG)this.lastG.dirty=true;return;}
      b.img=ims;
      try{place(b);}catch(e){if(b.img===ims){close(ims);b.img=null;}b.bad=true;this.lastErr='l'+level+' placement '+(e&&e.message||e);console.warn('fields placement',e);}
    },fail);
  }
  streamPeak(g) {""")
    # All four real decode call sites.
    for level,fn,map,call in [
      (1,"'t_' + key","this.blocks","this.place(b, want, g); g.dirty = true;"),
      (1,"'t_' + key","this.blocks","if (this.lastG) { this.place(b, want, this.lastG); this.lastG.dirty = true; }"),
      (2,"fn","this.blocks2","this.place2(b, want2, g); g.dirty = true;"),
      (2,"fn","this.blocks2","if (this.lastG) { this.place2(b, want2, this.lastG); this.lastG.dirty = true; }"),
    ]:
      counter='loading' if level==1 else 'loading2'
      original=f"      this.decode({fn}, key).then(ims => {{ this.{counter}--; b.loading = false; b.img = ims; {call} }})"
      s=rep(s,original,f"      if(this.m12fRecovery)this.m12fDecode({map},b,{level},{fn},key,b=>{{{call}}});\n      else "+original.lstrip())
    s=rep(s,"const pk = { id: p.id, p, loading: true, t0: 0 }; this.pkP = pk;",
      "const pk = { id: p.id, p, loading: true, t0: 0 }; this.pkP = pk;\n    const token=this.m12fDetailToken||0,epoch=this.initEpoch,peakLive=()=>!this.m12fRecovery||token===(this.m12fDetailToken||0)&&epoch===this.initEpoch&&this.ready&&this.ok&&!this.lost&&this.pkP===pk;")
    s=rep(s,"then(buf => this.bitmaps(() => [{ buf: buf.slice(0), w: 1024, h: 2048 }]))","then(buf => {if(!peakLive())throw Error('stale peak');return this.bitmaps(() => [{ buf: buf.slice(0), w: 1024, h: 2048 }]);})")
    s=rep(s,"      const gl = this.gl; if (!this.tPK) this.tPK = gl.createTexture();","      if(!peakLive()){for(const p of parts||[])p?.close?.();this.m12fDiscarded=(this.m12fDiscarded||0)+1;return;}\n      const gl = this.gl; if (!this.tPK) this.tPK = gl.createTexture();")
    s=rep(s,"}).catch(e => { console.warn('fields pk', e); if (this.pkP === pk) this.pkP = null; });","}).catch(e => { if(peakLive()){console.warn('fields pk', e); if (this.pkP === pk) this.pkP = null;} });")
    return s

def sky(s):
    # Exact per-frame sample reuse, no change to path sampling or gradient math.
    s=rep(s,"  function at(t){","  function at(t,out){")
    s=rep(s,"    return [p.x+k*(q.x-p.x),p.y+k*(q.y-p.y)];","    const x=p.x+k*(q.x-p.x),y=p.y+k*(q.y-p.y);if(out){out[0]=x;out[1]=y;return out;}return [x,y];")
    s=rep(s," const m11Sky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m11sky')==='1';"," const m11Sky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m11sky')==='1';\n const m12fSky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m12fsky')==='1';")
    s=rep(s,"const w=innerWidth,h=innerHeight,key=[w,h,x,y,r,off].join('/');","const w=innerWidth,h=innerHeight,key=(m12fSky?[w,h,x,y,r,off,devicePixelRatio]:[w,h,x,y,r,off]).join('/');")
    s=rep(s,"   const start=performance.now();\n   function frame(now){","""   const start=performance.now();
   const head=m12fSky?[0,0]:null,tail=m12fSky?Array.from({length:17},()=>[0,0]):null,normal=m12fSky?Array.from({length:17},()=>[0,0]):null;
   function frame(now){""")
    s=rep(s,"const [a,b]=curve.at(progress),alpha=","const [a,b]=curve.at(progress,head),alpha=")
    s=rep(s,"const m6Points=m6C()?Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len))):null;","""let m6Points=null;
       if(m6C()){
         if(tail){for(let j=0;j<=16;j++)curve.at(progress-far*j/(16*curve.len),tail[j]);m6Points=tail;}
         else m6Points=Array.from({length:17},(_,j)=>curve.at(progress-far*j/(16*curve.len)));
       }""")
    s=rep(s,"          const normals=pts.map((q,j)=>{\n            const p=pts[Math.max(0,j-1)],n=pts[Math.min(16,j+1)],dx=n[0]-p[0],dy=n[1]-p[1],len=Math.hypot(dx,dy)||1;\n            return [dy/len*dWidths[j],dx/len*dWidths[j]];\n          });","""          const calcNormal=(q,j,out)=>{
            const p=pts[Math.max(0,j-1)],n=pts[Math.min(16,j+1)],dx=n[0]-p[0],dy=n[1]-p[1],len=Math.hypot(dx,dy)||1;
            const xx=dy/len*dWidths[j],yy=dx/len*dWidths[j];
            if(out){out[0]=xx;out[1]=yy;return out;}return [xx,yy];
          };
          let normals;
          if(normal){for(let j=0;j<=16;j++)calcNormal(pts[j],j,normal[j]);normals=normal;}
          else normals=pts.map((q,j)=>calcNormal(q,j,null));""")
    return s

def queue(s):
    s=rep(s,"      this.m11Pump=new URLSearchParams(location.search).get('m11pump')==='1';","""      this.m11Pump=new URLSearchParams(location.search).get('m11pump')==='1';
      // Only fresh uncontrolled documents, on the existing hidden M11 pump.
      // One original upload per task; no extra GPU work or new splash wait.
      this.m12fQueue=epoch===1&&!navigator.serviceWorker?.controller&&new URLSearchParams(location.search).get('m12fqueue')==='1'&&typeof globalThis.scheduler?.postTask==='function';""")
    s=rep(s,"    const epoch=this.initEpoch;this.m11Task=setTimeout(()=>{","""    const epoch=this.initEpoch;
    if(this.m12fQueue){
      const task={controller:new AbortController()},id=(this.m12fTaskN||0)+1;
      this.m12fTaskN=id;this.m11Task=task;performance.mark('w-m12f-queue-enqueued-'+id);
      scheduler.postTask(()=>{
        if(this.m11Task!==task)return;
        this.m11Task=0;
        if(this.initEpoch!==epoch||!eligible())return;
        performance.mark('w-m12f-queue-run-'+id);performance.mark('w-m11-boot-task');this.pump(null,true);
      },{priority:'user-visible',signal:task.controller.signal}).catch(e=>{
        if(this.m11Task!==task)return;
        this.m11Task=0;this.m12fQueue=false;if(this.initEpoch===epoch&&eligible())this.m11Schedule();
      });
      return;
    }
    this.m11Task=setTimeout(()=>{""")
    s=rep(s,"    for(const k of ['_l1T','_l2T','m10Task','m11Task']){clearTimeout(this[k]);this[k]=null;}","""    for(const k of ['_l1T','_l2T','m10Task','m11Task']){
      if(this[k]?.controller)this[k].controller.abort();else clearTimeout(this[k]);this[k]=null;
    }""")
    return s
