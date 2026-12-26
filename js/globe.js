// Ночной глобус: ортографическая проекция на canvas с отсечением по горизонту.
import { T as THEME, BRAND, rgba } from './theme.js';
import { mix, fillAmount, PASS } from './pass.js';
import { relief, OLD as OLDR } from './relief.js';
import { fields, DISPUTED_AS } from './fields.js';   // pJ: шар одним проходом по «полям»   // pD: отмывка рельефа шара «Паспорт»
import { textW, haloText } from './geo10.js';   // v238: кэш ширин подписей
const M6_VISUAL_DEFAULT=typeof location!=='undefined'?new URLSearchParams(location.search).get('m6visual'):null;
const M10_VISUAL_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m10visual')==='1';
const m6Visual=()=> (typeof window==='undefined'?null:window.__m6Visual) ?? (M10_VISUAL_DEFAULT?'D':M6_VISUAL_DEFAULT);
let m10HaloStops=null;
const M8_PERF_DEFAULT=typeof location!=='undefined'&&new URLSearchParams(location.search).get('m8perf')==='1';
const m8Perf=()=>typeof window==='undefined'?M8_PERF_DEFAULT:(window.__m8Perf??M8_PERF_DEFAULT);
const D2R = Math.PI / 180;
// W-114: анклавы внутри одной страны (Ватикан и Сан-Марино в Италии) — тап открывает их с k 60 (Ватикан 3,6 км от центра Рима —
// 5 pt; зона отметки 4,4 pt ≈ 3 км) или когда они нарисованы своей фигурой; мельче — страну вокруг (Globe.hitTest)
const ENCLAVE = new Set(['336', '674']), ENCLAVE_K = 60;
// v334: цвет ореола шара по виду глобуса (pass.js PASS.skin); «World» — #7A6BFF (v308)
const HALO = { b: '#308EDF', g: '#8C93A2' };
// v28x (Роман 18.12: «Слои — Глобус или Карта»; «нарисовать плоскую карту, все особенности взять у нашего глобуса — ни в коем случае
// не выпрямлять наш глобус — просто нарисовать… карта должна быть всегда в рамках экрана»): плоская карта мира — отдельный вид
// (globe.mapMode), а не разворот шара. Проекция — цилиндрическая Паттерсона (Т. Паттерсон, 2014; семейство Natural Earth):
// x = λ − λ₀, y = 1,0148φ + 0,23185φ⁵ − 0,14499φ⁷ + 0,02406φ⁹ (обратная — Ньютон по y, 3–6 шагов). Прямые края — карту можно
// держать в рамках экрана без пустых углов (у Natural Earth / Робинсона / Equal Earth края выгнуты). Центр по долготе 11° в. д. —
// шов по 169° з. д. (Берингов пролив): Россия с Чукоткой, Аляска и обе Америки целые. Широты 84° с. … 60° ю. (без Антарктиды)
export const MAP = { L0: 11, N: 84, S: -60 };
const PK1 = 1.0148, PK2 = 0.23185, PK3 = -0.14499, PK4 = 0.02406;
export function mapY(phi) { const p2 = phi * phi; return phi * (PK1 + p2 * p2 * (PK2 + p2 * (PK3 + PK4 * p2))); }
export function mapLat(y) {   // обратная: y → φ (рад)
  let p = Math.max(-1.790857, Math.min(1.790857, y));
  for (let i = 0; i < 8; i++) { const p2 = p * p, d = (p * (PK1 + p2 * p2 * (PK2 + p2 * (PK3 + PK4 * p2))) - y) / (PK1 + p2 * p2 * (5 * PK2 + p2 * (7 * PK3 + 9 * PK4 * p2))); p -= d; if (Math.abs(d) < 1e-9) break; }
  return p;
}
const MAP_YN = mapY(MAP.N * D2R), MAP_YS = mapY(MAP.S * D2R), MAP_L0 = MAP.L0 * D2R;
const wrapPi = (x) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
// r4/light: эксперимент «свет и материал» (?lit=1). Источник света — слева сверху (та же точка lx, ly, что у перелива)
const LIT = true;   // pG: свет и материал r4/light — по умолчанию
// v117: токены читаются при рисовании (а не копируются при загрузке) — «Оформление» перекрашивает глобус на лету.
// inBrand(fn): нарисовать fn бренд-Фиолетом (карточки «Поделиться», cards.js), не трогая оформление экрана
let TH = THEME, G = TH.globe;
export function inBrand(fn) { const a = TH, b = G; TH = BRAND; G = BRAND.globe; try { return fn(); } finally { TH = a; G = b; } }
const UIF = 'Manrope, -apple-system, system-ui, sans-serif';
// v78 (схема C): капля = страна, круг = город/группа. Город — кремовая точка (цвет надписей атласа) с ночным кантом;
// крем к янтарной заливке 4.7:1, к океану 10.6:1, на снегу «Спутника» держит кант.
export const PIN_EDGE = THEME.globe.pinEdge;
// v98 (решение Романа, вариант 6 с правками консилиума): кластер «Пути» — кремовый круг --pin (тот же крем, что у городов и капель
// «Стран»), янтарное кольцо цвета дуг строго 2 px, снаружи ночной кант ~1 px (отделяет от янтарной заливки, 9:1 — не убирать),
// цифры ночные 16:1. Внешний радиус как у прежнего кластера (кант съедает 1 px крема) — круги не крупнее, маяк дома громче.
// v107: кластер — светлый круг, нейтральное кольцо, тёмный кант и цифры (акцента на площади кружков нет — картограф)
export const CL_RING_W = 1.5;
// город: кремовая точка с кантом 1.5 px (на любых экранах, включая карточки «Поделиться»)
// v94: силуэт домика (5-угольник) по центру x,y; s = 1 — ~9×8.4 px. fill — заливка, stroke — контур (lw px)
function houseGlyph(ctx, x, y, s, fill, stroke, lw = 1.5) {
  ctx.beginPath();
  ctx.moveTo(x, y - 4.6 * s); ctx.lineTo(x + 4.6 * s, y - 0.6 * s); ctx.lineTo(x + 3.2 * s, y - 0.6 * s);
  ctx.lineTo(x + 3.2 * s, y + 3.8 * s); ctx.lineTo(x - 3.2 * s, y + 3.8 * s); ctx.lineTo(x - 3.2 * s, y - 0.6 * s);
  ctx.lineTo(x - 4.6 * s, y - 0.6 * s); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
// v106: тень только у непрозрачной метки. iOS WebKit рисует заливку с тенью (shadowBlur) мимо globalAlpha — на заставке
// при прозрачности 0 были видны белые капли без точки и канта и ночные ореолы бывших домов без кольца (скриншот Романа 07.12).
// Полупрозрачная метка (проявление на заставке, транзит .5, край диска .45, кроссфейд «Планов») рисуется без тени.
export function shadeOn(ctx, color, blur, oy = 0) {
  if (ctx.globalAlpha < 0.995) return false;
  ctx.shadowColor = color; ctx.shadowBlur = blur; ctx.shadowOffsetY = oy;
  return true;
}
// v94 (решение Романа, вариант B «янтарный маяк с домиком») — дом во вкладке «Путь»; v96 — на всех вкладках с глобусом.
// Нынешний: янтарное свечение (v106 — тише: до r + 11, 30 %) → ночной ореол 4.5 px с тенью (отделяет маяк от янтарной суши
// и узла дуг) → песочный кант 1.5 px → янтарный круг → ночной домик. Кластер (v98) — наоборот: кремовый круг в янтарном кольце, цифра.
// v106 (просьба Романа: «где жил — менее заметно, намного»): бывший дом — тихий значок без свечения, ореола и тени:
// r = 8 (≈ 60 % маяка с ореолом, 13,5 px), ночная подложка 60 %, тонкое песочное кольцо пунктиром 1,3 px и контурный домик — песок 55 %.
// От города (сплошная кремовая точка с кантом) и транзита (та же точка, .5) отличается пунктиром и домиком — полый, а не залитый.
export const OLD_HOME_R = 5;   // v260: вместе с домом (×0,5 → 4,5) — бывшие дома чуть крупнее нынешнего ядра
function beaconHome(ctx, x, y, r, old, big) {
  const HB_NIGHT = G.homeHalo, HB_AMB = G.home, HB_SAND = G.homeRing, HB_OLD = G.neutral;
  const hs = big ? 1.18 : 1.05;   // крупно (R ≥ 900) домик на ~12 % больше
  if (!old) {
    // свечение маяка — радиальный градиент акцента (не shadowBlur): от кольца до r + 13
    const g = ctx.createRadialGradient(x, y, r + 2, x, y, r + 13);
    g.addColorStop(0, rgba(HB_AMB, 0.42)); g.addColorStop(0.45, rgba(HB_AMB, 0.16)); g.addColorStop(1, rgba(HB_AMB, 0));
    ctx.beginPath(); ctx.arc(x, y, r + 13, 0, 7); ctx.fillStyle = g; ctx.fill();
    ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.55)', 5, 1);
    ctx.beginPath(); ctx.arc(x, y, r + 4.5, 0, 7); ctx.fillStyle = HB_NIGHT; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 7); ctx.fillStyle = HB_SAND; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = HB_AMB; ctx.fill();
    houseGlyph(ctx, x, y + 0.3, hs, G.homeGlyph);
  } else {
    const a0 = ctx.globalAlpha, k = big ? 1.15 : 1;
    ctx.beginPath(); ctx.arc(x, y, r * k, 0, 7); ctx.fillStyle = rgba(HB_NIGHT, 0.6); ctx.fill();
    ctx.save(); ctx.globalAlpha = a0 * 0.55; ctx.setLineDash([2.4, 1.9]);
    ctx.beginPath(); ctx.arc(x, y, r * k - 0.6, 0, 7); ctx.lineWidth = 1.3; ctx.strokeStyle = HB_OLD; ctx.stroke(); ctx.restore();
    ctx.save(); ctx.globalAlpha = a0 * 0.55;
    houseGlyph(ctx, x, y + 0.2, 0.8 * k, null, HB_OLD, 1.2); ctx.restore();
  }
}

// pG (п.6): точка «Паспорта» — белая, тонкая фиолетовая обводка 1 px и тёмный кант 0,8 px (держит точку на Фиолете)
export function passDot(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r + 1.9, 0, 7); ctx.fillStyle = 'rgba(4,5,8,0.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r + 1.1, 0, 7); ctx.fillStyle = '#9B6BFF'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill();
}
// pG (п.6, «стопка без цифры» — ждёт Романа): близкие точки — 2–3 точки внахлёст вверх-вправо, без числа
export function stackDots(ctx, x, y, r, n) {
  // pH (ревьюер п.6): «стопка» — одна точка с двойным кольцом (тонкое белое кольцо через тёмный зазор), без смещённых копий
  passDot(ctx, x, y, r);
  ctx.beginPath(); ctx.arc(x, y, r + 3.4, 0, 7); ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(4,5,8,0.55)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r + 3.4, 0, 7); ctx.lineWidth = 1.2; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
}
export const NOCNT = true;
// v281 (Роман: «города, в которых не был, смешиваются с Лионом»): свой город на k ≥ 7 — та же точка ×1,35 и белое кольцо 1 px
// через тёмный зазор (a — проявление 7 → 8, вместе с подписью); до k 7 — passDot без изменений (v262)
export function ownDot(ctx, x, y, r, a = 1) {
  passDot(ctx, x, y, r);
  if (a <= 0) return;
  const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * a;
  ctx.beginPath(); ctx.arc(x, y, r + 3.2, 0, 7); ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(4,5,8,0.55)'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r + 3.2, 0, 7); ctx.lineWidth = 1; ctx.strokeStyle = '#FFFFFF'; ctx.stroke();
  ctx.globalAlpha = a0;
}
// v284 (QA: Киото и Осака сливались в один маркер): внешний радиус своего пина v281 — точка ×1,35, кольцо и тёмный зазор (r + 3,2 + 1,2)
export const ownR = (r) => r * 1.35 + 4.4;
// v284 (QA: Киото и Осака сливались в один маркер): бейдж «+N» у стопки своих городов на k ≥ 7 — пилюля 12 px, 8,5/800 белым на Фиолете,
// кант ночи 1,2; стоит у края пина (r — внешний радиус ownR) в первом свободном углу: вверх-вправо, вверх-влево, вниз-вправо, вниз-влево —
// угол занят, если пилюля легла бы на одну из рамок avoid (соседние пины, своя подпись). badgeRect — рамка [x0, y0, x1, y1, n], stackBadge — рисунок
// prev — прежний угол (0–3): остаётся, пока свободен; в жесте и полёте (busy) — всегда (как сторона подписи v260: пилюля не скачет при зуме)
export function badgeRect(ctx, x, y, r, n, avoid, prev, busy) {
  const f0 = ctx.font; ctx.font = `800 8.5px ${UIF}`; const bw = Math.max(13, textW(ctx, '+' + n) + 6), bh = 12; ctx.font = f0;
  const c = [[1, -1], [-1, -1], [1, 1], [-1, 1]].map(([sx, sy], i) => { const l = sx > 0 ? x + r * 0.35 : x - r * 0.35 - bw, tp = sy < 0 ? y - r * 0.35 - bh : y + r * 0.35; return [l, tp, l + bw, tp + bh, n, i]; });
  const hit = (b) => (avoid || []).some(q => q && !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]));
  if (prev != null && c[prev] && (busy || !hit(c[prev]))) return c[prev];
  return c.find(q => !hit(q)) || c[0];
}
export function stackBadge(ctx, b, a = 1) {
  if (!b || a <= 0) return;
  const a0 = ctx.globalAlpha, f0 = ctx.font, ta = ctx.textAlign, tb = ctx.textBaseline, bw = b[2] - b[0], bh = b[3] - b[1];
  ctx.globalAlpha = a0 * a; ctx.font = `800 8.5px ${UIF}`;
  ctx.beginPath(); ctx.roundRect(b[0], b[1], bw, bh, 6); ctx.fillStyle = '#9B6BFF'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#040508'; ctx.stroke();
  ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('+' + b[4], b[0] + bw / 2, b[1] + bh / 2 + 0.5);
  ctx.globalAlpha = a0; ctx.font = f0; ctx.textAlign = ta; ctx.textBaseline = tb;
}
export function cityDot(ctx, x, y, r, edge = 1.5, fill) {
  const col = fill || G.pin, ring = !fill && G.pinColored;   // v117: цветной пин — в кайме: тёмный кант + белое кольцо
  ctx.beginPath(); ctx.arc(x, y, r + edge, 0, 7); ctx.fillStyle = G.pinEdge; ctx.fill();
  if (ring) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill(); r = Math.max(1.2, r - Math.max(1, r * 0.28)); }
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = col; ctx.fill();
}
// ——— v117: формы пина (консилиум customize.md). v121 (pins-council.md): капля (стандарт), капля с флагом, флаг страны, круг;
// кольцо, ромб и звёздочка убраны (theme.js normLook переводит их в круг). v354 (Роман 20.12): ровно 4 вида — круг с точкой,
// капля, булавка, круг со страной; капли с флагом нет (сохранённая → булавка).
// Кайма всегда: тёмный кант снаружи + белое кольцо (у светлых пинов белым кольцом служит сама заливка) — видимость держит она,
// а не цвет (на песке Сахары любой цвет 1,0–1,8 : 1). Кучки с числом всегда круглые. Флаг — свои цвета, цвет пинов не нужен.
// v125: светлая «Схема»-атлас — в какой набор контуров (по краске pi) попадает кольцо страны: свои (pm), «Хочу» (pw, видны в «Планах»), чужие (po).
// Выбранная (key 'sel') — по своему статусу st
const palPath = (paths, key, st, pi) => { const k = key === 'sel' ? st : key; return k === 'visited' || k === 'lived' ? paths.pm[pi] : k === 'wish' ? paths.pw[pi] : paths.po[pi]; };
const FLAG_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
const flagEmoji = (iso) => iso && /^[A-Za-z]{2}$/.test(iso) ? String.fromCodePoint(...[...iso.toUpperCase()].map(c => 127397 + c.charCodeAt(0))) : null;
// v123 (Роман: «флаг полностью по кругу или по капле, иначе обрывисто»): эмодзи-флаг рисуется крупно на пробном холсте,
// по непрозрачным пикселям находится сам флаг (без полей, волны и скруглений эмодзи — на iPhone они есть) и вписывается «с обрезкой»,
// так что заливает всю фигуру без светлых полос. flagSrc — вырезанный прямоугольник флага (кэш по стране)
const flagSrcCache = new Map();
// v135 (Роман: «заставка тормозит в самом начале»): флаги пинов готовим заранее, порциями между кадрами, пока «World» ещё не пошёл —
// иначе первые пины на заставке вырезали флаги (рисунок эмодзи + getImageData) прямо посреди анимации
// v197: сначала грузятся квадратные флаги (обычно мгновенно — из кэша sw.js); эмодзи вырезаются только для тех, что не успели за 1,5 с
export function warmFlags(isos, budget = 6) {
  const all = [...new Set(isos.filter(Boolean).map(i => String(i).toUpperCase()))];
  const loads = all.map(i => new Promise(r => { const q = flagSquare(i); if (q !== FLAG_WAIT) return r(); (flagWait.get(i) || []).push(r); }));
  return Promise.race([Promise.all(loads), new Promise(r => setTimeout(r, 1500))]).then(() => new Promise(res => {
    const list = all.filter(i => flagSquare(i) === FLAG_WAIT && !flagSrcCache.has(i));
    const step = () => { const t0 = performance.now(); while (list.length && performance.now() - t0 < budget) flagEmojiSrc(list.shift()); list.length ? setTimeout(step, 0) : res(); };
    step();
  }));
}
// v197 (Роман: «все флаги отчётливо видны и правильно вставлены в границы капли и круга»): флаг пина — квадратная картинка
// img/flags-1x1/xx.webp (набор flag-icons 7.8.0, MIT — квадратные флаги, нарисованные для круга). Квадрат «с обрезкой» вписан
// в круг: теряются только углы, герб в центре (у Португалии и Ватикана сдвинут к центру, рамки Черногории и Шри-Ланки срезаны —
// уже в самих картинках). Пока картинка грузится (или её нет) — эмодзи-флаг, как раньше; загрузилась — глобус, рисовавший
// пины последним, перерисовывается
// v233 (Роман: «тут очень красивые флаги прямоугольники и круглые для пинов … сделать у нас вот такие флаги»): флаги — набор
// flag-icons 7.8.0 (MIT) как у Codex: img/flags-svg/4x3 — прямоугольники 4:3 для списков, img/flags-svg/1x1 — квадраты для пинов.
// Почти все — SVG (~0,8 КБ); 52 флага с гербами (в SVG 6–180 КБ) — тот же рисунок, растр webp 192 px (≈4 КБ) — список FLAG_RASTER
// (тот же — в sw.js; сверяет tests/flags_check.mjs)
export const FLAG_RASTER = new Set('ad af as aw bm bn bo br bt bz dm do ec eg es fj fk gs gt hr ht im io ir je kh ky kz li lk md me mp mt mx ni om pn pt py rs sa sm sv sx tc tm va vg vi xk zw'.split(' '));
export const flagUrl = (iso, kind = '4x3') => { const k = String(iso).toLowerCase(); return `img/flags-svg/${kind}/${k}.${FLAG_RASTER.has(k) ? 'webp' : 'svg'}`; };
const FLAG_WAIT = 'wait', FLAG_PX = 192;
const flagSq = new Map(), flagWait = new Map();
let flagOwner = null;   // глобус, последним рисовавший пины
// Для отдельного холста выбранного места: проверка готовности без новой загрузки.
export function flagRasterReady(iso) {
  const q = flagSq.get(String(iso || '').toUpperCase());
  return !!q && q !== FLAG_WAIT;
}
function flagSquare(iso) {
  const k = iso && /^[A-Za-z]{2}$/.test(iso) ? iso.toUpperCase() : null;
  if (!k || typeof Image === 'undefined') return null;
  const got = flagSq.get(k);
  if (got !== undefined) return got;
  flagSq.set(k, FLAG_WAIT); flagWait.set(k, []);
  const im = new Image();
  const done = (v) => {
    flagSq.set(k, v); flagCache.clear();
    for (const r of flagWait.get(k) || []) r(); flagWait.delete(k);
    if (flagOwner) flagOwner.dirty = true;
  };
  // v233: квадратный флаг растрируется ОДИН раз в холст 192×192 (SVG по кадру не рисуется никогда); пока не готов — эмодзи, как раньше
  const raster = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = FLAG_PX;
      c.getContext('2d').drawImage(im, 0, 0, FLAG_PX, FLAG_PX);
      done({ c, sx: 0, sy: 0, sw: FLAG_PX, sh: FLAG_PX });
    } catch (_) { done(null); }
  };
  im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(raster);
  im.onerror = () => done(null);
  im.decoding = 'async'; im.src = flagUrl(k, '1x1');
  return FLAG_WAIT;
}
function flagSrc(iso) {
  const q = flagSquare(iso);
  return q && q !== FLAG_WAIT ? q : flagEmojiSrc(iso);
}
function flagEmojiSrc(iso) {
  if (flagSrcCache.has(iso)) return flagSrcCache.get(iso);
  const e = flagEmoji(iso); let out = null;
  if (e) {
    const D = 160, c = document.createElement('canvas'); c.width = c.height = D;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.font = `${Math.round(D * 0.8)}px ${FLAG_FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(e, D / 2, D / 2);
    let x0 = D, y0 = D, x1 = -1, y1 = -1;
    try {
      const px = x.getImageData(0, 0, D, D).data;
      for (let yy = 0; yy < D; yy++) for (let xx = 0; xx < D; xx++) if (px[(yy * D + xx) * 4 + 3] > 200) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    } catch (_) { x0 = 0; y0 = 0; x1 = D - 1; y1 = D - 1; }
    if (x1 > x0 + 8 && y1 > y0 + 8) {
      // внутрь на 9 % по краям: у эмодзи края волнистые и скруглённые, у Apple ещё и с тенью
      const iw = x1 - x0 + 1, ih = y1 - y0 + 1, mx = iw * 0.09, my = ih * 0.09;
      out = { c, sx: x0 + mx, sy: y0 + my, sw: iw - 2 * mx, sh: ih - 2 * my };
    }
  }
  if (flagSrcCache.size > 300) flagSrcCache.clear();
  flagSrcCache.set(iso, out);
  return out;
}
// флаг «с обрезкой» в прямоугольник (x, y, w, h) — вызывать внутри clip; середина флага — в середине прямоугольника.
// v197: FLAG_FX (какую часть эмодзи-флага показывать в круге, v179) убран — в пинах теперь квадратные флаги, нарисованные
// для круга; эмодзи остался только запасным на время загрузки
function drawFlagCover(ctx, f, x, y, w, h) {
  const k = Math.max(w / f.sw, h / f.sh), cw = w / k, ch = h / k;
  // W-201 (Роман 21.12: «флаг в круге при приближении … размытым»): уменьшение 192 → ~30 px — с качественным сглаживанием
  // (по умолчанию Safari берёт «low» — флаг мылится); и растр флага в пине кэшируется, так что это не каждый кадр
  if ('imageSmoothingQuality' in ctx) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; }
  ctx.drawImage(f.c, f.sx + (f.sw - cw) / 2, f.sy + (f.sh - ch) / 2, cw, ch, x, y, w, h);
}
// v191 (Роман: «флаги-штампы все одного формата»): флаг «с обрезкой» во весь прямоугольник холста — флаги шторок
// («Страны», «Путь», «Планы») одной формы и размера, без волны и наклона эмодзи Apple. false — флага нет
export function flagFill(ctx, iso, x, y, w, h) {
  const f = iso ? flagSrc(iso) : null; if (!f) return false;
  drawFlagCover(ctx, f, x, y, w, h);
  return true;
}
// v178 (Роман: «флаг в пине обрезан — полоса посередине»): круг радиусом r целиком залит флагом «с обрезкой» (флаги года «Пути»).
// false — флага нет (нет эмодзи или iso)
export function flagCircle(ctx, iso, x, y, r) {
  const f = iso ? flagSrc(iso) : null; if (!f) return false;
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip();
  drawFlagCover(ctx, f, x - r, y - r, 2 * r, 2 * r);
  ctx.restore();
  return true;
}
const flagCache = new Map();
// W-188: масштаб «приземления» пина (posed в render), который сейчас наложен на холст; 1 — в покое
let POSE_S = 1;
// v233 (как пины-круги Codex: круглый флаг, тонкое светлое кольцо 1 px и мягкая тень): пин-флаг целиком — один готовый растр
// в пикселях экрана (флаг, кольцо и тень рисуются в него один раз; кэш по стране, размеру и теме). В кадре — один drawImage,
// без shadowBlur и кругов по кадру. Флаг — до r + 1,6s (там, где раньше кончалось белое кольцо), кольцо — 1 px снаружи:
// пин того же размера, что прежний флаг с кантом (r + 2,6s), зоны тапа прежние
// v344 (Роман 19.12: «4 ок» — вид отметок «Наклейка» для кружка): круг-флаг — «наклейка»: белое кольцо 2 px экрана (было 1 px,
// 55 % на тёмной теме) и в центре ночное ядро в белом кольце (мишень)
// v354 (Роман 20.12: «Ты зачем нарисовал точки в странах с флагами? Точки должны быть нарисованы… в простом круге, в кольце, не
// в круге со страной»): ядра на флаге больше нет (stickerDot удалён) — флаг целиком; белое кольцо 2 px наклейки осталось.
// Жирная точка теперь у «Круга с точкой» (shapeMark, форма 'circle')
// v344 (было v332 в ветке; Роман 19.12: «4 ок» — группировка отметок в значок с числом, «Наклейка»; отказ 57 «кластеры на „Странах“» (v76) снят):
// настройка «Группировать отметки» (Профиль, строка под «Оформлением»), localStorage 'world-pin-group'.
// v344 (Роман 19.12: «группировка отметок по умолчанию включена для всех, переключатель остаётся»): нет записи → включено;
// '0' — человек сам выключил переключателем (уважаем); '1' — включил. В ветке v332 было «по умолчанию выкл.» (запись '1' или ничего)
export const PIN_GROUP = { on: (() => { try { return localStorage.getItem('world-pin-group') !== '0'; } catch { return true; } })() };
export function setPinGroup(on) { PIN_GROUP.on = !!on; try { localStorage.setItem('world-pin-group', on ? '1' : '0'); } catch { } }
// радиус значка группы (px экрана): у флага-круга 10s; группа чуть крупнее, двузначное число — ещё на 1,5s; число не мельче 11 px
export const grpR = (n, s) => n >= 10 ? Math.max(11.5, 14 * s) : Math.max(10, 12.5 * s);
// значок группы «наклейка»: толстое белое кольцо с тенью, внутри ночь, число белым. x, y — центр, n — число стран
export function groupMark(ctx, x, y, n, s) {
  const r = grpR(n, s);
  ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 5 * s, 1.5 * s);
  ctx.beginPath(); ctx.arc(x, y, r + 2.4 * s, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#161A24'; ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.font = `800 ${Math.max(11, (n >= 10 ? 12.5 : 13.5) * s).toFixed(1)}px ${UIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), x, y + 0.6 * s);
}
function flagPin(iso, r, s, k, light) {
  const rd = Math.max(4, Math.round((r + 1.6 * s) * k)), key = `${iso}${rd}${light ? 'l' : 'd'}`;
  let c = flagCache.get(key);
  if (c) return c;
  const f = flagSrc(iso); if (!f) return null;
  const ring = 2 * Math.max(1, k), blur = Math.round(4 * s * k), oy = Math.round(1.5 * s * k), P = rd + ring + blur + oy + 2;
  c = document.createElement('canvas'); c.width = c.height = 2 * P;
  const x = c.getContext('2d');
  // тень — от непрозрачного круга (флаг закроет его целиком), затем флаг «с обрезкой» по кругу и кольцо
  x.save(); x.shadowColor = light ? 'rgba(20,30,60,0.32)' : 'rgba(0,0,0,0.5)'; x.shadowBlur = blur; x.shadowOffsetY = oy;
  x.beginPath(); x.arc(P, P, rd + ring, 0, 7); x.fillStyle = light ? 'rgba(20,30,60,0.12)' : 'rgba(0,0,0,0.35)'; x.fill(); x.restore();
  x.save(); x.beginPath(); x.arc(P, P, rd, 0, 7); x.clip();
  drawFlagCover(x, f, P - rd, P - rd, 2 * rd, 2 * rd); x.restore();
  x.beginPath(); x.arc(P, P, rd + ring / 2, 0, 7); x.lineWidth = ring;
  x.strokeStyle = 'rgba(255,255,255,0.95)'; x.stroke();   // v344: наклейка — плотное белое кольцо и на тёмной теме (v354: без ядра в центре)
  if (flagCache.size > 400) flagCache.clear();
  c.P = P / k;   // половина стороны растра в единицах холста глобуса
  flagCache.set(key, c);
  return c;
}
// метка по центру (x, y) радиусом r (px): форма из оформления (капля и булавка здесь — круг с точкой, флаг — круг со страной). iso — для флага
// v354 (Роман 20.12: «Первый пин — это круг с точкой. Точка пожирнее, как у тебя было раньше»): «Круг с точкой» — светлое кольцо
// (цвет пинов) в тёмном канте и жирная ночная точка в центре, ≈ 45 % радиуса (у бывшего ядра «наклейки» v344 было 20 %).
// Без флага у «Круга со страной» (флаг ещё не загрузился) — тот же круг, но без точки (точка — знак «Круга с точкой», не флага)
export function shapeMark(ctx, x, y, r, { shape = G.shape || 'drop', fill = G.pin, colored = G.pinColored, iso = null } = {}) {
  const s = Math.max(0.6, r / 7);
  let dot = shape !== 'flag';
  if (shape === 'flag') {
    // W-188 (Роман 20.12: «качество пинов не очень прям»): растр — в масштабе холста БЕЗ «приземления» заставки (POSE_S): на
    // заставке масштаб позы меняется каждый кадр, раньше это давало новый ключ кэша и новый холст с shadowBlur на каждый кадр;
    // теперь растр один, поза его только масштабирует. В покое (поза 1) левый верхний угол растра ставится на целый пиксель
    // устройства: на дробной позиции телефон размазывал флаг (до −22 % резкости) и флаг «дышал» при вращении
    const T = ctx.getTransform ? ctx.getTransform() : null, k = T ? Math.abs(T.a) || 1 : 1;
    const fp = flagPin(iso, r, s, k / POSE_S, G.pinEdge === '#FFFFFF');
    if (fp) {
      let x0 = x - fp.P, y0 = y - fp.P;
      if (T && POSE_S === 1 && !T.b && !T.c && T.a > 0 && T.d > 0) { x0 = (Math.round(T.a * x0 + T.e) - T.e) / T.a; y0 = (Math.round(T.d * y0 + T.f) - T.f) / T.d; }
      ctx.drawImage(fp, x0, y0, 2 * fp.P, 2 * fp.P); return;
    }
    shape = 'circle'; fill = '#F4F6FA'; colored = false;
  }
  // круг с точкой (и капля/булавка в мелком масштабе)
  ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.45)', 4 * s, 1 * s);
  ctx.beginPath(); ctx.arc(x, y, r + 1.4 * s, 0, 7); ctx.fillStyle = G.pinEdge; ctx.fill(); ctx.restore();
  if (colored) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
  ctx.beginPath(); ctx.arc(x, y, colored ? r - 1.3 * s : r, 0, 7); ctx.fillStyle = fill; ctx.fill();
  if (dot) { ctx.beginPath(); ctx.arc(x, y, Math.max(1.8, r * 0.45), 0, 7); ctx.fillStyle = G.pinEdge === '#FFFFFF' ? G.dropDot : G.pinEdge; ctx.fill(); }   // светлая тема: кант белый — точка цветом точки капли
}
// город на «Пути» и в открытой стране — v122 (Роман: «города — это всегда маленькие круги»): всегда круг-точка, цветом пинов;
// форма из «Вида глобуса» (капля, флаг…) — только у пинов стран (капля в столице на «Странах», «Хочу» в «Планах»)
export function cityMark(ctx, x, y, r, edge) { return cityDot(ctx, x, y, r, edge); }
export const markShape = () => G.shape || 'drop';
// v121: формы «остриём в точку» — капля и (v354) булавка (круг с точкой и круг со страной — по центру)
export const isAnchored = (sh) => sh === 'drop' || sh === 'pin';
// v354: булавка — головка-шарик радиусом PUSH_R·s, её центр на PUSH_Y·s выше острия иглы (капля: головка 10s на 18s)
const PUSH_R = 5, PUSH_Y = 16;
// видимая головка anchored-формы (px экрана): [радиус с каймой, высота центра над острием] — для группировки по видимому краю
export const headOf = (sh, s) => sh === 'pin' ? [PUSH_R * s + Math.max(0.8, 1.1 * s), PUSH_Y * s] : [10 * s + Math.max(1.4, 2.1 * s), 18 * s];
// W-189 (Роман 20.12: «Кажется при увеличении Пины не попадают в круг - пины нельзя уменьшать»): видимое тело пина страны как круг —
// [на сколько px центр круга выше точки привязки (столицы), радиус] — по тому, как форму рисуют shapeMark / placeDrop / pushPin
// (тень не в счёт). Капля: головка 10s на 18s выше острия — описанный круг с центром 14s над остриём, радиус 14s + кант (кант у
// острия-«усика» до 1,6 px); булавка: от верха головки (16s + 5s + кант) до низа пятна тени под остриём; круги — по центру.
// Кольцо выбора места (app.js drawPlaceCard) ставится по этому кругу с одинаковым зазором — пин не уменьшается
export function markBody(sh, s) {
  if (sh === 'drop') return [14 * s, 14 * s + Math.max(1.6, 2.1 * s)];
  if (sh === 'pin') { const top = (PUSH_Y + PUSH_R) * s + Math.max(0.8, 1.1 * s), bot = Math.max(1.1, 1.5 * s); return [(top - bot) / 2, (top + bot) / 2]; }
  if (sh === 'flag') return [0, 11.6 * s + 2];   // флаг до r + 1,6s и белое кольцо 2 px (flagPin), r = 10s
  return [0, 11.4 * s];   // круг с точкой: r = 10s и тёмный кант 1,4s
}
// v121: размер пинов из «Вида глобуса» (S 0,8 · M 1 · L 1,25); кластеры с числом и зоны тапа не меняются
export const pinK = () => G.pinK || 1;
const dropPath = (x, y, s) => {
  const r = 10 * s, cy = y - 18 * s, p = new Path2D();
  p.moveTo(x, y); p.bezierCurveTo(x - 2.5 * s, y - 5 * s, x - r, cy + 6.5 * s, x - r, cy); p.arc(x, cy, r, Math.PI, 0); p.bezierCurveTo(x + r, cy + 6.5 * s, x + 2.5 * s, y - 5 * s, x, y); p.closePath();
  return p;
};
// v121–v344: «Капля с флагом» (dropFlag: капля, в головке круглый флаг; v344 — тело акцентом, «Фиолет и флаг») — v354 убрана
// (Роман 20.12: «И капля с флагом вообще не нужна. Мы вместо нее говорили, нужна булавка»).
// v354: «Булавка» — канцелярская булавка: головка-шарик на тонкой игле, остриё иглы — в столице. Головка цветом акцента
// (цветные пины — их цвет). Игла светлая в тёмном канте.
// v355 (Роман 20.12: «булавки шар меньше должен быть»; «Булавка вариант C. Только мне не нужен белый блик внутри удали его»):
// вариант C без блика — маленький однотонный шар 5s (было 8,5s) без белого кольца, только тонкий тёмный кант 1,1s; игла 16s.
// Флага нет: страну показывает только «Круг со страной». Под остриём — плоское пятно тени (без размытия), как у v344
function groundSpot(ctx, x, y, s) {
  ctx.save(); ctx.beginPath(); ctx.ellipse(x, y, 3.4 * s, 1.3 * s, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,0.38)'; ctx.fill(); ctx.restore();
}
export function pushPin(ctx, x, y, s) {
  const body = G.pinColored ? G.pin : TH.accent.base, hr = PUSH_R * s, cy = y - PUSH_Y * s;
  groundSpot(ctx, x, y, s);
  ctx.save(); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, cy); ctx.lineWidth = Math.max(2.2, 3 * s); ctx.strokeStyle = G.pinEdge; ctx.stroke();
  ctx.lineWidth = Math.max(1, 1.3 * s); ctx.strokeStyle = '#DCE2EC'; ctx.stroke(); ctx.restore();
  ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 4 * s, 1.2 * s);
  ctx.beginPath(); ctx.arc(x, cy, hr + Math.max(0.8, 1.1 * s), 0, 7); ctx.fillStyle = G.pinEdge; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(x, cy, hr, 0, 7); ctx.fillStyle = body; ctx.fill();   // однотонный шар — без белого блика
}
// W-188 (Роман 20.12: флаг — только у «Круга со страной»): мини-отметка страны, почти закрытой соседом (it.mini в render), — своей
// формы. Раньше на «Паспорте» у любой формы рисовался мини-флаг (кружок с флагом Словакии среди булавок). Теперь: «Круг со
// страной» — мини-флаг (как было); «Булавка» — одна головка без иглы (цвет и кант головки); «Капля» — маленькая головка капли
// (светлая, точка цветом точки капли); «Круг с точкой» — маленький круг с точкой. s — countryS()
export function miniMark(ctx, x, y, shape, iso, s) {
  if (shape === 'flag') return shapeMark(ctx, x, y, 5.2, { shape: 'flag', iso });
  if (shape === 'pin') {
    const hr = PUSH_R * s;
    ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 3 * s, 1 * s);
    ctx.beginPath(); ctx.arc(x, y, hr + Math.max(0.8, 1.1 * s), 0, 7); ctx.fillStyle = G.pinEdge; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, hr, 0, 7); ctx.fillStyle = G.pinColored ? G.pin : TH.accent.base; ctx.fill();
    return;
  }
  if (shape === 'drop') {
    const r = Math.max(3, 4.6 * s);
    cityDot(ctx, x, y, r, 1.4);
    ctx.beginPath(); ctx.arc(x, y, Math.max(1.6, r * 0.5), 0, 7); ctx.fillStyle = G.pinEdge; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, Math.max(1.1, r * 0.36), 0, 7); ctx.fillStyle = G.dropDot; ctx.fill();
    return;
  }
  return shapeMark(ctx, x, y, 4.2, { shape: 'circle' });
}
const PIN_LIGHT0 = '#F4F6FA';
// v121 (Роман: «дом — как у маршрутов: как сейчас или как обычный пин»): дом-пин. Форма — из оформления (капля и булавка, v354 —
// капля, флаг и круг — круг), цвет дома в кайме (тёмный кант + белое кольцо), вместо точки или флага — домик цветом homeGlyph,
// на 20 % крупнее пина. Свечения маяка нет: дом находят по цвету, размеру и домику
function homePin(ctx, x, y, s, shape) {
  if (isAnchored(shape)) {
    const p = dropPath(x, y, s), cy = y - 18 * s;
    ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 5 * s, 1.5 * s); ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.8, 4.2 * s); ctx.strokeStyle = G.pinEdge; ctx.stroke(p); ctx.restore();
    ctx.lineWidth = Math.max(1.4, 2 * s); ctx.strokeStyle = '#FFFFFF'; ctx.stroke(p);
    ctx.fillStyle = G.home; ctx.fill(p);
    houseGlyph(ctx, x, cy + 0.4 * s, 1.2 * s, G.homeGlyph);
    return;
  }
  const r = 9.5 * s;
  ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.45)', 4 * s, 1 * s);
  ctx.beginPath(); ctx.arc(x, y, r + 2.6 * s, 0, 7); ctx.fillStyle = G.pinEdge; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r + 1.3 * s, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = G.home; ctx.fill();
  houseGlyph(ctx, x, y + 0.3 * s, 1.15 * s, G.homeGlyph);
}
// W-201: свой город вблизи — форма пина страны на ступень меньше (0,8 размера пина страны). Проявление 7 → 8 (a = LK): до этого — точка
const CITY_S = 0.8;
function citySame(ctx, x, y, shp, pin, a = 1) {
  const s = countryS() * CITY_S, a0 = ctx.globalAlpha;
  if (a < 1) { ctx.globalAlpha = a0 * (1 - a); passDot(ctx, x, y, 3.4); ctx.globalAlpha = a0 * a; }
  if (isAnchored(shp)) anchoredMark(ctx, x, y, s, shp);
  else shapeMark(ctx, x, y, 10 * s, { shape: shp, iso: shp === 'flag' ? (pin.iso || pin.iso2 || null) : null });
  ctx.globalAlpha = a0;
}
// пин остриём в точку: капля или (v354) булавка
export function anchoredMark(ctx, x, y, s, shape) { return shape === 'pin' ? pushPin(ctx, x, y, s) : placeDrop(ctx, x, y, s); }
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// v29x (план глобуса п. 9): ореол по свету. Направление света — как в шейдере полей (sun: ql.y·.72 − ql.x·.69, вверх-влево),
// в координатах холста (y вниз) — угол atan2(−.72, −.69). Сам ореол — двухцентровой радиальный градиент (Globe.litHalo); закон m(θ)
// для тонких линий (кромка лимба, линия края шара): m = .3 + .9·((1 + cos θ)/2)^1,5 — свет 1,2, терминатор .62, ночь .3; делится на HALO_HI
// v29x (Роман 18.12: «Звёзды B»): наоборот v296 — ближние крупные (70) сдвигаются сильнее, 4 % от сдвига пальца; дальние мелкие (40) — 1,5 %
const STAR_NEAR = 0.04, STAR_PAR = 0.015;
const HALO_HI = 1.2, HALO_A = Math.atan2(-0.72, -0.69);
const haloM = (c) => 0.3 + 0.9 * Math.pow((1 + c) / 2, 1.5);
// конусный градиент силы по свету: a · m(θ)/HALO_HI цветом col
function haloMask(c, cx, cy, a, col = '#000000') {
  const g = c.createConicGradient(HALO_A, cx, cy);
  for (let i = 0; i <= 24; i++) g.addColorStop(i / 24, rgba(col, a * haloM(Math.cos(i / 24 * 2 * Math.PI)) / HALO_HI));
  return g;
}
// пин места — янтарная «капля» с тёмной точкой (макет «Места · А»); s — масштаб (1 = 28 pt высотой)
// v48: метка страны «Хочу» во вкладке «Планы» — та же капля, голубая #5BC0DE (цвет планов), меньше места
// кант капли не тоньше 1.4 px и на мелких каплях общего вида (крем на снегу держится только им)
export function placeDrop(ctx, x, y, s = 1, color = G.pin, dot = G.dropDot, colored = color === G.pin && G.pinColored) {
  const cy = y - 18 * s, p = dropPath(x, y, s);
  if (colored) {   // v117: цветная капля — в кайме (тёмный кант + белое кольцо)
    ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 5 * s, 1.5 * s); ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2.8, 4.2 * s); ctx.strokeStyle = G.pinEdge; ctx.stroke(p); ctx.restore();
    ctx.lineWidth = Math.max(1.4, 2 * s); ctx.strokeStyle = '#FFFFFF'; ctx.stroke(p);
    ctx.fillStyle = color; ctx.fill(p);
  } else {
  ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 5 * s, 1.5 * s); ctx.fillStyle = color; ctx.fill(p); ctx.restore();   // v106: тень — только у непрозрачной
  ctx.lineWidth = Math.max(1.4, 1.4 * s); ctx.strokeStyle = rgba(G.pinEdge, 0.9); ctx.stroke(p);
  }
  // точка в капле: акцент с тёмным кантом (картограф: «допустимо одно — маленькая точка акцента внутри капли»)
  ctx.fillStyle = G.pinEdge; ctx.beginPath(); ctx.arc(x, cy, 4.3 * s, 0, 7); ctx.fill();
  ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(x, cy, 3.3 * s, 0, 7); ctx.fill();
}
// с этого приближения места, которые всё ещё лежат друг на друге, раскрываются веером
export const SPREAD_K = 60;
// v76: капля страны на «Странах»: на общем виде мельче (десятки стран в Европе не сливаются), при приближении — как у «Хочу»
// v104: проявление пина на заставке: прозрачность 0 → 1 (ease-out), масштаб 0,6 → 1 с небольшим перелётом (~4%) — «приземление»
const now0 = () => performance.now();
const eOutQ = (x) => 1 - (1 - x) * (1 - x) * (1 - x);
const introAlpha = (p) => p >= 1 ? 1 : eOutQ(Math.min(1, p / 0.7));
const introScale = (p) => { const c1 = 1.70158, c3 = c1 + 1, x = p - 1; return 0.6 + 0.4 * (1 + c3 * x * x * x + c1 * x * x); };
const dropScale = (R) => R < 200 ? 0.52 : R < 260 ? 0.58 : R < 520 ? 0.68 : 0.8;
// v178 (Роман: «должен быть один размер и формат — круглый шар с флагом, чуть больше»): пин страны на «Странах» — один размер
// при любом приближении и у любой формы (не зависит от числа городов, важности и ступени масштаба); ×1,15 к прежнему «Среднему»
// на общем виде (0,52). Размер S/M/L из «Оформления» — множителем pinK. «Хочу» и дом — по-прежнему dropScale
const PIN_S = 0.7;   // v178: Роман — «чуть больше» (0,6 при приближении мелко)
const countryS = () => ({circle:.53,drop:.59,pin:.72,flag:.56}[markShape()]||PIN_S)*pinK();
// страна шире этой доли экрана (приблизили к ней) показывает все свои города
const DROP_OPEN = 0.5, DROP_OPEN_K = 1.8;
// капля, закрытая другой больше чем на эту долю, становится точкой
const DROP_OVER = 0.3;
// несколько мест рядом — кружок с числом над точкой
export function placeCluster(ctx, x, y, n, font, s = 1) {
  const cy = y - 14 * s;
  ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 5 * s, 1.5 * s);
  ctx.fillStyle = G.pinEdge; ctx.beginPath(); ctx.arc(x, cy, 14 * s, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = G.cluster; ctx.beginPath(); ctx.arc(x, cy, 12.6 * s, 0, 7); ctx.fill();
  ctx.fillStyle = G.clusterInk; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), x, cy + 0.5 * s);
}

