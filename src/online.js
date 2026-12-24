// Online: Profil, Bestenliste (Woche und Allzeit) und Kennzeichen-Sperre über Supabase.
// Dasselbe Supabase-Projekt wie ArrowAway; Tabellen und Funktionen stehen in supabase.sql.
// Der Schlüssel ist der öffentliche „publishable“ Schlüssel – schreiben geht nur über die Funktionen dort.

import { writeSave } from './save.js?v=20261224004630';
import { publicAvatar } from './profile.js?v=20261224004630';
import { CARS } from './garage.js?v=20261224004630';
import { current as cosCurrent, find as cosFind } from './cosmetics.js?v=20261224004630';
import { weekKey } from './missions.js?v=20261224004630';

import { SB_URL, KEY } from './authcore.js?v=20261224004630';
import * as acc from './account.js?v=20261224004630';
export { SB_URL, KEY };
const H = { apikey: KEY, 'Content-Type': 'application/json' };

// eindeutiger Schlüssel; deutsche Kennzeichen wie bisher (D|Kürzel|Buchstaben|Zahl), andere Länder ISO|Text
export { plateKey } from './platecore.js?v=20261224004630';
import { plateKey } from './platecore.js?v=20261224004630';
import { earn } from './coins.js?v=20261224004630';

export async function rpc(fn, body) {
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
    fav: fav ? fav[0] : save.cars.selected, streak: save.daily.best || 0, missions: s.missions || 0, gbest: (save.modes && save.modes.geister && save.modes.geister.best) || 0,
    cos: { ...cosCurrent(save), t: (save.cosmetics && save.cosmetics.title) || null, bd: (save.cosmetics && Array.isArray(save.cosmetics.badges) ? save.cosmetics.badges.slice(0, 3) : []) }, w1v1: (save.career && save.career.wins1v1) || 0,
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
  // neuer Server: Kennzeichen sind nicht mehr öffentlich lesbar, geprüft wird per Funktion
  try { const r = await rpc('autobahn_plate_free', { p_plate: plateKey(plate), p_driver: save.profile.driverId || null }); if (typeof r === 'boolean') return r; } catch { /* alter Server: unten */ }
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
  const sel = `${newCols ? 'driver_id' : 'player'},name,avatar,car,best,best_km,week_best,week_km,cos:stats->cos`;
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

const GIFT_MSG = {
  unknown: 'Dieser Code ist ungültig. Überprüfe deine Eingabe.', other: 'Dieser Code ist ungültig. Überprüfe deine Eingabe.',
  used: 'Dieser Code wurde bereits eingelöst.', expired: 'Dieser Code ist leider abgelaufen.', disabled: 'Dieser Code ist nicht mehr verfügbar.',
  owned: 'Du besitzt dieses Fahrzeug bereits.', rate: 'Zu viele ungültige Versuche. Bitte warte einen Moment.',
  auth: 'Dein Fahrerprofil konnte nicht bestätigt werden.', offline: 'Zum Einlösen eines Codes benötigst du eine Internetverbindung.',
  server: 'Die Verbindung zum Server konnte nicht hergestellt werden. Versuche es später erneut.',
  konto: 'Dieser Code enthält Diamanten. Die gehören zu deinem Spielkonto: Melde dich an und löse ihn dann ein. Der Code bleibt gültig.',
};
export const giftsOf = (save) => (save.gifts ||= { applied: [], pending: [] });
/** Belohnung einer Server-Transaktion genau einmal gutschreiben (vor jeder Animation gespeichert) */
export function applyGift(save, tx, rewards, diaBalance = null) {
  const g = giftsOf(save);
  if (!tx || g.applied.includes(tx)) return null;            // nie doppelt
  const coins = Math.max(0, Math.floor(Number(rewards && rewards.coins) || 0));
  // Diamanten bucht der Server beim Einlösen direkt aufs Konto; hier nur für die Enthüllung merken
  const diamonds = Math.max(0, Math.floor(Number(rewards && rewards.diamonds) || 0));
  const cars = (Array.isArray(rewards && rewards.cars) ? rewards.cars : []).filter((k) => CARS.some((x) => x.key === k && x.model));
  // Banner/Rahmen nur per Code: "banner:midnight", "frame:codeblack"
  const items = (Array.isArray(rewards && rewards.items) ? rewards.items : []).filter((x) => typeof x === 'string' && /^(banner|frame):[a-z]+$/.test(x) && cosFind(x.split(':')[0], x.split(':')[1]));
  earn(save, 'code', coins, tx);
  for (const k of cars) if (!save.cars.owned.includes(k)) save.cars.owned.push(k);
  save.cosmetics ||= { banner: 'asphalt', frame: 'schlicht', gifts: [] };
  for (const x of items) if (!save.cosmetics.gifts.includes(x)) save.cosmetics.gifts.push(x);
  g.applied.push(tx);
  if (rewards && typeof rewards.pass === 'string' && /^[A-Za-z0-9-]{1,12}$/.test(rewards.pass)) {
    save.pass = save.pass && typeof save.pass === 'object' ? save.pass : {};
    save.pass.premium = rewards.pass;                       // Battle-Pass-Premium (gilt für diese Saison-ID)
    items.push(`pass:${rewards.pass}`);
  }
  const item = { tx, coins, cars, items, at: new Date().toISOString() };
  if (diamonds) { item.diamonds = diamonds; if (Number.isFinite(diaBalance)) item.diaBal = diaBalance; }
  g.pending.push(item);                                      // noch zu enthüllen (Midnight Delivery)
  writeSave(save);
  return item;
}
/** Enthüllung abgeschlossen */
export function giftShown(save, tx) {
  const g = giftsOf(save);
  g.pending = g.pending.filter((x) => x.tx !== tx);
  writeSave(save);
  rpc('autobahn_gift_revealed', { p_player: save.profile.pid, p_secret: save.profile.token, p_tx: tx }).catch(() => {});
}
/** verpasste Einlösungen (z. B. Verbindungsabbruch) vom Server nachholen */
export async function recoverGifts(save) {
  if (!navigator.onLine || !save.profile.token) return [];
  try {
    const list = await rpc('autobahn_my_gifts', { p_player: save.profile.pid, p_secret: save.profile.token });
    return (Array.isArray(list) ? list : []).map((x) => applyGift(save, x.tx, x.rewards)).filter(Boolean);
  } catch { return []; }
}
/**
 * Geschenkcode einlösen. Der Server prüft und vergibt atomar (einmalig, Ablauf, Fahrer-Bindung, Fehlversuche);
 * das Spiel schreibt nur gut, was der Server bestätigt, und zwar vor der Animation.
 */
export async function redeemGift(save, code) {
  const c = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (c.length < 12) return { ok: false, msg: GIFT_MSG.unknown };
  if (!navigator.onLine) return { ok: false, msg: GIFT_MSG.offline };
  let r;
  const args = { p_player: save.profile.pid, p_secret: save.profile.token, p_code: c, p_owned: save.cars.owned };
  try {
    // angemeldet: mit Konto einlösen (Diamanten gehen aufs Konto); abgelaufene Anmeldung: wie ein Gast
    r = acc.user() ? await acc.rpcU('autobahn_redeem2', args).catch((e) => { if (e.status === 401) return rpc('autobahn_redeem2', args); throw e; })
      : await rpc('autobahn_redeem2', args);
  } catch (e) {
    // Antwort verloren? Ein schon verbuchter Code wird über die Wiederherstellung gutgeschrieben.
    const got = await recoverGifts(save);
    if (got.length) return { ok: true, item: got[got.length - 1], items: got };
    return { ok: false, msg: e.status === 404 ? 'Geschenkcodes sind auf dem Server noch nicht eingerichtet.' : GIFT_MSG.server };
  }
  if (!r || !r.ok) return { ok: false, msg: GIFT_MSG[r && r.reason] || GIFT_MSG.unknown, reason: r && r.reason };
  const item = applyGift(save, r.tx, r.rewards, Number(r.diamonds));
  return item ? { ok: true, item, items: [item] } : { ok: false, msg: GIFT_MSG.used };
}

// ---------------------------------------------------------------- Öffentliche Fahrerprofile und Showroom
/** öffentliches Profil mit Showroom (nur freigegebene Daten); mit eigenem Token steht dabei, ob schon geliked */
export async function publicProfile(save, driver) {
  const p = save.profile;
  return rpc('autobahn_public_profile', { p_driver: String(driver), p_viewer: p.pid || null, p_secret: p.token || null });
}
/** Ausstellungsfahrzeug hochladen (car = null: nichts ausstellen) */
export async function pushShowroom(save, car, config, plate) {
  const p = save.profile;
  return rpc('autobahn_showroom_set', { p_player: p.pid, p_secret: p.token, p_car: car, p_config: config, p_plate: plate || null });
}
export async function pushPrivacy(save, priv) {
  const p = save.profile;
  return rpc('autobahn_privacy', { p_player: p.pid, p_secret: p.token, p_priv: priv });
}
/** Like setzen oder zurücknehmen; gibt die neue Anzahl zurück */
export async function likeCar(save, driver, on) {
  const p = save.profile;
  return rpc('autobahn_like', { p_player: p.pid, p_secret: p.token, p_driver: String(driver), p_on: !!on });
}
export async function showroomBoard(kind, limit = 30, offset = 0) {
  return (await rpc('autobahn_showroom_board', { p_kind: kind, p_limit: limit, p_offset: offset })) || [];
}
export async function findDrivers(q) {
  return (await rpc('autobahn_find', { p_q: String(q || '').slice(0, 20) })) || [];
}
