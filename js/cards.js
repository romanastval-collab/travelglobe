// Карточки для «Поделиться»: паспорт и страна. Рисуем на canvas 1080×1920.
import { Globe, PIN } from './globe.js';
import { flag, allYears, firstYear, plural, PLACE_KINDS, CONTINENTS } from './store.js';

const W = 1080, H = 1920;
const SERIF = 'Cormorant, Georgia, serif';
const SANS = 'Onest, -apple-system, system-ui, sans-serif';
const MONO = '"SF Mono", ui-monospace, Menlo, monospace';
// палитра карточек = палитра приложения (DESIGN.md)
const C = { bg0: '#1C2541', bg1: '#0B132B', bg2: '#0B132B', ink: '#F3F0EA', sand: '#F4D6B0', ink2: '#AAB7CA', ink3: '#8A9AB3', amber: '#F2A541', pin: PIN, line: 'rgba(243, 240, 234,0.08)' };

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
    ctx.beginPath(); ctx.arc(rnd() * W, rnd() * 1050, rnd() * 2 + 0.6, 0, 7); ctx.fill();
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
function footer(ctx, right) {
  ctx.fillStyle = C.line; ctx.fillRect(0, 1790, W, 1);
  text(ctx, 'World', 74, 1872, { font: `500 48px ${SERIF}`, color: C.amber });
  if (right) text(ctx, right, W - 74, 1866, { font: `500 30px ${MONO}`, color: C.ink3, align: 'right' });
}
// штамп как в приложении: дуга «СЛОВО · КОД», в центре год (или название города)
function stampAt(ctx, x, y, r, word, code, center, rot = -0.17) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.globalAlpha = 0.92; ctx.strokeStyle = C.amber; ctx.fillStyle = C.amber;
  ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, 7); ctx.stroke();
  const label = `${word} · ${code}`;
  ctx.font = `600 ${Math.round(r * 0.2)}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ar = r * 0.87, total = ctx.measureText(label).width * 1.15 / ar;
  let ang = -Math.PI / 2 - total / 2;
  for (const ch of label) { const w = ctx.measureText(ch).width * 1.15 / ar; ctx.save(); ctx.rotate(ang + w / 2 + Math.PI / 2); ctx.fillText(ch, 0, -ar); ctx.restore(); ang += w; }
  const big = /^\d{4}$/.test(String(center));
  let fs = big ? r * 0.5 : r * 0.3;
  ctx.font = `600 ${fs}px ${big ? SERIF : SANS}`;
  while (ctx.measureText(String(center)).width > r * 1.25 && fs > 12) { fs -= 2; ctx.font = `600 ${fs}px ${big ? SERIF : SANS}`; }
  ctx.fillText(String(center), 0, r * 0.12);
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-r * 0.35, r * 0.42); ctx.lineTo(r * 0.35, r * 0.42); ctx.stroke();
  ctx.restore();
}

function drawGlobe(ctx, { rings, store, cx, cy, R, lon, lat, k = 1, selected = null, pins = true, photo = null }) {
  const size = Math.ceil(R * 2.6);
  const ph = photo ? photo(size, size, R, lon, lat) : null;
  const cv = document.createElement('canvas');
  const g = new Globe(cv, { maxDpr: 1, decor: false, lon0: lon, lat0: lat });
  g.lo = rings; g.hi = rings;
  g.resize(size, size, size / 2, size / 2, R);
  g.k = k;
  g.styles = new Map(store.all.map(c => [c.id, c.status]));
  g.selected = selected;
  g.showLabels = false;
  if (ph) g.textured = 'day';
  if (pins) {
    g.pins = [];
    for (const c of store.all) if (c.status !== 'wish') for (const x of c.cities) g.pins.push({ lon: x.lon, lat: x.lat });
  }
  g.render();
  if (ph) { ctx.drawImage(ph, cx - size / 2, cy - size / 2); ctx.drawImage(cv, cx - size / 2, cy - size / 2); return; }
  ctx.drawImage(cv, cx - size / 2, cy - size / 2);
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

const TR = { а: 'A', б: 'B', в: 'V', г: 'G', д: 'D', е: 'E', ё: 'E', ж: 'ZH', з: 'Z', и: 'I', й: 'I', к: 'K', л: 'L', м: 'M', н: 'N', о: 'O', п: 'P', р: 'R', с: 'S', т: 'T', у: 'U', ф: 'F', х: 'KH', ц: 'TS', ч: 'CH', ш: 'SH', щ: 'SHCH', ъ: '', ы: 'Y', ь: '', э: 'E', ю: 'IU', я: 'IA' };
const translit = (s) => [...(s || '').toLowerCase()].map(ch => TR[ch] ?? (/[a-z0-9]/.test(ch) ? ch.toUpperCase() : '<')).join('').replace(/<+/g, '<');
const mrz = (s) => (s + '<'.repeat(38)).slice(0, 38);
const EN = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch { return null; } })();
const enName = (iso2) => { try { return EN && /^[A-Z]{2}$/.test(iso2 || '') ? EN.of(iso2) : ''; } catch { return ''; } };
const mrzName = (s) => s && !/^[A-Z]{2}$/.test(s) ? s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<|<$/g, '') : '';
// сколько строк займёт текст в wrap() — для раскладки снизу вверх
function countLines(ctx, s, maxW, maxLines, font) {
  ctx.font = font;
  let line = '', n = 1;
  for (const w of s.split(' ')) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { if (++n > maxLines) return maxLines; line = w; } else line = t; }
  return n;
}
const STATUS_RGB = { visited: '242, 165, 65', lived: '244, 214, 176', wish: '91, 192, 222' };

// Карта страны для «Поделиться»: спутник как в приложении; главная страна — самое заметное пятно, остальное приглушено
function countryMap(ctx, { co, store, rings, R, lon, lat, cx, cy, photo, small }) {
  const snap = photo ? photo(W, H, R, lon, lat, cx, cy) : null;
  const cv = document.createElement('canvas');
  const g = new Globe(cv, { maxDpr: 1, decor: false, lon0: lon, lat0: lat });
  g.lo = rings; g.hi = rings; g.resize(W, H, cx, cy, R); g.k = 1;
  g.styles = new Map(store.all.filter(x => x.id !== co.id).map(x => [x.id, x.status]));
  g.showLabels = false; g.noPins = true;
  if (snap) g.textured = 'day';
  g.render();
  if (snap) ctx.drawImage(snap, 0, 0);
  ctx.drawImage(cv, 0, 0);
  // всё, кроме главной страны, — под лёгкой вуалью: соседи-«Были» не спорят с ней
  g.frame();
  const main = new Path2D();
  for (const r of rings.get(co.id) || []) g.ringPath(main, r, R, cx, cy);
  const veil = new Path2D(); veil.rect(0, 0, W, H); veil.addPath(main);
  ctx.fillStyle = snap ? 'rgba(11, 19, 43,0.42)' : 'rgba(11, 19, 43,0.35)'; ctx.fill(veil, 'evenodd');
  const rgb = STATUS_RGB[co.status] || STATUS_RGB.visited;
  const edge = co.status === 'visited' ? C.sand : C.ink;
  ctx.lineJoin = 'round';
  ctx.fillStyle = `rgba(${rgb},${co.status === 'wish' ? 0.32 : 0.36})`; ctx.fill(main);
  ctx.strokeStyle = 'rgba(11, 19, 43,0.55)'; ctx.lineWidth = 10; ctx.stroke(main);   // тёмная подложка: контур читается на любой земле
  ctx.strokeStyle = edge; ctx.lineWidth = 4.5; ctx.stroke(main);
  if (small) {   // страна меньше пальца (Ватикан, Монако) — обводим кружком
    const p = g.project(co.cities[0]?.lon ?? lon, co.cities[0]?.lat ?? lat);
    ctx.strokeStyle = 'rgba(11, 19, 43,0.55)'; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(p.x, p.y, 40, 0, 7); ctx.stroke();
    ctx.strokeStyle = edge; ctx.lineWidth = 4; ctx.stroke();
  }
  // города — синие пины с белым кольцом, как на глобусе
  if (co.status !== 'wish' && co.cities.length <= 60) for (const x of co.cities) {
    const p = g.project(x.lon, x.lat); if (!p.visible || p.y > H) continue;
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, 7); ctx.fill();
    ctx.fillStyle = PIN; ctx.beginPath(); ctx.arc(p.x, p.y, 10, 0, 7); ctx.fill();
  }
}

function stat(ctx, x, y, v, l) {
  text(ctx, String(v), x, y, { font: `600 64px ${SERIF}`, color: '#F2A541' });
  text(ctx, l, x, y + 44, { font: `500 30px ${SANS}`, color: C.ink2 });
}

const CONT_ORDER = ['europe', 'asia', 'africa', 'northAmerica', 'southAmerica', 'oceania'];

// Самая крупная квадратная ячейка, при которой n флагов помещаются в прямоугольник maxW×maxH
function flagLayout(n, maxW, maxH) {
  let best = { cols: 1, rows: n, s: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const s = Math.min(maxW / cols, maxH / rows, 150);
    if (s > best.s + 0.5) best = { cols, rows, s };
  }
  return best;
}

// Рисует флаги сеткой; неполный последний ряд по центру. Возвращает фактическую высоту сетки.
function flagGrid(ctx, iso2s, { top, maxW, maxH }) {
  const n = iso2s.length;
  if (!n) return 0;
  const { cols, rows, s } = flagLayout(n, maxW, maxH);
  // эмодзи-флаг шире кегля (Apple ≈1.15, Noto ≈1.2): подбираем кегль по реальной ширине
  let fs = Math.round(s * 0.8);
  ctx.font = `${fs}px ${SANS}`;
  const wRef = ctx.measureText(flag('FR')).width || fs;
  fs = Math.floor(fs * Math.min(1, (s * 0.84) / wRef));
  ctx.font = `${fs}px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.ink;
  for (let r = 0; r < rows; r++) {
    const inRow = Math.min(cols, n - r * cols);
    const x0 = (W - inRow * s) / 2;
    for (let i = 0; i < inRow; i++) ctx.fillText(flag(iso2s[r * cols + i]), x0 + (i + 0.5) * s, top + (r + 0.5) * s);
  }
  ctx.textBaseline = 'alphabetic';
  return rows * s;
}

