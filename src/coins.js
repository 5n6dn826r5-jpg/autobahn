// HIGHWAY OVERDOSE – Münzen auf dem Server (Schritt 1).
// Jede Änderung am Münzstand wird als Buchung gemerkt (eigene ID, nie doppelt) und mit autobahn_coins_sync an den
// Server geschickt (supabase-muenzen.sql). Der Stand des Servers ist maßgeblich: Nach jedem Abgleich gilt
// Münzen = Server-Stand + noch offene Buchungen. Ohne Verbindung oder solange der Server nicht eingerichtet ist,
// läuft alles wie bisher weiter und die Buchungen warten. Beim ersten Abgleich übernimmt der Server den bisherigen
// Stand (höchstens 500.000). Gegen Schummeln prüft der Server Obergrenzen je Art (siehe SQL-Datei).
// Einnahmen über einer Tagesgrenze (z. B. zwei offline abgeholte Tagesboni) warten hier bis zum nächsten Tag.
// Eine laufende Fahrt steht als save.fahrtOffen im Spielstand: Wird die App beendet, bucht sie der nächste Start einmal.
import { rpc } from './online.js?v=20261226051401';
import * as acc from './account.js?v=20261226051401';
import { SAVE_KEY } from './save.js?v=20261226051401';

const PER_CALL = 150;
// Tagesgrenzen des Servers (Tag in Berlin): Anzahl je Art, Summe je Art
const TAG_ANZAHL = { daily: 1, ad_free: 3, ad_wheel: 1, ad_double: 50 };
const TAG_SUMME = { mission: 15000, pass: 400000, rival: 200000 };
const sign = (o) => (o.k === 'spend' || o.k === 'admin_zero' ? -1 : 1);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

/** Summe der noch nicht bestätigten Buchungen (+ Einnahmen, − Ausgaben) und der Münzen der laufenden Fahrt */
export const pendingCoins = (save) => (save.coinQ || []).reduce((a, o) => a + sign(o) * (o.n || 0), 0) + ((save.fahrtOffen && save.fahrtOffen.n) || 0);

const E = { save: null, write: null, onChange: null, blocked: null, busy: false, timer: 0, state: 'neu', wait: 0, kat: 0, onReject: null };
/** älteste Preisliste, die der Server noch annimmt (0 = unbekannt oder Server prüft Preise noch nicht) */
export const serverKatalog = () => E.kat;

function push(save, o) {
  o.at = Date.now();
  (save.coinQ ||= []).push(o);
  kick();
  return o.op;
}

/** Münzen gutschreiben: sofort im Spiel, die Buchung geht an den Server (kind: Art, ref: Beleg oder Bezug) */
export function earn(save, kind, n, ref = null, meta = null) {
  n = Math.max(0, Math.round(Number(n) || 0));
  if (!n) return null;
  save.coins += n;
  return push(save, { op: uuid(), k: kind, n, ref, m: meta || undefined });
}
/** nur buchen – die Münzen sind schon im Stand (Fahrt: während der Runde mitgezählt) */
export function book(save, kind, n, ref = null, meta = null) {
  n = Math.max(0, Math.round(Number(n) || 0));
  if (!n) return null;
  let op = uuid();
  if (kind === 'run' && save.fahrtOffen && save.fahrtOffen.s === SITZUNG) { op = save.fahrtOffen.op; delete save.fahrtOffen; }   // dieselbe ID wie vorgemerkt
  return push(save, { op, k: kind, n, ref, m: meta || undefined });
}

