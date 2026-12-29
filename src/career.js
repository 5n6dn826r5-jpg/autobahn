// HIGHWAY OVERDOSE – Karriere: Münzen (CR), Fahrzeugliste mit Kilometer-Freischaltung, Platzhalter und Sonderaufgaben.
// Belohnungen und Freischaltungen stehen hier, alle Kaufpreise in preise.js.
//
// Spielbar ist nur, was in garage.js als Spielerauto mit Modell eingebaut ist (CARS, model: true).
// Alles andere ist ein Platzhalter: nie kaufbar, nie auswählbar, nie im Besitz – auch nicht bei genug Münzen
// oder erfüllter Aufgabe. Kilometer und Aufgaben laufen trotzdem weiter und bleiben gespeichert.

import { vehicleInfo, fullName } from './marken.js?v=20261229204427';
import { CARS } from './garage.js?v=20261229204427';
import { writeSave, alteRekorde } from './save.js?v=20261229204427';
import { AUTO_PREIS } from './preise.js?v=20261229204427';
import { zahle } from './kauf.js?v=20261229204427';
import { merkeFahrt } from './coins.js?v=20261229204427';
import { t } from './i18n.js?v=20261229204427';

/** Belohnungen in Münzen */
export const CR = {
  per100m: 100,        // je volle 100 m einer Runde
  knapp: 100,          // knapp vorbei
  haarscharf: 250,     // sehr knapp vorbei
  luecke: 400,         // durch die Lücke zwischen zwei Autos (ein Manöver)
  slalom: 300,         // drei knappe Manöver abwechselnd links/rechts in 5 s
  slalomTime: 5,
  serie: 500,          // fünf Manöver in Folge, höchstens 4 s Abstand
  serieN: 5, serieGap: 4,
  nitro: 200,          // drei Manöver während eines Nitro-Schubs
  nitroN: 3,
  ausfahrt: 200,       // passierte Ausfahrt
  geister5km: 500,     // Geisterfahrer: je volle 5 km einer Runde
};

/** Bezeichnungen für die Auswertung */
export const CR_LABELS = {
  get strecke() { return t('car.credit.distance'); }, get knapp() { return t('car.credit.nearMiss'); }, get haarscharf() { return t('car.credit.hairline'); },
  get luecke() { return t('car.credit.gap'); }, get slalom() { return t('car.credit.slalom'); }, get serie() { return t('car.credit.streak'); }, get nitro() { return t('car.credit.nitro'); },
  get ausfahrt() { return t('car.credit.exits'); }, get geister5km() { return t('car.credit.wrongWay'); }, get kontrolle() { return t('car.credit.controlRegained'); },
};

// Reihenfolge der Garage. Vorhandene Spielerautos behalten ihre IDs (golf, mx5, e60, …).
// [ID, km]: km = ab welcher Gesamtstrecke der Kauf freigeschaltet wird. Preise: preise.js, Namen und Marken: marken.js
const REGULAR = [
  ['golf', 0],
  ['mx5', 0],
  ['rs3', 10],
  ['m3e46csl', 20],
  ['c63w204', 35],
  ['supra', 45],
  ['r34', 60],
  ['cls63', 75],
  ['e60', 100],
  ['hellcat', 125],
  ['m4f82', 150],
  ['rs6', 175],
  ['gtr', 200],
  ['m3', 230],
  ['g63', 260],
  ['panamera', 300],
  ['m5f90', 350],
  ['gt63', 400],
  ['c8', 450],
  ['urus', 500],
  ['r8', 575],
  ['gt3rs', 650],
  ['f812', 750],
  ['aventador', 850],
  ['chiron', 1000],
  ['jesko', 1250],
];

