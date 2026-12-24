// Profiltitel aus Battle Pass, Meisterschaft (Punkt 11) und Erfolgen (Punkt 23). Der Name wird nur aus dem Schlüssel
// gelesen, damit auch Titel anderer Fahrer (öffentliches Profil) richtig erscheinen.
import { TITLES } from './pass-config.js?v=20261224111855';
import { ACHV_ROWS } from './erfolge-data.js?v=20261224111855';
import { CARS } from './garage.js?v=20261224111855';
import { masteryOf } from './mastery.js?v=20261224111855';

const carName = (k) => (CARS.find((c) => c.key === k) || {}).name || null;
/** Anzeigename eines Titels (leer, wenn unbekannt) */
export function titleText(key) {
  if (!key || typeof key !== 'string') return '';
  if (TITLES[key]) return TITLES[key];
  let m = /^title\.ho\.([a-z0-9_]+)$/.exec(key);
  if (m) return (ACHV_ROWS.find((r) => r.metric === m[1]) || {}).name || '';
  m = /^title\.m\.([a-z0-9_]+)\.(5|9)$/.exec(key);
  if (m && carName(m[1])) return `${carName(m[1])}-${m[2] === '9' ? 'Experte' : 'Fahrer'}`;
  return '';
}
/** alle freigeschalteten Titel dieses Spielstands */
export function ownedTitles(save) {
  const out = [];
  for (const k of save.pass?.titles || []) if (TITLES[k]) out.push({ key: k, src: 'Battle Pass' });
  for (const k of save.cars?.owned || []) {
    const l = masteryOf(save, k).lvl;
    if (l >= 5 && carName(k)) out.push({ key: `title.m.${k}.5`, src: 'Meisterschaft' });
    if (l >= 9 && carName(k)) out.push({ key: `title.m.${k}.9`, src: 'Meisterschaft' });
  }
  for (const r of ACHV_ROWS) if (save.achv?.got?.[r.ids[4]]) out.push({ key: `title.ho.${r.metric}`, src: 'Erfolg' });
  return out.map((t) => ({ ...t, text: titleText(t.key) }));
}
