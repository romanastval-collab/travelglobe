// Данные: путешествия в localStorage (формат совместим с travel-data.json из iOS-версии), фото в IndexedDB.
const KEY = 'moy-globus-data-v1';
const UNDO_KEY = 'world-undo-v1';   // данные до последнего восстановления или удаления — чтобы можно было вернуть

export const CONTINENTS = {
  europe: 'Европа', asia: 'Азия', africa: 'Африка',
  northAmerica: 'Северная Америка', southAmerica: 'Южная Америка', oceania: 'Океания',
};
export const STATUS = {
  visited: { title: 'Были', color: '#D97706' },
  lived: { title: 'Жили', color: '#F4D6B0' },
  wish: { title: 'Хотим', color: '#5BC0DE' },
};
// Пол в профиле: «Был / Жил / Хочу», «Была / Жила / Хочу»; не указан — «Были / Жили / Хотим» (пара или «вы»)
export function applyGender(g) {
  STATUS.visited.title = g === 'm' ? 'Был' : g === 'f' ? 'Была' : 'Были';
  STATUS.lived.title = g === 'm' ? 'Жил' : g === 'f' ? 'Жила' : 'Жили';
  STATUS.wish.title = g ? 'Хочу' : 'Хотим';
}
// Линейные иконки 24×24 (штрих 1.6) — один набор на всё приложение.
export const ICONS = {
  restaurant: 'M4 3v6.5A2.5 2.5 0 0 0 6.5 12H7v9M10 3v6.5A2.5 2.5 0 0 1 7.5 12M7 3v6M19 21V3c-2.5 0-4 2.5-4 6v4h4',
  cafe: 'M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M8 3.5c-.6.8-.6 1.7 0 2.5M12 3.5c-.6.8-.6 1.7 0 2.5',
  bar: 'M7 3h10l-.6 6.2A4.4 4.4 0 0 1 12 13a4.4 4.4 0 0 1-4.4-3.8zM12 13v8M8.5 21h7M7.4 7h9.2',
  sight: 'M3 21h18M5 18h14M6 18v-7M10 18v-7M14 18v-7M18 18v-7M4 11h16L12 4z',
  nature: 'M12 21v-6M7 15h10L12 3zM8.5 10h7',
  beach: 'M12 12v9M3.5 12a8.5 8.5 0 0 1 17 0zM12 3.5c-2 2-3 5-3 8.5M12 3.5c2 2 3 5 3 8.5M8 21h8',
  hotel: 'M3 6v14M3 16h18v4M21 16v-3a3 3 0 0 0-3-3h-7v6M7 13a1.6 1.6 0 1 0 0-.01',
  shop: 'M5 8h14l-1 13H6zM9 8V6.5a3 3 0 0 1 6 0V8',
  tip: 'M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z',
  check: 'M5 12.5l4.5 4.5L19 7',
  plus: 'M12 5v14M5 12h14',
  home: 'M4 10.5 12 4l8 6.5V20h-5v-5.5H9V20H4z',
  camera: 'M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2L9.3 5h5.4l1.6 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM12 16.4a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8z',
  save: 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14',
  calendar: 'M4.5 6.5A1.5 1.5 0 0 1 6 5h12a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 19zM4.5 10h15M8.5 3v4M15.5 3v4',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z',
  flag: 'M5.5 21V4M5.5 4.5c4-2 7 2 11.5 0v9c-4.5 2-7.5-2-11.5 0',
  plane: 'M21 3 3 10.5l7 2.5 2.5 7zM10 13l5-5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 21c1.2-4 4.2-6 7.5-6s6.3 2 7.5 6',
  search: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20.5 20.5l-5-5',
  back: 'M15 5l-7 7 7 7',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.5 8.5l-2 5-5 2 2-5z',
  pin: 'M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
};
// типы мест — только для совместимости со старыми данными (поле kind читается и сохраняется, в интерфейсе не показывается)
export const PLACE_KINDS = {
  restaurant: { title: 'Ресторан', color: '#F28058' },
  cafe: { title: 'Кафе', color: '#A77445' },
  bar: { title: 'Бар', color: '#D9639C' },
  sight: { title: 'Музей', color: '#CEC1FA' },
  nature: { title: 'Природа', color: '#67C377' },
  beach: { title: 'Пляж', color: '#94E5E2' },
  hotel: { title: 'Отель', color: '#9B6BCE' },
  shop: { title: 'Магазин', color: '#F6A3AF' },
  tip: { title: 'Совет', color: '#EBD96E' },
};

export const flag = (iso2) => iso2 ? String.fromCodePoint(...[...iso2.toUpperCase()].map(c => 127397 + c.charCodeAt(0))) : '🏳️';

export function distanceKm(a, b) {
  const R = 6371, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2)).toUpperCase();

