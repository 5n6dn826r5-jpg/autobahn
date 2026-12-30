// HIGHWAY OVERDOSE – Kulisse: Verkehr auf der Gegenfahrbahn (in jedem Modus) und die Formen der Großbauwerke.
// Keine Kollision, keine Punkte, kein Einfluss auf Spielregeln oder 1v1 (nur Math.random, nie der Spiel-Zufall).
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261230014131';
import { kmh } from './config.js?v=20261230014131';
import { oppLaneX } from './world.js?v=20261230014131';
import { pickLook, setLook } from './npccars.js?v=20261230014131';
import { fahrlichterSetzen } from './spiegelung.js?v=20261230014131';

const TYPES = ['sedan', 'golf', 'kombi', 'small', 'suv', 'sedan', 'golf', 'truck'];
const MAX = 9;              // höchstens so viele gleichzeitig (Leistung auf dem Handy)
const FAR = 330;            // tauchen im Dunst auf
const BEHIND = 40;

export class OppTraffic {
  constructor(traffic) {
    this.t = traffic;           // teilt sich den Fahrzeug-Pool mit dem echten Verkehr
    this.cars = [];
    this.next = 0;
    this.ghost = null;
    this.lookN = 0; this.lookMem = {};
  }

  clear() {
    for (const c of this.cars) { c.car.group.visible = false; this.t.pool.get(c.car.type).push(c.car); }
    this.cars = [];
  }

  /** dt: Spielzeit, ps: Spielertempo (m/s), ghost: Geisterfahrer-Modus (dann fahren sie in deine Richtung) */
  update(dt, ps, ghost) {
    if (ghost !== this.ghost) { this.clear(); this.ghost = ghost; this.next = 0; }
    const dir = ghost ? -1 : 1;                 // +1: kommen entgegen (z wächst)
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      c.z += (dir > 0 ? ps + c.v : ps - c.v) * dt;
      c.car.group.position.z = c.z;
      if (c.z > BEHIND || c.z < -FAR - 60) { c.car.group.visible = false; this.t.pool.get(c.car.type).push(c.car); this.cars.splice(i, 1); }
    }
    fahrlichterSetzen(this.t.cars, this.cars, dir);       // Spiegelung der Lichter auf nasser Straße
    this.next -= dt;
    if (this.next > 0 || this.cars.length >= MAX) return;
    this.next = 0.7 + Math.random() * 1.8;
    const truck = Math.random() < 0.18;
    const lane = truck ? 2 : Math.floor(Math.random() * 3);
    const v = kmh(truck ? 80 + Math.random() * 8 : [125, 110, 95][lane] + Math.random() * 25);
    // Geisterfahrer: wer schneller ist als du, kommt von hinten
    const fromBehind = dir < 0 && v > ps;
    const z = fromBehind ? BEHIND - 5 : -FAR;
    if (this.cars.some((c) => c.lane === lane && Math.abs(c.z - z) < 30)) return;
    const car = this.t.take(truck ? 'truck' : TYPES[Math.floor(Math.random() * (TYPES.length - 1))]);
    setLook(car, pickLook(this.lookMem, car.type, Math.imul(++this.lookN, 0x9e3779b1) ^ Math.floor(v * 1e4)));
    car.group.position.set(oppLaneX(lane), 0, z);
    car.group.rotation.y = dir > 0 ? Math.PI : 0;
    this.cars.push({ car, lane, z, v });
  }
}

// ------------------------------------------------------------------------------------------------------------
// Großbauwerke der Welten (nur Formen, gesetzt werden sie in landscape.js): Autobahnkreuz, Viadukt, zweite
// Hochstraßen-Ebene, Felsblöcke. Alle Maße in Metern, x wie in der Welt, z = -(r - Mitte), y = 0 auf der Fahrbahn.
// Jede Form ist ein einziges Netz mit Eckpunktfarben (ein Zeichenaufruf).
const BETON = [0.52, 0.52, 0.5], BETON_HELL = [0.68, 0.67, 0.64], UNTEN = [0.44, 0.43, 0.42], ASPHALT = [0.1, 0.1, 0.105], WEISS = [0.78, 0.78, 0.74], STAHL = [0.55, 0.58, 0.6];
const RAND_R = 9.725, RAND_L = -25.9, MITTE = -9.025;      // Geländekanten und Mittelstreifen wie in landscape.js (R0, L0, XM)

