// Darstellungs- und Steuerungsoptionen (Einstellungen → Grafik, Steuerung). Gespeichert in save.settings,
// bestehende Felder (sound, music, vibration) bleiben unverändert.
export const PREF_DEFAULTS = { gfx: 'auto', reflect: true, motion: null, camStable: false, hud: 'rechts' };
const GFX = ['auto', 'hoch', 'niedrig'], HUD = ['rechts', 'links'];

/** gültige Werte aus einem (alten oder fremden) Stand übernehmen */
export function cleanPrefs(src = {}) {
  return {
    gfx: GFX.includes(src.gfx) ? src.gfx : PREF_DEFAULTS.gfx,
    reflect: typeof src.reflect === 'boolean' ? src.reflect : PREF_DEFAULTS.reflect,
    motion: typeof src.motion === 'boolean' ? src.motion : null,      // null: Systemeinstellung des Geräts
    camStable: typeof src.camStable === 'boolean' ? src.camStable : PREF_DEFAULTS.camStable,
    hud: HUD.includes(src.hud) ? src.hud : PREF_DEFAULTS.hud,
  };
}
const sysReduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
/** reduzierte Bewegung: eigene Wahl, sonst Systemeinstellung */
export const reducedMotion = (save) => (typeof save?.settings?.motion === 'boolean' ? save.settings.motion : sysReduced());
export const lowGfx = (save, android) => save?.settings?.gfx === 'niedrig' || (save?.settings?.gfx !== 'hoch' && android);
