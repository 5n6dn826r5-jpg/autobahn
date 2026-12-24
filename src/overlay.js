// 2D-Effekte über dem 3D-Bild: Tempostreifen am Rand, Konfetti, Lichtblitz.

const CONFETTI_COLORS = ['#FFFFFF', '#D9DDE3', '#FF2438', '#F2C230'];   // Palette aus dem Logo

export class Overlay {
  constructor(stage) {
    this.stage = stage;
    this.c = document.createElement('canvas');
    this.c.id = 'fx2d';
    stage.insertBefore(this.c, stage.querySelector('#hud'));
    this.g = this.c.getContext('2d');
    this.lines = [];
    this.confetti = [];
    this.flash = 0;
    this.flashColor = '255,255,255';
    this.resize();
  }

  resize() {
    const r = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = this.c.clientWidth; this.h = this.c.clientHeight;
    this.c.width = Math.round(this.w * r); this.c.height = Math.round(this.h * r);
    this.g.setTransform(r, 0, 0, r, 0, 0);
  }

  /** „Bewegung reduzieren“ (Einstellung oder System, main.js setzt .rm): kein Blitz, kein Konfetti, keine Streifen */
  get ruhig() { return this.stage.classList.contains('rm'); }

  /** Lichtblitz (Haarscharf) */
  doFlash(strength = 0.5, rgb = '255,255,255') { if (this.ruhig) return; this.flash = Math.max(this.flash, strength); this.flashColor = rgb; }

  /** kleiner Konfetti-Knall oben im Himmel (Polizei abgehängt), fällt nicht über die Straße */
  burst(n = 46) {
    if (this.ruhig) return;
    for (let i = 0; i < n; i++) {
      this.confetti.push({
        x: this.w * (0.2 + Math.random() * 0.6), y: this.h * (0.24 + Math.random() * 0.03),
        vx: (Math.random() - 0.5) * 460, vy: -120 - Math.random() * 220,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 14,
        w: 5 + Math.random() * 5, h: 3 + Math.random() * 3,
        c: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0], t: 0, life: 0.8 + Math.random() * 0.4,
      });
    }
  }

  clear() { this.confetti.length = 0; this.lines.length = 0; this.flash = 0; }

  /** speed: 0..1 (plus etwas bei Nitro), active: Tempostreifen zeigen */
  update(dt, speed, active) {
    speed = Math.min(1.25, speed);
    if (this.ruhig) { active = false; if (this.lines.length || this.confetti.length || this.flash) this.clear(); }
    const g = this.g, W = this.w, H = this.h;
    g.clearRect(0, 0, W, H);
    const any = this.lines.length || this.confetti.length || this.flash > 0.001;
    if (!any && !(active && speed > 0.05)) return;

    // Tempostreifen: entstehen am Bildrand und fliegen nach außen, dichter mit dem Tempo
    const cx = W / 2, cy = H * 0.4;
    if (active) {
      // nur am äußeren Rand, damit Straße und Auto frei bleiben
      let n = (2 + speed * speed * 26) * dt;
      while (n > 0) {
        if (Math.random() < n) {
          let a = Math.random() * Math.PI * 2;
          if (Math.sin(a) > 0.55) a = Math.PI - a;          // nicht über dem Auto und der Straße unten
          this.lines.push({ a, d: 0.66 + Math.random() * 0.18, v: 0.9 + speed * 1.1, len: 0.04 + speed * 0.08, t: 0 });
        }
        n -= 1;
      }
    }
    const rx = W * 0.62, ry = H * 0.6;
    g.lineCap = 'round';
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.t += dt; l.d += l.v * dt;
      if (l.d > 1.1) { this.lines.splice(i, 1); continue; }
      const ca = Math.cos(l.a), sa = Math.sin(l.a);
      const alpha = Math.min(1, l.t * 8) * (0.05 + speed * 0.12);
      g.strokeStyle = `rgba(255,255,255,${alpha})`;
      g.lineWidth = 1 + speed * 0.8;
      g.beginPath();
      g.moveTo(cx + ca * l.d * rx, cy + sa * l.d * ry);
      g.lineTo(cx + ca * (l.d + l.len) * rx, cy + sa * (l.d + l.len) * ry);
      g.stroke();
    }

    // Konfetti
    for (let i = this.confetti.length - 1; i >= 0; i--) {
      const p = this.confetti[i];
      p.t += dt;
      if (p.t > p.life || p.y > H + 20) { this.confetti.splice(i, 1); continue; }
      p.vy += 420 * dt; p.vx *= Math.exp(-2.2 * dt); p.vy = Math.min(p.vy, 160);
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.scale(1, Math.abs(Math.cos(p.r * 1.7)) * 0.8 + 0.2);   // flattert
      g.globalAlpha = Math.min(0.9, (p.life - p.t) * 3);
      g.fillStyle = p.c;
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      g.restore();
    }

    // Blitz
    if (this.flash > 0.001) {
      g.fillStyle = `rgba(${this.flashColor},${this.flash})`;
      g.fillRect(0, 0, W, H);
      this.flash *= Math.exp(-7 * dt);
    }
  }
}
