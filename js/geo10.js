import { OLD as OLDR } from './relief.js';
// Вариант Б (консилиум «Глобус», 15.12.2026): детали при приближении — общий слой для всех трёх глобусов.
// Данные: Natural Earth 1:10m (общественное достояние), границы «как у ООН» (таблица r10 3.4), data/geo/ (tools: /tmp/g233/pBw/build.py).
// Три уровня: 1 — k 4…9, 2 — k 9…30, 3 — k ≥ 30; клетки 90° / 45° / 45°, грузятся, когда попали в кадр.
// Каждый режим красит слой по-своему: «Спутник» — тонкие светлые линии и подписи; «День и ночь» — подписи только на дневной
// стороне; «Схема» — атлас: суша, вода, реки, озёра, моря и подписи (цвета «Схемы»). Мелкие страны — кружок в любом режиме.
import { toVec } from './globe.js';
// v238: ширины подписей — кэш по шрифту и тексту: measureText не зовётся в каждом кадре жеста (десятки раз на кадр)
const TWC = new Map();
export const textW = (ctx, s) => { const k = ctx.font + '|' + (ctx.letterSpacing || '') + '|' + s; let v = TWC.get(k); if (v == null) { v = ctx.measureText(s).width; if (TWC.size > 6000) TWC.clear(); TWC.set(k, v); } return v; };
// v244: шрифт и межбуквенный ставятся, только если отличаются от текущих: смена letterSpacing/font заставляет Canvas заново
// подбирать шрифт (на iPhone — до миллисекунды), а в циклах подписей это делалось для каждого кандидата, даже невидимого
export const ff = (ctx, f, l) => { if (f != null && ctx.font !== f) ctx.font = f; if (l != null && 'letterSpacing' in ctx && ctx.letterSpacing !== l) ctx.letterSpacing = l; };

// v244: подпись с ореолом — из кэша картинок. strokeText (ореол) на iPhone стоит 1–2 мс на слово; подписей в кадре десятки —
// в покое на k 4–16 это 15–45 мс кадра. Каждая уникальная подпись (текст, шрифт, межбуквенный, ореол, краска, dpr) рисуется
// один раз в маленький холст, дальше — drawImage. Выравнивание и базовая линия — как у ctx в момент вызова (center/left/right, middle).
// globalAlpha ctx действует на drawImage как на текст. Кэш ≤ 600 записей, при переполнении очищается
// Новые картинки делаются в бюджете ≈2 мс на кадр (LSB): что не успело — не рисуется в этом кадре, кадр просится ещё раз
// (подписи и так проявляются плавно — задержка в 1–2 кадра не видна). Это снимает пик «пришла клетка — 30 новых подписей разом»
const LSC = new Map(), LSB = { t0: 0, spent: 0, more: false };
export function haloText(ctx, name, x, y, lw, sk, fl) {
  const dpr = ctx.getTransform ? (ctx.getTransform().a || 1) : 1;
  const ls = ctx.letterSpacing || '0px', al = ctx.textAlign || 'start';
  const key = `${ctx.font}|${ls}|${lw}|${sk}|${fl}|${al}|${Math.round(dpr * 100)}|${name}`;
  let e = LSC.get(key);
  if (!e) {
    if (LSB.spent > 2) { LSB.more = true; return false; }
    const t0 = performance.now();
    const tw = ctx.measureText(name).width, fs = parseFloat(ctx.font.match(/(\d+(?:\.\d+)?)px/)?.[1] || 12);
    const pad = lw + 2, w = Math.ceil(tw + pad * 2), h = Math.ceil(fs * 1.5 + pad * 2);
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w * dpr)); cv.height = Math.max(1, Math.ceil(h * dpr));
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.font = ctx.font; if ('letterSpacing' in c) c.letterSpacing = ls; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = lw; c.strokeStyle = sk; c.strokeText(name, pad, h / 2); c.fillStyle = fl; c.fillText(name, pad, h / 2);
    e = { cv, w, h, pad, tw };
    if (LSC.size > 600) LSC.clear();
    LSC.set(key, e); LSB.spent += performance.now() - t0;
  }
  const ox = al === 'center' ? e.tw / 2 : al === 'right' || al === 'end' ? e.tw : 0;
  ctx.drawImage(e.cv, x - ox - e.pad, y - e.h / 2, e.w, e.h);
  return true;
}
import { sunNow } from './earth.js';
import { ownSeam } from './pass.js';   // v286: «шов» своих стран
const D2R = Math.PI / 180;
const UIF = 'Manrope, -apple-system, system-ui, sans-serif';
export const DETAIL_K = 4;                // «с уровня страны»
// pG (арт 2.2): гистерезис уровней — вверх на k 9 / 30, вниз на k < 8,2 / 27: на границе щипок не «мигает»
let _lodLast = 1;
const lodFor = (k) => { const L = _lodLast; const n = L >= 3 ? (k < 27 ? (k >= 9 ? 2 : 1) : 3) : L === 2 ? (k >= 30 ? 3 : k < 8.2 ? 1 : 2) : (k >= 30 ? 3 : k >= 9 ? 2 : 1); _lodLast = n; return n; };

