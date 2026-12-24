// Die Autobahn: Himmel, Licht mit Schatten, Spiegelungen, Fahrbahn mit abgenutzten Markierungen,
// Schutzplanken, Gegenfahrbahn, Wiese und Bäume.
// Alles Wiederholte steckt in Gruppen, die beim Fahren um ihre Periode verschoben werden.
import * as THREE from 'three';
import { ROAD } from './config.js?v=20261224111855';
import { asphaltTexture, grainNormalTexture, grassTexture, roadNoiseTexture } from './textures.js?v=20261224111855';

const LW = ROAD.laneWidth;
const HALF = (ROAD.lanes * LW) / 2;            // 5,625 m: Fahrbahnrand links/rechts der Spuren
const EDGE_R = HALF + ROAD.shoulderRight;      // Ende Standstreifen
const EDGE_L = -HALF - ROAD.shoulderLeft;      // Ende Randstreifen links
const RAIL_R = EDGE_R + 0.5;
const RAIL_L = EDGE_L - 0.35;
const MEDIAN_W = 2.6;                          // Mittelstreifen (Gras)
const OPP_R = RAIL_L - 0.35 - MEDIAN_W;        // rechter Rand der Gegenfahrbahn (von uns aus)

export const laneX = (lane) => (lane - (ROAD.lanes - 1) / 2) * LW;
export const ROADX = { HALF, EDGE_R, EDGE_L, RAIL_R, RAIL_L, LW };
// Gegenfahrbahn (gespiegelt am Mittelstreifen): Spur l dort, von uns aus gesehen
const OUR_C = ((EDGE_L - 0.35) + (EDGE_R + 0.45)) / 2;
const OPP_C = OPP_R - ((EDGE_R + 0.45) - (EDGE_L - 0.35)) / 2 + 0.35;
export const oppLaneX = (lane) => (OUR_C + OPP_C) - laneX(lane);
// Innenkante der Leitplanken (Welle ragt ~8,5 cm Richtung Fahrbahn)
export const RAIL_INNER = { left: RAIL_L + 0.085, right: RAIL_R - 0.085 };

export const ROAD_AHEAD = 650;                  // so weit reicht die gebaute Straße nach vorn (Nebelende höchstens 620 m)
const SUN_DIR = new THREE.Vector3(-0.45, 0.78, -0.42).normalize(); // Sonne vorne links, hoch
const HORIZON = new THREE.Color(0xcfdde8);

class Scroller {
  constructor(scene, period) {
    this.period = period;
    this.group = new THREE.Group();
    scene.add(this.group);
  }
  update(distance) {
    this.group.position.z = distance % this.period;
  }
}

// Himmel: Verlauf, Sonnenschein und Wolken aus der Rauschtextur (Lichtsaum zur Sonne hin, dunklere Unterseiten)
function skyMaterial(noise) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uNoise: { value: noise },
      sunDir: { value: SUN_DIR },
      zenith: { value: new THREE.Color(0x3f7fc4) },
      mid: { value: new THREE.Color(0x8db8e0) },
      horizon: { value: HORIZON },
      ground: { value: new THREE.Color(0x4d5249) },
      cloudCol: { value: new THREE.Color(1, 1, 1) },
      cloudCover: { value: 0.85 },
      stars: { value: 0 },
      sunCol: { value: new THREE.Color(1, 0.93, 0.8) },
      sunGlow: { value: 1 },
      uDrift: { value: 0 },
    },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * p;
        gl_Position.z = gl_Position.w; // immer ganz hinten
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 sunDir, zenith, mid, horizon, ground, cloudCol, sunCol;
      uniform float cloudCover, stars, sunGlow, uDrift;
      uniform sampler2D uNoise;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float wolke(vec2 p) { vec4 a = texture2D(uNoise, p * 0.052), b = texture2D(uNoise, p * 0.19 + 0.37); return a.r * 0.46 + a.a * 0.26 + b.a * 0.18 + b.b * 0.1; }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        float s = max(dot(d, sunDir), 0.0);
        vec3 col = h > 0.0
          ? mix(mix(horizon, mid, smoothstep(0.0, 0.2, h)), zenith, smoothstep(0.16, 0.72, h))
          : mix(horizon, ground, smoothstep(0.0, -0.08, h));
        // heller, warmer Himmel rund um die tiefe Sonne
        float low = 1.0 - smoothstep(0.1, 0.6, sunDir.y);
        col += sunCol * (pow(s, 6.0) * 0.1 + pow(s, 28.0) * 0.16) * sunGlow * (0.35 + low);
        if (h > 0.01) {
          vec2 uv = d.xz / (h + 0.1) * 1.5 + vec2(uDrift, 0.0);
          vec2 st = vec2(uv.x * 0.62, uv.y);                            // Wolkenbänder quer zur Straße
          float c = wolke(st), c2 = wolke(st + normalize(sunDir.xz + 1e-4) * 0.55);
          float t0 = 0.66 - cloudCover * 0.17;
          float dense = smoothstep(t0, t0 + 0.13, c) * smoothstep(0.0, 0.1, h);
          float lit = clamp(0.55 + (c - c2) * 4.2, 0.0, 1.0);             // zur Sonne hin heller Saum
          vec3 cc = cloudCol * mix(0.5, 1.08, lit) + sunCol * (pow(s, 4.0) * 0.6 + 0.06) * lit * sunGlow * (0.25 + low * 0.7);
          col = mix(col, mix(cc, col, smoothstep(0.16, 0.0, h) * 0.6), dense * min(1.0, cloudCover * 1.1));
          if (stars > 0.0) {
            vec2 g = floor(d.xz / (h + 0.35) * 260.0);
            float sp = step(0.9975, hash(g)) * (0.5 + 0.5 * hash(g + 3.1));
            col += vec3(sp * stars * (1.0 - dense) * smoothstep(0.05, 0.3, h));
          }
        }
        // Sonne (nachts Mond)
        col += sunCol * (smoothstep(0.99955, 0.9998, s) * 3.2 + pow(s, 700.0) * 1.6 + pow(s, 60.0) * 0.12) * sunGlow;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Schutzplanke: A-Profil (Doppelwelle), als Querschnitt längs extrudiert
