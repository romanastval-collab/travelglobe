// Карточки для «Поделиться»: паспорт, страна, город и «Советы другу».
// v59 (решение Романа, вопрос 5 Б): все четыре — одно семейство по образцу паспорта: холст 1000×1520 «документ в рамке»
// (кромка-пластик, глянец, перфорация), без прозрачных полей (Telegram заливает прозрачность белым — v42).
// Страна, город и «Советы» — с общим подвалом: линия, янтарное «World» антиквой слева, справа год / координаты / кто советует.
import { Globe, cityDot as cityDot0, placeDrop as placeDrop0, placeCluster, inBrand } from './globe.js';
// v107: карточки — те же токены, что приложение; v117: всегда бренд Фиолет (BRAND), а не «Оформление» этого телефона
import { BRAND as T, rgba as trgba } from './theme.js';
const cityDot = (...a) => inBrand(() => cityDot0(...a)), placeDrop = (...a) => inBrand(() => placeDrop0(...a));
import { flag, allYears, firstYear, plural, CONTINENTS, isTransit } from './store.js';

const W = 1000, H = 1520;   // = PW×PH паспорта
const X0 = 64;               // левое поле текста — как у паспорта
const FOOT = H - 132;        // линия (перфорация) подвала
const TB = FOOT - 44;        // нижняя граница текстового блока
const SERIF = 'Manrope, -apple-system, system-ui, sans-serif';   // v107: Manrope везде
const SANS = 'Manrope, -apple-system, system-ui, sans-serif';
// палитра карточек = палитра приложения (DESIGN.md)
const C = { bg0: '#161921', bg1: '#06070B', bg2: '#06070B', ink: T.text.ink, sand: T.text.ink, ink2: T.text.ink2, ink3: '#8A92A0', amber: T.accent.ink, line: 'rgba(242,244,248,0.08)' };

