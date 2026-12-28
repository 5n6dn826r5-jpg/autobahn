// HIGHWAY OVERDOSE – Texte des Tutorials: welche Station und welcher Schritt der Menü-Tour welche Texte hat.
// Der Wortlaut steht in tools/sprachen/quelle/tutorial.json (Schlüssel „tutorial.…“, danach node tools/sprachen/bauen.mjs).
// Jedes Feld wird erst beim Lesen übersetzt, deshalb stimmt es auch nach einem Sprachwechsel.
import { t, kmh } from './i18n.js?v=20261228050039';

/** Station: Felder (title, goal, text, tip, ok …) aus dem Katalog; werte = Platzhalter der Texte */
const station = (k, felder, werte) => {
  const o = {};
  for (const f of felder.split(' ')) Object.defineProperty(o, f, { enumerable: true, get: () => t(`tutorial.station.${k}.${f}`, werte) });
  return o;
};
/** Schritt der Menü-Tour */
const schritt = (k, ziel) => ({
  ...ziel,
  get title() { return t(`tutorial.tour.${k}.title`); },
  get text() { return t(`tutorial.tour.${k}.text`); },
});

export const TUT_TEXT = {
  sections: {
    get start() { return t('tutorial.section.start'); },
    get punkte() { return t('tutorial.section.points'); },
    get manoever() { return t('tutorial.section.maneuvers'); },
    get nitro() { return t('tutorial.section.nitro'); },
    get ausbrechen() { return t('tutorial.section.spinout'); },
    get strecke() { return t('tutorial.section.road'); },
    get polizei() { return t('tutorial.section.police'); },
    get events() { return t('tutorial.section.events'); },
    get ende() { return t('tutorial.section.runEnd'); },
  },

  // Stationen des Fahrt-Tutorials (Klassik-Modus), in dieser Reihenfolge
  stations: {
    losfahren: station('setOff', 'title text ok'),
    lenken: station('steer', 'title goal text tip ok'),
    standstreifen: station('shoulder', 'title goal text tip ok'),
    punkte: station('points', 'title text ok', { combo: () => t('score.action.comboMaster') }),
    knapp: station('closePass', 'title goal text tip ok'),
    haarscharf: station('hairline', 'title goal text tip ok'),
    luecke: station('gap', 'title goal text tip ok'),
    doppel: station('doubleLane', 'title goal text tip ok'),
    slalom: station('slalom', 'title goal text tip ok', { sec: 2.5 }),
    rechts: station('rightPass', 'title goal text tip ok'),
    windschatten: station('slipstream', 'title goal text tip ok', { gap: () => t('common.unit.m', { n: 10 }) }),
    kolonne: station('convoy', 'title goal text tip ok'),
    elefant: station('truckRace', 'title goal text tip ok'),
    draengler: station('cutIn', 'title goal text tip ok'),
    lastsecond: station('lastSecond', 'title goal text tip now ok', { now: () => t('tutorial.station.lastSecond.now') }),
    nitro: station('nitro', 'title goal text tip ok', { sec: 3.5 }),
    ausbrechen: station('spinout', 'title goal text tip fail ok'),
    blitzer: station('speedCamera', 'title goal text tip ok', { speed: () => kmh(120) }),
    ausfahrt: station('exit', 'title goal text ok', { bonus: () => t('score.action.exitRush') }),
    polizei: station('police', 'title goal text tip ok', { bonus: () => t('score.action.policeTricked') }),
    events: station('events', 'title goal text tip ok'),
    crash: station('crash', 'title goal text result ok'),
  },

  // Menü-Tour: target = CSS-Selektor, open = Bildschirm, der dafür geöffnet wird
  tour: [
    schritt('garage', { target: '#menubar [data-sheet="garage"]' }),
    schritt('tuning', { target: '#tunego', open: 'garage' }),
    schritt('showroom', { target: '#pshow', open: 'profil' }),
    schritt('plate', { target: '#pplatebtn', open: 'profil' }),
    schritt('tasks', { target: '#menubar [data-sheet="aufgaben"]' }),
    schritt('pass', { target: '#menubar [data-sheet="pass"]' }),
    schritt('board', { target: '#menubar [data-sheet="liste"]' }),
    schritt('mode', { target: '#modetab' }),
    schritt('settings', { target: '#tutrows', open: 'settings', tab: 'steuerung' }),
  ],
};
