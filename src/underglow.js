// HIGHWAY OVERDOSE – Unterbodenbeleuchtung (Neon) als Shader auf der Fahrbahn.
// Eine Fläche je Auto, zwei Zeichenvorgänge mit demselben Shader:
//   1. Licht auf dem Belag: multipliziert die Fahrbahnfarbe (dst · (1 + Licht)) – Asphalt, Fugen und Markierungen
//      bleiben sichtbar, dunkle Stellen werden nur aufgehellt, nichts brennt weiß aus.
//   2. Leuchten in der Luft: sehr schwach additiv, damit die Farbe auch auf fast schwarzem Asphalt erkennbar bleibt.
// Lichtquellen sind vier Leisten (Schweller links/rechts, vorn, hinten) aus den echten Modellmaßen (Reifen, Unterkante);
// Abstand zu jeder Leiste → drei Gauß-Schichten (Kern, Hauptlicht, Außenschein), weich vereinigt, mit Dithering.
// Dazu ein schwaches Punktlicht unter dem Auto für den Farbschimmer an Schwellern, Stoßfängern und Reifen.
import * as THREE from 'three';
import { t } from './i18n.js?v=20261230043120';

/** Tabellenzeile [Kennung, Name, …]: Der Name wird erst beim Lesen übersetzt und stimmt so auch nach einem Sprachwechsel */
const zeile = (k, key, ...rest) => Object.defineProperty([k, '', ...rest], 1, { get: () => t(key), enumerable: true });
// ---------------------------------------------------------------- Einstellungen (zentral)
export const UG = {
  presets: [
    zeile('neonrot', 'custom.color.neonRed', 0xff1a2e), zeile('eisblau', 'custom.color.iceBlue', 0x9fe6ff), zeile('electric', 'custom.color.electricBlue', 0x1f5bff), zeile('cyan', 'custom.color.cyan', 0x00e5ff),
    zeile('tuerkis', 'custom.color.turquoise', 0x00d9b0), zeile('giftgruen', 'custom.color.toxicGreen', 0x2bff3c), zeile('lime', 'custom.color.limeGreen', 0xa8ff1f), zeile('neonpink', 'custom.color.neonPink', 0xff2bd6),
    zeile('magenta', 'custom.color.magenta', 0xff00a8), zeile('violett', 'custom.color.violet', 0x8a2bff), zeile('orange', 'custom.color.orange', 0xff6a00), zeile('gold', 'custom.color.goldenYellow', 0xffc21a),
    zeile('weiss', 'custom.color.pureWhite', 0xf4f8ff), zeile('warmweiss', 'custom.color.warmWhite', 0xffd9a0),
  ],
  modes: [zeile('static', 'glow.mode.static'), zeile('breath', 'glow.mode.breathing'), zeile('rainbow', 'glow.mode.rainbow'), zeile('wave', 'glow.mode.wave'), zeile('dual', 'glow.mode.dualColor'), zeile('speed', 'glow.mode.speed')],
  // Battle-Pass-Modi: [Modus, Name, Pass-Belohnung, feste Farbe (true) oder eigene Farben]
  passModes: [zeile('pulse', 'glow.mode.pulse', 'ug_pulse', false), zeile('cycle', 'glow.mode.colorCycle', 'ug_cycle', false), zeile('glut', 'glow.mode.ember', 'ug_glut', true), zeile('police', 'glow.mode.policeFlash', 'ug_police', true), zeile('nightblue', 'glow.mode.nightBlue', 'ug_nightblue', true)],
  defaultInt: 75,
  // Licht auf dem Belag (Faktor, Nacht/Tag) und Leuchten in der Luft
  mulNight: 1.0, mulDay: 0.45, addNight: 0.55, addDay: 0.09,
  // Breite der drei Schichten (m) bei normaler Bodenfreiheit (0,14 m); tiefer = enger und kräftiger, höher = weiter und weicher
  core: 0.16, main: 0.5, outer: 1.15,
  breathHz: 0.32, rainbowSec: 9, waveSec: 1.9,
};
const LEGACY = { blau: 0x2f7bff, rot: 0xff2a3a, gruen: 0x22ff77, lila: 0xb04bff, weiss: 0xffffff };
const MODES = new Set([...UG.modes.map((m) => m[0]), ...UG.passModes.map((m) => m[0])]);

