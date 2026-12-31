// Service Worker: Das Spiel startet auch ohne Netz, und zwar immer in einer vollständigen Fassung.
// Spielstände liegen im localStorage und werden hier nie angefasst.
//
// Speicher
//   highway-overdose-satz-<Version>  ein vollständiger Satz: Startseite, Code, Stylesheets, Schriften (KERN).
//                                    Gilt erst mit der Fertig-Marke; bricht das Laden ab, bleibt der vorige Satz in Kraft.
//   highway-overdose-v1              Bilder, Modelle, Töne (Name aus der ersten Fassung, damit nichts neu geladen werden muss)
//
// Start: mit Netz immer die neueste Fassung vom Server. Antwortet er nicht (Zeitlimit) oder fehlt danach eine Datei der neuen
// Fassung, startet der letzte vollständige Satz. Andere Seiten und Speicher derselben Adresse bleiben unberührt.
// <liste> von tools/dateiliste.py erzeugt, nicht von Hand ändern
const VERSION = '20261231023038';
const KERN = [
  './', 'src/sprachstart.js?', 'src/gate.js?', 'src/main.js?', 'manifest.webmanifest?', 'style.css?', 'crash.css?', 'assets/menus/paddock.css?', 'assets/menus/pakete.css?',
  'assets/menus/diamanten.css?', 'guthaben.css?', 'assets/menus/pass.css?', 'assets/menus/shop.css?', 'assets/menus/gluecksrad.css?', 'assets/menus/aufgaben.css?',
  'assets/menus/welten.css?', 'assets/menus/garage.css?', 'assets/menus/sprachen.css?', 'src/i18n.js?', 'src/sprachmenue.js?', 'src/wallet.js?', 'src/profile.js?',
  'vendor/three.module.js', 'src/config.js?', 'src/ads.js?', 'src/coins.js?', 'src/kauf.js?', 'src/ghost.js?', 'src/world.js?', 'src/decor.js?', 'src/player.js?',
  'src/npccars.js?', 'src/underglow.js?', 'src/traffic.js?', 'src/camera.js?', 'src/cockpit.js?', 'src/input.js?', 'src/bildtakt.js?', 'src/bildqualitaet.js?',
  'src/features.js?', 'src/scoring.js?', 'src/police.js?', 'src/particles.js?', 'src/damage.js?', 'src/signs.js?', 'src/save.js?', 'src/admin.js?', 'src/custom.js?',
  'src/cars.js?', 'src/shoulder.js?', 'src/kontrolle.js?', 'src/glbcar.js?', 'src/bodykit.js?', 'src/lenkung.js?', 'src/tuning.js?', 'src/career.js?', 'src/missions.js?',
  'src/tutorial.js?', 'src/rivals.js?', 'src/rivals-ui.js?', 'src/online.js?', 'src/showroom.js?', 'src/drivefx.js?', 'src/delivery.js?', 'src/tacho.js?', 'src/events.js?',
  'src/duel.js?', 'src/pass.js?', 'src/weather.js?', 'src/ui.js?', 'src/account.js?', 'src/shop.js?', 'src/streckenboni.js?', 'src/pass-config.js?', 'src/overlay.js?',
  'src/skidmarks.js?', 'src/garage.js?', 'src/audio.js?', 'src/music.js?', 'src/landscape.js?', 'src/worlds.js?', 'src/draft.js?', 'src/schnellfahrer.js?', 'src/mastery.js?',
  'src/achievements.js?', 'src/timetrial.js?', 'src/prefs.js?', 'src/mail.js?', 'src/unlock.js?', 'src/autobild.js?', 'src/replay.js?', 'src/wortfilter.js?',
  'src/platecore.js?', 'src/preise.js?', 'vendor/three.core.js', 'src/textures.js?', 'vendor/addons/BufferGeometryUtils.js?', 'src/spiegelung.js?', 'src/plates.js?',
  'src/cockpitdaten.js?', 'src/cockpitmat.js?', 'src/antrieb.js?', 'src/motorprofile.js?', 'src/baustelle.js?', 'src/optik.js?', 'src/plateframe.js?',
  'vendor/addons/RoundedBoxGeometry.js?', 'src/carbody.js?', 'src/tuningteile.js?', 'src/bodykit-alt.js?', 'src/marken.js?', 'src/tutorial-texte.js?', 'src/passfx.js?',
  'src/rivals-config.js?', 'src/cosmetics.js?', 'src/authcore.js?', 'src/fremd.js?', 'src/tunnel.js?', 'src/crashview.js?', 'src/wiederherstellung.js?', 'src/onboard.js?',
  'src/plateui.js?', 'src/passicons.js?', 'src/passui.js?', 'src/optikui.js?', 'src/glowui.js?', 'src/shopui.js?', 'src/aufgaben.js?', 'src/garageliste.js?',
  'src/ebenen.js?', 'src/meldungen.js?', 'src/leaderboard.js?', 'src/erfolge-data.js?', 'src/titles.js?', 'src/shop-katalog.js?', 'src/rundenherz.js?', 'src/motorsound.js?',
  'src/baeume.js?', 'src/worldart.js?', 'src/platedraw.js?', 'vendor/addons/DecalGeometry.js?', 'src/tags.js?', 'src/gluecksrad.js?', 'src/radlauf.js?', 'src/radbild.js?',
  'src/motorkern.js?', 'src/motorworklet.js?', 'src/radklang.js?', 'data/sprachen/de.json?', 'data/sprachen/en.json?', 'fonts/barlow-condensed-latin-600-normal.woff2',
  'fonts/barlow-condensed-latin-700-normal.woff2', 'fonts/barlow-condensed-latin-600-italic.woff2', 'fonts/barlow-condensed-latin-700-italic.woff2',
  'fonts/barlow-latin-500-normal.woff2', 'fonts/barlow-latin-600-normal.woff2',
];
const GRUND = [
  'icons/ho-favicon.ico', 'icons/ho-favicon.svg', 'icons/ho-apple-touch-icon.png', 'brand/logo.svg', 'icons/ho-icon-192.png', 'icons/ho-icon-512.png',
  'icons/ho-maskable-192.png', 'icons/ho-maskable-512.png', 'assets/streckenboni.png', 'assets/crash-hero.jpg', 'assets/menus/tunnel.webp', 'assets/menus/gegenverkehr.webp',
  'assets/menus/duell.webp', 'assets/menus/podium.webp', 'assets/menus/helm.webp', 'assets/menus/cockpit.webp', 'assets/menus/box.webp', 'assets/menus/ziel.webp',
  'assets/menus/nacht.webp', 'assets/menus/motor.webp', 'assets/menus/gold.webp', 'assets/menus/geschenk.webp', 'assets/pass/rewards.webp', 'assets/menus/nitro-shop.webp',
  'assets/pass/midnight.webp', 'assets/menus/pakete/starter.webp', 'assets/menus/pakete/turbo.webp', 'assets/menus/pakete/nitro.webp', 'assets/menus/pakete/overdrive.webp',
  'assets/menus/pakete/overdose.webp', 'assets/menus/case.webp', 'assets/menus/tasks.webp', 'assets/menus/diamant.svg', 'assets/plates/fonts/fe-mtl.woff2',
  'assets/plates/fonts/fe-eng.woff2', 'assets/plates/fonts/din-500.woff2', 'assets/plates/fonts/din-700.woff2', 'assets/plates/emblems/rs-cross.svg',
  'assets/menus/rad-marke.svg', 'assets/menus/welten/alpenpass.webp', 'assets/menus/welten/autobahn.webp', 'assets/menus/welten/duenenring.webp',
  'assets/menus/welten/red_canyon.webp', 'assets/menus/welten/tokyo_bay.webp', 'models/cars/golf.glb?v=5', 'models/npc/npc_begleit.glb?v=1', 'models/npc/npc_cab_a.glb?v=1',
  'models/npc/npc_cab_b.glb?v=1', 'models/npc/npc_golf_a.glb?v=1', 'models/npc/npc_golf_b.glb?v=1', 'models/npc/npc_kombi_a.glb?v=1', 'models/npc/npc_kombi_b.glb?v=1',
  'models/npc/npc_polizei.glb?v=1', 'models/npc/npc_rtw.glb?v=1', 'models/npc/npc_schwer.glb?v=1', 'models/npc/npc_sedan_a.glb?v=1', 'models/npc/npc_sedan_b.glb?v=1',
  'models/npc/npc_small_a.glb?v=1', 'models/npc/npc_small_b.glb?v=1', 'models/npc/npc_suv_a.glb?v=1', 'models/npc/npc_suv_b.glb?v=1', 'models/npc/npc_trailer_box.glb?v=1',
  'models/npc/npc_trailer_curtain.glb?v=1', 'models/npc/npc_trailer_reefer.glb?v=1', 'assets/cars/golf.webp', 'data/plates/index.json?', 'data/plates/DE.json?',
  'data/kuerzel.json?', 'sounds/manifest.json?', 'sounds/blink_on.mp3?', 'sounds/blink_off.mp3?', 'sounds/squeal_1.mp3?', 'sounds/squeal_2.mp3?', 'sounds/horn_1.mp3?',
  'sounds/horn_2.mp3?', 'sounds/crash.mp3?', 'sounds/crash2.mp3?', 'sounds/glass_1.mp3?', 'sounds/glass_2.mp3?', 'sounds/combo.mp3?', 'sounds/exit.mp3?', 'sounds/coins.mp3?',
  'sounds/record.mp3?', 'sounds/win.mp3?', 'sounds/tap.mp3?', 'sounds/siren.wav?', 'sounds/rain.wav?', 'sounds/kv_skid.mp3?', 'sounds/kv_warn.mp3?', 'sounds/kv_ok.mp3?',
  'sounds/kv_tap.mp3?', 'sounds/horn_retro.mp3?', 'sounds/horn_zeche.mp3?', 'sounds/horn_italo.mp3?', 'sounds/horn_schiff.mp3?', 'sounds/burnout.mp3?',
];
// </liste>

