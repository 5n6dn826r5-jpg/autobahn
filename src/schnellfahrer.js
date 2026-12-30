// Schnellfahrer (Klassisch): Ab und zu gibt weit vor dir ein Auto Gas, lässt dich auf 15–30 m herankommen, fährt dort
// ein paar Sekunden kaum langsamer als du, schlängelt sich dabei selbst durch den Verkehr und zieht dann davon.
// Damit gibt es eine echte Quelle für den Windschattenschub (draft.js): Der normale Verkehr ist dafür immer zu langsam.
// Er plant seinen Weg voraus und wechselt früh, blinkt beim Spurwechsel, nutzt zur Not kurz den Standstreifen (nie, wo dort
// etwas steht) und zählt nicht für die Polizei. Bist du an ihm vorbei, fällt er zurück und fährt dir nie auf.
import { ROAD, SCHNELLFAHRER as SF, kmh } from './config.js?v=20261230034800';
import { setBlinker, setBrake } from './cars.js?v=20261230034800';
import { laneX } from './world.js?v=20261230034800';

const L = ROAD.lanes + 1, DT = 0.1, N = 46;      // Planung: 3 Spuren + Standstreifen, 4,6 s in Zehnteln
export const X = (l) => (l === ROAD.lanes ? laneX(ROAD.lanes - 1) + 3.4 : laneX(l));
const VERSUCHE = [[4, SF.changeT], [1.6, SF.changeT], [1.2, SF.quickT], [0.3, SF.quickT]];      // Luft (m), Dauer eines Spurwechsels (s)
const smooth = (t) => t * t * (3 - 2 * t);
/** Zeit bis zur Strecke d bei Annäherung cl, die mit a bis höchstens cm wächst (-1: schon vorbei, 1e9: nie) */
const wann = (d, cl, a, cm) => {
  if (d <= 0) return -1;
  if (a < 0.5 || cl >= cm) return cl > 0.1 ? d / cl : 1e9;
  const t = (cm - cl) / a, s = (cl + cm) / 2 * t;
  return s >= d ? (Math.sqrt(cl * cl + 2 * a * d) - cl) / a : cm > 0.1 ? t + (d - s) / cm : 1e9;
};
const rnd = (a, b) => a + Math.random() * (b - a);

export class Schnellfahrer {
  /** deps: { traffic, player, stehend } – stehend(): Pannenautos, Blitzer und Kontrollen auf dem Standstreifen */
  constructor(deps) { this.d = deps; this.e = null; this.a = SF.accel; this.nextD = Infinity; this.occ = new Uint8Array(N * L); }

  startRun() { this.stop(); this.nextD = rnd(SF.first[0], SF.first[1]); }
  /** Fahrt zu Ende: Auto sofort weg (traffic.clear gibt es selbst frei) */
  stop() {
    this.nextD = Infinity;
    if (!this.e) return;
    const i = this.d.traffic.cars.indexOf(this.e);
    if (i >= 0) { this.d.traffic.cars.splice(i, 1); this.d.traffic.release(this.e); }
    this.e = null;
  }

  /** ctx: { distance, speed, enabled, busy } – busy: Polizei, Ereignis, Kontrollverlust oder Baustelle voraus */
  update(dt, ctx) {
    if (this.e && !this.d.traffic.cars.includes(this.e)) this.e = null;      // vom Verkehr freigegeben (weit weg oder Crash)
    if (!this.e) {
      if (!ctx.enabled || ctx.distance < this.nextD) return;
      if (ctx.busy || !this.spawn(ctx)) this.nextD = ctx.distance + 30;
      else this.nextD = ctx.distance + rnd(SF.every[0], SF.every[1]);
      return;
    }
    if (this.e.hit) return;
    this.drive(dt, ctx);
  }

