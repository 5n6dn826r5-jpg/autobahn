// Autos aus Seitenprofilen: Karosserie mit runden Kanten und Radläufen, Glaskabine,
// die sich nach oben verjüngt, Lack mit Klarlack, Felgen, Leuchten.
// Vorne zeigt nach -z, rechts ist +x. Bauteile werden pro Material zusammengefasst.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js?v=20261214211234';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261214211234';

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

import { drawPlate, randomPlate } from './plates.js?v=20261214211234';

const MATS = {
  glass: () => mat('glass', () => new THREE.MeshPhysicalMaterial({ color: 0x0b1016, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 })),
  trim: () => mat('trim', () => new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.55, metalness: 0.1 })),
  tire: () => mat('tire', () => new THREE.MeshStandardMaterial({ color: 0x131314, roughness: 0.85 })),
  rim: () => mat('rim', () => new THREE.MeshStandardMaterial({ color: 0xb9c0c7, metalness: 0.9, roughness: 0.25 })),
  tail: () => mat('tail', () => new THREE.MeshStandardMaterial({ color: 0x5a0508, emissive: 0xff1020, emissiveIntensity: 1.6, roughness: 0.25 })),
  head: () => mat('head', () => new THREE.MeshStandardMaterial({ color: 0xdde6ee, emissive: 0xffffff, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.15 })),
  plate: () => mat('plate', () => new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.5 })),
  blinkOff: () => mat('blinkOff', () => new THREE.MeshStandardMaterial({ color: 0x8a5a12, roughness: 0.3 })),
  blinkOn: () => mat('blinkOn', () => new THREE.MeshStandardMaterial({ color: 0xffa21a, emissive: 0xff9a10, emissiveIntensity: 3 })),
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
  const arch = t.wheel + 0.08, archY = t.wheel - 0.02;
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
  const pts = [new THREE.Vector2(r * 0.62, -w / 2)];
  const seg = 8;
  for (let i = 0; i <= seg; i++) {
    const a = -Math.PI / 2 + (i / seg) * Math.PI;
    pts.push(new THREE.Vector2(r - 0.05 + Math.cos(a) * 0.05, (w / 2) * Math.sin(a)));
  }
  pts.push(new THREE.Vector2(r * 0.62, w / 2));
  const tire = new THREE.LatheGeometry(pts, 28).rotateZ(Math.PI / 2);
  // Felge: Scheibe mit 5 Speichen
  const parts = [new THREE.CylinderGeometry(r * 0.64, r * 0.64, 0.03, 28).rotateZ(Math.PI / 2).translate(w / 2 - 0.03, 0, 0)];
  for (let i = 0; i < 5; i++) {
    const sp = new THREE.BoxGeometry(0.03, r * 0.5, 0.055);
    sp.translate(w / 2 - 0.005, r * 0.3, 0);
    sp.rotateX((i / 5) * Math.PI * 2);
    parts.push(sp);
  }
  parts.push(new THREE.CylinderGeometry(0.055, 0.055, 0.05, 12).rotateZ(Math.PI / 2).translate(w / 2, 0, 0));
  parts.push(new THREE.TorusGeometry(r * 0.62, 0.018, 6, 28).rotateY(Math.PI / 2).translate(w / 2 - 0.005, 0, 0));
  const rim = mergeGeometries(parts.map((p) => p.toNonIndexed()), false);
  return { tire, rim };
}

const templates = new Map();

