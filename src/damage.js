// Sichtbare Schäden: Karosserie an der Aufprallstelle eindrücken, Scheiben splittern,
// Leuchten gehen aus. Beim Zurücksetzen werden die Original-Geometrien wiederhergestellt.
import * as THREE from 'three';

const crackedGlass = new THREE.MeshStandardMaterial({ color: 0x5d6b77, roughness: 0.55, metalness: 0.1 });
const deadLight = new THREE.MeshStandardMaterial({ color: 0x2a1a1a, roughness: 0.5 });
const deadHead = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: 0.4 });
const BROKEN = new Set([crackedGlass, deadLight, deadHead]);

function hash3(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

/** kaputtes Material eines Bauteils ab dieser Aufpralltiefe (null = bleibt heil) */
function brokenMat(k, depth) {
  if (k === 'glass') return depth > 0.2 ? crackedGlass : null;
  if (depth <= 0.12) return null;
  return k === 'tail' || k === 'blinkL' || k === 'blinkR' ? deadLight : k === 'head' ? deadHead : null;
}
/** Originalmaterial genau einmal merken: nie ein schon kaputtes (Verkehrsautos kommen aus einem Vorrat und fahren weiter) */
function breakMat(car, k, m, depth) {
  const mat = brokenMat(k, depth);
  if (!mat) return;
  if (!car.origMat[k] && !BROKEN.has(m.material)) car.origMat[k] = m.material;
  m.material = mat;
  if (car.npc) m.visible = true;                 // zerbrochener Blinker: Bauteil war ausgeblendet (npccars.js)
}
/** Bauteile und angebaute Bodykit-Teile (verformen sich mit, sonst schweben sie vor dem eingedrückten Blech) */
function partsOf(car) {
  const l = Object.entries(car.meshes);
  if (car.kitGroup) for (const m of car.kitGroup.children) l.push([`kit:${m.userData.kitPart}`, m]);
  return l;
}

/**
 * point/dir in Auto-Koordinaten (vorne = -z). depth in m.
 */
export function damageCar(car, point, dir, depth, full = true) {
  // nur Teile in Reichweite des Aufpralls anfassen; ihre Form wird beim ersten Treffer kopiert
  if (!car.orig) { car.orig = {}; car.origMat = {}; }
  const R = 0.85 + depth * 1.4;
  if (!full) {
    // leichte Variante (Polizei, Verkehr): nur Scheiben und Lichter kaputt, kein Verbiegen – kostet fast nichts
    for (const [k, m] of Object.entries(car.meshes)) {
      if (!brokenMat(k, depth)) continue;
      const g0 = car.orig[k] || m.geometry;
      if (!g0.boundingBox) g0.computeBoundingBox();
      if (g0.boundingBox.distanceToPoint(point) > R) continue;
      breakMat(car, k, m, depth);
    }
    car.damaged = true;
    return;
  }
  const d = dir.clone().normalize();
  const v = new THREE.Vector3();
  for (const [k, m] of partsOf(car)) {
    const g0 = car.orig[k] || m.geometry;
    if (!g0.boundingBox) g0.computeBoundingBox();
    if (g0.boundingBox.distanceToPoint(point) > R) continue;
    if (!car.orig[k]) {
      car.orig[k] = m.geometry;
      m.geometry = m.geometry.clone();
    }
    const p = m.geometry.attributes.position;
    let touched = false;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const dist = v.distanceTo(point);
      if (dist > R) continue;
      const f = 1 - dist / R;
      const n = hash3(Math.round(v.x * 9), Math.round(v.y * 9), Math.round(v.z * 9));
      const amt = depth * f * f * (0.65 + n * 0.7);
      v.addScaledVector(d, amt);
      // zerknautscht: Blech wölbt sich oben auf, unten wird es gestaucht
      if (Math.abs(d.z) > 0.5 && v.y > 0.55) v.y += amt * (0.35 + n * 0.3);
      else v.y -= amt * 0.18 * n;
      v.x += (n - 0.5) * amt * 0.25;
      p.setXYZ(i, v.x, v.y, v.z);
      touched = true;
    }
    if (touched) {
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
      breakMat(car, k, m, depth);
    }
  }
  car.damaged = true;
}

export function repairCar(car) {
  if (!car.orig) return;
  for (const [k, m] of partsOf(car)) {
    if (car.orig[k] && m.geometry !== car.orig[k]) { m.geometry.dispose(); m.geometry = car.orig[k]; }
    if (car.origMat && car.origMat[k]) { m.material = car.origMat[k]; if (car.npc && (k === 'blinkL' || k === 'blinkR')) m.visible = false; }
  }
  car.orig = null;
  car.origMat = null;
  car.damaged = false;
  if (car.nachReparatur) { const f = car.nachReparatur; car.nachReparatur = null; f(); }      // Tuningteile, die während des Schadens geladen wurden (bodykit.js)
}