// ---------------------------------------------------------------- laufende Fahrt
const SITZUNG = uuid().slice(0, 8);
/** Münzen der laufenden Fahrt vormerken (stehen schon in save.coins). n: noch nicht gebucht, t: Fahrzeit s, b: Münzboost, x: sein Zuschlag */
export function merkeFahrt(save, n, { t = 0, b = false, x = 0 } = {}) {
  if (!(n > 0)) return;
  if (save.fahrtOffen && save.fahrtOffen.s !== SITZUNG) uebernimmFahrt(save, true);
  save.fahrtOffen = { op: save.fahrtOffen ? save.fahrtOffen.op : uuid(), s: SITZUNG, n: Math.round(n), t: Math.round(t), b: !!b, x: Math.round(x) || 0, at: Date.now() };
}
/** Fahrt, bei der die App beendet wurde: genau einmal buchen. Gibt die Münzen zurück (-1: läuft evtl. in einem zweiten Fenster, später erneut) */
export function uebernimmFahrt(save, sofort = false) {
  const f = save.fahrtOffen;
  if (!f || f.s === SITZUNG) return 0;
  if (!sofort) {
    let at = f.at || 0;
    try { at = Math.max(at, JSON.parse(localStorage.getItem(SAVE_KEY)).fahrtOffen.at || 0); } catch { /* nichts gespeichert */ }
    if (Date.now() - at < 10000 && at <= Date.now()) return -1;
  }
  delete save.fahrtOffen;
  if ((save.coinQ || []).some((o) => o.op === f.op)) return 0;
  const x = Math.max(0, Math.round(f.x || 0)), n = Math.max(0, Math.round(f.n || 0)) + x;
  save.coins += x;                                                  // der Zuschlag des Münzboosts kommt sonst erst am Fahrtende dazu
  push(save, { op: f.op, k: 'run', n, ref: null, m: { t: Math.max(0, Math.min(7200, f.t || 0)), b: !!f.b } });
  return n;
}
/** Münzen ausgeben (item: was gekauft wurde); gibt die Buchungs-ID zurück */
export function spend(save, n, item, meta = null) {
  n = Math.max(0, Math.round(Number(n) || 0));
  if (!n) return null;
  save.coins -= n;
  return push(save, { op: uuid(), k: 'spend', n, ref: item || null, m: meta || undefined });
}
/** Ausgabe zurücknehmen: noch nie gesendete Buchung streichen, sonst Erstattung buchen */
export function undoSpend(save, op, n) {
  if (!op) return;
  const q = save.coinQ || [];
  const i = q.findIndex((o) => o.op === op);
  if (i >= 0 && !q[i].s) { save.coins += q[i].n; q.splice(i, 1); return; }
  earn(save, 'refund', n, op);
}
/** Leitstelle: Münzen auf 0 (nur Admin-Konten, prüft der Server) */
export function adminZero(save) {
  const n = Math.max(0, Math.round(save.coins));
  save.coins = 0;
  push(save, { op: uuid(), k: 'admin_zero', n });
}

function kick(ms = 1500) {
  if (!E.save) return;
  clearTimeout(E.timer);
  E.timer = setTimeout(sync, ms);
}

const TAG = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' });
/** was der Server heute schon gebucht hat: { d: Tag, n: { Art: Anzahl }, s: { Art: Summe } } */
function tagStand(save) {
  const d = TAG.format(new Date()), t = save.coinSv && save.coinSv.tag;
  return t && t.d === d ? { d, n: { ...t.n }, s: { ...t.s } } : { d, n: {}, s: {} };
}
/** Buchungen, die jetzt an den Server gehen. Über einer Tagesgrenze warten sie; Ausgaben warten mit, wenn sie davon bezahlt sind */
function auswahl(save) {
  const tag = tagStand(save), out = [];
  const datumZaehlt = save.coinSv && save.coinSv.regeln >= 2;       // neuer Server: Tagesbonus gilt je Datum im Beleg
  let guthaben = save.coinSv ? save.coinSv.bal : Infinity, wartet = false;
  for (const o of save.coinQ || []) {
    if (out.length >= PER_CALL) break;
    if (o.k === 'spend') {
      if (!o.s && wartet && guthaben < o.n) continue;
      guthaben -= o.n;
    } else {
      const max = o.k === 'daily' && datumZaehlt ? 0 : TAG_ANZAHL[o.k], sum = TAG_SUMME[o.k];
      const n = tag.n[o.k] || 0, s = tag.s[o.k] || 0;
      if (!o.s && ((max && n >= max) || (sum && s > 0 && s + o.n > sum))) { wartet = true; continue; }
      if (max) tag.n[o.k] = n + 1;
      if (sum) tag.s[o.k] = s + o.n;
      guthaben = o.k === 'admin_zero' ? 0 : guthaben + o.n;
    }
    out.push(o);
  }
  return out;
}

/** einmal beim Start: Abgleich jetzt, nach Änderungen und jede Minute */
export function startCoins({ save, writeSave, onChange, blocked, onReject = null }) {
  Object.assign(E, { save, write: writeSave, onChange, blocked, onReject });
  const nachbuchen = () => { const n = uebernimmFahrt(save); if (n > 0) writeSave(save); else if (n < 0) setTimeout(nachbuchen, 11000); };
  nachbuchen();
  kick(2500);
  setInterval(() => {
    if (Date.now() < E.wait) return;                       // Server fehlt oder offline: nicht jede Minute fragen
    if (auswahl(save).length || Date.now() - ((save.coinSv && save.coinSv.at) || 0) > 300000) sync();
  }, 60000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kick(800); });
}
export const coinState = () => E.state;

