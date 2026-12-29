// Darstellungs- und Steuerungsoptionen (Einstellungen → Grafik, Steuerung). Gespeichert in save.settings,
// bestehende Felder (sound, music, vibration) bleiben unverändert.
export const PREF_DEFAULTS = { gfx: 'auto', reflect: true, motion: null, camStable: false, hud: 'rechts', ansicht: 'verfolger' };
const GFX = ['auto', 'hoch', 'niedrig'], HUD = ['rechts', 'links'];

/** Lautstärkegruppen (audio.js, KLANGGRUPPEN) mit ihren Vorgaben in Prozent; ältere Spielstände kennen sie nicht und bekommen die Vorgabe */
export const KLANG_VORGABE = { motor: 85, lader: 75, fahrt: 75, boost: 80, knall: 75, umgebung: 80, menue: 80 };
export const cleanKlang = (k) => Object.fromEntries(Object.entries(KLANG_VORGABE).map(([n, v]) => [n, Number.isFinite(k?.[n]) ? Math.max(0, Math.min(100, k[n])) : v]));

/** Sprachwahl { m: 'auto' | 'manuell', k: Katalogschlüssel } (sprachstart.js) prüfen; ältere Schreibweisen werden umgestellt. null: keine gültige Wahl */
export function cleanSprache(x) {
  if (!x || typeof x !== 'object' || (x.m !== 'auto' && x.m !== 'manuell') || typeof x.k !== 'string') return null;
  const S = globalThis.__sprache, k = S && S.gueltig ? S.gueltig(x.k) : /^[a-z]{2,3}(-[A-Za-z0-9]{1,8})*$/.test(x.k) ? x.k : '';
  return k ? { m: x.m, k } : null;
}

/** gültige Werte aus einem (alten oder fremden) Stand übernehmen */
export function cleanPrefs(src = {}) {
  const sprache = cleanSprache(src.sprache);
  return {
    gfx: GFX.includes(src.gfx) ? src.gfx : PREF_DEFAULTS.gfx,
    reflect: typeof src.reflect === 'boolean' ? src.reflect : PREF_DEFAULTS.reflect,
    motion: typeof src.motion === 'boolean' ? src.motion : null,      // null: Systemeinstellung des Geräts
    camStable: typeof src.camStable === 'boolean' ? src.camStable : PREF_DEFAULTS.camStable,
    hud: HUD.includes(src.hud) ? src.hud : PREF_DEFAULTS.hud,
    ansicht: src.ansicht === 'cockpit' ? 'cockpit' : 'verfolger',      // Kamera während der Fahrt (cockpit.js)
    klang: cleanKlang(src.klang),
    ...(sprache ? { sprache } : {}),                                  // fehlt sie, bleibt sie weg: Stände von früher sind auf Deutsch (sprachstart.js ausStand)
  };
}
const sysReduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
/** reduzierte Bewegung: eigene Wahl, sonst Systemeinstellung */
export const reducedMotion = (save) => (typeof save?.settings?.motion === 'boolean' ? save.settings.motion : sysReduced());
export const lowGfx = (save, android) => save?.settings?.gfx === 'niedrig' || (save?.settings?.gfx !== 'hoch' && android);
