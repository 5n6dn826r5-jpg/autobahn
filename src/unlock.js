// Freischaltungen (Punkt 50): eine gemeinsame Inszenierung für Auto, Lack, Titel, Rahmen, Banner und Abzeichen.
// Zeigt nur, was bereits gutgeschrieben und gespeichert ist; die Warteschlange liegt im Spielstand (save.unlockQ),
// Schliessen, Überspringen oder ein Neustart vergeben nichts erneut. Mehrere Belohnungen werden gebündelt.
import { framed } from './cosmetics.js?v=20261231023038';
import { avatarMarkup } from './profile.js?v=20261231023038';
import { PASS_PAINTS } from './optik.js?v=20261231023038';
import { writeSave } from './save.js?v=20261231023038';
import { reducedMotion } from './prefs.js?v=20261231023038';
import { t, th } from './i18n.js?v=20261231023038';

// Gezeigt wird über die gemeinsame Warteschlange im Hauptmenü (meldungen.js): sie meldet sich hier an und ruft zeige()
let tor = null, instanz = null;
export const freischaltungen = {
  anmelden(anstossen) { tor = anstossen; },
  bereit: () => !!instanz && !instanz.active && instanz.pending() > 0,
  zeige: () => (instanz ? instanz.zeige() : false),
};

export const RARITY_COL = { common: '#b9c1cc', rare: '#5ddfff', epic: '#ff2b43', legend: '#ffcc4a' };
const KINDS = ['car', 'paint', 'title', 'frame', 'banner', 'badge'];
const seltenheit = (r) => (RARITY_COL[r] ? t(`unlock.rarity.${r}`) : '');
const art = (k) => t(KINDS.includes(k) ? `unlock.kind.${k}` : 'unlock.kind.other');
/** name, text und src eines Eintrags: { key, werte } (erscheint in der gewählten Sprache; Werte dürfen selbst { key, werte } sein)
 *  oder fertiger Text (Eigennamen und Einträge aus älteren Spielständen) */
const wort = (v) => (v && typeof v === 'object' ? (v.key ? t(v.key, Object.fromEntries(Object.entries(v.werte || {}).map(([k, x]) => [k, x && typeof x === 'object' ? () => wort(x) : x]))) : '') : String(v ?? ''));
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const unlockQ = (save) => (Array.isArray(save.unlockQ) ? save.unlockQ : (save.unlockQ = []));
/** bestätigte Freischaltungen anstellen (je id nur einmal) */
export function enqueueUnlocks(save, items) {
  const q = unlockQ(save);
  for (const it of items) if (it && it.id && !q.some((x) => x.id === it.id)) q.push(it);
  if (q.length > 40) q.splice(0, q.length - 40);
}

