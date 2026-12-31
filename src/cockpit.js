// Ego-Perspektive: Fahrer-Kamera, Innenraum, lebende Anzeigen. Die Fahrphysik, Punkte und Regeln kennen dieses Modul nicht –
// es liest nur den Spielstand und stellt die vorhandene Kamera (chase.cam) an einen anderen Ort.
//
// Zeichnen in drei Schritten in dasselbe Bild:
//   1. Innenraum mit eigener Nahgrenze, im vordersten Fünfzigstel des Tiefenbereichs
//   2. Welt wie immer. Was hinter Armaturenbrett, Lenkrad und Dach liegt, verwirft die Grafikkarte vor dem Rechnen
//   3. Frontscheibe (Spiegelung, Regen, Risse)
// Die Welt behält ihre Nahgrenze von 0,3 m: ihre Tiefenwerte beginnen damit erst hinter denen des Innenraums.
import * as THREE from 'three';
import { cockpitVon, hatCockpit, COCKPIT_V } from './cockpitdaten.js?v=20261231012229';
import { innenUniforms, innenMaterial, zifferblatt, tafelStellen, anzeigeMaterial, bandMaterial, spiegelMaterial, scheibenMaterial, SPIEGEL_AUTOS } from './cockpitmat.js?v=20261231012229';
import { Antrieb } from './antrieb.js?v=20261231012229';
import { motorprofil } from './motorprofile.js?v=20261231012229';

const G = Math.PI / 180, klemme = (v, a, b) => Math.max(a, Math.min(b, v)), weich = (a, b, x) => { const t = klemme((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const VORNE = 0.02;              // Anteil des Tiefenbereichs für den Innenraum
const FLUG = 0.55;               // Sekunden für den Wechsel zwischen den Kameras
const HORIZONT = 0.37;           // Lage des Horizonts von oben (Anteil der Bildhöhe)
const BREIT = 52, BREIT_MAX = 60;// waagerechtes Sichtfeld in Grad: Ruhe, Höchsttempo (mit Nitro)
const NICHT_HAUBE = new Set(['tire', 'rim', 'disc', 'caliper', 'glass', 'innen']);

const TYP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, ANZ = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
/** GLB des Generators lesen: { name: {geo, ort, dreh}, auf: Aufhängepunkt der Anhänger }. Zahlen liegen gepackt vor (int16, Wert = roh · m + o) */
function lies(buf) {
  const dv = new DataView(buf), jl = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, jl))), b0 = 20 + jl + 8, aus = {}; aus.auf = (j.scenes[0].extras || {}).auf;
  const attr = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = TYP[a.componentType], n = ANZ[a.type], o = b0 + (v.byteOffset || 0) + (a.byteOffset || 0), s = v.byteStride || 0, B = T.BYTES_PER_ELEMENT;
    const p = a.extras; if (p && p.m) { const r = new T(buf, o, a.count * n), z = new Float32Array(a.count * n); for (let q = 0; q < z.length; q++) z[q] = r[q] * p.m[q % n] + p.o[q % n]; return new THREE.BufferAttribute(z, n); }
    if (!s || s === n * B) return new THREE.BufferAttribute(new T(buf.slice(o, o + a.count * n * B)), n, !!a.normalized);
    const z = new T(a.count * n), src = new T(buf.slice(o, o + (a.count - 1) * s + n * B)), k = s / B; for (let q = 0; q < a.count; q++) for (let c = 0; c < n; c++) z[q * n + c] = src[q * k + c];
    return new THREE.BufferAttribute(z, n, !!a.normalized);
  };
  for (const n of j.nodes) {
    if (n.mesh === undefined) continue;
    const p = j.meshes[n.mesh].primitives[0], A = p.attributes, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', attr(A.POSITION)); if (A.NORMAL !== undefined) geo.setAttribute('normal', attr(A.NORMAL)); if (A.TEXCOORD_0 !== undefined) geo.setAttribute('uv', attr(A.TEXCOORD_0));
    if (A.COLOR_0 !== undefined) { geo.setAttribute('daten', attr(A.COLOR_0)); geo.setAttribute('uvm', geo.attributes.uv); }
    if (p.indices !== undefined) geo.setIndex(attr(p.indices));
    aus[n.name] = { geo, ort: n.translation || [0, 0, 0], dreh: n.rotation || [0, 0, 0, 1] };
  }
  return aus;
}
/** Musterlagen (eine Spalte aus acht Bildern) als Texturstapel: ein Zugriff, alle Oberflächen */
async function ladeMuster(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('Muster fehlt');
  const bild = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), n = bild.width, lagen = Math.round(bild.height / n), c = document.createElement('canvas'); c.width = n; c.height = bild.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bild, 0, 0); bild.close();
  const t = new THREE.DataArrayTexture(new Uint8Array(x.getImageData(0, 0, n, n * lagen).data.buffer), n, n, lagen);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}
/** Lage 7 des Musterstapels ist das Emblem auf der Lenkradnabe: je Marke ein kleines Bild */
async function ladeEmblem(marke) {
  const r = await fetch(`models/cockpit/emblem/${marke}.png?v=${COCKPIT_V}`); if (!r.ok) throw new Error('Emblem fehlt');
  const bild = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none' }), n = bild.width, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(bild, 0, 0); bild.close();
  return x.getImageData(0, 0, n, n).data;
}

const DUNKEL = new THREE.MeshBasicMaterial({ name: 'cockpitDunkel', color: '#060607', fog: false, side: THREE.DoubleSide });
/**
 * Dunkle Fläche knapp unter der Haube: schließt Lufteinlässe ohne Boden und den Spalt zwischen Haube und Brett, sonst schaut dort die Straße durch.
 * netze: [{ P, idx }] der sichtbaren Haubenteile, hinten: bis zu diesem z reicht sie unter das Brett.
 */
