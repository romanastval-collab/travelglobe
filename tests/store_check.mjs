// v201: формат поездок города (city.trips) — старая копия без trips открывается как раньше; trips переживают экспорт → импорт;
// мусор в trips отбрасывается. Без браузера: localStorage — заглушка. Запуск: node tests/store_check.mjs (из корня)
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
globalThis.dispatchEvent = () => {}; globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
const { Store, cityTrips, allYears, migrateNotes, previewBackup } = await import('../js/store.js');
const catalog = JSON.parse(fs.readFileSync(new URL('../data/catalog.json', import.meta.url))).catalog;
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
const st = new Store(catalog);
const at = catalog.find(c => c[0] === 'AT');
// 1) старая копия: годы у страны и города, trips нет
const old = { countries: [{ id: at[1], status: 'visited', years: [2011], cities: [{ name: 'Вена', lat: 48.2, lon: 16.37, years: [2015] }], places: [] }] };
st.replace(JSON.parse(JSON.stringify(old)));
let v = st.data.countries[0].cities[0];
ok(!('trips' in v) && v.years.join() === '2015', 'старая копия без trips — без изменений');
ok(allYears(st.data.countries[0]).join() === '2011,2015', 'годы страны = свои + городов');
ok(JSON.stringify(cityTrips(v)) === '[{"y":2015,"m":null}]', 'год без поездки читается как поездка без месяца');
// 2) поездки: добавление, повтор не дублируется, годы синхронны
st.addCity(at[1], { name: 'Вена', lat: 48.2, lon: 16.37, trips: [{ y: 2019, m: 5 }] });
st.addCity(at[1], { name: 'Вена', lat: 48.2, lon: 16.37, trips: [{ y: 2019, m: 5 }, { y: 2023, m: 8 }] });
v = st.data.countries[0].cities[0];
ok(JSON.stringify(v.trips) === '[{"y":2019,"m":5},{"y":2023,"m":8}]' && v.years.join() === '2015,2019,2023', 'addCity: trips и years');
// 3) экспорт → импорт (JSON копии)
const file = JSON.parse(JSON.stringify({ app: 'moy-globus', version: 1, data: st.data, photos: [] }));
const st2 = new Store(catalog); st2.replace(file.data);
ok(JSON.stringify(st2.data.countries[0].cities[0].trips) === JSON.stringify(v.trips), 'trips переживают экспорт → импорт');
// 4) мусор в trips: без года, месяц 13, строки — отбрасываются; years дополняются годами поездок
const junk = { countries: [{ id: at[1], status: 'visited', years: [], cities: [{ name: 'Грац', lat: 47.07, lon: 15.44, years: [], trips: [{ y: '2020', m: '13' }, { m: 4 }, 'x', null, { y: 2021, m: 4 }, { y: 2021, m: 4 }] }], places: [] }] };
st2.replace(junk);
v = st2.data.countries[0].cities[0];
ok(JSON.stringify(v.trips) === '[{"y":2020,"m":null},{"y":2021,"m":4}]' && v.years.join() === '2020,2021', 'мусор в trips отбрасывается');
// 5) setCityTrips: только годы — прежний формат
st2.setCityTrips(at[1], 'Грац', [{ y: 2018, m: null }]);
v = st2.data.countries[0].cities[0];
ok(!('trips' in v) && v.years.join() === '2018', 'setCityTrips без месяцев — только years');
// 6) v212: заметки-плитки. Старая заметка города — первой плиткой; места города (страна «Был») — заметками «Название — заметка»;
// места без города и места страны «Хочу» — как были; повторный перенос ничего не меняет (notesV); старая копия с местами — тоже
const am = catalog.find(c => c[0] === 'AM'), vn = catalog.find(c => c[0] === 'VN');
const oldB = { countries: [
  { id: am[1], status: 'visited', years: [2023], cities: [{ name: 'Ереван', lat: 40.18, lon: 44.51, years: [2023], note: 'У друзей на Каскаде' }, { name: 'Дилижан', lat: 40.74, lon: 44.86, years: [2023] }],
    places: [{ id: 'P1', name: 'Озеро Парз', city: 'Дилижан', note: 'пешком 40 минут', url: 'https://example.org/parz' }, { id: 'P2', name: 'Кафе Мираж', city: 'Ереван' }, { id: 'P3', name: 'Татев', note: 'канатка' }] },
  { id: vn[1], status: 'wish', years: [], cities: [{ name: 'Ханой', lat: 21.03, lon: 105.85, years: [] }], places: [{ id: 'W1', name: 'Бухта Халонг', city: 'Ханой' }] }] };
