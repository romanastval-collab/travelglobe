import { OLD as OLDR } from './relief.js';
// Вариант Б (консилиум «Глобус», 15.12.2026): детали при приближении — общий слой для всех трёх глобусов.
// Данные: Natural Earth 1:10m (общественное достояние), границы «как у ООН» (таблица r10 3.4), data/geo/ (tools: /tmp/g233/pBw/build.py).
// Три уровня: 1 — k 4…9, 2 — k 9…30, 3 — k ≥ 30; клетки 90° / 45° / 45°, грузятся, когда попали в кадр.
// Каждый режим красит слой по-своему: «Спутник» — тонкие светлые линии и подписи; «День и ночь» — подписи только на дневной
// стороне; «Схема» — атлас: суша, вода, реки, озёра, моря и подписи (цвета «Схемы»). Мелкие страны — кружок в любом режиме.
import { toVec } from './globe.js';
import { DISPUTED_AS } from './fields.js';   // v347: чья спорная земля под своим ключом (NCY)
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
// W-201: вариант подписей — ?lbl=0|A|B|C (0 — как было до W-201)
const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
const LBL = () => (typeof window !== 'undefined' && window.__lbl) || (QS && QS.get('lbl')) || 'B';   // Роман 21.12: «1B»
const BRIGHT = (fl) => /^(#F|#f|rgba\(2[45]\d,\s*2[45]\d)/.test(fl);
export function haloText(ctx, name, x, y, lw, sk, fl) {
  const T = ctx.getTransform ? ctx.getTransform() : null, dpr = T ? (T.a || 1) : 1;
  const ls = ctx.letterSpacing || '0px', al = ctx.textAlign || 'start', V = LBL(), own = BRIGHT(fl);
  const font0 = ctx.font, fontV = V === 'B' && own ? font0.replace(/^(?:(?:italic|normal|bold|\d+)\s+)*(\d+(?:\.\d+)?)px/, (m, px) => `800 ${(+px + 1)}px`) : font0;
  if (V === 'B' && own) { lw = Math.min(lw, 2.4); sk = 'rgba(10,6,28,0.92)'; fl = '#FFFFFF'; }
  const plate = V === 'C' && own;
  if (plate) { lw = 0; fl = '#FFFFFF'; }
  const key = `${fontV}|${ls}|${lw}|${sk}|${fl}|${al}|${Math.round(dpr * 100)}|${V}|${name}`;
  let e = LSC.get(key);
  if (!e) {
    if (LSB.spent > 2) { LSB.more = true; return false; }
    const t0 = performance.now();
    ctx.font = fontV; const tw = ctx.measureText(name).width; ctx.font = font0; const fs = parseFloat(ctx.font.match(/(\d+(?:\.\d+)?)px/)?.[1] || 12);
    const pad = (plate ? 6 : lw) + 2, w = Math.ceil(tw + pad * 2), h = Math.ceil(fs * 1.5 + pad * 2);
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.ceil(w * dpr)); cv.height = Math.max(1, Math.ceil(h * dpr));
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.font = fontV; if ('letterSpacing' in c) c.letterSpacing = ls; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (plate) { const ph = fs + 8; c.beginPath(); c.roundRect(pad - 5, h / 2 - ph / 2, tw + 10, ph, ph / 2); c.fillStyle = 'rgba(16,10,36,0.78)'; c.fill(); }
    else { c.lineWidth = lw; c.strokeStyle = sk; c.strokeText(name, pad, h / 2); }
    c.fillStyle = fl; c.fillText(name, pad, h / 2);
    e = { cv, w, h, pad, tw };
    if (LSC.size > 600) LSC.clear();
    LSC.set(key, e); LSB.spent += performance.now() - t0;
  }
  const ox = al === 'center' ? e.tw / 2 : al === 'right' || al === 'end' ? e.tw : 0;
  // W-201: растр подписи — на целые пиксели устройства (дробная позиция = пересэмплирование = мыло); размер — 1:1
  let x0 = x - ox - e.pad, y0 = y - e.h / 2;
  if (V !== '0' && T && !T.b && !T.c && T.a > 0 && T.d > 0) { x0 = (Math.round(T.a * x0 + T.e) - T.e) / T.a; y0 = (Math.round(T.d * y0 + T.f) - T.f) / T.d; }
  ctx.drawImage(e.cv, x0, y0, e.cv.width / dpr, e.cv.height / dpr);
  return true;
}
import { sunNow } from './earth.js';
import { ownSeam } from './pass.js';   // v286: «шов» своих стран
const D2R = Math.PI / 180;
const UIF = 'Manrope, -apple-system, system-ui, sans-serif';
export const DETAIL_K = 4;                // «с уровня страны»
// v289 (Роман 18.12: «название страны статично по середине, как города»): свои точки подписи там, где точка Natural Earth
// неудачна для неподвижной подписи: Россия — у Урала, на Западно-Сибирской равнине (точка NE — у Кирова, в европейской части);
// Индонезия — Калимантан (самый широкий остров; NE — Суматра); Египет — западнее Нила (полоса реки под подписью, бывш. pN);
// Канада — южнее Гудзонова залива (по параллели NE середина уезжала к Большому Невольничьему озеру); Норвегия — 60,7° с. ш.,
// самая широкая параллель юга (5,1–12,5° в. д.; у точки NE 61,4° отрезок обрезан фьордом). [lon, lat] — как есть;
// с третьим элементом 1 — ещё и по середине отрезка суши: точка NE в море (Новая Зеландия, Экв. Гвинея, Тринидад, Шпицберген)
const ANCHOR = { '643': [68, 61], '360': [113.6, -1], '818': [28.8, 26.6], '124': [-105, 57],
  '578': [8.75, 60.7, 1], '554': [171, -43.5, 1], '226': [10.4, 1.6, 1], '780': [-61.25, 10.45, 1], '744': [17, 79.2, 1] };
// pG (арт 2.2): гистерезис уровней — вверх на k 9 / 30, вниз на k < 8,2 / 27: на границе щипок не «мигает»
let _lodLast = 1;
const lodFor = (k) => { const L = _lodLast; const n = L >= 3 ? (k < 27 ? (k >= 9 ? 2 : 1) : 3) : L === 2 ? (k >= 30 ? 3 : k < 8.2 ? 1 : 2) : (k >= 30 ? 3 : k >= 9 ? 2 : 1); _lodLast = n; return n; };

