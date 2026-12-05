// Карточки для «Поделиться»: паспорт, страна, город и «Советы другу».
// v59 (решение Романа, вопрос 5 Б): все четыре — одно семейство по образцу паспорта: холст 1000×1520 «документ в рамке»
// (кромка-пластик, глянец, перфорация), без прозрачных полей (Telegram заливает прозрачность белым — v42).
// Страна, город и «Советы» — с общим подвалом: линия, янтарное «World» антиквой слева, справа год / координаты / кто советует.
import { Globe, PIN, placeDrop, placeCluster } from './globe.js';
import { flag, allYears, firstYear, plural, CONTINENTS } from './store.js';

const W = 1000, H = 1520;   // = PW×PH паспорта
const X0 = 64;               // левое поле текста — как у паспорта
const FOOT = H - 132;        // линия (перфорация) подвала
const TB = FOOT - 44;        // нижняя граница текстового блока
const SERIF = 'Cormorant, Georgia, serif';
const SANS = 'Onest, -apple-system, system-ui, sans-serif';
// палитра карточек = палитра приложения (DESIGN.md)
const C = { bg0: '#1C2541', bg1: '#0B132B', bg2: '#0B132B', ink: '#F3F0EA', sand: '#F4D6B0', ink2: '#AAB7CA', ink3: '#8A9AB3', amber: '#F2A541', pin: PIN, line: 'rgba(243, 240, 234,0.08)' };

