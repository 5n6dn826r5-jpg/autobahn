// Landschaft neben der Strecke, je Welt ein Profil (worlds.js): Gelände, Bodenfarben, Vegetation, Bauwerke,
// Wasser, Lichter und eine gemalte oder modellierte Silhouette am Horizont.
// Alles hängt an der absoluten Streckenposition r (gleiche Koordinate wie Verkehr, Ereignisse, Ausfahrten):
// auf dem Bildschirm gilt z = rP - r. Inhalte entstehen in 60-m-Stücken aus einem festen Startwert,
// dieselbe Stelle sieht also immer gleich aus. Instanzen werden nur neu gesetzt, wenn ein Stück dazukommt
// (Bezugspunkt base), pro Bild verschiebt sich nur die Gruppe.
// Bauteile („kits“) werden nur für die aktive Welt erzeugt und beim Wechsel freigegeben.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261231011950';
import { ROADX, SCHATTEN_GLSL, SHADE_N, schattenKarte } from './world.js?v=20261231011950';
import { lichtstreifen, fahrlichter, fahrlichterAn, fahrlichterStaerke } from './spiegelung.js?v=20261231011950';
import { pflanzenAtlas, pflanzenMaterial, pflanzenInstanzen } from './baeume.js?v=20261231011950';
import { rampX } from './features.js?v=20261231011950';
import { grassTexture } from './textures.js?v=20261231011950';
import { WORLDS, worldById } from './worlds.js?v=20261231011950';
import { KREUZ, kreuzForm, kreuzBelegt, VIADUKT, viaduktForm, hochstrasseForm, stuetzeForm, felsForm } from './decor.js?v=20261231011950';
import { horizonTexture, reklameTexture, facadeTextures, plainGroundTexture, poolTexture, dotTexture } from './worldart.js?v=20261231011950';

const CHUNK = 60;
const AHEAD = 600, BEHIND = 60;
const { RAIL_R, RAIL_L } = ROADX;
export const LEFT_OUT = -25.3;           // äußerer Rand der Gegenfahrbahn (von uns aus links)
const R0 = RAIL_R + 0.6, L0 = LEFT_OUT - 0.6;
const XM = RAIL_L - 0.35 - 1.3;          // Mitte des Mittelstreifens (Pfeiler, Laternen)
const X_OUR = 1.1, X_OPP = -17.2;        // Mitte unserer Fahrbahn und der Gegenfahrbahn
const COLS = [0, 1.2, 2.6, 4.5, 7, 10.5, 15, 21, 29, 40, 55, 75, 100, 135, 180, 240, 320];
const ROWS = 7;                          // Gitter alle 10 m
// Welten mit Felswänden (terrain.fein): enger am Hang und alle 5 m, damit Pfeiler, Nischen und Absätze entstehen
const COLS_FEIN = [0, 1.2, 2.6, 4, 5.2, 6.4, 7.7, 9.2, 11, 13, 15.5, 18.5, 22, 29, 40, 55, 75, 100, 135, 180, 240, 320], ROWS_FEIN = 13;
const WELLE_Z = 5508;                    // gemeinsames Vielfaches aller Musterlängen am Boden, Fels und Wasser (34, 9, 68, 17, 4,5, 12 m)
const sideX = (s, d) => (s > 0 ? R0 + d : L0 - d);
const SEE_P = 3400;                      // Alpenpass: Länge einer Folge aus Felsriegeln am Ufer, offenem See mit Viadukt, Felswand und mancher Talquerung
const FOLGEN = new Map();

// --- Rauschen (deterministisch, ohne Speicher) ---
function h1(n) { n = Math.sin(n * 127.1 + 311.7) * 43758.5453; return n - Math.floor(n); }
function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return h1(i) * (1 - u) + h1(i + 1) * u; }
function h2(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}
function rngFor(seed) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 7;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; };
}
/** Folge an der Streckenposition r: offener See von a bis b, Talquerung von t0 bis t1 (t1 = 0: keine). Hängt nur von r ab. */
function seeFolge(r) {
  const k = Math.floor((r + 400) / SEE_P);
  let F = FOLGEN.get(k);
  if (!F) {
    const m = SEE_P * k + 1250 + (k ? (h1(k * 3.7 + 0.3) - 0.5) * 460 : 0), w = 450 + (k ? 110 * h1(k * 7.9 + 2.1) : 0), tal = k === 0 || h1(k * 5.3 + 1) < 0.55, t0 = m + w + 440;
    F = { k, a: m - w, b: m + w, t0, t1: tal ? t0 + 340 + 120 * h1(k * 2.3 + 4) : 0 };
    if (FOLGEN.size > 40) FOLGEN.clear();
    FOLGEN.set(k, F);
  }
  return F;
}
/** Schluchten im Red Canyon: Abschnitt [a, b] um r oder null. Nur wo rechts keine Felswand steht; lange Abschnitte werden geteilt */
const SCHLUCHTEN = new Map();
function schluchtFenster(r) {
  const roh = (q) => (1 - sstep(0.3, 0.37, noise1(q / 700 + 13))) * (1 - sstep(0.62, 0.72, noise1(q / 430 + 39.5))) > 0.15, i = Math.floor(r / 20);
  let F = SCHLUCHTEN.get(i);
  if (F === undefined) {
    F = null;
    if (roh(i * 20)) {
      let a = i, b = i; while (roh((a - 1) * 20)) a--; while (roh((b + 1) * 20)) b++;
      const L = b + 1 - a, n = Math.max(1, Math.round(L / 27)), k = Math.min(n - 1, Math.floor((i - a) * n / L));
      if (L * 20 >= 260) F = { a: (a + Math.ceil(k * L / n)) * 20, b: (a + Math.ceil((k + 1) * L / n)) * 20 };
    }
    if (SCHLUCHTEN.size > 900) SCHLUCHTEN.clear();
    SCHLUCHTEN.set(i, F);
  }
  return F;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// --- Geometrie-Helfer ---
function colorize(g, c) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function merge(parts, keepUv = false) {
  const g = mergeGeometries(parts.map((p) => { if (!keepUv) p.deleteAttribute('uv'); return p.index ? p.toNonIndexed() : p; }), false);
  g.computeVertexNormals();
  return g;
}
/** Balken von a nach b (Vektoren) mit Querschnitt w x t */
function beam(a, b, w, t = w) {
  const len = a.distanceTo(b);
  const g = new THREE.BoxGeometry(w, len, t);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}
function inst(geo, mat, max, { shadow = false, receive = false, colors = false } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, max);
  m.count = 0; m.frustumCulled = false;
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.castShadow = shadow; m.receiveShadow = receive;
  if (mat.transparent && mat.depthWrite) m.renderOrder = -0.4;       // weich(): direkt nach dem Horizont (-0.5)
  if (colors) m.setColorAt(0, new THREE.Color(1, 1, 1));
  return m;
}
function disposeObj(o) {
  o.traverse?.((n) => {
    n.geometry?.dispose();
    if (n.isInstancedMesh) n.dispose();          // gibt auch die Instanzpuffer frei
    for (const m of [].concat(n.material || [])) {
      for (const k of ['map', 'emissiveMap', 'normalMap', 'alphaMap']) m[k]?.dispose?.();
      m.dispose();
    }
  });
}

/** Fels an steilen Flächen, ortsfest über die Streckenposition: schräg geschichteter Bergfels mit Rissen und Grasbändern
 *  (Alpen) oder waagrechter Sandstein mit Absätzen, Klüften und dunklen Schleiern (Canyon). Das Relief kommt als Licht dazu.
 *  roadU liefert Rauschen; mitBoden: patchBoden meldet uNoise selbst an */
const FELS_Z = { value: 0 };
function patchRock(mat, R, roadU, mitBoden = false) {
  const U = { uRockA: { value: new THREE.Color(...R.col) }, uRockB: { value: new THREE.Color(...R.col2) }, uRock: { value: new THREE.Vector3(R.from, R.to, R.strata) }, uFelsZ: FELS_Z };
  const sand = R.art === 'sand';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); if (!mitBoden) sh.uniforms.uNoise = roadU.uNoise;
    sh.vertexShader = 'varying vec3 vRWN; varying vec3 vRWP;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
      { vec3 wn = objectNormal; vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wn = mat3(instanceMatrix) * wn; wp = instanceMatrix * wp;
      #endif
        vRWN = normalize(mat3(modelMatrix) * wn); vRWP = (modelMatrix * wp).xyz; }`);
    sh.fragmentShader = `uniform vec3 uRockA; uniform vec3 uRockB; uniform vec3 uRock; uniform float uFelsZ; varying vec3 vRWN; varying vec3 vRWP;\n${mitBoden ? '' : 'uniform sampler2D uNoise;\n'}float fSteil = 0.0; vec2 fRel = vec2(0.0);\n`
      + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float ny = normalize(vRWN).y; fSteil = smoothstep(uRock.x, uRock.y, 1.0 - ny);
        float fy = vRWP.y, fq = abs(vRWN.x) > abs(vRWN.z) ? uFelsZ - vRWP.z : vRWP.x;
        vec4 f0 = texture2D(uNoise, vec2(fq / 68.0, fy / 51.0)), f1 = texture2D(uNoise, vec2(fq / 17.0 + 0.3, fy / 14.0)), f2 = texture2D(uNoise, vec2(fq / 4.5, fy / 3.7 + 0.5));
        vec3 rc;` + (sand ? `
        float ly = fy + (f0.r - 0.5) * 5.0 + (f1.g - 0.5) * 0.8;                     // Schichten, leicht gewellt
        float s1 = texture2D(uNoise, vec2(fq / 612.0, ly / 23.0)).a, s2 = texture2D(uNoise, vec2(fq / 306.0 + 0.4, ly / 7.5)).g;
        float fuge = 1.0 - smoothstep(0.0, 0.05 + fwidth(s2) * 1.2, abs(s2 - 0.44));                    // Schichtfugen
        float kl = texture2D(uNoise, vec2(fq / 17.0 + 0.7, fy / 190.0)).a, kluft = 1.0 - smoothstep(0.0, 0.035 + fwidth(kl) * 1.2, abs(kl - 0.5));    // senkrechte Klüfte
        float schleier = smoothstep(0.52, 0.72, texture2D(uNoise, vec2(fq / 12.0, fy / 260.0 + 0.2)).g) * smoothstep(0.35, 0.6, f0.g);
        rc = mix(uRockA, uRockB, smoothstep(0.36, 0.62, s1) * uRock.z);
        rc = mix(rc, uRockB * vec3(1.12, 1.16, 1.2), smoothstep(0.6, 0.68, s2) * 0.45);
        rc *= (0.78 + 0.42 * f2.b) * (1.0 - fuge * 0.42) * (1.0 - kluft * 0.4) * (1.0 - schleier * 0.38);
        fRel = vec2((texture2D(uNoise, vec2((fq + 0.4) / 17.0 + 0.7, fy / 190.0)).a - kl) * 2.4 + (f1.r - 0.5) * 0.5,
          (texture2D(uNoise, vec2(fq / 306.0 + 0.4, (ly + 0.28) / 7.5)).g - s2) * 3.4 + (f2.g - 0.5) * 0.5);` : `
        float ly = fy * 0.86 + fq * 0.2745098 + (f0.r - 0.5) * 11.0;                       // Schichtung fällt schräg ein
        float s1 = texture2D(uNoise, vec2(fq / 204.0, ly / 12.0)).g, s2 = texture2D(uNoise, vec2(fq / 68.0 + 0.4, ly / 4.5)).b;
        float riss = 1.0 - smoothstep(0.0, 0.03 + fwidth(f1.a) * 1.1, abs(f1.a - 0.5)), spalt = 1.0 - smoothstep(0.0, 0.022 + fwidth(f0.a) * 1.1, abs(f0.a - 0.47));
        float nass = smoothstep(0.56, 0.74, texture2D(uNoise, vec2(fq / 9.0, fy / 150.0)).g);
        rc = mix(uRockB, uRockA, smoothstep(0.32, 0.66, s1 * 0.6 + f1.r * 0.4));
        rc = mix(rc, uRockA * vec3(1.34, 1.27, 1.12), smoothstep(0.55, 0.7, f0.g) * 0.6);                    // helle, frisch gebrochene Stellen
        rc *= (0.7 + 0.55 * f2.b + 0.16 * (s2 - 0.5)) * (1.0 - riss * 0.5) * (1.0 - spalt * 0.55) * (1.0 - nass * 0.3);
        vec4 e0 = texture2D(uNoise, vec2((fq + 1.0) / 68.0, (fy + 0.75) / 51.0)), e1 = texture2D(uNoise, vec2((fq + 0.3) / 17.0 + 0.3, (fy - 0.25) / 14.0));
        fRel = vec2(1.0, 0.75) * (e0.a - f0.a) * 4.2 + vec2(1.0, -0.8) * (e1.a - f1.a) * 4.4 + (f2.rg - 0.5) * 0.45;
        fSteil *= 1.0 - smoothstep(0.5, 0.66, f1.r * 0.6 + f0.b * 0.4) * smoothstep(0.24, 0.5, ny);          // Gras und Moos auf Absätzen`) + `
        diffuseColor.rgb = mix(diffuseColor.rgb, rc, fSteil); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 N = normalize(vRWN), Tq = abs(N.x) > abs(N.z) ? vec3(0.0, 0.0, -1.0) : vec3(1.0, 0.0, 0.0);
        vec3 g = (Tq - N * dot(Tq, N)) * fRel.x + (vec3(0.0, 1.0, 0.0) - N * N.y) * fRel.y;
        g *= min(1.0, 0.85 / max(length(g), 1e-4)) * fSteil * (1.0 - smoothstep(110.0, 380.0, length(vViewPosition)));
        normal = normalize(normal - (viewMatrix * vec4(g, 0.0)).xyz); }`);
  };
  mat.customProgramCacheKey = () => 'rock5' + (sand ? 's' : 'b') + (mitBoden ? 1 : 0);
  return U;
}

/** Große Bauwerke blenden zwischen 588 und 515 m über den Horizont ein, statt am Rand des Aufbaus zu erscheinen.
 *  Sie schreiben weiter Tiefe; inst() zeichnet sie gleich nach dem Horizont, vor Gischt, Regen und Licht. */
