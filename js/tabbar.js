// World — нижнее меню «как в Telegram»: капсула-стекло нейтрального серого, общая линза Liquid Glass, свои значки (итог 7 дек., v2 по замеру).
// Значки: Страны — «Сетка» (countries-6-fill), Путь — «Столбики и тренд» (path-10-fill), Планы — «Стреловидный» (plans-6-fill),
// Настройки — «Профиль в круге» (settings-5-fill), с фото — фото ⌀ 25 → 20 с кольцом акцента 2 px.
// Все значки ВСЕГДА залиты (как у Telegram): невыбранные — белые, выбранный — светлый Фиолет. Смены контур → заливка нет.
// Выбор = перекраска линзой + своя многочастная анимация значка (MOVES, шаг 4: Страны — шар проворачивается, Путь — столбики
// прыгают и тренд выстреливает, Планы — взлёт с линиями скорости, Настройки — голова подпрыгивает / фото сжимается и качается).
// Тайминг сверен с tgvid/f_*.png (30 к/с): старт при посадке линзы (≈ 120–150 мс), сжатие ≈ +100 мс, перелёт ≈ +240 мс, покой ≈ +450 мс.
// Меню строится ОДИН раз; при переключении меняются только состояния (линза, деталь), DOM не перерисовывается.
// Под CSP без 'unsafe-inline': в разметке нет атрибутов style — стили ставятся через CSSOM (data-st → el.style.cssText).
// v198: пятый пункт посередине — «+» (Добавить). Это не вкладка, а действие (номер вкладки не занимает); открывает стеклянную
// карточку «Добавить» (js/app.js, openAddCard).
// v209 = d213 (Роман о v208: «чёрный овал должен наезжать на +», «+ ровно такая же иконка», «подпрыгивание плохо»; прототип plusproto2):
// «+» — залитый круг с вырезанным плюсом (как диски «Стран» и «Настроек»), в обоих слоях: белый снаружи линзы, акцент — внутри.
// Касание «+» — линза переезжает на него ТЕМ ЖЕ движением, что на вкладку (пружина lens, капля → плашка); когда садится —
// значок играет своё движение — v209 (Роман выбрал вариант 1 «Поворот»): четверть оборота плюса пружиной. Пока карточка открыта — плашка на «+»; закрыли — плашка
// возвращается на текущую вкладку (значок вкладки при этом не играет: это не новый выбор). Тап по вкладке при открытой
// карточке — линза летит с «+» прямо на эту вкладку. reduce-motion — линза переставляется сразу, значок не движется.
// v216 (Роман выбрал в прототипе m215 «посмелее»): Страны 3 «Орбита», Путь 5 «Искры на острие», «+» 4 «Печать», Планы — как v214,
// Профиль 1 «Спираль акцента» (и для фото, и для значка). Варианты перенесены из m215 (js/variants.js) один в один: VAR + DEF_VARS.
// Ритм — сетка «Пути» (≈ 500 мс), старт при посадке линзы, в конце — ровно исходный значок; reduce-motion — только перекраска.
// v217 (Роман, прототип m217): «+» 6 «Четвертинки», Профиль 2 «Сонар» (фото и значок) — вместо «Печати» и «Спирали акцента».
import { ADD, ADD_KEY } from './navicons.js';

/* ---------- 1. Пружины: масса 1, жёсткость k, демпфирование c; таблица по миллисекундам (шаг 1 мс) ---------- */
export const SPR = {
  lens: { k: 640, c: 40 },   // ζ≈0,80 — перелёт линзы (k по дальности: 640 − 120·(n−1)): 1 вкладка — 90 % пути за 118 мс, 3 — за 150 мс
  land: { k: 700, c: 40 },   // ζ≈0,76 — линза оседает в плашку, почти без «приседания»
  fill: { k: 520, c: 34 },   // ζ≈0,75 — фото сжимается в кольцо
};
const cache = {};
function table(name, mode) {
  const key = name + mode + SPR[name].k; if (cache[key]) return cache[key];
  const { k, c } = SPR[name]; let x = 0, v = mode === 'imp' ? 1 : 0, peak = 0; const a = [];
  for (let i = 0; i < 4000; i++) {
    a.push(x);
    const acc = mode === 'step' ? -k * (x - 1) - c * v : -k * x - c * v;
    v += acc / 1000; x += v / 1000; peak = Math.max(peak, Math.abs(x));
    if (i > 40 && (mode === 'step' ? Math.abs(1 - x) < 0.002 && Math.abs(v) < 0.05 : Math.abs(x) < 0.004 * peak && Math.abs(v) < 0.05 * peak)) break;
  }
  if (mode === 'imp') for (let i = 0; i < a.length; i++) a[i] /= peak;
  a[a.length - 1] = mode === 'step' ? 1 : 0;
  return (cache[key] = a);
}
function at(tab, ms) { if (ms <= 0) return 0; const n = tab.length - 1; if (ms >= n) return tab[n]; const i = ms | 0, f = ms - i; return tab[i] * (1 - f) + tab[i + 1] * f; }
const HAS_LINEAR = (() => { try { return CSS.supports('transition-timing-function', 'linear(0, 0.5 50%, 1)'); } catch (e) { return false; } })();
function springEase(name) {
  const t = table(name, 'step'), n = 28, vals = [];
  for (let i = 0; i <= n; i++) vals.push(+at(t, (t.length - 1) * i / n).toFixed(4));
  return { easing: HAS_LINEAR ? 'linear(' + vals.join(', ') + ')' : (Math.max(...vals) > 1.01 ? 'cubic-bezier(.3,1.32,.55,1)' : 'cubic-bezier(.22,1,.36,1)'), dur: t.length - 1 };
}
function sampled(name, mode, fn, n = 24) {
  const t = table(name, mode), kf = [];
  for (let i = 0; i <= n; i++) { const o = i / n; const f = fn(at(t, (t.length - 1) * o)); f.offset = o; kf.push(f); }
  return { kf, dur: t.length - 1 };
}
const r2 = n => Math.round(n * 100) / 100;
const qa = (el, s) => Array.from(el.querySelectorAll(s));

/* ---------- 2. Значки: сетка 28, только залитые силуэты (шаг 3: чёткость как у Telegram) ----------
   Видимый знак 21–22 pt (как трубка/газета Telegram), все вырезы ≥ 2 pt (на @3x — 6 px), нет щелей тоньше 1,6 pt,
   нет касательных «серпов» у края; координаты кратны 0,5. Деталей, которые мылятся на @2x, нет. */
const FSw = (w) => `fill="currentColor" stroke="currentColor" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const F = 'fill="currentColor"';
const K = (w = 2) => `fill="none" stroke="#000" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const mask = (id, inner) => `<mask id="${id}" maskUnits="userSpaceOnUse" x="-6" y="-6" width="40" height="40"><rect x="-6" y="-6" width="40" height="40" fill="#fff"/>${inner}</mask>`;
const org = (x, y) => `data-st="transform-box:view-box;transform-origin:${x}px ${y}px"`;
const O = org(14, 14);
const JET = 'M14 2.5c.95 0 1.55 1.05 1.55 2.45V10.3l8.85 6.5c.38.28.6.72.6 1.2v.55c0 .42-.4.72-.8.6L15.55 16.5v4.4l2.55 1.95c.2.16.32.4.32.66v.42c0 .32-.3.55-.62.47L14 23.5l-3.8.9c-.32.08-.62-.15-.62-.47v-.42c0-.26.12-.5.32-.66l2.55-1.95v-4.4L3.8 19.15c-.4.12-.8-.18-.8-.6V18c0-.48.22-.92.6-1.2l8.85-6.5V4.95c0-1.4.6-2.45 1.55-2.45z';
// Сетка: диск ⌀ 22, меридианы — эллипс 5 × 12,5 (выходит за полюса: вырез пересекает край под углом, без серпов), параллели насквозь; вырезы 2
const GRID = '<ellipse cx="14" cy="14" rx="5" ry="12.5" ' + K(2) + '/><path d="M1 9.5Q14 12.5 27 9.5M1 18.5Q14 21.5 27 18.5" ' + K(2) + '/>';
// Столбики и тренд: столбики 5 × (6 / 8,5 / 12), зазоры 2,5; линия 2,5 с наконечником; вырез вокруг линии 1,7
const TREND = 'M4 14L10.5 9L14.5 11.5L22.5 4.5';
const HEAD = 'M18 4.5H23V9.5';
const BARS = [[4, 18], [11.5, 15.5], [19, 12]];
// Профиль в круге: диск ⌀ 22, голова-вырез r 4, плечи-вырез до внутреннего круга r 9,3 — снизу ровное кольцо 1,7 без сужения в ноль
const SHOULDERS = 'M8.5 21.5C9.5 19 11.5 17.5 14 17.5S18.5 19 19.5 21.5A9.3 9.3 0 0 1 8.5 21.5Z';

