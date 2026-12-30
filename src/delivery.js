// HIGHWAY OVERDOSE – „Midnight Delivery“: cinematische Enthüllung von Belohnungen (Geschenkcodes, später Events/Missionen).
// Die Belohnung ist beim Start bereits vom Server bestätigt und gespeichert – diese Szene zeigt sie nur.
// Eigene 3D-Szene im vorhandenen Renderer (Industriegarage bei Nacht, Rolltor, Bodennebel, Staub, LED-Streifen),
// verdeckte Karten (DOM, 3D-Drehung), Fahrzeugenthüllung mit echtem Modell, Credit-Animation, vier Präsentationsstufen,
// prozedurale Sounds (Web Audio: Bassimpuls, Karten, Spannung, Rolltor, Motorstart je Motorart, Zählsound).
import { find as cosFind } from './cosmetics.js?v=20261230013504';
import * as THREE from 'three';
import { buildCar, setPlate } from './cars.js?v=20261230013504';
import { loadModel } from './glbcar.js?v=20261230013504';
import { applyCustom } from './custom.js?v=20261230013504';
import { customFor, selOf } from './save.js?v=20261230013504';
import { CARS } from './garage.js?v=20261230013504';
import { vehicleInfo } from './marken.js?v=20261230013504';
import { reducedMotion } from './prefs.js?v=20261230013504';
import { t, th, zahl, dez, roh } from './i18n.js?v=20261230013504';