function weich(mat) {
  const alt = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, R) => {
    alt?.call(mat, sh, R);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
  gl_FragColor.a *= 1.0 - smoothstep(515.0, 588.0, 1.0 / gl_FragCoord.w);`);
  };
  mat.customProgramCacheKey = () => 'weich3' + key; mat.transparent = true;
  return mat;
}

/** Beton der Großbauwerke: Wolken, Regenfahnen unter den Kanten und Schalungsfugen, ortsfest zur Strecke */
function beton(mat, roadU, art = 'b') {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = roadU.uNoise; sh.uniforms.uFelsZ = FELS_Z;
    sh.vertexShader = 'varying vec3 vBeP, vBeN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed, 1.0); vec3 wn = objectNormal;
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp; wn = mat3(instanceMatrix) * wn;
      #endif
        vBeP = (modelMatrix * wp).xyz; vBeN = wn; }`);
    sh.fragmentShader = 'uniform sampler2D uNoise; uniform float uFelsZ; varying vec3 vBeP, vBeN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 n = normalize(vBeN); float q = abs(n.x) > abs(n.z) ? uFelsZ - vBeP.z : vBeP.x, y = abs(n.y) > 0.7 ? uFelsZ - vBeP.z : vBeP.y, steil = 1.0 - smoothstep(0.4, 0.8, abs(n.y));
        vec4 a = texture2D(uNoise, vec2(q / 17.0, y / 12.0)), b = texture2D(uNoise, vec2(q / 4.5, y / 3.4));
        float fahne = smoothstep(0.42, 0.8, texture2D(uNoise, vec2(q / 17.0 + 0.3, vBeP.y / 60.0)).g) * steil;
        diffuseColor.rgb *= (0.74 + 0.36 * a.r + 0.2 * (b.b - 0.35)) * (1.0 - 0.2 * fahne); }`);
  };
  mat.customProgramCacheKey = () => 'beton1' + art;
  return mat;
}

/** Gelände: Baumschatten wie auf der Straße, großräumige Flecken gegen sichtbare Wiederholung, Feldweg, Waldboden */
function patchBoden(mat, P, roadU) {
  const rock = mat.onBeforeCompile, rockKey = P.rock ? mat.customProgramCacheKey() : '';
  const U = { uWeg: { value: new THREE.Vector4(...P.path, P.paths) }, uNah: { value: new THREE.Vector4(...(P.saum || [0.8, 0.78, 0.7]), P.saumB ?? 1.1) }, uBodenZ: { value: 0 } };
  mat.userData.U = U;
  mat.onBeforeCompile = (sh) => {
    if (P.rock) rock(sh);
    Object.assign(sh.uniforms, U, roadU);
    sh.vertexShader = 'attribute vec3 aWeg; varying vec3 vWeg; varying vec3 vBoW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWeg = aWeg; vBoW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `varying vec3 vWeg; varying vec3 vBoW; uniform vec4 uWeg, uNah; uniform float uWet, uBodenZ; float bSch;\n${SCHATTEN_GLSL}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 bw = vec2(vBoW.x, uBodenZ - vBoW.z);
    vec4 g1 = texture2D(uNoise, bw / 34.0), g2 = texture2D(uNoise, bw / 9.0);
    float fl = g1.r * 0.55 + g2.g * 0.45;
    diffuseColor.rgb *= 0.62 + fl * 0.78;
    // Schotterstreifen direkt neben der Fahrbahn, unregelmäßig in den Bewuchs auslaufend
    float sm = 1.0 - smoothstep(uNah.w * 0.45, uNah.w * 1.35, vWeg.y + (g2.a - 0.5) * 1.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, uNah.rgb * (0.34 + 0.44 * g2.r), sm * 0.9);
    // Feldweg: zwei Fahrspuren mit Grasnarbe
    float wx = abs(vWeg.x + (g1.a - 0.5) * 3.0), ww = max(fwidth(vWeg.x), 0.05);
    float weg = (1.0 - smoothstep(1.35 - ww, 1.6 + ww, wx)) * smoothstep(17.0, 24.0, vWeg.y) * uWeg.w;
    float narbe = (1.0 - smoothstep(0.2, 0.45 + ww, wx)) * (1.0 - smoothstep(20.0, 90.0, length(vViewPosition)));
    diffuseColor.rgb = mix(diffuseColor.rgb, uWeg.rgb * (0.3 + 0.3 * g2.r), weg * (1.0 - narbe * 0.6));
    // Waldboden: Nadeln und Laub statt Wiese
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.07, 0.045) * (0.6 + 0.9 * g2.b), vWeg.z);
    bSch = schatten(vBoW.xz, length(vViewPosition)) * (1.0 - smoothstep(30.0, 60.0, abs(vBoW.x)));
    diffuseColor.rgb *= 1.0 - uWet * 0.3; }`)
      .replace('#include <lights_fragment_begin>', schattenKarte(THREE.ShaderChunk.lights_fragment_begin, 'bSch')
        .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= (1.0 - bSch) * (1.0 - vWeg.z * 0.55);'));
  };
  mat.customProgramCacheKey = () => 'boden4' + rockKey;
}

// --- Formen ---
function mesaGeometry(seed, butte = false) {
  const n = 34, lv = butte ? [[0, 1.75], [0.12, 1.3], [0.24, 1.04], [0.27, 0.94], [0.45, 0.92], [0.47, 0.84], [0.72, 0.82], [0.75, 0.7], [0.96, 0.68], [1, 0.6]] : [[0, 1.6], [0.14, 1.26], [0.28, 1.05], [0.31, 0.97], [0.52, 0.95], [0.55, 0.88], [0.8, 0.87], [0.83, 0.8], [0.97, 0.79], [1, 0.74]];
  const rad = Array.from({ length: n }, (_, i) => 1 + (h1(seed * 7 + Math.floor(i / 5)) - 0.5) * 0.5 + (i % 2 ? 0.07 : -0.07) + (h1(seed * 3 + i) - 0.5) * 0.16);
  const pos = [], col = [];
  const C = (y) => (y < 0.24 ? [0.86, 0.36, 0.2] : y > 0.99 ? [0.86, 0.62, 0.44] : [0.8, 0.44, 0.28]);
  const P = (l, i) => { const a = (i / n) * Math.PI * 2, r = rad[i % n] * lv[l][1] * (1 + (h1(seed + l * 3 + i) - 0.5) * 0.06); return [Math.cos(a) * r, lv[l][0], Math.sin(a) * r]; };
  for (let l = 0; l < lv.length - 1; l++) for (let i = 0; i < n; i++) {
    const a = P(l, i), b = P(l, i + 1), c = P(l + 1, i), d = P(l + 1, i + 1), cc = C(lv[l][0]);
    pos.push(...a, ...c, ...b, ...b, ...c, ...d);
    for (let k = 0; k < 6; k++) col.push(...cc);
  }
  const t = lv.length - 1;
  for (let i = 0; i < n; i++) { const a = P(t, i), b = P(t, i + 1); pos.push(0, 1, 0, ...b, ...a); for (let k = 0; k < 3; k++) col.push(...C(1)); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}
// Überführung aus Beton: Widerlager, Pfeiler im Mittelstreifen, Überbau, Brüstung
function overpassGeometry() {
  const parts = [], xa = L0 - 6, xb = R0 + 6, w = xb - xa, H = 6.4, D = 9;
  const add = (g, x, y, z) => { g.translate(x, y, z); parts.push(g); };
  add(new THREE.BoxGeometry(w, 1.1, D), (xa + xb) / 2, H + 0.55, 0);
  add(new THREE.BoxGeometry(w, 0.35, D + 0.5), (xa + xb) / 2, H + 1.2, 0);
  for (const z of [-D / 2 + 0.2, D / 2 - 0.2]) add(new THREE.BoxGeometry(w, 0.9, 0.25), (xa + xb) / 2, H + 1.8, z);
  for (const z of [-2.6, 2.6]) add(new THREE.BoxGeometry(1.1, H, 1.4), XM, H / 2, z);
  add(new THREE.BoxGeometry(1.8, 0.7, D - 1), XM, H - 0.35, 0);
  for (const x of [xa + 2.2, xb - 2.2]) add(new THREE.BoxGeometry(4.4, H + 0.2, D + 2), x, (H + 0.2) / 2 - 0.1, 0);
  return merge(parts);
}
// Bogenbrücke über die ganze Straße (zwei Bogenrippen unter der Fahrbahn der Brücke, Stützen, Querverbände);
// stahl: dunkle Fachwerkoptik (Red Canyon), sonst schlanker Beton mit Gesims (Autobahn)
function archBridgeGeometry(stahl = true) {
  const parts = [], xa = L0 - 14, xb = R0 + 14, xc = (xa + xb) / 2, a = (xb - xa) / 2, Hc = stahl ? 12.4 : 11.2, deckY = stahl ? 13.4 : 12.4, zr = stahl ? 3.4 : 3.1;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const arch = (x) => Hc * (1 - ((x - xc) / a) ** 2), n = 28;
  for (const z of [-zr, zr]) {
    for (let i = 0; i < n; i++) {
      const x0 = xa + (i / n) * 2 * a, x1 = xa + ((i + 1) / n) * 2 * a, dick = stahl ? 1.3 : 1.1 + 0.8 * Math.abs((x0 - xc) / a);
      parts.push(beam(V(x0, arch(x0), z), V(x1, arch(x1), z), stahl ? 1.3 : 1.5, dick).translate(0, 0, 0));
      if (stahl && i % 2) parts.push(beam(V(x0, arch(x0) + 0.5, z), V(x1, deckY - 0.8, z), 0.2));
    }
    for (let x = xa + (stahl ? 5 : 4.4); x < xb - 2; x += stahl ? 5.3 : 5.8) if (deckY - arch(x) > 1) parts.push(beam(V(x, arch(x), z), V(x, deckY - 0.6, z), stahl ? 0.35 : 0.7, stahl ? 0.35 : 1.0));
  }
  if (stahl) for (let x = xa + 4; x < xb - 2; x += 10.6) parts.push(beam(V(x, arch(x), -zr), V(x + 5.3, arch(x + 5.3), zr), 0.25));
  const L = xb - xa + 50, box = (h, d, y, z) => { const g = new THREE.BoxGeometry(L, h, d); g.translate(xc, y, z); parts.push(g); };
  box(1.1, 8.2, deckY, 0); box(0.4, 9.6, deckY + 0.7, 0);
  for (const z of [-4.6, 4.6]) { box(0.12, 0.12, deckY + 2, z); box(0.08, 0.08, deckY + 1.5, z); for (let x = xa - 24; x < xb + 24; x += 2.4) parts.push(beam(V(x, deckY + 0.9, z), V(x, deckY + 2, z), 0.08)); }
  for (const x of [xa, xb]) { const f = new THREE.BoxGeometry(5, 4, 10); f.translate(x, 0.2, 0); parts.push(f); }
  return merge(parts);
}
function turbineTower() {
  const t = new THREE.CylinderGeometry(0.9, 2.1, 78, 10, 1); t.translate(0, 39, 0);
  const n = new THREE.BoxGeometry(2.6, 2.4, 7); n.translate(0, 78.6, 0.6);
  return merge([t, n]);
}
function turbineRotor() {
  const parts = [new THREE.SphereGeometry(1.2, 8, 6)];
  for (let i = 0; i < 3; i++) { const b = new THREE.BoxGeometry(1.4, 34, 0.35); b.translate(0, 18, 0); b.rotateZ((i / 3) * Math.PI * 2); parts.push(b); }
  return merge(parts);
}
// roter Gitterturm (Wahrzeichen in Tokyo Bay): vier Eckstiele, Ringe, Diagonalen, zwei Plattformen
function latticeTowerGeometry() {
  const parts = [], Ht = 210, V = (x, y, z) => new THREE.Vector3(x, y, z);
  const half = (y) => 2 + 26 * Math.pow(1 - y / Ht, 1.8);
  const lv = 16;
  for (let i = 0; i < lv; i++) {
    const y0 = (i / lv) * Ht * 0.86, y1 = ((i + 1) / lv) * Ht * 0.86, a0 = half(y0), a1 = half(y1);
    const col = i % 3 === 2 ? [0.95, 0.9, 0.85] : [0.85, 0.075, 0.035];
    const c = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (let k = 0; k < 4; k++) {
      const [sx, sz] = c[k], [tx, tz] = c[(k + 1) % 4];
      parts.push(colorize(beam(V(sx * a0, y0, sz * a0), V(sx * a1, y1, sz * a1), 0.9), col));
      parts.push(colorize(beam(V(sx * a0, y0, sz * a0), V(tx * a1, y1, tz * a1), 0.35), col));
      parts.push(colorize(beam(V(tx * a0, y0, tz * a0), V(sx * a1, y1, sz * a1), 0.35), col));
      parts.push(colorize(beam(V(sx * a1, y1, sz * a1), V(tx * a1, y1, tz * a1), 0.45), col));
    }
  }
  for (const [y, w] of [[Ht * 0.36, 1.25], [Ht * 0.6, 1.1]]) { const b = new THREE.BoxGeometry(half(y) * 2 * w, 5, half(y) * 2 * w); b.translate(0, y, 0); parts.push(colorize(b, [0.95, 0.88, 0.8])); }
  parts.push(colorize(beam(V(0, Ht * 0.86, 0), V(0, Ht, 0), 1.2), [0.9, 0.1, 0.05]));
  return merge(parts);
}

// --- Bauteile je Welt ---
const KITS = {};

// Bewuchs: alle Pflanzen einer Welt liegen in ch.pf und werden von L.fillPlants in einem Zug gesetzt.
// Eintrag: r, x, y, h (Höhe), b (Breite), f (Sorte), m (Spiegelung), q (0 freistehend … 1 dichter Bestand), w (Wind), weit, Farbe
const pflanze = (L, ch, r, s, d, h, b, f, o = {}) => {
  const y = L.height(r, d, s);
  ch.pf.push({ r, x: sideX(s, d), y: y - (o.tief ?? 0.12) * Math.min(2, h * 0.12), h, b, f: L.felder[f], m: o.m ?? 1, q: o.q ?? 0.3, w: o.w ?? 0.012, weit: o.weit || 0, c: o.c || [1, 1, 1] });
  return y;
};
const ton = (rnd, a = 0.16) => { const v = 1 - a / 2 + rnd() * a, k = (rnd() - 0.5) * a * 0.6; return [v + k, v, v - k * 0.8]; };
/** frei von Rampe, Brücke, Wasser und zu steilem Hang? */
function freiFuer(L, s, r, d, margin, steil) {
  if (L.blockedRight(s, r, d, margin)) return false;
  if (L.bauBelegt(r, d, s)) return false;
  if (L.inDeck(r) && d < 5) return false;
  const y = L.height(r, d, s), w = L.profile.water;
  if (w && y < w.y + 0.8) return false;                     // auch im gefluteten Tal rechts steht nichts im Wasser
  return !steil || Math.abs(L.height(r, d + 3, s) - y) / 3 <= steil;
}

KITS.forest = (L) => {
  const F = L.profile.forest, water = L.profile.water;
  return {
    place(ch, rnd, r0) {
      const dens = L.quality === 'low' ? 0.55 : 1;
      for (const s of [1, -1]) {
        const wald = sstep(F.forestCut - 0.07, F.forestCut + 0.07, noise1(r0 / F.forestM + (s > 0 ? 50 : 80)));
        const offen = water && water.side === s ? L.lakeOpen(r0 + 30) : 0;
        const w = wald * (1 - offen);
        ch.wald[s > 0 ? 0 : 1] = w;
        // Waldsaum: Büsche und junge Bäume bis dicht an die Straße, dahinter hoher Bestand
        const setz = (n, d0, d1, pot, fn) => { for (let i = 0; i < n; i++) { const r = r0 + ((i + rnd()) / n) * CHUNK, d = d0 + Math.pow(rnd(), pot) * (d1 - d0), a = rnd(), b = rnd(), k = rnd(); fn(r, d, a, b, k, ton(rnd)); } };
        const baum = (r, d, h, a, k, c, q) => {
          const nadel = a < F.conifer;
          if (!freiFuer(L, s, r, d, nadel ? 6 : 8, F.maxSlope)) return;
          if (water && water.side === s && L.seeBlick(r, d) > 0.35) return;
          if (nadel) { const f = F.nadel[Math.floor(k * F.nadel.length) % F.nadel.length]; pflanze(L, ch, r, s, d, h * 1.18, h * (0.42 + b2(k) * 0.1), f, { m: k * 7 % 1 < 0.5 ? -1 : 1, q, w: 0.006, c }); }
          else { const f = F.laub[Math.floor(k * F.laub.length) % F.laub.length]; pflanze(L, ch, r, s, d, h * 0.92, h * (0.86 + b2(k) * 0.16), f, { m: k * 7 % 1 < 0.5 ? -1 : 1, q, w: 0.008, c }); }
        };
        const b2 = (k) => (k * 13) % 1;
        setz(Math.round((2 + 13 * w) * dens), 4.4, 9.5, 1.2, (r, d, a, b, k, c) => {
          if (freiFuer(L, s, r, d, 3.5, 1.2)) { const h = 1.3 + a * 1.9; pflanze(L, ch, r, s, d, h, h * (1.25 + b * 0.5), k < 0.6 ? 'busch1' : 'busch2', { m: b < 0.5 ? -1 : 1, q: 0.35, w: 0.02, c }); }
        });
        setz(Math.round((0.6 + 12 * w) * dens), 8.5, 15, 1, (r, d, a, b, k, c) => baum(r, d, 8.5 + b * 8, a, k, c, 0.35 + 0.45 * w));
        setz(Math.round(w * 26 * dens), 14, 40, 1.1, (r, d, a, b, k, c) => baum(r, d, 13 + b * 9, a, k, c, 0.95));
        setz(Math.round((w * 24 + (1 - w) * 7) * dens), 40, 165, 1.3, (r, d, a, b, k, c) => { if (noise2(r / 45 + s * 13, d / 30) > 0.3) baum(r, d, 14 + b * 9, a, k, c, 0.9); });
        setz(Math.round((1 - w) * (F.einzeln ?? 1.6)), 13, 34, 1, (r, d, a, b, k, c) => baum(r, d, 11 + b * 6, a + 0.35, k, c, 0.2));
      }
    },
  };
};

// Gräser und Kräuter direkt neben der Fahrbahn (nur in der Nähe sichtbar, wachsen beim Näherkommen auf)
KITS.gras = (L) => {
  const G = L.profile.gras || {};
  return {
    place(ch, rnd, r0) {
      const n = Math.round((G.n ?? 46) * (L.quality === 'low' ? 0.4 : 1)), sorten = G.sorten || ['gras1', 'gras2'];
      for (const s of [1, -1]) for (let i = 0; i < n * (s > 0 ? 1 : 0.55); i++) {
        const r = r0 + rnd() * CHUNK, d = 0.55 + Math.pow(rnd(), 1.5) * 7, h = (0.35 + rnd() * 0.6) * (d < 1.6 ? 0.7 : 1) * (G.h ?? 1), k = rnd(), v = ton(rnd, 0.3), m = rnd() < 0.5 ? -1 : 1;
        if (L.blockedRight(s, r, d, 1.4) || L.inDeck(r)) continue;
        pflanze(L, ch, r, s, d, h, h * (1.5 + k * 0.9), sorten[Math.floor(k * sorten.length) % sorten.length], { m, q: 0.25, w: 0.1, weit: 130, c: v, tief: 0.3 });
      }
    },
  };
};

// Bewuchs im Mittelstreifen: niedrige Hecke mit Lücken
KITS.median = (L) => {
  const M = L.profile.median || { chance: 0.35, sorten: ['busch1', 'busch2'], h: 0.95 };
  return {
    place(ch, rnd, r0) {
      const n = L.quality === 'low' ? 8 : 15;
      for (let i = 0; i < n; i++) {
        const r = r0 + ((i + rnd() * 0.8) / n) * CHUNK, a = rnd(), b = rnd(), k = rnd(), c = ton(rnd);
        if (noise1(r / 95 + 7) > M.chance * 1.5) continue;
        if (L.inDeck(r) || L.imTunnel(r, 4) || L.bridgeList.some((q) => Math.abs(q.r - r) < 9)) continue;
        const h = M.h * (0.7 + a * 0.6);
        ch.pf.push({ r, x: XM + (b - 0.5) * 0.7, y: -0.08, h, b: h * (1.3 + k * 0.5), f: L.felder[M.sorten[Math.floor(k * M.sorten.length) % M.sorten.length]], m: a < 0.5 ? -1 : 1, q: 0.2, w: 0.03, weit: 330, c });
      }
    },
  };
};

// gemeinsame Regel für Brücken quer über die Straße: selten, nicht an Ausfahrten, Mindestabstand
function placeBridge(L, ch, rnd, r0, chance, gap, kind) {
  const forced = L.forceBridge >= r0 && L.forceBridge < r0 + CHUNK;
  if (!(forced || rnd() < chance)) return;
  const r = forced ? L.forceBridge : r0 + 26 + rnd() * 8;      // mittig: der Damm endet im eigenen Stück, das vorige ist schon gebaut
  if (!forced && Math.max(L.schlucht(r - 40, 1), L.schlucht(r, 1), L.schlucht(r + 40, 1)) > 0.02) return;      // die Widerlager stünden in der Luft
  const near = L.exitList.some((e) => r > e.rg - 1150 && r < e.rg + 500) || L.kreuze.some((k) => r > k.r - 700 && r < k.r + 760) || L.bridgeList.some((b) => Math.abs(b.r - r) < gap)
    || L.features.reserved.concat(L.features.shoulderRes).some(([a, b]) => r > a - 60 && r < b + 60) || L.features.zones.some((z) => r > z.r0 - 60 && r < z.r1 + 60) || L.galleryList.some((g) => r > g.a - 80 && r < g.b + 80);
  if (near && !forced) return;
  const b = { r, kind, w: Math.max(9, Math.min(r - r0, r0 + CHUNK - r)) }; ch.bridges.push(b); L.bridgeList.push(b);
}

KITS.overpass = (L) => {
  const mat = beton(new THREE.MeshStandardMaterial({ color: 0xaeaaa0, roughness: 0.86 }), L.roadU);
  const m = inst(overpassGeometry(), mat, 4, { shadow: true, receive: true }), bo = inst(archBridgeGeometry(false), mat, 4, { shadow: true, receive: true });
  return {
    meshes: [m, bo], abut: 6.4,
    pre(ch, rnd, r0) { placeBridge(L, ch, rnd, r0, L.profile.bridgeChance, 700, h1(r0 / 60 + L.profile.seed) < 0.4 ? 'overpass' : 'bogen'); },
    fill(chunks, base, T) {
      let k = 0, j = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const b of ch.bridges) {
        T.position.set(0, 0, base - b.r); T.updateMatrix();
        if (b.kind === 'overpass' && k < 4) m.setMatrixAt(k++, T.matrix); else if (b.kind === 'bogen' && j < 4) bo.setMatrixAt(j++, T.matrix);
      }
      m.count = k; bo.count = j;
    },
  };
};

KITS.archbridge = (L) => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a6a58, roughness: 0.62, metalness: 0.15 });
  const m = inst(archBridgeGeometry(), weich(mat), 6, { shadow: true, receive: true });
  return {
    meshes: [m],
    pre(ch, rnd, r0) { placeBridge(L, ch, rnd, r0, L.profile.bridgeChance, 900, 'arch'); },
    fill(chunks, base, T) {
      let k = 0;
      for (const ch of chunks) for (const b of ch.bridges) if (b.kind === 'arch' && k < 6) {
        T.position.set(0, 0, base - b.r); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix(); m.setMatrixAt(k++, T.matrix);
      }
      m.count = k;
    },
  };
};

KITS.turbines = (L) => {
  const white = new THREE.MeshStandardMaterial({ color: 0xeef0f2, roughness: 0.55 });
  const tower = inst(turbineTower(), white, 24), rotor = inst(turbineRotor(), white, 24);
  const list = [];
  let ang = 0;
  return {
    meshes: [tower, rotor],
    place(ch, rnd, r0) {
      if (rnd() < L.profile.turbineChance) {
        const s = rnd() < 0.5 ? 1 : -1, d = 55 + rnd() * 95;
        ch.turbines.push({ r: r0 + rnd() * CHUNK, x: sideX(s, d), d, s, phase: rnd() * 6.28, rot: (rnd() - 0.5) * 0.6 });
      }
    },
    fill(chunks, base, T) {
      list.length = 0;
      let k = 0;
      for (const ch of chunks) for (const tb of ch.turbines) {
        if (k >= 24) break;
        if (L.bauBelegt(tb.r, tb.d, tb.s, 14)) continue;
        const y = L.height(tb.r, tb.d, tb.s);
        T.position.set(tb.x, y - 0.5, base - tb.r); T.rotation.set(0, tb.rot, 0); T.scale.set(1, 1, 1); T.updateMatrix();
        tower.setMatrixAt(k, T.matrix);
        list.push({ i: k++, x: tb.x, y: y + 78.6, z: base - tb.r - 3.6, rot: tb.rot, phase: tb.phase });
      }
      tower.count = rotor.count = k;
    },
    update(dt, rP, cam, T) {
      ang += dt * 1.1;
      for (const t of list) { T.position.set(t.x, t.y, t.z); T.rotation.set(0, t.rot, ang + t.phase); T.scale.set(1, 1, 1); T.updateMatrix(); rotor.setMatrixAt(t.i, T.matrix); }
      if (list.length) rotor.instanceMatrix.needsUpdate = true;
    },
  };
};

// Hochstraße / Viadukt: Fahrbahnplatte unter beiden Richtungsfahrbahnen, Pfeiler mit Querriegel bis zum Grund
KITS.deck = (L) => {
  const D = L.profile.deck;
  const mat = new THREE.MeshStandardMaterial({ color: D.slab, roughness: 0.86 });
  const w = R0 - L0 + 0.8, cx = (R0 + L0) / 2;
  const slabG = new THREE.BoxGeometry(w, 2.1, 10.04); slabG.translate(cx, -1.32, 0);
  const lip = new THREE.BoxGeometry(0.35, 0.9, 10.04); lip.translate(R0 + 0.4, -0.2, 0);
  const lip2 = new THREE.BoxGeometry(0.35, 0.9, 10.04); lip2.translate(L0 - 0.4, -0.2, 0);
  const slab = inst(merge([slabG, lip, lip2]), mat, 80, { receive: true });
  const pierG = new THREE.BoxGeometry(2, 1, 2.6); pierG.translate(0, -0.5, 0);
  const pier = inst(pierG, mat, 80);
  const capG = new THREE.BoxGeometry(w - 4, 1.8, 3); capG.translate(cx, -3.3, 0);
  const cap = inst(capG, mat, 40);
  return {
    meshes: [slab, pier, cap],
    place(ch, rnd, r0) {
      for (let r = Math.ceil(r0 / 10) * 10; r < r0 + CHUNK; r += 10) if (L.inDeck(r + 5)) ch.deck.push(r + 5);
      for (let r = Math.ceil(r0 / D.pillarEvery) * D.pillarEvery; r < r0 + CHUNK; r += D.pillarEvery) {
        const dR = -L.height(r, 0.5, 1) + 1.5, dL = -L.height(r, 0.5, -1) + 1.5;
        if (Math.max(dR, dL) > 6.5) ch.piers.push({ r, dR, dL });
      }
    },
    fill(chunks, base, T) {
      let a = 0, b = 0, c2 = 0;
      T.rotation.set(0, 0, 0);
      for (const ch of chunks) {
        for (const r of ch.deck) { if (a >= 80) break; T.position.set(0, 0, base - r); T.scale.set(1, 1, 1); T.updateMatrix(); slab.setMatrixAt(a++, T.matrix); }
        for (const p of ch.piers) {
          if (c2 >= 40) break;
          T.position.set(0, 0, base - p.r); T.scale.set(1, 1, 1); T.updateMatrix(); cap.setMatrixAt(c2++, T.matrix);
          for (const [x, dep] of [[X_OUR, p.dR], [X_OPP, p.dL]]) { T.position.set(x, -4, base - p.r); T.scale.set(1, Math.max(0.5, dep - 4), 1); T.updateMatrix(); pier.setMatrixAt(b++, T.matrix); }
        }
      }
      slab.count = a; pier.count = b; cap.count = c2;
    },
  };
};

// Lawinengalerie: Dach über beiden Fahrbahnen, Bergseite geschlossen, Talseite mit Stützen
KITS.gallery = (L) => {
  const mat = beton(new THREE.MeshStandardMaterial({ color: 0x928f88, roughness: 0.88 }), L.roadU);
  const parts = [];
  const roof = new THREE.BoxGeometry(R0 + 1.8 - (L0 - 1.4), 0.9, 10.04); roof.translate((R0 + 1.8 + L0 - 1.4) / 2, 7.05, 0); parts.push(roof);
  const wall = new THREE.BoxGeometry(0.9, 7.8, 10.04); wall.translate(R0 + 1.35, 3.2, 0); parts.push(wall);
  const colG = new THREE.BoxGeometry(0.9, 6.6, 1.1); colG.translate(L0 - 0.9, 3.3, 0); parts.push(colG);
  const lint = new THREE.BoxGeometry(0.9, 0.7, 10.04); lint.translate(L0 - 0.9, 6.3, 0); parts.push(lint);
  const m = inst(merge(parts), mat, 40, { shadow: true, receive: true });
  return {
    meshes: [m],
    pre(ch, rnd, r0) {
      if (rnd() < 0.07) {
        const a = r0 + rnd() * 30, b = a + 70 + rnd() * 100;
        const v = L.lakeOpen(b + 90) > 0.3 ? L.viaduktPlatz(b + 90) : L.lakeOpen(a) > 0.3 ? L.viaduktPlatz(a) : 0;
        if (v && a < v + 90 && b > v - 110) return;                             // das Viadukt hat Vorrang
        const clash = L.galleryList.some((g) => a < g.b + 1300 && b > g.a - 1300) || L.exitList.some((e) => b > e.rg - 1200 && a < e.rg + 520)
          || L.bridgeList.some((x) => x.r > a - 80 && x.r < b + 80) || L.features.reserved.concat(L.features.shoulderRes).some(([p, q]) => a < q + 80 && b > p - 80) || L.features.zones.some((z) => a < z.r1 + 60 && b > z.r0 - 200);
        if (!clash && L.height(a, 14, 1) > 6 && !L.inDeck(a) && !L.inDeck(b)) L.galleryList.push({ a, b });
      }
    },
    place(ch, rnd, r0) {
      for (const g of L.galleryList) for (let r = Math.max(g.a, r0); r < Math.min(g.b, r0 + CHUNK); r += 10) ch.gallery.push(r + 5);
    },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const r of ch.gallery) { if (k >= 40) break; T.position.set(0, 0, base - r); T.updateMatrix(); m.setMatrixAt(k++, T.matrix); }
      m.count = k;
    },
  };
};

KITS.water = (L) => {
  const W = L.profile.water;
  // leichte Wellen aus zwei wandernden Rauschebenen, ortsfest zur Strecke; das Panorama am Horizont spiegelt sich darin
  const mat = new THREE.MeshStandardMaterial({ color: W.color, roughness: 0.16, metalness: 0, envMapIntensity: 0.35 });
  const U = { uNoise: L.roadU.uNoise, uWz: FELS_Z, uWt: { value: 0 }, uHz: { value: null }, uHzD: { value: new THREE.Vector4(0, 100, 1, 0) }, uHzF: { value: new THREE.Color() }, uHim: { value: new THREE.Color() }, uHim2: { value: new THREE.Color() }, uFlach: { value: new THREE.Color(...(W.flach || [0.1, 0.3, 0.3])) }, uUfer: { value: sideX(W.side, 10) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vWa;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vWa = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform sampler2D uNoise, uHz; uniform float uWz, uWt, uUfer; uniform vec4 uHzD; uniform vec3 uHzF, uHim, uHim2, uFlach; varying vec3 vWa; vec3 waN;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec2 w = vec2(vWa.x, uWz - vWa.z); float dist = length(vViewPosition);
    vec4 a = texture2D(uNoise, w / 34.0 + vec2(uWt * 0.011, uWt * 0.017)), b = texture2D(uNoise, w / 12.0 + vec2(-uWt * 0.031, uWt * 0.024)), c = texture2D(uNoise, w / 102.0 - vec2(0.0, uWt * 0.004));
    vec2 n = (a.ga - 0.5) * 0.2 + (b.ab - 0.5) * 0.17;
    waN = normalize(vec3(n.x, 1.0 + dist * 0.004, n.y));
    float ufer = 1.0 - smoothstep(0.0, 34.0, abs(vWa.x - uUfer) + (a.r - 0.5) * 26.0);
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.5 * c.r), uFlach, ufer * 0.75); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize((viewMatrix * vec4(waN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 V = normalize(cameraPosition - vWa), R = reflect(-V, waN); R.y = abs(R.y);
    float F = 0.03 + 0.62 * pow(1.0 - max(dot(V, waN), 0.0), 5.0);
    vec3 him = mix(uHim, uHim2, smoothstep(0.0, 0.3, R.y));
    float hy = 540.0 * R.y / max(0.05, length(R.xz)), u = atan(R.x, R.z) - uHzD.x;
    vec4 q = textureLod(uHz, vec2(u / 6.2831853, (hy + 14.0) / uHzD.y), 1.5); q.a *= uHzD.w * step(hy, uHzD.y - 14.0);
    him = mix(him, mix(q.rgb * uHzD.z, uHzF, 0.12), q.a);
    totalEmissiveRadiance += him * F; diffuseColor.rgb *= 1.0 - F * 0.8; }`);
  };
  mat.customProgramCacheKey = () => 'wasser1';
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), mat);
  plane.position.y = W.y; plane.receiveShadow = false;
  return {
    extras: [plane],
    update(dt, rP, cam) {
      plane.position.x = W.side < 0 ? -300 : 300; plane.position.z = (cam ? cam.position.z : 0) - 300;    // reicht unter die Hochstraße (Talquerung über den See)
      U.uWt.value = L.t % 6000;
      if (L.hz && L.horizon && !L.hz.offen) { U.uHz.value = L.hz.tex; U.uHzD.value.set(L.horizon.rotation.y, L.profile.horizon.height + 14, L.hzU.uTint.value, 1); } else U.uHzD.value.w = 0;
    },
    atmo(a) { U.uHzF.value.copy(a.fog); U.uHim.value.copy(a.horizon); U.uHim2.value.copy(a.mid); },
  };
};