const SATZ = 'highway-overdose-satz-', DATEIEN = 'highway-overdose-v1';
const WURZEL = self.registration.scope;                     // z. B. https://…/autobahn/
const FERTIG = `${WURZEL}__satz_vollstaendig__`;            // Marke im Satz, wird als Letztes geschrieben
const SPRACHE = `${WURZEL}__sprache__`;                       // schreibt die Seite (src/sprachstart.js): benutzte Sprache mit ihren Rückfallsprachen
const NETZ_START = 3000, NETZ_DATEI = 4000;                 // so lange darf das Netz brauchen, wenn es eine gespeicherte Fassung gibt (ms)

const adresse = (e) => new URL(e.endsWith('?') ? `${e}v=${VERSION}` : e, WURZEL).href;
const istCode = (u) => /\.(js|css|webmanifest)$/.test(u.pathname);
const nach = (ms) => new Promise((_, nein) => setTimeout(() => nein(new Error('Zeitlimit')), ms));
const versionVon = (html) => (/src\/main\.js\?v=([0-9]+)/.exec(html) || [])[1] || '';

/** vollständige Sätze, neueste zuerst (Versionen sind Zeitstempel gleicher Länge). Neu nachgesehen wird bei jedem Start der Seite. */
let bekannt = null;
function saetze(neu = false) {
  if (neu || !bekannt) bekannt = (async () => {
    const namen = (await caches.keys()).filter((k) => k.startsWith(SATZ)).sort().reverse(), fertig = [];
    for (const k of namen) if (await (await caches.open(k)).match(FERTIG)) fertig.push(k);
    return fertig;
  })();
  return bekannt;
}

