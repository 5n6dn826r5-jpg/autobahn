// Bestätigung nach der Registrierung (bestaetigung.html). Prüft den echten Rückweg von Supabase Auth genau einmal:
// – Fehlerangaben des Anbieters gehen vor (abgelaufener, manipulierter oder schon benutzter Link → „invalid“).
// – Eingesetzt ist der bisherige Fragment-Ablauf (#access_token=…&type=signup). Ein Code im Query (PKCE) wird hier nicht
//   verarbeitet, weil das Spiel ihn nicht anfordert.
// – Der Nutzer wird mit dem zu diesem Vorgang gehörenden Zugriffstoken bei Supabase Auth abgefragt (GET /auth/v1/user).
//   Erfolg nur bei bestätigter E-Mail und Registrierungskontext. Keine Auswertung der Token-Inhalte im Browser.
// – Die Sitzung wird unter dem bisherigen Schlüssel für das Spiel übernommen, aber nie über die Anmeldung einer anderen
//   Person geschrieben. Der Spielstand (autobahn.save) wird nicht angefasst; den Cloud-Abgleich macht das Spiel wie bisher.
// – Die Ansicht bekommt nur { kind, verified, signedIn }: keine Tokens, keine E-Mail-Adresse.
import { SB_URL, KEY, AUTH_KEY, sessionRecord } from './authcore.js?v=20261221021041';

const SEEN = 'autobahn.bestaetigt';   // nur dieser Tab (sessionStorage): Kennung für Neuladen und Zurück, kein Token
const LIMIT = 15000;                    // ms bis „Prüfung unterbrochen“

/** Supabase Auth: Nutzer zum Zugriffstoken. { user } | { bad } (Token ungültig) | { net } (Verbindung/Server) */
async function fetchUser(token) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), LIMIT);
  try {
    const r = await fetch(`${SB_URL}/auth/v1/user`, {
      headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal,
    });
    if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) return { bad: true };
    if (!r.ok) return { net: true };
    return { user: await r.json() };
  } catch { return { net: true }; } finally { clearTimeout(t); }
}
const confirmedAt = (u) => (u && (u.email_confirmed_at || u.confirmed_at)) || '';
const confirmed = (u) => !!(u && typeof u.id === 'string' && u.id && confirmedAt(u) && !Number.isNaN(Date.parse(confirmedAt(u))));
const readJSON = (store, key) => { try { return JSON.parse(store.getItem(key) || 'null'); } catch { return null; } };

/** Neuladen oder Zurück (Adresse ohne Rückgabe): Erfolg nur, wenn dieser Tab die Bestätigung schon geprüft hat
 *  und die übernommene Sitzung derselben Person bei Supabase weiterhin eine bestätigte E-Mail hat. */
async function again() {
  const m = readJSON(sessionStorage, SEEN);
  if (!m || !m.uid || m.signedIn !== true) return { kind: 'invalid' };
  const s = readJSON(localStorage, AUTH_KEY);
  if (!s || !s.user || s.user.id !== m.uid || !s.access || !(s.exp - Date.now() > 30000)) return { kind: 'invalid' };
  const r = await fetchUser(s.access);
  if (r.net) return { kind: 'network' };
  if (r.bad || !confirmed(r.user) || r.user.id !== m.uid) return { kind: 'invalid' };
  return { kind: 'signup', verified: true, signedIn: true };
}

export async function signupResult(ret) {
  const P = new URLSearchParams(ret.hash || ''), Q = new URLSearchParams(ret.search || '');
  const has = (k) => P.has(k) || Q.has(k);
  if (has('error') || has('error_code') || has('error_description')) return { kind: 'invalid' };
  if (has('code')) return { kind: 'invalid' };
  const access = P.get('access_token'), refresh = P.get('refresh_token');
  if (!access && !refresh) return again();
  if (!access || !refresh || P.get('type') !== 'signup') return { kind: 'invalid' };
  const r = await fetchUser(access);
  if (r.net) return { kind: 'network' };
  if (r.bad || !confirmed(r.user)) return { kind: 'invalid' };
  // Sitzung übernehmen: leer oder dieselbe Person → ja; andere Person angemeldet → nicht ersetzen
  let signedIn = false;
  try {
    const prev = readJSON(localStorage, AUTH_KEY);
    const other = prev && prev.user && prev.user.id && prev.user.id !== r.user.id;
    if (!other) {
      localStorage.setItem(AUTH_KEY, JSON.stringify(sessionRecord({ access_token: access, refresh_token: refresh, expires_in: P.get('expires_in'), user: r.user }, prev)));
      signedIn = true;
    }
  } catch { signedIn = false; }
  try { sessionStorage.setItem(SEEN, JSON.stringify({ uid: r.user.id, signedIn })); } catch { /* privater Modus */ }
  return { kind: 'signup', verified: true, signedIn };
}

// ---------------------------------------------------------------- Seite
const ret = typeof window.hoTakeReturn === 'function' ? window.hoTakeReturn() : { hash: '', search: '' };
const result = signupResult(ret).catch(() => ({ kind: 'network' }));
const view = new Promise((ok) => {
  const go = () => ok(window.HOBestaetigung);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go, { once: true }); else go();
});
Promise.all([result, view]).then(([r, ui]) => {
  if (!ui) return;
  if (r && r.kind === 'signup' && r.verified === true) ui.show(r.signedIn === true ? 'signed' : 'confirmed');
  else ui.show(r && r.kind === 'network' ? 'problem' : 'invalid');
});
