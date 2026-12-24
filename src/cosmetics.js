import { maxMastery } from './mastery.js?v=20261224122606';
import { bestAllerZeiten } from './save.js?v=20261224122606';
// Banner (Hintergrund der Profilkarte) und Profilrahmen (um das Profilbild).
// Stil des Logos: Schwarz, Anthrazit, Weiß, Silber, Racing Red. Aussehen in style.css (.bn-… / .fr-…).
// Freischaltung aus den Profilwerten; „gift“ nur über Geschenkcodes (rewards.items: ["banner:midnight"]).

export const RARITY = { standard: 'Standard', selten: 'Selten', episch: 'Episch', legendaer: 'Legendär' };

export const BANNERS = [
  { key: 'asphalt', name: 'Asphalt', r: 'standard', c: null },
  { key: 'leitplanke', name: 'Leitplanke', r: 'standard', c: ['km', 50] },
  { key: 'mittelstreifen', name: 'Mittelstreifen', r: 'standard', c: ['score', 10000] },
  { key: 'nachtfahrt', name: 'Nachtfahrt', r: 'selten', c: ['km', 250] },
  { key: 'blaulicht', name: 'Blaulicht', r: 'selten', c: ['escapes', 10] },
  { key: 'rettungsgasse', name: 'Rettungsgasse', r: 'selten', c: ['ev:rtw', 25] },
  { key: 'multiplikator', name: 'Multiplikator', r: 'selten', c: ['mult', 5] },
  { key: 'tunnelblick', name: 'Tunnelblick', r: 'episch', c: ['km', 1000] },
  { key: 'carbonred', name: 'Carbon Red', r: 'episch', c: ['score', 50000] },
  { key: 'duellant', name: 'Duellant', r: 'episch', c: ['wins', 10] },
  { key: 'phantom', name: 'Phantom', r: 'episch', c: ['escapes', 50] },
  { key: 'eventjaeger', name: 'Eventjäger', r: 'episch', c: ['ev', 100] },
  { key: 'overdose', name: 'Overdose', r: 'legendaer', c: ['km', 5000] },
  { key: 'rotelinie', name: 'Rote Linie', r: 'legendaer', c: ['score', 250000] },
  { key: 'champion', name: 'Champion', r: 'legendaer', c: ['wins', 50] },
  { key: 'midnight', name: 'Midnight', r: 'legendaer', c: ['gift'] },
  { key: 'silberpfeil', name: 'Silberpfeil', r: 'legendaer', c: ['gift'] },
  { key: 'skyline', name: 'Skyline bei Nacht', r: 'episch', c: ['pass'] },
  { key: 'foerderturm', name: 'Vollmond über der Stadt', r: 'legendaer', c: ['pass'] },
  { key: 'kokerei', name: 'Feuerschein', r: 'episch', c: ['pass'] },
  { key: 'apex', name: 'Apex', r: 'episch', c: ['mastery', 6] },
];
export const FRAMES = [
  { key: 'schlicht', name: 'Schlicht', r: 'standard', c: null },
  { key: 'silberrand', name: 'Silberrand', r: 'standard', c: ['km', 25] },
  { key: 'chrom', name: 'Chrom', r: 'selten', c: ['km', 150] },
  { key: 'warnblinker', name: 'Warnblinker', r: 'selten', c: ['ev', 20] },
  { key: 'sirene', name: 'Sirene', r: 'selten', c: ['escapes', 5] },
  { key: 'racingred', name: 'Racing Red', r: 'episch', c: ['wins', 5] },
  { key: 'doppelstreifen', name: 'Doppelstreifen', r: 'episch', c: ['score', 25000] },
  { key: 'gischt', name: 'Gischt', r: 'episch', c: ['ev:unwetter', 25] },
  { key: 'platin', name: 'Platin', r: 'legendaer', c: ['km', 2500] },
  { key: 'krone', name: 'Krone', r: 'legendaer', c: ['wins', 25] },
  { key: 'codeblack', name: 'Code Black', r: 'legendaer', c: ['gift'] },
  { key: 'grubenlampe', name: 'Laternenlicht', r: 'episch', c: ['pass'] },
  { key: 'ruhrnights', name: 'Midnight Run', r: 'legendaer', c: ['pass'] },
  { key: 'hochofen', name: 'Glut', r: 'episch', c: ['pass'] },
  { key: 'goldzeche', name: 'Goldrausch', r: 'legendaer', c: ['pass'] },
  { key: 'stahl', name: 'Stahl', r: 'selten', c: ['mastery', 3] },
  { key: 'meistergold', name: 'Meistergold', r: 'legendaer', c: ['mastery', 8] },
];
const EV_NAMES = { rtw: 'Rettungsgasse gebildet', unwetter: 'Unwetter überstanden' };
const de = (n) => Math.round(n).toLocaleString('de-DE');

