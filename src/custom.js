import { setBodykit, pflegeKit } from './bodykit.js?v=20261224122606';
// Optik aus dem Tuning: Lack, Felgen, Scheibentönung, Unterbodenbeleuchtung – je Auto gespeichert (Preise: preise.js).
import * as THREE from 'three';
import { recolor, setNitroColor } from './cars.js?v=20261224122606';
import { setUnderglow, sanitizeUg } from './underglow.js?v=20261224122606';
import { sanitizeFx, sanitizeStickers, applyPaintFx, setStickers, oldFinish } from './optik.js?v=20261224122606';

export const SHOP_CATS = [
  {
    key: 'paint', name: 'Lack',
    options: [
      ['blau', 'Autobahnblau', 0x2b5fae], ['weiss', 'Polarweiß', 0xececea], ['schwarz', 'Schwarz', 0x141619],
      ['silber', 'Silber', 0xb4b9bf], ['nardo', 'Nardograu', 0x7d8287], ['rot', 'Rot', 0xb3141c],
      ['gelb', 'Gelb', 0xf2c230], ['orange', 'Orange', 0xe8661c], ['gruen', 'Grün', 0x2f6a46],
      ['violett', 'Violett', 0x5b2d8a], ['babyblau', 'Babyblau', 0x8fb9e0], ['petrol', 'Petrol', 0x10565e],
    ],
  },
  {
    key: 'rims', name: 'Felgen',
    options: [
      ['silber', 'Silber', 0xb9c0c7], ['schwarz', 'Schwarz', 0x1d1f22], ['gold', 'Gold', 0xc9a24a],
      ['chrom', 'Chrom', 0xeef1f4], ['bronze', 'Bronze', 0x8a6a45], ['weiss', 'Weiß', 0xf0f0ee],
    ],
  },
  {
    key: 'tint', name: 'Tönung',
    options: [['keine', 'Keine', 0x40505e], ['leicht', 'Leicht', 0x2a3540], ['mittel', 'Mittel', 0x161d24], ['limo', 'Limo', 0x050607]],
  },
  {
    key: 'glow', name: 'Unterboden',
    options: [['aus', 'Aus', null], ['blau', 'Blau', 0x2f7bff], ['rot', 'Rot', 0xff2a3a], ['gruen', 'Grün', 0x22ff77], ['lila', 'Lila', 0xb04bff], ['weiss', 'Weiß', 0xffffff]],
  },
];

/** Standard-Optik eines Autos (kostenlos) */
/** Hupen: Standard für alle, die anderen aus dem Battle Pass (Schlüssel = Pass-Belohnung) */
export const HORNS = {
  std: { name: 'Standard', snd: 'horn_std' },
  horn_retro: { name: 'Retro-Doppelhorn', snd: 'horn_retro' },
  horn_zeche: { name: 'Werkssirene', snd: 'horn_zeche' },
  horn_italo: { name: 'Italo-Fanfare', snd: 'horn_italo' },
  horn_schiff: { name: 'Schiffshorn', snd: 'horn_schiff' },
};
export const hornSound = (k) => (HORNS[k] || HORNS.std).snd;

export function defaultCustom(paintKey = 'blau') {
  return {
    paint: { owned: [paintKey], sel: paintKey },
    rims: { owned: ['silber'], sel: 'silber' },
    tint: { owned: ['keine'], sel: 'keine' },
    glow: { owned: ['aus'], sel: 'aus' },
  };
}

export const optionOf = (cat, key) => SHOP_CATS.find((c) => c.key === cat).options.find((o) => o[0] === key);

