// Kfz-Kennzeichen: zufällige für den Verkehr (Städte der Ausfahrten), eigenes für den Spieler.

// Kürzel der Städte an den Ausfahrten: Kamp-Lintfort (Kreis Wesel: WES, MO), Duisburg, Oberhausen, Bottrop,
// Essen, Gelsenkirchen, Herne, Castrop-Rauxel, Dortmund
export const CITY_CODES = ['WES', 'MO', 'DU', 'OB', 'BOT', 'E', 'GE', 'HER', 'CAS', 'DO'];

// Länderkennung im blauen Streifen (EU-Länder mit Sternenkranz)
export const COUNTRIES = [
  ['D', true], ['A', true], ['NL', true], ['B', true], ['L', true], ['F', true], ['I', true], ['E', true],
  ['P', true], ['PL', true], ['CZ', true], ['SK', true], ['H', true], ['SLO', true], ['HR', true], ['DK', true],
  ['S', true], ['FIN', true], ['GR', true], ['RO', true], ['BG', true], ['IRL', true], ['LT', true], ['LV', true],
  ['EST', true], ['CY', true], ['M', true], ['CH', false], ['TR', false], ['GB', false], ['N', false], ['UA', false],
];
const EU = new Map(COUNTRIES);

// in Deutschland nicht vergebene Buchstabenfolgen
export const BLOCKED = new Set(['HJ', 'KZ', 'NS', 'SA', 'SS', 'AH', 'HH', 'IS', 'SD']);
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWXYZ';

const pick = (a) => a[(Math.random() * a.length) | 0];

export function randomPlate() {
  const code = pick(CITY_CODES);
  let letters;
  do {
    letters = pick(LETTERS) + (Math.random() < 0.8 ? pick(LETTERS) : '');
  } while (BLOCKED.has(letters));
  const maxDigits = Math.min(4, 8 - code.length - letters.length);
  const digits = 1 + Math.floor(Math.random() * maxDigits * 0.999);
  const lo = digits === 1 ? 1 : 10 ** (digits - 1);
  const number = String(lo + Math.floor(Math.random() * (10 ** digits - lo)));
  return { country: 'D', code, letters, number };
}

/** Regeln für ein eigenes Kennzeichen; gibt einen Fehlertext oder '' zurück */
export function checkPlate(p, codes) {
  if (!codes.has(p.code)) return 'Dieses Kürzel gibt es nicht.';
  if (!/^[A-Z]{1,2}$/.test(p.letters)) return 'Ein oder zwei Buchstaben.';
  if (BLOCKED.has(p.letters)) return 'Diese Buchstaben werden nicht vergeben.';
  if (!/^[1-9][0-9]{0,3}$/.test(p.number)) return 'Eine bis vier Zahlen, ohne 0 am Anfang.';
  const n = p.code.length + p.letters.length + p.number.length;
  if (n > 8) return `Höchstens 8 Zeichen, gerade sind es ${n}.`;
  return '';
}

export const plateText = (p) => `${p.code}-${p.letters} ${p.number}`;

// Sternenkranz: 12 Sterne im Kreis
function stars(g, cx, cy, r, size) {
  g.fillStyle = '#ffd400';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 ? size * 0.42 : size;
      const b = -Math.PI / 2 + (k * Math.PI) / 5;
      g.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr);
    }
    g.fill();
  }
}

/** Zeichnet das Kennzeichen in ein Canvas (Seitenverhältnis 4,5 : 1) */
export function drawPlate(canvas, p) {
  const W = canvas.width, H = canvas.height, s = H / 57;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, W, H);
  // weißes Schild mit schwarzem Rand
  const r = 4 * s;
  g.fillStyle = '#f6f6f2';
  g.beginPath(); g.roundRect(0.5 * s, 0.5 * s, W - s, H - s, r); g.fill();
  g.lineWidth = 2.2 * s; g.strokeStyle = '#111';
  g.beginPath(); g.roundRect(2.2 * s, 2.2 * s, W - 4.4 * s, H - 4.4 * s, r * 0.8); g.stroke();
  // blauer Streifen links
  const sw = 25 * s;
  g.save();
  g.beginPath(); g.roundRect(3.3 * s, 3.3 * s, sw, H - 6.6 * s, [r * 0.6, 0, 0, r * 0.6]); g.clip();
  g.fillStyle = '#0d3aa3';
  g.fillRect(0, 0, W, H);
  g.restore();
  const cx = 3.3 * s + sw / 2;
  if (EU.get(p.country) !== false) stars(g, cx, 17 * s, 7.2 * s, 1.9 * s);
  g.fillStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const cc = p.country || 'D';
  g.font = `700 ${(cc.length > 2 ? 11 : cc.length > 1 ? 13 : 16) * s}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  g.fillText(cc, cx, 49 * s);

  // Schrift: Kürzel, Plaketten, Buchstaben, Zahlen
  const x0 = 3.3 * s + sw + 4 * s, x1 = W - 6 * s;
  let fs = 43 * s;
  const font = (f) => `600 ${f}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  g.font = font(fs);
  const gapSeal = 17 * s, gap = 9 * s;
  const wCode = g.measureText(p.code).width, wLet = g.measureText(p.letters).width, wNum = g.measureText(p.number).width;
  let total = wCode + gapSeal + wLet + gap + wNum;
  let k = Math.min(1, (x1 - x0) / total);
  fs *= k; total *= k;
  g.font = font(fs);
  let x = x0 + (x1 - x0 - total) / 2;
  const base = H / 2 + fs * 0.36;
  g.fillStyle = '#111';
  g.textAlign = 'left';
  g.fillText(p.code, x, base);
  x += wCode * k;
  // Plaketten: oben HU (farbig), unten Stadtsiegel
  const sx = x + (gapSeal * k) / 2, sr = Math.min(6.2 * s, gapSeal * k * 0.42);
  g.fillStyle = '#e8a33a'; g.beginPath(); g.arc(sx, H / 2 - sr - 1 * s, sr, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b9bcc2'; g.beginPath(); g.arc(sx, H / 2 + sr + 1 * s, sr, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#111';
  x += gapSeal * k;
  g.fillText(p.letters, x, base);
  x += wLet * k + gap * k;
  g.fillText(p.number, x, base);
}
