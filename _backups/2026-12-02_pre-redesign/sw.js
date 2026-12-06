// Student Life Planner - Service Worker
const CACHE_NAME = 'slp-static-v1';
const STATIC_ASSETS = [
  './assets/css/style.css',
  './assets/js/audio.js',
  './assets/js/i18n.js',
  './assets/js/prayer.js',
  './assets/js/export.js',
  './assets/js/app.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  // Never cache API requests or sensitive auth data
  if (e.request.url.includes('/api/')) {
    return;
  }
  e.respondWith(
    caches.match(e.request).then((res) => res || fetch(e.request))
  );
});
