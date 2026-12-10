// Service worker: la app abre sin conexion con los ultimos precios vistos.
//  - Recursos fijos (manifest, iconos, Leaflet): primero la cache, y se refresca por detras.
//  - La pagina y los datos (data.js, historia.js): primero la red; si no hay red, la ultima copia guardada.
//    Llevan ?v= para saltarse la cache HTTP, asi que se buscan ignorando la query.
//  - Todo lo demas (mapa de OpenFreeMap, buscadores, OSRM, Facilito) pasa directo.
const VERSION = 'grifos-v4';
const APP = [
  './', 'index.html', 'manifest.webmanifest',
  'icons/icono-192.png', 'icons/icono-512.png', 'icons/apple-touch-icon.png',
  'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.css',
  'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.1/dist/maplibre-gl.js'
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(VERSION).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const esDato = url => /\/data\/(data|historia|distritos)\.js$/.test(url.pathname);
const esApp = url => APP.some(a => new URL(a, self.registration.scope).href === url.href.split('?')[0]);

self.addEventListener('fetch', ev => {
  if (ev.request.method !== 'GET') return;
  const url = new URL(ev.request.url);

  // la pagina y los datos cambian seguido: red primero, cache solo si no hay conexion
  if (esDato(url) || ev.request.mode === 'navigate') {
    const clave = url.origin + url.pathname;
    ev.respondWith(fetch(ev.request).then(res => {
      if (res.ok) {
        const copia = res.clone();
        caches.open(VERSION).then(c => c.put(clave, copia));
      }
      return res;
    }).catch(() => caches.match(clave).then(r => r || caches.match(new URL('./', self.registration.scope).href))));
    return;
  }

  if (esApp(url)) {
    ev.respondWith(caches.open(VERSION).then(c => c.match(ev.request, { ignoreSearch: true }).then(guardada => {
      const red = fetch(ev.request).then(res => { if (res.ok) c.put(ev.request, res.clone()); return res; })
        .catch(() => guardada);
      return guardada || red;
    })));
  }
});
