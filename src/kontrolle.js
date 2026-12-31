// HIGHWAY OVERDOSE – Event „Kontrollverlust“: das Heck bricht aus, die Welt läuft in Zeitlupe,
// der Spieler fängt das Auto durch schnelles Tippen ab. Der Verkehr macht vorher unauffällig Platz
// (traffic.js reactKv/kvClear), damit nur die Reaktion zählt. Alle Werte: config.js KONTROLLVERLUST.
import { smokeRgb } from './drivefx.js?v=20261231011950';
import { KONTROLLVERLUST as KV, ROAD } from './config.js?v=20261231011950';
import { gefahrLaeuft } from './events.js?v=20261231011950';
import { t, dez, prozent, beiWechsel } from './i18n.js?v=20261231011950';

const HALF = ROAD.lanes * ROAD.laneWidth / 2;
const RING = 2 * Math.PI * 84;                 // Umfang des Fortschrittskreises (SVG r = 84)
const rnd = (a, b) => a + Math.random() * (b - a);

export class Kontrollverlust {
  /**
   * deps: state, player, traffic, chase, fx, skid, sound, score, credits, save, features, shoulder, police,
   *       isBlocked() (Pause, Menü, Polizei …), onBegin(), onFail(sign), railInner {left, right}
   */
  constructor(deps) {
    this.d = deps;
    const $ = (s) => document.querySelector(s);
    this.el = { root: $('#kv'), ring: $('#kv .kvring'), bar: $('#kvbar'), pct: $('#kvpct'), ok: $('#kvok'), time: $('#kvtime'), pts: $('#kvpts'), cr: $('#kvcr'), stage: $('#stage') };
    this.el.bar.style.strokeDasharray = `${RING}`;
    this.el.pct.textContent = prozent(KV.fillStart);
    beiWechsel(() => { this.pctShown = null; });
    // ganzer Bildschirm ist Tippfläche (Finger und linke Maustaste). Pointer-Ereignisse melden jede Berührung genau einmal,
    // auch wenn das Handy danach noch Maus-Ereignisse nachschiebt; Gedrückthalten löst kein weiteres pointerdown aus.
    this.el.root.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault(); e.stopPropagation();
      this.tap();
    });
    this.reset();
  }

  /** alles zurück (Rundenstart, Hauptmenü, Neustart) */
  reset() {
    this.phase = 'off';
    this.t = 0; this.rt = 0;
    this.fill = KV.fillStart;
    this.A = 0; this.phi = 0; this.sign = 1;
    this.scaleNow = 1;
    this.rewarded = false;
    this.warnT = 0;
    this.skidSoundT = 0;
    this.nextT = Infinity;
    this.k = 0; this.schutz = 0;
    if (this.d.chase) this.d.chase.skidTarget = 0;
    if (this.d.player) this.d.player.locked = false;
    clearTimeout(this.hideTimer); clearTimeout(this.okTimer); this.okBis = 0;
    this.ui(false);
    this.el.ok.classList.remove('show');
  }

  /** gerettet nach verlorenem Kontrollverlust: alles aus, der nächste kommt erst nach der üblichen Pause */
  nachRettung() {
    this.reset();
    this.nextT = this.d.state.runT + KV.cooldown + rnd(KV.gap[0], KV.gap[1]);
  }

  startRun() {
    this.reset();
    this.nextT = rnd(KV.firstAfter[0], KV.firstAfter[1]);
  }

  /** Weltgeschwindigkeit (1 = normal, Zeitlupe ≈ 0,4); weich übergeblendet */
  get scale() { return this.scaleNow; }
  /** Auto wird vom Event gesteuert (keine Lenkung, eigene Bewegung, kein Tempo-Ziel) */
  get driving() { return this.phase === 'active' || this.phase === 'align'; }
  /** während Schleudern keine Kollisionen (der Raum ist frei; entschieden wird nur über das Tippen) */
  get shielded() { return this.phase === 'active' || this.phase === 'align'; }
  get busy() { return this.phase !== 'off'; }
  /** Polizei hält Abstand: beim Schleudern, Ausrichten und kurz danach */
  get holdPolice() { return this.phase === 'active' || this.phase === 'align' || this.phase === 'free'; }

  /** Zustand für den Verkehr */
  trafficCtx() {
    // Verkehr bleibt beim Kontrollverlust und danach unverändert: kein Platzmachen, kein Freiraum, kein Neuaufbau
    if (KV.trafficUntouched || this.phase === 'off') return null;
    const react = this.phase === 'prep' || this.phase === 'active' || this.phase === 'align' || this.phase === 'free' || this.phase === 'fail';
    const hold = react && this.phase !== 'free';      // nach dem Abfangen kommt sofort wieder Verkehr nach
    return { phase: this.phase, hold, react, k: this.k };
  }

  /** Test: sofort vorbereiten (nicht in der Oberfläche) */
  force() {
    if (this.d.state.mode !== 'run') return false;
    this.beginPrep(true);
    return true;
  }

  // ------------------------------------------------------------------ Auslösen
  eligible(prep = false) {
    const { state, player, features } = this.d;
    if (state.mode !== 'run' || this.d.isBlocked(prep)) return false;
    if (state.speed * 3.6 < KV.minKmh && !state.gebremst) return false;      // Bremsen ist kein Ausweg
    if (gefahrLaeuft() || this.d.traffic.fast) return false;                 // nie zugleich mit einem Event oder dem Schnellfahrer
    if (Math.abs(player.x) > HALF - 0.7) return false;                       // nicht vom Standstreifen aus
    const rP = state.scroll;
    if (features.zones.some((z) => z.r1 > rP - 60 && z.r0 < rP + KV.zoneClear)) return false;
    return true;                // Blitzer und Pannenautos voraus werden beim Ausbrechen entfernt, Polizei fährt langsamer
  }

  beginPrep(forced = false) {
    this.phase = 'prep';
    this.t = 0;
    this.forced = forced;
    // keine neuen Standstreifen-Ereignisse in der Nähe planen
    this.aborted = false;
    const sh = this.d.shoulder, f = this.d.features, rP = this.d.state.scroll;
    sh.nextR = Math.max(sh.nextR, rP + 1800);
    sh.clearAhead(rP + 30, rP + KV.shoulderClear, true);     // noch nicht sichtbare gleich weg
    // und keine neue Baustelle, solange das Ereignis läuft
    if (Number.isFinite(f.nextZoneR)) f.nextZoneR = Math.max(f.nextZoneR, rP + 2600);
  }

  abortPrep() {
    // kein sicherer Freiraum zu schaffen: verschieben, Verkehr normal weiter
    this.phase = 'rebuild'; this.t = 0; this.k = 0;
    this.aborted = true;
  }

  begin() {
    const { player, state, chase, sound } = this.d;
    this.phase = 'active';
    this.rt = 0; this.t = 0;
    this.fill = KV.fillStart;
    this.rewarded = false;
    this.sign = Math.random() < 0.5 ? -1 : 1;
    this.phi = 0; this.A = 0;
    this.x0 = player.x;
    this.v0 = state.speed;
    player.locked = true;
    // Blitzer und Pannenautos voraus entfernen, sobald das Heck ausbricht
    this.d.shoulder.clearAhead(state.scroll + 25, state.scroll + KV.shoulderClear);
    chase.skidTarget = 1;
    chase.skidSide = -this.sign;
    chase.shake(0.25);
    this.d.onBegin();                       // Nitro aus
    sound.play('kv_skid', { gain: 0.75 });
    sound.play('squeal', { gain: 0.5 });
    this.skidSoundT = 2.6;
    this.vibrate(80);
    clearTimeout(this.hideTimer);
    this.ui(true);
    this.draw();
  }

  // ------------------------------------------------------------------ Tippen
  tap() {
    if (this.phase !== 'active' || this.d.state.paused) return;
    this.fill = Math.min(100, this.fill + KV.tap);
    this.d.sound.play('kv_tap', { gain: 0.55, rate: 0.9 + this.fill / 250 });
    this.vibrate(12);
    const r = this.el.ring;
    r.classList.remove('hit'); void r.offsetWidth; r.classList.add('hit');
    if (this.fill >= 100) this.success();
    else this.draw();
  }

  vibrate(ms) {
    if (this.d.save.settings.vibration && navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* egal */ } }
  }

  // ------------------------------------------------------------------ Ausgang
  /** Erfolgsmeldung steht gerade groß im Bild: andere Hinweise warten so lange */
  get meldet() { return performance.now() < (this.okBis || 0); }

  success() {
    const { player, score, credits, chase, sound } = this.d;
    if (this.rewarded) return;
    this.rewarded = true;
    this.fill = 100;
    this.phase = 'align';
    this.t = 0;
    const sec = this.rt;
    const bonus = (KV.reactBonus.find(([s]) => sec < s) || [0, 0])[1];
    const pts = KV.points + bonus;
    score.action('kontrolle', t('run.control.regained'), pts);
    credits.pay('kontrolle', KV.credits);
    chase.skidTarget = 0;
    sound.play('kv_ok', { gain: 0.7 });
    this.d.onSuccess();
    this.vibrate(60);
    this.draw();
    this.el.ring.classList.add('done');
    this.el.time.textContent = t('run.control.time', { n: dez(sec, 2), sec: Math.round(sec * 100) / 100 });
    this.el.pts.textContent = t('run.control.points', { count: pts });
    this.el.cr.textContent = t('run.control.coins', { count: KV.credits });
    const ok = this.el.ok;
    ok.classList.remove('show'); void ok.offsetWidth; ok.classList.add('show');
    clearTimeout(this.okTimer);
    this.okBis = performance.now() + 2700;
    this.okTimer = setTimeout(() => ok.classList.remove('show'), 2600);
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => { if (this.phase !== 'active') this.ui(false); }, 650);
    player.vx = 0;
  }

  fail() {
    this.phase = 'fail';
    this.d.chase.skidTarget = 0;
    this.el.ring.classList.add('lost');
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => { if (this.phase !== 'active') this.ui(false); }, 450);
    this.d.sound.play('kv_skid', { gain: 0.85, rate: 0.85 });
    this.vibrate(250);
    this.d.player.locked = false;
    this.d.onFail(this.sign * (this.A > 0.05 ? Math.sign(Math.sin(this.phi)) || 1 : 1));
  }

  // ------------------------------------------------------------------ Echtzeit (jedes Bild, nicht in der Pause)
  realUpdate(real) {
    // Zeitlupe weich ein und aus
    const slow = this.phase === 'active' || (this.phase === 'align' && this.t < 0.15);
    const target = slow ? KV.slowmo : 1;
    const tau = (slow ? KV.slowIn : KV.slowOut) / 3;
    this.scaleNow += (target - this.scaleNow) * (1 - Math.exp(-real / tau));
    if (Math.abs(this.scaleNow - target) < 0.002) this.scaleNow = target;

    if (this.phase === 'active') {
      this.rt += real;
      const before = this.fill;
      this.fill = Math.max(0, this.fill - KV.drain * real);
      if (this.fill < KV.warnBelow && (before >= KV.warnBelow || this.warnT <= 0)) {
        this.d.sound.play('kv_warn', { gain: 0.5 });
        this.vibrate([30, 40, 30]);
        this.warnT = 0.9;
      }
      this.warnT -= real;
      this.skidSoundT -= real;
      if (this.skidSoundT <= 0) { this.d.sound.play('kv_skid', { gain: 0.5, rate: 0.92 }); this.skidSoundT = 2.6; }
      if (this.fill <= 0 || this.rt >= KV.maxTime) { this.fail(); return; }
      this.draw();
    }
    // Ausschlag folgt dem Füllstand (weniger gefüllt = stärkeres Schleudern), in Echtzeit geglättet
    const want = this.phase === 'active' ? KV.yawMin + (KV.yawMax - KV.yawMin) * (1 - this.fill / 100) : 0;
    const rate = this.phase === 'align' ? 9 : this.rt < 0.6 ? 2.2 : 3.5;
    this.A += (want - this.A) * (1 - Math.exp(-rate * real));
    if (this.phase === 'align') {
      this.t += real;
      if (this.t > 0.35 && this.A < 0.05) this.endAlign();     // nach dem Abfangen schnell zurück ins Spiel (≈ 1 s)
    }
  }

  endAlign() {
    const { player } = this.d;
    this.A = 0;
    player.yaw = 0;
    player.car.group.rotation.y = 0;
    player.car.body.rotation.set(0, 0, 0);
    player.targetX = player.x; player.vx = 0; player.ax = 0;
    player.locked = false;
    this.ui(false);                       // normale Anzeige wieder da
    // Beim Schleudern fährt der Verkehr weiter: kurz geschützt, damit du nicht in einem Auto landest, dem du nicht ausweichen konntest
    this.d.state.shieldT = Math.max(this.d.state.shieldT || 0, KV.grace);
    this.schutz = 3;                      // steckst du am Ende der Schonzeit noch in einem Lastwagen, hält sie an, bis du heraus bist
    this.phase = 'free';
    this.t = 0;
  }

  // ------------------------------------------------------------------ Spielzeit (im Simulationsschritt)
  step(dt) {
    const { state, traffic, player } = this.d;
    if (state.mode !== 'run' && this.phase !== 'fail') return;
    if (this.schutz > 0) {
      this.schutz -= dt;
      if (state.shieldT > 0 && state.shieldT < 0.1 && traffic.collide(player)) state.shieldT = 0.1;
    }
    if (this.phase === 'off') {
      if (state.mode === 'run' && state.runT >= this.nextT) {
        if (!this.eligible()) { this.nextT = state.runT + KV.retry; return; }
        let p = KV.chance[0] + (KV.chance[1] - KV.chance[0]) * Math.min(1, Math.max(0, (state.speed * 3.6 - KV.minKmh) / 160));
        if (state.nitroT > 0) p *= KV.nitroBoost;
        if (Math.random() < p) this.beginPrep();
        else this.nextT = state.runT + rnd(KV.gap[0], KV.gap[1]);
      }
      return;
    }
    if (this.phase === 'prep') {
      this.t += dt;
      if (!this.forced && !this.eligible(true)) { this.abortPrep(); return; }
      if (this.t > 0.6 && (KV.trafficUntouched || traffic.kvClear(player, state.speed))) { this.begin(); return; }
      if (this.t > KV.prepMax) this.abortPrep();
      return;
    }
    if (this.driving) { this.drive(dt); return; }
    if (this.phase === 'free') {
      this.t += dt;
      if (this.t > KV.freeAfter) { this.phase = 'rebuild'; this.t = 0; this.k = 0; }
      return;
    }
    if (this.phase === 'rebuild') {
      this.t += dt;
      this.k = Math.min(1, this.t / KV.rebuild);
      if (this.k >= 1) {
        this.phase = 'off';
        this.nextT = state.runT + (this.aborted ? KV.retry * 3 : KV.cooldown + rnd(KV.gap[0], KV.gap[1]));
      }
    }
  }

  /** Schleuderbewegung: Pendeln um die Hochachse, Drehpunkt nahe der Vorderachse (das Heck schwingt aus) */
  drive(dt) {
    const { state, player, fx, skid } = this.d;
    this.phi += 2 * Math.PI * KV.swayHz * dt;
    const yaw = this.sign * this.A * Math.sin(this.phi);
    // Mitte einer Spur anpeilen, nie an die Leitplanke
    const lim = HALF - 1.25;
    const xc = Math.max(-lim, Math.min(lim, this.x0));
    this.x0 += (xc - this.x0) * (1 - Math.exp(-1.5 * dt));
    const a = player.len * 0.32;
    const sway = this.sign * 0.55 * this.A * Math.sin(this.phi - 0.9);
    let x = this.x0 + sway + a * Math.sin(yaw);
    const hx = Math.abs(Math.cos(yaw)) * player.wid / 2 + Math.abs(Math.sin(yaw)) * player.len / 2;
    x = Math.max(this.d.railInner.left + hx + 0.2, Math.min(this.d.railInner.right - hx - 0.2, x));
    player.vx = (x - player.x) / Math.max(dt, 1e-4);
    player.x = x;
    player.yaw = yaw;
    player.car.group.position.x = x;
    player.car.group.rotation.y = yaw;
    player.car.body.rotation.z = -yaw * 0.09;
    player.car.body.rotation.x = 0.012 * this.A;
    // Tempo nimmt leicht ab
    state.speed = Math.max(this.v0 * 0.8, state.speed - KV.speedLoss * dt);
    // Reifenqualm an den Hinterrädern und Spuren auf dem Asphalt
    if (this.A > 0.04) {
      skid.start(0.15);
      this.smokeAcc = (this.smokeAcc || 0) + dt * 34 * Math.min(1, this.A / 0.35);
      const c = Math.cos(yaw), s = Math.sin(yaw), lz = player.len / 2 - 0.8;
      while (this.smokeAcc > 1) {
        this.smokeAcc -= 1;
        const lx = Math.random() < 0.5 ? -0.8 : 0.8;
        fx.puff({
          x: x + lx * c + lz * s, y: 0.25, z: -lx * s + lz * c, vx: (Math.random() - 0.5) * 1.2 - player.vx * 0.15, vy: 0.5 + Math.random() * 0.6,
          vRoad: state.speed * 0.72, life: 1.4 + Math.random() * 0.8, s0: 0.5, grow: 2.8, a0: 0.42, c0: 0.86, c1: 0.93, drag: 0.6,
          size: 0.5, alpha: 0, r: 0.85, g: 0.85, b: 0.85, rgb: smokeRgb(this.d.save && this.d.save.custom && this.d.save.custom[this.d.save.cars.selected]),
        });
      }
    }
  }

  // ------------------------------------------------------------------ Anzeige
  ui(on) {
    this.el.root.classList.toggle('show', on);
    this.el.stage.classList.toggle('kv-on', on);
    if (on) this.el.ring.classList.remove('done', 'lost', 'hit');
  }

  draw() {
    const f = this.fill;
    this.el.bar.style.strokeDashoffset = `${RING * (1 - f / 100)}`;
    const col = f >= 100 ? 'var(--kv-green)' : f > 60 ? 'var(--kv-yellow)' : f > 30 ? 'var(--kv-orange)' : 'var(--kv-red)';
    this.el.ring.style.setProperty('--kv-col', col);
    this.el.ring.classList.toggle('crit', f < KV.warnBelow);
    const p = Math.round(f);
    if (p !== this.pctShown) { this.pctShown = p; this.el.pct.textContent = prozent(p); }      // läuft in jedem Bild: nur bei neuem Wert schreiben
  }
}
