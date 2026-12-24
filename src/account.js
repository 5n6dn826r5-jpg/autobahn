// Spielerkonto (Supabase Auth): Anmeldung mit E-Mail/Passwort (später Google, Apple, Facebook) und Spielstand in der Cloud.
// Gäste spielen wie bisher nur mit dem Speicher auf dem Gerät. Mit Konto wird der Spielstand automatisch gesichert
// und lässt sich auf einem neuen Handy oder nach dem Löschen der App wiederholen.
// Sitzung liegt unter einem eigenen Schlüssel (autobahn.auth); der Spielstand-Schlüssel autobahn.save bleibt wie er ist.
import { SB_URL, KEY, AUTH_KEY, WEB_URL, SIGNUP_URL, sessionRecord, resendSignup, resendSperre, resendWait } from './authcore.js?v=20261224122606';
import { setWriteHook, importData, istStand, gesperrt, sichereStand, vereinige, pruefeStand } from './save.js?v=20261224122606';

export { WEB_URL };
// Anbieter, die im Supabase-Dashboard schon eingerichtet sind (die anderen Knöpfe zeigen „bald“)
export const PROVIDERS = { google: true, apple: false, facebook: false };
// Konto für alle sichtbar (E-Mail-Versand über Brevo, Absender noreply@highwayoverdose.com)
export const PUBLIC = true;

let st = load();
let save = null, timer = 0, laufend = null, aenderung = 0;
const listeners = new Set();

function load() { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch { return null; } }
function store() {
  try { if (st) localStorage.setItem(AUTH_KEY, JSON.stringify(st)); else localStorage.removeItem(AUTH_KEY); } catch { /* voll */ }
  listeners.forEach((f) => { try { f(); } catch { /* egal */ } });
}
export const onChange = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const visible = () => { try { if (new URLSearchParams(location.search).has('konto')) localStorage.setItem('autobahn.kontoTest', '1'); return PUBLIC || localStorage.getItem('autobahn.kontoTest') === '1'; } catch { return PUBLIC; } };
export const user = () => (st ? st.user : null);
export const syncInfo = () => (st ? { at: st.at || null, dirty: !!st.dirty, err: st.err || '' } : null);

