// Guarda la app en el teléfono para que abra sin internet.
// La página se pide a la red primero (así llegan las versiones nuevas) y, sin red, sale de la caché.
const CACHE = 'finanzas-v1.10.5';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.svg', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];

self.addEventListener('install', e => {
  // La web y la app instalada pueden abrir rutas distintas. La caché HTTP
  // puede conservar durante varios minutos una copia anterior de cada una.
  const fresh = CORE.map(path => new Request(new URL(path, self.registration.scope), { cache: 'reload' }));
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(fresh)));
});

// La app activa la versión cuando termina de guardar y no hay ediciones abiertas.
self.addEventListener('message', e => { if (e.data === 'SKIP_WAITING') e.waitUntil(self.skipWaiting()); });

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('finanzas-v') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const home = new URL(self.registration.scope).pathname;
  const page = url.pathname === home || url.pathname === home + 'index.html';
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let response;
    try {
      response = await fetch(e.request, page ? { cache: 'no-cache' } : {});
    } catch (error) {
      const saved = await cache.match(page ? './index.html' : e.request);
      if (saved) return saved;
      throw error;
    }
    if (response.ok && response.status !== 206) {
      await cache.put(page ? './index.html' : e.request, response.clone()).catch(() => {});
    } else if (page) {
      return await cache.match('./index.html') || response;
    }
    return response;
  })());
});