export function dec(a, q) {   // целые дельты → [lon, lat, …]
  const out = new Float64Array(a.length); let x = 0, y = 0;
  for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; out[i] = x / q; out[i + 1] = y / q; }
  return out;
}
// линия или кольцо: xyz для проекции, центр и угловой радиус — для отсечения за горизонтом и за краем экрана
export function prep(flat) {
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
      // W-166: крупные реки (те же рёбра LOD1) приходят с лёгким индексом, а не ждут тяжёлых клеток.
      this.majorRivers = (j.majorRivers || []).map(([mz, a]) => { const r = prep(dec(a, j.lod[1].q)); r.mz = mz[0]; r.name = mz[1]; return r; });
      this.places = j.places.map(([lon, lat, name, mz, cap, pop]) => ({ lon, lat, name, mz, cap, pop, v: toVec(lon, lat) }));
      this.seas = j.seas.map(([lon, lat, name, mz, cl]) => ({ lon, lat, name, mz, cl, v: toVec(lon, lat) }));
      // 14 территорий без контура в прежних данных и материк Антарктиды — с общего вида
      this.extra = new Map(Object.entries(j.extra || {}).map(([id, rs]) => [id, rs.map(a => { const r = prep(dec(a, 500)); r.id = id; return r; })]));
      // pN (ревью pM: «Египет» на Ниле при k < 3 — сдвиг был в градусах): сдвига точки нет; место подписи не пересекает полосу Нила
      // в pt (fitCountry: полоса реки шириной долины + 3 pt с каждой стороны вычитается из мест подписи; v286 — точка ANCHOR западнее Нила)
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
      // v347 (было v330 в ветке; Роман 19.12: «Северный Кипр тоже не считать Кипр»): кольцо спорной земли под своим ключом (NCY) — к стране из DISPUTED_AS
      // (js/fields.js); null — суша без хозяина (как ледник Южное Патагонское поле): не своя ни у кого, тап — ничего
      for (const [c0, a] of j.c || []) work.push(() => { const r = prep(dec(a, q)), cid = c0 in DISPUTED_AS ? DISPUTED_AS[c0] : c0;
        if (!cid) { cell.land.push(r); return; } r.id = cid; if (!cell.c.has(cid)) cell.c.set(cid, []); cell.c.get(cid).push(r); });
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
    if (g.mapMode) {   // v28x: плоская карта — шов (скачок больше полкарты) рвёт линию, а не тянет её через весь мир
      g.frame();
      for (let i = 0; i < n; i++) {
        const q = g.mapXY(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]);
        if (pen && Math.abs(q[0] - lx) > Math.PI) pen = false;
        else if (pen && Math.abs(q[0] - lx) + Math.abs(q[1] - ly) < TOL && i < n - 1) continue;
        if (pen) path.lineTo(cx + R * q[0], cy - R * q[1]); else path.moveTo(cx + R * q[0], cy - R * q[1]);
        pen = true; lx = q[0]; ly = q[1];
      }
      return;
    }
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
  onScreen(g, r, R, cx, cy, minPx = 0.6) {
    if (g.mapMode) return g.mapOn(r) && R * r.sinRad >= minPx;   // v28x: на карте — по рамке bbox (на севере масштаб больше, чем у шара)
    const v = g.view(r.c[0], r.c[1], r.c[2]);
    if (v[2] < -r.sinRad) return false;
    if (r.rad < 1.4 && v[2] > 0) {
      const sx = cx + R * v[0], sy = cy - R * v[1], rr = R * r.sinRad + 4;
      if (sx + rr < 0 || sx - rr > g.w || sy + rr < 0 || sy - rr > g.h) return false;
    }
    return R * r.sinRad >= minPx;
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
    if (g.mapMode) {   // v28x: плоская карта — шов рвёт линию
      g.frame();
      for (let i = i0; i <= i1; i++) {
        const q = g.mapXY(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]);
        if (pts.length && Math.abs(q[0] - lx) > Math.PI) flush();
        else if (pts.length && Math.abs(q[0] - lx) + Math.abs(q[1] - ly) < TOL && i < i1) continue;
        pts.push(cx + R * q[0], cy - R * q[1]); lx = q[0]; ly = q[1];
      }
      flush(); return;
    }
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
  *borderLinesGen(cells, box, isOwn, tol = true, cls = (a, b) => isOwn && isOwn(a) && isOwn(b) ? 1 : 0, TD = 0.05) {   // v418: допуск 0,05° (было 0,02°) — без пропусков у Израиля и Египта, Германии и Польши   // v269: isOwn(id) — чтобы отделить рёбра между двумя своими странами (линия ярче); v306: tol — общие рёбра и по близости (см. ниже)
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
        if (o === undefined) E.set(k, cid); else if (o !== cid) { E.set(k, '#'); if (o !== '#') { const v = cls(o, cid); if (v) E2.set(k, v); } }
      }
      rings.push([r, ek, cid]); if ((++cnt & 31) === 0) yield;
    }
    // v306 (Роман 18.12: «смотри границы»): общие рёбра — и по близости, не только по точному совпадению вершин. В клетках 1:10m
    // контуры соседей упрощены порознь: у Казахстана угол на 56° в. д. — 44,996° с. ш., у Узбекистана — 44,994°, и ребро вдоль
    // 56° (≈ 400 км) не находилось — шов шёл кусками с пробелами (Кара-Богаз-Гол, Устюрт). Несовпавшее ребро страны A — общее
    // с B, если его концы и середина лежат не дальше TD (0,05° ≈ 5 км) от контура B; рисует его страна с меньшим id (одна линия).
    // Берег под условие не подходит: напротив него у соседа нет контура (залив Кара-Богаз-Гол — 0,2° воды между контурами)
    const GS = 0.1, TK = new Map();
    const gi = (x) => Math.floor((x + 400) / GS), gj = (y) => Math.floor((y + 100) / GS), HB = 262143;
    // сетка рёбер 0,1°: хеш-таблица со списками на типизированных массивах (без Map и массивов на ячейку — сборка в 3–4 раза
    // быстрее); коллизии хеша безвредны — расстояние считается честно. В сетке только рёбра в рамке (ek ≥ 0)
    // own[h] — номер единственной страны в ячейке хеша (−2 — несколько): берег вдали от соседей отсекается без перебора рёбер
    const head = new Int32Array(HB + 1).fill(-1), own = new Int32Array(HB + 1).fill(-1), CI = new Map(); let cap = 4096, ne = 0, nx = new Int32Array(cap), eq = new Int32Array(cap), es = new Int32Array(cap);
    const hsh = (a, b) => ((a * 73856093) ^ (b * 19349663)) & HB;
    const put = (h, q, i) => {
      if (ne === cap) { cap *= 2; const g1 = new Int32Array(cap), g2 = new Int32Array(cap), g3 = new Int32Array(cap); g1.set(nx); g2.set(eq); g3.set(es); nx = g1; eq = g2; es = g3; }
      nx[ne] = head[h]; eq[ne] = q; es[ne] = i; head[h] = ne++;
      const ci = rings[q][3]; if (own[h] === -1) own[h] = ci; else if (own[h] !== ci) own[h] = -2;
    };
    if (tol) for (const R2 of rings) { let v = CI.get(R2[2]); if (v === undefined) CI.set(R2[2], v = CI.size); R2[3] = v; }
    if (tol) for (let q = 0; q < rings.length; q++) {
      const f = rings[q][0].flat, n = f.length >> 1, ek = rings[q][1];
      for (let i = 0; i < n; i++) {
        if (ek[i] < 0) continue;
        const j = (i + 1) % n, x0 = gi(Math.min(f[2 * i], f[2 * j])), x1 = gi(Math.max(f[2 * i], f[2 * j])), y0 = gj(Math.min(f[2 * i + 1], f[2 * j + 1])), y1 = gj(Math.max(f[2 * i + 1], f[2 * j + 1]));
        if ((x1 - x0 + 1) * (y1 - y0 + 1) > 4000) continue;   // ребро через полмира (шов антимеридиана) — не граница
        for (let a = x0; a <= x1; a++) for (let b = y0; b <= y1; b++) put(hsh(a, b), q, i);
        if ((i & 1023) === 1023) yield;   // большое кольцо (Россия — тысячи рёбер) — тоже по шагам
      }
      if ((++cnt & 31) === 0) yield;
    }
    // near: страны (кроме self), чей контур ближе TD к точке (x, y): Map страна → [кольцо, ребро, …] близких рёбер
    const near = (x, y, self, segs) => {   // segs = false: только набор стран (Set), без списка рёбер
      const a0 = gi(x), b0 = gj(y), si = CI.get(self); let res = null, other = false;
      for (let a = a0 - 1; a <= a0 + 1 && !other; a++) for (let b = b0 - 1; b <= b0 + 1; b++) { const o = own[hsh(a, b)]; if (o !== -1 && o !== si) { other = true; break; } }
      if (!other) return null;
      const cs = Math.cos(y * D2R);
      for (let a = a0 - 1; a <= a0 + 1; a++) for (let b = b0 - 1; b <= b0 + 1; b++) {
        for (let e = head[hsh(a, b)]; e >= 0; e = nx[e]) {
          const R2 = rings[eq[e]], c = R2[2]; if (c === self) continue;
          const f = R2[0].flat, n = f.length >> 1, i = es[e], j = (i + 1) % n;
          const ax = (f[2 * i] - x) * cs, ay = f[2 * i + 1] - y, dx = (f[2 * j] - f[2 * i]) * cs, dy = f[2 * j + 1] - f[2 * i + 1], d2 = dx * dx + dy * dy;
          const s = d2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / d2)) : 0, ex = ax + s * dx, ey = ay + s * dy;
          if (ex * ex + ey * ey > TD * TD) continue;
          if (!segs) { (res || (res = new Set())).add(c); continue; }
          if (!res) res = new Map(); let l = res.get(c); if (!l) res.set(c, l = []); l.push(eq[e], i);
        }
      }
      return res;
    };
    const QK = new Map(), QM = [];   // ребро → страна-сосед; [кольцо, ребро, сосед, середина] — для выбора стороны
    if (tol) for (let q = 0; q < rings.length; q++) {
      if ((++cnt & 31) === 0) yield;
      const [r, ek, cid] = rings[q], f = r.flat, n = f.length >> 1;
      for (let i = 0; i < n; i++) {
        if ((i & 255) === 255) yield;   // v307 (роль 8: 1 перескок подписи при зуме k 8) — шаг 256 рёбер вместо 1024
        const k = ek[i]; if (k < 0 || E.get(k) === '#') continue;
        const j = (i + 1) % n, A = near(f[2 * i], f[2 * i + 1], cid, false); if (!A) continue;
        const B = near(f[2 * j], f[2 * j + 1], cid, false); if (!B) continue;
        let ok = false; for (const c of A) if (B.has(c)) { ok = true; break; } if (!ok) continue;
        const M = near((f[2 * i] + f[2 * j]) / 2, (f[2 * i + 1] + f[2 * j + 1]) / 2, cid, true); if (!M) continue;
        for (const c of A) if (B.has(c) && M.has(c)) { QK.set(k, c); QM.push(q, i, c, M.get(c)); break; }
      }
    }
    // сторона: ребро рисует страна с меньшим id; страна с большим — только там, где у соседа рядом нет ни общего, ни «близкого»
    // ребра (контуры упрощены по-разному: у Туркменистана одно ребро 56,79° → 55,91° уходит за стык трёх стран — оно не «близкое»,
    // а у Узбекистана — близкое; без этого правила участок не рисовал никто)
    for (let t = 0; t < QM.length; t += 4) {
      if ((t & 1023) === 1020) yield;   // v307: выбор стороны — тоже по шагам
      const q = QM[t], i = QM[t + 1], c = QM[t + 2], ms = QM[t + 3], cid = rings[q][2], k = rings[q][1][i];
      let draw = String(cid) < String(c);
      if (!draw) {
        draw = true;
        for (let u = 0; u < ms.length; u += 2) { const k2 = rings[ms[u]][1][ms[u + 1]]; if (k2 >= 0 && (E.get(k2) === '#' || QK.get(k2) === cid)) { draw = false; break; } }
      }
      if (draw) TK.set(k, cls(cid, c));
    }
    const out = [], done = new Set();
    for (const [r, ek] of rings) {
      if ((++cnt & 31) === 0) yield;
      const f = r.flat, n = f.length >> 1; let run = null, kind = 0;
      const flush = () => { if (run && run.length >= 4) { const l = prep(Float64Array.from(run)); l.own2 = kind === 1; l.kind = kind; out.push(l); } run = null; };
      for (let i = 0; i < n; i++) {
        const k = ek[i], j = (i + 1) % n, tk = k >= 0 ? TK.get(k) : undefined;
        if (k >= 0 && (E.get(k) === '#' || tk !== undefined) && !done.has(k)) {
          const c2 = tk !== undefined ? tk : E2.get(k) || 0; if (run && c2 !== kind) flush();   // v269: смена «обе свои» ↔ «нет» — новая линия
          done.add(k); kind = c2; if (!run) run = [f[2 * i], f[2 * i + 1]]; run.push(f[2 * j], f[2 * j + 1]);
        } else flush();
      }
      flush();
    }
    return out;
  }
  // v287 (Роман 18.12: «на своих странах её не видно»): «шов» между своими странами на k < 8 — по контурам borders-hi (g.hi):
  // общие рёбра двух своих стран (тот же borderLinesGen, только по своим странам; сборка по шагам ≤ 3 мс, кэш по набору своих)
  // v308 (Роман 18.12: «шов между не моими странами должен быть по такому же типу, как и между моими, только светлого цвета»):
  // все границы до перехода на 1:10m — вектором по borders-hi (раньше чужие на k < 8 рисовал растр полей): одна сборка на весь мир
  // по шагам ≤ 3 мс (кэш по набору своих), own2 — общие рёбра двух своих (тёмный шов), остальные — светлая линия той же толщины
  // v418 (Роман 29.12: «Заливка и границы у многих стран не совпадают»): линии — из data/geo/lines.json: те же рёбра 1:10m, что у заливки
  // (tests/border_lines_build.mjs). Контуры borders-hi упрощены иначе: у трети границ линия уходила от края заливки на 10 км и больше
  loadLines() {
    if (this._lnP) return; this._lnP = true;
    fetch(this.base + 'lines.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(j => {
      this.lines = j.l.map(([a, b, d]) => { const l = prep(dec(d, j.q)); l.a = a; l.b = b; return l; });
      this.cellsOf = j.c; this.ver++; if (this.onload) this.onload();
    }).catch(e => { this.lines = null; this._lnBad = true; if (this.onload) this.onload(); console.warn('geo10 lines', e); });   // нет файла — прежние borders-hi
  }
  // v418: контур страны целиком из клеток уровня 1 — для обводки открытой страны, пока кадр не взял подробные клетки (k < 3,5 или часть не загружена)
  focusRings(id) {
    const ks = this.idx && this.cellsOf && this.cellsOf[id]; if (!ks) return null;
    let F = this._foc; if (F && F.id === id) return F.rings;
    const ids = ks.map(k => '1:' + k); ids.forEach(i => this.load(i));
    if (!ids.every(i => this.cells.has(i))) return null;
    F = this._foc = { id, rings: ids.flatMap(i => this.cells.get(i).c.get(id) || []) }; return F.rings;
  }
  // v418: кольца 1:10m разрезаны по 180° (Чукотка, Врангель, Фиджи): рёбра разреза — не берег. Для обводки такое кольцо — открытые линии; null — резать нечего
  cutLines(r) {
    if (r.cut !== undefined) return r.cut;
    const f = r.flat, n = r.n, on = (i) => Math.abs(Math.abs(f[2 * i]) - 180) < 0.005, E = []; let any = false;
    for (let i = 0; i < n; i++) { const c = on(i) && on((i + 1) % n); E.push(c); any = any || c; }
    if (!any) return r.cut = null;
    const s0 = E.indexOf(true), out = []; let run = null;
    for (let t = 1; t <= n; t++) { const i = (s0 + t) % n, j = (i + 1) % n; if (E[i]) { if (run) out.push(prep(Float64Array.from(run))); run = null; continue; } if (!run) run = [f[2 * i], f[2 * i + 1]]; run.push(f[2 * j], f[2 * j + 1]); }
    return r.cut = out;
  }
  seamLinesAll(g) {
    const hi = g.hi; if (!hi) return null;
    this.loadLines();
    if (this.lines) {
      const key = this.ownKey(g), S = this._osc; if (S && S.key === key && S.hi === this.lines) return S;
      const own = new Set(key.split(',')), o = [], n = [];
      for (const l of this.lines) (own.has(l.a) && own.has(l.b) ? o : n).push(l);
      return this._osc = { key, hi: this.lines, own: o, other: n };
    }
    if (!this._lnBad) return null;   // ещё грузится — границы пока рисует растр полей
    const own = new Set(); for (const [id, st] of g.styles) if ((st === 'visited' || st === 'lived') && hi.has(id)) own.add(id);
    const key = [...own].sort().join(',');
    let S = this._osc;
    if (S && S.key === key && S.hi === hi) return S;
    let J = this._osJ;
    if (!J || J.key !== key || J.hi !== hi) J = this._osJ = { key, hi, it: this.borderLinesGen([{ c: [...hi.keys()].map(id => [id, hi.get(id)]) }], null, (id) => own.has(id), false) };   // borders-hi — одна топология, близость не нужна
    const t0 = performance.now(); let r;
    do r = J.it.next(); while (!r.done && performance.now() - t0 < 3);
    if (!r.done) { g._fAgain = true; return S && S.hi === hi ? S : null; }
    this._osJ = null; const L = r.value; S = this._osc = { key, hi, own: L.filter(l => l.own2), other: L.filter(l => !l.own2) };
    return S;
  }
  ownSeamLines(g) { const S = this.seamLinesAll(g); return S && S.own; }
  // v308: светлая граница чужих — та же толщина по k, что у шва своих (pass.js ownSeam), светлым тоном с тонкой тёмной подложкой
  lightStroke(ctx, g, p) {
    const sw = ownSeam(g.k, false), fade = Math.max(0, Math.min(1, (g.k - 1.35) / 1.25)), e = fade * fade * (3 - 2 * fade); if (e <= 0) return;
    const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * e;
    ctx.strokeStyle = 'rgba(8,12,31,0.3)'; ctx.lineWidth = sw.wd + 0.8; ctx.stroke(p);
    ctx.strokeStyle = g._frost ? 'rgba(61,77,115,0.55)' : 'rgba(236,238,250,0.62)'; ctx.lineWidth = sw.wd; ctx.stroke(p);
    ctx.globalAlpha = a0;
  }
  seamStroke(ctx, g, p, frost) {
    const sw = frost ? ownSeam(g.k, false) : ownSeam(g.k);
    if (sw.wd > 0) { ctx.strokeStyle = frost ? `rgba(61,77,115,${Math.min(1, sw.ad * 1.45)})` : `rgba(8,12,31,${sw.ad})`; ctx.lineWidth = frost ? sw.wd * 0.85 : sw.wd; ctx.stroke(p); }
    if (sw.wc > 0) { ctx.strokeStyle = frost ? `rgba(61,77,115,${Math.max(sw.ac, 0.9)})` : `rgba(250,247,255,${sw.ac})`; ctx.lineWidth = sw.wc; ctx.stroke(p); }
  }
  // v306 (Роман 18.12: «смотри границы»): шов своих не идёт по воде — граница через озеро (Арал, Сарыкамыш) на заливке видна
  // тёмной линией поверх тёмного озера. Озёра кадра (от ~4×4 pt — растр полей их показывает) вырезаются из области рисования шва
  // Только озёра, рамка которых задевает рамку линии шва (кэш по набору линий и клеток): иначе на k 4 в Европе путь и обрезка
  // по сотням озёр (Финляндия) каждый кадр утяжеляли кадр жеста
  lakeClip(ctx, g, L) {
    const fc = this.frameCells(g); if (!fc || !L || !L.length) return;
    let K = this._lkc;
    if (!K || K.L !== L || K.fc !== fc) {
      const out = [];
      for (const cell of fc.cells) for (const r of cell.lake) {
        const b = r.bbox;
        for (const l of L) { const c = l.bbox; if (!(c[2] < b[0] || c[0] > b[2] || c[3] < b[1] || c[1] > b[3])) { out.push(r); break; } }
      }
      K = this._lkc = { L, fc, lakes: out };
    }
    if (!K.lakes.length) return;
    const R = g.R, cx = g.cx, cy = g.cy, z = this.zoomZ(g), p = new Path2D(); let any = false;
    for (const r of K.lakes) if (r.mz <= z + 1.5 && r.area * (R * D2R) ** 2 >= 20 && this.onScreen(g, r, R, cx, cy)) { g.ringPath(p, r, R, cx, cy); any = true; }
    if (!any) return;
    p.rect(-10, -10, g.w + 20, g.h + 20); ctx.clip(p, 'evenodd');
  }
  drawOwnSeams(ctx, g, al) {
    const S = this.seamLinesAll(g); g._vbAll = !!S; if (!S || al <= 0) return;
    const R = g.R, cx = g.cx, cy = g.cy, p = new Path2D(), q = new Path2D();
    // W-166: короткое общее ребро всё равно имеет видимую толщину штриха. Не отсекать такие границы по радиусу.
    for (const r of S.other) if (this.onScreen(g, r, R, cx, cy, 0)) this.linePath(g, q, r, R, cx, cy);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = al; this.lightStroke(ctx, g, q); ctx.restore();   // v308: чужие — светлым
    const L = S.own; if (!L.length) return;
    for (const r of L) if (this.onScreen(g, r, R, cx, cy, 0)) this.linePath(g, p, r, R, cx, cy);
    // v309 (Роман 18.12 13:02: «границы своих при сильном удалении очень заметны… должны появляться только при зуме, как у чужих»): тот же вход k 1,35 → 2,6
    const f = Math.max(0, Math.min(1, (g.k - 1.35) / 1.25)), e = f * f * (3 - 2 * f); if (e <= 0) return;
    ctx.save(); this.lakeClip(ctx, g, L); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = al * e; this.seamStroke(ctx, g, p, !!g._frost); ctx.restore();
  }
  drawBorders(ctx, g) {
    const t = Math.max(0, Math.min(1, (g.k - 5.5) / 2.5)), a = t * t * (3 - 2 * t);
    // v286: шов своих до k 8 — по borders-hi; с k 5,5 → 8 его сменяет шов 1:10m ниже (до готовности клеток — остаётся borders-hi)
    // v306 (Роман 18.12: «смотри границы» — шов «ступенчатый»): смена borders-hi → 1:10m за k 5,5 → 6, а не 5,5 → 8: на k 6–8
    // две полупрозрачные линии из разных данных (расходятся до 1 pt на изгибах) давали двойной, рваный по тону шов. Шов 1:10m
    // берётся, только когда собран для этого кадра (ключ клеток совпал), иначе — borders-hi целиком
    const ts = Math.max(0, Math.min(1, (g.k - 5.5) / 0.5)), as = ts * ts * (3 - 2 * ts);
    let sA = 0; const hiSeam = () => this.drawOwnSeams(ctx, g, 1 - sA);
    if (a <= 0 || !this.idx) { this._bdOn = false; return hiSeam(); }
    // клетки: уровень 2 с k 9 (уровень 3 в публикацию не идёт), пока грузится — уровень 1; v418: уровень 1 — готовые линии lines.json (hiSeam)
    const at = (lod) => { if (!this.idx.lod[lod]) return null; const ids = this.visible(g, lod); ids.forEach(id => this.load(id)); return ids.length && ids.every(id => this.cells.has(id)) ? ids : null; };
    const ids = (g.k >= 9 && at(2)) || (!this.lines && at(1)); if (!ids) { this._bdOn = false; return hiSeam(); }   // v328: _bdOn — 1:10m был в прошлом кадре (для проявления)
    let x0 = 999, x1 = -999, y0 = 999, y1 = -999, any = false;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const ll = g.invert(g.w * i / 4, g.h * j / 4); if (!ll) continue; any = true; x0 = Math.min(x0, ll[0]); x1 = Math.max(x1, ll[0]); y0 = Math.min(y0, ll[1]); y1 = Math.max(y1, ll[1]); }
    // v269: свои страны — в ключе кэша (добавил страну — линии между своими пересобираются)
    const isOwn = (id) => { const st = g.styles.get(id); return st === 'visited' || st === 'lived'; };
    const view = any && x1 - x0 < 180 ? [x0, y0, x1, y1] : null, key = ids.join(',') + '|' + this.ownKey(g);   // v286: ключ — набор своих (было число)
    let C = this._bdc;
    const inBox = (b) => !b || !!(view && view[0] >= b[0] && view[2] <= b[2] && view[1] >= b[1] && view[3] <= b[3]);
    let fits = !!(C && C.key === key && inBox(C.box));
    if (!fits) {
      const m = view ? Math.max(0.5, (view[2] - view[0]) * 0.5, (view[3] - view[1]) * 0.5) : 0;
      const box = view ? [view[0] - m, view[1] - m, view[2] + m, view[3] + m] : null;
      // v238: новые линии собираются по шагам (≤ 3 мс за кадр; без старых линий — сразу целиком), старые рисуются до готовности
      let J = this._bdJ;
      // v328 (Роман: «Реки и границы в щипке — без отставания»): сборка продолжается с того места, где остановилась в прошлом кадре.
      // Было (с v306): условие «!C» (старых линий нет) начинало сборку заново в каждом кадре, а целиком она 20–45 мс при бюджете 3 мс —
      // подробные границы 1:10m не появлялись никогда, и на k ≥ 5,5 шар перерисовывался без остановки (g._fAgain каждый кадр).
      // То же «!J.box» на общем виде (рамки нет). Заново — только если сменились клетки/свои или кадр вышел из рамки сборки
      if (!J || J.key !== key || !inBox(J.box)) J = this._bdJ = { key, box, it: this.borderLinesGen(ids.map(id => this.cells.get(id)), box, isOwn), t0: performance.now() };
      const t0 = performance.now(); let r;
      // v306: и первая сборка — по шагам (с поиском близких рёбер она 20–40 мс: целиком за кадр давала рывок жеста на k 5,5);
      // пока линий нет, шов своих рисует borders-hi, светлые границы проявляются по k и так
      do r = J.it.next(); while (!r.done && performance.now() - t0 < 3);
      if (r.done) { C = this._bdc = { key, box: J.box, lines: r.value, ms: performance.now() - J.t0 }; this._bdJ = null; fits = true; }
      else g._fAgain = true;   // ещё кадр — досборка
      if (!C) { this._bdOn = false; return hiSeam(); }
    }
    // v328: 1:10m рисуется, только пока его линии покрывают весь кадр (те же клетки и кадр внутри рамки сборки). Было: щипок наружу
    // уводил кадр за рамку — старые линии оставались только в её пределах, а borders-hi уже погашен (1 − sA = 0): по краям кадра
    // границ не было, пока новая сборка не догонит. Теперь в такие кадры — borders-hi целиком (он у шара в пределах 1–2 px на любом k),
    // а готовый 1:10m сменяет его за 200 мс, а не скачком
    if (!fits) this._bdOn = false; else if (!this._bdOn) { this._bdOn = true; this._bdT = performance.now(); this._bdFade = 0; }
    // W-166: даже после долгого кадра не перескакиваем с 0 сразу на 1 (хотя бы один промежуточный кадр).
    const fa = fits ? (this._bdFade = Math.min(1, (performance.now() - this._bdT) / 200, (this._bdFade || 0) + 0.5)) : 0;
    if (fits && fa < 1) g._fAgain = true;   // кадр проявления
    sA = as * fa; hiSeam();
    if (g._vbAll && sA <= 0) return;   // v328: 1:10m не виден — его путь в этом кадре не строим
    const R = g.R, cx = g.cx, cy = g.cy, p = new Path2D(), p2 = new Path2D();
    for (const r of C.lines) if (this.onScreen(g, r, R, cx, cy, 0)) this.linePath(g, r.own2 ? p2 : p, r, R, cx, cy);
    const frost = !!(g._frost);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = g._vbAll ? sA : a * 0.94;   // v308: чужие 1:10m — тем же переходом, что шов своих
    this.lightStroke(ctx, g, p);   // v308 (Роман 18.12): та же толщина, что шов своих, светлым (было v307: 0,55–0,75 pt)   // v307: граница — главный штрих: ярче (.82 → .92) и на ступень толще (0,45–0,63 → 0,55–0,75 pt)
    // v269 (Роман, п. 10): граница двух своих стран — заметная: тёмная подложка 2 px и светлая линия 1 px (в «Инее» — тёмно-синяя линия)
    // v287 (Роман 18.12: «на своих странах её не видно»): шов своих — тем же штрихом, что borders-hi до k 8 (seamStroke): без скачка
    if (sA > 0) { ctx.globalAlpha = sA; this.lakeClip(ctx, g, C.own2 || (C.own2 = C.lines.filter(l => l.own2))); this.seamStroke(ctx, g, p2, frost); }   // v306: шов своих — без озёр (lakeClip)
    ctx.restore();
  }
  ownKey(g) { const o = []; for (const [id, st] of g.styles) if (st === 'visited' || st === 'lived') o.push(id); return o.sort().join(','); }
  drawRivers(ctx, g, G) {
    if (G && G.scheme && G.scheme.pass) this.drawBorders(ctx, g);   // v269: и в «Инее»
    const fc = this.frameCells(g) || this.bigCells(g) || (!g.flat && this.majorRivers && this.majorRivers.length ? { lod: 1, cells: [{ riv: this.majorRivers, dash: [] }] } : null); if (!fc) return;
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
    const FR = S.frost, cold = FR ? 'rgba(40,62,104,0.42)' : 'rgba(44,112,148,0.55)', ink = FR ? 'rgba(60,84,128,0.8)' : 'rgba(58,39,132,0.92)';   // #3A2784 — на своей заливке   // v28x (план глобуса п. 2): реки на чужой суше — цветом воды (озёра, шельф), было почти чёрное rgba(5,9,26,.46)
    const wz = Math.max(0, Math.min(1, (z - 6) / 3));
    const wb = 0.8 * Math.min(1.2 + 0.5 * wz, 0.8 + 0.4 * Math.max(0, Math.min(1, (g.k - 1.6) / 3)));   // v307 (разбор Команды дизайна п. 6, Роман: «смотри границы»): реки на 20 % тоньше и тише (.75 → .55) — главный штрих граница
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
    [[0, 1.2 + 0.5 * wz], [1, 0.9 + 0.3 * wz], [2, 0.7 + 0.2 * wz]].forEach(([i, w]) => { ctx.lineWidth = w * 0.8; ctx.stroke(riv[i]); });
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
  // v289 (Роман 18.12: «название страны статично по середине, как города»): подпись страны стоит в одной точке страны, как подпись
  // города у города, и не ищет места в кадре. Точка считается один раз на страну (кэш c._anc): точка подписи Natural Earth
  // (LABEL_X/Y — визуальный центр главной части; острова и заморские земли не в счёт) или своя точка ANCHOR, по долготе — середина
  // отрезка суши страны вдоль параллели этой точки. Там же — запас страны вокруг точки: до границы на запад/восток (по параллели)
  // и на юг/север (по меридиану). Подписи нет, если точка за горизонтом, рамка за краем экрана, текст шире страны на экране
  // (не помещается на этом k) или место занято более важной подписью — тогда она гаснет на месте за 200 мс; никогда не переезжает
  anchorOf(g, c) {
    const src = g.hi || g.lo;
    if (c._anc !== undefined && c._ancS === src) return c._anc;   // пересчёт один раз, когда придут подробные контуры (hi после lo)
    c._ancS = src; const rings = (src && src.get(c.id)) || (this.extra && this.extra.get(c.id));
    if (!rings || !rings.length) return null;   // контуры ещё не пришли — в следующем кадре
    const ov = ANCHOR[c.id]; let lon = ov ? ov[0] : c.lon, lat = ov ? ov[1] : c.lat;
    if (c.id === '010') return (c._anc = { lon, lat, v: c.v, e: null });   // Антарктида: кольцо вокруг полюса — без запаса (подпись всегда помещается)
    // ближайшие границы страны от точки (lon, lat) вдоль параллели (vert = false) или меридиана (vert = true): {lo, hi} в градусах
    // (lo < 0 < hi); inside — точка внутри контура (чётность пересечений по лучу на запад/юг)
    const cut = (vert) => {
      let lo = -Infinity, hi = Infinity, inside = false;
      for (const r of rings) {
        const f = r.flat, n = f.length >> 1, LN = r.wrap && lon < 0 ? lon + 360 : lon;
        const P = vert ? LN : lat, L = vert ? lat : LN, a0 = vert ? 0 : 1, u0 = vert ? 1 : 0; let par = 0;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const a = f[2 * i + a0], b = f[2 * j + a0]; if ((a > P) === (b > P)) continue;
          const ua = f[2 * i + u0], ub = f[2 * j + u0], d = ua + (P - a) * (ub - ua) / (b - a) - L;
          if (d < 0) { par++; if (d > lo) lo = d; } else if (d < hi) hi = d;
        }
        if (par & 1) inside = true;
      }
      return { lo, hi, inside };
    };
    let h = cut(false), mid = !ov || ov[2];
    if (!h.inside || !isFinite(h.lo) || !isFinite(h.hi)) {   // точка NE в море (мелкие острова) — середина самого широкого отрезка
      let r0 = null; for (const r of rings) if (!r0 || r.area > r0.area) r0 = r;   // главного кольца по средней широте его рамки
      const f = r0.flat, n = f.length >> 1, la = (r0.bbox[1] + r0.bbox[3]) / 2, xs = [];
      for (let i = 0, j = n - 1; i < n; j = i++) { const a = f[2 * i + 1], b = f[2 * j + 1]; if ((a > la) !== (b > la)) xs.push(f[2 * i] + (la - a) * (f[2 * j] - f[2 * i]) / (b - a)); }
      xs.sort((a, b) => a - b); let bw = 0;
      for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > bw) { bw = xs[i + 1] - xs[i]; lon = (xs[i] + xs[i + 1]) / 2; lat = la; }
      if (lon > 180) lon -= 360;
      h = bw > 0 ? cut(false) : h; mid = true;
      if (!h.inside || !isFinite(h.lo) || !isFinite(h.hi)) return (c._anc = { bad: true });   // точка не на суше страны — без подписи
    }
    if (mid) { lon += (h.lo + h.hi) / 2; if (lon > 180) lon -= 360; h = { lo: (h.lo - h.hi) / 2, hi: (h.hi - h.lo) / 2 }; }
    const v = cut(true);
    if (!isFinite(v.lo) || !isFinite(v.hi)) return (c._anc = { bad: true });
    return (c._anc = { lon, lat, v: toVec(lon, lat), e: [toVec(lon + h.lo, lat), toVec(lon + h.hi, lat), toVec(lon, lat + v.lo), toVec(lon, lat + v.hi)] });
  }
  drawCountries(ctx, g, G, boxes, avoid, taken) {
    const now = performance.now(), dt = Math.min(100, Math.max(0, now - (this._cT || now))); this._cT = now;
    const busy = g.interacting || g.moving, live = new Map(), A = this._cA || (this._cA = new Map());
    const done = () => { this._lastC = live; if (!busy) g._labRest = live; };
    const R = g.R, cx = g.cx, cy = g.cy, z = this.zoomZ(g), S = G.scheme;
    if (!this.countries || g.k < 1.4 || z > 9.5) { A.clear(); return done(); }
    const a0 = Math.max(0, Math.min(1, (g.k - 1.4) / 0.6)) * (z > 8.6 ? Math.max(0, (9.5 - z) / 0.9) : 1);
    // v255: рамки с меткой own — места, зарезервированные за подписями стран (см. drawLabels); своя рамка стране не мешает
    const hit = (b, own) => boxes.some(o => o.own !== own && !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3])) || avoid.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    // pH (ревьюер п.6): подпись своей страны может лечь поверх мелкой точки города (рамка < 150 px²), но не флага и не подписи
    // pI: рамка флага (≈26×26) для подписи своей страны ужата на 7 px с каждой стороны — имя может подойти к флагу вплотную
    const shr = (o) => { const ar = (o[2] - o[0]) * (o[3] - o[1]); return ar < 1100 && o[2] - o[0] < 40 ? [o[0] + 7, o[1] + 7, o[2] - 7, o[3] - 7] : o; };
    // pL/pN (ревью pM: «Прага» вплотную над «Чехия»): от подписей (рамки шире флага) — поле 4 pt, над/под — 6 pt
    const padT = (o) => { const ar = (o[2] - o[0]) * (o[3] - o[1]); const w = o[2] - o[0], h = o[3] - o[1]; if (ar < 1100 && w < 40 && w < h * 1.4) return shr(o); const py = h <= 22 ? 6 : 4; return [o[0] - 4, o[1] - py, o[2] + 4, o[3] + py]; };
    const hitM = (b, own) => boxes.some(o0 => { if (o0.own === own) return false; if ((o0[2] - o0[0]) * (o0[3] - o0[1]) < 150) return false; const o = padT(o0); return !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]); }) || avoid.some(o => !(b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]));
    const skip = new Set((this._tinyLab || []).map(t => t.id));
    ctx.save(); ctx.lineJoin = 'round'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    const MAXC = z < 4 ? 16 : z < 6 ? 22 : 26;
    // важность: свои страны, затем крупные (запас страны вокруг точки), затем по min_zoom Natural Earth; порядок — пока не сменились стили
    if (this._cOrdS !== g.styles || !this._cOrd || this._cOrdN !== this.countries.length) {
      const big = (c) => { const a = c._anc; return a && a.e ? Math.abs(a.e[0][0] - a.e[1][0]) + Math.abs(a.e[0][1] - a.e[1][1]) + Math.abs(a.e[2][2] - a.e[3][2]) : 0; };
      const mineOf = (c) => { const s = g.styles.get(c.id); return s === 'visited' || s === 'lived'; };
      this._cOrd = this.countries.slice().sort((a, b) => (mineOf(b) - mineOf(a)) || (a.mz - b.mz) || (big(b) - big(a)));
      this._cOrdS = g.styles; this._cOrdN = this.countries.length;
    }
    const prevLive = this._lastC || new Map(), dA = g.focus ? 1 - (g.dim || 0) : 1;   // Б3-3: при открытой стране подписи стран гаснут
    let n = 0;
    for (const c of this._cOrd) {
      const a1 = A.get(c.id) || 0, prev = prevLive.get(c.id);
      if (!a1 && !prev && (c.mz > z + 0.6 || n >= MAXC || (busy && g._labRest))) continue;   // v255: в жесте новые подписи не появляются
      const an = this.anchorOf(g, c); if (!an || an.bad) continue;
      const v = g.view(an.v[0], an.v[1], an.v[2]);
      if (v[2] < 0.15) { A.delete(c.id); continue; }   // за горизонтом — без затухания (там её и так не видно)
      const x = cx + R * v[0], y = cy - R * v[1];
      const st = g.styles.get(c.id), mine = st === 'visited' || st === 'lived';
      let want = null;
      if (n < MAXC && c.mz <= z + 0.6 && !taken.has(c.name) && !skip.has(c.id) && !(this._placed && this._placed.has(c.name)) && !(busy && g._labRest && !prev)) {
        const P = (e) => { const q = g.view(e[0], e[1], e[2]); return Math.hypot(cx + R * q[0] - x, cy - R * q[1] - y); };
        const hw = an.e ? Math.min(P(an.e[0]), P(an.e[1])) : 1e9, hh = an.e ? Math.min(P(an.e[2]), P(an.e[3])) : 1e9;
        // r4/type: своя страна 15/700 белым (ореол в тон заливки), чужая 11,5/500 #8A93A8; не помещается — кегль на ступень меньше.
        // Кегль липнет к прежнему, пока тот помещается; в жесте — только прежний (меньше не становится, не помещается — гаснет)
        const ant = c.id === '010', bigC = c.mz <= 3 && z >= 4.2;
        const steps = ant ? [[17, 3.4]] : mine ? [[15, 0.6], [13.5, 0.5], [12, 0.4], [11, 0.3], [10.5, 0.2]] : bigC ? [[12, 1.4], [11, 1]] : [[11, 1], [10.5, 0.6]];
        const tryS = prev ? (busy ? [prev.st] : [prev.st, ...steps.filter(s => s[0] < prev.st[0])]) : steps;
        for (const s of tryS) {
          ff(ctx, `${mine ? 700 : 500} ${s[0]}px ${UIF}`, s[1] + 'px'); const tw = textW(ctx, c.name);
          if (tw / 2 + 2 > hw * 1.08 || s[0] * 0.42 > hh) continue;   // шире или выше страны на экране — ступень меньше
          const q = [x - tw / 2 - 3, y - s[0] * 0.62, x + tw / 2 + 3, y + s[0] * 0.62];
          if (q[0] < 4 || q[2] > g.w - 4 || q[1] < 0 || q[3] > g.h - 96) break;   // за краем экрана (и под таб-баром) — гаснет на месте
          // v306 (Роман 18.12: «смотри границы» — «Туркменистан» серый полупрозрачный под «Туркменбаши»): своя страна при занятом
          // месте пробует кегль меньше на том же месте (не переезжает), чужая — гаснет
          if (!(busy && prev) && (mine ? hitM(q, c.id) : hit(q, c.id))) { if (mine) continue; break; }   // занято более важным — гаснет, не перекладывается
          want = { st: s, q, font: ctx.font }; break;
        }
      }
      // v306 (Роман 18.12): своя подпись, которой больше нет места, гаснет за 80 мс — не висит серой полупрозрачной поверх
      // подписи своего города (была 200 мс: в кадре видна «серая» подпись — белая на 40 % на Фиолете)
      let a = this._first ? (want ? 1 : 0) : want ? Math.min(1, a1 + dt / 200) : Math.max(0, a1 - dt / (mine ? 80 : 200));   // проявление 200 мс, затухание 200 / 80 мс
      if (a <= 0) { A.delete(c.id); continue; } A.set(c.id, a); if (a < 1) this._fading = true;
      const FRc = S.frost && mine;
      const lw = FRc ? 3 : mine ? 3 : 2.2, sk = FRc ? '#EAF1FA' : mine ? 'rgba(52,22,128,0.55)' : 'rgba(4,5,8,0.62)', fl = FRc ? '#2A2F3D' : mine ? '#FFFFFF' : '#8A93A8';
      let font = want ? want.font : c._lfont, ls = want ? want.st[1] : c._lls;
      if (!font) { A.delete(c.id); continue; }
      if (want) {
        const q = want.q; boxes.push(q); n++; c._lfont = font; c._lls = ls;
        live.set(c.id, { name: c.name, dx: 0, dy: 0, c, st: want.st, font, ls, b: [q[0] - x, q[1] - y, q[2] - x, q[3] - y], gv: an.v, sx: x, sy: y, k0: g.k, src: 'static' });
      }
      ff(ctx, font, ls + 'px'); ctx.globalAlpha = a0 * a * a * (3 - 2 * a) * dA;
      if (ctx.globalAlpha > 0.004) haloText(ctx, c.name, x, y, lw, sk, fl);   // v244: из кэша картинок
    }
    ff(ctx, null, '0px');
    ctx.restore();
    done();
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
      // v289 (Роман 18.12: «название страны статично по середине, как города»): одно место — над кольцом, по его середине
      // (было пять мест и середина видимой части — подпись перескакивала); занято или за краем — подписи нет
      for (const [x, y] of [[(t.x0 + t.x1) / 2, t.top - 10]]) {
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
    if (g.k < DETAIL_K - 0.5) { this._cityPrev = null; this._onPrev = null; this._onSet = null; if (pc) this.drawTinyLabels(ctx, g, boxes, avoid); if (pc) this.drawCountries(ctx, g, G, boxes, avoid, taken); if (pc) this.fadeEnd(g); else if (LSB.more) this._again = true; return; }
    const R = g.R, cx = g.cx, cy = g.cy, z = this.zoomZ(g);
    const a0 = Math.max(0, Math.min(1, (g.k - (DETAIL_K - 0.5)) / 1.5));
    const sun = mode === 'night' ? sunNow() : null;
    const dayOk = (v) => !sun || v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2] > -0.03;   // «День и ночь»: только дневная сторона (и сумерки)
    const P = pc ? 4 : 0;   // поля вокруг подписи «Паспорта» — воздух между словами
    // W-197: pad −2 — только настоящее перекрытие (для подписи, что уже стоит): касание рамок и заход в 2 pt ореола не в счёт,
    // иначе соседние подписи, поставленные с полями P, при повороте шара сходились на 1–2 px и одна из них гасла
    const hit = (b, own, pad = P) => { const q = pad ? [b[0] - pad, b[1] - pad / 2, b[2] + pad, b[3] + pad / 2] : b; return boxes.some(o => (own == null || o.own !== own) && !(q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3])) || avoid.some(o => !(q[2] < o[0] || q[0] > o[2] || q[3] < o[1] || q[1] > o[3])); };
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
    // v289 (Роман 18.12: «название страны статично»; «Прага» / «Стокгольм» меняли сторону после зума): места подписей городов
    // прошлого кадра (точка и подпись, смещения от города) бронируются раньше стран и морей. Кто уже стоит — стоит: неподвижная
    // подпись страны, попавшая на подпись города, гаснет (drawCountries), а не сгоняет город на другую сторону
    const cityRes = [];
    if (pc && this._cityPrev) for (const p of this._cityPrev) {
      const v = g.view(p.v[0], p.v[1], p.v[2]); if (v[2] < 0.2) continue;
      const x = cx + R * v[0], y = cy - R * v[1];
      for (const rb of p._rb) { const r = [x + rb[0], y + rb[1], x + rb[2], y + rb[3]]; r.own = 'city:' + p.name; boxes.push(r); cityRes.push(r); }
    }
    const cityNow = [];
    if (pc && g._labRest) for (const [id, L] of g._labRest) {
      if (!L.gv) continue; const q = g.view(L.gv[0], L.gv[1], L.gv[2]); if (q[2] < 0.05) continue;
      const px = g.cx + q[0] * g.R, py = g.cy - q[1] * g.R, r = [px + L.b[0] - L.dx, py + L.b[1] - L.dy, px + L.b[2] - L.dx, py + L.b[3] - L.dy];
      if (r[2] < 0 || r[0] > g.w || r[3] < 0 || r[1] > g.h) continue;
      if (cityRes.some(o => !(r[2] < o[0] || r[0] > o[2] || r[3] < o[1] || r[1] > o[3]))) continue;   // v286: на брони города — страна уступает
      r.own = id; boxes.push(r);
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
    const order0 = pc ? (this._pOrd || (this._pOrd = this.places.slice().sort((a, b) => (b.cap - a.cap) || ((a.pop < 2e4) - (b.pop < 2e4))))) : this.places;
    // W-197 (Роман 20.12: «чтобы названия городов не прыгали и всегда были статичны и на своём месте»): кто стоял в прошлом кадре —
    // ставится первым (в прежнем порядке), раньше новых: новая подпись не вытесняет стоящую ни при вращении, ни при смене k.
    // Стоящая подпись держит сторону и отступ от точки (p._under) и гаснет только при настоящем перекрытии (без полей P);
    // в жесте (busyP) она не уступает места и не переезжает, а погасшая в жесте не появляется до покоя — без мигания
    const busyP = g.interacting || g.moving, onPrev = this._onPrev || [], onSet = this._onSet || new Set(), onNow = [];
    const order = onPrev.length ? onPrev.concat(order0) : order0, done = new Set();
    // v281 (Роман: «города, в которых не был, смешиваются с Лионом»): на k ≥ 7 свои города — главные. Атлас (и столицы) в 40 px
    // от своего города — точки или флага-столицы (globe._drawnPins этого кадра) — не ставится (гаснет 6,5 → 7, место не бронируется);
    // атласные города на своей заливке — тише на 30 % (столицы — как были). Свои подписи ставятся раньше (drawPins) — приоритет у них
    // v289 (Роман 18.12): порог k 7 с проявлением по времени (globe.lk7) — общий со своими подписями; было по k 6,5 → 7 и 7 → 8
    const own7 = pc ? (g.lk7 ? g.lk7() : Math.max(0, Math.min(1, (g.k - 6.5) / 0.5))) : 0;
    const ownPts = own7 > 0 ? (g._drawnPins || []).filter(d => d.pin && !d.pin.fan && !d.pin.edge && (d.pin.kind === 'drop' ? !!d.pin.label : !!d.pin.city)).map(d => [d.pin.sx ?? d.x, d.pin.sy ?? d.y]) : [];
    for (const p of order) {
      if (done.has(p)) continue; done.add(p);
      const was = onSet.has(p) && p._offR !== g._restId;   // W-197: стояла в прошлом кадре
      if (n >= MAX && !(busyP && was)) { if (was) continue; break; }   // W-197: в жесте стоящие не гаснут из-за предела числа подписей
      if (!was && p._offR === g._restId) continue;   // W-197: погасшая в этом жесте или покое — до следующего покоя не появляется (без мигания)
      const show = p.cap ? z >= (was ? 3.75 : 4) : p.mz <= z - (was ? 0.35 : 0.6);   // W-197: порог по k с гистерезисом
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
      // W-197: у стоящей подписи «под пином» не пересчитывается — иначе подпись отскакивала на 13 px от точки, когда рамка точки
      // задевала соседнюю подпись или пин
      const ctag = 'city:' + p.name, under = was && p._under != null ? p._under : hit(dot, ctag); if (under && !big) continue;   // v286: своя бронь (ctag) не мешает
      const gx = under ? 15 + P : dr + 3;   // pD: поля P — иначе подпись у своей капли всегда «задевала» её
      const opts = [[x + gx, y - hgt, x + gx + 2 + tw, y + hgt, x + gx + 1, 'left'], [x - gx - 2 - tw, y - hgt, x - gx, y + hgt, x - gx - 1, 'right'], [x - tw / 2 - 1, y + dr + 1, x + tw / 2 + 1, y + dr + 2 * hgt + 1, x, 'center', y + dr + hgt + 1]];
      // v250: сторона подписи липнет к прежней (p._side), меняется только если прежнее место занято или вышло за край
      const inB = (o) => o[0] >= 4 && o[2] <= g.w - 4 && o[1] >= 0 && o[3] <= (pc ? g.h - 96 : g.h);
      const okO = (o) => inB(o) && !hit(o, ctag);
      // W-197: стоящая подпись — на своей стороне, пока нет настоящего перекрытия (pad −2); в жесте — и у края экрана (точка на экране)
      const okW = (o) => (busyP || inB(o)) && !hit(o, ctag, -2);
      // v251/v255: в жесте и после одной смены за период покоя сторона не меняется — подпись лучше погаснет, чем перескочит.
      // W-197: сторона запоминается на город (p._side) и не меняется, пока подпись видна или погасла недавно: новое место ищется
      // только для подписи, которой не было весь прошлый покой и жест (p._lastR < покой − 1), и только в покое — это новое
      // появление с проявлением, а не перескок
      const hold = busyP || p._mvRest === g._restId || (p._lastR ?? -9) >= g._restId - 1;
      const ps = p._side != null && opts[p._side] ? opts[p._side] : null;
      let o = ps && (was ? okW(ps) : okO(ps)) ? ps : (hold && p._side != null ? null : opts.find(okO)), gA = 1;
      // W-197 (приёмка): стоящая, что в жесте уехала за край экрана или в нижние 96 pt (okW в жесте край не проверяет), после
      // остановки гаснет за 200 мс на своём месте (p._outT), а не исчезает сразу; новый жест до конца гашения — снова стоит
      if (o) p._outT = null;
      else if (was && ps && !busyP && !hit(ps, ctag, -2)) {
        const now = performance.now(), t = (now - (p._outT ?? (p._outT = now))) / 200;
        if (t < 1) { o = ps; gA = (1 - t) * (1 - t); this._fading = true; }
      }
      if (!o) { if (was) { p._offR = g._restId; p._outT = null; } continue; }   // W-197: погасла — в этом жесте / покое не возвращается
      const side = opts.indexOf(o);
      onNow.push(p); o.tag = 'city:' + p.name; if (g._labLog) g._labLog.push([p.name, (o[0] + o[2]) / 2, (o[1] + o[3]) / 2, x, y, side, 'a']);   // v255: журнал для автотеста; W-197: и точка города, сторона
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
      // v289 (Роман 18.12: серые атласные «Тобольск», «Челябинск» на заливке): до k 7 — нет, с k 7 — проявление 200 мс (own7), не по k 7 → 8
      const oF = pc && underOwn && !S.frost ? own7 : 1;
      if (oF <= 0) { boxes.length -= 2; n--; this._placed.delete(p.name); onNow.pop(); if (g._labLog) g._labLog.pop(); continue; }   // W-197: невидимая — и не в журнале
      const dP = pc ? dimOf(g, p.cid) : 1;   // Б3-3: города соседей гаснут, города открытой страны остаются
      if (dP <= 0.004) { if (g._labLog) g._labLog.pop(); onNow.pop(); continue; }   // погашенная подпись места не занимает в журнале автотеста
      // W-197 (приёмка): сторона, отступ и номер покоя запоминаются только у видимой подписи (после проверок oF и dP) — иначе
      // у снятой в этом кадре сторона менялась незаметно и при появлении подпись вставала на другую сторону
      if (p._side != null && side !== p._side) { p._mvRest = g._restId; p._flipT = performance.now(); p._old = opts[p._side]; if (this._seen) this._seen.set('p' + p.name + ':' + side, p._flipT + 220); }   // v255: смена стороны — старая гаснет 200 мс, новая проявляется после
      p._side = side; p._under = under; p._lastR = g._restId;
      const quiet = (pc && underOwn && !p.cap ? (1 - 0.3 * own7) * (1 - nearOwn) : 1 - nearOwn) * gA;   // v281: атлас на своей заливке тише на 30 % с k 7; у своего города гаснет   // W-197: gA — гашение у края
      const aP = Math.max(0, FA('p' + p.name + ':' + p._side)); ctx.globalAlpha = a0 * aP * oF * dP * quiet;   // v251/v255: смена стороны — с проявлением после затухания старой
      const skipTxt = aP <= 0; if (aP <= 0) this._fading = true;
      if (pc) { p._rb = [[dot[0] - x, dot[1] - y, dot[2] - x, dot[3] - y], [o[0] - x, o[1] - y, o[2] - x, o[3] - y]]; cityNow.push(p); }   // v286: бронь на следующий кадр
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
    this._cityPrev = pc ? cityNow : null;
    this._onPrev = onNow; this._onSet = new Set(onNow);   // W-197: кто стоит — на следующий кадр
    if (pc) this.fadeEnd(g); else if (LSB.more) this._again = true;
  }
}
