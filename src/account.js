// Spielerkonto (Supabase Auth): Anmeldung mit E-Mail/Passwort (später Google, Apple, Facebook) und Spielstand in der Cloud.
// Gäste spielen wie bisher nur mit dem Speicher auf dem Gerät. Mit Konto wird der Spielstand automatisch gesichert
// und lässt sich auf einem neuen Handy oder nach dem Löschen der App wiederholen.
// Sitzung liegt unter einem eigenen Schlüssel (autobahn.auth); der Spielstand-Schlüssel autobahn.save bleibt wie er ist.
import { SB_URL, KEY } from './online.js?v=20261218193823';
import { setWriteHook, importData } from './save.js?v=20261218193823';

const AUTH_KEY = 'autobahn.auth';
export const WEB_URL = 'https://5n6dn826r5-jpg.github.io/autobahn/';
// Anbieter, die im Supabase-Dashboard schon eingerichtet sind (die anderen Knöpfe zeigen „bald“)
export const PROVIDERS = { google: false, apple: false, facebook: false };
// Konto für alle sichtbar (E-Mail-Versand über Brevo, Absender noreply@highwayoverdose.com)
export const PUBLIC = true;

let st = load();
let save = null, timer = 0, busy = false;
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
  if (!r.ok) return { ok: false, status: r.status, msg: nice((j && (j.msg || j.error_description || j.message || j.error_code)) || '', r.status) };
  return { ok: true, data: j };
}
const redirect = () => `redirect_to=${encodeURIComponent(WEB_URL)}`;

function setSession(d) {
  const u = d.user || (st && st.user) || {};
  st = {
    ...(st && st.user && st.user.id === u.id ? st : {}),
    access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (Number(d.expires_in) || 3600) * 1000,
    user: { id: u.id, email: u.email || '', provider: (u.app_metadata && u.app_metadata.provider) || 'email' },
  };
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
  const r = await auth(`signup?${redirect()}`, { email, password });
  if (!r.ok) return r;
  if (r.data && r.data.access_token) { setSession(r.data); return { ok: true, session: true }; }
  // Supabase meldet bei schon vorhandener E-Mail (aus Datenschutzgründen) ebenfalls Erfolg, aber ohne Identitäten
  const ids = r.data && (r.data.identities || (r.data.user && r.data.user.identities));
  if (Array.isArray(ids) && !ids.length) return { ok: false, msg: MSG[2][1] };
  return { ok: true, confirm: true };
}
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
/** Anmeldung über Google, Apple oder Facebook (Browser-Version; in der App folgt das mit den Anbieter-Schlüsseln) */
export function oauth(provider) {
  location.href = `${SB_URL}/auth/v1/authorize?provider=${provider}&${redirect()}`;
}

/** Rückkehr aus E-Mail-Link oder Anbieter-Anmeldung: Sitzung aus dem #-Teil der Adresse übernehmen */
export function handleRedirect() {
  const h = location.hash || '';
  if (!/access_token=|error_description=/.test(h)) return null;
  const p = new URLSearchParams(h.slice(1));
  try { history.replaceState(null, '', location.pathname + location.search); } catch { /* egal */ }
  if (p.get('error_description')) return { type: 'error', msg: /expired|invalid/i.test(p.get('error_description')) ? 'Der Link ist abgelaufen oder wurde schon benutzt.' : 'Die Anmeldung hat nicht geklappt.' };
  const access = p.get('access_token');
  let u = {};
  try { const b = access.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'); const j = JSON.parse(atob(b)); u = { id: j.sub, email: j.email, app_metadata: j.app_metadata }; } catch { /* egal */ }
  setSession({ access_token: access, refresh_token: p.get('refresh_token'), expires_in: p.get('expires_in'), user: u });
  return { type: p.get('type') || 'login' };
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
const trivial = (s) => !s || (((s.stats && s.stats.runs) || 0) === 0 && !((s.profile && s.profile.name) || '').trim());
const clean = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.admin; return c; };

async function push(force) {
  if (!st || !save || busy) return false;
  busy = true;
  try {
    const r = await rpcU('autobahn_account_put', { p_save: clean(save), p_base: st.at || null, p_force: !!force });
    if (r && r.ok) { st.at = r.at; st.dirty = false; st.err = ''; store(); return true; }
    if (r && r.err === 'conflict') { st.conflict = true; st.err = 'conflict'; store(); return false; }
    st.err = 'fail'; store(); return false;
  } catch (e) { if (st) { st.err = e.status === 401 ? 'auth' : 'offline'; store(); } return false; } finally { busy = false; }
}
/** jetzt sichern (Knopf „Jetzt sichern“) */
export const saveNow = () => { clearTimeout(timer); return push(false); };

function schedule() {
  if (!st) return;
  if (!st.dirty) { st.dirty = true; store(); }
  clearTimeout(timer);
  timer = setTimeout(() => push(false), 20000);
}

/** Spielstand aus der Cloud übernehmen: alter Stand wird vorher gesichert, dann neu laden */
function adopt(cloud, at) {
  try { localStorage.setItem('autobahn.save.vorKonto', JSON.stringify(save)); } catch { /* voll */ }
  importData(save, cloud);
  st.at = at; st.dirty = false; st.conflict = false; st.err = ''; store();
  location.reload();
}

/**
 * Nach Anmeldung oder beim Start: Cloud und Gerät abgleichen.
 * ask(local, cloud) → Promise<'cloud'|'local'> zeigt die Auswahl, wenn beide Stände echten Fortschritt haben.
 */
export async function sync(ask) {
  if (!st || !save) return;
  let r;
  try { r = await rpcU('autobahn_account_get'); } catch (e) { if (st) { st.err = e.status === 401 ? 'auth' : 'offline'; store(); } return; }
  const cloud = r && r.save, at = r && r.at;
  if (!cloud) { st.at = null; await push(true); return; }                     // neues Konto: Gerät hochladen
  if (st.at && st.at === at && !st.conflict) { if (st.dirty) await push(false); return; }   // nichts Neues in der Cloud
  const samePid = cloud.profile && save.profile && cloud.profile.pid === save.profile.pid;
  if (trivial(save)) return adopt(cloud, at);                                 // frisches Gerät: Cloud nehmen
  if (samePid && st.at && !st.dirty) return adopt(cloud, at);                 // anderes Gerät war aktueller, hier nichts geändert
  const pick = await ask(summary(save), summary(cloud));
  if (pick === 'cloud') return adopt(cloud, at);
  st.conflict = false; store();
  await push(true);
}

/** Konto löschen (Anmeldung, Cloud-Spielstand, Online-Profil). Der Spielstand auf dem Gerät bleibt als Gast erhalten. */
export async function deleteAccount() {
  if (!st) return { ok: false };
  try {
    await rpcU('autobahn_account_delete', { p_player: (save.profile && save.profile.pid) || null, p_secret: (save.profile && save.profile.token) || null });
  } catch (e) { return { ok: false, msg: e.status === 404 ? 'Server noch nicht eingerichtet (supabase-account.sql).' : 'Gerade keine Verbindung.' }; }
  clearTimeout(timer);
  st = null; store();
  return { ok: true };
}

/** beim Spielstart einmal aufrufen */
export function initAccount(s) {
  save = s;
  setWriteHook(() => { if (st) schedule(); });
  const flush = () => { if (st && st.dirty) push(false); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  addEventListener('pagehide', flush);
}
