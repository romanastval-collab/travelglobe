// World — нижнее меню «как в Telegram»: капсула-стекло нейтрального серого, общая линза Liquid Glass, свои значки (итог 7 дек., v2 по замеру).
// Значки: Страны — «Сетка» (countries-6-fill), Путь — «Столбики и тренд» (path-10-fill), Планы — «Стреловидный» (plans-6-fill),
// Настройки — «Профиль в круге» (settings-5-fill), с фото — фото ⌀ 25 → 20 с кольцом акцента 2 px.
// Все значки ВСЕГДА залиты (как у Telegram): невыбранные — белые, выбранный — светлый Фиолет. Смены контур → заливка нет.
// Выбор = перекраска линзой + своя многочастная анимация значка (MOVES, шаг 4: Страны — шар проворачивается, Путь — столбики
// прыгают и тренд выстреливает, Планы — взлёт с линиями скорости, Настройки — голова подпрыгивает / фото сжимается и качается).
// Тайминг сверен с tgvid/f_*.png (30 к/с): старт при посадке линзы (≈ 120–150 мс), сжатие ≈ +100 мс, перелёт ≈ +240 мс, покой ≈ +450 мс.
// Меню строится ОДИН раз; при переключении меняются только состояния (линза, деталь), DOM не перерисовывается.
// Под CSP без 'unsafe-inline': в разметке нет атрибутов style — стили ставятся через CSSOM (data-st → el.style.cssText).
// v198: пятый пункт посередине — «+» (Добавить). Это не вкладка, а действие: линза на него не переезжает; при нажатии значок
// вдавливается и отскакивает пружиной; открывает стеклянную карточку «Добавить» (js/app.js, openAddCard): плюс поворачивается в крестик,
// квадрат на миг заливается акцентом и от него расходится кольцо; закрытие — крестик обратно в плюс.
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
  // d200: «+» — вариант из navicons.js (ADDV): силуэт с вырезанным плюсом в маске (.ax — вырез, поворачивается в крестик), .ab — тело
  // (вырез в маске двигается вместе с ним: маска в системе координат тела), .ak — тонкий след акцентом (кольцо, «круг на земле», оттиск)
  add: { n: ADD.n, file: 'add-' + ADD_KEY,
    f: u => ADD.body
      ? `<defs>${mask(u, `<g class="ax"><path d="${ADD.plus}" ${K(ADD.cut)}/></g>`)}</defs>` +
        (ADD_KEY === 'pin' ? `<ellipse class="ak" opacity="0" cx="14" cy="25.4" rx="3" ry="1" fill="none" stroke="currentColor" stroke-width="1.3" data-st="color:var(--tb-sel)"/>`
          : `<path class="ak" opacity="0" d="${ADD.body}" fill="none" stroke="currentColor" stroke-width="1.3" data-st="color:var(--tb-sel)"/>`) +
        `<g class="ab"><path d="${ADD.body}" ${F} mask="url(#${u})"/></g>`
      : `<g class="ab"><g class="ax"><path d="${ADD.plus}" fill="none" stroke="currentColor" stroke-width="${ADD.w}" stroke-linecap="round"/></g></g>` },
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
};
function prof(K, t) {
  if (t <= 0) return 0;
  for (let i = 0; i < K.length - 1; i++) if (t < K[i + 1][0]) { const u = (t - K[i][0]) / (K[i + 1][0] - K[i][0]), s = u * u * (3 - 2 * u); return K[i][1] + (K[i + 1][1] - K[i][1]) * s; }
  return K[K.length - 1][1];
}
export const ANIM_MS = 500;
const f3 = n => (Math.abs(n) < 1e-4 ? 0 : Math.round(n * 1000) / 1000);
// преобразование вокруг точки (ox, oy): сдвиг, поворот, масштаб
const T = (ox, oy, { x = 0, y = 0, r = 0, sx = 1, sy = 1 } = {}) =>
  (x || y ? `translate(${f3(x)} ${f3(y)}) ` : '') + `translate(${ox} ${oy})` + (r ? ` rotate(${f3(r)})` : '') + (sx !== 1 || sy !== 1 ? ` scale(${f3(sx)} ${f3(sy)})` : '') + ` translate(${-ox} ${-oy})`;
