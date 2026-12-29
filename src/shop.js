// Diamanten-Shop: Guthaben (nur auf dem Server), Käufe, Tausch gegen Münzen, Battle-Pass-Stufen.
// Preise und Mengen: shop/katalog.json (zentral) → Server-Katalog. Hier nur Anzeige und Ablauf.
// Sicherheit: Der Server prüft jeden Kauf beim Zahlungsanbieter und bucht Ausgaben in einer Transaktion.
// Münzen und Pass-XP kommen als Gutschriften mit fester ID; jede wird genau einmal in den Spielstand übernommen.
import { SHOP_FALLBACK } from './shop-katalog.js?v=20261229192337';
import { rpc, SB_URL, KEY, pushProfile } from './online.js?v=20261229192337';
import * as acc from './account.js?v=20261229192337';
import { passOf, seasonInfo, levelOf } from './pass.js?v=20261229192337';
import { PASS } from './pass-config.js?v=20261229192337';
import { writeSave } from './save.js?v=20261229192337';
import { earn } from './coins.js?v=20261229192337';
import { geld } from './i18n.js?v=20261229192337';

const ua = navigator.userAgent;
/** In einer Store-App (Capacitor-Hülle)? Dann nie auf die Website oder Webpreise verweisen. */
export const IN_APP = /HighwayOverdoseApp/.test(ua);
export const PLATFORM = IN_APP ? (/iPhone|iPad|iPod/.test(ua) ? 'apple' : /Android/i.test(ua) ? 'google' : 'none') : 'web';
export const WEBSHOP = 'https://highwayoverdose.com/shop.html';

let save = null;
let cat = SHOP_FALLBACK, catFromServer = false;
let wallet = null;                 // { diamonds, grants, orders, ledger } vom Server
let status = 'idle';               // idle | loading | ok | offline | server | guest
let storePrices = {};              // Produkt-ID → lokalisierter Preis aus dem Store
const listeners = new Set();

export const onShop = (f) => { listeners.add(f); return () => listeners.delete(f); };
const emit = () => listeners.forEach((f) => { try { f(); } catch { /* egal */ } });
export const catalog = () => cat;
export const state = () => ({ status, diamonds: wallet ? wallet.diamonds : null, orders: wallet ? wallet.orders : [], fromServer: catFromServer });
export const diamonds = () => (wallet ? wallet.diamonds : 0);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => ((Math.random() * 16) | 0).toString(16)));

/** Testmodus für Entwickler (TestFlight/Lizenztester): einmal mit ?shoptest öffnen */
export function testMode() {
  try {
    if (new URLSearchParams(location.search).has('shoptest')) localStorage.setItem('autobahn.shopTest', '1');
    return localStorage.getItem('autobahn.shopTest') === '1';
  } catch { return false; }
}

// ---------------------------------------------------------------- Laden und Gutschriften
export async function loadCatalog() {
  try {
    const c = await rpc('autobahn_shop_catalog', {});
    if (c && Array.isArray(c.items)) { cat = c; catFromServer = true; }
  } catch { /* Server noch ohne Shop: Anzeige aus der Kopie, Käufe gesperrt */ }
  emit();
  return cat;
}

/** Guthaben und Gutschriften holen (beim Start, nach Anmeldung, beim Zurückkehren in die App) */
export async function refresh() {
  if (!acc.user()) { wallet = null; status = 'guest'; emit(); return null; }
  status = 'loading'; emit();
  try {
    wallet = await acc.rpcU('autobahn_shop_state', {});
    status = 'ok';
    applyGrants();
    klaere();
  } catch (e) { status = e.status === 404 ? 'server' : 'offline'; }
  emit();
  return wallet;
}

let lastApplied = [];
export const takeApplied = () => { const a = lastApplied; lastApplied = []; return a; };

