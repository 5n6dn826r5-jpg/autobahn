// Autos aus Seitenprofilen: Karosserie mit runden Kanten und Radläufen, Glaskabine,
// die sich nach oben verjüngt, Lack mit Klarlack, Felgen, Leuchten.
// Vorne zeigt nach -z, rechts ist +x. Bauteile werden pro Material zusammengefasst.
import { drawPlateFrame } from './plateframe.js?v=20261217173837';
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js?v=20261217173837';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261217173837';

const matCache = new Map();
function mat(key, make) {
  if (!matCache.has(key)) matCache.set(key, make());
  return matCache.get(key);
}

// dunkle/helle Unifarben glänzen anders als Metallic-Lack
export function paint(hex) {
  return mat(`paint:${hex}`, () => {
    const c = new THREE.Color(hex);
    const hsl = {}; c.getHSL(hsl);
    const metallic = hsl.l > 0.12 && hsl.l < 0.85;
    return new THREE.MeshPhysicalMaterial({
      color: hex,
      metalness: metallic ? 0.55 : 0.05,
      roughness: metallic ? 0.36 : 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    });
  });
}

import { buildBody } from './carbody.js?v=20261217173837';
import { hasModel, modelReady, glbTemplate, glbMaterial } from './glbcar.js?v=20261217173837';
import { randomPlate } from './plates.js?v=20261217173837';
import { drawPlateSide, whenReady, normalizePlate, profileSync } from './platecore.js?v=20261217173837';

const MATS = {
  glass: () => mat('glass', () => new THREE.MeshPhysicalMaterial({ color: 0x0b1016, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 })),
  trim: () => mat('trim', () => new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.1 })),
  tire: () => mat('tire', () => new THREE.MeshStandardMaterial({ color: 0x131314, roughness: 0.85 })),
  rim: () => mat('rim', () => new THREE.MeshStandardMaterial({ color: 0xb9c0c7, metalness: 0.9, roughness: 0.25 })),
  tail: () => mat('tail', () => new THREE.MeshStandardMaterial({ color: 0x5a0508, emissive: 0xff1020, emissiveIntensity: 1.6, roughness: 0.25 })),
  head: () => mat('head', () => new THREE.MeshStandardMaterial({ color: 0xdde6ee, emissive: 0xffffff, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.15 })),
  plate: () => mat('plate', () => new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.6, metalness: 0.2 })),   // Halter/Kennzeichenfläche (das Schild selbst ist eine eigene Fläche)
  tailBrake: () => mat('tailBrake', () => new THREE.MeshStandardMaterial({ color: 0x8a0a10, emissive: 0xff2030, emissiveIntensity: 4.2, roughness: 0.2 })),
  blinkOff: () => mat('blinkOff', () => new THREE.MeshStandardMaterial({ color: 0x8a5a12, roughness: 0.3 })),
  blinkOn: () => mat('blinkOn', () => new THREE.MeshStandardMaterial({ color: 0xffa21a, emissive: 0xff9a10, emissiveIntensity: 3 })),
  chrome: () => mat('chromeCar', () => new THREE.MeshStandardMaterial({ color: 0xd6dbe0, metalness: 1, roughness: 0.15 })),
  dark: () => mat('darkGloss', () => new THREE.MeshStandardMaterial({ color: 0x07080a, metalness: 0.4, roughness: 0.22 })),
};

let shadowTex = null;
function shadowMaterial() {
  return mat('shadow', () => {
    if (!shadowTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(0,0,0,0.42)');
      grd.addColorStop(0.6, 'rgba(0,0,0,0.25)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      shadowTex = new THREE.CanvasTexture(c);
    }
    return new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  });
}
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// Maße der Typen (m). z: vorne negativ. belt = Fensterunterkante, deck = Ende Heckscheibe unten.
export const CAR_TYPES = {
  golf:  { len: 4.28, wid: 1.79, h: 1.45, clear: 0.17, nose: 0.62, hood: 0.84, beltF: 0.93, beltR: 1.0,  cowl: -0.95, roofF: -0.12, roofR: 1.5,  deck: 2.0,  trunk: null, wf: -1.32, wr: 1.31, wheel: 0.32, taper: 0.55, tail: 'wide', rs: 0.16, spoiler: true },
  small: { len: 3.95, wid: 1.72, h: 1.48, clear: 0.16, nose: 0.6,  hood: 0.82, beltF: 0.92, beltR: 0.98, cowl: -0.9,  roofF: -0.15, roofR: 1.35, deck: 1.85, trunk: null, wf: -1.22, wr: 1.2,  wheel: 0.3,  taper: 0.55, tail: 'tall', rs: 0.14 },
  sedan: { len: 4.75, wid: 1.82, h: 1.43, clear: 0.15, nose: 0.6,  hood: 0.8,  beltF: 0.9,  beltR: 0.98, cowl: -0.9,  roofF: -0.1,  roofR: 0.95, deck: 1.7,  trunk: 1.0,  wf: -1.45, wr: 1.4,  wheel: 0.32, taper: 0.6,  tail: 'wide', rs: 0.05 },
  kombi: { len: 4.85, wid: 1.83, h: 1.48, clear: 0.15, nose: 0.6,  hood: 0.8,  beltF: 0.9,  beltR: 0.98, cowl: -0.9,  roofF: -0.1,  roofR: 2.05, deck: 2.34, trunk: null, wf: -1.47, wr: 1.42, wheel: 0.32, taper: 0.55, tail: 'tall', rs: 0.08 },
  suv:   { len: 4.65, wid: 1.92, h: 1.68, clear: 0.24, nose: 0.78, hood: 1.0,  beltF: 1.08, beltR: 1.14, cowl: -0.85, roofF: -0.05, roofR: 1.8,  deck: 2.2,  trunk: null, wf: -1.4,  wr: 1.4,  wheel: 0.37, taper: 0.5,  tail: 'wide', rs: 0.1 },

  // Autos aus der Garage (eigene Proportionen und Details, siehe EXTRAS)
  rs6:       { len: 5.0,  wid: 1.95, h: 1.46, clear: 0.14, nose: 0.62, hood: 0.83, beltF: 0.9,  beltR: 0.97, cowl: -0.98, roofF: -0.1, roofR: 1.92, deck: 2.3,  trunk: null, wf: -1.5,  wr: 1.43, wheel: 0.36, taper: 0.52, tail: 'bar',  rs: 0.15, spokes: 10, flares: true, extras: 'rs6' , archGap: 0.045, inset: 0.095 },
  gt63:      { len: 5.05, wid: 1.95, h: 1.4,  clear: 0.13, nose: 0.58, hood: 0.8,  beltF: 0.88, beltR: 0.95, cowl: -0.85, roofF: 0.02, roofR: 0.72, deck: 2.2,  trunk: null, wf: -1.48, wr: 1.5,  wheel: 0.355, taper: 0.5, tail: 'slim', rs: 0.08, spokes: 10, flares: false, extras: 'gt63' , archGap: 0.045, inset: 0.095 },
  urus:      { len: 5.11, wid: 2.02, h: 1.78, clear: 0.27, nose: 0.86, hood: 1.06, beltF: 1.12, beltR: 1.17, cowl: -0.95, roofF: -0.2, roofR: 1.75, deck: 2.4, trunk: null, wf: -1.55, wr: 1.45, wheel: 0.41, taper: 0.44, tail: 'y',    rs: 0.22, spokes: 6,  flares: true, extras: 'urus' , archGap: 0.045, inset: 0.095 },
  gt3rs:     { len: 4.57, wid: 1.9,  h: 1.32, clear: 0.11, nose: 0.5,  hood: 0.66, beltF: 0.8,  beltR: 0.9,  cowl: -0.6,  roofF: 0.12, roofR: 0.72, deck: 1.95, trunk: null, wf: -1.22, wr: 1.25, wheel: 0.35, taper: 0.5,  tail: 'bar',  rs: 0.1,  spokes: 10, flares: true, extras: 'gt3rs' , archGap: 0.045, inset: 0.095 },
  aventador: { len: 4.8,  wid: 2.03, h: 1.14, clear: 0.11, nose: 0.42, hood: 0.6,  beltF: 0.72, beltR: 0.88, cowl: -0.78, roofF: 0.15, roofR: 0.7,  deck: 1.7,  trunk: null, wf: -1.38, wr: 1.33, wheel: 0.355, taper: 0.42, tail: 'y',   rs: 0.06, spokes: 5,  flares: false, extras: 'aventador' , archGap: 0.045, inset: 0.095 },
  gtr:       { len: 4.71, wid: 1.9,  h: 1.37, clear: 0.12, nose: 0.6,  hood: 0.8,  beltF: 0.88, beltR: 0.96, cowl: -0.82, roofF: 0.0,  roofR: 0.78, deck: 1.72, trunk: 0.99, wf: -1.38, wr: 1.4,  wheel: 0.35, taper: 0.5,  tail: 'rings', rs: 0.06, spokes: 6,  flares: true,  extras: 'gtr', archGap: 0.045, inset: 0.095 },
  m3:        { len: 4.79, wid: 1.9,  h: 1.43, clear: 0.13, nose: 0.62, hood: 0.82, beltF: 0.9,  beltR: 0.98, cowl: -0.95, roofF: -0.08, roofR: 0.92, deck: 1.68, trunk: 1.03, wf: -1.42, wr: 1.43, wheel: 0.35, taper: 0.56, tail: 'l',     rs: 0.06, spokes: 10, flares: true,  extras: 'm3', archGap: 0.045, inset: 0.095 },
  mx5:       { len: 3.97, wid: 1.68, h: 1.23, clear: 0.13, nose: 0.5,  hood: 0.68, beltF: 0.8,  beltR: 0.86, cowl: -0.32, roofF: 0.25, roofR: 0.78, deck: 1.12, trunk: 0.88, wf: -1.14, wr: 1.13, wheel: 0.3,  taper: 0.5,  tail: 'wide',  rs: 0.06, spokes: 8,  flares: false, extras: 'mx5', archGap: 0.05, inset: 0.11, softTop: true, popups: true },
  hellcat:   { len: 5.03, wid: 1.92, h: 1.45, clear: 0.14, nose: 0.74, hood: 0.92, beltF: 0.98, beltR: 1.02, cowl: -1.02, roofF: -0.28, roofR: 0.72, deck: 1.42, trunk: 1.06, wf: -1.5,  wr: 1.45, wheel: 0.36, taper: 0.62, tail: 'race',  rs: 0.04, spokes: 5,  flares: false, extras: 'hellcat', archGap: 0.05, inset: 0.1 },
  e60:       { len: 4.84, wid: 1.85, h: 1.47, clear: 0.15, nose: 0.64, hood: 0.81, beltF: 0.9,  beltR: 0.97, cowl: -1.0, roofF: -0.22, roofR: 0.98, deck: 1.55, trunk: 1.03, wf: -1.45, wr: 1.44, wheel: 0.33, taper: 0.58, tail: 'l',    rs: 0.06, spokes: 5,  flares: false, extras: 'e60' , archGap: 0.045, inset: 0.095 },
};

// Profil in eine Geometrie mit Breite W extrudieren (x quer, zentriert)
function extrudeProfile(shape, W, bevel) {
  const t = bevel ? bevel.t : 0;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, W - 2 * t),
    bevelEnabled: !!bevel,
    bevelThickness: t,
    bevelSize: bevel ? bevel.s : 0,
    bevelSegments: bevel ? 3 : 0,
    curveSegments: 10,
  });
  // Shape-x -> Welt-z, Extrusionsrichtung -> Welt-x
  g.rotateY(-Math.PI / 2);
  g.computeBoundingBox();
  const bb = g.boundingBox;
  g.translate(-(bb.min.x + bb.max.x) / 2, 0, 0);
  return g;
}

