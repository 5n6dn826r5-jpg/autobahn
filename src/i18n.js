// Texte und Zahlenformate in der gewählten Sprache. Jede sichtbare Zeichenkette kommt über t() oder th() aus data/sprachen/<code>.json.
//   t('garage.filter.owned')                       reiner Text (textContent, Attribute per setAttribute, Canvas)
//   th('crash.video.text', { points: 1200 })       Text für HTML-Vorlagen: Werte und Text sind entschärft, erlaubt sind nur einfache Marken wie <b>
//   Mehrzahl:  "{count, plural, one {# Stufe} other {# Stufen}}"     Auswahl: "{kind, select, car {Auto} other {Teil}}"
// Zahlen als Wert werden in der Sprache formatiert; Codes, IDs und Versionen deshalb immer als Zeichenkette übergeben.
// Verschachtelte Übersetzungen als Funktion übergeben ({ car: () => t('…') }), dann stimmen sie auch nach einem Sprachwechsel.
const S = globalThis.__sprache || { LISTE: [], NACH: {}, kataloge: {}, k: 'de', wahl: { m: 'bestand', k: 'de' }, kette: (k) => [k, 'de', 'en'], lade: async () => ({}), setzeWurzel() {}, erkenne: () => 'de', gueltig: (k) => k, geraet: () => ['de'], ausStand: () => ({ m: 'bestand', k: 'de' }), pseudo: false };

const info = (k = S.k) => S.NACH[k] || { k, l: k, f: k, r: [] };
const entw = (() => { try { return /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]sprachtest=/.test(location.search); } catch { return false; } })();
const gemeldet = new Set();
/** Rückfälle und fehlende Texte (nur Entwicklung): Schlüssel → benutzte Sprache */
export const rueckfaelle = new Map();
function melde(key, statt) {
  if (gemeldet.has(key)) return; gemeldet.add(key); rueckfaelle.set(key, statt);
  if (entw) console.warn(`[Sprache] ${S.k}: „${key}“ fehlt${statt ? `, Ersatz aus ${statt}` : ''}`);
}

