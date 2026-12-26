// Tunnel: zwei getrennte Röhren (unsere Fahrbahn und die Gegenfahrbahn, dazwischen eine Mittelwand), Portale mit
// Flügelmauern und darüber ein Hügel aus dem Boden der jeweiligen Welt; in der Stadt eine Einhausung ohne Hügel.
// Kein Auto fährt durch eine Wand: die Maße stehen in RAUM und werden von tests/welt-strecke.test.mjs geprüft.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261226051401';
import { lichtstreifen } from './spiegelung.js?v=20261226051401';

export const TUNNEL_L = 520;
export const TUNNEL_HOEHE = 9.6;                 // hoch genug für die Kamera auch bei Polizei und Boost
/** freier Raum der beiden Röhren (x) */
export const RAUM = { rechts: [-7.32, 10.02], links: [-26.5, -8.78] };
const DACH = 1.0;                               // Dicke der Decke

// Aussehen je Welt: Wandverkleidung, Decke, Portal, Lampenfarbe
const ART = {
  autobahn: { wand: 0xd9dad6, decke: 0x4a4d50, portal: 0xa9a69e, lampe: [1.0, 0.86, 0.66], band: [0.75, 0.93, 1.0] },
  alpenpass: { wand: 0xc3c4bf, decke: 0x4b4a48, portal: 0x8f8b82, lampe: [1.0, 0.78, 0.5], band: [1.0, 0.9, 0.7] },
  tokyo_bay: { wand: 0xb9c0cc, decke: 0x25272e, portal: 0x6d7077, lampe: [0.86, 0.94, 1.0], band: [0.2, 0.8, 1.0], band2: [1.0, 0.15, 0.55] },
  duenenring: { wand: 0xd8b98c, decke: 0x6a5138, portal: 0xc79a68, lampe: [1.0, 0.76, 0.42], band: [1.0, 0.72, 0.36] },
  red_canyon: { wand: 0xb0674a, decke: 0x4e2c20, portal: 0x9c5a40, lampe: [1.0, 0.74, 0.44], band: [1.0, 0.8, 0.55] },
};

/** Platz für einen Tunnel ab rP suchen: keine Ausfahrt, keine Baustelle samt Schildern, kein See, Viadukt oder Bauwerk; null = keiner */
export function tunnelPlatz(F, rP, L = TUNNEL_L) {
  const land = F.land, exits = [...F.exits.map((e) => e.rg), F.nextExitR];
  let r0 = Math.ceil((rP + 950) / 10) * 10;
  for (let i = 0; i < 200 && r0 <= rP + 3200; i++) {
    const ex = exits.find((rg) => rg > r0 - 420 && rg < r0 + L + 540), zn = F.zones.find((z) => z.r1 + 120 > r0 - 100 && z.r0 - 1240 < r0 + L + 100);
    const sh = (F.shoulderRes || []).find(([a, b]) => b > r0 - 60 && a < r0 + L + 60);
    if (ex !== undefined) r0 = Math.ceil((ex + 450) / 10) * 10;
    else if (zn) r0 = Math.ceil((zn.r1 + 230) / 10) * 10;
    else if (sh) r0 = Math.ceil((sh[1] + 70) / 10) * 10;
    else { const s = land?.tunnelStoerung?.(r0, r0 + L); if (!s) return r0; r0 = Math.ceil(Math.max(r0 + 20, s) / 10) * 10; }
  }
  return null;
}

