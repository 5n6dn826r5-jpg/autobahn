// HIGHWAY OVERDOSE – Optik: freie Lackierung (5 Oberflächen), 3D-Sticker.
// Alles wird je Fahrzeug-ID im Spielstand unter custom[<id>] gespeichert (siehe custom.js normalizeOptik):
//   fx: { hex, finish, pearl, amt } | null (= Werkslack) · paintUnlock: bool (einmal je Auto gekauft, Preis: preise.js)
//   stickers: [{ t, p:[x,y,z], n:[x,y,z], r, s }]
// Jedes Auto bekommt eigene Materialien: Änderungen an einem Auto färben nie ein anderes um.
import * as THREE from 'three';
import { RIVALS } from './rivals-config.js?v=20261228050039';
import { DecalGeometry } from '../vendor/addons/DecalGeometry.js?v=20261228050039';
import { TAGS } from './tags.js?v=20261228050039';
import { t, gross, schrift, beiWechsel } from './i18n.js?v=20261228050039';

// ------------------------------------------------------------------ Lack
/** Tabellenzeile [Kennung, Text, …]: Die Texte werden erst beim Lesen übersetzt und stimmen so auch nach einem Sprachwechsel */
const zeile = (k, ...keys) => keys.reduce((z, key, i) => Object.defineProperty(z, i + 1, { get: () => t(key), enumerable: true }), [k]);
export const FINISHES = [
  zeile('glanz', 'optic.finish.gloss.name', 'optic.finish.gloss.info'),
  zeile('matt', 'optic.finish.matte.name', 'optic.finish.matte.info'),
  zeile('satin', 'optic.finish.satin.name', 'optic.finish.satin.info'),
  zeile('metallic', 'optic.finish.metallic.name', 'optic.finish.metallic.info'),
  zeile('perl', 'optic.finish.pearl.name', 'optic.finish.pearl.info'),
];
// Sonder-Oberflächen nur über Pass-Lacke (nicht frei wählbar)
const SPECIAL = ['chrom', 'chamaeleon', 'neon'];
const FIN = new Set([...FINISHES.map((f) => f[0]), ...SPECIAL]);

/** Battle-Pass-Lacke: feste Farbe + Oberfläche, gratis für jedes eigene Auto, sobald im Pass abgeholt */
export const PASS_PAINTS = {
  paint_pearl: { get name() { return t('optic.passPaint.pearl'); }, fx: { hex: 0xf1f2ef, finish: 'perl', pearl: 0x9fd0ff, amt: 0.85 } },
  paint_kohle: { get name() { return t('optic.passPaint.carbonBlack'); }, fx: { hex: 0x1c1d21, finish: 'metallic', pearl: 0x6fa8ff, amt: 0.6 } },
  paint_rost: { get name() { return t('optic.passPaint.industrialRust'); }, fx: { hex: 0x8b3a1a, finish: 'satin', pearl: 0x6fa8ff, amt: 0.6 } },
  paint_chamaeleon: { get name() { return t('optic.passPaint.chameleon'); }, fx: { hex: 0x3b1d72, finish: 'chamaeleon', pearl: 0x12d0a8, amt: 1 } },
  paint_chrome_red: { get name() { return t('optic.passPaint.chromeRed'); }, fx: { hex: 0xd0142e, finish: 'chrom', pearl: 0x6fa8ff, amt: 0.6 } },
  paint_neon: { get name() { return t('optic.passPaint.neonGlow'); }, fx: { hex: 0x12e05a, finish: 'neon', pearl: 0x6fa8ff, amt: 0.6 } },
  paint_season: { get name() { return t('optic.passPaint.midnightRun'); }, fx: { hex: 0x13203f, finish: 'perl', pearl: 0xff2438, amt: 0.95 } },
  paint_chrome: { get name() { return t('optic.passPaint.chromeSilver'); }, fx: { hex: 0xdfe3e8, finish: 'chrom', pearl: 0x6fa8ff, amt: 0.6 } },
};
// Meisterschafts-Lacke: für das Auto, das die Stufe erreicht hat (mastery: Stufe)
PASS_PAINTS.paint_ms_graphit = { get name() { return t('optic.masteryPaint.graphite'); }, fx: { hex: 0x3b3e44, finish: 'satin', pearl: 0x6fa8ff, amt: 0.5 }, mastery: 4 };
PASS_PAINTS.paint_ms_meister = { get name() { return t('optic.masteryPaint.champion'); }, fx: { hex: 0x15171c, finish: 'perl', pearl: 0xffcc4a, amt: 1 }, mastery: 10 };
// Rivalen-Lacke: nur für dasselbe Auto, nach dem Sieg (rival: id, car: Fahrzeug)
for (const r of RIVALS) for (const [car, p] of [[r.car, r.paint], [r.car2, r.paint2]]) if (car && p) PASS_PAINTS[`paint_rv_${r.id}_${car}`] = { get name() { return p.name; }, fx: p.fx, rival: r.id, car };


