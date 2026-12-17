// Kfz-Kennzeichen: zufällige für den Verkehr (Städte der Ausfahrten, deutsch), Zeichnen für Menüs.
// Das weltweite System (Länderprofile, Regeln, Zufall) steckt in platecore.js, die Zeichen-Engine in platedraw.js.
import { drawPlateFrame } from './plateframe.js?v=20261217220049';
import { loadProfile, whenReady, drawPlateSide, normalizePlate, plateText as textOf, loadIndex } from './platecore.js?v=20261217220049';

// Kürzel der Städte an den Ausfahrten: Kamp-Lintfort (Kreis Wesel: WES, MO), Duisburg, Oberhausen, Bottrop,
// Essen, Gelsenkirchen, Herne, Castrop-Rauxel, Dortmund
export const CITY_CODES = ['WES', 'MO', 'DU', 'OB', 'BOT', 'E', 'GE', 'HER', 'CAS', 'DO'];

// in Deutschland nicht vergebene Buchstabenfolgen
export const BLOCKED = new Set(['HJ', 'KZ', 'NS', 'SA', 'SS', 'AH', 'HH', 'IS', 'SD']);
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWXYZ';
const pick = (a) => a[(Math.random() * a.length) | 0];

// das deutsche Profil wird sofort geladen (Verkehr, Startauto); die Länderliste für das Menü ebenfalls
export const plateSystem = Promise.all([loadProfile('DE'), loadIndex()]).catch((e) => console.warn('Kennzeichen-Daten', e));

/** zufälliges deutsches Kennzeichen aus den Städten an der Strecke (Verkehr) */
export function randomPlate() {
  const code = pick(CITY_CODES);
  let letters;
  do letters = pick(LETTERS) + (Math.random() < 0.8 ? pick(LETTERS) : '');
  while (BLOCKED.has(letters));
  const maxDigits = Math.min(4, 8 - code.length - letters.length);
  const digits = 1 + Math.floor(Math.random() * maxDigits * 0.999);
  const lo = digits === 1 ? 1 : 10 ** (digits - 1);
  const number = String(lo + Math.floor(Math.random() * (10 ** digits - lo)));
  return normalizePlate({ country: 'D', code, letters, number });
}

export const plateText = (p) => textOf(normalizePlate(p));

/** Kennzeichen in ein vorhandenes Canvas einpassen (Menüs, Profil); lädt fehlende Daten nach und zeichnet dann neu */
export function drawPlate(canvas, p, side = 'rear') {
  const q = normalizePlate(p);
  canvas._plate = q;
  const frame = (sz) => {   // Rahmen um das eingepasste Schild
    if (!sz || !q.frame) return;
    const k = Math.min(canvas.width / sz.w, canvas.height / sz.h) * 0.98;
    drawPlateFrame(canvas, q.frame, { x: (canvas.width - sz.w * k) / 2, y: (canvas.height - sz.h * k) / 2, w: sz.w * k, h: sz.h * k });
  };
  const done = drawPlateSide(canvas, q, side, { fit: true });
  frame(done);
  whenReady(q).then(() => { if (canvas._plate === q) frame(drawPlateSide(canvas, q, side, { fit: true })); }).catch(() => {});
  return done;
}
