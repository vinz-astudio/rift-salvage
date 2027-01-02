const CACHE_NAME = 'rift-bistro-v14.50';
// Music has its own store: it is fetched when first played and outlives a new game version. A changed tune needs a new name here.
const MUSIC_CACHE = 'rift-music-v1';
// Pictures have their own store too. A new version fetches only the ones that changed (art-sums.json),
// so that an update costs a few kilobytes and not all eight megabytes again. While the game runs they come from the phone, never from the network first.
const ART_CACHE = 'rift-art-v1', isArt = path => /\/(art|fonts)\//.test(path);
const PRECACHE_URLS = [
  './',
  './styles.css?v=14.50',
  './lang-en.js?v=14.50',
  './i18n.js?v=14.50',
  './data.js?v=14.50',
  './items-extra.js?v=14.50',
  './recipes-ur.js?v=14.50',
  './dish-notes.js?v=14.50',
  './talk-people.js?v=14.50',
  './talk-diner.js?v=14.50',
  './talk-stories.js?v=14.50',
  './talk.js?v=14.50',
  './quests.js?v=14.50',
  './plating-data.js?v=14.50',
  './plating.js?v=14.50',
  './iso-scene.js?v=14.50',
  './feedback.js?v=14.50',
  './adventure.js?v=14.50',
  './cloud-sync.js?v=14.50',
  './honors.js?v=14.50',
  './boards.js?v=14.50',
  './fun.js?v=14.50',
  './events.js?v=14.50',
  './duel.js?v=14.50',
  './duel-stage.js?v=14.50',
  './app.js?v=14.50',
  './visit.js?v=14.50',
  './social.js?v=14.50',
  './help.js?v=14.50',
  './guide.js?v=14.50',
  './story.js?v=14.50',
  './lessons.js?v=14.50',
  './install.js?v=14.50',
  './fonts/en.woff2',
  './fonts/icons.woff2',
  './art/plate.jpg',
  './art/radar-scene.webp',
  './art/radar-marsh.webp',
  './art/radar-city.webp',
  './art/radar-scrap.webp',
  './art/radar-cockpit.webp',
  './art/radar-device.webp', './art/radar-plate.webp',
  './art/greenhouse.webp',
  './art/hall.webp',
  './art/growth.webp',
  './art/tanks.webp',
  './art/walls.jpg',
  './art/wallart.png',
  './art/puffer-wall.webp',
  './art/people.png',
  './art/sit.png',
  './art/act.png',
  './art/sit-looks.webp',
  './art/sit-walkers.webp',
  './art/sit-feet.webp',
  './art/lift.webp',
  './art/furn.png',
  './art/furn-back.webp',
  './art/outdoor.png',
  './art/details.webp',
  './art/rugs.webp',
  './art/trophies-left.webp',
  './art/asym-left.webp',
  './art/asym-back.webp',
  './art/travelers.webp',
  './art/doors.webp',
  './art/furn-icons.png',
  './art/cover.jpg',
  './art/quest-cover-quest.webp',
  './art/quest-cover-diner.webp',
  './art/quest-cover-trip.webp',
  './art/quest-cover-farm.webp',
  './art/icons.png',
  './art/social-icons.png',
  './art/rating-icons.webp',
  './art/foes.png',
  './art/advfoes.png',
  './art/bosses.webp',
  './art/book.webp',
  './art/chest.webp',
  './art/rare.webp',
  './art/recipe-page.webp',
  './art/pencil.webp',
  './art/bosses-event.webp',
  './art/fun-bosses.webp',
  './art/fun-dial.webp',
  './art/fun-tubes.webp',
  './art/excuse-cards.webp',
  './art/excuse-ribbon.webp',
  './art/advprops.png',
  './art/trip-back.webp',
  './art/trip-front.webp',
  './art/trip-loot.webp',
  './art/pack.webp',
  './art/plating-food.webp',
  './art/plating-vessels.webp',
  './art/kit.webp',
  './art/frames.webp',
  './art/medals.webp',
  './art/heat.webp',
  './art/shards.webp',
  './art/tap.webp',
  './art/end-back.webp',
  './art/end-zh.webp',
  './art/end-en.webp',
  './art/duel-stage.webp',
  './art/duel-tofu.webp',
  './art/duel-ring.webp',
  './art/sign-wood.webp',
  './art/sign-arch.webp',
  './art/sign-wide.webp',
  './art/sign-neon.webp',
  './art/sign-rift.webp',
  './art/duel-top.webp',
  './art/duel-side.webp',
  './art/duel-low.webp',
  './art/duel-wipe.webp',
  './art/duel-knife.webp',
  './art/duel-words.webp',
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
  './art/help/zh/chest.jpg',
  './art/help/zh/storage.jpg',
  './art/help/zh/trader.jpg',
  './art/help/zh/gear.jpg',
  './art/help/zh/codex.jpg',
  './art/help/zh/daily.jpg',
  './art/help/zh/social.jpg', './art/help/zh/duel.jpg',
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
  './art/help/en/chest.jpg',
  './art/help/en/storage.jpg',
  './art/help/en/trader.jpg',
  './art/help/en/gear.jpg',
  './art/help/en/codex.jpg',
  './art/help/en/daily.jpg',
  './art/help/en/social.jpg', './art/help/en/duel.jpg',
  './art/help/en/event.jpg',
  './art/story/thumb/blank.webp', './art/story/thumb/cake.webp', './art/story/thumb/circles.webp', './art/story/thumb/cloak.webp',
  './art/story/thumb/copies.webp', './art/story/thumb/crate.webp', './art/story/thumb/cure.webp', './art/story/thumb/dayoff.webp',
  './art/story/thumb/elder.webp', './art/story/thumb/feast.webp', './art/story/thumb/fire.webp', './art/story/thumb/gate.webp',
  './art/story/thumb/halves.webp', './art/story/thumb/helpers.webp', './art/story/thumb/inspector.webp', './art/story/thumb/lamp.webp',
  './art/story/thumb/letter.webp', './art/story/thumb/lick.webp', './art/story/thumb/map.webp', './art/story/thumb/menu.webp',
  './art/story/thumb/page.webp', './art/story/thumb/paint.webp', './art/story/thumb/peach.webp', './art/story/thumb/plan.webp',
  './art/story/thumb/plates.webp', './art/story/thumb/puffer.webp', './art/story/thumb/return.webp', './art/story/thumb/rice.webp',
  './art/story/thumb/rumor.webp', './art/story/thumb/seeds.webp', './art/story/thumb/snow.webp', './art/story/thumb/sprout.webp',
  './art/story/thumb/street.webp', './art/story/thumb/taste.webp', './art/story/thumb/trial.webp', './art/story/thumb/water.webp',
  './art/story/blank.webp', './art/story/cake.webp', './art/story/circles.webp', './art/story/cloak.webp',
  './art/story/copies.webp', './art/story/crate.webp', './art/story/cure.webp', './art/story/dayoff.webp',
  './art/story/elder.webp', './art/story/feast.webp', './art/story/fire.webp', './art/story/full.webp',
  './art/story/gate.webp', './art/story/halves.webp', './art/story/helpers.webp', './art/story/inspector.webp',
  './art/story/lamp.webp', './art/story/letter.webp', './art/story/lick.webp', './art/story/lid.webp',
  './art/story/map.webp', './art/story/menu.webp', './art/story/mom.webp', './art/story/offer.webp',
  './art/story/page.webp', './art/story/pages.webp', './art/story/paint.webp', './art/story/peach.webp',
  './art/story/plan.webp', './art/story/plates.webp', './art/story/puffer.webp', './art/story/return.webp',
  './art/story/rice.webp', './art/story/road.webp', './art/story/rumor.webp', './art/story/seeds.webp',
  './art/story/snow.webp', './art/story/sprout.webp', './art/story/street.webp', './art/story/taken.webp',
  './art/story/taste.webp', './art/story/trial.webp', './art/story/water.webp',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

const full = url => new URL(url, self.location).href;
async function sumOf(res) {
  const told = res.headers.get('x-sum'); if (told) return told;
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()))].slice(0, 8).map(n => n.toString(16).padStart(2, '0')).join('');
}
// Stores a picture together with its fingerprint, worked out from what really arrived: a copy that is still the old one is found again next time.
async function keepArt(cache, url, res) {
  const body = await res.arrayBuffer(), type = res.headers.get('content-type') || '', x = await sumOf(new Response(body));
  await cache.put(url, new Response(body, { headers: { 'content-type': type, 'x-sum': x } }));
}
// Brings the stored pictures up to date: art-sums.json (tools/art-sums.py) tells which ones changed, and only those are fetched.
async function freshArt(cache, url, sums) {
  const kept = await cache.match(url), old = kept || await caches.match(url), want = sums[new URL(url).pathname.slice(new URL('./', self.location).pathname.length)];      // old: the store of versions up to v13.78
  if (old && (!want || await sumOf(old) === want)) { if (!kept) await keepArt(cache, url, old); return; }
  const res = await fetch(url, { cache: 'no-cache' }).catch(() => null);
  if (res?.status === 200) await keepArt(cache, url, res);
  else if (!old) throw new Error('no picture: ' + url);
  else if (!kept) await keepArt(cache, url, old);
}
// Six at a time: a phone line is not blocked for the game itself.
async function freshAll(urls) {
  const cache = await caches.open(ART_CACHE), left = urls.map(full), sums = await fetch('./art-sums.json', { cache: 'no-store' }).then(res => res.ok ? res.json() : {}, () => ({}));
  await Promise.all(Array.from({ length: 6 }, async () => { while (left.length) await freshArt(cache, left.shift(), sums); }));
}
const ART_URLS = PRECACHE_URLS.filter(isArt), CODE_URLS = PRECACHE_URLS.filter(url => !isArt(url));

