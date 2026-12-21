// Landschaft neben der Strecke, je Welt ein Profil (worlds.js): Gelände, Bodenfarben, Vegetation, Bauwerke,
// Wasser, Lichter und eine gemalte oder modellierte Silhouette am Horizont.
// Alles hängt an der absoluten Streckenposition r (gleiche Koordinate wie Verkehr, Ereignisse, Ausfahrten):
// auf dem Bildschirm gilt z = rP - r. Inhalte entstehen in 60-m-Stücken aus einem festen Startwert,
// dieselbe Stelle sieht also immer gleich aus. Instanzen werden nur neu gesetzt, wenn ein Stück dazukommt
// (Bezugspunkt base), pro Bild verschiebt sich nur die Gruppe.
// Bauteile („kits“) werden nur für die aktive Welt erzeugt und beim Wechsel freigegeben.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261221095228';
import { ROADX, crownGeometry } from './world.js?v=20261221095228';
import { rampX } from './features.js?v=20261221095228';
import { grassTexture } from './textures.js?v=20261221095228';
import { WORLDS, worldById } from './worlds.js?v=20261221095228';
import { horizonTexture, facadeTextures, plainGroundTexture, poolTexture, dotTexture } from './worldart.js?v=20261221095228';

const CHUNK = 60;
const AHEAD = 520, BEHIND = 60;
const { RAIL_R, RAIL_L } = ROADX;
export const LEFT_OUT = -25.3;           // äußerer Rand der Gegenfahrbahn (von uns aus links)
const R0 = RAIL_R + 0.6, L0 = LEFT_OUT - 0.6;
const XM = RAIL_L - 0.35 - 1.3;          // Mitte des Mittelstreifens (Pfeiler, Laternen)
const X_OUR = 1.1, X_OPP = -17.2;        // Mitte unserer Fahrbahn und der Gegenfahrbahn
const COLS = [0, 1.2, 2.6, 4.5, 7, 10.5, 15, 21, 29, 40, 55, 75, 100, 135, 180, 240, 320];
const ROWS = 7;                          // Gitter alle 10 m
const sideX = (s, d) => (s > 0 ? R0 + d : L0 - d);

// --- Rauschen (deterministisch, ohne Speicher) ---
function h1(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }
function h2(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}
function rngFor(seed) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 7;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; };
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// --- Geometrie-Helfer ---
function colorize(g, c) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function merge(parts, keepUv = false) {
  const g = mergeGeometries(parts.map((p) => { if (!keepUv) p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; }), false);
  g.computeVertexNormals();
  return g;
}
/** Balken von a nach b (Vektoren) mit Querschnitt w x t */
function beam(a, b, w, t = w) {
  const len = a.distanceTo(b);
  const g = new THREE.BoxGeometry(w, len, t);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
function inst(geo, mat, max, { shadow = false, receive = false, colors = false } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, max);
  m.count = 0; m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.castShadow = shadow; m.receiveShadow = receive;
  if (colors) m.setColorAt(0, new THREE.Color(1, 1, 1));
  return m;
}
function disposeObj(o) {
  o.traverse?.((n) => {
    n.geometry?.dispose();
    for (const m of [].concat(n.material || [])) {
      for (const k of ['map', 'emissiveMap', 'normalMap', 'alphaMap']) m[k]?.dispose?.();
      m.dispose();
    }
  });
}

/** Fels an steilen Flächen (Schichtbänder nach Höhe, Körnung aus der Bodentextur) */
function patchRock(mat, R, grainRef = 0) {
  const U = { uRockA: { value: new THREE.Color(...R.col) }, uRockB: { value: new THREE.Color(...R.col2) },
    uRock: { value: new THREE.Vector3(R.from, R.to, R.strata) }, uGrainRef: { value: grainRef } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vRWN; varying float vRWY;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec3 wn = objectNormal; vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wn = mat3(instanceMatrix) * wn; wp = instanceMatrix * wp;
      #endif
        vRWN = normalize(mat3(modelMatrix) * wn); vRWY = (modelMatrix * wp).y; }`);
    sh.fragmentShader = 'uniform vec3 uRockA; uniform vec3 uRockB; uniform vec3 uRock; uniform float uGrainRef; varying vec3 vRWN; varying float vRWY;\n'
      + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float steep = smoothstep(uRock.x, uRock.y, 1.0 - vRWN.y);
        float b = vRWY * 0.16;
        float s1 = 0.5 + 0.5 * sin(b * 2.3);
        float s2 = 0.5 + 0.5 * sin(b * 7.1 + 1.3);
        float th = smoothstep(0.92, 0.99, 0.5 + 0.5 * sin(b * 4.7 + 0.4));
        vec3 rc = mix(uRockA, uRockB, clamp(smoothstep(0.35, 0.75, s1) * 0.75 + s2 * 0.25, 0.0, 1.0) * uRock.z) * (1.0 - th * 0.25 * uRock.z);
        float gr = 1.0;
        #ifdef USE_MAP
          if (uGrainRef > 0.0) {
            gr = clamp(dot(sampledDiffuseColor.rgb, vec3(0.333)) / uGrainRef, 0.65, 1.35);
            float wl = dot(texture2D(map, vec2(vMapUv.y * 0.31 + vMapUv.x * 0.05, vRWY * 0.045)).rgb, vec3(0.333)) / uGrainRef;
            gr *= clamp(0.55 + 0.45 * wl * wl, 0.5, 1.4);
          }
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, rc * gr, steep); }`);
  };
  mat.customProgramCacheKey = () => 'rock2' + grainRef;
  return U;
}

