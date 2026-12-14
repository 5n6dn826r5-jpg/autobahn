// Verfolgerkamera: schwebt hinter und über dem Auto, folgt seitlich gedämpft,
// wird bei hohem Tempo etwas weiter und wackelt beim Crash.
import * as THREE from 'three';
import { CAMERA } from './config.js?v=20261214164813';

export class ChaseCamera {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.3, 600);
    this.x = 0;
    this.trauma = 0;
    this.fov = CAMERA.fovMin;
    this.t = 0;
    this.look = new THREE.Vector3();
  }

  resize(aspect) {
    this.aspect = aspect;
    this.cam.aspect = aspect;
    this.cam.updateProjectionMatrix();
  }

  shake(amount) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  snap(playerX) {
    this.x = playerX * CAMERA.followX;
  }

  update(dt, playerX, speedFrac) {
    this.t += dt;
    // seitlich gedämpft folgen (unabhängig von der Bildrate)
    const tx = playerX * CAMERA.followX;
    this.x += (tx - this.x) * (1 - Math.exp(-CAMERA.followRate * dt));

    // Sichtfeld: im Hochformat so breit, dass alle 3 Spuren auf Höhe des Autos sichtbar sind
    const dist = Math.hypot(CAMERA.back, CAMERA.height);
    const needHalfH = Math.atan(CAMERA.minHalfWidth / dist);
    const needV = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(needHalfH) / this.aspect));
    const base = Math.max(CAMERA.fovMin, needV);
    const want = base + (CAMERA.fovMax - CAMERA.fovMin) * speedFrac;
    this.fov += (want - this.fov) * (1 - Math.exp(-2 * dt));
    this.cam.fov = Math.min(95, this.fov);
    this.cam.updateProjectionMatrix();

    // bei Tempo etwas zurück und tiefer
    const back = CAMERA.back + 1.0 * speedFrac;
    const height = CAMERA.height - 0.25 * speedFrac;

    // Wackeln (trauma² für natürliches Abklingen)
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const s = this.trauma * this.trauma;
    const n = (f, o) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 2.3 + o * 1.7) * 0.4;
    const sx = s * 0.9 * n(37, 0.3);
    const sy = s * 0.6 * n(41, 1.1);

    this.cam.position.set(this.x + sx, height + sy, back);
    this.look.set(this.x * 0.6, CAMERA.lookY, -CAMERA.lookAhead);
    this.cam.lookAt(this.look);
    // leichte Neigung beim Spurwechsel
    this.cam.rotation.z += (playerX * CAMERA.followX - this.x) * -0.012 + s * 0.04 * n(29, 2.0);
  }
}
