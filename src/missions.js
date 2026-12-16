// Tägliche und wöchentliche Aufgaben, Tagesbelohnung mit Serie und die Profil-Statistik.
// Aufgaben sind für alle gleich (aus dem Datum gewürfelt), damit man sich mit Freunden vergleichen kann.
// Fortschritt wird am Ende jeder Runde verbucht (finishRun).

import { writeSave } from './save.js?v=20261216012315';

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const kmTxt = (m) => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 });

// mode: sum = zusammenzählen, max = bester Wert einer Runde
// goals/rewards je Stufe: leicht, mittel, schwer
const DAILY = [
  { id: 'meters', mode: 'sum', goals: [8000, 15000, 25000], text: (n) => `Fahre insgesamt ${kmTxt(n)} km` },
  { id: 'runMeters', mode: 'max', goals: [3000, 6000, 10000], text: (n) => `Schaffe ${kmTxt(n)} km in einer Runde` },
  { id: 'haarscharf', mode: 'sum', goals: [8, 20, 40], text: (n) => `Überhole ${n}× haarscharf` },
  { id: 'knapp', mode: 'sum', goals: [20, 50, 100], text: (n) => `Überhole ${n}× knapp` },
  { id: 'escapes', mode: 'sum', goals: [1, 2, 4], text: (n) => `Hänge ${n}× die Polizei ab` },
  { id: 'policeCrashed', mode: 'sum', goals: [1, 3, 5], text: (n) => `Lass die Polizei ${n}× crashen` },
  { id: 'draengler', mode: 'sum', goals: [2, 5, 10], text: (n) => `Weiche ${n} Dränglern aus` },
  { id: 'nitro', mode: 'sum', goals: [2, 4, 8], text: (n) => `Zünde ${n}× Nitro` },
  { id: 'runScore', mode: 'max', goals: [20000, 60000, 150000], text: (n) => `Hol ${fmt(n)} Punkte in einer Runde` },
  { id: 'runMult', mode: 'max', goals: [3, 4, 5], text: (n) => `Erreiche den ×${n}-Multiplikator` },
  { id: 'runs', mode: 'sum', goals: [3, 6, 10], text: (n) => `Fahre ${n} Runden` },
  { id: 'exits', mode: 'sum', goals: [1, 3, 5], text: (n) => `Nimm ${n} Ausfahrt${n > 1 ? 'en' : ''} mit Punkten` },
];
const WEEKLY = [
  { id: 'meters', mode: 'sum', goals: [60000, 120000, 200000], text: (n) => `Fahre insgesamt ${kmTxt(n)} km` },
  { id: 'runMeters', mode: 'max', goals: [10000, 15000, 20000], text: (n) => `Schaffe ${kmTxt(n)} km in einer Runde` },
  { id: 'haarscharf', mode: 'sum', goals: [80, 160, 300], text: (n) => `Überhole ${n}× haarscharf` },
  { id: 'escapes', mode: 'sum', goals: [8, 15, 25], text: (n) => `Hänge ${n}× die Polizei ab` },
  { id: 'policeCrashed', mode: 'sum', goals: [6, 12, 20], text: (n) => `Lass die Polizei ${n}× crashen` },
  { id: 'draengler', mode: 'sum', goals: [20, 40, 70], text: (n) => `Weiche ${n} Dränglern aus` },
  { id: 'nitro', mode: 'sum', goals: [10, 20, 35], text: (n) => `Zünde ${n}× Nitro` },
  { id: 'runScore', mode: 'max', goals: [100000, 250000, 500000], text: (n) => `Hol ${fmt(n)} Punkte in einer Runde` },
  { id: 'runs', mode: 'sum', goals: [25, 50, 80], text: (n) => `Fahre ${n} Runden` },
  { id: 'missions', mode: 'sum', goals: [5, 10, 15], text: (n) => `Schaffe ${n} Tagesaufgaben` },
];
export const REWARDS = {
  daily: [{ coins: 150 }, { coins: 300 }, { coins: 500, nitro: 1 }],
  weekly: [{ coins: 1500, nitro: 1 }, { coins: 3000, nitro: 2 }, { coins: 5000, nitro: 3 }],
};

