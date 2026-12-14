// Dein Auto: realistischer Spurwechsel als weiche S-Kurve (ruckfreie Bahn):
// sanft einlenken, schräg hinübergleiten, wieder gerade ausrichten.
// Ein neuer Wisch während des Wechsels plant die Bahn ab der aktuellen Bewegung neu –
// zwei Wische in dieselbe Richtung ergeben so einen doppelten Spurwechsel.
import { ROAD, STEER } from './config.js';
import { buildCar, setBlinker } from './cars.js';
import { laneX } from './world.js';

// Bahn mit minimalem Ruck von (x0, v0, a0) nach (x1, 0, 0) in der Zeit T
function planPath(x0, v0, a0, x1, T) {
  const d = x1 - x0;
  return {
    T,
    c: [
      x0,
      v0,
      a0 / 2,
      (20 * d - 12 * v0 * T - 3 * a0 * T * T) / (2 * T ** 3),
      (-30 * d + 16 * v0 * T + 3 * a0 * T * T) / (2 * T ** 4),
      (12 * d - 6 * v0 * T - a0 * T * T) / (2 * T ** 5),
    ],
    t: 0,
  };
}

function evalPath(p, t) {
  const c = p.c;
  const x = c[0] + t * (c[1] + t * (c[2] + t * (c[3] + t * (c[4] + t * c[5]))));
  const v = c[1] + t * (2 * c[2] + t * (3 * c[3] + t * (4 * c[4] + t * 5 * c[5])));
  const a = 2 * c[2] + t * (6 * c[3] + t * (12 * c[4] + t * 20 * c[5]));
  return [x, v, a];
}

export class Player {
  constructor(scene) {
    this.car = buildCar('golf', 0x2b5fae); // Golf in Blau
    scene.add(this.car.group);
    this.len = this.car.len;
    this.wid = this.car.wid;
    this.reset();
  }

  reset() {
    this.lane = ROAD.lanes - 1;            // rechte Spur
    this.pathX = laneX(this.lane);
    this.v = 0;
    this.a = 0;
    this.path = null;
    this.bump = 0;                          // Wackeln am Rand
    this.bumpV = 0;
    this.x = this.pathX;
    this.vx = 0;
    this.yaw = 0;
    this.spin = 0;
    this.crashed = false;
    this.blinkT = -1;
    this.changeDir = 0;
    this.car.group.position.set(this.x, 0, 0);
    this.car.group.rotation.set(0, 0, 0);
    this.car.body.rotation.set(0, 0, 0);
    setBlinker(this.car, null, false);
  }

  /** dir: -1 = links, +1 = rechts. Gibt zurück, ob die Spur gewechselt wird. */
  steer(dir) {
    if (this.crashed) return false;
    const next = this.lane + dir;
    if (next < 0 || next >= ROAD.lanes) {
      this.bumpV += dir * STEER.edgeBump;   // Rand: kurz anwackeln, Spur bleibt
      return false;
    }
    this.lane = next;
    this.changeDir = dir;
    this.blinkT = 0;
    const target = laneX(next);
    const dist = Math.abs(target - this.pathX);
    const T = STEER.baseTime + STEER.timePerMeter * dist;
    this.path = planPath(this.pathX, this.v, this.a, target, T);
    return true;
  }

  get changing() {
    return this.path !== null;
  }

  update(dt, speed) {
    if (this.crashed) {
      this.yaw += this.spin * dt;
      this.spin *= Math.exp(-1.6 * dt);
      this.x += this.vx * dt;
      this.vx *= Math.exp(-2.5 * dt);
      this.car.group.position.x = this.x;
      this.car.group.rotation.y = this.yaw;
      return;
    }

    if (this.path) {
      this.path.t = Math.min(this.path.t + dt, this.path.T);
      [this.pathX, this.v, this.a] = evalPath(this.path, this.path.t);
      if (this.path.t >= this.path.T) {
        this.pathX = laneX(this.lane);
        this.v = 0; this.a = 0;
        this.path = null;
      }
    }

    // Wackeln am Rand: unterdämpfte Feder
    const kb = 90, cb = 7;
    this.bumpV += (-kb * this.bump - cb * this.bumpV) * dt;
    this.bump += this.bumpV * dt;

    this.x = this.pathX + this.bump;
    this.vx = this.v + this.bumpV;

    // Schräglage aus der echten Bewegungsrichtung (seitlich / vorwärts)
    const fwd = Math.max(speed, 8);
    this.yaw = -Math.atan2(this.vx, fwd) * STEER.yawFactor;
    const roll = Math.max(-0.06, Math.min(0.06, this.a * STEER.rollFactor));

    this.car.group.position.x = this.x;
    this.car.group.rotation.y = this.yaw;
    this.car.body.rotation.z = roll;

    // Blinker: blinkt während des Wechsels (ca. 1,5 Hz)
    if (this.path) {
      this.blinkT += dt;
      setBlinker(this.car, this.changeDir < 0 ? 'left' : 'right', (this.blinkT % 0.66) < 0.36);
    } else if (this.blinkT !== -1) {
      setBlinker(this.car, null, false);
      this.blinkT = -1;
    }
  }

  crash(hitFromLeft) {
    this.crashed = true;
    this.spin = (hitFromLeft ? -1 : 1) * (4 + Math.random() * 2);
    this.vx = (hitFromLeft ? 1 : -1) * 3;
    setBlinker(this.car, null, false);
  }
}