function lowerBodyShape(t) {
  const L = t.len, s = new THREE.Shape();
  const zf = -L / 2, zr = L / 2;
  const arch = t.wheel + (t.archGap ?? 0.08), archY = t.wheel - 0.02;
  s.moveTo(zf + 0.18, t.clear);
  // vorderer Radlauf
  s.lineTo(t.wf - arch, t.clear);
  s.lineTo(t.wf - arch, archY);
  s.absarc(t.wf, archY, arch, Math.PI, 0, true);
  s.lineTo(t.wf + arch, t.clear);
  // hinterer Radlauf
  s.lineTo(t.wr - arch, t.clear);
  s.lineTo(t.wr - arch, archY);
  s.absarc(t.wr, archY, arch, Math.PI, 0, true);
  s.lineTo(t.wr + arch, t.clear);
  s.lineTo(zr - 0.16, t.clear);
  // Heck: unten senkrecht, oben nach vorn geneigt
  s.quadraticCurveTo(zr, t.clear, zr, t.clear + 0.16);
  const top = t.trunk || t.beltR;
  const kink = top - 0.34;
  s.lineTo(zr, kink);
  s.quadraticCurveTo(zr, kink + 0.12, zr - t.rs * 0.6, top - 0.1);
  s.quadraticCurveTo(zr - t.rs, top, zr - t.rs - 0.12, top);
  if (t.trunk) s.lineTo(t.deck, t.beltR);
  // Gürtellinie nach vorn, Motorhaube abfallend
  s.lineTo(t.cowl, t.beltF);
  s.quadraticCurveTo(zf + 0.6, t.hood + 0.02, zf + 0.18, t.hood - 0.04);
  s.quadraticCurveTo(zf, t.nose + 0.02, zf, t.nose - 0.12);
  s.lineTo(zf, t.clear + 0.18);
  s.quadraticCurveTo(zf, t.clear, zf + 0.18, t.clear);
  return s;
}

// Kabine: Frontscheibe, Dach, Heckscheibe – mit runden Übergängen
function cabinShape(t) {
  const s = new THREE.Shape();
  const yb0 = t.beltF - 0.03, yb1 = t.beltR - 0.03;
  const H = t.h;
  const r = 0.16;
  const fz = t.roofF - (t.roofF - t.cowl) * (r / (H - yb0));
  const rz = t.roofR + (t.deck - t.roofR) * (r / (H - yb1));
  s.moveTo(t.cowl, yb0);
  s.lineTo(fz, H - r);
  s.quadraticCurveTo(t.roofF, H, t.roofF + 0.25, H);
  s.lineTo(t.roofR - 0.2, H);
  s.quadraticCurveTo(t.roofR, H, rz, H - r);
  s.lineTo(t.deck, yb1);
  s.lineTo(t.cowl, yb0);
  return s;
}

function halfWidthAt(t, halfBelt, y) {
  const yb = (t.beltF + t.beltR) / 2;
  const k = Math.max(0, (y - yb) / (t.h - yb));
  return halfBelt * (1 - k * (1 - t.taper) * 0.5);
}

// x-Verjüngung der Kabine nach oben
function taperCabin(g, t, halfBelt) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setX(i, (p.getX(i) / halfBelt) * halfWidthAt(t, halfBelt, y));
  }
  g.computeVertexNormals();
}

// flaches Teil auf der schrägen Kabinenseite (Säulen)
function sidePanel(t, halfBelt, poly, side, out = 0.012) {
  const shape = new THREE.Shape(poly.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ShapeGeometry(shape).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getX(i), y = p.getY(i);
    p.setXYZ(i, side * (halfWidthAt(t, halfBelt, y) + out), y, z);
  }
  // Dreiecke so drehen, dass die Vorderseite nach außen zeigt
  g.computeVertexNormals();
  if (g.attributes.normal.getX(0) * side < 0) {
    for (let i = 0; i < p.count; i += 3) {
      const ax = p.getX(i + 1), ay = p.getY(i + 1), az = p.getZ(i + 1);
      p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
      p.setXYZ(i + 2, ax, ay, az);
    }
    g.computeVertexNormals();
  }
  return g;
}