// --- Formen ---
function spruceGeometry(seed) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    const c = new THREE.ConeGeometry(1.25 * (1 - t * 0.62), 1.55, 7, 1);
    c.translate(0, 1.0 + i * 0.95, 0); c.rotateY(seed + i);
    parts.push(c);
  }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()), false);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = Math.min(1, y / 4.6), v = 0.85 + h1(i * 0.37 + seed) * 0.2;
    col[i * 3] = (0.07 + t * 0.05) * v; col[i * 3 + 1] = (0.16 + t * 0.1) * v; col[i * 3 + 2] = (0.09 + t * 0.04) * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function lowCrown(seed) {
  let s = seed * 997 + 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return crownGeometry(seed, rnd, 1);
}
function palmGeometry(seed) {
  const parts = [], H = 8.5, lean = 0.5 + h1(seed) * 0.6;
  const at = (y) => lean * (y / H) * (y / H) * 2.2;
  for (let i = 0; i < 7; i++) {
    const y0 = (i / 7) * H, y1 = ((i + 1) / 7) * H;
    parts.push(colorize(beam(new THREE.Vector3(at(y0), y0, 0), new THREE.Vector3(at(y1), y1 + 0.05, 0), 0.34 - i * 0.02), [0.4, 0.31, 0.22]));
  }
  const top = new THREE.Vector3(at(H), H, 0);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + seed, L = 3.2 + h1(seed + k) * 0.8;
    const pl = new THREE.PlaneGeometry(L, 0.75, 6, 1);
    const p = pl.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + L / 2, t = x / L;
      p.setXYZ(i, x, 0.9 * t * L * 0.45 - 1.25 * t * t * L * 0.45, p.getY(i) * (1 - t * 0.75));
    }
    pl.rotateY(a); pl.translate(top.x, top.y, top.z);
    parts.push(colorize(pl, k % 2 ? [0.2, 0.33, 0.12] : [0.25, 0.38, 0.14]));
  }
  return merge(parts);
}
function mesaGeometry(seed, butte = false) {
  const n = 11, lv = butte ? [[0, 1.7], [0.16, 1.12], [0.2, 1.0], [0.55, 0.96], [0.97, 0.9], [1, 0.84]] : [[0, 1.55], [0.18, 1.08], [0.22, 1.0], [0.6, 0.98], [0.96, 0.95], [1, 0.9]];
  const rad = Array.from({ length: n }, (_, i) => 1 + (h1(seed * 7 + i) - 0.5) * 0.5);
  const pos = [], col = [];
  const C = (y) => (y < 0.2 ? [0.74, 0.46, 0.32] : y > 0.99 ? [0.86, 0.62, 0.44] : [0.8, 0.44, 0.28]);
  const P = (l, i) => { const a = (i / n) * Math.PI * 2, r = rad[i % n] * lv[l][1] * (1 + (h1(seed + l * 3 + i) - 0.5) * 0.06); return [Math.cos(a) * r, lv[l][0], Math.sin(a) * r]; };
  for (let l = 0; l < lv.length - 1; l++) for (let i = 0; i < n; i++) {
    const a = P(l, i), b = P(l, i + 1), c = P(l + 1, i), d = P(l + 1, i + 1), cc = C(lv[l][0]);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d);
    for (let k = 0; k < 6; k++) col.push(...cc);
  }
  const t = lv.length - 1;
  for (let i = 0; i < n; i++) { const a = P(t, i), b = P(t, i + 1); pos.push(0, 1, 0, ...b, ...a); for (let k = 0; k < 3; k++) col.push(...C(1)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Überführung aus Beton: Widerlager, Pfeiler im Mittelstreifen, Überbau, Brüstung
function overpassGeometry() {
  const parts = [], xa = L0 - 6, xb = R0 + 6, w = xb - xa, H = 6.4, D = 9;
  const add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g); };
  add(new THREE.BoxGeometry(w, 1.1, D), (xa + xb) / 2, H + 0.55, 0);
  add(new THREE.BoxGeometry(w, 0.35, D + 0.5), (xa + xb) / 2, H + 1.2, 0);
  for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) add(new THREE.BoxGeometry(w, 0.9, 0.25), (xa + xb) / 2, H + 1.8, z);
  for (const z of [-2.6, 2.6]) add(new THREE.BoxGeometry(1.1, H, 1.4), XM, H / 2, z);
  add(new THREE.BoxGeometry(1.8, 0.7, D - 1), XM, H - 0.35, 0);
  for (const x of [xa + 2.2, xb - 2.2]) add(new THREE.BoxGeometry(4.4, H + 0.2, D + 2), x, (H + 0.2) / 2 - 0.1, 0);
  return merge(parts);
}
// Stahlbogenbrücke über die ganze Straße (Bogen unter der Fahrbahn der Brücke, Pfosten, Verbände)
function archBridgeGeometry() {
  const parts = [], xa = L0 - 14, xb = R0 + 14, xc = (xa + xb) / 2, a = (xb - xa) / 2, Hc = 12.4, deckY = 13.4;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const arch = (x) => Hc * (1 - ((x - xc) / a) ** 2);
  for (const z of [-3.4, 3.4]) {
    for (let i = 0; i < 24; i++) {
      const x0 = xa + (i / 24) * 2 * a, x1 = xa + ((i + 1) / 24) * 2 * a;
      parts.push(beam(V(x0, arch(x0), z), V(x1, arch(x1), z), 1.3, 0.9));
    }
    for (let x = xa + 5; x < xb - 2; x += 5.3) parts.push(beam(V(x, arch(x), z), V(x, deckY - 0.7, z), 0.35));
  }
  for (let x = xa + 4; x < xb - 2; x += 10.6) parts.push(beam(V(x, arch(x), -3.4), V(x + 5.3, arch(x + 5.3), 3.4), 0.25));
  const deck = new THREE.BoxGeometry(xb - xa + 50, 1.2, 9); deck.translate(xc, deckY, 0); parts.push(deck);
  for (const z of [-4.3, 4.3]) { const r = new THREE.BoxGeometry(xb - xa + 50, 0.9, 0.18); r.translate(xc, deckY + 1.05, z); parts.push(r); }
  for (const x of [xa, xb]) { const f = new THREE.BoxGeometry(4, 3, 10); f.translate(x, 0.5, 0); parts.push(f); }
  return merge(parts);
}
function turbineTower() {
  const t = new THREE.CylinderGeometry(0.9, 2.1, 78, 10, 1); t.translate(0, 39, 0);
  const n = new THREE.BoxGeometry(2.6, 2.4, 7); n.translate(0, 78.6, 0.6);
  return merge([t, n]);
}
function turbineRotor() {
  const parts = [new THREE.SphereGeometry(1.2, 8, 6)];
  for (let i = 0; i < 3; i++) { const b = new THREE.BoxGeometry(1.4, 34, 0.35); b.translate(0, 18, 0); b.rotateZ((i / 3) * Math.PI * 2); parts.push(b); }
  return merge(parts);
}
// roter Gitterturm (Wahrzeichen in Tokyo Bay): vier Eckstiele, Ringe, Diagonalen, zwei Plattformen
function latticeTowerGeometry() {
  const parts = [], Ht = 210, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const half = (y) => 2 + 26 * Math.pow(1 - y / Ht, 1.8);
  const lv = 16;
  for (let i = 0; i < lv; i++) {
    const y0 = (i / lv) * Ht * 0.86, y1 = ((i + 1) / lv) * Ht * 0.86, a0 = half(y0), a1 = half(y1);
    const col = i % 2 ? [1, 0.98, 0.95] : [1, 0.24, 0.12];
    const c = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (let k = 0; k < 4; k++) {
      const [sx, sz] = c[k], [tx, tz] = c[(k + 1) % 4];
      parts.push(colorize(beam(V(sx * a0, y0, sz * a0), V(sx * a1, y1, sz * a1), 0.9), col));
      parts.push(colorize(beam(V(sx * a0, y0, sz * a0), V(tx * a1, y1, tz * a1), 0.35), col));
      parts.push(colorize(beam(V(tx * a0, y0, tz * a0), V(sx * a1, y1, sz * a1), 0.35), col));
      parts.push(colorize(beam(V(sx * a1, y1, sz * a1), V(tx * a1, y1, tz * a1), 0.45), col));
    }
  }
  for (const [y, w] of [[Ht * 0.36, 1.25], [Ht * 0.6, 1.1]]) { const b = new THREE.BoxGeometry(half(y) * 2 * w, 5, half(y) * 2 * w); b.translate(0, y, 0); parts.push(colorize(b, [1, 0.95, 0.9])); }
  parts.push(colorize(beam(V(0, Ht * 0.86, 0), V(0, Ht, 0), 1.2), [1, 0.3, 0.15]));
  return merge(parts);
}

// --- Bauteile je Welt ---
const KITS = {};

KITS.forest = (L) => {
  const F = L.profile.forest;
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f3226, roughness: 0.95 });
  const MAXT = L.quality === 'low' ? 700 : 1500;
  const spruce = [spruceGeometry(0.3), spruceGeometry(1.7)].map((g) => inst(g, treeMat, MAXT, { colors: true }));
  const leaf = [lowCrown(1), lowCrown(4)].map((g) => inst(g, treeMat, MAXT, { colors: true }));
  const trunk = inst(new THREE.CylinderGeometry(0.12, 0.2, 1, 6), trunkMat, MAXT * 2);
  const water = L.profile.water;
  return {
    meshes: [...spruce, ...leaf, trunk],
    place(ch, rnd, r0) {
      const dens = L.quality === 'low' ? 0.5 : 1;
      for (const s of [1, -1]) {
        const forest = noise1(r0 / F.forestM + (s > 0 ? 50 : 80));
        const nT = Math.round((forest > F.forestCut ? F.forestTrees : F.sparseTrees) * dens);
        for (let i = 0; i < nT; i++) {
          const r = r0 + rnd() * CHUNK;
          const d = (forest > F.forestCut ? 6 : 14) + Math.pow(rnd(), 2.1) * 160;
          const sc = 0.9 + rnd() * 1.3, kind = rnd() < F.conifer ? 0 : 1, v = rnd() < 0.5 ? 0 : 1, rot = rnd() * 6.28, hue = rnd();
          if (noise2(r / 45 + s * 13, d / 30) < 0.32) continue;            // Lichtungen
          if (L.blockedRight(s, r, d, 12)) continue;
          if (L.bridgeList.some((b) => Math.abs(r - b.r) < 18 && d < 14)) continue;
          const y = L.height(r, d, s);
          if (water && water.side === s && (y < water.y + 0.8 || L.lakeOpen(r) > 0.3)) continue;
          if (F.maxSlope && Math.abs(L.height(r, d + 3, s) - y) / 3 > F.maxSlope) continue;
          if (L.inDeck(r) && d < 6) continue;
          ch.forest.push({ r, x: sideX(s, d), y, sc, kind, v, rot, hue });
        }
      }
    },
    fill(chunks, base, T, c) {
      const n = { s0: 0, s1: 0, l0: 0, l1: 0, t: 0 }, st = F.spruceTint;
      for (const ch of chunks) for (const tr of ch.forest) {
        const z = base - tr.r, s = tr.sc;
        if (tr.kind === 0) {
          const m = spruce[tr.v], i = tr.v ? n.s1++ : n.s0++;
          if (i >= m.instanceMatrix.count) continue;
          T.position.set(tr.x, tr.y - 0.1, z); T.rotation.set(0, tr.rot, 0); T.scale.set(s * 1.5, s * (2.1 + tr.hue * 0.7), s * 1.5); T.updateMatrix();
          m.setMatrixAt(i, T.matrix);
          c.setRGB((0.85 + tr.hue * 0.3) * st[0], (0.9 + tr.hue * 0.2) * st[1], (0.85 + tr.hue * 0.2) * st[2]); m.setColorAt(i, c);
          const ti = n.t++;
          if (ti < trunk.instanceMatrix.count) { T.position.set(tr.x, tr.y + 0.9 * s, z); T.rotation.set(0, 0, 0); T.scale.set(s * 1.3, s * 2, s * 1.3); T.updateMatrix(); trunk.setMatrixAt(ti, T.matrix); }
        } else {
          const m = leaf[tr.v], i = tr.v ? n.l1++ : n.l0++;
          if (i >= m.instanceMatrix.count) continue;
          const hgt = 3.2 * s;
          T.position.set(tr.x, tr.y + hgt + 1.6 * s, z); T.rotation.set(0, tr.rot, 0); T.scale.set(s * 2.1, s * 2.3, s * 2.1); T.updateMatrix();
          m.setMatrixAt(i, T.matrix);
          const P = F.leafTints[Math.floor(tr.hue * F.leafTints.length) % F.leafTints.length];
          c.setRGB(P[0], P[1], P[2]); m.setColorAt(i, c);
          const ti = n.t++;
          if (ti < trunk.instanceMatrix.count) { T.position.set(tr.x, tr.y + hgt / 2, z); T.rotation.set(0, 0, 0); T.scale.set(s * 1.6, hgt, s * 1.6); T.updateMatrix(); trunk.setMatrixAt(ti, T.matrix); }
        }
      }
      spruce[0].count = Math.min(n.s0, MAXT); spruce[1].count = Math.min(n.s1, MAXT);
      leaf[0].count = Math.min(n.l0, MAXT); leaf[1].count = Math.min(n.l1, MAXT); trunk.count = Math.min(n.t, MAXT * 2);
    },
  };
};

