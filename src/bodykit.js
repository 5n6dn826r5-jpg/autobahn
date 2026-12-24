// Bodykits (Punkt 13): Frontlippe, Seitenschweller, Heckflügel und Widebody-Radlaufverbreiterungen als eigene,
// optionale Zusatzteile. Die Fahrzeugmodelle (GLB) werden nie verändert: die Außenhaut wird einmal je Modell
// abgetastet (Stoßstange, Schweller, Radläufe, Heckdeckel), die Teile folgen genau diesen Linien und greifen
// ein Stück ins Blech, damit nichts klafft oder schwebt. Sie hängen als eigene Gruppe an der Karosserie.
// „Serie“ entfernt die Gruppe vollständig (Originalzustand). Endrohre bleiben unverändert und frei.
// Fahrphysik und Kollisionsbreite bleiben unverändert (Hitbox aus GLB_CARS).
import * as THREE from 'three';
import { modelReady, GLB_CARS } from './glbcar.js?v=20261224112555';

// Preise je Teil: preise.js (KIT_PREIS)
export const KIT_PARTS = [
  { key: 'lip', name: 'Frontlippe' },
  { key: 'skirts', name: 'Seitenschweller' },
  { key: 'wing', name: 'Heckflügel' },
  { key: 'wide', name: 'Widebody' },
];
export const KIT_SETS = [
  { key: 'serie', name: 'Serie', parts: [] },
  { key: 'track', name: 'Track', parts: ['lip', 'skirts', 'wing'] },
  { key: 'wide', name: 'Widebody', parts: ['lip', 'skirts', 'wing', 'wide'] },
];
// Modelle, die für Teile eigene, von Hand gebaute Meshes bräuchten (Geländewagen/SUV/Van: Form passt nicht zu den
// erzeugten Teilen). Für sie werden die betroffenen Teile nicht angeboten.
export const NEEDS_OWN_MESH = { g63: ['lip', 'skirts', 'wing', 'wide'], urus: ['wing', 'wide'], rsq8: ['wing', 'wide'], multipla: ['wing', 'wide'] };

export function sanitizeKit(k) {
  const o = k && typeof k === 'object' ? k : {};
  const owned = Array.isArray(o.owned) ? o.owned.filter((p) => KIT_PARTS.some((x) => x.key === p)) : [];
  const on = Array.isArray(o.on) ? o.on.filter((p) => owned.includes(p)) : [];
  return { owned: [...new Set(owned)], on: [...new Set(on)] };
}

// ---------------------------------------------------------------- Abtasten der Außenhaut (je Modell und Bereich einmal, erst bei Bedarf)
const NICHT_BLECH = /^(tire|rim|disc|caliper|glass|emb_|plate)|logo/;     // Räder, Scheiben, Embleme und Schilder zählen nicht zur Außenhaut
/** Dreiecke im Bereich (box: x0 = kleinstes |x|, y1, z0, z1) in Punkte von höchstens etwa 1,4 cm Abstand zerlegen: f(|x|, y, z) */
function punkte(geos, box, f) {
  for (const [name, g] of Object.entries(geos)) {
    if (NICHT_BLECH.test(name) || !g.attributes?.position) continue;
    const P = g.attributes.position.array, I = g.index ? g.index.array : null, n = I ? I.length : P.length / 3;
    for (let i = 0; i < n; i += 3) {
      const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3;
      const az = P[a + 2], bz = P[b + 2], cz = P[c + 2];
      if ((az < box.z0 && bz < box.z0 && cz < box.z0) || (az > box.z1 && bz > box.z1 && cz > box.z1)) continue;
      const ay = P[a + 1], by = P[b + 1], cy = P[c + 1];
      if (ay > box.y1 && by > box.y1 && cy > box.y1) continue;
      const ax = P[a], bx = P[b], cx = P[c];
      if (Math.abs(ax) < box.x0 && Math.abs(bx) < box.x0 && Math.abs(cx) < box.x0) continue;
      const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
      const L = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (vx - ux) ** 2 + (vy - uy) ** 2 + (vz - uz) ** 2));
      const m = Math.min(300, Math.ceil(L / 0.014));
      for (let s = 0; s <= m; s++) for (let t = 0; t <= m - s; t++) {
        const p = s / m, q = t / m, z = az + uz * p + vz * q, y = ay + uy * p + vy * q;
        if (z >= box.z0 && z <= box.z1 && y <= box.y1 && y > 0) f(Math.abs(ax + ux * p + vx * q), y, z);
      }
    }
  }
}
/** Lücken füllen (nächster gültiger Wert), Ausreißer mit Median entfernen, dann glätten */
function glatt(v, r = 2, rund = 2) {
  const n = v.length, g = v.slice();
  for (let i = 0; i < n; i++) if (g[i] === null) { let k = 1; while (k < n && (v[i - k] ?? null) === null && (v[i + k] ?? null) === null) k++; g[i] = v[i - k] ?? v[i + k] ?? 0; }
  const at = (a, i) => a[Math.max(0, Math.min(n - 1, i))];
  let o = g.map((_, i) => { const w = []; for (let k = -r; k <= r; k++) w.push(at(g, i + k)); return w.sort((p, q) => p - q)[r]; });
  for (let t = 0; t < rund; t++) o = o.map((_, i) => (at(o, i - 1) + 2 * at(o, i) + at(o, i + 1)) / 4);
  return o;
}
/** untere Kante einer Blechkarte M (je Streifen NY Höhen zu 1 cm, Wert = Abstand nach außen):
 *  u = Unterkante, y = Höhe der äußeren Kante direkt darüber, r = Abstand dieser Kante. null = zu lückenhaft.
 *  Zurückgesetzter Unterboden oder ein vorstehender Stoßfänger ließen die Linie springen: Es gilt die Tiefe mit der ruhigsten Linie. */
