// Service Worker: Spiel startet auch offline (nach dem ersten Besuch).
// Dateien mit ?v= ändern sich nie -> aus dem Speicher; die Startseite immer zuerst frisch aus dem Netz.
const CACHE = 'autobahn-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Startseite und Manifest: Netz zuerst, sonst gespeicherte Fassung
  if (req.mode === 'navigate' || !url.search.includes('v=')) {
    e.respondWith((async () => {
      try {
        // immer beim Server nachfragen (GitHub Pages lässt Seiten sonst bis zu 10 Minuten im Zwischenspeicher)
        const res = req.mode === 'navigate'
          ? await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
          : await fetch(req, { cache: 'no-cache' });
        if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
        return res;
      } catch {
        const hit = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
        return hit || Response.error();
      }
    })());
    return;
  }

  // versionierte Dateien: Speicher zuerst; alte Fassungen derselben Datei entfernen
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok) {
      await cache.put(req, res.clone());
      for (const k of await cache.keys()) {
        const u = new URL(k.url);
        if (u.pathname === url.pathname && u.search !== url.search) cache.delete(k);
      }
    }
    return res;
  })());
});
