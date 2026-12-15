// Service worker: makes the game work offline.
//
// After the first visit, every file is served instantly from the device's
// cache and refreshed from the network in the background when a connection
// is available, so a newly deployed version appears the second time the app
// is opened. CACHE_VERSION only needs changing to force every device to
// discard its old copy immediately.

const CACHE_VERSION = 'keshidoku-v1';

const PRECACHE = [
  './',
  'manifest.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png',
  'fonts/josefin-sans-latin-wght-normal.woff2',
  'fonts/quicksand-latin-wght-normal.woff2',
  'sounds/plunk.mp3',
  'sounds/pencil.mp3',
  'sounds/incorrect.mp3',
  'sounds/box.mp3',
  'sounds/victory.mp3',
  'sounds/erase.mp3',
];

// Safari refuses to serve a cached response that came from a redirect,
// so re-wrap those into a plain response before caching them.
async function clean(resp) {
  if (!resp.redirected) return resp;
  return new Response(await resp.blob(), {
    status: resp.status,
    statusText: resp.statusText,
    headers: resp.headers,
  });
}

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_VERSION)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_VERSION);
    let cached = await cache.match(req, { ignoreSearch: true });
    if (!cached && req.mode === 'navigate') cached = await cache.match('./');

    const update = fetch(req)
      .then(async resp => {
        if (resp && resp.ok) {
          const copy = await clean(resp.clone());
          await cache.put(req, copy);
        }
        return resp;
      })
      .catch(() => null);

    if (cached) {
      event.waitUntil(update);
      return cached;
    }
    return (await update) || new Response('Offline', { status: 503, statusText: 'Offline' });
  })());
});
