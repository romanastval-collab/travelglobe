// Офлайн-кэш World. Вся оболочка (и сама страница index.html) — из кэша ОДНОЙ версии: страница и скрипты
// всегда из одного набора, без смешения «новый index + старый app.js». Сеть нужна только для проверки
// обновления: браузер сам сверяет sw.js; новая версия скачивается целиком в свой кэш, после активации
// приложение предлагает «Обновить», и после перезагрузки всё открывается уже из нового набора.
const VERSION = 'world-v196';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/globe.js', 'js/store.js', 'js/cards.js', 'js/navicons.js', 'js/earth.js', 'js/geo.js', 'js/theme.js', 'js/tabbar.js', 'js/boot.js', 'css/tabbar.css', 'css/light.css', 'css/art.css',
  'data/catalog.json', 'data/capitals.json', 'data/population.json', 'data/area.json', 'data/popular-cities.json',
  'manifest.webmanifest', 'manifest-globe.webmanifest', 'manifest-globe-light.webmanifest', 'icons/favicon-32-11.png', 'icons/favicon-32-11-globe.png', 'icons/favicon-32-11-globe-light.png',
  'icons/apple-touch-icon-11.png', 'icons/apple-touch-icon-11-globe.png', 'icons/apple-touch-icon-11-globe-light.png'];
// v158: тяжёлое (снимки Земли, границы, шрифт, превью, большие иконки) — в своём постоянном кэше, НЕ качается заново
// с каждой версией (раньше каждое обновление тянуло ~5,7 МБ). Поменялся такой файл — поднять MEDIA (world-media-N)
const MEDIA = 'world-media-1';   // v187: новые иконки -11 докачиваются установкой (только недостающие), без повторной загрузки 5,7 МБ
const MEDIA_SHELL = ['img/earth-day-marble.webp', 'img/earth-night.jpg', 'img/earth-night-2k.jpg', 'data/borders-lo.json', 'data/borders-hi.json', 'fonts/manrope.woff2',
  'img/prev-marble-day.webp', 'img/prev-marble-night.webp', 'img/prev-marble-scheme.webp',
  'img/prev-ddeep-day.webp', 'img/prev-ddeep-night.webp', 'img/prev-ddeep-scheme.webp',
  'icons/icon-192-11.png', 'icons/icon-512-11.png', 'icons/icon-512-maskable-11.png', 'icons/icon-192-11-globe.png', 'icons/icon-512-11-globe.png', 'icons/icon-512-maskable-11-globe.png',
  'icons/icon-192-11-globe-light.png', 'icons/icon-512-11-globe-light.png', 'icons/icon-512-maskable-11-globe-light.png'];
// по требованию (нужны редко: «Поделиться», старые превью) — кладутся в тот же постоянный кэш при первом обращении
const MEDIA_LAZY = ['img/earth-day.jpg', 'img/earth-water.png', 'img/prev-night.webp', 'img/prev-day.webp', 'img/prev-scheme.webp'];
const isMedia = (p) => [...MEDIA_SHELL, ...MEDIA_LAZY].some(u => p.endsWith('/' + u));
// v196: флаги шторок (img/flags/xx.webp, 250 шт., ~0,2 МБ) — свой постоянный кэш, кладутся по запросу (без 250 запросов при установке).
// MEDIA не переименовывать: иначе перекачка 5,7 МБ. Поменялись картинки флагов — поднять FLAGS (world-flags-N)
const FLAGS = 'world-flags-1';
const isFlag = (p) => /\/img\/flags\/[a-z]{2}\.webp$/.test(p);

self.addEventListener('install', e => {
  // код ставится целиком, одним набором файлов своей версии; тяжёлое докачивается в постоянный кэш, только если его там нет
  e.waitUntil(Promise.all([
    caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))),
    caches.open(MEDIA).then(async c => { const miss = []; for (const u of MEDIA_SHELL) if (!(await c.match(u, { ignoreSearch: true }))) miss.push(u); if (miss.length) await c.addAll(miss); }),
  ]).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== MEDIA && k !== FLAGS).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin || req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // страница — из кэша своей версии; сеть — только если кэша ещё нет (первый запуск)
    e.respondWith(caches.match('index.html', { cacheName: VERSION }).then(hit => hit || fetch(req)));
    return;
  }
  if (isFlag(url.pathname)) {
    e.respondWith(caches.open(FLAGS).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  if (isMedia(url.pathname)) {
    e.respondWith(caches.open(MEDIA).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName: VERSION }).then(hit => hit || fetch(req)));
});
