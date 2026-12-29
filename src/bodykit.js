// Bodykit: eigene, optionale Tuningteile je Auto (models/tuning/<id>.glb, gebaut in Blender). Die Fahrzeugmodelle werden nie verändert.
// Geladen wird erst, wenn ein Auto wirklich Teile trägt oder das Bodykit-Menü offen ist. Bis dahin steht das Auto in Serie, danach
// werden die Teile von selbst angebaut. Welche Teile es gibt, steht in tuningteile.js (das Menü braucht dafür nichts zu laden).
// Alle montierten Teile werden je Oberfläche zu einem Netz zusammengefasst: höchstens vier Zeichenaufrufe je Auto.
// Fahrphysik und Trefferfläche bleiben unverändert, „Serie“ stellt den Originalzustand exakt wieder her.
import * as THREE from 'three';
import { modelReady } from './glbcar.js?v=20261229210547';
import { TUNING, TUNING_V } from './tuningteile.js?v=20261229210547';
import { altSupport, altGeo } from './bodykit-alt.js?v=20261229210547';      // Rückfall für Teile, die es noch nicht als Datei gibt
import { t } from './i18n.js?v=20261229210547';

// Preise je Teil: preise.js (KIT_PREIS)
export const KIT_PARTS = [
  { key: 'wing', get name() { return t('bodykit.part.wing'); }, v: ['dezent', 'sport', 'race'] },
  { key: 'diff', get name() { return t('bodykit.part.diffuser'); }, v: ['sport', 'race'] },
  { key: 'lip', get name() { return t('bodykit.part.frontLip'); }, v: ['sport', 'perf'] },
  { key: 'skirts', get name() { return t('bodykit.part.sideSkirts'); }, v: ['sport', 'perf'] },
  { key: 'hood', get name() { return t('bodykit.part.hood'); }, v: ['perf'] },
  { key: 'wide', get name() { return t('bodykit.part.widebody'); }, v: ['breit'] },
];
export const KIT_VARIANTEN = {
  get dezent() { return t('bodykit.variant.subtle'); }, get sport() { return t('bodykit.variant.sport'); }, get race() { return t('bodykit.variant.race'); },
  get perf() { return t('bodykit.variant.performance'); }, get breit() { return t('bodykit.variant.wide'); },
};
/** [Kennung, Name]: Der Name wird erst beim Lesen übersetzt und stimmt so auch nach einem Sprachwechsel */
const finish = (k, key) => Object.defineProperty([k, ''], 1, { get: () => t(key), enumerable: true });
export const KIT_FINISHS = [finish('lack', 'bodykit.finish.carColor'), finish('glanz', 'bodykit.finish.glossBlack'), finish('matt', 'bodykit.finish.matteBlack'), finish('carbon', 'bodykit.finish.carbon')];
export const KIT_SETS = [
  { key: 'serie', get name() { return t('tuning.stock'); }, v: {} },
  { key: 'sport', get name() { return t('bodykit.set.sport'); }, v: { wing: 'sport', diff: 'sport', lip: 'sport', skirts: 'sport' } },
  { key: 'perf', get name() { return t('bodykit.set.performance'); }, v: { wing: 'race', diff: 'race', lip: 'perf', skirts: 'perf', hood: 'perf' } },
  { key: 'wide', get name() { return t('bodykit.set.widebody'); }, v: { wing: 'race', diff: 'race', lip: 'perf', skirts: 'perf', wide: 'breit' } },
];
/** Variante für Käufe aus der Zeit vor den Varianten (und wenn keine gewählt ist) */
const ALT_V = { lip: 'sport', skirts: 'sport', wing: 'race', wide: 'breit', diff: 'sport', hood: 'perf' };
const TEIL = Object.fromEntries(KIT_PARTS.map((p) => [p.key, p]));
const FINISH = new Set(KIT_FINISHS.map(([k]) => k));