class Netz {
  constructor() { this.p = []; this.c = []; }
  viereck(a, b, c, d, f) { this.p.push(...a, ...b, ...c, ...a, ...c, ...d); for (let i = 0; i < 6; i++) this.c.push(f[0], f[1], f[2]); }
  /** Quader um (x, y, z); dreh um die Hochachse, oben: Breitenfaktor der Oberseite */
  quader(x, y, z, w, h, t, f, dreh = 0, oben = 1) {
    const s = Math.sin(dreh), k = Math.cos(dreh), P = (i, j, l) => { const q = j > 0 ? oben : 1, u = (i * w * q) / 2, v = (l * t * q) / 2; return [x + u * k + v * s, y + (j * h) / 2, z - u * s + v * k]; };
    const a = P(-1, -1, 1), b = P(1, -1, 1), c = P(1, 1, 1), d = P(-1, 1, 1), e = P(-1, -1, -1), g = P(1, -1, -1), m = P(1, 1, -1), n = P(-1, 1, -1);
    for (const q of [[a, b, c, d], [g, e, n, m], [b, g, m, c], [e, a, d, n], [d, c, m, n], [e, g, b, a]]) this.viereck(...q, f);
  }
  /** Querschnitt entlang eines Wegs ziehen. weg: [{ x, y, r }], profil(i): [[quer, hoch, Farbe der Kante zum nächsten Punkt], …] gegen den Uhrzeiger, in Fahrtrichtung gesehen */
  zug(weg, profil, zu = true) {
    let alt = null;
    for (let i = 0; i < weg.length; i++) {
      const p = weg[i], a = weg[Math.max(0, i - 1)], b = weg[Math.min(weg.length - 1, i + 1)], dx = b.x - a.x, dr = b.r - a.r, l = Math.hypot(dx, dr) || 1;
      const nx = dr / l, nr = -dx / l, pr = profil(i, p), ring = pr.map(([u, v]) => [p.x + nx * u, p.y + v, -(p.r + nr * u)]);
      if (alt) for (let k = 0; k < pr.length - (zu ? 0 : 1); k++) { const m = (k + 1) % pr.length; if (pr[k][2]) this.viereck(alt[k], ring[k], ring[m], alt[m], pr[k][2]); }
      alt = ring;
    }
  }
  form() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals();
    return g;
  }
}

/** glatte Kurve durch Stützpunkte [r, x, y] (Catmull-Rom), n Teile je Abschnitt */
function kurve(P, n = 6) {
  const out = [], q = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n + (i === P.length - 2 ? 1 : 0); j++) {
    const t = j / n, v = [0, 1, 2].map((k) => { const a = q(i - 1)[k], b = q(i)[k], c = q(i + 1)[k], d = q(i + 2)[k]; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); });
    out.push({ r: v[0], x: v[1], y: v[2] });
  }
  return out;
}

/** Fahrbahnträger mit Betonbrüstung: w halbe Breite, T Dicke */
const TRAEGER = (w, T, um = 1.3) => [[-w + um, -T, UNTEN], [w - um, -T, BETON], [w, -0.5, BETON_HELL], [w, 0.95, BETON_HELL], [w - 0.3, 0.95, BETON], [w - 0.36, 0, WEISS], [w - 0.7, 0, ASPHALT], [-w + 0.7, 0, WEISS], [-w + 0.36, 0, BETON], [-w + 0.3, 0.95, BETON_HELL], [-w, 0.95, BETON_HELL], [-w, -0.5, BETON]];

// --- Autobahnkreuz ---
export const KREUZ = { H: 7.8, VOR: 330, NACH: 300, AB: 430 };         // Höhe der querenden Fahrbahn, Ausdehnung vor und hinter der Mitte, Mitte hinter der Ausfahrt
// Wege der Rampen als [Streckenmeter ab Mitte, x, Höhe]
const AUSFAHRT = [[-150.5, 63.7, 0.012], [-128, 71, 0.35], [-100, 79.5, 1.9], [-66, 88, 4.4], [-36, 94, 6.7], [-13, 97.5, 7.75]];                      // verlängert die echte Abfahrt (rampX) bis zur Querstraße
const AUFFAHRT_L = [[-318, -27.6, 0.03], [-262, -30.2, 0.05], [-206, -35, 0.7], [-150, -43.5, 2.6], [-96, -55, 5.1], [-50, -66, 7.0], [-13, -73, 7.75]];     // Gegenrichtung: kommt links von der Querstraße herunter
const FLIEGER = [[9, -210, 7.75], [15, -165, 8.4], [27, -120, 10.6], [44, -78, 13.0], [62, -40, 14.4], [79, MITTE, 14.9], [100, 24, 14.6], [128, 58, 13.2], [164, 90, 10.4], [206, 114, 6.6], [250, 130, 2.9], [292, 140, 0.4]];
const am = (weg, r) => { for (let i = 1; i < weg.length; i++) if (r <= weg[i].r) { const a = weg[i - 1], b = weg[i], t = (r - a.r) / (b.r - a.r || 1); return a.x + (b.x - a.x) * t; } return weg[weg.length - 1].x; };
const W_AUS = kurve(AUSFAHRT), W_AUF = kurve(AUFFAHRT_L), W_FL = kurve(FLIEGER, 5);

