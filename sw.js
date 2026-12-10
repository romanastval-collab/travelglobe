// Офлайн-кэш World. Вся оболочка (и сама страница index.html) — из кэша ОДНОЙ версии: страница и скрипты
// всегда из одного набора, без смешения «новый index + старый app.js». Сеть нужна только для проверки
// обновления: браузер сам сверяет sw.js; новая версия скачивается целиком в свой кэш, после активации
// приложение предлагает «Обновить», и после перезагрузки всё открывается уже из нового набора.
const VERSION = 'world-v150';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/globe.js', 'js/store.js', 'js/cards.js', 'js/navicons.js', 'js/earth.js', 'js/geo.js', 'js/theme.js', 'js/tabbar.js', 'css/tabbar.css', 'css/light.css',
  'data/catalog.json', 'data/borders-lo.json', 'data/borders-hi.json', 'data/capitals.json', 'data/population.json', 'data/area.json', 'data/popular-cities.json',
  'manifest.webmanifest', 'manifest-light.webmanifest', 'fonts/manrope.woff2',
  'img/earth-night.jpg', 'img/earth-day.jpg', 'img/earth-water.png', 'img/earth-night-2k.jpg', 'img/prev-night.webp', 'img/prev-day.webp', 'img/prev-scheme.webp',
  'img/prev-marble-day.webp', 'img/prev-marble-night.webp', 'img/prev-marble-scheme.webp',
  'img/prev-ddeep-day.webp', 'img/prev-ddeep-night.webp', 'img/prev-ddeep-scheme.webp',
  // v139: иконка «Спутник» — тёмная (-10) и светлая (-10-light), выбор в «Оформлении»
  'icons/apple-touch-icon-10.png', 'icons/icon-192-10.png', 'icons/icon-512-10.png', 'icons/icon-512-maskable-10.png', 'icons/favicon-32-10.png',
  'icons/apple-touch-icon-10-light.png', 'icons/icon-192-10-light.png', 'icons/icon-512-10-light.png', 'icons/icon-512-maskable-10-light.png', 'icons/favicon-32-10-light.png'];
const LAZY = ['img/earth-day-marble.webp'];   // v133: один снимок Земли на обе темы

self.addEventListener('install', e => {
  // новая версия ставится целиком, одним набором файлов
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin || req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    // страница — из кэша своей версии; сеть — только если кэша ещё нет (первый запуск)
    e.respondWith(caches.match('index.html', { cacheName: VERSION }).then(hit => hit || fetch(req)));
    return;
  }
  // v125: снимок светлой темы (≈1 МБ) не входит в SHELL — его качают только те, кто включил светлую тему; при первой загрузке
  // кладётся в кэш своей версии и дальше открывается без сети
  if (LAZY.some(u => url.pathname.endsWith('/' + u))) {
    e.respondWith(caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(r => { if (r.ok) c.put(req, r.clone()); return r; }))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName: VERSION }).then(hit => hit || fetch(req)));
});
