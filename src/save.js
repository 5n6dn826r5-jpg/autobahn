// Spielstand im Browser-Speicher: Rekord, Münzen, beste Runden, Einstellungen.
// Ein einziger JSON-Eintrag mit Versionsnummer; ein Schreibvorgang ist immer ganz oder gar nicht.

const KEY = 'autobahn.save';
const VERSION = 1;

function fresh() {
  return {
    v: VERSION,
    best: 0,
    coins: 0,
    runs: [],                                   // beste Runden: { score, km, date }
    settings: { sound: 80, vibration: true },
  };
}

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
      vibration: typeof d.settings?.vibration === 'boolean' ? d.settings.vibration : f.settings.vibration,
    },
  };
}

export function loadSave() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { data = null; }
  const s = migrate(data);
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
