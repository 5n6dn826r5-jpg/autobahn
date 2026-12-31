// Tageszeit und Wetter: wechseln während der Fahrt von selbst (Tag, Dämmerung, Nacht, ab und zu Regen).
// Nachts Scheinwerfer mit Lichtkegel, hellere Rücklichter; bei Regen Tropfen und nasse, spiegelnde Fahrbahn.
import * as THREE from 'three';
import { npcNacht } from './npccars.js?v=20261231023038';

const C = (h) => new THREE.Color(h);
// Stimmungen: Himmel, Sonne/Mond, Umgebungslicht, Nebel
const MOODS = {
  tag: {
    // warmes Seitenlicht von vorn links, kühle Schatten, heller gut lesbarer Horizont (Referenz HO-Autobahn)
    zenith: C(0x2c69b6), mid: C(0x7fb0de), horizon: C(0xe9e3d6), ground: C(0x4d5249), cloudCol: C(0xfff4e4), cloud: 0.95, stars: 0,
    sunCol: C(0xffe2b4), sunGlow: 1.1, sunDir: new THREE.Vector3(-0.66, 0.5, -0.56), sunLight: C(0xffd49a), sunI: 3.8,
    hemiSky: C(0xd2d6da), hemiGround: C(0x6a6a50), hemiI: 1.05, envI: 0.72, fog: C(0xd3d3c8), fogNear: 170, fogFar: 560, exposure: 1.0, night: 0,
  },
  daemmerung: {
    zenith: C(0x26386a), mid: C(0xb07a72), horizon: C(0xf29a5c), ground: C(0x3a3433), cloudCol: C(0xf3b08a), cloud: 0.8, stars: 0.15,
    sunCol: C(0xffa060), sunGlow: 1.4, sunDir: new THREE.Vector3(-0.55, 0.12, -0.83), sunLight: C(0xffa868), sunI: 1.5,
    hemiSky: C(0xb39ab8), hemiGround: C(0x3a3328), hemiI: 0.3, envI: 0.55, fog: C(0xd89a78), fogNear: 130, fogFar: 600, exposure: 1.0, night: 0.45,
  },
  nacht: {
    zenith: C(0x050a18), mid: C(0x0d1a36), horizon: C(0x2a3a5e), ground: C(0x141821), cloudCol: C(0x1c2436), cloud: 0.6, stars: 1,
    sunCol: C(0xcfd8ff), sunGlow: 0.6, sunDir: new THREE.Vector3(0.35, 0.55, -0.75), sunLight: C(0x9fb3ff), sunI: 0.75,
    hemiSky: C(0x7286b8), hemiGround: C(0x2c3344), hemiI: 0.95, envI: 0.85,     // Mondhelle Nacht: Lack und Fahrbahn bleiben lesbar (das Umgebungsbild ist nachts selbst dunkel)
    fog: C(0x141d35), fogNear: 120, fogFar: 620, exposure: 1.12, night: 1,
  },
};
// Regen legt sich über jede Tageszeit
const RAIN = { zenith: C(0x5b636c), mid: C(0x7a838c), horizon: C(0x9aa2a9), cloudCol: C(0x8c939a), cloud: 1.6, fog: C(0x8f979e) };

const TUNNEL_FOG = new THREE.Color(0x2b261e);
// Tunnel: eigenes Kunstlicht, unabhängig von der Tageszeit draußen (nachts sonst stockdunkel)
const TUNNEL_LIGHT = { hemiSky: new THREE.Color(0xffe4c0), hemiGround: new THREE.Color(0x70634f), hemiI: 1.15, envI: 0.5, exposure: 1.1, fogNear: 120, fogFar: 330 };
const KEYS = ['zenith', 'mid', 'horizon', 'ground', 'cloudCol', 'sunCol', 'sunLight', 'hemiSky', 'hemiGround', 'fog'];
const NUMS = ['cloud', 'stars', 'sunGlow', 'sunI', 'hemiI', 'envI', 'fogNear', 'fogFar', 'exposure', 'night'];

function lerpMood(a, b, k, out) {
  for (const key of KEYS) out[key].copy(a[key]).lerp(b[key], k);
  for (const key of NUMS) out[key] = a[key] + (b[key] - a[key]) * k;
  out.sunDir.copy(a.sunDir).lerp(b.sunDir, k);
  return out;
}
const blank = () => {
  const o = {};
  for (const k of KEYS) o[k] = new THREE.Color();
  o.sunDir = new THREE.Vector3();
  return o;
};

