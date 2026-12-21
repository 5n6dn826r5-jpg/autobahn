// Spielstand im Browser-Speicher: Rekord, Credits (Feld coins), beste Runden, Einstellungen, Karriere.
// Ein einziger JSON-Eintrag mit Versionsnummer; ein Schreibvorgang ist immer ganz oder gar nicht.

import { randomPlate } from './plates.js?v=20261221221105';
import { normalizePlate } from './platecore.js?v=20261221221105';
import { defaultCustom, normalizeOptik } from './custom.js?v=20261221221105';
import { cleanPrefs } from './prefs.js?v=20261221221105';

const KEY = 'autobahn.save';
const VERSION = 4;          // 2: Kennzeichen, Autos, Optik je Auto · 3: Credits-Karriere (Kilometer, Sonderaufgaben, Wunschauto) · 4: Tuning je Auto
const NITRO_GIFT = 3;       // Kanister zum Ausprobieren (auch für alte Spielstände)

// Statistik fürs Profil (Zähler, alle Zahlen)
export const STAT_KEYS = ['runs', 'meters', 'playTime', 'haarscharf', 'knapp', 'escapes', 'policeCrashed', 'draengler',
  'nitro', 'crashes', 'exits', 'bestMeters', 'bestMult', 'topSpeed', 'coinsEarned', 'missions', 'coinsSpent'];   // coinsSpent: erst ab dem Fahrerprofil gezählt
const freshStats = () => Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));

function fresh() {
  return {
    v: VERSION,
    best: 0,
    coins: 0,
    runs: [],                                   // beste Runden: { score, km, date }
    settings: { sound: 80, music: 60, vibration: true },
    plate: randomPlate(),
    cars: { owned: ['golf'], selected: 'golf', favs: [] },
    custom: {},                                 // je Auto: { paint, rims, tint, glow } mit owned und sel
    nitro: NITRO_GIFT,                          // Nitro-Kanister
    stats: freshStats(),                        // Statistik fürs Profil
    carRuns: {},                                // Runden je Auto (Lieblingsauto)
    missions: { day: '', daily: [], week: '', weekly: [] },
    daily: { last: '', streak: 0, best: 0 },    // Tagesbelohnung mit Serie
    profile: { pid: uuid(), name: '', avatar: '' },
    online: { best: 0, week: '', weekBest: 0, plate: '' },   // was schon gemeldet ist
    mode: 'klassisch',                          // zuletzt gewählter Spielmodus
    modes: { geister: freshMode() },            // eigene Rekorde je weiterem Modus (klassisch: best, runs, stats wie bisher)
    career: null,                               // Karriere (career.js legt sie an und bringt sie auf Stand)
    cosmetics: { banner: 'asphalt', frame: 'schlicht', gifts: [] },   // Banner/Profilrahmen (gifts: nur per Geschenkcode)
    tuning: {},                                 // je Auto: Motor, Federung, Handling, Nitro (gekauft/eingebaut), eigenes Kennzeichen
  };
}

/** Rekorde eines weiteren Spielmodus; vorbereitet für eigene Bestenlisten, Aufgaben und Statistik */
function freshMode() { return { best: 0, bestMeters: 0, runs: [] }; }
function migrateMode(m) {
  const f = freshMode();
  if (!m || typeof m !== 'object') return f;
  return {
    best: Number(m.best) || 0,
    bestMeters: Number(m.bestMeters) || 0,
    runs: Array.isArray(m.runs) ? m.runs.filter((r) => r && Number.isFinite(r.score)).slice(0, 10) : [],
  };
}

// alte (deutsche) und neue (weltweite) Kennzeichen; alte werden ohne Datenverlust umgewandelt (platecore.js migratePlate)
export const validPlate = (p) => !!p && typeof p === 'object' && ((typeof p.iso === 'string' && p.f && typeof p.f === 'object') || (typeof p.code === 'string' && typeof p.letters === 'string' && typeof p.number === 'string'));