// ---------------------------------------------------------------- Konfiguration (zentral, nur Präsentation – keine Spielwerte)
// Präsentationsstufe je Fahrzeug (aus Preis, Klasse, Besonderheit abgeleitet) und Motorart für den Startsound
export const DELIVERY_CARS = {
  golf: ['standard', 'i3'], mx5: ['standard', 'i4'], multipla: ['standard', 'i4'], manta: ['standard', 'i4'],
  rs3: ['sport', 'i5'], quattro: ['sport', 'i5'], m3e30: ['sport', 'i4'], evo2: ['sport', 'i4'], m3e46csl: ['sport', 'i6'], supra: ['sport', 'i6'],
  r34: ['sport', 'i6'], c63w204: ['sport', 'v8'], cls63: ['sport', 'v8'], e60: ['elite', 'v10'], hellcat: ['sport', 'v8'], m4f82: ['sport', 'i6'],
  rs6: ['elite', 'v8'], gtr: ['elite', 'v6'], m3: ['sport', 'i6'], g63: ['elite', 'v8'], panamera: ['elite', 'v8'], m5f90: ['elite', 'v8'],
  gt63: ['elite', 'v8'], c8: ['elite', 'v8'], urus: ['elite', 'v8'], r8: ['elite', 'v10'], f812: ['elite', 'v12'],
  gt3rs: ['legendary', 'f6'], aventador: ['legendary', 'v12'], chiron: ['legendary', 'w16'], jesko: ['legendary', 'v8'],
  m3gtr: ['legendary', 'v8'], carreragt: ['legendary', 'v10'],
  gryaris: ['sport', 'i3'], s15: ['sport', 'i4'], m1e26: ['sport', 'i6'], m2g87: ['elite', 'i6'], rsq8: ['elite', 'v8'], slsblack: ['elite', 'v8'], f40: ['legendary', 'v8'], mcl750: ['legendary', 'v8'], sf90: ['legendary', 'v8'], revuelto: ['legendary', 'v12'],
};
export const creditTier = (n) => (n >= 250000 ? 'legendary' : n >= 50000 ? 'elite' : n >= 10000 ? 'sport' : 'standard');
// Diamanten (Präsentationsstufe nach Menge)
export const diaTier = (n) => (n >= 2500 ? 'legendary' : n >= 550 ? 'elite' : n >= 100 ? 'sport' : 'standard');
// Name der Stufe: Katalog delivery.tier.<stufe>
const TIERS = {
  standard: { a: '#d9dde3', b: '#9aa3ad', light: 0xdfe6ee, fog: 0.05, dust: 0.6, bass: 0.6, cam: 0 },
  sport: { a: '#33c6ff', b: '#1d6bff', light: 0x5fc8ff, fog: 0.06, dust: 0.8, bass: 0.8, cam: 1 },
  elite: { a: '#b26bff', b: '#6c2bd9', light: 0xa46bff, fog: 0.075, dust: 1, bass: 1, cam: 2 },
  legendary: { a: '#ffcf4a', b: '#ff2438', light: 0xffc357, fog: 0.085, dust: 1.3, bass: 1.25, cam: 3 },
};
// Motorart: Zylinder (für Zündfrequenz), Leerlaufdrehzahl, Klang (ungleichmäßig = V8-Blubbern)
const ENGINES = {
  i3: { cyl: 3, idle: 900, tone: 0.5, uneven: 0.25 }, i4: { cyl: 4, idle: 850, tone: 0.55, uneven: 0 }, i5: { cyl: 5, idle: 900, tone: 0.65, uneven: 0.35 },
  i6: { cyl: 6, idle: 800, tone: 0.75, uneven: 0 }, f6: { cyl: 6, idle: 950, tone: 0.9, uneven: 0.1 }, v6: { cyl: 6, idle: 850, tone: 0.7, uneven: 0.15 },
  v8: { cyl: 8, idle: 700, tone: 0.6, uneven: 0.55 }, v10: { cyl: 10, idle: 900, tone: 0.95, uneven: 0.2 }, v12: { cyl: 12, idle: 950, tone: 1, uneven: 0 },
  w16: { cyl: 16, idle: 800, tone: 0.8, uneven: 0.1 },
};
const lowEnd = () => (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 3;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const stufe = (tier) => `<span class="dl-tier">${th(`delivery.tier.${tier}`)}</span>`;
const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const easeIO = (t) => { t = Math.min(1, Math.max(0, t)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

// ---------------------------------------------------------------- Sound (Web Audio, prozedural, folgt der Lautstärke im Spiel)
function synth(sound) {
  const ctx = () => sound.ctx;
  const out = () => sound.master;
  const ok = () => ctx() && out() && sound.volume > 0;
  const noiseBuf = () => {
    const c = ctx(); if (synth.nb && synth.nb.sampleRate === c.sampleRate) return synth.nb;
    const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (synth.nb = b);
  };
  const env = (g, t, a, peak, dur) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); };
  const noise = (t, dur, f0, f1, q, peak, type = 'bandpass') => {
    const c = ctx(), s = c.createBufferSource(); s.buffer = noiseBuf();
    const f = c.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); env(g, t, Math.min(0.05, dur / 4), peak, dur);
    s.connect(f).connect(g).connect(out()); s.start(t); s.stop(t + dur + 0.05);
  };
  const tone = (t, dur, f0, f1, type, peak, a = 0.01) => {
    const c = ctx(), o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain(); env(g, t, a, peak, dur); o.connect(g).connect(out()); o.start(t); o.stop(t + dur + 0.05);
  };
  const S = {
    bass(k = 1) { if (!ok()) return; const t = ctx().currentTime; tone(t, 1.4, 70, 32, 'sine', 0.55 * k, 0.02); noise(t, 0.5, 220, 60, 0.7, 0.12 * k, 'lowpass'); },
    sweep() { if (!ok()) return; noise(ctx().currentTime, 0.7, 400, 4000, 1.2, 0.05); },
    card(i = 0) { if (!ok()) return; const t = ctx().currentTime; noise(t, 0.22, 1800, 600, 2, 0.06); tone(t, 0.12, 520 + i * 70, 380 + i * 50, 'triangle', 0.035); },
    tap() { if (!ok()) return; const t = ctx().currentTime; tone(t, 0.06, 1400, 900, 'square', 0.025); },
    riser(dur = 1.1, k = 1) { if (!ok()) return; const t = ctx().currentTime; tone(t, dur, 180, 900 * k, 'sawtooth', 0.03, dur * 0.8); noise(t, dur, 500, 6000, 1.5, 0.04 * k); },
    flip() { if (!ok()) return; noise(ctx().currentTime, 0.28, 2600, 700, 1.4, 0.07); },
    pulse(k = 1) { if (!ok()) return; const t = ctx().currentTime; [523, 659, 784].forEach((f, i) => tone(t + i * 0.015, 0.9, f, f * 1.003, 'sine', 0.05 * k, 0.005)); },
    sting(tier) {
      if (!ok()) return; const t = ctx().currentTime;
      const ch = tier === 'legendary' ? [196, 247, 294, 392, 494] : tier === 'elite' ? [185, 233, 277, 370] : tier === 'sport' ? [220, 277, 330, 440] : [262, 330, 392];
      ch.forEach((f, i) => { tone(t + i * 0.02, 2.2, f, f, 'sawtooth', 0.018, 0.04); tone(t + i * 0.02, 2.4, f * 2, f * 2, 'sine', 0.02, 0.03); });
      tone(t, 1.2, 60, 38, 'sine', 0.4, 0.01);
    },
    door(dur) { if (!ok()) return; const t = ctx().currentTime; noise(t, dur, 140, 110, 0.9, 0.11, 'lowpass'); for (let i = 0; i < dur * 9; i++) noise(t + i / 9, 0.05, 900, 600, 3, 0.03); tone(t, dur, 48, 52, 'sawtooth', 0.04, 0.3); },
    clunk() { if (!ok()) return; const t = ctx().currentTime; noise(t, 0.25, 300, 90, 1, 0.2, 'lowpass'); tone(t, 0.3, 90, 50, 'sine', 0.3); },
    ambience(dur) { if (!ok()) return; const t = ctx().currentTime; noise(t, dur, 90, 70, 0.6, 0.05, 'lowpass'); for (let i = 0; i < 3; i++) noise(t + 0.6 + i * 1.3 + Math.random(), 0.09, 2200, 1500, 6, 0.012); },
    tick(k) { if (!ok()) return; tone(ctx().currentTime, 0.05, 1900 + k * 900, 1700 + k * 900, 'square', 0.018); },
    done() { if (!ok()) return; const t = ctx().currentTime; [659, 784, 988, 1319].forEach((f, i) => tone(t + i * 0.07, 0.7, f, f, 'triangle', 0.04, 0.01)); },
    error() { if (!ok()) return; const t = ctx().currentTime; tone(t, 0.18, 220, 160, 'square', 0.04); tone(t + 0.2, 0.25, 180, 120, 'square', 0.04); },
    /** Motor: Anlasser, Zündung, Leerlauf, Gasstoß – Zündfrequenz = Drehzahl/60 · Zylinder/2 */
    engine(kind, k = 1, key = null) {
      if (!ok()) return { stop() {}, rev() {} };
      if (key && sound.standmotor) return sound.standmotor(key, { gain: 0.8 * k });      // derselbe Motorklang wie auf der Strasse
      const E = ENGINES[kind] || ENGINES.v8, c = ctx(), t = c.currentTime;
      // Anlasser
      const st = c.createOscillator(); st.type = 'sawtooth'; st.frequency.value = 150;
      const sl = c.createOscillator(); sl.frequency.value = 11; const slg = c.createGain(); slg.gain.value = 40; sl.connect(slg).connect(st.frequency);
      const sf = c.createBiquadFilter(); sf.type = 'lowpass'; sf.frequency.value = 900;
      const sg = c.createGain(); sg.gain.setValueAtTime(0.0001, t); sg.gain.exponentialRampToValueAtTime(0.05, t + 0.05); sg.gain.setValueAtTime(0.05, t + 0.55); sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      st.connect(sf).connect(sg).connect(out()); st.start(t); sl.start(t); st.stop(t + 0.75); sl.stop(t + 0.75);
      // Motor: Grundton (Sägezahn) + Halbton für Ungleichmäßigkeit + gefiltertes Rauschen, alles an der Zündfrequenz
      const f0 = (E.idle / 60) * (E.cyl / 2);
      const o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = f0;
      const o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = f0 / 2;
      const o3 = c.createOscillator(); o3.type = 'sine'; o3.frequency.value = f0 * 2;
      const g2 = c.createGain(); g2.gain.value = 0.35 * E.uneven + 0.05;
      const g3 = c.createGain(); g3.gain.value = 0.25 * E.tone;
      const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380 + 520 * E.tone; lp.Q.value = 2.5;
      const ns = c.createBufferSource(); ns.buffer = noiseBuf(); ns.loop = true;
      const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = f0 * 3; nf.Q.value = 1.2;
      const ng = c.createGain(); ng.gain.value = 0.18;
      const mg = c.createGain(); const t0 = t + 0.62;
      mg.gain.setValueAtTime(0.0001, t0); mg.gain.exponentialRampToValueAtTime(0.16 * k, t0 + 0.08); mg.gain.exponentialRampToValueAtTime(0.09 * k, t0 + 0.9);
      o1.connect(lp); o2.connect(g2).connect(lp); o3.connect(g3).connect(lp); ns.connect(nf).connect(ng).connect(lp);
      lp.connect(mg).connect(out());
      // Zündung: Drehzahl schießt hoch und fällt auf Leerlauf
      const rpmTo = (at, rpm, dur) => { const f = (rpm / 60) * (E.cyl / 2); for (const [o, m] of [[o1, 1], [o2, 0.5], [o3, 2]]) o.frequency.setTargetAtTime(f * m, at, dur); nf.frequency.setTargetAtTime(f * 3, at, dur); lp.frequency.setTargetAtTime(380 + 520 * E.tone + rpm * 0.12, at, dur); };
      rpmTo(t0, E.idle * 2.6, 0.06); rpmTo(t0 + 0.3, E.idle, 0.25);
      [o1, o2, o3, ns].forEach((n) => n.start(t0));
      return {
        rev(amount = 1) { const n = c.currentTime; rpmTo(n, E.idle * (2 + 2.2 * amount), 0.07); mg.gain.setTargetAtTime(0.16 * k, n, 0.05); rpmTo(n + 0.45, E.idle, 0.3); mg.gain.setTargetAtTime(0.09 * k, n + 0.5, 0.3); },
        stop(fade = 0.6) { const n = c.currentTime; mg.gain.setTargetAtTime(0.0001, n, fade / 3); [o1, o2, o3, ns].forEach((x) => x.stop(n + fade + 0.2)); },
      };
    },
  };
  return S;
}