/** höchstens sechs Dateien gleichzeitig */
async function reihum(liste, f) {
  const offen = [...liste];
  await Promise.all(Array.from({ length: 6 }, async () => { while (offen.length) await f(offen.shift()); }));
}

/** Sprachpakete der zuletzt gewählten Sprache. Sie gehören zum Satz: nach einem Update passt die Sprache auch ohne Netz zur neuen Fassung. */
async function sprachpakete() {
  try {
    const l = await (await (await caches.open(DATEIEN)).match(SPRACHE)).json();
    return l.filter((k) => /^[A-Za-z0-9-]{2,24}$/.test(k)).slice(0, 5).map((k) => `data/sprachen/${k}.json?`).filter((e) => !KERN.includes(e));
  } catch { return []; }                                    // noch keine gemerkt: Deutsch und Englisch stehen in KERN
}

/** eigenen Satz laden. Schon geladene Dateien bleiben liegen: nach einem Abbruch geht es beim nächsten Versuch dort weiter. */
async function satzLaden() {
  const c = await caches.open(SATZ + VERSION);
  if (await c.match(FERTIG)) return;
  const holen = async (e) => {
    const url = adresse(e);
    if (e.endsWith('?') && await c.match(url)) return;
    const res = await fetch(new Request(url, { cache: 'no-cache' }));
    if (res.status !== 200) throw new Error(`${e}: HTTP ${res.status}`);
    // passt die Datei zu dieser Fassung? (Kurz nach dem Hochladen kann noch eine ältere Kopie ausgeliefert werden.)
    if (e === './' || /\.js\??$/.test(e)) {
      const fremd = [...(await res.clone().text()).matchAll(/\.(?:js|css)\?v=([0-9]+)/g)].find((m) => m[1] !== VERSION);
      if (fremd) throw new Error(`${e}: gehört zu Version ${fremd[1]}`);
    }
    await c.put(url, res);
  };
  await reihum(KERN.filter((e) => e !== './'), holen);
  // ein nicht erreichbares Sprachpaket verhindert kein Update, das Spiel fällt dann auf die nächste Sprache der Kette zurück
  await reihum(await sprachpakete(), (e) => holen(e).catch(() => {}));
  await holen('./');
  await c.put(FERTIG, new Response(VERSION));
}