export async function passportCard({ store, rings, owner, photo = null }) {
  await fontsReady();
  const { c, ctx } = base();
  const cs = store.countries;
  const n = cs.length, cities = store.cityCount;

  // фон: большой полупрозрачный спутниковый глобус по центру — на нём флаги
  let sx = 0, sy = 0, sz = 0;
  for (const co of cs) for (const x of co.cities) {
    const l = x.lon * Math.PI / 180, p = x.lat * Math.PI / 180;
    sx += Math.cos(p) * Math.cos(l); sy += Math.cos(p) * Math.sin(l); sz += Math.sin(p);
  }
  const L = Math.hypot(sx, sy, sz) || 1;
  const lon = L > 0.01 ? Math.atan2(sy, sx) * 180 / Math.PI : store.data.home.lon;
  const lat = L > 0.01 ? Math.max(-30, Math.min(45, Math.asin(sz / L) * 180 / Math.PI)) : 30;
  // свои страны на глобусе видны: снимок с маской «свои цветные, чужие приглушены», как на главном, и янтарный контур
  ctx.save(); ctx.globalAlpha = photo ? 0.92 : 0.6;
  drawGlobe(ctx, { rings, store, cx: W / 2, cy: 980, R: 500, lon, lat, photo, pins: false });
  ctx.restore();
  // мягкое затемнение снизу, чтобы флаги читались
  const fade = ctx.createLinearGradient(0, 1050, 0, 1920);
  fade.addColorStop(0, 'rgba(11, 19, 43,0)'); fade.addColorStop(1, 'rgba(11, 19, 43,0.85)');
  ctx.fillStyle = fade; ctx.fillRect(0, 1050, W, 870);

  // вверху — главное: число стран
  const numY = 300;
  text(ctx, String(n), 72, numY, { font: `600 260px ${SERIF}`, color: C.sand });
  ctx.font = `600 260px ${SERIF}`;
  const nw = ctx.measureText(String(n)).width;
  text(ctx, plural(n, 'страна', 'страны', 'стран'), 72 + nw + 22, numY, { font: `500 56px ${SANS}`, color: C.ink2 });
  // «World» — на одной линии с «34 страны», под ним слоган, как на заставке
  // верх «World» = верх цифр: считаем по реальной высоте букв
  ctx.font = `600 260px ${SERIF}`;
  const topN = numY - ctx.measureText(String(n)).actualBoundingBoxAscent;
  ctx.font = `600 104px ${SERIF}`;
  const wy = topN + ctx.measureText('World').actualBoundingBoxAscent;
  text(ctx, 'World', W - 72, wy, { font: `600 104px ${SERIF}`, color: C.amber, align: 'right' });
  text(ctx, 'карта ваших путешествий', W - 76, wy + 44, { font: `400 28px ${SANS}`, color: C.ink2, align: 'right' });
  const cv = store.continentsVisited;
  factLine(ctx, [[cities, plural(cities, 'город', 'города', 'городов')], [store.worldPercent + '%', 'мира'], [cv, plural(cv, 'континент', 'континента', 'континентов')]], 78, numY + 92);
  if (owner) text(ctx, owner, 80, numY + 168, { font: `600 56px ${SERIF}`, color: C.ink });

  // флаги: все страны, по континентам, внутри — по первой поездке; поверх нижней части глобуса
  const ordered = [...cs].sort((a, b) =>
    (CONT_ORDER.indexOf(a.continent) - CONT_ORDER.indexOf(b.continent)) ||
    ((firstYear(a) || 9999) - (firstYear(b) || 9999)) ||
    a.name.localeCompare(b.name, 'ru'));
  const gridW = W - 140, bottom = 1820;
  let fh = 380;
  while (fh < 900 && flagLayout(n, gridW, fh).s < 104) fh += 20;
  const { rows, s: cell } = flagLayout(n, gridW, fh);
  flagGrid(ctx, ordered.map(co => co.iso2), { top: bottom - rows * cell, maxW: gridW, maxH: fh });

  return c;
}

