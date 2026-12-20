// Landschaft neben der Autobahn: Gelände (Böschungen, Einschnitte, Dämme, Hügel, Felder), Baumgruppen,
// Büsche im Mittelstreifen, Überführungen, Windräder und eine ferne Silhouette am Horizont.
// Alles hängt an der absoluten Streckenposition r (gleiche Koordinate wie Verkehr, Ereignisse, Ausfahrten):
// auf dem Bildschirm gilt z = rP - r. Inhalte entstehen in 60-m-Stücken aus einem festen Startwert,
// dieselbe Stelle sieht also immer gleich aus. Die Instanzen werden nur neu gesetzt, wenn ein Stück dazukommt
// (Bezugspunkt base), pro Bild verschiebt sich nur die Gruppe.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261220045847';
import { ROADX, crownGeometry } from './world.js?v=20261220045847';
import { rampX } from './features.js?v=20261220045847';
import { grassTexture } from './textures.js?v=20261220045847';
import { WORLDS } from './worlds.js?v=20261220045847';

const CHUNK = 60;
const AHEAD = 520, BEHIND = 60;
const { RAIL_R } = ROADX;
export const LEFT_OUT = -25.3;           // äußerer Rand der Gegenfahrbahn (von uns aus links)
const R0 = RAIL_R + 0.6, L0 = LEFT_OUT - 0.6;
const COLS = [0, 1.2, 2.6, 4.5, 7, 10.5, 15, 21, 29, 40, 55, 75, 100, 135, 180, 240, 320];
const ROWS = 7;                          // Gitter alle 10 m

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

// --- Baumformen ---
function spruceGeometry(seed) {
  const parts = [];
  const tiers = 4;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const c = new THREE.ConeGeometry(1.25 * (1 - t * 0.62), 1.55, 7, 1);
    c.translate(0, 1.0 + i * 0.95, 0);
    c.rotateY(seed + i);
    parts.push(c);
  }
  const g = mergeGeometries(parts.map((p) => p.toNonIndexed()), false);
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), t = Math.min(1, y / 4.6);
    const v = 0.85 + h1(i * 0.37 + seed) * 0.2;
    col[i * 3] = (0.07 + t * 0.05) * v; col[i * 3 + 1] = (0.16 + t * 0.1) * v; col[i * 3 + 2] = (0.09 + t * 0.04) * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
function lowCrown(seed) {
  // leichtere Laubkrone (wenige Ikosaeder) für die Masse der Bäume
  let s = seed * 997 + 1;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return crownGeometry(seed, rnd, 1);
}

// --- Brücke (Überführung): Widerlager, Pfeiler im Mittelstreifen, Überbau, Brüstung ---
function bridgeGeometry(P) {
  const parts = [];
  const xa = L0 - 6, xb = R0 + 6, w = xb - xa, H = 6.4, D = 9;
  const deck = new THREE.BoxGeometry(w, 1.1, D); deck.translate((xa + xb) / 2, H + 0.55, 0); parts.push(deck);
  const lip = new THREE.BoxGeometry(w, 0.35, D + 0.5); lip.translate((xa + xb) / 2, H + 1.2, 0); parts.push(lip);
  for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) {
    const par = new THREE.BoxGeometry(w, 0.9, 0.25); par.translate((xa + xb) / 2, H + 1.8, z); parts.push(par);
  }
  // Pfeiler im Mittelstreifen (hinter den Schutzplanken)
  const xm = (ROADX.RAIL_L - 0.35 - 1.3);
  for (const z of [-2.6, 2.6]) { const c = new THREE.BoxGeometry(1.1, H, 1.4); c.translate(xm, H / 2, z); parts.push(c); }
  const cap = new THREE.BoxGeometry(1.8, 0.7, D - 1); cap.translate(xm, H - 0.35, 0); parts.push(cap);
  // Widerlager außen (schräg)
  for (const [x, f] of [[xa + 2.2, -1], [xb - 2.2, 1]]) {
    const wall = new THREE.BoxGeometry(4.4, H + 0.2, D + 2); wall.translate(x, (H + 0.2) / 2 - 0.1, 0); parts.push(wall);
  }
  const g = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p.toNonIndexed(); }), false);
  g.computeVertexNormals();
  return g;
}

