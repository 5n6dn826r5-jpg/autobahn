// HIGHWAY OVERDOSE – Tutorial: Willkommen, spielbare Fahrstunde (Klassik) und Menü-Tour.
// Alle Texte stehen im Sprachkatalog (tutorial.…), Stationen und Menü-Tour ordnet tutorial-texte.js zu. Das Tutorial ändert keine Spielregeln: es setzt nur gezielt Verkehr,
// bremst kurz die Zeit und fängt Crashs ab (Station neu statt Rundenende). Nichts davon wird gewertet.
import { t, th, km } from './i18n.js?v=20261229014726';
import { TUT_TEXT as T } from './tutorial-texte.js?v=20261229014726';
import { burst, countUp, reduced } from './passfx.js?v=20261229014726';
import { earn } from './coins.js?v=20261229014726';

export const TUT_REWARD = { cr: 2500, nitro: 5 };
const CAP = 150;                       // Tempo im Tutorial (km/h)

// Stationen in Reihenfolge; sec = Abschnitt (kurze Zwischenkarte beim Wechsel)
const ORDER = [
  ['losfahren', 'start'], ['lenken', 'start'], ['standstreifen', 'start'],
  ['punkte', 'punkte'],
  ['knapp', 'manoever'], ['haarscharf', 'manoever'], ['luecke', 'manoever'], ['doppel', 'manoever'], ['slalom', 'manoever'],
  ['rechts', 'manoever'], ['windschatten', 'manoever'], ['kolonne', 'manoever'], ['elefant', 'manoever'], ['draengler', 'manoever'],
  ['lastsecond', 'manoever'],
  ['nitro', 'nitro'], ['ausbrechen', 'ausbrechen'],
  ['blitzer', 'strecke'], ['ausfahrt', 'strecke'],
  ['polizei', 'polizei'], ['events', 'events'], ['crash', 'ende'],
];
const N = ORDER.length;
const h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/**
 * G: Verbindung zum Spiel (main.js)
 * { state, save, writeSave, player, traffic, score, police, kv, features, shoulderEv, evDir, sound, admin, credits, ui,
 *   laneX, kmh, startRun, toIdle, respawn, startChase, refreshNitro, vib, setMode, getMode, showDaily }
 */
