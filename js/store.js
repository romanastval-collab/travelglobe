// Данные: путешествия в localStorage (формат совместим с travel-data.json из iOS-версии), фото в IndexedDB.
const KEY = 'moy-globus-data-v1';
const UNDO_KEY = 'world-undo-v1';   // до v72: данные до последнего восстановления; теперь только удаляем
// v100: снимок данных до переноса «Жил» в историю домов (один раз, на случай отката; «Удалить все данные» стирает и его)
export const PRE_HOMES_KEY = 'world-pre-homes-backup';

export const CONTINENTS = {
  europe: 'Европа', asia: 'Азия', africa: 'Африка',
  northAmerica: 'Северная Америка', southAmerica: 'Южная Америка', oceania: 'Океания', antarctica: 'Антарктида',
};
// v221 (Роман: «Россия, Турция, Армения, Казахстан, Грузия и Азербайджан — только Европа, и никак иначе»): каждая страна — ровно
// в одной части света, без двойного счёта по городам (v72–v220 Россия восточнее Урала, азиатская Турция, Синай и западный Казахстан
// засчитывались ещё и второй части света — сумма по частям света была больше числа стран). Каталог ставит Казахстан в Азию — правим здесь.
// Кипр (Европа), Египет (Африка), Индонезия, Восточный Тимор (Азия), Панама (Северная Америка), Папуа — Новая Гвинея (Океания) — как в каталоге
export const MAIN_CONT = { RU: 'europe', TR: 'europe', AM: 'europe', KZ: 'europe', GE: 'europe', AZ: 'europe' };
// часть света страны — одна (Set оставлен для совместимости вызовов)
export function countryContinents(c) { return new Set(c && c.continent ? [c.continent] : []); }
// v100 (решение Романа): у страны два статуса — «Был» и «Хочу». Где жил — история домов в Профиле (data.homes);
// страна, где был дом, всегда «Был» (Store.ensureHomeCountries)
export const STATUS = {
  visited: { title: 'Были', color: '#D97706' },
  wish: { title: 'Хотим', color: '#5BC0DE' },
};
// v67: приложение личное — всегда «я». Пол: «Был / Хочу» или «Была / Хочу»; не указан — как мужской
export function applyGender(g) {
  STATUS.visited.title = g === 'f' ? 'Была' : 'Был';
  STATUS.wish.title = 'Хочу';
}
// ——— v100: история домов. data.homes = [{ id, city, iso2, lat, lon, from: год|null, to: год | null (живу сейчас) | нет поля (год
// не известен) }]. Нынешний дом — ровно одна запись с to === null; data.home = { name, lat, lon } — его копия для старого кода и копий
export const homeIsNow = (x) => !!x && x.to === null;
const nowY = () => new Date().getFullYear();
// ——— v105: даты с гибкой точностью — год обязателен, месяц и день по желанию, «примерно» (≈). Дата — { y, m?, d?, a? }.
// В домах хранится плоско и обратно совместимо: from / to — по-прежнему год (число; везде, где нужны годы, — он),
// рядом необязательные fromM, fromD, fromA / toM, toD, toA. Старые записи (только годы) читаются как есть, перенос не нужен.
// v316 (Роман: «дата рождения не нужна»): data.birth больше нет; в старых данных и копиях поле игнорируется (normalize его не берёт)
export const MON_N = ['янв.', 'февр.', 'март', 'апр.', 'май', 'июнь', 'июль', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'];
export const MON_G = ['янв.', 'февр.', 'марта', 'апр.', 'мая', 'июня', 'июля', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'];
export const MON_FULL = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
export const daysIn = (y, m) => new Date(y || 2000, m, 0).getDate();
const intIn = (v, a, b) => { const n = typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? +v : NaN; return Number.isInteger(n) && n >= a && n <= b ? n : null; };
export function pdate(y, m, d, a) {
  y = intIn(y, 1901, 2099); if (y == null) return null;
  const o = { y }; m = intIn(m, 1, 12);
  if (m) { o.m = m; d = intIn(d, 1, daysIn(y, m)); if (d) o.d = d; }
  if (a === true) o.a = true;
  return o;
}
// «2005», «сент. 2005», «12 сент. 2005», «≈2005»
export function fmtPDate(p) {
  if (!p) return '';
  const s = p.m ? (p.d ? `${p.d}\u00A0${MON_G[p.m - 1]}\u00A0${p.y}` : `${MON_N[p.m - 1]}\u00A0${p.y}`) : String(p.y);
  return (p.a ? '≈' : '') + s;
}
// сравнение с учётом точности: месяц и день сравниваются, только если указаны у обеих дат
export const pdateCmp = (a, b) => a.y - b.y || (a.m && b.m ? a.m - b.m || (a.d && b.d ? a.d - b.d : 0) : 0);
export const homeFrom = (x) => x && x.from != null ? pdate(x.from, x.fromM, x.fromD, x.fromA) : null;
export const homeTo = (x) => x && x.to != null ? pdate(x.to, x.toM, x.toD, x.toA) : null;
// поля точности дома из даты: { fromM, fromD, fromA } / { toM, toD, toA } — только заданные
export const precFields = (p, pre) => { const o = {}; if (p && p.m) o[pre + 'M'] = p.m; if (p && p.m && p.d) o[pre + 'D'] = p.d; if (p && p.a) o[pre + 'A'] = true; return o; };
// годы дома: «с [год]» (сейчас), «[год]–[год]», «[год]», «до [год]», '' — не указаны.
// v105: с месяцем или «примерно» — «сент. [год] — июнь [год]», «с ≈[год]»
export function homeYears(x) {
  if (!x) return '';
  const f = homeFrom(x), t = homeTo(x);
  if (homeIsNow(x)) return f ? `с\u00A0${fmtPDate(f)}` : '';
  const fine = !!((f && (f.m || f.a)) || (t && (t.m || t.a)));
  if (f && t) {
    if (!fine) return f.y === t.y ? String(f.y) : `${f.y}–${t.y}`;
    const a = fmtPDate(f), b = fmtPDate(t);
    return a === b ? a : `${a}\u00A0— ${b}`;
  }
  if (f) return `с\u00A0${fmtPDate(f)}`;
  return t ? `до\u00A0${fmtPDate(t)}` : '';
}
// годы, которые дом покрывает (для «путешествую с» и «Рекордов»: годы жизни — не поездки). Нынешний дом без года — все годы
export const homeCovers = (x, y) => homeIsNow(x) ? (x.from == null || y >= x.from) : x.from != null && y >= x.from && y <= (x.to ?? x.from);
// v60: иконки переехали в navicons.js (один набор, сетка 28)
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

// Profile geography is derived. Never materialize visits when a home is saved.
const placeName = x => String(x.name || x.city || '').trim().toLowerCase().replaceAll('ё','е');
function cityUnion(c,data) {
  const towns=c.cities.filter(x=>!isTransit(x));
  for(const a of [...(data.homes||[]),data.born]) {
    if(!a?.iso2 || c.iso2!==a.iso2)continue;
    if(!towns.some(x=>placeName(x)===placeName(a)&&distanceKm(x,a)<20))
      towns.push({name:a.city,lat:a.lat,lon:a.lon,years:[],profileOnly:true});
  }
  return towns;
}
export class Store {
  // opts.pickCity(c) → { name, lat, lon } — город дома для страны «Жил» при переносе (главный город, иначе столица);
  // opts.capitals — iso2 → [широта, долгота]: страна нынешнего дома, если рядом нет своих городов
  constructor(catalog, opts = {}) {
    this.opts = opts;
    this.catalog = catalog.map(([iso2, id, name, continent, region, un]) => ({ iso2, id, name, continent: MAIN_CONT[iso2] || continent, region, un }));
    this.byId = new Map(this.catalog.map(c => [c.id, c]));
    this.byIso = new Map(this.catalog.map(c => [c.iso2, c]));
    // v72: знаменатель — весь каталог (территории — тоже страны); v221: каждая страна — в одной части света (сумма = каталог)
    this.continentTotals = {};
    for (const c of this.catalog) this.continentTotals[c.continent] = (this.continentTotals[c.continent] || 0) + 1;
    // Только для «Столиц N из 197» («Рекорды»): страны с признаком un в каталоге (data/catalog.json, 6-е поле) — ровно 197
    // (193 ООН + Ватикан, Палестина, Косово, Тайвань); у территорий (Гренландия, Гонконг, Пуэрто-Рико…) un: false.
    // v323 (Роман: «Гренландия считаем страной»): к «% мира» это больше НЕ относится — у него свой знаменатель, весь каталог (world())
    this.capitalsTotal = this.catalog.filter(c => c.un === true).length;
    this.listeners = new Set();
    this.data = this.load();
    // v318 (Роман: «Нет места — откатывать изменение»): saved — данные, которые точно будут после перезапуска (строка JSON).
    // Запись не удалась — данные в памяти возвращаются к ним (Store.commit), экран перерисовывается.
    // Перенос старых данных при запуске не записался — saved — то, что реально лежит в хранилище (сырой raw из load)
    this.saved = this.rawSaved ?? JSON.stringify(this.data); delete this.rawSaved;
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        try {
          const d = this.canon(normalize(JSON.parse(raw)));
          // v100: перенос «Жил» в историю домов — один раз; перед ним снимок прежних данных (world-pre-homes-backup)
          const mh = this.migrateHomes(d, raw), mn = migrateNotes(d);
          // v318: перенос не записался (нет места) — «последнее записанное» (saved) — прежняя строка raw, она и прочитается при перезапуске
          if (mh || mn) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { console.warn(e); this.rawSaved = raw; } }
          return d;
        }
        catch (e) {
          // Данные не прочитались: не теряем их — откладываем сырую строку отдельно и предупреждаем.
          // v72: если отложить не удалось (обычно — нет места), ничего не пишем поверх, пока данные не заменит копия
          console.warn(e);
          try { localStorage.setItem(KEY + '-corrupt-' + new Date().toISOString().slice(0, 10), raw); } catch { this.readOnly = true; }
          this.loadError = true;
        }
      }
    } catch (e) { console.warn(e); }
    // новый пользователь: дома нет, пока сам не укажет (раньше подставлялся город по умолчанию)
    return { home: null, homes: [], ownerName: null, countries: [] };
  }
  // v72: название, континент, регион и признак территории — всегда из каталога, а не из файла или старых данных
  canon(d) {
    for (const c of d.countries) { const k = this.byId.get(c.id); if (k) Object.assign(c, { iso2: k.iso2, name: k.name, continent: k.continent, region: k.region, un: k.un }); }
    for (const x of d.homes || []) if (x.iso2 && !this.byIso.has(x.iso2)) x.iso2 = '';
    if (d.born && d.born.iso2 && !this.byIso.has(d.born.iso2)) d.born.iso2 = '';
    return d;
  }
  // ——— v100: перенос статуса «Жил» в историю домов. Идемпотентно: второй запуск ничего не меняет.
  // Страна «Жил» → «Был» + запись дома: город — нынешний дом (если это страна дома и период не закончен), иначе город периода
  // (lived.city), иначе главный город страны, иначе столица; годы — из периода «жил», иначе из годов страны.
  // Нынешний data.home без такой страны — запись «сейчас» (год — из периода «жил» его страны, если есть).
  // raw — прежняя строка из localStorage: сохраняется снимком один раз (при восстановлении копии снимка нет: файл и есть копия)
  migrateHomes(d, raw) {
    if (!Array.isArray(d.homes)) d.homes = [];
    const need = d.countries.some(c => c.status === 'lived' || c.lived) || (!!d.home && !d.homes.some(homeIsNow));
    let changed = false;
    if (need) {
      if (raw != null) { try { if (localStorage.getItem(PRE_HOMES_KEY) == null) localStorage.setItem(PRE_HOMES_KEY, raw); } catch (e) { console.warn('pre-homes backup', e); } }
      const cur = d.home, curIso = cur ? this.isoAt(cur, d) : '';
      let hasNow = d.homes.some(homeIsNow), curFrom = null;
      const pick = (c) => (this.opts.pickCity && this.opts.pickCity(c)) || c.cities[0] || null;
      for (const c of d.countries) {
        const l = c.lived;
        if (c.status === 'lived') {
          const ys = uniq([...(c.years || []), ...c.cities.flatMap(x => x.years || [])]);
          const nowish = l ? l.to == null : false;
          const from = l ? l.from : (ys[0] ?? null);
          const isCur = !hasNow && (cur ? c.iso2 === curIso && (nowish || !l) : nowish);
          if (isCur && cur) { d.homes.push({ id: uuid(), city: cur.name, iso2: c.iso2, lat: cur.lat, lon: cur.lon, from, to: null }); hasNow = true; }
          else {
            const x = (l && l.city && c.cities.find(x => x.name === l.city)) || pick(c);
            if (x) {
              const to = isCur ? null : l ? (l.to ?? undefined) : (ys.length > 1 ? ys[ys.length - 1] : undefined);
              d.homes.push({ id: uuid(), city: String(x.name).slice(0, 80), iso2: c.iso2, lat: x.lat, lon: x.lon, from, ...(to === undefined ? {} : { to }) });
              if (isCur) hasNow = true;
            }
          }
          c.status = 'visited';
        } else if (l && l.to == null && cur && c.iso2 === curIso) curFrom = l.from;   // прежний период «жил» страны дома (статус уже сменили)
        delete c.lived;
      }
      if (cur && !d.homes.some(homeIsNow)) d.homes.push({ id: uuid(), city: cur.name, iso2: curIso, lat: cur.lat, lon: cur.lon, from: curFrom, to: null });
      changed = true;
    }
    if (this.ensureHomeCountries(d)) changed = true;
    const h0 = JSON.stringify(d.home ?? null); syncHomeField(d);
    return changed || JSON.stringify(d.home ?? null) !== h0;
  }
  // страна каждого дома — «Был»: нет в списке — добавляется, «Хочу» — становится «Был» (в подсчёте и на глобусе)
  // v105: страна рождения — тоже «Был» (как страна дома)
  ensureHomeCountries(d = this.data) {
    let n = 0;
    for (const x of [...(d.homes || []), ...(d.born ? [d.born] : [])]) {
      const k = x.iso2 && this.byIso.get(x.iso2); if (!k) continue;
      const c = d.countries.find(c => c.id === k.id);
      if (!c) { d.countries.push({ id: k.id, iso2: k.iso2, name: k.name, continent: k.continent, region: k.region, un: k.un, status: 'visited', years: [], cities: [], places: [] }); n++; }
      else if (c.status !== 'visited') { c.status = 'visited'; n++; }
      if (c && c.transit) { delete c.transit; n++; }   // v102: страна дома (v105: и рождения) — не транзит
    }
    return n > 0;
  }
  // страна точки: свой город ближе 30 км, иначе столица ближе 150 км (data/capitals.json); не нашли — ''
  isoAt(pt, d = this.data) {
    if (!pt) return '';
    let best = null, bd = 30;
    for (const c of d.countries) for (const x of c.cities) { const k = distanceKm(x, pt); if (k < bd) { bd = k; best = c; } }
    if (best) return best.iso2 || '';
    // v158 (картограф): сначала контуры стран (opts.countryAt — из глобуса), столица — только запасной путь:
    // по ближайшей столице Мальмё попадал в Данию, Ницца — в Монако, Тель-Авив — в Палестину
    try { const id = this.opts.countryAt && this.opts.countryAt(pt.lon, pt.lat); const c = id && this.byId.get(id); if (c && c.iso2) return c.iso2; } catch { }
    let iso = '', cd = 150;
    for (const [k, v] of Object.entries(this.opts.capitals || {})) { if (!Array.isArray(v) || v.length !== 2) continue; const dd = distanceKm({ lat: v[0], lon: v[1] }, pt); if (dd < cd) { cd = dd; iso = k; } }
    return this.byIso.has(iso) ? iso : '';
  }
  // v211: quiet — без оповещения (заметка по ходу набора: страница под пальцем не перестраивается)
  // v318: возвращает true, если изменение записано; false — не записано, данные в памяти и на экране — как до изменения
  save(quiet = false) {
    if (this.readOnly) return this.commit(null, 'Изменение не сохранилось и отменено: прежние данные не прочитались, и Travel Lights их бережёт. Восстановите копию в Настройках или освободите место и откройте Travel Lights снова');
    migrateNotes(this.data);   // v212: страна из «Хочу» стала «Был» — места её городов тоже становятся заметками
    const ok = this.commit(JSON.stringify(this.data));
    if (ok && !quiet) this.emit();
    return ok;
  }
  // v318 (Роман: «Нет места — откатывать изменение»): единственная запись данных после изменения. Не записалось (нет места,
  // хранилище недоступно) — откат в памяти к последнему записанному (this.saved), перерисовка экрана и честное сообщение:
  // раньше ошибка показывалась, а изменение оставалось на экране и пропадало после перезапуска. Формат данных тот же
  commit(json, why) {
    if (json != null) {
      try { localStorage.setItem(KEY, json); this.saved = json; return true; }
      catch (e) {
        console.warn(e);
        const full = e && (e.name === 'QuotaExceededError' || e.code === 22 || /quota/i.test(e.message || ''));
        why = full ? 'Не сохранилось: на телефоне не хватает места, изменение отменено. Освободите место (лишние фото, видео, приложения) и повторите. Чтобы ничего не потерять, сохраните копию в Настройках'
          : 'Не сохранилось: хранилище телефона сейчас недоступно, изменение отменено. Закройте Travel Lights, откройте снова и повторите';
      }
    }
    // в память — то же, что прочитает load() при перезапуске (saved может быть ещё не перенесённой строкой — см. load)
    try { const d = this.canon(normalize(JSON.parse(this.saved))); this.migrateHomes(d); migrateNotes(d); this.data = d; } catch (e) { console.warn(e); }
    dispatchEvent(new CustomEvent('world-error', { detail: why }));
    this.emit();
    return false;
  }
  onChange(f) { this.listeners.add(f); }
  emit() { for (const f of this.listeners) f(); }

  // v72: «Вернуть как было» после восстановления убран (кнопки не было, а полная копия старых данных занимала место
  // и хранила то, что человек считал заменённым). Хвосты прошлых версий чистим при запуске.
  dropUndo() { try { localStorage.removeItem(UNDO_KEY); } catch { } }

  // v58: «Удалить все данные» — все ключи приложения в localStorage (данные, «вернуть как было», отложенные битые копии,
  // дата копии, настройки вида), затем пустые данные. Ничего личного на телефоне не остаётся.
  wipe() {
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('moy-globus') || k.startsWith('world-')) localStorage.removeItem(k); } catch (e) { console.warn(e); }
    this.replace({ countries: [] });
  }
  // Сначала пишем в localStorage, и только если удалось — меняем данные в памяти.
  replace(data) {
    const prev = this.data, next = this.canon(normalize(data));
    this.migrateHomes(next);   // v100: старая копия со статусом «Жил» — тот же перенос в историю домов
    migrateNotes(next);        // v212: старая копия с заметкой и местами города — те же заметки-плитки
    const json = JSON.stringify(next);
    try { localStorage.setItem(KEY, json); }
    catch (e) { throw new Error('Не хватает места для данных. Освободите место на телефоне и повторите'); }
    this.data = next; this.saved = json; this.readOnly = false; this.emit();   // v318: next — новое «последнее записанное»
    return prev;
  }

  get all() { return this.data.countries; }
  get countries() { return this.data.countries.filter(c => c.status !== 'wish'); }
  // v192 (Роман: «снова в Италию»): в «Хочу поехать» — страны «Хочу» и страны, где уже были, с отметкой «хочу снова» (again).
  // Статус такой страны не меняется («Был»): счёт стран, паспорт и «Путь» её видят как раньше
  get wishlist() { return this.data.countries.filter(c => c.status === 'wish' || c.again === true).sort(byName); }
  // v260: ghost — страна с шара, которой ещё нет в данных: её страница открывается как у своих (сначала поворот шара, потом
  // страница снизу), а в список и копию данных она не попадает, пока не нажали «Добавить»
  country(id) { return this.data.countries.find(c => c.id === id) || (this.ghost && this.ghost.id === id ? this.ghost : undefined); }
  ghostOf(cat) { return { id: cat.id, iso2: cat.iso2, name: cat.name, continent: cat.continent, region: cat.region, un: cat.un, status: 'new', ghost: true, years: [], cities: [], places: [] }; }

  // ——— мутации
  addCountry(cat, status = 'visited', years = []) {
    let c = this.data.countries.find(x => x.id === cat.id);   // v260: не ghost
    const g = this.ghost && this.ghost.id === cat.id ? this.ghost : null;
    if (g) this.ghost = null;
    if (!c) {
      c = { id: cat.id, iso2: cat.iso2, name: cat.name, continent: cat.continent, region: cat.region, un: cat.un, status, years: [...years], cities: [], places: [] };
      this.data.countries.push(c);
    } else {
      c.years = uniq([...c.years, ...years]);
    }
    // v318: не записалось — страны снова нет (откат); чужая страна остаётся открытой, как до нажатия
    if (!this.save()) { if (g) { this.ghost = g; this.emit(); } return null; }
    return c;
  }
  // много стран за раз (сетка флагов): статус «Были» (или «Хочу» из «Планов»), без годов; «Хочу» становится «Были»; одно сохранение
  addCountries(cats, status = 'visited') {
    let n = 0;
    for (const cat of cats) {
      const c = this.country(cat.id);
      if (!c) { this.data.countries.push({ id: cat.id, iso2: cat.iso2, name: cat.name, continent: cat.continent, region: cat.region, un: cat.un, status, years: [], cities: [], places: [] }); n++; }
      else if (status !== 'wish' && c.status === 'wish') { c.status = status; n++; }
      else if (status === 'wish' && c.status !== 'wish' && !c.again) { c.again = true; n++; }   // v192: страна, где были, — «хочу снова»
    }
    if (n && !this.save()) return 0;   // v318: не записалось — стран нет (откат), 0
    return n;
  }
  addCity(countryId, city, status = 'visited') {
    let c = this.country(countryId);
    if (!c) {
      const cat = this.byId.get(countryId);
      if (!cat) return null;
      c = this.addCountry(cat, status);
      if (!c) return null;   // v318: страна не записалась — город не добавляем
    }
    // v72: тот же город — только тёзка ближе 20 км; дальний тёзка (второй Портленд) — отдельный город с уточнением
    const ex = this.sameCity(c, city.name, city);
    let name = ex ? ex.name : this.freeName(c, city.name, city.hint);
    const trips = Array.isArray(city.trips) ? city.trips : [];
    const ys = [...(city.years || []), ...trips.map(t => t.y)];
    if (ex) { const prior=cityTrips(ex).filter(t=>ex.trips?.some(a=>a.y===t.y)||ys.includes(t.y)); ex.years = uniq([...(ex.years || []), ...ys]); if (trips.length) ex.trips = normTrips([...prior, ...trips]); }
    else c.cities.push({ name, lat: city.lat, lon: city.lon, note: city.note || undefined, years: uniq(ys), ...(trips.length ? { trips: normTrips(trips) } : {}), added: Date.now() });   // v176: added — для «Недавних» в «Добавить»
    return this.save()?name:null;
  }
  sameCity(c, name, pt) {
    const n = placeName({name});
    return (c && c.cities.find(x => placeName(x) === n && (!pt || !Number.isFinite(pt.lat) || distanceKm(x, pt) < 20))) || null;
  }
  // имя, которого ещё нет в стране: «Портленд» → «Портленд (Мэн)» → «Портленд (2)»
  freeName(c, name, hint) {
    const has = (n) => !!c && c.cities.some(x => x.name.toLowerCase() === n.toLowerCase());
    if (!has(name)) return name;
    const h = hint && hint.toLowerCase() !== name.toLowerCase() ? `${name} (${hint})`.slice(0, 80) : null;
    if (h && !has(h)) return h;
    for (let i = 2; ; i++) { const n = `${name.slice(0, 74)} (${i})`; if (!has(n)) return n; }
  }
  // Treat ambiguous nearby names conservatively. Never merge two different towns solely by proximity.
  // v100: страна, где был дом, всегда «Был» — в «Хочу» не переносится
  setStatus(id, status) { const c = this.country(id); if (c && !(status === 'wish' && (this.homesIn(id).length || this.bornIn(id)))) { c.status = status; if (status === 'wish') { delete c.transit; delete c.again; } return this.save(); } return false; }   // v318: false — не записалось или нельзя
  // v192: «Хочу снова» — только у страны, где были (статус не меняется); снять — убрать из планов только отметку
  setAgain(id, on) { const c = this.country(id); if (!c || c.status === 'wish') return false; if (on) c.again = true; else delete c.again; this.save(); return true; }
  // v102: «Только транзит» — только у страны «Был» и не у страны дома (там жил — это не пересадка)
  canTransit(id) { const c = this.country(id); return !!c && c.status === 'visited' && !this.homesIn(id).length && !this.bornIn(id); }
  setTransit(id, on) { const c = this.country(id); if (!c || (on && !this.canTransit(id))) return false; if (on) c.transit = true; else delete c.transit; this.save(); return true; }
  setCountryYears(id, years) { const c = this.country(id); if (c) { c.years = uniq(years); this.save(); } }
  setCityYears(id, name, years) { const x = this.city(id, name); if (x) { x.years = uniq(years); if (x.trips) { x.trips = x.trips.filter(t => x.years.includes(t.y)); if (!x.trips.length) delete x.trips; } this.save(); } }
  // v200: все поездки города разом (окно «Год и месяц»): years — ровно годы поездок
  // Link selected visits in a single atomic write. No dates are changed.
  linkVisits(selection, separate=false) {
    const next=new Map(), journey=separate?null:uuid();
    if(selection.length<(separate?1:2))return false;
    for(const {x,t} of selection) {
      if(!next.has(x))next.set(x,cityTrips(x));
      const a=next.get(x), i=a.findIndex(o=>tripKey(o)===tripKey(t));
      if(i===-1)return false;
      a[i]={...a[i],visit:a[i].visit||uuid()};
      if(journey)a[i].journey=journey;else delete a[i].journey;
    }
    for(const [x,a] of next)x.trips=a;
    return this.save();
  }
  setCityTrips(id, name, trips) {
    const x = this.city(id, name); if (!x) return;
    const ts = normTrips(trips.filter(t => t && Number.isInteger(t.y)));
    x.years = uniq(ts.map(t => t.y));
    if (ts.some(t => t.m || t.visit || t.journey)) x.trips = ts; else delete x.trips;   // только годы — прежний формат
    return this.save();
  }
  // ——— v212 (Роман): заметки города — несколько, каждая плиткой: { id, text, at } (at — когда создана, мс)
  notes(id, name) { const x = this.city(id, name); return x && Array.isArray(x.notes) ? x.notes : []; }
  addNote(id, name, text, quiet = false) {
    const x = this.city(id, name), t = String(text || '').trim().slice(0, NOTE_MAX); if (!x || !t) return null;
    const n = { id: uuid(), text: t, at: Date.now() };
    (x.notes || (x.notes = [])).push(n); return this.save(quiet) ? n : null;   // v318: не записалось — null (заметки нет)
  }
  setNote(id, name, nid, text, quiet = false) {
    const x = this.city(id, name), n = x && (x.notes || []).find(o => o.id === nid); if (!n) return false;
    const t = String(text || '').trim().slice(0, NOTE_MAX); if (!t) { this.deleteNote(id, name, nid); return false; }
    if (n.text === t) return true;
    n.text = t; return this.save(quiet);   // v318: не записалось — false (текст прежний)
  }
  // удалить — вернуть { note, i } (для «Отменить»: restoreNote кладёт на прежнее место)
  deleteNote(id, name, nid) {
    const x = this.city(id, name), i = x && x.notes ? x.notes.findIndex(o => o.id === nid) : -1; if (i < 0) return null;
    const [note] = x.notes.splice(i, 1); if (!x.notes.length) delete x.notes; this.save(); return { note, i };
  }
  restoreNote(id, name, was) {
    const x = this.city(id, name); if (!x || !was || (x.notes || []).some(o => o.id === was.note.id)) return false;
    const a = x.notes || (x.notes = []); a.splice(Math.max(0, Math.min(was.i, a.length)), 0, was.note); this.save(); return true;
  }
  // v318 (Роман: «Нет места — откатывать изменение»): места города переименовываются вместе с ним (одна запись);
  // true — записано, false — не записалось (данные откатились к прежнему имени, Store.commit)
  renameCity(id, name, newName) {
    const c = this.country(id), x = this.city(id, name); if (!x) return false;
    x.name = newName; for (const p of c.places || []) if (p.city === name) p.city = newName;
    return this.save();
  }
  // места удалённого города остаются в стране «без города» — без ссылки на несуществующий город
  deleteCity(id, name) { const c = this.country(id); if (c) { c.cities = c.cities.filter(x => x.name !== name); for (const p of c.places) if (p.city === name) p.city = undefined; this.save(); } }
  // v100: удаляется и её дом из «Где я жил» (иначе страна вернулась бы «Был»); возвращает удалённые дома — для «Отменить»
  // v105: страна рождения — место рождения тоже стирается (иначе страна вернулась бы «Был»); оно в gone.born — для «Отменить»
  deleteCountry(id) {
    const gone = this.homesIn(id);
    this.data.countries = this.data.countries.filter(c => c.id !== id);
    if (gone.length) { this.data.homes = this.homes.filter(x => !gone.includes(x)); syncHomeField(this.data); }
    if (this.bornIn(id)) { gone.born = this.data.born; this.data.born = null; }
    this.save();
    return gone;
  }
  city(id, name) { return this.country(id)?.cities.find(x => x.name === name); }
  savePlace(countryId, place) {
    const c = this.country(countryId); if (!c) return;
    if (!place.id) place.id = uuid();
    const i = c.places.findIndex(p => p.id === place.id);
    if (i >= 0) c.places[i] = place; else c.places.push(place);
    this.save();
  }
  deletePlace(countryId, pid) { const c = this.country(countryId); if (c) { c.places = c.places.filter(p => p.id !== pid); this.save(); } }
  // ——— v100: дома. Нынешний дом — одна запись с to === null; новая запись «сейчас» закрывает прежнюю годом раньше своего начала
  get homes() { return this.data.homes || (this.data.homes = []); }
  get currentHome() { return this.homes.find(homeIsNow) || null; }
  // дома в стране — по году начала (без года — в конце), нынешний среди них последним при равенстве
  homesIn(id) { const k = this.byId.get(id); return k ? this.homes.filter(x => x.iso2 === k.iso2).sort(byHomeFrom) : []; }
  get homesSorted() { return [...this.homes].sort(byHomeFrom); }
  saveHome(rec) {
    const clean = homeOf(rec); if (!clean) return null;
    if (clean.iso2 && !this.byIso.has(clean.iso2)) clean.iso2 = '';
    if (!clean.iso2) clean.iso2 = this.isoAt(clean);
    const hs = this.homes, x = rec.id ? hs.find(o => o.id === rec.id) : null;
    if (x) clean.id = x.id;
    let ended = null;
    if (homeIsNow(clean)) for (const o of hs) if (o !== x && homeIsNow(o)) {
      const end = clean.from != null ? Math.max(o.from ?? clean.from - 1, clean.from - 1) : Math.max(o.from ?? nowY(), nowY());
      delete o.toM; delete o.toD; delete o.toA;
      // v105: переезд с известным месяцем — прежний дом закрывается тем же месяцем (не годом раньше)
      if (clean.fromM && (o.from ?? clean.from) <= clean.from) { o.to = clean.from; o.toM = clean.fromM; if (clean.fromA) o.toA = true; }
      else o.to = end;
      ended = o;
    }
    if (x) { for (const k of Object.keys(x)) delete x[k]; Object.assign(x, clean); } else hs.push(clean);
    this.ensureHomeCountries(); syncHomeField(this.data); this.save();
    return { id: clean.id, ended };
  }
  deleteHome(id) { this.data.homes = this.homes.filter(x => x.id !== id); syncHomeField(this.data); this.save(); }
  // совместимость (первый запуск, пустой экран): сменить город нынешнего дома или завести его
  setHome(h) {
    if (!h) return;
    const cur = this.currentHome, pt = { city: h.name, lat: h.lat, lon: h.lon, iso2: h.iso2 || '' };
    this.saveHome(cur ? { ...cur, ...pt } : { ...pt, from: null, to: null });
  }
  setOwnerName(n) { this.data.ownerName = n || null; this.save(); }
  // ——— v105: «Личная информация» — где родился (страна — «Был»). Только в локальных данных и копии.
  // v316 (Роман: «дата рождения не нужна»): даты рождения нет — ни store.birth, ни setBirth
  get born() { return this.data.born || null; }
  bornIn(id) { const k = this.byId.get(id), b = this.data.born; return !!(k && b && b.iso2 === k.iso2); }
  setBorn(pt) {
    if (!pt) { this.data.born = null; this.save(); return null; }
    const b = placeOf(pt); if (!b) return null;
    if (b.iso2 && !this.byIso.has(b.iso2)) b.iso2 = '';
    if (!b.iso2) b.iso2 = this.isoAt(b);
    this.data.born = b; this.ensureHomeCountries(); this.save();
    return b;
  }
  // первый запуск: вопрос «Где ваш дом? / я или мы» задаём один раз
  get needsIntro() { return !this.data.home && !this.data.introAsked; }
  setIntroAsked() { this.data.introAsked = true; this.save(); }
  setGender(g) { this.data.gender = g === 'm' || g === 'f' ? g : null; applyGender(this.data.gender); this.save(); }

  // ——— статистика
  // v72 (решение Романа): все отметки — страны; территории (Гонконг, Гренландия…) считаются так же. Шапка, паспорт, «Путь»,
  // карточки, «% мира» и «X из N» берут одни и те же числа отсюда; «% мира» — только из world() ниже (знаменатель — весь каталог).
  // v102 (решение Романа): «Транзит» — страна «Был», где был только в аэропорту или проездом (флаг c.transit). Она на глобусе
  // и в «Пути», но НЕ в счёте: ни страна, ни её города, ни % мира, ни континенты. counted — страны «Был» без транзитных
  get counted() { return this.countries.filter(c => !isTransit(c)); }
  get transitCountries() { return this.countries.filter(c => isTransit(c)).sort(byName); }
  get countryCount() { return this.counted.length; }
  // v323 (Роман 19.12: «Гренландия считаем страной»; выбран вариант «Все территории — как страны»): ОДНО определение «мира» для
  // шапки «Стран» (% мира), прибавки «Планов», «Рекордов» («из N — это N% мира», полоса, кольцо «Мир» «N из N стран»; N — длина каталога)
  // и картинки паспорта. world(cs) → { n, of, pct }: n — сколько разных стран в cs, территории тоже (как countryCount, v72),
  // of — весь каталог (data/catalog.json, 250; с v347 — 251: Роман на вопрос «Чем показывать Северный Кипр, если не Кипром?» —
  // «Отдельная территория»; число нигде не вписано — только длина каталога), pct — n / of до целого, не меньше 1 у первой страны (как прежний worldPercent до v320).
  // По умолчанию cs — counted (без транзита и «Хочу»), поэтому world().n === countryCount всегда. Решение v320 «из 197» отменено;
  // признак un нужен только «Столицам» (isUN, capitalsTotal). Прежний worldPercent не возвращать — только world().
  world(cs = this.counted) {
    const ids = new Set(); for (const c of cs) if (c) ids.add(c.id);
    const n = ids.size, of = this.catalog.length;
    return { n, of, pct: n && of ? Math.max(1, Math.round(n / of * 100)) : 0 };
  }
  // «Столицы K из 197» («Рекорды»): своё определение, к «% мира» не относится — страна ООН + VA, PS, XK, TW по признаку un каталога
  isUN(c) { const k = c && this.byId.get(c.id); return !!(k && k.un === true); }
  geographyCities(c) {return cityUnion(c,this.data)}
  get cityCount() { return this.counted.reduce((s,c)=>s+this.geographyCities(c).length,0); }
  get continentSet() { const s = new Set(); for (const c of this.counted) for (const k of countryContinents(c)) s.add(k); return s; }
  get continentsVisited() { return this.continentSet.size; }
  inContinent(k) { return this.counted.filter(c => c.continent === k).sort(byName); }
  // сколько стран засчитано континенту (с городами в другой части света — тоже)
  continentCount(k) { return this.counted.filter(c => countryContinents(c).has(k)).length; }
  isHome(city) { return !!this.data.home && placeName(city)===placeName(this.data.home) && distanceKm(city,this.data.home)<20; }
  // v101/v102: транзитные страны и города в рекорды не идут
  get awayCities() {
    const out = [];
    for (const c of this.countries) if (!isTransit(c)) for (const x of c.cities) if (!isTransit(x) && !this.isHome(x)) out.push({ ...x, country: c });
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
  get topByCities() { return this.counted.filter(c => c.cities.length).sort((a, b) => b.cities.length - a.cities.length).slice(0, 5); }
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
  get undated() { return this.countries.filter(c => !allYears(c).length && !this.homesIn(c.id).some(x => x.from)); }
  homeCountryId() {
    const cur = this.currentHome, k = cur && cur.iso2 && this.byIso.get(cur.iso2);
    if (k && this.country(k.id)) return k.id;   // v100: страна нынешнего дома — из записи дома
    let best = null, d = Infinity;
    if (!this.data.home) return null;
    for (const c of this.data.countries) for (const x of c.cities) { const k = distanceKm(x, this.data.home); if (k < d) { d = k; best = c.id; } }
    return d < 30 ? best : null;
  }
}