export class Store {
  constructor(catalog) {
    this.catalog = catalog.map(([iso2, id, name, continent, region, un]) => ({ iso2, id, name, continent, region, un }));
    this.byId = new Map(this.catalog.map(c => [c.id, c]));
    this.byIso = new Map(this.catalog.map(c => [c.iso2, c]));
    this.continentTotals = {};
    for (const c of this.catalog) if (c.un) this.continentTotals[c.continent] = (this.continentTotals[c.continent] || 0) + 1;
    this.listeners = new Set();
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        try { return normalize(JSON.parse(raw)); }
        catch (e) {
          // Данные не прочитались: не теряем их — откладываем сырую строку отдельно и предупреждаем
          console.warn(e);
          try { localStorage.setItem(KEY + '-corrupt-' + new Date().toISOString().slice(0, 10), raw); } catch { }
          this.loadError = true;
        }
      }
    } catch (e) { console.warn(e); }
    // новый пользователь: дома нет, пока сам не укажет (раньше подставлялась Москва)
    return { home: null, ownerName: null, countries: [] };
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { console.warn(e); dispatchEvent(new CustomEvent('world-error', { detail: 'Не удалось сохранить изменения: на телефоне мало места. Освободите место и сохраните копию в Профиле' })); }
    this.emit();
  }
  onChange(f) { this.listeners.add(f); }
  emit() { for (const f of this.listeners) f(); }

  // ——— «Вернуть как было»: перед восстановлением копии или удалением всего запоминаем текущие данные
  remember(reason) {
    try { localStorage.setItem(UNDO_KEY, JSON.stringify({ at: Date.now(), reason, data: this.data })); return true; }
    catch (e) { console.warn(e); return false; }
  }
  get undoInfo() {
    try { const u = JSON.parse(localStorage.getItem(UNDO_KEY) || 'null'); return u && u.data && Array.isArray(u.data.countries) ? u : null; } catch { return null; }
  }
  // Меняем местами текущие данные и запомненные — так «вернуть» тоже можно отменить
  undo() {
    const u = this.undoInfo; if (!u) return false;
    const cur = this.data;
    this.replace(u.data);
    try { localStorage.setItem(UNDO_KEY, JSON.stringify({ at: Date.now(), reason: 'undo', data: cur })); } catch { }
    return true;
  }

  // v58: «Удалить все данные» — все ключи приложения в localStorage (данные, «вернуть как было», отложенные битые копии,
  // дата копии, настройки вида), затем пустые данные. Ничего личного на телефоне не остаётся.
  wipe() {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('moy-globus') || k.startsWith('world-')) localStorage.removeItem(k); } catch (e) { console.warn(e); }
    this.replace({ countries: [] });
  }
  // Сначала пишем в localStorage, и только если удалось — меняем данные в памяти.
  replace(data) {
    const prev = this.data, next = normalize(data);
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch (e) { throw new Error('Не хватает места для данных. Освободите место на телефоне и повторите'); }
    this.data = next; this.emit();
    return prev;
  }

  get all() { return this.data.countries; }
  get countries() { return this.data.countries.filter(c => c.status !== 'wish'); }
  get wishlist() { return this.data.countries.filter(c => c.status === 'wish').sort(byName); }
  country(id) { return this.data.countries.find(c => c.id === id); }

  // ——— мутации
  addCountry(cat, status = 'visited', years = []) {
    let c = this.country(cat.id);
    if (!c) {
      c = { id: cat.id, iso2: cat.iso2, name: cat.name, continent: cat.continent, region: cat.region, un: cat.un, status, years: [...years], cities: [], places: [] };
      this.data.countries.push(c);
    } else {
      c.years = uniq([...c.years, ...years]);
    }
    this.save();
    return c;
  }
  // много стран за раз (сетка флагов): статус «Были» (или «Хочу» из «Планов»), без годов; «Хочу» становится «Были»; одно сохранение
  addCountries(cats, status = 'visited') {
    let n = 0;
    for (const cat of cats) {
      const c = this.country(cat.id);
      if (!c) { this.data.countries.push({ id: cat.id, iso2: cat.iso2, name: cat.name, continent: cat.continent, region: cat.region, un: cat.un, status, years: [], cities: [], places: [] }); n++; }
      else if (status !== 'wish' && c.status === 'wish') { c.status = status; n++; }
    }
    if (n) this.save();
    return n;
  }
  addCity(countryId, city, status = 'visited') {
    let c = this.country(countryId);
    if (!c) {
      const cat = this.byId.get(countryId);
      if (!cat) return null;
      c = this.addCountry(cat, status);
    }
    const ex = c.cities.find(x => x.name.toLowerCase() === city.name.toLowerCase());
    if (ex) { ex.years = uniq([...(ex.years || []), ...(city.years || [])]); }
    else c.cities.push({ name: city.name, lat: city.lat, lon: city.lon, note: city.note || undefined, years: uniq(city.years || []) });
    this.save();
    return c;
  }
  setStatus(id, status) { const c = this.country(id); if (c) { c.status = status; this.save(); } }
  setCountryYears(id, years) { const c = this.country(id); if (c) { c.years = uniq(years); this.save(); } }
  setLived(id, lived) { const c = this.country(id); if (c) { c.lived = lived && lived.from ? { from: lived.from, to: lived.to ?? null } : undefined; this.save(); } }
  setCityYears(id, name, years) { const x = this.city(id, name); if (x) { x.years = uniq(years); this.save(); } }
  setCityNote(id, name, note) { const x = this.city(id, name); if (x) { x.note = note || undefined; this.save(); } }
  renameCity(id, name, newName) { const x = this.city(id, name); if (x) { x.name = newName; this.save(); } }
  // места удалённого города остаются в стране «без города» — без ссылки на несуществующий город
  deleteCity(id, name) { const c = this.country(id); if (c) { c.cities = c.cities.filter(x => x.name !== name); for (const p of c.places) if (p.city === name) p.city = undefined; this.save(); } }
  deleteCountry(id) { this.data.countries = this.data.countries.filter(c => c.id !== id); this.save(); }
  city(id, name) { return this.country(id)?.cities.find(x => x.name === name); }
  savePlace(countryId, place) {
    const c = this.country(countryId); if (!c) return;
    if (!place.id) place.id = uuid();
    const i = c.places.findIndex(p => p.id === place.id);
    if (i >= 0) c.places[i] = place; else c.places.push(place);
    this.save();
  }
  deletePlace(countryId, pid) { const c = this.country(countryId); if (c) { c.places = c.places.filter(p => p.id !== pid); this.save(); } }
  setHome(h) { this.data.home = h; this.save(); }
  setOwnerName(n) { this.data.ownerName = n || null; this.save(); }
  // первый запуск: вопрос «Где ваш дом? / я или мы» задаём один раз
  get needsIntro() { return !this.data.home && !this.data.introAsked; }
  setIntroAsked() { this.data.introAsked = true; this.save(); }
  setGender(g) { this.data.gender = g === 'm' || g === 'f' ? g : null; applyGender(this.data.gender); this.save(); }

  // ——— статистика
  get unCount() { return this.countries.filter(c => c.un).length; }
  get worldPercent() { return Math.round(this.unCount / 195 * 100); }
  get cityCount() { return this.countries.reduce((s, c) => s + c.cities.length, 0); }
  get continentsVisited() { return new Set(this.countries.map(c => c.continent)).size; }
  inContinent(k) { return this.countries.filter(c => c.continent === k).sort(byName); }
  isHome(city) { return !!this.data.home && distanceKm(city, this.data.home) < 25; }
  get awayCities() {
    const out = [];
    for (const c of this.countries) for (const x of c.cities) if (!this.isHome(x)) out.push({ ...x, country: c });
    return out;
  }
  get extremes() {
    const cs = this.awayCities;
    if (!cs.length) return [];
    const mx = (f) => cs.reduce((a, b) => (f(b) > f(a) ? b : a));
    const fmtLat = v => `${Math.abs(v).toFixed(1).replace('.', ',')}° ${v >= 0 ? 'с.\u00A0ш.' : 'ю.\u00A0ш.'}`;
    const fmtLon = v => `${Math.abs(v).toFixed(1).replace('.', ',')}° ${v >= 0 ? 'в.\u00A0д.' : 'з.\u00A0д.'}`;
    return [
      { t: 'Север', c: mx(x => x.lat), v: x => fmtLat(x.lat) },
      { t: 'Юг', c: mx(x => -x.lat), v: x => fmtLat(x.lat) },
      { t: 'Запад', c: mx(x => -x.lon), v: x => fmtLon(x.lon) },
      { t: 'Восток', c: mx(x => x.lon), v: x => fmtLon(x.lon) },
    ].map(e => ({ title: e.t, city: e.c, value: e.v(e.c) }));
  }
  get farthest() {
    let best = null, d = 0;
    if (!this.data.home) return null;
    for (const x of this.awayCities) { const k = distanceKm(x, this.data.home); if (k > d) { d = k; best = x; } }
    return best ? { city: best, km: d } : null;
  }
  get topByCities() { return this.countries.filter(c => c.cities.length).sort((a, b) => b.cities.length - a.cities.length).slice(0, 5); }
  distanceText(c) {
    if (!this.data.home) return '—';
    const ds = c.cities.filter(x => !this.isHome(x)).map(x => distanceKm(x, this.data.home));
    if (!ds.length) return c.cities.length ? 'дом' : '—';
    return `${fmtNum(Math.max(...ds))}\u00A0км`;   // одно число: самый дальний город страны
  }
  get timeline() {
    const cs = this.countries;
    // у «Жили» в ленту идёт только год переезда, чтобы годы жизни не забивали «По годам»
    const tly = (c) => allYears(c);
    const years = uniq(cs.flatMap(tly)).sort((a, b) => b - a);
    return years.map(y => ({ year: y, newCountries: cs.filter(c => firstYear(c) === y), trips: cs.filter(c => tly(c).includes(y)) }));
  }
  get undated() { return this.countries.filter(c => !allYears(c).length); }
  homeCountryId() {
    let best = null, d = Infinity;
    if (!this.data.home) return null;
    for (const c of this.data.countries) for (const x of c.cities) { const k = distanceKm(x, this.data.home); if (k < d) { d = k; best = c.id; } }
    return d < 30 ? best : null;
  }
}