export async function countryCard({ country: co, store, rings, facts, photoBlob, photo = null }) {
  await fontsReady();
  const { c, ctx } = base();
  // текстовый блок считаем заранее и прижимаем к подвалу: без пустого низа, карта получает всё остальное
  const fs = (facts.length > 1 ? facts.slice(1) : facts).slice(0, 2);
  const places = co.places.slice(0, 3);
  const cityStr = co.cities.map(x => x.name).join(', ');
  const nL = countLines(ctx, co.name, W - 140, 2, `600 92px ${SERIF}`);
  const cL = co.cities.length ? countLines(ctx, cityStr, W - 148, 3, `500 36px ${SANS}`) : 0;
  const fL = fs.reduce((s, f) => s + 20 + countLines(ctx, f, W - 148, 3, `400 32px ${SANS}`) * 44, 0);
  const block = 120 + nL * 96 - 40 + 160 + (cL ? cL * 48 + 14 : 0) + places.length * 54 + (places.length ? 16 : 0) + fL;
  const y0 = Math.round(Math.min(1180, Math.max(820, 1735 - block)));   // базовая линия флага
  const textTop = y0 - 110;

  if (photoBlob) {
    const img = await createImageBitmap(photoBlob);
    const ph = textTop + 320, s = Math.max(W / img.width, ph / img.height);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, ph); ctx.clip();
    ctx.drawImage(img, (W - img.width * s) / 2, Math.min(0, (ph - img.height * s) / 3), img.width * s, img.height * s);
    ctx.restore();
  } else {
    const rs = rings.get(co.id) || [];
    const tmp = new Globe(document.createElement('canvas'), { maxDpr: 1 });
    const fit = tmp.fitFor(rs, co.cities) || { lon: 0, lat: 0, rad: 0.3 };
    const half = Math.min(W / 2 - 120, textTop / 2 - 80);
    // R — пикселей на радиан; больше 7000 снимок NASA уже размыт
    const R = Math.min(7000, half / Math.sin(Math.min(1.3, Math.max(fit.rad, 0.008))));
    countryMap(ctx, { co, store, rings, R, lon: fit.lon, lat: fit.lat, cx: W / 2, cy: Math.round(textTop * 0.5) + 40, photo, small: fit.rad * R < 18 });
  }
  // мягкое затемнение под текстом — без перелома: несколько ступеней, карта уходит в ночь плавно
  const gy = textTop - 380, gr = ctx.createLinearGradient(0, gy, 0, H);
  [[0, 0], [0.16, 0.22], [0.32, 0.55], [0.46, 0.8], [0.62, 0.9], [1, 0.94]].forEach(([o, a]) => gr.addColorStop(o, `rgba(11, 19, 43,${a})`));
  ctx.fillStyle = gr; ctx.fillRect(0, gy, W, H - gy);

  let y = y0;
  ctx.font = `120px ${SANS}`; ctx.textAlign = 'left'; ctx.fillText(flag(co.iso2), 70, y);
  y += 120;
  ctx.font = `600 92px ${SERIF}`;
  y = wrap(ctx, co.name, 72, y, W - 140, 96, 2, `600 92px ${SERIF}`, C.ink) - 40;
  text(ctx, co.region || CONTINENTS[co.continent], 74, y + 10, { font: `500 32px ${SANS}`, color: C.ink2 });
  y += 110;

  const fy = firstYear(co);
  const sts = [];
  const g = store.data?.gender, gw = (pl, m, f) => g === 'm' ? m : g === 'f' ? f : pl;
  if (co.status === 'wish') sts.push(['', gw('хотим поехать', 'хочу поехать', 'хочу поехать')]);
  else if (co.status === 'lived' && co.lived) sts.push(['', co.lived.to == null ? `${gw('живём', 'живу', 'живу')} с ${co.lived.from}` : `${gw('жили', 'жил', 'жила')} ${co.lived.from}–${co.lived.to}`]);
  else if (fy) sts.push(['', `впервые в ${fy}`]);
  if (co.cities.length) sts.push([co.cities.length, plural(co.cities.length, 'город', 'города', 'городов')]);
  if (co.places.length) sts.push([co.places.length, plural(co.places.length, 'место', 'места', 'мест')]);
  factLine(ctx, sts.slice(0, 3), 74, y - 20);
  y += 50;

  if (co.cities.length) {
    y = wrap(ctx, cityStr, 74, y, W - 148, 48, 3, `500 36px ${SANS}`, C.ink) + 14;
  }
  for (const p of places) {
    ctx.fillStyle = PLACE_KINDS[p.kind]?.color || C.pin;
    ctx.beginPath(); ctx.arc(84, y - 3, 9, 0, 7); ctx.fill();
    text(ctx, `${p.name}${p.city ? ', ' + p.city : ''}`, 110, y + 8, { font: `500 34px ${SANS}`, color: C.ink });
    y += 54;
  }
  if (places.length) y += 16;
  for (const f of fs) {
    if (y > 1720) break;
    y = wrap(ctx, f, 74, y + 10, W - 148, 44, 3, `400 32px ${SANS}`, C.ink2) + 10;
  }
  // MRZ — английское имя страны (PORTUGAL), а не транслит (PORTUGALIIA)
  footer(ctx, mrz(`V<${co.iso2}<${mrzName(enName(co.iso2)) || translit(co.name)}`).slice(0, 26));
  return c;
}