// Verlauf über die Strecke (Meter): Tag → Dämmerung → Nacht → Morgen → Tag, dann von vorn
const CYCLE = [
  [0, 'tag'], [2800, 'tag'], [3600, 'daemmerung'], [4400, 'nacht'], [7600, 'nacht'], [8400, 'daemmerung'], [9200, 'tag'], [12000, 'tag'],
];

/** Grundstimmungen mit den Abweichungen einer Welt (Hex-Farben, Arrays für Richtungen, Zahlen) */
function worldMoods(over = {}) {
  const out = {};
  for (const [name, base] of Object.entries(MOODS)) {
    const m = blank();
    for (const k of KEYS) m[k].copy(base[k]);
    for (const k of NUMS) m[k] = base[k];
    m.sunDir.copy(base.sunDir);
    for (const [k, v] of Object.entries(over[name] || {})) {
      if (k === 'sunDir') m.sunDir.set(v[0], v[1], v[2]).normalize();
      else if (KEYS.includes(k)) m[k].set(v);
      else m[k] = v;
    }
    out[name] = m;
  }
  return out;
}

export class Weather {
  constructor(scene, world, renderer, tailMat) {
    this.world = world;
    this.renderer = renderer;
    this.tailMat = tailMat;
    this.mood = blank();
    this.tmp = blank();
    this.rain = 0;              // 0..1 aktuelle Stärke
    this.rainTarget = 0;
    this.nextRainCheck = 1500;
    this.force = null;          // Leitstelle: 'tag' | 'daemmerung' | 'nacht'
    this.forceRain = null;
    this.stormT = 0; this.storm = 0;   // Unwetter-Event: Starkregen, schlechte Sicht
    this.tunnel = 0;                   // Tunnel-Event: 0 draußen … 1 drinnen
    this.rnd = Math.random;            // 1v1: gemeinsamer Zufall      // Leitstelle: true | false
    this.offset = 0;
    this.shade = 0;                    // Schatten von Felswänden/Galerien (landscape.js)
    this.setWorld({});

    // Scheinwerfer deines Autos: Spotlicht plus heller Fleck auf der Straße
    this.spot = new THREE.SpotLight(0xfff0d8, 0, 85, 0.75, 1.0, 1.1);   // breites, ganz weiches Grundlicht (Form zeigen die zwei Kegel)
    this.spot.castShadow = false;
    scene.add(this.spot, this.spot.target);
    // Lichtkegel auf der Straße: pro Pixel im Shader berechnet (kein gestrecktes Bild mehr -> keine Pixel/Stufen),
    // weicher Rand, zwei Scheinwerfer-Flecken, sanftes Ausblenden nach vorn, Dithering gegen Farbstufen auf dunklem Asphalt
    this.beam = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 34).rotateX(-Math.PI / 2),   // breit genug, damit die Kegel nie an der Kante abgeschnitten werden
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,   // liegt immer sauber vor dem Asphalt (kein Flackern in der Ferne)
        uniforms: { opacity: { value: 0 }, color: { value: new THREE.Color(0xfff1da) } },
        vertexShader: /* glsl */`
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */`
          uniform float opacity; uniform vec3 color; varying vec2 vUv;
          float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
          // ein Scheinwerfer: Kegel ab seiner Position an der Front (x0), wird nach vorn breiter
          float cone(float x, float v, float x0) {
            float hw = mix(0.04, 0.55, pow(v, 0.7));
            float cx = x0 * (1.0 + v * 0.5);                                   // leicht nach außen gerichtet
            return 1.0 - smoothstep(0.1, 1.0, abs(x - cx) / hw);
          }
          float hot(float x, float v, float x0) {                               // heller Fleck kurz vor jedem Scheinwerfer
            return exp(-pow((x - x0 * 1.2) / 0.05, 2.0)) * exp(-pow((v - 0.14) / 0.10, 2.0));
          }
          void main() {
            float v = vUv.y;                       // 0 = am Auto, 1 = weit vorn
            float x = (vUv.x - 0.5) * 2.0;         // -1 links … 1 rechts (1 = 9 m)
            const float X0 = 0.10;                 // Scheinwerfer ca. 0,9 m links/rechts der Mitte
            float l = cone(x, v, -X0), r = cone(x, v, X0);
            float both = max(l, r) + 0.15 * min(l, r);                          // Überlappung nicht doppelt so hell
            float along = smoothstep(0.0, 0.05, v) * pow(1.0 - v, 1.7) * (1.0 - smoothstep(0.6, 0.95, v));   // hinten früher und weich aus         // sanft rein, weich nach vorn aus
            float a = (both * along + 0.45 * (hot(x, v, -X0) + hot(x, v, X0))) * opacity;
            a += (ign(gl_FragCoord.xy) - 0.5) / 255.0;                           // Dithering gegen Banding
            gl_FragColor = vec4(color * max(a, 0.0), 1.0);
          }`,
      }),
    );
    this.beam.renderOrder = 2;
    scene.add(this.beam);

    // Regen: kurze Striche in einem Kasten um die Kamera, bewegt im Shader
    const N = 1600, pos = new Float32Array(N * 6), end = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 34, y = Math.random() * 20, z = -Math.random() * 60 + 6;
      pos.set([x, y, z, x, y, z], i * 6);
      end[i * 2] = 0; end[i * 2 + 1] = 1;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
    this.rainMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { time: { value: 0 }, speed: { value: 30 }, opacity: { value: 0 }, color: { value: new THREE.Color(0xc8d2dc) } },
      vertexShader: /* glsl */`
        attribute float aEnd;
        uniform float time, speed;
        varying float vA;
        void main() {
          vec3 p = position;
          float fall = 14.0;
          p.y = mod(p.y - time * fall, 20.0) - 2.0;
          p.z = mod(p.z + time * speed + 54.0, 60.0) - 54.0;
          // Strich in Fall- und Fahrtrichtung geneigt
          vec3 dir = normalize(vec3(0.0, fall, -speed * 0.6));
          p += dir * aEnd * (0.35 + speed * 0.012);
          vA = 1.0 - aEnd * 0.7;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float opacity; uniform vec3 color; varying float vA;
        void main() { gl_FragColor = vec4(color, opacity * vA); }`,
    });
    this.rainLines = new THREE.LineSegments(geo, this.rainMat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    scene.add(this.rainLines);
    this.t = 0;
    lerpMood(MOODS.tag, MOODS.tag, 0, this.mood);
    this.apply(MOODS.tag, 0);
  }

  /** Welt: eigene Stimmungen, Tageszeitverlauf und Regenwahrscheinlichkeit */
  setWorld(W) {
    this.moods = worldMoods(W.moods);
    this.cycle = W.cycle || CYCLE;
    this.idleMood = W.idleMood || 'tag';
    this.rainChance = W.rainChance ?? 0.35;
    this.idleRain = W.idleRain || 0;
    this.startRain = W.startRain || 0;
    this.rainSky = W.rainSky ?? (W.id === 'tokyo_bay' ? 0.3 : 1);
  }

  /** neue Runde: Tag, kein Regen, etwas zufälliger Start im Tag */
  startRun(rnd = Math.random) { this.rnd = rnd; this.offset = rnd() * 1200; this.rainTarget = this.startRain; this.nextRainCheck = 1500 + rnd() * 1500; this.stormT = 0; this.storm = 0; this.tunnel = 0; }
  toIdle() { this.rainTarget = 0; this.rain = 0; this.offset = 0; this.stormT = 0; this.storm = 0; this.tunnel = 0; this.rnd = Math.random; }

  moodAt(d) {
    const C = this.cycle;
    const x = (d + this.offset) % C.at(-1)[0];
    let i = 1;
    while (C[i][0] < x) i++;
    const [z0, a] = C[i - 1], [z1, b] = C[i];
    const k = (x - z0) / (z1 - z0);
    const s = k * k * (3 - 2 * k);
    return lerpMood(this.moods[a], this.moods[b], s, this.tmp);
  }

  update(dt, distance, running, player, speed) {
    this.t += dt;
    // Tageszeit
    let m;
    if (this.force) m = this.moods[this.force];
    else if (running) m = this.moodAt(distance);
    else m = this.moods[this.idleMood];
    // weich überblenden (auch beim Erzwingen)
    lerpMood(this.mood, m, Math.min(1, dt * 1.5), this.mood);
    // Regen: alle 1,5 bis 3 km eine Chance, dann 1 bis 2 km lang
    if (running && this.forceRain === null && distance > this.nextRainCheck) {
      const R = this.rnd;
      if (this.rainTarget > 0) { this.rainTarget = 0; this.nextRainCheck = distance + 1500 + R() * 1500; }
      else if (R() < this.rainChance) { this.rainTarget = 0.7 + R() * 0.3; this.nextRainCheck = distance + 1000 + R() * 1000; }
      else this.nextRainCheck = distance + 1500 + R() * 1500;
    }
    if (this.stormT > 0) this.stormT = Math.max(0, this.stormT - dt);
    this.storm += ((this.stormT > 0 && running ? 1 : 0) - this.storm) * Math.min(1, dt * 0.6);
    let target = this.forceRain === null ? (running ? this.rainTarget : this.idleRain) : (this.forceRain ? 1 : 0);
    if (this.stormT > 0 && running) target = 1;
    this.rain += Math.sign(target - this.rain) * Math.min(Math.abs(target - this.rain), dt * 0.25);
    this.apply(this.mood, this.rain);

    // Scheinwerfer
    const n = Math.max(this.mood.night, this.tunnel * 0.75);   // im Tunnel immer Licht an
    const px = player.x, yaw = player.yaw;
    this.spot.intensity = n * 30;   // Grundlicht; die Form zeigen die zwei Lichtkegel auf der Straße
    this.spot.position.set(px + Math.sin(yaw) * -2.2, 0.75, -2.2 * Math.cos(yaw));
    this.spot.target.position.set(px + Math.sin(yaw) * -26, 0, -26 * Math.cos(yaw));
    this.beam.material.uniforms.opacity.value = n * (0.45 - 0.31 * this.rain);     // auf nasser Straße spiegelt der Asphalt das Licht nach vorn weg
    this.beam.visible = n > 0.02;
    this.beam.position.set(px + Math.sin(yaw) * -19, 0.06, -2.2 - 17 * Math.cos(yaw));
    this.beam.rotation.y = yaw;            // gleiche Drehung wie das Auto (vorher gespiegelt)
    if (this.tailMat) this.tailMat.emissiveIntensity = 1.6 + n * 2.2;
    npcNacht(n);                                              // Rückleuchten des NPC-Verkehrs

    // Regenstriche um die Kamera
    const rv = this.rain * (1 - this.tunnel);        // im Tunnel regnet es nicht
    this.rainLines.visible = rv > 0.02;
    this.rainMat.uniforms.time.value = this.t;
    this.rainMat.uniforms.speed.value = Math.max(5, speed);
    this.rainMat.uniforms.opacity.value = rv * (0.32 + n * 0.1) * (this.rainSky < 1 ? 0.6 : 1);
  }

  apply(m, rain) {
    const a = this.tmpApply || (this.tmpApply = blank());
    this.tmpRegen ||= new THREE.Color();
    for (const k of KEYS) a[k].copy(m[k]);
    for (const k of NUMS) a[k] = m[k];
    a.sunDir.copy(m.sunDir);
    if (rain > 0) {
      // Regen: grauer Himmel, weniger Sonne, dichter Nebel
      const keep = 1 - rain * 0.85;
      const rs = rain * this.rainSky;          // Tokyo: nasse Fahrbahn, Himmel bleibt weitgehend nächtlich
      for (const k of ['zenith', 'mid', 'horizon', 'cloudCol', 'fog']) {
        const rc = this.tmpRegen.copy(RAIN[k]).multiplyScalar(1 - m.night * 0.85);
        a[k].lerp(rc, rs * 0.85);
      }
      a.cloud = m.cloud + (RAIN.cloud - m.cloud) * rs;
      a.sunI *= keep; a.sunGlow *= keep; a.stars *= 1 - rain;
      a.fogNear = m.fogNear * (1 - rs * 0.65);
      a.fogFar = m.fogFar * (1 - rs * 0.35);
    }
    a.wet = rain; a.rain = rain;
    if (this.shade > 0.01) { a.sunI *= 1 - 0.7 * this.shade; a.sunGlow *= 1 - 0.5 * this.shade; }
    if (this.storm > 0.01) {
      // Unwetter: deutlich schlechtere Sicht, dunkler Himmel
      const k = this.storm;
      a.fogNear *= 1 - 0.6 * k; a.fogFar *= 1 - 0.45 * k; a.sunI *= 1 - 0.5 * k; a.exposure *= 1 - 0.12 * k;
    }
    if (this.tunnel > 0.01) {
      // Tunnel: kein Himmelslicht, gleichmäßiges Lampenlicht (auch nachts und bei Regen), Fahrbahn glänzt etwas
      const k = this.tunnel, T = TUNNEL_LIGHT;
      a.sunI *= 1 - 0.9 * k; a.sunGlow *= 1 - k; a.stars *= 1 - k;
      a.hemiSky.lerp(T.hemiSky, k); a.hemiGround.lerp(T.hemiGround, k);
      a.hemiI += (T.hemiI - a.hemiI) * k; a.envI += (T.envI - a.envI) * k; a.exposure += (T.exposure - a.exposure) * k;
      a.fog.lerp(TUNNEL_FOG, 0.85 * k);
      a.fogNear += (T.fogNear - a.fogNear) * k; a.fogFar += (T.fogFar - a.fogFar) * k;
      a.wet = Math.max(a.wet * (1 - 0.5 * k), 0.4 * k);
    }
    this.world.setAtmosphere(a);
    this.renderer.toneMappingExposure = a.exposure;
  }

  /** Mitte des Regenkastens um die Kamera */
  follow(camera) { this.rainLines.position.set(camera.position.x, 0, camera.position.z); }
}
