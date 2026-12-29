// Battle Pass – alle Zahlen an einer Stelle (Konzept: docs/BATTLE-PASS.md). Saisonstart/-ende kommen vom Server (Supabase,
// Tabelle autobahn_season; neu starten: python3 tools/pass.py reset). Ohne Server gilt FALLBACK.
// Texte stehen im Sprachkatalog (pass.…): die Textfelder der Tabellen sind Getter und stimmen auch nach einem Sprachwechsel.
import { t, gibts } from './i18n.js?v=20261229204427';

export const PASS = {
  name: 'MIDNIGHT RUN',                                          // Eigenname der Saison, in allen Sprachen gleich
  days: 56,
  fallback: { id: 'S1', start: '2026-12-17T12:00:00+01:00' },
  tiers: 50,
  xpFor: (lvl) => (lvl <= 10 ? 800 : lvl <= 30 ? 1000 : 1200),   // XP für Stufe lvl
  bonusEvery: 2000, bonusCr: 5000,                               // nach Stufe 50: alle 2.000 XP eine Bonus-Kiste
  xp: { km: 6, knapp: 2, haarscharf: 4, abgehaengt: 40, event: 15, rettungsgasse: 25, duelWin: 150, duelLoss: 50, ghostKm: 1.5 },
  dailyCount: 3, weeklyCount: 5, resetHour: 4,
};

// Belohnungen: cr (Münzen), car, banner, frame, title, boost (xp|cr|puffer|start|chance), soon (kommt mit einem späteren Update)
const cr = (n) => ({ t: 'cr', n });
const car = (k) => ({ t: 'car', k });
const b = (k) => ({ t: 'boost', k });
const soon = (k) => ({ t: 'soon', k, get name() { return extraText(k).voll; } });
const title = (k) => ({ t: 'title', k });
// Kennungen der Titel (gespeichert und gemeldet), nie übersetzen. Anzeige: titelText()
export const TITLES = { raser: 'Autobahn-Raser', tunnelratte: 'Tunnelratte', polizeischreck: 'Polizeischreck', zechenkind: 'Nachtfalke', standstreifen: 'Standstreifen-König', legend: 'Highway Legend', kumpel: 'Schrauber', nachtschicht: 'Nachtschicht', kokereikoenig: 'Asphalt-König' };
const TITEL = new Map(Object.entries(TITLES).flatMap(([k, n]) => [[k, k], [n, k]]));   // Schlüssel und Kennung → Schlüssel, nur die Titel des Passes
/** Anzeige eines Titels. kennung: Schlüssel ('raser') oder Kennung ('Autobahn-Raser'). Unbekanntes kommt unverändert zurück, Titel aus anderen Modulen (rv_…) so, wie sie in TITLES stehen */
export function titelText(kennung) {
  const k = TITEL.get(kennung);                                  // nie über den Namen eines rv_-Titels suchen: der ist schon übersetzt
  return k ? t(`pass.title.${k}`) : Object.hasOwn(TITLES, kennung) ? TITLES[kennung] : kennung;
}
const SORTE = { horn: 'horn', paint: 'paint', plate: 'plate', ug: 'glow', start: 'start' };
/** Texte eines Extras (Hupe, Lack …): art = Sorte (leer, wenn der Name alles sagt), name, voll = Sorte mit Name */
export function extraText(k) {
  const a = k === 'paint_season' ? 'seasonPaint' : SORTE[k.split('_')[0]], name = () => t(`pass.extra.${k}`);
  return a ? { art: t(`pass.kind.${a}`), name: name(), voll: t(`pass.named.${a}`, { name }) } : { art: '', name: name(), voll: name() };
}
/** mehrere Texte zu einem verbinden, bleibt nach einem Sprachwechsel richtig. key: 'pass.reward.both' („A + B“) oder 'pass.info.both' (Satz an Satz) */
export const verbinde = (key, l, text) => (l.length > 1 ? t(key, { a: () => verbinde(key, l.slice(0, -1), text), b: () => text(l[l.length - 1]) }) : l.length ? text(l[0]) : '');
/** gibt es zu dieser Kennung einen Namen im Katalog? (alte Spielstände) */
export const extraBekannt = (k) => gibts(`pass.extra.${k}`);
export const BOOSTS = {
  xp: { get name() { return t('pass.boost.xp.name'); }, get desc() { return t('pass.boost.xp.desc', { count: this.runs }); }, runs: 3 },
  cr: { get name() { return t('pass.boost.coins.name'); }, get desc() { return t('pass.boost.coins.desc', { count: this.runs }); }, runs: 3 },
  puffer: { get name() { return t('pass.boost.police.name'); }, get desc() { return t('pass.boost.police.desc', { count: this.runs }); }, runs: 1, unfair: true },
  start: { get name() { return t('pass.boost.start.name'); }, get desc() { return t('pass.boost.start.desc', { count: this.runs, factor: 1.5 }); }, runs: 1, unfair: true },
  chance: { get name() { return t('pass.boost.second.name'); }, get desc() { return t('pass.boost.second.desc', { count: this.runs }); }, runs: 1, unfair: true },
};

