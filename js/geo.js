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
//  • v68: Википедия (ru.wikipedia.org, MediaWiki API) — параллельно с обоими: статьи с координатами дают русские
//    названия достопримечательностей («Сантьяго Бернабеу», «Эйфелева башня»), которых в OSM по-русски нет.
//    Её ошибки и таймауты поиск не ломают — просто без неё.
//  • v70: статья Википедии с названием ровно как набрано («Рим», «Нью-Йорк») и описанием «столица/город…» — строка «Город»
//    первой (Photon по-русски чужих городов не знает). Своего resolve у неё нет: точка и страна уже в строке, geo.resolve её не меняет.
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
const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function km(a, b) {
  const R = Math.PI / 180, dLat = (b.lat - a.lat) * R, dLon = (b.lon - a.lon) * R;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)));
}

// Кириллицу — латиницей (для «Искать латиницей» и запасного запроса в Photon)
const LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
export const toLatin = (s) => [...String(s).toLowerCase()].map(ch => LAT[ch] ?? ch).join('');
export const hasCyrillic = (s) => /[а-яё]/i.test(s);

// ——————————————————————————— Photon: подсказки при наборе
// Публичный Photon понимает только lang=default|en|de|fr — русского нет, поэтому default (местные названия).
const PHOTON_LANG = null;
// v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Сахара ок»): у OSM (Photon, Nominatim) Крым — UA, а Западная Сахара
// западнее «стены» — MA; страна такой точки — по контуру (geo.locate: Крым — Россия, вся Западная Сахара — своя территория). Только
// эти пары: в остальных местах код OSM точнее упрощённых контуров у границы.
// v347 (было v330 в ветке; Роман: на вопрос «Чем показывать Северный Кипр, если не Кипром?» — «Отдельная территория»): OSM даёт Северный Кипр как CY —
// точка внутри его контура идёт в «Северный Кипр» (XC)
const OSM_DISPUTED = { UA: 'RU', MA: 'EH', CY: 'XC' };
function disputedLoc(iso2, lat, lon) {
  const to = OSM_DISPUTED[iso2]; if (!to || !geo.locate) return null;
  let loc = null; try { loc = geo.locate(lat, lon, null); } catch { }
  return loc && loc.iso2 === to ? loc : null;
}
function fromPhoton(f) {
  const p = f && f.properties || {};
  const lon = num(f?.geometry?.coordinates?.[0]), lat = num(f?.geometry?.coordinates?.[1]);
  if (!okLL(lat, lon)) return null;
  const dz = disputedLoc(cut(p.countrycode, 2).toUpperCase(), lat, lon);   // v347: Крым, Западная Сахара — страна по контуру
  const iso2 = dz ? dz.iso2 : cut(p.countrycode, 2).toUpperCase(), country = dz ? dz.country : p.country;
  const street = cut(p.street, 100), house = cut(p.housenumber, 20);
  const city = cut(p.city || p.town || p.village || (p.type === 'city' ? '' : p.county), 80);
  let kind = 'place', name = cut(p.name, 120);
  if (p.type === 'country' || (p.osm_key === 'place' && p.osm_value === 'country')) kind = 'country';
  else if (p.type === 'city' || (p.osm_key === 'place' && CITY_TYPES.test(p.osm_value || ''))) kind = 'city';
  else if (!name && (street || p.type === 'house' || p.type === 'street')) { kind = 'address'; name = [street, house].filter(Boolean).join(' '); }
  else if (p.type === 'street' || p.osm_key === 'highway' && !p.name) kind = 'address';
  if (!name) return null;
  const sub = kind === 'city' ? [p.state, country] : kind === 'country' ? [] : kind === 'address' ? [city, country] : [street && [street, house].filter(Boolean).join(' '), city, country];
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
  const a0 = r.address || {};
  const dz = disputedLoc(cut(a0.country_code, 2).toUpperCase(), lat, lon);   // v347: Крым, Западная Сахара — страна по контуру
  const a = dz ? { ...a0, country: dz.country } : a0;
  const iso2 = dz ? dz.iso2 : cut(a.country_code, 2).toUpperCase();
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
  if (!m || item.provider !== 'photon' || hasCyrillic(item.name) && !item.wiki) return item;
  try {
    // не дольше 3,5 с вместе с очередью Nominatim: строка не должна «висеть» после нажатия — иначе кажется, что добавление не работает
    const [r] = await Promise.race([nomQueue('lookup', { osm_ids: m[1] + m[2] }, signal, 3500), sleep(3500, signal).then(() => [])]);
    if (!r) return item;
    // у места нет русского названия (стадион «Bernabéu»), но город и страна по-русски есть — берём хотя бы их
    if (!hasCyrillic(r.name)) return hasCyrillic(r.city || '') ? { ...item, sub: r.sub || item.sub, city: item.kind === 'city' ? item.city : r.city } : item;
    return { ...item, name: item.kind === 'address' || item.wiki ? item.name : r.name, sub: r.sub || item.sub, city: item.kind === 'city' ? r.name : r.city || item.city, provider: 'photon+nominatim' };
  } catch (e) { if (isAbort(e)) throw e; return item; }   // не ответил — оставляем как есть
}

