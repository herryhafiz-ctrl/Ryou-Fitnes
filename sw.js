// RYOU-FITNESS-04: monotonic cache generation; never reinstall the legacy worker.
const CACHE = 'ryou-fitness-v3';
const RETIRED = ['ryou-fitness-v1', 'ryou-fitness-v2'];
const FILES = ['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png'];
const HOME = new URL('./index.html', self.registration.scope).href;
self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll(FILES.map(url => new Request(new URL(url, self.registration.scope), {cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (RETIRED.includes(key)) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const url = new URL(r.url);
    const isHome = r.mode === 'navigate' && (url.pathname === new URL(HOME).pathname || url.pathname === new URL('./', self.registration.scope).pathname);
    const key = isHome ? HOME : r;
    try {
      const response = await fetch(r, {cache:'no-cache'});
      if (response.ok && response.status === 200 && !response.redirected && (!isHome || (response.headers.get('content-type') || '').toLowerCase().includes('text/html'))) {
        try { await c.put(key, response.clone()); } catch (_) { /* keep online response */ }
      }
      if (response.status < 500) return response;
      return (await c.match(key)) || response;
    } catch (_) {
      return (await c.match(key)) || Response.error();
    }
  })());
});
