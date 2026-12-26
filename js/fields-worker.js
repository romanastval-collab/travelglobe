// v240: раскодирование WebP полей — в фоновом потоке. В Safari createImageBitmap(blob) раскодирует картинку синхронно
// в том потоке, где вызван: два WebP 2048² на блок — это 150–250 мс в главном потоке, то есть рывок при каждом щипке.
// Здесь то же самое делается в Worker, а в главный поток уходят уже готовые полосы (ImageBitmap, передаются без копии).
// Сообщение: { id, strip, parts: [{ buf: ArrayBuffer, type?, w, h }] } → { id, out: [[полосы…]…] } или { id, err }.
const OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
self.onmessage = async (ev) => {
  const { id, parts, strip } = ev.data;
  const live = new Set();
  const close = b => {b.close?.();live.delete(b);};
  try {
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
  } catch (e) { for(const b of live)close(b);self.postMessage({ id, err: String((e && e.message) || e) }); }
};
