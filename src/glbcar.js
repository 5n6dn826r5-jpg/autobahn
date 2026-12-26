// HIGHWAY OVERDOSE – Fahrzeugmodelle aus Blender (GLB, Ordner models/cars).
// Kleiner eigener GLB-Leser (nur das, was der Blender-Export erzeugt: Meshes mit POSITION/NORMAL/Indizes).
// Jedes Material im GLB heißt wie ein Bauteil des Spiels (paint, glass, tire, rim, tail, blinkL …), so greifen
// Lack, Felgen, Tönung, Bremslicht, Blinker, Schaden und Tuning ohne Sonderfälle.
// Geladen wird erst bei Bedarf (gewähltes Auto, Garage); danach liegt das Modell im Speicher und offline im Service Worker.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261226051401';

const MODEL_V = 2;    // bei neuen Modelldateien erhöhen, dann lädt jedes Handy sie neu (einzelne Autos: Feld v im Eintrag)

// Maße (Hitbox), Kennzeichen und Endrohre (für die Nitro-Flammen) aus den Messdateien des Blender-Generators
export const GLB_CARS = {
  e60: { len: 4.84, wid: 1.85, plate: [0.0, 0.792, 2.3069], pipes: [[0.452, 0.299, 2.383, 0.045], [0.536, 0.299, 2.38, 0.045], [-0.452, 0.299, 2.383, 0.045], [-0.536, 0.299, 2.38, 0.045]], src: 'e60_neubau', v: 3 },
  rs3: { len: 4.388, wid: 1.86, plate: [0.0, 0.7801, 2.0735], pipes: [[0.502, 0.292, 2.156, 0.06], [-0.502, 0.292, 2.156, 0.06]], src: 'rs3_neubau', v: 4 },
  m3e46csl: { len: 4.494, wid: 1.81, plate: [0.0, 0.7803, 2.1577], pipes: [[0.256, 0.27, 2.215, 0.032], [0.328, 0.27, 2.214, 0.032], [-0.256, 0.27, 2.215, 0.032], [-0.328, 0.27, 2.214, 0.032]], src: 'm3e46csl_neubau', v: 3 },
  r34: { len: 4.596, wid: 1.78, plate: [0.0, 0.4935, 2.3025], pipes: [[-0.42, 0.33, 2.285, 0.045]], src: 'r34_neubau', v: 3 },
  cls63: { len: 4.968, wid: 1.892, plate: [0.0, 0.8015, 2.3817], pipes: [[0.53, 0.355, 2.43, 0.036], [0.68, 0.355, 2.367, 0.036], [-0.53, 0.355, 2.43, 0.036], [-0.68, 0.355, 2.367, 0.036]], src: 'cls63_neubau', v: 4 },
  m4f82: { len: 4.671, wid: 1.889, plate: [0.0, 0.7548, 2.2019], pipes: [[0.282, 0.317, 2.318, 0.034], [0.376, 0.317, 2.318, 0.034], [-0.282, 0.317, 2.318, 0.034], [-0.376, 0.317, 2.318, 0.034]], src: 'm4f82_neubau', v: 3 },
  rs6: { len: 4.993, wid: 1.954, plate: [0.0, 0.7951, 2.389], pipes: [[0.612, 0.311, 2.369, 0.1], [-0.612, 0.311, 2.369, 0.1]], src: 'rs6_neubau', v: 4 },
  m3: { len: 4.795, wid: 1.903, plate: [0.0, 0.792, 2.2724], pipes: [[0.275, 0.31, 2.39, 0.042], [0.385, 0.31, 2.387, 0.042], [-0.275, 0.31, 2.39, 0.042], [-0.385, 0.31, 2.387, 0.042]], src: 'm3_neubau', v: 3 },
  m5f90: { len: 4.985, wid: 1.903, plate: [0.0, 0.775, 2.3914], pipes: [[0.475, 0.326, 2.466, 0.036], [0.578, 0.326, 2.442, 0.036], [-0.475, 0.326, 2.466, 0.036], [-0.578, 0.326, 2.442, 0.036]], src: 'm5f90_neubau', v: 4 },
  r8: { len: 4.429, wid: 1.944, plate: [0.0, 0.5989, 2.1353], pipes: [[0.685, 0.328, 2.137, 0.065], [-0.685, 0.328, 2.137, 0.065]], src: 'r8_neubau', v: 4 },
  f812: { len: 4.66, wid: 1.962, plate: [0.0, 0.6179, 2.3091], pipes: [[0.609, 0.335, 2.226, 0.045], [0.737, 0.335, 2.152, 0.045], [-0.609, 0.335, 2.226, 0.045], [-0.737, 0.335, 2.152, 0.045]], src: 'f812_neubau', v: 3 },
  multipla: { len: 4.089, wid: 1.87, plate: [0.0, 0.61, 2.0137], pipes: [[-0.45, 0.24, 1.935, 0.028]], src: 'multipla_neubau', v: 3 },
  m3e30: { len: 4.346, wid: 1.676, plate: [0.0, 0.667, 2.079], pipes: [[-0.565, 0.288, 2.158, 0.028], [-0.495, 0.288, 2.158, 0.028]], src: 'm3e30_neubau', v: 3 },
  // ab 16.12.2026 abends: alle übrigen fertigen Blender-Fahrzeuge (ersetzen die Code-Modelle bzw. neu)
  golf: { len: 4.291, wid: 1.789, plate: [0.0, 0.4815, 2.1464], pipes: [], src: 'golf_neubau', v: 4 },
  mx5: { len: 3.978, wid: 1.676, plate: [0.0, 0.6328, 1.8765], pipes: [[0.5, 0.3, 1.99, 0.032]], src: 'mx5_neubau', v: 3 },
  gt3rs: { len: 4.573, wid: 1.917, plate: [0.0, 0.5085, 2.2798], pipes: [[-0.062, 0.281, 2.279, 0.046], [0.062, 0.281, 2.279, 0.046]], src: 'gt3rs_neubau', v: 4 },
  urus: { len: 5.118, wid: 2.025, plate: [0.0, 0.592, 2.5607], pipes: [[0.705, 0.39, 2.315, 0.045], [0.849, 0.39, 2.146, 0.045], [-0.705, 0.39, 2.283, 0.045], [-0.849, 0.39, 2.143, 0.045]], src: 'urus_neubau', v: 3 },
  gt63: { len: 5.054, wid: 1.959, plate: [0.0, 0.5666, 2.5167], pipes: [[0.57, 0.298, 2.463, 0.035], [0.73, 0.298, 2.352, 0.035], [-0.57, 0.298, 2.463, 0.035], [-0.73, 0.298, 2.352, 0.035]], src: 'gt63_neubau', v: 4 },
  gtr: { len: 4.703, wid: 1.9, plate: [0.0, 0.6133, 2.3199], pipes: [[0.555, 0.378, 2.327, 0.048], [0.665, 0.378, 2.327, 0.048], [-0.555, 0.378, 2.327, 0.048], [-0.665, 0.378, 2.327, 0.048]], src: 'gtr_neubau', v: 4 },
  hellcat: { len: 5.018, wid: 1.926, plate: [0.0, 0.5036, 2.4874], pipes: [[0.395, 0.334, 2.472, 0.04], [0.535, 0.334, 2.472, 0.04], [-0.395, 0.334, 2.472, 0.04], [-0.535, 0.334, 2.472, 0.04]], src: 'hellcat_neubau', v: 3 },
  aventador: { len: 4.78, wid: 2.035, plate: [0.0, 0.615, 2.3095], pipes: [[0.0, 0.342, 2.363, 0.1]], src: 'aventador_neubau', v: 4 },
  c63w204: { len: 4.718, wid: 1.804, plate: [0.0, 0.7869, 2.2125], pipes: [[0.435, 0.315, 2.338, 0.032], [0.565, 0.315, 2.303, 0.032], [-0.435, 0.315, 2.338, 0.032], [-0.565, 0.315, 2.303, 0.032]], src: 'c63w204_neubau', v: 4 },
  supra: { len: 4.522, wid: 1.81, plate: [0.0, 0.6, 2.2435], pipes: [[-0.59, 0.3, 2.212, 0.048]], src: 'supra_neubau', v: 3 },
  g63: { len: 4.818, wid: 1.98, plate: [0.0, 0.581, 2.4045], pipes: [[0.93, 0.335, 0.618, 0.032], [0.93, 0.335, 0.808, 0.032], [-0.93, 0.335, 0.618, 0.032], [-0.93, 0.335, 0.808, 0.032]], src: 'g63_neubau', v: 3 },
  panamera: { len: 5.057, wid: 1.962, plate: [0.0, 0.659, 2.456], pipes: [[0.565, 0.375, 2.461, 0.042], [0.665, 0.375, 2.461, 0.042], [-0.565, 0.375, 2.461, 0.042], [-0.665, 0.375, 2.461, 0.042]], src: 'panamera_neubau', v: 4 },
  c8: { len: 4.641, wid: 1.933, plate: [0.0, 0.7048, 2.2386], pipes: [[0.665, 0.33, 2.287, 0.042], [0.795, 0.33, 2.288, 0.042], [-0.665, 0.33, 2.287, 0.042], [-0.795, 0.33, 2.288, 0.042]], src: 'c8_neubau', v: 4 },
  chiron: { len: 4.562, wid: 2.038, plate: [0.0, 0.5545, 2.19], pipes: [[0.16, 0.35, 2.266, 0.06], [-0.16, 0.35, 2.266, 0.06]], src: 'chiron_neubau', v: 3 },
  jesko: { len: 4.631, wid: 2.03, plate: [0.0, 0.3612, 2.3172], pipes: [[-0.078, 0.502, 2.303, 0.04], [0.078, 0.502, 2.303, 0.04]], src: 'jesko_neubau', v: 3 },
  manta: { len: 4.465, wid: 1.649, plate: [0.0, 0.6422, 2.1779], pipes: [[-0.45, 0.342, 2.107, 0.024]], src: 'manta_neubau', v: 3 },
  evo2: { len: 4.442, wid: 1.722, plate: [0.0, 0.63, 2.14], pipes: [[0.45, 0.255, 2.196, 0.035]], src: 'evo2_neubau', v: 3 },
  quattro: { len: 4.168, wid: 1.79, plate: [0.0, 0.77, 2.0277], pipes: [[-0.4, 0.24, 2.05, 0.027], [-0.326, 0.24, 2.05, 0.027]], src: 'quattro_neubau', v: 3 },
  m3gtr: { len: 4.618, wid: 1.782, plate: [0.0, 0.7567, 2.1678], pipes: [[0.246, 0.319, 2.304, 0.03], [0.324, 0.319, 2.304, 0.03], [-0.246, 0.319, 2.304, 0.03], [-0.324, 0.319, 2.304, 0.03]], src: 'm3gtr_neubau', v: 3 },
  carreragt: { len: 4.624, wid: 1.922, plate: [0.0, 0.458, 2.2775], pipes: [[0.333, 0.486, 2.299, 0.045], [-0.333, 0.486, 2.299, 0.045]], src: 'carreragt_neubau', v: 3 },
  // Saison-1-Autos (17.12.2026, aus Blender mit Emblemen)
  gryaris: { len: 4.0036, wid: 1.805, plate: [0.0, 0.8207, 1.852], pipes: [[0.515, 0.205, 1.987, 0.046], [-0.515, 0.205, 1.987, 0.046]], src: 'gryaris_neubau', v: 3 },
  m2g87: { len: 4.5817, wid: 1.9, plate: [0.0, 0.7476, 2.2155], pipes: [[0.078, 0.317, 2.246, 0.046], [0.157, 0.262, 2.188, 0.046], [-0.078, 0.317, 2.246, 0.046], [-0.157, 0.262, 2.188, 0.046]], src: 'm2g87_neubau', v: 3 },
  rsq8: { len: 5.0128, wid: 1.9987, plate: [0.0, 0.9011, 2.4262], pipes: [[0.727, 0.43, 2.396, 0.08], [-0.727, 0.43, 2.396, 0.08]], src: 'rsq8_neubau', v: 4 },
  s15: { len: 4.4448, wid: 1.695, plate: [0.0, 0.4975, 2.229], pipes: [[-0.4, 0.255, 2.213, 0.045]], src: 's15_neubau', v: 3 },
  m1e26: { len: 4.3628, wid: 1.8192, plate: [0.0, 0.6986, 2.1283], pipes: [[-0.54, 0.33, 2.099, 0.033], [-0.612, 0.33, 2.099, 0.033]], src: 'm1e26_neubau', v: 3 },
  slsblack: { len: 4.641, wid: 2.0104, plate: [0.0, 0.453, 2.3095], pipes: [[0.222, 0.332, 2.25, 0.032], [0.338, 0.332, 2.249, 0.032], [-0.222, 0.332, 2.25, 0.032], [-0.338, 0.332, 2.249, 0.032]], src: 'slsblack_neubau', v: 3 },
  f40: { len: 4.3718, wid: 1.9758, plate: [0.0, 0.656, 2.1526], pipes: [[-0.082, 0.36, 2.177, 0.027], [0.0, 0.36, 2.177, 0.027], [0.082, 0.36, 2.177, 0.027]], src: 'f40_neubau', v: 4 },
  mcl750: { len: 4.5775, wid: 1.9363, plate: [0.0, 0.5328, 2.2846], pipes: [[-0.074, 0.715, 2.176, 0.044], [0.074, 0.715, 2.176, 0.044]], src: 'mcl750_neubau', v: 3 },
  sf90: { len: 4.7131, wid: 1.967, plate: [0.0, 0.4806, 2.3315], pipes: [[0.229, 0.633, 2.357, 0.07], [-0.229, 0.633, 2.357, 0.07]], src: 'sf90_neubau', v: 3 },
  revuelto: { len: 4.9492, wid: 2.046, plate: [0.0, 0.4582, 2.4329], pipes: [[0.135, 0.795, 2.43, 0.048], [-0.135, 0.795, 2.43, 0.048]], src: 'revuelto_neubau', v: 3 },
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
  const lists = {}, mats = {}, wo = {}, zahl = {};      // wo: Material im GLB -> [Bauteil, erstes Dreieck darin] (Tuningteile blenden Serienteile aus, bodykit.js)
  // eingebettete Bilder (Embleme, Felgenlogos): einmal als Textur, Bild kommt asynchron nach
  const texCache = {};
  const texOf = (ti) => {
    if (texCache[ti]) return texCache[ti];
    const img = json.images[json.textures[ti].source], bv = json.bufferViews[img.bufferView];
    const t = new THREE.Texture();
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    createImageBitmap(new Blob([bin.slice(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)], { type: img.mimeType || 'image/png' }), { imageOrientation: 'none' })
      .then((bmp) => { t.image = bmp; t.needsUpdate = true; }).catch(() => {});
    return (texCache[ti] = t);
  };
  const visit = (ni, parent) => {
    const n = json.nodes[ni];
    const m = parent.clone().multiply(nodeMatrix(n));
    if (n.mesh !== undefined) {
      for (const p of json.meshes[n.mesh].primitives) {
        const def = json.materials[p.material] || {};
        const tex = def.pbrMetallicRoughness?.baseColorTexture;
        // Felgen aus dem Felgenprojekt heißen <auto>_<felge>_felge|reifen|scheibe|sattel → Spielteile (Felgenfarbe, Reifen …)
        let key = def.name || json.meshes[n.mesh].name;
        if (!tex) key = key.replace(/^.+_felge\d*$/, 'rim').replace(/^.+_reifen$/, 'tire').replace(/^.+_scheibe$/, 'disc').replace(/^.+_sattel$/, 'caliper');
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(accessor(json, bin, p.attributes.POSITION), 3));
        if (p.attributes.NORMAL !== undefined) g.setAttribute('normal', new THREE.BufferAttribute(accessor(json, bin, p.attributes.NORMAL), 3));
        if (p.attributes.TEXCOORD_0 !== undefined) g.setAttribute('uv', new THREE.BufferAttribute(accessor(json, bin, p.attributes.TEXCOORD_0), 2));
        if (p.indices !== undefined) g.setIndex(new THREE.BufferAttribute(accessor(json, bin, p.indices), 1));
        g.applyMatrix4(m);
        if (!g.attributes.normal) g.computeVertexNormals();
        (lists[key] ||= []).push(g);
        wo[def.name] = [key, zahl[key] || 0]; zahl[key] = wo[def.name][1] + (g.index || g.attributes.position).count / 3;
        const pbr = def.pbrMetallicRoughness || {};
        mats[key] = {
          color: pbr.baseColorFactor || [1, 1, 1, 1], metal: pbr.metallicFactor ?? 1, rough: pbr.roughnessFactor ?? 1,
          emissive: def.emissiveFactor || [0, 0, 0], emissiveStrength: def.extensions?.KHR_materials_emissive_strength?.emissiveStrength ?? 1,
          map: tex ? texOf(tex.index) : null, blend: def.alphaMode === 'BLEND', coat: def.extensions?.KHR_materials_clearcoat?.clearcoatFactor || 0,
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
  return { geos, mats, wo };
}

const ready = new Map();     // schlüssel -> { geos, mats }
const pending = new Map();   // schlüssel -> Promise
const failed = new Map();    // schlüssel -> Zeitpunkt des Fehlschlags; nach kurzer Pause oder sobald das Netz wieder da ist neu versuchen
const RETRY_MS = 20000;
const gesperrt = (key) => { const t = failed.get(key); if (t === undefined) return false; if (Date.now() - t < RETRY_MS) return true; failed.delete(key); return false; };
if (typeof window !== 'undefined') window.addEventListener('online', () => failed.clear());

export const hasModel = (key) => !!GLB_CARS[key] && !gesperrt(key);
export const modelReady = (key) => ready.get(key) || null;

/** Modell laden (einmal); liefert true, sobald es bereitsteht, false bei Fehler (dann bleibt das Code-Modell) */
export function loadModel(key) {
  if (!GLB_CARS[key] || gesperrt(key)) return Promise.resolve(false);
  if (ready.has(key)) return Promise.resolve(true);
  if (!pending.has(key)) {
    pending.set(key, fetch(`models/cars/${key}.glb?v=${GLB_CARS[key].v || MODEL_V}`)
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
      .then((buf) => { ready.set(key, parseGLB(buf)); return true; })
      .catch((e) => { console.warn(`Fahrzeugmodell ${key} nicht geladen, Ersatzmodell aktiv`, e); failed.set(key, Date.now()); return false; })
      .finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

/** Lage der Kennzeichenflächen im Modell (vorn: z < 0, hinten: z > 0) mit Neigung */
function plateSpots(geo, rearPos) {
  if (!geo) return null;
  const P = geo.attributes.position, out = {};
  for (const side of ['front', 'rear']) {
    let n = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, zf = side === 'front' ? 1e9 : -1e9;
    const pts = [];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      if ((side === 'front') !== (z < 0)) continue;
      n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      zf = side === 'front' ? Math.min(zf, z) : Math.max(zf, z);
      pts.push([y, z]);
    }
    if (n < 4) continue;
    // Neigung: Außenfläche oben gegen unten
    const ym = (y0 + y1) / 2, top = pts.filter((q) => q[0] > ym), bot = pts.filter((q) => q[0] <= ym);
    const ext = (a) => a.reduce((m, q) => (side === 'front' ? Math.min(m, q[1]) : Math.max(m, q[1])), side === 'front' ? 1e9 : -1e9);
    const slope = (ext(top) - ext(bot)) / Math.max(0.01, y1 - y0);
    out[side] = { pos: [(x0 + x1) / 2, ym, zf + (side === 'front' ? -0.003 : 0.003)], tilt: side === 'front' ? -Math.atan(slope) : Math.atan(slope) };
  }
  return {
    front: out.front ? out.front.pos : null, frontTilt: out.front ? out.front.tilt : 0,
    rearTilt: out.rear ? out.rear.tilt : 0,
  };
}

/** Vorlage für buildCar: Geometrien je Bauteil, Hitbox, Kennzeichen, Endrohre */
export function glbTemplate(key) {
  const m = ready.get(key), d = GLB_CARS[key];
  return {
    plates: plateSpots(m.geos.plate, d.plate),
    merged: { ...m.geos },
    len: d.len, wid: d.wid,
    platePos: [d.plate[0], d.plate[1], d.plate[2] + 0.003],
    // ohne sichtbares Endrohr (z. B. Golf): Nitro-Flamme unter dem Heck links
    pipes: d.pipes.length ? d.pipes.map(([x, y, z, r]) => ({ x, y, z, r })) : [{ x: -d.wid * 0.3, y: 0.28, z: d.len / 2 - 0.06, r: 0.04 }],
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
      clearcoat: key === 'taillens' || key === 'lampglass' ? 1 : (d.coat || 0), clearcoatRoughness: 0.03,
      map: d.map || null,
      // Leuchtenabdeckungen und Felgenlogos sind im GLB durchsichtig
      transparent: alpha < 1 || !!d.blend, opacity: alpha, depthWrite: !(alpha < 1 || d.blend),
    }));
  }
  return extraMats.get(id);
}
