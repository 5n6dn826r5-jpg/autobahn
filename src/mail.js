// Postfach (Punkt 49): Spielneuigkeiten, Systemhinweise, Freundesnachrichten (Anfragen, geteilte Fahrten) und echte
// Geschenke. Lesen und Abholen sind getrennt. Geschenke werden vom Server genau einmal je Transaktion vergeben
// (online.js applyGift); die Abholung zeigt die Lieferung und markiert sie auf dem Server (giftShown).
import { giftsOf, rpc } from './online.js?v=20261221031050';

// echte Hinweise zu diesem Spielstand (keine Werbung, keine erfundenen Ereignisse)
export const NEWS = [
  { id: 'n-zeitrennen-1', date: '2026-12-21', kind: 'news', title: 'Neuer Modus: Zeitrennen', text: '5 km gegen die Uhr: Du startest mit 40 s, jedes der vier Tore schenkt 12 s. Fahre allein, gegen deine Bestzeit oder gegen die geteilte Fahrt eines Freundes.', act: { screen: 'zeitrennen', label: 'Zum Zeitrennen' } },
  { id: 'n-welten-1', date: '2026-12-21', kind: 'news', title: 'Fünf Strecken', text: 'Neben der Autobahn fährst du jetzt über den Alpenpass, durch Tokyo Bay, um den Dünenring und durch den Red Canyon.', act: { screen: 'welten', label: 'Strecke wählen' } },
  { id: 'n-erfolge-1', date: '2026-12-21', kind: 'news', title: '105 Erfolge', text: '21 Reihen mit je fünf Stufen. Auf Stufe V gibt es einen Profiltitel. Bisherige Fahrten zählen mit.', act: { screen: 'erfolge', label: 'Erfolge ansehen' } },
  { id: 's-windschatten-1', date: '2026-12-21', kind: 'system', title: 'Windschatten und Baustellen', text: 'Bleib 12 bis 36 m hinter einem Auto, bis die blaue Anzeige voll ist, und schere dann in eine freie Spur aus: kurz bis zu 12 km/h mehr. Baustellen kündigen sich 800 m vorher an.' },
];

export const mailOf = (save) => {
  const m = save.mail && typeof save.mail === 'object' ? save.mail : (save.mail = {});
  if (!m.read || typeof m.read !== 'object') m.read = {};
  if (!Array.isArray(m.log)) m.log = [];
  return m;
};
export const isRead = (save, id) => !!mailOf(save).read[id];
export function markRead(save, id) { const m = mailOf(save); if (!m.read[id]) { m.read[id] = Date.now(); return true; } return false; }
/** abgeholtes Geschenk für den Verlauf merken (nach der Lieferung) */
export function logGift(save, item) {
  const m = mailOf(save);
  if (!item || !item.tx || m.log.some((x) => x.tx === item.tx)) return;
  m.log.unshift({ tx: item.tx, at: Date.now(), coins: item.coins || 0, diamonds: item.diamonds || 0, cars: item.cars || [], items: item.items || [] });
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
  try {
    const fl = await rpc('autobahn_friends_list', auth);
    out.requests = (Array.isArray(fl) ? fl : []).filter((f) => f.status === 'pending' && f.dir === 'in');
  } catch (e) { out.err = e.status === 404 ? 'setup' : 'offline'; }
  try {
    const gi = await rpc('autobahn_ghost_inbox', auth);
    out.ghosts = Array.isArray(gi) ? gi : [];
  } catch (e) { if (!out.err) out.err = e.status === 404 ? 'setup' : 'offline'; }
  return (friendCache = out);
}
export const friendMailCached = () => friendCache;

/** alle Nachrichten mit Zustand (neueste zuerst) */
export function mailItems(save) {
  const list = [];
  for (const g of giftsOf(save).pending) list.push({ id: `gift:${g.tx}`, kind: 'gift', date: g.at, gift: g, claimable: true });
  for (const f of friendCache.requests) list.push({ id: `fr:${f.id}`, kind: 'friend', date: f.seen || null, friend: f });
  for (const g of friendCache.ghosts) list.push({ id: `gh:${g.id}`, kind: 'ghost', date: g.at, ghost: g });
  for (const n of NEWS) list.push({ ...n, id: n.id, news: true });
  for (const l of mailOf(save).log) list.push({ id: `gift:${l.tx}`, kind: 'gift', date: new Date(l.at).toISOString(), gift: l, claimed: true });
  return list.map((x) => ({ ...x, read: x.claimable ? false : isRead(save, x.id) }));
}
/** roter Punkt: nur bei relevantem Ungelesenem (abholbare Geschenke, neue Anfragen und Fahrten, ungelesene Neuigkeiten) */
export const mailUnread = (save) => mailItems(save).filter((x) => !x.read && !x.claimed).length;
