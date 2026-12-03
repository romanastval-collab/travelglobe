// Ночной глобус: ортографическая проекция на canvas с отсечением по горизонту.
const D2R = Math.PI / 180;
// синий пин чуть спокойнее (OKLCH 0.60 / 0.155 / 259): белые цифры кластера 4.0:1
export const PIN = '#427EDB';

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
    this.markers = [];                // места выбранной страны {lon,lat,icon,color}
    this.home = null;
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
    const [lon, lat] = ll;
    const src = this.hi || this.lo;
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
    const out = [];   // [x,y,isCut]
    let px, py, pz, qx, qy, qz;
    let v = this.view(xyz[3 * (n - 1)], xyz[3 * (n - 1) + 1], xyz[3 * (n - 1) + 2]);
    px = v[0]; py = v[1]; pz = v[2];
    for (let i = 0; i < n; i++) {
      v = this.view(xyz[3 * i], xyz[3 * i + 1], xyz[3 * i + 2]);
      qx = v[0]; qy = v[1]; qz = v[2];
      const pin = pz >= 0, qin = qz >= 0;
      if (pin !== qin) {
        const t = pz / (pz - qz);
        let ix = px + t * (qx - px), iy = py + t * (qy - py);
        const L = Math.hypot(ix, iy) || 1;
        out.push(ix / L, iy / L, 1);
      }
      if (qin) out.push(qx, qy, 0);
      px = qx; py = qy; pz = qz;
    }
    const m = out.length / 3;
    if (m < 3) return;
    path.moveTo(cx + R * out[0], cy - R * out[1]);
    for (let i = 1; i <= m; i++) {
      const a = (i - 1) % m, b = i % m;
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
      } else if (i < m) {
        path.lineTo(cx + R * out[3 * b], cy - R * out[3 * b + 1]);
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
      path.moveTo(ox + f[0] * k, this.cy - (f[1] - this.lat0) * k);
      for (let i = 1; i < n; i++) path.lineTo(ox + f[2 * i] * k, this.cy - (f[2 * i + 1] - this.lat0) * k);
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
    // «Даты»: страна загорается ~0,7 с — обводка песком → заливка янтарём со вспышкой → обычный вид
    const ig = this.ignite, igP = ig ? Math.min(1, (performance.now() - ig.t0) / ig.dur) : 1;
    if (ig && igP >= 1) this.ignite = null;
    if (src) {
      const paths = { base: new Path2D(), visited: new Path2D(), lived: new Path2D(), wish: new Path2D(), sel: new Path2D(), ign: new Path2D() };
      const margin = Math.hypot(this.w, this.h);
      for (const [id, rings] of src) {
        let st = this.styles.get(id);
        const igHere = ig && igP < 1 && id === ig.id;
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
      if (T) {
        // фото-режим: свои страны светятся поверх снимка, чужие — только тонкая граница
        // «свет там, где вы были»: свечение своих стран делает шейдер (маска), здесь — только тонкие границы
        const night = this.textured === 'night';
        // обводки ~2 px и заметная заливка — карта читается и на солнце
        const lw = Math.min(2, 1.3 + R / 1200);
        ctx.strokeStyle = night ? 'rgba(170, 215, 232,0.13)' : 'rgba(255,255,255,0.2)'; ctx.lineWidth = 0.6; ctx.stroke(paths.base);
        ctx.fillStyle = night ? 'rgba(242, 165, 65,0.14)' : 'rgba(242, 165, 65,0.18)'; ctx.fill(paths.visited);
        ctx.strokeStyle = 'rgba(242, 165, 65,0.9)'; ctx.lineWidth = lw; ctx.stroke(paths.visited);
        // «Жили» — песок: своя заливка, а не янтарная, как у «Были»
        ctx.fillStyle = 'rgba(244, 214, 176,0.22)'; ctx.fill(paths.lived);
        ctx.strokeStyle = '#F4D6B0'; ctx.lineWidth = lw; ctx.stroke(paths.lived);
        // «Хочу»: голубая заливка и пунктир на тёмной подложке — виден и на океане
        ctx.fillStyle = 'rgba(91, 192, 222,0.20)'; ctx.fill(paths.wish);
        ctx.strokeStyle = 'rgba(11, 19, 43,0.55)'; ctx.lineWidth = lw + 2; ctx.stroke(paths.wish);
        ctx.setLineDash([5, 4]); ctx.strokeStyle = '#5BC0DE'; ctx.lineWidth = 2; ctx.stroke(paths.wish); ctx.setLineDash([]);
        // выбранная: заливка цветом статуса, белая обводка 3 px без свечения
        const selSt = this.styles.get(this.selected);
        ctx.fillStyle = selSt === 'wish' ? 'rgba(91, 192, 222,0.22)' : selSt === 'lived' ? 'rgba(244, 214, 176,0.22)' : selSt ? 'rgba(242, 165, 65,0.18)' : 'rgba(243, 240, 234,0.08)'; ctx.fill(paths.sel);
        ctx.strokeStyle = '#F3F0EA'; ctx.lineWidth = 3; ctx.stroke(paths.sel);
      } else {
      ctx.fillStyle = '#2E3D5E'; ctx.fill(paths.base);
      ctx.fillStyle = '#F2A541'; ctx.fill(paths.visited);
      ctx.fillStyle = '#F4D6B0'; ctx.fill(paths.lived);
      ctx.fillStyle = 'rgba(91, 192, 222,0.38)'; ctx.fill(paths.wish);
      const selSt = this.styles.get(this.selected);
      ctx.fillStyle = selSt === 'wish' ? 'rgba(91, 192, 222,0.45)' : selSt === 'lived' ? '#F4D6B0' : selSt ? '#F2A541' : '#3A506B';
      ctx.fill(paths.sel);
      const bw = Math.min(1.2, 0.5 + R / 2000);
      ctx.strokeStyle = 'rgba(11, 19, 43,0.85)'; ctx.lineWidth = bw;
      ctx.stroke(paths.base); ctx.stroke(paths.visited); ctx.stroke(paths.lived);
      ctx.strokeStyle = 'rgba(91, 192, 222,0.9)'; ctx.lineWidth = 1.5; ctx.stroke(paths.wish);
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

    this.drawPins(ctx);
    this.dirty = !!this.ignite;      // пока страна загорается — рисуем каждый кадр
  }

  drawPins(ctx) {
    if (this.noPins) { this._drawnPins = []; return; }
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

    // 1) проекция городов
    const pts = [];
    const hp = this.home ? this.project(this.home.lon, this.home.lat) : null;
    // города загорающейся страны появляются со вспышкой, а не рывком
    const ig = this.ignite, igP = ig ? Math.min(1, (performance.now() - ig.t0) / ig.dur) : 1;
    const pinFade = (pin) => ig && pin.country === ig.id ? Math.max(0, Math.min(1, (igP - 0.45) / 0.4)) : 1;
    for (const pin of this.pins) {
      if (pinFade(pin) <= 0) continue;
      const p = this.project(pin.lon, pin.lat);
      if (!p.visible || p.z < 0.02) continue;
      if (p.x < -20 || p.y < -20 || p.x > this.w + 20 || p.y > this.h + 20) continue;
      // город, совпадающий с домом, не рисуем отдельно: дом и так виден и не прячется в кластер
      if (R < 900 && hp && hp.visible && (p.x - hp.x) ** 2 + (p.y - hp.y) ** 2 < 36 && !pin.photo) continue;
      pts.push({ x: p.x, y: p.y, z: p.z, pin });
    }
    pts.sort((a, b) => a.y - b.y);
    const size = Math.max(3, Math.min(5.5, 2 + R / 300));

    // 2) кластеры на общем виде: сетка 28 px
    let items = pts.map(p => ({ ...p, n: 1, members: [p.pin] }));
    if (R < 900) {
      const cell = 34, grid = new Map();
      for (const p of pts) {
        const k = Math.floor(p.x / cell) + ':' + Math.floor(p.y / cell);
        const g = grid.get(k);
        if (g) { g.members.push(p.pin); g.sx += p.x; g.sy += p.y; g.n++; g.photo = g.photo || p.pin.photo; g.z = Math.max(g.z, p.z); }
        else grid.set(k, { sx: p.x, sy: p.y, n: 1, members: [p.pin], pin: p.pin, photo: p.pin.photo, z: p.z });
      }
      items = [...grid.values()].map(g => ({ x: g.sx / g.n, y: g.sy / g.n, n: g.n, members: g.members, pin: g.pin, z: g.z }));
    }
    for (const it of items) {
      const a = it.z < 0.25 ? 0.45 : 1;
      ctx.globalAlpha = a;
      if (it.n > 1) {
        const r = it.n >= 50 ? 13 : it.n >= 10 ? 11 : 9;
        ctx.beginPath(); ctx.arc(it.x, it.y, r + 1.5, 0, 7); ctx.fillStyle = '#FFFFFF'; ctx.fill();
        ctx.beginPath(); ctx.arc(it.x, it.y, r, 0, 7); ctx.fillStyle = PIN; ctx.fill();
        ctx.font = font(600, 11); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
        ctx.fillText(String(it.n), it.x, it.y + 0.5);
        boxes.push([it.x - r - 2, it.y - r - 2, it.x + r + 2, it.y + r + 2]);
        drawn.push({ x: it.x, y: it.y, pin: { kind: 'cluster', members: it.members } });
      } else {
        const f = pinFade(it.pin), sz = size * (0.4 + 0.6 * f);
        ctx.globalAlpha = a * f;
        ctx.beginPath(); ctx.arc(it.x, it.y, sz + 1.5, 0, 7);
        ctx.fillStyle = it.pin.photo ? '#F2A541' : '#FFFFFF'; ctx.fill();
        ctx.beginPath(); ctx.arc(it.x, it.y, sz, 0, 7); ctx.fillStyle = PIN; ctx.fill();
        boxes.push([it.x - size - 2, it.y - size - 2, it.x + size + 2, it.y + size + 2]);
        drawn.push({ x: it.x, y: it.y, pin: it.pin });
      }
      ctx.globalAlpha = 1;
    }
    // дом
    if (this.home) {
      const p = this.project(this.home.lon, this.home.lat);
      if (p.visible && p.z > 0.02) {
        const r = size + 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 2.5, 0, 7); ctx.fillStyle = 'rgba(11, 19, 43,0.55)'; ctx.fill();
        ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.6, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 7); ctx.fillStyle = '#FB7185'; ctx.fill();
        drawn.push({ x: p.x, y: p.y, pin: { ...this.home, kind: 'home' } });
      }
    }
    // места выбранной страны
    for (const m of this.markers) {
      const p = this.project(m.lon, m.lat);
      if (!p.visible) continue;
      ctx.beginPath(); ctx.arc(p.x, p.y, 12, 0, 7);
      ctx.fillStyle = '#0B132B'; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = m.color; ctx.stroke();
      if (m.icon) {
        ctx.save(); ctx.translate(p.x - 7.5, p.y - 7.5); ctx.scale(15 / 24, 15 / 24);
        ctx.strokeStyle = m.color; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.stroke(new Path2D(m.icon)); ctx.restore();
      }
      boxes.push([p.x - 13, p.y - 13, p.x + 13, p.y + 13]);
      drawn.push({ x: p.x, y: p.y, pin: { ...m, kind: 'place' } });
    }

    if (this.showLabels) {
      // 3) атласный слой: названия своих стран
      if (this.countryLabels && R > 450 && R < 2600) {
        for (const cl of this.countryLabels) {
          const v = this.view(cl.v[0], cl.v[1], cl.v[2]);
          if (v[2] < 0.35) continue;
          const w = R * Math.sin(cl.rad) * 2;
          if (w < 60) continue;
          const x = this.cx + R * v[0], y = this.cy - R * v[1];
          ctx.font = font(600, 15, 'serif');
          const tw = ctx.measureText(cl.name).width;
          const bx = [x - tw / 2 - 2, y - 9, x + tw / 2 + 2, y + 9];
          if (hit(bx)) continue;
          boxes.push(bx);
          // на снимке — песок с тёмным ореолом; в «Схеме» страна залита янтарём/песком — тёмные буквы без ореола
          if (this.textured) label(cl.name, x - tw / 2, y, '#F4D6B0', font(600, 15, 'serif'), 3);
          else { ctx.font = font(600, 15, 'serif'); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(11, 19, 43,0.82)'; ctx.fillText(cl.name, x - tw / 2, y); }
        }
      }
      // 4) подписи городов по ступеням
      if (R >= 500) {
        let cand = drawn.filter(d => d.pin.label);
        cand.sort((a, b) => (b.pin.prio || 0) - (a.pin.prio || 0) || (b.pin.photo ? 1 : 0) - (a.pin.photo ? 1 : 0));
        if (R < 1400) cand = cand.filter(d => d.pin.prio > 0 || d.pin.photo).slice(0, 12);
        ctx.font = font(500, 12);
        for (const d of cand) {
          const tw = ctx.measureText(d.pin.label).width;
          const opts = [[d.x + 9, d.y - 8, d.x + 11 + tw, d.y + 8, d.x + 9], [d.x - 11 - tw, d.y - 8, d.x - 9, d.y + 8, d.x - 9 - tw], [d.x - tw / 2, d.y + 7, d.x + tw / 2, d.y + 23, d.x - tw / 2]];
          const o = opts.find(o => !hit(o)); if (!o) continue;
          boxes.push(o);
          label(d.pin.label, o[4], o[1] + 8, '#F3F0EA', font(500, 12), this.textured === 'day' ? 3.5 : 3);
        }
      }
    }
    this._drawnPins = drawn;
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
