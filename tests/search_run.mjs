// Прогон tests/search-cases.json через js/geo.js на записанных ответах (tests/fixtures/*.json). Сети не нужно.
// Запуск: node tests/search_run.mjs (его вызывает tests/search_check.py)
import { readFileSync } from 'node:fs';
const dir = new URL('.', import.meta.url);
const load = (f) => JSON.parse(readFileSync(new URL(f, dir), 'utf8'));
const fx = { photon: load('fixtures/photon.json'), nominatim: load('fixtures/nominatim.json'), wikipedia: load('fixtures/wikipedia.json') };
const { cases } = load('search-cases.json');
const catalog = load('../data/catalog.json').catalog;
const names = Object.fromEntries(catalog.map(c => [c[0], c[2]]));
// v70: страна по точке — как в приложении (geo.locate в app.js): сначала по контуру (data/borders-lo.json), потом по коду из статьи
const borders = load('../data/borders-lo.json'), isoById = Object.fromEntries(catalog.map(c => [c[1], c[0]]));
const inRing = (r, x, y) => { let k = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) k = !k; return k; };
const countryAt = (lat, lon) => { for (const [id, rings] of Object.entries(borders)) if (isoById[id] && rings.some(r => inRing(r, lon, lat))) return isoById[id]; return null; };

// очередь Nominatim ждёт 1,1 с между запросами — в тесте ждать незачем
const st = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...a) => st(fn, ms <= 1100 ? 0 : ms, ...a);
let online = true;
Object.defineProperty(globalThis, 'navigator', { value: { get onLine() { return online; } }, configurable: true });

let mode = {}, calls = [];
const json = (body) => ({ ok: true, status: 200, json: async () => body });
globalThis.fetch = async (url, { signal } = {}) => {
  const u = new URL(String(url));
  calls.push(u.host);
  if (u.host === 'ru.wikipedia.org') {
    if (u.searchParams.get('origin') !== '*') throw new Error('нет origin=*');
    if (mode.wiki === 'error') return { ok: false, status: 503, json: async () => ({}) };
    if (mode.wiki === 'timeout') return new Promise((_, rej) => signal.addEventListener('abort', () => { const e = new Error('Aborted'); e.name = 'AbortError'; rej(e); }));
    return json(fx.wikipedia[u.searchParams.get('gsrsearch')] || { batchcomplete: true });
  }
  if (u.host === 'photon.komoot.io') { if (mode.photon === 'error') throw new TypeError('Failed to fetch'); return json(fx.photon[u.searchParams.get('q')] || { type: 'FeatureCollection', features: [] }); }
  if (u.host === 'nominatim.openstreetmap.org') return json(u.pathname.endsWith('/search') ? fx.nominatim[u.searchParams.get('q')] || [] : []);
  throw new TypeError('Failed to fetch');
};

const { geo, placeWord } = await import('../js/geo.js');
geo.locate = (lat, lon, iso2) => { const cc = countryAt(lat, lon) || (iso2 && names[iso2] ? iso2 : null); return cc ? { iso2: cc, country: names[cc] } : null; };

let fail = 0;
for (const c of cases) {
  mode = c; online = !c.offline; calls = [];
  const method = c.method || 'search';
  const tag = `${method} «${c.q}»${c.wiki ? ' [wiki ' + c.wiki + ']' : ''}${c.offline ? ' [offline]' : ''}`;
  const t0 = Date.now();
  let res, err;
  try { res = await geo[method](c.q, c.opts || {}); } catch (e) { err = e; }
  const bad = [];
  if (c.error) { if (!err || err.code !== c.error) bad.push(`ждали ошибку ${c.error}, получили ${err ? err.code || err : 'результаты'}`); }
  else if (err) bad.push('ошибка ' + (err.code || err));
  else {
    const row = (r) => r && `${r.name} · ${r.kind === 'place' ? placeWord(r.cat, r.word) : r.kind} · ${r.sub}`;
    const f = res[0], e = c.first;
    if (e) {
      if (!f) bad.push('пусто');
      else {
        if (e.name && f.name !== e.name) bad.push(`первый «${f.name}», ждали «${e.name}»`);
        if (e.kind && f.kind !== e.kind) bad.push(`kind ${f.kind}, ждали ${e.kind}`);
        if (e.word && placeWord(f.cat, f.word) !== e.word) bad.push(`подпись «${placeWord(f.cat, f.word)}», ждали «${e.word}»`);
        if (e.sub && !(f.sub || '').includes(e.sub)) bad.push(`sub «${f.sub}» без «${e.sub}»`);
        if (e.iso2 && f.iso2 !== e.iso2) bad.push(`iso2 ${f.iso2}, ждали ${e.iso2}`);
      }
    }
    if (c.top3 && !res.slice(0, 3).some(r => r.name.startsWith(c.top3))) bad.push(`«${c.top3}» нет в топ-3: ${res.slice(0, 3).map(r => r.name).join(' | ')}`);
    if (c.absent && res.some(r => r.name === c.absent)) bad.push(`лишний «${c.absent}»`);
    if (c.absentKind) { const [k, cc] = c.absentKind.split(':'); if (res.some(r => r.kind === k && r.iso2 === cc)) bad.push(`лишний ${k} из ${cc}`); }
    // v70: выбор строки — geo.resolve не должен увести в другую точку или страну (у Википедии своего resolve нет)
    if (c.resolve && f) { const r = await geo.resolve(f, {}); if (r.kind !== f.kind || r.lat !== f.lat || r.lon !== f.lon || r.iso2 !== f.iso2 || r.name !== f.name) bad.push(`resolve изменил строку: ${row(r)} [${r.iso2}] ${r.lat},${r.lon}`); }
    if (!c.offline && !calls.includes('ru.wikipedia.org') && c.q.length >= 3) bad.push('Википедию не спросили');
    if (bad.length) bad.push('выдача: ' + res.slice(0, 4).map(row).join(' | '));
  }
  if (Date.now() - t0 > 6000) bad.push(`долго: ${Date.now() - t0} мс`);
  if (bad.length) { fail++; console.log('FAIL', tag, '—', bad.join('; ')); } else console.log('ok  ', tag, res ? '→ ' + (res[0] ? res[0].name + ' · ' + (res[0].sub || '') : '—') : '→ ' + err.code);
}
console.log(fail ? `Не прошло: ${fail} из ${cases.length}` : `Все ${cases.length} случаев прошли`);
process.exit(fail ? 1 : 0);
