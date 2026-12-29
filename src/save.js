// Spielstand im Browser-Speicher: Rekord, Credits (Feld coins), beste Runden, Einstellungen, Karriere.
// Ein einziger JSON-Eintrag mit Versionsnummer; ein Schreibvorgang ist immer ganz oder gar nicht.

import { randomPlate } from './plates.js?v=20261229192337';
import { normalizePlate } from './platecore.js?v=20261229192337';
import { defaultCustom, normalizeOptik } from './custom.js?v=20261229192337';
import { cleanPrefs, cleanKlang, cleanSprache } from './prefs.js?v=20261229192337';
import { t } from './i18n.js?v=20261229192337';

const KEY = 'autobahn.save';
export const SAVE_KEY = KEY;
// 2: Kennzeichen, Autos, Optik je Auto · 3: Credits-Karriere (Kilometer, Sonderaufgaben, Wunschauto) · 4: Tuning je Auto
// 5: Rekorde je Regelversion, fremde Unterfelder bleiben erhalten
const VERSION = 5;
/** Regelversion der Wertung je Modus. Wird sie erhöht, beginnen Rekord und beste Runden neu; die alten Werte bleiben
 *  unter save.rekordeAlt['<modus>|r<version>'] lesbar, und Freischaltungen nutzen immer den besten Wert aller Zeiten. */
export const REGELN = { klassisch: 2, geister: 2 };
const MAX_BUCHUNGEN = 4000; // offene Münzbuchungen (coins.js fasst gleichartige zusammen; Grenze nur gegen beschädigte Stände)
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
    runs: [],                                   // beste Runden: { score, km, date, r: Regelversion }
    regeln: { ...REGELN },                      // Regelversion, zu der best/runs (und modes) gehören
    rekordeAlt: {},                             // Bestwerte früherer Regelversionen: '<modus>|r1' -> { regel, best, bestMeters, runs, bis }
    rekordJeRegel: {},                          // bester Wert der laufenden Regelversion (falls eine ältere Spielversion dazwischenfunkt)
    settings: { sound: 80, music: 60, vibration: true, klang: cleanKlang() },
    plate: randomPlate(),
    cars: { owned: ['golf'], selected: 'golf', favs: [] },
    custom: {},                                 // je Auto: { paint, rims, tint, glow } mit owned und sel
    nitro: NITRO_GIFT,                          // Nitro-Kanister
    stats: freshStats(),                        // Statistik fürs Profil
    carRuns: {},                                // Runden je Auto (Lieblingsauto)
    missions: { day: '', daily: [], week: '', weekly: [] },
    daily: { last: '', streak: 0, best: 0 },    // Tagesbelohnung mit Serie
    profile: { pid: uuid(), name: '', avatar: '' },
    online: { best: 0, week: '', weekBest: 0, plate: '', r: REGELN.klassisch },   // was schon gemeldet ist (r: Regelversion)
    mode: 'klassisch',                          // zuletzt gewählter Spielmodus
    modes: { geister: freshMode() },            // eigene Rekorde je weiterem Modus (klassisch: best, runs, stats wie bisher)
    career: null,                               // Karriere (career.js legt sie an und bringt sie auf Stand)
    cosmetics: { banner: 'asphalt', frame: 'schlicht', gifts: [] },   // Banner/Profilrahmen (gifts: nur per Geschenkcode)
    tuning: {},                                 // je Auto: Motor, Federung, Handling, Nitro (gekauft/eingebaut), eigenes Kennzeichen
  };
}

