/* Offline support: serve the app from cache instantly, refresh it in the background.
   Bump CACHE when the asset list changes. */
const CACHE = 'neonreps-v17';
const ASSETS = [
  './',
  './index.html',
  './app.css',
  './vendor/chart.umd.min.js',
  './vendor/fonts/audiowide.woff2',
  './vendor/fonts/monoton.woff2',
  './js/util.js',
  './js/exercises.js',
  './js/routines.js',
  './routines/hybrid-athlete.js',
  './routines/full-body-3-day.js',
  './routines/push-pull-legs.js',
  './js/sessions.js',
  './js/game.js',
  './js/packages.js',
  './js/stats.js',
  './js/migrations.js',
  './js/store.js',
  './js/ui.js',
  './js/sound.js',
  './js/hud.js',
  './js/shop.js',
  './js/banner.js',
  './js/drafts.js',
  './js/train.js',
  './js/mission.js',
  './js/rampage.js',
  './js/history.js',
  './js/trends.js',
  './js/stats-screen.js',
  './js/turf.js',
  './js/timer.js',
  './js/data.js',
  './js/settings.js',
  './js/editor.js',
  './js/app.js',
  './manifest.webmanifest',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/favicon-48.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const network = fetch(new Request(url.href, { cache: 'no-cache', credentials: 'same-origin' }))
      .then((res) => {
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(network);
      return cached;
    }
    const res = await network;
    if (res) return res;
    if (req.mode === 'navigate') {
      const shell = (await cache.match('./index.html')) || (await cache.match('./'));
      if (shell) return shell;
    }
    return Response.error();
  })());
});