const st3 = new Store(catalog); st3.replace(JSON.parse(JSON.stringify(oldB)));
const A = st3.country(am[1]), V = st3.country(vn[1]);
const ye = A.cities.find(x => x.name === 'Ереван'), di = A.cities.find(x => x.name === 'Дилижан');
ok(!('note' in ye) && ye.notes.length === 2 && ye.notes[0].text === 'У друзей на Каскаде' && ye.notes[1].text === 'Кафе Мираж', 'старая заметка — первая плитка, место — вторая');
ok(di.notes.length === 1 && di.notes[0].text === 'Озеро Парз — пешком 40 минут\nhttps://example.org/parz', 'место → «Название — заметка» и ссылка');
ok(A.places.length === 1 && A.places[0].id === 'P3', 'место без города остаётся местом');
ok(V.places.length === 1 && V.places[0].id === 'W1' && !V.cities[0].notes, 'страна «Хочу»: места не трогаем');
ok(st3.data.notesV === 1, 'отметка переноса notesV');
const snap = JSON.stringify(st3.data);
ok(!migrateNotes(st3.data) && JSON.stringify(st3.data) === snap, 'повторный перенос ничего не меняет');
// через localStorage (как при запуске): перечитать — то же самое
const st4 = new Store(catalog), nk = (d) => JSON.stringify(d.countries.map(c => [c.places, c.cities.map(x => [x.name, x.note, x.notes])]));
ok(nk(st4.data) === nk(JSON.parse(snap)) && !migrateNotes(st4.data), 'перезапуск: заметки те же, ничего не задвоилось');
// заметки: добавить, изменить, пустая — удаляется, удалить → вернуть на место
const n1 = st4.addNote(am[1], 'Дилижан', '  Монастырь Агарцин  ');
ok(n1 && n1.text === 'Монастырь Агарцин' && n1.at > 0 && st4.notes(am[1], 'Дилижан').length === 2, 'addNote');
ok(st4.addNote(am[1], 'Дилижан', '   ') === null, 'пустая заметка не создаётся');
st4.setNote(am[1], 'Дилижан', n1.id, 'Агарцин и Гошаванк');
ok(st4.notes(am[1], 'Дилижан')[1].text === 'Агарцин и Гошаванк', 'setNote');
const was = st4.deleteNote(am[1], 'Дилижан', st4.notes(am[1], 'Дилижан')[0].id);
ok(was && was.i === 0 && st4.notes(am[1], 'Дилижан').length === 1, 'deleteNote');
ok(st4.restoreNote(am[1], 'Дилижан', was) && st4.notes(am[1], 'Дилижан')[0].text.startsWith('Озеро Парз'), 'restoreNote — на прежнее место');
st4.setNote(am[1], 'Дилижан', n1.id, '');
ok(st4.notes(am[1], 'Дилижан').length === 1, 'setNote пустым — заметка удаляется');
// экспорт → импорт: заметки целы
const st5 = new Store(catalog); st5.replace(JSON.parse(JSON.stringify({ app: 'moy-globus', version: 1, data: st4.data })).data);
ok(nk(st5.data) === nk(st4.data), 'заметки переживают экспорт → импорт');
// «Хочу» → «Был»: места её городов становятся заметками при сохранении
st5.replace(JSON.parse(JSON.stringify(oldB))); st5.setStatus(vn[1], 'visited');
ok(!st5.country(vn[1]).places.length && st5.country(vn[1]).cities[0].notes[0].text === 'Бухта Халонг', '«Хочу» → «Был»: места городов — в заметки');
// v232 (S-019): окно и тост восстановления считают как шапка — страны и города без транзита и «Хочу», транзит отдельно
{ const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/trips_main.json', import.meta.url)));
  const st6 = new Store(catalog), pv = previewBackup(fx, st6); st6.replace(JSON.parse(JSON.stringify(fx.data)));
  ok(pv.countries === st6.countryCount && pv.cities === st6.cityCount && pv.transit === 1 && pv.wish === 1, `восстановление: ${pv.countries} стран, ${pv.cities} городов = шапка (${st6.countryCount}, ${st6.cityCount}), транзит ${pv.transit}`);
  // v318 (Роман: «Нет места — откатывать изменение»): запись не удалась — данные в памяти как в localStorage, save() → false
  const before = JSON.stringify(st6.data), n0 = st6.countryCount, set = localStorage.setItem; let ev = 0;
  globalThis.dispatchEvent = (e) => { if (e.type === 'world-error' && /не хватает места/.test(e.detail)) ev++; };
  localStorage.setItem = () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
  const fr = catalog.find(c => c[0] === 'FR'), au = st6.data.countries.find(c => c.status === 'wish');
  const warn = console.warn; console.warn = () => {};
  const r1 = st6.addCountry(st6.byId.get(fr[1])); st6.setStatus(au.id, 'visited'); const r3 = st6.save();
  localStorage.setItem = set; globalThis.dispatchEvent = () => {}; console.warn = warn;
  ok(r1 === null && r3 === false && ev === 3 && st6.countryCount === n0 && JSON.stringify(st6.data) === before && localStorage.getItem('moy-globus-data-v1') === before,
    `нет места: изменения отменены в памяти (${st6.countryCount} = ${n0}), ошибок ${ev}`);
  ok(st6.addCountry(st6.byId.get(fr[1])) && st6.countryCount === n0 + 1 && JSON.parse(localStorage.getItem('moy-globus-data-v1')).countries.some(c => c.id === fr[1]), 'место есть: запись проходит');
  // v318 (приёмка): мутаторы сообщают о неудаче — renameCity/setStatus false, addNote null, setNote false, addCountries 0
  const jc = st6.data.countries.find(c => c.cities.length), cn = jc.cities[0].name, de = catalog.find(c => c[0] === 'DE');
  const nt = st6.addNote(jc.id, cn, 'старый текст'), b2 = JSON.stringify(st6.data);
  localStorage.setItem = () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }; console.warn = () => {};
  const q = [st6.renameCity(jc.id, cn, 'Новое имя'), st6.addNote(jc.id, cn, 'новая'), st6.setNote(jc.id, cn, nt.id, 'другой'), st6.addCountries([st6.byId.get(de[1])]), st6.setStatus(au.id, 'visited')];
  localStorage.setItem = set; console.warn = warn;
  // откат — то, что прочитает перезапуск (load: порядок полей нормализованный, поэтому сверка с новым Store, а не со строкой)
  const re = new Store(catalog), nts = st6.notes(jc.id, cn);
  ok(q[0] === false && q[1] === null && q[2] === false && q[3] === 0 && q[4] === false && JSON.stringify(st6.data) === JSON.stringify(re.data) && localStorage.getItem('moy-globus-data-v1') === b2
    && st6.city(jc.id, cn) && nts.length === 1 && nts[0].text === 'старый текст' && !st6.country(de[1]) && st6.country(au.id).status === 'wish',
    `нет места: мутаторы вернули неудачу ${JSON.stringify(q)}, данные прежние`);
  ok(st6.renameCity(jc.id, cn, 'Новое имя') === true && st6.city(jc.id, 'Новое имя'), 'место есть: renameCity → true'); }