/** ISO-Woche (Montag bis Sonntag) eines Datums, z. B. 2026-W52 */
export function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const w = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(w).padStart(2, '0')}`;
}
const objekt = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const woerter = (x) => [...new Set((Array.isArray(x) ? x : []).filter((k) => typeof k === 'string'))];
const klon = (x) => JSON.parse(JSON.stringify(x));
/** Unterfelder, die diese Version nicht kennt (z. B. von einer neueren geschrieben), unverändert mitnehmen */
function mitFremden(neu, alt, bekannt = []) {
  if (objekt(alt)) for (const k of Object.keys(alt)) if (!(k in neu) && !bekannt.includes(k) && k !== '__proto__' && alt[k] !== undefined) neu[k] = alt[k];
  return neu;
}
/** Ist das ein Spielstand? {} und Fremdes sind keiner und ersetzen nie vorhandene Daten */
export const istStand = (d) => objekt(d) && ['cars', 'stats', 'profile', 'career', 'coins', 'best', 'runs'].some((k) => k in d);

/** Rekorde eines weiteren Spielmodus; vorbereitet für eigene Bestenlisten, Aufgaben und Statistik */
function freshMode() { return { best: 0, bestMeters: 0, runs: [] }; }
/** gespeicherte Fahrten: nur mit echten Zahlen (ein importierter Spielstand kann alles enthalten) */
const fahrten = (l) => (Array.isArray(l) ? l.filter((r) => r && Number.isFinite(r.score)).slice(0, 10).map((r) => (Number.isFinite(r.km) ? r : { ...r, km: 0 })) : []);
function migrateMode(m) {
  const f = freshMode();
  if (!m || typeof m !== 'object') return f;
  return mitFremden({
    best: Number(m.best) || 0,
    bestMeters: Number(m.bestMeters) || 0,
    runs: fahrten(m.runs),
  }, m);
}

// alte (deutsche) und neue (weltweite) Kennzeichen; alte werden ohne Datenverlust umgewandelt (platecore.js migratePlate)
export const validPlate = (p) => !!p && typeof p === 'object' && ((typeof p.iso === 'string' && p.f && typeof p.f === 'object') || (typeof p.code === 'string' && typeof p.letters === 'string' && typeof p.number === 'string'));

/** Optik je Auto: nur Objekte übernehmen, ein unbrauchbarer Eintrag bekommt die Standard-Optik (customFor) statt den Start zu stoppen */
const optikVon = (c) => (objekt(c) ? Object.fromEntries(Object.entries(c).filter(([, o]) => objekt(o))
  .map(([k, o]) => [k, Object.fromEntries(Object.entries(o).filter(([f, v]) => !['paint', 'rims', 'tint', 'glow'].includes(f) || objekt(v)))])) : {});
/** Battle Pass: Zahlen und Listen, mit denen gerechnet wird, müssen welche sein */
function passVon(p) {
  const zahlen = (x) => (Array.isArray(x) ? x.filter(Number.isInteger) : []);
  const o = { ...p, xp: Number.isFinite(p.xp) ? p.xp : 0, bonus: Number.isFinite(p.bonus) ? p.bonus : 0,
    claimed: { ...(objekt(p.claimed) ? p.claimed : {}), f: zahlen(p.claimed?.f), p: zahlen(p.claimed?.p) }, titles: woerter(p.titles), soon: woerter(p.soon) };
  if (objekt(p.missions)) { o.missions = { ...p.missions }; for (const k of ['daily', 'weekly']) if (Array.isArray(p.missions[k])) o.missions[k] = p.missions[k].filter(objekt); }
  return o;
}

function migrate(d) {
  const f = fresh();
  if (!istStand(d)) return f;
  const s = {
    v: Math.max(VERSION, Number(d.v) || 0),   // ein Stand aus einer neueren Version behält seine Nummer
    best: Number(d.best) || 0,
    coins: Math.max(0, Math.floor(Number(d.coins) || 0)),
    runs: fahrten(d.runs),
    settings: mitFremden({
      sound: Number.isFinite(d.settings?.sound) ? Math.max(0, Math.min(100, d.settings.sound)) : f.settings.sound,
      music: Number.isFinite(d.settings?.music) ? Math.max(0, Math.min(100, d.settings.music)) : f.settings.music,
      vibration: typeof d.settings?.vibration === 'boolean' ? d.settings.vibration : f.settings.vibration,
      ...cleanPrefs(d.settings || {}),        // Grafik, Bewegung, Kamera, HUD-Seite, Sprache (prefs.js)
    }, d.settings, ['sprache']),
    plate: validPlate(d.plate) ? normalizePlate(d.plate) : f.plate,
    cars: mitFremden({
      owned: woerter(d.cars?.owned).includes('golf') ? woerter(d.cars.owned) : ['golf', ...woerter(d.cars?.owned)],   // Golf ergänzen, nie den Besitz ersetzen
      fremd: woerter(d.cars?.fremd),          // im Besitz, aber dieser Spielversion unbekannt (career.js initCareer)
      selected: typeof d.cars?.selected === 'string' ? d.cars.selected : 'golf',
      favs: woerter(d.cars?.favs),            // Favoriten (Garage: vorne)
    }, d.cars),
    custom: optikVon(d.custom),
    tuning: d.tuning && typeof d.tuning === 'object' ? d.tuning : {},
    nitro: Number.isFinite(d.nitro) ? Math.max(0, Math.min(999, Math.floor(d.nitro))) : NITRO_GIFT,
    stats: mitFremden(Object.fromEntries(STAT_KEYS.map((k) => [k, Number.isFinite(d.stats?.[k]) ? d.stats[k] : 0])), d.stats),
    carRuns: d.carRuns && typeof d.carRuns === 'object' ? d.carRuns : {},
    missions: d.missions && Array.isArray(d.missions.daily) && Array.isArray(d.missions.weekly) ? { ...d.missions, daily: d.missions.daily.filter(objekt), weekly: d.missions.weekly.filter(objekt) } : f.missions,
    daily: d.daily && typeof d.daily.last === 'string' ? mitFremden({ last: d.daily.last, streak: Math.max(0, d.daily.streak | 0), best: Math.max(0, d.daily.best | 0) }, d.daily) : f.daily,
    // Geschenkcodes: verbuchte Transaktionen (nie doppelt) und noch nicht enthüllte Lieferungen
    gifts: mitFremden({
      applied: woerter(d.gifts?.applied).slice(-2000),
      pending: Array.isArray(d.gifts?.pending) ? d.gifts.pending.filter((x) => x && typeof x.tx === 'string') : [],
    }, d.gifts),
    // blockierte Spieler (nur auf diesem Gerät): Fahrer-ID und Name zum Anzeigen
    blocked: Array.isArray(d.blocked) ? d.blocked.filter((b) => b && /^[1-9][0-9]{7}$/.test(b.driver)).map((b) => ({ driver: b.driver, name: String(b.name || '').slice(0, 24) })).slice(0, 500) : [],
    // Diamanten-Shop: IDs der schon übernommenen Server-Gutschriften (Münzen, Pass-Stufen) – jede genau einmal;
    // belege: { id: [Art, Saison, Menge] }, offen: Vorgänge ohne Antwort (shop.js)
    shop: mitFremden({ applied: woerter(d.shop?.applied).slice(-5000) }, d.shop),
    // Münzen auf dem Server (coins.js): offene Buchungen und zuletzt bestätigter Server-Stand
    coinQ: Array.isArray(d.coinQ) ? d.coinQ.filter((o) => o && typeof o.op === 'string' && typeof o.k === 'string' && Number.isFinite(o.n) && o.n >= 0).slice(-MAX_BUCHUNGEN) : [],
    coinSv: d.coinSv && Number.isFinite(d.coinSv.bal) ? mitFremden({ bal: Math.max(0, Math.floor(d.coinSv.bal)), at: Number(d.coinSv.at) || 0 }, d.coinSv) : null,
    // Münzen einer Fahrt, die noch läuft (oder beim Beenden der App lief): wird genau einmal gebucht (coins.js)
    fahrtOffen: objekt(d.fahrtOffen) && typeof d.fahrtOffen.op === 'string' && d.fahrtOffen.n > 0 ? d.fahrtOffen : undefined,
    // Werbung: Gratis-Belohnungen (Video) je Kalendertag – nur der Zähler
    ads: d.ads && typeof d.ads.day === 'string' ? mitFremden({ day: d.ads.day.slice(0, 10), ...Object.fromEntries(['free', 'xp', 'wheel', 'trial'].map((k) => [k, Math.max(0, Math.min(99, d.ads[k] | 0))])) }, d.ads) : { day: '', free: 0, xp: 0, wheel: 0, trial: 0 },
    profile: mitFremden({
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
    }, d.profile, ['token', 'driverId', 'createdAt', 'statsFrom']),
    online: objekt(d.online) ? mitFremden({ best: d.online.best || 0, week: d.online.week || '', weekBest: d.online.weekBest || 0, plate: d.online.plate || '', r: Number(d.online.r) || 1 }, d.online) : f.online,
    admin: d.admin && typeof d.admin.pin === 'string' ? { pin: d.admin.pin } : {},
    mode: d.mode === 'geister' || d.mode === 'zeit' ? d.mode : 'klassisch',
    timeTrial: d.timeTrial && typeof d.timeTrial === 'object' && !Array.isArray(d.timeTrial) ? d.timeTrial : undefined,   // Bestzeiten je Strecken-/Regelversion
    modes: mitFremden({ geister: migrateMode(d.modes?.geister) }, d.modes),
    regeln: objekt(d.regeln) ? { ...d.regeln } : {},
    rekordeAlt: objekt(d.rekordeAlt) ? Object.fromEntries(Object.entries(d.rekordeAlt).filter(([, a]) => objekt(a)).map(([k, a]) => [k, mitFremden({ ...migrateMode(a) }, a)])) : {},
    rekordJeRegel: objekt(d.rekordJeRegel) ? { ...d.rekordJeRegel } : {},
    wochen: objekt(d.wochen) ? Object.fromEntries(Object.entries(d.wochen).filter(([, w]) => objekt(w) && Number.isFinite(w.best) && typeof w.week === 'string')) : {},   // Wochenrekord je Modus { week, r, best, km }
    career: d.career && typeof d.career === 'object' ? d.career : null,
    // neuere Felder: unverändert übernehmen (sonst gehen Pass-Fortschritt, Kennzeichen-Rahmen und Showroom bei jedem Neustart verloren)
    pass: objekt(d.pass) ? passVon(d.pass) : undefined,
    plateFrame: typeof d.plateFrame === 'string' ? d.plateFrame : undefined,
    showroom: d.showroom && typeof d.showroom === 'object' && !Array.isArray(d.showroom) ? d.showroom : undefined,
    rivals: d.rivals && typeof d.rivals === 'object' && !Array.isArray(d.rivals) ? d.rivals : undefined,
    tutorial: d.tutorial && typeof d.tutorial === 'object' && !Array.isArray(d.tutorial) ? d.tutorial : undefined,
    world: typeof d.world === 'string' ? d.world : undefined,     // zuletzt gewählte Streckenwelt (worlds.js prüft die ID)
    cosmetics: mitFremden({
      banner: typeof d.cosmetics?.banner === 'string' ? d.cosmetics.banner : 'asphalt',
      frame: typeof d.cosmetics?.frame === 'string' ? d.cosmetics.frame : 'schlicht',
      gifts: woerter(d.cosmetics?.gifts).slice(-300),
      ...(typeof d.cosmetics?.title === 'string' && d.cosmetics.title ? { title: d.cosmetics.title.slice(0, 60) } : {}),   // Profiltitel (titles.js)
      ...(Array.isArray(d.cosmetics?.badges) ? { badges: woerter(d.cosmetics.badges).slice(0, 12) } : {}),               // Abzeichen im Profil
    }, d.cosmetics, ['title', 'badges']),
  };
  // unbekannte (z. B. von einer neueren Version geschriebene) Felder unverändert behalten
  mitFremden(s, d);
  regelWechsel(s);
  return s;
}

// ---------------------------------------------------------------- Rekorde je Regelversion
const punkteVon = (r) => Number(r && r.score) || 0;
/** zwei Listen bester Runden: jede Runde einmal, die zehn besten */
function topRunden(a, b = []) {
  const da = new Set(), out = [];
  for (const r of [...(a || []), ...(b || [])]) {
    if (!r || !Number.isFinite(r.score)) continue;
    const id = `${r.date || 0}|${r.score}`;
    if (!da.has(id)) { da.add(id); out.push(r); }
  }
  return out.sort((x, y) => y.score - x.score).slice(0, 10);
}
function archiviere(s, modus, regel, { best = 0, bestMeters = 0, runs = [] }) {
  if (!(best > 0) && !(bestMeters > 0) && !runs.length) return;
  const k = `${modus}|r${regel}`, a = s.rekordeAlt[k] || {};
  s.rekordeAlt[k] = { ...a, regel, best: Math.max(best, Number(a.best) || 0, ...runs.map(punkteVon)), bestMeters: Math.max(bestMeters, Number(a.bestMeters) || 0),
    runs: topRunden(a.runs, runs), bis: a.bis || Date.now() };
}
const buchVon = (s, modus) => (modus === 'klassisch' ? s : s.modes[modus]);
/** neue Regelversion: bisherige Bestwerte einmalig wegsichern, danach neu beginnen. Beliebig oft ausführbar. */
function regelWechsel(s) {
  for (const modus of Object.keys(REGELN)) {
    const soll = REGELN[modus], ist = Number(s.regeln[modus]) || 1, buch = buchVon(s, modus);
    if (ist > soll) continue;                                     // Stand aus einer neueren Version: nichts anfassen
    if (ist < soll) {
      archiviere(s, modus, ist, { best: buch.best, bestMeters: modus === 'klassisch' ? s.stats.bestMeters : buch.bestMeters, runs: buch.runs });
      buch.best = 0; buch.runs = [];
      if (modus !== 'klassisch') buch.bestMeters = 0;
    } else {
      // dazwischen mit einer älteren Spielversion gefahren: deren Runden gehören zu den alten Regeln
      const fremd = buch.runs.filter((r) => (r.r || 1) !== soll);
      if (fremd.length) {
        for (const regel of new Set(fremd.map((r) => r.r || 1))) archiviere(s, modus, regel, { runs: fremd.filter((r) => (r.r || 1) === regel) });
        buch.runs = buch.runs.filter((r) => r.r === soll);
        buch.best = Math.max(Number(s.rekordJeRegel[`${modus}|r${soll}`]) || 0, 0, ...buch.runs.map(punkteVon));
      }
    }
    s.regeln[modus] = soll;
  }
  // gemeldete Online-Werte gehören zur Regelversion: nie einen alten Rekord unter der neuen Regel melden
  if ((s.online.r || 1) < REGELN.klassisch) Object.assign(s.online, { best: 0, week: '', weekBest: 0, r: REGELN.klassisch });
}
/** Bestwerte früherer Regelversionen eines Modus (zum getrennten Anzeigen): [{ regel, best, bestMeters, runs, bis }], neueste zuerst */
export const alteRekorde = (s, modus = 'klassisch') => Object.entries(s.rekordeAlt || {})
  .filter(([k]) => k.startsWith(`${modus}|r`)).map(([, a]) => a).sort((a, b) => (b.regel || 0) - (a.regel || 0));
/** bester Wert über alle Regelversionen – daran hängen Banner, Rahmen, Erfolge und Freischaltungen */
export const bestAllerZeiten = (s, modus = 'klassisch') => Math.max(Number(bestOf(s, modus)) || 0, 0, ...alteRekorde(s, modus).map((a) => Number(a.best) || 0));

// ---------------------------------------------------------------- Laden, Sicherungen, Schreibschutz
const lies = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
let sperre = '';             // solange gesetzt, wird nichts geschrieben: 'unlesbar' | 'zugriff' | 'fenster'
let zuletzt = null;          // zuletzt gelesener oder geschriebener Text (erkennt ein zweites offenes Fenster)
let geladen = false;
let status = { ok: true, grund: '', kopie: null, quelle: null, at: 0 };

/** eigene Sicherungen einer Art, neueste zuerst: autobahn.save.<art>-<Zeit> */
function kopien(art) {
  const out = [], pre = `${KEY}.${art}-`;
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(pre) && /^\d+$/.test(k.slice(pre.length))) out.push(k); } } catch { /* kein Zugriff */ }
  return out.sort((a, b) => Number(b.slice(pre.length)) - Number(a.slice(pre.length)));
}
/** Text unter eigenem Schlüssel mit Zeitstempel ablegen und zurücklesen (gleicher Inhalt nur einmal). Schlüssel oder null */
function sichere(art, raw, behalten) {
  const da = kopien(art), gleich = da.find((k) => lies(k) === raw);
  if (gleich) return gleich;
  let t = Date.now();
  while (da.includes(`${KEY}.${art}-${t}`)) t++;
  const k = `${KEY}.${art}-${t}`;
  const ab = () => { try { localStorage.setItem(k, raw); return lies(k) === raw; } catch { return false; } };
  let ok = ab();
  // Speicher voll: die ältere Tagessicherung weicht, die neueste bleibt immer
  if (!ok) { const alt = kopien('auto').slice(1); if (alt.length) { try { alt.forEach((x) => localStorage.removeItem(x)); } catch { /* egal */ } ok = ab(); } }
  if (!ok) { try { localStorage.removeItem(k); } catch { /* egal */ } return null; }
  try { kopien(art).slice(behalten).forEach((x) => localStorage.removeItem(x)); } catch { /* egal */ }
  return k;
}
/** Stand vor einem Austausch sichern (Kontowechsel, Zusammenführen, Wiederherstellen) */
export const sichereStand = (s) => sichere('vorKonto', JSON.stringify(s), 4);

const ART_NAME = { auto: 'save.backup.daily', vorKonto: 'save.backup.beforeSync', sicherung: 'save.backup.beforeUpdate' };
/** wiederherstellbare Sicherungen für die Anzeige: [{ key, art, name, at, info: { name, km, runs, cars, coins } }], neueste zuerst */
export function sicherungen() {
  const keys = [...kopien('auto').map((k) => ['auto', k]), ...kopien('vorKonto').map((k) => ['vorKonto', k])];
  if (lies(`${KEY}.vorKonto`)) keys.push(['vorKonto', `${KEY}.vorKonto`]);
  for (let v = VERSION - 1; v >= 0; v--) if (lies(`${KEY}.sicherung-v${v}`)) keys.push(['sicherung', `${KEY}.sicherung-v${v}`]);
  const out = [];
  for (const [art, key] of keys) {
    let d = null;
    try { d = JSON.parse(lies(key)); } catch { d = null; }
    if (!istStand(d)) continue;
    const st = d.stats || {}, m = /-(\d{10,})$/.exec(key);
    out.push({ key, art, get name() { return t(ART_NAME[art]); }, at: m ? Number(m[1]) : Number(d.gespeichert) || 0,
      info: { name: d.profile?.name || '', km: Math.round((Number(d.career?.meters) || Number(st.meters) || 0) / 1000), runs: Number(st.runs) || 0, cars: (d.cars?.owned || []).length, coins: Math.max(0, Number(d.coins) || 0) } });
  }
  return out.sort((a, b) => b.at - a.at);
}
/** Ergebnis des Ladens. ok: false → grund 'unlesbar' (kopie = unveränderte Kopie, quelle/at = geladene Tagessicherung oder null),
 *  'zugriff' (Browser erlaubt keinen Speicher) oder 'fenster' (anderes Profil in einem zweiten Fenster). gesperrt: nichts wird gespeichert,
 *  bis stelleWiederHer() oder – nach ausdrücklicher Bestätigung – neuBeginnen() aufgerufen wird. */
export const ladeStatus = () => ({ ...status, gesperrt: !!sperre, sicherungen: status.ok ? [] : sicherungen() });
export const gesperrt = () => !!sperre;

export function loadSave() {
  let raw = null, data = null;
  sperre = ''; status = { ok: true, grund: '', kopie: null, quelle: null, at: 0 };
  try { raw = localStorage.getItem(KEY); } catch { sperre = 'zugriff'; status = { ...status, ok: false, grund: 'zugriff' }; }
  try { data = JSON.parse(raw || 'null'); } catch { data = null; }
  // Lesefehler: den unlesbaren Stand nie überschreiben, ohne dass eine geprüfte Kopie daneben liegt. Geladen wird dann die letzte
  // Tagessicherung; gibt es keine, bleibt der Speicher gesperrt, bis der Spieler entscheidet (oder das Konto den Stand liefert)
  if (raw && !istStand(data)) {
    const leer = ['null', '{}', '[]', '""'].includes(raw.trim());
    data = null;
    const kopie = leer ? KEY : sichere('lesefehler', raw, 6);
    let quelle = null;
    for (const k of kopien('auto')) { try { const d = JSON.parse(lies(k)); if (istStand(d)) { data = d; quelle = k; break; } } catch { /* nächste */ } }
    if (!leer || quelle) status = { ok: false, grund: 'unlesbar', kopie: leer ? null : kopie, quelle, at: quelle ? Number(quelle.split('-').pop()) : 0 };
    if (!leer && (!kopie || !quelle)) sperre = 'unlesbar';
    if (data) data.wiederhergestellt = Date.now();               // mit Konto: erst mit der Cloud zusammenführen, nie darüber schreiben
    console.warn('Spielstand nicht lesbar', JSON.stringify({ kopie: status.kopie, quelle }));
  } else if (raw && data) {
    // vor dem Umstellen auf ein neues Format: den alten Spielstand unverändert daneben sichern (einmalig)
    if ((Number(data.v) || 0) < VERSION) {
      const bk = `${KEY}.sicherung-v${Number(data.v) || 0}`;
      try { if (!localStorage.getItem(bk)) localStorage.setItem(bk, raw); } catch { /* voll */ }
    }
    // Tagessicherung: höchstens eine je 20 Stunden, zwei bleiben liegen
    const letzte = kopien('auto')[0];
    if (!letzte || Date.now() - Number(letzte.split('-').pop()) > 20 * 3600000) sichere('auto', raw, 2);
  }
  zuletzt = raw; geladen = true;
  const s = migrate(data);
  if (!s.cars.owned.includes(s.cars.selected)) s.cars.selected = 'golf';
  // alter Rekord aus Etappe 1–3: gehört zu den ersten Regeln
  const old = Number(lies('autobahn.bestScore') || 0);
  if (old > bestAllerZeiten(s)) archiviere(s, 'klassisch', 1, { best: old });
  return s;
}

/** Sicherung laden (Schlüssel aus sicherungen()). Der jetzige Stand wird vorher gesichert. Danach die Seite neu laden. */
export function stelleWiederHer(s, key) {
  if (!sicherungen().some((x) => x.key === key)) return false;
  let d = null;
  try { d = JSON.parse(lies(key)); } catch { return false; }
  if (!sperre && !sichereStand(s)) return false;
  behalteSprache(d, s);
  d.wiederhergestellt = Date.now();
  return importData(s, d);
}
/** Nur nach ausdrücklicher Bestätigung: ohne den unlesbaren Stand neu beginnen (die Kopie bleibt liegen) */
export function neuBeginnen(s) {
  const raw = lies(KEY);
  if (status.grund === 'unlesbar' && raw && !sichere('lesefehler', raw, 6)) return false;
  sperre = ''; status = { ok: true, grund: '', kopie: null, quelle: null, at: 0 };
  zuletzt = raw;
  return writeSave(s);
}

/** Stand ablegen. Ist der Speicher voll, weichen ältere eigene Sicherungen dem Fortschritt, die neueste Tagessicherung zuletzt.
 *  Kopien unlesbarer Stände und die Sicherung vor dem letzten Update bleiben immer. Hilft es nicht, kommt alles zurück. */
function lege(raw) {
  try { localStorage.setItem(KEY, raw); return true; } catch (e) { if (!/quota/i.test(`${e && e.name} ${e && e.message}`)) return false; }
  const alteFormate = Array.from({ length: VERSION }, (_, v) => `${KEY}.sicherung-v${v}`).filter((k) => lies(k) !== null).slice(0, -1);
  const weg = [];
  for (const k of [...kopien('auto').slice(1), ...kopien('vorKonto').slice(1).reverse(), ...alteFormate, ...kopien('vorKonto').slice(0, 1), ...kopien('auto').slice(0, 1)]) {
    try { weg.push([k, lies(k)]); localStorage.removeItem(k); localStorage.setItem(KEY, raw); return true; } catch { /* reicht noch nicht */ }
  }
  for (const [k, t] of weg.reverse()) { try { localStorage.setItem(k, t); } catch { /* kein Platz mehr */ } }
  return false;
}

let writeHook = null;
/** wird nach jedem erfolgreichen Speichern aufgerufen (Konto: Cloud-Sicherung vormerken) */
export const setWriteHook = (f) => { writeHook = f; };
let fehlerHook = null;
/** wird aufgerufen, wenn der Stand nicht gespeichert werden konnte (Speicher voll oder gesperrt) */
export const setFehlerHook = (f) => { fehlerHook = f; };
const fehlschlag = () => { if (fehlerHook) { try { fehlerHook(); } catch { /* egal */ } } return false; };
export function writeSave(s) {
  if (sperre) return false;
  try {
    const jetzt = localStorage.getItem(KEY);
    if (geladen && jetzt !== null && jetzt !== zuletzt && !zweitesFenster(s, jetzt)) return false;
    s.gespeichert = Date.now();
    const raw = JSON.stringify(s);
    if (!lege(raw)) return fehlschlag();
    zuletzt = raw;
  } catch { return fehlschlag(); /* voll oder privater Modus */ }
  if (writeHook) { try { writeHook(s); } catch { /* egal */ } }
  return true;
}
/** Ein zweites offenes Fenster hat inzwischen gespeichert: dessen Käufe und Fortschritt übernehmen statt überschreiben */
function zweitesFenster(s, raw) {
  let d = null, basis = null;
  try { d = JSON.parse(raw); } catch { d = null; }
  try { basis = JSON.parse(zuletzt || 'null'); } catch { basis = null; }
  if (!istStand(d)) return !!sichere('lesefehler', raw, 6);
  const andere = migrate(d);
  if (basis && andere.profile.pid !== s.profile.pid) {             // dort wurde ein anderes Profil geladen (Konto): dieses Fenster schreibt nicht mehr
    sperre = 'fenster'; status = { ok: false, grund: 'fenster', kopie: null, quelle: null, at: 0 };
    return false;
  }
  inStand(s, vereinige(s, andere, { basis: istStand(basis) ? migrate(basis) : null }));
  return true;
}
/** Inhalt ersetzen, ohne die Objekte auszutauschen, auf die andere Module schon zeigen */
function inStand(z, q) {
  for (const k of Object.keys(z)) if (!(k in q)) delete z[k];
  for (const k of Object.keys(q)) {
    const a = z[k], b = q[k];
    if (Array.isArray(a) && Array.isArray(b)) a.splice(0, a.length, ...b);
    else if (objekt(a) && objekt(b)) inStand(a, b);
    else z[k] = b;
  }
}

// ---------------------------------------------------------------- Zwei Stände zusammenführen (Konto auf zwei Geräten, zwei Fenster)
const zahl = (x) => (Number.isFinite(x) ? x : 0);
const menge = (a, b) => [...new Set([...(Array.isArray(a) ? a : []), ...(Array.isArray(b) ? b : [])])];
/** es gilt a; was nur b hat, kommt dazu */
function ergaenze(a, b) {
  if (!objekt(a) || !objekt(b)) return a === undefined ? b : a;
  const o = { ...a };
  for (const k of Object.keys(b)) if (k !== '__proto__') o[k] = k in a ? ergaenze(a[k], b[k]) : b[k];
  return o;
}
/** höherer Wert je Feld, „erledigt“ gewinnt, sonst a */
function hoechst(a, b) {
  if (a === undefined || a === null) return b === undefined ? a : b;
  if (objekt(a) && objekt(b)) { const o = { ...a }; for (const k of Object.keys(b)) if (k !== '__proto__') o[k] = hoechst(a[k], b[k]); return o; }
  if (typeof a === 'number' && typeof b === 'number') return Math.max(a, b);
  if (typeof a === 'boolean' && typeof b === 'boolean') return a || b;
  return a;
}
/** Zähler: höherer Wert; mit gemeinsamem Ausgangsstand z (zweites Fenster) genau: beide Zuwächse */
const zaehler = (a, b, z) => (z === undefined ? Math.max(zahl(a), zahl(b)) : Math.max(0, zahl(a) + zahl(b) - zahl(z)));
function zaehlerObjekt(a = {}, b = {}, z = null) {
  const o = hoechst(a, b);
  if (z) for (const k of Object.keys(o)) if (typeof o[k] === 'number' && !/^(best|top)/.test(k)) o[k] = Math.max(o[k], zaehler(a[k], b[k], zahl(z[k])));
  return o;
}
/** Datums- und Wochenschlüssel vergleichen ('2026-12-22', '2026-W52', '2026-3-5') */
function spaeter(a, b) {
  const x = String(a || '').match(/\d+/g) || [], y = String(b || '').match(/\d+/g) || [];
  for (let i = 0; i < 3; i++) { const d = (Number(x[i]) || 0) - (Number(y[i]) || 0); if (d) return d; }
  return 0;
}
/** gleiche Aufgaben: höherer Fortschritt, erledigt und abgeholt gewinnen. Andere Auswahl: die weiter fortgeschrittene Liste */
function aufgabenListe(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b)) return Array.isArray(a) ? a : b;
  const id = (t) => `${t.id}|${t.m || ''}|${t.goal || ''}`;
  const weit = (l) => l.reduce((n, t) => n + (t.done ? 2 : t.prog > 0 ? 1 : 0), 0);
  const [v, h] = b.some((t) => !a.some((x) => id(x) === id(t))) && weit(b) > weit(a) ? [b, a] : [a, b];
  return v.map((t) => { const g = h.find((x) => id(x) === id(t)); return g ? hoechst(t, g) : t; });
}
function zeitraum(a, b, tag, liste) {
  const d = spaeter(a[tag], b[tag]);
  return d > 0 ? a[liste] : d < 0 ? b[liste] : aufgabenListe(a[liste], b[liste]);
}
const saisonVon = (p) => String((p && p.key) || '').split('@');
/** Battle Pass und die dazugehörigen Gutschriften. Gekaufte Stufen (shop.belege) zählen genau einmal, auch wenn nur ein Stand sie schon hat */
function passUndShop(A, B, basis) {
  const a = A.pass, b = B.pass, sa = objekt(A.shop) ? A.shop : {}, sb = objekt(B.shop) ? B.shop : {};
  const shop = ergaenze(sa, sb);
  shop.applied = menge(sa.applied, sb.applied);
  if (sa.belege || sb.belege) shop.belege = { ...(sb.belege || {}), ...(sa.belege || {}) };
  if (!objekt(a) || !objekt(b)) return { pass: klon(a || b || null) || undefined, shop };
  const [ia, ta] = saisonVon(a), [ib, tb] = saisonVon(b);
  let p;
  if (ia && ib && ia !== ib) p = klon(Number(tb) > Number(ta) ? b : a);                    // verschiedene Saisons: die spätere gilt
  else {
    p = klon(ergaenze(a, b));
    const saison = ia || ib;
    const gekauft = (s) => Object.entries(s.belege || {}).reduce((n, [, g]) => n + (g && g[0] === 'pass_xp' && g[1] === saison ? zahl(g[2]) : 0), 0);
    const xa = zahl(a.xp) - gekauft(sa), xb = zahl(b.xp) - gekauft(sb);
    const z = basis && objekt(basis.pass) && saisonVon(basis.pass)[0] === saison ? zahl(basis.pass.xp) - gekauft(basis.shop || {}) : undefined;
    p.xp = zaehler(xa, xb, z) + gekauft(shop);
    // ältere Gutschriften ohne Beleg: nur die des Stands behalten, dessen XP gelten (Münzen und Premium prüft der Server je Beleg)
    const vorn = new Set(xa >= xb ? sa.applied : sb.applied), beide = new Set((sa.applied || []).filter((x) => (sb.applied || []).includes(x)));
    if (z === undefined) shop.applied = shop.applied.filter((x) => beide.has(x) || vorn.has(x) || (shop.belege && shop.belege[x]));
    p.claimed = { f: menge(a.claimed?.f, b.claimed?.f), p: menge(a.claimed?.p, b.claimed?.p) };
    p.bonus = Math.max(zahl(a.bonus), zahl(b.bonus));
    for (const f of ['boosts', 'active']) p[f] = basis && objekt(basis.pass) ? zaehlerDiff(a[f], b[f], basis.pass[f]) : hoechst(a[f] || {}, b[f] || {});
    const ma = objekt(a.missions) ? a.missions : null, mb = objekt(b.missions) ? b.missions : null;
    if (ma && mb) {
      const d = spaeter(ma.day, mb.day), w = spaeter(ma.week, mb.week);
      p.missions = { ...ergaenze(ma, mb), day: d < 0 ? mb.day : ma.day, daily: zeitraum(ma, mb, 'day', 'daily'), swapped: d > 0 ? ma.swapped : d < 0 ? mb.swapped : !!(ma.swapped || mb.swapped),
        week: w < 0 ? mb.week : ma.week, weekly: zeitraum(ma, mb, 'week', 'weekly'), days: w > 0 ? ma.days : w < 0 ? mb.days : menge(ma.days, mb.days) };
    }
  }
  const prem = [a.premium, b.premium].filter(Boolean);
  p.premium = prem.find((x) => x === saisonVon(p)[0]) || prem[0] || null;                  // bezahlt bleibt bezahlt
  p.titles = menge(a.titles, b.titles); p.soon = menge(a.soon, b.soon);
  return { pass: p, shop };
}
function zaehlerDiff(a = {}, b = {}, z = {}) { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = zaehler(a[k], b[k], zahl(z && z[k])); return o; }
const offen = (s) => (s.coinQ || []).reduce((n, o) => n + (o.k === 'spend' || o.k === 'admin_zero' ? -1 : 1) * zahl(o.n), 0) + zahl(s.fahrtOffen && s.fahrtOffen.n);

/** Sprache aus zwei Ständen: eine bewusste Wahl geht vor, sonst gilt die des Geräts, an dem gerade gespielt wird. null: keiner hat eine */
function spracheAus(geraet, anderer) {
  const x = cleanSprache(geraet && geraet.settings && geraet.settings.sprache), y = cleanSprache(anderer && anderer.settings && anderer.settings.sprache);
  return x && x.m === 'manuell' ? x : y && y.m === 'manuell' ? y : x || y;
}
/** Sprache des Geräts in einen Stand übernehmen, der es gleich ersetzt (Cloud auf einem frischen Gerät, Sicherung) */
export function behalteSprache(ziel, geraet) {
  const x = spracheAus(geraet, ziel);
  if (x) ziel.settings = { ...(objekt(ziel.settings) ? ziel.settings : {}), sprache: x };
  return ziel;
}

/**
 * Vereinigung zweier geprüfter Stände. a ist der maßgebliche (neuere) für Auswahl, Einstellungen und Namen.
 * Besitz wird vereinigt, Zähler und Rekorde nehmen den höheren Wert, nichts wird addiert oder doppelt gutgeschrieben.
 * Münzen kommen vom Server: letzter bestätigter Stand plus offene Buchungen (je ID einmal).
 * basis: gemeinsamer Ausgangsstand (zweites Fenster). fremd: b gehört zu einem anderen Fahrer (Gast vor der Anmeldung) – dessen
 * Buchungen, Münzen und Online-Daten bleiben außen vor. geraet: der Stand (a oder b) des Geräts, an dem gerade gespielt wird – seine Sprache gilt.
 */
export function vereinige(a, b, { basis = null, fremd = false, geraet = a } = {}) {
  const A = klon(a), B = klon(b), Z = basis ? klon(basis) : null, o = ergaenze(A, B);
  // Sprache bei zwei Fenstern: Wer seit dem gemeinsamen Ausgangsstand gewechselt hat, gilt (bei beiden dieses Fenster)
  const sa = cleanSprache(A.settings?.sprache), sb = cleanSprache(B.settings?.sprache), sz = Z && cleanSprache(Z.settings?.sprache);
  const sprache = Z ? (sa && JSON.stringify(sa) !== JSON.stringify(sz) ? sa : sb || sa) : geraet === b ? spracheAus(B, A) : spracheAus(A, B);
  if (objekt(o.settings)) { if (sprache) o.settings.sprache = sprache; else delete o.settings.sprache; }
  // Besitz
  o.cars = { ...ergaenze(A.cars, B.cars), owned: menge(A.cars.owned, B.cars.owned), fremd: menge(A.cars.fremd, B.cars.fremd), selected: A.cars.selected, favs: A.cars.favs };
  for (const k of Object.keys(o.custom || {})) {
    const x = A.custom?.[k], y = B.custom?.[k], c = o.custom[k];
    if (!objekt(x) || !objekt(y)) continue;
    for (const f of ['paint', 'rims', 'tint', 'glow', 'kit']) if (objekt(c[f])) c[f] = { ...c[f], owned: menge(x[f]?.owned, y[f]?.owned) };
    if (x.kitPlus || y.kitPlus) c.kitPlus = menge(x.kitPlus, y.kitPlus);      // neue Bodykit-Teile (bodykit.js)
    for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) if (/Unlock$/.test(f)) c[f] = !!(x[f] || y[f]);
  }
  for (const k of Object.keys(o.tuning || {})) {
    const x = A.tuning?.[k], y = B.tuning?.[k];
    if (!objekt(x) || !objekt(y)) continue;
    for (const f of Object.keys(o.tuning[k])) if (objekt(o.tuning[k][f]) && 'lvl' in o.tuning[k][f]) o.tuning[k][f] = { ...o.tuning[k][f], lvl: Math.max(zahl(x[f]?.lvl), zahl(y[f]?.lvl)) };
    o.tuning[k].plateBought = !!(x.plateBought || y.plateBought);
  }
  o.nitro = Math.min(999, zaehler(A.nitro, B.nitro, Z ? zahl(Z.nitro) : undefined));
  o.cosmetics = { ...ergaenze(A.cosmetics, B.cosmetics), gifts: menge(A.cosmetics.gifts, B.cosmetics.gifts) };
  o.gifts = { ...ergaenze(A.gifts, B.gifts), applied: menge(A.gifts.applied, B.gifts.applied) };
  const gezeigt = (p, s) => s.gifts.applied.includes(p.tx) && !s.gifts.pending.some((x) => x.tx === p.tx);       // dort schon enthüllt
  o.gifts.pending = [...A.gifts.pending.filter((p) => !gezeigt(p, B)), ...B.gifts.pending.filter((p) => !gezeigt(p, A) && !A.gifts.pending.some((x) => x.tx === p.tx))];
  Object.assign(o, passUndShop(A, B, Z));
  if (o.pass === undefined) delete o.pass;
  // Zähler
  o.stats = zaehlerObjekt(A.stats, B.stats, Z && Z.stats);
  o.carRuns = zaehlerObjekt(A.carRuns, B.carRuns, Z && Z.carRuns);
  if (objekt(A.career) && objekt(B.career)) {
    const z = Z && objekt(Z.career) ? Z.career : null;
    o.career = { ...zaehlerObjekt(A.career, B.career, z), carMeters: zaehlerObjekt(A.career.carMeters, B.career.carMeters, z && z.carMeters), events: zaehlerObjekt(A.career.events, B.career.events, z && z.events),
      specialDone: ergaenze(A.career.specialDone || {}, B.career.specialDone || {}), evSeen: menge(A.career.evSeen, B.career.evSeen), wish: A.career.wish ?? null };
  }
  if (objekt(A.mastery) && objekt(B.mastery)) o.mastery = hoechst(A.mastery, B.mastery);
  if (objekt(A.achv) && objekt(B.achv)) o.achv = { ...ergaenze(A.achv, B.achv), m: zaehlerObjekt(A.achv.m, B.achv.m, Z && Z.achv && Z.achv.m), worldM: zaehlerObjekt(A.achv.worldM, B.achv.worldM, Z && Z.achv && Z.achv.worldM), got: ergaenze(A.achv.got || {}, B.achv.got || {}) };
  // Rekorde: bester Wert, jede Runde einmal (nur innerhalb derselben Regelversion)
  for (const modus of Object.keys(REGELN)) {
    const x = buchVon(A, modus), y = buchVon(B, modus), z = buchVon(o, modus);
    const ra = zahl(A.regeln?.[modus]) || 1, rb = zahl(B.regeln?.[modus]) || 1;
    if (ra === rb) { z.best = Math.max(zahl(x.best), zahl(y.best)); z.runs = topRunden(x.runs, y.runs); if (modus !== 'klassisch') z.bestMeters = Math.max(zahl(x.bestMeters), zahl(y.bestMeters)); }
    else { const n = ra > rb ? x : y; z.best = n.best; z.runs = n.runs; if (modus !== 'klassisch') z.bestMeters = n.bestMeters; }
    o.regeln = { ...o.regeln, [modus]: Math.max(ra, rb) };
  }
  o.rekordeAlt = { ...B.rekordeAlt, ...A.rekordeAlt };
  for (const [k, r] of Object.entries(o.rekordeAlt)) {
    const x = A.rekordeAlt?.[k], y = B.rekordeAlt?.[k];
    if (x && y) o.rekordeAlt[k] = { ...r, best: Math.max(zahl(x.best), zahl(y.best)), bestMeters: Math.max(zahl(x.bestMeters), zahl(y.bestMeters)), runs: topRunden(x.runs, y.runs) };
  }
  o.rekordJeRegel = hoechst(A.rekordJeRegel || {}, B.rekordJeRegel || {});
  o.wochen = { ...(B.wochen || {}) };
  for (const [k, x] of Object.entries(A.wochen || {})) { const y = o.wochen[k], d = y ? spaeter(x.week, y.week) : 1; if (d > 0 || (d === 0 && zahl(x.best) >= zahl(y.best))) o.wochen[k] = x; }
  if (objekt(A.timeTrial) && objekt(B.timeTrial)) for (const k of Object.keys(o.timeTrial)) {
    const x = A.timeTrial[k], y = B.timeTrial[k];
    if (x && y) o.timeTrial[k] = { ...(zahl(y.time) && zahl(y.time) < zahl(x.time) ? y : x), runs: Math.max(zahl(x.runs), zahl(y.runs)) };
  }
  // Aufgaben, Serie, Rivalen
  const wx = spaeter(A.missions.week, B.missions.week), dx = spaeter(A.missions.day, B.missions.day);
  o.missions = { ...ergaenze(A.missions, B.missions), day: dx < 0 ? B.missions.day : A.missions.day, daily: zeitraum(A.missions, B.missions, 'day', 'daily'),
    week: wx < 0 ? B.missions.week : A.missions.week, weekly: zeitraum(A.missions, B.missions, 'week', 'weekly') };
  // Aufgaben des älteren Tages bzw. der älteren Woche: fertig, aber nicht abgeholt → missions.js reicht den Lohn beim nächsten Öffnen einmal nach.
  // Beleg und feste Buchungs-ID (je Fahrer) verhindern doppelte Zahlung; Aufgaben eines anderen Fahrers bleiben außen vor
  const gleicherFahrer = !fremd && A.profile?.pid === B.profile?.pid;
  if (fremd) o.missions.belege = { ...(objekt(A.missions.belege) ? A.missions.belege : {}) };
  const nichtAbgeholt = (kind, t, x) => { const m = x < 0 ? A.missions : x > 0 && gleicherFahrer ? B.missions : null, liste = m && zahl(m.set) >= 2 ? m[kind].filter((y) => y.done && !y.claimed) : [];
    return liste.length ? [{ kind, raum: m[t], liste }] : []; };
  const nachtrag = [...(Array.isArray(A.missions.nachtrag) ? A.missions.nachtrag : []), ...(gleicherFahrer && Array.isArray(B.missions.nachtrag) ? B.missions.nachtrag : []), ...nichtAbgeholt('daily', 'day', dx), ...nichtAbgeholt('weekly', 'week', wx)];
  if (nachtrag.length) o.missions.nachtrag = nachtrag; else delete o.missions.nachtrag;
  const ds = spaeter(A.daily.last, B.daily.last), dn = ds < 0 ? B.daily : A.daily;
  o.daily = { ...ergaenze(A.daily, B.daily), last: dn.last, streak: ds ? dn.streak : Math.max(zahl(A.daily.streak), zahl(B.daily.streak)), best: Math.max(zahl(A.daily.best), zahl(B.daily.best)) };
  if (objekt(A.rivals) && objekt(B.rivals)) {
    const x = A.rivals, y = B.rivals;
    o.rivals = { ...ergaenze(x, y), ruf: zaehler(x.ruf, y.ruf, Z ? zahl(Z.rivals && Z.rivals.ruf) : undefined), won: ergaenze(x.won || {}, y.won || {}), found: menge(x.found, y.found),
      task: x.task && y.task && x.task.id === y.task.id ? hoechst(x.task, y.task) : (y.task && y.task.id && !(x.task && x.task.id) ? y.task : x.task || y.task), rev: { ...(x.rev || {}) } };
    for (const [k, w] of Object.entries(y.rev || {})) if (spaeter(w, o.rivals.rev[k]) > 0) o.rivals.rev[k] = w;
  }
  if (objekt(A.tutorial) && objekt(B.tutorial)) o.tutorial = hoechst(A.tutorial, B.tutorial);
  o.ads = (() => { const d = spaeter(A.ads.day, B.ads.day); return d > 0 ? A.ads : d < 0 ? B.ads : hoechst(A.ads, B.ads); })();
  if (objekt(A.mail) && objekt(B.mail)) {
    const log = [...(A.mail.log || [])];
    for (const x of B.mail.log || []) if (!log.some((y) => y.tx === x.tx)) log.push(x);
    o.mail = { ...ergaenze(A.mail, B.mail), log: log.sort((x, y) => zahl(y.at) - zahl(x.at)).slice(0, 30) };
  }
  o.blocked = [...A.blocked, ...B.blocked.filter((x) => !A.blocked.some((y) => y.driver === x.driver))].slice(0, 500);
  // Profil und Münzen
  o.profile = { ...ergaenze(A.profile, B.profile), name: A.profile.name || B.profile.name, avatar: A.profile.avatar || B.profile.avatar, setup: A.profile.setup || B.profile.setup, plateChanges: Math.max(A.profile.plateChanges, B.profile.plateChanges) };
  delete o.wiederhergestellt;
  if (fremd || A.profile.pid !== B.profile.pid) {
    Object.assign(o, { profile: A.profile, plate: A.plate, online: A.online, coins: A.coins, coinQ: A.coinQ, coinSv: A.coinSv, unlockQ: A.unlockQ || [], blocked: A.blocked });
    if (A.fahrtOffen) o.fahrtOffen = A.fahrtOffen; else delete o.fahrtOffen;
    return o;
  }
  const da = new Set(), weg = new Set();
  if (Z) for (const x of Z.coinQ) if (!A.coinQ.some((y) => y.op === x.op) || !B.coinQ.some((y) => y.op === x.op)) weg.add(x.op);   // in einem Fenster schon bestätigt
  o.coinQ = [...A.coinQ, ...B.coinQ].filter((x) => !da.has(x.op) && !weg.has(x.op) && da.add(x.op)).sort((x, y) => zahl(x.at) - zahl(y.at));
  o.fahrtOffen = A.fahrtOffen || B.fahrtOffen;
  if (!o.fahrtOffen) delete o.fahrtOffen;
  o.coinSv = !B.coinSv || (A.coinSv && A.coinSv.at >= B.coinSv.at) ? A.coinSv : B.coinSv;
  o.coins = o.coinSv ? Math.max(0, o.coinSv.bal + offen(o)) : zaehler(A.coins, B.coins, Z ? Z.coins : undefined);
  const wo = A.online.week === B.online.week;
  o.online = { ...ergaenze(A.online, B.online), best: Math.max(zahl(A.online.best), zahl(B.online.best)), weekBest: wo ? Math.max(zahl(A.online.weekBest), zahl(B.online.weekBest)) : A.online.weekBest };
  return o;
}
/** Stand von außen (Cloud, Datei) auf das heutige Format bringen, ohne ihn zu übernehmen */
export const pruefeStand = (d) => migrate(d);

/** Runde eintragen: Rekord und Top-10-Liste. Credits sind schon während der Runde gutgeschrieben (career.js),
 *  Punkte und Credits bleiben getrennt. */
export function recordRun(s, score, meters, mode = 'klassisch', credits = 0) {
  const coins = credits;
  // klassisch: Rekord und Runden wie bisher; andere Modi haben eigene Rekorde
  const rec = mode === 'klassisch' ? s : s.modes[mode];
  const regel = REGELN[mode] || 1;
  s.regeln ||= { ...REGELN }; s.rekordeAlt ||= {}; s.rekordJeRegel ||= {};
  if ((s.regeln[mode] || regel) > regel) {       // Stand einer neueren Spielversion: diese Runde zählt nur für ihre eigene Regelversion
    archiviere(s, mode, regel, { best: score, bestMeters: Math.round(meters), runs: [{ score: Math.round(score), km: Math.round(meters / 100) / 10, date: Date.now(), r: regel }] });
    writeSave(s);
    return { coins, record: false, best: rec.best, bestMeters: rec.bestMeters || 0 };
  }
  const record = score > rec.best;
  if (record) rec.best = score;
  if (rec !== s) rec.bestMeters = Math.max(rec.bestMeters || 0, Math.round(meters));
  rec.runs.push({ score: Math.round(score), km: Math.round(meters / 100) / 10, date: Date.now(), r: regel });
  s.rekordJeRegel[`${mode}|r${regel}`] = Math.max(s.rekordJeRegel[`${mode}|r${regel}`] || 0, rec.best);
  // Wochenrekord: nur in dieser Woche und unter dieser Regel gefahren (Bestenliste, online.js)
  const w = weekKey(), alt = (s.wochen ||= {})[mode];
  if (!alt || alt.week !== w || alt.r !== regel || score > alt.best) s.wochen[mode] = { week: w, r: regel, best: Math.round(score), km: Math.round(meters / 100) / 10 };
  rec.runs.sort((a, b) => b.score - a.score);
  rec.runs = rec.runs.slice(0, 10);
  writeSave(s);
  return { coins, record, best: rec.best, bestMeters: rec.bestMeters || 0 };
}

/** Rekord des gewählten Modus unter den laufenden Regeln (für die Anzeige); frühere: alteRekorde(), bester überhaupt: bestAllerZeiten() */
export const bestOf = (s, mode = s.mode) => (mode === 'geister' ? s.modes?.geister?.best || 0 : s.best);

/** Optik eines Autos (legt die Standard-Optik an, falls noch keine da ist) */
export function customFor(s, carKey, paintKey) {
  if (!s.custom[carKey]) s.custom[carKey] = defaultCustom(paintKey);
  const c = s.custom[carKey];
  for (const [k, v] of Object.entries(defaultCustom(paintKey))) if (!c[k]) c[k] = v;
  return normalizeOptik(c, paintKey);
}

/** nur die gewählten Schlüssel: { paint, rims, tint, glow } */
export const selOf = (c) => ({ paint: c.paint.sel, rims: c.rims.sel, tint: c.tint.sel, glow: c.glow.sel, ug: c.ug ? { ...c.ug } : null, fx: c.fx || null, rimFx: Number.isInteger(c.rimFx) ? c.rimFx : null, boost: Number.isInteger(c.boost) ? c.boost : null, stickers: c.stickers || [], horn: c.horn || 'std', kit: c.kit && Array.isArray(c.kit.on) ? { on: [...c.kit.on], v: { ...c.kit.v }, m: { ...c.kit.m } } : null });

/** gesicherten Spielstand übernehmen (Admin, Konto, Sicherung): prüft und ersetzt alles außer der PIN.
 *  false: kein Spielstand oder nicht gespeichert (Speicher voll) – dann bleibt alles, wie es war */
export function importData(s, d) {
  if (!istStand(d)) return false;
  const m = migrate(d), vorher = klon(s), merk = [sperre, zuletzt, status];
  const pin = s.admin, pid = s.profile && s.profile.pid;
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, m, { admin: pin });
  if (pid && !(d.profile && d.profile.pid)) s.profile.pid = pid;
  if (!s.cars.owned.includes(s.cars.selected)) s.cars.selected = 'golf';
  sperre = ''; status = { ok: true, grund: '', kopie: null, quelle: null, at: 0 }; zuletzt = lies(KEY);   // bewusster Austausch, kein Zusammenführen
  if (writeSave(s)) return true;
  [sperre, zuletzt, status] = merk;
  for (const k of Object.keys(s)) delete s[k];
  Object.assign(s, vorher);
  return false;
}