function dec(a, q) {   // целые дельты → [lon, lat, …]
  const out = new Float64Array(a.length); let x = 0, y = 0;
  for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out[i] = x / q; out[i + 1] = y / q; }
  return out;
}
// линия или кольцо: xyz для проекции, центр и угловой радиус — для отсечения за горизонтом и за краем экрана
function prep(flat) {
  const n = flat.length / 2, xyz = new Float64Array(n * 3);
  let sx = 0, sy = 0, sz = 0, minLon = 999, maxLon = -999, minLat = 999, maxLat = -999;
  for (let i = 0; i < n; i++) {
    const lon = flat[2 * i], lat = flat[2 * i + 1], v = toVec(lon, lat);
    xyz[3 * i] = v[0]; xyz[3 * i + 1] = v[1]; xyz[3 * i + 2] = v[2]; sx += v[0]; sy += v[1]; sz += v[2];
    if (lon < minLon) minLon = lon; if (lon > maxLon) maxLon = lon; if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
  }
  const L = Math.hypot(sx, sy, sz) || 1, c = [sx / L, sy / L, sz / L];
  let rad = 0;
  for (let i = 0; i < n; i++) { const d = Math.acos(Math.max(-1, Math.min(1, xyz[3 * i] * c[0] + xyz[3 * i + 1] * c[1] + xyz[3 * i + 2] * c[2]))); if (d > rad) rad = d; }
  let wrap = false;
  for (let i = 1; i < n && !wrap; i++) if (Math.abs(flat[2 * i] - flat[2 * i - 2]) > 180) wrap = true;
  let area = 0;
  for (let i = 0, j = n - 1; i < n; j = i++) area += (flat[2 * j] - flat[2 * i]) * (flat[2 * j + 1] + flat[2 * i + 1]);
  area = Math.abs(area / 2) * Math.cos(((minLat + maxLat) / 2) * D2R);
  return { flat, xyz, n, c, rad, sinRad: Math.sin(Math.min(rad, Math.PI / 2)), bbox: [minLon, minLat, maxLon, maxLat], wrap, area };
}
// Б3-3 (v273, Роман 17.12: «соседние страны вокруг и океаны гаснут, чтобы видно отчётливо было только нашу страну»): g.focus — id
// открытой страны, g.dim 0…1 — сила гашения. Подписи стран (и самой открытой — её имя в шторке), моря, города и мелкие страны соседей
// → alpha × (1 − dim); города и точки открытой страны остаются
const dimOf = (g, id) => g.focus && g.dim > 0 ? (id && id === g.focus ? 1 : 1 - g.dim) : 1;
const PASS_OWN_ACCENT = (S) => S && S.pass && !/^rgba\(234,241,250/.test(S.visited || '');
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

export class Detail {
  constructor(base = 'data/geo/') {
    this.base = base; this.idx = null; this.cells = new Map(); this.pending = new Set(); this.ver = 0; this.onload = null;
    this._src = null; this._srcKey = '';
    this.ready = fetch(base + 'index.json').then(r => r.json()).then(j => {
      this.idx = j;
      this.places = j.places.map(([lon, lat, name, mz, cap, pop]) => ({ lon, lat, name, mz, cap, pop, v: toVec(lon, lat) }));
      this.seas = j.seas.map(([lon, lat, name, mz, cl]) => ({ lon, lat, name, mz, cl, v: toVec(lon, lat) }));
      // 14 территорий без контура в прежних данных и материк Антарктиды — с общего вида
      this.extra = new Map(Object.entries(j.extra || {}).map(([id, rs]) => [id, rs.map(a => { const r = prep(dec(a, 500)); r.id = id; return r; })]));
      // pN (ревью pM: «Египет» на Ниле при k < 3 — сдвиг был в градусах): сдвига точки нет; место подписи не пересекает полосу Нила
      // в pt (fitCountry: полоса реки шириной долины + 3 pt с каждой стороны вычитается из мест подписи)
      this.countries = (j.countries || []).map(([lon, lat, name, mz, id]) => ({ lon, lat, name, mz, id, v: toVec(lon, lat) }));
      this.nameById = new Map(this.countries.map(c => [c.id, c.name]));
      this.tiny = j.tiny.map(([id, lon, lat, km, area]) => ({ id, lon, lat, km, area, v: toVec(lon, lat) }));
      this.ver++; if (this.onload) this.onload();
    }).catch(e => console.warn('geo10', e));
    // pL: реки Европы и Ближнего Востока (data/geo/rivers-eu.json, tools /tmp/g233/pLw/riv/build.py): По, Рейн, Рона, Тибр с k 4;
    // Нил с рукавами дельты и озеро Насер; реки Европы NE 10m по min_zoom. У каждой линии — участки по стране (номер поля)
    this.eu = null;
    fetch(base + 'rivers-eu.json').then(r => r.json()).then(j => {
      const L = (a) => { const r = prep(dec(a[1], j.q)); r.name = a[0]; r.runs = a[2]; return r; };
      this.eu = { A: j.A.map(L), N: j.N.map(a => { const r = L(a); r.branch = a[3]; return r; }),
        C: j.C.map(a => { const r = prep(dec(a[2], j.q)); r.mz = a[0]; r.name = a[1]; r.runs = a[3]; return r; }),
        lk: j.lk.map(a => { const r = prep(dec(a[1], j.q)); r.name = a[0]; return r; }) };
      this.ver++; if (this.onload) this.onload();
    }).catch(e => console.warn('geo10 rivers', e));
  }
  // pD: подпись проявляется за 240 мс, когда впервые встала (смена уровня, приближение) — без «щелчка»; ушедшая забывается
  fadeA(key) {
    const now = performance.now(), m = this._seen || (this._seen = new Map());
    let t = m.get(key); if (t == null) { t = this._first ? now - 1e4 : now; m.set(key, t); }
    (this._live || (this._live = new Set())).add(key);
    const a = Math.min(1, (now - t) / 200); if (a < 1) this._fading = true; return a;   // pJ: одно проявление 200 мс
  }
  fadeEnd(g) {
    const m = this._seen; if (m) for (const k of [...m.keys()]) if (!this._live || !this._live.has(k)) m.delete(k);
    this._live = null; this._first = false;
    this._again = this._fading || LSB.more || !!this._fitMore; this._fading = false; this._fitMore = false;   // v244: не все картинки/места подписей успели — ещё кадр
  }
  zoomZ(g) { return Math.log2(g.k * g.baseR / 40.75); }   // ≈ уровень веб-карты (r08): k = 1 → 2,1; k = 90 → 8,6
  // клетки уровня lod, задевающие кадр (по 25 точкам экрана)
  visible(g, lod) {
    const L = this.idx.lod[lod]; if (!L) return [];
    let x0 = 999, x1 = -999, y0 = 999, y1 = -999, any = false;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
      const ll = g.invert(g.w * i / 4, g.h * j / 4); if (!ll) continue; any = true;
      x0 = Math.min(x0, ll[0]); x1 = Math.max(x1, ll[0]); y0 = Math.min(y0, ll[1]); y1 = Math.max(y1, ll[1]);
    }
    const c = g.invert(g.cx, g.cy) || [g.lon0, g.lat0];
    if (!any) { x0 = c[0] - 20; x1 = c[0] + 20; y0 = c[1] - 20; y1 = c[1] + 20; }
    const wrap = x1 - x0 > 180;   // кадр через 180°
    // pI: в публикации подробный уровень 3 есть только для клеток своих стран (лимит файлов) — кадр, задевший клетку без файла,
    // берёт уровень 2 целиком (без дыр)
    if (L.only) {
      for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
        const ll = g.invert(g.w * i / 4, g.h * j / 4) || c;
        const key = Math.min(7, Math.floor((ll[0] + 180) / 45)) + '_' + Math.min(3, Math.floor((ll[1] + 90) / 45));
        if (!L.cells[key] && L.all && L.all.includes(key)) return [];
      }
    }
    const pad = 2, out = [];
    for (const [key, b] of Object.entries(L.cells)) {
      if (b[3] < y0 - pad || b[1] > y1 + pad) continue;
      if (!wrap && (b[2] < x0 - pad || b[0] > x1 + pad)) continue;
      out.push(lod + ':' + key);
    }
    return out;
  }
  load(id) {
    if (this.cells.has(id) || this.pending.has(id)) return;
    this.pending.add(id);
    const [lod, key] = id.split(':'), q = this.idx.lod[lod].q;
    fetch(`${this.base}c${lod}_${key}.json`).then(r => r.json()).then(j => {
      // v241: контуры клетки готовятся порциями по ≈4 мс между кадрами, а не одним куском (до 1500 колец — 15–40 мс в главном
      // потоке в середине щипка); клетка появляется, когда готова целиком
      const cell = { lod: +lod, c: new Map(), land: [], isl: [], lake: [], riv: [], dash: [] };
      const work = [];
      for (const [cid, a] of j.c || []) work.push(() => { const r = prep(dec(a, q)); r.id = cid; if (!cell.c.has(cid)) cell.c.set(cid, []); cell.c.get(cid).push(r); });
      for (const a of j.land || []) work.push(() => cell.land.push(prep(dec(a, q))));
      for (const a of j.isl || []) work.push(() => cell.isl.push(prep(dec(a, q))));
      for (const [mz, a] of j.lake || []) work.push(() => { const r = prep(dec(a, q)); r.mz = mz; cell.lake.push(r); });
      for (const [[mz, nm], a] of j.riv || []) work.push(() => { const r = prep(dec(a, q)); r.mz = mz; r.name = nm; cell.riv.push(r); });
      for (const a of j.dash || []) work.push(() => cell.dash.push(prep(dec(a, q))));
      let i = 0;
      const step = () => {
        const t0 = performance.now();
        while (i < work.length && (performance.now() - t0 < 4 || i % 40)) work[i++]();
        if (i < work.length) { setTimeout(step, 0); return; }
        this.cells.set(id, cell); this.pending.delete(id); this.ver++;
        if (this.onload) this.onload();
      };
      step();
    }).catch(e => { this.pending.delete(id); console.warn('geo10 cell', id, e); });
  }
  // уровень для кадра: самый подробный, у которого загружены все клетки кадра (пока грузится — предыдущий)
  frameCells(g) {
    if (!this.idx || g.k < DETAIL_K - 0.5 || g.flat) return null;
    // пока палец на шаре или карта едет — уровень на ступень проще (разница меньше 2 px), в покое — полный
    const want = lodFor(g.k);   // pJ (мерцание): уровень клеток не прыгает при касании/отпускании
    if (want < lodFor(g.k)) this.visible(g, lodFor(g.k)).forEach(id => this.load(id));   // подробные клетки — заранее
    const key = [want, Math.round(g.lon0 * 4), Math.round(g.lat0 * 4), Math.round(Math.log(g.k) * 8), this.ver].join('|');
    if (this._fcKey === key) return this._fc;
    let res = null;
    for (let lod = want; lod >= 1; lod--) {
      const ids = this.visible(g, lod);
      if (!ids.length && lod > 1) continue;   // pI: уровня нет для этого кадра — ступенью проще
      if (lod === want) ids.forEach(id => this.load(id));
      if (ids.every(id => this.cells.has(id))) { res = { lod, ids, cells: ids.map(id => this.cells.get(id)) }; break; }
    }
    this._fcKey = key; this._fc = res;
    return res;
  }
  // контуры стран: подробные из клеток кадра, остальные — прежние (hi)
  src(g, base) {
    if (!base || !this.extra) return null;
    const fc = this.frameCells(g);
    if (!fc) {
      if (this._eBase !== base) { const m = new Map(base); for (const [id, rs] of this.extra) m.set(id, rs); this._eBase = base; this._eSrc = m; }
      return this._eSrc;
    }
    const key = fc.lod + '|' + fc.ids.join(',') + '|' + (base === g.hi ? 'h' : 'l');
    if (this._srcKey === key) return this._src;
    const m = new Map(base);
    for (const [id, rs] of this.extra) m.set(id, rs);
    const seen = new Set();
    for (const cell of fc.cells) for (const [id, rings] of cell.c) {
      if (!seen.has(id)) { seen.add(id); m.set(id, []); }
      m.get(id).push(...rings);
    }
    this._src = m; this._srcKey = key;
    return m;
  }

  // ——— линия (реки, пунктир) — как ringPath глобуса, но без замыкания и без обхода по краю диска
  linePath(g, path, r, R, cx, cy) {
    const { xyz, n } = r, c0 = g.c0, s0 = g.s0, cp = g.cp, sp = g.sp, TOL = 0.9 / R;
    const cv = g.curv < 1, hz = cv ? (g.curvFrame(), g._hz) : 0;   // Б3-2: разворот шар → карта (см. Globe.warpF)
    let pen = false, lx = 0, ly = 0;
    for (let i = 0; i < n; i++) {
      const X = xyz[3 * i], Y = xyz[3 * i + 1], Z = xyz[3 * i + 2], W = X * c0 + Y * s0;
      let qx = Y * c0 - X * s0, qy = cp * Z - sp * W; const qz = sp * Z + cp * W;
      if (qz < hz) { pen = false; continue; }
      if (cv) { const f = g.warpF(qz); if (f !== f) { pen = false; continue; } qx *= f; qy *= f; }
      if (pen && Math.abs(qx - lx) + Math.abs(qy - ly) < TOL && i < n - 1) continue;
      if (pen) path.lineTo(cx + R * qx, cy - R * qy); else path.moveTo(cx + R * qx, cy - R * qy);
      pen = true; lx = qx; ly = qy;
    }
  }
  onScreen(g, r, R, cx, cy) {
    const v = g.view(r.c[0], r.c[1], r.c[2]);
    if (v[2] < -r.sinRad) return false;
    if (r.rad < 1.4 && v[2] > 0) {
      const sx = cx + R * v[0], sy = cy - R * v[1], rr = R * r.sinRad + 4;
      if (sx + rr < 0 || sx - rr > g.w || sy + rr < 0 || sy - rr > g.h) return false;
    }
    return R * r.sinRad >= 0.6;
  }

  // ——— под пинами: озёра, реки, острова, пунктир спорных участков; мелкие страны — кружком
  drawUnder(ctx, g, G, mode) {
    const R = g.R, cx = g.cx, cy = g.cy, z = this.zoomZ(g);
    const fc = this.frameCells(g);
    if (fc) {
      const a = Math.max(0, Math.min(1, (g.k - (DETAIL_K - 0.5)) / 1.5));   // плавное появление 3,5 → 5
      const S = G.scheme, scheme = !mode;
      const isl = new Path2D(), lakes = new Path2D(), dash = new Path2D();
      const riv = [new Path2D(), new Path2D(), new Path2D()];   // главные, средние, мелкие
      const rivF = [new Path2D(), new Path2D(), new Path2D()];  // pD: только что появившиеся по уровню — вполсилы (мягкий вход)
      for (const cell of fc.cells) {
        for (const r of cell.land) if (this.onScreen(g, r, R, cx, cy)) g.ringPath(isl, r, R, cx, cy);
        for (const r of cell.isl) if (this.onScreen(g, r, R, cx, cy)) g.ringPath(isl, r, R, cx, cy);
        for (const r of cell.lake) if (r.mz <= z + 1.5 && this.onScreen(g, r, R, cx, cy) && !(S.pass && scheme && r.area * (R * D2R) ** 2 < 260)) g.ringPath(lakes, r, R, cx, cy);   // pF: озёра меньше ~16×16 pt не рисуем (не «дыры»)
        for (const r of cell.riv) if (r.mz <= z + 1 && this.onScreen(g, r, R, cx, cy)) this.linePath(g, (r.mz > z + 0.4 ? rivF : riv)[r.mz <= 3 ? 0 : r.mz <= 5 ? 1 : 2], r, R, cx, cy);
        for (const r of cell.dash) if (this.onScreen(g, r, R, cx, cy)) this.linePath(g, dash, r, R, cx, cy);
      }
      // мелкие острова и атоллы (Мальдивы, Тувалу): кольцо мельче 1,5 px — точкой, чтобы не пропадало
      const specks = new Path2D(), specksOwn = new Path2D();
      const speck = (r, own) => {
        if (R * r.sinRad >= 1.5) return false;
        const v = g.view(r.c[0], r.c[1], r.c[2]); if (v[2] < 0.05) return true;
        const x = cx + R * v[0], y = cy - R * v[1]; if (x < -2 || y < -2 || x > g.w + 2 || y > g.h + 2) return true;
        const sp = own ? specksOwn : specks, rr = (own ? 1.6 : 1.2) + (S.pass && g.k > 20 ? 0.3 : 0);
        sp.moveTo(x + rr, y); sp.arc(x, y, rr, 0, 7); return true;
      };
      for (const cell of fc.cells) { for (const [id, rs] of cell.c) { const st = g.styles.get(id), own = st === 'visited' || st === 'lived'; for (const r of rs) speck(r, own); } for (const r of cell.isl) speck(r, false); }
      ctx.save(); ctx.globalAlpha = a; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const wz = Math.max(0, Math.min(1, (z - 4) / 4));   // толщина рек растёт с приближением
      if (scheme) {
        // атлас: острова — суша, озёра и реки — вода чуть светлее моря (видны на суше), кромка воды
        if (S.pass && S.coast) { ctx.strokeStyle = S.coast; ctx.lineWidth = 1.4; ctx.stroke(isl); }
        ctx.fillStyle = S.land; ctx.fill(isl); if (!S.pass) { ctx.strokeStyle = S.edge; ctx.lineWidth = 0.6; ctx.stroke(isl); }
        ctx.fillStyle = S.pass ? '#C7CEDB' : (S.mineEdge || '#F4F7FB'); ctx.fill(specks);
        if (S.pass) { ctx.fillStyle = '#C7CEDB'; }   // pH (ревьюер п.7): крапинки островов своих стран — как чужие, без фиолетовой «крошки»
        ctx.fill(specksOwn);
        ctx.fillStyle = S.pass ? '#1A2A4C' : (S.lake || '#1D4A82'); ctx.fill(lakes);   // pG: озеро — тон мелкой воды, не «дыра»
        if (S.pass && g._pk && g._pk.paths) { const P0 = g._pk.paths, o = new Path2D(); o.addPath(P0.visited); o.addPath(P0.lived); ctx.save(); ctx.clip(o); ctx.fillStyle = S.frost ? '#C9D6E8' : '#3A2784'; ctx.fill(lakes); ctx.restore(); }   // в своей стране — глубокий Фиолет (ревьюер: Туз, Ван)
        if (S.pass) { ctx.strokeStyle = 'rgba(218,226,246,0.5)'; ctx.lineWidth = 1; ctx.stroke(lakes); }   // pF: вода как море и та же светлая кромка, что у морского берега — озеро читается водой, а не вырезом
        else { ctx.strokeStyle = S.shore || 'rgba(120,170,235,0.55)'; ctx.lineWidth = 0.7; ctx.stroke(lakes); }
        if (S.pass && !OLDR) {
          // r4 (ревьюер п.2): река — тон суши, не «трещина». Чужая суша #1A2234, своя #7650D9, иней #B7C4D6;
          // ширина по рангу: главные 1,3 → средние 1,0 → мелкие 0,75 px, только что появившиеся 0,6 px (сужение к истокам — притоки тоньше)
          const RW = [[0, 1.2], [1, 0.9], [2, 0.7]];   // pG (п.9): реки тонкие
          // pG: под маркером и карточкой места реку гасим (маска 24 px вокруг точек прошлого кадра)
          ctx.save();
          if (g._drawnPins && g._drawnPins.length && g.k >= 4) { const m = new Path2D(); m.rect(0, 0, g.w, g.h); for (const d of g._drawnPins) { if (d.x < -30 || d.y < -30 || d.x > g.w + 30 || d.y > g.h + 30) continue; m.moveTo(d.x + 24, d.y); m.arc(d.x, d.y, 24, 0, 7); } ctx.clip(m, 'evenodd'); }
          const strokeAll = () => { RW.forEach(([i, w]) => { ctx.lineWidth = w; ctx.stroke(riv[i]); }); ctx.lineWidth = 0.6; ctx.globalAlpha = a * 0.6; rivF.forEach(p => ctx.stroke(p)); ctx.globalAlpha = a; };
          ctx.strokeStyle = '#28272F'; strokeAll();   // pG: тон чужой суши #37363F, на ступень темнее
          const P = g._pk && g._pk.paths;
          if (P) { ctx.save(); const own = new Path2D(); own.addPath(P.visited); own.addPath(P.lived); ctx.clip(own); ctx.strokeStyle = S.frost ? '#B7C4D6' : '#7650D9'; strokeAll(); ctx.restore(); }
          ctx.restore();
        } else if (S.pass) {   // pF: река — узкая вода: светлая кромка (как берег) и тёмная середина цвета моря
          const RW = [[0, 1.3 + 1.4 * wz], [1, 1.0 + 0.8 * wz], [2, 0.8 + 0.4 * wz]];
          ctx.strokeStyle = 'rgba(200,214,240,0.22)'; RW.forEach(([i, w]) => { ctx.lineWidth = w + 1.2; ctx.stroke(riv[i]); ctx.globalAlpha = a * 0.45; ctx.stroke(rivF[i]); ctx.globalAlpha = a; });
          ctx.strokeStyle = S.lake || '#0A101F'; RW.forEach(([i, w]) => { ctx.lineWidth = w; ctx.stroke(riv[i]); ctx.globalAlpha = a * 0.45; ctx.stroke(rivF[i]); ctx.globalAlpha = a; });
        } else {
        ctx.strokeStyle = S.river || '#3C78C2';
        (S.pass ? [[0, 0.9 + 0.9 * wz], [1, 0.7 + 0.5 * wz], [2, 0.5 + 0.3 * wz]] : [[0, 1.3 + 1.2 * wz], [1, 0.9 + 0.8 * wz], [2, 0.6 + 0.5 * wz]]).forEach(([i, w]) => { ctx.lineWidth = w; ctx.stroke(riv[i]); ctx.globalAlpha = a * 0.45; ctx.stroke(rivF[i]); ctx.globalAlpha = a; });
        }
        ctx.setLineDash([3, 3]); ctx.strokeStyle = S.pass ? 'rgba(242,244,248,0.4)' : 'rgba(4,8,18,0.8)'; ctx.lineWidth = 1; ctx.stroke(dash); ctx.setLineDash([]);
      } else {
        // снимок: тонкие светлые линии поверх фото — береговая линия островков, озёра, реки
        ctx.strokeStyle = 'rgba(235,242,255,0.55)'; ctx.lineWidth = 0.7; ctx.stroke(isl);
        ctx.fillStyle = 'rgba(240,245,255,0.8)'; ctx.fill(specks);
        ctx.strokeStyle = 'rgba(190,215,255,0.55)'; ctx.lineWidth = 0.8; ctx.stroke(lakes);
        ctx.strokeStyle = mode === 'night' ? 'rgba(170,200,245,0.45)' : 'rgba(175,210,255,0.6)';
        [[0, 1.0 + 0.6 * wz], [1, 0.75 + 0.4 * wz], [2, 0.55 + 0.3 * wz]].forEach(([i, w]) => { ctx.lineWidth = w; ctx.stroke(riv[i]); ctx.stroke(rivF[i]); });
        ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 0.9; ctx.stroke(dash); ctx.setLineDash([]);
      }
      ctx.restore();
    }
    this.drawTiny(ctx, g, G, mode, fc);
  }
  // pK: шар по «полям» (fields.js) — озёра уже в шейдере (bake.py pK), поверх шара только реки и пунктир спорных участков.
  // Слой векторный, но зависит лишь от k и поворота (не от жеста): уровень клеток один и тот же в жесте и в покое (pJ).
  // Реки «холодные» и тонкие: полупрозрачная ночная синева — на серой суше чуть темнее суши, на Фиолете — глубже Фиолета
  // pK (Египет — «прямоугольник»: узнаваемость даёт Нил): крупнейшие реки (NE min_zoom ≤ 2,5: Нил, Волга, Дунай, Амазонка…) — уже
  // на шаре, с k 1,6 (клетки уровня 1 грузятся заранее с k 1,2), остальные — как в pI, с k 3,5. Проявление — только по k
  bigCells(g) {
    if (!this.idx || g.k < 1.2 || g.flat) return null;
    const ids = this.visible(g, 1); ids.forEach(id => this.load(id));
    return ids.every(id => this.cells.has(id)) ? { lod: 1, ids, cells: ids.map(id => this.cells.get(id)) } : null;
  }
  // pL: путь линии по участку вершин [i0, i1]; вблизи (k > 16) — сплайн Катмулла — Рома по точкам экрана (река не «ломаная»)
  linePathR(g, path, r, R, cx, cy, i0, i1, smooth) {
    const { xyz } = r, c0 = g.c0, s0 = g.s0, cp = g.cp, sp = g.sp, TOL = (smooth ? 2.5 : 0.9) / R;
    let pts = [], lx = 9, ly = 9;
    const flush = () => {
      if (pts.length >= 4) {
        path.moveTo(pts[0], pts[1]);
        if (!smooth || pts.length < 6) { for (let k = 2; k < pts.length; k += 2) path.lineTo(pts[k], pts[k + 1]); }
        else {
          const n = pts.length / 2, P = (k) => { k = Math.max(0, Math.min(n - 1, k)); return [pts[2 * k], pts[2 * k + 1]]; };
          for (let k = 0; k < n - 1; k++) {
            const [x0, y0] = P(k - 1), [x1, y1] = P(k), [x2, y2] = P(k + 1), [x3, y3] = P(k + 2);
            path.bezierCurveTo(x1 + (x2 - x0) / 6, y1 + (y2 - y0) / 6, x2 - (x3 - x1) / 6, y2 - (y3 - y1) / 6, x2, y2);
          }
        }
      }
      pts = []; lx = 9; ly = 9;
    };
    const cv = g.curv < 1, hz = cv ? (g.curvFrame(), g._hz) : 0;   // Б3-2
    for (let i = i0; i <= i1; i++) {
      const X = xyz[3 * i], Y = xyz[3 * i + 1], Z = xyz[3 * i + 2], W = X * c0 + Y * s0;
      let qx = Y * c0 - X * s0, qy = cp * Z - sp * W; const qz = sp * Z + cp * W;
      if (qz < hz) { flush(); continue; }
      if (cv) { const f = g.warpF(qz); if (f !== f) { flush(); continue; } qx *= f; qy *= f; }
      if (pts.length && Math.abs(qx - lx) + Math.abs(qy - ly) < TOL && i < i1) continue;
      pts.push(cx + R * qx, cy - R * qy); lx = qx; ly = qy;
    }
    flush();
  }
  // участки линии по стране: своя заливка → own, иначе → other
  splitOwn(g, r, R, cx, cy, own, other, smooth) {
    const F = window._fields, runs = r.runs || [[0, 0]];
    for (let j = 0; j < runs.length; j++) {
      const i0 = Math.max(0, runs[j][0] - (j ? 1 : 0)), i1 = j + 1 < runs.length ? runs[j + 1][0] : r.n - 1;
      const mine = F && F.ownFi && F.ownFi(runs[j][1]) > 0.5;
      this.linePathR(g, mine ? own : other, r, R, cx, cy, i0, i1, smooth);
    }
  }
  // pN: ширины Нила по k (pt): wN — русло, wV — мягкая долина; tN — проявление «полной» ленты (k 1,2 → 2: тоньше и светлее на шаре)
  nileW(g) {
    const z = this.zoomZ(g), wz = Math.max(0, Math.min(1, (z - 6) / 3));
    const wb = Math.min(1.2 + 0.5 * wz, 0.8 + 0.4 * Math.max(0, Math.min(1, (g.k - 1.6) / 3)));
    const tN = Math.max(0, Math.min(1, (g.k - 1.2) / 0.8)), e = tN * tN * (3 - 2 * tN);
    const wN0 = Math.max(1.6, wb + 0.4) * (g.k < 4 ? 1 : 1 + Math.min(0.5, (g.k - 4) / 20));
    const wN = 1.1 + (wN0 - 1.1) * e;
    const wV = wN + (0.7 + (Math.max(0.8, 3 - Math.max(0, g.k - 3) * 0.45) - 0.7) * e);
    return { wN, wV, e };
  }
  // pO (V51): границы стран вблизи — вектор (гладкая линия с тёмной подложкой), с k 5,5 → 8; растр полей уходит (fields uBx).
  // Граница — ребро, общее для колец двух разных стран (одна топология: вершины соседей совпадают); берег и срез клетки — нет.
  // Страна лежит в клетке своего центра, поэтому рёбра ищутся по всем клеткам кадра сразу, но только в рамке вокруг кадра
  // (кэш: рамка вдвое больше кадра; пересчёт — когда кадр из неё вышел). Зависит только от вида, не от жеста
  // v238: сборка линий границ — генератор: уступает после каждых 40 колец (drawBorders ведёт его с бюджетом 3 мс на кадр,
  // старые линии рисуются, пока новые не готовы); целиком за раз это стоило 10–40 мс в кадре жеста при входе в новый район
  borderLines(cells, box) { const it = this.borderLinesGen(cells, box); let r; do r = it.next(); while (!r.done); return r.value; }
  *borderLinesGen(cells, box, isOwn) {   // v269: isOwn(id) — чтобы отделить рёбра между двумя своими странами (линия ярче)
    // ключи — числа: вершина → номер (Map по целой сетке 1/2000°), ребро → min·2²⁶ + max (точно в double)
    const VI = new Map(), E = new Map(), E2 = new Map(), TW = 67108864; let cnt = 0;
    const vid = (x, y) => { const k = Math.round((x + 360) * 2000) * 524288 + Math.round((y + 90) * 2000); let v = VI.get(k); if (v === undefined) { v = VI.size; VI.set(k, v); } return v; };
    const inB = (x, y) => !box || (x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]);
    const rings = [];
    for (const cell of cells) for (const [cid, rs] of cell.c) for (const r of rs) {
      const b = r.bbox; if (box && (b[2] < box[0] || b[0] > box[2] || b[3] < box[1] || b[1] > box[3])) continue;
      const f = r.flat, n = f.length >> 1, ek = new Float64Array(n);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if ((!inB(f[2 * i], f[2 * i + 1]) && !inB(f[2 * j], f[2 * j + 1])) || (f[2 * i] === f[2 * j] && f[2 * i + 1] === f[2 * j + 1])) { ek[i] = -1; continue; }
        const a = vid(f[2 * i], f[2 * i + 1]), b2 = vid(f[2 * j], f[2 * j + 1]), k = a < b2 ? a * TW + b2 : b2 * TW + a;
        ek[i] = k; const o = E.get(k);
        if (o === undefined) E.set(k, cid); else if (o !== cid) { E.set(k, '#'); if (isOwn && isOwn(o) && isOwn(cid)) E2.set(k, 1); }
      }
      rings.push([r, ek]); if ((++cnt & 31) === 0) yield;
    }
    const out = [], done = new Set();
    for (const [r, ek] of rings) {
      if ((++cnt & 31) === 0) yield;
      const f = r.flat, n = f.length >> 1; let run = null, cls = 0;
      const flush = () => { if (run && run.length >= 4) { const l = prep(Float64Array.from(run)); l.own2 = cls === 1; out.push(l); } run = null; };
      for (let i = 0; i < n; i++) {
        const k = ek[i], j = (i + 1) % n;
        if (k >= 0 && E.get(k) === '#' && !done.has(k)) {
          const c2 = E2.get(k) || 0; if (run && c2 !== cls) flush();   // v269: смена «обе свои» ↔ «нет» — новая линия
          done.add(k); cls = c2; if (!run) run = [f[2 * i], f[2 * i + 1]]; run.push(f[2 * j], f[2 * j + 1]);
        } else flush();
      }
      flush();
    }
    return out;
  }
  // v287 (Роман 18.12: «на своих странах её не видно»): «шов» между своими странами на k < 8 — по контурам borders-hi (g.hi):
  // общие рёбра двух своих стран (тот же borderLinesGen, только по своим странам; сборка по шагам ≤ 3 мс, кэш по набору своих)
  ownSeamLines(g) {
    const hi = g.hi; if (!hi) return null;
    const ids = []; for (const [id, st] of g.styles) if ((st === 'visited' || st === 'lived') && hi.has(id)) ids.push(id);
    if (ids.length < 2) return null;
    const key = ids.sort().join(',');
    let S = this._osc;
    if (S && S.key === key && S.hi === hi) return S.lines;
    let J = this._osJ;
    if (!J || J.key !== key || J.hi !== hi) J = this._osJ = { key, hi, it: this.borderLinesGen([{ c: ids.map(id => [id, hi.get(id)]) }], null, () => true) };
    const t0 = performance.now(); let r;
    do r = J.it.next(); while (!r.done && performance.now() - t0 < 3);
    if (!r.done) { g._fAgain = true; return S && S.lines; }
    this._osJ = null; S = this._osc = { key, hi, lines: r.value.filter(l => l.own2) };
    return S.lines;
  }
  seamStroke(ctx, g, p, frost) {
    const sw = ownSeam(g.k);
    if (sw.wd > 0) { ctx.strokeStyle = frost ? `rgba(61,77,115,${Math.min(1, sw.ad * 1.45)})` : `rgba(8,12,31,${sw.ad})`; ctx.lineWidth = frost ? sw.wd * 0.85 : sw.wd; ctx.stroke(p); }
    if (sw.wc > 0) { ctx.strokeStyle = frost ? `rgba(61,77,115,${Math.max(sw.ac, 0.9)})` : `rgba(250,247,255,${sw.ac})`; ctx.lineWidth = sw.wc; ctx.stroke(p); }
  }
  drawOwnSeams(ctx, g, al) {
    const L = this.ownSeamLines(g); if (!L || !L.length || al <= 0) return;
    const R = g.R, cx = g.cx, cy = g.cy, p = new Path2D();
    for (const r of L) if (this.onScreen(g, r, R, cx, cy)) this.linePath(g, p, r, R, cx, cy);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = al; this.seamStroke(ctx, g, p, !!g._frost); ctx.restore();
  }
  drawBorders(ctx, g) {
    const t = Math.max(0, Math.min(1, (g.k - 5.5) / 2.5)), a = t * t * (3 - 2 * t);
    // v286: шов своих до k 8 — по borders-hi; с k 5,5 → 8 его сменяет шов 1:10m ниже (до готовности клеток — остаётся borders-hi)
    const ready = this.idx && a > 0 && this._bdc && this._bdc.key.endsWith('|' + this.ownKey(g));
    this.drawOwnSeams(ctx, g, ready ? 1 - a : 1);
    if (a <= 0 || !this.idx) return;
    // клетки: уровень 2 с k 9 (уровень 3 в публикацию не идёт), пока грузится — уровень 1
    const at = (lod) => { if (!this.idx.lod[lod]) return null; const ids = this.visible(g, lod); ids.forEach(id => this.load(id)); return ids.length && ids.every(id => this.cells.has(id)) ? ids : null; };
    const ids = (g.k >= 9 && at(2)) || at(1); if (!ids) return;
    let x0 = 999, x1 = -999, y0 = 999, y1 = -999, any = false;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const ll = g.invert(g.w * i / 4, g.h * j / 4); if (!ll) continue; any = true; x0 = Math.min(x0, ll[0]); x1 = Math.max(x1, ll[0]); y0 = Math.min(y0, ll[1]); y1 = Math.max(y1, ll[1]); }
    // v269: свои страны — в ключе кэша (добавил страну — линии между своими пересобираются)
    const isOwn = (id) => { const st = g.styles.get(id); return st === 'visited' || st === 'lived'; };
    const view = any && x1 - x0 < 180 ? [x0, y0, x1, y1] : null, key = ids.join(',') + '|' + this.ownKey(g);   // v286: ключ — набор своих (было число)
    let C = this._bdc;
    const fits = C && C.key === key && (!C.box || (view && view[0] >= C.box[0] && view[2] <= C.box[2] && view[1] >= C.box[1] && view[3] <= C.box[3]));
    if (!fits) {
      const m = view ? Math.max(0.5, (view[2] - view[0]) * 0.5, (view[3] - view[1]) * 0.5) : 0;
      const box = view ? [view[0] - m, view[1] - m, view[2] + m, view[3] + m] : null;
      // v238: новые линии собираются по шагам (≤ 3 мс за кадр; без старых линий — сразу целиком), старые рисуются до готовности
      let J = this._bdJ;
      if (!J || J.key !== key || !C || !J.box || (view && !(view[0] >= J.box[0] && view[2] <= J.box[2] && view[1] >= J.box[1] && view[3] <= J.box[3]))) J = this._bdJ = { key, box, it: this.borderLinesGen(ids.map(id => this.cells.get(id)), box, isOwn), t0: performance.now() };
      const t0 = performance.now(); let r;
      do r = J.it.next(); while (!r.done && (!C || performance.now() - t0 < 3));
      if (r.done) { C = this._bdc = { key, box: J.box, lines: r.value, ms: performance.now() - J.t0 }; this._bdJ = null; }
      else g._fAgain = true;   // ещё кадр — досборка
      if (!C) return;
    }
    const R = g.R, cx = g.cx, cy = g.cy, p = new Path2D(), p2 = new Path2D();
    for (const r of C.lines) if (this.onScreen(g, r, R, cx, cy)) this.linePath(g, r.own2 ? p2 : p, r, R, cx, cy);
    const frost = !!(g._frost);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = a * 0.94;
    ctx.strokeStyle = 'rgba(8,12,31,0.37)'; ctx.lineWidth = 1.18; ctx.stroke(p);
    ctx.strokeStyle = 'rgba(245,245,255,0.82)'; ctx.lineWidth = Math.max(0.45, Math.min(0.63, (0.81 + 0.065 * Math.log2(g.k)) / 2)); ctx.stroke(p);
    // v269 (Роман, п. 10): граница двух своих стран — заметная: тёмная подложка 2 px и светлая линия 1 px (в «Инее» — тёмно-синяя линия)
    // v287 (Роман 18.12: «на своих странах её не видно»): шов своих — тем же штрихом, что borders-hi до k 8 (seamStroke): без скачка
    ctx.globalAlpha = a; this.seamStroke(ctx, g, p2, frost);
    ctx.restore();
  }
  ownKey(g) { const o = []; for (const [id, st] of g.styles) if (st === 'visited' || st === 'lived') o.push(id); return o.sort().join(','); }
  drawRivers(ctx, g, G) {
    if (G && G.scheme && G.scheme.pass) this.drawBorders(ctx, g);   // v269: и в «Инее»
    const fc = this.frameCells(g) || this.bigCells(g); if (!fc) return;
    const R = g.R, cx = g.cx, cy = g.cy, z = this.zoomZ(g), S = G.scheme, EU = this.eu, sm = g.k > 16;
    const a = Math.max(0, Math.min(1, (g.k - (DETAIL_K - 0.5)) / 1.5));   // плавное появление 3,5 → 5 (по k, как в pI)
    const aB = Math.max(0, Math.min(1, (g.k - 1.6) / 0.6));               // крупнейшие реки: 1,6 → 2,2
    const aN = Math.max(0, Math.min(1, (g.k - 1.02) / 0.18));             // pM (ревью pL, п.5): Нил — с k 1,2 (проявление 1,02 → 1,2)
    if (aB <= 0 && aN <= 0) return false;
    const riv = [new Path2D(), new Path2D(), new Path2D()], rivF = [new Path2D(), new Path2D(), new Path2D()], dash = new Path2D(), big = new Path2D();
    // pL: По, Рейн, Рона, Тибр и Нил — из rivers-eu (подробнее, по странам); в клетках их не дублируем
    const SKIP = EU ? new Set(['Нил', 'По', 'Рейн', 'Рона', 'Тибр']) : null;
    const inEg = (r) => { const b = r.bbox; return b[0] > 23 && b[2] < 37 && b[1] > 14 && b[3] < 32.5; };
    if (aB > 0) for (const cell of fc.cells) {
      for (const r of cell.riv) {
        if (SKIP && (SKIP.has(r.name) || (r.mz <= 2.5 && inEg(r)))) continue;
        if (!this.onScreen(g, r, R, cx, cy)) continue;
        if (r.mz <= 2.5) { this.linePathR(g, big, r, R, cx, cy, 0, r.n - 1, sm); continue; }
        if (a > 0 && r.mz <= z + 1) this.linePathR(g, (r.mz > z + 0.4 ? rivF : riv)[r.mz <= 3 ? 0 : r.mz <= 5 ? 1 : 2], r, R, cx, cy, 0, r.n - 1, sm);
      }
      if (a > 0) for (const r of cell.dash) if (this.onScreen(g, r, R, cx, cy)) this.linePath(g, dash, r, R, cx, cy);
    }
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const FR = S.frost, cold = FR ? 'rgba(40,62,104,0.42)' : 'rgba(5,9,26,0.46)', ink = FR ? 'rgba(60,84,128,0.8)' : 'rgba(58,39,132,0.92)';   // #3A2784 — на своей заливке
    const wz = Math.max(0, Math.min(1, (z - 6) / 3));
    const wb = Math.min(1.2 + 0.5 * wz, 0.8 + 0.4 * Math.max(0, Math.min(1, (g.k - 1.6) / 3)));
    // Нил, дельта и Насер — до маски маркеров: дельта видна вокруг флага Каира (флаг рисуется поверх)
    // pL (ревью pK, п.4): Нил — 1,6 pt тёмным Фиолетом на своей заливке (холодным на чужой), дельта веером, Насер — пятном
    if (EU) {
      const nO = new Path2D(), nX = new Path2D(), lk = new Path2D(), delta = new Path2D(); let egOwn = false;
      for (const r of EU.N) if (this.onScreen(g, r, R, cx, cy)) this.splitOwn(g, r, R, cx, cy, nO, nX, sm);
      for (const r of EU.lk) if (this.onScreen(g, r, R, cx, cy)) g.ringPath(lk, r, R, cx, cy);
      const F = window._fields; egOwn = !!(F && F.ids && F.ownFi(F.ids.EG) > 0.5);
      // дельта: веер от вершины (Эль-Канатир) к морю между рукавами Розетта и Дамиетта — тонированная заливка + 3 протоки
      const DP = [[31.2, 30.1], [30.3, 30.75], [29.95, 31.1], [30.36, 31.47], [30.62, 31.52], [30.95, 31.58], [31.3, 31.55], [31.6, 31.5], [31.84, 31.53], [32.2, 31.25], [32.05, 30.7]];
      const pr = (lo, la) => { const q = g.project(lo, la); return q.visible ? q : null; };
      const dq = DP.map(([lo, la]) => pr(lo, la));
      const hasDelta = dq.every(Boolean);
      if (hasDelta) { delta.moveTo(dq[0].x, dq[0].y); for (let i = 1; i < dq.length; i++) delta.lineTo(dq[i].x, dq[i].y); delta.closePath(); }
      const fan = new Path2D(); if (hasDelta) for (const t of [[30.8, 31.52], [31.1, 31.56], [31.45, 31.52], [31.95, 31.25]]) { const q = pr(t[0], t[1]); if (q) { fan.moveTo(dq[0].x, dq[0].y); fan.quadraticCurveTo((dq[0].x + q.x) / 2 + (q.x - dq[0].x) * 0.08, (dq[0].y + q.y) / 2, q.x, q.y); } }
      // pN (ревью pM: на k 1,2 лента тяжёлая): на k 1,2 русло 1,1 pt, долина 1,8 pt и светлее; к k 2 — прежняя лента
      const NW = this.nileW(g), wN = NW.wN, lt = 0.55 + 0.45 * NW.e;
      ctx.globalAlpha = aN * lt;
      if (hasDelta) { ctx.fillStyle = egOwn ? (FR ? 'rgba(60,84,128,0.4)' : 'rgba(58,39,132,0.62)') : 'rgba(5,9,26,0.36)'; ctx.fill(delta); }
      ctx.fillStyle = egOwn ? (FR ? 'rgba(60,84,128,0.9)' : '#3A2784') : 'rgba(5,9,26,0.6)'; ctx.fill(lk);
      ctx.strokeStyle = egOwn ? (FR ? 'rgba(60,84,128,0.9)' : '#3A2784') : 'rgba(5,9,26,0.6)'; ctx.lineWidth = g.k < 4 ? 2.2 : 1.2; ctx.stroke(lk);   // Насер на шаре — заметным пятном
      // долина Нила: мягкая полоса шире реки (k 2: 4,6 pt → 2,4 pt к k 8) — Египет узнаётся и на миниатюре
      const wV = NW.wV;
      ctx.strokeStyle = egOwn ? (FR ? 'rgba(60,84,128,0.3)' : 'rgba(58,39,132,0.45)') : 'rgba(5,9,26,0.25)'; ctx.lineWidth = wV; ctx.stroke(nO);
      ctx.strokeStyle = ink; ctx.lineWidth = wN; ctx.stroke(nO);
      ctx.lineWidth = Math.max(0.7, wN * 0.55); ctx.globalAlpha = aN * 0.8 * lt; ctx.stroke(fan); ctx.globalAlpha = aN * lt;
      ctx.strokeStyle = cold; ctx.lineWidth = Math.max(1.2, wN * 0.8); ctx.stroke(nX);
      ctx.strokeStyle = 'rgba(150,175,230,0.16)'; ctx.lineWidth = 0.5; ctx.stroke(nX);
    }
    ctx.save();
    // pM: под маркерами и карточкой места река гасится слоем (globe.render → riverLayer) по пинам этого кадра
    if (aB <= 0) { ctx.restore(); ctx.restore(); return true; }
    ctx.strokeStyle = cold;
    ctx.globalAlpha = aB; ctx.lineWidth = wb; ctx.stroke(big);
    ctx.strokeStyle = 'rgba(150,175,230,0.16)'; ctx.lineWidth = 0.5; ctx.stroke(big);
    ctx.strokeStyle = cold;
    if (a <= 0) { ctx.restore(); ctx.restore(); return true; }
    ctx.globalAlpha = a;
    [[0, 1.2 + 0.5 * wz], [1, 0.9 + 0.3 * wz], [2, 0.7 + 0.2 * wz]].forEach(([i, w]) => { ctx.lineWidth = w; ctx.stroke(riv[i]); });
    ctx.lineWidth = 0.6; ctx.globalAlpha = a * 0.6; rivF.forEach(p => ctx.stroke(p)); ctx.globalAlpha = a;
    ctx.strokeStyle = 'rgba(150,175,230,0.16)'; ctx.lineWidth = 0.5; ctx.stroke(riv[0]); ctx.stroke(riv[1]);
    // pL (ревью pK, п.1): По, Рейн, Рона, Тибр с k 4 и реки Европы (NE rivers_europe) по уровню; на своей заливке — тёмным Фиолетом
    if (EU) {
      const aO = new Path2D(), aX = new Path2D(), cO = new Path2D(), cX = new Path2D();
      for (const r of EU.A) if (this.onScreen(g, r, R, cx, cy)) this.splitOwn(g, r, R, cx, cy, aO, aX, sm);
      const aC = Math.max(0, Math.min(1, (g.k - 10) / 4));
      if (aC > 0) for (const r of EU.C) if (r.mz <= z + 0.6 && this.onScreen(g, r, R, cx, cy)) this.splitOwn(g, r, R, cx, cy, cO, cX, sm);
      const wA = 1.1 + 0.4 * wz, wC = sm ? 0.8 : 0.7;
      ctx.globalAlpha = a; ctx.strokeStyle = cold; ctx.lineWidth = wA; ctx.stroke(aX); ctx.strokeStyle = ink; ctx.globalAlpha = a * 0.85; ctx.stroke(aO);
      ctx.strokeStyle = 'rgba(150,175,230,0.16)'; ctx.lineWidth = 0.5; ctx.globalAlpha = a; ctx.stroke(aX);
      if (aC > 0) { ctx.globalAlpha = a * aC; ctx.strokeStyle = cold; ctx.lineWidth = wC; ctx.stroke(cX); ctx.strokeStyle = ink; ctx.globalAlpha = a * aC * 0.7; ctx.stroke(cO); }
      ctx.globalAlpha = a;
    }
    ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(242,244,248,0.4)'; ctx.lineWidth = 1; ctx.stroke(dash); ctx.setLineDash([]);
    ctx.restore(); ctx.restore();
    return true;
  }
  // мелкие страны (< 3000 км²: Мальдивы, Мальта, Сейшелы, Ватикан…) — кружок, пока сама страна мельче ~7 px; свои — залитый инеем.
  // pD («Паспорт»): когда острова страны расходятся на экране (архипелаг), вместо кружка — кольцо-контур вокруг всех её островов
  // (выпуклая оболочка, раздутая на 9 pt, со скруглёнными углами) и подпись страны; атоллы внутри — аккуратными точками
  drawTiny(ctx, g, G, mode, fc) {
    if (!this.tiny) return;
    const R = g.R, cx = g.cx, cy = g.cy, kmPx = 6371 / R, PS = !mode && G.scheme.pass;
    this._tinyAt = []; this._tinyLab = [];
    for (const t of this.tiny) {
      const size = Math.sqrt(t.area) / kmPx;   // «сторона» суши страны в точках экрана (у архипелага суша мала, хоть он и длинный)
      const st = g.styles.get(t.id), mine = st === 'visited' || st === 'lived';
      if (PS && fc && size <= 40 && t.km / kmPx > 7) {
        const pts = []; let nr = 0;
        for (const cell of fc.cells) for (const r of cell.c.get(t.id) || []) {
          nr++;
          const v = g.view(r.c[0], r.c[1], r.c[2]); if (v[2] < 0.05) continue;
          const rr = R * r.sinRad;
          if (rr < 3) pts.push([cx + R * v[0], cy - R * v[1]]);
          else for (let i = 0; i < r.n; i += Math.max(1, r.n >> 4)) { const q = g.view(r.xyz[3 * i], r.xyz[3 * i + 1], r.xyz[3 * i + 2]); if (q[2] > 0) pts.push([cx + R * q[0], cy - R * q[1]]); }
        }
        // pF: лагуна — только у архипелагов (3+ островов); одиночная мелкая страна (Сан-Марино) на близком плане — без ореола
        if (pts.length && nr >= 3) { if (this.hullRing(ctx, g, G, t, pts, mine)) continue; }
        else if (size > 5) continue;
      }
      if (size > 5) continue;
      const v = g.view(t.v[0], t.v[1], t.v[2]); if (v[2] < 0.15) continue;
      const x = cx + R * v[0], y = cy - R * v[1];
      if (x < -10 || y < -10 || x > g.w + 10 || y > g.h + 10) continue;
      const r = Math.max(3.2, Math.min(6, 3.2 + size * 0.4)), a = Math.min(1, (v[2] - 0.15) / 0.2) * (g.k < 1.6 ? 0.8 : 1) * dimOf(g, t.id);
      if (a <= 0.004) continue;
      if (PS) {   // pE: единая система — чужая мелкая страна тихой точкой 3 pt (0,35), своя — точкой акцента в белом кольце
        ctx.save(); ctx.globalAlpha = a;
        if (mine) { ctx.beginPath(); ctx.arc(x, y, 4.6, 0, 7); ctx.fillStyle = '#040508'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, 3.6, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 7); ctx.fillStyle = G.scheme.ownA || '#9B6BFF'; ctx.fill(); }
        else { ctx.globalAlpha = a * 0.35; ctx.beginPath(); ctx.arc(x, y, 1.6, 0, 7); ctx.fillStyle = '#C9D2E2'; ctx.fill(); }
        ctx.restore(); this._tinyAt.push({ x, y, id: t.id }); continue;
      }
      ctx.save(); ctx.globalAlpha = a;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
      if (mine) { ctx.fillStyle = mode ? rgba(G.frost, 0.55) : (G.scheme.tinyMine || G.scheme.visited); ctx.fill(); }
      ctx.lineWidth = 2.4; ctx.strokeStyle = 'rgba(4,8,18,0.55)'; ctx.stroke();
      ctx.lineWidth = 1.1; ctx.strokeStyle = mine ? (mode ? G.frost : (G.scheme.pass ? '#FFFFFF' : (G.scheme.mineEdge || '#F4F7FB'))) : (!mode && G.scheme.pass ? 'rgba(214,220,232,0.6)' : 'rgba(235,242,255,0.8)'); ctx.stroke();
      ctx.restore();
      this._tinyAt.push({ x, y, id: t.id });
    }
  }
  // выпуклая оболочка точек, раздутая на pad, со скруглёнными углами → { path, x0, y0, x1, y1 }
  hullPath(pts, pad) {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    const H = pts.length < 3 ? pts : lo.slice(0, -1).concat(up.slice(0, -1));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of H) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const path = new Path2D();
    if (H.length < 3) path.ellipse((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + pad, (y1 - y0) / 2 + pad, 0, 0, 7);
    else {
      const n = H.length, nr = [];
      for (let i = 0; i < n; i++) { const a = H[i], b = H[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; nr.push([dy / l, -dx / l]); }
      for (let i = 0; i < n; i++) {
        const a = H[i], b = H[(i + 1) % n], m = nr[i], m2 = nr[(i + 1) % n];
        if (i === 0) path.moveTo(a[0] + m[0] * pad, a[1] + m[1] * pad);
        path.lineTo(b[0] + m[0] * pad, b[1] + m[1] * pad);
        path.arc(b[0], b[1], pad, Math.atan2(m[1], m[0]), Math.atan2(m2[1], m2[0]), false);
      }
      path.closePath();
    }
    return { path, x0, y0, x1, y1 };
  }
  hullRing(ctx, g, G, t, pts, mine) {
    const dA = dimOf(g, t.id); if (dA <= 0.004) return true;   // Б3-3: лагуна соседа погашена (место считаем занятым — без точки вместо неё)
    ctx.save(); ctx.globalAlpha = dA; try { return this.hullRing0(ctx, g, G, t, pts, mine); } finally { ctx.restore(); }
  }
  hullRing0(ctx, g, G, t, pts, mine) {
    // выпуклая оболочка (монотонная цепь)
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
    const H = lo.slice(0, -1).concat(up.slice(0, -1));
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of H) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (Math.max(x1 - x0, y1 - y0) < 10) return false;                    // ещё точка — обычный кружок
    if (x1 < -20 || y1 < -20 || x0 > g.w + 20 || y0 > g.h + 20) return true;
    const pad = 9, path = new Path2D();
    if (H.length < 3) { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2; path.ellipse(mx, my, (x1 - x0) / 2 + pad, (y1 - y0) / 2 + pad, 0, 0, 7); }
    else {
      // раздутая оболочка: края сдвинуты наружу на pad, в вершинах — дуги (оболочка против часовой в экранных осях)
      const n = H.length, nr = [];
      for (let i = 0; i < n; i++) { const a = H[i], b = H[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; nr.push([dy / l, -dx / l]); }
      for (let i = 0; i < n; i++) {
        const a = H[i], b = H[(i + 1) % n], m = nr[i], m2 = nr[(i + 1) % n];
        if (i === 0) path.moveTo(a[0] + m[0] * pad, a[1] + m[1] * pad);
        path.lineTo(b[0] + m[0] * pad, b[1] + m[1] * pad);
        path.arc(b[0], b[1], pad, Math.atan2(m[1], m[0]), Math.atan2(m2[1], m2[0]), false);
      }
      path.closePath();
    }
    const S = G.scheme, acc = S.acc || S.ownA || '#9B6BFF', ink = S.ownInk || '#AB83FF';
    // pE (ревью): не пунктир, а мягкое «пятно лагуны» — заливка 6–10 % и размытый край из широких прозрачных штрихов.
    // pF: архипелаг крупнее ~220 pt (Мальдивы на k 40) — не одна оболочка-«коридор», а пятно на каждый атолл
    // (точки, соседние по сетке 26 pt, — один атолл)
    const lc = mine ? acc : '#8A93A8';
    const soft = (pp, f) => {
      ctx.fillStyle = rgba(lc, (mine ? 0.1 : 0.07) * f); ctx.fill(pp);
      for (const [w, al] of [[14, 0.025], [8, 0.035], [3.5, 0.05]]) { ctx.lineWidth = w; ctx.strokeStyle = rgba(lc, (mine ? al * 2 : al) * f); ctx.stroke(pp); }
    };
    // pH (ревьюер п.1): с k 8 оболочку атоллов не рисуем — их форму дают отмели батиметрии; касание и подпись остаются
    if (g.k < 8) {
    ctx.save(); ctx.lineJoin = 'round';
    if (Math.max(x1 - x0, y1 - y0) > 220) {
      const C = 26, cell = new Map();
      for (const p of pts) { if (p[0] < -40 || p[1] < -40 || p[0] > g.w + 40 || p[1] > g.h + 40) continue; const k = Math.floor(p[0] / C) + ',' + Math.floor(p[1] / C); (cell.get(k) || cell.set(k, []).get(k)).push(p); }
      const seen = new Set();
      for (const k0 of cell.keys()) {
        if (seen.has(k0)) continue;
        const grp = [], st = [k0]; seen.add(k0);
        while (st.length) { const k = st.pop(); grp.push(...cell.get(k)); const [a, b] = k.split(',').map(Number);
          for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const q = (a + i) + ',' + (b + j); if (cell.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } } }
        soft(this.hullPath(grp, 7).path, 1.3);
      }
    } else soft(path, 1);
    if (mine) { ctx.lineWidth = 1; ctx.strokeStyle = rgba(ink, 0.45); ctx.stroke(path); }
    ctx.restore();
    }
    this._tinyAt.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, id: t.id, path });
    const nm = this.nameById && this.nameById.get(t.id);
    // подпись — у видимой части архипелага (кольцо больше экрана — к середине видимого куска)
    const vx = (Math.max(0, x0) + Math.min(g.w, x1)) / 2;
    if (nm && Math.max(x1 - x0, y1 - y0) >= 24) this._tinyLab.push({ name: nm, id: t.id, mine, x: vx, x0: x0 - pad, x1: x1 + pad, top: y0 - pad, bot: y1 + pad, vy0: Math.max(0, y0), vy1: Math.min(g.h, y1) });
    return true;
  }
  tinyAt(x, y, rad = 14) {
    let best = null, bd = rad * rad;
    if (typeof document !== 'undefined') { const c = this._hitCtx || (this._hitCtx = document.createElement('canvas').getContext('2d'));
      for (const t of this._tinyAt || []) if (t.path && c.isPointInPath(t.path, x, y)) return t.id; }
    for (const t of this._tinyAt || []) { const d = (t.x - x) ** 2 + (t.y - y) ** 2; if (d < bd) { bd = d; best = t.id; } }
    return best;
  }

  // ——— подписи. pD: иерархия «Паспорта» — страна (как пишется, разреженно, тихо) → столица (точка в кольце, полужирно) → город
  // (точка, обычный). Все подписи обходят пины, подписи ваших мест и друг друга (с полями 3–4 pt); плотность — по уровню
  // приближения; моря и океаны — курсивом цветом воды; реки — только крупные. Новая подпись проявляется за 240 мс
  // r4/type: места подписи внутри видимой суши страны. Растр 3 px на клетку, только эта страна (контуры кадра), отсечение по экрану
  // (без полосы таб-бара). Возвращает {step:[кегль, трекинг], tw, offs:[[dx,dy]…] от точки NE, area} — до 48 мест, ближние первыми
  fitCountry(ctx, g, c, ax, ay, steps, mine, vk, prev) {   // v251: prev — прежнее смещение подписи; если место ещё годится, оно идёт первым
    const src = g._srcCur, rings = (src && src.get(c.id)) || (this.extra && this.extra.get(c.id));
    const none = { vk, offs: [], step: steps[0], tw: 0, area: 0 };
    if (!rings || !rings.length) return none;
    const R = g.R, cx = g.cx, cy = g.cy, W = g.w, H = g.h - 96; let S = 3;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const polys = [];
    for (const r of rings) {
      const vc = g.view(r.c[0], r.c[1], r.c[2]); if (vc[2] < -r.sinRad) continue;
      const qx = cx + R * vc[0], qy = cy - R * vc[1], rr = R * r.sinRad + 2;
      if (qx + rr < 0 || qx - rr > W || qy + rr < 0 || qy - rr > H) continue;
      const step = Math.max(1, Math.floor(r.n / 900)), pts = [];
      for (let i = 0; i < r.n; i += step) {
        let v = g.view(r.xyz[3 * i], r.xyz[3 * i + 1], r.xyz[3 * i + 2]);
        if (v[2] < 0) { const L = Math.hypot(v[0], v[1]) || 1; v = [v[0] / L, v[1] / L]; }
        const px = cx + R * v[0], py = cy - R * v[1]; pts.push(px, py);
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      }
      if (pts.length >= 6) polys.push(pts);
    }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(W, x1); y1 = Math.min(H, y1);
    if (!polys.length || x1 - x0 < 12 || y1 - y0 < 8) return none;
    // v245: шаг растра растёт с площадью (не больше ≈6000 клеток): страна на весь экран считалась 16–25 мс на iPhone (36 000 клеток
    // × ступени кегля); места всё равно прореживаются до 10 px, так что шаг до 7 px точности не меняет
    S = Math.max(3, Math.ceil(Math.sqrt((x1 - x0) * (y1 - y0) / 6000)));
    const cw = Math.ceil((x1 - x0) / S) + 1, ch = Math.ceil((y1 - y0) / S) + 1;
    const cv = this._fitCv || (this._fitCv = (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : document.createElement('canvas')));
    if (cv.width < cw) cv.width = cw; if (cv.height < ch) cv.height = ch;
    const m = this._fitCtx || (this._fitCtx = cv.getContext('2d', { willReadFrequently: true }));
    m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, cw, ch);
    m.setTransform(1 / S, 0, 0, 1 / S, -x0 / S, -y0 / S);
    m.beginPath(); for (const p of polys) { m.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) m.lineTo(p[i], p[i + 1]); m.closePath(); }
    m.fillStyle = '#000'; m.fill('nonzero');
    // pN: полоса Нила (долина + 3 pt с каждой стороны) — красным поверх суши страны (source-atop): место подписи её не пересекает
    let nile = false;
    if (this.eu && g.k >= 1.02) {
      const np = new Path2D(); let any = false;
      for (const r of this.eu.N) { const b = r.bbox; if (b && (b[2] < 20 || b[0] > 40)) continue; if (this.onScreen(g, r, R, cx, cy)) { this.linePathR(g, np, r, R, cx, cy, 0, r.n - 1, false); any = true; } }
      if (any) { m.save(); m.globalCompositeOperation = 'source-atop'; m.strokeStyle = '#F00'; m.lineCap = 'round'; m.lineJoin = 'round'; m.lineWidth = this.nileW(g).wV + 6; m.stroke(np); m.restore(); nile = true; }
    }
    const px = m.getImageData(0, 0, cw, ch).data;
    // таблица сумм (суша = клетка залита больше чем наполовину)
    const T = new Int32Array((cw + 1) * (ch + 1)); let area = 0;
    const TN = nile ? new Int32Array((cw + 1) * (ch + 1)) : null;
    for (let j = 0; j < ch; j++) { let row = 0, rn = 0; for (let i = 0; i < cw; i++) { const o = 4 * (j * cw + i), on = px[o + 3] > 160 ? 1 : 0; row += on; area += on; T[(j + 1) * (cw + 1) + i + 1] = T[j * (cw + 1) + i + 1] + row;
      if (TN) { rn += px[o] > 60 ? 1 : 0; TN[(j + 1) * (cw + 1) + i + 1] = TN[j * (cw + 1) + i + 1] + rn; } } }
    const sumT = (A, i0, j0, i1, j1) => A[j1 * (cw + 1) + i1] - A[j0 * (cw + 1) + i1] - A[j1 * (cw + 1) + i0] + A[j0 * (cw + 1) + i0];
    const sum = (i0, j0, i1, j1) => sumT(T, i0, j0, i1, j1);
    // якорь — точка NE, если она на видимой суше; иначе середина видимой суши
    let tx = ax, ty = ay;
    { const i = Math.floor((ax - x0) / S), j = Math.floor((ay - y0) / S);
      if (!(i >= 0 && j >= 0 && i < cw && j < ch && px[4 * (j * cw + i) + 3] > 160)) {
        let sx = 0, sy = 0, k = 0; for (let jj = 0; jj < ch; jj += 2) for (let ii = 0; ii < cw; ii += 2) if (px[4 * (jj * cw + ii) + 3] > 160) { sx += ii; sy += jj; k++; }
        if (k) { tx = x0 + (sx / k + 0.5) * S; ty = y0 + (sy / k + 0.5) * S; } } }
    const vars = [];   // все ступени кегля: крупная занята флагом — пробуем меньшую
    for (const st of steps) {
      ff(ctx, `${mine ? 700 : 500} ${st[0]}px ${UIF}`, st[1] + 'px');
      const tw = textW(ctx, c.name);   // v244: ширина из кэша
      const bw = Math.ceil((tw + 4) / S), bh = Math.ceil((st[0] * 0.9 + 2) / S);   // буквы (высота строчных с выносными ≈ 0,9 кегля) + 2 px до берега; ореол может касаться берега
      if (bw > cw || bh > ch) continue;
      // буквы целиком на своей суше; на общем виде (k < 4) — не меньше 85 % рамки и обе трети строки (середина и концы) на ней:
      // крупная страна с флагом посередине получает имя, но «Греция» на Италии и «Нидерланды» в море невозможны
      const full = bw * bh, need = g.k < 4 ? (mine ? 0.75 : 0.85) : 1, cands = [];
      const cellOn = (i, j) => i >= 0 && j >= 0 && i < cw && j < ch && px[4 * (j * cw + i) + 3] > 160;
      for (let j = 0; j + bh <= ch; j++) for (let i = 0; i + bw <= cw; i++) {
        const sm = sum(i, j, i + bw, j + bh); if (sm < full * need) continue;
        if (TN && sumT(TN, i, j, i + bw, j + bh) > 0) continue;   // pN: рамка подписи задевает полосу Нила
        const jm = j + (bh >> 1);
        if (sm < full && !(cellOn(i + (bw >> 1), jm) && cellOn(i + 1, jm) && cellOn(i + bw - 2, jm))) continue;
        const X = x0 + (i + bw / 2) * S, Y = y0 + (j + bh / 2) * S;
        cands.push([X - ax, Y - ay, (X - tx) ** 2 + ((Y - ty) * 1.6) ** 2 + (full - sm) * 400]);
      }
      if (!cands.length) continue;
      cands.sort((a, b) => a[2] - b[2]);
      if (prev) {   // v251: прежнее место — первым, если рамка целиком на суше (проверка по той же маске)
        const i = Math.round((ax + prev.dx - x0) / S - bw / 2), j = Math.round((ay + prev.dy - y0) / S - bh / 2);
        const i0 = Math.max(i, 0), j0 = Math.max(j, 0), i1 = Math.min(i + bw, cw), j1 = Math.min(j + bh, ch);   // v255: рамка у края растра — по видимой части
        if (i1 > i0 && j1 > j0) { const sm = sum(i0, j0, i1, j1); if (sm >= full * Math.min(need, 0.35) && !(TN && sumT(TN, i0, j0, i1, j1) > 0)) cands.unshift([prev.dx, prev.dy, -1]); }
      }
      const offs = [];
      for (const q of cands) { if (offs.every(o => Math.abs(o[0] - q[0]) + Math.abs(o[1] - q[1]) >= 10)) offs.push([q[0], q[1]]); if (offs.length >= 48) break; }
      vars.push({ offs, step: st, tw });
    }
    ff(ctx, null, '0px');
    return vars.length ? { vk, vars, offs: vars[0].offs, step: vars[0].step, tw: vars[0].tw, area } : { ...none, vars: [], area };
  }
  drawCountries(ctx, g, G, boxes, avoid, taken) {
    const idle = !(g.interacting || g.moving);
    if (!this.countries || g.k < 1.4) { if (idle) g._labRest = new Map(); return; }
    const R = g.R, cx = g.cx, cy = g.cy, z = this.zoomZ(g), S = G.scheme;
    if (z > 9.5) { if (idle) g._labRest = new Map(); return; }
    const a0 = Math.max(0, Math.min(1, (g.k - 1.4) / 0.6)) * (z > 8.6 ? Math.max(0, (9.5 - z) / 0.9) : 1);
    // v255: рамки с меткой own — места, зарезервированные за подписями стран (см. drawLabels); своя рамка стране не мешает
    const hit = (b, own) => boxes.some(o => o.own !== own && !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3])) || avoid.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    // pH (ревьюер п.6): подпись своей страны может лечь поверх мелкой точки города (рамка < 150 px²), но не флага и не подписи
    // pI: рамка флага (≈26×26) для подписи своей страны ужата на 7 px с каждой стороны — имя может подойти к флагу вплотную
    const shr = (o) => { const ar = (o[2] - o[0]) * (o[3] - o[1]); return ar < 1100 && o[2] - o[0] < 40 ? [o[0] + 7, o[1] + 7, o[2] - 7, o[3] - 7] : o; };
    // pL (ревью pK: «Прага» / «Чехия» наползают): от подписей (рамки шире флага) — поле 4 pt
    // pN (ревью pM: «Прага» вплотную над «Чехия»): поле 6 pt
    const padT = (o) => { const ar = (o[2] - o[0]) * (o[3] - o[1]); const w = o[2] - o[0], h = o[3] - o[1]; if (ar < 1100 && w < 40 && w < h * 1.4) return shr(o); const py = h <= 22 ? 6 : 4; return [o[0] - 4, o[1] - py, o[2] + 4, o[3] + py]; };   // флаг — квадратная рамка; подпись (широкая, выс. ≤ 22: «Прага» 37×16) — над/под ней 6 pt
    const hitM = (b, own) => boxes.some(o0 => { if (o0.own === own) return false; if ((o0[2] - o0[0]) * (o0[3] - o0[1]) < 150) return false; const o = padT(o0); return !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]); }) || avoid.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    const skip = new Set((this._tinyLab || []).map(t => t.id));
    const lid0 = (px, py) => { const ll = g.invert(px, py); return ll ? g.landAt(ll[0], ll[1]) : null; };
    ctx.save(); ctx.lineJoin = 'round'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    const MAXC = z < 4 ? 16 : z < 6 ? 22 : 26;
    let n = 0;
    // r4/type: подпись страны — только внутри видимой части своей суши. Маска страны (растр 3 px) → таблица сумм → все места, где
    // рамка подписи (+3 px поля) целиком лежит на суше; порядок — от точки подписи Natural Earth (LABEL_X/Y). Не влезла — кегль
    // на ступень меньше; опять нет — подписи нет (своя страна узнаётся по флагу). Считается в покое раз на ступень приближения
    // и шаг сдвига; во время жеста — прежние места (смещения от точки NE), новые подписи не появляются — без мигания
    const vk = Math.round(Math.log2(g.k) * 4) + ':' + Math.round(g.lon0 * g.k / 12) + ':' + Math.round(g.lat0 * g.k / 12);
    const busy = g.interacting || g.moving; let budget = g.interacting ? 0 : g.moving ? 2 : 99;
    // v244: в покое расчёт мест (fitCountry — растр + getImageData на страну, 1–3 мс на iPhone) идёт в бюджете ≈3 мс на кадр, остальное —
    // в следующих кадрах (подпись пока на прежнем месте или появится чуть позже; и так проявляется 240 мс). Раньше после каждого жеста
    // все 15–30 стран считались в одном кадре — 20–45 мс
    const tB = performance.now(), tMax = g.moving ? 1.5 : 3; let fitN = 0;
    const mayFit = () => { if (budget <= 0) return false; if (fitN && performance.now() - tB > tMax) { this._fitMore = true; return false; } budget--; fitN++; return true; };   // v238: под пальцем новых расчётов нет (fitCountry читает маску getImageData), в инерции и полёте — не больше одного за кадр; подписи считаются в покое
    const order = this._cOrd && this._cOrdK === vk ? this._cOrd : this.countries.slice().sort((a, b) => {
      const sa = g.styles.get(a.id), sb = g.styles.get(b.id), ma = sa === 'visited' || sa === 'lived', mb = sb === 'visited' || sb === 'lived';
      return (mb - ma) || ((b._lp && b._lp.area || 0) - (a._lp && a._lp.area || 0)) || (a.mz - b.mz);
    });
    if (!busy) { this._cOrd = order; this._cOrdK = vk; }
    const live = new Map();
    for (const c of order) {
      if (n >= MAXC) break;
      if (c.mz > z + 0.6 || taken.has(c.name) || skip.has(c.id) || (this._placed && this._placed.has(c.name))) continue;   // «Сан-Марино» — один раз
      const v = g.view(c.v[0], c.v[1], c.v[2]); if (v[2] < 0.15) continue;
      const x = cx + R * v[0], y = cy - R * v[1];
      const st = g.styles.get(c.id), mine = st === 'visited' || st === 'lived';
      const ant = c.id === '010', big = c.mz <= 3 && z >= 4.2;
      // r4/type: две ступени, видно с первого взгляда — своя страна 15/700 белым (ореол в тон заливки), чужая 11,5/500 #8A93A8
      const steps = ant ? [[17, 3.4]] : mine ? [[15, 0.6], [13.5, 0.5], [12, 0.4], [11, 0.3], [10.5, 0.2]] : big ? [[12, 1.4], [11, 1]] : [[11, 1], [10.5, 0.6]];
      let cc = c._lp;
      if (!(cc && (cc.vk === vk || busy)) && mayFit()) { const _t = performance.now(); cc = c._lp = this.fitCountry(ctx, g, c, x, y, steps, mine, vk, g._labRest && g._labRest.get(c.id)); if (g._pf) g._pf['l.fit'] = (g._pf['l.fit'] || 0) + performance.now() - _t; }
      if (!cc || !cc.vars || !cc.vars.length) continue;
      let b = null, xx = x, yy = y, fs = 0, ls = 0;
      // v250 (Роман: «при вращении названия начинают перемещаться»): подпись липнет к прежнему месту — если оно ещё внутри суши
      // (есть среди мест расчёта, допуск 8 px) и свободно, берём его, а не «лучшее» по близости к точке NE
      const L0p = g._labRest && g._labRest.get(c.id);
      if (busy && !L0p) continue;   // v255: в жесте новые подписи не появляются и ничего не ищется — только прежние, на своих точках
      // v250–v257: в жесте (и после одной перекладки за период покоя) подпись приколота к своей точке на глобусе (geo-якорь) — иначе
      // у края шара она «плыла» по стране. v257 (Роман: «при зуме не менять размер и место»): и в покое после зума подпись держит
      // место и кегль, пока масштаб в пределах ×2,5 от того, при котором она появилась (k0), и место свободно. Ушла за край — ждёт
      if (L0p) {
        let px = x + L0p.dx, py = y + L0p.dy, off = false;
        if (L0p.gv) { const q = g.view(L0p.gv[0], L0p.gv[1], L0p.gv[2]); if (q[2] < 0.05) off = true; else { px = g.cx + q[0] * g.R; py = g.cy - q[1] * g.R; } }
        const bb = [px + L0p.b[0] - L0p.dx, py + L0p.b[1] - L0p.dy, px + L0p.b[2] - L0p.dx, py + L0p.b[3] - L0p.dy];
        if (bb[0] < -40 || bb[2] > g.w + 40 || bb[1] < -40 || bb[3] > g.h) off = true;
        const zoomHold = !busy && L0p.k0 && g.k > L0p.k0 / 2.5 && g.k < L0p.k0 * 2.5 && !(mine ? hitM(bb, c.id) : hit(bb, c.id));
        if (busy || c._mvRest === g._restId || zoomHold) { if (off) continue; xx = px; yy = py; b = bb; fs = -1; ls = L0p.ls; }
      }
      if (L0p && !busy) for (const V of cc.vars) {
        if (b) break;
        const o = V.offs.find(o => Math.abs(o[0] - L0p.dx) + Math.abs(o[1] - L0p.dy) <= 8); if (g._dbgLab) (g._dbgLab[c.name] = g._dbgLab[c.name] || []).push(['V', V.step[0], !!o, cc.vk === vk, V.offs.slice(0, 3).map(a => a.join('/')).join(' '), 'L0p', L0p.dx, L0p.dy]); if (!o) continue;
        const tw = V.tw, q = [x + L0p.dx - tw / 2 - 3, y + L0p.dy - V.step[0] * 0.62, x + L0p.dx + tw / 2 + 3, y + L0p.dy + V.step[0] * 0.62];   // ровно прежнее место (o — лишь подтверждение, что оно на суше)
        if (q[0] < 4 || q[2] > g.w - 4 || q[1] < 0 || q[3] > g.h - 96 || (mine ? hitM(q, c.id) : hit(q, c.id))) { if (g._dbgLab) g._dbgLab[c.name].push(['q-fail', q.map(Math.round).join(','), 'hit', boxes.filter(o => o.own !== c.id && !(q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3])).map(o => (o.own || o.tag || '?') + ':' + o.map(Math.round).join(',')).join(' | '), 'avoid', avoid.filter(o => !(q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3])).length]); continue; }
        b = q; xx = x + L0p.dx; yy = y + L0p.dy; [fs, ls] = V.step;
      }
      for (const V of cc.vars) {
        if (b) break;
        const tw = V.tw;
        for (const [dx, dy] of V.offs) {
          const q = [x + dx - tw / 2 - 3, y + dy - V.step[0] * 0.62, x + dx + tw / 2 + 3, y + dy + V.step[0] * 0.62];
          if (q[0] < 4 || q[2] > g.w - 4 || q[1] < 0 || q[3] > g.h - 96 || (mine ? hitM(q, c.id) : hit(q, c.id))) continue;
          b = q; xx = x + dx; yy = y + dy; [fs, ls] = V.step; break;
        }
        if (b) break;
      }
      // pL (ревью pK, п.3): во время жеста подпись страны держится на прежнем месте (смещение от точки страны), даже если новый
      // расчёт места не нашёл; перекладка — только в покое, с затуханием 200 мс (старая гаснет, новая проявляется)
      // в жесте — только подписи последнего покоя (новые не появляются), каждая на прежнем месте, если новое не нашлось
      const L0 = g._labRest && g._labRest.get(c.id);
      if (busy && g._labRest && !L0) continue;
      let font = fs === -1 && L0p ? L0p.font : null;
      if (!b && busy && L0) { xx = x + L0.dx; yy = y + L0.dy; b = [x + L0.b[0], y + L0.b[1], x + L0.b[2], y + L0.b[3]]; font = L0.font; ls = L0.ls; if (b[0] < -40 || b[2] > g.w + 40) b = null; }
      if (!b) continue;
      ff(ctx, font || `${mine ? 700 : 500} ${fs}px ${UIF}`, ls + 'px');
      boxes.push(b); n++;
      if (!busy && L0 && (Math.abs(L0.dx - (xx - x)) + Math.abs(L0.dy - (yy - y)) > 3 || L0.font !== ctx.font)) { c._mvRest = g._restId;   // v255: одна перекладка за период покоя
        const gh0 = this._ghost || (this._ghost = new Map()); gh0.set(c.id + '#m', { ...L0, t: performance.now() });
        if (this._seen) this._seen.set('c' + c.id, performance.now() + 230);   // v255: сначала старая гаснет (200 мс), потом новая проявляется — движения нет
      }
      const al = a0 * Math.max(0, this.fadeA('c' + c.id)), dA = g.focus ? 1 - (g.dim || 0) : 1;   // Б3-3: при открытой стране подписи стран гаснут (все, и её собственная)
      ctx.globalAlpha = al * dA;
      if (al <= 0) { this._fading = true; { const ll = g.flat ? null : g.invert(xx, yy), gv = ll ? toVec(ll[0], ll[1]) : (L0p && L0p.gv) || null; live.set(c.id, { name: c.name, dx: xx - x, dy: yy - y, c, font: ctx.font, ls, lw: 0, sk: '', fl: '', b: [b[0] - x, b[1] - y, b[2] - x, b[3] - y], gv, sx: xx, sy: yy, k0: g.k, src: 'wait' }); } continue; }   // v255: место занято, рисовать ещё рано
      const FRc = S.frost && mine;
      const lw = FRc ? 3 : mine ? 3 : 2.2, sk = FRc ? '#EAF1FA' : mine ? 'rgba(52,22,128,0.55)' : 'rgba(4,5,8,0.62)', fl = FRc ? '#2A2F3D' : mine ? '#FFFFFF' : '#8A93A8';
      if (dA > 0.004) haloText(ctx, c.name, xx, yy, lw, sk, fl);   // v244: из кэша картинок
      { const ll = g.flat ? null : g.invert(xx, yy), gv = ll ? toVec(ll[0], ll[1]) : (L0p && L0p.gv) || null;   // v253: точка подписи на глобусе
        live.set(c.id, { name: c.name, dx: xx - x, dy: yy - y, c, font: ctx.font, ls, lw, sk, fl, b: [b[0] - x, b[1] - y, b[2] - x, b[3] - y], gv, sx: xx, sy: yy, k0: fs === -1 && L0p && L0p.k0 ? L0p.k0 : g.k, src: fs === -1 ? 'L0' : L0p ? 'rest' : 'new' }); }
    }
    // ушедшая подпись гаснет за 180 мс (ease-out) на своём месте, если её место не заняли — без «щелчка» при зуме
    const now = performance.now(), gh = this._ghost || (this._ghost = new Map());
    for (const [id, L] of this._lastC || []) if (!live.has(id) && !gh.has(id)) gh.set(id, { ...L, t: now });
    for (const id of live.keys()) gh.delete(id);
    for (const [id, L] of gh) {
      const p = (now - L.t) / 200; if (p >= 1) { gh.delete(id); continue; }   // pL: исчезновение 200 мс (pG: 160)
      const v = g.view(L.c.v[0], L.c.v[1], L.c.v[2]); if (v[2] < 0.15) { gh.delete(id); continue; }
      const x = cx + R * v[0], y = cy - R * v[1], q = [x + L.b[0], y + L.b[1], x + L.b[2], y + L.b[3]];
      if (!String(id).endsWith('#m') && hit(q)) { gh.delete(id); continue; }
      ff(ctx, L.font, L.ls + 'px'); ctx.globalAlpha = a0 * (1 - p) * (1 - p) * (g.focus ? 1 - (g.dim || 0) : 1);
      if (ctx.globalAlpha > 0.004) haloText(ctx, L.name, x + L.dx, y + L.dy, L.lw, L.sk, L.fl);   // v244: из кэша картинок
      this._fading = true;
    }
    this._lastC = live; if (!busy) g._labRest = live;
    ff(ctx, null, '0px');
    ctx.restore();
  }
  // подписи мелких стран у кольца-контура (pD): над кольцом, если места нет — под ним
  drawTinyLabels(ctx, g, boxes, avoid) {
    const hit = (b) => boxes.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3])) || avoid.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ff(ctx, null, '1.5px');
    for (const t of this._tinyLab || []) {
      if (this._placed && this._placed.has(t.name)) continue;
      ff(ctx, `${t.mine ? 600 : 500} 12px ${UIF}`);
      const tw = textW(ctx, t.name);
      const ym = Math.max(70, Math.min(g.h - 170, (t.vy0 + t.vy1) / 2));
      for (const [x, y] of [[t.x, t.top - 10], [t.x, t.bot + 10], [t.x, ym], [t.x0 - tw / 2 - 8, ym], [t.x1 + tw / 2 + 8, ym]]) {
        const b = [x - tw / 2 - 3, y - 8, x + tw / 2 + 3, y + 8];
        if (b[0] < 4 || b[2] > g.w - 4 || b[1] < 0 || b[3] > g.h - 96 || hit(b)) continue;
        boxes.push(b);
        ctx.globalAlpha = this.fadeA('t' + t.id) * dimOf(g, t.id);
        if (ctx.globalAlpha > 0.004) haloText(ctx, t.name, x, y, 2.2, 'rgba(4,5,8,0.7)', t.mine ? 'rgba(255,255,255,0.95)' : '#8A93A8');   // v244: из кэша картинок
        break;
      }
    }
    ff(ctx, null, '0px');
    ctx.restore();
  }
  drawLabels(ctx, g, G, mode, boxes, avoid, taken) {
    if (!this.places || g.flat) return;
    if (g._labLog) g._labLog = [];   // v255: журнал положений подписей городов за кадр (автотест)
    // v255: номер «периода покоя» — растёт при каждой остановке шара; за один период подпись вправе сменить место не больше
    // одного раза (иначе две подписи перебивают друг другу места и качаются туда-сюда)
    { const bz = g.interacting || g.moving; if (bz) g._wasBusy = true; else if (g._wasBusy) { g._wasBusy = false; g._restId = (g._restId || 0) + 1; } }
    LSB.spent = 0; LSB.more = false;   // v244: бюджет новых картинок подписей — на кадр
    const pc = !mode && G.scheme.pass;   // вариант В: подписи стран — с общего вида; вблизи — после городов (города важнее)
    this._placed = new Set(taken);
    if (g.k < DETAIL_K - 0.5) { if (pc) this.drawTinyLabels(ctx, g, boxes, avoid); if (pc) this.drawCountries(ctx, g, G, boxes, avoid, taken); if (pc) this.fadeEnd(g); else if (LSB.more) this._again = true; return; }
    const R = g.R, cx = g.cx, cy = g.cy, z = this.zoomZ(g);
    const a0 = Math.max(0, Math.min(1, (g.k - (DETAIL_K - 0.5)) / 1.5));
    const sun = mode === 'night' ? sunNow() : null;
    const dayOk = (v) => !sun || v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2] > -0.03;   // «День и ночь»: только дневная сторона (и сумерки)
    const P = pc ? 4 : 0;   // поля вокруг подписи «Паспорта» — воздух между словами
    const hit = (b) => { const q = P ? [b[0] - P, b[1] - P / 2, b[2] + P, b[3] + P / 2] : b; return boxes.some(o => !(q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3])) || avoid.some(o => !(q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3])); };
    const scheme = !mode, S = G.scheme;
    const ink = G.label, halo = pc ? 'rgba(4,6,12,0.72)' : G.labelHalo;
    const FA = (k) => pc ? this.fadeA(k) : 1;
    ctx.save(); ctx.globalAlpha = a0; ctx.lineJoin = 'round'; ctx.textBaseline = 'middle';
    let n = 0; const MAX = pc ? (z < 5 ? 12 : z < 6.5 ? 20 : z < 7.5 ? 26 : 32) : 40;
    // моря и заливы — курсивом, цвет воды (океаны — крупнее и шире)
    const seaInk = scheme ? (S.seaInk || '#9CC2F2') : 'rgba(200,222,255,0.85)', seaHalo = S.pass ? 'rgba(4,5,8,0.75)' : rgba('#06142E', 0.7);
    ctx.textAlign = 'center';
    const PF = window.__bprof ? (g._pf || (g._pf = {})) : null; let _tp = performance.now(); const lap = (n) => { if (!PF) return; const t = performance.now(); PF['l.' + n] = (PF['l.' + n] || 0) + t - _tp; _tp = t; };   // v244: разбор времени подписей для bench
    // v255 (Роман: «названия стран прыгают»): места подписей стран из последнего покоя резервируются заранее — иначе появившаяся
    // в покое подпись города занимала место, и подпись страны переезжала. Рамка помечена own = id страны (своя ей не мешает)
    if (pc && g._labRest) for (const [id, L] of g._labRest) {
      if (!L.gv) continue; const q = g.view(L.gv[0], L.gv[1], L.gv[2]); if (q[2] < 0.05) continue;
      const px = g.cx + q[0] * g.R, py = g.cy - q[1] * g.R, r = [px + L.b[0] - L.dx, py + L.b[1] - L.dy, px + L.b[2] - L.dx, py + L.b[3] - L.dy];
      if (r[2] < 0 || r[0] > g.w || r[3] < 0 || r[1] > g.h) continue; r.own = id; boxes.push(r);
    }
    for (const s of this.seas) {
      if (s.mz > z + 0.2 || (s.cl === 'ocean' && z > 6)) continue;
      if (!dayOk(s.v)) continue;
      const v = g.view(s.v[0], s.v[1], s.v[2]); if (v[2] < 0.25) continue;
      const x = cx + R * v[0], y = cy - R * v[1];
      const oc = pc && s.cl === 'ocean';
      ff(ctx, `italic 500 ${oc ? 13 : pc ? 11.5 : 12}px ${UIF}`, pc ? (oc ? '2.5px' : '0.8px') : null);
      const tw = textW(ctx, s.name);   // v244: ширина из кэша
      const b = [x - tw / 2 - 2, y - 8, x + tw / 2 + 2, y + 8];
      if (b[0] < 4 || b[2] > g.w - 4 || b[1] < 0 || b[3] > (pc ? g.h - 96 : g.h) || hit(b)) continue;
      b.tag = 'sea:' + s.name; boxes.push(b);
      ctx.globalAlpha = a0 * FA('s' + s.name) * dimOf(g, null);
      if (ctx.globalAlpha > 0.004) haloText(ctx, s.name, x, y, pc ? 2.2 : 3, scheme ? seaHalo : halo, pc ? 'rgba(178,190,212,0.86)' : seaInk);   // pO (V51): моря — мягкий серо-голубой курсив; v244: из кэша картинок
    }
    ff(ctx, null, '0px'); lap('seas');
    // pN (ревью pM: «Прага» вплотную над «Чехия»): до z 6,5 подписи стран ставятся раньше городов атласа (иерархия «Паспорта»
    // страна → столица → город), города обходят их с полем 4 pt; ближе — как было (города важнее). Ступень — только по k
    const early = pc && z < 6.5;
    if (early) { this.drawTinyLabels(ctx, g, boxes, avoid); lap('tiny'); this.drawCountries(ctx, g, G, boxes, avoid, taken); lap('countries'); for (const L of (this._lastC || new Map()).values()) this._placed.add(L.name); }
    // города: столицы раньше, дальше — по min_zoom Natural Earth и населению. pD: крупные столицы раньше крошечных
    // (Рим раньше Ватикана — иначе подпись Ватикана занимала место у Рима)
    const placedCaps = [];
    if (g._card && g.hideLabel) { const q = g.project(g._card.x.lon, g._card.x.lat); if (q.visible) placedCaps.push([q.x, q.y]); }   // pE: у города карточки не ставим Ватикан
    lap('pre');
    const order = pc ? (this._pOrd || (this._pOrd = this.places.slice().sort((a, b) => (b.cap - a.cap) || ((a.pop < 2e4) - (b.pop < 2e4))))) : this.places;
    // v281 (Роман: «города, в которых не был, смешиваются с Лионом»): на k ≥ 7 свои города — главные. Атлас (и столицы) в 40 px
    // от своего города — точки или флага-столицы (globe._drawnPins этого кадра) — не ставится (гаснет 6,5 → 7, место не бронируется);
    // атласные города на своей заливке — тише на 30 % (столицы — как были). Свои подписи ставятся раньше (drawPins) — приоритет у них
    const own7 = pc ? Math.max(0, Math.min(1, (g.k - 6.5) / 0.5)) : 0;
    const ownPts = own7 > 0 ? (g._drawnPins || []).filter(d => d.pin && !d.pin.fan && !d.pin.edge && (d.pin.kind === 'drop' ? !!d.pin.label : !!d.pin.city)).map(d => [d.pin.sx ?? d.x, d.pin.sy ?? d.y]) : [];
    for (const p of order) {
      if (n >= MAX) break;
      const show = p.cap ? z >= 4 : p.mz <= z - 0.6;
      if (!show || taken.has(p.name) || p.name === g.hideLabel) continue;
      if (!dayOk(p.v)) continue;
      const v = g.view(p.v[0], p.v[1], p.v[2]); if (v[2] < 0.2) continue;
      const x = cx + R * v[0], y = cy - R * v[1];
      if (x < 0 || y < 0 || x > g.w || y > g.h) continue;
      let nearOwn = 0;   // v281: доля гашения у своего города (1 — не рисуем и место не бронируем)
      if (own7 > 0 && ownPts.some(([qx, qy]) => Math.hypot(qx - x, qy - y) < 40)) { if (own7 >= 1) continue; nearOwn = own7; }
      if (pc && p.pop < 2e4 && (placedCaps.some(([qx, qy]) => Math.abs(qx - x) + Math.abs(qy - y) < 40) || (g._drawnPins || []).some(d => d.pin && d.pin.kind === 'drop' && Math.abs(d.x - x) + Math.abs((d.tip ? d.tip[1] : d.y) - y) < 40))) continue;   // pF: и у капли своей страны   // Ватикан у Рима, Монако у Ниццы
      const big = p.cap || p.pop > 3e6;
      const f = pc ? (p.cap ? `600 11.5px ${UIF}` : big ? `500 11.5px ${UIF}` : `500 10.5px ${UIF}`)   /* r4/type: атлас тише своих (свои — 13/700) */ : `${big ? 700 : 600} ${big ? 13 : 11.5}px ${UIF}`;
      ff(ctx, f);
      const tw = textW(ctx, p.name), dr = pc ? (p.cap ? 3 : 2) : big ? 3 : 2.3, hgt = big ? 9 : 8;
      const dot = [x - dr - 1, y - dr - 1, x + dr + 1, y + dr + 1];
      // на месте города уже стоит ваш пин (капля страны в столице) — точку не рисуем, подпись ставим рядом с пином
      const under = hit(dot); if (under && !big) continue;
      const gx = under ? 15 + P : dr + 3;   // pD: поля P — иначе подпись у своей капли всегда «задевала» её
      const opts = [[x + gx, y - hgt, x + gx + 2 + tw, y + hgt, x + gx + 1, 'left'], [x - gx - 2 - tw, y - hgt, x - gx, y + hgt, x - gx - 1, 'right'], [x - tw / 2 - 1, y + dr + 1, x + tw / 2 + 1, y + dr + 2 * hgt + 1, x, 'center', y + dr + hgt + 1]];
      // v250: сторона подписи липнет к прежней (p._side), меняется только если прежнее место занято или вышло за край
      const okO = (o) => o[0] >= 4 && o[2] <= g.w - 4 && o[1] >= 0 && o[3] <= (pc ? g.h - 96 : g.h) && !hit(o);
      const busyP = g.interacting || g.moving;
      const hold = busyP || p._mvRest === g._restId;   // v251/v255: в жесте и после одной смены за период покоя сторона не меняется — подпись лучше погаснет, чем перескочит
      const o = (p._side != null && opts[p._side] && okO(opts[p._side])) ? opts[p._side] : (hold && p._side != null ? null : opts.find(okO)); if (!o) continue;
      const side = opts.indexOf(o);
      if (p._side != null && side !== p._side) { p._mvRest = g._restId; p._flipT = performance.now(); p._old = opts[p._side]; if (this._seen) this._seen.set('p' + p.name + ':' + side, p._flipT + 220); }   // v255: смена стороны — старая гаснет 200 мс, новая проявляется после
      p._side = side; o.tag = 'city:' + p.name; if (g._labLog) g._labLog.push([p.name, (o[0] + o[2]) / 2, (o[1] + o[3]) / 2]);   // v255: журнал для автотестатеста
      boxes.push(dot, o); n++; if (p.cap) placedCaps.push([x, y]); this._placed.add(p.name);
      // pE: чья территория под городом (контуры 1:50m, один раз на город) — на своей стране подписи белые, на чужой #8A93A8
      if (pc) p.cid = g.terrAt(p.lon, p.lat);
      const stP = pc ? g.styles.get(p.cid) : null; let ownP = stP === 'visited' || stP === 'lived', FRp = ownP && S.frost;
      // pF: цвет подписи — по тому, что под ней (своя заливка — #EDE5FF / на инее #2A2F3D, чужая суша — #8A93A8, вода — светлее);
      // считается раз на ступень приближения и сторону подписи
      let underOwn = ownP;
      if (pc) {
        const ck = Math.round(Math.log2(g.k) * 4) + ':' + opts.indexOf(o);
        if (p._uk !== ck) { const ll = g.invert((o[0] + o[2]) / 2, (o[1] + o[3]) / 2), u = ll ? g.landAt(ll[0], ll[1]) : null, su = g.styles.get(u); p._uk = ck; p._uo = su === 'visited' || su === 'lived'; }
        underOwn = p._uo;
      }
      if (FRp && !underOwn) FRp = false;
      // pL (ревью pK, п.3): город атласа на своей заливке — только с k 8 (проявление 7 → 8 по k), до того Фиолет без «призраков»
      const oF = pc && underOwn && !S.frost ? Math.max(0, Math.min(1, g.k - 7)) : 1;
      if (oF <= 0) { boxes.length -= 2; n--; this._placed.delete(p.name); continue; }
      const dP = pc ? dimOf(g, p.cid) : 1;   // Б3-3: города соседей гаснут, города открытой страны остаются
      const quiet = pc && underOwn && !p.cap ? (1 - 0.3 * own7) * (1 - nearOwn) : 1 - nearOwn;   // v281: атлас на своей заливке тише на 30 % с k 7; у своего города гаснет
      const aP = Math.max(0, FA('p' + p.name + ':' + p._side)); ctx.globalAlpha = a0 * aP * oF * dP * quiet;   // v251/v255: смена стороны — с проявлением после затухания старой
      const skipTxt = aP <= 0 || dP <= 0.004; if (aP <= 0) this._fading = true;
      if (dP <= 0.004) { if (g._labLog) g._labLog.pop(); continue; }   // погашенная подпись места не занимает в журнале автотеста
      if (!under) {
        if (pc) {   // pE: город атласа — маленькая тёмная/серая точка без колец (белые 12 pt — только ваши города)
          const r0 = p.cap ? 3 : 2;
          ctx.beginPath(); ctx.arc(x, y, r0, 0, 7);
          ctx.fillStyle = ownP ? (FRp ? '#2A2F3D' : '#1E1442') : (p.cap ? '#8A93A8' : '#6F7891'); ctx.fill();
          ctx.lineWidth = 1; ctx.strokeStyle = ownP ? (FRp ? 'rgba(234,241,250,0.9)' : 'rgba(255,255,255,0.75)') : 'rgba(4,5,8,0.85)'; ctx.stroke();
        } else {
          ctx.beginPath(); ctx.arc(x, y, dr, 0, 7);
          ctx.fillStyle = scheme ? (p.cap ? '#F4F7FB' : '#D9E1EC') : '#F4F6FA'; ctx.fill();
          ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(4,8,18,0.85)'; ctx.stroke();
          if (p.cap) { ctx.beginPath(); ctx.arc(x, y, 1.1, 0, 7); ctx.fillStyle = 'rgba(4,8,18,0.85)'; ctx.fill(); }
        }
      }
      ctx.textAlign = o[5]; const ty = o[6] ?? y;
      const FRu = pc && S.frost && underOwn;
      // pL (ревью pK, п.3: серые «призраки» на Фиолете): на своей заливке город атласа — белый 0,95 с тёмно-фиолетовой обводкой 3 pt
      if (!skipTxt) haloText(ctx, p.name, o[4], ty, pc ? (FRu ? 3 : underOwn ? 3 : 2.2) : 3.2, pc ? (FRu ? '#EAF1FA' : underOwn ? 'rgba(26,10,72,0.78)' : 'rgba(4,5,8,0.7)') : halo,
        pc ? (FRu ? '#2A2F3D' : underOwn ? 'rgba(255,255,255,0.95)' : (p.cap ? '#8A93A8' : '#6F7891')) : big ? ink : (scheme ? '#DCE3EE' : 'rgba(244,246,250,0.92)'));
      if (p._old && performance.now() - p._flipT < 200) { const q = p._old, t = (performance.now() - p._flipT) / 200; ctx.globalAlpha = a0 * oF * quiet * (1 - t) * (1 - t); ctx.textAlign = q[5]; haloText(ctx, p.name, q[4], q[6] ?? y, pc ? (FRu ? 3 : underOwn ? 3 : 2.2) : 3.2, pc ? (FRu ? '#EAF1FA' : underOwn ? 'rgba(26,10,72,0.78)' : 'rgba(4,5,8,0.7)') : halo,
        pc ? (FRu ? '#2A2F3D' : underOwn ? 'rgba(255,255,255,0.95)' : (p.cap ? '#8A93A8' : '#6F7891')) : big ? ink : (scheme ? '#DCE3EE' : 'rgba(244,246,250,0.92)')); this._fading = true; }   // v255: старая сторона гаснет   // v244: из кэша картинок
    }
    // реки по имени (свой словарь) — одна подпись на реку, у середины видимого куска; «Паспорт» — только крупные (NE min_zoom ≤ 4)
    const fc = this.frameCells(g);
    if (fc && z >= 5.5) {
      ff(ctx, `italic 500 11px ${UIF}`, pc ? '0.6px' : null); ctx.textAlign = 'center';
      lap('cities');
      const done = new Set();
      for (const cell of fc.cells) for (const r of cell.riv) {
        if (!r.name || done.has(r.name) || r.mz > z || (pc && r.mz > Math.max(4, z - 1.2))) continue;   // pE: вблизи (z ≥ 7) — и средние реки (Тибр)
        const pts = [];
        for (let i = 0; i < r.n; i += Math.max(1, r.n >> 5)) {
          const v = g.view(r.xyz[3 * i], r.xyz[3 * i + 1], r.xyz[3 * i + 2]); if (v[2] < 0.3) continue;
          const x = cx + R * v[0], y = cy - R * v[1]; if (x > 30 && y > 30 && x < g.w - 30 && y < g.h - 30) pts.push([x, y, r.xyz.subarray(3 * i, 3 * i + 3)]);
        }
        if (pts.length < 2) continue;
        // pK (ревью pJ: «Тибр» без реки и «ТибрИталия»): подпись — только там, где сама линия реки видна (не под маской
        // маркеров 24 px, см. drawRivers), и с отступом 6 pt от других подписей
        const PM = (g._drawnPins || []).filter(d => d.x > -30 && d.y > -30 && d.x < g.w + 30 && d.y < g.h + 30);
        const vis = pts.filter(([px, py]) => !PM.some(d => Math.hypot(d.x - px, d.y - py) < 34));
        if (vis.length < 2) continue;
        const [x, y, vv] = vis[vis.length >> 1];
        if (!dayOk(vv)) continue;
        const tw = textW(ctx, r.name), b = [x - tw / 2 - 6, y - 21, x + tw / 2 + 6, y + 3];
        if (hit(b)) continue;
        boxes.push(b); done.add(r.name);
        // pO (V51): подпись реки на своей стране — яркий белый на тёмно-фиолетовой обводке, на чужой — мягкий серый
        let rOwn = false, rId = null;
        if (pc) { const ll = g.invert(x, y - 9), su = ll ? g.landAt(ll[0], ll[1]) : null, st = g.styles.get(su); rOwn = st === 'visited' || st === 'lived'; rId = su; }
        ctx.globalAlpha = a0 * FA('r' + r.name) * dimOf(g, rId);
        if (ctx.globalAlpha > 0.004) haloText(ctx, r.name, x, y - 9, 3, pc ? (rOwn ? 'rgba(26,10,72,0.78)' : 'rgba(4,5,8,0.7)') : scheme ? seaHalo : halo, pc ? (rOwn ? 'rgba(255,255,255,0.96)' : 'rgba(166,175,192,0.92)') : scheme ? (S.seaInk || '#9CC2F2') : 'rgba(200,222,255,0.9)');   // v244: из кэша картинок
      }
      ff(ctx, null, '0px');
    }
    ctx.restore();
    lap('rivers');
    if (pc && !early) { this.drawTinyLabels(ctx, g, boxes, avoid); lap('tiny'); this.drawCountries(ctx, g, G, boxes, avoid, taken); lap('countries'); }
    if (pc) this.fadeEnd(g); else if (LSB.more) this._again = true;
  }
}
