// Karosserie aus Querschnitten (Stationen) statt aus einem flachen Seitenprofil.
// Vorgehen nach dem Skill „model-procedural-3d-cars“ von Meng To (MIT): je Station halbe Breite,
// Deckhöhe in der Mitte, Schulterhöhe und Unterkante; dazwischen eine formtreue kubische Kurve,
// Radläufe werden aus der Unterkante ausgeschnitten. Koordinaten: Meter, y oben, z vorne negativ.
import * as THREE from 'three';

// formtreue kubische Hermite-Kurve durch Stützpunkte (keine Beule an Extremstellen)
export function curve(rows, col) {
  const slopes = rows.slice(1).map((r, i) => (r[col] - rows[i][col]) / (r[0] - rows[i][0]));
  const tan = rows.map((_, i) => {
    if (i === 0) return slopes[0];
    if (i === slopes.length) return slopes[i - 1];
    const a = slopes[i - 1], b = slopes[i];
    return a * b <= 0 ? 0 : 2 / (1 / a + 1 / b);
  });
  return (z) => {
    if (z <= rows[0][0]) return rows[0][col];
    if (z >= rows.at(-1)[0]) return rows.at(-1)[col];
    let r = 1;
    while (rows[r][0] <= z) r++;
    const l = r - 1, span = rows[r][0] - rows[l][0];
    const t = (z - rows[l][0]) / span, s = 1 - t;
    return s * s * (1 + 2 * t) * rows[l][col] + t * t * (3 - 2 * t) * rows[r][col]
      + span * (s * s * t * tan[l] - s * t * t * tan[r]);
  };
}

/** Stationen [z, halbe Breite, Deck, Schulter, Unterkante] aus den Maßen eines Autotyps */
function bodyRows(t) {
  const L = t.len, W = t.wid / 2, zf = -L / 2, zr = L / 2, c = t.clear;
  const bF = t.beltF, bR = t.beltR;
  const rows = [
    [zf, W * 0.8, t.nose - 0.05, t.nose - 0.1, c + 0.15],
    [zf + 0.07, W * 0.91, t.nose + 0.05, t.nose - 0.03, c + 0.09],
    [zf + 0.24, W * 0.975, t.hood - 0.01, t.hood - 0.07, c + 0.05],
    [(zf + t.cowl) / 2, W, t.hood + (bF - t.hood) * 0.6, t.hood + (bF - t.hood) * 0.6 - 0.06, c + 0.03],
    [t.cowl, W, bF, bF - 0.04, c],
    [(t.cowl + t.deck) / 2, W, (bF + bR) / 2, (bF + bR) / 2 - 0.03, c],
    [t.deck, W, bR, bR - 0.03, c],
  ];
  if (t.trunk) {
    rows.push([Math.min(t.deck + 0.18, zr - 0.3), W * 0.995, t.trunk, t.trunk - 0.05, c + 0.01]);
    rows.push([zr - 0.2, W * 0.97, t.trunk, t.trunk - 0.06, c + 0.04]);
    rows.push([zr - 0.06, W * 0.91, t.trunk - 0.03, t.trunk - 0.1, c + 0.09]);
    rows.push([zr, W * 0.84, t.trunk - 0.12, t.trunk - 0.16, c + 0.16]);
  } else {
    rows.push([zr - 0.14, W * 0.975, bR - 0.01, bR - 0.05, c + 0.04]);
    rows.push([zr - 0.05, W * 0.91, bR - 0.06, bR - 0.11, c + 0.09]);
    rows.push([zr, W * 0.84, bR - 0.18, bR - 0.2, c + 0.16]);
  }
  rows.sort((a, b) => a[0] - b[0]);
  // gleiche z entfernen
  return rows.filter((r, i) => i === 0 || r[0] - rows[i - 1][0] > 0.02);
}