function migrate(d) {
  const f = fresh();
  if (!d || typeof d !== 'object') return f;
  const s = {
    v: VERSION,
    best: Number(d.best) || 0,
    coins: Math.max(0, Math.floor(Number(d.coins) || 0)),
    runs: Array.isArray(d.runs) ? d.runs.filter((r) => r && Number.isFinite(r.score)).slice(0, 10) : [],
    settings: {
      sound: Number.isFinite(d.settings?.sound) ? Math.max(0, Math.min(100, d.settings.sound)) : f.settings.sound,
      music: Number.isFinite(d.settings?.music) ? Math.max(0, Math.min(100, d.settings.music)) : f.settings.music,
      vibration: typeof d.settings?.vibration === 'boolean' ? d.settings.vibration : f.settings.vibration,
      ...cleanPrefs(d.settings || {}),        // Grafik, Bewegung, Kamera, HUD-Seite (prefs.js)
    },
    plate: validPlate(d.plate) ? normalizePlate(d.plate) : f.plate,
    cars: {
      owned: Array.isArray(d.cars?.owned) && d.cars.owned.includes('golf') ? d.cars.owned.filter((k) => typeof k === 'string') : ['golf'],
      selected: typeof d.cars?.selected === 'string' ? d.cars.selected : 'golf',
      favs: Array.isArray(d.cars?.favs) ? [...new Set(d.cars.favs.filter((k) => typeof k === 'string'))] : [],   // Favoriten (Garage: vorne)
    },
    custom: d.custom && typeof d.custom === 'object' ? d.custom : {},
    tuning: d.tuning && typeof d.tuning === 'object' ? d.tuning : {},
    nitro: Number.isFinite(d.nitro) ? Math.max(0, Math.min(999, Math.floor(d.nitro))) : NITRO_GIFT,
    stats: Object.fromEntries(STAT_KEYS.map((k) => [k, Number.isFinite(d.stats?.[k]) ? d.stats[k] : 0])),
    carRuns: d.carRuns && typeof d.carRuns === 'object' ? d.carRuns : {},
    missions: d.missions && Array.isArray(d.missions.daily) && Array.isArray(d.missions.weekly) ? d.missions : f.missions,
    daily: d.daily && typeof d.daily.last === 'string' ? { last: d.daily.last, streak: Math.max(0, d.daily.streak | 0), best: Math.max(0, d.daily.best | 0) } : f.daily,
    // Geschenkcodes: verbuchte Transaktionen (nie doppelt) und noch nicht enthüllte Lieferungen
    gifts: {
      applied: Array.isArray(d.gifts?.applied) ? d.gifts.applied.filter((x) => typeof x === 'string').slice(-500) : [],
      pending: Array.isArray(d.gifts?.pending) ? d.gifts.pending.filter((x) => x && typeof x.tx === 'string') : [],
    },
    // Diamanten-Shop: IDs der schon übernommenen Server-Gutschriften (Münzen, Pass-Stufen) – jede genau einmal
    // blockierte Spieler (nur auf diesem Gerät): Fahrer-ID und Name zum Anzeigen
    blocked: Array.isArray(d.blocked) ? d.blocked.filter((b) => b && /^[1-9][0-9]{7}$/.test(b.driver)).map((b) => ({ driver: b.driver, name: String(b.name || '').slice(0, 24) })).slice(0, 500) : [],
    shop: { applied: Array.isArray(d.shop?.applied) ? d.shop.applied.filter((x) => typeof x === 'string').slice(-5000) : [] },
    // Münzen auf dem Server (coins.js): offene Buchungen und zuletzt bestätigter Server-Stand
    coinQ: Array.isArray(d.coinQ) ? d.coinQ.filter((o) => o && typeof o.op === 'string' && typeof o.k === 'string' && Number.isFinite(o.n) && o.n >= 0).slice(-500) : [],
    coinSv: d.coinSv && Number.isFinite(d.coinSv.bal) ? { bal: Math.max(0, Math.floor(d.coinSv.bal)), at: Number(d.coinSv.at) || 0 } : null,
    // Werbung: Gratis-Belohnungen (Video) je Kalendertag – nur der Zähler
    ads: d.ads && typeof d.ads.day === 'string' ? { day: d.ads.day.slice(0, 10), ...Object.fromEntries(['free', 'xp', 'wheel', 'trial'].map((k) => [k, Math.max(0, Math.min(99, d.ads[k] | 0))])) } : { day: '', free: 0, xp: 0, wheel: 0, trial: 0 },
    profile: {
      pid: typeof d.profile?.pid === 'string' && d.profile.pid.length >= 32 ? d.profile.pid : f.profile.pid,
      name: typeof d.profile?.name === 'string' ? d.profile.name.slice(0, 16) : '',
      avatar: typeof d.profile?.avatar === 'string' && d.profile.avatar.length < 140000 ? d.profile.avatar : '',
      // Fahrerprofil (profile.js): geheimer Token, öffentliche Fahrer-ID, Einrichtung, bezahlte Kennzeichenänderungen
      ...(typeof d.profile?.token === 'string' ? { token: d.profile.token } : {}),
      ...(typeof d.profile?.driverId === 'string' ? { driverId: d.profile.driverId } : {}),
      ...(typeof d.profile?.createdAt === 'string' ? { createdAt: d.profile.createdAt } : {}),
      ...(typeof d.profile?.statsFrom === 'string' ? { statsFrom: d.profile.statsFrom } : {}),
      setup: d.profile?.setup === true,
      plateChanges: Number.isFinite(d.profile?.plateChanges) && d.profile.plateChanges >= 0 ? Math.floor(d.profile.plateChanges) : 0,
    },
    online: d.online && typeof d.online === 'object' ? { best: d.online.best || 0, week: d.online.week || '', weekBest: d.online.weekBest || 0, plate: d.online.plate || '' } : f.online,
    admin: d.admin && typeof d.admin.pin === 'string' ? { pin: d.admin.pin } : {},
    mode: d.mode === 'geister' || d.mode === 'zeit' ? d.mode : 'klassisch',
    timeTrial: d.timeTrial && typeof d.timeTrial === 'object' && !Array.isArray(d.timeTrial) ? d.timeTrial : undefined,   // Bestzeiten je Strecken-/Regelversion
    modes: { geister: migrateMode(d.modes?.geister) },
    career: d.career && typeof d.career === 'object' ? d.career : null,
    // neuere Felder: unverändert übernehmen (sonst gehen Pass-Fortschritt, Kennzeichen-Rahmen und Showroom bei jedem Neustart verloren)
    pass: d.pass && typeof d.pass === 'object' && !Array.isArray(d.pass) ? d.pass : undefined,
    plateFrame: typeof d.plateFrame === 'string' ? d.plateFrame : undefined,
    showroom: d.showroom && typeof d.showroom === 'object' && !Array.isArray(d.showroom) ? d.showroom : undefined,
    rivals: d.rivals && typeof d.rivals === 'object' && !Array.isArray(d.rivals) ? d.rivals : undefined,
    tutorial: d.tutorial && typeof d.tutorial === 'object' && !Array.isArray(d.tutorial) ? d.tutorial : undefined,
    world: typeof d.world === 'string' ? d.world : undefined,     // zuletzt gewählte Streckenwelt (worlds.js prüft die ID)
    cosmetics: {
      banner: typeof d.cosmetics?.banner === 'string' ? d.cosmetics.banner : 'asphalt',
      frame: typeof d.cosmetics?.frame === 'string' ? d.cosmetics.frame : 'schlicht',
      gifts: Array.isArray(d.cosmetics?.gifts) ? d.cosmetics.gifts.filter((k) => typeof k === 'string').slice(0, 50) : [],
    },
  };
  // unbekannte (z. B. von einer neueren Version geschriebene) Felder unverändert behalten
  for (const k of Object.keys(d)) if (!(k in s) && d[k] !== undefined) s[k] = d[k];
  return s;
}

