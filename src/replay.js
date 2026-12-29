// Geisterfahrt im Zeitrennen (Punkt 33): Aufzeichnung mit 20 Hz, Kompression, Prüfung, Wiedergabe als Geisterauto.
// Getrennt vom Geisterfahrer-Modus (ghost.js). Ein Geist ist nur mit derselben Konfiguration (ttKey: Welt, Strecken-,
// Fahrzeug-, Verkehrs- und Regelversion) und demselben Seed kompatibel. Er hat keine Kollision und beeinflusst nichts.
import * as THREE from 'three';
import { TT, ttKey, ttSeed, deltaBild } from './timetrial.js?v=20261229014726';
import { t, sprache } from './i18n.js?v=20261229014726';
import { disposeCar } from './cars.js?v=20261229014726';

export const REPLAY = { v: 1, hz: 20, maxSamples: 90 * 20 + 2, maxStep: 6, maxX: 12, maxChars: 60000, maxBytes: 4 + 4096 + (90 * 20 + 2) * 6 };
/** Bedingungen der Fahrt als einzelne Felder (zusätzlich zum Schlüssel; Wetter, Verkehr und Start folgen aus Seed und Version); ältere Aufzeichnungen ohne diese Angaben bleiben gültig */
const umstand = (world) => ({ world, track: TT.version.track, car: TT.version.car, traffic: TT.version.traffic, rules: TT.version.rules, seed: ttSeed(world) });
const LOCAL_KEY = 'autobahn.ttghosts';      // neuer Schlüssel, bestehende Speicherstände bleiben unberührt

/** nimmt Proben im festen 20-Hz-Raster auf (zwischen zwei Simulationsschritten linear eingeteilt) */
export class Recorder {
  constructor(world) {
    this.world = world; this.key = ttKey(world); this.seed = ttSeed(world);
    this.meta = umstand(world);
    this.d = []; this.x = []; this.yaw = []; this.next = 0; this.prev = null; this.full = false;
  }
  sample(t, d, x, yaw) {
    if (this.full || !Number.isFinite(t)) return;
    const p = this.prev, step = 1 / REPLAY.hz;
    if (!p) { this.push(d, x, yaw); this.next = step; this.prev = { t, d, x, yaw }; return; }
    while (this.next <= t + 1e-9) {
      const f = t > p.t ? (this.next - p.t) / (t - p.t) : 1;
      this.push(p.d + (d - p.d) * f, p.x + (x - p.x) * f, p.yaw + (yaw - p.yaw) * f);
      this.next += step;
      if (this.full) return;
    }
    this.prev = { t, d, x, yaw };
  }
  push(d, x, yaw) {
    this.d.push(d); this.x.push(x); this.yaw.push(yaw);
    if (this.d.length >= REPLAY.maxSamples) this.full = true;
  }
  /** fertige Aufzeichnung (nur für eine beendete Fahrt) */
  finish(run) {
    if (run.state !== 'finish' || this.d.length < 20) return null;
    return { v: REPLAY.v, key: this.key, seed: this.seed, meta: this.meta, hz: REPLAY.hz, time: Math.round(run.endT * 1000) / 1000,
      splits: run.splits.map((s) => Math.round(s * 1000) / 1000), d: this.d.slice(), x: this.x.slice(), yaw: this.yaw.slice() };
  }
}

