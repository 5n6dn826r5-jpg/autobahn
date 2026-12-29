// HIGHWAY OVERDOSE – Rivalen: alle Zahlen an einer Stelle (zum Anpassen). Namen, Titel, Hinweise, Aufgaben und Sprüche stehen im Sprachkatalog (rivals.<id>.…, rivals.task.…).
// Platz 10 (leicht) bis Platz 1 (Endgegner). Interne IDs bleiben fest (Spielstand).
import { t } from './i18n.js?v=20261229210043';

/** Sprüche eines Rivalen, erst beim Anzeigen geholt. stumm: Lagen, in denen er nur „…“ sagt */
const LAGEN = ['discover', 'start', 'overtake', 'close', 'behind', 'ahead', 'win', 'lose'];
const sprueche = (id, stumm = []) => { const o = {}; for (const k of LAGEN) Object.defineProperty(o, k, { enumerable: true, get: () => (stumm.includes(k) ? '…' : t(`rivals.${id}.say.${k}`)) }); return o; };

/** Ruf: nur sammeln, nie ausgeben. Vergabe in normalen Fahrten (Klassik, Geisterfahrer). */
export const RUF = {
  perKm: 10,                 // je gefahrenem Kilometer
  perManeuver: 1,            // je Manöver (knapp, haarscharf, Lücke, Slalom …)
  perCombo: 5,               // je Combo-Stufe ab ×3 (×3, ×4, ×5)
  meister: 10,               // Combo-Meister (×5) zusätzlich
  maneuvers: ['knapp', 'haarscharf', 'luecke', 'doppel', 'slalom', 'rechts', 'windschatten', 'kolonne', 'elefant', 'draengler', 'lastsecond'],
};

/** Rennen */
export const RACE = {
  kmMin: 3, kmMax: 15,       // Strecke Platz 10 … Platz 1 (dazwischen gleichmäßig)
  draftKmh: 32,              // Windschatten hinter dem Rivalen: so viel schneller (gilt für beide Seiten)
  draftGap: [4, 26],         // m: Bereich hinter dem anderen Auto, in dem Windschatten wirkt
  bumpLoss: 0.94,            // Rempler: beide behalten so viel Tempo
  bumpCooldown: 0.6,         // s
  closeLoss: 1.0,            // s: „Nur 0,4 s!“ ab einem Rückstand unter dieser Zeit
  revanche: { coins: 0.2, xp: 150, rufShare: 0.25, pace: 0.02, err: 0.6 },   // Revanche: Anteil Münzen, XP, Ruf-Anteil; stärker: +2 % Tempo, 60 % der Fehler
  virtualEvery: [260, 420],  // m: außer Sicht trifft der Rivale im Schnitt so oft auf Verkehr (für Fehler-Würfe)
};

/**
 * Schwierigkeit (20.12.2026 stärker: Tempo +0,03, Reaktion ×0,85, Fehler und Crashs halbiert; Freischaltung Ruf und Aufgabe ×1,5):
 *  pace   – Faktor auf die Tempo-Kurve seines Autos (1 = gleiche Regeln wie du)
 *  react  – Reaktionszeit (s) auf Verkehr vor ihm
 *  err    – Fehlerquote je Hindernis (zu spät reagiert, muss hart bremsen)
 *  crash  – Anteil der Fehler, die in einem Crash enden
 *  accel  – Faktor auf seine Beschleunigung
 */
