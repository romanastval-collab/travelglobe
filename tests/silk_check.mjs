// v234: маршруты «Шёлк» (прототип Codex World-Colors, MODEL.routes silk + drawing.silk). Без браузера, <1 с. v355: и 4 стиля дуг (Шёлк, Нить, Сияние, Пунктир).
// v355 (Роман 20.12: «Шелк как на слайде»): «Шёлк» на шаре «Паспорт» и в плитке — T.silk с затуханием у дома, без паспортной дуги.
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
const want = { w: 1.95, under: 3.75, core: 0.96, underC: 'rgba(5,8,19,0.63)', coreA: 0.88, mid: 0.54, fade: 0.15 };   // v355: fade — затухание у дома (доля хорды)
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
// v355: типы маршрутов — 4 стиля, по умолчанию «Шёлк», выбор доходит до T.silk.style; неизвестный стиль → «Шёлк»
if (JSON.stringify(th.ROUTE_STYLES?.map(s => s[0])) !== '["silk","thread","glow","dash"]') fail('ROUTE_STYLES не Шёлк/Нить/Сияние/Пунктир');
th.setLook({ routeStyle: 'silk', route: 'violet' }, { save: false });
if (th.look.routeStyle !== 'silk' || S.style !== 'silk') fail('по умолчанию не «Шёлк»');
for (const k of ['thread', 'glow', 'dash']) { th.setLook({ routeStyle: k }, { save: false }); if (S.style !== k || !th.T.routeStyle?.[k]) fail(`стиль ${k} не доходит до T.silk.style / T.routeStyle`); }
th.setLook({ routeStyle: 'neon' }, { save: false }); if (th.look.routeStyle !== 'silk') fail('неизвестный стиль не стал «Шёлком»');
th.resetLook(); if (th.look.routeStyle !== 'silk') fail('«Сбросить» не возвращает «Шёлк»');
const app = fs.readFileSync(path.join(root, 'js/app.js'), 'utf8');
const body = (name) => { const i = app.indexOf(`function ${name}(`); return i < 0 ? '' : app.slice(i, app.indexOf('\n}\n', i)); };
if (!/stylePts\(ctx, fr, color, alpha, w - S\.w, S\.style\)/.test(body('silkPts'))) fail('silkPts не передаёт Нить/Сияние/Пунктир в stylePts');
for (const f of ['silkPts', 'stylePts', 'silkGrad', 'strokeArc', 'strokeRoute', 'drawWishArcs', 'drawPathRoutes']) {
  const b = body(f); if (!b) { fail('нет функции', f); continue; }
  if (/shadowBlur/.test(b)) fail(`${f}: shadowBlur в кадре`);
}
if (!/silkPts\(ctx, fr, color, alpha, w, ends\)/.test(body('strokeArc'))) fail('strokeArc рисует не через silkPts');
// v355 (Роман 20.12: «Шелк как на слайде»): на шаре «Паспорт» «Шёлк» — тот же T.silk, что на слайде и в плитке: в strokeArc и в превью
// плитки нет ветки passMode (паспортной дуги 1 px с v236), градиент «Шёлка» гаснет у дома (стоп T.silk.fade), подложка и белая
// середина начинаются с точки i0 (silkI0) — у дома не сходятся белые нити (pI «без паука»)
if (/passMode\(\)/.test(body('strokeArc'))) fail('strokeArc: осталась отдельная дуга «Паспорта» (passMode)');
if (/passMode\(\)|applyPass\(\)/.test(body('routeIcon'))) fail('routeIcon: превью «Шёлк» зависит от «Паспорта»');
if (!/addColorStop\(S\.fade, from\)/.test(body('silkGrad'))) fail('silkGrad: нет затухания у дома (стоп T.silk.fade)');
const L = body('silkLayers');
if ((L.match(/strokePts\(ctx, fr, i0\)/g) || []).length !== 2 || !/strokeStyle = color; strokePts\(ctx, fr\);/.test(L)) fail('silkLayers: подложка и середина не с i0 или линия не целиком');
if (!/silkLayers\(ctx, fr, color, alpha, w, typeof color === 'string' \? 0 : silkI0\(fr, ends\)\)/.test(body('silkPts'))) fail('silkPts: «Шёлк» не через silkLayers/silkI0');
if (!/strokeRoute\([^)]*ends: r\.ends/.test(body('drawPathRoutes')) || !/ends \}\);/.test(body('strokeRoute'))) fail('концы дуги (ends) не доходят до strokeArc');
if (!/TH\.silk\.style/.test((body('drawPathRoutes').match(/const gk = [^;]*;/) || [''])[0])) fail('drawPathRoutes: ключ кэша градиента без стиля (у «Шёлка» и «Сияния» разные градиенты)');
if (!/r\.gk !== gk/.test(body('drawPathRoutes'))) fail('drawPathRoutes: градиент дуги не кэшируется (r.gk)');
console.log(bad ? `FAIL silk ${bad}` : 'ok silk');
process.exit(bad ? 1 : 0);
