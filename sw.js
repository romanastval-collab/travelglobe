// Офлайн-кэш World. Вся оболочка (и сама страница index.html) — из кэша ОДНОЙ версии: страница и скрипты
// всегда из одного набора, без смешения «новый index + старый app.js». Сеть нужна только для проверки
// обновления: браузер сам сверяет sw.js; новая версия скачивается целиком в свой кэш, после активации
// приложение предлагает «Обновить», и после перезагрузки всё открывается уже из нового набора.
const VERSION = 'world-v418';
const SHELL = ['./', 'index.html', 'css/dawn.css', 'css/home382.css', 'css/app.css', 'js/app.js', 'js/still389.js', 'css/still389.css', 'css/surfaces390.css', 'css/titan-precision-nav.css', 'css/titan-precision-countries.css', 'css/titan-precision-path.css', 'css/titan-precision-plans.css', 'css/titan-precision-add.css', 'css/titan-precision-empty-rhythm.css', 'css/titan-precision-profile.css', 'css/titan-precision-controls.css', 'css/travel-profile-415.css', 'js/still388.js', 'js/still396.js', 'css/still388.css', 'css/rim395.css', 'css/sky396.css', 'css/sky400.css', 'js/sky400.js', 'css/sky401.css', 'js/sky401.js', 'js/approach387.js', 'js/approach386.js', 'js/approach385.js', 'js/globe.js', 'js/store.js', 'js/cards.js', 'js/travel-grid-approved.js', 'js/navicons.js', 'js/earth.js', 'js/geo.js', 'js/theme.js', 'js/tabbar.js', 'js/boot.js', 'js/fields.js', 'js/fields-worker.js', 'js/geo10.js', 'js/relief.js', 'js/pass.js', 'js/bench.js', 'css/tabbar.css', 'css/light.css', 'css/art.css',
  'data/catalog.json', 'data/capitals.json', 'data/population.json', 'data/area.json', 'data/popular-cities.json',
  'manifest.webmanifest', 'manifest-globe.webmanifest', 'manifest-globe-light.webmanifest', 'icons/favicon-32-11.png', 'icons/favicon-32-11-globe.png', 'icons/favicon-32-11-globe-light.png',
  'icons/apple-touch-icon-11.png', 'icons/apple-touch-icon-11-globe.png', 'icons/apple-touch-icon-11-globe-light.png'];
// v158: тяжёлое (снимки Земли, границы, шрифт, превью, большие иконки) — в своём постоянном кэше, НЕ качается заново
// с каждой версией (раньше каждое обновление тянуло ~5,7 МБ). Поменялся такой файл — поднять MEDIA (world-media-N)
const MEDIA = 'world-media-3';   // v187: новые иконки -11 докачиваются установкой (только недостающие), без повторной загрузки 5,7 МБ
// v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр тоже не считать Кипр», «Сахара ок»): data/borders-lo/hi
// поменялись (Крым у России, Северный Кипр — отдельный ключ NCY, вся Западная Сахара — EH) — MEDIA поднят до 3: ≈2,4 МБ один раз заново
// v327 (Роман: «Спорные земли — одно правило везде»): data/borders-lo/hi поменялись (спорные земли «как у ООН») — MEDIA поднят до 2:
// телефон один раз заново качает MEDIA_SHELL (≈2,4 МБ: границы, шрифт, иконки); старый world-media-1 удаляется при активации
// v27x (Роман 17.12): «Спутник» и «День и ночь» убраны из приложения — снимки Земли (earth-day-marble 1,0 МБ, earth-night 0,5 МБ,
// earth-night-2k 0,15 МБ) и превью трёх глобусов (prev-*) при установке больше не качаются; файлы в репозитории оставлены
// («потом может быть вернёмся»). MEDIA поднимать только при смене файлов MEDIA_SHELL — это перекачка ~2,4 МБ (границы, шрифт, иконки)
const MEDIA_SHELL = ['data/borders-lo.json', 'data/borders-hi.json', 'fonts/manrope.woff2',
  'icons/icon-192-11.png', 'icons/icon-512-11.png', 'icons/icon-512-maskable-11.png', 'icons/icon-192-11-globe.png', 'icons/icon-512-11-globe.png', 'icons/icon-512-maskable-11-globe.png',
  'icons/icon-192-11-globe-light.png', 'icons/icon-512-11-globe-light.png', 'icons/icon-512-maskable-11-globe-light.png',
  // W-200 (Роман 20.12: «глобусы … очень сильно грузятся»): превью «Выбора глобуса» (2 × ≈ 7 КБ) — в постоянном кэше, раньше каждый
  // показ шёл в сеть. Файлы новые для кэша, а не изменённые: putMissing докачает только их, MEDIA не поднимается (2,4 МБ не перекачиваются).
  // Поменяется сама картинка — дать файлу новое имя (или поднять MEDIA)
  'img/prev-skin-b.webp', 'img/prev-skin-g.webp'];