// временные холсты обнуляем сразу после использования: iOS держит их память до сборки мусора и после нескольких «Поделиться» рисует пустые карточки
export const freeCanvas = (...cs) => { for (const c of cs) if (c && 'width' in c) { try { c.width = c.height = 0; } catch { } } };
// фото из IndexedDB → картинка для canvas; закрываем сразу после рисования
async function drawPhoto(ctx, blob, f) { const img = await createImageBitmap(blob); try { f(img); } finally { if (img.close) img.close(); } }
async function fontsReady() {
  try { await Promise.all(['500 64px Manrope', '700 64px Manrope', '400 32px Manrope', '600 32px Manrope'].map(f => document.fonts.load(f))); } catch { }
}
function base() {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  // фон как в приложении: мягкий свет сверху; звёзды только в верхней половине — под текстом они дают шум
  const g = ctx.createRadialGradient(W / 2, 0, 0, W / 2, 0, H * 0.9);
  g.addColorStop(0, C.bg0); g.addColorStop(0.55, C.bg1); g.addColorStop(1, C.bg2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.33})`;
    ctx.beginPath(); ctx.arc(rnd() * W, rnd() * H * 0.55, rnd() * 2 + 0.6, 0, 7); ctx.fill();
  }
  return { c, ctx };
}
// строка фактов: числа светлые, слова приглушённые, через запятую
function factLine(ctx, items, x, y, size = 38) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  items.forEach(([v, l], i) => {
    if (i) { ctx.font = `500 ${size}px ${SANS}`; ctx.fillStyle = C.ink3; ctx.fillText(', ', x, y); x += ctx.measureText(', ').width; }
    if (v !== '' && v != null) { ctx.font = `600 ${size}px ${SANS}`; ctx.fillStyle = C.ink; const t = String(v) + '\u00A0'; ctx.fillText(t, x, y); x += ctx.measureText(t).width; }
    ctx.font = `500 ${size}px ${SANS}`; ctx.fillStyle = C.ink2; ctx.fillText(l, x, y); x += ctx.measureText(l).width;
  });
  return x;
}
// v59: общий подвал карточек «Поделиться»: линия (у страны и города — перфорация), «World» антиквой янтарём слева,
// справа — год, координаты или «советует Имя». Тот же кегль и цвет «World», что у паспорта, но в подвале.
function footer(ctx, right, { perfLine = false } = {}) {
  if (perfLine) perf(ctx, FOOT);
  else { ctx.fillStyle = 'rgba(242, 244, 248,0.14)'; ctx.fillRect(X0 - 4, FOOT, W - 2 * (X0 - 4), 1.5); }
  text(ctx, 'World', X0 - 2, H - 50, { font: `600 72px ${SERIF}`, color: C.amber });
  if (right) {
    ctx.save(); ctx.fontVariantNumeric = 'tabular-nums';
    text(ctx, right, W - X0, H - 64, { font: `500 28px ${SANS}`, color: C.ink2, align: 'right' });
    ctx.restore();
  }
}
// рамка-«документ» поверх готовой картинки: глянец, фактура, кромка, «пробитая» перфорация у подвала — как у паспорта
function docFrame(ctx, notch = FOOT) { SQ = true; try { gloss(ctx, notch); } finally { SQ = false; } }
// координаты по-русски: «38,7° с. ш. · 9,1° з. д.» (brand.md п.5 — без латиницы)
const coordRu = (lat, lon) => `${Math.abs(lat).toFixed(1).replace('.', ',')}°\u00A0${lat >= 0 ? 'с.' : 'ю.'}\u00A0ш. · ${Math.abs(lon).toFixed(1).replace('.', ',')}°\u00A0${lon >= 0 ? 'в.' : 'з.'}\u00A0д.`;

// статусы на карте карточек — как на глобусе: «Хочу» не рисуем, свои страны — янтарём
// v102: «Только транзит» — пунктирный контур, как на глобусе приложения
const mapStyles = (list) => new Map(list.filter(c => c.status !== 'wish').map(c => [c.id, isTransit(c) ? 'transit' : 'visited']));

function drawGlobe(ctx, { rings, store, cx, cy, R, lon, lat, k = 1, selected = null, pins = true, photo = null }) {
  const size = Math.ceil(R * 2.6);
  const ph = photo ? photo(size, size, R, lon, lat) : null;
  const cv = document.createElement('canvas');
  const g = new Globe(cv, { maxDpr: 1, decor: false, lon0: lon, lat0: lat });
  g.lo = rings; g.hi = rings;
  g.resize(size, size, size / 2, size / 2, R);
  g.k = k;
  g.styles = mapStyles(store.all);
  g.selected = selected;
  g.showLabels = false;
  if (ph) g.textured = 'day';
  if (pins) {
    g.pins = [];
    for (const c of store.all) if (c.status !== 'wish') for (const x of c.cities) g.pins.push({ lon: x.lon, lat: x.lat });
  }
  inBrand(() => g.render());
  if (ph) ctx.drawImage(ph, cx - size / 2, cy - size / 2);
  ctx.drawImage(cv, cx - size / 2, cy - size / 2);
  freeCanvas(ph, cv);
}

function text(ctx, s, x, y, { font, color = C.ink, align = 'left', spacing = 0 } = {}) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  if (spacing && 'letterSpacing' in ctx) { ctx.letterSpacing = spacing + 'px'; ctx.fillText(s, x, y); ctx.letterSpacing = '0px'; }
  else ctx.fillText(s, x, y);
}
function wrap(ctx, s, x, y, maxW, lh, maxLines, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left';
  const words = s.split(' ');
  let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(test).width > maxW && line) {
      n++;
      if (n === maxLines) { ctx.fillText(line.replace(/[ ,.·]*$/, '') + '…', x, y); return y + lh; }
      ctx.fillText(line, x, y); y += lh; line = words[i];
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}

// v72: заголовок, который помещается: самый крупный кегль от max до min, перенос по пробелам и после дефиса;
// не влезло и на min — последняя строка с «…»
function titleFit(ctx, s, maxW, max, min, maxLines, family) {
  const pieces = [];   // [текст, нужен ли пробел перед ним]
  s.split(/\s+/).filter(Boolean).forEach((w) => w.split(/(?<=-)/).forEach((p, i) => pieces.push([p, i === 0])));
  const lay = (size) => {
    ctx.font = `600 ${size}px ${family}`;
    const lines = []; let line = '';
    for (const [p, sp] of pieces) {
      const t = line ? line + (sp ? ' ' : '') + p : p;
      if (line && ctx.measureText(t).width > maxW) { lines.push(line); line = p; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  };
  for (let size = max; size >= min; size -= 4) {
    const lines = lay(size);
    if (lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxW)) return { size, lines };
  }
  const lines = lay(min).slice(0, maxLines);
  if (lay(min).length > maxLines || ctx.measureText(lines[lines.length - 1]).width > maxW) lines[lines.length - 1] = ellipsis(ctx, lines[lines.length - 1] + '…', `600 ${min}px ${family}`, maxW);
  return { size: min, lines };
}
// сколько строк займёт текст в wrap() — для раскладки снизу вверх
function countLines(ctx, s, maxW, maxLines, font) {
  ctx.font = font;
  let line = '', n = 1;
  for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { if (++n > maxLines) return maxLines; line = w; } else line = t; }
  return n;
}
// цвета главной страны карточки: «Был» — янтарь (как на глобусе), Хочу — голубой пунктир (это сама «хочу»-страна)
const STATUS = {
  visited: { edge: T.globe.frost, fill: trgba(T.globe.frost, 0.20) },
  wish: { edge: T.wish, fill: trgba(T.wish, 0.20), dash: [16, 11] },
};

// Карта страны для «Поделиться»: спутник как в приложении; главная страна — самое заметное пятно, остальное приглушено
function countryMap(ctx, { co, store, rings, R, lon, lat, cx, cy, photo, small, mark }) {
  const snap = photo ? photo(W, H, R, lon, lat, cx, cy) : null;
  const cv = document.createElement('canvas');
  const g = new Globe(cv, { maxDpr: 1, decor: false, lon0: lon, lat0: lat });
  g.lo = rings; g.hi = rings; g.resize(W, H, cx, cy, R); g.k = 1;
  g.styles = mapStyles(store.all.filter(x => x.id !== co.id));
  g.showLabels = false; g.noPins = true;
  if (snap) g.textured = 'day';
  inBrand(() => g.render());
  if (snap) ctx.drawImage(snap, 0, 0);
  ctx.drawImage(cv, 0, 0);
  freeCanvas(snap, cv);
  // всё, кроме главной страны, — под лёгкой вуалью: соседи-«Были» не спорят с ней
  g.frame();
  const main = new Path2D();
  for (const r of rings.get(co.id) || []) g.ringPath(main, r, R, cx, cy);
  const veil = new Path2D(); veil.rect(0, 0, W, H); veil.addPath(main);
  ctx.fillStyle = snap ? 'rgba(6, 7, 11,0.42)' : 'rgba(6, 7, 11,0.35)'; ctx.fill(veil, 'evenodd');
  const st = STATUS[co.status] || STATUS.visited;
  ctx.lineJoin = 'round';
  ctx.fillStyle = st.fill; ctx.fill(main);
  ctx.strokeStyle = 'rgba(6, 7, 11,0.55)'; ctx.lineWidth = 10; ctx.stroke(main);   // тёмная подложка: контур читается на любой земле
  ctx.strokeStyle = st.edge; ctx.lineWidth = 4.5; if (st.dash) ctx.setLineDash(st.dash); ctx.stroke(main); ctx.setLineDash([]);
  if (small) {   // контур страны меньше пальца (Ватикан, Монако) — обводим кружком по центру контура
    const p = g.project(mark?.lon ?? lon, mark?.lat ?? lat);
    ctx.strokeStyle = 'rgba(6, 7, 11,0.55)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(p.x, p.y, 42, 0, 7); ctx.stroke();
    ctx.strokeStyle = st.edge; ctx.lineWidth = 4.5; if (st.dash) ctx.setLineDash([12, 9]); ctx.stroke(); ctx.setLineDash([]);
  }
  // города — кремовые точки с ночным кантом, как на глобусе (v78: круг = город)
  if (co.status !== 'wish' && co.cities.length <= 60) for (const x of co.cities) {
    const p = g.project(x.lon, x.lat); if (!p.visible || p.y > H) continue;
    cityDot(ctx, p.x, p.y, 10, 4);
  }
}

// центр и угловой радиус самого контура страны (fitFor не годится: он не даёт радиус меньше 0,006 и учитывает города)
function contour(rs) {
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (const r of rs) for (let i = 0; i < r.n; i++) { sx += r.xyz[3 * i]; sy += r.xyz[3 * i + 1]; sz += r.xyz[3 * i + 2]; n++; }
  if (!n) return null;
  const L = Math.hypot(sx, sy, sz) || 1, c = [sx / L, sy / L, sz / L];
  let rad = 0;
  for (const r of rs) for (let i = 0; i < r.n; i++) rad = Math.max(rad, Math.acos(Math.max(-1, Math.min(1, r.xyz[3 * i] * c[0] + r.xyz[3 * i + 1] * c[1] + r.xyz[3 * i + 2] * c[2]))));
  return { lon: Math.atan2(c[1], c[0]) * 180 / Math.PI, lat: Math.asin(c[2]) * 180 / Math.PI, rad };
}

const CONT_ORDER = ['europe', 'asia', 'africa', 'northAmerica', 'southAmerica', 'oceania', 'antarctica'];

// ————— Паспорт: карточка в стиле Apple Wallet, вариант «г2 Корешок внизу» —————
// Карточка рисуется в своих координатах 1000×1520 (PW×PH; v42: +120 к 1400 — глобус крупнее) и масштабируется в сторис 1080×1920 или ленту 1080×1350.
// Формат «card» (Поделиться) — v42: холст ровно по карточке, без прозрачных полей и углов: Telegram и Instagram показывают прозрачность белым.
// Тогда карточка прямоугольная, скругление — только кромкой внутри, вырезы-перфорация — тёмные «пробитые» полукруги.
const PW = 1000, PH = 1520, PRAD = 56, PEX = PH - 1400;
let SQ = false;   // рисуем «квадратную» карточку (формат card)
const PC = { n0: '#06070B', n1: '#161921', ink: T.text.ink, ink2: T.text.ink2, ink3: '#8A92A0', amber: T.accent.ink, sand: T.text.ink };
const prnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
let noiseCv = null;
function noise() {   // тонкая «бумажная» фактура пластика
  if (noiseCv) return noiseCv;
  noiseCv = document.createElement('canvas'); noiseCv.width = noiseCv.height = 256;
  const x = noiseCv.getContext('2d'), id = x.createImageData(256, 256), r = prnd(7);
  for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
  x.putImageData(id, 0, 0); return noiseCv;
}
// форма карточки; notch — вырезы-«перфорация» по краям на высоте y (как у посадочного)
function cardPath(notch) {
  const p = new Path2D();
  if (SQ) { p.rect(0, 0, PW, PH); return p; }
  // вырезы — частью контура (полукруги внутрь): снаружи карточки ничего не выступает, на прозрачном фоне чисто
  if (notch) {
    const R = PRAD, n = 22;
    p.moveTo(R, 0); p.lineTo(PW - R, 0); p.arcTo(PW, 0, PW, R, R);
    p.lineTo(PW, notch - n); p.arc(PW, notch, n, -Math.PI / 2, Math.PI / 2, true);
    p.lineTo(PW, PH - R); p.arcTo(PW, PH, PW - R, PH, R); p.lineTo(R, PH); p.arcTo(0, PH, 0, PH - R, R);
    p.lineTo(0, notch + n); p.arc(0, notch, n, Math.PI / 2, -Math.PI / 2, true);
    p.lineTo(0, R); p.arcTo(0, 0, R, 0, R); p.closePath();
    return p;
  }
  if (p.roundRect) p.roundRect(0, 0, PW, PH, PRAD);
  else { p.moveTo(PRAD, 0); p.arcTo(PW, 0, PW, PH, PRAD); p.arcTo(PW, PH, 0, PH, PRAD); p.arcTo(0, PH, 0, 0, PRAD); p.arcTo(0, 0, PW, 0, PRAD); p.closePath(); }
  return p;
}
function pt(ctx, s, x, y, font, color, align = 'left') { text(ctx, s, x, y, { font, color, align }); }
function pwidth(ctx, s, font) { ctx.font = font; return ctx.measureText(s).width; }
// факты строкой: числа светлые, слова приглушённые; нули не пишем
function pfacts(ctx, items, x, y, size, K = PC) {
  const parts = []; items.forEach(([v, l], i) => { if (i) parts.push([' · ', K.ink3, 500]); parts.push([v + ' ', K.ink || K.sand, 600]); parts.push([l, K.ink2, 500]); });
  let w = 0; for (const [t, , fw] of parts) w += pwidth(ctx, t, `${fw} ${size}px ${SANS}`);
  let cx = x - w / 2;
  for (const [t, col, fw] of parts) { pt(ctx, t, cx, y, `${fw} ${size}px ${SANS}`, col); cx += pwidth(ctx, t, `${fw} ${size}px ${SANS}`); }
}
// v42: глянец сильнее — широкий свет, два диагональных блика (яркий и тонкий), глубина по краям, кромка ярче; текст лежит вне пика блика
function gloss(ctx, notch) {
  let g = ctx.createLinearGradient(0, 0, PW * 0.8, PH * 0.75);   // широкий свет из левого верхнего угла
  g.addColorStop(0, 'rgba(255,255,255,0.10)'); g.addColorStop(0.28, 'rgba(255,255,255,0.03)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  // v72 (art п.1): узкие диагональные блики «лака» убраны — резали картинку и выглядели «сгенерированными»
  ctx.save(); ctx.globalAlpha = 0.05; ctx.globalCompositeOperation = 'overlay';   // фактура
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat'); ctx.fillRect(0, 0, PW, PH); ctx.restore();
  // глубина: края чуть темнее середины — карточка «выпуклая»
  g = ctx.createRadialGradient(PW / 2, PH * 0.42, PW * 0.45, PW / 2, PH * 0.5, PH * 0.78);
  g.addColorStop(0, 'rgba(4,5,8,0)'); g.addColorStop(1, 'rgba(4,5,8,0.2)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  // v72: «билетные» вырезы (punches) на прямоугольной карточке убраны; перфорация линией в подвале осталась
  g = ctx.createLinearGradient(0, 0, 0, PH);   // кромка: светлая сверху, гаснет книзу
  g.addColorStop(0, 'rgba(255,255,255,0.45)'); g.addColorStop(0.12, 'rgba(255,255,255,0.14)'); g.addColorStop(1, 'rgba(255,255,255,0.06)');
  ctx.strokeStyle = g; ctx.lineWidth = 3;
  if (SQ) {   // прямоугольная картинка: скругление — тонкой кромкой внутри, как край пластика
    const p = new Path2D(), i = 14, r = PRAD - 10;
    if (p.roundRect) p.roundRect(i, i, PW - 2 * i, PH - 2 * i, r); else p.rect(i, i, PW - 2 * i, PH - 2 * i);
    ctx.stroke(p);
  } else ctx.stroke(cardPath(notch));
}
// soft — для формата «только карточка»: короткая мягкая тень, помещается в прозрачные поля 40px
function pshadow(ctx, notch, soft = false) {
  if (SQ) return;   // прямоугольная карточка — без внешней тени и полей
  ctx.save();
  if (soft) {
    ctx.shadowColor = 'rgba(0,0,0,0.35)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; ctx.fillStyle = PC.n0; ctx.fill(cardPath(notch), 'evenodd');
    ctx.restore(); return;
  }
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 90; ctx.shadowOffsetY = 50; ctx.fillStyle = PC.n0; ctx.fill(cardPath(notch), 'evenodd');
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; ctx.fill(cardPath(notch), 'evenodd');
  ctx.restore();
}
function perf(ctx, N, col = 'rgba(242,244,248,0.24)') {
  ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.setLineDash([2, 13]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(44, N); ctx.lineTo(PW - 44, N); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
}
// растворение снизу: глобус гаснет в ночь от y0 до y1
function dissolve(ctx, y0, y1, a = 0.94) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(6,7,11,0)'); g.addColorStop(0.45, `rgba(6,7,11,${a * 0.6})`); g.addColorStop(1, `rgba(6,7,11,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, y0, PW, y1 - y0); ctx.fillStyle = `rgba(6,7,11,${a})`; ctx.fillRect(0, y1, PW, PH - y1);
}
// ——— v183: паспорт — «постер» (d181 вариант C, выбор Романа) без шара. Роман: «давай сделаем постер, только не будем флаги рисовать на карте,
// а сделаем флаги как на шаре»; раскладка сверху вниз — шапка (фото профиля в неоновом круге, справа годы «1998 — 2026»), карта всего мира,
// «34 страны» с фактами, список стран «флаг + название» (сетка как в «Итогах года», без городов), внизу «World — карта путешествий».
// Карта — серая, как в «Итогах», но всегда весь мир целиком (без врезок); свои страны — акцентом; в столицах — точки-пины,
// из дома — неоновые дуги цвета маршрутов (тот же рисунок, что был на шаре: подложка, свечение, линия, светлая сердцевина); дом — пин паспорта.
const PMB = { bg0: '#141824', bg1: '#0A0C12', land: '#20252F', edge: 'rgba(242,244,248,0.05)', grid: 'rgba(242,244,248,0.045)' };
const PM_LA0 = -56, PM_LA1 = 84, PM_LO = 15;   // весь мир без Антарктиды; центр 15° в. д. — Америка слева, Япония и Австралия справа
function pmProj({ x, y, w }) {
  const cs = Math.cos(20 * D2) * 0.85 + 0.15, k = w / (360 * cs);
  return { k, h: Math.round((PM_LA1 - PM_LA0) * k),
    X: (lon) => x + w / 2 + ((((lon - PM_LO) % 360) + 540) % 360 - 180) * k * cs,   // точки: с переносом через линию перемены дат
    Xr: (lon) => x + w / 2 + (lon - PM_LO) * k * cs,                                // контуры и сетка: как есть (+360 — второй проход)
    Y: (lat) => y + (PM_LA1 - lat) * k };
}
function pmMap(ctx, d, P, { x, y, w }) {
  const { X, Xr, Y, h } = P;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = 'rgba(10,12,18,0.55)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PMB.grid; ctx.lineWidth = 1.5;   // сетка каждые 15°: «карта», а не силуэты
  for (let l = -180; l <= 195; l += 15) { ctx.beginPath(); ctx.moveTo(Xr(l), y); ctx.lineTo(Xr(l), y + h); ctx.stroke(); }
  for (let l = -45; l <= 75; l += 15) { ctx.beginPath(); ctx.moveTo(x, Y(l)); ctx.lineTo(x + w, Y(l)); ctx.stroke(); }
  const mine = new Set(d.ids), path = (pred) => { const p = new Path2D(); if (d.rings) for (const [id, rs] of d.rings) { if (!pred(id)) continue;
    for (const r of rs) for (const off of [0, 360]) { const f = r.flat; for (let i = 0; i < r.n; i++) { const px = Xr(f[2 * i] + off), py = Y(f[2 * i + 1]); if (i) p.lineTo(px, py); else p.moveTo(px, py); } p.closePath(); } } return p; };
  const land = path(id => !mine.has(id)), own = path(id => mine.has(id));
  ctx.fillStyle = PMB.land; ctx.fill(land); ctx.strokeStyle = PMB.edge; ctx.lineWidth = 1; ctx.stroke(land);
  ctx.fillStyle = trgba(T.accent.base, 0.92); ctx.fill(own); ctx.strokeStyle = trgba(T.accent.ink, 0.85); ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.stroke(own);
  const hp = d.home ? [X(d.home.lon), Y(d.home.lat)] : null, ends = d.caps.map(c => [X(c.lon), Y(c.lat)]);
  if (hp) {   // дуги из дома: изгиб вверх, но вершина не выше края карты
    const segs = ends.map(([bx, by]) => { const dd = Math.hypot(bx - hp[0], by - hp[1]); if (dd < 8) return null;
      const my0 = (hp[1] + by) / 2; return [bx, by, (hp[0] + bx) / 2, Math.max(my0 - Math.min(130, dd * 0.28), 2 * (y + 6) - my0)]; }).filter(Boolean);
    const st = (lw, col, a = 1) => { ctx.globalAlpha = a; ctx.lineWidth = lw; ctx.strokeStyle = col; for (const [bx, by, mx, my] of segs) { ctx.beginPath(); ctx.moveTo(hp[0], hp[1]); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke(); } };
    ctx.lineCap = 'round';
    st(5, 'rgba(6,10,24,0.45)'); st(16, d.route, 0.12); st(8, d.route, 0.32); st(3, d.route); st(1.2, 'rgba(255,255,255,0.85)');
    ctx.globalAlpha = 1;
  }
  for (const [px, py] of ends) if (!hp || Math.hypot(px - hp[0], py - hp[1]) >= 8) cityDot(ctx, px, py, 4, 1.8);
  if (hp) {   // дом — точка отправления дуг: белый пин в кайме цвета маршрутов
    const [hx, hy] = hp;
    ctx.beginPath(); ctx.arc(hx, hy, 15, 0, 7); ctx.fillStyle = 'rgba(6,10,24,0.6)'; ctx.fill();
    ctx.beginPath(); ctx.arc(hx, hy, 12, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.beginPath(); ctx.arc(hx, hy, 8, 0, 7); ctx.fillStyle = d.route; ctx.fill();
  }
  ctx.restore();
}
// фото профиля в неоновом круге (v173: рамка цветом дуг со свечением); нет фото — «World» антиквой. v96: имени на картинке нет
function pmAvatar(ctx, d, ACX, ACY, AR) {
  if (!d.avatar) { pt(ctx, 'World', ACX - AR - 2, ACY + 28, `600 88px ${SERIF}`, PC.amber); return; }
  const im = d.avatar, k = Math.max(2 * AR / im.width, 2 * AR / im.height);
  ctx.save(); ctx.beginPath(); ctx.arc(ACX, ACY, AR, 0, 7); ctx.clip();
  ctx.fillStyle = T.surface.raised; ctx.fillRect(ACX - AR, ACY - AR, 2 * AR, 2 * AR);
  ctx.drawImage(im, ACX - im.width * k / 2, ACY - im.height * k / 2, im.width * k, im.height * k); ctx.restore();
  ctx.save(); const ring = (w, col, a) => { ctx.globalAlpha = a; ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(ACX, ACY, AR + 6, 0, 7); ctx.stroke(); };
  ring(22, d.route, 0.14); ring(11, d.route, 0.35); ring(5, d.route, 1); ring(1.8, 'rgba(255,255,255,0.85)', 1); ctx.restore();
}
// список стран «флаг + название»: перебираем кегль (52…22) и колонки (1–4), берём лучший из тех, что влезают в maxH:
// крупнее — лучше; название в две строки — чуть хуже, с многоточием (только 22–26 px) — заметно хуже; 4 колонки — теснее
function pmLayout(ctx, list, W_, maxH) {
  const n = list.length; let best = null;
  for (let s = 52; s >= 22; s -= 2) for (let cols = 1; cols <= 4; cols++) {
    if (cols > n || (cols === 1 && n > 4) || (s > 40 && n > 8)) continue;
    const cw = W_ / cols, fd = Math.round(s * 1.25), fw = fd + Math.round(s * 0.42), avail = cw - fw - (cols > 1 ? 18 : 0), nf = `700 ${s}px ${SANS}`;
    const cells = []; let bad = false, wrap = 0, cut = 0;
    for (const co of list) {
      let lines = yrName(ctx, co.name, avail, nf);
      if (!lines && s <= 26) { lines = [ellipsis(ctx, co.name, nf, avail)]; cut++; }   // крайний случай — многоточие
      if (!lines) { bad = true; break; }
      if (lines.length > 1) wrap++;
      cells.push({ r: { c: co }, lines, cs: [] });
    }
    if (bad) continue;
    const gap = Math.round(s * 0.44), rowsH = [];
    for (let i = 0; i < cells.length; i += cols) rowsH.push(Math.max(...cells.slice(i, i + cols).map(c => c.lines.length)) * s * 1.16 + gap);
    const h = rowsH.reduce((a, b) => a + b, 0) - gap, sc = s - 0.6 * wrap - 3 * cut - (cols === 4 ? 1.5 : 0);
    if (h <= maxH && (!best || sc > best.sc)) best = { cells, cols, nameS: s, citS: 0, fd, fw, cw, rowsH, h, sc };
  }
  if (best) return best;
  // очень много стран: 4 колонки по 22 px, лишние — «и ещё N стран»
  const cols = 4, s = 22, fd = 28, fw = fd + 9, cw = W_ / cols, rowH = s * 1.16 + 11, per = Math.max(1, Math.floor((maxH + 11) / rowH)) * cols;
  const nf = `700 ${s}px ${SANS}`, cells = list.slice(0, n > per ? per - 1 : per).map(co => ({ r: { c: co }, lines: [ellipsis(ctx, co.name, nf, cw - fw - 18)], cs: [] }));
  if (n > cells.length) cells.push({ more: n - cells.length });
  const rowsH = []; for (let i = 0; i < cells.length; i += cols) rowsH.push(rowH);
  return { cells, cols, nameS: s, citS: 0, fd, fw, cw, rowsH, h: rowsH.reduce((a, b) => a + b, 0) - 11 };
}
function passMap(ctx, d, soft) {
  const mapY = 200, P = pmProj({ x: 0, y: mapY, w: PW }), mapB = mapY + P.h;
  // «34 страны»: число слева, справа от него — слово сверху и факты снизу (одной полосой сразу под картой)
  const size = 150, nF = `700 ${size}px ${SERIF}`, wF = `500 52px ${SANS}`, ns = String(d.n), ws = plural(d.n, 'страна', 'страны', 'стран');
  const numY = mapB + 34 + Math.round(size * 0.72), N = numY + 46, foot = PH - 34;
  const LT = N + 30, LB = foot - 50, L = pmLayout(ctx, d.list, PW - 2 * X0, LB - LT);
  pshadow(ctx, N, soft); ctx.save(); ctx.clip(cardPath(N), 'evenodd');
  let g = ctx.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, PMB.bg0); g.addColorStop(0.3, PMB.bg1); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  g = ctx.createRadialGradient(PW * 0.18, 120, 20, PW * 0.18, 120, 700); g.addColorStop(0, trgba(T.accent.base, 0.14)); g.addColorStop(1, trgba(T.accent.base, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  { const r = prnd(11); for (let i = 0; i < 70; i++) { const x = r() * PW, y = r() * (mapY - 16), a = 0.12 + r() * 0.4, rr = r() * 2 + 0.5; ctx.fillStyle = `rgba(230,236,250,${a})`; ctx.beginPath(); ctx.arc(x, y, rr, 0, 7); ctx.fill(); } }
  // шапка: фото слева, годы справа — «с первой поездки до последней» (у «Итогов» — один крупный год)
  const AY = 104; pmAvatar(ctx, d, 64 + 62, AY, 62);
  if (d.years) pt(ctx, d.years, PW - X0, AY + 16, `600 46px ${SANS}`, PC.ink2, 'right');
  try { pmMap(ctx, d, P, { x: 0, y: mapY, w: PW }); } catch (e) { console.warn(e); }
  ctx.save(); ctx.shadowColor = 'rgba(4,5,8,0.85)'; ctx.shadowBlur = 24;
  const nw = pwidth(ctx, ns, nF), x0 = X0 - 6, tx = x0 + nw + 24;
  pt(ctx, ns, x0, numY, nF, PC.ink); pt(ctx, ws, tx, numY - 52, wF, PC.ink2);
  if (d.facts.length) {
    let f = 32, w; do { w = d.facts.reduce((s, [v, l], i) => s + pwidth(ctx, (i ? ' · ' : '') + v + ' ', `600 ${f}px ${SANS}`) + pwidth(ctx, l, `500 ${f}px ${SANS}`), 0); } while (tx + w > PW - X0 && --f > 22);
    pfacts(ctx, d.facts, tx + w / 2, numY, f);
  }
  ctx.restore();
  // ниже перфорации — список стран (как корешок с флагами у прежнего паспорта); мало стран — чуть выше середины полосы
  g = ctx.createLinearGradient(0, N, 0, PH); g.addColorStop(0, '#0F1118'); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, N, PW, PH - N);
  perf(ctx, N);
  yrGrid(ctx, L, { top: LT + Math.max(0, Math.round((LB - LT - L.h) / 3)) });   // мало стран — ближе к числу
  pt(ctx, 'World — карта путешествий', PW / 2, foot, `500 24px ${SANS}`, PC.ink3, 'center');
  gloss(ctx, N); ctx.restore();
}
// фон-«ночь» для сторис/ленты: свет сверху, звёзды
function night(ctx, W_, H_, seed) {
  const g = ctx.createRadialGradient(W_ / 2, H_ * 0.35, 0, W_ / 2, H_ * 0.4, H_ * 0.85);
  g.addColorStop(0, '#191E2B'); g.addColorStop(0.5, '#0F1118'); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W_, H_);
  const r = prnd(seed);
  for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.35})`; ctx.beginPath(); ctx.arc(r() * W_, r() * H_, r() * 2 + 0.5, 0, 7); ctx.fill(); }
}
// сторис 1080×1920: карточка 900×1260 в безопасной зоне Instagram (свободно ≥250px сверху и снизу)
// лента 1080×1350 (4:5): карточка высотой 1190 по центру
// card — только сама карточка 1000×1400 на прозрачном фоне (поля 40px под мягкую тень), без ночного поля вокруг
// v42: card — холст ровно 1000×1520, без прозрачных полей (мессенджеры заливают прозрачность белым)
const FORMATS = { story: { w: 1080, h: 1920, cw: 860, seed: 11 }, feed: { w: 1080, h: 1350, cw: 1190 * PW / PH, seed: 5 }, card: { w: PW, h: PH, cw: PW, seed: 0, card: true } };
const cardY = (format, F, ch) => F.card ? 0 : format === 'feed' ? (F.h - ch) / 2 - 10 : 960 - ch / 2 + 10;

// v163/v183: паспорт — точка страны = столица, дуги из дома; раскладка — passMap
// caps — data/capitals.json (iso2 → [широта, долгота]); route — цвет дуг (как маршруты на глобусе)
export async function passportCard({ store, rings, format = 'story', avatar = null, route = null, caps = {} }) {
  await fontsReady();
  const F = FORMATS[format] || FORMATS.story;
  const c = document.createElement('canvas'); c.width = F.w; c.height = F.h;
  const ctx = c.getContext('2d');
  const cs = store.counted || store.countries, n = cs.length, cities = store.cityCount, cont = store.continentsVisited, pct = store.worldPercent;
  // точка страны — столица (data/capitals.json); нет координат столицы — первый город, нет городов — центр контура
  const capOf = (co) => { const v = caps[co.iso2]; return Array.isArray(v) && v.length === 2 ? { lat: v[0], lon: v[1] } : co.cities[0] || contour(rings?.get?.(co.id) || []); };
  const ordered = [...cs].sort((a, b) =>
    (CONT_ORDER.indexOf(a.continent) - CONT_ORDER.indexOf(b.continent)) ||
    ((firstYear(a) || 9999) - (firstYear(b) || 9999)) ||
    a.name.localeCompare(b.name, 'ru'));
  const facts = [[cities, plural(cities, 'город', 'города', 'городов')], [pct + '%', 'мира'], [cont, plural(cont, 'континент', 'континента', 'континентов')]]
    .filter(([v]) => parseInt(v, 10) > 0);
  const home = store.data?.home, hasHome = home && Number.isFinite(home.lon) && Number.isFinite(home.lat);
  const ys = cs.flatMap(co => allYears(co)).filter(Number.isFinite), y0 = ys.length ? Math.min(...ys) : 0, y1 = ys.length ? Math.max(...ys) : 0;
  const d = { n, facts, list: ordered, avatar, route: route || T.pathRoute.color, rings, ids: cs.map(co => co.id),
    caps: cs.map(co => { const p = capOf(co); return p && Number.isFinite(p.lon) && Number.isFinite(p.lat) ? { lon: p.lon, lat: p.lat } : null; }).filter(Boolean),
    home: hasHome ? { lon: home.lon, lat: home.lat } : null, years: !ys.length ? '' : y0 === y1 ? String(y0) : `${y0} — ${y1}` };
  if (!F.card) night(ctx, F.w, F.h, F.seed);
  const s = F.cw / PW, ch = F.cw * PH / PW, x = (F.w - F.cw) / 2, y = cardY(format, F, ch);
  SQ = !!F.card;
  try { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); passMap(ctx, d, !!F.card); ctx.restore(); } finally { SQ = false; }
  return c;
}

export async function countryCard({ country: co, store, rings, facts, photoBlob, photo = null }) {
  await fontsReady();
  const { c, ctx } = base();
  // текстовый блок считаем заранее и прижимаем к подвалу: без пустого низа, карта получает всё остальное
  const fs = (facts.length > 1 ? facts.slice(1) : facts).slice(0, 2);
  const places = co.places.slice(0, 3);
  const cityStr = co.cities.map(x => x.name).join(', ');
  const TW = W - 2 * X0;
  const nL = countLines(ctx, co.name, TW, 2, `600 88px ${SERIF}`);
  const cL = co.cities.length ? countLines(ctx, cityStr, TW, 3, `500 34px ${SANS}`) : 0;
  const fL = fs.reduce((s, f) => s + 20 + countLines(ctx, f, TW, 3, `400 30px ${SANS}`) * 42, 0);
  const block = 110 + nL * 92 - 40 + 150 + (cL ? cL * 46 + 14 : 0) + places.length * 52 + (places.length ? 16 : 0) + fL;
  // v59: холст 1000×1520 — текст прижат к подвалу; карта получает не меньше ~40% высоты
  const y0 = Math.round(Math.min(TB - 540, Math.max(TB - 760, TB - block)));   // базовая линия флага
  const textTop = y0 - 110;

  if (photoBlob) {
    await drawPhoto(ctx, photoBlob, (img) => {
      const ph = textTop + 320, s = Math.max(W / img.width, ph / img.height);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, ph); ctx.clip();
      ctx.drawImage(img, (W - img.width * s) / 2, Math.min(0, (ph - img.height * s) / 3), img.width * s, img.height * s);
      ctx.restore();
    });
  } else {
    const rs = rings.get(co.id) || [];
    const tmp = new Globe(document.createElement('canvas'), { maxDpr: 1 });
    const fit = tmp.fitFor(rs, co.cities) || { lon: 0, lat: 0, rad: 0.3 };
    const shape = contour(rs);   // только контур, без городов: по нему решаем, нужен ли кружок
    const half = Math.min(W / 2 - 120, textTop / 2 - 80);
    // R — пикселей на радиан; больше 7000 снимок NASA уже размыт
    const R = Math.min(7000, half / Math.sin(Math.min(1.3, Math.max(fit.rad, 0.008))));
    const small = !shape || shape.rad * R < 18;
    const mark = shape || (co.cities[0] ? { lon: co.cities[0].lon, lat: co.cities[0].lat } : null);
    countryMap(ctx, { co, store, rings, R, lon: fit.lon, lat: fit.lat, cx: W / 2, cy: Math.round(textTop * 0.5) + 40, photo, small, mark });
  }
  // мягкое затемнение под текстом — без перелома: несколько ступеней, карта уходит в ночь плавно
  const gy = textTop - 380, gr = ctx.createLinearGradient(0, gy, 0, H);
  [[0, 0], [0.16, 0.22], [0.32, 0.55], [0.46, 0.8], [0.62, 0.9], [1, 0.94]].forEach(([o, a]) => gr.addColorStop(o, `rgba(6, 7, 11,${a})`));
  ctx.fillStyle = gr; ctx.fillRect(0, gy, W, H - gy);

  let y = y0;
  ctx.font = `110px ${SANS}`; ctx.textAlign = 'left'; ctx.fillText(flag(co.iso2), X0 - 4, y);
  y += 110;
  y = wrap(ctx, co.name, X0 - 2, y, TW, 92, 2, `600 88px ${SERIF}`, C.ink) - 40;
  text(ctx, co.region || CONTINENTS[co.continent], X0, y + 10, { font: `500 30px ${SANS}`, color: C.ink2 });
  y += 100;

  const fy = firstYear(co);
  const sts = [];
  // v100: дом в этой стране — из истории домов (Профиль → «Где я жил»): нынешний, иначе последний с годами
  const hms = store.homesIn ? store.homesIn(co.id) : [], hm = co.status === 'wish' ? null : (hms.find(x => x.to === null) || [...hms].reverse().find(x => x.from) || null);
  const hmY = hm ? (hm.from && hm.to && hm.to !== hm.from ? `${hm.from}–${hm.to}` : String(hm.from || hm.to || '')) : '';
  const g = store.data?.gender, gw = (pl, m, f) => g === 'f' ? f : m;   // v67: всегда «я»
  if (co.status === 'wish') sts.push(['', gw('хотим поехать', 'хочу поехать', 'хочу поехать')]);
  else if (hm) sts.push(['', hm.to === null ? (hm.from ? `живу с ${hm.from}` : 'живу здесь') : `${gw('жили', 'жил', 'жила')} ${hmY || 'здесь'}`]);
  else if (isTransit(co)) sts.push(['', fy ? `транзитом в ${fy}` : 'транзитом']);   // v102
  else if (fy) sts.push(['', `впервые в ${fy}`]);
  if (co.cities.length) sts.push([co.cities.length, plural(co.cities.length, 'город', 'города', 'городов')]);
  if (co.places.length) sts.push([co.places.length, plural(co.places.length, 'место', 'места', 'мест')]);
  factLine(ctx, sts.slice(0, 3), X0, y - 20, 36);
  y += 50;

  if (co.cities.length) {
    y = wrap(ctx, cityStr, X0, y, TW, 46, 3, `500 34px ${SANS}`, C.ink) + 14;
  }
  for (const p of places) {
    if (y > TB - 10) break;
    placeDrop(ctx, X0 + 10, y + 12, 1.1);
    text(ctx, ellipsis(ctx, `${p.name}${p.city ? ', ' + p.city : ''}`, `500 32px ${SANS}`, TW - 40), X0 + 36, y + 8, { font: `500 32px ${SANS}`, color: C.ink });
    y += 52;
  }
  if (places.length) y += 16;
  for (const f of fs) {
    const room = Math.floor((TB + 8 - (y + 10)) / 42) + 1;   // сколько строк ещё влезает над подвалом
    if (room < 1) break;
    y = wrap(ctx, f, X0, y + 10, TW, 42, Math.min(3, room), `400 30px ${SANS}`, C.ink2) + 10;
  }
  // справа в колонтитуле — год: первая поездка или годы жизни; у «Хочу» — ничего
  const yr = co.status === 'wish' ? '' : hm && hm.from ? (hm.to === null ? `с ${hm.from}` : hmY) : (fy ? String(fy) : '');
  footer(ctx, yr, { perfLine: true });
  docFrame(ctx);
  return c;
}

// Паспорт города: фото города (или крупный спутниковый снимок местности), факты строкой.
export async function cityCard({ country: co, city: x, store, rings, photoBlob, photo, photosCount = 0 }) {
  await fontsReady();
  const { c, ctx } = base();
  const ys = x.years || [];
  const places = co.places.filter(p => p.city === x.name);
  // текстовый блок считаем заранее: карта (фото) доходит до текста — без пустой полосы между ними 
  const sts = [];
  if (ys.length) sts.push(['', ys.length > 1 ? `впервые в ${ys[0]}, поездок: ${ys.length}` : `впервые в ${ys[0]}`]);
  if (photosCount) sts.push([photosCount, 'фото']);
  if (places.length) sts.push([places.length, plural(places.length, 'место', 'места', 'мест')]);
  const pl = places.slice(0, 3);
  // v72 (qa-b п.2): длинное название («Франкфурт-на-Майне») не уходит за край: кегль 104 → 64, перенос и по дефису
  const tt = titleFit(ctx, x.name, W - 2 * X0, 104, 64, 2, SERIF);
  const blockH = 50 + tt.lines.length * tt.size + (sts.length ? 70 : 0) + (x.note ? 110 : 0) + pl.length * 52;
  const top = Math.max(760, Math.min(1100, TB - blockH - 60));   // v59: холст 1000×1520
  ctx.fillStyle = C.bg1; ctx.fillRect(0, 0, W, H);
  if (photoBlob) {
    await drawPhoto(ctx, photoBlob, (img) => {
      const s = Math.max(W / img.width, top / img.height);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, top); ctx.clip();
      ctx.drawImage(img, (W - img.width * s) / 2, Math.min(0, (top - img.height * s) / 3), img.width * s, img.height * s);
      ctx.restore();
    });
  } else {
    // крупно: около 2 000 км в кадре, город в центре
    const R = 3000, cy = Math.round(top * 0.48);
    const snap = photo ? photo(W, top, R, x.lon, x.lat, W / 2, cy) : null;
    if (snap) ctx.drawImage(snap, 0, 0);
    const cv = document.createElement('canvas');
    const g = new Globe(cv, { maxDpr: 1, decor: false, lon0: x.lon, lat0: x.lat });
    g.lo = rings; g.hi = rings; g.resize(W, top, W / 2, cy, R); g.k = 1;
    g.styles = mapStyles(store.all); g.selected = co.id; g.showLabels = false;
    if (snap) g.textured = 'day';
    g.pins = []; inBrand(() => g.render()); ctx.drawImage(cv, 0, 0); freeCanvas(snap, cv);
    cityDot(ctx, W / 2, cy, 13, 5);
    ctx.save(); ctx.font = `600 34px ${SANS}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(4, 5, 8,0.9)'; ctx.lineJoin = 'round';
    const lab = ellipsis(ctx, x.name, ctx.font, W / 2 - 30 - 40); ctx.font = `600 34px ${SANS}`;   // v72: подпись у пина — до края
    ctx.strokeText(lab, W / 2 + 30, cy + 12); ctx.fillStyle = C.ink; ctx.fillText(lab, W / 2 + 30, cy + 12); ctx.restore();
  }
  const g = ctx.createLinearGradient(0, top * 0.55, 0, top + 2);
  g.addColorStop(0, 'rgba(6, 7, 11,0)'); g.addColorStop(1, C.bg1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, top + 2);

  // текстовый блок прижат к подвалу
  let y = Math.max(top + 60, TB - blockH);
  text(ctx, `${flag(co.iso2)}  ${co.name}`, X0, y, { font: `500 36px ${SANS}`, color: C.ink2 });
  ctx.font = `600 ${tt.size}px ${SERIF}`; ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  { let by = y + 6 + tt.size; for (const ln of tt.lines) { ctx.fillText(ln, X0 - 2, by); by += tt.size; } y = by - 20; }
  if (sts.length) { factLine(ctx, sts, X0, y + 40, 36); y += 90; }
  if (x.note) y = wrap(ctx, `«${x.note}»`, X0, y + 20, W - 2 * X0, 46, 2, `italic 500 38px ${SERIF}`, C.ink) + 20;
  for (const p of pl) {
    if (y > TB - 10) break;
    placeDrop(ctx, X0 + 10, y + 12, 1.1);
    text(ctx, ellipsis(ctx, p.name, `500 32px ${SANS}`, W - 2 * X0 - 40), X0 + 36, y + 8, { font: `500 32px ${SANS}`, color: C.ink });
    y += 52;
  }
  footer(ctx, coordRu(x.lat, x.lon), { perfLine: true });
  docFrame(ctx);
  return c;
}

