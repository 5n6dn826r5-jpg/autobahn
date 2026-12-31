// Glücksrad: alle Zeichnungen (Bremsscheibe mit Preisfeldern, Drehzahlring, Sattel, Nachtstrecke). Bewegung und Ablauf: gluecksrad.js.
// Maß: Das Rad liegt in einem Quadrat von 1000 Einheiten, Mitte 0/0. r 0–96 Nabe, 100–388 Felder, 396–470 Bremsring, 484–500 Lichter.
import { zahl, t, schrift } from './i18n.js?v=20261231023038';

const klemm = (x) => Math.max(0, Math.min(1, x));
/** Feste Bilder zeichnet der Prozessor: Der Grafikchip müsste für jeden Farbverlauf erst ein Programm übersetzen, beim ersten Öffnen über eine Sekunde */
export const FEST = { willReadFrequently: true };
const RAD = Math.PI / 180, TAU = Math.PI * 2;
const bild = (src) => { const b = new Image(); b.decoding = 'async'; b.src = src; b.da = b.decode ? b.decode().catch(() => {}) : new Promise((r) => { b.onload = b.onerror = r; }); return b; };
let B = null;
/** Bilder des Spiels, die der Shop ohnehin zeigt: Münze, Nitro, XP und der Münzstapel */
export function bilder() { B ||= { funde: bild('assets/streckenboni.png'), lohn: bild('assets/pass/rewards.webp'), marke: bild('assets/menus/rad-marke.svg') }; return B; }
export const bilderDa = () => { const b = bilder(); return Promise.all([b.funde.da, b.lohn.da, b.marke.da]).then(() => { b.fertig = true; }); };
export const bilderBereit = () => !!bilder().fertig;
/** kleines fertiges Bild für Münzflug und Münzregen: spart das Verkleinern der grossen Vorlage in jedem Bild */
const klein = {};
export function plaettchen(z) {
  const m = motiv(z), n = `${m.b}${m.x}`; if (klein[n]) return klein[n];
  const cv = document.createElement('canvas'); cv.width = cv.height = 176; maleMotiv(cv.getContext('2d'), z, 88, 88, 176); if (bilderBereit()) klein[n] = cv; return cv;
}

/** Bildfeld eines Gewinns: ab 2.500 Münzen der Stapel, sonst die einzelne Münze */
export function motiv(z) {
  if (z.t === 'coins') return z.n >= 2500 ? { b: 'lohn', x: 0 } : { b: 'funde', x: 0 };
  return { b: 'funde', x: z.t === 'nitro' ? 1 : 2 };
}
export function maleMotiv(c, z, x, y, s) {
  const m = motiv(z), b = bilder()[m.b], k = b.naturalWidth / 3;
  if (k) c.drawImage(b, m.x * k, 0, k, k, x - s / 2, y - s / 2, s, s);
}

/** Farben je Feld: [aussen, innen, Licht]. Das seltenste Feld trägt das Rot des Spiels, Münzen werden mit dem Betrag heller */
export function farben(felder) {
  const selten = Math.min(...felder.map((f) => f.chance)), einzig = felder.filter((f) => f.chance === selten).length === 1;
  const mz = felder.filter((f) => f.z.t === 'coins').map((f) => f.z.n).sort((a, b) => a - b), nz = felder.filter((f) => f.z.t === 'nitro').map((f) => f.z.n).sort((a, b) => a - b);
  const misch = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
  return felder.map((f) => {
    if (einzig && f.chance === selten) return ['#ff2b43', '#6d0616', '#ff5a6c'];
    if (f.z.t === 'nitro') { const k = nz.length > 1 ? nz.indexOf(f.z.n) / (nz.length - 1) : 0; return [misch([24, 88, 214], [58, 140, 255], k), '#071737', '#6cb7ff']; }
    if (f.z.t === 'coins') { const k = mz.length > 1 ? mz.indexOf(f.z.n) / (mz.length - 1) : 1; return [misch([176, 108, 14], [255, 190, 30], k), misch([46, 26, 4], [104, 58, 2], k), '#ffcc4a']; }
    return ['#8a35e8', '#200a40', '#c99bff'];
  });
}