// ——————————————————————————— Википедия: статьи с координатами (MediaWiki API, без ключа, CORS через origin=*)
const WIKI_API = 'https://ru.wikipedia.org/w/api.php';
// тип статьи → категория в духе OSM (wiki:stadium): тогда работают placeWord и «стадион …» наверх (TYPES).
// Порядок важен: «зоопарк» раньше «парка», «амфитеатр» раньше «театра». Слово — с начала слова (\b в JS не знает кириллицу)
const W = (stems) => new RegExp('(^|[^а-яё])(' + stems + ')', 'i');
const WIKI_CAT = [[W('стадион|арен[аы]'), 'stadium'], [W('парк развлечений|диснейленд'), 'theme_park'], [W('зоопарк'), 'zoo'], [W('океанариум|аквариум'), 'aquarium'],
  [W('амфитеатр'), 'amphitheatre'], [W('музе'), 'museum'], [W('галере'), 'gallery'], [W('собор'), 'cathedral'], [W('мечет'), 'mosque'], [W('синагог'), 'synagogue'],
  [W('монастыр|лавр[аы]'), 'monastery'], [W('храм|церк(овь|ви)|базилик|капелл|часовн|костёл|пагод'), 'church'],
  [W('кремл|крепост|форт(\\s|$)|цитадел'), 'fort'], [W('замок|замка'), 'castle'], [W('дворец|дворц'), 'palace'],
  [W('небоскр'), 'skyscraper'], [W('башн|телебашн'), 'tower'], [W('мост(\\s|$|а)'), 'bridge'], [W('площад'), 'square'],
  [W('театр|оперн'), 'theatre'], [W('вокзал'), 'train_station'], [W('аэропорт'), 'airport'], [W('пляж'), 'beach'], [W('рын(ок|ка)|базар'), 'marketplace'],
  [W('университет'), 'university'], [W('памятник|монумент|статуя|скульптур|мемориал|обелиск'), 'monument'],
  [W('водопад'), 'waterfall'], [W('вулкан'), 'volcano'], [W('озер|озёр'), 'lake'], [W('остров'), 'island'], [W('гора(\\s|$)|вершин|пик(\\s|$)'), 'peak'],
  [W('национальный парк|заповедник'), 'national_park'], [W('парк(\\s|$|а)'), 'park'], [W('сад(\\s|$|ы)'), 'garden'], [W('ботанический'), 'garden'],
  [W('отель|гостиниц'), 'hotel'], [W('достопримечательност|архитектурн|ансамбль|здание|сооружени'), 'attraction']];
