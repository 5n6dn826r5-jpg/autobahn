// Autos aus einfachen 3D-Formen. Vorne zeigt nach -z, rechts ist +x.
// Die Bauteile eines Autotyps werden pro Material zu einem Mesh zusammengefasst,
// damit auch viele Autos auf dem Handy flüssig laufen.
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/addons/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js';

const matCache = new Map();
function mat(key, make) {
  if (!matCache.has(key)) matCache.set(key, make());
  return matCache.get(key);
}

export function paint(hex) {
  return mat(`paint:${hex}`, () => new THREE.MeshPhongMaterial({ color: hex, shininess: 90, specular: 0x5a5a5a }));
}

const MATS = {
  glass: () => mat('glass', () => new THREE.MeshPhongMaterial({ color: 0x18202a, shininess: 140, specular: 0xa8bccf })),
  dark: () => mat('dark', () => new THREE.MeshLambertMaterial({ color: 0x17181a })),
  rim: () => mat('rim', () => new THREE.MeshPhongMaterial({ color: 0xa4abb2, shininess: 70 })),
  tail: () => mat('tail', () => new THREE.MeshBasicMaterial({ color: 0xd0121b })),
  head: () => mat('head', () => new THREE.MeshBasicMaterial({ color: 0xf3f0e4 })),
  plate: () => mat('plate', () => new THREE.MeshLambertMaterial({ color: 0xf0f0f0 })),
  blinkOff: () => mat('blinkOff', () => new THREE.MeshPhongMaterial({ color: 0x6e5222, shininess: 40 })),
  blinkOn: () => mat('blinkOn', () => new THREE.MeshBasicMaterial({ color: 0xffa21a })),
};

let shadowTex = null;
function shadowMaterial() {
  return mat('shadow', () => {
    if (!shadowTex) {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(0,0,0,0.5)');
      grd.addColorStop(0.55, 'rgba(0,0,0,0.36)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      shadowTex = new THREE.CanvasTexture(c);
    }
    return new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
  });
}
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// Kasten, dessen Oberseite schmaler ist: ergibt schräge Front- und Heckscheiben.
function taperBox(l, w, h, topX, topFront, topRear) {
  const g = new THREE.BoxGeometry(w, h, l);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * topX);
      const z = p.getZ(i);
      p.setZ(i, z < 0 ? z * topFront : z * topRear);
    }
  }
  g.computeVertexNormals();
  return g;
}

// Maße je Typ (m)
export const CAR_TYPES = {
  //        Länge  Breite  Unterbau Kabine Kab.-Länge Versatz  oben-x  Front  Heck  Rücklicht
  golf:  { len: 4.28, wid: 1.79, body: 0.64, cab: 0.6,  cabLen: 2.55, cabOff: 0.42, topX: 0.8,  front: 0.52, rear: 0.86, tail: 'wide', spoiler: true },
  small: { len: 3.95, wid: 1.72, body: 0.62, cab: 0.6,  cabLen: 2.35, cabOff: 0.38, topX: 0.8,  front: 0.52, rear: 0.84, tail: 'tall' },
  sedan: { len: 4.75, wid: 1.82, body: 0.6,  cab: 0.55, cabLen: 2.7,  cabOff: 0.12, topX: 0.8,  front: 0.58, rear: 0.6,  tail: 'wide' },
  kombi: { len: 4.85, wid: 1.83, body: 0.62, cab: 0.57, cabLen: 3.25, cabOff: 0.45, topX: 0.8,  front: 0.6,  rear: 0.9,  tail: 'tall', rails: true },
  suv:   { len: 4.65, wid: 1.92, body: 0.8,  cab: 0.64, cabLen: 2.95, cabOff: 0.4,  topX: 0.82, front: 0.62, rear: 0.88, tail: 'wide', rails: true },
};

const templates = new Map();