export function loadSave() {
  let data = null;
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { raw = null; }
  try { data = JSON.parse(raw || 'null'); } catch { data = null; }
  // Lesefehler: den unlesbaren Stand nie verlieren – vor jedem neuen Speichern unverändert daneben sichern
  if (raw && (!data || typeof data !== 'object')) {
    try { if (!localStorage.getItem(`${KEY}.lesefehler`)) localStorage.setItem(`${KEY}.lesefehler`, raw); } catch { /* voll */ }
    console.warn('Spielstand nicht lesbar – Kopie unter', `${KEY}.lesefehler`);
  }
  // vor dem Umstellen auf ein neues Format: den alten Spielstand unverändert daneben sichern (einmalig)
  if (raw && data && (Number(data.v) || 0) < VERSION) {
    const bk = `${KEY}.sicherung-v${Number(data.v) || 0}`;
    try { if (!localStorage.getItem(bk)) localStorage.setItem(bk, raw); } catch { /* voll */ }
  }
  const s = migrate(data);
  if (!s.cars.owned.includes(s.cars.selected)) s.cars.selected = 'golf';
  // alter Rekord aus Etappe 1–3 übernehmen
  try {
    const old = Number(localStorage.getItem('autobahn.bestScore') || 0);
    if (old > s.best) s.best = old;
  } catch { /* privater Modus */ }
  return s;
}

