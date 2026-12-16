// Online: Profil, Bestenliste (Woche und Allzeit) und Kennzeichen-Sperre über Supabase.
// Dasselbe Supabase-Projekt wie ArrowAway; Tabellen und Funktionen stehen in supabase.sql.
// Der Schlüssel ist der öffentliche „publishable“ Schlüssel – schreiben geht nur über die Funktionen dort.

import { writeSave } from './save.js?v=20261216211149';
import { publicAvatar } from './profile.js?v=20261216211149';
import { CARS } from './garage.js?v=20261216211149';
import { weekKey } from './missions.js?v=20261216211149';

const SB_URL = 'https://wzxwssutpvlzlkohkypy.supabase.co';
const KEY = 'sb_publishable_5T8P3V4ggpwTPR30UnQQqQ_Cacz3imq';
const H = { apikey: KEY, 'Content-Type': 'application/json' };

// eindeutiger Schlüssel; deutsche Kennzeichen wie bisher (D|Kürzel|Buchstaben|Zahl), andere Länder ISO|Text
export { plateKey } from './platecore.js?v=20261216211149';
import { plateKey } from './platecore.js?v=20261216211149';

async function rpc(fn, body) {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: H, body: JSON.stringify(body) });
  if (!r.ok) { const e = new Error(`${fn} ${r.status}`); e.status = r.status; throw e; }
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
  // eigene Fotos bleiben privat (keine Moderation): online nur vorgefertigte Avatare oder Initialen
  const av = publicAvatar(p.avatar) || null;
  try {
    // neue Server-Funktion: geheimer Gerätetoken schützt das Profil, Fahrer-ID ist öffentlich
    await rpc('autobahn_profile2', { p_player: p.pid, p_secret: p.token, p_driver: p.driverId, p_name: p.name, p_avatar: av, p_car: save.cars.selected, p_stats: publicStats(save) });
  } catch (e) {
    if (e.status !== 404) throw e;      // Server noch ohne Update (supabase.sql): alte Funktion
    await rpc('autobahn_profile', { p_player: p.pid, p_name: p.name, p_avatar: av, p_car: save.cars.selected, p_stats: publicStats(save) });
  }
  return true;
}

/** Kennzeichen sichern; false = schon vergeben */
export async function claimPlate(save, plate) {
  if (!save.profile.name) return true;          // ohne Profil keine Sperre
  let ok;
  try { ok = await rpc('autobahn_plate2', { p_player: save.profile.pid, p_secret: save.profile.token, p_plate: plateKey(plate) }); } catch (e) {
    if (e.status !== 404) throw e;
    ok = await rpc('autobahn_plate', { p_player: save.profile.pid, p_plate: plateKey(plate) });
  }
  if (ok) { save.online.plate = plateKey(plate); writeSave(save); }
  return ok !== false;
}

/** ist dieses Kennzeichen frei? (null = unbekannt, offline) */
export async function plateFree(save, plate) {
  try {
    const q = (col) => get(`autobahn_players?select=${col}&plate=eq.${encodeURIComponent(plateKey(plate))}&limit=1`);
    // nach dem Server-Update ist die interne ID nicht mehr lesbar: Vergleich über die öffentliche Fahrer-ID
    try { const rows = await q('driver_id'); return !rows.length || rows[0].driver_id === save.profile.driverId; } catch (e) {
      const rows = await q('player'); return !rows.length || rows[0].player === save.profile.pid;
    }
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
let newCols = null;      // true = Server mit Fahrer-ID (supabase.sql Fahrerprofil), false = alter Stand
export async function board(kind, limit = 30) {
  if (newCols === null) { try { await get('autobahn_players?select=driver_id&limit=1'); newCols = true; } catch { newCols = false; } }
  const sel = `${newCols ? 'driver_id' : 'player'},name,avatar,car,best,best_km,week_best,week_km`;
  if (kind === 'week') {
    const rows = await get(`autobahn_players?select=${sel}&week=eq.${weekKey()}&week_best=gt.0&order=week_best.desc,updated_at.asc&limit=${limit}`);
    return rows.map((r) => ({ ...r, score: r.week_best, km: r.week_km }));
  }
  const rows = await get(`autobahn_players?select=${sel}&best=gt.0&order=best.desc,updated_at.asc&limit=${limit}`);
  return rows.map((r) => ({ ...r, score: r.best, km: r.best_km }));
}

/** fremdes Profil laden */
export async function profileOf(pid) {
  const col = /^[1-9][0-9]{7}$/.test(pid) ? 'driver_id' : 'player';
  const rows = await get(`autobahn_players?select=name,avatar,car,best,best_km,stats&${col}=eq.${encodeURIComponent(pid)}&limit=1`);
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

/**
 * Geschenkcode einlösen. Nur der zugeordnete Spieler (Fahrer-ID + geheimer Token) kann ihn einlösen; der Server prüft alles
 * und markiert den Code als verbraucht. Fahrzeuge bekommen automatisch das persönliche Kennzeichen (gilt für alle Autos).
 */
export async function redeemCode(save, code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (c.length < 6) return { ok: false, msg: 'Bitte den vollständigen Code eingeben.' };
  if (!navigator.onLine) return { ok: false, msg: 'Zum Einlösen brauchst du Internet.' };
  let r;
  try { r = await rpc('autobahn_redeem', { p_player: save.profile.pid, p_secret: save.profile.token, p_code: c }); } catch (e) {
    return { ok: false, msg: e.status === 404 ? 'Geschenkcodes sind auf dem Server noch nicht eingerichtet.' : 'Der Server ist gerade nicht erreichbar.' };
  }
  if (!r || !r.ok) {
    const why = { unknown: 'Diesen Code gibt es nicht.', used: 'Dieser Code wurde schon eingelöst.', other: 'Dieser Code gehört zu einem anderen Fahrer.', auth: 'Dein Profil konnte nicht bestätigt werden.' };
    return { ok: false, msg: why[r && r.reason] || 'Der Code ist ungültig.' };
  }
  const coins = Math.max(0, Math.floor(Number(r.coins) || 0));
  const cars = (Array.isArray(r.cars) ? r.cars : []).filter((k) => CARS.some((x) => x.key === k && x.model) && !save.cars.owned.includes(k));
  save.coins += coins;
  save.cars.owned.push(...cars);
  writeSave(save);
  const names = cars.map((k) => CARS.find((x) => x.key === k).name);
  return { ok: true, coins, cars, msg: `Eingelöst: ${[coins ? `${coins.toLocaleString('de-DE')} CR` : '', ...names].filter(Boolean).join(' + ') || 'nichts Neues'}` };
}