/** gespeicherte Einstellungen prüfen (ältere Spielstände, kaputte Werte) */
export function sanitizeUg(u, legacySel) {
  const hexOk = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffff;
  const leg = legacySel && LEGACY[legacySel];
  const o = u && typeof u === 'object' ? u : {};
  return {
    on: typeof o.on === 'boolean' ? o.on : !!leg,
    hex: hexOk(o.hex) ? o.hex : (leg || 0x1f5bff),
    hex2: hexOk(o.hex2) ? o.hex2 : 0xff2bd6,
    sat: Number.isFinite(o.sat) ? Math.min(1, Math.max(0, o.sat)) : 1,
    int: Number.isFinite(o.int) ? Math.min(100, Math.max(0, Math.round(o.int))) : UG.defaultInt,
    mode: MODES.has(o.mode) ? o.mode : 'static',
  };
}

// ---------------------------------------------------------------- Shader (gemeinsam für alle Autos)
const VERT = `
uniform vec2 uHalf;
varying vec2 vP;
void main() {
  vP = position.xy * uHalf * 2.0;         // Meter; Fläche liegt in x/y, wird um -90° gekippt: y = -z (vorn negativ)
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAG = `
uniform vec2 uHalf;          // halbe Flächengröße (m)
uniform vec4 uSide;          // x der Schweller, z vorn, z hinten, –
uniform vec4 uBars;          // z Frontleiste, z Heckleiste, halbe Leistenbreite, Mitte-Abschwächung
uniform vec3 uSig;           // Kern, Haupt, Außen
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uDual;
uniform float uGain;         // Gesamtstärke (Schieberegler, Modus, Tageszeit)
uniform vec2 uWave;          // Position (m, entlang z), Stärke
uniform float uWet;          // nasse Fahrbahn: längere Lichtfahnen
uniform float uAdd;          // 0 = Licht auf dem Belag, 1 = Leuchten in der Luft
varying vec2 vP;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// drei weiche Schichten zu einer Leiste im Abstand d
float layers(float d) {
  float c = exp(-pow(d / uSig.x, 2.0));
  float m = exp(-pow(d / uSig.y, 2.0));
  float o = exp(-pow(d / uSig.z, 2.0));
  return uAdd > 0.5 ? (0.6 * c + 0.35 * m + 0.3 * o) : (1.0 * c + 0.6 * m + 0.18 * o);
}
void main() {
  vec2 p = vec2(vP.x, -vP.y);                       // p.y = z im Auto (vorn negativ)
  float stretch = 1.0 + uWet * 0.9;
  // Schweller links/rechts: Strecke zwischen den Achsen
  float dzS = max(max(uSide.y - p.y, p.y - uSide.z), 0.0) / stretch;
  float dS = length(vec2(abs(p.x) - uSide.x, dzS));
  // Front- und Heckleiste: Strecke quer unter dem Stoßfänger
  float dxB = max(abs(p.x) - uBars.z, 0.0);
  float dF = length(vec2(dxB, (p.y - uBars.x) / stretch));
  float dR = length(vec2(dxB, (p.y - uBars.y) / stretch));
  float s = layers(dS) + 0.62 * layers(dF) + 0.8 * layers(dR);
  float L = 1.0 - exp(-s * 1.15);                    // weiche Vereinigung: keine hellen Überlappungen
  // unter der Wagenmitte etwas weniger (dort sind keine Leisten)
  float inner = (1.0 - smoothstep(uSide.x * 0.2, uSide.x * 0.95, abs(p.x))) * (1.0 - smoothstep(uSide.z * 0.2, uSide.z, abs(p.y)));
  L *= 1.0 - uBars.w * inner;
  // Welle von vorn nach hinten
  L *= 1.0 + uWave.y * (1.15 * exp(-pow((p.y - uWave.x) / 1.1, 2.0)) - 0.35);
  // Rand der Fläche: unsichtbar ausblenden (rund, nicht rechteckig)
  vec2 q = abs(p) / uHalf;
  L *= 1.0 - smoothstep(0.72, 1.0, length(max(q - 0.55, 0.0)) / 0.45 + max(max(q.x, q.y) - 1.0, 0.0));
  vec3 col = mix(uColA, uColB, uDual * smoothstep(uSide.y * 0.7, uSide.z * 0.7, p.y));
  vec3 c = col * L * uGain;
  c += (hash(gl_FragCoord.xy) - 0.5) / 255.0;        // gegen Farbstufen
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;

function material(add) {
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uHalf: { value: new THREE.Vector2(1, 1) }, uSide: { value: new THREE.Vector4() }, uBars: { value: new THREE.Vector4() },
      uSig: { value: new THREE.Vector3(0.16, 0.5, 1.15) }, uColA: { value: new THREE.Color() }, uColB: { value: new THREE.Color() },
      uDual: { value: 0 }, uGain: { value: 0 }, uWave: { value: new THREE.Vector2(0, 0) }, uWet: { value: 0 }, uAdd: { value: add ? 1 : 0 },
    },
    transparent: true, depthWrite: false, toneMapped: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  if (add) m.blending = THREE.AdditiveBlending;
  else {
    // Ergebnis = Fahrbahn · (1 + Licht): Struktur bleibt, keine weißen Flächen
    m.blending = THREE.CustomBlending;
    m.blendEquation = THREE.AddEquation;
    m.blendSrc = THREE.DstColorFactor;
    m.blendDst = THREE.OneFactor;
  }
  return m;
}
const geo = new THREE.PlaneGeometry(1, 1, 1, 1);

