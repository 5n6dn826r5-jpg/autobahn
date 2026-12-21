// Windschattenschub: hinter einem gleichgerichteten Auto oder LKW (12–36 m, gleiche Spur, höchstens 20 km/h Annäherung)
// lädt sich in 1,2 s ein Schub auf. Erst beim Ausscheren in eine auf dem ganzen Schubweg freie Spur wird er weich
// eingeblendet (650 ms), dann +12 km/h für 1,5 s (nie über die Höchstgeschwindigkeit), danach 5 s Pause.
// Pro Vordermann nur eine Auslösung. Keine Quelle: Gegenverkehr, Polizei, Geister. Kein Schub mit Nitro oder Superboost.
// Die bisherige LKW-Windschattenwertung (traffic.js, Ereignis „windschatten“) bleibt davon unberührt.
import { DRAFT } from './config.js?v=20261221005648';

const kmh = (v) => v / 3.6;
const sstep = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export class Draft {
  constructor() { this.cool = 0; this.reset(); }
  reset() { this.phase = 'idle'; this.src = null; this.t = 0; this.boostT = 0; this.extra = 0; this.fade = 0; }
  /** Fahrt beendet, Crash, Pause mit Neustart: alles zurück (Abklingzeit bleibt) */
  cancel() { if (this.phase === 'boost') this.cool = DRAFT.cooldownMs / 1000; this.reset(); }

  /** Anteil für die Anzeige: Laden 0..1, aufgeladen 1, Schub abnehmend */
  get meter() {
    if (this.phase === 'charging') return Math.min(1, this.t / (DRAFT.chargeMs / 1000));
    if (this.phase === 'charged') return 1;
    if (this.phase === 'boost') return Math.max(0, 1 - this.boostT / (DRAFT.durationMs / 1000));
    return 0;
  }

  static eligible(e) { return e && e.dir !== -1 && !e.hit && !e.police && !e.ghost && !e.kvGone && !e.special; }

  /** gap: Abstand Stoßstange zu Stoßstange (positiv = Auto vor dir) */
  static gap(e, p) { return -e.z - (e.len + p.len) / 2; }

  /** freie Spur auf dem ganzen Schubweg vor dir (ohne den Vordermann, an dem du vorbeiziehst) */
  static clearAhead(cars, p, speed, except) {
    const reach = (speed + kmh(DRAFT.plusKmh)) * (DRAFT.durationMs / 1000) + 14;
    for (const e of cars) {
      if (e === except || e.hit) continue;
      const g = Draft.gap(e, p);
      if (g < -2 || g > reach) continue;
      if (Math.abs(e.x - p.x) < (e.wid + p.wid) / 2 + 0.3) return false;
    }
    return true;
  }

  /** Rückgabe: zusätzliches Zieltempo in m/s */
  update(dt, { cars, player: p, speed, enabled, blocked }) {
    this.cool = Math.max(0, this.cool - dt);
    if (!enabled || blocked) {
      if (this.phase !== 'idle') this.cancel();
      return (this.extra = 0);
    }
    if (this.phase === 'boost') {
      this.boostT += dt;
      const D = DRAFT.durationMs / 1000, R = DRAFT.releaseMs / 1000;
      // Hindernis direkt voraus: sofort abbrechen
      const near = (speed * 0.8) + 6;
      const hit = cars.some((e) => !e.hit && Math.abs(e.x - p.x) < (e.wid + p.wid) / 2 + 0.2 && Draft.gap(e, p) > -1 && Draft.gap(e, p) < near && e !== this.src);
      if (hit || this.boostT >= D) { this.cancel(); return (this.extra = 0); }
      const fadeIn = sstep(this.boostT / R), fadeOut = sstep((D - this.boostT) / 0.3);
      this.fade = Math.min(fadeIn, fadeOut);
      return (this.extra = kmh(DRAFT.plusKmh) * this.fade);
    }
    this.extra = 0;
    if (this.cool > 0) { if (this.phase !== 'idle') this.reset(); return 0; }
    // Kandidat: nächstes passendes Auto genau vor dir in deiner Spur
    let best = null, bestGap = Infinity;
    for (const e of cars) {
      if (!Draft.eligible(e) || e.draftUsed) continue;
      const g = Draft.gap(e, p);
      if (g < DRAFT.gapMin - 4 || g > DRAFT.gapMax + 4) continue;
      if (Math.abs(e.x - p.x) > 1.3) continue;
      if (g < bestGap) { best = e; bestGap = g; }
    }
    if (this.phase === 'charged') {
      const s = this.src;
      if (!s || !cars.includes(s) || s.hit) { this.reset(); return 0; }
      const g = Draft.gap(s, p), overlap = Math.abs(s.x - p.x) < (s.wid + p.wid) / 2 + 0.15;
      if (!overlap) {
        // ausgeschert: nur bei freier Zielspur, sonst verfällt der Schub für diesen Vordermann
        s.draftUsed = true;
        if (g > -1 && Draft.clearAhead(cars, p, speed, s)) { this.phase = 'boost'; this.boostT = 0; this.fade = 0; }
        else this.reset();
        return 0;
      }
      if (g < 3 || g > DRAFT.gapMax + 8) this.reset();
      return 0;
    }
    const ok = best && bestGap >= DRAFT.gapMin && bestGap <= DRAFT.gapMax && speed - (best.speed ?? speed) <= kmh(DRAFT.maxClosingKmh);
    if (!ok) { if (this.phase === 'charging') this.reset(); return 0; }    // Abstand muss 1,2 s am Stück stimmen
    if (best !== this.src) { this.src = best; this.t = 0; }
    this.phase = 'charging';
    this.t += dt;
    if (this.t >= DRAFT.chargeMs / 1000) this.phase = 'charged';
    return 0;
  }
}
