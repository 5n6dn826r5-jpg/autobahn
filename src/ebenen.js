// Ebenenwächter: ein Ort für alle Fenster, Karten und Vollbild-Seiten.
// Die oberste Ebene bekommt den Fokus, alles darunter ist inaktiv (inert), Tab läuft im Kreis,
// Escape und „Zurück“ (Browser, Android) schließen genau eine Ebene. In der Fahrt führt „Zurück“ in die Pause.
// Ebenen anderer Module werden nur beobachtet (TAFEL), nicht umgebaut.
import { t, beiWechsel } from './i18n.js?v=20261231023038';

const sichtbar = (e) => !!e && e.getClientRects().length > 0;
/** auch nicht durchsichtig oder ausgeblendet: nur solche Elemente dürfen den Fokus zurückbekommen */
const brauchbar = (e) => sichtbar(e) && (!e.checkVisibility || e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true }));
/** schließt über den vorhandenen Knopf der Ebene: der erste sichtbare aus der Liste */
const tippe = (...wahl) => (el) => {
  for (const s of wahl) { const b = el.querySelector(s); if (b && !b.disabled && sichtbar(b)) { b.click(); return true; } }
  return false;
};

// sel: Element · an: Klasse, die „offen“ bedeutet · zu: schließen · selbst: führt Fokus, Tab und Escape schon selbst
// seite: Menüleiste bleibt bedienbar · fest: lässt sich nicht wegdrücken · raus: „Zurück“ verlässt das Spiel
const TAFEL = [
  { sel: '#sprachmenue', get name() { return t('language.title'); }, zu: (el) => { const b = el.querySelector('[data-ab]') || el.querySelector('[data-zu]'); b.click(); return true; } },
  { sel: '#sprachhinweis', get name() { return t('language.setting'); }, zu: tippe('[data-weiter]') },
  { sel: '.rv-modal', get name() { return t('system.layer.rival'); }, zu: tippe('[data-a="x"]', '[data-a="ok"]') },
  { sel: '.tt-modal', an: 'show', get name() { return t('system.layer.intro'); }, zu: tippe('[data-a="no"]', '[data-a="close"]', '[data-a="ok"]', '[data-a="skip"]') },
  { sel: '#ttour', get name() { return t('system.layer.menuTour'); }, zu: tippe('.tt-bend') },
  { sel: '#rivals', get name() { return t('rivals.page.title'); }, zu: tippe('.rv-x') },
  { sel: '#gate', get name() { return t('system.layer.install'); }, raus: true },
  { sel: '#passreveal', an: 'on', get name() { return t('system.layer.reward'); }, zu: tippe('[data-r="weiter"]') },
  { sel: '#delivery', get name() { return t('system.layer.delivery'); }, zu: tippe('.dl-next', '[data-close-d]', '.dl-skip') },
  { sel: '#onboard', get name() { return t('system.layer.driverProfile'); }, fest: true },
  { sel: '#duel', get name() { return t('duel.title'); }, zu: tippe('[data-back]', '.dclose', '[data-x]') },
  { sel: '.hoc', get name() { return t('crash.aria.result'); }, selbst: true },
  { sel: '#hounlock', an: 'show', get name() { return t('system.layer.unlock'); }, zu: tippe('[data-skip]', '[data-next]') },
  { sel: '#dailypop', get name() { return t('tasks.daily.title'); }, selbst: true, zu: tippe('[data-later]') },
  { sel: '#ttres', an: 'show', get name() { return t('mode.timetrial.name'); }, zu: tippe('[data-done]') },
  { sel: '#adminpin', an: 'show', get name() { return t('system.layer.controlRoom'); }, zu: tippe('[data-n="x"]') },
  { sel: '#pause', an: 'show', get name() { return t('pause.title'); }, zu: tippe('#presume') },
  { sel: '#modal', an: 'show', get name() { return t('common.notice'); } },
  { sel: '#gluecksrad', an: 'show', get name() { return t('shop.wheel.title'); }, zu: tippe('[data-listezu]', '[data-radzu]') },
  { sel: '#screen', an: 'open', get name() { return t('system.layer.menu'); }, seite: true },
];
const ALLE = TAFEL.map((t) => t.sel).join(',');
const FOKUS = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * stage: Spielbühne · schliessen: { '#modal': fn(el) … } eigene Schließwege je Ebene
 * fahrt: { aktiv() → läuft gerade eine Fahrt, zurueck() → true, wenn „Zurück“ dort etwas bewirkt hat }
 * wechsel(oberste|null): wird nach jeder Änderung gerufen
 */