function buildTemplate(typeName) {
  const t = CAR_TYPES[typeName];
  const L = t.len, W = t.wid;
  const parts = { paint: [], glass: [], trim: [], tire: [], rim: [], tail: [], head: [], plate: [], blinkL: [], blinkR: [] };
  const add = (k, g) => parts[k].push(g.index ? g.toNonIndexed() : g);

  // Karosserie unten mit runden Kanten
  add('paint', extrudeProfile(lowerBodyShape(t), W, { t: 0.12, s: 0.05 }));

  // Kabine (Glas), nach oben schmaler
  const halfBelt = W / 2 - 0.08;
  const cab = extrudeProfile(cabinShape(t), halfBelt * 2, null);
  taperCabin(cab, t, halfBelt);
  add('glass', cab);

  // Dach (Lack), etwas breiter als das Glas oben
  const H = t.h;
  const roofShape = new THREE.Shape();
  roofShape.moveTo(t.roofF + 0.05, H - 0.05);
  roofShape.quadraticCurveTo(t.roofF + 0.1, H + 0.02, t.roofF + 0.3, H + 0.025);
  roofShape.lineTo(t.roofR - 0.25, H + 0.025);
  roofShape.quadraticCurveTo(t.roofR - 0.05, H + 0.02, t.roofR + 0.02, H - 0.05);
  roofShape.lineTo(t.roofF + 0.05, H - 0.05);
  const roofHalf = halfWidthAt(t, halfBelt, H) + 0.015;
  add('paint', extrudeProfile(roofShape, roofHalf * 2, { t: 0.02, s: 0.015 }));

  // Säulen in Wagenfarbe auf den Kabinenseiten (A-, C-Säule) und dunkle B-Säule
  const yb0 = t.beltF - 0.02, yb1 = t.beltR - 0.02;
  for (const side of [-1, 1]) {
    const aTopZ = t.roofF + 0.05, aBotZ = t.cowl + 0.02;
    add('paint', sidePanel(t, halfBelt, [[aBotZ, yb0], [aTopZ, H - 0.04], [aTopZ + 0.11, H - 0.04], [aBotZ + 0.2, yb0]], side));
    const cW = t.trunk ? 0.32 : 0.42;
    const cTopZ = t.roofR - 0.02, cBotZ = t.deck - 0.02;
    add('paint', sidePanel(t, halfBelt, [[cTopZ - cW, H - 0.04], [cTopZ, H - 0.04], [cBotZ, yb1], [cBotZ - cW - 0.25, yb1]], side));
    const bz = (t.cowl + t.deck) / 2 - 0.15;
    const bmid = (yb0 + yb1) / 2;
    add('trim', sidePanel(t, halfBelt, [[bz - 0.05, bmid], [bz + 0.05, bmid], [bz + 0.05, H - 0.04], [bz - 0.05, H - 0.04]], side, 0.008));
    const m = new RoundedBoxGeometry(0.17, 0.12, 0.2, 2, 0.04);
    m.translate(side * (halfBelt + 0.1), t.beltF + 0.05, t.cowl + 0.25);
    add('paint', m);
  }

  // Räder
  const { tire, rim } = wheelGeometries(t);
  for (const sx of [-1, 1]) {
    for (const wz of [t.wf, t.wr]) {
      const tg = tire.clone(); const rg = rim.clone();
      if (sx < 0) { tg.rotateY(Math.PI); rg.rotateY(Math.PI); }
      tg.translate(sx * (W / 2 - 0.13), t.wheel, wz);
      rg.translate(sx * (W / 2 - 0.13), t.wheel, wz);
      add('tire', tg); add('rim', rg);
    }
  }

  // Heck/Front: Stoßfänger unten dunkel, Kennzeichen, Leuchten, Blinker
  const B = 0.05;                       // Rundung der Karosserie (bevelSize) steht so weit über
  const zr = L / 2 + B;
  const top = t.trunk || t.beltR;
  const kink = top - 0.34;
  const rearZ = (y) => (y <= kink ? zr : zr - t.rs * Math.min(1, (y - kink) / (top - kink)) * 0.85);
  const halfAt = () => W / 2;
  const diff = new RoundedBoxGeometry(W * 0.86, 0.14, 0.12, 2, 0.04);
  diff.translate(0, t.clear + 0.06, zr - 0.04);
  add('trim', diff);
  const front = new RoundedBoxGeometry(W * 0.7, 0.12, 0.1, 2, 0.04);
  front.translate(0, t.clear + 0.12, -zr + 0.03);
  add('trim', front);
  const plateY = t.clear + 0.34;
  const plate = new RoundedBoxGeometry(0.52, 0.12, 0.03, 1, 0.01);
  plate.translate(0, plateY, rearZ(plateY) + 0.005);
  add('plate', plate);

  const tailY = top - (t.tail === 'wide' ? 0.17 : 0.2);
  const tz = rearZ(tailY);
  const tilt = Math.atan2(t.rs * 0.85, top - kink) * (tailY > kink ? 1 : 0);
  for (const sx of [-1, 1]) {
    const hw = halfAt(tailY);
    let tl;
    if (t.tail === 'wide') {
      tl = new RoundedBoxGeometry(W * 0.32, 0.12, 0.07, 2, 0.03);
      tl.rotateX(-tilt);
      tl.translate(sx * (hw - W * 0.17), tailY, tz - 0.01);
    } else {
      tl = new RoundedBoxGeometry(0.2, 0.3, 0.07, 2, 0.03);
      tl.rotateX(-tilt);
      tl.translate(sx * (hw - 0.12), tailY - 0.04, tz - 0.01);
    }
    add('tail', tl);
    const wrap = new RoundedBoxGeometry(0.06, 0.1, 0.24, 2, 0.025);
    wrap.translate(sx * (hw - 0.01), tailY, tz - 0.14);
    add('tail', wrap);
    const bl = new RoundedBoxGeometry(0.13, 0.06, 0.06, 2, 0.02);
    bl.rotateX(-tilt);
    bl.translate(sx * (hw - 0.1), tailY - 0.1, rearZ(tailY - 0.1) - 0.005);
    add(sx < 0 ? 'blinkL' : 'blinkR', bl);
    const bf = new RoundedBoxGeometry(0.12, 0.06, 0.05, 2, 0.02);
    bf.translate(sx * (W / 2 - 0.1), t.nose - 0.08, -zr + 0.03);
    add(sx < 0 ? 'blinkL' : 'blinkR', bf);
    const hl = new RoundedBoxGeometry(W * 0.24, 0.1, 0.06, 2, 0.03);
    hl.translate(sx * (W / 2 - W * 0.17), t.nose - 0.04, -zr + 0.03);
    add('head', hl);
  }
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
  return { merged, len: L, wid: W, platePos: [0, plateY, rearZ(plateY) + 0.0215] };
}