// ---------------------------------------------------------------- Texturen (einmal erzeugt, klein)
function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  t.anisotropy = 4;
  return t;
}
function concrete(g, w, h) {
  g.fillStyle = '#2a2b2e'; g.fillRect(0, 0, w, h);
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n * 1.05; }
  g.putImageData(id, 0, 0);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + Math.random() * 0.04})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 80, 10 + Math.random() * 40, Math.random() * 3, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);     // Fugen der Bodenplatten
}
function fogTex(g, w, h) {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  for (let i = 0; i < 26; i++) { g.save(); g.translate(Math.random() * w, Math.random() * h); g.scale(1 + Math.random() * 1.5, 0.5 + Math.random() * 0.5); g.globalAlpha = 0.15 + Math.random() * 0.25; g.fillStyle = grd; g.fillRect(-w / 2, -h / 2, w, h); g.restore(); }
}
function glowTex(g, w) { const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.3, 'rgba(255,255,255,0.35)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.fillRect(0, 0, w, w); }
function doorTex(g, w, h) {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a3e45'); gr.addColorStop(0.5, '#26292e'); gr.addColorStop(1, '#1b1d21');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.06)'; for (let x = 0; x < w; x += 14) g.fillRect(x, 0, 2, h);
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, h - 3, w, 3);
}