const COORD_CAT = { airport: 'airport', railwaystation: 'train_station', mountain: 'peak', isle: 'island', waterbody: 'lake', landmark: 'attraction' };
// города, страны и регионы — дело OSM (у него есть «Город», «Страна» и флаг); из Википедии берём только места
const WIKI_SKIP_COORD = /^(city|country|adm[1-3]|state|continent|ocean|sea)/;
const WIKI_SKIP_DESC = /^(\S+\s+){0,2}(город|столица|государство|страна|деревня|село|посёлок|поселок|коммуна|муниципалитет|провинция|область|регион|район|округ|штат|графство|кантон|населённый|населенный|агломерация|мегаполис|административн\S*|историческ\S+ (область|регион)|фамилия|имя|персонаж|фильм|роман|песня|альбом|футбольный клуб)(\s|,|$)/i;
// v70, живая проверка: Photon не знает русских названий чужих городов — по «рим» он отдаёт деревни «Рим» в Украине и России,
// а Рима нет вовсе. Статья Википедии без уточнения в скобках, с названием ровно как набрано («Рим», «Нью-Йорк») и описанием
// «столица…/город…/мегаполис…» — это главный город с таким именем: отдаём его строкой «Город» (тип координат city/adm или без типа —
// у «Токио» его нет). «Париж (Техас)», «Нью-Йорк (штат)», «Дубай (эмират)» не подходят — у них уточнение.
const WIKI_CITY_DESC = /^(\S+\s+){0,2}(город|столица|мегаполис)/i;
const WIKI_CITY_COORD = /^(city|adm[1-3]|$)/;
const wikiCat = (s) => { for (const [re, v] of WIKI_CAT) if (s && re.test(s)) return v; return ''; };
// «столица…» / «стадион…» — с большой буквы, коротко: подпись строки вместо «Место»
const shortDesc = (d) => { const t = cut(String(d || '').split(/[,;(]/)[0], 40); return t.length > 2 && t.length < 40 ? t[0].toUpperCase() + t.slice(1) : ''; };
function fromWiki(pg, q) {
  const c = Array.isArray(pg?.coordinates) ? pg.coordinates.find(c => c.primary !== false) || pg.coordinates[0] : null;
  if (!c || (c.globe && c.globe !== 'earth') || pg.pageprops && 'disambiguation' in pg.pageprops) return null;
  const lat = num(c.lat), lon = num(c.lon);
  if (!okLL(lat, lon) || typeof pg.title !== 'string') return null;
  const ctype = String(c.type || '').toLowerCase(), desc = cut(pg.description, 200);
  // тип координат («landmark») надёжнее описания: «Мачу-Пикчу — город инков» — это место, а не город
  const m = /^(.*?)\s*\(([^)]*)\)$/.exec(pg.title);                   // «Сантьяго Бернабеу (стадион)» → имя + уточнение
  if (!m && q != null && ruPlain(pg.title) === ruPlain(q) && WIKI_CITY_DESC.test(desc) && WIKI_CITY_COORD.test(ctype)) {
    const name = cut(pg.title, 120);
    return { id: `wiki:${pg.pageid}`, provider: 'wikipedia', kind: 'city', name, sub: '', iso2: cut(c.country, 2).toUpperCase(), lat, lon,
      city: name, cat: 'wiki:city', wiki: pg.title, rank: num(pg.index) ?? 99 };
  }
  // живая проверка v68: у «Бурдж-Халифы» тип координат city — поэтому тип координат отсекает, только если ни уточнение,
  // ни описание не называют место (небоскрёб, башня, стадион…); описание «город…/столица…» отсекает всегда
  if (WIKI_SKIP_DESC.test(desc) || WIKI_SKIP_COORD.test(ctype) && !wikiCat(m ? m[2] : '') && !wikiCat(desc)) return null;
  const name = cut(m ? m[1] : pg.title, 120), qual = m ? m[2] : '';
  if (!name) return null;
  // v70: «архитектурная достопримечательность Парижа» — общее слово; тип из названия точнее («Эйфелева башня» → Башня)
  const dc = wikiCat(desc);
  const v = wikiCat(qual) || (dc !== 'attraction' && dc) || wikiCat(name) || dc || COORD_CAT[ctype.replace(/\(.*$/, '')] || '';
  return {
    id: `wiki:${pg.pageid}`, provider: 'wikipedia', kind: 'place', name, sub: '', iso2: cut(c.country, 2).toUpperCase(), lat, lon,
    cat: 'wiki:' + v, word: v ? undefined : shortDesc(desc) || undefined, wiki: pg.title, rank: num(pg.index) ?? 99,
  };
}
// живая проверка v68: «бернабэу» Википедия не находит (в статье «Бернабеу»). Если по запросу как есть пусто,
// второй запрос — с «э» внутри слова и «ё» → «е» («Эйфелева» в начале слова не трогаем; «Гуэль» находится и так)
const wikiQ = (q) => String(q).replace(/([а-яё])э/gi, '$1е').replace(/ё/g, 'е').replace(/Ё/g, 'Е');
async function wikiOnce(q, signal, timeout) {
  const u = new URL(WIKI_API);
  u.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', generator: 'search', gsrsearch: q,
    gsrnamespace: '0', gsrlimit: '10', prop: 'coordinates|description|pageprops', ppprop: 'disambiguation', coprop: 'type|country|globe', colimit: 'max' });
  const j = await getJSON(u, signal, timeout);
  return Array.isArray(j?.query?.pages) ? j.query.pages : Object.values(j?.query?.pages || {});   // formatversion 2 — массив, 1 — объект
}
async function wikipedia(q, { signal, timeout = 4000 } = {}) {
  // живая проверка: по «стадион бернабэу» Википедия отдаёт другие стадионы, а сам — только по «бернабеу». Поэтому
  // при «э» внутри слова или «ё» спрашиваем оба написания сразу; статьи второго — первыми, дубли по pageid убираем
  const q2 = wikiQ(q);
  const [a, b] = await Promise.all([wikiOnce(q, signal, timeout), q2 !== q ? wikiOnce(q2, signal, timeout).catch(e => { if (isAbort(e)) throw e; return []; }) : []]);
  // v70, живая проверка: «парк гуель» Википедия понимает как «Сад Таро» — первым идёт тот список, чья первая статья
  // содержит слово запроса («Парк Гуэль»); если оба или ни один — как раньше, сначала «е»-написание («Бернабеу»)
  const qw = ruPlain(q).split(/[\s-]+/).filter(w => w.length >= 3 && !TYPES[w]);
  const topHit = (list) => { const t = list.find(p => num(p.index) === 1); return !!t && qw.some(w => ruPlain(t.title).includes(w)); };
  const order = topHit(a) && !topHit(b) ? [[a, 0], [b, a.length ? 0.5 : 0]] : [[b, 0], [a, b.length ? 0.5 : 0]];
  const seen = new Set(), pages = [];
  for (const [list, off] of order) for (const pg of list) if (!seen.has(pg.pageid)) { seen.add(pg.pageid); pages.push({ ...pg, index: (num(pg.index) ?? 99) + off }); }
  return pages.map(pg => fromWiki(pg, q)).filter(Boolean).sort((x, y) => x.rank - y.rank);
}
// Википедия — дополнение: ошибка, таймаут, офлайн → пустой список (отмену пробрасываем). Короткие запросы не шлём.
async function wikiSafe(q, opts) {
  if (q.length < 3) return [];
  try { return await wikipedia(q, opts); } catch (e) { if (isAbort(e)) throw e; return []; }
}
// OSM уже ответил — Википедию ждём не дольше 1,2 с, чтобы она не задерживала выдачу
const WIKI_LATE = 1200;
function lateWiki(wp, signal) {
  const late = sleep(WIKI_LATE, signal).then(() => []);
  late.catch(() => { }); wp.catch(() => { });
  return Promise.race([wp, late]);
}
// одинаковые слова («bernabeu» ~ «Бернабеу»): сравниваем латиницей первые 5 букв слов длиной от 4
const words4 = (s) => plain(toLatin(s)).split(/[^a-z0-9]+/).filter(t => t.length >= 4).map(t => t.slice(0, 5));
const similar = (a, b) => { const B = new Set(words4(b)); return words4(a).some(t => B.has(t)); };
// v68: слить ответы OSM и Википедии. Дубль — ближе ~300 м и похожее название (или тот же тип, или почти та же точка):
// остаётся строка OSM (её id, адрес, город), но с русским названием из Википедии. Порядок: точное совпадение города/страны —
// первым; запрос со словом-типом («стадион …») — Википедия выше остального; иначе Википедия, начинающаяся с набранного, —
// после точных совпадений, прочая — в конце.
function mergeWiki(osm, wiki, q, hasType, country) {
  if (!wiki.length) return osm;
  const ql = plain(q), qw = ql.split(/[\s-]+/).filter(t => t.length >= 3);
  const score = (r) => qw.filter(t => plain(r.name).includes(t)).length;
  // «своя» строка: начинается с набранного, или в ней все слова запроса, или это первая статья поиска Википедии
  const lead = (r) => plain(r.name).startsWith(ql) || qw.length > 0 && score(r) === qw.length || r.wtop;
  const top = wiki[0]?.rank === 1 ? wiki[0] : null;
  const out = osm.slice(), rest = [];
  // v70: один объект OSM приходит дважды (Nominatim и Photon) — правка Википедии ложится на обе строки, иначе вторая статья
  // («Чамартин», снесённый стадион на том же месте) переименовывала другую копию, и после dedupe оставалась она
  const patch = (i, f) => { const id = out[i].id; out.forEach((o, j) => { if (j === i || o.id === id && !o.wiki) out[j] = f(o); }); };
  for (const w of wiki) {
    if (w.kind === 'city') {
      // v70: город из Википедии («Рим»). Тот же город уже есть в OSM (≤ 30 км, похожее название) — оставляем строку OSM
      // (у неё id, регион и русское название по нажатию), иначе — отдельная строка «Город»
      let best = -1, bd = Infinity;
      out.forEach((o, i) => { const d = km(o, w); if (o.kind === 'city' && !o.wiki && d < 30 && d < bd && (similar(w.name, o.name) || plain(w.name) === plain(o.name))) { bd = d; best = i; } });
      if (best >= 0) patch(best, (o) => ({ ...o, name: plain(o.name) === ql ? o.name : w.name, wiki: w.wiki }));
      else rest.push(w);
      continue;
    }
    let best = -1, bd = Infinity;
    out.forEach((o, i) => {
      if (o.kind === 'country' || o.kind === 'city' || o.wiki) return;
      const d = km(o, w), sim = similar(w.name, o.name) || plain(w.name) === plain(o.name);
      const same = sim && d < 0.3 || plain(w.name) === plain(o.name) && d < 1 || d < 0.3 && w.cat !== 'wiki:' && (o.cat || '').endsWith(':' + w.cat.slice(5)) || d < 0.08 && o.kind === 'place';
      if (same && d < bd) { bd = d; best = i; }
    });
    // оба названия русские — берём то, что ближе к набранному («Храм Василия Блаженного», а не «Покровский собор»);
    // v70: поровну — название статьи («Парк Гуэль», а не «Парк Гуэля»; «Камп Ноу», а не «Спотифа́й Камп Ноу»)
    if (best >= 0) patch(best, (o) => ({ ...o, name: hasCyrillic(o.name) && score(o) > score(w) ? o.name : w.name, wiki: w.wiki, wtop: w === top || undefined,
      // у OSM тип общий («Достопримечательность») — берём точнее из Википедии («Амфитеатр»)
      ...(/^(Место|Достопримечательность)$/.test(placeWord(o.cat)) ? (w.cat !== 'wiki:' && w.cat !== 'wiki:attraction' ? { cat: w.cat } : { word: o.word || w.word }) : {}) }));
    // то же название рядом уже есть («Лужники» — местность и стадион) — второй строкой не нужна
    else if (!out.concat(rest).some(o => plain(o.name) === plain(w.name) && km(o, w) < 2)) { if (w === top) w.wtop = true; rest.push(w); }
  }
  // подпись: город — ближайший город из ответов OSM (≤ 30 км) или город соседнего места (≤ 3 км), страна — по контуру (geo.locate)
  for (const w of rest) {
    const city = w.kind === 'city' ? '' : out.filter(o => o.kind === 'city' && km(o, w) < 30).sort((a, b) => km(a, w) - km(b, w))[0]?.name ||
      out.find(o => o.city && o.kind !== 'city' && km(o, w) < 3 && (hasCyrillic(o.city) || !out.some(x => x.city && hasCyrillic(x.city) && km(x, w) < 3)))?.city;
    let loc = null;
    try { loc = geo.locate ? geo.locate(w.lat, w.lon, w.iso2) : null; } catch { }
    if (loc?.iso2) w.iso2 = loc.iso2;
    if (w.kind === 'city') { w.sub = loc?.country || ''; continue; }
    w.city = city || undefined;
    w.sub = [city, loc?.country].filter(Boolean).join(', ');
  }
  // «Добавить город» в выбранной стране: город из Википедии в другой стране не нужен
  const cc = (country || '').toUpperCase();
  const wcity = rest.filter(w => w.kind === 'city' && (!cc || w.iso2 === cc));
  const places = rest.filter(w => w.kind !== 'city');
  const exact = [...wcity, ...out.filter(o => (o.kind === 'city' || o.kind === 'country') && plain(o.name) === ql)];
  const others = out.filter(o => !exact.includes(o));
  if (hasType) return [...exact, ...places, ...others];
  // свои строки OSM (в т.ч. подтверждённые Википедией) — раньше своих строк Википедии: «Колизей» в Риме выше кинотеатра «Колизей»
  return [...exact, ...others.filter(lead), ...places.filter(lead), ...others.filter(o => !lead(o)), ...places.filter(w => !lead(w))];
}

