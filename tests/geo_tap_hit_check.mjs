// W-114: дополнительная диагностика БЕЗ браузера, не заменяет UI-тест.
// npm install --no-save @napi-rs/canvas (или NODE_PATH к установленному пакету).
// node tests/geo_tap_hit_check.mjs [путь отчёта.json]
// Общий план из Python; настоящие Globe.project/hitTest, Detail и drawTiny,
// реальные контуры/клетки/Canvas Path2D. Нет DOM, событий касания, WebGL и шторки.
// Геометрия фиксированного кадра 390×844, baseR=390×0.44 (не измерена в UI).
import fs from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const { createCanvas, Path2D } = require('@napi-rs/canvas');
const rd = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const planResult = spawnSync(process.env.PYTHON || 'python3',
  [path.join(ROOT, 'tests/ui_geo_tap.py'), '--suite', 'matrix', '--plan'],
  { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
if (planResult.status !== 0) throw new Error(planResult.stderr || 'Невозможно создать план W-114');
const plan = JSON.parse(planResult.stdout);
const catalog = rd('data/catalog.json').catalog, caps = rd('data/capitals.json');
const byId = new Map(catalog.map(r => [r[1], r[0]]));

// Минимальное окружение для импорта ES-модулей и реального Canvas 2D.
const el = { dataset: {}, style: {setProperty() {}}, setAttribute() {},
  classList: {toggle() {}, add() {}, remove() {}} };
globalThis.localStorage = {getItem: () => null, setItem() {}, removeItem() {}};
globalThis.matchMedia = () => ({matches: false, addEventListener() {}, addListener() {}});
globalThis.window = globalThis;
globalThis.devicePixelRatio = 1;
globalThis.Path2D = Path2D;
globalThis.document = {documentElement: el, head: el, body: el, querySelector: () => null,
  getElementById: () => null, createElement(tag) {
    if (tag !== 'canvas') throw new Error('Неожиданный DOM: ' + tag);
    return createCanvas(390, 844);
  }};
const fetchErrors = [];
globalThis.fetch = async rel => {
  try {
    const file = path.resolve(ROOT, String(rel));
    if (!file.startsWith(path.join(ROOT, 'data') + path.sep)) throw new Error('Не локальный геофайл');
    const data = await fs.readFile(file, 'utf8');
    return {ok: true, json: async () => JSON.parse(data)};
  } catch (e) { fetchErrors.push(String(e)); throw e; }
};
const { Globe, prepareRings } = await import('../js/globe.js');
const { Detail } = await import('../js/geo10.js');
const { T } = await import('../js/theme.js');
const { applyPass } = await import('../js/pass.js');
applyPass();
const width = 390, height = 844, baseR = width * 0.44;
const cv = createCanvas(width, height), g = new Globe(cv);
Object.assign(g, {w: width, h: height, cx: width / 2, cy: height / 2, baseR});
g.hi = prepareRings(rd('data/borders-hi.json'));
g.lo = prepareRings(rd('data/borders-lo.json'));
g.capPts = new Map(catalog.filter(r => Array.isArray(caps[r[0]]))
  .map(r => [r[1], [caps[r[0]][1], caps[r[0]][0]]]));
const d = g.detail = new Detail('data/geo/');
await d.ready;
if (!d.idx || !d.extra || !d.tiny) throw new Error('Не загружен геоиндекс');
const sleep = n => new Promise(r => setTimeout(r, n));
async function frame() {
  if (g.k < 3.5) return null;
  let lod = g.k >= 30 ? 3 : g.k >= 9 ? 2 : 1;
  while (lod > 1 && !d.visible(g, lod).length) lod--;
  const ids = d.visible(g, lod), deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    ids.forEach(id => d.load(id));
    const f = d.frameCells(g);
    if (f && f.lod === lod && ids.every(id => d.cells.has(id) && f.ids.includes(id))) return f;
    await sleep(10);
  }
  throw new Error('Клетки не готовы: ' + ids.join(', '));
}
const results = [];
const start = Date.now();
for (const c of plan.cases) {
  Object.assign(g, {lon0: c.lon, lat0: c.lat, k: c.k, curv: 1, mapMode: false});
  try {
    const f = await frame();
    // Отрисовать реальные островные маркеры/оболочки; не подменять hitTest.
    g.ctx.clearRect(0, 0, width, height);
    g.frame();
    d.drawTiny(g.ctx, g, T.globe, null, f);
    const q = g.project(c.lon, c.lat);
    if (!q.visible || !Number.isFinite(q.x + q.y) ||
        q.x < 0 || q.x >= width || q.y < 0 || q.y >= height) throw new Error('Точка вне кадра');
    const id = g.hitTest(q.x, q.y), actual = id === null ? null : byId.get(id);
    // В WebGL-ветке drawUnder не вызывается: отдельно проверяем отсутствие
    // построенных Canvas-оболочек, чтобы результат не зависел от них.
    const drawn = d._tinyAt;
    let bareId;
    try { d._tinyAt = []; bareId = g.hitTest(q.x, q.y); }
    finally { d._tinyAt = drawn; }
    const bare = bareId === null ? null : byId.get(bareId);
    const bareStatus = bare === c.expected && (c.expected !== null || bareId === null) ? 'pass' : 'fail';
    const status = actual === c.expected && (c.expected !== null || id === null) ? 'pass' : 'fail';
    results.push({...c, status, actual: actual ?? null, actual_id: id ?? null, lod: f?.lod ?? 0,
      without_hull: {status: bareStatus, actual: bare ?? null, actual_id: bareId ?? null}});
    if (bareStatus !== 'pass') console.log('FAIL without hull', c.target, 'k', c.k, 'expected', c.expected, 'actual', bare);
    if (status !== 'pass') console.log('FAIL', c.target, 'k', c.k, 'expected', c.expected, 'actual', actual);
  } catch (e) {
    results.push({...c, status: 'error', actual: null, error: String(e)});
    console.log('ERROR', c.target, 'k', c.k, String(e));
  }
  if (results.length % 50 === 0) console.log('Progress', results.length, '/', plan.cases.length);
}
const unique = rs => new Set(rs.map(r => r.target).filter(Boolean)).size;
const count = (rs, status) => rs.filter(r => r.status === status).length;
const own = rs => rs.filter(r => r.status === 'pass' && r.target && r.target === r.actual);
const primary = results.filter(r => r.primary);
const breakdown = scales => Object.fromEntries(scales.map(k => {
  const rs = results.filter(r => r.k === k && r.target &&
    (r.source === 'capital' || ['AQ', 'UM'].includes(r.target)));
  return [k, {territories: unique(rs), own: unique(own(rs)), pass: count(rs, 'pass'),
    fail: count(rs, 'fail'), error: count(rs, 'error')}];
}));
const summary = {planned: plan.cases.length, attempted: results.length,
  territories_attempted: unique(results), territories_own_pass: unique(own(results)),
  primary_planned: primary.length, primary_pass: count(primary, 'pass'),
  pass: count(results, 'pass'), fail: count(results, 'fail'), error: count(results, 'error'),
  per_scale: breakdown([1.5, 6, 60]),
  without_hull: {pass: results.filter(r => r.without_hull?.status === 'pass').length,
    fail: results.filter(r => r.without_hull?.status === 'fail').length,
    error: results.filter(r => !r.without_hull).length},
  seconds: (Date.now() - start) / 1000};
const report = {version: plan.version, mode: 'Node Canvas 2D / real Globe.hitTest (not UI)',
  geometry: {width, height, baseR, cx: g.cx, cy: g.cy}, summary, fetch_errors: fetchErrors, results};
if (process.argv[2]) await fs.writeFile(process.argv[2], JSON.stringify(report, null, 2));
console.log(JSON.stringify(summary, null, 2));
if (fetchErrors.length || summary.fail || summary.error || summary.without_hull.fail || summary.without_hull.error || primary.length !== catalog.length) process.exitCode = 1;