// ---------------------------------------------------------------- Spielstand und Übertragung
/** Variante und Oberfläche der genannten Teile, geprüft. Unbekanntes fällt auf den Standard */
function wahl(k, teile) {
  const v = {}, m = {};
  for (const p of teile) {
    v[p] = TEIL[p].v.includes(k.v?.[p]) ? k.v[p] : ALT_V[p];
    if (FINISH.has(k.m?.[p])) m[p] = k.m[p];              // ohne Eintrag: Standardfinish des Teils
  }
  return { v, m };
}
const bekannt = (l) => [...new Set(Array.isArray(l) ? l.filter((p) => typeof p === 'string' && Object.hasOwn(TEIL, p)) : [])];
/** Spielstand: { owned, on, v: {Teil: Variante}, m: {Teil: Oberfläche} } */
export function sanitizeKit(k) {
  const o = k && typeof k === 'object' ? k : {}, owned = bekannt(o.owned);
  return { owned, on: bekannt(o.on).filter((p) => owned.includes(p)), ...wahl(o, owned) };
}
const ALT_TEILE = new Set(['lip', 'skirts', 'wing', 'wide']);
/** Bodykit eines Autos im Spielstand prüfen. Käufe der neuen Teile stehen zusätzlich in kitPlus: Eine ältere Fassung (altes Fenster, Start ohne
 *  Netz, zweites Gerät) streicht in kit alles, was sie nicht kennt, lässt fremde Felder aber stehen. So geht kein bezahltes Teil verloren */
export function pflegeKit(c) {
  const k = c.kit && typeof c.kit === 'object' ? c.kit : {}, neu = (l) => bekannt(l).filter((p) => !ALT_TEILE.has(p));
  c.kit = sanitizeKit({ ...k, owned: [...bekannt(k.owned), ...neu(c.kitPlus)] });
  const plus = neu(c.kit.owned);
  if (plus.length) c.kitPlus = plus; else delete c.kitPlus;
}
/** nur das Aussehen (Vorschau, Showroom, 1 gegen 1), auch für fremde Daten */
export function kitAussehen(k) {
  const o = k && typeof k === 'object' ? k : {}, on = bekannt(o.on);
  return { on, ...wahl(o, on) };
}

// ---------------------------------------------------------------- Was gibt es an welchem Auto?
/** Varianten eines Teils an diesem Modell (leer = gibt es nicht) */
export function kitVarianten(key, teil) {
  const neu = Object.hasOwn(TUNING, key) && TUNING[key][teil];
  return neu ? Object.keys(neu) : altSupport(key)[teil] ? [ALT_V[teil]] : [];
}
export const kitSupport = (key) => Object.fromEntries(KIT_PARTS.map((p) => [p.key, kitVarianten(key, p.key).length > 0]));
const ausDatei = (key, teil) => Object.hasOwn(TUNING, key) && !!TUNING[key][teil];
/** Oberfläche ab Werk */
export const kitStandard = (key, teil, v) => (ausDatei(key, teil) ? TUNING[key][teil][v] : teil === 'wide' ? 'lack' : 'carbon');
/** Was wirklich angebaut wird: [{ p, v, f }]. Fehlt die gewünschte Variante an diesem Modell, gilt die ähnlichste */
export function kitPlan(key, kit) {
  if (!kit || !Array.isArray(kit.on) || !kit.on.length) return [];
  const k = kitAussehen(kit), plan = [];
  for (const { key: p, v: reihe } of KIT_PARTS) {
    const da = k.on.includes(p) ? kitVarianten(key, p) : [];
    if (!da.length) continue;
    const w = reihe.indexOf(k.v[p]), v = [...da].sort((a, b) => Math.abs(reihe.indexOf(a) - w) - Math.abs(reihe.indexOf(b) - w))[0];
    plan.push({ p, v, f: k.m[p] || kitStandard(key, p, v) });
  }
  return plan;
}
/** Schnellauswahl für dieses Modell: nur Pakete, die sich wirklich unterscheiden */
export function kitSets(key) {
  const da = new Set(), l = [];
  for (const S of KIT_SETS) {
    const plan = kitPlan(key, { on: Object.keys(S.v), v: S.v }), id = plan.map((t) => `${t.p}:${t.v}`).join();
    if (S.key !== 'serie' && (da.has(id) || (S.key === 'wide' ? !plan.some((t) => t.p === 'wide') : plan.length < 2))) continue;
    da.add(id); l.push({ key: S.key, get name() { return S.name; }, on: plan.map((t) => t.p), v: Object.fromEntries(plan.map((t) => [t.p, t.v])), m: {} });
  }
  return l;
}