/** liegt (q = Streckenmeter ab Mitte, x) näher als rand an einem Teil des Kreuzes? (kein Bewuchs, keine Windräder) */
export function kreuzBelegt(q, x, rand) {
  if (Math.abs(q) < 20 + rand) return true;
  if (q > -152 - rand && q < 0 && Math.abs(x - am(W_AUS, q)) < 7 + rand) return true;
  if (q < 0 && q > -330 && x < 0 && x > am(W_AUF, q) - 7 - rand) return true;                    // auch der Streifen zwischen Rampe und Fahrbahn bleibt offen
  return q > 0 && q < 300 && Math.abs(x - am(W_FL, Math.max(9, q))) < 9 + rand * 1.4;
}

/** Bauwerk (Brücken, Rampen, Masten) und Damm der Rampen (bekommt das Bodenmaterial der Welt) */
export function kreuzForm() {
  const N = new Netz(), H = KREUZ.H;
  // zwei parallele Überbauten der querenden Autobahn, über den Stützen dicker
  for (const s of [-1, 1]) {
    const weg = []; for (const x of [-250, -120, -60, -36]) weg.push({ x, y: H, r: s * 8.6 });
    for (let x = -31; x <= 15; x += 2) weg.push({ x, y: H, r: s * 8.6 });
    for (const x of [20, 60, 130, 250]) weg.push({ x, y: H, r: s * 8.6 });
    N.zug(weg, (i, p) => { const a = Math.min(1, Math.abs(p.x - MITTE) / 9.5); return TRAEGER(6.9, 1.05 + 0.75 * (1 - a) ** 2 + (p.x < -36 || p.x > 20 ? 0 : 0.35 * Math.max(0, Math.abs(p.x + 8.1) - 12) / 6)); });
    for (const z of [-3.4, 0, 3.4]) N.quader(MITTE, (H - 1.7) / 2, -(s * 8.6 + z), 0.95, H - 1.7, 1.25, BETON);
    N.quader(MITTE, H - 1.95, -(s * 8.6), 1.15, 0.7, 9.6, BETON);
    // Geländer auf der Brüstung
    for (const o of [-6.75, 6.75]) { const z = -(s * 8.6 + o); N.quader(-8, H + 1.62, z, 72, 0.09, 0.09, STAHL); N.quader(-8, H + 1.28, z, 72, 0.06, 0.06, STAHL); for (let x = -44; x <= 28; x += 3) N.quader(x, H + 1.28, z, 0.08, 0.7, 0.08, STAHL); }
  }
  // Widerlager mit schrägen Flügelmauern
  for (const [x, s] of [[RAND_R + 5.6, 1], [RAND_L - 5.6, -1]]) {
    N.quader(x + s * 1.2, (H - 1.0) / 2 - 0.4, 0, 2.6, H - 0.2, 32.5, BETON);
    for (const z of [-16.6, 16.6]) for (let i = 0; i < 4; i++) N.quader(x + s * (3 + i * 2.2), (H - 0.6 - i * 0.2) / 2 - 0.3, z, 2.3, H - 0.4 - i * 0.2, 0.6, BETON);
  }
  // Überflieger auf Einzelstützen, Stütze im Mittelstreifen statt auf einer Fahrbahn
  const fl = W_FL.filter((p) => p.y > 0.3);
  N.zug(fl, () => TRAEGER(4.4, 1.9, 1.9));
  for (const x of [-148, -112, -76, -44, MITTE, 24, 58, 88, 108]) {
    const i = fl.findIndex((p) => p.x >= x), p = fl[Math.max(0, i)]; if (p.y < 4) continue;
    const rr = x === MITTE ? 79 : p.r, yy = x === MITTE ? 14.9 : p.y;
    N.quader(x, (yy - 2.6) / 2 - 0.5, -rr, x === MITTE ? 1.15 : 1.9, yy - 1.4, x === MITTE ? 2.6 : 1.9, BETON);
    N.quader(x, yy - 2.25, -rr, x === MITTE ? 1.6 : 4.6, 0.9, x === MITTE ? 4.2 : 2.4, BETON_HELL, 0.45);
  }
  // Rampen: Fahrbahn mit Randlinien und Schutzplanke
  const rampe = (weg, w) => N.zug(weg, () => [[w, 0, ASPHALT], [w - 0.35, 0, WEISS], [w - 0.5, 0, ASPHALT], [-w + 0.5, 0, WEISS], [-w + 0.35, 0, ASPHALT], [-w, 0, null]], false);
  rampe(W_AUS, 2.5); rampe(W_AUF, 2.7);
  for (const [weg, o, von] of [[W_AUS, 3.1, -140], [W_AUS, -3.1, -96], [W_AUF, -3.3, -300], [W_AUF, 3.3, -170]]) {
    const w = weg.filter((p) => p.r > von);
    N.zug(w, () => [[o - 0.05, 0.42, STAHL], [o + 0.05, 0.42, STAHL], [o + 0.05, 0.76, STAHL], [o - 0.05, 0.76, STAHL]]);
    for (let i = 0; i < w.length - 1; i += 1) { const a = w[i], b = w[i + 1], l = Math.hypot(b.x - a.x, b.r - a.r); N.quader(a.x + ((b.r - a.r) / l) * o, a.y + 0.2, -(a.r - ((b.x - a.x) / l) * o), 0.1, 0.9, 0.1, STAHL); }
  }
  // Lichtmasten mit Leuchtenkranz
  for (const [x, r] of [[27, -46], [-46, -40], [31, 52], [-52, 34], [70, -70]]) {
    const b = r < 0 && x > 0 ? 0 : 0.4;
    N.quader(x, 12.5 + b, -r, 0.42, 25, 0.42, STAHL, 0.6, 0.45);
    N.quader(x, 25 + b, -r, 2.6, 0.25, 2.6, STAHL, 0.3);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; N.quader(x + Math.cos(a) * 1.7, 24.75 + b, -r + Math.sin(a) * 1.7, 0.7, 0.24, 0.5, [2.6, 2.3, 1.8], -a); }
  }
  const D = new Netz(), G = [1, 1, 1];
  for (const [weg, w] of [[W_AUS, 3.6], [W_AUF, 3.8], [W_FL.filter((p) => p.r > 215), 5.2]]) D.zug(weg.filter((p) => p.y > 0.02 || p.r < -100), (i, p) => { const a = Math.max(0.02, p.y - 0.05) + 0.8, y = -0.03 - p.y * 0.004; return [[w, y, G], [-w, y, G], [-w - a * 1.7, -a, null], [w + a * 1.7, -a, G]]; });
  return { bau: N.form(), damm: D.form() };
}

