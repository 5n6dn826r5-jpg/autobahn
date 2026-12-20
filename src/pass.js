// Battle Pass: Saison, XP, Stufen, Belohnungen, Missionen und Boosts. Zahlen in pass-config.js.
// Spielstand: save.pass (neuer Schlüssel im Spielstand, alte Spielstände bekommen ihn beim Laden).
import { PASS, REWARDS, DAILY, WEEKLY, BOOSTS, TITLES } from './pass-config.js?v=20261220011149';
import { EVENTS } from './config.js?v=20261220011149';
import { rpc } from './online.js?v=20261220011149';
import { earn } from './coins.js?v=20261220011149';

const DAY = 86400000;
let season = null;                // { id, start (ms), end (ms) } – vom Server oder Fallback
let seasonFromServer = false;     // erst wenn der Server die Saison bestätigt hat, darf ein Saisonwechsel den Fortschritt zurücksetzen

export function seasonInfo() {
  if (!season) { const s = Date.parse(PASS.fallback.start); season = { id: PASS.fallback.id, start: s, end: s + PASS.days * DAY }; }
  return season;
}
/** Saison und Premium vom Server holen (Supabase: autobahn_pass_status) */
export async function syncPass(save) {
  const p = save.profile;
  try {
    const r = p.pid && p.token ? await rpc('autobahn_pass_status', { p_player: p.pid, p_secret: p.token }) : await rpc('autobahn_season_get', {});
    if (r && r.id && r.starts_at) {
      season = { id: r.id, start: Date.parse(r.starts_at), end: Date.parse(r.ends_at) };
      seasonFromServer = true;
      const st = passOf(save);
      if (r.premium && st.premium !== season.id) st.premium = season.id;
    }
  } catch { /* offline oder Server noch ohne Pass – Fallback-Saison */ }
  return seasonInfo();
}