// --- Windrad (Turm + Gondel; Rotor separat) ---
function turbineTower() {
  const t = new THREE.CylinderGeometry(0.9, 2.1, 78, 10, 1); t.translate(0, 39, 0);
  const n = new THREE.BoxGeometry(2.6, 2.4, 7); n.translate(0, 78.6, 0.6);
  const g = mergeGeometries([t.toNonIndexed(), n.toNonIndexed()], false);
  g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}
function turbineRotor() {
  const parts = [];
  const hub = new THREE.SphereGeometry(1.2, 8, 6); parts.push(hub.toNonIndexed());
  for (let i = 0; i < 3; i++) {
    const b = new THREE.BoxGeometry(1.4, 34, 0.35); b.translate(0, 18, 0); b.rotateZ((i / 3) * Math.PI * 2);
    parts.push(b.toNonIndexed());
  }
  const g = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }), false);
  g.computeVertexNormals();
  return g;
}

export class Landscape {
  constructor(scene, features, opts = {}) {
    this.scene = scene; this.features = features;
    this.quality = opts.quality || 'high';
    this.group = new THREE.Group();            // alle Instanzen relativ zu base
    this.chunkGroup = new THREE.Group();       // Geländestücke (eigene Position)
    scene.add(this.group, this.chunkGroup);
    this.chunks = new Map();
    this.base = 0; this.dirty = true;
    this.tmp = new THREE.Object3D();
    this.col = new THREE.Color();
    this.profile = WORLDS.autobahn;

    const grass = grassTexture(512, opts.aniso || 4);
    grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
    this.groundMat = new THREE.MeshStandardMaterial({ map: grass, vertexColors: true, roughness: 0.96 });
    this.groundMat.color.setScalar(1);
    const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
    this.trunkMat = new THREE.MeshStandardMaterial({ color: 0x3f3226, roughness: 0.95 });
    const MAXT = this.quality === 'low' ? 700 : 1500;
    this.spruce = [spruceGeometry(0.3), spruceGeometry(1.7)].map((g) => new THREE.InstancedMesh(g, treeMat, MAXT));
    this.leaf = [lowCrown(1), lowCrown(4)].map((g) => new THREE.InstancedMesh(g, treeMat, MAXT));
    this.trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 1, 6), this.trunkMat, MAXT * 2);
    this.bush = new THREE.InstancedMesh(lowCrown(7), treeMat, 400);
    this.concrete = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.85 });
    this.bridge = new THREE.InstancedMesh(bridgeGeometry(), this.concrete, 8);
    this.bridge.castShadow = true; this.bridge.receiveShadow = true;
    const white = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.55 });
    this.tower = new THREE.InstancedMesh(turbineTower(), white, 24);
    this.rotor = new THREE.InstancedMesh(turbineRotor(), white, 24);
    this.inst = [...this.spruce, ...this.leaf, this.trunk, this.bush, this.bridge, this.tower, this.rotor];
    for (const m of this.inst) {
      m.count = 0; m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(m);
    }
    for (const m of [...this.spruce, ...this.leaf, this.bush]) m.setColorAt(0, new THREE.Color(1, 1, 1));   // Farbe je Instanz (Programm mit Instanzfarbe)
    this.bridgeList = [];
    this.turbines = [];                         // für die Rotordrehung
    this.rotAngle = 0;
    this.buildHorizon();
  }

  /** Höhe des Geländes an Streckenmeter r, Abstand d von der Schutzplanke (d > 0), Seite s (1 rechts, -1 links) */
  height(r, d, s) {
    const P = this.profile.terrain;
    // Abschnittstyp: Einschnitt (Hang), Damm (Gelände fällt ab) oder eben
    const k = noise1(r / P.sectionM + (s > 0 ? 3.1 : 17.7));
    const cut = sstep(0.55, 0.75, k), fill = 1 - sstep(0.2, 0.38, k);
    let h = 0;
    h -= 0.35 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 4.4, d));                      // Entwässerungsmulde
    h += cut * P.cutH * sstep(3, 26, d) * (0.75 + noise1(r / 90 + s * 5) * 0.5);    // Böschung nach oben
    h -= fill * P.fillH * sstep(3, 14, d);                                            // Damm: Gelände tiefer
    h += P.hillH * sstep(40, 200, d) * (noise2(r / 520 + s * 9, d / 160) - 0.35);     // Hügel im Hintergrund
    // Ausfahrten und Abfahrten rechts frei halten
    if (s > 0) for (const e of this.exitList) {
      if (r > e.rg - 90 && r < e.rg + 460) {
        const xr = rampX(e, Math.min(r, e.rg + 460)) - RAIL_R;
        h *= sstep(xr + 6, xr + 22, d);
      }
    }
    // Brücken: Gelände steigt zu den Widerlagern
    for (const b of this.bridgeList) {
      const dz = Math.abs(r - b.r);
      if (dz < 40) h = Math.max(h, 6.4 * (1 - sstep(8, 40, dz)) * sstep(2, 8, d));
    }
    return h;
  }

  get exitList() { return this.features.exits.concat(Number.isFinite(this.features.nextExitR) ? [{ rg: this.features.nextExitR }] : []); }

  buildChunk(c) {
    const P = this.profile, r0 = c * CHUNK, rnd = rngFor(c * 31 + P.seed);
    const ch = { c, trees: [], bushes: [], bridges: [], turbines: [], mesh: null };
    // Brücke: selten, nicht an Ausfahrten, nicht in reservierten Abschnitten
    const forced = this.forceBridge >= r0 && this.forceBridge < r0 + CHUNK;     // Test/Vorschau: Brücke an fester Stelle
    if (forced || rnd() < P.bridgeChance) {
      const r = forced ? this.forceBridge : r0 + 20 + rnd() * 20;
      const near = this.exitList.some((e) => r > e.rg - 1150 && r < e.rg + 500) || this.bridgeList.some((b) => Math.abs(b.r - r) < 700)
        || this.features.reserved.some(([a, b]) => r > a - 60 && r < b + 60);
      if (!near || forced) { const b = { r }; ch.bridges.push(b); this.bridgeList.push(b); }
    }
    // Gelände (beide Seiten in einer Geometrie)
    const pos = [], col = [], uv = [], idx = [];
    const tint = P.ground;
    for (const s of [1, -1]) {
      const x0 = s > 0 ? R0 : L0, start = pos.length / 3;
      for (let j = 0; j < ROWS; j++) {
        const r = r0 + (j * CHUNK) / (ROWS - 1);
        for (let i = 0; i < COLS.length; i++) {
          const d = COLS[i], x = x0 + s * d, y = this.height(r, d, s);
          pos.push(x, y, -(r - r0));
          // Farbe: Wiese mit Feldern und Feldwegen
          const fn = noise2(r / 140 + s * 4, d / 70);
          const field = sstep(0.58, 0.62, fn) * sstep(30, 45, d);
          const band = ((Math.floor((r + s * 1000) / 37) % 3) + 3) % 3;
          const fc = P.fields[band];
          let rr = tint[0], gg = tint[1], bb = tint[2];
          const v = 0.82 + noise2(r / 33, d / 21 + s) * 0.3;
          rr = (rr * (1 - field) + fc[0] * field) * v; gg = (gg * (1 - field) + fc[1] * field) * v; bb = (bb * (1 - field) + fc[2] * field) * v;
          const path = (1 - sstep(0.6, 1.6, Math.abs(((r + s * 211) % 330) - 165))) * sstep(25, 32, d) * P.paths;
          rr += (P.path[0] - rr) * path; gg += (P.path[1] - gg) * path; bb += (P.path[2] - bb) * path;
          if (d < 4.5) { const dd = 1 - sstep(0.5, 4.5, d); rr *= 1 - dd * 0.25; gg *= 1 - dd * 0.15; }   // feuchte Mulde dunkler
          col.push(rr, gg, bb);
          uv.push(x / 7, ((r % 420) + 420) % 420 / 7);
        }
      }
      const n = COLS.length;
      for (let j = 0; j < ROWS - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = start + j * n + i, b = a + 1, cc = a + n, dd = cc + 1;
        if (s > 0) idx.push(a, b, cc, b, dd, cc); else idx.push(a, cc, b, b, cc, dd);   // Oberseite zeigt nach oben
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
    // Bäume in Gruppen: Waldstücke wechseln mit Wiesen und freien Sichtachsen
    const dens = this.quality === 'low' ? 0.5 : 1;
    for (const s of [1, -1]) {
      const forest = noise1(r0 / P.forestM + (s > 0 ? 50 : 80));
      const nT = Math.round((forest > P.forestCut ? P.forestTrees : P.sparseTrees) * dens);
      for (let i = 0; i < nT; i++) {
        const r = r0 + rnd() * CHUNK;
        const dMin = forest > P.forestCut ? 6 : 14;
        const d = dMin + Math.pow(rnd(), 2.1) * 160;
        if (noise2(r / 45 + s * 13, d / 30) < 0.32) continue;            // Lichtungen
        if (s > 0 && this.exitList.some((e) => r > e.rg - 120 && r < e.rg + 460 && d < rampX(e, Math.min(r, e.rg + 460)) - RAIL_R + 12)) continue;
        if (this.bridgeList.some((b) => Math.abs(r - b.r) < 18 && d < 14)) continue;
        const conifer = rnd() < P.conifer;
        ch.trees.push({ r, x: (s > 0 ? R0 : L0) + s * d, y: this.height(r, d, s), sc: 0.9 + rnd() * 1.3, kind: conifer ? 0 : 1, v: rnd() < 0.5 ? 0 : 1, rot: rnd() * 6.28, hue: rnd() });
      }
    }
    // Büsche im Mittelstreifen (vereinzelt)
    if (rnd() < P.medianBush) {
      const n = 1 + Math.floor(rnd() * 3), xm = ROADX.RAIL_L - 0.35 - 1.3;
      for (let i = 0; i < n; i++) ch.bushes.push({ r: r0 + rnd() * CHUNK, x: xm + (rnd() - 0.5) * 0.8, sc: 0.35 + rnd() * 0.2 });
    }
    // Windräder weit draußen auf freien Flächen
    if (rnd() < P.turbineChance) {
      const s = rnd() < 0.5 ? 1 : -1, d = 55 + rnd() * 95;
      ch.turbines.push({ r: r0 + rnd() * CHUNK, x: (s > 0 ? R0 : L0) + s * d, d, s, phase: rnd() * 6.28, rot: (rnd() - 0.5) * 0.6 });
    }
    return ch;
  }

  rebuild() {
    const T = this.tmp, base = this.base;
    const cnt = { s0: 0, s1: 0, l0: 0, l1: 0, t: 0, b: 0, br: 0, tw: 0 };
    this.turbines.length = 0;
    const c = this.col;
    for (const ch of this.chunks.values()) {
      for (const tr of ch.trees) {
        const z = base - tr.r, s = tr.sc;
        if (tr.kind === 0) {
          const m = this.spruce[tr.v], i = tr.v ? cnt.s1++ : cnt.s0++;
          if (i >= m.instanceMatrix.count) continue;
          T.position.set(tr.x, tr.y - 0.1, z); T.rotation.set(0, tr.rot, 0); T.scale.set(s * 1.5, s * (2.1 + tr.hue * 0.7), s * 1.5); T.updateMatrix();
          m.setMatrixAt(i, T.matrix);
          c.setRGB(0.85 + tr.hue * 0.3, 0.9 + tr.hue * 0.2, 0.85 + tr.hue * 0.2); m.setColorAt(i, c);
          const ti = cnt.t++;
          if (ti < this.trunk.instanceMatrix.count) { T.position.set(tr.x, tr.y + 0.9 * s, z); T.rotation.set(0, 0, 0); T.scale.set(s * 1.3, s * 2, s * 1.3); T.updateMatrix(); this.trunk.setMatrixAt(ti, T.matrix); }
        } else {
          const m = this.leaf[tr.v], i = tr.v ? cnt.l1++ : cnt.l0++;
          if (i >= m.instanceMatrix.count) continue;
          const hgt = 3.2 * s;
          T.position.set(tr.x, tr.y + hgt + 1.6 * s, z); T.rotation.set(0, tr.rot, 0); T.scale.set(s * 2.1, s * 2.3, s * 2.1); T.updateMatrix();
          m.setMatrixAt(i, T.matrix);
          const P = this.profile.leafTints[Math.floor(tr.hue * this.profile.leafTints.length) % this.profile.leafTints.length];
          c.setRGB(P[0], P[1], P[2]); m.setColorAt(i, c);
          const ti = cnt.t++;
          if (ti < this.trunk.instanceMatrix.count) { T.position.set(tr.x, tr.y + hgt / 2, z); T.rotation.set(0, 0, 0); T.scale.set(s * 1.6, hgt, s * 1.6); T.updateMatrix(); this.trunk.setMatrixAt(ti, T.matrix); }
        }
      }
      for (const b of ch.bushes) {
        T.position.set(b.x, 0.35, base - b.r); T.rotation.set(0, b.r, 0); T.scale.set(b.sc * 1.3, b.sc, b.sc * 1.3); T.updateMatrix();
        this.bush.setMatrixAt(cnt.b, T.matrix); c.setRGB(0.95, 1, 0.9); this.bush.setColorAt(cnt.b++, c);
      }
      for (const br of ch.bridges) {
        T.position.set(0, 0, base - br.r); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix();
        this.bridge.setMatrixAt(cnt.br++, T.matrix);
      }
      for (const tb of ch.turbines) {
        const y = this.height(tb.r, tb.d, tb.s);
        T.position.set(tb.x, y - 0.5, base - tb.r); T.rotation.set(0, tb.rot, 0); T.scale.set(1, 1, 1); T.updateMatrix();
        this.tower.setMatrixAt(cnt.tw, T.matrix);
        this.turbines.push({ i: cnt.tw++, x: tb.x, y: y + 78.6, z: base - tb.r - 3.6, rot: tb.rot, phase: tb.phase });
      }
    }
    this.spruce[0].count = Math.min(cnt.s0, this.spruce[0].instanceMatrix.count); this.spruce[1].count = Math.min(cnt.s1, this.spruce[1].instanceMatrix.count);
    this.leaf[0].count = Math.min(cnt.l0, this.leaf[0].instanceMatrix.count); this.leaf[1].count = Math.min(cnt.l1, this.leaf[1].instanceMatrix.count);
    this.trunk.count = Math.min(cnt.t, this.trunk.instanceMatrix.count); this.bush.count = cnt.b; this.bridge.count = cnt.br;
    this.tower.count = this.rotor.count = cnt.tw;
    for (const m of this.inst) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  buildHorizon() {
    // ferne Hügelkette als Band um die Kamera (leichte Parallaxe über die Strecke)
    const P = this.profile.horizon;
    const seg = 160, R = 540, pos = [], col = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const n = Math.pow(noise1(i * 0.09) * 0.55 + noise1(i * 0.31 + 9) * 0.3 + noise1(i * 1.1 + 4) * 0.15, 1.6);
      const h = P.minH + n * (P.maxH - P.minH);
      const x = Math.sin(a) * R, z = -Math.cos(a) * R;
      pos.push(x, -12, z, x, h, z);
      col.push(...P.low, ...P.high);
      if (i < seg) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    this.horizonMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide, transparent: true, opacity: 1, depthWrite: false });
    this.horizon = new THREE.Mesh(g, this.horizonMat);
    this.horizon.renderOrder = -0.5;
    this.horizon.frustumCulled = false;
    this.scene.add(this.horizon);
  }

  /** Stücke vor und hinter dem Spieler bereithalten; pro Bild nur verschieben */
  update(rP, cam, dt = 1 / 60) {
    const c0 = Math.floor((rP - BEHIND) / CHUNK), c1 = Math.floor((rP + AHEAD) / CHUNK);
    for (const [k, ch] of this.chunks) if (k < c0 - 1 || k > c1 + 2) {
      if (ch.mesh) { this.chunkGroup.remove(ch.mesh); ch.mesh.geometry.dispose(); }
      if (this.bridgeList) this.bridgeList = this.bridgeList.filter((b) => !ch.bridges.includes(b));
      this.chunks.delete(k); this.dirty = true;
    }
    let made = 0;
    for (let c = c0; c <= c1; c++) if (!this.chunks.has(c)) {
      if (made >= 2 && this.chunks.size) break;           // höchstens zwei neue Stücke pro Bild (kein Ruckeln)
      this.chunks.set(c, this.buildChunk(c)); made++; this.dirty = true;
    }
    if (this.dirty) { this.base = c0 * CHUNK; this.rebuild(); this.dirty = false; }
    this.group.position.z = rP - this.base;
    for (const ch of this.chunks.values()) ch.mesh.position.z = rP - ch.c * CHUNK;
    // Rotoren drehen sich langsam
    this.rotAngle += dt * 1.1;
    const T = this.tmp;
    for (const t of this.turbines) {
      T.position.set(t.x, t.y, t.z); T.rotation.set(0, t.rot, this.rotAngle + t.phase); T.scale.set(1, 1, 1); T.updateMatrix();
      this.rotor.setMatrixAt(t.i, T.matrix);
    }
    if (this.turbines.length) this.rotor.instanceMatrix.needsUpdate = true;
    if (cam) { this.horizon.position.set(cam.position.x * 0.9, 0, cam.position.z); this.horizon.rotation.y = (rP / 40000) % (Math.PI * 2); }
  }

  /** Farben der fernen Hügel an Tageszeit und Nebel anpassen */
  setAtmosphere(a) {
    const P = this.profile.horizon, g = this.horizon.geometry.attributes.color, f = a.fog;
    const hc = new THREE.Color(P.high[0], P.high[1], P.high[2]).lerp(f, P.haze);
    const lc = new THREE.Color(P.low[0], P.low[1], P.low[2]).lerp(f, Math.min(1, P.haze + 0.1));
    const night = a.night || 0;
    hc.multiplyScalar(1 - night * 0.75); lc.multiplyScalar(1 - night * 0.75);
    for (let i = 0; i < g.count; i += 2) { g.setXYZ(i, lc.r, lc.g, lc.b); g.setXYZ(i + 1, hc.r, hc.g, hc.b); }
    g.needsUpdate = true;
  }

  /** alles neu (Weltwechsel oder neue Runde) */
  reset() {
    for (const ch of this.chunks.values()) if (ch.mesh) { this.chunkGroup.remove(ch.mesh); ch.mesh.geometry.dispose(); }
    this.chunks.clear(); this.bridgeList = []; this.dirty = true;
  }
}