function wheelGeometries(t) {
  const r = t.wheel, w = 0.23;
  // Reifen als gedrehtes Profil (runde Flanken)
  const pts = [new THREE.Vector2(r * 0.7, -w / 2)];
  const seg = 8;
  for (let i = 0; i <= seg; i++) {
    const a = -Math.PI / 2 + (i / seg) * Math.PI;
    pts.push(new THREE.Vector2(r - 0.05 + Math.cos(a) * 0.05, (w / 2) * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(r * 0.7, w / 2));
  const tire = new THREE.LatheGeometry(pts, 28).rotateZ(Math.PI / 2);
  // Felge: Scheibe mit 5 Speichen
  const parts = [new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.03, 28).rotateZ(Math.PI / 2).translate(w / 2 - 0.03, 0, 0)];
  const n = t.spokes || 5;
  const sw = n > 6 ? 0.035 : 0.055;
  for (let i = 0; i < n; i++) {
    const sp = new THREE.BoxGeometry(0.03, r * 0.56, sw);
    sp.translate(w / 2 - 0.005, r * 0.34, 0);
    sp.rotateX((i / n) * Math.PI * 2);
    parts.push(sp);
  }
  parts.push(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12).rotateZ(Math.PI / 2).translate(w / 2, 0, 0));
  parts.push(new THREE.TorusGeometry(r * 0.7, 0.018, 6, 28).rotateY(Math.PI / 2).translate(w / 2 - 0.005, 0, 0));
  const rim = mergeGeometries(parts.map((p) => p.toNonIndexed()), false);
  return { tire, rim };
}

const templates = new Map();

const rbox = (w, h, d, r, x, y, z) => { const g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)); g.translate(x, y, z); return g; };
const tube = (r, len, x, y, z, seg = 14) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2).translate(x, y, z);

// Rückleuchten: Leiste, schmal, Y-Form, L-Form
function tailVariant(t, W, sx, hw, tailY, tz0, tilt, add, tzAt) {
  const tz = tz0;
  // waagrechte Leiste in Stücken, die der runden Heckfläche folgen
  const hbar = (mat, w, h, d, y, dz) => {
    const n = 9, sw = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + sw * (i + 0.5);
      add(mat, rbox(sw + 0.002, h, d, Math.min(0.01, h / 2 - 0.001), x, y, tzAt(Math.abs(x) + sw / 2) + dz));
    }
  };
  const at = (x, half) => tzAt(Math.abs(x) + half);
  if (t.tail === 'bar') {
    if (sx > 0) hbar('tail', hw * 1.8, 0.045, 0.05, tailY + 0.03, 0.0);
    const c = rbox(W * 0.17, 0.09, 0.06, 0.03, sx * (hw - W * 0.1), tailY, at(hw - W * 0.1, W * 0.085) - 0.01);
    return c;
  }
  if (t.tail === 'slim') {
    const c = rbox(W * 0.3, 0.06, 0.06, 0.025, sx * (hw - W * 0.17), tailY + 0.02, at(hw - W * 0.17, W * 0.15) - 0.01);
    if (sx > 0) hbar('tail', W * 0.36, 0.018, 0.04, tailY + 0.02, 0.005);
    return c;
  }
  if (t.tail === 'y') {
    // zwei schräge Balken und ein waagrechter bilden ein Y
    const x0 = sx * (hw - W * 0.15);
    const a = rbox(W * 0.2, 0.045, 0.05, 0.02, 0, 0, 0); a.rotateZ(sx * 0.45); a.translate(x0, tailY + 0.04, at(x0, W * 0.1) - 0.005);
    const b = rbox(W * 0.2, 0.045, 0.05, 0.02, 0, 0, 0); b.rotateZ(-sx * 0.45); b.translate(x0, tailY - 0.05, at(x0, W * 0.1) - 0.005);
    add('tail', a);
    return b;
  }
  if (t.tail === 'rings') {
    // je Seite zwei runde Leuchten
    for (const k of [0, 1]) {
      const x = sx * (hw - 0.17 - k * 0.24);
      add('dark', tube(0.085, 0.03, x, tailY, at(x, 0.085) - 0.01, 20));
      add('tail', new THREE.TorusGeometry(0.075, 0.02, 8, 24).translate(x, tailY, at(x, 0.085) + 0.006));
    }
    return null;
  }
  if (t.tail === 'race') {
    // durchgehender Leuchtrahmen über das ganze Heck
    if (sx > 0) {
      for (const dy of [-0.06, 0.06]) hbar('tail', hw * 1.84, 0.025, 0.04, tailY + dy, 0.006);
      hbar('dark', hw * 1.84, 0.1, 0.03, tailY, -0.004);
    }
    return rbox(0.025, 0.145, 0.04, 0.01, sx * hw * 0.92, tailY, at(hw * 0.92, 0.012) + 0.006);
  }
  // L-Form (E60): waagrecht innen, senkrecht außen
  const h = rbox(W * 0.24, 0.07, 0.06, 0.025, sx * (hw - W * 0.17), tailY + 0.04, at(hw - W * 0.17, W * 0.12) - 0.01);
  const v = rbox(0.09, 0.2, 0.06, 0.03, sx * (hw - 0.07), tailY - 0.03, at(hw - 0.07, 0.045) - 0.012);
  add('tail', v);
  return h;
}

// Endrohre
let pipeSink = null;     // sammelt beim Bau die Endrohre (für die Nitro-Flammen)
function exhausts(add, xs, y, z, r, oval = false) {
  for (const x of xs) {
    if (pipeSink) pipeSink.push({ x: oval ? x * 0.55 : x, y, z: z + 0.08, r: r * (oval ? 1.2 : 1) });
    const g = tube(r, 0.16, x, y, z);
    if (oval) g.scale(1.45, 1, 1).translate(x * -0.45, 0, 0);
    add('chrome', g);
    add('dark', tube(r * 0.78, 0.02, oval ? x * 1 : x, y, z + 0.08));
  }
}