// Sonderfahrzeuge: dauerhaft, ohne Zeitlimit. value(c) = Fortschritt aus save.career, goal = Ziel.
// unit: 'km' ist eine Kennung (goal und value in Metern), sonst das Wort hinter „12 / 100“.
const SPECIAL = [
  { key: 'multipla', name: fullName('multipla'), get task() { return t('car.task.multipla.text'); }, goal: 100, value: (c) => c.runs1km, get unit() { return t('car.task.multipla.unit'); } },
  { key: 'manta', name: fullName('manta'), get task() { return t('car.task.manta.text'); }, goal: 9, value: (c) => c.bestExitsRun, get unit() { return t('car.task.manta.unit'); } },
  { key: 'm3e30', name: fullName('m3e30'), get task() { return t('car.task.m3e30.text'); }, goal: 100000, value: (c) => Math.max(0, ...Object.values(c.carMeters)), unit: 'km' },
  { key: 'evo2', name: fullName('evo2'), get task() { return t('car.task.evo2.text'); }, goal: 500, value: (c) => c.nearMisses, get unit() { return t('car.task.evo2.unit'); } },
  { key: 'quattro', name: fullName('quattro'), get task() { return t('car.task.quattro.text'); }, goal: 25000, value: (c) => c.bestRunMeters, unit: 'km' },
  { key: 'm3gtr', name: fullName('m3gtr'), get task() { return t('car.task.m3gtr.text', { points: 1000000 }); }, goal: 1000000, value: (c) => c.totalScore, get unit() { return t('car.task.m3gtr.unit'); } },
  { key: 'jesko_od', name: fullName('jesko_od'), get task() { return t('car.task.jesko_od.text'); }, goal: 1, value: (c) => c.rivalOD || 0, get unit() { return t('car.task.jesko_od.unit'); } },
  { key: 'carreragt', name: fullName('carreragt'), get task() { return t('car.task.carreragt.text'); }, goal: 300, value: (c) => c.bestGhostTime, get unit() { return t('car.task.carreragt.unit'); } },
];

const MODEL = new Map(CARS.filter((c) => c.model).map((c) => [c.key, c]));

/** komplette Garage: reguläre Autos, dann Sonderfahrzeuge; vorhandene Autos, die in keiner Liste stehen, hinten */
// Jedes Fahrzeug: interne ID, Name, Hersteller, Modell, Logos und Performance-Abteilung (marken.js),
// technische Daten (car aus garage.js, nur bei eingebauten Modellen), Preis, Kilometer-Freischaltung oder Sonderaufgabe
// Battle-Pass-Autos (Saison 1): nicht im Shop, nur über den Pass (Stufe, Spur f = gratis, p = premium). Gekaufte bleiben im Besitz.
export const PASS_CARS = { gryaris: [5, 'f'], s15: [5, 'p'], m1e26: [10, 'p'], m2g87: [18, 'f'], slsblack: [18, 'p'], rsq8: [25, 'f'], f40: [25, 'p'], mcl750: [30, 'p'], sf90: [40, 'p'], revuelto: [50, 'p'] };

export const VEHICLES = [
  ...REGULAR.map(([key, km]) => ({ key, km, price: AUTO_PREIS[key], special: null })),
  ...Object.entries(PASS_CARS).map(([key, [tier, track]]) => ({ key, km: 0, price: 0, special: null, pass: { tier, track } })),
  ...SPECIAL.map((s) => ({ key: s.key, km: 0, price: 0, special: s })),
];
// ein eingebautes Auto ohne Listenplatz wäre ohne Preis kaufbar: nie anbieten, sondern melden
for (const c of CARS) if (!VEHICLES.some((v) => v.key === c.key)) console.error(`Auto ohne Listenplatz: ${c.key}`);
for (const v of VEHICLES) {
  Object.assign(v, vehicleInfo(v.key));      // name, brand, brandName, model, logo, logoSmall, perf, perfLogo, perfName
  v.car = MODEL.get(v.key) || null;          // Spielerauto mit Modell
  v.playable = !!v.car;
}
export const vehicle = (key) => VEHICLES.find((v) => v.key === key) || null;
export const isPlayable = (key) => !!(vehicle(key) || {}).playable;