// ---------------------------------------------------------------- Auth-Anfragen
const MSG = [
  [/invalid login credentials/i, 'E-Mail oder Passwort falsch.'],
  [/email not confirmed/i, 'Bitte zuerst den Link in der Bestätigungs-Mail antippen.'],
  [/already registered|already exists/i, 'Für diese E-Mail gibt es schon ein Konto. Melde dich an.'],
  [/password should be|weak password|at least/i, 'Das Passwort ist zu schwach (mindestens 8 Zeichen, nicht zu einfach).'],
  [/rate limit|too many/i, 'Zu viele Versuche. Bitte in ein paar Minuten nochmal.'],
  [/invalid email|unable to validate email|email address .* invalid/i, 'Diese E-Mail-Adresse ist ungültig.'],
  [/signups not allowed|signup is disabled/i, 'Registrieren ist gerade nicht möglich.'],
  [/same password|different from the old/i, 'Das neue Passwort muss anders sein als das alte.'],
];
function nice(t, status) {
  const m = MSG.find(([re]) => re.test(t || ''));
  if (m) return m[1];
  if (status === 429) return MSG[4][1];
  return 'Das hat nicht geklappt. Bitte später nochmal versuchen.';
}
async function auth(path, body, { method = 'POST', token } = {}) {
  let r;
  try {
    r = await fetch(`${SB_URL}/auth/v1/${path}`, {
      method, headers: { apikey: KEY, 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch { return { ok: false, msg: 'Keine Internetverbindung.' }; }
  let j = null; try { j = await r.json(); } catch { /* leer */ }
  if (!r.ok) {
    const roh = (j && (j.msg || j.error_description || j.message || j.error_code)) || '';
    return { ok: false, status: r.status, msg: nice(roh, r.status), ...(MSG[1][0].test(roh) || (j && j.error_code === 'email_not_confirmed') ? { unbestaetigt: true } : {}) };
  }
  return { ok: true, data: j };
}
// Passwort vergessen und Anbieter-Anmeldung kehren wie bisher zum Spieleinstieg zurück
const redirect = () => `redirect_to=${encodeURIComponent(WEB_URL)}`;

function setSession(d) {
  st = sessionRecord(d, st);
  store();
}
/** gültiges Zugriffs-Token des Kontos (für Shop-Funktionen) oder null */
export async function token() {
  if (!st || !st.refresh) return null;
  if (st.access && st.exp - Date.now() > 60000) return st.access;
  const r = await auth('token?grant_type=refresh_token', { refresh_token: st.refresh });
  if (!r.ok) { if (r.status && r.status < 500 && r.status !== 429) { st = null; store(); } return null; }
  setSession(r.data);
  return st.access;
}
/** RPC mit dem angemeldeten Konto (Shop: Guthaben, Ausgaben) */
export async function rpcU(fn, body) {
  const t = await token();
  if (!t) { const e = new Error('auth'); e.status = 401; throw e; }
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${t}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  if (!r.ok) { const e = new Error(`${fn} ${r.status}`); e.status = r.status; throw e; }
  const x = await r.text();
  return x ? JSON.parse(x) : null;
}

export async function signUp(email, password) {
  // eigener Rückweg nur für die Registrierung: Bestätigungsseite prüft den Link und übergibt die Sitzung ans Spiel
  const r = await auth(`signup?redirect_to=${encodeURIComponent(SIGNUP_URL)}`, { email, password });
  if (!r.ok) return r;
  if (r.data && r.data.access_token) { setSession(r.data); return { ok: true, session: true }; }
  // Supabase meldet bei schon vorhandener E-Mail (aus Datenschutzgründen) ebenfalls Erfolg, aber ohne Identitäten
  const ids = r.data && (r.data.identities || (r.data.user && r.data.user.identities));
  if (Array.isArray(ids) && !ids.length) return { ok: false, msg: MSG[2][1] };
  resendSperre();
  return { ok: true, confirm: true };
}
export { resendWait };
const ERNEUT = {
  ok: 'Wenn diese Adresse noch nicht bestätigt ist, ist eine neue Mail unterwegs. Schau auch im Spam-Ordner nach.',
  warten: 'Die letzte Mail ist gerade erst raus. Bitte warte noch kurz.', viele: MSG[4][1], netz: 'Keine Internetverbindung.', fehler: 'Das hat nicht geklappt. Bitte später nochmal versuchen.',
};
/** Bestätigungsmail erneut senden (nach der Registrierung oder bei „email not confirmed“). Die Meldung verrät nie, ob es das Konto gibt */
export async function resend(email) { const k = await resendSignup(email); return { ok: k === 'ok', msg: ERNEUT[k] || ERNEUT.fehler }; }
export async function signIn(email, password) {
  const r = await auth('token?grant_type=password', { email, password });
  if (!r.ok) return r;
  setSession(r.data);
  return { ok: true };
}
export const recover = (email) => auth(`recover?${redirect()}`, { email });
export async function newPassword(password) {
  const t = await token();
  if (!t) return { ok: false, msg: 'Der Link ist abgelaufen. Bitte „Passwort vergessen“ nochmal anfordern.' };
  return auth('user', { password }, { method: 'PUT', token: t });
}
export async function signOut() {
  clearTimeout(timer);
  if (st && st.dirty) await push(false);
  const t = st && st.access;
  st = null; store();
  if (t) auth('logout', null, { token: t });
}
/** Rückweg der Anbieter-Anmeldung in die Handy-App (in Supabase unter Redirect URLs eingetragen) */
export const APP_RETURN = 'de.highwayoverdose.game://login';
/** Läuft das Spiel in der Android- oder iPhone-App mit Browser- und App-Plugin? */
function nativeApp() {
  const C = window.Capacitor;
  try { return !!(C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.Browser && C.Plugins.App); } catch { return false; }
}
/** Anmeldung über Google, Apple oder Facebook. In der App öffnet sich der System-Browser
 *  (Google erlaubt keine Anmeldung in eingebetteten Ansichten), danach führt der Link zurück in die App. */
export function oauth(provider) {
  if (nativeApp()) {
    const url = `${SB_URL}/auth/v1/authorize?provider=${provider}&redirect_to=${encodeURIComponent(APP_RETURN)}`;
    window.Capacitor.Plugins.Browser.open({ url, presentationStyle: 'popover' }).catch(() => { location.href = url; });
    return;
  }
  location.href = `${SB_URL}/auth/v1/authorize?provider=${provider}&${redirect()}`;
}

/** Sitzung aus dem #-Teil einer Rückkehr-Adresse übernehmen */
function parseAuth(h) {
  if (!/access_token=|error_description=/.test(h || '')) return null;
  const p = new URLSearchParams(h.replace(/^[#?]/, ''));
  if (p.get('error_description')) return { type: 'error', msg: /expired|invalid/i.test(p.get('error_description')) ? 'Der Link ist abgelaufen oder wurde schon benutzt.' : 'Die Anmeldung hat nicht geklappt.' };
  const access = p.get('access_token');
  let u = {};
  try { const b = access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); const j = JSON.parse(atob(b)); u = { id: j.sub, email: j.email, app_metadata: j.app_metadata }; } catch { /* egal */ }
  // ein fremder Link darf ein angemeldetes Konto nicht still austauschen (der Spielstand ginge sonst an das andere Konto)
  if (st && st.user && st.user.id && u.id !== st.user.id) return { type: 'error', msg: 'Du bist schon mit einem anderen Konto angemeldet. Melde dich dort zuerst ab und öffne den Link dann noch einmal.' };
  setSession({ access_token: access, refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in'), user: u });
  return { type: p.get('type') || 'login' };
}
/** Rückkehr aus E-Mail-Link oder Anbieter-Anmeldung (Browser-Version) */
export function handleRedirect() {
  const h = location.hash || '';
  if (!/access_token=|error_description=/.test(h)) return null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch { /* egal */ }
  return parseAuth(h);
}
/** In der App: Rückkehr aus dem System-Browser abfangen und an cb melden */
export function onAppLogin(cb) {
  if (!nativeApp()) return;
  const C = window.Capacitor;
  C.Plugins.App.addListener('appUrlOpen', (ev) => {
    const url = (ev && ev.url) || '';
    if (!url.startsWith(APP_RETURN)) return;
    try { C.Plugins.Browser.close().catch(() => {}); } catch { /* Android schließt selbst */ }
    const i = url.indexOf('#'), q = url.indexOf('?');
    const r = parseAuth(i >= 0 ? url.slice(i) : q >= 0 ? url.slice(q) : '');
    if (r) cb(r);
  });
}

// ---------------------------------------------------------------- Cloud-Spielstand
/** kurze Zusammenfassung für die Auswahl „Welcher Spielstand?“ */
export function summary(s) {
  const st2 = (s && s.stats) || {};
  return {
    name: (s && s.profile && s.profile.name) || 'Ohne Namen',
    km: Math.round((st2.meters || 0) / 1000),
    coins: Math.round((s && s.coins) || 0),
    cars: ((s && s.cars && s.cars.owned) || []).length,
    runs: st2.runs || 0,
  };
}
/** noch nichts, was verloren gehen könnte: keine Fahrt, kein Name, kein Besitz, keine Geschenke oder Käufe */
const trivial = (s) => !s || (!((s.stats && s.stats.runs) || 0) && !((s.career && s.career.meters) || 0) && !((s.profile && s.profile.name) || '').trim()
  && ((s.cars && s.cars.owned) || []).length < 2 && !((s.gifts && s.gifts.applied) || []).length && !((s.shop && s.shop.applied) || []).length);
/** Kopie für die Cloud: ohne PIN und ohne die laufende Fahrt (die bucht nur dieses Gerät) */
const clean = (s) => {
  const c = JSON.parse(JSON.stringify(s));
  if (c.fahrtOffen) c.coins = Math.max(0, c.coins - (c.fahrtOffen.n || 0));
  delete c.admin; delete c.fahrtOffen; delete c.wiederhergestellt;
  return c;
};

async function push(force) {
  while (laufend) await laufend;
  // unlesbarer oder aus einer Sicherung geladener Stand: erst mit der Cloud abgleichen, nie darüber schreiben
  if (!st || !save || gesperrt() || (save.wiederhergestellt && !force)) return false;
  let fertig;
  laufend = new Promise((r) => { fertig = r; });
  const stand = aenderung;
  try {
    const r = await rpcU('autobahn_account_put', { p_save: clean(save), p_base: st.at || null, p_force: !!force });
    if (!st) return false;
    if (r && r.ok) {
      st.at = r.at; st.err = ''; st.dirty = stand !== aenderung;            // während des Sendens geändert: bleibt offen
      store();
      if (st.dirty) schedule();
      return true;
    }
    if (r && r.err === 'conflict') { st.conflict = true; st.err = 'conflict'; store(); return false; }
    st.err = 'fail'; store(); return false;
  } catch (e) { if (st) { st.err = e.status === 401 ? 'auth' : 'offline'; store(); } return false; } finally { laufend = null; fertig(); }
}
/** jetzt sichern (Knopf „Jetzt sichern“) */
export const saveNow = () => { clearTimeout(timer); return push(false); };

function schedule() {
  if (!st) return;
  if (!st.dirty) { st.dirty = true; store(); }
  clearTimeout(timer);
  timer = setTimeout(() => push(false), 20000);
}

/** Stand übernehmen (aus der Cloud oder zusammengeführt): der alte Stand wird vorher gesichert, dann neu laden.
 *  offen: true = dieser Stand muss noch in die Cloud. Lässt er sich nicht speichern, bleibt alles, wie es war. */
async function adopt(neu, at, { offen = false } = {}) {
  if (!gesperrt() && !trivial(save)) sichereStand(save);
  if (!importData(save, neu)) { st.err = 'voll'; store(); return false; }
  st.at = at; st.dirty = offen; st.conflict = false; st.err = ''; store();
  if (offen) await push(false);
  // inzwischen losgefahren? Erst nach der Fahrt neu laden
  const laden = () => { if (faehrt()) setTimeout(laden, 1500); else location.reload(); };
  laden();
  return true;
}
/** Wird gerade gefahren? Dann nie neu laden */
const faehrt = () => { const s = document.querySelector('#stage'); return !!(s && s.classList && s.classList.contains('running') === true); };
let warten = 0;

/**
 * Nach Anmeldung oder beim Start: Cloud und Gerät abgleichen. Derselbe Fahrer auf beiden Seiten wird ohne Nachfrage und ohne Verlust
 * zusammengeführt (save.js vereinige). Nur bei verschiedenen Fahrern entscheidet der Spieler:
 * ask(local, cloud, { beide: true }) → Promise<'cloud'|'local'|'beide'>
 */
export async function sync(ask) {
  if (!st || !save) return;
  clearTimeout(warten);
  if (faehrt()) { warten = setTimeout(() => sync(ask), 15000); return; }
  while (laufend) await laufend;
  let r;
  try { r = await rpcU('autobahn_account_get'); } catch (e) { if (st) { st.err = e.status === 401 ? 'auth' : 'offline'; store(); } return; }
  if (!st) return;
  if (faehrt()) { warten = setTimeout(() => sync(ask), 15000); return; }        // während der Abfrage losgefahren
  const at = r && r.at, zurueck = !!save.wiederhergestellt;
  if (!r || !istStand(r.save)) {                                              // neues Konto (oder leerer Cloud-Stand): Gerät hochladen
    if (gesperrt()) return;                                                   // der Stand auf dem Gerät ist unlesbar: nichts Leeres hochladen
    st.at = at || null;
    await push(true);
    return;
  }
  const cloud = r.save;
  if (gesperrt()) return adopt(cloud, at);                                    // Gerät unlesbar: der Cloud-Stand ist die Rettung
  if (st.at && st.at === at && !st.conflict && !zurueck) { if (st.dirty) await push(false); return; }   // nichts Neues in der Cloud
  if (faehrt()) { warten = setTimeout(() => sync(ask), 15000); return; }
  const samePid = cloud.profile && save.profile && cloud.profile.pid && cloud.profile.pid === save.profile.pid;
  if (trivial(save)) return adopt(cloud, at);                                 // frisches Gerät: Cloud nehmen
  if (samePid && st.at && !st.dirty && !st.conflict && !zurueck) return adopt(cloud, at);   // anderes Gerät war aktueller, hier nichts geändert
  if (samePid) {
    const wolke = pruefeStand(cloud), hierNeuer = !zurueck && (save.gespeichert || 0) >= (wolke.gespeichert || 0);
    sichereStand(cloud);
    return adopt(hierNeuer ? vereinige(save, wolke) : vereinige(wolke, save), at, { offen: true });
  }
  const pick = await ask(summary(save), summary(cloud), { beide: true });
  if (!st) return;
  if (pick === 'cloud') return adopt(cloud, at);
  sichereStand(cloud);
  if (pick === 'beide') return adopt(vereinige(pruefeStand(cloud), save, { fremd: true }), at, { offen: true });   // Fahrer des Kontos, Besitz und Rekorde aus beiden
  st.conflict = false; delete save.wiederhergestellt; store();
  await push(true);
}

/** Konto löschen (Anmeldung, Cloud-Spielstand, Online-Profil). Der Spielstand auf dem Gerät bleibt als Gast erhalten. */
export async function deleteAccount() {
  if (!st) return { ok: false };
  try {
    await rpcU('autobahn_account_delete', { p_player: (save.profile && save.profile.pid) || null, p_secret: (save.profile && save.profile.token) || null });
  } catch (e) { return { ok: false, msg: e.status === 404 ? 'Das Konto lässt sich gerade nicht löschen. Bitte versuche es später noch einmal.' : 'Gerade keine Verbindung.' }; }
  clearTimeout(timer);
  st = null; store();
  return { ok: true };
}

/** beim Spielstart einmal aufrufen */
export function initAccount(s) {
  save = s;
  setWriteHook(() => { aenderung++; if (st) schedule(); });
  const flush = () => { if (st && st.dirty) push(false); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  addEventListener('pagehide', flush);
}
