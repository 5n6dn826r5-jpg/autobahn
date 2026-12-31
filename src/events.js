// Zufällige Events: Stauende, Baustelle, Verlorene Ladung, Tunnel, Rettungsgasse, Schwertransport,
// Unwetter, Sportwagen-Konvoi, Sekundenschlaf. Freischaltung über die Gesamt-Kilometer (config.js → EVENTS).
// Höchstens ein Event gleichzeitig (Tunnel darf zusätzlich laufen), Pause dazwischen, erste Minute frei.
// Hindernisse starten nur, wenn traffic.passable einen Weg findet (naechstes/platz), sonst etwas später.
// Kein echtes Licht in der Szene (würde alle Shader neu übersetzen): Leuchten sind selbstleuchtende Flächen.
import * as THREE from 'three';
import { spezial } from './npccars.js?v=20261231012229';
import { buildCar, buildTruck, setHazard, setBrake, setBlinker, setPlate } from './cars.js?v=20261231012229';
import { laneX } from './world.js?v=20261231012229';
import { EVENTS, TRAFFIC } from './config.js?v=20261231012229';
import { modelReady, hasModel, loadModel } from './glbcar.js?v=20261231012229';
import { tunnelBauen, tunnelPlatz, TUNNEL_L } from './tunnel.js?v=20261231012229';
import { t, th, beiWechsel } from './i18n.js?v=20261231012229';

const kmh = (v) => v / 3.6;
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const laneOf = (x) => Math.max(0, Math.min(2, Math.round((x - laneX(0)) / (laneX(1) - laneX(0)))));

// ---------------------------------------------------------------- gemeinsame Teile
let glowTex = null;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,0.95)'); grd.addColorStop(0.35, 'rgba(255,255,255,0.4)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}
const addGlow = (hex, op = 0) => new THREE.SpriteMaterial({ map: glow(), color: hex, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
const lampMat = (hex) => ({ on: new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 4 }), off: new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).multiplyScalar(0.25), roughness: 0.3 }) });
const BLUE = lampMat(0x2a6bff), ORANGE = lampMat(0xff8a00);
const DARK = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.4 });

function boardTex(lines, bg = '#f2c200', fg = '#111', w = 512, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fs = Math.floor(h / (lines.length + 0.6));
  g.font = `800 ${fs}px "Barlow Condensed", Arial, sans-serif`;
  lines.forEach((t, i) => g.fillText(t, w / 2, h * (i + 1) / (lines.length + 1)));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function stripeTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d0101a';
  for (let x = -128; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 128); g.lineTo(x + 32, 128); g.lineTo(x + 160, 0); g.lineTo(x + 128, 0); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function cardboardTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#b3814d'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#c99a63'; g.fillRect(0, 27, 64, 10); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Fahrzeug für den Verkehr (gehört dem Event; traffic.release blendet es nur aus) */
function entity(car, x, z, speed, special) {
  return {
    car, lane: laneOf(x), x, z, speed, dir: 1, rot: 0, len: car.len, wid: car.wid, truck: !!car.truck, elephant: 0, changer: null, exiting: null, exitChecked: 0,
    spin: 0, vx: 0, yaw: 0, hit: false, sab: false, ov: false, passed: false, minGap: 99, right: false, luecke: false, drafting: false, draftDone: false, special,
  };
}
function lightBar(car, mat, w = 1.1, y = 1.56) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.12, 0.3), DARK); bar.position.set(0, y, -0.1); car.body.add(bar);
  car.balken = bar;
  const lights = [-1, 1].map((s) => { const l = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 0.14, 0.26), mat.off); l.position.set(s * w * 0.28, y + 0.06, -0.1); car.body.add(l); return l; });
  return lights;
}

/** Blender-Karosserie eines Sonderfahrzeugs: alte Hilfsteile weg, Warnlichter auf den modellierten Balken */
function aufbau(car, { light: l }, alt, lights, halo) {
  for (const o of [...alt, car.balken]) car.body.remove(o);
  lights.forEach((m, i) => m.position.set((i ? 1 : -1) * l.x, l.y, l.z));
  halo.position.set(0, l.y + 0.06, l.z);
}

// ---------------------------------------------------------------- Fahrzeuge (einmal gebaut, wiederverwendet)
function buildRtw() {
  const car = buildCar('kombi', 0xf4f4f0, { code: true });
  const W = car.wid, L = car.len;
  const red = new THREE.MeshStandardMaterial({ color: 0xd0101a, roughness: 0.4 });
  const yel = new THREE.MeshStandardMaterial({ color: 0xf2c200, roughness: 0.5 });
  const alt = [];                      // Anbauten des Code-Modells, entfallen mit der Blender-Karosserie
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, L * 0.85), red); a.position.set(s * (W / 2 + 0.006), 0.66, 0.05); car.body.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, L * 0.85), yel); b.position.set(s * (W / 2 + 0.006), 0.52, 0.05); car.body.add(b); alt.push(a, b);
  }
  // hoher Kofferaufbau hinten
  const box = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.95, L * 0.55), new THREE.MeshStandardMaterial({ color: 0xf6f6f3, roughness: 0.5 }));
  box.position.set(0, 1.62, L * 0.2); box.castShadow = true; car.body.add(box); alt.push(box);
  const lights = lightBar(car, BLUE, 1.2, 2.12);
  const halo = new THREE.Sprite(addGlow(0x4a7dff)); halo.scale.set(2.6, 1.4, 1); halo.position.set(0, 2.2, -0.1); car.body.add(halo);
  car.group.visible = false;
  spezial(car, 'npc_rtw', (v) => aufbau(car, v, alt, lights, halo));
  return { car, lights, halo };
}
function buildEscort() {
  const car = buildCar('kombi', 0xf4f4f0, { code: true });
  const lights = lightBar(car, ORANGE, 1.1, 1.56);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.45), new THREE.MeshStandardMaterial({ map: boardTex(['SCHWERTRANSPORT']), roughness: 0.5 }));
  sign.position.set(0, 1.95, car.len / 2 - 0.6); car.body.add(sign);
  const halo = new THREE.Sprite(addGlow(0xff9a20)); halo.scale.set(2.2, 1.2, 1); halo.position.set(0, 1.7, -0.1); car.body.add(halo);
  car.group.visible = false;
  spezial(car, 'npc_begleit', (v) => { aufbau(car, v, [], lights, halo); sign.position.set(0, v.light.sign[0], v.light.sign[1]); });
  return { car, lights, halo };
}
function buildHeavy() {
  const t = buildTruck(0x5b6066, 0xf2b400);
  const W = 4.3;
  // überbreite Ladung (Betonteil/Trafo) mit rot-weißen Warntafeln hinten und an den Seiten
  const load = new THREE.Mesh(new THREE.BoxGeometry(W, 2.2, t.len * 0.55), new THREE.MeshStandardMaterial({ color: 0xa9aaa6, roughness: 0.85 }));
  load.position.set(0, 2.45, t.len * 0.12); load.castShadow = true; t.body.add(load);
  const warn = new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.5 });
  const tafeln = [];
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), warn); p.position.set(s * (W / 2 - 0.35), 1.95, t.len * 0.12 + t.len * 0.275 + 0.02); t.body.add(p); tafeln.push(p);
  }
  const lights = lightBar(t, ORANGE, 1.6, 3.25);
  lights.forEach((l) => { l.position.z = -t.len / 2 + 1.1; });
  const halo = new THREE.Sprite(addGlow(0xff9a20)); halo.scale.set(3, 1.6, 1); halo.position.set(0, 3.3, -t.len / 2 + 1.1); t.body.add(halo);
  t.wid = W;
  t.group.visible = false;
  spezial(t, 'npc_schwer', (v) => aufbau(t, v, [load, ...tafeln], lights, halo));
  return { car: t, lights, halo };
}

