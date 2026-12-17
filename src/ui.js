// Menü im Leerlauf (Leiste unten, Vollbild-Seiten) und Ergebnis-Karte nach der Runde.
import { ACTIONS } from './scoring.js?v=20261217112045';
import { CARS } from './garage.js?v=20261217112045';
import { SHOP_CATS, optionOf } from './custom.js?v=20261217112045';
import { customFor, selOf, writeSave, bestOf } from './save.js?v=20261217112045';
import { drawPlate } from './plates.js?v=20261217112045';
import { startOnboarding, cardHTML, fillCard, chooseAvatar } from './onboard.js?v=20261217112045';
import { needsSetup, ensureIdentity, nextPlateCost, isFormatOnly, changePersonalPlate, validName, cleanName, avatarMarkup, monthYear, publicAvatar } from './profile.js?v=20261217112045';
import { plateBody, bindPlateEditor } from './plateui.js?v=20261217112045';
import { createTransfer, fetchTransfer, fmtCode } from './transfer.js?v=20261217112045';
import { BANNERS, FRAMES, RARITY, status as cosStatus, condText, current as cosCurrent, safeCos, framed } from './cosmetics.js?v=20261217112045';
import * as P from './pass.js?v=20261217112045';
import { PASS, REWARDS, HIGHLIGHTS, BOOSTS, TITLES } from './pass-config.js?v=20261217112045';
import { EVENTS } from './config.js?v=20261217112045';
import { NITRO } from './config.js?v=20261217112045';
import { AREAS as TUNE_AREAS, areaOf, ROMAN, OPTIK_PRICE, tuneOf, buyStage, installStage, buyPlate, plateOf, steerOf, effectRows } from './tuning.js?v=20261217112045';
import { VEHICLES, carState, buyCar, selectCar, setWish, vehicle } from './career.js?v=20261217112045';
import { vehicleInfo } from './marken.js?v=20261217112045';
import { createOptikUI } from './optikui.js?v=20261217112045';
import { createGlowUI } from './glowui.js?v=20261217112045';
import { refreshMissions, textOf, rewardOf, claimMission, claimable, dailyState, dailyReward, claimDaily, timeLeft } from './missions.js?v=20261217112045';
import { board, pushProfile, plateFree, claimPlate, shrinkImage, profileOf, sync, redeemGift } from './online.js?v=20261217112045';

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const km = (m) => (m / 1000).toFixed(1).replace('.', ',');

const ICON = {
  garage: '<path d="M3 11.5 12 5l9 6.5"/><path d="M5 10v9h14v-9"/><path d="M8 19v-3.5c0-.6.4-1 1-1h6c.6 0 1 .4 1 1V19"/><path d="M8.5 14.5l1-2.5h5l1 2.5"/>',
  tuning: '<path d="M14.7 6.3a4 4 0 0 0-5.2 5.2l-5.6 5.6a1.5 1.5 0 0 0 2.1 2.1l5.6-5.6a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.1-.4-.4-2.1z"/>',
  liste: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/><path d="M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plate: '<rect x="2.5" y="7.5" width="19" height="9" rx="1.6"/><path d="M6 7.5v9"/><path d="M9 12h2.5M14 12h4"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="M11 11l8-8M16 6l2.5 2.5M14 8l2 2"/>',
  car: '<path d="M3.5 15.5v-3l2-4.5h13l2 4.5v3"/><path d="M3 15.5h18v3H3z"/><circle cx="7" cy="18.5" r="1.5"/><circle cx="17" cy="18.5" r="1.5"/><path d="M6.5 11.5h11"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-7.5-10.4A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.8c0 5.8-7.5 10.4-7.5 10.4z"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  cart: '<path d="M3 4.5h2.5l2 10h10l2-7H7"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  tasks: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 9l1.6 1.6L13 7.2"/><path d="M8 15.5l1.6 1.6L13 13.7"/><path d="M15 9h2M15 15.5h2"/>',
  profile: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.7-6.5-6.2 0-3.8 3.1-5.4 3.6-9.3 2.4 1.5 3.6 3.7 3.4 6.3 1.2-.8 1.9-2 2-3.5 2.2 1.8 4 4.1 4 6.6 0 3.5-2.6 6.1-6.5 6.1z"/>',
  swap: '<path d="M7 4 3 8l4 4"/><path d="M3 8h14"/><path d="m17 12 4 4-4 4"/><path d="M21 16H7"/>',
  gift: '<rect x="3.5" y="9" width="17" height="11.5" rx="1.5"/><path d="M3.5 13h17M12 9v11.5"/><path d="M12 9C9.5 9 7 8 7 6s2.5-2.2 5 3c2.5-5.2 5-5 5-3s-2.5 3-5 3z"/>',
};
const svg = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
// Spielwährung: Credits (CR). Der alte Münz-Name bleibt intern, angezeigt wird überall „CR“.
export const COIN = '<span class="cr" aria-hidden="true">CR</span>';
export const crTxt = (n) => `${Math.round(n).toLocaleString('de-DE')}<span class="cru"> CR</span>`;

