// Поиск городов, мест, адресов и стран в мире. app.js знает только geo.suggest / geo.search / geo.resolve —
// провайдер можно поменять или добавить (например, Apple MapKit JS) без правок экрана поиска.
//
// Единый формат результата:
// { id, provider, name, sub, iso2, lat, lon, kind: 'city'|'place'|'country'|'address', city?, cat? }
//
// Сейчас: OpenStreetMap.
//  • suggest — подсказки при наборе: Photon (photon.komoot.io), он сделан для автодополнения;
//  • search  — по Enter / «Найти»: Nominatim. Правила Nominatim запрещают автодополнение, поэтому
//    только по явному действию, одна очередь, не чаще 1 запроса в 1,1 с.
// Ошибки — GeoError с кодом: 'offline' (нет интернета), 'timeout' / 'unavailable' (поиск не отвечает).

export class GeoError extends Error { constructor(code) { super(code); this.name = 'GeoError'; this.code = code; } }
const TIMEOUT = 8000;
const isAbort = (e) => e && e.name === 'AbortError';

// fetch с таймаутом и внешней отменой; сетевую ошибку переводим в понятный код
async function getJSON(url, signal, timeout = TIMEOUT) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new GeoError('offline');
  const ac = new AbortController();
  let timedOut = false;
  const tm = setTimeout(() => { timedOut = true; ac.abort(); }, timeout);
  const onAbort = () => ac.abort();
  if (signal) { if (signal.aborted) ac.abort(); else signal.addEventListener('abort', onAbort, { once: true }); }
  try {
    const r = await fetch(url, { signal: ac.signal });
    if (!r.ok) throw new GeoError(r.status === 429 ? 'busy' : 'unavailable');
    return await r.json();
  } catch (e) {
    if (e instanceof GeoError) throw e;
    if (timedOut) throw new GeoError('timeout');
    if (isAbort(e)) throw e;                                   // отменили мы сами — это не ошибка поиска
    throw new GeoError(navigator.onLine === false ? 'offline' : 'unavailable');
  } finally { clearTimeout(tm); if (signal) signal.removeEventListener('abort', onAbort); }
}
const abortError = () => { try { return new DOMException('Aborted', 'AbortError'); } catch { const e = new Error('Aborted'); e.name = 'AbortError'; return e; } };
const sleep = (ms, signal) => new Promise((res, rej) => {
  if (signal?.aborted) { rej(abortError()); return; }
  const t = setTimeout(res, ms);
  signal?.addEventListener('abort', () => { clearTimeout(t); rej(abortError()); }, { once: true });
});

const num = (v) => { const n = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(n) ? n : null; };
const okLL = (lat, lon) => lat != null && lon != null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
const cut = (s, n) => typeof s === 'string' ? s.trim().slice(0, n) : '';
const CITY_TYPES = /^(city|town|village|hamlet|municipality)$/;

// Кириллицу — латиницей (для «Искать латиницей» и запасного запроса в Photon)
const LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
export const toLatin = (s) => [...String(s).toLowerCase()].map(ch => LAT[ch] ?? ch).join('');
export const hasCyrillic = (s) => /[а-яё]/i.test(s);

// ——————————————————————————— Photon: подсказки при наборе
// Публичный Photon понимает только lang=default|en|de|fr — русского нет, поэтому default (местные названия).
const PHOTON_LANG = null;
function fromPhoton(f) {
  const p = f && f.properties || {};
  const lon = num(f?.geometry?.coordinates?.[0]), lat = num(f?.geometry?.coordinates?.[1]);
  if (!okLL(lat, lon)) return null;
  const iso2 = cut(p.countrycode, 2).toUpperCase();
  const street = cut(p.street, 100), house = cut(p.housenumber, 20);
  const city = cut(p.city || p.town || p.village || (p.type === 'city' ? '' : p.county), 80);
  let kind = 'place', name = cut(p.name, 120);
  if (p.type === 'country' || (p.osm_key === 'place' && p.osm_value === 'country')) kind = 'country';
  else if (p.type === 'city' || (p.osm_key === 'place' && CITY_TYPES.test(p.osm_value || ''))) kind = 'city';
  else if (!name && (street || p.type === 'house' || p.type === 'street')) { kind = 'address'; name = [street, house].filter(Boolean).join(' '); }
  else if (p.type === 'street' || p.osm_key === 'highway' && !p.name) kind = 'address';
  if (!name) return null;
  const sub = kind === 'city' ? [p.state, p.country] : kind === 'country' ? [] : kind === 'address' ? [city, p.country] : [street && [street, house].filter(Boolean).join(' '), city, p.country];
  return {
    id: p.osm_type && p.osm_id != null ? `osm:${String(p.osm_type)[0].toUpperCase()}${p.osm_id}` : `ph:${lat.toFixed(5)},${lon.toFixed(5)}`,
    provider: 'photon', kind, name, sub: sub.filter(Boolean).map(s => cut(s, 80)).join(', '), iso2, lat, lon,
    city: kind === 'city' ? name : city || undefined, cat: [p.osm_key, p.osm_value].filter(Boolean).join(':'),
  };
}
async function photon(q, { near, signal } = {}) {
  const u = new URL('https://photon.komoot.io/api/');
  u.searchParams.set('q', q); u.searchParams.set('limit', '12');
  if (PHOTON_LANG) u.searchParams.set('lang', PHOTON_LANG);
  // v58: «рядом» — с точностью 0,1° (~10 км): для порядка выдачи хватает, точные координаты наружу не уходят
  if (near && okLL(near.lat, near.lon)) { u.searchParams.set('lat', near.lat.toFixed(1)); u.searchParams.set('lon', near.lon.toFixed(1)); }
  const j = await getJSON(u, signal);
  return (Array.isArray(j?.features) ? j.features : []).map(fromPhoton).filter(Boolean);
}