const WECHSEL = 0.55;                // s: Spurwechsel eines Event-Fahrzeugs
const BILDRAND = 9;                  // m hinter dir: weiter hinten ist es nicht im Bild und wartet dort auf einen freien Weg
/** Wegsuche für schnelle Event-Fahrzeuge (RTW, Konvoi) mit Tempo v: { frei: wie viele Sekunden frei, spur: jetzt dorthin wechseln } */
function spurwahl(e, c, v) {
  const DT = 0.05, N = 80, M = Math.ceil(WECHSEL / DT), M1 = Math.ceil(M * 0.7), occ = new Uint8Array((N + 1) * 3);
  const ab = e.z <= BILDRAND ? 0 : v <= c.ps ? N + 1 : Math.ceil((e.z - BILDRAND) / (v - c.ps) / DT);      // ab dann im Bild
  const sperre = (o, vo, luft, lanes, von = ab) => {
    const rel = v - vo, d = e.z - o.z, half = (o.len + e.len) / 2 + luft;
    let a = von, b = N;
    if (Math.abs(rel) < 0.05) { if (Math.abs(d) >= half) return; }
    else { const t0 = (d - half) / rel, t1 = (d + half) / rel; a = Math.max(von, Math.floor(Math.min(t0, t1) / DT)); b = Math.min(N, Math.ceil(Math.max(t0, t1) / DT)); }
    for (const l of lanes) for (let i = a; i <= b; i++) occ[i * 3 + l] = 1;
  };
  const spuren = (o) => [0, 1, 2].filter((l) => Math.abs(o.x - laneX(l)) < (o.wid + e.wid) / 2 + 0.15);
  for (const o of c.traffic.cars) {
    if (o === e || o.hit || o.dir === -1) continue;
    const ls = spuren(o), k = o.changer && (o.changer.state === 'blink' || o.changer.state === 'move') ? o.changer.to : o.st && o.st.chg ? o.lane : -1;
    if (k >= 0 && !ls.includes(k)) ls.push(k);
    sperre(o, o.speed, o.special === e.special ? 4 : 1.2, ls);
  }
  sperre(c.player, c.ps, 7, spuren(c.player), 0);
  // von hinten nach vorn: möglichst lange frei, dann möglichst wenige und frühe Wechsel
  const cost = new Float32Array((N + 1) * 3);
  let spur = e.lane;
  for (let i = N; i >= 0; i--) for (let l = 0; l < 3; l++) {
    if (occ[i * 3 + l]) { cost[i * 3 + l] = 1000 + (N - i) * 5; continue; }
    let best = i < N ? cost[(i + 1) * 3 + l] : 0, ziel = l;
    for (const l2 of [l - 1, l + 1]) {
      if (l2 < 0 || l2 > 2) continue;
      let ok = true; const bis = Math.min(N, i + M);
      for (let j = i; j <= bis && ok; j++) if ((j - i <= M1 && occ[j * 3 + l]) || (j - i >= M - M1 && occ[j * 3 + l2])) ok = false;      // alte Spur vorn, neue Spur hinten im Wechsel
      const k = ok ? cost[bis * 3 + l2] + 1 + i * 0.001 : Infinity;
      if (k < best - 1e-3) { best = k; ziel = l2; }
    }
    cost[i * 3 + l] = best;
    if (i === 0 && l === e.lane) spur = ziel;
  }
  const k0 = cost[e.lane];
  return { frei: k0 < 1000 ? N * DT : Math.max(0, N - (k0 - 1000) / 5) * DT, spur };
}
/** Event-Fahrzeug fahren: Weg durch den Verkehr vorausplanen, die Spur rechtzeitig wechseln, sonst Tempo anpassen */
function drive(e, st, c, dt, target, avoid = true) {
  e.st = st;
  if (avoid && !st.chg) {
    st.plan = (st.plan || 0) - dt;
    if (st.plan <= 0) {
      st.plan = 0.1;
      let best = null;
      for (const v of [target, c.ps + 3, c.ps + 0.5, ...(e.z > BILDRAND - 1 ? [c.ps - 1] : [])]) { if (v > target) continue; const w = spurwahl(e, c, v); if (!best || w.frei > best.frei + 0.05) best = { ...w, v }; if (w.frei >= 4) break; }
      st.tempo = best.v; st.frei = best.frei;
      if (best.spur !== e.lane) { st.chg = { x0: e.x, x1: laneX(best.spur), t: 0 }; setBlinker(e.car, best.spur < e.lane ? 'left' : 'right', true); e.lane = best.spur; }
    }
    target = Math.min(target, st.tempo ?? target);
  } else if (!avoid) st.plan = 0;
  // kein Weg mehr: auf das Tempo des Vordermanns bremsen, nie durch ihn hindurch
  let lead = null, lg = 1e9;
  for (const o of c.traffic.cars) { if (o === e || o.hit || o.z >= e.z || Math.abs(o.x - e.x) > (o.wid + e.wid) / 2 || e.z > BILDRAND) continue; const g = e.z - o.z - (o.len + e.len) / 2; if (g < lg) { lg = g; lead = o; } }
  let brems = c.gebremst && e.z > 0 ? 32 : 7;      // hinter dir, und du bremst: mitbremsen statt auffahren
  if (lead && !st.chg && st.frei < 4 && e.speed > lead.speed) { const dv = e.speed - lead.speed; if (lg < dv * dv / 28 + 6) { target = Math.min(target, lead.speed); brems = Math.max(brems, 16); } }
  if (st.chg) {
    st.chg.t += dt; const k = Math.min(1, st.chg.t / WECHSEL), s = k * k * (3 - 2 * k);
    e.x = st.chg.x0 + (st.chg.x1 - st.chg.x0) * s;
    if (k >= 1) { st.chg = null; setBlinker(e.car, null, false); }
  }
  e.speed += Math.sign(target - e.speed) * Math.min(Math.abs(target - e.speed), (target < e.speed ? brems : 7) * dt);
}

