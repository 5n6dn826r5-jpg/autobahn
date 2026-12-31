import { t } from './i18n.js?v=20261231012229';
import { maxMastery } from './mastery.js?v=20261231012229';
import { bestAllerZeiten } from './save.js?v=20261231012229';
// Banner (Hintergrund der Profilkarte) und Profilrahmen (um das Profilbild).
// Stil des Logos: Schwarz, Anthrazit, Weiß, Silber, Racing Red. Aussehen in style.css (.bn-… / .fr-…).
// Freischaltung aus den Profilwerten; „gift“ nur über Geschenkcodes (rewards.items: ["banner:midnight"]).

/** Seltenheit: Kennung → Anzeige */
export const RARITY = { get standard() { return t('cosmetics.rarity.standard'); }, get selten() { return t('cosmetics.rarity.rare'); }, get episch() { return t('cosmetics.rarity.epic'); }, get legendaer() { return t('cosmetics.rarity.legendary'); } };

export const BANNERS = [
  { key: 'asphalt', get name() { return t('cosmetics.banner.asphalt'); }, r: 'standard', c: null },
  { key: 'leitplanke', get name() { return t('cosmetics.banner.leitplanke'); }, r: 'standard', c: ['km', 50] },
  { key: 'mittelstreifen', get name() { return t('cosmetics.banner.mittelstreifen'); }, r: 'standard', c: ['score', 10000] },
  { key: 'nachtfahrt', get name() { return t('cosmetics.banner.nachtfahrt'); }, r: 'selten', c: ['km', 250] },
  { key: 'blaulicht', get name() { return t('cosmetics.banner.blaulicht'); }, r: 'selten', c: ['escapes', 10] },
  { key: 'rettungsgasse', get name() { return t('cosmetics.banner.rettungsgasse'); }, r: 'selten', c: ['ev:rtw', 25] },
  { key: 'multiplikator', get name() { return t('cosmetics.banner.multiplikator'); }, r: 'selten', c: ['mult', 5] },
  { key: 'tunnelblick', get name() { return t('cosmetics.banner.tunnelblick'); }, r: 'episch', c: ['km', 1000] },
  { key: 'carbonred', get name() { return t('cosmetics.banner.carbonred'); }, r: 'episch', c: ['score', 50000] },
  { key: 'duellant', get name() { return t('cosmetics.banner.duellant'); }, r: 'episch', c: ['wins', 10] },
  { key: 'phantom', get name() { return t('cosmetics.banner.phantom'); }, r: 'episch', c: ['escapes', 50] },
  { key: 'eventjaeger', get name() { return t('cosmetics.banner.eventjaeger'); }, r: 'episch', c: ['ev', 100] },
  { key: 'overdose', get name() { return t('cosmetics.banner.overdose'); }, r: 'legendaer', c: ['km', 5000] },
  { key: 'rotelinie', get name() { return t('cosmetics.banner.rotelinie'); }, r: 'legendaer', c: ['score', 250000] },
  { key: 'champion', get name() { return t('cosmetics.banner.champion'); }, r: 'legendaer', c: ['wins', 50] },
  { key: 'midnight', get name() { return t('cosmetics.banner.midnight'); }, r: 'legendaer', c: ['gift'] },
  { key: 'silberpfeil', get name() { return t('cosmetics.banner.silberpfeil'); }, r: 'legendaer', c: ['gift'] },
  { key: 'skyline', get name() { return t('cosmetics.banner.skyline'); }, r: 'episch', c: ['pass'] },
  { key: 'foerderturm', get name() { return t('cosmetics.banner.foerderturm'); }, r: 'legendaer', c: ['pass'] },
  { key: 'kokerei', get name() { return t('cosmetics.banner.kokerei'); }, r: 'episch', c: ['pass'] },
  { key: 'apex', get name() { return t('cosmetics.banner.apex'); }, r: 'episch', c: ['mastery', 6] },
];
export const FRAMES = [
  { key: 'schlicht', get name() { return t('cosmetics.frame.schlicht'); }, r: 'standard', c: null },
  { key: 'silberrand', get name() { return t('cosmetics.frame.silberrand'); }, r: 'standard', c: ['km', 25] },
  { key: 'chrom', get name() { return t('cosmetics.frame.chrom'); }, r: 'selten', c: ['km', 150] },
  { key: 'warnblinker', get name() { return t('cosmetics.frame.warnblinker'); }, r: 'selten', c: ['ev', 20] },
  { key: 'sirene', get name() { return t('cosmetics.frame.sirene'); }, r: 'selten', c: ['escapes', 5] },
  { key: 'racingred', get name() { return t('cosmetics.frame.racingred'); }, r: 'episch', c: ['wins', 5] },
  { key: 'doppelstreifen', get name() { return t('cosmetics.frame.doppelstreifen'); }, r: 'episch', c: ['score', 25000] },
  { key: 'gischt', get name() { return t('cosmetics.frame.gischt'); }, r: 'episch', c: ['ev:unwetter', 25] },
  { key: 'platin', get name() { return t('cosmetics.frame.platin'); }, r: 'legendaer', c: ['km', 2500] },
  { key: 'krone', get name() { return t('cosmetics.frame.krone'); }, r: 'legendaer', c: ['wins', 25] },
  { key: 'codeblack', get name() { return t('cosmetics.frame.codeblack'); }, r: 'legendaer', c: ['gift'] },
  { key: 'grubenlampe', get name() { return t('cosmetics.frame.grubenlampe'); }, r: 'episch', c: ['pass'] },
  { key: 'ruhrnights', get name() { return t('cosmetics.frame.ruhrnights'); }, r: 'legendaer', c: ['pass'] },
  { key: 'hochofen', get name() { return t('cosmetics.frame.hochofen'); }, r: 'episch', c: ['pass'] },
  { key: 'goldzeche', get name() { return t('cosmetics.frame.goldzeche'); }, r: 'legendaer', c: ['pass'] },
  { key: 'stahl', get name() { return t('cosmetics.frame.stahl'); }, r: 'selten', c: ['mastery', 3] },
  { key: 'meistergold', get name() { return t('cosmetics.frame.meistergold'); }, r: 'legendaer', c: ['mastery', 8] },
];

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
  if (!c) return t('cosmetics.cond.start');
  const [k, n] = c;
  if (k === 'km') return t('cosmetics.cond.km', { km: n });
  if (k === 'score') return t('cosmetics.cond.score', { points: n });
  if (k === 'escapes') return t('cosmetics.cond.escapes', { count: n });
  if (k === 'mult') return t('cosmetics.cond.multiplier', { n });
  if (k === 'wins') return t('cosmetics.cond.wins', { count: n });
  if (k === 'ev') return t('cosmetics.cond.events', { count: n });
  if (k === 'ev:rtw') return t('cosmetics.cond.rescueLane', { count: n });
  if (k === 'ev:unwetter') return t('cosmetics.cond.storm', { count: n });
  if (k.startsWith('ev:')) return t('cosmetics.cond.events', { count: n });
  if (k === 'gift') return t('cosmetics.cond.giftCode');
  if (k === 'pass') return t('cosmetics.cond.pass', { n: 1 });
  if (k === 'mastery') return t('cosmetics.cond.mastery', { n });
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
