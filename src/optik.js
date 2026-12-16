// HIGHWAY OVERDOSE – Optik: freie Lackierung (5 Oberflächen), Felgenkatalog (Platzhalter), 3D-Sticker.
// Alles wird je Fahrzeug-ID im Spielstand unter custom[<id>] gespeichert (siehe custom.js normalizeOptik):
//   fx: { hex, finish, pearl, amt } | null (= Werkslack) · paintUnlock: bool (1.500 CR einmal je Auto)
//   wheels: { owned: [...], mounted: 'serie' } · stickers: [{ t, p:[x,y,z], n:[x,y,z], r, s }]
// Jedes Auto bekommt eigene Materialien: Änderungen an einem Auto färben nie ein anderes um.
import * as THREE from 'three';
import { DecalGeometry } from '../vendor/addons/DecalGeometry.js?v=20261216171207';
import { MODELS } from './marken.js?v=20261216171207';

// ------------------------------------------------------------------ Lack
export const PAINT_PRICE = 1500;
export const FINISHES = [
  ['glanz', 'Glanz', 'Klare, scharfe Spiegelungen'],
  ['matt', 'Matt', 'Breite, weiche Lichtreflexe'],
  ['satin', 'Satin', 'Leichter Seidenglanz'],
  ['metallic', 'Metallic', 'Metallischer Schimmer'],
  ['perl', 'Perleffekt', 'Zweite Farbe, wechselt mit dem Blickwinkel'],
];
const FIN = new Set(FINISHES.map((f) => f[0]));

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
  }[f];
  Object.assign(m, P);
  m.color.setHex(fx.hex);
  const pearl = f === 'perl';
  m.sheen = pearl ? 0.35 + 0.65 * fx.amt : 0;
  m.sheenRoughness = 0.3;
  m.sheenColor.setHex(pearl ? fx.pearl : 0x000000);
  // Perleffekt: Spiegelung je nach Blickwinkel in der zweiten Farbe (Fresnel) + leichtes Farbschillern
  m.specularIntensity = 1;
  m.specularColor.copy(white);
  if (pearl) m.specularColor.lerp(new THREE.Color(fx.pearl), 0.35 + 0.6 * fx.amt);
  m.iridescence = pearl ? 0.25 * fx.amt : 0;
  m.iridescenceIOR = 1.6;
  m.iridescenceThicknessRange = [220, 480];
  if (m.userData.finish !== f) { m.userData.finish = f; m.needsUpdate = true; }
  car.meshes.paint.material = m;
  if (car.popups) for (const p of car.popups.pivots) p.children[0].material = m;
}

// ------------------------------------------------------------------ Felgen (Katalog)
// Tuning-Designs: sichtbarer Name ist fiktiv; ref = Vorbild, nur intern zur Zuordnung der späteren Blender-Datei.
// status: 'geplant' (Platzhalter, nicht kaufbar) → erst 'aktiv', wenn die Datei geliefert, geprüft und bewusst freigegeben ist.
// sizes: vorbereitete Größen (Zoll × Breite); fits: je Auto geprüfte Größen vorne/hinten – leer = nirgends passend.
export const RIM_PRICE = 3000;
export const WHEELS = [
  { id: 'shiden-6r', name: 'Shiden 6R', ref: 'RAYS TE37 SAGA S-plus', type: 'tuning', price: RIM_PRICE, status: 'geplant', file: 'models/wheels/shiden-6r.glb',
    info: 'Sechs schmale Speichen, Schmiedefelge im Rennsport-Stil', sizes: ['17x9', '18x9.5', '18x10.5', '19x10'], fits: {} },
  { id: 'raiko-ts2', name: 'Raikō TS-2', ref: 'Enkei RPF1', type: 'tuning', price: RIM_PRICE, status: 'geplant', file: 'models/wheels/raiko-ts2.glb',
    info: 'Leichte Doppelspeiche, gemacht für die Rennstrecke', sizes: ['17x8.5', '18x9.5', '18x10', '19x10'], fits: {} },
  { id: 'corsa-wr', name: 'Corsa WR', ref: 'OZ Superturismo WRC', type: 'tuning', price: RIM_PRICE, status: 'geplant', file: 'models/wheels/corsa-wr.glb',
    info: 'Kreuzspeichen aus dem Rallyesport', sizes: ['17x8', '18x8.5', '19x9'], fits: {} },
  { id: 'maschenwerk-lx', name: 'Maschenwerk LX', ref: 'BBS LM', type: 'tuning', price: RIM_PRICE, status: 'geplant', file: 'models/wheels/maschenwerk-lx.glb',
    info: 'Zweiteiliges Kreuzspeichen-Geflecht mit polierter Lippe', sizes: ['18x8.5', '18x9.5', '19x9.5', '19x10.5', '20x10'], fits: {} },
  { id: 'kogei-s1', name: 'Kōgei S1', ref: 'WORK Meister S1 3P', type: 'tuning', price: RIM_PRICE, status: 'geplant', file: 'models/wheels/kogei-s1.glb',
    info: 'Dreiteilig, Doppelspeichen und tiefes Felgenbett', sizes: ['18x9.5', '18x10.5', '19x10', '19x11'], fits: {} },
  { id: 'aero-flux-5', name: 'Aero Flux 5', ref: 'Vossen HF-5', type: 'tuning', price: RIM_PRICE, status: 'geplant', file: 'models/wheels/aero-flux-5.glb',
    info: 'Fünf Doppelspeichen, flowgeformt, groß und modern', sizes: ['19x9.5', '20x10', '21x10.5', '22x10.5', '22x11'], fits: {} },
];
// neue Serienfelgen je Auto: noch ausstehend. Bis zur Lieferung bleiben die Räder des Automodells montiert.
export const SERIES_WHEELS = Object.fromEntries(Object.keys(MODELS).map((k) => [k, { id: `serie-${k}`, status: 'ausstehend', file: `models/wheels/serie-${k}.glb`, fits: null }]));

