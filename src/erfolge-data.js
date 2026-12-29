// 105 permanente Erfolge (Konzept/Erfolge.json, Version 1): 21 Reihen mit je fünf Stufen.
// name und targets kommen in der gewählten Sprache aus dem Katalog, cat ist eine Kennung (Anzeige: catName in achievements.js).
// Je Stufe ein gestuftes Abzeichen (badge.<id>), auf Stufe V zusätzlich der Profiltitel (title.ho.<metric>).
import { t } from './i18n.js?v=20261229204427';

export const ACHV_VERSION = 1;
/** Ziele der fünf Stufen in der gewählten Sprache, Strecken in Kilometern */
const ziele = (key, r) => r.th.map((n) => t(key, r.unit === 'm' ? { km: n / 1000 } : { count: n }));
// Beschreibung der Kennzahlen, wird nirgends angezeigt
export const ACHV_METRICS = {
 "meters": "Summe gültiger Fahrmeter aller gewerteten Runden.",
 "longest": "Höchste gültige Distanz einer einzelnen Fahrt in Metern.",
 "runs": "Anzahl abgeschlossener gewerteter Runden.",
 "exits": "Anzahl vom Spiel bestätigter Ausfahrten.",
 "wrongway": "Gültige Fahrmeter im Modus Geisterfahrer.",
 "close": "Vom vorhandenen Scoring als sehr knapp bestätigte Manöver.",
 "draft": "Tatsächlich ausgelöste Windschatten-Schübe.",
 "works": "Vom Anfang bis Ende kontaktfrei durchfahrene Baustellen.",
 "best": "Höchste vom Wertungssystem bestätigte Punktzahl einer Fahrt.",
 "gates": "Im Zeitrennen rechtzeitig durchfahrene Tore inklusive Ziel.",
 "finishes": "Innerhalb der Zeit abgeschlossene Zeitrennen.",
 "pbs": "Verbesserungen einer bestehenden persönlichen Zeit auf identischer Konfiguration.",
 "cars": "Höchste Anzahl verschiedener eigener Fahrzeuge ohne Leihwagen.",
 "driven": "Anzahl verschiedener eigener Fahrzeuge mit gültiger Fahrt.",
 "favorite": "Höchster Kilometerstand eines einzelnen eigenen Fahrzeugs in Metern.",
 "master": "Anzahl eigener Fahrzeuge auf Meisterschaftsstufe 10.",
 "streak": "Längste erreichte Serie aus der bestehenden Tagesbelohnung, unabhängig vom Wochenwechsel.",
 "quests": "Anzahl einmalig vergüteter Tagesaufgaben, automatisch oder manuell.",
 "worlds": "Anzahl verschiedener Welten mit jeweils mindestens 5.000 gültigen Fahrmetern.",
 "ghost": "Erfolgreich abgeschlossene Zeitrennen mit gültigem Freundesgeist.",
 "duel": "Regulär abgeschlossene 1v1-Duelle ohne abgebrochene Partien."
};
export const ACHV_ROWS = [
 {
  "metric": "meters",
  "cat": "Strecke",
  get name() { return t('achievements.meters.name'); },
  "unit": "m",
  "th": [
   10000,
   50000,
   250000,
   1000000,
   5000000
  ],
  get targets() { return ziele('achievements.meters.target', this); },
  "ids": [
   "ho.meters.1",
   "ho.meters.2",
   "ho.meters.3",
   "ho.meters.4",
   "ho.meters.5"
  ]
 },
 {
  "metric": "longest",
  "cat": "Strecke",
  get name() { return t('achievements.longest.name'); },
  "unit": "m",
  "th": [
   2000,
   5000,
   10000,
   20000,
   40000
  ],
  get targets() { return ziele('achievements.longest.target', this); },
  "ids": [
   "ho.longest.1",
   "ho.longest.2",
   "ho.longest.3",
   "ho.longest.4",
   "ho.longest.5"
  ]
 },
 {
  "metric": "runs",
  "cat": "Strecke",
  get name() { return t('achievements.runs.name'); },
  "unit": "count",
  "th": [
   5,
   25,
   100,
   300,
   1000
  ],
  get targets() { return ziele('achievements.runs.target', this); },
  "ids": [
   "ho.runs.1",
   "ho.runs.2",
   "ho.runs.3",
   "ho.runs.4",
   "ho.runs.5"
  ]
 },
 {
  "metric": "exits",
  "cat": "Strecke",
  get name() { return t('achievements.exits.name'); },
  "unit": "count",
  "th": [
   5,
   20,
   75,
   200,
   500
  ],
  get targets() { return ziele('achievements.exits.target', this); },
  "ids": [
   "ho.exits.1",
   "ho.exits.2",
   "ho.exits.3",
   "ho.exits.4",
   "ho.exits.5"
  ]
 },
 {
  "metric": "wrongway",
  "cat": "Strecke",
  get name() { return t('achievements.wrongway.name'); },
  "unit": "m",
  "th": [
   1000,
   5000,
   20000,
   100000,
   400000
  ],
  get targets() { return ziele('achievements.wrongway.target', this); },
  "ids": [
   "ho.wrongway.1",
   "ho.wrongway.2",
   "ho.wrongway.3",
   "ho.wrongway.4",
   "ho.wrongway.5"
  ]
 },
 {
  "metric": "close",
  "cat": "Können",
  get name() { return t('achievements.close.name'); },
  "unit": "count",
  "th": [
   5,
   25,
   100,
   500,
   2000
  ],
  get targets() { return ziele('achievements.close.target', this); },
  "ids": [
   "ho.close.1",
   "ho.close.2",
   "ho.close.3",
   "ho.close.4",
   "ho.close.5"
  ]
 },
 {
  "metric": "draft",
  "cat": "Können",
  get name() { return t('achievements.draft.name'); },
  "unit": "count",
  "th": [
   1,
   5,
   25,
   100,
   400
  ],
  get targets() { return ziele('achievements.draft.target', this); },
  "ids": [
   "ho.draft.1",
   "ho.draft.2",
   "ho.draft.3",
   "ho.draft.4",
   "ho.draft.5"
  ]
 },
 {
  "metric": "works",
  "cat": "Können",
  get name() { return t('achievements.works.name'); },
  "unit": "count",
  "th": [
   1,
   3,
   10,
   40,
   120
  ],
  get targets() { return ziele('achievements.works.target', this); },
  "ids": [
   "ho.works.1",
   "ho.works.2",
   "ho.works.3",
   "ho.works.4",
   "ho.works.5"
  ]
 },
 {
  "metric": "best",
  "cat": "Können",
  get name() { return t('achievements.best.name'); },
  "unit": "points",
  "th": [
   1000,
   5000,
   20000,
   50000,
   150000
  ],
  get targets() { return ziele('achievements.best.target', this); },
  "ids": [
   "ho.best.1",
   "ho.best.2",
   "ho.best.3",
   "ho.best.4",
   "ho.best.5"
  ]
 },
 {
  "metric": "gates",
  "cat": "Können",
  get name() { return t('achievements.gates.name'); },
  "unit": "count",
  "th": [
   5,
   20,
   60,
   150,
   500
  ],
  get targets() { return ziele('achievements.gates.target', this); },
  "ids": [
   "ho.gates.1",
   "ho.gates.2",
   "ho.gates.3",
   "ho.gates.4",
   "ho.gates.5"
  ]
 },
 {
  "metric": "finishes",
  "cat": "Können",
  get name() { return t('achievements.finishes.name'); },
  "unit": "count",
  "th": [
   1,
   3,
   10,
   25,
   100
  ],
  get targets() { return ziele('achievements.finishes.target', this); },
  "ids": [
   "ho.finishes.1",
   "ho.finishes.2",
   "ho.finishes.3",
   "ho.finishes.4",
   "ho.finishes.5"
  ]
 },
 {
  "metric": "pbs",
  "cat": "Können",
  get name() { return t('achievements.pbs.name'); },
  "unit": "count",
  "th": [
   1,
   3,
   8,
   20,
   50
  ],
  get targets() { return ziele('achievements.pbs.target', this); },
  "ids": [
   "ho.pbs.1",
   "ho.pbs.2",
   "ho.pbs.3",
   "ho.pbs.4",
   "ho.pbs.5"
  ]
 },
 {
  "metric": "cars",
  "cat": "Sammlung",
  get name() { return t('achievements.cars.name'); },
  "unit": "count",
  "th": [
   2,
   4,
   8,
   12,
   20
  ],
  get targets() { return ziele('achievements.cars.target', this); },
  "ids": [
   "ho.cars.1",
   "ho.cars.2",
   "ho.cars.3",
   "ho.cars.4",
   "ho.cars.5"
  ]
 },
 {
  "metric": "driven",
  "cat": "Sammlung",
  get name() { return t('achievements.driven.name'); },
  "unit": "count",
  "th": [
   2,
   3,
   5,
   10,
   15
  ],
  get targets() { return ziele('achievements.driven.target', this); },
  "ids": [
   "ho.driven.1",
   "ho.driven.2",
   "ho.driven.3",
   "ho.driven.4",
   "ho.driven.5"
  ]
 },
 {
  "metric": "favorite",
  "cat": "Sammlung",
  get name() { return t('achievements.favorite.name'); },
  "unit": "m",
  "th": [
   5000,
   25000,
   100000,
   300000,
   1000000
  ],
  get targets() { return ziele('achievements.favorite.target', this); },
  "ids": [
   "ho.favorite.1",
   "ho.favorite.2",
   "ho.favorite.3",
   "ho.favorite.4",
   "ho.favorite.5"
  ]
 },
 {
  "metric": "master",
  "cat": "Sammlung",
  get name() { return t('achievements.master.name'); },
  "unit": "count",
  "th": [
   1,
   2,
   3,
   5,
   10
  ],
  get targets() { return ziele('achievements.master.target', this); },
  "ids": [
   "ho.master.1",
   "ho.master.2",
   "ho.master.3",
   "ho.master.4",
   "ho.master.5"
  ]
 },
 {
  "metric": "streak",
  "cat": "Sammlung",
  get name() { return t('achievements.streak.name'); },
  "unit": "count",
  "th": [
   2,
   4,
   7,
   14,
   30
  ],
  get targets() { return ziele('achievements.streak.target', this); },
  "ids": [
   "ho.streak.1",
   "ho.streak.2",
   "ho.streak.3",
   "ho.streak.4",
   "ho.streak.5"
  ]
 },
 {
  "metric": "quests",
  "cat": "Sammlung",
  get name() { return t('achievements.quests.name'); },
  "unit": "count",
  "th": [
   3,
   10,
   25,
   75,
   200
  ],
  get targets() { return ziele('achievements.quests.target', this); },
  "ids": [
   "ho.quests.1",
   "ho.quests.2",
   "ho.quests.3",
   "ho.quests.4",
   "ho.quests.5"
  ]
 },
 {
  "metric": "worlds",
  "cat": "Sammlung",
  get name() { return t('achievements.worlds.name'); },
  "unit": "count",
  "th": [
   1,
   2,
   3,
   4,
   5
  ],
  get targets() { return ziele('achievements.worlds.target', this); },
  "ids": [
   "ho.worlds.1",
   "ho.worlds.2",
   "ho.worlds.3",
   "ho.worlds.4",
   "ho.worlds.5"
  ]
 },
 {
  "metric": "ghost",
  "cat": "Sammlung",
  get name() { return t('achievements.ghost.name'); },
  "unit": "count",
  "th": [
   1,
   3,
   10,
   30,
   100
  ],
  get targets() { return ziele('achievements.ghost.target', this); },
  "ids": [
   "ho.ghost.1",
   "ho.ghost.2",
   "ho.ghost.3",
   "ho.ghost.4",
   "ho.ghost.5"
  ]
 },
 {
  "metric": "duel",
  "cat": "Sammlung",
  get name() { return t('achievements.duel.name'); },
  "unit": "count",
  "th": [
   1,
   3,
   10,
   30,
   100
  ],
  get targets() { return ziele('achievements.duel.target', this); },
  "ids": [
   "ho.duel.1",
   "ho.duel.2",
   "ho.duel.3",
   "ho.duel.4",
   "ho.duel.5"
  ]
 }
];