self.addEventListener('install', event => {
  event.waitUntil(
    Promise.all([caches.open(CACHE_NAME).then(cache => cache.addAll(CODE_URLS)), freshAll(ART_URLS)]).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (![CACHE_NAME, MUSIC_CACHE, ART_CACHE].includes(k)) await caches.delete(k);
    const art = await caches.open(ART_CACHE), wanted = new Set(ART_URLS.map(full));
    for (const req of await art.keys()) if (!wanted.has(req.url)) await art.delete(req);
    await self.clients.claim();
  })());
});

let compared = false;
// The page itself: network-first with cache fallback for offline PWA support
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
  if (isArt(url.pathname)) {
    // From the phone at once. Once per launch the list of fingerprints is read, so a redrawn picture is there at the next launch.
    event.respondWith(caches.open(ART_CACHE).then(async cache => {
      const kept = await cache.match(url.href);
      if (!compared) { compared = true; event.waitUntil(new Promise(go => setTimeout(go, 8000)).then(() => freshAll(ART_URLS)).catch(() => {})); }
      return kept || fetch(event.request);
    }));
    return;
  }
  if (url.searchParams.get('v')) {      // a script or style names its version: what is stored under that name never changes
    event.respondWith(caches.match(event.request).then(kept => kept || fetch(event.request)));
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
      .catch(() => caches.match(event.request).then(cached => cached || caches.match('./')))
  );
});
