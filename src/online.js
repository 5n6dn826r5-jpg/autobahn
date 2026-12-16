// Online: Profil, Bestenliste (Woche und Allzeit) und Kennzeichen-Sperre über Supabase.
// Dasselbe Supabase-Projekt wie ArrowAway; Tabellen und Funktionen stehen in supabase.sql.
// Der Schlüssel ist der öffentliche „publishable“ Schlüssel – schreiben geht nur über die Funktionen dort.

import { writeSave } from './save.js?v=20261216205235';
import { weekKey } from './missions.js?v=20261216205235';

const SB_URL = 'https://wzxwssutpvlzlkohkypy.supabase.co';
const KEY = 'sb_publishable_5T8P3V4ggpwTPR30UnQQqQ_Cacz3imq';
const H = { apikey: KEY, 'Content-Type': 'application/json' };

// eindeutiger Schlüssel; deutsche Kennzeichen wie bisher (D|Kürzel|Buchstaben|Zahl), andere Länder ISO|Text
export { plateKey } from './platecore.js?v=20261216205235';
import { plateKey } from './platecore.js?v=20261216205235';

async function rpc(fn, body) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
async function get(query) {
  const r = await fetch(`${SB_URL}/rest/v1/${query}`, { headers: H });
  if (!r.ok) throw new Error(`get ${r.status}`);
  return r.json();
}

/** Statistik, die im Profil für andere sichtbar ist */
function publicStats(save) {
  const s = save.stats;
  const fav = Object.entries(save.carRuns || {}).sort((a, b) => b[1] - a[1])[0];
  return {
    runs: s.runs, km: Math.round(s.meters / 100) / 10, bestKm: Math.round(s.bestMeters / 100) / 10,
    escapes: s.escapes, haarscharf: s.haarscharf, topSpeed: s.topSpeed, cars: save.cars.owned.length,
    fav: fav ? fav[0] : save.cars.selected, streak: save.daily.best || 0,
  };
}

/** Profil hochladen (nur mit Namen) */
export async function pushProfile(save) {
  const p = save.profile;
  if (!p.name || p.name.length < 2) return false;
  await rpc('autobahn_profile', { p_player: p.pid, p_name: p.name, p_avatar: p.avatar || null, p_car: save.cars.selected, p_stats: publicStats(save) });
  return true;
}

/** Kennzeichen sichern; false = schon vergeben */
export async function claimPlate(save, plate) {
  if (!save.profile.name) return true;          // ohne Profil keine Sperre
  const ok = await rpc('autobahn_plate', { p_player: save.profile.pid, p_plate: plateKey(plate) });
  if (ok) { save.online.plate = plateKey(plate); writeSave(save); }
  return ok !== false;
}

/** ist dieses Kennzeichen frei? (null = unbekannt, offline) */
export async function plateFree(save, plate) {
  try {
    const rows = await get(`autobahn_players?select=player&plate=eq.${encodeURIComponent(plateKey(plate))}&limit=1`);
    return !rows.length || rows[0].player === save.profile.pid;
  } catch { return null; }
}

/** Rekord und Wochenrekord melden, wenn besser als schon gemeldet */
export async function pushScore(save, score, meters) {
  if (!save.profile.name) return;
  const w = weekKey();
  const o = save.online;
  const better = score > o.best || o.week !== w || score > o.weekBest;
  if (!better) return;
  await rpc('autobahn_score', { p_player: save.profile.pid, p_score: Math.round(score), p_km: Math.round(meters / 100) / 10 });
  o.best = Math.max(o.best, score);
  o.weekBest = o.week === w ? Math.max(o.weekBest, score) : score;
  o.week = w;
  writeSave(save);
}

let syncing = false;
/** alles nachholen (beim Start, nach jeder Runde, wenn wieder online) */
export async function sync(save) {
  if (syncing || !save.profile.name || !navigator.onLine) return;
  syncing = true;
  try {
    await pushProfile(save);
    if (save.plate && save.online.plate !== plateKey(save.plate)) await claimPlate(save, save.plate);
    const best = save.runs[0];
    if (best) await pushScore(save, save.best, best.km * 1000);
  } catch { /* offline oder Server weg: nächstes Mal */ } finally { syncing = false; }
}

/** Bestenliste: kind = 'week' | 'all' */
export async function board(kind, limit = 30) {
  const sel = 'player,name,avatar,car,best,best_km,week_best,week_km';
  if (kind === 'week') {
    const rows = await get(`autobahn_players?select=${sel}&week=eq.${weekKey()}&week_best=gt.0&order=week_best.desc,updated_at.asc&limit=${limit}`);
    return rows.map((r) => ({ ...r, score: r.week_best, km: r.week_km }));
  }
  const rows = await get(`autobahn_players?select=${sel}&best=gt.0&order=best.desc,updated_at.asc&limit=${limit}`);
  return rows.map((r) => ({ ...r, score: r.best, km: r.best_km }));
}

/** fremdes Profil laden */
export async function profileOf(pid) {
  const rows = await get(`autobahn_players?select=name,avatar,car,best,best_km,stats&player=eq.${encodeURIComponent(pid)}&limit=1`);
  return rows[0] || null;
}

/** Bild verkleinern (quadratisch, 96 px, JPEG) */
export function shrinkImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const S = 96;
      const c = document.createElement('canvas');
      c.width = c.height = S;
      const g = c.getContext('2d');
      const m = Math.min(img.width, img.height);
      g.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
      URL.revokeObjectURL(url);
      let q = 0.8, out = c.toDataURL('image/jpeg', q);
      while (out.length > 20000 && q > 0.3) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
      resolve(out);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild')); };
    img.src = url;
  });
}
