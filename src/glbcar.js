// HIGHWAY OVERDOSE – Fahrzeugmodelle aus Blender (GLB, Ordner models/cars).
// Kleiner eigener GLB-Leser (nur das, was der Blender-Export erzeugt: Meshes mit POSITION/NORMAL/Indizes).
// Jedes Material im GLB heißt wie ein Bauteil des Spiels (paint, glass, tire, rim, tail, blinkL …), so greifen
// Lack, Felgen, Tönung, Bremslicht, Blinker, Schaden und Tuning ohne Sonderfälle.
// Geladen wird erst bei Bedarf (gewähltes Auto, Garage); danach liegt das Modell im Speicher und offline im Service Worker.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261216143648';

const MODEL_V = 1;    // bei neuen Modelldateien erhöhen, dann lädt jedes Handy sie neu

// Maße (Hitbox), Kennzeichen und Endrohre (für die Nitro-Flammen) aus den Messdateien des Blender-Generators
export const GLB_CARS = {
  e60: { len: 4.84, wid: 1.85, plate: [0.0, 0.7869, 2.3418], pipes: [[0.452, 0.299, 2.383, 0.045], [0.536, 0.299, 2.38, 0.045], [-0.452, 0.299, 2.383, 0.045], [-0.536, 0.299, 2.38, 0.045]], src: 'e60m5_v2_c9' },
  rs3: { len: 4.388, wid: 1.86, plate: [0.0, 0.6993, 2.0919], pipes: [[0.502, 0.292, 2.156, 0.06], [-0.502, 0.292, 2.156, 0.06]], src: 'rs3_8y_a3' },
  m3e46csl: { len: 4.494, wid: 1.81, plate: [0.0, 0.7389, 2.2435], pipes: [[0.256, 0.27, 2.215, 0.032], [0.328, 0.27, 2.214, 0.032], [-0.256, 0.27, 2.215, 0.032], [-0.328, 0.27, 2.214, 0.032]], src: 'm3_e46_csl_a5' },
  r34: { len: 4.596, wid: 1.78, plate: [0.0, 0.535, 2.2975], pipes: [[-0.42, 0.33, 2.285, 0.045]], src: 'skyline_r34_a3' },
  cls63: { len: 4.968, wid: 1.892, plate: [0.0, 0.79, 2.3564], pipes: [[0.53, 0.355, 2.43, 0.036], [0.68, 0.355, 2.367, 0.036], [-0.53, 0.355, 2.43, 0.036], [-0.68, 0.355, 2.367, 0.036]], src: 'cls63_c218_a4' },
  m4f82: { len: 4.671, wid: 1.889, plate: [0.0, 0.6945, 2.2811], pipes: [[0.282, 0.317, 2.318, 0.034], [0.376, 0.317, 2.318, 0.034], [-0.282, 0.317, 2.318, 0.034], [-0.376, 0.317, 2.318, 0.034]], src: 'm4_f82_comp_a3' },
  rs6: { len: 4.993, wid: 1.954, plate: [0.0, 0.6864, 2.4193], pipes: [[0.612, 0.311, 2.369, 0.1], [-0.612, 0.311, 2.369, 0.1]], src: 'rs6_avant_c8_a4' },
  m3: { len: 4.795, wid: 1.903, plate: [0.0, 0.7677, 2.3387], pipes: [[0.275, 0.31, 2.39, 0.042], [0.385, 0.31, 2.387, 0.042], [-0.275, 0.31, 2.39, 0.042], [-0.385, 0.31, 2.387, 0.042]], src: 'm3_g80_a6' },
  m5f90: { len: 4.985, wid: 1.903, plate: [0.0, 0.7247, 2.4302], pipes: [[0.475, 0.326, 2.466, 0.036], [0.578, 0.326, 2.442, 0.036], [-0.475, 0.326, 2.466, 0.036], [-0.578, 0.326, 2.442, 0.036]], src: 'm5_f90_comp_a5' },
  r8: { len: 4.429, wid: 1.944, plate: [0.0, 0.5857, 2.16], pipes: [[0.685, 0.328, 2.137, 0.065], [-0.685, 0.328, 2.137, 0.065]], src: 'r8_v10_a4' },
  f812: { len: 4.66, wid: 1.962, plate: [0.0, 0.6167, 2.315], pipes: [[0.609, 0.335, 2.226, 0.045], [0.737, 0.335, 2.152, 0.045], [-0.609, 0.335, 2.226, 0.045], [-0.737, 0.335, 2.152, 0.045]], src: 'ferrari_812_a3' },
  multipla: { len: 4.089, wid: 1.87, plate: [0.0, 0.57, 2.0353], pipes: [[-0.45, 0.24, 1.935, 0.028]], src: 'multipla_a3' },
  m3e30: { len: 4.346, wid: 1.676, plate: [0.0, 0.68, 2.1464], pipes: [[-0.565, 0.288, 2.158, 0.028], [-0.495, 0.288, 2.158, 0.028]], src: 'm3_e30_a5' },
};

const COMP = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function accessor(json, bin, i) {
  const a = json.accessors[i];
  const v = json.bufferViews[a.bufferView];
  const T = COMP[a.componentType];
  const n = a.count * SIZE[a.type];
  const off = (v.byteOffset || 0) + (a.byteOffset || 0);
  if (v.byteStride && v.byteStride !== SIZE[a.type] * T.BYTES_PER_ELEMENT) throw new Error('interleaved data not supported');
  return new T(bin.buffer.slice(bin.byteOffset + off, bin.byteOffset + off + n * T.BYTES_PER_ELEMENT));
}

