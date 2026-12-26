// v240: раскодирование WebP полей — в фоновом потоке. В Safari createImageBitmap(blob) раскодирует картинку синхронно
// в том потоке, где вызван: два WebP 2048² на блок — это 150–250 мс в главном потоке, то есть рывок при каждом щипке.
// Здесь то же самое делается в Worker, а в главный поток уходят уже готовые полосы (ImageBitmap, передаются без копии).
// Сообщение: { id, strip, parts: [{ buf: ArrayBuffer, type?, w, h }] } → { id, out: [[полосы…]…] } или { id, err }.
const OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
// One outstanding transferable per half. ACK is sent only after GPU upload.
const acks=new Map(),activeStreams=new Set(),cancelled=new Set();
// M12 opt-in local cache. No additional network assets; never store LUT/user alpha.
// Cache format and source digest pin the original geographic data.
const M12_CACHE='travel-lights-m12-base-planar-v1';
const M12_SOURCE='975d0716fbbe9090be08294d71a59a2a8c98fa47bc388878c791e0f8a9e9d244';
const M12_N=2048*512, M12_LIMIT=5*1024*1024, M12_STRIP_LIMIT=1536*1024;
const m12Key=s=>new URL('../.m12-cache/'+s+'?source='+M12_SOURCE,self.location.href).href;
const m12Digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
const m12Planar=rgba=>{
  if(rgba.byteLength!==M12_N*4)throw Error('M12 RGBA size');
  const p=new Uint8Array(M12_N*3);
  for(let i=0,j=0;i<M12_N;i++,j+=4){p[i]=rgba[j];p[i+M12_N]=rgba[j+1];p[i+2*M12_N]=rgba[j+2];}
  return p;
};
const m12RGBA=p=>{
  if(p.byteLength!==M12_N*3)throw Error('M12 planar size');
  const rgba=new Uint8Array(M12_N*4);
  for(let i=0,j=0;i<M12_N;i++,j+=4){rgba[j]=p[i];rgba[j+1]=p[i+M12_N];rgba[j+2]=p[i+2*M12_N];}
  return rgba;
};
// Cap decompression before allocation of an oversized output; cancel on failure.
const m12Gunzip=async z=>{
  if(z.byteLength<18||z.byteLength>M12_STRIP_LIMIT)throw Error('M12 compressed size');
  const reader=new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const out=new Uint8Array(M12_N*3);let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;
    if(n+value.byteLength>out.length)throw Error('M12 decompressed overflow');out.set(value,n);n+=value.byteLength;}
    if(n!==out.length)throw Error('M12 decompressed short');return out;
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
};
const m12ValidManifest=m=>m?.schema===1&&m.source===M12_SOURCE&&m.ua===navigator.userAgent&&
  Array.isArray(m.strips)&&m.strips.length===8&&m.strips.every((s,i)=>s.i===i&&Number.isInteger(s.bytes)&&s.bytes>=18&&s.bytes<=M12_STRIP_LIMIT&&/^[0-9a-f]{64}$/.test(s.sha)&&/^[0-9a-f]{64}$/.test(s.raw))&&
  m.strips.reduce((sum,s)=>sum+s.bytes,0)<=M12_LIMIT;
