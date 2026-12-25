const CACHE_NAME = 'mj-journey-shell-v4';
const STATIC_ASSETS = [
  '/images/wait-mj-hero.jpg',
  '/images/envelope-wax.png',
  '/images/anniversary-hero.png',
  '/images/memory-sample-1.png',
  '/images/memory-sample-2.png',
  '/icons/icon-hf-192.png',
  '/icons/icon-hf-512.png',
  '/apple-touch-icon-hf.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  // Never intercept Range requests (critical for iOS Safari MP4 video playback)
  if (request.headers.has('range')) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API calls or streaming media files
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/videos/') ||
    url.pathname.startsWith('/audio/')
  ) {
    return;
  }

  if (
    url.pathname.startsWith('/images/') ||
    url.pathname.startsWith('/icons/') ||
    url.pathname === '/apple-touch-icon.png' ||
    url.pathname === '/apple-touch-icon-hf.png' ||
    url.pathname.startsWith('/_next/static/')
  ) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response && response.status === 200) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
      )
    );
  }
});