function nodeMatrix(n) {
  const m = new THREE.Matrix4();
  if (n.matrix) return m.fromArray(n.matrix);
  return m.compose(new THREE.Vector3(...(n.translation || [0, 0, 0])), new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])), new THREE.Vector3(...(n.scale || [1, 1, 1])));
}

/** GLB lesen: { geos: {schlüssel: BufferGeometry}, mats: {schlüssel: {color, metal, rough, emissive}} } */
function parseGLB(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('kein GLB');
  const jsonLen = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jsonLen)));
  const binOff = 20 + jsonLen;
  const bin = new Uint8Array(buf, binOff + 8, dv.getUint32(binOff, true));
  const lists = {}, mats = {};
  const visit = (ni, parent) => {
    const n = json.nodes[ni];
    const m = parent.clone().multiply(nodeMatrix(n));
    if (n.mesh !== undefined) {
      for (const p of json.meshes[n.mesh].primitives) {
        const def = json.materials[p.material] || {};
        const key = def.name || json.meshes[n.mesh].name;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(accessor(json, bin, p.attributes.POSITION), 3));
        if (p.attributes.NORMAL !== undefined) g.setAttribute('normal', new THREE.BufferAttribute(accessor(json, bin, p.attributes.NORMAL), 3));
        if (p.indices !== undefined) g.setIndex(new THREE.BufferAttribute(accessor(json, bin, p.indices), 1));
        g.applyMatrix4(m);
        if (!g.attributes.normal) g.computeVertexNormals();
        (lists[key] ||= []).push(g);
        const pbr = def.pbrMetallicRoughness || {};
        mats[key] = {
          color: pbr.baseColorFactor || [1, 1, 1, 1], metal: pbr.metallicFactor ?? 1, rough: pbr.roughnessFactor ?? 1,
          emissive: def.emissiveFactor || [0, 0, 0], emissiveStrength: def.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
        };
      }
    }
    for (const c of n.children || []) visit(c, m);
  };
  for (const ni of json.scenes[json.scene || 0].nodes) visit(ni, new THREE.Matrix4());
  const geos = {};
  for (const [k, l] of Object.entries(lists)) {
    // gleiche Attribute für das Zusammenführen; indiziert lassen, wenn es nur ein Teil ist (spart Speicher)
    const norm = l.map((g) => {
      const ng = l.length > 1 && g.index ? g.toNonIndexed() : g;
      if (!ng.attributes.uv) ng.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(ng.attributes.position.count * 2), 2));
      return ng;
    });
    geos[k] = norm.length > 1 ? mergeGeometries(norm, false) : norm[0];
  }
  return { geos, mats };
}

const ready = new Map();     // schlüssel -> { geos, mats }
const pending = new Map();   // schlüssel -> Promise
const failed = new Set();

export const hasModel = (key) => !!GLB_CARS[key] && !failed.has(key);
export const modelReady = (key) => ready.get(key) || null;

/** Modell laden (einmal); liefert true, sobald es bereitsteht, false bei Fehler (dann bleibt das Code-Modell) */
export function loadModel(key) {
  if (!GLB_CARS[key] || failed.has(key)) return Promise.resolve(false);
  if (ready.has(key)) return Promise.resolve(true);
  if (!pending.has(key)) {
    pending.set(key, fetch(`models/cars/${key}.glb?v=${MODEL_V}`)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
      .then((buf) => { ready.set(key, parseGLB(buf)); return true; })
      .catch((e) => { console.warn(`Fahrzeugmodell ${key} nicht geladen, Ersatzmodell aktiv`, e); failed.add(key); return false; })
      .finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

/** Vorlage für buildCar: Geometrien je Bauteil, Hitbox, Kennzeichen, Endrohre */
export function glbTemplate(key) {
  const m = ready.get(key), d = GLB_CARS[key];
  return {
    merged: { ...m.geos },
    len: d.len, wid: d.wid,
    platePos: [d.plate[0], d.plate[1], d.plate[2] + 0.003],
    pipes: d.pipes.map(([x, y, z, r]) => ({ x, y, z, r })),
    glb: key,
  };
}

/** Material eines Bauteils, das es nur im GLB gibt (Leuchtengläser, Bremsscheiben, Sättel …) */
const extraMats = new Map();
export function glbMaterial(model, key) {
  const id = `${model}:${key}`;
  if (!extraMats.has(id)) {
    const d = ready.get(model)?.mats[key] || { color: [0.5, 0.5, 0.5, 1], metal: 0, rough: 0.5, emissive: [0, 0, 0], emissiveStrength: 1 };
    const lin = (v) => new THREE.Color().setRGB(v[0], v[1], v[2], THREE.LinearSRGBColorSpace);
    const alpha = d.color[3] ?? 1;
    extraMats.set(id, new THREE.MeshPhysicalMaterial({
      color: lin(d.color), metalness: d.metal, roughness: d.rough, emissive: lin(d.emissive), emissiveIntensity: d.emissiveStrength,
      clearcoat: key === 'taillens' || key === 'lampglass' ? 1 : 0, clearcoatRoughness: 0.03,
      // Leuchtenabdeckungen sind im GLB durchsichtig
      transparent: alpha < 1, opacity: alpha, depthWrite: !(alpha < 1),
    }));
  }
  return extraMats.get(id);
}