// [Gratis, Premium] je Stufe 1–50
export const REWARDS = [
  [cr(1000), title('raser')], [b('xp'), cr(2000)], [cr(1000), soon('horn_retro')], [soon('smoke_white'), b('cr')],
  [car('gryaris'), car('s15')], [cr(1500), title('kumpel')], [b('cr'), soon('paint_pearl')],
  [cr(1500), soon('plate_retro')], [{ t: 'banner', k: 'skyline' }, cr(3000)],
  [soon('paint_kohle'), car('m1e26')],
  [cr(2000), soon('ug_pulse')], [b('xp'), soon('horn_zeche')], [cr(2000), { t: 'banner', k: 'kokerei' }],
  [title('tunnelratte'), b('cr')], [b('chance'), soon('paint_rost')], [cr(2500), b('cr')],
  [b('puffer'), cr(4000)], [car('m2g87'), car('slsblack')], [cr(2500), soon('smoke_lila')],
  [{ t: 'frame', k: 'grubenlampe' }, soon('exhaust_flame')],
  [cr(3000), title('polizeischreck')], [b('cr'), title('nachtschicht')], [cr(3000), soon('ug_cycle')],
  [b('start'), cr(5000)], [car('rsq8'), car('f40')], [cr(3000), soon('horn_italo')], [b('xp'), soon('plate_chrome')],
  [cr(3500), { t: 'frame', k: 'hochofen' }], [soon('horn_schiff'), b('cr')], [title('zechenkind'), car('mcl750')],
  [cr(3500), soon('ug_glut')], [b('chance'), soon('paint_chamaeleon')], [cr(4000), cr(6000)],
  [b('cr'), cr(7500)], [{ t: 'banner', k: 'foerderturm' }, soon('exhaust_backfire')], [cr(4000), { t: 'frame', k: 'goldzeche' }],
  [b('puffer'), title('standstreifen')], [cr(4500), soon('ug_police')], [b('xp'), soon('paint_chrome_red')],
  [soon('paint_neon'), car('sf90')],
  [cr(5000), title('kokereikoenig')], [b('start'), cr(10000)], [cr(5000), soon('plate_season')],
  [soon('smoke_red'), b('cr')], [cr(6000), soon('ug_nightblue')], [b('chance'), cr(15000)],
  [cr(7500), { t: 'frame', k: 'ruhrnights' }], [b('cr'), soon('paint_season')], [cr(10000), cr(25000)],
  [{ t: 'multi', list: [title('legend'), cr(20000)] }, { t: 'multi', list: [car('revuelto'), cr(50000)] }],
];
// zusätzlich zur Stufe 10 (Premium): Startanimation „Burnout“, zur 25 (Premium): Lack „Chrom Silber“
REWARDS[9][1] = { t: 'multi', list: [car('m1e26'), soon('start_burnout')] };
REWARDS[24][1] = { t: 'multi', list: [car('f40'), soon('paint_chrome')] };
export const HIGHLIGHTS = [10, 25, 40, 50];
// Saisonmotiv im Battle Pass (Banner, kompakte Kopfbilder, Premium-Blatt) je Saison-ID; Folgesaisons hier eintragen
export const SEASON_ART = { S1: 'assets/pass/midnight.webp', default: 'assets/pass/midnight.webp' };