const EXTRAS = {
  rs6({ t, W, zr, add }) {
    // großer schwarzer Singleframe-Grill, Dachreling, ovale Endrohre, Diffusor
    add('dark', rbox(W * 0.5, 0.3, 0.06, 0.06, 0, t.clear + 0.36, -zr + 0.04));
    for (const sx of [-1, 1]) {
      add('dark', rbox(W * 0.2, 0.16, 0.05, 0.04, sx * W * 0.34, t.clear + 0.2, -zr + 0.06));
      add('trim', rbox(0.04, 0.04, (t.roofR - t.roofF) * 0.85, 0.015, sx * (W / 2 - 0.25), t.h + 0.035, (t.roofF + t.roofR) / 2));
    }
    exhausts(add, [-W * 0.36, W * 0.36], t.clear + 0.1, zr - 0.02, 0.055, true);
  },
  gt63({ t, W, zr, add, H }) {
    // Panamericana-Grill (senkrechte Streben), kleiner Heckspoiler, vier eckige Endrohre
    add('dark', rbox(W * 0.42, 0.24, 0.06, 0.05, 0, t.clear + 0.36, -zr + 0.04));
    for (let i = -6; i <= 6; i++) add('chrome', rbox(0.012, 0.2, 0.02, 0.005, i * W * 0.032, t.clear + 0.36, -zr + 0.01));
    add('paint', rbox(W * 0.8, 0.035, 0.16, 0.015, 0, (t.beltR) + 0.035, zr - 0.18));
    for (const x of [-W * 0.4, -W * 0.3, W * 0.3, W * 0.4]) add('chrome', rbox(0.075, 0.06, 0.12, 0.012, x, t.clear + 0.1, zr - 0.02));
    void H;
  },
  urus({ t, W, zr, add, H }) {
    // große Lufteinlässe vorn, Dachspoiler, vier Endrohre, Diffusor
    add('dark', rbox(W * 0.56, 0.22, 0.06, 0.04, 0, t.clear + 0.3, -zr + 0.05));
    for (const sx of [-1, 1]) {
      const a = rbox(W * 0.24, 0.2, 0.05, 0.03, 0, 0, 0); a.rotateZ(sx * -0.25); a.translate(sx * W * 0.33, t.clear + 0.2, -zr + 0.06); add('dark', a);
    }
    const sp = rbox(W * 0.62, 0.04, 0.24, 0.015, 0, H + 0.01, t.roofR + 0.08); sp.rotateX(0.12); add('paint', sp);
    add('dark', rbox(W * 0.7, 0.12, 0.1, 0.03, 0, t.clear + 0.08, zr - 0.02));
    exhausts(add, [-W * 0.4, -W * 0.3, W * 0.3, W * 0.4], t.clear + 0.13, zr - 0.02, 0.045);
    // Dachreling
    for (const sx of [-1, 1]) add('trim', rbox(0.04, 0.04, (t.roofR - t.roofF) * 0.8, 0.015, sx * (W / 2 - 0.36), t.h + 0.03, (t.roofF + t.roofR) / 2));
    // schwarze Seitenschweller wie beim SUV
    for (const sx of [-1, 1]) add('dark', rbox(0.06, 0.15, t.wr - t.wf - 0.95, 0.03, sx * (W / 2 - 0.02), t.clear + 0.08, (t.wf + t.wr) / 2));
  },
  gt3rs({ t, W, zr, add, H }) {
    // Schwanenhals-Heckflügel, Haubenschlitze, runde Scheinwerfer, Mittel-Endrohre
    const wingY = H + 0.2, wingZ = zr - 0.32;
    add('dark', rbox(W * 0.98, 0.035, 0.36, 0.015, 0, wingY, wingZ));
    for (const sx of [-1, 1]) {
      add('dark', rbox(0.02, 0.18, 0.4, 0.008, sx * W * 0.49, wingY, wingZ));               // Endplatten
      const st = rbox(0.03, 0.4, 0.07, 0.01, 0, 0, 0); st.rotateX(0.25); st.translate(sx * 0.26, H + 0.02, wingZ - 0.05); add('dark', st);
      add('dark', rbox(0.28, 0.012, 0.32, 0.005, sx * 0.25, t.hood + 0.02, -zr + 0.62));    // Haubenschlitze
      const hl = new THREE.CylinderGeometry(0.1, 0.1, 0.1, 20).rotateX(Math.PI / 2 - 0.5);
      hl.translate(sx * (W / 2 - 0.32), t.hood + 0.02, -zr + 0.36);
      add('head', hl);
    }
    exhausts(add, [-0.07, 0.07], t.clear + 0.2, zr - 0.02, 0.05);
    add('dark', rbox(W * 0.66, 0.1, 0.14, 0.03, 0, t.clear + 0.06, zr - 0.04));
  },
  aventador({ t, W, zr, add, H }) {
    // Y-Scheinwerfer, seitliche Lufteinlässe, Heckflügel, sechseckiges Mittel-Endrohr, Motorhaube mit Lamellen
    for (const sx of [-1, 1]) {
      const a = rbox(0.34, 0.035, 0.04, 0.015, 0, 0, 0); a.rotateZ(sx * 0.35); a.translate(sx * (W / 2 - 0.32), t.hood - 0.02, -zr + 0.24); add('head', a);
      add('dark', rbox(0.06, 0.26, 0.6, 0.03, sx * (W / 2 + 0.005), t.beltR - 0.18, 0.75));   // Seiteneinlass
      add('dark', rbox(W * 0.3, 0.14, 0.05, 0.03, sx * W * 0.3, t.clear + 0.16, -zr + 0.08));
    }
    for (let i = 0; i < 5; i++) add('dark', rbox(W * 0.42, 0.012, 0.05, 0.005, 0, t.beltR + 0.01, 1.2 + i * 0.12));
    add('dark', rbox(W * 0.6, 0.03, 0.22, 0.012, 0, t.beltR + 0.07, zr - 0.2));
    const ex = new THREE.CylinderGeometry(0.09, 0.09, 0.14, 6).rotateX(Math.PI / 2).translate(0, t.clear + 0.28, zr - 0.02);
    add('chrome', ex);
    if (pipeSink) pipeSink.push({ x: 0, y: t.clear + 0.28, z: zr + 0.06, r: 0.08 });
    add('dark', rbox(W * 0.8, 0.12, 0.12, 0.03, 0, t.clear + 0.07, zr - 0.04));
  },
  gtr({ t, W, zr, add, H }) {
    // großer dunkler Grill, Heckflügel auf Stützen, vier runde Endrohre, Diffusor
    add('dark', rbox(W * 0.5, 0.26, 0.06, 0.06, 0, t.clear + 0.32, -zr + 0.04));
    for (const sx of [-1, 1]) {
      add('dark', rbox(W * 0.18, 0.12, 0.05, 0.03, sx * W * 0.36, t.clear + 0.2, -zr + 0.06));
      add('dark', rbox(0.05, 0.12, 0.05, 0.015, sx * W * 0.32, t.trunk + 0.07, zr - 0.2));       // Flügelstützen
      const hl = rbox(0.36, 0.07, 0.05, 0.025, 0, 0, 0); hl.rotateZ(sx * 0.12); hl.translate(sx * (W / 2 - 0.3), t.nose - 0.02, -zr + 0.05); add('head', hl);
    }
    add('paint', rbox(W * 0.86, 0.03, 0.2, 0.012, 0, t.trunk + 0.14, zr - 0.2));
    exhausts(add, [-W * 0.4, -W * 0.32, W * 0.32, W * 0.4], t.clear + 0.1, zr - 0.02, 0.048);
    add('dark', rbox(W * 0.5, 0.1, 0.1, 0.03, 0, t.clear + 0.06, zr - 0.04));
    void H;
  },
  m3({ t, W, zr, add }) {
    // große senkrechte Doppelniere, Abrisskante, vier Endrohre, Diffusor
    for (const sx of [-1, 1]) {
      add('chrome', rbox(0.23, 0.36, 0.05, 0.07, sx * 0.14, t.nose - 0.12, -zr + 0.03));
      add('dark', rbox(0.19, 0.32, 0.05, 0.06, sx * 0.14, t.nose - 0.12, -zr + 0.015));
      add('dark', rbox(W * 0.17, 0.12, 0.05, 0.03, sx * W * 0.36, t.clear + 0.16, -zr + 0.06));
      const hl = rbox(0.34, 0.06, 0.05, 0.025, 0, 0, 0); hl.rotateZ(sx * -0.1); hl.translate(sx * (W / 2 - 0.3), t.nose - 0.0, -zr + 0.05); add('head', hl);
    }
    add('paint', rbox(W * 0.66, 0.03, 0.1, 0.012, 0, t.trunk + 0.03, zr - 0.1));
    exhausts(add, [-W * 0.4, -W * 0.33, W * 0.33, W * 0.4], t.clear + 0.1, zr - 0.02, 0.045);
    add('dark', rbox(W * 0.5, 0.1, 0.1, 0.03, 0, t.clear + 0.06, zr - 0.04));
  },
  mx5({ t, W, zr, add }) {
    // kleiner ovaler Mund, Chrom-Endrohr, Überrollbügel-Andeutung
    add('dark', rbox(0.5, 0.11, 0.06, 0.05, 0, t.clear + 0.2, -zr + 0.03));
    exhausts(add, [W * 0.3], t.clear + 0.08, zr - 0.02, 0.04);
  },
  hellcat({ t, W, zr, add }) {
    // breiter Grill mit vier runden Scheinwerfern, Hutze, Heckspoiler, zwei große Endrohre
    add('dark', rbox(W * 0.9, 0.22, 0.06, 0.04, 0, t.nose - 0.1, -zr + 0.03));
    for (const sx of [-1, 1]) {
      for (const k of [0, 1]) {
        const x = sx * (W / 2 - 0.17 - k * 0.2);
        add('head', new THREE.TorusGeometry(0.06, 0.014, 8, 22).translate(x, t.nose - 0.1, -zr + 0.0));
        add('chrome', tube(0.06, 0.02, x, t.nose - 0.1, -zr + 0.01, 18));
      }
      add('dark', rbox(0.12, 0.02, 0.32, 0.008, sx * 0.16, t.hood + 0.06, -zr + 0.95));          // Hutzen-Schlitze
    }
    add('paint', rbox(0.62, 0.07, 1.0, 0.03, 0, t.hood + 0.02, -zr + 1.0));                        // Powerdome
    add('paint', rbox(W * 0.84, 0.05, 0.1, 0.02, 0, t.trunk + 0.04, zr - 0.08));
    exhausts(add, [-W * 0.36, W * 0.36], t.clear + 0.1, zr - 0.02, 0.06);
  },
  e60({ t, W, zr, add }) {
    // Doppelniere, Angel Eyes, Kofferraum-Abrisskante, zwei Endrohre
    for (const sx of [-1, 1]) {
      add('chrome', rbox(0.2, 0.17, 0.05, 0.05, sx * 0.13, t.nose - 0.06, -zr + 0.03));
      add('dark', rbox(0.17, 0.14, 0.05, 0.045, sx * 0.13, t.nose - 0.06, -zr + 0.015));
      for (const dx of [-0.065, 0.065]) {
        const ring = new THREE.TorusGeometry(0.05, 0.008, 6, 20).translate(sx * (W / 2 - W * 0.17) + dx, t.nose - 0.04, -zr + 0.0);
        add('head', ring);
      }
    }
    add('paint', rbox(W * 0.62, 0.03, 0.12, 0.012, 0, t.trunk + 0.03, zr - 0.12));
    exhausts(add, [-W * 0.33, -W * 0.27], t.clear + 0.1, zr - 0.02, 0.04);
  },
};

