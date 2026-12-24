// Gleichmäßiger Bildtakt: zeichnet jedes Bild bis etwa 90 Hz, darüber jedes zweite, dritte ... Bild des Bildschirms.
// Eine feste Zeitgrenze (früher 1/62 s) ließ auf 75 Hz nur 38 und auf 90 Hz nur 45 Bilder übrig.
const MAX_HZ = 91;
export class Bildtakt {
  constructor() { this.last = 0; this.drawn = 0; this.d = new Float32Array(40); this.n = 0; this.div = 1; this.k = 0; this.hz = 60; }
  /** now: Zeit aus requestAnimationFrame (ms). true = dieses Bild rechnen und zeichnen */
  tick(now) {
    const d = now - this.last; this.last = now;
    if (d > 2 && d < 60) {
      this.d[this.n++] = d;
      if (this.n === this.d.length) {
        this.n = 0;
        // kurze Abstände zeigen die echte Bildrate, lange sind ausgelassene Bilder
        this.hz = 1000 / Float32Array.from(this.d).sort()[10];
        this.div = Math.max(1, Math.ceil(this.hz / MAX_HZ - 0.03));
      }
    }
    this.k++;
    if (this.k < this.div && now - this.drawn < 15.9) return false;
    this.k = 0; this.drawn = now;
    return true;
  }
}
