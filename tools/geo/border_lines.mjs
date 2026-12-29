// Линии сухопутных границ мира из клеток data/geo 1:10m (уровень 1) → data/geo/lines.json.
// Те же рёбра, что приложение само собирает на k ≥ 6 (Detail.borderLinesGen), поэтому линия на любом увеличении совпадает
// с заливкой и обводкой страны. Запуск: node tools/geo/border_lines.mjs (из корня). Менялись клетки — запустить заново.
// Формат: q — делитель; l — [страна, страна, [дельты lon, lat…]]; c — страна → клетки уровня 1, где лежат её контуры.
import fs from 'node:fs';
const el = () => new Proxy(function () {}, { get: (t, k) => k === Symbol.toPrimitive ? () => 0 : el(), apply: () => el(), construct: () => el(), set: () => true });
for (const k of ['document', 'localStorage', 'innerWidth', 'matchMedia', 'addEventListener']) globalThis[k] ??= el();
globalThis.window ??= globalThis; globalThis.location ??= { search: '', href: 'http://x/' };
const { Detail, dec, prep } = await import('../../js/geo10.js');
const { DISPUTED_AS } = await import('../../js/fields.js');
const idx = JSON.parse(fs.readFileSync('data/geo/index.json')), L = idx.lod[1], q = L.q, cells = [], c = {};
for (const key of Object.keys(L.cells).sort()) {
  const j = JSON.parse(fs.readFileSync(`data/geo/c1_${key}.json`)), m = new Map();
  for (const [id0, a] of j.c || []) {
    const id = id0 in DISPUTED_AS ? DISPUTED_AS[id0] : id0; if (!id) continue;
    if (!m.has(id)) m.set(id, []); m.get(id).push(prep(dec(a, q)));
    (c[id] ||= []).includes(key) || c[id].push(key);
  }
  cells.push({ c: m });
}
const it = Detail.prototype.borderLinesGen.call(null, cells, null, null, true, (a, b) => [a, b].sort().join('|'), 0.05);
let r; do r = it.next(); while (!r.done);
const l = r.value.map(x => { const [a, b] = x.kind.split('|'), o = []; let px = 0, py = 0;
  for (let i = 0; i < x.flat.length; i += 2) { const X = Math.round(x.flat[i] * q), Y = Math.round(x.flat[i + 1] * q); o.push(X - px, Y - py); px = X; py = Y; }
  return [a, b, o]; });
fs.writeFileSync('data/geo/lines.json', JSON.stringify({ q, l, c }));
console.log('линий', l.length, 'точек', l.reduce((s, x) => s + x[2].length / 2, 0), 'байт', fs.statSync('data/geo/lines.json').size);