// ---------------------------------------------------------------- Kompression
// Ganzzahlen: Strecke in cm (Differenzen), Querposition in cm, Kurs in Milliradiant (beides Differenzen).
// Danach Deflate (CompressionStream, wo vorhanden), sonst roh. Ergebnis: "HO1z:" oder "HO1r:" + Base64.
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
async function pipe(u8, Stream, max = Infinity) {
  const r = new Blob([u8]).stream().pipeThrough(new Stream('deflate-raw')).getReader(), teile = [];
  let n = 0;
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.length;
    if (n > max) { r.cancel().catch(() => {}); throw new Error('daten'); }      // aufgeblähte Daten: abbrechen, nicht erst auspacken
    teile.push(value);
  }
  const out = new Uint8Array(n); let o = 0;
  for (const t of teile) { out.set(t, o); o += t.length; }
  return out;
}
function packRec(rec) {
  const n = rec.d.length, head = new TextEncoder().encode(JSON.stringify({ v: rec.v, key: rec.key, seed: rec.seed, meta: rec.meta, hz: rec.hz, time: rec.time, splits: rec.splits, n }));
  const body = new Int16Array(n * 3);
  let pd = 0, px = 0, py = 0;
  for (let i = 0; i < n; i++) {
    const d = Math.round(rec.d[i] * 100), x = Math.round(rec.x[i] * 100), y = Math.round(rec.yaw[i] * 1000);
    body[i] = clamp16(d - pd); body[n + i] = clamp16(x - px); body[2 * n + i] = clamp16(y - py);
    pd += body[i]; px += body[n + i]; py += body[2 * n + i];      // Fehler laufen nicht auf
  }
  const u = new Uint8Array(4 + head.length + body.byteLength);
  new DataView(u.buffer).setUint32(0, head.length, true);
  u.set(head, 4); u.set(new Uint8Array(body.buffer), 4 + head.length);
  return u;
}
const clamp16 = (v) => Math.max(-32768, Math.min(32767, v));
export async function encodeRec(rec) {
  const raw = packRec(rec);
  if (typeof CompressionStream === 'function') { try { return `HO1z:${b64(await pipe(raw, CompressionStream))}`; } catch { /* roh */ } }
  return `HO1r:${b64(raw)}`;
}
export async function decodeRec(str) {
  if (typeof str !== 'string' || str.length > REPLAY.maxChars) throw new Error('daten');
  const m = /^HO1([zr]):([A-Za-z0-9+/=]+)$/.exec(str);
  if (!m) throw new Error('format');
  let u = unb64(m[2]);
  if (m[1] === 'z') { if (typeof DecompressionStream !== 'function') throw new Error('entpacken'); u = await pipe(u, DecompressionStream, REPLAY.maxBytes); }
  if (u.length < 8 || u.length > REPLAY.maxBytes) throw new Error('daten');
  const hl = new DataView(u.buffer, u.byteOffset, u.byteLength).getUint32(0, true);
  if (hl > 4096 || 4 + hl > u.length) throw new Error('format');
  const head = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + hl)));
  if (!head || typeof head !== 'object' || Array.isArray(head)) throw new Error('format');
  const n = Number.isInteger(head.n) ? head.n : 0, bytes = u.subarray(4 + hl);
  if (!(n > 0) || n > REPLAY.maxSamples || bytes.length !== n * 6) throw new Error('format');
  const body = new Int16Array(bytes.slice().buffer);
  const rec = { v: head.v, key: head.key, seed: head.seed, meta: head.meta, hz: head.hz, time: head.time, splits: head.splits, d: [], x: [], yaw: [] };
  let d = 0, x = 0, y = 0;
  for (let i = 0; i < n; i++) { d += body[i]; x += body[n + i]; y += body[2 * n + i]; rec.d.push(d / 100); rec.x.push(x / 100); rec.yaw.push(y / 1000); }
  return rec;
}

/** Prüfung: passt die Aufzeichnung zu dieser Strecke und ist sie fahrbar? Gibt einen Fehlertext oder null zurück.
 *  serverMs: vom Server bestätigte Bestzeit (ms), falls bekannt */
