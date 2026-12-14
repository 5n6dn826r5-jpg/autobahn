// Reifenspuren auf dem Asphalt (doppelter Spurwechsel, Slalom). Liegen fest auf der Straße und ziehen nach hinten weg.
import * as THREE from 'three';

const MAX = 360;

export class Skidmarks {
  constructor(scene) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0c0d0f, transparent: true, opacity: 0.5, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.segs = [];          // { r, x, len, yaw }
    this.head = 0;
    this.last = [null, null];
    this.t = 0;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.s = new THREE.Vector3();
    this.p = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
  }

  /** Spuren für die nächsten `sec` Sekunden zeichnen */
  start(sec) { this.t = Math.max(this.t, sec); }

  clear() { this.segs.length = 0; this.head = 0; this.mesh.count = 0; this.last = [null, null]; this.t = 0; }

  update(dt, player, rP) {
    if (this.t > 0) {
      this.t -= dt;
      const c = Math.cos(player.yaw), s = Math.sin(player.yaw);
      const lz = player.len / 2 - 0.85;
      for (let w = 0; w < 2; w++) {
        const lx = w ? 0.78 : -0.78;
        const x = player.x + lx * c + lz * s;
        const z = -lx * s + lz * c;
        const r = rP - z;                         // Straßenmeter dieser Stelle
        const prev = this.last[w];
        if (prev) {
          const dr = r - prev.r, dx = x - prev.x;
          const len = Math.hypot(dr, dx);
          if (len > 0.25) {
            this.push({ r: (r + prev.r) / 2, x: (x + prev.x) / 2, len: len + 0.05, yaw: Math.atan2(dx, dr) });
            this.last[w] = { r, x };
          }
        } else this.last[w] = { r, x };
      }
      if (this.t <= 0) this.last = [null, null];
    }
    // Lage aller Stücke relativ zum Auto
    let n = 0;
    for (const g of this.segs) {
      const z = rP - g.r;
      if (z > 40) continue;
      this.q.setFromAxisAngle(this.up, -g.yaw);
      this.p.set(g.x, 0.016, z);
      this.s.set(0.2, 1, g.len);
      this.m.compose(this.p, this.q, this.s);
      this.mesh.setMatrixAt(n++, this.m);
    }
    this.mesh.count = n;
    if (n) this.mesh.instanceMatrix.needsUpdate = true;
  }

  push(seg) {
    if (this.segs.length < MAX) this.segs.push(seg);
    else { this.segs[this.head] = seg; this.head = (this.head + 1) % MAX; }
  }
}