/** leere Karriere (auch für alte Spielstände; Startwerte aus der vorhandenen Statistik) */
export function freshCareer(save) {
  const st = (save && save.stats) || {};
  const runs = [...((save && save.runs) || []), ...(((save && save.modes && save.modes.geister) || {}).runs || []),
    ...(save && save.rekordeAlt ? [...alteRekorde(save, 'klassisch'), ...alteRekorde(save, 'geister')].flatMap((a) => a.runs || []) : [])];
  return {
    meters: Number(st.meters) || 0,              // Gesamtstrecke beider Modi (zählt die Freischaltungen)
    carMeters: {},                               // Strecke je Auto
    runs1km: 0,                                  // Runden mit mindestens 1 km
    nearMisses: (Number(st.knapp) || 0) + (Number(st.haarscharf) || 0),
    bestRunMeters: Number(st.bestMeters) || 0,
    totalScore: runs.reduce((a, r) => a + (Number(r.score) || 0), 0),   // untere Grenze: nur die gespeicherten besten Runden
    bestExitsRun: 0,
    bestGhostTime: 0,
    specialDone: {},                              // erfüllte Sonderaufgaben (Datum), auch bei Platzhaltern
    wish: null,                                   // Wunschauto
    events: {},                                   // abgeschlossene Events je Art (Banner/Rahmen)
    evSeen: [],                                   // Events, deren Freischaltung schon gemeldet wurde
    wins1v1: 0, matches1v1: 0,                    // 1v1 gegen Freunde
  };
}

export function migrateCareer(c, save) {
  const f = freshCareer(save);
  if (!c || typeof c !== 'object') return f;
  const num = (v, d) => (Number.isFinite(v) && v >= 0 ? v : d);
  const fremd = Object.fromEntries(Object.entries(c).filter(([k, v]) => !(k in f) && k !== '__proto__' && v !== undefined));   // Felder neuerer Versionen
  return {
    ...fremd,
    meters: num(c.meters, f.meters),
    carMeters: c.carMeters && typeof c.carMeters === 'object' ? Object.fromEntries(Object.entries(c.carMeters).filter(([, v]) => Number.isFinite(v))) : {},
    runs1km: num(c.runs1km, 0),
    nearMisses: num(c.nearMisses, f.nearMisses),
    bestRunMeters: num(c.bestRunMeters, f.bestRunMeters),
    totalScore: num(c.totalScore, f.totalScore),
    bestExitsRun: num(c.bestExitsRun, 0),
    bestGhostTime: num(c.bestGhostTime, 0),
    rivalOD: num(c.rivalOD, 0),
    specialDone: c.specialDone && typeof c.specialDone === 'object' ? c.specialDone : {},
    wish: typeof c.wish === 'string' && vehicle(c.wish) ? c.wish : null,
    events: c.events && typeof c.events === 'object' ? Object.fromEntries(Object.entries(c.events).filter(([, v]) => Number.isFinite(v) && v >= 0)) : {},
    evSeen: Array.isArray(c.evSeen) ? c.evSeen.filter((k) => typeof k === 'string') : [],
    wins1v1: num(c.wins1v1, 0), matches1v1: num(c.matches1v1, 0),
  };
}

/** beim Start: nur spielbare Autos in der Garage. Dieser Version unbekannte (Stand einer neueren Version) wandern nach cars.fremd
 *  und kommen zurück, sobald es sie hier gibt. Auswahl nur spielbar und im Besitz */
export function initCareer(save) {
  const alle = [...new Set([...save.cars.owned, ...(save.cars.fremd || [])])];
  const owned = alle.filter((k) => isPlayable(k)), fremd = alle.filter((k) => !isPlayable(k));
  if (!owned.includes('golf')) owned.unshift('golf');
  let changed = owned.length !== save.cars.owned.length || fremd.length !== (save.cars.fremd || []).length;
  save.cars.owned = owned; save.cars.fremd = fremd;
  if (!owned.includes(save.cars.selected)) { save.cars.selected = 'golf'; changed = true; }
  if (changed) writeSave(save);
}

