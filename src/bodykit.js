// Bodykits (Punkt 13): Frontlippe, Seitenschweller, Heckflügel und Widebody-Radlaufverbreiterungen als eigene,
// optionale Zusatzteile. Die Fahrzeugmodelle (GLB) werden nie verändert: Aufnahmepunkte werden einmal je Modell aus
// Lack- und Reifengeometrie gemessen (Frontunterkante, Schwellerlinie, Radmitten, Heckdeckel), die Teile daran erzeugt
// und als eigene Gruppe an die Karosserie gehängt. „Serie“ entfernt die Gruppe vollständig (Originalzustand).
// Fahrphysik und Kollisionsbreite bleiben unverändert (Hitbox aus GLB_CARS).
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261223011427';
import { modelReady, GLB_CARS } from './glbcar.js?v=20261223011427';

export const KIT_PARTS = [
  { key: 'lip', name: 'Frontlippe', price: 2500 },
  { key: 'skirts', name: 'Seitenschweller', price: 3000 },
  { key: 'wing', name: 'Heckflügel', price: 4000 },
  { key: 'wide', name: 'Widebody', price: 8000 },
];
export const KIT_SETS = [
  { key: 'serie', name: 'Serie', parts: [] },
  { key: 'track', name: 'Track', parts: ['lip', 'skirts', 'wing'] },
  { key: 'wide', name: 'Widebody', parts: ['lip', 'skirts', 'wing', 'wide'] },
];
// Modelle, die für Teile eigene, von Hand gebaute Meshes bräuchten (Geländewagen/SUV/Van: Form passt nicht zu den
// erzeugten Teilen). Für sie werden die betroffenen Teile nicht angeboten.
export const NEEDS_OWN_MESH = { g63: ['lip', 'skirts', 'wing', 'wide'], urus: ['wing', 'wide'], rsq8: ['wing', 'wide'], multipla: ['wing', 'wide'] };

export function sanitizeKit(k) {
  const o = k && typeof k === 'object' ? k : {};
  const owned = Array.isArray(o.owned) ? o.owned.filter((p) => KIT_PARTS.some((x) => x.key === p)) : [];
  const on = Array.isArray(o.on) ? o.on.filter((p) => owned.includes(p)) : [];
  return { owned: [...new Set(owned)], on: [...new Set(on)] };
}