export const allYears = (c) => uniq([...(c.years || []), ...(c.lived && c.status === 'lived' ? [c.lived.from] : []), ...c.cities.flatMap(x => x.years || [])]).sort((a, b) => a - b);
export const firstYear = (c) => allYears(c)[0];
export const byName = (a, b) => a.name.localeCompare(b.name, 'ru');
export const uniq = (a) => [...new Set(a)].sort((x, y) => x - y);
export const fmtNum = (n) => Math.round(n).toLocaleString('ru-RU').replace(/[,\s\u202F]/g, '\u00A0');
export function plural(n, one, few, many) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

// Проверка всего, что приходит из файла копии или из localStorage: типы, диапазоны, схемы ссылок.
// v58: только строки и числа — объект вида {"toString":1} из подложенного файла раньше ронял разбор общей ошибкой
const str = (v, max = 200) => typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' && Number.isFinite(v) ? String(v).slice(0, max) : undefined;
// id страны в копии — строка или число; всё прочее пропускаем
const idOf = (v) => typeof v === 'string' || (typeof v === 'number' && Number.isFinite(v)) ? String(v) : '';
// null, '', true больше не превращаются в 0; координаты — только в допустимых пределах
const num = (v) => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && Number.isFinite(+v) ? +v : null;
const lat = (v) => { const n = num(v); return n != null && n >= -90 && n <= 90 ? n : null; };
const lon = (v) => { const n = num(v); return n != null && n >= -180 && n <= 180 ? n : null; };
export const coord = (a, b) => lat(a) != null && lon(b) != null ? { lat: lat(a), lon: lon(b) } : null;
const LIMIT = { cities: 3000, places: 3000, totalCities: 20000, totalPlaces: 20000, countries: 400 };
// v58: общий предел на весь файл (раньше — только на страну): огромный подложенный файл — понятная ошибка, а не «мало места»
export function tooBig(data) {
  const cs = data && Array.isArray(data.countries) ? data.countries : [];
  if (cs.length > LIMIT.countries * 3) return true;
  let nc = 0, np = 0;
  for (const c of cs) { if (!c || typeof c !== 'object') continue; nc += Array.isArray(c.cities) ? c.cities.length : 0; np += Array.isArray(c.places) ? c.places.length : 0; }
  return nc > LIMIT.totalCities || np > LIMIT.totalPlaces;
}
const TOO_BIG = 'Файл слишком большой или повреждён. Ваши данные не изменились';
const livedOf = (l) => { if (!l || typeof l !== 'object') return undefined; const f = yearsOf([l.from])[0]; if (!f) return undefined; const t = l.to == null ? null : yearsOf([l.to])[0]; return { from: f, to: t && t >= f ? t : null }; };
const yearsOf = (a) => uniq((Array.isArray(a) ? a : []).filter(v => typeof v === 'number' || typeof v === 'string').map(Number).filter(y => Number.isInteger(y) && y > 1900 && y < 2100));
export const safeUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim().slice(0, 500) : undefined;
const STATUSES = ['visited', 'lived', 'wish'];
function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  const h = d.home || {};
  const out = {
    // дом сохраняется как есть; если его нет — null (не Москва): новый пользователь укажет сам
    home: coord(h.lat, h.lon) ? { name: str(h.name, 80) || 'Дом', ...coord(h.lat, h.lon) } : null,
    introAsked: d.introAsked === true || undefined,
    ownerName: str(d.ownerName, 60) || null,
    gender: d.gender === 'm' || d.gender === 'f' ? d.gender : null,
    countries: [],
  };
  const seen = new Set();
  for (const c of Array.isArray(d.countries) ? d.countries : []) {
    if (!c || typeof c !== 'object') continue;
    const rawId = idOf(c.id).replace(/\D/g, '');
    if (!rawId) continue;                                   // без настоящего кода страны — не страна
    const id = rawId.padStart(3, '0').slice(-3);
    if (!/^\d{3}$/.test(id) || seen.has(id)) continue;
    seen.add(id);
    out.countries.push({
      id, iso2: typeof c.iso2 === 'string' && /^[A-Za-z]{2}$/.test(c.iso2) ? c.iso2.toUpperCase() : '', name: str(c.name, 80) || id,
      continent: str(c.continent, 20), region: str(c.region, 80) || '',
      un: c.un !== false, status: STATUSES.includes(c.status) ? c.status : 'visited', years: yearsOf(c.years), lived: livedOf(c.lived),
      cities: (Array.isArray(c.cities) ? c.cities : []).slice(0, LIMIT.cities).filter(x => x && coord(x.lat, x.lon) && str(x.name))
        .map(x => ({ name: str(x.name, 80), ...coord(x.lat, x.lon), note: str(x.note, 300) || undefined, years: yearsOf(x.years) })),
      places: (Array.isArray(c.places) ? c.places : []).slice(0, LIMIT.places).filter(p => p && str(p.name)).map(p => ({
        id: typeof p.id === 'string' && /^[\w-]{1,64}$/.test(p.id) ? p.id : uuid(),
        kind: typeof p.kind === 'string' && Object.hasOwn(PLACE_KINDS, p.kind) ? p.kind : 'sight',
        name: str(p.name, 120), city: str(p.city, 80) || undefined, note: str(p.note, 1000) || undefined, url: safeUrl(p.url),
        ...(coord(p.lat, p.lon) || {}),
      })),
    });
    // место со ссылкой на город, которого в стране нет (город удалили раньше), — «без города»
    const co = out.countries[out.countries.length - 1], names = new Set(co.cities.map(x => x.name));
    for (const p of co.places) if (p.city && !names.has(p.city)) p.city = undefined;
  }
  return out;
}

