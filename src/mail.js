// Postfach (Punkt 49): Spielneuigkeiten, Systemhinweise, Freundesnachrichten (Anfragen, geteilte Fahrten) und echte
// Geschenke. Geschenke werden vom Server genau einmal je Transaktion vergeben und beim Eintreffen gutgeschrieben (online.js applyGift).
// „Ansehen“ zeigt nur noch die Lieferung und markiert sie auf dem Server (giftShown). Gelesen und angesehen sind getrennte Zustände.
// Eigene Nachrichten zu diesem Spielstand (nachgereichte Belohnungen) liegen in save.mail.post = { id: { at, title, text, act, msg } }.
// msg = { title, text, label } mit Schlüssel und Werten für den Sprachkatalog; title/text/act.label daneben sind der Fertigtext von damals
// (ältere Nachrichten haben nur ihn, ältere Spielversionen lesen nur ihn). lohn = nachgereichter Aufgabenlohn, Text macht missions.js (lohnPost).
import { giftsOf, rpc } from './online.js?v=20261230044944';
import { TT, ttKey } from './timetrial.js?v=20261230044944';
import { WORLD_IDS } from './worlds.js?v=20261230044944';
import { DRAFT } from './config.js?v=20261230044944';
import { lohnPost } from './missions.js?v=20261230044944';
import { t, gibts, dez, zahl } from './i18n.js?v=20261230044944';

// echte Hinweise zu diesem Spielstand (keine Werbung, keine erfundenen Ereignisse)
export const NEWS = [
  { id: 'n-zeitrennen-1', date: '2026-12-21', kind: 'news', get title() { return t('mail.news.timeTrial.title'); }, get text() { return t('mail.news.timeTrial.text', { start: TT.startS, bonus: TT.bonusS }); }, act: { screen: 'zeitrennen', get label() { return t('mail.action.timeTrial'); } } },
  { id: 'n-welten-1', date: '2026-12-21', kind: 'news', get title() { return t('mail.news.worlds.title'); }, get text() { return t('mail.news.worlds.text'); }, act: { screen: 'welten', get label() { return t('mail.action.worlds'); } } },
  { id: 'n-erfolge-1', date: '2026-12-21', kind: 'news', get title() { return t('mail.news.achievements.title'); }, get text() { return t('mail.news.achievements.text'); }, act: { screen: 'erfolge', get label() { return t('mail.action.achievements'); } } },
  { id: 's-windschatten-1', date: '2026-12-21', kind: 'system', get title() { return t('mail.news.slipstream.title'); }, get text() { return t('mail.news.slipstream.text', { min: DRAFT.gapMin, max: DRAFT.gapMax, plus: DRAFT.plusKmh, distance: () => t('common.unit.m', { n: zahl(1200) }) }); } },
];

export const mailOf = (save) => {
  const m = save.mail && typeof save.mail === 'object' ? save.mail : (save.mail = {});
  if (!m.read || typeof m.read !== 'object') m.read = {};
  m.log = Array.isArray(m.log) ? m.log.filter((x) => x && typeof x.tx === 'string') : [];
  return m;
};
const postVon = (save) => { const p = mailOf(save).post; return p && typeof p === 'object' && !Array.isArray(p) ? p : {}; };
const POST_MAX = 20;
export const hatPost = (save, id) => !!postVon(save)[id];
/** Text einer Nachricht aus { key, werte }. Werte: Zahl, Zeichenkette, wieder { key, werte } oder eine Aufzählung { liste: […], mit: ' · ' }.
 *  Unbekannter Schlüssel (Stand aus einer anderen Spielversion) oder keiner: der Fertigtext alt. */
function textVon(x, alt = '') {
  if (!x || typeof x !== 'object' || typeof x.key !== 'string' || !gibts(x.key)) return alt;
  return t(x.key, Object.fromEntries(Object.entries(x.werte && typeof x.werte === 'object' ? x.werte : {}).map(([k, v]) => [k, wertVon(v)])));
}
function wertVon(v) {
  if (typeof v === 'number' || typeof v === 'string') return v;
  if (!v || typeof v !== 'object') return '';
  if (Array.isArray(v.liste)) return () => v.liste.map((y) => { const w = wertVon(y); return typeof w === 'function' ? w() : typeof w === 'number' ? dez(w, 0, 2) : w; }).join(typeof v.mit === 'string' ? v.mit : ', ');
  return () => textVon(v);
}
const istObj = (x) => !!x && typeof x === 'object';
/** Nachricht zu diesem Spielstand ablegen, je id genau einmal. title, text und act.label: { key, werte } (siehe textVon) oder Fertigtext.
 *  act: { screen, label } oder leer. lohn: Liste für lohnPost. Speichern macht der Aufrufer */
