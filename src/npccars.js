// HIGHWAY OVERDOSE – sichtbare Karosserien des NPC-Verkehrs (Blender, Ordner models/npc).
// Streng getrennt von den Spielerautos (glbcar.js): ein geladener Spieler-Golf ändert nie einen Verkehrs-Golf und umgekehrt.
// Nur Optik: Typ, Länge, Breite, Pool und Zufallsfolgen bleiben, wie sie sind. Fehlt eine Datei, bleibt das leichte Code-Modell.
//
// Ein Auto aus cars.js behält seine Identität. setLook tauscht nur den Satz sichtbarer Meshes (car.meshes) gegen einen Satz
// mit gemeinsamen Geometrien. Alles Unlackierte (Reifen, Felgen, Zierteile, Blinkerglas …) ist EIN Mesh mit Vertexfarben.
import * as THREE from 'three';
import { repairCar } from './damage.js?v=20261230015400';

export const NPC_V = 1;                 // bei neuen Modelldateien erhöhen (auch tools/dateiliste.py liest diese Zahl)
const ORDNER = 'models/npc/';

/** optische Varianten je Verkehrstyp (die Häufigkeit der Typen steht allein in TRAFFIC_TYPES) */
export const NPC_LOOKS = {
  small: ['npc_small_a', 'npc_small_b'],
  golf: ['npc_golf_a', 'npc_golf_b'],
  sedan: ['npc_sedan_a', 'npc_sedan_b'],
  kombi: ['npc_kombi_a', 'npc_kombi_b'],
  suv: ['npc_suv_a', 'npc_suv_b'],
  truck: ['a:box', 'b:curtain', 'a:reefer', 'b:box', 'a:curtain', 'b:reefer'],
};
export const NPC_SPEZIAL = ['npc_polizei', 'npc_rtw', 'npc_begleit', 'npc_schwer'];
const LKW_TEILE = ['npc_cab_a', 'npc_cab_b', 'npc_trailer_box', 'npc_trailer_curtain', 'npc_trailer_reefer'];
export const NPC_DATEIEN = [...Object.entries(NPC_LOOKS).filter(([t]) => t !== 'truck').flatMap(([, l]) => l), ...LKW_TEILE, ...NPC_SPEZIAL];

const vorlagen = new Map();             // Name -> { geos, plate, light }
/** Zähler für Tests: gebaut = Autos mit Blender-Karosserie, ersatz = Einsätze mit Code-Modell, fehler = Dateien, die nicht luden */
export const npcStand = { bereit: false, blender: 0, ersatz: 0, fehler: [] };

// ------------------------------------------------------------------ Lesen
const COMP = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function lies(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('kein GLB');
  const jl = dv.getUint32(12, true), json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), off = 28 + jl;
  const acc = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = COMP[a.componentType], von = off + (v.byteOffset || 0) + (a.byteOffset || 0);
    if (!T || v.byteStride) throw new Error('Format nicht unterstützt');
    return new T(buf.slice(von, von + a.count * SIZE[a.type] * T.BYTES_PER_ELEMENT));
  };
  const teile = {};
  for (const p of json.meshes[0].primitives) teile[json.materials[p.material].name] = { pos: acc(p.attributes.POSITION), nor: acc(p.attributes.NORMAL), col: p.attributes.COLOR_0 === undefined ? null : acc(p.attributes.COLOR_0), idx: acc(p.indices) };
  return { teile, ex: json.extras || {} };
}

