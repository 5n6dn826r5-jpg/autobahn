// Prüfregeln für einen übersetzten Text gegen die deutsche Quelle (benutzt von paket.mjs und tests/sprachen-katalog.test.mjs)
import { zerlege } from '../../src/i18n.js';
/** Namen, die in jeder Sprache genau so stehen bleiben */
export const MARKEN = ['Highway Overdose', 'HIGHWAY OVERDOSE', 'Battle Pass', 'Google Play', 'App Store', 'PayPal', 'Stripe', 'Apple', 'Google', 'TikTok', 'Instagram', 'Discord'];
/** Sprachen, deren Schriftzeichen etwa doppelt so breit laufen wie lateinische */
const BREIT = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]/g;
export const breite = (s) => { const n = s.replace(/<[^>]+>/g, ''); return [...n].length + (n.match(BREIT) || []).length * 0.8; };
const regeln = new Map();
export const mehrzahlformen = (l, art = 'cardinal') => { const k = l + art; if (!regeln.has(k)) regeln.set(k, new Intl.PluralRules(l, { type: art }).resolvedOptions().pluralCategories); return regeln.get(k); };

/** Baum → Platzhalter (Menge), Formatstellen, sichtbarer Text der längsten Form */
export function lese(s) {
  const werte = new Set(), stellen = [];
  const geh = (b) => { for (const x of b) { if (typeof x === 'string' || x.a === '#') continue; werte.add(x.n); if (x.a !== 'wert') { stellen.push(x); for (const f of Object.values(x.w)) geh(f); } } };
  const baum = zerlege(s); geh(baum);
  const lang = (b) => b.map((x) => (typeof x === 'string' ? x : x.a === '#' ? '00' : x.a === 'wert' ? '' : Object.values(x.w).map(lang).sort((a, c) => breite(c) - breite(a))[0])).join('');
  return { werte, stellen, text: lang(baum) };
}
const marken = (s) => (s.match(/<\/?[a-z0-9]+\/?>/g) || []).sort().join('');
const markenJeForm = (b) => [...new Set(b.map((x) => (typeof x === 'string' ? x : '')).join('').match(/<\/?[a-z0-9]+\/?>/g) || [])].sort().join('');

/** → { fehler: [], hinweise: [] } · l: Eintrag aus LISTE (sprachstart.js), q: Eintrag der Quelle */
export function pruefeText(k, q, s, l) {
  const fehler = [], hinweise = [];
  if (typeof s !== 'string' || !s.trim()) return { fehler: ['leer'], hinweise };
  let a, b; try { b = lese(q.de); } catch (e) { return { fehler: [`Quelle: ${e.message}`], hinweise }; }
  try { a = lese(s); } catch (e) { return { fehler: [e.message], hinweise }; }
  for (const n of b.werte) if (!a.werte.has(n)) fehler.push(`Platzhalter {${n}} fehlt`);
  for (const n of a.werte) if (!b.werte.has(n)) fehler.push(`Platzhalter {${n}} gibt es im Original nicht`);
  for (const x of a.stellen) {
    const o = b.stellen.find((y) => y.n === x.n);
    if (x.a === 'select') {
      if (!o || o.a !== 'select') { fehler.push(`Auswahl {${x.n}} gibt es im Original nicht`); continue; }
      for (const w of Object.keys(o.w)) if (!x.w[w]) fehler.push(`Auswahl {${x.n}}: „${w}“ fehlt`);
      for (const w of Object.keys(x.w)) if (!o.w[w]) fehler.push(`Auswahl {${x.n}}: „${w}“ gibt es nicht`);
    } else {
      const f = mehrzahlformen(l.p || l.l, x.a === 'selectordinal' ? 'ordinal' : 'cardinal');
      // Deutsch: gibt das Original nur „other“ an, sind Einzahl und Mehrzahl gleich („1 Std.“, „2 Std.“)
      if (!(/^(de|gsw)/.test(l.k) && o && !o.w.one)) for (const w of f) if (!x.w[w]) fehler.push(`Mehrzahl {${x.n}}: Form „${w}“ fehlt (nötig: ${f.join(', ')})`);
      for (const w of Object.keys(x.w)) if (!w.startsWith('=') && !f.includes(w)) fehler.push(`Mehrzahl {${x.n}}: Form „${w}“ gibt es in dieser Sprache nicht`);
    }
  }
  for (const y of b.stellen) if (y.a === 'select' && !a.stellen.some((x) => x.n === y.n)) fehler.push(`Auswahl {${y.n}} fehlt`);
  for (const y of b.stellen) if (y.a !== 'select' && !a.stellen.some((x) => x.n === y.n) && mehrzahlformen(l.p || l.l).length > 1) hinweise.push(`Mehrzahl {${y.n}} nicht unterschieden`);
  if (!b.stellen.length && !a.stellen.length ? marken(q.de) !== marken(s) : markenJeForm(zerlege(q.de)) !== markenJeForm(zerlege(s))) fehler.push(`andere HTML-Marken (${marken(q.de) || 'keine'} ≠ ${marken(s) || 'keine'})`);
  for (const m of MARKEN) if (q.de.includes(m) && !s.includes(m)) hinweise.push(`„${m}“ fehlt`);
  if (/^\s|\s$/.test(s) !== /^\s|\s$/.test(q.de)) fehler.push('Leerzeichen am Rand');
  if (/[\u200b-\u200d]/.test(s) && !['hi', 'ar'].includes(l.k)) hinweise.push('unsichtbares Zeichen');
  if (/  /.test(s) && !/  /.test(q.de)) fehler.push('doppeltes Leerzeichen');
  if (/ß/.test(s) && l.k !== 'de') fehler.push('ß');
  if (/&(?!nbsp;)[a-z]+;/i.test(s)) fehler.push('HTML-Kürzel');
  if (q.max && breite(a.text) > Math.max(q.max, breite(b.text)) * 1.15 + 1) hinweise.push(`lang: ${Math.round(breite(a.text))} statt höchstens ${q.max}`);
  if (!q.gleich && !['de', 'de-CH', 'gsw-CH-x-aargau'].includes(l.k) && s === q.de && /\p{L}{4}/u.test(b.text)) hinweise.push('unverändert deutsch');
  const zahlen = (x) => (x.replace(/\{[^{}]*\}/g, ' ').match(/\d+/g) || []).sort().join(' ');
  if (!b.stellen.length && zahlen(q.de) !== zahlen(s)) hinweise.push(`andere Zahlen (${zahlen(q.de)} ≠ ${zahlen(s)})`);
  const schrift = { ar: /\p{Script=Arabic}/u, ru: /\p{Script=Cyrillic}/u, uk: /\p{Script=Cyrillic}/u, el: /\p{Script=Greek}/u, th: /\p{Script=Thai}/u, hi: /\p{Script=Devanagari}/u, ko: /\p{Script=Hangul}/u, ja: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u, 'zh-Hans': /\p{Script=Han}/u, 'zh-Hant': /\p{Script=Han}/u }[l.k];
  if (schrift && !q.gleich && !schrift.test(s) && /\p{L}{4}/u.test(b.text)) hinweise.push('ohne Zeichen der eigenen Schrift');
  return { fehler, hinweise };
}
