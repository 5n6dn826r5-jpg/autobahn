// Baustellen: Aufbau einer Sperrung (features.js legt sie an und prüft die Kollision).
// Ablauf für den Fahrer: Schilder 1200, 800 und 400 m vorher, LED-Tafeln 600 und 250 m vorher, gelbe Pfeile auf der
// Fahrbahn, dann führt eine lange schräge Bakenreihe mit Lauflicht aus der Spur. Zwei Spuren bleiben immer offen.
// Gebaut wird in kleinen Schritten (Generator), alles Gemeinsame steckt einmalig in baustelleTeile().
import * as THREE from 'three';
import { ROADX, laneX } from './world.js?v=20261224111855';
import * as S from './signs.js?v=20261224111855';
import { dotTexture } from './worldart.js?v=20261224111855';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261224111855';

const { HALF, RAIL_R, RAIL_L, LW, EDGE_R } = ROADX;
export const TAPER = 140;                       // Länge der schrägen Bakenreihe (ghost.js rechnet vorsichtig mit 70)
export const SCHILDER = [1200, 800, 400], LED_M = [600, 250];
const LAMP_ON = new THREE.Color(0xffc23a).multiplyScalar(2.4), LAMP_OFF = new THREE.Color(0x4a3a0c), AUS = new THREE.Color(0, 0, 0);
const GLUT = new THREE.Color(0xffa41e);
const behalten = (o) => { o.userData.behalten = true; return o; };

function zufall(seed) { let s = (Math.floor(seed) * 2654435761) >>> 0 || 7; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; }; }

// --- Modelle aus einfachen Körpern mit Eckfarben: je Modell ein Zeichenaufruf ---
function farbe(g, c) { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
const ORANGE = [0.86, 0.36, 0.03], DUNKEL = [0.035, 0.037, 0.04], GLAS = [0.02, 0.035, 0.05], STAHL = [0.2, 0.21, 0.22], GELB = [0.85, 0.52, 0.01], WEISS = [0.82, 0.82, 0.8], ROT = [0.6, 0.02, 0.03];
const kasten = (w, h, d, c, x, y, z, rx = 0, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); return farbe(g.translate(x, y, z), c); };
const walze = (r, l, c, x, y, z, achse = 'x', n = 14, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, l, n); if (achse === 'x') g.rotateZ(Math.PI / 2); if (achse === 'z') g.rotateX(Math.PI / 2); return farbe(g.translate(x, y, z), c); };
/** Balken zwischen zwei Punkten in der y-z-Ebene */
const arm = (y0, z0, y1, z1, w, t, c, x) => { const l = Math.hypot(y1 - y0, z1 - z0); return kasten(w, t, l, c, x, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(-(y1 - y0), z1 - z0)); };
const modell = (teile) => { const g = mergeGeometries(teile, false); g.computeVertexNormals(); return behalten(g); };

