// HIGHWAY OVERDOSE – Verkehr auf der Gegenfahrbahn: reine Kulisse, in jedem Modus.
// Keine Kollision, keine Punkte, kein Einfluss auf Spielregeln oder 1v1 (nur Math.random, nie der Spiel-Zufall).
import { kmh } from './config.js?v=20261221214730';
import { oppLaneX } from './world.js?v=20261221214730';

const TYPES = ['sedan', 'golf', 'kombi', 'small', 'suv', 'sedan', 'golf', 'truck'];
const MAX = 9;              // höchstens so viele gleichzeitig (Leistung auf dem Handy)
const FAR = 330;            // tauchen im Dunst auf
const BEHIND = 40;

export class OppTraffic {
  constructor(traffic) {
    this.t = traffic;           // teilt sich den Fahrzeug-Pool mit dem echten Verkehr
    this.cars = [];
    this.next = 0;
    this.ghost = null;
  }

  clear() {
    for (const c of this.cars) { c.car.group.visible = false; this.t.pool.get(c.car.type).push(c.car); }
    this.cars = [];
  }

  /** dt: Spielzeit, ps: Spielertempo (m/s), ghost: Geisterfahrer-Modus (dann fahren sie in deine Richtung) */
  update(dt, ps, ghost) {
    if (ghost !== this.ghost) { this.clear(); this.ghost = ghost; this.next = 0; }
    const dir = ghost ? -1 : 1;                 // +1: kommen entgegen (z wächst)
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      c.z += (dir > 0 ? ps + c.v : ps - c.v) * dt;
      c.car.group.position.z = c.z;
      if (c.z > BEHIND || c.z < -FAR - 60) { c.car.group.visible = false; this.t.pool.get(c.car.type).push(c.car); this.cars.splice(i, 1); }
    }
    this.next -= dt;
    if (this.next > 0 || this.cars.length >= MAX) return;
    this.next = 0.7 + Math.random() * 1.8;
    const truck = Math.random() < 0.18;
    const lane = truck ? 2 : Math.floor(Math.random() * 3);
    const v = kmh(truck ? 80 + Math.random() * 8 : [125, 110, 95][lane] + Math.random() * 25);
    // Geisterfahrer: wer schneller ist als du, kommt von hinten
    const fromBehind = dir < 0 && v > ps;
    const z = fromBehind ? BEHIND - 5 : -FAR;
    if (this.cars.some((c) => c.lane === lane && Math.abs(c.z - z) < 30)) return;
    const car = this.t.take(truck ? 'truck' : TYPES[Math.floor(Math.random() * (TYPES.length - 1))]);
    car.group.position.set(oppLaneX(lane), 0, z);
    car.group.rotation.y = dir > 0 ? Math.PI : 0;
    this.cars.push({ car, lane, z, v });
  }
}