function buildTemplate(typeName) {
  const t = CAR_TYPES[typeName];
  const parts = { paint: [], glass: [], dark: [], rim: [], tail: [], head: [], plate: [], blinkL: [], blinkR: [] };
  const clearance = 0.2;
  const L = t.len, W = t.wid;
  const add = (key, geo, x, y, z) => { parts[key].push(geo.translate(x, y, z)); };

  // Unterbau
  add('paint', new RoundedBoxGeometry(W, t.body, L, 3, 0.16), 0, clearance + t.body / 2, 0);
  // Kabine (Glas, mit schrägen Scheiben)
  const cabW = W * 0.86;
  const cabY = clearance + t.body + t.cab / 2 - 0.03;
  add('glass', taperBox(t.cabLen, cabW, t.cab, t.topX, t.front, t.rear), 0, cabY, t.cabOff);
  // Dach in Wagenfarbe
  const roofLen = (t.cabLen / 2) * (t.front + t.rear) * 0.92;
  const roofZ = t.cabOff + (t.cabLen / 2) * (t.rear - t.front) / 2;
  add('paint', new RoundedBoxGeometry(cabW * t.topX * 0.94, 0.07, roofLen, 2, 0.03), 0, cabY + t.cab / 2 + 0.01, roofZ);
  // Säulen hinten (C-Säule) in Wagenfarbe, damit das Heck kräftiger wirkt
  for (const sx of [-1, 1]) {
    const pillar = taperBox(t.cabLen * 0.22, 0.09, t.cab * 0.98, 1, 1, 1);
    add('paint', pillar, sx * (cabW / 2) * (0.5 + t.topX / 2) * 0.98, cabY, t.cabOff + t.cabLen * (0.5 - 0.11) * (0.5 + t.rear / 2));
  }
  if (t.spoiler) add('paint', new THREE.BoxGeometry(cabW * t.topX * 0.96, 0.05, 0.22), 0, cabY + t.cab / 2 + 0.03, t.cabOff + (t.cabLen / 2) * t.rear + 0.05);
  if (t.rails) {
    for (const sx of [-1, 1]) add('dark', new THREE.BoxGeometry(0.05, 0.05, roofLen * 0.9), sx * cabW * t.topX * 0.42, cabY + t.cab / 2 + 0.07, roofZ);
  }

  // Räder
  const wheelR = 0.33;
  const axle = L / 2 - 0.82;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add('dark', new THREE.CylinderGeometry(wheelR, wheelR, 0.24, 14).rotateZ(Math.PI / 2), sx * (W / 2 - 0.1), wheelR, sz * axle);
      add('rim', new THREE.CylinderGeometry(0.2, 0.2, 0.25, 10).rotateZ(Math.PI / 2), sx * (W / 2 - 0.095), wheelR, sz * axle);
    }
  }

  // Heck
  const rearZ = L / 2;
  add('dark', new THREE.BoxGeometry(W * 0.96, 0.16, 0.12), 0, clearance + 0.1, rearZ - 0.03);
  add('plate', new THREE.BoxGeometry(0.52, 0.12, 0.03), 0, clearance + 0.3, rearZ + 0.012);
  const tailY = clearance + t.body - 0.15;
  if (t.tail === 'wide') {
    for (const sx of [-1, 1]) add('tail', new THREE.BoxGeometry(W * 0.28, 0.12, 0.06), sx * (W / 2 - W * 0.155), tailY, rearZ - 0.005);
  } else {
    for (const sx of [-1, 1]) add('tail', new THREE.BoxGeometry(0.2, 0.3, 0.06), sx * (W / 2 - 0.13), tailY + 0.06, rearZ - 0.005);
  }
  // Blinker hinten + vorne
  for (const [key, sx] of [['blinkL', -1], ['blinkR', 1]]) {
    add(key, new THREE.BoxGeometry(0.15, 0.11, 0.06), sx * (W / 2 - 0.09), tailY, rearZ + 0.006);
    add(key, new THREE.BoxGeometry(0.16, 0.07, 0.07), sx * (W / 2 - 0.1), clearance + t.body - 0.2, -rearZ + 0.01);
  }
  // Scheinwerfer
  for (const sx of [-1, 1]) add('head', new THREE.BoxGeometry(W * 0.24, 0.1, 0.06), sx * (W / 2 - W * 0.16), clearance + t.body - 0.18, -rearZ + 0.005);
  // Außenspiegel
  for (const sx of [-1, 1]) add('paint', new THREE.BoxGeometry(0.2, 0.12, 0.14), sx * (cabW / 2 + 0.1), clearance + t.body + 0.12, t.cabOff - t.cabLen / 2 + 0.4);

  const merged = {};
  for (const [key, list] of Object.entries(parts)) {
    if (!list.length) continue;
    // alle Teile auf gleiche Attribute bringen (Index + position/normal/uv)
    const norm = list.map((g) => (g.index ? g : g.setIndex([...Array(g.attributes.position.count).keys()])));
    merged[key] = mergeGeometries(norm, false);
    list.forEach((g) => g.dispose());
  }
  return { merged, len: L, wid: W };
}

/**
 * Baut ein Auto. Gibt { group, body, len, wid, ... } zurück.
 */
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
    meshes[key] = new THREE.Mesh(geo, m);
    body.add(meshes[key]);
  }

  const sh = new THREE.Mesh(shadowGeo, shadowMaterial());
  sh.scale.set(tpl.wid * 1.5, 1, tpl.len * 1.22);
  sh.position.y = 0.025;
  sh.renderOrder = 1;
  g.add(sh);

  return {
    group: g,
    body,
    len: tpl.len,
    wid: tpl.wid,
    type: typeName,
    meshes,
  };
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
  0xb8bcc2, 0xb8bcc2, 0x1c1e22, 0x1c1e22, 0xeeeeee, 0xeeeeee, 0x6c7178, 0x6c7178,
  0x23395d, 0x8a1c1c, 0x2f4a3a, 0x4a5f78, 0x7a6a55, 0xc9c3b4,
];
export const TRAFFIC_TYPES = ['small', 'sedan', 'sedan', 'kombi', 'kombi', 'suv', 'golf'];