let writeHook = null;
/** wird nach jedem erfolgreichen Speichern aufgerufen (Konto: Cloud-Sicherung vormerken) */
export const setWriteHook = (f) => { writeHook = f; };
export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { return false; /* voll oder privater Modus */ }
  if (writeHook) { try { writeHook(s); } catch { /* egal */ } }
  return true;
}

/** Runde eintragen: Rekord und Top-10-Liste. Credits sind schon während der Runde gutgeschrieben (career.js),
 *  Punkte und Credits bleiben getrennt. */
export function recordRun(s, score, meters, mode = 'klassisch', credits = 0) {
  const coins = credits;
  // klassisch: Rekord und Runden wie bisher; andere Modi haben eigene Rekorde
  const rec = mode === 'klassisch' ? s : s.modes[mode];
  const record = score > rec.best;
  if (record) rec.best = score;
  if (rec !== s) rec.bestMeters = Math.max(rec.bestMeters || 0, Math.round(meters));
  rec.runs.push({ score: Math.round(score), km: Math.round(meters / 100) / 10, date: Date.now() });
  rec.runs.sort((a, b) => b.score - a.score);
  rec.runs = rec.runs.slice(0, 10);
  writeSave(s);
  return { coins, record, best: rec.best, bestMeters: rec.bestMeters || 0 };
}

/** Rekord des gewählten Modus (für die Anzeige) */
export const bestOf = (s, mode = s.mode) => (mode === 'geister' ? s.modes.geister.best : s.best);

/** Optik eines Autos (legt die Standard-Optik an, falls noch keine da ist) */
export function customFor(s, carKey, paintKey) {
  if (!s.custom[carKey]) s.custom[carKey] = defaultCustom(paintKey);
  const c = s.custom[carKey];
  for (const [k, v] of Object.entries(defaultCustom(paintKey))) if (!c[k]) c[k] = v;
  return normalizeOptik(c, paintKey);
}

/** nur die gewählten Schlüssel: { paint, rims, tint, glow } */
export const selOf = (c) => ({ paint: c.paint.sel, rims: c.rims.sel, tint: c.tint.sel, glow: c.glow.sel, ug: c.ug ? { ...c.ug } : null, fx: c.fx || null, rimFx: Number.isInteger(c.rimFx) ? c.rimFx : null, boost: Number.isInteger(c.boost) ? c.boost : null, stickers: c.stickers || [], horn: c.horn || 'std', kit: c.kit && Array.isArray(c.kit.on) ? { on: [...c.kit.on] } : null });

/** gesicherten Spielstand übernehmen (Admin): prüft und ersetzt alles außer der PIN */
export function importData(s, d) {
  const m = migrate(d);
  const pin = s.admin;
  const pid = s.profile && s.profile.pid;
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, m, { admin: pin });
  if (pid && !(d && d.profile && d.profile.pid)) s.profile.pid = pid;
  if (!s.cars.owned.includes(s.cars.selected)) s.cars.selected = 'golf';
  writeSave(s);
}