function buildTemplate(typeName) {
  const t = CAR_TYPES[typeName];
  const L = t.len, W = t.wid;
  const parts = { paint: [], glass: [], trim: [], tire: [], rim: [], tail: [], head: [], plate: [], blinkL: [], blinkR: [], chrome: [], dark: [] };
  // Verkehrsautos: Dunkel und Chrom auf die Zierteile legen (spart Zeichenaufrufe)
  const route = t.extras ? (k) => k : (k) => (k === 'dark' || k === 'chrome' ? 'trim' : k);
  const add = (k, g) => parts[route(k)].push(g.index ? g.toNonIndexed() : g);

  // Karosserie und Kabine aus Querschnitten
  const body = buildBody(t);
  for (const g of body.paint) add('paint', g);
  for (const g of body.dark) add('dark', g);
  for (const g of body.glass) add('glass', g);
  for (const g of body.trim) add('trim', g);
  const H = t.h;
  const halfBelt = W / 2 - 0.08;

  // Spiegel, Türgriffe, Fugen der Türen
  const bz = (t.cowl + t.deck) / 2 - 0.15;
  for (const side of [-1, 1]) {
    const mz = t.cowl + 0.22;
    const m = new RoundedBoxGeometry(0.16, 0.11, 0.2, 2, 0.04);
    m.translate(side * (body.hw(mz) + 0.07), body.deck(mz) + 0.07, mz);
    add('paint', m);
    add('trim', new RoundedBoxGeometry(0.05, 0.03, 0.05, 1, 0.01).translate(side * (body.hw(mz) + 0.02), body.deck(mz) + 0.04, mz + 0.06));
    const doors = t.len > 4.5 && !t.coupe ? [t.cowl + 0.02, bz, t.deck - 0.12] : [t.cowl + 0.02, t.deck - 0.25];
    for (const dz of doors) {
      const y0 = body.bottom(dz) + 0.06, y1 = body.shoulder(dz) - 0.03;
      if (y1 - y0 < 0.12) continue;
      add('dark', new THREE.BoxGeometry(0.008, y1 - y0, 0.007).translate(side * (body.hw(dz) * 1.0 + 0.004), (y0 + y1) / 2, dz));
    }
    for (const hz of [bz - 0.18, doors.length > 2 ? t.deck - 0.3 : null]) {
      if (hz === null) continue;
      add('chrome', new RoundedBoxGeometry(0.02, 0.025, 0.14, 1, 0.008).translate(side * (body.hw(hz) + 0.01), body.shoulder(hz) - 0.07, hz));
    }
  }

  // Räder
  const { tire, rim } = wheelGeometries(t);
  for (const sx of [-1, 1]) {
    for (const wz of [t.wf, t.wr]) {
      const tg = tire.clone(); const rg = rim.clone();
      if (sx < 0) { tg.rotateY(Math.PI); rg.rotateY(Math.PI); }
      const tx = sx * (W / 2 - (t.inset ?? 0.13));
      tg.translate(tx, t.wheel, wz);
      rg.translate(tx, t.wheel, wz);
      add('tire', tg); add('rim', rg);
    }
  }

  // Heck/Front: Stoßfänger unten dunkel, Kennzeichen, Leuchten, Blinker
  const zr = L / 2;
  const top = body.deck(zr - 0.02);
  const kink = top - 0.34;
  const rearZ = (y) => (y <= top ? zr + 0.012 : zr - 0.1);
  const tzAt = (x) => body.rearZAt(Math.abs(x)) + 0.012;     // Heckfläche bei Abstand x
  const fzAt = (x) => body.frontZAt(Math.abs(x)) - 0.008;
  const halfAt = () => body.rearHW;
  const diff = new RoundedBoxGeometry(W * 0.8, 0.12, 0.12, 2, 0.04);
  diff.translate(0, t.clear + 0.07, zr - 0.05);
  add('trim', diff);
  const front = new RoundedBoxGeometry(W * 0.7, 0.12, 0.1, 2, 0.04);
  front.translate(0, t.clear + 0.12, -zr + 0.03);
  add('trim', front);
  const plateY = t.clear + 0.34;
  const plate = new RoundedBoxGeometry(0.52, 0.12, 0.03, 1, 0.01);
  plate.translate(0, plateY, rearZ(plateY) + 0.005);
  add('plate', plate);

  const tailY = top - (t.tail === 'wide' ? 0.09 : 0.12);
  const tz = rearZ(tailY);
  const tilt = 0;
  for (const sx of [-1, 1]) {
    const hw = halfAt(tailY);
    let tl;
    if (t.tail === 'bar' || t.tail === 'slim' || t.tail === 'y' || t.tail === 'l' || t.tail === 'rings' || t.tail === 'race') {
      tl = tailVariant(t, W, sx, hw, tailY, tzAt(hw), tilt, add, tzAt);
    } else if (t.tail === 'wide') {
      tl = new RoundedBoxGeometry(W * 0.3, 0.11, 0.07, 2, 0.03);
      tl.translate(sx * (hw - W * 0.17), tailY, tzAt(hw - W * 0.04) - 0.01);
    } else {
      tl = new RoundedBoxGeometry(0.2, 0.28, 0.07, 2, 0.03);
      tl.translate(sx * (hw - 0.13), tailY - 0.04, tzAt(hw - 0.04) - 0.01);
    }
    if (tl) add('tail', tl);
    const wrap = new RoundedBoxGeometry(0.05, 0.09, 0.2, 2, 0.02);
    wrap.translate(sx * (body.hw(zr - 0.1) * 0.985), tailY, zr - 0.1);
    add('tail', wrap);
    const bl = new RoundedBoxGeometry(0.13, 0.06, 0.06, 2, 0.02);
    bl.rotateX(-tilt);
    bl.translate(sx * (hw - 0.12), tailY - 0.1, tzAt(hw - 0.06) - 0.005);
    add(sx < 0 ? 'blinkL' : 'blinkR', bl);
    const bf = new RoundedBoxGeometry(0.12, 0.06, 0.05, 2, 0.02);
    bf.translate(sx * (body.frontHW - 0.1), t.nose - 0.08, fzAt(body.frontHW - 0.04));
    add(sx < 0 ? 'blinkL' : 'blinkR', bf);
    const hl = new RoundedBoxGeometry(W * 0.24, 0.1, 0.06, 2, 0.03);
    hl.translate(sx * (body.frontHW - W * 0.14), t.nose - 0.03, fzAt(body.frontHW - W * 0.03));
    add('head', hl);
  }
  // breite Radläufe
  if (t.flares) {
    for (const sx of [-1, 1]) {
      for (const wz of [t.wf, t.wr]) {
        const fl = new THREE.TorusGeometry(t.wheel + 0.1, 0.055, 6, 18, Math.PI);
        fl.rotateY(Math.PI / 2);
        fl.scale(1, 1, 1);
        fl.translate(sx * (W / 2 - 0.035), t.wheel - 0.02, wz);
        add('paint', fl);
      }
    }
  }
  // Modell-Details
  pipeSink = [];
  if (t.extras) EXTRAS[t.extras]({ t, W, L, H, zr, top, kink, rearZ, tailY, add, halfBelt });
  const pipes = pipeSink.length ? pipeSink : [{ x: -W * 0.3, y: t.clear + 0.12, z: zr + 0.04, r: 0.045 }];
  pipeSink = null;

  // Dachspoiler (Golf)
  if (t.spoiler) {
    const sp = new RoundedBoxGeometry(halfWidthAt(t, W / 2 - 0.08, t.h) * 2, 0.05, 0.26, 2, 0.02);
    sp.rotateX(0.18);
    sp.translate(0, t.h - 0.005, t.roofR + 0.02);
    add('paint', sp);
  }

  const merged = {};
  for (const [k, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const norm = list.map((g) => {
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      return g;
    });
    merged[k] = mergeGeometries(norm, false);
  }
  return { merged, len: L, wid: W, platePos: [0, plateY, rearZ(plateY) + 0.0215], pipes };
}

// Ersatzform, solange ein Blender-Modell lädt oder nicht geladen werden konnte (nur für Autos ohne eigenes Code-Modell)
const FALLBACK = {
  rs3: 'golf', m3e46csl: 'm3', r34: 'gtr', cls63: 'gt63', m4f82: 'm3', m5f90: 'e60', r8: 'gt3rs', f812: 'aventador', multipla: 'kombi', m3e30: 'm3',
  c63w204: 'gt63', supra: 'gtr', g63: 'suv', panamera: 'gt63', c8: 'gt3rs', chiron: 'aventador', jesko: 'aventador',
  manta: 'sedan', evo2: 'sedan', quattro: 'golf', m3gtr: 'm3', carreragt: 'gt3rs',
  gryaris: 'golf', s15: 'gtr', m1e26: 'm3', m2g87: 'm3', rsq8: 'suv', slsblack: 'gt63', f40: 'gt3rs', mcl750: 'gt3rs', sf90: 'aventador', revuelto: 'aventador',
};
/** Wird dieses Auto gerade mit dem Blender-Modell gebaut? */
export const usesModel = (typeName) => !!modelReady(typeName);
export { hasModel };

/** Baut ein Auto. Gibt { group, body, len, wid, ... } zurück.
 *  opts.code: immer das leichte Code-Modell (Verkehr – sonst würde jeder Verkehrs-Golf das schwere Blender-Modell bekommen) */
export function buildCar(typeName, color, opts = {}) {
  // Blender-Modell (GLB), sobald geladen; sonst das Code-Modell bzw. eine Ersatzform
  const glb = !opts.code && !!modelReady(typeName);
  const tkey = glb ? `glb:${typeName}` : (CAR_TYPES[typeName] ? typeName : FALLBACK[typeName] || 'sedan');
  if (!templates.has(tkey)) templates.set(tkey, glb ? glbTemplate(typeName) : buildTemplate(tkey));
  const tpl = templates.get(tkey);
  const g = new THREE.Group();
  const body = new THREE.Group();   // kippt beim Spurwechsel, Schatten bleibt am Boden
  g.add(body);

  const meshes = {};
  for (const [key, geo] of Object.entries(tpl.merged)) {
    let m;
    if (key === 'paint') m = paint(color);
    else if (key === 'blinkL' || key === 'blinkR') m = MATS.blinkOff();
    else m = MATS[key] ? MATS[key]() : glbMaterial(tpl.glb, key);
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = key === 'paint' || key === 'glass' || key === 'tire';
    meshes[key] = mesh;
    body.add(mesh);
  }

  const sh = new THREE.Mesh(shadowGeo, shadowMaterial());
  sh.scale.set(tpl.wid * 1.35, 1, tpl.len * 1.12);
  sh.position.y = 0.02;
  sh.renderOrder = 1;
  g.add(sh);

  const car = { group: g, body, len: tpl.len, wid: tpl.wid, type: typeName, meshes, pipes: tpl.pipes, glb: !!tpl.glb, plateInfo: tpl.plates || null };
  attachPlate(car, tpl.platePos);
  const ct = CAR_TYPES[tkey];
  if (ct && ct.popups) attachPopups(car, ct, color);
  return car;
}

// Nitro: blaue Flammen aus den Endrohren (zwei Kegel übereinander, additiv)
const flameOuter = new THREE.ConeGeometry(1, 1, 14, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
const flameInner = new THREE.ConeGeometry(0.55, 0.62, 12, 1, true).translate(0, 0.31, 0).rotateX(Math.PI / 2);
// weiche Flamme: Farbe läuft vom hellen Kern zur Spitze aus, Ränder (flach zur Kamera) blenden aus – keine harten Kegelkanten
const flameMat = (hex, op) => new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color(hex) }, core: { value: new THREE.Color(0xffffff) }, opacity: { value: op } },
  vertexShader: `varying float vV; varying vec3 vN; varying vec3 vView;
    void main() { vV = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vView = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform vec3 color; uniform vec3 core; uniform float opacity; varying float vV; varying vec3 vN; varying vec3 vView;
    void main() {
      float along = 1.0 - vV;                                   // 0 am Rohr, 1 an der Spitze
      float rim = pow(abs(dot(normalize(vN), normalize(vView))), 1.3);
      float a = rim * (1.0 - smoothstep(0.35, 1.0, along)) * opacity;
      vec3 c = mix(core, color, smoothstep(0.0, 0.45, along));
      gl_FragColor = vec4(c * a, a);
    }`,
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
});
let glowTex = null;
function nitroGlow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
export function attachNitro(car) {
  if (car.nitro) return car.nitro;
  const group = new THREE.Group();
  const outer = flameMat(0x2f7dff, 0.8), inner = flameMat(0xcdeeff, 0.95);
  inner.uniforms.color.value.set(0xcdeeff);
  const glowMat = new THREE.SpriteMaterial({ map: nitroGlow(), color: 0x8fb8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false, fog: false });
  const parts = [];
  for (const p of car.pipes || []) {
    const o = new THREE.Mesh(flameOuter, outer);
    const i = new THREE.Mesh(flameInner, inner);
    const glow = new THREE.Sprite(glowMat);
    glow.position.set(p.x, p.y, p.z + 0.18);
    glow.renderOrder = 4;
    for (const m of [o, i]) { m.position.set(p.x, p.y, p.z); m.renderOrder = 3; }
    group.add(o, i, glow);
    parts.push({ o, i, glow, r: Math.max(0.05, p.r) });
  }
  // dezenter Lichtschein auf dem Asphalt hinter dem Heck
  const groundMat = new THREE.MeshBasicMaterial({ map: nitroGlow(), color: 0x2f7dff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), groundMat);
  ground.rotation.x = -Math.PI / 2;
  const pz = (car.pipes || []).reduce((m, p) => Math.max(m, p.z), car.len / 2);
  ground.position.set(0, 0.03, pz + 0.35);
  ground.scale.set(Math.max(1.2, car.wid * 0.9), 1.1, 1);
  ground.renderOrder = 3;
  group.add(ground);
  group.visible = false;
  car.body.add(group);
  car.nitro = { group, parts, outer, inner, glowMat, groundMat, k: 0 };
  if (car.boostHex !== undefined) setNitroColor(car, car.boostHex);
  return car.nitro;
}
/** Boost-Farbe (null = Original-Blau): Außenflamme in der Farbe, Kern fast weiß, Schein und Asphalt leicht getönt */
export function setNitroColor(car, hex) {
  car.boostHex = hex;
  const n = car.nitro;
  if (!n) return;
  const c = new THREE.Color(hex == null ? 0x2f7dff : hex);
  n.outer.uniforms.color.value.copy(c);
  n.inner.uniforms.color.value.copy(c).lerp(new THREE.Color(0xffffff), hex == null ? 0.75 : 0.6);
  n.glowMat.color.copy(c.clone().lerp(new THREE.Color(0xffffff), 0.35));
  n.groundMat.color.copy(c);
}
/** k = Stärke 0..1, t = Zeit für das Flackern */
export function setNitro(car, k, t) {
  const n = car.nitro || attachNitro(car);
  n.k = k;
  n.group.visible = k > 0.01;
  if (!n.group.visible) return;
  n.parts.forEach((p, j) => {
    const f = 0.8 + 0.2 * Math.sin(t * 57 + j * 2.1) + 0.12 * Math.sin(t * 131 + j);
    const len = (0.5 + 0.55 * k) * f;
    const r = p.r * (2.1 + 0.6 * k) * (0.92 + 0.1 * Math.sin(t * 83 + j));
    p.o.scale.set(r, r, len);
    p.i.scale.set(r, r, len * 0.95);
    const gs = (0.2 + 0.12 * k) * (0.9 + 0.15 * Math.sin(t * 71 + j));
    p.glow.scale.set(gs, gs, 1);
  });
  const op = Math.min(1, k * 1.4);
  n.outer.uniforms.opacity.value = 0.85 * op;
  n.inner.uniforms.opacity.value = 1.0 * op;
  n.glowMat.opacity = 0.9 * op;
  n.groundMat.opacity = 0.32 * op * (0.9 + 0.1 * Math.sin(t * 47));
}

