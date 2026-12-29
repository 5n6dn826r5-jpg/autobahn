// Akustischer Antriebsstrang: leitet aus dem Tempo des Spiels Drehzahl, Gang und Motorlast ab.
// Er liest nur mit – Fahrphysik, Leistung und Höchstgeschwindigkeit bleiben unberührt.

const begrenze = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, k) => a + (b - a) * k;
const weich = (x) => { x = begrenze(x, 0, 1); return x * x * (3 - 2 * x); };

/** Schaltdauer in Sekunden je Getriebeart, wenn das Profil nichts anderes sagt (hörbare Dauer, nicht der Prospektwert) */
export const SCHALTDAUER = { hand: 0.36, wandler: 0.2, dkg: 0.1, automatisiert: 0.17, lst: 0.05 };
const AUFSCHLAG = 2.6;                // gleicher Faktor wie SPEED.accelFactor in config.js: so stark beschleunigt das Spiel gegenüber den echten 0–100-Zeiten

export class Antrieb {
  constructor(profil, saat = 1) { this.saat = saat; this.setze(profil); }

  setze(p) {
    this.p = p; this.gang = 0; this.gewaehlt = false; this.rpm = p.leer; this.last = 0; this.s = null; this.seit = 9; this.vAlt = null; this.a = 0; this.spielZ = 0; this.spiel = 0; this.gas = 0.2; this.bremsT = 0;
    this.hand = null;                 // Soundstudio: { last, gang } überschreibt die Automatik
  }
  zufall() { this.saat = (this.saat * 16807) % 2147483647 || 1; return this.saat / 2147483647; }

  /** Drehzahl im Gang g (0 = erster) bei v m/s */
  drehzahl(g, v) { const G = this.p.getriebe; return v / (2 * Math.PI * G.rad) * 60 * G.i[g] * (Array.isArray(G.achse) ? G.achse[g] : G.achse); }

  /** passender Gang ohne Schaltvorgang (Start, Autowechsel) */
  besterGang(v, soll) {
    const G = this.p.getriebe; let b = 0, d = 1e9;
    for (let g = 0; g < G.i.length; g++) { const r = this.drehzahl(g, v); if (r > this.p.limit * 0.97 && g < G.i.length - 1) continue; const e = Math.abs(r - soll); if (e < d) { d = e; b = g; } }
    return b;
  }

  schalten(nach, ev) {
    const G = this.p.getriebe, hoch = nach > this.gang, dauer = (G.dauer || SCHALTDAUER[G.art] || 0.15) * (hoch ? 1 : 1.25) * (0.92 + 0.16 * this.zufall());
    this.s = { t: 0, dauer, von: this.rpm, hoch, last: this.last }; this.gang = nach; this.seit = 0;
    ev.push({ typ: 'schalten', art: G.art, hoch, last: this.last, gang: nach + 1 });
  }

