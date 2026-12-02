/*
 * 🔔 Escenika · service worker del panel
 * ─────────────────────────────────────────
 * Este archivo NO va en Apps Script: se sube a tu dominio, en la misma carpeta que index.html,
 * con el nombre sw.js (tiene que quedar en https://panel.escenikamicroteatro.com/sw.js).
 *  · Notificaciones: enseña los avisos del panel y abre el aviso al pulsarlo (sin él no funcionan en Android ni en el iPhone).
 *  · Rapidez (V.2.31): guarda en el móvil la página de entrada y las imágenes de la marca. La página sale al momento
 *    con la copia guardada y, por detrás, se descarga la última (la próxima vez ya sale la nueva).
 *    Los datos del panel NO pasan por aquí: los guarda el propio panel.
 */
const CACHE_SW = 'escenika-v1';

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_SW).then(c => c.addAll(['/', '/marca/escenika-lema.jpg']).catch(() => {})));
});
self.addEventListener('activate', e => e.waitUntil((async () => {
  const nombres = await caches.keys();
  await Promise.all(nombres.filter(n => n.startsWith('escenika-') && n !== CACHE_SW).map(n => caches.delete(n)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;           // Google, Apps Script… no se tocan
  // Página de entrada (con o sin ?accion=…): la guardada al momento y la nueva por detrás
  if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE_SW);
      const guardada = await c.match('/');
      const nueva = fetch('/', { cache: 'no-cache' }).then(r => { if (r.ok) c.put('/', r.clone()); return r; });
      if (guardada) { e.waitUntil(nueva.catch(() => {})); return guardada; }
      return nueva;
    })());
    return;
  }
  // Imágenes y archivos de la marca: de lo guardado; si no está, se descarga y se guarda
  if (url.pathname.startsWith('/marca/')) {
    e.respondWith(caches.open(CACHE_SW).then(async c => {
      const g = await c.match(req);
      if (g) return g;
      const r = await fetch(req);
      if (r.ok) c.put(req, r.clone());
      return r;
    }));
  }
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const id = (e.notification.data && e.notification.data.id) || '';
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const panel = ventanas.find(v => new URL(v.url).origin === self.location.origin);
    if (panel) {
      try { await panel.focus(); } catch (x) {}
      if (id) panel.postMessage({ escenika: 'abrir', id: id });
      return;
    }
    // Si el panel ya no está abierto, se abre (con la sesión guardada en el dispositivo, si sigue viva)
    return self.clients.openWindow('/');
  })());
});