// Klappscheinwerfer (MX-5): Deckel mit Scharnier hinten, Lampe auf der Unterseite
const popLid = new RoundedBoxGeometry(0.34, 0.08, 0.27, 2, 0.03).translate(0, -0.04, -0.135);
const popLamp = new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20).translate(0, -0.085, -0.135);
function attachPopups(car, t, color) {
  const pivots = [];
  const zr = t.len / 2 + 0.05;
  for (const sx of [-1, 1]) {
    const p = new THREE.Group();
    p.position.set(sx * (t.wid / 2 - 0.3), t.hood + 0.03, -zr + 0.62);
    const lid = new THREE.Mesh(popLid, paint(color));
    lid.castShadow = true;
    const lamp = new THREE.Mesh(popLamp, MATS.head());
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.015, 6, 20).rotateX(Math.PI / 2).translate(0, -0.085, -0.135), MATS.trim());
    p.add(lid, lamp, rim);
    car.body.add(p);
    pivots.push(p);
  }
  car.popups = { pivots, open: 0, target: 0 };
}

/** Klappscheinwerfer auf (1) oder zu (0) fahren */
export function updatePopups(car, dt, target) {
  const pu = car.popups;
  if (!pu) return;
  if (target !== undefined) pu.target = target;
  const d = pu.target - pu.open;
  if (Math.abs(d) < 0.001) return;
  pu.open += Math.sign(d) * Math.min(Math.abs(d), dt * 2.6);
  const k = pu.open < 0.5 ? 2 * pu.open * pu.open : 1 - Math.pow(-2 * pu.open + 2, 2) / 2;   // weich
  for (const p of pu.pivots) p.rotation.x = k * 1.45;
}