// Missionen: m = Messgröße aus der Fahrt, agg = 'sum' (aufaddieren) oder 'max' (eine Runde reicht) oder 'count' (Runden mit Bedingung), ev = nötiges Event
// txt: Text aus dem Katalog mit den Zahlen der Mission (count = Ziel, min = Schwelle je Runde). Gilt über Reflect.get auch für gespeicherte Missionen (defOf in pass.js)
const aufgabe = (k, d) => t(`pass.mission.${k}`, { count: d.goal, min: d.min });
export const DAILY = [
  { id: 'T1', get txt() { return aufgabe('drive', this); }, m: 'km', goal: 25, xp: 120 },
  { id: 'T2', get txt() { return aufgabe('drive', this); }, m: 'km', goal: 45, xp: 180 },
  { id: 'T3', get txt() { return aufgabe('closePass', this); }, m: 'knapp', goal: 40, xp: 120 },
  { id: 'T4', get txt() { return aufgabe('hairline', this); }, m: 'haarscharf', goal: 8, xp: 150 },
  { id: 'T5', get txt() { return aufgabe('shakePolice', this); }, m: 'abgehaengt', goal: 2, xp: 150 },
  { id: 'T6', get txt() { return aufgabe('runOver', this); }, m: 'runKm', agg: 'max', goal: 4.5, xp: 130 },
  { id: 'T7', get txt() { return aufgabe('multiplier', this); }, m: 'mult', agg: 'max', goal: 5, xp: 140 },
  { id: 'T8', get txt() { return aufgabe('nitro', this); }, m: 'nitro', goal: 5, xp: 100 },
  { id: 'T9', get txt() { return aufgabe('noCrash', this); }, m: 'runKm', agg: 'max', goal: 3, xp: 120 },
  { id: 'T10', get txt() { return aufgabe('exitsRun', this); }, m: 'exits', agg: 'max', goal: 5, xp: 150 },
  { id: 'T11', get txt() { return aufgabe('events', this); }, m: 'events', goal: 3, xp: 140 },
  { id: 'T12', get txt() { return aufgabe('rescueLane', this); }, m: 'rtw', goal: 2, xp: 150, ev: 'rtw' },
  { id: 'T13', get txt() { return aufgabe('tunnels', this); }, m: 'tunnel', goal: 2, xp: 110, ev: 'tunnel' },
  { id: 'T14', get txt() { return aufgabe('speed', this); }, m: 'topKmh', agg: 'max', goal: 300, xp: 120 },
  { id: 'T15', get txt() { return aufgabe('pointsRun', this); }, m: 'score', agg: 'max', goal: 30000, xp: 160 },
  { id: 'T16', get txt() { return aufgabe('slipstream', this); }, m: 'windschatten', goal: 5, xp: 130 },
  { id: 'T17', get txt() { return aufgabe('tailgaters', this); }, m: 'draengler', goal: 3, xp: 140 },
  { id: 'T18', get txt() { return aufgabe('runsOver', this); }, m: 'runKm', agg: 'count', min: 1, goal: 5, xp: 100 },
  { id: 'T19', get txt() { return aufgabe('wrongWay', this); }, m: 'ghostKm', goal: 1.5, xp: 150 },
  { id: 'T20', get txt() { return aufgabe('duels', this); }, m: 'duels', goal: 2, xp: 150 },
  { id: 'T21', get txt() { return aufgabe('rightPass', this); }, m: 'rechts', goal: 5, xp: 120 },
  { id: 'T22', get txt() { return aufgabe('roadworks', this); }, m: 'baustelle', goal: 2, xp: 120 },
  { id: 'T23', get txt() { return aufgabe('speedCamera', this); }, m: 'blitzer', goal: 2, xp: 100 },
  { id: 'T24', get txt() { return aufgabe('coins', this); }, m: 'coins', goal: 4500, xp: 140 },
];
export const WEEKLY = [
  { id: 'W1', get txt() { return aufgabe('drive', this); }, m: 'km', goal: 300, xp: 600 },
  { id: 'W2', get txt() { return aufgabe('closePass', this); }, m: 'knapp', goal: 375, xp: 500 },
  { id: 'W3', get txt() { return aufgabe('shakePolice', this); }, m: 'abgehaengt', goal: 11, xp: 600 },
  { id: 'W4', get txt() { return aufgabe('events', this); }, m: 'events', goal: 30, xp: 550 },
  { id: 'W5', get txt() { return aufgabe('duelWins', this); }, m: 'duelWins', goal: 5, xp: 650 },
  { id: 'W6', get txt() { return aufgabe('days', this); }, m: 'days', goal: 6, xp: 450 },
  { id: 'W7', get txt() { return aufgabe('multiplierRuns', this); }, m: 'mult', agg: 'count', min: 5, goal: 5, xp: 500 },
  { id: 'W8', get txt() { return aufgabe('runOver', this); }, m: 'runKm', agg: 'max', goal: 15, xp: 600 },
  { id: 'W9', get txt() { return aufgabe('rescueLane', this); }, m: 'rtw', goal: 8, xp: 450, ev: 'rtw' },
  { id: 'W10', get txt() { return aufgabe('tunnels', this); }, m: 'tunnel', goal: 8, xp: 400, ev: 'tunnel' },
  { id: 'W11', get txt() { return aufgabe('points', this); }, m: 'score', goal: 225000, xp: 500 },
  { id: 'W12', get txt() { return aufgabe('dailies', this); }, m: 'dailies', goal: 18, xp: 550 },
  { id: 'W13', get txt() { return aufgabe('speedRuns', this); }, m: 'topKmh', agg: 'count', min: 300, goal: 8, xp: 450 },
  { id: 'W14', get txt() { return aufgabe('coins', this); }, m: 'coins', goal: 37500, xp: 400 },
  { id: 'W15', get txt() { return aufgabe('storm', this); }, m: 'unwetter', goal: 5, xp: 450, ev: 'unwetter' },
  { id: 'W16', get txt() { return aufgabe('heavy', this); }, m: 'schwer', goal: 15, xp: 400, ev: 'schwer' },
  { id: 'W17', get txt() { return aufgabe('shakePoliceRun', this); }, m: 'abgehaengt', agg: 'max', goal: 3, xp: 650 },
  { id: 'W18', get txt() { return aufgabe('runs', this); }, m: 'runs', goal: 45, xp: 350 },
];

