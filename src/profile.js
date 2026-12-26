import { offensive } from './wortfilter.js?v=20261226051401';
// HIGHWAY OVERDOSE – Fahrerprofil: Identität, Namensregeln, Avatare, Fahrer-ID, Kennzeichen-Änderungen mit Münzen.
//
// save.profile = {
//   pid        interne Spieler-ID (UUID, bleibt immer gleich)
//   token      geheimer Gerätetoken (nur lokal und als Hash auf dem Server; nie öffentlich anzeigen)
//   driverId   öffentliche Fahrer-ID (8 Ziffern, zum Teilen – kein Zugangsnachweis)
//   name       Spielername (3–16 Zeichen)
//   avatar     '' = Initialen · 'av:<id>' = vorgefertigter Avatar · 'data:…' = eigenes Bild (bleibt privat auf dem Gerät)
//   createdAt  Datum der Profilerstellung (ISO) · setup: Einrichtung abgeschlossen · plateChanges: bezahlte Kennzeichenänderungen
// }
import { writeSave } from './save.js?v=20261226051401';
import { normalizePlate, plateKey } from './platecore.js?v=20261226051401';
import { undoSpend } from './coins.js?v=20261226051401';
import { kennzeichenPreis } from './preise.js?v=20261226051401';
import { zahle } from './kauf.js?v=20261226051401';

const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const digits8 = () => { const a = crypto.getRandomValues(new Uint32Array(2)); return String(1 + (a[0] % 9)) + String(a[1] % 10000000).padStart(7, '0'); };

/** fehlende Profilfelder ergänzen (ändert nichts Bestehendes) */
export function ensureIdentity(save) {
  const p = save.profile;
  let changed = false;
  if (typeof p.token !== 'string' || p.token.length < 32) { p.token = hex(24); changed = true; }
  if (typeof p.driverId !== 'string' || !/^[1-9][0-9]{7}$/.test(p.driverId)) { p.driverId = digits8(); changed = true; }
  if (!Number.isFinite(p.plateChanges) || p.plateChanges < 0) { p.plateChanges = 0; changed = true; }
  if (typeof p.setup !== 'boolean') { p.setup = false; changed = true; }
  if (changed) writeSave(save);
  return p;
}
export const needsSetup = (save) => !(save.profile && save.profile.setup === true && validName(save.profile.name) === '' && save.plate);

// ---------------------------------------------------------------- Spielername
const RESERVED = ['admin', 'administrator', 'moderator', 'mod', 'system', 'support', 'official', 'offiziell', 'highwayoverdose', 'staff', 'team', 'root', 'claude', 'anthropic', 'server', 'bot'];
/** '' = gültig, sonst verständliche Meldung */
export function validName(raw) {
  const n = String(raw ?? '');
  if (/[\p{C}]/u.test(n.replace(/ /g, ''))) return 'Der Name enthält unsichtbare Steuerzeichen.';
  const t = n.trim();
  if (!t) return 'Bitte gib einen Spielernamen ein.';
  if (/\s{2,}/.test(t)) return 'Bitte nur einzelne Leerzeichen.';
  if (!/^[\p{L}\p{M}\p{N}_.\- ]+$/u.test(t)) return 'Erlaubt sind Buchstaben, Zahlen, Leerzeichen, _ . und -.';
  const len = [...t].length;
  if (len < 3) return 'Mindestens 3 Zeichen.';
  if (len > 16) return 'Höchstens 16 Zeichen.';
  if (!/[\p{L}\p{N}]/u.test(t)) return 'Der Name braucht mindestens einen Buchstaben oder eine Zahl.';
  const flat = t.toLowerCase().replace(/[\s_.\-0-9]/g, '');
  if (offensive(t)) return 'Dieser Name ist nicht erlaubt. Bitte wähle einen anderen.';
  if (RESERVED.some((r) => flat === r || (r.length > 4 && flat.includes(r)))) return 'Dieser Name ist für das Spiel reserviert.';
  return '';
}
export const cleanName = (raw) => String(raw ?? '').trim().replace(/\s+/g, ' ');
export function initials(name) {
  const w = cleanName(name).split(' ').filter(Boolean);
  if (!w.length) return '?';
  const first = (s) => [...s.replace(/^[_.\-]+/, '')][0] || '';
  return (first(w[0]) + (w.length > 1 ? first(w[w.length - 1]) : '')).toUpperCase();
}

