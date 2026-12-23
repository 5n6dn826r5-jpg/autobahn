// Die Autobahn: Himmel, Licht mit Schatten, Spiegelungen, Fahrbahn mit abgenutzten Markierungen,
// Schutzplanken, Gegenfahrbahn, Wiese und Bäume.
// Alles Wiederholte steckt in Gruppen, die beim Fahren um ihre Periode verschoben werden.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../vendor/addons/BufferGeometryUtils.js?v=20261223011427';
import { ROAD } from './config.js?v=20261223011427';
import { asphaltTexture, grainNormalTexture, grassTexture, roadNoiseTexture } from './textures.js?v=20261223011427';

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

// Himmel: Verlauf, Sonnenschein und weiche Wolken (Shader)
function skyMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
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
      uniform float cloudCover, stars, sunGlow;
      varying vec3 vDir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int k = 0; k < 5; k++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
        return v;
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = h > 0.0
          ? mix(mix(horizon, mid, smoothstep(0.0, 0.18, h)), zenith, smoothstep(0.18, 0.75, h))
          : mix(horizon, ground, smoothstep(0.0, -0.08, h));
        // Wolken auf einer Ebene über uns
        if (h > 0.01) {
          vec2 uv = d.xz / (h + 0.08) * 1.6;
          float c = fbm(uv + vec2(3.0, 7.0));
          float dense = smoothstep(0.52 - cloudCover * 0.3, 0.78, c);
          c = dense * smoothstep(0.0, 0.12, h);
          col = mix(col, cloudCol, c * min(1.0, cloudCover));
          // Sterne zwischen den Wolken
          if (stars > 0.0) {
            vec2 g = floor(d.xz / (h + 0.35) * 260.0);
            float st = step(0.9975, hash(g)) * (0.5 + 0.5 * hash(g + 3.1));
            col += vec3(st * stars * (1.0 - c) * smoothstep(0.05, 0.3, h));
          }
        }
        // Sonne (nachts Mond)
        float s = max(dot(d, sunDir), 0.0);
        col += sunCol * (pow(s, 800.0) * 4.0 + pow(s, 12.0) * 0.18) * sunGlow;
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