KITS.median = (L) => {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const bush = inst(lowCrown(7), mat, 400, { colors: true });
  return {
    meshes: [bush],
    place(ch, rnd, r0) {
      if (rnd() < (L.profile.medianBush ?? 0.35)) {
        const n = 1 + Math.floor(rnd() * 3);
        for (let i = 0; i < n; i++) ch.median.push({ r: r0 + rnd() * CHUNK, x: XM + (rnd() - 0.5) * 0.8, sc: 0.35 + rnd() * 0.2 });
      }
    },
    fill(chunks, base, T, c) {
      let k = 0;
      for (const ch of chunks) for (const b of ch.median) {
        if (k >= 400) break;
        T.position.set(b.x, 0.35, base - b.r); T.rotation.set(0, b.r, 0); T.scale.set(b.sc * 1.3, b.sc, b.sc * 1.3); T.updateMatrix();
        bush.setMatrixAt(k, T.matrix); c.setRGB(0.95, 1, 0.9); bush.setColorAt(k++, c);
      }
      bush.count = k;
    },
  };
};

// gemeinsame Regel für Brücken quer über die Straße: selten, nicht an Ausfahrten, Mindestabstand
function placeBridge(L, ch, rnd, r0, chance, gap, kind) {
  const forced = L.forceBridge >= r0 && L.forceBridge < r0 + CHUNK;
  if (!(forced || rnd() < chance)) return;
  const r = forced ? L.forceBridge : r0 + 20 + rnd() * 20;
  const near = L.exitList.some((e) => r > e.rg - 1150 && r < e.rg + 500) || L.bridgeList.some((b) => Math.abs(b.r - r) < gap)
    || L.features.reserved.some(([a, b]) => r > a - 60 && r < b + 60) || L.galleryList.some((g) => r > g.a - 80 && r < g.b + 80);
  if (near && !forced) return;
  const b = { r, kind }; ch.bridges.push(b); L.bridgeList.push(b);
}

KITS.overpass = (L) => {
  const mat = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.85 });
  const m = inst(overpassGeometry(), mat, 8, { shadow: true, receive: true });
  return {
    meshes: [m], abut: 6.4,
    pre(ch, rnd, r0) { placeBridge(L, ch, rnd, r0, L.profile.bridgeChance, 700, 'overpass'); },
    fill(chunks, base, T) {
      let k = 0;
      for (const ch of chunks) for (const b of ch.bridges) if (b.kind === 'overpass' && k < 8) {
        T.position.set(0, 0, base - b.r); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix(); m.setMatrixAt(k++, T.matrix);
      }
      m.count = k;
    },
  };
};

KITS.archbridge = (L) => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x4d535a, roughness: 0.48, metalness: 0.55 });
  const m = inst(archBridgeGeometry(), mat, 6, { shadow: true, receive: true });
  return {
    meshes: [m],
    pre(ch, rnd, r0) { placeBridge(L, ch, rnd, r0, L.profile.bridgeChance, 900, 'arch'); },
    fill(chunks, base, T) {
      let k = 0;
      for (const ch of chunks) for (const b of ch.bridges) if (b.kind === 'arch' && k < 6) {
        T.position.set(0, 0, base - b.r); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix(); m.setMatrixAt(k++, T.matrix);
      }
      m.count = k;
    },
  };
};

KITS.turbines = (L) => {
  const white = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.55 });
  const tower = inst(turbineTower(), white, 24), rotor = inst(turbineRotor(), white, 24);
  const list = [];
  let ang = 0;
  return {
    meshes: [tower, rotor],
    place(ch, rnd, r0) {
      if (rnd() < L.profile.turbineChance) {
        const s = rnd() < 0.5 ? 1 : -1, d = 55 + rnd() * 95;
        ch.turbines.push({ r: r0 + rnd() * CHUNK, x: sideX(s, d), d, s, phase: rnd() * 6.28, rot: (rnd() - 0.5) * 0.6 });
      }
    },
    fill(chunks, base, T) {
      list.length = 0;
      let k = 0;
      for (const ch of chunks) for (const tb of ch.turbines) {
        if (k >= 24) break;
        const y = L.height(tb.r, tb.d, tb.s);
        T.position.set(tb.x, y - 0.5, base - tb.r); T.rotation.set(0, tb.rot, 0); T.scale.set(1, 1, 1); T.updateMatrix();
        tower.setMatrixAt(k, T.matrix);
        list.push({ i: k++, x: tb.x, y: y + 78.6, z: base - tb.r - 3.6, rot: tb.rot, phase: tb.phase });
      }
      tower.count = rotor.count = k;
    },
    update(dt, rP, cam, T) {
      ang += dt * 1.1;
      for (const t of list) { T.position.set(t.x, t.y, t.z); T.rotation.set(0, t.rot, ang + t.phase); T.scale.set(1, 1, 1); T.updateMatrix(); rotor.setMatrixAt(t.i, T.matrix); }
      if (list.length) rotor.instanceMatrix.needsUpdate = true;
    },
  };
};