// по требованию (нужны редко) — кладутся в тот же постоянный кэш при первом обращении. v27x: только дневной снимок для карточек
// «Поделиться» (earthSnapshot в app.js: страна, город); маска воды и превью глобусов не нужны «Паспорту»
const MEDIA_LAZY = ['img/earth-day.jpg'];   // v297: карта убрана — превью «Вида» не кэшируем
const isMedia = (p) => [...MEDIA_SHELL, ...MEDIA_LAZY].some(u => p.endsWith('/' + u));
// v196: флаги шторок (img/flags/xx.webp, 250 шт., ~0,2 МБ) — свой постоянный кэш.
// v197 (Роман: «загрузить сразу все флаги, чтобы не было эмодзи»): докачиваются все недостающие флаги — один раз
// (дальше они уже в кэше и с новыми версиями не качаются). Вместе с ними — квадратные флаги пинов на глобусе
// (img/flags-1x1/xx.webp, flag-icons, 250 шт., ~0,4 МБ). Установку НЕ задерживают (500 файлов при установке: 2 → 17 с
// на медленной сети, а прерванная установка начинается заново): качаются сразу после активации и по сигналу приложения
// 'flags' при каждом запуске (app.js) — что уже есть, не качается. Не скачался какой-то флаг — ничего не ломается:
// он докачается при следующем запуске или при первом показе (fetch ниже)
// MEDIA поднимать только при смене файлов MEDIA_SHELL — это перекачка ~2,4 МБ. Поменялись картинки флагов — поднять FLAGS (world-flags-N)
// v233: флаги — набор flag-icons как у Codex: img/flags-svg/4x3 (списки) и img/flags-svg/1x1 (пины), SVG, а 52 флага с гербами —
// webp 192 px (FLAG_RASTER — тот же список, что в js/globe.js; сверяет tests/flags_check.mjs). Всего ~0,85 МБ (было ~0,62 МБ webp).
// Новый кэш world-flags-2: старый (img/flags, img/flags-1x1) удаляется при активации; докачка — как раньше, после активации
// и по сигналу 'flags', по 8 файлов, установку не задерживает
const FLAGS = 'world-flags-2';
// v236: данные нового глобуса (pO) — поля img/fv, рельеф мест img/pk, высоты img/hl2.webp, контуры data/geo — ~9 МБ.
// При установке НЕ качаются: свой постоянный кэш, кладутся при первом обращении (по мере приближения). Поменялись — поднять GLOBE
// v327 (Роман: «Спорные земли — одно правило везде»): поля — img/fv3, в img/fields_ids.json добавлено Косово (XK) — GLOBE поднят до 2:
// иначе телефон взял бы старый список номеров из кэша; старый world-globe-1 (≈ 16 МБ) удаляется при активации, данные глобуса
// докачиваются заново по мере показа
// v346 (было v333 в ветке; Роман: «4 ок» — снимок Земли 2048 с мип-уровнями): высоты — новый файл img/hl6-2048.webp (1,8 МБ) в кэше GLOBE;
// прежний img/hl6.webp (4,9 МБ) из кэша глобуса убирается при активации (ниже) — только когда новый уже лежит в кэше;
// новый кладётся в кэш ещё при установке (install, GLOBE_SHELL), чтобы после обновления рельеф был и без сети
const HL = 'img/hl6-2048.webp';
// v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр … Отдельная территория», «Сахара ок»):
// поля — img/fv4, в img/fields_ids.json — Северный Кипр (NCY = 251), контуры data/geo поменялись — GLOBE поднят до 3 (данные глобуса
// докачаются заново по мере показа; прежний world-globe-2 удаляется при активации)
const GLOBE = 'world-globe-3';
// v347 (было v330 в ветке; приёмка: офлайн при первом запуске новой версии): новый GLOBE после активации пуст, а прежний удалён — без
// сети поля бы не загрузились. Основа полей (номера стран, оглавление блоков, весь мир 4096×2048, ≈0,9 МБ) и высоты HL (v346, ≈1,8 МБ)
// кладутся в GLOBE при установке — как MEDIA_SHELL: только недостающие, по адресу с ?v=NNN и cache: 'reload', ошибка любого файла —
// установка не удаётся
// v418: и линии границ с контурами стран 1:10m (уровень 1, ≈0,8 МБ) — иначе без сети обводка страны шла по грубым borders-hi мимо заливки
const GLOBE_SHELL = ['img/fields_ids.json', 'img/fv4/blocks.json', 'img/fv4/base.webp', HL,
  'data/geo/index.json', 'data/geo/lines.json', 'data/geo/c1_0_0.json', 'data/geo/c1_0_1.json', 'data/geo/c1_1_0.json',
  'data/geo/c1_1_1.json', 'data/geo/c1_2_0.json', 'data/geo/c1_2_1.json', 'data/geo/c1_3_0.json', 'data/geo/c1_3_1.json'];