/** fehlende Gutschriften genau einmal in den Spielstand übernehmen */
export function applyGrants() {
  if (!save || !wallet) return [];
  const sh = (save.shop ||= { applied: [] });
  if (!Array.isArray(sh.applied)) sh.applied = [];
  const done = new Set(sh.applied), s = seasonInfo(), news = [];
  for (const g of wallet.grants || []) {
    if (done.has(g.id)) continue;
    if (g.kind === 'pass_xp' || g.kind === 'premium') {
      if (g.season !== s.id) {
        if (Date.parse(g.at) < s.start) sh.applied.push(g.id);    // alte Saison: verfällt (wurde in der alten Saison gekauft)
        continue;                                                   // sonst später, wenn die Saison vom Server bestätigt ist
      }
      const p = passOf(save);
      if (g.kind === 'pass_xp') { p.xp += g.amount; (sh.belege ||= {})[g.id] = ['pass_xp', s.id, g.amount]; } else p.premium = s.id;   // Beleg: beim Zusammenführen zählt jede Gutschrift einmal
    } else if (g.kind === 'coins') {
      earn(save, 'grant', g.amount, g.id);
    }
    sh.applied.push(g.id);
    news.push(g);
  }
  if (news.length) { writeSave(save); acc.saveNow(); lastApplied = lastApplied.concat(news); }
  return news;
}

// ---------------------------------------------------------------- Battle-Pass-Stufen
export const passLevel = () => levelOf(passOf(save).xp).lvl;
export const seasonActive = () => {
  const sv = cat.season;
  if (catFromServer && sv) return !!sv.active && sv.id === seasonInfo().id;
  const s = seasonInfo(); return Date.now() >= s.start && Date.now() < s.end;
};
/** günstigste Kombination der Stufen-Pakete für genau n Stufen */
export function skipCost(n) {
  if (n <= 0) return null;
  const best = [0];
  for (let i = 1; i <= n; i++) {
    best[i] = null;
    for (const p of cat.skip) if (p.tiers <= i && best[i - p.tiers] != null && (best[i] == null || best[i - p.tiers] + p.diamonds < best[i])) best[i] = best[i - p.tiers] + p.diamonds;
  }
  return best[n];
}
/** Angebote für die aktuelle Stufe: nur Pakete, die bis zur letzten Stufe passen, dazu „Bis zum Ende“ */
export function skipOffers() {
  const lvl = passLevel(), left = PASS.tiers - lvl;
  if (left <= 0 || !seasonActive()) return { lvl, left, offers: [] };
  const offers = cat.skip.filter((p) => p.tiers <= left).map((p) => ({ tiers: p.tiers, cost: p.diamonds, id: p.id }));
  if (!offers.some((o) => o.tiers === left)) { const c = skipCost(left); if (c != null) offers.push({ tiers: left, cost: c, id: 'end', end: true }); }
  return { lvl, left, offers };
}
/** XP, die für die Stufen lvl+1 … lvl+n gutgeschrieben werden (wie auf dem Server) */
export function skipXp(lvl, n) { let x = 0; for (let i = lvl + 1; i <= lvl + n; i++) x += PASS.xpFor(i); return x; }

