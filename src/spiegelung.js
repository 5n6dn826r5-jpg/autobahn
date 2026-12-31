// Spiegelungen auf nasser Fahrbahn: jede Leuchte (Rücklicht, Laterne, Neon, Turm) bekommt einen Lichtstreifen,
// den der Eckpunkt-Shader aus Leuchten- und Kameraposition auf die Straße legt (Spiegelpunkt an der Ebene y = 0).
// Aufgebrochen wird er mit demselben Rauschen wie die Pfützen im Asphalt. Ein Zeichenaufruf für alle festen,
// einer für alle fahrenden Lichter; keine zweite Ansicht der Szene nötig.
import * as THREE from 'three';

const AN = { dyn: null, U: null };             // Verbindung zu decor.js (fahrende Lichter)

function material(roadU, staerke) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    uniforms: { uNoise: roadU.uNoise, uOff: roadU.uOff, uWet: roadU.uWet, uNight: roadU.uNight, uFogF: roadU.uFogF, uStark: { value: staerke } },
    vertexShader: /* glsl */`
      attribute vec4 aPos;                    // Leuchte x, y, z (Gruppe), Breite
      attribute vec4 aCol;                    // Farbe, 1 = leuchtet auch am Tag
      varying vec3 vC; varying vec2 vQ; varying vec3 vW; varying float vD;
      uniform float uWet, uNight, uFogF, uStark;
      void main() {
        vec3 P = (modelMatrix * vec4(aPos.xyz, 1.0)).xyz;
        vec2 h = P.xz - cameraPosition.xz;
        float D = max(1.0, length(h)), t = cameraPosition.y / (cameraPosition.y + P.y);
        vec2 u = h / D, M = cameraPosition.xz + h * t;
        // zur Kamera hin lang ausgezogen, zur Leuchte hin kürzer
        float nah = min(D * t * 0.62, 5.0 + P.y * 2.6), fern = max(0.6, D * (1.0 - t)) * 0.92;
        float s = position.y < -0.5 ? -nah : position.y > 0.5 ? fern : 0.0;
        float b = aPos.w * (0.8 + D * t * 0.012);
        vec2 q = M + u * s + vec2(-u.y, u.x) * position.x * b;
        vW = vec3(q.x, 0.02, q.y); vQ = vec2(position.x, position.y);
        float an = uWet * mix(aCol.w * 0.35, 1.0, uNight) * (1.0 - smoothstep(uFogF * 0.62, uFogF * 0.98, D)) * step(P.z, cameraPosition.z);
        vC = aCol.rgb * an * 0.72 * uStark; vD = D * t;
        gl_Position = an < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(vW, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vC; varying vec2 vQ; varying vec3 vW; varying float vD;
      uniform sampler2D uNoise; uniform vec4 uOff;
      void main() {
        if ((vW.x > 9.0 || vW.x < -6.45) && (vW.x > -9.6 || vW.x < -25.2)) discard;     // nur auf den beiden Fahrbahnen
        float xl = vW.x + 5.625;
        float a = texture2D(uNoise, vec2(xl / 17.0 + 0.37, uOff.y - vW.z / 61.0)).a, b = texture2D(uNoise, vec2(xl / 5.0, uOff.z - vW.z / 13.0)).a;
        float nass = 0.3 + 0.7 * smoothstep(0.4, 0.6, a * 0.7 + b * 0.3), riss = 0.62 + 0.76 * smoothstep(0.36, 0.66, b);
        float x = abs(vQ.x + (b - 0.5) * 0.5), y = vQ.y < 0.0 ? 1.0 + vQ.y : 1.0 - vQ.y;
        float l = exp(-x * x * 5.5) * smoothstep(1.0, 0.6, x) * smoothstep(0.0, 0.75, y);
        gl_FragColor = vec4(vC * l * nass * riss, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Satz Lichtstreifen (staerke: Helligkeit aller Streifen); setzen(i, x, y, z, breite, r, g, b, tag) und fertig(n) */
export function lichtstreifen(roadU, max, staerke = 1) {
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2, 1, 2);
  g.setAttribute('position', q.attributes.position); g.setIndex(q.index);
  const P = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  P.setUsage(THREE.DynamicDrawUsage); C.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aPos', P); g.setAttribute('aCol', C); g.instanceCount = 0;
  const m = new THREE.Mesh(g, material(roadU, staerke));
  m.frustumCulled = false; m.renderOrder = 1; m.visible = false; m.name = 'lichtstreifen';
  let n = 0;
  return {
    mesh: m, max,
    start() { n = 0; },
    dazu(x, y, z, breite, r, gg, b, tag = 0) { if (n >= max) return; const i = n++ * 4; P.array[i] = x; P.array[i + 1] = y; P.array[i + 2] = z; P.array[i + 3] = breite; C.array[i] = r; C.array[i + 1] = gg; C.array[i + 2] = b; C.array[i + 3] = tag; },
    fertig() { g.instanceCount = n; for (const a of [P, C]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } },
    get anzahl() { return n; },
    dispose() { g.dispose(); m.material.dispose(); },
  };
}

/** einmal je Szene: Streifen der fahrenden Lichter (eigene Rücklichter, Verkehr, Gegenverkehr) */
export function fahrlichter(scene, roadU) {
  AN.U = roadU; AN.dyn = lichtstreifen(roadU, 64); AN.an = true;
  scene.add(AN.dyn.mesh);
  return AN.dyn;
}
export function fahrlichterAn(v) { AN.an = v; }
/** Helligkeit der Streifen fahrender Lichter je Strecke (1 = voll) */
export function fahrlichterStaerke(v) { if (AN.dyn) AN.dyn.mesh.material.uniforms.uStark.value = v; }

/** pro Bild aus decor.js: Verkehr vor dir rot, Gegenverkehr weiß */
export function fahrlichterSetzen(verkehr, gegen, dir) {
  const D = AN.dyn;
  if (!D) return;
  const an = AN.an && AN.U.uWet.value > 0.03;
  D.mesh.visible = an;
  if (!an) return;
  D.start();
  for (const e of verkehr) {
    if (e.z > 6 || e.z < -300 || !e.car?.group.visible) continue;
    const x = e.car.group.position.x, z = e.car.group.position.z + (e.car.len || 4.4) / 2, w = (e.car.wid || 1.8) * 0.36, nah = e.z > -70;
    if (nah) { D.dazu(x - w, 0.8, z, 0.34, 1.5, 0.06, 0.04, 0.6); D.dazu(x + w, 0.8, z, 0.34, 1.5, 0.06, 0.04, 0.6); }
    else D.dazu(x, 0.8, z, 0.9, 1.6, 0.07, 0.05, 0.6);
  }
  for (const c of gegen) {
    if (c.z > 4) continue;
    const p = c.car.group.position, vorn = dir > 0;
    D.dazu(p.x, 0.75, p.z + 2.2, 0.95, vorn ? 1.9 : 1.6, vorn ? 1.75 : 0.07, vorn ? 1.5 : 0.05, 0.4);
  }
  D.fertig();
}
