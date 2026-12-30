// Geisterfahrer-Modus: Gegenverkehr auf deiner Fahrbahn.
// Es werden nur die vorhandenen Verkehrsautos aus dem Pool benutzt, um 180° gedreht.
//
// So entsteht der Verkehr:
// - Muster (einzeln, nebeneinander, versetzt, Slalom, Kolonne, LKW) kommen in eine Warteschlange,
//   jedes Auto mit dem gewünschten zeitlichen Abstand zur vorigen Begegnung.
// - Ein Auto taucht im Dunst auf (330–392 m) und wird so gesetzt, dass es genau in diesem Abstand bei dir ist.
// - Vorher prüft eine kleine Wegsuche über Zeit × Querposition, ob du mit vorsichtig angenommener
//   Reaktionszeit und Querbewegung noch durch alle Autos kommst, die dir bis dahin begegnen.
//   Geht das nicht, kommt das Auto in eine andere Spur oder fällt weg.
// - In derselben Spur holt ein schnelleres Auto nie ein langsameres ein, es gibt keine Spurwechsel.
import { ROAD, GHOST, kmh } from './config.js?v=20261230164407';
import { TRAFFIC_TYPES } from './cars.js?v=20261230164407';
import { laneX } from './world.js?v=20261230164407';

/** Geschwindigkeit in deiner Fahrtrichtung (Gegenverkehr negativ) */
export const vfOf = (e) => (e.dir === -1 ? -e.speed : e.speed);

const lerp = (a, b, t) => a + (b - a) * t;

// Wegsuche: feste Puffer, keine Speicheranforderungen pro Bild
const CELL = 0.25, DT = CELL / GHOST.latSpeed, MAX_CELLS = 64, MAX_STEPS = 260, MAX_OBS = 64;   // je Schritt höchstens eine Zelle quer
const reachA = new Uint8Array(MAX_CELLS), reachB = new Uint8Array(MAX_CELLS), blockedRow = new Uint8Array(MAX_CELLS);
const obsT0 = new Float32Array(MAX_OBS), obsT1 = new Float32Array(MAX_OBS), obsK0 = new Int16Array(MAX_OBS), obsK1 = new Int16Array(MAX_OBS);

/** alle Baustellen, auch die gerade hinter dir: ihre Baken am Ende stehen noch ein Stück vor dir */
const zonesOf = (ctx) => (ctx.features ? ctx.features.zones : ctx.zones || []);

/** Bakenlinie einer Baustelle an Streckenmeter r (x), null außerhalb */
function zoneEdge(zn, r) {
  const half = ROAD.lanes * ROAD.laneWidth / 2, right = zn.lane === 2;
  const outer = right ? half : -half;
  const line = laneX(zn.lane) + (right ? -1 : 1) * ROAD.laneWidth / 2 + (right ? 0.35 : -0.35);
  if (r < zn.r0 || r > zn.r1 + 40) return null;
  if (r < zn.r0 + 70) return outer + (line - outer) * ((r - zn.r0) / 70);
  if (r <= zn.r1) return line;
  return line + (outer - line) * ((r - zn.r1) / 40);
}

export class GhostSpawner {
  constructor(traffic) {
    this.tr = traffic;
    this.queue = [];
    this.pause = false;          // für Tests: nichts Neues erzeugen
    this.reset(false);
  }

