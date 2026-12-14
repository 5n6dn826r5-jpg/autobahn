// Spielstand im Browser-Speicher: Rekord, Münzen, beste Runden, Einstellungen.
// Ein einziger JSON-Eintrag mit Versionsnummer; ein Schreibvorgang ist immer ganz oder gar nicht.

import { randomPlate } from './plates.js?v=20261214230054';
import { defaultCustom } from './custom.js?v=20261214230054';

const KEY = 'autobahn.save';
const VERSION = 2;          // 2: Kennzeichen, Autos, Optik je Auto
const NITRO_GIFT = 3;       // Kanister zum Ausprobieren (auch für alte Spielstände)

function fresh() {
  return {
    v: VERSION,
    best: 0,
    coins: 0,
    runs: [],                                   // beste Runden: { score, km, date }
    settings: { sound: 80, music: 60, vibration: true },
    plate: randomPlate(),
    cars: { owned: ['golf'], selected: 'golf' },
    custom: {},                                 // je Auto: { paint, rims, tint, glow } mit owned und sel
    nitro: NITRO_GIFT,                          // Nitro-Kanister
  };
}

const validPlate = (p) => p && typeof p.code === 'string' && typeof p.letters === 'string' && typeof p.number === 'string';

function migrate(d) {
  const f = fresh();
  if (!d || typeof d !== 'object') return f;
  return {
    v: VERSION,
    best: Number(d.best) || 0,
    coins: Math.max(0, Math.floor(Number(d.coins) || 0)),
    runs: Array.isArray(d.runs) ? d.runs.filter((r) => r && Number.isFinite(r.score)).slice(0, 10) : [],
    settings: {
      sound: Number.isFinite(d.settings?.sound) ? Math.max(0, Math.min(100, d.settings.sound)) : f.settings.sound,
      music: Number.isFinite(d.settings?.music) ? Math.max(0, Math.min(100, d.settings.music)) : f.settings.music,
      vibration: typeof d.settings?.vibration === 'boolean' ? d.settings.vibration : f.settings.vibration,
    },
    plate: validPlate(d.plate) ? { country: d.plate.country || 'D', code: d.plate.code, letters: d.plate.letters, number: d.plate.number } : f.plate,
    cars: {
      owned: Array.isArray(d.cars?.owned) && d.cars.owned.includes('golf') ? d.cars.owned.filter((k) => typeof k === 'string') : ['golf'],
      selected: typeof d.cars?.selected === 'string' ? d.cars.selected : 'golf',
    },
    custom: d.custom && typeof d.custom === 'object' ? d.custom : {},
    nitro: Number.isFinite(d.nitro) ? Math.max(0, Math.min(999, Math.floor(d.nitro))) : NITRO_GIFT,
    admin: d.admin && typeof d.admin.pin === 'string' ? { pin: d.admin.pin } : {},
  };
}

export function loadSave() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const s = migrate(data);
  if (!s.cars.owned.includes(s.cars.selected)) s.cars.selected = 'golf';
  // alter Rekord aus Etappe 1–3 übernehmen
  try {
    const old = Number(localStorage.getItem('autobahn.bestScore') || 0);
    if (old > s.best) s.best = old;
  } catch { /* privater Modus */ }
  return s;
}

export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* voll oder privater Modus */ }
}

/** Runde eintragen: Rekord, Münzen (1 pro 100 Punkte), Top-10-Liste */
export function recordRun(s, score, meters) {
  const coins = Math.floor(score / 100);
  const record = score > s.best;
  if (record) s.best = score;
  s.coins += coins;
  s.runs.push({ score: Math.round(score), km: Math.round(meters / 100) / 10, date: Date.now() });
  s.runs.sort((a, b) => b.score - a.score);
  s.runs = s.runs.slice(0, 10);
  writeSave(s);
  return { coins, record };
}

/** Optik eines Autos (legt die Standard-Optik an, falls noch keine da ist) */
export function customFor(s, carKey, paintKey) {
  if (!s.custom[carKey]) s.custom[carKey] = defaultCustom(paintKey);
  const c = s.custom[carKey];
  for (const [k, v] of Object.entries(defaultCustom(paintKey))) if (!c[k]) c[k] = v;
  return c;
}

/** nur die gewählten Schlüssel: { paint, rims, tint, glow } */
export const selOf = (c) => ({ paint: c.paint.sel, rims: c.rims.sel, tint: c.tint.sel, glow: c.glow.sel });

/** gesicherten Spielstand übernehmen (Admin): prüft und ersetzt alles außer der PIN */
export function importData(s, d) {
  const m = migrate(d);
  const pin = s.admin;
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, m, { admin: pin });
  if (!s.cars.owned.includes(s.cars.selected)) s.cars.selected = 'golf';
  writeSave(s);
}