// v318 (приёмка, п. 3): перенос при запуске не записался — saved = то, что реально в хранилище (raw), откат — как при перезапуске
{ const raw = JSON.stringify({ home: null, homes: [], countries: [{ id: at[1], status: 'lived', years: [2010], cities: [{ name: 'Вена', lat: 48.2, lon: 16.37, years: [2010] }], places: [] }] });
  const set = localStorage.setItem, warn = console.warn; console.warn = () => {};
  mem.clear(); mem.set('moy-globus-data-v1', raw);
  localStorage.setItem = () => { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; };
  const st7 = new Store(catalog);
  const r = st7.setCountryYears(at[1], [2010, 2011]);
  localStorage.setItem = set; console.warn = warn;
  ok(st7.saved === raw && mem.get('moy-globus-data-v1') === raw, 'перенос не записался: saved = raw из хранилища');
  ok(r === undefined && st7.country(at[1]).status === 'visited' && st7.homes.length === 1 && st7.country(at[1]).years.join() === '2010', 'откат после неудачной записи — данные как после перезапуска (перенесённые, годы прежние)'); }
// W-169: формат копии v1 — эталон tests/fixtures/backup_v1.json читается без потерь (data = эталон после разбора);
// version 2 и не число — отказ до разбора содержимого; без version (старые копии) — принимается
{ const { BACKUP_VERSION } = await import('../js/store.js');
  const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/backup_v1.json', import.meta.url)));
  const st8 = new Store(catalog); mem.clear();
  ok(BACKUP_VERSION === 1 && fx.version === BACKUP_VERSION, 'эталон: version = BACKUP_VERSION = 1');
  ok(previewBackup(fx, st8).countries === 3, 'эталон: окно копии — 3 страны');
  st8.replace(JSON.parse(JSON.stringify(fx.data)));
  ok(JSON.stringify(st8.data) === JSON.stringify(fx.data), 'эталон: data после восстановления = эталону (без потерь и добавок)');
  const refuse = (v) => { const j = { ...fx, version: v }; try { previewBackup(j, st8); return ''; } catch (e) { return e.message; } };
  ok(/более новой версии/.test(refuse(2)) && /более новой версии/.test(refuse(99)), 'version 2 — отказ «более новой версии»');
  ok(['1', null, 0, 1.5, true].every(v => /номер формата/.test(refuse(v))), 'version не целое ≥ 1 — отказ «повреждён»');
  const nov = { ...fx }; delete nov.version;
  ok(previewBackup(nov, st8).countries === 3, 'без version — принимается как 1'); }
console.log(bad ? `store: ${bad} ошибок` : 'ok store');
process.exit(bad ? 1 : 0);
