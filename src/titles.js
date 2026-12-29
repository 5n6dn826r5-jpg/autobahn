// Profiltitel aus Battle Pass, Meisterschaft (Punkt 11) und Erfolgen (Punkt 23). Der Name wird nur aus dem Schlüssel
// gelesen, damit auch Titel anderer Fahrer (öffentliches Profil) richtig erscheinen.
import { t } from './i18n.js?v=20261229103705';
import { TITLES, titelText } from './pass-config.js?v=20261229103705';
import { ACHV_ROWS } from './erfolge-data.js?v=20261229103705';
import { CARS } from './garage.js?v=20261229103705';
import { masteryOf, autoTitel } from './mastery.js?v=20261229103705';

const carName = (k) => (CARS.find((c) => c.key === k) || {}).name || null;
/** Anzeigename eines Titels in der gewählten Sprache (leer, wenn unbekannt). Gespeichert wird immer der Schlüssel */
export function titleText(key) {
  if (!key || typeof key !== 'string') return '';
  if (TITLES[key]) return titelText(key);
  let m = /^title\.ho\.([a-z0-9_]+)$/.exec(key);
  if (m) return (ACHV_ROWS.find((r) => r.metric === m[1]) || {}).name || '';
  m = /^title\.m\.([a-z0-9_]+)\.(5|9)$/.exec(key);
  if (m && carName(m[1])) return autoTitel(carName(m[1]), Number(m[2]));
  return '';
}
/** alle freigeschalteten Titel dieses Spielstands */
export function ownedTitles(save) {
  const out = [];
  for (const k of save.pass?.titles || []) if (TITLES[k]) out.push({ key: k, src: t('titles.source.pass') });
  for (const k of save.cars?.owned || []) {
    const l = masteryOf(save, k).lvl;
    if (l >= 5 && carName(k)) out.push({ key: `title.m.${k}.5`, src: t('titles.source.mastery') });
    if (l >= 9 && carName(k)) out.push({ key: `title.m.${k}.9`, src: t('titles.source.mastery') });
  }
  for (const r of ACHV_ROWS) if (save.achv?.got?.[r.ids[4]]) out.push({ key: `title.ho.${r.metric}`, src: t('titles.source.achievement') });
  return out.map((x) => ({ ...x, text: titleText(x.key) }));
}
