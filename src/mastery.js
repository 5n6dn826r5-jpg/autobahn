// Meisterschaft pro Fahrzeug (Punkt 11): zehn dauerhafte Stufen nach den mit genau diesem Auto gefahrenen Kilometern.
// Grundlage sind die vorhandenen, während der Fahrt gezählten Fahrzeugmeter (save.career.carMeters, je Fahrzeug-ID);
// Fahrtanzahlen (save.carRuns) werden nie in Kilometer umgerechnet. Leihwagen (Zeitrennen, Rivalen) zählen nicht.
// Belohnungen hängen an der Stufe: Abzeichen, Profilrahmen, Lacke, Titel und Banner. Leistung und Trefferfläche bleiben gleich.
// save.mastery[key] = zuletzt gemeldete Stufe (nur für die einmalige Meldung; die Stufe selbst ergibt sich aus den Metern).

export const MASTERY_KM = [0, 10, 30, 60, 120, 200, 300, 450, 650, 1000];
export const MASTERY_REWARDS = [
  null,
  { key: 'badge.first', kind: 'badge', name: () => 'Abzeichen „Erste Meter“' },
  { key: 'frame.steel', kind: 'frame', ref: 'stahl', name: () => 'Profilrahmen „Stahl“' },
  { key: 'finish.graphite', kind: 'paint', ref: 'paint_ms_graphit', name: () => 'Lack „Graphit Satin“' },
  { key: 'title.driver', kind: 'title', name: (c) => `Titel „${c}-Fahrer“` },
  { key: 'banner.apex', kind: 'banner', ref: 'apex', name: () => 'Banner „Apex“' },
  { key: 'badge.pro', kind: 'badge', name: () => 'Abzeichen „Profi“' },
  { key: 'frame.gold', kind: 'frame', ref: 'meistergold', name: () => 'Profilrahmen „Meistergold“' },
  { key: 'title.expert', kind: 'title', name: (c) => `Titel „${c}-Experte“` },
  { key: 'finish.master', kind: 'paint', ref: 'paint_ms_meister', name: () => 'Exklusiver Meisterlack' },
];

const metersOf = (save, key) => Math.max(0, Number(save.career?.carMeters?.[key]) || 0);

/** Stand eines Autos: Stufe 1..10, Kilometer in der Stufe, Bedarf bis zur nächsten, nächste Belohnung */
export function masteryOf(save, key) {
  const km = metersOf(save, key) / 1000;
  let lvl = 1;
  while (lvl < 10 && km >= MASTERY_KM[lvl]) lvl++;
  const max = lvl >= 10;
  const from = MASTERY_KM[lvl - 1], to = max ? from : MASTERY_KM[lvl];
  return { km, lvl, max, into: km - from, need: to - from, frac: max ? 1 : (km - from) / (to - from), next: max ? null : MASTERY_REWARDS[lvl] };
}
/** höchste Stufe über alle eigenen Autos (für Rahmen und Banner) */
export function maxMastery(save) {
  return Math.max(1, ...(save.cars?.owned || []).map((k) => masteryOf(save, k).lvl));
}
/** alte Spielstände: erreichte Stufen still übernehmen (keine Meldung für Vergangenes) */
export function initMastery(save) {
  if (!save.mastery || typeof save.mastery !== 'object' || Array.isArray(save.mastery)) save.mastery = {};
  for (const k of save.cars?.owned || []) if (!Number.isFinite(save.mastery[k])) save.mastery[k] = masteryOf(save, k).lvl;
}
/** nach einer gewerteten Fahrt: neue Stufen genau einmal melden. Rückgabe: Textzeilen */
export function masteryAfterRun(save, key, carName, gained = null) {
  initMastery(save);
  const now = masteryOf(save, key).lvl, had = Number.isFinite(save.mastery[key]) ? save.mastery[key] : 1;
  if (now <= had) return [];
  save.mastery[key] = now;
  const out = [];
  for (let l = had + 1; l <= now; l++) {
    out.push(`Meisterschaft ${carName}: Stufe ${l} · ${MASTERY_REWARDS[l - 1].name(carName)}`);
    if (gained) gained.push({ lvl: l, reward: MASTERY_REWARDS[l - 1] });
  }
  return out;
}
/** freigeschaltete Abzeichen (aus Meisterschaft, Stufe 2 und 7): [{ key, text, car, lvl }], je Abzeichen einmal mit dem besten Auto */
export function masteryBadges(save, nameOf = (k) => k) {
  const beste = (save.cars?.owned || []).map((k) => ({ k, lvl: masteryOf(save, k).lvl, km: metersOf(save, k) })).sort((x, y) => y.km - x.km)[0];
  if (!beste) return [];
  return [[2, 'badge.first', 'Erste Meter'], [7, 'badge.pro', 'Profi']].filter(([l]) => beste.lvl >= l).map(([lvl, key, text]) => ({ key, text, car: beste.k, name: nameOf(beste.k), lvl }));
}
/** freigeschaltete Titel (aus Meisterschaft): [{ text, car, lvl }] */
export function masteryTitles(save, nameOf) {
  const out = [];
  for (const k of save.cars?.owned || []) {
    const l = masteryOf(save, k).lvl;
    if (l >= 5) out.push({ text: `${nameOf(k)}-Fahrer`, car: k, lvl: 5 });
    if (l >= 9) out.push({ text: `${nameOf(k)}-Experte`, car: k, lvl: 9 });
  }
  return out;
}
