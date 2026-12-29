// Käufe in der App gegen eine nachgestellte Kauf-Erweiterung: node tests/shop-kauf.test.mjs
// Es läuft der echte Code aus src/ (shop.js, account.js …). Nachgestellt sind nur Hülle, Store und Server; ins Netz geht nichts.
// Vorlage der Erweiterung: @capgo/native-purchases 8.11.2 (NativePurchasesPlugin.swift, TransactionHelpers.swift, NativePurchasesPlugin.java),
// Vorlage der Hülle: native-bridge.js von Capacitor (Plugins, isPluginAvailable, isNativePlatform – kein registerPlugin).
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..');
const IOS_EINSTELLUNG = JSON.parse(readFileSync(join(WURZEL, 'ios-app', 'capacitor.config.json'), 'utf8'));
const KONTO = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d', FREMD = 'ffffffff-1111-4222-8333-444444444444';
const UA = {
  apple: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 HighwayOverdoseApp',
  google: 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 HighwayOverdoseApp',
};

let gut = 0, schlecht = 0;
const pruefe = (name, ok, info = '') => { if (ok) gut++; else schlecht++; console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok || info === '' ? '' : ` – ${typeof info === 'string' ? info : JSON.stringify(info)}`}`); };
const ruhe = async () => { for (let i = 0; i < 30; i++) await new Promise((f) => setTimeout(f, 1)); };

// Bibliotheken wie im Spiel über die Importmap der index.html. Jeder App-Start lädt alle Module neu (sonst bliebe der Zustand aus dem vorigen Start erhalten).
const KARTE = JSON.parse(readFileSync(join(WURZEL, 'index.html'), 'utf8').match(/<script type="importmap">(.*?)<\/script>/s)[1]).imports;
const ausKarte = (spec) => { const k = Object.keys(KARTE).filter((x) => spec === x || (x.endsWith('/') && spec.startsWith(x))).sort((a, b) => b.length - a.length)[0]; return k ? new URL(`../${KARTE[k]}${spec.slice(k.length)}`, import.meta.url).href : spec; };
registerHooks({
  resolve(spec, ctx, weiter) {
    const r = weiter(ausKarte(spec), ctx), start = /[?&]start=(\d+)/.exec(ctx.parentURL || '');
    if (start && r.url.includes('/src/') && !/[?&]start=/.test(r.url)) r.url += `${r.url.includes('?') ? '&' : '?'}start=${start[1]}`;
    return r;
  },
});

/** Ein Gerät mit Store-Konto und Server. Übersteht App-Neustarts. */
function geraet(platform) {
  const speicher = new Map();
  return {
    platform, speicher,
    store: { tx: [], naechste: 2000000900000001n, modus: 'ok' },
    server: { netz: true, katalog: true, funktionen: true, diamanten: 0, gebucht: new Set(), anfragen: [] },
  };
}

function plugin(g, autoFinish, rufe) {
  const { store } = g, fehler = (message) => { throw Object.assign(new Error(message), { errorMessage: message }); };
  const merke = (name, fn) => async (arg = {}) => { rufe.push([name, structuredClone(arg)]); return structuredClone(await fn(arg)); };
  const alsPayload = (t) => (g.platform === 'apple'
    ? { transactionId: t.id, productIdentifier: t.produkt, appAccountToken: t.konto.toUpperCase(), productType: 'inapp' }      // Swift: UUID.uuidString
    : { transactionId: t.id, productIdentifier: t.produkt, appAccountToken: t.konto, purchaseToken: t.token, purchaseState: '1', productType: 'inapp' });
  return {
    addListener: () => ({ remove() {} }),
    getProducts: merke('getProducts', ({ productIdentifiers }) => ({ products: productIdentifiers.map((identifier) => ({ identifier, priceString: '1,99 €', price: 1.99 })) })),
    purchaseProduct: merke('purchaseProduct', ({ productIdentifier, appAccountToken, autoAcknowledgePurchases = true }) => {
      if (store.modus === 'abbruch') fehler('User cancelled');
      if (store.modus === 'wartet') fehler('Transaction pending');
      const id = String(store.naechste++), t = { id, produkt: productIdentifier, konto: appAccountToken, token: `tok-${id}`, fertig: false };
      store.tx.push(t);
      if (g.platform === 'apple' && autoFinish && autoAcknowledgePurchases) t.fertig = true;
      return alsPayload(t);
    }),
    // beide Seiten vergleichen zeichengenau; abgeschlossene Verbrauchsartikel führt der Store nicht mehr auf
    getPurchases: merke('getPurchases', ({ appAccountToken }) => ({ purchases: store.tx.filter((t) => !t.fertig).map(alsPayload).filter((p) => !appAccountToken || p.appAccountToken === appAccountToken) })),
    acknowledgePurchase: merke('acknowledgePurchase', ({ purchaseToken }) => {
      const t = store.tx.find((x) => x.id === purchaseToken && !x.fertig);
      if (!t) fehler('Transaction not found or already finished');
      t.fertig = true;
    }),
  };
}

function serverAntwort(g, url, opt) {
  const s = g.server, ziel = new URL(url, 'https://localhost/'), pfad = ziel.pathname, body = opt && opt.body ? JSON.parse(opt.body) : {};
  if (ziel.protocol === 'file:') return new Response(readFileSync(ziel));                             // Spieldaten aus der App
  if (ziel.host === 'localhost') return new Response(readFileSync(join(WURZEL, pfad)));               // Spieldaten aus der App
  s.anfragen.push(pfad);
  if (!s.netz) throw new TypeError('Failed to fetch');
  const antwort = (j, status = 200) => new Response(JSON.stringify(j), { status, headers: { 'Content-Type': 'application/json' } });
  if (pfad === '/auth/v1/token') return antwort({ access_token: 'test-zugriff', refresh_token: 'test-erneuern', expires_in: 3600, user: { id: body.email === 'fremd@example.test' ? FREMD : KONTO, email: body.email } });
  if (pfad === '/auth/v1/logout') return new Response(null, { status: 204 });
  if (pfad === '/rest/v1/rpc/autobahn_shop_catalog') {
    if (!s.katalog) return antwort({ message: 'weg' }, 503);
    const kat = JSON.parse(readFileSync(join(WURZEL, 'src', 'shop-katalog.js'), 'utf8').match(/Object\.freeze\((\{.*\})\)/s)[1]);
    return antwort({ ...kat, sales: { web: false, apple: true, google: true, test: false } });       // nur im nachgestellten Server offen
  }
  if (pfad === '/rest/v1/rpc/autobahn_shop_state') return antwort({ diamonds: s.diamanten, grants: [], orders: [], ledger: [] });
  if (pfad === `/functions/v1/shop-${g.platform}`) {
    if (!s.funktionen) throw new TypeError('Failed to fetch');
    const t = g.store.tx.find((x) => (g.platform === 'apple' ? x.id === body.transactionId : x.token === body.purchaseToken));
    if (!t) return antwort({ ok: false, err: 'unknown' }, 404);
    const wer = JSON.parse(g.speicher.get('autobahn.auth')).user.id;
    if (t.konto.toLowerCase() !== wer) return antwort({ ok: false, err: 'account' }, 403);
    if (s.gebucht.has(t.id)) return antwort({ ok: true, repeat: true });
    s.gebucht.add(t.id); s.diamanten += 100;
    if (g.platform === 'google') t.fertig = true;                                                      // der Server verbraucht den Kauf bei Google
    return antwort({ ok: true });
  }
  return antwort({ message: 'unbekannt' }, 404);
}

const STEMPEL = readFileSync(join(WURZEL, 'src', 'shop.js'), 'utf8').match(/account\.js\?v=(\d+)/)[1];
let startNr = 0;
/** App starten: Hülle mit Erweiterung aufbauen, Module frisch laden, initShop wie in main.js */
async function start(g, { erweiterung = true, einstellung = IOS_EINSTELLUNG } = {}) {
  const autoFinish = einstellung.plugins?.NativePurchases?.autoFinishTransactions ?? true;             // Swift: getBoolean(…, true) in load()
  if (g.platform === 'apple' && autoFinish) for (const t of g.store.tx) t.fertig = true;               // Listener Transaction.updates beim App-Start
  const rufe = [], hoerer = new Map(), Plugins = erweiterung ? { NativePurchases: plugin(g, autoFinish, rufe) } : {};
  const setze = (k, value) => Object.defineProperty(globalThis, k, { value, configurable: true, writable: true });
  setze('window', globalThis);
  setze('Capacitor', { Plugins, getPlatform: () => (g.platform === 'apple' ? 'ios' : 'android'), isNativePlatform: () => true, isPluginAvailable: (n) => Object.hasOwn(Plugins, n) });
  setze('navigator', { userAgent: UA[g.platform], language: 'de-DE', languages: ['de-DE'], onLine: true });
  setze('localStorage', { getItem: (k) => g.speicher.get(k) ?? null, setItem: (k, v) => g.speicher.set(k, String(v)), removeItem: (k) => g.speicher.delete(k) });
  setze('location', new URL('https://localhost/'));
  setze('document', {
    visibilityState: 'visible', documentElement: { lang: 'de', dir: 'ltr', style: {}, dataset: {} }, addEventListener: (n, f) => { hoerer.set(n, [...(hoerer.get(n) || []), f]); },
    removeEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null,
  });
  setze('addEventListener', () => {});
  setze('fetch', async (url, opt) => serverAntwort(g, url, opt));
  const nr = ++startNr, lade = (m) => import(new URL(`../src/${m}?v=${STEMPEL}&start=${nr}`, import.meta.url));   // gleiche Adresse wie die Importe im Spiel
  const shop = await lade('shop.js'), acc = await lade('account.js');
  shop.initShop({ shop: { applied: [] }, profile: {} });
  await ruhe();
  return {
    shop, acc, rufe, paket: shop.catalog().items.find((i) => i.kind === 'diamonds'),
    zaehle: (n) => rufe.filter(([x]) => x === n).length,
    letzter: (n) => (rufe.findLast(([x]) => x === n) || [])[1],
    anmelden: async (email = 'spieler@example.test') => { const r = await acc.signIn(email, 'nur-fuer-den-test'); await ruhe(); return r; },
    zurueck: async () => { for (const f of hoerer.get('visibilitychange') || []) f(); await ruhe(); },
  };
}
/** Gerät mit angemeldetem Spieler */
async function angemeldet(platform, wahl) { const g = geraet(platform), app = await start(g, wahl); await app.anmelden(); return { g, app }; }
const offen = (g) => g.store.tx.filter((t) => !t.fertig).length;

console.log('iPhone: Kauf');
{
  const { g, app } = await angemeldet('apple');
  pruefe('Erweiterung wird ohne registerPlugin gefunden, Kauf ist möglich', app.shop.buyState().ok, app.shop.buyState());
  pruefe('Preise kommen aus dem Store', app.shop.priceOf(app.paket)?.text === '1,99 €');
  const r = await app.shop.buy(app.paket);
  pruefe('Kauf klappt', r.ok === true && r.added === app.paket.diamonds, r);
  pruefe('Server hat genau einmal gutgeschrieben, Guthaben ist da', g.server.gebucht.size === 1 && app.shop.diamonds() === 100, app.shop.diamonds());
  pruefe('Kauf erst nach der Gutschrift beim Store abgeschlossen', offen(g) === 0 && app.zaehle('acknowledgePurchase') === 1);
  const app2 = await start(g);
  pruefe('nächster Start: nichts doppelt', g.server.gebucht.size === 1 && app2.zaehle('acknowledgePurchase') === 0);
}

console.log('iPhone: Abbruch und ausstehende Genehmigung');
{
  const { g, app } = await angemeldet('apple');
  g.store.modus = 'abbruch';
  let r = await app.shop.buy(app.paket);
  pruefe('Abbruch wird als Abbruch gemeldet', r.ok === false && r.err === 'cancel', r);
  g.store.modus = 'wartet';
  r = await app.shop.buy(app.paket);
  pruefe('Genehmigung steht aus (Eltern)', r.ok === false && r.err === 'pending', r);
  pruefe('nichts geprüft, nichts gutgeschrieben', !g.server.anfragen.includes('/functions/v1/shop-apple') && g.server.gebucht.size === 0);
}

console.log('iPhone: bezahlt, Server nicht erreichbar, danach App-Neustart');
{
  const { g, app } = await angemeldet('apple');
  g.server.funktionen = false;
  const r = await app.shop.buy(app.paket);
  pruefe('Kauf bleibt vorgemerkt (offline, keep)', r.ok === false && r.err === 'offline' && r.keep === true, r);
  pruefe('Kauf ist beim Store nicht abgeschlossen', offen(g) === 1 && app.zaehle('acknowledgePurchase') === 0);
  g.server.funktionen = true;
  const app2 = await start(g);
  pruefe('Neustart holt die Gutschrift nach', g.server.gebucht.size === 1 && app2.shop.diamonds() === 100, { gebucht: g.server.gebucht.size, offen: offen(g) });
  pruefe('danach ist der Kauf abgeschlossen', offen(g) === 0);
  pruefe('Konto-ID geht in der Schreibweise von Apple an den Store', app2.letzter('getPurchases')?.appAccountToken === KONTO.toUpperCase(), app2.letzter('getPurchases'));
}

console.log('iPhone: Gegenprobe ohne autoFinishTransactions=false');
{
  const { plugins, ...ohne } = IOS_EINSTELLUNG;
  const { g, app } = await angemeldet('apple', { einstellung: ohne });
  g.server.funktionen = false;
  await app.shop.buy(app.paket);
  g.server.funktionen = true;
  await start(g, { einstellung: ohne });
  pruefe('ohne die Einstellung ginge der bezahlte Kauf verloren (Nachbau stimmt)', offen(g) === 0 && g.server.gebucht.size === 0);
}

console.log('iPhone: bezahlt, Server nicht erreichbar, danach zurück in die App');
{
  const { g, app } = await angemeldet('apple');
  await app.zurueck();
  const vorher = app.zaehle('getPurchases');
  g.server.funktionen = false;
  await app.shop.buy(app.paket);
  await app.zurueck();
  pruefe('Server noch weg: Kauf bleibt offen', offen(g) === 1 && app.zaehle('getPurchases') === vorher + 1);
  g.server.funktionen = true;
  await app.zurueck();
  pruefe('Rückkehr in die App holt die Gutschrift nach', g.server.gebucht.size === 1 && offen(g) === 0 && app.shop.diamonds() === 100);
  const n = app.zaehle('getPurchases');
  await app.zurueck();
  pruefe('steht nichts mehr aus, wird der Store nicht mehr gefragt', app.zaehle('getPurchases') === n);
}

console.log('iPhone: Nachholen nach der Anmeldung');
{
  const { g, app } = await angemeldet('apple');
  g.server.funktionen = false;
  await app.shop.buy(app.paket);
  g.server.funktionen = true;
  await app.acc.signOut();
  const app2 = await start(g);
  pruefe('abgemeldet gestartet: nichts gutgeschrieben, Kauf bleibt offen', g.server.gebucht.size === 0 && offen(g) === 1);
  await app2.anmelden('fremd@example.test');
  pruefe('anderes Konto: fremder Kauf wird nicht angerührt', g.server.gebucht.size === 0 && offen(g) === 1);
  await app2.acc.signOut();
  await app2.anmelden();
  pruefe('Anmeldung holt den Kauf nach', g.server.gebucht.size === 1 && offen(g) === 0 && app2.shop.diamonds() === 100, { gebucht: g.server.gebucht.size, offen: offen(g) });
}

console.log('iPhone: Katalog fehlte beim Start');
{
  const { g, app } = await angemeldet('apple');
  g.server.funktionen = false;
  await app.shop.buy(app.paket);
  Object.assign(g.server, { funktionen: true, netz: false });
  const app2 = await start(g);
  pruefe('ohne Netz gestartet: Kauf bleibt offen', offen(g) === 1 && g.server.gebucht.size === 0);
  g.server.netz = true;
  await app2.zurueck();
  pruefe('Rückkehr mit Netz lädt den Katalog und holt den Kauf nach', g.server.gebucht.size === 1 && offen(g) === 0, { gebucht: g.server.gebucht.size, offen: offen(g) });

  const g3 = (await angemeldet('apple')).g;
  g3.store.tx.push({ id: '2000000900000099', produkt: app.shop.catalog().items[0].apple, konto: KONTO, fertig: false });
  g3.speicher.delete('autobahn.auth'); g3.server.katalog = false;
  const app3 = await start(g3);
  g3.server.katalog = true;
  await app3.anmelden();
  pruefe('Anmeldung lädt den fehlenden Katalog und holt den Kauf nach', g3.server.gebucht.size === 1 && offen(g3) === 0);
}

console.log('Android: unverändert');
{
  const { g, app } = await angemeldet('google', { erweiterung: false });                               // so ist die Android-App heute gebaut
  await app.zurueck();
  pruefe('heutige App ohne Erweiterung: kein Kauf möglich', app.shop.buyState().why === 'native', app.shop.buyState());
  pruefe('heutige App: keine Kaufprüfung am Server, Katalog nur einmal geladen', !g.server.anfragen.some((p) => p.startsWith('/functions/')) && g.server.anfragen.filter((p) => p.endsWith('shop_catalog')).length === 1, g.server.anfragen);

  const b = await angemeldet('google');                                                                 // spätere APK mit Erweiterung
  b.g.server.funktionen = false;
  await b.app.shop.buy(b.app.paket);
  const k = b.app.letzter('purchaseProduct');
  pruefe('Kauf mit denselben Angaben wie bisher', JSON.stringify(k) === JSON.stringify({ productIdentifier: b.app.paket.google, appAccountToken: KONTO, autoAcknowledgePurchases: false, isConsumable: false }), k);
  b.g.server.funktionen = true;
  const neu = await start(b.g);
  pruefe('Konto-ID bleibt bei Google unverändert klein geschrieben', neu.letzter('getPurchases')?.appAccountToken === KONTO, neu.letzter('getPurchases'));
  pruefe('Wiederherstellung klappt, die App bestätigt nichts selbst', b.g.server.gebucht.size === 1 && neu.zaehle('acknowledgePurchase') === 0);
}

console.log('Einstellungen');
{
  const kat = JSON.parse(readFileSync(join(WURZEL, 'shop', 'katalog.json'), 'utf8'));
  pruefe('iPhone-App: autoFinishTransactions ist aus', IOS_EINSTELLUNG.plugins?.NativePurchases?.autoFinishTransactions === false);
  pruefe('alle Verkaufsschalter sind aus', Object.values(kat.verkauf).every((v) => v === false), kat.verkauf);
}

console.log(`${schlecht ? 'FEHLER' : 'OK'}: ${gut}/${gut + schlecht} Prüfungen bestanden`);
process.exit(schlecht ? 1 : 0);