const isGlobe = (p) => /\/(img\/(fv[2-4]?|pk)\/[^/]+|img\/(hl[2-6]|hl6-2048|ice6)\.webp|img\/fields_ids\.json|data\/geo\/[^/]+)$/.test(p);
const FLAG_RASTER = new Set('ad af as aw bm bn bo br bt bz dm do ec eg es fj fk gs gt hr ht im io ir je kh ky kz li lk md me mp mt mx ni om pn pt py rs sa sm sv sx tc tm va vg vi xk zw'.split(' '));
const FLAG_CODES = 'ad ae af ag ai al am ao aq ar as at au aw ax az ba bb bd be bf bg bh bi bj bl bm bn bo bq br bs bt bv bw by bz ca cc cd cf cg ch ci ck cl cm cn co cr cu cv cw cx cy cz de dj dk dm do dz ec ee eg eh er es et fi fj fk fm fo fr ga gb gd ge gf gg gh gi gl gm gn gp gq gr gs gt gu gw gy hk hm hn hr ht hu id ie il im in io iq ir is it je jm jo jp ke kg kh ki km kn kp kr kw ky kz la lb lc li lk lr ls lt lu lv ly ma mc md me mf mg mh mk ml mm mn mo mp mq mr ms mt mu mv mw mx my mz na nc ne nf ng ni nl no np nr nu nz om pa pe pf pg ph pk pl pm pn pr ps pt pw py qa re ro rs ru rw sa sb sc sd se sg sh si sj sk sl sm sn so sr ss st sv sx sy sz tc td tf tg th tj tk tl tm tn to tr tt tv tw tz ua ug um us uy uz va vc ve vg vi vn vu wf ws xc xk ye yt za zm zw'.split(' ');
const FLAG_FILES = FLAG_CODES.flatMap(k => ['4x3', '1x1'].map(d => `img/flags-svg/${d}/${k}.${FLAG_RASTER.has(k) ? 'webp' : 'svg'}`));
const isFlag = (p) => /\/img\/flags-svg\/(4x3|1x1)\/[a-z]{2}\.(svg|webp)$/.test(p);
// недостающие флаги — по одному, 8 запросов одновременно; ошибка одного файла не мешает остальным
let flagsRun = null;
const cacheFlags = () => flagsRun || (flagsRun = cacheFlags0().catch(() => {}).finally(() => { flagsRun = null; }));
async function cacheFlags0() {
  const c = await caches.open(FLAGS);
  const have = new Set((await c.keys()).map(r => new URL(r.url).pathname));
  const miss = FLAG_FILES.filter(u => !have.has(new URL(u, location).pathname));
  let i = 0;
  const worker = async () => {
    while (i < miss.length) {
      const u = miss[i++];
      try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch (_) { /* докачается позже */ }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
}

// v232 (S-033): набор своей версии качается по адресам с меткой ?v=NNN (мимо кэша браузера и CDN Pages, где после быстрой серии
// выкладок мог лежать файл прошлой версии) и кладётся в кэш по чистому пути. Скачанный js/app.js сверяется с номером версии: не та
// версия или ошибка сети — установка не удаётся, телефон остаётся на прежнем целом наборе (а не на смеси «новый sw + старый store.js»)
const V = VERSION.replace('world-v', '');
async function putShell() {
  const got = await Promise.all(SHELL.map(async u => {
    const r = await fetch(new Request(`${u}${u.includes('?') ? '&' : '?'}v=${V}`, { cache: 'reload' }));
    if (!r.ok) throw new Error(`${u}: ${r.status}`);
    return [u, r];
  }));
  const app = got.find(([u]) => u === 'js/app.js');
  if (!app || !(await app[1].clone().text()).includes(`const VERSION = '${V}';`)) throw new Error('js/app.js другой версии');
  const c = await caches.open(VERSION);   // кэш версии создаётся, только когда весь набор скачан и сверен
  await Promise.all(got.map(([u, r]) => c.put(u, r)));
}
// v327: недостающие файлы постоянного кэша (MEDIA_SHELL; v347: и GLOBE_SHELL) — как SHELL (v232): по адресу с ?v=NNN и cache: 'reload'
// (мимо кэша браузера и CDN, где мог лежать файл прошлой выкладки), в кэш — по чистому пути; ошибка любого файла — установка не удаётся
async function putMissing(name, list) {
  const c = await caches.open(name);
  const miss = []; for (const u of list) if (!(await c.match(u, { ignoreSearch: true }))) miss.push(u);
  const got = await Promise.all(miss.map(async u => {
    const r = await fetch(new Request(`${u}?v=${V}`, { cache: 'reload' }));
    if (!r.ok) throw new Error(`${u}: ${r.status}`);
    return [u, r];
  }));
  await Promise.all(got.map(([u, r]) => c.put(u, r)));
}
// навигация: из кэша — только сама страница (./ и index.html, с любыми ?параметрами); другие адреса сайта — из сети (S-037)
const PAGE = new Set([new URL('./', location).pathname, new URL('index.html', location).pathname]);
self.addEventListener('install', e => {
  // код ставится целиком, одним набором файлов своей версии; тяжёлое докачивается в постоянный кэш, только если его там нет
  e.waitUntil(Promise.all([
    putShell(),
    putMissing(MEDIA, MEDIA_SHELL),   // v327: раньше addAll брал из HTTP-кэша (см. putMissing)
    // v347 (было v330 в ветке): основа полей — офлайн с первого запуска новой версии; v346: и высоты img/hl6-2048.webp (HL в GLOBE_SHELL):
    // GLOBE в v347 новый (world-globe-3), прежний удаляется при активации — без этого запуск без сети остался бы без полей и рельефа
    putMissing(GLOBE, GLOBE_SHELL),
  ]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== MEDIA && k !== FLAGS && k !== GLOBE).map(k => caches.delete(k))))
    // v313: поля переехали в img/fv2 (перепечка рельефа) — старые img/fv из кэша глобуса убираем (≈ 14 МБ места на телефоне)
    // v346: и прежние высоты img/hl6.webp 4096×2048 (≈ 4,9 МБ; теперь грузится img/hl6-2048.webp; ?hl=4096 для сравнения скачает его заново)
    // (hl6.webp — только если hl6-2048.webp уже в кэше, его кладёт install выше)
    .then(() => caches.open(GLOBE)).then(c => c.match(HL, { ignoreSearch: true }).then(hl => c.keys().then(rs => Promise.all(rs.filter(r => /\/img\/fv\//.test(r.url) || (hl && /\/img\/hl6\.webp/.test(r.url))).map(r => c.delete(r)))))).catch(() => { })
    .then(() => self.clients.claim()));
  cacheFlags();   // v197: не ждём — активация не задерживается; гарантию даёт сигнал 'flags' от приложения
});
self.addEventListener('message', e => {
  if (e.data === 'flags') e.waitUntil(cacheFlags());
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin || req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    if (!PAGE.has(url.pathname)) return;   // v232: /help.html и т. п. — из сети (страница спасения не подменяется на index.html)
    // страница — из кэша своей версии; сеть — только если кэша ещё нет (первый запуск)
    e.respondWith(caches.match('index.html', { cacheName: VERSION }).then(hit => hit || fetch(req)));
    return;
  }
  if (isFlag(url.pathname)) {
    e.respondWith(caches.open(FLAGS).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (isGlobe(url.pathname)) {
    e.respondWith(caches.open(GLOBE).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (isMedia(url.pathname)) {
    e.respondWith(caches.open(MEDIA).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName: VERSION }).then(hit => hit || fetch(req)));
});