/** Maße aus dem Modell: Spur, Achsen, Unterkante (funktioniert für jedes neue Modell automatisch) */
function measure(car) {
  if (car.ugDims) return car.ugDims;
  const bb = (m) => { if (!m || !m.geometry) return null; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); return m.geometry.boundingBox; };
  const len = car.len, wid = car.wid;
  const tire = bb(car.meshes && car.meshes.tire), paint = bb(car.meshes && car.meshes.paint);
  let r = 0.33, zf = -len * 0.31, zr = len * 0.31;
  if (tire) {
    r = Math.max(0.2, Math.min(0.5, (tire.max.y - tire.min.y) / 2));
    zf = tire.min.z + r; zr = tire.max.z - r;
  }
  const clear = paint ? Math.max(0.06, Math.min(0.45, paint.min.y)) : 0.14;
  return (car.ugDims = { len, wid, r, zf, zr, clear });
}

/** Unterbodenbeleuchtung am Auto anlegen bzw. aktualisieren (u: gespeicherte Einstellungen) */
export function setUnderglow(car, u) {
  if (!car || !car.group) return;
  u = sanitizeUg(u);
  if (!car.ug) {
    const d = measure(car);
    const mk = (add) => {
      const m = new THREE.Mesh(geo, material(add));
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.025;
      m.renderOrder = add ? 3 : 2;
      m.frustumCulled = false;
      car.group.add(m);
      return m;
    };
    const mul = mk(false), add = mk(true);
    // Farbschimmer an Schwellern, Stoßfängern und Reifen
    // Punktlicht kostet auf jedem Material etwas: auf Android weglassen (Farbschimmer am Auto entfällt dort)
    const light = new THREE.PointLight(0xffffff, 0, Math.max(2.2, d.wid * 1.2), 2);
    light.position.set(0, Math.max(0.05, d.clear * 0.5), 0);
    if (!lowEnd) car.group.add(light);
    car.ug = { mul, add, light, d, set: null, t: 0, wave: 0, spd: 0, env: { night: 1, wet: 0 }, gain: 0 };
  }
  car.ug.set = u;
  shape(car);
  colors(car, u.hex, u.hex2, u.sat);
  const vis = u.on && u.int > 0;
  car.ug.mul.visible = car.ug.add.visible = vis;
  if (!vis) car.ug.light.intensity = 0;
  tickUnderglow(car, 0);
}

