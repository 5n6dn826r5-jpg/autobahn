// Verkehr: kommt in Reihen. Jede Reihe lässt mindestens eine Spur frei, und die freie Spur
// wandert höchstens eine Spur pro Reihe – so ist jeder Crash vermeidbar.
// Dazu: LKW (ab 1 km), Spurwechsler mit Blinker, Drängler, die dir absichtlich vor die Nase ziehen,
// Elefantenrennen (ab 4 km), Autos, die an Ausfahrten abfahren, und gesperrte Spuren an Baustellen.
// Jeder Spurwechsel wird vorher mit einer Wegsuche geprüft (wegDa): er beginnt nur, wenn du danach noch einen Weg
// bis hinter die letzte Reihe hast.
import { ROAD, TRAFFIC, KURVE, ohneKurve, SPURLAGE as SL, KONTROLLVERLUST as KV, kmh } from './config.js?v=20261230024402';
import { randomPlate } from './plates.js?v=20261230024402';
import { buildCar, recolor, buildTruck, recolorTruck, setBlinker, setHazard, setBrake, setPlate, TRAFFIC_COLORS, TRAFFIC_TYPES, TRAILER_COLORS, CAB_COLORS } from './cars.js?v=20261230024402';
import { repairCar } from './damage.js?v=20261230024402';
import { laneX } from './world.js?v=20261230024402';
import { rampX, DECEL_X, DECEL_START } from './features.js?v=20261230024402';
import { GhostSpawner, vfOf } from './ghost.js?v=20261230024402';
import { pickLook, setLook } from './npccars.js?v=20261230024402';

const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
let elephantId = 1;
// Raster für wegDa: 31 Querpositionen (Mitte deines Autos) als Bits, je Zeitschritt höchstens eine Zelle zur Seite
const RASTER = 31, RAND = 4.65, ZELLE = RAND * 2 / (RASTER - 1), SCHRITTE = 400, VOLL = 2 ** RASTER - 1;
const SPERRE = 3;               // m um die Mitte einer gesperrten Spur, die du wegen der Baken nicht nutzen kannst
const bits = (x0, x1) => {      // Zellen zwischen x0 und x1
  const a = Math.max(0, Math.ceil((x0 + RAND) / ZELLE)), b = Math.min(RASTER - 1, Math.floor((x1 + RAND) / ZELLE));
  return b < a ? 0 : (2 ** (b - a + 1) - 1) << a;
};
/** eigener Zufall je Auto (Zahl 0–1): im 1v1 und Zeitrennen lenken dadurch bei beiden dieselben Autos gleich */
const own = (d) => { d.s = (Math.imul(d.s, 1664525) + 1013904223) | 0; let t = d.s ^ (d.s >>> 15); t = Math.imul(t, 0x2c1b3c6d); t ^= t >>> 12; return (t >>> 0) / 4294967296; };
const between = (d, r) => r[0] + (r[1] - r[0]) * own(d);