// ---------------------------------------------------------------- Laden
const KACHEL = 0.032;                                       // Kantenlänge der Carbonkachel in m (vier Fäden)
/** Dreiecke mit UV aus Boxprojektion: je Dreieck die Ebene, in die es am ehesten zeigt. Punkte an Projektionsgrenzen werden doppelt */
function mitUV(pos, nor, idx) {
  const n = new Map(), P = [], N = [], U = [], I = new Uint32Array(idx.length);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const nx = Math.abs(uy * vz - uz * vy), ny = Math.abs(uz * vx - ux * vz), nz = Math.abs(ux * vy - uy * vx), e = ny >= nx && ny >= nz ? 1 : nx >= nz ? 0 : 2;
    for (let k = 0; k < 3; k++) {
      const q = idx[i + k], id = q * 3 + e; let j = n.get(id);
      if (j === undefined) {
        const o = q * 3, x = pos[o], y = pos[o + 1], z = pos[o + 2];
        n.set(id, j = P.length / 3); P.push(x, y, z); N.push(nor[o], nor[o + 1], nor[o + 2]);
        U.push((e === 0 ? z : x) / KACHEL, (e === 1 ? z : y) / KACHEL);
      }
      I[i + k] = j;
    }
  }
  return { pos: new Float32Array(P), nor: new Float32Array(N), uv: new Float32Array(U), idx: I };
}
/** kleiner Leser für die Teiledateien (Aufbau: VERTRAG der Tuningteile). Liefert Name -> { weg, rad, nabe, netze: { wahl, lack, dunkel } } */
function liesTeile(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('kein GLB');
  const nj = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, nj))), ab = 28 + nj;
  const werte = (i, breit, typ, teiler) => {
    const a = J.accessors[i], b = J.bufferViews[a.bufferView], T = { 5120: Int8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array }[a.componentType];
    const q = new T(buf.slice(ab + (b.byteOffset || 0) + (a.byteOffset || 0), ab + (b.byteOffset || 0) + b.byteLength)), s = (b.byteStride || breit * T.BYTES_PER_ELEMENT) / T.BYTES_PER_ELEMENT, o = new typ(a.count * breit);
    for (let k = 0; k < a.count; k++) for (let c = 0; c < breit; c++) o[k * breit + c] = q[k * s + c] / teiler;
    return o;
  };
  const teile = new Map();
  for (const i of J.scenes[J.scene || 0].nodes) {
    const nd = J.nodes[i], x = nd.extras || {}, netze = {}, gr = (nd.scale || [1])[0];
    for (const p of J.meshes[nd.mesh].primitives) netze[J.materials[p.material].name] = mitUV(werte(p.attributes.POSITION, 3, Float32Array, 32767 / gr), werte(p.attributes.NORMAL, 3, Float32Array, 127), werte(p.indices, 1, Uint32Array, 1));
    teile.set(nd.name, { weg: x.weg || {}, rad: x.rad || null, nabe: x.nabe || [{}, {}], netze });
  }
  return teile;
}