// ---------------------------------------------------------------- Räder einzeln drehen (GLB führt alle vier Räder zusammen)
function splitWheels(car) {
  const wheels = [];
  const groups = new Map();
  for (const key of ['tire', 'rim', 'disc', 'brake', 'caliper'].filter((k) => k !== 'caliper')) {
    const mesh = car.meshes[key];
    if (!mesh) continue;
    const geo = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
    const P = geo.attributes.position, N = geo.attributes.normal;
    const bins = { };
    for (let i = 0; i < P.count; i += 3) {
      const cx = (P.getX(i) + P.getX(i + 1) + P.getX(i + 2)) / 3, cz = (P.getZ(i) + P.getZ(i + 1) + P.getZ(i + 2)) / 3;
      const k = `${cx < 0 ? 'l' : 'r'}${cz < 0 ? 'f' : 'b'}`;
      (bins[k] ||= []).push(i);
    }
    for (const [k, idx] of Object.entries(bins)) {
      const pos = new Float32Array(idx.length * 9), nor = new Float32Array(idx.length * 9);
      idx.forEach((i, j) => { for (let v = 0; v < 3; v++) { pos.set([P.getX(i + v), P.getY(i + v), P.getZ(i + v)], j * 9 + v * 3); if (N) nor.set([N.getX(i + v), N.getY(i + v), N.getZ(i + v)], j * 9 + v * 3); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      g.computeBoundingBox();
      if (!groups.has(k)) {
        const bb = g.boundingBox, c = new THREE.Vector3(); bb.getCenter(c);
        const grp = new THREE.Group(); grp.position.copy(c); car.body.add(grp);
        groups.set(k, { grp, c, r: (bb.max.y - bb.min.y) / 2 });
      }
      const gg = groups.get(k);
      g.translate(-gg.c.x, -gg.c.y, -gg.c.z);
      gg.grp.add(new THREE.Mesh(g, mesh.material));
      gg.geos = (gg.geos || []).concat(g);
    }
    mesh.visible = false;
  }
  for (const g of groups.values()) wheels.push(g);
  return wheels;
}

// ---------------------------------------------------------------- Szene
export function createDelivery({ renderer, sound, save, stage, onCarReady }) {
  let st = null;       // aktiver Ablauf
  const sfx = synth(sound);
  const vib = (p) => { if (save.settings.vibration && navigator.vibrate) navigator.vibrate(p); };

  function buildScene(q) {
    const own = [];      // alles, was beim Ende freigegeben wird
    const keep = (x) => (own.push(x), x);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050608);
    scene.fog = new THREE.FogExp2(0x07080b, 0.06);
    const cam = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.05, 80);
    cam.position.set(0, 1.7, 10.5);
    // Umgebung: dunkles Spiegelbild für Lack und Boden
    const pm = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: 0x0b0c10, side: THREE.BackSide })));
    const strip = (x, y, z, w, h, c) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c })); m.position.set(x, y, z); m.lookAt(0, 0, 0); envScene.add(m); };
    strip(0, 6, 0, 9, 1.2, 0x9aa1ab); strip(-6, 2, 3, 3, 0.3, 0xff2438); strip(6, 2, 3, 3, 0.3, 0xff2438); strip(0, 2, 8, 6, 0.6, 0x6b7280);
    const env = pm.fromScene(envScene, 0.02).texture; keep(env); pm.dispose();
    scene.environment = env; scene.environmentIntensity = 0.55;

    // Boden: Beton mit Fugen, leicht spiegelnd
    const floorMap = keep(canvasTex(256, 256, concrete, 10));
    const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(60, 60)), keep(new THREE.MeshStandardMaterial({ map: floorMap, roughness: 0.42, metalness: 0.25, color: 0x8a8d93 })));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    // Halle: Rückwand mit Toröffnung (Tor bei z = 0), Seitenwände, Decke – dunkles Metall
    const metal = keep(new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.55, metalness: 0.7 }));
    const box = (w, h, d, x, y, z, m = metal) => { const b = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), m); b.position.set(x, y, z); b.receiveShadow = true; scene.add(b); return b; };
    box(7, 6, 0.3, -6.1, 3, 0); box(7, 6, 0.3, 6.1, 3, 0); box(5.2, 2.6, 0.3, 0, 4.7, 0);      // Wand mit Öffnung 5,2 × 3,4 m
    box(0.25, 3.4, 0.25, -2.72, 1.7, 0.1); box(0.25, 3.4, 0.25, 2.72, 1.7, 0.1);               // Torrahmen
    box(14, 6, 0.3, 0, 3, -9); box(0.3, 6, 9, -4, 3, -4.5); box(0.3, 6, 9, 4, 3, -4.5); box(14, 0.3, 9, 0, 6, -4.5);   // Raum hinter dem Tor
    box(0.3, 6, 18, -9, 3, 9); box(0.3, 6, 18, 9, 3, 9);
    // rote LED-Streifen (leuchten, beleuchten den Boden)
    const led = keep(new THREE.MeshBasicMaterial({ color: 0xff2438 }));
    const leds = [];
    for (const [x, y, z, w, h, d] of [[-2.95, 1.7, 0.25, 0.06, 3.3, 0.06], [2.95, 1.7, 0.25, 0.06, 3.3, 0.06], [0, 3.48, 0.25, 5.9, 0.06, 0.06], [-8.8, 0.08, 6, 0.06, 0.06, 12], [8.8, 0.08, 6, 0.06, 0.06, 12]]) leds.push(box(w, h, d, x, y, z, led));
    const ledL = new THREE.PointLight(0xff2438, 6, 9, 1.8); ledL.position.set(-3, 1.2, 1.2); scene.add(ledL);
    const ledR = new THREE.PointLight(0xff2438, 6, 9, 1.8); ledR.position.set(3, 1.2, 1.2); scene.add(ledR);
    // Rolltor aus Lamellen
    const doorMat = keep(new THREE.MeshStandardMaterial({ map: keep(canvasTex(256, 64, doorTex)), roughness: 0.5, metalness: 0.35, color: 0xc9ced6 }));
    const door = new THREE.Group(); scene.add(door);
    const slats = [];
    for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(keep(new THREE.BoxGeometry(5.3, 0.43, 0.06)), doorMat); s.position.set(0, 0.215 + i * 0.425, 0.05); s.castShadow = true; door.add(s); slats.push(s); }
    // Licht: wenig Grundlicht, Deckenspot (Stufenfarbe), Gegenlicht durch das Tor, Scheinwerfer des Autos
    scene.add(new THREE.HemisphereLight(0x3a414d, 0x0a0a0a, 0.9));
    const top = new THREE.SpotLight(q.tier.light, 0, 18, 0.55, 0.6, 1.4); top.position.set(0, 5.6, 4.2); top.target.position.set(0, 0.6, 1.6); scene.add(top, top.target);
    if (!q.low) { top.castShadow = true; top.shadow.mapSize.set(1024, 1024); top.shadow.bias = -0.0004; }
    const back = new THREE.SpotLight(q.tier.light, 0, 14, 0.7, 0.8, 1.2); back.position.set(0, 4.5, -7); back.target.position.set(0, 0.5, 0); scene.add(back, back.target);
    const rimL = new THREE.PointLight(q.tier.light, 0, 7, 2); rimL.position.set(-3.2, 1.0, 4.4); scene.add(rimL);
    const hall = new THREE.PointLight(0xcfd8e6, 38, 16, 1.6); hall.position.set(0, 4.8, 5); scene.add(hall);
    const inner = new THREE.PointLight(0xcfd8e6, 0, 10, 1.6); inner.position.set(0, 4.5, -4); scene.add(inner);
    // Bodennebel (weiche Ebenen, langsam ziehend) und Staub im Licht
    const fogMap = keep(canvasTex(256, 256, fogTex));
    const fogs = [];
    const fogN = q.low ? 3 : 6;
    for (let i = 0; i < fogN; i++) {
      const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(14, 8)), keep(new THREE.MeshBasicMaterial({ map: fogMap, transparent: true, opacity: 0.11 * q.tier.dust, depthWrite: false, color: 0x9aa4b2 })));
      m.rotation.x = -Math.PI / 2; m.position.set((Math.random() - 0.5) * 4, 0.04 + i * 0.025, -3 + Math.random() * 6.5); m.renderOrder = 2; scene.add(m); fogs.push({ m, v: 0.06 + Math.random() * 0.08 });
    }
    const glow = keep(canvasTex(64, 64, (g, w) => glowTex(g, w)));
    const dustN = Math.round((q.low ? 90 : 240) * q.tier.dust);
    const dpos = new Float32Array(dustN * 3);
    for (let i = 0; i < dustN; i++) { dpos[i * 3] = (Math.random() - 0.5) * 6; dpos[i * 3 + 1] = Math.random() * 4.5; dpos[i * 3 + 2] = Math.random() * 6; }
    const dgeo = keep(new THREE.BufferGeometry()); dgeo.setAttribute('position', new THREE.BufferAttribute(dpos, 3));
    const dust = new THREE.Points(dgeo, keep(new THREE.PointsMaterial({ map: glow, size: 0.05, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: q.tier.key === 'legendary' ? 0xffd27a : 0xcfd6e0 })));
    scene.add(dust);
    // Lichtkegel der Scheinwerfer (sichtbar im Nebel)
    const coneMat = keep(new THREE.MeshBasicMaterial({ color: 0xdfe9ff, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const coneGeo = keep(new THREE.ConeGeometry(1.1, 6, 24, 8, true)); coneGeo.translate(0, -3, 0); coneGeo.rotateX(-Math.PI / 2);
    { const P = coneGeo.attributes.position, col = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { const k = Math.pow(Math.max(0, 1 - P.getZ(i) / -6), 1.8); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k; }
      coneGeo.setAttribute('color', new THREE.BufferAttribute(col, 3)); }
    return { scene, cam, lookAt: new THREE.Vector3(0, 1.3, 0), lift: 0, liftTo: 0, hall, inner, own, floor, door, slats, leds, top, back, rimL, fogs, dust, coneMat, coneGeo, ledL, ledR };
  }

  /** Fahrzeug in die Garage stellen (echtes Modell mit Werkslack und persönlichem Kennzeichen) */
  async function placeCar(S, key) {
    const c = CARS.find((x) => x.key === key);
    await loadModel(c.shape);                // jesko_od nutzt das Modell vom jesko
    const car = buildCar(c.shape, 0x888888);
    applyCustom(car, selOf(customFor(save, key, c.paint)));
    setPlate(car, save.plate);
    car.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    car.group.rotation.y = Math.PI;          // Front zum Tor
    car.group.position.set(0, 0, -3.6);
    S.scene.add(car.group);
    const wheels = splitWheels(car);
    // Scheinwerfer: eigene Kopien der Lampenmaterialien (die gemeinsamen Spielmaterialien bleiben unberührt)
    const lamps = ['head', 'lampin', 'lampglass', 'lampclear'].map((k) => car.meshes[k]).filter(Boolean);
    const clones = lamps.map((m) => { const mm = m.material.clone(); mm.emissive = new THREE.Color(0xeaf2ff); mm.emissiveIntensity = 0; m.material = mm; return mm; });
    const cones = [], spots = [];
    for (const sx of [-1, 1]) {
      const cone = new THREE.Mesh(S.coneGeo, S.coneMat); cone.position.set(sx * car.wid * 0.33, 0.68, -car.len / 2 + 0.05); car.body.add(cone); cones.push(cone);
      const sp = new THREE.SpotLight(0xeaf2ff, 0, 14, 0.42, 0.5, 1.3); sp.position.copy(cone.position); sp.target.position.set(sx * car.wid * 0.33, 0, -car.len / 2 - 6); car.body.add(sp, sp.target); spots.push(sp);
    }
    const lampOn = (k) => { clones.forEach((m) => { m.emissiveIntensity = 2.4 * k; }); spots.forEach((sp) => { sp.intensity = 22 * k; }); S.coneMat.opacity = 0.05 * k; };
    return { car, wheels, lampOn, clones, info: { c, key, v: vehicleInfo(key), tier: (DELIVERY_CARS[key] || ['sport'])[0], engine: (DELIVERY_CARS[key] || ['sport', 'v8'])[1] } };
  }

  function dispose(S) {
    S.scene.traverse((o) => { if (o.geometry && S.own.includes(o.geometry)) o.geometry.dispose(); });
    for (const x of S.own) if (x && x.dispose) x.dispose();
  }
  function dropCar(C) {
    if (!C) return;
    C.car.group.parent && C.car.group.parent.remove(C.car.group);
    for (const w of C.wheels) (w.geos || []).forEach((g) => g.dispose());
    C.clones.forEach((m) => m.dispose());
  }

  // ---------------------------------------------------------------- Oberfläche (Karten, Texte, Übersicht)
  function ui(html) {
    const el = document.createElement('div');
    el.id = 'delivery'; el.setAttribute('data-ui', ''); el.innerHTML = html;
    stage.appendChild(el);
    return el;
  }

  /**
   * Belohnungen enthüllen. items = [{ tx, coins, cars }] (bereits gutgeschrieben und gespeichert).
   * opts: { resume: true } = nach Neustart fortsetzen (ohne Phase 1), onDone({ drive: key | null, garage: bool })
   */
  function start(items, opts = {}) {
    if (st) return;
    // jede einzelne Belohnung eine Karte (Münzen je Transaktion zusammengefasst)
    const rewards = [];
    for (const it of items) {
      if (it.coins) rewards.push({ kind: 'coins', n: it.coins, tier: creditTier(it.coins), tx: it.tx });
      if (it.diamonds) rewards.push({ kind: 'diamonds', n: it.diamonds, tier: diaTier(it.diamonds), tx: it.tx, bal: it.diaBal });
      for (const k of it.cars || []) rewards.push({ kind: 'car', key: k, tier: (DELIVERY_CARS[k] || ['sport'])[0], tx: it.tx });
      for (const x of it.items || []) rewards.push({ kind: 'item', id: x, tier: 'legendary', tx: it.tx });   // Banner/Rahmen
    }
    if (!rewards.length) { opts.onDone && opts.onDone({}); return; }
    const q = { low: lowEnd(), reduce: reducedMotion(save), tier: { ...TIERS.standard, key: 'standard' } };
    const S = buildScene(q);
    st = { S, q, rewards, opts, t: 0, anim: [], phase: 'intro', camT: null, revealed: new Set(), busy: false, timers: [], drag: null, yaw: 0, thumbs: {} };
    const el = st.el = ui(`<div class="dl-dim"></div><div class="dl-streak"></div>
      <div class="dl-intro"><div class="dl-logo">HIGHWAY <b>OVERDOSE</b></div><div class="dl-title">${th('delivery.intro.arrived')}</div></div>
      <div class="dl-cards" hidden><p class="dl-h"></p><div class="dl-row"></div><p class="dl-hint">${th('delivery.cards.tapToReveal')}</p><p class="dl-prog"></p>
        <button class="glink dl-all">${th('delivery.cards.revealAll')}</button></div>
      <div class="dl-hero" hidden></div><div class="dl-coins" hidden></div><div class="dl-sum" hidden></div>
      <button class="glink dl-skip">${th('delivery.skip')}</button>`);
    el.querySelector('.dl-skip').addEventListener('click', skip);
    el.querySelector('.dl-all').addEventListener('click', revealAll);
    addEventListener('resize', resize); resize();
    document.addEventListener('visibilitychange', onVis);
    if (opts.resume || q.reduce) { el.classList.add('fast'); cards(); }
    else intro();
  }
  const later = (ms, f) => { const id = setTimeout(f, st && st.q.reduce ? Math.min(ms, 250) : ms); st.timers.push(id); return id; };
  function onVis() { if (document.hidden && st && st.engine) st.engine.stop(0.1); }
  function resize() {
    if (!st) return;
    const cam = st.S.cam, a = innerWidth / innerHeight;
    cam.aspect = a;
    cam.fov = Math.min(75, Math.max(38, 2 * Math.atan(Math.tan((22 * Math.PI) / 180) / a) * (180 / Math.PI)));   // ≈ 44° waagerecht
    cam.updateProjectionMatrix();
  }

  // Phase 1: Bestätigung (≈1 s)
  function intro() {
    const el = st.el;
    el.classList.add('p1');
    sfx.bass(1); sfx.sweep(); vib(30);
    later(1150, cards);
  }

  // Phase 2: verdeckte Karten vor der geschlossenen Garage
  function cards() {
    const { el, rewards } = st;
    st.phase = 'cards';
    el.classList.remove('p1'); el.classList.add('p2');
    st.camT = { from: null, pos: new THREE.Vector3(0, 1.25, 7.4), look: new THREE.Vector3(0, 1.3, 0), dur: 1.6 };
    st.S.top.intensity = 30; st.S.back.intensity = 0;
    sfx.ambience(3);
    const row = el.querySelector('.dl-row');
    row.classList.toggle('many', rewards.length > 9);   // z. B. Unlock-all: kleinere Karten, scrollbar
    row.innerHTML = rewards.map((r, i) => `<button class="dl-card" data-i="${i}" style="--d:${i * 0.14}s" aria-label="${th('delivery.cards.revealOne', { n: i + 1 })}">
        <span class="dl-face dl-back"><i class="dl-q">?</i><b>HIGHWAY <em>OVERDOSE</em></b></span>
        <span class="dl-face dl-front"></span></button>`).join('');
    el.querySelector('.dl-cards').hidden = false;
    rewards.slice(0, 9).forEach((r, i) => later(200 + i * 140, () => sfx.card(i)));
    label();
    row.onclick = (e) => { const b = e.target.closest('.dl-card'); if (!b || st.busy) return; const i = Number(b.dataset.i); if (st.revealed.has(i)) return; reveal(i); };
  }
  function label() {
    const { el, rewards } = st, n = rewards.length, k = st.revealed.size;
    el.querySelector('.dl-h').textContent = t('delivery.cards.received', { count: n });
    el.querySelector('.dl-prog').textContent = k ? t('delivery.cards.progress', { done: k, total: n }) : '';
    el.querySelector('.dl-hint').hidden = k === n;
    el.querySelector('.dl-all').hidden = n < 2 || k === n;
  }
  // „Alle aufdecken“: übrige Karten nacheinander umdrehen, dann Übersicht
  function revealAll() {
    if (!st || st.busy) return;
    st.busy = true;
    st.rewards.forEach((r, i) => {
      if (st.revealed.has(i)) return;
      const card = st.el.querySelector(`.dl-card[data-i="${i}"]`);
      card.style.setProperty('--ta', TIERS[r.tier].a); card.style.setProperty('--tb', TIERS[r.tier].b);
      card.querySelector('.dl-front').innerHTML = frontHTML(r);
      later(120 * st.revealed.size, () => { card.classList.add('flip', 'done'); sfx.flip(); });
      st.revealed.add(i);
    });
    label();
    later(1300, summary);
  }
  /** Banner, Rahmen, Battle Pass: [Kategorie, Name], beides fertig für HTML */
  const itemName = (id) => { const [k, key] = id.split(':'); if (k === 'pass') return [th('delivery.category.battlePass'), th('delivery.item.passPremium', { season: key })]; const it = cosFind(k, key); return [th(k === 'banner' ? 'delivery.category.banner' : 'delivery.category.frame'), esc(it ? it.name : key)]; };
  const kategorie = (r) => (r.kind === 'car' ? th('delivery.category.vehicle') : r.kind === 'item' ? itemName(r.id)[0] : th(r.kind === 'diamonds' ? 'delivery.category.diamonds' : 'delivery.category.coins'));
  const frontHTML = (r) => (r.kind === 'item'
    ? (() => { const [cat, nm] = itemName(r.id); return `<span class="dl-cat">${cat}</span><span class="dl-val car">${nm}</span>${stufe(r.tier)}`; })()
    : r.kind === 'coins' || r.kind === 'diamonds'
    ? `<span class="dl-cat">${kategorie(r)}</span><span class="dl-val">${th(r.kind === 'coins' ? 'delivery.card.coins' : 'delivery.card.diamonds', { count: r.n })}</span>${stufe(r.tier)}`
    : (() => { const v = vehicleInfo(r.key); return `<span class="dl-cat">${th('delivery.category.newVehicle')}</span>${v.logo ? `<img class="dl-blogo" alt="" src="${esc(v.logo)}">` : ''}<span class="dl-val car">${esc(v.brandName || '')}<br>${esc(v.model || v.name)}</span>${stufe(r.tier)}`; })());

  // Phase 3: eine Karte aufdecken (in die Mitte, Glühen, Drehung, Kategorie)
  function reveal(i) {
    const { el, rewards } = st, r = rewards[i];
    st.busy = true;                     // mehrfaches Tippen startet nichts doppelt
    const card = el.querySelector(`.dl-card[data-i="${i}"]`);
    card.querySelector('.dl-front').innerHTML = `<span class="dl-cat">${kategorie(r)}</span>${stufe(r.tier)}`;
    card.style.setProperty('--ta', TIERS[r.tier].a); card.style.setProperty('--tb', TIERS[r.tier].b);
    el.classList.add('focus'); card.classList.add('sel');
    sfx.tap(); vib(15);
    sfx.riser(st.q.reduce ? 0.4 : 1.0, r.tier === 'legendary' ? 1.3 : 1);
    later(950, () => { card.classList.add('flip'); sfx.flip(); });
    later(1400, () => { sfx.pulse(r.tier === 'legendary' ? 1.4 : 1); card.classList.add('lit'); vib(25); });
    later(2100, () => {
      card.classList.remove('sel', 'lit'); el.classList.remove('focus');
      st.revealed.add(i);
      card.classList.add('done');
      card.querySelector('.dl-front').innerHTML = frontHTML(r);
      if (r.kind === 'car') carReveal(r).then(() => { if (st && st.phase !== 'sum') back(); });
      else if (r.kind === 'item') later(900, back);
      else coinReveal(r).then(back);
    });
  }
  function back() {
    if (!st || st.phase === 'sum') return;
    st.busy = false;
    st.el.querySelector('.dl-cards').hidden = false;
    st.el.classList.remove('hero');
    label();
    if (st.revealed.size === st.rewards.length) later(500, summary);
  }

  // Phase 4B: Münzen – Münze, Partikel, Zähler bis zum gutgeschriebenen Betrag, Guthaben zählt mit
  function coinReveal(r) {
    return new Promise((done) => {
      const { el } = st, T = TIERS[r.tier];
      const box = el.querySelector('.dl-coins');
      el.querySelector('.dl-cards').hidden = true;
      // Diamanten: Stand kommt vom Server (bal = nach der Buchung); ohne Stand keine Guthabenzeile
      const dia = r.kind === 'diamonds';
      const before = dia ? (Number.isFinite(r.bal) ? r.bal - r.n : null) : save.coins - r.n;
      // n: laufende Zahl; count: Endbetrag, damit die Mehrzahlform beim Hochzählen ruhig bleibt
      const betrag = (n) => th(dia ? 'delivery.reveal.diamonds' : 'delivery.reveal.coins', { count: r.n, n });
      const guthaben = (n) => th(dia ? 'delivery.balance.diamonds' : 'delivery.balance.coins', { count: before + r.n, n: () => roh(`<b>${zahl(n)}</b>`) });
      box.innerHTML = `<div class="dl-coin${dia ? ' dia' : ''}" style="--ta:${T.a}">${dia ? '<img src="assets/menus/diamant.svg" alt="">' : '<span></span>'}</div><canvas class="dl-fx"></canvas>
        <p class="dl-k">${th(dia ? 'delivery.reveal.diamondsHead' : 'delivery.reveal.coinsHead')}</p><p class="dl-amount">${betrag(roh('<span>0</span>'))}</p>
        ${before === null ? '' : `<p class="dl-bal">${guthaben(before)}</p>`}<button class="carbtn go dl-next" hidden>${th('common.next')}</button>`;
      box.hidden = false; box.style.setProperty('--ta', T.a);
      const cv = box.querySelector('.dl-fx'), g = cv.getContext('2d');
      cv.width = innerWidth * Math.min(2, devicePixelRatio); cv.height = innerHeight * Math.min(2, devicePixelRatio);
      const n = Math.round((st.q.low ? 40 : 90) * (0.6 + 0.4 * TIERS[r.tier].dust)), parts = [];
      for (let i = 0; i < n; i++) parts.push({ x: cv.width / 2, y: cv.height * 0.36, vx: (Math.random() - 0.5) * 9, vy: -Math.random() * 9 - 2, s: 2 + Math.random() * 5, a: 1, coin: i % 6 === 0 });
      const amount = box.querySelector('.dl-amount'), laeuft = amount.querySelector('span'), balP = box.querySelector('.dl-bal'), bal = box.querySelector('.dl-bal b') || { textContent: '' };
      const dur = st.q.reduce ? 600 : Math.min(3200, 1300 + Math.log10(Math.max(10, r.n)) * 320);
      const t0 = performance.now();
      let lastTick = 0, fin = false;
      const loop = (now) => {
        if (!st) return;
        const k = Math.min(1, (now - t0) / dur), v = Math.round(r.n * ease(k));
        if (!fin) { if (k < 1) laeuft.textContent = zahl(v); else amount.innerHTML = betrag(r.n); }
        if (now - lastTick > 55 + 120 * k && k < 1) { sfx.tick(k); lastTick = now; }
        g.clearRect(0, 0, cv.width, cv.height);
        for (const p of parts) {
          p.x += p.vx; p.y += p.vy; p.vy += 0.18; p.a *= 0.985;
          g.globalAlpha = p.a; g.fillStyle = dia ? (p.coin ? '#9be9ff' : '#e3fbff') : p.coin ? T.a : '#ffe7a3';
          g.beginPath(); if (p.coin) g.ellipse(p.x, p.y, p.s * 1.6, p.s * 1.6 * Math.abs(Math.sin(now / 120 + p.s)), 0, 0, Math.PI * 2); else g.arc(p.x, p.y, p.s / 2, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
        if (k >= 1 && !fin) {
          fin = true;
          box.classList.add('final'); sfx.pulse(1.2); sfx.done(); vib([20, 40, 20]);
          // Münzen fliegen zur Guthabenanzeige, Guthaben zählt hoch (nur Anzeige – gutgeschrieben ist schon)
          const tb = performance.now();
          const cnt = (now2) => { if (!st || before === null) return; const kk = Math.min(1, (now2 - tb) / 900); if (kk < 1) { bal.textContent = zahl(before + r.n * ease(kk)); requestAnimationFrame(cnt); } else balP.innerHTML = guthaben(before + r.n); };
          requestAnimationFrame(cnt);
          box.querySelector('.dl-next').hidden = false;
          box.querySelector('.dl-next').onclick = () => { box.hidden = true; box.classList.remove('final'); sfx.tap(); done(); };
        }
        if (box.hidden) return;
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
  }

  // Phase 4A: Fahrzeugenthüllung in der Garage
  const ABORT = {};
  async function carReveal(r) {
    try { await carScene(r); } catch (e) { if (e !== ABORT) console.warn('[delivery]', e); }
  }
  async function carScene(r) {
    const { el, S } = st;
    el.querySelector('.dl-cards').hidden = true;
    el.classList.add('hero');
    const T = TIERS[r.tier];
    st.q.tier = { ...T, key: r.tier };
    S.top.color.set(T.light); S.back.color.set(T.light); S.rimL.color.set(T.light);
    S.scene.fog.density = T.fog;
    // altes Auto weg, neues in die Garage (Tor geschlossen, Fahrzeug nicht sichtbar)
    dropCar(st.carObj); st.carObj = null;
    const C0 = await placeCar(S, r.key);
    if (!st || st.phase === 'sum') { dropCar(C0); throw ABORT; }
    st.carObj = C0;
    const C = st.carObj;
    C.lampOn(0);
    S.door.position.y = 0; S.slats.forEach((s) => { s.visible = true; }); S.inner.intensity = 0; S.liftTo = 0;
    S.top.intensity = 24; S.back.intensity = 0; S.rimL.intensity = 0;
    const leg = r.tier === 'legendary', slow = leg && !st.q.reduce ? 1.35 : 1;
    // Kameraplan: niedrig vor dem Tor → Dreiviertel → Hero (Legendär: zusätzliche Perspektive auf das Rad)
    const shot = (pos, look, dur) => new Promise((res) => { st.camT = { from: null, pos: new THREE.Vector3(...pos), look: new THREE.Vector3(...look), dur, res }; }).then(alive);
    st.timeline = { door: 0, roll: 0 };
    st.camT = null;
    S.cam.position.set(0, 0.55, 7.6); S.lookAt.set(0, 0.9, 0);
    sfx.ambience(6);
    await wait(st.q.reduce ? 200 : 900);
    // Szene 2: Motorstart hinter dem Tor
    st.engine = sfx.engine(C.info.engine, leg ? 1.2 : 1, C.info.key); vib(40);
    await wait(st.q.reduce ? 300 : 1500);
    // Szene 3: Tor öffnet (Legendär: dramatischer, langsamer), Scheinwerfer gehen an, sobald sichtbar
    const doorDur = (leg ? 3.4 : r.tier === 'elite' ? 2.8 : 2.3) * (st.q.reduce ? 0.3 : 1);
    sfx.door(doorDur);
    S.back.intensity = 14; S.inner.intensity = 30;
    st.anim.push({ t: 0, dur: doorDur, f: (k) => { S.door.position.y = 3.3 * easeIO(k); S.slats.forEach((s, i) => { s.visible = s.position.y + S.door.position.y < 4.3 + i * 0.05; }); } });
    await wait(doorDur * 380);
    C.lampOn(1); sfx.clunk(); vib(20);
    await wait(doorDur * 620);
    // Szene 4: Auto rollt heraus, Kamera fährt in die Dreiviertelansicht
    S.top.intensity = 55; S.rimL.intensity = 14;
    const rollDur = 2.6 * slow * (st.q.reduce ? 0.3 : 1);
    const z0 = -3.6, z1 = 2.4;
    let lastZ = z0;
    st.anim.push({ t: 0, dur: rollDur, f: (k) => {
      const z = z0 + (z1 - z0) * ease(k);
      C.car.group.position.z = z;
      const d = z - lastZ; lastZ = z;
      for (const w of C.wheels) w.grp.rotation.x -= d / Math.max(0.2, w.r);
      C.car.body.rotation.x = Math.sin(k * Math.PI) * 0.006;     // Fahrwerk federt leicht
    } });
    st.engine.rev(leg ? 1 : 0.6);
    shot([4.8, 1.0, 8.8], [0, 0.6, 2.2], rollDur);
    await wait(rollDur * 1000);
    if (leg && !st.q.reduce) { await shot([1.6, 0.45, 4.8], [0.9, 0.35, 1.2], 1.6); await wait(250); }
    // Szene 5: Hero Shot – Kamera gleitet, Logo, Name, Daten
    st.engine.rev(0.8);
    S.liftTo = 0.17; shot([-5.6, 1.55, 9.4], [0, 0.55, 2.2], 2.2);
    await wait(900);
    sfx.sting(r.tier); vib([20, 60, 30]);
    const v = C.info.v, c = C.info.c;
    const hero = el.querySelector('.dl-hero');
    hero.style.setProperty('--ta', T.a); hero.style.setProperty('--tb', T.b);
    hero.innerHTML = `<p class="dl-k">${th('delivery.category.newVehicle')}</p>${v.logo ? `<img class="dl-hlogo" alt="" src="${esc(v.logo)}">` : ''}
      <h2><span>${esc(v.brandName || '')}</span>${esc(v.model || v.name)}</h2>
      <dl><dt>${th('delivery.hero.power')}</dt><dd>${th('car.unit.ps', { n: String(c.ps) })}</dd><dt>${th('delivery.hero.topSpeed')}</dt><dd>${th('common.unit.kmh', { n: String(c.vmax) })}</dd><dt>0–100</dt><dd>${th('common.unit.seconds', { n: () => dez(c.t100, 0, 2) })}</dd></dl>
      <p class="dl-swipe">${th('delivery.hero.swipe')}</p><button class="carbtn go wide dl-next">${th('common.next')}</button>`;
    hero.hidden = false;
    // Vorschaubild für die Übersicht (echtes Modell)
    later(300, () => {   // kleines Vorschaubild des echten Modells für die Übersicht
      try {
        renderer.render(S.scene, S.cam);
        const src = renderer.domElement, c = document.createElement('canvas'), w = 240, h = Math.round(240 * Math.min(1, src.height / src.width));
        c.width = w; c.height = h;
        const sc = Math.max(w / src.width, h / src.height), sw = w / sc, sh = h / sc;
        c.getContext('2d').drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h);
        st.thumbs[r.key] = c.toDataURL('image/jpeg', 0.75);
      } catch { /* egal */ }
    });
    st.orbit = true;
    await new Promise((res) => { hero.querySelector('.dl-next').onclick = () => { sfx.tap(); res(); }; }).then(alive);
    st.orbit = false;
    hero.hidden = true;
    if (st.engine) { st.engine.stop(); st.engine = null; }
    onCarReady && onCarReady(r.key);
  }
  const alive = () => { if (!st || st.phase === 'sum') throw ABORT; };
  const wait = (ms) => (st && st.phase !== 'sum' ? new Promise((res) => later(ms, res)).then(alive) : Promise.reject(ABORT));

  // Übersicht
  function summary() {
    if (!st || st.phase === 'sum') return;
    const { el, rewards } = st;
    st.busy = true; st.phase = 'sum'; st.orbit = false; st.camT = null;
    st.timers.forEach(clearTimeout); st.timers = [];
    // ruhige Schlussansicht: Tor offen, letztes Auto steht im Licht
    st.S.top.intensity = Math.max(st.S.top.intensity, 10); st.S.back.intensity = 8; st.S.liftTo = 0.24;
    if (st.engine) { st.engine.stop(0.3); st.engine = null; }
    el.querySelectorAll('.dl-cards, .dl-hero, .dl-coins').forEach((x) => { x.hidden = true; });
    el.classList.add('sumv'); el.classList.remove('hero', 'focus');
    const cars = rewards.filter((r) => r.kind === 'car'), coins = rewards.filter((r) => r.kind === 'coins').reduce((a, r) => a + r.n, 0);
    const dias = rewards.filter((r) => r.kind === 'diamonds').reduce((a, r) => a + r.n, 0);
    const sum = el.querySelector('.dl-sum');
    sum.innerHTML = `<h2>${th('delivery.summary.title')}</h2><ul>
        ${coins ? `<li class="dl-sc"><b>${th('delivery.summary.coins', { count: coins })}</b></li>` : ''}
        ${dias ? `<li class="dl-sc dia"><b>${th('delivery.summary.diamonds', { count: dias })}</b></li>` : ''}
        ${cars.map((r) => { const v = vehicleInfo(r.key); return `<li class="dl-sv" style="--ta:${TIERS[r.tier].a}">${st.thumbs[r.key] ? `<img alt="" src="${st.thumbs[r.key]}">` : `<span class="dl-ph">${v.logo ? `<img alt="" src="${esc(v.logo)}">` : ''}</span>`}
          <span><b>${esc(v.brandName || '')} ${esc(v.model || v.name)}</b><small>${th('delivery.category.newVehicle')}</small></span>
          <button class="carbtn go" data-drive="${r.key}">${th('delivery.summary.driveNow')}</button></li>`; }).join('')}
      </ul>
      <div class="pbtns">${cars.length ? `<button class="carbtn" data-garage>${th('delivery.summary.toGarage')}</button>` : ''}<button class="carbtn ${cars.length ? '' : 'go wide'}" data-close-d>${th(cars.length ? 'common.close' : 'common.confirm')}</button></div>`;
    sum.hidden = false;
    sfx.done();
    sum.onclick = (e) => {
      const d = e.target.closest('[data-drive]'), gz = e.target.closest('[data-garage]'), cl = e.target.closest('[data-close-d]');
      if (d) end({ drive: d.dataset.drive }); else if (gz) end({ garage: true }); else if (cl) end({});
    };
  }
  function skip() {
    if (!st) return;
    // Überspringen: direkt zur Übersicht (Belohnungen sind längst gespeichert)
    summary();
  }
  function end(result) {
    if (!st) return;
    const s = st;
    st = null;
    s.timers.forEach(clearTimeout);
    if (s.engine) s.engine.stop(0.2);
    removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
    s.el.classList.add('out');
    setTimeout(() => s.el.remove(), 400);
    dropCar(s.carObj);
    dispose(s.S);
    s.opts.onDone && s.opts.onDone(result, s.rewards);
  }

  // Wischen: Fahrzeug im Hero Shot betrachten
  addEventListener('pointerdown', (e) => { if (st && st.orbit && !e.target.closest('button')) st.drag = { x: e.clientX, yaw: st.yaw }; });
  addEventListener('pointermove', (e) => { if (st && st.drag) st.yaw = st.drag.yaw + (e.clientX - st.drag.x) * 0.008; });
  addEventListener('pointerup', () => { if (st) st.drag = null; });

  // ---------------------------------------------------------------- pro Frame (nur solange aktiv)
  function frame(dt) {
    if (!st) return;
    const { S } = st;
    dt = Math.min(0.1, dt);
    st.t += dt;
    for (const a of st.anim) { a.t += dt; a.f(Math.min(1, a.t / a.dur)); }
    st.anim = st.anim.filter((a) => a.t < a.dur);
    // Kamera: weich zum nächsten Ziel
    const ct = st.camT;
    if (ct) {
      if (!ct.from) { ct.from = { pos: S.cam.position.clone(), look: S.lookAt.clone() }; ct.k = 0; }
      ct.k = Math.min(1, ct.k + dt / ct.dur);
      const e = easeIO(ct.k);
      S.cam.position.lerpVectors(ct.from.pos, ct.pos, e);
      S.lookAt.lerpVectors(ct.from.look, ct.look, e);
      if (ct.k >= 1 && ct.res) { const r = ct.res; ct.res = null; r(); }
    }
    if (st.orbit && st.carObj) {
      // Hero: leichtes Kreisen, Wischen dreht das Auto
      st.carObj.car.group.rotation.y += ((Math.PI + st.yaw + Math.sin(st.t * 0.25) * 0.12) - st.carObj.car.group.rotation.y) * Math.min(1, dt * 6);
    }
    S.cam.lookAt(S.lookAt);
    // Bildausschnitt nach oben schieben, wenn unten Texte liegen (Hero, Übersicht)
    S.lift += (S.liftTo - S.lift) * Math.min(1, dt * 3);
    if (S.lift > 0.002) S.cam.setViewOffset(innerWidth, innerHeight, 0, innerHeight * S.lift, innerWidth, innerHeight); else if (S.cam.view) S.cam.clearViewOffset();
    // Nebel zieht, Staub schwebt, LEDs atmen leicht
    for (const f of S.fogs) { f.m.position.x += f.v * dt; if (f.m.position.x > 4) f.m.position.x = -4; }
    S.dust.rotation.y += dt * 0.02; S.dust.position.y = Math.sin(st.t * 0.3) * 0.05;
    const breathe = 5 + Math.sin(st.t * 1.6) * 1.2; S.ledL.intensity = breathe; S.ledR.intensity = breathe;
    renderer.render(S.scene, S.cam);
  }

  return { start, frame, get active() { return !!st; } };
}
