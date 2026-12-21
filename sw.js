// Кэш интерфейса: приложение открывается из памяти телефона мгновенно,
// а свежая версия страницы тихо скачивается в фоне к следующему запуску.
// Запросы к Google (данные) сюда не попадают - они всегда идут в сеть.
const CACHE = 'finly-v2';
const SHELL = ['./', './index.html', './manifest.json', './icon-180.png', './icon-192.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); })); }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  const font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !font) return;

  e.respondWith(caches.open(CACHE).then(function (cache) {
    return cache.match(req, { ignoreSearch: same }).then(function (hit) {
      // Свои файлы всегда сверяем с сервером в обход кэша браузера,
      // иначе новая версия может доходить до телефона только через 10 минут.
      const net = fetch(same ? new Request(req.url, { cache: 'no-cache' }) : req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
        return res;
      }).catch(function () { return hit; });
      if (hit) { e.waitUntil(net); return hit; }
      return net;
    });
  }));
});