const setT = (els, v) => els.forEach(e => e.setAttribute('transform', v));
const MOVES = {
  // шар «проворачивается»: меридиан уезжает вправо и сужается к краю, с левого края входит следующий; диск сплющивается и отскакивает
  countries(q, t) {
    const s = prof(PR.SQ, t), o = prof(PR.OB, t - 20);
    setT(q('.ab'), T(14, 25, { sx: 1 - .09 * s, sy: 1 + .14 * s }));
    setT(q('.m0'), T(14, 14, { x: 4.5 * o, sx: 1 - .32 * o }));
    setT(q('.m1'), T(-2, 14, { x: 4.5 * o, sx: 1 + .3 * o }));
  },
  // столбики подпрыгивают по очереди (приседание → вытягивание), тренд выстреливает вверх-вправо и возвращается
  years(q, t) {
    [0, 1, 2].forEach(i => { const s = prof(PR.SQ, t - 55 * i); setT(q('.b' + i), T(BARS[i][0] + 2.5, 24, { sy: 1 + .32 * s, sx: 1 - .07 * s })); });
    const o = prof(PR.OB, t - 70); setT(q('.ar'), T(14, 14, { x: 3 * o, y: -3 * o, r: -6 * o }));
  },
  // «взлёт»: замах, нос вверх, рывок вперёд; позади на миг две линии скорости; возврат с перелётом
  plans(q, t) {
    const d = prof(PR.DASH, t), r = prof(PR.OB, t - 10), l = prof(PR.LN, t), k = .7071;
    setT(q('.ap'), T(14, 14, { x: 3.4 * d * k, y: -3.4 * d * k, r: -13 * r, sx: 1 + .05 * d, sy: 1 + .05 * d }));
    [['.s0', 5, 0], ['.s1', 23, 35]].forEach(([c, x, dl]) => {   // линия вырастает из-за крыла, затем отстаёт и гаснет
      const v = prof(PR.LN, t - dl), late = t - dl > 170 ? 1 : 0;
      q(c).forEach(e => e.setAttribute('opacity', f3(v)));
      setT(q(c), T(x, 21.5, { y: 2.5 * (1 - v) * late, sy: .35 + .65 * v }));
    });
  },
  // профиль: голова подпрыгивает и «кивает», плечи приседают, диск сжимается и отскакивает
  profile(q, t) {
    const s = prof(PR.SQ, t), h = prof(PR.HOP, t - 40), n = prof(PR.OB, t - 90);
    setT(q('.ab'), T(14, 25, { sx: 1 - .08 * s, sy: 1 + .12 * s }));
    setT(q('.ah'), T(14, 14.5, { y: -2.6 * h, r: 9 * n }));
    setT(q('.aw'), T(14, 21.5, { sy: 1 - .14 * h }));
  },
};

