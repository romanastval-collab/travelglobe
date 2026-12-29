// v240: раскодирование WebP полей — в фоновом потоке. В Safari createImageBitmap(blob) раскодирует картинку синхронно
// в том потоке, где вызван: два WebP 2048² на блок — это 150–250 мс в главном потоке, то есть рывок при каждом щипке.
// Здесь то же самое делается в Worker, а в главный поток уходят уже готовые полосы (ImageBitmap, передаются без копии).
// Сообщение: { id, strip, parts: [{ buf: ArrayBuffer, type?, w, h }] } → { id, out: [[полосы…]…] } или { id, err }.
// M17: t — отметки времени (начало, затем после раскодирования и после нарезки каждой картинки), для замеров
const OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
self.onmessage = async (ev) => {
  const { id, parts, strip } = ev.data, out = [], tr = [], now = () => performance.timeOrigin + performance.now(), t = [now()];
  try {
    for (const p of parts) {
      const im = await createImageBitmap(new Blob([p.buf], { type: p.type || 'image/webp' }), OPT);
      t.push(now());
      const w = p.w || im.width, h = p.h || im.height, ps = [];
      if (h <= strip) ps.push(im);
      else {
        const q = []; for (let y = 0; y < h; y += strip) q.push(createImageBitmap(im, 0, y, w, Math.min(strip, h - y), OPT));
        try { ps.push(...await Promise.all(q)); } catch (e) { for (const b of q) b.then(b => b.close(), () => { }); throw e; } finally { if (im.close) im.close(); }   // M17
      }
      t.push(now()); out.push(ps); for (const b of ps) tr.push(b);
    }
    self.postMessage({ id, out, t }, tr);
  } catch (e) { for (const b of tr) b.close(); self.postMessage({ id, err: String((e && e.message) || e) }); }
};
