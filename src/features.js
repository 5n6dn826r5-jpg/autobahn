// Alles, was fest an der Strecke steht: rechte Leitplanke, Leitpfosten, Bäume rechts,
// Ausfahrten (Schilder, Baken, Ausfahrtsspur, Abfahrt) und Baustellen.
// Positionen sind Streckenmeter r; auf dem Bildschirm gilt z = rP - r (rP = Position des Spielers).
import * as THREE from 'three';
import { ROADX, laneX, guardrailGeometry, betonwandGeometry } from './world.js?v=20261224122606';
import { asphaltTexture, grainNormalTexture } from './textures.js?v=20261224122606';
import * as S from './signs.js?v=20261224122606';
import { baustelleBauen, baustelleTakt, baustelleTeile } from './baustelle.js?v=20261224122606';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261224122606';

// interne Kennungen der 9 Ausfahrten (werden nirgends angezeigt; zählen für „9 Ausfahrten in einer Runde“)
export const CITIES = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9'];

const { HALF, RAIL_R, LW } = ROADX;
const CHUNK = 60;
const AHEAD = 600, BEHIND = 45;
const EXIT_SPACING = 2000;
export const DECEL_START = 250;       // Ausfahrtsspur beginnt 250 m vor der Ausfahrt
const RAMP_START = 60;         // ab hier biegt die Abfahrt ab
const GAP_BEFORE = 40, GAP_AFTER = 55; // Lücke der rechten Leitplanke
const PLAN = 2600;             // so weit voraus stehen Ausfahrten fest
// Vorlauf einer Baustelle: 11 s Fahrt plus Anlauf, mindestens 1300 m (500 km/h: 1830 m), siehe addZone
const LEAD_MIN = 1300, LEAD_MAX = 1900, LEAD_S = 11;
const RAMP_K = 0.00049;
export const DECEL_X = HALF + 1.6;    // Mitte der Ausfahrtsspur (auf dem Standstreifen)

const LEFT_X = -25.75;                // Leitpfosten außen an der Gegenfahrbahn

/** Leitpfosten je Land: Deutschland/Schweiz weiß mit schrägem schwarzem Feld, Japan orange, Emirate weiß-schwarz, USA schlank mit Gelb */
function leitpfosten(art) {
  const F = { de: [0.12, 1.0, [0.92, 0.92, 0.9], [0.05, 0.05, 0.05]], jp: [0.09, 0.8, [0.95, 0.32, 0.06], [0.95, 0.92, 0.88]], us: [0.07, 1.05, [0.78, 0.74, 0.66], [0.16, 0.13, 0.1]] }[art] || null;
  const [w, h, hell, dunkel] = F || [0.12, 1.0, [0.92, 0.92, 0.9], [0.05, 0.05, 0.05]];
  const teil = (y0, y1, c, schraeg = 0) => {
    const g = new THREE.BoxGeometry(w, y1 - y0, w * 0.9).translate(0, (y0 + y1) / 2, 0), p = g.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { if (schraeg) p.setY(i, p.getY(i) + p.getX(i) * schraeg); if (Math.abs(p.getY(i) - h) < 1e-4) p.setX(i, p.getX(i) * 0.7); col.set(c, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const g = mergeGeometries([teil(0, h * 0.7, hell), teil(h * 0.7, h * 0.93, dunkel, 0.5), teil(h * 0.93, h, hell)], false);
  g.computeVertexNormals();
  return g;
}

function hashRng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 1000003) / 1000003;
  };
}

