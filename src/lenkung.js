// Räder des eigenen Autos: Die Vorderräder schlagen beim Lenken ein, alle vier rollen mit dem Tempo und bleiben auf der
// Fahrbahn, wenn sich die Karosserie neigt. Nur zur Laufzeit und nur am eigenen Auto: Die Modelle führen alle vier Räder in
// gemeinsamen Netzen. Statt sie in viele Einzelteile zu zerlegen, bekommt jeder Punkt eine Radnummer und die Grafikkarte
// bewegt die Räder (Skinning) – kein zusätzlicher Zeichenaufruf. Punkte, Normalen und Dreiecke bleiben die geteilten
// Originaldaten des Modells, die Zuordnung wird je Modell einmal berechnet.
import * as THREE from 'three';
import { modelReady } from './glbcar.js?v=20261224122606';
import { setBrake } from './cars.js?v=20261224122606';

export const LENK = {
  max: 10 * Math.PI / 180,   // größter Einschlag (alle Modelle nachgemessen, auch mit Bodykit: kein Reifen berührt das Radhaus)
  eng: { m4f82: 0.75, m3e30: 0.8, manta: 0.8, panamera: 0.9, m3gtr: 0.9 },      // Modelle mit weniger Platz im Radhaus: Anteil am größten Einschlag (nur Optik)
  vVoll: 13, aVoll: 110,     // Querbewegung (m/s) und Querbeschleunigung (m/s²) für vollen Einschlag, beide Anteile zusammen
  tempo: 13,                 // Dämpfung (1/s): folgt weich, ohne nachzuschwingen
  luft: 0.02,                // so weit federt ein Rad beim Wanken höchstens ins Radhaus, der Rest hebt die Karosserie
};
const RAD = /^(tire|rim|disc|caliper)$|_logo$/;      // Radteile (mit Felgenlogo)
const FEST = /^caliper$/;                             // lenkt mit, dreht sich aber nicht
const GEMISCHT = ['chrome', 'dark'];                  // können Nabenkappen enthalten (z. B. MX-5)
const NAMEN = ['lv', 'rv', 'lh', 'rh'];               // links/rechts, vorn/hinten
const eins = new THREE.Matrix4();

/** Mitte, Radius und Breite der vier Räder; null = keine vier sauberen Räder */
const masse = new WeakMap();
function radMasse(geo) {
  if (masse.has(geo)) return masse.get(geo);
  const P = geo.attributes.position.array, q = NAMEN.map(() => [9, 9, 9, -9, -9, -9]);
  let xm = 0;
  for (let i = 0; i < P.length; i += 3) xm = Math.max(xm, Math.abs(P[i]));
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2];
    if (Math.abs(x) < xm * 0.6) continue;             // Ersatzrad am Heck
    const b = q[(x < 0 ? 0 : 1) + (z < 0 ? 0 : 2)];
    b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.min(b[2], z);
    b[3] = Math.max(b[3], x); b[4] = Math.max(b[4], y); b[5] = Math.max(b[5], z);
  }
  // Neuere Modelle haben unten abgeplattete Reifen (Aufstandsfläche): Halbmesser aus der Länge, Mitte von oben gemessen. Sonst drehten sich die
  // Räder bis zu 10 mm neben der Achse. platt = so viel fehlt der Höhe am halben Durchmesser
  const l = q.map((b) => {
    const rz = (b[5] - b[2]) / 2, h = (b[4] - b[1]) / 2, platt = rz - h, r = platt > 0 ? rz : h;
    return { x: (b[0] + b[3]) / 2, y: b[4] - r, z: (b[2] + b[5]) / 2, r, platt, w: (b[3] - b[0]) / 2 };
  });
  const gut = l.every((w) => w.r > 0.2 && w.r < 0.6 && w.platt > -0.01 && w.platt < 0.015 && w.w < 0.25);
  const m = gut ? { l, xm } : null;
  masse.set(geo, m);
  return m;
}

/** Jeder Punkt hängt ganz an einem „Knochen“: eine gemeinsame Liste für alle Räder (darf länger sein als nötig) */
let voll = null;
function gewichte(n) {
  if (!voll || voll.count < n) { const g = new Uint8Array(Math.ceil(n / 32768) * 32768 * 4); for (let i = 0; i < g.length; i += 4) g[i] = 255; voll = new THREE.BufferAttribute(g, 4, true); }
  return voll;
}

/** Kopie mit Radnummer je Punkt; false = kein Radteil darin, null = Dreiecke hängen über zwei Räder (nicht trennbar).
 *  Manche Modelle führen die linken Räder als Spiegelbild: Deren Dreiecke zeigen nach innen, man sähe durch den Reifen auf seine
 *  Rückseite. Zeigt ein Dreieck gegen seine Normalen, wird es gewendet (eigene Dreiecksliste). */