/** Form an Fahrzeug und Höhe anpassen (Tieferlegung: car.lowerM) */
function shape(car) {
  const g = car.ug, d = g.d;
  const h = Math.max(0.04, d.clear - (car.lowerM || 0));
  const k = Math.min(1.6, Math.max(0.6, h / 0.14));         // 1 = normale Bodenfreiheit
  g.k = k;
  const sig = [UG.core * (0.8 + 0.25 * k), UG.main * (0.75 + 0.3 * k), UG.outer * (0.8 + 0.25 * k)];
  const ext = sig[2] * 2.6 + 0.3;
  for (const m of [g.mul, g.add]) {
    const U = m.material.uniforms;
    U.uSig.value.set(...sig);
    U.uHalf.value.set(d.wid / 2 + ext, d.len / 2 + ext);
    U.uSide.value.set(d.wid / 2 - 0.1, d.zf + d.r * 0.9, d.zr - d.r * 0.9, 0);
    U.uBars.value.set(-d.len / 2 + Math.max(0.25, (d.zf - d.r + d.len / 2) * 0.55), d.len / 2 - Math.max(0.25, (d.len / 2 - d.zr - d.r) * 0.55), d.wid * 0.33, 0.35);
    m.scale.set(U.uHalf.value.x * 2, U.uHalf.value.y * 2, 1);
  }
  g.light.position.y = Math.max(0.05, h * 0.55);
}

const tmpA = new THREE.Color(), tmpB = new THREE.Color();
/** Farbe für Licht: Helligkeit voll, Sättigung nach Wunsch, größter Kanal = 1 (bleibt kräftig, wird nicht rosa) */
function lightColor(out, hex, sat) {
  out.setHex(hex);
  const hsl = {}; out.getHSL(hsl);
  out.setHSL(hsl.h, Math.min(1, hsl.s * sat), Math.min(0.5, Math.max(hsl.l, 0.35)));
  const m = Math.max(out.r, out.g, out.b, 1e-3);
  return out.multiplyScalar(1 / m);
}
function colors(car, a, b, sat) {
  lightColor(tmpA, a, sat); lightColor(tmpB, b, sat);
  for (const m of [car.ug.mul, car.ug.add]) { m.material.uniforms.uColA.value.copy(tmpA); m.material.uniforms.uColB.value.copy(tmpB); }
  car.ug.light.color.copy(tmpA);
}

/**
 * pro Bild: Modus, Tageszeit, Nässe, Tempo (unabhängig von der Bildrate, alles zeitlich geglättet)
 * env: { night 0..1, wet 0..1, speed m/s }
 */
