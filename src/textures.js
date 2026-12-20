// Prozedurale Texturen in hoher Auflösung (werden beim Start einmal berechnet).
import * as THREE from 'three';

// schneller Zufall mit Startwert
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
    return ((s >>> 0) % 1000000) / 1000000;
  };
}

// kachelbares Wertrauschen auf einem Raster (gx × gy Zellen), Rückgabe Float32Array w×h
function valueNoise(w, h, gx, gy, seed) {
  const r = rng(seed);
  const grid = new Float32Array(gx * gy);
  for (let i = 0; i < grid.length; i++) grid[i] = r();
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = (y / h) * gy;
    const y0 = Math.floor(fy), ty = fy - y0;
    const sy = ty * ty * (3 - 2 * ty);
    const r0 = (y0 % gy) * gx, r1 = ((y0 + 1) % gy) * gx;
    for (let x = 0; x < w; x++) {
      const fx = (x / w) * gx;
      const x0 = Math.floor(fx), tx = fx - x0;
      const sx = tx * tx * (3 - 2 * tx);
      const c0 = x0 % gx, c1 = (x0 + 1) % gx;
      const a = grid[r0 + c0] + (grid[r0 + c1] - grid[r0 + c0]) * sx;
      const b = grid[r1 + c0] + (grid[r1 + c1] - grid[r1 + c0]) * sx;
      out[y * w + x] = a + (b - a) * sy;
    }
  }
  return out;
}

function fbm(w, h, octaves, seed) {
  const out = new Float32Array(w * h);
  let amp = 0.5, total = 0;
  for (const [gx, gy] of octaves) {
    const n = valueNoise(w, h, gx, gy, seed++);
    for (let i = 0; i < out.length; i++) out[i] += n[i] * amp;
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

// bilinear aus kleinem Feld lesen (kachelbar)
function sampler(field, fw, fh) {
  return (u, v) => {
    const x = u * fw - 0.5, y = v * fh - 0.5;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const tx = x - x0, ty = y - y0;
    const X0 = ((x0 % fw) + fw) % fw, X1 = (X0 + 1) % fw;
    const Y0 = ((y0 % fh) + fh) % fh, Y1 = (Y0 + 1) % fh;
    const a = field[Y0 * fw + X0], b = field[Y0 * fw + X1];
    const c = field[Y1 * fw + X0], d = field[Y1 * fw + X1];
    return (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
  };
}

const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function toTexture(canvas, srgb, maxAniso) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/**
 * Asphalt mit eingearbeiteten Markierungen.
 * opts: width (m, quer), period (m, längs, kachelbar), xMin (m), solid: [{x,w}], dashed: [{x,w}],
 *       dashLen (m), lanes: [Mitte der Spuren] für Reifenspuren, shoulders: [{x0,x1}]
 */
export function asphaltTexture(opts, maxAniso) {
  const W = opts.px || 2048, H = opts.px || 2048;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  const d = img.data;

  // großflächige Flecken (kachelbar längs)
  const fw = 256, fh = 256;
  const patches = sampler(fbm(fw, fh, [[8, 8], [20, 20], [48, 48]], 11), fw, fh);
  const paintWear = sampler(fbm(fw, fh, [[40, 40], [90, 90]], 29), fw, fh);
  const r = rng(1234);

  const mPerPxX = opts.width / W;
  const mPerPxZ = opts.period / H;

  // Spalten-Eigenschaften vorberechnen: Reifenspuren, Standstreifen, Markierungen
  const wearX = new Float32Array(W);
  const shoulderX = new Float32Array(W);
  const solidX = new Float32Array(W);
  const dashX = new Float32Array(W);
  const edgeX = new Float32Array(W);  // heller Saum neben den durchgezogenen Linien
  const edge = 1.2 * mPerPxX; // weiche Kante ~1 Pixel
  for (let x = 0; x < W; x++) {
    const mx = opts.xMin + (x + 0.5) * mPerPxX;
    let w = 0;
    for (const lc of opts.lanes) {
      for (const off of [-0.86, 0.86]) {
        const dd = (mx - (lc + off)) / 0.32;
        w += Math.exp(-dd * dd);
      }
      const dc = (mx - lc) / 0.25;
      w -= 0.35 * Math.exp(-dc * dc); // Mitte der Spur: Ölstreifen dunkler (negativ = dunkel)
    }
    wearX[x] = w;
    for (const s of opts.shoulders) if (mx > s.x0 && mx < s.x1) shoulderX[x] = 1;
    for (const s of opts.solid) {
      const a = smooth(s.x - s.w / 2 - edge, s.x - s.w / 2 + edge, mx) * (1 - smooth(s.x + s.w / 2 - edge, s.x + s.w / 2 + edge, mx));
      solidX[x] = Math.max(solidX[x], a);
      const dd = (mx - s.x) / 0.9;
      edgeX[x] = Math.max(edgeX[x], Math.exp(-dd * dd) * (1 - a));
    }
    for (const s of opts.dashed) {
      const a = smooth(s.x - s.w / 2 - edge, s.x - s.w / 2 + edge, mx) * (1 - smooth(s.x + s.w / 2 - edge, s.x + s.w / 2 + edge, mx));
      dashX[x] = Math.max(dashX[x], a);
    }
  }
  const dashZ = new Float32Array(H);
  const edgeZ = 1.2 * mPerPxZ;
  for (let y = 0; y < H; y++) {
    const mz = (y + 0.5) * mPerPxZ;
    dashZ[y] = smooth(-edgeZ, edgeZ, mz) * (1 - smooth(opts.dashLen - edgeZ, opts.dashLen + edgeZ, mz));
  }

  for (let y = 0; y < H; y++) {
    const v = y / H;
    for (let x = 0; x < W; x++) {
      const u = x / W;
      const i = (y * W + x) * 4;
      // Grundton + Flecken
      let val = 64 + (patches(u * 1.5, v * 3) - 0.5) * 8;
      // Körnung: Gestein im Asphalt (Splitt hell, Poren dunkel)
      const gr = r();
      val += (gr - 0.5) * 24;
      if (gr > 0.982) val += 30;          // helle Splitter
      else if (gr < 0.016) val -= 22;     // dunkle Poren
      // Reifenspuren: poliert (etwas heller, glatter), Mitte der Spur dunkler (Öl)
      const wx = wearX[x];
      val += wx * 5;
      // Standstreifen: staubiger, heller; Ränder neben den Markierungen leicht heller
      val += shoulderX[x] * 8;
      val += edgeX[x] * 6;

      // Markierung, gleichmäßig abgenutzt: Körnung scheint durch
      let paint = Math.max(solidX[x], dashX[x] * dashZ[y]);
      if (paint > 0) {
        const wear = paintWear(u * 3, v * 2);
        // gleichmäßig abgefahren: Farbe dünner, Körnung und kleine Abplatzer scheinen durch
        let cover = 0.72 - (wear - 0.5) * 0.35 - Math.abs(gr - 0.5) * 0.5;
        if (gr < 0.07) cover *= 0.25;
        paint *= Math.min(1, Math.max(0, cover));
        val = val + (214 - val) * paint;
      }
      const vv = Math.max(0, Math.min(255, val));
      d[i] = vv - 1;
      d[i + 1] = vv;
      d[i + 2] = vv + 2 + (paint > 0 ? -4 * paint : 0);
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, true, maxAniso);
}

/** feine Oberflächenstruktur als Normal-Map (kachelbar) */
export function grainNormalTexture(size, strength, seed, maxAniso) {
  const r = rng(seed);
  const h = new Float32Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = r();
  // zweimal weichzeichnen
  const tmp = new Float32Array(size * size);
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let s = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          s += h[((y + dy + size) % size) * size + ((x + dx + size) % size)];
        }
        tmp[y * size + x] = s / 9;
      }
    }
    h.set(tmp);
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hx = h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)];
      const hy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
      let nx = -hx * strength, ny = -hy * strength, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * size + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, false, maxAniso);
}