// Анимируемые части вынесены в группы (их двигает iconPulse через атрибут transform — работает и внутри <mask>):
// .ab — тело (диск/силуэт), .am — меридианы (в маске), .ar — тренд (линия + её вырез в маске), .b0–.b2 — столбики,
// .ap — самолёт, .as — линии скорости (в покое прозрачны), .ah — голова (вырез в маске), .aw — плечи (вырез в маске).
export const ICONS = {
  countries: { n: 'Сетка', file: 'countries-6-fill',
    f: u => `<defs>${mask(u, '<g class="am"><ellipse class="m0" cx="14" cy="14" rx="5" ry="12.5" ' + K(2) + '/><ellipse class="m1" cx="-2" cy="14" rx="3" ry="12.5" ' + K(2) + '/></g><path d="M1 9.5Q14 12.5 27 9.5M1 18.5Q14 21.5 27 18.5" ' + K(2) + '/>')}</defs><g class="ab"><circle cx="14" cy="14" r="11" ${F} mask="url(#${u})"/></g>` },
  years: { n: 'Столбики и тренд', file: 'path-10-fill',
    f: u => `<defs>${mask(u, `<g class="ar"><path d="${TREND}" ${K(5.9)}/><path d="${HEAD}" ${K(5.9)}/></g>`)}</defs><g mask="url(#${u})">${BARS.map(([x, t], i) => `<g class="b${i}"><rect x="${x}" y="${t}" width="5" height="${24 - t}" rx="1.5" ${F}/></g>`).join('')}</g>` +
      `<g class="ar"><path d="${TREND}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><path d="${HEAD}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></g>` },
  plans: { n: 'Стреловидный', file: 'plans-6-fill',
    f: u => `<g transform="rotate(45 14 14)"><g class="as"><path class="s0" opacity="0" d="M5 21.5V25.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path class="s1" opacity="0" d="M23 21.5V25.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></g></g>` +
      `<g class="ap"><g transform="rotate(45 14 14)"><path d="${JET}" ${FSw(1.7)}/></g></g>` },
  // v209: «+» — залитый круг ⌀ 21,5 с вырезом-плюсом 2,7 (navicons.js, ADD), как у остальных: силуэт в маске, без контура.
  // Части для движения: .ab — тело (приседает), в маске .pc — вырез-плюс (поворачивается)
  add: { n: ADD.n, file: 'add-' + ADD_KEY,
    f: u => `<defs>${mask(u, `<g class="pc"><path d="${ADD.plus}" ${K(ADD.cut)}/></g>`)}</defs>` +
      `<g class="ab"><path d="${ADD.body}" ${F} mask="url(#${u})"/></g>` },
  profile: { n: 'Профиль в круге', file: 'settings-5-fill',
    f: u => `<defs>${mask(u, `<g class="ah"><circle cx="14" cy="10.5" r="4" fill="#000"/></g><g class="aw"><path d="${SHOULDERS}" fill="#000"/></g>`)}</defs><g class="ab"><circle cx="14" cy="14" r="11" ${F} mask="url(#${u})"/></g>` },
};

/* ---------- Движение значков (шаг 4, по кадрам tgvid: f_066…089, f_102…125, f_162…185, f_195…218, f_223…246) ----------
   У Telegram у каждого значка своя многочастная анимация: старт, когда линза садится; сжатие ≈ 12–18 % к ≈ 100 мс, вытягивание
   с перелётом ≈ +8–12 % к ≈ 240 мс, затухание к ≈ 450 мс. Профили — опорные точки [мс, значение], между ними smoothstep
   (нулевая скорость в экстремумах, наибольшая — на переходах, как у затухающей пружины). */
const PR = {
  SQ:   [[0, 0], [100, -1], [240, .75], [350, -.22], [440, .06], [500, 0]],   // сжатие → вытягивание с перелётом
  OB:   [[0, 0], [120, 1], [260, -.3], [370, .08], [460, 0]],                // вылет и возврат с перелётом
  DASH: [[0, 0], [60, -.3], [170, 1], [300, -.22], [410, .05], [480, 0]],     // замах назад → рывок → отскок
  HOP:  [[0, 0], [110, 1], [230, -.35], [330, .1], [420, 0]],                 // прыжок и приземление
  LN:   [[0, 0], [110, 0], [170, 1], [260, .85], [370, 0]],                   // линии скорости: вспыхнули и погасли
  // v214: «Планы» на сетке «Пути» (SQ: 100 / 240 / 350 / 440 / 500)
  DASHW: [[0, 0], [100, -.3], [240, 1], [350, -.22], [440, .05], [500, 0]],   // замах назад → рывок → отскок
  LNW:  [[0, 0], [150, 0], [240, 1], [330, .85], [440, 0]],                   // линии скорости вспыхивают с рывком
};
function prof(K, t) {
  if (t <= 0) return 0;
  for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]), s = u * u * (3 - 2 * u); return K[i][1] + (K[i + 1][1] - K[i][1]) * s; }
  return K[K.length - 1][1];
}
export const ANIM_MS = 500;
/* v214 (Роман: «идеально скорость как на иконке Путь»): у всех значков один ритм — сетка «Пути» (PR.SQ): замах к 100 мс, главный
   ход к 240, отскок к 350, дотяжка к 440, покой к 500; вторые части запаздывают на ≤ 55–110 мс, как столбики «Пути» (конец ≤ 610).
   Старт у всех один — когда линза садится (tland − 30), в том числе у фото профиля. Характер движения у каждого свой. */
// v212: «Страны» и «+» — общий профиль TURN (замах −7 %, перелёт 12 %); v214 — на сетке «Пути» (было: 60 / 240 / 340 / 430)
const TURN = [[0, 0], [100, -.07], [240, 1.12], [350, .97], [440, 1.01], [500, 1]];
// v214: профиль «по воронке» — один оборот с уменьшением до 0,7 и обратно, без перелёта и покачиваний; поворот быстрее всего, когда
// кружок меньше всего (как в воронке); те же 500 мс, что у «+» и «Пути»
const FUN_MS = 500;
function funnel(t) {
  const u = Math.max(0, Math.min(1, t / FUN_MS)), e = u * u * u * (u * (u * 6 - 15) + 10), b = Math.sin(Math.PI * u);
  return { r: 360 * e, s: 1 - .3 * b * b };
}
const MS = { years: 610, plans: 555, add: 555, countries: 555 };   // у «Пути» последний столбик запаздывает на 110 мс — движок доигрывает до конца (v213 обрывал на 500)
const f3 = n => (Math.abs(n) < 1e-4 ? 0 : Math.round(n * 1000) / 1000);
// преобразование вокруг точки (ox, oy): сдвиг, поворот, масштаб
const T = (ox, oy, { x = 0, y = 0, r = 0, sx = 1, sy = 1 } = {}) =>
  (x || y ? `translate(${f3(x)} ${f3(y)}) ` : '') + `translate(${ox} ${oy})` + (r ? ` rotate(${f3(r)})` : '') + (sx !== 1 || sy !== 1 ? ` scale(${f3(sx)} ${f3(sy)})` : '') + ` translate(${-ox} ${-oy})`;
const setT = (els, v) => els.forEach(e => e.setAttribute('transform', v));
/* v209: движение «+» — вариант 1 «Поворот» (Роман, прототип plusproto2): ≤ 500 мс, старт — когда линза садится, как у вкладок.
   Плюс делает четверть оборота пружиной (замах −6°, перелёт ≈ 12 %), диск чуть приседает (опора — низ круга, PR.SQ).
   Конец — ровно исходный значок (плюс, повёрнутый на 90°, — та же картинка). */
// v214: поворот запаздывает на 55 мс за приседанием диска — как второй столбик «Пути» (тот же разброс по времени, конец 555 мс)
const LAG = 55;
function addTurn(q, t) {
  const r = prof(TURN, t - LAG), s = prof(PR.SQ, t) * .6;
  setT(q('.pc'), t > 500 + LAG || t <= LAG ? '' : T(14, 14, { r: 90 * r }));
  setT(q('.ab'), T(14, 25, { sx: 1 - .09 * s, sy: 1 + .12 * s }));
}
const MOVES = {
  add: addTurn,
  // шар «проворачивается»: меридиан уезжает вправо и сужается к краю, с левого края входит следующий; диск сплющивается и отскакивает
  // v212 (Роман): шар крутится как «+» — тот же профиль TURN и то же приседание; фаза меридианов проходит полный круг узора (π),
  // как плюс — четверть оборота (та же картинка в конце). Меридиан — эллипс с полушириной 11·|sin φ|; второй (сдвиг 90°) — только в движении
  countries(q, t) {
    const end = t > ANIM_MS + LAG || t <= 0, p = prof(TURN, t - LAG);
    const f0 = Math.asin(5 / 11), f = f0 + Math.PI * p, s = prof(PR.SQ, t) * .6;
    setT(q('.ab'), end ? '' : T(14, 25, { sx: 1 - .09 * s, sy: 1 + .12 * s }));
    // ширину меридиана меняем атрибутом rx (масштаб растянул бы и линию-вырез)
    q('.m0').forEach(e => e.setAttribute('rx', end ? '5' : f3(Math.max(.01, 11 * Math.abs(Math.sin(f))))));
    q('.m1').forEach(e => { e.setAttribute('cx', end ? '-2' : '14'); e.setAttribute('rx', end ? '3' : f3(Math.max(.01, 11 * Math.abs(Math.cos(f))))); });
  },
  // столбики подпрыгивают по очереди (приседание → вытягивание), тренд выстреливает вверх-вправо и возвращается
  years(q, t) {
    [0, 1, 2].forEach(i => { const s = prof(PR.SQ, t - 55 * i); setT(q('.b' + i), T(BARS[i][0] + 2.5, 24, { sy: 1 + .32 * s, sx: 1 - .07 * s })); });
    const o = prof(PR.OB, t - 70); setT(q('.ar'), T(14, 14, { x: 3 * o, y: -3 * o, r: -6 * o }));
  },
  // «взлёт»: замах, нос вверх, рывок вперёд; позади на миг две линии скорости; возврат с перелётом
  // v214: на сетке «Пути» — рывок к 240 (был 170), нос вверх — как тренд «Пути» (OB с запаздыванием 70), линии вспыхивают с рывком
  plans(q, t) {
    const d = prof(PR.DASHW, t), r = prof(PR.OB, t - 70), k = .7071;
    setT(q('.ap'), T(14, 14, { x: 3.4 * d * k, y: -3.4 * d * k, r: -13 * r, sx: 1 + .05 * d, sy: 1 + .05 * d }));
    [['.s0', 5, 0], ['.s1', 23, 55]].forEach(([c, x, dl]) => {   // линия вырастает из-за крыла, затем отстаёт и гаснет
      const v = prof(PR.LNW, t - dl), late = t - dl > 240 ? 1 : 0;
      q(c).forEach(e => e.setAttribute('opacity', f3(v)));
      setT(q(c), T(x, 21.5, { y: 2.5 * (1 - v) * late, sy: .35 + .65 * v }));
    });
  },
  // v214 (Роман): профиль «закручивается по воронке» — весь кружок делает оборот, уменьшаясь до 0,7, и раскручивается обратно в 1
  // (вырезы головы и плеч в маске едут вместе с кругом). Было: голова подпрыгивала и кивала, диск приседал
  profile(q, t) {
    const f = funnel(t);
    setT(q('.ab'), t <= 0 || t >= FUN_MS ? '' : T(14, 14, { r: f.r, sx: f.s, sy: f.s }));
  },
};

