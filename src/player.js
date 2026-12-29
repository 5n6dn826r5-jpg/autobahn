// Dein Auto: folgt dem Finger frei über alle Spuren und den Standstreifen.
// Es zieht nicht sprunghaft hinterher, sondern wie ein echtes Auto: gedämpft, mit begrenzter
// Quergeschwindigkeit, schräg in Fahrtrichtung und mit leichter Seitenneigung.
import { ROAD, STEER } from './config.js?v=20261229224714';
import { repairCar } from './damage.js?v=20261229224714';
import { buildCar, setBlinker, disposeCar } from './cars.js?v=20261229224714';
import { laneX, RAIL_INNER } from './world.js?v=20261229224714';
import { montiereRaeder, bremslicht, Bremswaechter, LENK } from './lenkung.js?v=20261229224714';

export class Player {
  constructor(scene) {
    this.car = buildCar('golf', 0x2b5fae); // Golf in Blau
    montiereRaeder(this.car);
    this.bremse = new Bremswaechter();
    scene.add(this.car.group);
    this.len = this.car.len;
    this.wid = this.car.wid;
    this.reset();
  }

  /** anderes Auto oder neue Optik: Auto neu bauen, apply(car) setzt Lack, Felgen, Kennzeichen */
  setCar(shape, apply) {
    const scene = this.car.group.parent;
    if (scene) scene.remove(this.car.group);
    repairCar(this.car); disposeCar(this.car);
    if (this.car.raeder) this.car.raeder.frei();
    this.car = buildCar(shape, 0x2b5fae);
    montiereRaeder(this.car);              // vor der Optik: Felgenfarbe, Schatten und Tieferlegung gelten für die beweglichen Räder
    this.bremse.reset(); this.licht = false;
    apply(this.car);
    if (scene) scene.add(this.car.group);
    this.len = this.car.len;
    this.wid = this.car.wid;
    this.car.group.position.set(this.x, 0, 0);
    this.car.group.rotation.y = this.yaw;
  }

  reset() {
    repairCar(this.car);
    this.x = laneX(ROAD.lanes - 1);        // rechte Spur
    this.targetX = this.x;
    this.vx = 0;
    this.ax = 0;
    this.yaw = 0;
    this.spin = 0;
    this.crashed = false;
    this.blinkT = 0;
    this.blinkHold = 0;
    this.blinkDir = 0;
    this.bremst = false;                   // du bremst gerade: Bremslicht sofort und auch am Mindesttempo
    this.nicken = false;                   // Bremsung oder Durchziehen danach: Auto nickt
    this.laengs = 0; this.vAlt = null;     // Längsbeschleunigung, geglättet (m/s²)
    this.licht = false;
    this.car.group.position.set(this.x, 0, 0);
    this.car.group.rotation.set(0, 0, 0);
    this.car.body.rotation.set(0, 0, 0);
    setBlinker(this.car, null, false);
    this.bremse.reset();
    bremslicht(this.car, false);
    if (this.car.raeder) this.car.raeder.gerade();
  }

  /** Räder und Bremslicht: soll = Lenkeinschlag −1 (rechts) … 1 (links), weg = gerollte Meter */
  fahrwerk(dt, speed, soll, weg, sofort = false) {
    const waechter = this.bremse.schritt(dt, speed, sofort), an = waechter || (this.bremst && !this.crashed);
    if (an || this.licht) bremslicht(this.car, an);
    this.licht = an;
    const r = this.car.raeder;
    if (r) { r.lenke(soll, dt); r.rolle(weg); }
  }

  /** Kontrollverlust: das Ereignis führt das Auto, die Vorderräder lenken gegen */
  schleudern(dt, speed) {
    const yaw = this.car.group.rotation.y;
    this.fahrwerk(dt, speed, -yaw / LENK.max, Math.max(0, Math.cos(yaw)) * speed * dt, true);
  }

  /** nächstgelegene Spur (0 = links) */
  get lane() {
    const l = Math.round(this.x / ROAD.laneWidth + (ROAD.lanes - 1) / 2);
    return Math.max(0, Math.min(ROAD.lanes - 1, l));
  }

  /** Finger bewegt: dx in Metern */
  drag(dx) {
    if (this.crashed) return;
    // bis an die Leitplanken – wer weiter zieht, fährt hinein
    this.targetX = Math.max(RAIL_INNER.left, Math.min(RAIL_INNER.right, this.targetX + dx));
  }