function fliesen(wand) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
  let s = 11; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  if (wand) {
    // Verkleidung: Platten 1,5 m, unten Schmutzrand, oben roher Beton
    for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const v = 236 + r() * 16; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i * 64, j * 32, 64, 32); }
    g.fillStyle = 'rgba(40,40,40,.4)'; for (let i = 0; i < 4; i++) g.fillRect(i * 64, 90, 2, 166); for (let j = 3; j < 8; j++) g.fillRect(0, j * 32, 256, 1.5);
    const m = g.createLinearGradient(0, 0, 0, 256); m.addColorStop(0, 'rgba(20,20,20,.78)'); m.addColorStop(0.33, 'rgba(20,20,20,.6)'); m.addColorStop(0.36, 'rgba(0,0,0,0)'); m.addColorStop(0.86, 'rgba(0,0,0,.05)'); m.addColorStop(1, 'rgba(18,16,14,.75)');
    g.fillStyle = m; g.fillRect(0, 0, 256, 256);
  } else for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.12})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 8, 1 + r() * 3); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** Fläche aus vier Ecken (von innen gesehen gegen den Uhrzeigersinn), uv in Metern / maß */
function feld(a, b, c, d, us, vs) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, us, 0, us, vs, 0, vs], 2));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
  return g;
}
const kasten = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