/* ---------- v216: варианты движения из прототипа m215 (js/variants.js), один в один ----------
   VAR[id] = { k, n, ms, f(u) — своя разметка значка (иначе ICONS[k].f), move(q, t) — движение значка (t ≥ ms → исходный вид),
   pf() — накладка поверх фото, photo(els, t, base) — движение фото }. DEF_VARS — какие варианты стоят в меню. */
const VAR = {};
const ACC = '#AB83FF';
const S = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const seg = (t, a, b) => S((t - a) / (b - a));
const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin(Math.PI * (t - a) / (b - a)));
const att = (els, k, v) => els.forEach(e => e.setAttribute(k, v));
// штрих длиной len (pathLength 1); нулевой штрих прячется — иначе круглый конец рисует точку
const dash = (e, len, off = 0) => { e.setAttribute('stroke-dasharray', len > .004 ? `${f3(len)} 2` : '0 2'); e.setAttribute('stroke-dashoffset', f3(off)); e.setAttribute('visibility', len > .004 ? 'visible' : 'hidden'); };
const STR = (w, c = 'currentColor') => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const GO = TURN;
const def = (id, o) => { VAR[id] = Object.assign({ ms: 520 }, o); return id; };

/* Страны 3 «Орбита» — диск ⌀ 22, меридиан-эллипс и две параллели вырезаны маской; по наклонной орбите пролетает спутник со штрихом-шлейфом */
const PAR0 = 'M1 9.5Q14 12.5 27 9.5', PAR1 = 'M1 18.5Q14 21.5 27 18.5';
function globe(u, { maskX = '', over = '' } = {}) {
  const pl = `<g class="p0"><path d="${PAR0}" ${K(2)}/></g><g class="p1"><path d="${PAR1}" ${K(2)}/></g>`;
  return `<defs>${mask(u, `<g class="am"><ellipse class="m0" cx="14" cy="14" rx="5" ry="12.5" ${K(2)}/><ellipse class="m1" cx="14" cy="14" rx=".01" ry="12.5" ${K(2)} opacity="0"/></g><g class="pl">${pl}</g>${maskX}`)}</defs>` +
    `<g class="ab"><circle cx="14" cy="14" r="11" ${F} mask="url(#${u})"/></g>${over}`;
}
// проворот меридианов: фаза φ (0 → π — полный круг узора); второй меридиан виден только в движении
function roll(q, p, end) {
  const f0 = Math.asin(5 / 11), f = f0 + Math.PI * p;
  att(q('.m0'), 'rx', end ? '5' : f3(Math.max(.01, 11 * Math.abs(Math.sin(f)))));
  q('.m1').forEach(e => { e.setAttribute('opacity', end ? '0' : '1'); e.setAttribute('rx', end ? '.01' : f3(Math.max(.01, 11 * Math.abs(Math.cos(f))))); });
}
def('c3', { k: 'countries', n: 'Орбита',
  f: u => globe(u, { maskX: `<g transform="rotate(-22 14 14)"><ellipse class="orb ok" cx="14" cy="14" rx="13" ry="4.6" pathLength="1" ${K(3.6)} stroke-dasharray="0 2" visibility="hidden"/><circle class="sat sk" cx="27" cy="14" r="2.9" fill="#000" opacity="0"/></g>`,
    over: `<g transform="rotate(-22 14 14)"><ellipse class="orb" cx="14" cy="14" rx="13" ry="4.6" pathLength="1" ${STR(1.4)} stroke-dasharray="0 2" visibility="hidden"/><circle class="sat" cx="27" cy="14" r="1.7" fill="currentColor" opacity="0"/></g>` }),
  move(q, t) { const end = t >= 520 || t <= 0;
    const h = 1.05 * seg(t, 60, 470), tail = Math.max(0, h - .32 * bump(t, 40, 520) - .02);
    q('.orb').forEach(e => dash(e, end ? 0 : Math.max(0, h - tail), -tail));
    const a = 2 * Math.PI * h + .5 * Math.PI;   // старт снизу, против часовой — как пролёт перед шаром
    const x = 14 + 13 * Math.cos(-a), y = 14 - 4.6 * Math.sin(-a);
    q('.sat').forEach(e => { e.setAttribute('cx', f3(x)); e.setAttribute('cy', f3(y)); e.setAttribute('opacity', end ? '0' : f3(Math.min(1, 4 * bump(t, 60, 500)))); });
    roll(q, end ? 0 : .5 * prof(GO, t - 60), end);
    setT(q('.ab'), end ? '' : T(14, 14, { sx: 1 - .04 * bump(t, 0, 200), sy: 1 - .04 * bump(t, 0, 200) })); } });

/* Путь 5 «Искры на острие» — столбики подпрыгивают, тренд выстреливает, с острия стрелки разлетаются три искры */
const LN = (cls, w, c) => `<g class="${cls}"><path class="tl" d="${TREND}" pathLength="1" ${c ? STR(w) : K(w)}/><path class="th" d="${HEAD}" pathLength="1" ${c ? STR(w) : K(w)}/></g>`;
function chart(u, { over = '' } = {}) {
  return `<g class="all"><defs>${mask(u, LN('ar', 5.9, false))}</defs><g mask="url(#${u})">${BARS.map(([x, t], i) => `<g class="b${i}"><rect x="${x}" y="${t}" width="5" height="${24 - t}" rx="1.5" ${F}/></g>`).join('')}</g>` +
    LN('ar', 2.5, true) + over + '</g>';
}
const bar = (q, i, sy, sx = 1, y = 0) => setT(q('.b' + i), T(BARS[i][0] + 2.5, 24, { sy, sx, y }));
const SPK = [[-90, 0], [-35, 30], [20, 60]];
def('y5', { k: 'years', n: 'Искры на острие',
  ms: 600, f: u => chart(u, { over: `<g class="spk">${SPK.map(([a], i) => `<path class="sp${i}" d="M23 4.5h0" ${STR(1.6)} opacity="0" transform="rotate(${a} 23 4.5)"/>`).join('')}</g>` }),
  move(q, t) { const end = t >= 600 || t <= 0;
    [0, 1, 2].forEach(i => { const s = prof(PR.SQ, t - 55 * i); bar(q, i, end ? 1 : 1 + .2 * s, end ? 1 : 1 - .05 * s); });
    const o = prof(PR.OB, t - 70); setT(q('.ar'), end ? '' : T(14, 14, { x: 2.4 * o, y: -2.4 * o }));
    SPK.forEach(([a, dl], i) => { const e = seg(t, 170 + dl * .5, 430 + dl), r1 = 2.6 + 4.2 * e, r2 = r1 + 2.6 * (1 - e);
      q('.sp' + i).forEach(el => { el.setAttribute('d', `M${f3(23 + r1)} 4.5H${f3(23 + r2)}`); el.setAttribute('opacity', end ? '0' : f3(t < 170 + dl * .5 ? 0 : Math.min(1, 3 * (1 - e)))); }); }); } });

/* v217 (Роман выбрал в прототипе m217: «+ 6, Профиль 2»): «+» 6 «Четвертинки», Профиль 2 «Сонар» (и для фото, и для значка).
   Перенесены из m217 (js/variants.js) один в один. «Печать» (v216) и «Спираль акцента» (v216) удалены. */
