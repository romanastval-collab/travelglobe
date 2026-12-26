"""M11 bounded progressive CPU transfer and hidden-only GPU pump; opt-in."""
def once(s,a,b):
    if s.count(a)!=1:raise ValueError((s.count(a),a[:150]))
    return s.replace(a,b)
def worker(s):
    s=once(s,"self.onmessage = async (ev) => {\n  const { id, parts, strip, m10cpu } = ev.data;","""// One outstanding transferable per half. ACK is sent only after GPU upload.
const acks=new Map(),activeStreams=new Set(),cancelled=new Set();
self.onmessage = async (ev) => {
  const { id, parts, strip, m10cpu, m11stream, m11ack, m11cancel } = ev.data;
  if(m11ack!==undefined||m11cancel){
    if(m11cancel&&activeStreams.has(id))cancelled.add(id);
    const a=acks.get(id);if(a&&(m11cancel||a.seq===m11ack)){
      acks.delete(id);clearTimeout(a.timer);m11cancel?a.reject(Error('M11 cancelled')):a.resolve();
    }return;
  }""")
    s=once(s,"  const live = new Set();","  if(m11stream)activeStreams.add(id);\n  const live = new Set();")
    s=once(s,"live.add(im);images.push(im);","live.add(im);images.push(im);if(m11stream&&cancelled.has(id))throw Error('M11 cancelled');")
    s=once(s,"      for(let y=0;y<2048;y+=h){","      for(let y=0;y<2048;y+=h){\n        if(m11stream&&cancelled.has(id))throw Error('M11 cancelled');")
    s=once(s,"self.postMessage({ id, err: String((e && e.message) || e) }); }","self.postMessage({ id, err: String((e && e.message) || e) }); } finally {if(m11stream){activeStreams.delete(id);cancelled.delete(id);}}")
    s=once(s,"const out=[], tr=[];","const out=[], tr=[];\n      let seq=0;")
    s=once(s,"""        for(let i=0;i<rb.length;i+=4){
          rb[i+1]=rb[i+1]>127?255:Math.min(gray[i],254);
          rb[i+3]=0; // Dynamic alpha is applied from the current LUT on upload.
        }
        out.push({width:2048,height:h,rgba:rb.buffer});tr.push(rb.buffer);""","""        if(m11stream){
          // Byte-exact channel merge, optimized for little-endian typed arrays.
          const W=new Uint32Array(rb.buffer),G=new Uint32Array(gray.buffer);
          if(new Uint8Array(new Uint32Array([1]).buffer)[0]===1){
            for(let i=0;i<W.length;i++){const v=W[i];W[i]=(v&0x00ff00ff)|((((v>>>8)&255)>127?255:Math.min(G[i]&255,254))<<8);}
          }else for(let i=0;i<rb.length;i+=4){rb[i+1]=rb[i+1]>127?255:Math.min(gray[i],254);rb[i+3]=0;}
          const piece={width:2048,height:h,rgba:rb.buffer,y,seq};
          // Promise registered before post; one per half, never an unbounded queue.
          await new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>{acks.delete(id);reject(Error('M11 ACK timeout'));},18000);
            acks.set(id,{seq,resolve,reject,timer});
            try{self.postMessage({id,m11piece:piece},[rb.buffer]);}
            catch(e){clearTimeout(timer);acks.delete(id);reject(e);}
          });seq++;
        }else{
          for(let i=0;i<rb.length;i+=4){rb[i+1]=rb[i+1]>127?255:Math.min(gray[i],254);rb[i+3]=0;}
          out.push({width:2048,height:h,rgba:rb.buffer});tr.push(rb.buffer);
        }""")
    s=once(s,"self.postMessage({id,out:[out,[]]},tr);return;","self.postMessage(m11stream?{id,m11done:seq}:{id,out:[out,[]]},tr);return;")
    return s