export function tickUnderglow(car, dt, env) {
  const g = car && car.ug;
  if (!g || !g.set) return;
  const u = g.set;
  if (!(u.on && u.int > 0)) return;
  if (env) {
    const a = 1 - Math.exp(-dt * 2.5);
    g.env.night += ((env.night ?? 1) - g.env.night) * a;
    g.env.wet += ((env.wet ?? 0) - g.env.wet) * a;
    g.spd += ((env.speed || 0) - g.spd) * (1 - Math.exp(-dt * 1.4));
  }
  if (car.lowerM !== g.lowerM) { g.lowerM = car.lowerM; shape(car); }
  g.t += dt;
  const base = u.int / 75;                                     // 75 % = Standard
  let mod = 1, wave = 0, dual = u.mode === 'dual' ? 1 : 0;
  if (u.mode === 'breath') mod = 0.62 + 0.38 * (0.5 - 0.5 * Math.cos(g.t * Math.PI * 2 * UG.breathHz));
  else if (u.mode === 'speed') mod = 0.3 + 0.85 * Math.min(1, Math.max(0, (g.spd * 3.6) / 260));
  else if (u.mode === 'wave') {
    const span = g.d.len + 3, ph = (g.t / UG.waveSec) % 1;
    g.wave = -span / 2 + ph * span; wave = 0.85;
  }
  // Battle-Pass-Modi
  let pcol = null;
  if (u.mode === 'pulse') {                                   // Herzschlag: zwei kurze Schläge
    const ph = (g.t * 1.1) % 1, d2 = ph - 0.2;
    mod = 0.3 + 0.95 * Math.min(1, Math.exp(-ph * 12) + (d2 >= 0 ? 0.8 * Math.exp(-d2 * 12) : 0));
  } else if (u.mode === 'cycle') {                            // weicher Wechsel zwischen den beiden Farben
    const k = 0.5 - 0.5 * Math.cos(g.t * Math.PI * 2 / 4.5);
    lightColor(tmpA, u.hex, u.sat); lightColor(tmpB, u.hex2, u.sat); pcol = tmpA.lerp(tmpB, k);
  } else if (u.mode === 'glut') {                             // glimmende Kohle: Orange bis Rot, unruhig
    const nz = (Math.sin(g.t * 7.3) + Math.sin(g.t * 11.1 + 1) + Math.sin(g.t * 3.7 + 2)) / 3;
    tmpA.setHex(0xff2a0a).lerp(tmpB.setHex(0xff9a1a), 0.5 + 0.5 * nz); pcol = tmpA; mod = 0.72 + 0.28 * nz;
  } else if (u.mode === 'police') {                           // Blau-Blau, Rot-Rot mit kurzen Pausen
    const st = Math.floor(g.t * 9) % 8;
    pcol = tmpA.setHex(st < 4 ? 0x1f4dff : 0xff1020); mod = st % 2 ? 0.08 : 1.15;
  } else if (u.mode === 'nightblue') {                        // tiefes Nachtblau mit langsamem Schimmer
    pcol = tmpA.setHex(0x2236ff); mod = 0.82 + 0.18 * Math.sin(g.t * 0.9);
    const span = g.d.len + 3; g.wave = -span / 2 + ((g.t / 4.2) % 1) * span; wave = 0.35;
  }
  if (pcol) { for (const x of [g.mul, g.add]) x.material.uniforms.uColA.value.copy(pcol); g.light.color.copy(pcol); }
  if (u.mode === 'rainbow') {
    tmpA.setHSL((g.t / UG.rainbowSec) % 1, Math.max(0.6, u.sat), 0.5);
    const m = Math.max(tmpA.r, tmpA.g, tmpA.b, 1e-3); tmpA.multiplyScalar(1 / m);
    for (const x of [g.mul, g.add]) x.material.uniforms.uColA.value.copy(tmpA);
    g.light.color.copy(tmpA);
  }
  // tiefer = kräftigerer Kern, höher = weicher
  const hk = 1.18 - 0.2 * g.k;
  const n = g.env.night;
  const gain = Math.min(1.45, base) * mod * hk;
  const mul = (UG.mulDay + (UG.mulNight - UG.mulDay) * n) * (1 + g.env.wet * 0.25);
  const add = (UG.addDay + (UG.addNight - UG.addDay) * n) * (1 + g.env.wet * 0.6);
  for (const [m, f] of [[g.mul, mul], [g.add, add]]) {
    const U = m.material.uniforms;
    U.uGain.value = gain * f;
    U.uDual.value = dual;
    U.uWave.value.set(g.wave, wave);
    U.uWet.value = g.env.wet;
  }
  g.light.intensity = (lowEnd ? 0 : 1) * gain * (0.35 + 0.9 * n);
}
export const lowEnd = typeof navigator !== 'undefined' && (/Android/i.test(navigator.userAgent) || (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 4) <= 2);