export const text = (z) => (z.t === 'coins' ? zahl(z.n) : t(z.t === 'nitro' ? 'shop.wheel.fieldNitro' : 'shop.wheel.fieldXp', { n: z.n }));

function leinwand(px, spanne, opt = FEST) {
  const cv = document.createElement('canvas'); cv.width = cv.height = Math.round(px);
  const c = cv.getContext('2d', opt), k = cv.width / spanne; c.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
  return [cv, c];
}
const sektor = (c, von, bis, r0, r1) => { c.beginPath(); c.arc(0, 0, r1, (von - 90) * RAD, (bis - 90) * RAD); c.arc(0, 0, r0, (bis - 90) * RAD, (von - 90) * RAD, true); c.closePath(); };

export const SCHEIBE = 960;      // Kantenlänge der drehenden Bilder in Einheiten
/** Scheibe scharf zeichnen. px = Kantenlänge in Bildpunkten */
export function maleScheibe(felder, px) {
  const [cv, c] = leinwand(px, SCHEIBE), F = farben(felder), fam = schrift();
  // Bremsring: gedrehter Stahl, Bohrungen in Dreiergruppen, dunkle Kante
  let g = c.createRadialGradient(0, 0, 392, 0, 0, 476);
  for (const [k, f] of [[0, '#171a20'], [0.06, '#8e97a4'], [0.3, '#6b7480'], [0.62, '#98a1ae'], [0.9, '#737c89'], [0.95, '#2a2f37'], [1, '#0c0e12']]) g.addColorStop(k, f);
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 476, 0, TAU); c.fill();
  for (let r = 402; r < 468; r += 3.1) { c.strokeStyle = (r * 7 | 0) % 3 ? 'rgba(10,12,16,.16)' : 'rgba(255,255,255,.13)'; c.lineWidth = 1; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); }
  for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) {
    const a = (i * 15 + j * 3.6) * RAD, r = 412 + j * 21, x = Math.sin(a) * r, y = -Math.cos(a) * r;
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x, y + 1.6, 6.6, 0, TAU); c.fill();
    c.fillStyle = '#0a0c10'; c.beginPath(); c.arc(x, y, 6.2, 0, TAU); c.fill();
  }
  c.fillStyle = '#0a0b0f'; c.beginPath(); c.arc(0, 0, 397, 0, TAU); c.fill();
  // Felder
  felder.forEach((f, i) => {
    const [a, b, l] = F[i];
    g = c.createRadialGradient(0, 0, 90, 0, 0, 388); g.addColorStop(0, b); g.addColorStop(0.42, b); g.addColorStop(1, a);
    sektor(c, f.von, f.bis, 88, 388); c.fillStyle = g; c.fill();
    c.save(); c.clip();
    c.strokeStyle = 'rgba(255,255,255,.035)'; c.lineWidth = 5; c.rotate(f.mitte * RAD);
    for (let y = -390; y < 390; y += 15) { c.beginPath(); c.moveTo(-390, y); c.lineTo(390, y - 260); c.stroke(); }
    c.restore();
    sektor(c, f.von, f.bis, 381, 388); c.fillStyle = l; c.globalAlpha = 0.85; c.fill(); c.globalAlpha = 1;
  });
  // Fugen
  for (const f of felder) {
    c.save(); c.rotate(f.von * RAD); c.fillStyle = '#08090c'; c.fillRect(-3, -392, 6, 304); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(3, -388, 1.4, 298); c.restore();
  }
  felder.forEach((f) => beschrifte(c, f, fam));
  // Stifte auf den Feldgrenzen: an ihnen schnappt der Zeiger
  for (const f of felder) {
    c.save(); c.rotate(f.von * RAD); g = c.createRadialGradient(-2.5, -393, 1, 0, -390, 11); g.addColorStop(0, '#fff'); g.addColorStop(0.45, '#c3cad4'); g.addColorStop(1, '#4a515c');
    c.fillStyle = '#050608'; c.beginPath(); c.arc(0, -389, 12, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, -390, 9.5, 0, TAU); c.fill(); c.restore();
  }
  return cv;
}
/** Betrag aussen am Zeiger, Bild darunter. In schmalen Feldern steht der Betrag entlang des Strahls */
function beschrifte(c, f, fam) {
  const s = text(f.z), halb = Math.min(f.breite, 120) * RAD / 2, platz = (r) => 2 * r * Math.sin(halb), schmal = f.breite < 21;
  c.save(); c.rotate(f.mitte * RAD); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
  c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 8 * c.getTransform().a; c.shadowOffsetY = 2;
  const groesse = (max, breite) => { c.font = `italic 700 100px ${fam}`; return Math.min(max, 100 * breite / Math.max(1, c.measureText(s).width)); };
  if (schmal) {
    const px = Math.min(groesse(74, 134), platz(190) * 1.02);
    maleMotiv(c, f.z, 0, -300, Math.min(120, platz(300) * 1.04));
    c.font = `italic 700 ${px}px ${fam}`; c.translate(0, -190); c.rotate(-Math.PI / 2); c.fillText(s, 0, 2);
  } else {
    const px = groesse(84, platz(290) * 0.78);
    maleMotiv(c, f.z, 0, -186, Math.min(f.z.t === 'nitro' ? 122 : 150, platz(186) * 0.94));
    c.font = `italic 700 ${px}px ${fam}`; c.fillText(s, 0, -291);
  }
  c.restore();
}
/** Drehunschärfe: Mittel aus vielen leicht gedrehten Bildern über den Bogen grad */
export function verwische(quelle, px, grad) {
  const lauf = (q, n, w) => { const [cv, c] = leinwand(px, SCHEIBE, {}); for (let i = 0; i < n; i++) { c.save(); c.globalAlpha = 1 / (i + 1); c.rotate((i / (n - 1) - 0.5) * w * RAD); c.drawImage(q, -SCHEIBE / 2, -SCHEIBE / 2, SCHEIBE, SCHEIBE); c.restore(); } return cv; };
  const fein = lauf(quelle, 9, grad / 9), grob = lauf(fein, 10, grad * 0.9); fein.width = fein.height = 0;      // zwei Durchgänge: glatt ohne sichtbare Stufen
  return grob;
}
/** Markierung des getroffenen Felds: alles andere wird dunkel, das Feld bekommt eine leuchtende Kante */
export function maleTreffer(cv, felder, f, farbe) {
  const c = cv.getContext('2d', FEST), k = cv.width / SCHEIBE; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
  if (felder.length > 1) { sektor(c, f.bis, f.von + 360, 92, 392); c.fillStyle = 'rgba(5,6,9,.74)'; c.fill(); }
  sektor(c, f.von, f.bis, 100, 386); c.lineJoin = 'round';
  for (const [b, a] of [[26, 0.16], [16, 0.3], [9, 1]]) { c.strokeStyle = farbe; c.globalAlpha = a; c.lineWidth = b; c.stroke(); }
  c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 3; c.stroke();
}