/** Kommst du an diesen neuen Hindernissen vorbei? Sie zählen wie Autos (auch stehende); wer noch die Spur wechseln will, belegt beide Spuren */
function wegFrei(c, features, neu) {
  const tr = c.traffic, rel = c.ps - tr.speed;
  if (rel < 3 || features.zones.some((z) => !z.passed)) return false;
  const beide = new Map();
  for (const e of tr.cars) if (!e.special && e.changer && e.changer.state === 'wait') beide.set(e, [e.lane, e.changer.to]);
  const ende = Math.min(...neu.map((o) => o.z * rel / Math.max(1, c.ps - o.speed) - o.len / 2 - 40));
  const n = tr.cars.length;
  tr.cars.push(...neu);
  try { return tr.passable({ playerSpeed: c.ps, rP: c.rP, player: c.player, zones: [] }, rel, ende, beide); } finally { tr.cars.length = n; }
}

// ---------------------------------------------------------------- Events
class Stau {
  constructor(D) { this.D = D; this.t = 0; this.phase = 'warn'; this.key = 'stau'; }
  start() { this.D.sign('stau', t('event.jam.title'), t('event.jam.text')); this.D.sound.play('tap', { gain: 0.7, rate: 0.6 }); }
  update(dt, c) {
    this.t += dt;
    if (this.phase === 'warn' && this.t > 3.5) { this.phase = 'jam'; this.t = 0; }
    const tr = c.traffic, slow = tr.speed * 0.6;
    for (const e of tr.cars) {
      if (e.hit || e.dir === -1 || e.special) continue;
      if (this.phase === 'jam') {
        if (e.z < 12 && e.speed > slow) { if (!e.jam) { e.jam = true; e.vorStau = e.speed; setBrake(e.car, true); } e.speed = Math.max(slow, e.speed - 5 * dt); }
        if (e.jam) { if (e.changer && e.changer.state === 'wait') e.changer = null; setHazard(e.car, true); }     // im Stau wechselt niemand mehr, der Warnblinker bleibt an
      } else if (this.phase === 'go' && e.jam) {
        const v = e.vorStau || tr.speed;                 // jede Reihe fährt wieder ihr eigenes Tempo
        e.speed = Math.min(v, e.speed + 2.2 * dt);
        if (e.speed >= v - 0.1) { e.jam = false; setHazard(e.car, false); setBrake(e.car, false); }
      }
    }
    if (this.phase === 'jam' && this.t > 16) { this.phase = 'go'; this.t = 0; }
    if (this.phase === 'go' && this.t > 6) this.finish(true, c);
  }
  finish(ok, c) {
    if (this.done) return;
    for (const e of c.traffic.cars) if (e.jam) { e.jam = false; setHazard(e.car, false); setBrake(e.car, false); e.speed = Math.max(e.speed, (e.vorStau || c.traffic.speed) * 0.9); }
    this.done = true; this.ok = ok;
  }
}