// ---------------------------------------------------------------- Ausgaben (Diamanten)
// Vorgänge ohne Antwort stehen im Spielstand (save.shop.offen: { Vorgangs-ID: { key, art, cost, at, kopf } }) und überleben einen Neustart.
// Gleiche Aktion → gleiche Vorgangs-ID (der Server bucht sie höchstens einmal). Ob gebucht wurde, zeigt das Kontobuch des Servers.
const offene = () => { const sh = (save.shop ||= { applied: [] }); return sh.offen && typeof sh.offen === 'object' ? sh.offen : (sh.offen = {}); };
const kopf = () => Math.max(0, ...((wallet && wallet.ledger) || []).map((l) => Date.parse(l.at) || 0));
let geklaert = [];
/** offene Vorgänge mit dem Kontobuch vergleichen: gebucht → erledigt, nach einer Minute ohne Buchung → nicht gebucht */
function klaere() {
  if (!save || !wallet || !Array.isArray(wallet.ledger)) return;
  const o = offene(), benutzt = new Set();
  let neu = false;
  for (const [op, v] of Object.entries(o)) {
    const i = wallet.ledger.findIndex((l, n) => !benutzt.has(n) && l.kind === v.art && l.delta === -v.cost && (Date.parse(l.at) || 0) > v.kopf);
    if (i >= 0) { benutzt.add(i); geklaert.push(v.key); }
    if (i >= 0 || Date.now() - v.at > 60000) { delete o[op]; neu = true; }
  }
  if (neu) writeSave(save);
}
/** gibt es Vorgänge, deren Ausgang noch unklar ist? */
export const unklar = () => !!save && Object.keys(offene()).length > 0;
async function spend(key, art, cost, fn, args) {
  if (unklar()) {                                             // erst klären, ob der vorige Versuch angekommen ist
    geklaert = [];
    if (!(await refresh()) || status !== 'ok') return { ok: false, err: 'offline', unklar: true };
    if (geklaert.includes(key)) return { ok: true, repeat: true };                    // war doch gebucht: nicht noch einmal
    if (Object.values(offene()).some((v) => v.art === art && v.key !== key)) return { ok: false, err: 'offline', unklar: true };
  }
  const o = offene(), op = Object.keys(o).find((k) => o[k].key === key) || uuid();
  if (!o[op]) { o[op] = { key, art, cost, at: Date.now(), kopf: kopf() }; writeSave(save); }
  const fertig = () => { delete offene()[op]; writeSave(save); };
  let r;
  try { r = await acc.rpcU(fn, { p_op: op, ...args }); } catch (e) {
    if (e.status) { fertig(); return { ok: false, err: e.status === 401 ? 'auth' : e.status === 404 ? 'server' : 'offline', http: e.status }; }   // der Server hat abgelehnt
    setTimeout(() => refresh(), 4000);
    return { ok: false, err: 'offline', unklar: true };      // nur die Antwort fehlt: Es kann gebucht sein
  }
  fertig();
  if (r && r.ok) await refresh();
  else if (r && typeof r.diamonds === 'number' && wallet) { wallet.diamonds = r.diamonds; emit(); }
  return r || { ok: false, err: 'server' };
}
/** Diamanten in Münzen tauschen: genau der gezeigte Betrag. Hat sich Preis oder Münzmenge geändert, wird nichts gebucht ('changed'). */
let tauschNeu = true;                // false: Server prüft die Münzmenge noch nicht (supabase-regeln.sql)
export async function exchange(item) {
  const key = `ex:${item.id}:${item.diamonds}:${item.coins}`, args = { p_id: item.id, p_cost: item.diamonds };
  if (tauschNeu) {
    const r = await spend(key, 'exchange', item.diamonds, 'autobahn_shop_exchange', { ...args, p_coins: item.coins });
    if (r.http !== 404) return r;
    tauschNeu = false;
  }
  await loadCatalog();                // alter Server: vor der Buchung mit dem aktuellen Angebot vergleichen
  const e = catFromServer && Array.isArray(cat.exchange) ? cat.exchange.find((x) => x.id === item.id) : null;
  if (catFromServer && (!e || e.coins !== item.coins || e.diamonds !== item.diamonds)) return { ok: false, err: 'changed' };
  return spend(key, 'exchange', item.diamonds, 'autobahn_shop_exchange', args);
}
/** Stufen kaufen. Saison, Stufe und Preis werden auf dem Server erneut geprüft. */
export async function skip(tiers, cost, lvl) {
  const kauf = () => spend(`skip:${seasonInfo().id}:${lvl}:${tiers}:${cost}`, 'skip', cost, 'autobahn_shop_skip',
    { p_tiers: tiers, p_cost: cost, p_season: seasonInfo().id, p_level: lvl });
  const r = await kauf();
  // 'level': Der Server kennt diesen Pass-Stand noch nicht (nichts gebucht). Einmal sichern und neu versuchen.
  return r && r.err === 'level' && await acc.saveNow() ? kauf() : r;
}

