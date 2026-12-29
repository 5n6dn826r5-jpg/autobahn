import { setBodykit, pflegeKit } from './bodykit.js?v=20261229014726';
// Optik aus dem Tuning: Lack, Felgen, Scheibentönung, Unterbodenbeleuchtung – je Auto gespeichert (Preise: preise.js).
import * as THREE from 'three';
import { recolor, setNitroColor } from './cars.js?v=20261229014726';
import { setUnderglow, sanitizeUg } from './underglow.js?v=20261229014726';
import { sanitizeFx, sanitizeStickers, applyPaintFx, setStickers, oldFinish } from './optik.js?v=20261229014726';
import { t } from './i18n.js?v=20261229014726';

/** Auswahl [Kennung, Name, Farbe]: Der Name wird erst beim Lesen übersetzt und stimmt so auch nach einem Sprachwechsel */
const wahl = (k, key, hex) => Object.defineProperty([k, '', hex], 1, { get: () => t(key), enumerable: true });
export const SHOP_CATS = [
  {
    key: 'paint', get name() { return t('custom.category.paint'); },
    options: [
      wahl('blau', 'custom.color.autobahnBlue', 0x2b5fae), wahl('weiss', 'custom.color.polarWhite', 0xececea), wahl('schwarz', 'custom.color.black', 0x141619),
      wahl('silber', 'custom.color.silver', 0xb4b9bf), wahl('nardo', 'custom.color.nardoGrey', 0x7d8287), wahl('rot', 'custom.color.red', 0xb3141c),
      wahl('gelb', 'custom.color.yellow', 0xf2c230), wahl('orange', 'custom.color.orange', 0xe8661c), wahl('gruen', 'custom.color.green', 0x2f6a46),
      wahl('violett', 'custom.color.violet', 0x5b2d8a), wahl('babyblau', 'custom.color.babyBlue', 0x8fb9e0), wahl('petrol', 'custom.color.petrol', 0x10565e),
    ],
  },
  {
    key: 'rims', get name() { return t('custom.category.rims'); },
    options: [
      wahl('silber', 'custom.color.silver', 0xb9c0c7), wahl('schwarz', 'custom.color.black', 0x1d1f22), wahl('gold', 'custom.color.gold', 0xc9a24a),
      wahl('chrom', 'custom.color.chrome', 0xeef1f4), wahl('bronze', 'custom.color.bronze', 0x8a6a45), wahl('weiss', 'custom.color.white', 0xf0f0ee),
    ],
  },
  {
    key: 'tint', get name() { return t('custom.category.tint'); },
    options: [wahl('keine', 'custom.tint.none', 0x40505e), wahl('leicht', 'custom.tint.light', 0x2a3540), wahl('mittel', 'custom.tint.medium', 0x161d24), wahl('limo', 'custom.tint.limo', 0x050607)],
  },
  {
    key: 'glow', get name() { return t('custom.category.underglow'); },
    options: [wahl('aus', 'custom.underglow.off', null), wahl('blau', 'custom.color.blue', 0x2f7bff), wahl('rot', 'custom.color.red', 0xff2a3a), wahl('gruen', 'custom.color.green', 0x22ff77), wahl('lila', 'custom.color.purple', 0xb04bff), wahl('weiss', 'custom.color.white', 0xffffff)],
  },
];

/** Standard-Optik eines Autos (kostenlos) */
/** Hupen: Standard für alle, die anderen aus dem Battle Pass (Schlüssel = Pass-Belohnung) */
export const HORNS = {
  std: { get name() { return t('custom.horn.standard'); }, snd: 'horn_std' },
  horn_retro: { get name() { return t('custom.horn.retro'); }, snd: 'horn_retro' },
  horn_zeche: { get name() { return t('custom.horn.factorySiren'); }, snd: 'horn_zeche' },
  horn_italo: { get name() { return t('custom.horn.italo'); }, snd: 'horn_italo' },
  horn_schiff: { get name() { return t('custom.horn.ship'); }, snd: 'horn_schiff' },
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
  const ton = optionOf('tint', sel.tint);
  if (ton && car.meshes.glass) car.meshes.glass.material = glassMat(ton[2]);
  // Unterbodenbeleuchtung (Shader auf der Fahrbahn, underglow.js); ältere Auswahl wird übernommen
  setUnderglow(car, sel.ug || sanitizeUg(null, sel.glow && sel.glow !== 'aus' ? sel.glow : null));
}