// убираем дубли: одинаковый объект OSM или то же название в той же точке
function dedupe(list) {
  const seen = new Map(), out = [];
  for (const r of list) {
    const k1 = r.id, k2 = r.kind + '|' + r.name.toLowerCase() + '|' + Math.round(r.lat * 50) + '|' + Math.round(r.lon * 50);
    const at = seen.has(k1) ? seen.get(k1) : seen.get(k2);
    if (at != null) {
      // v70, живая проверка: «Колизей» — улица и сам амфитеатр в одной клетке; Википедия подтвердила амфитеатр, а дубль
      // съедал его и оставлял улицу. Остаётся подтверждённая Википедией строка (и не улица), на месте первой
      const o = out[at];
      if (r.wiki && !o.wiki || !!r.wiki === !!o.wiki && STREETS.test(o.cat || '') && !STREETS.test(r.cat || '') && o.kind === r.kind) out[at] = r;
      seen.set(k1, at); seen.set(k2, at);
      continue;
    }
    seen.set(k1, out.length); seen.set(k2, out.length); out.push(r);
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
    attribution: 'Поиск\u00A0— © OpenStreetMap, Photon, Википедия',
    // v68: Photon и Википедия — параллельно; одна из них не ответила — показываем другую
    async suggest(q, { near, country, signal }) {
      const wp = wikiSafe(q, { signal, timeout: 3000 });
      const [a] = await Promise.allSettled([photonSuggest(q, { near, signal })]);
      const [b] = await Promise.allSettled([a.status === 'fulfilled' ? lateWiki(wp, signal) : wp]);
      for (const r of [a, b]) if (r.status === 'rejected' && isAbort(r.reason)) throw r.reason;
      if (a.status === 'rejected' && !b.value?.length) throw a.reason;
      return mergeWiki(a.value || [], b.value || [], q, !!typeWord(q), country);
    },
    // v44: Nominatim не знает русских названий многих мест («Сантьяго Бернабэу» → пусто),
    // поэтому по Enter ищем и там, и в подсказках Photon (с латиницей) — что нашлось при наборе, не пропадёт. v68: и в Википедии.
    async search(q, { country, near, signal }) {
      const wp = wikiSafe(q, { signal });
      const [a, b] = await Promise.allSettled([nominatim(q, { country, signal }), photonSuggest(q, { near, signal })]);
      const [c] = await Promise.allSettled([a.status === 'fulfilled' || b.status === 'fulfilled' ? lateWiki(wp, signal) : wp]);
      for (const r of [a, b, c]) if (r.status === 'rejected' && isAbort(r.reason)) throw r.reason;
      if (a.status === 'rejected' && b.status === 'rejected' && !c.value?.length) throw a.reason;
      return mergeWiki([...(a.value || []), ...(b.value || [])], c.value || [], q, !!typeWord(q), country);
    },
    // координаты уже в подсказке; Photon не знает русских названий — уточняем у Nominatim
    resolve(item, { signal }) { return russianName(item, signal); },
  },
};

