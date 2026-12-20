// Gemalte Texturen der Welten: Horizontpanoramen (Alpen, Tokio, Dubai, Tafelberge), Fensterfassaden,
// neutrale Bodenkörnung und weiche Lichtkegel. Alles wird zur Laufzeit gezeichnet, es gibt keine Bilddateien.
import * as THREE from 'three';

function rng(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1000003) / 1000003; };
}
function h2(x, y) { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n); }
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

const W = 4096, H = 512;
function panel() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }

/** Bergkette mit Schneegipfeln in drei Staffeln (hinten hell und dunstig, vorne bewaldet); pixelweise gemalt */
function paintAlps(g) {
  const img = g.getImageData(0, 0, W, H), D = img.data;
  const layers = [
    { top: 0.96, base: 0.34, f: 2.3, seed: 3, rock: [168, 178, 196], dark: [112, 124, 146], snowLine: 0.6, haze: 0.3, tree: 0 },
    { top: 0.8, base: 0.26, f: 3.2, seed: 11, rock: [128, 132, 140], dark: [78, 84, 96], snowLine: 0.62, haze: 0.12, tree: 0 },
    { top: 0.42, base: 0.14, f: 5.5, seed: 23, rock: [70, 84, 66], dark: [34, 48, 38], snowLine: 2, haze: 0.06, tree: 1 },
  ];
  const hz = [204, 218, 230];
  for (const L of layers) {
    const hs = new Float32Array(W + 40), hl = new Float32Array(W + 40);
    for (let x = 0; x < W + 40; x++) {
      const u = (x % W) / W;
      const m = ringFbm(u, L.f, 4, L.seed, true) * (0.62 + 0.38 * ring(u, 1.4, L.seed + 2));
      hl[x] = L.base + (L.top - L.base) * Math.pow(m, 1.5);
      hs[x] = hl[x] + (ringFbm(u, L.f * 9, 2, L.seed + 4) - 0.5) * 0.05;
    }
    const litP = new Float32Array(W);
    for (let x = 0; x < W; x++) litP[x] = sstep(-1.6, 1.6, -(hl[x + 20] - hl[x >= 20 ? x - 20 : x]) * W / 40);
    const LP = (x) => litP[((Math.round(x) % W) + W) % W];
    for (let x = 0; x < W; x++) {
      const hTop = hs[x];
      const y0 = Math.max(0, Math.floor(H * (1 - hTop)));
      const jag = (ring(x / W, 60, L.seed + 5) - 0.5) * 0.1 + (ring(x / W, 220, L.seed + 9) - 0.5) * 0.04;
      for (let y = y0; y < H; y++) {
        const yy = 1 - y / H, t = (hTop - yy) / Math.max(0.01, hTop);
        const gully = noise2(x * 0.018 + y * 0.008, y * 0.022 + L.seed) * 0.7 + noise2(x * 0.06, y * 0.05) * 0.3;
        const dep = y - y0;
        const lit0 = LP(x - dep * 0.75) * 0.65 + LP(x + dep * 0.45) * 0.35;        // Grate laufen schräg nach unten
        const lit = lit0 + (0.55 - lit0) * Math.min(1, t * 1.3);
        let c;
        if (L.tree) {
          const k = 0.75 + 0.35 * noise2(x * 0.3, y * 0.3) + 0.2 * lit;
          c = L.rock.map((v) => v * k);
        } else {
          const b = (0.86 + 0.2 * gully) * (1 - t * 0.22);
          c = mix(L.dark, L.rock, lit * 0.85 + 0.15).map((v) => v * b);
          if (yy > L.snowLine + jag + (gully - 0.5) * 0.12 && t < 0.6) {
            const sn = mix([150, 166, 194], [244, 247, 252], lit * 0.9 + 0.1);
            c = mix(c, sn, sstep(0, 0.02, yy - L.snowLine - jag));
          }
        }
        c = mix(c, hz, Math.min(1, L.haze + t * 0.3));
        const i = (y * W + x) * 4;
        D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

/** Nächtliche Skyline mit beleuchteten Fenstern, Flugwarnlichtern und rotem Funkturm in der Ferne */
function paintTokyo(g) {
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
function paintDubai(g) {
  const R = rng(19);
  // Skyline (zweimal)
  for (const [u, big] of [[0.08, 1], [0.42, 0], [0.7, 1]]) {
    const cx = u * W;
    for (let i = 0; i < 30; i++) {
      const w = 5 + R() * 13, x = cx + (R() - 0.5) * 340, h = (0.06 + Math.pow(R(), 2) * 0.2) * H;
      g.fillStyle = css([168 + R() * 14, 132 + R() * 12, 122 + R() * 12], 0.8);
      g.fillRect(x, H * 0.82 - h, w, h + H * 0.2);
    }
    if (!big) continue;
    // Nadelturm, gestuft
    const tx = cx + 30;
    for (let k = 0; k < 8; k++) {
      const w = 15 - k * 1.6, y = H * 0.82 - (k + 1) * H * 0.06;
      g.fillStyle = 'rgba(150,118,114,0.9)';
      g.fillRect(tx - w / 2, y, w, H * 0.06 + 1);
    }
    g.fillRect(tx - 1, H * 0.82 - H * 0.66, 2, H * 0.2);
  }
  // Dünen in zwei Staffeln
  for (const L of [{ y: 0.78, amp: 0.1, col: [228, 160, 104], f: 7, seed: 5 }, { y: 0.88, amp: 0.09, col: [196, 124, 76], f: 11, seed: 9 }]) {
    for (let x = 0; x < W; x++) {
      const t = x / W, n = ringFbm(t, L.f, 3, L.seed);
      const top = H * (L.y - n * L.amp);
      const gr = 0.88 + 0.12 * ring(t, 90, L.seed + 2);
      g.fillStyle = css(L.col.map((v) => v * gr));
      g.fillRect(x, top, 1, H - top);
    }
  }
  const hz = g.createLinearGradient(0, H * 0.6, 0, H);
  hz.addColorStop(0, 'rgba(255,180,120,0)'); hz.addColorStop(1, 'rgba(255,190,130,0.35)');
  g.fillStyle = hz; g.fillRect(0, H * 0.6, W, H * 0.4);
}

/** Tafelberge und Zeugenberge aus rotem Sandstein: einzelne Formen mit flacher Kuppe, Schichten und Schuttfuß */
function paintMesas(g) {
  const img = g.getImageData(0, 0, W, H), D = img.data;
  const hz = [228, 212, 200];
  for (const L of [
    { n: 16, hMin: 0.22, hMax: 0.62, base: 0.14, col: [206, 128, 96], dark: [160, 88, 64], haze: 0.46, seed: 31 },
    { n: 13, hMin: 0.16, hMax: 0.44, base: 0.08, col: [196, 92, 56], dark: [132, 58, 36], haze: 0.16, seed: 47 },
  ]) {
    const R = rng(L.seed), shapes = [];
    for (let i = 0; i < L.n; i++) shapes.push({ c: R(), w: 0.006 + Math.pow(R(), 2) * 0.035, h: L.hMin + R() * (L.hMax - L.hMin), e: 0.0015 + R() * 0.002 });
    const hs = new Float32Array(W), side = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      const u = x / W;
      let h = L.base + ring(u, 14, L.seed) * 0.04, sd = 0;
      for (const S of shapes) {
        let dx = Math.abs(u - S.c); dx = Math.min(dx, 1 - dx);
        const cliff = sstep(S.w + S.e, S.w, dx), slope = sstep(S.w * 2.2 + 0.012, S.w + S.e * 0.5, dx);
        const top = S.h * (cliff * 0.5 + slope * 0.5) * (1 + (ring(u, 300, L.seed) - 0.5) * 0.025 + (ring(u, 900, L.seed + 1) - 0.5) * 0.012);
        const talus = S.h * 0.3 * sstep(S.w * 3 + 0.02, S.w, dx);
        const v = Math.max(top, talus);
        if (v > h) { h = v; sd = cliff < 0.98 && top > talus ? Math.sign(u - S.c) : 0; }
      }
      hs[x] = h; side[x] = sd;
    }
    for (let x = 0; x < W; x++) {
      const y0 = Math.max(0, Math.floor(H * (1 - hs[x])));
      const lit = side[x] < 0 ? 1 : side[x] > 0 ? 0.55 : 0.8;
      for (let y = y0; y < H; y++) {
        const yy = 1 - y / H;
        const band = 0.5 + 0.5 * Math.sin(yy * 95 + noise2(x * 0.01, 3) * 2);
        let c = mix(L.dark, L.col, band * 0.55 + 0.35).map((v) => v * (0.7 + 0.3 * lit));
        if (yy > hs[x] - 0.012) c = mix(c, [214, 150, 112], 0.5);            // helle Kuppe
        c = mix(c, hz, L.haze + (1 - yy / Math.max(0.05, hs[x])) * 0.15);
        const i = (y * W + x) * 4;
        D[i] = c[0]; D[i + 1] = c[1]; D[i + 2] = c[2]; D[i + 3] = 255;
      }
    }
  }
  g.putImageData(img, 0, 0);
}

const PAINTERS = { alps: paintAlps, tokyo: paintTokyo, dubai: paintDubai, mesas: paintMesas };

export function horizonTexture(kind) {
  const c = panel(), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  PAINTERS[kind](g);
  const t = canvasTex(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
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

/** neutrale Bodenkörnung (hell, wird über Eckfarben eingefärbt): Flecken, Körnung, feine Rippeln */
export function plainGroundTexture(size = 512) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size), R = rng(41);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const p = noise2(u * 8, v * 8) * 0.5 + noise2(u * 19 + 3, v * 19) * 0.3 + noise2(u * 47, v * 47 + 5) * 0.2;
    const rip = Math.sin((u * 0.6 + v) * Math.PI * 2 * 22 + noise2(u * 6, v * 6) * 4) * 0.5 + 0.5;
    const val = 172 + (p - 0.5) * 70 + (R() - 0.5) * 34 + (rip - 0.5) * 10;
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
