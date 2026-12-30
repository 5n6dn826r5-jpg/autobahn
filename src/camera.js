// Verfolgerkamera: schwebt hinter und über dem Auto, folgt seitlich gedämpft,
// wird bei hohem Tempo etwas weiter und wackelt beim Crash.
import * as THREE from 'three';
import { CAMERA } from './config.js?v=20261230015400';

export class ChaseCamera {
  constructor() {
    this.cam = new THREE.PerspectiveCamera(60, 1, 0.3, 600);
    this.x = 0;
    this.trauma = 0;
    this.fov = CAMERA.fovMin;
    this.t = 0;
    this.look = new THREE.Vector3();
    this.policeF = 0;
    this.tunnelK = 0; this.tunnelCeil = 7.8;
    this.policeTarget = 0;
    this.skidF = 0;          // Kontrollverlust: Kamera etwas weiter weg, höher, seitlich versetzt
    this.skidTarget = 0;
    this.skidSide = 1;
    this.zug = 0; this.zugZiel = 0;
    this.stable = false;     // Einstellung „Stabilisierte Kamera“: weniger Wackeln und Neigung
    this.calm = false;       // reduzierte Bewegung: kein Wackeln, Pendeln, Neigen, Schwenken, keine Kamerafahrt
    this.introT = 0; this.introD = 1;   // Kamerafahrt im Hauptmenü: von schräg hinten in die Fahrposition
  }
  intro(dur = 1.6) { this.introT = this.calm ? 0 : dur; this.introD = dur; }
  /** Anteil des Wackelns, der ankommt */
  get ruhe() { return this.calm ? 0 : this.stable ? 0.35 : 1; }
  stopIntro() { this.introT = 0; }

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

  /** Crash: Kamera schwenkt langsam um das Wrack nach vorne, damit man die Schäden sieht */
  updateCrash(dt, car, t) {
    this.t += dt;
    const k = this.calm ? (t < 0.9 ? 0 : 1) : Math.min(1, t / 2.4);        // ruhig: ein Schnitt statt Schwenk
    const e = k * k * (3 - 2 * k);
    const ang = e * 2.35;                       // 0 = hinten, ~135° = vorne rechts
    const dist = CAMERA.back + 0.4 - e * 1.2;
    const h = CAMERA.height - e * 2.2;
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const s2 = this.trauma * this.trauma * this.ruhe;
    const n = (f, o) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 2.3 + o * 1.7) * 0.4;
    const cx = car.x, cz = car.z || 0;
    this.cam.position.set(cx + Math.sin(ang) * dist + s2 * 0.8 * n(37, 0.3), h + s2 * 0.5 * n(41, 1.1), cz + Math.cos(ang) * dist);
    this.look.set(cx, 0.7, cz - 0.6 * (1 - e));
    this.cam.lookAt(this.look);
    this.fov += (CAMERA.fovMin - this.fov) * (1 - Math.exp(-2 * dt));
    this.cam.fov = this.fov;
    this.cam.updateProjectionMatrix();
    this.x = cx * CAMERA.followX;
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
    // Bremsen und Durchziehen (zugZiel = m/s², von außen): Bild zieht sich zusammen, dann schiebt es dich zurück; schnelle Autos stärker
    const zz = this.calm || !this.zugZiel ? 0 : (this.zugZiel < 0 ? Math.max(-1, this.zugZiel / 12) : Math.min(1, this.zugZiel / 25)) * (this.stable ? 0.5 : 1);
    this.zug += (zz - this.zug) * (1 - Math.exp(-4.5 * dt));
    if (zz === 0 && Math.abs(this.zug) < 1e-4) this.zug = 0;
    const zug = this.zug;
    this.cam.fov = Math.min(95, zug ? Math.max(base, this.fov + zug * (zug < 0 ? 2.5 : 3)) : this.fov);
    this.cam.updateProjectionMatrix();

    // bei Tempo etwas zurück und tiefer; bei Polizei hinter dir weiter zurück und höher
    this.policeF += (this.policeTarget - this.policeF) * (1 - Math.exp(-2.5 * dt));
    this.skidF += (this.skidTarget - this.skidF) * (1 - Math.exp(-2.4 * dt));
    const kf = this.skidF;
    const back = CAMERA.back + 1.0 * speedFrac + 4.5 * this.policeF + 2.6 * kf + zug * (zug < 0 ? 0.4 : 0.5);
    let height = CAMERA.height - 0.25 * speedFrac + 1.8 * this.policeF + 1.2 * kf;
    // im Tunnel nie über die Decke (tunnelK 0 draußen … 1 drinnen, wird von außen gesetzt)
    if (this.tunnelK > 0) height = Math.min(height, height + (this.tunnelCeil - height) * this.tunnelK);
    // dezente Bewegung: etwas zur Seite, langsames Pendeln
    const kx = kf * (this.skidSide * 1.5 + (this.calm ? 0 : Math.sin(this.t * 1.3) * 0.35));

    // Wackeln (trauma² für natürliches Abklingen)
    this.trauma = Math.max(0, this.trauma - dt * 1.4);
    const s = this.trauma * this.trauma * this.ruhe;
    const n = (f, o) => Math.sin(this.t * f + o) * 0.6 + Math.sin(this.t * f * 2.3 + o * 1.7) * 0.4;
    const sx = s * 0.9 * n(37, 0.3);
    const sy = s * 0.6 * n(41, 1.1);
    const kxs = kx * (this.stable ? 0.5 : 1);

    this.cam.position.set(this.x + sx + kxs, height + sy, back);
    this.look.set(this.x * 0.6 + kxs * 0.25, CAMERA.lookY - 0.3 * kf, -CAMERA.lookAhead * (1 - 0.35 * kf));
    if (this.introT > 0) {
      // Startbild: Kamera gleitet von schräg hinten oben in die bekannte Fahrposition (weich auslaufend)
      this.introT = Math.max(0, this.introT - dt);
      const k = 1 - this.introT / this.introD, e = 1 - (1 - k) ** 3, w = 1 - e;
      this.cam.position.x += 3.6 * w; this.cam.position.y += 1.6 * w; this.cam.position.z += 5.5 * w;
    }
    this.cam.lookAt(this.look);
    // leichte Neigung beim Spurwechsel (stabilisiert: keine Neigung)
    if (!this.stable && !this.calm) this.cam.rotation.z += (playerX * CAMERA.followX - this.x) * -0.012 + s * 0.04 * n(29, 2.0);
  }
}