// Tagesbelohnung: 7-Tage-Runde, danach von vorn mit Bonus (+10 % je volle Woche, höchstens +50 %)
export const DAILY_CYCLE = [
  { coins: 100 }, { coins: 150 }, { coins: 200 }, { coins: 250, nitro: 1 },
  { coins: 300 }, { coins: 400 }, { coins: 600, nitro: 3 },
];

// ---------- Datum ----------
const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function weekKey(d = new Date()) {
  // ISO-Woche (Montag bis Sonntag)
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil(((t - y0) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${pad(w)}`;
}
const yesterdayKey = () => { const d = new Date(); return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1)); };
/** Zeit bis Mitternacht bzw. bis Montag 0 Uhr als Text */
export function timeLeft(kind) {
  const now = new Date();
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (kind === 'week') end.setDate(end.getDate() + ((8 - end.getDay()) % 7));
  const h = Math.max(0, Math.floor((end - now) / 3600000));
  return h >= 48 ? `noch ${Math.floor(h / 24)} Tage` : h >= 1 ? `noch ${h} Std.` : 'endet bald';
}

// gewürfelt aus dem Datum: alle bekommen dieselben Aufgaben
function rng(seedText) {
  let h = 2166136261;
  for (const c of seedText) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function pick(pool, seed) {
  const r = rng(seed);
  const ids = pool.map((p) => p.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, 3).map((id, tier) => ({ id, tier, goal: pool.find((p) => p.id === id).goals[tier], prog: 0, done: false, claimed: false }));
}

/** neue Aufgaben bei neuem Tag/neuer Woche */
export function refreshMissions(save) {
  const m = save.missions;
  const d = dayKey(), w = weekKey();
  let changed = false;
  if (m.day !== d) { m.day = d; m.daily = pick(DAILY, `tag-${d}`); changed = true; }
  if (m.week !== w) { m.week = w; m.weekly = pick(WEEKLY, `woche-${w}`); changed = true; }
  if (changed) writeSave(save);
  return m;
}

export const defOf = (kind, id) => (kind === 'daily' ? DAILY : WEEKLY).find((p) => p.id === id);
export const textOf = (kind, t) => defOf(kind, t.id).text(t.goal);
export const rewardOf = (kind, t) => REWARDS[kind][t.tier];
export const claimable = (save) => [...save.missions.daily, ...save.missions.weekly].filter((t) => t.done && !t.claimed).length;

/**
 * Runde verbuchen: Statistik und Aufgaben. run = { meters, score, mult, playTime, topSpeed, counts: {haarscharf, ...}, car }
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
  if (!ghost) {
    st.bestMeters = Math.max(st.bestMeters || 0, run.meters);
    st.bestMult = Math.max(st.bestMult || 0, run.mult);
    st.topSpeed = Math.max(st.topSpeed || 0, Math.round(run.topSpeed));
  }
  save.carRuns[run.car] = (save.carRuns[run.car] || 0) + 1;

  const value = { ...add, runMeters: own(run.meters), runScore: own(run.score), runMult: own(run.mult) };
  const done = [];
  const apply = (kind, list) => {
    for (const t of list) {
      if (t.done) continue;
      const def = defOf(kind, t.id);
      const v = value[t.id] || 0;
      t.prog = def.mode === 'max' ? Math.max(t.prog, v) : t.prog + v;
      if (t.prog >= t.goal) { t.prog = t.goal; t.done = true; done.push(textOf(kind, t)); if (kind === 'daily') value.missions = (value.missions || 0) + 1; }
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
  const r = rewardOf(kind, t);
  t.claimed = true;
  save.coins += r.coins;
  save.nitro = (save.nitro || 0) + (r.nitro || 0);
  if (kind === 'daily') save.stats.missions = (save.stats.missions || 0) + 1;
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
  save.coins += r.coins;
  save.nitro = (save.nitro || 0) + r.nitro;
  writeSave(save);
  return { ...r, day: D.streak };
}