/** Bilder, Töne und Startauto für die erste Fahrt ohne Netz: was klappt, liegt bereit; Fehler halten nichts auf */
async function grundLaden() {
  const c = await caches.open(DATEIEN);
  await reihum(GRUND, async (e) => {
    try {
      const url = adresse(e);
      if (/\?/.test(e) && await c.match(url)) return;
      const res = await fetch(new Request(url, { cache: 'no-cache' }));
      if (res.status === 200) await ablegen(c, url, res);
    } catch { /* kommt beim ersten Benutzen */ }
  });
}

/** Datei speichern; andere Fassungen derselben Datei (?v=…) fallen dabei weg */
async function ablegen(c, req, res) {
  await c.delete(req, { ignoreSearch: true });
  await c.put(req, res);
}

self.addEventListener('install', (e) => e.waitUntil((async () => {
  await satzLaden();                                        // schlägt fehl → dieser Worker wird verworfen, der alte Stand bleibt
  await Promise.race([grundLaden(), nach(60000)]).catch(() => {});
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // die zwei neuesten vollständigen Sätze behalten (eine offene Seite kann noch den vorigen benutzen), Reste entfernen
  const behalten = new Set([SATZ + VERSION, ...(await saetze(true)).slice(0, 2)]);
  for (const k of await caches.keys()) if (k.startsWith(SATZ) && !behalten.has(k)) await caches.delete(k);
  // Seite und Code aus der ersten Fassung dieses Workers liegen jetzt im Satz
  const c = await caches.open(DATEIEN);
  for (const req of await c.keys()) { const u = new URL(req.url); if (istCode(u) || /(\/|\.html)$/.test(u.pathname)) await c.delete(req); }
  await saetze(true);
  await self.clients.claim();
})()));