// Stadt: vorn eine Häuserzeile dicht an der Hochstraße mit Leuchtreklamen und Lichtkanten, dahinter Bürotürme.
// Fenster leuchten nachts; jede Reklame wirft einen Streifen auf die nasse Fahrbahn.
const NEON = [[1.0, 0.1, 0.5], [0.1, 0.75, 1.0], [1.0, 0.16, 0.14], [0.72, 0.2, 1.0], [1.0, 0.55, 0.12], [0.2, 1.0, 0.75]];
KITS.buildings = (L) => {
  const low = L.quality === 'low', { map, em } = facadeTextures(5);
  const mat = new THREE.MeshStandardMaterial({ map, emissiveMap: em, emissive: 0xffffff, emissiveIntensity: 1.15, roughness: 0.42, metalness: 0.35 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec4 aGlow; varying vec4 vGlow; varying vec3 vHaus;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      {
        vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec3 p = position * sc;
        vec2 w = abs(normal.x) > 0.5 ? vec2(p.z, p.y) : vec2(p.x, p.y);
        vec2 q = w / vec2(28.0, 115.2);
        #ifdef USE_INSTANCING_COLOR
          q += vec2(fract(instanceColor.r * 91.7 + instanceColor.b * 13.1), floor(fract(instanceColor.g * 57.3) * 32.0) / 32.0);
        #endif
        if (abs(normal.y) > 0.5) q = vec2(0.5, 0.999);
        vMapUv = q; vEmissiveMapUv = q; vGlow = aGlow; vHaus = vec3(p.y, sc.y, abs(normal.y));
      }`);
    // Lichtfarbe der Etagen, Schein der Straße am Fuß, leuchtende Dachkante
    sh.fragmentShader = 'varying vec4 vGlow; varying vec3 vHaus;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float n = emissive.r; totalEmissiveRadiance *= mix(vec3(1.0), vGlow.rgb * 2.1, vGlow.a);
        float unten = exp(-max(0.0, vHaus.x - 12.0) * 0.07) * (1.0 - vHaus.z);
        totalEmissiveRadiance += (vGlow.rgb * 0.075 + vec3(0.03, 0.022, 0.035)) * unten * n;
        totalEmissiveRadiance += vGlow.rgb * 1.5 * step(vHaus.y - 0.7, vHaus.x) * (1.0 - vHaus.z) * step(0.45, vGlow.a) * n; }`);
  };
  mat.customProgramCacheKey = () => 'facade2'; weich(mat);
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const MAX = low ? 170 : 330, GM = low ? 60 : 130;
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); geo.setAttribute('aGlow', glow);
  const b = inst(geo, mat, MAX, { colors: true });
  // Leuchtreklame: abstrakte Zeichen aus einem Atlas (keine echten Marken)
  const sGeo = new THREE.BoxGeometry(1, 1, 0.35), feld = new THREE.InstancedBufferAttribute(new Float32Array(GM), 1); sGeo.setAttribute('aNr', feld);
  const sMat = new THREE.MeshBasicMaterial({ map: reklameTexture(), color: 0xffffff });
  sMat.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute float aNr;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vMapUv = vec2((uv.x + aNr) / 8.0, uv.y); if (abs(normal.z) < 0.5) vMapUv = vec2((0.02 + aNr) / 8.0, uv.y);'); };
  sMat.customProgramCacheKey = () => 'reklame1';
  const schild = inst(sGeo, sMat, GM, { colors: true });
  const kante = inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), GM, { colors: true });
  const gy = L.profile.terrain.groundY ?? 0;
  return {
    meshes: [b, schild, kante], mat,
    place(ch, rnd, r0) {
      for (const s of [1, -1]) {
        // vordere Zeile, Haus an Haus mit Gassen
        for (let r = r0 + rnd() * 6; r < r0 + CHUNK - 8;) {
          const dep = 12 + rnd() * 15, w = 13 + rnd() * 12, d = 5.5 + rnd() * 5, h = 26 + Math.pow(rnd(), 1.5) * 52, hue = rnd(), n = Math.floor(rnd() * NEON.length), k = rnd(), q = rnd();
          const rm = r + dep / 2; r += dep + 2 + rnd() * 9;
          if (s < 0 && L.bayAt(rm) > 0.25) continue;
          if (e2Nah(L, rm, sideX(s, d + w / 2), w / 2 + 7.5)) continue;
          if (L.blockedRight(s, rm, d, 16) || L.bridgeList.some((x) => Math.abs(rm - x.r) < 10 + dep / 2)) continue;
          ch.buildings.push({ x: sideX(s, d + w / 2), r: rm, w, dep, h, hue, n, glow: k < 0.4 ? 0.55 + q * 0.4 : 0.08, vorn: s, art: q, k });
        }
        for (let i = 0; i < (low ? 3 : 6); i++) {
          const d = 34 + Math.pow(rnd(), 1.2) * 240, r = r0 + rnd() * CHUNK, w = 14 + rnd() * 20, dep = 14 + rnd() * 20, h = (30 + Math.pow(rnd(), 1.5) * 110) * (0.7 + 0.6 * sstep(10, 200, d)), hue = rnd(), n = Math.floor(rnd() * NEON.length), k = rnd();
          if (s < 0 && L.bayAt(r) > 0.3 || e2Nah(L, r, sideX(s, d + w / 2), w / 2 + 7.5)) continue;
          ch.buildings.push({ x: sideX(s, d + w / 2), r, w, dep, h, hue, n, glow: k < 0.25 ? 0.5 : 0.06, vorn: 0, art: 0, k });
        }
      }
    },
    fill(chunks, base, T, c) {
      let k = 0, ns = 0, nk = 0;
      T.rotation.set(0, 0, 0);
      for (const ch of chunks) for (const q of ch.buildings) {
        if (k >= MAX) break;
        const z = base - q.r, N = NEON[q.n], N2 = NEON[(q.n + 1) % NEON.length];
        T.position.set(q.x, gy - 0.5, z); T.scale.set(q.w, q.h + 0.5, q.dep); T.updateMatrix();
        b.setMatrixAt(k, T.matrix); glow.setXYZW(k, N[0], N[1], N[2], q.glow); c.setRGB(0.6 + q.hue * 0.35, 0.62 + q.hue * 0.28, 0.7 + q.hue * 0.22); b.setColorAt(k++, c);
        if (!q.vorn) continue;
        const xi = q.x - q.vorn * q.w / 2, zf = z + q.dep / 2;                             // Hausecke zur Straße, der Kamera zugewandt
        if (q.art > 0.3 && ns < GM) {                                                       // Schild quer zur Straße, hochkant
          const h = 7 + q.k * 9, w = 2 + q.hue * 1.3, y = Math.min(gy + q.h - h / 2 - 1, 4 + q.hue * 10 + h / 2);
          T.position.set(xi - q.vorn * (w / 2 + 0.2), y, zf - 0.8); T.scale.set(w, h, 1); T.updateMatrix();
          schild.setMatrixAt(ns, T.matrix); feld.setX(ns, Math.floor(q.k * 977) % 8); c.setRGB(N2[0] * 1.5 + 0.12, N2[1] * 1.5 + 0.12, N2[2] * 1.5 + 0.12); schild.setColorAt(ns++, c);
          if (!L.imTunnel(base - zf, 12)) L.streifen?.dazu(T.position.x, Math.max(3, y), zf, 1.1 + w * 0.35, N2[0] * 0.17, N2[1] * 0.17, N2[2] * 0.17);
        }
        if (q.art < 0.62 && nk < GM - 1) {                                                  // Lichtkante an der Hausecke
          T.position.set(xi + q.vorn * 0.05, gy + q.h / 2, zf + 0.05); T.scale.set(0.22, q.h, 0.22); T.updateMatrix();
          kante.setMatrixAt(nk, T.matrix); c.setRGB(N[0] * 1.9 + 0.1, N[1] * 1.9 + 0.1, N[2] * 1.9 + 0.1); kante.setColorAt(nk++, c);
          if (!L.imTunnel(base - zf, 12)) L.streifen?.dazu(xi, Math.max(4, gy + q.h * 0.45), zf, 0.8, N[0] * 0.28, N[1] * 0.28, N[2] * 0.28);
        }
      }
      b.count = k; schild.count = ns; kante.count = nk; glow.needsUpdate = feld.needsUpdate = true;
    },
    atmo(a) { const n = Math.min(1, (a.night || 0) * 1.3); mat.emissiveIntensity = 0.25 + 1.15 * n; mat.emissive.setScalar(0.3 + 0.7 * n); },
  };
};

