// Cuanti. Red primero, copia local para abrir sin conexión.
const CACHE = 'cuanti-v3.0.1';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-512.png'];
const ASSETS = new Set(CORE.map(path => new URL(path, self.registration.scope).href));
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('cuanti-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  url.search = '';
  url.hash = '';
  if (!ASSETS.has(url.href)) return;
  // El parámetro de versión varía en cada consulta. Guarda una sola copia del documento.
  const index = new URL('index.html', self.registration.scope).href;
  const key = url.href === self.registration.scope ? index : url.href;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let response;
    try {
      response = await fetch(e.request);
      if (response.ok) {
        try { await cache.put(key, response.clone()); } catch {}
        return response;
      }
    } catch {}
    return (await cache.match(key)) || response || Response.error();
  })());
});