export function guardrailGeometry(len, facing) {
  const pts = [
    [0, -0.165], [-0.06, -0.15], [-0.085, -0.1], [-0.07, -0.055], [-0.02, -0.01], [-0.02, 0.01],
    [-0.07, 0.055], [-0.085, 0.1], [-0.06, 0.15], [0, 0.165],
    [0.012, 0.16], [-0.048, 0.142], [-0.07, 0.1], [-0.056, 0.06], [-0.006, 0.012], [-0.006, -0.012],
    [-0.056, -0.06], [-0.07, -0.1], [-0.048, -0.142], [0.012, -0.16],
  ];
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * -facing, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 1 });
  return g;
}

// Betonschutzwand (Hochstraße): breiter Fuß, schlanker Kopf; Innenkante liegt wie die Planke bei facing * 0,085
export function betonwandGeometry(len, facing) {
  const pts = [[-0.085, 0], [-0.085, 0.08], [0.09, 0.3], [0.14, 0.95], [0.34, 0.95], [0.38, 0.3], [0.5, 0.08], [0.5, 0]];
  const shape = new THREE.Shape((facing > 0 ? pts.slice().reverse() : pts).map(([x, y]) => new THREE.Vector2(x * -facing, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false, curveSegments: 1 });
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getZ(i) / 3, p.getY(i) / 1.5 + p.getX(i) / 3);
  return g;
}

/** Schatten von Wald, Felswand und Brücken als Muster auf Boden und Fahrzeugen: eine gemeinsame Funktion für
 *  Asphalt, Gelände und die Schattenkarte. Linien gleicher q liegen in Schattenrichtung, deshalb schwimmt nichts,
 *  wenn die Sonne wandert oder das Stück wechselt. uShade: Dichte je 60-m-Stück (landscape.js). */
export const SHADE_N = 16;
export const SCHATTEN_GLSL = /* glsl */`
uniform float uShade[${SHADE_N}]; uniform vec4 uSh; uniform vec4 uShN; uniform vec4 uBr[2]; uniform sampler2D uNoise;
float schatten(vec2 w, float dist) {
  float q = -w.y + w.x * uSh.y;
  float s = 0.0;
  if (uSh.z > 0.01) {
    float i = clamp((q + uSh.x) / 60.0 - 0.5, 0.0, ${SHADE_N - 1}.0), f = fract(i);
    int a = int(i);
    float d = mix(uShade[a], uShade[min(a + 1, ${SHADE_N - 1})], f) * (1.0 - smoothstep(uSh.w - 16.0, uSh.w + 5.0, w.x));
    if (d > 0.02) {
      vec4 na = texture2D(uNoise, vec2(q / 58.0 + uShN.x, w.x / 210.0 + 0.13));
      float n = na.r * 0.42 + na.a * 0.34 + texture2D(uNoise, vec2(q / 23.0 + uShN.y, w.x / 90.0)).b * 0.24;
      float e = 0.03 + dist * 0.00045;
      s = smoothstep(-e, e, mix(0.2, 0.53, d) - n) * uSh.z * smoothstep(0.12, 0.4, d);
    }
  }
  for (int k = 0; k < 2; k++) if (uBr[k].w > 0.0) s = max(s, (1.0 - smoothstep(uBr[k].y - 0.25, uBr[k].y + 0.25 + dist * 0.004, abs(-w.y + w.x * uBr[k].z - uBr[k].x))) * uBr[k].w);
  return s;
}`;

/** Schattenkarte auf Fahrbahn und Gelände. Im Baum- und Brückenschatten zählt nur das Muster selbst: die Karte wäre dort
 *  gröber und endete mit einer harten Linie quer über die Straße. Zum Rand der Karte laufen Fahrzeugschatten weich aus.
 *  s: GLSL-Ausdruck des Musters 0..1 an dieser Stelle */
export const schattenKarte = (chunk, s) => chunk.replace(/getShadow\( directionalShadowMap\[ i \][\s\S]*?vDirectionalShadowCoord\[ i \] \)/, (m) => `mix( 1.0, ${m}, ( 1.0 - smoothstep( 0.28, 0.5, ${s} ) ) * ( 1.0 - smoothstep( 0.34, 0.49, max( abs( vDirectionalShadowCoord[ i ].x - 0.5 ), abs( vDirectionalShadowCoord[ i ].y - 0.5 ) ) ) ) )`);