// --- Messung je Modell (einmal) ---
const anchorsCache = new Map();
export function kitAnchors(key) {
  if (anchorsCache.has(key)) return anchorsCache.get(key);
  const m = modelReady(key), d = GLB_CARS[key];
  if (!m || !d || !m.geos.paint || !m.geos.tire) return null;
  const P = m.geos.paint.attributes.position, T = m.geos.tire.attributes.position;
  let zMin = 1e9, zMax = -1e9, xMax = 0, yMax = -1e9;
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i); zMin = Math.min(zMin, z); zMax = Math.max(zMax, z); xMax = Math.max(xMax, Math.abs(P.getX(i))); yMax = Math.max(yMax, P.getY(i)); }
  // Räder: vier Quadranten der Reifengeometrie
  const q = {};
  for (let i = 0; i < T.count; i++) {
    const x = T.getX(i), y = T.getY(i), z = T.getZ(i), k = `${x > 0 ? 'r' : 'l'}${z > 0 ? 'h' : 'v'}`;
    const w = q[k] || (q[k] = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 });
    w.x0 = Math.min(w.x0, x); w.x1 = Math.max(w.x1, x); w.y0 = Math.min(w.y0, y); w.y1 = Math.max(w.y1, y); w.z0 = Math.min(w.z0, z); w.z1 = Math.max(w.z1, z);
  }
  const wheels = Object.entries(q).map(([k, w]) => ({ side: k[0] === 'r' ? 1 : -1, front: k[1] === 'v', cz: (w.z0 + w.z1) / 2, cy: (w.y0 + w.y1) / 2, r: (w.y1 - w.y0) / 2, outer: Math.max(Math.abs(w.x0), Math.abs(w.x1)) }));
  if (wheels.length !== 4) { anchorsCache.set(key, null); return null; }
  const wf = wheels.find((w) => w.front), wr = wheels.find((w) => !w.front);
  // Frontunterkante und Breite vorn
  let yb = 1e9, halfF = 0;
  for (let i = 0; i < P.count; i++) {
    const z = P.getZ(i);
    if (z > zMin + 0.32) continue;
    const y = P.getY(i), x = Math.abs(P.getX(i));
    if (x < xMax * 0.8) yb = Math.min(yb, y);
  }
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i), y = P.getY(i); if (z < zMin + 0.3 && y < yb + 0.2) halfF = Math.max(halfF, Math.abs(P.getX(i))); }
  // Schweller zwischen den Rädern
  const s0 = wf.cz + wf.r + 0.1, s1 = wr.cz - wr.r - 0.1;
  let sy = 1e9, sx = 0;
  for (let i = 0; i < P.count; i++) {
    const z = P.getZ(i);
    if (z < s0 || z > s1) continue;
    const x = Math.abs(P.getX(i)), y = P.getY(i);
    if (x > xMax * 0.7) sy = Math.min(sy, y);
  }
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i), y = P.getY(i); if (z > s0 && z < s1 && y < sy + 0.12) sx = Math.max(sx, Math.abs(P.getX(i))); }
  // Heckdeckel: höchster Lackpunkt mittig im hinteren Bereich; Werksflügel: Lack deutlich darüber am Heckende
  let deck = -1e9, deckZ = zMax - 0.3, high = 0;
  for (let i = 0; i < P.count; i++) {
    const z = P.getZ(i), x = Math.abs(P.getX(i)), y = P.getY(i);
    if (z > zMax - 0.5 && z < zMax - 0.12 && x < 0.3 && y > deck) { deck = y; deckZ = z; }
  }
  // Werksflügel/Spoiler: alle Karosserieteile (Lack, Kunststoff, Zierteile) außer Rädern, Glas und Leuchten
  for (const [name, geo] of Object.entries(m.geos)) {
    if (/^(tire|rim|disc|caliper|glass|lamp|tail|head|blink|plate|emb_)/.test(name) || !geo.attributes?.position) continue;
    const Q = geo.attributes.position;
    for (let i = 0; i < Q.count; i++) {
      const z = Q.getZ(i), x = Math.abs(Q.getX(i)), y = Q.getY(i);
      if (z > zMax - 0.75 && x > 0.45 && y > deck + 0.12) high++;
    }
  }
  const a = { key, len: d.len, wid: d.wid, zMin, zMax, xMax, yMax, wf, wr, lip: { z: zMin, y: yb, half: halfF }, sill: { z0: s0, z1: s1, y: sy, x: sx }, deck: { y: deck, z: deckZ }, factoryWing: high > 30 };
  anchorsCache.set(key, a);
  return a;
}

/** welche Teile an diesem Modell passen (nicht unterstützte Teile werden nie angeboten) */
export function kitSupport(key) {
  const a = kitAnchors(key), own = NEEDS_OWN_MESH[key] || [];
  const out = {};
  for (const p of KIT_PARTS) out[p.key] = !!a && !own.includes(p.key);
  if (a) {
    if (a.factoryWing || a.deck.y + 0.35 > a.yMax) out.wing = false;      // kein zweiter Spoiler, kein Flügel über der Dachlinie (Fließ-/Steilheck, Cabrio)
    if (!(a.sill.y < 0.6 && a.sill.x > 0.5 && a.sill.z1 - a.sill.z0 > 0.8)) out.skirts = false;
    if (!(a.lip.y < 0.45 && a.lip.half > 0.5)) out.lip = false;
  }
  return out;
}