const teile = new WeakMap();
function zuordnen(geo, m, key) {
  if (teile.has(geo)) return teile.get(geo);
  const P = geo.attributes.position.array, n = P.length / 3, nr = new Uint8Array(n * 4), rad = RAD.test(key), dreh = FEST.test(key) ? 1 : 5, xi = m.xm * 0.45;
  let drin = 0, x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9;
  for (let i = 0; i < n; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z;
    if (x < xi && x > -xi) continue;
    const j = (x < 0 ? 0 : 1) + (z < 0 ? 0 : 2), w = m.l[j], dy = y - w.y, dz = z - w.z, R = w.r * (rad ? 1.06 : 0.6), dx = x - w.x, B = w.w + (rad ? 0.12 : 0.03);
    if (dy * dy + dz * dz > R * R || dx > B || dx < -B) continue;
    nr[i * 4] = dreh + j; drin++;
  }
  let neu = false;
  if (drin) {
    const I = geo.index ? geo.index.array : null, N = I ? I.length : n, Q = rad && geo.attributes.normal ? geo.attributes.normal.array : null;
    let um = null, ganz = true;
    for (let i = 0; i < N; i += 3) {
      const na = I ? I[i] : i, nb = I ? I[i + 1] : i + 1, nc = I ? I[i + 2] : i + 2, k = nr[na * 4];
      if (k !== nr[nb * 4] || k !== nr[nc * 4]) { ganz = false; break; }
      if (!k || !Q) continue;
      const a = na * 3, b = nb * 3, c = nc * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      if ((uy * vz - uz * vy) * (Q[a] + Q[b] + Q[c]) + (uz * vx - ux * vz) * (Q[a + 1] + Q[b + 1] + Q[c + 1]) + (ux * vy - uy * vx) * (Q[a + 2] + Q[b + 2] + Q[c + 2]) >= 0) continue;
      if (!um) { if (I) um = I.slice(); else { um = new Uint32Array(N); for (let q = 0; q < N; q++) um[q] = q; } }
      um[i + 1] = nc; um[i + 2] = nb;
    }
    if (!ganz) neu = null;
    else {
      neu = new THREE.BufferGeometry();
      for (const [k, a] of Object.entries(geo.attributes)) neu.setAttribute(k, a);     // dieselben Daten wie im Modell, nicht kopiert
      neu.setIndex(um ? new THREE.BufferAttribute(um, 1) : geo.index);
      neu.setAttribute('skinIndex', new THREE.BufferAttribute(nr, 4));
      neu.setAttribute('skinWeight', gewichte(n));
      neu.boundingBox = new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
      neu.boundingSphere = neu.boundingBox.getBoundingSphere(new THREE.Sphere());
    }
  }
  teile.set(geo, neu);
  return neu;
}

/** Größter sichtbarer Drehschritt je Bild. Zwischen zwei Bildern dreht ein Rad bei Autobahntempo weiter als von Speiche zu
 *  Speiche: Ungebremst stünde es scheinbar still oder liefe rückwärts. Darum höchstens gut ein Drittel des Speichenabstands. */
const schritte = new WeakMap(), SIN = Float32Array.from({ length: 360 }, (_, i) => Math.sin(i * Math.PI / 180));
function drehschritt(geo, m) {
  if (!geo) return 0.2;
  if (schritte.has(geo)) return schritte.get(geo);
  const P = geo.attributes.position.array, I = geo.index ? geo.index.array : null, N = I ? I.length : P.length / 3, w = m.l[0], H = new Float32Array(360), r0 = (w.r * 0.3) ** 2, r1 = (w.r * 0.6) ** 2;
  for (let i = 0; i < N; i += 3) {
    const a = (I ? I[i] : i) * 3;
    if (P[a] > 0) continue;
    const ay = P[a + 1] - w.y, az = P[a + 2] - w.z;
    if (ay * ay + az * az > w.r * w.r) continue;
    const b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3;
    const uy = P[b + 1] - w.y - ay, uz = P[b + 2] - w.z - az, vy = P[c + 1] - w.y - ay, vz = P[c + 2] - w.z - az, F = Math.abs(uy * vz - uz * vy);
    if (F < 2e-6) continue;                           // von der Seite gesehen fast ohne Fläche
    // Fläche von der Seite gesehen auf die Winkel verteilen (große Dreiecke in mehreren Punkten, sonst zählt die Unterteilung der Felgenringe)
    const t = Math.min(4, Math.ceil(Math.sqrt(F) / 0.012));
    for (let p = 0; p < t; p++) for (let q = 0; q < t - p; q++) {
      const g = (p + 1 / 3) / t, h = (q + 1 / 3) / t, y = ay + uy * g + vy * h, z = az + uz * g + vz * h, rho = y * y + z * z;
      if (rho > r0 && rho < r1) H[Math.floor((Math.atan2(y, z) / Math.PI + 1) * 180) % 360] += F * 2 / (t * (t + 1));
    }
  }
  let k = 10, best = 0; const A = [];
  for (let n = 3; n <= 40; n++) {
    let s = 0, c = 0;
    for (let i = 0; i < 360; i++) { s += H[i] * SIN[i * n % 360]; c += H[i] * SIN[(i * n + 90) % 360]; }
    A[n] = Math.hypot(s, c);
    if (A[n] > best) { best = A[n]; k = n; }
  }
  if (A[2 * k] > best * 0.7) k *= 2;                  // Doppelspeichen
  const s = Math.min(0.42, 0.36 * 2 * Math.PI / k);
  schritte.set(geo, s);
  return s;
}

