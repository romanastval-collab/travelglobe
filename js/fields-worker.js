// v240: раскодирование WebP полей — в фоновом потоке. В Safari createImageBitmap(blob) раскодирует картинку синхронно
// в том потоке, где вызван: два WebP 2048² на блок — это 150–250 мс в главном потоке, то есть рывок при каждом щипке.
// Здесь то же самое делается в Worker, а в главный поток уходят уже готовые полосы (ImageBitmap, передаются без копии).
// Сообщение: { id, strip, parts: [{ buf: ArrayBuffer, type?, w, h }] } → { id, out: [[полосы…]…] } или { id, err }.
const OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
// One outstanding transferable per half. ACK is sent only after GPU upload.
const acks=new Map(),activeStreams=new Set(),cancelled=new Set();
self.onmessage = async (ev) => {
  const { id, parts, strip, m10cpu, m11stream, m11ack, m11cancel } = ev.data;
  if(m11ack!==undefined||m11cancel){
    if(m11cancel&&activeStreams.has(id))cancelled.add(id);
    const a=acks.get(id);if(a&&(m11cancel||a.seq===m11ack)){
      acks.delete(id);clearTimeout(a.timer);m11cancel?a.reject(Error('M11 cancelled')):a.resolve();
    }return;
  }
  if(m11stream)activeStreams.add(id);
  const live = new Set();
  const close = b => {b.close?.();live.delete(b);};
  try {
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
      const im = await createImageBitmap(new Blob([p.buf], { type: p.type || 'image/webp' }), OPT);live.add(im);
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
