// Konto-Grundlagen ohne weitere Abhängigkeiten: Supabase-Adresse, öffentlicher Schlüssel (darf öffentlich sein),
// Rückweg-Adressen und das Format der gespeicherten Sitzung. Genutzt vom Spiel (account.js, online.js) und von der
// Bestätigungsseite nach der Registrierung (bestaetigung.js), damit beide dieselbe Sitzung unter demselben Schlüssel führen.
export const SB_URL = 'https://wzxwssutpvlzlkohkypy.supabase.co';
export const KEY = 'sb_publishable_5T8P3V4ggpwTPR30UnQQqQ_Cacz3imq';
/** Sitzung des Spielkontos (der Spielstand-Schlüssel autobahn.save bleibt davon unberührt) */
export const AUTH_KEY = 'autobahn.auth';
/** Rückweg für Passwort vergessen und Anbieter-Anmeldung: der Spieleinstieg */
export const WEB_URL = 'https://5n6dn826r5-jpg.github.io/autobahn/';
/** Rückweg nur für die Bestätigung nach der Registrierung: eigene Seite auf demselben Ursprung wie das Spiel */
export const SIGNUP_URL = `${WEB_URL}bestaetigung.html`;

// ---------------------------------------------------------------- Bestätigungsmail erneut senden (Spiel und Bestätigungsseite)
const RESEND_KEY = 'autobahn.mailErneut';   // nur der Zeitpunkt der letzten Mail, keine Adresse
const RESEND_S = 60;                          // so lange nimmt auch der Server keine zweite Mail an
let zuletzt = 0;                              // ohne Speicher (privater Modus): wenigstens in dieser Sitzung
/** eben ging eine Bestätigungsmail raus: Sperrzeit beginnt */
export function resendSperre(at = Date.now()) { zuletzt = at; try { localStorage.setItem(RESEND_KEY, String(at)); } catch { /* voll oder gesperrt */ } }
/** Sekunden, bis erneut gesendet werden darf (0 = jetzt). Eine zurückgestellte Uhr sperrt nie länger als die Sperrzeit */
export function resendWait() {
  let at = zuletzt;
  try { at = Math.max(at, Number(localStorage.getItem(RESEND_KEY)) || 0); } catch { /* wie oben */ }
  const s = Math.ceil((at + RESEND_S * 1000 - Date.now()) / 1000);
  return s > 0 && s <= RESEND_S ? s : 0;
}
/** Bestätigungsmail der Registrierung noch einmal anfordern. Antwort: 'ok' (sagt nichts darüber, ob es das Konto gibt) | 'warten' | 'viele' | 'netz' | 'fehler' */
export async function resendSignup(email) {
  if (resendWait()) return 'warten';
  resendSperre();                             // vor der Anfrage: Doppeltippen schickt nur eine Mail
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  let r;
  try {
    r = await fetch(`${SB_URL}/auth/v1/resend?redirect_to=${encodeURIComponent(SIGNUP_URL)}`, {
      method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'signup', email }),
      cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal,
    });
  } catch { resendSperre(0); return 'netz'; } finally { clearTimeout(t); }
  if (r.ok) return 'ok';
  if (r.status === 429) return 'viele';       // Sperrzeit bleibt
  resendSperre(0);
  return 'fehler';
}

/** Sitzungsdatensatz (wie bisher in account.js): Sicherungsstand derselben Person bleibt erhalten, bei anderer Person neu */
export function sessionRecord(d, prev) {
  const u = d.user || (prev && prev.user) || {};
  return {
    ...(prev && prev.user && prev.user.id === u.id ? prev : {}),
    access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (Number(d.expires_in) || 3600) * 1000,
    user: { id: u.id, email: u.email || '', provider: (u.app_metadata && u.app_metadata.provider) || 'email' },
  };
}
