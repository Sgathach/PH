// Update this revision when the static files change.
const REVISION = 'a1ea6369a36b31d4';
const PREFIX = 'ph-beta-shell:' + self.registration.scope + ':';
const CACHE = PREFIX + REVISION;
const files = ['index.html', 'clock.html', 'favicon.ico', 'icon.png', 'manifest.webmanifest'];
const assets = new Set(files.map(file => new URL(file, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll([...assets].map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

// Only the app's own static files belong in Cache Storage.
// Leave third-party traffic, user data and unrelated caches alone.
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range')) return;
  const url = new URL(request.url);
  if (url.search) return;
  const key = url.href === self.registration.scope
    ? new URL('index.html', self.registration.scope).href : url.href;
  if (!assets.has(key)) return;
  event.respondWith((async () => {
    let response;
    try {
      response = await fetch(request, { cache: 'no-cache' });
    } catch (error) {
      const saved = await caches.match(key, { cacheName: CACHE });
      if (saved) return saved;
      throw error;
    }
    if (response.status === 200 && !response.redirected &&
        !/\b(?:no-store|private)\b/i.test(response.headers.get('Cache-Control') || '')) {
      try {
        const cache = await caches.open(CACHE);
        await cache.put(key, response.clone());
      } catch {
        // A storage quota error must not prevent the online page from loading.
      }
    }
    return response;
  })());
});