def early(s):
    s=once(s,"const pending=new Map(), ready=new Map();","""const pending=new Map(), ready=new Map();
  const params=new URLSearchParams(location.search);
  // A controlled startup already has the original files in the installed cache.
  // Keep the original loader on that route instead of risking extra CPU work.
  const warm=params.get('m11adaptive')==='1'&&!!navigator.serviceWorker?.controller;
  const stream=params.get('m11stream')==='1'&&!warm;
  if(params.get('m11adaptive')==='1')mark(warm?'m11-route-original':'m11-route-stream');
  const readers=new Map(),waiting=new Map(),counts=new Map();
  let held=0,peak=0;
  const cancelStream=id=>{
    const p=waiting.get(id);if(p){waiting.delete(id);p.rgba=null;held--;}
    readers.delete(id);try{wk.postMessage({id,m11cancel:true});}catch{}
  };
  const drain=id=>{
    const p=waiting.get(id),fn=readers.get(id);
    if(!p||!fn)return;
    waiting.delete(id); // Hold accounting includes in-flight upload.
    Promise.resolve().then(()=>fn(p)).then(()=>{
      if(!pending.has(id))return;
      counts.set(id,p.seq+1);wk.postMessage({id,m11ack:p.seq});
    }).catch(e=>{
      const d=pending.get(id);pending.delete(id);cancelStream(id);d?.reject(e);
    }).finally(()=>{p.rgba=null;held--;});
  };""")
    s=once(s,"pending.clear();for(const out of ready.values())close(out);ready.clear();","pending.clear();for(const id of [-1,-2])cancelStream(id);for(const out of ready.values())close(out);ready.clear();")
    s=once(s,"pending.clear();\n    if(!claimed)wk.terminate();","pending.clear();for(const id of [-1,-2])cancelStream(id);\n    if(!claimed)wk.terminate();")
    s=once(s,"const d=pending.get(m.id);if(!d){close(m.out);return;}","const d=pending.get(m.id);if(!d){if(m.m11piece){m.m11piece.rgba=null;try{wk.postMessage({id:m.id,m11cancel:true});}catch{}}else close(m.out);return;}")
    s=once(s,"""    pending.delete(m.id);
    if(m.err){d.reject(Error(m.err));return;}
    ready.set(m.id,m.out);mark('decode-'+(-m.id-1));d.resolve(m.out);""","""    if(m.m11piece){
      const p=m.m11piece;
      if(!stream||m.id===-3||waiting.has(m.id)||p.seq!==(counts.get(m.id)||0)||p.y!==p.seq*512||p.seq>=4||p.width!==2048||p.height!==512||!(p.rgba instanceof ArrayBuffer)||p.rgba.byteLength!==2048*512*4){
        pending.delete(m.id);cancelStream(m.id);d.reject(Error('M11 invalid piece'));return;
      }
      waiting.set(m.id,p);peak=Math.max(peak,++held);mark('m11-piece-'+(-m.id-1)+'-'+p.seq);drain(m.id);return;
    }
    pending.delete(m.id);
    if(m.err){cancelStream(m.id);d.reject(Error(m.err));return;}
    if(stream&&m.id!==-3){
      readers.delete(m.id);
      if(m.m11done!==4||counts.get(m.id)!==4){cancelStream(m.id);d.reject(Error('M11 incomplete'));return;}
      mark('decode-'+(-m.id-1));d.resolve(null);return;
    }
    ready.set(m.id,m.out);mark('decode-'+(-m.id-1));d.resolve(m.out);""")
    s=once(s,"m10cpu:new URLSearchParams(location.search).get('m10cpu')==='1'","m10cpu:stream||!warm&&params.get('m10cpu')==='1',m11stream:stream")
    # Keep packed elevation decode overlap for streaming; avoid dependency on GPU ACK.
    s=once(s,"qs.get('m10relief')==='1'?Promise.all([bytes,blocks])","(stream||!warm&&qs.get('m10relief')==='1')?Promise.all([bytes,blocks])")
    s=once(s,"height:height?()=>height.then(out=>{ready.delete(-3);mark('hl-take');return out;}):null,","""height:height?()=>height.then(out=>{ready.delete(-3);mark('hl-take');return out;}):null,
      m11Warm:warm,stream:stream?(i,fn)=>{const id=-i-1;readers.set(id,fn);drain(id);return dec[i];}:null,
      streamStats:()=>({held,peak}),""")
    s=once(s,"release(){for(let i=0;i<2;i++)dec[i].then","release(){if(stream)for(const id of [-1,-2]){const d=pending.get(id);pending.delete(id);cancelStream(id);d?.reject(Error('M11 released'));}for(let i=0;i<2;i++)dec[i].then")
    return s
