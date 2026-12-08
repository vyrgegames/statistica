// Network-first: online visitors always get fresh files; the cache only answers when the network fails.
const CACHE = 'statistica-v1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(req, req.mode === 'navigate' ? { cache: 'no-cache' } : undefined);
      if (res.ok) { const c = await caches.open(CACHE); c.put(req, res.clone()).catch(() => {}) }
      return res;
    } catch (err) {
      const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
      if (req.mode === 'navigate') { const idx = (await caches.match('./')) || (await caches.match('./index.html')); if (idx) return idx }
      throw err;
    }
  })());
});
