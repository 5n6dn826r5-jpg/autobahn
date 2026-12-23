// Alles, was fest an der Strecke steht: rechte Leitplanke, Leitpfosten, Bäume rechts,
// Ausfahrten (Schilder, Baken, Ausfahrtsspur, Abfahrt) und Baustellen.
// Positionen sind Streckenmeter r; auf dem Bildschirm gilt z = rP - r (rP = Position des Spielers).
import * as THREE from 'three';
import { ROADX, laneX, guardrailGeometry } from './world.js?v=20261223211553';
import { asphaltTexture, grainNormalTexture } from './textures.js?v=20261223211553';
import * as S from './signs.js?v=20261223211553';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261223211553';

// interne Kennungen der 9 Ausfahrten (werden nirgends angezeigt; zählen für „9 Ausfahrten in einer Runde“)
export const CITIES = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'];

const { HALF, RAIL_R, LW } = ROADX;
const CHUNK = 60;
const AHEAD = 470, BEHIND = 45;
const EXIT_SPACING = 2000;
export const DECEL_START = 250;       // Ausfahrtsspur beginnt 250 m vor der Ausfahrt
const RAMP_START = 60;         // ab hier biegt die Abfahrt ab
const GAP_BEFORE = 40, GAP_AFTER = 55; // Lücke der rechten Leitplanke
const RAMP_K = 0.00049;
const LAMP_ON = new THREE.Color(0xffd23a).multiplyScalar(2.2);
const LAMP_OFF = new THREE.Color(0x6a5210);
export const DECEL_X = HALF + 1.6;    // Mitte der Ausfahrtsspur (auf dem Standstreifen)

function hashRng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 1000003) / 1000003;
  };
}

export function rampX(exit, r) {
  const d = r - (exit.rg - RAMP_START);
  return DECEL_X + (d > 0 ? RAMP_K * d * d : 0);
}