function bagger() {
  const t = [];
  for (const x of [-0.98, 0.98]) {                                     // Raupen mit Laufrollen
    t.push(kasten(0.56, 0.72, 2.9, DUNKEL, x, 0.44, 0), walze(0.36, 0.56, DUNKEL, x, 0.44, 1.45), walze(0.36, 0.56, DUNKEL, x, 0.44, -1.45));
    for (let i = -2; i <= 2; i++) t.push(walze(0.15, 0.6, STAHL, x, 0.3, i * 0.6, 'x', 10));
  }
  t.push(walze(0.7, 0.3, DUNKEL, 0, 0.95, 0, 'y', 18), kasten(2.35, 0.95, 2.5, ORANGE, 0, 1.6, 0.45), kasten(2.3, 1.05, 0.7, [0.62, 0.25, 0.02], 0, 1.65, 1.85), kasten(1.1, 0.35, 1.5, DUNKEL, 0.45, 2.2, 0.75));
  t.push(kasten(1.02, 1.45, 1.45, ORANGE, -0.62, 2.55, -0.15), kasten(1.06, 0.8, 1.2, GLAS, -0.62, 2.72, -0.17), kasten(0.86, 0.95, 1.5, GLAS, -0.62, 2.6, -0.17), kasten(1.1, 0.1, 1.55, ORANGE, -0.62, 3.3, -0.15));
  t.push(arm(1.9, -0.5, 4.3, -2.3, 0.42, 0.52, ORANGE, 0.38), arm(4.3, -2.3, 3.7, -4.1, 0.38, 0.46, ORANGE, 0.38), arm(3.9, -3.9, 1.5, -4.7, 0.3, 0.36, ORANGE, 0.38), arm(2.3, -0.9, 3.7, -2.35, 0.14, 0.14, STAHL, 0.38), arm(4.5, -2.6, 3.95, -3.7, 0.12, 0.12, STAHL, 0.38));
  t.push(kasten(0.95, 0.75, 0.6, STAHL, 0.38, 1.2, -4.55, 0.4), kasten(0.95, 0.12, 0.4, DUNKEL, 0.38, 0.85, -4.25, 0.5), walze(0.09, 0.2, [1, 0.5, 0.02], -0.62, 3.45, 0.2, 'y', 8));
  return modell(t);
}
function material() {
  const t = [], sand = new THREE.ConeGeometry(1.35, 1.15, 20, 4), p = sand.attributes.position, R = zufall(5);
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.5) { const k = 1 + (R() - 0.5) * 0.16; p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); }
  t.push(farbe(sand.translate(0, 0.56, 1.2), [0.4, 0.29, 0.15]));
  for (const [x, y] of [[-0.66, 0.32], [0, 0.32], [0.66, 0.32], [-0.33, 0.88], [0.33, 0.88]]) t.push(walze(0.32, 2.6, [0.33, 0.33, 0.34], x, y, -1.5, 'z', 16), walze(0.25, 2.64, DUNKEL, x, y, -1.5, 'z', 14));
  for (let j = 0; j < 3; j++) t.push(kasten(1.7, 0.2, 0.3, [0.36, 0.25, 0.13], 0, 0.1 + j * 0.24, -3.6 + (j % 2) * 0.12));
  return modell(t);
}
function kegel() {
  const g = [kasten(0.42, 0.04, 0.42, [0.75, 0.13, 0.02], 0, 0.02, 0)];
  for (const [y0, y1, c] of [[0.04, 0.26, [0.85, 0.15, 0.02]], [0.26, 0.4, WEISS], [0.4, 0.52, [0.85, 0.15, 0.02]], [0.52, 0.62, WEISS], [0.62, 0.72, [0.85, 0.15, 0.02]]]) { const r = (y) => 0.17 - y * 0.18; g.push(farbe(new THREE.CylinderGeometry(r(y1), r(y0), y1 - y0, 12, 1, y1 < 0.7).translate(0, (y0 + y1) / 2, 0), c)); }
  return modell(g);
}
/** Anhänger der Absperrtafel (Tafel und Leuchten kommen einzeln dazu) */
function anhaenger() {
  return modell([kasten(2.2, 0.35, 3.2, GELB, 0, 0.62, -1.6), kasten(1.7, 0.6, 1.4, GELB, 0, 1.05, -1.9), kasten(0.12, 0.12, 1.4, DUNKEL, 0, 0.55, -3.8), walze(0.34, 0.22, DUNKEL, -1.12, 0.34, -1.6), walze(0.34, 0.22, DUNKEL, 1.12, 0.34, -1.6),
    kasten(0.12, 2.6, 0.12, STAHL, -0.8, 1.9, -0.2), kasten(0.12, 2.6, 0.12, STAHL, 0.8, 1.9, -0.2), kasten(2.5, 2.5, 0.08, [0.2, 0.2, 0.2], 0, 2.45, -0.06), kasten(2.3, 0.16, 0.12, ROT, 0, 0.62, 0.05)]);
}
function ledGestell() {
  return modell([kasten(3.1, 2.5, 0.22, DUNKEL, 0, 2.75, -0.13), kasten(0.16, 1.6, 0.16, STAHL, -0.9, 0.8, -0.15), kasten(0.16, 1.6, 0.16, STAHL, 0.9, 0.8, -0.15), kasten(2.4, 0.18, 0.9, GELB, 0, 0.12, -0.15), kasten(2.6, 0.06, 0.7, [0.05, 0.07, 0.14], 0, 4.2, -0.2, 0.5)]);
}

