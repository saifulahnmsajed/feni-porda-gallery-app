const SHELL_CACHE = 'feni-porda-shell-v2';
const CATALOG_CACHE = 'feni-porda-catalog-v2';

const baseUrl = () => new URL('./', self.registration.scope).href;
const assetUrl = (rel) => new URL(rel, baseUrl()).href;

const PRECACHE_REL = [
  './',
  './products',
  './offline',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE_REL.map(assetUrl)).catch(() => {})),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== CATALOG_CACHE)
          .map((k) => caches.delete(k)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Cache public catalog & settings GET responses for offline browsing
  if (
    url.pathname.startsWith('/api/products') ||
    url.pathname === '/api/settings' ||
    url.pathname.includes('/images/')
  ) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CATALOG_CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req)),
    );
    return;
  }

  // Never cache private/authenticated API calls
  if (url.pathname.startsWith('/api/')) return;

  // App shell navigation with offline fallback
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        const root = await caches.match(assetUrl('./'));
        return root || caches.match(assetUrl('./offline'));
      }),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).catch(() => caches.match(assetUrl('./offline')))),
  );
});