// ——————————————————————————— Nominatim: поиск по кнопке, одна очередь
let nomChain = Promise.resolve(), nomLast = 0;
const NOM_GAP = 1100;
function fromNominatim(r) {
  const lat = num(r?.lat), lon = num(r?.lon);
  if (!okLL(lat, lon) || typeof r.display_name !== 'string') return null;
  const a = r.address || {};
  const iso2 = cut(a.country_code, 2).toUpperCase();
  const at = r.addresstype || r.type || '';
  const city = cut(a.city || a.town || a.village || a.hamlet || a.municipality, 80);
  const street = cut(a.road || a.pedestrian || a.footway, 100), house = cut(a.house_number, 20);
  let kind = 'place', name = cut(r.name, 120);
  if (at === 'country') kind = 'country';
  else if (CITY_TYPES.test(at)) kind = 'city';
  else if (!name && (street || house) || r.category === 'building' && !name || at === 'road' || at === 'house' || at === 'building') { kind = 'address'; name = [street || name, house].filter(Boolean).join(' '); }
  if (!name) name = cut(r.display_name.split(',')[0], 120);
  if (!name) return null;
  const sub = kind === 'city' ? [a.state || a.region, a.country] : kind === 'country' ? [] : kind === 'address' ? [city, a.country] : [street && [street, house].filter(Boolean).join(' '), city, a.country];
  return {
    id: r.osm_type && r.osm_id != null ? `osm:${String(r.osm_type)[0].toUpperCase()}${r.osm_id}` : `nm:${r.place_id}`,
    provider: 'nominatim', kind, name, sub: sub.filter(Boolean).map(s => cut(s, 80)).join(', '), iso2, lat, lon,
    city: kind === 'city' ? name : city || undefined, cat: [r.category, r.type].filter(Boolean).join(':'),
  };
}
// все запросы к Nominatim идут по одному, с паузой ≥ 1,1 с между ними
function nomQueue(path, params, signal, timeout) {
  const run = async () => {
    const wait = nomLast + NOM_GAP - Date.now();
    if (wait > 0) await sleep(wait, signal);
    if (signal?.aborted) throw abortError();
    const u = new URL('https://nominatim.openstreetmap.org/' + path);
    u.search = new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': 'ru', ...params });
    nomLast = Date.now();
    const j = await getJSON(u, signal, timeout);
    return (Array.isArray(j) ? j : []).map(fromNominatim).filter(Boolean);
  };
  const p = nomChain.then(run, run);
  nomChain = p.catch(() => { });
  return p;
}
// в своей стране ничего не нашлось — повторяем по всему миру (город мог оказаться в соседней стране)
async function nominatim(q, { country, signal } = {}) {
  const res = await nomQueue('search', { q, limit: '12', ...(country ? { countrycodes: country.toLowerCase() } : {}) }, signal);
  return res.length || !country ? res : nomQueue('search', { q, limit: '12' }, signal);
}
// выбранная подсказка Photon → русское название из Nominatim (один запрос по нажатию, не при наборе)
async function russianName(item, signal) {
  const m = /^osm:([NWR])(\d+)$/.exec(item.id || '');
  if (!m || item.provider !== 'photon' || hasCyrillic(item.name)) return item;
  try {
    // не дольше 3,5 с вместе с очередью Nominatim: строка не должна «висеть» после нажатия — иначе кажется, что добавление не работает
    const [r] = await Promise.race([nomQueue('lookup', { osm_ids: m[1] + m[2] }, signal, 3500), sleep(3500, signal).then(() => [])]);
    if (!r) return item;
    // у места нет русского названия (стадион «Bernabéu»), но город и страна по-русски есть — берём хотя бы их
    if (!hasCyrillic(r.name)) return hasCyrillic(r.city || '') ? { ...item, sub: r.sub || item.sub, city: item.kind === 'city' ? item.city : r.city } : item;
    return { ...item, name: item.kind === 'address' ? item.name : r.name, sub: r.sub || item.sub, city: item.kind === 'city' ? r.name : r.city || item.city, provider: 'photon+nominatim' };
  } catch (e) { if (isAbort(e)) throw e; return item; }   // не ответил — оставляем как есть
}

