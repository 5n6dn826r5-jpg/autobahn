// Bewuchs als gemalte Karten: Fichten, Laubbäume, Palmen, Büsche und Gräser einer Welt liegen in einem
// gemeinsamen Atlas (Farbe + Normalen, zur Laufzeit gezeichnet, keine Bilddateien) und werden mit einem
// einzigen Zeichenaufruf gesetzt. Die Karten drehen sich um die Hochachse zur Kamera; Licht, Gegenlicht und
// Selbstschatten rechnet der Shader aus den gemalten Normalen, deshalb passen sie zu jeder Tageszeit.
import * as THREE from 'three';

function rng(seed) {
  let s = (Math.floor(seed) * 2654435761) >>> 0 || 7;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Malfläche: Farbe (rgb), Deckung, Normale (x, y) und Verschattung je Pixel */
class Blatt {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.c = new Uint8ClampedArray(w * h * 4);
    this.n = new Uint8ClampedArray(w * h * 4);
  }
  /** Ausschnitt wählen (Pixel), alle Koordinaten danach 0..1 in diesem Feld */
  feld(x, y, w, h) { this.x0 = x; this.y0 = y; this.fw = w; this.fh = h; }
  /** kleines Blatt: gedrehte Raute mit weichem Rand; ao 0..1, nx/ny Normale */
  blatt(u, v, rx, ry, rot, r, g, b, nx, ny, ao) {
    const px = this.x0 + u * this.fw, py = this.y0 + v * this.fh;
    const m = Math.max(rx, ry) + 1;
    const xa = Math.max(this.x0 + 1, Math.floor(px - m)), xb = Math.min(this.x0 + this.fw - 2, Math.ceil(px + m));
    const ya = Math.max(this.y0 + 1, Math.floor(py - m)), yb = Math.min(this.y0 + this.fh - 1, Math.ceil(py + m));
    const cs = Math.cos(rot), sn = Math.sin(rot), W = this.w, C = this.c, N = this.n;
    const R = r * 255, G = g * 255, B = b * 255, NX = (nx * 0.5 + 0.5) * 255, NY = (ny * 0.5 + 0.5) * 255, AO = ao * 255;
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const dx = x - px, dy = y - py;
      const a = Math.abs(dx * cs + dy * sn) / rx, q = Math.abs(-dx * sn + dy * cs) / ry;
      const d = a * a * 0.55 + a * 0.45 + q;            // spitz an den Enden
      if (d > 1.15) continue;
      const k = d < 0.8 ? 1 : (1.15 - d) / 0.35;
      const i = (y * W + x) * 4, o = C[i + 3] / 255, f = o <= 0 ? 1 : k;
      C[i] += (R - C[i]) * f; C[i + 1] += (G - C[i + 1]) * f; C[i + 2] += (B - C[i + 2]) * f;
      N[i] += (NX - N[i]) * f; N[i + 1] += (NY - N[i + 1]) * f; N[i + 2] += (AO - N[i + 2]) * f;
      C[i + 3] = Math.max(C[i + 3], k * 255);
    }
  }
  /** Ast oder Stamm: Linie mit Dicke (Feldbreiten), runde Schattierung */
  ast(u0, v0, u1, v1, w0, w1, col, ao = 0.75) {
    const n = Math.ceil(Math.hypot((u1 - u0) * this.fw, (v1 - v0) * this.fh) / 1.5) + 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, w = (w0 + (w1 - w0) * t) * this.fw, px = this.x0 + (u0 + (u1 - u0) * t) * this.fw, py = this.y0 + (v0 + (v1 - v0) * t) * this.fh;
      const y = Math.round(py);
      if (y <= this.y0 || y >= this.y0 + this.fh) continue;
      for (let x = Math.floor(px - w); x <= Math.ceil(px + w); x++) {
        if (x <= this.x0 || x >= this.x0 + this.fw - 1) continue;
        const q = (x - px) / Math.max(0.5, w), k = clamp((1 - Math.abs(q)) * w + 0.5, 0, 1);
        if (k <= 0) continue;
        const f = 0.8 + 0.25 * Math.sin(x * 1.7 + y * 0.35) * Math.sin(y * 0.9);
        for (const yy of [y, y + 1]) {
          if (yy >= this.y0 + this.fh) continue;
          const j = (yy * this.w + x) * 4;
          this.c[j] = col[0] * 255 * f; this.c[j + 1] = col[1] * 255 * f; this.c[j + 2] = col[2] * 255 * f;
          this.n[j] = (q * 0.45 + 0.5) * 255; this.n[j + 1] = 140; this.n[j + 2] = ao * 255;
          this.c[j + 3] = Math.max(this.c[j + 3], k * 255);
        }
      }
    }
  }
  /** Farbe unter durchsichtigen Stellen auffüllen: keine dunklen Säume in den Verkleinerungsstufen */
  fuellen(x, y, w, h) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { const k = (j * this.w + i) * 4; if (this.c[k + 3] > 200) { r += this.c[k]; g += this.c[k + 1]; b += this.c[k + 2]; n++; } }
    if (!n) return;
    r /= n; g /= n; b /= n;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
      const k = (j * this.w + i) * 4;
      if (this.c[k + 3] < 8) { this.c[k] = r; this.c[k + 1] = g; this.c[k + 2] = b; this.n[k] = 128; this.n[k + 1] = 160; this.n[k + 2] = 150; }
    }
  }
}