class Baustelle {
  constructor(D) { this.D = D; this.key = 'baustelle'; }
  /** freier Abschnitt in Reichweite, dessen Ausfahrten schon feststehen? sonst später (nie im Tunnel oder an einer Ausfahrt) */
  platz(c) {
    const F = this.D.features, LEN = 560;                  // längste Sperrung
    let r0 = c.rP + F.leadFor();
    for (let i = 0; i < 40; i++) { const n = F.zoneKonflikt(r0, r0 + LEN); if (n === null) break; r0 = n; }
    this.r0 = r0;
    return F.zoneKonflikt(r0, r0 + LEN) === null && r0 < c.rP + F.leadFor() + 900 && r0 + LEN < F.nextExitR + 1200;
  }
  start(c) { this.zone = this.D.features.addZone(c.rP, this.r0 ?? c.rP, this.D.rnd); this.D.banner(t('event.roadworks.ahead')); }
  update(dt, c) {
    if (this.zone.passed || !this.D.features.zones.includes(this.zone)) this.finish(this.zone.passed, c);
  }
  finish(ok) { this.done = true; this.ok = ok; }
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
let boxMat = null, palletMat = null;
class Ladung {
  constructor(D) { this.D = D; this.key = 'ladung'; this.boxes = []; }
  /** so weit voraus, dass du alle Autos in dieser Spur vorher überholst (keins fährt durch die Kisten), und nur mit freiem Weg */
  platz(c) {
    const tr = c.traffic, F = this.D.features;
    this.lane ??= Math.floor(this.D.rnd() * 3);
    const weit = Math.max(tr.aheadNow || TRAFFIC.spawnAhead, ...tr.cars.map((o) => -o.z)) + 15;
    this.r0 = c.rP + Math.max(430, Math.min(950, weit * c.ps / Math.max(8, c.ps - tr.speed * 1.12)));
    const a = this.r0 - 40, b = this.r0 + 60;
    if (F.reserved.some(([p, q]) => a < q && b > p)) return false;                                       // nicht im Tunnel
    if (this.lane === 2 && F.exits.some((e) => a < e.rg + 60 && b > e.rg - 330)) return false;       // nicht, wo andere abfahren
    return wegFrei(c, F, [{ x: laneX(this.lane), z: c.rP - this.r0 - 8, len: 18, wid: 3, speed: 0, dir: 1 }]);
  }
  start(c) {
    const R = this.D.rnd;
    if (this.r0 === undefined) this.platz(c);
    boxMat ||= new THREE.MeshStandardMaterial({ map: cardboardTex(), roughness: 0.9 });
    palletMat ||= new THREE.MeshStandardMaterial({ color: 0x9c7b4f, roughness: 0.9 });
    const n = 5 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const pal = i === 0;
      const s = pal ? 1 : 0.55 + R() * 0.45;
      const m = this.D.pool('box' + i, () => { const mm = new THREE.Mesh(boxGeo, boxMat); mm.castShadow = true; return mm; });
      m.material = pal ? palletMat : boxMat;
      const sx = pal ? 1.2 : s, sy = pal ? 0.16 : s * 0.8, sz = pal ? 1.0 : s;
      m.scale.set(sx, sy, sz);
      const b = { m, r: this.r0 + R() * 16, x: laneX(this.lane) + (R() * 2 - 1) * 1.2, hw: sx / 2, hl: sz / 2, y: sy / 2 };
      m.rotation.y = (R() * 2 - 1) * 0.6;
      m.visible = true;
      this.boxes.push(b);
    }
    this.zone = { r0: this.r0 - 15, r1: this.r0 + 25, lane: this.lane, passed: false };
    c.traffic.purgeLane(this.lane, this.r0 - c.rP, c.ps);
    this.warned = false;
  }
  update(dt, c) {
    for (const b of this.boxes) b.m.position.set(b.x, b.y, c.rP - b.r);
    if (!this.warned && this.r0 - c.rP < Math.max(320, c.ps * 4.5)) { this.warned = true; this.D.sign('ladung', t('event.cargo.title'), t(['event.cargo.left', 'event.cargo.middle', 'event.cargo.right'][this.lane])); }
    if (c.rP > this.zone.r1) this.zone.passed = true;
    if (c.rP > this.r0 + 40) this.finish(true);
  }
  hits(rP, px, hw, hl) {
    for (const b of this.boxes) if (Math.abs(b.r - rP) < hl + b.hl && Math.abs(b.x - px) < hw + b.hw) return 'ladung';
    return null;
  }
  zones() { return this.zone && !this.zone.passed ? [this.zone] : []; }
  finish(ok) { for (const b of this.boxes) b.m.visible = false; this.done = true; this.ok = ok; }
}

// Tunnel: Portal mit Hügel, Wände, Decke, Neonbänder und Natriumlampen; Spiegelungen als Lichtflecken auf der Fahrbahn
class Tunnel {
  constructor(D) { this.D = D; this.key = 'tunnel'; }
  start(c) {
    const F = this.D.features, L = TUNNEL_L, r0 = tunnelPlatz(F, c.rP);
    if (r0 === null) { this.finish(false); this.skip = true; return; }
    this.r0 = r0; this.L = L;
    F.reserved.push([r0 - 100, r0 + L + 100]);        // keine Baustelle mitten im Tunnel
    this.res = F.reserved[F.reserved.length - 1];
    this.bau = tunnelBauen(this.D.scene, F, r0);
  }
  update(dt, c) {
    if (this.done) return;
    this.bau.setzen(c.rP);
    const inside = c.rP - this.r0, k = Math.max(0, Math.min(1, Math.min(inside + 10, this.L - inside + 10) / 35));
    this.D.weather.tunnel = k;
    this.D.sound.setReverb(k);
    if (inside > this.L + 220) this.finish(true);
  }
  finish(ok) {
    this.bau?.weg(); this.bau = null;
    this.D.weather.tunnel = 0; this.D.sound.setReverb(0);
    const i = this.D.features.reserved.indexOf(this.res); if (i >= 0) this.D.features.reserved.splice(i, 1);
    this.done = true; this.ok = ok;
  }
}

