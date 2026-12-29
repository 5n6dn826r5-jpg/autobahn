// Tägliche und wöchentliche Aufgaben, Tagesbelohnung mit Serie und die Profil-Statistik.
// Aufgaben werden aus dem Datum gewürfelt: Wer dieselbe Könnensstufe hat, bekommt am selben Tag dieselben.
// Fortschritt wird am Ende jeder Runde verbucht (finishRun).

import { writeSave, weekKey } from './save.js?v=20261229090920';
import { earn } from './coins.js?v=20261229090920';
import { postLegen } from './mail.js?v=20261229090920';
import { t, datum, sprache } from './i18n.js?v=20261229090920';


// Drei Tagesaufgaben (Strecke, Manöver, Fahrt) und eine Wochenaufgabe zu 7.500 Münzen. Jede zahlt einmal pro Tag bzw. Woche (abholen).
// Fertiges, das beim Wechsel noch nicht abgeholt ist, wird einmal nachgereicht (Postfach). Verpasste Tage kosten nichts, beide Spielmodi zählen. Stufe 0 sind die festen Aufgaben für den Anfang. Ab Stufe 1 richten sich Ziele
// und Belohnung nach dem Können (weiteste Fahrt und gefahrene Kilometer – nie nach Käufen, Werbung oder Guthaben) und wechseln täglich.
// Ziel, Text und Belohnung stehen in der Aufgabe selbst: Eine begonnene Aufgabe ändert sich nicht mehr, auch nicht durch ein Update.
// id bleibt eine der drei bekannten Kennungen (Bild und ältere Spielversionen), m sagt, was gezählt wird; max: bester Wert einer Fahrt.
// TEXT ist nur der deutsche Text im Spielstand (Feld text, für ältere Spielversionen). Gezeigt wird immer textOf(): ZIEL in der gewählten Sprache.
const DE = new Intl.NumberFormat('de-DE');
const kmText = (g) => DE.format(g / 1000);
const TEXT = {
  meters: (g) => `Fahre insgesamt ${kmText(g)}\u00a0km`,
  near: (g) => `Schaffe ${g} knappe oder sehr knappe Manöver`,
  exits: (g) => `Passiere ${g} Ausfahrten`,
  woche: (g) => `Fahre in dieser Woche ${kmText(g)}\u00a0km`,
  lauf: (g) => `Fahre ${kmText(g)}\u00a0km in einer einzigen Fahrt`,
  geister: (g) => `Fahre ${kmText(g)}\u00a0km im Geisterfahrer-Modus`,
  haarscharf: (g) => `Fahre ${g}-mal haarscharf vorbei`,
  meister: (g) => `Erreiche ${g}-mal den Multiplikator ×5`,
  runden: (g, min) => `Schaffe ${g} Fahrten mit mindestens ${kmText(min)}\u00a0km`,
};
const ZIEL = {
  meters: (g) => t('tasks.goal.distance', { km: g / 1000 }),
  near: (g) => t('tasks.goal.closePasses', { count: g }),
  exits: (g) => t('tasks.goal.exits', { count: g }),
  woche: (g) => t('tasks.goal.distanceWeek', { km: g / 1000 }),
  lauf: (g) => t('tasks.goal.distanceOneRun', { km: g / 1000 }),
  geister: (g) => t('tasks.goal.distanceWrongWay', { km: g / 1000 }),
  haarscharf: (g) => t('tasks.goal.veryClosePasses', { count: g }),
  meister: (g) => t('tasks.goal.multiplier', { count: g }),
  runden: (g, min) => t('tasks.goal.runs', { count: g, km: min / 1000 }),
};
const DAILY = [
  { id: 'meters', goal: 7500, reward: 750 },
  { id: 'near', goal: 15, reward: 750 },
  { id: 'exits', m: 'runden', goal: 5, min: 500, reward: 750 },   // statt 5 Ausfahrten: die erste liegt bei rund 2 km, so weit kommen Anfänger im Startauto selten
];
const WEEKLY = [
  { id: 'meters', goal: 150000, reward: 7500, text: TEXT.woche },
];
// je Stufe drei Plätze; aus jedem Platz gilt täglich eine Aufgabe
const KOENNEN = [
  null,
  { reward: 1000, plaetze: [
    [{ id: 'meters', goal: 12000 }, { id: 'meters', m: 'lauf', max: true, goal: 4000 }],
    [{ id: 'near', goal: 30 }, { id: 'near', m: 'haarscharf', goal: 8 }, { id: 'near', m: 'meister', goal: 2 }],
    [{ id: 'exits', goal: 8 }, { id: 'exits', m: 'runden', goal: 3, min: 2500 }]] },
  { reward: 1250, plaetze: [
    [{ id: 'meters', goal: 18000 }, { id: 'meters', m: 'lauf', max: true, goal: 7000 }, { id: 'meters', m: 'geister', goal: 6000 }],
    [{ id: 'near', goal: 50 }, { id: 'near', m: 'haarscharf', goal: 15 }, { id: 'near', m: 'meister', goal: 4 }],
    [{ id: 'exits', goal: 12 }, { id: 'exits', m: 'runden', goal: 3, min: 5000 }]] },
  { reward: 1500, plaetze: [
    [{ id: 'meters', goal: 25000 }, { id: 'meters', m: 'lauf', max: true, goal: 12000 }, { id: 'meters', m: 'geister', goal: 10000 }],
    [{ id: 'near', goal: 75 }, { id: 'near', m: 'haarscharf', goal: 25 }, { id: 'near', m: 'meister', goal: 6 }],
    [{ id: 'exits', goal: 16 }, { id: 'exits', m: 'runden', goal: 3, min: 8000 }]] },
];
/** Könnensstufe 0–3 aus der weitesten Fahrt und den gefahrenen Kilometern */
export function koennen(save) {
  const best = Math.max((save.career && save.career.bestRunMeters) || 0, (save.stats && save.stats.bestMeters) || 0);
  const alle = Math.max((save.career && save.career.meters) || 0, (save.stats && save.stats.meters) || 0);
  return best >= 15000 && alle >= 750000 ? 3 : best >= 8000 && alle >= 250000 ? 2 : best >= 4000 && alle >= 50000 ? 1 : 0;
}
const tagNr = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 86400000); };
/** Tagesaufgaben eines Tages für eine Könnensstufe */
export function tagesliste(key, stufe) {
  const K = KOENNEN[stufe];
  if (!K) return DAILY;
  const n = tagNr(key);
  return K.plaetze.map((p, i) => ({ ...p[(n + i) % p.length], reward: K.reward }));   // versetzt, damit nicht alle Plätze zugleich wechseln
}
const SET = 2;   // Version der Aufgabenliste: ältere Listen werden ersetzt
export const REWARDS = { daily: DAILY.map((d) => ({ coins: d.reward })), weekly: WEEKLY.map((d) => ({ coins: d.reward })) };