const NY = 60, TIEFEN = [0.08, 0.12, 0.16, 0.2, 0.24];
function unterkante(M, n, min, med, rund) {
  const aus = []; for (let i = 0; i < n; i++) { let o = 0; for (let j = 0; j < 55; j++) o = Math.max(o, M[i * NY + j]); aus.push(o); }
  let best = null;
  for (const tief of TIEFEN) {
    const u = aus.map((o, i) => { if (o > min) for (let j = 0; j < 45; j++) if (M[i * NY + j] > o - tief) return j; return null; });
    if (u.filter((v) => v !== null).length < n * 0.9) continue;
    const g = glatt(u, 2, 0); let unruhe = tief * 20; for (let i = 1; i < n; i++) unruhe += Math.abs(g[i] - g[i - 1]);
    if (!best || unruhe < best.unruhe) best = { unruhe, u };
  }
  if (!best) return null;
  const u = glatt(best.u, med, rund), r = [], y = [];
  for (let i = 0; i < n; i++) {
    const j0 = Math.round(u[i]); let k = 0; for (let j = j0; j < j0 + 7; j++) k = Math.max(k, M[i * NY + j]);
    if (k < min) { r.push(null); y.push(null); continue; }
    let jo = j0; while (M[i * NY + jo] < k - 0.03) jo++;
    y.push(jo); r.push(Math.max(M[i * NY + jo], M[i * NY + jo + 1], M[i * NY + jo + 2]));
  }
  return { u: u.map((v) => v / 100), y: glatt(y, med, rund).map((v) => v / 100), r: glatt(r, 2, 3) };
}