/** Bist du in seiner Spur oder ziehst gerade hinein? */
const imWeg = (p, e) => { const w = (p.wid + e.wid) / 2 + 0.2; return Math.abs(p.x - e.x) < w || Math.abs(p.x + p.vx * 0.35 - e.x) < w; };
/** Gasse für RTW und Konvoi: in dieser Spur entstehen keine neuen Autos; frei, sobald du die letzten überholt hast. So fahren sie nie durch andere hindurch */
class Gasse {
  zones() { return this.zone ? [this.zone] : []; }
  platz(c) { return c.ps - c.traffic.speed > 20 && !this.D.features.zones.some((z) => !z.passed); }
  gasse(c, lane) { this.lane = lane; this.zone = { r0: c.rP, r1: c.rP + 900, lane, passed: false }; }
  leer(c) {
    this.zone.r1 = c.rP + 900;
    const x = laneX(this.lane);
    return !c.traffic.cars.some((o) => !o.special && !o.hit && o.z < 14 && (Math.abs(o.x - x) < (o.wid + 2) / 2 + 0.3 || (o.changer && o.changer.state !== 'done' && o.changer.to === this.lane)));
  }
  /** vorbei: zieht davon und ist erst im Dunst weg */
  weit(c) { return -((c.traffic.aheadNow || TRAFFIC.spawnAhead) + 10); }
  eile(e, plus) { return plus + Math.max(0, Math.min(14, (-e.z - 40) * 0.2)); }
}
class Rtw extends Gasse {
  constructor(D) { super(); this.D = D; this.key = 'rtw'; this.siren = 0; }
  start(c) {
    this.v = this.D.vehicle('rtw', buildRtw);
    this.gasse(c, laneOf(c.player.x)); this.t = 0;
  }
  einsetzen(c) {
    const lane = this.lane;
    this.e = entity(this.v.car, laneX(lane), TRAFFIC.despawnBehind - 3, c.ps + 9, 'rtw');
    this.e.onRelease = () => { this.gone = true; };
    this.v.car.group.visible = true; this.v.car.group.position.set(this.e.x, 0, this.e.z); this.v.car.group.rotation.set(0, 0, 0);
    setPlate(this.v.car, 'D|GE|RD|112');
    c.traffic.cars.push(this.e);
    this.blocked = 0; this.space = false; this.chg = null; this.t = 0;
    this.D.banner(t('event.ambulance.warn'));
  }
  update(dt, c) {
    this.t += dt;
    const frei = this.leer(c);
    if (!this.e) { if (frei) this.einsetzen(c); else if (this.t > 25) this.finish(false, c); return; }
    const e = this.e;
    const on = (this.t * 4) % 2 < 1;
    this.v.lights[0].material = on ? BLUE.on : BLUE.off; this.v.lights[1].material = on ? BLUE.off : BLUE.on;
    this.v.halo.material.opacity = 0.75 + 0.25 * Math.sin(this.t * 25);
    this.siren = this.gone ? 0 : Math.max(0, Math.min(1, 1 - Math.abs(e.z) / 140));
    this.D.el.blue.style.opacity = e.z > 0 ? (Math.max(0, 1 - e.z / 40) * (on ? 0.9 : 0.35)).toFixed(2) : '0';
    if (this.gone || this.t > 45 || e.z < this.weit(c)) return this.finish(this.counted, c);
    if (e.hit) return this.finish(false, c);
    const p = c.player, behind = e.z > 0, inLane = imWeg(p, e);
    let target = c.ps + this.eile(e, 9);
    if (behind && inLane) {
      const gap = e.z - (e.len + p.len) / 2;
      if (gap < 16) {
        target = c.ps - (10 - gap) * 0.7;
        this.blocked += dt;
        if (!this.hinted) { this.hinted = true; this.D.sign('rtw', t('event.ambulance.title'), t('event.ambulance.text')); }
      }
    } else if (behind && this.blocked > 0 && !this.space) {
      this.space = true;                                   // du bist ausgewichen
    }
    if (!behind && !inLane && this.blocked === 0) this.space = true;   // schon vorher frei gemacht
    // du blockierst zu lange: der RTW wechselt selbst die Spur (ohne Bonus)
    if (this.blocked > 6 && behind && inLane && !this.chg) {
      const w = spurwahl(e, c, c.ps + 9);
      if (w.frei >= 4 && w.spur !== e.lane) { this.chg = { x0: e.x, x1: laneX(w.spur), t: 0 }; e.lane = w.spur; }
    }
    drive(e, this, c, dt, target, !(behind && inLane));
    if (!this.counted && e.z < -e.len) {
      this.counted = true;
      if (this.space) { this.D.score.action('rettungsgasse'); this.D.banner(t('event.ambulance.done'), true); this.ok = true; }
    }
  }
  finish(ok, c) {
    if (this.done) return;
    this.siren = 0; this.zone = null; this.D.el.blue.style.opacity = '0';
    const i = c.traffic.cars.indexOf(this.e); if (i >= 0) c.traffic.cars.splice(i, 1);
    this.v.car.group.visible = false;
    this.done = true; this.ok = ok && this.space;
  }
}

class Schwer {
  constructor(D) { this.D = D; this.key = 'schwer'; }
  /** im Dunst hinter der letzten Reihe einsetzen, aber nur, wenn du links vorbeikommst */
  platz(c) {
    this.h = this.D.vehicle('heavy', buildHeavy); this.s = this.D.vehicle('escort', buildEscort);
    const tr = c.traffic, x = (laneX(1) + laneX(2)) / 2 + 0.3, v = kmh(62), lang = this.h.car.len / 2 + 9 + this.s.car.len;
    const z = Math.min(-((tr.aheadNow || TRAFFIC.spawnAhead) - 20), tr.lastRowZ - tr.lastHalf - lang - 10);
    this.eh = entity(this.h.car, x, z, v, 'schwer'); this.eh.lane = 2;
    this.es = entity(this.s.car, laneX(1), z + lang - this.s.car.len / 2, v, 'begleit');
    return wegFrei(c, this.D.features, [this.eh, this.es]);
  }
  start(c) {
    this.platz(c);
    let gone = 0; const rel = () => { if (++gone >= 2) this.gone = true; };
    this.eh.onRelease = rel; this.es.onRelease = rel;
    for (const [e, v2] of [[this.eh, this.h], [this.es, this.s]]) {
      // normale Autos am Einsetzpunkt weg (dort ist es noch im Dunst)
      for (let i = c.traffic.cars.length - 1; i >= 0; i--) {
        const o = c.traffic.cars[i];
        if (o.special || Math.abs(o.z - e.z) > (o.len + e.len) / 2 + 6 || Math.abs(o.x - e.x) > (o.wid + e.wid) / 2 + 0.3) continue;
        c.traffic.release(o); c.traffic.cars.splice(i, 1);
      }
      v2.car.group.visible = true; v2.car.group.rotation.set(0, 0, 0); v2.car.group.position.set(e.x, 0, e.z); setPlate(v2.car, 'D|DU|ST|' + (100 + Math.floor(this.D.rnd2() * 899)));
      c.traffic.cars.push(e);
    }
    c.traffic.lastRowZ = Math.min(c.traffic.lastRowZ, this.eh.z - this.eh.len / 2 - 12);      // neue Reihen erst davor
    this.t = 0;
  }
  update(dt, c) {
    this.t += dt;
    // neben und kurz hinter dem Transport zieht niemand in seine beiden Spuren
    for (const o of c.traffic.cars) {
      const g = o.changer;
      if (!g || o.special || g.to === 0 || (g.state !== 'wait' && g.state !== 'blink') || o.z < this.eh.z - 22 || o.z > this.es.z + 45) continue;
      g.state = 'done'; setBlinker(o.car, null, false);
    }
    const on = (this.t * 3) % 2 < 1;
    for (const v of [this.h, this.s]) { v.lights[0].material = on ? ORANGE.on : ORANGE.off; v.lights[1].material = on ? ORANGE.off : ORANGE.on; v.halo.material.opacity = 0.55 + 0.35 * Math.sin(this.t * 19); }
    this.eh.speed = this.es.speed = kmh(62);
    if (!this.warned && this.eh.z > -Math.max(360, (c.ps - this.eh.speed) * 4.5)) { this.warned = true; this.D.sign('schwer', t('event.heavy.title'), t('event.heavy.text')); }
    if (this.eh.hit || this.es.hit) return this.finish(false, c);
    if (this.gone || this.t > 90) this.finish(this.eh.z > 0, c);
  }
  finish(ok, c) {
    if (this.done) return;
    for (const e of [this.eh, this.es]) { const i = c.traffic.cars.indexOf(e); if (i >= 0) c.traffic.cars.splice(i, 1); e.car.group.visible = false; }
    this.done = true; this.ok = ok;
  }
}