  /** ein normales Auto weit vorn wird zum Schnellfahrer: so weit weg, dass es bis kurz vor dir auf Tempo kommt */
  spawn(ctx) {
    const { traffic, player } = this.d, rel = ctx.speed - traffic.speed;
    if (ctx.speed < kmh(SF.minKmh) || rel > SF.maxRel) return false;
    // je schneller du bist, desto kräftiger zieht er an: sonst müsste er weiter vorn beginnen, als Verkehr erscheint
    this.a = Math.max(SF.accel, rel * rel / (2 * (traffic.aheadNow - 150)));
    const d0 = SF.gap + rel * rel / (2 * this.a) + 10;
    const cands = traffic.cars.filter((e) => !e.truck && !e.hit && !e.special && !e.exiting && !e.elephant && !e.sab && e.dir !== -1 && (!e.changer || e.changer.state === 'done' || e.changer.state === 'wait')
      && -e.z > d0 - 6 && -e.z < Math.min(d0 + 70, traffic.aheadNow - 50));
    let best = null, bf = 0;
    this.ps = ctx.speed; this.phase = 'kommt'; this.acc = this.a * 0.8; this.vz = ctx.speed - kmh(SF.slowerKmh);
    for (const e of cands) {
      this.e = e;
      const f = this.plan().free;
      if (f > bf) { bf = f; best = e; }
    }
    this.e = null;
    if (!best || bf < 3) return false;
    const e = this.e = best, car = e.car;
    e.changer = null; e.special = 'schnellfahrer'; e.schnell = true;
    e.onRelease = () => { setBlinker(car, null, false); setBrake(car, false); traffic.pool.get(car.type).push(car); };
    this.t = 0; this.chg = null; this.planT = 0; this.brakeOn = false; this.lichtT = 0; this.freeS = bf;
    return true;
  }

  /** Belegung der Spuren in den nächsten 4,6 s, gesehen vom Schnellfahrer aus */
  scan(luft) {
    const { traffic, player } = this.d, e = this.e, occ = this.occ;
    occ.fill(0);
    const mark = (l, t0, t1) => { for (let i = Math.max(0, Math.floor(t0 / DT)), b = Math.min(N - 1, Math.ceil(t1 / DT)); i <= b; i++) occ[i * L + l] = 1; };
    const steht = this.d.stehend ? this.d.stehend() : [], n = traffic.cars.length;
    for (let k = 0; k < n + steht.length; k++) {
      const o = k < n ? traffic.cars[k] : steht[k - n];
      if (o === e || o.dir === -1) continue;
      const vo = o.hit ? 0 : o.speed, cl = e.speed - vo, half = (o.len + e.len) / 2 + luft, d = e.z - o.z;
      const t0 = wann(d - half, cl, this.acc, this.vz - vo), t1 = wann(d + half, cl, this.acc, this.vz - vo);
      if (t1 < 0 || t0 > N * DT) continue;
      const c = o.changer, moving = c && (c.state === 'blink' || c.state === 'move');
      // Spurwechsler: alte Spur, bis er zu zwei Dritteln drüben ist, neue Spur ab einem Drittel
      const bt = moving ? c.blinkT || (o.truck ? 1.6 : 1) : 0, mt = moving ? c.moveT || (o.truck ? 3.8 : 2.2) : 0, tm = moving ? (c.state === 'blink' ? bt - c.t : -c.t) : 0;
      for (let l = 0; l < L; l++) {
        if (moving && c.to === l) { if (t1 > tm + mt * 0.3) mark(l, Math.max(t0, tm + mt * 0.3), t1); }
        else if (moving && c.from === l) { if (t0 < tm + mt * 0.7) mark(l, t0, Math.min(t1, tm + mt * 0.7)); }
        else if (Math.abs(o.x - X(l)) < o.wid / 2 + 1.3 || (o.exiting && l >= ROAD.lanes - 1)) mark(l, t0, t1);
      }
    }
    // nie direkt vor dir einscheren (nur wenn er schon in deiner Spur ist, bleibt er dort)
    const back = (player.len + e.len) / 2 + SF.keep, P = player.x > laneX(ROAD.lanes - 1) + 1.9 ? ROAD.lanes : traffic.laneOf(player.x);
    // holst du ihn schnell ein (nach dem Bremsen), zieht er in den letzten 2 s nicht mehr in deine Spur
    const zuP = -e.z - (e.len + player.len) / 2, clP = this.ps - e.speed;
    if (e.z < 0 && e.lane !== P && clP > 0 && zuP < clP * 2) mark(P, 0, N * DT);
    else if (e.z > -back && e.lane !== P) { const dv = e.speed - this.ps; mark(P, 0, dv > 1 ? Math.min(2.5, Math.max(0.6, (e.z + back) / dv)) : 2.5); }
  }