/** Zustand eines Autos für die Garage */
export function carState(save, key) {
  const v = vehicle(key);
  const c = save.career;
  const owned = v.playable && save.cars.owned.includes(key);
  const selected = owned && save.cars.selected === key;
  const kmDone = c.meters, kmNeed = v.km * 1000;
  const kmOk = kmDone >= kmNeed;
  const missingCr = Math.max(0, v.price - save.coins);
  let prog = null;
  if (v.special) {
    const val = v.special.value(c);
    prog = { value: Math.min(val, v.special.goal), goal: v.special.goal, done: val >= v.special.goal || !!c.specialDone[key] };
  }
  let status;
  if (!v.playable) status = 'soon';                       // Platzhalter: immer gesperrt
  else if (selected) status = 'selected';
  else if (owned) status = 'owned';
  else if (v.special) status = prog.done ? 'free' : 'task';
  else if (v.pass) status = 'pass';
  else if (!kmOk) status = 'km';
  else if (missingCr > 0) status = 'cr';
  else status = 'buy';
  return { v, owned, selected, kmDone, kmNeed, kmOk, kmLeft: Math.max(0, kmNeed - kmDone), missingCr, prog, status };
}

/** Kauf (erst nach Bestätigung aufrufen; gezeigt = bestätigter Preis). Platzhalter und nicht freigeschaltete Autos: nichts passiert.
 *  Ergebnis wie zahle() in kauf.js: { ok } oder { ok: false, err } */
export function buyCar(save, key, gezeigt) {
  const s = carState(save, key);
  if (!s.v.playable || s.owned || s.v.special || s.v.pass || !s.kmOk) return { ok: false, err: 'gesperrt' };
  const r = zahle(save, `car:${key}`, gezeigt);
  if (!r.ok) return r;
  save.cars.owned.push(key);
  writeSave(save);
  return r;
}

/** Auswählen: nur spielbare Autos im Besitz */
export function selectCar(save, key) {
  if (!isPlayable(key) || !save.cars.owned.includes(key)) return false;
  save.cars.selected = key;
  writeSave(save);
  return true;
}

export function setWish(save, key) {
  save.career.wish = save.career.wish === key ? null : (vehicle(key) ? key : null);
  writeSave(save);
  return save.career.wish;
}

/** erfüllte Sonderaufgaben vermerken; nur eingebaute Autos werden dabei kostenlos freigeschaltet */
export function checkSpecials(save) {
  const done = [];
  for (const v of VEHICLES) {
    if (!v.special) continue;
    if (save.career.specialDone[v.key]) {
      // früher erfüllt, als das Auto noch ein Platzhalter war: jetzt eingebaut -> nachträglich freischalten
      if (v.playable && !save.cars.owned.includes(v.key)) save.cars.owned.push(v.key);
      continue;
    }
    if (v.special.value(save.career) < v.special.goal) continue;
    save.career.specialDone[v.key] = Date.now();
    if (v.playable && !save.cars.owned.includes(v.key)) save.cars.owned.push(v.key);
    done.push(v);
  }
  return done;
}

/**
 * Münzen einer Runde. Zählt nur, zahlt sofort aufs Guthaben (bleibt nach einem Crash erhalten).
 * Jede Begegnung und jede Ausfahrt wird höchstens einmal gewertet.
 */
export class RunCredits {
  constructor(save) { this.save = save; this.reset(false); }

  reset(ghost) {
    this.ghost = ghost;
    this.total = 0;
    this.rows = {};          // Art -> { n, cr }
    this.units = 0;          // ausgezahlte 100-m-Stücke
    this.ghostUnits = 0;     // ausgezahlte 5-km-Stücke
    this.seen = new WeakSet();   // gewertete Autos/Ausfahrten
    this.slalom = [];        // letzte knappe Manöver { t, side }
    this.streak = 0; this.lastT = -99;
    this.nitroN = 0;
    this.booked = 0;         // schon an den Server gebucht (main.js flushRunCoins)
    this.boost = false;      // Battle-Pass-Münzboost dieser Fahrt
    this.runT = 0; this.uhr = 0;
    this.near = 0;           // knappe Manöver dieser Runde (Aufgaben, Sonderfahrzeug)
    this.exits = 0; this.cities = new Set();
    this.dirty = false;
  }

