// Werkstoffe der Ego-Perspektive. Grundsatz: möglichst wenige Zeichenaufrufe und keine Bilder, die je Bild neu
// hochgeladen werden. Der ganze Innenraum hat EIN Material: jede Fläche trägt eine Werkstoffnummer (0–15), Farbe,
// Rauheit und Oberflächenmuster stehen in Tabellen. Dadurch kostet eine andere Innenfarbe nichts und jedes neue
// Auto benutzt dieselben, schon übersetzten Programme.
import * as THREE from 'three';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** Werkstofftabelle: [Farbe, Rauheit, Metall, Musterlage in detail.png, Kachelgröße in m, Musterstärke] */
export const WERKSTOFFE = [
  ['#2b2a2c', 0.62, 0, 1, 0.075, 0.45], ['#262527', 0.46, 0, 1, 0.06, 0.4], ['#1d1c1e', 0.58, 0, 2, 0.026, 0.8], ['#c4112c', 0.5, 0, 1, 0.07, 0.5],
  ['#252527', 0.66, 0, 1, 0.05, 0.35], ['#08080a', 0.12, 0, 0, 1, 0], ['#070708', 0.9, 0, 0, 1, 0], ['#c9cbd0', 0.32, 1, 4, 0.10, 0.4],
  ['#e2e4e8', 0.12, 1, 0, 1, 0], ['#3a3b3f', 0.3, 0.25, 3, 0.034, 0.5], ['#3b393b', 0.96, 0, 5, 0.05, 0.6], ['#d8d4cc', 0.6, 0, 6, 0.011, 0.8],
  ['#e9ebef', 0.25, 0.55, 7, 1, 0.4], ['#161618', 0.85, 0, 5, 0.03, 0.4], ['#ff2b43', 0.4, 0, 0, 1, 0], ['#000000', 0.5, 0, 0, 1, 0],
];

/** Uniforms, die alle Innenraumteile gemeinsam haben (ein Objekt: einmal je Bild setzen genügt) */
export function innenUniforms(detail) {
  const u = {
    uFarbe: { value: WERKSTOFFE.map((w) => new THREE.Color(w[0])) },
    uArt: { value: WERKSTOFFE.map((w) => new THREE.Vector4(w[1], w[2], w[3], w[4])) },
    uMuster: { value: WERKSTOFFE.map((w) => w[5]) },
    uDetail: { value: detail },
    uSonne: { value: V3(0, 1, 0) },                        // Richtung zur Sonne in Fahrzeugkoordinaten
    uScheibe: { value: new THREE.Vector4(1.57, -0.35, 0.80, 1.02) },   // Dachkante y, z; halbe Innenbreite; Fensterunterkante
    uLaub: { value: new THREE.Vector2(0, 0) },             // wandernder Schatten: Weg in m, Stärke
    uHimmel: { value: 1 },                                 // Helligkeit von oben (Lkw neben dir, Brücke, Tunnel)
    uAuge: { value: 1 },                                   // Blendenöffnung des Auges: am Tag wird der Innenraum aufgehellt, sonst wäre er neben dem Himmel schwarz
    uBand: { value: V3(0.93, -0.95, 0) },                  // Lage des Lichtbands (y, z)
    uBandL: { value: V3(0, 0, 0) }, uBandR: { value: V3(0, 0, 0) },    // Lichtfarbe links und rechts, scheint auf das Armaturenbrett
    uGlut: { value: V3(1.0, 0.2, 0.012) },                 // Konturlicht (Werkstoff 15)
  };
  return u;
}