/** Wiese: Grüntöne mit Flecken und Halmen */
export function grassTexture(size, maxAniso) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const patches = sampler(fbm(128, 128, [[4, 4], [9, 9], [20, 20]], 77), 128, 128);
  const r = rng(99);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = patches(x / size, y / size);
      const n = r();
      const i = (y * size + x) * 4;
      // trockenere und sattere Stellen
      const dry = smooth(0.55, 0.8, p);
      let R = 62 + dry * 38 + (n - 0.5) * 30;
      let G = 92 + dry * 22 + (n - 0.5) * 36 - (p < 0.35 ? 10 : 0);
      let B = 40 + dry * 10 + (n - 0.5) * 18;
      img.data[i] = R; img.data[i + 1] = G; img.data[i + 2] = B; img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, true, maxAniso);
}

/** kachelbares Rauschen für die Fahrbahn (R grob, G mittel, B fein, A Flecken); wird über die absolute Streckenposition gelesen */
export function roadNoiseTexture(size = 256) {
  const a = fbm(size, size, [[4, 4], [8, 8]], 71);
  const b = fbm(size, size, [[12, 12], [24, 24]], 83);
  const c = fbm(size, size, [[48, 48], [96, 96]], 97);
  const d = fbm(size, size, [[6, 6], [14, 14], [30, 30]], 131);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = a[i] * 255; data[i * 4 + 1] = b[i] * 255; data[i * 4 + 2] = c[i] * 255; data[i * 4 + 3] = d[i] * 255;
  }
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