// волна-кольцо: радиус r0 → r1, толщина w0 → .6, гаснет
const ring = (cls, r = 10.75, w = 2) => `<circle class="${cls}" cx="14" cy="14" r="${r}" ${STR(w)} opacity="0"/>`;
function wave(q, cls, t, a, b, r0, r1, w0, end) {
  const e = seg(t, a, b), on = !end && t > a && t < b;
  q(cls).forEach(c => { c.setAttribute('r', f3(r0 + (r1 - r0) * (1 - (1 - e) * (1 - e)))); c.setAttribute('stroke-width', f3(w0 - (w0 - .6) * e)); c.setAttribute('opacity', on ? f3(1 - e) : '0'); });
}

/* «+» 6 «Четвертинки» — круг ⌀ 21,5 с вырезом-плюсом 2,7: плюс прорезает круг до края, четыре дольки разъезжаются по диагоналям
   (плюс на миг становится большим) и сходятся с пружиной */
const PV = l => `M14 ${f3(14 - l)}V${f3(14 + l)}`, PHz = l => `M${f3(14 - l)} 14H${f3(14 + l)}`;
const QD = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
def('n6', { k: 'add', n: 'Четвертинки', ms: 580,
  f: u => `<defs>${mask(u, `<g class="pc"><path class="pv" d="${PV(5.4)}" ${K(ADD.cut)}/><path class="ph2" d="${PHz(5.4)}" ${K(ADD.cut)}/></g>`)}` +
    QD.map(([x, y], i) => `<clipPath id="${u}q${i}"><rect x="${x < 0 ? -6 : 14}" y="${y < 0 ? -6 : 14}" width="20" height="20"/></clipPath>`).join('') + '</defs>' +
    `<g class="ab"><path class="bd" d="${ADD.body}" ${F} mask="url(#${u})"/></g>` +
    QD.map((_, i) => `<g class="q${i}" visibility="hidden"><path d="${ADD.body}" ${F} mask="url(#${u})" clip-path="url(#${u}q${i})"/></g>`).join(''),
  move(q, t) { const end = t >= 580 || t <= 0;
    const ext = end ? 0 : seg(t, 0, 90) * (1 - seg(t, 400, 520)), L = 5.4 + 7 * ext;
    att(q('.pv'), 'd', PV(L)); att(q('.ph2'), 'd', PHz(L));
    const d = prof([[0, 0], [80, 0], [220, 1], [330, -.18], [420, .04], [500, 0]], t);
    att(q('.bd'), 'visibility', end ? 'visible' : 'hidden');
    QD.forEach(([x, y], i) => { q('.q' + i).forEach(e => e.setAttribute('visibility', end ? 'hidden' : 'visible')); setT(q('.q' + i), end ? '' : T(14, 14, { x: 2.6 * x * d, y: 2.6 * y * d })); }); } });

/* Профиль 2 «Сонар» — значок (или фото с кольцом) коротко «вздрагивает», и от кольца расходятся две волны акцента; лицо не крутится */
function person(u, { over = '' } = {}) {
  return `<defs>${mask(u, `<g class="cut"><g class="ah"><circle cx="14" cy="10.5" r="4" fill="#000"/></g><g class="aw"><path d="${SHOULDERS}" fill="#000"/></g></g>`)}</defs>` +
    `<g class="ab"><circle class="dk2" cx="14" cy="14" r="11" ${F} mask="url(#${u})"/></g>${over}`;
}
const phT = (els, s) => { els.ph.style.transform = s; };
const ovq = (els, s) => (els.ov ? Array.from(els.ov.querySelectorAll(s)) : []);
// вернуть фото в покой: фото 0,8, накладка и кольцо — без преобразований
function phRest(els) {
  phT(els, 'scale(.8)');
  if (els.ov) els.ov.style.transform = '';
  if (els.ring) els.ring.parentNode.style.transform = '';
}
const rgS = (els, s) => { if (els.ring) els.ring.parentNode.style.transform = `scale(${f3(s / .8)}, ${f3(s / .8)})`; };
const SON = [[0, 0], [90, -1], [220, .6], [330, -.12], [420, 0]];
def('s2', { k: 'profile', n: 'Сонар', ms: 600,
  f: u => person(u, { over: ring('w0', 11, 2.4) + ring('w1', 11, 2) }),
  move(q, t) { const end = t >= 600 || t <= 0, s = prof(SON, t);
    setT(q('.ab'), end ? '' : T(14, 14, { sx: 1 + .16 * s, sy: 1 + .16 * s }));
    wave(q, '.w0', t, 120, 470, 11.5, 18, 2.6, end); wave(q, '.w1', t, 230, 590, 11.5, 17, 2, end); },
  pf: () => `<circle class="w0" cx="14" cy="14" r="12.5" ${STR(2.4, ACC)} opacity="0"/><circle class="w1" cx="14" cy="14" r="12.5" ${STR(2, ACC)} opacity="0"/>`,
  photo(els, t, base) { const end = t >= 600; if (end) phRest(els);
    const s = 1 + .16 * prof(SON, t);
    if (!end) { phT(els, `scale(${f3(base * s)})`); rgS(els, .8 * s); }
    const q = c => ovq(els, c); wave(q, '.w0', t, 120, 470, 13, 18.5, 2.6, end); wave(q, '.w1', t, 230, 590, 13, 17.5, 2, end); } });
// 2.2b: the exact S-shaped route artwork from the empty Path sheet, sized to a 22 px glyph.
// The path is traced once when the lens lands; the two endpoint rings remain legible.
VAR.yroute = { k: 'years', n: 'Маршрут', ms: 560,
  f: () => `<g transform="translate(1.5 1.5) scale(1.25)" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <circle class="yr-start" cx="4" cy="16" r="2"/><circle class="yr-end" cx="16" cy="4" r="2"/>
    <path class="yr-base" d="M6 16h7a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h7"/>
    <path class="yr-trace" d="M6 16h7a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h7" pathLength="1" visibility="hidden"/>
    <circle class="yr-traveler" r="1.55" fill="currentColor" stroke="none" visibility="hidden"/>
  </g>`,
  move: (q,t) => {
    const line=q('.yr-base')[0], trace=q('.yr-trace')[0], traveler=q('.yr-traveler')[0];
    const start=q('.yr-start'), end=q('.yr-end');
    if(!line||!trace||!traveler)return;
    if(t<=0||t>=560){line.removeAttribute('opacity');trace.setAttribute('visibility','hidden');traveler.setAttribute('visibility','hidden');setT(start,'');setT(end,'');return;}
    const amount=seg(t,55,460), strength=seg(t,0,65)*(1-seg(t,460,560));
    line.setAttribute('opacity',f3(1-.72*strength));dash(trace,amount);trace.setAttribute('opacity',f3(strength));
    const pos=line.getPointAtLength(line.getTotalLength()*amount);
    traveler.setAttribute('cx',f3(pos.x));traveler.setAttribute('cy',f3(pos.y));
    traveler.setAttribute('opacity',f3(strength*Math.sin(Math.PI*amount)));
    traveler.setAttribute('visibility',amount>0&&amount<1?'visible':'hidden');
    const a=1+.14*bump(t,0,160),b=1+.18*bump(t,400,560);
    setT(start,T(4,16,{sx:a,sy:a}));setT(end,T(16,4,{sx:b,sy:b}));
  }
};
// 2.2c: five transient effects, all share the same 22 px resting route.
const routeEffects = [
  '<g class="yr-fx" fill="currentColor" stroke="none">'+[1.35,1.05,.75].map((r,i)=>`<circle class="yr-tail${i}" r="${r}" opacity="0"/>`).join('')+'</g>',
  '<g class="yr-fx">'+[0,1,2].map(i=>`<path class="yr-spark${i}" stroke-width="1.25" opacity="0"/>`).join('')+'</g>',
  '<g class="yr-flag" opacity="0"><path d="M16 4V-3.6" stroke-width="1.15"/><path d="M16-3.6H21L19.6-1.6 21 .4H16Z" fill="currentColor" stroke="none"/></g>',
  '<g class="yr-fx" fill="currentColor" stroke="none">'+[0,1,2].map(i=>`<circle class="yr-check${i}" r="1.8" opacity="0"/>`).join('')+'</g>',
  '<g class="yr-fx" stroke-width="1.05">'+[0,1].map(i=>`<circle class="yr-wave${i}" cx="16" cy="4" r="2.8" opacity="0"/>`).join('')+'</g>'
];
const routeNames=['Световой след','Искры','Флажок','Контрольные точки','Пульс цели'];
for(let id=1;id<=5;id++){
  const fx=routeEffects[id-1];
  VAR['yroute'+id]={k:'years',n:routeNames[id-1],ms:560,
    f:()=>VAR.yroute.f().replace('</g>',fx+'</g>'),
    move:(q,t)=>{
      VAR.yroute.move(q,t);
      const done=t<=0||t>=560, line=q('.yr-base')[0];
      if(!line)return;
      const atPath=(f)=>line.getPointAtLength(line.getTotalLength()*Math.max(0,Math.min(1,f)));
      const put=(el,p,a)=>{if(!el)return;el.setAttribute('cx',f3(p.x));el.setAttribute('cy',f3(p.y));el.setAttribute('opacity',f3(done?0:Math.max(0,Math.min(1,a))));};
      if(id===1){
        const u=seg(t,55,460), env=seg(t,60,130)*(1-seg(t,430,560));
        for(let i=0;i<3;i++){const pos=u-.07*(i+1);put(q('.yr-tail'+i)[0],atPath(pos),pos>0?env*(.95-i*.22):0)}
      }else if(id===2){
        [-100,-44,14].forEach((angle,i)=>{
          const a=angle*Math.PI/180,u=seg(t,315+18*i,535+8*i),alpha=bump(t,315+18*i,550);
          const r=3+3.6*u,l=1.9*(1-u)+.45,el=q('.yr-spark'+i)[0];if(!el)return;
          el.setAttribute('d',`M${f3(16+r*Math.cos(a))} ${f3(4+r*Math.sin(a))}L${f3(16+(r+l)*Math.cos(a))} ${f3(4+(r+l)*Math.sin(a))}`);
          el.setAttribute('opacity',f3(done?0:Math.min(1,alpha*1.35)));
        });
      }else if(id===3){
        const e=q('.yr-flag')[0],show=seg(t,260,370)*(1-seg(t,465,560));
        if(e){e.setAttribute('opacity',f3(done?0:show));e.setAttribute('transform',done?'':T(16,4,{sx:.65+.35*show,sy:.18+.82*show,r:8*bump(t,260,390)}))}
      }else if(id===4){
        [.22,.50,.78].forEach((fraction,i)=>{
          const a=110+i*90,b=a+230,e=q('.yr-check'+i)[0],pulse=bump(t,a,b);
          put(e,atPath(fraction),pulse);if(e)e.setAttribute('r',f3(1.25+1.05*pulse));
        });
      }else{
        [310,380].forEach((a,i)=>{
          const el=q('.yr-wave'+i)[0],u=seg(t,a,560);
          if(el){el.setAttribute('r',f3(2.6+4*u));el.setAttribute('opacity',f3(done||t<a?0:Math.sin(Math.PI*u)*(.9-i*.2)));el.setAttribute('stroke-width',f3(1.15-.55*u))}
        });
      }
    }};
}
// Планы — без варианта: MOVES.plans (v214, не трогать)
const DEF_VARS = { countries: 'c3', years: 'y5', add: 'n6', profile: 's2', photo: 's2' };