/** LED-Matrix: Zeichnung in Leuchtpunkte zerlegen. dir -1: nach links einordnen, 1: nach rechts; gross: nur der Pfeil */
function ledTextur(dir, gross) {
  const nx = 44, ny = 34, P = 11, a = document.createElement('canvas'); a.width = nx; a.height = ny;
  const q = a.getContext('2d'); q.fillStyle = '#000'; q.fillRect(0, 0, nx, ny);
  q.save(); if (dir > 0) { q.translate(nx, 0); q.scale(-1, 1); }                       // gezeichnet wird „nach links“
  q.fillStyle = q.strokeStyle = '#ffb21e';
  if (gross) { q.fillRect(14, 13, 25, 8); q.beginPath(); q.moveTo(3, 17); q.lineTo(18, 3); q.lineTo(18, 31); q.fill(); }
  else {
    for (const x of [8, 19]) { q.fillRect(x - 1.5, 9, 3, 21); q.beginPath(); q.moveTo(x, 2); q.lineTo(x + 5, 10); q.lineTo(x - 5, 10); q.fill(); }
    q.lineWidth = 3; q.beginPath(); q.moveTo(33, 31); q.lineTo(33, 23); q.lineTo(26, 16); q.stroke();
    q.beginPath(); q.moveTo(22, 12.5); q.lineTo(29.5, 13); q.lineTo(23, 20); q.fill();
    q.fillStyle = '#ff2a18'; q.fillRect(28, 5, 12, 4);
  }
  q.restore();
  const d = q.getImageData(0, 0, nx, ny).data, c = document.createElement('canvas'); c.width = nx * P; c.height = ny * P;
  const g = c.getContext('2d'); g.fillStyle = '#050506'; g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) { const i = (y * nx + x) * 4, on = d[i] > 90; g.fillStyle = on ? `rgb(${d[i]},${d[i + 1]},${d[i + 2]})` : '#131314'; g.beginPath(); g.arc((x + 0.5) * P, (y + 0.5) * P, on ? P * 0.46 : P * 0.22, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return behalten(t);
}

/** einmalig: Bilder, Materialien und Modelle (bleiben im Speicher) */
export function baustelleTeile() {
  const std = (o) => behalten(new THREE.MeshStandardMaterial(o));
  const led = (dir, gross) => { const t = ledTextur(dir, gross); return std({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 2, roughness: 0.4 }); };
  const leit = behalten(S.leitbakeTexture());
  const flach = (dir) => {                                               // gelber Einordnungspfeil, liegt auf der Fahrbahn, 7 m lang
    const s = new THREE.Shape([[0.14, -3.5], [0.14, 0.4], [-0.55, 1.9], [-0.2, 2.1], [-1.05, 3.3], [-1.15, 1.45], [-0.85, 1.65], [-0.14, 0.2], [-0.14, -3.5]].map(([x, y]) => new THREE.Vector2(x * -dir, y)));
    const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); g.deleteAttribute('uv'); if (dir > 0) for (let i = 0, a = g.index.array; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; }
    return g;
  };
  const panel = (m) => { const g = new THREE.PlaneGeometry(0.25, 1.0); if (m) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } return behalten(g); };
  return {
    schild: SCHILDER.map((d) => behalten(S.baustelleDistTexture(`${d} m`))), ende: behalten(S.endeTexture()), sperr: behalten(S.absperrTexture()),
    bunt: std({ vertexColors: true, roughness: 0.62, metalness: 0.05 }), gelb: std({ color: 0xf2b900, roughness: 0.6, emissive: 0x3a2800, emissiveIntensity: 0.5 }),
    bake: std({ map: leit, roughness: 0.5, side: THREE.DoubleSide, emissiveMap: leit, emissive: 0xffffff, emissiveIntensity: 0.12 }), fuss: std({ color: 0x1a1a1a, roughness: 0.8 }),
    lampe: behalten(new THREE.MeshBasicMaterial({ color: 0xffffff })),
    schein: behalten(new THREE.MeshBasicMaterial({ map: behalten(dotTexture()), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })),
    ledSpur: { '-1': led(-1, false), 1: led(1, false) }, ledPfeil: { '-1': led(-1, true), 1: led(1, true) }, flach,
    gPanel: [panel(false), panel(true)], gFuss: behalten(new THREE.BoxGeometry(0.42, 0.12, 0.42)), gLampe: behalten(new THREE.SphereGeometry(0.085, 10, 8)), gSchein: behalten(new THREE.PlaneGeometry(1, 1)),
    gLed: behalten(new THREE.PlaneGeometry(2.9, 2.24)), gKegel: kegel(), bagger: bagger(), material: material(), anhaenger: anhaenger(), gestell: ledGestell(),
  };
}