// --- Viadukt über den Alpenpass ---
export const VIADUKT = { H: 31, weg: (x) => 0.0021 * (x + 8) ** 2 * (x < -8 ? 1 : 0.55) };          // Fahrbahnhöhe; Streckenmeter ab Mitte je x: der Bogen schwingt nach vorn weg
export function viaduktForm() {
  const N = new Netz(), P = [-292, -240, -188, -136, -84, -36.5, 21.5, 70, 112], H = VIADUKT.H, weg = [], tief = [];
  for (let i = 0; i < P.length - 1; i++) { const n = 14; for (let j = 0; j < n + (i === P.length - 2 ? 1 : 0); j++) { const t = j / n, x = P[i] + (P[i + 1] - P[i]) * t, u = Math.min(1, Math.abs(t * 2 - 1) * 1.02); weg.push({ x, y: H, r: VIADUKT.weg(x) }); tief.push(2.1 + 10.5 * (1 - Math.sqrt(Math.max(0, 1 - u * u)))); } }
  const F1 = [0.92, 0.86, 0.75], F2 = [0.8, 0.74, 0.64], F3 = [0.56, 0.52, 0.46];
  N.zug(weg, (i) => { const t = tief[i], w = 3.1; return [[-w, -t, F3], [w, -t, F2], [w, -0.9, F1], [w + 0.75, -0.55, F1], [w + 0.75, 0.9, F1], [w + 0.45, 0.9, F2], [w + 0.45, 0, ASPHALT], [-w - 0.45, 0, F2], [-w - 0.45, 0.9, F1], [-w - 0.75, 0.9, F1], [-w - 0.75, -0.55, F1], [-w, -0.9, F2]]; });
  for (const x of P) {
    const r = VIADUKT.weg(x), a = Math.atan(2 * 0.0021 * (x + 8) * (x < -8 ? 1 : 0.55));
    N.quader(x, H - 7.5, -r, 5.2, 10, 6.3, F2, a);                         // Kämpfer
    N.quader(x, H - 12.6, -r, 6.0, 0.8, 7.1, F1, a);
    N.quader(x, H - 42, -r, 6.2, 58, 8.2, F2, a, 0.78);                    // Pfeiler bis unter den Seespiegel, nach unten breiter
  }
  return N.form();
}