export function createUI(stage, save, { onSettings, onClose, onOpen, onCar, onMode, onGift, onDuel, sound, garage }) {
  const $ = (s) => stage.querySelector(s);
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Avatar: eigenes Foto (nur lokal), vorgefertigter Avatar (av:…) oder Initialen – gleicher Stil wie die Fahrerkarte
  function cosTiles(kind) {
    const cur = cosCurrent(save)[kind === 'banner' ? 'b' : 'f'];
    return (kind === 'banner' ? BANNERS : FRAMES).map((it) => {
      const ok = cosStatus(save, kind, it).ok;
      const prev = kind === 'banner' ? `<span class="cprev bn-${it.key}"></span>` : `<span class="cprev fprev">${framed(avatar(save.profile.name, save.profile.avatar, 'cav'), it.key)}</span>`;
      return `<button class="cos rr-${it.r}${ok ? '' : ' lock'}${it.key === cur ? ' on' : ''}" data-k="${it.key}" aria-label="${esc(it.name)}${ok ? '' : ' (gesperrt)'}">${prev}<b>${esc(it.name)}</b><small>${ok ? RARITY[it.r] : esc(condText(it.c))}</small></button>`;
    }).join('');
  }
  function evOverview() {
    const kmNow = (save.career?.meters || 0) / 1000, done = save.career?.events || {};
    return Object.entries(EVENTS.list).map(([k, v]) => {
      const open = kmNow >= v.unlockKm;
      return `<div class="srow ev${open ? '' : ' lock'}"><span>${open ? '' : svg('lock', 14)}${esc(v.name)}</span><b>${open ? `${done[k] || 0}× geschafft` : `ab ${v.unlockKm.toLocaleString('de-DE')} km`}</b></div>`;
    }).join('');
  }
  const avatar = (name, src, cls = '') => `<span class="av ${cls}">${avatarMarkup(name, src && (src.startsWith('av:') || src.startsWith('data:image/')) ? src : '')}</span>`;
  const carName = (k) => (k ? vehicleInfo(k).name : '–');
  // Herstellerlogo als kleines Bild (lädt erst, wenn es gebraucht wird)
  const logoImg = (src, cls, size) => (src ? `<img class="${cls}" src="${src}" alt="" width="${size}" height="${size}" decoding="async" loading="lazy">` : '');
  const NITRO_IC = '<svg class="nic" viewBox="0 0 20 20" aria-hidden="true"><rect x="6" y="5" width="8" height="13" rx="3" fill="#D9DDE3"/><rect x="8" y="2.5" width="4" height="3" rx="1" fill="#D9DDE3"/></svg>';
  const rewardTxt = (r) => `${crTxt(r.coins)}${r.nitro ? ` <span class="rn2">${NITRO_IC}${r.nitro}</span>` : ''}`;

  // ---------- kleines Fenster (fremdes Profil, Tagesbelohnung) ----------
  const modalEl = el('<div id="modal" data-ui><div class="mcard"></div></div>');
  stage.appendChild(modalEl);
  function modal(html, bind) {
    modalEl.querySelector('.mcard').innerHTML = html;
    modalEl.classList.add('show');
    if (bind) bind(modalEl.querySelector('.mcard'));
  }
  function closeModal() { modalEl.classList.remove('show'); }
  modalEl.addEventListener('click', (e) => { if (e.target === modalEl || e.target.closest('[data-close]')) closeModal(); });

  // Tagesbelohnung als Block (im Fenster und auf der Aufgaben-Seite)
  function dailyHTML() {
    const st = dailyState(save);
    const first = Math.floor((st.next - 1) / 7) * 7 + 1;
    let days = '';
    for (let d = first; d < first + 7; d++) {
      const r = dailyReward(d);
      const cls = d <= st.streak && (st.claimed || d < st.next) ? 'done' : (!st.claimed && d === st.next) ? 'today' : '';
      days += `<div class="day ${cls}${(d - 1) % 7 === 6 ? ' big' : ''}"><span class="dn">Tag ${d}</span>${COIN}<b>${fmt(r.coins)}</b>${r.nitro ? `<span class="dnit">${NITRO_IC}${r.nitro}</span>` : ''}</div>`;
    }
    const r = dailyReward(st.next);
    return `<div class="dailybox">
        <div class="dh"><span class="dt">${svg('gift', 20)}Tagesbelohnung</span><span class="streak${st.streak ? ' on' : ''}">${svg('flame', 18)}${st.streak} ${st.streak === 1 ? 'Tag' : 'Tage'} Serie</span></div>
        <div class="days">${days}</div>
        ${st.claimed ? '<button class="carbtn wide" disabled>Morgen wieder da</button>'
          : `<button class="carbtn go wide" data-claimdaily>Abholen · ${rewardTxt(r)}</button>`}
        <p class="dnote">${st.claimed ? 'Komm morgen wieder, sonst beginnt deine Serie von vorn.' : r.bonus ? `Serien-Bonus +${r.bonus} %` : 'Jeden Tag abholen hält die Serie am Leben.'}</p>
      </div>`;
  }
  function bindDaily(root, after) {
    const b = root.querySelector('[data-claimdaily]');
    if (!b) return;
    b.addEventListener('click', () => {
      const r = claimDaily(save);
      if (!r) return;
      sound.play('coins');
      if (navigator.vibrate && save.settings.vibration) navigator.vibrate([20, 30, 20]);
      refresh();
      after();
    });
  }
  /** beim Start im Menü: Tagesbelohnung anbieten, wenn noch nicht abgeholt */
  function showDaily() {
    if (dailyState(save).claimed || openName) return;
    const render = () => modal(`${dailyHTML()}<button class="glink" data-close>Später</button>`, (c) => bindDaily(c, () => { render(); setTimeout(closeModal, 900); }));
    render();
  }

  // ---------- Leerlauf: Rekord und Credits unter dem Logo ----------
  const info = el(`<div id="idleinfo">
      <div class="plate"><span class="pk">Rekord</span><span class="pv" id="ibest">0</span></div>
      <div class="plate"><span class="pv"><span id="icoins">0</span><span class="cru">CR</span></span></div>
    </div>`);
  const wishEl = el('<div id="iwish" class="iwish" hidden></div>');
  $('#title').appendChild(info);
  $('#title').appendChild(wishEl);

  // ---------- Spielmodus: Klassisch oder Geisterfahrer (gespeichert) ----------
  const MODE_DESC = { klassisch: '', geister: 'Alle kommen dir entgegen. Wie lange hältst du durch?' };
  const modesel = el(`<div id="modesel" data-ui>
      <div class="seg" role="tablist"><button data-mode="klassisch" role="tab">Klassisch</button><button data-mode="geister" role="tab">Geisterfahrer</button></div>
      <div class="mdesc"></div>
      <button class="duelbtn" id="duelbtn">1v1 gegen Freunde</button>
    </div>`);
  $('#title').appendChild(modesel);
  modesel.querySelector('#duelbtn').addEventListener('click', (e) => { e.stopPropagation(); if (onDuel) onDuel(); });
  modesel.querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (b && b.dataset.mode !== save.mode && onMode) onMode(b.dataset.mode);
  });
  function showMode() {
    const m = save.mode === 'geister' ? 'geister' : 'klassisch';
    modesel.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
    modesel.querySelector('.mdesc').textContent = MODE_DESC[m];
    modesel.classList.toggle('desc', !!MODE_DESC[m]);
  }

  // ---------- Leiste unten ----------
  const bar = el(`<nav id="menubar" data-ui>
      <button data-sheet="garage">${svg('garage')}<span>Garage</span></button>
      <button data-sheet="tuning">${svg('tuning')}<span>Tuning</span></button>
      <button data-sheet="aufgaben">${svg('tasks')}<span>Aufgaben</span><i class="bdot" id="taskdot"></i></button>
      <button data-sheet="pass">${svg('star')}<span>Pass</span><i class="bdot" id="passdot"></i></button>
      <button data-sheet="liste">${svg('liste')}<span>Bestenliste</span></button>
      <button data-sheet="profil">${svg('profile')}<span>Profil</span></button>
    </nav>`);
  stage.appendChild(bar);

  // ---------- Vollbild-Seiten ----------
  const screen = el(`<div id="screen" data-ui>
      <header>
        <h2 id="screentitle"></h2>
        <div class="plate hc"><span id="scoins">0</span><span class="cru">CR</span></div>
        <button class="x" aria-label="Schließen">${svg('close', 24)}</button>
      </header>
      <div id="screenbody"></div>
    </div>`);
  stage.appendChild(screen);
  let openName = null;
  let carIndex = 0;
  let focusKey = null;     // Garage mit diesem Auto öffnen (z. B. nach einer Lieferung)
  let tuneCar = null, tuneArea = null;   // zuletzt im Tuning gezeigtes Auto und Bereich
  let tuneOsub = null;                  // zuletzt gezeigter Optik-Tab (lack, sticker, extras)
  let tuneReturn = false, ocatStart = null;
  let plateCar = null;                    // (alt) Kennzeichen je Auto – seit dem Fahrerprofil gilt ein persönliches Kennzeichen
  let plateFrom = 'profil';               // wohin „Abbrechen“ auf der Kennzeichen-Seite zurückführt
  let lbTab = 'week';

  // Statistik als Kacheln (eigene oder von anderen aus der Online-Liste)
  function localStats() {
    const s = save.stats;
    const fav = Object.entries(save.carRuns || {}).sort((a, b) => b[1] - a[1])[0];
    return {
      runs: s.runs, km: Math.round(s.meters / 100) / 10, bestKm: Math.round(s.bestMeters / 100) / 10, topSpeed: s.topSpeed,
      haarscharf: s.haarscharf, escapes: s.escapes, policeCrashed: s.policeCrashed, draengler: s.draengler, nitro: s.nitro,
      bestMult: s.bestMult, playTime: s.playTime, streak: save.daily.best || 0, missions: s.missions, cars: save.cars.owned.length,
      fav: fav ? fav[0] : '',
    };
  }
  function statsHTML(st, best) {
    const dec = (n) => String(n ?? 0).replace('.', ',');
    const time = (sec) => { const m = Math.floor((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`; };
    const items = [
      ['Rekord', best != null ? fmt(best) : null],
      ['Runden', st.runs != null ? fmt(st.runs) : null],
      ['Kilometer', st.km != null ? dec(st.km) : null],
      ['Längste Fahrt', st.bestKm != null ? `${dec(st.bestKm)} km` : null],
      ['Höchsttempo', st.topSpeed ? `${st.topSpeed} km/h` : null],
      ['Haarscharf', st.haarscharf != null ? fmt(st.haarscharf) : null],
      ['Polizei abgehängt', st.escapes != null ? fmt(st.escapes) : null],
      ['Polizei gecrasht', st.policeCrashed != null ? fmt(st.policeCrashed) : null],
      ['Drängler ausgewichen', st.draengler != null ? fmt(st.draengler) : null],
      ['Nitro gezündet', st.nitro != null ? fmt(st.nitro) : null],
      ['Bester Multiplikator', st.bestMult ? `×${st.bestMult}` : null],
      ['Fahrzeit', st.playTime != null ? time(st.playTime) : null],
      ['Längste Serie', st.streak != null ? `${st.streak} ${st.streak === 1 ? 'Tag' : 'Tage'}` : null],
      ['Aufgaben geschafft', st.missions != null ? fmt(st.missions) : null],
      ['Autos', st.cars != null ? `${st.cars} / ${CARS.length}` : null],
      ['Lieblingsauto', st.fav ? carName(st.fav) : null],
    ].filter((x) => x[1] != null);
    return `<div class="stats">${items.map(([k, v]) => `<div class="stat"><b>${esc(v)}</b><span>${k}</span></div>`).join('')}</div>`;
  }

  // Ziehen dreht das Auto in der 3D-Vorschau
  // Auto auf der Drehscheibe in die freie Fläche über der Leiste setzen (die Leiste ist je nach Auto unterschiedlich hoch)
  function fit3d(body) {
    const go = () => {
      const hd = screen.querySelector('header');
      const pn = body.querySelector('.carpanel');
      if (!pn || !body.isConnected) return;
      const top = hd ? hd.getBoundingClientRect().bottom : 0, bot = pn.getBoundingClientRect().top;
      garage.focus(top, bot);
      // Platzhalter-Symbol an dieselbe Stelle wie ein Auto
      const ph = body.querySelector('#phsym');
      if (ph && ph.offsetParent) ph.style.top = `${top + (bot - top) * 0.46 - ph.offsetParent.getBoundingClientRect().top - 60}px`;
    };
    go();
    requestAnimationFrame(go);
    setTimeout(go, 320);
  }
  function dragRotate(st) {
    let px = null;
    st.addEventListener('pointerdown', (e) => { px = e.clientX; garage.dragging = true; try { st.setPointerCapture(e.pointerId); } catch { /* egal */ } });
    st.addEventListener('pointermove', (e) => { if (px === null) return; const d = e.clientX - px; px = e.clientX; garage.drag(d); });
    const up = () => { if (px === null) return; px = null; garage.dragging = false; };
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
  }

  // Tuning-Bühne: ein Finger dreht (waagerecht) und kippt (senkrecht), zwei Finger oder Mausrad zoomen.
  // Im Sticker-Modus „Platzieren“ gehört ein einzelner Finger dem Sticker (place(type, event)).
  function stageInput(st, place) {
    const pts = new Map();
    let pinch = 0, mode = null;
    st.style.touchAction = 'none';
    st.addEventListener('pointerdown', (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { st.setPointerCapture(e.pointerId); } catch { /* egal */ }
      if (pts.size === 2) {
        if (mode === 'place') place('up', e);
        mode = 'pinch'; garage.dragging = false;
        const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y);
        return;
      }
      if (pts.size > 2) return;
      if (place && place.active()) { mode = 'place'; place('down', e); return; }
      mode = 'orbit'; garage.dragging = true;
    });
    st.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX; p.y = e.clientY;
      if (mode === 'pinch' && pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0 && d > 0) garage.zoomBy(pinch / d);
        pinch = d;
      } else if (mode === 'orbit') { garage.drag(dx); garage.tilt(dy * 0.22); }
      else if (mode === 'place') place('move', e);
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (mode === 'place') place('up', e);
      if (pts.size === 0) { mode = null; garage.dragging = false; }
      else if (mode === 'pinch' && pts.size === 1) mode = null;
    };
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
    st.addEventListener('wheel', (e) => { e.preventDefault(); garage.zoomBy(e.deltaY > 0 ? 1.08 : 1 / 1.08); }, { passive: false });
  }
  let leaveHook = null;       // Optik verlassen (Menü zu oder andere Seite): gespeicherten Zustand wiederherstellen
  const runLeave = () => { if (leaveHook) { const f = leaveHook; leaveHook = null; f(); } };

  // ---------- Kennzeichen ändern: Bestätigung mit Vorschau alt/neu, Preis, Guthaben ----------
  function confirmPlate(np, back) {
    return new Promise((resolve) => {
      const cost = nextPlateCost(save.profile.plateChanges), have = save.coins, ok = have >= cost;
      modal(`<div class="pconf"><h3>${ok ? 'Kennzeichen ändern?' : 'Nicht genug Credits'}</h3>
          <span class="fl">Bisheriges Kennzeichen</span><canvas width="1024" height="300" id="pcold"></canvas>
          <span class="fl">Neues Kennzeichen</span><canvas width="1024" height="300" id="pcnew"></canvas>
          ${ok ? `<dl><dt>Aktuelles Guthaben</dt><dd>${crTxt(have)}</dd><dt>Änderungskosten</dt><dd>${crTxt(cost)}</dd><dt>Verbleibendes Guthaben</dt><dd>${crTxt(have - cost)}</dd><dt>Nächste Änderung</dt><dd>${crTxt(nextPlateCost(save.profile.plateChanges + 1))}</dd></dl>`
            : `<p class="tuinfo">Für diese Kennzeichenänderung benötigst du ${crTxt(cost)}.<br>Dein Guthaben beträgt ${crTxt(have)}.<br>Dir fehlen noch ${crTxt(cost - have)}.</p>`}
          <p class="err" id="pcerr" role="alert"></p>
          <div class="pbtns"><button class="carbtn" id="pcno">Abbrechen</button><button class="carbtn buy" id="pcyes" ${ok ? '' : 'disabled'}>Für ${cost.toLocaleString('de-DE')} CR ändern</button></div></div>`, (c) => {
        drawPlate(c.querySelector('#pcold'), save.plate);
        drawPlate(c.querySelector('#pcnew'), np);
        c.querySelector('#pcno').addEventListener('click', () => { closeModal(); resolve(false); });
        const yes = c.querySelector('#pcyes');
        yes.addEventListener('click', async () => {
          if (yes.disabled) return;
          yes.disabled = true;                       // mehrfaches Tippen bucht nicht doppelt ab
          if (navigator.onLine) {
            try { if (!(await claimPlate(save, np))) { c.querySelector('#pcerr').textContent = 'Dieses Kennzeichen hat schon jemand.'; resolve('Dieses Kennzeichen hat schon jemand.'); return; } } catch { /* offline: später */ }
          }
          const r = changePersonalPlate(save, np);
          if (!r.ok) { c.querySelector('#pcerr').textContent = r.msg; yes.disabled = false; return; }
          closeModal(); onCar(); refresh(); sound.play('coins', { gain: 0.7 });
          resolve(true); back();
        });
      });
    });
  }

  // ---------- Fahrerprofil: Einrichtung, Profil-Chip oben links ----------
  const chip = el('<button id="pchip" data-ui aria-label="Fahrerprofil öffnen"></button>');
  $('#title').appendChild(chip);
  chip.addEventListener('click', () => open('profil'));
  function renderChip() {
    const p = save.profile;
    chip.hidden = !p.setup;
    chip.innerHTML = `${avatarMarkup(p.name, p.avatar, 'chipav')}<span><b>${esc(p.name)}</b><small>#${esc(p.driverId || '')}</small></span>`;
  }
  function onboard() {
    startOnboarding({
      stage, save, garage, sound, modal, closeModal,
      carName: (k) => (CARS.find((c) => c.key === k) || {}).name || k,
      checkFree: (p) => plateFree(save, p),
      async claim(p, name) {
        if (!navigator.onLine) return true;            // offline: Sperre wird beim nächsten Abgleich nachgeholt
        const was = save.profile.name;
        try {
          save.profile.name = name;
          await pushProfile(save);
          return (await claimPlate(save, p)) ? true : 'Dieses Kennzeichen hat schon jemand. Bitte ein anderes wählen.';
        } catch { return true; } finally { save.profile.name = was; }
      },
      sync: () => sync(save).catch(() => {}),
      showCar: () => onCar(),
      onDone: () => { renderChip(); refresh(); },
    });
  }

  // Profil bearbeiten: Name und Bild (kostenlos); interne ID, Fahrer-ID und Fortschritt bleiben gleich
  function editProfile(done, init = {}) {
    let av = init.av ?? save.profile.avatar;
    const nm = init.name ?? save.profile.name;
    modal(`<div class="pedit"><h3>Profil bearbeiten</h3>
        <button class="ob-av" id="peav" aria-label="Profilbild wählen">${avatarMarkup(nm, av, 'big')}<span class="cam">+</span></button>
        ${av ? '<button class="glink" id="pedel">Profilbild entfernen</button>' : ''}
        <div class="field"><input id="pename" class="pin" maxlength="24" value="${esc(nm)}" placeholder="Dein Spielername"><div class="ob-cnt"><span id="pemsg" role="status"></span><span id="pecnt"></span></div></div>
        <div class="pbtns"><button class="carbtn" data-close>Abbrechen</button><button class="carbtn go" id="pesave">Speichern</button></div></div>`, (c) => {
      const inp = c.querySelector('#pename'), msg = c.querySelector('#pemsg'), btn = c.querySelector('#pesave');
      const upd = () => { const m = validName(inp.value); msg.textContent = m; btn.disabled = !!m; c.querySelector('#pecnt').textContent = `${[...cleanName(inp.value)].length}/16`; };
      inp.addEventListener('input', upd); upd();
      c.querySelector('#pedel')?.addEventListener('click', (e) => { av = ''; c.querySelector('#peav').innerHTML = `${avatarMarkup(inp.value, '', 'big')}<span class="cam">+</span>`; e.target.remove(); });
      c.querySelector('#peav').addEventListener('click', () => chooseAvatar({ modal, closeModal, name: inp.value, current: av, onPick: (a) => setTimeout(() => editProfile(done, { name: inp.value, av: a }), 0) }));
      btn.addEventListener('click', () => {
        if (validName(inp.value)) return;
        save.profile.name = cleanName(inp.value); save.profile.avatar = av;
        writeSave(save); renderChip(); closeModal(); sound.play('exit', { gain: 0.6 });
        sync(save).catch(() => {});
        done();
      });
    });
  }

  // ---------- Code einlösen: Eingabe XXXX-XXXX-XXXX-XXXX, Prüfung nur auf dem Server ----------
  function redeemDialog(hint) {
    modal(`<div class="gift"><button class="gx" data-close aria-label="Schließen">${svg('close', 22)}</button>
        <div class="gic">${svg('gift', 34)}</div><h3>Code einlösen</h3>
        <p class="gdesc">${hint ? esc(hint) : 'Gib deinen Geschenkcode ein, um exklusive Belohnungen zu erhalten.'}</p>
        <div class="gfield"><input id="gcode" class="pin" inputmode="text" autocapitalize="characters" autocomplete="one-time-code" spellcheck="false" maxlength="19" placeholder="XXXX-XXXX-XXXX-XXXX" aria-label="Geschenkcode">
          <button class="gpaste" id="gpaste" aria-label="Aus der Zwischenablage einfügen">Einfügen</button></div>
        <p class="err" id="gmsg" role="alert"></p>
        <div class="pbtns"><button class="carbtn" data-close>Abbrechen</button><button class="carbtn go" id="gredeem" disabled>Einlösen</button></div></div>`, (c) => {
      const inp = c.querySelector('#gcode'), btn = c.querySelector('#gredeem'), msg = c.querySelector('#gmsg');
      const fmt = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16).replace(/(.{4})(?=.)/g, '$1-');
      const upd = () => { const v = fmt(inp.value); if (inp.value !== v) inp.value = v; btn.disabled = v.replace(/-/g, '').length < 16; msg.textContent = ''; };
      inp.addEventListener('input', upd);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !btn.disabled) btn.click(); });
      inp.addEventListener('focus', () => setTimeout(() => inp.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300));   // Tastatur verdeckt nichts
      c.querySelector('#gpaste').addEventListener('click', async () => { try { inp.value = await navigator.clipboard.readText(); upd(); inp.focus(); } catch { msg.textContent = 'Einfügen nicht erlaubt – bitte lange tippen und „Einfügen“ wählen.'; } });
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true; btn.classList.add('busy'); inp.disabled = true;
        btn.innerHTML = '<span class="spin" aria-hidden="true"></span>Prüfe …';
        const r = await redeemGift(save, inp.value);
        btn.classList.remove('busy'); inp.disabled = false; btn.textContent = 'Einlösen';
        if (!r.ok) { btn.disabled = false; msg.textContent = r.msg; c.querySelector('.gift').classList.remove('shake'); void c.offsetWidth; c.querySelector('.gift').classList.add('shake'); sound.play('tap', { gain: 0.5, rate: 0.6 }); return; }
        btn.classList.add('flash');
        refresh();
        setTimeout(() => { closeModal(); if (onGift) onGift(r.items); }, 260);
      });
      setTimeout(() => inp.focus(), 120);
    });
  }

  /** Spielstand übertragen: alter Gerät → Code, neues Gerät → Code eingeben (z. B. vom Browser in die Android-App) */
  function transferDialog() {
    modal(`<div class="gift"><button class="gx" data-close aria-label="Schließen">${svg('close', 22)}</button>
        <div class="gic">${svg('swap', 34)}</div><h3>Spielstand übertragen</h3>
        <p class="gdesc">Auf dem <b>alten Gerät</b> einen Code erstellen und auf dem <b>neuen</b> eingeben, z. B. vom Browser in die Android-App. Danach ist es dasselbe Online-Profil. Der Code gilt 30 Minuten und nur einmal.</p>
        <div class="pbtns"><button class="carbtn go" id="tmake">Code erstellen</button></div>
        <p class="tcode" id="tcode" hidden></p>
        <div class="gfield"><input id="tin" class="pin" inputmode="text" autocapitalize="characters" spellcheck="false" maxlength="11" placeholder="XXXXX-XXXXX" aria-label="Übertragungscode">
          <button class="gpaste" id="tget" disabled>Laden</button></div>
        <p class="err" id="tmsg" role="alert"></p></div>`, (c) => {
      const msg = c.querySelector('#tmsg'), inp = c.querySelector('#tin'), get = c.querySelector('#tget'), make = c.querySelector('#tmake'), out = c.querySelector('#tcode');
      make.addEventListener('click', async () => {
        make.disabled = true; make.textContent = 'Erstelle …'; msg.textContent = '';
        const r = await createTransfer(save);
        make.disabled = false; make.textContent = 'Neuen Code erstellen';
        if (!r.ok) { msg.textContent = r.msg; return; }
        out.hidden = false; out.innerHTML = `<b>${r.code}</b><small>Auf dem neuen Gerät unter Einstellungen → Spielstand übertragen eingeben.</small>`;
        try { await navigator.clipboard.writeText(r.code); } catch { /* egal */ }
      });
      inp.addEventListener('input', () => { const v = fmtCode(inp.value); if (inp.value !== v) inp.value = v; get.disabled = v.replace('-', '').length < 10; msg.textContent = ''; });
      get.addEventListener('click', async () => {
        get.disabled = true; get.textContent = '…';
        const r = await fetchTransfer(inp.value);
        get.textContent = 'Laden';
        if (!r.ok) { get.disabled = false; msg.textContent = r.msg; return; }
        const s2 = r.save;
        c.querySelector('.gift').innerHTML = `<h3>Spielstand gefunden</h3><p class="gdesc"><b>${esc(s2.profile.name || 'Fahrer')}</b> · ${(s2.cars.owned || []).length} Autos · ${Math.round(s2.coins || 0).toLocaleString('de-DE')} CR<br>Der Spielstand auf <b>diesem</b> Gerät wird ersetzt (eine Sicherung bleibt auf dem Gerät).</p>
          <div class="pbtns"><button class="carbtn" data-close>Abbrechen</button><button class="carbtn go" id="tok">Übernehmen</button></div>`;
        c.querySelector('[data-close]').addEventListener('click', () => closeModal());
        c.querySelector('#tok').addEventListener('click', () => {
          try { localStorage.setItem('autobahn.save.vorUebertragung', JSON.stringify(save)); } catch { /* voll */ }
          if (!writeSave(s2)) { c.querySelector('.gdesc').textContent = 'Speichern ging nicht (Speicher voll?).'; return; }
          location.reload();
        });
      });
    });
  }

  function refreshPass() { const d = $('#passdot'); if (d) d.classList.toggle('on', P.claimable(save) > 0); }

  const screens = {
    garage: {
      title: 'Garage',
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="phsym" id="phsym" hidden>${svg('car', 92)}<span>Demnächst verfügbar</span></div>
          <div class="carpanel">
            <div class="carrow">
              <button class="arrow l" aria-label="Voriges Auto">${svg('left', 26)}</button>
              <div class="carname" id="carname"></div>
              <button class="arrow r" aria-label="Nächstes Auto">${svg('right', 26)}</button>
            </div>
            <div class="carspec" id="carspec"></div>
            <div class="unlock" id="unlock"></div>
            <div class="carbtns"><button class="carbtn" id="carbtn"></button><button class="wishbtn" id="wishbtn" aria-pressed="false" aria-label="Als Wunschauto markieren">${svg('star', 22)}</button><button class="wishbtn fav" id="favbtn" aria-pressed="false" aria-label="Als Favorit markieren" hidden>${svg('heart', 22)}</button></div>
          </div>`;
      },
      bind(body) {
        const btn = body.querySelector('#carbtn');
        const wishBtn = body.querySelector('#wishbtn');
        const favBtn = body.querySelector('#favbtn');
        const dec = (n) => String(n).replace('.', ',');
        // Reihenfolge beim Blättern: Favoriten (gekaufte Autos) zuerst, dann alle anderen wie gewohnt
        const favs = () => (save.cars.favs ||= []);
        const order = () => {
          const f = favs().map((k) => VEHICLES.findIndex((v) => v.key === k)).filter((i) => i >= 0 && save.cars.owned.includes(VEHICLES[i].key));
          return [...f, ...VEHICLES.map((_, i) => i).filter((i) => !f.includes(i))];
        };
        const step = (d) => { const o = order(); show(o.at((o.indexOf(carIndex) + d + o.length) % o.length), d); };
        const kmTxt = (m) => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 });
        const bar = (v, g) => `<div class="ubar"><i style="width:${Math.round(100 * Math.min(1, v / Math.max(1, g)))}%"></i></div>`;
        const show = (i, dir) => {
          carIndex = (i + VEHICLES.length) % VEHICLES.length;
          const v = VEHICLES[carIndex];
          const st = carState(save, v.key);
          const c = v.car;
          // 3D nur für eingebaute Autos; Platzhalter bekommen ein neutrales Symbol, kein Ersatzmodell
          if (c) { garage.show(CARS.indexOf(c), dir, selOf(customFor(save, c.key, c.paint)), plateOf(save, c.key)); garage.lower(steerOf(tuneOf(save, c.key)).lower); }
          else garage.empty();
          body.querySelector('#phsym').hidden = !!c;
          body.querySelector('.carpanel').classList.toggle('sel', st.status === 'selected');
          // Hersteller-Emblem, Marke (+ Performance-Abteilung), Modell
          body.querySelector('#carname').innerHTML = `${logoImg(v.logo, 'blogo', 52)}<span class="bname"><span>${esc(v.brandName)}</span>${v.perfLogo ? `<img class="plogo" src="${v.perfLogo}" alt="${esc(v.perf)}" title="${esc(v.perfName)}" height="18" decoding="async">` : ''}</span><span class="mname">${esc(v.model)}</span>`;
          body.querySelector('#carname').setAttribute('aria-label', v.name);
          body.querySelector('#carspec').innerHTML = c
            ? `<span class="cs"><b>${c.ps}</b> PS</span><i class="csep"></i><span class="cs"><b>${dec(c.t100)}</b> s auf 100</span><i class="csep"></i><span class="cs"><b>${c.vmax}</b> km/h</span>`
            : `<span class="soon">${svg('clock', 15)}Demnächst verfügbar</span>`;
          // Freischaltung: Preis, Kilometer (mit Fortschritt) oder Sonderaufgabe
          let u = '';
          if (v.special) {
            const p = st.prog, isKm = v.special.unit === 'km';
            u = `<div class="ul">${svg('star', 15)}<span>Sonderaufgabe: ${esc(v.special.task)}</span></div>${bar(p.value, p.goal)}
              <div class="us">${isKm ? `${kmTxt(p.value)} / ${kmTxt(p.goal)} km` : `${fmt(p.value)} / ${fmt(p.goal)} ${v.special.unit}`}${p.done ? ' · Aufgabe erfüllt' + (v.playable ? '' : ' – gespeichert') : ' · danach kostenlos'}</div>`;
          } else if (v.pass && !st.owned) {
            u = `<div class="ul">${svg('star', 15)}<span>Nur im Battle Pass · Stufe ${v.pass.tier} (${v.pass.track === 'p' ? 'Premium' : 'Gratis'})</span></div><div class="us">Nicht im Shop kaufbar – im Pass freispielen.</div>`;
          } else if (st.owned) {
            u = `<div class="ul">${svg(st.selected ? 'check' : 'key', 15)}<span>${st.selected ? 'Ausgewählt – dein Auto' : 'Im Besitz'}${favs().includes(v.key) ? ' · Favorit' : ''}</span></div>
              <div class="us">Mit diesem Auto gefahren: ${kmTxt(save.career.carMeters[v.key] || 0)} km</div>`;
          } else {
            u = `<div class="ul">${svg(st.status === 'soon' ? 'clock' : st.kmOk ? 'cart' : 'lock', 15)}<span>${v.km ? `Ab ${fmt(v.km)} km` : 'Sofort'} · ${crTxt(v.price)}</span></div>`;
            if (v.km) u += `${bar(st.kmDone, st.kmNeed)}<div class="us">Gefahren: ${kmTxt(Math.min(st.kmDone, st.kmNeed))} / ${fmt(v.km)} km${st.kmLeft > 0 ? ` · noch ${kmTxt(st.kmLeft)} km` : ' · Strecke erreicht'}</div>`;
            if (st.missingCr > 0) u += `<div class="us">Noch ${crTxt(st.missingCr)} bis zum Preis</div>`;
          }
          if (save.career.wish === v.key && !st.owned) {
            u += `<div class="uw">${svg('star', 14)}Wunschauto${st.status === 'soon' ? ' · Demnächst verfügbar' : ''}${!v.special && st.kmLeft > 0 ? ` · noch ${kmTxt(st.kmLeft)} km` : ''}${!v.special && st.missingCr > 0 ? ` · noch ${crTxt(st.missingCr)}` : ''}</div>`;
          }
          body.querySelector('#unlock').innerHTML = u;
          // Knopf: nur eingebaute Autos sind kaufbar oder auswählbar
          btn.className = 'carbtn';
          btn.disabled = false;
          if (st.status === 'selected') { btn.innerHTML = `${svg('check', 18)}Ausgewählt`; btn.classList.add('own'); btn.disabled = true; }
          else if (st.status === 'owned') { btn.textContent = 'Fahren'; btn.classList.add('go'); }
          else if (st.status === 'buy') { btn.innerHTML = `Kaufen · ${crTxt(v.price)}`; btn.classList.add('buy'); }
          else if (st.status === 'soon') { btn.innerHTML = `${svg('clock', 18)}Demnächst verfügbar`; btn.disabled = true; }
          else if (st.status === 'pass') { btn.innerHTML = `${svg('star', 18)}Battle Pass · Stufe ${v.pass.tier}`; btn.disabled = true; }
          else if (st.status === 'km') { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${kmTxt(st.kmLeft)} km`; btn.disabled = true; }
          else if (st.status === 'cr') { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${crTxt(st.missingCr)}`; btn.disabled = true; }
          else { btn.innerHTML = `${svg('star', 18)}Sonderaufgabe`; btn.disabled = true; }
          wishBtn.hidden = st.owned;
          wishBtn.setAttribute('aria-pressed', String(save.career.wish === v.key));
          // Favorit nur bei gekauften Autos
          favBtn.hidden = !st.owned;
          const isFav = favs().includes(v.key);
          favBtn.setAttribute('aria-pressed', String(isFav));
          favBtn.setAttribute('aria-label', isFav ? 'Favorit entfernen' : 'Als Favorit markieren');
          fit3d(body);
        };
        btn.addEventListener('click', () => {
          const v = VEHICLES[carIndex];
          const st = carState(save, v.key);
          if (st.status === 'owned') {
            if (!selectCar(save, v.key)) return;
            sound.play('tap', { gain: 0.6 });
            refresh(); onCar(); show(carIndex, 0);
          } else if (st.status === 'buy') {
            // Kauf erst nach ausdrücklicher Bestätigung
            modal(`<div class="buyconf"><h3>Kauf bestätigen</h3><p class="bname">${esc(v.name)}</p>
                <dl><dt>Preis</dt><dd>${crTxt(v.price)}</dd><dt>Guthaben</dt><dd>${crTxt(save.coins)}</dd><dt>Danach</dt><dd>${crTxt(save.coins - v.price)}</dd></dl>
                <button class="carbtn buy wide" data-buy>Kaufen · ${crTxt(v.price)}</button><button class="carbtn wide" data-close>Abbrechen</button></div>`, (m) => {
              m.querySelector('[data-buy]').addEventListener('click', () => {
                if (!buyCar(save, v.key)) { closeModal(); return; }
                selectCar(save, v.key);
                sound.play('coins');
                closeModal(); refresh(); onCar(); show(carIndex, 0);
              });
            });
          }
        });
        wishBtn.addEventListener('click', () => { setWish(save, VEHICLES[carIndex].key); sound.play('tap', { gain: 0.5 }); refresh(); show(carIndex, 0); });
        favBtn.addEventListener('click', () => {
          const k = VEHICLES[carIndex].key, f = favs();
          if (f.includes(k)) f.splice(f.indexOf(k), 1); else f.push(k);
          writeSave(save);
          sound.play('tap', { gain: 0.5 });
          show(carIndex, 0);
        });
        body.querySelector('.arrow.l').addEventListener('click', () => { step(-1); sound.play('tap', { gain: 0.5 }); });
        body.querySelector('.arrow.r').addEventListener('click', () => { step(1); sound.play('tap', { gain: 0.5 }); });
        dragRotate(body.querySelector('#carstage'));
        carIndex = Math.max(0, VEHICLES.findIndex((v) => v.key === (focusKey || save.cars.selected))); focusKey = null;
        show(carIndex, 1);
      },
    },
    tuning: {
      title: 'Tuning',
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="carpanel shoppanel tunepanel">
            <div class="carrow tucar">
              <button class="arrow l" aria-label="Voriges Auto">${svg('left', 22)}</button>
              <div class="carname small" id="tucar"></div>
              <button class="arrow r" aria-label="Nächstes Auto">${svg('right', 22)}</button>
            </div>
            <div class="cats" role="tablist">${[...TUNE_AREAS.map((a) => [a.key, a.name]), ['optik', 'Optik']].map(([k, n]) => `<button role="tab" data-area="${k}">${n}<sup></sup></button>`).join('')}</div>
            <div class="tubody" id="tubody"></div>
            <button class="carbtn" id="tubtn"></button>
          </div>`;
      },
      bind(body) {
        // Tuning gilt je Auto: alle eigenen Autos lassen sich hier durchblättern, ohne die Auswahl zu ändern
        const owned = () => { const o = CARS.filter((c) => save.cars.owned.includes(c.key)), f = save.cars.favs || []; return [...o.filter((c) => f.includes(c.key)).sort((a, b) => f.indexOf(a.key) - f.indexOf(b.key)), ...o.filter((c) => !f.includes(c.key))]; };
        // startet beim gewählten Auto; zurück von der Kennzeichen-Seite beim zuletzt getunten
        let car = CARS.find((c) => c.key === (tuneReturn && tuneCar ? tuneCar : save.cars.selected)) || CARS[0];
        let area = tuneArea || 'motor';
        if (tuneReturn) ocatStart = 'plate';
        tuneReturn = false;
        let view = null;                          // angezeigte Stufe
        let lastArea = null;                      // Leistungsbereich vor der Optik (Zurück-Pfeil)
        // Optik: Lack | Sticker (optikui.js) und Extras (Tönung, Unterboden, Kennzeichen)
        let osub = ocatStart ? 'extras' : (tuneOsub || 'lack');
        let ocat = ocatStart || 'tint';
        ocatStart = null;
        const optik = createOptikUI({ save, garage, crTxt, esc, svg, modal, closeModal, sound, writeSave, refresh: () => { refresh(); $('#scoins').textContent = fmt(save.coins); }, fit3d: () => fit3d(body), onApply: () => apply() });
        // Unterboden (Extras): eigener Bereich mit Farbkreis, Modi, Intensität; Kauf wie bisher einmal je Auto
        const glowUI = createGlowUI({ save, garage, crTxt, svg, modal, closeModal, sound, writeSave, refresh: () => { refresh(); $('#scoins').textContent = fmt(save.coins); },
          onApply: () => apply(), price: OPTIK_PRICE.glow, carName: () => esc(car.name) });
        let glowCust = null;
        leaveHook = () => { optik.leave(); glowUI.leave(); garage.hold = false; };
        let custom, preview, t, pick;
        const btn = body.querySelector('#tubtn');
        const tb = body.querySelector('#tubody');
        const priceOf = (k) => OPTIK_PRICE[k];
        const isSel = () => car.key === save.cars.selected;
        const apply = () => { if (isSel()) onCar(); };
        const loadCar = (dir) => {
          if (custom) optik.leave();
          custom = customFor(save, car.key, car.paint);
          optik.enter(car, custom);
          preview = selOf(custom);
          t = tuneOf(save, car.key);
          tuneCar = car.key;
          garage.show(CARS.indexOf(car), dir, preview, plateOf(save, car.key), true);
          garage.lower(steerOf(t).lower);
          body.querySelector('#tucar').innerHTML = `${logoImg(vehicleInfo(car.key).logoSmall, 'tlogo', 26)}${esc(car.name)}${isSel() ? '' : ' <small>nicht gewählt</small>'}`;
          const many = owned().length > 1;
          body.querySelectorAll('.tucar .arrow').forEach((x) => { x.hidden = !many; });
          view = null;
          pick = custom[ocat] ? custom[ocat].sel : null;
        };
        const stageBtn = (a, n) => {
          const s = t[a.key];
          const cls = n === s.on ? 'inst' : n <= s.lvl ? 'own' : n === s.lvl + 1 ? 'next' : 'lock';
          const sub = n === s.on ? 'Eingebaut' : n <= s.lvl ? 'Gekauft' : crTxt(a.stages[n - 1].price);
          return `<button class="stg ${cls}${n === view ? ' on' : ''}" data-n="${n}" aria-pressed="${n === view}"><b>${ROMAN[n]}</b><small>${n === 0 && n !== s.on ? 'Gratis' : sub}</small></button>`;
        };
        const effTable = (a, n) => {
          if (n === 0) return `<p class="tuinfo">Serienzustand: ${esc(a.info.toLowerCase())} gibt es ab Stufe I.</p>`;
          return `<table class="tueff"><tbody>${effectRows(a.key, car, n).map(([l, x, y]) => `<tr><th>${l}</th><td>${x}</td><td class="to">${y}</td></tr>`).join('')}</tbody></table>`;
        };
        const render = () => {
          if (glowUI.active() && !(area === 'optik' && osub === 'extras' && ocat === 'glow' && glowCust === custom)) { glowUI.leave(); glowCust = null; }
          // Optik: kompaktes Panel, damit die 3D-Vorschau frei bleibt (Bereichsleiste ausgeblendet, Zurück-Pfeil in den Tabs)
          body.querySelector('.tunepanel').classList.toggle('optikmode', area === 'optik');
          body.querySelectorAll('.cats button').forEach((b) => {
            b.setAttribute('aria-selected', String(b.dataset.area === area));
            const a = areaOf(b.dataset.area);
            b.querySelector('sup').textContent = a && t[a.key].on ? ROMAN[t[a.key].on] : '';
          });
          garage.nitroPreview(area === 'nitro');
          btn.className = 'carbtn';
          btn.disabled = false;
          if (area !== 'optik') {
            const a = areaOf(area), s = t[area];
            if (view === null) view = s.lvl < 3 ? s.lvl + 1 : s.on;
            garage.lower(steerOf(t, area === 'federung' ? view : t.federung.on).lower);
            let h = `<div class="stages">${[0, 1, 2, 3].map((n) => stageBtn(a, n)).join('')}</div>${effTable(a, view)}`;
            if (area === 'nitro') {
              h += `<div class="tucan"><span>Kanister: <b>${save.nitro || 0}</b> im Vorrat</span>`
                + `<button class="pk" data-pack="1">1× ${crTxt(NITRO.price)}</button><button class="pk" data-pack="${NITRO.pack}">${NITRO.pack}× ${crTxt(NITRO.packPrice)}</button></div>`;
            }
            tb.innerHTML = h;
            const st = a.stages[view - 1];
            if (view === s.on) { btn.innerHTML = `${svg('check', 18)}${view ? `Stufe ${ROMAN[view]} eingebaut` : 'Serie eingebaut'}`; btn.classList.add('own'); btn.disabled = true; }
            else if (view <= s.lvl) { btn.textContent = view ? `Stufe ${ROMAN[view]} einbauen` : 'Serie einbauen'; btn.classList.add('go'); }
            else if (view > s.lvl + 1) { btn.innerHTML = `${svg('lock', 18)}Erst Stufe ${ROMAN[s.lvl + 1]} kaufen`; btn.disabled = true; }
            else if (save.coins < st.price) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${crTxt(st.price - save.coins)}`; btn.disabled = true; }
            else { btn.innerHTML = `Stufe ${ROMAN[view]} kaufen · ${crTxt(st.price)}`; btn.classList.add('buy'); }
            fit3d(body);
            return;
          }
          // Optik: Lack, Sticker (optikui.js) – Extras: Tönung, Unterboden, Kennzeichen (wie bisher je Auto)
          garage.lower(steerOf(t).lower);
          const tabs = `<div class="chips tusub otabs" role="tablist"><button class="oback" data-oback aria-label="Zurück zu Motor, Federung, Handling, Nitro">${svg('left', 18)}</button>${[['lack', 'Lack'], ['felgen', 'Felgen'], ['boost', 'Boost'], ['sticker', 'Sticker'], ['extras', 'Extras']].map(([k, n]) => `<button role="tab" data-osub="${k}" aria-selected="${k === osub}" class="${k === osub ? 'on' : ''}">${k === 'boost' ? svg('flame', 15) : ''}${n}</button>`).join('')}</div>`;
          if (osub !== 'extras') {
            tb.innerHTML = `${tabs}<div class="obody" id="obody"></div>`;
            optik.render(tb.querySelector('#obody'), btn, osub);
            return;
          }
          garage.hold = false;
          const sub = `${tabs}<div class="chips tusub2">${SHOP_CATS.filter((c) => c.key === 'tint' || c.key === 'glow').map((c) => `<button data-o="${c.key}" class="${c.key === ocat ? 'on' : ''}">${c.name}</button>`).join('')}<button data-o="plate" class="${ocat === 'plate' ? 'on' : ''}">Kennzeichen</button></div>`;
          if (ocat === 'plate') {
            // ein persönliches Kennzeichen für alle eigenen Autos (Fahrerprofil); Format passt sich am Auto an
            tb.innerHTML = `${sub}<canvas class="tuplate" id="tuplate" width="1024" height="228" aria-label="Dein persönliches Kennzeichen"></canvas>
              <div class="carname small" id="optname">Dein persönliches Kennzeichen – gilt für alle deine Autos</div>`;
            drawPlate(tb.querySelector('#tuplate'), save.plate);
            btn.textContent = 'Kennzeichen ändern'; btn.classList.add('go');
            fit3d(body);
            return;
          }
          if (ocat === 'glow') {
            if (!glowUI.active()) { glowUI.enter(custom); glowCust = custom; }
            tb.innerHTML = `${sub}<div id="ugwrap"></div>`;
            glowUI.render(tb.querySelector('#ugwrap'), btn);
            fit3d(body);
            return;
          }
          const cat = SHOP_CATS.find((c) => c.key === ocat);
          tb.innerHTML = `${sub}<div class="swatches" id="swatches">${cat.options.map(([k, name, hex]) => {
            const ow = custom[cat.key].owned.includes(k);
            const color = hex === null ? 'transparent' : `#${hex.toString(16).padStart(6, '0')}`;
            return `<button class="sw${k === pick ? ' on' : ''}${hex === null ? ' none' : ''}" data-k="${k}" aria-label="${name}" style="--c:${color}">${ow ? '' : `<span class="lk">${svg('lock', 12)}</span>`}</button>`;
          }).join('')}</div><div class="carname small" id="optname"></div>`;
          const opt = optionOf(cat.key, pick);
          const ow = custom[cat.key].owned.includes(pick);
          const stt = !ow ? 'Vorschau' : custom[cat.key].sel === pick ? 'Ausgerüstet' : 'Im Besitz';
          tb.querySelector('#optname').textContent = `${cat.name}: ${opt[1]} · ${stt}`;
          if (ow && custom[cat.key].sel === pick) { btn.innerHTML = `${svg('check', 18)}Ausgewählt`; btn.classList.add('own'); btn.disabled = true; }
          else if (ow) { btn.textContent = 'Auswählen'; btn.classList.add('go'); }
          else if (save.coins < priceOf(cat.key)) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${crTxt(priceOf(cat.key) - save.coins)}`; btn.disabled = true; }
          else { btn.innerHTML = `Kaufen · ${crTxt(priceOf(cat.key))}`; btn.classList.add('buy'); }
          preview[cat.key] = pick;
          garage.preview(preview);
          fit3d(body);
        };
        const resetPreview = () => { preview = selOf(custom); garage.preview(preview); };
        body.querySelector('.cats').addEventListener('click', (e) => {
          const b = e.target.closest('button[data-area]');
          if (!b) return;
          if (area === 'optik' && b.dataset.area !== 'optik') { optik.leave(); garage.hold = false; }
          if (area !== 'optik') lastArea = area;
          area = tuneArea = b.dataset.area;
          view = null;
          resetPreview();
          pick = custom[ocat] ? custom[ocat].sel : null;
          render();
          sound.play('tap', { gain: 0.4 });
        });
        tb.addEventListener('click', (e) => {
          if (e.target.closest('[data-oback]')) {
            optik.leave(); garage.hold = false;
            area = tuneArea = lastArea || 'motor'; view = null; resetPreview(); render(); sound.play('tap', { gain: 0.4 }); return;
          }
          const os = e.target.closest('button[data-osub]');
          if (os) {
            if (os.dataset.osub === 'extras' && osub !== 'extras') optik.leave();
            osub = tuneOsub = os.dataset.osub;
            pick = custom[ocat] ? custom[ocat].sel : null;
            render(); sound.play('tap', { gain: 0.4 }); return;
          }
          if (area === 'optik' && osub !== 'extras' && optik.click(e)) return;
          const sb = e.target.closest('button[data-n]');
          if (sb) { view = Number(sb.dataset.n); render(); sound.play('tap', { gain: 0.4 }); return; }
          const pk = e.target.closest('button[data-pack]');
          if (pk) {
            // Nitro-Kanister (gelten für alle Autos), sofort gekauft wie bisher
            const n = Number(pk.dataset.pack), price = n > 1 ? NITRO.packPrice : NITRO.price;
            if (save.coins < price) { sound.play('tap', { gain: 0.5, rate: 0.7 }); return; }
            save.coins -= price; save.stats.coinsSpent = (save.stats.coinsSpent || 0) + price;
            save.nitro = (save.nitro || 0) + n;
            writeSave(save);
            sound.play('coins');
            refresh(); render();
            return;
          }
          const ob = e.target.closest('button[data-o]');
          if (ob) { resetPreview(); ocat = ob.dataset.o; pick = custom[ocat] ? custom[ocat].sel : null; render(); sound.play('tap', { gain: 0.4 }); return; }
          const pl = e.target.closest('button[data-pl]');
          if (pl) {
            if (pl.dataset.pl === 'profil') { delete t.plate; writeSave(save); garage.setPlate(plateOf(save, car.key)); apply(); render(); }
            else if (!t.plate) { plateCar = car.key; open('plate'); return; }
            sound.play('tap', { gain: 0.4 });
            return;
          }
          const sw = e.target.closest('button[data-k]');
          if (sw) { pick = sw.dataset.k; render(); sound.play('tap', { gain: 0.4 }); }
        });
        btn.addEventListener('click', () => {
          if (area === 'optik' && osub !== 'extras') { optik.button(); return; }
          if (area === 'optik' && osub === 'extras' && ocat === 'glow') { glowUI.button(); return; }
          if (area !== 'optik') {
            const a = areaOf(area), s = t[area];
            if (view <= s.lvl) { if (installStage(save, car.key, area, view)) { sound.play('tap', { gain: 0.6 }); apply(); render(); } return; }
            if (view !== s.lvl + 1) return;
            const st = a.stages[view - 1];
            // Preis und Wirkung vor dem Kauf, abgebucht wird erst nach Bestätigung (einmal)
            modal(`<div class="buyconf"><h3>${a.name} Stufe ${ROMAN[view]}</h3><p class="bname">${esc(car.name)}</p>${effTable(a, view)}
                <dl><dt>Preis</dt><dd>${crTxt(st.price)}</dd><dt>Guthaben</dt><dd>${crTxt(save.coins)}</dd><dt>Danach</dt><dd>${crTxt(save.coins - st.price)}</dd></dl>
                <button class="carbtn buy wide" data-buy>Kaufen und einbauen</button><button class="carbtn wide" data-close>Abbrechen</button></div>`, (m) => {
              m.querySelector('[data-buy]').addEventListener('click', () => {
                const ok = buyStage(save, car.key, area);
                closeModal();
                if (!ok) return;
                sound.play('coins');
                view = t[area].lvl < 3 ? t[area].lvl + 1 : t[area].on;
                refresh(); apply(); render();
              });
            });
            return;
          }
          if (ocat === 'plate') {
            plateFrom = 'tuning';
            open('plate');
            return;
          }
          const slot = custom[ocat];
          if (!slot.owned.includes(pick)) {
            // Preis und Guthaben vor dem Kauf, abgebucht wird einmal nach Bestätigung
            const price = priceOf(ocat), cat = SHOP_CATS.find((c) => c.key === ocat), item = pick;
            if (save.coins < price) return;
            modal(`<div class="buyconf"><h3>${cat.name}: ${esc(optionOf(ocat, item)[1])}</h3><p class="bname">${esc(car.name)}</p>
                <dl><dt>Preis</dt><dd>${crTxt(price)}</dd><dt>Guthaben</dt><dd>${crTxt(save.coins)}</dd><dt>Danach</dt><dd>${crTxt(save.coins - price)}</dd></dl>
                <button class="carbtn buy wide" data-buy>Kaufen und übernehmen</button><button class="carbtn wide" data-close>Abbrechen</button></div>`, (m) => {
              m.querySelector('[data-buy]').addEventListener('click', () => {
                closeModal();
                if (save.coins < price || slot.owned.includes(item)) return;
                save.coins -= price; save.stats.coinsSpent = (save.stats.coinsSpent || 0) + price; slot.owned.push(item); slot.sel = item;
                writeSave(save); sound.play('coins');
                refresh(); apply(); render();
              });
            });
            return;
          }
          sound.play('tap', { gain: 0.6 });
          slot.sel = pick;
          writeSave(save);
          refresh(); apply(); render();
        });
        const flip = (d) => {
          const list = owned();
          if (list.length < 2) return;
          car = list[(list.indexOf(car) + d + list.length) % list.length];
          loadCar(d); render();
          sound.play('tap', { gain: 0.5 });
        };
        body.querySelector('.tucar .arrow.l').addEventListener('click', () => flip(-1));
        body.querySelector('.tucar .arrow.r').addEventListener('click', () => flip(1));
        const place = (type, e) => optik.pointer(type, e);
        place.active = () => area === 'optik' && osub === 'sticker' && optik.placing();
        stageInput(body.querySelector('#carstage'), place);
        if (!save.cars.owned.includes(car.key)) car = CARS.find((c) => c.key === save.cars.selected) || CARS[0];
        loadCar(1);
        render();
      },
    },
    plate: {
      title: 'Kennzeichen',
      body() { return plateBody({}); },
      bind(body) {
        const back = () => { if (plateFrom === 'tuning') { tuneReturn = true; open('tuning'); } else open('profil'); };
        bindPlateEditor({
          body, cur: save.plate, modal, closeModal, sound, garage,
          hint: `<p class="note pcost">Nächste Kennzeichenänderung: <b>${crTxt(nextPlateCost(save.profile.plateChanges))}</b>. Ausprobieren, Zufall und ein anderes Schildformat sind kostenlos.</p>`,
          freeNote: 'Jedes Kennzeichen gibt es nur einmal: vergebene sind gesperrt.',
          checkFree: (p) => plateFree(save, p),
          onCancel: back,
          async onSave(p) {
            if (isFormatOnly(save.plate, p)) {              // nur anderes Format: kostenlos
              const r = changePersonalPlate(save, p);
              if (r.ok) { onCar(); sound.play('exit', { gain: 0.6 }); back(); }
              return r.ok || r.msg;
            }
            return confirmPlate(p, back);
          },
        });
      },
    },
    pass: {
      title: 'Battle Pass',
      body() {
        const si = P.seasonInfo(), st = P.passOf(save), lv = P.levelOf(st.xp), prem = P.isPremium(save), m = P.missionsOf(save);
        const left = Math.max(0, si.end - Date.now()), dd = Math.floor(left / 86400000), hh = Math.floor((left % 86400000) / 3600000);
        const icon = (r) => r.t === 'car' ? 'car' : r.t === 'cr' ? 'gift' : r.t === 'boost' ? 'flame' : r.t === 'title' ? 'profile' : r.t === 'multi' ? icon(r.list[0]) : 'star';
        const label = (r) => r.t === 'car' ? esc(vehicleInfo(r.k).name) : r.t === 'banner' ? `Banner „${esc((BANNERS.find((b) => b.key === r.k) || {}).name || r.k)}“` : r.t === 'frame' ? `Rahmen „${esc((FRAMES.find((b) => b.key === r.k) || {}).name || r.k)}“` : r.t === 'multi' ? r.list.map(label).join(' + ') : esc(P.rewardText(r));
        const card = (t, tr) => {
          const r = REWARDS[t - 1][tr === 'f' ? 0 : 1], got = st.claimed[tr].includes(t), reach = lv.lvl >= t, lockP = tr === 'p' && !prem;
          const cls = got ? 'got' : reach && !lockP ? 'can' : 'locked';
          return `<button class="pcard ${tr === 'p' ? 'prem' : 'free'} ${cls}" data-t="${t}" data-tr="${tr}" ${cls === 'can' ? '' : 'aria-disabled="true"'}>
            <span class="pic">${svg(got ? 'check' : lockP ? 'lock' : icon(r), 18)}</span><span class="pl">${label(r)}</span>${r.t === 'soon' || (r.t === 'multi' && r.list.some((x) => x.t === 'soon')) ? '<small>kommt mit Update</small>' : ''}</button>`;
        };
        const cols = Array.from({ length: PASS.tiers }, (_, i) => i + 1).map((t) => `<div class="pcol${HIGHLIGHTS.includes(t) ? ' hl' : ''}${lv.lvl + 1 === t ? ' cur' : ''}" data-col="${t}"><b class="pn">${t}</b>${card(t, 'f')}${card(t, 'p')}</div>`).join('');
        const mrow = (it, i, daily) => { const d = P.defOf(it.id), pct = Math.round(100 * Math.min(1, it.prog / d.goal));
          return `<div class="pm${it.done ? ' done' : ''}"><div class="pmt"><span>${esc(d.txt)}</span><b>+${d.xp} XP</b></div><div class="pbar"><i style="width:${pct}%"></i></div>
            <div class="pms"><span>${it.done ? 'Erledigt' : `${d.agg === 'max' || d.goal >= 1000 ? Math.floor(Math.min(it.prog, d.goal)).toLocaleString('de-DE') : Math.floor(Math.min(it.prog, d.goal) * 10) / 10} / ${d.goal.toLocaleString('de-DE')}`}</span>${daily && !it.done && !m.swapped ? `<button class="dsmall" data-swap="${i}">Tauschen</button>` : ''}</div></div>`; };
        const nd = P.nextDaily(), ndh = Math.floor(nd / 3600000), ndm = Math.floor((nd % 3600000) / 60000);
        const bonus = P.bonusOpen(save);
        return `<div class="scroll pass">
          <div class="phead"><div><p class="pk">Saison 1</p><h2>${PASS.name}</h2></div><span class="ptime">${svg('clock', 14)} noch ${dd} T ${hh} Std</span></div>
          <div class="plv"><b>${lv.lvl}</b><div class="plx"><div class="pbar big"><i style="width:${Math.round(100 * lv.into / lv.need)}%"></i></div><span>${lv.lvl >= PASS.tiers ? `Bonus: ${lv.into.toLocaleString('de-DE')} / ${lv.need.toLocaleString('de-DE')} XP` : `${lv.into.toLocaleString('de-DE')} / ${lv.need.toLocaleString('de-DE')} XP bis Stufe ${lv.lvl + 1}`}</span></div></div>
          <div class="ptrack" id="ptrack"><div class="prow-l"><span>Gratis</span><span>Premium</span></div>${cols}</div>
          ${bonus ? `<button class="carbtn go wide" id="pbonus">Bonus-Kiste öffnen · ${(bonus * PASS.bonusCr).toLocaleString('de-DE')} CR</button>` : ''}
          <button class="carbtn wide ${prem ? 'own' : 'buy'}" id="pprem" ${prem ? 'disabled' : ''}>${prem ? `${svg('check', 18)}Premium aktiv` : 'Premium freischalten'}</button>
          <h3 class="th">Missionen</h3>
          <div class="ptabs" role="tablist"><button class="on" data-pt="d">Täglich</button><button data-pt="w">Wöchentlich</button></div>
          <div class="pml" data-pl="d">${m.daily.map((it, i) => mrow(it, i, true)).join('')}<p class="pnote">Neue Missionen in ${ndh} Std ${ndm} Min</p></div>
          <div class="pml" data-pl="w" hidden>${m.weekly.map((it, i) => mrow(it, i, false)).join('')}<p class="pnote">Neue Wochenmissionen montags um 4 Uhr</p></div>
          <h3 class="th">Boosts</h3>
          <div class="pboosts">${Object.entries(BOOSTS).map(([k, b]) => `<div class="pb"><div><b>${b.name}</b> <small>×${st.boosts[k] || 0}</small><p>${b.desc}${b.unfair ? ' · zählt nicht für die Bestenliste' : ''}</p>${st.active[k] > 0 ? `<span class="pact">aktiv · noch ${st.active[k]} ${st.active[k] === 1 ? 'Fahrt' : 'Fahrten'}</span>` : ''}</div><button class="dsmall go" data-boost="${k}" ${st.boosts[k] > 0 ? '' : 'disabled'}>Aktivieren</button></div>`).join('')}</div>
          <h3 class="th">Titel</h3>
          <div class="ptitles">${st.titles.length ? st.titles.map((k) => `<button class="dsmall${save.cosmetics?.title === k ? ' go' : ''}" data-title="${k}">${esc(TITLES[k])}</button>`).join('') + (save.cosmetics?.title ? '<button class="dsmall" data-title="">Kein Titel</button>' : '') : '<p class="pnote">Titel gibt es im Pass (Stufe 1, 14, 21, 30, 37, 50).</p>'}</div>
        </div>`;
      },
      bind(body) {
        const tr = body.querySelector('#ptrack');
        const cur = tr.querySelector('.pcol.cur') || tr.querySelector(`.pcol[data-col="${PASS.tiers}"]`);
        if (cur) tr.scrollLeft = Math.max(0, cur.offsetLeft - tr.clientWidth / 2 + cur.clientWidth / 2);
        const re = () => { const x = tr.scrollLeft; open('pass'); const t2 = $('#ptrack'); if (t2) t2.scrollLeft = x; refreshPass(); };
        tr.addEventListener('click', (e) => {
          const c = e.target.closest('.pcard.can');
          if (!c) return;
          const r = P.claim(save, +c.dataset.t, c.dataset.tr);
          if (!r) return;
          writeSave(save); pushProfile(save).catch(() => {});
          sound.play('coins', { gain: 0.6 });
          re();
        });
        body.querySelector('#pbonus')?.addEventListener('click', () => { if (P.claimBonus(save)) { writeSave(save); sound.play('coins'); re(); } });
        body.querySelector('#pprem').addEventListener('click', () => { if (!P.isPremium(save)) redeemDialog('Premium gibt es aktuell per Code. Später direkt hier über Google Play und den App Store.'); });
        body.querySelectorAll('[data-pt]').forEach((b) => b.addEventListener('click', () => {
          body.querySelectorAll('[data-pt]').forEach((x) => x.classList.toggle('on', x === b));
          body.querySelectorAll('[data-pl]').forEach((x) => { x.hidden = x.dataset.pl !== b.dataset.pt; });
        }));
        body.querySelectorAll('[data-swap]').forEach((b) => b.addEventListener('click', () => { if (P.swapDaily(save, +b.dataset.swap)) { writeSave(save); re(); } }));
        body.querySelectorAll('[data-boost]').forEach((b) => b.addEventListener('click', () => { if (P.activateBoost(save, b.dataset.boost)) { writeSave(save); sound.play('tap', { gain: 0.7 }); re(); } }));
        body.querySelectorAll('[data-title]').forEach((b) => b.addEventListener('click', () => { save.cosmetics.title = b.dataset.title || null; writeSave(save); pushProfile(save).catch(() => {}); renderChip(); re(); }));
      },
    },
    aufgaben: {
      title: 'Aufgaben',
      body() {
        refreshMissions(save);
        const m = save.missions;
        const row = (kind) => (t, i) => {
          const pct = Math.round(100 * Math.min(1, t.prog / t.goal));
          const isKm = t.id.toLowerCase().includes('meters');
          const prog = isKm ? `${km(t.prog)} / ${km(t.goal)} km` : `${fmt(t.prog)} / ${fmt(t.goal)}`;
          const btn = t.claimed ? `<span class="tok">${svg('right', 16)}Erledigt</span>`
            : t.done ? `<button class="carbtn go tclaim" data-k="${kind}" data-i="${i}">Abholen</button>` : '';
          return `<li class="task${t.done ? ' done' : ''}${t.claimed ? ' claimed' : ''}">
              <div class="tt">${textOf(kind, t)}</div>
              <div class="tbar"><i style="width:${pct}%"></i></div>
              <div class="tf"><span class="tp">${prog}</span><span class="trw">${rewardTxt(rewardOf(kind, t))}</span>${btn}</div>
            </li>`;
        };
        return `<div class="scroll tasks">
            <div id="dailyslot">${dailyHTML()}</div>
            <h3 class="th">Heute <span>${timeLeft('day')}</span></h3>
            <ul class="tlist">${m.daily.map(row('daily')).join('')}</ul>
            <h3 class="th">Diese Woche <span>${timeLeft('week')}</span></h3>
            <ul class="tlist">${m.weekly.map(row('weekly')).join('')}</ul>
            <p class="note">Jede Aufgabe zahlt einmal pro Tag bzw. Woche Credits. Fortschritt zählt am Ende jeder Runde, in beiden Spielmodi.</p>
          </div>`;
      },
      bind(body) {
        const again = () => open('aufgaben', true);
        bindDaily(body, again);
        body.querySelectorAll('.tclaim').forEach((b) => b.addEventListener('click', () => {
          const r = claimMission(save, b.dataset.k, Number(b.dataset.i));
          if (!r) return;
          sound.play('coins');
          refresh();
          again();
        }));
      },
    },
    liste: {
      title: 'Bestenliste',
      body() {
        return `<div class="scroll">
            <div class="seg" role="tablist"><button data-t="week">Diese Woche</button><button data-t="all">Allzeit</button><button data-t="mine">Meine Runden</button></div>
            <ol class="rows ranks lb" id="lb"></ol>
            <div id="lbjoin"></div>
          </div>`;
      },
      bind(body) {
        const lb = body.querySelector('#lb'), join = body.querySelector('#lbjoin');
        let req = 0;
        const show = async (t) => {
          lbTab = t;
          body.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));
          const id = ++req;
          join.innerHTML = save.profile.name ? '' : '<button class="carbtn go wide" id="lbname">Namen wählen, um mitzumachen</button>';
          const jb = join.querySelector('#lbname');
          if (jb) jb.addEventListener('click', () => open('profil'));
          if (t === 'mine') {
            lb.innerHTML = save.runs.length
              ? save.runs.map((r, i) => `<li><span class="rk">${i + 1}</span><span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km).replace('.', ',')} km</span></li>`).join('')
              : '<li class="empty">Noch keine Runde gefahren</li>';
            return;
          }
          lb.innerHTML = '<li class="empty">Lädt …</li>';
          try {
            const list = await board(t);
            if (id !== req) return;
            lb.innerHTML = list.length ? list.map((r, i) => `<li class="lbbn bn-${safeCos(r.cos).b} ${(r.driver_id ? r.driver_id === save.profile.driverId : r.player === save.profile.pid) ? 'me' : ''}" data-p="${esc(r.driver_id || r.player)}">
                <span class="rk">${i + 1}</span>${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<span class="rname">${esc(r.name)}<small>${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}${esc(carName(r.car))}</small></span>
                <span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km).replace('.', ',')} km</span></li>`).join('')
              : `<li class="empty">${t === 'week' ? 'Diese Woche ist noch niemand gefahren – sei der Erste!' : 'Noch keine Einträge – sei der Erste!'}</li>`;
          } catch {
            if (id === req) lb.innerHTML = '<li class="empty">Bestenliste gerade nicht erreichbar (offline?)</li>';
          }
        };
        body.querySelector('.seg').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) { show(b.dataset.t); sound.play('tap', { gain: 0.4 }); } });
        lb.addEventListener('click', async (e) => {
          const li = e.target.closest('li[data-p]');
          if (!li) return;
          modal('<p class="note">Lädt …</p>');
          try {
            const p = await profileOf(li.dataset.p);
            if (!p) { closeModal(); return; }
            modal(`<div class="mprof">${avatar(p.name, p.avatar, 'big')}<h3>${esc(p.name)}</h3><p class="msub">fährt ${esc(carName(p.car))}</p></div>
              ${statsHTML(p.stats || {}, p.best)}<button class="carbtn wide" data-close>Schließen</button>`);
          } catch { modal('<p class="note">Profil gerade nicht erreichbar.</p><button class="carbtn wide" data-close>Schließen</button>'); }
        });
        show(lbTab);
      },
    },
    profil: {
      title: 'Fahrerprofil',
      body() {
        const st = save.stats, km = (m) => `${(Math.round((m || 0) / 100) / 10).toLocaleString('de-DE')} km`;
        const since = save.profile.statsFrom ? `seit ${monthYear(save.profile.statsFrom)}` : 'ab jetzt';
        const playable = CARS.filter((c) => c.model);
        const cm = Object.entries(save.career?.carMeters || {}).sort((a, b) => b[1] - a[1])[0];
        const name = (k) => (CARS.find((c) => c.key === k) || {}).name || k;
        const row = (k, v, note) => `<div class="srow"><span>${k}</span><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
        const mins = Math.round((st.playTime || 0) / 60);
        return `<div class="scroll prof2">
            ${cardHTML(save)}
            <div class="pbtns"><button class="carbtn" id="pedit">Profil bearbeiten</button><button class="carbtn" id="pplatebtn">Kennzeichen ändern</button></div>
            <button class="carbtn wide alt" id="pcopy">Fahrer-ID #${esc(save.profile.driverId)} kopieren</button>
            <h3 class="th">Banner &amp; Rahmen</h3>
            <div class="cosrow" data-kind="banner">${cosTiles('banner')}</div>
            <div class="cosrow" data-kind="frame">${cosTiles('frame')}</div>
            <p class="cosinfo" id="cosinfo">Tippe auf ein Banner oder einen Rahmen.</p>
            <h3 class="th">Events</h3>
            <div class="evlist">${evOverview()}</div>
            <h3 class="th">Fahrstatistiken</h3>
            ${row('Gefahrene Kilometer', km(st.meters))}${row('Fahrten', (st.runs || 0).toLocaleString('de-DE'))}
            ${row('Höchstgeschwindigkeit', `${Math.round(st.topSpeed || 0)} km/h`)}${row('Längste Fahrt', km(st.bestMeters))}
            ${row('Highscore', Math.round(save.best || 0).toLocaleString('de-DE'))}
            ${row('Knappe Überholmanöver', ((st.knapp || 0) + (st.haarscharf || 0)).toLocaleString('de-DE'))}
            ${row('Überholte Fahrzeuge', '–', 'wird bisher nicht erfasst')}
            ${row('Spielzeit', mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`)}
            <h3 class="th">Fahrzeuge</h3>
            ${row('Eigene Fahrzeuge', `${save.cars.owned.length} von ${playable.length}`)}
            <div class="sbar"><i style="width:${Math.round(100 * save.cars.owned.length / Math.max(1, playable.length))}%"></i></div>
            ${row('Meistgefahren', cm ? esc(name(cm[0])) : '–', cm ? km(cm[1]) : '')}
            ${row('Ausgewählt', esc(name(save.cars.selected)))}
            <h3 class="th">Credits</h3>
            ${row('Insgesamt verdient', crTxt(st.coinsEarned || 0))}${row('Insgesamt ausgegeben', crTxt(st.coinsSpent || 0), since)}
            ${row('Aktuelles Guthaben', crTxt(save.coins))}
            <button class="carbtn wide alt" id="psettings">${svg('settings', 18)}Einstellungen</button>
          </div>`;
      },
      bind(body) {
        fillCard(body, save.plate);
        body.querySelector('#pplatebtn').addEventListener('click', () => { plateFrom = 'profil'; open('plate'); });
        body.querySelector('#psettings').addEventListener('click', () => open('settings'));
        body.querySelector('#pcopy').addEventListener('click', async (e) => {
          try { await navigator.clipboard.writeText(save.profile.driverId); e.target.textContent = 'Fahrer-ID kopiert ✓'; } catch { e.target.textContent = `Fahrer-ID: ${save.profile.driverId}`; }
        });
        body.querySelector('#pedit').addEventListener('click', () => editProfile(() => open('profil')));
        body.querySelectorAll('.cosrow').forEach((rowEl) => rowEl.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          const kind = rowEl.dataset.kind, item = (kind === 'banner' ? BANNERS : FRAMES).find((x) => x.key === b.dataset.k);
          const stt = cosStatus(save, kind, item), info = body.querySelector('#cosinfo');
          if (!stt.ok) {
            info.innerHTML = `${svg('lock', 14)} <b>${esc(item.name)}</b> (${RARITY[item.r]}): ${esc(condText(item.c))}${item.c && item.c[0] !== 'gift' ? ` – ${Math.floor((stt.p || 0) * 100)} %` : ''}`;
            sound.play('tap', { gain: 0.3, rate: 0.8 });
            return;
          }
          save.cosmetics[kind] = item.key;
          writeSave(save);
          pushProfile(save).catch(() => {});
          sound.play('tap', { gain: 0.6 });
          rowEl.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
          const cos = cosCurrent(save), card = body.querySelector('.dcard');
          card.className = card.className.replace(/\bbn-[a-z]+/, `bn-${cos.b}`);
          const fr = card.querySelector('.fr'); if (fr) fr.className = fr.className.replace(/\bfr-[a-z]+/, `fr-${cos.f}`);
          info.innerHTML = `${svg('check', 14)} <b>${esc(item.name)}</b> ausgewählt – auch in Bestenliste, Freundesliste und im 1v1 sichtbar.`;
        }));
      },
    },
    settings: {
      title: 'Einstellungen',
      body() {
        const s = save.settings;
        return `<div class="scroll"><button class="set row giftrow" id="setgift">${svg('gift', 22)}<span>Code einlösen</span><i aria-hidden="true">▸</i></button>
          <button class="set row giftrow" id="settransfer">${svg('swap', 22)}<span>Spielstand übertragen</span><i aria-hidden="true">▸</i></button>
          <div class="set">
            <label for="setsound">Sound <output id="setsoundv">${s.sound} %</output></label>
            <input id="setsound" type="range" min="0" max="100" step="5" value="${s.sound}">
          </div>
          <div class="set">
            <label for="setmusic">Musik <output id="setmusicv">${s.music} %</output></label>
            <input id="setmusic" type="range" min="0" max="100" step="5" value="${s.music}">
          </div>
          <div class="set row">
            <span>Vibration</span>
            <button id="setvib" class="toggle" role="switch" aria-checked="${s.vibration}"><i></i></button>
          </div>
          </div>`;
      },
      bind(body) {
        body.querySelector('#setgift').addEventListener('click', () => redeemDialog());
        body.querySelector('#settransfer').addEventListener('click', () => transferDialog());
        const r = body.querySelector('#setsound');
        r.addEventListener('input', () => {
          save.settings.sound = Number(r.value);
          body.querySelector('#setsoundv').textContent = `${r.value} %`;
          onSettings();
        });
        const mu = body.querySelector('#setmusic');
        mu.addEventListener('input', () => {
          save.settings.music = Number(mu.value);
          body.querySelector('#setmusicv').textContent = `${mu.value} %`;
          onSettings();
        });
        const v = body.querySelector('#setvib');
        v.addEventListener('click', () => {
          save.settings.vibration = !save.settings.vibration;
          v.setAttribute('aria-checked', String(save.settings.vibration));
          onSettings();
          if (save.settings.vibration && navigator.vibrate) navigator.vibrate(30);
        });
      },
    },
  };

  function open(name) {
    runLeave();
    const s = screens[name];
    openName = name;
    garage.nitroPreview(false);
    if (name !== 'plate') plateCar = null;
    screen.className = `open s-${name}${name === 'garage' || name === 'tuning' ? ' view3d' : ''}`;
    screen.querySelector('.hc').hidden = !(name === 'garage' || name === 'tuning');
    stage.classList.add('menu');
    $('#screentitle').textContent = s.title;
    $('#scoins').textContent = fmt(save.coins);
    const body = $('#screenbody');
    body.innerHTML = s.body();
    onOpen(name);
    if (s.bind) s.bind(body);
    const tab = name === 'plate' ? (plateCar ? 'tuning' : 'profil') : name === 'settings' ? 'profil' : name;
    bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sheet === tab));
  }
  function close() {
    runLeave();
    if (!openName) return;
    openName = null;
    screen.className = '';
    stage.classList.remove('menu');
    $('#screenbody').innerHTML = '';
    bar.querySelectorAll('button').forEach((b) => b.classList.remove('on'));
    onClose();
  }
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sheet]');
    if (!b) return;
    if (openName === b.dataset.sheet) close(); else open(b.dataset.sheet);
    sound.play('tap', { gain: 0.35 });
  });
  screen.querySelector('.x').addEventListener('click', close);

  // ---------- Ergebnis-Karte ----------
  const card = el(`<div id="result" data-ui>
      <div class="card">
        <div class="rt" id="rtitle">Crash</div>
        <div class="rscore"><span id="rscore">0</span><span class="ru">Punkte</span></div>
        <div class="rrec" id="rrec"></div>
        <ul class="rlist" id="rlist"></ul>
        <ul class="rmis" id="rmis"></ul>
        <div class="rfoot">
          <div class="rcoins"><span id="rcoins">+0</span><span class="cru">CR</span></div>
          <div class="rdist" id="rdist">0,0 km</div>
        </div>
      </div>
      <div class="rhint">Tippen zum Weiterfahren</div>
    </div>`);
  stage.appendChild(card);
  let cardShownAt = 0, countAnim = 0, onContinue = null;

  function showResult({ title, score, meters, stats, earned, distPts, coins, credits = [], record, best, chase, missionsDone = [], bestKm = null, labels = null }, cont) {
    $('#rmis').innerHTML = missionsDone.map((t) => `<li>${svg('tasks', 16)}<span>Aufgabe erfüllt: ${esc(t)}</span></li>`).join('');
    onContinue = cont;
    $('#rtitle').textContent = title;
    $('#rtitle').classList.toggle('police', chase);
    $('#rrec').innerHTML = (record ? '<span class="new">Neuer Rekord</span>' : `Rekord ${fmt(best)}`)
      + (bestKm !== null ? ` · ${bestKm.toFixed(1).replace('.', ',')} km` : '');
    const rows = Object.keys(earned)
      .filter((k) => k !== 'meister' || earned[k] > 0)
      .sort((a, b) => earned[b] - earned[a])
      .map((k) => [(labels && labels[k]) || ACTIONS[k].label, stats[k], earned[k]]);
    const shown = rows.slice(0, 4);
    const rest = rows.slice(4).reduce((a, r) => a + r[2], 0);
    let html = shown.map(([l, n, p], i) => `<li style="--i:${i}"><span class="ln">${l}${n > 1 ? ` <em>×${n}</em>` : ''}</span><span class="lp">${fmt(p)}</span></li>`).join('');
    if (rest > 0) html += `<li style="--i:${shown.length}"><span class="ln">Weitere Aktionen</span><span class="lp">${fmt(rest)}</span></li>`;
    html += `<li style="--i:${shown.length + (rest > 0 ? 1 : 0)}"><span class="ln">Strecke</span><span class="lp">${fmt(distPts)}</span></li>`;
    // Credits getrennt von den Punkten: woraus sich die Auszahlung zusammensetzt
    if (credits.length) {
      const k0 = shown.length + 2;
      const crShown = credits.slice(0, 5), crRest = credits.slice(5).reduce((a, r) => a + r.cr, 0);
      html += `<li class="crh" style="--i:${k0}"><span class="ln">Credits</span><span class="lp">${crTxt(coins)}</span></li>`;
      html += crShown.map((r, i) => `<li class="crr" style="--i:${k0 + 1 + i}"><span class="ln">${r.label}${r.n > 1 ? ` <em>×${r.n}</em>` : ''}</span><span class="lp">${crTxt(r.cr)}</span></li>`).join('');
      if (crRest > 0) html += `<li class="crr" style="--i:${k0 + 6}"><span class="ln">Weitere</span><span class="lp">${crTxt(crRest)}</span></li>`;
    }
    $('#rlist').innerHTML = html;
    $('#rcoins').textContent = `+${fmt(coins)}`;
    $('#rdist').textContent = `${km(meters)} km`;
    card.classList.add('show');
    cardShownAt = performance.now();
    // Punktzahl schnell hochzählen
    const t0 = performance.now();
    cancelAnimationFrame(countAnim);
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / 700);
      $('#rscore').textContent = fmt(score * (1 - Math.pow(1 - k, 3)));
      if (k < 1) countAnim = requestAnimationFrame(tick);
    };
    tick();
  }
  function hideResult() { card.classList.remove('show'); }
  card.addEventListener('click', () => {
    if (performance.now() - cardShownAt < 600 || !onContinue) return;   // nicht versehentlich wegtippen
    const f = onContinue; onContinue = null;
    f();
  });

  function showIdle(on) {
    bar.classList.toggle('show', on);
    if (!on) close();
  }
  function refresh() {
    refreshMissions(save);
    $('#taskdot').classList.toggle('on', claimable(save) > 0 || !dailyState(save).claimed);
    refreshPass();
    $('#ibest').textContent = fmt(bestOf(save));
    showMode();
    $('#icoins').textContent = fmt(save.coins);
    // Wunschauto: verbleibende Strecke und fehlende Credits
    const w = save.career && save.career.wish && vehicle(save.career.wish);
    const wst = w && carState(save, w.key);
    wishEl.hidden = !w || wst.owned;
    if (w && !wst.owned) {
      const kmL = (wst.kmLeft / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 });
      wishEl.innerHTML = `${svg('star', 13)}<b>${esc(w.name)}</b>` + (wst.status === 'soon' ? ' · Demnächst verfügbar' : '')
        + (!w.special && wst.kmLeft > 0 ? ` · noch ${kmL} km` : '') + (!w.special && wst.missingCr > 0 ? ` · noch ${crTxt(wst.missingCr)}` : '')
        + (w.special ? ' · Sonderaufgabe' : '');
    }
    $('#scoins').textContent = fmt(save.coins);
  }
  refresh();

  renderChip();
  const showGarage = (key) => { focusKey = key || null; open('garage'); };
  return { onboard, renderChip, showGarage, showIdle, refresh, refreshPass, showResult, hideResult, close, showDaily, open, get screen() { return openName; }, get sheetOpen() { return !!openName; }, get resultOpen() { return card.classList.contains('show'); } };
}
