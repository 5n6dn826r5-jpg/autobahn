import { offensive } from './wortfilter.js?v=20261229210611';
// HIGHWAY OVERDOSE – weltweites Kennzeichensystem: Länderprofile, Eingaberegeln, Zufall, Text, Migration.
// Eingabe und Zufallsgenerator benutzen dieselben Regeln (validate). Länderprofile liegen in data/plates/<ISO>.json
// und werden erst geladen, wenn ein Land gebraucht wird. Gezeichnet wird mit platedraw.js.
//
// Ein Kennzeichen: { iso: 'DE', f: { Feldwerte }, rear: 'Variante', front: 'Variante' | 'none' }
// Deutsche Kennzeichen behalten zusätzlich die alten Felder { country: 'D', code, letters, number }
// (gleicher Online-Schlüssel wie früher, reservierte Kennzeichen bleiben gültig).
import { drawLayout, fertig, ready as assetsReady } from './platedraw.js?v=20261229210611';
import { t, gibts } from './i18n.js?v=20261229210611';

const V = new URL(import.meta.url).searchParams.get('v') || '1';
const BASE = new URL('../', import.meta.url).href;
const getJSON = (path) => fetch(`${BASE}${path}?v=${V}`).then((r) => { if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`); return r.json(); });

// ---------------------------------------------------------------- Länderliste und Profile
let index = null, indexP = null;
export function loadIndex() {
  if (!indexP) indexP = getJSON('data/plates/index.json').then((d) => { for (const c of d.countries) landesname(c); index = d; return d; });
  return indexP;
}
/** Ländername: de ist ab jetzt der Name in der Sprache des Spiels, deutsch der Eintrag aus der Liste (für die Suche) */
function landesname(c) {
  c.deutsch = c.de;
  Object.defineProperty(c, 'de', { enumerable: true, configurable: true, get: () => { const k = `plate.country.${c.iso}`; return gibts(k) ? t(k) : c.deutsch; } });
}
export const indexSync = () => index;
export const countryOf = (iso) => index?.countries.find((c) => c.iso === iso) || null;

const profiles = new Map(), profP = new Map(), lists = new Map();
export function loadProfile(iso) {
  if (profiles.has(iso)) return Promise.resolve(profiles.get(iso));
  if (!profP.has(iso)) {
    profP.set(iso, getJSON(`data/plates/${iso}.json`).then(async (pr) => {
      // große Auswahllisten (z. B. deutsche Ortskürzel) liegen in eigenen Dateien
      for (const f of pr.fields) if (f.src && !lists.has(f.src)) lists.set(f.src, (await getJSON(f.src)).map((x) => (Array.isArray(x) ? { id: x[0], n: x[1] } : x)));
      profiles.set(iso, pr);
      return pr;
    }).catch((e) => { profP.delete(iso); throw e; }));
  }
  return profP.get(iso);
}
export const profileSync = (iso) => profiles.get(iso) || null;
export const hasProfile = (iso) => !!countryOf(iso)?.profile;

/** Auswahlmöglichkeiten eines Feldes (Regionen, Kürzel, Codes …) */
export function optionsOf(prof, f, p) {
  if (f.src) return lists.get(f.src) || [];
  if (f.opts) return f.opts;
  if (f.from) {           // Optionen hängen von einem anderen Feld ab (z. B. Code je Emirat)
    const r = regionOf(prof, p, f.from);
    return (r && r[f.k]) || f.def || [];
  }
  return [];
}
export function regionOf(prof, p, key) {
  const f = prof.fields.find((x) => x.k === (key || prof.regionField));
  if (!f) return null;
  return optionsOf(prof, f, p).find((o) => o.id === p.f?.[f.k]) || null;
}

/** Feldbeschreibungen mit den Abweichungen der gewählten Region (z. B. Stellenzahl je Kanton) */
export function fieldsOf(prof, p) {
  const r = prof.regionField ? regionOf(prof, p, prof.regionField) : null;
  return prof.fields.map((f) => (r && r.fields && r.fields[f.k] ? { ...f, ...r.fields[f.k] } : f)).filter((f) => !f.when || testWhen(f.when, p));
}
const testWhen = (w, p) => Object.entries(w).every(([k, v]) => (Array.isArray(v) ? v.includes(p.f?.[k]) : p.f?.[k] === v));

// ---------------------------------------------------------------- Beschriftungen in der Sprache des Spiels
// Die Profile (data/plates) nennen Felder, Formate und Hinweise auf Deutsch. Diese Texte sind hier die Kennung für den Sprachkatalog;
// Unbekanntes (neue Länder) erscheint, wie es im Profil steht. Ortsnamen bleiben in der amtlichen Schreibweise.
const FELD = {
  Kennzeichen: 'plate.field.plate', Bezirk: 'plate.field.district', Art: 'plate.field.kind', 'Zahlen und Buchstaben': 'plate.field.numbersLetters', Kanton: 'plate.field.canton',
  Nummer: 'plate.field.number', Kraj: 'plate.field.kraj', 'Erste Ziffer': 'plate.field.firstDigit', Rest: 'plate.field.rest', 'Ortskürzel': 'plate.field.cityCode',
  Buchstaben: 'plate.field.letters', Zahlen: 'plate.field.numbers', 'Matrícula': 'plate.field.matricula', 'Département': 'plate.field.departement', Ortskennung: 'plate.field.areaCode',
  Altersangabe: 'plate.field.age', Zufallsbuchstaben: 'plate.field.randomLetters', Stadt: 'plate.field.city', 'Ziffern und Buchstaben': 'plate.field.digitsLetters', Kennung: 'plate.field.prefix',
  Region: 'plate.field.region', Kenteken: 'plate.field.kenteken', Kreis: 'plate.field.county', Serie: 'plate.field.series', Ort: 'plate.field.place', Provinz: 'plate.field.province',
  'Buchstaben und Zahlen': 'plate.field.lettersNumbers',
};
export const feldName = (f) => (FELD[f.label] ? t(FELD[f.label]) : f.label);
/** Platzhalter im Suchfeld einer langen Auswahlliste */
export const feldHinweis = (f) => (!f.hint ? t('plate.search.code') : f.hint === 'Stadt oder Kürzel suchen' ? t('plate.search.city') : f.hint);
// polnische Kreise, deren Name im Profil selbst deutsch ist
const ORT = { 'Warschau-West': 'plate.region.warsawWest', 'Łódź-Ost': 'plate.region.lodzEast' };
/** Name eines Eintrags (Kanton, Kreis, Art des Kennzeichens); o.n aus dem Profil bleibt für das Schild selbst unverändert */
export function optionName(prof, f, o) {
  const n = o.n;
  if (prof.iso === 'CH' && f.k === 'canton') { const k = `plate.canton.${o.id}`; return gibts(k) ? t(k) : n; }
  if (prof.iso === 'AT' && f.k === 'kind') return o.id === 'wunsch' ? t('plate.kind.custom') : o.id === 'normal' ? t('plate.kind.standard') : n;
  if (prof.iso !== 'PL' && prof.iso !== 'AT') return n;
  let m = /^(\S+) Kreis (.+)$/.exec(n);
  if (m) { const ort = ORT[m[2]]; return t('plate.region.county', { code: m[1], name: ort ? () => t(ort) : m[2] }); }
  m = /^(\S+) Warschau \((.+)\)$/.exec(n);
  if (m) return t('plate.region.warsaw', { code: m[1], name: m[2] });
  m = /^(.+) \((Stadt|Bezirk)\)$/.exec(n);
  return m ? t(m[2] === 'Stadt' ? 'plate.region.city' : 'plate.region.district', { name: m[1] }) : n;
}
const FORMAT = { Einzeilig: 'plate.format.oneLine', Zweizeilig: 'plate.format.twoLine', Langformat: 'plate.format.long', Hochformat: 'plate.format.tall', Lang: 'plate.format.wide', Rechteckig: 'plate.format.square', 'mit UK-Feld': 'plate.format.ukBand', zweizeilig: 'plate.format.sizeTwoLine' };
/** Schildformat, z. B. „Einzeilig 520 × 110“; reine Maße bleiben */
export function formatName(o) {
  const m = /^(\D*?) ?(\d+ × \d+) ?(.*)$/.exec(o.n), k = m && FORMAT[m[1] || m[3]];
  return k ? t(k, { size: m[2] }) : o.n;
}
/** Anmerkung zum Schild des Landes */
export function profilNotiz(prof) { const k = `plate.notes.${prof.iso}`; return prof.notes && gibts(k) ? t(k) : prof.notes || ''; }

// ---------------------------------------------------------------- Zeichenklassen und Formate
const CLASS = { 'A-Z': 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '0-9': '0123456789' };
export function charset(spec) {
  if (!spec) return CLASS['A-Z'];
  if (Array.isArray(spec)) return spec;
  return spec.replace(/A-Z/g, CLASS['A-Z']).replace(/0-9/g, CLASS['0-9']);
}
const chars = (f, kind) => [...charset(kind === 'd' ? '0-9' : f.letters || f.chars || 'A-Z')];

// Format (Seriennummer): X = Buchstabe, 9 = Ziffer, 1 = Ziffer ohne 0, * = Buchstabe oder Ziffer, alles andere = Trennzeichen
const tokens = (pat) => [...pat].filter((c) => 'X91*'.includes(c));
function matchFormat(f, raw, fmt) {
  const tk = tokens(fmt.p);
  if (raw.length !== tk.length) return false;
  const L = chars(f, 'l');
  return tk.every((t, i) => {
    const c = raw[i];
    if (t === 'X') return L.includes(c);
    if (t === '9') return /[0-9]/.test(c);
    if (t === '1') return /[1-9]/.test(c);
    return L.includes(c) || /[0-9]/.test(c);
  });
}
export function formatSerial(fmt, raw) {
  let i = 0, out = '';
  for (const c of fmt.p) {
    if ('X91*'.includes(c)) { if (i >= raw.length) break; out += raw[i++]; } else if (i < raw.length) out += c;
  }
  return out;
}
export const formatsOf = (prof, p, f) => { const r = regionOf(prof, p); return (r && r.formats) || f.formats || []; };

// ---------------------------------------------------------------- Prüfung (Eingabe und Zufall gleich)
/** gibt '' (gültig) oder einen verständlichen Fehlertext zurück */
export function validate(prof, p) { const m = pruefe(prof, p); return m ? m() || '–' : ''; }
/** null (gültig) oder eine Funktion, die den Fehlertext liefert. Der Zufall prüft damit, ohne Texte zu bauen */
function pruefe(prof, p) {
  const fs = fieldsOf(prof, p);
  for (const f of fs) {
    const v = p.f?.[f.k] ?? '';
    const msg = checkField(prof, p, f, v);
    if (msg) return msg;
  }
  if (prof.total) {
    const n = prof.total.of.reduce((a, k) => a + String(p.f?.[k] || '').length, 0);
    if (n > prof.total.max) return () => t('plate.error.total', { max: prof.total.max, n });
  }
  const hook = HOOKS[prof.iso];
  if (hook && hook.validate) { const k = hook.validate(prof, p); if (k) return () => t(k); }
  // anstößige Buchstaben- oder Zahlenfolgen (einzeln und zusammen geprüft)
  const alle = fs.map((f) => String(p.f?.[f.k] ?? ''));
  const parts = alle.filter((x, i) => !(fs[i].type === 'list' && offensive(x)));       // amtliche Ortskürzel wie HH (Hamburg) sind für sich erlaubt
  const code = parts.length < alle.length && parts.some((x) => /^(14|18|28|88|1488)$/.test(x));      // aber nicht zusammen mit einschlägigen Zahlen
  if (code || parts.some((x) => offensive(x)) || offensive(parts.join(' '))) return () => t('plate.error.notAllowed');
  return null;
}
function checkField(prof, p, f, v) {
  const field = () => feldName(f), fehler = (key, werte) => () => t(key, { field, ...werte });
  if (f.type === 'list' || f.type === 'region' || f.type === 'choice') {
    const os = optionsOf(prof, f, p);
    if (!os.length) return null;
    if (!os.some((o) => o.id === v)) return fehler(f.type === 'list' ? 'plate.error.unknown' : 'plate.error.choose');
    return null;
  }
  if (f.type === 'fixed') return null;
  if (f.type === 'serial') {
    const fmts = formatsOf(prof, p, f);
    if (!v) return fehler('plate.error.enter');
    const fm = fmts.find((fmt) => matchFormat(f, v, fmt));
    if (!fm) return () => { const k = `plate.rule.${prof.iso}`; return f.msg ? (gibts(k) ? t(k) : f.msg) : t('plate.error.formats', { field, list: fmts.map((x) => x.p).join(', ') }); };
    for (const b of [...(f.block || []), ...(fm.block || [])]) if (new RegExp(b).test(v)) return fehler('plate.error.combination');
    return null;
  }
  const min = f.min ?? 1, max = f.max ?? 9;
  if (v.length < min || v.length > max) {
    if (!v && min) return fehler('plate.error.enter');
    return min === max ? fehler(f.type === 'num' ? 'plate.error.digitsExact' : 'plate.error.charsExact', { count: min }) : fehler(f.type === 'num' ? 'plate.error.digitsRange' : 'plate.error.charsRange', { min, max });
  }
  if (f.type === 'num') {
    if (!/^[0-9]*$/.test(v)) return fehler('plate.error.digitsOnly');
    if (v && f.lead0 !== true && v[0] === '0') return fehler('plate.error.leadingZero');
    if (f.minVal && Number(v) < f.minVal) return fehler('plate.error.min', { value: String(f.minVal) });
    if (f.maxVal && Number(v) > f.maxVal) return fehler('plate.error.max', { value: String(f.maxVal) });
  } else {
    const ok = chars(f, 'l');
    const bad = [...v].find((c) => !ok.includes(c));
    if (bad) return fehler('plate.error.char', { char: bad });
  }
  for (const b of f.block || []) if (new RegExp(`^(${b})$`).test(v)) return fehler('plate.error.notIssued');
  return null;
}

// ---------------------------------------------------------------- Zufall (gleiche Regeln wie die Eingabe)
let rnd = Math.random;
const pick = (a) => a[(rnd() * a.length) | 0];
function seeded(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}

/** realistisches Zufallskennzeichen (keep: Felder, die erhalten bleiben sollen, z. B. die gewählte Region) */
export function randomOf(prof, keep = {}, seed = null) {
  const old = rnd;
  if (seed != null) rnd = seeded(seed);
  try {
    for (let tries = 0; tries < 200; tries++) {
      const p = { iso: prof.iso, f: {}, rear: keep.rear || defRear(prof), front: keep.front || defFront(prof) };
      for (const f of prof.fields) {
        if (keep.f && keep.f[f.k] !== undefined && keep.f[f.k] !== '') { p.f[f.k] = keep.f[f.k]; continue; }
      }
      for (const f of fieldsOf(prof, p)) {
        if (p.f[f.k] !== undefined) continue;
        p.f[f.k] = randomField(prof, p, f);
      }
      const hook = HOOKS[prof.iso];
      if (hook && hook.random) hook.random(prof, p, { pick, rnd });
      if (!pruefe(prof, p)) return withLegacy(p);
    }
    return withLegacy({ iso: prof.iso, f: { ...(prof.example || {}) }, rear: defRear(prof), front: defFront(prof) });
  } finally { rnd = old; }
}
function randomField(prof, p, f) {
  if (f.type === 'fixed') return f.value;
  if (f.type === 'list' || f.type === 'region' || f.type === 'choice') {
    const os = optionsOf(prof, f, p).filter((o) => o.w !== 0);
    if (!os.length) return '';
    const tot = os.reduce((a, o) => a + (o.w ?? 1), 0);
    let x = rnd() * tot;
    for (const o of os) { x -= o.w ?? 1; if (x <= 0) return o.id; }
    return os[os.length - 1].id;
  }
  if (f.type === 'serial') {
    const fmts = formatsOf(prof, p, f);
    const tot = fmts.reduce((a, o) => a + (o.w ?? 1), 0);
    let x = rnd() * tot, fm = fmts[fmts.length - 1];
    for (const o of fmts) { x -= o.w ?? 1; if (x <= 0) { fm = o; break; } }
    const L = chars(f, 'l');
    return tokens(fm.p).map((t) => (t === 'X' ? pick(L) : t === '9' ? String((rnd() * 10) | 0) : t === '1' ? String(1 + ((rnd() * 9) | 0)) : pick([...L, ...'0123456789']))).join('');
  }
  const min = f.min ?? 1, max = f.max ?? 4;
  // längere Nummern sind häufiger (wie in der Wirklichkeit)
  const len = Math.max(min, Math.min(max, max - Math.floor(Math.pow(rnd(), 2.2) * (max - min + 1))));
  if (f.type === 'num') {
    let s = String(1 + ((rnd() * 9) | 0));
    while (s.length < len) s += String((rnd() * 10) | 0);
    if (f.maxVal && Number(s) > f.maxVal) s = String(1 + ((rnd() * f.maxVal) | 0));
    return s;
  }
  const L = chars(f, 'l');
  let s = '';
  while (s.length < len) s += pick(L);
  return s;
}
const defRear = (prof) => prof.rear?.[0]?.id || 'std';
const defFront = (prof) => (prof.front && prof.front.length ? prof.front[0].id : 'none');

// ---------------------------------------------------------------- Text, Schlüssel, Schilder

/** Wert eines Platzhalters {k} / {k.n} / {k.c} für das Zeichnen */
export function resolver(prof, p) {
  return (key) => {
    const [k, sub] = key.split('.');
    if (k === 'vc') return prof.vc || '';
    if (k === 'year') return String(new Date().getFullYear() + 2);
    const f = prof.fields.find((x) => x.k === k);
    if (!f) { const hk = HOOKS[prof.iso]?.vars; return hk ? hk(prof, p, key) : ''; }
    const v = p.f?.[k] ?? '';
    if (f.type === 'list' || f.type === 'region' || f.type === 'choice') {
      const o = optionsOf(prof, f, p).find((x) => x.id === v);
      if (!o) return sub ? '' : v;
      if (sub === 'n') return o.n;
      if (sub) return o[sub] ?? '';
      return o.c ?? o.id;
    }
    if (f.type === 'serial') {
      const fm = formatsOf(prof, p, f).find((x) => matchFormat(f, v, x));
      const out = fm ? formatSerial(fm, v) : v;
      // {serial.1} = erste Gruppe, {serial.1-2} = Gruppen 1 bis 2 (mit Trennzeichen), für zweizeilige Schilder
      const m = sub && /^(\d)(?:-(\d))?$/.exec(sub);
      if (m) {
        const parts = out.split(/([-\s·])/);
        const groups = parts.filter((_, i) => i % 2 === 0), seps = parts.filter((_, i) => i % 2 === 1);
        const a = Number(m[1]) - 1, b = Number(m[2] || m[1]) - 1;
        return groups.slice(a, b + 1).map((gp, i) => (i ? seps[a + i - 1] : '') + gp).join('');
      }
      return out;
    }
    const hk = HOOKS[prof.iso]?.show;
    return hk ? hk(prof, p, k, v) : v;
  };
}

/** Kennzeichen als Text (für Bestenliste, Online-Schlüssel, Anzeige) */
export function plateText(p) {
  if (p.iso === 'DE' || (!p.iso && p.code !== undefined)) { const f = p.f || p; return `${f.code}-${f.letters} ${f.number}`.trim(); }
  const prof = profileSync(p.iso);
  if (!prof || !prof.text) return Object.values(p.f || {}).join(' ');
  return fillText(prof.text, resolver(prof, fixLegacy(prof, p))).replace(/\s+/g, ' ').trim();   // altes Kennzeichen: Text wie gezeichnet
}
const fillText = (s, res) => s.replace(/\{([\w.]+)\}/g, (_, k) => res(k) ?? '');

/** eindeutiger Online-Schlüssel; deutsche Kennzeichen wie bisher (Land|Kürzel|Buchstaben|Zahl) */
export function plateKey(p) {
  if (!p) return '';
  if (p.iso === 'DE' || (!p.iso && p.code !== undefined)) { const f = p.f || p; return `D|${f.code}|${f.letters}|${f.number}`; }
  return `${p.iso}|${plateText(p)}`;
}

/** Schild einer Seite ('rear' | 'front'); null = an dieser Seite kein Kennzeichen */
export function layoutOf(prof, p, side) {
  const r = regionOf(prof, p);
  const opts = side === 'front' ? prof.front || [] : prof.rear || [];
  const ro = r && (side === 'front' ? r.front : r.rear);
  const list = ro || opts;
  if (!list.length) return null;
  let id = side === 'front' ? p.front : p.rear;
  if (id === 'none' && side === 'front') return null;
  if (!list.some((o) => o.id === id)) id = list[0].id;
  if (id === 'none') return null;
  const key = `${side}-${id}`;
  const base = (r && r.layouts && r.layouts[key]) || prof.layouts[key] || prof.layouts[side === 'front' ? 'front' : 'rear'];
  if (!base) return null;
  const L = base.use ? merge(prof.layouts[base.use], base) : base;
  const hk = HOOKS[prof.iso]?.layout;
  return hk ? hk(prof, p, side, L) : L;
}
function merge(a, b) {
  const o = { ...a };
  for (const [k, v] of Object.entries(b)) if (k !== 'use') o[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v;
  return o;
}

/** lädt Profil, Schriften und Bilder des Kennzeichens */
export async function whenReady(p) {
  const prof = await loadProfile(p.iso || 'DE');
  const res = resolver(prof, p);
  await Promise.all(['rear', 'front'].map((s) => { const L = layoutOf(prof, p, s); return L ? assetsReady(L, res) : null; }));
  return prof;
}

/** true: Profil, Schriften und Bilder sind schon da, die erste Zeichnung ist also endgültig */
export function istBereit(p) {
  const prof = profileSync(p.iso || 'DE');
  if (!prof) return false;
  const res = resolver(prof, p);
  return ['rear', 'front'].every((s) => { const L = layoutOf(prof, p, s); return !L || fertig(L, res); });
}

/** Kennzeichen zeichnen; gibt { w, h } (mm) zurück oder null (Seite ohne Schild / Profil noch nicht geladen) */
export function drawPlateSide(canvas, p, side = 'rear', opts = {}) {
  const prof = profileSync(p.iso || 'DE');
  if (!prof) return null;
  const pp = prof.iso === 'DE' ? deFields(p) : fixLegacy(prof, p);
  const L = layoutOf(prof, pp, side);
  if (!L) return null;
  return drawLayout(canvas, L, resolver(prof, pp), opts);
}
/** Maße eines Schildes ohne Zeichnen */
export function sizeOf(p, side = 'rear') {
  const prof = profileSync(p.iso || 'DE');
  if (!prof) return null;
  const L = layoutOf(prof, p.iso === 'DE' ? deFields(p) : p, side);
  return L ? { w: L.mm[0], h: L.mm[1] } : null;
}

// ---------------------------------------------------------------- Migration alter Kennzeichen
const OLD_VC = { D: 'DE', A: 'AT', NL: 'NL', B: 'BE', L: 'LU', F: 'FR', I: 'IT', E: 'ES', P: 'PT', PL: 'PL', CZ: 'CZ', SK: 'SK', H: 'HU', SLO: 'SI', HR: 'HR', DK: 'DK',
  S: 'SE', FIN: 'FI', GR: 'GR', RO: 'RO', BG: 'BG', IRL: 'IE', LT: 'LT', LV: 'LV', EST: 'EE', CY: 'CY', M: 'MT', CH: 'CH', TR: 'TR', GB: 'GB', N: 'NO', UA: 'UA' };

// Länder mit eigenem Profil (data/plates/<ISO>.json); für die übrigen früheren Länder gibt es kein Schild zum Zeichnen
const MIT_PROFIL = new Set(['AL', 'AT', 'BA', 'BE', 'CH', 'CZ', 'DE', 'ES', 'FR', 'GB', 'GR', 'HR', 'IT', 'LI', 'MK', 'NL', 'PL', 'RS', 'TR', 'XK']);
/** altes Kennzeichen { country, code, letters, number } → neues Format, ohne Datenverlust */
export function migratePlate(old) {
  if (!old || typeof old !== 'object') return null;
  if (old.iso && old.f) {
    const l = old.legacy;                                   // schon umgewandelt, aber ohne Profil nicht zeichenbar: wie früher mit den eigenen Zeichen
    if (l && typeof l.code === 'string' && !Object.keys(old.f).length && !MIT_PROFIL.has(old.iso)) return deSync({ iso: 'DE', f: { code: l.code, letters: l.letters, number: l.number }, rear: 'std', front: 'std', legacy: l });
    return deSync(old);
  }
  const alt = OLD_VC[old.country || 'D'] || 'DE', iso = MIT_PROFIL.has(alt) ? alt : 'DE';
  if (iso === 'DE') return deSync({ iso: 'DE', f: { code: old.code, letters: old.letters, number: old.number }, rear: 'std', front: 'std', ...(alt === 'DE' ? {} : { legacy: { country: old.country, code: old.code, letters: old.letters, number: old.number } }) });
  // früher: deutsches Schild mit anderer Länderkennung. Die alten Werte bleiben gespeichert (legacy);
  // angezeigt wird ein stabiles, gültiges Kennzeichen des Landes (bis der Spieler es selbst ändert).
  return { iso, f: {}, legacy: { country: old.country, code: old.code, letters: old.letters, number: old.number } };
}
/** Felder eines migrierten Kennzeichens füllen (immer gleich, aus den alten Werten abgeleitet) */
export function fixLegacy(prof, p) {
  if (!p.legacy || (p.f && Object.keys(p.f).length)) return p;
  const r = randomOf(prof, {}, JSON.stringify(p.legacy));
  return { ...r, legacy: p.legacy };
}
const deFields = (p) => (p.f ? p : { iso: 'DE', f: { code: p.code, letters: p.letters, number: p.number }, rear: 'std', front: 'std' });
/** deutsche Kennzeichen: alte Felder (code, letters, number, country) mitführen */
function deSync(p) {
  if (p.iso !== 'DE') return p;
  return { ...p, country: 'D', code: p.f.code, letters: p.f.letters, number: p.f.number };
}
const withLegacy = (p) => deSync(p);
export const normalizePlate = (p) => deSync(migratePlate(p) || p);

// ---------------------------------------------------------------- Besonderheiten einzelner Länder
// validate: zusätzliche Regeln (Schlüssel des Fehlertexts oder '') · random: Zufall nachbessern · show: Anzeige eines Feldes · layout: Schild anpassen · vars: weitere Platzhalter
// Lateinisch → Kyrillisch (Nordmazedonien/Serbien, nur Buchstaben auf Kennzeichen)
const CYR = { A: 'А', B: 'Б', C: 'Ц', D: 'Д', E: 'Е', F: 'Ф', G: 'Г', H: 'Х', I: 'И', J: 'Ј', K: 'К', L: 'Л', M: 'М', N: 'Н', O: 'О', P: 'П', R: 'Р', S: 'С', T: 'Т', U: 'У', V: 'В', Z: 'З', 'Ć': 'Ћ', 'Č': 'Ч', 'Š': 'Ш', 'Ž': 'Ж', 'Đ': 'Ђ' };
const toCyr = (s) => [...String(s || '')].map((c) => CYR[c] || c).join('');
export const HOOKS = {
  MK: {
    // rotes Feld: Regionalcode und die zwei Buchstaben am Ende, in Kyrillisch
    vars(prof, p, key) { if (key !== 'cyr') return ''; const s = p.f.serial || ''; return toCyr((p.f.reg || '') + s.replace(/[^A-Z]/g, '').slice(-2)); },
  },
  AT: {
    // Normalkennzeichen: beginnt mit Ziffer, endet mit Buchstabe; Wunschkennzeichen: Buchstaben vor Ziffern.
    validate(prof, p) {
      const s = p.f.serial || '', kind = p.f.kind;
      const capital = (regionOf(prof, p)?.cap) === true;
      const min = capital ? 4 : 3, max = capital ? 6 : 5;
      if (s.length < min || s.length > max) return capital ? 'plate.error.at.capital' : 'plate.error.at.district';
      if (kind === 'wunsch') {
        if (!/^[A-PR-Z]{1,5}[0-9]{1,5}$/.test(s)) return 'plate.error.at.custom';
      } else {
        if (!/^[1-9][0-9]{0,4}[A-PR-Z]{1,3}$/.test(s)) return 'plate.error.at.standard';
      }
      return '';
    },
    random(prof, p, { pick: pk, rnd: r }) {
      const capital = (regionOf(prof, p)?.cap) === true;
      const L = 'ABCDEFGHIJKLMNOPRSTUVWXYZ';
      if (p.f.kind === 'wunsch') {
        const nl = 1 + ((r() * 3) | 0), nd = 1 + ((r() * 2) | 0);
        p.f.serial = Array.from({ length: nl }, () => pk([...L])).join('') + String(1 + ((r() * 9) | 0)) + (nd > 1 ? String((r() * 10) | 0) : '');
      } else {
        const nd = capital ? 2 + ((r() * 3) | 0) : 1 + ((r() * 3) | 0), nl = capital ? Math.min(2, 6 - nd) : Math.max(1, Math.min(2, 5 - nd));
        p.f.serial = String(1 + ((r() * 9) | 0)) + Array.from({ length: nd - 1 }, () => String((r() * 10) | 0)).join('') + Array.from({ length: nl }, () => pk([...L])).join('');
      }
    },
    show(prof, p, k, v) {
      if (k !== 'serial') return v;
      const m = /^([A-Z]*)([0-9]*)([A-Z]*)$/.exec(v || '');
      return m ? [m[1], m[2], m[3]].filter(Boolean).join(' ') : v;
    },
  },
  GB: {
    // Altersangabe: März–August = Jahr (02…26), September–Februar = Jahr + 50 (51…76); Stand Dezember 2026
    validate(prof, p) {
      const a = Number(p.f.age);
      if (!/^[0-9]{2}$/.test(p.f.age || '') || !((a >= 2 && a <= 26) || (a >= 51 && a <= 76))) return 'plate.error.gb.age';
      return '';
    },
    random(prof, p, { rnd: r }) {
      const y = 2 + ((r() * 25) | 0);
      p.f.age = String(r() < 0.5 ? y : Math.min(76, y + 50)).padStart(2, '0');
    },
  },
  JP: {
    // Nummer: 1 → ・・・1, 12 → ・・12, 123 → ・123, 1234 → 12-34
    show(prof, p, k, v) {
      if (k !== 'num') return v;
      const s = String(v || '');
      return s.length === 4 ? `${s.slice(0, 2)}-${s.slice(2)}` : '・'.repeat(4 - s.length) + s;
    },
  },
};