/** Glut des Bremsrings: am heissesten gleich hinter dem Sattel, kühler auf dem Weg um die Scheibe */
export function maleGlut(px) {
  const [cv, c] = leinwand(px, SCHEIBE), n = 90;
  for (let i = 0; i < n; i++) {
    const k = 1 - i / n, a = i * (360 / n), g = c.createRadialGradient(0, 0, 392, 0, 0, 480);
    g.addColorStop(0, 'rgba(255,60,10,0)'); g.addColorStop(0.2, `rgba(255,86,18,${0.3 + 0.42 * k})`); g.addColorStop(0.5, `rgba(255,${Math.round(120 + 90 * k)},${Math.round(40 + 80 * k)},${0.4 + 0.55 * k})`); g.addColorStop(0.82, `rgba(255,70,14,${0.26 + 0.4 * k})`); g.addColorStop(1, 'rgba(255,40,0,0)');
    c.strokeStyle = g; c.lineWidth = 88; c.beginPath(); c.arc(0, 0, 436, (a - 90 - 0.3) * RAD, (a - 90 + 360 / n + 0.3) * RAD); c.stroke();
  }
  return cv;
}
/** Feststehendes Licht auf der drehenden Scheibe: Reflexe auf dem Stahl, Wölbung der Felder */
export function maleGlanz(px) {
  const [cv, c] = leinwand(px, SCHEIBE);
  if (c.createConicGradient) {
    const g = c.createConicGradient(-0.5, 0, 0);
    for (const [k, a] of [[0, 0], [0.05, 0.62], [0.1, 0], [0.3, 0], [0.36, 0.3], [0.42, 0], [0.52, 0], [0.57, 0.5], [0.63, 0], [0.82, 0], [0.87, 0.24], [0.93, 0], [1, 0]]) g.addColorStop(k, `rgba(255,255,255,${a})`);
    c.strokeStyle = g; c.lineWidth = 70; c.beginPath(); c.arc(0, 0, 433, 0, TAU); c.stroke();
  }
  let g = c.createRadialGradient(0, 0, 90, 0, 0, 392); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.18, 'rgba(0,0,0,0)'); g.addColorStop(0.93, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 392, 0, TAU); c.fill();
  g = c.createLinearGradient(-200, -388, 120, 160); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(0.5, 'rgba(255,255,255,.03)'); g.addColorStop(0.51, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 388, 0, TAU); c.fill();
  return cv;
}
/** Nabe: Zentralverschluss mit dem Zeichen des Spiels, steht fest wie eine kugelgelagerte Radkappe */
export function maleNabe(px) {
  const [cv, c] = leinwand(px, 220);
  let g = c.createLinearGradient(-60, -100, 60, 100); g.addColorStop(0, '#e6ebf2'); g.addColorStop(0.45, '#7b8491'); g.addColorStop(0.55, '#4d545f'); g.addColorStop(1, '#a5aebb');
  c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = 14 * px / 220; c.shadowOffsetY = 5 * px / 220; c.fillStyle = g; c.beginPath(); c.arc(0, 0, 97, 0, TAU); c.fill(); c.shadowColor = 'transparent';
  for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * 30 * RAD); c.fillStyle = '#14171c'; c.beginPath(); c.moveTo(-9, -98); c.lineTo(9, -98); c.lineTo(6, -86); c.lineTo(-6, -86); c.fill(); c.restore(); }
  g = c.createRadialGradient(-18, -26, 6, 0, 0, 82); g.addColorStop(0, '#2b303a'); g.addColorStop(1, '#0a0b0f'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 80, 0, TAU); c.fill();
  c.strokeStyle = '#ff2b43'; c.lineWidth = 3.5; c.beginPath(); c.arc(0, 0, 74, 0, TAU); c.stroke();
  const m = bilder().marke; if (m.naturalWidth) { const b = 104, h = b * 103.8 / 135.7; c.drawImage(m, -b / 2, -h / 2, b, h); }
  return cv;
}