// временные холсты обнуляем сразу после использования: iOS держит их память до сборки мусора и после нескольких «Поделиться» рисует пустые карточки
export const freeCanvas = (...cs) => { for (const c of cs) if (c && 'width' in c) { try { c.width = c.height = 0; } catch { } } };
// фото из IndexedDB → картинка для canvas; закрываем сразу после рисования
async function drawPhoto(ctx, blob, f) { const img = await createImageBitmap(blob); try { f(img); } finally { if (img.close) img.close(); } }
async function fontsReady() {
  try { await Promise.all(['500 64px Cormorant', '600 64px Cormorant', '400 32px Onest', '600 32px Onest'].map(f => document.fonts.load(f))); } catch { }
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
  else { ctx.fillStyle = 'rgba(243, 240, 234,0.14)'; ctx.fillRect(X0 - 4, FOOT, W - 2 * (X0 - 4), 1.5); }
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

// ————— v73: штамп страны, вариант B «Погранштамп» (решение Романа) —————
// Один рисунок на все четыре места: карточка страны, момент отметки, «Поделиться» страной, страница «Штампы».
// Прямоугольный въездной штамп: «→| СТРАНА», крупный год антиквой, «ВЪЕЗД», город первого въезда; у «Жил» — залитая
// плашка «ЖИЛ» и период. Янтарь #F2A541; неровный край и пропуски чернил — по зерну из кода страны (каждый раз одинаково).
// Рисуется на canvas: в окне — тот же холст, что и на картинках (шрифты SVG-картинки на canvas не грузятся).
export const STAMP_W = 300, STAMP_H = 210;   // свои единицы рисунка; пропорция 10:7
const seedOf = (s) => { let x = 2166136261; for (const ch of String(s || 'XX')) { x ^= ch.charCodeAt(0); x = Math.imul(x, 16777619); } return (x >>> 0) % 2147483646 + 1; };
// наклон у каждой страны свой и постоянный: от −9° до +7°, не ровно 0
export function stampTilt(code) { const r = (seedOf(code + 't') % 1000) / 1000; let d = -9 + r * 16; if (Math.abs(d) < 2) d = d < 0 ? -3 : 2.5; return +d.toFixed(1); }
// данные штампа: страна, год (или период «Жил»), город первого въезда (с самым ранним годом; без годов — первый добавленный)
export function stampInfo(co, gender) {
  const f = gender === 'f';
  const cities = co.cities || [];
  let city = null, best = Infinity;
  for (const x of cities) { const y = x.years && x.years.length ? Math.min(...x.years) : Infinity; if (y < best) { best = y; city = x; } }
  if (!city) city = cities[0] || null;
  let cityName = city ? String(city.name || '').trim() : '';
  if (cityName.toLowerCase() === String(co.name || '').toLowerCase()) cityName = '';   // Гонконг, Монако, Сингапур
  const lived = co.status === 'lived';
  const l = lived && co.lived && co.lived.from ? co.lived : null;
  return {
    code: co.iso2 || co.id, name: String(co.name || '').toUpperCase(), city: cityName.toUpperCase(),
    year: lived ? null : (firstYear(co) || null),
    lived, word: lived ? (l && l.to == null ? 'ЖИВУ' : f ? 'ЖИЛА' : 'ЖИЛ') : '',
    period: l ? (l.to == null ? `с ${l.from}` : l.to === l.from ? String(l.from) : `${l.from}–${l.to}`) : '',
    tilt: stampTilt(co.iso2 || co.id),
  };
}
// текст с разрядкой (letterSpacing есть не во всех Safari) — по буквам; align: left | right
function spaced(ctx, s, x, y, ls, align = 'left') {
  const ws = [...s].map(ch => ctx.measureText(ch).width), w = ws.reduce((a, b) => a + b, 0) + ls * Math.max(0, ws.length - 1);
  let cx = align === 'right' ? x - w : x;
  ctx.textAlign = 'left'; [...s].forEach((ch, i) => { ctx.fillText(ch, cx, y); cx += ws[i] + ls; });
  return w;
}
const spacedW = (ctx, s, ls) => ctx.measureText(s).width + ls * Math.max(0, [...s].length - 1);
// подобрать кегль, чтобы строка влезла; null — не влезла и в минимальном
function fitFont(ctx, s, maxW, from, min, weight, family, lsK) {
  for (let fs = from; fs >= min; fs -= 1) { ctx.font = `${weight} ${fs}px ${family}`; if (spacedW(ctx, s, fs * lsK) <= maxW) return fs; }
  return null;
}
function clip(ctx, s, maxW, ls) { if (spacedW(ctx, s, ls) <= maxW) return s; let t = s; while (t.length > 1 && spacedW(ctx, t + '…', ls) > maxW) t = t.slice(0, -1); return t.trimEnd() + '…'; }
// неровный контур скруглённого прямоугольника: точки по периметру, сдвинутые медленной волной и мелкой дрожью
function roughRect(ctx, x, y, w, h, r, amp, rnd) {
  const per = 2 * (w + h - 4 * r) + 2 * Math.PI * r, n = Math.max(40, Math.round(per / 5));
  const ph = [rnd() * 6.3, rnd() * 6.3, rnd() * 6.3];
  const at = (t) => {   // t — расстояние вдоль периметра → точка и внешняя нормаль
    const segs = [[w - 2 * r, 'top'], [Math.PI * r / 2, 'c1'], [h - 2 * r, 'right'], [Math.PI * r / 2, 'c2'], [w - 2 * r, 'bottom'], [Math.PI * r / 2, 'c3'], [h - 2 * r, 'left'], [Math.PI * r / 2, 'c4']];
    for (const [len, k] of segs) {
      if (t > len) { t -= len; continue; }
      const a = t / r;
      switch (k) {
        case 'top': return [x + r + t, y, 0, -1];
        case 'c1': return [x + w - r + Math.sin(a) * r, y + r - Math.cos(a) * r, Math.sin(a), -Math.cos(a)];
        case 'right': return [x + w, y + r + t, 1, 0];
        case 'c2': return [x + w - r + Math.cos(a) * r, y + h - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)];
        case 'bottom': return [x + w - r - t, y + h, 0, 1];
        case 'c3': return [x + r - Math.sin(a) * r, y + h - r + Math.cos(a) * r, -Math.sin(a), Math.cos(a)];
        case 'left': return [x, y + h - r - t, -1, 0];
        default: return [x + r - Math.cos(a) * r, y + r - Math.sin(a) * r, -Math.cos(a), -Math.sin(a)];
      }
    }
    return [x + r, y, 0, -1];
  };
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const t = (i % n) / n * per, [px, py, nx, ny] = at(t), u = t / per * Math.PI * 2;
    const d = amp * (0.55 * Math.sin(u * 3 + ph[0]) + 0.3 * Math.sin(u * 7 + ph[1]) + 0.15 * Math.sin(u * 13 + ph[2])) + (rnd() - 0.5) * amp * 0.5;
    i ? ctx.lineTo(px + nx * d, py + ny * d) : ctx.moveTo(px + nx * d, py + ny * d);
  }
  ctx.closePath();
}
// холст штампа шириной wpx (без наклона — наклон ставит тот, кто рисует: CSS в окне, rotate на картинке)
export function stampImage(d, wpx) {
  const PAD = 6, s = wpx / (STAMP_W + 2 * PAD);
  const cv = document.createElement('canvas');
  cv.width = Math.round(wpx); cv.height = Math.round((STAMP_H + 2 * PAD) * s);
  const ctx = cv.getContext('2d');
  ctx.scale(s, s); ctx.translate(PAD, PAD);
  const rnd = prnd(seedOf(d.code));
  const ink = C.amber;
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // рамки: толстая внешняя и тонкая внутренняя
  ctx.lineWidth = 7.5; roughRect(ctx, 4, 4, STAMP_W - 8, STAMP_H - 8, 18, 2.6, rnd); ctx.stroke();
  ctx.lineWidth = 2.4; roughRect(ctx, 15, 15, STAMP_W - 30, STAMP_H - 30, 9, 1.2, rnd); ctx.stroke();
  // «→|» — знак въезда
  ctx.lineWidth = 4.2; ctx.beginPath();
  ctx.moveTo(30, 47); ctx.lineTo(50, 47); ctx.moveTo(42, 39); ctx.lineTo(50, 47); ctx.lineTo(42, 55); ctx.moveTo(57, 37); ctx.lineTo(57, 57); ctx.stroke();
  // страна: одна строка, если не влезает — две (Босния и Герцеговина, ЮАР полностью)
  const NX = 75, NW = STAMP_W - NX - 28, LS = 0.09;
  ctx.textBaseline = 'alphabetic';
  let fs = fitFont(ctx, d.name, NW, 34, 22, 700, SANS, LS);
  if (fs) spaced(ctx, d.name, NX, 59, fs * LS);
  else {
    const words = d.name.split(/(?<=[\s-])/); let best = [d.name, ''], diff = Infinity;
    for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join('').trim(), b = words.slice(i).join('').trim(); const df = Math.abs(a.length - b.length); if (df < diff) { diff = df; best = [a, b]; } }
    const long = best[0].length > best[1].length ? best[0] : best[1];
    fs = fitFont(ctx, long, NW, 24, 14, 700, SANS, LS) || 14; ctx.font = `700 ${fs}px ${SANS}`;
    spaced(ctx, clip(ctx, best[0], NW, fs * LS), NX, 44, fs * LS);
    if (best[1]) spaced(ctx, clip(ctx, best[1], NW, fs * LS), NX, 44 + fs + 3, fs * LS);
  }
  ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(28, 80); ctx.lineTo(STAMP_W - 28, 80); ctx.stroke();
  const R = STAMP_W - 30;   // правый край текста
  if (d.lived) {
    // «Жил»: залитая плашка, рядом город; ниже период антиквой
    ctx.font = `800 21px ${SANS}`;
    const pw = spacedW(ctx, d.word, 2.5) + 22;
    const py = d.period ? 93 : 128;   // без периода плашка и город — по центру нижней части
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(28, py, pw, 31, 5); else ctx.rect(28, py, pw, 31); ctx.fill();
    ctx.fillStyle = C.bg1; spaced(ctx, d.word, 39, py + 23, 2.5); ctx.fillStyle = ink;
    if (d.city) { const cf = fitFont(ctx, d.city, R - (28 + pw + 14), 21, 15, 700, SANS, 0.08); ctx.font = `700 ${cf || 15}px ${SANS}`; spaced(ctx, clip(ctx, d.city, R - (28 + pw + 14), (cf || 15) * 0.08), R, py + 23, (cf || 15) * 0.08, 'right'); }
    if (d.period) { const pf = fitFont(ctx, d.period, R - 28, 74, 40, 600, SERIF, 0); ctx.font = `600 ${pf || 40}px ${SERIF}`; ctx.textAlign = 'left'; ctx.fillText(d.period, 27, 181); }
  } else {
    let left = 28;
    if (d.year) { ctx.font = `600 80px ${SERIF}`; ctx.textAlign = 'left'; ctx.fillText(String(d.year), 25, 158); left = 25 + ctx.measureText(String(d.year)).width + 14; }
    else { ctx.font = `700 30px ${SANS}`; spaced(ctx, 'ВЪЕЗД', 28, 138, 4); left = R; }
    if (d.year) { ctx.font = `700 16px ${SANS}`; if (left + spacedW(ctx, 'ВЪЕЗД', 2.6) <= R) spaced(ctx, 'ВЪЕЗД', R, 120, 2.6, 'right'); }
    if (d.city) {
      const cy = d.year ? 156 : 181;
      const maxW = d.year ? R - left : R - 28;
      let cf = fitFont(ctx, d.city, maxW, 22, 16, 700, SANS, 0.07);
      if (!cf && d.year) {   // длинный город — нижней строкой во всю ширину, под годом
        cf = fitFont(ctx, d.city, R - 28, 20, 14, 700, SANS, 0.07) || 14; ctx.font = `700 ${cf}px ${SANS}`;
        spaced(ctx, clip(ctx, d.city, R - 28, cf * 0.07), R, 184, cf * 0.07, 'right');
      } else { cf = cf || 16; ctx.font = `700 ${cf}px ${SANS}`; spaced(ctx, clip(ctx, d.city, maxW, cf * 0.07), R, cy, cf * 0.07, 'right'); }
    }
  }
  // чернила: редкие пропуски и пятна потоньше — штамп «оттиснут», а не нарисован
  ctx.save(); ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 7; i++) {
    const x = rnd() * STAMP_W, y = rnd() * STAMP_H, r = 16 + rnd() * 30, g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${0.28 + rnd() * 0.3})`); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let i = 0; i < 560; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.45 + rnd() * 0.55})`;
    ctx.beginPath(); ctx.arc(rnd() * STAMP_W, rnd() * STAMP_H, 0.4 + rnd() * rnd() * 2.2, 0, 7); ctx.fill();
  }
  // «недожатые» места рамки: 3–4 участка, где чернил почти нет
  for (let i = 0; i < 4; i++) {
    const side = Math.floor(rnd() * 4), t = 0.12 + rnd() * 0.76, len = 14 + rnd() * 26;
    ctx.fillStyle = `rgba(0,0,0,${0.5 + rnd() * 0.35})`;
    if (side % 2 === 0) ctx.fillRect(t * STAMP_W - len / 2, side ? STAMP_H - 12 : -2, len, 14);
    else ctx.fillRect(side === 1 ? STAMP_W - 12 : -2, t * STAMP_H - len / 2, 14, len);
  }
  // край потёрт: несколько коротких «сухих» штрихов поперёк внешней рамки
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const side = Math.floor(rnd() * 4), t = 0.1 + rnd() * 0.8, len = 3 + rnd() * 6;
    const [x, y] = side === 0 ? [t * STAMP_W, 4] : side === 1 ? [STAMP_W - 4, t * STAMP_H] : side === 2 ? [t * STAMP_W, STAMP_H - 4] : [4, t * STAMP_H];
    ctx.lineWidth = 1 + rnd() * 1.6; ctx.strokeStyle = 'rgba(0,0,0,0.9)';
    ctx.beginPath(); if (side % 2) { ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y + len * 0.2); } else { ctx.moveTo(x, y - 5); ctx.lineTo(x + len * 0.2, y + 5); } ctx.stroke();
  }
  ctx.restore();
  return cv;
}
// штамп на картинке: центр (x, y), ширина w в координатах карточки, свой наклон
function stampOn(ctx, d, x, y, w, alpha = 0.92) {
  const img = stampImage(d, w * 1.0);
  ctx.save(); ctx.translate(x, y); ctx.rotate(d.tilt * Math.PI / 180); ctx.globalAlpha = alpha;
  ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
  freeCanvas(img);
}