/* применить data-st (вместо атрибута style — CSP) */
export function hydrate(root) { qa(root, '[data-st]').forEach(e => { e.style.cssText = e.dataset.st; e.removeAttribute('data-st'); }); return root; }
let UID = 0;
export function iconSVG(key, cls = '') {
  const v = ICONS[key], u = 'tb' + (++UID);
  return `<svg class="ico ${cls}" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" data-k="${key}" aria-hidden="true">` +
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
export function iconPulse(el, delay = 0) {
  if (!el) return; stopOwner(el);
  const svg = el.querySelector('svg.ico'); if (!svg || RM.matches) return;
  const mv = MOVES[svg.dataset.k]; if (!mv) return;
  const cache = {}; const q = s => cache[s] || (cache[s] = qa(svg, s));
  tween(el, ANIM_MS, delay, u => mv(q, u >= 1 ? ANIM_MS + 1 : u * ANIM_MS));
}

/* «+» — нажатие и открытие (d200: у каждого варианта значка своё движение, ADDMV).
   Палец опустился — значок вдавливается (88 %) за 70 мс; отпустил — пружинный отскок. Открытие: вырез-плюс раскручивается в крестик
   с перелётом (45°, перелёт 16–18 %), тело играет своё (круг — сжатие и тонкое кольцо; сквиркл — оборот на 90°; пин — подскок и посадка с кругом на земле;
   марка — «штамп»: подъём с наклоном и удар; жирный плюс — поворот с «вдохом»). Закрытие — обратно в плюс, тише и без следа.
   Профили — опорные точки [мс, значение] со smoothstep (как MOVES). reduce-motion — без движения: крестик/плюс сразу. */
const ADD_MS = 560;
function addParts(el) { const c = {}; return s => c[s] || (c[s] = qa(el, s)); }
const [AOX, AOY] = ADD.o;
function addScale(q, v) { setT(q('.ab'), v ? T(AOX, AOY, { sx: 1 - .12 * v, sy: 1 - .12 * v }) : ''); }
const addRot = (q, r) => setT(q('.ax'), Math.abs(r) < 1e-3 ? '' : T(AOX, AOY, { r }));
const ak = (q, op, tr) => { q('.ak').forEach(e => e.setAttribute('opacity', f3(op))); setT(q('.ak'), tr || ''); };
// a — сколько мс досжимать (палец не успел вдавить), r0 → r1 — поворот выреза; open — открытие (со следом) или закрытие
const ADDMV = {
  circle(q, t, { a, p0, r0, r1, open }) {
    const sc = prof([[0, -p0], [a, -1], [a + 150, .3], [a + 260, -.07], [a + 350, 0]], t);
    setT(q('.ab'), T(14, 14, { sx: 1 + .12 * sc, sy: 1 + .12 * sc }));
    addRot(q, r0 + (r1 - r0) * prof([[0, 0], [a, 0], [a + 200, 1.16], [a + 310, .95], [a + 400, 1]], t));
    const w = open ? Math.max(0, Math.min(1, (t - a) / 420)) : 0, we = 1 - Math.pow(1 - w, 3);
    ak(q, w > 0 && w < 1 ? .4 * (1 - w) * Math.min(1, w * 6) : 0, w > 0 ? T(14, 14, { sx: 1 + .32 * we, sy: 1 + .32 * we }) : '');
  },
  squircle(q, t, { a, p0, r0, r1, open }) {
    const sc = prof([[0, -p0], [a, -1], [a + 150, .25], [a + 260, -.06], [a + 350, 0]], t);
    const turn = prof([[0, 0], [a, 0], [a + 230, 1.08], [a + 340, .98], [a + 430, 1]], t);   // тело делает четверть оборота
    const body = (open ? 90 : -90) * turn;
    setT(q('.ab'), T(14, 14, { r: body, sx: 1 + .12 * sc, sy: 1 + .12 * sc }));   // вырез в маске тела — крутится вместе с ним
    addRot(q, r0 + (r1 - r0) * turn);
  },
  pin(q, t, { a, p0, r0, r1, open }) {
    const k = open ? 1 : .45;
    const lift = prof([[0, 0], [a, 0], [a + 120, 1], [a + 220, 0]], t);                            // вверх и вниз
    const land = prof([[0, -p0 * .5], [a, -.5], [a + 120, .35], [a + 220, -1], [a + 320, .3], [a + 420, -.08], [a + 480, 0]], t);   // < 0 — приплюснут
    setT(q('.ab'), T(14, 25, { y: -3.4 * k * lift, sx: 1 - .1 * land * k, sy: 1 + .14 * land * k }));
    addRot(q, r0 + (r1 - r0) * prof([[0, 0], [a, 0], [a + 180, 1.1], [a + 300, .97], [a + 380, 1]], t));
    const w = open ? Math.max(0, Math.min(1, (t - a - 210) / 360)) : 0, we = 1 - Math.pow(1 - w, 3);   // круг на земле при посадке
    ak(q, w > 0 && w < 1 ? .7 * (1 - w) : 0, w > 0 ? T(14, 25.4, { sx: 1 + 1.4 * we, sy: 1 + 1.4 * we }) : '');
  },
  stamp(q, t, { a, p0, r0, r1, open }) {
    const k = open ? 1 : .4;
    const up = prof([[0, -p0], [a, 0], [a + 130, 1], [a + 200, -1.1], [a + 290, .25], [a + 380, -.06], [a + 440, 0]], t);   // подъём → удар
    const tilt = prof([[0, 0], [a, 0], [a + 130, 1], [a + 210, -.25], [a + 320, .06], [a + 400, 0]], t);
    setT(q('.ab'), T(14, 14, { r: -9 * tilt * k, sx: 1 + .1 * up * k, sy: 1 + .1 * up * k }));
    addRot(q, r0 + (r1 - r0) * prof([[0, 0], [a, 0], [a + 170, 1.08], [a + 290, .98], [a + 360, 1]], t));
    const w = open ? Math.max(0, Math.min(1, (t - a - 190) / 380)) : 0, we = 1 - Math.pow(1 - w, 3);   // оттиск при ударе
    ak(q, w > 0 && w < 1 ? .6 * (1 - w) : 0, w > 0 ? T(14, 14, { sx: 1 + .26 * we, sy: 1 + .26 * we }) : '');
  },
  bold(q, t, { a, p0, r0, r1 }) {
    const turn = prof([[0, 0], [a, 0], [a + 220, 1.18], [a + 330, .95], [a + 420, 1]], t);
    const dip = prof([[0, p0], [a, 1], [a + 140, .6], [a + 260, -.12], [a + 360, 0]], t);   // «вдох»: сжался и раскрылся
    setT(q('.ab'), T(14, 14, { sx: 1 - .16 * dip, sy: 1 - .16 * dip }));
    addRot(q, r0 + (r1 - r0) * turn);
  },
};
export function addPress(el, down) {
  if (!el || RM.matches) return;
  const q = addParts(el), from = el._p || 0, to = down ? 1 : 0; if (from === to) return;
  stopOwner(el);
  tween(el, down ? 70 : 160, 0, u => { const e = down ? 1 - (1 - u) * (1 - u) : u * u * (3 - 2 * u); el._p = from + (to - from) * e; addScale(q, el._p); });
}
export function addPulse(el, open = true, instant = false) {
  if (!el) return;
  const p0 = el._p || 0; stopOwner(el); el._p = 0;
  const q = addParts(el), r0 = el._r || 0, r1 = open ? 45 : 0; el._r = r1;   // ровно в крестик: поворот дальше 90° на миг снова показывает плюс — читается как мигание
  if (instant || RM.matches) { addScale(q, 0); addRot(q, r1); ak(q, 0); return; }
  const mv = ADDMV[ADD_KEY], a = 70 * (1 - p0);
  tween(el, ADD_MS, 0, u => {
    if (u >= 1) { addScale(q, 0); addRot(q, r1); ak(q, 0); return; }
    mv(q, u * ADD_MS, { a, p0, r0, r1, open });
  });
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
  const N = tabs.length + (A ? 1 : 0), S = i => (A && i >= A.at ? i + 1 : i);   // S — ячейка вкладки i
  el.style.setProperty('--tb-n', N);
  const st = { sel: opts.sel || 0, photo: opts.photo || '' };
  el.classList.add('tbx');
  el.innerHTML = `<div class="cap"></div><div class="lens"><i class="dk"></i><i class="gl"></i></div><div class="tbr base" aria-hidden="true"></div><div class="tbr acc" aria-hidden="true"></div><div class="hits"></div>`;
  const cap = el.querySelector('.cap'), lensEl = el.querySelector('.lens'), dk = lensEl.querySelector('.dk'), gl = lensEl.querySelector('.gl');
  const rowB = el.querySelector('.tbr.base'), rowA = el.querySelector('.tbr.acc'), hits = el.querySelector('.hits');
  let G = { W: 0, pad: 10, slot: 0, pw: 0 };
  const PH = 53;   // высота плашки (Telegram 52,7), отступ от капсулы 4,5 сверху и снизу
  const geom = () => { const W = el.clientWidth, pad = parseFloat(getComputedStyle(el).getPropertyValue('--tb-pad')) || 10; G = { W, pad, slot: (W - 2 * pad) / N, pw: (W - 2 * pad) / N + 2 * (pad - 4) }; };
  const plateCx = i => 4 + S(i) * G.slot + G.pw / 2;
  const isPhoto = i => tabs[i][0] === 'profile' && !!st.photo;

  function icHTML(i, layer) {
    const k = tabs[i][0], sel = i === st.sel;   // невыбранное фото — без кольца (как у Telegram); кольцо только в слое акцента
    if (isPhoto(i)) return `<span class="ph" data-st="transform:scale(${sel ? .8 : 1})"><img src="${st.photo}" alt=""></span>` +
      (layer === 'A' ? `<svg class="ring" viewBox="0 0 28 28"><circle cx="14" cy="14" r="12.5" pathLength="1" fill="none" stroke="currentColor" stroke-width="2" data-st="stroke-dasharray:1;stroke-dashoffset:${sel ? 0 : 1};transform:rotate(-90deg);transform-origin:14px 14px"/></svg>` : '');
    return iconSVG(k);
  }
  function itemHTML(i, layer) { return `<div class="ti" data-i="${i}"><span class="ic">${icHTML(i, layer)}<i class="dot"></i></span><span class="lb">${tabs[i][1]}</span></div>`; }
  const actHTML = () => `<div class="ti ti-act" data-a="${A.key}"><span class="ic">${iconSVG(A.key)}</span><span class="lb">${A.label}</span></div>`;
  const rowHTML = layer => tabs.map((_, i) => itemHTML(i, layer)).map((x, i) => A && i === A.at ? actHTML() + x : x).join('') + (A && A.at >= tabs.length ? actHTML() : '');
  rowB.innerHTML = rowHTML('B'); rowA.innerHTML = rowHTML('A');
  hydrate(rowB); hydrate(rowA);
  const kid = (row, i) => row.children[S(i)];
  tabs.forEach(([k, t], i) => {
    const b = document.createElement('button'); b.className = 'tile'; b.dataset.k = k; b.dataset.i = i; b.type = 'button';
    b.setAttribute('aria-label', t); if (i === st.sel) b.setAttribute('aria-current', 'page');
    b.addEventListener('click', () => opts.onTap ? opts.onTap(k, i) : api.select(i));
    hits.append(b);
  });
  // действие: своя кнопка .tb-act (не .tile — вкладки и их порядок не меняются); значок играет в обоих слоях (белом и акцентном)
  const actIcs = () => A ? [rowB, rowA].map(r => r.children[A.at].querySelector('.ic')) : [];
  let actBtn = null, actIsOpen = false;
  if (A) {
    actBtn = document.createElement('button'); actBtn.className = 'tb-act'; actBtn.type = 'button'; actBtn.dataset.k = A.key;
    actBtn.setAttribute('aria-label', A.aria || A.label);
    actBtn.setAttribute('aria-expanded', 'false');
    actBtn.addEventListener('click', () => { if (A.onTap) A.onTap(); else api.actOpen(!actIsOpen); });
    hits.insertBefore(actBtn, hits.children[A.at] || null);
  }
  const icsOf = i => [kid(rowB, i), kid(rowA, i)].map(n => n && n.querySelector('.ic')).filter(Boolean);

  function applyLens(cx, w, h, g, m) {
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
  const rest = () => { geom(); if (!L.active && G.W) { L.cx = plateCx(st.sel); applyLens(L.cx, G.pw, PH, 0, 1); } };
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

  function photoSel(i, on, delay = 0, again = false) {
    if (!isPhoto(i)) return;
    [kid(rowB, i), kid(rowA, i)].forEach(n => {
      if (!n) return; const ph = n.querySelector('.ph'), ring = n.querySelector('.ring circle'); stopOwner(n);
      if (ph) {
        ph.style.transform = `scale(${on ? .8 : 1})`;
        if (RM.matches) {}
        else if (on) {   // фото сжимается пружиной 1 → 0,8 с перелётом, приплющивается и покачивается (±7°), как значки
          const ft = table('fill', 'step');
          tween(n, ANIM_MS, delay, u => { const t = u >= 1 ? ANIM_MS + 1 : u * ANIM_MS, sc = again ? .8 : 1 - .2 * at(ft, t), q = prof(PR.SQ, t - 30), w = prof(PR.OB, t - 60);
            ph.style.transform = u >= 1 ? 'scale(.8)' : `rotate(${f3(-7 * w)}deg) scale(${f3(sc * (1 - .07 * q))}, ${f3(sc * (1 + .1 * q))})`; });
        } else { const e = springEase('fill'); play(ph, [{ transform: 'scale(.8)' }, { transform: 'scale(1)' }], e.dur, { delay, easing: e.easing }); }
      }
      if (ring) { ring.style.strokeDashoffset = on ? 0 : 1; if (!RM.matches) play(ring, [{ strokeDashoffset: on ? 1 : 0 }, { strokeDashoffset: on ? 0 : 1 }], on ? 260 : 120, { delay: on ? delay + 40 : 0, easing: 'cubic-bezier(.4,0,.2,1)' }); }
    });
  }

  const api = {
    el, get sel() { return st.sel; },
    /** выбрать вкладку i; opt.instant — без движения (первый показ, восстановление) */
    select(i, opt = {}) {
      const prev = st.sel, same = i === prev; geom();
      if (!same) { st.sel = i; [...hits.querySelectorAll('.tile')].forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }); }
      if (opt.instant) {
        L.active = null; L.press = null;
        icsOf(prev).concat(icsOf(i)).forEach(s => stopOwner(s));
        [prev, i].forEach(j => { if (!isPhoto(j)) return; [kid(rowB, j), kid(rowA, j)].forEach(n => { const ph = n.querySelector('.ph'), rg = n.querySelector('.ring circle'); if (ph) ph.style.transform = `scale(${j === i ? .8 : 1})`; if (rg) rg.style.strokeDashoffset = j === i ? 0 : 1; }); });
        rest(); return;
      }
      if (RM.matches) {
        L.active = null; L.press = null; L.cx = plateCx(i); applyLens(L.cx, G.pw, PH, 0, 1);
        if (!same) photoSel(prev, false);
        photoSel(i, true); return;
      }
      const n = Math.abs(S(i) - S(prev));   // дальность — в ячейках (через «+» линза летит на ячейку дальше)
      SPR.lens.k = 640 - 120 * Math.max(0, Math.min(3, n) - 1); SPR.lens.c = 2 * 0.8 * Math.sqrt(SPR.lens.k);
      const tab = table('lens', 'step');
      const tland = same ? 100 : tab.findIndex(x => x > 0.9) + 30, tarr = same ? 40 : tab.findIndex(x => x > 0.62);
      const g0 = L.press ? Math.min(0.5, 0.5 * (1 - Math.exp(-((now() - L.press.t0) / SPD) / 45))) : 0;
      L.press = null;
      L.active = { from: L.cx, to: plateCx(i), t0: now(), tab, tland, g0 };
      if (!same) { icsOf(prev).forEach(s => stopOwner(s)); photoSel(prev, false); }
      photoSel(i, true, tarr, same);
      icsOf(i).forEach(s => iconPulse(s, tland - 30));   // своя анимация значка — когда линза садится в плашку (как у Telegram)
      kick();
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
    /** «+» открыт (крестик) или закрыт (плюс): значок играет нажатие и поворот; opt.instant — сразу, без движения */
    actOpen(on, opt = {}) { if (!actBtn) return; on = !!on; const same = on === actIsOpen; actIsOpen = on; actBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (same && !opt.instant) { actIcs().forEach(ic => addPress(ic, false)); return; } actIcs().forEach(ic => addPulse(ic, on, !!opt.instant)); },
    get isActOpen() { return actIsOpen; },
  };
  hits.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (!b || RM.matches) return;
    if (b === actBtn) { actIcs().forEach(ic => addPress(ic, true)); return; }   // «+»: линза не трогается, значок вдавливается
    L.press = { t0: now(), up: true, g0: 0 }; kick(); });
  if (actBtn) ['pointercancel', 'pointerleave'].forEach(ev => actBtn.addEventListener(ev, () => actIcs().forEach(ic => addPress(ic, false))));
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