/* применить data-st (вместо атрибута style — CSP) */
export function hydrate(root) { qa(root, '[data-st]').forEach(e => { e.style.cssText = e.dataset.st; e.removeAttribute('data-st'); }); return root; }
let UID = 0;
export function iconSVG(key, cls = '', vid = '') {
  const V = vid && VAR[vid], v = V && V.f ? V : ICONS[key], u = 'tb' + (++UID);
  return `<svg class="ico ${cls}" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" data-k="${key}" data-v="${V ? vid : ''}">` +
    `<g class="fd" ${O}>${v.f(u + 'f')}</g></svg>`;
}

/* ---------- 3. Часы и движок (общие для всех меню на странице) ---------- */
let SPD = 1, FROZEN = null;
const now = () => FROZEN !== null ? FROZEN : performance.now();
const RM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
let anims = [], tweens = [];
const bars = new Set();
function play(el, kf, dur, opt = {}) {
  if (!el || !el.animate) return null;
  const a = el.animate(kf, { duration: dur * SPD, delay: (opt.delay || 0) * SPD, easing: opt.easing || 'linear', fill: 'backwards' });
  const rec = { a, t0: now(), owner: opt.owner || el };
  anims.push(rec); a.onfinish = () => { anims = anims.filter(r => r !== rec); };
  if (FROZEN !== null) { a.pause(); a.currentTime = 0; }
  return a;
}
function tween(owner, dur, delay, fn) { const r = { owner, t0: now(), dur: dur * SPD, delay: delay * SPD, fn }; tweens.push(r); fn(0); kick(); return r; }
function stopOwner(owner) {
  anims = anims.filter(r => { if (owner.contains(r.owner)) { r.a.cancel(); return false; } return true; });
  tweens = tweens.filter(r => { if (owner.contains(r.owner)) { if (!r.silent) r.fn(1); return false; } return true; });
}
let raf = 0;
function kick() { if (!raf && FROZEN === null) raf = requestAnimationFrame(loop); }
function loop() { raf = 0; if (frame(now())) kick(); }
function frame(t) {
  const cur = tweens; tweens = [];
  const keep = cur.filter(r => { const u = (t - r.t0 - r.delay) / r.dur; if (u < 0) { r.fn(0); return true; } if (u >= 1) { r.fn(1); return false; } r.fn(u); return true; });
  tweens = keep.concat(tweens);
  let busy = tweens.length > 0;
  bars.forEach(b => { if (b.lensFrame(t)) busy = true; });
  return busy;
}
/* Выбор значка (шаг 4): линза перекрашивает значок, а сам значок играет свою многочастную анимацию (MOVES), стартуя, когда
   линза садится в плашку (задержку задаёт меню). Анимация идёт в обоих слоях (белом и акцентном) одним rAF-движком.
   Повторное касание выбранной вкладки — тоже играет. prefers-reduced-motion — только смена цвета. */
// Orbit A4, final stance and sole width. Both lens layers share this artwork.
const sole='<path d="M4.3 12.35C3.85 10.7 2.85 8.95 2.85 6.7C2.85 3.25 4.65 .55 7.3 .55C9.55 .55 11.25 2.6 11.25 5.3C11.25 7.7 9.55 8.7 9.55 10.85Q9.55 11.6 8.85 11.75L5.15 12.75Q4.5 12.9 4.3 12.35ZM5.45 14.45L9.15 13.45Q9.95 13.25 10.1 14.25C10.8 17.45 9.65 19.05 7.75 19.05C5.85 19.05 4.85 17.55 4.85 15.3Q4.85 14.6 5.45 14.45Z"/>';
function footsteps(){
 const foot=(right)=>{
  const edge=14+(right?1:-1)*11/.90349;
  return '<g transform="matrix(1.035 0 0 1 '+(-.035*edge)+' 0) translate('+(right?1.5:-1.5)+' 0) '+(right?'translate(27 1) scale(-1 1)':'translate(1 7)')+' rotate(-8 7 10)">'+sole+'</g>';
 };
 return '<svg class="a4" viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">'+foot(false)+foot(true)+'</svg>';
}
function stridePulse(el,feet,n,delay){
  const soles=Array.from(feet.querySelectorAll('path'));
  const count=n===3||n===5?3:2, gap=count===3?136:181;
  const lift=[[0,0],[38,-.14],[123,1],[215,-.15],[265,0]];
  const fx=document.createElementNS('http://www.w3.org/2000/svg','svg');
  fx.setAttribute('class','storyFX');fx.setAttribute('viewBox','0 0 28 28');
  fx.setAttribute('fill','currentColor');fx.setAttribute('aria-hidden','true');
  const spark='<path d="M0-4Q.46-.5 3.6 0Q.46.5 0 4Q-.46.5-3.6 0Q-.46-.5 0-4Z"/>';
  const print='<g><path transform="translate(-7 -10)" d="'+soles[0].getAttribute('d')+'"/></g>';
  const types=['<path d="M0-1.45 1.2 0 0 1.45 -1.2 0Z"/>'.repeat(3),
    '<path d="M0 0v4" '+STR(1.6)+'/>'.repeat(2),spark+spark,print,
    '<circle r="1.65"/><circle r="1.15"/><circle r=".87"/>'];
  fx.innerHTML=('<g>'+types[n-1]+'</g>').repeat(count);
  const groups=Array.from(fx.children,g=>Array.from(g.children));
  fx.style.visibility='hidden';el.append(fx);
  const duration=(count-1)*gap+446;
  tween(el,560,delay,u=>{
    if(u>=1){soles.forEach(p=>p.removeAttribute('transform'));fx.remove();return}
    if(u<=0)return;
    const t=u*duration;
    fx.style.visibility='visible';
    soles.forEach((p,i)=>{
      const v=prof(lift,t-i*gap)+(count===3&&i===0?prof(lift,t-2*gap):0);
      p.setAttribute('transform',T(7,14,{x:-.42*v,y:-3.45*v,r:8*v,sx:1+.04*v,sy:1+.03*v}));
    });
    groups.forEach((items,j)=>{
      const right=j%2,side=right?1:-1,heel=right?19:24;
      items.forEach((g,i)=>{
        const a=seg(t-j*gap-18*i,154,403),m=Math.sin(Math.PI*a);
        let x=(right?24.5:3.5),y=heel,r=0,s=m;
        if(n===1){x+=side*(1+a*(5+i));y+=a*(i*2-1)-m*(5-i);s*=1.14-.16*i;r=80*a}
        if(n===2){x+=side*(i?4:1.5);y-=i?6:2;y+=a*3;r=-side*(i?27:12);s*=i?.78:1.12}
        if(n===3){x+=side*(1.7+3.5*a);y-=i?8:1;y-=a*4;s*=i?.51:.91;r=50*a-20}
        if(n===4){x=(right?16:5)+side*3*a;y=heel-2+4*a;s*=.45;r=side*14}
        if(n===5){x+=side*(1.8+i*1.65+1.8*a);y-=a*(8+4*i);s*=.96}
        g.setAttribute('transform','translate('+f3(x)+' '+f3(y)+') rotate('+f3(r)+') scale('+f3(s)+')');
        g.setAttribute('opacity',f3(Math.min(1,m*2)*(n===4?.78:1)));
      });
    });
  });
}