// Kennzeichen: eigenes Schild je Auto in echter Größe (mm aus dem Länderprofil), davor eine Textur je Seite.
// Hinter dem Schild sitzt ein dunkler Halter; die Kennzeichenfläche des Modells ist ebenfalls dunkel,
// so schaut bei kleineren Formaten (Schweiz, USA, Japan …) nichts Weißes hervor.
const unitPlane = new THREE.PlaneGeometry(1, 1);
const holderMat = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.6, metalness: 0.2 });
function plateSide(car, pos, tilt, front, res) {
  const canvas = document.createElement('canvas');
  canvas.width = res; canvas.height = Math.round(res * 110 / 520);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.08, transparent: true, alphaTest: 0.4,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  if (front) g.rotation.y = Math.PI;
  const inner = new THREE.Group();
  inner.rotation.x = tilt;      // Neigung schon je Seite berechnet (glbcar.js plateSpots)
  g.add(inner);
  const holder = new THREE.Mesh(unitPlane, holderMat);
  holder.position.z = -0.0014;
  const mesh = new THREE.Mesh(unitPlane, mat);
  inner.add(holder, mesh);
  car.body.add(g);
  return { canvas, tex, mesh, holder, group: g };
}
function attachPlate(car, pos) {
  const tpl = car.plateInfo || {};
  const res = car.glb ? 1024 : 320;          // Verkehr: kleinere Textur
  car.plate = { value: null, rear: plateSide(car, pos, tpl.rearTilt || 0, false, res), front: null };
  if (tpl.front) car.plate.front = plateSide(car, tpl.front, tpl.frontTilt || 0, true, res);
  setPlate(car, randomPlate());
}

/** Schild einer Seite in passender Größe zeichnen; false = Daten fehlen noch */
function drawSide(s, p, side) {
  if (!s) return true;
  const size = drawPlateSide(s.canvas, p, side);
  if (!size) {
    // kein Schild an dieser Seite (z. B. US-Staaten ohne Frontkennzeichen) oder Profil lädt noch
    s.group.visible = !!profileSync(p.iso || 'DE') ? false : s.group.visible;
    return !!profileSync(p.iso || 'DE');
  }
  s.group.visible = true;
  if (p.frame) drawPlateFrame(s.canvas, p.frame);     // Kennzeichen-Rahmen (Battle Pass)
  const w = size.w / 1000, h = size.h / 1000;
  s.mesh.scale.set(w, h, 1);
  s.holder.scale.set(w + 0.012, h + 0.012, 1);
  s.tex.needsUpdate = true;
  return true;
}

/** Kennzeichen eines Autos ändern (Texturen nur hier, nie pro Frame) */
export function setPlate(car, p) {
  if (!car.plate) return;
  const q = normalizePlate(p);
  car.plate.value = q;
  const ok = drawSide(car.plate.rear, q, 'rear') && drawSide(car.plate.front, q, 'front');
  // Schriften, Wappen oder Profil laden; danach einmal neu zeichnen
  whenReady(q).then(() => { if (car.plate.value === q) { drawSide(car.plate.rear, q, 'rear'); drawSide(car.plate.front, q, 'front'); } }).catch(() => {});
  return ok;
}

/** gemeinsames Material der Rücklichter (nachts heller) */
export const tailMaterial = () => MATS.tail();

export function recolor(car, hex) {
  car.meshes.paint.material = paint(hex);
  if (car.popups) for (const p of car.popups.pivots) p.children[0].material = paint(hex);
}

/** Bremslicht eines Fremdautos an/aus (nur dieses Auto) */
export function setBrake(car, on) {
  if (car.meshes.tail) car.meshes.tail.material = on ? MATS.tailBrake() : MATS.tail();
}

/** Warnblinker: beide Seiten zusammen (Pannenautos) */
export function setHazard(car, on) {
  car.meshes.blinkL.material = on ? MATS.blinkOn() : MATS.blinkOff();
  car.meshes.blinkR.material = on ? MATS.blinkOn() : MATS.blinkOff();
}

export function setBlinker(car, side, on) {
  car.meshes.blinkL.material = on && side === 'left' ? MATS.blinkOn() : MATS.blinkOff();
  car.meshes.blinkR.material = on && side === 'right' ? MATS.blinkOn() : MATS.blinkOff();
}