/** alte Lack-Logik (vor der freien Lackwahl): helle/dunkle Töne glänzend, mittlere metallic */
export function oldFinish(hex) {
  const hsl = {}; new THREE.Color(hex).getHSL(hsl);
  return hsl.l > 0.12 && hsl.l < 0.85 ? 'metallic' : 'glanz';
}

export function sanitizeFx(fx) {
  if (!fx || typeof fx !== 'object') return null;
  const hex = Number.isFinite(fx.hex) ? Math.max(0, Math.min(0xffffff, Math.round(fx.hex))) : null;
  if (hex === null) return null;
  return {
    hex,
    finish: FIN.has(fx.finish) ? fx.finish : 'glanz',
    pearl: Number.isFinite(fx.pearl) ? Math.max(0, Math.min(0xffffff, Math.round(fx.pearl))) : 0x6fa8ff,
    amt: Number.isFinite(fx.amt) ? Math.max(0, Math.min(1, fx.amt)) : 0.6,
  };
}

const white = new THREE.Color(1, 1, 1);
/** Lack mit Oberfläche auf ein gebautes Auto (eigenes Material je Auto, live änderbar) */
export function applyPaintFx(car, fx) {
  let m = car.ownPaint;
  if (!m) m = car.ownPaint = new THREE.MeshPhysicalMaterial();
  const f = fx.finish;
  const P = {
    glanz: { metalness: 0.04, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02 },
    matt: { metalness: 0, roughness: 0.88, clearcoat: 0, clearcoatRoughness: 0.5 },
    satin: { metalness: 0.1, roughness: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.4 },
    metallic: { metalness: 0.78, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 },
    perl: { metalness: 0.22, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.04 },
    chrom: { metalness: 1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.01 },
    chamaeleon: { metalness: 0.55, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 },
    neon: { metalness: 0.05, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05 },
  }[f] || {};
  Object.assign(m, P);
  m.color.setHex(fx.hex);
  const pearl = f === 'perl' || f === 'chamaeleon';
  m.sheen = pearl ? 0.35 + 0.65 * fx.amt : 0;
  m.sheenRoughness = 0.3;
  m.sheenColor.setHex(pearl ? fx.pearl : 0x000000);
  // Perleffekt: Spiegelung je nach Blickwinkel in der zweiten Farbe (Fresnel) + leichtes Farbschillern
  m.specularIntensity = 1;
  m.specularColor.copy(white);
  if (pearl) m.specularColor.lerp(new THREE.Color(fx.pearl), 0.35 + 0.6 * fx.amt);
  m.iridescence = f === 'chamaeleon' ? 1 : pearl ? 0.25 * fx.amt : 0;
  m.iridescenceIOR = f === 'chamaeleon' ? 1.9 : 1.6;
  const [ia, ib] = f === 'chamaeleon' ? [280, 820] : [220, 480];
  m.iridescenceThicknessMinimum = ia; m.iridescenceThicknessMaximum = ib;
  // Neon: Lack leuchtet leicht von selbst (auch nachts sichtbar)
  m.emissive.setHex(f === 'neon' ? fx.hex : 0x000000);
  m.emissiveIntensity = f === 'neon' ? 0.14 : 1;
  m.envMapIntensity = f === 'chrom' ? 1.8 : 1;
  if (m.userData.finish !== f) { m.userData.finish = f; m.needsUpdate = true; }
  car.meshes.paint.material = m;
  if (car.popups) for (const p of car.popups.pivots) p.children[0].material = m;
}