  /** beste Folge Bleiben/Links/Rechts: möglichst lange freie Fahrt, wenige Wechsel. Rückgabe: { dir, free } (free: s freie Fahrt) */
  plan() {
    // erst mit viel Luft; reicht das nicht, knapper – so wird es nie durch Rundung plötzlich zu eng
    let p = null;
    for (const [luft, T] of VERSUCHE) { const q = this.weg(luft, T); if (!p || q.free > p.free + 0.3) p = q; if (p.free > 3.4) break; }
    return p;
  }
  weg(luft, T) {
    this.scan(luft);
    const occ = this.occ, K = Math.round(T / DT), best = new Float32Array((N + 1) * L), dir = new Int8Array(N * L);
    for (let i = N - 1; i >= 0; i--) for (let l = 0; l < L; l++) {
      if (occ[i * L + l]) { best[i * L + l] = 0; continue; }
      let b = best[(i + 1) * L + l] + (l === ROAD.lanes ? 0.7 : 1), bd = 0;       // Standstreifen nur zur Not
      for (const s of [-1, 1]) {
        const m = l + s; if (m < 0 || m >= L) continue;
        let ok = true;
        // alte Spur bis zur Mitte des Wechsels, neue ab kurz davor (so breit ist das Auto)
        for (let j = i; j < Math.min(N, i + K); j++) if ((j - i < 3 && occ[j * L + l]) || (j - i >= 2 && occ[j * L + m])) { ok = false; break; }
        if (!ok) continue;
        const v = Math.min(N, i + K) < N ? best[(i + K) * L + m] + K - 0.6 - (m === ROAD.lanes ? 4 : 0) : N - i - 0.6 - (m === ROAD.lanes ? 4 : 0);
        if (v > b + (bd ? 0.01 : -0.01)) { b = v; bd = s; }       // muss er wechseln, dann gleich und nicht im letzten Moment
      }
      best[i * L + l] = b; dir[i * L + l] = bd;
    }
    return { dir: dir[this.e.lane], free: best[this.e.lane] * DT, T, luft };
  }