// ---------------------------------------------------------------- Pflanzen (Farben linear gedacht, als sRGB-Bytes gespeichert)
/** Nadelbaum: überhängende Astetagen von unten nach oben, hinten vor vorne */
function* nadel(B, S, seed, o = {}) {
  const R = rng(seed), dark = o.dark || [0.13, 0.22, 0.15], tip = o.tip || [0.34, 0.45, 0.24], sp = S.w / 256;
  const tiers = o.tiers || 30, rad = o.rad || 0.46, sparse = o.sparse || 1;
  B.ast(0.5, 0.03, 0.5, 0.995, 0.004, 0.028, o.trunk || [0.3, 0.22, 0.17], 0.6);
  for (let i = tiers; i >= 0; i--) {
    yield;
    const t = i / tiers, y0 = 0.025 + t * 0.9, L0 = rad * (0.05 + Math.pow(t, 0.86) * 0.95) * (1 - 0.18 * Math.max(0, t - 0.86) / 0.14);
    const n = Math.round((7 + t * 9) * sparse);
    const br = [];
    for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + R() * 0.7; br.push({ x: Math.sin(a), z: Math.cos(a), L: L0 * (0.68 + R() * 0.42), y: y0 + (R() - 0.5) * 0.018 }); }
    br.sort((a, b) => a.z - b.z);
    for (const q of br) {
      const droop = (o.droop ?? 0.055) * (0.5 + t) * (0.8 + R() * 0.5), steps = Math.max(3, Math.round(q.L * 46));
      for (let s = 0; s <= steps; s++) {
        const f = s / steps, x = 0.5 + q.x * q.L * f;
        const y = q.y + droop * f * f + Math.max(0, q.z) * 0.02 * f + (f > 0.85 ? -(f - 0.85) * 0.05 : 0);
        const wd = (1 - f * 0.55) * (0.02 + 0.02 * t);
        for (let m = 0; m < 3; m++) {
          const ju = (R() - 0.5) * wd, jv = (R() - 0.3) * wd * 0.62;
          const light = clamp(f * 0.75 + 0.18 - jv * 9 + (q.z > 0 ? 0.08 : -0.12) + (R() - 0.5) * 0.4, 0, 1);
          const v = 0.82 + R() * 0.36;
          B.blatt(x + ju, y + jv, (3 + R() * 3.4) * sp, (1.0 + R() * 0.8) * sp, q.x * 0.55 + (R() - 0.5) * 1.3 + 0.5 * Math.sign(q.x),
            (dark[0] + (tip[0] - dark[0]) * light) * v, (dark[1] + (tip[1] - dark[1]) * light) * v, (dark[2] + (tip[2] - dark[2]) * light) * v,
            clamp(q.x * 0.72 + (R() - 0.5) * 0.5, -1, 1), clamp(0.42 - jv * 8 + (R() - 0.5) * 0.4, -1, 1),
            clamp(0.34 + f * 0.6 - jv * 7 + (q.z < 0 ? -0.18 : 0), 0.12, 1));
        }
      }
    }
  }
  // Spitze
  for (let k = 0; k < 16; k++) B.blatt(0.5 + (R() - 0.5) * 0.014, 0.012 + k * 0.0035, 2.2 * sp, 1.1 * sp, Math.PI / 2 + (R() - 0.5) * 0.9, tip[0], tip[1], tip[2], (R() - 0.5), 0.5, 1);
}

