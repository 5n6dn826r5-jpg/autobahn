// Service Worker: Spiel startet auch offline (nach dem ersten Besuch).
// Dateien mit ?v= ändern sich nie -> aus dem Speicher; die Startseite immer zuerst frisch aus dem Netz.
// Highway Overdose. Neuer Cache-Name: Logo, Icons, Schriften und Menüfarben kommen gemeinsam neu.
// Spielstände liegen im localStorage und werden hier nie angefasst.
const CACHE = 'highway-overdose-v1';
// beim Installieren schon offline bereitlegen (Dateien ohne ?v=, die nicht sofort gebraucht werden)
const PRE = ['./', 'manifest.webmanifest', 'brand/logo.svg', 'icons/ho-icon-192.png', 'icons/ho-icon-512.png', 'icons/ho-apple-touch-icon.png',
  'icons/ho-favicon.svg', 'fonts/barlow-condensed-latin-600-normal.woff2', 'fonts/barlow-condensed-latin-700-normal.woff2',
  'fonts/barlow-condensed-latin-600-italic.woff2', 'fonts/barlow-condensed-latin-700-italic.woff2', 'fonts/barlow-latin-500-normal.woff2',
  'fonts/barlow-latin-600-normal.woff2'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(PRE.map((u) => c.add(new Request(u, { cache: 'no-cache' })).catch(() => {})))));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // alte Spiel-Caches (vor der Umbenennung) entfernen – nur Spieldateien, keine Spielstände
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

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
