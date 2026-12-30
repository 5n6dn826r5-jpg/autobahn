// Battle Pass: Saison, XP, Stufen, Belohnungen, Missionen und Boosts. Zahlen in pass-config.js.
// Spielstand: save.pass (neuer Schlüssel im Spielstand, alte Spielstände bekommen ihn beim Laden).
import { t } from './i18n.js?v=20261230034800';
import { PASS, REWARDS, SAISONS, saisonConfig, BOOSTS, titelText, extraText, extraBekannt, verbinde } from './pass-config.js?v=20261230034800';
import { EVENTS } from './config.js?v=20261230034800';
import { rpc } from './online.js?v=20261230034800';
import { earn } from './coins.js?v=20261230034800';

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
    const rest = (o) => ({ xp: 0, cr: 0, puffer: 0, start: 0, chance: 0, ...(o && typeof o === 'object' ? o : {}) });   // erspielte Boosts bleiben
    p = save.pass = {
      key, xp: 0, claimed: { f: [], p: [] }, bonus: 0,
      premium: keep.premium || null,                      // Premium gilt je Saison-ID (bleibt bei einem Neustart erhalten)
      boosts: rest(keep.boosts), active: rest(keep.active),
      titles: Array.isArray(keep.titles) ? keep.titles : [], soon: Array.isArray(keep.soon) ? keep.soon : [],
      missions: null,
    };
    if (typeof keep.key === 'string' && keep.xp > 0) nachreichen(save, keep);
  }
  p.claimed ||= { f: [], p: [] }; p.boosts ||= {}; p.active ||= {};
  return p;
}
/** Saisonwechsel: erreichte, aber nicht abgeholte Belohnungen der alten Saison gehen nicht verloren (jede genau einmal) */
function nachreichen(save, alt) {
  const id = alt.key.split('@')[0], lv = levelOf(alt.xp).lvl, texte = [], posten = [];
  const da = { f: (alt.claimed && alt.claimed.f) || [], p: (alt.claimed && alt.claimed.p) || [] };
  for (const track of alt.premium === id ? ['f', 'p'] : ['f']) {
    for (let t = 1; t <= lv; t++) if (!da[track].includes(t)) { const r = REWARDS[t - 1][track === 'f' ? 0 : 1]; for (const x of einzeln(r)) posten.push({ ...x, stufe: t, spur: track, neu: !vorhanden(save, x) }); give(save, r, null, `pass:${id}:${t}:${track}`); texte.push(rewardText(r)); }
  }
  for (let n = (alt.bonus || 0) + 1; n <= Math.floor((alt.xp - totalXp()) / PASS.bonusEvery); n++) { earn(save, 'pass', PASS.bonusCr, `pass:${id}:bonus:${n}`); texte.push(t('common.amount.coins', { count: PASS.bonusCr })); posten.push({ t: 'cr', n: PASS.bonusCr }); }
  if (texte.length) save.pass.nachgereicht = { saison: id, liste: texte.slice(0, 120), posten };   // zum Anzeigen (nimmNachgereicht)
}
const einzeln = (r) => (r.t === 'multi' ? r.list.flatMap(einzeln) : [r]);
/** gehört die Belohnung schon dem Spieler? Dann wird sie nicht noch einmal gefeiert */
function vorhanden(save, r) {
  if (r.t === 'car') return save.cars.owned.includes(r.k);
  if (r.t === 'banner' || r.t === 'frame') return !!(save.cosmetics && save.cosmetics.gifts || []).includes(`${r.t}:${r.k}`);
  if (r.t === 'title') return ((save.pass && save.pass.titles) || []).includes(r.k);
  return false;
}
/** nachgereichte Belohnungen genau einmal zum Anzeigen entnehmen: { saison, liste, posten: [{ t, k, n, name, stufe, spur, neu }] } oder null. Speichern macht der Aufrufer */
export function nimmNachgereicht(save) {
  const n = save.pass && save.pass.nachgereicht;
  if (!n) return null;
  delete save.pass.nachgereicht;
  const posten = Array.isArray(n.posten) ? n.posten : [];
  return Array.isArray(n.liste) && n.liste.length ? { ...n, ...(posten.length ? { liste: nachText(posten) } : {}), posten } : null;
}
/** dieselbe Liste in der aktuellen Sprache (gespeichert ist der Text von damals): was zu einer Stufe gehört, steht zusammen */
function nachText(posten) {
  const l = [];
  for (const r of posten) { const v = l[l.length - 1]; if (r.stufe && v && v[0].stufe === r.stufe && v[0].spur === r.spur) v.push(r); else l.push([r]); }
  return l.slice(0, 120).map((g) => verbinde('pass.reward.both', g, rewardText));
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
  if (r.t === 'cr') return t('common.amount.coins', { count: r.n });
  if (r.t === 'boost') return BOOSTS[r.k].name;
  if (r.t === 'title') return t('pass.named.title', { name: () => titelText(r.k) });
  if (r.t === 'soon') return extraBekannt(r.k) ? extraText(r.k).voll : r.name;
  if (r.t === 'multi') return verbinde('pass.reward.both', r.list, rewardText);
  return r.k;
}

