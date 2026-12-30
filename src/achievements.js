// 105 permanente Erfolge (Punkt 23). Werte je Kennzahl aus vorhandenen, verlässlichen Statistiken (Summe, Höchstwert
// oder Anzahl eindeutiger IDs); neue Zähler (Windschattenschübe, Baustellen, Tore, Zeitrennen, Geisterfahrer-Meter,
// Welten) beginnen bei 0. Freigeschaltete Stufen bleiben dauerhaft (auch über Saisonwechsel). Keine Münzen oder Diamanten.
// save.achv = { v, m: { Zähler }, worldM: { Welt: Meter }, got: { id: Zeit }, lastRun }
import { ACHV_ROWS, ACHV_VERSION } from './erfolge-data.js?v=20261230014131';
import { masteryOf } from './mastery.js?v=20261230014131';
import { WORLD_IDS } from './worlds.js?v=20261230014131';
import { bestAllerZeiten } from './save.js?v=20261230014131';
import { t } from './i18n.js?v=20261230014131';

export const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
/** Kennungen der Gruppen (row.cat), nie anzeigen: dafür gibt es catName() */
export const CATEGORIES = ['Strecke', 'Können', 'Sammlung'];
export const catName = (cat) => (cat === 'Strecke' ? t('achievements.category.distance') : cat === 'Können' ? t('achievements.category.skill') : t('achievements.category.collection'));
export const TOTAL = ACHV_ROWS.length * 5;

export function initAchv(save) {
  let a = save.achv;
  if (!a || typeof a !== 'object' || Array.isArray(a)) a = save.achv = {};
  a.v = ACHV_VERSION;
  if (!a.m || typeof a.m !== 'object') a.m = {};
  if (!a.got || typeof a.got !== 'object') a.got = {};
  if (!a.worldM || typeof a.worldM !== 'object') {
    // vor den Welten wurde nur auf der deutschen Autobahn gefahren: gezählte Kilometer gehören dorthin
    a.worldM = { autobahn: Math.max(0, Number(save.career?.meters) || 0) };
  }
  for (const k of ['wrongway', 'draft', 'works', 'gates', 'finishes', 'pbs', 'ghost', 'cars']) if (!Number.isFinite(a.m[k])) a.m[k] = 0;
  a.m.cars = Math.max(a.m.cars, (save.cars?.owned || []).length);
  return a;
}

/** aktueller Wert je Kennzahl */
export function metricValue(save, metric) {
  const a = save.achv || {}, m = a.m || {}, st = save.stats || {}, C = save.career || {};
  const owned = save.cars?.owned || [], cm = C.carMeters || {};
  switch (metric) {
    case 'meters': return Number(st.meters) || 0;      // nur abgerechnete Runden (finishRun): Rivalen-Rennen, Zeitrennen und Tutorial haben keine Wertung
    case 'longest': return Number(C.bestRunMeters) || 0;
    case 'runs': return Number(st.runs) || 0;
    case 'exits': return Number(st.exits) || 0;
    case 'wrongway': return m.wrongway || 0;
    case 'close': return Number(st.haarscharf) || 0;
    case 'draft': return m.draft || 0;
    case 'works': return m.works || 0;
    case 'best': return Math.max(bestAllerZeiten(save), bestAllerZeiten(save, 'geister'));   // alle Regelversionen
    case 'gates': return m.gates || 0;
    case 'finishes': return m.finishes || 0;
    case 'pbs': return m.pbs || 0;
    case 'cars': return Math.max(m.cars || 0, owned.length);
    case 'driven': return owned.filter((k) => (cm[k] || 0) > 0).length;
    case 'favorite': return Math.max(0, ...owned.map((k) => cm[k] || 0));
    case 'master': return owned.filter((k) => masteryOf(save, k).lvl >= 10).length;
    case 'streak': return Number(save.daily?.best) || 0;
    case 'quests': return Number(st.missions) || 0;
    case 'worlds': return WORLD_IDS.filter((w) => (a.worldM?.[w] || 0) >= 5000).length;
    case 'ghost': return m.ghost || 0;
    case 'duel': return Number(C.matches1v1) || 0;
    default: return 0;
  }
}

/** Stand einer Reihe */
export function rowState(save, row) {
  const v = metricValue(save, row.metric), got = save.achv?.got || {};
  let tier = 0;
  for (let i = 0; i < 5; i++) if (got[row.ids[i]]) tier = i + 1;
  const next = tier < 5 ? row.th[tier] : null;
  const prev = tier ? row.th[tier - 1] : 0;
  return { v, tier, next, frac: next == null ? 1 : Math.max(0, Math.min(1, (v - prev) / (next - prev))), done: tier === 5 };
}
export const achvCount = (save) => Object.keys(save.achv?.got || {}).length;

/** neue Stufen vergeben (mehrere auf einmal möglich, jede genau einmal). Rückgabe: [{ row, tier }] */
export function evaluateAchv(save) {
  const a = initAchv(save), out = [];
  for (const row of ACHV_ROWS) {
    const v = metricValue(save, row.metric);
    for (let i = 0; i < 5; i++) if (v >= row.th[i] && !a.got[row.ids[i]]) { a.got[row.ids[i]] = Date.now(); out.push({ row, tier: i + 1 }); }
  }
  return out;
}
/** Zähler einer gewerteten Fahrt einmal buchen (runId schützt vor doppelter Buchung) */
export function bookRun(save, { runId, world, meters, ghost, replay }) {
  const a = initAchv(save);
  if (!runId || a.lastRun === runId) return false;
  a.lastRun = runId;
  if (world && meters > 0) a.worldM[world] = (a.worldM[world] || 0) + meters;
  if (ghost && meters > 0) a.m.wrongway += meters;
  if (replay) a.m.ghost += 1;   // gegen den Geist eines Freundes beendetes Zeitrennen
  return true;
}
export function bump(save, key, n = 1) { const a = initAchv(save); a.m[key] = (a.m[key] || 0) + n; }

/** freigeschaltete Profiltitel (Stufe V) */
export const achvTitles = (save) => ACHV_ROWS.filter((r) => save.achv?.got?.[r.ids[4]]).map((r) => ({ key: `title.ho.${r.metric}`, text: r.name }));
/** Textzeilen für die Ergebnisansicht: gleichzeitig erreichte Stufen zusammen */
export function achvLines(list) {
  if (!list.length) return [];
  const einer = (x) => t(x.tier === 5 ? 'achievements.result.itemTitle' : 'achievements.result.item', { name: x.row.name, tier: ROMAN[x.tier - 1] });
  return [t('achievements.result.list', { count: list.length, list: () => list.map(einer).reduce((a, b) => t('tasks.list.comma', { a, b })) })];
}