/** Baut ein Auto. Gibt { group, body, len, wid, ... } zurück. */
export function buildCar(typeName, color) {
  if (!templates.has(typeName)) templates.set(typeName, buildTemplate(typeName));
  const tpl = templates.get(typeName);
  const g = new THREE.Group();
  const body = new THREE.Group();   // kippt beim Spurwechsel, Schatten bleibt am Boden
  g.add(body);

  const meshes = {};
  for (const [key, geo] of Object.entries(tpl.merged)) {
    let m;
    if (key === 'paint') m = paint(color);
    else if (key === 'blinkL' || key === 'blinkR') m = MATS.blinkOff();
    else m = MATS[key]();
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

  const car = { group: g, body, len: tpl.len, wid: tpl.wid, type: typeName, meshes };
  attachPlate(car, tpl.platePos);
  return car;
}

// Kennzeichen: eigene Textur je Auto auf einer Fläche vor dem weißen Schild
const plateGeo = new THREE.PlaneGeometry(0.512, 0.114);
function attachPlate(car, pos) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 57;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const m = new THREE.Mesh(plateGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.05 }));
  m.position.set(pos[0], pos[1], pos[2]);
  car.body.add(m);
  car.plate = { canvas, tex, mesh: m, value: null };
  setPlate(car, randomPlate());
}

/** Kennzeichen eines Autos ändern */
export function setPlate(car, p) {
  if (!car.plate) return;
  car.plate.value = p;
  drawPlate(car.plate.canvas, p);
  car.plate.tex.needsUpdate = true;
}

export function recolor(car, hex) {
  car.meshes.paint.material = paint(hex);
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