/** Baut Karosserie, Unterboden und Kabine. Gibt Geometrien je Material und Hilfsfunktionen zurück. */
export function buildBody(t) {
  const rows = bodyRows(t);
  const hw0 = curve(rows, 1), deck = curve(rows, 2), shoulder = curve(rows, 3), rocker = curve(rows, 4);
  const L = t.len, zf = -L / 2, zr = L / 2;
  const axles = [t.wf, t.wr];
  const gap = (t.archGap ?? 0.08);
  const flare = t.flares ? 0.05 : 0.018;
  const bump = (z) => Math.max(...axles.map((a) => { const d = (z - a) / (t.wheel + 0.32); return Math.abs(d) < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0; }));
  const hw = (z) => hw0(z);
  // Unterkante mit Radausschnitt
  const bottom = (z) => {
    let b = rocker(z);
    for (const a of axles) {
      const r = t.wheel + gap, dz = z - a;
      if (Math.abs(dz) < r) b = Math.max(b, 0.979 * t.wheel + Math.sqrt(r * r - dz * dz));
    }
    return Math.min(b, shoulder(z) - 0.1);
  };

  // Stationen: gleichmäßig plus genau an den Radlauf-Kanten
  const zs = new Set();
  const N = 70;
  for (let i = 0; i <= N; i++) zs.add(+(zf + (L * i) / N).toFixed(4));
  for (const a of axles) {
    const r = t.wheel + gap;
    for (const d of [-r - 0.004, -r + 0.004, r - 0.004, r + 0.004]) zs.add(+(a + d).toFixed(4));
    for (let k = -8; k <= 8; k++) zs.add(+(a + (k / 8) * (r - 0.01)).toFixed(4));
  }
  const Z = [...zs].filter((z) => z >= zf && z <= zr).sort((a, b) => a - b);

  // halber Querschnitt von der Mitte unten (j=0) bis zur Mitte oben
  const half = (z) => {
    const w = hw(z), d = deck(z), s = Math.min(shoulder(z), d - 0.01), b = bottom(z), fb = bump(z);
    const pts = [[0, b], [w * 0.86, b], [w * 0.975, b + 0.025]];
    const flank = [0.12, 0.3, 0.5, 0.7, 0.88, 1];
    for (const k of flank) {
      const y = b + 0.025 + (s - b - 0.025) * k;
      const bulge = 1 + 0.012 * Math.sin(Math.PI * Math.min(1, k * 1.25)) - 0.018 * k * k;
      const fl = flare * fb * Math.sin(Math.PI * Math.min(1, k * 1.15));
      pts.push([w * bulge + fl, y]);
    }
    const xs = pts.at(-1)[0];
    const n = 2.6;
    for (let i = 1; i <= 7; i++) {
      const a = (i / 7) * Math.PI / 2;
      const cx = Math.cos(a), sy = Math.sin(a);
      pts.push([xs * Math.sign(cx) * Math.abs(cx) ** (2 / n), s + (d - s) * Math.abs(sy) ** (2 / n)]);
    }
    pts[pts.length - 1][0] = 0;
    return pts;
  };

  const M = half(0).length;
  const paint = [], dark = [];
  const pos = [];
  // volle Ringe: rechts von oben nach unten, dann links von unten nach oben
  for (const z of Z) {
    const h = half(z);
    for (let j = M - 1; j >= 0; j--) pos.push(h[j][0], h[j][1], z);
    for (let j = 1; j < M; j++) pos.push(-h[j][0], h[j][1], z);
  }
  const R = 2 * M - 1;
  // Unterboden: Ringpunkte rund um die Mitte unten (j = 0 und 1 auf beiden Seiten)
  const isUnder = (k) => Math.abs(k - (M - 1)) <= 1;
  for (let i = 0; i < Z.length - 1; i++) {
    for (let k = 0; k < R - 1; k++) {
      const a = i * R + k, b = a + 1, c = a + R, d = c + 1;
      const list = isUnder(k) && isUnder(k + 1) ? dark : paint;
      list.push(a, c, b, b, c, d);
    }
  }
  // Front und Heck schließen (Fächer um die Mitte, etwas gewölbt)
  const capCenter = (i, dz) => {
    let x = 0, y = 0;
    for (let k = 0; k < R; k++) { y += pos[(i * R + k) * 3 + 1]; }
    pos.push(x, y / R, Z[i] + dz);
    return pos.length / 3 - 1;
  };
  const cf = capCenter(0, -0.015), cr = capCenter(Z.length - 1, 0.012);
  const last = (Z.length - 1) * R;
  for (let k = 0; k < R - 1; k++) {
    paint.push(cf, k, k + 1);                 // Front: Fläche zeigt nach vorne (-z)
    paint.push(cr, last + k + 1, last + k);   // Heck: Fläche zeigt nach hinten (+z)
  }

  const mk = (idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const ng = g.toNonIndexed();
    ng.computeVertexNormals();
    return ng;
  };
  // weiche Normalen: indizierte Geometrie behalten, Rest unbenutzter Punkte stört nicht
  const mkSmooth = (idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  void mk;

  const cabin = buildCabin(t, { hw, deck });
  return {
    paint: [mkSmooth(paint), ...cabin.paint],
    dark: [mkSmooth(dark)],
    glass: cabin.glass,
    trim: cabin.trim,
    hw, deck, shoulder, bottom,
    rearHW: hw(zr - 0.06), frontHW: hw(zf + 0.07),
    // wo die Oberfläche hinten/vorne bei seitlichem Abstand x liegt (runde Ecken)
    rearZAt: (x) => { let z = zr; while (z > zr - 0.6 && hw(z) < x) z -= 0.005; return z; },
    frontZAt: (x) => { let z = zf; while (z < zf + 0.6 && hw(z) < x) z += 0.005; return z; },
  };
}

/** Kabine: Frontscheibe, Dach, Seitenfenster, Heckscheibe; Säulen und Dach in Wagenfarbe */
function buildCabin(t, { hw, deck }) {
  const H = t.h;
  const z0 = t.cowl, z1 = t.deck;
  const ctrl = [
    [z0, t.beltF - 0.02], [z0 + (t.roofF - z0) * 0.5, t.beltF + (H - t.beltF) * 0.58],
    [t.roofF, H - 0.025], [t.roofF + 0.22, H], [t.roofR - 0.2, H], [t.roofR, H - 0.025],
    [t.roofR + (z1 - t.roofR) * 0.5, t.beltR + (H - t.beltR) * 0.5], [z1, t.beltR - 0.02],
  ].sort((a, b) => a[0] - b[0]);
  const top = curve(ctrl, 1);
  const NZ = 40;
  const Z = [];
  for (let i = 0; i <= NZ; i++) Z.push(z0 + ((z1 - z0) * i) / NZ);
  const J = 9;          // Punkte je Seite von der Fensterunterkante bis zur Mitte oben
  const ring = (z) => {
    const base = deck(z) - 0.015;
    const tp = Math.max(base + 0.002, top(z));
    const wb = hw(z) - 0.05;
    const k = Math.min(1, (tp - base) / Math.max(0.01, H - t.beltF));
    const wt = wb * (1 - (1 - t.taper) * 0.55 * k);
    const pts = [];
    const sideTop = base + (tp - base) * 0.82;
    for (let j = 0; j < 4; j++) {
      const f = j / 3;
      pts.push([wb + (wt - wb) * f, base + (sideTop - base) * f]);
    }
    for (let j = 1; j <= J - 4; j++) {
      const a = (j / (J - 4)) * Math.PI / 2;
      pts.push([wt * Math.cos(a) ** 0.7, sideTop + (tp - sideTop) * Math.sin(a) ** 0.8]);
    }
    pts[pts.length - 1][0] = 0;
    return pts;
  };
  const pos = [];
  for (const z of Z) {
    const r = ring(z);
    for (let j = 0; j < J; j++) pos.push(r[j][0], r[j][1], z);           // rechts
    for (let j = 0; j < J; j++) pos.push(-r[j][0], r[j][1], z);          // links
  }
  const S = 2 * J;
  const glass = [], paint = [], trim = [];
  const soft = !!t.softTop;
  const bz = (t.cowl + t.deck) / 2 - 0.15;
  const corner = 4;     // Index, ab dem das Dach beginnt
  for (let i = 0; i < Z.length - 1; i++) {
    const zm = (Z[i] + Z[i + 1]) / 2;
    for (const side of [0, 1]) {
      for (let j = 0; j < J - 1; j++) {
        const a = i * S + side * J + j, b = a + 1, c = a + S, d = c + 1;
        let list = glass;
        const roofZone = zm > t.roofF + 0.06 && zm < t.roofR - 0.05;
        if (j >= corner && roofZone) list = soft ? trim : paint;                       // Dach
        else if (j >= corner - 1 && j <= corner && zm <= t.roofF + 0.06) list = paint; // A-Säule
        else if (zm >= t.roofR - 0.05 && j >= corner - 2 && j <= corner + 1 && zm < t.deck - 0.05) list = soft ? trim : paint; // C-Säule
        else if (j === 0) list = trim;                                                  // Fensterdichtung
        else if (j < corner && Math.abs(zm - bz) < 0.05) list = trim;                  // B-Säule
        if (side === 0) list.push(a, b, c, b, d, c); else list.push(a, c, b, b, c, d);
      }
    }
  }
  const mk = (idx) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  // Dach und Säulen 3 mm nach außen, damit nichts flimmert
  const out = (g) => {
    const p = g.attributes.position, n = g.attributes.normal;
    const q = p.array.slice();
    for (let i = 0; i < p.count; i++) for (let a = 0; a < 3; a++) q[i * 3 + a] += n.array[i * 3 + a] * 0.003;
    g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
    return g;
  };
  return { glass: [mk(glass)], paint: paint.length ? [out(mk(paint))] : [], trim: trim.length ? [out(mk(trim))] : [] };
}