// годы поездок страны (страна и её города). v100: годы жизни — в истории домов, сюда не входят
export const allYears = (c) => uniq([...(c.years || []), ...c.cities.flatMap(x => x.years || [])]).sort((a, b) => a - b);
const byHomeFrom = (a, b) => (a.from ?? 1e4) - (b.from ?? 1e4) || (homeIsNow(a) ? 1 : 0) - (homeIsNow(b) ? 1 : 0);
function syncHomeField(d) { const cur = (d.homes || []).find(homeIsNow); d.home = cur ? { name: cur.city, lat: cur.lat, lon: cur.lon } : null; }
export const firstYear = (c) => allYears(c)[0];
// ——— v200 (Роман: «город с годом и месяцем»): у города — поездки city.trips = [{ y, m | null }]. Годы поездок продублированы в
// city.years (их читают «Путь», «Рекорды», «Все поездки» и старые версии); год без поездки (старые данные) — поездка без месяца
const validKey=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,72}$/.test(v);
export const tripKey = (t) => validKey(t.visit)?'v:'+t.visit:`${t.y}-${t.m || 0}`;
export const tripCmp = (a, b) => a.y - b.y || (a.m || 0) - (b.m || 0);
export function normTrips(a) { const seen = new Set(), out = []; for (const t of a) { const k = tripKey(t); if (!seen.has(k)) { seen.add(k); out.push({ y: t.y, m: t.m || null, ...(validKey(t.visit)?{visit:t.visit}:{}), ...(validKey(t.journey)?{journey:t.journey}:{}) }); } } return out.sort(tripCmp); }
// все поездки города: записанные + годы без записи (как «год, месяц не помню»)
export function cityTrips(x) {
  const ts = Array.isArray(x && x.trips) ? x.trips : [], have = new Set(ts.map(t => t.y));
  return normTrips([...ts, ...((x && x.years) || []).filter(y => !have.has(y)).map(y => ({ y, m: null }))]);
}
// «май 2019», «2019»
export const fmtTrip = (t) => t ? (t.m ? `${MON_FULL[t.m - 1]}\u00A0${t.y}` : String(t.y)) : '';
// v101: «транзит» (пересадка, не поездка) — флаг transit или статус 'transit' у страны или города.
// v102: отмечается у страны переключателем «Только транзит» (c.transit = true); из счёта, «Рекордов» и крайних точек выпадает
export const isTransit = (x) => !!x && (x.transit === true || x.status === 'transit');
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
const LIMIT = { totalCities: 20000, totalPlaces: 20000, countries: 400 };
// v58: общий предел на весь файл (раньше — только на страну): огромный подложенный файл — понятная ошибка, а не «мало места»
export function tooBig(data) {
  const cs = data && Array.isArray(data.countries) ? data.countries : [];
  if (cs.length > LIMIT.countries * 3) return true;
  // Bound aggregate work for malformed backups without truncating repeated visits.
  for (const c of cs) if (Array.isArray(c?.cities)) {
    if (c.cities.length > LIMIT.totalCities) return true;
    for (const x of c.cities) if (Array.isArray(x?.trips) && x.trips.length > LIMIT.totalCities) return true;
  }
  let nc = 0, np = 0;
  for (const c of cs) { if (!c || typeof c !== 'object') continue; nc += Array.isArray(c.cities) ? c.cities.length : 0; np += Array.isArray(c.places) ? c.places.length : 0; }
  return nc > LIMIT.totalCities || np > LIMIT.totalPlaces;
}
const TOO_BIG = 'Файл слишком большой или повреждён. Ваши данные не изменились';
const livedOf = (l) => { if (!l || typeof l !== 'object') return undefined; const f = yearsOf([l.from])[0]; if (!f) return undefined; const t = l.to == null ? null : yearsOf([l.to])[0]; const city = typeof l.city === 'string' && l.city.trim() ? l.city.trim().slice(0, 120) : undefined; return { from: f, to: t && t >= f ? t : null, ...(city ? { city } : {}) }; };
// v200: поездки города — [{ y: год, m: месяц 1–12 | null — «не помню» }]; без повторов, по порядку. Годы поездок всегда есть и в years
const tripsOf = (a) => normTrips((Array.isArray(a) ? a : []).map(t => t && typeof t === 'object' ? { y: intIn(t.y, 1901, 2099), m: intIn(t.m, 1, 12), visit:t.visit, journey:t.journey } : null).filter(t => t && t.y != null));
const yearsOf = (a) => uniq((Array.isArray(a) ? a : []).filter(v => typeof v === 'number' || typeof v === 'string').map(Number).filter(y => Number.isInteger(y) && y > 1900 && y < 2100));
export const safeUrl = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim()) ? u.trim().slice(0, 500) : undefined;
const STATUSES = ['visited', 'lived', 'wish'];   // «lived» — только на входе (старые данные и копии), migrateHomes превращает его в «Был» + дом
// v100: запись дома из файла или из окна: город и координаты обязательны; годы — 1901–2099; to: год, null — «сейчас», нет — не известен
function homeOf(x) {
  if (!x || typeof x !== 'object') return null;
  const p = coord(x.lat, x.lon), city = (str(x.city, 80) || '').replace(/\s+/g, ' ').trim();
  if (!p || !city) return null;
  const from = yearsOf([x.from])[0] ?? null;
  let to = x.to === null ? null : yearsOf([x.to])[0];
  if (to != null && from != null && to < from) to = from;
  // v105: месяц, день и «примерно» — только при годе; «по» раньше «с» внутри одного года — точность «по» отбрасывается
  const fp = from != null ? pdate(from, x.fromM, x.fromD, x.fromA) : null;
  let tp = to != null ? pdate(to, x.toM, x.toD, x.toA) : null;
  if (fp && tp && pdateCmp(tp, fp) < 0) tp = { y: tp.y, ...(tp.a ? { a: true } : {}) };
  return { id: typeof x.id === 'string' && /^[\w-]{1,64}$/.test(x.id) ? x.id : uuid(), city, iso2: typeof x.iso2 === 'string' && /^[A-Za-z]{2}$/.test(x.iso2) ? x.iso2.toUpperCase() : '', ...p, from, ...(to === undefined ? {} : { to }), ...precFields(fp, 'from'), ...precFields(tp, 'to') };
}
// v105: место рождения { city, iso2, lat, lon } — город и координаты обязательны
function placeOf(x) {
  if (!x || typeof x !== 'object') return null;
  const p = coord(x.lat, x.lon), city = (str(x.city, 80) || '').replace(/\s+/g, ' ').trim();
  if (!p || !city) return null;
  return { city, iso2: typeof x.iso2 === 'string' && /^[A-Za-z]{2}$/.test(x.iso2) ? x.iso2.toUpperCase() : '', ...p };
}
// ——— v212 (Роман): заметки города — плитками. Одна старая заметка (city.note) — первой плиткой; места города (в стране «Был») —
// заметками этого города: «Название — заметка места» (и ссылка, если была). Места без города и места стран «Хочу» — как были.
// Идемпотентно: перенесённое из старых полей удаляется; d.notesV = 1 — отметка, что перенос был. Возвращает true, если что-то поменялось
export const NOTE_MAX = 4000;
function notesOf(a) {
  const out = [], ids = new Set();
  for (const n of Array.isArray(a) ? a : []) {
    const text = n && typeof n === 'object' ? str(n.text, NOTE_MAX) : undefined; if (!text || !text.trim()) continue;
    let id = typeof n.id === 'string' && /^[\w-]{1,64}$/.test(n.id) ? n.id : uuid(); if (ids.has(id)) id = uuid(); ids.add(id);
    out.push({ id, text: text.trim(), ...(num(n.at) > 0 ? { at: num(n.at) } : {}) });
  }
  return out;
}
export function placeNoteText(p) {
  const nm = String(p.name || '').trim(), nt = String(p.note || '').replace(/\s+$/, '').trim(), u = safeUrl(p.url);
  return [nm && nt ? `${nm}\u00A0— ${nt}` : nm || nt, u].filter(Boolean).join('\n').slice(0, NOTE_MAX);
}
export function migrateNotes(d) {
  let n = 0;
  for (const c of d.countries || []) {
    for (const x of c.cities || []) {
      if (typeof x.note === 'string' && x.note.trim()) { (x.notes || (x.notes = [])).unshift({ id: uuid(), text: x.note.trim().slice(0, NOTE_MAX), ...(x.added ? { at: x.added } : {}) }); n++; }
      if ('note' in x) { if (x.note !== undefined) n++; delete x.note; }
    }
    if (c.status === 'wish' || !Array.isArray(c.places) || !c.places.length) continue;
    const keep = [];
    for (const p of c.places) {
      const x = p.city && (c.cities || []).find(x => x.name === p.city);
      const t = x ? placeNoteText(p) : '';
      if (!x || !t) { keep.push(p); continue; }
      (x.notes || (x.notes = [])).push({ id: uuid(), text: t }); n++;   // когда записано место — неизвестно: без даты
    }
    if (keep.length !== c.places.length) c.places = keep;
  }
  if (d.notesV !== 1) { d.notesV = 1; n++; }
  return n > 0;
}
function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  const h = d.home || {};
  const out = {
    // дом сохраняется как есть; если его нет — null (не город по умолчанию): новый пользователь укажет сам
    home: coord(h.lat, h.lon) ? { name: str(h.name, 80) || 'Дом', ...coord(h.lat, h.lon) } : null,
    introAsked: d.introAsked === true || undefined,
    notesV: d.notesV === 1 ? 1 : undefined,   // v212: заметки-плитки (city.notes); места городов перенесены в заметки
    ownerName: str(d.ownerName, 60) || null,
    gender: d.gender === 'm' || d.gender === 'f' ? d.gender : null,
    // v105: «Личная информация» — место рождения; в старых данных и копиях поля нет — null.
    // v316 (Роман: «дата рождения не нужна»): поле birth из старых данных и копий не читается — при следующем сохранении его нет
    born: placeOf(d.born),
    homes: [],
    countries: [],
  };
  // v100: история домов; «сейчас» — не больше одной записи (лишние — «год окончания не известен»), повторный id — новый
  const ids = new Set();
  for (const x of (Array.isArray(d.homes) ? d.homes : [])) {
    const r = homeOf(x); if (!r) continue;
    if (ids.has(r.id)) r.id = uuid();
    ids.add(r.id);
    if (homeIsNow(r) && out.homes.some(homeIsNow)) delete r.to;
    out.homes.push(r);
  }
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
      // v102: «Только транзит» — только true и только у «Был»; старые копии без поля — как раньше
      ...(c.transit === true && c.status !== 'wish' ? { transit: true } : {}),
      // v192: «хочу снова» — только true и только у страны, где были; старые копии без поля — как раньше
      ...(c.again === true && c.status !== 'wish' ? { again: true } : {}),
      cities: (Array.isArray(c.cities) ? c.cities : []).filter(x => x && coord(x.lat, x.lon) && str(x.name))
        .map(x => { const trips = tripsOf(x.trips), notes = notesOf(x.notes); return { name: str(x.name, 80), ...coord(x.lat, x.lon), note: str(x.note, 2000) || undefined, ...(notes.length ? { notes } : {}), years: uniq([...yearsOf(x.years), ...trips.map(t => t.y)]), ...(trips.length ? { trips } : {}), ...(num(x.added) > 0 ? { added: num(x.added) } : {}) }; }),
      places: (Array.isArray(c.places) ? c.places : []).filter(p => p && str(p.name)).map(p => ({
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
const AVATAR_ID = 'avatar', isAvatar = (r) => !!r && (r.kind === 'avatar' || r.id === AVATAR_ID);
export class Photos {
  constructor() {
    this.ready = new Promise((res, rej) => {
      const r = indexedDB.open('moy-globus', 2);
      r.onupgradeneeded = (ev) => {
        const db = r.result;
        if (!db.objectStoreNames.contains('photos')) { const s = db.createObjectStore('photos', { keyPath: 'id' }); s.createIndex('country', 'country'); }
        if (!db.objectStoreNames.contains('trash')) db.createObjectStore('trash', { keyPath: 'id' });   // до v72: фото до восстановления копии; теперь только очищаем
      };
      r.onsuccess = () => { this.db = r.result; res(); };
      r.onerror = () => rej(r.error);
    });
    this.cache = [];   // метаданные без blob
    this.urls = new Map();
    this.avatar = null;   // v92: фото профиля — запись { id:'avatar', kind:'avatar', blob } в том же хранилище, без страны; в cache не попадает
    this.avURL = '';
  }
  // При запуске держим в памяти только метаданные и превью; большие фото читаются по одному, когда нужны (fullBlob/fullSrc)
  async init() {
    await this.ready;
    const cache = [], thumbs = new Map(); let av = null;
    await this.tx('readonly', s => { const q = s.openCursor(); q.onsuccess = () => { const cur = q.result; if (!cur) return; const v = cur.value; if (isAvatar(v)) { av = v.blob || null; cur.continue(); return; } const { blob, thumb, ...m } = v; cache.push(m); thumbs.set(m.id, thumb); cur.continue(); }; });
    this.cache = cache; this._thumbs = thumbs; this._setAv(av);
  }
  _reset(recs) {
    const av = recs.find(isAvatar); recs = recs.filter(r => !isAvatar(r));
    this.cache = recs.map(({ blob, thumb, ...m }) => m);
    this._thumbs = new Map(recs.map(p => [p.id, p.thumb]));
    for (const u of this.urls.values()) URL.revokeObjectURL(u); this.urls.clear();
    this._setAv(av ? av.blob : null);
  }
  // ——— v92: фото профиля (аватар). Один URL, освобождается при замене
  _setAv(blob) {
    if (this.avURL) URL.revokeObjectURL(this.avURL);
    this.avatar = blob || null; this.avURL = blob ? URL.createObjectURL(blob) : '';
  }
  avatarURL() { return this.avURL; }
  async setAvatar(blob) { await this.tx('readwrite', s => s.put({ id: AVATAR_ID, kind: 'avatar', blob, added: Date.now() })); this._setAv(blob); }
  async removeAvatar() { await this.tx('readwrite', s => s.delete(AVATAR_ID)); this._setAv(null); }
  tx(mode, f) {
    return new Promise((res, rej) => {
      if (!this.db) { rej(new Error('Фото сейчас недоступны. Закройте и снова откройте Travel Lights')); return; }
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
  // Замена всех фото ОДНОЙ транзакцией IndexedDB: при нехватке места откатывается целиком.
  // v92: аватар не трогаем — clear() стирает хранилище целиком, поэтому кладём его обратно (raw — снимок, аватар уже в нём)
  async replaceAll(items, raw = false) {
    const recs = raw ? items : items.map(r => ({ id: uuid(), country: r.country, city: r.city, added: Date.now(), ...r.meta, blob: r.blob, thumb: r.thumb }));
    if (!raw && this.avatar) recs.push({ id: AVATAR_ID, kind: 'avatar', blob: this.avatar, added: Date.now() });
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
  async clear() { await this.tx('readwrite', s => s.clear()); this._reset([]); }   // и аватар: хранилище то же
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
// v92: фото профиля — квадрат по центру, 256×256, JPEG 0,85 (WebP нет: Safari не кодирует его через toBlob)
const AV_PX = 256;
// v93: экран кадрирования — фото открывается один раз в холст (длинная сторона не больше 2048 px: память iPhone),
// поворот по EXIF уже учтён; потом из него вырезается видимый в круге квадрат
const AV_SRC_MAX = 2048;
export async function avatarSource(file) {
  let bmp, url;
  try {
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch { url = URL.createObjectURL(file); bmp = await loadImg(url); }
    const w = bmp.width, h = bmp.height, k = Math.min(1, AV_SRC_MAX / Math.max(w, h));
    if (!w || !h) throw new Error('Не удалось открыть фото. Попробуйте другое');
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const ctx = c.getContext('2d'); if (!ctx) throw new Error('Не удалось открыть фото. Попробуйте другое');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  } finally {
    if (bmp && bmp.close) bmp.close();
    if (url) URL.revokeObjectURL(url);
  }
}
// квадрат (sx, sy, ss) в пикселях источника → 256×256 JPEG 0,85
export function cropAvatar(src, sx, sy, ss) {
  if (!(ss > 0)) return Promise.resolve(null);
  const c = document.createElement('canvas'); c.width = c.height = AV_PX;
  const ctx = c.getContext('2d'); if (!ctx) return Promise.resolve(null);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, sx, sy, ss, ss, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(b => { c.width = c.height = 0; res(b); }, 'image/jpeg', 0.85));
}
function squareTo(img, px, q) {
  const w = img.width, h = img.height, s = Math.min(w, h);
  if (!s) return Promise.resolve(null);
  const c = document.createElement('canvas'); c.width = c.height = Math.min(px, s);
  const ctx = c.getContext('2d'); if (!ctx) return Promise.resolve(null);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (w - s) / 2, (h - s) / 2, s, s, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(b => { c.width = c.height = 0; res(b); }, 'image/jpeg', q));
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
// v60: { noPhotos: true } — «копия без фото» (маленький файл): только данные, отметка noPhotos в файле
// v315: геометка фото для файла копии — 2 знака (≈1 км); не число — как было (undefined в JSON не попадает)
export const geo2 = (v) => typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 + 0 : v;
// W-169: номер формата файла копии (описание — DESIGN.md, «W-169 — формат резервной копии v1»; эталон — tests/fixtures/backup_v1.json).
// Поднимать, только если старая версия приложения не сможет правильно прочитать новый файл
export const BACKUP_VERSION = 1;
// W-169: копия из более новой версии приложения не восстанавливается — ничего не меняем и говорим, что делать.
// Нет поля version — старая копия, читается как 1. Не целое число 1…BACKUP_VERSION — отказ. Только для файла-обёртки
// { app: 'moy-globus' }: голый travel-data.json (iOS) номера не имеет
export function checkBackupVersion(json) {
  if (!json || json.app !== 'moy-globus' || !Object.hasOwn(json, 'version')) return 1;
  const v = json.version;
  if (Number.isInteger(v) && v > BACKUP_VERSION) throw new Error('Эта копия сделана в более новой версии Travel Lights. Обновите Travel Lights и восстановите копию снова. Ваши данные не изменились');
  if (!Number.isInteger(v) || v < 1) throw new Error('Файл копии повреждён: непонятный номер формата. Ваши данные не изменились');
  return v;
}
export async function makeBackupBlob(store, photos, { noPhotos = false } = {}) {
  const parts = [`{"app":"moy-globus","version":${BACKUP_VERSION},"created":${JSON.stringify(new Date().toISOString())},${noPhotos ? '"noPhotos":true,' : ''}"data":${JSON.stringify(store.data)},"photos":[`];
  let first = true;
  for (const p of noPhotos ? [] : photos.cache) {
    const b = await photos.fullBlob(p.id); if (!b) continue;
    // v315 (Роман: «Округлять геометки фото в копии», ~1 км): в файл — 2 знака после запятой; на телефоне координаты не меняются.
    // Город и точка фото на глобусе берутся из p.country / p.city (координаты города в data), а не из геометки фото
    const meta = JSON.stringify({ country: p.country, city: p.city, lat: geo2(p.lat), lon: geo2(p.lon), year: p.year, added: p.added });
    // каждое фото — отдельным Blob: длинные строки base64 не копятся в памяти
    parts.push(new Blob([(first ? '' : ',') + meta.slice(0, -1) + ',"data":"' + await blobToDataURL(b) + '"}']));
    first = false;
  }
  parts.push(']');
  // v92: фото профиля — отдельным полем, и в копии «без фото» тоже (оно маленькое, без него паспорт без лица)
  if (photos.avatar) { try { parts.push(',"avatar":"' + await blobToDataURL(photos.avatar) + '"'); } catch (e) { console.warn(e); } }
  parts.push('}');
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
// v72: один разбор файла для окна и для восстановления — окно всегда говорит правду. Заголовки всех фото проверяются
// здесь, ДО «Сохранить копию текущих»: битое фото — ошибка сразу после выбора файла.
function parseBackup(json, store) {
  checkBackupVersion(json);   // W-169: сначала номер формата — до любых проверок содержимого
  const data = json && json.app === 'moy-globus' ? json.data : json;   // поддерживаем и travel-data.json из iOS
  if (!data || !Array.isArray(data.countries)) throw new Error('Это не копия Travel Lights. Выберите файл вида travel-lights-2026-12-02.json');
  if (tooBig(data)) throw new Error(TOO_BIG);
  const clean = store.canon(normalize(data));
  clean.countries = clean.countries.filter(c => store.byId.has(c.id));        // только настоящие страны из каталога
  // v105: в копии до v105 поля «где родился» нет — остаётся нынешнее (как фото профиля, v92); поле есть (даже null) — берём из копии.
  // v316: поле birth (дата рождения) в копии игнорируется
  if (!Object.hasOwn(data, 'born') && store.data.born) clean.born = { ...store.data.born };
  store.migrateHomes(clean);   // v100: «Жил» из старой копии — в историю домов (окно и восстановление считают одинаково)
  const ids = new Set(clean.countries.map(c => c.id));
  const list = Array.isArray(json.photos) ? json.photos : [];
  if (list.length > MAX_PHOTOS) throw new Error('В файле слишком много фото. Ваши данные не изменились');
  const items = [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    let img = null; try { img = p && typeof p.data === 'string' ? dataUrlToBytes(p.data) : null; } catch { img = null; }
    const sz = img && imageSize(img.u);
    if (!sz || sz.w * sz.h > MAX_PIXELS) throw new Error('Фото ' + (i + 1) + ' в файле повреждено или слишком большое. Ваши данные не изменились');
    const country = idOf(p.country);
    if (ids.has(country)) items.push({ i, p, img, country });     // фото к стране, которой нет в копии, не берём
  }
  // v92: аватар проверяем так же, как фото; поля нет (старые копии) — undefined, текущий аватар не трогаем
  let avatar;
  if (json && json.app === 'moy-globus' && json.avatar != null) {
    let img = null; try { img = typeof json.avatar === 'string' ? dataUrlToBytes(json.avatar) : null; } catch { img = null; }
    const sz = img && imageSize(img.u);
    if (!sz || sz.w * sz.h > AV_MAX_PX * AV_MAX_PX || sz.w > AV_MAX_PX || sz.h > AV_MAX_PX) throw new Error('Фото профиля в файле повреждено или слишком большое. Ваши данные не изменились');
    avatar = img;
  }
  return { clean, ids, items, total: list.length, avatar };
}
const AV_MAX_PX = 1024;
export async function restoreBackup(json, store, photos, onProgress) {
  const { clean, ids, items, avatar } = parseBackup(json, store);
  if (!clean.countries.length) throw new Error('В этом файле нет стран. Ваши данные не изменились');
  const ready = [];
  for (let n = 0; n < items.length; n++) {
    const { i, p, img, country } = items[n];
    let bmp;
    try { bmp = await createImageBitmap(new Blob([img.u], { type: img.type })); }
    catch { throw new Error('Фото ' + (i + 1) + ' в файле повреждено. Ваши данные не изменились'); }
    // перекодируем, как при обычном добавлении: без EXIF, без чужих метаданных, разумный размер
    const blob = await scaleTo(bmp, 1800, 0.85), thumb = await scaleTo(bmp, 420, 0.8);
    if (bmp.close) bmp.close();
    if (!blob || !thumb) throw new Error('Не хватило памяти на фото №\u00A0' + (i + 1) + '. Закройте другие приложения и повторите');
    ready.push({ country, city: str(p.city, 80), blob, thumb, meta: { ...(coord(p.lat, p.lon) || {}), year: yearsOf([p.year])[0], added: num(p.added) ?? Date.now() } });
    onProgress && onProgress(n + 1, items.length);
  }
  // 1) фото — одной транзакцией; 2) данные; если данные не записались — возвращаем старые фото.
  // v92: аватар из копии перекодируем заранее (как фото), записываем после данных
  let avBlob = null;
  if (avatar) {
    let bmp;
    try { bmp = await createImageBitmap(new Blob([avatar.u], { type: avatar.type })); }
    catch { throw new Error('Фото профиля в файле повреждено. Ваши данные не изменились'); }
    avBlob = await squareTo(bmp, AV_PX, 0.85); if (bmp.close) bmp.close();
    if (!avBlob) throw new Error('Не хватило памяти на фото профиля. Закройте другие приложения и повторите');
  }
  const old = await photos.snapshot();
  // фото для стран копии есть — заменяем все; нет — фото на телефоне остаются у стран из копии (как обещало окно)
  if (ready.length) await photos.replaceAll(ready);
  else await photos.removeWhere(p => !ids.has(p.country));
  try { store.replace(clean); }
  catch (e) { await photos.replaceAll(old, true); throw e; }
  // v72: после восстановления не держим ни старых данных (world-undo-v1), ни старых фото в «корзине»
  store.dropUndo();
  if (avBlob) { try { await photos.setAvatar(avBlob); } catch (e) { console.warn(e); } }
  try { await photos.clearTrash(); } catch (e) { console.warn(e); }
  // v60: копия без фото — фото на телефоне остаются у стран из копии. Если их города в копии нет (город переименован или
  // удалён), фото не теряются невидимками: переезжают в саму страну («без города»), их видно в карточке страны
  if (!ready.length) {
    const names = new Map(clean.countries.map(c => [c.id, new Set(c.cities.map(x => x.name))]));
    const lost = new Map();
    for (const p of photos.cache) if (p.city && names.has(p.country) && !names.get(p.country).has(p.city)) lost.set(p.country + '\u0001' + p.city, [p.country, p.city]);
    for (const [country, city] of lost.values()) { try { await photos.move(country, city, null); } catch (e) { console.warn(e); } }
  }
}
function blobToDataURL(b) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error || new Error('Не удалось прочитать фото')); r.readAsDataURL(b); }); }
// Что в файле копии — для честного окна подтверждения (то же, что реально восстановится)
export function previewBackup(json, store) {
  checkBackupVersion(json);   // W-169: копия новее приложения — отказ с понятным текстом, а не «в файле нет стран»
  const data = json && json.app === 'moy-globus' ? json.data : json;
  if (!data || !Array.isArray(data.countries)) return null;
  const { clean, ids, items, avatar } = parseBackup(json, store);
  // v232 (S-019): страны и города — как шапка (countryCount, cityCount): без транзита и без «Хочу»; транзит — отдельно (transit)
  const cs = clean.countries, been = cs.filter(c => c.status !== 'wish'), counted = been.filter(c => !isTransit(c));
  return { countries: counted.length, transit: been.length - counted.length, wish: cs.filter(c => c.status === 'wish' || c.again).length, cities: counted.reduce((a,c)=>a+cityUnion(c,clean).length,0), places: cs.reduce((a, c) => a + c.places.length, 0), photos: items.length, ids, noPhotos: !!(json && json.noPhotos), avatar: !!avatar, cityNames: new Map(cs.map(c => [c.id, new Set(c.cities.map(x => x.name))])) };
}