/** aktueller Wert für eine Bedingung */
function value(save, c) {
  const car = save.career || {}, st = save.stats || {};
  const [k] = c;
  if (k === 'km') return (car.meters || st.meters || 0) / 1000;
  if (k === 'score') return bestAllerZeiten(save);          // auch Rekorde früherer Regelversionen zählen
  if (k === 'escapes') return st.escapes || 0;
  if (k === 'mult') return st.bestMult || 0;
  if (k === 'wins') return car.wins1v1 || 0;
  if (k === 'ev') return Object.values(car.events || {}).reduce((a, b) => a + b, 0);
  if (k.startsWith('ev:')) return (car.events || {})[k.slice(3)] || 0;
  if (k === 'mastery') return maxMastery(save);
  return 0;
}
export function condText(c) {
  if (!c) return 'Von Anfang an';
  const [k, n] = c;
  if (k === 'km') return `${de(n)} km gesamt`;
  if (k === 'score') return `Rekord ${de(n)}`;
  if (k === 'escapes') return `${n}× Polizei abgehängt`;
  if (k === 'mult') return `Multiplikator-Rekord ×${n}`;
  if (k === 'wins') return `${n} 1v1-Siege`;
  if (k === 'ev') return `${n} Events abgeschlossen`;
  if (k.startsWith('ev:')) return `${n}× ${EV_NAMES[k.slice(3)] || k.slice(3)}`;
  if (k === 'gift') return 'Nur über Geschenkcode';
  if (k === 'pass') return 'Battle Pass Saison 1';
  if (k === 'mastery') return `Meisterschaft Stufe ${n} mit einem Auto`;
  return '';
}
export function status(save, kind, item) {
  const gifts = (save.cosmetics && save.cosmetics.gifts) || [];
  if (!item.c) return { ok: true, p: 1 };
  if (item.c[0] === 'gift' || item.c[0] === 'pass') return { ok: gifts.includes(`${kind}:${item.key}`), p: 0 };
  const v = value(save, item.c);
  return { ok: v >= item.c[1] || gifts.includes(`${kind}:${item.key}`), p: Math.min(1, v / item.c[1]), v };
}
export const listOf = (kind) => (kind === 'banner' ? BANNERS : FRAMES);
export const find = (kind, key) => listOf(kind).find((x) => x.key === key);
/** ausgewählt und (noch) erlaubt, sonst Standard */
export function current(save) {
  const c = save.cosmetics || {};
  const b = find('banner', c.banner), f = find('frame', c.frame);
  return {
    b: b && status(save, 'banner', b).ok ? b.key : 'asphalt',
    f: f && status(save, 'frame', f).ok ? f.key : 'schlicht',
  };
}
/** fremde Werte (Bestenliste, Freunde, 1v1) absichern: nur bekannte Schlüssel */
export function safeCos(cos) {
  const b = cos && find('banner', cos.b) ? cos.b : 'asphalt';
  const f = cos && find('frame', cos.f) ? cos.f : 'schlicht';
  return { b, f };
}
/** Profilbild mit Rahmen */
export const framed = (avatarHtml, f, cls = '') => `<span class="fr fr-${f} ${cls}">${avatarHtml}</span>`;