export function toVec(lon, lat) {
  const l = lon * D2R, p = lat * D2R, cp = Math.cos(p);
  return [cp * Math.cos(l), cp * Math.sin(l), Math.sin(p)];
}

export function angularDistance(aLon, aLat, bLon, bLat) {
  const a = toVec(aLon, aLat), b = toVec(bLon, bLat);
  return Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
}

// Готовим контуры: xyz-векторы, центр и угловой радиус, bbox для попадания пальцем.
// v347 (было v330 в ветке; Роман 19.12: «Северный Кипр тоже не считать Кипр»): кольцо спорной земли под своим ключом (NCY) — к стране из DISPUTED_AS
// (js/fields.js); null — кольца нет: земля без страны, тап там ничего не открывает (как до v327)
export function prepareRings(raw) {
  const byId = new Map();
  for (const key in raw) {
    const id = key in DISPUTED_AS ? DISPUTED_AS[key] : key;
    if (!id) continue;
    const rings = byId.get(id) || [];
    for (let flat of raw[key]) {
      const n = flat.length / 2;
      // контур через антимеридиан (Россия, Фиджи): разворачиваем долготы, чтобы «точка в полигоне» работала на плоскости
      let wrap = false;
      for (let i = 1; i < n && !wrap; i++) if (Math.abs(flat[2 * i] - flat[2 * i - 2]) > 180) wrap = true;
      if (wrap) { flat = flat.slice(); for (let i = 0; i < n; i++) if (flat[2 * i] < 0) flat[2 * i] += 360; }
      const xyz = new Float64Array(n * 3);
      let sx = 0, sy = 0, sz = 0, minLon = 999, maxLon = -999, minLat = 999, maxLat = -999;
      for (let i = 0; i < n; i++) {
        const lon = flat[2 * i], lat = flat[2 * i + 1];
        const v = toVec(lon, lat);
        xyz[3 * i] = v[0]; xyz[3 * i + 1] = v[1]; xyz[3 * i + 2] = v[2];
        sx += v[0]; sy += v[1]; sz += v[2];
        if (lon < minLon) minLon = lon; if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
      }
      const L = Math.hypot(sx, sy, sz) || 1;
      const c = [sx / L, sy / L, sz / L];
      let rad = 0;
      for (let i = 0; i < n; i++) {
        const d = Math.acos(Math.max(-1, Math.min(1, xyz[3 * i] * c[0] + xyz[3 * i + 1] * c[1] + xyz[3 * i + 2] * c[2])));
        if (d > rad) rad = d;
      }
      // площадь (приблизительно, в «градусах²» с поправкой на широту) — чтобы найти основной контур
      let area = 0;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        area += (flat[2 * j] - flat[2 * i]) * (flat[2 * j + 1] + flat[2 * i + 1]);
      }
      area = Math.abs(area / 2) * Math.cos(((minLat + maxLat) / 2) * D2R);
      rings.push({ id, flat, wrap, xyz, n, c, rad, sinRad: Math.sin(Math.min(rad, Math.PI / 2)), bbox: [minLon, minLat, maxLon, maxLat], area });
    }
    byId.set(id, rings);
  }
  return byId;
}