// Tagesbelohnung: 7-Tage-Runde, danach von vorn mit Bonus (+10 % je volle Woche, höchstens +50 %)
export const DAILY_CYCLE = [
  { coins: 100 }, { coins: 150 }, { coins: 200 }, { coins: 250, nitro: 1 },
  { coins: 300 }, { coins: 400 }, { coins: 600, nitro: 3 },
];

// ---------- Datum ----------
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export { weekKey };
const yesterdayKey = () => { const d = new Date(); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)); };
/** Zeit bis Mitternacht bzw. bis Montag 0 Uhr als Text */
export function timeLeft(kind) {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (kind === 'week') end.setDate(end.getDate() + ((8 - end.getDay()) % 7));
  const h = Math.max(0, Math.floor((end - now) / 3600000));
  return restText(h);
}
/** Restzeit einer Aufgabe aus vollen Stunden */
export const restText = (h) => (h >= 48 ? t('tasks.left.days', { count: Math.floor(h / 24) }) : h >= 1 ? t('tasks.left.hours', { count: h }) : t('tasks.left.soon'));

const texten = (p) => (p.text || TEXT[p.m || p.id] || (() => 'Aufgabe'))(p.goal, p.min);
const fresh = (pool) => pool.map((p, tier) => ({ id: p.id, tier, goal: p.goal, prog: 0, done: false, claimed: false,
  reward: p.reward, text: texten(p), ...(p.m ? { m: p.m } : {}), ...(p.max ? { max: true } : {}), ...(p.min ? { min: p.min } : {}) }));
