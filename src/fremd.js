// Angaben anderer Spieler (Server, 1v1-Kanal, importierter Spielstand) auf harmlose Werte bringen, bevor eine Ansicht sie zeigt.
// Eine Stelle statt vieler: Texte ohne HTML-Zeichen, Zahlenfelder als Zahl, Fahrzeuge nur aus der eigenen Liste.
import { CARS } from './garage.js?v=20261224112555';

const ZAHL = new Set(['km', 'bestKm', 'best_km', 'week_km', 'runs', 'escapes', 'haarscharf', 'topSpeed', 'cars', 'streak', 'missions', 'gbest', 'w1v1', 'best', 'week_best', 'score', 'time',
  'likes', 'likes_total', 'rank']);
const ROH = new Set(['data', 'access_token', 'refresh_token']);      // geprüft an anderer Stelle (Geisterfahrt) bzw. nie angezeigt
const kennt = (k) => typeof k === 'string' && CARS.some((c) => c.key === k);
const text = (s) => s.replace(/[<>"`]/g, '');

/** Wert samt Inhalt prüfen; unveränderte Angaben bleiben gleich */
export function sauber(v, key = '', tiefe = 0) {
  if (tiefe > 12) return null;
  if (typeof v === 'string') {
    if (ROH.has(key)) return v;
    if (key === 'car') return kennt(v) ? v : 'golf';
    if (key === 'fav') return kennt(v) ? v : null;
    if (ZAHL.has(key)) { const n = Number(v); return Number.isFinite(n) ? n : 0; }
    return text(v);
  }
  if (Array.isArray(v)) return v.map((x) => sauber(x, key === 'cars' ? '' : key, tiefe + 1));
  if (v && typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) if (k !== '__proto__') o[text(k)] = sauber(x, k, tiefe + 1);
    return o;
  }
  return v;
}