/** Belohnung abholen. track: 'f' (gratis) oder 'p' (premium) */
export function claim(save, tier, track, apply) {
  const p = passOf(save), lv = levelOf(p.xp).lvl;
  if (tier < 1 || tier > PASS.tiers || lv < tier || p.claimed[track].includes(tier)) return null;
  if (track === 'p' && !isPremium(save)) return null;
  const r = REWARDS[tier - 1][track === 'f' ? 0 : 1];
  p.claimed[track].push(tier);
  give(save, r, apply, `pass:${seasonInfo().id}:${tier}:${track}`);
  return r;
}
export function claimBonus(save) {
  const n = bonusOpen(save);
  if (!n) return 0;
  const p = passOf(save);
  for (let i = 0; i < n; i++) { p.bonus += 1; earn(save, 'pass', PASS.bonusCr, `pass:${seasonInfo().id}:bonus:${p.bonus}`); }   // je Kiste eine Buchung (Servergrenze 50.000 je Buchung)
  return n * PASS.bonusCr;
}
/** ref: Beleg für die Münzbuchung, je Saison, Stufe und Spur eindeutig */
function give(save, r, apply, ref) {
  const p = passOf(save);
  if (r.t === 'multi') { for (const x of r.list) give(save, x, apply, ref); return; }
  if (r.t === 'cr') earn(save, 'pass', r.n, ref);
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
const evOk = (save, ev) => !ev || (EVENTS.list[ev] && (save.career?.meters || 0) >= EVENTS.list[ev].unlockKm * 1000);
const machbar = (save, m) => evOk(save, m.ev) && (!m.best || (save.career?.bestRunMeters || 0) >= m.best * 1000)
  && (!m.vmax || (save.stats?.topSpeed || 0) >= m.vmax) && (!m.duell || (save.career?.matches1v1 || 0) > 0);
/** n Missionen ziehen; weg: Kennungen, die nicht kommen sollen, belegt: schon vergebene Messgrößen (nur mit Abwechslung) */
function pick(pool, n, save, { weg = [], abwechslung = false, belegt = [] } = {}) {
  let ok = pool.filter((m) => machbar(save, m) && !weg.includes(m.id));
  const out = [], da = new Set(belegt);
  while (out.length < n) {
    const wahl = abwechslung ? ok.filter((m) => !da.has(m.m)) : ok;
    if (!wahl.length) break;
    const m = wahl[Math.floor(Math.random() * wahl.length)];
    out.push(m); da.add(m.m); ok = ok.filter((x) => x !== m);
  }
  // Ziel, Text und XP stehen in der Mission: eine begonnene ändert sich auch durch ein Update nicht
  return out.map((m) => ({ id: m.id, prog: 0, done: false, def: { ...m } }));
}
export function missionsOf(save) {
  const p = passOf(save), d = dayKey(), w = weekKey();
  let m = p.missions;
  if (!m || typeof m !== 'object') m = p.missions = {};
  const K = saisonConfig(seasonInfo().id), gestern = Array.isArray(m.daily) ? m.daily.map((x) => x.id) : [];
  if (m.day !== d || !Array.isArray(m.daily)) { m.day = d; m.daily = pick(K.daily, PASS.dailyCount, save, { abwechslung: K.abwechslung, weg: K.abwechslung ? gestern : [] }); m.swapped = false; }
  if (m.week !== w || !Array.isArray(m.weekly)) { m.week = w; m.weekly = pick(K.weekly, PASS.weeklyCount, save, { abwechslung: K.abwechslung }); m.days = []; }
  m.days ||= [];
  return m;
}
const ALLE = Object.values(SAISONS).flatMap((k) => [...k.daily, ...k.weekly]);
/** Angaben zu einer Mission (Kennung oder Eintrag aus dem Spielstand). Eine unbekannte Kennung gibt einen Platzhalter, nie undefined */
export function defOf(x) {
  const d = x && typeof x === 'object' && x.def && x.def.m ? x.def : null, id = d ? d.id : x && typeof x === 'object' ? x.id : x, k = ALLE.find((q) => q.id === id);
  // gespeicherte Mission: Ziel und XP aus dem Spielstand, Text aus dem Katalog mit diesen Zahlen. Der gespeicherte Text bleibt für ältere Spielversionen und unbekannte Missionen
  if (d) return k && k.m === d.m && k.agg === d.agg ? { ...d, get txt() { return Reflect.get(k, 'txt', d); } } : d;
  return k || { id: String((x && x.id) || x), get txt() { return t('pass.mission.gone'); }, m: '', goal: 1, xp: 0 };
}
/** eine Tagesmission einmal am Tag tauschen */
export function swapDaily(save, i) {
  const m = missionsOf(save);
  if (m.swapped || !m.daily[i] || m.daily[i].done) return false;
  const K = saisonConfig(seasonInfo().id), bleibt = m.daily.filter((_, j) => j !== i).map((x) => defOf(x).m);
  const nw = pick(K.daily, 1, save, { weg: m.daily.map((x) => x.id), abwechslung: K.abwechslung, belegt: bleibt });
  if (!nw.length) return false;
  m.daily[i] = nw[0]; m.swapped = true;
  return true;
}

// ---------------------------------------------------------------- Fahrt verbuchen
/** r: Zusammenfassung der Fahrt (main.js). Gibt Textzeilen für die Ergebnis-Karte zurück. */
export function addRun(save, run, boostXp, trackXp = 0) {
  const r = { ...run };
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
      const d = defOf(it), v = Number(r[d.m]) || 0;
      if (d.agg === 'max') it.prog = Math.max(it.prog, v);
      else if (d.agg === 'count') it.prog += v >= d.min ? 1 : 0;
      else it.prog += v;
      if (it.prog >= d.goal) {
        it.done = true; mxp += d.xp; lines.push(t('pass.run.missionDone', { mission: () => d.txt, xp: d.xp }));
        if (isDaily) { r.dailies = (r.dailies || 0) + 1; }
      }
    }
  };
  step(m.daily, true);
  step(m.weekly, false);                                   // enthält die eben erledigten Tagesmissionen (r.dailies) genau einmal
  p.xp += xp + mxp;
  if (xp > 0) lines.unshift(boostXp ? t('pass.run.xpBoosted', { xp: xp + mxp }) : sbXp ? t('pass.run.xpDouble', { xp: xp + mxp, bonus: sbXp }) : t('pass.run.xp', { xp: xp + mxp }));
  const lvl1 = levelOf(p.xp).lvl;
  if (lvl1 > lvl0) lines.push(t('pass.run.levelUp', { n: lvl1 }));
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