let rueckfallBis = 0;                                       // bis dahin startet der letzte vollständige Satz, ohne das Netz zu fragen

/** Startseite: neueste Fassung vom Server, sonst der letzte vollständige Satz */
async function startseite(e) {
  const req = e.request, [neuester] = await saetze(true);
  const satz = neuester && await (await caches.open(neuester)).match(WURZEL);
  if (satz && Date.now() < rueckfallBis) return satz;
  // immer beim Server nachfragen (GitHub Pages lässt Seiten sonst bis zu 10 Minuten im Zwischenspeicher)
  const netz = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
  if (!satz) { e.waitUntil(netz.then(satzLaden).catch(() => {})); return netz; }   // Speicher wurde geleert: Satz neu aufbauen
  try {
    const res = await Promise.race([netz, nach(NETZ_START)]);
    // Fehlerseite oder ältere Kopie eines Zwischenspeichers: eigener Satz
    if (res.status !== 200 || versionVon(await res.clone().text()) < neuester.slice(SATZ.length)) return satz;
    return res;
  } catch { netz.catch(() => {}); return satz; }
}

/** Seite, Code, Stylesheets, Schriften: aus einem vollständigen Satz, sonst aus dem Netz (nie gemischt gespeichert) */
async function ausSatz(req) {
  for (const k of await saetze()) { const hit = await (await caches.open(k)).match(req, { ignoreVary: true }); if (hit) return hit; }
  return null;
}
async function code(e, url) {
  const hit = await ausSatz(e.request);
  if (hit) return hit;
  let res = null;
  try { res = await fetch(e.request); } catch { /* unten */ }
  if (res && res.ok) return res;
  // Eine Datei der neuen Fassung kommt nicht an: Seite mit dem letzten vollständigen Satz neu starten statt hängen zu bleiben
  const [neuester] = await saetze(), v = url.searchParams.get('v');
  if (v && neuester && neuester !== SATZ + v && e.clientId && Date.now() >= rueckfallBis) {
    const seite = await self.clients.get(e.clientId);
    if (seite && seite.navigate && startUrl(new URL(seite.url))) { rueckfallBis = Date.now() + 10000; seite.navigate(seite.url).catch(() => {}); }
  }
  return res || Response.error();
}

/** Bilder, Modelle, Töne: mit ?v= aus dem Speicher, ohne ?v= zuerst frisch; ohne Netz immer die gespeicherte Datei */
async function datei(req, url) {
  const c = await caches.open(DATEIEN), fest = url.search.includes('v=');
  const hit = await c.match(req, { ignoreVary: true });
  if (hit && fest) return hit;
  const netz = fetch(req, fest ? {} : { cache: 'no-cache' }).then(async (res) => {
    if (res.status === 200) await ablegen(c, req, res.clone()).catch(() => { /* Speicher voll */ });
    return res;
  });
  try {
    const res = await (hit ? Promise.race([netz, nach(NETZ_DATEI)]) : netz);
    if (res.ok || !hit) return res;
    return hit;
  } catch {
    netz.catch(() => {});
    return hit || await c.match(req, { ignoreSearch: true, ignoreVary: true }) || Response.error();
  }
}

const startUrl = (u) => u.href.startsWith(WURZEL) && (u.pathname === new URL(WURZEL).pathname || u.pathname === new URL('index.html', WURZEL).pathname);

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || !url.href.startsWith(WURZEL) || req.headers.has('range') || req.cache === 'no-store') return;
  // Bestätigungsseite nach der Registrierung: nie aus dem Speicher und nie speichern (Rückgaben von Supabase Auth)
  if (/\/bestaetigung(\.html$|\/)/.test(url.pathname)) return;
  if (req.mode === 'navigate') { if (startUrl(url)) e.respondWith(startseite(e)); return; }
  e.respondWith(istCode(url) ? code(e, url) : ausSatz(req).then((hit) => hit || datei(req, url)));
});