function pointInRing(lon, lat, flat) {
  let inside = false;
  const n = flat.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = flat[2 * i], yi = flat[2 * i + 1], xj = flat[2 * j], yj = flat[2 * j + 1];
    if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// glob-ui (проба дизайнера): контур «инея» своих стран ×0,7 (0,85 → 0,6) (и подложка), чтобы белые границы не спорили с дугами и пинами
const GUI_FROST = 0.7;   // v174: выбрано Романом
// pN: «холостой» контекст для раскладки пинов: измерение текста и состояние — настоящие, рисование — пустое
const DRY = new WeakMap(), NOGR = { addColorStop() { } }, NOOP = () => { };
function dryCtx(real) {
  let d = DRY.get(real);
  if (!d) {
    const fn = { measureText: real.measureText.bind(real), createLinearGradient: () => NOGR, createRadialGradient: () => NOGR, createConicGradient: () => NOGR, createPattern: () => null, getTransform: real.getTransform.bind(real), getLineDash: () => [], isPointInPath: () => false, isPointInStroke: () => false };
    d = new Proxy(real, { get(t, p) { if (p in fn) return fn[p]; const v = t[p]; return typeof v === 'function' ? NOOP : v; }, set(t, p, v) { t[p] = v; return true; } });
    DRY.set(real, d);
  }
  return d;
}
export class Globe {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lon0 = opts.lon0 ?? 40;
    this.lat0 = opts.lat0 ?? 30;
    this.k = 1;             // зум
    this.baseR = 150;
    this.cx = 0; this.cy = 0; this.w = 0; this.h = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2);
    this.lo = null; this.hi = null;   // Map id -> rings
    this.styles = new Map();          // id -> 'visited'|'lived'|'wish'
    this.selected = null;
    this.pins = [];                   // {lon,lat,kind,label,photo}
    this.markers = [];                // места выбранной страны {lon,lat,name,place}
    this.home = null;
    this.homeMark = false;            // v124 (Роман: «место, где жили, — ровно таким же пином, как все»): ни маяка дома, ни значков бывших домов; дом — обычный пин своего города
    this.homeIso = null;              // v129: страна дома — флаг на пине дома в «Планах»
    this.oldHomes = [];               // v79: бывшие дома («Путь», v96 — и «Страны»); рисуются пунктирным маяком (beaconHome)
    this.pathMode = false;            // v94: вкладка «Путь» (v96: маяк дома — на всех вкладках, флаг для отладки)
    this.wishMarks = [];              // v48: метки стран «Хочу» {lon,lat,name,country} — видны только в «Планах»
    this.plans = 0;                   // 0 — свои страны и города, 1 — «Хочу» (вкладка «Планы»); между ними — кроссфейд
    this._plansTo = 0; this._plansAnim = null;
    this.interacting = false;
    this.focus = null; this.dim = 0;  // Б3-3 (v273): открытая страна и сила гашения соседей (0…1) — шейдер uDim, подписи geo10, пины
    this.mapMode = false;             // v28x: плоская карта мира (см. MAP); lon0/lat0 — точка карты в (cx, cy), k — как у шара (R = baseR·k рад⁻¹)
    this.mapBand = null;              // v28x: [верх, низ] просвета, в котором карта держится «в рамках экрана» (низ — край шторки)
    this.curv = 1;                    // Б3-2 (v273): кривизна 1 — шар, 0 — плоская карта (азимутальная равнопромежуточная вокруг центра камеры); между — разворот
    this.dirty = true;
    this.stars = [];
    this.showLabels = true;
    this.decor = opts.decor !== false;
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) this.stars.push([rnd(), rnd(), rnd() * 1.2 + 0.4, 0.25 + rnd() * 0.5]);
    // v29x (план глобуса п. 13): второй, дальний слой звёзд — мельче и тусклее. «Звёзды B»: ближние сдвигаются на 4 %, дальние на 1,5 % (starNudge)
    this.farStars = []; this._sOff = [0, 0]; this._sOffN = [0, 0];
    for (let i = 0; i < 40; i++) this.farStars.push([rnd(), rnd(), rnd() * 0.4 + 0.35, 0.12 + rnd() * 0.2]);
  }
  // v29x (план глобуса п. 13): дальние звёзды отвечают только на жест — app.js зовёт starNudge из поворота пальцем (rotateBy)
  // и инерции после него; полёты, вращение заставки и щипок их не двигают. Сдвиг — 4 % (ближние) и 1,5 % (дальние) от сдвига поверхности шара (в pt),
  // в ту же сторону. «Уменьшить движение» и плоская карта — без сдвига
  starNudge(dx, dy) {
    if (this.mapMode || reducedMotion() || !Number.isFinite(dx + dy)) return;
    const W = this.w || 1, H = this.h || 1;
    this._sOff[0] = ((this._sOff[0] + Math.max(-60, Math.min(60, dx)) * STAR_PAR) % W + W) % W;
    this._sOff[1] = ((this._sOff[1] + Math.max(-60, Math.min(60, dy)) * STAR_PAR) % H + H) % H;
    this._sOffN[0] = ((this._sOffN[0] + Math.max(-60, Math.min(60, dx)) * STAR_NEAR) % W + W) % W;
    this._sOffN[1] = ((this._sOffN[1] + Math.max(-60, Math.min(60, dy)) * STAR_NEAR) % H + H) % H;
  }
  drawFarStars(ctx, R, cx, cy) {
    const nk = this.nightK == null ? null : this.nightK, sa = (TH.night.stars === false ? nk || 0 : 1) * (this.starK == null ? 1 : this.starK);
    if (this.flat || this.textured || !sa || !this.farStars) return;
    const W = this.w, H = this.h, [ox, oy] = this._sOff, R2 = (R + 40) * (R + 40);
    for (const [lo, hi] of [[0, 0.22], [0.22, 1]]) {
      ctx.beginPath(); let n = 0;
      for (const [x, y, r, a] of this.farStars) {
        if (a < lo || a >= hi) continue;
        const px = (x * W + ox) % W, py = (y * H + oy) % H;
        if ((px - cx) * (px - cx) + (py - cy) * (py - cy) < R2) continue;   // у края шара и на нём звёзд нет (ореол, шар на холсте полей)
        ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, 7); n++;
      }
      if (n) { ctx.fillStyle = rgba(TH.night.starDim, (lo ? 0.3 : 0.17) * sa); ctx.fill(); }
    }
    // v29x («Звёзды B»): ближний слой (крупные, 70) — тоже вне кэша фона, со своим сдвигом _sOffN; отбор и яркость — как было в drawBack
    const PSs = LIT && G.scheme.pass; let si = 0; const [nx, ny] = this._sOffN;
    for (const [x, y, r, a] of this.stars) {
      if (PSs && si++ % 2) continue;   // pI: на «Паспорте» звёзд вдвое меньше
      const px = (x * W + nx) % W, py = (y * H + ny) % H;
      if ((px - cx) * (px - cx) + (py - cy) * (py - cy) < R2) continue;
      ctx.fillStyle = rgba(r > 0.9 ? TH.night.star : TH.night.starDim, (PSs ? 0.25 + 0.35 * Math.min(1, a) : Math.min(0.85, a * 1.1)) * sa);
      ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
    }
  }

  get R() { return this.baseR * this.k; }

  // v48: «Планы» — свои страны и города плавно гаснут, «Хочу» проявляются (~450 мс); «уменьшение движения» — сразу
  setPlans(on) {
    const to = on ? 1 : 0;
    if (this._plansTo === to) return;
    this._plansTo = to;
    if (reducedMotion()) { this.plans = to; this._plansAnim = null; }
    else this._plansAnim = { from: this.plans, t0: performance.now(), dur: 450 };
    this.dirty = true;
  }
  stepPlans() {
    const a = this._plansAnim; if (!a) return;
    const p = Math.min(1, (performance.now() - a.t0) / a.dur), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    this.plans = a.from + (this._plansTo - a.from) * e;
    if (p >= 1) { this.plans = this._plansTo; this._plansAnim = null; }
  }

  resize(w, h, cx, cy, baseR) {
    this.w = w; this.h = h; this.cx = cx; this.cy = cy; this.baseR = baseR;
    const c = this.canvas;
    const pw = Math.round(w * this.dpr), ph = Math.round(h * this.dpr);
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; c.style.width = w + 'px'; c.style.height = h + 'px'; }
    this.dirty = true;
  }

  // Матрица поворота: мир -> вид
  frame() {
    if (this._fl === this.lon0 && this._fp === this.lat0 && this._fm === this.mapMode) return;
    this._fl = this.lon0; this._fp = this.lat0; this._fm = this.mapMode;
    this._mx = wrapPi(this.lon0 * D2R - MAP_L0); this._my = mapY(Math.max(-90, Math.min(90, this.lat0)) * D2R);   // v28x: центр карты в её единицах
    const l = this.lon0 * D2R, p = this.lat0 * D2R;
    this.c0 = Math.cos(l); this.s0 = Math.sin(l); this.cp = Math.cos(p); this.sp = Math.sin(p);
  }
  view(X, Y, Z) {
    if (this.mapMode) {   // v28x: карта — [x − mx, y − my, 1 | −1 (за обрезом 84° с. / 60° ю.)]; вектор нормируется (дуги подняты над шаром)
      const L = Math.hypot(X, Y, Z) || 1, ph = Math.asin(Math.max(-1, Math.min(1, Z / L)));
      return [wrapPi(Math.atan2(Y, X) - MAP_L0) - this._mx, mapY(ph) - this._my, ph > MAP.N * D2R + 1e-9 || ph < MAP.S * D2R - 1e-9 ? -1 : 1];
    }
    const W = X * this.c0 + Y * this.s0, qx = Y * this.c0 - X * this.s0, qy = this.cp * Z - this.sp * W, qz = this.sp * Z + this.cp * W;
    if (this.curv >= 1) return [qx, qy, qz];
    const f = this.warpF(qz);   // Б3-2: при развороте view() отдаёт [d·ρ/R, cos(c·a)] — все места «cx + R·q[0]» и пороги «q[2] < …» работают без правок
    return f === f ? [qx * f, qy * f, Math.cos(this.curv * Math.acos(qz < -1 ? -1 : qz > 1 ? 1 : qz))] : [qx, qy, -1];
  }
  // Б3-2 (v273, Роман 17.12: «из страны глобуса красиво и плавно разворачивается в страну карты — чтобы не было округлости и выпуклости»):
  // единая формула с кривизной c = curv. Прямая: вид (x, y, z) → a = acos z, направление d = (x, y)/sin a → ρ = R·sin(c·a)/c
  // (c → 0: ρ = R·a — равнопромежуточная); видно, пока c·a < π/2 и a < 3,1. При c = 1 это ровно ортографическая проекция шара.
  // curvFrame — константы кадра: aMax, порог глубины hz = cos aMax и радиус края E (в долях R; клип и scissor — R·E)
  curvFrame() {
    const c = this.curv;
    if (this._cvc === c) return;
    this._cvc = c;
    const aMax = c >= 1 ? Math.PI / 2 : c > 1e-3 ? Math.min(Math.PI / 2 / c, 3.1) : 3.1;
    this._aMax = aMax; this._hz = c >= 1 ? 0 : Math.cos(aMax);
    this._E = c >= 1 ? 1 : c > 1e-3 ? Math.sin(c * aMax) / c : aMax;
  }
  get edgeR() { this.curvFrame(); return this.R * this._E; }
  // множитель к (qx, qy) вид-вектора при curv < 1 (экран = cx + R·qx·f); NaN — точка за краем карты
  warpF(qz) {
    this.curvFrame();
    const a = Math.acos(qz < -1 ? -1 : qz > 1 ? 1 : qz); if (a >= this._aMax) return NaN;
    const s = Math.sin(a); if (s < 1e-9) return 1;
    const c = this.curv; return (c > 1e-3 ? Math.sin(c * a) / c : a) / s;
  }
  // плоская карта (равнопромежуточная): масштаб = R пикселей на радиан, как в центре глобуса
  get fs() { return this.R; }
  wrapLon(d) { return ((d % 360) + 540) % 360 - 180; }
  project(lon, lat) {
    if (this.mapMode) {
      this.frame(); const R = this.R;
      return { x: this.cx + R * (wrapPi(lon * D2R - MAP_L0) - this._mx), y: this.cy - R * (mapY(lat * D2R) - this._my), visible: lat <= MAP.N && lat >= MAP.S, z: 1 };
    }
    if (this.flat) {
      const k = this.fs * D2R;
      return { x: this.cx + this.wrapLon(lon - this.lon0) * k, y: this.cy - (lat - this.lat0) * k, visible: true, z: 1 };
    }
    this.frame();
    const v = toVec(lon, lat), p = this.view(v[0], v[1], v[2]);
    return { x: this.cx + this.R * p[0], y: this.cy - this.R * p[1], visible: p[2] > 0, z: p[2] };
  }
  invert(sx, sy) {
    if (this.mapMode) {
      this.frame(); const x = (sx - this.cx) / this.R + this._mx, y = (this.cy - sy) / this.R + this._my;
      if (x < -Math.PI || x > Math.PI || y > MAP_YN || y < MAP_YS) return null;
      return [wrapPi(x + MAP_L0) / D2R, mapLat(y) / D2R];
    }
    if (this.flat) {
      const k = this.fs * D2R, lat = this.lat0 + (this.cy - sy) / k;
      if (lat > 90 || lat < -90) return null;
      return [this.wrapLon(this.lon0 + (sx - this.cx) / k), lat];
    }
    if (this.curv < 1) return azInvert(this.lon0, this.lat0, this.R, this.curv, sx - this.cx, sy - this.cy);   // Б3-2: обратная формула разворота
    const x = (sx - this.cx) / this.R, y = (this.cy - sy) / this.R, r2 = x * x + y * y;
    if (r2 > 1) return null;
    const z = Math.sqrt(1 - r2);
    this.frame();
    const Z = this.cp * y + this.sp * z, W = -this.sp * y + this.cp * z;
    const X = W * this.c0 - x * this.s0, Y = W * this.s0 + x * this.c0;
    return [Math.atan2(Y, X) / D2R, Math.asin(Math.max(-1, Math.min(1, Z))) / D2R];
  }

  get mapYN() { return MAP_YN; } get mapYS() { return MAP_YS; } get mapL0() { return MAP_L0; }
  // v28x: прямоугольник карты на экране [x0, y0, x1, y1]
  mapRect() { this.frame(); const R = this.R, cx = this.cx, cy = this.cy; return [cx + R * (-Math.PI - this._mx), cy - R * (MAP_YN - this._my), cx + R * (Math.PI - this._mx), cy - R * (MAP_YS - this._my)]; }
  // v28x: самый мелкий масштаб карты — вписана по ширине экрана
  mapMinK() { return this.w / (2 * Math.PI * this.baseR); }
  // v28x («карта должна быть всегда в рамках экрана»): k не меньше «по ширине»; по горизонтали край карты не заходит внутрь экрана;
  // по вертикали — в просвете mapBand: карта ниже просвета — по его середине, выше — края не заходят внутрь. Меняет lon0/lat0/k
  clampMap() {
    if (!this.mapMode || !this.w) return false;
    const kMin = this.mapMinK(); let ch = false;
    if (this.k < kMin) { this.k = kMin; ch = true; }
    this.frame();
    const R = this.R, cx = this.cx, cy = this.cy, w = this.w, B = this.mapBand || [0, this.h], bt = B[0], bb = B[1];
    let mx = this._mx, my = this._my;
    const xlo = cx / R - Math.PI, xhi = Math.PI - (w - cx) / R;
    mx = xlo > xhi ? (xlo + xhi) / 2 : Math.max(xlo, Math.min(xhi, mx));
    if (R * (MAP_YN - MAP_YS) <= bb - bt) my = (MAP_YN + MAP_YS) / 2 + ((bt + bb) / 2 - cy) / R;
    else my = Math.max(MAP_YS + (bb - cy) / R, Math.min(MAP_YN - (cy - bt) / R, my));
    if (Math.abs(mx - this._mx) > 1e-9 || Math.abs(my - this._my) > 1e-9) {
      this.lon0 = wrapPi(mx + MAP_L0) / D2R; this.lat0 = mapLat(my) / D2R; this.frame(); ch = true;
      this._mx = mx; this._my = my;   // точное значение (обратная Ньютоном — до 1e-9)
    }
    return ch;
  }
  // v28x: рамка главной части страны в единицах карты (x — рад от λ₀ без шва, y — mapY), острова — как в fitFor; null — контура нет
  mapBox(rings, points) {
    const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, n: 0 }, xs = [];
    const add = (lon, lat, ref) => {
      let x = wrapPi(lon * D2R - MAP_L0); if (ref != null) x = ref + wrapPi(x - ref);
      const y = mapY(Math.max(MAP.S, Math.min(MAP.N, lat)) * D2R);
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; b.n++; return x;
    };
    let ref = null;
    if (rings && rings.length) {
      const sorted = [...rings].sort((a, b) => b.area - a.area), main = sorted[0];
      for (const r of sorted) {
        const d = Math.acos(Math.max(-1, Math.min(1, r.c[0] * main.c[0] + r.c[1] * main.c[1] + r.c[2] * main.c[2])));
        if (!(r === main || (d < main.rad + 0.12 && r.area > main.area * 0.002))) continue;
        const st = Math.max(1, Math.floor(r.n / 600)), f = r.flat;
        for (let i = 0; i < r.n; i += st) ref = add(f[2 * i], f[2 * i + 1], ref);
      }
    }
    for (const q of points || []) if (q && Number.isFinite(q.lon)) ref = add(q.lon, q.lat, ref);
    void xs;
    if (!b.n) return null;
    if (b.x0 < -Math.PI) { b.x0 = -Math.PI; } if (b.x1 > Math.PI) { b.x1 = Math.PI; }
    return b;
  }
  // v28x: кольцо или линия на экране карты (рамка bbox; через шов — всегда да)
  mapOn(r) {
    this.frame();
    const b = r.bbox, R = this.R, xa = wrapPi(b[0] * D2R - MAP_L0), xb = xa + (b[2] - b[0]) * D2R;
    if (xb > Math.PI) return true;
    const x0 = this.cx + R * (xa - this._mx), x1 = this.cx + R * (xb - this._mx);
    const y0 = this.cy - R * (mapY(Math.min(90, b[3]) * D2R) - this._my), y1 = this.cy - R * (mapY(Math.max(-90, b[1]) * D2R) - this._my);
    return !(x1 < -4 || x0 > this.w + 4 || y1 < -4 || y0 > this.h + 4);
  }
  // v28x: линия на карте [x, y] в долях R от центра камеры; шов карты — разрыв (NaN)
  mapXY(X, Y, Z) { const L = Math.hypot(X, Y, Z) || 1; return [wrapPi(Math.atan2(Y, X) - MAP_L0) - this._mx, mapY(Math.asin(Math.max(-1, Math.min(1, Z / L)))) - this._my]; }

  // W-114 (бэклог: «Дыры на карте: 9 территорий открывают чужую страну или ничего»): тап ищет страну по тем контурам, что нарисованы
  // в этом кадре (geo10: 1:10m с k 4, отдельные контуры extra — Гвиана, Мартиника, Реюньон, Бонэйр, Шпицберген, Ватикан, Тувалу…),
  // а не по грубым borders-hi. Порядок:
  //  1) контур под пальцем: побеждает территория из extra (заморская земля поверх страны-хозяина; кольцо хозяина в borders-hi,
  //     повторяющее её землю, — тоже она), затем меньший контур; мелкая территория под пальцем — она;
  //  2) палец в воде: ближайшая суша в 2…12 pt (портовые столицы: Лиссабон, Копенгаген, Монровия…);
  //  3) мелкая территория (geo10 tiny, < 3000 км²): в воде — зона 22 pt (44 pt, как ui_tap44) вокруг её точки и центров её островов,
  //     если она ближе суши из п. 2; ближайшая выигрывает; на суше крупной страны (кольцо > 24 pt) — только сама отметка (кружок + 1 pt).
  // Анклавы (Ватикан, Сан-Марино) внутри Италии: с k ENCLAVE_K = 60 или когда анклав нарисован своей фигурой (больше 5 pt); мельче — Италия
  hitTest(sx, sy, ids) {
    const ll = this.invert(sx, sy);
    if (!ll) return null;
    const D = this.detail, ex = D && D.extra;
    const src = (ex && D.src(this, this.hi || this.lo)) || this.hi || this.lo;
    if (!src) return null;
    const ok = (id) => !!id && (!ids || ids.has(id));
    const kmPx = 6371 / this.R;
    const TM = D && D.tiny ? (this._tinyM && this._tinyM.src === D.tiny ? this._tinyM : (this._tinyM = Object.assign(new Map(D.tiny.map(t => [t.id, t])), { src: D.tiny }))) : null;
    const sizeOf = (t) => Math.sqrt(t.area || 0) / kmPx;   // «сторона» суши в pt, как в geo10.drawTiny
    const encOn = (id) => { if (!ENCLAVE.has(id)) return true; const t = TM && TM.get(id); return this.k >= ENCLAVE_K || (t && sizeOf(t) > 5); };
    // кольцо страны-хозяина в borders-hi, которое повторяет землю из extra (остров Шпицберген у Норвегии, Гвиана у Франции): рамки
    // пересекаются, площади в пределах ×5 — это земля территории из extra (её контур мельче и в точку столицы может не попасть)
    const dupOf = (id, r) => { if (!ex || ex.has(id)) return null; const b = r.bbox;
      for (const [eid, rs] of ex) { if (eid === id || !ok(eid) || !encOn(eid)) continue;
        for (const e of rs) { const c = e.bbox, ix = Math.min(b[2], c[2]) - Math.max(b[0], c[0]), iy = Math.min(b[3], c[3]) - Math.max(b[1], c[1]);
          if (ix <= 0 || iy <= 0 || !(e.area > r.area * 0.2 && e.area < r.area * 5)) continue;
          const I = ix * iy, U = (b[2] - b[0]) * (b[3] - b[1]) + (c[2] - c[0]) * (c[3] - c[1]) - I;   // рамки совпадают (IoU > 0,5), а не соседи (Суринам — Гвиана)
          if (I > U * 0.5) return eid; } }
      return null; };
    const polyAt = (lon, lat) => {
      let best = null, bx = 2, ba = Infinity, br = null;
      for (const [id, rings] of src) {
        if (!ok(id) || !encOn(id)) continue;
        const x = ex && ex.has(id) ? 0 : 1;
        if (x > bx) continue;
        for (const r of rings) {
          const b = r.bbox, L = r.wrap && lon < 0 && b[2] > 180 ? lon + 360 : lon;
          if (L < b[0] || L > b[2] || lat < b[1] || lat > b[3]) continue;
          if ((x < bx || r.area < ba) && pointInRing(L, lat, r.flat)) { best = id; bx = x; ba = r.area; br = r; }
        }
      }
      polyAt.area = ba; return (br && dupOf(best, br)) || best;
    };
    const P = polyAt(ll[0], ll[1]), pt = P && TM && TM.get(P), pBig = P && Math.sqrt(polyAt.area) * 111 / kmPx > 24;   // кольцо под пальцем крупнее отметки (Сеута у Гибралтара — нет)
    if (P && (pt || (ex && ex.has(P)))) return P;
    // 3) палец в воде: ближайшая суша в 2…12 pt (портовые столицы; большинство из 8 направлений на ближайшем радиусе)
    let L = null, ld = Infinity;
    if (!P) for (const rr of [2, 4, 6, 8, 10, 12]) {
      const cnt = new Map();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, q = this.invert(sx + rr * Math.cos(a), sy + rr * Math.sin(a));
        const id = q && polyAt(q[0], q[1]); if (id) cnt.set(id, (cnt.get(id) || 0) + 1);
      }
      if (cnt.size) { L = [...cnt].sort((a, b) => b[1] - a[1])[0][0]; ld = rr; break; }
    }
    // 2) мелкие территории рядом с пальцем: в воде — ближе, чем суша (ld); на суше крупной страны — только по самой отметке
    let T = null, td = ld;
    if (TM) {
      const hc = D._hitCtx || (typeof document !== 'undefined' ? (D._hitCtx = document.createElement('canvas').getContext('2d')) : null);
      const hull = new Set(); if (hc) for (const a of D._tinyAt || []) if (a.path && hc.isPointInPath(a.path, sx, sy)) hull.add(a.id);
      for (const t of TM.values()) {
        if (!ok(t.id) || !encOn(t.id)) continue;
        const size = sizeOf(t), mark = Math.max(3.2, Math.min(6, 3.2 + size * 0.4));
        const zone = P ? (size <= 5 && pBig ? mark + 1 : 0) : 22;
        if (!zone) continue;
        let d = hull.has(t.id) && !P ? 0 : Infinity;
        const q = this.project(t.lon, t.lat);
        if (q.visible) d = Math.min(d, Math.hypot(q.x - sx, q.y - sy));
        const cp = this.capPts && this.capPts.get(t.id), cq = cp && this.project(cp[0], cp[1]);   // столица (data/capitals.json, js/app.js)
        if (cq && cq.visible) d = Math.min(d, Math.hypot(cq.x - sx, cq.y - sy));
        if (!(d > zone && (q.visible ? d : 0) - t.km / kmPx > zone + 20)) {
          const own = src.get(t.id) || [], hl = this.hi || this.lo, hr = hl && hl !== src && hl.get(t.id);
          for (const r of hr ? own.concat(hr) : own) {   // острова архипелага (Тувалу, Бонэйр): центр каждого кольца; + borders-hi (Питкэрн на k 4–9 в 1:10m нет)
            const c = r.c; if (!c) continue;
            const w = this.project(Math.atan2(c[1], c[0]) / D2R, Math.asin(Math.max(-1, Math.min(1, c[2]))) / D2R);
            if (w.visible) d = Math.min(d, Math.hypot(w.x - sx, w.y - sy));
          }
        }
        if (d <= zone && d < td) { td = d; T = t.id; }
      }
    }
    return T || P || L || null;
  }
  // страна по координатам — по контурам, без сети (v59: и для импорта фото по геометкам)
  // v327 (Роман: «Спорные земли — одно правило везде», В10 А): borders-lo/hi «как у ООН», как и 1:10m (geo10) — Крым у Украины,
  // Голаны у Сирии, Северный Кипр у Кипра, Сомалиленд у Сомали; Газа (lo), Сеута и Мелилья, Гибралтар — отдельные кольца поверх
  // (у пересекающихся контуров побеждает меньший). Сверка — tests/ui_disputed.py
  // v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр тоже не считать Кипр», «Сахара ок»): изменено — Крым у России,
  // Северный Кипр — кольцо NCY, своя территория каталога XC (Роман: «Отдельная территория»; DISPUTED_AS в js/fields.js), вся Западная
  // Сахара (и западнее «стены») — EH, не Марокко
  countryAt(lon, lat, ids) {
    const src = this.hi || this.lo;
    if (!src) return null;
    let best = null, bestArea = Infinity;
    for (const [id, rings] of src) {
      if (ids && !ids.has(id)) continue;
      for (const r of rings) {
        const b = r.bbox, L = r.wrap && lon < 0 ? lon + 360 : lon;
        if (L < b[0] || L > b[2] || lat < b[1] || lat > b[3]) continue;
        if (pointInRing(L, lat, r.flat) && r.area < bestArea) { best = id; bestArea = r.area; }
      }
    }
    // W-114: заморские земли и территории без своего контура в borders-hi (Гвиана, Мартиника, Реюньон, Бонэйр, Шпицберген, Ватикан,
    // Тувалу… — data/geo/index.json, extra) лежат поверх страны-хозяина: точка в таком контуре — эта территория (фото, город поиска)
    const ex = this.detail && this.detail.extra;
    if (ex) { let eb = null, ea = Infinity;
      for (const [id, rings] of ex) { if (ids && !ids.has(id)) continue;
        for (const r of rings) { const b = r.bbox; if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue; if (r.area < ea && pointInRing(lon, lat, r.flat)) { eb = id; ea = r.area; } } }
      if (eb) return eb; }
    return best;
  }

  // v233 (Роман: «Б» — стопка флагов: тёмный диск + веер): состояние веера — { id ведущей страны, t0, dir 1 раскрыть / −1 свернуть }
  fanOpen(id) { this.fan = { id, t0: performance.now(), dir: 1 }; this.dirty = true; }
  fanClose() { if (!this.fan || this.fan.dir < 0) return; const p = this.fanP(this.fan.id); this.fan = { id: this.fan.id, t0: performance.now(), dir: -1, from: p }; this.dirty = true; }
  fanP(id) {
    const F = this.fan; if (!F || F.id !== id) return 0;
    const t = Math.min(1, (performance.now() - F.t0) / (reducedMotion() ? 1 : 240)), e = 1 - (1 - t) ** 3;
    if (t < 1) this._fanAnim = true;
    if (F.dir > 0) return e;
    if (t >= 1) { this.fan = null; return 0; }
    return (F.from ?? 1) * (1 - e);
  }
  // места флагов веера: до 5 — дугой над стопкой (шаг 52°), больше — по кругу. pM (ревью pL: веер тесный): радиус ≥ 28 pt,
  // между центрами соседних флагов ≥ 24 pt — зона касания каждого флага не меньше 22 pt (флаг 20 pt + поле)
  fanPos(x, y, j, n, mr) {
    const rr = n <= 5 ? Math.max(28, mr * 2.6) : Math.max(28, mr * 2.6, 12 / Math.sin(Math.PI / n));
    const a = n <= 5 ? (-90 + (j - (n - 1) / 2) * 52) * D2R : (-90 + j * 360 / n) * D2R;
    return [x + rr * Math.cos(a), y + rr * Math.sin(a)];
  }
  // Ближайший пин к точке (для тапа по маленьким странам)
  pinAt(sx, sy, radius = 16) {
    let best = null, bd = Infinity;
    for (const p of this._drawnPins || []) {
      const d = (p.x - sx) ** 2 + (p.y - sy) ** 2, rr = p.pin.kind === 'cluster' ? radius + 6 : radius;
      if (d < rr * rr && d < bd) { bd = d; best = p.pin; }
    }
    return best;
  }

  ringPath(path, r, R, cx, cy, round = 0) {
    if (this.mapMode) return this.ringPathMap(path, r, R, cx, cy);
    const { xyz, n } = r;
    // [x,y,isCut] — общий буфер на все контуры (без новых массивов на каждый кадр)
    let out = this._out;
    if (!out || out.length < n * 6 + 6) out = this._out = new Float64Array(Math.max(n * 6 + 6, out ? out.length * 2 : 4096));
    let o = 0;
    const c0 = this.c0, s0 = this.s0, cp = this.cp, sp = this.sp;
    const cv = this.curv < 1; if (cv) this.curvFrame();
    const hz = cv ? this._hz : 0, E = cv ? this._E : 1;   // Б3-2: при развороте край карты — не горизонт шара, а окружность R·E
    let px, py, pz, qx, qy, qz;
    { const X = xyz[3 * (n - 1)], Y = xyz[3 * (n - 1) + 1], Z = xyz[3 * (n - 1) + 2], W = X * c0 + Y * s0;
      px = Y * c0 - X * s0; py = cp * Z - sp * W; pz = sp * Z + cp * W; }
    const step = (X, Y, Z) => {
      const W = X * c0 + Y * s0;
      qx = Y * c0 - X * s0; qy = cp * Z - sp * W; qz = sp * Z + cp * W;
      const pin = pz >= hz, qin = qz >= hz;
      if (pin !== qin) {
        const t = (pz - hz) / (pz - qz);
        const ix = px + t * (qx - px), iy = py + t * (qy - py);
        const L = Math.hypot(ix, iy) || 1;
        out[o++] = ix / L * E; out[o++] = iy / L * E; out[o++] = 1;
      }
      if (qin) { if (cv) { const f = this.warpF(qz); if (f === f) { out[o++] = qx * f; out[o++] = qy * f; out[o++] = 0; } } else { out[o++] = qx; out[o++] = qy; out[o++] = 0; } }
      px = qx; py = qy; pz = qz;
    };
    // Б3-3: длинное прямое ребро (граница по параллели: Канада—США 49°, Алжир) на экране — не хорда, а линия по lon/lat, как растр полей:
    // ребро длиннее 0,5° и 6 px делится на куски ≤ 0,5° (запас буфера — ниже, по числу кусков)
    const fl = r.flat, DEN = fl && R > 60 ? 0.0087 : 0, mxE = DEN ? 6 / R : 0;
    for (let i = 0; i < n; i++) {
      const X = xyz[3 * i], Y = xyz[3 * i + 1], Z = xyz[3 * i + 2];
      if (DEN) {
        const j = i ? i - 1 : n - 1, ch = Math.abs(X - xyz[3 * j]) + Math.abs(Y - xyz[3 * j + 1]) + Math.abs(Z - xyz[3 * j + 2]);
        if (ch > DEN && ch > mxE) {
          const m = Math.min(48, Math.ceil(ch / DEN)), lo0 = fl[2 * j], la0 = fl[2 * j + 1], dlo = fl[2 * i] - lo0, dla = fl[2 * i + 1] - la0;
          if (Math.abs(dlo) < 90 && o + m * 6 + 12 > out.length) { const nb = new Float64Array(out.length * 2 + m * 6); nb.set(out); out = this._out = nb; }
          if (Math.abs(dlo) < 90) for (let q = 1; q < m; q++) { const v = toVec(lo0 + dlo * q / m, la0 + dla * q / m); step(v[0], v[1], v[2]); }
        }
      }
      step(X, Y, Z);
    }
    const m = o / 3;
    if (m < 3) return;
    // pH (ревьюер п.4): свои страны — углы длинных прямых границ скруглены (Египет): дуга радиусом до round px,
    // только где обе соседние стороны длиннее 12 px; изрезанный берег (короткие отрезки) не меняется. Контур за горизонтом — как раньше
    if (round > 0) {
      let cut = false; for (let i = 0; i < m; i++) if (out[3 * i + 2]) { cut = true; break; }
      if (!cut) {
        const P = []; let lx0 = 1e9, ly0 = 1e9;
        for (let i = 0; i < m; i++) { const x = cx + R * out[3 * i], y = cy - R * out[3 * i + 1]; if (Math.abs(x - lx0) + Math.abs(y - ly0) < 0.9) continue; P.push(x, y); lx0 = x; ly0 = y; }
        const k = P.length / 2; if (k < 4) return;   // pI: кольцо меньше 4 вершин после упрощения не рисуем
        const X = (i) => P[2 * ((i + k) % k)], Y = (i) => P[2 * ((i + k) % k) + 1];
        path.moveTo((X(-1) + X(0)) / 2, (Y(-1) + Y(0)) / 2);
        for (let i = 0; i < k; i++) {
          const l1 = Math.hypot(X(i) - X(i - 1), Y(i) - Y(i - 1)), l2 = Math.hypot(X(i + 1) - X(i), Y(i + 1) - Y(i));
          // pI (регресс pH: «спицы» островов): у острого угла касательная дуги уходила далеко за соседние вершины —
          // радиус ограничен так, чтобы точка касания не дальше трети стороны; углы острее 35° не скругляем
          if (l1 >= 12 && l2 >= 12) {
            const ax = X(i - 1) - X(i), ay = Y(i - 1) - Y(i), bx = X(i + 1) - X(i), by = Y(i + 1) - Y(i);
            const cs = Math.max(-1, Math.min(1, (ax * bx + ay * by) / (l1 * l2))), th = Math.acos(cs);   // угол между сторонами
            if (th > 0.61 && th < 3.1) { const rr = Math.min(round, Math.tan(th / 2) * Math.min(l1, l2) / 3); path.arcTo(X(i), Y(i), X(i + 1), Y(i + 1), rr); }
            else path.lineTo(X(i), Y(i));
          } else path.lineTo(X(i), Y(i));
        }
        path.closePath(); return;
      }
    }
    // v60 (dev.md п.4): точки ближе TOL px к последней выведенной пропускаем — на общем виде почти все отрезки короче пикселя.
    // Точки на краю диска (вход/выход за горизонт) не пропускаем никогда.
    const TOL = 0.9 / R;
    let lx = out[0], ly = out[1];
    path.moveTo(cx + R * lx, cy - R * ly);
    for (let i = 1; i <= m; i++) {
      const a = (i - 1) % m, b = i % m;
      if (!out[3 * b + 2] && i < m) {
        const bx = out[3 * b], by = out[3 * b + 1];
        if (Math.abs(bx - lx) + Math.abs(by - ly) < TOL && i < m - 1) continue;
        lx = bx; ly = by;
        path.lineTo(cx + R * bx, cy - R * by);
        continue;
      }
      if (out[3 * a + 2] && out[3 * b + 2]) {
        // идём по краю диска от точки выхода к точке входа
        const a0 = Math.atan2(out[3 * a + 1], out[3 * a]);
        let d = Math.atan2(out[3 * b + 1], out[3 * b]) - a0;
        if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
        const steps = Math.max(2, Math.ceil(Math.abs(d) / 0.05));
        for (let s = 1; s <= steps; s++) {
          const ang = a0 + (d * s) / steps;
          path.lineTo(cx + R * E * Math.cos(ang), cy - R * E * Math.sin(ang));
        }
        lx = E * Math.cos(a0 + d); ly = E * Math.sin(a0 + d);
      } else if (i < m) {
        lx = out[3 * b]; ly = out[3 * b + 1];
        path.lineTo(cx + R * lx, cy - R * ly);
      }
    }
    path.closePath();
  }

  // v28x: контур на карте Паттерсона: долготы разворачиваются без шва (через шов — копии ±360°, лишнее закрывает клип карты),
  // точки ближе 0,9 px к предыдущей пропускаются (как ringPath на шаре)
  ringPathMap(path, r, R, cx, cy) {
    this.frame();
    const f = r.flat, n = r.n, mx = this._mx, my = this._my, TOL = 0.9 / R;
    let xs = this._mxs; if (!xs || xs.length < n) xs = this._mxs = new Float64Array(Math.max(n, 4096));
    let ys = this._mys; if (!ys || ys.length < n) ys = this._mys = new Float64Array(Math.max(n, 4096));
    let x = wrapPi(f[0] * D2R - MAP_L0), lo = x, hi = x;
    for (let i = 0; i < n; i++) {
      if (i) { x += wrapPi((f[2 * i] - f[2 * i - 2]) * D2R); if (x < lo) lo = x; if (x > hi) hi = x; }
      xs[i] = x; ys[i] = mapY(Math.max(-90, Math.min(90, f[2 * i + 1])) * D2R);
    }
    for (const o of [0, -2 * Math.PI, 2 * Math.PI]) {
      if (hi + o < -Math.PI || lo + o > Math.PI) continue;
      let lx = xs[0] + o, ly = ys[0];
      path.moveTo(cx + R * (lx - mx), cy - R * (ly - my));
      for (let i = 1; i < n; i++) {
        const px = xs[i] + o, py = ys[i];
        if (Math.abs(px - lx) + Math.abs(py - ly) < TOL && i < n - 1) continue;
        lx = px; ly = py; path.lineTo(cx + R * (px - mx), cy - R * (py - my));
      }
      path.closePath();
    }
  }

  // контур на плоской карте: кольцо сдвигается на ±360°, чтобы быть ближе к центру; рисуются видимые копии
  ringPathFlat(path, r) {
    const k = this.fs * D2R, f = r.flat, n = r.n, b = r.bbox;
    const mid = (b[0] + b[2]) / 2, base = this.cx + (this.wrapLon(mid - this.lon0) - mid) * k;
    const W = 360 * k;
    for (let copy = -1; copy <= 1; copy++) {
      const ox = base + copy * W;
      const x0 = ox + b[0] * k, x1 = ox + b[2] * k;
      if (x1 < -4 || x0 > this.w + 4) continue;
      const y0 = this.cy - (b[3] - this.lat0) * k, y1 = this.cy - (b[1] - this.lat0) * k;
      if (y1 < -4 || y0 > this.h + 4) continue;
      // v60: прореживание по пикселю, как на глобусе
      const tol = 0.9 / k;
      let lx = f[0], ly = f[1];
      path.moveTo(ox + lx * k, this.cy - (ly - this.lat0) * k);
      for (let i = 1; i < n; i++) {
        const x = f[2 * i], y = f[2 * i + 1];
        if (Math.abs(x - lx) + Math.abs(y - ly) < tol && i < n - 1) continue;
        lx = x; ly = y;
        path.lineTo(ox + x * k, this.cy - (y - this.lat0) * k);
      }
      path.closePath();
    }
  }

  graticule(ctx, R, cx, cy) {
    ctx.beginPath();
    const line = (pts) => {
      let pen = false;
      for (const [lo, la] of pts) {
        const v = toVec(lo, la), p = this.view(v[0], v[1], v[2]);
        if (p[2] > 0) {
          const x = cx + R * p[0], y = cy - R * p[1];
          pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
          pen = true;
        } else pen = false;
      }
    };
    // вариант В: шар паспорта — сетка через 15°, меридианы сходятся у полюсов (cards.js gratPath)
    const P = G.scheme.pass, st = P ? 15 : 30, sm = P ? 2 : 4, la0 = P ? 90 : 80, pa0 = P ? 75 : 60;
    for (let lon = -180; lon < 180; lon += st) { const pts = []; for (let la = -la0; la <= la0; la += sm) pts.push([lon, la]); line(pts); }
    for (let lat = -pa0; lat <= pa0; lat += st) { const pts = []; for (let lo = -180; lo <= 180; lo += sm) pts.push([lo, lat]); line(pts); }
    ctx.strokeStyle = G.scheme.grat;
    ctx.lineWidth = 1;
    if (P && this.k > 3) ctx.globalAlpha = Math.max(0.55, 1 - (this.k - 3) / 10);   // pE: вблизи сетка тише
    ctx.stroke(); ctx.globalAlpha = 1;
  }

  // ---- r4/light: свет и материал (только «Паспорт», ?lit=1) ----
  // ky: доля «шара» (1 на k ≤ 1,5 → 0 на k ≥ 4,5): эффекты объёма уходят, когда шар стал картой
  litK() { return Math.max(0, Math.min(1, (4.5 - this.k) / 3)); }
  // фон: тихое глубокое небо за шаром (акцент 5 %) + виньетка углов + мягкая тень-окклюзия под шаром
  litBack(ctx, R, cx, cy) {
    const A = mix(G.scheme.halo || '#9B6BFF', '#7E8DFF', 0.4), kk = this.litK(), W = this.w, H = this.h;
    { // pI (ревьюер): почти чёрное небо — #0B0D1A в середине → #04050A по краям, шар «висит»
      const g0 = ctx.createRadialGradient(W / 2, H * 0.47, 0, W / 2, H * 0.47, Math.hypot(W, H) * 0.6);
      g0.addColorStop(0, '#0B0D1A'); g0.addColorStop(1, '#04050A'); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H); return; }
    let g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 2.1);
    g.addColorStop(0, rgba(A, 0.075 * kk)); g.addColorStop(0.35, rgba(A, 0.03 * kk)); g.addColorStop(1, rgba(A, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // виньетка — углы экрана на 28 % темнее (ночь #040508)
    g = ctx.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.45, W / 2, H * 0.42, Math.hypot(W, H) * 0.62);
    g.addColorStop(0, 'rgba(4,5,8,0)'); g.addColorStop(1, 'rgba(4,5,8,0.42)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    return;   // pG: окклюзию под шаром не рисуем (spec-light P2-7: «рекомендую не делать»)
    // окклюзия: эллипс 1,6 R × 0,22 R под южным краем, сдвинут от света вправо; #000 0,55 → 0
    ctx.save(); ctx.translate(cx + R * 0.08, cy + R * 1.04); ctx.scale(1, 0.16);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.85);
    g.addColorStop(0, rgba('#000000', 0.55 * kk)); g.addColorStop(0.5, rgba('#000000', 0.22 * kk)); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R * 0.85, 0, 7); ctx.fill(); ctx.restore();
  }
  // ореол в три слоя: (1) тонкая яркая кромка 0→1,5 %; (2) свечение, сдвинутое к свету (двухцентровой градиент: слева сверху
  // толщина ×1,9, справа снизу ×0,5); (3) широкий «воздух» до 1,45 R на 4 %
  litHalo(ctx, R, cx, cy, A) {
    const ring = (x1, y1, r1, stops) => {
      const g = ctx.createRadialGradient(cx, cy, R, x1, y1, r1);
      for (const [t, c, a] of stops) g.addColorStop(t, rgba(c, a));
      ctx.save(); ctx.beginPath(); ctx.arc(x1, y1, r1, 0, 7); ctx.arc(cx, cy, R, 2 * Math.PI, 0, true); ctx.fillStyle = g; ctx.fill('evenodd'); ctx.restore();
    };
    // pI (ревьюер): атмосфера — внешнее свечение 28 pt от #7A6BFF · 0,45 у края до 0 (по всему кругу), линия края — в «ободке»
    void ring;
    // v29x (план глобуса п. 9): ореол по свету — один двухцентровой радиальный градиент (стоимость та же, что у ровного кольца:
    // одна заливка по кольцу, без промежуточных холстов). Свет — тот же, что в шейдере полей (сверху слева, экранный вектор
    // (−0,69; −0,72)). Начальный круг градиента — внутри диска, касается края со стороны света (центр +7 pt к свету, радиус R − 7):
    // там у края t = 0 — полная сила; к ночной стороне край дальше от начального круга — t растёт, ореол слабее. Конечный круг —
    // центр +2 pt к свету, радиус R + 28. Расчёт (R 180): сила у края — свет 1 (0,54; было ровно 0,45), 45° — 0,84, терминатор
    // (90°) — 0,55, 135° — 0,41, ночь — 0,35; ширина свечения 30 → 28 → 26 pt. Цвет тот же (#7A6BFF). Плюс тонкая светлая кромка
    // лимба (линия 1,2 pt, #7A6BFF + 40 % белого) — по тому же закону (конусный градиент; нет его на iOS < 16,1 — кромки нет)
    // v301 (Роман 18.12: «ореол — тоже в цвет палитры конечно же»): цвет ореола — от акцента; для Фиолета прежний #7A6BFF
    const HC = HALO[PASS.skin] || '#6F8DFF';   // v336 (Роман 19.12: «у World ореол подобрать правильный»): барвинок — продолжает голубую кромку шара. v334: «Синий» #308EDF, «Чёрный» #95A3B5 (как у Codex); «World» — прежний. v308 (Роман 18.12: «плохо в цвет акцента ореол красить — верни как было, и он по умолчанию для всех»): отмена v301
    const variant=m6Visual(),m10D=variant==='D',m6C=variant==='C'||m10D;
    const lx = -0.69 / 0.9967, ly = -0.72 / 0.9967, s0 = m6C ? Math.min(m10D?5.0:5.5,R*.035) : 7, e0 = m6C ? 1.6 : 2, RO = R + (m6C?Math.max(14,Math.min(m10D?22:24,R*.13)):28);
    const g = ctx.createRadialGradient(cx + lx * s0, cy + ly * s0, Math.max(0, R - s0), cx + lx * e0, cy + ly * e0, RO);
    if(m10D){
      // Same seven stops, one ring, one limb. Precompute the normalized falloff
      // once; a cooler narrow rim, softer outer falloff, approved skin hue retained.
      m10HaloStops??=[0,.08,.2,.4,.65,.82,1].map(t=>[t,.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t),.21*Math.exp(-12*t)]);
      for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));
    }else if(m6C){
      // Two smoothly decaying density scales, taper both to zero at the outer edge.
      // Keep the approved accent; only the narrow, lit limb is slightly desaturated.
      for(const t of [0,.08,.2,.4,.65,.82,1]){
        const al=.43*(.72*Math.exp(-7.3*t)+.28*Math.exp(-2.2*t))*(1-t*t);
        g.addColorStop(t,rgba(mix(HC,'#D6E4FF',.17*Math.exp(-13*t)),al));
      }
    }else for (const [t, al] of [[0, 0.45], [0.18, 0.26], [0.45, 0.1], [0.75, 0.03], [1, 0]]) g.addColorStop(t, rgba(HC, al));   // v304 (разбор Команды дизайна п. 5): свечение ×1,0 вместо ×1,2 — без «неона»
    ctx.save(); ctx.beginPath(); ctx.arc(cx + lx * e0, cy + ly * e0, RO, 0, 7); ctx.arc(cx, cy, R, 2 * Math.PI, 0, true); ctx.fillStyle = g; ctx.fill('evenodd');
    if (typeof ctx.createConicGradient === 'function') {
      ctx.lineWidth = m6C?.66:0.75; ctx.strokeStyle = haloMask(ctx, cx, cy, 0.5, mix(HC, '#FFFFFF', 0.4));   // v304: кромка 1,2 → 0,75 pt — край шара резче
      ctx.beginPath(); ctx.arc(cx, cy, R + 0.4, 0, 7); ctx.stroke();
    }
    ctx.restore();
  }
  // океан: мягкий блик-specular со стороны света — широкое пятно 0,62 R (8 %) и «горячая точка» 0,16 R (9 %), холодный #C8D4FF
  litOcean(ctx, R, cx, cy) {
    const kk = this.litK(); if (kk <= 0) return;
    const sx = cx - R * 0.36, sy = cy - R * 0.42;
    let g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.62);
    g.addColorStop(0, rgba('#C8D4FF', 0.17 * kk)); g.addColorStop(0.45, rgba('#C8D4FF', 0.06 * kk));   // pH: блик воды заметнее g.addColorStop(1, 'rgba(200,212,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.16);
    g.addColorStop(0, rgba('#E6ECFF', 0.12 * kk)); g.addColorStop(1, 'rgba(230,236,255,0)');
    ctx.fillStyle = g; ctx.fillRect(sx - R * 0.16, sy - R * 0.16, R * 0.32, R * 0.32);
  }
  // Френель: внутри диска у края — светлее со стороны света (акцент + 35 % белого, 0,34), в тени — почти нет (0,06)
  litFresnel(ctx, R, cx, cy) {
    const A = mix(G.scheme.halo, '#7E8DFF', 0.4), hi = mix(A, '#FFFFFF', 0.35);
    let g = ctx.createRadialGradient(cx + R * 0.035, cy + R * 0.045, R * 0.9, cx, cy, R);
    g.addColorStop(0, rgba(hi, 0)); g.addColorStop(0.7, rgba(hi, 0.04)); g.addColorStop(1, rgba(hi, 0.22));
    ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R);
    g.addColorStop(0, rgba(A, 0)); g.addColorStop(1, rgba(A, 0.08));
    ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  }
  // эмаль своих стран: фаска (свет сверху-слева, тень снизу-справа, смещённые штрихи внутри клипа), кромка 1 px,
  // глазурь — блик на эмали со стороны света (на шаре — пятно, вблизи — косая полоса по экрану)
  bevel(own, a, la, dc, d) {
    const ctx = this.ctx, dp = this.dpr, Wp = ctx.canvas.width, Hp = ctx.canvas.height;
    const mk = () => { const c = document.createElement('canvas'); c.width = Wp; c.height = Hp; return c; };
    const B = this._bv || (this._bv = { m: mk(), b: mk() });
    if (B.m.width !== Wp || B.m.height !== Hp) { B.m.width = B.b.width = Wp; B.m.height = B.b.height = Hp; }
    const m = B.m.getContext('2d'), b = B.b.getContext('2d');
    m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, Wp, Hp); m.setTransform(dp, 0, 0, dp, 0, 0); m.fillStyle = '#FFF'; m.fill(own);
    const off = d * dp;
    for (const [sx, sy, col, al] of [[off, off * 1.2, '#FFFFFF', la], [-off, -off * 1.2, dc, 1]]) {
      b.globalCompositeOperation = 'source-over'; b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, Wp, Hp);
      b.drawImage(B.m, 0, 0); b.globalCompositeOperation = 'destination-out'; b.drawImage(B.m, sx, sy);
      b.globalCompositeOperation = 'source-in'; b.fillStyle = col; b.fillRect(0, 0, Wp, Hp);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = a * al; ctx.drawImage(B.b, 0, 0); ctx.restore();
    }
  }
  litEnamel(ctx, own, a, R, cx, cy, edgeC, big = own) {
    const fr = !!G.scheme.frost, kk = this.litK(), W = this.w, H = this.h;
    const dark = fr ? '#7F93B3' : '#45257D', d = 1.1;
    // pH (ревьюер п.2): фаска — по внешнему контуру всей «своей» области (маска: заливка минус она же со сдвигом),
    // внутренние границы между своими странами её не получают; во время жеста фаски нет (скорость), проявляется в покое
    if (true) this.bevel(own, a, fr ? 0.9 : 0.34, rgba(dark, fr ? 0.35 : 0.3), d);
    ctx.save(); ctx.globalAlpha = a; ctx.clip(own);
    if (kk > 0) {   // pG: глазурь — source-over белым (на iOS 'screen' дороже)
      const sx = cx - R * 0.36, sy = cy - R * 0.42;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, R * 0.75);
      g.addColorStop(0, rgba('#FFFFFF', (fr ? 0.10 : 0.08) * kk)); g.addColorStop(0.4, rgba('#FFFFFF', (fr ? 0.04 : 0.03) * kk));   // pI: блик глазури не светлее #B49CFF   // pH: глазурь тише — Фиолет насыщеннее g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(Math.max(0, cx - R), Math.max(0, cy - R), Math.min(W, 2 * R), Math.min(H, 2 * R));
    }
    if (kk < 1) {   // вблизи: косая глазурь — широкая полоса 9 % по диагонали экрана
      const g = ctx.createLinearGradient(0, 0, W, H * 0.6);
      const b = (fr ? 0.05 : 0.10) * (1 - kk);
      g.addColorStop(0, rgba('#FFFFFF', b)); g.addColorStop(0.32, rgba('#FFFFFF', b * 0.25)); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
    ctx.globalAlpha = a; ctx.strokeStyle = rgba(edgeC, this.k < 2 ? 0.2 : 0.55); ctx.lineWidth = this.k < 2 ? 0.6 : 0.9; ctx.stroke(own); ctx.globalAlpha = 1;   // pH: на шаре внутренние границы своих тише
  }

  drawBack(ctx, R, cx, cy) {
      // v138: nightK (0…1) — переход заставки «ночь → день» в светлой теме: звёзды и тёмный ореол (nightAtm) гаснут, светлые проявляются
      // v140: starK — звёзды гаснут, пока светлеет небо (до смены темы); null — как обычно
      const nk = this.nightK == null ? null : this.nightK, sa = (TH.night.stars === false ? nk || 0 : 1) * (this.starK == null ? 1 : this.starK);
      // v286 (Роман 18.12: «заставка — делать с нуля»): haloK (0…1) — заставка проявляет свечение у шара вместе с ним; null — как обычно
      const hk = this.haloK == null ? 1 : this.haloK;
      if (hk < 1) { ctx.save(); ctx.globalAlpha = hk; }
      if (LIT && !this.flat && !this.textured && G.scheme.pass && R < 3 * Math.max(this.w, this.h) && hk > 0) this.litBack(ctx, R, cx, cy);
      if (hk < 1) ctx.restore();
      // звёзды
      const PSs = LIT && G.scheme.pass && !this.textured; let si = 0;
      for (const [x, y, r, a] of (this.flat || !sa || !this.textured ? [] : this.stars)) {   // v125: в светлой теме звёзд нет   // v29x («Звёзды B»): без фото-слоя ближние звёзды рисует drawFarStars (сдвиг в жесте)
        if (this.textured && Math.hypot(x * this.w - cx, y * this.h - cy) < R * 1.02) continue;
        if (PSs) { if (si++ % 2) continue; if (Math.hypot(x * this.w - cx, y * this.h - cy) < R + 40) continue; }   // pI: звёзд вдвое меньше, у края шара их нет
        ctx.fillStyle = rgba(r > 0.9 ? TH.night.star : TH.night.starDim, (PSs ? 0.25 + 0.35 * Math.min(1, a) : Math.min(0.85, a * 1.1)) * sa);
        ctx.beginPath(); ctx.arc(x * this.w, y * this.h, r, 0, 7); ctx.fill();
      }
      // v107: синее свечение атмосферы вокруг диска, нарастающее в чёрную ночь (TH.night.atm: стопы от 1 R до 1,7 R).
      // Только за краем диска (evenodd) — шар не туманится. Во всех режимах, кроме плоской карты.
      // v122: внутренний круг — ровно 2π против часовой (было arc(…, 0, 7, true): против часовой «0 → 7» — это лишь 2π − 0,72 рад,
      // сектор 0…41° справа внизу замыкался хордой, и градиент ореола ложился на сам шар — «синий кусок справа»)
      // v125 (светлая тема «Голубой мрамор»): мягкая тень под шаром, смещена вниз — [цвет, сила, сдвиг в R, радиус в R]
      if (!this.flat && TH.night.shadow && nk !== 1 && R < 3 * Math.max(this.w, this.h)) {
        const [sc, sa0, dy, sr] = TH.night.shadow, oy = cy + R * dy, sa = sa0 * (1 - (nk || 0));
        const g = ctx.createRadialGradient(cx, oy, R * 0.92, cx, oy, R * sr + 18);
        g.addColorStop(0, rgba(sc, sa)); g.addColorStop(0.35, rgba(sc, sa * 0.45)); g.addColorStop(1, rgba(sc, 0));
        ctx.save(); ctx.beginPath(); ctx.arc(cx, oy, R * sr + 18, 0, 7); ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 2 * Math.PI, 0, true); ctx.fillStyle = g; ctx.fill('evenodd'); ctx.restore();
      }
      // вариант В: ореол шара «Схемы» — цветом акцента, как «небо» над шаром паспорта (cards.js passHalo)
      const PS = !this.textured && G.scheme.pass && G.scheme.halo;
      const ATM = PS ? [[1.0, PS, 0.42], [1.02, PS, 0.24], [1.07, PS, 0.10], [1.18, PS, 0.03], [1.32, PS, 0]] : TH.night.atm;
      if (hk < 1) { ctx.save(); ctx.globalAlpha = hk; }
      if (hk <= 0) {}
      else if (LIT && PS && !this.flat && R < 3 * Math.max(this.w, this.h)) this.litHalo(ctx, R, cx, cy, mix(PS, '#7E8DFF', 0.4));   // pH: атмосфера сине-фиолетовая — Фиолет остаётся «моим»
      else if (!this.flat && R < 3 * Math.max(this.w, this.h)) {
        for (const [st, k] of nk == null ? [[ATM, 1]] : [[TH.night.atm, 1 - nk], [this.nightAtm || TH.night.atm, nk]]) {
          if (k <= 0) continue;
          const r1 = st[st.length - 1][0], g = ctx.createRadialGradient(cx, cy, R, cx, cy, R * r1);
          for (const [r, c, a] of st) g.addColorStop((r - 1) / (r1 - 1), rgba(c, a * k));
          ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * r1, 0, 7); ctx.moveTo(cx + R, cy); ctx.arc(cx, cy, R, 2 * Math.PI, 0, true); ctx.fillStyle = g; ctx.fill('evenodd'); ctx.restore();
        }
      }
      if (hk < 1) ctx.restore();
  }

  render() {
    // v244: разбор времени кадра для bench (?bench=1): куски render по именам, только когда включён window.__bprof
    const PF = window.__bprof ? (this._pf = {}) : null, T0 = (n, f) => { if (!PF) return f(); const t = performance.now(); try { return f(); } finally { PF[n] = (PF[n] || 0) + performance.now() - t; } };
    this.stepPlans();
    if (this.beforeRender) T0('before', () => this.beforeRender(this));
    const MM = this.mapMode; if (MM) this.clampMap();   // v28x: карта — всегда в рамках экрана (после любых жестов, полётов и смены раскладки)
    const ctx = this.ctx, dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    T0('frame', () => this.frame());
    const R = this.R, cx = this.cx, cy = this.cy;
    this.checkSky?.(cx,cy,R,MM||this.curv<.99);
    // Б3-2: при развороте (curv < 1) край карты — окружность R·E; фон (небо, звёзды, ореол) и ободок тают на c 1 → 0,7
    this.curvFrame(); const RE = R * this._E, bgA = Math.max(0, Math.min(1, (this.curv - 0.7) / 0.3));

    const T = this.textured;
    // v238: шар рисует шейдер полей на своём холсте под этим — фон кладём только кольцом вокруг диска (clip evenodd), без заливки
    // океана под шаром и без выреза destination-out в fields.draw; когда диск накрывает весь экран — фон не рисуем вовсе.
    // Картинка та же (под шаром фон всё равно вырезался), но на k > 3,5 за кадр уходят три полноэкранных прохода Canvas 2D
    const useF = !T && !this.flat && G.scheme.pass && this.decor && !G.scheme.pal && fields().ok && fields().ready;
    this._noPunch = useF;
    const covered = useF && Math.hypot(Math.max(cx, this.w - cx), Math.max(cy, this.h - cy)) < RE - 2;
    if (this.decor && !covered && bgA > 0 && !MM) {   // v28x: у карты нет неба, звёзд и ореола — вокруг ночь страницы
      if (useF) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, this.w, this.h); ctx.arc(cx, cy, RE, 0, 7); ctx.clip('evenodd'); }
      if (bgA < 1) { if (!useF) ctx.save(); ctx.globalAlpha = bgA; }
      // pH: фон (небо, звёзды, ореол в 3 слоя) не зависит от поворота — рисуется один раз в offscreen и кладётся одним drawImage;
      // пересобирается при смене центра, радиуса, размера или темы (во время щипка — каждый кадр, как раньше)
      const ckey = [cx, cy, R, this.w, this.h, dpr, G.scheme.halo, G.scheme.pass, this.textured, this.flat, TH.night.atm, this.stars && this.stars.length, PASS.skin, m6Visual()].join('|');
      const cacheOk = LIT && this.nightK == null && this.starK == null && this.haloK == null;   // v286: + haloK заставки
      if (cacheOk) {
        const bc = this._bgc || (this._bgc = { cv: document.createElement('canvas'), key: '' });
        if (bc.key !== ckey) {
          if(m8Perf()){
            // Preserve a same-size backing store during zoom/layout. Save/restore
            // keeps the context pristine; clear the entire physical pixel area.
            if(bc.cv.width!==ctx.canvas.width)bc.cv.width=ctx.canvas.width;
            if(bc.cv.height!==ctx.canvas.height)bc.cv.height=ctx.canvas.height;
            const c2=bc.cv.getContext('2d');
            c2.save();
            try{
              c2.setTransform(1,0,0,1,0,0);c2.clearRect(0,0,bc.cv.width,bc.cv.height);
              c2.setTransform(dpr,0,0,dpr,0,0);this.drawBack(c2,R,cx,cy);
            }finally{c2.restore();}
            bc.key=ckey;
          }else{
            bc.cv.width = ctx.canvas.width; bc.cv.height = ctx.canvas.height;
            const c2 = bc.cv.getContext('2d'); c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, this.w, this.h);
            this.drawBack(c2, R, cx, cy); bc.key = ckey;
          }
        }
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bc.cv, 0, 0); ctx.restore();
      } else this.drawBack(ctx, R, cx, cy);
      this.drawFarStars(ctx, R, cx, cy);   // v29x (план глобуса п. 13): дальний слой — поверх кэша фона, вне кэша (сдвигается в жесте)
      if (useF || bgA < 1) ctx.restore();
    }
    // океан (в режиме «схема»; в фото-режимах под нами Земля на WebGL)
    const lx = cx - R * 0.3, ly = cy - R * 0.35;
    if (!T && !this.flat && !useF && !MM) {
      const og = ctx.createRadialGradient(lx, ly, 0, lx, ly, R * 1.5);
      og.addColorStop(0, G.scheme.water0); if (G.scheme.pass) og.addColorStop(0.55, mix(G.scheme.water0, G.scheme.water1, 0.6)); og.addColorStop(1, G.scheme.water1);   // «Схема»: вода темнее суши #2E3D5E, как на плоской карте
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    }

    ctx.save();
    const FL = this.flat, fk = this.fs * D2R;
    this._FG = false;
    if (FL) {
      const top = cy - (90 - this.lat0) * fk, bot = cy + (90 + this.lat0) * fk;
      ctx.beginPath(); ctx.rect(0, top, this.w, bot - top); ctx.clip();
      if (!T) { ctx.fillStyle = G.scheme.water1; ctx.fillRect(0, top, this.w, bot - top); }
    } else {
      const mr = MM ? this.mapRect() : null;   // v28x: клип карты — её прямоугольник
      ctx.beginPath(); if (MM) ctx.rect(mr[0], mr[1], mr[2] - mr[0], mr[3] - mr[1]); else ctx.arc(cx, cy, RE, 0, 7); ctx.clip();
      // pJ (круг 7, по образцу Codex): «Паспорт» — весь шар одним проходом шейдера по «полям» (js/fields.js); заливки, рельеф,
      // контуры и тени canvas не рисуются — одна и та же картинка в жесте и в покое
      this._FG = false;
      if (!T && G.scheme.pass && this.decor && !G.scheme.pal && (fields().ok || fields().lost)) {   // v28x (план глобуса п. 3): контекст потерян — тёмный шар, а не 2D-подмена
        this._frost = !!G.scheme.frost;
        // pK: вспышка «загорания» — в шейдере (контур и заливка инеем по маске id), как в pI: до 0,45 заливки нет, потом вспышка
        const ig0 = this.ignite, igP0 = ig0 ? Math.min(1, (performance.now() - ig0.t0) / ig0.dur) : 1;
        let igI = null; this._igU = null;
        if (ig0 && igP0 < 1) {
          const ss = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
          const flash = igP0 < 0.45 ? 0 : Math.sin(Math.PI * ss(0.45, 1, igP0)) * (1 - ss(0.75, 1, igP0) * 0.4);
          this._igU = [ss(0, 0.3, igP0) * (1 - ss(0.7, 1, igP0)), flash]; igI = { ids: ig0.ids, id: ig0.id, ph: igP0 < 0.45 ? 'a' : 'b' };
        }
        fields().setLut(this, this.styles, this.selected, this.plans || 0, this.isoOf || (() => null), igI);
        this._fAgain = false; const _tf = performance.now(); this._FG = T0('gl', () => fields().draw(ctx, this)); this._msF = performance.now() - _tf;   // v241: время полей (bench)
        if (!this._FG && (fields().ok || fields().lost)) {   // поля ещё грузятся — тёмный шар, без векторной подмены
          ctx.fillStyle = '#0A1022'; if (MM) ctx.fillRect(mr[0], mr[1], mr[2] - mr[0], mr[3] - mr[1]); else ctx.fillRect(cx - RE, cy - RE, 2 * RE, 2 * RE);
          // v271 (Роман: «глобус отрисовывается от дома, без чёрного экрана»): заставка полей больше не ждёт — пока их нет,
          // на тёмном шаре тонкие берега из грубых контуров (lo), чтобы круг проявления не открывал пустой диск; контур кэшируется по виду
          if (this.lo) { const fb = this._fbc || (this._fbc = {}), key = [this.lon0, this.lat0, R, cx, cy, this.curv, MM].join('|');
            if (fb.key !== key) { const P = new Path2D(); for (const [, rings] of this.lo) for (const r of rings) { const c = r.c, v = this.view(c[0], c[1], c[2]); if (v[2] < -r.sinRad || R * r.sinRad < 0.6) continue; this.ringPath(P, r, R, cx, cy); } fb.key = key; fb.P = P; }
            ctx.strokeStyle = rgba(G.frost, 0.18); ctx.lineWidth = 0.8; ctx.lineJoin = 'round'; ctx.stroke(fb.P); }
          this._FG = true; }
      }
    }
    if (!this._FG && this.canvas.id === 'globe' && window._fields) window._fields.clearDom();   // pK: шар не по полям (снимок, плоская карта) — холст полей пуст
    if (window.__bskip && window.__bskip.has('2d')) { ctx.restore(); this.dirty = !!this._fAgain; return; }   // v243: опыт ?skip=2d — без слоя Canvas 2D (границы, подписи, пины), только шейдер
    if (this._FG) {} else {
      if (!FL) {
      if (!T) this.graticule(ctx, R, cx, cy);
      // r4/relief: батиметрия — под сушей: шельф светлее (#243A6B), глубина темнее; вблизи (k > 12) тише
      // pG (п.3): ступени глубины — 5 плавных поясов (шейдер), блик воды сверху
      const RLX = false;   // pJ (мерцание): в жесте тот же проход, что в покое   // pH: в жесте вблизи — один проход рельефа (см. drawBoth)
      // pI: шар (k < 1,8) — запечённая основа «ночной физической карты» в WebGL со светом в шейдере; к k 2,6 переходит в векторную карту
      let BA = !T && G.scheme.pass && this.decor && !OLDR && !G.scheme.pal ? Math.max(0, Math.min(1, (2.6 - this.k) / 0.8)) : 0;
      if (!T && G.scheme.pass && this.decor && !OLDR && !RLX && BA < 1) relief().drawSea(ctx, this, 1);
      if (BA > 0 && !relief().drawBase(ctx, this, BA)) BA = 0;
      this._BA = BA;
      if (!T && LIT && G.scheme.pass && BA < 1) { ctx.save(); ctx.globalAlpha = 1 - BA; this.litOcean(ctx, R, cx, cy); ctx.restore(); }
      }
    }

    let src = (!G.scheme.pass && (this.interacting || this.moving) && !this.spinOnly && this.lo) ? this.lo : (this.hi || this.lo);   // pJ: «Паспорт» — одни контуры в жесте и в покое   // pI: полёт к карточке — как покой
    // вариант Б: с уровня страны — контуры Natural Earth 1:10m «как у ООН» из клеток кадра (geo10.js); остальные — прежние
    if (this.detail && !FL) src = this.detail.src(this, src) || src;
    this._srcCur = src; this._srcFine = !!(this.detail && !FL && this.k >= 4 && this.detail.idx);   // pE: для «чья территория»
    // «Путь»: страна загорается ~0,7 с — обводка песком → заливка янтарём со вспышкой → обычный вид
    const ig = this.ignite, igP = ig ? Math.min(1, (performance.now() - ig.t0) / ig.dur) : 1;
    if (ig && igP >= 1) this.ignite = null;
    // v60 (dev.md п.5): вспышка не перестраивает мир на каждом кадре — контуры перестраиваются только на границе фаз
    // (до 0,45 — страна без заливки, после — обычная), а сама вспышка рисуется поверх по кэшированному контуру paths.ign
    const igOn = ig && igP < 1, igPh = igOn ? (igP < 0.45 ? 'a' : 'b') : '';
    const igKey = igOn ? (ig.ids ? [...ig.ids].join() : ig.id) + igPh : '';
    const igHas = (id) => igOn && (ig.ids ? ig.ids.has(id) : id === ig.id);
    if (src && !this._FG) {
      // контуры кэшируются: если вид, данные и выделение не менялись (догрузилась картинка, сменилась подпись) — те же Path2D
      const pk = this._pk || (this._pk = {});
      const same = pk.ig === igKey && pk.src === src && pk.styles === this.styles && pk.sel === this.selected && pk.flat === FL && pk.cv === this.curv &&
        pk.lon === this.lon0 && pk.lat === this.lat0 && pk.R === R && pk.cx === cx && pk.cy === cy && pk.w === this.w && pk.h === this.h;
      // v125: светлая «Схема» — политический атлас: у каждой страны своя краска из 6 (хэш id), свои — та же краска насыщеннее
      const PAL = !T && G.scheme.pal, same0 = same && pk.pal === PAL;
      const paths = same0 ? pk.paths : { ownBig: new Path2D(), ant: new Path2D(), base: new Path2D(), visited: new Path2D(), lived: new Path2D(), wish: new Path2D(), dim: new Path2D(), transit: new Path2D(), sel: new Path2D(), ign: new Path2D(),
        po: PAL ? PAL.other.map(() => new Path2D()) : null, pm: PAL ? PAL.mine.map(() => new Path2D()) : null, pw: PAL ? PAL.mine.map(() => new Path2D()) : null };
      pk.pal = PAL;
      if (!same0) Object.assign(pk, { ig: igKey, src, styles: this.styles, sel: this.selected, flat: FL, cv: this.curv, lon: this.lon0, lat: this.lat0, R, cx, cy, w: this.w, h: this.h, paths });
      if (!same0) for (const [id, rings] of src) {
        let st = this.styles.get(id);
        let pi = -1; if (PAL && PAL.idx) pi = PAL.idx[id] ?? 0; else if (PAL) { let hsh = 7; for (let q = 0; q < id.length; q++) hsh = (hsh * 31 + id.charCodeAt(q)) >>> 0; pi = hsh % PAL.other.length; }
        const igHere = igHas(id);
        if (igHere && igP < 0.45) st = null;                 // первая фаза: заливки ещё нет, только контур
        const key = id === this.selected && !(igHere && igP < 0.45) ? 'sel' : (st || 'base');
        for (const r of rings) {
          if (igHere) { if (FL) this.ringPathFlat(paths.ign, r); else this.ringPath(paths.ign, r, R, cx, cy); }
          if (FL) { if (fk * r.rad / D2R < 0.35 && key === 'base') continue; this.ringPathFlat(paths[key], r); if (pi >= 0) this.ringPathFlat(palPath(paths, key, st, pi), r); continue; }
          const c = r.c, v = this.view(c[0], c[1], c[2]);
          if (v[2] < -r.sinRad) continue;                   // целиком за горизонтом
          if (r.rad < 1.4 && v[2] > 0) {                     // за краем экрана
            const sx = cx + R * v[0], sy = cy - R * v[1], rr = R * r.sinRad + 4;
            if (sx + rr < 0 || sx - rr > this.w || sy + rr < 0 || sy - rr > this.h) continue;
          }
          if (R * r.sinRad < 0.35 && key === 'base') continue; // пылинки
          // pE: материк Антарктиды разрезан по меридиану до полюса — его контур не обводим границей (был «шов» по 0°)
          if (id === '010' && key === 'base' && !FL && !T && G.scheme.pass) { this.ringPath(paths.ant, r, R, cx, cy); continue; }
          // pG (п.5): без фиолетовой «крошки» — островок своей страны мельче 2 px на экране красится сушей, а не Фиолетом
          if (!T && G.scheme.pass && (key === 'visited' || key === 'lived') && R * r.sinRad < 3) { this.ringPath(paths.base, r, R, cx, cy); continue; }   // pH: порог 3 px
          if (!T && G.scheme.pass && (key === 'visited' || key === 'lived')) { this.ringPath(paths[key], r, R, cx, cy, this.k < 2 ? 24 : 10); continue; }   // pI: на шаре радиус 24 px
          this.ringPath(paths[key], r, R, cx, cy);
          if (pi >= 0) this.ringPath(palPath(paths, key, st, pi), r, R, cx, cy);
        }
      }
      ctx.lineJoin = 'round';
      // v48: доля «Планов» — свои страны (visited/lived) видны на 1−m, «Хочу» — на m; при m = 0 «Хочу» не рисуется вовсе
      const m = this.plans, aMine = 1 - m, aWish = m;
      // выбранная страна: заливка цветом статуса, только если этот слой сейчас виден
      const selSt0 = this.styles.get(this.selected);
      const selSt = selSt0 === 'wish' ? (m >= 0.5 ? 'wish' : null) : selSt0 && m >= 0.5 ? null : selSt0;
      if (T) {
        // фото-режим: свои страны светятся поверх снимка, чужие — только тонкая граница
        // «свет там, где вы были»: свечение своих стран делает шейдер (маска), здесь — только тонкие границы
        // v135 (Роман: «Спутник — база, День и ночь наносится на Спутник»): границы и «иней» своих стран на «Дне и ночи» те же, что на «Спутнике»
        const night = false;
        // обводки ~2 px и заметная заливка — карта читается и на солнце
        const lw = Math.min(2, 1.3 + R / 1200) * (G.frostW || 1);   // v125: на светлом снимке иней тоньше
        ctx.strokeStyle = night ? G.borderNight : G.border; ctx.lineWidth = 0.6; ctx.stroke(paths.base);
        // свои страны гаснут в «Планах»: их обводка уходит в тонкую границу, как у чужих
        if (aMine < 1) { ctx.globalAlpha = 1 - aMine; ctx.stroke(paths.visited); ctx.stroke(paths.lived); ctx.stroke(paths.transit); }
        if (aMine > 0) {
          ctx.globalAlpha = aMine;
          // v107: «Был» — светлый «иней»: тёмная подложка контура (держит его на снегу и в пустыне) → заливка → светлый контур
          ctx.strokeStyle = rgba(G.frostUnderC || G.pinEdge, G.frostUnder * GUI_FROST); ctx.lineWidth = lw + 2.4; ctx.stroke(paths.visited); ctx.stroke(paths.lived);
          ctx.fillStyle = rgba(G.frost, night ? G.frostFill * 0.8 : G.frostFill); ctx.fill(paths.visited);
          ctx.strokeStyle = rgba(G.frost, G.frostStroke * GUI_FROST); ctx.lineWidth = lw; ctx.stroke(paths.visited);   // glob-ui: иней тише — главная линия на шаре дуга
          // v79: «Путь» с выбранной страной — остальные свои страны приглушены: тонкий контур инея без заливки
          ctx.strokeStyle = rgba(G.frost, 0.32); ctx.lineWidth = 1; ctx.stroke(paths.dim);
          // транзит — тихий нейтральный пунктир, заливка едва заметна
          ctx.fillStyle = rgba(G.neutral, 0.08); ctx.fill(paths.transit);
          ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = rgba(G.neutral, 0.6); ctx.lineWidth = Math.max(1.2, lw - 0.4); ctx.stroke(paths.transit); ctx.restore();
          // «Жили» — тот же иней, плотнее
          ctx.fillStyle = rgba(G.frost, G.frostLived); ctx.fill(paths.lived);
          ctx.strokeStyle = G.frost; ctx.lineWidth = lw; ctx.stroke(paths.lived);
        }
        // «Хочу» (только в «Планах»): голубая заливка и сплошная граница на тёмной подложке — видна и на океане
        ctx.globalAlpha = 1 - aWish;
        ctx.strokeStyle = night ? G.borderNight : G.border; ctx.lineWidth = 0.6; ctx.stroke(paths.wish);
        if (aWish > 0) {
          ctx.globalAlpha = aWish;
          // v126 (Роман: «страны „Хочу“ зарисовываются так же»): тот же «иней», что у своих стран
          ctx.strokeStyle = rgba(G.frostUnderC || G.pinEdge, G.frostUnder); ctx.lineWidth = lw + 2.4; ctx.stroke(paths.wish);
          ctx.fillStyle = rgba(G.frost, night ? G.frostFill * 0.8 : G.frostFill); ctx.fill(paths.wish);
          ctx.strokeStyle = rgba(G.frost, G.frostStroke); ctx.lineWidth = lw; ctx.stroke(paths.wish);
        }
        ctx.globalAlpha = 1;
        // выбранная: заливка цветом статуса, белая обводка 3 px без свечения
        ctx.fillStyle = selSt ? rgba(G.frost, 0.30) : 'rgba(255,255,255,0.08)'; ctx.fill(paths.sel);
        // выбранная: белая обводка 2,5 px на тёмной подложке 5 px (картограф) — не акцентом, чтобы не спорить с домом
        ctx.strokeStyle = G.selUnder; ctx.lineWidth = 5; ctx.stroke(paths.sel);
        ctx.strokeStyle = G.sel; ctx.lineWidth = 2.5; ctx.stroke(paths.sel);
      } else {
      const PS = G.scheme.pass && !PAL, kk = this.k;
      // pD: тонкий светлый берег — контур всех стран штрихом под заливкой: внутри суши его закрывает заливка, остаётся только
      // наружная половина над водой (внутренние границы не задевает)
      const BA = this._BA || 0;
      if (PS && G.scheme.coast && BA < 1) {
        ctx.globalAlpha = 1 - BA; ctx.strokeStyle = G.scheme.coast; ctx.lineWidth = Math.min(1.6, 1.0 + kk * 0.03);   // pG: берег тоньше
        ctx.stroke(paths.base); ctx.stroke(paths.ant); ctx.stroke(paths.dim); ctx.stroke(paths.transit); ctx.stroke(paths.visited); ctx.stroke(paths.lived); ctx.stroke(paths.wish); ctx.stroke(paths.sel);
      }
      ctx.globalAlpha = 1 - BA;   // pI: на шаре чужая суша — из основы, векторной заливки нет
      if (BA < 1) { ctx.fillStyle = G.scheme.land; ctx.fill(paths.ant); ctx.fill(paths.base); ctx.fill(paths.dim); ctx.fill(paths.transit); ctx.fill(paths.visited); ctx.fill(paths.lived); ctx.fill(paths.wish); }
      ctx.globalAlpha = 1;
      if (PAL) { PAL.other.forEach((c, i) => { ctx.fillStyle = c; ctx.fill(paths.po[i]); ctx.fill(paths.pm[i]); ctx.fill(paths.pw[i]); }); }
      if (PAL && aWish > 0) { ctx.globalAlpha = aWish; PAL.mine.forEach((c, i) => { ctx.fillStyle = c; ctx.fill(paths.pw[i]); }); ctx.globalAlpha = 1; }   // v126 → v125: «Хочу» в «Планах» — как свои
      if (PAL && aMine > 0) {
        // v125: свои страны атласа — та же краска на ступень насыщеннее; приглушённые в «Пути» — лёгкий тон контура
        ctx.globalAlpha = aMine; PAL.mine.forEach((c, i) => { ctx.fillStyle = c; ctx.fill(paths.pm[i]); });
        ctx.globalAlpha = aMine * 0.3; ctx.fillStyle = G.scheme.mineEdge; ctx.fill(paths.dim);
      } else if (aMine > 0) {
        // вариант В: на шаре свои страны — плотный акцент (как в паспорте); вблизи заливка тише (k 4 → 14: 100 % → 55 %),
        // чтобы на уровне города акцент не был сплошной плитой и реки, озёра, подписи читались
        // pD: свои страны — перелив акцента по шару (светлее к свету слева сверху, глубже к краю), вблизи заливка тише (до 42 %)
        // pE (ревью): заливка при приближении НЕ гаснет — Фиолет #8660E6…#B38CFF, иней #DCE5F0…#EAF1FA на всех k
        const pk2 = 1;
        if (PS) {   // pG (п.5): эмаль приподнята — лёгкая тень на море вниз-вправо и мягкий ореол по краю (прямые края Египта не «режут»)
          const own0 = new Path2D(); own0.addPath(paths.visited); own0.addPath(paths.lived);
          ctx.save(); ctx.globalAlpha = aMine;
          for (const [d, al] of [[3.2, 0.16], [1.6, 0.26]]) { ctx.translate(d, d * 1.3); ctx.fillStyle = `rgba(4,4,14,${al})`; ctx.fill(own0); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); }
          ctx.lineJoin = 'round'; ctx.strokeStyle = rgba(G.scheme.frost ? '#FFFFFF' : G.scheme.ownA, G.scheme.frost ? 0.18 : 0.16); ctx.lineWidth = 6; ctx.stroke(own0);
          ctx.restore();
        }
        ctx.globalAlpha = aMine * pk2 * (PS ? fillAmount() : 1);   // v29x: яркость заливки своих (запасной холст без полей; шар — шейдер uFl)
        if (PS && G.scheme.ownA) {
          // pF: на шаре перелив идёт по диску (к свету светлее, к краю глубже); с k 1,5 → 3,5 он плавно переходит в перелив
          // по экрану #A57BFF (северо-запад) → #8F60F5 (юго-восток) — вблизи заливка не плоская
          const A0 = G.scheme.ownA, fr = G.scheme.frost, t = Math.max(0, Math.min(1, (this.k - 1.5) / 2));
          // r4/art: эксперимент В — палитра по уровням: та же заливка, но с k 4 → 20 на ступень глубже (светлота −6…−9 %),
          // чтобы на плане города Фиолет был фоном, а белые подписи и маркер — главным (заливка не гаснет, меняется только тон)
          const dz = window._artx && window._artx.pal ? Math.max(0, Math.min(1, Math.log(this.k / 4) / Math.log(5))) : 0;
          const L = (a, b) => a + (b - a) * t;
          const og2 = ctx.createLinearGradient(L(cx - R * 0.75, 0), L(cy - R * 0.85, 0), L(cx + R * 0.75, this.w), L(cy + R * 0.85, this.h));
          og2.addColorStop(0, fr ? mix('#F2F6FC', '#E1E8F2', dz) : mix(mix(mix(A0, '#FFFFFF', 0.2), mix(A0, '#FFFFFF', 0.1), t), '#9466F8', dz));
          og2.addColorStop(0.45, fr ? mix('#EAF1FA', '#D6DFEB', dz) : mix(A0, '#8659F0', dz));
          og2.addColorStop(1, fr ? mix('#DCE5F0', '#C8D3E2', dz) : mix(mix(mix(A0, '#623BAB', 0.35), mix(A0, '#7F54D6', 0.3), t), '#7449E0', dz));
          ctx.fillStyle = og2; ctx.fill(paths.visited); ctx.fill(paths.lived);
          if (BA > 0 && !fr) {   // pI (ревьюер): на шаре Фиолет глубже — #7C4DFF, на свету не светлее #A68BFF, к краю #4A2BA6 (как затемнение основы)
            const rg = ctx.createRadialGradient(cx - R * 0.32, cy - R * 0.38, 0, cx - R * 0.1, cy - R * 0.12, R * 1.2);
            const VI = A0.toUpperCase() === '#9B6BFF';   // v29x: не Фиолет — те же ступени от цвета акцента
            rg.addColorStop(0, VI ? '#9E7EFF' : mix(A0, '#FFFFFF', 0.1)); rg.addColorStop(0.32, VI ? '#8457FF' : A0); rg.addColorStop(0.62, VI ? '#7C4DFF' : mix(A0, '#000000', 0.08)); rg.addColorStop(0.86, VI ? '#5F3AD0' : mix(A0, '#000000', 0.25)); rg.addColorStop(1, VI ? '#4A2BA6' : mix(A0, '#000000', 0.4));
            ctx.globalAlpha = aMine * BA * fillAmount(); ctx.fillStyle = rg; ctx.fill(paths.visited); ctx.fill(paths.lived); ctx.globalAlpha = aMine * pk2 * fillAmount();
          }
        } else {
        ctx.fillStyle = G.scheme.visited; ctx.fill(paths.visited);
        ctx.fillStyle = G.scheme.lived; ctx.fill(paths.lived);
        }
        ctx.globalAlpha = aMine * (PS ? 0.25 : 0.3); ctx.fillStyle = PS && G.scheme.ownA ? G.scheme.ownA : G.scheme.visited; ctx.fill(paths.dim);
        ctx.globalAlpha = aMine * 0.25; ctx.fill(paths.transit);   // v102: транзит — заливка ~25%, пунктир ниже
      }
      if (aWish > 0 && !PAL) { ctx.globalAlpha = aWish; ctx.fillStyle = G.scheme.visited; ctx.fill(paths.wish); }   // v126: как свои страны
      ctx.globalAlpha = 1;
      ctx.fillStyle = selSt === 'wish' ? G.scheme.sel : selSt === 'lived' ? G.scheme.lived : selSt ? G.scheme.sel : G.scheme.other;
      if (!PAL) ctx.fill(paths.sel);   // v125: в атласе выбранная остаётся своей краской, выделяет её обводка
      // pD: отмывка рельефа — поверх суши и своих стран, под границами; с k 6 → 14 уходит (данные высот ~20 км)
      // pF: вблизи (k ≥ 10) отмывка остаётся только внутри своих стран, на четверть силы — объём Апеннин и Альп на заливке
      if (PS && this.decor && !FL) {
        if (OLDR) {
        const FRm = G.scheme.frost ? 0.3 : 1, ra = Math.max(0, Math.min(1, (14 - kk) / 8));
        if (kk < 10) { if (ra > 0) relief().draw(ctx, this, ra * FRm); }
        else if (aMine > 0 && !this.interacting && !this.moving) { ctx.save();   // во время жеста вблизи — без отмывки (экономия ~10 мс), появляется в покое
           const own0 = new Path2D(); own0.addPath(paths.visited); own0.addPath(paths.lived); ctx.clip(own0); relief().draw(ctx, this, Math.max(ra, 0.3) * FRm); ctx.restore(); }
        } else {
          // r4/relief: подробная отмывка (2,4 км) на всех k до 20 — на всей суше; иней ×0,45; на шаре чуть тише у края (в шейдере)
          // pG (п.4, направление 2): чужая суша — тихий рельеф (0,6), свои страны — полный «светящийся рельеф» (второй слой по клипу своих)
          const own1 = new Path2D(); own1.addPath(paths.visited); own1.addPath(paths.lived);
          // pH (ревьюер п.2): на шаре (k < 2) — наоборот: чужие континенты рельефнее (0,9, «физический глобус»), на Фиолете отмывка
          // вдвое слабее и сглажена (без «мятой фольги»); к k 2,8 — как в pG (чужая 0,6, своя ≈0,85). Иней вблизи — не меньше 0,6
          const gq = Math.max(0, Math.min(1, (kk - 1.8) / 1.0)), fa = 1.0 + (0.6 - 1.0) * gq, oa = 0.3 + (0.85 - 0.3) * gq;   // pI: на шаре рельеф Фиолета 0,3 — цвет глубже
          if (false) { if (BA < 1) { ctx.save(); ctx.globalAlpha = 1 - BA; relief().blur = kk < 2 ? 1 : 0; relief().drawBoth(ctx, this, (G.scheme.frost ? 0.6 : 1) * (kk < 2 ? 0.8 : 1)); relief().blur = 0; ctx.restore(); } }
          else {
          const notOwn = new Path2D(); notOwn.rect(-10, -10, this.w + 20, this.h + 20); notOwn.addPath(own1);
          const FRa = G.scheme.frost ? (kk > 12 ? 0.62 : 0.45) : 1;
          relief().draw(ctx, this, FRa * (kk > 20 ? Math.max(0.15, 1 - (kk - 20) / 40) : 1),   /* pI: за k 20 данных 2,4 км мало — рельеф плавно стихает к k 60 */ undefined, [{ a: fa * (1 - BA), clip: notOwn, rule: 'evenodd' }, { a: aMine * oa, clip: own1 }], 1 - gq);
          }
        }
      }
      const bw = PS ? Math.min(0.8, 0.4 + R / 2500) : Math.min(1.2, 0.5 + R / 2000);   // pG (п.4): тонкие границы
      ctx.strokeStyle = G.scheme.edge; ctx.lineWidth = bw;
      ctx.stroke(paths.base); ctx.stroke(paths.visited); ctx.stroke(paths.lived); ctx.stroke(paths.wish); ctx.stroke(paths.dim); ctx.stroke(paths.transit);
      // v125: светлый атлас — контур своих стран (и «Хочу» в «Планах», v126) ≥ 3 : 1 к суше (заливка пастельная); свои и чужие различаются не только цветом
      // v151: «иней» своих стран на «Схеме» — тёмная подложка под белой линией (как на «Спутнике»): свои видны по контуру, не только по цвету
      if (aMine > 0 && G.scheme.mineUnder) { ctx.globalAlpha = aMine; ctx.strokeStyle = G.scheme.mineUnder; ctx.lineWidth = bw + 2.6; ctx.stroke(paths.visited); ctx.stroke(paths.lived); ctx.globalAlpha = 1; }
      if (aMine > 0 && PS && G.scheme.ownInk) {
        // pD: внутреннее свечение по контуру своих стран (как в паспорте): широкие мягкие штрихи внутри контура + чёткая кромка.
        // Вблизи заливка стихает, а свечение и кромка остаются — страна читается
        const own = new Path2D(); own.addPath(paths.visited); own.addPath(paths.lived);
        const ink = G.scheme.ownInk, near = Math.max(0, Math.min(1, (kk - 3) / 9));
        ctx.save(); ctx.globalAlpha = aMine; ctx.clip(own);
        // pE (ревью): кромка 1,5 px светлым акцентом + мягкий ореол 3–4 px внутрь (0,2), без «неона»
        const edgeC = G.scheme.frost ? '#FFFFFF' : mix(G.scheme.ownA, '#FFFFFF', 0.45);
        if (!LIT) for (const [w, a] of [[8, 0.08], [4, 0.2]]) { ctx.strokeStyle = rgba(edgeC, a); ctx.lineWidth = w; ctx.stroke(own); }   // pG: с эмалью внутреннее свечение не нужно — двойной контур
        ctx.restore();
        if (LIT) this.litEnamel(ctx, own, aMine, R, cx, cy, edgeC, paths.ownBig);
        else { ctx.globalAlpha = aMine; ctx.strokeStyle = rgba(edgeC, 0.95); ctx.lineWidth = 1.5; ctx.stroke(own); ctx.globalAlpha = 1; }
      } else if (aMine > 0 && G.scheme.mineEdge) { ctx.globalAlpha = aMine; ctx.strokeStyle = G.scheme.mineEdge; ctx.lineWidth = bw + 0.5; ctx.stroke(paths.visited); ctx.stroke(paths.lived); ctx.globalAlpha = 1; }
      if (aWish > 0 && G.scheme.mineUnder) { ctx.globalAlpha = aWish; ctx.strokeStyle = G.scheme.mineUnder; ctx.lineWidth = bw + 2.6; ctx.stroke(paths.wish); ctx.globalAlpha = 1; }
      if (aWish > 0 && G.scheme.mineEdge) { ctx.globalAlpha = aWish; ctx.strokeStyle = G.scheme.mineEdge; ctx.lineWidth = bw + 0.5; ctx.stroke(paths.wish); ctx.globalAlpha = 1; }
      if (aMine > 0) { ctx.save(); ctx.globalAlpha = aMine; ctx.setLineDash([4, 3]); ctx.strokeStyle = rgba(G.scheme.neutral || G.neutral, 0.8); ctx.lineWidth = 1.4; ctx.stroke(paths.transit); ctx.restore(); }
      ctx.strokeStyle = G.selUnder; ctx.lineWidth = 4.5; ctx.stroke(paths.sel);
      ctx.strokeStyle = G.sel; ctx.lineWidth = 2.5; ctx.stroke(paths.sel);
      }
      if (ig && igP < 1) {
        const ss = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
        const a1 = ss(0, 0.3, igP), flash = igP < 0.45 ? 0 : Math.sin(Math.PI * ss(0.45, 1, igP)) * (1 - ss(0.75, 1, igP) * 0.4);
        // снимок под страной уже «проснулся» (маска) — прикрываем его и открываем вместе со вспышкой
        if (T && igP < 0.6) { ctx.fillStyle = rgba(G.pinEdge, 0.45 * (1 - ss(0.3, 0.6, igP))); ctx.fill(paths.ign); }
        if (flash > 0) { ctx.fillStyle = rgba(G.frost, +(0.45 * flash).toFixed(3)); ctx.fill(paths.ign); }
        ctx.strokeStyle = rgba(G.frost, +(a1 * (1 - ss(0.7, 1, igP))).toFixed(3)); ctx.lineWidth = 2.5; ctx.stroke(paths.ign);
      }
    }

    // вариант Б: реки, озёра, острова, пунктир спорных участков и кружки мелких стран — во всех трёх режимах, каждый своим цветом
    if (this.detail && !FL && !this._FG) this.detail.drawUnder(ctx, this, G, T);
    // pK: реки поверх шара полей. pM (ревью pL: реки гасились по пинам прошлого кадра): рисуются после пинов этого кадра — см. ниже
    // затенение к краю
    if (this._FG) { /* pJ: объём шара — в шейдере */ } else if (!T && !FL && G.scheme.pass && !G.scheme.pal) {
      // pD: объём шара. 1) мягкий свет слева сверху; 2) тень к противоположной стороне; 3) затемнение к краю (limb);
      // 4) тонкая атмосфера акцента изнутри у самого края. Вблизи (k > 3) свет и тень уходят — плоскость карты ровная
      const fk = Math.max(0, Math.min(1, (4.5 - this.k) / 2.5));
      if (fk > 0) {
        // pH: свет, тень, край и Френель — 5 градиентов — в offscreen по (cx, cy, R); на кадре один drawImage
        const sk = [cx, cy, R, this.w, this.h, dpr, G.scheme.halo].join('|'), sc = this._shc || (this._shc = { cv: document.createElement('canvas'), key: '' });
        if (sc.key !== sk) {
          sc.cv.width = this.ctx.canvas.width; sc.cv.height = this.ctx.canvas.height; sc.key = sk;
          const ctx = sc.cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, this.w, this.h);
          ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
        let gr = ctx.createRadialGradient(lx, ly, 0, lx, ly, R * 1.05);
        gr.addColorStop(0, 'rgba(196,208,255,0.11)'); gr.addColorStop(0.5, 'rgba(196,208,255,0.035)'); gr.addColorStop(1, 'rgba(196,208,255,0)');   // pH: свет ярче
        ctx.fillStyle = gr; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        // pG (п.1): свет с одной стороны (слева сверху), к краю — мягкое затемнение индиго, не чёрное
        gr = ctx.createRadialGradient(lx, ly, R * 0.5, lx, ly, R * 1.65);
        gr.addColorStop(0, 'rgba(8,8,26,0)'); gr.addColorStop(0.45, 'rgba(8,8,26,0.12)'); gr.addColorStop(0.75, 'rgba(8,8,26,0.36)'); gr.addColorStop(1, 'rgba(8,8,26,0.58)');   // pH: шар — предмет: теневая сторона глубже (индиго, не чёрная)
        ctx.fillStyle = gr; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        gr = ctx.createRadialGradient(cx, cy, R * 0.7, cx, cy, R);
        gr.addColorStop(0, 'rgba(8,8,26,0)'); gr.addColorStop(0.6, 'rgba(8,8,26,0.05)'); gr.addColorStop(0.88, 'rgba(8,8,26,0.16)'); gr.addColorStop(1, 'rgba(8,8,26,0.3)');
        ctx.fillStyle = gr; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        if (LIT && G.scheme.halo) this.litFresnel(ctx, R, cx, cy);
        else if (G.scheme.halo) {
          gr = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R);
          gr.addColorStop(0, rgba(G.scheme.halo, 0)); gr.addColorStop(0.7, rgba(G.scheme.halo, 0.05)); gr.addColorStop(1, rgba(G.scheme.halo, 0.26));
          ctx.fillStyle = gr; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
        }
          ctx.restore();
        }
        const BA = this._BA || 0;
        ctx.save(); ctx.globalAlpha = fk * (1 - BA); ctx.setTransform(1, 0, 0, 1, 0, 0); if (BA < 1) ctx.drawImage(sc.cv, 0, 0);
        ctx.restore();
        if (BA > 0) {   // pI: основа освещена в шейдере; поверх — только Френель #8C9BFF по краю, pow(1−μ, 3)·0,40 (и на своих странах)
          const fr = ctx.createRadialGradient(cx, cy, R * 0.72, cx, cy, R);
          for (const [t, al] of [[0, 0], [0.55, 0.035], [0.75, 0.08], [0.88, 0.15], [0.95, 0.24], [1, 0.4]]) fr.addColorStop(t, rgba('#8C9BFF', al));
          ctx.save(); ctx.globalAlpha = BA; ctx.fillStyle = fr; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill(); ctx.restore();
        }
      }
    } else if (!T && !FL) {
      const sh = ctx.createRadialGradient(lx, ly, R * 0.75, lx, ly, R * 1.45);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, G.scheme.shade || 'rgba(0,0,0,0.55)');   // v125: светлый атлас — тень мягкая, синеватая
      ctx.fillStyle = sh;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    }
    ctx.restore();

    // ободок (Б3-2: при развороте тает вместе с фоном)
    if (this.decor && !T && !FL && bgA > 0 && !MM) {
      ctx.save(); ctx.globalAlpha = bgA;
      if (LIT && G.scheme.pass && G.scheme.rimC && (this._BA || 0) > 0) {   // pI: тонкая линия края 1 pt #C9BEFF · 0,7
        // v29x (план глобуса п. 9): линия края — по свету, как ореол: со стороны света 0,7, у терминатора ≈ 0,36, в ночи 0,18
        if (typeof ctx.createConicGradient === 'function') {
          ctx.strokeStyle = haloMask(ctx, cx, cy, 0.7 * this._BA, '#C9BEFF');
        } else ctx.strokeStyle = rgba('#C9BEFF', 0.7 * this._BA);
        ctx.lineWidth = 1;
      }
      else if (LIT && G.scheme.pass && G.scheme.rimC) {   // r4/light: кромка светлее со стороны света (0,75) и гаснет в тени (0,12)
        const lg = ctx.createLinearGradient(cx - R * 0.7, cy - R * 0.7, cx + R * 0.7, cy + R * 0.7);
        lg.addColorStop(0, rgba(mix(G.scheme.rimC, '#FFFFFF', 0.35), 0.75)); lg.addColorStop(0.5, rgba(G.scheme.rimC, 0.32)); lg.addColorStop(1, rgba(G.scheme.rimC, 0.12));
        ctx.strokeStyle = lg; ctx.lineWidth = 1;
      } else if (G.scheme.pass && G.scheme.rimC) { ctx.strokeStyle = rgba(G.scheme.rimC, 0.4); ctx.lineWidth = 1.2; }   // вариант В: контур шара — акцент
      else { ctx.strokeStyle = rgba(TH.night.rim, 0.5); ctx.lineWidth = 1.2; }
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
      ctx.restore();
    }

    flagOwner = this;   // v197: догрузившийся флаг пина перерисует этот глобус
    // pN (ревью pM: реки поверх дуг, вспышки и бейджа «+N»): порядок — раскладка пинов кадра (тот же drawPins «вхолостую»: позиции
    // и радиусы, без рисования) → реки с вырезом под маркерами этого кадра → дуги → пины. Касание без движения реки не меняет
    // (раскладка зависит только от кадра), рисования не прибавилось — только расчёт раскладки
    if (this.detail && !FL && this._FG && this.detail.drawRivers) {
      const t0 = performance.now();
      ctx.save(); this._dry = true; try { this.drawPins(dryCtx(ctx)); } finally { this._dry = false; ctx.restore(); }
      this._dryMs = performance.now() - t0;
      T0('rivers', () => this.riverLayer(ctx, G));
    }
    // Б3-3: граница открытой страны при гашении — вектором поверх шейдера: иней #EAF1FA 90 % 1,5 pt на тёмной подложке 0,5 pt
    // (в «Инее» — #4D5C85); контур кэшируется по виду, во время разворота строится каждый кадр (одна страна)
    if (this._FG && this.focus && this.dim > 0.004 && !FL) T0('focus', () => {
      const src = this._srcCur || this.hi || this.lo, rings = src && src.get(this.focus);
      if (rings && rings.length) {
        const fb = this._fob || (this._fob = {}), key = [this.focus, this.lon0, this.lat0, R, cx, cy, this.curv, rings.length, rings[0].n, MM].join('|');
        if (fb.key !== key) { const P = new Path2D(); for (const r of rings) { const v = this.view(r.c[0], r.c[1], r.c[2]); if (v[2] < -r.sinRad || R * r.sinRad < 0.35) continue; this.ringPath(P, r, R, cx, cy); } fb.key = key; fb.P = P; }
        ctx.save(); ctx.globalAlpha = this.dim; ctx.lineJoin = 'round';
        ctx.strokeStyle = 'rgba(4,5,8,0.85)'; ctx.lineWidth = 2.5; ctx.stroke(fb.P);
        ctx.strokeStyle = G.scheme.frost ? '#4D5C85' : 'rgba(234,241,250,0.9)'; ctx.lineWidth = 1.5; ctx.stroke(fb.P);
        ctx.restore();
      }
    });
    if (this.introCover) this.introCover(ctx, this);   // v286 (Роман 18.12: «заставка — делать с нуля»): покров заставки — над поверхностью, под дугами и пинами
    if (this.drawArcs) T0('arcs', () => this.drawArcs(ctx));   // v52: маршруты «Планов» — под пинами и каплями
    if (!(window.__bskip && window.__bskip.has('pins'))) T0('pins', () => this.drawPins(ctx));   // v243: опыт ?skip=pins
    if (this.drawOver) T0('over', () => this.drawOver(ctx));   // v118: флаги года «Пути» — поверх пинов (app.js drawPathFlags)
    // вариант Б: подписи морей, столиц и городов — после пинов, обходят их и подписи ваших мест
    if (this.detail && this.showLabels && !this.pinIntro && !this.noPins && !(window.__bskip && window.__bskip.has('lbl'))) T0('labels', () => this.detail.drawLabels(ctx, this, G, T, this._boxes || [], this.avoid || [], this._labNames || new Set()));
    const fanA = this._fanAnim || this._labFadeAnim; this._fanAnim = false; this._labFadeAnim = false;   // W-197: и гашение своей подписи у края (200 мс)
    // pN: поля проявляют блок (280 мс) или допекают маску — кадр нужен и дальше (раньше g.dirty из fields.draw стирался здесь,
    // и проявление «замерзало» до следующего касания — касание без движения меняло картинку)
    this.dirty = fanA || !!this._fAgain || !!this.ignite || !!this._ctr || !!(this._grpFrom && this._grpFrom.size) || !!(this._grpBorn && this._grpBorn.size) || !!this._plansAnim || !!this.pinsWave || !!this.pinIntro || !!(this.detail && this.detail._again && this.showLabels);   // pD: + проявление подписей; пока страна загорается, кластеры сливаются или идёт кроссфейд «Планов» — рисуем каждый кадр
  }

  // pM: реки рисуются после пинов этого кадра, с вырезом под маркерами (радиус — по размеру маркера) и карточкой места.
  // Вырез — клип evenodd «кадр минус круги»; круги, что пересекаются, разнесены по разным клипам (пересечение клипов = кадр
  // минус объединение кругов), иначе в «линзе» двух соседних кругов evenodd открыл бы реку поверх маркера
  riverLayer(ctx, G) {
    const C = [];
    for (const d of this._drawnPins || []) {
      const r = d.rr != null ? d.rr : 9; if (r <= 0 || d.x < -40 || d.y < -40 || d.x > this.w + 40 || d.y > this.h + 40) continue;
      C.push([d.x, d.y, r]);
      if (d.tip && Math.abs(d.tip[1] - d.y) > 2) C.push([d.tip[0], (d.tip[1] + d.y + r) / 2, Math.max(4, (d.tip[1] - d.y - r) / 2 + 2)]);   // капля: ножка до острия
    }
    const groups = [];
    for (const c of C) {
      let g = groups.find(G0 => !G0.some(o => Math.hypot(o[0] - c[0], o[1] - c[1]) < o[2] + c[2]));
      if (!g) groups.push(g = []);
      g.push(c);
    }
    ctx.save();
    const cb = this._cardBox;
    for (let i = 0; i < Math.max(1, groups.length); i++) {
      const m = new Path2D(); m.rect(-50, -50, this.w + 100, this.h + 100);
      for (const [x, y, r] of groups[i] || []) { m.moveTo(x + r, y); m.arc(x, y, r, 0, 7); }
      if (i === 0 && cb) m.rect(cb[0] - 4, cb[1] - 4, cb[2] - cb[0] + 8, cb[3] - cb[1] + 8);
      if ((groups[i] && groups[i].length) || (i === 0 && cb)) ctx.clip(m, 'evenodd');
    }
    this.detail.drawRivers(ctx, this, G);
    ctx.restore();
  }

  drawPins(ctx) {
    // v55: на заставке кружков городов нет, но дом рисуется тем же объектом, что и потом, — точка не мигает при переходе
    if (this.noPins) { this._drawnPins = []; if (this.home && this.homeMark) this.drawHome(ctx, Math.max(3, Math.min(5.5, 2 + this.R / 300)), []); return; }
    const drawn = [];
    const R = this.R;
    const boxes = [];                       // занятые места: пины и подписи
    const hit = (bx) => boxes.some(b => !(bx[2] < b[0] || bx[0] > b[2] || bx[3] < b[1] || bx[1] > b[3]));
    const font = (w, px, fam) => `${fam === 'serif' ? Math.max(600, w) : w} ${fam === 'serif' ? px - 2 : px}px ${UIF}`;   // v107: Manrope везде
    const PSL = G.scheme.pass && !this.textured, FRL = PSL && G.scheme.frost;
    const label = (text, x, y, color, f, halo = 3, onLight = FRL) => {
      ctx.font = f; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      // pE (ревью): «Паспорт» — тонкий ореол 1,1 px #040508 · 0,7; на инее над светлой сушей — тёмные буквы #2A2F3D с одним
      // светлым ореолом #EAF1FA (pF: над водой — светлые буквы с тёмным ореолом, без «двойного» штриха)
      if (PSL) { halo = onLight ? 3 : Math.min(halo, 2.2); if (onLight) color = '#2A2F3D'; }
      const sk = PSL ? (onLight ? '#EAF1FA' : 'rgba(4,5,8,0.7)') : G.labelHalo;
      // W-201 (Роман 21.12: «названия городов … должны быть идеально видны»): подпись — растром из кэша на целых пикселях устройства
      if (haloText(ctx, text, x, y, halo, sk, color)) return;
      ctx.lineWidth = halo; ctx.strokeStyle = sk; ctx.lineJoin = 'round';
      ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
    };

    // безопасные зоны интерфейса (шапка, «+», кнопки справа) — туда не ставим подписи и миниатюры
    const avoid = this.avoid || [];
    const blocked = (bx) => avoid.some(b => !(bx[2] < b[0] || bx[0] > b[2] || bx[3] < b[1] || bx[1] > b[3]));

    // 1–2) города и кластеры. Кластеры — по сетке широта/долгота, привязанной к Земле для ступени зума:
    // при повороте состав кружков не меняется (нет мерцания); наезжающие кружки раздвигаются
    const ig = this.ignite, igP = ig ? Math.min(1, (performance.now() - ig.t0) / ig.dur) : 1;
    // города загорающейся страны появляются со вспышкой, а не рывком
    // v60: конец заставки — пины зажигаются волной от дома (pinsWave: задержка по расстоянию, 300 мс на пин)
    const wv = this.pinsWave, wvT = wv ? performance.now() - wv.t0 : 0;
    if (wv && wvT > wv.dur) this.pinsWave = null;
    const waveA = (pin) => {
      if (!wv || wvT > wv.dur) return 1;
      const d = wv.home ? angularDistance(wv.home.lon, wv.home.lat, pin.lon, pin.lat) / (wv.maxD || 1) : 0;
      return Math.max(0, Math.min(1, (wvT - d * wv.spread) / wv.fade));
    };
    // v104: пины на заставке — пин проявляется, когда до него долетела дуга (остальные — вразнобой к концу); см. introProg
    const pi = this.pinIntro;
    if (pi && pi.tail && now0() - pi.tail.t0 > pi.tail.dur) this.pinIntro = null;
    const introP = (pin) => this.pinIntro && pin.lon != null ? this.introProg(pin) : 1;
    // Б3-3: при открытой стране (focus, dim) пины чужих стран — 0,3 (кластер с её городом — как свой)
    const dimPin = (pin) => this.focus && this.dim > 0 && !(pin.country === this.focus || pin.kind === 'place' || (pin.kind === 'cluster' && (pin.members || []).some(m => m.country === this.focus))) ? 1 - 0.7 * this.dim : 1;
    const pinFade = (pin) => (ig && (ig.ids ? ig.ids.has(pin.country) : pin.country === ig.id) ? Math.max(0, Math.min(1, (igP - 0.45) / 0.4)) : 1) * (pin.lon != null ? waveA(pin) : 1) * introAlpha(introP(pin)) * (pdHit([pin]) ? introAlpha(pdP) : 1) * dimPin(pin);
    // масштаб и «приземление» пина (только на заставке): 0,6 → 1 с лёгким перелётом; капля ещё и опускается на место на 5 px
    // glob-anim: новый город «приземляется» — тот же масштаб с перелётом, что на заставке, капля падает на 10 px, от точки расходится одно кольцо
    const pd = this.pinDrop, pdP = pd ? Math.min(1, (now0() - pd.t0) / pd.dur) : 1;
    if (pd && pdP >= 1) this.pinDrop = null;
    const pdHit = (pins) => pd && pdP < 1 && pins.some(m => m && m.country === pd.country && (pd.city == null || m.city === pd.city));
    const pinPose = (pins) => {
      if (pdHit(pins)) return { s: introScale(pdP), dy: -10 * (1 - eOutQ(pdP)) };
      if (!this.pinIntro) return null; const p = Math.max(...pins.map(introP)); return p >= 1 ? null : { s: introScale(p), dy: -5 * (1 - eOutQ(p)) };
    };
    const ripples = [];
    const posed = (x, y, pose, drop, fn) => {
      if (!pose) return fn();
      // W-188: POSE_S — масштаб, который поза реально наложила на холст (флаг-растр не пересобирается на каждый кадр позы). Берём
      // по самой матрице: у «холостого» контекста раскладки (dryCtx) scale пустой, и там поза холст не масштабирует — POSE_S = 1
      const a0 = ctx.getTransform().a;
      ctx.save(); ctx.translate(x, y + (drop ? pose.dy : 0)); ctx.scale(pose.s, pose.s); ctx.translate(-x, -y);
      POSE_S = a0 ? ctx.getTransform().a / a0 : 1; try { fn(); } finally { POSE_S = 1; ctx.restore(); }
    };
    const size = Math.max(3, Math.min(5.5, 2 + R / 300));
    // v76: «Страны» — одна капля на страну (без кружков с числами); выбранная или крупно приближенная страна — все её города
    const dropMode = !!this.dropMode;
    const shp = markShape();   // v117: форма пина из «Оформления» (v122: только у стран; города — круги)
    const groups = dropMode ? this.dropGroups() : this.clusterGroups(R, (ig && igP < 1) || this.pinsWave || this.pinIntro ? pinFade : null);
    const now = performance.now(), tr = this._ctr, trE = tr ? Math.min(1, (now - tr.t0) / tr.dur) : 1;
    const ease = trE * trE * (3 - 2 * trE);
    const items = [];
    // v326 (Роман: «отметки пропадают при вращении»): на «Паспорте» отметка у самого края шара (z < 0,12) не рисуется (pE, ниже) —
    // и места больше не занимает: раньше невидимая точка у горизонта (Анкара) уводила в «мини» и прятала видимых соседей (Тбилиси, Ереван)
    const PSz = G.scheme.pass && !this.textured ? 0.12 : 0.02;
    // v344 (приёмка, п. 1: «в щипке группа „3“ у края экрана становилась „2“»): с группировкой отметки стран не отсекаются по краю
    // экрана до группировки — в группы идут все страны видимой стороны (gAll, порядок прежний), в слой — только те, что на экране;
    // в жесте (busy и есть _grpMem) участник запомненной группы остаётся в ней, даже если ушёл за горизонт (его точка проецируется).
    // Отсекание по краю — после группировки: одиночная далёкая отметка не рисуется, группа рисуется, если в ней есть отметка на экране
    const GRPF = dropMode && PIN_GROUP.on && !this.pinIntro && !this.pinsWave, busyF = this.interacting || this.moving, gAll = GRPF ? [] : null;
    for (const g of groups) {
      // v344: страна, «открытая» приближением или выбором (видны её города), в группы не входит — как до v344 (40abf1d, v332):
      // иначе Италия и Ватикан оставались группой «2» на любом приближении (тупик). Сосед открытой страны может уйти под неё
      // стопкой — известное ограничение, ждёт решения Романа (DESIGN.md, v344)
      const p = this.project(g.lon, g.lat), gq = GRPF && g.drop && !g.open;
      const back = !p.visible || p.z < PSz;
      if (back && !(gq && busyF && this._grpMem && this._grpMem.has(g.pin.country))) continue;
      let x = p.x, y = p.y;
      if (trE < 1 && g.from) {   // плавное слияние/распад ~150 мс: от прежнего места кружка к новому
        const q = this.project(g.from[0], g.from[1]);
        if (q.visible) { x = q.x + (x - q.x) * ease; y = q.y + (y - q.y) * ease; }
      }
      const off = x < -40 || y < -40 || x > this.w + 40 || y > this.h + 40;
      if (off && !gq) continue;
      const n = g.members.length;
      const r = n > 1 ? (n >= 50 ? 13 : n >= 10 ? 11 : 9) + CL_RING_W : size * pinK() + (g.pin.photo ? 4.7 : 1.5);
      const it = { x, y, ax: x, ay: y, z: p.z, n, r, members: g.members, pin: g.pin, drop: !!g.drop, open: !!g.open };
      if (back || off) it.far = true; else items.push(it);
      if (gq) gAll.push(it);
    }
    if (trE < 1) this.dirty = true;
    else this._ctr = null;
    // pD: «Паспорт», вкладка «Страны» — города открытой страны, налезающие друг на друга (ближе ~18 pt), собираются в кружок с числом
    // (касание — приблизить, как у кластеров «Пути»); капли стран и дом не трогаем
    if (dropMode && G.scheme.pass && !this.textured && !this.pinIntro && !this.pinsWave) {
      const singles0 = items.filter(it => !it.drop && it.n === 1), rest = items.filter(it => it.drop || it.n !== 1), cl = [];
      singles0.sort((a, b) => a.y - b.y || a.x - b.x);
      // v260 (Роман: «пины прыгают при зуме — должны быть статичны»): состав кружков считается только в покое; в жесте и полёте
      // прежний состав сохраняется (кружок едет с географией, а не перескакивает на новый центр при слиянии/распаде)
      const pid = (it) => `${it.pin.country}|${it.pin.city || it.pin.label || ''}`, busyC = this.interacting || this.moving;
      // v284 (QA: Киото и Осака сливались в один маркер): порог стопки на k ≥ 7 — два своих пина v281 не налезают друг на друга:
      // 2 · ownR (точка ×1,35 + кольцо + зазор ≈ 9,75) + 2 px ≈ 21,5 px при среднем пине; до k 7 — прежние 18 px. Порог растёт не быстрее
      // экрана (18 · k / 7), иначе пара, раздельная на k 7, слиплась бы на k 7,5 при приближении. Киото–Осака (43 км): на k 8 ≈ 10,6 px,
      // k 12 ≈ 15,9 px — стопка «Киото +1»; раздельно с k ≈ 16 (на k 8 раздельно не бывает: пины были бы один на другом)
      const thrC = this.k > 7 ? Math.min(2 * ownR(size * pinK() * 0.72) + 2, 18 * this.k / 7) : 18;
      if (busyC && this._clMem) {
        const by = new Map();
        for (const it of singles0) { const gi = this._clMem.get(pid(it)); if (gi == null) { cl.push({ list: [it], sx: it.x, sy: it.y }); continue; } let c = by.get(gi); if (!c) { c = { list: [], sx: 0, sy: 0 }; by.set(gi, c); cl.push(c); } c.list.push(it); c.sx += it.x; c.sy += it.y; }
      } else {
        for (const it of singles0) {
          const c = cl.find(c => Math.hypot(c.sx / c.list.length - it.x, c.sy / c.list.length - it.y) < thrC);   // v284: было 18 на любом k
          if (c) { c.list.push(it); c.sx += it.x; c.sy += it.y; } else cl.push({ list: [it], sx: it.x, sy: it.y });
        }
        this._clMem = new Map(); cl.forEach((c, gi) => { for (const it of c.list) this._clMem.set(pid(it), gi); });
      }
      items.length = 0; items.push(...rest);
      for (const c of cl) {
        if (c.list.length === 1) { items.push(c.list[0]); continue; }
        const n = c.list.length, x = c.sx / n, y = c.sy / n;
        items.push({ x, y, ax: x, ay: y, z: Math.max(...c.list.map(i => i.z)), n, r: (n >= 10 ? 11 : 9) + CL_RING_W, members: c.list.map(i => i.pin), pin: c.list[0].pin, drop: false, open: false });
      }
      // pE: кружки и точки не садятся на флаг страны — выталкиваем из круга флага (радиус флага + 3 pt)
      const fr = 13 * countryS() + 2;   // + кольцо-хаб дома (v262: кольцо вдвое меньше)
      for (const d of items) if (d.drop) for (const t of items) {
        if (t.drop || t === d) continue;
        let dx = t.x - d.x, dy = t.y - d.y, dd = Math.hypot(dx, dy); const need = fr + t.r + 2;
        if (dd >= need || t.n === 1 && dd < 3) continue;   // город в самой столице — это и есть капля
        if (dd < 0.01) { dx = 0; dy = 1; dd = 1; }
        t.x = d.x + dx / dd * need; t.y = d.y + dy / dd * need;
      }
    }
    // раздвигаем соседей (как в Apple Картах): несколько проходов «пружин», сдвиг не дальше ~1,6 радиуса
    if (this._lvl != null && !dropMode && items.length > 1) {
      // дом не двигается — кружки уступают ему место. v98: зона дома r + 6 (ореол маяка r + 4,5 и его тень) — кремовый кластер
      // встаёт в ~3,5 px от ночного ореола, а не впритык (при ночном круге кластера стык не был виден, при кремовом — слипался)
      const hp = this.home && this.homeMark ? this.project(this.home.lon, this.home.lat) : null, hz = this.homeR(size) + 6;
      if (hp && hp.visible && hp.z > 0.02) items.push({ x: hp.x, y: hp.y, ax: hp.x, ay: hp.y, r: hz, fixed: true });
      // v106: бывший дом — тихий значок r = 8, зона r + 3 (кружки «Пути» не закрывают его, но и не отодвигаются далеко)
      for (const oh of this.homeMark ? this.oldHomes : []) { const q = this.project(oh.lon, oh.lat); if (q.visible && q.z > 0.02) items.push({ x: q.x, y: q.y, ax: q.x, ay: q.y, r: OLD_HOME_R + 3, fixed: true }); }
      for (let it = 0; it < 6; it++) {
        let moved = false;
        for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
          const a = items[i], b = items[j];
          let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          const need = a.r + b.r + 2;
          if (d >= need) continue;
          if (d < 0.01) { const ang = (i * 2.4 + j) % 6.283; dx = Math.cos(ang); dy = Math.sin(ang); d = 1; }
          if (a.fixed && b.fixed) continue;
          const o = need - d, wa = a.fixed ? 0 : b.fixed ? 1 : b.r / (a.r + b.r), wb = 1 - wa;
          a.x -= dx / d * o * wa; a.y -= dy / d * o * wa; b.x += dx / d * o * wb; b.y += dy / d * o * wb;
          moved = true;
        }
        for (const t of items) {
          const ox = t.x - t.ax, oy = t.y - t.ay, od = Math.hypot(ox, oy), mx = t.r * 1.6;
          if (od > mx) { t.x = t.ax + ox / od * mx; t.y = t.ay + oy / od * mx; }
        }
        if (!moved) break;
      }
      // v98: маяк дома (и бывшего) не закрывается — кремовый кластер у самого дома ограничение 1,6 r не выпускало
      // (налезал на пунктир бывшего дома на 5–6 px); последний проход выталкивает его из ореола дома без ограничения
      for (const f of items) if (f.fixed) for (const t of items) {
        if (t.fixed) continue;
        let dx = t.x - f.x, dy = t.y - f.y, d = Math.hypot(dx, dy);
        const need = t.r + f.r + 2;
        if (d >= need) continue;
        if (d < 0.01) { dx = 0; dy = 1; d = 1; }
        t.x = f.x + dx / d * need; t.y = f.y + dy / d * need;
      }
      while (items.length && items[items.length - 1].fixed) items.pop();   // дом и бывшие дома (v79)
    }
    // v76: капли, которые почти целиком лежат на другой капле (Европа на общем виде), рисуются маленькой точкой под каплями;
    // капля достаётся стране с бо́льшим числом городов. Точка тоже открывает страну.
    // v344 (Роман 19.12: «4 ок» — группировка отметок; отказ 57 снят): при включённой настройке «Группировать отметки» отметки стран,
    // которые на экране налезают друг на друга, собираются в значок-«наклейку» с числом; группы сливаются, пока не перестанут
    // касаться по видимому краю (зазор 2 pt, см. ниже). Состав — только в покое (как v260: «пины статичны при зуме»): в щипке и полёте группа едет с географией,
    // а распадается после отпускания — флаги разлетаются из центра группы за 220 мс (eOutQ), новая группа проявляется 0,85 → 1 за то же
    // время; «Уменьшить движение» — сразу. Открытая страна (выбрана или открыта приближением) в группу не входит. Тап по группе — приблизить, пока не разойдутся
    const lastArcClusters=this.arcClusters;this.arcClusters=new Map();
    if (GRPF) {
      // v344 (приёмка, п. 2: «группа собиралась, только если центры ближе 16,8 pt, а видимый флаг — 10,5 pt: Нидерланды и Бельгия
      // налезали»): касание считается по видимому краю отметки, как она нарисована: флаг-круг shapeMark(mr) → flagPin — флаг до
      // mr + 1,6·sA и белое кольцо 2 px (sA = max(0,6; mr/7)); круг — mr + 1,4·sA; булавка/капля — головка 10s и кайма max(1,4; 2,1s);
      // значок группы — grpR и белое кольцо 2,4s. Зазор между видимыми краями — 2 pt (тень не считаем). Было: mr, grpR и зазор 4s
      const s = countryS(), mr = 10 * s, GAP = 2, cand = gAll, busyG = busyF && this._grpKey && now0()-(this._groupTick||0)<90, sA = Math.max(0.6, mr / 7);
      const vr1 = isAnchored(shp) ? headOf(shp, s)[0] : shp === 'circle' ? mr + 1.4 * sA : mr + 1.6 * sA + 2;
      const ck = (it) => it.pin.country, rad = (c) => c.list.length > 1 ? grpR(c.list.length, s) + 2.4 * s : vr1;
      const oyG = isAnchored(shp) ? headOf(shp, s)[1] : 0;   // булавка/капля: считаем по головке (капля — на 18s, v354 булавка — на 18,5s выше острия), группа встаёт туда же
      // v344 (приёмка: «в покое группировка считается заново в каждом кадре, время ~n³»): у группы — сумма координат (sx, sy)
      // и число членов, центр за O(1) (до: reduce по членам в каждом сравнении пары)
      const mk = (list) => { let sx = 0, sy = 0; for (const i of list) { sx += i.x; sy += i.y; } return { list, sx, sy }; };
      const cen = (c) => [c.sx / c.list.length, c.sy / c.list.length - oyG];
      // в покое состав пересчитывается, только если сдвинулась камера или сменился набор стран: ключ — страны и их точки на экране
      // (они зависят от lon0, lat0, k, R, размера экрана) и масштаб отметок s; совпал — берём прошлый состав (_grpKey.parts) как есть
      const pk = this._grpKey, same = !!(this._grpMem && pk && pk.s === s && pk.oy === oyG && pk.ids.length === cand.length && cand.every((it, i) => pk.ids[i] === ck(it) && pk.xs[i] === it.x && pk.ys[i] === it.y));
      let cls;
      if (same) cls = pk.parts.map(p => mk(p.map(i => cand[i])));
      else if (busyG && this._grpMem) {   // в жесте — прежний состав групп
        const by = new Map(), ls = [];
        for (const it of cand) { const gi = this._grpMem.get(ck(it)); let l = gi == null ? null : by.get(gi); if (!l) { l = []; if (gi != null) by.set(gi, l); ls.push(l); } l.push(it); }
        cls = ls.map(mk);
      } else {
        // v344 (приёмка, п. 3): и в жесте без _grpMem (щипок начался во время волны pinIntro/pinsWave) — считаем здесь один раз:
        // _grpMem запоминается ниже, следующие кадры жеста идут веткой выше
        // ближайшая пара, которая касается, — сливается; пока такие есть. Тот же порядок слияний, что и полным перебором пар
        // (меньший d, при равных — меньшие i, затем j), но за O(n²) на пересчёт: у каждой группы i помним лучшую пару j > i (bj, bv);
        // после слияния a ← b пересматриваем только строку a, строки, смотревшие на a или b, и сравнение каждой строки k < a с новой a
        // v344 (Роман: «ещё ускорить группировку при 100+ странах», из d-pin-cluster): центр и радиус группы лежат в типизированных
        // массивах (X, Y, RR — пересчёт только у слившейся группы), пары, далёкие по x или y больше суммы радиусов с зазором,
        // отбрасываются без корня и без выделения памяти; формула d и порядок слияний — прежние (состав групп тот же)
        const m = cand.length, C = cand.map((it, i) => ({ list: [it], sx: it.x, sy: it.y, ix: [i] })), alive = new Uint8Array(m).fill(1);
        const bj = new Int32Array(m).fill(-1), bv = new Float64Array(m).fill(Infinity), X = new Float64Array(m), Y = new Float64Array(m), RR = new Float64Array(m);
        const upd = (i) => { const c = C[i], p = cen(c); X[i] = p[0]; Y[i] = p[1]; RR[i] = rad(c); };
        for (let i = 0; i < m; i++) upd(i);
        const dd = (a, b) => { const dx = X[a] - X[b], dy = Y[a] - Y[b], lim = RR[a] + RR[b] + GAP + 1e-6;
          if (dx > lim || dx < -lim || dy > lim || dy < -lim) return Infinity;
          return Math.hypot(dx, dy) - RR[a] - RR[b] - GAP; };
        const scan = (i) => { let v = Infinity, b = -1; for (let j = i + 1; j < m; j++) if (alive[j]) { const d = dd(i, j); if (d < 0 && d < v) { v = d; b = j; } } bj[i] = b; bv[i] = v; };
        for (let i = 0; i < m; i++) scan(i);
        for (let guard = 0; guard < m; guard++) {   // слияний не больше m − 1
          let a = -1, bd = Infinity;
          for (let i = 0; i < m; i++) if (alive[i] && bv[i] < bd) { bd = bv[i]; a = i; }
          if (a < 0) break;
          const b = bj[a], A = C[a], B = C[b];
          A.list.push(...B.list); A.ix.push(...B.ix); A.sx += B.sx; A.sy += B.sy; alive[b] = 0; upd(a);
          for (let k = 0; k < a; k++) if (alive[k]) {
            if (bj[k] === a || bj[k] === b) scan(k);
            else { const d = dd(k, a); if (d < 0 && (d < bv[k] || (d === bv[k] && a < bj[k]))) { bv[k] = d; bj[k] = a; } }
          }
          for (let k = a + 1; k < b; k++) if (alive[k] && bj[k] === b) scan(k);
          scan(a);
        }
        cls = C.filter((c, i) => alive[i]);
        this._groupTick=now0();this._grpKey = { s, oy: oyG, ids: cand.map(ck), xs: cand.map(it => it.x), ys: cand.map(it => it.y), parts: cls.map(c => c.ix) };
        const sig = (c) => c.list.map(ck).sort().join(','), prev = this._grpSig || new Map(), t0 = now0(), rm = reducedMotion();
        const from = this._grpFrom || (this._grpFrom = new Map()), born = this._grpBorn || (this._grpBorn = new Map()), nextSig = new Map();
        const byId = new Map(); for (const i of cand) if (!byId.has(ck(i))) byId.set(ck(i), i);   // как прежний cand.find — первая
        const geoC = (ids) => { const ps = ids.map(id => byId.get(id)).filter(Boolean); return [ps.reduce((a, i) => a + i.pin.lon, 0) / ps.length, ps.reduce((a, i) => a + i.pin.lat, 0) / ps.length]; };
        for (const c of cls) {
          const g = sig(c); for (const it of c.list) nextSig.set(ck(it), g);
          if (rm || !this._grpSig) continue;
          if (c.list.length > 1 && !born.has(g) && c.list.some(it => prev.get(ck(it)) !== g)) { const old = prev.get(ck(c.list[0])); born.set(g, { t0, ll: old && old.includes(',') && old !== g ? geoC(old.split(',')) : null }); }   // часть бывшей группы — тоже едет из её центра
          if (c.list.length === 1) { const old = prev.get(ck(c.list[0])), ll = old && old.includes(',') ? geoC(old.split(',')) : null; if (ll && !isNaN(ll[0])) from.set(ck(c.list[0]), { ll, t0 }); }
        }
        this._grpSig = nextSig;
        this._grpMem = new Map(); cls.forEach((c, gi) => c.list.forEach(it => this._grpMem.set(ck(it), gi)));
      }
      const DUR = 220, tn = now0(), inGrp = new Set();
      // W-166: пропавшая за горизонтом отметка/группа не должна держать вечную анимацию.
      for (const m of [this._grpFrom, this._grpBorn]) if (m) for (const [id, f] of m) if (tn - f.t0 >= DUR) m.delete(id);
      for (const c of cls) {
        if (c.list.length === 1) {   // распад: флаг едет из центра бывшей группы
          const it = c.list[0], f = this._grpFrom && this._grpFrom.get(ck(it));
          if (f) { const p = Math.min(1, (tn - f.t0) / DUR); if (p >= 1) this._grpFrom.delete(ck(it)); else { const q = this.project(f.ll[0], f.ll[1]); if (q.visible) { const e = eOutQ(p); it.x = q.x + (it.x - q.x) * e; it.y = q.y + (it.y - q.y) * e; } this.dirty = true; } }
          continue;
        }
        c.list.sort((a, b) => (b.pin.n || 0) - (a.pin.n || 0));
        const [x, y] = cen(c), g = c.list.map(ck).sort().join(','), b0 = this._grpBorn && this._grpBorn.get(g);
        let gp = 1, gx = x, gy = y; if (b0 != null) { gp = Math.min(1, (tn - b0.t0) / DUR); if (gp >= 1) this._grpBorn.delete(g); else if (b0.ll && !isNaN(b0.ll[0])) { const q = this.project(b0.ll[0], b0.ll[1]); if (q.visible) { const e = eOutQ(gp); gx = q.x + (x - q.x) * e; gy = q.y + (y - q.y) * e; } } }
        c.list.forEach(it => inGrp.add(it));
        const onS = c.list.filter(i => !i.far);   // v344 (п. 1): группа целиком за краем экрана или за горизонтом — не рисуется
        if (!onS.length) continue;
        for(const i of c.list)this.arcClusters.set(ck(i),g);
        items.push({ grp: true, gp: b0 && b0.ll ? 1 : gp, x: gx, y: gy, ax: gx, ay: gy, z: Math.max(...onS.map(i => i.z)), n: c.list.length, r: grpR(c.list.length, s), members: c.list.map(i => i.pin), pin: c.list[0].pin, drop: false, open: false });
      }
      if(!lastArcClusters||lastArcClusters.size!==this.arcClusters.size||[...this.arcClusters].some(([id,k])=>lastArcClusters.get(id)!==k))this.dirty=true;
      if (inGrp.size) { const keep = items.filter(it => !inGrp.has(it)); items.length = 0; items.push(...keep); }
    } else if (this._grpMem) { this._grpMem = this._grpSig = this._grpKey = null; }   // настройку выключили — при включении группы строятся заново, без анимации
    if (dropMode) {
      const s = countryS(), placed = [];
      const drops = items.filter(it => it.drop).sort((a, b) => (b.open ? 1 : 0) - (a.open ? 1 : 0) || (a.pin.faint ? 1 : 0) - (b.pin.faint ? 1 : 0) || (b.pin.n || 0) - (a.pin.n || 0));   // v90 (v102: транзитная — уступает): капля открытой страны — всегда целиком
      const PSd = G.scheme.pass && !this.textured && !isAnchored(shp);
      // v326 (Роман: «отметки городов пропадают при вращении (Сеул)… и другие страны и города иногда пропадают при движении»): на шаре
      // k < 1,6 «Паспорт» рисует не флаги, а белые точки (pG, fA = 0), но наложения и стопка считались по рамке флага (24·s ≈ 17 pt,
      // стопка — 30·s ≈ 15 pt): у края шара рамки флагов Сеула и Пекина/Токио сходились — Сеул уходил «в стопку» и не рисовался вовсе
      // (а стопки с «+N» на точках нет), после поворота и остановки — пропадал. Теперь на уровне точек рамка — сама точка (passDot, r 3 + 1,9),
      // стопки нет; прячется только точка, лежащая на другой (ближе 8 pt, v90). Память «мини» — своя для точек и для флагов (DL)
      const DL = PSd && !PIN_GROUP.on && this.k < 1.6, DR = 4.9;   // W-166: с группировкой на k 1 рисуется флаг, не белая точка
      for (const it of drops) {
        // W-166: при распаде группы раскладка по географической цели, а не временной точке полёта.
        // Иначе флаг может стать мини-точкой/спрятаться лишь потому, что на 220 мс проходит рядом с другим флагом.
        const x = it.ax, y = it.ay;
        const bx = DL ? [x - DR, y - DR, x + DR, y + DR] : PSd ? [x - 12 * s, y - 12 * s, x + 12 * s, y + 12 * s] : [x - 10 * s, y - 28 * s, x + 10 * s, y];
        const ar = (bx[2] - bx[0]) * (bx[3] - bx[1]);
        // v260: флаг → мини-точка и обратно — с гистерезисом (вниз > 6 %, вверх < 1 % перекрытия) и не в жесте: флаги не мигают при зуме
        const ovl = placed.reduce((m, o) => { const ix = Math.min(bx[2], o[2]) - Math.max(bx[0], o[0]), iy = Math.min(bx[3], o[3]) - Math.max(bx[1], o[1]); return ix > 0 && iy > 0 ? Math.max(m, ix * iy / ar) : m; }, 0);
        const was = it.pin._miniL === DL ? it.pin._mini : null, busyM = this.interacting || this.moving;
        it.mini = PSd ? (busyM && was != null ? was : (was ? ovl > 0.01 : ovl > 0.06)) : ovl > DROP_OVER; it.pin._mini = it.mini; it.pin._miniL = DL;
        // (до v260: it.mini = перекрытие > 3 % без гистерезиса — флаги мигали при зуме; r4/type: флаги не касаются — касание уходит в стопку)
        if (!it.mini) placed.push(bx);
      }
      // v90: мини-точка у самого острия другой капли (Ватикан под каплей Италии в Риме) не рисуется — иначе у столицы второй кружок;
      // при приближении они расходятся
      const tips = drops.filter(it => !it.mini);
      for (const it of drops) if (it.mini && tips.some(t => Math.hypot(t.ax - it.ax, t.ay - it.ay) < 8)) it.hide = true;
      // r4/type: стопка флагов — мини-флаг, лежащий у полного флага (ближе 30 pt), не рисуется отдельно: у ведущего флага бейдж «+N»
      if (PSd && !DL) { for (const t of tips) { t.stack = 0; t.stackPins = []; }
        for (const it of drops) { if (!it.mini || it.hide) continue; let best = null, bd = 30 * s; for (const t of tips) { const d = Math.hypot(t.ax - it.ax, t.ay - it.ay); if (d < bd) { bd = d; best = t; } } if (best) { it.hide = true; best.stack++; best.stackPins.push(it.pin); } } }
    }
    items.sort((a, b) => (b.mini ? 1 : 0) - (a.mini ? 1 : 0) || a.y - b.y);
    const dropPts = items.filter(it => it.drop && !it.mini).map(it => ({ x: it.x, y: it.y, c: it.pin.country }));
    const singles = [], lab = [];
    // pF (ревью: «у каждой посещённой точки — имя»): места подписей считаются ДО рисования точек. Кластер подписывается
    // «Город +N». Точка, которой места не нашлось, рисуется вторым планом (меньше и тише), чтобы безымянная не спорила с подписанными
    const BOT = PSL ? this.h - 96 : this.h;
    const labOpts = (d, tw, g) => {
      const o = [[d.x + g, d.y - 8, d.x + g + 2 + tw, d.y + 8, d.x + g], [d.x - g - 2 - tw, d.y - 8, d.x - g, d.y + 8, d.x - g - tw], [d.x - tw / 2, d.y + g - 2, d.x + tw / 2, d.y + g + 14, d.x - tw / 2]];
      if (PSL) o.push([d.x - tw / 2, d.y - g - 16, d.x + tw / 2, d.y - g + 2, d.x - tw / 2], [d.x + g - 2, d.y - 20, d.x + g + tw, d.y - 4, d.x + g - 1], [d.x - g - tw, d.y - 20, d.x - g + 2, d.y - 4, d.x - g - tw + 1], [d.x + g - 2, d.y + 4, d.x + g + tw, d.y + 20, d.x + g - 1], [d.x - g - tw, d.y + 4, d.x - g + 2, d.y + 20, d.x - g - tw + 1]);   // r4/type: «ещё дальше вниз/вверх» убрано — подпись не дальше 8 px от края точки (Милан отрывался на 30 px)
      return o;
    };
    // v262 (Роман: «города перемещаются при зуме — лучше не показывать название до увеличения, только пин»): подписи своих
    // городов — с k 7 (проявление 7 → 8); до того — только точки
    // v289 (Роман 18.12, скриншоты 04:08: «Нижний Новгород +2», «Казань», «Самара» серые на заливке): проявление было по k 7 → 8 —
    // на k 7,3 подписи висели полупрозрачными серыми «призраками». Теперь порог k 7, проявление и затухание по времени 200 мс (lk7);
    // до k 7 — только пины (и ветка «без раскладки» ниже в «Паспорте» до k 7 подписей не ставит)
    const LK = this.lk7();
    // v281 (Роман: «города, в которых не был, смешиваются с Лионом»): на k ≥ 7 свой город — главный: точка ×1,35 с белым кольцом
    // (OWN_K, проявление 7 → 8), подпись 13/700 белая #FFFFFF с ореолом ночи 2 px; атлас уступает (geo10: 40 px вокруг своего
    // города пусто, атласные города на своей заливке тише на 30 %)
    const OWN_K = 1 + 0.35 * LK;
    // W-201 (Роман 21.12: «точки городов становятся больше булавки… может быть, все другие города тоже делать булавкой»): вблизи
    // (k ≥ 7, свой город с подписью) город рисуется той же формой, что пин страны, на ступень меньше (CITY_S); столица — полный размер
    const CSAME = typeof window === 'undefined' || (window.__csame !== 0 && new URLSearchParams(location.search).get('csame') !== '0');   // ?csame=0 — как было
    const pre = new Map(), PRE = PSL && R >= 500 && LK > 0 && this.showLabels && !this.pinIntro && !this.pinsWave && this.plans < 0.5;
    // v284 (QA: Киото и Осака сливались в один маркер): на k ≥ 7 (где действует v281) стопка своих городов считается: NOCNT не действует —
    // подпись «Киото +1», у пина бейдж «+N» (stackBadge); до k 7 — стопка без числа, как была (pG/pH). CNT7 — только «Паспорт» без снимка
    const CNT7 = PSL && LK > 0, noCnt = NOCNT && !CNT7, rOwn = ownR(size * pinK() * 0.72);
    if (!PRE && !this._dry) this._labOn = null;   // W-197: подписей нет — «кто стоял» забыт
    if (PRE) {
      ctx.font = font(700, 13);
      // v281: рамка точки — r + 2 (под кольцо ×1,35: 3,96 · 1,35 + 3,7 ≈ 9), рамка флага ±13 — как была
      const vis = items.filter(i => !i.hide), pb = vis.map(i => { const e = i.drop || i.n > 1 ? 0.5 : 2; return i.drop && !i.mini ? [i.x - 13, i.y - 13, i.x + 13, i.y + 13] : [i.x - i.r - e, i.y - i.r - e, i.x + i.r + e, i.y + i.r + e]; });
      const notMe = (i) => { const j = vis.indexOf(i); return pb.filter((b, m) => m !== j); };   // v284: рамки всех, кроме самого пина (его рамка задевает любой угол бейджа)
      const BS = this._badgeSide || (this._badgeSide = new Map()), busyB = this.interacting || this.moving, bkey = (i) => { const m = i.n > 1 ? (i.members.find(m => m.key) || i.members[0]) : i.pin; return `${m.country}|${m.city || m.label || ''}`; };
      const badge = (i, n, avoid) => { const b = badgeRect(ctx, i.x, i.y, rOwn, n, avoid, BS.get(bkey(i)), busyB); BS.set(bkey(i), b[5]); return b; };
      if (CNT7) for (const i of vis) if (i.n > 1 && !i.drop && !i.grp) pb.push(i._badge = badge(i, i.n - 1, notMe(i)));   // v284: угол бейджа «+N» стопки — мимо соседних пинов (угол липнет к прежнему); подписи его обходят
      const ph = (b) => pb.some(q => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]));
      const cands = items.filter(i => !i.hide && !i.mini && !i.grp && (i.n > 1 || (!i.drop && i.pin.label) || (i.drop && i.open && i.pin.label))).map(i => {
        const lead = i.n > 1 ? (i.members.find(m => m.key) || i.members.find(m => m.prio) || i.members[0]) : i.pin;
        // v276 (причина «нет подписи у флага/точки у края»): зазор подписи был 15 у флага и 9 у точки — ровно по рамке пина
        // (±13 / ±7,5), а проверка ph считает касание рамок пересечением; из 8 мест годились только «справа» и «слева», и у шапки
        // (avoid), у края экрана или рядом с другой подписью имя пропадало (Париж в просвете на k 14). Теперь зазор 16 у флага
        // и 12 у точки (рамка r + 2 = 9) — все 8 мест рабочие. Подписи есть только с k 7 (PRE), поэтому смена зазора ничего не сдвигает
        // v284: у стопки с бейджем зазор подписи — не меньше вылета бейджа «+N» за центр + 1 (пилюля 16 px у края пина: ≈ x ± 19,4 → зазор 20,4;
        // был i.r + 3 = 13,5 — подпись справа/слева ложилась на пилюлю)
        const base = i.n > 1 ? (lead.label || lead.city || '') : i.pin.label, bg = i._badge ? Math.max(i._badge[2] - i.x, i.x - i._badge[0]) + 1 : 0;
        return { it: i, base, text: i.n > 1 ? (noCnt ? (base || ' ') : `${base} +${i.n - 1}`) : base, g: i.n > 1 ? Math.max(i.r + 3, bg) : i.drop ? 16 : (i.pin.photo ? 15 : 12), prio: i.drop ? 3 : i.n > 1 ? 1 : (i.pin.prio || 0) };
      }).filter(c => c.text && c.text[0] !== ' ').sort((a, b) => b.prio - a.prio || a.it.y - b.it.y);
      // v260 (Роман: «города продолжают перемещаться при зуме»): сторона подписи своего города липнет к прежней (this._labSide);
      // в жесте и полёте новая сторона не ищется — подпись лучше пропадёт на время, чем перескочит
      const LS = this._labSide || (this._labSide = new Map()), busyL = this.interacting || this.moving;
      // W-197 (Роман 20.12: «названия городов не прыгали… всегда статичны и на своём месте»): подпись, что стояла в прошлом кадре
      // (this._labOn), ставится раньше новых и держит свою сторону: в покое гаснет только при настоящем перекрытии или у края экрана
      // (у края — гаснет за 200 мс, на другую сторону не переезжает), в жесте не уступает пинам и не переезжает; погасшая в жесте или покое не возвращается
      // до следующего покоя (this._labOff = номер покоя) — без мигания «есть — нет — есть»
      if (!this._dry) { if (busyL) this._lBusy = true; else if (this._lBusy) { this._lBusy = false; this._lRest = (this._lRest || 0) + 1; } }
      const LO = this._labOn || new Set(), OFF = this._labOff || (this._labOff = new Map()), LAST = this._labLast || (this._labLast = new Map()), rid = this._lRest || 0, on2 = new Set(), labsW = [];
      for (const c of cands) { const lead = c.it.n > 1 ? (c.it.members.find(m => m.key) || c.it.members[0]) : c.it.pin; c.key = `${lead.country}|${lead.city || lead.label || ''}`; c.was = LO.has(c.key) && OFF.get(c.key) !== rid; }
      cands.sort((a, b) => b.was - a.was);   // устойчивая сортировка: внутри — прежний порядок (prio, y)
      for (const c of cands) {
        if (this.hideLabel && (c.text === this.hideLabel || c.base === this.hideLabel)) { pre.set(c.it, null); continue; }   // v284: и «Киото +1» при открытом Киото
        if (dropPts.some(q => q.c !== c.it.pin.country && Math.abs(q.x - c.it.x) + Math.abs(q.y - c.it.y) < 16)) continue;
        const key = c.key, prev = LS.get(key), was = c.was;
        if (!was && OFF.get(key) === rid) continue;   // W-197: погасла в этом жесте или покое — до следующего покоя не появляется
        const inB = (o) => o[0] >= 4 && o[2] <= this.w - 4 && o[1] >= 4 && o[3] <= BOT;
        const ov = (o) => labsW.some(q => !(o[2] - 2 <= q[0] || o[0] + 2 >= q[2] || o[3] - 1 <= q[1] || o[1] + 1 >= q[3]));   // настоящее перекрытие: касание и 2 pt ореола не в счёт
        const tw = textW(ctx, c.text), opts = labOpts(c.it, tw, c.g), okL = (o) => inB(o) && !ph(o) && !blocked(o);
        const okW = (o) => busyL ? !ov(o) && !blocked(o) : okL(o);   // W-197: стоящая в жесте — уступает только другой подписи и кнопкам
        const ps = prev != null && opts[prev] ? opts[prev] : null;
        let o = ps && (was ? okW(ps) : okL(ps)) ? ps : null, fa = 1;
        // новое место — у нового города или у подписи, которой не было весь прошлый покой и жест (LAST < покой − 1), и только в покое.
        // W-197 (приёмка): если запомненная сторона ушла за край экрана (или в нижние 96 pt), другая сторона не ищется — подпись
        // гаснет у края и возвращается на свою сторону, когда та снова влезет (было: «Берлин» справа на k 19 → слева на k 8,7)
        if (!o && !was && (prev == null || (!busyL && (LAST.get(key) ?? -9) < rid - 1 && !(ps && !inB(ps))))) o = opts.find(okL);
        // W-197 (приёмка): стоящая, что в жесте уехала за край, после остановки гаснет за 200 мс на своём месте, а не исчезает сразу
        const LG = this._labGone || (this._labGone = new Map());
        if (o) { if (!this._dry) LG.delete(key); }
        else if (was && ps && !busyL && !inB(ps) && !ph(ps) && !blocked(ps) && !ov(ps)) {
          const now = performance.now(), t = (now - (LG.get(key) ?? now)) / 200;
          if (!this._dry && !LG.has(key)) LG.set(key, now);
          if (t < 1) { o = ps; fa = (1 - t) * (1 - t); this._labFadeAnim = true; }
        }
        if (!o) { if (was && !this._dry) { OFF.set(key, rid); LG.delete(key); } continue; }
        if (!this._dry) { on2.add(key); LAST.set(key, rid); }
        labsW.push(o);
        LS.set(key, opts.indexOf(o)); pb.push(o); pre.set(c.it, { o, side: opts.indexOf(o), text: c.text, base: c.base || c.text, k: c.it.n - 1, fold: [], fa });
      }
      if (!this._dry) this._labOn = on2;
      // r4/type: своя точка без места для имени — в «+N» ближайшей подписанной (до 40 px), а не немой кружок
      for (const c of cands) {
        if (pre.has(c.it) || c.it.drop) continue;
        let best = null, bd = 80;   // pH: немых точек нет — к соседу до 80 px
        for (const [it, v] of pre) { if (!v || it.drop) continue; const d = Math.hypot(it.x - c.it.x, it.y - c.it.y); if (d < bd) { bd = d; best = [it, v]; } }
        if (!best) continue;
        const [it, v] = best, o = v.o, k = v.k + c.it.n, text = noCnt ? v.base : `${v.base} +${k}`, tw = textW(ctx, text);   // v284: на k ≥ 7 — с числом
        const side = o[2] <= it.x + 1 ? 'l' : o[0] >= it.x - 1 ? 'r' : 'c';
        const q = side === 'l' ? [o[2] - tw - 2, o[1], o[2], o[3], o[2] - tw] : side === 'r' ? [o[0], o[1], o[0] + tw + 2, o[3], o[4]] : [it.x - tw / 2, o[1], it.x + tw / 2, o[3], it.x - tw / 2];
        const rest = pb.filter(b => b !== o);
        if (q[0] < 4 || q[2] > this.w - 4 || rest.some(b => !(q[2] < b[0] || q[0] > b[2] || q[3] < b[1] || q[1] > b[3])) || blocked(q)) continue;
        pb[pb.indexOf(o)] = q; pre.set(it, { ...v, o: q, text, k, fold: [...v.fold, ...(c.it.n > 1 ? c.it.members.map(m => m.label) : [c.it.pin.label])] }); c.it._folded = true; it._stackN = 1 + k;   // pG: ведущая точка — стопкой   // v284: имена ушедших в стопку — атлас их не дублирует
        if (CNT7) it._badge = badge(it, k, notMe(it));   // v284: бейдж «+N» ведущей точки — в угол мимо своей подписи и соседних пинов (подпись уже стоит, pb включает q)
      }
    }
    // v48: в «Планах» города гаснут вместе со своими странами; погасшие (меньше половины) не ловят касание
    const aMine = 1 - this.plans, aWish = this.plans;
    for (const it of (aMine > 0 ? items : [])) {
      if (it.hide) continue;
      // v102: «Только транзит» — капля, точка и кружок страны полупрозрачные (кластер — если в нём только транзит)
      const fa = (it.n > 1 ? it.members.every(m => m.faint) : it.pin && it.pin.faint) ? 0.5 : 1;
      const PSm = G.scheme.pass && !this.textured;   // pE: на краю шара флаг не полупрозрачный — у самого горизонта прячется целиком
      if (PSm && it.z < 0.12) continue;
      const a = (it.z < 0.25 && !PSm ? 0.45 : 1) * aMine * fa, live = aMine >= 0.5;
      ctx.globalAlpha = a;
      if (it.grp) {   // v344: группа стран с числом; касание — приблизить, пока не разойдутся (как кластер)
        const s = countryS(), gf = Math.max(...it.members.map(pinFade)), e = eOutQ(it.gp);
        ctx.globalAlpha = a * gf * (0.4 + 0.6 * e);
        if (ctx.globalAlpha <= 0.004) { ctx.globalAlpha = 1; continue; }
        posed(it.x, it.y, it.gp < 1 ? { s: 0.85 + 0.15 * e, dy: 0 } : null, false, () => groupMark(ctx, it.x, it.y, it.n, s));
        if (live) { boxes.push([it.x - it.r - 3, it.y - it.r - 3, it.x + it.r + 3, it.y + it.r + 3]); drawn.push({ x: it.x, y: it.y, rr: it.r + 4, pin: { kind: 'cluster', members: it.members } }); }
        ctx.globalAlpha = 1; continue;
      }
      if (it.n > 1) {
        // v98: кант → янтарное кольцо → крем → ночная цифра; внешний край = it.r (как раньше). На «Схеме» (без снимка) кант 1.5 px:
        // там заливка «Были» — сплошной янтарь, и кольцо без канта сливается с ней
        const e = this.textured ? 1 : 1.5, r = it.r - CL_RING_W - e;
        if (this.pinsWave || this.pinIntro) ctx.globalAlpha = a * Math.max(...it.members.map(pinFade));
        if (ctx.globalAlpha <= 0.004) { ctx.globalAlpha = 1; continue; }   // v106: невидимое не рисуем вовсе (и не ловит тап)
        const pose = pinPose(it.members); if (pose && pdHit(it.members)) ripples.push(it); if (pose) { ctx.save(); ctx.translate(it.x, it.y); ctx.scale(pose.s, pose.s); ctx.translate(-it.x, -it.y); }
        if (NOCNT && G.scheme.pass && !this.textured) {   // pG: кучка — стопка точек без цифры
          // v284 (QA: Киото и Осака сливались в один маркер): на k ≥ 7 стопка — свой пин v281 (точка ×1,35 с кольцом) и бейдж «+N»,
          // проявление 7 → 8 вместе с подписью «Киото +1»; до k 7 — stackDots без числа, как было
          const sd = Math.max(2.6, size * 0.72 * pinK()), bb = CNT7 ? (it._badge || badgeRect(ctx, it.x, it.y, rOwn, it.n - 1, null)) : null;
          if (CNT7) { ownDot(ctx, it.x, it.y, sd * OWN_K, LK); stackBadge(ctx, bb, LK); }
          else if (this.k < 1.6) passDot(ctx, it.x, it.y, sd); else stackDots(ctx, it.x, it.y, sd, it.n);   // pH: на шаре — просто точка
          if (pose) ctx.restore();
          if (live) { boxes.push([it.x - it.r, it.y - it.r, it.x + it.r, it.y + it.r]); if (bb) boxes.push(bb); drawn.push({ x: it.x, y: it.y, rr: sd * (CNT7 ? OWN_K : 1) + 4, pin: { kind: 'cluster', members: it.members } }); }
          ctx.globalAlpha = 1; continue;
        }
        ctx.save(); shadeOn(ctx, 'rgba(0,0,0,0.5)', 4, 1);
        const BR = G.scheme.pass && !this.textured ? (G.scheme.acc || G.scheme.ownA) : null;   // pE: кластер в цвете бренда (pF: и на инее)
        ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, 7); ctx.fillStyle = BR ? '#040508' : G.clusterEdge; ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.arc(it.x, it.y, r + CL_RING_W, 0, 7); ctx.fillStyle = BR ? '#FFFFFF' : G.clusterRing; ctx.fill();
        ctx.beginPath(); ctx.arc(it.x, it.y, r, 0, 7); ctx.fillStyle = BR || G.cluster; ctx.fill();
        ctx.font = font(700, 12); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = BR ? '#FFFFFF' : G.clusterInk;
        ctx.fillText(String(it.n), it.x, it.y + 0.5);
        if (pose) ctx.restore();
        if (live) {
          boxes.push([it.x - it.r, it.y - it.r, it.x + it.r, it.y + it.r]);
          drawn.push({ x: it.x, y: it.y, rr: it.r + 1.5, pin: { kind: 'cluster', members: it.members } });
        }
      } else if (it.mini) {
        const f = pinFade(it.pin);
        ctx.globalAlpha = a * f;
        if (a * f <= 0.004) { ctx.globalAlpha = 1; continue; }
        posed(it.x, it.y, pinPose([it.pin]), false, () => G.scheme.pass && !this.textured && this.k < 1.6 ? passDot(ctx, it.x, it.y, 2.2) : G.scheme.pass && !this.textured && it.pin.iso ? miniMark(ctx, it.x, it.y, shp, it.pin.iso, countryS()) : cityDot(ctx, it.x, it.y, size * 0.7 * pinK(), 1.4));   // pF: «Паспорт» — мини-отметка вместо точки (W-188: своей формы, флаг — только у «Круга со страной»)   // мини-точка страны: тот же крем с кантом, что у капли
        if (live) drawn.push({ x: it.x, y: it.y, rr: 7.5, pin: { kind: 'drop', country: it.pin.country, label: it.pin.label } });
      } else if (it.drop) {
        // v76: капля страны — тот же рисунок, что у «Хочу» в «Планах», v78 — кремовая; на общем виде меньше (Европа не сливается);
        // тап открывает страну; подписи у капли нет — страну подписывает атласный слой
        const f = pinFade(it.pin), s = countryS();   // v178: один размер всегда (и на заставке — без ступенек на переезде)
        ctx.globalAlpha = a * f;
        if (a * f <= 0.004) { ctx.globalAlpha = 1; continue; }
        // v117: форма из «Оформления»: капля — остриём в столицу; круг и флаг — по центру столицы. v354: булавка — остриём
        const isDrop = isAnchored(shp), mr = 10 * s;   // v178: круг — того же размера, что флаг (и головка капли)
        if (pdHit([it.pin])) ripples.push(it);
        // pG (арт 4.2): на шаре k < 1,6 — белые точки вместо флагов (дуги главные, Европа не слипается); флаги проявляются к k 1,85
        const PSf = G.scheme.pass && !this.textured && !isDrop, fA = PSf && !PIN_GROUP.on ? Math.max(0, Math.min(1, (this.k - 1.6) / 0.25)) : 1;   // v344: с группами флаги и на общем виде (Европа не слипается — она в группах)
        if (PSf && fA < 1) { const a1 = ctx.globalAlpha; ctx.globalAlpha = a1 * (1 - fA); passDot(ctx, it.x, it.y, 3); ctx.globalAlpha = a1 * fA; }
        if (PSf && fA > 0 && it.stack > 0 && NOCNT) {
          // v233 (Роман: «Б» — стопка флагов: тёмный диск + веер). Под ведущим флагом — один и тот же для всех стопок тёмный диск
          // #1A1530 с кантом Фиолета (знак «здесь ещё есть»), сдвиг 4,5 pt вверх-вправо; флаги ушедших стран под ведущим не рисуются.
          // Тап по стопке — веер (240 мс, easeOutCubic): видны все флаги стопки; тап по флагу веера — как тап по флагу
          const a1 = ctx.globalAlpha, fp = this.fanP(it.pin.country); if (this.fan && this.fan.id === it.pin.country) this._fanSeen = true;
          // pM (ревью pL: знак мал): сдвиг диска 6 pt, кант 1,5 pt — серп виден и на чужой суше
          if (fp < 1) {
            const ox = it.x + 6 * (1 - fp), oy = it.y - 6 * (1 - fp);
            ctx.globalAlpha = a1 * (1 - fp);
            ctx.beginPath(); ctx.arc(ox, oy, mr + 1.5, 0, 7); ctx.fillStyle = '#040508'; ctx.fill();
            ctx.beginPath(); ctx.arc(ox, oy, mr - 0.25, 0, 7); ctx.fillStyle = '#1A1530'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.stroke();   // W-188: ободок светлый, как кольцо флагов (#9B6BFF пропадал на фиолетовой суше — оставался чёрный серп); диск v233 — прежний
            // край стопки — своя зона касания (веер): серп за флагом, до ≈ 25 pt от центра флага
            if (live && fp < 0.5) { const e6 = 0.71 * (mr + 6); drawn.push({ x: it.x + e6, y: it.y - e6, rr: mr + 2, pin: { kind: 'drop', country: it.pin.country, label: it.pin.label, stack: it.stack, edge: true, sx: it.x, sy: it.y, mr } }); }
          }
          if (fp > 0) {
            const n = it.stackPins.length;
            it.stackPins.forEach((p2, j) => {
              const [tx, ty] = this.fanPos(it.x, it.y, j, n, mr), x2 = it.x + (tx - it.x) * fp, y2 = it.y + (ty - it.y) * fp;
              ctx.globalAlpha = a1 * Math.min(1, fp * 1.6);
              shapeMark(ctx, x2, y2, mr, { iso: p2.iso });
              if (live && fp > 0.5) { boxes.push([x2 - mr - 3, y2 - mr - 3, x2 + mr + 3, y2 + mr + 3]); drawn.push({ x: x2, y: y2, rr: mr + 2, pin: { kind: 'drop', country: p2.country, label: p2.label, fan: true } }); }
            });
          }
          ctx.globalAlpha = a1;
        }
        if (fA > 0) posed(it.x, it.y, pinPose([it.pin]), isDrop, () => isDrop ? anchoredMark(ctx, it.x, it.y, s, shp, it.pin.iso) : shapeMark(ctx, it.x, it.y, mr, { iso: it.pin.iso }));
        ctx.globalAlpha = a * f;
        if (it.stack > 0 && !isDrop && !NOCNT) {   // r4/type: бейдж стопки «+N» — справа сверху флага, 9/700 белым на ночи, кант 1,5 белый
          const t = '+' + it.stack; ctx.font = font(800, 8.5); const bw = Math.max(13, textW(ctx, t) + 6), bx = it.x + mr * 0.45, by = it.y - mr * 0.85;
          ctx.beginPath(); ctx.roundRect(bx, by - 6, bw, 12, 6); ctx.fillStyle = '#9B6BFF'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#040508'; ctx.stroke();
          ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, bx + bw / 2, by + 0.5);
        }
        if (live) {
          const e = mr + 3;
          boxes.push(isDrop ? [it.x - 10 * s, it.y - 28 * s, it.x + 10 * s, it.y + 1] : [it.x - e, it.y - e, it.x + e, it.y + e]);
          drawn.push({ x: it.x, y: isDrop ? it.y - 17 * s : it.y, rr: mr + 2, tip: [it.x, it.y, s], pin: { kind: 'drop', country: it.pin.country, label: it.pin.label, stack: it.stack > 0 && NOCNT && !isDrop && G.scheme.pass && !this.textured ? it.stack : 0, sx: it.x, sy: it.y, mr } });
          // v90: у открытой страны капля стоит на месте столицы-города — подписываем город, как его точку
          if (it.open && it.pin.label) lab.push({ x: it.x, y: it.y, pin: { label: it.pin.label, prio: 2 } });
        }
      } else {
        const own7 = PSm && PRE && pre.has(it);   // v281: свой город с подписью на k ≥ 7 — точка ×1,35 (OWN_K) и белое кольцо
        const f = pinFade(it.pin), sz = size * pinK() * (0.4 + 0.6 * f) * (PRE && !pre.has(it) ? 0.4 : 1) * (PSm ? 0.72 : 1) * (own7 ? OWN_K : 1);   // pG: точки «Паспорта» меньше   // r4/type: своя точка без имени — второй план ≈4 px (имя — в «+N» соседа или в списке)
        ctx.globalAlpha = a * f * (PRE && !pre.has(it) ? 0.55 : 1);
        if (a * f <= 0.004) { ctx.globalAlpha = 1; continue; }
        // город — кремовая точка с ночным кантом 1.5 px; есть фото — второе кремовое кольцо в канте (янтарь занят статусом «Были»)
        if (pdHit([it.pin])) ripples.push(it);
        // pE: свой город на чужой территории (по контуру «как у ООН») — точка цветом акцента, а не белая
        const foreign = G.scheme.pass && !this.textured && it.pin.country && this.terrOf(it.pin) && this.terrOf(it.pin) !== it.pin.country;
        const hideF = PSm && PRE && !pre.has(it) && it._folded;   // pH: точка, ушедшая в стопку соседа, не рисуется (касание остаётся)
        if (!hideF) posed(it.x, it.y, pinPose([it.pin]), false, () => {
          if (it.pin.photo) cityDot(ctx, it.x, it.y, sz + 3.2, 1.5);
          if (foreign || (G.scheme.pass && G.scheme.frost && !this.textured)) cityDot(ctx, it.x, it.y, sz, 1.5, G.scheme.acc || '#9B6BFF');
          else if (PSm) { if (it._stackN > 1 && pre.has(it)) { if (CNT7) { const bb = it._badge || badgeRect(ctx, it.x, it.y, rOwn, it._stackN - 1, [pre.get(it).o]); if (CSAME) citySame(ctx, it.x, it.y, shp, it.pin, LK); else ownDot(ctx, it.x, it.y, sz, LK); stackBadge(ctx, bb, LK); boxes.push(bb); } else stackDots(ctx, it.x, it.y, sz, it._stackN); } else if (own7) { if (CSAME) citySame(ctx, it.x, it.y, shp, it.pin, LK); else ownDot(ctx, it.x, it.y, sz, LK); } else passDot(ctx, it.x, it.y, sz); }   // v284: стопка на k ≥ 7 — свой пин и бейдж «+N»
          else cityMark(ctx, it.x, it.y, sz, 1.5);   // pE: на инее — точка акцентом
        });
        const e = own7 ? it.r + 2 : it.r + 0.5;   // v281: под кольцо (как рамка pb)
        if (live) {
          boxes.push([it.x - e, it.y - e, it.x + e, it.y + e]);
          drawn.push({ x: it.x, y: it.y, rr: hideF ? 0 : sz + (it.pin.photo ? 3.2 : 0) + 2.5 + (own7 ? 1.5 : 0), pin: it.pin });
        }
        lab.push({ x: it.x, y: it.y, pin: it.pin });
        if (f >= 1 && it.z >= 0.25) singles.push(it);
      }
      ctx.globalAlpha = 1;
    }
    if (pd && pdP < 1) {   // одно кольцо 0,15–0,85 хода: радиус r → r + 22, тонкое и гаснущее (stroke, без теней и градиентов)
      const q = Math.max(0, Math.min(1, (pdP - 0.15) / 0.7)), qe = eOutQ(q);
      if (q > 0 && q < 1) for (const it of ripples.slice(0, 1)) {
        ctx.strokeStyle = rgba(G.frost, +(0.85 * (1 - q)).toFixed(3)); ctx.lineWidth = 2 * (1 - q) + 0.6;
        ctx.beginPath(); ctx.arc(it.x, it.y, it.r + 22 * qe, 0, 7); ctx.stroke();
      }
      this.dirty = true;
    }
    // v48: «Планы» — у каждой страны «Хочу» голубая капля в глубине контура; тап — открыть страну
    const wishAt = [];
    if (aWish > 0) {
      ctx.globalAlpha = aWish;
      // v129: на «Планах» дом (откуда идут маршруты) — обычный пин своей страны, как на «Странах» и «Пути», с подписью города
      const marks = this.home && this.wishMarks.length ? [{ lon: this.home.lon, lat: this.home.lat, name: this.home.name, iso: this.homeIso, home: true }, ...this.wishMarks] : this.wishMarks;
      for (const w of marks) {
        const p = this.project(w.lon, w.lat);
        if (!p.visible || p.z < 0.05 || p.x < -20 || p.x > this.w + 20 || p.y < -20 || p.y > this.h + 40) continue;
        // v55: под шапкой со счётчиком метку не рисуем — плавно гаснет за 16 px до неё (дуга остаётся)
        const hb = this.headerBox; let ha = 1;
        if (hb && p.x + 10 > hb[0] && p.x - 10 < hb[2]) ha = Math.max(0, Math.min(1, (p.y - 26 - hb[3]) / 16));
        if (ha <= 0) continue;
        ctx.globalAlpha = aWish * ha;
        // v126 (Роман: «на „Хочу“ пины как на „Путь“ и „Странах“»): та же форма, цвет и размер пинов, что у своих стран (флаг — флагом страны);
        // отличаются «Планы» только пунктиром маршрутов
        const ws = dropScale(R) * pinK(), wd = isAnchored(shp), wr = 8.5 * ws + (shp === 'flag' ? 1.5 * ws : 0);
        if (wd) anchoredMark(ctx, p.x, p.y, ws, shp, w.iso); else shapeMark(ctx, p.x, p.y, wr, { iso: w.iso });
        ctx.globalAlpha = aWish;
        if (ha >= 1) wishAt.push({ x: p.x, y: wd ? p.y : p.y + 15, w });   // подпись — по центру круга
        if (aWish >= 0.5 && ha >= 0.5 && !w.home) {
          const e = wr + 3;
          boxes.push(wd ? [p.x - 10 * ws, p.y - 28 * ws, p.x + 10 * ws, p.y + 1] : [p.x - e, p.y - e, p.x + e, p.y + e]);
          drawn.push({ x: p.x, y: wd ? p.y - 17 * ws : p.y, pin: { kind: 'wish', country: w.country, label: w.name, wish: true } });
        }
      }
      ctx.globalAlpha = 1;
    }
    // 2б) при приближении — круглые миниатюры фото над пинами (до 12, ближние к центру важнее)
    if ((dropMode || this._lvl == null) && R >= 900 && aMine > 0 && !this.pinIntro) this.drawThumbs(ctx, singles, boxes, blocked, drawn, aMine);
    // дом
    for (const oh of this.homeMark ? this.oldHomes : []) {   // v104: бывший дом на заставке проявляется так же, как пины
      const p = introP(oh); ctx.globalAlpha = introAlpha(p);
      if (ctx.globalAlpha <= 0.004) { ctx.globalAlpha = 1; continue; }   // v106: до прилёта дуги — ни ореола, ни тени
      const q = this.pinIntro && p < 1 ? this.project(oh.lon, oh.lat) : null;
      posed(q ? q.x : 0, q ? q.y : 0, q ? { s: introScale(p), dy: 0 } : null, false, () => this.drawOldHome(ctx, size, drawn, oh));
      ctx.globalAlpha = 1;
    }
    if (this.home && this.homeMark) this.drawHome(ctx, size, drawn);
    // места выбранной страны: одинаковые янтарные «капли» (остриё — в точке места);
    // места ближе 24 px сливаются в кружок с числом, при приближении раскрываются
    const mp = [];
    for (const m of this.markers) {
      const p = this.project(m.lon, m.lat);
      if (!p.visible || p.z < 0.02) continue;
      const g = mp.find(g => Math.hypot(g.x - p.x, g.y - p.y) < 24);
      if (g) g.m.push(m); else mp.push({ x: p.x, y: p.y, m: [m] });
    }
    for (const g of mp) {
      if (g.m.length > 1 && this.k >= (G.scheme.pass && !this.textured ? 38 : SPREAD_K)) {   // pD: «Паспорт» — предел k 40
        // приблизили до предела, а места всё ещё рядом (в одном квартале) — раскрываем веером вокруг точки
        const n = g.m.length, rr = Math.max(30, n * 26 / (2 * Math.PI));
        ctx.save(); ctx.strokeStyle = rgba(G.pin, 0.75); ctx.lineWidth = 1.2;
        ctx.fillStyle = G.pin; ctx.beginPath(); ctx.arc(g.x, g.y, 3, 0, 7); ctx.fill();
        const at = g.m.map((m, i) => { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; return [g.x + rr * Math.cos(a), g.y + rr * Math.sin(a)]; });
        for (const [x, y] of at) { ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(x, y); ctx.stroke(); }
        ctx.restore();
        at.forEach(([x, y], i) => {
          placeDrop(ctx, x, y);
          boxes.push([x - 11, y - 29, x + 11, y + 1]);
          drawn.push({ x, y: y - 16, pin: { ...g.m[i], kind: 'place' } });
        });
      } else if (g.m.length > 1) {
        placeCluster(ctx, g.x, g.y, g.m.length, font(700, 13));
        boxes.push([g.x - 15, g.y - 29, g.x + 15, g.y + 1]);
        drawn.push({ x: g.x, y: g.y - 14, pin: { kind: 'cluster', places: true, members: g.m } });
      } else {
        placeDrop(ctx, g.x, g.y);
        boxes.push([g.x - 11, g.y - 29, g.x + 11, g.y + 1]);
        drawn.push({ x: g.x, y: g.y - 16, pin: { ...g.m[0], kind: 'place' } });
      }
    }

    if (this.showLabels && !this.pinIntro) {   // v104: на заставке подписей нет — только пины
      // 2в) «Планы»: название страны «Хочу» антиквой справа от капли (слева, если справа тесно)
      if (aWish > 0) {
        ctx.globalAlpha = aWish;
        const f = font(600, 15, 'serif'); ctx.font = f;
        for (const { x, y, w } of wishAt) {
          const tw = w.tw || (w.tw = ctx.measureText(w.name).width), cy = y - 15;
          const opts = [[x + 11, cy - 9, x + 13 + tw, cy + 9, x + 12], [x - 13 - tw, cy - 9, x - 11, cy + 9, x - 12 - tw]];
          const o = opts.find(o => o[0] >= 4 && o[2] <= this.w - 4 && !hit(o) && !blocked(o)); if (!o) continue;
          boxes.push(o);
          label(w.name, o[4], cy, G.label, f, 3);
        }
        ctx.globalAlpha = 1;
      }
      // 3) атласный слой: названия своих стран (гаснут в «Планах» вместе со странами)
      if (aMine > 0) ctx.globalAlpha = aMine;
      if (aMine > 0 && this.countryLabels && R > 450 && R < 2600 && !(G.scheme.pass && !this.textured && this.detail)) {   // pD: в «Паспорте» страны подписывает атлас (geo10)
        ctx.font = font(600, 15, 'serif');
        for (const cl of this.countryLabels) {
          const w = R * Math.sin(cl.rad) * 2;
          if (w < 60) continue;
          // точка «глубже всего внутри» страны (cl.lon/cl.lat), через project() — верно и на глобусе, и на плоской карте
          const p = cl.lon != null ? this.project(cl.lon, cl.lat) : null;
          if (!p || !p.visible || (!this.flat && p.z < 0.35)) continue;
          const tw = cl.tw || (cl.tw = ctx.measureText(cl.name).width);
          // не влезла в центр (пин, подпись, кнопки) — пробуем чуть выше или ниже
          let bx = null;
          for (const dy of [0, -15, 15]) {
            const b = [p.x - tw / 2 - 2, p.y + dy - 9, p.x + tw / 2 + 2, p.y + dy + 9];
            if (b[0] < 4 || b[2] > this.w - 4 || hit(b) || blocked(b)) continue;
            bx = b; break;
          }
          if (!bx) continue;
          boxes.push(bx);
          const x = bx[0] + 2, y = bx[1] + 9;
          // на снимке — песок с тёмным ореолом; в «Схеме» страна залита янтарём/песком — тёмные буквы с песочным ореолом 3 px
          if (this.textured) label(cl.name, x, y, G.label, font(600, 15, 'serif'), 3.5);
          else {
            ctx.font = font(600, 15, 'serif'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
            ctx.lineWidth = 3; ctx.strokeStyle = G.labelHalo; ctx.strokeText(cl.name, x, y);   // как подписи на снимке: в светлой — тёмные на белом
            ctx.fillStyle = G.label; ctx.fillText(cl.name, x, y);
          }
        }
      }
      // 4) подписи городов по ступеням
      if (PRE) {   // pF: подписи по заранее найденным местам (точки и кластеры «Город +N»)
        this._labNames = new Set();
        const OL = this._labLog && !this._dry ? (this._ownLog = []) : null;   // W-197: журнал своих подписей кадра (автотест)
        for (const [it, v] of pre) {
          if (!v || hit(v.o)) continue;
          boxes.push(v.o);
          if (OL) OL.push([v.text, (v.o[0] + v.o[2]) / 2, (v.o[1] + v.o[3]) / 2, it.x, it.y, v.side, 'o']);   // W-197: журнал своих подписей для автотеста
          let lt = FRL;
          if (FRL) { const ll = this.invert((v.o[0] + v.o[2]) / 2, v.o[1] + 8), u = ll ? this.landAt(ll[0], ll[1]) : null, su = this.styles.get(u); lt = su === 'visited' || su === 'lived'; }
          { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * LK * (v.fa ?? 1); label(v.text, v.o[4], v.o[1] + 8, '#FFFFFF', font(700, 13), 2, lt); ctx.globalAlpha = a0; }   // v262: проявление 7 → 8   // v281: белая #FFFFFF, ореол ночи 2 px (атлас на своей заливке — белый 0,95 · 0,7, см. geo10)
          this._labNames.add(it.n > 1 ? (it.members[0].label || '') : (v.base || v.text));   // v284: имя без « +N»
          if (it.n > 1) for (const m of it.members) if (m.label) this._labNames.add(m.label);
          for (const f of v.fold || []) if (f) this._labNames.add(f);   // v284: ушедшие в стопку соседа — тоже заняты
        }
      } else if (R >= 500 && !(PSL && LK <= 0)) {   // v286: в «Паспорте» до k 7 своих подписей нет (v262; здесь они ставились с R ≥ 500, k ≈ 3)
        const seen = new Set();   // у пина с миниатюрой две «точки тапа» — подписываем один раз, у пина
        let cand = lab.filter(d => d.pin.label && !seen.has(d.pin) && seen.add(d.pin));
        this._labNames = new Set();
        cand.sort((a, b) => (b.pin.prio || 0) - (a.pin.prio || 0) || (b.pin.photo ? 1 : 0) - (a.pin.photo ? 1 : 0));
        if (R < 1400 && !(PSL && R >= 500)) cand = cand.filter(d => d.pin.prio > 0 || d.pin.photo).slice(0, 12);   // pE: «Паспорт» — с k≈6 подписываем все свои точки
        ctx.font = font(700, 13);
        for (const d of cand) {
          if (this.hideLabel && d.pin.label === this.hideLabel) continue;   // pE: имя уже в карточке места
          // pE: город у самой капли другой страны (Ватикан у Рима) — без подписи, иначе он «подписывает» чужую каплю
          if (PSL && dropPts.some(q => q.c !== d.pin.country && Math.abs(q.x - d.x) + Math.abs(q.y - d.y) < 16)) continue;
          const tw = textW(ctx, d.pin.label);
          const g = d.pin.photo ? 13 : 9;   // у пина с фото двойное кольцо — подпись чуть дальше
          const opts = [[d.x + g, d.y - 8, d.x + g + 2 + tw, d.y + 8, d.x + g], [d.x - g - 2 - tw, d.y - 8, d.x - g, d.y + 8, d.x - g - tw], [d.x - tw / 2, d.y + g - 2, d.x + tw / 2, d.y + g + 14, d.x - tw / 2]];
          // pE: у каждой своей точки — имя: ещё четыре места (над точкой и по диагоналям)
          if (PSL) opts.push([d.x - tw / 2, d.y - g - 16, d.x + tw / 2, d.y - g + 2, d.x - tw / 2], [d.x + g - 2, d.y - 20, d.x + g + tw, d.y - 4, d.x + g - 1], [d.x - g - tw, d.y - 20, d.x - g + 2, d.y - 4, d.x - g - tw + 1], [d.x + g - 2, d.y + 4, d.x + g + tw, d.y + 20, d.x + g - 1], [d.x - g - tw, d.y + 4, d.x - g + 2, d.y + 20, d.x - g - tw + 1]);
          const o = opts.find(o => o[0] >= 4 && o[2] <= this.w - 4 && o[1] >= 4 && o[3] <= BOT && !hit(o) && !blocked(o)); if (!o) continue;
          boxes.push(o);
          let lt = FRL;
          if (FRL) { const ll = this.invert(o[4] + (o[2] - o[0]) / 2, o[1] + 8), u = ll ? this.landAt(ll[0], ll[1]) : null, su = this.styles.get(u); lt = su === 'visited' || su === 'lived'; }
          label(d.pin.label, o[4], o[1] + 8, G.label, font(700, 13), 3.5, lt);
          this._labNames.add(d.pin.label);
        }
      }
      ctx.globalAlpha = 1;
    }
    if (this.fan && !this._fanSeen) this.fan = null;   // v233: стопка разошлась (приближение) — веер закрыт
    this._fanSeen = false;
    this._drawnPins = drawn; this._boxes = boxes;
  }

  // v286: доля проявления подписей своих городов (и атласа на своей заливке, geo10): цель — 1 с k 7, 0 до k 7; 200 мс по времени
  lk7() {
    const now = performance.now(), t = this.k >= 7 ? 1 : 0, dt = Math.min(100, Math.max(0, now - (this._lk7T || now)));
    let a = this._lk7 == null ? t : this._lk7; a = t > a ? Math.min(t, a + dt / 200) : Math.max(t, a - dt / 200);
    this._lk7 = a; this._lk7T = now; if (a !== t) this.dirty = true;
    return a;
  }
  // pE: страна, на чьей территории стоит точка (контуры 1:50m; кэш по координатам)
  // по контурам кадра «как у ООН» (1:10m, geo10), пока они есть; запоминается только найденное по 1:10m
  landAt(lon, lat) {   // страна под точкой по контурам кадра, без кэша и без поиска рядом
    const src = this._srcCur; if (!src) return null; let bb = null, ba = Infinity;
    for (const [id, rings] of src) for (const r of rings) {
      const b = r.bbox, L = r.wrap && lon < 0 ? lon + 360 : lon;
      if (L < b[0] || L > b[2] || lat < b[1] || lat > b[3]) continue;
      if (pointInRing(L, lat, r.flat) && r.area < ba) { bb = id; ba = r.area; }
    }
    return bb;
  }
  terrOf(pin) { return pin.lon == null ? null : this.terrAt(pin.lon, pin.lat); }
  terrAt(lon, lat) {
    const m = this._terr || (this._terr = new Map()), k = lon.toFixed(3) + ',' + lat.toFixed(3);
    if (m.has(k)) return m.get(k);
    const src = this._srcCur, fine = !!(src && this._srcFine);
    let best = null, bestArea = Infinity;
    const at = (lo, la) => { let bb = null, ba = Infinity; for (const [id, rings] of src) for (const r of rings) {
      const b = r.bbox, L = r.wrap && lo < 0 ? lo + 360 : lo;
      if (L < b[0] || L > b[2] || la < b[1] || la > b[3]) continue;
      if (pointInRing(L, la, r.flat) && r.area < ba) { bb = id; ba = r.area; }
    } return bb; };
    if (fine) {
      best = at(lon, lat);
      // точка города у самой воды (Севастополь, Венеция) — берём сушу в 4–8 км вокруг
      for (const d of best ? [] : [0.05, 0.1]) { const cnt = new Map(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) { const q = at(lon + a * d, lat + b * d); if (q) cnt.set(q, (cnt.get(q) || 0) + 1); }
        if (cnt.size) { best = [...cnt].sort((a, b) => b[1] - a[1])[0][0]; break; } }
    }
    else best = this.countryAt(lon, lat);
    // спорные земли «как у ООН» без хозяина лежат поверх стран отдельной сушей — точка на них не «своя»
    // (v327: в data/geo это ледник Южное Патагонское поле и острова Спратли; Крым в 1:10m — Украина; v347: Крым — Россия; Северный
    // Кипр был бы такой сушей при DISPUTED_AS.NCY = null, по решению Романа он — своя территория XC, см. geo10 load)
    const fc = fine && this.detail.frameCells(this);
    if (fc) for (const cell of fc.cells) for (const r of [...cell.land, ...cell.isl]) {
      const b = r.bbox; if (lon < b[0] || lon > b[2] || lat < b[1] || lat > b[3]) continue;
      if (pointInRing(lon, lat, r.flat)) { best = 'disputed'; break; }
    }
    if (fine && fc) m.set(k, best);
    return best;
  }
  // v78: радиус дома — на ~2 px больше малого кластера (9 + кольцо 2): кружки «Пути» уступают ему место. v96: и на «Странах»/«Планах»
  homeR() { return 9 * (G.homeK || 1); }   // v122: маленький дом (×0,8) — и место под ним меньше
  // v104/v105: ход проявления пина на заставке, 0…1. pinIntro = { t, lands: [{ lon, lat, t, hub, country }], dur, R, tail }.
  // Правило (Роман): пин не виден раньше, чем голова дуги долетела до его точки. Пин начинает проявляться ровно в момент
  // посадки дуги в его точку (ближе ~75 км; у дома — hub, ближе ~25 км, с вылетом первой дуги). Пина без своей дуги
  // (город открытой страны) — каскадом 60–120 мс после посадки дуги в каплю его страны, от капли наружу.
  // tail — после пропуска заставки тапом: недопроявленные пины доходят до конца за tail.dur
  introLand(pin) {
    const pi = this.pinIntro, key = pin.lon.toFixed(3) + ',' + pin.lat.toFixed(3);
    pi.cache = pi.cache || new Map();
    let st = pi.cache.get(key);
    if (st == null) {
      let best = null, bd = 0.012;
      for (const l of pi.lands) { const d = angularDistance(l.lon, l.lat, pin.lon, pin.lat); if (d < (l.hub ? Math.min(bd, 0.004) : bd)) { bd = d; best = l; } }
      if (!best && pin.country) {   // каскад от капли своей страны
        let cd = 9;
        for (const l of pi.lands) if (l.country === pin.country) { const d = angularDistance(l.lon, l.lat, pin.lon, pin.lat); if (d < cd) { cd = d; best = l; } }
        if (best) st = { l: best, t: best.t + 60 + 60 * Math.min(1, cd / 0.15) };
      }
      if (best && !st) { best.hit = true; st = { l: best, t: best.t }; }
      if (!st) st = { l: null, t: Math.max(...pi.lands.map(l => l.t)) + 60 };   // не должно случаться (сирота) — после всех посадок
      pi.cache.set(key, st);
    }
    return st;
  }
  introProg(pin) {
    const pi = this.pinIntro, st = this.introLand(pin);
    let p = Math.max(0, Math.min(1, (pi.t - st.t) / pi.dur));
    if (pi.tail) p = Math.max(p, Math.min(1, (now0() - pi.tail.t0) / pi.tail.dur));
    // проверка правила (выключена): window.__introLog = [] до запуска — на каждом кадре пин с прозрачностью > 0 и
    // долетела ли к нему дуга по её собственным часам (те же, что рисуют голову: (t − 1080) / 1,5 против t0 + dur)
    const lg = typeof window !== 'undefined' && window.__introLog;
    if (lg) window.__introGlobe = this;
    if (lg && p > 0 && !pi.tail) {
      const l = st.l, arcT = (pi.t - 1080) / 1.5;
      const ok = !!l && (l.hub ? pi.t >= l.t : arcT >= l.t0 + l.dur);
      lg.push([Math.round(pi.t), pin.kind || (pin.capDrop ? 'cap' : pin.key ? 'key' : 'city'), pin.label || pin.name || '', ok ? 1 : 0, l ? (l.hub ? 'hub' : 'arc') : 'orphan']);
    }
    return p;
  }
  // v94: дом — янтарный маяк с домиком (beaconHome); v96 (решение Романа) — на всех вкладках с глобусом, вместо розовой точки.
  // homePulse (0…1) — мягкий пульсирующий янтарный ореол заставки, гаснет к концу перехода
  drawHome(ctx, size, drawn) {
    const p = this.project(this.home.lon, this.home.lat);
    if (!p.visible || p.z <= 0.02) return;
    const hk = G.homeK || 1, r = 9, hp = this.homePulse || 0;   // v122: размер дома — масштабом всего рисунка вокруг точки
    if (hp > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 400);   // v174: спокойное «дыхание» ≈2,5 с (было 1,1 с — нервно)
      ctx.globalAlpha = hp * (0.25 + 0.2 * pulse); ctx.fillStyle = G.home;
      ctx.beginPath(); ctx.arc(p.x, p.y, (r + 7 + 3 * pulse) * hk, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    if (G.homeStyle === 'pin') {   // v121: дом «как пин» — форма пинов, цвет дома, на 20 % крупнее
      const sh = markShape(), s = dropScale(this.R) * pinK() * 1.2 * hk;
      homePin(ctx, p.x, p.y, s, sh);
      drawn.push({ x: p.x, y: isAnchored(sh) ? p.y - 17 * s : p.y, pin: { ...this.home, kind: 'home' } });
      return;
    }
    ctx.save();ctx.translate(p.x,p.y);
    const halo=ctx.createRadialGradient(0,0,0,0,0,16);
    for(const [at,c] of [[0,'#fffad7'],[.18,'#ffdf72'],[.35,'#ffb418d9'],[.62,'#ffa51557'],[1,'#ff970000']])halo.addColorStop(at,c);
    const alpha=ctx.globalAlpha;
    ctx.globalAlpha=alpha*.5;ctx.fillStyle=halo;ctx.fillRect(-16,-16,32,32);ctx.globalAlpha=alpha;
    for(const [size,color] of [[5.45,'#ffa513'],[4.3,'#ffdc54'],[3.15,'#fffde1']]){
      ctx.beginPath();ctx.arc(0,0,size,0,7);ctx.fillStyle=color;ctx.fill()
    }
    ctx.restore();
    drawn.push({ x: p.x, y: p.y, pin: { ...this.home, kind: 'home' } });
  }

  // v79: бывший дом; v94 — пунктирный маяк с контурным домиком (beaconHome, old), v106 — тихий значок r = 8. v96: в «Пути» и на «Странах» (в «Планах» бывших нет)
  drawOldHome(ctx, size, drawn, oh) {
    const p = this.project(oh.lon, oh.lat);
    if (!p.visible || p.z <= 0.02) return;
    beaconHome(ctx, p.x, p.y, OLD_HOME_R, true, this.R >= 900);
    drawn.push({ x: p.x, y: p.y, pin: { ...oh, kind: 'oldhome' } });
  }

  // v76: «Страны»: у каждой страны одна капля. v90: в столице (pin.capDrop, data/capitals.json), нет координат — в главном городе (pin.key);
  // все города обычными пинами — у выбранной страны и у страны, которая при приближении заняла больше половины экрана.
  // Город-дом капли не получает: там уже точка дома (капля столицы в городе дома не налезает на дом).
  dropGroups() {
    const open = new Set(), geo = this.countryGeo, minS = Math.min(this.w, this.h);
    if (this.selected) open.add(this.selected);
    if (geo) for (const [id, g] of geo) {
      if (open.has(id) || this.k < DROP_OPEN_K || this.R * Math.sin(Math.min(g.rad, 1.4)) * 2 < minS * DROP_OPEN) continue;
      const p = this.project(g.lon, g.lat);   // середина страны на экране (а не где-то за краем)
      const onScr = (q) => q.visible && (this.flat || q.z > 0.3) && q.x > 0 && q.x < this.w && q.y > 0 && q.y < this.h;
      // v138 (Роман: «пропадают города при приближении»): у большой страны середина бывает за краем экрана (Россия — в Сибири),
      // и при приближении к [городу] на западе страны она «закрывалась» — города исчезали. Теперь страна открыта и тогда, когда на экране её города
      if (onScr(p) || this.pins.some(pin => pin.country === id && !pin.capDrop && pin.lon != null && onScr(this.project(pin.lon, pin.lat)))) open.add(id);
    }
    const list = [];
    for (const pin of this.pins) {
      const o = open.has(pin.country);
      // v90: капля столицы (pin.capDrop) — всегда, и у открытой страны; город на её месте (pin.underDrop) отдельной точкой не рисуется
      if (pin.capDrop) { if (!pin.atHome) list.push({ lon: pin.lon, lat: pin.lat, members: [pin], pin, drop: true, open: o }); continue; }
      if (o && pin.underDrop) continue;
      if (!o && !pin.key) continue;
      if (pin.atHome && (!o || !pin.photo)) continue;   // дом: у главного города капли нет, у открытой страны город без фото прячется под точкой дома
      list.push({ lon: pin.lon, lat: pin.lat, members: [pin], pin, drop: !o });
    }
    return list;
  }

  // Группы городов для кластеров. Сетка в широте/долготе (привязана к Земле), ступень сетки — ячейка ~31–52 px;
  // ступень меняется с «липкостью», группы пересчитываются только при смене ступени или набора городов, а не при повороте.
  clusterGroups(R, fadeFn) {
    let L = null;
    if (R < (this._lvl != null ? 980 : 900)) {
      const ideal = 2 * Math.log2(64 * R * D2R / 40);
      L = this._lvl;
      if (L == null || Math.abs(ideal - L) > 0.75) L = Math.round(ideal);
    }
    const prev = this._grp;
    if (!fadeFn && prev && prev.pins === this.pins && prev.L === L && prev.home === this.home) return prev.list;
    const pins = fadeFn ? this.pins.filter(p => fadeFn(p) > 0) : this.pins;
    const list = [];
    const ll = (x, y, z) => { const n = Math.hypot(x, y, z) || 1; return [Math.atan2(y, x) / D2R, Math.asin(Math.max(-1, Math.min(1, z / n))) / D2R]; };
    if (L == null) {
      for (const pin of pins) list.push({ lon: pin.lon, lat: pin.lat, members: [pin], pin });
    } else {
      const cd = 64 * Math.pow(2, -L / 2), grid = new Map();
      // город у самого дома не рисуем отдельно: дом и так виден и не прячется в кластер
      const hv = this.home && this.homeMark ? toVec(this.home.lon, this.home.lat) : null, near = Math.cos(cd * 0.12 * D2R);
      for (const pin of pins) {
        const v = toVec(pin.lon, pin.lat);
        if (hv && !pin.photo && v[0] * hv[0] + v[1] * hv[1] + v[2] * hv[2] > near) continue;
        const row = Math.floor((pin.lat + 90) / cd), latC = Math.min(89, Math.abs(-90 + (row + 0.5) * cd));
        const nLon = Math.max(1, Math.floor(360 * Math.cos(latC * D2R) / cd));
        const col = Math.min(nLon - 1, Math.floor((this.wrapLon(pin.lon) + 180) / 360 * nLon));
        const k = row * 100000 + col;
        let g = grid.get(k);
        if (!g) grid.set(k, g = { members: [], pin, sx: 0, sy: 0, sz: 0 });
        g.members.push(pin); g.sx += v[0]; g.sy += v[1]; g.sz += v[2];
      }
      for (const g of grid.values()) { const [lon, lat] = ll(g.sx, g.sy, g.sz); list.push({ lon, lat, members: g.members, pin: g.pin }); }
    }
    // смена ступени при тех же данных — кружки плавно сливаются/распадаются ~150 мс
    if (!fadeFn && prev && prev.pins === this.pins && prev.L !== L && !reducedMotion()) {
      const was = new Map();
      for (const g of prev.list) { const v = toVec(g.lon, g.lat); for (const m of g.members) was.set(m, v); }
      for (const g of list) {
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const m of g.members) { const v = was.get(m); if (v) { sx += v[0]; sy += v[1]; sz += v[2]; n++; } }
        if (n) g.from = ll(sx, sy, sz);
      }
      this._ctr = { t0: performance.now(), dur: 150 };
    }
    this._lvl = L;
    if (!fadeFn) this._grp = { pins: this.pins, L, home: this.home, list };
    return list;
  }

  // картинка миниатюры (кэш по адресу); пока не загрузилась — null, рисуем обычный пин
  thumbImage(url) {
    const m = this._imgs || (this._imgs = new Map());
    let im = m.get(url);
    if (!im) {
      im = new Image();
      im.onload = () => { this.dirty = true; };
      im.onerror = () => { im.bad = true; };
      im.src = url; m.set(url, im);
      if (m.size > 64) m.delete(m.keys().next().value);
    }
    return im.complete && im.naturalWidth && !im.bad ? im : null;
  }

  // круглые миниатюры фото над пинами городов: белая обводка 2 px, хвостик к пину; не больше 12, без наложений
  drawThumbs(ctx, singles, boxes, blocked, drawn, alpha = 1) {
    const cand = singles.filter(it => it.pin.thumb && it.z > 0.3);
    if (!cand.length) return;
    const cx = this.cx, cy = this.cy, D = 36, rr = D / 2, placed = [];
    const over = (a, b) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);
    cand.sort((a, b) => ((a.x - cx) ** 2 + (a.y - cy) ** 2) - ((b.x - cx) ** 2 + (b.y - cy) ** 2));
    for (const it of cand) {
      if (placed.length >= 12) break;
      const tx = it.x, ty = it.y - 14 - rr;
      const bx = [tx - rr - 2, ty - rr - 2, tx + rr + 2, it.y - 10];
      if (blocked(bx) || placed.some(b => over(b, bx))) continue;
      const img = this.thumbImage(it.pin.thumb);
      if (!img) continue;
      placed.push(bx);
      ctx.save();
      ctx.globalAlpha = alpha;
      shadeOn(ctx, 'rgba(0,0,0,0.45)', 6, 1.5); ctx.fillStyle = '#FFFFFF';
      ctx.beginPath(); ctx.arc(tx, ty, rr + 2, 0, 7); ctx.fill();
      ctx.restore();
      ctx.beginPath(); ctx.moveTo(tx - 5, ty + rr); ctx.lineTo(tx, ty + rr + 7); ctx.lineTo(tx + 5, ty + rr); ctx.closePath();
      ctx.globalAlpha = alpha; ctx.fillStyle = '#FFFFFF'; ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(tx, ty, rr, 0, 7); ctx.clip();
      const s = Math.max(D / img.naturalWidth, D / img.naturalHeight), w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.drawImage(img, tx - w / 2, ty - h / 2, w, h);
      ctx.restore(); ctx.globalAlpha = 1;
      boxes.push(bx);
      if (alpha >= 0.5) drawn.push({ x: tx, y: ty, pin: it.pin });   // тап по миниатюре — как по пину
    }
  }

  // Подобрать вид для набора точек/контуров: центр и зум.
  fitFor(rings, points = []) {
    let vs = [];
    if (rings && rings.length) {
      const sorted = [...rings].sort((a, b) => b.area - a.area);
      const main = sorted[0];
      // основная территория: крупнейший контур + те, что недалеко от него
      for (const r of sorted) {
        const d = Math.acos(Math.max(-1, Math.min(1, r.c[0] * main.c[0] + r.c[1] * main.c[1] + r.c[2] * main.c[2])));
        if (r === main || (d < main.rad + 0.12 && r.area > main.area * 0.002)) {
          for (let i = 0; i < r.n; i += Math.max(1, Math.floor(r.n / 200))) vs.push([r.xyz[3 * i], r.xyz[3 * i + 1], r.xyz[3 * i + 2]]);
        }
      }
    }
    for (const p of points) vs.push(toVec(p.lon, p.lat));
    if (!vs.length) return null;
    let sx = 0, sy = 0, sz = 0;
    for (const v of vs) { sx += v[0]; sy += v[1]; sz += v[2]; }
    const L = Math.hypot(sx, sy, sz) || 1;
    const c = [sx / L, sy / L, sz / L];
    let rad = 0;
    for (const v of vs) rad = Math.max(rad, Math.acos(Math.max(-1, Math.min(1, v[0] * c[0] + v[1] * c[1] + v[2] * c[2]))));
    rad = Math.max(rad, 0.006);
    return { lon: Math.atan2(c[1], c[0]) / D2R, lat: Math.asin(c[2]) / D2R, rad };
  }

  // Б3-1 (v273, Роман 17.12: «все страны помещаются вверх неравномерно — кто-то больше, кто-то меньше»): рамка главной части страны
  // на экране при камере (lon0, lat0), масштабе S px/рад у центра и кривизне curv (1 — шар, 0 — плоская азимутальная равнопромежуточная).
  // Раньше flyToBand вписывал в просвет сферу fit.rad — у вытянутых стран (Чили, Норвегия) и стран с «хвостами» рамка выходила мельче.
  // Острова — фильтр как в fitFor; контур прорежен до ≤600 точек на кольцо, длинные рёбра (прямые границы по параллели: Канада—США,
  // Алжир) уплотнены до ≤0,5° — растр полей идёт по настоящей линии, а не по хорде между вершинами. Возвращает px относительно
  // центра камеры (x вправо, y вниз) и число точек; null — контура нет
  fitBox(rings, points, lon0, lat0, S, curv = 1) {
    const l = lon0 * D2R, p = lat0 * D2R, c0 = Math.cos(l), s0 = Math.sin(l), cp = Math.cos(p), sp = Math.sin(p);
    const aMax = curv > 1e-3 ? Math.min(Math.PI / 2 / curv, 3.1) : 3.1;
    const b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, n: 0 };
    const add = (X, Y, Z) => {
      const W = X * c0 + Y * s0, qx = Y * c0 - X * s0, qy = cp * Z - sp * W, qz = sp * Z + cp * W;
      const a = Math.acos(Math.max(-1, Math.min(1, qz))); if (!(a < aMax)) return;
      const s = Math.sin(a), f = s < 1e-9 ? 0 : (curv > 1e-3 ? Math.sin(curv * a) / curv : a) / s;
      const x = S * qx * f, y = -S * qy * f;
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; b.n++;
    };
    const addLL = (lon, lat) => { const v = toVec(lon, lat); add(v[0], v[1], v[2]); };
    if (rings && rings.length) {
      const sorted = [...rings].sort((a, b) => b.area - a.area), main = sorted[0];
      for (const r of sorted) {
        const d = Math.acos(Math.max(-1, Math.min(1, r.c[0] * main.c[0] + r.c[1] * main.c[1] + r.c[2] * main.c[2])));
        if (!(r === main || (d < main.rad + 0.12 && r.area > main.area * 0.002))) continue;
        const st = Math.max(1, Math.floor(r.n / 600)), f = r.flat, n = r.n;
        for (let i = 0; i < n; i += st) {
          const j = Math.min(n - 1, i + st), lo0 = f[2 * i], la0 = f[2 * i + 1], lo1 = f[2 * j], la1 = f[2 * j + 1];
          add(r.xyz[3 * i], r.xyz[3 * i + 1], r.xyz[3 * i + 2]);
          const gap = Math.max(Math.abs(lo1 - lo0) * Math.cos((la0 + la1) / 2 * D2R), Math.abs(la1 - la0));
          if (gap > 0.5 && gap < 90) { const m = Math.min(64, Math.ceil(gap / 0.5)); for (let q = 1; q < m; q++) addLL(lo0 + (lo1 - lo0) * q / m, la0 + (la1 - la0) * q / m); }
        }
      }
    }
    for (const q of points || []) if (q && Number.isFinite(q.lon)) addLL(q.lon, q.lat);
    return b.n ? b : null;
  }
}