/** Premium-Pass der laufenden Saison mit Diamanten (Preis aus dem Katalog) */
export const premiumItem = () => cat.items.find((i) => i.kind === 'premium' && i.dia_price != null) || null;
/** gezeigt = bestätigter Preis: Hat sich der Katalog seit der Anzeige geändert, wird nichts gebucht ('changed') */
export async function buyPremium(gezeigt = null) {
  const it = premiumItem(), p = save.profile || {};
  if (!it) return { ok: false, err: 'off' };
  if (gezeigt !== null && gezeigt !== it.dia_price) return { ok: false, err: 'changed' };
  if (!p.pid || !p.token) return { ok: false, err: 'player' };
  const buy = () => spend(`prem:${seasonInfo().id}:${it.dia_price}`, 'premium', it.dia_price, 'autobahn_shop_premium',
    { p_player: p.pid, p_secret: p.token, p_season: seasonInfo().id, p_cost: it.dia_price });
  const r = await buy();
  if (!r || r.err !== 'profil') return r;
  // Fahrerprofil ist noch nicht online: hochladen (nur mit Namen) und einmal neu versuchen. Gebucht wurde noch nichts.
  try { if (!(await pushProfile(save))) return r; } catch { return { ok: false, err: 'offline' }; }
  return buy();
}

// ---------------------------------------------------------------- Käufe mit Echtgeld
/** Kauf-Erweiterung der App. Die Hülle legt sie selbst unter Capacitor.Plugins ab; registerPlugin gäbe es nur mit gebündeltem @capacitor/core. */
function nativePlugin() {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform() || !C.isPluginAvailable || !C.isPluginAvailable('NativePurchases')) return null;
  return (C.Plugins && C.Plugins.NativePurchases) || null;
}
const productId = (item) => (PLATFORM === 'apple' ? item.apple : PLATFORM === 'google' ? item.google : item.id);

/** Darf hier gekauft werden? { ok, why } – Live-Verkauf bleibt aus, bis er auf dem Server freigegeben ist. */
export function buyState() {
  const sales = cat.sales || {};
  if (PLATFORM === 'none') return { ok: false, why: 'platform' };
  if (PLATFORM === 'web') return sales.web ? { ok: true, via: 'web' } : sales.test && testMode() ? { ok: true, via: 'web', test: true } : { ok: false, why: 'closed' };
  if (!nativePlugin()) return { ok: false, why: 'native' };
  if (!catFromServer) return { ok: false, why: 'server' };
  if (sales[PLATFORM]) return { ok: true, via: PLATFORM };
  if (sales.test && testMode()) return { ok: true, via: PLATFORM, test: true };
  return { ok: false, why: 'closed' };
}

/** lokalisierte Preise aus dem Store (nur in der App). Ohne Store-Preis wird kein Preis erfunden. */
export async function loadStorePrices() {
  const np = nativePlugin();
  if (!np) return storePrices;
  try {
    const ids = cat.items.filter((i) => i.kind === 'diamonds').map(productId);
    const { products } = await np.getProducts({ productIdentifiers: ids });
    storePrices = Object.fromEntries((products || []).map((p) => [p.identifier, { text: p.priceString, value: Number(p.price) }]));
  } catch { /* Store nicht erreichbar */ }
  emit();
  return storePrices;
}
/** angezeigter Preis eines Pakets: Store-Preis in der App, Webpreis im Browser */
export function priceOf(item) {
  if (PLATFORM === 'web') return { text: euro(item.web_price_cents), value: item.web_price_cents / 100 };
  return storePrices[productId(item)] || null;
}
/** Cent-Betrag in der Schreibweise der Sprache. Die Währung steht im Katalog und hängt nie von der Sprache ab. */
export const euro = (c) => geld(c / 100, cat.currency || SHOP_FALLBACK.currency);
/** Paket mit dem niedrigsten tatsächlichen Preis pro Diamant (nur wenn alle Preise bekannt sind) */
export function bestValue() {
  const packs = cat.items.filter((i) => i.kind === 'diamonds');
  const ps = packs.map((p) => ({ p, pr: priceOf(p) }));
  if (ps.some((x) => !x.pr || !Number.isFinite(x.pr.value) || x.pr.value <= 0)) return null;
  return ps.reduce((a, b) => (b.pr.value / b.p.diamonds < a.pr.value / a.p.diamonds ? b : a)).p.id;
}