async function m12Read(id){
  if(!self.caches||!self.DecompressionStream)throw Error('M12 unavailable');
  const c=await caches.open(M12_CACHE),r=await c.match(m12Key('manifest'));
  if(!r)throw Error('M12 cache missing');
  const m=await r.json();if(!m12ValidManifest(m))throw Error('M12 manifest');
  const half=-id-1;if(half<0||half>1)throw Error('M12 half');
  for(let seq=0;seq<4;seq++){
    if(cancelled.has(id))throw Error('M12 cancelled');
    const s=m.strips[half*4+seq],v=await c.match(m12Key(s.i));if(!v)throw Error('M12 strip missing');
    const z=await v.arrayBuffer();
    if(z.byteLength!==s.bytes||await m12Digest(z)!==s.sha)throw Error('M12 compressed integrity');
    const planar=await m12Gunzip(z);if(await m12Digest(planar)!==s.raw)throw Error('M12 decoded integrity');
    const rgba=m12RGBA(planar);
    if(cancelled.has(id))throw Error('M12 cancelled');
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{acks.delete(id);reject(Error('M12 ACK timeout'));},18000);
      acks.set(id,{seq,resolve,reject,timer});
      try{self.postMessage({id,m11piece:{width:2048,height:512,rgba:rgba.buffer,y:seq*512,seq}},[rgba.buffer]);}
      catch(e){clearTimeout(timer);acks.delete(id);reject(e);}
    });
  }
  self.postMessage({id,m11done:4,m12hit:true});
}
// Only called by an explicit test hydration command after intro + full graphics.
// One half, one stripe at a time. Publish the marker only after all eight writes.
// No application request is added on an ordinary page navigation.
async function m12Build(buf,blocks){
  if(!self.caches||!self.CompressionStream||!self.OffscreenCanvas)throw Error('M12 unsupported');
  if(await m12Digest(buf)!==M12_SOURCE)throw Error('M12 source mismatch');
  if(JSON.stringify(blocks?.pk?.base?.b0)!=='[0,104538,104538,294874]'||
     JSON.stringify(blocks?.pk?.base?.b1)!=='[399412,130544,529956,364202]')throw Error('M12 source offsets');
  const c=await caches.open(M12_CACHE),manifest={schema:1,source:M12_SOURCE,ua:navigator.userAgent,strips:[]};
  const existing=await c.match(m12Key('manifest'));
  // Re-hydration also repairs an evicted or corrupt strip rather than retaining
  // a seemingly valid marker forever. Explicit command only, not startup.
  const prior=existing&&await existing.json().catch(()=>null);
  if(m12ValidManifest(prior)){
    let valid=true;
    for(const s of prior.strips){const r=await c.match(m12Key(s.i));if(!r){valid=false;break;}
      const z=await r.arrayBuffer();if(z.byteLength!==s.bytes||await m12Digest(z)!==s.sha){valid=false;break;}}
    if(valid)return {already:true};
  }
  await c.delete(m12Key('manifest'));
  let total=0;
  try{
    const cv=new OffscreenCanvas(2048,512),ctx=cv.getContext('2d',{alpha:false,willReadFrequently:true,colorSpace:'srgb'});
    if(!ctx)throw Error('M12 canvas');
    for(let half=0;half<2;half++){
      const e=blocks?.pk?.base?.['b'+half];
      if(!e||e.length!==4||e.some(x=>!Number.isInteger(x)||x<0)||!e[1]||!e[3]||e[0]+e[1]>buf.byteLength||e[2]+e[3]>buf.byteLength)throw Error('M12 source manifest');
      const images=[];
      try{
        for(const j of [0,2]){
          const im=await createImageBitmap(new Blob([buf.slice(e[j],e[j]+e[j+1])],{type:'image/webp'}),OPT);
          images.push(im);if(im.width!==2048||im.height!==2048)throw Error('M12 source dimension');
        }
        for(let seq=0;seq<4;seq++){
          const y=seq*512;
          ctx.drawImage(images[0],0,y,2048,512,0,0,2048,512);
          const rb=ctx.getImageData(0,0,2048,512).data;
          ctx.drawImage(images[1],0,y,2048,512,0,0,2048,512);
          const gray=ctx.getImageData(0,0,2048,512).data;
          for(let i=0;i<rb.length;i+=4){rb[i+1]=rb[i+1]>127?255:Math.min(gray[i],254);rb[i+3]=0;}
          const p=m12Planar(rb);
          const z=await new Response(new Blob([p]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
          total+=z.byteLength;if(z.byteLength>M12_STRIP_LIMIT||total>M12_LIMIT)throw Error('M12 quota cap');
          const i=half*4+seq,sha=await m12Digest(z),raw=await m12Digest(p);
          await c.put(m12Key(i),new Response(z,{headers:{'Content-Type':'application/octet-stream'}}));
          manifest.strips.push({i,bytes:z.byteLength,sha,raw});
        }
      }finally{for(const im of images)im.close();}
    }
    if(!m12ValidManifest(manifest))throw Error('M12 invalid build');
    await c.put(m12Key('manifest'),new Response(JSON.stringify(manifest),{headers:{'Content-Type':'application/json'}}));
    return {bytes:total,strips:8};
  }catch(e){await c.delete(m12Key('manifest'));for(let i=0;i<8;i++)await c.delete(m12Key(i));throw e;}
}

self.onmessage = async (ev) => {
  const { id, parts, strip, m10cpu, m11stream, m11ack, m11cancel } = ev.data;
  if(m11ack!==undefined||m11cancel){
    if(m11cancel&&activeStreams.has(id))cancelled.add(id);
    const a=acks.get(id);if(a&&(m11cancel||a.seq===m11ack)){
      acks.delete(id);clearTimeout(a.timer);m11cancel?a.reject(Error('M11 cancelled')):a.resolve();
    }return;
  }
  if(ev.data.m12build){
    try{self.postMessage({id,m12built:await m12Build(ev.data.buf,ev.data.blocks)});}
    catch(e){self.postMessage({id,err:String(e.message||e)});}return;
  }
  if(m11stream)activeStreams.add(id);
  const live = new Set();
  const close = b => {b.close?.();live.delete(b);};
  try {
    if(ev.data.m12cache){await m12Read(id);return;}
    if(m10cpu){
      // Only for the original two opaque 2048-square base source images.
      // No new file or data transfer; retain original WebP payload and RGB rule.
      if(typeof OffscreenCanvas!=='function'||parts.length!==2)throw Error('M10 CPU unavailable');
      const images=[];
      for(const src of parts){
        const im=await createImageBitmap(new Blob([src.buf],{type:src.type||'image/webp'}),OPT);
        live.add(im);images.push(im);if(m11stream&&cancelled.has(id))throw Error('M11 cancelled');
        if(im.width!==2048||im.height!==2048)throw Error('M10 base dimensions');
      }
      const h=512,cv=new OffscreenCanvas(2048,h),ctx=cv.getContext('2d',{alpha:false,willReadFrequently:true,colorSpace:'srgb'});
      if(!ctx)throw Error('M10 canvas unavailable');
      const out=[], tr=[];
      let seq=0;
      for(let y=0;y<2048;y+=h){
        if(m11stream&&cancelled.has(id))throw Error('M11 cancelled');
        ctx.drawImage(images[0],0,y,2048,h,0,0,2048,h);
        const rb=ctx.getImageData(0,0,2048,h).data;
        ctx.drawImage(images[1],0,y,2048,h,0,0,2048,h);
        const gray=ctx.getImageData(0,0,2048,h).data;
        if(m11stream){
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
        }
      }
      for(const im of images)close(im);
      self.postMessage(m11stream?{id,m11done:seq}:{id,out:[out,[]]},tr);return;
    }
    const out = [], tr = [];
    for (const p of parts) {
      // Immutable compressed WebP can be structured-cloned as a Blob reference.
      // ArrayBuffer route for all other assets and old callers is unchanged.
      const source=p.blob instanceof Blob?p.blob:new Blob([p.buf], { type: p.type || 'image/webp' });
      const im = await createImageBitmap(source, OPT);live.add(im);
      const w = p.w || im.width, h = p.h || im.height, ps = [];
      if (h <= strip) ps.push(im);
      else {
        const q = []; for (let y = 0; y < h; y += strip) q.push(createImageBitmap(im, 0, y, w, Math.min(strip, h - y), OPT).then(b=>{live.add(b);return b;}));
        const all=await Promise.allSettled(q); if(all.some(x=>x.status==='rejected'))throw Error('strip decode');
        ps.push(...all.map(x=>x.value));close(im);
      }
      out.push(ps); for (const b of ps) tr.push(b);
    }
    self.postMessage({ id, out }, tr);live.clear();
  } catch (e) { for(const b of live)close(b);self.postMessage({ id, err: String((e && e.message) || e) }); } finally {if(m11stream){activeStreams.delete(id);cancelled.delete(id);}}
};