// ——— Фото (IndexedDB)
const FULL_MAX = 12;
export class Photos {
  constructor() {
    this.ready = new Promise((res, rej) => {
      const r = indexedDB.open('moy-globus', 2);
      r.onupgradeneeded = (ev) => {
        const db = r.result;
        if (!db.objectStoreNames.contains('photos')) { const s = db.createObjectStore('photos', { keyPath: 'id' }); s.createIndex('country', 'country'); }
        if (!db.objectStoreNames.contains('trash')) db.createObjectStore('trash', { keyPath: 'id' });   // фото до восстановления копии
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
    this.cache = [];   // метаданные без blob
    this.urls = new Map();
  }
  // При запуске держим в памяти только метаданные и превью; большие фото читаются по одному, когда нужны (fullBlob/fullSrc)
  async init() {
    await this.ready;
    const cache = [], thumbs = new Map();
    await this.tx('readonly', s => { const q = s.openCursor(); q.onsuccess = () => { const cur = q.result; if (!cur) return; const { blob, thumb, ...m } = cur.value; cache.push(m); thumbs.set(m.id, thumb); cur.continue(); }; });
    this.cache = cache; this._thumbs = thumbs;
  }
  _reset(recs) {
    this.cache = recs.map(({ blob, thumb, ...m }) => m);
    this._thumbs = new Map(recs.map(p => [p.id, p.thumb]));
    for (const u of this.urls.values()) URL.revokeObjectURL(u); this.urls.clear();
  }
  tx(mode, f) {
    return new Promise((res, rej) => {
      if (!this.db) { rej(new Error('Фото сейчас недоступны. Закройте и снова откройте World')); return; }
      let t;
      try { t = this.db.transaction('photos', mode); }
      catch (e) {   // iOS иногда теряет соединение после фона — переоткрываем один раз
        const r = indexedDB.open('moy-globus', 2);
        r.onsuccess = () => { this.db = r.result; this.tx(mode, f).then(res, rej); };
        r.onerror = () => rej(e);
        return;
      }
      const req = f(t.objectStore('photos'));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Не удалось сохранить фото: на телефоне мало места. Освободите место и повторите'));
    });
  }
  forCity(country, city) { return this.cache.filter(p => p.country === country && p.city === city).sort((a, b) => (a.added || 0) - (b.added || 0)); }
  forCountry(country) { return this.cache.filter(p => p.country === country); }
  count() { return this.cache.length; }
  thumbURL(id) {
    const k = id + 'thumb';
    if (!this.urls.has(k)) { const b = this._thumbs.get(id); if (!b) return ''; this.urls.set(k, URL.createObjectURL(b)); }
    return this.urls.get(k);
  }
  // большое фото — из IndexedDB по запросу
  async fullBlob(id) {
    const r = await this.tx('readonly', s => s.get(id));
    return r ? r.blob : null;
  }
  // v58: больших фото в памяти не больше FULL_MAX (раньше каждое открытое держалось до перезапуска) — старые освобождаются
  async fullURL(id) {
    const k = id + 'full';
    if (!this.urls.has(k)) { const b = await this.fullBlob(id); if (!b) return ''; if (!this.urls.has(k)) this.urls.set(k, URL.createObjectURL(b)); }
    const u = this.urls.get(k);
    this._full = (this._full || []).filter(x => x !== k); this._full.push(k);
    while (this._full.length > FULL_MAX) { const old = this._full.shift(); const ou = this.urls.get(old); if (ou) { URL.revokeObjectURL(ou); this.urls.delete(old); } }
    return u;
  }
  // освободить все большие фото (закрыли просмотрщик, перерисовали карточку): превью остаются
  releaseFull(keep = []) {
    const k0 = new Set(keep.map(id => id + 'full'));
    for (const k of [...this.urls.keys()]) if (k.endsWith('full') && !k0.has(k)) { URL.revokeObjectURL(this.urls.get(k)); this.urls.delete(k); }
    this._full = (this._full || []).filter(k => k0.has(k));
  }
  // <img>: сразу превью, большое фото — подменяем, когда прочитается
  fullSrc(img, id) { img.src = this.thumbURL(id); this.fullURL(id).then(u => { if (u) img.src = u; }).catch(e => console.warn(e)); return img; }
  async add(country, city, blob, thumb, meta = {}) {
    const rec = { id: uuid(), country, city, added: Date.now(), ...meta };
    await this.tx('readwrite', s => s.put({ ...rec, blob, thumb }));
    this.cache.push(rec); this._thumbs.set(rec.id, thumb);
    return rec;
  }
  async remove(id) {
    await this.tx('readwrite', s => s.delete(id));
    this.cache = this.cache.filter(p => p.id !== id);
    for (const k of ['thumb', 'full']) { const u = this.urls.get(id + k); if (u) { URL.revokeObjectURL(u); this.urls.delete(id + k); } }
    this._thumbs.delete(id);
  }
  // переименование города: все фото — одной транзакцией (либо все перенеслись, либо ни одно)
  async move(country, from, to) {
    await this.tx('readwrite', s => {
      const q = s.index('country').openCursor(IDBKeyRange.only(country));
      q.onsuccess = () => { const cur = q.result; if (!cur) return; if (cur.value.city === from) cur.update({ ...cur.value, city: to }); cur.continue(); };
    });
    for (const p of this.cache) if (p.country === country && p.city === from) p.city = to;
  }
  async snapshot() { return this.tx('readonly', s => s.getAll()); }
  // Отложить все текущие фото в «корзину» (одна транзакция) — перед заменой из копии
  stash() {
    return new Promise((res, rej) => {
      const t = this.db.transaction(['photos', 'trash'], 'readwrite'), src = t.objectStore('photos'), dst = t.objectStore('trash');
      dst.clear(); const q = src.getAll(); q.onsuccess = () => { for (const r of q.result) dst.put(r); };
      t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Не хватает места на телефоне'));
    });
  }
  // Поменять местами текущие фото и отложенные (для «Вернуть как было»)
  swapTrash() {
    return new Promise((res, rej) => {
      const t = this.db.transaction(['photos', 'trash'], 'readwrite'), a = t.objectStore('photos'), b = t.objectStore('trash');
      const qa = a.getAll(), qb = b.getAll(); let n = 0, cur, old;
      const go = () => { if (++n < 2) return; a.clear(); b.clear(); for (const r of old) a.put(r); for (const r of cur) b.put(r);
        this._reset(old); };
      qa.onsuccess = () => { cur = qa.result; go(); }; qb.onsuccess = () => { old = qb.result; go(); };
      t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Не хватает места на телефоне'));
    });
  }
  // Замена всех фото ОДНОЙ транзакцией IndexedDB: при нехватке места откатывается целиком.
  async replaceAll(items, raw = false) {
    const recs = raw ? items : items.map(r => ({ id: uuid(), country: r.country, city: r.city, added: Date.now(), ...r.meta, blob: r.blob, thumb: r.thumb }));
    await this.tx('readwrite', s => { s.clear(); for (const r of recs) s.put(r); });
    this._reset(recs);
  }
  // удаление многих фото — одной транзакцией
  async removeWhere(f) {
    const ids = this.cache.filter(f).map(p => p.id); if (!ids.length) return;
    await this.tx('readwrite', s => { for (const id of ids) s.delete(id); });
    const gone = new Set(ids);
    this.cache = this.cache.filter(p => !gone.has(p.id));
    for (const id of ids) { for (const k of ['thumb', 'full']) { const u = this.urls.get(id + k); if (u) { URL.revokeObjectURL(u); this.urls.delete(id + k); } } this._thumbs.delete(id); }
  }
  async clear() { await this.tx('readwrite', s => s.clear()); this._reset([]); }
  // v58: «Удалить все данные» стирает и отложенные фото (корзину перед восстановлением)
  clearTrash() {
    return new Promise((res, rej) => {
      if (!this.db) { res(); return; }
      const t = this.db.transaction('trash', 'readwrite'); t.objectStore('trash').clear();
      t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  }
}

// ——— обработка изображений
export async function processImage(file) {
  const exif = readExif(await file.slice(0, 512 * 1024).arrayBuffer());   // EXIF — в начале файла
  let bmp, url;
  try {
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { url = URL.createObjectURL(file); bmp = await loadImg(url); }
    const blob = await scaleTo(bmp, 1800, 0.85);
    const thumb = await scaleTo(bmp, 420, 0.8);
    if (!blob || !thumb) throw new Error('Не удалось открыть фото. Попробуйте другое');
    return { blob, thumb, ...exif };
  } finally {
    if (bmp && bmp.close) bmp.close();          // освобождаем память сразу — у iOS жёсткий лимит
    if (url) URL.revokeObjectURL(url);
  }
}
function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
function scaleTo(img, max, q) {
  const w = img.width, h = img.height, s = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * s); c.height = Math.round(h * s);
  const ctx = c.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(b => { c.width = c.height = 0; res(b); }, 'image/jpeg', q));
}

// Минимальный разбор EXIF: GPS и дата съёмки.
export function readExif(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return {};
  let off = 2;
  while (off + 4 < v.byteLength) {
    const marker = v.getUint16(off);
    const len = v.getUint16(off + 2);
    if (marker === 0xFFE1 && v.getUint32(off + 4) === 0x45786966) return parseTiff(v, off + 10);
    if ((marker & 0xFF00) !== 0xFF00) break;
    off += 2 + len;
  }
  return {};
}
function parseTiff(v, t) {
  try {
    const le = v.getUint16(t) === 0x4949;
    const u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
    const ifd = (o) => { const n = u16(o), m = {}; for (let i = 0; i < n; i++) { const e = o + 2 + i * 12; m[u16(e)] = { type: u16(e + 2), count: u32(e + 4), off: e + 8 }; } return m; };
    const val = (en) => en.count * ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8 }[en.type] || 1) > 4 ? u32(en.off) : en.off;
    const rat = (o, i) => u32(o + i * 8) / (u32(o + i * 8 + 4) || 1);
    const str = (en) => { const o = val(en); let s = ''; for (let i = 0; i < en.count - 1; i++) s += String.fromCharCode(v.getUint8(t + o + i)); return s; };
    const ifd0 = ifd(u32(4));
    const out = {};
    if (ifd0[0x8769]) {
      const ex = ifd(u32(ifd0[0x8769].off));
      const d = ex[0x9003] || ex[0x9004];
      if (d) { const m = str(d).match(/(\d{4}):(\d\d):(\d\d)/); if (m) out.year = +m[1]; }
    }
    if (ifd0[0x8825]) {
      const g = ifd(u32(ifd0[0x8825].off));
      if (g[2] && g[4]) {
        const lo = val(g[2]), lo2 = val(g[4]);
        let lat = rat(lo, 0) + rat(lo, 1) / 60 + rat(lo, 2) / 3600;
        let lon = rat(lo2, 0) + rat(lo2, 1) / 60 + rat(lo2, 2) / 3600;
        if (g[1] && String.fromCharCode(v.getUint8(t + g[1].off)) === 'S') lat = -lat;
        if (g[3] && String.fromCharCode(v.getUint8(t + g[3].off)) === 'W') lon = -lon;
        if (isFinite(lat) && isFinite(lon) && (lat || lon)) { out.lat = lat; out.lon = lon; }
      }
    }
    return out;
  } catch { return {}; }
}

// ——— резервная копия: один JSON-файл с данными и фото
// Копия собирается по частям в Blob — без одной гигантской строки в памяти.
export async function makeBackupBlob(store, photos) {
  const parts = [`{"app":"moy-globus","version":1,"created":${JSON.stringify(new Date().toISOString())},"data":${JSON.stringify(store.data)},"photos":[`];
  let first = true;
  for (const p of photos.cache) {
    const b = await photos.fullBlob(p.id); if (!b) continue;
    const meta = JSON.stringify({ country: p.country, city: p.city, lat: p.lat, lon: p.lon, year: p.year, added: p.added });
    // каждое фото — отдельным Blob: длинные строки base64 не копятся в памяти
    parts.push(new Blob([(first ? '' : ',') + meta.slice(0, -1) + ',"data":"' + await blobToDataURL(b) + '"}']));
    first = false;
  }
  parts.push(']}');
  return new Blob(parts, { type: 'application/json' });
}
// Восстановление «всё или ничего»: читаем и проверяем ВЕСЬ файл; любая ошибка — ничего не меняем.
const MAX_PHOTOS = 3000, MAX_PHOTO_B64 = 20 * 1024 * 1024, MAX_PIXELS = 40e6;
function dataUrlToBytes(s) {                     // без fetch(data:) — совместимо с CSP connect-src
  const m = /^data:image\/(jpeg|png|webp);base64,/.exec(s);
  if (!m || s.length > MAX_PHOTO_B64) return null;
  const bin = atob(s.slice(m[0].length));        // бросит на мусоре
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return { u, type: 'image/' + m[1] };
}
// Размер картинки из заголовка — ДО декодирования (защита от «бомбы» 30000×30000).
function imageSize(u) {
  const dv = new DataView(u.buffer);
  if (u.length > 24 && dv.getUint32(0) === 0x89504E47) return { w: dv.getUint32(16), h: dv.getUint32(20) };   // PNG IHDR
  if (u.length > 4 && dv.getUint16(0) === 0xFFD8) {                                                          // JPEG SOFn
    for (let o = 2; o + 9 < u.length;) {
      if (u[o] !== 0xFF) return null;
      const mk = u[o + 1], len = dv.getUint16(o + 2);
      if (mk >= 0xC0 && mk <= 0xCF && mk !== 0xC4 && mk !== 0xC8 && mk !== 0xCC) return { w: dv.getUint16(o + 7), h: dv.getUint16(o + 5) };
      o += 2 + len;
    }
    return null;
  }
  if (u.length > 30 && dv.getUint32(0) === 0x52494646 && dv.getUint32(8) === 0x57454250) {                   // WebP: размер из заголовка, как у JPEG/PNG
    const ch = dv.getUint32(12);
    if (ch === 0x56503820 && u.length > 29) return { w: dv.getUint16(26, true) & 0x3FFF, h: dv.getUint16(28, true) & 0x3FFF };   // 'VP8 ' (с потерями)
    if (ch === 0x5650384C && u.length > 24) { const b = dv.getUint32(21, true); return { w: (b & 0x3FFF) + 1, h: ((b >>> 14) & 0x3FFF) + 1 }; }   // 'VP8L'
    if (ch === 0x56503858 && u.length > 29) return { w: 1 + (u[24] | u[25] << 8 | u[26] << 16), h: 1 + (u[27] | u[28] << 8 | u[29] << 16) };   // 'VP8X'
    return null;
  }
  return null;
}
export async function restoreBackup(json, store, photos, onProgress) {
  const data = json && json.app === 'moy-globus' ? json.data : json;   // поддерживаем и travel-data.json из iOS
  if (!data || !Array.isArray(data.countries)) throw new Error('Это не копия World. Выберите файл вида world-2026-12-02.json');
  if (tooBig(data)) throw new Error(TOO_BIG);
  const clean = normalize(data);
  clean.countries = clean.countries.filter(c => store.byId.has(c.id));        // только настоящие страны из каталога
  if (!clean.countries.length) throw new Error('В этом файле нет стран World. Ваши данные не изменились');
  const ids = new Set(clean.countries.map(c => c.id));
  const list = Array.isArray(json.photos) ? json.photos : [];
  if (list.length > MAX_PHOTOS) throw new Error('В файле слишком много фото');
  const ready = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i], bad = () => new Error('Фото ' + (i + 1) + ' повреждено или слишком большое');
    const img = p && typeof p.data === 'string' ? dataUrlToBytes(p.data) : null;
    const sz = img && imageSize(img.u);
    if (!sz || sz.w * sz.h > MAX_PIXELS) throw bad();          // строго: битый файл — ничего не меняем
    const country = idOf(p.country);
    if (!ids.has(country)) continue;                            // фото к несуществующей стране не берём
    const bmp = await createImageBitmap(new Blob([img.u], { type: img.type }));
    // перекодируем, как при обычном добавлении: без EXIF, без чужих метаданных, разумный размер
    const blob = await scaleTo(bmp, 1800, 0.85), thumb = await scaleTo(bmp, 420, 0.8);
    if (bmp.close) bmp.close();
    if (!blob || !thumb) throw new Error('Не хватило памяти на фото №\u00A0' + (i + 1) + '. Закройте другие приложения и повторите');
    ready.push({ country, city: str(p.city, 80), blob, thumb, meta: { ...(coord(p.lat, p.lon) || {}), year: yearsOf([p.year])[0], added: num(p.added) ?? Date.now() } });
    onProgress && onProgress(i + 1, list.length);
  }
  // 0) запоминаем, что было, — чтобы в Профиле можно было «Вернуть как было»
  store.remember('restore');
  await photos.stash();   // всегда: тогда «Вернуть как было» вернёт ровно те фото, что были
  // 1) фото — одной транзакцией; 2) данные; если данные не записались — возвращаем старые фото.
  const old = await photos.snapshot();
  // в копии есть фото — заменяем все; нет — оставляем фото только тех стран, что есть в копии (иначе остались бы «сироты»)
  if (list.length) await photos.replaceAll(ready);
  else await photos.removeWhere(p => !ids.has(p.country));
  try { store.replace(clean); }
  catch (e) { await photos.replaceAll(old, true); throw e; }
}
function blobToDataURL(b) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error || new Error('Не удалось прочитать фото')); r.readAsDataURL(b); }); }
// Что в файле копии — для честного окна подтверждения (то же, что реально восстановится)
export function previewBackup(json, store) {
  const data = json && json.app === 'moy-globus' ? json.data : json;
  if (!data || !Array.isArray(data.countries)) return null;
  if (tooBig(data)) throw new Error(TOO_BIG);
  const cs = normalize(data).countries.filter(c => store.byId.has(c.id));
  const been = cs.filter(c => c.status !== 'wish'), ids = new Set(cs.map(c => c.id));
  // фото считаем так же, как их возьмёт восстановление: только к странам из копии
  const photos = Array.isArray(json.photos) ? json.photos.filter(p => p && ids.has(idOf(p.country))).length : 0;
  return { countries: been.length, wish: cs.length - been.length, cities: cs.reduce((a, c) => a + c.cities.length, 0), places: cs.reduce((a, c) => a + c.places.length, 0), photos, ids };
}