/** ältere Listen ohne eigene Angaben: Ziel, Text und Belohnung aus den festen Aufgaben eintragen (gleicher Inhalt wie bisher) */
function einfrieren(kind, liste) {
  let neu = false;
  for (const t of liste) {
    if (typeof t.text === 'string' && Number.isFinite(t.reward)) continue;
    const d = defOf(kind, t.id);
    if (!Number.isFinite(t.goal)) t.goal = d ? d.goal : 1;
    if (typeof t.text !== 'string') t.text = d ? texten({ ...d, m: t.m, goal: t.goal, min: t.min }) : 'Aufgabe';   // Text nach dem, was diese Aufgabe zählt
    if (!Number.isFinite(t.reward)) t.reward = d ? d.reward : (kind === 'weekly' ? WEEKLY : DAILY)[0].reward;
    neu = true;
  }
  return neu;
}

// ---------- Belege: jede Aufgabe zahlt je Tag bzw. Woche genau einmal (abgeholt oder nachgereicht) ----------
// save.missions.belege = { 'daily:2026-12-20:near': Zeit } überlebt eine verstellte Uhr und die Zusammenführung zweier Geräte
const BELEGE_MAX = 160;
const RAUM = { daily: 'day', weekly: 'week' };
const RAUM_FORM = { daily: /^\d{4}-\d{2}-\d{2}$/, weekly: /^\d{4}-W\d{2}$/ };
const belegeVon = (m) => (m.belege && typeof m.belege === 'object' && !Array.isArray(m.belege) ? m.belege : (m.belege = {}));
const belegVon = (kind, raum, t) => `${kind}:${raum}:${t.id}`;
/** feste Buchungs-ID (UUID-Form) aus Fahrer und Beleg: Holen zwei Geräte dieselbe Aufgabe, ist es für den Server dieselbe Buchung */
function festeId(text) {
  let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067); b = c ^ Math.imul(b ^ k, 2869860233); c = d ^ Math.imul(c ^ k, 951274213); d = a ^ Math.imul(d ^ k, 2716044179);
  }
  a = Math.imul(c ^ (a >>> 18), 597399067); b = Math.imul(d ^ (b >>> 22), 2869860233); c = Math.imul(a ^ (c >>> 17), 951274213); d = Math.imul(b ^ (d >>> 19), 2716044179);
  a ^= b ^ c ^ d; b ^= a; c ^= a; d ^= a;
  const h = [a, b, c, d].map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${'89ab'[parseInt(h[16], 16) & 3]}${h.slice(17, 20)}-${h.slice(20)}`;
}
/** fertige Aufgabe bezahlen; null = für diesen Tag bzw. diese Woche schon bezahlt */
function bezahle(save, kind, raum, t) {
  const b = belegeVon(save.missions), ref = belegVon(kind, raum, t), op = festeId(`${(save.profile && save.profile.pid) || ''}|${ref}`);
  const schon = !!b[ref] || (save.coinQ || []).some((o) => o.op === op || (o.k === 'mission' && o.ref === ref));
  t.claimed = true;
  b[ref] ||= Date.now();
  const alle = Object.keys(b);
  if (alle.length > BELEGE_MAX) for (const k of alle.sort((x, y) => b[x] - b[y]).slice(0, alle.length - BELEGE_MAX)) delete b[k];
  if (schon) return null;
  const r = rewardOf(kind, t), id = earn(save, 'mission', r.coins, ref), o = id && save.coinQ.find((x) => x.op === id);
  if (o) o.op = op;
  save.nitro = Math.min(999, (save.nitro || 0) + (r.nitro || 0));
  if (kind === 'daily') save.stats.missions = (save.stats.missions || 0) + 1;
  return r;
}

// ---------- Tages- und Wochenwechsel ----------
/** alte Liste schließen: Fertiges einmal nachreichen, Unfertiges für die Anzeige „Verpasst“ merken (nicht bei zurückgestellter Uhr) */
function schliesse(save, kind, raum, liste, erg, vorwaerts = true) {
  if (!RAUM_FORM[kind].test(raum)) return;         // beschädigter Stand: ohne lesbaren Tag kein Beleg, also auch kein Lohn
  einfrieren(kind, liste);
  for (const t of liste) {
    if (t.claimed) continue;
    const art = { ...(t.m ? { m: t.m } : {}), ...(t.min ? { min: t.min } : {}) };      // daraus entsteht der Text in der gewählten Sprache
    if (t.done) { const r = bezahle(save, kind, raum, t); if (r) erg.lohn.push({ kind, raum, id: t.id, text: t.text, goal: t.goal, coins: r.coins, ...art }); }
    else if (vorwaerts) erg.verpasst.push({ kind, raum, id: t.id, text: t.text, prog: Math.max(0, Number(t.prog) || 0), goal: t.goal, coins: rewardOf(kind, t).coins, ...art });
  }
}
/** Liste eines Tages, der schon einmal dran war (verstellte Uhr, Zeitzone): Bezahltes gilt weiter als abgeholt */
function schonBezahlt(m, kind) {
  const b = belegeVon(m);
  for (const t of m[kind]) if (b[belegVon(kind, m[RAUM[kind]], t)]) { t.prog = t.goal; t.done = t.claimed = true; }
}
/** „22.12.“ oder „Woche 51“ */
export const tagText = (raum) => { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raum); return x ? datum(new Date(+x[1], x[2] - 1, +x[3]), { day: '2-digit', month: '2-digit' }) : t('tasks.week', { n: String(raum).split('-W')[1] || '' }).trim(); };
const tagDe = (raum) => { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raum); return x ? `${x[3]}.${x[2]}.` : `Woche ${String(raum).split('-W')[1] || ''}`.trim(); };
/** dieselbe Nachricht in der gewählten Sprache: lohn = Feld lohn der Nachricht im Postfach → { title, text, label }; null = Nachricht von früher, nur mit fertigem Text */
export const lohnPost = (lohn) => (!Array.isArray(lohn) || !lohn.length ? null : {
  title: t('tasks.mail.title'), label: t('tasks.mail.action'),
  text: t('tasks.mail.text', {
    days: () => [...new Set(lohn.map((x) => x.raum))].map(tagText).reduce((a, b) => t('tasks.list.comma', { a, b })),
    tasks: () => lohn.map((x) => t('tasks.mail.item', { task: textOf(x.kind, x), coins: x.coins })).join(' · '),
    coins: lohn.reduce((n, x) => n + x.coins, 0),
  }),
});
/** nachgereichter Lohn: eine Nachricht im Postfach (roter Punkt), je Wechsel genau eine. title, text und label deutsch für ältere Spielversionen */
function meldeLohn(save, lohn) {
  const raeume = [...new Set(lohn.map((x) => x.raum))], summe = lohn.reduce((n, x) => n + x.coins, 0);
  postLegen(save, {
    id: `aufg:${raeume.join('+')}`, title: 'Aufgabenlohn nachgereicht',
    text: `Fertig, aber nicht abgeholt (${raeume.map(tagDe).join(', ')}): ${lohn.map((x) => `${x.text} (+${DE.format(x.coins)})`).join(' · ')}. Die ${DE.format(summe)} Münzen sind schon gutgeschrieben.`,
    act: { screen: 'aufgaben', label: 'Zu den Aufgaben' }, lohn,
  });
}
const verpasstRoh = (save) => { const v = save.missions && save.missions.verpasst; return v && Array.isArray(v.liste) && v.liste.length ? v : null; };
/** verpasste Aufgaben des letzten Wechsels: { liste: [{ kind, raum, id, text, prog, goal, coins }] } oder null; einmal unter „Aufgaben“ gezeigt. text in der gewählten Sprache */
export const verpasstVon = (save) => { const v = verpasstRoh(save); return v && { ...v, liste: v.liste.map((x) => ({ ...x, text: textOf(x.kind, x) })) }; };
export function verpasstGesehen(save) { if (!verpasstRoh(save)) return false; save.missions.verpasst = null; writeSave(save); return true; }

/** neue Aufgaben bei neuem Tag/neuer Woche */
export function refreshMissions(save) {
  const m = save.missions;
  const d = dayKey(), w = weekKey();
  let changed = false;
  if (!((m.set || 0) >= SET)) { m.set = SET; m.day = ''; m.week = ''; }   // alte Aufgabenliste ersetzen (ohne Gutschrift oder Abzug)
  const erg = { lohn: [], verpasst: [] };
  // von einem zweiten Gerät übernommen (save.js vereinige): dort fertig, nirgends abgeholt
  if (Array.isArray(m.nachtrag)) { for (const x of m.nachtrag) if (x && RAUM[x.kind] && typeof x.raum === 'string' && Array.isArray(x.liste)) schliesse(save, x.kind, x.raum, x.liste.filter((t) => t && t.done), erg, false); delete m.nachtrag; changed = true; }
  if (m.day !== d) { const alt = m.day; if (alt) schliesse(save, 'daily', alt, m.daily, erg, d > alt); m.day = d; m.daily = fresh(tagesliste(d, koennen(save))); schonBezahlt(m, 'daily'); changed = true; }
  if (m.week !== w) { const alt = m.week; if (alt) schliesse(save, 'weekly', alt, m.weekly, erg, w > alt); m.week = w; m.weekly = fresh(WEEKLY); schonBezahlt(m, 'weekly'); changed = true; }
  if (erg.verpasst.length) {
    const neu = new Set(erg.verpasst.map((x) => x.kind)), v = verpasstRoh(save);
    m.verpasst = { liste: [...erg.verpasst, ...(v ? v.liste.filter((x) => !neu.has(x.kind)) : [])] };      // je Art nur der letzte Wechsel
  }
  if (erg.lohn.length) meldeLohn(save, erg.lohn);
  if (einfrieren('daily', m.daily)) changed = true;
  if (einfrieren('weekly', m.weekly)) changed = true;
  if (changed) writeSave(save);
  return m;
}

export const defOf = (kind, id) => (kind === 'daily' ? DAILY : WEEKLY).find((p) => p.id === id);
/** Was eine gespeicherte Aufgabe zählt: [Schlüssel in TEXT und ZIEL, Mindeststrecke] oder null. „Verpasst“-Einträge von früher haben kein m: dort entscheidet der deutsche Text */
function zaehlart(kind, a) {
  if (!defOf(kind, a.id)) return null;
  if (kind === 'weekly') return ['woche'];
  if (a.m) return ZIEL[a.m] ? [a.m, a.min || 0] : null;
  const min = (parseFloat((/mindestens ([\d,]+)\u00a0km$/.exec(a.text) || [])[1]?.replace(',', '.')) || 0) * 1000;
  const k = Object.keys(TEXT).find((x) => x !== 'woche' && TEXT[x](a.goal, min) === a.text);
  return k ? [k, min] : [a.id];
}
/** Text einer Aufgabe in der gewählten Sprache, erzeugt aus Kennung und Ziel; eine unbekannte Kennung bringt nie etwas zum Absturz */
export function textOf(kind, a) {
  const z = zaehlart(kind, a), da = typeof a.text === 'string';
  if (da && sprache() === 'de' && (!z || TEXT[z[0]](a.goal, z[1]) !== a.text)) return a.text;     // abweichender deutscher Text einer anderen Spielversion bleibt
  return z ? ZIEL[z[0]](a.goal, z[1]) : t('tasks.goal.unknown');
}
// Die Belohnung kommt aus der Aufgabe selbst
export const rewardOf = (kind, t) => ({ coins: Number.isFinite(t.reward) ? t.reward : (defOf(kind, t.id) || (kind === 'weekly' ? WEEKLY : DAILY)[0]).reward });
export const claimable = (save) => [...save.missions.daily, ...save.missions.weekly].filter((t) => t.done && !t.claimed).length;

/**
 * Runde verbuchen: Statistik und Aufgaben. run = { meters, score, mult, playTime, topSpeed, counts: {haarscharf, ...}, car }
 * car: null = kein eigenes Auto (Probefahrt). rated: { meters } = gewerteter Stand vor einer Rettung, null = Fahrt ohne Wertung (1v1, Boost)
 * Gibt die neu erfüllten Aufgaben zurück (Text).
 */
export function finishRun(save, run) {
  refreshMissions(save);
  const st = save.stats;
  // Geisterfahrer: Strecke, Zeit, Runden, Nitro, Polizei und Münzen zählen mit; Rekorde (beste Strecke, Tempo,
  // Multiplikator) und die Überhol-Aufgaben bleiben beim klassischen Modus – dort gibt es viel mehr Begegnungen
  const ghost = run.mode === 'geister';
  const own = (n) => (ghost ? 0 : n || 0);
  const add = {
    runs: 1, meters: run.meters, playTime: run.playTime,
    haarscharf: own(run.counts.haarscharf), knapp: own(run.counts.knapp), draengler: own(run.counts.draengler),
    escapes: run.counts.abgehaengt || 0, exits: (run.counts.ausfahrt || 0), policeCrashed: run.policeCrashed || 0,
    nitro: run.nitro || 0, crashes: run.crashed ? 1 : 0, coinsEarned: run.coins || 0,
  };
  for (const [k, v] of Object.entries(add)) st[k] = (st[k] || 0) + v;
  if (!ghost && run.rated !== null) {
    st.bestMeters = Math.max(st.bestMeters || 0, run.rated && Number.isFinite(run.rated.meters) ? run.rated.meters : run.meters);
    st.bestMult = Math.max(st.bestMult || 0, run.mult);
    st.topSpeed = Math.max(st.topSpeed || 0, Math.round(run.topSpeed));
  }
  if (run.car) save.carRuns[run.car] = (save.carRuns[run.car] || 0) + 1;

  // Aufgaben (beide Modi): Strecke, knappe Manöver, Ausfahrten und die Zähler der Könnensstufen
  const value = { meters: run.meters, near: run.near || 0, exits: run.exitsPassed || 0,
    lauf: run.meters, geister: ghost ? run.meters : 0, haarscharf: run.counts.haarscharf || 0, meister: run.counts.meister || 0 };
  const done = [];
  const apply = (kind, list) => {
    for (const t of list) {
      if (t.done) continue;
      const m = t.m || t.id;
      const v = m === 'runden' ? (run.meters >= (t.min || 0) ? 1 : 0) : value[m] || 0;
      t.prog = t.max ? Math.max(t.prog || 0, v) : (t.prog || 0) + v;
      if (t.prog >= t.goal) { t.prog = t.goal; t.done = true; done.push(textOf(kind, t));  }
    }
  };
  apply('daily', save.missions.daily);
  apply('weekly', save.missions.weekly);
  writeSave(save);
  return done;
}

/** Belohnung einer erfüllten Aufgabe abholen */
export function claimMission(save, kind, idx) {
  const t = save.missions[kind][idx];
  if (!t || !t.done || t.claimed) return null;
  const r = bezahle(save, kind, save.missions[RAUM[kind]], t);   // Beleg: je Tag/Woche und Aufgabe einmal
  writeSave(save);
  return r;
}

// ---------- Tagesbelohnung ----------
export function dailyState(save) {
  const D = save.daily, t = dayKey();
  const claimed = D.last === t;
  const alive = claimed || D.last === yesterdayKey();
  const streak = alive ? D.streak : 0;
  const next = claimed ? streak : streak + 1;            // Tag, der gerade dran ist (oder heute schon abgeholt)
  return { claimed, streak, next };
}
export function dailyReward(day) {
  const base = DAILY_CYCLE[(day - 1) % 7];
  const weeks = Math.floor((day - 1) / 7);
  const mult = 1 + Math.min(0.5, weeks * 0.1);
  return { coins: Math.round(base.coins * mult / 10) * 10, nitro: base.nitro || 0, bonus: Math.round((mult - 1) * 100) };
}
export function claimDaily(save) {
  const st = dailyState(save);
  if (st.claimed) return null;
  const D = save.daily;
  D.streak = st.next;
  D.last = dayKey();
  D.best = Math.max(D.best || 0, D.streak);
  const r = dailyReward(D.streak);
  earn(save, 'daily', r.coins, D.last);
  save.nitro = Math.min(999, (save.nitro || 0) + r.nitro);
  writeSave(save);
  return { ...r, day: D.streak };
}