export class Features {
  constructor(scene, assets) {
    this.scene = scene;
    this.a = assets;
    this.exits = [];
    this.zones = [];
    this.chunks = new Map();
    this.nextExitR = Infinity;
    this.cityIdx = 0;
    this.nextZoneR = Infinity;
    this.running = false;
    this.autoZones = true;      // false: Baustellen kommen nur noch als Event
    this.listeners = { exit: [], zone: [], closure: [] };
    this.reserved = [];           // belegte Abschnitte [von, bis] (Ereignisse auf dem Standstreifen), Baustellen weichen aus

    // gemeinsame Instanz-Meshes für die rechte Seite
    const railUnit = guardrailGeometry(1, -1);
    this.railInst = new THREE.InstancedMesh(railUnit, assets.steel, 40);
    this.railInst.castShadow = true;
    this.railInst.receiveShadow = true;
    this.postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.72, 0.06), assets.postMat, 320);
    this.postInst.castShadow = true;
    const pfGeo = new THREE.BoxGeometry(0.12, 1.0, 0.12);
    this.pfInst = [
      new THREE.InstancedMesh(pfGeo, new THREE.MeshStandardMaterial({ color: 0xf2f2ef, roughness: 0.6 }), 16),
      new THREE.InstancedMesh(new THREE.BoxGeometry(0.125, 0.22, 0.125), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 }), 16),
      new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.08, 0.05), new THREE.MeshStandardMaterial({ color: 0xff7a10, emissive: 0xff7a10, emissiveIntensity: 0.6 }), 16),
    ];
    this.pfInst[0].castShadow = true;
    this.crownInst = assets.crowns.map((g) => new THREE.InstancedMesh(g, assets.crownMat, 260));
    this.trunkInst = new THREE.InstancedMesh(assets.trunkGeo, assets.trunkMat, 600);
    for (const m of [this.railInst, this.postInst, ...this.pfInst, ...this.crownInst, this.trunkInst]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(m);
    }
    this.tmp = new THREE.Object3D();

    // Texturen/Materialien für Ausfahrten und Baustellen
    const plain = asphaltTexture({ px: 1024, width: 8, period: 8, xMin: 0, solid: [], dashed: [], dashLen: 0, lanes: [], shoulders: [] }, assets.aniso);
    plain.wrapS = plain.wrapT = THREE.RepeatWrapping;
    this.rampMat = new THREE.MeshStandardMaterial({
      map: plain, normalMap: grainNormalTexture(256, 6, 9, assets.aniso), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.86,
    });
    this.rampMat.normalMap.wrapS = this.rampMat.normalMap.wrapT = THREE.RepeatWrapping;
    this.lineMat = new THREE.MeshStandardMaterial({ color: 0xcfcfca, roughness: 0.7 });
    this.yellowMat = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.6 });
    this.bakeTex = [1, 2, 3].map((n) => S.bakeTexture(n));
    this.leitTex = S.leitbakeTexture();
    this.signMatCache = new Map();
  }

  on(ev, fn) { this.listeners[ev].push(fn); }
  emit(ev, ...a) { for (const f of this.listeners[ev]) f(...a); }

  // ---------------------------------------------------------------- Ablauf
  startRun(rP) {
    this.clear();
    this.running = true;
    this.runStart = rP;
    this.nextExitR = rP + EXIT_SPACING;
    this.cityIdx = 0;
    this.exitNo = 1;
    this.nextZoneR = rP + 5900;     // erste Baustelle ab ~6 km
  }

  stopRun() {
    this.running = false;
    this.clear();
  }

  clear() {
    for (const e of this.exits) if (e.group) this.scene.remove(e.group);
    for (const z of this.zones) if (z.group) this.scene.remove(z.group);
    this.exits = [];
    this.zones = [];
    this.chunks.clear();
    this.nextExitR = Infinity;
    this.nextZoneR = Infinity;
  }

  /** Spuren, die wegen einer bevorstehenden Baustelle gesperrt sind */
  closedLanes() {
    const set = new Set();
    for (const z of this.zones) if (!z.passed) set.add(z.lane);
    return set;
  }

  update(dt, rP, t) {
    if (this.running) this.schedule(rP);
    for (const e of this.exits) this.updateExit(e, rP);
    for (const z of this.zones) this.updateZone(z, rP, t);
    this.exits = this.exits.filter((e) => {
      if (rP > e.rg + 320) { if (e.group) this.scene.remove(e.group); return false; }
      return true;
    });
    this.zones = this.zones.filter((z) => {
      if (rP > z.r1 + 120) { if (z.group) this.scene.remove(z.group); return false; }
      return true;
    });
  }

  schedule(rP) {
    // Ausfahrten ~2 km Abstand, Städte der Reihe nach
    while (this.nextExitR < rP + 1700) {
      const city = CITIES[this.cityIdx % CITIES.length];
      this.exits.push({ rg: this.nextExitR, city, num: (this.cityIdx % CITIES.length) + 1, group: null, passed: false });
      this.cityIdx++;
      this.nextExitR += EXIT_SPACING + (Math.random() * 2 - 1) * 150;
    }
    // Baustellen: ohne Event-System von selbst ab ~6 km; mit Event-System nur, wenn das Event sie anfordert
    if (this.autoZones && rP + 1100 > this.nextZoneR) this.addZone(rP, this.nextZoneR);
  }

  /** Baustelle anlegen (rechtzeitig, 1100 m vorher, angekündigt, nie an einer Ausfahrt) */
  addZone(rP, at = rP + 1100, rnd = Math.random) {
    let r0 = at;
    const len = 260 + rnd() * 260;      // Länge variiert (Sperrseite unten); immer nur eine von drei Spuren gesperrt
    const exitsNear = [...this.exits.map((e) => e.rg), this.nextExitR];
    for (let i = 0; i < 6; i++) {
      const hit = exitsNear.find((rg) => r0 - 250 < rg + 120 && r0 + len + 300 > rg - DECEL_START - 60);
      const res = this.reserved.find(([a, b]) => r0 - 460 < b && r0 + len + 120 > a);
      if (hit === undefined && !res) break;
      r0 = hit !== undefined ? hit + 180 : res[1] + 470;
    }
    if (r0 < rP + 1000) r0 = rP + 1100;
    const lane = rnd() < 0.55 ? 2 : 0;
    const zone = { r0, r1: r0 + len, lane, group: null, passed: false, bakes: [], props: [] };
    this.zones.push(zone);
    this.nextZoneR = zone.r1 + 2500 + rnd() * 1500;
    this.emit('closure', zone);
    return zone;
  }

  // ---------------------------------------------------------------- rechte Seite
  gapAt(r) {
    for (const e of this.exits) if (r > e.rg - GAP_BEFORE && r < e.rg + GAP_AFTER) return true;
    return false;
  }

  /** gibt es an Streckenmeter r rechts eine Leitplanke? */
  rightRailAt(r) {
    return !this.gapAt(r);
  }

  chunk(c) {
    let ch = this.chunks.get(c);
    if (ch) return ch;
    const r0 = c * CHUNK, r1 = r0 + CHUNK;
    const rnd = hashRng(c + 7919);
    ch = { rails: [], posts: [], pf: [], trees: [] };
    // Leitplanke in Stücken ohne Lücken
    let a = r0;
    for (const e of this.exits) {
      const g0 = e.rg - GAP_BEFORE, g1 = e.rg + GAP_AFTER;
      if (g1 <= r0 || g0 >= r1) continue;
      if (g0 > a) ch.rails.push([a, g0]);
      a = Math.max(a, g1);
    }
    if (a < r1) ch.rails.push([a, r1]);
    for (let r = Math.ceil(r0 / 2) * 2; r < r1; r += 2) if (!this.gapAt(r)) ch.posts.push(r);
    for (let r = Math.ceil(r0 / 50) * 50; r < r1; r += 50) if (!this.gapAt(r)) ch.pf.push(r);
    // Bäume (nicht auf der Abfahrt)
    const n = 12;
    for (let i = 0; i < n; i++) {
      const r = r0 + rnd() * CHUNK;
      const t = Math.pow(rnd(), 1.7);
      const x = RAIL_R + 3.5 + t * 56;
      const tree = { r, x, sc: 1.1 + rnd() * 1.1, v: Math.floor(rnd() * 3), rot: rnd() * 6.28, bush: rnd() < 0.3 };
      let blocked = false;
      for (const e of this.exits) {
        if (r > e.rg - RAMP_START - 30 && r < e.rg + 300 && x < rampX(e, r) + 9) blocked = true;
        if (Math.abs(r - (e.rg - 1000)) < 8 && x < RAIL_R + 7) blocked = true;
      }
      if (!blocked) ch.trees.push(tree);
    }
    this.chunks.set(c, ch);
    return ch;
  }

  updateRoadside(rP) {
    const c0 = Math.floor((rP - BEHIND) / CHUNK), c1 = Math.floor((rP + AHEAD) / CHUNK);
    for (const k of this.chunks.keys()) if (k < c0 - 1) this.chunks.delete(k);
    const T = this.tmp;
    let nr = 0, np = 0, nf = 0, nt = 0;
    const nc = [0, 0, 0];
    for (let c = c0; c <= c1; c++) {
      const ch = this.chunk(c);
      for (const [a, b] of ch.rails) {
        T.position.set(RAIL_R, 0.6, rP - b); T.rotation.set(0, 0, 0); T.scale.set(1, 1, b - a); T.updateMatrix();
        this.railInst.setMatrixAt(nr++, T.matrix);
      }
      for (const r of ch.posts) {
        T.position.set(RAIL_R + 0.08, 0.36, rP - r); T.scale.set(1, 1, 1); T.updateMatrix();
        this.postInst.setMatrixAt(np++, T.matrix);
      }
      for (const r of ch.pf) {
        const z = rP - r, x = RAIL_R + 0.6;
        T.scale.set(1, 1, 1);
        T.position.set(x, 0.5, z); T.updateMatrix(); this.pfInst[0].setMatrixAt(nf, T.matrix);
        T.position.set(x, 0.82, z); T.updateMatrix(); this.pfInst[1].setMatrixAt(nf, T.matrix);
        T.position.set(x, 0.82, z + 0.05); T.updateMatrix(); this.pfInst[2].setMatrixAt(nf, T.matrix);
        nf++;
      }
      for (const tr of ch.trees) {
        const z = rP - tr.r;
        const s = tr.sc * (tr.bush ? 0.55 : 1);
        const trunkH = tr.bush ? 0.2 : 1.6 * s;
        T.position.set(tr.x, trunkH + 0.9 * s, z); T.rotation.set(0, tr.rot, 0);
        T.scale.set(s * 1.15, s * (tr.bush ? 0.8 : 1.25), s * 1.15); T.updateMatrix();
        this.crownInst[tr.v].setMatrixAt(nc[tr.v]++, T.matrix);
        if (!tr.bush) {
          T.position.set(tr.x, trunkH / 2, z); T.rotation.set(0, 0, 0); T.scale.set(s, trunkH, s); T.updateMatrix();
          this.trunkInst.setMatrixAt(nt++, T.matrix);
        }
      }
    }
    this.railInst.count = nr; this.postInst.count = np; this.trunkInst.count = nt;
    for (const m of this.pfInst) m.count = nf;
    this.crownInst.forEach((m, i) => { m.count = nc[i]; });
    for (const m of [this.railInst, this.postInst, ...this.pfInst, ...this.crownInst, this.trunkInst]) m.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- Ausfahrten
  updateExit(e, rP) {
    if (!e.group && rP > e.rg - 1000 - AHEAD) this.buildExit(e);
    if (e.group) e.group.position.z = rP - e.rg;
    if (!e.passed && rP >= e.rg) {
      e.passed = true;
      this.emit('exit', e);
    }
  }

  buildExit(e) {
    const g = new THREE.Group();
    const L = (r) => -(r - e.rg);           // lokale z-Position zu Streckenmeter r

    // 1000 m: Ankündigungstafel
    const ann = S.postSign(S.announcementTexture(e.num), 3.6, 1.8, 2.2);
    ann.position.set(RAIL_R + 2.6, 0, L(e.rg - 1000));
    g.add(ann);
    // 500 m: Schilderbrücke – geradeaus und Ausfahrt
    const gt = S.gantry(ROADX.RAIL_L - 0.7, RAIL_R + 1.2, [
      { tex: S.straightTexture(), x: -laneX(1) * 0 - 1.9, w: 4.6 },
      { tex: S.exitBoardTexture(e.num, '500 m'), x: laneX(2) + 0.9, w: 4.4 },
    ]);
    gt.position.z = L(e.rg - 500);
    g.add(gt);
    // 300/200/100 m: Ankündigungsbaken
    [300, 200, 100].forEach((d, i) => {
      const b = new THREE.Group();
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.0), new THREE.MeshStandardMaterial({ map: this.bakeTex[2 - i], roughness: 0.5 }));
      face.position.set(0, 1.25, 0.03);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 0.05), new THREE.MeshStandardMaterial({ color: 0x8d949a }));
      back.position.set(0, 1.25, 0);
      back.castShadow = true;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x8d949a }));
      post.position.set(0, 0.15, 0);
      b.add(face, back, post);
      b.position.set(RAIL_R + 0.9, 0, L(e.rg - d));
      g.add(b);
    });

    // Ausfahrtsspur: Breitstrich statt durchgezogener Linie, Randlinie außen
    const len = DECEL_START - GAP_BEFORE + 10;
    const overlay = new THREE.Mesh(new THREE.PlaneGeometry(ROADX.EDGE_R + 0.45 - HALF + 0.06, len).rotateX(-Math.PI / 2), this.rampMat);
    {
      const uvA = overlay.geometry.attributes.uv;
      const ow = ROADX.EDGE_R + 0.45 - HALF + 0.06;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * ow / 8, uvA.getY(i) * len / 8);
    }
    overlay.position.set((HALF - 0.06 + ROADX.EDGE_R + 0.45) / 2, 0.004, L(e.rg - DECEL_START + len / 2));
    overlay.receiveShadow = true;
    g.add(overlay);
    const dashes = [];
    for (let r = e.rg - DECEL_START; r < e.rg - GAP_BEFORE; r += 12) {
      dashes.push(new THREE.PlaneGeometry(0.3, 6).rotateX(-Math.PI / 2).translate(HALF + 0.15, 0.008, L(r + 3)));
    }
    g.add(new THREE.Mesh(mergeGeometries(dashes, false), this.lineMat));

    // Abfahrt: Band entlang der Kurve
    const pts = [];
    for (let r = e.rg - RAMP_START - 30; r <= e.rg + 280; r += 4) pts.push(r);
    const W = 3.4;
    const pos = [], uv = [], idx = [];
    const lineL = [], lineR = [];
    pts.forEach((r, i) => {
      const x = rampX(e, r);
      const dx = 2 * RAMP_K * Math.max(0, r - (e.rg - RAMP_START));
      const n = Math.hypot(1, dx);
      const nx = 1 / n, nz = dx / n;   // Normale in (x, r)-Ebene
      for (const side of [-1, 1]) {
        const ox = x + side * nx * W / 2, orr = r - side * nz * W / 2;
        pos.push(ox, 0.006, L(orr));
        uv.push(side < 0 ? 0 : W / 8, (r - e.rg) / 8);
      }
      lineL.push([x - nx * (W / 2 - 0.15), r + nz * (W / 2 - 0.15)]);
      lineR.push([x + nx * (W / 2 - 0.15), r - nz * (W / 2 - 0.15), x + nx * (W / 2 + 0.6), r - nz * (W / 2 + 0.6)]);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    const ramp = new THREE.Mesh(rg, this.rampMat);
    ramp.receiveShadow = true;
    g.add(ramp);
    // Randlinien und Leitplanke der Abfahrt als kurze Stücke
    const segs = [];
    const piece = (x0, r0, x1, r1, y, w, h, matKey) => segs.push({ x0, r0, x1, r1, y, w, h, matKey });
    for (let i = 1; i < pts.length; i++) {
      const [ax, ar] = lineL[i - 1], [bx, br] = lineL[i];
      if (ar > e.rg - GAP_BEFORE + 5) piece(ax, ar, bx, br, 0.009, 0.15, 0.001, 'line');
      const [cx, cr, ox0, or0] = lineR[i - 1], [dx2, dr, ox1, or1] = lineR[i];
      piece(cx, cr, dx2, dr, 0.009, 0.15, 0.001, 'line');
      if (or0 > e.rg - GAP_BEFORE - 2) piece(ox0, or0, ox1, or1, 0.6, 0.08, 0.32, 'rail');
    }
    // alle Stücke je Material zu einem Mesh zusammenfassen (wenige Zeichenaufrufe)
    const byMat = { line: [], rail: [] };
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), E = new THREE.Euler(), SC = new THREE.Vector3(1, 1, 1);
    for (const sg of segs) {
      const dxs = sg.x1 - sg.x0, drs = sg.r1 - sg.r0;
      const l = Math.hypot(dxs, drs);
      const geo = new THREE.BoxGeometry(sg.w, sg.h, l + 0.02);
      E.set(0, Math.atan2(dxs, -drs), 0);
      M4.compose(V.set((sg.x0 + sg.x1) / 2, sg.y, L((sg.r0 + sg.r1) / 2)), Q.setFromEuler(E), SC);
      geo.applyMatrix4(M4);
      byMat[sg.matKey].push(geo);
    }
    for (const [k, list] of Object.entries(byMat)) {
      if (!list.length) continue;
      const m = new THREE.Mesh(mergeGeometries(list, false), k === 'rail' ? this.a.steel : this.lineMat);
      if (k === 'rail') m.castShadow = true;
      g.add(m);
    }
    {
      const posts = [];
      for (let i = 1; i < pts.length; i += 1) {
        const [, , ox, orr] = lineR[i];
        if (orr > e.rg - GAP_BEFORE - 2) posts.push(new THREE.BoxGeometry(0.1, 0.72, 0.06).translate(ox + 0.08, 0.36, L(orr)));
      }
      if (posts.length) {
        const pm = new THREE.Mesh(mergeGeometries(posts, false), this.a.postMat);
        pm.castShadow = true;
        g.add(pm);
      }
    }
    // Anpralldämpfer an der Spitze (gelb-schwarz)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.5 }));
    nose.position.set(RAIL_R, 0.4, L(e.rg + GAP_AFTER - 0.6));
    nose.castShadow = true;
    g.add(nose);
    // Zeichen 333 „Ausfahrt“ an der Spitze
    const aus = S.postSign(S.ausfahrtTexture(), 2.6, 0.98, 1.4);
    aus.position.set(RAIL_R + 1.4, 0, L(e.rg + GAP_AFTER + 2));
    g.add(aus);

    g.traverse((o) => { if (o.isMesh && o.material !== this.rampMat && o.material !== this.lineMat) o.castShadow = o.castShadow || false; });
    this.scene.add(g);
    e.group = g;
  }

  /** die nächste Ausfahrt vor Streckenmeter r (für abfahrende Autos) */
  exitAhead(r, within) {
    for (const e of this.exits) if (e.rg > r && e.rg - r < within) return e;
    return null;
  }

  // ---------------------------------------------------------------- Baustellen
  updateZone(z, rP, t) {
    if (!z.group && rP > z.r0 - 800 - AHEAD) this.buildZone(z);   // Vorwarnung steht 800 m vorher
    if (z.group) {
      z.group.position.z = rP - z.r0;
      // gelbe Warnleuchten blinken im Lauflicht
      if (z.lamps) {
        const k = Math.floor(t * 6) % 6;
        if (k !== z.lampK) {
          z.lampK = k;
          for (let i = 0; i < z.lamps.count; i++) z.lamps.setColorAt(i, (i % 6 === k) ? LAMP_ON : LAMP_OFF);
          z.lamps.instanceColor.needsUpdate = true;
        }
      }
      if (z.arrow) z.arrow.visible = (t % 1) < 0.6;
    }
    if (!z.passed && rP > z.r1 + 3) {
      z.passed = true;
      this.emit('zone', z);
    }
  }

  buildZone(z) {
    const g = new THREE.Group();
    const L = (r) => -(r - z.r0);
    const closedX = laneX(z.lane);
    const outer = z.lane === 2 ? HALF : -HALF;                         // Außenkante der gesperrten Spur
    const inner = z.lane === 2 ? closedX - LW / 2 : closedX + LW / 2;  // Grenze zur offenen Spur
    const into = z.lane === 2 ? 0.35 : -0.35;                          // Baken leicht in der gesperrten Spur

    // Vorwarnung mit Entfernung: 800 m und 400 m vorher, rechts am Rand und auf der Seite der Sperrung
    const k = this.zoneKit();
    for (const [d, tx] of [[800, k.w800], [400, k.w400]]) {
      for (const x of z.lane === 2 ? [RAIL_R + 1.5] : [RAIL_R + 1.5, ROADX.RAIL_L - 1.5]) {
        const w = S.postSign(tx, 1.5, 1.93, 1.6);
        w.position.set(x, 0, L(z.r0 - d));
        g.add(w);
      }
    }
    // Ende der Baustelle: klare Freigabe
    const ende = S.postSign(k.ende, 1.0, 1.0, 1.9);
    ende.position.set(RAIL_R + 1.4, 0, L(z.r1 + 60));
    g.add(ende);

    // Leitbaken
    const pos = [];
    const taperLen = 70;
    for (let d = 0; d <= taperLen; d += 7) {
      const k = d / taperLen;
      pos.push([z.r0 + d, outer + (inner + into - outer) * k]);
    }
    for (let r = z.r0 + taperLen + 9; r < z.r1; r += 9) pos.push([r, inner + into]);
    for (let d = 0; d <= 40; d += 8) pos.push([z.r1 + d, inner + into + (outer - inner - into) * (d / 40)]);
    // Standstreifen bzw. Randstreifen am Anfang absperren
    if (z.lane === 2) for (let x = outer + 0.8; x < ROADX.EDGE_R + 0.4; x += 0.8) pos.push([z.r0 - 2, x]);
    else pos.push([z.r0 - 2, outer - 0.6]);
    z.bakes = pos;
    const panel = new THREE.PlaneGeometry(0.25, 1.0);
    const panelMat = new THREE.MeshStandardMaterial({ map: this.leitTex, roughness: 0.5, side: THREE.DoubleSide });
    const footMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.8 });
    z.lampOn = new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0xffb000, emissiveIntensity: 3 });
    const lampPos = [];
    const pi = new THREE.InstancedMesh(panel, panelMat, pos.length);
    const fi = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.12, 0.42), footMat, pos.length);
    const T = this.tmp;
    pos.forEach(([r, x], i) => {
      T.position.set(x, 0.75, L(r)); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix();
      pi.setMatrixAt(i, T.matrix);
      T.position.set(x, 0.06, L(r)); T.updateMatrix();
      fi.setMatrixAt(i, T.matrix);
      if (i % 2 === 0) lampPos.push([x, L(r)]);
    });
    // Warnleuchten: Instanzen, Lauflicht über die Farbe
    z.lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), lampPos.length);
    lampPos.forEach(([x, lz], i) => {
      T.position.set(x, 1.32, lz); T.updateMatrix();
      z.lamps.setMatrixAt(i, T.matrix);
      z.lamps.setColorAt(i, new THREE.Color(0x6a5210));
    });
    g.add(z.lamps);
    pi.castShadow = true;
    g.add(pi, fi);

    // gelbe Markierung entlang der Baustelle: durchgehend an der Sperrung, gestrichelt zwischen den offenen Spuren
    const yl = new THREE.Mesh(new THREE.PlaneGeometry(0.15, z.r1 - z.r0 - taperLen).rotateX(-Math.PI / 2), this.yellowMat);
    yl.position.set(inner - into * 0.6, 0.012, L((z.r0 + taperLen + z.r1) / 2));
    g.add(yl);
    {
      const xs = laneX(1) + (z.lane === 2 ? -LW / 2 : LW / 2);           // Grenze zwischen den beiden offenen Spuren
      const n = Math.max(1, Math.floor((z.r1 - z.r0 - 20) / 12));
      const dash = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.15, 6).rotateX(-Math.PI / 2), this.yellowMat, n);
      for (let i = 0; i < n; i++) { T.position.set(xs, 0.013, L(z.r0 + 10 + i * 12 + 3)); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix(); dash.setMatrixAt(i, T.matrix); }
      g.add(dash);
    }

    // fahrbare Absperrtafel am Anfang der Sperrung
    const trailer = new THREE.Group();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshStandardMaterial({ map: S.absperrTexture(), roughness: 0.5 }));
    board.position.set(0, 2.0, 0.02);
    const boardBack = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 0.08), new THREE.MeshStandardMaterial({ color: 0x777777 }));
    boardBack.position.set(0, 2.0, -0.05);
    boardBack.castShadow = true;
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 3.2), new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.6 }));
    base.position.set(0, 0.55, -1.4);
    base.castShadow = true;
    trailer.add(board, boardBack, base);
    // Pfeil aus Leuchten (zeigt zur offenen Seite)
    const arrow = new THREE.Group();
    const dir = z.lane === 2 ? -1 : 1;
    const dotGeo = new THREE.SphereGeometry(0.07, 8, 6);
    const pts = [];
    for (let i = -3; i <= 3; i++) pts.push([i * 0.17 * dir, 0]);
    for (let i = 1; i <= 3; i++) { pts.push([dir * 0.51 - dir * i * 0.17, i * 0.17]); pts.push([dir * 0.51 - dir * i * 0.17, -i * 0.17]); }
    for (const [x, y] of pts) {
      const d = new THREE.Mesh(dotGeo, z.lampOn);
      d.position.set(x, 2.0 + y, 0.1);
      arrow.add(d);
    }
    trailer.add(arrow);
    z.arrow = arrow;
    trailer.position.set(closedX + (z.lane === 2 ? 0.2 : -0.2), 0, L(z.r0 - 6));
    g.add(trailer);
    z.props.push({ r: z.r0 - 6 + 1.4, x: closedX, hw: 1.2, hl: 1.9 });

    // Bagger und Baumaterial im abgesperrten Bereich (innerhalb der Spur, hinter den Baken)
    if (z.r1 - z.r0 > taperLen + 120) {
      const exc = k.excavator.clone();
      const rE = z.r0 + taperLen + (z.r1 - z.r0 - taperLen) * 0.55;
      exc.position.set(closedX + (z.lane === 2 ? 0.25 : -0.25), 0, L(rE));
      exc.rotation.y = z.lane === 2 ? 0.25 : -0.25;
      g.add(exc);
      z.props.push({ r: rE, x: closedX, hw: 1.3, hl: 2.4 });
      const pile = k.material.clone();
      const rM = z.r0 + taperLen + 40;
      pile.position.set(closedX, 0, L(rM));
      g.add(pile);
      z.props.push({ r: rM, x: closedX, hw: 1.2, hl: 1.6 });
    }
    // Leitkegel in der gesperrten Spur
    const conePos = [];
    for (let r = z.r0 + taperLen + 20; r < z.r1 - 10; r += 35) conePos.push([closedX + (Math.random() - 0.5) * 1.2, L(r)]);
    const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(0.18, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0xff5a10, roughness: 0.5 }), conePos.length);
    conePos.forEach(([x, cz], i) => { T.position.set(x, 0.3, cz); T.updateMatrix(); cones.setMatrixAt(i, T.matrix); });
    cones.castShadow = true;
    g.add(cones);

    this.scene.add(g);
    z.group = g;
  }

  /** einmalig: Schildtexturen und Baustellenmodelle (Bagger, Rohre und Sand) */
  zoneKit() {
    if (this._zk) return this._zk;
    const orange = new THREE.MeshStandardMaterial({ color: 0xf08a12, roughness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.8 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1b2630, roughness: 0.2, metalness: 0.3 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x6b6f74, roughness: 0.5, metalness: 0.5 });
    const box = (w, h, d, m, x, y, zz, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, zz); o.rotation.x = rx; o.castShadow = true; return o; };
    const exc = new THREE.Group();
    exc.add(box(0.55, 0.7, 3.6, dark, -0.95, 0.35, 0), box(0.55, 0.7, 3.6, dark, 0.95, 0.35, 0));
    exc.add(box(2.3, 0.9, 2.6, orange, 0, 1.2, 0.3), box(1.0, 1.3, 1.2, orange, -0.6, 2.25, -0.1), box(0.96, 0.8, 1.16, glass, -0.6, 2.4, -0.12));
    exc.add(box(0.35, 0.4, 3.0, orange, 0.35, 2.3, -1.6, -0.55), box(0.3, 0.35, 2.2, orange, 0.35, 2.1, -3.45, 0.75), box(0.8, 0.6, 0.6, steel, 0.35, 1.05, -4.0));
    const mat = new THREE.Group();
    const sand = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.1, 14), new THREE.MeshStandardMaterial({ color: 0xa88a5e, roughness: 1 }));
    sand.position.set(0, 0.55, 0.8); sand.castShadow = true; mat.add(sand);
    const pipeG = new THREE.CylinderGeometry(0.32, 0.32, 2.6, 14).rotateX(Math.PI / 2);
    const pipeM = new THREE.MeshStandardMaterial({ color: 0x8a8f94, roughness: 0.7 });
    for (const [x, y] of [[-0.35, 0.32], [0.35, 0.32], [0, 0.88]]) { const p = new THREE.Mesh(pipeG, pipeM); p.position.set(x, y, -1.2); p.castShadow = true; mat.add(p); }
    this._zk = { w800: S.baustelleDistTexture('800 m'), w400: S.baustelleDistTexture('400 m'), ende: S.endeTexture(), excavator: exc, material: mat };
    return this._zk;
  }

  /** Berührt dein Auto eine Bake oder die Absperrtafel? */
  hitsConstruction(rP, px, hw, hl) {
    for (const z of this.zones) {
      if (rP < z.r0 - 20 || rP > z.r1 + 50) continue;
      for (const [r, x] of z.bakes) {
        if (Math.abs(r - rP) < hl + 0.2 && Math.abs(x - px) < hw + 0.2) return true;
      }
      for (const p of z.props) {
        if (Math.abs(p.r - rP) < hl + p.hl && Math.abs(p.x - px) < hw + p.hw) return true;
      }
    }
    return false;
  }
}