export function validateRec(rec, world, serverMs = null) { const f = pruefe(rec, world, serverMs); return f === null ? null : f || '–'; }      // auch ohne Sprachpaket nie leer: ein leerer Text hieße „gültig“
function pruefe(rec, world, serverMs) {
  if (!rec || typeof rec !== 'object' || rec.v !== REPLAY.v || rec.hz !== REPLAY.hz) return t('ghost.error.format');
  if (rec.key !== ttKey(world) || rec.seed !== ttSeed(world)) return t('ghost.error.otherTrack');
  if (rec.meta !== undefined) {
    const soll = umstand(world), ist = rec.meta && typeof rec.meta === 'object' ? rec.meta : {};
    if (Object.keys(soll).some((k) => ist[k] !== soll[k])) return t('ghost.error.otherTrack');
  }
  if (![rec.d, rec.x, rec.yaw].every(Array.isArray)) return t('ghost.error.incomplete');
  const n = rec.d.length;
  if (n < 20 || n > REPLAY.maxSamples || rec.x.length !== n || rec.yaw.length !== n) return t('ghost.error.incomplete');
  if (!(Number.isFinite(rec.time) && rec.time > 20 && rec.time <= TT.startS + TT.gates * TT.bonusS)) return t('ghost.error.impossibleTime');
  if (Math.abs((n - 1) / rec.hz - rec.time) > 0.12) return t('ghost.error.timeMismatch');
  if (Number.isFinite(serverMs) && Math.abs(serverMs / 1000 - rec.time) > 0.01) return t('ghost.error.serverMismatch');
  if (!Array.isArray(rec.splits) || rec.splits.length !== TT.gates + 1 || !rec.splits.every(Number.isFinite) || Math.abs(rec.splits[TT.gates] - rec.time) > 0.01) return t('ghost.error.splitsMissing');
  for (let i = 0; i < n; i++) {
    const dd = i ? rec.d[i] - rec.d[i - 1] : 0;
    if (!Number.isFinite(rec.d[i]) || dd < -0.02 || dd > REPLAY.maxStep * (20 / rec.hz) || !(Math.abs(rec.x[i]) <= REPLAY.maxX) || !Number.isFinite(rec.yaw[i])) return t('ghost.error.implausible');
  }
  if (rec.d[n - 1] < TT.lengthM - 8) return t('ghost.error.endsEarly');
  for (let k = 0; k <= TT.gates; k++) {   // Zwischenzeiten müssen zur Strecke passen
    // Uhr: jedes Tor muss vor Ablauf erreicht sein, die Zeiten steigen
    if (rec.splits[k] > TT.startS + k * TT.bonusS + 0.01 || !(rec.splits[k] > (k ? rec.splits[k - 1] : 0))) return t('ghost.error.splitsClock');
    const zeit = timeAt(rec, (k + 1) * TT.gateEvery);
    if (zeit === null || Math.abs(zeit - rec.splits[k]) > 0.12) return t('ghost.error.splitsRun');
  }
  return null;
}

/** Zeitpunkt, zu dem die Aufzeichnung Meter m erreicht (lineare Einteilung zwischen Proben) */
export function timeAt(rec, m) {
  const d = rec.d, n = d.length;
  if (m <= d[0]) return 0;
  if (m > d[n - 1]) {   // knapp hinter der letzten Probe (Ziel liegt zwischen zwei Rasterpunkten): mit dem letzten Tempo weiterrechnen
    const v = (d[n - 1] - d[n - 2]) * rec.hz;
    return m - d[n - 1] <= 10 && v > 0.5 ? (n - 1) / rec.hz + (m - d[n - 1]) / v : null;
  }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (d[mid] < m) lo = mid; else hi = mid; }
  const f = d[hi] > d[lo] ? (m - d[lo]) / (d[hi] - d[lo]) : 0;
  return (lo + f) / rec.hz;
}
/** Zustand der Aufzeichnung zur Zeit t */
export function poseAt(rec, t) {
  const n = rec.d.length, f = Math.max(0, Math.min(n - 1, t * rec.hz)), i = Math.min(n - 2, Math.floor(f)), a = f - i;
  const L = (A) => A[i] + (A[i + 1] - A[i]) * a;
  return { d: L(rec.d), x: L(rec.x), yaw: L(rec.yaw), done: f >= n - 1 };
}

// ---------------------------------------------------------------- lokal gespeicherter eigener Bestzeit-Geist
export function loadOwnGhost(key) {
  try { const all = JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}'); return typeof all[key] === 'string' ? all[key] : null; } catch { return null; }
}
export function storeOwnGhost(key, data) {
  try {
    const roh = localStorage.getItem(LOCAL_KEY);
    let all = null;
    try { all = roh ? JSON.parse(roh) : {}; } catch { /* unlesbar */ }
    if (!all || typeof all !== 'object' || Array.isArray(all)) {      // unlesbarer Bestand: erst sichern, dann neu anlegen
      if (!localStorage.getItem(`${LOCAL_KEY}.sicherung`)) localStorage.setItem(`${LOCAL_KEY}.sicherung`, roh);
      all = {};
    }
    all[key] = data;
    localStorage.setItem(LOCAL_KEY, JSON.stringify(all));
    return true;
  } catch { return false; }
}