// Hochstraße / Viadukt: Fahrbahnplatte unter beiden Richtungsfahrbahnen, Pfeiler mit Querriegel bis zum Grund
KITS.deck = (L) => {
  const D = L.profile.deck;
  const mat = new THREE.MeshStandardMaterial({ color: D.slab, roughness: 0.86 });
  const w = R0 - L0 + 0.8, cx = (R0 + L0) / 2;
  const slabG = new THREE.BoxGeometry(w, 2.1, 10.04); slabG.translate(cx, -1.32, 0);
  const lip = new THREE.BoxGeometry(0.35, 0.9, 10.04); lip.translate(R0 + 0.4, -0.2, 0);
  const lip2 = new THREE.BoxGeometry(0.35, 0.9, 10.04); lip2.translate(L0 - 0.4, -0.2, 0);
  const slab = inst(merge([slabG, lip, lip2]), mat, 80, { receive: true });
  const pierG = new THREE.BoxGeometry(2, 1, 2.6); pierG.translate(0, -0.5, 0);
  const pier = inst(pierG, mat, 80);
  const capG = new THREE.BoxGeometry(w - 4, 1.8, 3); capG.translate(cx, -3.3, 0);
  const cap = inst(capG, mat, 40);
  return {
    meshes: [slab, pier, cap],
    place(ch, rnd, r0) {
      for (let r = Math.ceil(r0 / 10) * 10; r < r0 + CHUNK; r += 10) if (L.inDeck(r + 5)) ch.deck.push(r + 5);
      for (let r = Math.ceil(r0 / D.pillarEvery) * D.pillarEvery; r < r0 + CHUNK; r += D.pillarEvery) {
        const dR = -L.height(r, 0.5, 1) + 1.5, dL = -L.height(r, 0.5, -1) + 1.5;
        if (Math.max(dR, dL) > 6.5) ch.piers.push({ r, dR, dL });
      }
    },
    fill(chunks, base, T) {
      let a = 0, b = 0, c2 = 0;
      T.rotation.set(0, 0, 0);
      for (const ch of chunks) {
        for (const r of ch.deck) { if (a >= 80) break; T.position.set(0, 0, base - r); T.scale.set(1, 1, 1); T.updateMatrix(); slab.setMatrixAt(a++, T.matrix); }
        for (const p of ch.piers) {
          if (c2 >= 40) break;
          T.position.set(0, 0, base - p.r); T.scale.set(1, 1, 1); T.updateMatrix(); cap.setMatrixAt(c2++, T.matrix);
          for (const [x, dep] of [[X_OUR, p.dR], [X_OPP, p.dL]]) { T.position.set(x, -4, base - p.r); T.scale.set(1, Math.max(0.5, dep - 4), 1); T.updateMatrix(); pier.setMatrixAt(b++, T.matrix); }
        }
      }
      slab.count = a; pier.count = b; cap.count = c2;
    },
  };
};

// Lawinengalerie: Dach über beiden Fahrbahnen, Bergseite geschlossen, Talseite mit Stützen
KITS.gallery = (L) => {
  const mat = new THREE.MeshStandardMaterial({ color: 0xa7a39b, roughness: 0.88 });
  const parts = [];
  const roof = new THREE.BoxGeometry(R0 + 1.8 - (L0 - 1.4), 0.9, 10.04); roof.translate((R0 + 1.8 + L0 - 1.4) / 2, 7.05, 0); parts.push(roof);
  const wall = new THREE.BoxGeometry(0.9, 7.8, 10.04); wall.translate(R0 + 1.35, 3.2, 0); parts.push(wall);
  const colG = new THREE.BoxGeometry(0.9, 6.6, 1.1); colG.translate(L0 - 0.9, 3.3, 0); parts.push(colG);
  const lint = new THREE.BoxGeometry(0.9, 0.7, 10.04); lint.translate(L0 - 0.9, 6.3, 0); parts.push(lint);
  const m = inst(merge(parts), mat, 40, { shadow: true, receive: true });
  return {
    meshes: [m],
    pre(ch, rnd, r0) {
      if (rnd() < 0.07) {
        const a = r0 + rnd() * 30, b = a + 70 + rnd() * 100;
        const clash = L.galleryList.some((g) => a < g.b + 1300 && b > g.a - 1300) || L.exitList.some((e) => b > e.rg - 1200 && a < e.rg + 520)
          || L.bridgeList.some((x) => x.r > a - 80 && x.r < b + 80) || L.features.reserved.some(([p, q]) => a < q + 80 && b > p - 80);
        if (!clash && L.height(a, 14, 1) > 6 && !L.inDeck(a) && !L.inDeck(b)) L.galleryList.push({ a, b });
      }
    },
    place(ch, rnd, r0) {
      for (const g of L.galleryList) for (let r = Math.max(g.a, r0); r < Math.min(g.b, r0 + CHUNK); r += 10) ch.gallery.push(r + 5);
    },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const r of ch.gallery) { if (k >= 40) break; T.position.set(0, 0, base - r); T.updateMatrix(); m.setMatrixAt(k++, T.matrix); }
      m.count = k;
    },
  };
};

KITS.water = (L) => {
  const W = L.profile.water;
  const mat = new THREE.MeshStandardMaterial({ color: W.color, roughness: 0.1, metalness: 0.25, envMapIntensity: 1.3 });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), mat);
  plane.position.y = W.y; plane.receiveShadow = true;
  return {
    extras: [plane],
    update(dt, rP, cam) { plane.position.x = W.side < 0 ? -300 : 300; plane.position.z = (cam ? cam.position.z : 0) - 300; },   // reicht unter die Hochstraße (Talquerung über den See)
  };
};