  /** Nase runter beim Bremsen, hoch beim Durchziehen (die Räder gleicht lenkung.js aus) */
  nicke(dt, speed) {
    const roh = this.vAlt === null ? 0 : Math.max(-40, Math.min(40, (speed - this.vAlt) / dt)), b = this.car.body.rotation;
    this.vAlt = speed;
    this.laengs += (roh - this.laengs) * (1 - Math.exp(-8 * dt));
    const soll = this.nicken && !this.crashed ? Math.max(-0.03, Math.min(0.028, this.laengs * 0.0022)) : 0;
    if (soll === 0 && b.x === 0) return;
    b.x += (soll - b.x) * (1 - Math.exp(-9 * dt));
    if (soll === 0 && Math.abs(b.x) < 1e-4) b.x = 0;
  }

  update(dt, speed) {
    this.nicke(dt, speed);
    if (this.crashed) {
      this.yaw += this.spin * dt;
      this.spin *= Math.exp(-1.6 * dt);
      this.x += this.vx * dt;
      this.vx *= Math.exp(-2.5 * dt);
      this.car.group.position.x = this.x;
      this.car.group.rotation.y = this.yaw;
      this.fahrwerk(dt, speed, 0, Math.max(0, Math.cos(this.yaw)) * speed * dt);      // quer rutschend rollen die Räder nicht
      return;
    }
    // gedämpft folgen, Quergeschwindigkeit und -beschleunigung begrenzt
    // Lenkwerte mit Tuning (Handling, Federung); ohne Tuning die Serienwerte aus config.js
    const T = this.tune || STEER;
    const k = T.stiffness;
    const c = 2 * Math.sqrt(k) * STEER.damping;
    let ax = k * (this.targetX - this.x) - c * this.vx;
    ax = Math.max(-T.maxLatAccel, Math.min(T.maxLatAccel, ax));
    this.vx = Math.max(-T.maxLatSpeed, Math.min(T.maxLatSpeed, this.vx + ax * dt));
    this.x += this.vx * dt;
    this.ax += (ax - this.ax) * (1 - Math.exp(-10 * dt));   // geglättet für die Neigung

    const fwd = Math.max(speed, 8);
    this.yaw = -Math.atan2(this.vx, fwd) * T.yawFactor;
    const roll = Math.max(-0.06, Math.min(0.06, this.ax * T.rollFactor));

    this.car.group.position.x = this.x;
    this.car.group.rotation.y = this.yaw;
    this.car.body.rotation.z = roll;
    this.fahrwerk(dt, speed, -(this.vx / LENK.vVoll + this.ax / LENK.aVoll), speed * dt);

    // Blinker, solange deutlich seitlich gefahren wird
    if (Math.abs(this.vx) > 2.2) {
      this.blinkDir = Math.sign(this.vx);
      this.blinkHold = 0.35;
    } else {
      this.blinkHold -= dt;
    }
    if (this.blinkHold > 0) {
      this.blinkT += dt;
      setBlinker(this.car, this.blinkDir < 0 ? 'left' : 'right', (this.blinkT % 0.66) < 0.36);
    } else if (this.blinkT !== 0) {
      this.blinkT = 0;
      setBlinker(this.car, null, false);
    }
  }

  /** -1 = linke Leitplanke berührt, +1 = rechte, 0 = frei */
  railContact() {
    const half = this.wid / 2 * 0.95 + (this.len / 2) * Math.abs(Math.sin(this.yaw)) * 0.6;
    if (this.x - half < RAIL_INNER.left) return -1;
    if (this.x + half > RAIL_INNER.right) return 1;
    return 0;
  }

  /** Crash beginnt: Drehung (rad/s) und seitliche Geschwindigkeit (m/s) */
  crash(spin, vx) {
    this.crashed = true;
    this.spin = spin;
    this.vx = vx;
    setBlinker(this.car, null, false);
    bremslicht(this.car, false);             // vor dem Blechschaden: gemerkt wird das normale Rücklicht
    this.bremse.an = false; this.licht = false; this.bremst = false;
  }

  /** halbe Ausdehnung in x und z (gedreht) */
  extents() {
    const c = Math.abs(Math.cos(this.yaw)), s = Math.abs(Math.sin(this.yaw));
    return { hx: c * this.wid / 2 + s * this.len / 2, hz: s * this.wid / 2 + c * this.len / 2 };
  }
}
