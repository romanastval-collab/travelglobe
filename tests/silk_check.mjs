// v234: маршруты «Шёлк» (прототип Codex World-Colors, MODEL.routes silk + drawing.silk). Без браузера, <1 с. v355: и 4 стиля дуг (Шёлк, Нить, Сияние, Пунктир).
// v356: «Шёлк» на шаре «Паспорт» и в плитке — снова паспортная дуга v236 («Шёлк как на слайде» отменён).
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
// v235: rt — из палитры Codex (12 цветов, уровень «Обычный» по умолчанию; W-195 — 16)
const RT = Object.fromEntries(Object.entries(th.PALETTE).map(([k, p]) => [k, p[2][1][2]]));
if (th.SWATCH_ORDER.length !== 16) fail('цветов не 16');   // W-195: 16 цветов, 2 ряда по 8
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
if (!/stylePts\(ctx, fr, color, alpha, d, S\.style\)/.test(body('silkPts'))) fail('silkPts не передаёт Нить/Сияние/Пунктир в stylePts');
for (const f of ['silkPts', 'stylePts', 'silkGrad', 'strokeArc', 'strokeRoute', 'drawWishArcs', 'drawPathRoutes']) {
  const b = body(f); if (!b) { fail('нет функции', f); continue; }
  if (/shadowBlur/.test(b)) fail(`${f}: shadowBlur в кадре`);
}
if (!/silkPts\(ctx, fr, color, alpha, w\)/.test(body('strokeArc'))) fail('strokeArc рисует не через silkPts');
if (!/r\.gk !== gk/.test(body('drawPathRoutes'))) fail('drawPathRoutes: градиент дуги не кэшируется (r.gk)');
if (!/TH\.silk\.style/.test((body('drawPathRoutes').match(/const gk = [^;]*;/) || [''])[0])) fail('drawPathRoutes: ключ кэша градиента без стиля');
// v356 (Роман 20.12: «Я хочу как раньше плиз»): «Шёлк» на шаре «Паспорт» — паспортная дуга v236 (pE/pI), как до v355:
// в strokeArc ветка passMode() для «Шёлка» со стопами 0 / 0,15 / 0,6 / 1 (прозрачный Фиолет → белый 0,7), 1 px и ореол 3 px 22 %;
// превью плитки — та же дуга, routeIcon ставит схему «Паспорта» (applyPass) до passMode(); затухания T.silk.fade («как на слайде») нет
const SA = body('strokeArc');
if (!/if \(!dash && passMode\(\) && TH\.silk\.style === 'silk'\)/.test(SA)) fail('strokeArc: нет паспортной дуги «Шёлка» (passMode)');
if (!/addColorStop\(0, 'rgba\(155,107,255,0\)'\); lg\.addColorStop\(0\.15, 'rgba\(155,107,255,0\.25\)'\); lg\.addColorStop\(0\.6, 'rgba\(205,185,255,0\.45\)'\); lg\.addColorStop\(1, 'rgba\(255,255,255,0\.7\)'\)/.test(SA)) fail('strokeArc: стопы паспортной дуги не как в v236');
if (!/ctx\.globalAlpha = alpha \* 0\.22; ctx\.lineWidth = 3;[^\n]*\n\s*ctx\.globalAlpha = alpha; ctx\.lineWidth = 1;/.test(SA)) fail('strokeArc: паспортная дуга не 1 px с ореолом 3 px 22 %');
const RI = body('routeIcon'), iA = RI.indexOf('  applyPass();'), iP = RI.indexOf('silk: passMode() ?');
if (iA < 0 || iP < 0 || iA > iP) fail('routeIcon: превью «Шёлк» без applyPass() перед passMode()');
if ('fade' in S || /silkI0|silkSeam|S\.fade/.test(app)) fail('остатки «Шёлка как на слайде» (fade / silkI0 / silkSeam)');
console.log(bad ? `FAIL silk ${bad}` : 'ok silk');
process.exit(bad ? 1 : 0);