  drive(dt, ctx) {
    const e = this.e, { traffic, player } = this.d;
    this.t += dt; this.ps = ctx.speed;
    const gap = -e.z - (e.len + player.len) / 2;                 // Abstand zu dir (positiv = vor dir)
    if (this.phase === 'kommt' && gap < SF.gap + 8) { this.phase = 'vorn'; this.t = 0; }
    if (this.phase === 'vorn' && (this.t > SF.stay || gap < SF.gapMin || !ctx.enabled || ctx.busy)) this.phase = 'weg';
    if (e.z > 0) this.phase = 'hinten';                          // du bist vorbei: zurückfallen, nie von hinten auffahren
    // heranlassen: Annäherung wird gleichmäßig kleiner, bis er SF.gap vor dir fast dein Tempo hat
    const diff = kmh(this.phase === 'weg' ? SF.awayKmh : this.phase === 'hinten' ? -SF.behindKmh : -SF.slowerKmh);
    let want = this.phase === 'weg' ? ctx.speed + diff : this.phase === 'hinten' ? Math.max(traffic.speed, ctx.speed + diff) : ctx.speed - kmh(SF.slowerKmh) - Math.sqrt(2 * this.a * 0.8 * Math.max(0, gap - SF.gap));
    if (ctx.gebremst && this.phase !== 'weg') want = Math.max(want, traffic.speed);      // du bremst: er wird trotzdem nie langsamer als der Verkehr
    // damit rechnet die Planung: so beschleunigt er, bis er vz erreicht (auch nach dem Bremsen)
    this.vz = ctx.speed + diff;
    this.acc = this.phase === 'kommt' ? this.a * 0.8 : e.speed < this.vz - 0.1 ? (this.phase === 'weg' ? SF.awayAccel : this.a) : 0;
    // fast so weit vorn, wie neuer Verkehr erscheint: verschwunden, bevor ihm dort Autos vor die Nase gesetzt werden
    if (e.z < -(traffic.aheadNow - Math.max(45, (e.speed - traffic.speed) * 1.4))) { const i = traffic.cars.indexOf(e); traffic.cars.splice(i, 1); traffic.release(e); this.e = null; return; }
    // Spurwahl
    if (this.chg) {
      const c = this.chg; c.t += dt;
      const k = Math.min(1, c.t / c.T), nx = c.x0 + (X(e.lane) - c.x0) * smooth(k);
      e.yaw += (-Math.atan2((nx - e.x) / Math.max(dt, 1e-4), Math.max(e.speed, 5)) * 0.9 - e.yaw) * (1 - Math.exp(-12 * dt));
      e.x = nx; e.car.group.rotation.y = e.yaw;
      if (k >= 1) { this.chg = null; this.planT = 0; setBlinker(e.car, null, false); }
    } else {
      e.yaw *= Math.exp(-12 * dt); e.car.group.rotation.y = e.yaw;
      if ((this.planT -= dt) <= 0) {
        this.planT = 0.1;
        const p = this.plan(); this.freeS = p.free;
        if (p.dir) { this.chg = { x0: e.x, t: 0, T: p.T }; e.lane += p.dir; setBlinker(e.car, p.dir < 0 ? 'left' : 'right', true); }
      }
    }
    // kein Weg mehr: wie jeder andere hinter dem Vordermann abbremsen, mit Bremslicht
    let lead = null, lg = 1e9;
    for (const o of traffic.cars) {
      if (o === e || o.dir === -1 || o.z >= e.z || Math.abs(o.x - e.x) > (o.wid + e.wid) / 2 + 0.1) continue;
      const g = e.z - o.z - (o.len + e.len) / 2; if (g < lg) { lg = g; lead = o; }
    }
    // so früh, dass es auch reicht (22 m/s²); dicht vor dir erst, wenn es gar nicht anders geht
    const cl = lead ? e.speed - lead.speed : 0, dicht = gap > -4 && gap < 45 && Math.abs(player.x - e.x) < 2.2, need = cl / 22 + (dicht ? 0.15 : 0.6);
    const an = this.brakeOn, folgt = !!lead && !this.chg && cl > -0.5;
    const brake = folgt && cl > 0 && this.freeS < need && lg < cl * cl / 44 + cl * (dicht ? 0.2 : 0.6) + 4;
    // dicht vor dir eingekeilt: früh und sanft langsamer werden, statt im letzten Moment voll zu bremsen. Wer schon bremst, bleibt dabei,
    // bis er so langsam ist wie der Vordermann (sonst wechseln Gas und Bremse, und das Bremslicht flackert)
    const sanft = folgt && !brake && ((dicht && this.freeS < 3.2) || (an && this.freeS < need + 1 && lg < cl * cl / 22 + cl * 1.2 + 8));
    if (brake || sanft) want = Math.min(want, lead.speed);
    // das Licht bleibt mindestens 0,6 s an: Die Planung kann zwischen frei und blockiert springen, das soll man nicht flackern sehen
    this.lichtT = (brake || sanft) && cl > (an ? 0.2 : 0.8) ? 0.6 : Math.max(0, (this.lichtT || 0) - dt);
    const licht = this.lichtT > 0;
    if (licht !== an) { this.brakeOn = licht; setBrake(e.car, licht); }
    e.speed += Math.max(-(ctx.gebremst && this.phase === 'hinten' ? 32 : brake ? 22 : 7) * dt, Math.min((this.phase === 'weg' ? SF.awayAccel : this.a) * dt, want - e.speed));
  }
}