// ————— «Советы другу»: места города на спутниковой карте — карточка в стиле паспорта г2 (глянец Wallet) —————
// Те же размеры, что у паспорта: карточка 1000×1400 в сторис 1080×1920 или ленту 1080×1350.
function ellipsis(ctx, s, font, maxW) {
  ctx.font = font; if (ctx.measureText(s).width <= maxW) return s;
  let t = s; while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
  return t.trimEnd().replace(/[ ,.;:—-]+$/, '') + '…';
}
// раскладка списка: строка с заметкой выше; что не влезло — «и ещё N»
const ROW = (p) => (p.note ? 76 : 56);
function tipsRows(ps, avail) {
  const out = []; let used = 0;
  for (let i = 0; i < ps.length && i < 10; i++) {
    const hgt = ROW(ps[i]), rest = ps.length - i - 1;
    if (used + hgt + (rest ? 48 : 0) > avail && out.length) break;
    out.push(ps[i]); used += hgt;
  }
  return { rows: out, used, more: ps.length - out.length };
}
// пин с номером: номер в головке «капли» совпадает с номером в списке
function numDrop(ctx, x, y, n, s) {
  placeDrop(ctx, x, y, s);
  ctx.fillStyle = T.accent.base; ctx.beginPath(); ctx.arc(x, y - 18 * s, 4.2 * s, 0, 7); ctx.fill();
  ctx.fillStyle = PC.n0; ctx.font = `700 ${Math.round((n > 9 ? 10 : 12) * s)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(n), x, y - 17.6 * s); ctx.textBaseline = 'alphabetic';
}
// спутниковая карта вокруг мест; места, что лежат рядом, раскрываются веером с тонкой линией к своей точке
function tipsMap(ctx, { co, city, places, store, rings, photo, s, MH }) {
  const pts = places.map((p, i) => ({ p, i })).filter(o => o.p.lat != null);
  const tmp = new Globe(document.createElement('canvas'), { maxDpr: 1 });
  const fit = (pts.length ? tmp.fitFor([], pts.map(o => o.p)) : null) || { lon: city.lon, lat: city.lat, rad: 0.02 };
  // снимок Земли 4096 px: крупнее R ≈ 10 000 он превращается в пятна — дальше не приближаем, а раздвигаем пины
  const half = Math.min(PW / 2 - 150, MH / 2 - 150);
  const R = Math.max(4000, Math.min(10000, half / Math.sin(Math.max(fit.rad, 0.0005))));
  const cx = PW / 2, cy = MH / 2 + 40;
  const mw = Math.round(PW * s), mh = Math.round(MH * s);
  const snap = photo ? photo(mw, mh, R * s, fit.lon, fit.lat, cx * s, cy * s) : null;
  const cv = document.createElement('canvas');
  const g = new Globe(cv, { maxDpr: 1, decor: false, lon0: fit.lon, lat0: fit.lat });
  g.lo = rings; g.hi = rings; g.resize(mw, mh, cx * s, cy * s, R * s); g.k = 1;
  g.styles = mapStyles(store.all.filter(o => o.id !== co.id)); g.showLabels = false; g.noPins = true;
  if (snap) g.textured = 'day';
  inBrand(() => g.render());
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, PW, MH); ctx.clip();
  if (snap) ctx.drawImage(snap, 0, 0, PW, MH);
  ctx.drawImage(cv, 0, 0, PW, MH);
  freeCanvas(snap, cv);
  ctx.fillStyle = 'rgba(6, 7, 11,0.12)'; ctx.fillRect(0, 0, PW, MH);
  ctx.restore();
  // группы ближе 60 px — веер вокруг центра группы, порядок по направлению к своей точке
  const S = 2.2, groups = [];
  for (const o of pts) {
    const q = g.project(o.p.lon, o.p.lat); if (!q.visible) continue;
    o.x = q.x / s; o.y = q.y / s;
    const gr = groups.find(G => G.m.some(m => Math.hypot(m.x - o.x, m.y - o.y) < 60));
    if (gr) gr.m.push(o); else groups.push({ m: [o] });
  }
  const pins = [];
  for (const G of groups) {
    if (G.m.length === 1) { pins.push({ o: G.m[0], x: G.m[0].x, y: G.m[0].y }); continue; }
    const mx = G.m.reduce((a, o) => a + o.x, 0) / G.m.length, my = G.m.reduce((a, o) => a + o.y, 0) / G.m.length;
    const n = G.m.length, r = Math.max(100, n * 66 / (2 * Math.PI));
    const ord = G.m.map(o => ({ o, a: Math.atan2(o.y - my, o.x - mx) })).sort((a, b) => a.a - b.a);
    const a0 = ord[0].a;
    ord.forEach((e, k) => { const a = a0 + (k / n) * 2 * Math.PI; pins.push({ o: e.o, x: mx + r * Math.cos(a), y: my + 24 + r * Math.sin(a), fan: true }); });
  }
  ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(242, 244, 248,0.7)';
  for (const P of pins) if (P.fan) { ctx.beginPath(); ctx.moveTo(P.o.x, P.o.y); ctx.lineTo(P.x, P.y); ctx.stroke(); }
  for (const P of pins) if (P.fan) { ctx.fillStyle = PC.n0; ctx.beginPath(); ctx.arc(P.o.x, P.o.y, 5.5, 0, 7); ctx.fill(); ctx.fillStyle = T.accent.base; ctx.beginPath(); ctx.arc(P.o.x, P.o.y, 3.6, 0, 7); ctx.fill(); }
  ctx.restore();
  pins.sort((a, b) => a.y - b.y).forEach(P => numDrop(ctx, P.x, P.y, P.o.i + 1, S));
}
export async function tipsCard({ country: co, city, places, store, rings, photo = null, owner = '', format = 'story' }) {
  await fontsReady();
  const F = FORMATS[format] || FORMATS.story, s = F.cw / PW;
  const c = document.createElement('canvas'); c.width = F.w; c.height = F.h;
  const ctx = c.getContext('2d');
  if (!F.card) night(ctx, F.w, F.h, F.seed + 3);
  const ps = places.slice(0, 10);   // на карте и в списке — первые 10, номера совпадают
  // мест мало — карта больше; много — список получает место
  const probe = tipsRows(ps, 99999);
  const MH = Math.max(460, Math.min(880 + PEX, FOOT - 196 - 60 - probe.used));   // v42: карточка выше — запас уходит карте; v59: под списком — подвал
  const N = MH + 196;   // перфорация под названием города
  const { rows } = tipsRows(ps, FOOT - N - 60);
  const more = places.length - rows.length;
  const ch = F.cw * PH / PW, x0 = (F.w - F.cw) / 2, y0 = cardY(format, F, ch);
  SQ = !!F.card;
  ctx.save(); ctx.translate(x0, y0); ctx.scale(s, s);
  pshadow(ctx, N, !!F.card); ctx.save(); ctx.clip(cardPath(N), 'evenodd');
  let g = ctx.createLinearGradient(0, 0, 0, PH);
  g.addColorStop(0, '#1A2032'); g.addColorStop(0.42, PC.n1); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  try { tipsMap(ctx, { co, city, places: rows.length < ps.length ? ps.slice(0, rows.length) : ps, store, rings, photo, s, MH }); } catch (e) { console.warn(e); }
  // карта гаснет в ночь к названию города
  g = ctx.createLinearGradient(0, MH - 170, 0, MH + 30);
  g.addColorStop(0, 'rgba(14,16,22,0)'); g.addColorStop(0.6, 'rgba(14,16,22,0.8)'); g.addColorStop(1, 'rgba(14,16,22,0.97)');
  ctx.fillStyle = g; ctx.fillRect(0, MH - 170, PW, 200);
  g = ctx.createLinearGradient(0, MH + 30, 0, PH); g.addColorStop(0, 'rgba(14,16,22,0.97)'); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, MH + 30, PW, PH - MH - 30);
  // v59: «World» — в общем подвале внизу (как у карточек страны и города), «советует Имя» — справа в подвале
  g = ctx.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, 'rgba(14,16,22,0.35)'); g.addColorStop(1, 'rgba(14,16,22,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, PW, 160);
  // флаг и страна, название города антиквой, число мест
  ctx.save(); ctx.shadowColor = 'rgba(4,5,8,0.85)'; ctx.shadowBlur = 20;
  pt(ctx, `${flag(co.iso2)}  ${co.name}`, 64, MH - 12, `500 32px ${SANS}`, PC.ink2);
  let fs = 100; while (fs > 60 && pwidth(ctx, city.name, `600 ${fs}px ${SERIF}`) > PW - 128) fs -= 4;
  pt(ctx, ellipsis(ctx, city.name, `600 ${fs}px ${SERIF}`, PW - 128), 60, MH + 84, `600 ${fs}px ${SERIF}`, PC.ink);
  ctx.restore();
  const np = places.length;
  pt(ctx, `${np} ${plural(np, 'место, которое', 'места, которые', 'мест, которые')} стоит увидеть`, 64, MH + 138, `500 29px ${SANS}`, PC.sand);
  perf(ctx, N);
  // список: номер-капля, название, короткая заметка в одну строку
  let y = N + 26;
  rows.forEach((p, i) => {
    numDrop(ctx, 86, y + 46, i + 1, 1.45);
    pt(ctx, ellipsis(ctx, p.name, `600 34px ${SANS}`, PW - 190), 128, y + 38, `600 34px ${SANS}`, PC.ink);
    if (p.note) pt(ctx, ellipsis(ctx, p.note.replace(/\s+/g, ' '), `400 27px ${SANS}`, PW - 190), 128, y + 74, `400 27px ${SANS}`, PC.ink2);
    y += ROW(p);
  });
  if (more > 0) pt(ctx, `и ещё ${more} ${plural(more, 'место', 'места', 'мест')}`, 128, y + 34, `500 27px ${SANS}`, PC.ink3);
  const who = (owner || '').trim();
  footer(ctx, who ? ellipsis(ctx, `советует ${who}`, `500 28px ${SANS}`, 520) : '');
  gloss(ctx, N); ctx.restore();
  ctx.restore();
  SQ = false;
  return c;
}

// ————— «Итоги года» (v179, выбор Романа — d179 вариант B «Карта года»; раньше — шар и «+N», v166) —————
// Картинка просто фиксирует год: все страны года (новые ярче, повторные бледнее — без слов), города года, «≈ км». Не паспорт: плоская карта
// вместо шара, без неона, глянца, перфорации и фото профиля. acc — акцент пользователя (SWATCH: base — заливки, ink — текст)
const D2 = Math.PI / 180;
// «≈ 51 000 км»: до сотен — округление до 10, от 10 000 — до 100 (точность «≈», а не GPS)
const fmtK = (n) => { const q = n >= 10000 ? 100 : n >= 1000 ? 10 : 1; return (Math.round(n / q) * q).toLocaleString('ru-RU').replace(/[\s\u202F,]/g, '\u00A0'); };

const YB = { bg0: '#11141C', bg1: '#06070B', sea: '#0B0E15', land: '#1A1F2B', land2: '#252B39', grid: 'rgba(242,244,248,0.05)' };
function yrRows(stats) {   // страны года: новые — сверху (порядок stats.trips), у каждой — города этого года
  const pts = stats.allPts || stats.cities;
  return stats.trips.map(t => {
    const own = pts.filter(p => p.c === t.c);
    return { c: t.c, isNew: t.isNew, cities: [...new Set(own.filter(p => !p.cap).map(p => p.name))], pts: own };
  });
}
function yrNums(stats) {
  const n = stats.trips.length, k = stats.cityN, out = [[String(n), plural(n, 'страна', 'страны', 'стран')]];
  if (k) out.push([String(k), plural(k, 'город', 'города', 'городов')]);
  if (stats.km >= 100) out.push(['≈ ' + fmtK(stats.km), 'км']);
  return out;
}
function yrYearText(ctx, s, x, y, size, acc, align = 'left') {   // год: белый, книзу — в акцент
  const f = `700 ${size}px ${SANS}`, w = pwidth(ctx, s, f), x0 = align === 'center' ? x - w / 2 : x;
  const g = ctx.createLinearGradient(0, y - size * 0.75, 0, y); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, acc.ink);
  ctx.save(); if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.03}px`;
  ctx.font = f; ctx.fillStyle = g; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x0, y); ctx.restore();
}
function yrFoot(ctx, acc, y = PH - 58) {
  ctx.fillStyle = 'rgba(242,244,248,0.10)'; ctx.fillRect(X0, y - 62, PW - 2 * X0, 2);
  pt(ctx, 'World', X0, y, `600 52px ${SANS}`, acc.ink);
  pt(ctx, 'карта путешествий', PW - X0, y - 6, `500 26px ${SANS}`, PC.ink3, 'right');
}
function yrNumRow(ctx, nums, y, acc, { size = 84, x0 = X0, x1 = PW - X0 } = {}) {   // 3 числа колонками с подписью
  const w = (x1 - x0) / nums.length;
  nums.forEach(([v, l], i) => {
    const x = x0 + i * w;
    if (i) { ctx.fillStyle = 'rgba(242,244,248,0.12)'; ctx.fillRect(x - 1, y - size * 0.8, 2, size * 0.8 + 52); }
    const pad = i ? 28 : 0, f = (s) => `700 ${s}px ${SANS}`;
    let s = size; while (s > 40 && pwidth(ctx, v, f(s)) > w - pad - 12) s -= 4;
    pt(ctx, v, x + pad, y, f(s), i ? PC.ink : acc.ink);
    pt(ctx, l, x + pad, y + 48, `500 30px ${SANS}`, PC.ink2);
  });
}
function yrFlag(ctx, iso2, x, y, size) {   // флаг, левый край — x, середина по вертикали — y
  ctx.font = `${size}px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(flag(iso2), x, y); const w = ctx.measureText(flag(iso2)).width; ctx.textBaseline = 'alphabetic'; return w;
}
const yrN = (n, a, b, c) => `${n} ${plural(n, a, b, c)}`;
// плоская карта года (равнопромежуточная с поправкой на широту): видна вся «география года»
function yrMap(ctx, { stats, store, rings, acc, x, y, w, h }) {
  const rows = yrRows(stats), pts = rows.flatMap(r => r.pts), home = stats.home;
  const all = [...pts, ...(home ? [home] : [])];
  let lo0 = Math.min(...all.map(p => p.lon)), lo1 = Math.max(...all.map(p => p.lon)), la0 = Math.min(...all.map(p => p.lat)), la1 = Math.max(...all.map(p => p.lat));
  const midLa = Math.max(-60, Math.min(60, (la0 + la1) / 2)), cs = Math.cos(midLa * D2) * 0.85 + 0.15;
  let dLo = Math.max(40, (lo1 - lo0) * 1.3 + 16), dLa = Math.max(22, (la1 - la0) * 1.3 + 12);
  const k = Math.min(w / (dLo * cs), h / dLa) * 1; dLo = w / (k * cs); dLa = h / k;
  const cLo = (lo0 + lo1) / 2, cLa = Math.max(-90 + dLa / 2, Math.min(84 - dLa / 2, (la0 + la1) / 2));
  const X = (lon) => x + w / 2 + (lon - cLo) * k * cs, Y = (lat) => y + h / 2 - (lat - cLa) * k;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = YB.grid; ctx.lineWidth = 1.5;   // сетка меридианов и параллелей каждые 15°
  for (let l = -180; l <= 180; l += 15) { ctx.beginPath(); ctx.moveTo(X(l), y); ctx.lineTo(X(l), y + h); ctx.stroke(); }
  for (let l = -75; l <= 75; l += 15) { ctx.beginPath(); ctx.moveTo(x, Y(l)); ctx.lineTo(x + w, Y(l)); ctx.stroke(); }
  const yr = new Map(rows.map(r => [r.c.id, r.isNew])), mine = new Set(store.counted.map(c => c.id));
  if (rings) for (const [id, rs] of rings) {
    const st = yr.has(id) ? (yr.get(id) ? trgba(acc.base, 0.95) : trgba(acc.base, 0.5)) : mine.has(id) ? YB.land2 : YB.land;
    ctx.fillStyle = st; ctx.beginPath();
    for (const r of rs) for (const off of (r.wrap || cLo > 120 ? [0, -360] : [0])) {
      const f = r.flat; for (let i = 0; i < r.n; i++) { const px = X(f[2 * i] + off), py = Y(f[2 * i + 1]); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath();
    }
    ctx.fill();
    if (yr.has(id)) { ctx.strokeStyle = trgba(acc.ink, 0.9); ctx.lineWidth = 1.2; ctx.stroke(); }
  }
  // перелёты «из дома»: дуга вверх, новые — сплошные, возвращения — пунктир (дат внутри года нет — порядок не выдумываем)
  if (home) {
    const hx = X(home.lon), hy = Y(home.lat);
    for (const r of [...rows].reverse()) {
      const p = r.pts.reduce((m, q) => (!m || Math.abs(q.lon - home.lon) + Math.abs(q.lat - home.lat) > Math.abs(m.lon - home.lon) + Math.abs(m.lat - home.lat) ? q : m), null);
      if (!p) continue;
      const bx = X(p.lon), by = Y(p.lat), d = Math.hypot(bx - hx, by - hy); if (d < 6) continue;
      const mx = (hx + bx) / 2, my = (hy + by) / 2 - Math.min(160, d * 0.28);
      for (const [lw, col, dash] of [[7, 'rgba(6,7,11,0.6)', []], [r.isNew ? 3.5 : 2.6, r.isNew ? '#FFFFFF' : 'rgba(242,244,248,0.7)', r.isNew ? [] : [10, 9]]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.setLineDash(dash); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
      }
      ctx.setLineDash([]);
    }
  }
  for (const p of pts) { ctx.fillStyle = '#06070B'; ctx.beginPath(); ctx.arc(X(p.lon), Y(p.lat), 7, 0, 7); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(X(p.lon), Y(p.lat), 4.5, 0, 7); ctx.fill(); }
  if (home) { const hx = X(home.lon), hy = Y(home.lat); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(hx, hy, 11, 0, 7); ctx.fill(); ctx.fillStyle = acc.base; ctx.beginPath(); ctx.arc(hx, hy, 7, 0, 7); ctx.fill(); }
  ctx.restore();
}
// строки названия: перенос по пробелам и после дефиса («Южно-/Африканская Республика»); не влезает в maxLines — null
function yrLines(ctx, s, maxW, font, maxLines = 2) {
  ctx.font = font;
  const toks = s.split(/(?<=-)|\s+/).filter(Boolean), out = [];
  let line = '';
  for (const t of toks) {
    const test = !line ? t : line.endsWith('-') ? line + t : line + ' ' + t;
    if (ctx.measureText(test).width <= maxW) { line = test; continue; }
    if (!line || ctx.measureText(t).width > maxW) return null;
    out.push(line); line = t;
  }
  if (line) out.push(line);
  return out.length <= maxLines ? out : null;
}
// города года под страной — одной строкой; не влезают все — «Рим, Милан и ещё 2»
function yrCities(ctx, cs, maxW, font) {
  ctx.font = font;
  for (let k = cs.length; k >= 1; k--) {
    const s = cs.slice(0, k).join(', ') + (k < cs.length ? ` и ещё ${cs.length - k}` : '');
    if (ctx.measureText(s).width <= maxW) return s;
  }
  return cs.length > 1 ? `${cs.length} ${plural(cs.length, 'город', 'города', 'городов')}` : ellipsis(ctx, cs[0], font, maxW);
}
// v181 (выбор Романа — d180 вариант A): без слова «впервые» — новые страны отличаются только заливкой (ярче) и дугой
// (сплошная), повторные — бледнее и пунктиром. Раскладка по числу стран (1…20): мало — крупно в одну колонку, много —
// карта ниже, сетка шире. Названия не мельче 30 px на холсте 1000 px
const YR_TIERS = [   // max — до скольких стран; name/cit — кегль названия и городов; cl — строк городов; num — кегль чисел; year — кегль года
  { max: 1, cols: 1, name: 76, cit: 40, cl: 3, num: 88, year: 210 },
  { max: 3, cols: 1, name: 56, cit: 34, cl: 2, num: 84, year: 210 },
  { max: 6, cols: 2, name: 44, cit: 31, cl: 1, num: 80, year: 200 },
  { max: 12, cols: 2, name: 38, cit: 30, cl: 1, num: 72, year: 180 },
  { max: 1e9, cols: 3, name: 32, cit: 0, cl: 0, num: 64, year: 160 },
];
// название в 1–2 строки; короткий хвост через дефис не отрываем («Сейшельские о-ва», а не «о-/ва»)
function yrName(ctx, s, maxW, font) {
  const ls = yrLines(ctx, s.replace(/(?<=(?:^|[\s-])[^\s-]{1,3})-|-(?=[^\s-]{1,3}(?:$|[\s-]))/g, '‑'), maxW, font, 2);
  return ls && ls.map(l => l.replace(/‑/g, '-'));
}
// города в несколько строк: «Рим, Милан, Турин» → не влезло — «Рим, Милан и ещё 3»
function yrCityLines(ctx, cs, maxW, font, maxLines) {
  if (maxLines <= 1) return [yrCities(ctx, cs, maxW, font)];
  for (let k = cs.length; k >= 1; k--) {
    const s = cs.slice(0, k).join(', ') + (k < cs.length ? ` и ещё ${cs.length - k}` : '');
    const ls = yrLines(ctx, s.replace(/-/g, '‑'), maxW, font, maxLines);   // города не рвём по дефису
    if (ls) return ls.map(l => l.replace(/‑/g, '-'));
  }
  return [yrCities(ctx, cs, maxW, font)];
}
function yrLayout(ctx, rows, W_, maxH, t) {
  const tries = [];
  // сначала — с городами (название не мельче name−6), потом без городов, потом шире сетка
  if (t.cit) for (let s = t.name; s >= Math.max(30, t.name - 6); s -= 2) tries.push([t.cols, s, Math.max(28, Math.min(t.cit, Math.round(s * 0.8))), t.cl]);
  for (let s = t.name; s >= 30; s -= 2) tries.push([t.cols, s, 0, 0]);
  if (t.cols < 3) tries.push([3, 32, 0, 0], [3, 30, 0, 0]); else tries.push([2, 34, 0, 0], [2, 32, 0, 0], [2, 30, 0, 0]);
  for (const [cols, nameS, citS, cl] of tries) {
    const cw = W_ / cols, fd = Math.round(nameS * 1.25), fw = fd + Math.round(nameS * 0.42), avail = cw - fw - (cols > 1 ? 22 : 0);
    const nf = `700 ${nameS}px ${SANS}`, cf = `500 ${citS}px ${SANS}`;
    const cells = []; let bad = false;
    for (const r of rows) {
      const lines = yrName(ctx, r.c.name, avail, nf); if (!lines) { bad = true; break; }
      const cs = citS && r.cities.length ? yrCityLines(ctx, r.cities, avail, cf, cl) : [];
      cells.push({ r, lines, cs, h: lines.length * nameS * 1.16 + (cs.length ? 8 + cs.length * citS * 1.36 : 0) });
    }
    if (bad) continue;
    const gap = Math.round(nameS * (cols === 1 ? 0.7 : 0.62)), rowsH = [];
    for (let i = 0; i < cells.length; i += cols) rowsH.push(Math.max(...cells.slice(i, i + cols).map(c => c.h)) + gap);
    const h = rowsH.reduce((a, b) => a + b, 0) - gap;
    if (h <= maxH) return { cells, cols, nameS, citS, fd, fw, cw, rowsH, h };
  }
  // крайний случай (больше 20 стран): 3 колонки по 30 px, лишние — «и ещё N стран»
  const cols = 3, nameS = 30, fd = 38, fw = fd + 13, cw = W_ / cols, rowH = nameS * 1.16 + 18, per = Math.max(1, Math.floor((maxH + 18) / rowH)) * cols;
  const nf = `700 ${nameS}px ${SANS}`, cells = rows.slice(0, rows.length > per ? per - 1 : per).map(r => ({ r, lines: [ellipsis(ctx, r.c.name, nf, cw - fw - 22)], cs: [] }));
  if (rows.length > cells.length) cells.push({ more: rows.length - cells.length });
  const rowsH = []; for (let i = 0; i < cells.length; i += cols) rowsH.push(rowH);
  return { cells, cols, nameS, citS: 0, fd, fw, cw, rowsH, h: rowsH.reduce((a, b) => a + b, 0) - 18 };
}
function yrGrid(ctx, L, { top, x0 = X0 }) {
  const { cells, cols, nameS, citS, fd, fw, cw, rowsH } = L;
  let y = top;
  rowsH.forEach((rh, ri) => {
    cells.slice(ri * cols, ri * cols + cols).forEach((c, k) => {
      const x = x0 + k * cw, ny = y + nameS * 0.86;
      if (c.more) { pt(ctx, `и ещё ${yrN(c.more, 'страна', 'страны', 'стран')}`, x, ny, `500 ${nameS}px ${SANS}`, PC.ink2); return; }
      yrFlag(ctx, c.r.c.iso2, x, ny - nameS * 0.34, Math.round(fd * 0.92));
      c.lines.forEach((l, i) => pt(ctx, l, x + fw, ny + i * nameS * 1.16, `700 ${nameS}px ${SANS}`, PC.ink));
      const cy = ny + (c.lines.length - 1) * nameS * 1.16 + 8 + citS * 1.36;
      c.cs.forEach((l, i) => pt(ctx, l, x + fw, cy + i * citS * 1.36, `500 ${citS}px ${SANS}`, PC.ink2));
    });
    y += rh;
  });
}
// «Итоги года» 1000×1520: большой год (своя полоса, без подписи), под ним во всю ширину плоская карта — целиком,
// без вуалей сверху и снизу; ниже на сплошном фоне — три числа и сетка стран с городами
export async function yearCard({ stats, store, rings, acc }) {
  await fontsReady();
  const rows = yrRows(stats), N = rows.length, t = YR_TIERS.find(q => N <= q.max);
  const c = document.createElement('canvas'); c.width = PW; c.height = PH; const ctx = c.getContext('2d');
  ctx.fillStyle = YB.bg1; ctx.fillRect(0, 0, PW, PH);   // сплошной фон
  let g = ctx.createRadialGradient(PW * 0.2, -200, 20, PW * 0.2, -200, 760); g.addColorStop(0, trgba(acc.base, 0.16)); g.addColorStop(1, trgba(acc.base, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);   // едва заметный свет акцента за годом (карта и текст — на своём фоне)
  const yb = 58 + Math.round(t.year * 0.74);   // базовая линия года: верх цифр ≈ 58 px от края
  yrYearText(ctx, String(stats.year), X0 - 8, yb, t.year, acc);
  const L = yrLayout(ctx, rows, PW - 2 * X0, N <= 3 ? 430 : N <= 6 ? 470 : 560, t);
  const gridTop = 1352 - L.h, numY = gridTop - 110, mapY = yb + 40, mapB = numY - Math.round(t.num * 0.78) - 44;
  ctx.fillStyle = YB.bg1; ctx.fillRect(0, mapY, PW, PH - mapY);   // под годом — ровная ночь, без света акцента
  ctx.fillStyle = YB.sea; ctx.fillRect(0, mapY, PW, mapB - mapY);   // карта — чёткая полоса во всю ширину
  try { yrMap(ctx, { stats, store, rings, acc, x: 0, y: mapY, w: PW, h: mapB - mapY }); } catch (e) { console.warn(e); }
  yrNumRow(ctx, yrNums(stats), numY, acc, { size: t.num });
  yrGrid(ctx, L, { top: gridTop });
  yrFoot(ctx, acc);
  return c;
}
