// HIGHWAY OVERDOSE – Kaufen mit Münzen: ein Weg für alle Artikel.
// Vorschau, Bestätigung, Abbuchung und Buchung (Beleg) lesen denselben Preis aus preise.js. Weicht der Preis zwischen
// Anzeige und Bestätigung ab, wird NICHT gebucht: Der Dialog zeigt den neuen Betrag und fragt noch einmal.
import { preisVon, KATALOG_VERSION } from './preise.js?v=20261229210611';
import { spend, serverKatalog } from './coins.js?v=20261229210611';
import { writeSave } from './save.js?v=20261229210611';
import { th, roh } from './i18n.js?v=20261229210611';

const liste = (ids) => (Array.isArray(ids) ? ids : [ids]);

/** Summe der aktuellen Preise; null = mindestens eine Kennung ist unbekannt */
export function summe(ids) {
  let n = 0;
  for (const id of liste(ids)) { const p = preisVon(id); if (!(p > 0)) return null; n += p; }
  return n;
}

/** Artikel schon im Besitz? Nitro und Kennzeichen kann man mehrfach kaufen */
function gehoert(save, id) {
  const [art, a, b, c] = String(id).split(':'), k = (key) => (save.custom && save.custom[key]) || {};
  if (art === 'car') return save.cars.owned.includes(a);
  if (art === 'tune') { const s = save.tuning && save.tuning[a] && save.tuning[a][b]; return !!s && s.lvl >= +c; }
  if (art === 'kit') return !!k(b).kit && k(b).kit.owned.includes(a);
  if (art === 'optik') return a === 'tint' ? !!k(c).tint && k(c).tint.owned.includes(b) : !!k(b)[{ lack: 'paintUnlock', felgen: 'rimUnlock', boost: 'boostUnlock', unterboden: 'glowUnlock' }[a]];
  return false;
}

/**
 * Münzen abbuchen, je Artikel eine Buchung mit Kennung und Katalogversion. gezeigt = bestätigter Betrag.
 * Vorher wird gespeichert: Das übernimmt Käufe aus einem zweiten Fenster, und ohne Speicher wird nichts abgebucht.
 * Gibt { ok, preis, ops } oder { ok: false, err: 'preis' | 'geld' | 'version' | 'artikel' | 'speichern' | 'besitz', preis } zurück; ohne ok ist nichts gebucht.
 */
export function zahle(save, ids, gezeigt) {
  const preis = summe(ids);
  if (!preis) return { ok: false, err: 'artikel', preis: 0 };
  if (serverKatalog() > KATALOG_VERSION) return { ok: false, err: 'version', preis };
  if (gezeigt !== preis) return { ok: false, err: 'preis', preis };
  if (!writeSave(save)) return { ok: false, err: 'speichern', preis };
  if (liste(ids).some((id) => gehoert(save, id))) return { ok: false, err: 'besitz', preis };
  if (save.coins < preis) return { ok: false, err: 'geld', preis };
  const ops = liste(ids).map((id) => spend(save, preisVon(id), id, { v: KATALOG_VERSION }));
  save.stats.coinsSpent = (save.stats.coinsSpent || 0) + preis;
  return { ok: true, preis, ops };
}

const html = (v) => (typeof v === 'function' ? v() : v);
const FEHLER = { geld: 'buy.error.coins', besitz: 'buy.error.owned', speichern: 'buy.error.save' };
/**
 * Bestätigung: Preis, Guthaben, Guthaben danach. h = { save, modal, closeModal, crTxt }.
 * o = { titel, name (HTML), ids, vor (HTML vor der Rechnung), knopf, buche(preis) → { ok, err }, fertig() }
 * titel und knopf: HTML (th) oder Funktion, die es liefert
 * buche() gibt das Ergebnis von zahle() weiter und trägt die Ware ein.
 */