/** Laubbaum oder Busch: Blattballen im Raum, von hinten nach vorne */
function* laub(B, S, seed, o = {}) {
  const R = rng(seed), sp = S.w / 512 * (o.leaf || 1);
  const dark = o.dark || [0.15, 0.22, 0.09], tip = o.tip || [0.5, 0.57, 0.22];
  const cx = 0.5, cy = o.cy ?? 0.43, rx = o.rx ?? 0.37, ry = o.ry ?? 0.37, bark = o.bark || [0.34, 0.29, 0.24];
  if (!o.bush) {
    B.ast(0.5, 0.995, 0.5 + (R() - 0.5) * 0.03, 0.5, 0.02, 0.012, bark, 0.5);
    for (let k = 0; k < 7; k++) { const a = -Math.PI * (0.14 + 0.72 * (k + R() * 0.6) / 7), l = 0.2 + R() * 0.12; B.ast(0.5, 0.68 - R() * 0.16, 0.5 + Math.cos(a) * l, 0.62 + Math.sin(a) * l * 1.15, 0.009, 0.003, bark, 0.45); }
  }
  const cl = [];
  const N = o.clusters || 46;
  for (let i = 0; i < N; i++) {
    // Punkte auf Kugelschalen (goldener Winkel), gestört: unruhiger Umriss statt Kugel
    const f = (i + 0.5) / N, th = i * 2.39996 + R() * 0.7, yy = 1 - 2 * f, rr = Math.sqrt(1 - yy * yy), sh = 0.42 + R() * 0.46;
    const r = (0.085 + R() * 0.06) * (o.ball || 1);
    cl.push({ x: clamp(cx + Math.cos(th) * rr * rx * sh, r * 1.12 + 0.01, 0.99 - r * 1.12), y: Math.max(cy - yy * ry * sh * (yy < 0 ? 0.95 : 1), r * 1.15 + 0.012), z: Math.sin(th) * rr * sh, r, h: R() });
  }
  cl.sort((a, b) => a.z - b.z);
  const per = o.leaves || 190, asp = S.w / S.h;
  for (const c of cl) {
    yield;
    for (let k = 0; k < per; k++) {
      // von hinten nach vorne ohne Sortieren: z wächst mit k
      const z = -0.75 + 1.7 * (k / per), q = Math.sqrt(Math.max(0, 1 - z * z)), a = R() * Math.PI * 2, rr = Math.pow(R(), 0.42) * (0.94 + R() * 0.2) * Math.max(0.35, q);
      const lx = Math.cos(a) * rr, ly = Math.sin(a) * rr;
      const u = c.x + lx * c.r, v = c.y - ly * c.r * asp;
      const up = ly * 0.75 + (cy - v) / ry * 0.35, out = clamp(0.5 + c.z * 0.34 + z * 0.3, 0, 1);
      const light = clamp(0.24 + up * 0.45 + out * 0.3 + (R() - 0.5) * 0.5, 0, 1), vv = 0.8 + R() * 0.34 + (c.h - 0.5) * 0.22;
      const s = (1.7 + R() * 1.7) * sp;
      B.blatt(u, v, s * 1.35, s * 0.85, R() * 3.14,
        (dark[0] + (tip[0] - dark[0]) * light) * vv, (dark[1] + (tip[1] - dark[1]) * light) * vv, (dark[2] + (tip[2] - dark[2]) * light) * vv,
        clamp(lx * 0.72 + (u - cx) / rx * 0.42 + (R() - 0.5) * 0.4, -1, 1), clamp(ly * 0.72 + (cy - v) / ry * 0.32 + (R() - 0.5) * 0.35, -1, 1),
        clamp(0.3 + out * 0.45 + up * 0.36, 0.1, 1));
    }
  }
}