export function createUnlock({ stage, sound, save, onGarage, onProfile }) {
  let el = null, idx = 0, list = [];
  const visual = (it) => {
    const col = RARITY_COL[it.rarity] || RARITY_COL.common;
    if (it.kind === 'car') return `<img class="ulcar" src="assets/cars/${esc(it.car)}.webp" alt="">`;
    if (it.kind === 'paint') {
      const fx = PASS_PAINTS[it.ref] && PASS_PAINTS[it.ref].fx, hex = fx ? `#${fx.hex.toString(16).padStart(6, '0')}` : '#333';
      const pe = fx && fx.pearl ? `#${fx.pearl.toString(16).padStart(6, '0')}` : col;
      return `<div class="ulpaint"><img class="ulcar" src="assets/cars/${esc(it.car)}.webp" alt=""><i style="background:radial-gradient(circle at 35% 30%, ${pe}, ${hex} 62%)"></i></div>`;
    }
    if (it.kind === 'frame') return `<div class="ulframe">${framed(avatarMarkup(save.profile.name, save.profile.avatar), it.ref, 'ulfr')}</div>`;
    if (it.kind === 'banner') return `<div class="ulbanner dcard bn-${esc(it.ref)}"><b${save.profile.name ? ' translate="no"' : ''}>${save.profile.name ? esc(save.profile.name) : th('profile.card.unnamed')}</b></div>`;
    if (it.kind === 'title') return `<div class="ultitle">${esc(wort(it.text || it.name))}</div>`;
    return `<div class="ulbadge" style="--c:${col}"><b>${esc(it.tier || '')}</b></div>`;
  };
  function render() {
    const it = list[idx], col = RARITY_COL[it.rarity] || RARITY_COL.common;
    const go = th(it.kind === 'car' || it.kind === 'paint' ? 'unlock.viewInGarage' : 'unlock.viewInProfile');
    el.style.setProperty('--rc', col);
    el.innerHTML = `<div class="ulcard" role="document">
        <div class="ulpulse" aria-hidden="true"></div>
        ${list.length > 1 ? `<small class="ulcount">${idx + 1} / ${list.length}</small>` : ''}
        <small class="ulkind">${th('unlock.kindRarity', { kind: () => art(it.kind), rarity: () => seltenheit(it.rarity) })}</small>
        <div class="ulobj">${visual(it)}</div>
        <h2 id="ultitle">${esc(wort(it.name))}</h2>
        ${it.src ? `<p class="ulsrc">${esc(wort(it.src))}</p>` : ''}
        <div class="ulbtns"><button class="carbtn go" data-next>${th(idx < list.length - 1 ? 'common.next' : 'unlock.done')}</button><button class="carbtn" data-go>${go}</button></div>
        ${list.length > 1 && idx < list.length - 1 ? `<button class="ulskip" data-skip>${th('unlock.skipAll')}</button>` : ''}
      </div>`;
    el.classList.toggle('still', reducedMotion(save));
    el.querySelector('[data-next]').focus({ preventScroll: true });
    sound?.play('record', { gain: 0.35 });
  }
  function finish(target) {
    const shown = new Set((target ? list.slice(0, idx + 1) : list).map((x) => x.id));
    save.unlockQ = unlockQ(save).filter((x) => !shown.has(x.id));    // gesehen: aus der Warteschlange, nichts wird erneut vergeben
    writeSave(save);
    el.classList.remove('show');
    const e = el; el = null; list = [];
    setTimeout(() => e.remove(), 200);
    if (target && target.kind) (target.kind === 'car' || target.kind === 'paint' ? onGarage : onProfile)?.(target);
    if (target && tor && unlockQ(save).length) tor();      // der Rest folgt, sobald das Hauptmenü wieder frei ist
  }
  return instanz = {
    get active() { return !!el; },
    /** ausblenden ohne als gesehen zu markieren (z. B. wenn eine Fahrt startet); erscheint später erneut */
    hide() { if (!el) return; const e = el; el = null; list = []; e.remove(); },
    pending: () => unlockQ(save).length,
    /** anstellen: erscheint, sobald das Hauptmenü frei ist und nichts Wichtigeres wartet */
    show() { if (!tor) return this.zeige(); if (unlockQ(save).length) tor(); return false; },
    /** zeigt die Freischaltungen gebündelt (nur aus der Warteschlange) */
    zeige() {
      if (el || !unlockQ(save).length) return false;
      list = unlockQ(save).slice(0, 12); idx = 0;
      el = document.createElement('div');
      el.id = 'hounlock'; el.setAttribute('data-ui', ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ultitle');
      stage.appendChild(el);
      try { render(); } catch (err) {   // nie eine leere, unsichtbare Ebene stehen lassen
        console.warn('Freischaltung nicht darstellbar', err);
        el.remove(); el = null; save.unlockQ = []; writeSave(save); return false;
      }
      requestAnimationFrame(() => el && el.classList.add('show'));
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        e.stopPropagation();
        if (b.dataset.skip !== undefined) return finish(null);
        if (b.dataset.go !== undefined) return finish(list[idx]);
        if (idx < list.length - 1) { idx++; render(); } else finish(null);
      });
      return true;
    },
  };
}