const basisCache = new Map();
/** Grundmaße eines geladenen Modells (Räder, Länge, Heckdeckel); null = Modell (noch) nicht da oder ohne vier Räder */
export function kitAnchors(key) {
  if (basisCache.has(key)) return basisCache.get(key);
  const m = modelReady(key), d = GLB_CARS[key];
  if (!m || !d || !m.geos.paint || !m.geos.tire) return null;
  const P = m.geos.paint.attributes.position, T = m.geos.tire.attributes.position;
  let zMin = 1e9, zMax = -1e9, xMax = 0, yMax = -1e9;
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i); zMin = Math.min(zMin, z); zMax = Math.max(zMax, z); xMax = Math.max(xMax, Math.abs(P.getX(i))); yMax = Math.max(yMax, P.getY(i)); }
  // Räder: vier Quadranten der Reifengeometrie
  const q = {};
  for (let i = 0; i < T.count; i++) {
    const x = T.getX(i), y = T.getY(i), z = T.getZ(i), k = `${x > 0 ? 'r' : 'l'}${z > 0 ? 'h' : 'v'}`;
    const w = q[k] || (q[k] = { x1: 0, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 });
    w.x1 = Math.max(w.x1, Math.abs(x)); w.y0 = Math.min(w.y0, y); w.y1 = Math.max(w.y1, y); w.z0 = Math.min(w.z0, z); w.z1 = Math.max(w.z1, z);
  }
  if (Object.keys(q).length !== 4) { basisCache.set(key, null); return null; }
  const rad = (k) => { const w = q[k]; return { cz: (w.z0 + w.z1) / 2, cy: (w.y0 + w.y1) / 2, r: (w.y1 - w.y0) / 2, outer: w.x1, y0: w.y0 }; };
  // Heckdeckel: höchster Lackpunkt mittig im hinteren Bereich; Werksflügel: Karosserie deutlich darüber am Heckende
  let deck = -1e9, high = 0;
  for (let i = 0; i < P.count; i++) {
    const z = P.getZ(i), x = Math.abs(P.getX(i)), y = P.getY(i);
    if (z > zMax - 0.5 && z < zMax - 0.12 && x < 0.3 && y > deck) deck = y;
  }
  for (const [name, geo] of Object.entries(m.geos)) {
    if (/^(tire|rim|disc|caliper|glass|lamp|tail|head|blink|plate|emb_)/.test(name) || !geo.attributes?.position) continue;
    const Q = geo.attributes.position;
    for (let i = 0; i < Q.count; i++) if (Q.getZ(i) > zMax - 0.75 && Math.abs(Q.getX(i)) > 0.45 && Q.getY(i) > deck + 0.12) high++;
  }
  const a = { key, geos: m.geos, len: d.len, wid: d.wid, zMin, zMax, xMax, yMax, wf: rad('rv'), wr: rad('rh'), deck, factoryWing: high > 30 };
  basisCache.set(key, a);
  return a;
}