// Typische Farben auf deutschen Autobahnen (Silber, Schwarz, Weiß, Grau dominieren)
export const TRAFFIC_COLORS = [
  0xb4b9bf, 0xb4b9bf, 0x16181b, 0x16181b, 0xececea, 0xececea, 0x5e646b, 0x5e646b,
  0x1f3557, 0x7d1518, 0x2a4535, 0x46617d, 0x6f6252, 0xc4bdae,
];
export const TRAFFIC_TYPES = ['small', 'sedan', 'sedan', 'kombi', 'kombi', 'suv', 'golf'];

// ---------------------------------------------------------------------------
// LKW (Sattelzug): Zugmaschine + Auflieger. Gesamtlänge ~16,5 m, Breite 2,55 m.
const TRUCK = { len: 16.5, wid: 2.55, cabLen: 2.4, trailerLen: 13.6, h: 4.0 };
const truckTemplates = new Map();
const TRAILER_COLORS = [0xf0f0ee, 0xe6e6e2, 0xb9bec4, 0x1f3f7a, 0x8c1d1d, 0x2f5a3a, 0xd9d2c0];

function buildTruckTemplate() {
  const L = TRUCK.len, W = TRUCK.wid;
  const zf = -L / 2;
  const parts = { trailer: [], cab: [], glass: [], trim: [], tire: [], rim: [], tail: [], plate: [], blinkL: [], blinkR: [], chrome: [] };
  const add = (k, g) => parts[k].push(g.index ? g.toNonIndexed() : g);
  const rb = (w, h, d, r, x, y, z) => { const g = new RoundedBoxGeometry(w, h, d, 2, r); g.translate(x, y, z); return g; };

  // Zugmaschine (Frontlenker)
  const cabZ = zf + TRUCK.cabLen / 2;
  add('cab', rb(W - 0.05, 2.15, TRUCK.cabLen, 0.12, 0, 1.0 + 2.15 / 2, cabZ));
  add('cab', rb(W - 0.25, 0.85, TRUCK.cabLen - 0.5, 0.2, 0, 3.15 + 0.4, cabZ + 0.2));        // Dachspoiler
  add('glass', rb(W - 0.3, 0.95, 0.06, 0.05, 0, 2.55, zf - 0.01));                         // Frontscheibe
  for (const s of [-1, 1]) add('glass', rb(0.04, 0.7, 0.9, 0.04, s * (W / 2 - 0.01), 2.55, zf + 0.6));
  add('trim', rb(W - 0.1, 0.45, 0.15, 0.06, 0, 0.75, zf + 0.02));                           // Stoßfänger
  add('trim', rb(W - 0.4, 0.7, 2.0, 0.05, 0, 0.9, zf + TRUCK.cabLen + 0.6));                // Rahmen/Kupplung
  for (const s of [-1, 1]) add('chrome', rb(0.08, 0.35, 0.3, 0.04, s * (W / 2 + 0.05), 2.4, zf + 0.35)); // Spiegel

  // Auflieger (Planenauflieger)
  const tz0 = zf + TRUCK.cabLen + 0.35;
  const tLen = TRUCK.trailerLen;
  const tz = tz0 + tLen / 2;
  add('trailer', rb(W, 2.9, tLen, 0.06, 0, 1.15 + 2.9 / 2, tz));
  add('trim', rb(W - 0.04, 0.12, tLen, 0.02, 0, 1.12, tz));                                  // Rahmenkante
  // Hecktüren mit Verschlussstangen
  const rz = tz0 + tLen;
  for (const x of [-0.75, -0.35, 0.35, 0.75]) add('chrome', rb(0.04, 2.6, 0.04, 0.01, x, 2.6, rz + 0.02));
  add('trim', rb(0.03, 2.8, 0.03, 0.01, 0, 2.6, rz + 0.02));
  // Unterfahrschutz, Leuchten, Kennzeichen
  add('trim', rb(W - 0.3, 0.12, 0.12, 0.03, 0, 0.55, rz - 0.15));
  for (const s of [-1, 1]) {
    add('tail', rb(0.45, 0.14, 0.06, 0.03, s * (W / 2 - 0.4), 0.92, rz + 0.01));
    add(s < 0 ? 'blinkL' : 'blinkR', rb(0.16, 0.14, 0.06, 0.03, s * (W / 2 - 0.08), 0.92, rz + 0.01));
    add('tail', rb(0.08, 0.08, 0.05, 0.02, s * (W / 2 - 0.05), 4.0, rz + 0.01));             // Umrissleuchte oben
    add(s < 0 ? 'blinkL' : 'blinkR', rb(0.12, 0.08, 0.06, 0.02, s * (W / 2 - 0.12), 0.85, zf - 0.02));
  }
  add('plate', rb(0.52, 0.12, 0.03, 0.01, 0, 0.92, rz + 0.02));
  // Seitlicher Unterfahrschutz
  for (const s of [-1, 1]) add('trim', rb(0.05, 0.08, 6.5, 0.02, s * (W / 2 - 0.08), 0.8, tz - 1.6));

  // Räder: 2 Achsen Zugmaschine, 3 Achsen Auflieger (Zwillingsbereifung angedeutet)
  const r = 0.5, tw = 0.38;
  const tire = new THREE.CylinderGeometry(r, r, tw, 22).rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(r * 0.55, r * 0.55, tw + 0.02, 16).rotateZ(Math.PI / 2);
  const axles = [zf + 1.25, zf + 4.6, rz - 3.6, rz - 2.3, rz - 1.0];
  for (const z of axles) for (const s of [-1, 1]) {
    add('tire', tire.clone().translate(s * (W / 2 - 0.3), r, z));
    add('rim', rim.clone().translate(s * (W / 2 - 0.29), r, z));
  }

  const merged = {};
  for (const [k, list] of Object.entries(parts)) {
    if (!list.length) continue;
    const norm = list.map((g) => {
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      return g;
    });
    merged[k] = mergeGeometries(norm, false);
  }
  return { merged, len: L, wid: W, platePos: [0, 0.92, rz + 0.0365] };
}

const truckMats = {
  trailer: (hex) => mat(`trailer:${hex}`, () => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.7, metalness: 0.05 })),
  cab: (hex) => paint(hex),
  chrome: () => mat('chrome', () => new THREE.MeshStandardMaterial({ color: 0xcfd4d8, metalness: 0.95, roughness: 0.2 })),
};
export const CAB_COLORS = [0xeeeeec, 0x1b3c78, 0x9b1b1b, 0x202326, 0x2f6a46, 0xd8d8d4];

export function buildTruck(trailerHex, cabHex) {
  if (!truckTemplates.has('t')) truckTemplates.set('t', buildTruckTemplate());
  const tpl = truckTemplates.get('t');
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const meshes = {};
  for (const [key, geo] of Object.entries(tpl.merged)) {
    let m;
    if (key === 'trailer') m = truckMats.trailer(trailerHex);
    else if (key === 'cab') m = truckMats.cab(cabHex);
    else if (key === 'chrome') m = truckMats.chrome();
    else if (key === 'blinkL' || key === 'blinkR') m = MATS.blinkOff();
    else m = MATS[key]();
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = key === 'trailer' || key === 'cab' || key === 'tire';
    meshes[key] = mesh;
    body.add(mesh);
  }
  const sh = new THREE.Mesh(shadowGeo, shadowMaterial());
  sh.scale.set(tpl.wid * 1.3, 1, tpl.len * 1.05);
  sh.position.y = 0.02;
  sh.renderOrder = 1;
  g.add(sh);
  const truck = { group: g, body, len: tpl.len, wid: tpl.wid, type: 'truck', meshes, truck: true };
  attachPlate(truck, tpl.platePos);
  return truck;
}

export function recolorTruck(t, trailerHex, cabHex) {
  t.meshes.trailer.material = truckMats.trailer(trailerHex);
  t.meshes.cab.material = paint(cabHex);
}
export { TRAILER_COLORS };
