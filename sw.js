const CACHE_NAME = 'rift-bistro-v10.1';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css?v=10.1',
  './data.js?v=10.1',
  './items-extra.js?v=10.1',
  './recipes-ur.js?v=10.1',
  './iso-scene.js?v=10.1',
  './feedback.js?v=10.1',
  './app.js?v=10.1',
  './art/town.jpg',
  './art/people.png',
  './art/furn.png',
  './art/furn-icons.png',
  './art/cover.jpg',
  './art/icons.png',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first with cache fallback for offline PWA support
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const req = event.request.mode === 'navigate'
    ? new Request(event.request, { cache: 'no-store' })
    : event.request;
  event.respondWith(
    fetch(req)
      .then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('./index.html')))
  );
});
