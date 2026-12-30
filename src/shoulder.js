// HIGHWAY OVERDOSE – Ereignisse auf dem Standstreifen: mobiler Blitzer, Pannenautos und Polizeikontrollen.
// Alle blockieren den Standstreifen (Kollision wie bei Baustellen), die drei Fahrspuren bleiben frei.
// Positionen sind Streckenmeter r; auf dem Bildschirm gilt z = rP - r (wie features.js).
import * as THREE from 'three';
import { ROADX } from './world.js?v=20261230164407';
import { SHOULDER_EVENTS as SE, KONTROLLVERLUST } from './config.js?v=20261230164407';
import { buildCar, setHazard, TRAFFIC_COLORS, TRAFFIC_TYPES } from './cars.js?v=20261230164407';
import { pickLook, setLook, eigeneReifen } from './npccars.js?v=20261230164407';
import { damageCar, repairCar } from './damage.js?v=20261230164407';
import { DECEL_START } from './features.js?v=20261230164407';
import { buildPoliceCar, policeLights } from './police.js?v=20261230164407';

const { HALF } = ROADX;
const CONTROL_BACK = 12;     // m: so weit reicht eine Kontrolle hinter das angehaltene Auto (Streifenwagen), Schätzwert vor dem Aufbau
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const weighted = (obj, rnd = Math.random) => {
  let x = rnd() * Object.values(obj).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries(obj)) { x -= w; if (x <= 0) return k; }
  return Object.keys(obj)[0];
};
/** Zufallsstrom für die Planung; mit Startwert (Zeitrennen, 1v1) für alle gleich */
function strom(seed) {
  if (seed === null || seed === undefined) return Math.random;
  let s = (Math.floor(seed) * 2654435761 + 977) >>> 0 || 5;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; };
}
/** eigene Teile eines Standstreifen-Autos freigeben (Kennzeichen-Texturen, Kopien der Form); gemeinsame Formen bleiben */
function freeCar(car) {
  repairCar(car);
  const pl = car.plate;
  for (const s of pl ? [pl.rear, pl.front] : []) if (s) { s.tex.dispose(); s.mesh.material.dispose(); }
}