export function createEbenen({ stage, schliessen = {}, fahrt, wechsel }) {
  const offen = (t, el) => !el.hidden && (!t.an || el.classList.contains(t.an)) && sichtbar(el);
  const rang = (el) => [el.parentElement === document.body ? 1 : 0, Number(getComputedStyle(el).zIndex) || 0];
  /** alle offenen Ebenen, oberste zuerst */
  function liste() {
    const l = [];
    for (const el of document.querySelectorAll(ALLE)) {
      const t = TAFEL.find((x) => el.matches(x.sel));
      if (t && offen(t, el)) l.push({ t, el, r: rang(el) });
    }
    return l.map((x, i) => ({ ...x, i })).sort((a, b) => b.r[0] - a.r[0] || b.r[1] - a.r[1] || b.i - a.i);
  }
  const oberste = () => liste()[0] || null;

  // ---------- darunter alles inaktiv ----------
  const gesperrt = new Set();
  function sperren(o) {
    const neu = new Set();
    if (o) {
      for (let e = o.el; e && e !== document.body && e.parentElement; e = e.parentElement) {
        for (const g of e.parentElement.children) {
          if (g === e || !(g instanceof HTMLElement) || /^(SCRIPT|STYLE|LINK|TEMPLATE)$/.test(g.tagName)) continue;
          if (g.matches('[aria-live],[role="status"],[role="alert"]')) continue;          // kurze Meldungen bleiben hörbar
          if (o.t.seite && g.id !== 'title') continue;                                     // Vollbild-Seite: nur der Startbildschirm darunter
          neu.add(g);
        }
      }
    }
    for (const g of [...gesperrt]) if (!neu.has(g)) { g.inert = false; gesperrt.delete(g); }
    for (const g of neu) if (!g.inert) { g.inert = true; gesperrt.add(g); }
  }

  // ---------- Fokus hinein und zurück ----------
  const woher = new Map();            // Ebene → Element, das vorher den Fokus hatte
  const kasten = (o) => (o.t.sel === '#modal' ? o.el.querySelector('.mcard') : o.el);
  function benennen(o) {
    const k = kasten(o);
    if (!k.hasAttribute('role')) k.setAttribute('role', o.t.seite ? 'region' : 'dialog');
    if (!o.t.seite && !k.hasAttribute('aria-modal')) k.setAttribute('aria-modal', 'true');
    if (!k.hasAttribute('aria-labelledby') && (!k.hasAttribute('aria-label') || k.dataset.ename)) {
      const h = k.querySelector('h1,h2,h3');
      k.setAttribute('aria-label', (h && h.textContent.trim()) || o.t.name); k.dataset.ename = '1';
    }
  }
  // Sprachwechsel: selbst gesetzte Namen offener Ebenen neu setzen (Fokus und Reihenfolge bleiben)
  beiWechsel(() => queueMicrotask(() => { for (const o of liste()) { const k = kasten(o); if (k && k.dataset.ename) benennen(o); } }));      // erst, wenn alle Überschriften umgestellt sind
  function fokus(o) {
    const k = kasten(o), a = document.activeElement;
    if (o.el.contains(a) && a !== o.el) return;
    if (o.t.seite && a && a.closest('#menubar')) return;
    if (!k.hasAttribute('tabindex')) k.tabIndex = -1;
    k.style.outline = 'none';
    k.focus({ preventScroll: true });
  }

  let letzte = [];                    // Elemente der zuletzt offenen Ebenen
  let vorFokus = null;
  document.addEventListener('focusin', (e) => { if (e.target !== document.body) vorFokus = e.target; }, true);
  function pruefe() {
    const l = liste(), o = l[0] || null, els = l.map((x) => x.el);
    for (const el of els) if (!letzte.includes(el)) woher.set(el, document.activeElement && document.activeElement !== document.body ? document.activeElement : vorFokus);
    const weg = letzte.filter((el) => !els.includes(el));
    letzte = els;
    sperren(o);
    if (o && !o.t.selbst) benennen(o);
    let ziel = null;
    for (const el of weg) { const z = woher.get(el); woher.delete(el); if (z && z.isConnected && !el.contains(z) && brauchbar(z) && !z.closest('[inert]')) ziel = z; }      // nie zurück auf einen ausgeblendeten Menüknopf: die Leertaste (Nitro) drückte ihn
    const a = document.activeElement;
    if (ziel && (!a || a === document.body || !sichtbar(a) || weg.some((el) => el.contains(a)))) ziel.focus({ preventScroll: true });
    else if (!ziel && !o && a && a !== document.body && (weg.some((el) => el.contains(a)) || !brauchbar(a))) a.blur();
    if (o && !o.t.selbst) fokus(o);
    merken(l.length);
    if (wechsel) wechsel(o);
  }

  // ---------- Beobachten: nur neue Ebenen und deren class/hidden, nicht das ganze Spiel ----------
  let bald = false;
  const spaeter = () => { if (bald) return; bald = true; queueMicrotask(() => { bald = false; pruefe(); }); };
  const zustand = new MutationObserver(spaeter);
  const kennt = new WeakSet();
  // Auswahlknöpfe tragen nur die Klasse „on“: Vorleseprogramme erfahren den Zustand über aria-pressed
  const WAHL = '.chips button,.swatches button,.pfrow .werk,.cosrow .cos,.hornbtn,.bpre .bvor,.avgrid .avopt';
  const wahl = (el) => { for (const b of el.querySelectorAll(WAHL)) if (!b.matches('[role],[aria-selected],[aria-checked],[aria-expanded],[data-oback]')) b.setAttribute('aria-pressed', String(b.classList.contains('on'))); };
  const merkeEl = (el) => {
    if (kennt.has(el)) return;
    kennt.add(el); zustand.observe(el, { attributes: true, attributeFilter: ['class', 'hidden'] });
    if (el.matches('#screen,#modal,#onboard')) { wahl(el); new MutationObserver(() => wahl(el)).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); }
  };
  const kinder = new MutationObserver((ms) => {
    let ja = false;
    for (const m of ms) for (const n of [...m.addedNodes, ...m.removedNodes]) if (n.nodeType === 1 && n.matches(ALLE)) { if (n.isConnected) merkeEl(n); ja = true; }
    if (ja) spaeter();
  });
  kinder.observe(document.body, { childList: true });
  kinder.observe(stage, { childList: true });
  document.querySelectorAll(ALLE).forEach(merkeEl);

  // ---------- Schließen ----------
  let zuletztZu = 0, zuletztEl = null;
  function schliesse(o) {
    const jetzt = performance.now();
    if (o.el === zuletztEl && jetzt - zuletztZu < 260 && !o.t.seite) return;               // Ausblenden läuft: nicht doppelt auslösen
    zuletztEl = o.el; zuletztZu = jetzt;
    const f = schliessen[o.t.sel] || o.t.zu;
    if (f && !o.t.fest) f(o.el);
  }
  /** eine Ebene zurück. false = nichts mehr offen */
  function zurueck() {
    const o = oberste();
    if (o && o.t.raus) return false;
    if (o) { schliesse(o); return true; }
    return !!fahrt.zurueck();
  }

  window.addEventListener('keydown', (e) => {
    if (!e.isTrusted || (e.key !== 'Escape' && e.key !== 'Tab')) return;
    const o = oberste();
    if (!o || o.t.selbst) return;
    if (e.key === 'Escape') {
      if (o.t.raus) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      const a = document.activeElement;
      if (o.t.seite && a && a.matches('input:not([type=range]),textarea') && o.el.contains(a)) { a.blur(); return; }   // erst die Eingabe verlassen
      schliesse(o);
      return;
    }
    if (o.t.seite) return;                                                                 // Seite und Menüleiste: normale Reihenfolge
    const f = [...o.el.querySelectorAll(FOKUS)].filter((n) => sichtbar(n) && !n.closest('[inert]'));
    if (!f.length) { e.preventDefault(); return; }
    const i = f.indexOf(document.activeElement);
    if (i < 0 || (!e.shiftKey && i === f.length - 1) || (e.shiftKey && i === 0)) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); }
  }, true);

  // Doppeltippen in einem Fenster: Liegt nach dem ersten Tipp etwas anderes unter dem Finger (Fenster zu oder neu gefragt), zählt der zweite nicht.
  // Sonst träfe er den Knopf darunter oder bestätigte einen neuen Betrag, den niemand gelesen hat
  let tipp = null;
  window.addEventListener('click', (e) => {
    if (!e.isTrusted || (!e.clientX && !e.clientY)) return;                                // Tastatur und eigene Aufrufe bleiben unberührt
    const alt = tipp, jetzt = performance.now();
    if (alt && alt.im && jetzt - alt.t < 400 && !alt.el.contains(e.target) && Math.hypot(e.clientX - alt.x, e.clientY - alt.y) < 30) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const k = e.target.closest('button,a,[role="button"]') || e.target;
    tipp = { x: e.clientX, y: e.clientY, t: jetzt, el: k, im: !!k.closest('[role="dialog"],.shsheet,.mcard') };
  }, true);

  // ---------- Zurück-Taste ----------
  // Browser: je offener Ebene liegt ein eigener Verlaufseintrag bereit; „Zurück“ verbraucht ihn und schließt eine Ebene.
  // App: Capacitor meldet die Taste direkt.
  let tiefe = (history.state && Number(history.state.ho)) || 0, geht = false;
  function merken(ebenen) {
    if (geht) return;
    const o = oberste();
    const soll = o && o.t.raus ? 0 : ebenen + (fahrt.aktiv() ? 2 : 0);
    try { while (tiefe < soll) { history.pushState({ ho: tiefe + 1 }, ''); tiefe++; } } catch { /* Verlauf gesperrt */ }
  }
  window.addEventListener('popstate', (e) => {
    const neu = (e.state && Number(e.state.ho)) || 0, vor = neu > tiefe;
    tiefe = neu;
    if (vor || geht) return;                                                               // „Vor“ öffnet nichts
    if (zurueck()) { setTimeout(() => merken(liste().length), 0); return; }
    geht = true;                                                                           // nichts offen: Spiel wirklich verlassen
    history.go(-(tiefe + 1));
    setTimeout(() => { geht = false; }, 400);
  });
  const C = window.Capacitor, app = C && C.Plugins && C.Plugins.App;
  if (app && app.addListener) {
    try { app.addListener('backButton', () => { if (!zurueck()) (app.minimizeApp || app.exitApp).call(app); }); } catch { /* Plugin fehlt */ }
  }

  pruefe();
  return { oberste: () => { const o = oberste(); return o ? o.t.sel : null; }, zurueck, pruefe: spaeter, fahrt: () => merken(liste().length) };
}