// Ab der zweiten Saison: anspruchsvoller und abwechslungsreicher, mit eigenen Kennungen. Bedingungen, damit jede Mission machbar ist:
// ev = nötiges Event, best = schon einmal so viele km in einer Fahrt geschafft, vmax = schon einmal so schnell gefahren, duell = schon ein 1v1 gespielt
export const DAILY_2 = [
  { id: 'D2-01', get txt() { return aufgabe('drive', this); }, m: 'km', goal: 35, xp: 150 },
  { id: 'D2-02', get txt() { return aufgabe('drive', this); }, m: 'km', goal: 60, xp: 210, best: 8 },
  { id: 'D2-03', get txt() { return aufgabe('closePass', this); }, m: 'knapp', goal: 60, xp: 150 },
  { id: 'D2-04', get txt() { return aufgabe('closePassRun', this); }, m: 'knapp', agg: 'max', goal: 25, xp: 170, best: 5 },
  { id: 'D2-05', get txt() { return aufgabe('hairline', this); }, m: 'haarscharf', goal: 12, xp: 160 },
  { id: 'D2-06', get txt() { return aufgabe('hairlineRun', this); }, m: 'haarscharf', agg: 'max', goal: 6, xp: 180, best: 5 },
  { id: 'D2-07', get txt() { return aufgabe('shakePolice', this); }, m: 'abgehaengt', goal: 3, xp: 170 },
  { id: 'D2-08', get txt() { return aufgabe('runOver', this); }, m: 'runKm', agg: 'max', goal: 7, xp: 160 },
  { id: 'D2-09', get txt() { return aufgabe('runOver', this); }, m: 'runKm', agg: 'max', goal: 12, xp: 210, best: 8 },
  { id: 'D2-10', get txt() { return aufgabe('runsOver', this); }, m: 'runKm', agg: 'count', min: 4, goal: 3, xp: 150 },
  { id: 'D2-11', get txt() { return aufgabe('multiplierInRuns', this); }, m: 'mult', agg: 'count', min: 5, goal: 3, xp: 170 },
  { id: 'D2-12', get txt() { return aufgabe('nitro', this); }, m: 'nitro', goal: 8, xp: 120 },
  { id: 'D2-13', get txt() { return aufgabe('exitsRun', this); }, m: 'exits', agg: 'max', goal: 7, xp: 180, best: 8 },
  { id: 'D2-14', get txt() { return aufgabe('events', this); }, m: 'events', goal: 5, xp: 170 },
  { id: 'D2-15', get txt() { return aufgabe('rescueLane', this); }, m: 'rtw', goal: 3, xp: 170, ev: 'rtw' },
  { id: 'D2-16', get txt() { return aufgabe('tunnels', this); }, m: 'tunnel', goal: 3, xp: 130, ev: 'tunnel' },
  { id: 'D2-17', get txt() { return aufgabe('speedInRuns', this); }, m: 'topKmh', agg: 'count', min: 280, goal: 3, xp: 150, vmax: 280 },
  { id: 'D2-18', get txt() { return aufgabe('pointsRun', this); }, m: 'score', agg: 'max', goal: 45000, xp: 190, best: 8 },
  { id: 'D2-19', get txt() { return aufgabe('points', this); }, m: 'score', goal: 60000, xp: 150 },
  { id: 'D2-20', get txt() { return aufgabe('slipstream', this); }, m: 'windschatten', goal: 8, xp: 150 },
  { id: 'D2-21', get txt() { return aufgabe('tailgaters', this); }, m: 'draengler', goal: 5, xp: 160 },
  { id: 'D2-22', get txt() { return aufgabe('wrongWay', this); }, m: 'ghostKm', goal: 3, xp: 170 },
  { id: 'D2-23', get txt() { return aufgabe('duels', this); }, m: 'duels', goal: 3, xp: 170, duell: true },
  { id: 'D2-24', get txt() { return aufgabe('rightPass', this); }, m: 'rechts', goal: 8, xp: 140 },
  { id: 'D2-25', get txt() { return aufgabe('roadworks', this); }, m: 'baustelle', goal: 3, xp: 140 },
  { id: 'D2-26', get txt() { return aufgabe('speedCamera', this); }, m: 'blitzer', goal: 3, xp: 120 },
  { id: 'D2-27', get txt() { return aufgabe('coinsRuns', this); }, m: 'coins', goal: 8000, xp: 160 },
  { id: 'D2-28', get txt() { return aufgabe('storm', this); }, m: 'unwetter', goal: 2, xp: 170, ev: 'unwetter' },
  { id: 'D2-29', get txt() { return aufgabe('heavy', this); }, m: 'schwer', goal: 3, xp: 150, ev: 'schwer' },
];
export const WEEKLY_2 = [
  { id: 'V2-01', get txt() { return aufgabe('drive', this); }, m: 'km', goal: 400, xp: 700 },
  { id: 'V2-02', get txt() { return aufgabe('closePass', this); }, m: 'knapp', goal: 500, xp: 600 },
  { id: 'V2-03', get txt() { return aufgabe('hairline', this); }, m: 'haarscharf', goal: 90, xp: 600 },
  { id: 'V2-04', get txt() { return aufgabe('shakePolice', this); }, m: 'abgehaengt', goal: 16, xp: 700 },
  { id: 'V2-05', get txt() { return aufgabe('shakePoliceRun', this); }, m: 'abgehaengt', agg: 'max', goal: 4, xp: 700, best: 8 },
  { id: 'V2-06', get txt() { return aufgabe('events', this); }, m: 'events', goal: 40, xp: 650 },
  { id: 'V2-07', get txt() { return aufgabe('duelWins', this); }, m: 'duelWins', goal: 5, xp: 650, duell: true },
  { id: 'V2-08', get txt() { return aufgabe('days', this); }, m: 'days', goal: 6, xp: 500 },
  { id: 'V2-09', get txt() { return aufgabe('multiplierRuns', this); }, m: 'mult', agg: 'count', min: 5, goal: 10, xp: 600 },
  { id: 'V2-10', get txt() { return aufgabe('runOver', this); }, m: 'runKm', agg: 'max', goal: 18, xp: 700, best: 8 },
  { id: 'V2-11', get txt() { return aufgabe('runsOver', this); }, m: 'runKm', agg: 'count', min: 8, goal: 6, xp: 650, best: 8 },
  { id: 'V2-12', get txt() { return aufgabe('runsOver', this); }, m: 'runKm', agg: 'count', min: 4, goal: 12, xp: 550 },
  { id: 'V2-13', get txt() { return aufgabe('rescueLane', this); }, m: 'rtw', goal: 11, xp: 550, ev: 'rtw' },
  { id: 'V2-14', get txt() { return aufgabe('tunnels', this); }, m: 'tunnel', goal: 12, xp: 500, ev: 'tunnel' },
  { id: 'V2-15', get txt() { return aufgabe('points', this); }, m: 'score', goal: 325000, xp: 600 },
  { id: 'V2-16', get txt() { return aufgabe('dailies', this); }, m: 'dailies', goal: 18, xp: 650 },
  { id: 'V2-17', get txt() { return aufgabe('speedRuns', this); }, m: 'topKmh', agg: 'count', min: 300, goal: 8, xp: 500, vmax: 300 },
  { id: 'V2-18', get txt() { return aufgabe('coinsRuns', this); }, m: 'coins', goal: 55000, xp: 500 },
  { id: 'V2-19', get txt() { return aufgabe('storm', this); }, m: 'unwetter', goal: 7, xp: 550, ev: 'unwetter' },
  { id: 'V2-20', get txt() { return aufgabe('heavy', this); }, m: 'schwer', goal: 20, xp: 500, ev: 'schwer' },
  { id: 'V2-21', get txt() { return aufgabe('wrongWay', this); }, m: 'ghostKm', goal: 15, xp: 600 },
  { id: 'V2-22', get txt() { return aufgabe('exitsRuns', this); }, m: 'exits', agg: 'count', min: 5, goal: 5, xp: 600, best: 5 },
  { id: 'V2-23', get txt() { return aufgabe('slipstream', this); }, m: 'windschatten', goal: 40, xp: 550 },
  { id: 'V2-24', get txt() { return aufgabe('nitro', this); }, m: 'nitro', goal: 40, xp: 450 },
  { id: 'V2-25', get txt() { return aufgabe('runs', this); }, m: 'runs', goal: 50, xp: 450 },
];
// Missionen je Saison-ID. S1 läuft und bleibt, wie es ist; jede weitere Saison ohne eigenen Eintrag nutzt default.
// abwechslung: nie zwei Missionen mit derselben Messgröße zugleich und nie dieselbe Tagesmission wie am Vortag
export const SAISONS = {
  S1: { daily: DAILY, weekly: WEEKLY },
  default: { daily: DAILY_2, weekly: WEEKLY_2, abwechslung: true },
};
export const saisonConfig = (id) => (Object.hasOwn(SAISONS, id) ? SAISONS[id] : SAISONS.default);