// --- zweite Hochstraßen-Ebene (Tokyo Bay): 10-m-Stück, wird entlang eines Wegs geschert aneinandergesetzt ---
export function hochstrasseForm() {
  const N = new Netz(), B = [0.46, 0.47, 0.5], U = [0.3, 0.31, 0.34], K = [0.56, 0.57, 0.6], w = 5.4;
  N.zug([{ x: 0, y: 0, r: -5.01 }, { x: 0, y: 0, r: 5.01 }], () => [[-2.5, -2.1, U], [2.5, -2.1, U], [3.1, -0.9, U], [w, -0.55, K], [w, 1.15, B], [w - 0.28, 1.15, B], [w - 0.34, 0, ASPHALT], [-w + 0.34, 0, B], [-w + 0.28, 1.15, B], [-w, 1.15, K], [-w, -0.55, U], [-3.1, -0.9, U]]);
  for (const s of [-1, 1]) { N.quader(s * (w + 0.04), 0.3, 4.9, 0.12, 1.7, 0.16, U); N.quader(s * (w - 0.1), 2.0, 0, 0.1, 1.7, 0.1, B); }
  return N.form();
}
/** Einzelstütze mit Hammerkopf (Höhe 1, wird gestreckt) und Rahmen quer über die Straße mit Stielen neben den Fahrbahnen und im Mittelstreifen */
export function stuetzeForm() {
  const N = new Netz(), B = [0.42, 0.43, 0.46];
  N.quader(0, -0.5, 0, 2.3, 1, 2.0, B);
  return N.form();
}
export function kopfForm() {
  const N = new Netz(), B = [0.44, 0.45, 0.48];
  N.zug([{ x: 0, y: 0, r: -1.2 }, { x: 0, y: 0, r: 1.2 }], () => [[-1.4, -3.6, B], [1.4, -3.6, B], [4.2, -2.7, B], [4.2, -2.05, B], [-4.2, -2.05, B], [-4.2, -2.7, B]]);
  for (const z of [-1.2, 1.2]) { const P = [[-1.4, -3.6], [1.4, -3.6], [4.2, -2.7], [4.2, -2.05], [-4.2, -2.05], [-4.2, -2.7]].map(([x, y]) => [x, y, z]), q = z > 0 ? P : P.slice().reverse(); N.viereck(q[0], q[1], q[2], q[3], B); N.viereck(q[0], q[3], q[4], q[5], B); }
  return N.form();
}

// --- Felsblock: Kugel, an vielen zufälligen Ebenen abgeschlagen, mit angelehnten kleineren Blöcken ---
export function felsForm(seed, gruen) {
  let s = seed * 7919 + 13; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const teile = [], block = (det, cx, cy, cz, sx, sy, sz, n) => {
    const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, E = [];
    g.deleteAttribute('uv');
    for (let i = 0; i < n; i++) { const a = R() * 6.283, y = R() * 1.7 - 0.7, q = Math.sqrt(Math.max(0.05, 1 - Math.min(1, y * y))); E.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.52 + R() * 0.3]); }
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      for (let k = 0; k < 2; k++) for (const [a, b, c, d] of E) { const l = Math.hypot(a, b, c), t = (x * a + y * b + z * c) / l - d; if (t > 0) { x -= (a / l) * t; y -= (b / l) * t; z -= (c / l) * t; } }
      p.setXYZ(i, cx + x * sx, cy + y * sy, cz + z * sz);
    }
    teile.push(g);
  };
  block(2, 0, 0.1, 0, 1, 1.05, 1, 15);
  for (let i = 0; i < 4; i++) { const a = R() * 6.283; block(1, Math.cos(a) * 0.72, -0.25 + R() * 0.45, Math.sin(a) * 0.72, 0.4 + R() * 0.3, 0.45 + R() * 0.45, 0.4 + R() * 0.3, 9); }
  const g = mergeGeometries(teile, false); g.computeVertexNormals();
  const n = g.attributes.normal, c = new Float32Array(n.count * 3), T = gruen || [1, 1, 1];
  for (let i = 0; i < n.count; i++) c.set(T, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
