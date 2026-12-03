// Офлайн-кэш World. Оболочка приложения — сначала из кэша (мгновенный запуск даже при плохой связи),
// в фоне — проверка обновлений. Страница — сеть с таймаутом 2,5 с, иначе кэш.
const VERSION = 'world-v38';
const SHELL = ['./', 'index.html', 'css/app.css', 'js/app.js', 'js/globe.js', 'js/store.js', 'js/cards.js', 'js/navicons.js', 'js/earth.js', 'js/geo.js',
  'data/catalog.json', 'data/borders-lo.json', 'data/borders-hi.json', 
  'manifest.webmanifest', 'fonts/onest.woff', 'fonts/cormorant.woff',
  'img/earth-night.jpg', 'img/earth-day.jpg', 'img/earth-water.png',
  'icons/apple-touch-icon-5.png', 'icons/icon-192-5.png', 'icons/icon-512-5.png', 'icons/icon-512-maskable-5.png', 'icons/favicon-32-5.png'];

self.addEventListener('install', e => {
  // новая версия ставится целиком, одним набором файлов
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (url.origin !== location.origin || req.method !== 'GET') return;
  if (req.mode === 'navigate') {
    e.respondWith(Promise.race([fetch(req), timeout(2500)]).catch(() => caches.match('index.html', { cacheName: VERSION })));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true, cacheName: VERSION }).then(hit => hit || fetch(req)));
});
