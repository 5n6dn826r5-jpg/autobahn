// Verkehr: kommt in Reihen. Jede Reihe lässt mindestens eine Spur frei,
// und die freie Spur wandert höchstens eine Spur pro Reihe – so ist jeder Crash vermeidbar.
import { ROAD, TRAFFIC, kmh } from './config.js?v=20261214164813';
import { buildCar, recolor, TRAFFIC_COLORS, TRAFFIC_TYPES } from './cars.js?v=20261214164813';
import { laneX } from './world.js?v=20261214164813';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;

export class Traffic {
  constructor(scene) {
    this.scene = scene;
    this.pool = new Map();     // Typ -> freie Autos
    this.cars = [];            // aktive Autos
    this.lastRowZ = -40;
    this.safeLane = ROAD.lanes - 1;
    this.speed = kmh(TRAFFIC.speedKmh);
    // Vorrat anlegen, damit beim Spielen nichts gebaut werden muss
    for (const t of new Set(TRAFFIC_TYPES)) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const c = buildCar(t, pick(TRAFFIC_COLORS));
        c.group.visible = false;
        scene.add(c.group);
        list.push(c);
      }
      this.pool.set(t, list);
    }
  }

  take(type) {
    const list = this.pool.get(type);
    let c = list.pop();
    if (!c) {
      c = buildCar(type, pick(TRAFFIC_COLORS));
      this.scene.add(c.group);
    }
    recolor(c, pick(TRAFFIC_COLORS));
    c.group.visible = true;
    c.group.rotation.set(0, 0, 0);
    c.body.rotation.set(0, 0, 0);
    return c;
  }

  release(entry) {
    entry.car.group.visible = false;
    this.pool.get(entry.car.type).push(entry.car);
  }

  clear() {
    for (const e of this.cars) this.release(e);
    this.cars.length = 0;
  }

  /** Neue Runde oder Leerlauf: Straße leeren und vorne Reihen verteilen. */
  reset(playerLane) {
    this.clear();
    this.safeLane = playerLane;
    this.lastRowZ = -55;
    // vorne schon etwas Verkehr – die eigene Spur bleibt anfangs frei
    let z = -55;
    let first = true;
    while (z > -TRAFFIC.spawnAhead) {
      this.spawnRow(z, 0, first);
      first = false;
      this.lastRowZ = z;
      z -= this.nextGap(0);
    }
  }

  nextGap(progress) {
    const g = lerp(TRAFFIC.gapStart, TRAFFIC.gapEnd, progress);
    return g * (1 + Math.random() * TRAFFIC.gapRandom);
  }

  spawnRow(z, progress, keepSafe = false) {
    // freie Spur ggf. um eine Spur verschieben
    const prevSafe = this.safeLane;
    if (!keepSafe && Math.random() < TRAFFIC.safeLaneShift) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      const next = prevSafe + dir;
      this.safeLane = next < 0 || next >= ROAD.lanes ? prevSafe - dir : next;
    }
    const blocked = new Set([prevSafe, this.safeLane]);
    const free = [];
    for (let l = 0; l < ROAD.lanes; l++) if (!blocked.has(l)) free.push(l);
    if (free.length === 0 || Math.random() < TRAFFIC.emptyRow) return;

    const two = free.length >= 2 && Math.random() < lerp(TRAFFIC.twoCarsStart, TRAFFIC.twoCarsEnd, progress);
    const lanes = two ? free : [pick(free)];
    for (const lane of lanes) {
      const car = this.take(pick(TRAFFIC_TYPES));
      const entry = {
        car,
        lane,
        x: laneX(lane),
        z: z + (Math.random() * 2 - 1) * TRAFFIC.jitter,
        speed: this.speed,
        spin: 0,
        vx: 0,
        hit: false,
      };
      car.group.position.set(entry.x, 0, entry.z);
      this.cars.push(entry);
    }
  }

  update(dt, playerSpeed, progress, spawning) {
    const rel = playerSpeed - this.speed;
    this.lastRowZ += rel * dt;
    if (spawning) {
      let gap = this.nextGap(progress);
      while (this.lastRowZ - gap > -TRAFFIC.spawnAhead) {
        this.lastRowZ -= gap;
        this.spawnRow(this.lastRowZ, progress);
        gap = this.nextGap(progress);
      }
    }
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const e = this.cars[i];
      if (e.hit) {
        // vom Crash weggeschoben
        e.speed = Math.max(0, e.speed - 9 * dt);
        e.x += e.vx * dt;
        e.vx *= Math.exp(-2 * dt);
        e.car.group.rotation.y += e.spin * dt;
        e.spin *= Math.exp(-1.5 * dt);
      }
      e.z += (playerSpeed - e.speed) * dt;
      e.car.group.position.set(e.x, 0, e.z);
      if (e.z > TRAFFIC.despawnBehind || e.z < -TRAFFIC.spawnAhead - 160) {
        this.release(e);
        this.cars.splice(i, 1);
      }
    }
  }

  /** Prüft, ob dein Auto ein anderes berührt. */
  collide(player) {
    const pz = 0;
    for (const e of this.cars) {
      if (e.hit) continue;
      const dz = Math.abs(e.z - pz);
      if (dz > (e.car.len + player.len) / 2 * 0.92) continue;
      const dx = Math.abs(e.x - player.x);
      // etwas Nachsicht an den Seiten, damit knappe Manöver fair bleiben
      if (dx < (e.car.wid + player.wid) / 2 * 0.86) return e;
    }
    return null;
  }

  knock(e, fromRight) {
    e.hit = true;
    e.spin = (fromRight ? -1 : 1) * (1.5 + Math.random() * 1.5);
    e.vx = (fromRight ? -1 : 1) * 2.5;
  }
}
