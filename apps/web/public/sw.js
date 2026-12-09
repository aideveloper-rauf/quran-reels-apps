/*
 * Al Quran service worker: makes the app installable and lets the reader open offline.
 * - Pages: network first, the cached shell when offline.
 * - Built assets, fonts, images, icons: cache first (file names are content-hashed).
 * - Public Quran data (verified text, surah list, translations/tafsir passages, timings):
 *   stale-while-revalidate, so surahs read once open offline.
 * Never cached: anything with credentials, audio, uploads, renders and every other API call.
 */
const VERSION = 'qlr-v3';
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const DATA = `${VERSION}-data`;
const DATA_LIMIT = 400;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/', '/quran', '/manifest.webmanifest', '/icons/icon-192.png', '/favicon.ico'])).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const PUBLIC_DATA = [
  /^\/api\/v1\/quran\/surahs(\/\d+\/ayahs)?$/,
  /^\/api\/v1\/discover\/(surah|juz)\/\d+$/,
  /^\/api\/v1\/discover\/(editions|reciters|timings|word-timings)$/,
  /^\/api\/v1\/discover\/(ayah|tajweed)\/[^/]+$/,
];

async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i += 1) await cache.delete(keys[i]);
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('authorization') || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put(url.pathname.startsWith('/quran') ? '/quran' : '/', copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname.startsWith('/quran') ? '/quran' : '/')) || (await caches.match('/')) || Response.error()),
    );
    return;
  }

  if (/^\/(assets|images|icons|fonts)\//.test(url.pathname) || /\.(woff2?|ttf|svg|png|jpe?g|webp)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && res.type === 'basic') {
              const copy = res.clone();
              caches.open(STATIC).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  if (PUBLIC_DATA.some((re) => re.test(url.pathname))) {
    event.respondWith(
      caches.open(DATA).then(async (cache) => {
        const hit = await cache.match(req);
        const network = fetch(req)
          .then((res) => {
            if (res.ok) {
              cache.put(req, res.clone()).then(() => trim(DATA, DATA_LIMIT));
            }
            return res;
          })
          .catch(() => hit || Response.error());
        return hit || network;
      }),
    );
  }
});