export function iconPulse(el, delay = 0) {
  if (!el) return; stopOwner(el);
  const feet=el.querySelector('.a4');
  if(feet){if(!RM.matches)stridePulse(el,feet,1,delay);return;}
  const svg = el.querySelector('svg.ico'); if (!svg || RM.matches) return;
  const V = svg.dataset.v && VAR[svg.dataset.v];
  const mv = V ? V.move : MOVES[svg.dataset.k]; if (!mv) return;
  const cache = {}; const q = s => cache[s] || (cache[s] = qa(svg, s));
  const ms = V ? (V.ms || ANIM_MS) : (MS[svg.dataset.k] || ANIM_MS);
  tween(el, 560, delay, u => mv(q, u >= 1 ? ms + 1 : u * ms));
}

/* ---------- 4. Живое меню: капсула + общая линза ----------
   Линза — один прямоугольник (x, w, h) и «стеклянность» g: g = 0 — тёмная плашка выбранной, g = 1 — прозрачная увеличивающая
   капля (на 8 px выше капсулы). Слой акцента виден только внутри линзы (перекраска), белый базовый — только снаружи. */
const E = 16;
const PATH_OK = (() => { try { return CSS.supports('clip-path', 'path(evenodd, "M0 0H1V1Z")') || CSS.supports('-webkit-clip-path', 'path(evenodd, "M0 0H1V1Z")'); } catch (e) { return false; } })();
function rrPath(x, y, w, h) { const r = Math.min(h / 2, w / 2); return `M${r2(x + r)} ${r2(y)}H${r2(x + w - r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + w - r)} ${r2(y + h)}H${r2(x + r)}A${r2(r)} ${r2(r)} 0 0 1 ${r2(x + r)} ${r2(y)}Z`; }

/**
 * mountTabbar(el, { tabs: [[key, label], …], sel, photo, dot, onTap(key, i), action: { at, key, label, onTap } })
 * el — контейнер капсулы (ширина задаётся CSS; внутренние поля — CSS-переменная --tb-pad).
 * action (v198) — кнопка-действие между вкладками (место at, считая слева от 0): своя ячейка, но не вкладка — линза на неё не встаёт,
 * номера вкладок (select, sel, onTap, data-i) от неё не сдвигаются.
 */
