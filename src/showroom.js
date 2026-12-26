// Öffentliches Fahrerprofil: eigenes Ausstellungsfahrzeug, Privatsphäre, Hochladen der gespeicherten Konfiguration.
// Hochgeladen wird nur, was im Spielstand gespeichert ist (keine Optik-Vorschau), und nur bei Änderungen.
import { CARS } from './garage.js?v=20261226051401';
import { customFor, selOf, writeSave } from './save.js?v=20261226051401';
import { tuneOf, AREAS } from './tuning.js?v=20261226051401';
import { pushShowroom, pushPrivacy } from './online.js?v=20261226051401';
import { sanitizeStickers } from './optik.js?v=20261226051401';
import { kitAussehen } from './bodykit.js?v=20261226051401';

export const PRIV_DEFAULT = { profile: true, showroom: true, plate: false, stats: true };
/** neutrales Kennzeichen, wenn der Besitzer seins nicht freigibt (die echte Kombination wird dann nicht übertragen) */
export const NEUTRAL_PLATE = { iso: 'DE', f: { code: 'HO', letters: 'OD', number: '1' }, rear: 'std', front: 'std' };

export function showroomOf(save) {
  const s = (save.showroom ||= {});
  if (!s.priv || typeof s.priv !== 'object') s.priv = { ...PRIV_DEFAULT };
  for (const [k, v] of Object.entries(PRIV_DEFAULT)) if (typeof s.priv[k] !== 'boolean') s.priv[k] = v;
  if (s.car !== null && typeof s.car !== 'string') s.car = null;
  return s;
}

/** nur eigene, voll spielbare Autos dürfen ausgestellt werden */
export const canExhibit = (save, key) => save.cars.owned.includes(key) && !!(CARS.find((c) => c.key === key) || {}).model;

/** gespeicherte Konfiguration eines eigenen Autos für den Showroom */
export function configOf(save, key) {
  const info = CARS.find((c) => c.key === key);
  const sel = selOf(customFor(save, key, info && info.paint));
  const t = tuneOf(save, key);
  const tune = {};
  for (const a of AREAS) tune[a.key] = t[a.key].on;
  return { v: 1, sel, tune, frame: save.plateFrame || null, km: Math.round(((save.career && save.career.carMeters && save.career.carMeters[key]) || 0) / 100) / 10 };
}

/** Ausstellungsfahrzeug wählen (null = keins); lädt sofort hoch. true = beim Server angekommen, sonst folgt es beim nächsten Abgleich */
export async function exhibit(save, key) {
  const s = showroomOf(save);
  if (key && !canExhibit(save, key)) return false;
  s.car = key || null;
  s.sent = '';
  writeSave(save);
  for (let i = 0; busy && i < 80; i++) await new Promise((r) => setTimeout(r, 100));   // läuft gerade ein Abgleich (noch mit dem alten Auto): abwarten
  await syncShowroom(save);
  return !!s.sent && JSON.parse(s.sent)[0] === s.car;
}

let busy = false;
/** gespeicherten Stand hochladen, falls er sich seit dem letzten Mal geändert hat */
export async function syncShowroom(save) {
  const s = showroomOf(save);
  if (busy || !save.profile.name || !save.profile.token || !navigator.onLine) return;
  busy = true;
  try {
    const pv = JSON.stringify(s.priv);
    if (s.privSent !== pv) { await pushPrivacy(save, s.priv); s.privSent = pv; writeSave(save); }
    if (s.car && !canExhibit(save, s.car)) s.car = null;
    const cfg = s.car ? configOf(save, s.car) : null;
    const plate = s.car && s.priv.plate ? save.plate : null;
    const h = JSON.stringify([s.car, cfg, plate]);
    if (h !== s.sent) { await pushShowroom(save, s.car, cfg, plate); s.sent = h; writeSave(save); }
  } catch { /* offline oder Server noch ohne supabase-showroom.sql: beim nächsten Mal */ } finally { busy = false; }
}

/** Privatsphäre ändern (sofort hochladen) */
export async function setPrivacy(save, key, on) {
  const s = showroomOf(save);
  s.priv[key] = !!on;
  writeSave(save);
  await syncShowroom(save);
}

/** Länderflagge aus ISO-Code */
export const flagOf = (iso) => (/^[A-Z]{2}$/.test(iso || '') ? String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0))) : '');

/** fremde Konfiguration vor dem Anzeigen prüfen (Sticker, Zahlenwerte); Unbekanntes fällt auf Serie zurück */
export function cleanSel(sel) {
  if (!sel || typeof sel !== 'object') return null;
  const o = {};
  for (const k of ['paint', 'rims', 'tint', 'glow']) if (typeof sel[k] === 'string' && sel[k].length < 30) o[k] = sel[k];
  const hex = (n) => (Number.isInteger(n) && n >= 0 && n <= 0xffffff ? n : null);
  o.boost = hex(sel.boost);
  o.rimFx = hex(sel.rimFx);
  o.ug = sel.ug && typeof sel.ug === 'object' ? { ...sel.ug } : null;
  o.fx = sel.fx && typeof sel.fx === 'object' ? sel.fx : null;
  o.stickers = sanitizeStickers(sel.stickers);
  o.kit = kitAussehen(sel.kit);   // nur bekannte Teile, Varianten und Oberflächen
  o.horn = typeof sel.horn === 'string' && /^[a-z_]{2,20}$/.test(sel.horn) ? sel.horn : 'std';
  return o;
}
