const CACHE_NAME = 'rift-bistro-v13.10';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css?v=13.10',
  './data.js?v=13.10',
  './items-extra.js?v=13.10',
  './recipes-ur.js?v=13.10',
  './iso-scene.js?v=13.10',
  './feedback.js?v=13.10',
  './adventure.js?v=13.10',
  './cloud-sync.js?v=13.10',
  './app.js?v=13.10',
  './social.js?v=13.10',
  './art/plate.jpg',
  './art/walls.jpg',
  './art/wallart.png',
  './art/people.png',
  './art/sit.png',
  './art/act.png',
  './art/furn.png',
  './art/furn-back.png',
  './art/outdoor.png',
  './art/furn-icons.png',
  './art/cover.jpg',
  './art/icons.png',
  './art/social-icons.png',
  './art/foes.png',
  './art/advfoes.png',
  './art/advprops.png',
  './art/advcamp.png',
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
  if (new URL(event.request.url).origin !== self.location.origin) return;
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