// ------------------------------------------------------------------ Sticker
const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
const num = (n, bg, fg) => ({ aspect: 1, draw(g, w, h) {
  g.fillStyle = bg; g.beginPath(); g.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2); g.fill();
  g.lineWidth = w * 0.035; g.strokeStyle = fg; g.beginPath(); g.arc(w / 2, h / 2, w * 0.41, 0, Math.PI * 2); g.stroke();
  g.fillStyle = fg; g.font = `italic 800 ${w * 0.56}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2, h * 0.53);
} });
/** Werbeaufkleber: txt und sub liefern den Text erst beim Zeichnen */
const sponsor = (txt, sub, bg, fg, acc) => ({ aspect: 3, draw(g, w, h) {
  g.fillStyle = bg; rr(g, 4, 4, w - 8, h - 8, h * 0.18); g.fill();
  g.fillStyle = acc; g.beginPath(); g.moveTo(w * 0.04, h * 0.82); g.lineTo(w * 0.16, h * 0.18); g.lineTo(w * 0.22, h * 0.18); g.lineTo(w * 0.1, h * 0.82); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `italic 800 ${h * 0.46}px ${schrift()}`; g.fillText(txt(), w * 0.58, sub ? h * 0.42 : h * 0.52, w * 0.74);
  if (sub) { g.font = `600 ${h * 0.17}px ${schrift()}`; g.fillText(sub(), w * 0.58, h * 0.76, w * 0.74); }
} });
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function flames(g, w, h, cols) {
  for (let k = 0; k < cols.length; k++) {
    const s = 1 - k * 0.22;
    g.fillStyle = cols[k];
    g.beginPath(); g.moveTo(0, h * 0.5 - h * 0.34 * s);
    const tips = [[0.34, 0.16], [0.52, 0.3], [0.74, 0.2], [0.98, 0.42], [0.8, 0.56], [0.97, 0.72], [0.6, 0.66], [0.45, 0.84]];
    for (const [x, y] of tips) g.quadraticCurveTo(w * x * s * 0.8, h * (0.5 + (y - 0.5) * s * 0.75) - h * 0.08, w * x * s, h * (0.5 + (y - 0.5) * s));
    g.quadraticCurveTo(w * 0.2 * s, h * 0.78, 0, h * 0.5 + h * 0.34 * s); g.closePath(); g.fill();
  }
}
export const STICKER_CATS = [zeile('nummer', 'optic.stickerCategory.numbers'), zeile('streifen', 'optic.stickerCategory.stripes'), zeile('form', 'optic.stickerCategory.shapes'), zeile('flamme', 'optic.stickerCategory.flames'),
  zeile('sponsor', 'optic.stickerCategory.sponsors'), zeile('tag', 'optic.stickerCategory.tags'), zeile('rival', 'optic.stickerCategory.rivals')];

// HAYAT-Tags (Merts Graffiti, Vektor): Pfade per Path2D, scharf in jeder Größe
const tagPaths = new Map();
const tagPath = (d) => { if (!tagPaths.has(d)) tagPaths.set(d, new Path2D(d)); return tagPaths.get(d); };
function drawTag(g, w, h, key, color, soft) {
  const T = TAGS[key];
  g.save();
  g.scale(w / T.w, h / T.h);
  let fill = color;
  if (color === 'chrom') {                   // Chrom/Silber: harter Metallverlauf mit Lichtkante
    const gr = g.createLinearGradient(0, 0, T.w * 0.25, T.h);
    [[0, '#f7f9fb'], [0.28, '#9aa3ad'], [0.46, '#eef1f4'], [0.5, '#ffffff'], [0.62, '#7d858f'], [0.85, '#d9dee4'], [1, '#8e969f']].forEach(([o, c]) => gr.addColorStop(o, c));
    fill = gr;
  }
  for (const [c, d] of T.s) {
    g.fillStyle = fill || c;
    if (soft) { g.shadowColor = typeof fill === 'string' ? fill : c; g.shadowBlur = Math.max(1, w * 0.006); }   // weiche Sprühkante
    g.fill(tagPath(d));
  }
  g.restore();
}
// Kennung, Textschlüssel des Namens, weiche Sprühkante bzw. Farbe
const TAG_VARIANTS = [['classic', 'optic.tag.classic'], ['bogen', 'optic.tag.arc'], ['pink', 'custom.color.pink', true], ['neon', 'optic.tag.neon']];
const TAG_COLORS = [['w', 'custom.color.white', '#f4f6f9'], ['b', 'custom.color.black', '#121316'], ['r', 'custom.color.racingRed', '#d0142c'], ['c', 'custom.color.chrome', 'chrom']];
function tagStickers() {
  const o = {};
  for (const [k, n, soft] of TAG_VARIANTS) {
    const T = TAGS[k]; if (!T) continue;
    const aspect = T.w / T.h, variant = () => t(n);
    const darkOriginal = T.s.every(([c]) => c === '#111317');
    o[`tag_${k}`] = { cat: 'tag', get name() { return t('optic.sticker.tag', { variant }); }, aspect, thumbBg: darkOriginal ? '#d9dde3' : null, draw(g, w, h) { drawTag(g, w, h, k, null, soft); } };
    const blackOriginal = T.s.every(([c]) => c === '#111317');   // Classic/Bogen sind schon schwarz
    for (const [ck, cn, col] of TAG_COLORS) {
      if (ck === 'b' && blackOriginal) continue;
      o[`tag_${k}_${ck}`] = { cat: 'tag', get name() { return t('optic.sticker.tagColor', { variant, color: () => t(cn) }); }, aspect, thumbBg: ck === 'b' || ck === 'r' ? '#d9dde3' : null, draw(g, w, h) { drawTag(g, w, h, k, col, soft); } };
    }
  }
  return o;
}
// Rivalen-Embleme: nur nach dem Sieg über den jeweiligen Rivalen (rival: id)
function rivalStickers() {
  const o = {};
  for (const r of RIVALS) {
    const e = r.emblem;
    o[`rv_${r.id}`] = { cat: 'rival', rival: r.id, get name() { return r.name; }, aspect: 1, draw(g, w, h) {
      const cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.46;
      g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx + R * 0.88, cy - R * 0.55); g.lineTo(cx + R * 0.75, cy + R * 0.45); g.lineTo(cx, cy + R); g.lineTo(cx - R * 0.75, cy + R * 0.45); g.lineTo(cx - R * 0.88, cy - R * 0.55); g.closePath();
      g.fillStyle = e.c1; g.fill(); g.lineWidth = R * 0.12; g.strokeStyle = e.c2; g.stroke();
      g.fillStyle = e.c2; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `italic 800 ${R * (e.glyph.length > 1 ? 0.78 : 1.05)}px "Barlow Condensed", sans-serif`;
      g.fillText(e.glyph, cx, cy + R * 0.04);
      g.font = `700 ${R * 0.2}px ${schrift()}`;
      g.fillText(t('optic.sticker.rivalPlace', { place: r.place }), cx, cy + R * 0.66, R * 0.95);
    } };
  }
  return o;
}
const nr = (n) => t('optic.sticker.number', { n: String(n) });
export const STICKERS = {
  n7: { cat: 'nummer', get name() { return nr(7); }, ...num(7, '#ffffff', '#111317') },
  n13: { cat: 'nummer', get name() { return nr(13); }, ...num(13, '#111317', '#ffffff') },
  n23: { cat: 'nummer', get name() { return nr(23); }, ...num(23, '#ffffff', '#c8102e') },
  n44: { cat: 'nummer', get name() { return nr(44); }, ...num(44, '#f2c230', '#111317') },
  n77: { cat: 'nummer', get name() { return nr(77); }, ...num(77, '#ffffff', '#1e63ff') },
  n99: { cat: 'nummer', get name() { return nr(99); }, ...num(99, '#ff2438', '#ffffff') },
  twin: { cat: 'streifen', get name() { return t('optic.sticker.twinStripes'); }, aspect: 0.5, draw(g, w, h) { g.fillStyle = '#f4f6f9'; g.fillRect(w * 0.08, 0, w * 0.34, h); g.fillRect(w * 0.58, 0, w * 0.34, h); } },
  twinB: { cat: 'streifen', get name() { return t('optic.sticker.twinStripesBlack'); }, aspect: 0.5, draw(g, w, h) { g.fillStyle = '#121316'; g.fillRect(w * 0.08, 0, w * 0.34, h); g.fillRect(w * 0.58, 0, w * 0.34, h); } },
  side: { cat: 'streifen', get name() { return t('optic.sticker.sideStripe'); }, aspect: 5, draw(g, w, h) { g.fillStyle = '#ff2438'; g.beginPath(); g.moveTo(0, h * 0.2); g.lineTo(w, h * 0.42); g.lineTo(w, h * 0.62); g.lineTo(0, h * 0.8); g.fill(); g.fillStyle = '#f4f6f9'; g.fillRect(0, h * 0.86, w * 0.85, h * 0.08); } },
  tri: { cat: 'streifen', get name() { return t('optic.sticker.threeStripes'); }, aspect: 2, draw(g, w, h) { ['#8fd6f6', '#0e2a5c', '#ff2438'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); const x = w * (0.1 + i * 0.27); g.moveTo(x + w * 0.12, 0); g.lineTo(x + w * 0.3, 0); g.lineTo(x + w * 0.18, h); g.lineTo(x, h); g.fill(); }); } },
  speed: { cat: 'streifen', get name() { return t('optic.sticker.speedlines'); }, aspect: 4, draw(g, w, h) { g.fillStyle = '#f4f6f9'; [0.18, 0.42, 0.66].forEach((y, i) => { g.beginPath(); g.moveTo(w * 0.05 * i, h * y); g.lineTo(w, h * (y + 0.04)); g.lineTo(w, h * (y + 0.1)); g.lineTo(w * 0.05 * i, h * (y + 0.16)); g.fill(); }); } },
  chevron: { cat: 'form', get name() { return t('optic.sticker.chevrons'); }, aspect: 2, draw(g, w, h) { g.fillStyle = '#f2c230'; for (let i = 0; i < 3; i++) { const x = w * (0.08 + i * 0.3); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.14, 0); g.lineTo(x + w * 0.3, h / 2); g.lineTo(x + w * 0.14, h); g.lineTo(x, h); g.lineTo(x + w * 0.16, h / 2); g.fill(); } } },
  checker: { cat: 'form', get name() { return t('optic.sticker.checkeredFlag'); }, aspect: 1.6, draw(g, w, h) { const n = 8, m = 5, cw = w / n, ch = h / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = (i + j) % 2 ? '#111317' : '#f4f6f9'; g.fillRect(i * cw, j * ch, cw + 0.5, ch + 0.5); } } },
  hex: { cat: 'form', get name() { return t('optic.sticker.honeycomb'); }, aspect: 1.4, draw(g, w, h) { const r = h / 7; g.lineWidth = r * 0.28; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const x = i * r * 1.75 + (j % 2) * r * 0.87, y = j * r * 1.5; const a = Math.max(0, 1 - x / w); if (a <= 0.05) continue; g.strokeStyle = `rgba(30,32,36,${a})`; g.beginPath(); for (let k = 0; k < 6; k++) { const b = Math.PI / 3 * k + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](x + r * 0.8 * Math.cos(b), y + r * 0.8 * Math.sin(b)); } g.closePath(); g.stroke(); } } },
  ring: { cat: 'form', get name() { return t('optic.sticker.target'); }, aspect: 1, draw(g, w, h) { [['#f4f6f9', 0.47], ['#ff2438', 0.38], ['#f4f6f9', 0.27], ['#ff2438', 0.15]].forEach(([c, r]) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, h / 2, w * r, 0, Math.PI * 2); g.fill(); }); } },
  slash: { cat: 'form', get name() { return t('optic.sticker.slashes'); }, aspect: 2.5, draw(g, w, h) { ['#ff2438', '#f4f6f9', '#111317'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); const x = w * (0.06 + i * 0.26); g.moveTo(x + w * 0.18, 0); g.lineTo(x + w * 0.3, 0); g.lineTo(x + w * 0.12, h); g.lineTo(x, h); g.fill(); }); } },
  flame: { cat: 'flamme', get name() { return t('optic.sticker.hotRodFlames'); }, aspect: 2.6, draw(g, w, h) { flames(g, w, h, ['#c8102e', '#ff7a1a', '#ffd23f']); } },
  flameB: { cat: 'flamme', get name() { return t('optic.sticker.blueFlames'); }, aspect: 2.6, draw(g, w, h) { flames(g, w, h, ['#0d2a8a', '#1e63ff', '#8fd6f6']); } },
  flameT: { cat: 'flamme', get name() { return t('optic.sticker.tribalFlames'); }, aspect: 2.6, draw(g, w, h) { flames(g, w, h, ['#111317']); } },
  // Namen der erfundenen Marken bleiben in jeder Sprache gleich
  revier: { cat: 'sponsor', name: 'Redzone Oil', ...sponsor(() => 'REDZONE OIL', () => t('optic.sponsorLine.oil'), '#111317', '#f4f6f9', '#f2c230') },
  poett: { cat: 'sponsor', name: 'Pitbox Tyres', ...sponsor(() => 'PITBOX TYRES', () => t('optic.sponsorLine.tyres'), '#f2c230', '#111317', '#111317') },
  kohle: { cat: 'sponsor', get name() { return t('optic.sticker.steelAndFire'); }, ...sponsor(() => gross(t('optic.sticker.steelAndFire')), () => t('optic.sponsorLine.racingTeam'), '#2a2d33', '#f4f6f9', '#ff2438') },
  turbo: { cat: 'sponsor', name: 'Boostline Turbo', ...sponsor(() => 'BOOSTLINE TURBO', null, '#1e63ff', '#ffffff', '#ffffff') },
  energy: { cat: 'sponsor', name: 'Overdose Energy', ...sponsor(() => 'OVERDOSE', () => t('optic.sponsorLine.energyDrink'), '#ff2438', '#ffffff', '#111317') },
  nitrox: { cat: 'sponsor', name: 'Nitrox Labs', ...sponsor(() => 'NITROX LABS', () => t('optic.sponsorLine.performanceParts'), '#0e1013', '#8fd6f6', '#8fd6f6') },
  ho: { cat: 'sponsor', name: 'Highway Overdose', aspect: 3, draw(g, w, h) {
    g.fillStyle = '#ff2438'; g.beginPath(); g.moveTo(w * 0.02, h * 0.86); g.lineTo(w * 0.09, h * 0.14); g.lineTo(w * 0.15, h * 0.14); g.lineTo(w * 0.08, h * 0.86); g.fill();
    g.fillStyle = '#ffffff'; g.font = `italic 800 ${h * 0.36}px ${FONT}`; g.textBaseline = 'middle'; g.fillText('HIGHWAY', w * 0.19, h * 0.33, w * 0.78); g.fillText('OVERDOSE', w * 0.19, h * 0.7, w * 0.78);
  } },
  ...tagStickers(),
  ...rivalStickers(),
};
export const MAX_STICKERS = 24;

const texCache = new Map(), texMalen = [];
export function stickerTexture(st) {
  if (texCache.has(st)) return texCache.get(st);
  const d = STICKERS[st];
  const c = document.createElement('canvas');
  const W = 512; c.width = d.aspect >= 1 ? W : Math.round(W * d.aspect); c.height = d.aspect >= 1 ? Math.round(W / d.aspect) : W;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); d.draw(g, c.width, c.height); tex.needsUpdate = true; };
  paint();
  // Spielschrift kann später geladen sein als der erste Aufkleber
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(paint);
  texCache.set(st, tex); texMalen.push(paint);
  return tex;
}
/** kleine Vorschau fürs Menü (Daten-URL) */
const thumbCache = new Map();
export function stickerThumb(st) {
  if (!thumbCache.has(st)) {
    const d = STICKERS[st];
    const S = d.cat === 'tag' ? 192 : 96, I = S * 0.92;   // Tags: feine Striche -> doppelte Auflösung
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    const w = d.aspect >= 1 ? I : I * d.aspect, h = d.aspect >= 1 ? I / d.aspect : I;
    g.translate((S - w) / 2, (S - h) / 2); d.draw(g, w, h);
    thumbCache.set(st, c.toDataURL());
  }
  return thumbCache.get(st);
}
// Sprachwechsel: Aufkleber mit Wörtern (Werbung, Platz der Rivalen) neu zeichnen, noch einmal, sobald die Schrift der Sprache geladen ist
beiWechsel(() => {
  const neu = () => { thumbCache.clear(); for (const f of texMalen) f(); };
  neu();
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(neu);
});

const matCache = new Map();
function stickerMaterial(st) {
  if (!matCache.has(st)) {
    matCache.set(st, new THREE.MeshStandardMaterial({
      map: stickerTexture(st), transparent: true, depthWrite: false, roughness: 0.42, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
  }
  return matCache.get(st);
}

export function sanitizeStickers(list) {
  if (!Array.isArray(list)) return [];
  const v3 = (a) => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
  return list.filter((s) => s && STICKERS[s.t] && v3(s.p) && v3(s.n)).slice(0, MAX_STICKERS).map((s) => ({
    t: s.t, p: s.p.map((x) => Math.round(x * 1e4) / 1e4), n: s.n.map((x) => Math.round(x * 1e4) / 1e4),
    r: Number.isFinite(s.r) ? s.r : 0, s: Math.max(0.08, Math.min(1.6, Number(s.s) || 0.4)),
  }));
}

// Lackfläche als Dreiecksliste mit Flächennormalen (einmal je Geometrie), um Aufkleber schnell zu projizieren
const triCache = new WeakMap();
function triangles(geo) {
  if (triCache.has(geo)) return triCache.get(geo);
  const pos = geo.attributes.position, idx = geo.index;
  const n = idx ? idx.count : pos.count;
  const P = new Float32Array(n * 3), F = new Float32Array(n);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    const ia = idx ? idx.getX(i) : i, ib = idx ? idx.getX(i + 1) : i + 1, ic = idx ? idx.getX(i + 2) : i + 2;
    a.fromBufferAttribute(pos, ia); b.fromBufferAttribute(pos, ib); c.fromBufferAttribute(pos, ic);
    a.toArray(P, i * 3); b.toArray(P, i * 3 + 3); c.toArray(P, i * 3 + 6);
    e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2).normalize();
    F[i] = e1.x; F[i + 1] = e1.y; F[i + 2] = e1.z;
  }
  const t = { P, F, n };
  triCache.set(geo, t);
  return t;
}
const projMesh = new THREE.Mesh();
const _p = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qr = new THREE.Quaternion(), _z = new THREE.Vector3(0, 0, 1);
/** Ausrichtung: Z = Oberflächennormale, Schrift waagerecht (Seiten) bzw. zur Front (Haube, Dach), dann um r gedreht */
export function stickerEuler(n, r) {
  const up = Math.abs(n.y) > 0.82 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(0, 1, 0);
  _m.lookAt(n, new THREE.Vector3(), up);
  _q.setFromRotationMatrix(_m);
  _q.multiply(_qr.setFromAxisAngle(_z, r));
  return new THREE.Euler().setFromQuaternion(_q);
}
/** Aufkleber-Geometrie auf der Lackfläche geo, im Koordinatensystem des Lack-Meshes (nur Dreiecke, die zur Normalen zeigen: nichts scheint auf der Gegenseite durch) */
export function decalGeometry(geo, st) {
  const tri = triangles(geo);
  _p.fromArray(st.p); _n.fromArray(st.n).normalize();
  const asp = STICKERS[st.t].aspect;
  const w = st.s, h = st.s / asp;
  const R = Math.hypot(w, h) * 0.6 + 0.06, R2 = R * R;
  const keep = [];
  for (let i = 0; i < tri.n; i += 3) {
    if (tri.F[i] * _n.x + tri.F[i + 1] * _n.y + tri.F[i + 2] * _n.z < 0.25) continue;
    let near = false;
    for (let k = 0; k < 3 && !near; k++) {
      const o = (i + k) * 3, dx = tri.P[o] - _p.x, dy = tri.P[o + 1] - _p.y, dz = tri.P[o + 2] - _p.z;
      near = dx * dx + dy * dy + dz * dz < R2;
    }
    if (near) keep.push(i);
  }
  if (!keep.length) return null;
  const pos = new Float32Array(keep.length * 9), nor = new Float32Array(keep.length * 9);
  keep.forEach((i, j) => {
    pos.set(tri.P.subarray(i * 3, i * 3 + 9), j * 9);
    for (let k = 0; k < 3; k++) nor.set([tri.F[i], tri.F[i + 1], tri.F[i + 2]], j * 9 + k * 3);
  });
  const sub = new THREE.BufferGeometry();
  sub.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sub.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  projMesh.geometry = sub;
  projMesh.updateMatrixWorld(true);
  const g = new DecalGeometry(projMesh, _p.clone(), stickerEuler(_n, st.r), new THREE.Vector3(w, h, Math.max(0.18, Math.min(w, h) * 0.9)));
  sub.dispose();
  return g.attributes.position.count ? g : null;
}

/** Aufkleber eines Autos setzen (unveränderte werden weiterverwendet) – hängen am Lack-Mesh, fahren also mit */
export function setStickers(car, list) {
  const pm = car.meshes.paint;
  if (!pm) return;
  const old = car.stickerMeshes || [];
  const geo = list.length && car.kitFlaeche ? car.kitFlaeche() : pm.geometry;      // Bodykit: auch auf Haube und Radläufen, nicht auf ausgeblendeten Serienteilen
  const next = [];
  list.forEach((st, i) => {
    const sig = JSON.stringify(st) + geo.uuid;
    let m = old.find((o) => o.userData.sig === sig && !next.includes(o));
    if (!m) {
      const g = decalGeometry(geo, st);
      if (!g) { next.push(null); return; }
      m = new THREE.Mesh(g, stickerMaterial(st.t));
      m.userData.sig = sig;
      m.castShadow = false; m.receiveShadow = false;
      pm.add(m);
    }
    m.userData.sticker = i;
    m.renderOrder = 6 + i;
    next.push(m);
  });
  for (const o of old) if (!next.includes(o)) { pm.remove(o); o.geometry.dispose(); }
  car.stickerMeshes = next.filter(Boolean);
}