// --- Teile (Geometrie je Modell zwischengespeichert) ---
const geoCache = new Map();
function partGeos(key) {
  if (geoCache.has(key)) return geoCache.get(key);
  const a = kitAnchors(key);
  if (!a) return null;
  const out = {};
  // Frontlippe: flacher Keil unter der Frontschürze, Bodenfreiheit mindestens 7 cm
  {
    const w = a.lip.half * 2 * 0.92, y = Math.max(0.07, a.lip.y - 0.025);
    const g = new THREE.BoxGeometry(w, 0.035, 0.16); g.translate(0, y, a.lip.z + 0.07);
    const fin = new THREE.BoxGeometry(0.03, 0.06, 0.12);
    const f1 = fin.clone(); f1.translate(w / 2 - 0.02, y + 0.03, a.lip.z + 0.09);
    const f2 = fin.clone(); f2.translate(-w / 2 + 0.02, y + 0.03, a.lip.z + 0.09);
    out.lip = mergeGeometries([g, f1, f2].map((x) => x.toNonIndexed()), false);
  }
  // Seitenschweller: Leiste unter der Schwellerlinie, leicht nach außen
  {
    const L = a.sill.z1 - a.sill.z0, y = Math.max(0.08, a.sill.y - 0.02), parts = [];
    for (const s of [1, -1]) { const g = new THREE.BoxGeometry(0.07, 0.09, L); g.translate(s * (a.sill.x + 0.015), y, (a.sill.z0 + a.sill.z1) / 2); parts.push(g.toNonIndexed()); }
    out.skirts = mergeGeometries(parts, false);
  }
  // Heckflügel: Blatt auf zwei Stützen über dem Heckdeckel
  {
    const W = Math.min(a.wid * 0.84, 1.75), zc = Math.min(a.deck.z, a.zMax - 0.22), y = a.deck.y + 0.26, parts = [];
    const blade = new THREE.BoxGeometry(W, 0.035, 0.32); blade.rotateX(0.12); blade.translate(0, y, zc + 0.04); parts.push(blade);
    for (const s of [1, -1]) {
      const st = new THREE.BoxGeometry(0.035, y - a.deck.y + 0.03, 0.12); st.translate(s * W * 0.3, (y + a.deck.y) / 2, zc); parts.push(st);
      const ep = new THREE.BoxGeometry(0.02, 0.14, 0.36); ep.translate(s * W / 2, y + 0.02, zc + 0.04); parts.push(ep);
    }
    out.wing = mergeGeometries(parts.map((x) => x.toNonIndexed()), false);
  }
  // Widebody: Radlaufverbreiterungen (Halbring außen über jedem Rad)
  {
    const parts = [];
    for (const w of [a.wf, a.wr]) for (const s of [1, -1]) {
      const R = w.r + 0.075;
      const g = new THREE.TorusGeometry(R, 0.04, 6, 16, Math.PI * 0.86);
      g.rotateZ(Math.PI * 0.07);
      g.scale(1, 1, 1.9);                       // in Fahrzeugquerrichtung breiter
      g.rotateY(Math.PI / 2);                   // Ring steht längs zur Fahrtrichtung
      g.translate(s * (w.outer + 0.035), w.cy, w.cz);
      parts.push(g.toNonIndexed());
    }
    out.wide = mergeGeometries(parts, false);
  }
  for (const g of Object.values(out)) g.computeVertexNormals();
  geoCache.set(key, out);
  return out;
}

const carbon = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.38, metalness: 0.25 });

/** Bodykit an ein gebautes Auto (Garage, Profil, Startbild, Rennen, Ergebnis). kit = { on: [Teile] } */
export function setBodykit(car, kit) {
  if (car.kitGroup) { car.body.remove(car.kitGroup); car.kitGroup = null; }
  const on = kit && Array.isArray(kit.on) ? kit.on : [];
  if (!on.length || !car.glb || !car.type) return;
  const sup = kitSupport(car.type), G = partGeos(car.type);
  if (!G) return;
  const grp = new THREE.Group();
  grp.name = 'bodykit';
  const paintMat = () => (car.meshes.paint ? car.meshes.paint.material : carbon);
  for (const p of on) {
    if (!sup[p] || !G[p]) continue;
    const m = new THREE.Mesh(G[p], p === 'lip' || p === 'wing' ? carbon : paintMat());
    m.castShadow = true; m.userData.kitPart = p; m.userData.paintLinked = p === 'skirts' || p === 'wide';
    grp.add(m);
  }
  car.body.add(grp);
  car.kitGroup = grp;
}
/** nach einem Lackwechsel: lackierte Teile übernehmen das neue Material */
export function syncKitPaint(car) {
  if (!car.kitGroup || !car.meshes.paint) return;
  for (const m of car.kitGroup.children) if (m.userData.paintLinked) m.material = car.meshes.paint.material;
}