// ---------------------------------------------------------------- Darstellung
const GHOST_BLUE = 0x8fd8ff;
/** durchsichtiges Auto mit hellblauem Umriss; wird nie in den Verkehr eingetragen (keine Kollision) */
export class ReplayGhost {
  constructor(scene, car, rec, name) {
    this.scene = scene; this.rec = rec; this.name = name; this.car = car;
    const fill = new THREE.MeshBasicMaterial({ color: GHOST_BLUE, transparent: true, opacity: 0.22, depthWrite: false, fog: false });
    const line = new THREE.MeshBasicMaterial({ color: GHOST_BLUE, transparent: true, opacity: 0.75, side: THREE.BackSide, depthWrite: false, fog: false });
    const outline = new THREE.Group();
    this.fill = fill; this.line = line;
    car.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(car.group.matrixWorld).invert();
    car.group.traverse((o) => {
      if (!o.isMesh) return;
      o.material = fill; o.castShadow = false; o.receiveShadow = false; o.renderOrder = 3;
      const hull = new THREE.Mesh(o.geometry, line);
      hull.matrixAutoUpdate = false;
      hull.matrix.multiplyMatrices(inv, o.matrixWorld);
      hull.renderOrder = 2;
      outline.add(hull);
    });
    outline.scale.set(1.035, 1.03, 1.02);       // Umriss: Rückseiten leicht vergrößert
    car.group.add(outline);
    car.group.visible = false;
    scene.add(car.group);
    this.delta = null;
  }
  /** t: Simulationsuhr der Zeitfahrt, d: zurückgelegte Meter des Spielers, px: Querposition des Spielers */
  update(t, d, px) {
    this.playerX = px;
    const p = poseAt(this.rec, t), z = -(p.d - d);
    const g = this.car.group;
    // im eigenen Auto und an den Sichtgrenzen weich ausblenden
    const weich = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    const k = weich(Math.max((Math.abs(z) - 3.2) / 4, (Math.abs(p.x - this.playerX) - 1.1) / 1.3)) * weich((z + 300) / 40) * weich((30 - z) / 8);
    this.k = k;
    g.visible = k > 0.01;
    this.fill.opacity = 0.22 * k; this.line.opacity = 0.75 * k;
    g.position.set(p.x, 0, z);
    g.rotation.y = p.yaw;
    const tg = timeAt(this.rec, d);
    this.delta = tg === null ? null : t - tg;     // > 0: hinter dem Geist (an derselben Stelle der Strecke)
    return this.delta;
  }
  /** wird in jedem Bild gelesen: neuer Text nur bei neuem Hundertstel, Zustand oder neuer Sprache. friend === false (setzt main.js): der Geist ist die eigene Bestzeit */
  label() {
    const dd = this.delta, eigen = this.friend === false, name = this.name;
    const lage = dd === null ? 'ziel' : Math.abs(dd) < 0.005 ? 'gleich' : dd > 0 ? 'hinter' : 'vor';
    const id = `${sprache()} ${eigen} ${lage} ${lage === 'hinter' || lage === 'vor' ? Math.round(dd * 100) : ''}`;
    if (id === this.textId) return this.text;
    const delta = () => deltaBild(dd);
    this.textId = id;
    this.text = lage === 'ziel' ? (eigen ? t('ghost.label.finishedOwn') : t('ghost.label.finished', { name }))
      : lage === 'gleich' ? (eigen ? t('ghost.label.levelOwn') : t('ghost.label.level', { name }))
        : lage === 'hinter' ? (eigen ? t('ghost.label.behindOwn', { delta }) : t('ghost.label.behind', { delta, name }))
          : (eigen ? t('ghost.label.aheadOwn', { delta }) : t('ghost.label.ahead', { delta, name }));
    return this.text;
  }
  dispose() {
    this.scene.remove(this.car.group);
    this.fill.dispose(); this.line.dispose();
    disposeCar(this.car);
  }
}