def fields(s):
    s=once(s,"const m10cpu=!!early&&new URLSearchParams(location.search).get('m10cpu')==='1';","""const m11stream=!!early?.stream;
      const m10cpu=m11stream||!!early&&!early.m11Warm&&new URLSearchParams(location.search).get('m10cpu')==='1';
      this.m11Pump=new URLSearchParams(location.search).get('m11pump')==='1';
      this.m11TransferStats=null;""")
    # common completion logic; preserve original path verbatim apart from factoring done.
    a=s.index("        let left=2, decoded=0;")
    b=s.index("      }).catch(failBase);",a)
    end=s.index("        }))).catch(failBase);",a)+len("        }))).catch(failBase);")
    old=s[a:end]
    assert "this.m4DropScratch();this.ready=true" in old
    new="""        let left=2, decoded=0;
        const finishHalf=(i,j,g0)=>{
          if(!current())return;
          this.baseGen[i]=j.m4Mixed?0:(j.m4Gen??g0);mark('w-fmerge'+i);
          if(--left)return;
          if(this.fbBase){gl.deleteFramebuffer(this.fbBase);this.fbBase=null;}if(this.tBootG){gl.deleteTexture(this.tBootG);this.tBootG=null;}
          this.m4DropScratch();this.ready=true;mark('w-fields');this._readyRes&&this._readyRes();
          for(const g of this.wait)g.dirty=true;this.wait.clear();
        };
        const bothDecoded=()=>{if(++decoded===2){this.m11TransferStats=early?.streamStats?.()||null;mark('w-fd');if(!earlyHeight)this.m3EarlyRelease=null;hlGo();}};
        const queueHalf=(i,[rb,gi])=>{
          if(!current()){closeParts(rb);closeParts(gi);return;}
          mark('w-fhalf'+i);const g0=this.gen;
          this.merge(this.tBase,0,i*2048,0,4096,2048,rb,gi,j=>finishHalf(i,j,g0),
            m10cpu&&rb[0]?.rgba?'boot-cpu':direct&&rb.length===gi.length&&rb.every((p,i)=>p.height<=BOOT_STRIP&&p.height===gi[i].height)?'boot':'merge');
          bothDecoded();
        };
        const normal=i=>(early?early.take(i).then(([rb,gi])=>{
          if(m10cpu&&rb.length===4&&gi.length===0&&rb.every(p=>p.width===2048&&p.height===512&&p.rgba instanceof ArrayBuffer&&p.rgba.byteLength===2048*512*4))return [rb,gi];
          if(direct&&rb.length===gi.length&&rb.every((p,i)=>p.width===2048&&p.height<=BOOT_STRIP&&p.height===gi[i].height))return [rb,gi];
          closeParts(rb);closeParts(gi);throw Error('early fallback strips');
        }).catch(e=>{mark('w-m3-fallback-'+i);if(!current())throw e;return this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP);}):this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP)).then(data=>queueHalf(i,data));
        const progressive=i=>{
          const aggregate={m4Gen:null,m4Mixed:false};let uploaded=0;const g0=this.gen;
          return early.stream(i,p=>new Promise((resolve,reject)=>{
            if(!current()){reject(Error('M11 stale epoch'));return;}
            this.addJob({type:'boot-cpu',tex:this.tBase,unit:0,ox:i*2048,oy:0,tw:4096,th:2048,parts:[p],gi:[],i:0,y:p.y,done:j=>{
              if(!current()){reject(Error('M11 stale upload'));return;}
              if(aggregate.m4Gen==null)aggregate.m4Gen=j.m4Gen;
              if(j.m4Mixed||aggregate.m4Gen!==j.m4Gen)aggregate.m4Mixed=true;
              uploaded++;mark('w-m11-upload-'+i+'-'+p.seq);resolve();
            }});
          })).then(()=>{
            if(!current())return;
            if(uploaded!==4)throw Error('M11 incomplete upload');
            mark('w-fhalf'+i);finishHalf(i,aggregate,g0);bothDecoded();
          }).catch(e=>{
            if(!current())return;
            // Any partial upload is overwritten by the exact original half.
            mark('w-m3-fallback-'+i);return this.decode('base','b'+i,baseBytes,direct?BOOT_STRIP:STRIP).then(data=>queueHalf(i,data));
          });
        };
        Promise.all([0,1].map(i=>m11stream?progressive(i):normal(i))).catch(failBase);"""
    s=s[:a]+new+s[end:]
    s=once(s,"if(this.m10Pump)this.m10Schedule(); }","if(this.m10Pump)this.m10Schedule(); if(this.m11Pump)this.m11Schedule(); }")
    s=once(s,"  m10Schedule(){","""  m11Schedule(){
    // Same hidden-only conditions as app's original hidden upload loop.
    // globe.moving includes introRunning, so it is intentionally NOT the gate.
    const eligible=()=>this.ok&&!document.hidden&&this.lastG&&this.ids&&this.lutKey&&
       !this.lastG.interacting&&!this.lastG.mapMode&&
       document.documentElement.classList.contains('still-wait-surface')&&
       this.lastG.canvas.style.visibility==='hidden'&&
       ['boot','boot-cpu','hl-direct'].includes(this.jobs[0]?.type);
    if(this.m11Task||!eligible())return;
    const epoch=this.initEpoch;this.m11Task=setTimeout(()=>{
      this.m11Task=0;if(this.initEpoch!==epoch||!eligible())return;
      performance.mark('w-m11-boot-task');this.pump(null,true);
    },0);
  }
  m10Schedule(){""")
    s=once(s,"if(this.m10Pump)this.m10Schedule();\n  }\n  strip(j)","if(this.m10Pump)this.m10Schedule();if(this.m11Pump)this.m11Schedule();\n  }\n  strip(j)")
    # Reject outstanding upload promise on loss/fail by releases; no stale callbacks.
    return s

