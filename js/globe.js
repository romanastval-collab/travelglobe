// Ночной глобус: ортографическая проекция на canvas с отсечением по горизонту.
const D2R = Math.PI / 180;
// v78 (схема C): капля = страна, круг = город/группа. Город — кремовая точка (цвет надписей атласа) с ночным кантом;
// крем к янтарной заливке 4.7:1, к океану 10.6:1, на снегу «Спутника» держит кант.
export const PIN = '#F3F0EA', PIN_EDGE = '#0B132B';
// v98 (решение Романа, вариант 6 с правками консилиума): кластер «Пути» — кремовый круг --pin (тот же крем, что у городов и капель
// «Стран»), янтарное кольцо цвета дуг строго 2 px, снаружи ночной кант ~1 px (отделяет от янтарной заливки, 9:1 — не убирать),
// цифры ночные 16:1. Внешний радиус как у прежнего кластера (кант съедает 1 px крема) — круги не крупнее, маяк дома громче.
export const CL_FILL = PIN, CL_RING = '#F2A541', CL_INK = PIN_EDGE, CL_RING_W = 2, CL_EDGE = PIN_EDGE;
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
// v94 (решение Романа, вариант B «янтарный маяк с домиком») — дом во вкладке «Путь»; v96 — на всех вкладках с глобусом.
// Нынешний: янтарное свечение → ночной ореол 4.5 px с тенью (отделяет маяк от янтарной суши и узла дуг) →
// песочный кант 1.5 px → янтарный круг → ночной домик. Кластер (v98) — наоборот: кремовый круг в янтарном кольце, цифра.
// Бывший: ночной ореол, ночной круг, янтарное кольцо ПУНКТИРОМ, контурный янтарный домик с прозрачной заливкой —
// от кластера (сплошное кольцо и цифра) отличается и формой кольца, и значком, в т. ч. в ч/б.
const HB_NIGHT = '#0B132B', HB_AMB = '#F2A541', HB_SAND = '#F4D6B0';
function beaconHome(ctx, x, y, r, old, big) {
  const hs = big ? 1.18 : 1.05;   // крупно (R ≥ 900) домик на ~12 % больше
  if (!old) {
    const g = ctx.createRadialGradient(x, y, r + 3, x, y, r + 15);
    g.addColorStop(0, 'rgba(242,165,65,0.5)'); g.addColorStop(1, 'rgba(242,165,65,0)');
    ctx.beginPath(); ctx.arc(x, y, r + 15, 0, 7); ctx.fillStyle = g; ctx.fill();
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1;
    ctx.beginPath(); ctx.arc(x, y, r + 4.5, 0, 7); ctx.fillStyle = HB_NIGHT; ctx.fill(); ctx.restore();
    ctx.beginPath(); ctx.arc(x, y, r + 1.5, 0, 7); ctx.fillStyle = HB_SAND; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = HB_AMB; ctx.fill();
    houseGlyph(ctx, x, y + 0.3, hs, HB_NIGHT);
  } else {
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
    ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 7); ctx.fillStyle = 'rgba(11,19,43,0.92)'; ctx.fill(); ctx.restore();
    ctx.save(); ctx.setLineDash([3, 2.4]);
    ctx.beginPath(); ctx.arc(x, y, r + 0.5, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = HB_AMB; ctx.stroke(); ctx.restore();
    houseGlyph(ctx, x, y + 0.3, hs * 0.95, 'rgba(242,165,65,0.3)', HB_AMB, 1.5);
  }
}

// v105 (решение Романа): место рождения — тихий маркер в стиле маяков, но отличимый: ночной ореол с тенью, ночной круг,
// сплошное янтарное кольцо 1,5 px и янтарная звёздочка. Меньше маяка дома (r = 6,5 против 9) и без свечения; от бывшего дома
// (пунктир, домик) и кластера (кремовый круг, цифра) отличается значком — и в ч/б тоже. badge — значок на краю маяка дома
function starPath(ctx, x, y, R, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; ctx.lineTo(x + q * Math.cos(a), y + q * Math.sin(a)); }
  ctx.closePath();
}
export const BORN_R = 6.5;
function bornMark(ctx, x, y, r) {
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
  ctx.beginPath(); ctx.arc(x, y, r + 2.5, 0, 7); ctx.fillStyle = 'rgba(11,19,43,0.94)'; ctx.fill(); ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.lineWidth = 1.5; ctx.strokeStyle = HB_AMB; ctx.stroke();
  starPath(ctx, x, y + 0.4, r * 0.7, r * 0.29); ctx.fillStyle = HB_AMB; ctx.fill();
}