// Bürotürme mit Fensterraster; Fenster leuchten nachts, einzelne Dachkanten mit dezentem Neonband
KITS.buildings = (L) => {
  const { map, em } = facadeTextures(5);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.5, metalness: 0.35 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 p = position * sc;
        vec2 w = abs(normal.x) > 0.5 ? vec2(p.z, p.y) : vec2(p.x, p.y);
        vec2 q = w / vec2(28.0, 115.2);
        #ifdef USE_INSTANCING_COLOR
          q += vec2(fract(instanceColor.r * 91.7 + instanceColor.b * 13.1), floor(fract(instanceColor.g * 57.3) * 32.0) / 32.0);
        #endif
        if (abs(normal.y) > 0.5) q = vec2(0.5, 0.999);
        vMapUv = q; vEmissiveMapUv = q;
      }`);
  };
  mat.customProgramCacheKey = () => 'facade1';
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const MAX = L.quality === 'low' ? 160 : 300;
  const b = inst(geo, mat, MAX, { colors: true });
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const neon = inst(new THREE.BoxGeometry(1, 1, 1), neonMat, 120, { colors: true });
  const gy = L.profile.terrain.groundY ?? 0;
  return {
    meshes: [b, neon], mat,
    place(ch, rnd, r0) {
      const n = L.quality === 'low' ? 4 : 7;
      for (const s of [1, -1]) for (let i = 0; i < n; i++) {
        const d = 9 + Math.pow(rnd(), 1.25) * 270, r = r0 + rnd() * CHUNK;
        const w = 12 + rnd() * 20, dep = 12 + rnd() * 22, h = (16 + Math.pow(rnd(), 1.6) * 95) * (0.55 + 0.9 * sstep(10, 200, d));
        const hue = rnd(), neonK = rnd();
        if (s < 0 && L.bayAt(r) > 0.3 && d > 18) continue;
        if (L.blockedRight(s, r, d, 14)) continue;
        if (L.bridgeList.some((x) => Math.abs(r - x.r) < 14 && d < 30)) continue;
        ch.buildings.push({ x: sideX(s, d + w / 2), r, w, dep, h, hue, neon: neonK < 0.28 ? (neonK < 0.14 ? 1 : 2) : 0 });
      }
    },
    fill(chunks, base, T, c) {
      let k = 0, nk = 0;
      T.rotation.set(0, 0, 0);
      for (const ch of chunks) for (const q of ch.buildings) {
        if (k >= MAX) break;
        T.position.set(q.x, gy - 0.5, base - q.r); T.scale.set(q.w, q.h + 0.5, q.dep); T.updateMatrix();
        b.setMatrixAt(k, T.matrix); c.setRGB(0.78 + q.hue * 0.35, 0.8 + q.hue * 0.28, 0.86 + q.hue * 0.22); b.setColorAt(k++, c);
        if (q.neon && nk < 120) {
          T.position.set(q.x, gy + q.h - 1.4, base - q.r); T.scale.set(q.w + 0.3, 0.5, q.dep + 0.3); T.updateMatrix();
          neon.setMatrixAt(nk, T.matrix);
          if (q.neon === 1) c.setRGB(1.0, 0.3, 0.62); else c.setRGB(0.35, 0.85, 1.0);
          neon.setColorAt(nk++, c);
        }
      }
      b.count = k; neon.count = nk;
    },
    atmo(a) { mat.emissiveIntensity = 0.25 + 1.0 * Math.min(1, (a.night || 0) * 1.3); },
  };
};

// Schallschutzwände (Glas mit Rahmen) abschnittsweise auf beiden Außenseiten
KITS.barrier = (L) => {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x6a7079, roughness: 0.5, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false });
  const fp = [];
  const post = new THREE.BoxGeometry(0.22, 3.4, 0.22); post.translate(0, 1.7, -4); fp.push(post);
  const top = new THREE.BoxGeometry(0.2, 0.2, 8.02); top.translate(0, 3.35, 0); fp.push(top);
  const low = new THREE.BoxGeometry(0.25, 0.9, 8.02); low.translate(0, 0.45, 0); fp.push(low);
  const frame = inst(merge(fp), frameMat, 240);
  const glassG = new THREE.PlaneGeometry(8, 2.4); glassG.rotateY(Math.PI / 2); glassG.translate(0, 2.1, 0);
  const glass = inst(glassG, glassMat, 240);
  glass.renderOrder = 2;
  return {
    meshes: [frame, glass],
    place(ch, rnd, r0) {
      for (const s of [1, -1]) for (let r = Math.ceil(r0 / 8) * 8; r < r0 + CHUNK; r += 8) {
        if (noise1(r / 420 + (s > 0 ? 5 : 11)) < 0.46) continue;
        if (L.blockedRight(s, r, 1, 4)) continue;
        if (L.bridgeList.some((b) => Math.abs(r - b.r) < 10)) continue;
        ch.barrier.push({ r: r + 4, x: s > 0 ? RAIL_R + 0.5 : LEFT_OUT - 0.35 });
      }
    },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const p of ch.barrier) { if (k >= 240) break; T.position.set(p.x, 0, base - p.r); T.updateMatrix(); frame.setMatrixAt(k, T.matrix); glass.setMatrixAt(k++, T.matrix); }
      frame.count = glass.count = k;
    },
  };
};

// Straßenlaternen mit Lichtfleck auf der Fahrbahn (nachts), rechts und/oder im Mittelstreifen
KITS.lamps = (L) => {
  const Lp = L.profile.lamps, H = Lp.height;
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a5e66, roughness: 0.45, metalness: 0.6 });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rightParts = [new THREE.CylinderGeometry(0.11, 0.17, H, 8)];
  rightParts[0].translate(0, H / 2, 0);
  if (Lp.curved) { let px = 0, py = H; for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2, nx = -Math.sin(a) * 2.6, ny = H + (1 - Math.cos(a)) * -0.2 + Math.sin(a) * 0.9; rightParts.push(beam(V(px, py, 0), V(nx, ny, 0), 0.12)); px = nx; py = ny; } }
  else rightParts.push(beam(V(0, H - 0.1, 0), V(-2.6, H + 0.3, 0), 0.12));
  const midParts = [new THREE.CylinderGeometry(0.12, 0.18, H, 8)];
  midParts[0].translate(0, H / 2, 0);
  midParts.push(beam(V(0, H - 0.1, 0), V(2.4, H + 0.3, 0), 0.12), beam(V(0, H - 0.1, 0), V(-2.4, H + 0.3, 0), 0.12));
  const poleR = inst(merge(rightParts), metal, 40), poleM = inst(merge(midParts), metal, 40);
  const headMat = new THREE.MeshBasicMaterial({ color: Lp.color });
  const head = inst(new THREE.BoxGeometry(0.9, 0.22, 0.42), headMat, 80);
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTexture(), color: Lp.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const pool = inst(new THREE.PlaneGeometry(9, 15).rotateX(-Math.PI / 2), poolMat, 80);
  pool.renderOrder = 1;
  const base = new THREE.Color(Lp.color);
  const both = Lp.x === 'both';
  return {
    meshes: [poleR, poleM, head, pool],
    place(ch, rnd, r0) {
      for (let r = Math.ceil(r0 / Lp.every) * Lp.every; r < r0 + CHUNK; r += Lp.every) {
        if (!L.blockedRight(1, r, 1, 4) && !L.bridgeList.some((b) => Math.abs(r - b.r) < 12)) ch.lamps.push({ r, m: 0 });
        if (both) ch.lamps.push({ r: r + Lp.every / 2, m: 1 });
      }
    },
    fill(chunks, base2, T) {
      let a = 0, b = 0, h = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const l of ch.lamps) {
        const z = base2 - l.r;
        if (!l.m) {
          if (a >= 40) continue;
          const x = RAIL_R + 0.75;
          T.position.set(x, 0, z); T.updateMatrix(); poleR.setMatrixAt(a++, T.matrix);
          T.position.set(x - 2.6, H + (Lp.curved ? 0.62 : 0.22), z); T.updateMatrix(); head.setMatrixAt(h, T.matrix);
          T.position.set(x - 3.4, 0.035, z + 1); T.updateMatrix(); pool.setMatrixAt(h++, T.matrix);
        } else {
          if (b >= 40) continue;
          T.position.set(XM, 0, z); T.updateMatrix(); poleM.setMatrixAt(b++, T.matrix);
          for (const sx of [1, -1]) {
            T.position.set(XM + sx * 2.4, H + 0.22, z); T.updateMatrix(); head.setMatrixAt(h, T.matrix);
            T.position.set(XM + sx * 3.4, 0.035, z + 1); T.updateMatrix(); pool.setMatrixAt(h++, T.matrix);
          }
        }
      }
      poleR.count = a; poleM.count = b; head.count = pool.count = h;
    },
    atmo(a) {
      const n = Math.min(1, Math.max(0, ((a.night || 0) - 0.15) / 0.55));
      headMat.color.copy(base).multiplyScalar(0.25 + n * 1.6);
      poolMat.opacity = Lp.pool * n * 0.5;
      poolMat.visible = n > 0.02;
    },
  };
};

// Hochstraße quer über die Autobahn (Tokyo): Platte mit Brüstung und Lichtpunkten, Stützen bis zum Grund
KITS.crossing = (L) => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x777a80, roughness: 0.8 });
  const gy = L.profile.terrain.groundY ?? 0, Y = 11;
  const parts = [];
  const deck = new THREE.BoxGeometry(170, 1.8, 13); deck.translate(-10, Y + 0.9, 0); parts.push(deck);
  for (const z of [-6.3, 6.3]) { const p = new THREE.BoxGeometry(170, 1.2, 0.35); p.translate(-10, Y + 2.3, z); parts.push(p); }
  for (const x of [R0 + 5, L0 - 5]) { const c = new THREE.BoxGeometry(2.4, Y - gy, 3); c.translate(x, (Y + gy) / 2, 0); parts.push(c); }
  const mc = new THREE.BoxGeometry(1.1, Y, 2); mc.translate(XM, Y / 2, 0); parts.push(mc);
  const m = inst(merge(parts), mat, 6, { shadow: true, receive: true });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const lg = [];
  for (let x = -90; x <= 70; x += 7) for (const z of [-6.5, 6.5]) { const b = new THREE.BoxGeometry(0.5, 0.25, 0.12); b.translate(x, Y + 2.95, z); lg.push(b); }
  const lights = inst(merge(lg), lightMat, 6);
  return {
    meshes: [m, lights],
    pre(ch, rnd, r0) { placeBridge(L, ch, rnd, r0, 0.14, 560, 'crossing'); },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const b of ch.bridges) if (b.kind === 'crossing' && k < 6) { T.position.set(0, 0, base - b.r); T.updateMatrix(); m.setMatrixAt(k, T.matrix); lights.setMatrixAt(k++, T.matrix); }
      m.count = lights.count = k;
    },
  };
};

// Wahrzeichen in großem Abstand (roter Gitterturm)
KITS.tower = (L) => {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  mat.color.setScalar(0.85);
  const m = inst(latticeTowerGeometry(), mat, 2);
  const gy = L.profile.terrain.groundY ?? 0;
  return {
    meshes: [m],
    place(ch, rnd, r0) {
      if (rnd() < 0.05 && !L.marks.some((q) => Math.abs(q.r - r0) < 2600)) {
        const s = rnd() < 0.6 ? 1 : -1, q = { r: r0 + rnd() * CHUNK, x: sideX(s, 70 + rnd() * 50), kind: 'tower' };
        L.marks.push(q); ch.tower.push(q);
      }
    },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0.4, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const q of ch.tower) if (k < 2) { T.position.set(q.x, gy, base - q.r); T.updateMatrix(); m.setMatrixAt(k++, T.matrix); }
      m.count = k;
    },
  };
};

// Hafen- und Stadtlichter als Lichtpunkte
KITS.citylights = (L) => {
  const MAX = 1400;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  geo.setDrawRange(0, 0);
  const mat = new THREE.PointsMaterial({ size: 2.4, map: dotTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const gy = L.profile.terrain.groundY ?? 0;
  const COLS3 = [[1, 0.82, 0.55], [0.85, 0.92, 1], [1, 0.35, 0.3], [1, 0.7, 0.4]];
  return {
    meshes: [pts],
    place(ch, rnd, r0) {
      for (let i = 0; i < 70; i++) {
        const s = rnd() < 0.7 ? -1 : 1, d = 25 + Math.pow(rnd(), 0.8) * 300, r = r0 + rnd() * CHUNK, k = rnd(), hy = rnd();
        const bay = s < 0 ? L.bayAt(r) : 0;
        ch.citylights.push({ x: sideX(s, d), y: gy + 0.6 + (bay > 0.3 ? -1.4 : hy * 3), r, c: COLS3[Math.floor(k * 4) % 4] });
      }
    },
    fill(chunks, base) {
      const p = geo.attributes.position, c = geo.attributes.color;
      let n = 0;
      for (const ch of chunks) for (const q of ch.citylights) { if (n >= MAX) break; p.setXYZ(n, q.x, q.y, base - q.r); c.setXYZ(n, ...q.c); n++; }
      geo.setDrawRange(0, n); p.needsUpdate = c.needsUpdate = true;
    },
  };
};

KITS.palms = (L) => {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const ms = [palmGeometry(1.3), palmGeometry(4.1)].map((g) => inst(g, mat, 160, { colors: true, shadow: true }));
  return {
    meshes: ms,
    place(ch, rnd, r0) {
      for (const s of [1, -1]) {
        if (noise1(r0 / 520 + (s > 0 ? 7 : 19)) > 0.6) {          // gepflanzte Reihe am Rand
          for (let r = Math.ceil(r0 / 22) * 22; r < r0 + CHUNK; r += 22) {
            if (L.blockedRight(s, r, 6, 6)) continue;
            ch.palms.push({ r, x: sideX(s, 5.5), y: L.height(r, 5.5, s), sc: 0.9 + rnd() * 0.25, rot: rnd() * 6.28, v: rnd() < 0.5 ? 0 : 1, hue: rnd() });
          }
        }
        if (rnd() < 0.35) {                                           // einzelne Palme in den Dünen
          const r = r0 + rnd() * CHUNK, d = 14 + rnd() * 90;
          if (!L.blockedRight(s, r, d, 10)) ch.palms.push({ r, x: sideX(s, d), y: L.height(r, d, s), sc: 0.8 + rnd() * 0.5, rot: rnd() * 6.28, v: rnd() < 0.5 ? 0 : 1, hue: rnd() });
        }
      }
    },
    fill(chunks, base, T, c) {
      const n = [0, 0];
      for (const ch of chunks) for (const p of ch.palms) {
        const m = ms[p.v], i = n[p.v]++;
        if (i >= 160) continue;
        T.position.set(p.x, p.y - 0.2, base - p.r); T.rotation.set(0, p.rot, 0); T.scale.setScalar(p.sc); T.updateMatrix();
        m.setMatrixAt(i, T.matrix); c.setRGB(0.9 + p.hue * 0.2, 0.92 + p.hue * 0.15, 0.85 + p.hue * 0.1); m.setColorAt(i, c);
      }
      ms[0].count = Math.min(n[0], 160); ms[1].count = Math.min(n[1], 160);
    },
  };
};

KITS.shrubs = (L) => {
  const S = L.profile.shrubs;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const g = lowCrown(11); g.scale(1, 0.6, 1);
  const MAX = L.quality === 'low' ? 300 : 600;
  const m = inst(g, mat, MAX, { colors: true });
  const water = L.profile.water;
  return {
    meshes: [m],
    place(ch, rnd, r0) {
      const n = Math.round(S.perChunk * (L.quality === 'low' ? 0.6 : 1));
      for (const s of [1, -1]) for (let i = 0; i < n; i++) {
        const r = r0 + rnd() * CHUNK, d = 3.5 + Math.pow(rnd(), 1.7) * 190, sc = 0.45 + rnd() * 0.9, hue = rnd();
        if (L.blockedRight(s, r, d, 6)) continue;
        const y = L.height(r, d, s);
        if (Math.abs(L.height(r, d + 2, s) - y) / 2 > 0.7) continue;
        if (water && water.side === s && y < water.y + 0.5) continue;
        ch.shrubs.push({ r, x: sideX(s, d), y, sc, hue });
      }
    },
    fill(chunks, base, T, c) {
      let k = 0;
      for (const ch of chunks) for (const p of ch.shrubs) {
        if (k >= MAX) break;
        T.position.set(p.x, p.y + 0.25 * p.sc, base - p.r); T.rotation.set(0, p.r, 0); T.scale.set(p.sc * 1.2, p.sc, p.sc * 1.2); T.updateMatrix();
        m.setMatrixAt(k, T.matrix);
        const t = S.tints[Math.floor(p.hue * S.tints.length) % S.tints.length];
        c.setRGB(t[0] * 1.6, t[1] * 1.6, t[2] * 1.6); m.setColorAt(k++, c);
      }
      m.count = k;
    },
  };
};

// Tafel- und Zeugenberge aus Sandstein (Schichten über den Felsshader)
KITS.mesas = (L) => {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  patchRock(mat, { ...L.profile.rock, from: 0.12, to: 0.32 });
  const ms = [mesaGeometry(3), mesaGeometry(8, true)].map((g) => inst(g, mat, 24));
  return {
    meshes: ms,
    place(ch, rnd, r0) {
      for (const s of [1, -1]) if (rnd() < 0.34) {
        const butte = rnd() < 0.45, R = butte ? 8 + rnd() * 9 : 18 + rnd() * 30, d = R + (butte ? 22 : 40) + rnd() * 110, r = r0 + rnd() * CHUNK;
        const Hh = butte ? 40 + rnd() * 40 : 28 + rnd() * 50;
        if (L.blockedRight(s, r, d - R, 20) || L.bridgeList.some((b) => Math.abs(r - b.r) < R + 30)) continue;
        ch.mesas.push({ r, x: sideX(s, d), y: L.height(r, d, s) - 3, R, H: Hh, v: butte ? 1 : 0, rot: rnd() * 6.28 });
      }
    },
    fill(chunks, base, T) {
      const n = [0, 0];
      for (const ch of chunks) for (const q of ch.mesas) {
        const i = n[q.v]++;
        if (i >= 24) continue;
        T.position.set(q.x, q.y, base - q.r); T.rotation.set(0, q.rot, 0); T.scale.set(q.R, q.H, q.R); T.updateMatrix();
        ms[q.v].setMatrixAt(i, T.matrix);
      }
      ms[0].count = Math.min(n[0], 24); ms[1].count = Math.min(n[1], 24);
    },
  };
};

const PRE_ORDER = ['overpass', 'archbridge', 'crossing', 'gallery'];

export class Landscape {
  constructor(scene, features, opts = {}) {
    this.scene = scene; this.features = features;
    this.quality = opts.quality || 'high';
    this.aniso = opts.aniso || 4;
    this.group = new THREE.Group();            // alle Instanzen relativ zu base
    this.chunkGroup = new THREE.Group();       // Geländestücke (eigene Position)
    scene.add(this.group, this.chunkGroup);
    this.chunks = new Map();
    this.base = 0; this.dirty = true;
    this.tmp = new THREE.Object3D();
    this.col = new THREE.Color();
    this.bridgeList = []; this.galleryList = []; this.marks = [];
    this.kits = []; this.shade = 0; this.t = 0;
    this.lastAtmo = null;
    this.setWorld(opts.world || WORLDS.autobahn);
  }

  /** Welt wechseln: alte Bauteile freigeben, neue erzeugen (nur vor einer Fahrt aufrufen) */
  /** Grafikdetails umschalten (Einstellungen): Deko neu aufbauen, nur im Startbildschirm aufrufen */
  setQuality(q) {
    q = q === 'low' ? 'low' : 'high';
    if (q === this.quality) return false;
    this.quality = q;
    const P = this.profile; this.profile = null;
    if (P) this.setWorld(P);
    return true;
  }
  setWorld(P) {
    if (typeof P === 'string') P = worldById(P);
    if (this.profile === P) return;
    this.clearWorld();
    this.profile = P;
    const tex = P.groundTex === 'grass' ? grassTexture(512, this.aniso) : plainGroundTexture(512);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    this.groundMat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.96 });
    if (P.rock) patchRock(this.groundMat, P.rock, P.groundTex === 'grass' ? 0.33 : 0.66);
    this.kits = P.kits.map((name) => {
      const kit = KITS[name](this);
      kit.name = name;
      for (const m of kit.meshes || []) this.group.add(m);
      for (const e of kit.extras || []) this.scene.add(e);
      return kit;
    });
    this.kits.sort((a, b) => (PRE_ORDER.indexOf(b.name) >= 0) - (PRE_ORDER.indexOf(a.name) >= 0));
    this.abut = this.kits.find((k) => k.abut)?.abut || 0;
    this.buildHorizon();
    this.reset();
    if (this.lastAtmo) this.setAtmosphere(this.lastAtmo);
  }

  clearWorld() {
    for (const ch of this.chunks.values()) if (ch.mesh) { this.chunkGroup.remove(ch.mesh); ch.mesh.geometry.dispose(); }
    this.chunks.clear();
    for (const k of this.kits) {
      for (const m of k.meshes || []) { this.group.remove(m); disposeObj(m); }
      for (const e of k.extras || []) { this.scene.remove(e); disposeObj(e); }
    }
    this.kits = [];
    if (this.groundMat) { this.groundMat.map?.dispose(); this.groundMat.dispose(); this.groundMat = null; }
    if (this.horizon) { this.scene.remove(this.horizon); disposeObj(this.horizon); this.horizon = null; }
  }

  // --- Gelände ---
  get exitList() { return this.ex || (this.ex = this.features.exits.concat(Number.isFinite(this.features.nextExitR) ? [{ rg: this.features.nextExitR }] : [])); }
  /** rechts neben Ausfahrtsrampen frei halten (Abstand margin hinter der Rampe) */
  blockedRight(s, r, d, margin) {
    if (s < 0) return false;
    return this.exitList.some((e) => r > e.rg - 120 && r < e.rg + 460 && d < rampX(e, Math.min(r, e.rg + 460)) - RAIL_R + margin);
  }
  bayAt(r) { return this.profile.terrain.type === 'city' ? sstep(0.45, 0.55, noise1(r / this.profile.terrain.bayM + 2)) : 0; }
  inDeck(r) {
    const D = this.profile.deck;
    if (!D) return false;
    if (D.always) return true;
    return Math.min(this.height(r, 0.3, 1), this.height(r, 0.3, -1)) < -0.3;
  }

  height(r, d, s) {
    const T = this.profile.terrain;
    let h;
    switch (T.type) {
      case 'alpine': h = this.hAlpine(r, d, s, T); break;
      case 'city': h = T.groundY - (s < 0 ? this.bayAt(r) * 2.5 * sstep(18, 34, d) : 0); break;
      case 'dunes': h = this.hDunes(r, d, s, T); break;
      case 'canyon': h = this.hCanyon(r, d, s, T); break;
      default: h = this.hRolling(r, d, s, T);
    }
    // Ausfahrten rechts frei und auf Fahrbahnhöhe halten
    if (s > 0) for (const e of this.exitList) {
      if (r > e.rg - 90 && r < e.rg + 460) {
        const xr = rampX(e, Math.min(r, e.rg + 460)) - RAIL_R;
        h *= sstep(xr + 6, xr + 22, d);
      }
    }
    // Widerlager der Überführungen
    if (this.abut) for (const b of this.bridgeList) {
      const dz = Math.abs(r - b.r);
      if (dz < 40) h = Math.max(h, this.abut * (1 - sstep(8, 40, dz)) * sstep(2, 8, d));
    }
    return h;
  }
  hRolling(r, d, s, P) {
    const k = noise1(r / P.sectionM + (s > 0 ? 3.1 : 17.7));
    const cut = sstep(0.55, 0.75, k), fill = 1 - sstep(0.2, 0.38, k);
    let h = -0.35 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 4.4, d));
    h += cut * P.cutH * sstep(3, 26, d) * (0.75 + noise1(r / 90 + s * 5) * 0.5);
    h -= fill * P.fillH * sstep(3, 14, d);
    h += P.hillH * sstep(40, 200, d) * (noise2(r / 520 + s * 9, d / 160) - 0.35);
    return h;
  }
  hAlpine(r, d, s, T) {
    let h = -0.35 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 4.4, d));
    if (s > 0) {
      h += T.cutH * sstep(3, 11, d) * (0.6 + 0.7 * noise1(r / 150 + 5)) + d * 0.24;
      h += T.hillH * sstep(40, 260, d) * noise2(r / 600 + 3, d / 180);
    } else {
      const k = noise1(r / T.lakeM + 41);
      const open = sstep(0.52, 0.66, k), gaps = sstep(0.34, 0.5, k) * (1 - open);
      let wall = T.cutH * 0.8 * sstep(3, 16, d) * (0.65 + 0.6 * noise1(r / 120 + 9)) + d * 0.12;
      wall *= 1 - gaps * (1 - sstep(0.3, 0.62, noise1(r / 34 + 3))) * sstep(8, 20, d);
      const lake = -26 * sstep(4, 24, d) + 70 * sstep(200, 320, d) * (0.4 + noise2(r / 700, 3.3));
      h += wall + (lake - wall) * open;
    }
    const v = sstep(0.7, 0.8, noise1(r / T.valleyM + 71));
    if (v > 0) h += (-44 + d * 0.14 + 8 * noise2(r / 90, d / 40 + s) - h) * v;
    return h;
  }
  lakeOpen(r) { const T = this.profile.terrain; return T.type === 'alpine' ? sstep(0.52, 0.66, noise1(r / T.lakeM + 41)) : 0; }
  hDunes(r, d, s, T) {
    if (d < 2.5) return -0.04 * d;
    const q = noise2(r / 210 + s * 7.3, d / 85 + s);
    const ridge = 1 - Math.abs(2 * q - 1);
    const big = T.duneH * Math.pow(ridge, 1.6) * sstep(6, 40, d) * (0.45 + noise1(r / T.sectionM + s * 4));
    return big + 3 * noise2(r / 60 + s, d / 30) * sstep(3, 12, d) - 0.1;
  }
  canyonWall(r, s) { const T = this.profile.terrain; return sstep(0.56, 0.66, noise1(r / T.sectionM + (s > 0 ? 13 : 29))); }
  hCanyon(r, d, s, T) {
    const wall = this.canyonWall(r, s);
    const wh = T.wallH * (0.75 + 0.5 * noise1(r / 80 + s * 3));
    let h = wall * wh * sstep(4.6, 9.5, d) * (1 + 0.6 * sstep(20, 90, d))
      + (1 - wall) * (1.5 * noise2(r / 70 + s, d / 40) + 6 * sstep(60, 250, d) * noise2(r / 400 + s * 2, d / 120));
    const drop = sstep(0.68, 0.76, noise1(r / T.dropM + (s > 0 ? 51 : 63))) * (1 - wall);
    h -= drop * 58 * sstep(22, 42, d) * (1 - sstep(150, 230, d));
    h -= 0.3 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 4.4, d));
    return h;
  }

  groundColor(r, d, s, y, out) {
    const P = this.profile, tint = P.ground, type = P.terrain.type;
    const fn = noise2(r / 140 + s * 4, d / 70);
    const field = sstep(0.58, 0.62, fn) * sstep(30, 45, d);
    const band = ((Math.floor((r + s * 1000) / 37) % 3) + 3) % 3;
    const fc = P.fields[band];
    let v = 0.82 + noise2(r / 33, d / 21 + s) * 0.3;
    if (type === 'dunes') v *= 0.84 + 0.3 * sstep(-1, P.terrain.duneH * 0.7, y);
    let rr = (tint[0] * (1 - field) + fc[0] * field) * v, gg = (tint[1] * (1 - field) + fc[1] * field) * v, bb = (tint[2] * (1 - field) + fc[2] * field) * v;
    const path = (1 - sstep(0.6, 1.6, Math.abs(((r + s * 211) % 330) - 165))) * sstep(25, 32, d) * P.paths;
    rr += (P.path[0] - rr) * path; gg += (P.path[1] - gg) * path; bb += (P.path[2] - bb) * path;
    if (P.groundTex === 'grass' && d < 4.5) { const dd = 1 - sstep(0.5, 4.5, d); rr *= 1 - dd * 0.25; gg *= 1 - dd * 0.15; }
    if (type === 'dunes' && d < 3.5) { const k = 1 - sstep(1.5, 3.5, d); rr += (1.18 - rr) * k; gg += (0.98 - gg) * k; bb += (0.78 - bb) * k; }
    if (type === 'canyon' && d < 4) { const k = (1 - sstep(1, 4, d)) * 0.5; rr += (0.95 - rr) * k; gg += (0.72 - gg) * k; bb += (0.56 - bb) * k; }
    out[0] = rr; out[1] = gg; out[2] = bb;
  }

  buildChunk(c) {
    const P = this.profile, r0 = c * CHUNK;
    const ch = { c, mesh: null, bridges: [] };
    for (const k of this.kits) ch[k.name] = [];
    ch.forest = ch.forest || []; ch.median = ch.median || []; ch.turbines = ch.turbines || [];
    ch.deck = []; ch.piers = [];
    const rng = (k) => rngFor(c * 31 + P.seed + k * 1009);
    this.kits.forEach((k, i) => k.pre?.(ch, rng(i + 50), r0));
    // Gelände (beide Seiten in einer Geometrie)
    const pos = [], col = [], uv = [], idx = [], cc = [0, 0, 0];
    for (const s of [1, -1]) {
      const start = pos.length / 3;
      for (let j = 0; j < ROWS; j++) {
        const r = r0 + (j * CHUNK) / (ROWS - 1);
        for (let i = 0; i < COLS.length; i++) {
          const d = COLS[i], x = sideX(s, d), y = this.height(r, d, s);
          pos.push(x, y, -(r - r0));
          this.groundColor(r, d, s, y, cc);
          col.push(cc[0], cc[1], cc[2]);
          uv.push(x / 7, ((r % 420) + 420) % 420 / 7);
        }
      }
      const n = COLS.length;
      for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = start + j * n + i, b = a + 1, c2 = a + n, d2 = c2 + 1;
        if (s > 0) idx.push(a, b, c2, b, d2, c2); else idx.push(a, c2, b, b, c2, d2);   // Oberseite zeigt nach oben
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, this.groundMat);
    mesh.receiveShadow = true;
    ch.mesh = mesh; this.chunkGroup.add(mesh);
    this.kits.forEach((k, i) => k.place?.(ch, rng(i), r0));
    return ch;
  }

  rebuild() {
    const chunks = [...this.chunks.values()];
    for (const k of this.kits) k.fill?.(chunks, this.base, this.tmp, this.col);
    for (const k of this.kits) for (const m of k.meshes || []) if (m.isInstancedMesh) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }

  // --- Horizont ---
  buildHorizon() {
    const P = this.profile.horizon;
    if (P.kind === 'hills') {
      const seg = 160, R = 540, pos = [], col = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const n = Math.pow(noise1(i * 0.09) * 0.55 + noise1(i * 0.31 + 9) * 0.3 + noise1(i * 1.1 + 4) * 0.15, 1.6);
        const h = P.minH + n * (P.maxH - P.minH), x = Math.sin(a) * R, z = -Math.cos(a) * R;
        pos.push(x, -12, z, x, h, z);
        col.push(...P.low, ...P.high);
        if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      this.horizon = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, depthWrite: false }));
    } else {
      const Hh = P.height, g = new THREE.CylinderGeometry(540, 540, Hh + 14, 160, 1, true);
      g.translate(0, (Hh - 14) / 2, 0);
      const mat = new THREE.MeshBasicMaterial({ map: horizonTexture(P.kind), transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
      const U = this.hzU = { uFog: { value: new THREE.Color() }, uHaze: { value: 0.1 }, uTint: { value: 1 }, uTime: { value: 0 }, uShimmer: { value: P.kind === 'dubai' ? 1 : 0 } };
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.fragmentShader = 'uniform vec3 uFog; uniform float uHaze; uniform float uTint; uniform float uTime; uniform float uShimmer;\n'
          + sh.fragmentShader.replace('#include <map_fragment>', `
            vec2 huv = vMapUv;
            huv.x += sin(huv.y * 260.0 + uTime * 7.0) * 0.00022 * uShimmer * smoothstep(0.4, 0.15, huv.y);
            vec4 sampledDiffuseColor = texture2D(map, huv);
            diffuseColor *= sampledDiffuseColor;
            diffuseColor.rgb = mix(diffuseColor.rgb * uTint, uFog, uHaze * (1.0 - huv.y * 0.4));`);
      };
      mat.customProgramCacheKey = () => 'hz1';
      this.horizon = new THREE.Mesh(g, mat);
    }
    this.horizon.renderOrder = -0.5;
    this.horizon.frustumCulled = false;
    this.scene.add(this.horizon);
  }

  /** Stücke vor und hinter dem Spieler bereithalten; pro Bild nur verschieben */
  update(rP, cam, dt = 1 / 60) {
    this.t += dt;
    this.ex = null;                                       // Ausfahrten pro Bild neu lesen
    const c0 = Math.floor((rP - BEHIND) / CHUNK), c1 = Math.floor((rP + AHEAD) / CHUNK);
    for (const [k, ch] of this.chunks) if (k < c0 - 1 || k > c1 + 2) {
      if (ch.mesh) { this.chunkGroup.remove(ch.mesh); ch.mesh.geometry.dispose(); }
      this.bridgeList = this.bridgeList.filter((b) => !ch.bridges.includes(b));
      this.chunks.delete(k); this.dirty = true;
    }
    const rMin = (c0 - 2) * CHUNK;
    this.galleryList = this.galleryList.filter((g) => g.b > rMin);
    this.marks = this.marks.filter((q) => q.r > rMin - 3000);
    let made = 0;
    for (let c = c0; c <= c1; c++) if (!this.chunks.has(c)) {
      if (made >= 2 && this.chunks.size) break;           // höchstens zwei neue Stücke pro Bild (kein Ruckeln)
      this.chunks.set(c, this.buildChunk(c)); made++; this.dirty = true;
    }
    if (this.dirty) { this.base = c0 * CHUNK; this.rebuild(); this.dirty = false; }
    this.group.position.z = rP - this.base;
    for (const ch of this.chunks.values()) ch.mesh.position.z = rP - ch.c * CHUNK;
    for (const k of this.kits) k.update?.(dt, rP, cam, this.tmp);
    if (cam && this.horizon) { this.horizon.position.set(cam.position.x * 0.9, 0, cam.position.z); this.horizon.rotation.y = (rP / 40000) % (Math.PI * 2); }
    if (this.hzU) this.hzU.uTime.value = this.t;
    // Schatten durch Felswände (Red Canyon) und Galerien: für weather.js
    let sh = 0;
    if (this.profile.terrain.type === 'canyon') sh = this.canyonWall(rP + 12, -1) * 0.85;
    if (this.galleryList.some((g) => rP > g.a + 4 && rP < g.b - 2)) sh = Math.max(sh, 0.55);
    this.shade += (sh - this.shade) * Math.min(1, dt * 2.2);
  }

  /** Farben an Tageszeit und Nebel anpassen */
  setAtmosphere(a) {
    this.lastAtmo = a;
    const P = this.profile.horizon, night = a.night || 0;
    if (P.kind === 'hills') {
      const g = this.horizon.geometry.attributes.color, f = a.fog;
      const hc = new THREE.Color(P.high[0], P.high[1], P.high[2]).lerp(f, P.haze);
      const lc = new THREE.Color(P.low[0], P.low[1], P.low[2]).lerp(f, Math.min(1, P.haze + 0.1));
      hc.multiplyScalar(1 - night * 0.75); lc.multiplyScalar(1 - night * 0.75);
      for (let i = 0; i < g.count; i += 2) { g.setXYZ(i, lc.r, lc.g, lc.b); g.setXYZ(i + 1, hc.r, hc.g, hc.b); }
      g.needsUpdate = true;
    } else if (this.hzU) {
      this.hzU.uFog.value.copy(a.fog);
      const keep = P.kind === 'tokyo';
      this.hzU.uTint.value = keep ? 1 : 1 - night * 0.72;
      this.hzU.uHaze.value = (P.kind === 'alps' ? 0.05 : P.kind === 'mesas' ? 0.16 : P.kind === 'dubai' ? 0.12 : 0.04) + (a.rain || 0) * 0.35;
    }
    for (const k of this.kits) k.atmo?.(a);
  }

  /** alles neu (Weltwechsel oder neue Runde) */
  reset() {
    for (const ch of this.chunks.values()) if (ch.mesh) { this.chunkGroup.remove(ch.mesh); ch.mesh.geometry.dispose(); }
    this.chunks.clear(); this.bridgeList = []; this.galleryList = []; this.marks = []; this.dirty = true; this.shade = 0;
  }
}