export function mountTabbar(el, opts) {
  const tabs = opts.tabs, A = opts.action || null;
  const roundMode = ['orbit','titan','satellite','hybrid','cushion','soft-square','tray33','tray22','tray16','contour','cushioned','pebble','air','micro','silk','silk-motion','titan-dark','titan-natural','titan-relief','titan-soft','titan-signature'].includes(opts.roundNav) ? opts.roundNav : '';
  const titanium = ['titan-dark','titan-natural','titan-relief','titan-soft','titan-signature'].includes(roundMode);
  const silkMotion = roundMode==='silk-motion' || titanium;
  const compactFamily = ['air','micro','silk'].includes(roundMode) || silkMotion;
  const hybridFamily = ['hybrid','cushion','soft-square','tray33','tray22','tray16','contour','cushioned','pebble'].includes(roundMode);
  const N = tabs.length + (A ? 1 : 0), S = i => (A && i >= A.at ? i + 1 : i);   // S — ячейка вкладки i
  el.style.setProperty('--tb-n', N);
  const st = { sel: opts.sel || 0, photo: opts.photo || '', vars: Object.assign({}, DEF_VARS, opts.vars || {}) };
  el.classList.add('tbx');
  el.innerHTML = `<div class="cap"></div><div class="lens"><i class="dk"></i><i class="gl"></i></div><div class="tbr base"></div><div class="tbr acc"></div><div class="hits"></div>`;
  const cap = el.querySelector('.cap'), lensEl = el.querySelector('.lens'), dk = lensEl.querySelector('.dk'), gl = lensEl.querySelector('.gl');
  const rowB = el.querySelector('.tbr.base'), rowA = el.querySelector('.tbr.acc'), hits = el.querySelector('.hits');
  // Tactile navigation: existing icon art and timing. Q1.1 is the production mode.
  let pucks = null, silkSlider = null;
  if (roundMode) {
    el.classList.add('round-nav','round-'+roundMode);
    if(hybridFamily)el.classList.add('hybrid-family');
    if(compactFamily)el.classList.add('compact-family');
    if(titanium)el.classList.add('round-silk-motion');
    pucks=document.createElement('div');pucks.className='pucks';pucks.setAttribute('aria-hidden','true');
    pucks.innerHTML=Array.from({length:N},()=>'<div class="puck-slot"><div class="puck"><i class="well"></i><i class="disc"></i><i class="rim"></i><i class="flare"></i><i class="sheen"></i></div></div>').join('');
    if(silkMotion){
      silkSlider=document.createElement('div');silkSlider.className='silk-slider';
      silkSlider.innerHTML='<i class="silk-face"></i>';pucks.append(silkSlider);
    }
    el.insertBefore(pucks,lensEl);
    rowB.setAttribute('aria-hidden','true');rowA.setAttribute('aria-hidden','true');
  }

  let G = { W: 0, pad: 10, slot: 0, pw: 0 };
  const PH = 53;   // высота плашки (Telegram 52,7), отступ от капсулы 4,5 сверху и снизу
  const geom = () => { const W = el.clientWidth, pad = parseFloat(getComputedStyle(el).getPropertyValue('--tb-pad')) || 10; G = { W, pad, slot: (W - 2 * pad) / N, pw: (W - 2 * pad) / N + 2 * (pad - 4) }; };
  const cellCx = c => 4 + c * G.slot + G.pw / 2, plateCx = i => cellCx(S(i)), actCx = () => cellCx(A.at);
  const isPhoto = i => tabs[i][0] === 'profile' && !!st.photo;

  function icHTML(i, layer) {
    const k = tabs[i][0], sel = i === st.sel;   // невыбранное фото — без кольца (как у Telegram); кольцо только в слое акцента
    if (isPhoto(i)) return `<span class="ph" data-st="transform:scale(${sel ? .8 : 1})"><img src="${st.photo}" alt=""></span>` +
      (st.vars.photo && VAR[st.vars.photo] && VAR[st.vars.photo].pf ? `<svg class="phx" viewBox="0 0 28 28">${VAR[st.vars.photo].pf()}</svg>` : '') +
      (layer === 'A' ? `<svg class="ring" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.5" pathLength="1" fill="none" stroke="currentColor" stroke-width="2" data-st="stroke-dasharray:1;stroke-dashoffset:${sel ? 0 : 1};transform:rotate(-90deg);transform-origin:14px 14px"/></svg>` : '');
    if(k==='years' && el.id==='tiles'){const v=st.vars.years;return iconSVG(k,'',/^yroute[1-5]$/.test(v)?v:'yroute2');}
    return iconSVG(k, '', st.vars[k]);
  }
  function itemHTML(i, layer) { return `<div class="ti" data-i="${i}" data-k="${tabs[i][0]}"><span class="ic">${icHTML(i, layer)}<i class="dot"></i></span><span class="lb">${tabs[i][1]}</span></div>`; }
  const actHTML = () => `<div class="ti ti-act" data-a="${A.key}"><span class="ic">${iconSVG(A.key, '', st.vars[A.key])}</span><span class="lb">${A.label}</span></div>`;
  const rowHTML = layer => tabs.map((_, i) => itemHTML(i, layer)).map((x, i) => A && i === A.at ? actHTML() + x : x).join('') + (A && A.at >= tabs.length ? actHTML() : '');
  rowB.innerHTML = rowHTML('B'); rowA.innerHTML = rowHTML('A');
  hydrate(rowB); hydrate(rowA);
  const kid = (row, i) => row.children[S(i)];
  tabs.forEach(([k, t], i) => {
    const b = document.createElement('button'); b.className = 'tile'; b.dataset.k = k; b.dataset.i = i; b.setAttribute('aria-label',t); b.type = 'button';
    b.addEventListener('click', () => opts.onTap ? opts.onTap(k, i) : api.select(i));
    hits.append(b);
  });
  // действие: своя кнопка .tb-act (не .tile — вкладки и их порядок не меняются); значок играет в обоих слоях (белом и акцентном)
  const actIcs = () => A ? (silkMotion?[rowB]:[rowB,rowA]).map(r => r.children[A.at].querySelector('.ic')) : [];
  let actBtn = null, actIsOpen = false;
  if (A) {
    actBtn = document.createElement('button'); actBtn.className = 'tb-act'; actBtn.type = 'button'; actBtn.dataset.k = A.key; actBtn.setAttribute('aria-label',A.label);
    actBtn.addEventListener('click', () => { if (A.onTap) A.onTap(); else api.actOpen(!actIsOpen); });
    hits.insertBefore(actBtn, hits.children[A.at] || null);
  }
  const icsOf = i => (silkMotion?[kid(rowB,i)]:[kid(rowB,i),kid(rowA,i)]).map(n => n && n.querySelector('.ic')).filter(Boolean);


  function roundState(feedback=false,delay=0){
    if(!roundMode)return;
    const active=actIsOpen&&A?A.at:S(st.sel);
    if(!A?.onTap)el.classList.toggle('ac-open',!!actIsOpen);
    Array.from(pucks.querySelectorAll(':scope > .puck-slot')).forEach((slot,j)=>{
      const on=j===active;slot.classList.toggle('is-selected',on);
      rowB.children[j]?.classList.toggle('is-selected',on);
      const b=hits.children[j];if(b?.classList.contains('tb-act'))b.setAttribute('aria-pressed',String(on));
      else if(b){if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
    });
    if(silkMotion){
      // A single, compositor-friendly translated layer; no animated width/blur.
      if(G.W){
        silkSlider.style.setProperty('--silk-x',(G.pad+G.slot*(active+.5))+'px');
        silkSlider.dataset.slot=String(active);
        silkSlider.classList.add('ready');
      }
      if(feedback&&!RM.matches){
        const face=silkSlider.firstElementChild;
        stopOwner(face);
        if(roundMode==='titan-signature'){
          play(face,[{transform:'translateY(.8px) scale(.95)'},{transform:'translateY(-.1px) scale(1.012)',offset:.60},{transform:'none'}],205,{delay:Math.max(0,delay-30),easing:'cubic-bezier(.2,.78,.26,1)'});
        }else{
          play(face,[{transform:'scale(.965)'},{transform:'scale(1.025)',offset:.52},{transform:'none'}],190,{delay:Math.max(0,delay-30),easing:'cubic-bezier(.2,.8,.25,1)'});
        }
      }
      return;
    }
    if(!feedback||RM.matches)return;
    const slot=pucks.children[active],flare=slot.querySelector('.flare'),sheen=slot.querySelector('.sheen'),disc=slot.querySelector('.disc');
    [flare,sheen,disc].forEach(stopOwner);
    // Quiet capsule: brief, local release and tint; no large pulse or sweep.
    if(compactFamily){
      play(disc,[{transform:'translateY(1px) scale(.93)'},{transform:'scale(1.025)',offset:.52},{transform:'none'}],220,{easing:'cubic-bezier(.18,.75,.22,1)'});
      play(flare,[{transform:'scale(.95)',opacity:0},{transform:'scale(1.04)',opacity:.43,offset:.24},{transform:'scale(1.15)',opacity:0}],300,{easing:'cubic-bezier(.14,.66,.2,1)'});
      return;
    }
    // Hybrid: immediate physical release, then a short reflected light sweep.
    if(hybridFamily){
      play(disc,[{transform:'translateY(1.5px) scale(.91)'},{transform:'scale(1.045)',offset:.43},{transform:'scale(.989)',offset:.71},{transform:'none'}],280,{easing:'cubic-bezier(.18,.75,.22,1)'});
      play(flare,[{transform:'scale(.90)',opacity:0},{transform:'scale(1.04)',opacity:.80,offset:.24},{transform:'scale(1.34)',opacity:0}],440,{easing:'cubic-bezier(.14,.66,.2,1)'});
      const shine=!['cushion','soft-square','contour','cushioned','pebble'].includes(roundMode)?[{transform:'rotate(-60deg)',opacity:0},{transform:'rotate(5deg)',opacity:.85,offset:.22},{transform:'rotate(132deg)',opacity:0}]:[{opacity:0},{opacity:.85,offset:.22},{opacity:0}];
      play(sheen,shine,390,{easing:'cubic-bezier(.2,.7,.25,1)'});
      return;
    }
    play(flare,[{transform:'scale(.84)',opacity:0},{transform:'scale(1.06)',opacity:.82,offset:.29},{transform:'scale(1.36)',opacity:0}],440,{delay,easing:'cubic-bezier(.15,.7,.25,1)'});
    play(sheen,[{transform:'rotate(-85deg)',opacity:0},{transform:'rotate(-15deg)',opacity:.9,offset:.25},{transform:'rotate(100deg)',opacity:0}],400,{delay,easing:'cubic-bezier(.18,.7,.3,1)'});
    play(disc,[{transform:'scale(.91) translateY(1px)'},{transform:'scale(1.035)',offset:.52},{transform:'none'}],260,{delay:Math.max(0,delay-30),easing:'cubic-bezier(.2,.8,.2,1)'});
  }
  if(roundMode){
    const unpress=()=>{silkSlider?.classList.remove('is-pressed');Array.from(pucks.querySelectorAll(':scope > .puck-slot')).forEach((s,j)=>{s.classList.remove('is-pressed');rowB.children[j]?.classList.remove('is-pressed')});};
    hits.addEventListener('pointerdown',e=>{const b=e.target.closest('button');if(!b)return;unpress();const j=Array.from(hits.children).indexOf(b);pucks.children[j]?.classList.add('is-pressed');rowB.children[j]?.classList.add('is-pressed');if(silkSlider?.dataset.slot===String(j))silkSlider.classList.add('is-pressed')});
    ['pointerup','pointercancel','pointerleave','lostpointercapture'].forEach(ev=>hits.addEventListener(ev,unpress));
    addEventListener('blur',unpress);
  }

  function applyLens(cx, w, h, g, m) {
    if(roundMode)return;
    const H = 62, y = (H - h) / 2, x = cx - w / 2, gg = Math.max(0, Math.min(1, g));
    lensEl.style.width = r2(w) + 'px'; lensEl.style.height = r2(h) + 'px'; lensEl.style.borderRadius = r2(Math.min(h, w) / 2) + 'px';
    lensEl.style.transform = `translate(${r2(x)}px, ${r2(y)}px)`;
    gl.style.opacity = Math.min(1, gg * 1.5).toFixed(3); dk.style.opacity = (1 - Math.min(1, gg * 1.25)).toFixed(3);
    cap.style.transform = gg > 0.001 ? `scale(${(1 + 0.016 * gg).toFixed(4)}, ${(1 + 0.03 * gg).toFixed(4)})` : '';
    const lx = cx + E, ly = H / 2 + E, X0 = x + E, Y0 = y + E, Wl = G.W + 2 * E, Hl = H + 2 * E;
    const tx = lx * (1 - m), ty = ly * (1 - m);
    rowA.style.transform = m !== 1 ? `matrix(${m.toFixed(4)},0,0,${m.toFixed(4)},${r2(tx)},${r2(ty)})` : '';
    const ix0 = (X0 - tx) / m, iy0 = (Y0 - ty) / m, iw = w / m, ih = h / m, rr = Math.min(ih, iw) / 2;
    const cpA = `inset(${r2(iy0)}px ${r2(Wl - ix0 - iw)}px ${r2(Hl - iy0 - ih)}px ${r2(ix0)}px round ${r2(rr)}px)`;
    rowA.style.clipPath = cpA; rowA.style.webkitClipPath = cpA;
    if (PATH_OK) { const p = `path(evenodd, "M-40 -40H${Wl + 40}V${Hl + 40}H-40Z${rrPath(X0, Y0, w, h)}")`; rowB.style.clipPath = p; rowB.style.webkitClipPath = p; }
    else { const mk = `linear-gradient(90deg, #000 ${r2(X0)}px, transparent ${r2(X0)}px, transparent ${r2(X0 + w)}px, #000 ${r2(X0 + w)}px)`; rowB.style.webkitMaskImage = mk; rowB.style.maskImage = mk; }
  }
  const L = { cx: 0, active: null, press: null };
  const rest = () => { geom(); if(roundMode){el.style.setProperty('--puck-d',(compactFamily?Math.max(34,Math.min(roundMode==='micro'?40:42,G.slot-8)):Math.max(42,Math.min(52,G.slot-6)))+'px');if(compactFamily)el.style.setProperty('--puck-w',Math.max(34,Math.min((roundMode==='silk'||silkMotion)?(opts.silkWidth||56):42,G.slot-6))+'px');roundState();} if (!L.active && G.W) { L.cx = actIsOpen ? actCx() : plateCx(st.sel); applyLens(L.cx, G.pw, PH, 0, 1); } };
  // перелёт линзы в точку toCx — одно движение для вкладок и для «+» (v209); дальность — в ячейках от того места, где линза сейчас
  function launch(toCx, same) {
    // Silk Motion already moves the selection with one CSS transform.
    // Avoid running the old hidden lens physics on requestAnimationFrame.
    if(silkMotion){L.cx=toCx;L.active=null;L.press=null;return {tland:same?45:130,tarr:80}}

    const n = Math.max(1, Math.round(Math.abs(toCx - L.cx) / (G.slot || 1)));
    SPR.lens.k = 640 - 120 * Math.max(0, Math.min(3, n) - 1); SPR.lens.c = 2 * 0.8 * Math.sqrt(SPR.lens.k);
    const tab = table('lens', 'step');
    const tland = same ? 100 : tab.findIndex(x => x > 0.9) + 30, tarr = same ? 40 : tab.findIndex(x => x > 0.62);
    const g0 = L.press ? Math.min(0.5, 0.5 * (1 - Math.exp(-((now() - L.press.t0) / SPD) / 45))) : 0;
    L.press = null;
    L.active = { from: L.cx, to: toCx, t0: now(), tab, tland, g0 };
    kick(); return { tland, tarr };
  }
  // «+» закрывается вместе с выбором вкладки: остановка движения значка (картинка — в исходный вид)
  function actReset() { if (!actIsOpen) return false; actIsOpen = false; actIcs().forEach(s => stopOwner(s)); return true; }
  const self = {
    lensFrame(t) {
      if (!G.W) return false;
      const a = L.active, p = L.press;
      let pg = 0, pbusy = false;
      if (p) { const u = (t - p.t0) / SPD; pg = p.up ? Math.min(0.5, 0.5 * (1 - Math.exp(-u / 45))) : Math.max(0, p.g0 * Math.exp(-u / 60)); if (!p.up && pg < 0.003) L.press = null; else pbusy = true; }
      if (!a) { if (p || pbusy) applyLens(L.cx, G.pw * (1 + 0.1 * pg), PH + 16 * pg, pg, 1 + 0.14 * pg); return pbusy; }
      const u = (t - a.t0) / SPD;
      const s = at(a.tab, u), sv = (at(a.tab, u + 1) - at(a.tab, u - 1)) / 2;
      L.cx = a.from + (a.to - a.from) * s;
      const rise = a.g0 + (1 - a.g0) * (1 - Math.pow(1 - Math.min(1, u / 50), 3));
      const landT = table('land', 'step');
      const fall = u > a.tland ? at(landT, u - a.tland) : 0;
      const g = rise * (1 - fall);
      const vpx = Math.abs(sv * (a.to - a.from));
      const stretch = Math.min(G.slot * 0.32, vpx * 10);
      applyLens(L.cx, G.pw * (1 + 0.1 * g) + stretch, PH + 16 * g - stretch * 0.18, g, 1 + 0.14 * Math.max(0, g));
      if (u > a.tland + landT.length) { L.active = null; L.cx = a.to; applyLens(L.cx, G.pw, PH, 0, 1); return pbusy; }
      return true;
    }
  };
  bars.add(self);

  // again: true — повторное касание (фото уже 0,8, только «воронка»); 'calm' — v209, плашка вернулась с «+»: 1 → 0,8 пружиной, без движения
  // v214: фото «закручивается по воронке», как значок профиля без фото (оборот, уменьшение до 0,7 своего размера и обратно), без
  // покачиваний; старт — когда линза садится (как у всех значков), а не на подлёте
  function photoSel(i, on, delay = 0, again = false) {
    if (!isPhoto(i)) return;
    [kid(rowB, i), kid(rowA, i)].forEach(n => {
      if (!n) return; const ph = n.querySelector('.ph'), ring = n.querySelector('.ring circle'); stopOwner(n);
      if (ph) {
        ph.style.transform = `scale(${on ? .8 : 1})`;
        if (RM.matches) {}
        else if (on && again !== 'calm' && st.vars.photo && VAR[st.vars.photo] && VAR[st.vars.photo].photo) {   // v216: вариант фото (m215)
          const P = VAR[st.vars.photo], els = { ph, ring, ov: n.querySelector('.phx'), n }, ms = P.ms || FUN_MS;
          const B = t => again === true ? .8 : 1 - .2 * prof([[0, 0], [240, 1.04], [350, .99], [440, 1]], t);
          tween(n, 560, delay, u => P.photo(els, u >= 1 ? ms + 1 : u * ms, B(u >= 1 ? ms + 1 : u * ms)));
        }
        else if (on) {   // фото сжимается 1 → 0,8 (у «calm» — пружиной, как раньше; в «воронке» — плавно, без перелёта) и делает оборот
          const ft = table('fill', 'step'), calm = again === 'calm';
          tween(n, 560, delay, u => { const t = u >= 1 ? FUN_MS + 1 : u * FUN_MS;
            if (u >= 1) { ph.style.transform = 'scale(.8)'; return; }
            if (calm) { ph.style.transform = `scale(${f3(1 - .2 * at(ft, t))})`; return; }
            const f = funnel(t), v = Math.min(1, t / FUN_MS), base = again === true ? .8 : 1 - .2 * v * v * (3 - 2 * v);
            ph.style.transform = `rotate(${f3(f.r)}deg) scale(${f3(base * f.s)})`; });
        } else { const e = springEase('fill'); play(ph, [{ transform: 'scale(.8)' }, { transform: 'scale(1)' }], e.dur, { delay, easing: e.easing }); }
      }
      if (ring) { ring.style.strokeDashoffset = on ? 0 : 1; if (!RM.matches) play(ring, [{ strokeDashoffset: on ? 1 : 0 }, { strokeDashoffset: on ? 0 : 1 }], on ? 260 : 120, { delay: on ? delay + 40 : 0, easing: 'cubic-bezier(.4,0,.2,1)' }); }
    });
  }

  const api = {
    el, get sel() { return st.sel; },
    /** выбрать вкладку i; opt.instant — без движения (первый показ, восстановление) */
    select(i, opt = {}) {
      const prev = st.sel; geom();
      const wasAct = actReset();   // v209: линза была на «+» — летит оттуда прямо на вкладку i
      if (i !== prev) st.sel = i;
      roundState();
      if (opt.instant) {
        L.active = null; L.press = null;
        icsOf(prev).concat(icsOf(i)).forEach(s => stopOwner(s));
        [prev, i].forEach(j => { if (!isPhoto(j)) return; [kid(rowB, j), kid(rowA, j)].forEach(n => { const ph = n.querySelector('.ph'), rg = n.querySelector('.ring circle'); if (ph) ph.style.transform = `scale(${j === i ? .8 : 1})`; if (rg) rg.style.strokeDashoffset = j === i ? 0 : 1; }); });
        rest(); return;
      }
      // «повторное касание» — только если линза уже стоит на этой вкладке (а не летит с «+» или с другой вкладки)
      const same = i === prev && !wasAct && !L.active && Math.abs(L.cx - plateCx(i)) < 1;
      if (RM.matches) {
        L.active = null; L.press = null; L.cx = plateCx(i); applyLens(L.cx, G.pw, PH, 0, 1);
        if (i !== prev) photoSel(prev, false);
        photoSel(i, true); return;
      }
      const { tland, tarr } = launch(plateCx(i), same);
      roundState(true, tland-30);
      if (i !== prev) { icsOf(prev).forEach(s => stopOwner(s)); photoSel(prev, false); }
      photoSel(i, true, tland - 30, same);   // v214: фото стартует вместе со значками (было — на подлёте линзы, tarr)
      icsOf(i).forEach(s => iconPulse(s, tland - 30));   // своя анимация значка — когда линза садится в плашку (как у Telegram)
    },
    /** фото профиля: url или '' — меняется только содержимое значка «Настроек» (без перестройки меню) */
    setPhoto(url) {
      url = url || ''; if (url === st.photo) return; st.photo = url;
      const i = tabs.findIndex(t => t[0] === 'profile'); if (i < 0) return;
      [[rowB, 'B'], [rowA, 'A']].forEach(([row, k]) => { const ic = kid(row, i).querySelector('.ic'); stopOwner(ic); const dot = ic.querySelector('.dot'); ic.innerHTML = icHTML(i, k); ic.append(dot); hydrate(ic); });
    },
    setDot(on) { el.classList.toggle('has-dot', !!on); },
    layout: rest,
    /** кнопка-действие (для фокуса после «Отмены» и т. п.) */
    get action() { return actBtn; },
    /** v209: «+» открыт — линза переезжает на «+» и значок играет «Поворот» (MOVES.add); закрыт — линза возвращается на текущую вкладку.
        opt.instant — сразу, без движения. Повторный вызов с тем же состоянием ничего не делает. */
    actOpen(on, opt = {}) {
      if (!actBtn) return; on = !!on; if (on === actIsOpen && !opt.instant) return;
      geom(); actIsOpen = on;
      roundState();
      const to = on ? actCx() : plateCx(st.sel);
      if (!on) actIcs().forEach(s => stopOwner(s));
      if (opt.instant || RM.matches || !G.W) {
        L.active = null; L.press = null; L.cx = to; if (G.W) applyLens(L.cx, G.pw, PH, 0, 1);
        if (on) { icsOf(st.sel).forEach(s => stopOwner(s)); photoSel(st.sel, false); } else photoSel(st.sel, true);
        return;
      }
      const { tland, tarr } = launch(to, false);
      if(on)roundState(true,tland-30);
      if (on) { icsOf(st.sel).forEach(s => stopOwner(s)); photoSel(st.sel, false); actIcs().forEach(s => iconPulse(s, tland - 30)); }
      else photoSel(st.sel, true, tarr, 'calm');   // фото снова сжимается в кольцо, без «покачивания» (вкладка не выбиралась заново)
    },
    get isActOpen() { return actIsOpen; },
  };
  // палец на вкладке или на «+» — линза на месте набухает в каплю (дальше select/actOpen уносят её, сохраняя «стеклянность»)
  hits.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || RM.matches || roundMode) return;
    L.press = { t0: now(), up: true, g0: 0 }; kick(); });
  ['pointercancel', 'pointerleave'].forEach(ev => hits.addEventListener(ev, () => { if (L.press && L.press.up && !L.active) { const g = Math.min(0.5, 0.5 * (1 - Math.exp(-((now() - L.press.t0) / SPD) / 45))); L.press = { t0: now(), up: false, g0: g }; kick(); } }));
  addEventListener('resize', rest);
  if (typeof ResizeObserver === 'function') new ResizeObserver(rest).observe(el);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rest);
  rest();
  return api;
}

/* ---------- 5. Скорость и раскадровка ---------- */
export function setSpeed(k) { SPD = k > 0 ? k : 1; }
export const cap = {
  freeze() { FROZEN = performance.now(); this.base = FROZEN; },
  unfreeze() { FROZEN = null; anims.forEach(r => r.a.play()); kick(); },
  seek(dt) { FROZEN = this.base + dt; anims.forEach(r => { r.a.pause(); r.a.currentTime = Math.max(0, FROZEN - r.t0); }); frame(FROZEN); },
  start(fn) { FROZEN = performance.now(); this.base = FROZEN; fn(); this.seek(0); },
};