// Photon + запасной запрос латиницей
async function photonSuggest(q, { near, signal }) {
  let res = await photon(q, { near, signal });
  // Photon ищет только по местным, английским, немецким и французским названиям — русского «Рим» он не знает.
  // Если среди ответов нет ничего, что начинается с набранного, добавим запрос латиницей («Лиссабон» → lissabon = нем. Lissabon)
  const lq = q.toLowerCase();
  if (hasCyrillic(q) && q.length >= 3 && (res.length < 4 || !res.some(r => r.name.toLowerCase().startsWith(lq)))) {
    try {
      let lat = await photon(toLatin(q), { near, signal });
      // v61: «стадион бернабэу» → stadion → Photon цепляет «Station…» по всему миру. Если есть ответы со «своим» словом
      // (самое длинное из набранных, «bernabeu»), показываем только их — без «Gas Station» и «Station de lavage»
      const key = toLatin(q).split(/\s+/).sort((a, b) => b.length - a.length)[0] || '';
      // v70: транслит «familiya» против «Família» — «ия/ья/й» сравниваем как «i»
      const loose = (s) => s.replace(/iy|y/g, 'i');
      const withKey = (list) => list.filter(r => loose(plain(r.name + ' ' + (r.sub || ''))).includes(loose(key)));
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
}

export const geo = {
  order: ['osm'],
  // v68: страна по точке (для мест из Википедии): (lat, lon, iso2-подсказка) → { iso2, country } | null. Задаёт app.js (контуры стран)
  locate: null,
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
      try { return relevant(typeFirst(sortNear(dedupe(await p[method](q, opts || {})), opts), q), q); }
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
  башня: /:tower$/, монастырь: /:monastery$/, небоскрёб: /:skyscraper$/, крепость: /:(fort|castle)$/, кремль: /:(fort|castle)$/, дворец: /:palace$/,
  университет: /:university$/, памятник: /:(monument|memorial)$/, отель: /:(hotel|hostel|guest_house)$/, ресторан: /:(restaurant|fast_food)$/, кафе: /:cafe$/ };
const typeWord = (q) => { const words = String(q).toLowerCase().split(/\s+/); return Object.keys(TYPES).find(w => words.includes(w)); };
function typeFirst(list, q) {
  const tw = typeWord(q);
  return tw ? [...list].sort((a, b) => TYPES[tw].test(b.cat || '') - TYPES[tw].test(a.cat || '')) : list;
}
// v68, живая проверка: последний шаг — «похоже ли название на набранное». Слова запроса без слов-типов («стадион»…),
// «э»/«ё» → «е», латиница через toLatin. Все слова в названии — 2, часть — 1; статья Википедии с совпадением +0,5
// («Колизей» в Риме выше кинотеатров «Колизей»), нужный тип +0,3. Статьи Википедии без совпадения выкидываем
// («стадион бернабэу» → не «Висенте Кальдерон»). Точный город/страна — первым, как и раньше.
const ruPlain = (s) => plain(s).replace(/э/g, 'е');
function relevant(list, q) {
  const tw = typeWord(q), ql = ruPlain(q);
  const words = ql.split(/[\s-]+/).filter(w => w.length >= 3 && !TYPES[w]);
  if (!words.length) return list;
  const hit = (name, w) => { const n = ruPlain(name); return n.includes(w) || w.length >= 5 && n.includes(w.slice(0, -1)) || n.includes(plain(toLatin(w))); };
  // v70: первая статья Википедии — место ровно с таким названием («Лувр», «Красная площадь») — тогда тёзки-города и деревни
  // («Лувр» под Парижем, деревни «Красная Площадь») не перехватывают первую строку
  const wplace = list.some(r => r.wtop && r.kind === 'place' && ruPlain(r.name) === ql);
  const score = (r) => {
    // город, подтверждённый Википедией («Рим» в Италии), — выше тёзок, даже если они в своей стране
    if ((r.kind === 'city' || r.kind === 'country') && ruPlain(r.name) === ql) return wplace ? 2.4 : 9 + (r.wiki ? 0.5 : 0);
    const n = words.filter(w => hit(r.name, w)).length;
    // первая статья поиска Википедии («нотр-дам» → «Собор Парижской Богоматери») — как полное совпадение и чуть выше
    const base = n === words.length || r.wtop ? 2 : n ? 1 : 0;
    return base + (base === 2 && (r.wiki || r.provider === 'wikipedia') ? 0.5 : 0) + (r.wtop ? 0.2 : 0) + (tw && TYPES[tw].test(r.cat || '') ? 0.3 : 0);
  };
  return list.map((r, i) => ({ r, i, s: score(r) })).filter(x => x.s >= 1 || x.r.provider !== 'wikipedia')
    .sort((a, b) => b.s - a.s || a.i - b.i).map(x => x.r);
}
// v63: тип места по-русски — по категории OSM (osm_key:osm_value): «Bernabéu · Стадион · Мадрид», а не «· Место ·»
const PLACE_WORD = { stadium: 'Стадион', museum: 'Музей', gallery: 'Галерея', park: 'Парк', garden: 'Сад', national_park: 'Парк',
  place_of_worship: 'Храм', church: 'Храм', chapel: 'Храм', temple: 'Храм', mosque: 'Мечеть', synagogue: 'Синагога', cathedral: 'Собор',
  castle: 'Замок', fort: 'Крепость', palace: 'Дворец', monument: 'Памятник', memorial: 'Памятник', attraction: 'Достопримечательность', viewpoint: 'Смотровая площадка',
  beach: 'Пляж', beach_resort: 'Пляж', theatre: 'Театр', train_station: 'Вокзал', station: 'Станция', halt: 'Станция', aerodrome: 'Аэропорт', airport: 'Аэропорт', terminal: 'Аэропорт',
  restaurant: 'Ресторан', fast_food: 'Ресторан', cafe: 'Кафе', bar: 'Бар', pub: 'Бар', biergarten: 'Бар', hotel: 'Отель', hostel: 'Хостел', guest_house: 'Отель',
  square: 'Площадь', bridge: 'Мост', zoo: 'Зоопарк', aquarium: 'Аквариум', theme_park: 'Парк развлечений', marketplace: 'Рынок', university: 'Университет',
  amphitheatre: 'Амфитеатр', monastery: 'Монастырь', skyscraper: 'Небоскрёб', tower: 'Башня',
  peak: 'Вершина', volcano: 'Вулкан', lake: 'Озеро', island: 'Остров', waterfall: 'Водопад' };
const STREETS = /^highway:(residential|living_street|pedestrian|primary|secondary|tertiary|unclassified|service|footway)$|^place:street$/;
// fallback — короткое описание из Википедии, если тип по категории не понять
export function placeWord(cat, fallback) {
  const c = String(cat || '');
  if (STREETS.test(c)) return 'Улица';
  return PLACE_WORD[c.split(':')[1]] || fallback || 'Место';
}
// своя страна — выше; остальное в порядке провайдера
function sortNear(list, opts) {
  const cc = (opts?.prefer || opts?.country || '').toUpperCase();
  return cc ? [...list].sort((a, b) => (b.iso2 === cc) - (a.iso2 === cc)) : list;
}