// статусы на карте карточек — как на глобусе: «Хочу» не рисуем, «Жили» — янтарём, как «Были» (v42)
const mapStyles = (list) => new Map(list.filter(c => c.status !== 'wish').map(c => [c.id, 'visited']));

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
  g.render();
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
// цвета главной страны карточки: Были и Жили — янтарь (как на глобусе), Хочу — голубой пунктир (это сама «хочу»-страна)
const STATUS = {
  visited: { edge: '#F2A541', fill: 'rgba(242, 165, 65,0.18)' },
  lived: { edge: '#F2A541', fill: 'rgba(242, 165, 65,0.18)' },
  wish: { edge: '#5BC0DE', fill: 'rgba(91, 192, 222,0.20)', dash: [16, 11] },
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
  g.render();
  if (snap) ctx.drawImage(snap, 0, 0);
  ctx.drawImage(cv, 0, 0);
  freeCanvas(snap, cv);
  // всё, кроме главной страны, — под лёгкой вуалью: соседи-«Были» не спорят с ней
  g.frame();
  const main = new Path2D();
  for (const r of rings.get(co.id) || []) g.ringPath(main, r, R, cx, cy);
  const veil = new Path2D(); veil.rect(0, 0, W, H); veil.addPath(main);
  ctx.fillStyle = snap ? 'rgba(11, 19, 43,0.42)' : 'rgba(11, 19, 43,0.35)'; ctx.fill(veil, 'evenodd');
  const st = STATUS[co.status] || STATUS.visited;
  ctx.lineJoin = 'round';
  ctx.fillStyle = st.fill; ctx.fill(main);
  ctx.strokeStyle = 'rgba(11, 19, 43,0.55)'; ctx.lineWidth = 10; ctx.stroke(main);   // тёмная подложка: контур читается на любой земле
  ctx.strokeStyle = st.edge; ctx.lineWidth = 4.5; if (st.dash) ctx.setLineDash(st.dash); ctx.stroke(main); ctx.setLineDash([]);
  if (small) {   // контур страны меньше пальца (Ватикан, Монако) — обводим кружком по центру контура
    const p = g.project(mark?.lon ?? lon, mark?.lat ?? lat);
    ctx.strokeStyle = 'rgba(11, 19, 43,0.55)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(p.x, p.y, 42, 0, 7); ctx.stroke();
    ctx.strokeStyle = st.edge; ctx.lineWidth = 4.5; if (st.dash) ctx.setLineDash([12, 9]); ctx.stroke(); ctx.setLineDash([]);
  }
  // города — синие пины с белым кольцом, как на глобусе
  if (co.status !== 'wish' && co.cities.length <= 60) for (const x of co.cities) {
    const p = g.project(x.lon, x.lat); if (!p.visible || p.y > H) continue;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = PIN; ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, 7); ctx.fill();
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
const PC = { n0: '#0B132B', n1: '#1C2541', ink: '#F3F0EA', ink2: '#AAB7CA', ink3: '#8A9AB3', amber: '#F2A541', sand: '#F4D6B0' };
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
// флаги сеткой с центровкой неполного ряда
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
// сетка флагов по их числу: ячейка как на эталоне (54, 17 в ряд), при большом числе — мельче, чтобы влезть в корешок
function flagCells(n, maxW, maxH) {
  let cell = 76;   // v63: флаги крупнее (было 54, 17 в ряд) — рядов сколько нужно, до трёх; много стран — мельче
  while (cell > 26) { const cols = Math.max(1, Math.floor(maxW / cell)), rows = Math.ceil(n / cols); if (rows * cell <= maxH) break; cell -= 1; }
  const cols = Math.max(1, Math.floor(maxW / cell));
  return { cols, cell, rows: Math.ceil(n / cols) };
}
// факты строкой: числа светлые, слова приглушённые; нули не пишем
function pfacts(ctx, items, x, y, size) {
  const parts = []; items.forEach(([v, l], i) => { if (i) parts.push([' · ', PC.ink3, 500]); parts.push([v + ' ', PC.ink, 600]); parts.push([l, PC.ink2, 500]); });
  let w = 0; for (const [t, , fw] of parts) w += pwidth(ctx, t, `${fw} ${size}px ${SANS}`);
  let cx = x - w / 2;
  for (const [t, col, fw] of parts) { pt(ctx, t, cx, y, `${fw} ${size}px ${SANS}`, col); cx += pwidth(ctx, t, `${fw} ${size}px ${SANS}`); }
}
// v42: глянец сильнее — широкий свет, два диагональных блика (яркий и тонкий), глубина по краям, кромка ярче; текст лежит вне пика блика
function gloss(ctx, notch) {
  let g = ctx.createLinearGradient(0, 0, PW * 0.8, PH * 0.75);   // широкий свет из левого верхнего угла
  g.addColorStop(0, 'rgba(255,255,255,0.17)'); g.addColorStop(0.28, 'rgba(255,255,255,0.05)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  // v72 (art п.1): узкие диагональные блики «лака» убраны — резали картинку и выглядели «сгенерированными»
  ctx.save(); ctx.globalAlpha = 0.05; ctx.globalCompositeOperation = 'overlay';   // фактура
  ctx.fillStyle = ctx.createPattern(noise(), 'repeat'); ctx.fillRect(0, 0, PW, PH); ctx.restore();
  // глубина: края чуть темнее середины — карточка «выпуклая»
  g = ctx.createRadialGradient(PW / 2, PH * 0.42, PW * 0.45, PW / 2, PH * 0.5, PH * 0.78);
  g.addColorStop(0, 'rgba(4,8,22,0)'); g.addColorStop(1, 'rgba(4,8,22,0.28)');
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
function perf(ctx, N) {
  ctx.strokeStyle = 'rgba(243,240,234,0.24)'; ctx.lineWidth = 3; ctx.setLineDash([2, 13]); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(44, N); ctx.lineTo(PW - 44, N); ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
}
// растворение снизу: глобус гаснет в ночь от y0 до y1
function dissolve(ctx, y0, y1, a = 0.94) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, 'rgba(11,19,43,0)'); g.addColorStop(0.45, `rgba(11,19,43,${a * 0.6})`); g.addColorStop(1, `rgba(11,19,43,${a})`);
  ctx.fillStyle = g; ctx.fillRect(0, y0, PW, y1 - y0); ctx.fillStyle = `rgba(11,19,43,${a})`; ctx.fillRect(0, y1, PW, PH - y1);
}
// г2: перфорация у самого низа — отрывной корешок только с флагами; глобус проходит через всю верхнюю часть
function passG2(ctx, d, globe, soft = false) {
  const fc = flagCells(d.flags.length, PW - 82, 3 * 76);   // v63: до трёх рядов по 76 — корешок растёт за счёт глобуса
  const N = Math.min(1212 + PEX, PH - 26 - fc.rows * fc.cell - 26), dy = N - 1212 - PEX;   // много флагов — корешок выше
  const gx = 500, gy = 650 + PEX * 0.55, gR = GR;   // v42: карточка выше на PEX — глобус крупнее и ниже
  pshadow(ctx, N, soft); ctx.save(); ctx.clip(cardPath(N), 'evenodd');
  let g = ctx.createLinearGradient(0, 0, 0, PH);
  g.addColorStop(0, '#2B3A63'); g.addColorStop(0.42, PC.n1); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  g = ctx.createRadialGradient(gx, gy, 40, gx, gy, gR * 1.6); g.addColorStop(0, 'rgba(217,119,6,0.15)'); g.addColorStop(1, 'rgba(217,119,6,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  if (globe) { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, PW, N); ctx.clip(); ctx.drawImage(globe, gx - 1.3 * gR, gy - 1.3 * gR, 2.6 * gR, 2.6 * gR); ctx.restore(); }
  dissolve(ctx, 860 + PEX + dy, 1200 + PEX + dy, 0.86);
  // шапка: World + слоган слева, «паспорт / имя» справа; вуаль сверху для читаемости
  g = ctx.createLinearGradient(0, 0, 0, 300); g.addColorStop(0, 'rgba(22,31,62,0.92)'); g.addColorStop(1, 'rgba(22,31,62,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, PW, 300);
  pt(ctx, 'World', 62, 128, `600 88px ${SERIF}`, PC.amber);
  pt(ctx, 'карта путешествий', 66, 172,   // v58: карточку смотрит друг — без «ваших»
     `400 27px ${SANS}`, PC.ink2);
  if (d.owner) {
    let fs = 50; while (fs > 30 && pwidth(ctx, d.owner, `600 ${fs}px ${SERIF}`) > 380) fs -= 2;
    pt(ctx, 'паспорт', PW - 64, 92, `500 25px ${SANS}`, PC.ink3, 'right');
    ctx.save(); ctx.font = `600 ${fs}px ${SERIF}`; let o = d.owner; while (o.length > 1 && ctx.measureText(o).width > 380) o = o.slice(0, -1); if (o !== d.owner) o = o.trimEnd() + '…'; ctx.restore();
    pt(ctx, o, PW - 64, 140, `600 ${fs}px ${SERIF}`, PC.ink, 'right');
  }
  // «34 страны» по центру + строка фактов
  const y = 1094 + PEX + dy, nF = `600 180px ${SERIF}`, wF = `500 50px ${SANS}`, ns = String(d.n), ws = plural(d.n, 'страна', 'страны', 'стран');
  const x0 = 500 - (pwidth(ctx, ns, nF) + 18 + pwidth(ctx, ws, wF)) / 2;
  ctx.save(); ctx.shadowColor = 'rgba(5,9,24,0.85)'; ctx.shadowBlur = 30;   // тень, чтобы цифра держалась на глобусе
  pt(ctx, ns, x0, y, nF, PC.sand); pt(ctx, ws, x0 + pwidth(ctx, ns, nF) + 18, y, wF, PC.ink2);
  ctx.shadowBlur = 16; if (d.facts.length) pfacts(ctx, d.facts, 500, y + 60, 32); ctx.restore();
  g = ctx.createLinearGradient(0, N, 0, PH); g.addColorStop(0, '#141C3A'); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, N, PW, PH - N);
  perf(ctx, N);
  pflags(ctx, d.flags, PW / 2, N + Math.max(20, (PH - N - fc.rows * fc.cell) / 2 - 14), fc.cols, fc.cell);   // по центру корешка (на эталоне: 34 флага — отступ 26)
  gloss(ctx, N); ctx.restore();
}
// фон-«ночь» для сторис/ленты: свет сверху, звёзды
function night(ctx, W_, H_, seed) {
  const g = ctx.createRadialGradient(W_ / 2, H_ * 0.35, 0, W_ / 2, H_ * 0.4, H_ * 0.85);
  g.addColorStop(0, '#26335A'); g.addColorStop(0.5, '#141C3A'); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W_, H_);
  const r = prnd(seed);
  for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.35})`; ctx.beginPath(); ctx.arc(r() * W_, r() * H_, r() * 2 + 0.5, 0, 7); ctx.fill(); }
}
// сторис 1080×1920: карточка 900×1260 в безопасной зоне Instagram (свободно ≥250px сверху и снизу)
// лента 1080×1350 (4:5): карточка высотой 1190 по центру
// card — только сама карточка 1000×1400 на прозрачном фоне (поля 40px под мягкую тень), без ночного поля вокруг
// v42: card — холст ровно 1000×1520, без прозрачных полей (мессенджеры заливают прозрачность белым)
const GR = 575;   // радиус глобуса паспорта (было 540; карточка выше — глобус крупнее, край Земли ещё виден)
const FORMATS = { story: { w: 1080, h: 1920, cw: 860, seed: 11 }, feed: { w: 1080, h: 1350, cw: 1190 * PW / PH, seed: 5 }, card: { w: PW, h: PH, cw: PW, seed: 0, card: true } };
const cardY = (format, F, ch) => F.card ? 0 : format === 'feed' ? (F.h - ch) / 2 - 10 : 960 - ch / 2 + 10;

export async function passportCard({ store, rings, owner, photo = null, format = 'story' }) {
  await fontsReady();
  const F = FORMATS[format] || FORMATS.story;
  const c = document.createElement('canvas'); c.width = F.w; c.height = F.h;
  const ctx = c.getContext('2d');
  const cs = store.countries, n = cs.length, cities = store.cityCount, cont = store.continentsVisited, pct = store.worldPercent;
  // центр глобуса — «центр тяжести» своих городов
  let sx = 0, sy = 0, sz = 0;
  for (const co of cs) for (const x of co.cities) {
    const l = x.lon * Math.PI / 180, p = x.lat * Math.PI / 180;
    sx += Math.cos(p) * Math.cos(l); sy += Math.cos(p) * Math.sin(l); sz += Math.sin(p);
  }
  // стран без городов — по центрам их контуров; дом — только если он задан (у нового пользователя его нет)
  if (Math.hypot(sx, sy, sz) < 0.01) for (const co of cs) {
    const k = contour(rings?.get?.(co.id) || []); if (!k) continue;
    const l = k.lon * Math.PI / 180, p = k.lat * Math.PI / 180;
    sx += Math.cos(p) * Math.cos(l); sy += Math.cos(p) * Math.sin(l); sz += Math.sin(p);
  }
  const L = Math.hypot(sx, sy, sz) || 1, home = store.data?.home;
  const lon = L > 0.01 ? Math.atan2(sy, sx) * 180 / Math.PI : (home && Number.isFinite(home.lon) ? home.lon : 30);
  const lat = L > 0.01 ? Math.max(-30, Math.min(45, Math.asin(sz / L) * 180 / Math.PI)) : 30;
  // глобус тем же механизмом, что и раньше (снимок Земли + свои страны цветом), в точном пиксельном размере
  const s = F.cw / PW, R = Math.round(GR * s), size = Math.ceil(R * 2.6);
  const gc = document.createElement('canvas'); gc.width = gc.height = size;
  try { drawGlobe(gc.getContext('2d'), { rings, store, cx: size / 2, cy: size / 2, R, lon, lat, photo, pins: false }); } catch (e) { console.warn(e); }
  const ordered = [...cs].sort((a, b) =>
    (CONT_ORDER.indexOf(a.continent) - CONT_ORDER.indexOf(b.continent)) ||
    ((firstYear(a) || 9999) - (firstYear(b) || 9999)) ||
    a.name.localeCompare(b.name, 'ru'));
  const facts = [[cities, plural(cities, 'город', 'города', 'городов')], [pct + '%', 'мира'], [cont, plural(cont, 'континент', 'континента', 'континентов')]]
    .filter(([v]) => parseInt(v, 10) > 0);
  const d = { n, owner: (owner || '').trim(), facts, flags: ordered.map(co => co.iso2) };
  if (!F.card) night(ctx, F.w, F.h, F.seed);
  const ch = F.cw * PH / PW, x = (F.w - F.cw) / 2, y = cardY(format, F, ch);
  SQ = !!F.card;
  try { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); passG2(ctx, d, gc, !!F.card); ctx.restore(); } finally { SQ = false; }
  freeCanvas(gc);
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
  [[0, 0], [0.16, 0.22], [0.32, 0.55], [0.46, 0.8], [0.62, 0.9], [1, 0.94]].forEach(([o, a]) => gr.addColorStop(o, `rgba(11, 19, 43,${a})`));
  ctx.fillStyle = gr; ctx.fillRect(0, gy, W, H - gy);

  // v73: штамп страны на шве карты и текста, справа над флагом (у «Хочу» штампа нет)
  if (co.status !== 'wish') stampOn(ctx, stampInfo(co, store.data?.gender), W - X0 - 150, y0 - 150, 330);

  let y = y0;
  ctx.font = `110px ${SANS}`; ctx.textAlign = 'left'; ctx.fillText(flag(co.iso2), X0 - 4, y);
  y += 110;
  y = wrap(ctx, co.name, X0 - 2, y, TW, 92, 2, `600 88px ${SERIF}`, C.ink) - 40;
  text(ctx, co.region || CONTINENTS[co.continent], X0, y + 10, { font: `500 30px ${SANS}`, color: C.ink2 });
  y += 100;

  const fy = firstYear(co);
  const sts = [];
  const g = store.data?.gender, gw = (pl, m, f) => g === 'f' ? f : m;   // v67: всегда «я»
  if (co.status === 'wish') sts.push(['', gw('хотим поехать', 'хочу поехать', 'хочу поехать')]);
  else if (co.status === 'lived' && co.lived) sts.push(['', co.lived.to == null ? `${gw('живём', 'живу', 'живу')} с ${co.lived.from}` : `${gw('жили', 'жил', 'жила')} ${co.lived.from}–${co.lived.to}`]);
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
  const yr = co.status === 'wish' ? '' : co.status === 'lived' && co.lived ? (co.lived.to == null ? `с ${co.lived.from}` : `${co.lived.from}–${co.lived.to}`) : (fy ? String(fy) : '');
  footer(ctx, yr, { perfLine: true });
  docFrame(ctx);
  return c;
}

// v73: порядок штампов — по году первого въезда (у «Жил» — год переезда), без года — в конце; страны «Хочу» не входят
export const stampYear = (co) => co.status === 'lived' && co.lived && co.lived.from ? co.lived.from : (firstYear(co) || null);
export function stampOrder(list) {
  return list.filter(co => co.status !== 'wish').sort((a, b) => (stampYear(a) || 9999) - (stampYear(b) || 9999) || a.name.localeCompare(b.name, 'ru'));
}
// v73: «Поделиться» страницей «Штампы»: все штампы сеткой по годам, тот же «документ в рамке» 1000×1520
export async function stampsCard({ store, owner = '' }) {
  await fontsReady();
  const { c, ctx } = base();
  const list = stampOrder(store.countries), n = list.length, g = store.data?.gender;
  const ys = list.map(stampYear).filter(Boolean);
  const range = ys.length ? (Math.min(...ys) === Math.max(...ys) ? String(ys[0]) : `${Math.min(...ys)}–${Math.max(...ys)}`) : '';
  // шапка: «Штампы» антиквой, под ней — сколько стран; «World» — в подвале, как у страны и города
  text(ctx, 'Штампы', X0 - 4, 132, { font: `600 96px ${SERIF}`, color: C.sand });
  factLine(ctx, [[n, plural(n, 'страна', 'страны', 'стран')]], X0, 186, 32);
  owner = (owner || '').trim();
  if (owner) {
    text(ctx, 'паспорт', W - X0, 92, { font: `500 25px ${SANS}`, color: C.ink3, align: 'right' });
    text(ctx, ellipsis(ctx, owner, `600 46px ${SERIF}`, 380), W - X0, 140, { font: `600 46px ${SERIF}`, color: C.ink, align: 'right' });
  }
  // сетка: столько колонок, чтобы штампы были как можно крупнее и все влезли
  const top = 222, bottom = FOOT - 24, AW = W - 2 * X0 + 24, AH = bottom - top, K = (STAMP_H + 12) / (STAMP_W + 12);
  let best = { cols: 1, w: 0 };
  for (let cols = 1; cols <= 9; cols++) {
    const cw = AW / cols, rows = Math.ceil(n / cols), w = Math.min(cw * 0.97, 430, (AH / rows) / (K * 1.12) * 0.98);
    if (w > best.w) best = { cols, w, cw, ch: w * K * 1.12 };
  }
  const { cols, w, cw, ch } = best, rows = Math.ceil(n / cols);
  const y0 = top + Math.max(0, (AH - rows * ch) / 2);
  list.forEach((co, i) => {
    const r = Math.floor(i / cols), k = i % cols, inRow = Math.min(cols, n - r * cols);
    const x = W / 2 + (k - (inRow - 1) / 2) * cw, y = y0 + (r + 0.5) * ch;
    stampOn(ctx, stampInfo(co, g), x, y, w);
  });
  footer(ctx, range, { perfLine: true });
  docFrame(ctx);
  return c;
}

// Паспорт города: фото города (или крупный спутниковый снимок местности), штамп на шве, факты строкой.
export async function cityCard({ country: co, city: x, store, rings, photoBlob, photo, photosCount = 0 }) {
  await fontsReady();
  const { c, ctx } = base();
  const ys = x.years || [];
  const places = co.places.filter(p => p.city === x.name);
  const rich = (ys.length ? 1 : 0) + (photosCount ? 1 : 0) + places.length + (x.note ? 2 : 0);
  const top = rich >= 3 ? 760 : 900;   // v59: холст 1000×1520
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
    g.pins = []; g.render(); ctx.drawImage(cv, 0, 0); freeCanvas(snap, cv);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, cy, 18, 0, 7); ctx.fill();
    ctx.fillStyle = C.pin; ctx.beginPath(); ctx.arc(W / 2, cy, 13, 0, 7); ctx.fill();
    ctx.save(); ctx.font = `600 34px ${SANS}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(5, 10, 25,0.9)'; ctx.lineJoin = 'round';
    const lab = ellipsis(ctx, x.name, ctx.font, W / 2 - 30 - 40); ctx.font = `600 34px ${SANS}`;   // v72: подпись у пина — до края
    ctx.strokeText(lab, W / 2 + 30, cy + 12); ctx.fillStyle = C.ink; ctx.fillText(lab, W / 2 + 30, cy + 12); ctx.restore();
  }
  const g = ctx.createLinearGradient(0, top * 0.55, 0, top + 2);
  g.addColorStop(0, 'rgba(11, 19, 43,0)'); g.addColorStop(1, C.bg1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, top + 2);

  // v73: штамп — только у страны (карточка, момент отметки, «Поделиться» страной, «Штампы»); у города его нет

  // текстовый блок прижат к подвалу
  const sts = [];
  if (ys.length) sts.push(['', ys.length > 1 ? `впервые в ${ys[0]}, поездок: ${ys.length}` : `впервые в ${ys[0]}`]);
  if (photosCount) sts.push([photosCount, 'фото']);
  if (places.length) sts.push([places.length, plural(places.length, 'место', 'места', 'мест')]);
  const pl = places.slice(0, 3);
  // v72 (qa-b п.2): длинное название («Франкфурт-на-Майне») не уходит за край: кегль 104 → 64, перенос и по дефису
  const tt = titleFit(ctx, x.name, W - 2 * X0, 104, 64, 2, SERIF);
  const blockH = 50 + tt.lines.length * tt.size + (sts.length ? 70 : 0) + (x.note ? 110 : 0) + pl.length * 52;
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
  ctx.fillStyle = '#F2A541'; ctx.beginPath(); ctx.arc(x, y - 18 * s, 4.2 * s, 0, 7); ctx.fill();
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
  g.render();
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, PW, MH); ctx.clip();
  if (snap) ctx.drawImage(snap, 0, 0, PW, MH);
  ctx.drawImage(cv, 0, 0, PW, MH);
  freeCanvas(snap, cv);
  ctx.fillStyle = 'rgba(11, 19, 43,0.12)'; ctx.fillRect(0, 0, PW, MH);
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
  ctx.save(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(243, 240, 234,0.7)';
  for (const P of pins) if (P.fan) { ctx.beginPath(); ctx.moveTo(P.o.x, P.o.y); ctx.lineTo(P.x, P.y); ctx.stroke(); }
  for (const P of pins) if (P.fan) { ctx.fillStyle = PC.n0; ctx.beginPath(); ctx.arc(P.o.x, P.o.y, 5.5, 0, 7); ctx.fill(); ctx.fillStyle = '#F2A541'; ctx.beginPath(); ctx.arc(P.o.x, P.o.y, 3.6, 0, 7); ctx.fill(); }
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
  g.addColorStop(0, '#2B3A63'); g.addColorStop(0.42, PC.n1); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, 0, PW, PH);
  try { tipsMap(ctx, { co, city, places: rows.length < ps.length ? ps.slice(0, rows.length) : ps, store, rings, photo, s, MH }); } catch (e) { console.warn(e); }
  // карта гаснет в ночь к названию города
  g = ctx.createLinearGradient(0, MH - 170, 0, MH + 30);
  g.addColorStop(0, 'rgba(22,31,62,0)'); g.addColorStop(0.6, 'rgba(22,31,62,0.8)'); g.addColorStop(1, 'rgba(22,31,62,0.97)');
  ctx.fillStyle = g; ctx.fillRect(0, MH - 170, PW, 200);
  g = ctx.createLinearGradient(0, MH + 30, 0, PH); g.addColorStop(0, 'rgba(22,31,62,0.97)'); g.addColorStop(1, PC.n0);
  ctx.fillStyle = g; ctx.fillRect(0, MH + 30, PW, PH - MH - 30);
  // v59: «World» — в общем подвале внизу (как у карточек страны и города), «советует Имя» — справа в подвале
  g = ctx.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, 'rgba(22,31,62,0.35)'); g.addColorStop(1, 'rgba(22,31,62,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, PW, 160);
  // флаг и страна, название города антиквой, число мест
  ctx.save(); ctx.shadowColor = 'rgba(5,9,24,0.85)'; ctx.shadowBlur = 20;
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
