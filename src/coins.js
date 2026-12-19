// HIGHWAY OVERDOSE – Münzen auf dem Server (Schritt 1).
// Jede Änderung am Münzstand wird als Buchung gemerkt (eigene ID, nie doppelt) und mit autobahn_coins_sync an den
// Server geschickt (supabase-muenzen.sql). Der Stand des Servers ist maßgeblich: Nach jedem Abgleich gilt
// Münzen = Server-Stand + noch offene Buchungen. Ohne Verbindung oder solange der Server nicht eingerichtet ist,
// läuft alles wie bisher weiter und die Buchungen warten. Beim ersten Abgleich übernimmt der Server den bisherigen
// Stand (höchstens 500.000). Gegen Schummeln prüft der Server Obergrenzen je Art (siehe SQL-Datei).
import { rpc } from './online.js?v=20261219204317';
import * as acc from './account.js?v=20261219204317';

const MAX_Q = 500;                 // so viele offene Buchungen höchstens (ältere gehen im Grundstand auf)
const PER_CALL = 150;
const sign = (o) => (o.k === 'spend' || o.k === 'admin_zero' ? -1 : 1);
const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));

/** Summe der noch nicht bestätigten Buchungen (+ Einnahmen, − Ausgaben) */
export const pendingCoins = (save) => (save.coinQ || []).reduce((a, o) => a + sign(o) * (o.n || 0), 0);

const E = { save: null, write: null, onChange: null, blocked: null, busy: false, timer: 0, state: 'neu', wait: 0 };

function push(save, o) {
  const q = (save.coinQ ||= []);
  q.push(o);
  if (q.length > MAX_Q) q.splice(0, q.length - MAX_Q);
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
  return push(save, { op: uuid(), k: kind, n, ref, m: meta || undefined });
}
/** Münzen ausgeben (item: was gekauft wurde); gibt die Buchungs-ID zurück */
export function spend(save, n, item) {
  n = Math.max(0, Math.round(Number(n) || 0));
  if (!n) return null;
  save.coins -= n;
  return push(save, { op: uuid(), k: 'spend', n, ref: item || null });
}
/** Ausgabe zurücknehmen: noch offene Buchung streichen, sonst Erstattung buchen */
export function undoSpend(save, op, n) {
  if (!op) return;
  const q = save.coinQ || [];
  const i = q.findIndex((o) => o.op === op);
  if (i >= 0) { save.coins += q[i].n; q.splice(i, 1); return; }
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

/** einmal beim Start: Abgleich jetzt, nach Änderungen und jede Minute */
export function startCoins({ save, writeSave, onChange, blocked }) {
  Object.assign(E, { save, write: writeSave, onChange, blocked });
  kick(2500);
  setInterval(() => {
    if (Date.now() < E.wait) return;                       // Server fehlt oder offline: nicht jede Minute fragen
    if ((save.coinQ || []).length || Date.now() - ((save.coinSv && save.coinSv.at) || 0) > 300000) sync();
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
  const ops = (save.coinQ || []).slice(0, PER_CALL).map(({ op, k, n, ref, m }) => ({ op, k, n, ref, m }));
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
  save.coinQ = (save.coinQ || []).filter((o) => !done.has(o.op));
  const bal = Math.max(0, Math.round(Number(r.balance) || 0));
  const before = save.coins;
  save.coins = Math.max(0, bal + pendingCoins(save));
  save.coinSv = { bal, at: Date.now() };
  E.write(save);
  if (save.coins !== before && E.onChange) E.onChange(save.coins - before);
  if (r.more) kick(500);
}
