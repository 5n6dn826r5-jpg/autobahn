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

/** Sitzungsdatensatz (wie bisher in account.js): Sicherungsstand derselben Person bleibt erhalten, bei anderer Person neu */
export function sessionRecord(d, prev) {
  const u = d.user || (prev && prev.user) || {};
  return {
    ...(prev && prev.user && prev.user.id === u.id ? prev : {}),
    access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (Number(d.expires_in) || 3600) * 1000,
    user: { id: u.id, email: u.email || '', provider: (u.app_metadata && u.app_metadata.provider) || 'email' },
  };
}