export const RIVALS = [
  {
    id: 'tim', place: 10, get name() { return t('rivals.tim.name'); }, car: 'mx5', loaner: 'golf',
    paint: { get name() { return t('rivals.tim.paint'); }, fx: { hex: 0x8fdc2a, finish: 'metallic', pearl: 0xffffff, amt: 0.6 } },
    emblem: { c1: '#8fdc2a', c2: '#111317', glyph: 'T' },
    diff: { pace: 1.005, react: 0.637, err: 0.12, crash: 0.04, accel: 0.95 },
    ruf: 0, task: { kind: 'runs', goal: 2 },
    get special() { return t('rivals.tim.special'); },
    reward: { coins: 2000, xp: 300, ruf: 150 }, get title() { return t('rivals.tim.title'); },
    say: sprueche('tim'),
  },
  {
    id: 'familie', place: 9, get name() { return t('rivals.familie.name'); }, car: 'multipla', loaner: 'mx5',
    paint: { get name() { return t('rivals.familie.paint'); }, fx: { hex: 0x8fc8ff, finish: 'perl', pearl: 0xffe14a, amt: 0.8 } },
    emblem: { c1: '#8fc8ff', c2: '#ffe14a', glyph: 'F' },
    diff: { pace: 1.03, react: 0.51, err: 0.075, crash: 0.025, accel: 1.0, shoulder: true },
    ruf: 750, task: { kind: 'shoulderM', goal: 4500, km: true },
    get special() { return t('rivals.familie.special'); },
    reward: { coins: 4000, xp: 430, ruf: 200 }, get title() { return t('rivals.familie.title'); },
    say: sprueche('familie'),
  },
  {
    id: 'ralle', place: 8, get name() { return t('rivals.ralle.name'); }, car: 'm3e30', loaner: 'supra',
    paint: { get name() { return t('rivals.ralle.paint'); }, fx: { hex: 0xff7a1a, finish: 'glanz', pearl: 0xffffff, amt: 0.6 } },
    emblem: { c1: '#ff7a1a', c2: '#f4f6f9', glyph: 'R' },
    diff: { pace: 1.05, react: 0.425, err: 0.06, crash: 0.025, accel: 1.0, slalom: true },
    ruf: 2250, task: { kind: 'slalom', goal: 15 },
    get special() { return t('rivals.ralle.special'); },
    reward: { coins: 6500, xp: 560, ruf: 250 }, get title() { return t('rivals.ralle.title'); },
    say: sprueche('ralle'),
  },
  {
    id: 'draengler', place: 7, get name() { return t('rivals.draengler.name'); }, car: 'rs6', loaner: 'm3gtr',
    paint: { get name() { return t('rivals.draengler.paint'); }, fx: { hex: 0x141518, finish: 'satin', pearl: 0xff2438, amt: 0.6 } },
    emblem: { c1: '#141518', c2: '#ff2438', glyph: 'D' },
    diff: { pace: 1.05, react: 0.383, err: 0.05, crash: 0.02, accel: 1.0, tailgate: true },
    ruf: 4500, task: { kind: 'draengler', goal: 22 },
    get special() { return t('rivals.draengler.special'); },
    reward: { coins: 9000, xp: 690, ruf: 300 }, get title() { return t('rivals.draengler.title'); },
    say: sprueche('draengler'),
  },
  {
    id: 'nachtfalke', place: 6, get name() { return t('rivals.nachtfalke.name'); }, car: 'r34', loaner: 'm3e46csl', night: true,
    paint: { get name() { return t('rivals.nachtfalke.paint'); }, fx: { hex: 0x2a1550, finish: 'perl', pearl: 0x19e0ff, amt: 0.9 } },
    emblem: { c1: '#2a1550', c2: '#19e0ff', glyph: 'N' },
    diff: { pace: 1.075, react: 0.34, err: 0.035, crash: 0.015, accel: 1.0 },
    ruf: 7500, task: { kind: 'windschatten', goal: 45 },
    get special() { return t('rivals.nachtfalke.special'); },
    reward: { coins: 13000, xp: 820, ruf: 400 }, get title() { return t('rivals.nachtfalke.title'); },
    say: sprueche('nachtfalke'),
  },
  {
    id: 'zwillinge', place: 5, get name() { return t('rivals.zwillinge.name'); }, car: 'm4f82', car2: 'c63w204', loaner: 'rs3',
    paint: { get name() { return t('rivals.zwillinge.paint'); }, fx: { hex: 0x0fb5ae, finish: 'metallic', pearl: 0xffffff, amt: 0.6 } },
    paint2: { get name() { return t('rivals.zwillinge.paint2'); }, fx: { hex: 0xd0147a, finish: 'metallic', pearl: 0xffffff, amt: 0.6 } },
    emblem: { c1: '#0fb5ae', c2: '#d0147a', glyph: 'Z' },
    diff: { pace: 1.05, react: 0.357, err: 0.035, crash: 0.015, accel: 1.0, twins: true },
    ruf: 12000, task: { kind: 'doppel', goal: 15 },
    get special() { return t('rivals.zwillinge.special'); },
    reward: { coins: 17000, xp: 950, ruf: 500 }, get title() { return t('rivals.zwillinge.title'); },
    say: sprueche('zwillinge'),
  },
  {
    id: 'outlaw', place: 4, get name() { return t('rivals.outlaw.name'); }, car: 'hellcat', loaner: 'carreragt', police: true,
    paint: { get name() { return t('rivals.outlaw.paint'); }, fx: { hex: 0x6a0a0c, finish: 'metallic', pearl: 0xff7a1a, amt: 0.7 } },
    emblem: { c1: '#6a0a0c', c2: '#ff7a1a', glyph: 'O' },
    diff: { pace: 1.05, react: 0.34, err: 0.03, crash: 0.015, accel: 1.45, topFade: [280, 0.95] },
    ruf: 18000, task: { kind: 'abgehaengt', goal: 8 },
    get special() { return t('rivals.outlaw.special'); },
    reward: { coins: 22000, xp: 1080, ruf: 650 }, get title() { return t('rivals.outlaw.title'); },
    say: sprueche('outlaw'),
  },
  {
    id: 'professor', place: 3, get name() { return t('rivals.professor.name'); }, car: 'gt3rs', loaner: 'cls63', raceNitro: 3,
    paint: { get name() { return t('rivals.professor.paint'); }, fx: { hex: 0xd9dde3, finish: 'metallic', pearl: 0xff2438, amt: 0.5 } },
    emblem: { c1: '#d9dde3', c2: '#c8102e', glyph: 'P' },
    diff: { pace: 1.065, react: 0.272, err: 0, crash: 0, accel: 1.0 },
    ruf: 25500, task: { kind: 'haarscharf', goal: 75 },
    get special() { return t('rivals.professor.special'); },
    reward: { coins: 28000, xp: 1210, ruf: 800 }, get title() { return t('rivals.professor.title'); },
    say: sprueche('professor'),
  },
  {
    id: 'diavolo', place: 2, get name() { return t('rivals.diavolo.name'); }, car: 'aventador', loaner: 'revuelto', storm: true,
    paint: { get name() { return t('rivals.diavolo.paint'); }, fx: { hex: 0xb0101a, finish: 'chamaeleon', pearl: 0xffb020, amt: 1 } },
    emblem: { c1: '#b0101a', c2: '#ffb020', glyph: 'Δ' },
    diff: { pace: 1.04, react: 0.289, err: 0.02, crash: 0.01, accel: 1.0 },
    ruf: 34500, task: { kind: 'kontrolle', goal: 15 },
    get special() { return t('rivals.diavolo.special'); },
    reward: { coins: 36000, xp: 1350, ruf: 1000 }, get title() { return t('rivals.diavolo.title'); },
    say: sprueche('diavolo'),
  },
  {
    id: 'overdose', place: 1, name: 'OVERDOSE', car: 'jesko', loaner: 'chiron', raceNitro: 3, boss: true, phases: true,
    paint: { get name() { return t('rivals.overdose.paint'); }, fx: { hex: 0x0b0b0d, finish: 'perl', pearl: 0xff2438, amt: 1 } },
    emblem: { c1: '#0b0b0d', c2: '#ff2438', glyph: 'OD' },
    // Leihauto Royale ist auf 15 km rund 8,8 s langsamer als der Ragnar: OVERDOSE fährt deshalb gedrosselt und macht
    // seltene Fehler. Gemessen (fehlerfreie Fahrt, ohne Nitro, je ein Rennen): mit 0,973 hast du 1,8 s bzw. 2,1 s gewonnen,
    // OVERDOSE verlor im Verkehr 6,6–6,9 s. Mit 0,99 (~3 s schneller) ist er ohne Nitro rund 1 s vorn –
    // mit gutem Nitro-Timing (3 Kanister gestellt, ~2 s) gewinnst du knapp.
    diff: { pace: 1.02, react: 0.255, err: 0.015, crash: 0.005, accel: 1.0 },
    ruf: 45000, task: { kind: 'meister', goal: 5 },
    get special() { return t('rivals.overdose.special'); },
    reward: { coins: 50000, xp: 1500, ruf: 1500 }, get title() { return t('rivals.overdose.title'); },
    say: sprueche('overdose', ['discover', 'close']),
  },
];

export const rivalById = (id) => RIVALS.find((r) => r.id === id) || null;
/** Strecke in m für einen Rivalen (Platz 10: 3 km … Platz 1: 15 km) */
export const raceMeters = (r) => Math.round((RACE.kmMin + (10 - r.place) * (RACE.kmMax - RACE.kmMin) / 9) * 1000);
/** Exklusives Auto nach Platz 1 */
export const OD_CAR = 'jesko_od';
