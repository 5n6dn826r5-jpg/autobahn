// Menü im Leerlauf (Leiste unten, Vollbild-Seiten) und Ergebnis-Karte nach der Runde.
import { freeToday, countAd } from './ads.js?v=20261219210536';
import { ACTIONS } from './scoring.js?v=20261219210536';
import { CARS } from './garage.js?v=20261219210536';
import { SHOP_CATS, optionOf, HORNS, hornSound } from './custom.js?v=20261219210536';
import { customFor, selOf, writeSave, bestOf } from './save.js?v=20261219210536';
import { drawPlate } from './plates.js?v=20261219210536';
import { startOnboarding, cardHTML, fillCard, chooseAvatar } from './onboard.js?v=20261219210536';
import { nextPlateCost, isFormatOnly, changePersonalPlate, validName, cleanName, avatarMarkup, monthYear } from './profile.js?v=20261219210536';
import { plateBody, bindPlateEditor } from './plateui.js?v=20261219210536';
import { BANNERS, FRAMES, RARITY, status as cosStatus, condText, current as cosCurrent, safeCos, framed } from './cosmetics.js?v=20261219210536';
import { burst, flyUp, countUp, reveal, levelToast, reduced } from './passfx.js?v=20261219210536';
import { PASS_PAINTS } from './optik.js?v=20261219210536';
import { SMOKES, EXHAUSTS } from './drivefx.js?v=20261219210536';
import { PLATE_FRAMES } from './plateframe.js?v=20261219210536';
import { rewardArt, rewardInfo, chestIcon, ensureDefs } from './passicons.js?v=20261219210536';
import { showroomOf, canExhibit, exhibit, syncShowroom, setPrivacy, NEUTRAL_PLATE, flagOf, cleanSel } from './showroom.js?v=20261219210536';
import * as P from './pass.js?v=20261219210536';
import { PASS, REWARDS, HIGHLIGHTS, BOOSTS, TITLES } from './pass-config.js?v=20261219210536';
import { EVENTS } from './config.js?v=20261219210536';
import { NITRO } from './config.js?v=20261219210536';
import { AREAS as TUNE_AREAS, areaOf, ROMAN, OPTIK_PRICE, tuneOf, tunedCar, buyStage, installStage, plateOf, steerOf, effectRows } from './tuning.js?v=20261219210536';
import { VEHICLES, PASS_CARS, carState, buyCar, selectCar, setWish, vehicle } from './career.js?v=20261219210536';
import { vehicleInfo } from './marken.js?v=20261219210536';
import { createOptikUI } from './optikui.js?v=20261219210536';
import { createGlowUI } from './glowui.js?v=20261219210536';
import * as acc from './account.js?v=20261219210536';
import { createShopUI, gem } from './shopui.js?v=20261219210536';
import { refresh as shopRefresh } from './shop.js?v=20261219210536';
import { rpc as rpcOnline } from './online.js?v=20261219210536';
import { refreshMissions, textOf, rewardOf, claimMission, claimable, dailyState, dailyReward, claimDaily, timeLeft } from './missions.js?v=20261219210536';
import { board, pushProfile, plateFree, claimPlate, profileOf, sync, redeemGift, publicProfile, likeCar, showroomBoard, findDrivers } from './online.js?v=20261219210536';
import { spend } from './coins.js?v=20261219210536';

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const km = (m) => (m / 1000).toFixed(1).replace('.', ',');

const ICON = {
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
  paint: '<path d="M12 3.5c3.2 4.2 5.5 7.4 5.5 10.2a5.5 5.5 0 0 1-11 0c0-2.8 2.3-6 5.5-10.2z"/>',
  rim: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 3.5v6.3M12 14.2v6.3M3.5 12h6.3M14.2 12h6.3"/>',
  horn: '<path d="M4 10v4h3l6 4V6l-6 4z"/><path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11"/>',
  smoke: '<path d="M7 18h10a3.5 3.5 0 0 0 .5-7A5 5 0 0 0 8 9.5 4.3 4.3 0 0 0 7 18z"/>',
  light: '<path d="M9 17h6M10 20.5h4"/><path d="M12 3.5a6 6 0 0 0-3.5 10.9V17h7v-2.6A6 6 0 0 0 12 3.5z"/>',
  badge: '<circle cx="12" cy="9.5" r="5.5"/><path d="M8.6 14l-1.6 6.5 5-2.5 5 2.5-1.6-6.5"/>',
  flag: '<path d="M5.5 21V4M5.5 4.5h12l-2.5 4 2.5 4h-12"/>',
  frame: '<rect x="4" y="4" width="16" height="16" rx="3"/><rect x="8" y="8" width="8" height="8" rx="1.5"/>',
  siren: '<path d="M6.5 18v-5a5.5 5.5 0 0 1 11 0v5"/><path d="M4.5 18h15v2.5h-15zM12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4"/>',
  exhaust: '<path d="M3 13h9a3 3 0 0 0 0-6H8"/><path d="M15 10.5c2 0 3 1 5.5 1M15 14c2.2 0 3.2 1.4 5.5 2.5"/>',
  garage: '<path d="M3 11.5 12 5l9 6.5"/><path d="M5 10v9h14v-9"/><path d="M8 19v-3.5c0-.6.4-1 1-1h6c.6 0 1 .4 1 1V19"/><path d="M8.5 14.5l1-2.5h5l1 2.5"/>',
  tuning: '<path d="M14.7 6.3a4 4 0 0 0-5.2 5.2l-5.6 5.6a1.5 1.5 0 0 0 2.1 2.1l5.6-5.6a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.1-.4-.4-2.1z"/>',
  rival: '<path d="M4 21V4"/><path d="M4 4h13l-2.5 4L17 12H4"/><path d="M9 4v8"/>',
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
  play: '<circle cx="12" cy="12" r="8.5"/><path d="M10.2 8.6v6.8l5.6-3.4z"/>',
};
const svg = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
// Spielwährung: Münzen (CR). Der alte Münz-Name bleibt intern, angezeigt wird überall „CR“.
export const COIN = '<span class="cr" aria-hidden="true"></span>';
export const crTxt = (n) => `${Math.round(n).toLocaleString('de-DE')}<span class="cru"> Münzen</span>`;

// iPhone-App (Capacitor-Hülle): keine angekündigten, noch nicht nutzbaren Funktionen (Apple 2.1), kein Freischalten per Code (3.1.1)
const IOS_APP = /HighwayOverdoseApp/.test(navigator.userAgent) && /iPhone|iPad|iPod/.test(navigator.userAgent);