/** Teile aneinanderhängen. farbig: Vertexfarben mitnehmen (Teile ohne eigene Farbe bekommen t.rgb) */
function geo(liste, farbig) {
  let n = 0, m = 0;
  for (const t of liste) { n += t.pos.length / 3; m += t.idx.length; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = farbig ? new Uint8Array(n * 4).fill(255) : null, idx = n < 65536 ? new Uint16Array(m) : new Uint32Array(m);
  let a = 0, b = 0;
  for (const t of liste) {
    pos.set(t.pos, a * 3); nor.set(t.nor, a * 3);
    const k = t.pos.length / 3;
    if (farbig) { if (t.col) col.set(t.col, a * 4); else for (let i = 0; i < k; i++) col.set(t.rgb, (a + i) * 4); }
    for (let i = 0; i < t.idx.length; i++) idx[b + i] = t.idx[i] + a;
    a += k; b += t.idx.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (farbig) g.setAttribute('color', new THREE.BufferAttribute(col, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}
const REIFEN = { rgb: [2, 2, 2] };
const BLINK_AUS = { rgb: [64, 26, 2] };   // linear: Farbe des ausgeschalteten Blinkers (0x8a5a12)
function vorlage(dateien) {
  const alle = {};
  for (const d of dateien) for (const [k, t] of Object.entries(d.teile)) (alle[k] ||= []).push(t);
  const geos = {}, blink = [...(alle.blinkL || []), ...(alle.blinkR || [])].map((t) => ({ ...t, ...BLINK_AUS }));
  for (const k of ['paint', 'cab', 'trailer', 'glass', 'head', 'tail']) if (alle[k]) geos[k] = geo(alle[k]);
  const reifen = (alle.tire || []).map((t) => ({ ...t, ...REIFEN }));
  geos.detail = geo([...(alle.detail || []), ...blink, ...reifen], true);
  // leuchtender Blinker: gleiche Fläche, 4 mm davor – nur sichtbar, solange er leuchtet (spart zwei Zeichenaufrufe je Auto)
  for (const k of ['blinkL', 'blinkR']) geos[k] = geo(alle[k].map((t) => ({ ...t, pos: t.pos.map((v, i) => v + t.nor[i] * 0.004) })));
  const ex = Object.assign({}, ...dateien.map((d) => Object.fromEntries(Object.entries(d.ex).filter(([, v]) => v !== null))));
  return { geos, plate: ex.plate, light: ex.light, get ohneReifen() { return (this.o ||= geo([...(alle.detail || []), ...blink], true)); }, get reifen() { return (this.r ||= geo(reifen)); } };
}

/** Bleibt eine Verbindung hängen, zählt die Datei nach 20 s als fehlend: sonst hielte sie alle anderen Modelle auf */
async function hol(name) {
  const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 20000);
  try {
    const r = await fetch(`${ORDNER}${name}.glb?v=${NPC_V}`, { signal: ab.signal });
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return lies(await r.arrayBuffer());
  } finally { clearTimeout(uhr); }
}
/** wird immer erfüllt (true = alles da). Startet beim Laden des Moduls, also parallel zum Aufbau der Welt. */
export const npcReady = Promise.all(NPC_DATEIEN.map((n) => hol(n).then((d) => [n, d], (e) => { npcStand.fehler.push(n); console.warn('NPC-Modell fehlt, Code-Modell bleibt:', e.message); return [n, null]; }))).then((l) => {
  const d = Object.fromEntries(l);
  const bau = (id, teile) => { if (teile.every(Boolean)) try { vorlagen.set(id, vorlage(teile)); } catch (e) { npcStand.fehler.push(id); console.warn('NPC-Modell unbrauchbar:', id, e.message); } };
  for (const [typ, looks] of Object.entries(NPC_LOOKS)) for (const id of looks) {
    if (typ === 'truck') { const [c, t] = id.split(':'); bau(id, [d['npc_cab_' + c], d['npc_trailer_' + t]]); } else bau(id, [d[id]]);
  }
  for (const id of NPC_SPEZIAL) bau(id, [d[id]]);
  npcStand.bereit = true;
  return npcStand.fehler.length === 0;
});
export const npcVorlage = (id) => vorlagen.get(id);

// ------------------------------------------------------------------ Material
let detailMat = null;
const detail = () => (detailMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }));
// Rückleuchten: MATS.tail (cars.js) ist für Spielerautos mit roter Scheibe davor gemacht und kippt ohne Scheibe ins Lachsrosa.
// Eigenes tiefes Rot; gebremst deutlich heller. Nachts heller wie dort (weather.js ruft npcNacht).
const TAIL = new THREE.MeshStandardMaterial({ color: 0x4a0306, emissive: 0xff0004, emissiveIntensity: 0.55, roughness: 0.3 });
const TAIL_BREMSE = new THREE.MeshStandardMaterial({ color: 0x8a0a10, emissive: 0xff1018, emissiveIntensity: 3.4, roughness: 0.2 });
export const npcTail = (bremst) => (bremst ? TAIL_BREMSE : TAIL);
export const npcNacht = (n) => { TAIL.emissiveIntensity = 0.55 + n * 0.45; };
const SCHATTEN = new Set(['paint', 'glass', 'cab', 'trailer', 'detail']);     // detail: Schweller, Stoßfänger, Unterboden, Räder; ohne sie bekäme der Schatten Löcher

// ------------------------------------------------------------------ Aussehen setzen
/** Karosserie id an ein Auto aus buildCar/buildTruck setzen. Nur aufrufen, wenn das Auto gerade nicht zu sehen ist (oder im Menü). */
export function setLook(car, id) {
  car.look = id;
  const v = vorlagen.get(id);
  if (!v) { npcStand.ersatz++; return false; }
  if (car.npc && car.npc.id === id && !car.orig) return true;
  if (car.orig) repairCar(car);          // sonst gäbe repairCar später eine gemeinsame Geometrie frei
  if (!car.npc) {
    const alt = car.meshes, neu = {};
    for (const k of Object.keys(v.geos)) {
      const m = new THREE.Mesh(v.geos[k], k === 'detail' ? detail() : (alt[k] || alt.head || alt.tail).material);
      m.castShadow = SCHATTEN.has(k);
      neu[k] = m;
      car.body.add(m);
    }
    for (const m of Object.values(alt)) car.body.remove(m);       // Code-Modell: Geometrien und Materialien gehören allen, nichts freigeben
    if (!alt.head) neu.head.material = npcHead();
    neu.tail.material = TAIL;
    car.meshes = neu;
    car.npc = { id };
  } else {
    car.npc.id = id;
    for (const k of Object.keys(car.meshes)) car.meshes[k].geometry = v.geos[k];
  }
  car.meshes.blinkL.visible = car.meshes.blinkR.visible = false;
  if (car.plate && v.plate) car.plate.rear.group.position.set(0, v.plate.y, v.plate.z);
  npcStand.blender++;
  return true;
}
let headMat = null;                       // LKW hatten bisher keine Scheinwerfer: gleiches Aussehen wie MATS.head in cars.js
const npcHead = () => (headMat ||= new THREE.MeshStandardMaterial({ color: 0xdde6ee, emissive: 0xffffff, emissiveIntensity: 0.5, metalness: 0.3, roughness: 0.15 }));

const misch = (h) => { h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return h >>> 0; };
/**
 * Variante für ein neues Auto. seed: ganze Zahl aus ohnehin vorhandener Startinformation (kein eigener Zufall!), mem: Gedächtnis
 * des Aufrufers (Objekt), damit nie drei gleiche Formen hintereinander entstehen.
 */
export function pickLook(mem, type, seed) {
  const l = NPC_LOOKS[type], m = (mem[type] ||= []);
  let i = misch(seed | 0) % l.length;
  while (m.length > 1 && m[0] === i && m[1] === i) i = (i + 1) % l.length;
  m.unshift(i); m.length = Math.min(m.length, 2);
  return l[i];
}

/** Pannenauto: die vier Reifen als eigenes Bauteil (shoulder.js drückt einen davon platt) */
export function eigeneReifen(car) {
  const v = car.npc && vorlagen.get(car.npc.id);
  if (!v || car.meshes.tire) return;
  car.meshes.detail.geometry = v.ohneReifen;
  car.body.add(car.meshes.tire = new THREE.Mesh(v.reifen, reifenMat ||= new THREE.MeshStandardMaterial({ color: 0x141415, roughness: 0.85 })));
}
let reifenMat = null;

// ------------------------------------------------------------------ Sonderfahrzeuge
const offen = [];
/** Sonderfahrzeug: sobald die Modelle da sind (und es nicht zu sehen ist), Karosserie setzen und fertig(vorlage) rufen (Anbauten anpassen) */
export function spezial(car, id, fertig) {
  const f = () => { if (!vorlagen.has(id)) return true; if (car.group.visible && npcStand.bereit && car.group.parent) return false; setLook(car, id); fertig(vorlagen.get(id)); return true; };
  if (npcStand.bereit) { const v = car.group.visible; car.group.visible = false; f(); car.group.visible = v; } else offen.push(f);
}
/** Autos nachrüsten, die vor dem Laden entstanden sind. alle = true nur im Menü (dann auch sichtbare) */
export function nachruesten(cars, alle) {
  if (!npcStand.bereit) return;
  for (const c of cars) if (c.look && !c.npc && (alle || !c.group.visible)) setLook(c, c.look);
  for (let i = offen.length - 1; i >= 0; i--) if (offen[i]()) offen.splice(i, 1);
}

/** alle Karosserien einmal winzig vor die Kamera (main.js warmDraw): Puffer und Shader liegen dann vor der Fahrt auf der Grafikkarte */
export function npcProbe() {
  const g = new THREE.Group();
  for (const v of vorlagen.values()) for (const [k, geom] of Object.entries(v.geos)) { const m = new THREE.Mesh(geom, k === 'detail' ? detail() : npcHead()); m.scale.setScalar(0.01); m.frustumCulled = false; g.add(m); }
  return g;
}