/** gemeinsames Material/Geometrie: nicht freigeben, wenn eine Ausfahrt oder Baustelle verschwindet */
export const behalten = (o) => { if (o?.userData) o.userData.behalten = true; return o; };
/** Gruppe aus der Szene nehmen und Grafikspeicher freigeben (Geometrien, Materialien, eigene Texturen) */
export function entsorgen(group) {
  if (!group) return;
  group.parent?.remove(group);
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry && !o.geometry.userData.behalten) o.geometry.dispose();
    for (const m of [].concat(o.material || [])) {
      if (m.userData.behalten) continue;
      for (const k of ['map', 'emissiveMap', 'normalMap']) if (m[k] && !m[k].userData.behalten) m[k].dispose();
      m.dispose();
    }
  });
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
    this.reserved = [];           // belegte Abschnitte [von, bis] (Tunnel), Baustellen weichen aus
    this.shoulderRes = [];        // belegte Abschnitte auf dem Standstreifen (Panne, Blitzer, Kontrolle), gepflegt von shoulder.js
    this.neueAusfahrten = [];     // für landscape.js: hier muss schon gebautes Gelände frei gemacht werden
    this.setSeed(null);
    this.v = 0; this.lastRP = null;

    // gemeinsame Instanz-Meshes für die rechte Seite: liegen in einer Gruppe, die pro Bild nur verschoben wird
    this.seite = new THREE.Group(); this.seiteBase = 0; this.seiteKey = '';
    scene.add(this.seite);
    this.railInst = new THREE.InstancedMesh(guardrailGeometry(1, -1), assets.steel, 40);
    this.wallInst = new THREE.InstancedMesh(betonwandGeometry(10, -1), assets.beton, 96);
    this.postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.72, 0.06), assets.postMat, 420);
    this.railInst.castShadow = this.railInst.receiveShadow = this.postInst.castShadow = this.wallInst.castShadow = this.wallInst.receiveShadow = true;
    const pfMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    this.pfInst = [new THREE.InstancedMesh(leitpfosten('de'), pfMat, 40), new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.16, 0.03), assets.reflMat, 40)];
    this.pfInst[0].castShadow = true;
    for (const m of [this.railInst, this.wallInst, this.postInst, ...this.pfInst]) {
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.seite.add(m);
    }
    this.crownInst = []; this.trunkInst = { visible: false };     // früher: Bäume rechts (jetzt landscape.js), main.js spricht sie noch an
    this.tmp = new THREE.Object3D();
    this.wallWorld = false;
    assets.onLook = (P) => this.setWorld(P);

    // Texturen/Materialien für Ausfahrten: derselbe Asphalt wie die Fahrbahn (Ton, Nässe, Schatten)
    const plain = behalten(asphaltTexture({ px: 1024, width: 8, period: 8, xMin: 0, solid: [], dashed: [], dashLen: 0, lanes: [], shoulders: [] }, assets.aniso));
    plain.wrapS = plain.wrapT = THREE.RepeatWrapping;
    this.rampMat = behalten(new THREE.MeshStandardMaterial({
      map: plain, normalMap: behalten(grainNormalTexture(256, 6, 9, assets.aniso)), normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.86,
    }));
    this.rampMat.normalMap.wrapS = this.rampMat.normalMap.wrapT = THREE.RepeatWrapping;
    this.rampMat.normalMap.repeat.set(5.7, 5.7);        // Körnung so fein wie auf der Fahrbahn (Kacheln von 8 m in den uv)
    assets.patchAsphalt?.(this.rampMat, 2);
    this.lineMat = behalten(new THREE.MeshStandardMaterial({ color: 0xcfcfca, roughness: 0.7 }));
    this.grauMat = behalten(new THREE.MeshStandardMaterial({ color: 0x8d949a, roughness: 0.6 }));
    behalten(assets.steel); behalten(assets.postMat); behalten(assets.beton);
    this.tex = new Map();       // feste Schildbilder, je Schildfarbe einmal
    setTimeout(() => this.rampenForm(), 1200);      // in Ruhe nach dem Start, nicht während der Fahrt
  }

  /** feste Schildtextur (einmal gemalt); wechselt die Schildfarbe der Welt, werden die alten freigegeben */
  bild(key, fn) {
    if (this.texCol !== S.SIGN_BLUE) { for (const t of this.tex.values()) t.dispose(); this.tex.clear(); this.texCol = S.SIGN_BLUE; }
    if (!this.tex.has(key)) this.tex.set(key, behalten(fn()));
    return this.tex.get(key);
  }

  /** Aussehen der rechten Seite je Welt: Betonwand oder Planke, Form der Leitpfosten */
  setWorld(P) {
    this.wallWorld = P.look?.rail === 'beton';
    this.pfInst[0].geometry.dispose();
    this.pfInst[0].geometry = leitpfosten(P.look?.pfosten || 'de');
    this.seiteKey = '';
  }

  /** Zufallsstrom für Ausfahrten und Baustellen: gleicher Startwert = gleiche Strecke (Zeitrennen, 1v1); null = frei */
  setSeed(seed) {
    this.seed = seed ?? null;
    const strom = (k) => (this.seed === null ? Math.random : hashRng((Math.floor(this.seed) % 1000003) * 7 + k));
    this.rndExit = strom(1); this.rndZone = strom(2);
  }

  on(ev, fn) { this.listeners[ev].push(fn); }
  emit(ev, ...a) { for (const f of this.listeners[ev]) f(...a); }

  // ---------------------------------------------------------------- Ablauf
  startRun(rP) {
    this.clear();
    this.setSeed(this.seed);
    this.running = true; this.lastRP = null; this.v = 0;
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
    for (const e of this.exits) entsorgen(e.group);
    for (const z of this.zones) entsorgen(z.group);
    this.exits = [];
    this.zones = [];
    this.chunks.clear(); this.seiteKey = '';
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
    if (this.lastRP !== null && dt > 0) this.v += (Math.max(0, (rP - this.lastRP) / dt) - this.v) * Math.min(1, dt * 3);
    this.lastRP = rP;
    if (this.running) this.schedule(rP);
    for (const e of this.exits) this.updateExit(e, rP);
    for (const z of this.zones) this.updateZone(z, rP, t);
    if (this.exits.some((e) => rP > e.rg + 320)) this.exits = this.exits.filter((e) => {      // neue Liste nur, wenn etwas wegfällt
      if (rP > e.rg + 320) { entsorgen(e.group); return false; }
      return true;
    });
    if (this.zones.some((z) => rP > z.r1 + 120)) this.zones = this.zones.filter((z) => {
      if (rP > z.r1 + 120) { entsorgen(z.group); return false; }
      return true;
    });
  }

  schedule(rP) {
    // Ausfahrten ~2 km Abstand, Städte der Reihe nach
    while (this.nextExitR < rP + PLAN) {
      const city = CITIES[this.cityIdx % CITIES.length], rg = this.nextExitR;
      this.exits.push({ rg, city, num: (this.cityIdx % CITIES.length) + 1, group: null, passed: false });
      this.cityIdx++;
      this.nextExitR += EXIT_SPACING + (this.rndExit() * 2 - 1) * 150;
      // sehr nah gesetzt (Übung, Leitstelle): schon gebaute Stücke an der Rampe neu aufbauen
      if (rg < rP + AHEAD + 200) { for (const k of [...this.chunks.keys()]) if (k * CHUNK < rg + 120 && (k + 1) * CHUNK > rg - 120) this.chunks.delete(k); this.seiteKey = ''; this.neueAusfahrten.push(rg); }
    }
    // Baustellen: ohne Event-System von selbst ab ~6 km; mit Event-System nur, wenn das Event sie anfordert
    if (this.autoZones && rP + LEAD_MAX > this.nextZoneR) this.addZone(rP, this.nextZoneR, this.rndZone);
  }

  /** Vorlauf bis zum Beginn der Sperrung: reicht auch bei 500 km/h für 11 s */
  leadFor(v = this.v) { return Math.min(LEAD_MAX, Math.max(LEAD_MIN, v * LEAD_S + 300)); }

  /** Ende des ersten Abschnitts, der einer Baustelle [r0, r1] samt Vorfeld im Weg liegt, sonst null */
  zoneKonflikt(r0, r1) {
    for (const rg of [...this.exits.map((e) => e.rg), this.nextExitR]) if (r0 - 250 < rg + 120 && r1 + 300 > rg - DECEL_START - 60) return rg + 120 + 251;
    for (const [a, b] of this.reserved) if (r0 - 1240 < b && r1 + 120 > a) return b + 1241;    // Tunnel: nie überlagern, auch die Vorwarnschilder stehen danach
    for (const [a, b] of this.shoulderRes) if (r0 - 160 < b && r1 + 120 > a) return b + 161;
    for (const z of this.zones) if (r0 - 900 < z.r1 && r1 + 900 > z.r0) return z.r1 + 901;
    return null;
  }

  /** Baustelle anlegen: rechtzeitig angekündigt, nie an einer Ausfahrt, im Tunnel oder an einem Hindernis auf dem Standstreifen */
  addZone(rP, at = rP + LEAD_MIN, rnd = this.rndZone) {
    const len = 300 + rnd() * 260;      // Länge variiert (Sperrseite unten); immer nur eine von drei Spuren gesperrt
    const lane = rnd() < 0.55 ? 2 : 0;
    let r0 = Math.max(at, rP + this.leadFor());
    for (let i = 0; i < 40; i++) { const next = this.zoneKonflikt(r0, r0 + len); if (next === null) break; r0 = next; }
    const zone = { r0, r1: r0 + len, lane, group: null, passed: false, bakes: [], props: [], seed: Math.floor(r0) };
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
    ch = { rails: [], posts: [], pf: [] };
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
    for (let r = Math.ceil(r0 / 50) * 50; r < r1; r += 50) { if (!this.gapAt(r)) ch.pf.push([r, RAIL_R + 0.6]); ch.pf.push([r, LEFT_X]); }
    this.chunks.set(c, ch);
    return ch;
  }

  updateRoadside(rP) {
    const c0 = Math.floor((rP - BEHIND) / CHUNK), c1 = Math.floor((rP + AHEAD) / CHUNK), key = c0 + '|' + c1;
    if (key !== this.seiteKey) {
      // nur neu setzen, wenn ein Stück dazukommt; dazwischen verschiebt sich die Gruppe
      this.seiteKey = key; const base = this.seiteBase = c0 * CHUNK;
      for (const k of [...this.chunks.keys()]) if (k < c0 - 1 || k > c1 + 1) this.chunks.delete(k);
      const T = this.tmp, wall = this.wallWorld;
      let nr = 0, nw = 0, np = 0, nf = 0;
      T.rotation.set(0, 0, 0);
      const setz = (m, i, x, y, z, sz = 1) => { T.position.set(x, y, z); T.scale.set(1, 1, sz); T.updateMatrix(); m.setMatrixAt(i, T.matrix); };
      for (let c = c0; c <= c1; c++) {
        const ch = this.chunk(c);
        for (const [a, b] of ch.rails) {
          if (!wall) { if (nr < 40) setz(this.railInst, nr++, RAIL_R, 0.6, base - b, b - a); continue; }
          for (let r = a, n = Math.max(1, Math.round((b - a) / 10)), l = (b - a) / n; n > 0; n--, r += l) if (nw < 96) setz(this.wallInst, nw++, RAIL_R, 0, base - r - l, l / 10);
        }
        if (!wall) for (const r of ch.posts) if (np < 420) setz(this.postInst, np++, RAIL_R + 0.08, 0.36, base - r);
        for (const [r, x] of ch.pf) if (nf < 40) { const y = wall ? 0.62 : 0; setz(this.pfInst[0], nf, x, y, base - r); setz(this.pfInst[1], nf++, x, y + 0.82, base - r + 0.055); }
      }
      this.railInst.count = nr; this.wallInst.count = nw; this.postInst.count = np;
      for (const m of this.pfInst) m.count = nf;
      for (const m of [this.railInst, this.wallInst, this.postInst, ...this.pfInst]) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; }
    }
    this.seite.position.z = rP - this.seiteBase;
  }

  // ---------------------------------------------------------------- Ausfahrten
  /** fertige Gruppe zeigen, sobald ihre Shader im Hintergrund übersetzt sind */
  zeigen(g) { g.visible = true; this.a.vorwaermen?.(g); }
  updateExit(e, rP) {
    if (!e.fertig && rP > e.rg - 1000 - AHEAD) {
      // ein Bauschritt pro Aufruf (kein Ruckler); wird es knapp, alles auf einmal
      if (!e.bau) { e.group = new THREE.Group(); e.group.visible = false; this.scene.add(e.group); e.bau = this.buildExit(e, e.group); }
      do { if (e.bau.next().done) { e.fertig = true; e.bau = null; this.zeigen(e.group); } } while (!e.fertig && rP > e.rg - 1000 - 430);
    }
    if (e.group) e.group.position.z = rP - e.rg;
    if (!e.passed && rP >= e.rg) {
      e.passed = true;
      this.emit('exit', e);
    }
  }

  /** Fahrbahn, Linien, Planke und Pfosten der Abfahrt: bei jeder Ausfahrt gleich, deshalb einmal gebaut (vor der ersten Fahrt)
   *  und von allen geteilt. Maße ab der Ausfahrt (z = 0). Liefert [Form, Material, wirft Schatten, empfängt Schatten] */
  rampenForm() {
    if (this.rampe) return this.rampe;
    const e = { rg: 0 }, L = (r) => -r, out = [];
    // Ausfahrtsspur: Breitstrich statt durchgezogener Linie, Randlinie außen
    const len = DECEL_START - GAP_BEFORE + 10;
    const flaeche = new THREE.PlaneGeometry(ROADX.EDGE_R + 0.45 - HALF + 0.06, len).rotateX(-Math.PI / 2);
    {
      const uvA = flaeche.attributes.uv;
      const ow = ROADX.EDGE_R + 0.45 - HALF + 0.06;
      for (let i = 0; i < uvA.count; i++) uvA.setXY(i, uvA.getX(i) * ow / 8, uvA.getY(i) * len / 8);
    }
    out.push([flaeche.translate((HALF - 0.06 + ROADX.EDGE_R + 0.45) / 2, 0.004, L(e.rg - DECEL_START + len / 2)), this.rampMat, 0, 1]);
    const dashes = [];
    for (let r = e.rg - DECEL_START; r < e.rg - GAP_BEFORE; r += 12) {
      dashes.push(new THREE.PlaneGeometry(0.3, 6).rotateX(-Math.PI / 2).translate(HALF + 0.15, 0.008, L(r + 3)));
    }
    out.push([mergeGeometries(dashes, false), this.lineMat, 0, 0]);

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
    out.push([rg, this.rampMat, 0, 1]);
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
      out.push([mergeGeometries(list, false), k === 'rail' ? this.a.steel : this.lineMat, k === 'rail', 0]);
    }
    {
      const posts = [];
      for (let i = 1; i < pts.length; i += 1) {
        const [, , ox, orr] = lineR[i];
        if (orr > e.rg - GAP_BEFORE - 2) posts.push(new THREE.BoxGeometry(0.1, 0.72, 0.06).translate(ox + 0.08, 0.36, L(orr)));
      }
      if (posts.length) out.push([mergeGeometries(posts, false), this.a.postMat, 1, 0]);
    }
    for (const t of out) behalten(t[0]);
    return (this.rampe = out);
  }

  * buildExit(e, g) {
    const L = (r) => -(r - e.rg);           // lokale z-Position zu Streckenmeter r

    // 1000 m: Ankündigungstafel
    const annT = S.announcementTexture(e.num); yield;
    const ann = S.postSign(annT, 3.6, 1.8, 2.2);
    ann.position.set(RAIL_R + 2.6, 0, L(e.rg - 1000));
    g.add(ann);
    yield;
    // 500 m: Schilderbrücke – geradeaus und Ausfahrt
    const gerade = this.bild('geradeaus', S.straightTexture); yield;
    const tafel = S.exitBoardTexture(e.num, '500 m'); yield;
    const gt = S.gantry(ROADX.RAIL_L - 0.7, RAIL_R + 1.2, [
      { tex: gerade, x: -1.9, w: 4.6 },
      { tex: tafel, x: laneX(2) + 0.9, w: 4.4 },
    ]);
    gt.position.z = L(e.rg - 500);
    g.add(gt);
    yield;
    // 300/200/100 m: Ankündigungsbaken
    const rueck = [];
    [300, 200, 100].forEach((d, i) => {
      const n = 3 - i, face = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.0), new THREE.MeshStandardMaterial({ map: this.bild('bake' + n, () => S.bakeTexture(n)), roughness: 0.5 }));
      face.position.set(RAIL_R + 0.9, 1.25, L(e.rg - d) + 0.03);
      rueck.push(new THREE.BoxGeometry(0.5, 2.0, 0.05).translate(RAIL_R + 0.9, 1.25, L(e.rg - d)), new THREE.BoxGeometry(0.09, 0.3, 0.09).translate(RAIL_R + 0.9, 0.15, L(e.rg - d)));
      g.add(face);
    });
    const rk = new THREE.Mesh(mergeGeometries(rueck, false), this.grauMat); rk.castShadow = true; g.add(rk);
    yield;

    // Ausfahrtsspur, Abfahrt, Randlinien und Leitplanke
    for (const [form, mat, wirft, empf] of this.rampenForm()) { const m = new THREE.Mesh(form, mat); m.castShadow = !!wirft; m.receiveShadow = !!empf; g.add(m); }
    yield;
    // Anpralldämpfer an der Spitze (gelb-schwarz)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.8, 1.2), new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.5 }));
    nose.position.set(RAIL_R, 0.4, L(e.rg + GAP_AFTER - 0.6));
    nose.castShadow = true;
    g.add(nose);
    // Zeichen 333 „Ausfahrt“ an der Spitze
    this.bild('ausfahrt', S.ausfahrtTexture); yield;
    const aus = S.postSign(this.bild('ausfahrt', S.ausfahrtTexture), 2.6, 0.98, 1.4);
    aus.position.set(RAIL_R + 1.4, 0, L(e.rg + GAP_AFTER + 2));
    g.add(aus);

  }

  /** die nächste Ausfahrt vor Streckenmeter r (für abfahrende Autos) */
  exitAhead(r, within) {
    for (const e of this.exits) if (e.rg > r && e.rg - r < within) return e;
    return null;
  }

  // ---------------------------------------------------------------- Baustellen
  updateZone(z, rP, t) {
    if (!z.fertig && rP > z.r0 - 1200 - AHEAD) {        // erste Vorwarnung steht 1200 m vorher
      if (!z.bau) { z.group = new THREE.Group(); z.group.visible = false; this.scene.add(z.group); z.bau = baustelleBauen(this, z, rP); }
      do { if (z.bau.next().done) { z.fertig = true; z.bau = null; this.zeigen(z.group); } } while (!z.fertig && (rP > z.r0 - 1200 - 460 || !this.running));
    }
    if (z.group) { z.group.position.z = rP - z.r0; baustelleTakt(z, t, this); }
    if (!z.passed && rP > z.r1 + 3) z.passed = true;
    // Gutschrift erst hinter der letzten Bake und nur ohne Berührung (auch nach Herz oder Rettung)
    if (!z.gemeldet && rP > z.r1 + 50) { z.gemeldet = true; if (!z.touched) this.emit('zone', z); }
  }

  /** einmalig: Bilder, Materialien und Modelle der Baustellen */
  zoneKit() { return this._zk || (this._zk = baustelleTeile()); }

  /** Berührt dein Auto eine Bake oder die Absperrtafel? */
  hitsConstruction(rP, px, hw, hl) {
    for (const z of this.zones) {
      if (rP < z.r0 - 20 || rP > z.r1 + 50) continue;
      for (const [r, x] of z.bakes) {
        if (Math.abs(r - rP) < hl + 0.2 && Math.abs(x - px) < hw + 0.2) return (z.touched = true);
      }
      for (const p of z.props) {
        if (Math.abs(p.r - rP) < hl + p.hl && Math.abs(p.x - px) < hw + p.hw) return (z.touched = true);
      }
    }
    return false;
  }
}