// ---------------------------------------------------------------- Avatare (einheitlicher Stil: Carbon-Grund, roter Ring, helle Figur)
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const helmet = (c1, c2, visor = '#141619') => `<path d="M24 60c0-19 12-33 29-33 15 0 25 10 27 24l1 9c0 5-3 8-8 8H33c-5 0-9-3-9-8z" fill="${c1}"/>
  <path d="M46 46h33l2 11c0 3-2 5-5 5H52c-4 0-7-3-7-7z" fill="${visor}"/><path d="M49 48h27" stroke="#ffffff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>
  <path d="M27 55c6-1 12 0 16 4" stroke="${c2}" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M33 68h40v6H36c-2 0-3-2-3-3z" fill="${c2}"/>`;
const ART = {
  'helm-black': ['Schwarzer Rennhelm', helmet('#1d2026', '#ff2438')],
  'helm-white': ['Weißer Rennhelm', helmet('#eef0f3', '#ff2438')],
  'helm-red': ['Roter Rennhelm', helmet('#e0182c', '#f4f5f7')],
  'helm-gold': ['Goldener Rennhelm', helmet('#e3b33a', '#141619')],
  driver: ['Rennfahrer', `<circle cx="50" cy="36" r="13" fill="#d9dde3"/><path d="M26 80c2-17 12-26 24-26s22 9 24 26z" fill="#d9dde3"/><path d="M38 64l12 16 12-16" stroke="#ff2438" stroke-width="5" fill="none"/>`],
  turbo: ['Turbolader', `<circle cx="47" cy="52" r="20" fill="none" stroke="#d9dde3" stroke-width="6"/><circle cx="47" cy="52" r="6" fill="#ff2438"/>${[0, 60, 120, 180, 240, 300].map((a) => `<path d="M47 52l0-14" stroke="#d9dde3" stroke-width="3" transform="rotate(${a} 47 52)"/>`).join('')}<path d="M65 40h14v14" fill="none" stroke="#d9dde3" stroke-width="6"/>`],
  tacho: ['Drehzahlmesser', `<path d="M22 66a28 28 0 1 1 56 0" fill="none" stroke="#d9dde3" stroke-width="5"/><path d="M64 46a24 24 0 0 1 10 20" fill="none" stroke="#ff2438" stroke-width="5"/>${[0, 30, 60, 90, 120, 150, 180].map((a) => `<path d="M50 40v6" stroke="#d9dde3" stroke-width="2.5" transform="rotate(${a - 90} 50 66)"/>`).join('')}<path d="M50 66L69 50" stroke="#ff2438" stroke-width="4" stroke-linecap="round"/><circle cx="50" cy="66" r="4" fill="#fff"/>`],
  front: ['Sportwagen vorn', `<path d="M18 62c4-12 10-20 32-20s28 8 32 20v10H18z" fill="#d9dde3"/><path d="M30 48h40l5 10H25z" fill="#141619"/><path d="M22 64h14M64 64h14" stroke="#ff2438" stroke-width="5" stroke-linecap="round"/><path d="M40 66h20" stroke="#141619" stroke-width="5"/><rect x="18" y="72" width="10" height="8" fill="#141619"/><rect x="72" y="72" width="10" height="8" fill="#141619"/>`],
  heck: ['Sportwagen hinten', `<path d="M18 60c4-11 12-18 32-18s28 7 32 18v12H18z" fill="#1d2026" stroke="#d9dde3" stroke-width="2"/><path d="M20 58h60" stroke="#ff2438" stroke-width="6" stroke-linecap="round"/><rect x="40" y="63" width="20" height="6" fill="#d9dde3"/><circle cx="30" cy="74" r="3" fill="#d9dde3"/><circle cx="70" cy="74" r="3" fill="#d9dde3"/>`],
  flag: ['Zielflagge', `<path d="M30 22v62" stroke="#d9dde3" stroke-width="4" stroke-linecap="round"/>${[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => ((r + c) % 2 ? '' : `<rect x="${32 + c * 10}" y="${24 + r * 9}" width="10" height="9" fill="#f4f5f7"/>`)).join('')).join('')}<rect x="32" y="24" width="40" height="36" fill="none" stroke="#d9dde3" stroke-width="1.5"/>`],
  logo: ['HIGHWAY OVERDOSE', `<path d="M30 30h10v16h20V30h10v40H60V56H40v14H30z" fill="#f4f5f7"/><path d="M22 76h56" stroke="#ff2438" stroke-width="5"/><path d="M26 24l48 0" stroke="#ff2438" stroke-width="2"/>`],
  night: ['Autobahn bei Nacht', `<path d="M10 80L44 30h12l34 50z" fill="#2a2e36"/><path d="M50 34v6M50 46v8M50 60v10M50 75v5" stroke="#f2c230" stroke-width="3"/><path d="M14 80L46 30M86 80L54 30" stroke="#d9dde3" stroke-width="2"/><circle cx="72" cy="24" r="6" fill="#d9dde3"/><circle cx="26" cy="70" r="3" fill="#ff2438"/><circle cx="34" cy="70" r="3" fill="#ff2438"/>`],
};
export const AVATARS = Object.keys(ART).map((id) => ({ id: `av:${id}`, name: ART[id][0] }));
const frame = (inner, id) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(id)}">
  <defs><radialGradient id="g${id}" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#2a2e36"/><stop offset="1" stop-color="#090a0d"/></radialGradient>
  <pattern id="c${id}" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="3" height="6" fill="#ffffff" fill-opacity=".035"/></pattern></defs>
  <circle cx="50" cy="50" r="50" fill="url(#g${id})"/><circle cx="50" cy="50" r="50" fill="url(#c${id})"/>${inner}
  <circle cx="50" cy="50" r="47.5" fill="none" stroke="#ff2438" stroke-width="3"/></svg>`;
let uid = 0;
/** Avatar als SVG/IMG-Markup (Initialen, Vorlage oder eigenes Bild) */
export function avatarMarkup(name, avatar, cls = '') {
  if (avatar && avatar.startsWith('data:image/')) return `<img class="hoav ${cls}" src="${esc(avatar)}" alt="">`;
  const k = `a${++uid}`;
  if (avatar && avatar.startsWith('av:') && ART[avatar.slice(3)]) return `<span class="hoav ${cls}">${frame(ART[avatar.slice(3)][1], k)}</span>`;
  const ini = esc(initials(name));
  return `<span class="hoav ${cls}">${frame(`<text x="50" y="${ini.length > 1 ? 62 : 64}" text-anchor="middle" font-family="Barlow Condensed, sans-serif" font-weight="700" font-style="italic" font-size="${ini.length > 1 ? 40 : 46}" fill="#f4f5f7">${ini}</text>`, k)}</span>`;
}
/** öffentlich sichtbarer Avatar: eigene Fotos bleiben privat (keine Moderation) */
export const publicAvatar = (a) => (a && a.startsWith('av:') ? a : '');

// ---------------------------------------------------------------- Eigenes Bild: Ausschnitt wählen, 512 × 512, ohne Metadaten
/** Datei prüfen und laden (nur echte Bilder bis 25 MB); gibt ein Image-Objekt zurück */
export function loadPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type || '') && !/\.(heic|heif)$/i.test(file.name || '')) return reject(new Error('Das ist keine Bilddatei.'));
    if (file.size > 25 * 1024 * 1024) return reject(new Error('Das Bild ist zu groß (höchstens 25 MB).'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { if (img.naturalWidth < 16 || img.naturalHeight < 16) { URL.revokeObjectURL(url); reject(new Error('Das Bild ist zu klein.')); } else resolve({ img, url }); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error(/\.(heic|heif)$/i.test(file.name || '') ? 'HEIC kann dieser Browser nicht öffnen. Bitte als JPG wählen.' : 'Das Bild konnte nicht gelesen werden.')); };
    img.src = url;
  });
}
/** Ausschnitt (Mitte cx/cy in 0..1, zoom ≥ 1) als 512-px-JPEG; neu gezeichnet = keine EXIF-/Standortdaten */
export function cropPhoto(img, cx, cy, zoom, size = 512) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const m = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
  const sx = Math.max(0, Math.min(img.naturalWidth - m, cx * img.naturalWidth - m / 2));
  const sy = Math.max(0, Math.min(img.naturalHeight - m, cy * img.naturalHeight - m / 2));
  g.drawImage(img, sx, sy, m, m, 0, 0, size, size);
  let q = 0.82, out = c.toDataURL('image/jpeg', q);
  while (out.length > 90000 && q > 0.4) { q -= 0.08; out = c.toDataURL('image/jpeg', q); }
  return out;
}

// ---------------------------------------------------------------- Kennzeichen: Preisstaffel und Änderung als eine Transaktion
export const nextPlateCost = kennzeichenPreis;
/** Kennzeichen-Identität ohne Darstellungsformat (Groß/klein, Abstände, Bindestriche zählen nicht) */
export const plateIdentity = (p) => (p ? plateKey(normalizePlate(p)).toUpperCase().replace(/[\s\-·.]/g, '') : '');
/** gleiche Identität, nur anderes Format (vorn/hinten) → kostenlos */
export const isFormatOnly = (a, b) => plateIdentity(a) === plateIdentity(b);

let busy = false;
/**
 * Persönliches Kennzeichen ändern. Kosten nur bei neuer Identität; Kennzeichen, Abbuchung und Zähler werden zusammen gespeichert.
 * Gibt { ok, cost, msg } zurück. Mehrfaches Tippen bucht nicht doppelt ab; schlägt das Speichern fehl, bleibt alles wie vorher.
 */
export function changePersonalPlate(save, next, { setup = false, gezeigt = null } = {}) {
  if (busy) return { ok: false, cost: 0, msg: 'Wird gerade gespeichert …' };
  busy = true;
  const snap = { coins: save.coins, plate: save.plate, n: save.profile.plateChanges, spent: save.stats.coinsSpent };
  try {
    const np = normalizePlate(next);
    const free = setup || isFormatOnly(save.plate, np);
    const cost = free ? 0 : nextPlateCost(save.profile.plateChanges);
    if (cost && gezeigt !== null && gezeigt !== cost) return { ok: false, cost, err: 'preis', msg: 'Der Preis hat sich geändert. Bitte prüfe den neuen Betrag.' };
    if (cost > save.coins) return { ok: false, cost, msg: `Für diese Kennzeichenänderung benötigst du ${cost.toLocaleString('de-DE')} Münzen.` };
    save.plate = np;
    if (cost) {
      const r = zahle(save, `plate:${save.profile.plateChanges}`, cost);
      if (!r.ok) { save.plate = snap.plate; return { ok: false, cost, err: r.err, msg: r.err === 'version' ? 'Es gibt neue Preise. Bitte lade das Spiel neu.' : 'Es wurde nichts abgebucht.' }; }
      snap.op = r.ops[0]; snap.cost = cost; save.profile.plateChanges += 1;
    }
    if (!writeSave(save)) throw new Error('Speichern fehlgeschlagen');
    return { ok: true, cost, msg: '' };
  } catch (e) {
    if (snap.op) undoSpend(save, snap.op, snap.cost); else save.coins = snap.coins;
    save.plate = snap.plate; save.profile.plateChanges = snap.n; save.stats.coinsSpent = snap.spent;
    return { ok: false, cost: 0, msg: 'Speichern fehlgeschlagen – nichts wurde abgebucht.' };
  } finally { busy = false; }
}

/** bisherige Kennzeichen (Profil + je Auto), ohne doppelte – zur Auswahl bei der Einrichtung bestehender Spieler */
export function plateCandidates(save, carName = (k) => k) {
  const out = [];
  const add = (p, label) => { if (!p) return; const id = plateIdentity(p); const hit = out.find((x) => x.id === id); if (hit) hit.labels.push(label); else out.push({ id, plate: normalizePlate(p), labels: [label] }); };
  if (save.plate && save.profile.setupPlateFrom !== 'none') add(save.plate, 'Profil');
  for (const [k, t] of Object.entries(save.tuning || {})) if (t && t.plateBought && t.plate) add(t.plate, carName(k));
  return out;
}

/** gemeinsames Monatsformat „Dezember 2026“ */
export const monthYear = (iso) => { const d = iso ? new Date(iso) : new Date(); return d.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' }); };
