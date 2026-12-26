// Shared exact original border geometry. Used on the main thread and in a module worker.
const D2R = Math.PI / 180;
export const DISPUTED_AS = { NCY: '901' };
export function toVec(lon, lat) {
  const l = lon * D2R, p = lat * D2R, cp = Math.cos(p);
  return [cp * Math.cos(l), cp * Math.sin(l), Math.sin(p)];
}

// Готовим контуры: xyz-векторы, центр и угловой радиус, bbox для попадания пальцем.
// v347 (было v330 в ветке; Роман 19.12: «Северный Кипр тоже не считать Кипр»): кольцо спорной земли под своим ключом (NCY) — к стране из DISPUTED_AS
// (js/fields.js); null — кольца нет: земля без страны, тап там ничего не открывает (как до v327)
export function prepareRings(raw) {
  const byId = new Map();
  for (const key in raw) {
    const id = key in DISPUTED_AS ? DISPUTED_AS[key] : key;
    if (!id) continue;
    const rings = byId.get(id) || [];
    for (let flat of raw[key]) {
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