let ausstehend = false;              // Ein bezahlter Kauf konnte noch nicht geprüft werden: beim Zurückkehren in die App nachholen
const spaeter = (r) => !r.ok && ['offline', 'server', 'auth'].includes(r.err);
async function verify(tx, item) {
  const t = await acc.token();
  if (!t) return { ok: false, err: 'auth' };
  const body = PLATFORM === 'apple' ? { transactionId: String(tx.transactionId) } : { productId: productId(item), purchaseToken: tx.purchaseToken };
  try {
    const r = await fetch(`${SB_URL}/functions/v1/shop-${PLATFORM}`, {
      method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return await r.json();
  } catch { return { ok: false, err: 'offline' }; }
}

/** Paket kaufen. Nur auf ausdrücklichen Tipp des Spielers, nie automatisch. */
export async function buy(item) {
  const bs = buyState();
  if (!bs.ok) return { ok: false, err: bs.why };
  if (bs.via === 'web') { window.open(`${WEBSHOP}?paket=${encodeURIComponent(item.id)}`, '_blank', 'noopener'); return { ok: true, web: true }; }
  const u = acc.user();
  if (!u) return { ok: false, err: 'auth' };
  const np = nativePlugin();
  let tx;
  try {
    tx = await np.purchaseProduct({ productIdentifier: productId(item), appAccountToken: u.id, autoAcknowledgePurchases: false, isConsumable: false });
  } catch (e) {
    const m = String((e && (e.code || e.message)) || '');
    return { ok: false, err: /cancel/i.test(m) ? 'cancel' : /pending|deferred/i.test(m) ? 'pending' : 'store' };
  }
  const r = await verify(tx, item);
  if (spaeter(r)) ausstehend = true;
  if (r.ok) {
    if (PLATFORM === 'apple') { try { await np.acknowledgePurchase({ purchaseToken: String(tx.transactionId) }); } catch { /* beim nächsten Start */ } }
    await refresh();
  }
  return r.ok ? { ok: true, added: item.diamonds } : { ok: false, err: r.pending ? 'pending' : r.err || 'verify', keep: true };
}

/** Nicht abgeschlossene Käufe (App-Absturz, keine Verbindung) erneut prüfen – beim Start, nach einer Anmeldung und, solange etwas aussteht, beim Zurückkehren.
 *  Mehrfaches Prüfen schadet nicht: Der Server bucht jede Transaktion höchstens einmal. */
export async function recoverPurchases() {
  const np = nativePlugin(), u = acc.user();
  if (!np || !u) return;
  ausstehend = true;
  if (!catFromServer) await loadCatalog();
  if (!catFromServer) return;
  try {
    // Apple liefert die Konto-ID in Großbuchstaben, und die Erweiterung vergleicht zeichengenau. Google gibt sie so zurück, wie sie beim Kauf gesetzt wurde.
    const { purchases } = await np.getPurchases({ appAccountToken: PLATFORM === 'apple' ? u.id.toUpperCase() : u.id });
    let offen = false;
    for (const tx of purchases || []) {
      const item = cat.items.find((i) => productId(i) === (tx.productIdentifier || tx.productId));
      if (!item || item.kind !== 'diamonds') continue;
      if (PLATFORM === 'google' && tx.purchaseState && String(tx.purchaseState) !== '1' && String(tx.purchaseState) !== 'PURCHASED') continue;
      const r = await verify(tx, item);
      if (spaeter(r)) offen = true;
      if (r.ok && PLATFORM === 'apple') { try { await np.acknowledgePurchase({ purchaseToken: String(tx.transactionId) }); } catch { /* später */ } }
    }
    ausstehend = offen;
    await refresh();
  } catch { /* später */ }
}

/** beim Spielstart */
export function initShop(s) {
  save = s;
  let uid = acc.user() && acc.user().id;
  acc.onChange(() => { const u = acc.user() && acc.user().id; if (u !== uid) { uid = u; refresh(); recoverPurchases(); } });   // nur bei Konto-Wechsel
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { refresh(); if (ausstehend) recoverPurchases(); } });
  loadCatalog().then(() => { refresh(); loadStorePrices(); recoverPurchases(); });
}