// ---------------------------------------------------------------- Meldungen übersetzen (kleine Teilmenge von ICU MessageFormat)
/** "Text {name} {n, plural, one {…} other {…}}" → Baum. Geschweifte Klammern sind immer Platzhalter; Apostrophe bleiben Apostrophe. */
export function zerlege(s) {
  let i = 0;
  const text = (inPlural) => {
    const teile = []; let roh = '';
    const ab = () => { if (roh) { teile.push(roh); roh = ''; } };
    while (i < s.length && s[i] !== '}') {
      if (s[i] === '{') { ab(); teile.push(platz()); } else if (inPlural && s[i] === '#') { ab(); teile.push({ a: '#' }); i++; } else roh += s[i++];
    }
    ab(); return teile;
  };
  const platz = () => {
    i++; const m = /^\s*([\w-]+)\s*/.exec(s.slice(i)); if (!m) throw new SyntaxError(`Platzhalter in „${s}“`);
    i += m[0].length; const n = m[1];
    if (s[i] === '}') { i++; return { a: 'wert', n }; }
    const f = /^,\s*(plural|selectordinal|select)\s*,\s*/.exec(s.slice(i)); if (!f) throw new SyntaxError(`Format bei {${n}} in „${s}“`);
    i += f[0].length; const w = {};
    for (;;) {
      const k = /^\s*(=\d+|[\w-]+)\s*\{/.exec(s.slice(i)); if (!k) break;
      i += k[0].length; w[k[1]] = text(f[1] !== 'select'); if (s[i] !== '}') throw new SyntaxError(`Klammer in „${s}“`); i++;
    }
    const e = /^\s*\}/.exec(s.slice(i)); if (!e || !w.other) throw new SyntaxError(`„other“ oder Klammer fehlt in „${s}“`);
    i += e[0].length; return { a: f[1], n, w };
  };
  const b = text(false); if (i < s.length) throw new SyntaxError(`Klammer in „${s}“`);
  return b;
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Text für HTML entschärfen */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
const MARKE = /&lt;(\/?(?:b|strong|em|i|small|span|u|br|p|ul|li|h3)\/?)&gt;/g;
/** Text des Katalogs für HTML: entschärft, nur einfache Marken ohne Eigenschaften bleiben */
const katalogHtml = (v) => String(v).replace(/&nbsp;/g, '\u00a0').replace(/[&<>"']/g, (c) => ESC[c]).replace(MARKE, '<$1>');
/** fertiges, sicheres HTML als Wert für th(): { icon: roh('<svg …>') } */
export const roh = (html) => ({ __html: String(html) });

const RTL_ZEICHEN = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
/** Werte in gemischter Schreibrichtung abgrenzen (Fahrername in arabischem Satz, arabischer Name in deutschem Satz) */
const abgrenzen = (v) => (v && (rtl() || RTL_ZEICHEN.test(v)) ? `\u2068${v}\u2069` : v);

let regeln = null, regelnFuer = '';
export function mehrzahl(n, art = 'cardinal') {
  const l = info().p || info().f, id = l + art;
  if (regelnFuer !== id) { try { regeln = new Intl.PluralRules(l, { type: art }); } catch { regeln = { select: (x) => (x === 1 ? 'one' : 'other') }; } regelnFuer = id; }
  return regeln.select(n);
}
function baue(teile, p, html, hash) {
  let o = '';
  for (const x of teile) {
    if (typeof x === 'string') { o += html ? katalogHtml(x) : x; continue; }
    if (x.a === '#') { o += html ? esc(zahl0(hash)) : zahl0(hash); continue; }
    let v = p ? p[x.n] : undefined; if (typeof v === 'function') v = v();
    if (x.a === 'wert') {
      if (v === undefined || v === null) { if (entw) console.warn(`[Sprache] Wert {${x.n}} fehlt`); continue; }
      if (typeof v === 'object' && '__html' in v) o += html ? v.__html : v.__html.replace(/<[^>]*>/g, '');
      else { const r = typeof v === 'number' ? zahl0(v) : abgrenzen(String(v)); o += html ? esc(r) : r; }
      continue;
    }
    if (x.a === 'select') { o += baue(x.w[String(v)] || x.w.other, p, html, hash); continue; }
    const n = Number(v) || 0;
    o += baue(x.w[`=${n}`] || x.w[mehrzahl(n, x.a === 'selectordinal' ? 'ordinal' : 'cardinal')] || x.w.other, p, html, n);
  }
  return o;
}

let fertig = new Map();      // Schlüssel → zerlegte Meldung der aktuellen Sprache
function finde(key) {
  for (const k of S.kette(S.k)) { const s = S.kataloge[k]?.[key]; if (typeof s === 'string' && s !== '') { if (k !== S.k) melde(key, k); return s; } }
  melde(key, ''); return '';
}
const PSEUDO = { a: 'áá', e: 'éé', i: 'í', o: 'óó', u: 'úú', A: 'Á', E: 'É', O: 'Ó', U: 'Ú', n: 'ñ', s: 'š' };
const dehne = (teile) => teile.map((x) => (typeof x === 'string' ? x.split(/(<[^>]*>)/).map((y) => (y[0] === '<' ? y : y.replace(/[aeiouAEOUns]/g, (c) => PSEUDO[c]))).join('') : x.w ? { ...x, w: Object.fromEntries(Object.entries(x.w).map(([k, v]) => [k, dehne(v)])) } : x));
function meldung(key) {
  let m = fertig.get(key);
  if (!m) { const s = finde(key); try { m = zerlege(s); } catch (e) { if (entw) console.error(e.message); m = [s.replace(/[{}]/g, '')]; } if (S.pseudo) m = dehne(m); fertig.set(key, m); }
  return m;
}

/** Werte, die schon als Text in der Sprache kommen („1,2 km“, „4,99 €“), für spätere Sprachwechsel wieder an ihre Herkunft binden */
function hebe(p) {
  if (!p || streift) return p;
  let q = p;
  for (const n in p) { const v = p[n]; if (typeof v !== 'string' || !/\d/.test(v)) continue; const id = eng(v), f = merk.get(id) || merkZahl.get(id); if (f) { if (q === p) q = { ...p }; q[n] = f; } }
  return q;
}
/** Text in der aktuellen Sprache */
export function t(key, p) { const o = baue(meldung(key), p, false), q = hebe(p); merke(o, () => t(key, q)); return o; }
/** Text für HTML-Vorlagen (Inhalt und Attribute) */
export function th(key, p) { const o = baue(meldung(key), p, true), q = hebe(p); merke(o, () => th(key, q), true); return o; }
/** Gibt es den Text? (für Schlüssel aus Daten, z. B. Servermeldungen) */
export const gibts = (key) => S.kette(S.k).some((k) => typeof S.kataloge[k]?.[key] === 'string');

// ---------------------------------------------------------------- Zahlen, Einheiten, Zeiten
const formate = new Map();
/** gemerkter Formatierer: form('num', { maximumFractionDigits: 1 }) */
function form(art, opt) {
  const id = art + JSON.stringify(opt || ''); let f = formate.get(id);
  if (!f) {
    const C = art === 'num' ? Intl.NumberFormat : art === 'dat' ? Intl.DateTimeFormat : Intl.ListFormat;
    for (const l of [info().f, 'en']) { try { f = new C(l, opt); break; } catch { /* Region unbekannt */ } }
    // Schweiz: je nach Browser kommt ' oder ’ als Tausenderzeichen, im Spiel immer ’
    if (art === 'num' && info().f === 'de-CH') { const g = f; f = { format: (n) => g.format(n).replace(/'/g, '’') }; }
    formate.set(id, f);
  }
  return f;
}
const GANZ = { maximumFractionDigits: 0 }, STD = { maximumFractionDigits: 2 };
// Kleine ganze Zahlen kommen in jedem Bild vor (HUD): ohne Formatierer. Wert −0 vermeiden.
const zahl0 = (n) => (Number.isInteger(n) && n >= 0 && n < 1000 ? String(n) : form('num', STD).format(n + 0));
/** ganze Zahl mit Tausendertrennung: 1.119.482 / 1’119’482 / 1,119,482 */
export function zahl(n) { const w = Math.round(Number(n) || 0) + 0; if (w >= 0 && w < 1000) return String(w); const o = form('num', GANZ).format(w); merke(o, () => zahl(n)); return o; }
/** Zahl mit Nachkommastellen: dez(3.14159, 2) → 3,14 · dez(x, 0, 2) → höchstens zwei */
export function dez(n, von = 1, bis = von) { const o = form('num', { minimumFractionDigits: von, maximumFractionDigits: bis }).format(+(Number(n) || 0).toFixed(bis) + 0); merke(o, () => dez(n, von, bis)); return o; }
/** mit Vorzeichen: +1.200 / −300 */
/** Vorzeichen, Zahl und Zeichen bleiben auch in Texten von rechts nach links in dieser Reihenfolge */
export const links = (s) => (rtl() ? `\u200e${s}` : s);
export function plus(n) { const o = links(`${n < 0 ? '−' : '+'}${zahl(Math.abs(n))}`); if (Math.abs(n) >= 1000) merke(o, () => plus(n)); return o; }
/** Prozent aus 0…100: 40 % */
export function prozent(p, stellen = 0) { const o = form('num', { style: 'percent', maximumFractionDigits: stellen }).format((Number(p) || 0) / 100); merke(o, () => prozent(p, stellen)); return o; }
/** Meter als Kilometer mit Einheit: 1,2 km */
/** Geldbetrag: nur die Schreibweise folgt der Sprache, Betrag und Währung kommen unverändert vom Aufrufer. geld(4.99, 'EUR') */
export function geld(betrag, waehrung) { const o = form('num', { style: 'currency', currency: waehrung, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(betrag).replace(/[\u00a0\u202f]/g, ' '); merke(o, () => geld(betrag, waehrung)); return o; }
export const km = (m, stellen = 1) => t('common.unit.km', { n: () => dez(m / 1000, stellen) });
/** Geschwindigkeit mit Einheit */
export const kmh = (v) => t('common.unit.kmh', { n: () => zahl(v) });
/** Sekunden als Uhr 1:23 (Spielzeiten, in allen Sprachen gleich) */
export const uhr = (s) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
/** Restzeit in Worten, zwei größte Einheiten: 2 Tage 3 Std. · 5 Std. 12 Min. · 40 Sek. (ms) */
export function dauer(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s / 3600) % 24, m = Math.floor(s / 60) % 60;
  if (d) return h ? t('common.time.daysHours', { d, h }) : t('common.time.days', { count: d });
  if (h) return m ? t('common.time.hoursMinutes', { h, m }) : t('common.time.hours', { count: h });
  return m ? t('common.time.minutes', { count: m }) : t('common.time.seconds', { count: s });
}
/** Datum: datum(zeit) → 24.12.2026 · mit Intl-Angaben, z. B. { day: 'numeric', month: 'long' } */
export function datum(d, opt = { day: 'numeric', month: 'numeric', year: 'numeric' }) { const x = d instanceof Date ? d : new Date(d); if (Number.isNaN(+x)) return '–'; const o = form('dat', opt).format(x); merke(o, () => datum(d, opt)); return o; }
/** Uhrzeit: 14:05 */
export const uhrzeit = (d) => datum(d, { hour: '2-digit', minute: '2-digit' });
/** Aufzählung: A, B und C */
export function aufzaehlung(l, type = 'conjunction') { const o = form('list', { style: 'long', type }).format(l.map(String)); merke(o, () => aufzaehlung(l, type)); return o; }

// ---------------------------------------------------------------- Zustand und Wechsel
export const rtl = () => !!info().rtl;
export const sprache = () => S.k;
export const sprachInfo = info;
export const SPRACHEN = S.LISTE;
/** Betriebsart: 'auto' (Gerätesprache) | 'manuell' | 'bestand' (Spielstand von früher, noch nie gewählt) | 'neu' (erster Start) */
export const wahl = () => S.wahl;
export const geraetesprachen = () => S.geraet();
export const erkannt = () => S.erkenne();
/** Paket, das beim Start gefehlt hat (ohne Netz); dann läuft eine Ersatzsprache */
export const fehltPaket = () => S.ersatz || '';
/** Schriften für Canvas-Texte: Spielschrift nur, wenn sie die Zeichen der Sprache hat */
export const schrift = () => { try { return getComputedStyle(document.documentElement).getPropertyValue('--fam-cond').trim() || "'Barlow Condensed', sans-serif"; } catch { return 'sans-serif'; } };
/** Großschreibung nach den Regeln der Sprache (türkisches i/İ); Schriften ohne Großbuchstaben bleiben, wie sie sind */
export const gross = (s) => { try { return s.toLocaleUpperCase(info().l); } catch { return s.toUpperCase(); } };

const horcher = new Set();
/** wird nach jedem Sprachwechsel gerufen; Rückgabe: abmelden */
export const beiWechsel = (f) => { horcher.add(f); return () => horcher.delete(f); };

/** Text in einer bestimmten Sprache (Vorschau in der Sprachauswahl), Paket muss geladen sein */
export function tIn(k, key, p) {
  const alt = S.k, m = fertig, fo = formate.size ? new Map(formate) : null;
  S.k = k; fertig = new Map(); formate.clear();
  try { return baue(meldung(key), p, false); } finally { S.k = alt; fertig = m; formate.clear(); if (fo) for (const [a, b] of fo) formate.set(a, b); }
}
export const ladeSprache = (k) => S.lade(k);

let auftrag = 0;
/** Sprache anwenden, ohne etwas zu speichern. Bei schnellen Wechseln gewinnt der letzte Auftrag.
 *  → 'ok' | 'ueberholt' | 'fehlt' (Paket nicht ladbar, bisherige Sprache bleibt) */
export async function wende(k) {
  const id = ++auftrag; k = S.gueltig(k) || 'en';
  try { await S.lade(k); } catch { return id === auftrag ? 'fehlt' : 'ueberholt'; }
  await Promise.race([Promise.all(S.kette(k).slice(1).map((x) => S.lade(x).catch(() => {}))), new Promise((ok) => setTimeout(ok, 1500))]);
  if (id !== auftrag) return 'ueberholt';
  S.ersatz = '';
  if (k !== S.k) schalte(k);
  S.merke(k);                                   // für den nächsten Start ohne Netz
  return 'ok';
}
/** laufenden Wechsel verwerfen (Spieler bricht ab, während das Paket noch lädt) */
export const verwirf = () => { auftrag++; };
function schalte(k) {
  const alt = new Map([...merkZahl, ...merk]), altH = merkHtml;
  merk = new Map(); merkHtml = new Map(); merkZahl = new Map();        // nur was in der neuen Sprache entsteht oder umgestellt wird, zählt weiter
  S.k = k; fertig = new Map(); formate.clear(); regelnFuer = ''; gemeldet.clear();
  S.setzeWurzel(k);
  streife(document.body, alt, altH);
  texte(document);
  for (const f of [...horcher]) { try { f(k); } catch (e) { console.error('Sprachwechsel', e); } }
}
/** Wahl im Spielstand ablegen (save.settings.sprache) und anwenden. m: 'auto' | 'manuell' */
export async function waehle(save, m, k) {
  const ziel = m === 'auto' ? S.erkenne() : S.gueltig(k) || 'en', r = await wende(ziel);
  if (r !== 'ok') return r;
  save.settings.sprache = m === 'auto' ? { m: 'auto', k: ziel } : { m: 'manuell', k: ziel };
  S.wahl = { m, k: ziel };
  return 'ok';
}
/** nach einem Wechsel des Spielstands (Anmelden, Abmelden, Wiederherstellen): dessen Sprache übernehmen */
export async function ausSpielstand(save) { const w = S.ausStand(save); S.wahl = w; return wende(w.k); }

// ---------------------------------------------------------------- Feste Texte im HTML
//   data-t="schluessel"  Inhalt (mit data-t-n="3" für {count}) · data-t-label / data-t-alt / data-t-title / data-t-platz  aria-label, alt, title, placeholder
const ATTR = { 'data-t-label': 'aria-label', 'data-t-alt': 'alt', 'data-t-title': 'title', 'data-t-platz': 'placeholder' };
export function texte(wurzel) {
  // Katalogschlüssel enthalten immer einen Punkt; andere data-t-Werte sind Kennungen einzelner Seiten
  for (const e of wurzel.querySelectorAll('[data-t*="."]')) { const n = e.getAttribute('data-t-n'), h = th(e.getAttribute('data-t'), n === null ? undefined : { count: +n }); if (e.innerHTML !== h) e.innerHTML = h; }
  for (const [d, a] of Object.entries(ATTR)) for (const e of wurzel.querySelectorAll(`[${d}]`)) e.setAttribute(a, t(e.getAttribute(d)));
}

// ---------------------------------------------------------------- Bereits Sichtbares umstellen
// t(), th() und die Zahlenformate merken sich, woraus ein Text entstanden ist. Beim Wechsel werden damit auch offene Dialoge,
// Countdowns und Meldungen umgestellt, ohne sie neu aufzubauen: keine Knöpfe, Eingaben, Rollstände oder Fristen gehen verloren.
// Inhalte von Spielern (Namen, Nachrichten) tragen translate="no" und bleiben unangetastet.
// Reine Zahlen liegen getrennt: der Punktestand ändert sich während der Fahrt ständig und würde sonst alle Texte verdrängen.
const MERK_MAX = 6000, ZAHL_MAX = 500, NUR_ZAHL = /^[+−-]?[\d.,'’\s\u200e\u200f\u00a0\u202f%]+$/;
let merk = new Map(), merkHtml = new Map(), merkZahl = new Map(), streift = false;
const eng = (s) => s.replace(/\s+/g, ' ').trim();
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const blank = (h) => eng(h.replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (x) => ENT[x]));
function merke(o, neu, html = false) {
  if (streift || !o) return;
  const ziel = html && o.includes('<') ? merkHtml : merk, id = html ? blank(o) : eng(o);
  if (!id || /^\d+$/.test(id)) return;
  if (NUR_ZAHL.test(id)) { merkZahl.delete(id); merkZahl.set(id, neu); if (merkZahl.size > ZAHL_MAX) merkZahl.delete(merkZahl.keys().next().value); return; }
  ziel.delete(id); ziel.set(id, html && ziel === merk ? () => { const x = neu(); return x.replace(/&(amp|lt|gt|quot|#39);/g, (y) => ENT[y]); } : neu);
  if (ziel.size > MERK_MAX) ziel.delete(ziel.keys().next().value);
}
// Zwei deutsche Wörter können in einer anderen Sprache gleich heißen (Strecke, Distanz → distance). Darum behält jede umgestellte
// Stelle ihre eigene Herkunft; sie gilt, solange dort noch der umgestellte Text steht.
const HERKUNFT = new WeakMap();
const herkunft = (n, art, id, alt) => { const h = HERKUNFT.get(n)?.[art]; return h && h.o === id ? h.f : alt.get(id); };
const binde = (n, art, o, f) => { let h = HERKUNFT.get(n); if (!h) HERKUNFT.set(n, h = {}); h[art] = { o: eng(o), f }; };
const LESBAR = ['aria-label', 'title', 'alt', 'placeholder', 'aria-valuetext', 'aria-description'];
function streife(wurzel, alt, altH) {
  if (!wurzel) return;
  const neuH = [], neue = [];
  streift = true;
  try {
    if (altH.size) for (const e of wurzel.querySelectorAll('*')) {
      if (!e.firstElementChild || e.childElementCount > 12 || e.closest('[translate="no"],svg,script,style')) continue;
      const f = herkunft(e, 'html', eng(e.textContent), altH); if (!f) continue;
      if ([...e.querySelectorAll('*')].some((x) => !/^(B|STRONG|EM|I|SMALL|SPAN|U|BR|P|UL|LI|H3)$/.test(x.tagName) || x.id)) continue;
      const h = f(), k = e.childElementCount === 1 && e.firstElementChild;
      if (k && k.firstElementChild && eng(k.textContent) === eng(e.textContent) && !new RegExp(`^<${k.tagName}\\b`, 'i').test(h)) continue;      // Der Text gehört dem inneren Element, die Hülle darum bleibt
      if (h && e.innerHTML !== h) e.innerHTML = h; if (h) binde(e, 'html', e.textContent, f); neuH.push([h, f]);
    }
    const g = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (n.nodeType === 1 && (n.getAttribute('translate') === 'no' || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    for (let n = g.nextNode(); n; n = g.nextNode()) {
      if (n.nodeType === 3) {
        const v = n.nodeValue, id = eng(v); if (!id) continue;
        const f = herkunft(n, 'text', id, alt); if (!f) continue;
        const o = f(); if (o && o !== id) n.nodeValue = v.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + o + b);
        if (o) { neue.push([o, f]); binde(n, 'text', o, f); }
      } else for (const a of LESBAR) if (n.hasAttribute(a)) { const f = herkunft(n, a, eng(n.getAttribute(a)), alt); if (f) { const o = f(); if (o) { n.setAttribute(a, o); neue.push([o, f]); binde(n, a, o, f); } } }
    }
  } finally { streift = false; }
  for (const [o, f] of neue) (NUR_ZAHL.test(eng(o)) ? merkZahl : merk).set(eng(o), f);
  for (const [h, f] of neuH) if (h) merkHtml.set(blank(h), f);
}

export const bereit = () => S.bereit || Promise.resolve();