// Schallschutzwände (Glas mit Rahmen) abschnittsweise auf beiden Außenseiten
KITS.barrier = (L) => {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x6a7079, roughness: 0.5, metalness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.32, depthWrite: false });
  const fp = [];
  const post = new THREE.BoxGeometry(0.22, 3.4, 0.22); post.translate(0, 1.7, -4); fp.push(post);
  const top = new THREE.BoxGeometry(0.2, 0.2, 8.02); top.translate(0, 3.35, 0); fp.push(top);
  const low = new THREE.BoxGeometry(0.25, 0.9, 8.02); low.translate(0, 0.45, 0); fp.push(low);
  const frame = inst(merge(fp), frameMat, 240);
  const glassG = new THREE.PlaneGeometry(8, 2.4); glassG.rotateY(Math.PI / 2); glassG.translate(0, 2.1, 0);
  const glass = inst(glassG, glassMat, 240);
  glass.renderOrder = 2;
  return {
    meshes: [frame, glass],
    place(ch, rnd, r0) {
      for (const s of [1, -1]) for (let r = Math.ceil(r0 / 8) * 8; r < r0 + CHUNK; r += 8) {
        if (noise1(r / 420 + (s > 0 ? 5 : 11)) < 0.46) continue;
        if (L.blockedRight(s, r, 1, 4) || L.imTunnel(r, 6)) continue;
        if (L.bridgeList.some((b) => Math.abs(r - b.r) < 10)) continue;
        ch.barrier.push({ r: r + 4, x: s > 0 ? RAIL_R + 0.5 : LEFT_OUT - 0.35 });
      }
    },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const p of ch.barrier) { if (k >= 240) break; T.position.set(p.x, 0, base - p.r); T.updateMatrix(); frame.setMatrixAt(k, T.matrix); glass.setMatrixAt(k++, T.matrix); }
      frame.count = glass.count = k;
    },
  };
};

// Straßenlaternen mit Lichtfleck auf der Fahrbahn (nachts), rechts und/oder im Mittelstreifen
KITS.lamps = (L) => {
  const Lp = L.profile.lamps, H = Lp.height;
  const metal = new THREE.MeshStandardMaterial({ color: 0x5a5e66, roughness: 0.45, metalness: 0.6 });
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const rightParts = [new THREE.CylinderGeometry(0.11, 0.17, H, 8)];
  rightParts[0].translate(0, H / 2, 0);
  if (Lp.curved) { let px = 0, py = H; for (let i = 1; i <= 4; i++) { const a = (i / 4) * Math.PI / 2, nx = -Math.sin(a) * 2.6, ny = H + (1 - Math.cos(a)) * -0.2 + Math.sin(a) * 0.9; rightParts.push(beam(V(px, py, 0), V(nx, ny, 0), 0.12)); px = nx; py = ny; } }
  else rightParts.push(beam(V(0, H - 0.1, 0), V(-2.6, H + 0.3, 0), 0.12));
  const midParts = [new THREE.CylinderGeometry(0.12, 0.18, H, 8)];
  midParts[0].translate(0, H / 2, 0);
  midParts.push(beam(V(0, H - 0.1, 0), V(2.4, H + 0.3, 0), 0.12), beam(V(0, H - 0.1, 0), V(-2.4, H + 0.3, 0), 0.12));
  const poleR = inst(merge(rightParts), metal, 40), poleM = inst(merge(midParts), metal, 40);
  const headMat = new THREE.MeshBasicMaterial({ color: Lp.color });
  const head = inst(new THREE.BoxGeometry(0.9, 0.22, 0.42), headMat, 80);
  const poolMat = new THREE.MeshBasicMaterial({ map: poolTexture(), color: Lp.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const pool = inst(new THREE.PlaneGeometry(9, 15).rotateX(-Math.PI / 2), poolMat, 80);
  pool.renderOrder = 1;
  const base = new THREE.Color(Lp.color);
  const both = Lp.x === 'both';
  return {
    meshes: [poleR, poleM, head, pool],
    place(ch, rnd, r0) {
      for (let r = Math.ceil(r0 / Lp.every) * Lp.every; r < r0 + CHUNK; r += Lp.every) {
        if (L.imTunnel(r, 22)) continue;
        if (!L.blockedRight(1, r, 1, 4) && !L.bridgeList.some((b) => Math.abs(r - b.r) < 12)) ch.lamps.push({ r, m: 0 });
        if (both) ch.lamps.push({ r: r + Lp.every / 2, m: 1 });
      }
    },
    fill(chunks, base2, T) {
      let a = 0, b = 0, h = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const l of ch.lamps) {
        const z = base2 - l.r;
        if (!l.m) {
          if (a >= 40) continue;
          const x = RAIL_R + 0.75;
          T.position.set(x, 0, z); T.updateMatrix(); poleR.setMatrixAt(a++, T.matrix);
          T.position.set(x - 2.6, H + (Lp.curved ? 0.62 : 0.22), z); T.updateMatrix(); head.setMatrixAt(h, T.matrix);
          T.position.set(x - 3.4, 0.035, z + 1); T.updateMatrix(); pool.setMatrixAt(h++, T.matrix);
          L.streifen?.dazu(x - 2.6, H, z, 0.5, base.r * 0.5, base.g * 0.5, base.b * 0.5);
        } else {
          if (b >= 40) continue;
          T.position.set(XM, 0, z); T.updateMatrix(); poleM.setMatrixAt(b++, T.matrix);
          for (const sx of [1, -1]) {
            T.position.set(XM + sx * 2.4, H + 0.22, z); T.updateMatrix(); head.setMatrixAt(h, T.matrix);
            T.position.set(XM + sx * 3.4, 0.035, z + 1); T.updateMatrix(); pool.setMatrixAt(h++, T.matrix);
            L.streifen?.dazu(XM + sx * 2.4, H, z, 0.5, base.r * 0.5, base.g * 0.5, base.b * 0.5);
          }
        }
      }
      poleR.count = a; poleM.count = b; head.count = pool.count = h;
    },
    atmo(a) {
      const n = Math.min(1, Math.max(0, ((a.night || 0) - 0.15) / 0.55));
      headMat.color.copy(base).multiplyScalar(0.25 + n * 1.6);
      poolMat.opacity = Lp.pool * n * 0.5;
      poolMat.visible = n > 0.02;
    },
  };
};

// Hochstraße quer über die Autobahn (Tokyo): Platte mit Brüstung und Lichtpunkten, Stützen bis zum Grund
KITS.crossing = (L) => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x777a80, roughness: 0.8 });
  const gy = L.profile.terrain.groundY ?? 0, Y = 11;
  const parts = [];
  const deck = new THREE.BoxGeometry(170, 1.8, 13); deck.translate(-10, Y + 0.9, 0); parts.push(deck);
  for (const z of [-6.3, 6.3]) { const p = new THREE.BoxGeometry(170, 1.2, 0.35); p.translate(-10, Y + 2.3, z); parts.push(p); }
  for (const x of [R0 + 5, L0 - 5]) { const c = new THREE.BoxGeometry(2.4, Y - gy, 3); c.translate(x, (Y + gy) / 2, 0); parts.push(c); }
  const mc = new THREE.BoxGeometry(1.1, Y, 2); mc.translate(XM, Y / 2, 0); parts.push(mc);
  const m = inst(merge(parts), mat, 6, { shadow: true, receive: true });
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
  const lg = [];
  for (let x = -90; x <= 70; x += 7) for (const z of [-6.5, 6.5]) { const b = new THREE.BoxGeometry(0.5, 0.25, 0.12); b.translate(x, Y + 2.95, z); lg.push(b); }
  const lights = inst(merge(lg), lightMat, 6);
  return {
    meshes: [m, lights],
    pre(ch, rnd, r0) { placeBridge(L, ch, rnd, r0, 0.14, 560, 'crossing'); },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const b of ch.bridges) if (b.kind === 'crossing' && k < 6) { T.position.set(0, 0, base - b.r); T.updateMatrix(); m.setMatrixAt(k, T.matrix); lights.setMatrixAt(k++, T.matrix); }
      m.count = lights.count = k;
    },
  };
};

// Wahrzeichen in großem Abstand (roter Gitterturm)
KITS.tower = (L) => {
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  mat.color.setRGB(0.95, 0.72, 0.62);       // warm angestrahlt, die roten Felder bleiben rot
  const m = inst(latticeTowerGeometry(), mat, 2);
  const gy = L.profile.terrain.groundY ?? 0;
  return {
    meshes: [m],
    place(ch, rnd, r0) {
      if (rnd() < 0.12 && !L.marks.some((q) => Math.abs(q.r - r0) < 1700)) {
        const s = rnd() < 0.35 ? 1 : -1, q = { r: r0 + rnd() * CHUNK, x: sideX(s, 54 + rnd() * 30), kind: 'tower' };        // Fuß misst über Eck 37 m: weit genug von Fahrbahn und zweiter Ebene
        L.marks.push(q); ch.tower.push(q);
      }
    },
    fill(chunks, base, T) {
      let k = 0;
      T.rotation.set(0, 0.4, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const q of ch.tower) if (k < 2) { T.position.set(q.x, gy, base - q.r); T.updateMatrix(); m.setMatrixAt(k++, T.matrix); L.streifen?.dazu(q.x * 0.55, 60, base - q.r, 3.4, 1.5, 0.22, 0.1); }
      m.count = k;
    },
  };
};