/** Stoßstange als Zylinder um die Achse vor den Vorderrädern abgewickelt: 0° = geradeaus, 90° = zur Seite */
function messeFront(a) {
  const zA = a.wf.cz - a.wf.r - 0.03, n = 45, M = new Float32Array(n * (NY + 3));
  punkte(a.geos, { x0: 0, y1: 0.59, z0: -9, z1: zA }, (x, y, z) => {
    const i = Math.round(Math.atan2(x, zA - z) / (Math.PI / 2) * (n - 1)), j = i * NY + ((y * 100) | 0), rho = Math.hypot(x, zA - z);
    if (rho > M[j]) M[j] = rho;
  });
  const k = unterkante(M, n, 0.2, 4, 6);
  return k && { zA, n, ...k };
}
/** Schweller: Unterkante und Breite entlang der Seite zwischen den Rädern */
function messeSeite(a) {
  const z0 = a.wf.cz + a.wf.r + 0.06, z1 = a.wr.cz - a.wr.r - 0.06;
  if (z1 - z0 < 0.8) return null;
  const n = Math.round((z1 - z0) / 0.02), M = new Float32Array(n * (NY + 3));
  punkte(a.geos, { x0: 0.45, y1: 0.59, z0, z1 }, (x, y, z) => { const j = Math.min(n - 1, ((z - z0) / (z1 - z0) * n) | 0) * NY + ((y * 100) | 0); if (x > M[j]) M[j] = x; });
  const k = unterkante(M, n, 0.4, 5, 6);
  if (!k) return null;
  // Enden, an denen das Blech schon zum Radausschnitt hochläuft, gehören nicht mehr zum Schweller
  const auf = (i) => { const j = i * NY + Math.round(k.y[i] * 100); return Math.max(M[j + 5], M[j + 6], M[j + 7]) < k.r[i] - 0.06; };
  let a0 = 0, a1 = n; while (a0 < 10 && auf(a0)) a0++; while (a1 > n - 10 && auf(a1 - 1)) a1--;
  const dz = (z1 - z0) / (n - 1);
  return { z0: z0 + a0 * dz, z1: z0 + (a1 - 1) * dz, n: a1 - a0, u: k.u.slice(a0, a1), y: k.y.slice(a0, a1), r: k.r.slice(a0, a1) };
}
/** Radlauf: Kante des Kotflügels je Winkel (0° = hinten, 90° = oben, 180° = vorn) und die Fläche darüber */
function messeRadlauf(a, w) {
  const NW = 111, NR = 46, r0 = w.r * 0.86, B = new Float32Array(NW * NR);      // −20° … 200° in 2°, 1-cm-Ringe
  punkte(a.geos, { x0: w.outer - 0.3, y1: w.cy + w.r + 0.34, z0: w.cz - w.r - 0.34, z1: w.cz + w.r + 0.34 }, (x, y, z) => {
    const dz = z - w.cz, dy = y - w.cy; let g = Math.atan2(dy, dz) * 180 / Math.PI; if (g < -90) g += 360;
    const i = Math.round((g + 20) / 2), j = Math.floor((Math.hypot(dz, dy) - r0) * 100);
    if (i >= 0 && i < NW && j >= 0 && j < NR && x > B[i * NR + j]) B[i * NR + j] = x;
  });
  const re = [];
  for (let i = 0; i < NW; i++) {
    // Kante = erster Ring, an dem Blech nahe der Außenfläche steht (Innenkotflügel und Radhaus liegen tiefer)
    let mx = 0; for (let j = 0; j < Math.min(NR, Math.round((w.r * 0.14 + 0.2) * 100)); j++) mx = Math.max(mx, B[i * NR + j]);
    let j = 0; while (j < NR && !(mx > w.outer - 0.2 && B[i * NR + j] > mx - 0.05)) j++;
    re.push(j < NR && r0 + j / 100 < w.r + 0.24 ? r0 + j / 100 : null);
  }
  // Zierlinien, die quer durch den Radausschnitt laufen, täuschen eine zu enge Kante vor: am Verlauf der Nachbarwinkel ausrichten
  const roh = re.slice();
  for (let i = 0; i < NW; i++) {
    if (roh[i] === null) continue;
    const w = roh.slice(Math.max(0, i - 15), i + 16).filter((v) => v !== null).sort((p, q) => p - q), soll = w[Math.floor(w.length * 0.7)];
    if (roh[i] < soll - 0.012) re[i] = soll;
  }
  let i0 = 55, i1 = 55; while (i0 > 0 && re[i0 - 1] !== null) i0--; while (i1 < NW - 1 && re[i1 + 1] !== null) i1++;      // zusammenhängender Bogen um den Scheitel
  if (re[55] === null) return null;
  const xAt = (i, r) => { const j = Math.round((r - r0) * 100); let x = 0; for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { const ii = i + p, jj = j + q; if (ii >= 0 && ii < NW && jj >= 0 && jj < NR) x = Math.max(x, B[ii * NR + jj]); } return x; };
  // Enden: nur so weit herunter, wie über der ganzen Breite des Anbauteils Blech ist (nichts ragt unter die Karosserie)
  const voll = (i) => [0.012, 0.045, 0.08, 0.11].every((d) => xAt(i, re[i] + d) > w.outer - 0.24);
  while (i0 < 55 && !voll(i0)) i0++; while (i1 > 55 && !voll(i1)) i1--;
  i0 += 1; i1 -= 1;
  if (i1 - i0 < 55) return null;
  const rho = glatt(re.slice(i0, i1 + 1), 3, 4);
  // nutzbare Blechbreite über der Kante: Auf flachen Kotflügeln knickt die Fläche am Kamm zur Haube ab, das Teil endet davor (sonst steht es frei über dem Blech)
  const L = new Uint8Array(NW * NR);                                              // Leuchten bleiben ebenfalls frei
  punkte(Object.fromEntries(Object.entries(a.geos).filter(([n]) => /^(tail|head|blink|lamp)/.test(n))), { x0: w.outer - 0.3, y1: w.cy + w.r + 0.34, z0: w.cz - w.r - 0.34, z1: w.cz + w.r + 0.34 }, (x, y, z) => {
    const dz = z - w.cz, dy = y - w.cy, i = Math.round((Math.atan2(dy, dz) * 180 / Math.PI + 20) / 2), j = Math.floor((Math.hypot(dz, dy) - r0) * 100);
    if (i >= 0 && i < NW && j >= 0 && j < NR) L[i * NR + j] = 1;
  });
  const frei = rho.map((r, n) => {
    const x0 = xAt(i0 + n, r + 0.012); let d = 0.03;
    while (d < 0.11 && xAt(i0 + n, r + d + 0.02) > x0 - 0.05 && !L[(i0 + n) * NR + Math.round((r + d + 0.01 - r0) * 100)]) d += 0.01;
    return d;
  });
  const breit = glatt(frei.map((_, n) => Math.min(...frei.slice(Math.max(0, n - 6), n + 7))), 2, 16);
  return { a0: -20 + 2 * i0, rho, breit, x: [0.012, 0.045, 0.08, 0.11].map((d) => glatt(rho.map((r, n) => xAt(i0 + n, r + d) || null), 3, 4)) };
}
const messCache = new Map();
/** Linien eines Bereichs (front | seite | rad | heck), je Modell einmal gemessen */
function linien(a, was) {
  const id = `${a.key}:${was}`;
  if (!messCache.has(id)) messCache.set(id, was === 'front' ? messeFront(a) : was === 'seite' ? messeSeite(a) : [messeRadlauf(a, a.wf), messeRadlauf(a, a.wr)]);
  return messCache.get(id);
}
/** höchster Punkt der Karosserie an einer Stelle (Fuß der Flügelstützen) */
function oben(a, x, z) { let y = 0; punkte(a.geos, { x0: 0, y1: 9, z0: z - 0.02, z1: z + 0.02 }, (px, py) => { if (Math.abs(px - x) < 0.02 && py > y) y = py; }); return y; }