// Паспорт города: фото города (или крупный спутниковый снимок местности), штамп на шве, факты строкой.
export async function cityCard({ country: co, city: x, store, rings, photoBlob, photo, photosCount = 0 }) {
  await fontsReady();
  const { c, ctx } = base();
  const ys = x.years || [];
  const places = co.places.filter(p => p.city === x.name);
  const rich = (ys.length ? 1 : 0) + (photosCount ? 1 : 0) + places.length + (x.note ? 2 : 0);
  const top = rich >= 3 ? 1080 : 1300;
  ctx.fillStyle = C.bg1; ctx.fillRect(0, 0, W, H);
  if (photoBlob) {
    const img = await createImageBitmap(photoBlob);
    const s = Math.max(W / img.width, top / img.height);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, top); ctx.clip();
    ctx.drawImage(img, (W - img.width * s) / 2, Math.min(0, (top - img.height * s) / 3), img.width * s, img.height * s);
    ctx.restore();
  } else {
    // крупно: около 2 000 км в кадре, город в центре
    const R = 3000, cy = Math.round(top * 0.48);
    const snap = photo ? photo(W, top, R, x.lon, x.lat, W / 2, cy) : null;
    if (snap) ctx.drawImage(snap, 0, 0);
    const cv = document.createElement('canvas');
    const g = new Globe(cv, { maxDpr: 1, decor: false, lon0: x.lon, lat0: x.lat });
    g.lo = rings; g.hi = rings; g.resize(W, top, W / 2, cy, R); g.k = 1;
    g.styles = new Map(store.all.map(o => [o.id, o.status])); g.selected = co.id; g.showLabels = false;
    if (snap) g.textured = 'day';
    g.pins = []; g.render(); ctx.drawImage(cv, 0, 0);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, cy, 18, 0, 7); ctx.fill();
    ctx.fillStyle = C.pin; ctx.beginPath(); ctx.arc(W / 2, cy, 13, 0, 7); ctx.fill();
    ctx.save(); ctx.font = `600 34px ${SANS}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(5, 10, 25,0.9)'; ctx.lineJoin = 'round';
    ctx.strokeText(x.name, W / 2 + 30, cy + 12); ctx.fillStyle = C.ink; ctx.fillText(x.name, W / 2 + 30, cy + 12); ctx.restore();
  }
  const g = ctx.createLinearGradient(0, top * 0.55, 0, top + 2);
  g.addColorStop(0, 'rgba(11, 19, 43,0)'); g.addColorStop(1, C.bg1);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, top + 2);

  // штамп на шве фото и текста
  stampAt(ctx, W - 200, top, 110, ys.length ? 'ВПЕРВЫЕ' : 'ГОРОД', co.iso2, ys.length ? ys[0] : x.name, -0.17);

  // текстовый блок прижат к подвалу
  const sts = [];
  if (ys.length) sts.push(['', ys.length > 1 ? `впервые в ${ys[0]}, поездок: ${ys.length}` : `впервые в ${ys[0]}`]);
  if (photosCount) sts.push([photosCount, 'фото']);
  if (places.length) sts.push([places.length, plural(places.length, 'место', 'места', 'мест')]);
  const pl = places.slice(0, 3);
  const blockH = 60 + 120 + (sts.length ? 70 : 0) + (x.note ? 110 : 0) + pl.length * 54;
  let y = Math.max(top + 70, 1740 - blockH);
  text(ctx, `${flag(co.iso2)}  ${co.name}`, 74, y, { font: `500 38px ${SANS}`, color: C.ink2 });
  y = wrap(ctx, x.name, 72, y + 120, W - 140, 110, 2, `600 112px ${SERIF}`, C.ink) - 20;
  if (sts.length) { factLine(ctx, sts, 74, y + 40); y += 90; }
  if (x.note) y = wrap(ctx, `«${x.note}»`, 74, y + 20, W - 148, 48, 2, `italic 500 40px ${SERIF}`, C.ink) + 20;
  for (const p of pl) {
    ctx.fillStyle = PLACE_KINDS[p.kind]?.color || C.pin;
    ctx.beginPath(); ctx.arc(84, y - 3, 9, 0, 7); ctx.fill();
    text(ctx, p.name, 110, y + 8, { font: `500 34px ${SANS}`, color: C.ink });
    y += 54;
  }
  const latS = `${Math.abs(x.lat).toFixed(1)}°${x.lat >= 0 ? 'N' : 'S'}`, lonS = `${Math.abs(x.lon).toFixed(1)}°${x.lon >= 0 ? 'E' : 'W'}`;
  footer(ctx, `${latS}  ${lonS}`);
  return c;
}
