// Карточки для «Поделиться»: паспорт, страна, город и «Советы другу».
// v59 (решение Романа, вопрос 5 Б): все четыре — одно семейство по образцу паспорта: холст 1000×1520 «документ в рамке»
// (кромка-пластик, глянец, перфорация), без прозрачных полей (Telegram заливает прозрачность белым — v42).
// Страна, город и «Советы» — с общим подвалом: линия, янтарное «World» антиквой слева, справа год / координаты / кто советует.
import { Globe, toVec, cityDot as cityDot0, placeDrop as placeDrop0, placeCluster, inBrand } from './globe.js';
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
// ——— v184: общее у паспорта и «Итогов года» (Роман: «паспорт и итоги в одном формате — только на одном шар, на другом карта,
// но тона и карточки одинаковые»): фон, тона карты и шара, крупное число, подвал, кромка. acc — акцент { base, ink }
const D2 = Math.PI / 180;
const MAPT = { bg: '#06070B', sea: '#0B0E15', land: '#1A1F2B', land2: '#252B39', edge: 'rgba(242,244,248,0.07)', grid: 'rgba(242,244,248,0.05)' };
const ownFill = (acc, a = 0.95) => trgba(acc.base, a), ownEdge = (acc) => trgba(acc.ink, 0.9);
const HERO = 180;              // кегль крупного числа паспорта («34»); год в «Итогах» — 160…210 по числу стран
const FOOT_LINE = PH - 120;    // линия подвала
// фон: ровная ночь и едва заметный свет акцента сверху слева
function cardBg(ctx, acc) {
  ctx.fillStyle = MAPT.bg; ctx.fillRect(0, 0, PW, PH);
  const g = ctx.createRadialGradient(PW * 0.2, -200, 20, PW * 0.2, -200, 760); g.addColorStop(0, trgba(acc.base, 0.16)); g.addColorStop(1, trgba(acc.base, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
}
// крупное число (год «Итогов», «34» паспорта): белое, книзу — в акцент; возвращает ширину
function heroText(ctx, s, x, y, size, acc, align = 'left') {
  ctx.save(); if ('letterSpacing' in ctx) ctx.letterSpacing = `${-size * 0.03}px`;
  ctx.font = `700 ${size}px ${SANS}`; const w = ctx.measureText(s).width, x0 = align === 'center' ? x - w / 2 : x;
  // v186 (Роман): одним светлым цветом, без перехода в акцент
  ctx.fillStyle = '#F2F4F8'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillText(s, x0, y); ctx.restore();
  return w;
}
// подвал: линия, «World» акцентом слева, «карта путешествий» справа
function cardFoot(ctx, acc, y = PH - 58) {
  ctx.fillStyle = 'rgba(242,244,248,0.10)'; ctx.fillRect(X0, y - 62, PW - 2 * X0, 2);
  pt(ctx, 'World', X0, y, `600 52px ${SANS}`, acc.ink);
  pt(ctx, 'карта путешествий', PW - X0, y - 6, `500 26px ${SANS}`, PC.ink3, 'right');
}
// кромка карточки: тонкая фактура, края чуть темнее, скруглённый край пластика внутри холста
function cardEdge(ctx) {
  ctx.save(); ctx.globalAlpha = 0.04; ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat'); ctx.fillRect(0, 0, PW, PH); ctx.restore();
  let g = ctx.createRadialGradient(PW / 2, PH * 0.42, PW * 0.5, PW / 2, PH * 0.5, PH * 0.8);
  g.addColorStop(0, 'rgba(4,5,8,0)'); g.addColorStop(1, 'rgba(4,5,8,0.16)'); ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  g = ctx.createLinearGradient(0, 0, 0, PH); g.addColorStop(0, 'rgba(255,255,255,0.34)'); g.addColorStop(0.12, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0.06)');
  const p = new Path2D(), i = 14; if (p.roundRect) p.roundRect(i, i, PW - 2 * i, PH - 2 * i, PRAD - 10); else p.rect(i, i, PW - 2 * i, PH - 2 * i);
  ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.stroke(p);
}
// ——— v184: паспорт — снова ШАР (Роман: «шар земной в тонах этой карты; если есть США — просто дугу в сторону США по шару, всю страну не показывать;
// названий стран не писать, флаги — как было»). Шар — векторный, ортографический, тем же «материалом», что карта «Итогов года» (MAPT):
// тёмный океан, серая суша, свои страны — акцентом, тонкие границы, лёгкая сетка, мягкий ореол по краю; без снимка Земли.
// Место и размер шара — как у шар-паспорта v182; ракурс — дом ближе к середине, как можно больше столиц в кадре.
// Дуги из дома — «неон» v172 (подложка, свечение, линия, светлая сердцевина); страна за краем шара — дуга низко по шару в её сторону,
// гаснет у края. Раскладка: шапка (фото в неоновом круге; v185 — без годов), шар, «34 страны» с фактами, корешок с флагами, общий подвал (cardFoot).
const PGR = 575, PGX = 500, PGY = 710 + PEX * 0.55;   // радиус и центр шара на холсте 1000×1520 — как v170–v182
// флаги сеткой с центровкой неполного ряда (корешок v63–v182)
function pflags(ctx, list, cx, top, cols, cell) {
  let fs = Math.round(cell * 0.8); ctx.font = `${fs}px ${SANS}`;
  const wRef = ctx.measureText(flag('FR')).width || fs; fs = Math.floor(fs * Math.min(1, (cell * 0.86) / wRef));
  ctx.font = `${fs}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  const rows = Math.ceil(list.length / cols);
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(cols, list.length - r * cols), x0 = cx - inRow * cell / 2;
    for (let i = 0; i < inRow; i++) ctx.fillText(flag(list[r * cols + i]), x0 + (i + 0.5) * cell, top + (r + 0.5) * cell);
  }
  ctx.textBaseline = 'alphabetic';
  return rows * cell;
}
// сетка флагов по их числу: до трёх рядов, много стран — ячейка мельче
function flagCells(n, maxW, maxH) {
  let cell = 76;
  while (cell > 26) { const cols = Math.max(1, Math.floor(maxW / cell)), rows = Math.ceil(n / cols); if (rows * cell <= maxH) break; cell -= 1; }
  const cols = Math.max(1, Math.floor(maxW / cell));
  return { cols, cell, rows: Math.ceil(n / cols) };
}
// поворот «мир → вид» (как Globe.view)
function viewAt(lon0, lat0) {
  const l = lon0 * D2, p = lat0 * D2, c0 = Math.cos(l), s0 = Math.sin(l), cp = Math.cos(p), sp = Math.sin(p);
  return (X, Y, Z) => { const W = X * c0 + Y * s0; return [Y * c0 - X * s0, cp * Z - sp * W, sp * Z + cp * W]; };
}
// дуга — большой круг, приподнятый над Землёй (v166): близкие страны — низкие короткие дуги, дальние — высокие
const arcGeo = (a, b) => {
  const om = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  let nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0];
  const nl = Math.hypot(nx, ny, nz) || 1;
  return { om, n: [nx / nl, ny / nl, nz / nl] };
};
// точки дуги [x, y, скрыта]; low — страна за краем шара: дуга низко над шаром и обрывается, не доходя до горизонта и до боковых краёв карточки (шар шире неё)
function arcPts(a, b, view, geo, low = false) {
  const { om } = geo, so = Math.sin(om) || 1;
  const N = Math.max(24, Math.round(om * 60)), f = Math.min(om, 1.7) / 1.7;
  const hmax = low ? 0.03 : 0.012 + 0.2 * Math.pow(f, 1.25), out = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so, L = 1 + hmax * Math.sin(Math.PI * t);
    let X = a[0] * k1 + b[0] * k2, Y = a[1] * k1 + b[1] * k2, Z = a[2] * k1 + b[2] * k2;
    const l = Math.hypot(X, Y, Z) || 1, q = view(X / l, Y / l, Z / l), x = q[0] * L, y = q[1] * L;
    out.push([x, y, low ? q[2] < 0.1 || x * x + y * y > 0.96 || Math.abs(x) > 0.8 : x * x + y * y < 1 && q[2] < 0]);
  }
  return out;
}
// сетка шара: меридианы и параллели через 15°, только видимая сторона
function gratPath(g, R, cx, cy) {
  const p = new Path2D(), line = (pts) => { let on = false; for (const [lo, la] of pts) { const q = g.project(lo, la); if (q.z < 0) { on = false; continue; } const x = cx + R * (q.x - g.cx) / g.R, y = cy + R * (q.y - g.cy) / g.R; if (on) p.lineTo(x, y); else p.moveTo(x, y); on = true; } };
  for (let lo = -180; lo < 180; lo += 15) { const pts = []; for (let la = -90; la <= 90; la += 2) pts.push([lo, la]); line(pts); }
  for (let la = -75; la <= 75; la += 15) { const pts = []; for (let lo = -180; lo <= 180; lo += 2) pts.push([lo, la]); line(pts); }
  return p;
}
// шар: ореол, океан, сетка, суша, свои страны, затенение к краю, тонкий контур
// мягкий ореол шара цветом акцента — «небо» над шаром паспорта; v188: тот же ореол — над картой «Итогов года»
function passHalo(ctx, acc, gx = PGX, gy = PGY, gR = PGR) {
  const gr = ctx.createRadialGradient(gx, gy, gR * 0.96, gx, gy, gR * 1.16);
  gr.addColorStop(0, trgba(acc.base, 0.30)); gr.addColorStop(0.3, trgba(acc.base, 0.10)); gr.addColorStop(1, trgba(acc.base, 0));
  // только кольцо снаружи шара: внутри радиуса 0,96 градиент залил бы всё цветом первой точки (у паспорта там шар, у «Итогов» — карта)
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(gx, gy, gR * 1.16, 0, 7); ctx.arc(gx, gy, gR * 0.96, 0, 7, true); ctx.fill('evenodd');
}
function passGlobe(ctx, d, gx, gy, gR, acc) {
  const g = new Globe(document.createElement('canvas'), { maxDpr: 1, decor: false, lon0: d.lon, lat0: d.lat });
  g.resize(1, 1, 0, 0, 1); g.frame();
  passHalo(ctx, acc, gx, gy, gR);
  let gr;
  ctx.save(); ctx.beginPath(); ctx.arc(gx, gy, gR, 0, 7); ctx.clip();
  ctx.fillStyle = MAPT.sea; ctx.fillRect(gx - gR, gy - gR, 2 * gR, 2 * gR);
  ctx.strokeStyle = MAPT.grid; ctx.lineWidth = 1.5; ctx.stroke(gratPath(g, gR, gx, gy));
  const mine = new Set(d.ids), land = new Path2D(), own = new Path2D();
  if (d.rings) for (const [id, rs] of d.rings) for (const r of rs) g.ringPath(mine.has(id) ? own : land, r, gR, gx, gy);
  ctx.lineJoin = 'round';
  ctx.fillStyle = MAPT.land; ctx.fill(land); ctx.strokeStyle = MAPT.edge; ctx.lineWidth = 1; ctx.stroke(land);
  ctx.fillStyle = ownFill(acc); ctx.fill(own); ctx.strokeStyle = ownEdge(acc); ctx.lineWidth = 1.2; ctx.stroke(own);
  gr = ctx.createRadialGradient(gx - gR * 0.25, gy - gR * 0.3, gR * 0.35, gx, gy, gR);   // объём: к краю чуть темнее
  gr.addColorStop(0, 'rgba(6,7,11,0)'); gr.addColorStop(0.75, 'rgba(6,7,11,0.12)'); gr.addColorStop(1, 'rgba(6,7,11,0.5)');
  ctx.fillStyle = gr; ctx.fillRect(gx - gR, gy - gR, 2 * gR, 2 * gR);
  ctx.restore();
  ctx.strokeStyle = trgba(acc.ink, 0.35); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(gx, gy, gR, 0, 7); ctx.stroke();   // контур шара
}
// дуги, пины столиц и дом поверх шара; дуга к стране за краем — только видимый кусок, конец гаснет (градиент вдоль хвоста)
function passRoutes(ctx, d, gx, gy, gR) {
  const P = (q) => [gx + gR * q[0], gy - gR * q[1]], hp = d.homeXY ? P(d.homeXY) : null;
  const segs = [], fades = [];
  for (const a of d.arcs) {
    let cur = null;
    for (const q of a.pts) {
      if (q[2]) { if (a.low && cur) break; cur = null; continue; }
      if (!cur) (a.low ? fades : segs).push(cur = []);
      cur.push(P(q));
    }
  }
  const path = (s) => { ctx.beginPath(); ctx.moveTo(s[0][0], s[0][1]); for (let i = 1; i < s.length; i++) ctx.lineTo(s[i][0], s[i][1]); };
  const LAYERS = [[6, '#060A18', 0.45], [22, d.route, 0.14], [11, d.route, 0.35], [4, d.route, 1], [1.6, '#FFFFFF', 0.85]];
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, col, a] of LAYERS) {
    ctx.lineWidth = w;
    ctx.globalAlpha = a; ctx.strokeStyle = col; for (const s of segs) if (s.length > 1) { path(s); ctx.stroke(); }
    ctx.globalAlpha = 1;
    for (const s of fades) {
      if (s.length < 3) continue;
      const p0 = s[Math.floor(s.length * 0.3)], p1 = s[s.length - 1], gr = ctx.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
      gr.addColorStop(0, trgba(col, a)); gr.addColorStop(0.55, trgba(col, a * 0.3)); gr.addColorStop(1, trgba(col, 0));
      ctx.strokeStyle = gr; ctx.lineCap = 'butt'; path(s); ctx.stroke(); ctx.lineCap = 'round';
    }
  }
  ctx.globalAlpha = 1;
  for (const q of d.pins) { const [x, y] = P(q); cityDot(ctx, x, y, 4, 1.8); }
  if (hp) {   // дом — точка отправления дуг: белый пин в кайме цвета маршрутов
    const [x, y] = hp;
    ctx.beginPath(); ctx.arc(x, y, 15, 0, 7); ctx.fillStyle = 'rgba(6,10,24,0.6)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fillStyle = d.route; ctx.fill();
  }
  ctx.restore();
}
// фото профиля в неоновом круге (v173: рамка цветом дуг со свечением); нет фото — «World». v96: имени на картинке нет
function passAvatar(ctx, d, ACX, ACY, AR, acc) {
  if (!d.avatar) { pt(ctx, 'World', ACX - AR - 2, ACY + 28, `600 88px ${SERIF}`, acc.ink); return; }
  const im = d.avatar, k = Math.max(2 * AR / im.width, 2 * AR / im.height);
  ctx.save(); ctx.beginPath(); ctx.arc(ACX, ACY, AR, 0, 7); ctx.clip();
  ctx.fillStyle = T.surface.raised; ctx.fillRect(ACX - AR, ACY - AR, 2 * AR, 2 * AR);
  ctx.drawImage(im, ACX - im.width * k / 2, ACY - im.height * k / 2, im.width * k, im.height * k); ctx.restore();
  ctx.save(); const ring = (w, col, a) => { ctx.globalAlpha = a; ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(ACX, ACY, AR + 6, 0, 7); ctx.stroke(); };
  ring(22, d.route, 0.14); ring(11, d.route, 0.35); ring(5, d.route, 1); ring(1.8, 'rgba(255,255,255,0.85)', 1); ctx.restore();
}
// раскладка паспорта; N — перфорация над корешком с флагами
function passLayout(n) {
  const fc = flagCells(n, PW - 82, 3 * 72), FB = FOOT_LINE - 24, N = Math.min(1300, FB - fc.rows * fc.cell - 22);
  // v187 (Роман: «освободить шар»): «34 страны» и строка фактов — почти у перфорации: низ строки фактов (выносные ~5 px под
  // её базовой линией numY − 2) в ~32 px от пунктира; затухание дуг и «ночь» под числом считаются от numY и едут вместе с текстом
  return { fc, N, numY: N - 37 };
}
function passCard(ctx, d, soft, acc) {
  const { fc, N, numY } = passLayout(d.flags.length);
  pshadow(ctx, N, soft); ctx.save(); ctx.clip(cardPath(N), 'evenodd');
  cardBg(ctx, acc);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, PW, N); ctx.clip();
  try {
    passGlobe(ctx, d, PGX, PGY, PGR, acc);
    // v185 (Роман: «дуга к Сейшелам мешает тексту»): дуги и точки рисуем на отдельном слое и стираем его над строкой «34 страны» —
    // сверху мягкое затухание 80 px, ниже — ничего, чтобы между числом и словом не проходила ни одна линия
    const rc = document.createElement('canvas'); rc.width = PW; rc.height = N;
    const rx = rc.getContext('2d'); passRoutes(rx, d, PGX, PGY, PGR);
    const zt = numY - HERO * 0.75 - 30, eg = rx.createLinearGradient(0, zt - 80, 0, zt);
    eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,1)');
    rx.globalCompositeOperation = 'destination-out'; rx.fillStyle = eg; rx.fillRect(0, zt - 80, PW, 80);
    rx.fillStyle = '#000'; rx.fillRect(0, zt, PW, N - zt);
    ctx.drawImage(rc, 0, 0); rc.width = rc.height = 0;
  } catch (e) { console.warn(e); }
  ctx.restore();
  // шар гаснет в ночь под числом
  let g = ctx.createLinearGradient(0, numY - 230, 0, N);
  g.addColorStop(0, 'rgba(6,7,11,0)'); g.addColorStop(0.5, 'rgba(6,7,11,0.72)'); g.addColorStop(1, 'rgba(6,7,11,0.96)');
  ctx.fillStyle = g; ctx.fillRect(0, numY - 230, PW, N - numY + 230);
  // шапка: фото слева (v185: годы справа убраны — Роман)
  const AY = 118; passAvatar(ctx, d, 64 + 62, AY, 62, acc);
  // «34 страны»: число как год в «Итогах» (heroText), справа — слово сверху и факты снизу
  const ns = String(d.n), ws = plural(d.n, 'страна', 'страны', 'стран'), wF = `500 52px ${SANS}`;
  ctx.save(); ctx.shadowColor = 'rgba(4,5,8,0.85)'; ctx.shadowBlur = 24;
  const nw = heroText(ctx, ns, X0 - 8, numY, HERO, acc), tx = X0 - 8 + nw + 26;
  pt(ctx, ws, tx, numY - 56, wF, PC.ink2);
  if (d.facts.length) {
    let f = 32, w; do { w = d.facts.reduce((s, [v, l], i) => s + pwidth(ctx, (i ? ' · ' : '') + v + ' ', `600 ${f}px ${SANS}`) + pwidth(ctx, l, `500 ${f}px ${SANS}`), 0); } while (tx + w > PW - X0 + 8 && --f > 22);
    pfacts(ctx, d.facts, tx + w / 2, numY - 2, f);
  }
  ctx.restore();
  // корешок: перфорация и флаги рядами (без названий), ниже — общий подвал
  g = ctx.createLinearGradient(0, N, 0, PH); g.addColorStop(0, '#0F1118'); g.addColorStop(1, MAPT.bg);
  ctx.fillStyle = g; ctx.fillRect(0, N, PW, PH - N);
  perf(ctx, N);
  pflags(ctx, d.flags, PW / 2, N + 22, fc.cols, fc.cell);
  cardFoot(ctx, acc);
  cardEdge(ctx); ctx.restore();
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

// v163/v184: паспорт — точка страны = столица, дуги из дома; раскладка — passCard
// caps — data/capitals.json (iso2 → [широта, долгота]); route — цвет дуг (как маршруты на глобусе); acc — акцент (как у «Итогов года»)
export async function passportCard({ store, rings, format = 'story', avatar = null, route = null, caps = {}, acc = null }) {
  await fontsReady();
  acc = acc || { base: T.accent.base, ink: T.accent.ink };
  const F = FORMATS[format] || FORMATS.story;
  const c = document.createElement('canvas'); c.width = F.w; c.height = F.h;
  const ctx = c.getContext('2d');
  const cs = store.counted || store.countries, n = cs.length, cities = store.cityCount, cont = store.continentsVisited, pct = store.worldPercent;
  // точка страны — столица (data/capitals.json); нет координат столицы — первый город, нет городов — центр контура
  const capOf = (co) => { const v = caps[co.iso2]; return Array.isArray(v) && v.length === 2 ? { lat: v[0], lon: v[1] } : co.cities[0] || contour(rings?.get?.(co.id) || []); };
  const ends = cs.map(capOf).filter(p => p && Number.isFinite(p.lon) && Number.isFinite(p.lat));
  const ordered = [...cs].sort((a, b) =>
    (CONT_ORDER.indexOf(a.continent) - CONT_ORDER.indexOf(b.continent)) ||
    ((firstYear(a) || 9999) - (firstYear(b) || 9999)) ||
    a.name.localeCompare(b.name, 'ru'));
  const facts = [[cities, plural(cities, 'город', 'города', 'городов')], [pct + '%', 'мира'], [cont, plural(cont, 'континент', 'континента', 'континентов')]]
    .filter(([v]) => parseInt(v, 10) > 0);
  const home = store.data?.home, hasHome = home && Number.isFinite(home.lon) && Number.isFinite(home.lat);
  // ракурс: центр тяжести стран (по точке на страну) вместе с домом, затем перебор вокруг — дом ближе к середине видимой части, столиц в кадре больше
  let sx = 0, sy = 0, sz = 0;
  for (const k of ends) { const v = toVec(k.lon, k.lat); sx += v[0]; sy += v[1]; sz += v[2]; }
  if (hasHome && Math.hypot(sx, sy, sz) > 0.01) { const n0 = Math.hypot(sx, sy, sz), hv = toVec(home.lon, home.lat); sx = sx / n0 + hv[0]; sy = sy / n0 + hv[1]; sz = sz / n0 + hv[2]; }
  const L = Math.hypot(sx, sy, sz) || 1;
  let lon = L > 0.01 ? Math.atan2(sy, sx) / D2 : (hasHome ? home.lon : 30);
  let lat = L > 0.01 ? Math.max(-30, Math.min(45, Math.asin(sz / L) / D2)) : 30;
  const { numY } = passLayout(n), lowY = (numY - 150 - PGY) / PGR;   // столицы ниже — под числом
  if (hasHome) {
    const a = toVec(home.lon, home.lat), ev = ends.map(x => toVec(x.lon, x.lat));
    let best = null;
    for (let dlat = -30; dlat <= 30; dlat += 5) for (let dlon = -60; dlon <= 60; dlon += 5) {
      const la = Math.max(-20, Math.min(50, lat + dlat)), lo = lon + dlon, v = viewAt(lo, la), hq = v(a[0], a[1], a[2]);
      if (hq[2] < 0.3) continue;
      let sc = 0;
      for (const b of ev) { const q = v(b[0], b[1], b[2]); if (q[2] > 0.15 && Math.abs(q[0]) * PGR < 450 && q[1] * PGR < 520 && -q[1] < lowY) sc += 1 + 0.2 * q[2]; }
      sc -= Math.hypot(dlat, dlon) / 1000 + 8 * Math.abs(hq[1] - 0.3) + 4 * Math.abs(hq[0]);
      if (!best || sc > best.sc) best = { sc, lo, la };
    }
    if (best) { lon = best.lo; lat = best.la; }
  }
  const view = viewAt(lon, lat), arcs = [], pins = [], a = hasHome ? toVec(home.lon, home.lat) : null;
  for (const x of ends) {
    const b = toVec(x.lon, x.lat), q = view(b[0], b[1], b[2]), seen = q[2] > 0.05;
    if (a && Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) < 0.02) continue;   // столица у самого дома — её заменяет пин дома
    if (a) arcs.push({ pts: arcPts(a, b, view, arcGeo(a, b), !seen), low: !seen });
    if (seen) pins.push([q[0], q[1]]);
  }
  const homeXY = a ? (() => { const q = view(a[0], a[1], a[2]); return q[2] > 0.05 ? [q[0], q[1]] : null; })() : null;
  const d = { n, facts, flags: ordered.map(co => co.iso2), avatar, route: route || T.pathRoute.color, rings, ids: cs.map(co => co.id),
    lon, lat, arcs, pins, homeXY };
  if (!F.card) night(ctx, F.w, F.h, F.seed);
  const s = F.cw / PW, ch = F.cw * PH / PW, x = (F.w - F.cw) / 2, y = cardY(format, F, ch);
  SQ = !!F.card;
  try { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); passCard(ctx, d, !!F.card, acc); ctx.restore(); } finally { SQ = false; }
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
// Картинка просто фиксирует год: все страны года (новые ярче, повторные бледнее — без слов), города года, «≈ км». Плоская карта вместо шара,
// без неона, перфорации и фото профиля; v184: фон, тона карты, крупное число, подвал и кромка — общие с паспортом (MAPT, cardBg, heroText,
// cardFoot, cardEdge). acc — акцент пользователя (SWATCH: base — заливки, ink — текст)
// «≈ 51 000 км»: до сотен — округление до 10, от 10 000 — до 100 (точность «≈», а не GPS)
const fmtK = (n) => { const q = n >= 10000 ? 100 : n >= 1000 ? 10 : 1; return (Math.round(n / q) * q).toLocaleString('ru-RU').replace(/[\s\u202F,]/g, '\u00A0'); };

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
// плоская карта года (равнопромежуточная с поправкой на широту): видна вся «география года».
// v188: fit — рамка, куда вписана география года; рисуется весь прямоугольник x, y, w, h (края потом растворяются — yearCard)
function yrMap(ctx, { stats, store, rings, acc, x, y, w, h, fit = { x, y, w, h } }) {
  const rows = yrRows(stats), pts = rows.flatMap(r => r.pts), home = stats.home;
  const all = [...pts, ...(home ? [home] : [])];
  let lo0 = Math.min(...all.map(p => p.lon)), lo1 = Math.max(...all.map(p => p.lon)), la0 = Math.min(...all.map(p => p.lat)), la1 = Math.max(...all.map(p => p.lat));
  const midLa = Math.max(-60, Math.min(60, (la0 + la1) / 2)), cs = Math.cos(midLa * D2) * 0.85 + 0.15;
  const dLo = Math.max(40, (lo1 - lo0) * 1.3 + 16), dLa = Math.max(22, (la1 - la0) * 1.3 + 12);
  const k = Math.min(fit.w / (dLo * cs), fit.h / dLa), fc = fit.y + fit.h / 2;
  const cLo = (lo0 + lo1) / 2, cLa = Math.max(-90 + (y + h - fc) / k, Math.min(84 - (fc - y) / k, (la0 + la1) / 2));
  const X = (lon) => fit.x + fit.w / 2 + (lon - cLo) * k * cs, Y = (lat) => fc - (lat - cLa) * k;
  const lonAt = (px) => cLo + (px - fit.x - fit.w / 2) / (k * cs), offs = [0];   // карта шире 360° по краям — повтор слева/справа
  if (lonAt(x) < -180) offs.push(-360); if (lonAt(x + w) > 180) offs.push(360);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = MAPT.sea; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = MAPT.grid; ctx.lineWidth = 1.5;   // сетка меридианов и параллелей каждые 15°
  for (let l = -540; l <= 540; l += 15) { const gx = X(l); if (gx < x - 2 || gx > x + w + 2) continue; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx, y + h); ctx.stroke(); }
  for (let l = -75; l <= 75; l += 15) { ctx.beginPath(); ctx.moveTo(x, Y(l)); ctx.lineTo(x + w, Y(l)); ctx.stroke(); }
  // v188 (Роман: «те же цвета, что шар паспорта»): суша — MAPT.land, страны года — ownFill (повторные — бледнее), границы и сетка — как на шаре
  const yr = new Map(rows.map(r => [r.c.id, r.isNew]));
  if (rings) for (const [id, rs] of rings) {
    const st = yr.has(id) ? (yr.get(id) ? ownFill(acc) : ownFill(acc, 0.5)) : MAPT.land;
    ctx.fillStyle = st; ctx.beginPath();
    for (const r of rs) for (const off of (r.wrap && !offs.includes(-360) ? [...offs, -360] : offs)) {
      const f = r.flat; for (let i = 0; i < r.n; i++) { const px = X(f[2 * i] + off), py = Y(f[2 * i + 1]); if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath();
    }
    ctx.fill();
    if (yr.has(id)) { ctx.strokeStyle = ownEdge(acc); ctx.lineWidth = 1.2; ctx.stroke(); } else { ctx.strokeStyle = MAPT.edge; ctx.lineWidth = 1; ctx.stroke(); }   // v184: тонкие границы, как на шаре паспорта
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
  // v188: карта выше — места под список меньше: с городами пробуем и мельче (до name−14), и в меньше строк городов
  if (t.cit) for (let cl = t.cl; cl >= 1; cl--) for (let s = t.name; s >= Math.max(30, t.name - (cl < t.cl ? 14 : 6)); s -= 2) tries.push([t.cols, s, Math.max(28, Math.min(t.cit, Math.round(s * 0.8))), cl]);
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
// «Итоги года» 1000×1520. v188 (Роман: «карту сделать на весь экран, как шар на паспорте, и верх карточки на итогах года и на паспорте
// должны быть одинаковые — тот же цвет, те же оттенки»): верх — ровно как у паспорта над шаром (cardBg + ореол шара passHalo);
// карта — во всю ширину и выше (примерно та же доля картинки, что шар паспорта: сверху от линии шара PGY − PGR), её края растворяются:
// сверху — в «небо», по бокам — в ночь, снизу — в ночь под числами (как шар паспорта под «34 страны»). Тона — MAPT, как у шара.
// Крупный год сверху; ниже — три числа и сетка стран (много стран — сетка плотнее, 3 колонки, без городов)
const YR_MAPT = PGY - PGR;   // верх карты = верх шара паспорта
export async function yearCard({ stats, store, rings, acc }) {
  await fontsReady();
  const rows = yrRows(stats), N = rows.length, t = YR_TIERS.find(q => N <= q.max);
  const c = document.createElement('canvas'); c.width = PW; c.height = PH; const ctx = c.getContext('2d');
  cardBg(ctx, acc);   // фон, как у паспорта: ночь и свет акцента сверху слева
  passHalo(ctx, acc);   // и ореол шара паспорта: «небо» над картой того же цвета
  const L = yrLayout(ctx, rows, PW - 2 * X0, N <= 1 ? 300 : N <= 3 ? 380 : N <= 6 ? 390 : 400, t);
  const gridTop = 1352 - L.h, numY = gridTop - 110;
  // карта: рисуется от «неба» до чисел; география года вписана в ясную часть (между затуханиями)
  const mT = YR_MAPT - 70, mB = numY + 20, fT = YR_MAPT + 50, fB = numY - Math.round(t.num * 0.78) - 150;
  const mc = document.createElement('canvas'); mc.width = PW; mc.height = mB - mT;
  const mx = mc.getContext('2d'); mx.translate(0, -mT);
  try { yrMap(mx, { stats, store, rings, acc, x: 0, y: mT, w: PW, h: mB - mT, fit: { x: 110, y: fT, w: PW - 220, h: fB - fT } }); } catch (e) { console.warn(e); }
  // растворение краёв: маска — сверху 0→1 за 150 px, снизу 1→0 от fB+40 до mB, по бокам — 0→1 за 110 px
  mx.setTransform(1, 0, 0, 1, 0, 0); mx.globalCompositeOperation = 'destination-in';
  const H_ = mB - mT, vt = 150 / H_, vb = (fB + 40 - mT) / H_;
  let g = mx.createLinearGradient(0, 0, 0, H_);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(vt * 0.5, 'rgba(0,0,0,0.55)'); g.addColorStop(vt, 'rgba(0,0,0,1)');
  g.addColorStop(Math.max(vt, vb), 'rgba(0,0,0,1)'); g.addColorStop(Math.max(vt, vb) + (1 - Math.max(vt, vb)) * 0.5, 'rgba(0,0,0,0.4)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  mx.fillStyle = g; mx.fillRect(0, 0, PW, H_);
  g = mx.createLinearGradient(0, 0, PW, 0);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.11, 'rgba(0,0,0,1)'); g.addColorStop(0.89, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  mx.fillStyle = g; mx.fillRect(0, 0, PW, H_);
  ctx.drawImage(mc, 0, mT); mc.width = mc.height = 0;
  // карта гаснет в ночь над числами (как шар паспорта под «34 страны»); ниже — ровная ночь (ореол шара туда не заходит)
  g = ctx.createLinearGradient(0, fB, 0, mB);
  g.addColorStop(0, 'rgba(6,7,11,0)'); g.addColorStop(0.5, 'rgba(6,7,11,0.72)'); g.addColorStop(1, 'rgba(6,7,11,0.96)');
  ctx.fillStyle = g; ctx.fillRect(0, fB, PW, mB - fB);
  ctx.fillStyle = MAPT.bg; ctx.fillRect(0, mB, PW, PH - mB);
  // год — поверх растворённого верха карты, с тенью (как «34» паспорта)
  const yb = 58 + Math.round(t.year * 0.74);   // базовая линия года: верх цифр ≈ 58 px от края
  ctx.save(); ctx.shadowColor = 'rgba(4,5,8,0.85)'; ctx.shadowBlur = 24;
  heroText(ctx, String(stats.year), X0 - 8, yb, t.year, acc);
  yrNumRow(ctx, yrNums(stats), numY, acc, { size: t.num });
  ctx.restore();
  yrGrid(ctx, L, { top: gridTop });
  cardFoot(ctx, acc);
  cardEdge(ctx);
  return c;
}