// убираем дубли: одинаковый объект OSM или то же название в той же точке
function dedupe(list) {
  const seen = new Set(), out = [];
  for (const r of list) {
    const k1 = r.id, k2 = r.kind + '|' + r.name.toLowerCase() + '|' + Math.round(r.lat * 50) + '|' + Math.round(r.lon * 50);
    if (seen.has(k1) || seen.has(k2)) continue;
    seen.add(k1); seen.add(k2); out.push(r);
  }
  // v42: Photon часто отдаёт город дважды — как place=city и как административную границу («Казань · Место · Россия»).
  // Такой «двойник» города среди мест уводил в «Новое место» вместо «Новый город» — убираем его.
  const cities = out.filter(r => r.kind === 'city');
  const twin = (r) => r.kind === 'place' && /^boundary:|^place:(county|state|region|district|municipality)/.test(r.cat || '') &&
    cities.some(c => c.name.toLowerCase() === r.name.toLowerCase() && c.iso2 === r.iso2 && Math.abs(c.lat - r.lat) < 0.5 && Math.abs(c.lon - r.lon) < 0.8);
  return out.filter(r => !twin(r));
}

// ——————————————————————————— провайдеры
// Чтобы подключить Apple: geo.use('apple', { suggest, search, resolve, attribution }) и geo.order = ['apple', 'osm'].
const PROVIDERS = {
  osm: {
    attribution: 'Поиск\u00A0— © OpenStreetMap, Photon',
    async suggest(q, { near, signal }) {
      let res = await photon(q, { near, signal });
      // Photon ищет только по местным, английским, немецким и французским названиям — русского «Рим» он не знает.
      // Если среди ответов нет ничего, что начинается с набранного, добавим запрос латиницей («Лиссабон» → lissabon = нем. Lissabon)
      const lq = q.toLowerCase();
      if (hasCyrillic(q) && q.length >= 3 && (res.length < 4 || !res.some(r => r.name.toLowerCase().startsWith(lq)))) {
        try {
          let lat = await photon(toLatin(q), { near, signal });
          // v61: «стадион бернабэу» → stadion → Photon цепляет «Station…» по всему миру. Если есть ответы со «своим» словом
          // (самое длинное из набранных, «bernabeu»), показываем только их — без «Gas Station» и «Station de lavage»
          const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
          const key = toLatin(q).split(/\s+/).sort((a, b) => b.length - a.length)[0] || '';
          const withKey = (list) => list.filter(r => plain(r.name + ' ' + (r.sub || '')).includes(key));
          if (key.length >= 5) {
            let hit = withKey(lat);
            // «stadion bernabeu» Photon понимает как «станция…» и стадион не отдаёт — тогда ищем по одному главному слову
            if (!hit.length && key !== toLatin(q)) { try { hit = withKey(await photon(key, { near, signal })); } catch (e) { if (isAbort(e)) throw e; } }
            if (hit.length) lat = hit;
          }
          // русские ответы мимо (ни один не начинается с набранного) — латиница выше: «Бернабэу» → мадридский стадион, а не узбекский
          res = res.some(r => r.name.toLowerCase().startsWith(lq)) ? res.concat(lat) : lat.concat(res);
        } catch (e) { if (isAbort(e)) throw e; }
      }
      return res;
    },
    // v44: Nominatim не знает русских названий многих мест («Сантьяго Бернабэу» → пусто),
    // поэтому по Enter ищем и там, и в подсказках Photon (с латиницей) — что нашлось при наборе, не пропадёт.
    async search(q, { country, near, signal }) {
      const [a, b] = await Promise.allSettled([nominatim(q, { country, signal }), this.suggest(q, { near, signal })]);
      for (const r of [a, b]) if (r.status === 'rejected' && isAbort(r.reason)) throw r.reason;
      if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
      return [...(a.value || []), ...(b.value || [])];
    },
    // координаты уже в подсказке; Photon не знает русских названий — уточняем у Nominatim
    resolve(item, { signal }) { return russianName(item, signal); },
  },
};