/** Fächer aus Halmen: Gras, trockene Büschel, Schilf */
function* halme(B, S, seed, o = {}) {
  const R = rng(seed), n = o.n || 130, dark = o.dark || [0.2, 0.28, 0.1], tip = o.tip || [0.58, 0.6, 0.28], sp = S.w / 256;
  const list = Array.from({ length: n }, () => ({ x: 0.08 + R() * 0.84, z: R(), h: 0.35 + Math.pow(R(), 0.8) * 0.6, l: (R() - 0.5) * (o.lean ?? 0.34) }));
  list.sort((a, b) => a.z - b.z);
  let nr = 0;
  for (const q of list) {
    if (++nr % 16 === 0) yield;
    const edge = 1 - Math.pow(Math.abs(q.x - 0.5) * 2, 3) * 0.6, H = q.h * edge * (o.high || 0.95), steps = Math.max(6, Math.round(H * S.h / 3.2));
    const vv = 0.78 + q.z * 0.36, dry = R() < (o.dry ?? 0.25) ? 1 : 0;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps, k = clamp(f * 1.05, 0, 1), x = q.x + q.l * f * f, y = 1 - H * (f - 0.14 * f * f * Math.abs(q.l) * 4);
      const c = [0, 1, 2].map((i) => (dark[i] + (tip[i] - dark[i]) * k) * vv);
      if (dry) { c[0] = c[0] * 1.25 + 0.05; c[1] *= 1.04; }
      B.blatt(x, y, 3.0 * sp, (1.35 - f * 0.75) * sp, Math.PI / 2 - q.l * f * 2.2, c[0], c[1], c[2], clamp(q.l * 1.6, -1, 1), 0.72, clamp(0.3 + f * 0.75, 0, 1));
    }
    if (o.bloom && R() < o.bloom) { const y = 1 - H * 0.98; const bc = o.bloomCol[Math.floor(R() * o.bloomCol.length)]; for (let m = 0; m < 5; m++) B.blatt(q.x + q.l + (R() - 0.5) * 0.02, y + (R() - 0.5) * 0.02, 2.6 * sp, 2.2 * sp, R() * 3, bc[0], bc[1], bc[2], 0, 0.7, 1); }
  }
}

/** Palme: gebogener Stamm, gefiederte Wedel */
function* palme(B, S, seed) {
  const R = rng(seed), lean = (R() - 0.5) * 0.18, top = [0.5 + lean, 0.3], sp = S.w / 512;
  let px = 0.5, py = 0.995;
  for (let i = 1; i <= 26; i++) { const t = i / 26, x = 0.5 + lean * t * t, y = 0.995 - (0.995 - top[1]) * t; B.ast(px, py, x, y, 0.0165 - t * 0.005 + (i % 2 ? 0.002 : 0), 0.0165 - t * 0.005, i % 2 ? [0.52, 0.41, 0.29] : [0.42, 0.33, 0.23], 0.85); px = x; py = y; }
  const fr = Array.from({ length: 24 }, (_, i) => ({ a: i * 2.39996 + R() * 0.4, e: 0.95 - (i / 24) * 1.65 + (R() - 0.5) * 0.2, L: 0.36 + R() * 0.09 }));
  fr.sort((a, b) => Math.cos(a.a) - Math.cos(b.a));
  for (const f of fr) {
    yield;
    const hx = Math.sin(f.a), z = Math.cos(f.a), n = 30, dry = f.e < -0.45;
    for (let s = 1; s <= n; s++) {
      const t = s / n, x = top[0] + hx * f.L * t * Math.cos(f.e * 0.6), y = top[1] - Math.sin(f.e) * f.L * t * 0.72 + 0.32 * t * t * f.L * (1.25 - f.e * 0.25);
      const ll = 0.062 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.1)) + 0.012;
      for (const sd of [-1, 1]) for (let m = 0; m < 5; m++) {
        const g = m / 4, lx = x + sd * ll * g * (0.35 + 0.5 * Math.abs(z)) + hx * ll * g * 0.5, ly = y + ll * g * (0.85 + 0.2 * sd * hx);
        const light = clamp(0.42 + (z > 0 ? 0.15 : -0.1) + (1 - g) * 0.25 + (R() - 0.5) * 0.3 + f.e * 0.2, 0, 1), c = dry ? [0.46 + light * 0.16, 0.37 + light * 0.12, 0.2] : [0.15 + light * 0.3, 0.24 + light * 0.3, 0.1 + light * 0.1];
        B.blatt(lx, ly, 4.6 * sp, 1.25 * sp, Math.atan2(0.9, sd * 0.5 + hx * 0.6), c[0], c[1], c[2], clamp(hx * 0.6 + sd * 0.2, -1, 1), clamp(0.55 - g * 0.3, -1, 1), clamp(0.55 + light * 0.5 - (dry ? 0.15 : 0), 0, 1));
      }
    }
  }
}

