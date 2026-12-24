// HIGHWAY OVERDOSE – gemeinsame Guthabenleiste: Münzen, Diamanten, Nitro (Vorlage HO-Nitro-Shop).
// Eine Komponente für alle Menüs: gleiches Markup, gleicher Datenzugriff, eine Aktualisierung für alle sichtbaren Leisten.
// Datenquelle wird einmal mit setup() verbunden (Spielstand für Münzen, Shop-Konto für Diamanten).

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
let src = { coins: () => 0, diamonds: () => null, nitro: () => 0 };
let navFn = null;
let last = '';

/**
 * Markup einer Leiste: Münzen (→ Shop „Münzen“), Diamanten (→ „Diamanten“), Nitro (→ „Nitro“).
 * locked: nur Anzeige ohne Aktion (Pause, Ergebnis, laufendes Match). id: optionale Element-ID.
 */
export function walletHTML({ locked = false, id = '' } = {}) {
  const cur = (k, cls, label, tab) => `<button type="button" class="ho-stat ${cls}" data-ui data-shop="${tab}" data-w="${k}"${locked ? ' disabled aria-disabled="true"' : ''}>
      <i class="ho-icon" aria-hidden="true"></i>
      <span class="ho-text" aria-hidden="true"><span>${label}</span><b data-wv="${k}">–</b></span>
      ${locked ? '' : '<span class="ho-plus" aria-hidden="true"></span>'}
    </button>`;
  return `<div${id ? ` id="${id}"` : ''} class="ho-wallet${locked ? ' locked' : ''}" data-wallet>
    ${cur('coins', 'ho-coins', 'Münzen', 'tauschen')}${cur('gems', 'ho-gems', 'Diamanten', 'kaufen')}${cur('nitro', 'ho-nitro', 'Nitro', 'nitro')}
  </div>`;
}

function compact(n) {
  const f = (v, u) => `${v.toLocaleString('de-DE', { maximumFractionDigits: v >= 100 ? 0 : 1 })} ${u}`;
  return n >= 1e9 ? f(n / 1e9, 'Mrd.') : n >= 1e6 ? f(n / 1e6, 'Mio.') : fmt(n);
}

/** eine Leiste füllen: erst alle Zahlen gemeinsam etwas kleiner, erst dann einheitlich kompakt; voller Wert bleibt im Namen */
function paintOne(w, v) {
  const els = [...w.querySelectorAll('[data-wv]')];
  if (!els.length) return;
  const text = (short) => els.forEach((e) => {
    const k = e.dataset.wv, n = v[k];
    e.textContent = n == null ? '–' : k === 'nitro' || !short ? fmt(n) : compact(n);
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
  const name = { coins: ['Münzen', 'Münzen tauschen'], gems: ['Diamanten', 'Diamanten kaufen'], nitro: ['Nitro-Kanister', 'Nitro kaufen'] };
  for (const [k, [label, act]] of Object.entries(name)) {
    const b = w.querySelector(`[data-w="${k}"]`);
    if (b) b.setAttribute('aria-label', `${label}: ${v[k] == null ? 'nicht verfügbar' : fmt(v[k])}${lock ? '' : `. ${act}`}`);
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
  let t = 0;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-wallet] button[data-shop]');
    if (!b || b.disabled || !navFn) return;
    e.preventDefault(); e.stopPropagation();
    const now = performance.now();
    if (now - t < 500) return;                              // keine doppelte Navigation
    t = now;
    navFn(b.dataset.shop, b, e);
  }, true);
  addEventListener('resize', () => paintWallets());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => paintWallets()).catch(() => {});
  // Sicherheitsnetz: jede Änderung an Münzen oder Diamanten (Belohnung, Tausch, Sync …) erscheint sofort, ohne Buchung durch die Leiste
  setInterval(() => {
    const v = values();
    if (`${v.coins}|${v.gems}|${v.nitro}` !== last) paintWallets();
  }, 300);
}