/** Eignungsliste (gemessen, tests/bodykit-passung.test.mjs prüft sie gegen jedes Modell): l = Frontlippe, s = Schweller, f = Heckflügel, w = Widebody.
 *  Ohne f: Werksflügel, Steil- oder Fließheck, Cabrio bzw. flaches Heck. Nicht unterstützte Teile werden nie angeboten. */
export const KIT_FIT = {
  e60: 'lsfw', rs3: 'lsw', m3e46csl: 'lsw', r34: 'lsw', cls63: 'lsfw', m4f82: 'lsw', rs6: 'lsw', m3: 'lsfw',
  m5f90: 'lsfw', r8: 'lsw', f812: 'lsw', multipla: 'ls', m3e30: 'lsfw', golf: 'lsw', mx5: 'lsw', gt3rs: 'lsw',
  urus: 'ls', gt63: 'lsfw', gtr: 'lsw', hellcat: 'lsw', aventador: 'lsw', c63w204: 'lsfw', supra: 'lsw', g63: '',
  panamera: 'lsw', c8: 'lsw', chiron: 'lsw', jesko: 'lsw', manta: 'lsfw', evo2: 'lsfw', quattro: 'lsw', m3gtr: 'lsw',
  carreragt: 'lsw', gryaris: 'lsw', m2g87: 'lsw', rsq8: 'ls', s15: 'lsw', m1e26: 'lsw', slsblack: 'lsw', f40: 'lsw',
  mcl750: 'lsw', sf90: 'lsw', revuelto: 'lsw',
};
// Modelle mit kleinem Werksspoiler auf dem Heckdeckel: statt eines zweiten Flügels darüber bekommt er eine Carbon-Abrisskante
const AUFSATZ = ['m3e30', 'evo2'];
const BUCHSTABE = { lip: 'l', skirts: 's', wing: 'f', wide: 'w' };
/** Eignung direkt am geladenen Modell messen */
export function kitMessen(key) {
  const a = kitAnchors(key), own = NEEDS_OWN_MESH[key] || [], out = {};
  for (const p of KIT_PARTS) out[p.key] = !!a && !own.includes(p.key);
  if (!a) return out;
  if (a.factoryWing || a.deck + 0.35 > a.yMax) out.wing = false;      // kein zweiter Spoiler, kein Flügel über der Dachlinie
  if (out.skirts && !linien(a, 'seite')) out.skirts = false;
  if (out.lip && !linien(a, 'front')) out.lip = false;
  if (out.wide && linien(a, 'rad').some((x) => !x)) out.wide = false;
  return out;
}
/** welche Teile an diesem Modell passen */
export function kitSupport(key) {
  const f = KIT_FIT[key] || '';
  return Object.fromEntries(KIT_PARTS.map((p) => [p.key, f.includes(BUCHSTABE[p.key])]));
}

// ---------------------------------------------------------------- Teile (Geometrie je Modell zwischengespeichert)
/** Querschnitte zu einem geschlossenen Körper verbinden. ringe: Liste gleich langer Punktlisten [x, y, z];
 *  weich: Punkte, an denen die Fläche weich weiterläuft (sonst harte Kante). s = -1 spiegelt auf die andere Seite. */