  /** Zufall des Verkehrs: im 1v1 für beide derselbe Strom */
  rnd() { return (this.tr.rnd || Math.random)(); }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }

  reset(run) {
    this.queue.length = 0;
    this.t = 0;                  // Fahrzeit dieser Runde (bestimmt die Schwierigkeit)
    this.run = run;
    this.last = null;            // zuletzt gesetztes Auto
    this.carry = 0;              // Zeit von weggefallenen Autos, damit der Takt bleibt
    this.lastLane = -1;
    this.calmAt = GHOST.calmFrom + lerp(GHOST.calmEvery[0], GHOST.calmEvery[1], this.rnd()) * 0.4;
    this.stats = { spawned: 0, moved: 0, dropped: 0 };
  }

  /** Rundenstart: Schwierigkeit von vorn, die Autos aus dem Menü bleiben */
  startRun() {
    this.queue.length = 0;
    this.t = 0;
    this.run = true;
    this.carry = 0;
    this.calmAt = GHOST.calmFrom + lerp(GHOST.calmEvery[0], GHOST.calmEvery[1], this.rnd()) * 0.4;
    this.stats = { spawned: 0, moved: 0, dropped: 0 };
  }

  /** Schwierigkeit zur Fahrzeit t, fließend zwischen den Stützpunkten */
  level(t) {
    const c = GHOST.curve;
    let i = 0;
    while (i < c.length - 2 && t > c[i + 1][0]) i++;
    const a = c[i], b = c[i + 1];
    const k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    const v = (j) => lerp(a[j], b[j], k);
    return { gap: v(1), two: v(2), spread: v(3), truck: v(4), special: v(5) };
  }

  get calm() { return this.t >= this.calmAt && this.t < this.calmAt + GHOST.calmLen; }

  speedFor(lane, truck, spread) {
    if (truck) return kmh(GHOST.truckKmh + (this.rnd() * 2 - 1) * 4);
    return kmh(GHOST.laneKmh[lane] + (this.rnd() * 2 - 1) * spread / 2);
  }

  /** nächstes Muster in die Warteschlange */
  plan(ps = 40) {
    const L = this.level(this.t);
    const calm = this.calm;
    const rel = Math.max(GHOST.relClamp[0], Math.min(GHOST.relClamp[1], (ps + kmh(GHOST.laneKmh[1])) / GHOST.relRef));
    const gap = L.gap * rel * (calm ? GHOST.calmFactor : 1) * (0.7 + this.rnd() * 0.6);   // unregelmäßig, damit es verteilt wirkt
    const lanes = [0, 1, 2];
    const other = (l) => this.pick(lanes.filter((x) => x !== l));
    const single = () => {
      const w = lanes.map((l) => (l === this.lastLane ? 0.3 : 1));   // über alle Spuren verteilt
      let x = this.rnd() * w.reduce((s, v) => s + v, 0), l = 0;
      while (l < 2 && x > w[l]) { x -= w[l]; l++; }
      return l;
    };
    const car = (lane, o, truck = false) => ({ lane, o, truck, v: this.speedFor(lane, truck, L.spread) });
    const r = this.rnd();
    let items;
    if (calm) items = [car(single(), gap)];
    else if (r < L.truck) items = [car(this.rnd() < 0.7 ? 0 : 1, gap, true)];
    else if (r < L.truck + L.special) {
      const kind = this.rnd();
      if (L.special > 0.3 && this.rnd() < 0.34) {
        // Torfolge: zwei Spuren dicht, die Lücke rückt von Tor zu Tor eine Spur weiter
        let free = single();
        const n = 2 + (this.rnd() < L.special ? 1 : 0), k = Math.max(0, Math.min(1, (L.special - 0.3) / 0.28)), step = lerp(GHOST.gateStep[0], GHOST.gateStep[1], k);
        items = [];
        for (let g = 0; g < n; g++) {
          lanes.filter((l) => l !== free).forEach((l, i) => items.push(car(l, i ? 0.17 : g ? step - 0.17 : gap)));
          free = free === 1 ? (this.rnd() < 0.5 ? 0 : 2) : 1;
        }
      } else if (kind < 0.4) {
        // versetzt: zwei Spuren kurz nacheinander
        const a = single(), b = other(a);
        items = [car(a, gap), car(b, 0.28 + this.rnd() * 0.22)];
      } else if (kind < 0.75) {
        // Slalom: abwechselnd außen
        const s = this.rnd() < 0.5 ? 0 : 2;
        const step = Math.max(0.62, L.gap * 0.85);
        items = [car(s, gap), car(2 - s, step), car(s, step)];
        if (L.special > 0.3 && this.rnd() < 0.5) items.push(car(2 - s, step));
      } else {
        // Kolonne: mehrere in einer Spur
        const l = single(), v = this.speedFor(l, false, L.spread);
        items = [{ lane: l, o: gap, v, truck: false }, { lane: l, o: 0.42 + this.rnd() * 0.15, v, truck: false }];
        if (this.rnd() < 0.5) items.push({ lane: l, o: 0.42 + this.rnd() * 0.15, v, truck: false });
      }
    } else if (this.rnd() < L.two) {
      // zwei nebeneinander: eine Lücke
      const free = single();
      items = lanes.filter((l) => l !== free).map((l, i) => car(l, i === 0 ? gap : this.rnd() * 0.14));   // leicht versetzt statt in Reihe
    } else items = [car(single(), gap)];
    this.queue.push(...items);
  }

  /** Begegnungszeit (s) eines Autos bei Tempo ps */
  meetOf(e, ps) {
    if (!e || e.z >= 0 || !this.tr.cars.includes(e)) return 0;
    return -e.z / Math.max(1, ps - vfOf(e));
  }

  update(dt, ctx) {
    if (this.run) this.t += dt;
    // nach jeder Erholung die nächste planen (vorher gab es je Fahrt nur eine)
    if (this.t >= this.calmAt + GHOST.calmLen) this.calmAt += GHOST.calmLen + lerp(GHOST.calmEvery[0], GHOST.calmEvery[1], this.rnd());
    if (ctx.gebremst) this.auflaufen();
    if (this.pause) return;
    const ps = ctx.gebremst ? Math.max(ctx.playerSpeed, ctx.zielTempo || 0) : ctx.playerSpeed;      // du bremst: Abstände für dein altes Tempo, sonst steht beim Gasgeben eine Wand
    let guard = 0;
    while (guard++ < 6) {
      if (!this.queue.length) this.plan(ps);
      const it = this.queue[0];
      const T = this.meetOf(this.last, ps) + it.o + this.carry;
      let d = (ps + it.v) * T;
      if (d > GHOST.spawnMax) return;            // noch nicht dran
      d = Math.max(d, GHOST.spawnMin);
      this.queue.shift();
      const e = this.place(it, d, ctx);
      if (e) { this.last = e; this.carry = 0; this.lastLane = e.lane; } else this.carry += it.o;
    }
  }

  /** Auto setzen, wenn es fair ist – sonst andere Spur probieren oder weglassen */
  place(it, d, ctx) {
    const order = [it.lane, ...[0, 1, 2].filter((l) => l !== it.lane).sort(() => this.rnd() - 0.5)];
    const type = it.truck ? 'truck' : this.pick(TRAFFIC_TYPES);
    const len = it.truck ? 16.6 : 4.9, wid = it.truck ? 2.6 : 1.95;   // größtes Auto dieser Art
    for (let i = 0; i < order.length; i++) {
      // ein LKW bleibt in den beiden linken Spuren, eine Kolonne in ihrer Spur
      if (i > 0 && it.truck && order[i] === 2) continue;
      const lane = order[i];
      // nie durch eine Baustelle: gesperrte Spur, wenn die Baustelle zwischen dir und dem neuen Auto liegt
      if (zonesOf(ctx).some((zn) => zn.lane === lane && zn.r0 - 30 < ctx.rP + d && zn.r1 + 50 > ctx.rP - 40)) continue;
      const v = this.followSpeed(lane, d, i === 0 ? it.v : this.speedFor(lane, it.truck, this.level(this.t).spread), len, ctx.playerSpeed);
      if (v === null) continue;
      const lage = this.tr.newLage(wid, this.run ? this.t / 60 : 0);
      const cand = { x: laneX(lane) + lage.b, z: -d, len, wid: wid + 2 * lage.amp, speed: v, dir: -1 };   // samt Platz für Lenkkorrekturen
      if (!this.fair(ctx, cand)) continue;
      if (i > 0) this.stats.moved++;
      this.stats.spawned++;
      return this.tr.spawnOncoming(type, lane, -d, v, lage);
    }
    this.stats.dropped++;
    return null;
  }

  /** In derselben Spur holt kein Auto ein anderes ein, solange beide auf der Strecke sind (auch hinter dir nicht) */
  followSpeed(lane, d, v, len, ps) {
    let lo = 0, hi = v;
    const tail = 40;                              // bis das Auto hinter dir verschwunden ist
    for (const e of this.tr.cars) {
      if (e.hit || e.dir !== -1 || e.lane !== lane) continue;
      const dp = -e.z;
      const gap = Math.abs(d - dp) - (len + e.len) / 2;
      if (gap < 10) return null;
      if (dp < d) {
        // fährt vor dem neuen Auto (näher an dir): das neue darf es nicht einholen
        const tEnd = (dp + tail) / Math.max(1, ps + e.speed);
        hi = Math.min(hi, e.speed + (gap - 8) / tEnd);
      } else {
        // fährt hinter dem neuen Auto: es darf das neue nicht einholen
        const tEnd = (d + tail) / Math.max(1, ps + v);
        lo = Math.max(lo, e.speed - (gap - 8) / tEnd);
      }
    }
    const best = Math.max(lo, Math.min(hi, v));
    return lo > hi || best < kmh(60) ? null : best;
  }

  /** gibt es (mit dem neuen Auto) noch einen Weg? Erst von deiner Position aus, sonst ohne Startpunkt */
  fair(ctx, cand) {
    if (ctx.gebremst) {      // jedes Tempo zwischen jetzt und deinem alten muss einen Weg haben
      const a = ctx.playerSpeed, b = Math.max(a, ctx.zielTempo || 0);
      return [a, (a + b) / 2, b].every((v) => this.fairBei({ ...ctx, playerSpeed: v }, cand));
    }
    return this.fairBei(ctx, cand);
  }

  /** du bremst, die Autos sind länger auf der Strecke als geplant: in derselben Spur trotzdem keins ins andere */
  auflaufen() {
    const L = this.tr.cars.filter((e) => e.dir === -1 && !e.hit).sort((a, b) => b.z - a.z), vor = [];
    for (const e of L) {
      const v = vor[e.lane]; vor[e.lane] = e;
      if (v && e.speed > v.speed && v.z - e.z - (v.len + e.len) / 2 < 12) e.speed = v.speed;
    }
  }

  fairBei(ctx, cand) {
    if (this.path(ctx, cand, false)) return true;
    // schon ohne das neue Auto kein Weg von deiner Position (du stehst gerade selbst ungünstig):
    // dann nur verlangen, dass es überhaupt einen Weg gibt
    return !this.path(ctx, null, false) && this.path(ctx, cand, true);
  }

  path(ctx, cand, relaxed) {
    const p = ctx.player;
    const ps = ctx.playerSpeed + kmh(GHOST.extraKmh + GHOST.nitroKmh);
    const half = ROAD.lanes * ROAD.laneWidth / 2;
    const left = -half + p.wid / 2, right = half - p.wid / 2;
    const n = Math.min(MAX_CELLS, Math.floor((right - left) / CELL) + 1);
    const rad = Math.max(1, Math.floor(GHOST.latSpeed * DT / CELL + 1e-6));
    // Hindernisse als Zeitfenster und Zellbereich
    let m = 0, horizon = 0;
    const addObs = (x, z, len, wid, vf) => {
      if (m >= MAX_OBS) return;
      const cl = ps - vf;
      if (cl <= 0.5) return;
      const hz = (len + p.len) / 2 + GHOST.marginZ, hw = (wid + p.wid) / 2 + GHOST.marginX;
      const t0 = (-hz - z) / cl, t1 = (hz - z) / cl;
      if (t1 <= 0) return;
      obsT0[m] = Math.max(0, t0); obsT1[m] = t1;
      obsK0[m] = Math.max(0, Math.ceil((x - hw - left) / CELL));
      obsK1[m] = Math.min(n - 1, Math.floor((x + hw - left) / CELL));
      if (obsK0[m] > obsK1[m]) return;
      horizon = Math.max(horizon, t1);
      m++;
    };
    for (const e of this.tr.cars) if (!e.hit && e.z < 40) addObs(e.lage && !e.dodge ? laneX(e.lane) + e.lage.b : e.x, e.z, e.len, e.wid + (e.lage ? 2 * e.lage.amp : 0), vfOf(e));
    if (cand) addObs(cand.x, cand.z, cand.len, cand.wid, -cand.speed);
    const steps = Math.min(MAX_STEPS, Math.ceil(horizon / DT) + 2);
    // Baustellen: gesperrte Spur ist auf ihrer Länge zu
    const zones = zonesOf(ctx);

    let cur = reachA, nxt = reachB;
    cur.fill(0, 0, n);
    const reactSteps = relaxed ? 0 : Math.ceil(GHOST.react / DT);
    const blockAt = (s) => {
      blockedRow.fill(0, 0, n);
      const t = s * DT;
      for (let i = 0; i < m; i++) if (obsT0[i] <= t + DT / 2 && obsT1[i] >= t - DT / 2) for (let k = obsK0[i]; k <= obsK1[i]; k++) blockedRow[k] = 1;
      if (zones.length) {
        const r = ctx.rP + ps * t;
        // gesperrte Spur als geschlossene Fläche hinter der Bakenlinie (wie in Features gebaut: 70 m Verschwenkung,
        // Linie 0,35 m in der Spur, 40 m zurück) – zwischen den einzelnen Baken schlüpft niemand durch
        const hl = p.len / 2 + 0.5, hw = p.wid / 2 + 0.35;
        for (const zn of zones) {
          if (r < zn.r0 - hl - 8 || r > zn.r1 + 40 + hl) continue;
          const right = zn.lane === 2;
          // engste Stelle der Linie im Bereich deines Autos (r ± hl); Absperrtafel 6 m vor der Sperrung
          let edge = right ? Infinity : -Infinity;
          for (const rr of [r - hl, r, r + hl]) {
            const e = zoneEdge(zn, rr);
            if (e !== null) edge = right ? Math.min(edge, e) : Math.max(edge, e);
          }
          if (r + hl > zn.r0 - 7 && r - hl < zn.r0) edge = right ? Math.min(edge, laneX(zn.lane) - 1.3) : Math.max(edge, laneX(zn.lane) + 1.3);
          if (!Number.isFinite(edge)) continue;
          for (let k = 0; k < n; k++) {
            const x = left + k * CELL;
            if (right ? x + hw > edge : x - hw < edge) blockedRow[k] = 1;
          }
        }
      }
    };
    blockAt(0);
    if (relaxed) {
      for (let k = 0; k < n; k++) cur[k] = blockedRow[k] ? 0 : 1;
    } else {
      const k0 = Math.max(0, Math.min(n - 1, Math.round((p.x - left) / CELL)));
      if (blockedRow[k0]) return false;
      cur[k0] = 1;
    }
    for (let s = 1; s <= steps; s++) {
      blockAt(s);
      let any = false;
      if (s <= reactSteps) {
        for (let k = 0; k < n; k++) { nxt[k] = cur[k] && !blockedRow[k] ? 1 : 0; any = any || nxt[k] === 1; }
      } else {
        for (let k = 0; k < n; k++) {
          let v = 0;
          if (!blockedRow[k]) for (let j = Math.max(0, k - rad), e = Math.min(n - 1, k + rad); j <= e; j++) if (cur[j]) { v = 1; break; }
          nxt[k] = v; any = any || v === 1;
        }
      }
      if (!any) return false;
      const tmp = cur; cur = nxt; nxt = tmp;
    }
    return true;
  }
}
