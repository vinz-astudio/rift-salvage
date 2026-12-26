const CACHE_NAME = 'rift-bistro-v13.77';
// Music has its own store: it is fetched when first played and outlives a new game version. A changed tune needs a new name here.
const MUSIC_CACHE = 'rift-music-v1';
const PRECACHE_URLS = [
  './',
  './index.html',
  './styles.css?v=13.77',
  './lang-en.js?v=13.77',
  './i18n.js?v=13.77',
  './data.js?v=13.77',
  './items-extra.js?v=13.77',
  './recipes-ur.js?v=13.77',
  './talk-people.js?v=13.77',
  './talk-diner.js?v=13.77',
  './talk-stories.js?v=13.77',
  './talk.js?v=13.77',
  './plating-data.js?v=13.77',
  './plating.js?v=13.77',
  './iso-scene.js?v=13.77',
  './feedback.js?v=13.77',
  './adventure.js?v=13.77',
  './cloud-sync.js?v=13.77',
  './honors.js?v=13.77',
  './boards.js?v=13.77',
  './events.js?v=13.77',
  './app.js?v=13.77',
  './visit.js?v=13.77',
  './social.js?v=13.77',
  './help.js?v=13.77',
  './guide.js?v=13.77',
  './lessons.js?v=13.77',
  './install.js?v=13.77',
  './fonts/en.woff2',
  './art/plate.jpg',
  './art/greenhouse.webp',
  './art/hall.webp',
  './art/growth.webp',
  './art/tanks.webp',
  './art/walls.jpg',
  './art/wallart.png',
  './art/people.png',
  './art/sit.png',
  './art/act.png',
  './art/sit-looks.webp',
  './art/furn.png',
  './art/furn-back.webp',
  './art/outdoor.png',
  './art/details.webp',
  './art/trophies-left.webp',
  './art/asym-left.webp',
  './art/travelers.webp',
  './art/doors.webp',
  './art/furn-icons.png',
  './art/cover.jpg',
  './art/icons.png',
  './art/social-icons.png',
  './art/foes.png',
  './art/advfoes.png',
  './art/bosses.webp',
  './art/book.webp',
  './art/rare.webp',
  './art/dishes.webp',
  './art/bosses-event.webp',
  './art/advprops.png',
  './art/pack.webp',
  './art/plating-food.webp',
  './art/plating-vessels.webp',
  './art/kit.webp',
  './art/heat.webp',
  './art/shards.webp',
  './art/tap.webp',
  './art/end-back.webp',
  './art/end-zh.webp',
  './art/end-en.webp',
  './art/advcamp.png',
  './art/help/zh/start.jpg',
  './art/help/zh/diner.jpg',
  './art/help/zh/manage.jpg',
  './art/help/zh/menu.jpg',
  './art/help/zh/lab.jpg',
  './art/help/zh/workshop.jpg',
  './art/help/zh/decorate.jpg',
  './art/help/zh/farm.jpg',
  './art/help/zh/map.jpg',
  './art/help/zh/fight.jpg',
  './art/help/zh/ar.jpg',
  './art/help/zh/storage.jpg',
  './art/help/zh/trader.jpg',
  './art/help/zh/gear.jpg',
  './art/help/zh/codex.jpg',
  './art/help/zh/daily.jpg',
  './art/help/zh/social.jpg',
  './art/help/zh/event.jpg',
  './art/help/en/start.jpg',
  './art/help/en/diner.jpg',
  './art/help/en/manage.jpg',
  './art/help/en/menu.jpg',
  './art/help/en/lab.jpg',
  './art/help/en/workshop.jpg',
  './art/help/en/decorate.jpg',
  './art/help/en/farm.jpg',
  './art/help/en/map.jpg',
  './art/help/en/fight.jpg',
  './art/help/en/ar.jpg',
  './art/help/en/storage.jpg',
  './art/help/en/trader.jpg',
  './art/help/en/gear.jpg',
  './art/help/en/codex.jpg',
  './art/help/en/daily.jpg',
  './art/help/en/social.jpg',
  './art/help/en/event.jpg',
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
      Promise.all(keys.filter(k => k !== CACHE_NAME && k !== MUSIC_CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Network-first with cache fallback for offline PWA support
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('newest')) return;   // the game asks which version is online (app.js): never answered from the cache
  if (url.pathname.includes('/music/')) {
    event.respondWith(caches.open(MUSIC_CACHE).then(async cache => {
      const kept = await cache.match(event.request);
      if (kept) return kept;
      const res = await fetch(event.request);
      if (res.status === 200) event.waitUntil(cache.put(event.request, res.clone()).catch(() => {}));
      return res;
    }));
    return;
  }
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