export class Traffic {
  constructor(scene) {
    this.scene = scene;
    this.pool = new Map();
    this.cars = [];
    this.speed = kmh(TRAFFIC.speedKmh);
    this.startRel = 0;          // m/s, um die dein Auto beim Start schneller ist als der Verkehr (main.js): die ersten Reihen entstehen schon im Menü
    this.lastRowZ = -40;
    this.lastHalf = 2;
    this.prevLanes = new Set();
    this.laneLast = [null, null, null];
    this.streak = [0, 0, 0];
    this.safeLane = ROAD.lanes - 1;
    this.chgDist = 80;       // Meter bis zum nächsten spontanen Spurwechsel
    this.sabDist = 1000;     // Meter bis zum nächsten Drängler
    this.duVersuche = 0;     // so oft hintereinander wurde nur ein Wechsel in deine Spur versucht
    this.lastRowV = this.speed;   // Tempo der letzten Reihe
    this.convoy = null; this.convoyPause = 0;
    this.aheadNow = TRAFFIC.spawnAhead;
    this.viewZ = Infinity;   // alles hinter der Kamera (z größer) wird nicht gezeichnet und nicht animiert
    this.oncoming = false;   // Geisterfahrer: alles kommt dir entgegen
    this.ghost = new GhostSpawner(this);
    this.rnd = Math.random;     // Spawnen: im 1v1 gemeinsamer Zufall (gleicher Verkehr für beide)
    this.rnd2 = Math.random;    // Spurwechsel/Drängler: eigener Strom, damit das Spawnen gleich bleibt
    this.rnd3 = Math.random;    // Spurlage: eigener Strom, das Spawnen bleibt unverändert
    this.blockers = null;       // Rivalen (Rennen, Begegnung): () => [{ x, z, len, wid, v }] – Verkehr zieht nicht in sie hinein
    this.blk = null;
    this.lookN = 0; this.lookMem = {};      // Karosserievariante: zählt nur echte Verkehrsautos, im 1v1 bei beiden gleich
    for (const t of new Set(TRAFFIC_TYPES)) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const c = buildCar(t, pick(TRAFFIC_COLORS), { code: true });
        c.group.visible = false;
        scene.add(c.group);
        list.push(c);
      }
      this.pool.set(t, list);
    }
    const trucks = [];
    for (let i = 0; i < 6; i++) {
      const t = buildTruck(pick(TRAILER_COLORS), pick(CAB_COLORS));
      t.group.visible = false;
      scene.add(t.group);
      trucks.push(t);
    }
    this.pool.set('truck', trucks);
  }

  take(type) {
    const list = this.pool.get(type);
    let c = list.pop();
    if (!c) {
      c = type === 'truck' ? buildTruck(pick(TRAILER_COLORS), pick(CAB_COLORS)) : buildCar(type, pick(TRAFFIC_COLORS), { code: true });
      this.scene.add(c.group);
    }
    if (type === 'truck') recolorTruck(c, pick(TRAILER_COLORS), pick(CAB_COLORS));
    else recolor(c, pick(TRAFFIC_COLORS));
    c.group.visible = true;
    c.group.rotation.set(0, 0, 0);
    c.body.rotation.set(0, 0, 0);
    setBlinker(c, null, false);
    setBrake(c, false);
    setPlate(c, randomPlate());
    return c;
  }

  /** Karosserievariante (nur Optik) aus vorhandener Startinformation, ohne einen Zufallsstrom anzufassen. Nicht in take(): das nutzt auch die Kulisse */
  look(car, type, s = 0) { setLook(car, pickLook(this.lookMem, type, (s ^ Math.imul(++this.lookN, 0x9e3779b1)) | 0)); }

  release(e) {
    repairCar(e.car);                            // auch Event-Fahrzeuge und Schnellfahrer: sie werden wiederverwendet
    if (e.special) { e.car.group.visible = false; if (e.onRelease) e.onRelease(e); return; }   // Event-Fahrzeuge gehören dem Event
    setBrake(e.car, false);
    setBlinker(e.car, null, false);
    e.car.group.visible = false;
    this.pool.get(e.car.type).push(e.car);
  }

  clear() {
    for (const e of this.cars) this.release(e);
    this.cars.length = 0;
  }

  /** Modus wechseln: Verkehr leeren und neu anfangen */
  setOncoming(on, playerLane = ROAD.lanes - 1) {
    this.oncoming = !!on;
    this.reset(playerLane);
  }

  /**
   * Spurlage eines neuen Autos: Fahrertyp, Grundversatz b (m zur Spurmitte), aktueller Versatz o.
   * Richtet sich nur nach Spur- und Fahrzeugbreite, nie nach dem Spieler.
   */
  newLage(wid, progress = 0) {
    const d = { s: (this.rnd3() * 4294967296) | 0 };
    own(d);
    let x = own(d), i = 0;
    while (i < SL.typen.length - 1 && x >= SL.typen[i].p) { x -= SL.typen[i].p; i++; }
    const T = SL.typen[i], room = (ROAD.laneWidth - wid) / 2;
    d.typ = i; d.max = Math.max(0, room - SL.rand);
    d.amp = Math.min(between(d, T.amp), d.max / 2);
    const b = between(d, T.base) * room * lerp(SL.stufe[0], SL.stufe[1], Math.max(0, Math.min(1, progress)));
    d.b = (own(d) < 0.5 ? -1 : 1) * Math.min(b, d.max - d.amp);
    d.o = d.from = d.to = d.b;
    d.t = -between(d, T.pause);      // negativ: Pause bis zur nächsten Lenkkorrektur
    d.dur = 1;
    return d;
  }

  /** Lenkkorrektur: sanft zu wechselnden Zielen um den Grundversatz. Kurz vor der Begegnung hält jedes Auto seine Lage. */
  holdLane(e, dt, closing, plen) {
    const d = e.lage;
    if (!d) return 0;
    const lx = laneX(e.lane), T = SL.typen[d.typ];
    if (Math.abs(e.x - lx - d.o) > 0.001) {          // etwas anderes hat das Auto bewegt (Event, Ausweichen): von dort weiter
      const o = e.x - lx;
      if (Math.abs(o) > d.max + 0.1) return 0;
      d.o = d.from = d.to = o; d.t = -between(d, T.pause);
    }
    const tt = e.z > (e.len + plen) / 2 ? 9 : (-e.z - (e.len + plen) / 2) / Math.max(closing, 4);
    const k = Math.max(0, Math.min(1, (tt - SL.ruhe[0]) / (SL.ruhe[1] - SL.ruhe[0])));
    d.t += dt * k;
    if (d.t <= 0) return 0;
    if (d.from === d.to) { d.to = d.b + (own(d) * 2 - 1) * d.amp; d.dur = Math.max(between(d, T.move), Math.abs(d.to - d.from) / 0.07); }   // nie schneller als ~10 cm/s quer
    const q = Math.min(1, d.t / d.dur), x0 = e.x;
    d.o = lerp(d.from, d.to, smooth(q));
    e.x = lx + d.o;
    if (q >= 1) { d.from = d.o = d.to; d.t = -between(d, T.pause); }
    return (e.x - x0) / Math.max(dt, 1e-4);
  }

  /** Gegenverkehr: vorhandenes Auto aus dem Pool, um 180° gedreht, fährt auf dich zu */
  spawnOncoming(type, lane, z, speed, lage = null) {
    const car = this.take(type);
    this.look(car, type, lage ? lage.s : 0);
    car.group.rotation.y = Math.PI;
    const e = {
      car, lane, lage, x: laneX(lane) + (lage ? lage.o : 0), z, speed, dir: -1, rot: Math.PI,
      len: car.len, wid: car.wid, truck: type === 'truck', elephant: 0, changer: null, exiting: null, exitChecked: 0,
      spin: 0, vx: 0, yaw: 0, hit: false, sab: false,
      ov: false, passed: false, minGap: 99, right: false, luecke: false, drafting: false, draftDone: false,
    };
    car.group.position.set(e.x, 0, e.z);
    this.cars.push(e);
    return e;
  }

  /** Tutorial: ein Fahrzeug gezielt setzen (Spur, Abstand vor dir, Tempo m/s, optional Elefantenrennen-ID) */
  spawnAt(type, lane, z, { speed = this.speed, elephant = 0 } = {}) {
    const car = this.take(type);
    this.look(car, type);
    const e = {
      car, lane, x: laneX(lane), z, speed, len: car.len, wid: car.wid, truck: type === 'truck',
      elephant, changer: null, exiting: null, exitChecked: 0,
      spin: 0, vx: 0, yaw: 0, hit: false, sab: false,
      ov: false, passed: false, minGap: 99, right: false, luecke: false, drafting: false, draftDone: false,
    };
    car.group.position.set(e.x, 0, e.z);
    this.cars.push(e);
    return e;
  }

  /** Tutorial: Drängler – Auto zieht mit kurzem Blinken in die Spur „to“ */
  cutIn(e, to) {
    e.changer = { to, from: e.lane, state: 'blink', t: 0, blinkT: 0.5, moveT: 1.05, sab: true };
    e.sab = true;
  }

  reset(playerLane) {
    this.clear();
    this.lookN = 0; this.lookMem = {};
    if (this.oncoming) { this.ghost.reset(false); return; }
    this.safeLane = playerLane;
    this.lastRowZ = -40;
    this.lastHalf = 2;
    this.prevLanes = new Set();
    this.laneLast = [null, null, null];
    this.streak = [0, 0, 0];
    this.chgDist = 80; this.duVersuche = 0;
    this.sabDist = 900 + this.rnd() * 500;
    this.lastRowV = this.speed;
    this.convoy = null; this.convoyPause = 0;
    this.aheadNow = TRAFFIC.spawnAhead;
    const ctx = { progress: 0, closed: new Set(), allowTruck: false, allowElephant: false, allowChanger: false };
    let first = true;
    while (this.lastRowZ - this.lastHalf - 30 > -TRAFFIC.spawnAhead) {
      this.spawnNext(ctx, first);
      first = false;
    }
  }

  nextClear(progress, w = 0) {
    const g = lerp(lerp(TRAFFIC.gapStart, TRAFFIC.gapEnd, progress), KURVE.gapEnd, w);
    return g * (1 + this.rnd() * TRAFFIC.gapRandom) - 4.5;
  }

  /** Autotyp über denselben Zufall wie die Reihen: gleicher Startwert = gleiche Autos (Längen!) */
  pickType() { return TRAFFIC_TYPES[Math.floor(this.rnd() * TRAFFIC_TYPES.length)]; }

  /** Spuren, die für ein Auto in dieser Entfernung gesperrt sind: nur wenn du es erst an oder hinter der Baustelle einholst */
  closedAt(ctx, dAhead) {
    if (!ctx.zones || !ctx.zones.length) return ctx.closed;
    const set = new Set();
    const v = Math.max(1, ctx.playerSpeed || 1), rel = Math.max(1, (ctx.playerSpeed || 0) - this.speed);
    const meet = ctx.rP + v * (dAhead / rel);
    for (const zn of ctx.zones) {
      if (meet > zn.r0 - 80 && ctx.rP + dAhead < zn.r1 + 60) set.add(zn.lane);      // Baken schließen erst bei r1 + 40, dazu halbe Lkw-Länge
    }
    return set;
  }

  spawnNext(ctx0, keepSafe = false) {
    // gesperrte Spuren für diese Reihe (Baustelle erst, wenn du dort ankommst)
    const ctx = { ...ctx0, closed: this.closedAt(ctx0, -(this.lastRowZ - this.lastHalf - 12)) };
    const K = ctx.kurve || ohneKurve(), w = K.w;
    const prevSafe = this.safeLane;
    // Konvoi: LKW an LKW in einer Spur, die freie Spur wandert so lange nur daneben
    let cv = this.convoy;
    if (cv && (cv.left <= 0 || K.calm || ctx.closed.size || cv.lane === prevSafe)) { cv = this.convoy = null; this.convoyPause = KURVE.convoy.pause; }
    if (!cv && w > 0 && ctx.allowConvoy && !ctx.closed.size && prevSafe !== 2 && this.convoyPause-- <= 0 && this.rnd() < KURVE.convoy.chance * (0.5 + w)) {
      cv = this.convoy = { lane: 2, left: Math.round(lerp(KURVE.convoy.rows[0], KURVE.convoy.rows[1], w)), v: this.lastRowV };
    }
    const open = [];
    for (let l = 0; l < ROAD.lanes; l++) if (!ctx.closed.has(l)) open.push(l);
    // freie Spur: bleibt offen, wandert höchstens eine Spur
    if (ctx.closed.has(prevSafe)) {
      const target = open.reduce((b, l) => (Math.abs(l - prevSafe) < Math.abs(b - prevSafe) ? l : b), open[0]);
      this.safeLane = prevSafe + Math.sign(target - prevSafe);
    } else if (!keepSafe && this.rnd() < TRAFFIC.safeLaneShift * (1 - 0.35 * Math.min(1, ctx.progress))) {
      const dir = this.rnd() < 0.5 ? -1 : 1;
      let next = prevSafe + dir;
      if (next < 0 || next >= ROAD.lanes || ctx.closed.has(next)) next = prevSafe - dir;
      if (cv && next === cv.lane) next = prevSafe - dir;
      if (next >= 0 && next < ROAD.lanes && !ctx.closed.has(next)) this.safeLane = next;
    }
    const blocked = new Set([prevSafe, this.safeLane, ...ctx.closed]);
    const free = [];
    for (let l = 0; l < ROAD.lanes; l++) if (!blocked.has(l)) free.push(l);

    // Reihe zusammenstellen
    const vehicles = [];
    if (cv) {
      cv.left--;
      vehicles.push({ lane: cv.lane, type: 'truck' });
      const o = free.find((l) => l !== cv.lane);
      if (o !== undefined && this.rnd() < 0.55) vehicles.push({ lane: o, type: this.pickType() });
    } else if (free.length > 0 && this.rnd() >= TRAFFIC.emptyRow) {
      if (ctx.allowElephant && !K.calm && free.includes(1) && free.includes(2) && this.rnd() < lerp(KURVE.elephant[0], KURVE.elephant[1], w)) {
        const id = elephantId++;
        vehicles.push({ lane: 1, type: 'truck', elephant: id }, { lane: 2, type: 'truck', elephant: id });
      } else {
        // keine langen Kolonnen: gleiche Spuren wie in der Reihe davor seltener
        let p2 = K.calm ? 0 : lerp(lerp(TRAFFIC.twoCarsStart, TRAFFIC.twoCarsEnd, ctx.progress), KURVE.twoEnd, w);
        if (this.prevLanes.size >= 2 && free.every((l) => this.prevLanes.has(l))) p2 *= 0.35;
        if (free.some((l) => this.streak[l] >= 2)) p2 = 0;          // eine Spur war schon zweimal dran
        const two = free.length >= 2 && this.rnd() < p2;
        let lanes;
        if (two) lanes = free;
        else {
          const w = free.map((l) => (this.streak[l] >= 2 ? 0.05 : this.prevLanes.has(l) ? 0.3 : 1));
          let x = this.rnd() * w.reduce((a, b) => a + b, 0);
          let i = 0;
          while (i < free.length - 1 && x > w[i]) { x -= w[i]; i++; }
          lanes = [free[i]];
        }
        for (const lane of lanes) {
          const truck = ctx.allowTruck && lane >= 1 && this.rnd() < (lane === 2 ? 0.5 : 0.18);
          vehicles.push({ lane, type: truck ? 'truck' : this.pickType() });
        }
        // Spurwechsler: ein einzelnes Auto, das in die andere freie Spur wechselt
        const truckV = vehicles.length === 1 && vehicles[0].type === 'truck';
        if (ctx.allowChanger && !K.calm && vehicles.length === 1 && free.length >= 2 && this.rnd() < (truckV ? 0.1 : 0.85)) {
          vehicles[0].changeTo = free.find((l) => l !== vehicles[0].lane);
        } else if (ctx.allowChanger && !K.calm && vehicles.length === 1 && !truckV && prevSafe !== this.safeLane
          && Math.abs(prevSafe - vehicles[0].lane) === 1 && !ctx.closed.has(prevSafe) && this.rnd() < 0.35) {
          // in die eben noch freie Spur – die neue freie Spur bleibt frei
          vehicles[0].changeTo = prevSafe;
        }
      }
    }
    const half = vehicles.length ? Math.max(...vehicles.map((v) => (v.type === 'truck' ? 8.25 : 2.4))) : 2;
    let clear = this.nextClear(ctx.progress, w);
    // wechselt die freie Spur, braucht man genug Platz für einen Spurwechsel bei diesem Tempo
    const laneTime = K.calm ? KURVE.calmLaneTime : lerp(KURVE.laneTime[0], KURVE.laneTime[1], w);
    if (this.safeLane !== prevSafe || K.calm) clear = Math.max(clear, Math.max(ctx.rel || 0, ctx.planRel || 0, this.startRel, 12) * laneTime + (K.calm ? KURVE.laneExtra[0] : lerp(KURVE.laneExtra[0], KURVE.laneExtra[1], w)));
    // Tempounterschiede je Reihe: der Abstand wird so gesetzt, dass er stimmt, wenn du dort ankommst
    let rowV = this.speed;
    if (cv) rowV = cv.v;
    else if (K.base > 0) {
      const lim = kmh(KURVE.speedVar) * K.base;
      rowV = Math.max(this.speed - lim, Math.min(this.speed + lim, this.lastRowV + kmh(KURVE.speedStep) * (this.rnd() * 2 - 1)));
    }
    const relT = Math.max(ctx.rel, ctx.planRel || 0);
    if (rowV !== this.lastRowV && relT > 1) {
      const shift = (this.lastRowV - rowV) * Math.min(12, Math.max(0, -this.lastRowZ) / relT);
      clear = Math.max(4, clear + shift);
    }
    const z = this.lastRowZ - this.lastHalf - clear - half;
    // nach einem Kontrollverlust: Spur überspringen, solange dort ein davonziehendes altes Auto noch nicht vorbei ist
    const fast = this.cars.filter((o) => o.kvPull && !o.kvGone && o.dir !== -1 && !o.hit && o.z > z - 60);
    if (fast.length) {
      const busyLane = (l) => fast.some((o) => Math.abs(o.x - laneX(l)) < ROAD.laneWidth * 0.75);
      const drop = new Set(vehicles.filter((v) => busyLane(v.lane)).map((v) => v.elephant || v));
      for (let i = vehicles.length - 1; i >= 0; i--) if (drop.has(vehicles[i].elephant || vehicles[i])) vehicles.splice(i, 1);
    }
    for (const v of vehicles) {
      const car = this.take(v.type);
      // in derselben Spur genug Abstand zum letzten Fahrzeug, trotz Versatz
      let vz = z + (this.rnd() * 2 - 1) * (v.type === 'truck' ? 1 : TRAFFIC.jitter);
      const last = this.laneLast[v.lane];
      if (last) vz = Math.min(vz, last.z - last.half - car.len / 2 - 3.5);
      this.laneLast[v.lane] = { z: vz, half: car.len / 2, v: rowV };
      const lage = this.newLage(car.wid, ctx.progress);
      this.look(car, v.type, lage.s);
      const e = {
        car, lane: v.lane, lage, x: laneX(v.lane) + lage.o,
        z: vz,
        speed: rowV, len: car.len, wid: car.wid, truck: v.type === 'truck',
        elephant: v.elephant || 0,
        changer: v.changeTo !== undefined ? { to: v.changeTo, state: 'wait', t: 0, from: v.lane } : null,
        exiting: null, exitChecked: 0,
        spin: 0, vx: 0, yaw: 0, hit: false, sab: false,
        ov: false, passed: false, minGap: 99, right: false, luecke: false, drafting: false, draftDone: false,
      };
      car.group.position.set(e.x, 0, e.z);
      this.cars.push(e);
    }
    this.lastRowZ = z;
    this.lastRowV = rowV;
    this.lastHalf = half;
    this.prevLanes = new Set(vehicles.map((v) => v.lane));
    for (let l = 0; l < ROAD.lanes; l++) this.streak[l] = this.prevLanes.has(l) ? this.streak[l] + 1 : 0;
  }

  /** Spur wird wegen einer Baustelle gesperrt: Autos, die die Baustelle vor dir erreichen würden, verschwinden im Dunst */
  purgeLane(lane, distToZone, playerSpeed) {
    const rel = Math.max(1, playerSpeed - this.speed);
    const thr = distToZone * rel / Math.max(1, playerSpeed);
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const e = this.cars[i];
      if (e.changer && e.changer.to === lane && e.changer.state === 'wait') e.changer = null;
      if (e.lane === lane && -e.z > thr && !e.exiting) {
        this.release(e);
        this.cars.splice(i, 1);
      }
    }
  }

  /** Du bremst vor einer Sperrung: Autos in der gesperrten Spur wären jetzt vor dir dort und führen durch die Baken.
   *  Weit vorn verschwinden sie wie bei purgeLane, sichtbare fädeln sich rechtzeitig ein;
   *  wer keine Lücke findet, bremst, bis du an ihm vorbei bist. */
  raeumeSperrung(ctx, dt, ps) {
    for (const e of this.cars) if (e.haelt && !e.hit) e.speed = Math.max(10, e.speed - 6 * dt);
    if ((this.raeumT = (this.raeumT || 0) - dt) > 0) return;
    this.raeumT = 0.25;
    for (const zn of ctx.zones) {
      const D = zn.r0 - ctx.rP;
      if (D <= 0) continue;
      for (let i = this.cars.length - 1; i >= 0; i--) {
        const e = this.cars[i], rest = D + e.z - e.len / 2, c = e.changer;
        if (e.lane !== zn.lane || e.z > -25 || e.hit || e.special || e.schnell || e.dir === -1 || e.exiting || e.dodge) continue;
        if (rest < 0 || (c && (c.state === 'blink' || c.state === 'move' || c.state === 'back'))) continue;      // schon an der Sperrung vorbei
        if (rest / Math.max(1, e.speed) > -e.z / Math.max(0.5, ps - e.speed) + 0.5) continue;      // du bist vorher an ihm vorbei
        if (e.z < -250) { this.release(e); this.cars.splice(i, 1); continue; }
        if (rest > 340 || rest < 20 || e.kvBase !== undefined || this.nearFast(e.z)) continue;
        for (const to of [zn.lane + 1, zn.lane - 1]) {
          if (to < 0 || to >= ROAD.lanes || ctx.closed.has(to) || !this.laneFree(to, e.z, e.len, e, 4)) continue;
          const neu = { to, from: e.lane, state: 'blink', t: 0, blinkT: 0.6, moveT: e.truck ? 2.4 : 1.6 };
          if (!this.wegDa(ctx, this.wegKarte(ctx), e, neu)) continue;
          e.changer = neu; if (e.haelt) { e.haelt = false; setBrake(e.car, false); } break;
        }
        if (e.changer !== c || e.haelt || rest > 150) continue;
        e.haelt = true; e.vZ = undefined; setBrake(e.car, true);
      }
    }
  }

  /** Dein Tempo schwankt durch Bremsen und Durchziehen: Reihen treffen sich anders, als beim Erzeugen gerechnet. Bleibt gar kein
   *  Weg hindurch, wird ein Auto im Dunst entfernt; ein sichtbares wechselt die Spur oder fährt etwas schneller oder langsamer. */
  entschaerfe(ctx, dt) {
    if ((this.wegT = (this.wegT || 0) - dt) > 0) return;
    this.wegT = 0.2;
    if (ctx.playerSpeed - this.speed < 5) return;
    const W = this.wegKarte(ctx);
    if (W.offen || !W.start) return;
    const frei = (e, o) => { this.wegBelegen(W, e, o); return W.start & this.wegFrei(W); };
    const schuld = this.cars.filter((e) => e.z < -45 && !e.hit && !e.special && !e.schnell && e.dir !== -1 && !e.exiting && !e.dodge && e.kvBase === undefined && frei(e, null));
    const fern = schuld.find((e) => e.z < -250);
    if (fern) { this.release(fern); this.cars.splice(this.cars.indexOf(fern), 1); return; }
    for (const e of schuld.sort((a, b) => a.z - b.z)) {
      // Tempo gegenüber dem ursprünglichen, nie aufaddiert: 60 bis 112 km/h, also immer langsamer als du; update() fährt es weich an
      const v0 = e.v0 ?? e.speed, alt = e.vZ;
      if (!e.haelt) for (const dv of [4, -4, 8, -7]) {
        const v = Math.max(kmh(60), Math.min(kmh(112), v0 + dv));
        if (Math.abs(v - (alt ?? e.speed)) < 0.5 || !this.tempoFrei(e, v)) continue;
        e.vZ = v;
        if (frei(e, this.wegAuto(ctx, e, e.changer, [0, 0, 0]))) { e.v0 = v0; return; }
      }
      e.vZ = alt;
      if (e.changer && e.changer.state !== 'wait' && e.changer.state !== 'done') continue;
      for (const to of [e.lane - 1, e.lane + 1]) {
        if (to < 0 || to >= ROAD.lanes || ctx.closed.has(to) || !this.laneFree(to, e.z, e.len, e, 4)) continue;
        const neu = { to, from: e.lane, state: 'blink', t: 0, blinkT: 0.5, moveT: e.truck ? 2.4 : 1.6 };
        if (frei(e, this.wegAuto(ctx, e, neu, [0, 0, 0]))) { e.changer = neu; return; }
      }
    }
  }

  /** Führe e mit Tempo v in jemanden hinein, der gerade die Spur wechselt (oder umgekehrt)? Sonst regelt das der Abstand zum Vordermann */
  tempoFrei(e, v) {
    const wechselt = (o) => !!o.changer && (o.changer.state === 'blink' || o.changer.state === 'move' || o.changer.state === 'back');
    const spuren = (o) => (wechselt(o) ? [o.changer.from ?? o.lane, o.changer.to] : [o.lane]), we = wechselt(e), se = spuren(e);
    for (const o of this.cars) {
      if (o === e || o.dir === -1 || !(we || wechselt(o)) || !spuren(o).some((l) => se.includes(l))) continue;
      if (Math.abs(o.z - e.z) < (o.len + e.len) / 2 + 4 + this.zuNah(e, o, v)) return false;
    }
    return true;
  }

  /** Rivale in dieser Spur nahe z? (nur wenn Rivalen fahren) */
  blockedAt(lane, z, len, margin) {
    if (!this.blk) return false;
    const lx = laneX(lane);
    for (const b of this.blk) if (Math.abs(b.x - lx) < (b.wid + 1.9) / 2 + 0.2 && Math.abs(b.z - z) < (b.len + len) / 2 + margin) return true;
    return false;
  }

  /** schneller Rivale von hinten in dieser Spur, der in ~1,2 s neben e wäre */
  rivalComing(lane, e) {
    if (!this.blk) return false;
    const lx = laneX(lane);
    for (const b of this.blk) {
      if (Math.abs(b.x - lx) >= (b.wid + 1.9) / 2 + 0.2 || b.z <= e.z) continue;
      if (b.z - e.z < (b.len + e.len) / 2 + Math.max(3, (b.v - e.speed) * 1.2)) return true;
    }
    return false;
  }

  /** Meter, um die sich a und b noch näher kommen, bis du an ihnen vorbei bist (va: geplantes Tempo von a) */
  zuNah(a, b, va = a.vZ ?? a.speed) {
    const vb = b.vZ ?? b.speed, T = Math.max(3, Math.min(7, -a.z / Math.max(5, (this.psJetzt || 0) - this.speed)));
    return Math.max(0, a.z > b.z ? va - vb : vb - va) * T;
  }

  laneFree(lane, z, len, self, margin = 8) {
    if (this.blockedAt(lane, z, len, margin)) return false;
    for (const o of this.cars) {
      if (o === self) continue;
      const moving = o.changer && (o.changer.state === 'blink' || o.changer.state === 'move');
      // entschärfte Autos (entschaerfe) fahren nicht gleich schnell: Platz, bis du vorbei bist
      const extra = self && (self.v0 !== undefined || o.v0 !== undefined) ? this.zuNah(self, o) : 0;
      if ((o.lane === lane || (moving && o.changer.to === lane)) && Math.abs(o.z - z) < (o.len + len) / 2 + margin + extra) return false;
      // davonziehendes Auto nach einem Kontrollverlust: schneller als alle anderen, Spur dahinter freihalten
      if (o.kvPull && !o.kvGone && (o.lane === lane || Math.abs(o.x - laneX(lane)) < ROAD.laneWidth * 0.75) && o.z > z - 80) return false;
    }
    return true;
  }

  /** keine Fahrzeuge in dieser Spur zwischen zMin und zMax (z negativ = vor dir) */
  laneClear(lane, zMin, zMax, self) {
    if (this.blk) for (const b of this.blk) if (Math.abs(b.x - laneX(lane)) < (b.wid + 1.9) / 2 + 0.2 && b.z + b.len / 2 > zMin && b.z - b.len / 2 < zMax) return false;
    for (const o of this.cars) {
      if (o === self) continue;
      const moving = o.changer && (o.changer.state === 'blink' || o.changer.state === 'move');
      const inLane = o.lane === lane || (moving && (o.changer.to === lane || o.changer.from === lane))
        || Math.abs(o.x - laneX(lane)) < (o.wid / 2 + 1.9);
      if (inLane && o.z + o.len / 2 > zMin && o.z - o.len / 2 < zMax) return false;
    }
    return true;
  }

  /**
   * Wegsuche: kommst du von deiner Position bis hinter zEnd, ohne etwas zu treffen?
   * Raster aus 1,5-m-Schritten × 3 Spuren; ein Spurwechsel braucht so viele Meter, wie du in 0,42 s näher kommst.
   * override: Map Fahrzeug -> Spuren, die es nach dem geplanten Wechsel belegt.
   * Nur für Ereignisse (events.js), Spurwechsel prüft wegDa.
   */
  passable(ctx, rel, zEnd, override) {
    const dz = 1.5, L = ROAD.lanes;
    const n = Math.ceil(-zEnd / dz) + 1;
    if (n < 2) return true;
    const occ = new Uint8Array(n * L);
    const mark = (lane, zA, zB) => {
      if (lane < 0 || lane >= L) return;
      const a = Math.max(0, Math.floor(-zB / dz)), b = Math.min(n - 1, Math.ceil(-zA / dz));
      for (let i = a; i <= b; i++) occ[i * L + lane] = 1;
    };
    for (const e of this.cars) {
      const half = e.len / 2 + 2.7;          // halbe Länge + halbe Länge deines Autos + Luft
      // Autos fahren leicht verschieden schnell: Stelle, an der du sie wirklich erreichst
      const ez = e.z < 0 && e.dir !== -1 && e.speed !== this.speed && ctx.playerSpeed - e.speed > 1 ? e.z * rel / (ctx.playerSpeed - e.speed) : e.z;
      const zA = ez - half, zB = ez + half;
      if (zB < zEnd - 5 || zA > 3) continue;
      let lanes;
      if (override && override.has(e)) lanes = override.get(e);
      else if (e.changer && (e.changer.state === 'blink' || e.changer.state === 'move')) {
        // ist der Wechsel fertig, bevor du dort bist? dann nur noch die Zielspur
        const c = e.changer;
        const bt = c.blinkT || (e.truck ? 1.6 : 1.0), mt = c.moveT || (e.truck ? 3.8 : 2.2);
        const left = c.state === 'blink' ? (bt - c.t) + mt : mt - c.t;
        const arrive = e.z < 0 ? -e.z / Math.max(rel, 6) : 0;
        lanes = arrive > left + 0.5 ? [c.to] : [c.from, c.to];
      }
      else {
        lanes = [];
        for (let l = 0; l < L; l++) if (Math.abs(e.x - laneX(l)) < e.wid / 2 + ROAD.laneWidth / 2 - 0.2) lanes.push(l);
        if (e.exiting) lanes.push(L - 1);
      }
      for (const l of lanes) mark(l, zA, zB);
    }
    const zk = Math.max(0, rel) / Math.max(1, ctx.playerSpeed || 1);      // Sperren stehen: im selben Maßstab wie die Autos
    for (const zn of ctx.zones || []) mark(zn.lane, (ctx.rP - zn.r1) * zk - 12, (ctx.rP - zn.r0) * zk + 12);
    const k = Math.max(3, Math.ceil(Math.max(5, Math.max(rel, 6) * 0.5) / dz));
    const free = (i, l) => i >= n || occ[i * L + l] === 0;
    // freie Strecke ab jedem Feld (in Feldern), damit ein Spurwechsel in einem Schritt geprüft wird
    const run = new Uint16Array((n + 1) * L);
    for (let i = n - 1; i >= 0; i--) for (let l = 0; l < L; l++) run[i * L + l] = occ[i * L + l] ? 0 : run[(i + 1) * L + l] + 1;
    const runOk = (i, l) => (i + k >= n ? run[i * L + l] >= n - i : run[i * L + l] > k);
    const reach = new Uint8Array(n * L);
    const px = ctx.player ? ctx.player.x : 0;
    let any = false;
    for (let l = 0; l < L; l++) if (Math.abs(px - laneX(l)) < 2.6 || (l === L - 1 && px > laneX(L - 1))) { reach[l] = 1; any = true; }
    if (!any) reach[L - 1] = 1;
    for (let i = 0; i < n - 1; i++) {
      for (let l = 0; l < L; l++) {
        if (!reach[i * L + l]) continue;
        if (free(i + 1, l)) reach[(i + 1) * L + l] = 1;
        for (const d of [-1, 1]) {
          const l2 = l + d;
          if (l2 < 0 || l2 >= L) continue;
          if (runOk(i, l) && runOk(i, l2)) { const t = Math.min(n - 1, i + k); reach[t * L + l2] = 1; }
        }
      }
    }
    for (let l = 0; l < L; l++) if (reach[(n - 1) * L + l]) return true;
    return false;
  }

  /** Was e belegt, bis du vorbei bist: out = [erster Zeitschritt, letzter, Querpositionen]; c = laufender oder geplanter Spurwechsel */
  wegAuto(ctx, e, c, out) {
    const p = ctx.player, dt = this.wegDt, zu = ctx.playerSpeed - (e.vZ ?? vfOf(e)), hz = (e.len + p.len) * 0.46 + 0.3;
    out[1] = -1;
    if (e.hit || e.z > hz || zu <= 1) return out;
    const tm = -e.z / zu, th = hz / zu + 0.04;
    let x0 = e.x, x1 = e.x;
    if (e.exiting) x1 = DECEL_X;
    else if (c && (c.state === 'blink' || c.state === 'move' || c.state === 'back')) {
      const back = c.state === 'back', von = c.state === 'blink' ? e.x : c.x0 ?? laneX(c.from), nach = laneX(back ? c.from : c.to) + (e.lage ? e.lage.b : 0);
      const bt = c.state === 'blink' ? c.blinkT || (e.truck ? 1.6 : 1.0) : 0, mt = back ? 0.4 : c.moveT || (e.truck ? 3.8 : 2.2);
      // du fährst nicht genau gleich schnell weiter: alles belegen, was er in der Zeitspanne um das Treffen überstreicht
      const xIn = (s) => lerp(von, nach, smooth(Math.max(0, Math.min(1, (c.t + Math.max(0, s) - bt) / mt))));
      const xa = xIn((tm - th) * 0.85 - 0.15), xb = xIn((tm + th) * 1.1 + 0.15);
      x0 = Math.min(xa, xb); x1 = Math.max(xa, xb);
      if (c.sab && c.state === 'blink') { x0 = Math.min(von, nach); x1 = Math.max(von, nach); }          // Drängler täuschen auch mal an: beide Spuren
    }
    const hw = (e.wid + p.wid) * 0.43 + KURVE.weg.luft + (e.lage ? e.lage.amp : 0);      // samt Lenkkorrekturen der Spurlage
    out[0] = Math.max(0, Math.floor((tm - th) / dt)); out[1] = Math.ceil((tm + th) / dt); out[2] = bits(x0 - hw, x1 + hw);
    return out;
  }

  /** Karte für wegDa: alle Autos und Sperren von jetzt bis hinter die letzte Reihe */
  wegKarte(ctx) {
    const w = ctx.kurve ? ctx.kurve.w : 0, react = lerp(KURVE.weg.react[0], KURVE.weg.react[1], w);
    const v = Math.max(1, ctx.playerSpeed), dt = this.wegDt = ZELLE / lerp(KURVE.weg.quer[0], KURVE.weg.quer[1], w);
    const n = Math.max(2, Math.min(SCHRITTE, Math.ceil((this.lastHalf + 3 - this.lastRowZ) / Math.max(1, v - this.lastRowV) / dt)));
    const W = { n, r: Math.min(n - 1, Math.ceil(react / dt)), belegt: [], occ: new Int32Array(n) };
    for (const e of this.cars) { const o = this.wegAuto(ctx, e, e.changer, [0, 0, 0]); if (o[1] >= 0 && o[0] < n) W.belegt.push({ e, a: o[0], b: o[1], m: o[2] }); }
    for (const zn of ctx.zones || []) {
      const a = Math.floor((zn.r0 - 12 - ctx.rP) / v / dt), b = Math.ceil((zn.r1 + 45 - ctx.rP) / v / dt), x = laneX(zn.lane);
      if (b >= 0 && a < n) W.belegt.push({ e: null, a: Math.max(0, a), b, m: bits(x - SPERRE, x + SPERRE) });
    }
    // wo kannst du nach der Reaktionszeit sein, und von wo davon kommst du durch?
    const px = Math.max(-RAND, Math.min(RAND, ctx.player.x));
    this.wegBelegen(W, null);
    let q = bits(px - ZELLE * 0.6, px + ZELLE * 0.6) & ~W.occ[0];
    for (let i = 1; i <= W.r; i++) q = (q | (q << 1) | (q >>> 1)) & VOLL & ~W.occ[i];
    W.start = q;
    W.offen = q & this.wegFrei(W);
    return W;
  }

  wegBelegen(W, ohne, o = null) {
    const occ = W.occ.fill(0), n = W.n;
    for (const k of W.belegt) if (k.e !== ohne || !ohne) for (let i = k.a, b = Math.min(k.b, n - 1); i <= b; i++) occ[i] |= k.m;
    if (o) for (let i = o[0], b = Math.min(o[1], n - 1); i <= b; i++) occ[i] |= o[2];
  }

  /** Querpositionen nach der Reaktionszeit, von denen aus du hinter der letzten Reihe in der freien Spur ankommst */
  wegFrei(W) {
    const occ = W.occ, x = laneX(this.safeLane);
    let q = bits(x - 0.8, x + 0.8) & ~occ[W.n - 1];
    for (let i = W.n - 2; i >= W.r && q; i--) q = (q | (q << 1) | (q >>> 1)) & VOLL & ~occ[i];
    return q;
  }

  /**
   * Darf e den Spurwechsel c machen? Nur wenn er dir keinen Weg nimmt: Von überall, wo du nach der Reaktionszeit sein kannst
   * und bisher durchkamst, musst du auch danach bis hinter die letzte Reihe in die freie Spur kommen (nur dann gilt für
   * alle folgenden Reihen wieder, dass eine Spur offen bleibt). Echte Breiten, Luft und ruhiges Lenken: KURVE.weg.
   */
  wegDa(ctx, W, e, c) {
    if (!W.offen || ctx.playerSpeed - this.speed < 3) return false;
    this.wegBelegen(W, e, this.wegAuto(ctx, e, c, [0, 0, 0]));
    return (W.offen & ~this.wegFrei(W)) === 0;
  }

  /** Spurwechsel und Drängler planen (nach gefahrenen Metern) */
  planChanges(dt, ctx, rel) {
    const p = ctx.progress || 0;
    this.chgDist -= ctx.playerSpeed * dt;
    const K = ctx.kurve || ohneKurve();
    if (K.calm) { this.chgDist = Math.max(this.chgDist, 20); this.sabDist = Math.max(this.sabDist, 20); return; }     // Erholung: niemand zieht rüber
    if (this.chgDist <= 0) this.chgDist = this.trySpontaneous(ctx, rel) ? lerp(lerp(KURVE.change[0], 70, p), KURVE.change[1], K.w) * (0.6 + this.rnd2() * 0.8) : lerp(KURVE.changeRetry[0], KURVE.changeRetry[1], K.w);
    if (ctx.allowSabotage) {
      this.sabDist -= ctx.playerSpeed * dt;
      if (this.sabDist <= 0) this.sabDist = this.trySabotage(ctx, rel) ? lerp(lerp(1100, 520, p), KURVE.sab[1], K.w) * (0.6 + this.rnd2() * 0.8) : KURVE.sabRetry;
    }
  }

  /** ein Auto weiter vorn wechselt spontan in eine Nachbarspur */
  trySpontaneous(ctx, rel) {
    const r = Math.max(rel, 6);
    const blinkT = 0.9, moveT = r > 30 ? 1.6 : 2.0;
    const zNear = -(r * (blinkT + moveT + 0.35) + 15), zFar = -(this.aheadNow - 15);
    if (zNear < zFar) return false;
    const cands = this.cars.filter((e) => !e.hit && !e.special && e.kvBase === undefined && !e.exiting && !e.elephant && e.z < zNear && e.z > zFar && !this.nearFast(e.z)
      && (!e.changer || e.changer.state === 'done' || e.changer.state === 'wait') && Math.abs(e.x - laneX(e.lane)) < 0.8 && (!e.truck || this.rnd2() < 0.1));
    for (let i = cands.length - 1; i > 0; i--) { const j = (this.rnd2() * (i + 1)) | 0; [cands[i], cands[j]] = [cands[j], cands[i]]; }
    // später zielen die meisten Wechsel in deine Spur (weit genug voraus und nur, wenn du noch einen Weg hast)
    const P = ctx.player ? this.laneOf(ctx.player.x) : -1, toYou = P >= 0 && this.rnd2() < KURVE.toYou * (ctx.kurve ? ctx.kurve.w : 0);
    const paare = [];
    for (const e of cands) for (const d of this.rnd2() < 0.5 ? [-1, 1] : [1, -1]) paare.push([e, e.lane + d]);
    if (toYou) paare.sort((a, b) => (b[1] === P) - (a[1] === P));
    let W = null;
    for (const [e, to] of paare) {
      if (toYou && to !== P && ++this.duVersuche <= KURVE.toYouTry) return false;          // erst ein paar Mal nur deine Spur versuchen
      if (to < 0 || to >= ROAD.lanes || (e.truck && to === 0)) continue;
      if (this.closedAt(ctx, -e.z).has(to)) continue;
      if (!this.laneFree(to, e.z, e.len, e, 14)) continue;
      const c = { to, from: e.lane, state: 'blink', t: 0, blinkT: e.truck ? 1.5 : blinkT, moveT: e.truck ? 3.2 : moveT };
      if (!this.wegDa(ctx, W ||= this.wegKarte(ctx), e, c)) continue;
      e.changer = c;
      this.duVersuche = 0;
      return true;
    }
    return false;
  }

  /** Schnellfahrer unterwegs: vor ihm beginnt niemand einen Spurwechsel, er plant seinen Weg über mehrere Sekunden */
  nearFast(z) { const s = this.fast; return !!s && z < s.z + 12; }

  laneOf(x) { return Math.max(0, Math.min(ROAD.lanes - 1, Math.round(x / ROAD.laneWidth + (ROAD.lanes - 1) / 2))); }

  /** Drängler: ein Auto in der Nachbarspur zieht absichtlich knapp vor dir in deine Spur */
  trySabotage(ctx, rel) {
    const r = Math.max(rel, 6);
    if (r < 12 || !ctx.player) return false;
    const px = ctx.player.x;
    if (px > laneX(ROAD.lanes - 1) + 2.2) return false;              // auf dem Standstreifen nicht
    const P = this.laneOf(px);
    if (Math.abs(px - laneX(P)) > 1.2) return false;                   // du wechselst gerade
    const [tA, tB] = KURVE.sabWindow, zNear = -(r * tA + 14), zFar = -(r * tB + 26);
    const cands = this.cars.filter((e) => !e.hit && !e.special && e.kvBase === undefined && !e.truck && !e.exiting && !e.elephant && Math.abs(e.lane - P) === 1 && !this.nearFast(e.z)
      && e.z < zNear && e.z > zFar && (!e.changer || e.changer.state === 'done') && Math.abs(e.x - laneX(e.lane)) < 0.8);
    cands.sort(() => this.rnd2() - 0.5);
    cands.length = Math.min(cands.length, 3);
    let W = null;
    for (const e of cands) {
      if (this.closedAt(ctx, -e.z).has(P)) continue;
      if (!this.laneFree(P, e.z, e.len, e, 10)) continue;
      // deine Ausweichspur (seine alte) muss bis zu dir frei sein
      if (!this.laneClear(e.lane, e.z - e.len / 2 - 25, 6, e)) continue;
      const c = { to: P, from: e.lane, state: 'blink', t: 0, blinkT: 0.5, moveT: 1.05, sab: true };
      if (!this.wegDa(ctx, W ||= this.wegKarte(ctx), e, c)) continue;
      e.changer = c;
      e.sab = true;
      return true;
    }
    return false;
  }

  /**
   * ctx: { playerSpeed, progress, spawning, closed, allowTruck, allowElephant, allowChanger,
   *        features, rP, player, scoring }
   * Rückgabe: Liste von Ereignissen für die Punkte.
   */
  update(dt, ctx) {
    const ev = [];
    const ps = ctx.playerSpeed;
    this.blk = this.blockers ? this.blockers() : null;
    // Schnellfahrer (schnellfahrer.js): niemand zieht vor ihm raus, wenn er gleich da ist
    const sf = this.fast = this.cars.find((e) => e.schnell && !e.hit) || null;
    if (sf) this.blk = [...(this.blk || []), { x: sf.x, z: sf.z, len: sf.len, wid: sf.wid, v: sf.speed }];
    const rel = ps - this.speed;
    ctx.rel = rel;
    if (ctx.gebremst && ctx.zones && ctx.zones.length) this.raeumeSperrung(ctx, dt, ps);
    this.psJetzt = ps;
    if (ctx.planRel) this.entschaerfe(ctx, dt);
    for (const e of this.cars) if (e.vZ !== undefined) {
      if (e.hit || e.kvBase !== undefined || e.special) e.vZ = undefined;
      else e.speed += Math.max(-5 * dt, Math.min(5 * dt, e.vZ - e.speed));
    }
    this.lastRowZ += (ps - this.lastRowV) * dt;
    for (const l of this.laneLast) if (l) l.z += (ps - (l.v ?? this.speed)) * dt;
    // bei hohem Tempo weiter vorn erzeugen, damit die Reaktionszeit reicht
    this.aheadNow = Math.min(400, Math.max(TRAFFIC.spawnAhead, rel * 4.4));
    // Kontrollverlust: keine neuen Autos (sie erscheinen später wieder hinten im Dunst), keine Spurwechsel
    const kv = ctx.kv && ctx.kv.phase ? ctx.kv : null;
    const hold = kv && kv.hold;
    const kvR = kv && kv.react ? kv : null;      // Autos reagieren (Vorbereitung, Schleudern, freier Fahrraum, Unfall)
    if (this.oncoming) {
      this.ghost.pause = !!hold;
      if (ctx.spawning || ctx.idleSpawn) this.ghost.update(dt, ctx);
    } else {
      // gerade abgefangen: neuer Verkehr setzt nah vor dir ein (nicht erst weit vorn im Dunst), damit du sofort wieder ausweichen musst
      if (this.kvHeld && !hold && kv) {
        // Autos, die Platz gemacht haben, fahren sofort wieder normal (du holst sie ein) – sie sind der erste Verkehr
        let far = -(55 + ps * 0.55);
        this.laneLast = [null, null, null];
        for (const e of this.cars) {
          if (!e.kvPull || e.dir === -1 || e.hit || e.z >= 0) continue;
          e.speed = this.speed; e.kvPull = false; e.kvBrake = false;
          const l = Math.max(0, Math.min(ROAD.lanes - 1, Math.round(e.x / ROAD.laneWidth + (ROAD.lanes - 1) / 2)));
          if (!this.laneLast[l] || e.z < this.laneLast[l].z) this.laneLast[l] = { z: e.z, half: e.len / 2 };
          far = Math.min(far, e.z);
        }
        // neue Reihen direkt dahinter, nicht erst weit vorn
        if (this.lastRowZ < far) this.lastRowZ = far;
      }
      this.kvHeld = !!hold;
      if (hold) this.lastRowZ = Math.min(this.lastRowZ, -this.aheadNow + this.lastHalf + 29);
      else if (ctx.spawning) {
        while (this.lastRowZ - this.lastHalf - 30 > -this.aheadNow) {
          this.spawnNext(ctx);
        }
      }
      if (ctx.allowChanger && ctx.spawning && !hold) this.planChanges(dt, ctx, rel);
    }
    const p = ctx.player;
    this.plenKv = p ? p.len : 4.6;
    const pLane = p ? Math.max(0, Math.min(ROAD.lanes - 1, Math.round(p.x / ROAD.laneWidth + (ROAD.lanes - 1) / 2))) : -1;
    const plen = p.len, pwid = p.wid;
    // Kontrollverlust: Autos auf deiner Bahn weichen im letzten Moment in eine freie Nachbarspur aus
    if (ctx.dodge && p) {
      const LW = ROAD.laneWidth, xs = [laneX(0), laneX(1), laneX(2), laneX(2) + 3.3];
      const reach = Math.max(18, Math.abs(rel) * 1.4 + 12);
      for (const e of this.cars) {
        if (e.hit || e.dodge || e.exiting || e.special) continue;
        const near = e.dir === -1 ? (e.z < 4 && -e.z < (ps + e.speed) * 1.4 + 12) : (e.z < 5 && e.z > -reach);
        if (!near || Math.abs(e.x - p.x) > (pwid + e.wid) / 2 + 0.5) continue;
        const free = (x) => !this.cars.some((o) => o !== e && !o.hit && Math.abs(o.x - x) < 1.7 && Math.abs(o.z - e.z) < (o.len + e.len) / 2 + 5);
        const opts = xs.filter((x) => Math.abs(x - e.x) > 1 && Math.abs(x - e.x) < LW * 1.2 && Math.abs(x - p.x) > (pwid + e.wid) / 2 + 0.5);
        const pick = opts.filter(free).sort((a, b) => Math.abs(b - p.x) - Math.abs(a - p.x))[0] ?? opts.sort((a, b) => Math.abs(b - p.x) - Math.abs(a - p.x))[0];
        if (pick === undefined) continue;
        if (e.changer) e.changer.state = 'done';
        e.dodge = { x0: e.x, x1: pick, t: 0 };
        setBlinker(e.car, pick > e.x ? 'right' : 'left', true);
      }
    }

    for (let i = this.cars.length - 1; i >= 0; i--) {
      const e = this.cars[i];
      let vx = 0;
      const off = e.z - e.len / 2 > this.viewZ;
      if (e.hit) {
        e.speed = Math.max(0, e.speed - 8 * dt);
        e.x += e.vx * dt;
        e.vx *= Math.exp(-1.6 * dt);
        e.yaw += e.spin * dt;
        e.spin *= Math.exp(-1.4 * dt);
        e.car.group.rotation.y = (e.rot || 0) + e.yaw;
      } else if (e.dir === -1) {
        // Gegenverkehr: bleibt in seiner Spur; nach deinem Crash bremsen alle
        if (ctx.brake) e.speed = Math.max(0, e.speed - 8 * dt);
        // Kontrollverlust: wer schon an dir vorbei ist, bremst und schaltet den Warnblinker ein
        if (kvR || e.kvBase !== undefined) this.reactKv(e, kvR, dt, ps, off);
        if (!e.dodge) this.holdLane(e, dt, ps + e.speed, plen);
      } else {
        if (kvR || e.kvBase !== undefined) this.reactKv(e, kvR, dt, ps, off);
        // Spurwechsler
        const c = e.changer;
        if (c && kvR && (c.state === 'wait' || c.state === 'blink')) { c.state = 'done'; setBlinker(e.car, null, false); }
        if (c && c.state !== 'done') {
          c.t += dt;
          if (c.state === 'wait' && e.z > -200 && e.z < -40 && !this.nearFast(e.z)) {
            // Lücke abwarten: so lange es noch weit genug vor dir ist, immer wieder prüfen – und nur ziehen, wenn du danach noch
            // einen Weg hast
            if ((c.pruef = (c.pruef || 0) - dt) <= 0 && !this.closedAt(ctx, -e.z).has(c.to) && this.laneFree(c.to, e.z, e.len, e)) {
              c.pruef = 0.15;
              if (this.wegDa(ctx, this.wegKarte(ctx), e, { ...c, state: 'blink', t: 0 })) { c.state = 'blink'; c.t = 0; }
            }
          } else if (c.state === 'wait' && e.z >= -40) {
            c.state = 'done';
          } else if (c.state === 'blink') {
            const bt = c.blinkT || (e.truck ? 1.6 : 1.0);
            if (c.sab) {
              // Drängler: rückt schon beim Blinken an die Linie
              if (c.b0 === undefined) c.b0 = e.x;
              const line = laneX(c.from) + Math.sign(c.to - c.from) * Math.max(0.35, Math.sign(c.to - c.from) * (c.b0 - laneX(c.from)));
              const nx = lerp(c.b0, line, smooth(Math.min(1, c.t / bt)));
              vx = (nx - e.x) / Math.max(dt, 1e-4);
              e.x = nx;
            }
            if (c.t > bt && (this.blockedAt(c.to, e.z, e.len, 3) || this.rivalComing(c.to, e))) {
              // Rivale neben ihm in der Zielspur: weiterblinken und warten, nach 1,5 s aufgeben – nie in ihn hinein
              if (c.t > bt + 1.5) { c.state = 'done'; setBlinker(e.car, null, false); }
            } else if (c.t > bt) {
              // bist du schon in seine Spur ausgewichen, bleibt er manchmal einfach drin (antäuschen)
              if (c.sab && pLane === c.from && e.z < -(Math.max(rel, 6) * 1.1 + 12) && this.rnd2() < 0.6) { c.state = 'back'; c.t = 0; c.x0 = e.x; }
              else { c.state = 'move'; c.t = 0; c.x0 = e.x; }
            }
          } else if (c.state === 'move') {
            const k = Math.min(1, c.t / (c.moveT || (e.truck ? 3.8 : 2.2)));      // LKW ziehen langsam rüber
            const nx = lerp(c.x0 ?? laneX(c.from), laneX(c.to) + (e.lage ? e.lage.b : 0), smooth(k));
            vx = (nx - e.x) / Math.max(dt, 1e-4);
            e.x = nx;
            if (k >= 1) { c.state = 'done'; e.lane = c.to; }
          } else if (c.state === 'back') {
            const k = Math.min(1, c.t / 0.4);
            const nx = lerp(c.x0, laneX(c.from) + (e.lage ? e.lage.b : 0), smooth(k));
            vx = (nx - e.x) / Math.max(dt, 1e-4);
            e.x = nx;
            if (k >= 1) c.state = 'done';
          }
          const period = c.sab ? 0.4 : 0.66, on = c.sab ? 0.22 : 0.36;
          if (off) { /* nicht sichtbar: kein Blinken */ } else if (c.state === 'blink' || c.state === 'move') setBlinker(e.car, c.to < c.from ? 'left' : 'right', (c.t % period) < on);
          else setBlinker(e.car, null, false);
        }
        // Abfahren an Ausfahrten
        if (ctx.features && !e.truck && !e.special && !(e.changer && e.changer.state !== 'done' && e.changer.state !== 'wait') && e.lane === ROAD.lanes - 1) {
          const rCar = ctx.rP - e.z;
          if (!e.exiting) {
            const ex = ctx.features.exitAhead(rCar, 440);
            if (ex && e.exitChecked !== ex.rg && rCar > ex.rg - 430 && rCar < ex.rg - 330) {
              e.exitChecked = ex.rg;
              if (this.rnd2() < 0.4) { e.exiting = { exit: ex, state: 'blink', t: 0, x0: e.x }; e.changer = null; }
            }
          } else {
            const x = e.exiting;
            x.t += dt;
            const rg = x.exit.rg;
            if (x.state === 'blink' && x.t > 1.2 && rCar > rg - DECEL_START + 10) { x.state = 'move'; x.t = 0; }
            if (x.state === 'move') {
              const k = Math.min(1, x.t / 2.2);
              const nx = lerp(x.x0, DECEL_X, smooth(k));
              vx = (nx - e.x) / Math.max(dt, 1e-4);
              e.x = nx;
              if (k >= 1) x.state = 'ramp';
            } else if (x.state === 'ramp') {
              e.speed = Math.max(kmh(70), e.speed - 2.5 * dt);
              const nx = Math.max(DECEL_X, rampX(x.exit, rCar));
              vx = (nx - e.x) / Math.max(dt, 1e-4);
              e.x = nx;
            }
            if (!off) setBlinker(e.car, 'right', x.state !== 'ramp' && (x.t % 0.66) < 0.36);
          }
        }
        if (!e.exiting && !e.dodge && (!e.changer || e.changer.state === 'wait' || e.changer.state === 'done')) vx += this.holdLane(e, dt, rel, plen);
        const fwd = Math.max(e.speed, 5);
        e.yaw += (-Math.atan2(vx, fwd) * 0.9 - e.yaw) * (1 - Math.exp(-12 * dt));
        e.car.group.rotation.y = e.yaw;
      }
      if (e.dodge) {
        const d = e.dodge;
        d.t += dt;
        const k = Math.min(1, d.t / 0.5);
        e.x = lerp(d.x0, d.x1, smooth(k));
        if (k >= 1) { e.lane = Math.max(0, Math.min(ROAD.lanes - 1, Math.round(e.x / ROAD.laneWidth + (ROAD.lanes - 1) / 2))); e.dodge = null; setBlinker(e.car, null, false); }
      }
      // Folgeabstand: kein Auto fährt in seinen Vordermann (z. B. nach dem Platzmachen beim Kontrollverlust)
      if (!e.hit && !e.special && e.dir !== -1 && !(e.changer && e.changer.state === 'move')) {
        let lead = null, gap = 1e9;
        for (const o of this.cars) {
          if (o === e || o.hit || o.dir === -1 || o.z >= e.z || Math.abs(o.x - e.x) > 1.7) continue;
          const g = e.z - o.z - (e.len + o.len) / 2;
          if (g < gap) { gap = g; lead = o; }
        }
        // Rivale vor ihm (z. B. nach einem Crash): wie ein Vordermann behandeln und wenn möglich vorbeiziehen
        let blkLead = false;
        if (this.blk) for (const b of this.blk) {
          if (b.z >= e.z || Math.abs(b.x - e.x) > (b.wid + e.wid) / 2 + 0.1) continue;
          const g = e.z - b.z - (e.len + b.len) / 2;
          if (g < gap) { gap = g; lead = { speed: b.v }; blkLead = true; }
        }
        if (lead && e.speed > lead.speed && gap < 40) e.speed = Math.max(lead.speed, Math.min(e.speed, lead.speed + (e.speed - lead.speed) * Math.max(0, (gap - 6) / 34)));
        if (blkLead && gap < 30 && lead.speed < e.speed * 0.6 + 2 && (!e.changer || e.changer.state === 'done') && !e.exiting && !e.dodge && !this.nearFast(e.z)) {
          for (const d of [-1, 1]) {
            const to = e.lane + d;
            if (to < 0 || to >= ROAD.lanes || !this.laneFree(to, e.z, e.len, e, 10)) continue;
            e.changer = { to, from: e.lane, state: 'blink', t: 0, blinkT: 0.6, moveT: 1.4 };
            break;
          }
        }
      }
      e.z += (ps - vfOf(e)) * dt;
      e.car.group.position.set(e.x, 0, e.z);
      e.car.group.visible = e.z - e.len / 2 <= this.viewZ;

      // Überholen auswerten
      if (ctx.scoring && !e.hit) {
        const win = (e.len + plen) / 2;
        if (Math.abs(e.z) < win) {
          e.ov = true;
          const gap = Math.abs(e.x - p.x) - (e.wid + pwid) / 2;
          if (gap < e.minGap) e.minGap = gap;
          e.right = p.x > e.x;
          if (!e.luecke) {
            for (const f of this.cars) {
              if (f === e || f.hit || f.luecke) continue;
              if (Math.abs(f.z) < (f.len + plen) / 2 && (f.x - p.x) * (e.x - p.x) < 0
                && Math.abs(f.x - p.x) < 4.2 && Math.abs(e.x - p.x) < 4.2) {
                e.luecke = true;
                f.luecke = true;
                ev.push({ type: 'luecke' });
                break;
              }
            }
          }
        } else if (e.z >= win && e.ov && !e.passed) {
          e.passed = true;
          ev.push({ type: 'pass', e, minGap: e.minGap, right: e.right, truck: e.truck, elephant: e.elephant, sab: !!e.sab });
        }
        // Windschatten: dicht hinter einem LKW, dann ausscheren
        if (e.truck && !e.draftDone && e.dir !== -1) {
          const gapAhead = -e.z - (e.len + plen) / 2;
          const overlapX = Math.abs(e.x - p.x) < (e.wid + pwid) / 2;
          if (overlapX && gapAhead > 0 && gapAhead < 10) e.drafting = true;
          else if (e.drafting && !overlapX && gapAhead > -1) {
            e.draftDone = true;
            ev.push({ type: 'windschatten' });
          } else if (gapAhead > 12) e.drafting = false;
        }
      }

      if (e.z > TRAFFIC.despawnBehind || e.z < -TRAFFIC.spawnAhead - 200 || e.x > 48 || e.kvGone) {
        this.release(e);
        this.cars.splice(i, 1);
      }
    }
    return ev;
  }

  /**
   * Reaktion auf deinen Kontrollverlust (je Auto, leicht zeitversetzt):
   * vorn gibt Gas und vergrößert den Abstand, daneben und dahinter wird gebremst – Bremslicht und Warnblinker.
   * Danach (kv = null): Warnblinker zeitversetzt aus, sanft zurück aufs eigene Tempo.
   */
  reactKv(e, kv, dt, ps, off) {
    if (e.hit || e.exiting) return;
    const per = 1 / KV.hazardHz;
    if (kv) {
      if (e.kvBase === undefined) {
        e.kvBase = e.speed;
        e.kvT = 0; e.hazT = 0; e.kvOff = 0;
        e.kvDelay = KV.reactDelay[0] + Math.random() * (KV.reactDelay[1] - KV.reactDelay[0]) + Math.max(0, e.z) * KV.reactPerM;
      }
      e.kvT += dt;
      if (e.dir === -1) {
        // Gegenverkehr: nur wer schon vorbei ist, reagiert
        if (e.z > 0 && e.kvT > e.kvDelay) { e.speed = Math.max(e.kvBase * KV.brakeTo, e.speed - KV.brakeDecel * dt); e.kvBrake = true; e.kvHaz = true; }
      } else if (e.z < -(e.len / 2 + 3)) {
        // vorausfahrend: wer weit genug vorn ist, zieht davon und bleibt vorn; wer näher ist, fährt normal
        // weiter und wird noch vor dem Ereignis überholt – so leert sich der Raum vor dir ohne Auffälligkeiten
        if (e.kvPull === undefined) {
          const gap = -e.z - (e.len + this.plenKv) / 2;
          const closing = e.speed < ps ? (ps - e.speed) ** 2 / (2 * KV.aheadAccel) : 0;
          e.kvPull = gap - closing > KV.clearAhead + ps * KV.clearAheadPerMs + 10;
        }
        if (e.kvPull) e.speed = Math.min(Math.max(e.kvBase, ps + KV.pullAway), e.speed + KV.aheadAccel * dt);
        e.kvBrake = false;
      } else if (e.kvT > e.kvDelay) {
        // daneben und dahinter: deutlich bremsen, kurz danach Warnblinker
        const floor = kv.phase === 'fail' ? 0 : e.kvBase * KV.brakeTo;
        const before = e.speed;
        e.speed = Math.max(floor, e.speed - KV.brakeDecel * dt);
        // nie auf dich auffahren: Tempo so begrenzen, dass sie mit Abstand hinter dir stehen bleiben
        const room = e.z - (e.len + this.plenKv) / 2 - 8;
        const allowed = Math.max(0, ps) + Math.sqrt(2 * 7 * Math.max(0, room));
        if (e.z > 0 && e.speed > allowed) e.speed = Math.max(allowed, e.speed - 14 * dt);
        e.kvBrake = e.speed < before - 0.01 || (kv.phase === 'fail' && e.speed > 0.2);
        if (e.kvT > e.kvDelay + 0.25) e.kvHaz = true;
      } else if (e.z > 0 && kv.phase === 'fail') e.kvT = Math.max(e.kvT, e.kvDelay);
    } else {
      // Wiederaufbau: Warnblinker zeitversetzt aus, Tempo sanft zurück
      e.kvOff += dt;
      if (e.kvOffAt === undefined) e.kvOffAt = 0.4 + Math.random() * 2.2;
      if (e.kvOff > e.kvOffAt) e.kvHaz = false;
      if (e.kvPull && e.z < 0 && e.dir !== -1 && !e.hit) {
        // vor dir davongezogen: fährt weiter davon und verschwindet hinter der Erzeugungslinie im Dunst,
        // statt abzubremsen und auf die neu erzeugten Autos aufzufahren (und den Verkehr zu verdoppeln)
        e.speed = Math.max(e.speed, Math.min(ps + KV.pullAway, e.speed + KV.aheadAccel * dt));
        e.kvBrake = false;
        if (e.z < -((this.aheadNow || TRAFFIC.spawnAhead) + 30)) e.kvGone = true;
      } else {
      const d = e.kvBase - e.speed;
      e.kvBrake = d < -0.5 && e.dir !== -1 && e.z > 0;     // nur wer wirklich bremst, zeigt Bremslicht
      e.speed += Math.sign(d) * Math.min(Math.abs(d), (d > 0 ? 1.6 : 1.2) * dt);
      if (Math.abs(d) < 0.05 && !e.kvHaz) {
        setBrake(e.car, false); setHazard(e.car, false);
        delete e.kvBase; delete e.kvOffAt; delete e.kvPull; e.kvBrake = false; e.kvHazOn = undefined; e.kvBrakeOn = undefined;
        return;
      }
      }
    }
    if (off) return;           // hinter der Kamera: nichts umschalten
    if (e.kvBrake !== e.kvBrakeOn) { e.kvBrakeOn = e.kvBrake; setBrake(e.car, e.kvBrake); }
    if (e.kvHaz) {
      e.hazT += dt;
      const on = (e.hazT % per) < per * 0.55;
      if (on !== e.kvHazOn) { e.kvHazOn = on; setHazard(e.car, on); }
    } else if (e.kvHazOn) { e.kvHazOn = false; setHazard(e.car, false); }
  }

  /** Ist um dich herum genug Platz für den Kontrollverlust? (vorn mit Blick auf Autos, die noch beschleunigen) */
  kvClear(player, ps) {
    const plen = player.len;
    const ahead = KV.clearAhead + ps * KV.clearAheadPerMs;
    for (const e of this.cars) {
      const gap = Math.abs(e.z) - (e.len + plen) / 2;
      if (e.hit && gap < 150) return false;
      if (e.dir === -1) {
        if (e.z < 0 && -e.z < (ps + e.speed) * KV.ghostWindow) return false;
        if (e.z >= 0 && gap < KV.clearBehind) return false;
      } else if (e.z < 0) {
        // wer nicht davonzieht, muss erst überholt sein
        if (!e.kvPull) return false;
        const closing = e.speed < ps ? (ps - e.speed) ** 2 / (2 * KV.aheadAccel) : 0;
        if (gap - closing < ahead) return false;
      } else if (gap < KV.clearBehind) return false;
    }
    return true;
  }

  /** Zeit bis zum Aufprall auf das nächste Fahrzeug vor dir in einer Spur (s) */
  ttcInLane(lane, player, rel) {
    let best = Infinity;
    for (const e of this.cars) {
      if (e.hit || e.z > 0 || Math.abs(e.x - laneX(lane)) > 1.2) continue;
      const gap = -e.z - (e.len + player.len) / 2;
      if (gap < 0) continue;
      const cl = e.dir === -1 ? rel + this.speed + e.speed : rel;   // Gegenverkehr: Tempo addiert sich
      best = Math.min(best, gap / Math.max(1, cl));
    }
    return best;
  }

  collide(player) {
    for (const e of this.cars) {
      if (e.hit) continue;
      if (Math.abs(e.z) > (e.len + player.len) / 2 * 0.92) continue;
      if (Math.abs(e.x - player.x) < (e.wid + player.wid) / 2 * 0.86) return e;
    }
    return null;
  }

  /** Fahrzeug wird getroffen: Drehung und seitlicher Schub */
  knock(e, spin, vx) {
    e.hit = true;
    e.spin = spin * (e.truck ? 0.15 : 1);
    e.vx = vx * (e.truck ? 0.2 : 1);
    if (e.changer) e.changer.state = 'done';
    e.exiting = null;
    setBlinker(e.car, null, false);
  }

  extents(e) {
    const c = Math.abs(Math.cos(e.yaw)), s = Math.abs(Math.sin(e.yaw));
    return { hx: c * e.wid / 2 + s * e.len / 2, hz: s * e.wid / 2 + c * e.len / 2 };
  }
}