/** Innenraum-Material. Vertexdaten „daten“: x Himmelsanteil, y Fugen, z Werkstoffnummer/255 */
export function innenMaterial(u) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 });
  m.name = 'cockpit'; m.userData.zuAuto = { value: new THREE.Matrix4() };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 daten; attribute vec2 uvm; uniform mat4 uZuAuto; varying vec2 vUvm; varying vec2 vSch; flat varying float vId; varying vec3 vLok;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUvm = uvm; vSch = daten.xy; vId = floor(daten.z * 255.0 + 0.5); vLok = (uZuAuto * vec4(position, 1.0)).xyz;');
    s.uniforms.uZuAuto = m.userData.zuAuto;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform vec3 uFarbe[16]; uniform vec4 uArt[16]; uniform float uMuster[16]; uniform highp sampler2DArray uDetail;
        uniform vec3 uSonne, uBand, uBandL, uBandR, uGlut; uniform vec4 uScheibe; uniform vec2 uLaub; uniform float uHimmel, uAuge;
        varying vec2 vUvm; varying vec2 vSch; flat varying float vId; varying vec3 vLok; vec3 cDet; float cMus;
        ${WEICH} ${Q2}
        float cHash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
        float cLaub(float z) { float x = z * 0.036, i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(cHash(i), cHash(i + 1.0), f); }
        /* fällt Sonne durch Front- oder Seitenscheibe auf diesen Punkt? Gerechnet gegen Dachkante, Holme und Fensterkante: der Lichtfleck wandert mit */
        float cSonne() {
          float sy = max(uSonne.y, 0.05); vec3 h = vLok + uSonne * ((uScheibe.x - vLok.y) / sy);
          float vorn = weich(uScheibe.y + 0.05, uScheibe.y - 0.05, h.z) * weich(uScheibe.z, uScheibe.z - 0.09, abs(h.x));
          float t = ((uSonne.x < 0.0 ? -uScheibe.z : uScheibe.z) - vLok.x) / (abs(uSonne.x) < 0.02 ? 0.02 : uSonne.x); vec3 q = vLok + uSonne * t;
          float seite = weich(uScheibe.w - 0.02, uScheibe.w + 0.05, q.y) * weich(uScheibe.x, uScheibe.x - 0.08, q.y) * weich(-0.62, -0.50, q.z);
          return max(vorn, seite) * weich(0.02, 0.12, uSonne.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int cId = int(vId + 0.5); vec4 cArt = uArt[cId]; cMus = uMuster[cId];
        cDet = texture(uDetail, vec3(vUvm / cArt.w, cArt.z)).rgb; diffuseColor.rgb = cId == 11 ? mix(uFarbe[0], uFarbe[11], weich(0.15, 0.6, cDet.b)) : uFarbe[cId] * cDet.b;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(cArt.x + (1.0 - cDet.b) * 0.25, 0.05, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = cArt.y;')
      .replace('#include <normal_fragment_maps>', `if (cMus > 0.0) {
          vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vUvm), s1 = dFdy(vUvm);
          vec3 a = cross(q1, normal), b = cross(normal, q0), T = a * s0.x + b * s1.x, B = a * s0.y + b * s1.y; float g = max(dot(T, T), dot(B, B));
          vec2 n = (cDet.rg * 2.0 - 1.0) * cMus * (g > 0.0 ? inversesqrt(g) : 0.0); normal = normalize(normal + T * n.x + B * n.y);
        }`)
      .replace('#include <aomap_fragment>', `
        float cH = clamp(vSch.x * 1.7, 0.0, 1.0), cF = 0.30 + 0.70 * vSch.y, cS = cSonne() * mix(1.0, weich(0.30, 0.62, cLaub(uLaub.x - vLok.z)), uLaub.y) * uHimmel;
        reflectedLight.directDiffuse *= cS * cF; reflectedLight.directSpecular *= cS * cF;
        reflectedLight.indirectDiffuse *= (0.22 + 1.15 * cH) * cF * (0.35 + 0.65 * uHimmel) * uAuge * vec3(1.10, 1.0, 0.84); reflectedLight.indirectSpecular *= (0.06 + 0.94 * cH) * cF * (0.3 + 0.7 * uHimmel) * mix(1.0, uAuge, 0.4) * vec3(1.12, 1.0, 0.80);
        { float d = length(vec2(vLok.y - uBand.x, vLok.z - uBand.y)); vec3 l = mix(uBandL, uBandR, weich(-0.75, 0.05, vLok.x)); reflectedLight.indirectDiffuse += l * diffuseColor.rgb * cF * 0.55 / (1.0 + d * d * 60.0); }
        if (cId == 15) totalEmissiveRadiance += uGlut;`);
  };
  m.customProgramCacheKey = () => 'cockpit';
  return m;
}

const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// smoothstep mit vertauschten Grenzen ist in GLSL nicht festgelegt (manche Handy-GPUs liefern dann Unsinn): eigene Fassung, die beide Richtungen kann
export const WEICH = 'float weich(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }';
const Q2 = 'float q2(float x) { return x * x; } vec2 q2(vec2 x) { return x * x; }';      // pow() mit negativer Basis ist in GLSL nicht erlaubt
const ENDE = '\n#include <colorspace_fragment>\n';

// ---------------------------------------------------------------- Instrumente
const BR = 1024, HO = 896, W135 = 0.75 * Math.PI;      // 0–512 Tafel, 512–640 Ziffern, 640–896 vier kleine Uhren
/** Anordnungen der Tafel. Maße in Tafelhöhen: x 0–2, y 0–1. Uhr: [x, y, Radius]; Zahl/Gang/Kilometer: [x, y, Ziffernhöhe]; blink: [y, Mitte, Abstand]; nitro: [x, y, halbe Breite, halbe Höhe]; balken (Drehzahl): [x0, x1, y, halbe Höhe] */
export const TAFELN = {
  zwei: { a: [0.5, 0.5, 0.5], b: [1.5, 0.5, 0.5], zahl: [0.5, 0.735, 0.215], gang: [1.5, 0.735, 0.25], km: [1.5, 0.335, 0.092], blink: [0.10, 1, 0.095], nitro: [1, 0.80, 0.012, 0.15], balken: [0, 0, -9, 0] },
  mitte: { a: [0.255, 0.55, 0.245], b: [1, 0.5, 0.5], zahl: [1, 0.735, 0.20], gang: [1.745, 0.55, 0.30], km: [1, 0.335, 0.086], blink: [0.14, 1, 0.60], nitro: [1.745, 0.90, 0.10, 0.018], balken: [0, 0, -9, 0] },
  tempo: { a: [1, 0.5, 0.5], b: [0.255, 0.55, 0.245], zahl: [1, 0.735, 0.20], gang: [1.745, 0.55, 0.30], km: [1, 0.335, 0.086], blink: [0.14, 1, 0.60], nitro: [1.745, 0.90, 0.10, 0.018], balken: [0, 0, -9, 0] },
  schirm: { a: [0, 0, 0], b: [0, 0, 0], zahl: [1, 0.60, 0.44], gang: [1.66, 0.58, 0.34], km: [0.36, 0.86, 0.085], blink: [0.60, 1, 0.42], nitro: [0.17, 0.56, 0.018, 0.17], balken: [0.12, 1.88, 0.155, 0.060] },
  breit: { a: [0, 0, 0], b: [0, 0, 0], zahl: [0.52, 0.40, 0.50], gang: [1.60, 0.40, 0.50], km: [1.16, 0.20, 0.085], blink: [0.44, 1.16, 0.13], nitro: [1.16, 0.62, 0.16, 0.018], balken: [0.12, 1.88, 0.885, 0.055] },
  gang: { a: [0, 0, 0], b: [0, 0, 0], zahl: [0.39, 0.56, 0.32], gang: [1, 0.61, 0.60], km: [1.58, 0.46, 0.085], blink: [0.60, 1, 0.27], nitro: [1.58, 0.68, 0.20, 0.020], balken: [0.12, 1.88, 0.135, 0.050] },
};
/** Anordnung und Farben an den Shader geben */
export function tafelStellen(u, { art = 'zwei', bogen = 1, nadel = '#ff6f3c', ziffern = '#ffffff', kmFarbe = '#ffc489' }, rot) {
  const L = TAFELN[art]; for (const k of ['a', 'b', 'zahl', 'gang', 'km', 'blink']) u[`o_${k}`].value.fromArray(L[k]); u.o_nitro.value.fromArray(L.nitro); u.o_balken.value.fromArray(L.balken);
  u.bogen.value = bogen; u.rot.value = rot; u.nadel.value.set(nadel); u.zfarbe.value.set(ziffern); u.kmf.value.set(kmFarbe);
}
/** Zifferblätter EINMAL zeichnen; Zeiger, Bogen, Ziffern, Blinker setzt danach nur noch der Shader */
export function zifferblatt({ vmax, vschritt, drehMax, rot, art = 'zwei', farbe = '#ff7d1e', hell = '#ffe9d2', blatt = ['#1f1e21', '#101013', '#060607'], grundton, rotFarbe = '#ff4a30' }) {
  const L = TAFELN[art];
  const c = document.createElement('canvas'); c.width = BR; c.height = HO; const x = c.getContext('2d'), F = '"Barlow Condensed", sans-serif';
  x.fillStyle = grundton || '#070708'; x.fillRect(0, 0, BR, 512); x.fillStyle = '#070708'; x.fillRect(0, 512, BR, HO - 512); x.fillStyle = '#000'; x.fillRect(0, 512, BR, 128);      /* Ziffern sind eine Maske: Grund muss ganz schwarz sein, sonst sieht man Kästchen */
  const uhr = ([ox, oy, or], max, schritt, unter, einheit, ab) => {      // eng = kleine Uhr am Rand: wenige, große Zahlen, keine Einheit
    if (!or) return; x.save(); x.translate(ox * 512, oy * 512); x.scale(or * 2, or * 2); x.translate(0, -256); const mx = 0, M = 256, R = 250, eng = or < 0.35, w = (v) => -Math.PI / 2 - W135 + 2 * W135 * v / max;
    const g = x.createRadialGradient(mx, M * 0.9, 20, mx, M, R); g.addColorStop(0, blatt[0]); g.addColorStop(0.7, blatt[1]); g.addColorStop(1, blatt[2]); x.fillStyle = g; x.beginPath(); x.arc(mx, M, R, 0, 7); x.fill();
    if (ab) { x.strokeStyle = rotFarbe; x.lineWidth = 15; x.beginPath(); x.arc(mx, M, 234, w(ab), w(max)); x.stroke(); }
    for (let v = 0, i = 0; v <= max + 1e-6; v += schritt / unter, i++) {
      const h = i % unter === 0, a = w(v), r1 = 243, r0 = h ? 206 : 224; x.strokeStyle = ab && v >= ab ? rotFarbe : h ? hell : farbe; x.lineWidth = h ? (eng ? 12 : 8) : 4; if (eng && !h) continue;
      x.beginPath(); x.moveTo(mx + Math.cos(a) * r0, M + Math.sin(a) * r0); x.lineTo(mx + Math.cos(a) * r1, M + Math.sin(a) * r1); x.stroke();
    }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${eng ? 88 : 58}px ${F}`; const jede = !eng ? 1 : Math.max(2, Math.ceil(max / schritt / 3)), mitZahl = ox === L.zahl[0] && !eng;
    for (let v = 0; v <= max + 1e-6; v += schritt * jede) { if (v > max * 0.955 && (mitZahl && v > 9 || eng)) break;      // die letzte Zahl klebte sonst an der Digitalzahl
      const a = w(v), rz = eng ? 142 : 166; x.fillStyle = ab && v >= ab ? rotFarbe : hell; x.fillText(String(v), mx + Math.cos(a) * rz, M + Math.sin(a) * rz + 3); }
    x.font = `600 30px ${F}`; x.fillStyle = farbe; if (!eng) x.fillText(mitZahl ? 'km/h' : einheit, mx, 446); x.restore();
  };
  if (art !== 'zwei' && !grundton) { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, blatt[1]); g.addColorStop(1, blatt[2]); x.fillStyle = g; x.fillRect(0, 0, BR, 512); }
  uhr(L.a, vmax, vschritt, 4, 'km/h', 0); uhr(L.b, drehMax, 1, 4, 'x1000', rot);
  if (art === 'mitte' || art === 'tempo') { const [gx, gy] = L.gang; if (grundton) { x.fillStyle = blatt[1]; x.beginPath(); x.arc(gx * 512, gy * 512, 122, 0, 7); x.fill(); } x.strokeStyle = farbe; x.lineWidth = 5; x.beginPath(); x.arc(gx * 512, gy * 512, 122, 0, 7); x.stroke(); }
  if (L.balken[3]) {
    const [x0, x1, y, h] = L.balken; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 40px ${F}`;
    for (let v = 0; v <= drehMax; v++) { const p = (x0 + (x1 - x0) * v / drehMax) * 512; x.fillStyle = v >= rot ? rotFarbe : hell; x.fillText(String(v), klemmeX(p), y > 0.5 ? (y - h) * 512 - 26 : (y + h) * 512 + 28); }
    x.font = `600 34px ${F}`; x.fillStyle = farbe; x.fillText('km/h', L.zahl[0] * 512, art === 'schirm' ? 446 : (L.zahl[1] + L.zahl[2] / 2) * 512 + 14); x.strokeStyle = farbe; x.globalAlpha = 0.55; x.lineWidth = 3;
    if (art === 'breit') for (const lx of [462, 726]) { x.beginPath(); x.moveTo(lx, 60); x.lineTo(lx, 330); x.stroke(); }
    if (art === 'gang') { x.lineWidth = 5; x.beginPath(); x.arc(512, 318, 168, 0.80 * Math.PI, 2.20 * Math.PI); x.stroke(); }
    if (art === 'schirm') for (const s of [-1, 1]) { x.beginPath(); x.moveTo(512 + s * 170, 220); x.lineTo(512 + s * 205, 320); x.lineTo(512 + s * 170, 440); x.stroke(); } x.globalAlpha = 1;
  }
  // vier kleine Uhren: Ladedruck, Öltemperatur, Wassertemperatur, Stoppuhr
  [['BAR', ['0', '1', '2'], 0.82], ['OIL °C', ['50', '100', '150'], 0.85], ['H2O °C', ['40', '80', '120'], 0.85], ['SEC', null, 0]].forEach(([name, z, ab], i) => {
    const cx = i * 256 + 128, cy = 768, w = (t) => z ? -Math.PI / 2 - W135 + 2 * W135 * t : -Math.PI / 2 + 2 * Math.PI * t, n = z ? 10 : 12; const g = x.createRadialGradient(cx, cy, 8, cx, cy, 126); g.addColorStop(0, blatt[0]); g.addColorStop(1, blatt[2]); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, 128, 0, 7); x.fill();
    for (let k = 0; k <= n; k++) { const a = w(k / n), gross = z ? k % 5 === 0 : k % 3 === 0; x.strokeStyle = z && k / n >= ab ? rotFarbe : gross ? hell : farbe; x.lineWidth = gross ? 12 : 6; x.beginPath(); x.moveTo(cx + Math.cos(a) * (gross ? 94 : 104), cy + Math.sin(a) * (gross ? 94 : 104)); x.lineTo(cx + Math.cos(a) * 119, cy + Math.sin(a) * 119); x.stroke(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = hell; x.font = `700 48px ${F}`; (z || ['60', '15', '30', '45']).forEach((t, k) => { if (z && k === 1) return; /* oben steht meist der Zeiger */  const a = w(z ? k / 2 : k / 4); x.fillText(t, cx + Math.cos(a) * 66, cy + Math.sin(a) * 66 + 2); });
    x.fillStyle = farbe; x.font = `700 36px ${F}`; if (z) x.fillText(name.replace(' °C', ''), cx, cy + 94);
  });
  // Ziffernreihe für den Shader: 0–9, N, Strich
  x.font = `700 128px ${F}`; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) x.fillText('0123456789N-'[i], (i + 0.5) * BR / 12, 582);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
const klemmeX = (p) => Math.max(26, Math.min(BR - 26, p));
export function anzeigeMaterial(tex) {
  return new THREE.ShaderMaterial({
    name: 'cockpitAnzeige',
    uniforms: { t: { value: tex }, a: { value: new THREE.Vector2() }, zahl: { value: V3(0, 0, 0) }, gang: { value: 1 }, blink: { value: new THREE.Vector2() }, nitro: { value: new THREE.Vector2() }, hell: { value: 1 }, km: { value: 0 }, farbe: { value: new THREE.Color('#ff7d1e') }, schalt: { value: 0 },
      o_a: { value: V3(0.5, 0.5, 0.5) }, o_b: { value: V3(1.5, 0.5, 0.5) }, o_zahl: { value: V3(0.5, 0.735, 0.215) }, o_gang: { value: V3(1.5, 0.735, 0.25) }, o_km: { value: V3(1.5, 0.335, 0.092) }, o_blink: { value: V3(0.10, 1, 0.095) }, o_nitro: { value: new THREE.Vector4(1, 0.8, 0.012, 0.15) }, o_balken: { value: new THREE.Vector4(0, 0, -9, 0) },
      bogen: { value: 1 }, rot: { value: 0.9 }, nadel: { value: new THREE.Color('#ff6f3c') }, zfarbe: { value: new THREE.Color('#ffffff') }, kmf: { value: new THREE.Color('#ffc489') }, klein: { value: new THREE.Vector4() } },
    vertexShader: VS,
    fragmentShader: `${WEICH} ${Q2}
      uniform vec3 o_a, o_b, o_zahl, o_gang, o_km, o_blink, nadel, zfarbe, kmf; uniform vec4 o_nitro, o_balken, klein; uniform float bogen, rot;
      uniform sampler2D t; uniform vec2 a, blink, nitro; uniform vec3 zahl, farbe; uniform float gang, hell, km, schalt; varying vec2 vUv;
      const float W = 2.35619;
      float kante(float d, float w) { return 1.0 - weich(-w, w, d); }
      float ziffer(vec2 p, vec2 o, float h, float n) { vec2 q = (p - o) / vec2(h * 0.741, h) + 0.5; float in1 = step(0.0, n) * step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0); q = clamp(q, 0.0, 1.0); return in1 * textureLod(t, vec2((max(n, 0.0) + q.x) / 12.0, 0.58214 + q.y * 0.12857), 0.0).g; }
      vec3 uhr(vec2 q, float an, vec3 c, float w, float mitBogen) {
        float r = length(q), p = atan(q.x, -q.y);                                   // 0 = oben, im Uhrzeigersinn
        float bogen = kante(abs(r - 0.905) - 0.052, w) * step(-W, p) * kante(p - an, 0.015);
        c += mitBogen * farbe * bogen * (0.25 + 0.95 * weich(an - 1.6, an, p));
        float s = sin(an), k = cos(an); vec2 z = vec2(q.x * k + q.y * s, q.x * s - q.y * k);   // z.y läuft entlang des Zeigers
        float br = mix(0.050, 0.016, clamp(z.y / 0.86, 0.0, 1.0)), d = max(abs(z.x) - br, max(-0.20 - z.y, z.y - 0.88));
        c = mix(c, nadel, kante(d, w)); c += nadel * 0.28 * mitBogen * exp(-max(d, 0.0) * 22.0);
        return mix(c, vec3(0.035) + 0.05 * weich(0.17, 0.0, length(q + vec2(0.04, 0.05))), kante(r - 0.15, w));
      }
      float pfeil(vec2 p) { p.x = abs(p.x) < 9.0 ? p.x : 0.0; float kopf = max(abs(p.y) - (0.055 - max(p.x, 0.0) * 1.0), -p.x); float schaft = max(abs(p.y) - 0.024, max(p.x, -0.055 - p.x)); return min(kopf, schaft); }
      void main() {
        vec2 p = vUv;
        if (p.y > 1.0001) {                                                          // kleine Uhren neben der Tafel
          float nr = min(floor(p.x * 4.0), 3.0); vec2 q = vec2((p.x * 4.0 - nr) * 2.0 - 1.0, (p.y - 1.0) * 4.0 - 1.0); vec3 k = texture2D(t, vec2(p.x, (640.0 + (p.y - 1.0) * 512.0) / 896.0)).rgb;
          gl_FragColor = vec4(uhr(q, nr < 0.5 ? klein.x : nr < 1.5 ? klein.y : nr < 2.5 ? klein.z : klein.w, k, max(fwidth(q.y), 0.01), 0.0) * hell, 1.0);${ENDE}
          return;
        }
        vec3 c = texture2D(t, vec2(p.x, p.y * 0.571428)).rgb; float w = max(fwidth(p.y) * 2.0, 0.004); vec2 g = vec2(p.x * 2.0, p.y);
        vec2 qa = (g - o_a.xy) / max(o_a.z, 0.001), qb = (g - o_b.xy) / max(o_b.z, 0.001); if (o_b.z > 0.0 && dot(qb, qb) < 1.04) c = uhr(qb, a.y, c, w * 0.5 / o_b.z, bogen); else if (o_a.z > 0.0 && dot(qa, qa) < 1.04) c = uhr(qa, a.x, c, w * 0.5 / o_a.z, bogen);
        if (o_balken.w > 0.0) {                                                      // Drehzahl als Balken aus Segmenten
          float f = (g.x - o_balken.x) / (o_balken.y - o_balken.x), an = (a.y + W) / (2.0 * W), se = fract(f * 44.0), drin = step(0.0, f) * step(f, 1.0) * kante(abs(g.y - o_balken.z) - o_balken.w * (0.55 + 0.45 * f), w) * step(0.22, se);
          c = mix(c, (f > rot ? vec3(1.0, 0.07, 0.03) : mix(farbe, vec3(1.0), 0.25 * f)) * (f < an ? 1.0 : 0.10), drin);
        }
        float z = 0.0; for (int i = 0; i < 3; i++) z += ziffer(g, vec2(o_zahl.x + (float(i) - 1.0) * 0.484 * o_zahl.z, o_zahl.y), o_zahl.z, i == 0 ? zahl.x : i == 1 ? zahl.y : zahl.z);
        z += ziffer(g, o_gang.xy, o_gang.z, gang); c = mix(c, mix(zfarbe, vec3(1.0, 0.12, 0.05), schalt), min(z, 1.0));
        // Kilometerstand des Autos (echte Laufleistung aus der Karriere)
        float k = 0.0, rest = km; for (int i = 0; i < 6; i++) { float zi = mod(rest, 10.0); k += ziffer(g, vec2(o_km.x + (2.5 - float(i)) * 0.478 * o_km.z, o_km.y), o_km.z, floor(zi)); rest = floor(rest / 10.0); } c = mix(c, kmf, mix(0.95, 0.6, step(0.3, max(kmf.r, kmf.g))) * k);
        // Blinker und Nitro zwischen den Uhren
        c = mix(c, vec3(0.10, 1.0, 0.30), blink.x * kante(pfeil(vec2(-(g.x - o_blink.y + o_blink.z), g.y - o_blink.x)), 0.006)); c = mix(c, vec3(0.10, 1.0, 0.30), blink.y * kante(pfeil(vec2(g.x - o_blink.y - o_blink.z, g.y - o_blink.x)), 0.006));
        vec2 nd = g - o_nitro.xy; float nb = max(abs(nd.x) - o_nitro.z, abs(nd.y) - o_nitro.w), fuell = o_nitro.w > o_nitro.z ? step(o_nitro.w * (1.0 - 2.0 * nitro.x), nd.y) : step(nd.x, o_nitro.z * (2.0 * nitro.x - 1.0)); c = mix(c, mix(vec3(0.10), mix(vec3(0.20, 0.65, 1.0), vec3(1.0, 0.95, 0.9), nitro.y), fuell), kante(nb, 0.004));
        gl_FragColor = vec4(c * hell, 1.0);${ENDE}
      }`,
  });
}

// ---------------------------------------------------------------- Lichtband („Puls“): Gefahr, Serie, Nitro, Polizei in einer Linie
export function bandMaterial() {
  return new THREE.ShaderMaterial({
    name: 'cockpitBand',
    uniforms: { grund: { value: new THREE.Color() }, gefahr: { value: new THREE.Vector2() }, da: { value: new THREE.Vector2() }, polizei: { value: new THREE.Vector2() }, lauf: { value: new THREE.Vector2(0, 0) }, serie: { value: 0 }, mitte: { value: 0.294 } },
    vertexShader: VS,
    fragmentShader: `${WEICH} ${Q2}
      uniform vec3 grund; uniform vec2 gefahr, da, polizei, lauf; uniform float serie, mitte; varying vec2 vUv;
      void main() {
        float x = vUv.x - mitte, q = 1.0 - pow(abs(vUv.y * 2.0 - 1.0), 3.0), s = x / 0.27;              // s: −1 linker, 1 rechter Bildrand
        vec3 c = grund * (0.35 + 0.65 * weich(0.5 + serie * 0.5 + 0.05, 0.5 + serie * 0.5 - 0.02, abs(s)));                   // Serie: Band füllt sich von der Mitte nach außen
        c += vec3(0.25, 0.65, 1.0) * lauf.y * 2.2 * exp(-q2((fract(abs(s) * 0.6 - lauf.x) - 0.5) * 3.2));      // Nitro: Welle nach außen
        c = mix(c, vec3(0.05, 0.16, 1.0) * 3.2, polizei.x * weich(0.15, -0.35, s)); c = mix(c, vec3(0.70, 0.84, 1.0) * 2.4, polizei.y * weich(-0.15, 0.35, s));
        c = mix(c, vec3(1.0, 0.42, 0.10) * 1.5, 0.75 * max(da.x * weich(-0.55, -0.72, s), da.y * weich(0.72, 0.86, s)));      // jemand ist neben dir: ruhiger Schein am Rand
        // Nähe: Rot wächst vom Rand zur Mitte, davor wird das Band dunkel (Kontrast), vorn sitzt eine helle Spitze
        vec2 g = clamp(gefahr * 1.15, 0.0, 1.0), e = vec2(-1.08 + g.x * 0.98 - s, s - (1.08 - g.y * 0.98)), rot = clamp(e / 0.10, 0.0, 1.0) * step(0.02, g), nah = clamp((e + 0.30) / 0.30, 0.0, 1.0) * g;
        c *= 1.0 - 0.85 * max(nah.x, nah.y); c = mix(c, vec3(1.0, 0.004, 0.008) * 1.7, max(rot.x, rot.y));
        vec2 sp = exp(-q2((e - 0.05) / 0.045)) * g * g; c += vec3(1.0, 0.45, 0.35) * 2.0 * max(sp.x, sp.y);
        gl_FragColor = vec4(c * q, 1.0);
        #include <tonemapping_fragment>${ENDE}
      }`,
  });
}

// ---------------------------------------------------------------- Rückspiegel: gerechnetes Bild statt zweiter Weltdurchgang
export const SPIEGEL_AUTOS = 6;
export function spiegelMaterial() {
  return new THREE.ShaderMaterial({
    name: 'cockpitSpiegel',
    uniforms: { lage: { value: Array.from({ length: SPIEGEL_AUTOS }, () => new THREE.Vector4(0, 0, 0, 0)) }, lack: { value: Array.from({ length: SPIEGEL_AUTOS }, () => new THREE.Color()) }, weg: { value: 0 }, x: { value: 0 },
      himmel: { value: new THREE.Color() }, dunst: { value: new THREE.Color() }, strasse: { value: new THREE.Color() }, gruen: { value: new THREE.Color() }, tunnel: { value: 0 }, nacht: { value: 0 }, blau: { value: 0 }, wackel: { value: new THREE.Vector2() } },
    vertexShader: VS,
    // lage: x seitlich (Welt), y Abstand nach hinten, z Art (0 aus, 1 Auto, 2 Lkw, 3 Polizei), w Breite
    fragmentShader: `${WEICH} ${Q2}
      uniform vec4 lage[${SPIEGEL_AUTOS}]; uniform vec3 lack[${SPIEGEL_AUTOS}]; uniform float weg, x, nacht, blau, tunnel; uniform vec3 himmel, dunst, strasse, gruen; uniform vec2 wackel; varying vec2 vUv;
      float kasten(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
      float linie(float d, float w, float a) { return 1.0 - weich(w - a, w + a, abs(d)); }
      float rausch(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        vec2 p = vec2(-(vUv.x - 0.5) * 3.3, 0.36 - vUv.y) * 0.62 + wackel;            // Spiegelbild: rechts im Spiegel = rechts neben dir
        p.x = -p.x; float px = fwidth(p.y); vec3 c = mix(dunst, himmel, clamp(p.y * 4.0, 0.0, 1.0));
        float n = p.x * 26.0 + floor(weg / 40.0) * 0.37, i0 = floor(n), f0 = fract(n), baum = 0.012 + (0.030 * mix(rausch(i0), rausch(i0 + 1.0), f0 * f0 * (3.0 - 2.0 * f0)) + 0.012 * abs(sin(n * 5.3))) * weich(0.03, 0.4, abs(p.x)) + 0.05 * weich(0.1, 0.8, abs(p.x)); c = mix(c, mix(gruen * 0.55, dunst, 0.25), weich(px * 1.5, -px, p.y - baum));
        if (p.y < 0.0) {
          float z = 1.35 / max(-p.y, 0.004), X = x + p.x * z, a = z * px * 1.2, f = exp(-z * 0.012); vec3 s = strasse * (0.92 + 0.08 * rausch(floor((z + weg) * 0.5)));
          float str = step(fract((z + weg) / 18.0), 0.34) * (linie(X + 1.875, 0.08, a) + linie(X - 1.875, 0.08, a)) + linie(X + 5.6, 0.13, a) + linie(X - 5.6, 0.13, a);
          s = mix(s, vec3(0.75), clamp(str, 0.0, 1.0) * 0.85); s = mix(s, gruen, step(6.9, -X) + step(9.2, X)); s = mix(s, vec3(0.45), linie(X + 6.8, 0.12, a) + linie(X - 9.1, 0.12, a)); c = mix(dunst, s, f);
        }
        if (tunnel > 0.01) {                                                                               // Tunnel: Wand, Decke und zwei Lichterreihen statt Wiese und Himmel
          float zt = 5.2 / max(p.y, 0.004), zw = 7.6 / max(abs(p.x), 0.004), zz = min(zt, zw); vec3 w = vec3(0.23, 0.21, 0.17) * (zt < zw ? 0.45 : 1.0) * exp(-zz * 0.010), l = vec3(1.0, 0.86, 0.62);
          float q = p.x * zz; w += l * step(zt, zw) * weich(0.5, 0.2, abs(abs(q) - 3.2)) * step(fract((zz + weg) / 10.0), 0.4) * exp(-zz * 0.008);
          c = mix(c, p.y > 0.0 || abs(p.x) * 1.35 > -p.y * 7.6 ? w : c * 0.8, tunnel);
        }
        for (int i = ${SPIEGEL_AUTOS - 1}; i >= 0; i--) {                                                    // nahe Autos zuletzt
          vec4 l = lage[i]; if (l.z < 0.5) continue; float z = max(l.y, 2.5); vec2 q = (p - vec2((l.x - x) / z, -1.35 / z)) * z / l.w; float h = l.z > 1.5 && l.z < 2.5 ? 1.25 : 0.72, a = px * z / l.w * 1.3;
          if (abs(q.x) > 0.9 || q.y > h + 0.3 || q.y < -0.15) continue; float lkw = step(1.5, l.z) * step(l.z, 2.5);
          c *= 1.0 - 0.6 * exp(-q2(q.y * 9.0)) * step(abs(q.x), 0.62);
          float unten = kasten(q - vec2(0.0, h * 0.33), vec2(0.5, h * 0.25), 0.06), oben = kasten(q - vec2(0.0, h * mix(0.72, 0.62, lkw)), vec2(mix(0.40 - max(q.y - h * 0.55, 0.0) * 0.35, 0.49, lkw), h * mix(0.26, 0.37, lkw)), 0.08);
          vec3 k = lack[i] * (0.55 + 0.75 * clamp(q.y / h, 0.0, 1.0)); c = mix(c, k, weich(a, -a, min(unten, oben)));
          c = mix(c, vec3(0.04, 0.05, 0.065) + himmel * 0.16, weich(a, -a, kasten(q - vec2(0.0, h * 0.72), vec2(mix(0.34, 0.41, lkw), h * mix(0.17, 0.13, lkw)), 0.05)));
          c = mix(c, vec3(0.02), weich(a, -a, kasten(q - vec2(0.0, h * 0.24), vec2(0.24, h * 0.08), 0.03))); c = mix(c, vec3(0.015), weich(a, -a, kasten(vec2(abs(q.x) - 0.40, q.y - 0.05), vec2(0.08, 0.07), 0.02)));
          float lampe = kasten(vec2(abs(q.x) - 0.37, q.y - h * 0.40), vec2(0.085, 0.045), 0.03); c = mix(c, vec3(1.0, 0.97, 0.9), weich(a, -a, lampe)); c += vec3(1.0, 0.92, 0.78) * (0.12 + 0.85 * nacht) * exp(-max(lampe, 0.0) * mix(16.0, 6.0, nacht));
          if (l.z > 2.5) { float d = kasten(vec2(abs(q.x) - 0.17, q.y - h * 1.03), vec2(0.13, 0.04), 0.02), an = q.x < 0.0 ? blau : 1.0 - blau; c = mix(c, vec3(0.05, 0.20, 1.0) * (0.35 + 1.6 * an), weich(a, -a, d)); c += vec3(0.04, 0.16, 1.0) * an * 1.5 * exp(-max(d, 0.0) * 5.0); }
        }
        vec2 r = abs(vUv - 0.5) * 2.0; c *= 0.90 - 0.30 * weich(0.72, 1.0, max(r.x, r.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>${ENDE}
      }`,
  });
}

// ---------------------------------------------------------------- Frontscheibe: Spiegelung des Armaturenbretts, Regen mit Wischer, Risse beim Unfall
export function scheibenMaterial() {
  return new THREE.ShaderMaterial({
    name: 'cockpitScheibe', transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { zeit: { value: 0 }, weg: { value: 0 }, regen: { value: 0 }, wisch: { value: new THREE.Vector2(0, 9) }, riss: { value: 0 }, ort: { value: new THREE.Vector2(0.4, 0.5) }, licht: { value: V3(1, 1, 1) }, tempo: { value: 0 }, sonne: { value: 0 }, gefahr: { value: new THREE.Vector2() }, uhr: { value: V3(0, 0, 0) } },
    vertexShader: VS,
    fragmentShader: `${WEICH} ${Q2}
      uniform float zeit, weg, regen, riss, tempo, sonne; uniform vec2 wisch, ort, gefahr; uniform vec3 licht, uhr; varying vec2 vUv;
      vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
      float b(float x, float w) { x = fract(x) - 0.5; return exp(-x * x / (w * w)); }
      void main() {
        vec2 u = vUv; float rand = weich(0.0, 0.2, u.x) * weich(1.0, 0.8, u.x); vec3 c = vec3(0.0); float a = 0.0;
        // Spiegelung: heller Saum unten, langsam laufende Schlieren
        c += licht * (weich(0.42, 0.0, u.y) * 0.030 + (b(u.y * 0.55 + u.x * 0.16 - weg * 0.011, 0.03) * 0.030 + b(u.y * 0.4 - u.x * 0.22 - weg * 0.007, 0.055) * 0.016) * rand) * (0.4 + 0.6 * sonne) + uhr * 0.035 * exp(-pow(length((u - vec2(0.27, 0.16)) * vec2(7.0, 9.0)), 2.0));
        // Nähe: das rote Band spiegelt sich in der Scheibe, auf der Seite, von der es kommt
        c += vec3(1.0, 0.01, 0.01) * 0.62 * exp(-u.y * 4.6) * (gefahr.x * gefahr.x * weich(0.27, 0.03, u.x) + gefahr.y * gefahr.y * weich(0.32, 0.56, u.x));
        if (regen > 0.01) {
          for (int k = 0; k < 2; k++) {
            float gr = k == 0 ? 22.0 : 40.0; vec2 q = vec2(u.x * 1.5, u.y) * gr; q.y -= zeit * (0.35 + tempo * 2.2) * (k == 0 ? 1.0 : 0.6); vec2 i = floor(q), r = h2(i + float(k) * 17.0), f = fract(q) - 0.25 - r * 0.5;
            float seit = 1.0 + tempo * 1.6, d = length(vec2(f.x * seit, f.y / seit)), alter = fract(r.x * 7.0 + zeit * (0.25 + r.y * 0.35));
            vec2 pi = (i + 0.5) / gr; float w1 = atan((pi.x / 1.5) * 1.5 - 0.35, pi.y + 0.12), frei = weich(0.0, 0.9, wisch.y + abs(w1 - wisch.x) * 0.3);          // kurz nach dem Wischer ist die Scheibe frei
            float t = step(1.0 - regen * 0.75, r.y) * weich(0.16, 0.10, d) * (1.0 - alter * 0.7) * frei; c += licht * t * (0.10 + 0.55 * weich(0.02, 0.10, f.y + 0.03)); a = max(a, t * 0.22);
          }
        }
        if (riss > 0.0) {
          vec2 d = (u - ort) * vec2(1.6, 1.0); float r = length(d), w = atan(d.y, d.x), n = floor(w * 2.8), v = h2(vec2(n, 3.0)).x; float strahl = abs(fract(w * 2.8 + (v - 0.5) * 0.7 * weich(0.0, 0.4, r)) - 0.5) * r / 2.8;
          float ring = abs(r - (0.07 + 0.075 * floor(r / 0.075) + 0.030 * (h2(vec2(n, floor(r / 0.075))).x - 0.5))), sicht = step(r, riss * 0.95 * (0.45 + 0.55 * v));
          float l = max(weich(0.0032, 0.0006, strahl), weich(0.0030, 0.0006, ring) * step(0.35, h2(vec2(n, floor(r / 0.075) + 9.0)).y)) * sicht; l = max(l, weich(0.045, 0.0, r) * 0.8 * step(0.01, riss)); c += (licht * 0.45 + 0.10) * l; a = max(a, l * 0.45);
        }
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>${ENDE}
      }`,
  });
}
