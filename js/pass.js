// v236 (pO, «Глобус-паспорт»): «Схема» — нарисованный шар паспорта. Перенесено из прототипа pO без правки theme.js:
// схема подменяется перед кадром (applyPass), свои страны — цветом акцента T.accent (или инеем «Был» #EAF1FA).
import { T, rgba, onLook, onTheme } from './theme.js';
const hx = (h) => { const s = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)); };
export const mix = (a, b, t) => { const A0 = hx(a), B0 = hx(b); return '#' + A0.map((v, i) => Math.round(v + (B0[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase(); };
const FROST = '#EAF1FA';
const SCHEME_PASS = { pass: true, water0: '#16253F', water1: '#070B18', land: '#37363F', coast: 'rgba(196,208,232,0.42)', visited: '#9B6BFF', lived: '#9B6BFF', sel: '#2B3142', other: '#232937',
  edge: 'rgba(236,232,244,0.13)', mineEdge: '#AB83FF', mineUnder: null, neutral: '#C9D2DE', grat: 'rgba(170,190,230,0.06)', shade: 'rgba(4,5,8,0.55)',
  lake: '#0A101F', river: '#5A6E96', shore: 'rgba(150,172,214,0.45)', seaInk: '#7F8FB0', land2: '#33323B', countryInk: 'rgba(214,220,232,0.62)' };
export const PASS = { own: (() => { try { return localStorage.getItem('world-pass-own') === 'frost' ? 'frost' : 'accent'; } catch { return 'accent'; } })() };
// v288 (Роман 18.12: «заливать свои страны да/нет — и если отвечают нет, то нужно снимать заливку и вообще все условия граница, огни,
// рельефы и прочее делать ровно такие же как для стран где мы не были»): только вид шара; ключ world-own-fill ('0' — нет), по умолчанию да
PASS.fill = (() => { try { return localStorage.getItem('world-own-fill') !== '0'; } catch { return true; } })();
export function setOwnFill(on) { PASS.fill = !!on; try { localStorage.setItem('world-own-fill', on ? '1' : '0'); } catch { } }
// стиль страны на шаре: при «Заливать свои страны: нет» свои (был/жил, приглушённая, транзит) рисуются как чужие; «Хочу» — как было
export const fillStyle = (st) => PASS.fill || st === 'wish' ? st : null;
let key = '';
export function setPassOwn(v) { PASS.own = v === 'frost' ? 'frost' : 'accent'; try { localStorage.setItem('world-pass-own', PASS.own); } catch { } key = ''; applyPass(); }
export function applyPass() {
  let S = T.globe.scheme;
  if (!S || !S.pass) { S = T.globe.scheme = JSON.parse(JSON.stringify(SCHEME_PASS)); key = ''; }
  const A = T.accent, k = PASS.own + A.base + A.ink; if (k === key) return; key = k;
  const fr = PASS.own === 'frost';
  S.visited = fr ? rgba(FROST, 0.82) : rgba(A.base, 0.9); S.lived = fr ? rgba(FROST, 0.95) : A.base;
  S.mineEdge = fr ? '#FFFFFF' : A.ink; S.halo = A.base; S.rimC = A.ink; S.tinyMine = fr ? FROST : A.base;
  S.acc = A.base; S.ownA = fr ? FROST : A.base; S.ownInk = fr ? '#FFFFFF' : A.ink; S.frost = fr;
}
onLook(() => { key = ''; }); onTheme(() => { key = ''; });
// v287 (Роман 18.12: «границу ты должен был подумать и предложить решения — потому что на своих странах её не видно»):
// «шов» между двумя своими странами — вариант (а) команды: тёмная линия (ночь 70 %; в «Инее» — тёмно-синяя), толщина растёт с k
// 1,2 → 2 pt. Одна формула для всех k: до k 8 линия идёт по контурам borders-hi (geo10.drawOwnSeams), с k 5,5 → 8 переходит
// в линии 1:10m (geo10.drawBorders) тем же штрихом — без скачка; растр полей шов не рисует (fields uOS)
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function ownSeam(k) {
  const w = 1.2 + 0.4 * sm(2, 5, k) + 0.4 * sm(5, 14, k);
  return { wd: w, ad: 0.7, wc: 0, ac: 0 };   // wd/ad — тёмный шов (pt, непрозрачность); wc/ac — светлая середина (в (а) нет)
}