/** neue Optik-Felder ergänzen und alte Käufe übernehmen (fx = freier Lack, paintUnlock, stickers) */
export function normalizeOptik(c, factoryKey) {
  if (c.fx === undefined) {
    // vor der freien Lackwahl gekaufter Lack: als freier Lack übernehmen (Farbe + bisherige Oberfläche)
    const sel = c.paint && c.paint.sel, o = sel && sel !== factoryKey ? optionOf('paint', sel) : null;
    c.fx = o ? { hex: o[2], finish: oldFinish(o[2]), pearl: 0x6fa8ff, amt: 0.6 } : null;
  }
  if (c.paintUnlock === undefined) c.paintUnlock = !!(c.paint && Array.isArray(c.paint.owned) && c.paint.owned.some((k) => k !== factoryKey));
  c.paintUnlock = !!c.paintUnlock;
  c.fx = sanitizeFx(c.fx);
  if (!c.fx && c.paint) c.paint.sel = factoryKey;
  c.stickers = sanitizeStickers(c.stickers);
  pflegeKit(c);
  if (!HORNS[c.horn]) c.horn = 'std';
  if (!/^(std|smoke_[a-z]+)$/.test(c.smoke || '')) c.smoke = 'std';
  if (!/^(std|exhaust_[a-z]+)$/.test(c.exhaust || '')) c.exhaust = 'std';
  // Felgenfarbe frei wählbar (wie Lack): früher gekaufte Felgenfarbe bleibt montiert und gilt als freigeschaltet
  if (c.rimUnlock === undefined) c.rimUnlock = !!(c.rims && Array.isArray(c.rims.owned) && c.rims.owned.some((k) => k !== 'silber'));
  c.rimUnlock = !!c.rimUnlock;
  if (c.rimFx === undefined) { const o = c.rims && c.rims.sel !== 'silber' ? optionOf('rims', c.rims.sel) : null; c.rimFx = o ? o[2] : null; }
  if (!(Number.isInteger(c.rimFx) && c.rimFx >= 0 && c.rimFx <= 0xffffff)) c.rimFx = null;
  // Boost-Farbe: einmal je Auto kaufen, Original bleibt gratis
  c.boostUnlock = !!c.boostUnlock;
  if (!(Number.isInteger(c.boost) && c.boost >= 0 && c.boost <= 0xffffff)) c.boost = null;
  if (!c.boostUnlock) c.boost = null;
  // Unterboden: wer früher eine Farbe gekauft hat, besitzt die neue Beleuchtung (alle Farben und Modi gratis)
  if (c.glowUnlock === undefined) c.glowUnlock = !!(c.glow && Array.isArray(c.glow.owned) && c.glow.owned.some((k) => k !== 'aus'));
  c.glowUnlock = !!c.glowUnlock;
  c.ug = sanitizeUg(c.ug, c.glow && c.glow.sel && c.glow.sel !== 'aus' ? c.glow.sel : null);
  if (!c.glowUnlock) c.ug.on = false;
  return c;
}

const cache = new Map();
const cached = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const rimMat = (hex) => cached(`rim${hex}`, () => new THREE.MeshStandardMaterial({ color: hex, metalness: 0.9, roughness: hex === 0xeef1f4 ? 0.08 : hex === 0x1d1f22 ? 0.4 : 0.25 }));
const glassMat = (hex) => cached(`glass${hex}`, () => new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }));

/** wendet die gewählte Optik auf ein gebautes Auto an (sel: { paint, rims, tint, glow } als Schlüssel) */
export function applyCustom(car, sel) {
  // freier Lack (eigenes Material je Auto) oder Werkslack
  if (sel.fx) applyPaintFx(car, sel.fx);
  else { const p = optionOf('paint', sel.paint); if (p) recolor(car, p[2]); }
  // optionale Zusatzteile, ohne Auswahl Serienzustand. Vor den Stickern: Sie liegen auch auf Haube und Radläufen. Kommen die Teile erst später an, werden sie neu aufgelegt
  setBodykit(car, sel.kit || null, () => setStickers(car, sel.stickers || []));
  setStickers(car, sel.stickers || []);
  setNitroColor(car, Number.isInteger(sel.boost) ? sel.boost : null);   // Boost-Farbe (null = Original)
  // Felgen: Serienfelge des Modells behält ihre eigene Oberfläche; eine gewählte Felgenfarbe (Farbkreis) ersetzt sie
  if (car.meshes.rim) {
    const m = car.meshes.rim;
    if (!m.userData.orig) m.userData.orig = m.material;
    m.material = Number.isInteger(sel.rimFx) ? rimMat(sel.rimFx) : m.userData.orig;
  }
  const t = optionOf('tint', sel.tint);
  if (t && car.meshes.glass) car.meshes.glass.material = glassMat(t[2]);
  // Unterbodenbeleuchtung (Shader auf der Fahrbahn, underglow.js); ältere Auswahl wird übernommen
  setUnderglow(car, sel.ug || sanitizeUg(null, sel.glow && sel.glow !== 'aus' ? sel.glow : null));
}