// Asphalt: Abwechslung über die absolute Streckenposition (keine sichtbare Wiederholung):
// grobe Grundfarbe, polierte Reifenspuren, Längs- und Querfugen, ausgebesserte Felder, Staub am Rand, Pfützen bei Nässe.
// Die Textur selbst (Markierungen, Körnung) wiederholt sich alle 18 m wie der Strich.
const ROAD_P = [173, 61, 13];      // Perioden der Rauschebenen (m)
function patchAsphalt(mat, U, mirror) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uMirror: { value: mirror } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRoadW;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vRoadW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vRoadW;
${SCHATTEN_GLSL}
uniform vec4 uOff; uniform vec4 uCell; uniform float uMirror; uniform float uSum; uniform float uDetail; uniform float uWet; uniform vec3 uTint; uniform vec4 uDust; uniform float uAmb;
float roadHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float rRough, rFlat, rShade, rStrich;
uniform float uNight;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    float zw = vRoadW.z, dist = length(vViewPosition);
    float xo = uMirror > 0.0 ? vRoadW.x : uSum - vRoadW.x;
    float xl = xo + ${HALF.toFixed(3)};   // 0 … 11,25 m über die Spuren
    vec4 N0 = texture2D(uNoise, vec2(xl / 41.0, uOff.x - zw / ${ROAD_P[0]}.0));
    vec4 N1 = texture2D(uNoise, vec2(xl / 17.0 + 0.37, uOff.y - zw / ${ROAD_P[1]}.0));
    float n3 = texture2D(uNoise, vec2(xl / 9.0 + 0.61, uOff.z - zw / ${ROAD_P[2]}.0)).a;
    float paint = smoothstep(0.1, 0.32, sampledDiffuseColor.g);
    float tone = 0.93 + (N0.r - 0.5) * 0.42 + (N1.g - 0.5) * 0.2;
    float fade = (1.0 - smoothstep(35.0, 95.0, dist)) * uDetail;
    float lane = floor(xl / ${LW.toFixed(2)}), fx = fract(xl / ${LW.toFixed(2)}), inLane = step(0.0, lane) * step(lane, ${ROAD.lanes - 1}.0);
    // Reifenspuren: unregelmäßig poliert (glatter und heller), dazwischen dunkle Ölspur
    float tx = (abs(fx - 0.5) * ${LW.toFixed(2)} - 0.86) / 0.36;
    float track = exp(-tx * tx) * inLane * (0.35 + 1.3 * smoothstep(0.36, 0.62, N1.r * 0.6 + N0.a * 0.4));
    float ox = (fx - 0.5) * ${LW.toFixed(2)} / 0.3;
    float oil = exp(-ox * ox) * inLane * smoothstep(0.4, 0.62, N0.g);
    tone *= 1.0 + track * 0.13 - oil * 0.17;
    rRough = 0.93 - track * 0.24 - oil * 0.1 + (n3 - 0.5) * 0.1;
    // ausgebesserte Felder: innerhalb einer Spur, 9 m lang, mit dunkler Fuge
    float cz = uCell.y - zw / 9.0;
    float ci = mod(floor(cz) + uCell.x, 1024.0);
    if (inLane > 0.5) {
      float fz = fract(cz);
      float h = roadHash(vec2(ci, lane + 3.0));
      if (h < 0.06) {
        float x0 = 0.12 + roadHash(vec2(ci, lane + 9.0)) * 0.12, x1 = 0.88 - roadHash(vec2(ci + 5.0, lane)) * 0.12;
        float z0 = 0.1 + h * 3.0, z1 = 0.9 - roadHash(vec2(ci, lane + 17.0)) * 0.3;
        float inside = step(x0, fx) * step(fx, x1) * step(z0, fz) * step(fz, z1);
        float seam = inside * (1.0 - step(x0 + 0.012, fx) * step(fx, x1 - 0.012) * step(z0 + 0.006, fz) * step(fz, z1 - 0.006));
        tone *= mix(1.0, 0.74 + n3 * 0.12, inside);
        tone *= 1.0 - seam * 0.5 * fade;
      }
      // Bitumenfugen quer über eine Spur (selten, leicht gewellt)
      float jz = uCell.w - zw / 23.0;
      float ji = mod(floor(jz) + uCell.z, 1024.0);
      if (roadHash(vec2(ji, lane + 31.0)) < 0.22) {
        float ly = abs(fract(jz) - 0.5 - 0.004 * sin(xl * 2.1 + ji));
        float w = 0.0016 + fwidth(jz) * 0.6;
        float j = (1.0 - smoothstep(w * 0.4, w, ly)) * fade;
        tone *= 1.0 - j * 0.55; rRough -= j * 0.3;
      }
    }
    // Längsfuge zwischen den Einbaubahnen, neben dem Leitstrich und stellenweise unterbrochen
    for (int k = 1; k < ${ROAD.lanes}; k++) {
      float lx = abs(xl - float(k) * ${LW.toFixed(2)} - 0.17 - (N1.b - 0.5) * 0.03), w = 0.012 + fwidth(xl) * 0.7;
      tone *= 1.0 - (1.0 - smoothstep(w * 0.4, w, lx)) * 0.5 * smoothstep(0.42, 0.52, N0.a) * fade;
    }
    // Staub und Sand vom Rand herein (Farbe und Menge je Welt)
    float saum = step(uMirror, 1.5) * max(smoothstep(${(HALF - 0.9).toFixed(2)}, ${(EDGE_R + 0.3).toFixed(2)}, xo), smoothstep(${(-HALF + 0.7).toFixed(2)}, ${(EDGE_L - 0.1).toFixed(2)}, xo));
    float dust = uDust.a * clamp(saum * (0.35 + 1.1 * smoothstep(0.38, 0.66, N1.a)) + smoothstep(0.6, 0.78, N0.a * 0.55 + n3 * 0.45) * 0.45 * saum + (uDust.a > 0.55 ? smoothstep(0.55, 0.72, texture2D(uNoise, vec2(xl / 60.0 + (uOff.y - zw / ${ROAD_P[1]}.0) * 1.0, (uOff.y - zw / ${ROAD_P[1]}.0) * 2.0)).a) * 0.3 : 0.0), 0.0, 1.0);
    vec3 base = diffuseColor.rgb * tone * uTint;
    base = mix(base, uDust.rgb * (0.75 + 0.5 * n3), dust * 0.72);
    rRough = mix(rRough, 0.98, dust);
    // Nässe: Spurrinnen und Senken stehen voll, dort spiegelt es; Striche bleiben hell
    float senke = smoothstep(0.44, 0.62, N0.a * 0.5 + N1.a * 0.3 + n3 * 0.2 + track * 0.05 + saum * 0.03);
    float nass = uWet * (0.55 + 0.45 * senke);
    rFlat = nass * (0.35 + 0.65 * senke);
    base *= 1.0 - nass * 0.4;
    rRough = mix(rRough, mix(0.36, 0.17, senke), min(1.0, uWet * 1.25));
    vec3 strich = diffuseColor.rgb * (0.9 + (N1.g - 0.5) * 0.3) * (1.0 - nass * 0.16);
    diffuseColor.rgb = mix(base, strich, paint);
    rStrich = paint;
    rRough = mix(rRough, min(0.75, rRough + 0.22), paint);
    rShade = schatten(vRoadW.xz, dist);
  }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rRough, 0.05, 1.0);')
      // nachts werfen die Striche Scheinwerferlicht zurück: auch zwischen Lichtstreifen auf nasser Straße lesbar
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(0.92, 0.94, 1.0) * rStrich * uNight * (0.07 + 0.11 * (1.0 - smoothstep(25.0, 130.0, length(vViewPosition))));')
      .replace('#include <normal_fragment_maps>', `
  { vec3 n0 = normal;
  #include <normal_fragment_maps>
    normal = normalize(mix(normal, n0, max(rFlat, smoothstep(25.0, 110.0, length(vViewPosition)) * 0.75))); }`)
      .replace('#include <lights_fragment_begin>', schattenKarte(THREE.ShaderChunk.lights_fragment_begin, 'rShade')
        .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= (1.0 - rShade) * (1.0 - uWet);'))
      // Himmelslicht im Schatten: eigene Stärke (nicht an die Spiegelung gebunden) und weniger blau
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n  iblIrradiance = mix(vec3(dot(iblIrradiance, vec3(0.3, 0.6, 0.1))), iblIrradiance, 0.45) * uAmb;');
  };
  mat.customProgramCacheKey = () => 'asphalt8' + mirror;
}

