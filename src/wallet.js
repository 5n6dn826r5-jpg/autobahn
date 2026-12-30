// HIGHWAY OVERDOSE – gemeinsame Guthabenleiste: Münzen, Diamanten, Nitro (Vorlage HO-Nitro-Shop).
// Eine Komponente für alle Menüs: gleiches Markup, gleicher Datenzugriff, eine Aktualisierung für alle sichtbaren Leisten.
// Datenquelle wird einmal mit setup() verbunden (Spielstand für Münzen, Shop-Konto für Diamanten).
import { t, th, zahl, dez, beiWechsel } from './i18n.js?v=20261230043120';
let src = { coins: () => 0, diamonds: () => null, nitro: () => 0 };
let navFn = null;
let last = '';
const NAME = { coins: 'common.currency.coins', gems: 'common.currency.diamonds', nitro: 'common.currency.nitro' };
// Vorlesetext je Knopf: [nur Betrag, Betrag und Aktion]
const ANSAGE = { coins: ['wallet.aria.coins', 'wallet.aria.coinsAction'], gems: ['wallet.aria.diamonds', 'wallet.aria.diamondsAction'], nitro: ['wallet.aria.nitro', 'wallet.aria.nitroAction'] };

/**
 * Markup einer Leiste: Münzen (→ Shop „Münzen“), Diamanten (→ „Diamanten“), Nitro (→ „Nitro“).
 * locked: nur Anzeige ohne Aktion (Pause, Ergebnis, laufendes Match). id: optionale Element-ID.
 */
export function walletHTML({ locked = false, id = '' } = {}) {
  const cur = (k, cls, tab) => `<button type="button" class="ho-stat ${cls}" data-ui data-shop="${tab}" data-w="${k}"${locked ? ' disabled aria-disabled="true"' : ''}>
      <i class="ho-icon" aria-hidden="true"></i>
      <span class="ho-text" aria-hidden="true"><span>${th(NAME[k])}</span><b data-wv="${k}">–</b></span>
      ${locked ? '' : '<span class="ho-plus" aria-hidden="true"></span>'}
    </button>`;
  return `<div${id ? ` id="${id}"` : ''} class="ho-wallet${locked ? ' locked' : ''}" data-wallet>
    ${cur('coins', 'ho-coins', 'tauschen')}${cur('gems', 'ho-gems', 'kaufen')}${cur('nitro', 'ho-nitro', 'nitro')}
  </div>`;
}

function compact(n) {
  const f = (v, key) => t(key, { n: () => dez(v, 0, v >= 100 ? 0 : 1) });
  return n >= 1e9 ? f(n / 1e9, 'wallet.compact.billion') : n >= 1e6 ? f(n / 1e6, 'wallet.compact.million') : zahl(n);
}

/** eine Leiste füllen: erst alle Zahlen gemeinsam etwas kleiner, erst dann einheitlich kompakt; voller Wert bleibt im Namen */
function paintOne(w, v) {
  const els = [...w.querySelectorAll('[data-wv]')];
  if (!els.length) return;
  const text = (short) => els.forEach((e) => {
    const k = e.dataset.wv, n = v[k];
    e.textContent = n == null ? '–' : k === 'nitro' || !short ? zahl(n) : compact(n);
  });
  const fits = () => !els.some((x) => x.scrollWidth > x.clientWidth + 1);
  const scale = (k) => w.style.setProperty('--ho-fs', String(k));
  text(false);
  let ok = false;
  if (w.offsetParent !== null || w.getClientRects().length) {
    for (const k of [1, 0.93, 0.86]) { scale(k); if (fits()) { ok = true; break; } }
    if (!ok) { text(true); for (const k of [1, 0.86, 0.74, 0.62, 0.5]) { scale(k); if (fits()) break; } }      // kleinere Stufen nur bei großer Systemschrift
  }
  const lock = w.classList.contains('locked');
  for (const [k, [nur, mitAktion]] of Object.entries(ANSAGE)) {
    const b = w.querySelector(`[data-w="${k}"]`);
    if (b) b.setAttribute('aria-label', t(lock ? nur : mitAktion, { n: v[k] == null ? () => t('wallet.unavailable') : v[k] }));
  }
}

const values = () => {
  let gems = null;
  try { gems = src.diamonds(); } catch { gems = null; }
  return { coins: Math.max(0, Math.round(src.coins() || 0)), gems: gems == null ? null : Math.round(gems), nitro: Math.max(0, Math.round(src.nitro() || 0)) };
};

/** alle Leisten im Dokument (oder in root) neu füllen */
let spaeter = 0;
export function paintWallets(root = document) {
  // Während des Starts liegt der Ladebildschirm darüber; jede Messung würde das ganze Layout erzwingen. Einmal im ersten Bild danach reicht
  if (!window.__booted) { spaeter ||= requestAnimationFrame(() => { spaeter = 0; paintWallets(); }); return; }
  const v = values();
  last = `${v.coins}|${v.gems}|${v.nitro}`;
  root.querySelectorAll('[data-wallet]').forEach((w) => paintOne(w, v));
}

/** Datenquelle und Navigation verbinden; nav(tab, button, event) entscheidet, wohin der Tipp führt */
export function setupWallets({ coins, diamonds, nitro, nav }) {
  src = { coins, diamonds, nitro: nitro || (() => 0) };
  navFn = nav;
  let letzterTipp = 0;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wallet] button[data-shop]');
    if (!b || b.disabled || !navFn) return;
    e.preventDefault(); e.stopPropagation();
    const now = performance.now();
    if (now - letzterTipp < 500) return;                    // keine doppelte Navigation
    letzterTipp = now;
    navFn(b.dataset.shop, b, e);
  }, true);
  addEventListener('resize', () => paintWallets());
  beiWechsel(() => {                                       // Leisten leben über das ganze Spiel: Namen neu setzen, Zahlen neu einpassen
    document.querySelectorAll('[data-wallet] [data-w]').forEach((b) => { const l = b.querySelector('.ho-text>span'); if (l) l.textContent = t(NAME[b.dataset.w]); });
    paintWallets();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paintWallets()).catch(() => {});
  // Sicherheitsnetz: jede Änderung an Münzen oder Diamanten (Belohnung, Tausch, Sync …) erscheint sofort, ohne Buchung durch die Leiste
  setInterval(() => {
    const v = values();
    if (`${v.coins}|${v.gems}|${v.nitro}` !== last) paintWallets();
  }, 300);
}