export const geo = {
  order: ['osm'],
  use(name, impl) { PROVIDERS[name] = impl; },
  get attribution() { return PROVIDERS[this.order[0]]?.attribution || ''; },
  async _run(method, q, opts) {
    q = String(q || '').trim();
    if (!q) return [];
    if (navigator.onLine === false) throw new GeoError('offline');
    let last = null;
    for (const name of this.order) {
      const p = PROVIDERS[name];
      if (!p || !p[method]) continue;
      try { return typeFirst(sortNear(dedupe(await p[method](q, opts || {})), opts), q); }
      catch (e) { if (isAbort(e) || (e instanceof GeoError && e.code === 'offline')) throw e; last = e; }
    }
    throw last instanceof GeoError ? last : new GeoError('unavailable');
  },
  // подсказки при наборе (пауза ввода — на стороне экрана)
  suggest(q, opts) { return this._run('suggest', q, opts); },
  // полный поиск по Enter / «Найти»
  search(q, opts) { return this._run('search', q, opts); },
  // выбранная строка → окончательные координаты (Apple/Google тут делают второй запрос)
  async resolve(item, opts) {
    const p = PROVIDERS[item.provider] || PROVIDERS[this.order[0]];
    if (!p || !p.resolve || navigator.onLine === false) return item;
    return p.resolve(item, opts || {});
  },
};
// v63: «стадион …», «парк …», «музей …» — ответы этого типа наверх (стадион Bernabéu выше зубного «Bernabeu»).
// Сортируем последним шагом — после «своя страна выше», иначе испанский стоматолог обгонял стадион.
const TYPES = { стадион: /:stadium$/, парк: /:(park|garden)$/, сад: /:garden$/, музей: /:(museum|gallery)$/, галерея: /:gallery$/,
  собор: /:(cathedral|place_of_worship|church)$/, храм: /:(place_of_worship|church|temple|cathedral)$/, церковь: /:(place_of_worship|church|chapel)$/,
  площадь: /:(square|plaza)$/, замок: /:castle$/, мост: /:bridge$/, пляж: /:(beach|beach_resort)$/, театр: /:theatre$/,
  вокзал: /:(station|train_station)$/, станция: /:(station|halt)$/, аэропорт: /:(aerodrome|airport|terminal)$/, зоопарк: /:zoo$/, рынок: /:marketplace$/,
  университет: /:university$/, памятник: /:(monument|memorial)$/, отель: /:(hotel|hostel|guest_house)$/, ресторан: /:(restaurant|fast_food)$/, кафе: /:cafe$/ };
function typeFirst(list, q) {
  const words = String(q).toLowerCase().split(/\s+/);
  const tw = Object.keys(TYPES).find(w => words.includes(w));
  return tw ? [...list].sort((a, b) => TYPES[tw].test(b.cat || '') - TYPES[tw].test(a.cat || '')) : list;
}
// v63: тип места по-русски — по категории OSM (osm_key:osm_value): «Bernabéu · Стадион · Мадрид», а не «· Место ·»
const PLACE_WORD = { stadium: 'Стадион', museum: 'Музей', gallery: 'Галерея', park: 'Парк', garden: 'Сад', national_park: 'Парк',
  place_of_worship: 'Храм', church: 'Храм', chapel: 'Храм', temple: 'Храм', mosque: 'Мечеть', synagogue: 'Синагога', cathedral: 'Собор',
  castle: 'Замок', fort: 'Крепость', palace: 'Дворец', monument: 'Памятник', memorial: 'Памятник', attraction: 'Достопримечательность', viewpoint: 'Смотровая площадка',
  beach: 'Пляж', beach_resort: 'Пляж', theatre: 'Театр', train_station: 'Вокзал', station: 'Станция', halt: 'Станция', aerodrome: 'Аэропорт', airport: 'Аэропорт', terminal: 'Аэропорт',
  restaurant: 'Ресторан', fast_food: 'Ресторан', cafe: 'Кафе', bar: 'Бар', pub: 'Бар', biergarten: 'Бар', hotel: 'Отель', hostel: 'Хостел', guest_house: 'Отель',
  square: 'Площадь', bridge: 'Мост', zoo: 'Зоопарк', aquarium: 'Аквариум', theme_park: 'Парк развлечений', marketplace: 'Рынок', university: 'Университет',
  peak: 'Вершина', volcano: 'Вулкан', lake: 'Озеро', island: 'Остров', waterfall: 'Водопад' };
const STREETS = /^highway:(residential|living_street|pedestrian|primary|secondary|tertiary|unclassified|service|footway)$|^place:street$/;
export function placeWord(cat) {
  const c = String(cat || '');
  if (STREETS.test(c)) return 'Улица';
  return PLACE_WORD[c.split(':')[1]] || 'Место';
}
// своя страна — выше; остальное в порядке провайдера
function sortNear(list, opts) {
  const cc = (opts?.prefer || opts?.country || '').toUpperCase();
  return cc ? [...list].sort((a, b) => (b.iso2 === cc) - (a.iso2 === cc)) : list;
}