/** kleine neutrale Körnung (Beton, Sand, Schotter): wird über die Materialfarbe eingefärbt */
function kornTextur(size, streifen, aniso) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), im = g.createImageData(size, size);
  let k = 77;
  const r = () => ((k = (k * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < size * size; i++) { const v = 190 + (r() - 0.5) * 60; im.data.set([v, v, v, 255], i * 4); }
  g.putImageData(im, 0, 0);
  if (streifen) {            // Entwässerungsrinne: Betonmulde mit Fugen und einem Einlaufrost je Periode (18 m längs)
    const w = size;
    const m = g.createLinearGradient(0, 0, w, 0);
    m.addColorStop(0, 'rgba(0,0,0,.12)'); m.addColorStop(0.22, 'rgba(0,0,0,.5)'); m.addColorStop(0.36, 'rgba(0,0,0,.6)'); m.addColorStop(0.5, 'rgba(0,0,0,.25)'); m.addColorStop(0.54, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,.05)');
    g.fillStyle = m; g.fillRect(0, 0, w, w);
    g.fillStyle = 'rgba(0,0,0,.45)';
    for (let i = 0; i < 9; i++) g.fillRect(0, (i * w) / 9, w * 0.55, Math.max(1, w / 256));
    g.fillStyle = '#17191b'; g.fillRect(w * 0.14, w * 0.47, w * 0.3, w * 0.034);
    g.fillStyle = '#6d7174'; for (let i = 0; i < 6; i++) g.fillRect(w * (0.15 + i * 0.05), w * 0.474, w * 0.022, w * 0.026);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
  return t;
}

const LOOK = { asphalt: [0.8, 0.76, 0.72], dust: [0.36, 0.33, 0.27, 0.35], mitte: 'gras', mitteCol: [1, 1, 1], rail: 'stahl', saum: [0.62, 0.6, 0.55], env: { col: [0.09, 0.13, 0.07], h: 0.3 } };

export function createWorld(scene, renderer) {
  const far = ROAD.viewDistance;
  const near = 40;
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const noise = roadNoiseTexture(256);

  // --- Himmel und Umgebungslicht (Spiegelungen auf Lack und Glas) ---
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial(noise));
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new THREE.Fog(HORIZON, 110, far - 20);
  scene.background = HORIZON.clone();

  // Umgebung für Spiegelungen: derselbe Himmel plus ein Band für das, was neben der Straße steht (Wald, Fels, Stadt).
  // Das erste Bild (Mittag) bleibt für die Garage erhalten; danach je Welt und Stimmung neu, siehe refreshEnv.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial(noise));
  envScene.add(envSky);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.85;
  const bandMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, vertexColors: true, fog: false });
  const bandGeo = new THREE.CylinderGeometry(60, 60, 1, 48, 1, true).translate(0, 0.5, 0);
  bandGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(bandGeo.attributes.position.count * 3), 3));
  const band = new THREE.Mesh(bandGeo, bandMat); band.position.y = -3; band.visible = false;
  const neon = new THREE.Group(); neon.visible = false;
  for (const [x, z, h, c] of [[-40, -30, 26, 0xff2f8f], [-44, 10, 18, 0x38d5ff], [42, -36, 30, 0xffb45e], [44, 4, 20, 0xff3b6a], [38, 34, 16, 0x5fb8ff], [-36, 38, 22, 0xffc98a]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(5, h, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.2), fog: false }));
    m.position.set(x, h / 2 - 1, z); neon.add(m);
  }
  envScene.add(band, neon);
  let envRT = null, envKey = null, envT = 0, look = LOOK, versatz = 0;      // versatz: Asphaltmuster je Welt verschoben (m)

  // --- Sonne mit Schatten (Kamera folgt dem Auto seitlich) ---
  const ANDROID = /Android/i.test(navigator.userAgent);
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(ANDROID ? 1024 : 2048, ANDROID ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -14; sc.right = 14; sc.top = 30; sc.bottom = -30;
  sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe3f5, 0x4a5a38, 0.35);
  scene.add(hemi);
  const sunDir = SUN_DIR.clone();

  // --- Fahrbahn mit eingearbeiteten Markierungen (Periode 18 m = Strich + Lücke) ---
  const period = ROAD.dashLength + ROAD.dashGap;
  const sMark = new Scroller(scene, period);
  const len = Math.ceil((ROAD_AHEAD + near + period) / period) * period;     // reicht bis hinter das Nebelende
  const zMid = near - len / 2;

  const xMin = EDGE_L - 0.35, xMax = EDGE_R + 0.45;
  const roadW = xMax - xMin;
  const dashes = [];
  for (let i = 1; i < ROAD.lanes; i++) dashes.push({ x: -HALF + i * LW, w: 0.15 });
  const lanes = [];
  for (let i = 0; i < ROAD.lanes; i++) lanes.push(laneX(i));
  const asphaltMap = asphaltTexture({
    width: roadW, period, xMin,
    solid: [{ x: HALF + 0.15, w: 0.3 }, { x: -HALF - 0.15, w: 0.3 }],
    dashed: dashes, dashLen: ROAD.dashLength, lanes,
    shoulders: [{ x0: HALF + 0.3, x1: EDGE_R + 0.5 }],
  }, aniso);
  asphaltMap.wrapS = THREE.ClampToEdgeWrapping;
  // Textur läuft entgegen der Fahrtrichtung: v wächst mit -z; Strich beginnt bei z = near
  asphaltMap.repeat.set(1, len / period);
  const grain = grainNormalTexture(512, 6, 5, aniso);
  grain.repeat.set(roadW / 1.4, len / 1.4);
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: asphaltMap, normalMap: grain, normalScale: new THREE.Vector2(0.55, 0.55),
    roughness: 0.86, metalness: 0,
  });
  const roadU = { uNoise: { value: noise }, uOff: { value: new THREE.Vector4() }, uCell: { value: new THREE.Vector4() },
    uSum: { value: OUR_C + OPP_C }, uDetail: { value: 1 }, uWet: { value: 0 }, uAmb: { value: 1 }, uNight: { value: 0 }, uFogF: { value: 400 }, uTint: { value: new THREE.Vector3(...LOOK.asphalt) }, uDust: { value: new THREE.Vector4(...LOOK.dust) },
    // Schattenmuster (landscape.js füllt Dichte und Brücken)
    uShade: { value: new Float32Array(SHADE_N) }, uSh: { value: new THREE.Vector4(0, 0, 0, 9) }, uShN: { value: new THREE.Vector4() }, uBr: { value: [new THREE.Vector4(), new THREE.Vector4()] } };
  patchAsphalt(asphaltMat, roadU, 1);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(roadW, len).rotateX(-Math.PI / 2), asphaltMat);
  road.position.set((xMin + xMax) / 2, 0, zMid);
  road.receiveShadow = true;
  sMark.group.add(road);

  // Gegenfahrbahn: gleiche Textur gespiegelt
  const oppW = roadW;
  const oppMat = asphaltMat.clone();
  oppMat.map = asphaltMap.clone();
  oppMat.map.repeat.set(-1, len / period);
  oppMat.map.offset.set(1, 0);
  oppMat.map.needsUpdate = true;
  patchAsphalt(oppMat, roadU, -1);
  const opp = new THREE.Mesh(new THREE.PlaneGeometry(oppW, len).rotateX(-Math.PI / 2), oppMat);
  opp.position.set(OPP_R - oppW / 2 + 0.35, 0, zMid);
  opp.receiveShadow = true;
  sMark.group.add(opp);

  // Rinne und Bankett: schmaler Betonstreifen mit Einläufen zwischen Fahrbahn und Gelände, auf beiden Außenseiten
  const saumMat = new THREE.MeshStandardMaterial({ map: kornTextur(512, true, aniso), roughness: 0.92 });
  const saumGeo = (w, flip) => { const g = new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, flip ? 1 - uv.getX(i) : uv.getX(i), uv.getY(i) * len / period); return g; };
  const OPP_L = OPP_R - oppW + 0.35;
  const saumR = new THREE.Mesh(saumGeo(0.95, false), saumMat); saumR.position.set(xMax + 0.42, -0.012, zMid);
  const saumL = new THREE.Mesh(saumGeo(1.05, true), saumMat); saumL.position.set(OPP_L - 0.42, -0.012, zMid);
  saumR.receiveShadow = saumL.receiveShadow = true;
  sMark.group.add(saumR, saumL);

  // Mittelstreifen: Gras, Sand oder Beton je Welt
  const medianMap = { gras: grassTexture(512, aniso), korn: kornTextur(256, false, aniso) };
  for (const t of Object.values(medianMap)) t.repeat.set((MEDIAN_W + 1) / 7, Math.round(len / 7.2) );
  const medianMat = new THREE.MeshStandardMaterial({ map: medianMap.gras, roughness: 0.95 });
  const median = new THREE.Mesh(new THREE.PlaneGeometry(MEDIAN_W + 1, len).rotateX(-Math.PI / 2), medianMat);
  for (const t of Object.values(medianMap)) t.repeat.y = len / period * 3;          // ganze Kacheln je 18-m-Periode: kein Sprung beim Umsetzen
  median.position.set(OPP_R + MEDIAN_W / 2 + 0.35, -0.015, zMid);
  median.receiveShadow = true;
  sMark.group.add(median);

  // --- Schutzplanken (verzinkt) mit Pfosten alle 2 m; Betonwand als zweite Bauform (Hochstraße) ---
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c8cc, metalness: 0.75, roughness: 0.38 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.5 });
  const beton = new THREE.MeshStandardMaterial({ map: kornTextur(256, false, aniso), color: 0xa9a7a2, roughness: 0.86 });
  const rails = [
    { x: RAIL_L, facing: 1 },            // Mitte, zu uns
    { x: OPP_R + 0.35, facing: -1 },     // Mitte, zur Gegenfahrbahn
    { x: OPP_R - oppW + 0.3, facing: 1 }, // außen an der Gegenfahrbahn
  ];
  const tmp = new THREE.Object3D();
  const nPost = Math.ceil(len / 2);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.72, 0.06), postMat, nPost * rails.length);
  const steelRails = new THREE.Group(), wallRails = new THREE.Group();
  let k = 0;
  for (const rl of rails) {
    for (const [grp, geo, mat, y] of [[steelRails, guardrailGeometry(len, rl.facing), steel, 0.6], [wallRails, betonwandGeometry(len, rl.facing), beton, 0]]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(rl.x, y, near - len);
      m.castShadow = m.receiveShadow = true;
      grp.add(m);
    }
    for (let i = 0; i < nPost; i++) {
      tmp.position.set(rl.x - rl.facing * 0.08, 0.36, near - i * 2);
      tmp.updateMatrix();
      posts.setMatrixAt(k++, tmp.matrix);
    }
  }
  posts.castShadow = true;
  steelRails.add(posts); wallRails.visible = false;
  // Reflektoren an der Planke (alle 18 m), nachts vom Scheinwerfer angeleuchtet
  const reflMat = new THREE.MeshStandardMaterial({ color: 0xff8a1e, emissive: 0xff7a10, emissiveIntensity: 0.35, roughness: 0.4 });
  const nRef = Math.floor(len / period);
  const refl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.11, 0.09), reflMat, nRef * 2);
  for (let i = 0; i < nRef; i++) for (const [j, x] of [[0, RAIL_L + 0.1], [1, OPP_R - oppW + 0.4]]) { tmp.position.set(x, 0.6, near - 9 - i * period); tmp.updateMatrix(); refl.setMatrixAt(i * 2 + j, tmp.matrix); }
  sMark.group.add(steelRails, wallRails, refl);

  // --- Schattengitter: unsichtbare Fläche über der Straße, die das Schattenmuster in die Schattenkarte zeichnet.
  // So laufen Baum- und Brückenschatten auch über Autos, Planken und Schilder (gleiche Funktion wie im Asphalt).
  const gobo = new THREE.Mesh(new THREE.PlaneGeometry(44, 78).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({ side: THREE.DoubleSide, colorWrite: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }' }));
  const goboU = { uSunK: { value: new THREE.Vector2() } };
  gobo.customDepthMaterial = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: Object.assign(goboU, roadU),
    vertexShader: 'uniform vec2 uSunK; varying vec2 vG; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vG = w.xz - uSunK * w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vG; ${SCHATTEN_GLSL}\nvoid main() { if (schatten(vG, 6.0) < 0.5) discard; gl_FragColor = vec4(1.0); }`,
  });
  gobo.castShadow = true; gobo.frustumCulled = false; gobo.visible = false;
  scene.add(gobo);

  // Fahrbahnbelag bekommt das Spiegelungsbild eigens zugewiesen: nur so lässt sich seine Stärke (trocken/nass) getrennt regeln
  const belag = [asphaltMat, oppMat];
  for (const m of belag) m.envMap = scene.environment;
  /** neue Gruppe erst zeigen, wenn ihre Shader im Hintergrund übersetzt sind (sonst stockt das erste Bild) */
  const warmCam = new THREE.PerspectiveCamera();
  const vorwaermen = (g) => {
    if (!renderer.compileAsync) return;
    g.visible = false;
    const zeig = () => { g.visible = true; };
    renderer.compileAsync(g, warmCam, scene).then(zeig, zeig);
  };
  const assets = { vorwaermen, steel, postMat, beton, aniso, noise, roadU, asphaltMat, reflMat,
    /** gleicher Asphalt für Ausfahrten und Flicken (mirror 2: ohne Randstaub) */
    patchAsphalt(mat, mirror = 2) { patchAsphalt(mat, roadU, mirror); belag.push(mat); mat.envMap = scene.environment; },
    /** Aussehen der Straße an die Welt anpassen (Asphaltton, Staub, Mittelstreifen, Planken, Umgebungsband) */
    look(P = {}) {
      look = { ...LOOK, ...(P.look || {}) }; versatz = (P.seed || 0) * 97;
      roadU.uTint.value.set(...look.asphalt); roadU.uDust.value.set(...look.dust);
      medianMat.map = medianMap[look.mitte === 'gras' ? 'gras' : 'korn']; medianMat.color.setRGB(...look.mitteCol);
      saumMat.color.setRGB(...look.saum);
      const wall = look.rail === 'beton';
      wallRails.visible = wall; steelRails.visible = !wall;
      if (look.railCol) steel.color.set(look.railCol); else steel.color.set(0xc3c8cc);
      envKey = null;
      this.onLook?.(P);
    },
  };
  assets.look();

  const envCol = new THREE.Color(), cA = new THREE.Color();
  /** Spiegelungsbild neu, wenn Welt oder Stimmung deutlich anders sind (höchstens alle 1,5 s; ein Bild = 6 kleine Ansichten).
   *  sparsam (Spiegelungen aus oder schwaches Gerät): nur bei groben Wechseln, höchstens alle 5 s – sonst bliebe nachts der Mittagshimmel im Asphalt */
  function refreshEnv(a, dt, sparsam) {
    envT -= dt;
    if (!a || (envT > 0 && envKey)) return;
    const rain = a.rain || 0, key = [a.horizon.r, a.horizon.g, a.horizon.b, a.zenith.b, a.night * 0.8, a.sunDir.y, a.cloud * 0.3, rain * 0.4];
    if (envKey && key.reduce((d, v, i) => d + Math.abs(v - envKey[i]), 0) < (sparsam ? 0.55 : 0.22)) return;
    envKey = key; envT = sparsam ? 5 : 1.5;
    const U = sky.material.uniforms, V = envSky.material.uniforms;
    for (const n of Object.keys(U)) { const v = U[n].value; if (v && v.isColor) V[n].value.copy(v); else if (n !== 'uNoise') V[n].value = v; }
    // nur im Spiegelbild: nachts heller Mondhimmel, damit dunkler Lack Kanten und Flächen behält. Bei Regen fehlt das Mondlicht, dafür
    // streut die Wolkendecke mehr und grauer (außer in Tokyo, dort leuchtet die Stadt)
    const nr = look.env?.neon ? 0 : rain, nl = (a.night || 0) * (look.env?.neon ? 1 - rain * 0.35 : 1 + rain * 1.1);
    if (nl > 0.02) for (const [k, s] of [['zenith', 0.8], ['mid', 1], ['horizon', 0.6]]) { const c = V[k].value; c.r += (0.052 + 0.016 * nr) * nl * s; c.g += (0.066 + 0.008 * nr) * nl * s; c.b += (0.1 - 0.012 * nr) * nl * s; }
    const E = look.env, day = 1 - (a.night || 0) * 0.86, col = bandGeo.attributes.color, n = col.count;
    band.visible = !!E; neon.visible = !!E?.neon;
    if (E) {
      // Regen: der Rand der Straße verliert sich im Grau und der Himmel spiegelt tiefer herunter, sonst färbt sich die nasse Fahrbahn wie Wald oder Fels
      const grau = E.neon ? 0 : rain * 0.85;
      band.scale.y = 60 * E.h * (1 - 0.3 * grau);
      envCol.setRGB(...E.col).multiplyScalar(day);
      if (grau) { const l = envCol.r * 0.3 + envCol.g * 0.6 + envCol.b * 0.1, h = (a.horizon.r * 0.3 + a.horizon.g * 0.6 + a.horizon.b * 0.1) * 0.3; envCol.lerp(cA.setRGB((l + h) * 0.5 * 0.96, (l + h) * 0.5, (l + h) * 0.5 * 1.04), grau); }
      for (let i = 0; i < n; i++) { const top = bandGeo.attributes.position.getY(i) > 0.5; cA.copy(envCol).multiplyScalar(top ? 1.25 : 0.7); if (top) cA.lerp(a.horizon, 0.18 + 0.12 * grau); col.setXYZ(i, cA.r, cA.g, cA.b); }
      col.needsUpdate = true;
    }
    const rt = pmrem.fromScene(envScene, 0.02);
    scene.environment = rt.texture;
    for (const m of belag) m.envMap = rt.texture;
    envRT?.dispose(); envRT = rt;
  }

  let drift = 0, lastT = 0;
  return {
    assets, roadU, sun,
    trees: new THREE.Group(), outerGrass: [],          // früher: Baumreihen und flache Wiese (jetzt landscape.js)
    update(distance, camera, focusX) {
      sMark.update(distance); distance += versatz;
      // Asphalt-Abwechslung über die absolute Position (Bruchteile in double genau gerechnet)
      const o = roadU.uOff.value, cl = roadU.uCell.value;
      o.set((distance / ROAD_P[0]) % 1, (distance / ROAD_P[1]) % 1, (distance / ROAD_P[2]) % 1, 0);
      cl.set(Math.floor(distance / 9) % 1024, (distance / 9) % 1, Math.floor(distance / 23) % 1024, (distance / 23) % 1);
      sky.position.copy(camera.position);
      const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - lastT)); lastT = now;
      drift = (drift + dt * 0.0035) % 1000; sky.material.uniforms.uDrift.value = drift;
      // Sonne + Schattenkamera mit dem Auto mitführen
      sun.target.position.set(focusX, 0, -10);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 60);
      // Schattengitter liegt 9,5 m hoch genau auf dem Weg der Sonnenstrahlen in den Schattenbereich
      const sy = Math.max(0.12, sunDir.y), kx = sunDir.x / sy, kz = sunDir.z / sy;
      goboU.uSunK.value.set(kx, kz);
      gobo.position.set(focusX + kx * 9.5, 9.5, -10 + kz * 9.5);
      gobo.visible = sun.castShadow && sun.intensity > 0.25 && sunDir.y > 0.14 && (roadU.uSh.value.z > 0.05 || roadU.uBr.value[0].w > 0);
      refreshEnv(this.lastAtmo, dt, this.reflect === false);
    },
    /** Schattenstufe ohne Neuübersetzen der Shader: 1 normal, 0.5 halbe Reichweite und jedes zweite Bild, 0 aus */
    setShadowLevel(v) {
      this.shadowLevel = v;
      sun.shadow.intensity = v > 0 ? 1 : 0;
      sun.shadow.autoUpdate = v >= 1;
      const k = v >= 1 ? 1 : 0.6;
      sc.left = -14 * k; sc.right = 14 * k; sc.top = 30 * k; sc.bottom = -30 * k; sc.updateProjectionMatrix();
      sun.shadow.needsUpdate = v > 0;
    },
    shadowLevel: 1, frame: 0,
    /** Tageszeit und Wetter: Himmel, Licht, Nebel, nasse Fahrbahn */
    reflect: true,              // Einstellung „Spiegelungen“
    setAtmosphere(a) {
      this.lastAtmo = a;
      const aus = this.reflect === false, rf = aus ? 0.4 + 0.35 * (a.night || 0) : 1;      // ohne Spiegelungen bleibt nachts mehr Umgebungslicht: die Lichtstreifen fehlen dann als Helligkeit
      a.spiegel = !aus;
      const u = sky.material.uniforms;
      u.zenith.value.copy(a.zenith); u.mid.value.copy(a.mid); u.horizon.value.copy(a.horizon); u.ground.value.copy(a.ground);
      u.cloudCol.value.copy(a.cloudCol); u.cloudCover.value = a.cloud; u.stars.value = a.stars;
      u.sunCol.value.copy(a.sunCol); u.sunGlow.value = a.sunGlow;
      sunDir.copy(a.sunDir).normalize();
      u.sunDir.value = sunDir;
      sun.color.copy(a.sunLight); sun.intensity = a.sunI;
      hemi.color.copy(a.hemiSky); hemi.groundColor.copy(a.hemiGround); hemi.intensity = a.hemiI;
      scene.environmentIntensity = a.envI * rf;
      scene.fog.color.copy(a.fog); scene.fog.near = a.fogNear; scene.fog.far = a.fogFar;
      scene.background.copy(a.fog);
      roadU.uWet.value = a.wet; roadU.uNight.value = Math.max(a.night || 0, (a.wet || 0) * 0.25); roadU.uFogF.value = a.fogFar;
      const spiegel = (0.32 + a.wet * 1.5) * (aus ? 0.4 : 1);
      for (const m of belag) m.envMapIntensity = a.envI * spiegel;
      roadU.uAmb.value = (aus ? 1.25 + (a.night || 0) * (0.5 + a.wet * 0.9) : 1.25 - a.wet * 0.45) / spiegel;
      reflMat.emissiveIntensity = 0.3 + (a.night || 0) * 1.9;
      if (this.shadowLevel > 0 && this.shadowLevel < 1 && (this.frame = (this.frame + 1) % 2) === 0) sun.shadow.needsUpdate = true;
      if (this.onAtmo) this.onAtmo(a);
    },
  };
}