/** Abgleich mit dem Server */
export async function sync() {
  const save = E.save;
  if (!save || E.busy) return;
  if (E.blocked && E.blocked()) { kick(5000); return; }          // während einer Fahrt nicht (Münzen zählen mit)
  const P = save.profile || {};
  if (!P.pid || !P.token || !P.setup) return;                     // erst mit Fahrerprofil
  E.busy = true;
  const wahl = auswahl(save);
  if (wahl.some((o) => !o.s)) { for (const o of wahl) o.s = 1; E.write(save); }   // „gesendet“ überlebt einen Neustart: nie streichen, nur erstatten
  const ops = wahl.map(({ op, k, n, ref, m }) => ({ op, k, n, ref, m }));
  const body = { p_player: P.pid, p_secret: P.token, p_local: Math.max(0, Math.round(save.coins - pendingCoins(save))), p_ops: ops };
  let r = null;
  try {
    if (acc.user()) {
      try { r = await acc.rpcU('autobahn_coins_sync', body); } catch (e) { if (e.status !== 401 && e.message !== 'auth') throw e; r = await rpc('autobahn_coins_sync', body); }
    } else r = await rpc('autobahn_coins_sync', body);
  } catch (e) {
    E.busy = false;
    E.state = e && e.status === 404 ? 'fehlt' : 'offline';       // „fehlt“: Server noch nicht eingerichtet – alles wie bisher
    const ms = e && e.status === 404 ? 600000 : 30000;
    E.wait = Date.now() + ms;
    kick(ms);
    return;
  }
  E.busy = false;
  if (!r || !r.ok) { E.state = (r && r.err) || 'fehler'; E.wait = Date.now() + 120000; return; }
  E.state = 'ok'; E.wait = 0;
  // bestätigt (auch abgelehnt) ist erledigt; nur „konto“ (Diamanten-Tausch ohne Anmeldung) bleibt für später
  const done = new Set((r.res || []).filter((x) => x && x.op && (x.ok || x.err !== 'konto')).map((x) => x.op));
  // abgelehnte Käufe (falscher Preis oder nicht genug Münzen): Artikel zurückgeben (die Münzen kommen über den Serverstand zurück)
  const grund = new Map((r.res || []).filter((x) => x && x.op && !x.ok && (x.err === 'preis' || x.err === 'funds')).map((x) => [x.op, x.err]));
  const falsch = new Set(grund.keys());
  // Tageszähler und Einnahmen, die der Server nur teilweise oder gar nicht anerkannt hat
  const tag = tagStand(save), nach = new Map(wahl.map((o) => [o.op, o]));
  let gekappt = 0;
  for (const x of r.res || []) {
    const o = x && nach.get(x.op);
    if (!o || sign(o) < 0) continue;
    const d = x.ok ? Math.max(0, Number(x.d) || 0) : 0;
    if (x.ok || x.err === 'used' || x.err === 'day') { if (TAG_ANZAHL[o.k]) tag.n[o.k] = (tag.n[o.k] || 0) + 1; }
    if (TAG_SUMME[o.k]) tag.s[o.k] = (tag.s[o.k] || 0) + d;
    if (x.err !== 'konto' && !x.dup) gekappt += Math.max(0, o.n - d);
  }
  const zurueck = falsch.size ? (save.coinQ || []).filter((o) => falsch.has(o.op) && o.k === 'spend' && o.m && o.m.v) : [];
  save.coinQ = (save.coinQ || []).filter((o) => !done.has(o.op));
  if (Number(r.kat_min) > 0) E.kat = Number(r.kat_min);
  if (zurueck.length && E.onReject) E.onReject(zurueck.reverse(), zurueck.some((o) => grund.get(o.op) === 'preis') ? 'preis' : 'funds');
  const bal = Math.max(0, Math.round(Number(r.balance) || 0));
  const before = save.coins;
  save.coins = Math.max(0, bal + pendingCoins(save));
  save.coinSv = { bal, at: Date.now(), tag, ...(Number(r.regeln) > 0 ? { regeln: Number(r.regeln) } : {}) };
  E.write(save);
  if (save.coins !== before && E.onChange) E.onChange(save.coins - before, { gekappt });
  if (r.more || auswahl(save).some((o) => !nach.has(o.op))) kick(500);
}