export function postLegen(save, { id, title, text, act = null, lohn = null }) {
  const p = postVon(save);
  if (!id || p[id]) return false;
  mailOf(save).post = p;
  const fest = (x) => (istObj(x) ? textVon(x) : String(x)), msg = {};
  for (const [k, x] of [['title', title], ['text', text], ['label', act && act.label]]) if (istObj(x)) msg[k] = x;
  p[id] = { at: Date.now(), title: fest(title), text: fest(text), ...(act ? { act: msg.label ? { ...act, label: fest(act.label) } : act } : {}), ...(Object.keys(msg).length ? { msg } : {}), ...(Array.isArray(lohn) && lohn.length ? { lohn } : {}) };
  for (const k of Object.keys(p).sort((a, b) => (p[b].at || 0) - (p[a].at || 0)).slice(POST_MAX)) delete p[k];
  return true;
}
export const isRead = (save, id) => !!mailOf(save).read[id];
export function markRead(save, id) { const m = mailOf(save); if (!m.read[id]) { m.read[id] = Date.now(); return true; } return false; }
/** angesehenes Geschenk für den Verlauf merken (nach der Lieferung); seit: Tag der Gutschrift */
export function logGift(save, item) {
  const m = mailOf(save);
  if (item && item.tx) markRead(save, `gift:${item.tx}`);
  if (!item || !item.tx || m.log.some((x) => x.tx === item.tx)) return;
  m.log.unshift({ tx: item.tx, at: Date.now(), ...(item.at ? { seit: item.at } : {}), coins: item.coins || 0, diamonds: item.diamonds || 0, cars: item.cars || [], items: item.items || [] });
  m.log.length = Math.min(m.log.length, 30);
}

let friendCache = { at: 0, requests: [], ghosts: [], err: null };
/** Freundesnachrichten vom Server (Anfragen, geteilte Fahrten); offline oder ohne Einrichtung: ehrlich leer mit Hinweis */
export async function loadFriendMail(save, force = false) {
  const p = save.profile;
  if (!p.token || !p.name) return (friendCache = { at: Date.now(), requests: [], ghosts: [], err: 'profil' });
  if (!force && Date.now() - friendCache.at < 60000) return friendCache;
  const auth = { p_player: p.pid, p_secret: p.token };
  const out = { at: Date.now(), requests: [], ghosts: [], err: null };
  const zu = new Set((save.blocked || []).map((b) => b.driver));      // blockierte Spieler: keine Anfragen, keine Fahrten
  try {
    const fl = await rpc('autobahn_friends_list', auth);
    out.requests = (Array.isArray(fl) ? fl : []).filter((f) => f.status === 'pending' && f.dir === 'in' && !zu.has(String(f.id)));
  } catch (e) { out.err = e.status === 404 ? 'setup' : 'offline'; }
  try {
    const gi = await rpc('autobahn_ghost_inbox', auth);
    out.ghosts = (Array.isArray(gi) ? gi : []).filter((g) => g && !(g.by && zu.has(String(g.by.id))) && WORLD_IDS.some((w) => ttKey(w) === g.key));      // nur Fahrten, gegen die man noch fahren kann
  } catch (e) { if (!out.err) out.err = e.status === 404 ? 'setup' : 'offline'; }
  return (friendCache = out);
}
export const friendMailCached = () => friendCache;

/** alle Nachrichten mit Zustand (neueste zuerst) */
export function mailItems(save) {
  const list = [];
  for (const g of giftsOf(save).pending) list.push({ id: `gift:${g.tx}`, kind: 'gift', date: g.at, gift: g, claimable: true });
  for (const f of friendCache.requests) list.push({ id: `fr:${f.id}`, kind: 'friend', date: f.at || null, friend: f });
  for (const g of friendCache.ghosts) list.push({ id: `gh:${g.id}`, kind: 'ghost', date: g.at, ghost: g });
  for (const n of NEWS) list.push({ ...n, id: n.id, news: true });
  for (const [id, x] of Object.entries(postVon(save))) if (x && (x.title || x.msg)) {
    const m = x.msg && typeof x.msg === 'object' ? x.msg : {}, l = Array.isArray(x.lohn) ? lohnPost(x.lohn.filter(istObj)) : null;
    const title = l ? l.title : textVon(m.title, x.title), text = l ? l.text : textVon(m.text, x.text || ''), label = l ? l.label : textVon(m.label, x.act && x.act.label);
    list.push({ id, kind: 'system', date: new Date(Number(x.at) || 0).toISOString(), title, text, act: x.act ? (label === x.act.label ? x.act : { ...x.act, label }) : null });
  }
  for (const l of mailOf(save).log) list.push({ id: `gift:${l.tx}`, kind: 'gift', date: l.seit || new Date(l.at).toISOString(), gift: l, claimed: true });
  const rang = (x) => (x.claimable || x.kind === 'friend' ? Infinity : Date.parse(x.date) || 0);      // Offenes zuerst, danach das Neueste
  list.sort((a, b) => (rang(a) === rang(b) ? 0 : rang(b) - rang(a)));
  return list.map((x) => ({ ...x, read: isRead(save, x.id) }));
}
/** roter Punkt: nur bei relevantem Ungelesenem (neue Geschenke, Anfragen, Fahrten, Neuigkeiten und eigene Nachrichten) */
export const mailUnread = (save) => mailItems(save).filter((x) => !x.read && !x.claimed).length;