const punkt = (a, r) => `${(Math.sin(a * RAD) * r).toFixed(1)} ${(-Math.cos(a * RAD) * r).toFixed(1)}`;
const bogen = (a, r0, r1, ecke = 0) => `M${punkt(-a, r0)} L${punkt(-a + ecke, r1)} A${r1} ${r1} 0 0 1 ${punkt(a - ecke, r1)} L${punkt(a, r0)} A${r0} ${r0} 0 0 0 ${punkt(-a, r0)}Z`;
/** Bremssattel oben; die Zunge darunter ist der Zeiger */
export const SATTEL = `<svg viewBox="-500 -500 1000 1000" aria-hidden="true" class="rad-sattel"><defs>
  <linearGradient id="rsr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6072"/><stop offset=".22" stop-color="#f3223b"/><stop offset=".7" stop-color="#c20c25"/><stop offset="1" stop-color="#7d0415"/></linearGradient>
  <linearGradient id="rsz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset=".48" stop-color="#e8edf4"/><stop offset=".52" stop-color="#aab3c0"/><stop offset="1" stop-color="#7d8694"/></linearGradient></defs>
  <g class="rad-zunge"><path d="M-32 -410 L32 -410 L7 -350 Q0 -338 -7 -350Z" fill="#07080b" stroke="#07080b" stroke-width="10" stroke-linejoin="round"/><path d="M-28 -412 L28 -412 L5 -353 Q0 -344 -5 -353Z" fill="url(#rsz)"/><path d="M-8 -404 L8 -404 L0 -366Z" fill="#ff2b43"/></g>
  <g class="rad-zange"><path d="${bogen(21.5, 398, 520, 3.2)}" fill="#050609" opacity=".55" transform="translate(0 7)"/><path d="${bogen(21, 402, 517, 3.2)}" fill="url(#rsr)" stroke="#4d020c" stroke-width="3"/>
  <path d="${bogen(19.6, 497, 509, 1)}" fill="#fff" opacity=".28"/><path d="${bogen(17.5, 414, 424, 0.4)}" fill="#3d0109" opacity=".6"/>
  ${[-18, 18].map((a) => `<circle cx="${(Math.sin(a * RAD) * 460).toFixed(1)}" cy="${(-Math.cos(a * RAD) * 460).toFixed(1)}" r="10.5" fill="#2a0207"/><circle cx="${(Math.sin(a * RAD) * 460).toFixed(1)}" cy="${(-Math.cos(a * RAD) * 460 - 1).toFixed(1)}" r="7.5" fill="#c9d0da"/>`).join('')}
  <path id="rsb" d="M${punkt(-20, 448)} A448 448 0 0 1 ${punkt(20, 448)}" fill="none"/><text class="rad-schrift" text-anchor="middle"><textPath href="#rsb" startOffset="50%">OVERDOSE</textPath></text></g></svg>`;