export function unterlage(netze, hinten, tief = 0.045) {
  const NX = 44, NZ = 40, X0 = -1.1, BX = 2.2; let z0 = Infinity, z1 = -Infinity;
  for (const { P, idx } of netze) for (const i of idx) { const z = P.getZ(i); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  if (!(z1 > z0)) return null;
  const H = new Float32Array(NX * NZ).fill(-1), dx = BX / (NX - 1), dz = (z1 - z0) / (NZ - 1);
  for (const { P, idx } of netze) for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]], ax = (P.getX(a) - X0) / dx, bx = (P.getX(b) - X0) / dx, cx = (P.getX(c) - X0) / dx, az = (P.getZ(a) - z0) / dz, bz = (P.getZ(b) - z0) / dz, cz = (P.getZ(c) - z0) / dz, D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
    if (Math.abs(D) < 1e-9) continue;
    for (let m = Math.max(0, Math.ceil(Math.min(az, bz, cz))); m <= Math.min(NZ - 1, Math.max(az, bz, cz)); m++) for (let n = Math.max(0, Math.ceil(Math.min(ax, bx, cx))); n <= Math.min(NX - 1, Math.max(ax, bx, cx)); n++) {
      const u = ((bz - cz) * (n - cx) + (cx - bx) * (m - cz)) / D, v = ((cz - az) * (n - cx) + (ax - cx) * (m - cz)) / D, w = 1 - u - v; if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const y = u * P.getY(a) + v * P.getY(b) + w * P.getY(c), k = m * NX + n; if (y > H[k]) H[k] = y;
    }
  }
  const ort = [], ind = []; let vor = null;                      // je Zeile von der linken bis zur rechten Kante, Lücken dazwischen gerade überbrückt
  const zeile = (y, z) => { const s = ort.length / 3; for (let n = 0; n < NX; n++) ort.push(X0 + n * dx, y[n] < 0 ? 0 : y[n] - tief, z); if (vor) for (let n = 0; n < NX - 1; n++) if (y[n] >= 0 && y[n + 1] >= 0 && vor.y[n] >= 0 && vor.y[n + 1] >= 0) { const p = vor.s + n, q = s + n; ind.push(p, q, p + 1, p + 1, q, q + 1); } vor = { y, s }; };
  let letzte = null;
  for (let m = 0; m < NZ; m++) {
    const y = H.slice(m * NX, m * NX + NX); let l = -1; for (let n = 0; n < NX; n++) if (y[n] >= 0) { if (l >= 0) for (let k = l + 1; k < n; k++) y[k] = y[l] + (y[n] - y[l]) * (k - l) / (n - l); l = n; }
    if (l >= 0) { zeile(y, z0 + m * dz); if (!letzte || m < NZ - 1) letzte = y; }
  }
  if (letzte && hinten > z1) zeile(letzte, hinten);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(ort, 3)); g.setIndex(ind); return g;
}