export const wheelOf = (id) => WHEELS.find((w) => w.id === id) || null;
/** passende (geprüfte) Größen eines Designs für ein Auto – leer, solange nichts am Modell geprüft wurde */
export const fitsFor = (w, carKey) => (w && w.status === 'aktiv' && w.fits[carKey] ? w.fits[carKey] : null);
/** Zustand: 'soon' (Platzhalter) | 'nofit' | 'buy' | 'owned' | 'mounted' */
export function wheelState(cust, carKey, id) {
  if (id === 'serie') return cust.wheels.mounted === 'serie' ? 'mounted' : 'owned';
  const w = wheelOf(id);
  if (!w || w.status !== 'aktiv') return 'soon';
  if (!fitsFor(w, carKey)) return 'nofit';
  if (cust.wheels.mounted === id) return 'mounted';
  return cust.wheels.owned.includes(id) ? 'owned' : 'buy';
}
/** Kauf: nur aktive, geprüft passende Designs; zieht einmal ab. Platzhalter: false, nichts ändert sich */
export function buyWheel(save, cust, carKey, id) {
  const w = wheelOf(id);
  if (wheelState(cust, carKey, id) !== 'buy' || save.coins < w.price) return false;
  save.coins -= w.price;
  cust.wheels.owned.push(id);
  return true;
}
/** Montage: Serie immer, sonst nur gekaufte, aktive und passende Sätze */
export function mountWheel(cust, carKey, id) {
  const st = wheelState(cust, carKey, id);
  if (!(st === 'owned' || (id === 'serie' && st !== 'mounted'))) return false;
  cust.wheels.mounted = id;
  return true;
}