function koerper(out, ringe, weich = []) {
  const n = ringe[0].length;
  for (const s of [1, -1]) {
    const tri = (a, b, c) => (s > 0 ? out.idx.push(a, b, c) : out.idx.push(a, c, b)), i0 = out.idx.length;
    const punkt = (p) => { out.pos.push(p[0] * s, p[1], p[2]); return out.pos.length / 3 - 1; };
    // Punktreihen: an weichen Punkten teilen sich beide Nachbarflächen dieselben Punkte
    let links = null;
    for (let k = 0; k < n; k++) {
      const a = links || ringe.map((R) => punkt(R[k])), b = ringe.map((R) => punkt(R[(k + 1) % n]));
      for (let i = 0; i < ringe.length - 1; i++) { tri(a[i], b[i], a[i + 1]); tri(b[i], b[i + 1], a[i + 1]); }
      links = weich.includes((k + 1) % n) ? b : null;
    }
    for (const [R, um] of [[ringe[0], true], [ringe[ringe.length - 1], false]]) {      // Enden schließen
      const p = R.map(punkt);
      for (let k = 1; k < n - 1; k++) if (um) tri(p[0], p[k + 1], p[k]); else tri(p[0], p[k], p[k + 1]);
    }
    // Außenseite nach außen: bei umgekehrtem Umlauf des Querschnitts (negatives Volumen) alle Dreiecke wenden
    let v = 0; const I = out.idx, Q = out.pos;
    for (let i = i0; i < I.length; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      v += Q[a] * (Q[b + 1] * Q[c + 2] - Q[b + 2] * Q[c + 1]) - Q[a + 1] * (Q[b] * Q[c + 2] - Q[b + 2] * Q[c]) + Q[a + 2] * (Q[b] * Q[c + 1] - Q[b + 1] * Q[c]);
    }
    if (v < 0) for (let i = i0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; }
  }
}
function fertig(out) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(out.pos.length / 3 * 2), 2));
  g.setIndex(out.idx);
  g.computeVertexNormals();
  return g;
}
const leer = () => ({ pos: [], idx: [] });
const stufe = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const BODENFREI = 0.078;       // tiefste Unterkante der Teile: auch mit der stärksten Tieferlegung (6,5 cm) über der Fahrbahn