const shift = (t = Date.now()) => new Date(t - PASS.resetHour * 3600000);
const dayKey = (t) => { const d = shift(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const weekKey = (t) => { const d = shift(t); const wd = (d.getDay() + 6) % 7; const m = new Date(d.getFullYear(), d.getMonth(), d.getDate() - wd); return `${m.getFullYear()}-${m.getMonth() + 1}-${m.getDate()}`; };
export const nextDaily = () => { const d = shift(); const n = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, PASS.resetHour); return n.getTime() - Date.now() + 0; };

/** Pass-Teil des Spielstands, bei neuer Saison (oder Neustart per Befehl) zurückgesetzt */
export function passOf(save) {
  const s = seasonInfo(), key = `${s.id}@${s.start}`;
  let p = save.pass;
  if (p && typeof p === 'object' && p.key !== key) {
    // gleiche Saison (nur anderes Startdatum, z. B. Fallback vs. Server) oder Server noch nicht gefragt: Fortschritt behalten
    const sameSeason = typeof p.key === 'string' && p.key.split('@')[0] === s.id;
    if (sameSeason || !seasonFromServer) { if (sameSeason) p.key = key; p.claimed ||= { f: [], p: [] }; p.boosts ||= {}; p.active ||= {}; return p; }
  }
  if (!p || typeof p !== 'object' || p.key !== key) {
    const keep = p && typeof p === 'object' ? p : {};
    p = save.pass = {
      key, xp: 0, claimed: { f: [], p: [] }, bonus: 0,
      premium: keep.premium || null,                      // Premium gilt je Saison-ID (bleibt bei einem Neustart erhalten)
      boosts: { xp: 0, cr: 0, puffer: 0, start: 0, chance: 0 }, active: { xp: 0, cr: 0, puffer: 0, start: 0, chance: 0 },
      titles: Array.isArray(keep.titles) ? keep.titles : [], soon: Array.isArray(keep.soon) ? keep.soon : [],
      missions: null,
    };
  }
  p.claimed ||= { f: [], p: [] }; p.boosts ||= {}; p.active ||= {};
  return p;
}
export const isPremium = (save) => passOf(save).premium === seasonInfo().id;

// ---------------------------------------------------------------- Stufen
export function levelOf(xp) {
  let lvl = 0, need = PASS.xpFor(1), rest = xp;
  while (lvl < PASS.tiers && rest >= need) { rest -= need; lvl++; need = PASS.xpFor(lvl + 1); }
  return { lvl, into: lvl < PASS.tiers ? rest : rest, need: lvl < PASS.tiers ? need : PASS.bonusEvery };
}
export const totalXp = () => { let t = 0; for (let i = 1; i <= PASS.tiers; i++) t += PASS.xpFor(i); return t; };
export function bonusOpen(save) { const p = passOf(save); return Math.max(0, Math.floor((p.xp - totalXp()) / PASS.bonusEvery) - p.bonus); }

export function rewardText(r) {
  if (!r) return '';
  if (r.t === 'cr') return `${r.n.toLocaleString('de-DE')} Münzen`;
  if (r.t === 'boost') return BOOSTS[r.k].name;
  if (r.t === 'title') return `Titel „${TITLES[r.k]}“`;
  if (r.t === 'soon') return r.name;
  if (r.t === 'multi') return r.list.map(rewardText).join(' + ');
  return r.k;
}

/** Belohnung abholen. track: 'f' (gratis) oder 'p' (premium) */
export function claim(save, tier, track, apply) {
  const p = passOf(save), lv = levelOf(p.xp).lvl;
  if (tier < 1 || tier > PASS.tiers || lv < tier || p.claimed[track].includes(tier)) return null;
  if (track === 'p' && !isPremium(save)) return null;
  const r = REWARDS[tier - 1][track === 'f' ? 0 : 1];
  p.claimed[track].push(tier);
  give(save, r, apply);
  return r;
}
export function claimBonus(save) {
  const n = bonusOpen(save);
  if (!n) return 0;
  passOf(save).bonus += n;
  earn(save, 'pass', n * PASS.bonusCr, 'bonus');
  return n * PASS.bonusCr;
}
function give(save, r, apply) {
  const p = passOf(save);
  if (r.t === 'multi') { for (const x of r.list) give(save, x, apply); return; }
  if (r.t === 'cr') earn(save, 'pass', r.n, 'stufe');
  else if (r.t === 'car') { if (!save.cars.owned.includes(r.k)) save.cars.owned.push(r.k); }
  else if (r.t === 'banner' || r.t === 'frame') { save.cosmetics ||= { banner: 'asphalt', frame: 'schlicht', gifts: [] }; const id = `${r.t}:${r.k}`; if (!save.cosmetics.gifts.includes(id)) save.cosmetics.gifts.push(id); }
  else if (r.t === 'title') { if (!p.titles.includes(r.k)) p.titles.push(r.k); }
  else if (r.t === 'boost') p.boosts[r.k] = (p.boosts[r.k] || 0) + 1;
  else if (r.t === 'soon') { if (!p.soon.includes(r.k)) p.soon.push(r.k); }
  if (apply) apply(r);
}
/** Stufen, die abgeholt werden können */
export function claimable(save) {
  const p = passOf(save), lv = levelOf(p.xp).lvl, prem = isPremium(save);
  let n = 0;
  for (let t = 1; t <= lv; t++) { if (!p.claimed.f.includes(t)) n++; if (prem && !p.claimed.p.includes(t)) n++; }
  return n + bonusOpen(save);
}

// ---------------------------------------------------------------- Missionen
const evOk = (save, ev) => !ev || (save.career?.meters || 0) >= EVENTS.list[ev].unlockKm * 1000;
function pick(pool, n, save, exclude = []) {
  const ok = pool.filter((m) => evOk(save, m.ev) && !exclude.includes(m.id));
  const out = [];
  while (out.length < n && ok.length) out.push(ok.splice(Math.floor(Math.random() * ok.length), 1)[0]);
  return out.map((m) => ({ id: m.id, prog: 0, done: false }));
}
export function missionsOf(save) {
  const p = passOf(save), d = dayKey(), w = weekKey();
  let m = p.missions;
  if (!m || typeof m !== 'object') m = p.missions = {};
  if (m.day !== d) { m.day = d; m.daily = pick(DAILY, PASS.dailyCount, save); m.swapped = false; }
  if (m.week !== w) { m.week = w; m.weekly = pick(WEEKLY, PASS.weeklyCount, save); m.days = []; }
  return m;
}
export const defOf = (id) => DAILY.find((x) => x.id === id) || WEEKLY.find((x) => x.id === id);
/** eine Tagesmission einmal am Tag tauschen */
export function swapDaily(save, i) {
  const m = missionsOf(save);
  if (m.swapped || !m.daily[i] || m.daily[i].done) return false;
  const nw = pick(DAILY, 1, save, m.daily.map((x) => x.id));
  if (!nw.length) return false;
  m.daily[i] = nw[0]; m.swapped = true;
  return true;
}

// ---------------------------------------------------------------- Fahrt verbuchen
/** r: Zusammenfassung der Fahrt (main.js). Gibt Textzeilen für die Ergebnis-Karte zurück. */
export function addRun(save, r, boostXp, trackXp = 0) {
  const p = passOf(save), X = PASS.xp, lines = [];
  const lvl0 = levelOf(p.xp).lvl;
  let xp = r.km * X.km * (r.ghost ? X.ghostKm : 1) + (r.knapp || 0) * X.knapp + (r.haarscharf || 0) * X.haarscharf
    + (r.abgehaengt || 0) * X.abgehaengt + (r.events || 0) * X.event + (r.rtw || 0) * X.rettungsgasse
    + (r.duelWins || 0) * X.duelWin + (r.duelLosses || 0) * X.duelLoss;
  xp = Math.round(xp * (boostXp ? 2 : 1));
  const sbXp = boostXp ? 0 : Math.max(0, Math.round(trackXp || 0));   // Streckenbonus „Doppelte XP“: nur das Zeitfenster, höchstens Faktor 2 insgesamt
  xp += sbXp;
  // Missionen
  const m = missionsOf(save);
  if (!m.days.includes(m.day)) { m.days.push(m.day); r.days = 1; }
  let mxp = 0;
  const step = (list, isDaily) => {
    for (const it of list) {
      if (it.done) continue;
      const d = defOf(it.id), v = Number(r[d.m]) || 0;
      if (d.agg === 'max') it.prog = Math.max(it.prog, v);
      else if (d.agg === 'count') it.prog += v >= d.min ? 1 : 0;
      else it.prog += v;
      if (it.prog >= d.goal) {
        it.done = true; mxp += d.xp; lines.push(`Mission erledigt: ${d.txt} (+${d.xp} XP)`);
        if (isDaily) { r.dailies = (r.dailies || 0) + 1; }
      }
    }
  };
  step(m.daily, true);
  step(m.weekly, false);
  if (r.dailies) step(m.weekly.filter((it) => defOf(it.id).m === 'dailies'), false);   // Tagesmissionen zählen für die Woche
  p.xp += xp + mxp;
  if (xp > 0) lines.unshift(`Battle Pass: +${(xp + mxp).toLocaleString('de-DE')} XP${boostXp ? ' (XP-Boost ×2)' : sbXp ? ` (davon ${sbXp.toLocaleString('de-DE')} durch Doppelte XP)` : ''}`);
  const lvl1 = levelOf(p.xp).lvl;
  if (lvl1 > lvl0) lines.push(`Pass-Stufe ${lvl1} erreicht!`);
  return lines;
}

// ---------------------------------------------------------------- Boosts
export function activateBoost(save, k) {
  const p = passOf(save);
  if (!(p.boosts[k] > 0)) return false;
  p.boosts[k]--;
  p.active[k] = (p.active[k] || 0) + BOOSTS[k].runs;
  return true;
}
/** zu Beginn einer Fahrt: welche Boosts gelten (und je eine Fahrt verbrauchen) */
export function beginRun(save, allowUnfair) {
  const p = passOf(save), out = {};
  for (const k of Object.keys(BOOSTS)) {
    if (!(p.active[k] > 0)) continue;
    if (BOOSTS[k].unfair && !allowUnfair) continue;          // 1v1: keine Vorteile
    out[k] = true; p.active[k]--;
  }
  return out;
}