export function createTutorial(G) {
  const D = { on: false, idx: 0, phase: 'off', tries: 0, t: 0, live: 0, missT: 0, targets: [], f: {}, timers: [], ts: 1, freeNitro: 0, allowPolice: false, confirm: false, zone: null, prevMode: null, adminTs: 1, lastSec: null };
  let root = null, card = null, finger = null, stamp = null, secEl = null;

  // ---------------------------------------------------------------- Spielstand
  const tut = () => (G.save.tutorial ||= { seen: false, drive: { idx: 0, done: false }, tour: { done: false }, reward: false });
  const persist = () => G.writeSave(G.save);

  // ---------------------------------------------------------------- Helfer fürs Fahren
  const P = () => G.player;
  const pLane = () => P().lane;
  const spawn = (type, lane, z, kmhV = 85, o = {}) => {
    const e = G.traffic.spawnAt(type, lane, z, { speed: G.kmh(kmhV), ...o });
    D.targets.push(e);
    return e;
  };
  const gone = (e) => e.passed || e.z > 8 || !G.traffic.cars.includes(e);
  const near = (lo = -22, hi = 4) => D.targets.some((e) => !gone(e) && e.z > lo && e.z < hi);
  const otherLane = () => (pLane() === 1 ? 2 : 1);
  const later = (sec, fn) => D.timers.push({ t: sec, fn });

  // Stationen: setup (Verkehr/Ereignis setzen), check (eigene Erfolgsprüfung), act (zählende Punkte-Aktionen),
  // slow (gewünschte Zeitlupe), wait (kein Ziel-Verkehr: Tipp nach Zeit), gesture (Finger-Animation)
  const ST = {
    losfahren: { gesture: 'swipe', check: () => G.state.mode === 'run' },
    lenken: {
      wait: true, gesture: 'swipe',
      check: () => { const x = P().x; if (x < -2.6) D.f.l = true; if (x > 2.6) D.f.r = true; return D.f.l && D.f.r; },
    },
    standstreifen: {
      wait: true, gesture: 'right',
      check: (real) => {
        const x = P().x;
        if (x > 5.75) D.f.sh = (D.f.sh || 0) + real;
        if (D.f.sh > 0.35 && x < 4.2) return true;
        return false;
      },
    },
    punkte: { info: true, hl: ['#score', '#multwrap'] },
    knapp: { act: ['knapp', 'haarscharf'], setup: () => spawn('sedan', otherLane(), -100) },
    haarscharf: { act: ['haarscharf'], setup: () => spawn('kombi', otherLane(), -100), slow: () => (near() ? (D.tries ? 0.32 : 0.42) : 1) },
    luecke: {
      act: ['luecke'],
      setup: () => { spawn('sedan', 0, -105); spawn('suv', 2, -105); },
    },
    doppel: { wait: true, act: ['doppel'], gesture: 'swipe' },
    slalom: { wait: true, act: ['slalom'], gesture: 'zigzag' },
    rechts: { act: ['rechts'], setup: () => spawn('golf', pLane() === 0 ? 0 : 1, -100) },
    windschatten: {
      act: ['windschatten'],
      setup: () => spawn('truck', pLane(), -90, 122),
      slow: () => {
        const e = D.targets[0];
        if (!e || gone(e)) return 1;
        const gap = -e.z - e.len / 2 - 2.5;
        return gap < 16 && gap > -2 ? (D.tries ? 0.3 : 0.4) : 1;
      },
    },
    kolonne: {
      act: ['kolonne'],
      setup: () => { const l = otherLane(); for (let i = 0; i < 6; i++) spawn(['sedan', 'golf', 'kombi', 'small', 'suv', 'sedan'][i], l, -95 - i * 10.5); },
      slow: () => 1,
    },
    elefant: {
      act: ['elefant'],
      setup: () => { const id = 9000 + Math.floor(Math.random() * 99999); spawn('truck', 1, -110, 80, { elephant: id }); spawn('truck', 2, -116, 80, { elephant: id }); },
    },
    draengler: {
      act: ['draengler'],
      setup: () => spawn('sedan', otherLane(), -75),
      check: () => {
        const e = D.targets[0];
        if (e && !D.f.cut && e.z > -30 && e.z < -10) { D.f.cut = true; G.traffic.cutIn(e, pLane()); }
        return false;
      },
      slow: () => (D.f.cut && near(-26, 4) ? 0.5 : 1),
    },
    lastsecond: {
      act: ['lastsecond'],
      setup: () => spawn('sedan', pLane(), -100),
      check: () => {
        const e = D.targets[0];
        if (!e || gone(e) || e.lane !== pLane()) { D.f.ttc = 9; return false; }
        D.f.ttc = G.traffic.ttcInLane(e.lane, P(), G.state.speed - G.traffic.speed);
        const now = D.f.ttc < 0.3;
        if (now && !D.f.now) { D.f.now = true; showNow(); }
        return false;
      },
      slow: () => (D.f.ttc < 0.7 ? (D.tries ? 0.16 : 0.22) : 1),
    },
    nitro: {
      wait: true, gesture: 'tapNitro', hl: ['#nitrobtn', '#hornbtn'],
      setup: () => { D.freeNitro = Math.max(D.freeNitro, 2); G.refreshNitro(); },
      check: () => D.f.nitro,
    },
    ausbrechen: {
      act: ['kontrolle'], gesture: 'taps', delay: 1.8, failText: () => T.stations.ausbrechen.fail,
      setup: () => { G.kv.force(); D.f.forcedAt = D.live; },
      check: () => {
        // abgebrochene Vorbereitung (z. B. zu langsam): einfach noch einmal auslösen
        if (G.kv.phase === 'off' && D.live - (D.f.forcedAt ?? 0) > 3.5) { G.kv.force(); D.f.forcedAt = D.live; }
        return false;
      },
    },
    blitzer: {
      act: ['blitzer'],
      setup: () => {
        const r = G.state.scroll;
        G.shoulderEv.clear();
        G.shoulderEv.spawn('panne', r + 320, 'reifen', G.state.speed);
        D.f.bz = G.shoulderEv.spawn('blitzer', r + 600);
      },
      check: () => { if (D.f.bz && G.state.scroll > D.f.bz.r + 40) D.f.miss = true; return false; },
    },
    ausfahrt: {
      act: ['ausfahrt', 'rausch'],
      setup: () => { D.f.at = G.state.scroll + 420; G.features.nextExitR = D.f.at; },
      check: () => {
        const F = G.features;
        if (Number.isFinite(F.nextExitR) && F.nextExitR > D.f.at + 1) F.nextExitR = Infinity;   // nur diese eine
        if (G.state.scroll > D.f.at + 120) D.f.miss = true;
        return false;
      },
    },
    polizei: {
      act: ['abgehaengt'], traffic: true, delay: 2.2,
      setup: () => {
        G.traffic.reset(pLane());
        D.allowPolice = true;
        G.startChase();
        G.police.t = 18;            // im Tutorial kürzer: 12 s durchhalten
      },
    },
    events: {
      act: ['baustelle'],
      setup: () => {
        const r = G.state.scroll + 400, lane = P().x > -1 ? 2 : 0;
        const z = { r0: r, r1: r + 230, lane, group: null, passed: false, bakes: [], props: [] };
        G.features.zones.push(z);
        G.features.emit('closure', z);
        D.zone = z;
        G.sound.play('kv_warn', { gain: 0.5 });
      },
      check: () => { if (D.zone && G.state.scroll > D.zone.r1 + 100 && !D.zone.passed) D.f.miss = true; return false; },
    },
    crash: { wait: true, gesture: 'left', noTip: true },
  };

  // ---------------------------------------------------------------- Oberfläche
  function mount() {
    if (root && root.isConnected) return;
    root = h(`<div id="tut" data-ui aria-live="polite">
      <div class="tt-card" role="status">
        <div class="tt-top"><span class="tt-st"></span><span class="tt-bar"><i></i></span><button class="tt-skip" type="button">${th('tutorial.bar.skip')}</button></div>
        <div class="tt-body"><h3 class="tt-h"></h3><p class="tt-p"></p><p class="tt-tip"></p><p class="tt-fail"></p>
          <div class="tt-acts"><button class="tt-next" type="button">${th('common.next')}</button><button class="tt-sskip" type="button">${th('tutorial.bar.skipStation')}</button></div></div>
      </div>
      <div class="tt-mini"><span class="tt-mst"></span><b class="tt-mh"></b><button class="tt-msk" type="button">${th('tutorial.bar.skipStationShort')}</button><button class="tt-skip" type="button">${th('tutorial.bar.skip')}</button><i class="tt-mbar"></i></div>
      <div class="tt-finger" aria-hidden="true"><i class="tt-tr t3"></i><i class="tt-tr t2"></i><i class="tt-tr t1"></i><i class="tt-tip0"></i></div>
      <div class="tt-stamp" aria-hidden="true"><b>✓</b><span></span></div>
      <div class="tt-sec" aria-hidden="true"><span></span></div>
      <div class="tt-now" aria-hidden="true"></div>
    </div>`);
    document.body.appendChild(root);
    card = root.querySelector('.tt-card');
    finger = root.querySelector('.tt-finger');
    stamp = root.querySelector('.tt-stamp');
    secEl = root.querySelector('.tt-sec');
    root.querySelectorAll('.tt-skip').forEach((b) => b.addEventListener('click', askSkip));
    root.querySelectorAll('.tt-sskip, .tt-msk').forEach((b) => b.addEventListener('click', () => { if (D.phase === 'live' || D.phase === 'intro') next(false); }));
    root.querySelector('.tt-next').addEventListener('click', () => { if (D.phase === 'live') success(); });
  }
  function unmount() { if (root) root.remove(); root = null; clearHl(); }

  function setCard(key) {
    const s = T.stations[key], S = ST[key];
    const same = D.cardKey === key && card.classList.contains('show');
    D.cardKey = key;
    root.querySelector('.tt-mini').classList.remove('show');
    if (!same) card.classList.remove('show');
    card.classList.toggle('mid', key === 'losfahren');
    card.querySelector('.tt-st').textContent = t('tutorial.bar.station', { i: D.idx + 1, n: N });
    card.querySelector('.tt-bar i').style.transform = `scaleX(${(D.idx + 1) / N})`;
    card.querySelector('.tt-h').textContent = s.title;
    card.querySelector('.tt-p').textContent = s.text;
    const tip = card.querySelector('.tt-tip');
    tip.textContent = s.tip ? t('tutorial.bar.tip', { text: () => s.tip }) : '';
    tip.classList.remove('show');
    const fl = card.querySelector('.tt-fail');
    fl.textContent = D.failText ? D.failText() : '';
    fl.classList.toggle('show', !!D.failText);
    card.querySelector('.tt-next').hidden = !S.info;
    card.querySelector('.tt-sskip').hidden = !!S.info || key === 'losfahren';
    if (!same) requestAnimationFrame(() => requestAnimationFrame(() => card && card.classList.add('show')));
  }
  /** nach dem Lesen: großer Hinweis weg, nur noch eine schmale Leiste ganz oben (freie Sicht) */
  function collapse(key) {
    const m = root.querySelector('.tt-mini');
    m.querySelector('.tt-mst').textContent = `${D.idx + 1}/${N}`;
    m.querySelector('.tt-mh').textContent = T.stations[key].goal || T.stations[key].title;
    m.querySelector('.tt-mbar').style.transform = `scaleX(${(D.idx + 1) / N})`;
    m.querySelector('.tt-msk').hidden = key === 'crash';
    card.classList.remove('show');
    D.cardKey = null;
    m.classList.add('show');
  }
  /** Wörter eines Textes; Schriften ohne Wortabstand: zwei Zeichen (Thai: fünf) zählen wie ein Wort */
  const woerter = (s) => s.split(/\s+/).length + (s.match(/[\u3040-\u30ff\u3400-\u9fff]/g) || []).length / 2 + (s.match(/[\u0e00-\u0e7f]/g) || []).length / 5;
  /** Lesezeit für den großen Hinweis (s) */
  const readTime = (key) => {
    const s = T.stations[key];
    const words = woerter(`${s.text} ${D.failText ? D.failText() : ''} ${D.tries >= 3 && s.tip ? s.tip : ''}`);
    return Math.min(6, 1.6 + words * 0.17);
  };
  function showTip() {
    const t = card && card.querySelector('.tt-tip');
    if (!t || !t.textContent || t.classList.contains('show')) return;
    if (D.phase === 'live' && !card.classList.contains('show')) {      // eingeklappt: kurz wieder groß zeigen
      const key = cur();
      setCard(key);
      later(readTime(key), () => { if (D.on && cur() === key && D.phase === 'live') collapse(key); });
    }
    t.classList.add('show');
  }
  /** text: Funktion, die den Text in der aktuellen Sprache liefert */
  function showFail(text) {
    D.failText = text;
    setCard(cur());
    const f = card.querySelector('.tt-fail');
    f.textContent = text();
    f.classList.remove('show');
    void f.offsetWidth;
    f.classList.add('show');
  }
  function setGesture(kind) {
    finger.className = 'tt-finger' + (kind ? ` show g-${kind}` : '');
    if (kind === 'tapNitro') {
      const b = document.getElementById('nitrobtn');
      const r = b && b.getBoundingClientRect();
      if (r && r.width) finger.style.transform = `translate(${r.left + r.width / 2}px, ${r.top + r.height / 2}px)`;
    } else finger.style.transform = '';
  }
  let hlEls = [];
  function clearHl() { for (const e of hlEls) e.classList.remove('tt-hl'); hlEls = []; }
  function setHl(sel) { clearHl(); for (const s of sel || []) { const e = document.querySelector(s); if (e) { e.classList.add('tt-hl'); hlEls.push(e); } } }
  function showNow() {
    const n = root && root.querySelector('.tt-now');
    if (!n) return;
    n.textContent = T.stations.lastsecond.now;
    n.classList.remove('go'); void n.offsetWidth; n.classList.add('go');
    G.sound.play('kv_tap', { gain: 0.7 });
  }
  function showSection(sec) {
    secEl.querySelector('span').textContent = T.sections[sec] || '';
    secEl.classList.remove('go'); void secEl.offsetWidth; secEl.classList.add('go');
    G.sound.play('tap', { gain: 0.45, rate: 1.25 });
  }
  function showStamp(label) {
    stamp.querySelector('span').textContent = label;
    stamp.classList.remove('go'); void stamp.offsetWidth; stamp.classList.add('go');
    const r = stamp.querySelector('b').getBoundingClientRect();
    if (!reduced()) burst(r.left + r.width / 2, r.top + r.height / 2, '#FF2438', 10);
    G.sound.play('kv_ok', { gain: 0.8 });
    G.vib(28);
  }

  // ---------------------------------------------------------------- Ablauf der Fahrt
  const cur = () => ORDER[D.idx][0];
  const S = () => ST[cur()];

  function startDrive(from = 0) {
    endTour(true);
    if (G.ui.screen) G.ui.close();
    if (G.state.mode !== 'idle') G.toIdle();
    const t = tut();
    t.seen = true;
    D.idx = Math.max(0, Math.min(N - 1, from | 0));
    t.drive = { idx: D.idx, done: false };
    persist();
    D.on = true; D.freeNitro = 0; D.allowPolice = false; D.lastSec = null;
    D.prevMode = G.getMode();
    if (D.prevMode !== 'klassisch') G.setMode('klassisch');
    D.adminTs = G.admin.timeScale || 1;
    mount();
    G.refreshNitro();
    if (D.idx === 0) beginStation();
    else { G.startRun(); }      // fortsetzen: gleich losfahren, onRunStart beginnt die Station
  }

  /** wird von main.startRun() aufgerufen */
  function onRunStart() {
    if (!D.on) return;
    G.features.nextExitR = Infinity; G.features.nextZoneR = Infinity; G.features.autoZones = false;
    G.evDir.enabled = false;
    G.shoulderEv.nextR = Infinity;
    G.kv.nextT = Infinity;
    G.credits.mute = true;
    G.traffic.clear();             // Verkehr aus dem Startbildschirm weg: jede Station setzt ihren eigenen
    G.state.speed = Math.min(G.state.speed, G.kmh(CAP));
    if (D.idx > 0 && D.phase !== 'live') beginStation();
  }

  function beginStation(again = false) {
    const key = cur(), s = ST[key], sec = ORDER[D.idx][1];
    D.phase = 'intro'; D.t = 0; D.live = 0; D.missT = 0; D.targets = []; D.f = {}; D.ts = 1; D.zone = null;
    if (!again) {
      D.tries = 0; D.failText = null; const t = tut(); t.drive.idx = D.idx; persist();
      // nach der Polizei-Station: übrigen Verkehr weiter vorn wegnehmen (nahe Autos fahren noch vorbei)
      if (D.idx > 0 && ST[ORDER[D.idx - 1][0]].traffic) for (const e of G.traffic.cars.slice()) if (e.z < -45) { G.traffic.release(e); G.traffic.cars.splice(G.traffic.cars.indexOf(e), 1); }
    }
    if (key !== 'polizei') D.allowPolice = false;
    const intro = !again && sec !== D.lastSec && D.idx > 0;
    D.lastSec = sec;
    if (intro) showSection(sec);
    setGesture(null);
    setHl(null);
    later(intro ? 1.15 : 0, () => {
      setCard(key);
      if (D.tries >= 3 && !s.noTip) showTip();
      setGesture(s.gesture);
      setHl(s.hl);
      const info = s.info || key === 'losfahren';
      later(info ? 0.1 : Math.max(readTime(key), s.delay ?? 0), () => {
        if (!D.on || cur() !== key) return;
        if (key !== 'losfahren' && G.state.mode !== 'run') return;    // wartet auf respawn/Start
        if (!info) collapse(key);
        D.failText = null;
        if (s.setup) s.setup();
        D.phase = 'live'; D.live = 0;
      });
    });
  }

  function success() {
    if (D.phase !== 'live') return;
    D.phase = 'ok';
    const s = T.stations[cur()];
    showStamp(s.ok);
    setGesture(null);
    later(1.25, () => next(true));
  }
  function next() {
    if (!D.on) return;
    D.timers = [];
    cleanupStation();
    if (D.idx >= N - 1) { finishDrive(); return; }
    D.idx++;
    beginStation();
  }
  function cleanupStation() {
    G.admin.timeScale = D.adminTs;
    setHl(null);
    if (cur() === 'polizei' && G.police.active) { /* Jagd endet regulär über main */ }
    if (D.zone) {
      const F = G.features; const z = D.zone;
      if (!z.passed && F.zones.includes(z)) { if (z.group) z.group.parent?.remove(z.group); F.zones = F.zones.filter((q) => q !== z); }
      D.zone = null;
    }
  }

  function miss(text) {
    if (D.phase !== 'live') return;
    D.tries++;
    D.phase = 'retry';
    showFail(text || (() => t('tutorial.fail.missed')));
    if (D.tries >= 3) showTip();
    G.sound.play('tap', { gain: 0.5, rate: 0.7 });
    // übrig gebliebenen Verkehr dieser Station wegnehmen, dann neu aufbauen
    later(1.0, () => {
      for (const e of D.targets) { const i = G.traffic.cars.indexOf(e); if (i >= 0 && e.z < -20) { G.traffic.release(e); G.traffic.cars.splice(i, 1); } }
      cleanupStation();
      if (D.on) beginStation(true);
    });
  }

  /** main.endRun(): im Tutorial beendet ein Crash die Runde nicht */
  function onEnd(title) {
    if (!D.on) return false;
    D.timers = [];
    if (cur() === 'crash' && D.phase === 'live') {
      D.phase = 'result';
      showStamp(T.stations.crash.ok);
      setGesture(null);
      later(1.6, demoResult);
      return true;
    }
    const failText = title === 'Kontrollverlust' && ST[cur()].failText ? ST[cur()].failText : () => t('tutorial.fail.crash');
    D.tries++;
    D.phase = 'crashed';
    showFail(failText);
    if (D.tries >= 3) showTip();
    setGesture(null);
    later(1.5, () => {
      cleanupStation();
      G.respawn();
      if (D.on) beginStation(true);
    });
    return true;
  }

  function onAction(key) {
    if (!D.on || D.phase !== 'live') return;
    const s = S();
    if (s.act && s.act.includes(key)) success();
  }
  /** Nitro im Tutorial: nur Gratis-Kanister, der echte Vorrat bleibt unberührt */
  function useNitro() {
    if (D.freeNitro <= 0) return false;
    D.freeNitro--;
    if (cur() === 'nitro') D.f.nitro = true;
    return true;
  }

  function update(real) {
    if (!D.on) return;
    if (root) root.classList.toggle('kvhide', G.kv.phase !== 'off');   // Ausbrechen: Tipp-Kreis frei lassen
    // Zeitgeber laufen auch während der Crash-Animation (Echtzeit), aber nicht in Pause oder Abfrage
    if (G.state.paused || D.confirm) return;
    for (const t of D.timers.slice()) { t.t -= real; if (t.t <= 0) { D.timers.splice(D.timers.indexOf(t), 1); t.fn(); } }
    if (D.phase === 'live' && (G.state.mode === 'run' || cur() === 'losfahren')) {
      const s = S();
      D.live += real;
      if (s.check && s.check(real)) { success(); }
      else if (D.f.miss) miss();
      else if (D.targets.length && D.targets.every(gone)) { D.missT += real; if (D.missT > 0.45) miss(); }
      if (s.wait && !s.noTip && D.live > 10 && !D.f.tip) { D.f.tip = true; showTip(); }
      D.ts = s.slow ? s.slow() : (D.targets.length && near() ? (D.tries >= 2 ? 0.42 : 0.55) : 1);
    } else D.ts = 1;
    const want = D.ts * D.adminTs;
    const a = G.admin;
    a.timeScale += (want - a.timeScale) * Math.min(1, real * 9);
  }

  // ---------------------------------------------------------------- Überspringen / Abbrechen / Ende
  function askSkip() {
    if (D.confirm) return;
    D.confirm = true;
    const prev = G.admin.timeScale;
    G.admin.timeScale = 0;
    modal(`<div class="tt-panel tt-small"><h2>${th('tutorial.confirm.title')}</h2><p>${th('tutorial.confirm.text')}</p>
      <div class="tt-btns"><button class="tt-b red" data-a="yes">${th('tutorial.confirm.yes')}</button><button class="tt-b" data-a="no">${th('tutorial.confirm.no')}</button></div></div>`, (a) => {
      D.confirm = false;
      G.admin.timeScale = prev;
      if (a === 'yes') stopDrive({ skipped: true });
    });
  }
  /** Ende ohne Abschluss: skipped = bewusst übersprungen, sonst fortsetzbar */
  function stopDrive({ skipped = false } = {}) {
    if (!D.on) return;
    D.timers = [];
    cleanupStation();
    D.on = false; D.phase = 'off';
    const t = tut();
    t.seen = true;
    if (skipped) t.drive.skipped = true;
    persist();
    G.toIdle();
    restore();
    unmount();
    G.showDaily && G.showDaily();
  }
  function restore() {
    G.admin.timeScale = D.adminTs;
    G.credits.mute = false;
    D.allowPolice = false; D.freeNitro = 0;
    if (D.prevMode && D.prevMode !== G.getMode()) G.setMode(D.prevMode);
    G.refreshNitro();
  }
  function finishDrive() {
    D.on = false; D.phase = 'off';
    const t = tut();
    t.drive = { idx: N, done: true };
    persist();
    G.toIdle();
    restore();
    unmount();
    celebrate();
  }

  function demoResult() {
    const pts = G.score.format();
    modal(`<div class="tt-panel tt-result"><div class="tt-kick">${th('tutorial.station.crash.title')}</div><h2>${th('tutorial.station.crash.ok')}</h2>
      <div class="tt-rows"><div><span>${th('tutorial.result.points')}</span><b>${esc(pts)}</b></div><div><span>${th('common.currency.coins')}</span><b>–</b></div><div><span>${th('tutorial.result.xp')}</span><b>–</b></div></div>
      <p>${th('tutorial.station.crash.result')}</p>
      <div class="tt-btns"><button class="tt-b red" data-a="ok">${th('common.next')}</button></div></div>`, () => finishDrive());
  }

  function celebrate() {
    const t = tut();
    const give = !t.reward;
    if (give) {
      t.reward = true;
      earn(G.save, 'tutorial', TUT_REWARD.cr);
      G.save.nitro = Math.min(999, (G.save.nitro || 0) + TUT_REWARD.nitro);
      persist();
      G.refreshNitro();
      G.ui.refresh && G.ui.refresh();
    }
    const el = modal(`<div class="tt-panel tt-done"><div class="tt-check">✓</div><h2>${th('tutorial.done.title')}</h2><p>${th('tutorial.done.text')}</p>
      ${give ? `<div class="tt-rew"><div class="tt-kick">${th('tutorial.done.reward')}</div><div class="tt-rewrow"><b class="tt-crn" data-n="${TUT_REWARD.cr}">0</b><span>${th('common.currency.coins')}</span><b class="tt-nin" data-n="${TUT_REWARD.nitro}">0</b><span>${th('common.currency.nitro')}</span></div></div>`
        : `<p class="tt-mute">${th('tutorial.done.already')}</p>`}
      <p class="tt-modes">${th('tutorial.done.modes', { distance: () => km(5000, 0) })}</p>
      <div class="tt-btns"><button class="tt-b red" data-a="tour">${th('tutorial.done.tour')}</button><button class="tt-b" data-a="close">${th('tutorial.done.close')}</button></div></div>`, (a) => {
      document.body.classList.remove('tt-fxtop');
      if (a === 'tour') startTour(); else G.showDaily && G.showDaily();
    });
    document.body.classList.add('tt-fxtop');
    G.sound.play('win', { gain: 0.8 });
    if (give) {
      setTimeout(() => {
        const c = el.querySelector('.tt-crn'), n = el.querySelector('.tt-nin');
        countUp(c, 0, TUT_REWARD.cr, 900);
        countUp(n, 0, TUT_REWARD.nitro, 700);
        const r = el.querySelector('.tt-check').getBoundingClientRect();
        if (!reduced()) burst(r.left + r.width / 2, r.top + r.height / 2, '#FF2438', 12);
        G.sound.play('coins', { gain: 0.7, delay: 0.15 });
      }, 380);
    }
  }

  // ---------------------------------------------------------------- Dialoge
  function modal(html, onPick) {
    const wrap = h(`<div class="tt-modal" data-ui>${html}</div>`);
    let zu = false;
    document.body.appendChild(wrap);
    requestAnimationFrame(() => requestAnimationFrame(() => wrap.classList.add('show')));
    wrap.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b || zu) return;
      zu = true;                                           // Doppeltipp löst die Auswahl nur einmal aus
      G.sound.play('tap', { gain: 0.5 });
      wrap.classList.remove('show');
      setTimeout(() => wrap.remove(), 220);
      onPick && onPick(b.dataset.a);
    });
    return wrap;
  }

  /** Willkommen (einmal je Spielstand) oder Fortsetzen nach Abbruch. true = ein Dialog wurde gezeigt */
  function checkStart() {
    if (D.on || tour) return true;
    const t = tut();
    if (!t.seen) {
      modal(`<div class="tt-panel tt-welcome"><div class="tt-logo">HIGHWAY<br>OVERDOSE</div><h2>${th('tutorial.welcome.title')}</h2><p>${th('tutorial.welcome.text')}</p>
        <div class="tt-kick gold">${th('tutorial.welcome.reward', { coins: TUT_REWARD.cr, nitro: TUT_REWARD.nitro })}</div>
        <div class="tt-btns col"><button class="tt-b red big" data-a="start">${th('tutorial.welcome.start')}</button><button class="tt-b" data-a="skip">${th('tutorial.welcome.skip')}</button></div></div>`, (a) => {
        t.seen = true;
        if (a === 'skip') { t.drive.skipped = true; persist(); G.showDaily && G.showDaily(); }
        else startDrive(0);
        persist();
      });
      return true;
    }
    const d = t.drive || {};
    if (d.idx > 0 && !d.done && !d.skipped && !d.later) {
      modal(`<div class="tt-panel tt-small"><h2>${th('tutorial.resume.title')}</h2><p>${th('tutorial.resume.text', { n: d.idx + 1 })}</p>
        <div class="tt-btns"><button class="tt-b red" data-a="yes">${th('tutorial.resume.yes')}</button><button class="tt-b" data-a="no">${th('common.later')}</button></div></div>`, (a) => {
        if (a === 'yes') startDrive(d.idx); else { d.later = true; persist(); G.showDaily && G.showDaily(); }
      });
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- Menü-Tour
  let tour = null;
  function startTour() {
    if (D.on) return;
    if (G.state.mode !== 'idle') G.toIdle();
    endTour(true);
    tour = { i: 0, el: h(`<div id="ttour" data-ui>
      <div class="tt-spot"></div><div class="tt-ring"></div>
      <div class="tt-bub"><div class="tt-bt"><span class="tt-bn"></span><button class="tt-bend" type="button">${th('tutorial.tourBar.end')}</button></div><h3></h3><p></p><small>${th('tutorial.tourBar.hint')}</small></div>
    </div>`) };
    document.body.appendChild(tour.el);
    tour.el.addEventListener('click', (e) => {
      if (e.target.closest('.tt-bend')) { endTour(); return; }
      tourStep(tour.i + 1);
    });
    tourStep(0);
  }
  function tourStep(i) {
    if (!tour) return;
    const steps = T.tour;
    if (i >= steps.length) { endTour(); return; }
    tour.i = i;
    const st = steps[i];
    const ui = G.ui;
    if (st.open) { if (ui.screen !== st.open) ui.open(st.open); } else if (ui.screen) ui.close();
    if (st.tab) document.querySelector(`.settabs [data-tab="${st.tab}"]`)?.click();      // Einstellungen: Bereich mit dem Ziel
    G.sound.play('tap', { gain: 0.4, rate: 1.15 });
    const bub = tour.el.querySelector('.tt-bub');
    bub.classList.remove('show');
    // zwei Bilder warten, bis der Bildschirm aufgebaut ist
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!tour || tour.i !== i) return;
      const el = document.querySelector(st.target);
      if (el && el.closest('#screen')) el.scrollIntoView({ block: 'center' });
      const r = el && el.getBoundingClientRect();
      if (!r || r.width < 4 || r.height < 4) { tourStep(i + 1); return; }
      const pad = 8, x = r.left - pad, y = r.top - pad, w = r.width + pad * 2, hh = r.height + pad * 2;
      const tf = `translate(${x}px, ${y}px) scale(${w / 100}, ${hh / 100})`;
      tour.el.querySelector('.tt-spot').style.transform = tf;
      const ring = tour.el.querySelector('.tt-ring');
      ring.style.transform = tf;
      ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go');
      bub.querySelector('.tt-bn').textContent = `${i + 1} / ${steps.length}`;
      bub.querySelector('h3').textContent = st.title;
      bub.querySelector('p').textContent = st.text;
      const below = r.top + r.height / 2 < innerHeight * 0.5;
      bub.classList.toggle('up', !below);
      const bw = Math.min(340, innerWidth - 24);
      const bx = Math.max(12, Math.min(innerWidth - bw - 12, r.left + r.width / 2 - bw / 2));
      bub.style.width = `${bw}px`;
      bub.style.left = `${bx}px`;
      bub.style.top = below ? `${Math.min(innerHeight - 200, r.bottom + 18)}px` : '';
      bub.style.bottom = below ? '' : `${Math.min(innerHeight - 140, innerHeight - r.top + 18)}px`;
      bub.style.setProperty('--ax', `${Math.max(18, Math.min(bw - 18, r.left + r.width / 2 - bx))}px`);
      requestAnimationFrame(() => bub.classList.add('show'));
    }));
  }
  function endTour(silent = false) {
    if (!tour) return;
    tour.el.remove();
    tour = null;
    if (G.ui.screen) G.ui.close();
    if (!silent) {
      const t = tut();
      t.tour = { done: true };
      persist();
      G.showDaily && G.showDaily();
    }
  }

  return {
    get active() { return D.on; },
    get ownTraffic() { return D.on && !S()?.traffic; },
    get blockPolice() { return D.on && !D.allowPolice; },
    get cap() { return D.on ? CAP : 0; },
    get freeNitro() { return D.freeNitro; },
    get tourOn() { return !!tour; },
    checkStart, startDrive, startTour, stopDrive, onRunStart, onAction, onEnd, useNitro, update,
    abort: () => stopDrive(),
    _D: D,
  };
}
