// v236 (pO, «Глобус-паспорт»): «Схема» — нарисованный шар паспорта. Перенесено из прототипа pO без правки theme.js:
// схема подменяется перед кадром (applyPass), свои страны — согласованный S2 Final, независимый от UI-акцента.
import { T, rgba, onLook, onTheme } from './theme.js';
const hx = (h) => { const s = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)); };
export const mix = (a, b, t) => { const A0 = hx(a), B0 = hx(b); return '#' + A0.map((v, i) => Math.round(v + (B0[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const FROST = '#EAF1FA';
// S2 Final: approved cartographic pigment, not a global brand/accent change.
// Static derivations match the accepted v7 review, computed once.
const S2 = '#96928A', S2_AMOUNT = 0.85;
const S2_INK = mix(S2, '#FFFFFF', 0.4), S2_OUTLINE = mix(S2, '#10151E', 0.68);
const S2_SHADE = { top: mix(S2, '#FFFFFF', 0.05), mid: mix(S2, '#000000', 0.09),
  deep: mix(S2, '#000000', 0.18), dark35: mix(S2, '#000000', 0.35), dark30: mix(S2, '#000000', 0.30),
  light20: mix(S2, '#FFFFFF', 0.2), light10: mix(S2, '#FFFFFF', 0.1),
  dark08: mix(S2, '#000000', 0.08), dark25: mix(S2, '#000000', 0.25), dark40: mix(S2, '#000000', 0.4) };
const SCHEME_PASS = { pass: true, water0: '#16253F', water1: '#070B18', land: '#37363F', coast: 'rgba(196,208,232,0.42)', visited: '#9B6BFF', lived: '#9B6BFF', sel: '#2B3142', other: '#232937',
  edge: 'rgba(236,232,244,0.13)', mineEdge: '#AB83FF', mineUnder: null, neutral: '#C9D2DE', grat: 'rgba(170,190,230,0.06)', shade: 'rgba(4,5,8,0.55)',
  lake: '#0A101F', river: '#5A6E96', shore: 'rgba(150,172,214,0.45)', seaInk: '#7F8FB0', land2: '#33323B', countryInk: 'rgba(214,220,232,0.62)' };
// v29x (Роман 18.12: «в блоке Заливать свои страны нужно удалить акцент или иней — потому что вверху у нас различные цветовые палитры
// должны заливаться»): свои страны — всегда цветом акцента; «Иней» больше не выбирается, сохранённый 'frost' переводится в акцент
export const PASS = { own: 'accent' };
try { if (localStorage.getItem('world-pass-own')) localStorage.removeItem('world-pass-own'); } catch { }
// v288 (Роман 18.12: «заливать свои страны да/нет — и если отвечают нет, то нужно снимать заливку и вообще все условия граница, огни,
// рельефы и прочее делать ровно такие же как для стран где мы не были»): только вид шара; ключ world-own-fill ('0' — нет), по умолчанию да
PASS.fill = (() => { try { return localStorage.getItem('world-own-fill') !== '0'; } catch { return true; } })();
export function setOwnFill(on) { PASS.fill = !!on; try { localStorage.setItem('world-own-fill', on ? '1' : '0'); } catch { } }
// стиль страны на шаре: при «Заливать свои страны: нет» свои (был/жил, приглушённая, транзит) рисуются как чужие; «Хочу» — как было
export const fillStyle = (st) => PASS.fill || st === 'wish' ? st : null;
// v29x (Роман 18.12: «3 маленьких плитки — это яркость заливки — мягкая, средняя, сильная… прямо сейчас у нас сильная»):
// доля цвета акцента в заливке своих поверх суши с рельефом (шейдер fields.js uFl, запасной холст globe.js). Ключ world-own-fill-level
export const FILL_LEVELS = [['s', 'Мягкая'], ['m', 'Средняя'], ['h', 'Сильная']];
const FILL_A = { s: 0.45, m: 0.7, h: 1 };
const savedLevel = (() => { try { return localStorage.getItem('world-own-fill-level'); } catch { return null; } })();
PASS.lvl = Object.hasOwn(FILL_A, savedLevel) ? savedLevel : 'h';
export function setOwnLevel(v) { PASS.lvl = FILL_A[v] ? v : 'h'; try { PASS.lvl === 'h' ? localStorage.removeItem('world-own-fill-level') : localStorage.setItem('world-own-fill-level', PASS.lvl); } catch { } }
const pctKey='world-own-percent';
// Preserve explicit old preferences and the existing slider/off toggle.
let amount=Object.hasOwn(FILL_A, savedLevel) ? FILL_A[savedLevel] : S2_AMOUNT;
try{const p=Number(localStorage.getItem(pctKey)); if(p>0&&p<=100)amount=p/100}catch{}
export const fillAmount=()=>amount;
export function setAmount(n){
 if(!Number.isFinite(n)||n<0||n>100)return;
 setOwnFill(n>0);
 if(n>0){amount=n/100;try{localStorage.setItem(pctKey,String(n))}catch{}}
}
// v334 (Роман 19.12: «2 глобуса — синий и чёрный … свой глобус также оставить, чтобы я сравнил»): вид шара — 'w' «World» (наш, как был),
// 'b' «Синий», 'g' «Чёрный» (по образцу Codex). Шейдер — fields.js fsSrc(true), ореол — globe.js HALO. Ключ world-globe-skin, по умолчанию 'w'
// v348 (Роман 20.12: «наша основа синий и черный … Темный глобус удали»): два вида, по умолчанию «Чёрный»; сохранённый 'w' открывается «Чёрным»
export const GLOBE_SKINS = [['b', 'Синий'], ['g', 'Чёрный']];
// дымка атмосферы у края в шейдере (uGlow): Синий #1A5790, Чёрный #535863
export const SKIN_GLOW = { b: [0.102, 0.34, 0.56525], g: [0.3, 0.31, 0.35] };
PASS.skin = (() => { try { const v = localStorage.getItem('world-globe-skin'); return v === 'b' ? 'b' : 'g'; } catch { return 'g'; } })();
export function setGlobeSkin(v) { PASS.skin = v === 'b' ? 'b' : 'g'; try { PASS.skin === 'g' ? localStorage.removeItem('world-globe-skin') : localStorage.setItem('world-globe-skin', PASS.skin); } catch { } }
// Same palette uniform slots as before, no new textures or per-frame palette work.
const c = hx(S2).map(v => v / 255);
const S2_GL = { c, d: c.map(v => v * 0.74), l: c.map(v => v * 0.4), e: c.map(v => v * 0.36), s: c.map(v => v * 0.42) };
export function ownGL() { return S2_GL; }
let key = '';
export function applyPass() {
  let S = T.globe.scheme;
  if (!S || !S.pass) { S = T.globe.scheme = JSON.parse(JSON.stringify(SCHEME_PASS)); key = ''; }
  const A = T.accent, k = PASS.own + A.base + A.ink; if (k === key) return; key = k;
  const fr = PASS.own === 'frost';
  S.visited = fr ? rgba(FROST, 0.82) : rgba(S2, 0.9); S.lived = fr ? rgba(FROST, 0.95) : S2;
  S.mineEdge = fr ? '#FFFFFF' : A.ink; S.halo = A.base; S.rimC = A.ink; S.tinyMine = fr ? FROST : S2;
  // Keep original accent tokens for city labels, pins and the approved 3C halo.
  // Country pigment has its own tokens; the WebGL S2 uniforms are unchanged.
  S.acc = A.base; S.ownA = fr ? FROST : A.base; S.ownInk = fr ? '#FFFFFF' : A.ink; S.frost = fr;
  S.fillA = fr ? FROST : S2; S.fillInk = fr ? '#FFFFFF' : S2_INK;
  S.ownShade = fr ? null : S2_SHADE; S.ownOutline = fr ? null : S2_OUTLINE;
}
onLook(() => { key = ''; }); onTheme(() => { key = ''; });
// v287 (Роман 18.12: «границу ты должен был подумать и предложить решения — потому что на своих странах её не видно»):
// «шов» между двумя своими странами — вариант (а) команды: тёмная линия (ночь 70 %; в «Инее» — тёмно-синяя), толщина растёт с k
// 1,2 → 2 pt. Одна формула для всех k: линия идёт по контурам borders-hi (geo10.drawOwnSeams), с k 5,5 → 6 (v306; было 5,5 → 8) переходит
// в линии 1:10m (geo10.drawBorders) тем же штрихом — без скачка; растр полей шов не рисует (fields uOS)
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function ownSeam(k, enhance = PASS.fill && PASS.own !== 'frost') {
  const w = 1.2 + 0.4 * sm(2, 5, k) + 0.4 * sm(5, 14, k);
  return { wd: w + (enhance ? 0.3 : 0), ad: enhance ? 0.88 : 0.7, wc: 0, ac: 0 };   // wd/ad — тёмный шов (pt, непрозрачность); wc/ac — светлая середина (в (а) нет)
}
