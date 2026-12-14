// 2D-Effekte über dem 3D-Bild: Tempostreifen am Rand, Konfetti, Lichtblitz.

const CONFETTI_COLORS = ['#ffffff', '#F2C230', '#2f6bff', '#ff3a4a', '#0B4E93', '#7fd3ff'];

export class Overlay {
  constructor(stage) {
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

  /** Lichtblitz (Haarscharf) */
  doFlash(strength = 0.5, rgb = '255,255,255') { this.flash = Math.max(this.flash, strength); this.flashColor = rgb; }

  /** Konfetti von oben (Polizei abgehängt) */
  burst(n = 140) {
    for (let i = 0; i < n; i++) {
      this.confetti.push({
        x: this.w * (0.1 + Math.random() * 0.8), y: this.h * (0.28 + Math.random() * 0.06),
        vx: (Math.random() - 0.5) * 520, vy: -260 - Math.random() * 420,
        r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 14,
        w: 6 + Math.random() * 6, h: 3 + Math.random() * 4,
        c: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0], t: 0, life: 2.2 + Math.random() * 1.2,
      });
    }
  }

  clear() { this.confetti.length = 0; this.lines.length = 0; this.flash = 0; }

  /** speed: 0..1 (Anteil vom Höchsttempo), active: Tempostreifen zeigen */
  update(dt, speed, active) {
    const g = this.g, W = this.w, H = this.h;
    g.clearRect(0, 0, W, H);
    const any = this.lines.length || this.confetti.length || this.flash > 0.001;
    if (!any && !(active && speed > 0.05)) return;

    // Tempostreifen: entstehen am Bildrand und fliegen nach außen, dichter mit dem Tempo
    const cx = W / 2, cy = H * 0.4;
    if (active) {
      let n = (4 + speed * speed * 70) * dt;
      while (n > 0) {
        if (Math.random() < n) {
          let a = Math.random() * Math.PI * 2;
          if (Math.sin(a) > 0.75) a = Math.PI - a;          // nicht direkt über dem Auto
          this.lines.push({ a, d: 0.42 + Math.random() * 0.28, v: 0.9 + speed * 1.3, len: 0.05 + speed * 0.12, t: 0 });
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
      const alpha = Math.min(1, l.t * 8) * (0.06 + speed * 0.2);
      g.strokeStyle = `rgba(255,255,255,${alpha})`;
      g.lineWidth = 1 + speed * 1.4;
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
      p.vy += 620 * dt; p.vx *= Math.exp(-1.6 * dt); p.vy = Math.min(p.vy, 260);
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.r);
      g.scale(1, Math.abs(Math.cos(p.r * 1.7)) * 0.8 + 0.2);   // flattert
      g.globalAlpha = Math.min(1, (p.life - p.t) * 2);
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