// Hafen- und Stadtlichter als Lichtpunkte
KITS.citylights = (L) => {
  const MAX = 1400;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
  geo.setDrawRange(0, 0);
  const mat = new THREE.PointsMaterial({ size: 2.4, map: dotTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const gy = L.profile.terrain.groundY ?? 0;
  const COLS3 = [[1, 0.82, 0.55], [0.85, 0.92, 1], [1, 0.35, 0.3], [1, 0.7, 0.4]];
  return {
    meshes: [pts],
    place(ch, rnd, r0) {
      for (let i = 0; i < 70; i++) {
        const s = rnd() < 0.7 ? -1 : 1, d = 25 + Math.pow(rnd(), 0.8) * 300, r = r0 + rnd() * CHUNK, k = rnd(), hy = rnd();
        const bay = s < 0 ? L.bayAt(r) : 0;
        ch.citylights.push({ x: sideX(s, d), y: gy + 0.6 + (bay > 0.3 ? -1.4 : hy * 3), r, c: COLS3[Math.floor(k * 4) % 4] });
      }
    },
    fill(chunks, base) {
      const p = geo.attributes.position, c = geo.attributes.color;
      let n = 0;
      for (const ch of chunks) for (const q of ch.citylights) { if (n >= MAX) break; p.setXYZ(n, q.x, q.y, base - q.r); c.setXYZ(n, ...q.c); n++; }
      geo.setDrawRange(0, n); p.needsUpdate = c.needsUpdate = true;
    },
  };
};

KITS.palms = (L) => ({
  place(ch, rnd, r0) {
    for (const s of [1, -1]) {
      const reihe = noise1(r0 / 520 + (s > 0 ? 7 : 19)) > 0.5;
      ch.wald[s > 0 ? 0 : 1] = reihe ? 0.5 : 0;
      if (reihe) for (let r = Math.ceil(r0 / 15) * 15; r < r0 + CHUNK; r += 15) {      // gepflanzte Reihe am Rand
        const a = rnd(), b = rnd(), c = ton(rnd, 0.14);
        if (!freiFuer(L, s, r, 5.5, 6)) continue;
        const h = 9.5 + a * 3.5;
        pflanze(L, ch, r + b * 2, s, 5 + b * 1.6, h, h * 1.05, a < 0.5 ? 'palme1' : 'palme2', { m: b < 0.5 ? -1 : 1, q: 0, w: 0.012, c });
      }
      for (let i = 0; i < 3; i++) if (rnd() < 0.4) {                                    // lose Gruppen in den Dünen
        const r = r0 + rnd() * CHUNK, d = 14 + rnd() * 80, n = 1 + Math.floor(rnd() * 3);
        for (let j = 0; j < n; j++) {
          const a = rnd(), b = rnd(), c = ton(rnd, 0.14), dd = d + (b - 0.5) * 9, h = 7 + a * 5;
          if (freiFuer(L, s, r + a * 8, dd, 10)) pflanze(L, ch, r + a * 8, s, dd, h, h * (j === 2 ? 1.1 : 1.05), j === 2 ? 'akazie' : a < 0.5 ? 'palme1' : 'palme2', { m: b < 0.5 ? -1 : 1, q: 0.1, w: 0.01, c });
        }
      }
    }
  },
});

KITS.shrubs = (L) => {
  const S = L.profile.shrubs;
  return {
    place(ch, rnd, r0) {
      const n = Math.round(S.perChunk * (L.quality === 'low' ? 0.6 : 1));
      for (const s of [1, -1]) for (let i = 0; i < n; i++) {
        const r = r0 + rnd() * CHUNK, d = 2.8 + Math.pow(rnd(), 1.9) * 150, a = rnd(), k = rnd(), b = rnd(), c = ton(rnd, 0.22);
        if (!freiFuer(L, s, r, d, 6, 0.7)) continue;
        const f = S.sorten[Math.floor(k * S.sorten.length) % S.sorten.length], gross = f === 'wacholder' || f === 'kiefer' || f === 'akazie';
        if (gross && d < 9) continue;
        const h = gross ? 3.2 + a * 3.4 : 0.7 + a * 1.1;
        pflanze(L, ch, r, s, d, h, h * (gross ? 1.05 : 1.5 + b * 0.5), f, { m: b < 0.5 ? -1 : 1, q: 0.1, w: 0.015, weit: gross ? 0 : 300, c });
      }
    },
  };
};

// Tafel- und Zeugenberge aus Sandstein (Schichten über den Felsshader)
KITS.mesas = (L) => {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  patchRock(mat, { ...L.profile.rock, from: 0.12, to: 0.32 }, L.roadU); weich(mat);
  const ms = [mesaGeometry(3), mesaGeometry(8, true)].map((g) => inst(g, mat, 24));
  return {
    meshes: ms,
    place(ch, rnd, r0) {
      for (const s of [1, -1]) if (rnd() < 0.55) {
        const butte = rnd() < 0.45, R = butte ? 8 + rnd() * 9 : 18 + rnd() * 30, d = R * 1.5 + (butte ? 12 : 22) + rnd() * 90, r = r0 + rnd() * CHUNK;
        const Hh = butte ? 40 + rnd() * 40 : 28 + rnd() * 50;
        if (L.blockedRight(s, r, d - R, 20) || L.bridgeList.some((b) => Math.abs(r - b.r) < R + 30)) continue;
        let y = 1e9; for (const [a, b] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) y = Math.min(y, L.height(r + a * R, Math.max(2, d + b * R), s));
        if (d - R * 1.6 < 100 && Math.max(L.schlucht(r - R, s), L.schlucht(r + R, s)) > 0.02) continue;      // Schlucht und Gegenwand bleiben frei
        if (d - R * 1.6 < 14 && L.canyonWall(r, s) > 0.05) continue;       // auf der Wandkante hinge der Schuttfuß in der Luft
        ch.mesas.push({ r, x: sideX(s, d), y: y - 2, R, H: Hh, v: butte ? 1 : 0, rot: rnd() * 6.28 });
      }
    },
    fill(chunks, base, T) {
      const n = [0, 0];
      for (const ch of chunks) for (const q of ch.mesas) {
        const i = n[q.v]++;
        if (i >= 24) continue;
        T.position.set(q.x, q.y, base - q.r); T.rotation.set(0, q.rot, 0); T.scale.set(q.R, q.H, q.R); T.updateMatrix();
        ms[q.v].setMatrixAt(i, T.matrix);
      }
      ms[0].count = Math.min(n[0], 24); ms[1].count = Math.min(n[1], 24);
    },
  };
};

// Autobahnkreuz: querende Autobahn auf zwei Brücken, Rampen, Überflieger und Lichtmasten (Formen in decor.js); höchstens eines im Bild
KITS.kreuz = (L) => {
  const F = kreuzForm(), mat = weich(beton(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), L.roadU));
  const m = inst(F.bau, mat, 1, { receive: true });
  // Dämme der Rampen mit dem Boden der Welt
  const g = F.damm, p = g.attributes.position, uv = new Float32Array(p.count * 2), weg = new Float32Array(p.count * 3), col = new Float32Array(p.count * 3), G = L.profile.ground;
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / 7; uv[i * 2 + 1] = -p.getZ(i) / 7; weg[i * 3] = 9999; weg[i * 3 + 1] = 20; const v = 0.9 + h2(p.getX(i) >> 2, p.getZ(i) >> 3) * 0.16; col[i * 3] = G[0] * v; col[i * 3 + 1] = G[1] * v; col[i * 3 + 2] = G[2] * v; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aWeg', new THREE.BufferAttribute(weg, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const damm = new THREE.Mesh(g, L.groundMat); damm.receiveShadow = true; damm.frustumCulled = false; damm.visible = false; L.group.add(damm);
  return {
    meshes: [m], damm,
    frei() { L.group.remove(damm); g.dispose(); },
    pre(ch, rnd, r0) { for (const k of L.kreuze) if (k.r >= r0 && k.r < r0 + CHUNK) for (const b of [{ r: k.r, kind: 'kreuz' }, { r: k.r + 79, kind: 'flieger', m: 0.59 }]) { ch.bridges.push(b); L.bridgeList.push(b); } },
    fill(chunks, base, T) {
      const last = chunks.length ? (chunks[chunks.length - 1].c + 1) * CHUNK : 0, k = L.kreuze.find((q) => q.r + KREUZ.NACH > chunks[0]?.c * CHUNK && q.r - KREUZ.VOR < last);
      m.count = k ? 1 : 0; damm.visible = !!k;
      if (k) { T.position.set(0, 0, base - k.r); T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1); T.updateMatrix(); m.setMatrixAt(0, T.matrix); damm.position.z = base - k.r; }
    },
  };
};

// Hohes Bogenviadukt: kommt weit vorn aus dem Berg rechts, quert die Straße in 28 m Höhe und schwingt links über den See
KITS.viadukt = (L) => {
  const m = inst(viaduktForm(), weich(beton(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), L.roadU)), 2, { receive: true });
  return {
    meshes: [m],
    pre(ch, rnd, r0) {
      // fester Platz in jedem offenen Seestück (alle 3,4 km): so kommt auf jeder Fahrt bis 5 km mindestens eines
      const r = L.forceBridge >= r0 && L.forceBridge < r0 + CHUNK ? r0 + 30 : L.lakeOpen(r0 + 30) > 0.3 ? L.viaduktPlatz(r0 + 30) : 0;
      if (!r || !(r >= r0 && r < r0 + CHUNK) || L.galleryList.some((g) => r > g.a - 90 && r < g.b + 60)) return;
      const b = { r, kind: 'viadukt' }; ch.bridges.push(b); L.bridgeList.push(b);
    },
    fill(chunks, base, T) {
      let k = 0; T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) for (const b of ch.bridges) if (b.kind === 'viadukt' && k < 2) { T.position.set(0, 0, base - b.r); T.updateMatrix(); m.setMatrixAt(k++, T.matrix); }
      m.count = k;
    },
  };
};

// Felsnasen an den Wänden und auf ihrer Kante, Blöcke am Fuß: gibt den Einschnitten Tiefe und eine gezackte Silhouette
KITS.fels = (L) => {
  const F = L.profile.fels, low = L.quality === 'low', MAX = low ? 60 : 150;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94 });
  patchRock(mat, { ...L.profile.rock, from: 0.1, to: 0.34 }, L.roadU);
  const ms = [felsForm(3, F.oben), felsForm(11, F.oben)].map((g) => inst(g, mat, MAX));
  return {
    meshes: ms,
    place(ch, rnd, r0) {
      const n = low ? F.n >> 1 : F.n;
      for (const s of [1, -1]) for (let i = 0; i < n; i++) {
        const r = r0 + rnd() * CHUNK, a = rnd(), b = rnd(), c = rnd(), e = rnd(), f = rnd(), art = a < 0.42 ? 'kante' : a < 0.8 ? 'wand' : 'fuss';
        const d = art === 'kante' ? 10 + b * 7 : art === 'wand' ? 6.4 + b * 4.5 : 4.6 + b * 2.4, y = L.height(r, d, s);
        const wand = L.height(r, 15, s) > 5;
        if (!wand && !(F.lose && f < F.lose)) continue;
        if (L.blockedRight(s, r, d, 9) || L.bauBelegt(r, d, s, 5) || L.imTunnel(r, 12) || (L.profile.water && y < L.profile.water.y - 1)) continue;
        if (!wand) { const q = 0.5 + c * c * 2.6, dd = 7 + b * b * 70; ch.fels.push({ r, x: sideX(s, dd), y: L.height(r, dd, s) + q * 0.1, sx: q * 1.2, sy: q * (0.6 + e * 0.4), sz: q * 1.1, rx: 0, ry: e * 6.28, v: i & 1 }); continue; }
        const k = art === 'fuss' ? 0.34 : 1, sy = (1.7 + c * 3.1) * k * (art === 'kante' ? 1.15 : 1), sx = (1.3 + e * 1.7) * k, sz = (1.8 + f * 3.2) * k;
        ch.fels.push({ r, x: sideX(s, Math.max(d, 3.2 + sx * 1.25)), y: y + sy * (art === 'kante' ? 0.1 : -0.05), sx, sy, sz, rx: art === 'fuss' ? 0 : s * -0.22, ry: (e - 0.5) * 0.9 + (i & 2 ? Math.PI : 0), v: i & 1 });
      }
    },
    fill(chunks, base, T) {
      const n = [0, 0];
      for (const ch of chunks) for (const q of ch.fels) {
        if (n[q.v] >= MAX) continue;
        T.position.set(q.x, q.y, base - q.r); T.rotation.set(0, q.ry, q.rx); T.scale.set(q.sx, q.sy, q.sz); T.updateMatrix(); ms[q.v].setMatrixAt(n[q.v]++, T.matrix);
      }
      ms[0].count = n[0]; ms[1].count = n[1]; T.rotation.set(0, 0, 0);
    },
  };
};

// Zweite Hochstraßen-Ebene (Tokyo Bay): schwingt links heran, läuft in 17 m Höhe neben der Gegenfahrbahn her und quert dann
// auf Portalrahmen nach rechts oder biegt wieder nach links ab. Stiele stehen nur neben den Fahrbahnen und im Mittelstreifen.
const E2 = { Y: 17.6, EIN: 150, QUER: 240, AUS: 150, XL: L0 - 8.2, XR: R0 + 8.2 };
function e2X(q, r) {
  const u = r - q.a;
  if (u < E2.EIN) return E2.XL - 95 * ((E2.EIN - u) / E2.EIN) ** 2;
  if (r < q.qs) return E2.XL;
  if (!q.quer) return E2.XL - 95 * ((r - q.qs) / E2.AUS) ** 2;
  if (r < q.qs + E2.QUER) return E2.XL + (E2.XR - E2.XL) * sstep(q.qs, q.qs + E2.QUER, r);
  return E2.XR + 95 * ((r - q.qs - E2.QUER) / E2.AUS) ** 2;
}
KITS.ebene2 = (L) => {
  const gy = L.profile.terrain.groundY ?? 0, mat = beton(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), L.roadU);
  const deck = inst(hochstrasseForm(), mat, 80, { receive: true }), kasten = inst(stuetzeForm(), mat, 110);
  const lg = [], F = [[1.5, 0.8, 0.34], [0.3, 0.95, 1.35]];
  [5.5, -5.5].forEach((x, i) => { const b = new THREE.BoxGeometry(0.14, 0.16, 9.2); b.translate(x, -0.68, 0); lg.push(colorize(b, F[i])); });
  for (const x of [-5.1, 5.1]) { const b = new THREE.BoxGeometry(0.5, 0.18, 0.3); b.translate(x, 2.86, 0); lg.push(colorize(b, [1.9, 1.7, 1.4])); }
  const licht = inst(merge(lg), new THREE.MeshBasicMaterial({ vertexColors: true }), 80);
  return {
    meshes: [deck, kasten, licht],
    pre(ch, rnd, r0) {
      const E = L.ebenen, vorige = E[E.length - 1], k = rnd(), l = rnd();
      if (vorige && r0 < vorige.b + 420 + k * 500) return;
      if (!vorige && k < 0.35) return;
      const a = r0 + 10, qs = a + E2.EIN + Math.round((260 + l * 460) / 10) * 10, F = L.features, von = qs - 40, bis = qs + E2.QUER + E2.AUS;
      // quer über die Straße nur, wo rechts keine Ausfahrt, Baustelle oder Einhausung liegt
      const quer = !L.exitList.some((e) => bis > e.rg - 380 && von < e.rg + 500) && !F.reserved.some(([p, q]) => bis > p - 60 && von < q + 60) && !F.zones.some((z) => bis > z.r0 - 80 && von < z.r1 + 80);
      E.push({ a, qs, b: qs + E2.AUS + (quer ? E2.QUER : 0), quer });
    },
    place(ch, rnd, r0) {
      for (const q of L.ebenen) {
        if (q.b <= r0 || q.a >= r0 + CHUNK) continue;
        for (let r = Math.max(q.a, r0) + 5; r < Math.min(q.b, r0 + CHUNK); r += 10) ch.ebene2.push({ r, x: e2X(q, r), m: (e2X(q, Math.min(q.b, r + 5)) - e2X(q, Math.max(q.a, r - 5))) / 10 });
        for (let r = Math.ceil(r0 / 30) * 30; r < r0 + CHUNK; r += 30) {
          if (r < q.a || r > q.b || L.bridgeList.some((b) => Math.abs(b.r - r) < 9)) continue;
          const x = e2X(q, r), H = E2.Y - 2.1, kopf = { r, x, y: H - 0.45, w: 8.6, h: 0.9 }, K = (ch.stiele ||= []);
          if (x + 4.4 < L0 - 0.6 || x - 4.4 > R0 + 0.6) { K.push(kopf, { r, x, y: (H + gy) / 2 - 0.4, w: 2.2, h: H - gy }); continue; }
          // Portal: Riegel von Stiel zu Stiel, der Träger liegt immer ganz auf dem Riegel
          const links = x - 3 < XM, rechts = x + 3 > XM, xl = links ? Math.min(L0 - 1.7, x - 3.4) : XM, xr = rechts ? Math.max(R0 + 1.7, x + 3.4) : XM;
          K.push({ r, x: (xl + xr) / 2, y: H - 0.8, w: xr - xl + 1.6, h: 1.6 }, { r, x: XM, y: (H + gy) / 2 - 0.8, w: 1.05, h: H - gy });
          if (links) K.push({ r, x: L0 - 1.7, y: (H + gy) / 2 - 0.8, w: 1.6, h: H - gy });
          if (rechts) K.push({ r, x: R0 + 1.7, y: (H + gy) / 2 - 0.8, w: 1.6, h: H - gy });
        }
      }
    },
    fill(chunks, base, T) {
      let n = 0, k = 0; T.rotation.set(0, 0, 0); T.scale.set(1, 1, 1);
      for (const ch of chunks) {
        for (const q of ch.ebene2) {
          if (n >= 80) break;
          T.position.set(q.x, E2.Y, base - q.r); T.updateMatrix(); T.matrix.elements[8] = -q.m;     // Stücke längs scheren: der Träger läuft ohne Knick durch
          deck.setMatrixAt(n, T.matrix); licht.setMatrixAt(n++, T.matrix);
          if (Math.round(q.r / 10) % 3 === 0 && q.x > L0 - 24 && q.x < R0 + 24 && !L.imTunnel(q.r, 12)) L.streifen?.dazu(q.x + 5.5, E2.Y - 0.7, base - q.r, 0.8, 0.3, 0.15, 0.06);
        }
        for (const q of ch.stiele || []) { if (k >= 110) break; T.position.set(q.x, q.y + q.h / 2, base - q.r); T.scale.set(q.w / 2.3, q.h, 1); T.updateMatrix(); kasten.setMatrixAt(k++, T.matrix); T.scale.set(1, 1, 1); }
      }
      deck.count = licht.count = n; kasten.count = k;
    },
  };
};
/** liegt die zweite Ebene näher als rand an (r, x)? (Häuser und Turm halten Abstand) */
const e2Nah = (L, r, x, rand) => L.ebenen.some((q) => r > q.a - 15 && r < q.b + 15 && Math.abs(x - e2X(q, Math.min(q.b, Math.max(q.a, r)))) < rand);