def sky(s):
    # Appearance and positions exactly D/C. Avoid repeated geometry construction
    # when the same comet returns at a fixed overview camera.
    s=once(s,"let dWidths=null;","""let dWidths=null;
 const m11Sky=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m11sky')==='1';
 let m11CurveKey='',m11Curves=[];
 function cometGeometry(n,x,y,r){
   const key=m11Sky?[x,y,r].join('/'):'';
   if(m11Sky&&key!==m11CurveKey){m11CurveKey=key;m11Curves=[];}
   if(m11Sky&&m11Curves[n])return m11Curves[n];
   const curve=arc(n,x,y,r);
   const xs=curve.points.map(p=>p.x),ys=curve.points.map(p=>p.y);
   const left=Math.floor(Math.min(...xs)-10),top=Math.floor(Math.min(...ys)-10);
   const w=Math.ceil(Math.max(...xs)+10-left),h=Math.ceil(Math.max(...ys)+10-top);
   const geometry={curve,left,top,w,h};
   if(m11Sky)m11Curves[n]=geometry;
   return geometry;
 }""")
    s=once(s,"""   const r=g.R,x=g.cx,y=g.cy,curve=arc(n,x,y,r);
   const xs=curve.points.map(p=>p.x),ys=curve.points.map(p=>p.y);
   const left=Math.floor(Math.min(...xs)-10),top=Math.floor(Math.min(...ys)-10);
   const w=Math.ceil(Math.max(...xs)+10-left),h=Math.ceil(Math.max(...ys)+10-top);""","""   const r=g.R,x=g.cx,y=g.cy,{curve,left,top,w,h}=cometGeometry(n,x,y,r);""")
    # Same floating point arithmetic, offsets shared across all stars.
    s=once(s,"   for(const [x0,y0,radius,alpha,color] of fineStarsFor(w,h,d)){","   const fx=sx*far,fy=sy*far,mx=sx*middle,my=sy*middle;\n   for(const [x0,y0,radius,alpha,color] of fineStarsFor(w,h,d)){")
    s=once(s,"wrap(x0+sx*far,w),b=wrap(y0+sy*far,h)","wrap(x0+fx,w),b=wrap(y0+fy,h)")
    s=once(s,"wrap(a*w+sx*middle,w),wrap(b*h+sy*middle,h)","wrap(a*w+mx,w),wrap(b*h+my,h)")
    # Test-only visibility of cache size, no production debug data added.
    s=once(s,"state(){return {sx,sy,active,valid,variant:","state(){return {sx,sy,active,valid,m11Cache:m11Curves.filter(Boolean).length,variant:")
    return s