const SUPER = ['aventador', 'gt3rs', 'gtr', 'urus', 'gt63', 'rs6', 'hellcat', 'm3', 'e60'];
const SUPER_COLORS = [0xd0101a, 0x111214, 0xf2f2ef, 0xf2b400, 0x1f6bff, 0x2fbf4a, 0xff6a00, 0x9aa1a8];
class Konvoi extends Gasse {
  constructor(D) { super(); this.D = D; this.key = 'konvoi'; this.ents = []; }
  start(c) {
    const R = this.D.rnd, pl = laneOf(c.player.x);
    const lanes = [0, 1, 2].filter((l) => l !== pl);
    this.gasse(c, lanes.includes(0) ? 0 : lanes[0]);
    const keys = SUPER.filter((k) => modelReady(k));
    this.queue = [];
    const n = 4;
    for (let i = 0; i < n; i++) this.queue.push({ key: keys.length ? keys[Math.floor(R() * keys.length)] : 'sedan', col: SUPER_COLORS[Math.floor(R() * SUPER_COLORS.length)] });
    this.nextT = 0; this.t = 0; this.los = false;
  }
  update(dt, c) {
    this.t += dt; this.nextT -= dt;
    const leer = this.leer(c);
    if (!this.los) { if (leer) { this.los = true; this.D.banner(t('event.convoy.start'), true); } else if (this.t > 25) return this.finish(false, c); else return; }
    if (this.queue.length && this.nextT <= 0) {
      const z = TRAFFIC.despawnBehind - 3, x = laneX(this.lane);
      const free = !c.traffic.cars.some((o) => Math.abs(o.x - x) < 2 && Math.abs(o.z - z) < 12) && !(Math.abs(c.player.x - x) < 2.2 && c.player.len / 2 + 8 > z);
      if (free) {
        const q = this.queue.shift(), idx = this.ents.length;
        const car = this.D.vehicle('sup' + idx + q.key, () => { const cc = buildCar(q.key, q.col); cc.group.visible = false; return cc; });
        car.group.visible = true; car.group.rotation.set(0, 0, 0); car.group.position.set(x, 0, z);
        setPlate(car, 'D|M|SC|' + (10 + Math.floor(this.D.rnd2() * 89)));
        const e = entity(car, x, z, c.ps + 7, 'konvoi'); e.lane = this.lane;
        e.onRelease = () => { e.gone = true; };
        c.traffic.cars.push(e); this.ents.push(e);
        this.nextT = 0.55;
      } else this.nextT = 0.3;
    }
    const p = c.player;
    for (const e of this.ents) {
      if (e.gone || e.hit) continue;
      if (e.z < this.weit(c)) { e.gone = true; const i = c.traffic.cars.indexOf(e); if (i >= 0) c.traffic.cars.splice(i, 1); e.car.group.visible = false; continue; }
      let target = c.ps + this.eile(e, 7);
      const block = e.z > 0 && imWeg(p, e);
      const st = e.st || (e.st = {});
      if (block && e.z - (e.len + p.len) / 2 < 14) { target = c.ps - 1; e.blockT = (e.blockT || 0) + dt; } else e.blockT = 0;
      if (e.blockT > 2.5 && !st.chg) {                      // hinter dir festgefahren: vorbei auf einer freien Spur
        const w = spurwahl(e, c, c.ps + 7);
        if (w.frei >= 4 && w.spur !== e.lane) { st.chg = { x0: e.x, x1: laneX(w.spur), t: 0 }; e.lane = w.spur; e.blockT = 0; }
      }
      drive(e, st, c, dt, target, !block);
    }
    if (this.ents.some((e) => e.hit)) return this.finish(false, c);
    if ((!this.queue.length && this.ents.every((e) => e.gone)) || this.t > 75) this.finish(true, c);
  }
  finish(ok, c) {
    if (this.done) return;
    this.zone = null;
    for (const e of this.ents) { const i = c.traffic.cars.indexOf(e); if (i >= 0) c.traffic.cars.splice(i, 1); e.car.group.visible = false; }
    this.done = true; this.ok = ok;
  }
}

class Unwetter {
  constructor(D) { this.D = D; this.key = 'unwetter'; this.spray = []; }
  start() {
    this.D.weather.stormT = 38; this.t = 0;
    this.D.sign('unwetter', t('event.storm.title'), t('event.storm.text'));
    this.D.el.storm.classList.add('on');
  }
  update(dt, c) {
    this.t += dt;
    const k = this.D.weather.storm;
    this.D.el.storm.style.opacity = (k * 0.85).toFixed(3);
    // Gischt hinter den Autos vor dir (höchstens 6)
    const near = c.traffic.cars.filter((e) => !e.hit && e.z < 0 && e.z > -70).sort((a, b) => b.z - a.z).slice(0, 6);
    for (let i = 0; i < 6; i++) {
      const s = this.D.pool('spray' + i, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0xc9d2da, transparent: true, opacity: 0, depthWrite: false, fog: true })));
      const e = near[i];
      if (!e) { s.visible = false; continue; }
      s.visible = true; s.position.set(e.x, 0.55, e.z + e.len / 2 + 1.3); s.scale.set(e.wid * 1.9, 1.4, 1);
      s.material.opacity = k * 0.42 * (0.85 + 0.15 * Math.sin(this.t * 13 + i));
    }
    if (this.t > 38 && k < 0.15) this.finish(true);
  }
  finish(ok) {
    this.D.weather.stormT = 0;
    this.D.el.storm.classList.remove('on'); this.D.el.storm.style.opacity = '0';
    for (let i = 0; i < 6; i++) { const s = this.D.pools.get('spray' + i); if (s) s.visible = false; }
    this.done = true; this.ok = ok;
  }
}

