// v201: формат поездок города (city.trips) — старая копия без trips открывается как раньше; trips переживают экспорт → импорт;
// мусор в trips отбрасывается. Без браузера: localStorage — заглушка. Запуск: node tests/store_check.mjs (из корня)
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), key: i => [...mem.keys()][i], get length() { return mem.size; } };
globalThis.dispatchEvent = () => {}; globalThis.CustomEvent = class { constructor(t, o) { this.type = t; this.detail = o && o.detail; } };
const { Store, cityTrips, allYears } = await import('../js/store.js');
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
console.log(bad ? `store: ${bad} ошибок` : 'ok store');
process.exit(bad ? 1 : 0);