export function cityDot(ctx, x, y, r, edge = 1.5) {
  ctx.beginPath(); ctx.arc(x, y, r + edge, 0, 7); ctx.fillStyle = PIN_EDGE; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = PIN; ctx.fill();
}
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// пин места — янтарная «капля» с тёмной точкой (макет «Места · А»); s — масштаб (1 = 28 pt высотой)
export const PLACE = '#F2A541';
// v48: метка страны «Хочу» во вкладке «Планы» — та же капля, голубая #5BC0DE (цвет планов), меньше места
export const WISH = '#5BC0DE';
// кант капли не тоньше 1.4 px и на мелких каплях общего вида (крем на снегу держится только им)
export function placeDrop(ctx, x, y, s = 1, color = PLACE) {
  const r = 10 * s, cy = y - 18 * s;
  const p = new Path2D();
  p.moveTo(x, y); p.bezierCurveTo(x - 2.5 * s, y - 5 * s, x - r, cy + 6.5 * s, x - r, cy); p.arc(x, cy, r, Math.PI, 0); p.bezierCurveTo(x + r, cy + 6.5 * s, x + 2.5 * s, y - 5 * s, x, y); p.closePath();
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 5 * s; ctx.shadowOffsetY = 1.5 * s; ctx.fillStyle = color; ctx.fill(p); ctx.restore();
  ctx.lineWidth = Math.max(1.4, 1.4 * s); ctx.strokeStyle = 'rgba(11, 19, 43,0.9)'; ctx.stroke(p);
  ctx.fillStyle = '#0B132B'; ctx.beginPath(); ctx.arc(x, cy, 3.6 * s, 0, 7); ctx.fill();
}
// с этого приближения места, которые всё ещё лежат друг на друге, раскрываются веером
export const SPREAD_K = 60;
// v76: капля страны на «Странах»: на общем виде мельче (34 страны в Европе не сливаются), при приближении — как у «Хочу»
// v104: проявление пина на заставке: прозрачность 0 → 1 (ease-out), масштаб 0,6 → 1 с небольшим перелётом (~4%) — «приземление»
const now0 = () => performance.now();
const eOutQ = (x) => 1 - (1 - x) * (1 - x) * (1 - x);
const introAlpha = (p) => p >= 1 ? 1 : eOutQ(Math.min(1, p / 0.7));
const introScale = (p) => { const c1 = 1.70158, c3 = c1 + 1, x = p - 1; return 0.6 + 0.4 * (1 + c3 * x * x * x + c1 * x * x); };
const dropScale = (R) => R < 200 ? 0.52 : R < 260 ? 0.58 : R < 520 ? 0.68 : 0.8;
// страна шире этой доли экрана (приблизили к ней) показывает все свои города
const DROP_OPEN = 0.5, DROP_OPEN_K = 1.8;
// капля, закрытая другой больше чем на эту долю, становится точкой
const DROP_OVER = 0.3;
// несколько мест рядом — кружок с числом над точкой
export function placeCluster(ctx, x, y, n, font, s = 1) {
  const cy = y - 14 * s;
  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 5 * s; ctx.shadowOffsetY = 1.5 * s;
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(x, cy, 14 * s, 0, 7); ctx.fill(); ctx.restore();
  ctx.fillStyle = PLACE; ctx.beginPath(); ctx.arc(x, cy, 12 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#0B132B'; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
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
export function prepareRings(raw) {
  const byId = new Map();
  for (const id in raw) {
    const rings = [];
    for (let flat of raw[id]) {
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
    this.born = null;                 // v105: место рождения { name, lon, lat, yrs } — «Страны» и «Путь», тихий маркер-звёздочка (bornMark)
    this.oldHomes = [];               // v79: бывшие дома («Путь», v96 — и «Страны»); рисуются пунктирным маяком (beaconHome)
    this.pathMode = false;            // v94: вкладка «Путь» (v96: маяк дома — на всех вкладках, флаг для отладки)
    this.wishMarks = [];              // v48: метки стран «Хочу» {lon,lat,name,country} — видны только в «Планах»
    this.plans = 0;                   // 0 — свои страны и города, 1 — «Хочу» (вкладка «Планы»); между ними — кроссфейд
    this._plansTo = 0; this._plansAnim = null;
    this.interacting = false;
    this.dirty = true;
    this.stars = [];
    this.showLabels = true;
    this.decor = opts.decor !== false;
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 70; i++) this.stars.push([rnd(), rnd(), rnd() * 1.2 + 0.4, 0.25 + rnd() * 0.5]);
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
    if (this._fl === this.lon0 && this._fp === this.lat0) return;
    this._fl = this.lon0; this._fp = this.lat0;
    const l = this.lon0 * D2R, p = this.lat0 * D2R;
    this.c0 = Math.cos(l); this.s0 = Math.sin(l); this.cp = Math.cos(p); this.sp = Math.sin(p);
  }
  view(X, Y, Z) {
    const W = X * this.c0 + Y * this.s0;
    return [Y * this.c0 - X * this.s0, this.cp * Z - this.sp * W, this.sp * Z + this.cp * W];
  }
  // плоская карта (равнопромежуточная): масштаб = R пикселей на радиан, как в центре глобуса
  get fs() { return this.R; }
  wrapLon(d) { return ((d % 360) + 540) % 360 - 180; }
  project(lon, lat) {
    if (this.flat) {
      const k = this.fs * D2R;
      return { x: this.cx + this.wrapLon(lon - this.lon0) * k, y: this.cy - (lat - this.lat0) * k, visible: true, z: 1 };
    }
    this.frame();
    const v = toVec(lon, lat), p = this.view(v[0], v[1], v[2]);
    return { x: this.cx + this.R * p[0], y: this.cy - this.R * p[1], visible: p[2] > 0, z: p[2] };
  }
  invert(sx, sy) {
    if (this.flat) {
      const k = this.fs * D2R, lat = this.lat0 + (this.cy - sy) / k;
      if (lat > 90 || lat < -90) return null;
      return [this.wrapLon(this.lon0 + (sx - this.cx) / k), lat];
    }
    const x = (sx - this.cx) / this.R, y = (this.cy - sy) / this.R, r2 = x * x + y * y;
    if (r2 > 1) return null;
    const z = Math.sqrt(1 - r2);
    this.frame();
    const Z = this.cp * y + this.sp * z, W = -this.sp * y + this.cp * z;
    const X = W * this.c0 - x * this.s0, Y = W * this.s0 + x * this.c0;
    return [Math.atan2(Y, X) / D2R, Math.asin(Math.max(-1, Math.min(1, Z))) / D2R];
  }

  hitTest(sx, sy, ids) {
    const ll = this.invert(sx, sy);
    if (!ll) return null;
    return this.countryAt(ll[0], ll[1], ids);
  }
  // страна по координатам — по контурам, без сети (v59: и для импорта фото по геометкам)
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
    return best;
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

  ringPath(path, r, R, cx, cy) {
    const { xyz, n } = r;
    // [x,y,isCut] — общий буфер на все контуры (без новых массивов на каждый кадр)
    let out = this._out;
    if (!out || out.length < n * 6 + 6) out = this._out = new Float64Array(Math.max(n * 6 + 6, out ? out.length * 2 : 4096));
    let o = 0;
    const c0 = this.c0, s0 = this.s0, cp = this.cp, sp = this.sp;
    let px, py, pz, qx, qy, qz;
    { const X = xyz[3 * (n - 1)], Y = xyz[3 * (n - 1) + 1], Z = xyz[3 * (n - 1) + 2], W = X * c0 + Y * s0;
      px = Y * c0 - X * s0; py = cp * Z - sp * W; pz = sp * Z + cp * W; }
    for (let i = 0; i < n; i++) {
      const X = xyz[3 * i], Y = xyz[3 * i + 1], Z = xyz[3 * i + 2], W = X * c0 + Y * s0;
      qx = Y * c0 - X * s0; qy = cp * Z - sp * W; qz = sp * Z + cp * W;
      const pin = pz >= 0, qin = qz >= 0;
      if (pin !== qin) {
        const t = pz / (pz - qz);
        const ix = px + t * (qx - px), iy = py + t * (qy - py);
        const L = Math.hypot(ix, iy) || 1;
        out[o++] = ix / L; out[o++] = iy / L; out[o++] = 1;
      }
      if (qin) { out[o++] = qx; out[o++] = qy; out[o++] = 0; }
      px = qx; py = qy; pz = qz;
    }
    const m = o / 3;
    if (m < 3) return;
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
          path.lineTo(cx + R * Math.cos(ang), cy - R * Math.sin(ang));
        }
        lx = Math.cos(a0 + d); ly = Math.sin(a0 + d);
      } else if (i < m) {
        lx = out[3 * b]; ly = out[3 * b + 1];
        path.lineTo(cx + R * lx, cy - R * ly);
      }
    }
    path.closePath();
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
    for (let lon = -180; lon < 180; lon += 30) { const pts = []; for (let la = -80; la <= 80; la += 4) pts.push([lon, la]); line(pts); }
    for (let lat = -60; lat <= 60; lat += 30) { const pts = []; for (let lo = -180; lo <= 180; lo += 4) pts.push([lo, lat]); line(pts); }
    ctx.strokeStyle = 'rgba(91, 170, 222,0.10)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  render() {
    this.stepPlans();
    if (this.beforeRender) this.beforeRender(this);
    const ctx = this.ctx, dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.w, this.h);
    this.frame();
    const R = this.R, cx = this.cx, cy = this.cy;

    if (this.decor) {
      // звёзды
      for (const [x, y, r, a] of (this.flat ? [] : this.stars)) {
        if (this.textured && Math.hypot(x * this.w - cx, y * this.h - cy) < R * 1.02) continue;
        ctx.fillStyle = `rgba(255,255,255,${a})`;
        ctx.beginPath(); ctx.arc(x * this.w, y * this.h, r, 0, 7); ctx.fill();
      }
      // свечение атмосферы
      if (!this.textured && !this.flat && R < 3 * Math.max(this.w, this.h)) {
        const g = ctx.createRadialGradient(cx, cy, R * 0.92, cx, cy, R * 1.16);
        g.addColorStop(0, 'rgba(91, 192, 222,0.34)');
        g.addColorStop(0.35, 'rgba(91, 192, 222,0.11)');
        g.addColorStop(1, 'rgba(91, 192, 222,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.16, 0, 7); ctx.fill();
      }
    }
    const T = this.textured;
    // океан (в режиме «схема»; в фото-режимах под нами Земля на WebGL)
    const lx = cx - R * 0.3, ly = cy - R * 0.35;
    if (!T && !this.flat) {
      const og = ctx.createRadialGradient(lx, ly, 0, lx, ly, R * 1.5);
      og.addColorStop(0, '#223050'); og.addColorStop(1, '#0B132B');   // «Схема»: вода темнее суши #2E3D5E, как на плоской карте
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    }

    ctx.save();
    const FL = this.flat, fk = this.fs * D2R;
    if (FL) {
      const top = cy - (90 - this.lat0) * fk, bot = cy + (90 + this.lat0) * fk;
      ctx.beginPath(); ctx.rect(0, top, this.w, bot - top); ctx.clip();
      if (!T) { ctx.fillStyle = '#121B33'; ctx.fillRect(0, top, this.w, bot - top); }
    } else {
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.clip();
      if (!T) this.graticule(ctx, R, cx, cy);
    }

    const src = ((this.interacting || this.moving) && this.lo) ? this.lo : (this.hi || this.lo);
    // «Путь»: страна загорается ~0,7 с — обводка песком → заливка янтарём со вспышкой → обычный вид
    const ig = this.ignite, igP = ig ? Math.min(1, (performance.now() - ig.t0) / ig.dur) : 1;
    if (ig && igP >= 1) this.ignite = null;
    // v60 (dev.md п.5): вспышка не перестраивает мир на каждом кадре — контуры перестраиваются только на границе фаз
    // (до 0,45 — страна без заливки, после — обычная), а сама вспышка рисуется поверх по кэшированному контуру paths.ign
    const igOn = ig && igP < 1, igPh = igOn ? (igP < 0.45 ? 'a' : 'b') : '';
    const igKey = igOn ? (ig.ids ? [...ig.ids].join() : ig.id) + igPh : '';
    const igHas = (id) => igOn && (ig.ids ? ig.ids.has(id) : id === ig.id);
    if (src) {
      // контуры кэшируются: если вид, данные и выделение не менялись (догрузилась картинка, сменилась подпись) — те же Path2D
      const pk = this._pk || (this._pk = {});
      const same = pk.ig === igKey && pk.src === src && pk.styles === this.styles && pk.sel === this.selected && pk.flat === FL &&
        pk.lon === this.lon0 && pk.lat === this.lat0 && pk.R === R && pk.cx === cx && pk.cy === cy && pk.w === this.w && pk.h === this.h;
      const paths = same ? pk.paths : { base: new Path2D(), visited: new Path2D(), lived: new Path2D(), wish: new Path2D(), dim: new Path2D(), transit: new Path2D(), sel: new Path2D(), ign: new Path2D() };
      if (!same) Object.assign(pk, { ig: igKey, src, styles: this.styles, sel: this.selected, flat: FL, lon: this.lon0, lat: this.lat0, R, cx, cy, w: this.w, h: this.h, paths });
      if (!same) for (const [id, rings] of src) {
        let st = this.styles.get(id);
        const igHere = igHas(id);
        if (igHere && igP < 0.45) st = null;                 // первая фаза: заливки ещё нет, только контур
        const key = id === this.selected && !(igHere && igP < 0.45) ? 'sel' : (st || 'base');
        for (const r of rings) {
          if (igHere) { if (FL) this.ringPathFlat(paths.ign, r); else this.ringPath(paths.ign, r, R, cx, cy); }
          if (FL) { if (fk * r.rad / D2R < 0.35 && key === 'base') continue; this.ringPathFlat(paths[key], r); continue; }
          const c = r.c, v = this.view(c[0], c[1], c[2]);
          if (v[2] < -r.sinRad) continue;                   // целиком за горизонтом
          if (r.rad < 1.4 && v[2] > 0) {                     // за краем экрана
            const sx = cx + R * v[0], sy = cy - R * v[1], rr = R * r.sinRad + 4;
            if (sx + rr < 0 || sx - rr > this.w || sy + rr < 0 || sy - rr > this.h) continue;
          }
          if (R * r.sinRad < 0.35 && key === 'base') continue; // пылинки
          this.ringPath(paths[key], r, R, cx, cy);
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
        const night = this.textured === 'night';
        // обводки ~2 px и заметная заливка — карта читается и на солнце
        const lw = Math.min(2, 1.3 + R / 1200);
        ctx.strokeStyle = night ? 'rgba(170, 215, 232,0.13)' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 0.6; ctx.stroke(paths.base);
        // свои страны гаснут в «Планах»: их обводка уходит в тонкую границу, как у чужих
        if (aMine < 1) { ctx.globalAlpha = 1 - aMine; ctx.stroke(paths.visited); ctx.stroke(paths.lived); ctx.stroke(paths.transit); }
        if (aMine > 0) {
          ctx.globalAlpha = aMine;
          ctx.fillStyle = night ? 'rgba(242, 165, 65,0.14)' : 'rgba(242, 165, 65,0.18)'; ctx.fill(paths.visited);
          ctx.strokeStyle = 'rgba(242, 165, 65,0.9)'; ctx.lineWidth = lw; ctx.stroke(paths.visited);
          // v79: «Путь» с выбранной страной — остальные свои страны приглушены: тонкий янтарный контур без заливки
          ctx.strokeStyle = 'rgba(242, 165, 65,0.32)'; ctx.lineWidth = 1; ctx.stroke(paths.dim);
          // v102: «Только транзит» — янтарный пунктирный контур, заливка едва заметна (на снимке свечение слабое, как у dim)
          ctx.fillStyle = 'rgba(242, 165, 65,0.06)'; ctx.fill(paths.transit);
          ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(242, 165, 65,0.85)'; ctx.lineWidth = Math.max(1.2, lw - 0.4); ctx.stroke(paths.transit); ctx.restore();
          // «Жили» — песок: своя заливка, а не янтарная, как у «Были»
          ctx.fillStyle = 'rgba(244, 214, 176,0.22)'; ctx.fill(paths.lived);
          ctx.strokeStyle = '#F4D6B0'; ctx.lineWidth = lw; ctx.stroke(paths.lived);
        }
        // «Хочу» (только в «Планах»): голубая заливка и сплошная граница на тёмной подложке — видна и на океане
        ctx.globalAlpha = 1 - aWish;
        ctx.strokeStyle = night ? 'rgba(170, 215, 232,0.13)' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 0.6; ctx.stroke(paths.wish);
        if (aWish > 0) {
          ctx.globalAlpha = aWish;
          ctx.fillStyle = 'rgba(91, 192, 222,0.22)'; ctx.fill(paths.wish);
          ctx.strokeStyle = 'rgba(11, 19, 43,0.55)'; ctx.lineWidth = lw + 2; ctx.stroke(paths.wish);
          ctx.strokeStyle = '#5BC0DE'; ctx.lineWidth = 2; ctx.stroke(paths.wish);   // v50: сплошная граница (решение Романа)
        }
        ctx.globalAlpha = 1;
        // выбранная: заливка цветом статуса, белая обводка 3 px без свечения
        ctx.fillStyle = selSt === 'wish' ? 'rgba(91, 192, 222,0.22)' : selSt === 'lived' ? 'rgba(244, 214, 176,0.22)' : selSt ? 'rgba(242, 165, 65,0.18)' : 'rgba(243, 240, 234,0.08)'; ctx.fill(paths.sel);
        ctx.strokeStyle = '#F3F0EA'; ctx.lineWidth = 3; ctx.stroke(paths.sel);
      } else {
      ctx.fillStyle = '#2E3D5E'; ctx.fill(paths.base); ctx.fill(paths.dim); ctx.fill(paths.transit); ctx.fill(paths.visited); ctx.fill(paths.lived); ctx.fill(paths.wish);
      if (aMine > 0) {
        ctx.globalAlpha = aMine;
        ctx.fillStyle = '#F2A541'; ctx.fill(paths.visited);
        ctx.fillStyle = '#F4D6B0'; ctx.fill(paths.lived);
        ctx.globalAlpha = aMine * 0.3; ctx.fillStyle = '#F2A541'; ctx.fill(paths.dim);
        ctx.globalAlpha = aMine * 0.25; ctx.fill(paths.transit);   // v102: транзит — заливка ~25%, пунктир ниже
      }
      if (aWish > 0) { ctx.globalAlpha = aWish; ctx.fillStyle = 'rgba(91, 192, 222,0.38)'; ctx.fill(paths.wish); }
      ctx.globalAlpha = 1;
      ctx.fillStyle = selSt === 'wish' ? 'rgba(91, 192, 222,0.45)' : selSt === 'lived' ? '#F4D6B0' : selSt ? '#F2A541' : '#3A506B';
      ctx.fill(paths.sel);
      const bw = Math.min(1.2, 0.5 + R / 2000);
      ctx.strokeStyle = 'rgba(11, 19, 43,0.85)'; ctx.lineWidth = bw;
      ctx.stroke(paths.base); ctx.stroke(paths.visited); ctx.stroke(paths.lived); ctx.stroke(paths.wish); ctx.stroke(paths.dim); ctx.stroke(paths.transit);
      if (aMine > 0) { ctx.save(); ctx.globalAlpha = aMine; ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(242, 165, 65,0.9)'; ctx.lineWidth = 1.4; ctx.stroke(paths.transit); ctx.restore(); }
      if (aWish > 0) { ctx.globalAlpha = aWish; ctx.strokeStyle = 'rgba(91, 192, 222,0.9)'; ctx.lineWidth = 1.5; ctx.stroke(paths.wish); ctx.globalAlpha = 1; }
      ctx.strokeStyle = '#F3F0EA'; ctx.lineWidth = 2.5; ctx.stroke(paths.sel);
      }
      if (ig && igP < 1) {
        const ss = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
        const a1 = ss(0, 0.3, igP), flash = igP < 0.45 ? 0 : Math.sin(Math.PI * ss(0.45, 1, igP)) * (1 - ss(0.75, 1, igP) * 0.4);
        // снимок под страной уже «проснулся» (маска) — прикрываем его и открываем вместе со вспышкой
        if (T && igP < 0.6) { ctx.fillStyle = `rgba(11, 19, 43,${0.45 * (1 - ss(0.3, 0.6, igP))})`; ctx.fill(paths.ign); }
        if (flash > 0) { ctx.fillStyle = `rgba(242, 165, 65,${(0.5 * flash).toFixed(3)})`; ctx.fill(paths.ign); }
        ctx.strokeStyle = `rgba(244, 214, 176,${(a1 * (1 - ss(0.7, 1, igP))).toFixed(3)})`; ctx.lineWidth = 2.5; ctx.stroke(paths.ign);
      }
    }

    // затенение к краю
    if (!T && !FL) {
      const sh = ctx.createRadialGradient(lx, ly, R * 0.75, lx, ly, R * 1.45);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = sh;
      ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
    }
    ctx.restore();

    // ободок
    if (this.decor && !T && !FL) {
      ctx.strokeStyle = 'rgba(91, 192, 222,0.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    }

    if (this.drawArcs) this.drawArcs(ctx);   // v52: маршруты «Планов» — под пинами и каплями
    this.drawPins(ctx);
    this.dirty = !!this.ignite || !!this._ctr || !!this._plansAnim || !!this.pinsWave || !!this.pinIntro;   // пока страна загорается, кластеры сливаются или идёт кроссфейд «Планов» — рисуем каждый кадр
  }

  drawPins(ctx) {
    // v55: на заставке кружков городов нет, но дом рисуется тем же объектом, что и потом, — точка не мигает при переходе
    if (this.noPins) { this._drawnPins = []; if (this.home) this.drawHome(ctx, Math.max(3, Math.min(5.5, 2 + this.R / 300)), []); return; }
    const drawn = [];
    const R = this.R;
    const boxes = [];                       // занятые места: пины и подписи
    const hit = (bx) => boxes.some(b => !(bx[2] < b[0] || bx[0] > b[2] || bx[3] < b[1] || bx[1] > b[3]));
    const font = (w, px, fam) => `${w} ${px}px ${fam === 'serif' ? 'Cormorant, Georgia, serif' : 'Onest, -apple-system, system-ui, sans-serif'}`;
    const label = (text, x, y, color, f, halo = 3) => {
      ctx.font = f; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.lineWidth = halo; ctx.strokeStyle = 'rgba(5, 10, 25,0.9)'; ctx.lineJoin = 'round';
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
    const pinFade = (pin) => (ig && (ig.ids ? ig.ids.has(pin.country) : pin.country === ig.id) ? Math.max(0, Math.min(1, (igP - 0.45) / 0.4)) : 1) * (pin.lon != null ? waveA(pin) : 1) * introAlpha(introP(pin));
    // масштаб и «приземление» пина (только на заставке): 0,6 → 1 с лёгким перелётом; капля ещё и опускается на место на 5 px
    const pinPose = (pins) => { if (!this.pinIntro) return null; const p = Math.max(...pins.map(introP)); return p >= 1 ? null : { s: introScale(p), dy: -5 * (1 - eOutQ(p)) }; };
    const posed = (x, y, pose, drop, fn) => {
      if (!pose) return fn();
      ctx.save(); ctx.translate(x, y + (drop ? pose.dy : 0)); ctx.scale(pose.s, pose.s); ctx.translate(-x, -y); fn(); ctx.restore();
    };
    const size = Math.max(3, Math.min(5.5, 2 + R / 300));
    // v76: «Страны» — одна капля на страну (без кружков с числами); выбранная или крупно приближенная страна — все её города
    const dropMode = !!this.dropMode;
    const groups = dropMode ? this.dropGroups() : this.clusterGroups(R, (ig && igP < 1) || this.pinsWave || this.pinIntro ? pinFade : null);
    const now = performance.now(), tr = this._ctr, trE = tr ? Math.min(1, (now - tr.t0) / tr.dur) : 1;
    const ease = trE * trE * (3 - 2 * trE);
    const items = [];
    for (const g of groups) {
      const p = this.project(g.lon, g.lat);
      if (!p.visible || p.z < 0.02) continue;
      let x = p.x, y = p.y;
      if (trE < 1 && g.from) {   // плавное слияние/распад ~150 мс: от прежнего места кружка к новому
        const q = this.project(g.from[0], g.from[1]);
        if (q.visible) { x = q.x + (x - q.x) * ease; y = q.y + (y - q.y) * ease; }
      }
      if (x < -40 || y < -40 || x > this.w + 40 || y > this.h + 40) continue;
      const n = g.members.length;
      const r = n > 1 ? (n >= 50 ? 13 : n >= 10 ? 11 : 9) + CL_RING_W : size + (g.pin.photo ? 4.7 : 1.5);
      items.push({ x, y, ax: x, ay: y, z: p.z, n, r, members: g.members, pin: g.pin, drop: !!g.drop, open: !!g.open });
    }
    if (trE < 1) this.dirty = true;
    else this._ctr = null;
    // раздвигаем соседей (как в Apple Картах): несколько проходов «пружин», сдвиг не дальше ~1,6 радиуса
    if (this._lvl != null && !dropMode && items.length > 1) {
      // дом не двигается — кружки уступают ему место. v98: зона дома r + 6 (ореол маяка r + 4,5 и его тень) — кремовый кластер
      // встаёт в ~3,5 px от ночного ореола, а не впритык (при ночном круге кластера стык не был виден, при кремовом — слипался)
      const hp = this.home ? this.project(this.home.lon, this.home.lat) : null, hz = this.homeR(size) + 6;
      if (hp && hp.visible && hp.z > 0.02) items.push({ x: hp.x, y: hp.y, ax: hp.x, ay: hp.y, r: hz, fixed: true });
      for (const oh of this.oldHomes) { const q = this.project(oh.lon, oh.lat); if (q.visible && q.z > 0.02) items.push({ x: q.x, y: q.y, ax: q.x, ay: q.y, r: hz, fixed: true }); }
      if (this.born) { const q = this.project(this.born.lon, this.born.lat); if (q.visible && q.z > 0.02) items.push({ x: q.x, y: q.y, ax: q.x, ay: q.y, r: BORN_R + 4.5, fixed: true }); }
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
    if (dropMode) {
      const s = dropScale(R), placed = [];
      const drops = items.filter(it => it.drop).sort((a, b) => (b.open ? 1 : 0) - (a.open ? 1 : 0) || (a.pin.faint ? 1 : 0) - (b.pin.faint ? 1 : 0) || (b.pin.n || 0) - (a.pin.n || 0));   // v90 (v102: транзитная — уступает): капля открытой страны — всегда целиком
      for (const it of drops) {
        const bx = [it.x - 10 * s, it.y - 28 * s, it.x + 10 * s, it.y];
        const ar = (bx[2] - bx[0]) * (bx[3] - bx[1]);
        it.mini = placed.some(o => { const ix = Math.min(bx[2], o[2]) - Math.max(bx[0], o[0]), iy = Math.min(bx[3], o[3]) - Math.max(bx[1], o[1]); return ix > 0 && iy > 0 && ix * iy > DROP_OVER * ar; });
        if (!it.mini) placed.push(bx);
      }
      // v90: мини-точка у самого острия другой капли (Ватикан под каплей Италии в Риме) не рисуется — иначе у столицы второй кружок;
      // при приближении они расходятся
      const tips = drops.filter(it => !it.mini);
      for (const it of drops) if (it.mini && tips.some(t => Math.hypot(t.x - it.x, t.y - it.y) < 8)) it.hide = true;
    }
    items.sort((a, b) => (b.mini ? 1 : 0) - (a.mini ? 1 : 0) || a.y - b.y);
    const singles = [], lab = [];
    // v48: в «Планах» города гаснут вместе со своими странами; погасшие (меньше половины) не ловят касание
    const aMine = 1 - this.plans, aWish = this.plans;
    for (const it of (aMine > 0 ? items : [])) {
      if (it.hide) continue;
      // v102: «Только транзит» — капля, точка и кружок страны полупрозрачные (кластер — если в нём только транзит)
      const fa = (it.n > 1 ? it.members.every(m => m.faint) : it.pin && it.pin.faint) ? 0.5 : 1;
      const a = (it.z < 0.25 ? 0.45 : 1) * aMine * fa, live = aMine >= 0.5;
      ctx.globalAlpha = a;
      if (it.n > 1) {
        // v98: кант → янтарное кольцо → крем → ночная цифра; внешний край = it.r (как раньше). На «Схеме» (без снимка) кант 1.5 px:
        // там заливка «Были» — сплошной янтарь, и кольцо без канта сливается с ней
        const e = this.textured ? 1 : 1.5, r = it.r - CL_RING_W - e;
        if (this.pinsWave || this.pinIntro) ctx.globalAlpha = a * Math.max(...it.members.map(pinFade));
        const pose = pinPose(it.members); if (pose) { ctx.save(); ctx.translate(it.x, it.y); ctx.scale(pose.s, pose.s); ctx.translate(-it.x, -it.y); }
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
        ctx.beginPath(); ctx.arc(it.x, it.y, it.r, 0, 7); ctx.fillStyle = CL_EDGE; ctx.fill(); ctx.restore();
        ctx.beginPath(); ctx.arc(it.x, it.y, r + CL_RING_W, 0, 7); ctx.fillStyle = CL_RING; ctx.fill();
        ctx.beginPath(); ctx.arc(it.x, it.y, r, 0, 7); ctx.fillStyle = CL_FILL; ctx.fill();
        ctx.font = font(600, 11); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = CL_INK;
        ctx.fillText(String(it.n), it.x, it.y + 0.5);
        if (pose) ctx.restore();
        if (live) {
          boxes.push([it.x - it.r, it.y - it.r, it.x + it.r, it.y + it.r]);
          drawn.push({ x: it.x, y: it.y, pin: { kind: 'cluster', members: it.members } });
        }
      } else if (it.mini) {
        const f = pinFade(it.pin);
        ctx.globalAlpha = a * f;
        posed(it.x, it.y, pinPose([it.pin]), false, () => cityDot(ctx, it.x, it.y, size * 0.7, 1.4));   // мини-точка страны: тот же крем с кантом, что у капли
        if (live) drawn.push({ x: it.x, y: it.y, pin: { kind: 'drop', country: it.pin.country, label: it.pin.label } });
      } else if (it.drop) {
        // v76: капля страны — тот же рисунок, что у «Хочу» в «Планах», v78 — кремовая; на общем виде меньше (Европа не сливается);
        // тап открывает страну; подписи у капли нет — страну подписывает атласный слой
        const f = pinFade(it.pin), s = dropScale(pi && pi.R ? pi.R : R);   // v104: на заставке — размер капли как на месте (без ступенек на переезде)
        ctx.globalAlpha = a * f;
        posed(it.x, it.y, pinPose([it.pin]), true, () => placeDrop(ctx, it.x, it.y, s, PIN));
        if (live) {
          boxes.push([it.x - 10 * s, it.y - 28 * s, it.x + 10 * s, it.y + 1]);
          drawn.push({ x: it.x, y: it.y - 17 * s, tip: [it.x, it.y, s], pin: { kind: 'drop', country: it.pin.country, label: it.pin.label } });
          // v90: у открытой страны капля стоит на месте столицы-города — подписываем город, как его точку
          if (it.open && it.pin.label) lab.push({ x: it.x, y: it.y, pin: { label: it.pin.label, prio: 2 } });
        }
      } else {
        const f = pinFade(it.pin), sz = size * (0.4 + 0.6 * f);
        ctx.globalAlpha = a * f;
        // город — кремовая точка с ночным кантом 1.5 px; есть фото — второе кремовое кольцо в канте (янтарь занят статусом «Были»)
        posed(it.x, it.y, pinPose([it.pin]), false, () => {
          if (it.pin.photo) cityDot(ctx, it.x, it.y, sz + 3.2, 1.5);
          cityDot(ctx, it.x, it.y, sz, 1.5);
        });
        const e = it.r + 0.5;
        if (live) {
          boxes.push([it.x - e, it.y - e, it.x + e, it.y + e]);
          drawn.push({ x: it.x, y: it.y, pin: it.pin });
        }
        lab.push({ x: it.x, y: it.y, pin: it.pin });
        if (f >= 1 && it.z >= 0.25) singles.push(it);
      }
      ctx.globalAlpha = 1;
    }
    // v48: «Планы» — у каждой страны «Хочу» голубая капля в глубине контура; тап — открыть страну
    const wishAt = [];
    if (aWish > 0) {
      ctx.globalAlpha = aWish;
      for (const w of this.wishMarks) {
        const p = this.project(w.lon, w.lat);
        if (!p.visible || p.z < 0.05 || p.x < -20 || p.x > this.w + 20 || p.y < -20 || p.y > this.h + 40) continue;
        // v55: под шапкой со счётчиком метку не рисуем — плавно гаснет за 16 px до неё (дуга остаётся)
        const hb = this.headerBox; let ha = 1;
        if (hb && p.x + 10 > hb[0] && p.x - 10 < hb[2]) ha = Math.max(0, Math.min(1, (p.y - 26 - hb[3]) / 16));
        if (ha <= 0) continue;
        ctx.globalAlpha = aWish * ha;
        placeDrop(ctx, p.x, p.y, 0.85, WISH);
        ctx.globalAlpha = aWish;
        if (ha >= 1) wishAt.push({ x: p.x, y: p.y, w });
        if (aWish >= 0.5 && ha >= 0.5) {
          boxes.push([p.x - 10, p.y - 26, p.x + 10, p.y + 1]);
          drawn.push({ x: p.x, y: p.y - 14, pin: { kind: 'wish', country: w.country, label: w.name, wish: true } });
        }
      }
      ctx.globalAlpha = 1;
    }
    // 2б) при приближении — круглые миниатюры фото над пинами (до 12, ближние к центру важнее)
    if ((dropMode || this._lvl == null) && R >= 900 && aMine > 0 && !this.pinIntro) this.drawThumbs(ctx, singles, boxes, blocked, drawn, aMine);
    // дом
    for (const oh of this.oldHomes) {   // v104: бывший дом на заставке проявляется так же, как пины
      const p = introP(oh); ctx.globalAlpha = introAlpha(p);
      const q = this.pinIntro && p < 1 ? this.project(oh.lon, oh.lat) : null;
      posed(q ? q.x : 0, q ? q.y : 0, q ? { s: introScale(p), dy: 0 } : null, false, () => this.drawOldHome(ctx, size, drawn, oh));
      ctx.globalAlpha = 1;
    }
    if (this.home) this.drawHome(ctx, size, drawn);
    if (this.born) {   // v105: место рождения — поверх маяка (если совпало с домом, значок на его краю); на заставке проявляется, как пины
      const p = introP(this.born); ctx.globalAlpha = introAlpha(p);
      const q = this.pinIntro && p < 1 ? this.project(this.born.lon, this.born.lat) : null;
      posed(q ? q.x : 0, q ? q.y : 0, q ? { s: introScale(p), dy: 0 } : null, false, () => this.drawBorn(ctx, size, drawn));
      ctx.globalAlpha = 1;
    }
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
      if (g.m.length > 1 && this.k >= SPREAD_K) {
        // приблизили до предела, а места всё ещё рядом (в одном квартале) — раскрываем веером вокруг точки
        const n = g.m.length, rr = Math.max(30, n * 26 / (2 * Math.PI));
        ctx.save(); ctx.strokeStyle = 'rgba(243, 240, 234,0.75)'; ctx.lineWidth = 1.2;
        ctx.fillStyle = '#F3F0EA'; ctx.beginPath(); ctx.arc(g.x, g.y, 3, 0, 7); ctx.fill();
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
          label(w.name, o[4], cy, '#F4D6B0', f, 3);
        }
        ctx.globalAlpha = 1;
      }
      // 3) атласный слой: названия своих стран (гаснут в «Планах» вместе со странами)
      if (aMine > 0) ctx.globalAlpha = aMine;
      if (aMine > 0 && this.countryLabels && R > 450 && R < 2600) {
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
          if (this.textured) label(cl.name, x, y, '#F4D6B0', font(600, 15, 'serif'), 3);
          else {
            ctx.font = font(600, 15, 'serif'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
            ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(244, 214, 176,0.75)'; ctx.strokeText(cl.name, x, y);
            ctx.fillStyle = '#0B132B'; ctx.fillText(cl.name, x, y);
          }
        }
      }
      // 4) подписи городов по ступеням
      if (R >= 500) {
        const seen = new Set();   // у пина с миниатюрой две «точки тапа» — подписываем один раз, у пина
        let cand = lab.filter(d => d.pin.label && !seen.has(d.pin) && seen.add(d.pin));
        cand.sort((a, b) => (b.pin.prio || 0) - (a.pin.prio || 0) || (b.pin.photo ? 1 : 0) - (a.pin.photo ? 1 : 0));
        if (R < 1400) cand = cand.filter(d => d.pin.prio > 0 || d.pin.photo).slice(0, 12);
        ctx.font = font(500, 12);
        for (const d of cand) {
          const tw = ctx.measureText(d.pin.label).width;
          const g = d.pin.photo ? 13 : 9;   // у пина с фото двойное кольцо — подпись чуть дальше
          const opts = [[d.x + g, d.y - 8, d.x + g + 2 + tw, d.y + 8, d.x + g], [d.x - g - 2 - tw, d.y - 8, d.x - g, d.y + 8, d.x - g - tw], [d.x - tw / 2, d.y + g - 2, d.x + tw / 2, d.y + g + 14, d.x - tw / 2]];
          const o = opts.find(o => o[0] >= 4 && o[2] <= this.w - 4 && !hit(o) && !blocked(o)); if (!o) continue;
          boxes.push(o);
          label(d.pin.label, o[4], o[1] + 8, '#F3F0EA', font(500, 12), this.textured === 'day' ? 3.5 : 3);
        }
      }
      ctx.globalAlpha = 1;
    }
    this._drawnPins = drawn;
  }

  // v78: радиус дома — на ~2 px больше малого кластера (9 + кольцо 2): кружки «Пути» уступают ему место. v96: и на «Странах»/«Планах»
  homeR() { return 9; }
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
    const r = this.homeR(size), hp = this.homePulse || 0;
    if (hp > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 180);
      ctx.globalAlpha = hp * (0.25 + 0.2 * pulse); ctx.fillStyle = HB_AMB;
      ctx.beginPath(); ctx.arc(p.x, p.y, r + 7 + 3 * pulse, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    beaconHome(ctx, p.x, p.y, r, false, this.R >= 900);
    drawn.push({ x: p.x, y: p.y, pin: { ...this.home, kind: 'home' } });
  }

  // v105: место рождения. Ближе ~25 км к нынешнему или бывшему дому — маленький значок (r = 4,5) на правом верхнем краю маяка;
  // на капле страны (родился в столице) — такой же значок на головке капли
  drawBorn(ctx, size, drawn) {
    const b = this.born, p = this.project(b.lon, b.lat);
    if (!p.visible || p.z <= 0.02) return;
    const near = [this.home, ...this.oldHomes].find(o => o && o.lon != null && angularDistance(o.lon, o.lat, b.lon, b.lat) < 0.004);
    let x = p.x, y = p.y, r = BORN_R;
    // капля страны стоит в городе рождения (столица) — звёздочка значком на правом верхнем краю её головки, капля не закрыта
    const drop = near ? null : drawn.find(e => e.tip && Math.hypot(e.tip[0] - p.x, e.tip[1] - p.y) < 6);
    if (near) { const q = this.project(near.lon, near.lat), d = (this.homeR(size) + 2.5) * 0.78; x = q.x + d; y = q.y - d; r = 4.5; }
    else if (drop) { const [tx, ty, ds] = drop.tip; x = tx + 9 * ds; y = ty - 25 * ds; r = 4.5; }
    bornMark(ctx, x, y, r);
    drawn.push({ x, y, pin: { ...b, kind: 'born' } });
  }

  // v79: бывший дом; v94 — пунктирный маяк с контурным домиком (beaconHome, old). v96: в «Пути» и на «Странах» (в «Планах» бывших нет)
  drawOldHome(ctx, size, drawn, oh) {
    const p = this.project(oh.lon, oh.lat);
    if (!p.visible || p.z <= 0.02) return;
    beaconHome(ctx, p.x, p.y, this.homeR(size), true, this.R >= 900);
    drawn.push({ x: p.x, y: p.y, pin: { ...oh, kind: 'oldhome' } });
  }

  // v76: «Страны»: у каждой страны одна капля. v90: в столице (pin.capDrop, data/capitals.json), нет координат — в главном городе (pin.key);
  // все города обычными пинами — у выбранной страны и у страны, которая при приближении заняла больше половины экрана.
  // Город-дом капли не получает: там уже точка дома (капля Москвы не налезает на дом).
  dropGroups() {
    const open = new Set(), geo = this.countryGeo, minS = Math.min(this.w, this.h);
    if (this.selected) open.add(this.selected);
    if (geo) for (const [id, g] of geo) {
      if (open.has(id) || this.k < DROP_OPEN_K || this.R * Math.sin(Math.min(g.rad, 1.4)) * 2 < minS * DROP_OPEN) continue;
      const p = this.project(g.lon, g.lat);   // середина страны на экране (а не где-то за краем)
      if (p.visible && (this.flat || p.z > 0.3) && p.x > 0 && p.x < this.w && p.y > 0 && p.y < this.h) open.add(id);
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
      const hv = this.home ? toVec(this.home.lon, this.home.lat) : null, near = Math.cos(cd * 0.12 * D2R);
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
      ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 1.5; ctx.fillStyle = '#FFFFFF';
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
}

export function zoomForRadius(rad, baseR, availHalf) {
  // хотим, чтобы угловой радиус rad занял ~availHalf пикселей
  const k = availHalf / (Math.sin(Math.min(rad, 1.4)) * baseR);
  return Math.max(1, Math.min(k, 120));
}