class Schlaf {
  constructor(D) { this.D = D; this.key = 'schlaf'; }
  start() { this.t = 0; this.dim = 0; this.awake = false; this.D.el.sleep.classList.add('on'); }
  tap() { if (this.dim > 0.12 && !this.awake) { this.awake = true; this.D.sound.play('tap', { gain: 0.9, rate: 1.4 }); this.D.score.action('wach'); this.D.banner(t('event.sleep.awake'), true); } }
  update(dt, c) {
    if (this.done) return;                       // mit dem Crash beendet und danach gerettet: nicht wieder abdunkeln
    this.t += dt;
    if (this.awake) this.dim = Math.max(0, this.dim - dt * 3);
    else this.dim = Math.min(1, this.dim + dt / 4.4);
    const el = this.D.el.sleep;
    el.style.opacity = Math.min(1, this.dim * 1.05).toFixed(3);
    el.classList.toggle('ask', !this.awake && this.t > 1.1);
    if (!this.awake && this.dim >= 1) { this.finish(false); c.crash('sekundenschlaf'); return; }
    if (this.awake && this.dim <= 0) this.finish(true);
  }
  finish(ok) { const el = this.D.el.sleep; el.classList.remove('on', 'ask'); el.style.opacity = '0'; this.done = true; this.ok = ok; }
}

const KINDS = { stau: Stau, baustelle: Baustelle, ladung: Ladung, tunnel: Tunnel, rtw: Rtw, schwer: Schwer, unwetter: Unwetter, konvoi: Konvoi, schlaf: Schlaf };
const ICONS = {
  stau: '<path d="M12 3 2 20h20L12 3z" fill="#fff" stroke="#d0101a" stroke-width="2.4" stroke-linejoin="round"/><rect x="7" y="13" width="4" height="3" rx="1" fill="#111"/><rect x="13" y="13" width="4" height="3" rx="1" fill="#111"/><rect x="10" y="9" width="4" height="3" rx="1" fill="#111"/>',
  ladung: '<path d="M12 3 2 20h20L12 3z" fill="#fff" stroke="#d0101a" stroke-width="2.4" stroke-linejoin="round"/><rect x="8" y="12" width="5" height="5" fill="#111"/><rect x="12.5" y="14" width="3.5" height="3" fill="#111"/>',
  rtw: '<rect x="3" y="3" width="18" height="18" rx="3" fill="#1f5bd6"/><path d="M10 6h4v4h4v4h-4v4h-4v-4H6v-4h4z" fill="#fff"/>',
  schwer: '<rect x="2" y="6" width="20" height="12" rx="2" fill="#f2c200"/><path d="M5 14h10l2-4h2v4M7 16.5a1.3 1.3 0 1 0 0 .1M15 16.5a1.3 1.3 0 1 0 0 .1" stroke="#111" stroke-width="1.6" fill="none"/>',
  unwetter: '<path d="M12 3 2 20h20L12 3z" fill="#fff" stroke="#d0101a" stroke-width="2.4" stroke-linejoin="round"/><path d="M8.5 13.5a2.5 2.5 0 0 1 2.2-3.5 3 3 0 0 1 5.6 1.2 2 2 0 0 1-.3 4H9.5" fill="#111"/>',
};

// ---------------------------------------------------------------- Regie
let regie = null;
/** läuft gerade ein Event, das deine ganze Aufmerksamkeit braucht? (kontrolle.js: nie zwei gefährliche Ereignisse zugleich) */
export const gefahrLaeuft = () => !!(regie && regie.enabled && regie.cur && !regie.cur.done && regie.cur.key !== 'baustelle');   // Baustellen prüft der Kontrollverlust nach Abstand

export class EventDirector {
  constructor({ scene, traffic, features, weather, sound, score, save, banner, stage, steht = () => false }) {
    Object.assign(this, { scene, traffic, features, weather, sound, score, save, bannerFn: banner, steht });
    this.pools = new Map(); regie = this;
    this.cur = null; this.tun = null; this.enabled = false;
    this.rnd = Math.random; this.rnd2 = Math.random;
    this.msgQ = []; this.msgT = 0; this.runDone = {};
    // Anzeigen: Warnschild oben, Sekundenschlaf, Regen auf der Scheibe
    const sign = document.createElement('div'); sign.id = 'evsign'; sign.setAttribute('role', 'status'); sign.innerHTML = '<svg viewBox="0 0 24 24" width="40" height="40"></svg><div><b></b><span></span></div>';
    const sleep = document.createElement('div'); sleep.id = 'evsleep'; const schlafText = () => { sleep.innerHTML = `<p>${th('event.sleep.title')}<small>${th('event.sleep.text')}</small></p>`; }; schlafText(); beiWechsel(schlafText);
    const storm = document.createElement('div'); storm.id = 'evstorm';
    const blue = document.createElement('div'); blue.id = 'evblue';      // Blaulicht von hinten (RTW ist hinter der Kamera)
    stage.append(storm, blue, sleep, sign);
    this.el = { sign, sleep, storm, blue };
    // Tippen auf die Pausetaste oder während der Pause hält nicht wach
    const wach = (e) => { if (this.cur && this.cur.tap && !this.steht() && !(e.target && e.target.closest && e.target.closest('#pausebtn, #cambtn'))) this.cur.tap(); };
    window.addEventListener('pointerdown', wach, { capture: true, passive: true });
    window.addEventListener('keydown', (e) => { if (e.code === 'Space') wach(e); });
  }
  pool(k, make) { let o = this.pools.get(k); if (!o) { o = make(); if (o.isObject3D) this.scene.add(o); this.pools.set(k, o); } return o; }
  vehicle(k, make) { let o = this.pools.get(k); if (!o) { o = make(); this.scene.add(o.group || o.car.group); this.pools.set(k, o); } return o; }
  banner(t, win) { this.bannerFn(t, win); }
  sign(icon, title, sub) {
    const s = this.el.sign;
    s.querySelector('svg').innerHTML = ICONS[icon] || ICONS.stau;
    s.querySelector('b').textContent = title; s.querySelector('span').textContent = sub || '';
    s.classList.remove('show'); void s.offsetWidth; s.classList.add('show');
    clearTimeout(this.signT); this.signT = setTimeout(() => s.classList.remove('show'), 4200);
    this.sound.play('tap', { gain: 0.6, rate: 0.75 });
  }
  get siren() { return this.cur && this.cur.key === 'rtw' ? this.cur.siren : 0; }
  unlocked(key) { return (this.gleich ? 0 : this.save.career.meters || 0) >= EVENTS.list[key].unlockKm * 1000; }