const fertig = new Map(), laeuft = new Map(), fehler = new Map();      // Modell -> Teile | Promise | Zeitpunkt des Fehlschlags
const PAUSE_MS = 20000;
const VERSUCHE = 3, versuche = new Map();                              // danach erst wieder beim Autowechsel, im Menü oder wenn das Netz zurückkommt
const wartend = new Map();                                             // Auto, Autobild oder Menü -> { key, f }: nachholen, sobald die Teile da sind
const nachholen = (key) => { for (const [wer, w] of [...wartend]) if (!key || w.key === key) { wartend.delete(wer); w.f(); } };
/** f aufrufen, wenn sich das Laden wieder lohnt oder die Teile da sind (je Empfänger nur der letzte Auftrag) */
export function spaeter(wer, key, f) {
  for (const a of [...wartend.keys()]) if (a.disposed) wartend.delete(a);
  if (!wer.disposed) wartend.set(wer, { key, f });
}
if (typeof window !== 'undefined') window.addEventListener('online', () => { fehler.clear(); versuche.clear(); nachholen(null); });
/** Teiledatei eines Modells laden (einmal). true = da, false = gerade nicht erreichbar (das Auto bleibt in Serie) */
export function ladeTeile(key) {
  if (fertig.has(key)) return Promise.resolve(true);
  if (!Object.hasOwn(TUNING, key) || Date.now() - (fehler.get(key) ?? -PAUSE_MS) < PAUSE_MS) return Promise.resolve(false);
  if (!laeuft.has(key)) laeuft.set(key, fetch(`models/tuning/${key}.glb?v=${TUNING_V}`)
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
    .then((b) => { fertig.set(key, liesTeile(b)); setTimeout(() => nachholen(key)); return true; })
    .catch((e) => {
      console.warn(`Tuningteile ${key} nicht geladen, Serienzustand`, e); fehler.set(key, Date.now());
      // Aussetzer ohne Netzverlust (kein online-Ereignis): von selbst noch ein paar Mal versuchen, solange jemand wartet
      const n = (versuche.get(key) || 0) + 1; versuche.set(key, n);
      if (n <= VERSUCHE) setTimeout(() => { if (!fertig.has(key) && [...wartend.values()].some((w) => w.key === key)) ladeTeile(key); }, PAUSE_MS + 100);
      return false;
    })
    .finally(() => laeuft.delete(key)));
  return laeuft.get(key);
}
const fehlt = (key, plan) => !fertig.has(key) && plan.some((t) => ausDatei(key, t.p));
/** Ist für dieses Aussehen nichts mehr zu laden? (auch true, wenn das Laden gerade fehlgeschlagen ist) */
export const kitBereit = (key, kit) => !fehlt(key, kitPlan(key, kit)) || fehler.has(key);
/** Teiledatei fürs Menü: 'da' | 'laedt' | 'fehlt' (nicht erreichbar) */
export const kitStatus = (key) => (fertig.has(key) || !Object.hasOwn(TUNING, key) ? 'da' : fehler.has(key) ? 'fehlt' : 'laedt');
/** lädt nur, wenn das Auto wirklich Teile trägt; true = Aussehen vollständig */
export const kitLaden = (key, kit) => (fehlt(key, kitPlan(key, kit)) ? ladeTeile(key) : Promise.resolve(true));

const altCache = new Map();
/** Daten eines geplanten Teils */
function teilDaten(key, t) {
  if (ausDatei(key, t.p)) return fertig.get(key).get(`${t.p}_${t.v}`) || null;
  const id = `${key}:${t.p}`;
  if (!altCache.has(id)) {
    const g = altGeo(key, t.p);
    altCache.set(id, { weg: {}, rad: null, nabe: [{}, {}], netze: { wahl: mitUV(g.attributes.position.array, g.attributes.normal.array, g.index.array) } });
  }
  return altCache.get(id);
}