// Б3-1: обратная проекция для произвольной камеры: смещение (dx вправо, dy вниз) в px от центра → [lon, lat] или null (за краем).
// curv = 1 — ортографическая (как Globe.invert), 0 — азимутальная равнопромежуточная
export function azInvert(lon0, lat0, S, curv, dx, dy) {
  const qx = dx / S, qy = -dy / S, rho = Math.hypot(qx, qy);
  let a;
  if (curv > 1e-3) { if (curv * rho >= 1) return null; a = Math.asin(curv * rho) / curv; } else a = rho;
  if (a >= 3.1) return null;
  const s = rho > 1e-12 ? Math.sin(a) / rho : 0, x = qx * s, y = qy * s, z = Math.cos(a);
  const l = lon0 * D2R, p = lat0 * D2R, c0 = Math.cos(l), s0 = Math.sin(l), cp = Math.cos(p), sp = Math.sin(p);
  const Z = cp * y + sp * z, W = -sp * y + cp * z;
  const X = W * c0 - x * s0, Y = W * s0 + x * c0;
  return [Math.atan2(Y, X) / D2R, Math.asin(Math.max(-1, Math.min(1, Z))) / D2R];
}

export function zoomForRadius(rad, baseR, availHalf) {
  // хотим, чтобы угловой радиус rad занял ~availHalf пикселей
  const k = availHalf / (Math.sin(Math.min(rad, 1.4)) * baseR);
  return Math.max(1, Math.min(k, 120));
}