  pay(kind, cr) {
    if (this.mute) return;          // Tutorial: keine Münzen
    const r = this.rows[kind] || (this.rows[kind] = { n: 0, cr: 0 });
    r.n++; r.cr += cr;
    this.total += cr;
    this.save.coins += cr;
    this.dirty = true;
    // noch nicht gebucht: im Spielstand vormerken, damit beim Beenden der App nichts verloren geht (coins.js)
    merkeFahrt(this.save, this.total - this.booked, { t: this.runT, b: this.boost, x: this.boost ? this.total : 0 });
  }

  /** Strecke dieser Runde (m); t: Fahrzeit (s), sonst selbst gemessen */
  distance(meters, t) {
    const jetzt = performance.now();
    this.runT = Number.isFinite(t) ? t : this.runT + (this.uhr ? Math.min(0.25, (jetzt - this.uhr) / 1000) : 0);
    this.uhr = jetzt;
    const u = Math.floor(meters / 100);
    while (this.units < u) { this.units++; this.pay('strecke', CR.per100m); }
    if (this.ghost) {
      const g = Math.floor(meters / 5000);
      while (this.ghostUnits < g) { this.ghostUnits++; this.pay('geister5km', CR.geister5km); }
    }
  }

  /** ein erfolgreiches Manöver (für Slalom, Serie, Nitro); side: 'l', 'r' oder 'beide' (Lücke) */
  maneuver(t, side, nitroOn) {
    this.near++;
    this.save.career.nearMisses++;
    // Slalom: drei Manöver abwechselnd links/rechts in 5 s (die Lücke passt zu beiden Seiten)
    this.slalom.push({ t, side });
    if (this.slalom.length > 3) this.slalom.shift();
    if (this.slalom.length === 3 && t - this.slalom[0].t <= CR.slalomTime) {
      const [a, b, c] = this.slalom.map((m) => m.side);
      const differ = (x, y) => x === 'beide' || y === 'beide' || x !== y;
      if (differ(a, b) && differ(b, c)) { this.pay('slalom', CR.slalom); this.slalom = []; }
    }
    // Serie: fünf in Folge mit höchstens 4 s Abstand
    this.streak = t - this.lastT <= CR.serieGap ? this.streak + 1 : 1;
    this.lastT = t;
    if (this.streak >= CR.serieN) { this.pay('serie', CR.serie); this.streak = 0; }
    // Nitro: drei Manöver während eines Schubs
    if (nitroOn) {
      this.nitroN++;
      if (this.nitroN >= CR.nitroN) { this.pay('nitro', CR.nitro); this.nitroN = 0; }
    }
  }

  nitroReset() { this.nitroN = 0; }

  /** Vorbeifahrt an einem Auto: nur die höchste Stufe, jedes Auto einmal; Autos einer Lücke zählen nicht extra */
  pass(e, minGap, t, nitroOn) {
    if (this.seen.has(e) || e.luecke) return;
    const kind = minGap < 0.25 ? 'haarscharf' : minGap < 0.9 ? 'knapp' : null;
    if (!kind) return;
    this.seen.add(e);
    this.pay(kind, CR[kind]);
    this.maneuver(t, e.right ? 'l' : 'r', nitroOn);
  }

  /** Lücke zwischen zwei Autos: ein Manöver */
  gap(t, nitroOn) {
    this.pay('luecke', CR.luecke);
    this.maneuver(t, 'beide', nitroOn);
  }

  exit(ex) {
    if (this.seen.has(ex)) return;
    this.seen.add(ex);
    this.exits++;
    if (ex.city) this.cities.add(ex.city);
    this.pay('ausfahrt', CR.ausfahrt);
  }

  /** Zeilen für die Auswertung (größte zuerst) */
  list() {
    return Object.entries(this.rows).map(([k, r]) => ({ key: k, get label() { return CR_LABELS[k] || k; }, n: r.n, cr: r.cr })).sort((a, b) => b.cr - a.cr);
  }
}