/** Drehzahlring: 72 Lichter von unten nach oben, die letzten vor dem Sattel sind rot */
export const LICHTER = 72;
export function createRing(cv) {
  const c = cv.getContext('2d'), SP = {};
  const licht = (farbe) => {
    if (SP[farbe]) return SP[farbe];
    const s = document.createElement('canvas'); s.width = 72; s.height = 84; const g = s.getContext('2d', FEST);
    if (farbe) { g.translate(36, 42); g.scale(0.86, 1); const r = g.createRadialGradient(0, 0, 3, 0, 0, 42); r.addColorStop(0, farbe); r.addColorStop(0.3, farbe + '5a'); r.addColorStop(1, farbe + '00'); g.fillStyle = r; g.fillRect(-42, -42, 84, 84); g.setTransform(1, 0, 0, 1, 0, 0); }
    g.fillStyle = farbe || '#262c36'; g.fillRect(29, 27, 14, 30); if (farbe) { g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(32.5, 30, 7, 24); }
    return (SP[farbe] = s);
  };
  let alt = '';
  /** wert(q, i) → Helligkeit 0…1; q = 0 unten … 1 am Sattel; farbe(q) → CSS-Farbe */
  return function male(wert, farbe) {
    const v = []; let sig = '';
    for (let i = 0; i < LICHTER; i++) {
      const w = (i + 0.5) * (360 / LICHTER), q = Math.abs(w - 180) / 180;
      if (q > 0.875) { v.push(-1); continue; }
      const h = Math.max(0, Math.min(1, wert(q, i))); v.push(h); sig += (h * 12 | 0).toString(16);
    }
    sig += farbe(0) + farbe(0.86); if (sig === alt) return; alt = sig;
    const k = cv.width / 1080; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < LICHTER; i++) {
      if (v[i] < 0) continue;
      const w = (i + 0.5) * (360 / LICHTER) * RAD, co = Math.cos(w) * k, si = Math.sin(w) * k;
      c.setTransform(co, si, -si, co, cv.width / 2, cv.height / 2);
      c.globalAlpha = 1; c.drawImage(licht(''), -36, -546, 72, 84);
      if (v[i] > 0.02) { c.globalAlpha = v[i]; c.drawImage(licht(farbe(Math.abs((i + 0.5) * (360 / LICHTER) - 180) / 180)), -36, -546, 72, 84); }
    }
    c.globalAlpha = 1;
  };
}