/** Radteile eines geladenen Modells vorab berechnen, ein Teil je Schritt: Der Autowechsel selbst ruckelt dann nicht */
export async function vorbereiten(key) {
  const M = modelReady(key), G = M && M.geos, pause = () => new Promise((r) => setTimeout(r));
  if (!G || !G.tire) return;
  await pause();
  const m = radMasse(G.tire);
  if (!m) return;
  for (const [k, g] of Object.entries(G)) if (RAD.test(k) || GEMISCHT.includes(k)) { await pause(); zuordnen(g, m, k); }
  await pause();
  drehschritt(G.rim, m);
}

/** Eigenes Material für die beweglichen Teile: Der Verkehr benutzt dieselben Reifen- und Felgenmaterialien, sonst wechselte die Grafikkarte ständig das Programm */
const eigen = new WeakMap();
function eigenesMaterial(m) { if (!eigen.has(m)) { const k = m.clone(); eigen.set(m, k); eigen.set(k, k); } return eigen.get(m); }

/** Bewegliche Räder an ein frisch gebautes Auto montieren (vor Optik und Tieferlegung). Ohne vier sauber trennbare Räder bleibt es, wie es ist. */
export function montiereRaeder(car) {
  car.raeder = null;
  const tire = car.meshes && car.meshes.tire, m = tire && radMasse(tire.geometry);
  if (!m) return null;
  const neu = [];
  for (const [k, mesh] of Object.entries(car.meshes)) {
    if (!RAD.test(k) && !GEMISCHT.includes(k)) continue;
    const g = zuordnen(mesh.geometry, m, k);
    if (g) neu.push([k, mesh, g]); else if (g === null && RAD.test(k)) return null;
  }
  const schritt = drehschritt(car.meshes.rim && car.meshes.rim.geometry, m);
  const skelette = [];
  /** neun „Knochen“: 0 = Karosserie, 1–4 Rad gelenkt (Bremssattel), 5–8 Rad gelenkt und gedreht. Reihenfolge wie NAMEN */
  const skelett = (mesh) => {
    const b = Array.from({ length: 9 }, () => new THREE.Bone()), s = new THREE.Skeleton(b, b.map(() => eins));
    skelette.push({ s, b, mesh });
    return s;
  };
  let gemeinsam = null;
  for (const [k, alt, g] of neu) {
    const s = new THREE.SkinnedMesh(g, eigenesMaterial(alt.material));
    s.bindMode = THREE.DetachedBindMode;              // die Matrizen gelten in Fahrzeug-Koordinaten
    s.castShadow = alt.castShadow;
    s.boundingBox = g.boundingBox.clone();
    s.boundingSphere = g.boundingSphere.clone(); s.boundingSphere.radius += 0.12;
    s.bind(/^(tire|rim|disc|caliper)$/.test(k) ? (gemeinsam ||= skelett(null)) : skelett(s), eins);      // tiefergelegte Teile mit Rad-Anteil gleichen ihren Versatz selbst aus
    car.body.children[car.body.children.indexOf(alt)] = s; alt.parent = null; s.parent = car.body;
    car.meshes[k] = s;
  }
  const max = LENK.max * (car.glb && LENK.eng[car.type] || 1);
  const R = car.raeder = {
    m: m.l, schritt, max, einschlag: 0, weg: 0, winkel: [0, 0], federweg: [0, 0, 0, 0],
    /** Einschlag weich nachführen: soll −1 … 1 (rechts … links) */
    lenke(soll, dt) { this.einschlag += (Math.max(-1, Math.min(1, soll)) * max - this.einschlag) * (1 - Math.exp(-LENK.tempo * dt)); },
    rolle(meter) { this.weg += meter; },
    gerade() { this.einschlag = 0; },
    zeige() { zeige(car, this, skelette); },
    frei() { for (const k of skelette) k.s.dispose(); },
  };
  // unmittelbar vor jedem Zeichnen, egal wer zeichnet (Fahrt, Pause, Fotomodus)
  car.group.updateMatrixWorld = function (force) { R.zeige(); THREE.Group.prototype.updateMatrixWorld.call(this, force); };
  R.zeige();
  return R;
}