function baueLippe(a) {
  // Kante unter der Stoßstange, folgt ihrer Rundung bis kurz vor den Radlauf und läuft dort aus
  const L = linien(a, 'front'), ringe = [];
  for (let i = 0; i < L.n; i++) {
    const t = i / (L.n - 1), w = t * Math.PI / 2, sw = Math.sin(w), cw = Math.cos(w), k = 1 - stufe((t - 0.62) / 0.36);
    const u = Math.max(BODENFREI + 0.014, L.u[i]), y = Math.max(u, L.y[i]), r = L.r[i], o = 0.006 + 0.04 * k;
    const P = (rho, h) => [rho * sw, h, L.zA - rho * cw];
    ringe.push([P(r - 0.16, u - 0.014), P(r - 0.05, y + 0.03), P(r + 0.004, y + 0.028), P(r + o, u + 0.004 + (y - u) * 0.3), P(r + o - 0.004, u - 0.014)]);
  }
  const out = leer(); koerper(out, ringe);
  return fertig(out);
}
function baueSchweller(a) {
  const S = linien(a, 'seite'), ringe = [];
  for (let i = 0; i < S.n; i++) {
    const t = i / (S.n - 1), z = S.z0 + (S.z1 - S.z0) * t, k = stufe(t / 0.12) * (0.75 + 0.25 * t) * stufe((1 - t) / 0.05);
    const u = Math.max(BODENFREI + 0.02, S.u[i]), y = Math.max(u, S.y[i]), x = S.r[i];
    ringe.push([[x - 0.15, u - 0.02, z], [x - 0.05, y + 0.05, z], [x + 0.004, y + 0.046, z], [x + 0.01 + 0.008 * k, y + 0.008, z], [x + 0.012 + 0.04 * k, u - 0.004, z], [x + 0.012 + 0.038 * k, u - 0.02, z]]);
  }
  const out = leer(); koerper(out, ringe);
  return fertig(out);
}
export const WIDE_M = 0.04;    // Verbreiterung je Seite an der Radlaufkante
function baueRadlauf(a) {
  // ausgestellter Kotflügel: setzt außen am Blech an, baucht zur Radlaufkante hin aus und greift innen um die Kante
  const out = leer();
  linien(a, 'rad').forEach((B, k) => {
    const w = k ? a.wr : a.wf, n = B.rho.length, ringe = [];
    for (let i = 0; i < n; i++) {
      const g = (B.a0 + 2 * i) * Math.PI / 180, c = Math.cos(g), s = Math.sin(g), t = i / (n - 1), e = stufe(Math.min(t, 1 - t) / 0.2), m = B.breit[i] / 0.11, b = WIDE_M * (0.1 + 0.9 * e) * (0.6 + 0.4 * m), q = (0.24 + 0.76 * e) * m;
      const r = B.rho[i], P = (x, rho) => [x, w.cy + s * rho, w.cz + c * rho];
      // Blechfläche im Abstand d von der Kante; zu den Enden hin wird das Teil schmaler und flacher
      const D = [0.012, 0.045, 0.08, 0.11], X = (d) => { let k = 0; while (k < 2 && d > D[k + 1]) k++; const f = Math.max(0, Math.min(1, (d - D[k]) / (D[k + 1] - D[k]))); return B.x[k][i] * (1 - f) + B.x[k + 1][i] * f; };
      const x0 = Math.max(X(0.012), X(0.045 * q) - 0.02);
      ringe.push([P(x0 - 0.05, r - 0.004), P(x0 + b, r - 0.008), P(x0 + b + 0.003 * e, r + 0.01 * q), P(X(0.045 * q) + b * 0.8, r + 0.045 * q), P(X(0.08 * q) + b * 0.34, r + 0.08 * q), P(X(0.11 * q) - 0.006, r + 0.11 * q), P(X(0.11 * q) - 0.05, r + 0.1 * q)]);
    }
    koerper(out, ringe, [2, 3, 4]);
  });
  return fertig(out);
}
/** Carbon-Abrisskante auf dem Werksspoiler: folgt dessen Hinterkante über die ganze Breite */
function baueAbrisskante(a) {
  const NX = 34, NZ = 50, H = new Float32Array(NX * NZ), z0 = a.zMax - 0.7, za = [], zb = [], ya = [], yb = [];
  punkte(a.geos, { x0: 0, y1: 9, z0, z1: a.zMax + 0.04 }, (x, y, z) => { const i = Math.round(x / 0.025), j = ((z - z0) / 0.015) | 0; if (i < NX && j < NZ && y > H[i * NZ + j]) H[i * NZ + j] = y; });
  for (let i = 0; i < NX; i++) {
    let j = NZ - 1; while (j > 0 && H[i * NZ + j] < a.deck + 0.03) j--;
    if (!j) break;
    zb.push(z0 + (j + 0.5) * 0.015); yb.push(H[i * NZ + j]); za.push(z0 + (j - 6) * 0.015); ya.push(Math.max(H[i * NZ + j - 7], H[i * NZ + j - 6], H[i * NZ + j - 5]));
  }
  const [A, B, C, D] = [za, zb, ya, yb].map((v) => glatt(v, 2, 3)), n = A.length, ringe = [];
  for (let i = 0; i < n; i++) {
    const x = i * 0.025, k = 0.35 + 0.65 * stufe((n - 1 - i) / 5);
    ringe.push([[x, C[i] + 0.004, A[i]], [x, D[i] + 0.012, B[i] - 0.02], [x, D[i] + 0.012 + 0.045 * k, B[i] + 0.05 * k], [x, D[i] + 0.004 + 0.043 * k, B[i] + 0.008 + 0.05 * k], [x, D[i] - 0.012, B[i] + 0.008], [x, C[i] - 0.012, A[i] + 0.01]]);
  }
  const out = leer(); koerper(out, ringe, [1]);
  return fertig(out);
}
function baueFluegel(a) {
  if (AUFSATZ.includes(a.key)) return baueAbrisskante(a);
  // Blatt mit Flügelprofil, zwei schlanke Stützen im Heckdeckel, Endplatten; bleibt unter der Dachlinie und hinter der Scheibe
  const zf = a.zMax - 0.2, W = Math.min(a.wid * 0.8, 1.62) / 2, xs = W * 0.55;
  let vor = 0; while (vor < 0.16 && oben(a, xs, zf + 0.075 - vor) < oben(a, xs, zf + 0.02 - vor) - 0.04) vor += 0.02;      // Fuß vor die abfallende Deckelkante setzen
  const fuss = Math.min(a.deck, ...[-0.05, 0.02, 0.07].map((d) => oben(a, xs, zf + d - vor)).filter((y) => y > a.deck - 0.3));
  const y = Math.min(a.deck + 0.25, a.yMax - 0.07), zb = zf + 0.03;
  const out = leer();
  const PROFIL = [[-0.15, 0.004], [-0.13, 0.02], [-0.05, 0.026], [0.06, 0.02], [0.14, 0.034], [0.142, 0.026], [0.06, 0.004], [-0.05, -0.004], [-0.13, -0.004]];
  const ringe = [];
  for (let i = 0; i <= 10; i++) { const x = W * i / 10, dy = -0.018 * (i / 10) ** 2; ringe.push(PROFIL.map(([z, h]) => [x, y + h + dy, zb + z])); }
  koerper(out, ringe, [1, 2, 3, 6, 7, 8]);
  // Endplatten
  const EP = [[-0.17, -0.05], [-0.17, 0.035], [0.12, 0.075], [0.165, 0.07], [0.165, -0.05]];
  koerper(out, [W - 0.002, W + 0.012].map((x) => EP.map(([z, h]) => [x, y + h - 0.018, zb + z])));
  // Stützen: unten im Deckel verankert, oben im Blatt
  const ST = [[-0.075, 0], [-0.045, 1], [0.045, 1], [0.05, 0]];
  koerper(out, [xs - 0.009, xs + 0.009].map((x) => ST.map(([z, k]) => [x, k ? y + 0.006 : fuss - 0.03, zf + 0.02 + z - (k ? 0 : vor)])));
  return fertig(out);
}
const BAU = { lip: baueLippe, skirts: baueSchweller, wing: baueFluegel, wide: baueRadlauf };
const geoCache = new Map();
function partGeo(key, part) {
  const id = `${key}:${part}`;
  if (!geoCache.has(id)) geoCache.set(id, BAU[part](kitAnchors(key)));
  return geoCache.get(id);
}