const FICHTE = { }, TANNE = { dark: [0.12, 0.2, 0.17], tip: [0.27, 0.4, 0.27], tiers: 26, rad: 0.42, droop: 0.035 }, LAERCHE = { dark: [0.2, 0.27, 0.13], tip: [0.47, 0.52, 0.22], tiers: 24, sparse: 0.72, rad: 0.42 };
const BUCHE = {}, EICHE = { dark: [0.13, 0.19, 0.08], tip: [0.42, 0.5, 0.2], rx: 0.42, ry: 0.33, cy: 0.4, clusters: 48, ball: 1.05 }, BIRKE = { dark: [0.22, 0.29, 0.11], tip: [0.64, 0.63, 0.26], rx: 0.27, ry: 0.41, cy: 0.45, clusters: 40, ball: 0.85, bark: [0.74, 0.73, 0.7], leaf: 0.9 };
const BUSCH = { bush: true, cy: 0.62, rx: 0.36, ry: 0.42, clusters: 26, leaves: 90, ball: 1.45, leaf: 1.9 };
const WACHOLDER = { ...BUSCH, dark: [0.12, 0.17, 0.1], tip: [0.36, 0.42, 0.25], leaf: 1.6 }, TROCKEN = { ...BUSCH, dark: [0.29, 0.25, 0.16], tip: [0.62, 0.55, 0.35], leaf: 1.2, leaves: 110, ry: 0.34, cy: 0.68 };