// Flimmernde Luft über dem fernen Sand: ein schmales Band kurz vor dem Horizont, Verkehr und Schilder davor bleiben scharf
KITS.flimmern = (L) => {
  const U = { uT: { value: 0 }, uC: { value: new THREE.Color() }, uA: { value: 0 }, uNoise: L.roadU.uNoise, uX: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(560, 9, 1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uNoise; uniform float uT, uA, uX; uniform vec3 uC; varying vec2 vU;
      void main() {
        float x = vU.x * 7.0 + uX, a = texture2D(uNoise, vec2(x, vU.y * 0.35 - uT * 0.11)).g, b = texture2D(uNoise, vec2(x * 2.3 + 0.4, vU.y * 0.6 - uT * 0.19)).b;
        float zunge = 0.32 + 0.6 * a;                                        // Oberkante züngelt
        float k = smoothstep(0.0, 0.1, vU.y) * (1.0 - smoothstep(zunge * 0.55, zunge, vU.y)) * smoothstep(0.34, 0.62, a * 0.55 + b * 0.45);
        gl_FragColor = vec4(uC, k * uA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.renderOrder = 0.5; m.frustumCulled = false;
  return {
    extras: [m],
    update(dt, rP, cam) { U.uT.value = L.t % 600; U.uX.value = (rP / 9000) % 1; if (cam) m.position.set(cam.position.x * 0.9, 3.4, cam.position.z - 440); },
    atmo(a) { U.uC.value.copy(a.horizon).lerp(a.sunCol, 0.35).multiplyScalar(1.08); U.uA.value = 0.62 * Math.max(0, 1 - Math.max(0, (a.night || 0) - 0.3) * 2.2) * (1 - (a.rain || 0)); m.visible = U.uA.value > 0.02 && L.quality !== 'low'; },
  };
};

// Brücken: [Höhe der Unterkante, halbe Breite] für das Schattenband
const BR_FORM = { overpass: [7, 4.7], bogen: [11.6, 4.6], arch: [13, 4.6], crossing: [12, 6.6], viadukt: [28, 3.8], kreuz: [7, 15.4], flieger: [14, 5] };
const HZ_DUNST = { alps: [0.6, 0.1], mesas: [0.68, 0.3], dubai: [0.34, 0.1], tokyo: [0.5, 0.1] };      // Dunst des Horizontbilds bei klarem Wetter [am Fuß, oben]
const PRE_ORDER = ['kreuz', 'viadukt', 'overpass', 'archbridge', 'crossing', 'ebene2', 'gallery'];

export class Landscape {
  constructor(scene, features, opts = {}) {
    this.scene = scene; this.features = features;
    this.quality = opts.quality || 'high';
    this.aniso = opts.aniso || 4;
    this.group = new THREE.Group();            // alle Instanzen relativ zu base
    this.chunkGroup = new THREE.Group();       // Geländestücke (eigene Position)
    scene.add(this.group, this.chunkGroup);
    this.chunks = new Map();
    this.base = 0; this.dirty = true;
    this.tmp = new THREE.Object3D();
    this.col = new THREE.Color();
    this.bridgeList = []; this.galleryList = []; this.marks = []; this.viaPlan = new Map(); this.tunnel = null; features.land = this;
    this.kreuze = []; this.ebenen = [];        // Autobahnkreuze { r, rg }, zweite Hochstraßen-Ebene { a, b, quer }
    this.vor = null; this.setz = null; this.sofort = true;   // Stück in Arbeit, laufendes Neusetzen, nächstes Setzen ohne Aufteilung
    this.kits = []; this.shade = 0; this.t = 0;
    this.roadU = features.a.roadU;             // gemeinsames Schattenmuster (world.js)
    this.muster = 0; this.dichte = 1;
    fahrlichter(scene, this.roadU);
    this.lastAtmo = null;
    this.setWorld(opts.world || WORLDS.autobahn);
  }

  /** Grafikdetails umschalten (Einstellungen): nur die Deko neu aufbauen, Boden und Horizont bleiben stehen */
  setQuality(q) {
    q = q === 'low' ? 'low' : 'high';
    if (q === this.quality) return false;
    this.quality = q;
    if (this.profile) { this.clearKits(); this.buildKits(); this.reset(); if (this.lastAtmo) this.setAtmosphere(this.lastAtmo); }
    return true;
  }
  /** Anteil der gezeichneten Pflanzen 0..1 (automatische Bildqualität): wirkt sofort und baut nichts neu */
  setDichte(v) { if (v !== this.dichte) { this.dichte = v; this.dirty = true; } }
  /** Welt wechseln: alte Bauteile freigeben, neue erzeugen (nur vor einer Fahrt aufrufen) */
  setWorld(P) {
    if (typeof P === 'string') P = worldById(P);
    if (this.profile === P) return;
    this.clearWorld();
    this.profile = P;
    const tex = P.groundTex === 'grass' ? grassTexture(512, this.aniso) : plainGroundTexture(512, P.terrain.type === 'dunes' ? 1 : 0.15);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    this.groundMat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.96 });
    if (P.rock) patchRock(this.groundMat, P.rock, this.roadU, true);
    patchBoden(this.groundMat, P, this.roadU);
    this.features.a?.look?.(P);
    this.buildKits();
    this.buildHorizon();
    this.reset();
    if (this.lastAtmo) this.setAtmosphere(this.lastAtmo);
  }

  buildKits() {
    const P = this.profile, low = this.quality === 'low';
    // Pflanzen: ein Atlas, ein Material, ein Zeichenaufruf je Welt
    this.atlas = pflanzenAtlas(P.id, low ? 128 : 256);
    this.felder = this.atlas?.felder || {};
    if (this.atlas) {
      this.pfMat = pflanzenMaterial(this.atlas);
      this.pfMax = low ? 2600 : 5200;
      this.pf = pflanzenInstanzen(this.atlas, this.pfMat, this.pfMax);
      this.pf.name = 'pflanzen'; this.pf.receiveShadow = false;
      this.pfMat.userData.U.uGrow.value = this.atlas.offen ? 0 : 1;
      this.group.add(this.pf);
    }
    this.streifen = P.kits.includes('lamps') || P.kits.includes('buildings') ? lichtstreifen(this.roadU, low ? 60 : 220, P.nassLicht ?? 1) : null;
    fahrlichterStaerke(P.nassFahrlicht ?? 1);
    if (this.streifen) this.group.add(this.streifen.mesh);
    this.kits = P.kits.map((name) => {
      const kit = KITS[name](this);
      kit.name = name;
      for (const m of kit.meshes || []) this.group.add(m);
      for (const e of kit.extras || []) this.scene.add(e);
      return kit;
    });
    this.fein = !!P.terrain.fein; this.cols = this.fein ? COLS_FEIN : COLS; this.rows = this.fein ? ROWS_FEIN : ROWS;
    this.setz = null; this.sofort = true;
    this.kits.sort((a, b) => (PRE_ORDER.indexOf(b.name) >= 0) - (PRE_ORDER.indexOf(a.name) >= 0));
    this.abut = this.kits.find((k) => k.abut)?.abut || 0;
  }
  clearKits() {
    for (const k of this.kits) {
      for (const m of k.meshes || []) { this.group.remove(m); disposeObj(m); }
      for (const e of k.extras || []) { this.scene.remove(e); disposeObj(e); }
      k.frei?.();
    }
    this.kits = []; this.setz = null;
    if (this.streifen) { this.group.remove(this.streifen.mesh); this.streifen.dispose(); this.streifen = null; }
    if (this.pf) { this.group.remove(this.pf); this.pf.geometry.dispose(); this.pf.dispose(); this.pfMat.map = null; this.pfMat.dispose(); this.atlas.abbrechen(); this.pf = this.pfMat = this.atlas = null; }
  }
  clearWorld() {
    this.vorWeg();
    for (const ch of this.chunks.values()) this.dropChunk(ch);
    this.chunks.clear();
    this.clearKits();
    if (this.groundMat) { this.groundMat.map?.dispose(); this.groundMat.dispose(); this.groundMat = null; }
    if (this.horizon) { this.hz?.abbrechen(); this.hz = null; this.scene.remove(this.horizon); disposeObj(this.horizon); this.horizon = null; this.hzU = null; }
  }
  /** vorgebautes Stück verwerfen (seine Brücken stehen schon in der Liste) */
  vorWeg() { const v = this.vor; if (!v) return; this.vor = null; if (v.ch) this.bridgeList = this.bridgeList.filter((b) => !v.ch.bridges.includes(b)); v.fertig?.mesh?.geometry.dispose(); }
  dropChunk(ch) { if (ch.mesh) { this.chunkGroup.remove(ch.mesh); ch.mesh.geometry.dispose(); ch.mesh = null; } }

  /** Pflanzen aller Stücke in einem Zug setzen, nah vor fern (spart verdeckte Pixel) */
  fillPlants(chunks) {
    const P = this.pf;
    if (!P) return;
    const set = P.userData.setzen, base = this.base;
    let n = 0;
    for (const ch of chunks) for (const q of ch.pf) {
      if (n >= this.pfMax) break;
      if (this.dichte < 1 && Math.abs(q.r * 13.7 + q.x * 7.1) % 1 > this.dichte) continue;
      set(n++, q.x, q.y, base - q.r, q.b, q.h, q.f, q.m, q.q, q.w, q.weit, q.c[0], q.c[1], q.c[2]);
    }
    P.userData.fertig(n);
  }

  // --- Gelände ---
  get exitList() { return this.ex || (this.ex = this.features.exits.concat(Number.isFinite(this.features.nextExitR) ? [{ rg: this.features.nextExitR }] : [])); }
  /** rechts neben Ausfahrtsrampen frei halten (Abstand margin hinter der Rampe) */
  blockedRight(s, r, d, margin) {
    if (s < 0) return false;
    const wald = this.profile.forest;                     // hinter dem Rampenende darf der Wald wieder an die Straße, am Autobahnkreuz bleibt der Blick frei
    return this.exitList.some((e) => r > e.rg - 120 && r < e.rg + (wald && !e.kreuz ? 300 : 460) && d < rampX(e, r) - RAIL_R + margin);
  }
  // --- Autobahnkreuz: an jeder zweiten Ausfahrt, sofern dort weder Baustelle noch Tunnel liegt ---
  kreuzMoeglich(e) { return this.profile.kits.includes('kreuz') && e.num % 2 === 1; }
  kreuzePlanen(rP) {
    for (const e of this.features.exits) {
      if (e.kreuz !== undefined || !e.num || rP + AHEAD + 2 * CHUNK < e.rg + 60) continue;
      const r = e.rg + KREUZ.AB, F = this.features;
      let gebaut = false; for (const c of this.chunks.keys()) if ((c + 1) * CHUNK > e.rg + 95) gebaut = true;
      const frei = !gebaut && !(this.vor?.ch && (this.vor.c + 1) * CHUNK > e.rg + 95) && !this.kreuze.some((k) => r - k.r < 3400) && !F.zones.some((z) => z.r0 < r + 120 && z.r1 > r - 120)
        && !F.reserved.some(([a, b]) => a < r + KREUZ.NACH && b > e.rg);
      e.kreuz = frei && this.kreuzMoeglich(e);
      if (e.kreuz) this.kreuze.push({ r, rg: e.rg });
    }
    if (this.kreuze.length && this.kreuze[0].r < rP - 4000) this.kreuze.shift();
  }
  /** steht an (r, d) ein Bauwerk im Weg (Brücke, Viadukt, Kreuz mit Rampen)? */
  bauBelegt(r, d, s, rand = 0) {
    for (const b of this.bridgeList) {
      if (b.kind === 'viadukt') { if (Math.abs(r - b.r) < 90 && Math.abs(r - b.r - VIADUKT.weg(sideX(s, d))) < 8 + rand) return true; }
      else if (Math.abs(r - b.r) < 11 + rand && d < 34) return true;
    }
    for (const k of this.kreuze) if (r > k.r - KREUZ.VOR - 10 && r < k.r + KREUZ.NACH + 10 && kreuzBelegt(r - k.r, sideX(s, d), rand)) return true;
    return false;
  }
  bayAt(r) { return this.profile.terrain.type === 'city' ? sstep(0.45, 0.55, noise1(r / this.profile.terrain.bayM + 2)) : 0; }
  inDeck(r) {
    const D = this.profile.deck;
    if (!D) return false;
    if (D.always) return true;
    return Math.min(this.height(r, 0.3, 1), this.height(r, 0.3, -1)) < -0.3;
  }

  height(r, d, s) {
    const T = this.profile.terrain;
    let h;
    switch (T.type) {
      case 'alpine': h = this.hAlpine(r, d, s, T); break;
      case 'city': h = T.groundY - (s < 0 ? this.bayAt(r) * 2.5 * sstep(18, 34, d) : 0); break;
      case 'dunes': h = this.hDunes(r, d, s, T); break;
      case 'canyon': h = this.hCanyon(r, d, s, T); break;
      default: h = this.hRolling(r, d, s, T);
    }
    // Ausfahrten rechts frei und auf Fahrbahnhöhe halten
    if (s > 0) for (const e of this.exitList) {
      if (r > e.rg - 130 && r < e.rg + 460) {
        const xr = rampX(e, r) - RAIL_R;
        h *= 1 - (1 - sstep(xr + 6, xr + 22, d)) * sstep(e.rg - 130, e.rg - 90, r) * (1 - sstep(e.rg + 285, e.rg + 460, r));
      }
    }
    // Autobahnkreuz: ruhiges Gelände, Damm der querenden Autobahn
    for (const k of this.kreuze) {
      const q = r - k.r;
      if (q < -KREUZ.VOR || q > KREUZ.NACH + 30) continue;
      h *= 1 - 0.92 * sstep(-KREUZ.VOR, -KREUZ.VOR + 90, q) * (1 - sstep(KREUZ.NACH - 50, KREUZ.NACH + 30, q)) * sstep(2.5, 10, d) * (1 - sstep(190, 320, d));
      h += (KREUZ.H - 0.35 - h) * (1 - sstep(17, 42, Math.abs(q))) * sstep(4.6, 9, d) * (1 - sstep(235, 320, d));
    }
    if (this.tunnel && T.type !== 'city' && r > this.tunnel.r0 - 5 && r < this.tunnel.r1 + 5) h = Math.max(h, this.bergHoehe(Math.max(this.tunnel.r0, Math.min(this.tunnel.r1, r)), sideX(s, d)) * (1 - sstep(16, 75, d)));
    // Widerlager der Überführungen
    if (this.abut) for (const b of this.bridgeList) {
      if (b.kind !== 'overpass' && b.kind !== 'bogen') continue;
      const dz = Math.abs(r - b.r);
      if (dz < b.w) h = Math.max(h, (b.kind === 'bogen' ? 11.4 : this.abut) * (1 - sstep(8, b.w, dz)) * (b.kind === 'bogen' ? sstep(9, 21, d) : sstep(2, 8, d)));
    }
    return h;
  }
  // --- Tunnel (src/tunnel.js): Hügel über den Röhren, das Gelände steigt zwischen den Portalen bis aufs Dach ---
  /** Höhe über der Röhre; an den Portalen knapp über dem Dach, zur Mitte hin Berg */
  bergHoehe(r, x) {
    const t = this.tunnel, P = this.profile.terrain.type, M = P === 'alpine' ? 26 : P === 'canyon' ? 22 : P === 'dunes' ? 9 : 11;
    const k = sstep(0, 90, r - t.r0) * sstep(0, 90, t.r1 - r);
    return 11.3 + M * k * (0.75 + 0.5 * noise2(r / 60 + 3, x / 40)) + 0.5 * noise2(r / 14, x / 9) * sstep(0, 20, Math.min(r - t.r0, t.r1 - r));
  }
  imTunnel(r, rand = 0) { return !!this.tunnel && r > this.tunnel.r0 - rand && r < this.tunnel.r1 + rand; }
  tunnelSetzen(r0, r1) {
    const alt = this.tunnel;
    this.tunnel = r0 === null || r0 === undefined ? null : { r0, r1 };
    const t = this.tunnel || alt;
    if (t) this.neuBauen(t.r0 - 80, t.r1 + 80);
  }
  /** Stelle hinter dem ersten Hindernis für einen Tunnel in [a, b] (See, Tal, Brücke, Galerie), 0 = frei */
  tunnelStoerung(a, b) {
    for (const k of this.kreuze) if (k.r + KREUZ.NACH + 40 > a && k.rg < b) return k.r + KREUZ.NACH + 60;
    for (const q of this.ebenen) if (q.quer && q.b > a - 40 && q.qs < b + 40) return q.b + 60;
    this.ohneFenster = true; const st = this.gelaendeStoerung(a, b); this.ohneFenster = false; return st;
  }
  gelaendeStoerung(a, b) {
    for (const x of this.bridgeList) if (x.r > a - 60 && x.r < b + 60) return x.r + 80;
    for (const x of this.galleryList) if (x.b > a - 80 && x.a < b + 80) return x.b + 90;
    if (this.profile.terrain.type !== 'city') for (let r = a - 40; r <= b + 40; r += 20) if (this.inDeck(r) || this.lakeOpen(r) > 0.04 || Math.min(this.height(r, 12, 1), this.height(r, 12, -1)) < -3) return r + 60;
    return 0;
  }
  /** Stücke in [a, b] verwerfen; update baut sie neu */
  neuBauen(a, b) {
    if (this.vor && (this.vor.c + 1) * CHUNK > a && this.vor.c * CHUNK < b) this.vorWeg();
    for (const [k, ch] of this.chunks) if ((k + 1) * CHUNK > a && k * CHUNK < b) { this.sofort = true; this.dropChunk(ch); this.bridgeList = this.bridgeList.filter((q) => !ch.bridges.includes(q)); this.chunks.delete(k); this.dirty = true; }
  }
  /** Dachfläche des Hügels zwischen den Geländerändern (gleiches Raster und Material wie das Gelände) */
  bergDach(r0, r1) {
    const alt = this.tunnel; this.tunnel = { r0, r1 };
    const n = 9, pos = [], col = [], uv = [], weg = [], idx = [], cc = [0, 0, 0];
    const st = CHUNK / (this.rows - 1);
    for (let r = r0, j = 0; r <= r1 + 0.01; r += st, j++) for (let i = 0; i < n; i++) {
      const x = L0 + ((R0 - L0) * i) / (n - 1), y = this.bergHoehe(r, x);
      pos.push(x, y, -(r - r0)); this.groundColor(r, 20, 1, y, cc); col.push(...cc); uv.push(x / 7, ((r % 420) + 420) % 420 / 7); weg.push(9999, 20, 0);
      if (j && i) { const b = j * n + i, a = b - 1, c = a - n, d = b - n; idx.push(c, d, a, d, b, a); }
    }
    this.tunnel = alt;
    const g = new THREE.BufferGeometry();
    for (const [k, v, m] of [['position', pos, 3], ['color', col, 3], ['uv', uv, 2], ['aWeg', weg, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, m));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.groundMat); m.receiveShadow = true; m.frustumCulled = false;
    return m;
  }
  hRolling(r, d, s, P) {
    const k = noise1(r / P.sectionM + (s > 0 ? 3.1 : 17.7));
    const cut = sstep(0.55, 0.75, k), fill = 1 - sstep(0.2, 0.38, k);
    let h = -0.35 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 4.4, d));
    h += cut * P.cutH * sstep(3, 26, d) * (0.75 + noise1(r / 90 + s * 5) * 0.5);
    h -= fill * P.fillH * sstep(3, 14, d);
    h += P.hillH * sstep(40, 200, d) * (noise2(r / 520 + s * 9, d / 160) - 0.35);
    return h;
  }
  hAlpine(r, d, s, T) {
    let h = -0.35 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 4.4, d));
    // Pfeiler und Nischen: der Fuß der Wand springt vor und zurück, die Kante ist gezackt
    const kerbe = 3.4 * noise1(r / 27 + s * 3.3) + 1.7 * noise1(r / 8.7 + s * 7.1), zacke = 6 * (noise1(r / 19 + s * 5.7) - 0.35) * sstep(8, 15, d) * (1 - sstep(28, 60, d));
    if (s > 0) {
      h += T.cutH * sstep(3, 9.4, d - kerbe) * (0.6 + 0.7 * noise1(r / 150 + 5)) + zacke + d * 0.24;
      h += T.hillH * sstep(40, 260, d) * noise2(r / 600 + 3, d / 180);
    } else {
      const k = this.seeWert(r);
      const open = sstep(0.52, 0.66, k);
      const wall = T.cutH * 0.8 * sstep(3, 13, d - kerbe * 0.9) * (0.65 + 0.6 * noise1(r / 120 + 9)) + zacke + d * 0.12;
      const lake = -26 * sstep(4, 24, d) + 70 * sstep(200, 320, d) * (0.4 + noise2(r / 700, 3.3));
      h += wall + (lake - wall) * (this.ohneFenster ? open : this.seeBlick(r, d));
    }
    const v = this.tal(r);
    if (v > 0) h += (-44 + d * 0.14 + 8 * noise2(r / 90, d / 40 + s) - h) * v;
    return h;
  }
  /** Blick auf den See an (r, d) links, 0..1: vor dem offenen Panorama nur durch Lücken zwischen Felsriegeln, hinter denen schon das Ufer abfällt */
  seeBlick(r, d) {
    const T = this.profile.terrain;
    if (T.type !== 'alpine') return 0;
    const k = this.seeWert(r), offen = sstep(0.52, 0.66, k);
    if (offen >= 1) return 1;
    const zone = sstep(0.33, 0.42, k);
    if (zone <= 0) return offen;
    return Math.max(offen, zone * (1 - sstep(0.4, 0.56, noise1(r / 58 + 3))), zone * sstep(17, 34, d));
  }
  lakeOpen(r) { const T = this.profile.terrain; return T.type === 'alpine' ? sstep(0.52, 0.66, this.seeWert(r)) : 0; }
  /** Folge von Felswand (0,3), Lücken zwischen Felsriegeln (0,46) und offenem See (0,72): gut 700 m Riegel, dann rund 1 km See */
  seeWert(r) {
    const F = seeFolge(r), u = r - F.a, v = F.b - r;
    return u < v ? 0.3 + 0.16 * sstep(-760, -640, u) + 0.26 * sstep(-90, 60, u) : 0.3 + 0.16 * sstep(-340, -230, v) + 0.26 * sstep(-90, 60, v);
  }
  /** Talquerung auf der Hochstraße, 0..1: gut 400 m im Felsstück hinter dem See */
  tal(r) { const F = seeFolge(r); return F.t1 ? sstep(F.t0 - 60, F.t0 + 50, r) * (1 - sstep(F.t1 - 50, F.t1 + 60, r)) : 0; }
  /** Platz des Viadukts im offenen Seestück an r: rund 330 m nach dem ersten freien Blick, sonst die nächste Stelle ohne Ausfahrt und Sperrbereich. 0: keiner */
  viaduktPlatz(r) {
    const { k, a, b } = seeFolge(r), F = this.features, res = F.reserved;
    const frei = (q) => q >= a + 60 && q <= b - 150 && !this.exitList.some((e) => q > e.rg - 140 && q < e.rg + 480) && !res.some(([x, y]) => q > x - 70 && q < y + 130);
    const alt = this.viaPlan.get(k);
    if (alt && frei(alt)) return alt;
    let p = 0;
    for (let i = 0; i < 50 && !p; i++) p = frei(a + 330 + i * 15) ? a + 330 + i * 15 : frei(a + 330 - i * 15) ? a + 330 - i * 15 : 0;
    this.viaPlan.set(k, p);
    return p;
  }
  hDunes(r, d, s, T) {
    if (d < 2.5) return -0.04 * d;
    const q = noise2(r / 210 + s * 7.3, d / 85 + s);
    const ridge = 1 - Math.abs(2 * q - 1);
    const big = T.duneH * Math.pow(ridge, 1.6) * sstep(6, 40, d) * (0.45 + noise1(r / T.sectionM + s * 4));
    return big + 3 * noise2(r / 60 + s, d / 30) * sstep(3, 12, d) - 0.1;
  }
  canyonWall(r, s) { const T = this.profile.terrain; return sstep(0.44, 0.54, noise1(r / T.sectionM + (s > 0 ? 13 : 29))); }
  hCanyon(r, d, s, T) {
    const wall = this.canyonWall(r, s);
    const wh = T.wallH * (0.75 + 0.5 * noise1(r / 80 + s * 3));
    // Wand in drei Stufen, Fuß und Kante springen vor und zurück (Pfeiler und Nischen werfen Schatten)
    const t = Math.min(1, Math.max(0, (d - 4.1 - 4.2 * noise1(r / 33 + s * 11) - 1.9 * noise1(r / 10.5 + s * 5)) / 7.5)) * 3, st = (Math.floor(t) + sstep(0.08, 0.6, t - Math.floor(t))) / 3;
    let h = wall * (wh * (0.86 + 0.28 * noise1(r / 21 + s * 9))) * st * (1 + 0.6 * sstep(20, 90, d))
      + (1 - wall) * (1.5 * noise2(r / 70 + s, d / 40) * sstep(0.4, 9, d) + 6 * sstep(60, 250, d) * noise2(r / 400 + s * 2, d / 120));      // an der Fahrbahn genau auf Straßenhöhe, sonst klafft hinter der Planke ein Spalt
    // Abbruch: beginnt dicht hinter der Planke, die Gegenwand steigt wieder über die Ebene. Für den Tunnelplatz zählt weiter nur die breite Senke (ohneFenster)
    const drop = sstep(0.68, 0.76, noise1(r / T.dropM + (s > 0 ? 51 : 63))) * (1 - wall), n = this.ohneFenster ? 0 : this.tunnelAbstand(r);
    if (drop > 0) h += drop * (-58 * sstep(22 - 15 * n, 42 - 22 * n, d) * (1 - sstep(150 - 55 * n, 230 - 85 * n, d)) + n * 13 * sstep(100, 150, d) * (1 - sstep(220, 320, d)));
    h -= 0.3 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 4.4, d));
    const g = this.schlucht(r, s);
    if (g > 0) {
      // Die Gegenwand läuft schräg auf die Straße zu: sie steht dem Blick entgegen und liegt dabei in der Sonne, statt als dunkle Stirnwand zu enden
      const F = schluchtFenster(r), u = (r - F.a) / (F.b - F.a), D = 13 + 84 * Math.pow(1 - u, 1.15) + 11 * (noise1(r / 47 + 4) - 0.4), offen = sstep(12, 40, D);
      const e0 = 3.2 + 2.0 * noise1(r / 21 + 2) + 1.2 * noise1(r / 7.3), tief = (-50 - 14 * noise1(r / 60 + 8)) * offen, top = 17 + 15 * noise1(r / 110 + 6);
      const q = Math.min(1, Math.max(0, (d - D) / (10 + 16 * offen))) * 3, stufe = (Math.floor(q) + sstep(0.1, 0.75, q - Math.floor(q))) / 3;
      h += (-0.3 * sstep(0.2, 1.4, d) * (1 - sstep(2.2, 3.2, d)) + tief * sstep(e0, e0 + 6, d) + (top - tief * sstep(e0, e0 + 6, d)) * stufe * (1 + 0.3 * sstep(110, 240, d)) - h) * g;
    }
    return h;
  }
  /** 1 fern vom Tunnel, 0 an seinem Portal */
  tunnelAbstand(r) { const t = this.tunnel; return t ? sstep(10, 75, Math.max(t.r0 - r, r - t.r1)) : 1; }
  /** enge Schlucht rechts, 0..1: bricht dicht hinter der Planke ab. Mehrmals je 5 km, einige hundert Meter lang */
  schlucht(r, s) {
    if (s < 0 || this.ohneFenster || this.profile.terrain.type !== 'canyon') return 0;
    const F = schluchtFenster(r);
    return F ? sstep(F.a, F.a + 70, r) * (1 - sstep(F.b - 45, F.b, r)) * this.tunnelAbstand(r) : 0;
  }

  groundColor(r, d, s, y, out) {
    const P = this.profile, tint = P.ground, type = P.terrain.type;
    const fn = noise2(r / 140 + s * 4, d / 70);
    const field = sstep(0.58, 0.62, fn) * sstep(30, 45, d);
    const band = ((Math.floor((r + s * 1000) / 37) % 3) + 3) % 3;
    const fc = P.fields[band];
    let v = 0.82 + noise2(r / 33, d / 21 + s) * 0.3;
    if (type === 'dunes') v *= 0.84 + 0.3 * sstep(-1, P.terrain.duneH * 0.7, y);
    let rr = (tint[0] * (1 - field) + fc[0] * field) * v, gg = (tint[1] * (1 - field) + fc[1] * field) * v, bb = (tint[2] * (1 - field) + fc[2] * field) * v;
    if (P.groundTex === 'grass' && d < 4.5) { const dd = 1 - sstep(0.5, 4.5, d); rr *= 1 - dd * 0.25; gg *= 1 - dd * 0.15; }
    if (type === 'dunes' && d < 3.5) { const k = 1 - sstep(1.5, 3.5, d); rr += (1.18 - rr) * k; gg += (0.98 - gg) * k; bb += (0.78 - bb) * k; }
    if (type === 'canyon' && d < 4) { const k = (1 - sstep(1, 4, d)) * 0.5; rr += (0.95 - rr) * k; gg += (0.72 - gg) * k; bb += (0.56 - bb) * k; }
    out[0] = rr; out[1] = gg; out[2] = bb;
  }

  /** ein Stück ganz bauen */
  buildChunk(c) { const it = this.stueck(c); let q; do q = it.next(); while (!q.done); return q.value; }
  /** ein Stück in kleinen Schritten bauen (Vorausbau während der Fahrt) */
  * stueck(c, halter = null) {
    const P = this.profile, r0 = c * CHUNK;
    const ch = { c, mesh: null, bridges: [], pf: [], wald: [0, 0] };
    if (halter) halter.ch = ch;
    for (const k of this.kits) ch[k.name] = [];
    ch.turbines = ch.turbines || [];
    ch.deck = []; ch.piers = [];
    const rng = (k) => rngFor(c * 31 + P.seed + k * 1009);
    this.kits.forEach((k, i) => k.pre?.(ch, rng(i + 50), r0));
    yield;
    for (let i = 0; i < this.kits.length; i++) if (this.kits[i].place) { this.kits[i].place(ch, rng(i), r0); yield; }
    if (this.tunnel && P.forest) this.bergBewuchs(ch, rng(99), r0);
    ch.pf.sort((a, b) => a.r - b.r);
    ch.dens = this.schattenDichte(r0 + CHUNK / 2, ch);
    // Gelände (beide Seiten in einer Geometrie); Normalen aus den Höhen samt Nachbarreihen, damit an den Stückgrenzen keine Kante im Licht steht
    const COL = this.cols, n = COL.length, ROW = this.rows, st = CHUNK / (ROW - 1), anz = n * ROW * 2;
    const pos = new Float32Array(anz * 3), col = new Float32Array(anz * 3), nor = new Float32Array(anz * 3), uv = new Float32Array(anz * 2), weg = new Float32Array(anz * 3), idx = new Uint16Array((n - 1) * (ROW - 1) * 12);
    const cc = [0, 0, 0], H = new Float32Array(n * (ROW + 2)), wegR = [0, 1].map((k) => (P.paths && h1(c * 1.7 + k * 31 + P.seed) < 0.34 ? r0 + 14 + h1(c + k * 7) * 32 : -9999));
    let v = 0, ii = 0;
    for (const s of [1, -1]) {
      for (let j = 0; j < ROW + 2; j++) { for (let i = 0; i < n; i++) H[j * n + i] = this.height(r0 + (j - 1) * st, COL[i], s); if (j % 3 === 2) yield; }
      const start = v;
      for (let j = 0; j < ROW; j++) {
        const r = r0 + j * st, wald = this.waldAt(r, s);
        for (let i = 0; i < n; i++, v++) {
          const d = COL[i], x = sideX(s, d), k = (j + 1) * n + i, y = H[k], a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
          pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = -(r - r0);
          const hx = (s * (H[k - i + b] - H[k - i + a])) / (COL[b] - COL[a]), hr = (H[k + n] - H[k - n]) / (2 * st), l = Math.hypot(hx, 1, hr);
          nor[v * 3] = -hx / l; nor[v * 3 + 1] = 1 / l; nor[v * 3 + 2] = hr / l;
          this.groundColor(r, d, s, y, cc);
          col[v * 3] = cc[0]; col[v * 3 + 1] = cc[1]; col[v * 3 + 2] = cc[2];
          weg[v * 3] = r - wegR[s > 0 ? 0 : 1]; weg[v * 3 + 1] = d; weg[v * 3 + 2] = wald * sstep(7, 14, d) * (1 - 0.85 * sstep(34, 62, d)) * (s > 0 && this.blockedRight(1, r, d, 6) || wald > 0 && d > 5 && this.bauBelegt(r, d, s, 6) ? 0 : 1);
          uv[v * 2] = x / 7; uv[v * 2 + 1] = ((r % 420) + 420) % 420 / 7;
        }
        if (j % 4 === 3) yield;
      }
      for (let j = 0; j < ROW - 1; j++) for (let i = 0; i < n - 1; i++) {
        const a = start + j * n + i, b = a + 1, c2 = a + n, d2 = c2 + 1;
        if (s > 0) { idx[ii++] = a; idx[ii++] = b; idx[ii++] = c2; idx[ii++] = b; idx[ii++] = d2; idx[ii++] = c2; }
        else { idx[ii++] = a; idx[ii++] = c2; idx[ii++] = b; idx[ii++] = b; idx[ii++] = c2; idx[ii++] = d2; }   // Oberseite zeigt nach oben
      }
    }
    const g = new THREE.BufferGeometry();
    for (const [k, a, m] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', uv, 2], ['aWeg', weg, 3]]) g.setAttribute(k, new THREE.BufferAttribute(a, m));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const mesh = new THREE.Mesh(g, this.groundMat);
    mesh.receiveShadow = true;
    ch.mesh = mesh;
    return ch;
  }

  bergBewuchs(ch, rnd, r0) {
    const F = this.profile.forest;
    for (let i = 0; i < 16; i++) {
      const r = r0 + rnd() * CHUNK, x = -24 + rnd() * 32, a = rnd(), k = rnd(), c = ton(rnd);
      if (!this.imTunnel(r, -12)) continue;
      const h = 9 + a * 8, f = F.nadel[Math.floor(k * F.nadel.length) % F.nadel.length];
      ch.pf.push({ r, x, y: this.bergHoehe(r, x) - 0.3, h, b: h * 0.42, f: this.felder[f], m: k < 0.5 ? -1 : 1, q: 0.4, w: 0.006, weit: 0, c });
    }
  }
  /** Bestandsdichte 0..1 (Waldboden, Baumschatten) */
  waldAt(r, s) {
    const F = this.profile.forest;
    if (!F) return 0;
    const w = this.profile.water;
    return sstep(F.forestCut - 0.07, F.forestCut + 0.07, noise1(Math.floor(r / CHUNK) * CHUNK / F.forestM + (s > 0 ? 50 : 80))) * (w && w.side === s ? 1 - this.lakeOpen(r) : 1);
  }
  /** Wie stark liegt die Straße hier im Muster: Wald nach Bestand, Felswand geschlossen (2), Palmen locker */
  schattenDichte(r, ch) {
    if (this.imTunnel(r, 10)) return 2.1;
    if (this.profile.terrain.type === 'canyon') return this.canyonWall(r, -1) * 2.1;
    if (this.inDeck(r)) return 0;
    return Math.min(1, ch.wald[1] * 0.85 + ch.wald[0] * 0.3);
  }

  /** alle Instanzen neu setzen, ein Bauteil je Schritt; gezeichnet wird bis dahin der alte Stand (nur ferne Stücke fehlen kurz) */
  * setzen() {
    const chunks = [...this.chunks.values()].sort((a, b) => a.c - b.c);
    this.fillPlants(chunks); yield;
    this.streifen?.start();
    for (const k of this.kits) {
      if (!k.fill) continue;
      k.fill(chunks, this.base, this.tmp, this.col);
      for (const m of k.meshes || []) if (m.isInstancedMesh && m.count) {        // nur den benutzten Teil hochladen
        for (const [a, n] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (a) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * n); a.needsUpdate = true; }
      }
      yield;
    }
    this.streifen?.fertig();
  }
  rebuild() { for (const _ of this.setzen()); }

  // --- Horizont ---
  buildHorizon() {
    const P = this.profile.horizon;
    if (P.kind === 'hills') {
      // drei gestaffelte Höhenzüge, nach hinten blasser; Wipfelkante auf den vorderen
      const seg = 300, pos = [], hz = [], idx = [];
      for (const [k, R, hk, dunst] of [[0, 560, 1, 1], [1, 520, 0.62, 0.72], [2, 480, 0.36, 0.46]]) {
        const st = pos.length / 3;
        for (let i = 0; i <= seg; i++) {
          const q = i % seg, a = (i / seg) * Math.PI * 2, u = q / seg;
          const n = Math.pow(0.54 + 0.26 * Math.sin(a * (3 + k) + k * 2.1) + 0.16 * Math.sin(a * (7 + k * 2) + 1.3 + k) + 0.1 * Math.sin(a * 17 + k * 4), 1.5);
          const h = (P.minH + n * (P.maxH - P.minH)) * hk + (k ? (h1(q * 1.37 + k * 50) - 0.3) * 3.2 * k : 0), x = Math.sin(a) * R, z = -Math.cos(a) * R;
          pos.push(x, -14, z, x, h, z); hz.push(dunst + 0.12, dunst - 0.12 - u * 0);
          if (i < seg) { const j = st + i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aDunst', new THREE.Float32BufferAttribute(hz, 1));
      g.setIndex(idx);
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...P.high), fog: false, side: THREE.DoubleSide, depthWrite: false });
      const U = this.hzU = { uFog: { value: new THREE.Color() }, uHaze: { value: P.haze }, uTime: { value: 0 }, uTint: { value: 1 } };
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.vertexShader = 'attribute float aDunst; varying float vDunst;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDunst = aDunst;');
        sh.fragmentShader = 'uniform vec3 uFog; uniform float uHaze, uTint; varying float vDunst;\n' + sh.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb = mix(diffuseColor.rgb * uTint, uFog, clamp(uHaze * (0.35 + vDunst), 0.0, 0.96));');
      };
      mat.customProgramCacheKey = () => 'hzHuegel';
      this.horizon = new THREE.Mesh(g, mat);
    } else {
      const Hh = P.height, g = new THREE.CylinderGeometry(540, 540, Hh + 14, 160, 1, true);
      g.translate(0, (Hh - 14) / 2, 0);
      const hz = this.hz = horizonTexture(P.kind, this.quality === 'low');
      const mat = new THREE.MeshBasicMaterial({ map: hz.tex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
      const U = this.hzU = { uFog: { value: new THREE.Color() }, uHaze: { value: new THREE.Vector2(0.1, 0.1) }, uTint: { value: 1 }, uKalt: { value: 0 }, uTime: { value: 0 }, uShimmer: { value: P.kind === 'dubai' ? 1 : 0 }, uFade: { value: hz.offen ? 0 : 1 } };
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U);
        sh.fragmentShader = 'uniform vec3 uFog; uniform vec2 uHaze; uniform float uTint; uniform float uKalt; uniform float uTime; uniform float uShimmer; uniform float uFade;\n'
          + sh.fragmentShader.replace('#include <map_fragment>', `
            vec2 huv = vMapUv;
            float flim = uShimmer * (1.0 - smoothstep(0.1, 0.36, huv.y));
            huv.x += (sin(huv.y * 210.0 - uTime * 6.0 + huv.x * 90.0) + 0.6 * sin(huv.y * 390.0 - uTime * 9.5)) * 0.00027 * flim;
            huv.y += sin(huv.x * 1500.0 + uTime * 4.0) * sin(huv.x * 470.0 - uTime * 2.3) * 0.003 * flim;
            vec4 sampledDiffuseColor = texture2D(map, huv);
            diffuseColor *= sampledDiffuseColor;
            diffuseColor.a *= uFade;
            diffuseColor.rgb = mix(diffuseColor.rgb * uTint * mix(vec3(1.0), vec3(0.62, 0.86, 1.5), uKalt), uFog, mix(uHaze.x, uHaze.y, smoothstep(0.06, 0.62, huv.y)));`);
      };
      mat.customProgramCacheKey = () => 'hz6';
      this.horizon = new THREE.Mesh(g, mat);
    }
    this.horizon.renderOrder = -0.5;
    this.horizon.frustumCulled = false;
    this.scene.add(this.horizon);
  }

  /** Stücke vor und hinter dem Spieler bereithalten; pro Bild nur verschieben */
  update(rP, cam, dt = 1 / 60) {
    this.t += dt;
    this.ex = null;                                       // Ausfahrten pro Bild neu lesen
    if (this.features.neueAusfahrten.length) { for (const rg of this.features.neueAusfahrten) this.neuBauen(rg - 120, rg + 470); this.features.neueAusfahrten.length = 0; }
    const c0 = Math.floor((rP - BEHIND) / CHUNK), c1 = Math.floor((rP + AHEAD) / CHUNK);
    for (const [k, ch] of this.chunks) if (k < c0 - 1 || k > c1 + 2) {
      this.dropChunk(ch);
      if (ch.bridges.length) this.bridgeList = this.bridgeList.filter((b) => !ch.bridges.includes(b));
      this.chunks.delete(k);
    }
    const rMin = (c0 - 2) * CHUNK, alt = (L, q) => { while (L.length && q(L[0])) L.shift(); };
    alt(this.galleryList, (g) => g.b <= rMin); alt(this.ebenen, (q) => q.b <= rMin); alt(this.marks, (q) => q.r <= rMin - 3000);
    this.kreuzePlanen(rP);
    if (this.vor && (this.vor.c < c0 || this.vor.c > c1 + 1)) this.vorWeg();
    let made = 0;
    for (let c = c0; c <= c1; c++) if (!this.chunks.has(c)) {
      if (made >= 2 && this.chunks.size) break;           // höchstens zwei neue Stücke pro Bild (kein Ruckeln)
      let ch;
      if (this.vor?.c === c) { while (!this.vor.fertig) this.vorSchritt(); ch = this.vor.fertig; this.vor = null; } else ch = this.buildChunk(c);
      this.chunkGroup.add(ch.mesh);
      this.chunks.set(c, ch); made++; this.dirty = true;
    }
    // das nächste Stück entsteht im Voraus in Scheiben von höchstens etwa einer Millisekunde je Bild
    if (!made && !this.dirty && !this.setz) {
      if (!this.vor) this.vor = { c: c1 + 1, it: null, ch: null, fertig: null };
      if (!this.vor.fertig) { const end = performance.now() + 0.7; do this.vorSchritt(); while (!this.vor.fertig && performance.now() < end); }
    }
    if (this.dirty) {
      this.dirty = false;
      if (this.sofort || made > 1 || Math.abs(c0 * CHUNK - this.base) > 1200) { this.sofort = false; this.setz = null; this.base = c0 * CHUNK; this.rebuild(); }
      else this.setz = this.setzen();                       // Bezugspunkt bleibt stehen: alte und neue Teile passen zusammen
    }
    if (this.setz) { const end = performance.now() + 0.5; do if (this.setz.next().done) { this.setz = null; break; } while (performance.now() < end); }
    this.group.position.z = rP - this.base;
    for (const ch of this.chunks.values()) ch.mesh.position.z = rP - ch.c * CHUNK;
    for (const k of this.kits) k.update?.(dt, rP, cam, this.tmp);
    if (cam && this.horizon) { this.horizon.position.set(cam.position.x * 0.9, 0, cam.position.z); this.horizon.rotation.y = (this.profile.horizon.yaw || 0) + (this.profile.horizon.schwenk ? this.profile.horizon.schwenk * Math.sin(rP / 1900) : 0.1 * Math.sin(rP / 7000)); }
    if (this.hzU) { this.hzU.uTime.value = this.t; if (this.hzU.uFade && !this.hz.offen && this.hzU.uFade.value < 1) this.hzU.uFade.value = Math.min(1, this.hzU.uFade.value + dt * 2.5); }
    if (this.pf) {
      const U = this.pfMat.userData.U;
      U.uWind.value = this.t % 1000;
      this.pf.visible = !this.atlas.offen;
      if (!this.atlas.offen && U.uGrow.value < 1) U.uGrow.value = Math.min(1, U.uGrow.value + dt * 2.8);
    }
    this.groundMat.userData.U.uBodenZ.value = FELS_Z.value = rP % WELLE_Z;
    this.musterSetzen(rP, c0);
    // Schatten durch Felswände (Red Canyon) und Galerien: für weather.js
    let sh = 0;
    if (this.profile.terrain.type === 'canyon') sh = this.canyonWall(rP + 12, -1) * 0.85;
    if (this.galleryList.some((g) => rP > g.a + 4 && rP < g.b - 2)) sh = Math.max(sh, 0.55);
    this.shade += (sh - this.shade) * Math.min(1, dt * 2.2);
  }

  vorSchritt() { const v = this.vor; v.it ||= this.stueck(v.c, v); const q = v.it.next(); if (q.done) v.fertig = q.value; }

  /** Schattenmuster für Straße, Boden und Schattenkarte: Dichte je Stück, Richtung der Sonne, Brückenbänder */
  musterSetzen(rP, c0) {
    const U = this.roadU, D = U.uShade.value, a = this.lastAtmo;
    for (let i = 0; i < SHADE_N; i++) { const ch = this.chunks.get(c0 + i); D[i] = ch ? ch.dens : 0; }
    const S = a ? a.sunDir : { x: -0.66, y: 0.5, z: -0.56 }, sx = Math.abs(S.x) < 0.12 ? (S.x < 0 ? -0.12 : 0.12) : S.x;
    const shear = Math.max(-4, Math.min(4, S.z / sx)), x0 = sx < 0 ? L0 - 8 : R0 + 8;
    const wand = this.profile.terrain.type === 'canyon';
    U.uSh.value.set(rP - c0 * CHUNK - (wand ? 0 : x0 * shear), shear, 0.88 * this.muster * Math.min(1, Math.max(0, (Math.abs(S.x) - 0.1) * 6)), wand ? 6 + 6 * Math.min(1, this.shade) : 60);
    U.uShN.value.set((rP / 58) % 1, (rP / 23) % 1, 0, 0);
    // die zwei nächsten Brücken: Schattenband quer über die Straße
    let k = 0;
    const B = U.uBr.value; B[0].w = B[1].w = 0;
    for (let q = this.bridgeList.length, vorige = -1e9; q > 0 && k < 2; q--) {
      let b = null;
      for (const x of this.bridgeList) if (x.r > rP - 60 && x.r < rP + 460 && x.r > vorige && (!b || x.r < b.r)) b = x;
      if (!b) break;
      vorige = b.r;
      const f = BR_FORM[b.kind] || BR_FORM.overpass, m = b.m || 0;         // m: Brücke läuft schräg (Streckenmeter je Meter quer)
      B[k++].set(b.r - m * XM - rP + f[0] * (S.z + m * S.x) / Math.max(0.15, S.y), f[1], -m, this.muster > 0.02 ? Math.min(1, this.muster * 1.3) : 0);
    }
  }

  /** Farben an Tageszeit und Nebel anpassen */
  setAtmosphere(a) {
    this.lastAtmo = a;
    const P = this.profile.horizon, night = a.night || 0;
    this.muster = Math.max(0, Math.min(1, (a.sunI - 0.35) / 1.1)) * (1 - Math.min(1, night * 1.6)) * (1 - (a.rain || 0) * 0.9) * (this.profile.schatten ?? 0.8);
    if (this.hzU) {
      this.hzU.uFog.value.copy(a.fog);
      if (P.kind === 'hills') { this.hzU.uFog.value.lerp(a.horizon, 0.4 * (1 - night)); this.hzU.uTint.value = 1 - night * 0.95; this.hzU.uHaze.value = Math.min(1, P.haze + (a.rain || 0) * 0.3); }
      else {
        // Dunst [am Fuß, oben]: der Horizont ist immer mindestens so blass wie das fernste Gelände davor, nach oben klarer
        const stadt = P.kind === 'tokyo', D = HZ_DUNST[P.kind] || [0.5, 0.15], rs = (a.rain || 0) * (stadt ? 0.3 : 1), nk = stadt ? 0 : night;
        this.hzU.uTint.value = 1 - 0.93 * Math.pow(nk, 1.35); this.hzU.uKalt.value = nk;                 // nachts nur noch ein Schattenriss mit etwas kühlem Mondlicht
        this.hzU.uHaze.value.set(D[0] + (0.97 - D[0]) * Math.max(rs, nk * 0.6), D[1] + (0.86 - D[1]) * rs + (0.74 - D[1]) * nk * (1 - rs));
      }
    }
    if (this.streifen) this.streifen.mesh.visible = a.spiegel !== false && (a.wet || 0) > 0.03;
    fahrlichterAn(a.spiegel !== false);
    if (this.pfMat) this.pfMat.userData.U.uGlow.value = a.sunI > 0.3 ? 1 : 0.3;
    for (const k of this.kits) k.atmo?.(a);
  }

  /** alles neu (Weltwechsel oder neue Runde) */
  reset() {
    this.vorWeg(); this.setz = null; this.sofort = true;
    for (const ch of this.chunks.values()) this.dropChunk(ch);
    this.chunks.clear(); this.bridgeList = []; this.galleryList = []; this.marks = []; this.viaPlan.clear(); this.kreuze = []; this.ebenen = []; for (const e of this.features.exits) e.kreuz = undefined; this.tunnel = null; this.dirty = true; this.shade = 0;
  }
}