export class Cockpit {
  /** alles nur lesend: { renderer, scene, stage, chase, player, traffic, police, world, weather, land, state, sound, score, save, fahrzeug: () => key } */
  constructor(o) {
    Object.defineProperties(this, Object.getOwnPropertyDescriptors(o));      // Getter bleiben Getter: main.js legt den Spielzustand erst nach diesem Modul an
    this.szene = new THREE.Scene(); this.glas = new THREE.Scene(); this.szene.matrixWorldAutoUpdate = this.glas.matrixWorldAutoUpdate = true;
    this.kabine = new THREE.Group(); this.kabineGlas = new THREE.Group(); this.szene.add(this.kabine); this.glas.add(this.kabineGlas);
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.04, 9);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x808080, 1); this.sonne = new THREE.DirectionalLight(0xffffff, 1); this.szene.add(this.hemi, this.sonne, this.sonne.target);
    this.weltHemi = this.scene.children.find((l) => l.isHemisphereLight);
    this.wunsch = false; this.k = 0; this.bereit = false; this.form = ''; this.auto = null; this.fehler = '';
    this.kopf = { x: 0, z: 0, roll: 0, nick: 0, gier: 0, fov: 0 }; this.lenk = 0; this.lenkV = 0; this.vAlt = 0; this.a = 0; this.t = 0; this.stoss = 0; this.riss = 0; this.crashT = 0;
    this.gefahr = [0, 0]; this.da = [0, 0]; this.dunkel = 0; this.pendel = { x: 0, vx: 0, z: 0, vz: 0 }; this.wischT = 9; this.spur = []; this.neben = new Set(); this.lauf = 0; this.anlass = 9;
    this.S = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.p = new THREE.Vector3(); this.m = new THREE.Matrix4(); this.weltAuge = new THREE.Vector3(); this.weltDreh = new THREE.Quaternion();
    this.modelle = new Map(); this.embleme = new Map();
  }

  /** Gibt es für das gewählte Auto ein Cockpit? (Knopf und Einstellung zeigen sich danach) */
  get gibtEs() { return this.an || (hatCockpit(this.player.car.type || this.formVon()) && !this.fehler); }      // im Cockpit bleibt der Weg zurück immer offen
  formVon() { return this.state.car ? this.state.car.shape : ''; }
  /** Ego-Perspektive zu sehen (auch während des Wechsels)? */
  get an() { return this.k > 0; }
  get voll() { return this.k > 0.5; }

  /** Auto gewechselt oder neu lackiert: Innenraum laden, Haube vom neuen Auto übernehmen */
  async setzeAuto() {
    const form = this.formVon(), D = cockpitVon(form); if (this.auto === this.player.car && this.form === form) return;
    this.auto = this.player.car; this.form = form;
    this.bereit = false; this.warm = this.warmOk = null; this.warmDa = false;      // sonst stiege man kurz in den Innenraum des vorigen Autos ein
    if (!D) return;
    try {
      let M = this.modelle.get(D.modell);
      if (!M) M = this.lade(D); this.modelle.delete(D.modell); this.modelle.set(D.modell, M);      // zuletzt benutzt steht hinten
      M = await M; if (this.form !== form) return;
      this.zeige(M, D); this.haube(D); this.bereit = true; this.fehler = ''; this.raeumeAuf();
    } catch (e) { this.modelle.delete(D.modell); if (this.form !== form) return; this.bereit = false; this.fehler = String(e && e.message || e); this.nochmal = 15; }          // nach 15 s im Startbildschirm neu versuchen
  }
  /** nur das jetzige und das vorige Auto behalten: beim Blättern durch die Garage kämen sonst über 200 MB zusammen */
  raeumeAuf() {
    for (const [name, M] of [...this.modelle].slice(0, -2)) {
      this.modelle.delete(name);
      Promise.resolve(M).then((m) => { if (m === this.M) return; const t = m.anzeige.material.uniforms.t.value; if (t) t.dispose(); for (const g of [m.gr, m.glas]) g.traverse((o) => { if (!o.isMesh) return; o.material.dispose(); if (!Object.values(m.anh).includes(o)) o.geometry.dispose(); }); }).catch(() => {});
    }
  }
  async lade(D) {
    this.muster ||= ladeMuster(`models/cockpit/detail.png?v=${COCKPIT_V}`).catch((e) => { this.muster = null; throw e; });
    this.anhModell ||= fetch(`models/cockpit/anhaenger.glb?v=${COCKPIT_V}`).then((r) => { if (!r.ok) throw new Error('Anhänger fehlen'); return r.arrayBuffer(); }).then(lies).catch((e) => { this.anhModell = null; throw e; });
    const [r, detail, anh, emblem] = await Promise.all([fetch(`models/cockpit/${D.modell}.glb?v=${COCKPIT_V}`), this.muster, this.anhModell, this.embleme.get(D.marke) || ladeEmblem(D.marke)]); if (!r.ok) throw new Error('Cockpit fehlt'); this.embleme.set(D.marke, emblem);
    const K = lies(await r.arrayBuffer()); for (const [n, k] of Object.entries(anh)) if (/_[ABC]$/.test(n)) K[n] = { ...k, ort: K.auf }; if (document.fonts && document.fonts.load) await Promise.all([document.fonts.load('700 58px "Barlow Condensed"'), document.fonts.load('600 30px "Barlow Condensed"')]).catch(() => {});
    const u = innenUniforms(detail), gr = new THREE.Group(), glas = new THREE.Group(), M = { K, u, gr, glas };
    const netz = (n, mat) => { const k = K[n]; if (!k) return null; const g = new THREE.Group(), m = new THREE.Mesh(k.geo, mat); g.position.fromArray(k.ort); g.quaternion.fromArray(k.dreh); m.frustumCulled = false; g.add(m); g.name = n; (n === 'Scheibe' ? glas : gr).add(g); return m; };
    const innen = () => innenMaterial(u);
    M.innen = netz('Innen', innen()); M.rad = netz('Lenkrad', innen());
    M.anzeige = netz('Anzeige', anzeigeMaterial(null)); M.band = netz('Band', bandMaterial()); M.spiegel = netz('Spiegelglas', spiegelMaterial()); M.scheibe = netz('Scheibe', scheibenMaterial());
    M.anh = {}; for (const n of Object.keys(K)) if (/_[ABC]$/.test(n)) { const m = netz(n, innen()); if (m) { M.anh[n.slice(-1)] = m; m.visible = false; } }
    M.innen.renderOrder = 2; M.rad.renderOrder = 0;            // vorn zuerst: das Lenkrad verdeckt viel
    return M;
  }
  zeige(M, D) {
    this.M = M; this.D = D; this.kabine.clear(); this.kabineGlas.clear(); this.kabine.add(M.gr); this.kabineGlas.add(M.glas);
    const u = M.u, c = this.state.car || {}, tx = u.uDetail.value, em = this.embleme.get(D.marke);
    if (em && this.emblem !== D.marke) { this.emblem = D.marke; tx.image.data.set(em, 7 * em.length); tx.needsUpdate = true; }
    D.tabelle.forEach((w, i) => { u.uFarbe.value[i].set(w[0]); u.uArt.value[i].set(w[1], w[2], w[3], w[4]); u.uMuster.value[i] = w[5]; });
    u.uScheibe.value.set(...D.scheibe); u.uBand.value.set(D.band[0], D.band[1], 0); u.uGlut.value.set(...D.glut);
    this.profil = motorprofil(c.key || this.form); this.antrieb = new Antrieb(this.profil);
    const vm = Math.ceil(((c.vmax || 250) + 25) / 20) * 20, vs = vm > 380 ? 60 : vm > 200 ? 40 : 20, dl = this.profil.limit || 7000, dm = Math.ceil((dl + 400) / 1000);
    this.vMax = vm; this.dMax = dm; this.dLimit = dl;
    const tex = zifferblatt({ vmax: vm, vschritt: vs, drehMax: dm, rot: Math.floor(dl / 250) * 0.25, ...D.uhr }), am = M.anzeige.material.uniforms; tafelStellen(am, D.uhr, Math.floor(dl / 250) * 0.25 / dm); if (am.t.value) am.t.value.dispose(); am.t.value = tex; am.farbe.value.set(D.uhr.farbe);
    this.anhaenger = null; for (const [n, m] of Object.entries(M.anh)) { m.visible = n === (this.save.settings.anhaenger || 'A'); if (m.visible) this.anhaenger = m; }
  }
  /** Motorhaube des echten Autos (Lack, Folie, Tuning): Dreiecke vor der Scheibe, die nach oben zeigen */
  haube(D) {
    if (this.vorn) { this.kabine.remove(this.vorn); this.vorn.traverse((m) => m.geometry && m.geometry.dispose()); }
    const gr = this.vorn = new THREE.Group(); gr.position.set(0, -D.haube.tiefer, D.haube.vor || 0); gr.renderOrder = 3; const netze = [];
    const A = this.auto, kit = A.kitGroup, lack = A.meshes.paint; this.vornVon = this.haubenStand();
    const teile = Object.entries(A.meshes).filter(([k, m]) => m && m.geometry && !NICHT_HAUBE.has(k)).map(([k, m]) => [k, m, m.position.y, 3]);
    if (kit) for (const m of kit.children) teile.push(['kit', m, kit.position.y + m.position.y, 3]);                                  // Tuninghaube
    if (lack) for (const m of A.stickerMeshes || []) teile.push(['aufkleber', m, lack.position.y + m.position.y, m.renderOrder]);     // Aufkleber hängen am Lack
    for (const [k, m, hoch, folge] of teile) {
      const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index, n = (I || P).count, idx = [];
      for (let i = 0; i < n; i += 3) {
        const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
        if ((P.getZ(a) + P.getZ(b) + P.getZ(c)) / 3 > D.haube.z || Math.max(P.getY(a), P.getY(b), P.getY(c)) > D.haube.y) continue;
        // hoch liegende Teile ganz nehmen: Böden (Netz „unten“) und steile Wände der Lufteinlässe, sonst sieht man durch die Haube auf die Straße
        const tief = Math.min(P.getY(a), P.getY(b), P.getY(c)); if (tief < 0.75 && (k === 'unten' || tief < 0.55 || (N && N.getY(a) + N.getY(b) + N.getY(c) < 0.45))) continue;
        idx.push(a, b, c);
      }
      if (idx.length < (k === 'aufkleber' ? 3 : 9)) continue;
      const h = new THREE.BufferGeometry(); for (const [n2, a] of Object.entries(g.attributes)) h.setAttribute(n2, a); h.setIndex(idx); h.groups = [];
      const me = new THREE.Mesh(h, k === 'unten' ? DUNKEL : Array.isArray(m.material) ? m.material[0] : m.material); me.position.set(m.position.x, hoch, m.position.z); if (k !== 'unten' && k !== 'aufkleber' && k !== 'kit') netze.push({ P, idx }); me.frustumCulled = false; me.renderOrder = folge; gr.add(me);
    }
    const u = unterlage(netze, -0.95 - (D.haube.vor || 0)); if (u) { const me = new THREE.Mesh(u, DUNKEL); me.name = 'unterlage'; me.position.y = -(A.lowerM || 0); me.frustumCulled = false; me.renderOrder = 3; gr.add(me); }      // tiefergelegt: Fläche geht mit
    this.kabine.add(gr);
  }
  /** woran man merkt, dass die Haube neu gebaut werden muss, obwohl das Auto dasselbe ist (Bodykit nachgeladen, Tieferlegung, Aufkleber, Lack) */
  haubenStand() { const a = this.auto, p = a.meshes.paint; return [a.kitGroup, a.lowerM || 0, a.stickerMeshes, p && p.geometry, p && p.material]; }

  /**
   * Programme und Texturen vorab, damit der erste Wechsel nicht hängt: erst im Hintergrund übersetzen lassen, dann im Startbildschirm
   * einmal wirklich zeichnen (Handys bereiten manches erst dabei vor). Das normale Bild wird gleich danach darübergezeichnet.
   */
  vorwaermen() {
    if (!this.bereit || this.warm === this.auto) return; this.warm = this.auto; this.warmDa = false; const auto = this.auto, R = this.renderer;
    this.bewege(0, 0, false); this.anzeigen(0, 0, false); this.linse(this.cam, BREIT, 1, 0.04, 9);
    const fertig = () => { if (this.warm === auto) { this.warmDa = true; this.warmOk = auto; } };
    try { R.initTexture(this.M.anzeige.material.uniforms.t.value); R.initTexture(this.M.u.uDetail.value); Promise.all([R.compileAsync(this.szene, this.cam), R.compileAsync(this.glas, this.cam)]).then(fertig, fertig); } catch { fertig(); }
  }
  /** im Startbildschirm, vor dem normalen Bild: Innenraum einmal zeichnen */
  probebild() {
    this.warmDa = false; const k = this.k, d = this.drin; this.k = 1; this.drin = true; this.cam.position.copy(this.weltAuge); this.cam.quaternion.copy(this.weltDreh); this.cam.updateMatrixWorld();
    try { const R = this.renderer, a = R.autoClear; R.autoClear = true; R.render(this.szene, this.cam); R.autoClear = false; R.render(this.glas, this.cam); R.autoClear = a; } catch { /* egal */ }
    this.k = k; this.drin = d;
  }

  /** Knopf gedrückt, Innenraum noch nicht da: erst laden, dann einsteigen (update übernimmt, sobald bereit) */
  umschalten(an = !this.wunsch) { this.wunsch = !!an; return this.wunsch; }
  /** nach der Rettung: der Countdown zeigt gleich das Cockpit, nicht erst den Flug dorthin */
  sofort() { this.riss = 0; this.aufprall = null; if (this.wunsch && this.bereit && this.auto === this.player.car) this.k = 0.999; }
  /** Knopf gedrückt, Innenraum wird noch geladen */
  get laedt() { return this.wunsch && !this.k && !this.fehler && this.warmOk !== this.player.car; }
  start() { this.aufprall = null; this.riss = 0; this.crashT = 0; this.anlass = 0; this.spur.length = 0; this.neben.clear(); }

  /** Projektion mit angehobenem Horizont: Objektiv verschoben statt Kamera geneigt, senkrechte Kanten bleiben senkrecht */
  linse(c, breit, schub, nah, fern) {
    const seite = this.chase.aspect || c.aspect || 0.45; c.aspect = seite; c.near = nah; c.far = fern;
    c.fov = klemme(2 * Math.atan(Math.tan(breit * G / 2) / seite) / G, 48, 100); c.updateProjectionMatrix();
    c.projectionMatrix.elements[9] = this.versatz = -(1 - 2 * HORIZONT) * schub; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  }

  /** nach chase.update()/updateCrash(): Kamera und Anzeigen stellen. real: echte Sekunden */
  update(real, frac) {
    // Innenraum erst laden, wenn er gebraucht wird oder der Startbildschirm eine Weile ruhig steht: der Spielstart bleibt so schnell wie bisher
    if (this.state.mode === 'idle') this.ruheT = (this.ruheT || 0) + real;
    if (this.fehler && this.state.mode === 'idle' && (this.nochmal -= real) < 0) { this.fehler = ''; this.auto = null; }
    if (this.auto !== this.player.car && this.wunsch) this.setzeAuto();
    if (this.bereit && !this.k && this.auto === this.player.car && this.haubenStand().some((x, i) => x !== this.vornVon[i])) { this.haube(this.D); this.warm = null; }
    if (this.bereit && this.warm !== this.auto) this.vorwaermen(); else if (this.warmDa && this.state.mode === 'idle') this.probebild();
    const st = this.state, run = st.mode === 'run', crash = st.mode === 'crash', ruhig = this.chase.calm;
    if (crash) this.crashT += real; else if (run) this.crashT = 0;
    const soll = this.wunsch && this.bereit && this.warmOk === this.auto && this.auto === this.player.car && !this.gesperrt && (run || (crash && this.crashT < 0.62)) ? 1 : 0, vor = this.k;
    this.k = ruhig || (crash && !soll) ? soll : klemme(this.k + Math.sign(soll - this.k) * real / FLUG, 0, 1);
    if (this.klasse !== this.k > 0.5) this.stage.classList.toggle('cockpit', this.klasse = this.k > 0.5);
    this.chase.cam.userData.cockpit = this.k > 0;
    if (!this.k) { if (this.ab) this.ab.gilt = false; if (vor) { this.aussen(true); this.spur.length = 0; this.neben.clear(); } return; }
    this.t += real; this.bewege(real, frac, crash); this.anzeigen(real, frac, crash);
    // Übergang: im Bogen über das Heck in den Fahrersitz
    const c = this.chase.cam, e = weich(0, 1, this.k);
    if (e < 1) {
      // Pause (real = 0): die Verfolgerkamera steht still und wurde nicht neu gestellt, also vom gemerkten Ausgangspunkt rechnen, sonst wandert das Bild weiter
      const A = this.ab || (this.ab = { p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 0, gilt: false });
      if (real > 0 || !A.gilt) { A.p.copy(c.position); A.q.copy(c.quaternion); A.f = 2 * Math.atan(Math.tan(c.fov * G / 2) * c.aspect) / G; A.gilt = true; }
      this.p.copy(A.p); this.q.copy(A.q); const f0 = A.f, b = Math.sin(Math.PI * e);
      c.position.lerpVectors(this.p, this.weltAuge, e); c.position.y -= 0.55 * b; c.quaternion.slerpQuaternions(this.q, this.weltDreh, weich(0, 0.9, e)); this.linse(c, f0 + (this.breit - f0) * e, e, 0.3, 600);
    } else { c.position.copy(this.weltAuge); c.quaternion.copy(this.weltDreh); this.linse(c, this.breit, 1, 0.3, 600); }
    c.updateMatrixWorld();
    this.drin = c.position.z < 0.7; this.aussen(!this.drin);
    this.cam.position.copy(c.position); this.cam.quaternion.copy(c.quaternion); this.cam.fov = c.fov; this.cam.aspect = c.aspect; this.cam.updateProjectionMatrix(); this.cam.projectionMatrix.elements[9] = c.projectionMatrix.elements[9]; this.cam.projectionMatrixInverse.copy(this.cam.projectionMatrix).invert(); this.cam.updateMatrixWorld();
  }

  /** eigenes Auto von außen zeigen oder nicht. Nur die Teile, nie die Gruppe: an ihr hängt das Licht der Unterbodenbeleuchtung,
   *  und eine andere Zahl an Lichtern ließe alle Materialien neu übersetzen */
  aussen(an) {
    const car = this.player.car;
    if (!an) { if (this.weg && this.weg.car === car) { for (const m of this.weg.l) m.visible = false; return; } this.aussen(true); const l = []; car.body.traverse((m) => { if (m.isMesh && m.visible) { l.push(m); m.visible = false; } }); this.weg = { car, l }; return; }
    if (this.weg) { for (const m of this.weg.l) m.visible = true; this.weg = null; }
  }

  bewege(dt, frac, crash) {
    const P = this.player, D = this.D, K = this.kopf, r = this.chase.ruhe, st = this.state, v = st.speed;
    const a = dt > 0 ? (v - this.vAlt) / dt : 0; this.vAlt = v; this.a += ((Math.abs(a) < 70 ? a : 0) - this.a) * (1 - Math.exp(-5 * dt));
    const q = 1 - Math.exp(-8 * dt), l = 1 - Math.exp(-3.5 * dt);
    // Kopf: gibt Quer- und Längskräften wenige Zentimeter nach. Kein Wippen im Takt, das macht auf Dauer müde
    K.x += (klemme(-P.ax * 0.0009, -0.024, 0.024) * r - K.x) * q; K.z += (klemme(this.a * 0.0022, -0.014, 0.022) * r - K.z) * l; K.nick += (klemme(this.a * 0.05, -0.7, 0.5) * r - K.nick) * l;
    K.roll += (klemme(P.ax * 0.045, -1.6, 1.6) * r - K.roll) * q; K.gier += (klemme(-P.vx * 0.16, -1.8, 1.8) * (this.chase.calm ? 0 : 1) - K.gier) * l;      // Blick geht leicht in die Lücke
    this.stoss = Math.max(0, this.stoss - dt * 2.6); const tr = this.chase.trauma, s = (tr * tr * 1.0 + Math.min(this.stoss * this.stoss * 0.22, 0.2)) * r, sk = (tr * tr + this.stoss * this.stoss * 0.75) * r, n = (f, o) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 2.3 + o * 1.7) * 0.4;
    this.breit = BREIT + (this.chase.calm ? 2 : (BREIT_MAX - BREIT) * klemme(frac / 1.35, 0, 1));
    // Nitro: kurzer Schlag beim Zünden, dann ruhig
    const nit = st.nitroT > 0; if (nit && !this.nitAn) this.schub = 1; this.nitAn = nit; this.schub = (this.schub || 0) * Math.exp(-dt / 0.38); if (this.schub < 0.004) this.schub = 0; this.schubW = (this.schubW || 0) + (this.schub - (this.schubW || 0)) * (1 - Math.exp(-dt / 0.05)); const zug = this.schubW * r; if (!this.chase.calm) this.breit += zug * 7;
    // Blickrichtung: folgt dem Wagen nur zum Teil (Schleudern bis 34° wäre sonst Übelkeit), der Horizont bleibt fast waagerecht
    const gw = P.car.group.rotation.y, gier = gw * 0.42;
    this.weltAuge.set(P.x + D.blick[0] * Math.cos(gw) + K.x + s * 0.05 * n(37, 0.3), D.blick[1] + s * 0.05 * n(41, 1.1), D.auge[2] - D.blick[0] * Math.sin(gw) + K.z + zug * 0.02);
    this.e.set((K.nick * 0.5 + s * 1.4 * n(33, 2.2)) * G, gier + (K.gier + s * 1.2 * n(29, 0.9)) * G, (K.roll * 0.45 + s * 1.6 * n(27, 2.0)) * G); this.weltDreh.setFromEuler(this.e);
    // Innenraum: relativ zum Auge. Was der Kopf mitmacht, sieht man am Armaturenbrett, nicht am Horizont
    const zitter = klemme((v * 3.6 - 170) / 200, 0, 1) * r, rel = klemme(gw - this.e.y, -8 * G, 8 * G), B = P.car.body.rotation.z;
    this.e.set((-K.nick * 0.9 + zug * 1.6 + zitter * 0.10 * n(71, 0.7) + sk * 1.1 * n(47, 0.1)) * G, this.e.y + rel, this.e.z + klemme(B * 0.55, -2.5 * G, 2.5 * G) - K.roll * 0.35 * G + (zitter * 0.09 * n(63, 1.3) + sk * 0.8 * n(52, 0.4)) * G); this.q.setFromEuler(this.e);
    this.p.set(D.auge[0] + K.x * 1.3, D.auge[1] + zitter * 0.0014 * n(83, 0.4) + sk * 0.012 * n(39, 0.8), D.auge[2] + K.z * 1.2).applyQuaternion(this.q);
    for (const g of [this.kabine, this.kabineGlas]) { g.quaternion.copy(this.q); g.position.copy(this.weltAuge).sub(this.p); }
    // Lenkrad: aus der Kraft, die der Finger gerade verlangt. So dreht es einen Wimpernschlag vor dem Auto, wie von Hand
    const T = P.tune || {}, k = T.stiffness || 60, ax = klemme(k * (P.targetX - P.x) - 2 * Math.sqrt(k) * P.vx, -55, 55), kv = P.car.raeder ? P.car.raeder.einschlag || 0 : 0;
    const ziel = crash ? this.lenk : -klemme(P.vx / 30 + ax / 62, -1, 1) * D.lenkung * (1 - 0.15 * klemme((v * 3.6 - 200) / 100, 0, 1)) * G + kv * 5 * weich(0.20, 0.30, Math.abs(gw)) + zitter * 0.35 * G * n(9, 1), w = 21;
    for (let i = 0; i < 3; i++) { const h = dt / 3; this.lenkV += (w * w * (ziel - this.lenk) - 1.7 * w * this.lenkV) * h; this.lenk += this.lenkV * h; }
    if (this.M.rad) { this.M.rad.rotation.z = this.lenk; imAuto(this.M.rad); }
    // Anhänger: echtes gedämpftes Pendel, angeregt von Quer- und Längsbeschleunigung
    const A = this.pendel, g0 = 9.81, L = 0.11, h = Math.min(dt, 0.05) / 4;
    for (let i = 0; i < 4; i++) { A.vx += (-(g0 / L) * Math.sin(A.x) - 1.5 * A.vx - klemme(P.ax, -40, 40) * 0.11 / L) * h; A.x = klemme(A.x + A.vx * h, -0.95, 0.95); A.vz += (-(g0 / L) * Math.sin(A.z) - 1.8 * A.vz + klemme(this.a, -25, 25) * 0.22 / L) * h; A.z = klemme(A.z + A.vz * h, -0.7, 0.7); }
    if (this.anhaenger) { this.anhaenger.rotation.set(A.z, 0, A.x); imAuto(this.anhaenger); }
  }

  /** Verkehr lesen: Abstand links/rechts, Lkw-Schatten, Spiegel */
  umfeld(dt) {
    const P = this.player, st = this.state, v = st.speed, hin = P.targetX - P.x; let L = 0, R = 0, dk = 0, daL = 0, daR = 0; const jetzt = new Set();
    for (const e of this.traffic.cars) {
      const vf = e.dir === -1 ? -e.speed : e.speed, rel = v - vf, dz = Math.abs(e.z), lang = (e.len + P.len) / 2, gap = Math.abs(e.x - P.x) - (e.wid + P.wid) / 2; if (dz > lang + 24) { this.merke(e, rel); continue; }
      // Stufe 1 „da ist jemand“ (schwacher Schein), Stufe 2 „gleich berührt ihr euch“ oder „du lenkst gerade hinein“ (Rot). Nur Stufe 2 warnt: sonst stünde das Licht ständig auf Rot
      const seite = e.x < P.x ? 0 : 1, da = weich(lang + 9, lang + 3, dz) * weich(3.4, 1.7, gap), drauf = da * weich(0.3, 0.8, seite ? hin : -hin) * weich(2.6, 1.6, gap), tief = Math.max(weich(lang + 3, lang + 0.5, dz) * weich(1.3, 0.45, gap), drauf);
      if (gap > -0.6) { if (seite) { R = Math.max(R, tief); daR = Math.max(daR, da); } else { L = Math.max(L, tief); daL = Math.max(daL, da); } }
      if (dz < lang) {
        jetzt.add(e); const lkw = !!(e.truck || e.car.type === 'truck');
        if (lkw) dk = Math.max(dk, weich(3.6, 1.0, gap) * weich(lang, lang - 3, dz));
        if (!this.neben.has(e) && gap < (lkw ? 2.4 : 0.9)) { const st2 = klemme(1.2 - gap / (lkw ? 2.4 : 1.0), 0.15, 1); this.stoss = Math.max(this.stoss, st2 * (lkw ? 1 : 0.7)); this.pendel.vx += (seite ? -1 : 1) * st2 * 2.2; if (lkw && this.sound.windstoss) this.sound.windstoss(seite ? 1 : -1, st2); if (gap < 0.5 && this.sound.klappern) this.sound.klappern(st2); }
      }
      this.merke(e, rel);
    }
    this.neben = jetzt; const f = 1 - Math.exp(-14 * dt), z = 1 - Math.exp(-6 * dt);
    this.gefahr[0] += (L - this.gefahr[0]) * (L > this.gefahr[0] ? f : z); this.gefahr[1] += (R - this.gefahr[1]) * (R > this.gefahr[1] ? f : z); this.dunkel += (dk - this.dunkel) * (1 - Math.exp(-9 * dt)); this.da[0] += (daL - this.da[0]) * z; this.da[1] += (daR - this.da[1]) * z;
  }
  /** Überholte leben im Spiegel weiter: das Spiel räumt sie nach 30 m ab, hier fahren sie mit ihrem letzten Tempo weiter */
  merke(e, rel) {
    if (e.z < 1 || e.dir === -1 && e.z < 1) return; let s = this.spur.find((q) => q.e === e && q.z <= e.z + 6);
    if (!s) { s = { e, farbe: this.farbeVon(e.car) }; this.spur.push(s); } s.x = e.x; s.z = e.z; s.rel = rel; s.b = e.wid; s.art = e.truck || e.car.type === 'truck' ? 2 : 1; s.frisch = true;
  }
  farbeVon(car) { const m = car.meshes && (car.meshes.paint || car.meshes.box || Object.values(car.meshes)[0]), k = m && (Array.isArray(m.material) ? m.material[0] : m.material); return k && k.color ? k.color.clone() : new THREE.Color(0x888888); }

  anzeigen(dt, frac, crash) {
    const M = this.M, st = this.state, P = this.player, u = M.u, W = this.weather, mood = W.mood, v = st.speed, kmh = v * 3.6, tun = W.tunnel || 0;
    if (dt > 0 && !crash) this.umfeld(dt);
    // ---- Licht: Sonne und Himmel der Welt, in Fahrzeugkoordinaten
    const so = this.world.sun, S = this.S.copy(so.position).sub(so.target.position).normalize(); this.sonne.position.copy(S); this.sonne.target.position.set(0, 0, 0); this.sonne.color.copy(so.color); this.sonne.intensity = so.intensity * 0.9;
    this.q.copy(this.kabine.quaternion).invert(); u.uSonne.value.copy(S).applyQuaternion(this.q);
    if (this.weltHemi) { this.hemi.color.copy(this.weltHemi.color); this.hemi.groundColor.copy(this.weltHemi.groundColor); this.hemi.intensity = this.weltHemi.intensity * 1.15 + 0.32; }
    this.szene.environment = this.scene.environment; this.szene.environmentIntensity = this.scene.environmentIntensity * 0.9;
    // wandernde Baumschatten: lange Wellen, bei hohem Tempo schwächer (nie schneller als etwa 3 Wechsel je Sekunde)
    u.uLaub.value.set(st.scroll % 27777, klemme((this.land.shade || 0) * 1.1, 0, 0.75) * klemme(1.35 - kmh / 420, 0.35, 1) * (this.chase.calm ? 0.4 : 1));
    const lampe = tun * 0.5 * (0.5 + 0.5 * Math.cos(st.scroll / 30 * 2 * Math.PI)); u.uHimmel.value = (1 - 0.62 * this.dunkel) * (1 - 0.70 * tun + 0.5 * lampe); u.uAuge.value = 5 - 3.2 * (mood.night || 0);
    // ---- Antrieb: Drehzahl und Gang aus dem Klangmotor, ohne Ton aus einer eigenen Rechnung
    let A = this.sound.motor && this.sound.ctx && this.sound.ctx.state === 'running' && this.sound.motor.antrieb;
    if (!A) { A = this.antrieb; if (dt > 0) A.schritt(Math.min(dt, 0.1), { v, t100: st.car && st.car.t100, vmax: st.vmax || 250, nitro: st.nitroT > 0, sup: false, lenk: Math.abs(P.vx) / 6, modus: crash ? 'crash' : 'fahrt' }); }
    this.anlass += dt; const zg = this.anlass < 0.95 && !this.chase.calm ? Math.sin(Math.PI * Math.min(1, this.anlass / 0.95)) : 0, W135 = 0.75 * Math.PI, w = (x, m) => -W135 + 2 * W135 * klemme(Math.max(x / m, zg), 0, 1);   // Zeigerprobe beim Start
    const a = M.anzeige.material.uniforms, z = Math.round(kmh), bl = P.blinkHold > 0 && (P.blinkT % 0.66) < 0.36 ? P.blinkDir : 0, rpm = A.rpm || 0;
    a.a.value.set(w(kmh, this.vMax), w(rpm / 1000, this.dMax)); a.zahl.value.set(z > 99 ? Math.floor(z / 100) : -1, z > 9 ? Math.floor(z / 10) % 10 : -1, z % 10); a.gang.value = (A.gang || 0) + 1; a.blink.value.set(bl < 0 ? 1 : 0, bl > 0 ? 1 : 0);
    { const gas = klemme(0.30 + this.a * 0.05, 0.08, 0.85), s = (this.anlass % 60) / 60 * 2 * Math.PI; this.druck = (this.druck || 0) + ((st.nitroT > 0 ? 0.97 : gas) - (this.druck || 0)) * (1 - Math.exp(-5 * dt)); a.klein.value.set(w(this.druck, 1), w(0.52 + 0.03 * Math.sin(this.t * 0.13), 1), w(0.47 + 0.02 * Math.sin(this.t * 0.09 + 2), 1), s > Math.PI ? s - 2 * Math.PI : s); }      // Zusatzuhren: Ladedruck, Öl, Wasser, Stoppuhr
    a.schalt.value = rpm > this.dLimit * 0.95 ? 1 : 0; a.nitro.value.set(st.nitroT > 0 ? klemme(st.nitroT / st.nitroCfg.time, 0, 1) : this.save.nitro > 0 ? 1 : 0, st.nitroT > 0 ? 1 : 0);
    const key = st.car && st.car.key, cm = this.save.career && this.save.career.carMeters; a.km.value = Math.floor(((cm && cm[key]) || 0) / 1000 + st.distance / 1000) % 1000000;
    const nacht = Math.max(mood.night || 0, tun * 0.75); a.hell.value = 0.86 + 0.16 * nacht;
    // ---- Lichtband
    const b = M.band.material.uniforms, pol = this.police.active ? 1 : 0, bt = Math.floor((this.police.blinkT || this.t) * 2.6) % 2, s = this.score.mult || 1, D = this.D, nk = st.nitroK || 0;
    b.serie.value += (klemme((s - 1) / 9, 0, 1) - b.serie.value) * (1 - Math.exp(-6 * dt)); const hell = 0.55 + 0.75 * b.serie.value + 0.25 * nacht; b.grund.value.setRGB(D.grund[0] * hell, D.grund[1] * hell, D.grund[2] * hell);
    b.gefahr.value.set(this.gefahr[0], this.gefahr[1]); b.da.value.set(this.da[0], this.da[1]); b.polizei.value.set(pol * (bt ? 1 : 0.25), pol * (bt ? 0.25 : 1)); this.lauf += dt * 1.4; b.lauf.value.set(this.lauf % 1, nk);
    const lf = (ge, po, blau) => { const o = blau ? u.uBandL.value : u.uBandR.value, g = b.grund.value, k = 0.30 + 0.9 * nacht; o.set(g.r * k, g.g * k, g.b * k); const zu = (this.schubW || 0) * 1.6; o.x += ge * 1.5 + po * (blau ? 0.05 : 0.75); o.y += ge * 0.05 + po * (blau ? 0.25 : 0.85) + nk * 0.35 + zu * 0.6; o.z += po * (blau ? 1.8 : 1.1) + nk * 0.75 + zu * 1.4; };
    lf(this.gefahr[0], b.polizei.value.x, true); lf(this.gefahr[1], b.polizei.value.y, false);
    // ---- Spiegel
    const sp = M.spiegel.material.uniforms, liste = []; for (let i = this.spur.length - 1; i >= 0; i--) { const q = this.spur[i]; if (!q.frisch) q.z += q.rel * (dt > 0 ? dt : 0); q.frisch = false; if (q.z > 130 || q.z < 1) this.spur.splice(i, 1); else liste.push(q); }
    for (const e of this.police.units || []) { const g = e.p && e.p.car.group; if (g && g.position.z > 1) liste.push({ x: g.position.x, z: g.position.z, b: 1.85, art: 3, farbe: WEISS }); }
    liste.sort((x, y) => (y.art === 3) - (x.art === 3) || x.z - y.z); const zeig = liste.slice(0, SPIEGEL_AUTOS).sort((x, y) => x.z - y.z);
    for (let i = 0; i < SPIEGEL_AUTOS; i++) { const q = zeig[i], o = sp.lage.value[i]; if (!q) { o.z = 0; continue; } o.set(q.x, q.z, q.art, q.b); sp.lack.value[i].copy(q.farbe).multiplyScalar(0.45 + 0.75 * (1 - nacht)); }
    const hl = klemme(so.intensity / 3.2, 0, 1) * 0.75 + 0.18; sp.weg.value = st.scroll % 9000; sp.x.value = P.x; sp.tunnel.value = tun; sp.nacht.value = nacht; sp.blau.value = bt; sp.dunst.value.copy(this.scene.fog.color); sp.himmel.value.copy(this.scene.fog.color).lerp(HIMMEL, 0.45 * (1 - nacht)); sp.strasse.value.setRGB(0.16 * hl, 0.155 * hl, 0.15 * hl); sp.gruen.value.setRGB(0.13 * hl, 0.17 * hl, 0.07 * hl);
    sp.wackel.value.set(this.stoss * 0.012 * Math.sin(this.t * 90) * this.chase.ruhe, this.stoss * 0.009 * Math.sin(this.t * 77) * this.chase.ruhe);
    // ---- Scheibe: Regen, Wischer, Risse
    const g = M.scheibe.material.uniforms; g.gefahr.value.set(this.gefahr[0], this.gefahr[1]); const rg = (W.rain || 0) * (1 - tun); g.zeit.value = this.t % 1000; g.weg.value = st.scroll % 9000; g.regen.value = rg; g.tempo.value = klemme(kmh / 300, 0, 1); g.sonne.value = klemme(so.intensity / 3, 0, 1) * u.uHimmel.value; g.uhr.value.set(...D.grund);
    const nf = this.scene.fog.color, nl = 0.75 * u.uHimmel.value + 0.1; g.licht.value.set(nf.r * nl, nf.g * nl, nf.b * nl); if (rg > 0.03) { this.wischT += dt; if (this.wischT > 1.15) this.wischT = 0; } else this.wischT = 9; g.wisch.value.set(-1.25 + 2.5 * (0.5 - 0.5 * Math.cos(klemme(this.wischT / 0.8, 0, 1) * 2 * Math.PI)), this.wischT);
    this.riss = crash && this.aufprall ? Math.min(1, this.riss + dt * 7) : 0; g.riss.value = this.riss; if (this.aufprall) g.ort.value.set(0.30 + 0.17 * klemme(this.aufprall.x, -1, 1), 0.42);      // Risse dort, wo es gekracht hat
  }

  /** statt renderer.render(scene, chase.cam) */
  zeichne() {
    const R = this.renderer, c = this.chase.cam;
    // wechselt die Bildqualität zwischen update() und hier die Auflösung, ist der Horizontversatz weg und die Straße würde für ein Bild springen
    if (this.k && c.projectionMatrix.elements[9] !== this.versatz) { c.projectionMatrix.elements[9] = this.versatz; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); }
    if (!this.k || !this.drin || !this.bereit) { R.render(this.scene, c); return; }
    const gl = R.getContext(), bg = this.scene.background, auto = R.autoClear;
    try {
      gl.depthRange(0, VORNE); R.autoClear = true; R.render(this.szene, this.cam);
      gl.depthRange(0, 1); R.autoClear = false; this.scene.background = null;         // eine Hintergrundfarbe würde das Bild erneut löschen; der Himmel ist ohnehin eine Kugel
      R.render(this.scene, c);
      gl.depthRange(0, VORNE); R.render(this.glas, this.cam);
    } finally { gl.depthRange(0, 1); R.autoClear = auto; this.scene.background = bg; }
  }
}
/** Lage eines beweglichen Teils im Auto an den Shader geben: Sonnenfleck und Lichtschein sitzen sonst an der falschen Stelle */
function imAuto(m) { m.updateMatrix(); m.parent.updateMatrix(); m.material.userData.zuAuto.value.multiplyMatrices(m.parent.matrix, m.matrix); }
const WEISS = new THREE.Color(0xe9edf2), HIMMEL = new THREE.Color(0x5b8fd0);