// Belegung je Welt: Name -> [Feldspalte, Feldzeile, Breite, Höhe] in 256er-Feldern des 8x4-Rasters, Malroutine
const LAUB = (o, s) => (B, S) => laub(B, S, s, o), NADEL = (o, s) => (B, S) => nadel(B, S, s, o), HALM = (o, s) => (B, S) => halme(B, S, s, o);
const GRAS = { n: 150, dark: [0.15, 0.23, 0.08], tip: [0.42, 0.5, 0.2], dry: 0.12 }, WIESE = { n: 130, dark: [0.16, 0.24, 0.08], tip: [0.46, 0.52, 0.22], dry: 0.16, bloom: 0.16, bloomCol: [[0.95, 0.93, 0.86], [0.96, 0.82, 0.24], [0.6, 0.46, 0.76]] };
export const SORTEN = {
  autobahn: {
    fichte1: [0, 0, 1, 2, NADEL(FICHTE, 11)], fichte2: [1, 0, 1, 2, NADEL({ ...FICHTE, rad: 0.4, tiers: 34 }, 23)], tanne: [2, 0, 1, 2, NADEL(TANNE, 37)],
    buche: [3, 0, 2, 2, LAUB(BUCHE, 5)], eiche: [5, 0, 2, 2, LAUB(EICHE, 17)], birke: [0, 2, 2, 2, LAUB(BIRKE, 29)],
    busch1: [2, 2, 1, 1, LAUB(BUSCH, 41)], busch2: [3, 2, 1, 1, LAUB({ ...BUSCH, dark: [0.13, 0.2, 0.09], tip: [0.44, 0.5, 0.2] }, 43)],
    gras1: [2, 3, 1, 1, HALM(GRAS, 51)], gras2: [3, 3, 1, 1, HALM(WIESE, 53)],
  },
  alpenpass: {
    fichte1: [0, 0, 1, 2, NADEL(FICHTE, 111)], fichte2: [1, 0, 1, 2, NADEL({ ...TANNE, rad: 0.36, tiers: 34 }, 123)], tanne: [2, 0, 1, 2, NADEL(TANNE, 137)], laerche: [3, 0, 1, 2, NADEL(LAERCHE, 139)],
    birke: [4, 0, 2, 2, LAUB(BIRKE, 129)],
    busch1: [2, 2, 1, 1, LAUB(BUSCH, 141)], busch2: [3, 2, 1, 1, LAUB({ ...WACHOLDER }, 143)],
    gras1: [2, 3, 1, 1, HALM(GRAS, 151)], gras2: [3, 3, 1, 1, HALM({ ...WIESE, bloom: 0.3 }, 153)],
  },
  duenenring: {
    palme1: [0, 0, 2, 2, (B, S) => palme(B, S, 3)], palme2: [2, 0, 2, 2, (B, S) => palme(B, S, 8)],
    akazie: [4, 0, 2, 2, LAUB({ dark: [0.24, 0.28, 0.15], tip: [0.52, 0.52, 0.28], rx: 0.43, ry: 0.17, cy: 0.3, clusters: 34, ball: 0.9, leaf: 0.8 }, 67)],
    busch1: [2, 2, 1, 1, LAUB(TROCKEN, 241)], busch2: [3, 2, 1, 1, LAUB(WACHOLDER, 243)],
    gras1: [2, 3, 1, 1, HALM({ n: 90, dark: [0.38, 0.31, 0.18], tip: [0.74, 0.64, 0.4], lean: 0.6, high: 0.8 }, 251)],
  },
  red_canyon: {
    wacholder: [0, 0, 2, 2, LAUB({ ...WACHOLDER, bush: false, cy: 0.52, ry: 0.42, clusters: 44, leaves: 190, ball: 1, leaf: 0.95 }, 81)],
    kiefer: [2, 0, 2, 2, LAUB({ dark: [0.14, 0.21, 0.13], tip: [0.38, 0.44, 0.23], rx: 0.3, ry: 0.38, cy: 0.42, clusters: 34, ball: 0.8, leaf: 0.8, bark: [0.44, 0.28, 0.2] }, 83)],
    busch1: [2, 2, 1, 1, LAUB(WACHOLDER, 341)], busch2: [3, 2, 1, 1, LAUB(TROCKEN, 343)],
    gras1: [2, 3, 1, 1, HALM({ n: 80, dark: [0.4, 0.3, 0.17], tip: [0.76, 0.63, 0.38], lean: 0.55, high: 0.8 }, 351)],
  },
};

const FERTIG = new Map();       // zuletzt gemalte Atlanten (höchstens zwei): Zurückwechseln kostet nichts
/** Atlas einer Welt malen, in Zeitscheiben. px: Kantenlänge eines Feldes (256 hoch, 128 niedrig).
 *  Rückgabe { farbe, normal, felder, W, H, offen, sofort(), abbrechen() }; bis zum Ende sind die Texturen leer. */