// ---------------------------------------------------------------- Oberflächen (für alle Autos gemeinsam)
const ORDNUNG = ['lack', 'glanz', 'matt', 'carbon'];
let stoffe = null;
/** feines Köpergewebe (2 über 2), 4 × 4 Fäden je Kachel. Kleiner Kontrast und Mipmaps: aus der Ferne eine ruhige dunkle Fläche */
function gewebe() {
  const S = 128, F = S / 4, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), b = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = Math.floor(x / F), j = Math.floor(y / F), kette = (i + j) % 4 < 2, q = ((kette ? x : y) % F) / F;      // Lage quer zum Faden
    const faser = Math.sin((kette ? x : y) * 2.4) * 2.5, w = (kette ? 40 : 21) * (0.62 + 0.38 * Math.sin(Math.PI * q)) + faser, o = (y * S + x) * 4;
    b.data[o] = w; b.data[o + 1] = w * 1.02; b.data[o + 2] = w * 1.07; b.data[o + 3] = 255;
  }
  g.putImageData(b, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function stoff(f) {
  if (!stoffe) {
    const D = { shadowSide: THREE.DoubleSide };
    stoffe = {
      glanz: new THREE.MeshPhysicalMaterial({ color: 0x08090a, roughness: 0.3, metalness: 0, clearcoat: 0.75, clearcoatRoughness: 0.03, ...D }),
      matt: new THREE.MeshPhysicalMaterial({ color: 0x0b0c0e, roughness: 0.78, metalness: 0, specularIntensity: 0.28, ...D }),      // wenig Glanz: sonst färbt die tiefe Sonne flache Flächen braun
      carbon: new THREE.MeshPhysicalMaterial({ map: gewebe(), roughness: 0.42, metalness: 0.15, clearcoat: 0.55, clearcoatRoughness: 0.08, ...D }),
    };
  }
  return stoffe[f];
}

// ---------------------------------------------------------------- Geometrien
const netzCache = new Map(), NETZE_MAX = 32;
/** Netze zu einer Geometrie verbinden (zwischengespeichert, die ältesten fallen weg) */
function verbinde(id, l) {
  let g = netzCache.get(id);
  if (g) { netzCache.delete(id); netzCache.set(id, g); return g; }
  const n = l.reduce((a, q) => a + q.pos.length / 3, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new (n > 65535 ? Uint32Array : Uint16Array)(l.reduce((a, q) => a + q.idx.length, 0));
  let o = 0, k = 0;
  for (const q of l) { pos.set(q.pos, o * 3); nor.set(q.nor, o * 3); uv.set(q.uv, o * 2); for (const i of q.idx) idx[k++] = i + o; o += q.pos.length / 3; }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  netzCache.set(id, g);
  if (netzCache.size > NETZE_MAX) { const [a, b] = netzCache.entries().next().value; netzCache.delete(a); b.dispose(); }      // steht sie noch irgendwo, lädt die Grafikkarte sie einfach neu
  return g;
}

const RAD = /^(tire|rim|disc|caliper)$|_logo$/;              // Radteile wie in lenkung.js
const ableitung = new WeakMap();
/** Seriengeometrie ohne die Dreiecke in weg und/oder mit nach außen gesetzten Rädern. Die Vorlage bleibt unberührt, alle übrigen Daten sind geteilt.
 *  weg: [[erstes Dreieck, Anzahl], …] · rad: null oder { m: [vorn, hinten], nur: null (alles) | [Bereiche vorn, Bereiche hinten] } */
function ableiten(geo, weg, rad) {
  if (!ableitung.has(geo)) ableitung.set(geo, new Map());
  const lager = ableitung.get(geo), id = JSON.stringify([weg, rad]);
  if (lager.has(id)) return lager.get(id);
  const P = geo.attributes.position, I = geo.index ? geo.index.array : null, n = I ? I.length : P.count, g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
  if (weg.length) {
    const aus = new Uint8Array(n / 3); for (const [a, z] of weg) aus.fill(1, a, a + z);
    const N = new (P.count > 65535 ? Uint32Array : Uint16Array)(aus.reduce((s, x) => s - x * 3, n)); let k = 0;
    for (let i = 0; i < n; i++) if (!aus[(i / 3) | 0]) N[k++] = I ? I[i] : i;
    g.setIndex(new THREE.BufferAttribute(N, 1));
  } else g.setIndex(geo.index);
  if (rad) {
    const p = P.clone(), dran = new Uint8Array(P.count); let xm = 0;
    for (let i = 0; i < P.count; i++) xm = Math.max(xm, Math.abs(P.getX(i)));
    if (rad.nur) rad.nur.forEach((l) => { for (const [a, z] of l) for (let i = a * 3; i < (a + z) * 3; i++) dran[I ? I[i] : i] = 1; }); else dran.fill(1);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i); if (dran[i] && Math.abs(x) > xm * 0.45) p.setX(i, x + Math.sign(x) * rad.m[P.getZ(i) < 0 ? 0 : 1]); }
    g.setAttribute('position', p);
  } else { if (geo.boundingBox) g.boundingBox = geo.boundingBox.clone(); if (geo.boundingSphere) g.boundingSphere = geo.boundingSphere.clone(); }
  lager.set(id, g);
  return g;
}
const flaechen = new Map();
/** Fläche für Sticker: Lack ohne ausgeblendete Teile, dazu Haube und Radläufe */
function stickerFlaeche(id, lack, netze) {
  if (!flaechen.has(id)) {
    const P = lack.attributes.position, I = lack.index ? lack.index.array : Uint32Array.from({ length: P.count }, (_, i) => i), g = new THREE.BufferGeometry();
    const n = P.count + netze.reduce((a, q) => a + q.pos.length / 3, 0), pos = new Float32Array(n * 3), idx = new Uint32Array(I.length + netze.reduce((a, q) => a + q.idx.length, 0));
    pos.set(P.array.subarray(0, P.count * 3)); idx.set(I); let o = P.count, k = I.length;
    for (const q of netze) { pos.set(q.pos, o * 3); for (const i of q.idx) idx[k++] = i + o; o += q.pos.length / 3; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    if (flaechen.size > 3) flaechen.delete(flaechen.keys().next().value);
    flaechen.set(id, g);
  }
  return flaechen.get(id);
}

// ---------------------------------------------------------------- An- und Abbauen
const Z = new WeakMap();                                     // Auto -> { kit, sig, serie: Bauteil -> Originalgeometrie, lippe }
/** Bodykit an ein gebautes Auto (Garage, Profil, Startbild, Rennen, Ergebnis). kit = { on, v, m }.
 *  danach(): die Fläche hat sich nachträglich geändert (Teile kamen erst jetzt an), z. B. Sticker neu auflegen */
export function setBodykit(car, kit, danach = null, spaet = false) {
  const key = car.type, plan = car.glb && key ? kitPlan(key, kit) : [];
  if (!plan.length && !Z.has(car)) { schild(car); return; }
  if (!Z.has(car)) Z.set(car, { kit, sig: '', serie: new Map(), lippe: [] });
  const z = Z.get(car), nochmal = () => { if (!car.disposed && z.kit === kit) setBodykit(car, kit, danach, true); };      // nur, wenn nicht inzwischen anders gewählt
  z.kit = kit;
  if (car.orig && z.sig !== signatur(plan)) { ladeTeile(key); car.nachReparatur = nochmal; return; }      // verbeultes Blech: erst nach der Reparatur umbauen
  if (fehlt(key, plan)) {
    baue(car, []);
    ladeTeile(key).then((ok) => {
      if (ok) nochmal(); else if (z.kit === kit) spaeter(car, key, nochmal);
    });
  } else {
    baue(car, plan);
    if (spaet && danach) danach();
  }
  schild(car);
}
/** Auto mit eigenen Materialien (Geist des Gegners im 1 gegen 1): fehlende Teile nie nachträglich anbauen, sie stünden undurchsichtig am
 *  durchsichtigen Auto. Stattdessen f aufrufen, sobald sie da sind (Auto neu bauen) */
export function kitErsetzen(car, kit, f) {
  const z = Z.get(car);
  if (z) z.kit = undefined;
  if (car.glb && fehlt(car.type, kitPlan(car.type, kit))) spaeter(car, car.type, f);
}
const signatur = (plan) => plan.map((t) => `${t.p}:${t.v}:${t.f}`).join();
function baue(car, plan) {
  const z = Z.get(car), sig = signatur(plan), key = car.type;
  if (z.sig === sig) { syncKitPaint(car); return; }
  // zurück auf Serie
  if (car.kitGroup) { car.body.remove(car.kitGroup); car.kitGroup = null; }
  for (const [k, g] of z.serie) car.meshes[k].geometry = g;
  z.serie.clear(); z.lippe = []; z.sig = sig; delete car.spur; delete car.kitFlaeche;
  if (!plan.length) return;
  const wo = modelReady(key).wo, weg = {}, nabe = {}, lage = {}, namen = {}, haut = []; let rad = null;
  /** Bereiche aus der Teiledatei (Material im Auto-GLB) auf die Bauteile des Spiels umrechnen */
  const bereiche = (ziel, liste) => { for (const [m, l] of Object.entries(liste || {})) if (wo[m]) for (const [a, n] of l) (ziel[wo[m][0]] ||= []).push([a + wo[m][1], n]); };
  for (const t of plan) {
    const d = teilDaten(key, t);
    if (!d) continue;
    bereiche(weg, d.weg);
    if (d.rad) { rad = d.rad; d.nabe.forEach((l, i) => { const q = {}; bereiche(q, l); for (const [k, b] of Object.entries(q)) (nabe[k] ||= [[], []])[i].push(...b); }); }
    for (const [platz, netz] of Object.entries(d.netze)) {
      const f = platz === 'wahl' ? t.f : platz === 'lack' ? 'lack' : 'matt';
      (lage[f] ||= []).push(netz); (namen[f] ||= []).push(`${t.p}_${t.v}.${platz}`);
    }
    if (t.p === 'lip') z.lippe = Object.values(d.netze);
    if (t.p === 'hood' || t.p === 'wide') haut.push([`${t.p}_${t.v}`, Object.values(d.netze)]);
  }
  const tausche = (k, g) => { const m = car.meshes[k]; z.serie.set(k, m.geometry); m.geometry = g; };
  for (const [k, m] of Object.entries(car.meshes)) {
    // bewegliche Räder (lenkung.js) setzt das Skelett nach außen, feste eine abgeleitete Geometrie
    const r = rad && !m.isSkinnedMesh && (RAD.test(k) || nabe[k]) ? { m: rad, nur: RAD.test(k) ? null : nabe[k] } : null;
    if (weg[k] || r) tausche(k, ableiten(m.geometry, weg[k] || [], r));
  }
  if (rad) car.spur = rad;
  if (haut.length) {
    const lack = car.meshes.paint.geometry, id = `${key}|${JSON.stringify(weg.paint || 0)}|${haut.map((h) => h[0]).join()}`;
    car.kitFlaeche = () => stickerFlaeche(id, lack, haut.flatMap((h) => h[1]));
  }
  const grp = new THREE.Group();
  grp.name = 'bodykit';
  for (const f of ORDNUNG) if (lage[f]) {
    const m = new THREE.Mesh(verbinde(`${key}|${namen[f].join()}`, lage[f]), f === 'lack' ? car.meshes.paint.material : stoff(f));
    m.castShadow = true; m.userData.kitPart = f;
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
  for (const m of car.kitGroup.children) if (m.userData.kitPart === 'lack') m.material = car.meshes.paint.material;
}

function schild(car) { if (car.plate) { car.schildFrei = schildFrei; schildFrei(car); } }
/** Vorderes Kennzeichen über die Frontlippe setzen, wenn sie es sonst verdeckt (bei tief sitzenden Schildern); ohne Lippe Serienlage */
function schildFrei(car) {
  const s = car.plate.front;
  if (!s) return;
  const g = s.group, serie = g.userData.serie || (g.userData.serie = { y: g.userData.baseY ?? g.position.y, z: g.position.z });
  const lippe = (car.kitGroup && Z.get(car)?.lippe) || [];
  const w = s.mesh.scale.x / 2, h = s.mesh.scale.y / 2;
  let dy = 0, z = serie.z;
  if (lippe.length) {
    let oben = -1;
    for (const { pos: p } of lippe) for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]) < w + 0.03 && p[i + 2] < serie.z + 0.03) oben = Math.max(oben, p[i + 1]);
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