  /** Lauf beginnt; seed (1v1) macht Zeiten und Events für beide gleich */
  startRun({ enabled = true, seed = null } = {}) {
    this.stop();
    this.runDone = {};                 // in dieser Fahrt abgeschlossene Events (Battle-Pass-Missionen)
    this.enabled = enabled;
    this.gleich = seed != null;        // 1v1: nur Ereignisse, die jeder hat – sonst hängt die Strecke vom Karrierestand ab
    this.rnd = seed == null ? Math.random : mulberry32(seed);
    this.rnd2 = seed == null ? Math.random : mulberry32(seed ^ 0x9e3779b9);
    this.runT = 0;
    this.nextT = EVENTS.firstAfter + this.rnd() * 8;
    this.nextTun = EVENTS.firstAfter + 20 + this.rnd() * 40;
    this.features.autoZones = !enabled;
    this.checkT = 0;
    // Konvoi: ein paar Supersportwagen schon vorab laden (kein Ruckeln, wenn er kommt)
    if (enabled && this.unlocked('konvoi')) for (const k of SUPER.filter((x) => hasModel(x) && !modelReady(x)).slice(0, 3)) loadModel(k)?.catch?.(() => {});
  }
  stop() {
    const c = this.lastCtx;
    if (this.cur && !this.cur.done && c) this.cur.finish(false, c);
    if (this.tun && !this.tun.done && c) this.tun.finish(false, c);
    this.cur = null; this.tun = null; this.wartet = null;
    clearTimeout(this.signT); this.el.sign.classList.remove('show');
    this.features.autoZones = true;
  }
  /** Fahrt vorbei: Abdunkeln, Blaulicht und Hinweis weg; Kisten und Fahrzeuge bleiben im Bild, bis neu gestartet wird */
  ende() {
    if (this.cur && this.cur.key === 'schlaf' && !this.cur.done) this.cur.finish(false);
    this.el.blue.style.opacity = '0';
    clearTimeout(this.signT); this.el.sign.classList.remove('show');
  }
  /** nur die Lage nachziehen: beim Ausrollen nach einem Crash lief die Strecke weiter, die Ereignisse nicht (Rettung, Countdown) */
  lage(rP) {
    if (this.tun && !this.tun.done) this.tun.bau?.setzen(rP);
    for (const b of this.cur?.boxes || []) b.m.position.z = rP - b.r;
  }
  pickNext() {
    const keys = Object.keys(EVENTS.list).filter((k) => k !== 'tunnel' && this.unlocked(k));
    if (!keys.length) return null;
    return keys[Math.floor(this.rnd() * keys.length)];
  }
  begin(key, c) {
    const ev = new KINDS[key](this);
    ev.start(c);
    return ev;
  }
  /** nächstes Event starten; ist kein sicherer Weg frei, etwas später noch einmal, nach 30 s ein anderes */
  naechstes(c) {
    const k = this.wartet ? null : this.pickNext(), ev = this.wartet || (k && new KINDS[k](this));
    if (!ev) { this.nextT = this.runT + 10; return; }
    if (ev.platz && !ev.platz(c)) {
      ev.versuche = (ev.versuche || 0) + 1;
      this.wartet = ev.versuche < 60 ? ev : null;
      this.nextT = this.runT + 0.5;
      return;
    }
    this.wartet = null;
    ev.start(c);
    this.cur = ev;
  }
  /** c: { rP, ps, player, traffic, crash(cause), blocked } */
  update(dt, c) {
    this.lastCtx = c;
    this.msgT -= dt;
    if (this.msgQ.length && this.msgT <= 0) { const k = this.msgQ.shift(); this.banner(t('event.unlocked', { event: () => EVENTS.list[k].name }), true); this.msgT = 3; }
    if (!this.enabled) return;
    this.runT += dt;
    // Freischaltungen melden
    this.checkT -= dt;
    if (this.checkT <= 0) {
      this.checkT = 1;
      const seen = this.save.career.evSeen;
      for (const [k, v] of Object.entries(EVENTS.list)) if (!seen.includes(k) && this.unlocked(k)) { seen.push(k); if (v.unlockKm > 0 || seen.length > 2) this.msgQ.push(k); }
    }
    if (this.cur) { this.cur.update(dt, c); if (this.cur.done) this.end(this.cur); }
    if (this.tun) { this.tun.update(dt, c); if (this.tun.done) this.end(this.tun); }
    if (!this.cur && this.runT >= this.nextT) {
      if (c.blocked) this.nextT = this.runT + 5;          // Polizei oder Schleudern: kurz warten
      else if (c.traffic.fast) this.nextT = this.runT + 3;  // Schnellfahrer unterwegs: erst danach
      else this.naechstes(c);
    }
    if (!this.tun && this.unlocked('tunnel') && this.runT >= this.nextTun) {
      this.tun = this.begin('tunnel', c);
      if (this.tun.skip) { this.tun = null; this.nextTun = this.runT + 20; }
    }
  }
  end(ev) {
    if (ev.ok) { const E = this.save.career.events; E[ev.key] = (E[ev.key] || 0) + 1; this.runDone[ev.key] = (this.runDone[ev.key] || 0) + 1; }
    if (ev === this.cur) { this.cur = null; this.nextT = this.runT + EVENTS.gap[0] + this.rnd() * (EVENTS.gap[1] - EVENTS.gap[0]); }
    if (ev === this.tun) { this.tun = null; this.nextTun = this.runT + EVENTS.tunnelGap[0] + this.rnd() * (EVENTS.tunnelGap[1] - EVENTS.tunnelGap[0]); }
  }
  hits(rP, px, hw, hl) { return this.cur && this.cur.hits ? this.cur.hits(rP, px, hw, hl) : null; }
  zones() { return this.cur && this.cur.zones ? this.cur.zones() : []; }
  /** Übersicht fürs Profil */
  overview() {
    const km = (this.save.career.meters || 0) / 1000;
    return Object.entries(EVENTS.list).map(([k, v]) => ({ key: k, name: v.name, km: v.unlockKm, open: km >= v.unlockKm, done: this.save.career.events[k] || 0 }));
  }
}
