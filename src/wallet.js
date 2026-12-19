// HIGHWAY OVERDOSE – gemeinsame Guthabenleiste (Münzen, Diamanten; im Hauptmenü zusätzlich Rekord).
// Eine Komponente für alle Menüs: gleiches Markup, gleicher Datenzugriff, eine Aktualisierung für alle sichtbaren Leisten.
// Datenquelle wird einmal mit setup() verbunden (Spielstand für Münzen, Shop-Konto für Diamanten).

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
let src = { coins: () => 0, diamonds: () => null, best: () => 0 };
let navFn = null;
let last = '';

const TROPHY = '<svg class="ho-icon" viewBox="0 0 24 24" fill="none" stroke="#e1e7f2" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v5a6 6 0 0 1-12 0zM6 5H2v1c0 3 2 5 5 5M18 5h4v1c0 3-2 5-5 5M12 14v4m-5 3h10m-8 0 1-3h4l1 3"/></svg>';

/**
 * Markup einer Leiste.
 * record: Rekordfeld davor (nur Hauptmenü). locked: nur Anzeige ohne Aktion (Pause, Ergebnis, laufendes Match). id: optionale Element-ID.
 */
export function walletHTML({ record = false, locked = false, id = '' } = {}) {
  const cur = (k, cls, label, tab) => `<button type="button" class="ho-stat ${cls}" data-ui data-shop="${tab}" data-w="${k}"${locked ? ' disabled aria-disabled="true"' : ''}>
      <i class="ho-icon" aria-hidden="true"></i>
      <span class="ho-text" aria-hidden="true"><span>${label}</span><b data-wv="${k}">–</b></span>
      ${locked ? '' : '<span class="ho-plus" aria-hidden="true"></span>'}
    </button>`;
  return `<div${id ? ` id="${id}"` : ''} class="ho-wallet${record ? '' : ' two'}${locked ? ' locked' : ''}" data-wallet>
    ${record ? `<div class="ho-stat ho-record" role="group" aria-label="Rekord">${TROPHY}<span class="ho-text"><span>Rekord</span><b data-wv="best">0</b></span></div>` : ''}
    ${cur('coins', 'ho-coins', 'Münzen', 'tauschen')}${cur('gems', 'ho-gems', 'Diamanten', 'kaufen')}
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
    e.textContent = n == null ? '–' : k === 'best' || !short ? fmt(n) : compact(n);
  });
  const fits = () => !els.some((x) => x.scrollWidth > x.clientWidth + 1);
  const scale = (k) => w.style.setProperty('--ho-fs', String(k));
  text(false);
  let ok = false;
  if (w.offsetParent !== null || w.getClientRects().length) {
    for (const k of [1, 0.93, 0.86]) { scale(k); if (fits()) { ok = true; break; } }
    if (!ok) { scale(1); text(true); if (!fits()) scale(0.86); }
  }
  const lock = w.classList.contains('locked');
  const c = w.querySelector('[data-w="coins"]'), g = w.querySelector('[data-w="gems"]');
  if (c) c.setAttribute('aria-label', `Münzen: ${fmt(v.coins)}${lock ? '' : '. Münzen tauschen'}`);
  if (g) g.setAttribute('aria-label', v.gems == null ? `Diamanten: nicht verfügbar${lock ? '' : '. Diamanten kaufen'}` : `Diamanten: ${fmt(v.gems)}${lock ? '' : '. Diamanten kaufen'}`);
  const r = w.querySelector('.ho-record');
  if (r) r.setAttribute('aria-label', `Rekord: ${fmt(v.best)}`);
}

const values = () => {
  let gems = null;
  try { gems = src.diamonds(); } catch { gems = null; }
  return { coins: Math.max(0, Math.round(src.coins() || 0)), gems: gems == null ? null : Math.round(gems), best: Math.round(src.best() || 0) };
};

/** alle Leisten im Dokument (oder in root) neu füllen */
export function paintWallets(root = document) {
  const v = values();
  last = `${v.coins}|${v.gems}|${v.best}`;
  root.querySelectorAll('[data-wallet]').forEach((w) => paintOne(w, v));
}

/** Datenquelle und Navigation verbinden; nav(tab, button, event) entscheidet, wohin der Tipp führt */
export function setupWallets({ coins, diamonds, best, nav }) {
  src = { coins, diamonds, best: best || (() => 0) };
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
    if (`${v.coins}|${v.gems}|${v.best}` !== last) paintWallets();
  }, 300);
}