/** Sperrung aufbauen; F = Features, z = Baustelle, rP = Spielerposition beim Baubeginn. z.bakes und z.props sind sofort gültig. */
export function* baustelleBauen(F, z, rP) {
  const k = F.zoneKit(), g = z.group, L = (r) => -(r - z.r0), len = z.r1 - z.r0, rechts = z.lane === 2, T = new THREE.Object3D(), rnd = zufall(z.seed ?? z.r0);
  const closedX = laneX(z.lane), outer = rechts ? HALF : -HALF, inner = rechts ? closedX - LW / 2 : closedX + LW / 2, into = rechts ? 0.35 : -0.35, dir = rechts ? -1 : 1;
  const taper = z.taper = Math.min(TAPER, Math.max(70, len * 0.42));
  const setz = (m, i, x, y, zz, s = 1) => { T.position.set(x, y, zz); T.rotation.set(0, 0, 0); T.scale.setScalar(s); T.updateMatrix(); m.setMatrixAt(i, T.matrix); };
  const mesh = (geo, mat, schatten) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !!schatten; m.receiveShadow = !!schatten; return m; };

  // Leitbaken: Linie der Sperrung (Kollision zuerst, sichtbare Teile danach)
  const pos = [];
  for (let d = 0; d < taper; d += 6) pos.push([z.r0 + d, outer + (inner + into - outer) * (d / taper)]);
  for (let r = z.r0 + taper; r < z.r1; r += 8) pos.push([r, inner + into]);
  for (let d = 0; d <= 40; d += 8) pos.push([z.r1 + d, inner + into + (outer - inner - into) * (d / 40)]);
  const reihe = pos.length;
  if (rechts) for (let x = outer + 0.8; x < EDGE_R + 0.4; x += 0.8) pos.push([z.r0 - 2, x]);        // Standstreifen am Anfang absperren
  else pos.push([z.r0 - 2, outer - 0.6]);
  z.bakes = pos;
  const rT = z.r0 + taper + 4;                                                                      // Absperrtafel hinter der schrägen Reihe
  z.props = [{ r: rT + 1.6, x: closedX, hw: 1.2, hl: 1.9 }];
  const gross = len > taper + 120, rE = z.r0 + taper + (len - taper) * 0.55, rM = z.r0 + taper + 42;
  if (gross) z.props.push({ r: rE, x: closedX, hw: 1.3, hl: 2.4 }, { r: rM, x: closedX, hw: 1.2, hl: 2.4 });
  yield;

  // Vorwarnung: rechts am Rand, bei Sperrung links (oder an einer Rampe) auch im Mittelstreifen; nie in einer Tunnelröhre
  const frei = (r) => r > rP + 30 && !F.reserved.some(([a, b]) => r > a + 70 && r < b - 70);
  const amRand = (r) => !F.exits.some((e) => r > e.rg - 80 && r < e.rg + 300);
  for (let i = 0; i < SCHILDER.length; i++) {
    const r = z.r0 - SCHILDER[i];
    if (!frei(r)) continue;
    for (const x of [...(amRand(r) ? [RAIL_R + 1.9] : []), ...(!rechts || !amRand(r) ? [RAIL_L - 1.65] : [])]) { const w = S.postSign(k.schild[i], 1.95, 2.51, 1.5); w.position.set(x, 0, L(r)); g.add(w); }
    yield;
  }
  z.led = [];
  for (let i = 0; i < LED_M.length; i++) {
    const r = z.r0 - LED_M[i];
    if (!frei(r)) continue;
    for (const [x, s] of [...(amRand(r) ? [[RAIL_R + 2.5, 1]] : []), ...(!rechts || !amRand(r) ? [[RAIL_L - 1.65, 0.72]] : [])]) {
      const b = new THREE.Group(), f = mesh(k.gLed, (i ? k.ledPfeil : k.ledSpur)[dir]);
      f.position.set(0, 2.75, 0.01); b.add(mesh(k.gestell, k.bunt, true), f); b.position.set(x, 0, L(r)); b.scale.setScalar(s); g.add(b);
    }
    yield;
  }
  // Ende: klare Freigabe auf beiden Seiten
  for (const x of [RAIL_R + 1.4, RAIL_L - 1.65]) { const e = S.postSign(k.ende, 1.35, 1.35, 1.8); e.position.set(x, 0, L(z.r1 + 60)); g.add(e); }
  yield;

  const pi = new THREE.InstancedMesh(k.gPanel[rechts ? 0 : 1], k.bake, pos.length), fi = new THREE.InstancedMesh(k.gFuss, k.fuss, pos.length), lp = [];
  pos.forEach(([r, x], i) => { setz(pi, i, x, 0.75, L(r)); setz(fi, i, x, 0.06, L(r)); if (i >= reihe || i % 2 === 0 || r < z.r0 + taper) lp.push([x, L(r)]); });
  pi.castShadow = true;
  z.lamps = new THREE.InstancedMesh(k.gLampe, k.lampe, lp.length); z.glow = new THREE.InstancedMesh(k.gSchein, k.schein, lp.length);
  lp.forEach(([x, lz], i) => { setz(z.lamps, i, x, 1.35, lz); setz(z.glow, i, x, 1.35, lz + 0.1, 1.15); z.lamps.setColorAt(i, LAMP_OFF); z.glow.setColorAt(i, AUS); });
  for (const m of [pi, fi, z.lamps, z.glow]) m.frustumCulled = false;
  z.glow.renderOrder = 3;
  g.add(pi, fi, z.lamps, z.glow);
  yield;

  // Gelbe Markierung: Einordnungspfeile, durchgezogen an der Sperrung (auch schräg), gestrichelt zwischen den offenen Spuren
  {
    const teile = [], band = (r0, x0, r1, x1, w) => { const n = Math.max(1, Math.ceil((r1 - r0) / 60)), a = []; for (let i = 0; i < n; i++) for (const [f, e] of [[i / n, 0], [(i + 1) / n, 1]]) { const x = x0 + (x1 - x0) * f, zz = L(r0 + (r1 - r0) * f); a.push([x - w / 2, 0.013, zz], [x + w / 2, 0.013, zz]); if (e) a.push(); }
      const p = [], q = new THREE.BufferGeometry(); for (let i = 0; i < a.length; i += 4) p.push(...a[i], ...a[i + 1], ...a[i + 2], ...a[i + 1], ...a[i + 3], ...a[i + 2]);
      q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.computeVertexNormals(); teile.push(q); };
    const lx = inner - into * 0.6;
    band(z.r0 - 6, outer - into * 0.6, z.r0 + taper, lx, 0.18); band(z.r0 + taper, lx, z.r1, lx, 0.18); band(z.r1, lx, z.r1 + 40, outer - into * 0.6, 0.18);
    const xs = laneX(1) + (rechts ? -LW / 2 : LW / 2);
    for (let r = Math.max(z.r0 - 200, rP + 20); r < z.r1 + 40; r += 12) band(r, xs, r + 6, xs, 0.18);
    for (const d of [190, 130, 70]) if (z.r0 - d > rP + 20) { const f = k.flach(dir).toNonIndexed(); f.translate(closedX, 0.013, L(z.r0 - d)); f.computeVertexNormals(); teile.push(f); }
    const m = mesh(mergeGeometries(teile, false), k.gelb); m.receiveShadow = true; g.add(m);
  }
  yield;

  // Absperrtafel mit Leuchtpfeil
  const tr = new THREE.Group(), tafel = mesh(new THREE.PlaneGeometry(2.4, 2.4), behalten2(k)); tafel.position.set(0, 2.45, -0.01);
  tr.add(mesh(k.anhaenger, k.bunt, true), tafel);
  const pts = [];
  for (let i = -3; i <= 3; i++) pts.push([i * 0.22 * dir, 0]);
  for (let i = 1; i <= 3; i++) pts.push([dir * (0.66 - i * 0.2), i * 0.2], [dir * (0.66 - i * 0.2), -i * 0.2]);
  z.arrow = new THREE.Group();
  const d1 = new THREE.InstancedMesh(k.gLampe, k.lampe, pts.length), d2 = new THREE.InstancedMesh(k.gSchein, k.schein, pts.length);
  pts.forEach(([x, y], i) => { setz(d1, i, x, 2.45 + y, 0.06); setz(d2, i, x, 2.45 + y, 0.16, 0.7); d1.setColorAt(i, LAMP_ON); d2.setColorAt(i, GLUT); });
  z.arrow.add(d1, d2); tr.add(z.arrow); tr.position.set(closedX, 0, L(rT)); g.add(tr);
  yield;

  // Bagger, Material, Kegel und abgefräste Fläche hinter den Baken
  if (gross) {
    const e = mesh(k.bagger, k.bunt, true); e.position.set(closedX + (rechts ? 0.25 : -0.25), 0, L(rE)); e.rotation.y = rechts ? 0.2 : -0.2; g.add(e);
    const m = mesh(k.material, k.bunt, true); m.position.set(closedX + (rechts ? 0.3 : -0.3), 0, L(rM)); g.add(m);
    const a = z.r0 + taper + 70, l = z.r1 - 14 - a, f = mesh(new THREE.PlaneGeometry(LW - 1.1, l).rotateX(-Math.PI / 2), F.rampMat);
    const uv = f.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.33, uv.getY(i) * l / 8);
    f.position.set(closedX + into * 0.6, 0.011, L(a + l / 2)); f.receiveShadow = true; g.add(f);
  }
  const cp = [];
  for (let r = z.r0 + taper + 20; r < z.r1 - 10; r += 26) cp.push([closedX + (rnd() - 0.5) * 1.4, L(r)]);
  if (cp.length) { const c = new THREE.InstancedMesh(k.gKegel, k.bunt, cp.length); cp.forEach(([x, cz], i) => setz(c, i, x, 0, cz)); c.castShadow = true; c.frustumCulled = false; g.add(c); }
}
const behalten2 = (k) => k.sperrMat || (k.sperrMat = behalten(new THREE.MeshStandardMaterial({ map: k.sperr, roughness: 0.5 })));

/** Lauflicht der Warnleuchten, Pfeil und LED-Tafeln blinken */
export function baustelleTakt(z, t, F) {
  const s = Math.floor(t * 9) % 8;
  if (z.lamps && s !== z.lampK) {
    z.lampK = s;
    for (let i = 0; i < z.lamps.count; i++) { const an = i % 8 === s || i % 8 === (s + 7) % 8; z.lamps.setColorAt(i, an ? LAMP_ON : LAMP_OFF); z.glow.setColorAt(i, an ? GLUT : AUS); }
    z.lamps.instanceColor.needsUpdate = z.glow.instanceColor.needsUpdate = true;
  }
  if (z.arrow) z.arrow.visible = (t % 1) < 0.62;
  const k = F.zoneKit(), an = (t % 1) < 0.66;
  for (const d of [-1, 1]) k.ledPfeil[d].emissiveIntensity = an ? 2.2 : 0.15;
}
