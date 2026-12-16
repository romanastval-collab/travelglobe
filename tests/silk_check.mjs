// v234: маршруты «Шёлк» (прототип Codex World-Colors, MODEL.routes silk + drawing.silk). Без браузера, <1 с.
// Сверяет токены T.silk (ширины 1,95 / 3,75 / 0,96, подложка #050813 63 %, середина 88 %, стоп 54 %), цвет rt у всех 8 цветов
// (= palette[«Обычный»].route прототипа), что paint() перекрашивает «Шёлк» по цвету «Маршрутов» в обеих темах,
// и что в js/app.js штрих дуг идёт через silkPts/silkGrad без shadowBlur. Запуск: node tests/silk_check.mjs [корень]
import path from 'node:path'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const root = path.resolve(process.argv[2] || '.'); let bad = 0;
const fail = (...a) => { bad++; console.log('FAIL', ...a); };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
globalThis.matchMedia = () => ({ matches: false, addEventListener() { }, addListener() { } });
const el = { dataset: {}, style: { setProperty() { } }, setAttribute() { }, getAttribute() { return null; }, classList: { toggle() { }, add() { }, remove() { } } };
globalThis.document = { querySelector: () => null, documentElement: el, head: el, body: el, getElementById: () => null };
globalThis.window = globalThis;
const th = await import(pathToFileURL(path.join(root, 'js/theme.js')).href);
const S = th.T.silk;
const want = { w: 1.95, under: 3.75, core: 0.96, underC: 'rgba(5,8,19,0.63)', coreA: 0.88, mid: 0.54 };
for (const [k, v] of Object.entries(want)) if (S?.[k] !== v) fail(`T.silk.${k} = ${S?.[k]}, нужно ${v}`);
// v235: rt — из палитры Codex (12 цветов, уровень «Обычный» по умолчанию)
const RT = Object.fromEntries(Object.entries(th.PALETTE).map(([k, p]) => [k, p[2][1][2]]));
if (th.SWATCH_ORDER.length !== 12) fail('цветов не 12');
for (const k of th.SWATCH_ORDER) if (th.SWATCH[k].rt !== RT[k]) fail(`SWATCH.${k}.rt = ${th.SWATCH[k].rt}, нужно ${RT[k]}`);
for (const light of [false, true]) for (const k of th.SWATCH_ORDER) {
  try { th.setTheme?.(light ? 'light' : 'dark'); } catch { }
  th.setLook({ route: k }, { save: false });
  if (S.from !== th.SWATCH[k].base || S.route !== th.SWATCH[k].rt) fail(`${light ? 'светлая' : 'тёмная'} тема, маршруты ${k}: silk ${S.from} / ${S.route}`);
}
const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const body = (name) => { const i = app.indexOf(`function ${name}(`); return i < 0 ? '' : app.slice(i, app.indexOf('\n}\n', i)); };
for (const f of ['silkPts', 'silkGrad', 'strokeArc', 'strokeRoute', 'drawWishArcs', 'drawPathRoutes']) {
  const b = body(f); if (!b) { fail('нет функции', f); continue; }
  if (/shadowBlur/.test(b)) fail(`${f}: shadowBlur в кадре`);
}
if (!/silkPts\(ctx, fr, color, alpha, w\)/.test(body('strokeArc'))) fail('strokeArc рисует не через silkPts');
if (!/r\.gk !== gk/.test(body('drawPathRoutes'))) fail('drawPathRoutes: градиент дуги не кэшируется (r.gk)');
console.log(bad ? `FAIL silk ${bad}` : 'ok silk');
process.exit(bad ? 1 : 0);