  /**
   * dt in s · e: { v (m/s), t100, vmax (km/h), nitro 0|1, sup 0|1, lenk 0…1, bremse (du bremst), modus 'fahrt'|'rollen'|'crash'|'stand' }
   * Rückgabe: { rpm, last, gang, ereignisse }
   */
  schritt(dt, e) {
    const p = this.p, G = p.getriebe, L = p.limit, ev = [], v = Math.max(0, e.v);
    dt = Math.min(0.1, Math.max(1e-4, dt)); this.seit += dt;
    if (this.vAlt === null) this.vAlt = v;
    const roh = begrenze((v - this.vAlt) / dt, -60, 60); this.vAlt = v; this.a += (roh - this.a) * (1 - Math.exp(-dt / 0.09));

    // --- Gaspedal aus der Fahrsituation
    let gas;
    const boost = e.nitro || e.sup;
    if (this.hand && this.hand.last != null) gas = this.hand.last;
    else if (e.modus === 'stand' || e.modus === 'crash') gas = 0;
    else {
      const vn = v * 3.6 / (e.vmax || 250), aVoll = 27.78 / (e.t100 || 5) * AUFSCHLAG * Math.max(0.08, 1 - vn * vn), anteil = begrenze(this.a / Math.max(2.5, aVoll * 0.85), 0, 1);
      // Fahrer hält das Tempo nie ganz gleich: langsame, unregelmässige Gasbewegung, dazu etwas mehr Gas beim Spurwechsel
      this.spielZ -= dt; if (this.spielZ <= 0) { this.spielZ = 1.6 + 3.8 * this.zufall(); this.spielA = this.zufall() * 2 - 1; }
      this.spiel += ((this.spielA || 0) - this.spiel) * (1 - Math.exp(-dt / 0.9));
      const reise = 0.2 + 0.1 * Math.min(1.1, vn * vn) + 0.07 * this.spiel + 0.16 * begrenze(e.lenk || 0, 0, 1);
      gas = boost ? 1 : this.a < -1.6 ? 0 : this.a < -0.5 ? 0.1 : Math.max(reise, anteil > 0.12 ? 0.3 + 0.7 * anteil : 0);
      if (e.modus === 'rollen') gas = Math.min(gas, 0.3);
      if (e.bremse) gas = 0;
    }
    this.gas += (gas - this.gas) * (1 - Math.exp(-dt / (gas > this.gas ? 0.06 : 0.09)));
    // Bedarf für die Gangwahl: steigt schnell, fällt langsam (kein Hin- und Herschalten)
    this.bedarf = this.bedarf === undefined ? gas : this.bedarf + (gas - this.bedarf) * (1 - Math.exp(-dt / (gas > this.bedarf ? 0.12 : 0.9)));
    const d = weich((Math.max(this.bedarf, gas) - 0.42) / 0.45), reiseR = p.reise || 0.42;

    // --- Gangwahl
    this.bremsT = e.bremse && e.modus === 'fahrt' ? this.bremsT + dt : 0;
    if (!this.gewaehlt) { this.gang = this.besterGang(v, L * reiseR); this.gewaehlt = true; }
    let rad = this.drehzahl(this.gang, v);
    if (!this.s) {
      if (this.hand && this.hand.gang != null) { if (this.hand.gang !== this.gang) this.schalten(this.hand.gang, ev); }
      else if (this.bremsT > 0 && !(this.hand && this.hand.rpm)) {
        // Bremsen: Gang für Gang zurück, damit der Motor beim Loslassen sofort zieht
        if (this.bremsT > 0.15 && this.gang > 0 && rad < L * 0.42 && this.seit > 0.4 && this.drehzahl(this.gang - 1, v) < L * 0.72) this.schalten(this.gang - 1, ev);
      } else if (!(this.hand && this.hand.rpm)) {
        const rauf = L * misch(reiseR + 0.14, p.schaltpunkt || 0.96, d), runter = L * misch(reiseR - 0.15, 0.5, d), nachRunter = L * misch(reiseR + 0.09, 0.88, d), pause = misch(1.5, 0.42, d);
        if (rad > rauf && this.gang < G.i.length - 1 && (this.seit > pause || (rad > L * 0.985 && this.seit > 0.24))) {
          let z = this.gang + 1; while (z < G.i.length - 1 && this.drehzahl(z, v) > rauf * 0.97) z++;
          this.schalten(z, ev);
        } else if (rad < runter && this.gang > 0 && this.seit > (boost && d > 0.6 ? 0.2 : pause)) {
          let z = this.gang; while (z > 0 && this.drehzahl(z - 1, v) < nachRunter && (d > 0.6 || z === this.gang)) z--;
          if (z !== this.gang) this.schalten(z, ev);
        }
      }
      rad = this.drehzahl(this.gang, v);
    }

    // --- Drehzahl: an die Räder gekoppelt, während des Schaltens gleitet sie zum neuen Gang
    let ziel = this.hand && this.hand.rpm ? this.hand.rpm : Math.max(p.leer, rad), last = this.gas;
    // ruhige Fahrt nahe der Höchstgeschwindigkeit: hörbar kein Dauer-Begrenzer, der Gang „klingt“ etwas länger übersetzt
    if (!(this.hand && this.hand.rpm)) { const g = L * 0.7; if (ziel > g) ziel = misch(g + (ziel - g) * 0.4, Math.min(ziel, L * 0.985), d); }
    if (this.s) {
      const s = this.s, k = (s.t += dt) / s.dauer, u = weich(k), trenn = G.art === 'hand' || G.art === 'automatisiert';
      ziel = misch(s.von, ziel, u);
      if (s.hoch) last *= trenn ? (k < 0.72 ? 0.04 : misch(0.04, 1, (k - 0.72) / 0.28)) : 1 - (G.art === 'wandler' ? 0.45 : G.art === 'lst' ? 0.25 : 0.6) * Math.sin(Math.PI * begrenze(k, 0, 1));
      else { last = Math.max(last * (trenn ? 0.3 : 0.7), (G.art === 'wandler' ? 0.35 : 0.6) * Math.sin(Math.PI * begrenze(k * 1.1, 0, 1))); ziel *= 1 + 0.03 * Math.sin(Math.PI * begrenze(k, 0, 1)); }
      if (k >= 1) this.s = null;
    }
    const tc = this.s ? 0.012 : e.modus === 'stand' ? 0.12 : 0.03;
    this.rpm += (ziel - this.rpm) * (1 - Math.exp(-dt / tc)); this.last = begrenze(last, 0, 1);
    return { rpm: this.rpm, last: this.last, gang: this.gang + 1, ereignisse: ev };
  }
}