export function pflanzenAtlas(welt, px = 256) {
  const S = SORTEN[welt];
  if (!S) return null;
  const key = welt + px;
  if (FERTIG.has(key)) { const a = FERTIG.get(key); FERTIG.delete(key); FERTIG.set(key, a); return a; }
  let cols = 0, rows = 0;
  for (const [x, y, w, h] of Object.values(S)) { cols = Math.max(cols, x + w); rows = Math.max(rows, y + h); }
  const W = cols * px, H = rows * px, felder = {};
  for (const [name, [x, y, w, h]] of Object.entries(S)) felder[name] = [x / cols, 1 - (y + h) / rows, w / cols, h / rows];
  const mk = (srgb) => {
    const t = new THREE.DataTexture(new Uint8Array(W * H * 4), W, H, THREE.RGBAFormat);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2;
    return t;
  };
  let job = (function* () {
    const B = new Blatt(W, H);
    for (const [x, y, w, h, malen] of Object.values(S)) {
      const f = { w: w * px, h: h * px };
      B.feld(x * px, y * px, f.w, f.h);
      yield* malen(B, f);
      B.fuellen(x * px, y * px, f.w, f.h);
      yield;
    }
    // Zeilen umdrehen (Texturen beginnen unten)
    for (const [t, d] of [[A.farbe, B.c], [A.normal, B.n]]) { for (let y = 0; y < H; y++) t.image.data.set(d.subarray(y * W * 4, (y + 1) * W * 4), (H - 1 - y) * W * 4); yield; }
    A.farbe.needsUpdate = true; yield; A.normal.needsUpdate = true;
  })(), stop = false;
  const weiter = (ms) => {
    if (!job || stop) return true;
    const end = performance.now() + ms;
    let r;
    do { r = job.next(); } while (!r.done && performance.now() < end);
    if (!r.done) return false;
    job = null; A.offen = false;
    FERTIG.set(key, A);
    while (FERTIG.size > 2) { const [k, alt] = FERTIG.entries().next().value; alt.farbe.dispose(); alt.normal.dispose(); FERTIG.delete(k); }
    return true;
  };
  const takt = () => { if (!weiter(7)) setTimeout(takt, 4); };
  const A = { farbe: mk(true), normal: mk(false), felder, W, H, offen: true, sofort() { weiter(1e9); }, abbrechen() { if (job && !stop) { stop = true; A.farbe.dispose(); A.normal.dispose(); } } };
  setTimeout(takt, 0);
  return A;
}

/** Material der Karten: dreht zur Kamera, Licht aus den gemalten Normalen, Gegenlicht scheint durch die Blätter */
export function pflanzenMaterial(atlas) {
  const mat = new THREE.MeshLambertMaterial({ map: atlas.farbe, alphaTest: 0.42, side: THREE.DoubleSide });
  mat.alphaToCoverage = true;                       // weiche Blattkanten über die vorhandene Kantenglättung
  const U = mat.userData.U = { uNorm: { value: atlas.normal }, uWind: { value: 0 }, uGlow: { value: 1 }, uSize: { value: new THREE.Vector2(atlas.W, atlas.H) }, uFar: { value: 150 }, uGrow: { value: 1 } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aFeld; attribute vec4 aArt;     // Atlasfeld; Spiegelung, Dichte (Verschattung unten), Wind, Reichweite (0 = immer)
uniform float uWind, uFar, uGrow; varying vec4 vPf; varying vec3 vPfR; varying vec2 vPfG; uniform vec2 uSize;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
  vMapUv = aFeld.xy + vec2(aArt.x > 0.0 ? uv.x : 1.0 - uv.x, uv.y) * aFeld.zw;`)
      .replace('#include <begin_vertex>', `
  vec3 pfR = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
  vec3 pfC = instanceMatrix[3].xyz;
  float pfS = uGrow;
  if (aArt.w > 0.0) { float d = -(modelViewMatrix * vec4(pfC, 1.0)).z; pfS *= 1.0 - smoothstep(aArt.w * 0.72, aArt.w, d); }
  float pfW = sin(uWind * 1.7 + pfC.x * 0.35 + pfC.z * 0.21) * 0.6 + sin(uWind * 3.1 + pfC.z * 0.5) * 0.4;
  vec3 transformed = pfR * (position.x * instanceMatrix[0][0] * pfS + pfW * aArt.z * uv.y * uv.y * instanceMatrix[1][1]) + vec3(0.0, position.y * instanceMatrix[1][1] * pfS, 0.0);
  vPf = vec4(uv, aArt.xy); vPfR = pfR; vPfG = aFeld.zw * uSize;`)
      .replace('#include <project_vertex>', `
  vec4 mvPosition = modelViewMatrix * vec4(pfC + transformed, 1.0);
  gl_Position = projectionMatrix * mvPosition;`)
      .replace('#include <worldpos_vertex>', '#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION )\n  vec4 worldPosition = modelMatrix * vec4(pfC + transformed, 1.0);\n#endif');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uNorm; uniform vec2 uSize; uniform float uGlow; varying vec4 vPf; varying vec3 vPfR; varying vec2 vPfG; float pfTr;`)
      .replace('#include <alphatest_fragment>', `
  { vec2 a = dFdx(vMapUv) * uSize, b = dFdy(vMapUv) * uSize; float lod = 0.5 * log2(max(dot(a, a), dot(b, b)) + 1e-6); diffuseColor.a *= 1.0 + clamp(lod, 0.0, 6.0) * 0.32;
    // Nachbarfelder des Atlas nicht durchscheinen lassen (kleine Stufen mitteln über die Feldgrenze)
    float gz = exp2(clamp(lod, 0.0, 7.0)) * 1.3; if (vPf.y > 1.0 - gz / vPfG.y || vPf.x < gz * 0.6 / vPfG.x || vPf.x > 1.0 - gz * 0.6 / vPfG.x) discard; }
  #include <alphatest_fragment>`)
      .replace('#include <normal_fragment_maps>', `
  vec3 pfN = texture2D(uNorm, vMapUv).xyz;
  vec2 pfXY = pfN.xy * 2.0 - 1.0; if (vPf.z < 0.0) pfXY.x = -pfXY.x;
  vec3 pfZ = vec3(-vPfR.z, 0.0, vPfR.x);
  vec3 pfW3 = normalize(vPfR * pfXY.x + vec3(0.0, pfXY.y, 0.0) + pfZ * -sqrt(max(0.05, 1.0 - dot(pfXY, pfXY) * 0.8)));
  normal = normalize((viewMatrix * vec4(pfW3, 0.0)).xyz);
  float pfLow = mix(1.0, smoothstep(0.02, 0.72, vPf.y + (pfN.z - 0.5) * 0.35), vPf.w);      // unten im Bestand dunkel
  diffuseColor.rgb *= 0.35 + 0.65 * pfN.z;
  pfTr = pfN.z * pfLow;`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin
        .replace(/RE_Direct\( directLight, geometryPosition/g, `{ float bk = saturate(dot(-geometryViewDir, directLight.direction)); directLight.color *= pfLow;
        reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor) * (bk * bk * 0.85 * uGlow + 0.16) * pfTr * vec3(1.1, 1.0, 0.55); }
        RE_Direct( directLight, geometryPosition`))
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.indirectDiffuse *= (0.45 + 0.55 * pfN.z) * mix(1.0, 0.5 + 0.5 * pfLow, vPf.w);');
  };
  mat.customProgramCacheKey = () => 'pflanze2';
  return mat;
}

