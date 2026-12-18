// Partikel für den Crash: Funken, Rauch und herumfliegende Trümmerteile.
// Alles läuft in Streckenkoordinaten: z bewegt sich mit der Welt (Tempo des Spielers).
import * as THREE from 'three';

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}

// Punkte mit eigener Größe, Farbe und Deckkraft pro Partikel
function pointsMaterial(tex, additive) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: tex }, scale: { value: 600 } },
    vertexShader: /* glsl */`
      attribute float size; attribute float alpha; attribute vec3 tint;
      varying float vA; varying vec3 vC;
      uniform float scale;
      void main() {
        vA = alpha; vC = tint;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * scale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D map; varying float vA; varying vec3 vC;
      void main() {
        vec4 t = texture2D(map, gl_PointCoord);
        gl_FragColor = vec4(vC, t.a * vA);
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

class PointSystem {
  constructor(scene, max, additive) {
    this.max = max;
    this.list = [];
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.tint = new Float32Array(max * 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo = g;
    this.points = new THREE.Points(g, pointsMaterial(softDot(), additive));
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
  }
  add(p) { if (this.list.length < this.max) this.list.push(p); }
  clear() { this.list.length = 0; this.write(); }
  write() {
    const n = this.list.length;
    for (let i = 0; i < n; i++) {
      const p = this.list[i];
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.size[i] = p.size;
      this.alpha[i] = p.alpha;
      this.tint[i * 3] = p.r; this.tint[i * 3 + 1] = p.g; this.tint[i * 3 + 2] = p.b;
    }
    this.geo.setDrawRange(0, n);
    for (const k of ['position', 'size', 'alpha', 'tint']) this.geo.attributes[k].needsUpdate = true;
  }
}

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.sparks = new PointSystem(scene, 400, true);
    this.smoke = new PointSystem(scene, 260, false);
    this.debris = [];
    this.debrisGeo = [new THREE.BoxGeometry(0.22, 0.04, 0.16), new THREE.BoxGeometry(0.12, 0.05, 0.3), new THREE.TetrahedronGeometry(0.09)];
    this.glassMat = new THREE.MeshStandardMaterial({ color: 0x9fb3c2, roughness: 0.1, metalness: 0.2 });
    this.darkMat = new THREE.MeshStandardMaterial({ color: 0x161718, roughness: 0.6 });
    this.redMat = new THREE.MeshStandardMaterial({ color: 0xb0121a, emissive: 0x400000, roughness: 0.3 });
    this.emitters = [];
  }

  /** Aufprall: Funken + Trümmer. x,z in Bildschirm-/Weltkoordinaten, vRoad = Tempo des Wracks */
  impact(x, y, z, vRoad, strength, paintMat) {
    const nS = Math.floor(30 + strength * 90);
    for (let i = 0; i < nS; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 3 + Math.random() * 9 * (0.5 + strength);
      this.sparks.add({
        x, y: y + Math.random() * 0.3, z,
        vx: Math.cos(a) * s, vy: 1 + Math.random() * 5, vz: Math.sin(a) * s * 0.6, vRoad,
        life: 0.35 + Math.random() * 0.5, age: 0, size: 0.09 + Math.random() * 0.08,
        r: 1.0, g: 0.55 + Math.random() * 0.3, b: 0.15, alpha: 1, kind: 'spark',
      });
    }
    const nD = Math.floor(8 + strength * 22);
    for (let i = 0; i < nD; i++) {
      const kind = Math.random();
      const mat = kind < 0.45 && paintMat ? paintMat : kind < 0.7 ? this.darkMat : kind < 0.88 ? this.glassMat : this.redMat;
      const m = new THREE.Mesh(this.debrisGeo[Math.floor(Math.random() * 3)], mat);
      m.castShadow = true;
      const s = 0.6 + Math.random() * 1.2;
      m.scale.setScalar(s);
      m.position.set(x + (Math.random() - 0.5) * 1.2, y + Math.random() * 0.5, z + (Math.random() - 0.5) * 0.8);
      this.scene.add(m);
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 7 * (0.5 + strength);
      this.debris.push({
        m, vx: Math.cos(a) * sp, vy: 2 + Math.random() * 5, vRoad: vRoad + (Math.random() - 0.3) * 6,
        rx: (Math.random() - 0.5) * 20, ry: (Math.random() - 0.5) * 20, life: 0,
      });
    }
  }

  /** einzelne Teilchen für stehende Objekte (Pannenautos): Flamme (leuchtend) oder Rauch mit eigenen Werten */
  flame(p) { this.sparks.add({ ...p, kind: 'flame', age: p.age || 0 }); }
  puff(p) { this.smoke.add({ ...p, custom: true, age: p.age || 0 }); }

  /** Rauch aus dem Motorraum: folgt einem Objekt */
  smokeFrom(getPos, strength, { dur = Infinity, light = false } = {}) {
    this.emitters.push({ getPos, strength, t: 0, acc: 0, dur, light });
  }

  clear() {
    this.sparks.clear();
    this.smoke.clear();
    for (const d of this.debris) this.scene.remove(d.m);
    this.debris = [];
    this.emitters = [];
  }

  setScale(heightPx, fovDeg) {
    const k = heightPx / (2 * Math.tan((fovDeg * Math.PI) / 360));
    this.sparks.points.material.uniforms.scale.value = k;
    this.smoke.points.material.uniforms.scale.value = k;
  }

  update(dt, playerSpeed) {
    // Funken
    const S = this.sparks.list;
    for (let i = S.length - 1; i >= 0; i--) {
      const p = S[i];
      p.age += dt;
      if (p.age > p.life) { S.splice(i, 1); continue; }
      if (p.kind === 'flame') {
        // Flamme: steigt auf, wird kleiner und röter
        const k = p.age / p.life;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.z += (playerSpeed - p.vRoad) * dt;
        p.size = p.s0 * (1 - k * 0.65);
        p.alpha = Math.min(1, p.age * 12) * (1 - k);
        p.r = 1; p.g = 0.75 - k * 0.5; p.b = 0.25 - k * 0.2;
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.z += (playerSpeed - p.vRoad) * dt + p.vz * dt;
      if (p.y < 0.02) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.7; p.vRoad *= 0.9; }
      const k = 1 - p.age / p.life;
      p.alpha = k;
      p.g = 0.35 + 0.5 * k;
    }
    this.sparks.write();

    // Rauch erzeugen und bewegen
    this.emitters = this.emitters.filter((e) => e.t < e.dur);
    for (const e of this.emitters) {
      e.t += dt;
      e.acc += dt * (22 * e.strength) * Math.max(0.35, 1 - e.t / 9);
      const src = e.getPos();
      while (e.acc > 1 && src) {
        e.acc -= 1;
        this.smoke.add({
          x: src.x + (Math.random() - 0.5) * 0.6, y: src.y, z: src.z + (Math.random() - 0.5) * 0.6,
          vx: (Math.random() - 0.5) * 0.6, vy: 1.2 + Math.random() * 1.2, vRoad: src.vRoad,
          life: e.light ? 1.1 + Math.random() * 0.6 : 2.4 + Math.random() * 1.6, age: 0, size: 0.6, r: 0.25, g: 0.26, b: 0.27, alpha: 0.6,
          light: e.light,
        });
      }
    }
    const M = this.smoke.list;
    for (let i = M.length - 1; i >= 0; i--) {
      const p = M[i];
      p.age += dt;
      if (p.age > p.life) { M.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.z += (playerSpeed - p.vRoad) * dt;
      if (p.custom) {
        // Rauch von stehenden Objekten: Größe, Deckkraft und Farbe aus den eigenen Werten
        const q = p.age / p.life;
        p.vy *= Math.exp(-(p.drag || 0) * dt);
        p.size = p.s0 + q * p.grow;
        p.alpha = p.a0 * (1 - q) * Math.min(1, p.age * 3);
        const c = p.c0 + q * (p.c1 - p.c0);
        if (p.rgb) { p.r = p.rgb[0]; p.g = p.rgb[1]; p.b = p.rgb[2]; }      // farbiger Reifenqualm (Battle Pass)
        else { p.r = c; p.g = c; p.b = c + 0.02; }
        continue;
      }
      p.vy *= Math.exp(-0.4 * dt);
      const k = p.age / p.life;
      p.size = p.light ? 0.5 + k * 2.2 : 0.7 + k * 3.2;
      p.alpha = (p.light ? 0.38 : 0.7) * (1 - k) * Math.min(1, p.age * 4);
      const c = p.light ? 0.78 + k * 0.1 : 0.2 + k * 0.35;
      p.r = c; p.g = c; p.b = c + 0.02;
    }
    this.smoke.write();

    // Trümmer: fliegen, prallen auf, rutschen aus
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.life += dt;
      d.vy -= 14 * dt;
      d.m.position.x += d.vx * dt;
      d.m.position.y += d.vy * dt;
      d.m.position.z += (playerSpeed - d.vRoad) * dt;
      d.m.rotation.x += d.rx * dt; d.m.rotation.y += d.ry * dt;
      if (d.m.position.y < 0.03) {
        d.m.position.y = 0.03;
        d.vy = Math.abs(d.vy) * 0.25;
        d.vx *= 0.6; d.rx *= 0.5; d.ry *= 0.5;
        d.vRoad = Math.max(0, d.vRoad - 25 * dt);
        if (Math.abs(d.vy) < 0.4) { d.vy = 0; d.rx *= 0.8; d.ry *= 0.8; d.m.rotation.x = 0; }
      }
      if (d.m.position.z > 40 || d.life > 12) { this.scene.remove(d.m); this.debris.splice(i, 1); }
    }
  }
}