export function kaufDialog(h, o, hinweis = '') {
  const preis = summe(o.ids), have = h.save.coins;
  if (!preis) return;
  const reicht = have >= preis;
  h.modal(`<div class="buyconf"><h3>${html(o.titel)}</h3><p class="bname">${o.name}</p>${o.vor || ''}
      ${hinweis ? `<p class="tuinfo bneu" role="alert">${hinweis}</p>` : ''}
      <dl><dt>${th('buy.label.price')}</dt><dd data-preis="${preis}">${h.crTxt(preis)}</dd><dt>${th('buy.label.balance')}</dt><dd>${h.crTxt(have)}</dd>${reicht
    ? `<dt>${th('buy.label.after')}</dt><dd>${h.crTxt(have - preis)}</dd>` : `<dt>${th('buy.label.missing')}</dt><dd>${h.crTxt(preis - have)}</dd>`}</dl>
      <button class="carbtn buy wide" data-buy ${reicht ? '' : 'disabled'}>${th('buy.action.withPrice', { action: () => roh(html(o.knopf) || th('buy.action.buy')), price: () => roh(h.crTxt(preis)) })}</button><button class="carbtn wide" data-close>${th('common.cancel')}</button></div>`, (m) => {
    let fertig = false;                                             // mehrfaches Tippen bucht nicht doppelt
    m.querySelector('[data-buy]').addEventListener('click', () => {
      if (fertig) return;
      fertig = true;
      const r = o.buche(preis) || { ok: false };
      h.closeModal();
      if (r.ok) { o.fertig(); return; }
      if (r.err === 'preis') kaufDialog(h, o, th('buy.error.priceChanged'));
      else if (r.err === 'version') h.modal(`<div class="buyconf"><h3>${th('buy.version.title')}</h3><p class="tuinfo">${th('buy.version.text')}</p>
        <button class="carbtn go wide" data-neu>${th('buy.version.reload')}</button><button class="carbtn wide" data-close>${th('common.later')}</button></div>`, (x) => x.querySelector('[data-neu]').addEventListener('click', () => location.reload()));
      else h.modal(`<div class="buyconf"><h3>${th('buy.error.title')}</h3><p class="tuinfo">${th(FEHLER[r.err] || 'buy.error.unavailable')}</p>
        <button class="carbtn wide" data-close>${th('common.ok')}</button></div>`);
    });
  });
}

/** Der Server hat eine Buchung wegen eines falschen Preises abgelehnt: Die Münzen sind wieder da, der Artikel geht zurück.
 *  Nur für Buchungen aus diesem Katalog (Meta v). Früher gekaufte Artikel sind davon nie betroffen. */
export function nimmZurueck(save, id) {
  const [art, a, b, c] = String(id).split(':');
  const cust = (k) => (save.custom && save.custom[k]) || null;
  if (art === 'car') {
    if (a === 'golf' || !save.cars.owned.includes(a)) return false;
    save.cars.owned = save.cars.owned.filter((k) => k !== a);
    if (save.cars.selected === a) save.cars.selected = 'golf';
    return true;
  }
  if (art === 'tune') {
    const s = save.tuning && save.tuning[a] && save.tuning[a][b];
    if (!s || s.lvl !== +c) return false;                             // eine höhere Stufe ist bezahlt: Besitz geht vor (coins.js meldet die neueste zuerst)
    s.lvl = +c - 1; s.on = Math.min(s.on, s.lvl);
    return true;
  }
  if (art === 'kit') {
    const k = cust(b) && cust(b).kit, plus = cust(b) && cust(b).kitPlus;
    if (!k || !(k.owned.includes(a) || (Array.isArray(plus) && plus.includes(a)))) return false;      // nur noch in der Sicherung: Eine ältere Fassung hat kit bereinigt
    k.owned = k.owned.filter((x) => x !== a); k.on = k.on.filter((x) => x !== a);
    if (Array.isArray(plus)) cust(b).kitPlus = plus.filter((x) => x !== a);      // Sicherung der neuen Teile (bodykit.js)
    return true;
  }
  if (art === 'optik') {
    const k = cust(a === 'tint' ? c : b);
    if (!k) return false;
    if (a === 'lack') { k.paintUnlock = false; k.fx = null; }
    else if (a === 'felgen') { k.rimUnlock = false; k.rimFx = null; }
    else if (a === 'boost') { k.boostUnlock = false; k.boost = null; }
    else if (a === 'unterboden') { k.glowUnlock = false; if (k.ug) k.ug.on = false; }
    else if (a === 'tint' && k.tint) { k.tint.owned = k.tint.owned.filter((x) => x !== b); if (k.tint.sel === b) k.tint.sel = 'keine'; }
    return true;
  }
  if (art === 'nitro') { save.nitro = Math.max(0, (save.nitro || 0) - Number(a)); return true; }
  return false;                                                     // Kennzeichen bleibt: die alte Kennung ist evtl. schon vergeben
}