// Baumkronen aus mehreren weichen Kugeln mit Farbverlauf (oben heller, unten dunkler)
export function crownGeometry(seed, rnd, low = 0) {
  const parts = [];
  const n = 4 + Math.floor(rnd() * 2);
  for (let i = 0; i < n; i++) {
    const r = 0.8 + rnd() * 0.5;
    const s = low ? new THREE.IcosahedronGeometry(r, 1) : new THREE.SphereGeometry(r, 12, 8);
    const a = (i / n) * Math.PI * 2 + rnd();
    const rad = i === 0 ? 0 : 0.55 + rnd() * 0.4;
    s.translate(Math.cos(a) * rad, (i === 0 ? 0.55 : rnd() * 0.9), Math.sin(a) * rad);
    s.deleteAttribute('uv');
    parts.push(s);
  }
  let g = mergeGeometries(parts, false);
  if (low) { g.deleteAttribute('normal'); g = mergeVertices(g); }   // weiche Normalen auch bei wenigen Flächen
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // leichte Unregelmäßigkeit (gleiche Position -> gleicher Versatz, Kanten bleiben geschlossen)
    const j = 1 + Math.sin(x * 5.1 + seed) * Math.cos(z * 4.3 - seed) * 0.08 + Math.sin(y * 6.7 + x) * 0.04;
    p.setXYZ(i, x * j, y * j, z * j);
    const t = Math.min(1, Math.max(0, (y + 0.7) / 2.3));
    const v = 0.92 + Math.sin(x * 13.1 + z * 9.7) * 0.08;
    col[i * 3] = (0.13 + t * 0.13) * v;
    col[i * 3 + 1] = (0.25 + t * 0.2) * v;
    col[i * 3 + 2] = (0.09 + t * 0.05) * v;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// Asphalt: Abwechslung über die absolute Streckenposition (keine sichtbare Wiederholung):
// grobe Grundfarbe, ausgebesserte Felder, Bitumenfugen; Details blenden mit der Entfernung aus.
// Die Textur selbst (Markierungen, Körnung, Reifenspuren) wiederholt sich alle 18 m wie der Strich.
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
uniform sampler2D uNoise; uniform vec4 uOff; uniform vec4 uCell; uniform float uMirror; uniform float uSum; uniform float uDetail;
float roadHash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
  {
    float zw = vRoadW.z;
    float xl = (uMirror > 0.0 ? vRoadW.x : uSum - vRoadW.x) + ${HALF.toFixed(3)};   // 0 … 11,25 m über die Spuren
    float n0 = texture2D(uNoise, vec2(xl / 41.0, uOff.x - zw / ${ROAD_P[0]}.0)).r;
    float n1 = texture2D(uNoise, vec2(xl / 17.0 + 0.37, uOff.y - zw / ${ROAD_P[1]}.0)).g;
    float n3 = texture2D(uNoise, vec2(xl / 9.0 + 0.61, uOff.z - zw / ${ROAD_P[2]}.0)).a;
    float tone = 0.93 + (n0 - 0.5) * 0.26 + (n1 - 0.5) * 0.12;
    float fade = (1.0 - smoothstep(35.0, 95.0, length(vViewPosition))) * uDetail;
    // ausgebesserte Felder: innerhalb einer Spur, 9 m lang, mit dunkler Fuge
    float cz = uCell.y - zw / 9.0;
    float ci = mod(floor(cz) + uCell.x, 1024.0);
    float lane = floor(xl / ${LW.toFixed(2)});
    if (lane >= 0.0 && lane < ${ROAD.lanes}.0) {
      float fx = fract(xl / ${LW.toFixed(2)}), fz = fract(cz);
      float h = roadHash(vec2(ci, lane + 3.0));
      if (h < 0.05) {
        float x0 = 0.12 + roadHash(vec2(ci, lane + 9.0)) * 0.12, x1 = 0.88 - roadHash(vec2(ci + 5.0, lane)) * 0.12;
        float z0 = 0.1 + h * 3.0, z1 = 0.9 - roadHash(vec2(ci, lane + 17.0)) * 0.3;
        float inside = step(x0, fx) * step(fx, x1) * step(z0, fz) * step(fz, z1);
        float seam = inside * (1.0 - step(x0 + 0.012, fx) * step(fx, x1 - 0.012) * step(z0 + 0.006, fz) * step(fz, z1 - 0.006));
        tone *= mix(1.0, 0.8 + n3 * 0.12, inside);
        tone *= 1.0 - seam * 0.45 * fade;
      }
      // Bitumenfugen quer über eine Spur (selten, leicht gewellt)
      float jz = uCell.w - zw / 23.0;
      float ji = mod(floor(jz) + uCell.z, 1024.0);
      if (roadHash(vec2(ji, lane + 31.0)) < 0.2) {
        float ly = abs(fract(jz) - 0.5 - 0.004 * sin(xl * 2.1 + ji));
        float w = 0.0016 + fwidth(jz) * 0.6;
        tone *= 1.0 - (1.0 - smoothstep(w * 0.4, w, ly)) * 0.5 * fade;
      }
    }
    diffuseColor.rgb *= tone;
  }`);
  };
  mat.customProgramCacheKey = () => 'asphalt' + mirror;
}

export function createWorld(scene, renderer) {
  const far = ROAD.viewDistance;
  const near = 40;
  const aniso = renderer.capabilities.getMaxAnisotropy();

  // --- Himmel und Umgebungslicht (Spiegelungen auf Lack und Glas) ---
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), skyMaterial());
  sky.renderOrder = -1;
  scene.add(sky);
  scene.fog = new THREE.Fog(HORIZON, 110, far - 20);
  scene.background = HORIZON.clone();

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMaterial()));
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.environmentIntensity = 0.85;
  pmrem.dispose();

  // --- Sonne mit Schatten (Kamera folgt dem Auto seitlich) ---
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(/Android/i.test(navigator.userAgent) ? 1024 : 2048, /Android/i.test(navigator.userAgent) ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -14; sc.right = 14; sc.top = 30; sc.bottom = -30;
  sc.near = 1; sc.far = 120;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0xcfe3f5, 0x4a5a38, 0.35);
  scene.add(hemi);
  const sunDir = SUN_DIR.clone();

  const scrollers = [];

  // --- Fahrbahn mit eingearbeiteten Markierungen (Periode 18 m = Strich + Lücke) ---
  const period = ROAD.dashLength + ROAD.dashGap;
  const sMark = new Scroller(scene, period);
  scrollers.push(sMark);
  const len = Math.ceil((far + near + period) / period) * period;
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
  const roadU = { uNoise: { value: roadNoiseTexture(256) }, uOff: { value: new THREE.Vector4() }, uCell: { value: new THREE.Vector4() },
    uSum: { value: OUR_C + OPP_C }, uDetail: { value: 1 } };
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

  // Wiese
  const grassMap = grassTexture(1024, aniso);
  grassMap.repeat.set(160 / 7, len / 7);
  const grassMat = new THREE.MeshStandardMaterial({ map: grassMap, roughness: 0.95 });
  const grassR = new THREE.Mesh(new THREE.PlaneGeometry(160, len).rotateX(-Math.PI / 2), grassMat);
  grassR.position.set(xMax + 80 - 0.05, -0.02, zMid);
  const grassL = new THREE.Mesh(new THREE.PlaneGeometry(160, len).rotateX(-Math.PI / 2), grassMat);
  grassL.position.set(OPP_R - oppW + 0.35 - 80, -0.02, zMid);
  const medianMap = grassMap.clone();
  medianMap.repeat.set((MEDIAN_W + 1) / 7, len / 7);
  medianMap.needsUpdate = true;
  const median = new THREE.Mesh(
    new THREE.PlaneGeometry(MEDIAN_W + 1, len).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: medianMap, roughness: 0.95 })
  );
  median.position.set(OPP_R + MEDIAN_W / 2 + 0.35, -0.015, zMid);
  grassR.receiveShadow = grassL.receiveShadow = median.receiveShadow = true;
  sMark.group.add(grassR, grassL, median);

  // --- Schutzplanken (verzinkt) mit Pfosten alle 2 m ---
  const steel = new THREE.MeshStandardMaterial({ color: 0xc3c8cc, metalness: 0.75, roughness: 0.38 });
  const postMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.5 });
  const rails = [
    { x: RAIL_L, facing: 1 },            // Mitte, zu uns
    { x: OPP_R + 0.35, facing: -1 },     // Mitte, zur Gegenfahrbahn
    { x: OPP_R - oppW + 0.3, facing: 1 }, // außen an der Gegenfahrbahn
  ];
  const tmp = new THREE.Object3D();
  const postGeo = new THREE.BoxGeometry(0.1, 0.72, 0.06);
  const nPost = Math.ceil(len / 2);
  const posts = new THREE.InstancedMesh(postGeo, postMat, nPost * rails.length);
  let k = 0;
  for (const rl of rails) {
    const g = guardrailGeometry(len, rl.facing);
    const m = new THREE.Mesh(g, steel);
    m.position.set(rl.x, 0.6, near - len);
    m.castShadow = true;
    m.receiveShadow = true;
    sMark.group.add(m);
    for (let i = 0; i < nPost; i++) {
      tmp.position.set(rl.x - rl.facing * 0.08, 0.36, near - i * 2);
      tmp.updateMatrix();
      posts.setMatrixAt(k++, tmp.matrix);
    }
  }
  posts.castShadow = true;
  sMark.group.add(posts);

  // --- Bäume und Büsche (Periode 300 m) ---
  const treePeriod = 300;
  const sTrees = new Scroller(scene, treePeriod);
  scrollers.push(sTrees);
  const treeSpan = Math.ceil((far + near + treePeriod) / treePeriod) * treePeriod;
  let seed = 12345;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const crowns = [0, 1, 2].map((i) => crownGeometry(i * 3.1, rnd));
  const crownMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  const trunkGeo = new THREE.CylinderGeometry(0.1, 0.16, 1, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3c2e, roughness: 0.95 });

  const sides = [
    { minX: OPP_R - oppW - 60, maxX: OPP_R - oppW - 3 },
  ];
  const treesPerSide = 60;
  const layout = [];
  for (const side of sides) {
    for (let i = 0; i < treesPerSide; i++) {
      const t = Math.pow(rnd(), 1.7);
      const x = side.minX < 0 ? side.maxX - t * (side.maxX - side.minX) : side.minX + t * (side.maxX - side.minX);
      layout.push({ x, z: -rnd() * treePeriod, sc: 1.1 + rnd() * 1.1, v: Math.floor(rnd() * 3), rot: rnd() * 6.28, bush: rnd() < 0.3 });
    }
  }
  const reps = treeSpan / treePeriod;
  const crownMeshes = crowns.map((g) => new THREE.InstancedMesh(g, crownMat, layout.length * reps));
  const counts = [0, 0, 0];
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, layout.length * reps);
  let tc = 0;
  for (let rr = 0; rr < reps; rr++) {
    for (const tr of layout) {
      const z = near + tr.z - rr * treePeriod;
      const s = tr.sc * (tr.bush ? 0.55 : 1);
      const trunkH = tr.bush ? 0.2 : 1.6 * s;
      tmp.position.set(tr.x, trunkH + 0.9 * s, z);
      tmp.rotation.set(0, tr.rot, 0);
      tmp.scale.set(s * 1.15, s * (tr.bush ? 0.8 : 1.25), s * 1.15);
      tmp.updateMatrix();
      crownMeshes[tr.v].setMatrixAt(counts[tr.v]++, tmp.matrix);
      if (!tr.bush) {
        tmp.position.set(tr.x, trunkH / 2, z);
        tmp.rotation.set(0, 0, 0);
        tmp.scale.set(s, trunkH, s);
        tmp.updateMatrix();
        trunks.setMatrixAt(tc++, tmp.matrix);
      }
    }
  }
  crownMeshes.forEach((m, i) => { m.count = counts[i]; sTrees.group.add(m); });
  trunks.count = tc;
  sTrees.group.add(trunks);

  const assets = { steel, postMat, crowns, crownMat, trunkGeo, trunkMat, aniso };
  return {
    assets,
    trees: sTrees.group,
    outerGrass: [grassR, grassL],
    roadU,
    update(distance, camera, focusX) {
      for (const s of scrollers) s.update(distance);
      // Asphalt-Abwechslung über die absolute Position (Bruchteile in double genau gerechnet)
      const o = roadU.uOff.value, cl = roadU.uCell.value;
      o.set((distance / ROAD_P[0]) % 1, (distance / ROAD_P[1]) % 1, (distance / ROAD_P[2]) % 1, 0);
      cl.set(Math.floor(distance / 9) % 1024, (distance / 9) % 1, Math.floor(distance / 23) % 1024, (distance / 23) % 1);
      sky.position.copy(camera.position);
      // Sonne + Schattenkamera mit dem Auto mitführen
      sun.target.position.set(focusX, 0, -10);
      sun.position.copy(sun.target.position).addScaledVector(sunDir, 60);
    },
    /** Tageszeit und Wetter: Himmel, Licht, Nebel, nasse Fahrbahn */
    reflect: true,              // Einstellung „Spiegelungen“
    setAtmosphere(a) {
      this.lastAtmo = a;
      const rf = this.reflect === false ? 0.4 : 1;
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
      for (const m of [asphaltMat, oppMat]) {
        m.roughness = 0.86 - a.wet * 0.55;
        m.color.setScalar(1 - a.wet * 0.3);
        m.envMapIntensity = rf < 1 ? 0.6 : 1 + a.wet * 1.2;
      }
      if (this.onAtmo) this.onAtmo(a);
    },
  };
}