// ------------------------------------------------------------------ Sticker
const FONT = '"Barlow Condensed", "Arial Narrow", Arial, sans-serif';
const num = (n, bg, fg) => ({ aspect: 1, draw(g, w, h) {
  g.fillStyle = bg; g.beginPath(); g.arc(w / 2, h / 2, w * 0.47, 0, Math.PI * 2); g.fill();
  g.lineWidth = w * 0.035; g.strokeStyle = fg; g.beginPath(); g.arc(w / 2, h / 2, w * 0.41, 0, Math.PI * 2); g.stroke();
  g.fillStyle = fg; g.font = `italic 800 ${w * 0.56}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2, h * 0.53);
} });
const sponsor = (txt, sub, bg, fg, acc) => ({ aspect: 3, draw(g, w, h) {
  g.fillStyle = bg; rr(g, 4, 4, w - 8, h - 8, h * 0.18); g.fill();
  g.fillStyle = acc; g.beginPath(); g.moveTo(w * 0.04, h * 0.82); g.lineTo(w * 0.16, h * 0.18); g.lineTo(w * 0.22, h * 0.18); g.lineTo(w * 0.1, h * 0.82); g.fill();
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `italic 800 ${h * 0.46}px ${FONT}`; g.fillText(txt, w * 0.58, sub ? h * 0.42 : h * 0.52, w * 0.74);
  if (sub) { g.font = `600 ${h * 0.17}px ${FONT}`; g.fillText(sub, w * 0.58, h * 0.76, w * 0.74); }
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
export const STICKER_CATS = [['nummer', 'Nummern'], ['streifen', 'Streifen'], ['form', 'Formen'], ['flamme', 'Flammen'], ['sponsor', 'Sponsoren']];
export const STICKERS = {
  n7: { cat: 'nummer', name: 'Nr. 7', ...num(7, '#ffffff', '#111317') },
  n13: { cat: 'nummer', name: 'Nr. 13', ...num(13, '#111317', '#ffffff') },
  n23: { cat: 'nummer', name: 'Nr. 23', ...num(23, '#ffffff', '#c8102e') },
  n44: { cat: 'nummer', name: 'Nr. 44', ...num(44, '#f2c230', '#111317') },
  n77: { cat: 'nummer', name: 'Nr. 77', ...num(77, '#ffffff', '#1e63ff') },
  n99: { cat: 'nummer', name: 'Nr. 99', ...num(99, '#ff2438', '#ffffff') },
  twin: { cat: 'streifen', name: 'Doppelstreifen', aspect: 0.5, draw(g, w, h) { g.fillStyle = '#f4f6f9'; g.fillRect(w * 0.08, 0, w * 0.34, h); g.fillRect(w * 0.58, 0, w * 0.34, h); } },
  twinB: { cat: 'streifen', name: 'Doppelstreifen schwarz', aspect: 0.5, draw(g, w, h) { g.fillStyle = '#121316'; g.fillRect(w * 0.08, 0, w * 0.34, h); g.fillRect(w * 0.58, 0, w * 0.34, h); } },
  side: { cat: 'streifen', name: 'Seitenstreifen', aspect: 5, draw(g, w, h) { g.fillStyle = '#ff2438'; g.beginPath(); g.moveTo(0, h * 0.2); g.lineTo(w, h * 0.42); g.lineTo(w, h * 0.62); g.lineTo(0, h * 0.8); g.fill(); g.fillStyle = '#f4f6f9'; g.fillRect(0, h * 0.86, w * 0.85, h * 0.08); } },
  tri: { cat: 'streifen', name: 'Drei Streifen', aspect: 2, draw(g, w, h) { ['#8fd6f6', '#0e2a5c', '#ff2438'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); const x = w * (0.1 + i * 0.27); g.moveTo(x + w * 0.12, 0); g.lineTo(x + w * 0.3, 0); g.lineTo(x + w * 0.18, h); g.lineTo(x, h); g.fill(); }); } },
  speed: { cat: 'streifen', name: 'Speedlines', aspect: 4, draw(g, w, h) { g.fillStyle = '#f4f6f9'; [0.18, 0.42, 0.66].forEach((y, i) => { g.beginPath(); g.moveTo(w * 0.05 * i, h * y); g.lineTo(w, h * (y + 0.04)); g.lineTo(w, h * (y + 0.1)); g.lineTo(w * 0.05 * i, h * (y + 0.16)); g.fill(); }); } },
  chevron: { cat: 'form', name: 'Chevrons', aspect: 2, draw(g, w, h) { g.fillStyle = '#f2c230'; for (let i = 0; i < 3; i++) { const x = w * (0.08 + i * 0.3); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + w * 0.14, 0); g.lineTo(x + w * 0.3, h / 2); g.lineTo(x + w * 0.14, h); g.lineTo(x, h); g.lineTo(x + w * 0.16, h / 2); g.fill(); } } },
  checker: { cat: 'form', name: 'Zielflagge', aspect: 1.6, draw(g, w, h) { const n = 8, m = 5, cw = w / n, ch = h / m; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { g.fillStyle = (i + j) % 2 ? '#111317' : '#f4f6f9'; g.fillRect(i * cw, j * ch, cw + 0.5, ch + 0.5); } } },
  hex: { cat: 'form', name: 'Waben', aspect: 1.4, draw(g, w, h) { const r = h / 7; g.lineWidth = r * 0.28; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const x = i * r * 1.75 + (j % 2) * r * 0.87, y = j * r * 1.5; const a = Math.max(0, 1 - x / w); if (a <= 0.05) continue; g.strokeStyle = `rgba(30,32,36,${a})`; g.beginPath(); for (let k = 0; k < 6; k++) { const t = Math.PI / 3 * k + Math.PI / 6; g[k ? 'lineTo' : 'moveTo'](x + r * 0.8 * Math.cos(t), y + r * 0.8 * Math.sin(t)); } g.closePath(); g.stroke(); } } },
  ring: { cat: 'form', name: 'Zielscheibe', aspect: 1, draw(g, w, h) { [['#f4f6f9', 0.47], ['#ff2438', 0.38], ['#f4f6f9', 0.27], ['#ff2438', 0.15]].forEach(([c, r]) => { g.fillStyle = c; g.beginPath(); g.arc(w / 2, h / 2, w * r, 0, Math.PI * 2); g.fill(); }); } },
  slash: { cat: 'form', name: 'Schrägen', aspect: 2.5, draw(g, w, h) { ['#ff2438', '#f4f6f9', '#111317'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); const x = w * (0.06 + i * 0.26); g.moveTo(x + w * 0.18, 0); g.lineTo(x + w * 0.3, 0); g.lineTo(x + w * 0.12, h); g.lineTo(x, h); g.fill(); }); } },
  flame: { cat: 'flamme', name: 'Hot-Rod-Flammen', aspect: 2.6, draw(g, w, h) { flames(g, w, h, ['#c8102e', '#ff7a1a', '#ffd23f']); } },
  flameB: { cat: 'flamme', name: 'Blaue Flammen', aspect: 2.6, draw(g, w, h) { flames(g, w, h, ['#0d2a8a', '#1e63ff', '#8fd6f6']); } },
  flameT: { cat: 'flamme', name: 'Tribal-Flammen', aspect: 2.6, draw(g, w, h) { flames(g, w, h, ['#111317']); } },
  revier: { cat: 'sponsor', name: 'Revier Oil', ...sponsor('REVIER OIL', 'MOTORENÖL AUS DEM POTT', '#111317', '#f4f6f9', '#f2c230') },
  poett: { cat: 'sponsor', name: 'Pött Tyres', ...sponsor('PÖTT TYRES', 'GRIP FÜR DIE A40', '#f2c230', '#111317', '#111317') },
  kohle: { cat: 'sponsor', name: 'Kohle & Stahl', ...sponsor('KOHLE & STAHL', 'RACING TEAM', '#2a2d33', '#f4f6f9', '#ff2438') },
  turbo: { cat: 'sponsor', name: 'Gelsen Turbo', ...sponsor('GELSEN TURBO', null, '#1e63ff', '#ffffff', '#ffffff') },
  energy: { cat: 'sponsor', name: 'Overdose Energy', ...sponsor('OVERDOSE', 'ENERGY DRINK', '#ff2438', '#ffffff', '#111317') },
  nitrox: { cat: 'sponsor', name: 'Nitrox Labs', ...sponsor('NITROX LABS', 'PERFORMANCE PARTS', '#0e1013', '#8fd6f6', '#8fd6f6') },
  ho: { cat: 'sponsor', name: 'Highway Overdose', aspect: 3, draw(g, w, h) {
    g.fillStyle = '#ff2438'; g.beginPath(); g.moveTo(w * 0.02, h * 0.86); g.lineTo(w * 0.09, h * 0.14); g.lineTo(w * 0.15, h * 0.14); g.lineTo(w * 0.08, h * 0.86); g.fill();
    g.fillStyle = '#ffffff'; g.font = `italic 800 ${h * 0.36}px ${FONT}`; g.textBaseline = 'middle'; g.fillText('HIGHWAY', w * 0.19, h * 0.33, w * 0.78); g.fillText('OVERDOSE', w * 0.19, h * 0.7, w * 0.78);
  } },
};
export const MAX_STICKERS = 24;

const texCache = new Map();
export function stickerTexture(t) {
  if (texCache.has(t)) return texCache.get(t);
  const d = STICKERS[t];
  const c = document.createElement('canvas');
  const W = 512; c.width = d.aspect >= 1 ? W : Math.round(W * d.aspect); c.height = d.aspect >= 1 ? Math.round(W / d.aspect) : W;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); d.draw(g, c.width, c.height); tex.needsUpdate = true; };
  paint();
  // Spielschrift kann später geladen sein als der erste Aufkleber
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(paint);
  texCache.set(t, tex);
  return tex;
}
/** kleine Vorschau fürs Menü (Daten-URL) */
const thumbCache = new Map();
export function stickerThumb(t) {
  if (!thumbCache.has(t)) {
    const d = STICKERS[t];
    const c = document.createElement('canvas'); c.width = 96; c.height = 96;
    const g = c.getContext('2d');
    const w = d.aspect >= 1 ? 88 : 88 * d.aspect, h = d.aspect >= 1 ? 88 / d.aspect : 88;
    g.translate((96 - w) / 2, (96 - h) / 2); d.draw(g, w, h);
    thumbCache.set(t, c.toDataURL());
  }
  return thumbCache.get(t);
}

const matCache = new Map();
function stickerMaterial(t) {
  if (!matCache.has(t)) {
    matCache.set(t, new THREE.MeshStandardMaterial({
      map: stickerTexture(t), transparent: true, depthWrite: false, roughness: 0.42, metalness: 0,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
  }
  return matCache.get(t);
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
/** Aufkleber-Geometrie im Koordinatensystem des Lack-Meshes (nur Dreiecke, die zur Normalen zeigen: nichts scheint auf der Gegenseite durch) */
export function decalGeometry(paintMesh, st) {
  const tri = triangles(paintMesh.geometry);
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
  const next = [];
  list.forEach((st, i) => {
    const sig = JSON.stringify(st);
    let m = old.find((o) => o.userData.sig === sig && !next.includes(o));
    if (!m) {
      const g = decalGeometry(pm, st);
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