/** Tunnel ab Streckenmeter r0 bauen. F: Features (kennt Landschaft und Weltprofil). Rückgabe { g, L, setzen(rP), weg() } */
export function tunnelBauen(scene, F, r0, L = TUNNEL_L) {
  const land = F.land, welt = land?.profile, A = ART[welt?.id] || ART.autobahn, stadt = welt?.terrain.type === 'city', H = TUNNEL_HOEHE;
  const g = new THREE.Group(), weg = [];
  const M = (o) => { const m = new THREE.MeshStandardMaterial(o); weg.push(m); return m; };
  const tw = fliesen(true), tb = fliesen(false); weg.push(tw, tb);
  const wandMat = M({ map: tw, color: A.wand, roughness: 0.42, envMapIntensity: 0.5 }), deckMat = M({ map: tb, color: A.decke, roughness: 0.92, side: THREE.DoubleSide }), portMat = M({ map: tb, color: A.portal, roughness: 0.88 });
  const dazu = (teile, mat, schatten) => { const geo = mergeGeometries(teile, false); weg.push(geo); const m = new THREE.Mesh(geo, mat); m.castShadow = !!schatten; m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };

  // Wände und Decken beider Röhren
  const waende = [], decken = [], us = L / 6, [ra, rb] = RAUM.rechts, [la, lb] = RAUM.links;
  for (const [a, b] of [[ra, rb], [la, lb]]) {
    waende.push(feld([a, 0, 0], [a, 0, -L], [a, H, -L], [a, H, 0], us, 1), feld([b, 0, -L], [b, 0, 0], [b, H, 0], [b, H, -L], us, 1));
    // Decke mit abgeschrägten Kanten
    decken.push(feld([a, H, 0], [a, H, -L], [b, H, -L], [b, H, 0], L / 8, 2));
    for (const [x, s] of [[a, 1], [b, -1]]) decken.push(s > 0 ? feld([x, H - 1.5, 0], [x, H - 1.5, -L], [x + 1.5, H - 0.01, -L], [x + 1.5, H - 0.01, 0], L / 8, 0.4) : feld([x, H - 1.5, -L], [x, H - 1.5, 0], [x - 1.5, H - 0.01, 0], [x - 1.5, H - 0.01, -L], L / 8, 0.4));
  }
  dazu(waende, wandMat); dazu(decken, deckMat);

  // Portale: Stirnwand mit Rahmen, Mittelpfeiler, Flügelmauern zum Hang
  const port = [], top = H + DACH + (stadt ? 0.9 : 1.6), xl = la - 1.3, xr = rb + 1.3;
  for (const [z0, z1] of [[0.6, -1.6], [-L + 1.6, -L - 0.6]]) {
    port.push(kasten(xl, xr, H, top, z0, z1), kasten(xl, la, 0, H, z0, z1), kasten(lb, ra, 0, H, z0, z1), kasten(rb, xr, 0, H, z0, z1));
    port.push(kasten(xl - 0.25, xr + 0.25, top, top + 0.35, z0 + 0.25, z1 - 0.25));
  }
  if (!stadt) for (const [z, s] of [[0.6, 1], [-L - 0.6, -1]]) for (const x of [la - 1.0, rb + 0.35]) {
    const p = new THREE.Shape([[0, 0], [15, 0], [15, 0.9], [0, top + 0.1]].map(([a, b]) => new THREE.Vector2(a, b)));
    const w = new THREE.ExtrudeGeometry(p, { depth: 0.7, bevelEnabled: false }).rotateY(-Math.PI / 2 * s); w.translate(x + (s > 0 ? 0.7 : 0), 0, z); port.push(w);
  }
  dazu(port.map((q) => { const n = q.index ? q.toNonIndexed() : q; const u = n.attributes.uv, p = n.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, (p.getX(i) + p.getZ(i)) / 6, p.getY(i) / 6); return n; }), portMat, true);

  // Licht: Leuchtenreihen, Leitbänder, Fluchtwegschilder, Spiegelung auf der Fahrbahn
  const leucht = (c, k) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(k) }); weg.push(m); return m; };
  const nL = Math.floor(L / 11), lg = new THREE.BoxGeometry(0.5, 0.12, 3.4), lampen = new THREE.InstancedMesh(lg, leucht(A.lampe, 2.4), nL * 4), T = new THREE.Object3D(); weg.push(lg, lampen);
  const streifen = F.a?.roadU ? lichtstreifen(F.a.roadU, nL * 4) : null; streifen?.start();
  for (let i = 0; i < nL; i++) [ra + 4.2, rb - 4.2, la + 4.2, lb - 4.2].forEach((x, j) => {
    T.position.set(x, H - 0.1, -5 - i * 11); T.updateMatrix(); lampen.setMatrixAt(i * 4 + j, T.matrix);
    streifen?.dazu(x, H, -5 - i * 11, 0.7, A.lampe[0] * 0.2, A.lampe[1] * 0.2, A.lampe[2] * 0.2, 1);
  });
  streifen?.fertig(); lampen.frustumCulled = false; g.add(lampen);
  if (streifen) { streifen.mesh.visible = true; g.add(streifen.mesh); }
  const band = (x, y, c) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, L - 4), leucht(c, 1.7)); b.position.set(x, y, -L / 2); b.frustumCulled = false; weg.push(b.geometry); g.add(b); };
  band(ra + 0.04, 3.5, A.band); band(rb - 0.04, 3.5, A.band2 || A.band); if (stadt) { band(ra + 0.04, 6.4, A.band2); band(rb - 0.04, 6.4, A.band); }
  const fg = new THREE.BoxGeometry(0.06, 0.5, 1.0), flucht = new THREE.InstancedMesh(fg, leucht([0.05, 0.85, 0.35], 1.3), Math.floor(L / 60)); weg.push(fg, flucht);
  for (let i = 0; i < flucht.count; i++) { T.position.set(rb - 0.05, 1.9, -30 - i * 60); T.updateMatrix(); flucht.setMatrixAt(i, T.matrix); }
  g.add(flucht);

  // Dach: Hügel aus dem Boden der Welt (Höhe und Ränder passen zum Gelände), in der Stadt flache Betondecke mit Rippen
  if (stadt || !land?.bergDach) {
    const d = [kasten(xl, xr, H + 0.02, H + DACH, 0, -L)];
    for (let z = -10; z > -L; z -= 20) d.push(kasten(xl, xr, H + DACH, H + DACH + 0.5, z, z - 1));
    dazu(d, portMat);
  } else { const d = land.bergDach(r0, r0 + L); weg.push(d.geometry); g.add(d); }

  scene.add(g); F.a?.vorwaermen?.(g);
  land?.tunnelSetzen?.(r0, r0 + L);
  return { g, L, r0, setzen(rP) { g.position.z = rP - r0; }, weg() { scene.remove(g); for (const o of weg) o.dispose(); streifen?.dispose(); land?.tunnelSetzen?.(null); } };
}