export function createUI(stage, save, { onSettings, onClose, onOpen, onCar, onTrial, onMode, onGift, onDuel, onTutorial, onOnboarded, onRivals, sound, garage, ads }) {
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

  // ---------- Leerlauf: Rekord und Münzen unter dem Logo ----------
  const info = el(`<div id="idleinfo" class="pd-wallet">
      <div class="plate"><span class="pk">Rekord</span><span class="pv" id="ibest">0</span></div>
      <div class="plate"><span class="pv"><span id="icoins">0</span><span class="cru">Münzen</span></span></div>
      <button class="plate dchip pd-gems" data-ui aria-label="Diamanten: Shop öffnen">${gem(18, 'pd-gem')}<span class="dval">–</span><span class="dplus pd-add" aria-hidden="true">+</span></button>
    </div>`);
  const wishEl = el('<div id="iwish" class="iwish" hidden></div>');
  $('#title').appendChild(info);
  $('#title').appendChild(wishEl);

  // ---------- Spielmodus: Klassisch oder Geisterfahrer (gespeichert) ----------
  const MODES = [
    { k: 'klassisch', n: 'Klassisch', d: 'Normaler Verkehr, Polizei und Events', ic: 'car' },
    { k: 'geister', n: 'Geisterfahrer', d: 'Alle kommen dir entgegen. Wie lange hältst du durch?', ic: 'flame' },
    { k: 'duel', n: '1v1 gegen Freunde', d: 'Live gegen einen Freund, 3 Runden', ic: 'profile' },
  ];
  const modesel = el(`<div id="modetab" data-ui>
      <button class="mtab" aria-haspopup="menu" aria-expanded="false"><span class="mk">Modus</span><b id="mtabname"></b><i class="mchev"></i></button>
      <div class="mmenu" role="menu" hidden>${MODES.map((m) => `<button role="menuitemradio" data-mode="${m.k}">${svg(m.ic, 20)}<span><b>${m.n}</b><small>${m.d}</small></span><i class="mck">${svg('check', 18)}</i></button>`).join('')}</div>
    </div>`);
  $('#logo').after(modesel);   // Modus-Auswahl direkt unter dem Logo
  const mtab = modesel.querySelector('.mtab'), mmenu = modesel.querySelector('.mmenu');
  const setMenu = (on) => { mmenu.hidden = !on; mtab.setAttribute('aria-expanded', String(on)); modesel.classList.toggle('open', on); };
  mtab.addEventListener('click', (e) => { e.stopPropagation(); setMenu(mmenu.hidden); sound.play('tap', { gain: 0.35 }); });
  mmenu.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button[data-mode]');
    if (!b) return;
    setMenu(false);
    if (b.dataset.mode === 'duel') { if (onDuel) onDuel(); return; }
    if (b.dataset.mode !== save.mode && onMode) onMode(b.dataset.mode);
  });
  document.addEventListener('pointerdown', (e) => { if (!mmenu.hidden && !modesel.contains(e.target)) setMenu(false); }, true);
  function showMode() {
    const m = save.mode === 'geister' ? 'geister' : 'klassisch';
    modesel.querySelector('#mtabname').textContent = MODES.find((x) => x.k === m).n;
    mmenu.querySelectorAll('button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === m)));
  }

  // ---------- Leiste unten ----------
  const bar = el(`<nav id="menubar" data-ui>
      <button data-sheet="garage">${svg('garage')}<span>Garage</span></button>
      <button data-sheet="aufgaben">${svg('tasks')}<span>Aufgaben</span><i class="bdot" id="taskdot"></i></button>
      <button data-sheet="pass">${svg('star')}<span>Pass</span><i class="bdot" id="passdot"></i></button>
      <button data-sheet="liste">${svg('liste')}<span>Bestenliste</span></button>
      <button data-rv>${svg('rival')}<span>Rivalen</span><i class="bdot" id="rvdot"></i></button>
    </nav>`);
  stage.appendChild(bar);

  // ---------- Vollbild-Seiten ----------
  const screen = el(`<div id="screen" data-ui>
      <header class="pd-wallet">
        <h2 id="screentitle"></h2>
        <div class="pd-values">
          <div class="plate hc"><span id="scoins">0</span><span class="cru">Münzen</span></div>
          <button class="plate dchip hd pd-gems" aria-label="Diamanten: Shop öffnen">${gem(16, 'pd-gem')}<span class="dval">–</span><span class="dplus pd-add" aria-hidden="true">+</span></button>
        </div>
        <button class="x" aria-label="Schließen">${svg('close', 24)}</button>
      </header>
      <div id="screenbody"></div>
    </div>`);
  stage.appendChild(screen);
  let openName = null;
  let carIndex = 0;
  let focusKey = null;     // Garage mit diesem Auto öffnen (z. B. nach einer Lieferung)
  let tuneCar = null, tuneArea = null, tuneStart = null;   // zuletzt im Tuning gezeigtes Auto und Bereich
  let tuneOsub = null;                  // zuletzt gezeigter Optik-Tab (lack, sticker, extras)
  let tuneReturn = false, ocatStart = null;
  let plateCar = null;                    // (alt) Kennzeichen je Auto – seit dem Fahrerprofil gilt ein persönliches Kennzeichen
  let plateFrom = 'profil';               // wohin „Abbrechen“ auf der Kennzeichen-Seite zurückführt
  let lbTab = 'week', lbShow = 'week';
  let showTarget = null, showReq = 0, showLeave = null;
  /** öffentliches Fahrerprofil mit 3D-Showroom öffnen (driver = öffentliche Fahrer-ID) */
  function openShowroom(driver) { if (!driver) return; showTarget = String(driver); closeModal(); open('showroom'); }
  /** Showroom verlassen: Vorschau verwerfen, Garage wieder normal, nächstes Garagen-Bild mit eigenem Auto neu aufbauen */
  function leaveShowroom() { showReq++; if (showLeave) { showLeave(); showLeave = null; } garage.setShowroom(false); garage.empty(); }

  // Statistik als Kacheln (eigene oder von anderen aus der Online-Liste)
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
    // Menü oder Fenster ändern später ihre Größe (Adressleiste ein/aus, Schriften, neue Inhalte): Auto neu einpassen
    body._fit = go;
    if (typeof ResizeObserver === 'undefined') return;
    if (!body._fitRO) {
      let q = 0;
      body._fitRO = new ResizeObserver(() => {
        if (!body.isConnected) { body._fitRO.disconnect(); return; }
        cancelAnimationFrame(q); q = requestAnimationFrame(() => body._fit && body._fit());
      });
      body._fitRO.observe(screen);
    }
    const pn = body.querySelector('.carpanel');
    if (pn && body._fitPn !== pn) { body._fitPn = pn; body._fitRO.observe(pn); }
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
      modal(`<div class="pconf"><h3>${ok ? 'Kennzeichen ändern?' : 'Nicht genug Münzen'}</h3>
          <span class="fl">Bisheriges Kennzeichen</span><canvas width="1024" height="300" id="pcold"></canvas>
          <span class="fl">Neues Kennzeichen</span><canvas width="1024" height="300" id="pcnew"></canvas>
          ${ok ? `<dl><dt>Aktuelles Guthaben</dt><dd>${crTxt(have)}</dd><dt>Änderungskosten</dt><dd>${crTxt(cost)}</dd><dt>Verbleibendes Guthaben</dt><dd>${crTxt(have - cost)}</dd><dt>Nächste Änderung</dt><dd>${crTxt(nextPlateCost(save.profile.plateChanges + 1))}</dd></dl>`
            : `<p class="tuinfo">Für diese Kennzeichenänderung benötigst du ${crTxt(cost)}.<br>Dein Guthaben beträgt ${crTxt(have)}.<br>Dir fehlen noch ${crTxt(cost - have)}.</p>`}
          <p class="err" id="pcerr" role="alert"></p>
          <div class="pbtns"><button class="carbtn" id="pcno">Abbrechen</button><button class="carbtn buy" id="pcyes" ${ok ? '' : 'disabled'}>Für ${cost.toLocaleString('de-DE')} Münzen ändern</button></div></div>`, (c) => {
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
      onDone: () => { renderChip(); refresh(); if (onOnboarded) onOnboarded(); },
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
        if (r.items.some((x) => x.diamonds)) shopRefresh().catch(() => {});   // Diamanten stehen schon auf dem Konto
        setTimeout(() => { closeModal(); if (onGift) onGift(r.items); }, 260);
      });
      setTimeout(() => inp.focus(), 120);
    });
  }

  /** Spielstand übertragen: alter Gerät → Code, neues Gerät → Code eingeben (z. B. vom Browser in die Android-App) */
  // ---------- Spielerkonto (Anmeldung, Cloud-Spielstand) ----------
  const PROV = [['google', 'Mit Google anmelden'], ['apple', 'Mit Apple anmelden'], ['facebook', 'Mit Facebook anmelden']];
  const PICO = {
    google: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.2z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z"/></svg>',
    apple: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9s-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6s1.8-.8 3.3-.8 2 .8 3.3.8 2.2-1.3 3-2.5a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.4-4.2zM13.9 5a4.3 4.3 0 0 0 1-3.2 4.5 4.5 0 0 0-2.9 1.5 4.2 4.2 0 0 0-1 3.1A3.7 3.7 0 0 0 13.9 5z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>',
  };
  const accState = () => {
    const u = acc.user();
    if (!u) return { label: 'Konto', sub: 'Gast – nicht gesichert' };
    const i = acc.syncInfo();
    return { label: 'Konto', sub: i.err === 'offline' ? 'Offline – wird später gesichert' : i.dirty ? 'Angemeldet · Sicherung ausstehend' : 'Angemeldet · gesichert' };
  };
  const fmtAt = (t) => { if (!t) return 'noch nie'; const d = new Date(t); return `${d.toLocaleDateString('de-DE')} ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}`; };
  function accountDialog(mode = 'login', note = '') {
    const u = acc.user();
    if (u) {
      const i = acc.syncInfo();
      const prov = { email: 'Highway-Overdose-Konto', google: 'Google', apple: 'Apple', facebook: 'Facebook' }[u.provider] || u.provider;
      modal(`<div class="gift acc"><button class="gx" data-close aria-label="Schließen">${svg('close', 22)}</button>
        <div class="gic">${svg('profile', 34)}</div><h3>Dein Konto</h3>
        <p class="gdesc"><b>${esc(u.email || 'ohne E-Mail')}</b><br>Angemeldet mit ${esc(prov)}</p>
        <p class="acc-sync">${svg('check', 16)} Letzte Sicherung: <b>${fmtAt(i.at)}</b>${i.dirty ? ' · neue Fortschritte warten' : ''}</p>
        ${note ? `<p class="acc-note">${note}</p>` : ''}
        <div class="pbtns"><button class="carbtn" id="aout">Abmelden</button><button class="carbtn go" id="anow">Jetzt sichern</button></div>
        <button class="acc-del" id="adel">Konto löschen</button>
        <p class="err" id="amsg" role="alert"></p></div>`, (c) => {
        const msg = c.querySelector('#amsg');
        c.querySelector('#anow').addEventListener('click', async (e) => {
          e.target.disabled = true; e.target.textContent = 'Sichere …';
          const ok = await acc.saveNow();
          if (ok) { accountDialog('login', 'Gesichert.'); return; }
          e.target.disabled = false; e.target.textContent = 'Jetzt sichern';
          const er = acc.syncInfo() ? acc.syncInfo().err : '';
          if (er === 'conflict') { closeModal(); acc.sync(askSave); return; }
          msg.textContent = er === 'offline' ? 'Keine Verbindung. Es wird automatisch gesichert, sobald du online bist.' : 'Sichern hat nicht geklappt.';
        });
        c.querySelector('#aout').addEventListener('click', async () => { await acc.signOut(); accountDialog('login', 'Abgemeldet. Dein Spielstand bleibt auf diesem Gerät.'); refreshAcc(); });
        c.querySelector('#adel').addEventListener('click', () => deleteDialog());
      });
      return;
    }
    const reg = mode === 'register', fgt = mode === 'forgot';
    modal(`<div class="gift acc"><button class="gx" data-close aria-label="Schließen">${svg('close', 22)}</button>
      <div class="gic">${svg('profile', 34)}</div><h3>${fgt ? 'Passwort vergessen' : reg ? 'Konto erstellen' : 'Anmelden'}</h3>
      ${fgt ? '<p class="gdesc">Gib deine E-Mail ein. Du bekommst einen Link, mit dem du ein neues Passwort festlegst.</p>'
        : `<p class="gdesc">Mit Konto wird dein Spielstand gesichert. Du kannst ihn auf ein neues Handy mitnehmen und verlierst nichts, wenn du die App löschst.</p>
      <p class="acc-guest">${svg('lock', 16)} Als Gast wird nur auf diesem Gerät gespeichert. Wird die App gelöscht, ist der Fortschritt weg.</p>
      ${PROV.some(([k]) => acc.PROVIDERS[k] || !IOS_APP) ? `<div class="acc-prov">${PROV.filter(([k]) => acc.PROVIDERS[k] || !IOS_APP).map(([k, n]) => `<button class="acc-pbtn ${k}" data-prov="${k}" ${acc.PROVIDERS[k] ? '' : 'disabled'}>${PICO[k]}<span>${n}</span>${acc.PROVIDERS[k] ? '' : '<small>bald</small>'}</button>`).join('')}</div>
      <div class="acc-or"><span>oder mit Highway-Overdose-Konto</span></div>` : ''}`}
      ${note ? `<p class="acc-note">${note}</p>` : ''}
      <form class="acc-form" novalidate>
        <input class="pin" id="aemail" type="email" autocomplete="email" inputmode="email" spellcheck="false" placeholder="E-Mail" aria-label="E-Mail" maxlength="120">
        ${fgt ? '' : `<input class="pin" id="apw" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="Passwort${reg ? ' (mind. 8 Zeichen)' : ''}" aria-label="Passwort" maxlength="72">`}
        ${reg ? '<input class="pin" id="apw2" type="password" autocomplete="new-password" placeholder="Passwort wiederholen" aria-label="Passwort wiederholen" maxlength="72">' : ''}
        <button class="carbtn go" id="ago" type="submit">${fgt ? 'Link schicken' : reg ? 'Konto erstellen' : 'Anmelden'}</button>
      </form>
      <p class="err" id="amsg" role="alert"></p>
      <div class="acc-links">${fgt ? '<button data-m="login">Zurück zur Anmeldung</button>'
        : reg ? '<button data-m="login">Schon ein Konto? Anmelden</button>' : '<button data-m="register">Neues Konto erstellen</button><button data-m="forgot">Passwort vergessen?</button>'}</div></div>`, (c) => {
      const msg = c.querySelector('#amsg'), go = c.querySelector('#ago');
      c.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => accountDialog(b.dataset.m)));
      c.querySelectorAll('[data-prov]').forEach((b) => b.addEventListener('click', () => acc.oauth(b.dataset.prov)));
      c.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = c.querySelector('#aemail').value.trim(), pw = c.querySelector('#apw') ? c.querySelector('#apw').value : '';
        msg.textContent = '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Bitte eine gültige E-Mail eingeben.'; return; }
        if (!fgt && reg && pw.length < 8) { msg.textContent = 'Das Passwort braucht mindestens 8 Zeichen.'; return; }
        if (!fgt && !pw) { msg.textContent = 'Bitte das Passwort eingeben.'; return; }
        if (reg && pw !== c.querySelector('#apw2').value) { msg.textContent = 'Die Passwörter sind nicht gleich.'; return; }
        go.disabled = true; const t0 = go.textContent; go.textContent = '…';
        const r = fgt ? await acc.recover(email) : reg ? await acc.signUp(email, pw) : await acc.signIn(email, pw);
        go.disabled = false; go.textContent = t0;
        if (!r.ok) { msg.textContent = r.msg; return; }
        if (fgt) { accountDialog('login', `Wenn es ein Konto mit <b>${esc(email)}</b> gibt, ist ein Link unterwegs. Schau auch im Spam-Ordner nach.`); return; }
        if (r.confirm) { accountDialog('login', `Fast geschafft: Wir haben dir eine Mail an <b>${esc(email)}</b> geschickt. Tippe auf den Link darin und melde dich dann hier an.`); return; }
        closeModal(); refreshAcc();
        await acc.sync(askSave);
        refreshAcc();
        accountDialog('login', 'Angemeldet. Dein Spielstand wird ab jetzt automatisch gesichert.');
      });
    });
  }
  function deleteDialog() {
    modal(`<div class="gift acc"><button class="gx" data-close aria-label="Schließen">${svg('close', 22)}</button>
      <h3>Konto löschen?</h3>
      <p class="gdesc">Gelöscht werden deine Anmeldung, der Spielstand in der Cloud und dein Online-Profil (Bestenliste, Freunde, Showroom). Das lässt sich <b>nicht rückgängig</b> machen.<br><br>Der Spielstand auf diesem Gerät bleibt als Gast erhalten.</p>
      <input class="pin" id="dconf" placeholder="Zum Bestätigen LÖSCHEN eingeben" autocapitalize="characters" spellcheck="false" aria-label="Bestätigung">
      <div class="pbtns"><button class="carbtn" data-close>Abbrechen</button><button class="carbtn danger" id="dgo" disabled>Endgültig löschen</button></div>
      <p class="err" id="dmsg" role="alert"></p></div>`, (c) => {
      const inp = c.querySelector('#dconf'), go = c.querySelector('#dgo');
      inp.addEventListener('input', () => { go.disabled = inp.value.trim().toUpperCase() !== 'LÖSCHEN'; });
      go.addEventListener('click', async () => {
        go.disabled = true; go.textContent = 'Lösche …';
        const r = await acc.deleteAccount();
        if (!r.ok) { go.disabled = false; go.textContent = 'Endgültig löschen'; c.querySelector('#dmsg').textContent = r.msg || 'Löschen hat nicht geklappt.'; return; }
        refreshAcc();
        accountDialog('login', 'Dein Konto wurde gelöscht.');
      });
    });
  }
  /** Auswahl, wenn Gerät und Konto unterschiedliche Spielstände haben */
  function askSave(local, cloud) {
    return new Promise((res) => {
      const card = (t, s, k) => `<button class="acc-pick" data-pick="${k}"><b>${t}</b><span>${esc(s.name)}</span>
        <span>${s.km.toLocaleString('de-DE')} km · ${s.runs.toLocaleString('de-DE')} Fahrten</span><span>${s.cars} Autos · ${crTxt(s.coins)}</span></button>`;
      modal(`<div class="gift acc"><h3>Welchen Spielstand behalten?</h3>
        <p class="gdesc">Auf diesem Gerät und in deinem Konto liegen unterschiedliche Spielstände. Der andere wird ersetzt – vorher legen wir eine Sicherung auf dem Gerät ab.</p>
        <div class="acc-picks">${card('Dieses Gerät', local, 'local')}${card('Konto (Cloud)', cloud, 'cloud')}</div></div>`, (c) => {
        c.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { closeModal(); res(b.dataset.pick); }));
      });
    });
  }
  function refreshAcc() {
    const row = stage.querySelector('#setacc small');
    if (row) row.textContent = accState().sub;
  }
  acc.onChange(refreshAcc);
  /** beim Start: Rückkehr aus E-Mail-Link, sonst stiller Abgleich */
  async function accountBoot() {
    acc.onAppLogin((r) => afterAuth(r));
    const r = acc.handleRedirect();
    if (r) { await afterAuth(r); return; }
    if (acc.user()) acc.sync(askSave);
  }
  /** nach Rückkehr aus E-Mail-Link oder Anbieter-Anmeldung (Browser oder App) */
  async function afterAuth(r) {
    if (r.type === 'recovery') { passwordDialog(); return; }
    if (r.type === 'error') { accountDialog('login', r.msg); return; }
    if (acc.user()) { await acc.sync(askSave); accountDialog('login', r.type === 'signup' ? 'E-Mail bestätigt – du bist angemeldet.' : ''); }
  }
  function passwordDialog() {
    modal(`<div class="gift acc"><h3>Neues Passwort</h3>
      <form class="acc-form" novalidate><input class="pin" id="npw" type="password" autocomplete="new-password" placeholder="Neues Passwort (mind. 8 Zeichen)" maxlength="72" aria-label="Neues Passwort">
      <input class="pin" id="npw2" type="password" autocomplete="new-password" placeholder="Wiederholen" maxlength="72" aria-label="Passwort wiederholen">
      <button class="carbtn go" type="submit">Speichern</button></form><p class="err" id="nmsg" role="alert"></p></div>`, (c) => {
      c.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const a = c.querySelector('#npw').value, b = c.querySelector('#npw2').value, m = c.querySelector('#nmsg');
        if (a.length < 8) { m.textContent = 'Mindestens 8 Zeichen.'; return; }
        if (a !== b) { m.textContent = 'Die Passwörter sind nicht gleich.'; return; }
        const r = await acc.newPassword(a);
        if (!r.ok) { m.textContent = r.msg; return; }
        await acc.sync(askSave);
        accountDialog('login', 'Passwort geändert. Du bist angemeldet.');
      });
    });
  }

  // ---------- Battle Pass: Darstellung (Seltenheit nur optisch, Logik in pass.js) ----------
  const RC = { std: '#C9CED6', rare: '#3D8BFF', epic: '#A55CFF', leg: '#F2B530' };
  const RN = { std: 'Standard', rare: 'Selten', epic: 'Episch', leg: 'Legendär' };
  const COS_R = { standard: 'std', selten: 'rare', episch: 'epic', legendaer: 'leg' };
  const PASS_IMG = new Set(Object.keys(PASS_CARS));
  const carImg = (k) => (PASS_IMG.has(k) ? `assets/pass/car-${k}.webp` : '');
  const carOfR = (r) => (r.t === 'car' ? r.k : r.t === 'multi' ? (r.list.find((x) => x.t === 'car') || {}).k || null : null);
  function rarOf(r, tier) {
    if (r.t === 'multi') return 'leg';
    if (r.t === 'car') return HIGHLIGHTS.includes(tier) ? 'leg' : 'epic';
    if (r.t === 'banner' || r.t === 'frame') return COS_R[((r.t === 'banner' ? BANNERS : FRAMES).find((x) => x.key === r.k) || {}).r] || 'epic';
    if (r.t === 'title' || r.t === 'boost') return 'rare';
    if (r.t === 'soon') return r.k === 'paint_season' ? 'leg' : /chrome|neon|gold|chamaeleon|carbon/.test(r.k) ? 'epic' : 'rare';
    if (r.t === 'cr') return r.n >= 15000 ? 'epic' : r.n >= 5000 ? 'rare' : 'std';
    return 'std';
  }
  function iconOfR(r) {
    if (r.t === 'multi') return iconOfR(r.list[0]);
    if (r.t === 'car') return 'car';
    if (r.t === 'boost') return 'flame';
    if (r.t === 'title') return 'badge';
    if (r.t === 'banner') return 'flag';
    if (r.t === 'frame') return 'frame';
    if (r.t === 'cr') return 'gift';
    const k = (r.k || '').split('_')[0];
    return { paint: 'paint', rim: 'rim', horn: 'horn', smoke: 'smoke', ug: 'light', brake: 'light', exhaust: 'exhaust', plate: 'plate', start: 'flame' }[k] || 'star';
  }
  function labelOfR(r) {
    if (r.t === 'car') return vehicleInfo(r.k).name;
    if (r.t === 'banner') return `Banner „${((BANNERS.find((b) => b.key === r.k) || {}).name || r.k)}“`;
    if (r.t === 'frame') return `Rahmen „${((FRAMES.find((b) => b.key === r.k) || {}).name || r.k)}“`;
    if (r.t === 'multi') return r.list.map(labelOfR).join(' + ');
    return P.rewardText(r);
  }
  const artOpts = { avatar: (n, a, c) => avatar(n, a, c), framed: (h, f, c) => framed(h, f, c), carImg: (k) => carImg(k), esc: (x) => esc(x) };
  const shortOfR = (r) => (r.t === 'cr' ? `+${r.n.toLocaleString('de-DE')} Münzen` : r.t === 'multi' ? r.list.map(shortOfR).join(' · ') : labelOfR(r));
  const MICON = { km: 'car', exits: 'car', rechts: 'car', tunnel: 'car', baustelle: 'car', unwetter: 'smoke', schwer: 'car', knapp: 'flame', haarscharf: 'flame', draengler: 'flame', windschatten: 'flame', nitro: 'flame',
    abgehaengt: 'siren', blitzer: 'siren', rtw: 'siren', coins: 'gift', score: 'star', mult: 'star', events: 'star', duels: 'profile', runs: 'flag', days: 'clock', dailies: 'clock' };
  const fmtLeft = (ms) => { const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), mi = Math.floor((ms % 3600000) / 60000); return d ? `noch ${d} T ${h} Std` : h ? `noch ${h} Std ${mi} Min` : `noch ${mi} Min`; };
  function nextWeek() { const n = new Date(), t = new Date(n); t.setHours(PASS_RESET_H, 0, 0, 0); t.setDate(t.getDate() + ((8 - t.getDay()) % 7)); if (t <= n) t.setDate(t.getDate() + 7); return t - n; }
  const PASS_RESET_H = 4;
  const doneSeen = new Set();
  let passIntro = true, passScroll = null;
  function passLevelUp(n) { levelToast(n); sound.play('record', { gain: 0.6 }); }

  function refreshPass() { const d = $('#passdot'); if (d) d.classList.toggle('on', P.claimable(save) > 0); }

  // ---------- Melden und Blockieren (Apple 1.2) ----------
  const blockedSet = () => new Set((save.blocked || []).map((b) => b.driver));
  const notBlocked = (r) => !blockedSet().has(String(r.driver || r.driver_id || ''));
  function toggleBlock(driver, name) {
    save.blocked ||= [];
    const i = save.blocked.findIndex((b) => b.driver === driver);
    if (i >= 0) save.blocked.splice(i, 1); else save.blocked.push({ driver, name: String(name || '').slice(0, 24) });
    writeSave(save);
    return i < 0;
  }
  function reportDialog(driver, name) {
    const R = [['name', 'Anstößiger Name'], ['kennzeichen', 'Anstößiges Kennzeichen oder Fahrzeug'], ['betrug', 'Betrug oder Cheaten'], ['sonstiges', 'Etwas anderes']];
    modal(`<div class="gift"><button class="gx" data-close aria-label="Schließen">${svg('close', 22)}</button><h3>${esc(name)} melden</h3>
        <p class="gdesc">Warum meldest du diesen Spieler? Wir prüfen jede Meldung.</p>
        <div class="rpreasons">${R.map(([k, t], i) => `<label class="rpr"><input type="radio" name="rpr" value="${k}" ${i === 0 ? 'checked' : ''}> ${t}</label>`).join('')}</div>
        <textarea id="rpnote" maxlength="300" rows="3" placeholder="Optional: was genau? (max. 300 Zeichen)"></textarea>
        <p class="err" id="rpmsg" role="status"></p>
        <label class="rpr"><input type="checkbox" id="rpblock" checked> Spieler auch blockieren</label>
        <button class="carbtn buy wide" id="rpsend">Meldung senden</button><button class="carbtn wide" data-close>Abbrechen</button></div>`, (m) => {
      m.querySelector('#rpsend').addEventListener('click', async (e) => {
        const b = e.currentTarget; b.disabled = true;
        const reason = m.querySelector('input[name=rpr]:checked').value, note = m.querySelector('#rpnote').value.trim();
        let r = null;
        try { r = await rpcOnline('autobahn_report', { p_player: save.profile.pid, p_secret: save.profile.token, p_driver: driver, p_reason: reason, p_note: note || null }); } catch { r = null; }
        if (!r || !r.ok) { m.querySelector('#rpmsg').textContent = r && r.err === 'auth' ? 'Dein Online-Profil fehlt noch.' : 'Meldung gerade nicht möglich. Bitte später erneut versuchen.'; b.disabled = false; return; }
        if (m.querySelector('#rpblock').checked && !blockedSet().has(driver)) toggleBlock(driver, name);
        m.innerHTML = `<div class="gift"><h3>Danke für deine Meldung</h3><p class="gdesc">Wir sehen sie uns an.${blockedSet().has(driver) ? ' Der Spieler ist für dich blockiert.' : ''}</p><button class="carbtn wide" data-close>OK</button></div>`;
        if (openName === 'showroom') open('showroom');
      });
    });
  }
  function blockedDialog() {
    const list = save.blocked || [];
    modal(`<div class="gift"><button class="gx" data-close aria-label="Schließen">${svg('close', 22)}</button><h3>Blockierte Spieler</h3>
        ${list.length ? `<ul class="blist">${list.map((b) => `<li><span>${esc(b.name || 'Spieler')}<small>#${esc(b.driver)}</small></span><button class="carbtn" data-unb="${esc(b.driver)}">Aufheben</button></li>`).join('')}</ul>`
          : '<p class="gdesc">Du hast niemanden blockiert.</p>'}
        <p class="gdesc">Blockierte Spieler siehst du nicht in Bestenlisten und Showroom, und ihre 1v1-Einladungen werden nicht angezeigt.</p>
        <button class="carbtn wide" data-close>Fertig</button></div>`, (m) => {
      m.querySelectorAll('[data-unb]').forEach((b) => b.addEventListener('click', () => { toggleBlock(b.dataset.unb); blockedDialog(); }));
    });
  }

  // ---------- Diamanten-Shop ----------
  const shopUI = createShopUI({ save, modal, closeModal, svg, esc, fmt, crTxt, sound, ads, accountDialog: (m, n) => accountDialog(m, n),
    openScreen: (n) => open(n), isOpen: (n) => openName === n,
    refreshAll: () => { refresh(); const sc = $('#scoins'); if (sc) sc.textContent = fmt(save.coins); } });
  shopUI.bindChips(document);

  const screens = {
    diamanten: shopUI.screen,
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
            <div class="showrow" id="showrow"></div>
            <div class="carbtns"><button class="carbtn" id="carbtn"></button><button class="wishbtn" id="wishbtn" aria-pressed="false" aria-label="Als Wunschauto markieren">${svg('star', 22)}</button><button class="wishbtn fav" id="favbtn" aria-pressed="false" aria-label="Als Favorit markieren" hidden>${svg('heart', 22)}</button><button class="wishbtn tunego" id="tunego" aria-label="Dieses Auto tunen" hidden>${svg('tuning', 22)}<span>Tuning</span></button></div>
            <button class="trialbtn" id="trialbtn" hidden></button>
          </div>`;
      },
      bind(body) {
        const btn = body.querySelector('#carbtn');
        const trialBtn = body.querySelector('#trialbtn');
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
          // Probefahrt per Video: gesperrte, spielbare Autos (nur wenn die App Werbung kann)
          const tr = ads && ads.available() && v.playable && !st.owned && st.status !== 'soon' ? freeToday(save, 'trial') : null;
          trialBtn.hidden = !tr;
          if (tr) { trialBtn.disabled = !tr.left; trialBtn.innerHTML = `${svg('play', 16)}<span>Probefahrt · Video<small>${tr.left ? `eine Fahrt · noch ${tr.left}× heute` : 'Für heute aufgebraucht'}</small></span>`; }
          wishBtn.hidden = st.owned;
          wishBtn.setAttribute('aria-pressed', String(save.career.wish === v.key));
          // Favorit nur bei gekauften Autos
          favBtn.hidden = !st.owned;
          body.querySelector('#tunego').hidden = !(st.owned && c);
          const sr = showroomOf(save), sw = body.querySelector('#showrow');
          sw.innerHTML = st.owned && canExhibit(save, v.key)
            ? (sr.car === v.key ? `<span class="showtag">${svg('star', 14)}Im Showroom</span><button class="showlink" data-myshow>Meinen Showroom ansehen</button>`
              : `<button class="showbtn" data-exh="${v.key}">${svg('star', 14)}Im Showroom ausstellen</button>`) : '';
          const isFav = favs().includes(v.key);
          favBtn.setAttribute('aria-pressed', String(isFav));
          favBtn.setAttribute('aria-label', isFav ? 'Favorit entfernen' : 'Als Favorit markieren');
          fit3d(body);
        };
        body.querySelector('#showrow').addEventListener('click', async (e) => {
          if (e.target.closest('[data-myshow]')) { openShowroom(save.profile.driverId); return; }
          const b = e.target.closest('[data-exh]');
          if (!b) return;
          if (!save.profile.name) { modal(`<h3>Showroom</h3><p class="note">Leg zuerst ein Fahrerprofil an, damit andere dein Auto sehen können.</p><button class="carbtn go wide" data-close>Okay</button>`); return; }
          await exhibit(save, b.dataset.exh);
          sound.play('coins', { gain: 0.5 });
          show(carIndex, 0);
        });
        trialBtn.addEventListener('click', async () => {
          const v = VEHICLES[carIndex];
          if (!ads || ads.busy || !freeToday(save, 'trial').left || !v.playable) return;
          sound.play('tap', { gain: 0.5 });
          trialBtn.disabled = true; trialBtn.querySelector('small').textContent = 'Video läuft …';
          const ok = await ads.show().catch(() => false);
          if (!ok) { show(carIndex, 0); return; }
          countAd(save, 'trial'); writeSave(save);
          if (onTrial) onTrial(v.key, v.name);
          close();
        });
        body.querySelector('#tunego').addEventListener('click', () => { tuneStart = VEHICLES[carIndex].key; sound.play('tap', { gain: 0.5 }); open('tuning'); });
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
        let car = CARS.find((c) => c.key === (tuneReturn && tuneCar ? tuneCar : tuneStart || save.cars.selected)) || CARS[0];
        tuneStart = null;
        let area = tuneArea || 'motor';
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
          const sub = `${tabs}<div class="chips tusub2">${SHOP_CATS.filter((c) => c.key === 'tint' || c.key === 'glow').map((c) => `<button data-o="${c.key}" class="${c.key === ocat ? 'on' : ''}">${c.name}</button>`).join('')}<button data-o="horn" class="${ocat === 'horn' ? 'on' : ''}">${svg('horn', 14)}Hupe</button><button data-o="smoke" class="${ocat === 'smoke' ? 'on' : ''}">Qualm</button><button data-o="exhaust" class="${ocat === 'exhaust' ? 'on' : ''}">Auspuff</button></div>`;
          // Pass-Extras (Qualm, Auspuff): Liste wie bei der Hupe; Antippen übernimmt sofort (gratis)
          const ownedK = (k) => k === 'std' || !!(save.pass && (save.pass.soon || []).includes(k));
          const passList = (defs, field, icon, hint) => `${sub}<div class="hornlist">${Object.entries(defs).map(([k, d]) => {
            const ok = ownedK(k), cur = (custom[field] || 'std') === k;
            const dot = d.rgb ? `<i class="smdot" style="--c:rgb(${d.rgb.map((x) => Math.round(x * 255)).join(',')})"></i>` : svg(ok ? icon : 'lock', 18);
            return `<button class="hornbtn${cur ? ' on' : ''}" data-px="${field}:${k}" ${ok ? '' : 'disabled'}>${ok ? dot : svg('lock', 18)}<span>${d.name}</span>${ok ? '' : '<small>Battle Pass</small>'}</button>`; }).join('')}</div>${hint}`;
          if (ocat === 'smoke' || ocat === 'exhaust') {
            const burn = ownedK('start_burnout');
            tb.innerHTML = ocat === 'smoke'
              ? passList(SMOKES, 'smoke', 'smoke', `${burn ? `<div class="set row burnrow"><span>Burnout beim Start</span><button class="toggle" role="switch" data-burn aria-checked="${custom.burnout !== false}"><i></i></button></div>` : ''}<div class="carname small" id="optname">Farbiger Qualm bei Doppel-, Slalom-Manövern und Kontrollverlust</div>`)
              : passList(EXHAUSTS, 'exhaust', 'exhaust', '<div class="carname small" id="optname">Flammen beim Zünden und Ende von Nitro · Fehlzündungen knallen am Ende</div>');
            btn.innerHTML = `${svg('check', 18)}Übernommen`; btn.className = 'carbtn own'; btn.disabled = true;
            fit3d(body);
            return;
          }
          if (ocat === 'horn') {
            // Hupe: Standard + im Battle Pass abgeholte Hupen; Antippen = probehören und sofort übernehmen (gratis)
            const own = Object.keys(HORNS).filter((k) => k === 'std' || (save.pass && (save.pass.soon || []).includes(k)));
            tb.innerHTML = `${sub}<div class="hornlist">${Object.entries(HORNS).map(([k, h]) => {
              const ok = own.includes(k);
              return `<button class="hornbtn${custom.horn === k ? ' on' : ''}" data-horn="${k}" ${ok ? '' : 'disabled'}>${svg(ok ? 'horn' : 'lock', 18)}<span>${h.name}</span>${ok ? '' : '<small>Battle Pass</small>'}</button>`; }).join('')}</div>
              <div class="carname small" id="optname">Antippen zum Probehören · beim Fahren mit dem Hupen-Knopf</div>`;
            btn.innerHTML = `${svg('check', 18)}Übernommen`; btn.className = 'carbtn own'; btn.disabled = true;
            fit3d(body);
            return;
          }
          if (ocat === 'plate') ocat = 'tint';     // Kennzeichen gibt es nur noch im Profil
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
            spend(save, price, `nitro:${n}`); save.stats.coinsSpent = (save.stats.coinsSpent || 0) + price;
            save.nitro = (save.nitro || 0) + n;
            writeSave(save);
            sound.play('coins');
            refresh(); render();
            return;
          }
          const px = e.target.closest('button[data-px]');
          if (px && !px.disabled) { const [f, k] = px.dataset.px.split(':'); custom[f] = k; writeSave(save); sound.play(f === 'exhaust' && k === 'exhaust_backfire' ? 'backfire' : 'tap', { gain: 0.6 }); render(); return; }
          const bt = e.target.closest('[data-burn]');
          if (bt) { custom.burnout = bt.getAttribute('aria-checked') !== 'true'; writeSave(save); sound.play(custom.burnout ? 'burnout' : 'tap', { gain: 0.5 }); render(); return; }
          const hb = e.target.closest('button[data-horn]');
          if (hb && !hb.disabled) { custom.horn = hb.dataset.horn; writeSave(save); sound.play(hornSound(custom.horn), { gain: 0.9 }); render(); return; }
          const ob = e.target.closest('button[data-o]');
          if (ob) { resetPreview(); ocat = ob.dataset.o; pick = custom[ocat] && custom[ocat].sel !== undefined ? custom[ocat].sel : null; render(); sound.play('tap', { gain: 0.4 }); return; }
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
                spend(save, price, `slot:${item}`); save.stats.coinsSpent = (save.stats.coinsSpent || 0) + price; slot.owned.push(item); slot.sel = item;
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
        const top = REWARDS[PASS.tiers - 1].flatMap((r) => (r.t === 'multi' ? r.list : [r])).find((r) => r.t === 'car');
        const topInfo = top && vehicleInfo(top.k);
        const card = (t, tr) => {
          const r = REWARDS[t - 1][tr === 'f' ? 0 : 1], got = st.claimed[tr].includes(t), reach = lv.lvl >= t, lockP = tr === 'p' && !prem;
          const cls = got ? 'got' : reach && !lockP ? 'can' : 'locked', rar = rarOf(r, t);
          const vis = rewardArt(r, artOpts);
          const runs = r.t === 'boost' ? `<small>${BOOSTS[r.k].runs} ${BOOSTS[r.k].runs === 1 ? 'Fahrt' : 'Fahrten'}</small>` : '';
          const isSoon = (x) => x.t === 'soon' && !PASS_PAINTS[x.k] && !/^(horn|ug|smoke|exhaust|plate)_/.test(x.k) && x.k !== 'start_burnout';   // fertig: Lacke, Hupen, Unterboden, Qualm, Auspuff, Burnout
          const soon = isSoon(r) || (r.t === 'multi' && r.list.some(isSoon));
          return `<button class="pcard r-${rar} ${tr === 'p' ? 'prem' : 'free'} ${cls}" data-t="${t}" data-tr="${tr}" data-rar="${rar}" ${cls === 'can' ? '' : 'aria-disabled="true"'} aria-label="Stufe ${t} ${tr === 'p' ? 'Premium' : 'Gratis'}: ${esc(labelOfR(r))}">
            ${vis}<span class="pl">${r.t === 'title' ? 'Titel' : r.t === 'cr' ? `${r.n.toLocaleString('de-DE')} Münzen` : esc(labelOfR(r))}</span>${runs}${soon && cls !== 'can' ? '<small>kommt mit Update</small>' : ''}
            ${cls === 'can' ? '<span class="pget">Abholen</span>' : ''}${got ? `<span class="pbadge ok">${svg('check', 14)}</span>` : ''}${cls === 'locked' && lockP ? `<span class="pbadge lk">${svg('lock', 14)}</span>` : ''}</button>`;
        };
        const cols = Array.from({ length: PASS.tiers }, (_, i) => i + 1).map((t) => `<div class="pcol${HIGHLIGHTS.includes(t) ? ' hl' : ''}${lv.lvl >= t ? ' reached' : ''}${lv.lvl + 1 === t ? ' cur' : ''}" data-col="${t}">
            <span class="pnode"><b>${t}</b></span>${card(t, 'f')}${card(t, 'p')}</div>`).join('');
        const nd = P.nextDaily(), nw = nextWeek();
        const mrow = (it, i, daily) => { const d = P.defOf(it.id), pct = Math.round(100 * Math.min(1, it.prog / d.goal)), big = d.agg === 'max' || d.goal >= 1000;
          const val = (v) => (big ? Math.floor(v).toLocaleString('de-DE') : String(Math.floor(v * 10) / 10).replace('.', ','));
          const anim = it.done && !doneSeen.has(it.id); if (it.done) doneSeen.add(it.id);
          return `<div class="pm${it.done ? ' done' : ''}${anim ? ' justdone' : ''}"><span class="pmi">${svg(it.done ? 'check' : MICON[d.m] || 'star', 20)}</span>
            <div class="pmb"><div class="pmt"><span>${esc(d.txt)}</span></div><div class="pbar"><i style="--k:${pct / 100}"></i></div>
            <div class="pms"><span>${it.done ? 'Erledigt' : `${val(Math.min(it.prog, d.goal))} / ${d.goal.toLocaleString('de-DE')}`}</span>${daily && !it.done && !m.swapped ? `<button class="dsmall" data-swap="${i}">Tauschen</button>` : ''}</div></div>
            <b class="pmx">+${d.xp}<small>XP</small></b></div>`; };
        const bonus = P.bonusOpen(save);
        const premCars = REWARDS.flatMap((x) => (x[1].t === 'multi' ? x[1].list : [x[1]])).filter((r) => r.t === 'car').map((r) => r.k);
        const premSoon = REWARDS.map((x) => x[1]).filter((r) => r.t === 'soon').map((r) => r.k.split('_')[0]);
        const cnt = (k) => premSoon.filter((x) => x === k).length;
        const pct = lv.into / lv.need, R = 40, C = 2 * Math.PI * R, ARC = C * 0.75;
        return `<div class="scroll pass${passIntro && !reduced() ? ' intro' : ''}">
          <div class="phero">
            <img class="phbg" src="assets/pass/season2.webp" alt="" decoding="async">
            <div class="phtxt"><p class="phk">Saison ${esc(si.id.replace(/\D/g, '') || '1')}</p><h2>Midnight<br>Run</h2>
              <span class="ptime">${svg('clock', 14)}noch ${dd} T ${hh} Std</span></div>
            ${top ? `<img class="phcar" src="${carImg(top.k)}" alt="${esc(topInfo.name)}" decoding="async">
            <div class="phprize"><span>Hauptpreis · Stufe ${PASS.tiers}</span><b>${esc(topInfo.name)}</b></div>` : ''}
            ${prem ? `<span class="phprem">${svg('star', 13)}Premium</span>` : ''}
          </div>
          <div class="plv">
            <div class="pemb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="et" cx="50" cy="50" r="${R}" stroke-dasharray="${ARC} ${C}" transform="rotate(135 50 50)"/>
              <circle class="ep" cx="50" cy="50" r="${R}" stroke-dasharray="${ARC * pct} ${C}" style="--d:${ARC * pct}" transform="rotate(135 50 50)"/>
              ${Array.from({ length: 9 }, (_, i) => { const a = (135 + i * 33.75) * Math.PI / 180; return `<line x1="${50 + Math.cos(a) * 46}" y1="${50 + Math.sin(a) * 46}" x2="${50 + Math.cos(a) * 49}" y2="${50 + Math.sin(a) * 49}"/>`; }).join('')}</svg>
              <b>${lv.lvl}</b><span>Stufe</span></div>
            <div class="plx"><div class="plxt"><b>${lv.lvl >= PASS.tiers ? 'Bonus-Fortschritt' : `Stufe ${lv.lvl + 1}`}</b><span>${lv.into.toLocaleString('de-DE')} / ${lv.need.toLocaleString('de-DE')} XP</span></div>
              <div class="pxbar"><i style="--k:${pct}"></i></div>
              <span class="plh">${lv.lvl >= PASS.tiers ? `Alle ${PASS.bonusEvery.toLocaleString('de-DE')} XP eine Bonus-Kiste mit ${PASS.bonusCr.toLocaleString('de-DE')} Münzen` : `Noch ${(lv.need - lv.into).toLocaleString('de-DE')} XP bis zur nächsten Belohnung`}</span></div>
          </div>
          ${shopUI.passButton()}
          <div class="ptrack" id="ptrack"><div class="prow-l"><span></span><span>Gratis</span><span>${svg('star', 12)}Premium</span></div>${cols}</div>
          ${bonus ? `<button class="pchest" id="pbonus"><span class="pci">${chestIcon()}</span><span><b>Bonus-Kiste${bonus > 1 ? `n ×${bonus}` : ''}</b><small>${(bonus * PASS.bonusCr).toLocaleString('de-DE')} Münzen warten auf dich</small></span><span class="pget">Öffnen</span></button>` : ''}
          ${prem || (IOS_APP && !shopUI.premiumPrice()) ? '' : `<div class="ppremium">
            <button class="pprembtn" id="pprem"><span><b>Premium freischalten</b><small>${shopUI.premiumPrice() ? `Für ${fmt(shopUI.premiumPrice())} Diamanten${IOS_APP ? '' : ' oder per Geschenkcode'}` : 'Per Geschenkcode'}</small></span>${svg('star', 22)}</button>
            <div class="pprev">${premCars.map((k) => `<img src="${carImg(k)}" alt="${esc(vehicleInfo(k).name)}" loading="lazy" decoding="async">`).join('')}</div>
            <p class="ppnote">${premCars.length} Autos · ${cnt('paint')} Lacke · ${cnt('horn')} Hupen · Banner, Rahmen, Titel und mehr</p>
          </div>`}
          <h3 class="th">Missionen</h3>
          <div class="ptabs" role="tablist"><button class="on" data-pt="d">Täglich<small>${fmtLeft(nd)}</small></button><button data-pt="w">Wöchentlich<small>${fmtLeft(nw)}</small></button></div>
          <div class="pml" data-pl="d">${m.daily.map((it, i) => mrow(it, i, true)).join('')}</div>
          <div class="pml" data-pl="w" hidden>${m.weekly.map((it, i) => mrow(it, i, false)).join('')}</div>
          <h3 class="th">Boosts</h3>
          <div class="pboosts">${Object.entries(BOOSTS).map(([k, b]) => `<div class="pb${st.active[k] > 0 ? ' act' : ''}"><span class="pbi">${svg('flame', 20)}<i>×${st.boosts[k] || 0}</i></span><div><b>${b.name}</b><p>${b.desc}${b.unfair ? ' · zählt nicht für die Bestenliste' : ''}</p>${st.active[k] > 0 ? `<span class="pact">Aktiv · noch ${st.active[k]} ${st.active[k] === 1 ? 'Fahrt' : 'Fahrten'}</span>` : ''}</div><button class="dsmall go" data-boost="${k}" ${st.boosts[k] > 0 ? '' : 'disabled'}>Aktivieren</button></div>`).join('')}</div>
          <h3 class="th">Titel</h3>
          <div class="ptitles">${st.titles.length ? st.titles.map((k) => `<button class="ptitle${save.cosmetics?.title === k ? ' on' : ''}" data-title="${k}">${svg('badge', 16)}${esc(TITLES[k])}</button>`).join('') + (save.cosmetics?.title ? '<button class="ptitle off" data-title="">Kein Titel</button>' : '') : `<p class="pnote">Titel gibt es im Pass auf den Stufen ${REWARDS.map((x, i) => (x.some((r) => r.t === 'title' || (r.t === 'multi' && r.list.some((y) => y.t === 'title'))) ? i + 1 : 0)).filter(Boolean).join(', ')}.</p>`}</div>
        </div>`;
      },
      bind(body) {
        shopUI.bindPass(body);
        const tr = body.querySelector('#ptrack');
        const intro = passIntro; passIntro = false;
        const cur = tr.querySelector('.pcol.cur') || tr.querySelector(`.pcol[data-col="${PASS.tiers}"]`);
        const target = () => Math.max(0, cur.offsetLeft - tr.clientWidth / 2 + cur.clientWidth / 2);
        if (cur) {
          if (intro && !reduced()) setTimeout(() => tr.isConnected && tr.scrollTo({ left: target(), behavior: 'smooth' }), 380);
          else if (passScroll == null) tr.scrollLeft = target();
        }
        if (passScroll != null) { tr.scrollLeft = passScroll; passScroll = null; }
        // Schimmer und Pulsieren nur für sichtbare Spalten
        if ('IntersectionObserver' in window) {
          const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('vis', e.isIntersecting)), { root: tr, rootMargin: '0px 40px' });
          tr.querySelectorAll('.pcol').forEach((c) => io.observe(c));
        }
        ensureDefs();
        // Kennzeichen-Rahmen: echte Mini-Vorschau mit dem Kennzeichen-Renderer
        const demo = { iso: 'DE', f: { code: 'B', letters: 'HO', number: '2026' }, rear: 'std', front: 'std' };
        body.querySelectorAll('canvas[data-plate]').forEach((c) => drawPlate(c, { ...demo, frame: c.dataset.plate }));
        const re = () => { passScroll = tr.scrollLeft; open('pass'); refreshPass(); };
        // Detailansicht (nicht abholbare Karten): großes Bild, Seltenheit, Wirkung; Hupen spielen ab
        const hornOf = (r) => (r.t === 'soon' && /^horn_/.test(r.k) ? r.k : r.t === 'multi' ? (r.list.find((x) => x.t === 'soon' && /^horn_/.test(x.k)) || {}).k : null);
        const detail = (t, track) => {
          const st = P.passOf(save), lv = P.levelOf(st.xp);
          const r = REWARDS[t - 1][track === 'f' ? 0 : 1], rar = rarOf(r, t), got = st.claimed[track].includes(t);
          const hk = hornOf(r);
          if (hk) sound.play(hornSound(hk), { gain: 0.9 });
          const state = got ? 'Abgeholt' : track === 'p' && !P.isPremium(save) ? `Premium · ab Stufe ${t}` : lv.lvl >= t ? 'Bereit zum Abholen' : `Ab Stufe ${t}`;
          modal(`<div class="pdetail r-${rar}" style="--rc:${RC[rar]}"><div class="pdart vis">${rewardArt(r, artOpts)}</div>
            <p class="pdrar">${RN[rar]} · Stufe ${t} · ${track === 'p' ? 'Premium' : 'Gratis'}</p><h3>${esc(labelOfR(r))}</h3><p class="note">${esc(rewardInfo(r))}</p>
            <p class="pdstate">${state}</p>${hk ? '<button class="carbtn wide" data-hplay>Nochmal anhören</button>' : ''}<button class="carbtn go wide" data-close>Schließen</button></div>`, (m) => {
            m.querySelectorAll('canvas[data-plate]').forEach((c) => drawPlate(c, { ...demo, frame: c.dataset.plate }));
            const hp = m.querySelector('[data-hplay]');
            if (hp) hp.addEventListener('click', () => sound.play(hornSound(hk), { gain: 0.9 }));
          });
        };
        tr.addEventListener('click', (e) => {
          const c = e.target.closest('.pcard');
          if (!c || c.classList.contains('can')) return;
          sound.play('tap', { gain: 0.35 });
          detail(+c.dataset.t, c.dataset.tr);
        });
        let busy = false;
        tr.addEventListener('click', async (e) => {
          const c = e.target.closest('.pcard.can');
          if (!c || busy) return;
          busy = true;
          const c0 = save.coins, t = +c.dataset.t, track = c.dataset.tr, rar = c.dataset.rar;
          const r = P.claim(save, t, track);
          if (!r) { busy = false; return; }
          writeSave(save); pushProfile(save).catch(() => {});
          const b = c.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
          c.classList.add('claiming');
          sound.play('coins', { gain: 0.6 });
          burst(x, y, RC[rar], rar === 'leg' ? 20 : 14);
          flyUp(x, b.top + 10, shortOfR(r), RC[rar]);
          countUp($('#scoins'), c0, save.coins);
          await new Promise((ok) => setTimeout(ok, reduced() ? 200 : 620));
          const carK = carOfR(r);
          if (carK || rar === 'leg') {
            sound.play('win', { gain: 0.7 });
            const vi = carK && vehicleInfo(carK);
            const res = await reveal({ img: carK && carImg(carK), brand: vi ? esc(vi.brandName) : '', name: esc(vi ? vi.model : labelOfR(r)), sub: carK ? `Stufe ${t} · jetzt in deiner Garage` : `Stufe ${t}`,
              rarity: RN[rar], color: RC[rar], icon: svg(iconOfR(r), 64), garage: !!carK });
            if (res === 'garage') { busy = false; showGarage(carK); return; }
          }
          busy = false;
          re();
        });
        body.querySelector('#pbonus')?.addEventListener('click', (e) => {
          const c0 = save.coins, got = P.claimBonus(save);
          if (!got) return;
          writeSave(save); sound.play('coins');
          const b = e.currentTarget.getBoundingClientRect();
          burst(b.left + b.width / 2, b.top + b.height / 2, RC.leg, 18); flyUp(b.left + b.width / 2, b.top, `+${got.toLocaleString('de-DE')} Münzen`, RC.leg);
          countUp($('#scoins'), c0, save.coins);
          setTimeout(re, reduced() ? 150 : 650);
        });
        body.querySelector('#pprem')?.addEventListener('click', () => { if (P.isPremium(save)) return; if (shopUI.premiumPrice()) shopUI.premiumOpen(); else if (!IOS_APP) redeemDialog('Premium gibt es aktuell per Geschenkcode.'); });
        body.querySelectorAll('[data-pt]').forEach((b) => b.addEventListener('click', () => {
          body.querySelectorAll('[data-pt]').forEach((x) => x.classList.toggle('on', x === b));
          body.querySelectorAll('[data-pl]').forEach((x) => { x.hidden = x.dataset.pl !== b.dataset.pt; });
        }));
        body.querySelectorAll('[data-swap]').forEach((b) => b.addEventListener('click', () => { if (P.swapDaily(save, +b.dataset.swap)) { writeSave(save); re(); } }));
        body.querySelectorAll('[data-boost]').forEach((b) => b.addEventListener('click', () => { if (P.activateBoost(save, b.dataset.boost)) { writeSave(save); sound.play('nitro', { gain: 0.35 }); re(); } }));
        body.querySelectorAll('[data-title]').forEach((b) => b.addEventListener('click', () => { save.cosmetics.title = b.dataset.title || null; writeSave(save); pushProfile(save).catch(() => {}); renderChip(); re(); }));
      },
    },
    showroom: {
      title: 'Showroom',
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="shtop" id="shtop"></div>
          <div class="shtools" id="shtools" hidden></div>
          <div class="carpanel shpanel" id="shpanel"><div class="shload"><i></i><span>Showroom lädt …</span></div></div>`;
      },
      bind(body) {
        const driver = showTarget, my = ++showReq;
        const top = body.querySelector('#shtop'), tools = body.querySelector('#shtools'), panel = body.querySelector('#shpanel');
        const st = body.querySelector('#carstage');
        garage.setShowroom(true);
        garage.empty();
        garage.angle = -2.5; garage.hold = true; garage.zoom = 1; garage.elev = 14; garage.frame();
        stageInput(st);
        // automatische Präsentation nach einigen Sekunden ohne Eingabe; jede Berührung hält sie an
        let idle = null;
        const wake = () => { garage.hold = true; clearTimeout(idle); idle = setTimeout(() => { if (openName === 'showroom') garage.hold = false; }, 5000); };
        st.addEventListener('pointerdown', wake);
        st.addEventListener('wheel', wake, { passive: true });
        showLeave = () => clearTimeout(idle);
        let lastTap = 0;
        const reset = () => { garage.angle = -2.5; garage.spin = 0; garage.zoom = 1; garage.elev = 14; garage.frame(); wake(); };
        st.addEventListener('pointerup', (e) => { const n = performance.now(); if (n - lastTap < 320) reset(); lastTap = n; });
        wake();
        fit3d(body);
        const fail = (msg) => { if (my !== showReq) return; panel.innerHTML = `<div class="shmsg">${svg('car', 40)}<p>${msg}</p></div>`; fit3d(body); };
        const modClick = (e) => {   // Melden/Blockieren (Elemente werden bei jedem Öffnen neu angelegt)
          const rp = e.target.closest('[data-report]'), bl = e.target.closest('[data-block]');
          if (rp) reportDialog(rp.dataset.report, rp.dataset.nm);
          if (bl) { const on = toggleBlock(bl.dataset.block, bl.dataset.nm); bl.textContent = on ? 'Blockierung aufheben' : 'Blockieren'; sound.play('tap', { gain: 0.4 }); }
        };
        top.addEventListener('click', modClick); panel.addEventListener('click', modClick);
        if (!navigator.onLine) { fail('Zum Betrachten anderer Fahrerprofile benötigst du eine Internetverbindung.'); return; }
        publicProfile(save, driver).then((r) => {
          if (my !== showReq || openName !== 'showroom') return;
          if (!r || r.error === 'missing') return fail('Kein öffentliches Fahrerprofil gefunden.');
          if (r.error === 'private') return fail('Dieses Fahrerprofil ist privat.');
          const sh = r.showroom, stats = r.stats || {}, cos = safeCos(stats.cos);
          const plateShown = sh && sh.plate && typeof sh.plate === 'object' ? sh.plate : null;
          const idHtml = `<div class="shid bn-${cos.b}">${framed(avatar(r.name, r.avatar, 'md'), cos.f, 'frmd')}
              <div class="shname"><b>${esc(r.name)}</b><small>#${esc(r.driver)}${plateShown && flagOf(plateShown.iso) ? ` · ${flagOf(plateShown.iso)}` : ''}</small>
              ${r.rank ? `<small>Platz ${fmt(r.rank)}</small>` : ''}</div>
              <span class="shtotal" title="Likes für alle Fahrzeuge">${svg('heart', 15)}${fmt(r.likes_total || 0)}</span>
              ${r.me ? '' : `<span class="shmod"><button class="shmb" data-report="${esc(r.driver)}" data-nm="${esc(r.name)}">Melden</button><button class="shmb" data-block="${esc(r.driver)}" data-nm="${esc(r.name)}">${blockedSet().has(String(r.driver)) ? 'Blockierung aufheben' : 'Blockieren'}</button></span>`}</div>`;
          top.innerHTML = idHtml;   // nur solange kein Auto steht (Meldungen); mit Auto wandert der Fahrer unten ins Feld
          if (!sh) return fail(r.me ? 'Du hast noch kein Fahrzeug ausgestellt. Tippe in der Garage auf „Im Showroom ausstellen“.' : 'Dieser Spieler hat noch kein Fahrzeug ausgestellt.');
          if (sh.hidden) return fail('Dieser Showroom ist nicht öffentlich.');
          const idx = CARS.findIndex((c) => c.key === sh.car);
          if (idx < 0 || !CARS[idx].model) return fail('Dieses Fahrzeug ist in deiner aktuellen Spielversion noch nicht verfügbar.');
          const cfg = sh.config && typeof sh.config === 'object' ? sh.config : {};
          const tune = cfg.tune && typeof cfg.tune === 'object' ? cfg.tune : {};
          try {
            garage.show(idx, 1, cleanSel(cfg.sel), PLATE_FRAMES[cfg.frame] ? { ...(plateShown || NEUTRAL_PLATE), frame: cfg.frame } : (plateShown || NEUTRAL_PLATE), true);
            garage.lower(steerOf(null, Math.min(3, Math.max(0, tune.federung | 0)), 0).lower);
          } catch (e) {
            console.warn('Showroom: Konfiguration fehlerhaft, Serienzustand gezeigt', e);
            try { garage.show(idx, 1, null, NEUTRAL_PLATE, true); } catch { return fail('Das Fahrzeug konnte nicht geladen werden.'); }
          }
          const vi = vehicleInfo(sh.car), base = CARS[idx], tc = tunedCar(base, null, Math.min(3, Math.max(0, tune.motor | 0)));
          const lv = (k) => Math.min(3, Math.max(0, tune[k] | 0));
          const cmp = (name, a, b, better) => `<div class="shst"><span>${name}</span><b>${a}${b !== a ? ` <i class="${better ? 'up' : ''}">→ ${b}</i>` : ''}</b></div>`;
          const ug = cfg.sel && cfg.sel.ug && cfg.sel.ug.on;
          let liked = !!sh.liked, likes = sh.likes | 0, pending = false;
          panel.innerHTML = `<div class="shcar">${logoImg(vi.logo, 'blogo', 40)}<div class="shcn"><span>${esc(vi.brandName)}</span><b>${esc(vi.model)}</b></div>
              <button class="shlike${liked ? ' on' : ''}" id="shlike" ${r.me ? 'disabled title="Eigene Fahrzeuge kannst du nicht liken"' : ''} aria-pressed="${liked}" aria-label="Gefällt mir">${svg('heart', 22)}<span>${fmt(likes)}</span></button></div>
            <p class="sherr" id="sherr" hidden></p>
            <div class="shsec open"><button class="shsum" aria-expanded="true">Fahrzeugdaten</button><div class="shin"><div class="shinner">
              ${cmp('Leistung', `${base.ps} PS`, `${base.ps} PS`)}
              ${cmp('Höchstgeschwindigkeit', `${base.vmax} km/h`, `${tc.vmax} km/h`, true)}
              ${cmp('0–100 km/h', `${String(base.t100).replace('.', ',')} s`, `${String(tc.t100).replace('.', ',')} s`, true)}
              ${r.stats_hidden && !r.me ? '' : `<div class="shst"><span>Mit diesem Auto gefahren</span><b>${String(cfg.km || 0).replace('.', ',')} km</b></div>`}
            </div></div></div>
            <div class="shsec"><button class="shsum" aria-expanded="false">Tuning</button><div class="shin"><div class="shinner">
              ${TUNE_AREAS.map((a) => `<div class="shst"><span>${esc(a.name)}</span><b>${lv(a.key) ? `Stufe ${ROMAN[lv(a.key)] || lv(a.key)}` : 'Serie'}</b></div>`).join('')}
            </div></div></div>
            ${r.stats_hidden && !r.me ? '' : `<div class="shsec"><button class="shsum" aria-expanded="false">Fahrerstatistik</button><div class="shin"><div class="shinner">
              <div class="shst"><span>Highscore</span><b>${fmt(r.best || 0)}</b></div>
              <div class="shst"><span>Höchstgeschwindigkeit</span><b>${fmt(stats.topSpeed || 0)} km/h</b></div>
              <div class="shst"><span>Gefahrene Kilometer</span><b>${String(stats.km || 0).replace('.', ',')} km</b></div>
              <div class="shst"><span>Fahrten</span><b>${fmt(stats.runs || 0)}</b></div>
              <div class="shst"><span>Fahrzeuge</span><b>${fmt(stats.cars || 0)} / ${CARS.filter((c) => c.model).length}</b></div>
              ${stats.fav ? `<div class="shst"><span>Meistgefahren</span><b>${esc(carName(stats.fav))}</b></div>` : ''}
              ${Number.isFinite(stats.missions) ? `<div class="shst"><span>Abgeschlossene Missionen</span><b>${fmt(stats.missions)}</b></div>` : ''}
              <div class="shst"><span>Erhaltene Likes</span><b>${fmt(r.likes_total || 0)}</b></div>
            </div></div></div>`}`;
          top.innerHTML = '';
          panel.insertAdjacentHTML('afterbegin', idHtml);
          // Vorschau-Leiste (nur vorübergehend, ändert nichts am Fahrzeug des Besitzers)
          tools.hidden = false;
          tools.innerHTML = [['light', 'light', 'Licht: Tag/Nacht mit Scheinwerfern'], ...(ug ? [['ug', 'smoke', 'Unterboden']] : []), ['engine', 'key', 'Motor starten'], ['horn', 'horn', 'Hupe'], ['boost', 'flame', 'Boost'], ['cam', 'swap', 'Kamera zurücksetzen']]
            .map(([k, ic, n]) => `<button data-tool="${k}" aria-label="${n}" title="${n}">${svg(ic, 20)}</button>`).join('');
          let night = false, ugOn = true, boostT = null;
          tools.addEventListener('click', (e) => {
            const b = e.target.closest('[data-tool]');
            if (!b) return;
            const k = b.dataset.tool;
            wake();
            // Licht: Nacht mit eingeschalteten Scheinwerfern; nochmal tippen = Tag
            const setNight = (on) => { night = on; garage.setNight(on); garage.headlights(on); tools.querySelector('[data-tool="light"]').classList.toggle('on', on); };
            if (k === 'light') setNight(!night);
            else if (k === 'ug') { ugOn = !ugOn; garage.previewGlow({ ...cfg.sel.ug, on: ugOn }); if (ugOn && !night) setNight(true); b.classList.toggle('on', !ugOn); }
            else if (k === 'cam') reset();
            else if (k === 'horn') sound.play(hornSound(cfg.sel && cfg.sel.horn), { gain: 0.9 });
            else if (k === 'boost') { clearTimeout(boostT); garage.boostPreview(true); sound.play('nitro', { gain: 0.5 }); boostT = setTimeout(() => garage.boostPreview(false), 2600); }
            else if (k === 'engine') {
              sound.engineShot(sh.car, { rate: 0.55, gain: 0.6 });
              sound.engineShot(sh.car, { rate: 1.25, gain: 0.75, delay: 0.7 });
              const car = garage.car, t0 = performance.now();
              const shake = (now) => { if (!car || garage.car !== car) return; const k2 = (now - t0) / 1000; car.body.rotation.z = k2 < 1.3 ? Math.sin(k2 * 60) * 0.006 * (1 - k2 / 1.3) : 0; if (k2 < 1.3) requestAnimationFrame(shake); };
              requestAnimationFrame(shake);
            }
          });
          // Bereiche: immer nur einer offen; Öffnen und Schließen laufen gleichzeitig weich (Höhe über grid-template-rows)
          panel.querySelectorAll('.shsum').forEach((b) => b.addEventListener('click', () => {
            const sec = b.parentElement, open = !sec.classList.contains('open');
            panel.querySelectorAll('.shsec').forEach((o) => { const on = o === sec && open; o.classList.toggle('open', on); o.querySelector('.shsum').setAttribute('aria-expanded', String(on)); });
            sound.play('tap', { gain: 0.3 });
            if (open) setTimeout(() => { if (sec.isConnected && sec.offsetTop + sec.offsetHeight > panel.scrollTop + panel.clientHeight) panel.scrollTo({ top: sec.offsetTop - 8, behavior: reduced() ? 'auto' : 'smooth' }); }, 330);
          }));
          const lb = panel.querySelector('#shlike'), err = panel.querySelector('#sherr');
          lb.addEventListener('click', async () => {
            if (pending || r.me) return;
            if (!save.profile.name || !save.profile.token) { err.hidden = false; err.textContent = 'Leg zuerst ein Fahrerprofil an, um Likes zu vergeben.'; return; }
            pending = true; err.hidden = true;
            const want = !liked;
            liked = want; likes = Math.max(0, likes + (want ? 1 : -1));
            const paint = () => { lb.classList.toggle('on', liked); lb.setAttribute('aria-pressed', String(liked)); lb.querySelector('span').textContent = fmt(likes); };
            paint();
            if (want) { lb.classList.remove('pop'); void lb.offsetWidth; lb.classList.add('pop'); sound.play('tap', { gain: 0.5 }); if (save.settings.vibration && navigator.vibrate) navigator.vibrate(12); }
            try { const n = await likeCar(save, r.driver, want); if (Number.isInteger(n)) { likes = Math.max(0, n); paint(); } }
            catch { liked = !want; likes = Math.max(0, likes + (want ? -1 : 1)); paint(); err.hidden = false; err.textContent = 'Dein Like konnte nicht gespeichert werden. Versuche es erneut.'; }
            pending = false;
          });
          fit3d(body);
        }).catch(() => fail(navigator.onLine ? 'Das Fahrzeug konnte nicht geladen werden.' : 'Zum Betrachten anderer Fahrerprofile benötigst du eine Internetverbindung.'));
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
            <p class="note">Jede Aufgabe zahlt einmal pro Tag bzw. Woche Münzen. Fortschritt zählt am Ende jeder Runde, in beiden Spielmodi.</p>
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
            <div class="seg lbseg" role="tablist"><button data-t="week">Woche</button><button data-t="all">Allzeit</button><button data-t="show">Showroom</button><button data-t="mine">Meine</button></div>
            <div class="lbsub" id="lbsub" hidden><div class="seg"><button data-s="week">Diese Woche</button><button data-s="all">Gesamt</button></div></div>
            <form class="lbfind" id="lbfind"><input type="search" inputmode="search" maxlength="20" placeholder="Fahrer suchen: #12345678 oder Name" aria-label="Fahrer suchen"><button type="submit" aria-label="Suchen">${svg('search', 18)}</button></form>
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
          body.querySelector('#lbsub').hidden = t !== 'show';
          if (t === 'show') {
            lb.innerHTML = '<li class="empty">Lädt …</li>';
            try {
              const list = (await showroomBoard(lbShow)).filter(notBlocked);
              if (id !== req) return;
              lb.innerHTML = list.length ? list.map((r, i) => `<li class="lbbn shrow bn-${safeCos(r.cos).b} ${i < 3 ? `top${i + 1}` : ''} ${r.driver === save.profile.driverId ? 'me' : ''}" data-p="${esc(r.driver)}">
                  <span class="rk">${i + 1}</span>${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<span class="rname">${esc(r.name)}<small>${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}${esc(carName(r.car))}</small></span>
                  <img class="shthumb" src="assets/cars/${esc(r.car)}.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()"><span class="shlikes">${svg('heart', 15)}${fmt(r.likes)}</span></li>`).join('')
                : `<li class="empty">${lbShow === 'week' ? 'Diese Woche hat noch niemand Likes bekommen.' : 'Noch keine ausgestellten Fahrzeuge.'}</li>`;
            } catch { if (id === req) lb.innerHTML = '<li class="empty">Showroom-Liste gerade nicht erreichbar (offline?)</li>'; }
            return;
          }
          if (t === 'mine') {
            lb.innerHTML = save.runs.length
              ? save.runs.map((r, i) => `<li><span class="rk">${i + 1}</span><span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km).replace('.', ',')} km</span></li>`).join('')
              : '<li class="empty">Noch keine Runde gefahren</li>';
            return;
          }
          lb.innerHTML = '<li class="empty">Lädt …</li>';
          try {
            const list = (await board(t)).filter(notBlocked);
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
        const sub = body.querySelector('#lbsub .seg');
        const markSub = () => sub.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.s === lbShow)));
        markSub();
        sub.addEventListener('click', (e) => { const b = e.target.closest('button[data-s]'); if (b) { lbShow = b.dataset.s; markSub(); show('show'); } });
        // Suche: erst beim Absenden (keine Anfrage je Tastendruck)
        body.querySelector('#lbfind').addEventListener('submit', async (e) => {
          e.preventDefault();
          const q = e.target.querySelector('input').value.trim();
          if (q.replace(/[^0-9a-zäöüß]/gi, '').length < 2) return;
          const id = ++req;
          lb.innerHTML = '<li class="empty">Sucht …</li>';
          try {
            const list = (await findDrivers(q)).filter(notBlocked);
            if (id !== req) return;
            lb.innerHTML = list.length ? list.map((r) => `<li class="lbbn bn-${safeCos(r.cos).b}" data-p="${esc(r.driver)}">${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}
                <span class="rname">${esc(r.name)}<small>#${esc(r.driver)}</small></span><span class="rv">${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}</span></li>`).join('')
              : '<li class="empty">Kein öffentliches Fahrerprofil gefunden.</li>';
          } catch { if (id === req) lb.innerHTML = '<li class="empty">Zum Suchen anderer Fahrerprofile benötigst du eine Internetverbindung.</li>'; }
        });
        lb.addEventListener('click', async (e) => {
          const li = e.target.closest('li[data-p]');
          if (!li) return;
          if (/^[1-9][0-9]{7}$/.test(li.dataset.p)) { sound.play('tap', { gain: 0.4 }); openShowroom(li.dataset.p); return; }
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
            ${Object.keys(PLATE_FRAMES).some((k) => (save.pass && (save.pass.soon || []).includes(k))) ? `<h3 class="th">Kennzeichen-Rahmen</h3>
            <div class="hornlist pframes">${[['', 'Ohne Rahmen'], ...Object.entries(PLATE_FRAMES).map(([k, f]) => [k, f.name])].map(([k, n]) => { const ok = !k || (save.pass.soon || []).includes(k);
              return `<button class="hornbtn${(save.plateFrame || '') === k ? ' on' : ''}" data-pframe="${k}" ${ok ? '' : 'disabled'}>${svg(ok ? 'plate' : 'lock', 18)}<span>${n}</span>${ok ? '' : '<small>Battle Pass</small>'}</button>`; }).join('')}</div>` : ''}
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
            <h3 class="th">Münzen</h3>
            ${row('Insgesamt verdient', crTxt(st.coinsEarned || 0))}${row('Insgesamt ausgegeben', crTxt(st.coinsSpent || 0), since)}
            ${row('Aktuelles Guthaben', crTxt(save.coins))}
            <button class="carbtn wide alt" id="psettings">${svg('settings', 18)}Einstellungen</button>
          </div>`;
      },
      bind(body) {
        fillCard(body, plateOf(save));
        body.querySelector('#pplatebtn').addEventListener('click', () => { plateFrom = 'profil'; open('plate'); });
        body.querySelectorAll('[data-pframe]').forEach((b) => b.addEventListener('click', () => {
          if (b.disabled) return;
          save.plateFrame = b.dataset.pframe || null;
          writeSave(save); onCar(); sound.play('tap', { gain: 0.5 }); open('profil');
        }));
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
        const ac = accState();
        return `<div class="scroll">${acc.visible() ? `<button class="set row giftrow accrow" id="setacc">${svg('profile', 22)}<span>${ac.label}<small>${ac.sub}</small></span><i aria-hidden="true">▸</i></button>` : ''}<button class="set row giftrow" id="setblocked">${svg('lock', 22)}<span>Blockierte Spieler<small>${(save.blocked || []).length} blockiert</small></span><i aria-hidden="true">▸</i></button>${IOS_APP ? '' : `<button class="set row giftrow" id="setgift">${svg('gift', 22)}<span>Code einlösen</span><i aria-hidden="true">▸</i></button>`}
          <div id="tutrows"><button class="set row giftrow" id="settutdrive">${svg('right', 22)}<span>Fahrt-Tutorial wiederholen</span><i aria-hidden="true">▸</i></button>
          <button class="set row giftrow" id="settuttour">${svg('right', 22)}<span>Menü-Tour wiederholen</span><i aria-hidden="true">▸</i></button></div>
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
          <h3 class="th">Privatsphäre</h3>
          ${[['profile', 'Öffentliches Profil'], ['showroom', 'Showroom sichtbar'], ['plate', 'Kennzeichen anzeigen'], ['stats', 'Fahrzeugstatistiken anzeigen']].map(([k, n]) => `<div class="set row">
            <span>${n}</span><button class="toggle" role="switch" data-priv="${k}" aria-checked="${showroomOf(save).priv[k]}"><i></i></button></div>`).join('')}
          <p class="pnote setnote">Dein Kennzeichen wird nur übertragen, wenn „Kennzeichen anzeigen“ an ist. Sonst sehen andere ein neutrales Schild.</p>
          </div>`;
      },
      bind(body) {
        body.querySelector('#setacc')?.addEventListener('click', () => accountDialog());
        body.querySelector('#setgift')?.addEventListener('click', () => redeemDialog());
        body.querySelector('#setblocked')?.addEventListener('click', () => blockedDialog());
        body.querySelector('#settutdrive').addEventListener('click', () => onTutorial && onTutorial('drive'));
        body.querySelector('#settuttour').addEventListener('click', () => onTutorial && onTutorial('tour'));
        body.querySelectorAll('[data-priv]').forEach((b) => b.addEventListener('click', () => {
          const on = b.getAttribute('aria-checked') !== 'true';
          b.setAttribute('aria-checked', String(on));
          setPrivacy(save, b.dataset.priv, on);
          sound.play('tap', { gain: 0.4 });
        }));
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
    if (openName === 'showroom' && name !== 'showroom') leaveShowroom();
    if (openName === 'tuning' || openName === 'garage') syncShowroom(save);
    const s = screens[name];
    openName = name;
    garage.nitroPreview(false);
    if (name !== 'plate') plateCar = null;
    screen.className = `open s-${name}${name === 'garage' || name === 'tuning' || name === 'showroom' ? ' view3d' : ''}`;
    // Kontostände im Kopf: eigene Zeile unter dem Titel; im Diamanten-Shop zeigt die Guthabenleiste sie (keine doppelte Anzeige)
    const wallet = name === 'garage' || name === 'tuning' || name === 'pass';
    screen.querySelector('.hc').hidden = !wallet;
    screen.querySelector('.hd').hidden = !wallet;
    screen.querySelector('.pd-values').hidden = !wallet;
    shopUI.paintChips();
    stage.classList.add('menu');
    $('#screentitle').textContent = s.title;
    $('#scoins').textContent = fmt(save.coins);
    const body = $('#screenbody');
    body.innerHTML = s.body();
    onOpen(name);
    if (s.bind) s.bind(body);
    const tab = name === 'plate' ? (plateCar ? 'garage' : 'profil') : name === 'settings' ? 'profil' : name === 'tuning' ? 'garage' : name === 'showroom' ? 'liste' : name;
    bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sheet === tab));
  }
  function close() {
    runLeave();
    if (!openName) return;
    if (openName === 'showroom') leaveShowroom();
    if (openName === 'tuning' || openName === 'garage') syncShowroom(save);
    openName = null;
    screen.className = '';
    stage.classList.remove('menu');
    $('#screenbody').innerHTML = '';
    bar.querySelectorAll('button').forEach((b) => b.classList.remove('on'));
    onClose();
  }
  bar.addEventListener('click', (e) => {
    if (e.target.closest('button[data-rv]')) { sound.play('tap', { gain: 0.35 }); if (onRivals) onRivals(); return; }
    const b = e.target.closest('button[data-sheet]');
    if (!b) return;
    if (b.dataset.sheet === 'pass') passIntro = true;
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
          <div class="rcoins"><span id="rcoins">+0</span><span class="cru">Münzen</span></div>
          <div class="rdist" id="rdist">0,0 km</div>
        </div>
        <button type="button" class="radbtn" id="radbtn" hidden>${svg('play', 20)}<span>Münzen verdoppeln</span><small>Video</small></button>
      </div>
      <div class="rhint">Tippen zum Weiterfahren</div>
    </div>`);
  stage.appendChild(card);
  let cardShownAt = 0, countAnim = 0, onContinue = null;

  // Werbung: „Münzen verdoppeln“ (belohntes Video); adDouble() → Promise<true|false>
  const adBtn = card.querySelector('#radbtn');
  let adDoubleFn = null, adCoins = 0;
  adBtn.addEventListener('click', async (e) => {
    e.stopPropagation();                         // nicht die Karte schließen
    if (!adDoubleFn || adBtn.disabled) return;
    const f = adDoubleFn;
    adBtn.disabled = true;
    adBtn.querySelector('span').textContent = 'Video läuft …';
    const ok = await f().catch(() => false);
    if (ok) {
      adDoubleFn = null;
      $('#rcoins').textContent = `+${fmt(adCoins * 2)}`;
      adBtn.classList.add('done');
      adBtn.innerHTML = `${svg('check', 20)}<span>Münzen verdoppelt</span><small>+${fmt(adCoins)}</small>`;
      sound.play('coins');
    } else {
      adBtn.disabled = false;
      adBtn.querySelector('span').textContent = 'Kein Video – nochmal versuchen';
    }
  });

  function showResult({ title, score, meters, stats, earned, distPts, coins, credits = [], record, best, chase, missionsDone = [], bestKm = null, labels = null, adDouble = null, rated = null }, cont) {
    adDoubleFn = adDouble && coins > 0 ? adDouble : null;
    adCoins = coins;
    adBtn.hidden = !adDoubleFn;
    adBtn.disabled = false;
    adBtn.classList.remove('done');
    adBtn.innerHTML = `${svg('play', 20)}<span>Münzen verdoppeln</span><small>Video</small>`;
    $('#rmis').innerHTML = missionsDone.map((t) => `<li>${svg('tasks', 16)}<span>Aufgabe erfüllt: ${esc(t)}</span></li>`).join('');
    onContinue = cont;
    $('#rtitle').textContent = title;
    $('#rtitle').classList.toggle('police', chase);
    $('#rrec').innerHTML = (record ? '<span class="new">Neuer Rekord</span>' : `Rekord ${fmt(best)}`)
      + (bestKm !== null ? ` · ${bestKm.toFixed(1).replace('.', ',')} km` : '');
    // Streckenherz genutzt: Wertung (Bestwerte, Bestenliste) nur bis zur Rettung
    if (rated) $('#rrec').innerHTML += `<span class="rated">Gewertet bis zur Rettung: ${fmt(Math.round(rated.score))} Punkte · ${(rated.meters / 1000).toFixed(1).replace('.', ',')} km</span>`;
    const rows = Object.keys(earned)
      .filter((k) => k !== 'meister' || earned[k] > 0)
      .sort((a, b) => earned[b] - earned[a])
      .map((k) => [(labels && labels[k]) || ACTIONS[k].label, stats[k], earned[k]]);
    const shown = rows.slice(0, 4);
    const rest = rows.slice(4).reduce((a, r) => a + r[2], 0);
    let html = shown.map(([l, n, p], i) => `<li style="--i:${i}"><span class="ln">${l}${n > 1 ? ` <em>×${n}</em>` : ''}</span><span class="lp">${fmt(p)}</span></li>`).join('');
    if (rest > 0) html += `<li style="--i:${shown.length}"><span class="ln">Weitere Aktionen</span><span class="lp">${fmt(rest)}</span></li>`;
    html += `<li style="--i:${shown.length + (rest > 0 ? 1 : 0)}"><span class="ln">Strecke</span><span class="lp">${fmt(distPts)}</span></li>`;
    // Münzen getrennt von den Punkten: woraus sich die Auszahlung zusammensetzt
    if (credits.length) {
      const k0 = shown.length + 2;
      const crShown = credits.slice(0, 5), crRest = credits.slice(5).reduce((a, r) => a + r.cr, 0);
      html += `<li class="crh" style="--i:${k0}"><span class="ln">Münzen</span><span class="lp">${crTxt(coins)}</span></li>`;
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
    // Wunschauto: verbleibende Strecke und fehlende Münzen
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
  return { accountBoot, accountDialog, onboard, renderChip, showGarage, showIdle, refresh, refreshPass, passLevelUp, openShowroom, showResult, hideResult, close, showDaily, open, get screen() { return openName; }, get sheetOpen() { return !!openName; }, get resultOpen() { return card.classList.contains('show'); } };
}
