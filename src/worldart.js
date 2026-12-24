// Gemalte Texturen der Welten: Horizontpanoramen (Alpen, Tokio, Dubai, Tafelberge), Fensterfassaden,
// neutrale Bodenkörnung und weiche Lichtkegel. Alles wird zur Laufzeit gezeichnet, es gibt keine Bilddateien.
import * as THREE from 'three';

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; };
}
// Zufallstafel statt Math.sin: die Panoramen brauchen Millionen Werte, so ist der Weltwechsel rund fünfmal schneller
const TAB = (() => { const r = rng(9176), t = new Float32Array(65536); for (let i = 0; i < t.length; i++) t[i] = r(); return t; })();
const h2 = (x, y) => TAB[(Math.imul(x | 0, 73856093) ^ Math.imul(y | 0, 19349663)) & 65535];
function noise2(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}
// nahtloses Rauschen rund um den Horizont (t = 0..1 einmal herum)
function ring(t, f, seed) { const a = t * Math.PI * 2; return noise2(Math.cos(a) * f + seed, Math.sin(a) * f + seed * 1.7); }
function ringFbm(t, f, oct, seed, ridged = false) {
  let v = 0, amp = 1, sum = 0;
  for (let o = 0; o < oct; o++) {
    let n = ring(t, f * (1 << o), seed + o * 13.1);
    if (ridged) n = 1 - Math.abs(2 * n - 1);
    v += n * amp; sum += amp; amp *= 0.5;
  }
  return v / sum;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

function canvasTex(c, { srgb = true, wrap = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = mip;
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.anisotropy = 4;
  return t;
}

// Panoramagröße: voll 4096 x 512, bei niedriger Grafik halb; K rechnet Pixelmaße der Malroutinen um
let W = 4096, H = 512, K = 1;

/** Relief rund um den Horizont: gefaltetes Rauschen mit talwärts laufenden Graten, w x h Felder, nahtlos in x */
function* relief(w, h, zellen, seed, okt = 5) {
  const F = new Float32Array(w * h);
  const N = (x, y, n) => {                                             // Rauschen mit Umlauf nach n Zellen
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, a0 = ((ix % n) + n) % n, a1 = (a0 + 1) % n;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy), a = h2(a0 + seed * 57, iy), b = h2(a1 + seed * 57, iy), c = h2(a0 + seed * 57, iy + 1), d = h2(a1 + seed * 57, iy + 1);
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  };
  for (let y = 0; y < h; y++) {
    if (y % 3 === 2) yield;
    for (let x = 0; x < w; x++) {
      const u = (x / w) * zellen, v = (y / h) * 2.1, q = (N(u * 0.5, v * 0.7 + 9, zellen >> 1) - 0.5) * 1.3;
      let s = 0, amp = 1, sum = 0, g = 1;
      for (let o = 0; o < okt; o++) {
        const f = 1 << o, dreh = (o & 1 ? 0.8 : -0.8) * v;             // Grate laufen abwechselnd nach links und rechts zu Tal
        let n = 1 - Math.abs(2 * N((u + q) * f + dreh, v * f * 0.62 + o * 7, zellen * f) - 1);
        n *= n; s += n * amp * g; sum += amp; g = 0.35 + 0.65 * n; amp *= 0.52;
      }
      F[y * w + x] = s / sum;
    }
  }
  return F;
}

/** Bergkette in drei Staffeln: vergletscherte Gipfel, graue Vorberge mit Baumgrenze, bewaldetes Ufer mit Matten */
function* paintAlps(g) {
  const img = g.getImageData(0, 0, W, H), D = img.data, w2 = W >> 1, h2_ = H >> 1;
  const layers = [
    { top: 1.02, base: 0.36, f: 2.3, seed: 3, z: 26, fels: [146, 146, 156], tief: [74, 88, 122], schnee: 0.5, haze: 0.16, k: 8.5, rau: 0.05 },
    { top: 0.72, base: 0.26, f: 3.2, seed: 11, z: 32, fels: [138, 138, 136], tief: [56, 68, 92], schnee: 0.66, haze: 0.1, k: 7, rau: 0.035, baum: 0.4 },
    { top: 0.38, base: 0.15, f: 5.5, seed: 23, z: 44, haze: 0.05, k: 5, rau: 0.012, wald: 1 },
  ];
  const hz = [196, 214, 230], tann = [26, 46, 40], tannHell = [74, 100, 58], matte = [98, 122, 72];
  for (const L of layers) {
    const F = yield* relief(w2, h2_, L.z, L.seed);
    const R = (x, y) => {                                              // Relief glatt zwischen den Feldern
      const a = x * 0.5, b = Math.min(h2_ - 1.001, y * 0.5), i = Math.floor(a), j = Math.floor(b), fx = a - i, fy = b - j, i0 = i % w2, i1 = (i + 1) % w2;
      return (F[j * w2 + i0] * (1 - fx) + F[j * w2 + i1] * fx) * (1 - fy) + (F[(j + 1) * w2 + i0] * (1 - fx) + F[(j + 1) * w2 + i1] * fx) * fy;
    };
    const hs = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      if (x % 256 === 255) yield;
      const u = x / W, m = ringFbm(u, L.f, 4, L.seed, true) * (0.62 + 0.38 * ring(u, 1.4, L.seed + 2));
      hs[x] = L.base + (L.top - L.base) * Math.pow(m, 1.5) + (ringFbm(u, L.f * 11, 3, L.seed + 4, !L.wald) - 0.5) * L.rau * 2;
      if (L.wald) { const X = x * K; hs[x] += (Math.abs(((X + h2(X / 7, 5) * 5) % 7) / 7 - 0.5) * -0.022 + h2(X / 7, 9) * 0.014) * sstep(0.12, 0.2, hs[x]); }     // Wipfel
    }
    const sp = 2 / K;
    for (let x = 0; x < W; x++) {
      if (x % 32 === 31) yield;
      const X = x * K, y0 = Math.max(0, Math.floor(H * (1 - hs[x]))), lang = (hs[(x + 26) % W] - hs[(x + W - 26) % W]) * 3.2;
      for (let y = y0; y < H; y++) {
        const yy = 1 - y / H, Y = y * K, dep = hs[x] - yy, i = (y * W + x) * 4;
        const re = R(x, y), dx = R(x + sp, y) - R(x + W - sp, y), dy = R(x, Math.min(H - 1, y + sp)) - R(x, Math.max(0, y - sp));
        const fein = noise2(X * 0.24, Y * 0.1 + L.seed) * 0.55 + noise2(X * 0.6, Y * 0.25) * 0.45;
        let li = 0.5 + dx * L.k + dy * L.k * 0.35 + lang * Math.exp(-dep * 7);      // Sonne von links oben
        li = li < 0 ? 0 : li > 1 ? 1 : li;
        let r, gr, b;
        if (L.wald) {
          const ku = h2(X / 5, Y / 13 + h2(X / 5, 3) * 3), wipfel = 0.72 + 0.34 * noise2(X * 0.75, Y * 0.3) + 0.2 * noise2(X * 0.2, Y * 0.09 + 7) + 0.12 * ku, m = sstep(0.62, 0.7, noise2(X * 0.011 + 4, Y * 0.03) * 0.7 + re * 0.45) * sstep(0.1, 0.16, yy) * sstep(0.02, 0.05, dep);
          const q = (0.35 + 0.65 * li) * wipfel;
          r = tann[0] + (tannHell[0] - tann[0]) * q; gr = tann[1] + (tannHell[1] - tann[1]) * q; b = tann[2] + (tannHell[2] - tann[2]) * q;
          const h = 0.8 + 0.25 * li + 0.1 * fein; r += (matte[0] * h - r) * m; gr += (matte[1] * h - gr) * m; b += (matte[2] * h - b) * m;
        } else {
          const steil = Math.min(1, (Math.abs(dx) + Math.abs(dy)) * 9), q = li * (0.82 + 0.36 * fein);
          r = L.tief[0] + (L.fels[0] - L.tief[0]) * q; gr = L.tief[1] + (L.fels[1] - L.tief[1]) * q; b = L.tief[2] + (L.fels[2] - L.tief[2]) * q;
          const sn = sstep(-0.06, 0.05, yy - L.schnee + (0.42 - re) * 0.5 + (fein - 0.5) * 0.1) * (1 - 0.8 * sstep(0.5, 1.0, steil + (fein - 0.5) * 0.6));
          const s0 = 118 + 136 * li, s1 = 142 + 109 * li, s2 = 192 + 59 * li;
          r += (s0 - r) * sn; gr += (s1 - gr) * sn; b += (s2 - b) * sn;
          if (L.baum) { const t = sstep(0.05, -0.04, yy - L.baum - (re - 0.4) * 0.3 - (fein - 0.5) * 0.12) * 0.9, h = (0.5 + 0.7 * li) * (0.8 + 0.4 * fein); r += (56 * h - r) * t; gr += (80 * h - gr) * t; b += (68 * h - b) * t; }
        }
        const hk = Math.min(1, L.haze + (1 - sstep(0, 0.34, yy)) * (L.wald ? 0.42 : 0.62));
        D[i] = r + (hz[0] - r) * hk; D[i + 1] = gr + (hz[1] - gr) * hk; D[i + 2] = b + (hz[2] - b) * hk; D[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

/** Nächtliche Skyline mit beleuchteten Fenstern, Flugwarnlichtern und rotem Funkturm in der Ferne */
function* paintTokyo(g) {
  const R = rng(73);
  // Stadtglühen
  const glow = g.createLinearGradient(0, H * 0.35, 0, H);
  glow.addColorStop(0, 'rgba(120,60,140,0)');
  glow.addColorStop(1, 'rgba(150,80,150,0.5)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  for (const L of [{ hMax: 0.88, hMin: 0.3, col: [34, 32, 58], win: 0.18, bright: 0.55 }, { hMax: 0.62, hMin: 0.18, col: [22, 22, 38], win: 0.3, bright: 1 }]) {
    let x = 0;
    while (x < W) {
      const w = 14 + Math.floor(R() * 46);
      if (x % 160 < 60) yield;
      const dense = 0.5 + 0.5 * ring(x / W, 6, 4);
      const h = (L.hMin + (L.hMax - L.hMin) * Math.pow(R(), 1.8) * dense) * H;
      const y0 = H - h;
      g.fillStyle = css(L.col.map((v) => v * (0.85 + R() * 0.3)));
      g.fillRect(x, y0, w, h);
      // Fenster
      for (let yy = y0 + 4; yy < H - 2; yy += 5) for (let xx = x + 2; xx < x + w - 2; xx += 4) {
        if (R() < L.win) {
          const k = R();
          const c = k < 0.6 ? [255, 226, 170] : k < 0.9 ? [200, 225, 255] : [255, 140, 200];
          g.fillStyle = css(c, L.bright * (0.5 + R() * 0.5));
          g.fillRect(xx, yy, 2, 2);
        }
      }
      if (h > H * 0.5 && R() < 0.7) { g.fillStyle = 'rgba(255,60,50,0.95)'; g.fillRect(x + w / 2 - 1, y0 - 2, 3, 3); }
      x += w + Math.floor(R() * 3);
    }
  }
  // roter Gitterturm (zweimal rund um den Horizont)
  for (const u of [0.18, 0.64]) {
    const cx = u * W, base = H, top = H * 0.08;
    for (let y = top; y < base; y++) {
      const t = (y - top) / (base - top);
      const half = 2 + Math.pow(t, 1.6) * 26;
      g.fillStyle = Math.floor(t * 14) % 2 ? 'rgba(255,70,40,0.95)' : 'rgba(255,235,225,0.9)';
      g.fillRect(cx - half, y, 1.6, 1); g.fillRect(cx + half - 1.6, y, 1.6, 1);
      if (y % 9 === 0) g.fillRect(cx - half, y, half * 2, 1);
    }
    g.fillStyle = 'rgba(255,90,60,0.9)'; g.fillRect(cx - 9, H * 0.42, 18, 5); g.fillRect(cx - 6, H * 0.22, 12, 4);
  }
}

/** Dünenkette im Abendlicht, ferne Skyline mit Nadelturm, leichter Dunst */
function* paintDubai(g) {
  const R = rng(19);
  // Skyline im Gegenlicht: zwei Staffeln schlanker Türme, unten im Dunst aufgelöst, Sonnenkante links
  const fuss = H * 0.86, turm = (x, w, h, art, deck) => {
    const y = fuss - h, v = g.createLinearGradient(0, y, 0, fuss);
    v.addColorStop(0, css([132, 94, 104], deck)); v.addColorStop(0.55, css([170, 122, 112], deck * 0.92)); v.addColorStop(1, css([226, 168, 122], deck * 0.5));
    g.fillStyle = v; g.beginPath(); g.moveTo(x, fuss);
    const e = x + w, m = x + w / 2;
    if (art === 0) { g.lineTo(x, y); g.lineTo(e, y); }                                              // Scheibe
    else if (art === 1) { g.lineTo(x, y + h * 0.16); g.lineTo(x + w * 0.24, y + h * 0.16); g.lineTo(x + w * 0.24, y); g.lineTo(x + w * 0.8, y); g.lineTo(x + w * 0.8, y + h * 0.09); g.lineTo(e, y + h * 0.09); }
    else if (art === 2) { g.lineTo(x + w * 0.1, y + h * 0.3); g.lineTo(m, y); g.lineTo(e - w * 0.1, y + h * 0.3); }   // Spitze
    else if (art === 3) { g.lineTo(x, y + h * 0.13); g.quadraticCurveTo(x + w * 0.2, y, e, y); }       // Segel
    else { g.lineTo(x, y + h * 0.1); g.lineTo(m - 0.7 / K, y + h * 0.1); g.lineTo(m - 0.7 / K, y - h * 0.12); g.lineTo(m + 0.7 / K, y - h * 0.12); g.lineTo(m + 0.7 / K, y + h * 0.1); g.lineTo(e, y + h * 0.1); }   // Antenne
    g.lineTo(e, fuss); g.fill();
    g.fillStyle = css([255, 214, 160], deck * 0.5); g.fillRect(x, y + h * 0.3, Math.max(1, 1.2 / K), h * 0.4);
    g.fillStyle = css([90, 60, 78], deck * 0.12); for (let q = y + h * 0.18; q < fuss - h * 0.3; q += 9 / K) g.fillRect(x, q, w, Math.max(1, 3 / K));
  };
  for (const [u, big, n, breit] of [[0.08, 1, 24, 210], [0.42, 0, 15, 150], [0.7, 1, 26, 230]]) {
    const cx = u * W;
    for (const [deck, hoch, mal] of [[0.42, 0.75, 1.5], [0.86, 1, 1]]) for (let k = 0; k < n; k++) {
      const q = (R() + R() + R() - 1.5) / 1.5, h = (0.06 + (1 - Math.abs(q)) * (0.07 + Math.pow(R(), 1.7) * 0.3)) * H * hoch;
      turm(cx + (q * breit * mal) / K, (5 + R() * 8) / K, h, Math.floor(R() * 5), deck);
    }
    yield;
    if (!big) continue;
    // Nadelturm: Absätze abwechselnd links und rechts, nach oben immer schlanker
    const tx = cx + 30 / K, N = 15, oben = H * 0.13;
    for (let k = 0; k < N; k++) {
      const t = k / N, wl = (17 * Math.pow(1 - (k + (k & 1)) / (N + 1), 1.15) + 1.2) / K, wr = (17 * Math.pow(1 - (k + 1 - (k & 1)) / (N + 1), 1.15) + 1.2) / K, y1 = fuss - (fuss - oben) * t, y0 = fuss - (fuss - oben) * (t + 1 / N);
      const c = mix([214, 156, 122], [112, 78, 92], Math.min(1, t * 1.9));
      g.fillStyle = css(c, 0.95); g.fillRect(tx - wl, y0, wl + wr, y1 - y0 + 1);
      g.fillStyle = 'rgba(255,212,160,0.42)'; g.fillRect(tx - wl, y0, 1.6 / K, y1 - y0 + 1);
    }
    g.fillStyle = css([112, 78, 92], 0.95); g.fillRect(tx - 1 / K, H * 0.03, 2 / K, H * 0.12);
  }
  // Dünen in drei Staffeln, jede einzeln von hinten nach vorn: lange runde Luvseite in der Sonne, geschwungener Kamm, der zum
  // Betrachter herunterläuft, dahinter die steile Schattenseite. Beide Flanken laufen flach aus und lösen sich am Fuß im Dunst auf.
  const y0 = Math.floor(H * 0.62), im = g.getImageData(0, y0, W, H - y0), D = im.data, dunst = [238, 182, 132];
  for (const L of [
    { y: 0.87, amp: 0.145, hell: [240, 178, 122], tief: [190, 128, 102], n: 13, breit: 2.3, dunst: 0.34, seed: 5 },
    { y: 0.905, amp: 0.15, hell: [232, 152, 90], tief: [150, 90, 70], n: 15, breit: 2.1, dunst: 0.16, seed: 9 },
    { y: 0.975, amp: 0.13, hell: [218, 130, 70], tief: [122, 66, 52], n: 17, breit: 1.9, dunst: 0.04, seed: 14 },
  ]) {
    const R2 = rng(L.seed * 7), P = Array.from({ length: L.n }, (_, i) => ({ c: (i + 0.15 + R2() * 0.7) / L.n, h: 0.42 + Math.pow(R2(), 1.4) * 0.58, l: (0.55 + R2() * 0.35) * L.breit / L.n, r: (0.3 + R2() * 0.25) * L.breit / L.n, s: R2(), t: R2() }));
    P.sort((p, q) => q.h - p.h);                                      // hohe hinten, flache davor
    const grund = mix(mix(L.hell, L.tief, 0.42), dunst, L.dunst + 0.25), yb = L.y * H;
    // Ebene vor der Staffel, mit weicher Oberkante
    for (let x = 0; x < W; x++) {
      if (x % 256 === 255) yield;
      const ob = yb - (2 + 5 * ring(x / W, 14, L.seed)) / K;
      for (let y = Math.floor(ob); y < H; y++) { const i = ((y - y0) * W + x) * 4, k = Math.min(1, (y - ob) * K / 9); for (let q = 0; q < 3; q++) D[i + q] += (grund[q] - D[i + q]) * k; D[i + 3] = Math.max(D[i + 3], 255 * k); }
    }
    for (const p of P) {
      const hoch = p.h * L.amp * H, x0 = Math.floor((p.c - p.l) * W), x1 = Math.ceil((p.c + p.r) * W);
      for (let x = x0; x <= x1; x++) {
        if (x % 128 === 127) yield;
        const dx = x / W - p.c, e = dx < 0 ? 1 + dx / p.l : 1 - dx / p.r;
        if (e <= 0) continue;
        // Luv rund ansteigend, Lee mit Knick am Kamm; leichte Wellen in der Kante
        const v = hoch * (dx < 0 ? Math.pow(Math.sin(e * Math.PI / 2), 1.7) : 0.35 * e * e * (3 - 2 * e) + 0.65 * Math.pow(e, 1.7)) * (1 + 0.03 * Math.sin(dx * 260 + p.s * 9) * e * (1 - e) * 4);
        const top = yb - v, yt = Math.max(y0, Math.floor(top)), xx = ((x % W) + W) % W;
        for (let y = yt; y < yb + 2; y++) {
          const t = Math.min(1, Math.max(0, (y - (yb - hoch)) / hoch));                                     // 0 am Gipfel, 1 am Fuß
          const kamm = p.r * (0.05 * t + 0.5 * t * t + 0.09 * Math.sin(t * 5.2 + p.s * 6) * t), m = sstep(-0.0009, 0.0009, dx - kamm);
          const wind = 0.95 + 0.07 * noise2(xx * K * 0.05 + y * K * 0.12, y * K * 0.5 + L.seed) + 0.05 * (1 - t), k = Math.min(1, L.dunst + 0.62 * Math.pow(t, 1.8)), deck = Math.min(1, y + 1 - top) * (1 - sstep(0.86, 1, t) * 0.75);
          const i = ((y - y0) * W + xx) * 4, da = D[i + 3] / 255;
          for (let q = 0; q < 3; q++) { let c = (L.hell[q] + (L.tief[q] - L.hell[q]) * m) * wind; c += (dunst[q] - c) * k; D[i + q] = da > 0.02 ? D[i + q] + (c - D[i + q]) * deck : c; }
          D[i + 3] = Math.max(D[i + 3], 255 * deck);
        }
      }
    }
  }
  g.putImageData(im, 0, y0);
  const hz = g.createLinearGradient(0, H * 0.6, 0, H);
  hz.addColorStop(0, 'rgba(255,180,120,0)'); hz.addColorStop(1, 'rgba(255,190,130,0.35)');
  g.fillStyle = hz; g.fillRect(0, H * 0.6, W, H * 0.4);
}

/** Tafelberge, Türme und Nadeln aus rotem Sandstein: senkrechte Rippen, Schichten, Absätze, Schuttfuß */
function* paintMesas(g) {
  const img = g.getImageData(0, 0, W, H), D = img.data, hz = [188, 192, 212];
  for (const L of [
    { n: 15, hMin: 0.42, hMax: 0.94, base: 0.2, col: [206, 116, 82], dark: [120, 62, 52], haze: 0.44, seed: 31 },
    { n: 15, hMin: 0.26, hMax: 0.72, base: 0.15, col: [214, 96, 52], dark: [104, 38, 24], haze: 0.14, seed: 47 },
    { n: 13, hMin: 0.12, hMax: 0.36, base: 0.1, col: [206, 84, 42], dark: [88, 30, 18], haze: 0.02, seed: 58 },
  ]) {
    const R = rng(L.seed), F = [];
    for (let i = 0; i < L.n; i++) {                                   // Gruppen: Block, daneben Absätze und Nadeln
      const c = (i + R() * 0.7) / L.n, h = L.hMin + R() * (L.hMax - L.hMin), w = 0.008 + Math.pow(R(), 1.6) * 0.022;
      F.push({ c, w, h });
      for (let k = 0; k < 4; k++) F.push({ c: c + (R() - 0.5) * w * 4.4, w: 0.0014 + R() * w * 0.4, h: h * (0.45 + R() * 0.5) });
    }
    const hs = new Float32Array(W), sd = new Float32Array(W), tl = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      if (x % 48 === 47) yield;
      const u = x / W, zack = (ring(u, 260, L.seed) - 0.5) * 0.012 + Math.round((ring(u, 60, L.seed + 3) - 0.5) * 5) * 0.011, sp = ring(u, 150, L.seed + 5) * 0.003;
      let h = L.base * (0.7 + ring(u, 22, L.seed) * 0.6), s = 0, t = 1;
      for (const S of F) {
        let dx = u - S.c; dx -= Math.round(dx);
        const e = (Math.abs(dx) + sp) / S.w;
        if (e < 1) { const st = (1 - 0.2 * sstep(0.68, 0.75, e) - 0.24 * sstep(0.84, 0.9, e)) * (1 - 0.3 * sstep(0.94, 1, e)), v = S.h * (st + zack * (0.6 + st * 0.6)); if (v > h) { h = v; s = dx / S.w; t = 0.36 * S.h; } }
        else if (e < 3.2) { const v = S.h * 0.4 * Math.pow(1 - (e - 1) / 2.2, 1.4); if (v > h) { h = v; s = dx > 0 ? 0.7 : -0.7; t = 1; } }
      }
      hs[x] = h; sd[x] = s; tl[x] = t;
    }
    for (let x = 0; x < W; x++) {
      if (x % 48 === 47) yield;
      const X = x * K, y0 = Math.max(0, Math.floor(H * (1 - hs[x]))), u = x / W;
      const r1 = ring(u, 330, L.seed + 9), r2 = ring(u, 110, L.seed + 11), kante = 0.55 + (ring(u + 0.0006, 330, L.seed + 9) - ring(u - 0.0006, 330, L.seed + 9)) * 1.5 + (ring(u + 0.0016, 110, L.seed + 11) - ring(u - 0.0016, 110, L.seed + 11)) * 1.5, fern = L.haze > 0.3 ? 0.4 : 0.76, rip = 1.16 - fern + fern * Math.min(1.05, Math.max(0, kante)), seite = 1.06 - 0.4 * Math.max(0, sd[x]) + 0.06 * Math.min(0, sd[x]);
      for (let y = y0; y < H; y++) {
        const yy = 1 - y / H, Y = y * K, schutt = yy < tl[x] * (0.92 + r1 * 0.16);
        const band = noise2(X * 0.004 + 3.3, Y * 0.085 + r2 * 0.9) * 0.65 + noise2(X * 0.009, Y * 0.2 + r2) * 0.35;
        let q = schutt ? 0.42 + noise2(X * 0.12, Y * 0.2) * 0.4 : (0.3 + band * 0.66) * rip;
        if (!schutt) q *= 1 - 0.4 * sstep(0.62, 0.8, noise2(X * 0.006 + 5.1, Y * 0.11 + 4 + r2 * 0.8));                       // dunkle Absätze
        if (hs[x] - yy < 0.01) q += 0.14;
        q *= seite;
        const hzK = Math.min(1, L.haze + Math.max(0, 0.22 - yy) * 0.9), i = (y * W + x) * 4;
        for (let k = 0; k < 3; k++) { const v = L.dark[k] + (L.col[k] * 1.1 - L.dark[k]) * q; D[i + k] = v + (hz[k] - v) * hzK; }
        D[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

/** Leuchtreklamen: 8 hochkante Felder mit abstrakten Zeichen (weiß auf dunkel, Farbe kommt über die Instanz) */
export function reklameTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'), R = rng(91);
  for (let i = 0; i < 8; i++) {
    const x = i * 128, voll = i % 3 === 0;
    g.fillStyle = voll ? '#9a9a9a' : '#101010'; g.fillRect(x, 0, 128, 512);
    g.strokeStyle = '#fff'; g.lineWidth = 9; g.strokeRect(x + 7, 7, 114, 498);
    g.fillStyle = g.strokeStyle = voll ? '#fff' : '#e8e8e8'; g.lineWidth = 11; g.lineCap = 'butt';
    for (let k = 0; k < 5; k++) {                                       // fünf Zeichen aus Strichen untereinander
      const y = 26 + k * 94, a = x + 30, b = x + 98, m = x + 64;
      g.beginPath();
      if (R() < 0.75) { g.moveTo(a, y + 12); g.lineTo(b, y + 12); }
      if (R() < 0.6) { g.moveTo(a + 6, y + 40); g.lineTo(b - 6, y + 40); }
      if (R() < 0.55) { g.moveTo(a, y + 72); g.lineTo(b, y + 72); }
      if (R() < 0.7) { g.moveTo(m, y + 6); g.lineTo(m, y + 74); } else { g.moveTo(a + 6, y + 8); g.lineTo(a + 6, y + 74); g.moveTo(b - 6, y + 8); g.lineTo(b - 6, y + 74); }
      if (R() < 0.45) { g.moveTo(m, y + 40); g.lineTo(R() < 0.5 ? a : b, y + 76); }
      g.stroke();
    }
  }
  return canvasTex(c);
}

const PAINTERS = { alps: paintAlps, tokyo: paintTokyo, dubai: paintDubai, mesas: paintMesas };

const fertig = new Map();        // zuletzt gemalte Panoramen (höchstens 3): Zurückwechseln kostet nichts
/** Horizontpanorama. Gemalt wird in kleinen Zeitscheiben, damit weder Weltwechsel noch Start hängen;
 *  bereit(tex) meldet das fertige Bild, abbrechen() stoppt einen überholten Auftrag. */
export function horizonTexture(kind, low = false) {
  const key = kind + (low ? '-' : ''), w = low ? 2048 : 4096, h = low ? 256 : 512;
  let c = fertig.get(key), job = null, cb = null, stop = false;
  const neu = !c;
  if (neu) {
    c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    job = PAINTERS[kind](g);
  } else { fertig.delete(key); fertig.set(key, c); }
  const t = canvasTex(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  const weiter = (ms) => {
    if (!job || stop) return true;
    const alt = [W, H, K]; W = w; H = h; K = 4096 / w;
    const end = performance.now() + ms;
    let r;
    do { r = job.next(); } while (!r.done && performance.now() < end);
    [W, H, K] = alt;
    if (!r.done) return false;
    job = null; t.needsUpdate = true;
    fertig.set(key, c);
    while (fertig.size > 3) fertig.delete(fertig.keys().next().value);
    if (cb) cb(t);
    return true;
  };
  const takt = () => { if (!weiter(7)) setTimeout(takt, 4); };
  if (job) setTimeout(takt, 0);
  return { tex: t, get offen() { return !!job && !stop; }, bereit(f) { cb = f; if (!job) f(t); }, sofort() { weiter(1e9); }, abbrechen() { stop = true; } };
}

/** Fassade mit Fensterraster: map (Glas und Rahmen) und emissiveMap (beleuchtete Fenster). 8 Achsen x 32 Geschosse. */
export function facadeTextures(seed = 5) {
  const cw = 512, ch = 1024, cols = 8, rows = 32, R = rng(seed);
  const a = document.createElement('canvas'), b = document.createElement('canvas');
  a.width = b.width = cw; a.height = b.height = ch;
  const ga = a.getContext('2d'), gb = b.getContext('2d');
  ga.fillStyle = '#23262d'; ga.fillRect(0, 0, cw, ch);
  gb.fillStyle = '#000'; gb.fillRect(0, 0, cw, ch);
  const cwid = cw / cols, chgt = ch / rows;
  for (let j = 1; j < rows; j++) {          // oberste Zeile bleibt Fassade (Dach)
    const floorLit = R();
    const floorType = R();
    for (let i = 0; i < cols; i++) {
      const x = i * cwid + 6, y = j * chgt + 7, w = cwid - 12, h = chgt - 12;
      ga.fillStyle = '#39414d'; ga.fillRect(x, y, w, h);
      ga.fillStyle = 'rgba(120,140,170,0.25)'; ga.fillRect(x, y, w, h * 0.35);
      const lit = floorType < 0.3 ? R() < 0.92 : floorType < 0.55 ? R() < 0.05 : R() < floorLit * 0.75;
      if (lit) {
        const k = R();
        const c = k < 0.55 ? [255, 228, 178] : k < 0.88 ? [214, 232, 255] : [170, 220, 255];
        const v = 0.55 + R() * 0.45;
        gb.fillStyle = css(c.map((q) => q * v));
        gb.fillRect(x, y, w, h);
        ga.fillStyle = css(c.map((q) => q * 0.55)); ga.fillRect(x, y, w, h);
      }
    }
  }
  const map = canvasTex(a), em = canvasTex(b);
  for (const t of [map, em]) { t.wrapT = THREE.RepeatWrapping; }
  return { map, em };
}

/** Rauschen, das nach n Zellen nahtlos anschließt */
function kachel(x, y, n) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const x0 = ((ix % n) + n) % n, x1 = (x0 + 1) % n, y0 = ((iy % n) + n) % n + n * 7, y1 = (y0 + 1 - n * 7) % n + n * 7;
  return (h2(x0, y0) * (1 - ux) + h2(x1, y0) * ux) * (1 - uy) + (h2(x0, y1) * (1 - ux) + h2(x1, y1) * ux) * uy;
}
/** neutrale Bodenkörnung (hell, wird über Eckfarben eingefärbt): Flecken, Kiesel, feine Rippeln; nahtlos kachelbar */
export function plainGroundTexture(size = 512, rippel = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size), R = rng(41);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const p = kachel(u * 8, v * 8, 8) * 0.5 + kachel(u * 19, v * 19, 19) * 0.3 + kachel(u * 47, v * 47, 47) * 0.2;
    const rip = Math.sin((u + v * 2) * Math.PI * 2 * 11 + kachel(u * 6, v * 6, 6) * 5) * 0.5 + 0.5;
    let val = 172 + (p - 0.5) * 70 + (R() - 0.5) * 34 + (rip - 0.5) * 34 * rippel;
    if (rippel < 0.5 && kachel(u * 61, v * 61, 61) > 0.86) val -= 40;                 // Kiesel und Schatten
    const i = (y * size + x) * 4;
    img.data[i] = val; img.data[i + 1] = val * 0.98; img.data[i + 2] = val * 0.95; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const t = canvasTex(c);
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** weicher, elliptischer Lichtfleck für Straßenlaternen (additiv) */
export function poolTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return canvasTex(c, { srgb: false, wrap: false });
}

/** runder Lichtpunkt für Hafen- und Stadtlichter */
export function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return canvasTex(c, { srgb: false, wrap: false });
}