/** Instanzen für bis zu max Karten (ein Zeichenaufruf). setzen(i, …) schreibt eine Karte. */
export function pflanzenInstanzen(atlas, mat, max) {
  const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0);
  const feld = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), art = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4);
  g.setAttribute('aFeld', feld); g.setAttribute('aArt', art);
  const m = new THREE.InstancedMesh(g, mat, max);
  m.setColorAt(0, new THREE.Color(1, 1, 1));
  m.count = 0; m.frustumCulled = false;
  for (const a of [feld, art, m.instanceMatrix, m.instanceColor]) a.setUsage(THREE.DynamicDrawUsage);
  const M = m.instanceMatrix.array, C = m.instanceColor.array, F = feld.array, A = art.array;
  m.userData.setzen = (i, x, y, z, w, h, f, spiegel, dichte, wind, weit, r, gg, b) => {
    const k = i * 16;
    M[k] = w; M[k + 1] = M[k + 2] = M[k + 3] = M[k + 4] = 0; M[k + 5] = h; M[k + 6] = M[k + 7] = M[k + 8] = M[k + 9] = 0; M[k + 10] = 1; M[k + 11] = 0; M[k + 12] = x; M[k + 13] = y; M[k + 14] = z; M[k + 15] = 1;
    const j = i * 4; F[j] = f[0]; F[j + 1] = f[1]; F[j + 2] = f[2]; F[j + 3] = f[3]; A[j] = spiegel; A[j + 1] = dichte; A[j + 2] = wind; A[j + 3] = weit;
    C[i * 3] = r; C[i * 3 + 1] = gg; C[i * 3 + 2] = b;
  };
  m.userData.fertig = (n) => {
    m.count = n;
    for (const [a, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3], [feld, 4], [art, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * s); a.needsUpdate = true; }
  };
  return m;
}