/** sichtbarer Drehschritt (rad) zum echten: bis zum halben größten Schritt genau, darüber läuft er weich gegen ihn */
export function sichtbar(echt, max) { const h = max / 2; return echt <= h ? echt : h + h * (1 - Math.exp(-(echt - h) / h)); }

const M = new THREE.Matrix4(), D = new THREE.Matrix4();
function zeige(car, R, skelette) {
  // Drehung seit dem letzten Bild nach Weg und Radumfang
  if (R.weg > 0) for (const a of [0, 1]) R.winkel[a] = (R.winkel[a] + sichtbar(R.weg / R.m[a * 2].r, R.schritt)) % (Math.PI * 2);
  R.weg = 0;
  // Neigung der Karosserie: Räder federn einzeln so weit ein und aus, dass sie auf der Fahrbahn stehen
  const { x: rx, z: rz } = car.body.rotation, sx = Math.sin(rx), cx = Math.cos(rx), sz = Math.sin(rz), cz = Math.cos(rz);
  const hub = (w, h) => { const y0 = w.y - w.r; return ((y0 - h + w.z * sx) / cx - w.x * sz) / cz - y0; };
  const heb = Math.max(0, ...R.m.map((w) => hub(w, 0))) - LENK.luft;
  car.body.position.y = heb > 0 ? heb : 0;
  for (let i = 0; i < 4; i++) R.federweg[i] = hub(R.m[i], car.body.position.y);
  const sl = Math.sin(R.einschlag), cl = Math.cos(R.einschlag), spur = car.spur;      // Widebody: Räder je Seite weiter außen [vorn, hinten], nur Optik (bodykit.js)
  for (const { b, mesh } of skelette) {
    const lift = mesh ? -mesh.position.y : 0;
    for (let i = 0; i < 4; i++) {
      const w = R.m[i], v = i < 2;
      if (v) M.set(cl, 0, sl, 0, 0, 1, 0, 0, -sl, 0, cl, 0, 0, 0, 0, 1); else M.identity();
      M.setPosition(w.x + (spur ? Math.sign(w.x) * spur[v ? 0 : 1] : 0), w.y + R.federweg[i] + lift, w.z);
      b[1 + i].matrixWorld.copy(M).multiply(D.makeTranslation(-w.x, -w.y, -w.z));
      b[5 + i].matrixWorld.copy(M).multiply(D.makeRotationX(-R.winkel[v ? 0 : 1])).multiply(D.makeTranslation(-w.x, -w.y, -w.z));
    }
  }
}

// ---------------------------------------------------------------- Bremslicht
export const BREMSE = { an: 1.5, aus: 0.8, tempo: 5 };       // m/s² geglättet: an ab spürbarer Verzögerung (nach etwa 0,1 s), aus erst deutlich darunter (hält kurz nach)
/** Verzögerung glätten; liefert, ob gebremst wird. Sprünge in einem einzelnen Schritt (Rempler, Rettung) zählen kaum */
/** Bremslicht samt Leuchtenglas: Bei den Modellen liegt über dem Leuchtband ein rotes Glas, ohne dessen Glühen sähe man den Unterschied kaum.
 *  Eigenes Material, der Verkehr benutzt dasselbe Glas. Zersplitterte Rückleuchten bleiben dunkel. */
const glut = new WeakMap();
export function bremslicht(car, an) {
  if (car.origMat && car.origMat.tail) an = false; else setBrake(car, an);
  const m = car.meshes.taillens;
  if (!m) return;
  if (!an) { if (m.userData.glas) m.material = m.userData.glas; return; }
  if (m.userData.glas && m.material !== m.userData.glas) return;
  const g = m.userData.glas = m.material;
  if (!glut.has(g)) { const h = g.clone(); h.emissive.set(0xff0018); h.emissiveIntensity = 1.15; h.opacity = Math.max(g.opacity, 0.85); glut.set(g, h); }
  m.material = glut.get(g);
}

export class Bremswaechter {
  constructor() { this.reset(); }
  reset() { this.vAlt = null; this.verz = 0; this.an = false; }
  /** sofort: beim Schleudern (Zeitlupe) ohne spürbare Verzögerung der Anzeige */
  schritt(dt, v, sofort = false) {
    const a = this.vAlt === null || dt <= 0 ? 0 : Math.max(0, Math.min(6, (this.vAlt - v) / dt));
    this.vAlt = v;
    this.verz += (a - this.verz) * (1 - Math.exp(-BREMSE.tempo * (sofort ? 8 : 1) * dt));
    this.an = this.verz > (this.an ? BREMSE.aus : BREMSE.an);
    return this.an;
  }
}
