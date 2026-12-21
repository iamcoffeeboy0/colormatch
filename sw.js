// Guarda la app para abrirla sin conexión. Primero intenta la red, así las actualizaciones llegan solas.
const CACHE = 'colormatch-v2';
const HOSTS = [location.host, 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  const open = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  const urls = [...open.map((w) => w.url), 'practica.js', 'manifest.json', 'icon-192.png', 'icon-512.png', 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js'];
  await Promise.allSettled(urls.map((u) => c.add(u)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !HOSTS.includes(new URL(req.url).host)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await c.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
      throw err;
    }
  })());
});