// weicher runder Lichtfleck für Blitz und Lichtschein
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 2, 64, 64, 63);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class ShoulderEvents {
  constructor(scene, features, fx) {
    this.scene = scene;
    this.features = features;
    this.fx = fx;
    this.list = [];
    this.nextR = Infinity;
    this.running = false;
    this.polPool = [];          // Streifenwagen der Kontrollen: werden wiederverwendet
    this.obs = [];              // Stehendes für die Polizei-Verfolgung (obstacles)
    const glow = glowTexture();
    this.mats = {
      trailer: new THREE.MeshStandardMaterial({ color: 0x2b2e34, roughness: 0.55, metalness: 0.25 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.3, metalness: 0.4 }),
      tire: new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.9 }),
      stripe: new THREE.MeshStandardMaterial({ color: 0xd8dce0, roughness: 0.4, emissive: 0x30343a }),
      lensOff: new THREE.MeshStandardMaterial({ color: 0x1a0606, roughness: 0.15, metalness: 0.5 }),
      lensOn: new THREE.MeshBasicMaterial({ color: 0xfff2f2 }),
      triRed: new THREE.MeshStandardMaterial({ color: 0xe0101c, emissive: 0x6a0408, roughness: 0.35, side: THREE.DoubleSide }),
      triOrange: new THREE.MeshStandardMaterial({ color: 0xff4a1c, emissive: 0x7a1a06, roughness: 0.5, side: THREE.DoubleSide }),
      triFoot: new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.6 }),
      flare: new THREE.SpriteMaterial({ map: glow, color: 0xff3a46, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
      pool: new THREE.MeshBasicMaterial({ map: glow, color: 0xff5a64, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    };
    // Warndreieck: rote Außenkante, leuchtend rot-oranger Innenring, Mitte offen
    const tri = (side) => { const h = side * Math.sqrt(3) / 2; const s = new THREE.Shape(); s.moveTo(-side / 2, 0); s.lineTo(side / 2, 0); s.lineTo(0, h); s.closePath(); return s; };
    const ring = (outer, inner, lift) => {
      const s = tri(outer);
      const dy = (outer - inner) * Math.sqrt(3) / 6;     // Innenloch mittig (gleicher Schwerpunkt)
      s.holes.push(new THREE.Path(tri(inner).getPoints().map((p) => new THREE.Vector2(p.x, p.y + dy))));
      return new THREE.ShapeGeometry(s).translate(0, lift, 0);
    };
    this.triGeo = [ring(0.78, 0.6, 0.06), ring(0.6, 0.36, 0.06)];
    this.geo = {
      body: new THREE.BoxGeometry(1.6, 1.15, 2.4),
      wheel: new THREE.CylinderGeometry(0.3, 0.3, 0.2, 14).rotateZ(Math.PI / 2),
      bar: new THREE.BoxGeometry(0.1, 0.1, 1.1),
      head: new THREE.BoxGeometry(0.9, 0.55, 0.7),
      lens: new THREE.PlaneGeometry(0.32, 0.26),
      stripe: new THREE.PlaneGeometry(1.5, 0.12),
      foot: new THREE.BoxGeometry(0.5, 0.03, 0.08),
      pool: new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    };
  }

  startRun(rP) {
    this.clear();
    this.running = true;
    this.rnd = strom(this.features.seed);
    this.nextR = rP + SE.firstAfter[0] + this.rnd() * (SE.firstAfter[1] - SE.firstAfter[0]);
  }

  stopRun() { this.running = false; this.clear(); }

  clear() {
    for (const e of this.list) this.drop(e);
    this.list = [];
    this.nextR = Infinity;
    this.features.shoulderRes = [];
  }

  drop(e) {
    if (e.group) this.scene.remove(e.group);
    if (e.tri) this.scene.remove(e.tri);
    if (e.pol) {
      // Streifenwagen zurück in den Vorrat (heil, Blaulicht aus)
      e.pol.car.group.parent?.remove(e.pol.car.group);
      repairCar(e.pol.car);
      policeLights(e.pol, 0, false);
      this.polPool.push(e.pol);
      e.pol = null;
    }
    if (e.car) { freeCar(e.car); e.car = null; }
    // Leuchtmaterialien aufheben statt freigeben: mit dem letzten verschwindet das Shaderprogramm, der nächste Blitzer übersetzt es mitten in der Fahrt neu
    if (e.fx) { (this.fxFrei ||= []).push([e.fx.flare.material, e.fx.pool.material]); e.fx = null; }
    e.group = null; e.tri = null; e.parts = null; e.danach = null;
  }

  /** Kontrollverlust: Blitzer und Pannenautos im Bereich [from, to] (Streckenmeter) entfernen; unbuiltOnly: nur noch nicht sichtbare */
  clearAhead(from, to, unbuiltOnly = false) {
    const keep = [];
    for (const e of this.list) {
      const inside = e.r - (e.triD || 0) < to && e.r > from;
      if (inside && (!unbuiltOnly || !e.group)) this.drop(e);
      else keep.push(e);
    }
    const n = this.list.length - keep.length;
    this.list = keep;
    this.features.shoulderRes = this.list.map((x) => this.span(x));
    return n;
  }

  /** belegter Abschnitt eines Ereignisses (mit Dreieck davor) */
  span(e) { return [e.r - (e.triD || 0) - 15, e.r + 15]; }

  /** frei von Ausfahrten, Baustellen und anderen Ereignissen? sonst die Stelle, ab der es wieder passt */
  blockedUntil(a, b) {
    const F = this.features;
    const exits = [...F.exits.map((x) => x.rg), F.nextExitR];
    for (const rg of exits) if (a < rg + SE.exitClear[1] && b > rg - DECEL_START - SE.exitClear[0]) return rg + SE.exitClear[1] + (b - a);
    for (const [p, q] of F.reserved) if (a < q + 20 && b > p - 20) return q + 20 + (b - a);      // nicht in der Tunnelröhre
    for (const z of F.zones) if (a < z.r1 + SE.zoneClear[1] && b > z.r0 - SE.zoneClear[0]) return z.r1 + SE.zoneClear[1] + (b - a);
    for (const e of this.list) { const [s0, s1] = this.span(e); if (a < s1 + 60 && b > s0 - 60) return s1 + 60 + (b - a); }
    return 0;
  }

  /** neues Ereignis an Streckenmeter r (kind: 'blitzer' | 'panne' | 'kontrolle'; variant für Pannenautos) */
  spawn(kind, r, variant, speed = 40) {
    const e = { kind, r, group: null, tri: null, done: false, t: 0 };
    if (kind === 'panne') {
      e.variant = variant || weighted(SE.variants);
      e.typ = this.rnd ? this.rnd() : Math.random(); e.lage = this.rnd ? this.rnd() : Math.random();      // Trefferfläche: mit Startwert für alle gleich
      e.triD = Math.min(SE.triangleMax, Math.max(SE.triangle, speed * SE.triangleSec));
    } else if (kind === 'kontrolle') e.triD = CONTROL_BACK;   // Streifenwagen steht hinter dem angehaltenen Auto
    this.list.push(e);
    this.features.shoulderRes = this.list.map((x) => this.span(x));
    return e;
  }

  plan(rP, speed) {
    while (this.running && rP + SE.planAhead > this.nextR) {
      let r = Math.max(this.nextR, rP + SE.minAhead);
      const kind = weighted(SE.share, this.rnd);
      const back = (kind === 'panne' ? SE.triangleMax : kind === 'kontrolle' ? CONTROL_BACK : 0) + 15;
      for (let i = 0; i < 8; i++) {
        const until = this.blockedUntil(r - back, r + 15);
        if (!until) break;
        r = until;
      }
      if (this.blockedUntil(r - back, r + 15)) { this.nextR = r + 200; continue; }   // später noch einmal versuchen
      this.spawn(kind, r, kind === 'panne' ? weighted(SE.variants, this.rnd) : null, speed);
      this.nextR = r + SE.minGap + this.rnd() * SE.extraGap;
    }
  }

  // ------------------------------------------------------------ Aufbau
  buildBlitzer(e) {
    const g = new THREE.Group();
    const M = this.mats, G = this.geo;
    const body = new THREE.Mesh(G.body, M.trailer);
    body.position.set(0, 0.95, 0);
    body.castShadow = true;
    const head = new THREE.Mesh(G.head, M.trailer);
    head.position.set(-0.2, 1.8, 0.5);
    head.rotation.y = -0.18;               // schaut leicht zur Fahrbahn
    head.castShadow = true;
    // Messkamera und Blitz auf der Seite, von der die Autos kommen (+z, zum Spieler)
    const lens = new THREE.Mesh(G.lens, M.lensOff);
    lens.position.set(-0.18, 1.86, 0.86);
    lens.rotation.y = -0.18;
    const flashWin = new THREE.Mesh(G.lens, M.lensOff);
    flashWin.position.set(-0.18, 1.4, 1.215);
    flashWin.scale.set(1.2, 1.1, 1);
    const w1 = new THREE.Mesh(G.wheel, M.tire); w1.position.set(-0.86, 0.3, 0.1);
    const w2 = new THREE.Mesh(G.wheel, M.tire); w2.position.set(0.86, 0.3, 0.1);
    const bar = new THREE.Mesh(G.bar, M.dark); bar.position.set(0, 0.45, -1.7);
    const st1 = new THREE.Mesh(G.stripe, M.stripe); st1.position.set(0, 0.55, 1.205);
    g.add(body, head, lens, flashWin, w1, w2, bar, st1);
    // Blitz: Leuchten am Gerät, Lichtschein drumherum und auf der Straße (kein Vollbild)
    const [leucht, schein] = this.fxFrei?.pop() || [M.flare.clone(), M.pool.clone()];
    leucht.opacity = M.flare.opacity; schein.opacity = M.pool.opacity;
    const flare = new THREE.Sprite(leucht);
    flare.position.set(-0.3, 1.6, 1.4);
    flare.scale.set(3.2, 3.2, 1);
    const pool = new THREE.Mesh(G.pool, schein);
    pool.position.set(-1.6, 0.03, 0.6);
    pool.scale.set(SE.flashRadius * 2, 1, SE.flashRadius * 2);
    pool.renderOrder = 3;
    g.add(flare, pool);
    e.fx = { lens, flashWin, flare, pool };
    e.x = HALF + 0.45 + 0.8;
    e.parts = [{ dr: 0, x: e.x, hw: 0.85, hl: 1.25 }];
    g.position.x = e.x;
    return g;
  }

  buildPanne(e) {
    const type = TRAFFIC_TYPES[Math.floor((e.typ ?? Math.random()) * TRAFFIC_TYPES.length)];
    const car = buildCar(type, pick(TRAFFIC_COLORS), { code: true });
    setLook(car, pickLook({}, type, Math.floor((e.typ ?? 0) * 7e6)));      // nur aus dem Seed: e.r hängt an der Vorgeschichte des Spielers, im 1v1 sähe jeder ein anderes Auto
    if (e.variant === 'reifen') eigeneReifen(car);
    car.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    e.car = car;
    e.x = HALF + 0.45 + car.wid / 2 + (e.lage ?? Math.random()) * 0.25;
    e.parts = [{ dr: 0, x: e.x, hw: car.wid / 2, hl: car.len / 2, car }];
    const L = car.len, W = car.wid;
    // Verformen kommt ein Bild später dran: Auto bauen und verbiegen zusammen war als Ruckler messbar
    if (e.variant === 'reifen') { const left = Math.random() < 0.6, rear = Math.random() < 0.6; e.danach = () => this.flatTire(car, left, rear); }
    else if (e.variant === 'unfall') {
      // Auffahrunfall hinten oder Anprall vorn: Delle, Stoßstange, kaputte Leuchte (nur diese Instanz)
      const rear = Math.random() < 0.55;
      const side = Math.random() < 0.5 ? -1 : 1;
      e.danach = () => damageCar(car, new THREE.Vector3(side * W * 0.28, 0.55, rear ? L / 2 : -L / 2), new THREE.Vector3(-side * 0.25, 0, rear ? -1 : 1), 0.38, true);
    }
    e.hood = { x: 0, y: 0.95, z: -L / 2 + 0.75 };
    car.group.position.x = e.x;
    if (e.variant !== 'brand') setHazard(car, true);
    return car.group;
  }

  /** platter Reifen: Reifen unten abgeflacht, Auto auf dieser Seite abgesenkt (eigene Kopie der Form) */
  flatTire(car, left, rear) {
    const m = car.meshes.tire;
    if (!car.orig) { car.orig = {}; car.origMat = {}; }
    car.orig.tire = m.geometry;
    m.geometry = m.geometry.clone();
    // nur die flachgedrückten Punkte anfassen (Reifen steht auf: Fläche zeigt nach unten); alle Normalen neu zu rechnen ruckelte
    const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
    if (!car.orig.tire.boundingBox) car.orig.tire.computeBoundingBox();
    const bb = car.orig.tire.boundingBox;
    const r = (bb.max.y - bb.min.y) / 2, cy = (bb.max.y + bb.min.y) / 2;
    const floor = cy - r * 0.5;
    const P = p.array, N = n && n.array;      // direkt in den eigenen Kopien rechnen
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      if (y >= floor || (left ? x > 0 : x < 0) || (rear ? z < 0 : z > 0)) continue;
      P[i + 1] = floor; P[i] = x + (left ? -1 : 1) * 0.035 * (floor - y) / (r * 0.5);
      if (N && Math.abs(N[i]) < 0.7) { N[i] = 0; N[i + 1] = -1; N[i + 2] = 0; }
    }
    p.needsUpdate = true; if (n) n.needsUpdate = true;
    const drop = r * 0.5;
    car.body.rotation.z = (left ? 1 : -1) * drop / car.wid;
    car.body.rotation.x = (rear ? 1 : -1) * drop / car.len;
    car.body.position.y = -drop * 0.25;
  }

  buildTriangle() {
    const g = new THREE.Group();
    const a = new THREE.Mesh(this.triGeo[0], this.mats.triRed);
    const b = new THREE.Mesh(this.triGeo[1], this.mats.triOrange);
    b.position.z = 0.004;
    const f1 = new THREE.Mesh(this.geo.foot, this.mats.triFoot); f1.position.set(0, 0.015, -0.1);
    g.add(a, b, f1);
    a.rotation.x = b.rotation.x = -0.12;   // leicht nach hinten geneigt
    a.castShadow = true;
    return g;
  }

  /** Polizeikontrolle: angehaltenes Auto (Warnblinker) vorn, Streifenwagen mit Blaulicht dahinter (zum Spieler hin) */
  buildKontrolle(e) {
    const g = new THREE.Group();
    const car = buildCar(pick(TRAFFIC_TYPES), pick(TRAFFIC_COLORS), { code: true });
    setLook(car, pickLook({}, car.type, Math.floor(e.r || 0)));
    const pol = this.polPool.pop() || buildPoliceCar();
    pol.car.group.visible = true;
    e.car = car;
    e.pol = pol;
    const xCar = HALF + 0.45 + car.wid / 2 + Math.random() * 0.2;
    const xPol = HALF + 0.35 + pol.car.wid / 2 + Math.random() * 0.15;    // Streifenwagen etwas weiter links: schirmt ab
    const dz = car.len / 2 + SE.controlGap + pol.car.len / 2;
    car.group.position.set(xCar, 0, 0);
    car.group.rotation.set(0, (Math.random() - 0.5) * 0.04, 0);
    pol.car.group.position.set(xPol, 0, dz);
    pol.car.group.rotation.set(0, (Math.random() - 0.5) * 0.04, 0);
    g.add(car.group, pol.car.group);
    e.x = xCar;
    e.triD = dz + pol.car.len / 2 + 1;
    e.parts = [
      { dr: 0, x: xCar, hw: car.wid / 2, hl: car.len / 2, car },
      { dr: -dz, x: xPol, hw: pol.car.wid / 2, hl: pol.car.len / 2, car: pol.car },
    ];
    setHazard(car, true);
    policeLights(pol, 0);
    return g;
  }

  build(e) {
    e.group = e.kind === 'blitzer' ? this.buildBlitzer(e) : e.kind === 'kontrolle' ? this.buildKontrolle(e) : this.buildPanne(e);
    this.scene.add(e.group);
    if (e.kind === 'panne') {
      e.tri = this.buildTriangle();
      e.triX = HALF + 1.1;
      e.tri.position.x = e.triX;
      this.scene.add(e.tri);
    }
  }

  // ------------------------------------------------------------ Effekte
  column(e, z, age = 0) {
    // dunkle, hoch aufsteigende Rauchsäule
    this.fx.puff({
      x: e.x + e.hood.x + (Math.random() - 0.5) * 0.5, y: 1.2 + age * 2.6, z: z + e.hood.z + (Math.random() - 0.5) * 0.5,
      vx: 0.35 + Math.random() * 0.3, vy: 2.4 + Math.random() * 0.8, vRoad: 0, life: 6 + Math.random() * 1.5, age,
      s0: 0.9, grow: 6.5, a0: 0.82, c0: 0.1, c1: 0.42, drag: 0.05, size: 1, alpha: 0, r: 0.2, g: 0.2, b: 0.2,
    });
  }

  effects(e, dt, z) {
    const h = e.hood;
    e.acc = (e.acc || 0);
    if (e.variant === 'motor') {
      e.acc += dt * 7;
      while (e.acc > 1) {
        e.acc -= 1;
        this.fx.puff({ x: e.x + (Math.random() - 0.5) * 0.7, y: h.y, z: z + h.z + (Math.random() - 0.5) * 0.4, vx: (Math.random() - 0.5) * 0.3, vy: 0.9 + Math.random() * 0.6,
          vRoad: 0, life: 1.8 + Math.random() * 0.8, s0: 0.45, grow: 1.9, a0: 0.42, c0: 0.82, c1: 0.9, drag: 0.4, size: 0.5, alpha: 0, r: 0.8, g: 0.8, b: 0.8 });
      }
    } else if (e.variant === 'brand') {
      e.acc += dt * 26;
      while (e.acc > 1) {
        e.acc -= 1;
        this.fx.flame({ x: e.x + (Math.random() - 0.5) * 0.9, y: h.y - 0.1 + Math.random() * 0.15, z: z + h.z + (Math.random() - 0.5) * 0.7,
          vx: (Math.random() - 0.5) * 0.4, vy: 1.4 + Math.random() * 1.2, vRoad: 0, life: 0.35 + Math.random() * 0.25, s0: 0.45 + Math.random() * 0.35, size: 0.5, alpha: 0, r: 1, g: 0.7, b: 0.2 });
      }
      e.acc2 = (e.acc2 || 0) + dt * 4.5;
      while (e.acc2 > 1) { e.acc2 -= 1; this.column(e, z); }
    }
  }

  // ------------------------------------------------------------ Ablauf
  /** jedes Bild: einplanen, aufbauen, mitbewegen, Blitzer messen, Effekte. Gibt Ereignisse zurück. */
  update(dt, rP, t, { speed, playerX, playerHalfW, camZ }) {
    this.plan(rP, speed);
    const out = [];
    for (const e of this.list) {
      const ahead = e.r - rP;
      if (!e.group && ahead < SE.buildAhead && ahead > -30) this.build(e);
      else if (e.danach) { const f = e.danach; e.danach = null; f(); }
      if (!e.group) continue;
      const z = rP - e.r;
      e.group.position.z = z;
      e.group.visible = z < camZ + 3;
      if (e.tri) {
        const tz = z + e.triD;
        if (!e.triHit && Math.abs(tz) < 1 && Math.abs(playerX - e.triX) < playerHalfW + 0.35) {
          // drübergefahren: Dreieck fliegt weg
          e.triHit = { vy: 3.5, vx: (e.triX - playerX) * 3 + 1.5, rot: 0 };
        }
        if (e.triHit) {
          const k = e.triHit;
          k.vy -= 12 * dt; k.rot += dt * 9;
          e.tri.position.y = Math.max(0, e.tri.position.y + k.vy * dt);
          e.triX += k.vx * dt;
          e.tri.position.x = e.triX;
          e.tri.rotation.x = -k.rot;
          if (e.tri.position.y === 0) k.vx *= 0.9;
        }
        e.tri.position.z = tz;
        e.tri.visible = tz < camZ + 3;
      }
      if (e.kind === 'panne') {
        // Rauchsäule beim Brand schon beim Aufbau füllen, damit sie beim Auftauchen steht
        if (e.variant === 'brand' && !e.filled) { e.filled = true; for (let i = 0; i < 26; i++) this.column(e, z, Math.random() * 6.5); }
        if (e.variant !== 'brand') {
          const per = 1 / KONTROLLVERLUST.hazardHz, on = ((t + e.r * 0.013) % per) < per * 0.55;   // 1,5 Hz wie bei allen Warnblinkern
          if (on !== e.blink) { e.blink = on; setHazard(e.car, on); }
        }
        if (z > -420 && z < 30) this.effects(e, dt, z);
      } else if (e.kind === 'kontrolle') {
        // angehaltenes Auto mit Warnblinker, Streifenwagen mit Blaulicht im Wechsel (wie bei der Verfolgung)
        const per = 1 / KONTROLLVERLUST.hazardHz, on = ((t + e.r * 0.013) % per) < per * 0.55;
        if (on !== e.blink) { e.blink = on; setHazard(e.car, on); }
        const flash = Math.floor(t * 7 + e.r * 0.37) % 2;
        if (flash !== e.flash) { e.flash = flash; policeLights(e.pol, flash); }
      } else {
        // Messlinie quer über alle Spuren kurz vor dem Gerät: einmal messen, einmal blitzen (Kamera schaut den Autos entgegen)
        if (!e.done && rP >= e.r - SE.radarLine) {
          e.done = true;
          const kmh = Math.round(speed * 3.6);
          const tier = SE.radar.find(([v]) => kmh >= v);
          if (tier) e.flashT = SE.flashTime;
          out.push({ type: 'radar', kmh, pts: tier ? tier[1] : 0 });
        }
        if (e.flashT > 0) {
          e.flashT = Math.max(0, e.flashT - dt);
          const k = e.flashT / SE.flashTime;
          const f = e.fx;
          f.flare.material.opacity = Math.min(1, k * 1.6);
          f.pool.material.opacity = 0.55 * k;
          f.lens.material = f.flashWin.material = k > 0.35 ? this.mats.lensOn : this.mats.lensOff;
        }
      }
    }
    // weit hinter dem Spieler: weg
    this.list = this.list.filter((e) => {
      if (rP - e.r > 60) { this.drop(e); return false; }
      return true;
    });
    this.features.shoulderRes = this.list.map((x) => this.span(x));
    return out;
  }

  /** Berührt dein Auto den Blitzer, ein Pannenauto oder eine Kontrolle? (Kasten wie bei Baustellen) → { kind, x } */
  hits(rP, px, hw, hl) {
    for (const e of this.list) {
      if (!e.group || !e.parts) continue;
      for (const b of e.parts) {
        if (Math.abs(e.r + b.dr - rP) < hl + b.hl && Math.abs(b.x - px) < hw + b.hw) return { kind: e.kind, x: b.x };
      }
    }
    return null;
  }

  /** Stehendes in Sichtweite für die Polizei-Verfolgung: { x, z, len, wid, speed: 0, still: true, car } (Liste wird wiederverwendet) */
  obstacles(rP) {
    const out = this.obs;
    out.length = 0;
    for (const e of this.list) {
      if (!e.group || !e.parts) continue;
      for (const b of e.parts) {
        const z = rP - (e.r + b.dr);
        if (z < -320 || z > 200) continue;
        const o = b.o || (b.o = { x: 0, z: 0, len: 0, wid: 0, speed: 0, still: true, car: b.car || null });
        o.x = b.x; o.z = z; o.len = b.hl * 2; o.wid = b.hw * 2;
        out.push(o);
      }
    }
    return out;
  }

  /** einmal alles sichtbar aufbauen (Shader vorab übersetzen); gibt die Aufräum-Funktion zurück */
  warm(z = -30) {
    const tmp = [this.spawnTemp('blitzer'), this.spawnTemp('panne', 'brand'), this.spawnTemp('kontrolle')];
    for (const e of tmp) {
      this.build(e);
      e.group.position.z = z;
      if (e.tri) e.tri.position.z = z + 5;
      if (e.fx) { e.fx.flare.material.opacity = 0.01; e.fx.pool.material.opacity = 0.01; e.fx.lens.material = this.mats.lensOn; }
    }
    return () => { for (const e of tmp) this.drop(e); };
  }

  spawnTemp(kind, variant) {
    const e = { kind, r: 0, done: true, variant, triD: 25, filled: true };
    return e;
  }
}