/** Nachtstrecke hinter dem Rad: Spurlinien, Leitpfosten und Tunnellampen laufen mit der Drehzahl. weg in Metern, k = Tempo 0…1 */
export function createStrecke(cv) {
  const c = cv.getContext('2d'); let grund = null;
  return function male(weg, k, ton) {
    const W = cv.width, H = cv.height, my = H * cv.radY, mx = W * cv.radX;
    if (!grund || grund.width !== W || grund.height !== H || grund.y !== my) {
      grund = document.createElement('canvas'); grund.width = W; grund.height = H; grund.y = my; const g = grund.getContext('2d', FEST);
      let v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, '#07080c'); v.addColorStop(Math.min(0.9, my / H), '#11151f'); v.addColorStop(1, '#0a0c11'); g.fillStyle = v; g.fillRect(0, 0, W, H);
      v = g.createRadialGradient(mx, my, 4, mx, my, Math.max(W, H) * 0.62); v.addColorStop(0, 'rgba(86,104,140,.5)'); v.addColorStop(0.4, 'rgba(38,46,66,.32)'); v.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = v; g.fillRect(0, 0, W, H);
    }
    c.globalAlpha = 1; c.drawImage(grund, 0, 0);
    const F = Math.max(W, H * 0.6), lang = 0.34 + 1.5 * k, N = 8, hell = 0.16 + 0.6 * k;
    // Streifen in der Ebene y = konst (Boden oder Decke): vorne breit, hinten schmal
    const strich = (x, y, b, z0, z1, farbe, a) => {
      z0 = Math.max(0.75, z0); if (z1 <= z0) return;
      const x0 = mx + x * F / z0, x1 = mx + x * F / z1, y0 = my + y * F / z0, y1 = my + y * F / z1, b0 = b * F / z0, b1 = b * F / z1;
      c.globalAlpha = a * klemm((N + 0.6 - z0) / 3); c.fillStyle = farbe; c.beginPath(); c.moveTo(x0 - b0, y0); c.lineTo(x0 + b0, y0); c.lineTo(x1 + b1, y1); c.lineTo(x1 - b1, y1); c.fill();
    };
    for (const s of [-1, 1]) strich(s * 0.98, 0.95, 0.012, 0.8, N, '#dfe6f2', 0.13 + 0.12 * k);                    // Randlinien, immer da: machen aus den Streifen eine Strasse
    for (let i = 0; i < N; i++) {
      const z = 0.7 + ((i - weg * 0.16) % N + N) % N;
      for (const x of [-0.33, 0.33]) strich(x, 0.95, 0.013, z, z + lang, '#f2f5fa', hell);
      for (const s of [-1, 1]) { strich(s * 0.3, -1.05, 0.02, z, z + lang * 0.7, ton || '#bcd0f5', hell * 0.6); strich(s * 1.16, 0.95, 0.02, z + 0.5, z + 0.5 + lang * 0.5, '#ff2b43', hell * 0.95); }
    }
    c.globalAlpha = 1;
  };
}