const carbon = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.38, metalness: 0.25 });

/** Bodykit an ein gebautes Auto (Garage, Profil, Startbild, Rennen, Ergebnis). kit = { on: [Teile] } */
export function setBodykit(car, kit) {
  baueAn(car, kit);
  if (car.plate) { car.schildFrei = schildFrei; schildFrei(car); }
}
/** Vorderes Kennzeichen über die Frontlippe setzen, wenn sie es sonst verdeckt (bei tief sitzenden Schildern); ohne Lippe Serienlage */
function schildFrei(car) {
  const s = car.plate.front;
  if (!s) return;
  const g = s.group, serie = g.userData.serie || (g.userData.serie = { y: g.userData.baseY ?? g.position.y, z: g.position.z });
  const lippe = car.kitGroup && car.kitGroup.children.find((m) => m.userData.kitPart === 'lip');
  const w = s.mesh.scale.x / 2, h = s.mesh.scale.y / 2;
  let dy = 0, z = serie.z;
  if (lippe) {
    const p = lippe.geometry.attributes.position;
    let oben = -1;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < w + 0.03 && p.getZ(i) < serie.z + 0.03) oben = Math.max(oben, p.getY(i));
    dy = Math.max(0, Math.min(0.1, oben + 0.006 - (serie.y - h)));
    // auf der neuen Höhe vor dem Blech bleiben
    if (dy > 0) {
      const b = car.meshes.paint.geometry.attributes.position;
      for (let i = 0; i < b.count; i++) if (Math.abs(b.getX(i)) < w && Math.abs(b.getY(i) - serie.y - dy) < h && b.getZ(i) < z + 0.004) z = b.getZ(i) - 0.004;
    }
  }
  g.position.y += serie.y + dy - (g.userData.baseY ?? g.position.y);
  g.userData.baseY = serie.y + dy;
  g.position.z = z;
}
function baueAn(car, kit) {
  if (car.kitGroup) { car.body.remove(car.kitGroup); car.kitGroup = null; }
  const on = kit && Array.isArray(kit.on) ? kit.on : [];
  if (!on.length || !car.glb || !car.type) return;
  const sup = kitSupport(car.type);
  const grp = new THREE.Group();
  grp.name = 'bodykit';
  for (const p of on) {
    if (!sup[p] || !BAU[p]) continue;
    const lack = p === 'wide' && car.meshes.paint;
    const m = new THREE.Mesh(partGeo(car.type, p), lack ? car.meshes.paint.material : carbon);
    m.castShadow = true; m.userData.kitPart = p; m.userData.paintLinked = !!lack;
    grp.add(m);
  }
  // schon tiefergelegtes Auto (Vorschau in der Garage): Teile sitzen auf der Höhe der Karosserie
  grp.userData.baseY = 0; grp.position.y = -(car.lowerM || 0);
  car.body.add(grp);
  car.kitGroup = grp;
}
/** nach einem Lackwechsel: lackierte Teile übernehmen das neue Material */
export function syncKitPaint(car) {
  if (!car.kitGroup || !car.meshes.paint) return;
  for (const m of car.kitGroup.children) if (m.userData.paintLinked) m.material = car.meshes.paint.material;
}
