// Menü im Leerlauf (Leiste unten, Vollbild-Seiten) und Ergebnis-Karte nach der Runde.
import { createCrashView } from './crashview.js?v=20261226051401';
import { freeToday, countAd } from './ads.js?v=20261226051401';
import { ACTIONS } from './scoring.js?v=20261226051401';
import { CARS } from './garage.js?v=20261226051401';
import { SHOP_CATS, optionOf, HORNS, hornSound } from './custom.js?v=20261226051401';
import { customFor, selOf, writeSave, setFehlerHook, bestOf, alteRekorde } from './save.js?v=20261226051401';
import { createWiederherstellung } from './wiederherstellung.js?v=20261226051401';
import { reducedMotion } from './prefs.js?v=20261226051401';
import { KLANGGRUPPEN } from './audio.js?v=20261226051401';
import { mailItems, mailUnread, markRead, loadFriendMail, friendMailCached, postLegen, hatPost } from './mail.js?v=20261226051401';
import { drawPlate } from './plates.js?v=20261226051401';
import { startOnboarding, cardHTML, fillCard, chooseAvatar } from './onboard.js?v=20261226051401';
import { nextPlateCost, isFormatOnly, changePersonalPlate, validName, cleanName, avatarMarkup, monthYear } from './profile.js?v=20261226051401';
import { plateBody, bindPlateEditor } from './plateui.js?v=20261226051401';
import { BANNERS, FRAMES, RARITY, status as cosStatus, condText, current as cosCurrent, safeCos, framed } from './cosmetics.js?v=20261226051401';
import { burst, flyUp, reveal, levelToast, reduced } from './passfx.js?v=20261226051401';
import { PASS_PAINTS } from './optik.js?v=20261226051401';
import { SMOKES, EXHAUSTS } from './drivefx.js?v=20261226051401';
import { PLATE_FRAMES } from './plateframe.js?v=20261226051401';
import { rewardArt, rewardInfo, ensureDefs } from './passicons.js?v=20261226051401';
import { showroomOf, canExhibit, exhibit, syncShowroom, setPrivacy, NEUTRAL_PLATE, flagOf, cleanSel } from './showroom.js?v=20261226051401';
import * as P from './pass.js?v=20261226051401';
import { PASS, REWARDS, HIGHLIGHTS, BOOSTS, TITLES, SEASON_ART } from './pass-config.js?v=20261226051401';
import { createPassUI } from './passui.js?v=20261226051401';
import { EVENTS } from './config.js?v=20261226051401';
import { AREAS as TUNE_AREAS, areaOf, ROMAN, stagePrice, tuneOf, tunedCar, buyStage, installStage, plateOf, steerOf, effectRows } from './tuning.js?v=20261226051401';
import { VEHICLES, PASS_CARS, carState, buyCar, selectCar, setWish, vehicle } from './career.js?v=20261226051401';
import { vehicleInfo } from './marken.js?v=20261226051401';
import { createOptikUI } from './optikui.js?v=20261226051401';
import { createGlowUI } from './glowui.js?v=20261226051401';
import * as acc from './account.js?v=20261226051401';
import { createShopUI, gem } from './shopui.js?v=20261226051401';
import { refresh as shopRefresh } from './shop.js?v=20261226051401';
import { rpc as rpcOnline } from './online.js?v=20261226051401';
import { refreshMissions, claimable, dailyState, verpasstVon, verpasstGesehen, tagText } from './missions.js?v=20261226051401';
import { createAufgaben } from './aufgaben.js?v=20261226051401';
import { board, pushProfile, plateFree, claimPlate, profileOf, sync, redeemGift, publicProfile, likeCar, showroomBoard, findDrivers } from './online.js?v=20261226051401';
import { OPTIK_PREIS, KIT_PREIS } from './preise.js?v=20261226051401';
import { zahle, kaufDialog } from './kauf.js?v=20261226051401';
import { walletHTML, paintWallets, setupWallets } from './wallet.js?v=20261226051401';
import { WORLDS, WORLD_IDS, worldById } from './worlds.js?v=20261226051401';
import { TT, ttBest, ttAlt, fmtTime, fmtDelta, ttKey } from './timetrial.js?v=20261226051401';
import { loadOwnGhost } from './replay.js?v=20261226051401';
import { masteryOf, MASTERY_KM, masteryBadges } from './mastery.js?v=20261226051401';
import { KIT_PARTS, KIT_VARIANTEN, KIT_FINISHS, kitSets, kitVarianten, kitPlan, kitAussehen, kitStatus, sanitizeKit, pflegeKit, ladeTeile, spaeter } from './bodykit.js?v=20261226051401';
import { GF_TABS, ANSICHTEN, createGarageListe } from './garageliste.js?v=20261226051401';
import { createEbenen } from './ebenen.js?v=20261226051401';
import { createMeldungen } from './meldungen.js?v=20261226051401';
import { eigenerPlatz } from './leaderboard.js?v=20261226051401';
import { freischaltungen, enqueueUnlocks, unlockQ } from './unlock.js?v=20261226051401';
import { ACHV_ROWS } from './erfolge-data.js?v=20261226051401';
import { ownedTitles } from './titles.js?v=20261226051401';
import { ROMAN as AROMAN, CATEGORIES, TOTAL, rowState, achvCount } from './achievements.js?v=20261226051401';

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const km = (m) => (m / 1000).toFixed(1).replace('.', ',');

const ICON = {
  info: '<path d="M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.4"/>',
  bolt: '<path d="m14 2-11 12h8l-1 8 11-13h-8z"/>',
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
  raster: '<rect x="4" y="4" width="6.6" height="6.6" rx="1"/><rect x="13.4" y="4" width="6.6" height="6.6" rx="1"/><rect x="4" y="13.4" width="6.6" height="6.6" rx="1"/><rect x="13.4" y="13.4" width="6.6" height="6.6" rx="1"/>',
  zeilen: '<path d="M4 6h3.5M4 12h3.5M4 18h3.5M11 6h9M11 12h9M11 18h9"/>',
  wuerfel: '<path d="M12 3.2l7.8 4.4v8.8L12 20.8l-7.8-4.4V7.6z"/><path d="M4.4 7.7L12 12l7.6-4.3M12 12v8.6"/>',
  regler: '<path d="M4 7h9M17.5 7H20M4 17h2.5M11 17h9"/><circle cx="15.2" cy="7" r="2.2"/><circle cx="8.7" cy="17" r="2.2"/>',
  umkehr: '<path d="M7.5 19V5M4 8.5 7.5 5 11 8.5M16.5 5v14M13 15.5l3.5 3.5 3.5-3.5"/>',
};
const svg = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
// Spielwährung: Münzen (CR). Der alte Münz-Name bleibt intern, angezeigt wird überall „CR“.
export const COIN = '<span class="cr" aria-hidden="true"></span>';
export const crTxt = (n) => `${Math.round(n).toLocaleString('de-DE')}<span class="cru"> Münzen</span>`;

// iPhone-App (Capacitor-Hülle): keine angekündigten, noch nicht nutzbaren Funktionen (Apple 2.1), kein Freischalten per Code (3.1.1)
const IOS_APP = /HighwayOverdoseApp/.test(navigator.userAgent) && /iPhone|iPad|iPod/.test(navigator.userAgent);

export function createUI(stage, save, { onSettings, onClose, onOpen, onCar, onTrial, onMode, onWorld, onTimeTrial, onShareGhost, onPrefs, onMail, onGift, onDuel, onTutorial, onOnboarded, onRivals, onErfolge, sound, garage, ads }) {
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

  let ebenen = null;                          // Fenster, Fokus und „Zurück“ (ebenen.js), wird unten angelegt
  const meldungen = createMeldungen({ frei: (art) => menueFrei(art) });
  // ---------- kleines Fenster (fremdes Profil, Tagesbelohnung) ----------
  const modalEl = el('<div id="modal" data-ui><div class="mcard" role="dialog" aria-modal="true" tabindex="-1"></div></div>');
  stage.appendChild(modalEl);
  let modalOpt = {};
  /** opt.ab: wird gerufen, wenn das Fenster ohne Auswahl geschlossen wird (daneben tippen, Escape, Zurück) · opt.fest: nur über seine Knöpfe zu schließen */
  function modal(html, bind, opt = {}) {
    const karte = modalEl.querySelector('.mcard');
    modalOpt = opt;
    karte.innerHTML = html; karte.scrollTop = 0;
    const h = karte.querySelector('h2,h3');
    if (h) { h.id ||= 'mtitel'; karte.setAttribute('aria-labelledby', h.id); karte.removeAttribute('aria-label'); } else { karte.removeAttribute('aria-labelledby'); karte.setAttribute('aria-label', 'Hinweis'); }
    modalEl.classList.add('show');
    if (bind) bind(karte);
    if (ebenen) ebenen.pruefe();
  }
  function closeModal() { modalEl.classList.remove('show'); modalOpt = {}; }
  function modalAb() { if (modalOpt.fest) return; const f = modalOpt.ab; closeModal(); if (f) f(); }
  modalEl.addEventListener('click', (e) => { if (e.target === modalEl || e.target.closest('[data-close]')) modalAb(); });

  // Aufgaben, 7-Tage-Übersicht und Meldung am Tagesanfang (aufgaben.js, Vorlage HO-Aufgaben)
  const aufg = createAufgaben({
    save, sound, stage,
    refresh: () => refresh(),
    open: (n, o) => open(n, o),
    reopen: (n) => { const sc = grabScroll(); open(n, { back: true, quiet: true }); putScroll(sc); requestAnimationFrame(() => putScroll(sc)); },
    body: () => $('#screenbody'),
    grabScroll: () => grabScroll(), putScroll: (l) => putScroll(l),
    setBack: (label, fn) => { const hb = screen.querySelector('.hback'); hb.hidden = false; hb.setAttribute('aria-label', label); hb.onclick = fn; },
    canPopup: () => !openName && !crashView.open && [null, '#dailypop'].includes(ebenen.oberste()),
  });
  const showDaily = () => meldungen.melde('tagesbonus', () => aufg.showDaily());
  // Verpasste Aufgaben des letzten Wechsels: einmal unten in „Aufgaben“, nach dem Verlassen der Seite weg
  let verpasstDa = false;
  function verpasstZeigen(body) {
    const v = verpasstVon(save), regeln = body.querySelector('.aqrules');
    if (!v || !regeln) return;
    verpasstDa = true;
    const wert = (x, n) => (x.id === 'meters' ? (n / 1000).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : fmt(n));
    const zeile = (x) => { const p = Math.min(x.prog, x.goal), j = x.kind === 'weekly' ? 3 : ({ near: 1, exits: 2 }[x.id] || 0);
      return `<li class="aqjob missed j${j}"><div class="aqmotif"><i></i></div><div class="aqcontent"><div class="aqgoal">${esc(x.text)}</div>
        <div class="aqbar" aria-hidden="true"><b style="width:${Math.min(100, (p / x.goal) * 100) || 0}%"></b></div>
        <div class="aqrow"><span class="aqratio">${svg('close', 13)} Verpasst · ${wert(x, p)} / ${wert(x, x.goal)}${x.id === 'meters' ? ' km' : ''}</span><span class="aqreward" aria-label="${fmt(x.coins)} Münzen nicht erhalten"><i aria-hidden="true" class="sha it" style="--x:0%;--y:0%"></i>+${fmt(x.coins)}</span></div></div></li>`; };
    regeln.before(el(`<div class="aqmiss"><div class="aqsec"><h3>Verpasst</h3><span class="aqtime">${esc([...new Set(v.liste.map((x) => tagText(x.raum)))].join(' · '))}</span></div><ol>${v.liste.map(zeile).join('')}</ol></div>`));
  }
  function verpasstWeg() { if (verpasstDa) { verpasstDa = false; verpasstGesehen(save); } }

  // ---------- Leerlauf: Rekord und Münzen unter dem Logo ----------
  // Guthabenleiste (gemeinsame Komponente, Vorlage HO-Guthaben): Rekord · Münzen (→ Münzen tauschen) · Diamanten (→ Diamanten kaufen)
  const info = el(walletHTML({ id: 'idleinfo' }));
  const wishEl = el('<div id="iwish" class="iwish" hidden></div>');
  $('#title').appendChild(info);
  $('#title').appendChild(wishEl);

  // ---------- Spielmodus: Klassisch oder Geisterfahrer (gespeichert) ----------
  const MODES = [
    { k: 'klassisch', n: 'Klassisch', d: 'Normaler Verkehr, Polizei und Events', ic: 'car' },
    { k: 'geister', n: 'Geisterfahrer', d: 'Alle kommen dir entgegen. Wie lange hältst du durch?', ic: 'flame' },
    { k: 'zeit', n: 'Zeitrennen', d: '5 km, 5 Tore: erreiche das Ziel vor Ablauf der Zeit', ic: 'flag' },
    { k: 'duel', n: '1v1 gegen Freunde', d: 'Live gegen einen Freund, 3 Runden', ic: 'profile' },
  ];
  const modesel = el(`<div id="modetab" data-ui>
      <button class="mtab" aria-haspopup="dialog"><span class="mk">Modus</span><b id="mtabname"></b><i class="mchev"></i></button>
    </div>`);
  // Unter dem Logo: Modusauswahl (ca. 58 %) und Rekord des aktiven Modus nebeneinander (Vorlage HO-Nitro-Design)
  const homerow = el(`<div id="homerow">
      <div class="hrec" role="group" aria-label="Rekord">
        <svg class="hrico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v5a6 6 0 0 1-12 0zM6 5H2v1c0 3 2 5 5 5M18 5h4v1c0 3-2 5-5 5M12 14v4m-5 3h10m-8 0 1-3h4l1 3"/></svg>
        <span><small>Rekord</small><b id="ibest">0</b></span></div></div>`);
  $('#logo').after(homerow);
  homerow.prepend(modesel);
  // Oben rechts (unter der Versionsnummer): Postfach, Einstellungen, Menü (Punkt 39)
  const MAIL_I = '<path d="M3.5 6.5h17v11h-17z"/><path d="m3.5 7 8.5 6.5L20.5 7"/>';
  const GRID_I = '<path d="M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z"/>';
  const icoS = (p) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const topIcons = el(`<div id="topicons" data-ui>
      <button data-top="shop" aria-label="Shop öffnen">${svg('cart', 22)}</button>
      <button data-top="mail" aria-label="Postfach">${icoS(MAIL_I)}<i class="tdot" hidden></i></button>
      <button data-top="settings" aria-label="Einstellungen">${svg('settings', 22)}</button>
      <button data-top="menu" aria-label="Menü">${icoS(GRID_I)}</button>
    </div>`);
  $('#title').appendChild(topIcons);
  topIcons.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('[data-top]');
    if (!b || !$('#title').classList.contains('show')) return;
    sound.play('tap', { gain: 0.35 });
    if (b.dataset.top === 'shop') { shopUI.openTab('nitro'); return; }
    open({ mail: 'postfach', settings: 'settings', menu: 'mehr' }[b.dataset.top]);
  });
  function paintMailDot() { try { paintMailDot0(); } catch (e) { console.warn('Postfach-Punkt', e); } }
  function paintMailDot0() {
    const n = mailUnread(save), d = topIcons.querySelector('.tdot'), b = d.closest('button');
    d.hidden = !n;
    b.setAttribute('aria-label', n ? `Postfach, ${n} ungelesen` : 'Postfach');
  }
  setTimeout(() => { loadFriendMail(save).then(paintMailDot).catch(() => {}); }, 5000);
  const mtab = modesel.querySelector('.mtab');
  mtab.addEventListener('click', (e) => { e.stopPropagation(); if (!$('#title').classList.contains('show')) return; sound.play('tap', { gain: 0.35 }); open('modus'); });
  // Streckenwahl unter dem Auto (öffnet „Strecke wählen“)
  const PIN = '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>';
  const ico = (p, n = 20) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const PIN_ICON = ico(PIN), PINS = ico(PIN, 16), CLOCK = ico('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>');
  const worldPill = el(`<button id="worldpill" data-ui aria-haspopup="dialog"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIN}</svg><b></b>${svg('right', 16)}</button>`);
  $('#title').appendChild(worldPill);
  worldPill.addEventListener('click', (e) => { e.stopPropagation(); if (!$('#title').classList.contains('show')) return; sound.play('tap', { gain: 0.35 }); open('welten'); });
  let worldBack = false;      // Streckenwahl aus der Zeitrennen-Seite geöffnet
  let setTab = 'grafik';      // zuletzt gezeigter Bereich der Einstellungen
  let ttChoice = null;        // gewählter Geist im Zeitrennen ({ kind: 'own'|'friend', id, name, key }) – nur für diese Sitzung
  function showWorld() {
    const W = worldById(save.world);
    worldPill.querySelector('b').textContent = W.title;
    worldPill.setAttribute('aria-label', `Strecke: ${W.title}, ${W.region}. Strecke wählen`);
  }
  function showMode() {
    showWorld();
    const m = save.mode === 'geister' || save.mode === 'zeit' ? save.mode : 'klassisch';
    modesel.querySelector('#mtabname').textContent = MODES.find((x) => x.k === m).n;
    paintMailDot();
    const bv = homerow.querySelector('#ibest'), lab = homerow.querySelector('.hrec small');
    if (m === 'zeit') {
      const bt = ttBest(save, worldById(save.world).id), txt = bt ? fmtTime(bt.time) : '–';
      if (bv) bv.textContent = txt;
      if (lab) lab.textContent = 'Bestzeit';
      homerow.querySelector('.hrec').setAttribute('aria-label', `Bestzeit Zeitrennen ${worldById(save.world).title}: ${bt ? txt : 'noch keine'}`);
    } else {
      const best = bestOf(save) || 0;
      if (bv) bv.textContent = fmt(best);
      if (lab) lab.textContent = 'Rekord';
      homerow.querySelector('.hrec').setAttribute('aria-label', `Rekord ${m === 'geister' ? 'Geisterfahrer' : 'Klassisch'}: ${fmt(best)}`);
    }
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
      <header class="pd-wallet hw">
        <button class="hback" hidden aria-label="Zurück">${svg('left', 22)}</button>
        <h2 id="screentitle"></h2>
        <div class="hslot"></div>
        <button class="x" aria-label="Schließen">${svg('close', 24)}</button>
        <div class="hwal">${walletHTML()}</div>
      </header>
      <div id="screenbody"></div>
    </div>`);
  stage.appendChild(screen);
  let openName = null;
  let esPending = null, esFor = null, esStop = null;     // Auspuffsound: Auswahl vor dem Übernehmen, laufende Vorschau
  const stopEsPreview = () => { if (esStop) { esStop(); esStop = null; } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopEsPreview(); });
  let carIndex = 0;
  // Garagenfilter und Übersicht (garageliste.js): merkt je Profil Filter, Ansicht und zuletzt gesehenes Auto
  let glZeige = () => {}, glGeaendert = () => {};
  const gl = createGarageListe({ save, esc, svg, crTxt, sound, zeige: (i) => glZeige(i), geaendert: () => glGeaendert() });
  let gDetail = false;     // Einzelansicht wurde aus der Übersicht geöffnet: „Zurück“ führt dorthin
  let gRueck = null;       // { ueber, detail } vor dem Ausflug in den Shop
  let gNeu = null;         // gerade gekauftes Auto (Hinweis mit direktem Weg)
  let focusKey = null;     // Garage mit diesem Auto öffnen (z. B. nach einer Lieferung)
  let tuneCar = null, tuneArea = null, tuneStart = null;   // zuletzt im Tuning gezeigtes Auto und Bereich
  let tuneOsub = null;                  // zuletzt gezeigter Optik-Tab (lack, sticker, extras)
  let tuneReturn = false, ocatStart = null;
  let tuneStand = null, tuneRueck = null;   // Tuning vor dem Ausflug in den Shop: Auto, Bereich, Stufe, Reiter und nicht übernommene Auswahl
  let plateCar = null;                    // (alt) Kennzeichen je Auto – seit dem Fahrerprofil gilt ein persönliches Kennzeichen
  let plateFrom = 'profil';               // wohin „Abbrechen“ auf der Kennzeichen-Seite zurückführt
  let lbTab = 'week', lbShow = 'week', lbFm = 'klassisch', lbTw = null, lbTs = 'all';
  let showTarget = null, showReq = 0, showLeave = null;
  /** öffentliches Fahrerprofil mit 3D-Showroom öffnen (driver = öffentliche Fahrer-ID) */
  let showFrom = null;      // von wo der Showroom geöffnet wurde (Zurück-Knopf)
  function openShowroom(driver) {
    if (!driver) return;
    showFrom = openName && openName !== 'showroom' ? { name: openName, scroll: grabScroll() } : showFrom;
    showTarget = String(driver); closeModal(); open('showroom');
  }
  const nameFehlt = () => modal(`<h3>Showroom</h3><p class="note">Leg zuerst ein Fahrerprofil an, damit andere dein Auto sehen können.</p><button class="carbtn go wide" data-close>OK</button>`);
  /** eigener Showroom (aus Bestenliste und Profil) */
  function meinShowroom() { sound.play('tap', { gain: 0.4 }); if (!save.profile.name) nameFehlt(); else openShowroom(save.profile.driverId); }
  /** Auswahl der eigenen Autos für den Showroom: ausgestelltes zuerst, dann Favoriten, dann wie in der Garage */
  function showroomAuswahl() {
    if (!save.profile.name) { nameFehlt(); return; }
    const jetzt = showroomOf(save).car, fav = save.cars.favs || [];
    const rang = (k) => (k === jetzt ? 0 : fav.includes(k) ? 1 : 2);
    const l = VEHICLES.filter((v) => canExhibit(save, v.key)).sort((a, b) => rang(a.key) - rang(b.key));
    modal(`<h3>Auto ausstellen</h3><p class="note">Tippe auf ein Auto aus deiner Garage. Andere sehen es mit deinem Lack und Tuning.</p>
      <p class="sherr" role="alert" hidden></p>
      <div class="srwahl">${l.map((v) => `<button data-sr="${v.key}"${v.key === jetzt ? ' class="on" aria-current="true"' : ''}><img src="assets/cars/${v.key}.webp" alt="" loading="lazy" decoding="async"><small>${esc(v.brandName)}</small><b>${esc(v.model)}</b>${v.key === jetzt ? `<i>${svg('check', 14)}Ausgestellt</i>` : ''}</button>`).join('')}</div>
      <button class="carbtn wide alt" data-close>Schließen</button>`, (m) => {
      let laeuft = false;
      m.querySelector('.srwahl').addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sr]');
        if (!b || laeuft) return;
        if (b.dataset.sr === showroomOf(save).car && showroomOf(save).sent) { closeModal(); return; }
        laeuft = true; b.classList.add('laedt'); sound.play('tap', { gain: 0.5 });
        const ok = await exhibit(save, b.dataset.sr);
        laeuft = false;
        if (!b.isConnected || openName !== 'showroom') return;
        b.classList.remove('laedt');
        if (ok) { sound.play('coins', { gain: 0.5 }); openShowroom(save.profile.driverId); return; }
        const f = m.querySelector('.sherr'); f.hidden = false; m.scrollTop = 0;
        f.textContent = 'Gemerkt, aber noch nicht hochgeladen. Das passiert automatisch, sobald der Server wieder erreichbar ist.';
      });
    });
  }
  /** Showroom verlassen: Vorschau verwerfen, Garage wieder normal, nächstes Garagen-Bild mit eigenem Auto neu aufbauen */
  function leaveShowroom() { showReq++; if (showLeave) { showLeave(); showLeave = null; } garage.setShowroom(false); garage.empty(); }

  // Statistik als Kacheln (eigene oder von anderen aus der Online-Liste)
  function statsHTML(st, best) {
    const dec = (n) => String(n ?? 0).replace('.', ',');
    const time = (sec) => { const m = Math.floor((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`; };
    const items = [
      ['Rekord', best != null ? fmt(best) : null],
      ['Fahrten', st.runs != null ? fmt(st.runs) : null],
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
      let top = hd ? hd.getBoundingClientRect().bottom : 0, bot = pn.getBoundingClientRect().top;
      // Niedrige Bildschirme (iPhone mit Kamera-Aussparung und Home-Leiste): das Menü darf das Auto nicht verdecken.
      // Reicht der Platz nicht, wird nur der Inhalt im Menü scrollbar, damit über dem Menü genug Fläche für das Auto bleibt.
      const tb = body.querySelector('.tubody');
      const pr = pn.getBoundingClientRect(), seite = innerWidth > innerHeight && pr.left > innerWidth * 0.3;   // Querformat: Bedienfeld rechts neben dem Auto
      if (tb && !seite && !pn.classList.contains('shpanel')) {
        const bar = document.getElementById('menubar'), floor = bar ? bar.getBoundingClientRect().top : innerHeight;
        const minFree = Math.min(230, Math.max(innerHeight < 620 ? 104 : 150, (floor - top) * 0.3));
        const extra = tb.scrollHeight - tb.clientHeight;             // vom Begrenzen verdeckter Inhalt
        const freeNat = bot - extra - top;                            // freie Fläche, wenn das Menü voll aufgeklappt wäre
        const want = freeNat >= minFree ? '' : `${Math.max(120, Math.round(tb.scrollHeight - (minFree - freeNat)))}px`;
        if (tb.style.maxHeight !== want) {
          tb.style.maxHeight = want; tb.style.overflowY = want ? 'auto' : ''; tb.style.overscrollBehavior = want ? 'contain' : '';
          tb.classList.toggle('tbfit', !!want);
          bot = pn.getBoundingClientRect().top;
        }
      }
      if (seite) garage.focus(top, innerHeight - 8, screen.getBoundingClientRect().left, pr.left); else garage.focus(top, bot);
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
  function confirmPlate(np, back, hinweis = '') {
    return new Promise((resolve) => {
      const cost = nextPlateCost(save.profile.plateChanges), have = save.coins, ok = have >= cost;
      modal(`<div class="pconf"><h3>${ok ? 'Kennzeichen ändern?' : 'Zu wenig Münzen'}</h3>
          <span class="fl">Bisheriges Kennzeichen</span><canvas width="1024" height="300" id="pcold"></canvas>
          <span class="fl">Neues Kennzeichen</span><canvas width="1024" height="300" id="pcnew"></canvas>
          ${hinweis ? `<p class="tuinfo bneu" role="alert">${hinweis}</p>` : ''}
          ${ok ? `<dl><dt>Aktuelles Guthaben</dt><dd>${crTxt(have)}</dd><dt>Änderungskosten</dt><dd data-preis="${cost}">${crTxt(cost)}</dd><dt>Verbleibendes Guthaben</dt><dd>${crTxt(have - cost)}</dd><dt>Nächste Änderung</dt><dd>${crTxt(nextPlateCost(save.profile.plateChanges + 1))}</dd></dl>`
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
          let weg = false; c.querySelector('#pcno').addEventListener('click', () => { weg = true; });
          if (navigator.onLine) {
            try { if (!(await claimPlate(save, np))) { c.querySelector('#pcerr').textContent = 'Dieses Kennzeichen hat schon jemand.'; resolve('Dieses Kennzeichen hat schon jemand.'); return; } } catch { /* offline: später */ }
          }
          if (weg || !yes.isConnected || !modalEl.classList.contains('show')) return;         // während der Prüfung abgebrochen: nichts buchen
          const r = changePersonalPlate(save, np, { gezeigt: cost });
          if (!r.ok && r.err === 'preis') { closeModal(); resolve(await confirmPlate(np, back, 'Der Preis hat sich geändert. Es wurde nichts abgebucht. Bitte prüfe den neuen Betrag.')); return; }
          if (!r.ok) { c.querySelector('#pcerr').textContent = r.msg; yes.disabled = false; return; }
          closeModal(); onCar(); refresh(); sound.play('coins', { gain: 0.7 });
          resolve(true); back();
        });
      }, { ab: () => resolve(false) });
    });
  }

  // ---------- Fahrerprofil: Einrichtung, Profil-Chip oben links ----------
  const chip = el('<button id="pchip" data-ui aria-label="Fahrerprofil öffnen"></button>');
  $('#title').appendChild(chip);
  chip.addEventListener('click', () => open('profil'));
  function renderChip() {
    const p = save.profile;
    chip.hidden = !p.setup;
    chip.innerHTML = `${avatarMarkup(p.name, p.avatar, 'chipav')}<span><b>${esc(p.name)}</b>${p.driverId ? `<small>#${esc(p.driverId)}</small>` : ''}</span>`;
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
  // ---------- Lesefehler des Spielstands (wiederherstellung.js) ----------
  const wieder = createWiederherstellung({ save, modal, closeModal, esc, svg, sound,
    konto: acc.visible() ? () => accountDialog() : null, erneut: () => meldungen.anstossen() });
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
  /** opt.mail: Adresse einer eben angelegten Registrierung (Feld vorbelegen, Bestätigungsmail erneut anbieten) */
  function accountDialog(mode = 'login', note = '', opt = {}) {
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
      ${PROV.some(([k]) => acc.PROVIDERS[k]) ? `<div class="acc-prov">${PROV.filter(([k]) => acc.PROVIDERS[k]).map(([k, n]) => `<button class="acc-pbtn ${k}" data-prov="${k}">${PICO[k]}<span>${n}</span></button>`).join('')}</div>
      <div class="acc-or"><span>oder mit Highway-Overdose-Konto</span></div>` : ''}`}
      ${note ? `<p class="acc-note">${note}</p>` : ''}
      <form class="acc-form" novalidate>
        <input class="pin" id="aemail" type="email" autocomplete="email" inputmode="email" spellcheck="false" placeholder="E-Mail" aria-label="E-Mail" maxlength="120">
        ${fgt ? '' : `<input class="pin" id="apw" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="Passwort${reg ? ' (mind. 8 Zeichen)' : ''}" aria-label="Passwort" maxlength="72">`}
        ${reg ? '<input class="pin" id="apw2" type="password" autocomplete="new-password" placeholder="Passwort wiederholen" aria-label="Passwort wiederholen" maxlength="72">' : ''}
        <button class="carbtn go" id="ago" type="submit">${fgt ? 'Link schicken' : reg ? 'Konto erstellen' : 'Anmelden'}</button>
      </form>
      <p class="err" id="amsg" role="alert"></p>
      <div class="acc-again" hidden><button class="carbtn wide" type="button" id="aagain">Mail erneut senden</button><p class="acc-note" role="status" hidden></p></div>
      <div class="acc-links">${fgt ? '<button data-m="login">Zurück zur Anmeldung</button>'
        : reg ? '<button data-m="login">Schon ein Konto? Anmelden</button>' : '<button data-m="register">Neues Konto erstellen</button><button data-m="forgot">Passwort vergessen?</button>'}</div></div>`, (c) => {
      const msg = c.querySelector('#amsg'), go = c.querySelector('#ago');
      // Bestätigungsmail noch einmal: nach der Registrierung und wenn die Adresse noch nicht bestätigt ist
      let anMail = '', uhr = 0;
      const nochmal = c.querySelector('#aagain'), info = c.querySelector('.acc-again .acc-note');
      const takt = () => { const s = acc.resendWait(); if (!nochmal.isConnected) { clearInterval(uhr); return; } nochmal.disabled = s > 0; nochmal.textContent = s ? `Erneut senden in ${s} s` : 'Mail erneut senden'; if (!s) { clearInterval(uhr); uhr = 0; } };
      const zaehlen = () => { takt(); if (!uhr) uhr = setInterval(takt, 1000); };
      const erneutAnbieten = (mail) => { anMail = mail; info.hidden = true; c.querySelector('.acc-again').hidden = false; zaehlen(); };
      nochmal.addEventListener('click', async () => {
        if (nochmal.disabled) return;
        nochmal.disabled = true; msg.textContent = '';
        const r = await acc.resend(anMail);
        info.textContent = r.msg; info.hidden = false; zaehlen();
      });
      if (opt.mail) { c.querySelector('#aemail').value = opt.mail; erneutAnbieten(opt.mail); }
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
        if (!r.ok) { msg.textContent = r.msg; if (r.unbestaetigt) erneutAnbieten(email); else if (email !== anMail) c.querySelector('.acc-again').hidden = true; return; }
        if (fgt) { accountDialog('login', `Wenn es ein Konto mit <b>${esc(email)}</b> gibt, ist ein Link unterwegs. Schau auch im Spam-Ordner nach.`); return; }
        if (r.confirm) { accountDialog('login', `Fast geschafft: Wir haben dir eine Mail an <b>${esc(email)}</b> geschickt. Tippe auf den Link darin und melde dich dann hier an.`, { mail: email }); return; }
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
  function askSave(local, cloud, opt = {}) {
    return new Promise((res) => {
      const card = (t, s, k) => `<button class="acc-pick" data-pick="${k}"><b>${t}</b><span>${esc(s.name)}</span>
        <span>${s.km.toLocaleString('de-DE')} km · ${s.runs === 1 ? '1 Fahrt' : `${s.runs.toLocaleString('de-DE')} Fahrten`}</span><span>${s.cars === 1 ? '1 Auto' : `${s.cars} Autos`} · ${crTxt(s.coins)}</span></button>`;
      modal(`<div class="gift acc"><h3>Welchen Spielstand behalten?</h3>
        <p class="gdesc">Auf diesem Gerät und in deinem Konto liegen unterschiedliche Spielstände. Der andere wird ersetzt – vorher legen wir eine Sicherung auf dem Gerät ab.</p>
        <div class="acc-picks">${card('Dieses Gerät', local, 'local')}${card('Konto (Cloud)', cloud, 'cloud')}</div>
        ${opt.beide ? '<button class="carbtn go wide" data-pick="beide">Beide zusammenführen</button><p class="gdesc" style="margin-top:10px">Autos, Teile und Rekorde aus beiden. Name und Münzen kommen aus dem Konto.</p>' : ''}</div>`, (c) => {
        c.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => { closeModal(); res(b.dataset.pick); }));
      }, { fest: true });        // ohne Wahl bliebe der Abgleich für immer hängen
    });
  }
  /** wie askSave, aber erst wenn das Hauptmenü frei ist (Abgleich im Hintergrund beim Start) */
  const askSpaeter = (local, cloud, opt) => new Promise((res) => meldungen.melde('konto', () => { askSave(local, cloud, opt).then(res); }));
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
    if (acc.user()) acc.sync(askSpaeter);
  }
  /** nach Rückkehr aus E-Mail-Link oder Anbieter-Anmeldung (Browser oder App) */
  async function afterAuth(r) {
    if (r.type === 'recovery') { meldungen.melde('konto', () => passwordDialog()); return; }
    if (r.type === 'error') { meldungen.melde('konto', () => accountDialog('login', r.msg)); return; }
    if (acc.user()) { await acc.sync(askSpaeter); meldungen.melde('konto', () => accountDialog('login', r.type === 'signup' ? 'E-Mail bestätigt – du bist angemeldet.' : '')); }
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
  function passLevelUp(n) { levelToast(n); sound.play('record', { gain: 0.6 }); }

  function refreshPass() { const d = $('#passdot'); if (d) d.classList.toggle('on', P.claimable(save) > 0); passNachgereicht(); }
  /** Saisonwechsel: still nachgereichte Belohnungen einmal zeigen – Autos, Titel, Rahmen und Banner als Freischaltung, alles zusammen im Postfach */
  function passNachgereicht() {
    const n = P.nimmNachgereicht(save);
    if (!n) return;
    const id = `saison:${n.saison}`, RK = { std: 'common', rare: 'rare', epic: 'epic', leg: 'legend' };
    if (!hatPost(save, id)) {                     // auf einem anderen Gerät schon gezeigt: nur aufräumen
      const da = n.posten.filter((r) => r.neu && ['car', 'title', 'banner', 'frame'].includes(r.t));
      enqueueUnlocks(save, da.map((r) => ({ id: `p:${n.saison}:${r.stufe}:${r.spur}:${r.t}`, kind: r.t, ...(r.t === 'car' ? { car: r.k } : { ref: r.k }), name: labelOfR(r), ...(r.t === 'title' ? { text: P.rewardText(r).replace(/^Titel „|“$/g, '') } : {}),
        rarity: RK[rarOf(r, r.stufe)] || 'rare', src: `Battle Pass · Stufe ${r.stufe}, nachgereicht` })));
      const mz = n.posten.reduce((s, r) => s + (r.t === 'cr' ? r.n : 0), 0), zahl = new Map();
      for (const r of n.posten) if (r.t !== 'cr' && (r.neu || !['car', 'title', 'banner', 'frame'].includes(r.t))) { const l = labelOfR(r); zahl.set(l, (zahl.get(l) || 0) + 1); }
      const teile = [mz ? `${fmt(mz)} Münzen` : '', ...[...zahl].map(([l, k]) => (k > 1 ? `${k}× ${l}` : l))].filter(Boolean);
      postLegen(save, { id, title: 'Belohnungen der letzten Saison', text: `Erreicht, aber nicht abgeholt. Schon gutgeschrieben: ${(teile.length ? teile : n.liste).join(', ')}.`, act: { screen: 'pass', label: 'Zum Battle Pass' } });
      meldungen.anstossen();
    }
    writeSave(save); paintMailDot();
  }

  // ---------- Melden und Blockieren (Apple 1.2) ----------
  const blockedSet = () => new Set((save.blocked || []).map((b) => b.driver));
  const notBlocked = (r) => !blockedSet().has(String(r.driver || r.driver_id || ''));
  function toggleBlock(driver, name) {
    save.blocked ||= [];
    const i = save.blocked.findIndex((b) => b.driver === driver);
    if (i >= 0) save.blocked.splice(i, 1); else save.blocked.push({ driver, name: String(name || '').slice(0, 24) });
    writeSave(save);
    if (i < 0) fahrtenEntziehen(driver);
    return i < 0;
  }
  /** blockierter Spieler: eigene geteilte Zeitrennen-Fahrten für ihn zurückziehen (offline: still) */
  function fahrtenEntziehen(driver) {
    const p = save.profile;
    if (!p.token || !p.name) return;
    const a = { p_player: p.pid, p_secret: p.token };
    rpcOnline('autobahn_ghost_mine', a).then((l) => Promise.all((Array.isArray(l) ? l : []).filter((g) => Array.isArray(g.to) && g.to.includes(String(driver)))
      .map((g) => rpcOnline('autobahn_ghost_revoke', { ...a, p_key: g.key, p_viewer: String(driver) })))).catch(() => {});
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
  const shopUI = createShopUI({ save, modal, closeModal, svg, esc, fmt, crTxt, sound, ads, onWallet: () => paintWallets(), accountDialog: (m, n) => accountDialog(m, n),
    openScreen: (n) => open(n), isOpen: (n) => openName === n,
    refreshAll: () => { refresh(); paintWallets(); } });
  shopUI.bindChips(document);
  // Guthabenleiste in allen Menüs: ein Button je Währung öffnet den vorhandenen Shop direkt im passenden Reiter (keine Transaktion).
  setupWallets({
    coins: () => save.coins, diamonds: () => shopUI.diamonds(), nitro: () => save.nitro || 0,
    nav: (tab, btn) => walletNav(tab, btn),
  });

  // ---------- Battle Pass (passui.js) ----------
  const plateDemo = { iso: 'DE', f: { code: 'B', letters: 'HO', number: '2026' }, rear: 'std', front: 'std' };
  const passUI = createPassUI({
    save, P, PASS, REWARDS, TITLES, BOOSTS, SEASON_ART, esc, svg, sound, IOS_APP, PASS_PAINTS, plateDemo,
    vehicleInfo, carImg, labelOfR, rarOf, rewardArt, artOpts, RC, RN, rewardInfo, drawPlate, hornSound, reveal, burst, flyUp, reduced,
    carOfR, iconOfR, shortOfR, nextWeek, ensureDefs,
    showGarage: (k) => showGarage(k),
    headerSlot: () => screen.querySelector('.hslot'), menubar: bar, setLeave: (f) => { leaveHook = f; },
    rerender: () => { if (openName === 'pass') open('pass', { back: true, quiet: true }); },
    openShopTab: (t) => shopUI.openTab(t), premiumOpen: () => shopUI.premiumOpen(), premiumPrice: () => shopUI.premiumPrice(),
    redeemDialog: () => redeemDialog(shopUI.premiumPrice() ? '' : 'Premium gibt es aktuell per Geschenkcode.'),
    claim: (t, track) => { const r = P.claim(save, t, track); if (r) { writeSave(save); pushProfile(save).catch(() => {}); refreshPass(); refresh(); } return r; },
    claimBonus: () => { const got = P.claimBonus(save); if (got) { writeSave(save); refreshPass(); refresh(); } return got; },
    swapDaily: (i) => { const ok = P.swapDaily(save, i); if (ok) writeSave(save); return ok; },
    activateBoost: (k) => { const ok = P.activateBoost(save, k); if (ok) writeSave(save); return ok; },
    setTitle: (k) => { save.cosmetics.title = k || null; writeSave(save); pushProfile(save).catch(() => {}); renderChip(); },
  });
  addEventListener('resize', () => passUI.resize());
  // Tastatur geht auf oder das Gerät wird gedreht: Das Feld, in das gerade getippt wird, bleibt samt Rand im Bild.
  // Nur der eigene Rollbereich bewegt sich (scrollIntoView verschöbe auch die Bühne).
  const feldInsBild = () => requestAnimationFrame(() => {
    const a = document.activeElement;
    if (!a || !a.matches('textarea,input:not([type=range],[type=checkbox],[type=radio])')) return;
    let r = a.parentElement;
    while (r && !(r.scrollHeight > r.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(r).overflowY))) r = r.parentElement;
    if (!r) return;
    const f = a.getBoundingClientRect(), b = r.getBoundingClientRect(), unten = f.bottom + 72 - b.bottom, oben = f.top - 16 - b.top;
    if (oben < 0) r.scrollTop += oben; else if (unten > 0) r.scrollTop += Math.min(unten, oben);
  });
  addEventListener('resize', feldInsBild);
  if (window.visualViewport) visualViewport.addEventListener('resize', feldInsBild);

  // ---------- Bestenliste: Podest 2 – 1 – 3 (Punkt 43). Nur echte Fahrzeuge mit Bild, sonst neutrale Silhouette ----------
  const SIL = '<svg class="pdsil" viewBox="0 0 120 48" aria-hidden="true"><path d="M8 34c0-5 3-8 9-9l14-3 12-9c3-2 6-3 10-3h20c4 0 7 1 10 4l9 8 13 2c6 1 9 4 9 9v4c0 2-1 3-3 3h-6a10 10 0 0 0-20 0H44a10 10 0 0 0-20 0h-13c-2 0-3-1-3-3z" fill="currentColor"/></svg>';
  function podiumHTML(rows) {
    if (!rows.length) return '';
    const place = (r, n) => {
      if (!r) return `<div class="pdslot pd${n} empty" aria-hidden="true"><div class="pdbase"><b>${n}</b></div></div>`;
      const real = r.car && CARS.some((c) => c.key === r.car && c.model);
      return `<button class="pdslot pd${n}${r.me || (r.id && r.id === save.profile.driverId) ? ' me' : ''}" data-p="${esc(r.id || '')}" aria-label="Platz ${n}: ${esc(r.name)}, ${esc(String(r.val))}">
          <div class="pdcar">${real ? `<img src="assets/cars/${esc(r.car)}.webp" alt="" loading="lazy" onerror="this.outerHTML=''">` : SIL}</div>
          <span class="pdname">${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<b>${esc(r.name)}</b></span><em>${r.val}</em>
          <div class="pdbase"><b>${n}</b></div></button>`;
    };
    return `<div class="lbpodium">${place(rows[1], 2)}${place(rows[0], 1)}${place(rows[2], 3)}</div>`;
  }
  // ---------- Fahrerprofil: Schaukasten, Bestwerte, Titel, Abzeichen (Punkt 42) ----------
  function badgeList() {
    const got = save.achv?.got || {};
    return [...masteryBadges(save, carName).map((b) => ({ r: { metric: b.key, name: b.text }, tier: b.lvl >= 7 ? 4 : 1, z: `M${b.lvl}` })),
      ...ACHV_ROWS.map((r) => ({ r, tier: r.ids.reduce((t, id, i) => (got[id] ? i + 1 : t), 0) })).filter((x) => x.tier > 0)];
  }
  function badgesHTML() {
    const sel = (save.cosmetics?.badges || []).map((m) => badgeList().find((x) => x.r.metric === m)).filter(Boolean);
    return sel.length ? `<div class="prbshow" aria-label="Abzeichen im Profil">${sel.map((x) => `<span class="prbadge t${x.tier}"><i>${x.z || AROMAN[x.tier - 1]}</i>${esc(x.r.name)}</span>`).join('')}</div>` : '';
  }
  function badgePick() {
    const all = badgeList(), sel = save.cosmetics?.badges || [];
    if (!all.length) return '<p class="pnote">Noch kein Abzeichen. Erfolge schaltest du beim Fahren frei.</p>';
    return all.map((x) => `<button class="prbadge pick t${x.tier}" data-badge="${x.r.metric}" aria-pressed="${sel.includes(x.r.metric)}"><i>${x.z || AROMAN[x.tier - 1]}</i>${esc(x.r.name)}</button>`).join('');
  }
  function titlesHTML() {
    const list = ownedTitles(save), eq = save.cosmetics?.title || '';
    if (!list.length) return '<p class="pnote">Titel gibt es im Battle Pass, für besiegte Rivalen, ab Meisterschaftsstufe 5 und auf Erfolgsstufe V.</p>';
    return `<button class="prtitle" data-title="" aria-pressed="${!eq}">Ohne Titel</button>` + list.map((t) => `<button class="prtitle" data-title="${esc(t.key)}" aria-pressed="${t.key === eq}">${esc(t.text)}<small>${t.src}</small></button>`).join('');
  }
  /** eigenes Auto, wie es gebaut ist (autobild.js); solange es noch kein Bild gibt oder es nicht lädt, das Serienbild */
  function autoBild(ansicht, k = null) {
    const s = spiel && spiel.autobild ? spiel.autobild.quelle(ansicht, k) : { src: `assets/cars/${k || save.cars.selected}.webp`, key: k || save.cars.selected };
    return `<img class="autobild${s.echt ? ' echt' : ''}" data-autobild="${ansicht}" data-auto="${esc(s.key)}" src="${esc(s.src)}" alt="" decoding="async" onerror="this.onerror=()=>{this.style.visibility='hidden'};this.classList.remove('echt');this.src='assets/cars/'+this.dataset.auto+'.webp'">`;
  }
  function showcaseHTML() {
    const k = save.cars.selected, c = CARS.find((x) => x.key === k), M = masteryOf(save, k);
    if (!c) return '';
    return `<div class="pshow">${autoBild('vorn', k)}<span><small>Ausgewähltes Fahrzeug</small><b>${esc(c.name)}</b><em>Meisterschaft Stufe ${M.lvl}</em></span></div>`;
  }
  function bestCells() {
    const km = (m) => `${(Math.round((m || 0) / 100) / 10).toLocaleString('de-DE')} km`;
    const times = WORLD_IDS.map((w) => ttBest(save, w)).filter(Boolean).map((b) => b.time);
    const cells = [['Klassisch', fmt(save.best || 0)], ['Geisterfahrer', fmt(bestOf(save, 'geister') || 0)], ['Zeitrennen', times.length ? fmtTime(Math.min(...times)) : '–'],
      ['Distanz', km(save.stats.meters)], ['Längste Fahrt', km(save.stats.bestMeters)], ['Serie', `${save.daily?.best || 0} ${save.daily?.best === 1 ? 'Tag' : 'Tage'}`]];
    return cells.map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join('');
  }
  /** Bestwerte früherer Regeln: bleiben sichtbar, zählen aber nicht gegen die heutigen */
  const tagVon = (t) => (t ? new Date(t).toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const alteBest = () => [['klassisch', 'Klassisch'], ['geister', 'Geisterfahrer']].flatMap(([m, n]) => alteRekorde(save, m).filter((a) => a.best > 0).map((a) => ({ m, n, ...a })));
  function alteBestHTML() {
    const l = [...alteBest().map((a) => ({ n: a.n, tag: a.bis ? `bis ${tagVon(a.bis)}` : '', wert: fmt(a.best) })),
      ...ttAlt(save).filter((a) => WORLD_IDS.includes(a.world)).map((a) => ({ n: `Zeitrennen ${worldById(a.world).title}`, tag: a.date ? `vom ${tagVon(a.date)}` : '', wert: fmtTime(a.time) }))];
    if (!l.length) return '';
    return `<div class="palt"><h4>Nach früheren Regeln</h4><p>Die Wertung wurde überarbeitet. Diese Rekorde bleiben dir erhalten, neue Fahrten zählen getrennt.</p>
      <ul>${l.map((a) => `<li><span>${a.n}${a.tag ? `<small>${a.tag}</small>` : ''}</span><b>${a.wert}</b></li>`).join('')}</ul></div>`;
  }
  const screens = {
    diamanten: shopUI.screen,
    garage: {
      title: 'Garage',
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="phsym" id="phsym" hidden>${svg('car', 92)}<span>Demnächst verfügbar</span></div>
          <div class="carpanel">
            <div class="carfilt" id="carfilt" role="tablist" aria-label="Fahrzeuge filtern"><i class="cfind" aria-hidden="true"></i>${GF_TABS.map(([k, n]) => `<button role="tab" data-gf="${k}" aria-selected="false"><span class="cfn">${n}</span><span class="cfc"></span></button>`).join('')}</div>
            <div class="cfaktiv" id="cfaktiv" hidden><span></span><button data-leerweg="reset">Zurücksetzen</button></div>
            <div class="gneu" id="gneu" role="status" hidden></div>
            <div class="cfempty" id="cfempty" hidden></div>
            <div class="carrow">
              <button class="arrow l" aria-label="Voriges Auto">${svg('left', 26)}</button>
              <div class="carname" id="carname"></div>
              <button class="arrow r" aria-label="Nächstes Auto">${svg('right', 26)}</button>
            </div>
            <div class="carspec" id="carspec"></div>
            <div class="unlock" id="unlock"></div>
            <div class="carbtns"><button class="carbtn" id="carbtn"></button><button class="wishbtn" id="wishbtn" aria-pressed="false" aria-label="Als Wunschauto markieren">${svg('star', 22)}</button><button class="wishbtn fav" id="favbtn" aria-pressed="false" aria-label="Als Favorit markieren" hidden>${svg('heart', 22)}</button><button class="wishbtn tunego" id="tunego" aria-label="Dieses Auto tunen" hidden>${svg('tuning', 22)}<span>Tuning</span></button></div>
            <button class="trialbtn" id="trialbtn" hidden></button>
          </div>${gl.html()}`;
      },
      bind(body) {
        const btn = body.querySelector('#carbtn');
        const trialBtn = body.querySelector('#trialbtn');
        const wishBtn = body.querySelector('#wishbtn');
        const favBtn = body.querySelector('#favbtn');
        const dec = (n) => String(n).replace('.', ',');
        // Reihenfolge beim Blättern: Favoriten (gekaufte Autos) zuerst, dann alle anderen wie gewohnt
        const favs = () => (save.cars.favs ||= []);
        // Filter: Alle / Im Besitz / Nicht im Besitz – Besitz nach der bestehenden Spiellogik (carState), Probefahrten zählen nicht
        const gf = gl.g, gfSave = () => gl.sichern();
        const list = (f = gf.f) => gl.liste(f);
        const filt = body.querySelector('#carfilt'), empty = body.querySelector('#cfempty'), panel = body.querySelector('.carpanel');
        const paintFilt = () => {
          const cnt = gl.zahlen();
          filt.querySelectorAll('[data-gf]').forEach((b, n) => {
            const on = b.dataset.gf === gf.f;
            b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on));
            b.querySelector('.cfc').textContent = cnt[b.dataset.gf];
            b.setAttribute('aria-label', `${GF_TABS[n][1]}, ${cnt[b.dataset.gf]} ${cnt[b.dataset.gf] === 1 ? 'Fahrzeug' : 'Fahrzeuge'}`);
            if (on) filt.style.setProperty('--cfi', n);
          });
          const none = list().length === 0;
          empty.hidden = !none; panel.classList.toggle('cfnone', none);
          if (none) { const t = gl.leer(); empty.innerHTML = `${svg(t.icon, 30)}<b>${esc(t.titel)}</b><span>${esc(t.text)}</span><button class="carbtn go" data-leerweg="${t.knopf[0]}">${t.knopf[1]}</button>`; }
          const zus = gl.aktiv(), ca = body.querySelector('#cfaktiv');
          ca.hidden = !zus.length || none; ca.querySelector('span').textContent = zus.join(' · ');
          body.querySelectorAll('.arrow').forEach((a) => { a.disabled = list().length < 2; });
          if (none) queueMicrotask(() => { garage.empty(); body.querySelector('#phsym').hidden = true; });
        };
        const step = (d) => {
          const o = list(); if (!o.length) return;
          const at = o.indexOf(carIndex);
          show(at < 0 ? o[d > 0 ? 0 : o.length - 1] : o.at((at + d + o.length) % o.length), d);
        };
        filt.addEventListener('click', (e) => {
          const b = e.target.closest('[data-gf]'); if (!b || b.dataset.gf === gf.f) return;
          if (uebersicht()) gl.merkeRollen(); else gf.pos[gf.f] = VEHICLES[carIndex]?.key;
          gf.f = b.dataset.gf; gfSave();
          sound.play('tap', { gain: 0.5 });
          const o = list(), keyIdx = (k) => VEHICLES.findIndex((v) => v.key === k);
          // nie automatisch ausrüsten: nur die Anzeige wechselt (zuletzt gesehenes Auto dieses Filters, sonst das ausgewählte, sonst das erste)
          const pick = [carIndex, keyIdx(gf.pos[gf.f]), keyIdx(save.cars.selected)].find((i) => o.includes(i)) ?? o[0];
          paintFilt();
          if (uebersicht()) { gl.zeigen(true, VEHICLES[carIndex]?.key); return; }
          if (pick != null) show(pick, 0);
        });
        // Übersicht (Raster, Liste) oder Einzelansicht in 3D: Umschalter im Kopf, beim Rollen immer sichtbar
        const sec = body.querySelector('#gliste'), slot = screen.querySelector('.hslot'), hback = screen.querySelector('.hback');
        const uebersicht = () => !sec.hidden;
        slot.innerHTML = `<div class="gsicht" role="radiogroup" aria-label="Ansicht">${ANSICHTEN.map(([k, n, ic]) => `<button role="radio" data-gv="${k}" aria-label="${n}" title="${n}">${svg(ic, 21)}</button>`).join('')}</div>`;
        const ansicht = (an) => {
          (an ? sec.querySelector('.glplatz') : panel).prepend(filt);        // ein Besitzfilter, der mit der Ansicht umzieht
          body.classList.toggle('gueber', an);
          slot.querySelectorAll('[data-gv]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.gv === (an ? gf.ansicht : '3d'))));
          hback.hidden = an || !gDetail; hback.setAttribute('aria-label', 'Zurück zur Übersicht'); hback.onclick = gDetail ? zurUebersicht : null;
          gl.zeigen(an, VEHICLES[carIndex]?.key);
          paintFilt();
        };
        const zurUebersicht = () => { sound.play('tap', { gain: 0.35 }); gDetail = false; ansicht(true); };
        slot.firstChild.addEventListener('click', (e) => {
          const b = e.target.closest('[data-gv]'); if (!b) return;
          sound.play('tap', { gain: 0.4 });
          gDetail = false;
          if (b.dataset.gv === '3d') { gf.ansicht = '3d'; gfSave(); ansicht(false); einzeln(); return; }
          if (uebersicht()) gl.merkeRollen();
          gf.ansicht = b.dataset.gv; gfSave(); ansicht(true);
        });
        /** Einzelansicht mit einem Auto, das zum Filter passt */
        const einzeln = () => { const o = list(); if (o.length) show(o.includes(carIndex) ? carIndex : o[0], 0); };
        gl.bind(sec);
        glZeige = (i) => { gDetail = true; ansicht(false); show(i, 1); };
        glGeaendert = () => { paintFilt(); if (!uebersicht()) einzeln(); };
        panel.addEventListener('click', (e) => { const b = e.target.closest('[data-leerweg]'); if (b) { sound.play('tap', { gain: 0.4 }); gl.leerWeg(b.dataset.leerweg); } });
        const neuEl = body.querySelector('#gneu');
        const paintNeu = (key) => {
          if (gNeu && gNeu !== key) gNeu = null;
          neuEl.hidden = !gNeu;
          if (gNeu) neuEl.innerHTML = `${svg('check', 18)}<span>Gekauft und ausgewählt.</span>${gf.f === 'not' ? '<button data-zumneuen>Im Besitz ansehen</button>' : ''}`;
        };
        neuEl.addEventListener('click', (e) => {
          if (!e.target.closest('[data-zumneuen]') || !gNeu) return;
          const i = VEHICLES.findIndex((v) => v.key === gNeu);
          gf.f = 'own'; if (!gl.passtJetzt(i)) gl.zuruecksetzen(); gfSave();
          sound.play('tap', { gain: 0.5 }); show(i, 0);
        });
        const kmTxt = (m) => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 });
        const bar = (v, g) => `<div class="ubar"><i style="width:${Math.round(100 * Math.min(1, v / Math.max(1, g)))}%"></i></div>`;
        // Meisterschaft: Stufe, Fortschritt bis zur nächsten, nächste Belohnung, Meisterlack auf Stufe 10
        const masteryHTML = (v) => {
          const M = masteryOf(save, v.key), num = (x) => x.toLocaleString('de-DE', { maximumFractionDigits: 0 });
          const dots = MASTERY_KM.map((_, i) => { const l = i + 1; return l <= M.lvl ? '<i class="on"></i>' : l === M.lvl + 1 ? `<i class="cur" style="--p:${Math.round(M.frac * 100)}%"></i>` : '<i></i>'; }).slice(1).join('');
          return `<div class="mst">
              <div class="mh"><b>Meisterschaft · Stufe ${M.lvl}</b><span>${M.max ? 'Höchste Stufe' : `${num(M.into)} / ${num(M.need)} km`}</span></div>
              <div class="mdots">${dots}</div>
              ${M.max ? '' : `<div class="mn">Nächste Belohnung: <em>${M.next.name(v.name)}</em></div>`}</div>`;
        };
        const show = (i, dir) => {
          carIndex = (i + VEHICLES.length) % VEHICLES.length;
          const v = VEHICLES[carIndex];
          const st = carState(save, v.key);
          if (gl.passtJetzt(carIndex)) { gf.pos[gf.f] = v.key; gfSave(); }
          paintFilt(); paintNeu(v.key);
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
            u = masteryHTML(v);   // ausgewählt / Favorit zeigen schon die Knöpfe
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
          const isFav = favs().includes(v.key);
          favBtn.setAttribute('aria-pressed', String(isFav));
          favBtn.setAttribute('aria-label', isFav ? 'Favorit entfernen' : 'Als Favorit markieren');
          fit3d(body);
        };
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
            kaufDialog({ save, modal, closeModal, crTxt }, {
              titel: 'Kauf bestätigen', name: esc(v.name), ids: `car:${v.key}`, knopf: 'Kaufen',
              buche: (preis) => buyCar(save, v.key, preis),
              fertig: () => { selectCar(save, v.key); gNeu = v.key; sound.play('coins'); refresh(); onCar(); show(carIndex, 0); },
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
        carIndex = Math.max(0, VEHICLES.findIndex((v) => v.key === (focusKey || save.cars.selected)));
        const rueck = gRueck; gRueck = null;             // aus dem Shop zurück: Übersicht oder Einzelansicht wie vorher
        const direkt = !!focusKey && !(rueck && rueck.ueber);
        leaveHook = () => { if (uebersicht()) gl.merkeRollen(); };
        if (!gl.passtJetzt(carIndex)) {
          // ein bestimmtes Auto wurde angefragt (z. B. nach einer Lieferung): Filter öffnen; sonst das zuletzt gesehene Auto dieses Filters
          if (direkt) { if (!gl.inTab(gf.f, carIndex)) gf.f = 'all'; if (!gl.passtJetzt(carIndex)) gl.zuruecksetzen(); gfSave(); }
          else { const o = list(), r = VEHICLES.findIndex((v) => v.key === gf.pos[gf.f]); carIndex = o.includes(r) ? r : (o[0] ?? carIndex); }
        }
        focusKey = null;
        gDetail = rueck ? rueck.detail : direkt && gf.ansicht !== '3d';
        ansicht(gf.ansicht !== '3d' && !direkt);
        if (list().length) show(carIndex, 1);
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
        const rueck = tuneRueck; tuneRueck = null;
        let car = CARS.find((c) => c.key === (rueck ? rueck.car : tuneReturn && tuneCar ? tuneCar : tuneStart || save.cars.selected)) || CARS[0];
        tuneStart = null;
        let area = rueck ? rueck.area : tuneArea || 'motor';
        tuneReturn = false;
        let view = null;                          // angezeigte Stufe
        let lastArea = rueck ? rueck.lastArea : null;   // Leistungsbereich vor der Optik (Zurück-Pfeil)
        // Optik: Lack | Sticker (optikui.js) und Extras (Tönung, Unterboden, Kennzeichen)
        let osub = rueck ? rueck.osub : ocatStart ? 'extras' : (tuneOsub || 'lack');
        let ocat = rueck ? rueck.ocat : ocatStart || 'tint';
        ocatStart = null;
        const optik = createOptikUI({ save, garage, crTxt, esc, svg, modal, closeModal, sound, writeSave, refresh: () => { refresh(); paintWallets(); }, fit3d: () => fit3d(body), onApply: () => apply() });
        // Unterboden (Extras): eigener Bereich mit Farbkreis, Modi, Intensität; Kauf wie bisher einmal je Auto
        const glowUI = createGlowUI({ save, garage, crTxt, svg, modal, closeModal, sound, writeSave, refresh: () => { refresh(); paintWallets(); },
          onApply: () => apply(), price: OPTIK_PREIS.unterboden, carName: () => esc(car.name), carKey: () => car.key });
        let glowCust = null;
        leaveHook = () => { stopEsPreview(); tuneStand = null; optik.leave(); glowUI.leave(); garage.hold = false; garage.ziel = null; };
        tuneStand = () => ({ car: car.key, area, lastArea, view, osub, ocat, pick, kit: kitFor === car.key && kitDraft ? kitAussehen(kitDraft) : null, optik: optik.entwurf(), glow: glowUI.entwurf() });
        let custom, preview, t, pick;
        const btn = body.querySelector('#tubtn');
        const tb = body.querySelector('#tubody');
        const priceOf = (k) => OPTIK_PREIS[k];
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
          const sub = n === s.on ? 'Eingebaut' : n <= s.lvl ? 'Gekauft' : crTxt(stagePrice(car.key, a.key, n));
          return `<button class="stg ${cls}${n === view ? ' on' : ''}" data-n="${n}" aria-pressed="${n === view}"><b>${ROMAN[n]}</b><small>${n === 0 && n !== s.on ? 'Gratis' : sub}</small></button>`;
        };
        const effTable = (a, n) => {
          if (n === 0) return `<p class="tuinfo">Serienzustand: ${esc(a.info.toLowerCase())} gibt es ab Stufe I.</p>`;
          // Vorher/Nachher mit Differenzbalken (40 % Änderung = voller Balken), echte Werte aus tuning.js
          const num = (v) => { const m = /[−-]?\d+(?:[.,]\d+)?/.exec(String(v)); return m ? Number(m[0].replace('−', '-').replace(',', '.')) : null; };
          const k = (x, y) => { const a1 = num(x), b1 = num(y); if (a1 !== null && b1 !== null && a1 !== 0) return Math.abs(b1 - a1) / Math.abs(a1); if (b1 !== null && /%/.test(y)) return Math.abs(b1) / 100; if (b1 !== null && /mm/.test(y)) return Math.abs(b1) / 60; return 0; };
          const maxNote = t[a.key].lvl >= 3 ? '<p class="tuinfo tumax">Höchste Stufe erreicht. Alle Stufen bleiben gekauft und lassen sich jederzeit wechseln.</p>' : '';
          return `<table class="tueff"><tbody>${effectRows(a.key, car, n).map(([l, x, y]) => `<tr><th>${l}</th><td>${x}</td><td class="to">${y}</td></tr><tr class="tubar"><td colspan="3"><i style="--w:${Math.min(100, Math.round(k(x, y) / 0.4 * 100))}%"></i></td></tr>`).join('')}</tbody></table>${maxNote}`;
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
            tb.innerHTML = h;
            const preis = view ? stagePrice(car.key, a.key, view) : 0;
            if (view === s.on) { btn.innerHTML = `${svg('check', 18)}${view ? `Stufe ${ROMAN[view]} eingebaut` : 'Serie eingebaut'}`; btn.classList.add('own'); btn.disabled = true; }
            else if (view <= s.lvl) { btn.textContent = view ? `Stufe ${ROMAN[view]} einbauen` : 'Serie einbauen'; btn.classList.add('go'); }
            else if (view > s.lvl + 1) { btn.innerHTML = `${svg('lock', 18)}Erst Stufe ${ROMAN[s.lvl + 1]} kaufen`; btn.disabled = true; }
            else if (save.coins < preis) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${crTxt(preis - save.coins)}`; btn.disabled = true; }
            else { btn.innerHTML = `Stufe ${ROMAN[view]} kaufen · ${crTxt(preis)}`; btn.classList.add('buy'); }
            fit3d(body);
            return;
          }
          // Optik: Lack, Sticker (optikui.js) – Extras: Tönung, Unterboden, Kennzeichen (wie bisher je Auto)
          garage.lower(steerOf(t).lower);
          const tabs = `<div class="chips tusub otabs" role="tablist"><button class="oback" data-oback aria-label="Zurück zu Motor, Federung, Handling, Nitro">${svg('left', 18)}</button>${[['lack', 'Lack'], ['felgen', 'Felgen'], ['boost', 'Boost'], ['sticker', 'Sticker'], ['bodykit', 'Bodykit'], ['extras', 'Extras']].map(([k, n]) => `<button role="tab" data-osub="${k}" aria-selected="${k === osub}" class="${k === osub ? 'on' : ''}">${k === 'boost' ? svg('flame', 15) : ''}${n}</button>`).join('')}</div>`;
          if (osub === 'bodykit') { renderKit(tabs); return; }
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
            return `<button class="hornbtn${cur ? ' on' : ''}" data-px="${field}:${k}" ${ok ? '' : 'disabled'}>${ok ? dot : svg('lock', 18)}<span>${d.name}</span>${ok ? '' : `<small>Pass-Stufe ${REWARDS.findIndex((r) => JSON.stringify(r).includes(`"${k}"`)) + 1}</small>`}</button>`; }).join('')}</div>${hint}`;
          // Auspuffsound (Serie/Sport/Race) je Auto: erst „Übernehmen“ speichert; Sport/Race über Motor-Tuning freigeschaltet
          const esoundHTML = () => {
            const tt = tuneOf(save, car.key), lvl = (tt.motor && tt.motor.on) || 0, cur = custom.esound || 'serie';
            if (esPending == null || esFor !== car.key) { esPending = cur; esFor = car.key; }
            const modes = [['serie', 'Serie', 'Originalklang', 0], ['sport', 'Sport', 'Tiefer unter Last', 1], ['race', 'Race', 'Direkt und rau', 3]];
            return `${sub}<h4 class="esh">Auspuffsound</h4><div class="esound" role="radiogroup" aria-label="Auspuffsound">${modes.map(([k, n, d, need]) => {
              const ok = lvl >= need;
              return `<button role="radio" data-es="${k}" aria-checked="${esPending === k}" ${ok ? '' : 'disabled'}>${ok ? '' : svg('lock', 14)}<b>${n}</b><small>${ok ? d : `ab Motor Stufe ${need === 1 ? 'I' : 'III'}`}</small></button>`; }).join('')}</div>
              <div class="esrow"><button class="esplay" data-esplay>${svg('play', 16)}Anhören</button><button class="esapply" data-esapply ${esPending === cur ? 'hidden' : ''}>Übernehmen</button></div>
              <h4 class="esh">Effekt</h4>`;
          };
          if (ocat === 'smoke' || ocat === 'exhaust') {
            const burn = ownedK('start_burnout');
            tb.innerHTML = ocat === 'smoke'
              ? passList(SMOKES, 'smoke', 'smoke', `${burn ? `<div class="set row burnrow"><span>Burnout beim Start</span><button class="toggle" role="switch" aria-label="Burnout beim Start" data-burn aria-checked="${custom.burnout !== false}"><i></i></button></div>` : ''}<div class="carname small" id="optname">Farbiger Qualm bei Doppel-, Slalom-Manövern und Kontrollverlust</div>`)
              : esoundHTML() + passList(EXHAUSTS, 'exhaust', 'exhaust', '<div class="carname small" id="optname">Flammen beim Zünden und Ende von Nitro · Fehlzündungen knallen am Ende und in Race beim Gaswegnehmen</div>').replace(sub, '');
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
        // Bodykit: Auswahl nur in der Vorschau, „Übernehmen“ kauft fehlende Teile und speichert, „Abbrechen“ stellt zurück
        let kitDraft = null, kitFor = null;
        const kitKey = () => car.shape || car.key;
        const kitBild = (k) => JSON.stringify(kitPlan(kitKey(), k));                      // was am Auto wirklich zu sehen ist
        const kitSame = () => kitBild(kitDraft) === kitBild(custom.kit);
        const kitPreview = () => garage.preview({ ...selOf(custom), kit: kitAussehen(kitDraft) });
        let kitLaedt = null;
        const renderKit = (tabs) => {
          if (kitFor !== car.key || !kitDraft) { kitDraft = kitAussehen(custom.kit); kitFor = car.key; }
          const key = kitKey(), plan = kitPlan(key, kitDraft), da = car.model ? KIT_PARTS.filter((P) => kitVarianten(key, P.key).length) : [], nicht = KIT_PARTS.filter((P) => !da.includes(P));
          // Teiledatei schon beim Öffnen holen: Beim Antippen steht das Teil dann sofort am Auto
          const status = da.length ? kitStatus(key) : 'da';
          if (status !== 'da' && kitLaedt !== key) {
            kitLaedt = key;
            const neu = () => { if (tb.isConnected && area === 'optik' && osub === 'bodykit' && kitKey() === key) render(); };
            ladeTeile(key).then((ok) => { kitLaedt = null; if (!ok) spaeter(tb, key, neu); if (ok || status === 'laedt') neu(); });
          }
          const wahl = plan.map((q) => `${q.p}:${q.v}`).join(), sets = da.length ? kitSets(key) : [];
          const setHTML = sets.length < 2 ? '' : `<div class="kitsets" role="radiogroup" aria-label="Schnellauswahl">${sets.map((S) => {
            return `<button role="radio" data-kset="${S.key}" aria-checked="${S.on.map((p) => `${p}:${S.v[p]}`).join() === wahl}"><b>${S.name}</b></button>`; }).join('')}</div>`;
          const teile = da.map((P) => {
            const own = custom.kit.owned.includes(P.key), q = plan.find((x) => x.p === P.key);
            const knopf = (v, name) => `<button role="radio" data-kvar="${P.key}:${v}" aria-checked="${v === (q ? q.v : '')}">${name}</button>`;
            return `<section class="kitp" data-kpart="${P.key}"><h4><b>${P.name}</b><small class="${own ? 'own' : ''}">${own ? 'Im Besitz' : `${fmt(KIT_PREIS[P.key])} Münzen`}</small></h4>
              <div class="kitv" role="radiogroup" aria-label="${P.name}">${knopf('', 'Serie')}${kitVarianten(key, P.key).map((v) => knopf(v, KIT_VARIANTEN[v])).join('')}</div>
              ${q ? `<div class="kitf" role="radiogroup" aria-label="Oberfläche ${P.name}">${KIT_FINISHS.map(([f, n]) => `<button role="radio" data-kfin="${P.key}:${f}" aria-checked="${f === q.f}"><i class="kf-${f}"></i>${n}</button>`).join('')}</div>` : ''}</section>`;
          }).join('');
          const stand = status === 'da' ? '' : `<p class="kitnote" role="status">${status === 'laedt' ? 'Teile werden geladen …' : 'Die Teile sind gerade nicht erreichbar. Sie erscheinen, sobald du wieder online bist.'}</p>`;
          tb.innerHTML = `${tabs}<div class="kitwrap">${stand}${da.length ? `${setHTML}<div class="kitparts">${teile}</div>` : '<p class="kitnote">Für dieses Fahrzeug gibt es keine Bodykit-Teile.</p>'}
            ${da.length && nicht.length ? `<p class="kitnote">Für dieses Modell nicht verfügbar: ${nicht.map((P) => P.name).join(', ')}.</p>` : ''}
            <p class="kitnote">Ein Kauf schaltet alle Varianten und Oberflächen des Teils frei. Nur Optik: Fahrverhalten und Trefferfläche bleiben unverändert.</p>
            ${kitSame() ? '' : '<button class="kitcancel" data-kcancel>Abbrechen</button>'}</div>`;
          const cost = plan.filter((q) => !custom.kit.owned.includes(q.p)).reduce((n, q) => n + KIT_PREIS[q.p], 0);
          btn.className = 'carbtn'; btn.disabled = false;
          if (kitSame()) { btn.innerHTML = `${svg('check', 18)}Übernommen`; btn.classList.add('own'); btn.disabled = true; }
          else if (cost > save.coins) { btn.textContent = `Zu wenig Münzen · ${fmt(cost)}`; btn.disabled = true; }
          else { btn.textContent = cost ? `Übernehmen · ${fmt(cost)} Münzen` : 'Übernehmen'; btn.classList.add('go'); }
          kitPreview();
          fit3d(body);
        };
        /** Teil wählen (v leer = Serie), Oberfläche bleibt; ohne eigene Wahl gilt die Standardoberfläche der Variante */
        const kitWaehle = (p, v) => {
          kitDraft.on = kitDraft.on.filter((x) => x !== p);
          if (v) { kitDraft.on.push(p); kitDraft.v[p] = v; }
        };
        /** Vorschau auf das Fahrzeugende drehen, an dem das Teil sitzt: Heck, Seite oder Front */
        const KIT_BLICK = { wing: 0.55, diff: 0.4, wide: 0.85, skirts: 1.25, lip: 2.6, hood: 2.6 };
        const applyKit = () => {
          if (!kitDraft || kitSame()) return;
          const cust = custom, draft = kitAussehen(kitDraft), on = kitPlan(kitKey(), draft).map((q) => q.p), neu = on.filter((p) => !cust.kit.owned.includes(p));
          const uebernehmen = () => {
            const k = cust.kit, m = { ...k.m };
            for (const p of on) delete m[p];                             // Standardoberfläche steht nicht im Entwurf: eine früher gewählte darf nicht wieder durchkommen
            cust.kit = sanitizeKit({ owned: [...k.owned, ...neu], on, v: { ...k.v, ...draft.v }, m: { ...m, ...draft.m } });
            pflegeKit(cust);
            writeSave(save);
          };
          const zeigen = () => { apply(); refresh(); paintWallets(screen); resetPreview(); render(); };
          if (!neu.length) { uebernehmen(); sound.play('tap', { gain: 0.7 }); zeigen(); return; }
          const ids = neu.map((p) => `kit:${p}:${car.key}`);
          kaufDialog({ save, modal, closeModal, crTxt }, {
            titel: 'Bodykit', name: esc(car.name), ids, knopf: 'Kaufen',
            vor: `<ul class="bliste">${neu.map((p) => `<li><span>${KIT_PARTS.find((x) => x.key === p).name}</span><b>${crTxt(KIT_PREIS[p])}</b></li>`).join('')}</ul>`,
            buche: (preis) => { const r = zahle(save, ids, preis); if (r.ok) uebernehmen(); return r; },
            fertig: () => { sound.play('coins'); zeigen(); },
          });
        };
        body.querySelector('.cats').addEventListener('click', (e) => {
          const b = e.target.closest('button[data-area]');
          if (!b) return;
          stopEsPreview();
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
          const es = e.target.closest('[data-es]'), ep = e.target.closest('[data-esplay]'), ea = e.target.closest('[data-esapply]');
          if (!ep) stopEsPreview();
          if (es && !es.disabled) { esPending = es.dataset.es; render(); sound.play('tap', { gain: 0.4 }); return; }
          if (ep) {
            stopEsPreview();
            esStop = sound.enginePreview(car.key, esPending || 'serie', { pops: custom.exhaust === 'exhaust_backfire' && esPending === 'race' });
            return;
          }
          if (ea) { custom.esound = esPending; writeSave(save); sound.play('tap', { gain: 0.6 }); render(); return; }
          const ks = e.target.closest('[data-kset]'), kv = e.target.closest('[data-kvar]'), kf = e.target.closest('[data-kfin]');
          if (ks) { kitDraft = kitAussehen(kitSets(kitKey()).find((x) => x.key === ks.dataset.kset)); if (kitDraft.on.length) garage.blick(KIT_BLICK.wing); render(); sound.play('tap', { gain: 0.4 }); return; }
          if (kv) { const [p, v] = kv.dataset.kvar.split(':'); kitWaehle(p, v); garage.blick(KIT_BLICK[p]); render(); sound.play('tap', { gain: 0.4 }); return; }
          if (kf) { const [p, f] = kf.dataset.kfin.split(':'); kitDraft.m[p] = f; garage.blick(KIT_BLICK[p]); render(); sound.play('tap', { gain: 0.4 }); return; }
          if (e.target.closest('[data-kcancel]')) { kitDraft = kitAussehen(custom.kit); resetPreview(); render(); sound.play('tap', { gain: 0.4 }); return; }
          if (e.target.closest('[data-oback]')) {
            optik.leave(); garage.hold = false;
            area = tuneArea = lastArea || 'motor'; view = null; resetPreview(); render(); sound.play('tap', { gain: 0.4 }); return;
          }
          const os = e.target.closest('button[data-osub]');
          if (os && osub === 'bodykit' && os.dataset.osub !== 'bodykit') { kitDraft = null; garage.ziel = null; resetPreview(); }   // Vorschau verwerfen
          if (os) {
            if (os.dataset.osub === 'extras' && osub !== 'extras') optik.leave();
            osub = tuneOsub = os.dataset.osub;
            pick = custom[ocat] ? custom[ocat].sel : null;
            render(); sound.play('tap', { gain: 0.4 }); return;
          }
          if (area === 'optik' && osub !== 'extras' && optik.click(e)) return;
          const sb = e.target.closest('button[data-n]');
          if (sb) { view = Number(sb.dataset.n); render(); sound.play('tap', { gain: 0.4 }); return; }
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
          if (area === 'optik' && osub === 'bodykit') { applyKit(); return; }
          if (area === 'optik' && osub !== 'extras') { optik.button(); return; }
          if (area === 'optik' && osub === 'extras' && ocat === 'glow') { glowUI.button(); return; }
          if (area !== 'optik') {
            const a = areaOf(area), s = t[area];
            if (view <= s.lvl) { if (installStage(save, car.key, area, view)) { sound.play('tap', { gain: 0.6 }); apply(); render(); } return; }
            if (view !== s.lvl + 1) return;
            // Preis und Wirkung vor dem Kauf, abgebucht wird erst nach Bestätigung (einmal)
            const key = car.key, ar = area, n = view;
            kaufDialog({ save, modal, closeModal, crTxt }, {
              titel: `${a.name} Stufe ${ROMAN[n]}`, name: esc(car.name), vor: effTable(a, n), ids: `tune:${key}:${ar}:${n}`, knopf: 'Kaufen',
              buche: (preis) => buyStage(save, key, ar, n, preis),
              fertig: () => { sound.play('coins'); view = t[ar].lvl < 3 ? t[ar].lvl + 1 : t[ar].on; refresh(); apply(); render(); },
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
            const cat = SHOP_CATS.find((c) => c.key === ocat), item = pick, id = `optik:${ocat}:${item}:${car.key}`;
            kaufDialog({ save, modal, closeModal, crTxt }, {
              titel: `${cat.name}: ${esc(optionOf(ocat, item)[1])}`, name: esc(car.name), ids: id, knopf: 'Kaufen',
              buche: (preis) => {
                if (slot.owned.includes(item)) return { ok: false };
                const r = zahle(save, id, preis);
                if (r.ok) { slot.owned.push(item); slot.sel = item; writeSave(save); }
                return r;
              },
              fertig: () => { sound.play('coins'); refresh(); apply(); render(); },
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
          stopEsPreview();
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
        if (rueck && rueck.car === car.key) {
          view = rueck.view; pick = rueck.pick;
          if (rueck.kit) { kitDraft = rueck.kit; kitFor = car.key; }
          optik.setzeEntwurf(rueck.optik);
          if (rueck.glow && area === 'optik' && osub === 'extras' && ocat === 'glow') { glowUI.enter(custom); glowCust = custom; glowUI.setzeEntwurf(rueck.glow); }
        }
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
    pass: passUI,
    showroom: {
      title: 'Showroom',
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="shtop" id="shtop"></div>
          <div class="shtools" id="shtools" hidden></div>
          <div class="carpanel shpanel" id="shpanel"><div class="shload"><i></i><span>Showroom lädt …</span></div></div>`;
      },
      bind(body) {
        // Zurück: in die Bestenliste (bzw. das Menü, aus dem der Showroom kam), gleicher Reiter und Scrollstand
        { const hb = screen.querySelector('.hback'), f = showFrom || { name: 'liste', scroll: [] };
          hb.hidden = false; hb.setAttribute('aria-label', f.name === 'liste' ? 'Zurück zur Bestenliste' : 'Zurück');
          hb.onclick = () => { sound.play('tap', { gain: 0.35 }); showFrom = null; open(f.name, { back: true }); const sc = f.scroll; [0, 60, 400, 900, 1500].forEach((ms) => setTimeout(() => { if (openName === f.name) putScroll(sc); }, ms)); }; }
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
        const mein = driver === String(save.profile.driverId), WAHL = `<button class="carbtn go wide srknopf" data-srwahl>${svg('car', 18)}Auto auswählen</button>`;
        const fail = (msg) => { if (my !== showReq) return; panel.innerHTML = `<div class="shmsg">${svg('car', 40)}<p>${msg}</p>${mein ? WAHL : ''}</div>`; fit3d(body); };
        const modClick = (e) => {   // Melden/Blockieren (Elemente werden bei jedem Öffnen neu angelegt)
          if (e.target.closest('[data-srwahl]')) { sound.play('tap', { gain: 0.4 }); showroomAuswahl(); return; }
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
          if (!sh) return fail(r.me ? 'Du hast noch kein Fahrzeug ausgestellt. Such dir eins deiner Autos aus.' : 'Dieser Spieler hat noch kein Fahrzeug ausgestellt.');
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
            ${mein ? WAHL : ''}<p class="sherr" id="sherr" hidden></p>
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
              <div class="shst"><span>Rekord</span><b>${fmt(r.best || 0)}</b></div>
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
          let night = false, ugOn = true, boostT = null, showMotor = null;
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
            else if (k === 'boost') { clearTimeout(boostT); garage.boostPreview(true); if (showMotor) showMotor(0.1); showMotor = sound.boostprobe(sh.car).stop; boostT = setTimeout(() => garage.boostPreview(false), 2600); }
            else if (k === 'engine') {
              if (showMotor) showMotor(0.1);
              const mo = sound.standmotor(sh.car, { gain: 0.9, dauer: 3.6 }); showMotor = mo.stop; mo.rev(0.75, 1.5);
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
    welten: {
      title: 'Strecke wählen',
      body() {
        const cur = worldById(save.world).id;
        return `<div class="scroll wlist" role="radiogroup" aria-label="Strecke">${WORLD_IDS.map((id) => {
          const W = WORLDS[id], on = id === cur;
          return `<button class="wcard${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-world="${id}" style="background-image:url('assets/menus/welten/${id}.webp')">
              <span class="wpx"><small>${W.region}</small><b>${W.title}</b><em>${W.landmarks}</em></span>
              <i class="wck" aria-hidden="true">${on ? svg('check', 16) : svg('right', 22)}</i></button>`;
        }).join('')}</div>`;
      },
      bind(body) {
        body.addEventListener('click', (e) => {
          const b = e.target.closest('#screenbody [data-world]');
          if (!b || openName !== 'welten') return;
          sound.play('tap', { gain: 0.5 });
          if (onWorld) onWorld(b.dataset.world);
          showWorld();
          if (worldBack) { worldBack = false; open('zeitrennen'); } else close();
        });
      },
    },
    erfolge: {
      title: 'Erfolge',
      body() {
        // neu: eben erreicht oder noch nicht in der Freischaltung gezeigt
        const jetzt = onErfolge ? onErfolge() : [], fresh = new Set([...jetzt.map((x) => x.row.metric), ...unlockQ(save).map((x) => (/^a:ho\.([a-z]+)\./.exec(x.id) || [])[1]).filter(Boolean)]);
        const n = achvCount(save), f = (v, unit) => (unit === 'm' ? `${(v / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 })} km` : Math.floor(v).toLocaleString('de-DE'));
        const rowHTML = (r) => {
          const S = rowState(save, r);
          const tierTxt = S.tier ? AROMAN[S.tier - 1] : '–';
          const ms = r.th.map((t, i) => { const got = save.achv.got[r.ids[i]]; return `<li class="${got ? 'ok' : ''}"><i class="abadge t${i + 1}${got ? '' : ' off'}">${AROMAN[i]}</i><span>${esc(r.targets[i])}</span><small>${got ? `${svg('check', 14)}${new Date(got).toLocaleDateString('de-DE')}` : i === S.tier ? `${f(S.v, r.unit)} / ${f(t, r.unit)}` : ''}</small></li>`; }).join('');
          return `<li class="arow${S.done ? ' done' : ''}${fresh.has(r.metric) ? ' new' : ''}">
              <button class="ahead" aria-expanded="false"><i class="abadge t${Math.max(1, S.tier)}${S.tier ? '' : ' off'}">${tierTxt}</i>
                <span class="atx"><b>${esc(r.name)}</b><small>${S.done ? 'Alle Stufen erreicht · Titel freigeschaltet' : `Stufe ${AROMAN[S.tier] || 'I'}: ${esc(r.targets[S.tier])}`}</small>
                <span class="abar"><i style="width:${Math.round(S.frac * 100)}%"></i></span></span>
                <span class="anum">${S.done ? svg('check', 18) : `${f(S.v, r.unit)}<em>/ ${f(S.next, r.unit)}</em>`}</span></button>
              <div class="adet" hidden><ol>${ms}</ol><p>Belohnung je Stufe: Abzeichen ${AROMAN.join(' · ')} · Stufe V zusätzlich Titel „${esc(r.name)}“</p></div></li>`;
        };
        return `<div class="scroll achv">
            <div class="atotal"><b>${n}</b><span>von ${TOTAL} Erfolgen</span><div class="abar big"><i style="width:${Math.round(100 * n / TOTAL)}%"></i></div></div>
            ${CATEGORIES.map((c) => `<h3 class="th">${c}</h3><ol class="arows">${ACHV_ROWS.filter((r) => r.cat === c).map(rowHTML).join('')}</ol>`).join('')}
          </div>`;
      },
      bind(body) {
        body.addEventListener('click', (e) => {
          const h = e.target.closest('.ahead');
          if (!h) return;
          const d = h.nextElementSibling, on = d.hidden;
          d.hidden = !on; h.setAttribute('aria-expanded', String(on));
          sound.play('tap', { gain: 0.3 });
        });
      },
    },
    zeitrennen: {
      title: 'Zeitrennen',
      body() {
        const W = worldById(save.world), bt = ttBest(save, W.id), car = CARS.find((c) => c.key === TT.loaner), own = !!loadOwnGhost(ttKey(W.id));
        const steps = Array.from({ length: TT.gates + 1 }, (_, i) => `<li class="${i === TT.gates ? 'fin' : ''}">${i === TT.gates ? svg('flag', 16) : PINS}<span>${i + 1} km</span></li>`).join('');
        return `<div class="scroll ttprep">
            <div class="tthero" style="background-image:url('assets/menus/welten/${W.id}.webp')"><small>${W.region} / ${TT.lengthM / 1000} km</small><b>${W.title}<i>.</i></b></div>
            <div class="ttrow"><span class="ttico">${CLOCK}</span><span><b>Startzeit</b><small>Vier Zwischentore geben je ${TT.bonusS} s</small></span><strong>${TT.startS} s</strong></div>
            <ol class="ttroute" aria-label="Streckenverlauf: Tore bei 1 bis 4 km, Ziel bei 5 km">${steps}</ol>
            <h3 class="ttsub">Startaufstellung</h3>
            <div class="ttrow"><span class="ttico">${svg('garage', 20)}</span><span><b>${car ? car.name : 'Leihwagen'}</b><small>Einheitswagen · Serie</small></span><strong>${car ? car.vmax : ''} km/h</strong></div>
            <div class="ttrow"><span class="ttico gold">${svg('liste', 20)}</span><span><b>Deine Bestzeit</b><small>Ohne Nitro, Rettung und Extras</small></span><strong>${bt ? fmtTime(bt.time) : '–'}</strong></div>
            <button class="ttrow ttlink" data-tw><span class="ttico">${PIN_ICON}</span><span><b>Strecke wechseln</b><small>${W.title}</small></span>${svg('right', 20)}</button>
            <h3 class="ttsub">Gegner</h3>
            <div class="ttghosts" role="radiogroup" aria-label="Gegner im Zeitrennen">
              <button class="ttrow ttopt" role="radio" data-g="none"><span class="ttico">${svg('clock', 20)}</span><span><b>Ohne Geist</b><small>Allein gegen die Uhr</small></span><i class="ttradio"></i></button>
              ${own ? `<button class="ttrow ttopt" role="radio" data-g="own"><span class="ttico cyan">${svg('car', 20)}</span><span><b>Deine Bestzeit</b><small>Fährt als Geist mit</small></span><strong>${bt ? fmtTime(bt.time) : ''}</strong><i class="ttradio"></i></button>` : ''}
              <div id="ttfr">${save.profile.token && save.profile.name ? '<p class="ttwait">Geteilte Fahrten von Freunden werden geladen …</p>' : '<p class="ttwait">Gib dir im Fahrerprofil einen Namen, dann können Freunde dir Fahrten als Geist schicken.</p>'}</div>
            </div>
            ${own && save.profile.token && save.profile.name ? `<button class="ttrow ttlink" data-share><span class="ttico">${svg('profile', 20)}</span><span><b>Bestzeit an Freunde senden</b><small>Du wählst, wer sie sehen darf</small></span>${svg('right', 20)}</button>` : ''}
            <button class="ttstart" data-tt>Zeitrennen starten</button>
          </div>`;
      },
      bind(body) {
        body.querySelector('[data-tw]').addEventListener('click', () => { sound.play('tap', { gain: 0.4 }); worldBack = true; open('welten'); });
        const W = worldById(save.world), key = ttKey(W.id), group = body.querySelector('.ttghosts'), bt = ttBest(save, W.id);
        if (ttChoice && ttChoice.key !== key) ttChoice = null;                       // Geist gehört zu einer anderen Strecke
        const mark = () => group.querySelectorAll('.ttopt').forEach((o) => {
          const on = ttChoice ? (o.dataset.g === ttChoice.kind && (o.dataset.g !== 'friend' || o.dataset.id === ttChoice.id)) : o.dataset.g === 'none';
          o.setAttribute('aria-checked', String(on));
        });
        group.addEventListener('click', (e) => {
          const o = e.target.closest('.ttopt');
          if (!o) return;
          sound.play('tap', { gain: 0.4 });
          ttChoice = o.dataset.g === 'none' ? null : { kind: o.dataset.g, id: o.dataset.id || null, name: o.dataset.name || null, key };
          mark();
        });
        mark();
        // Geteilte Fahrten von Freunden: Liste nur für diese Konfiguration; Fehler blockieren die Fahrt nie
        const fr = body.querySelector('#ttfr');
        if (save.profile.token && save.profile.name) {
          const late = new Promise((_, rej) => setTimeout(() => rej(new Error('zeit')), 4000));
          Promise.race([rpcOnline('autobahn_ghost_list', { p_player: save.profile.pid, p_secret: save.profile.token, p_key: key }), late]).then((list) => {
            if (!fr.isConnected) return;
            list = (Array.isArray(list) ? list : []).filter((g) => g && g.id && !blockedSet().has(String(g.by && g.by.id)));
            if (ttChoice && ttChoice.kind === 'friend' && !list.some((g) => g.id === ttChoice.id)) { ttChoice = null; mark(); }      // zurückgezogen oder blockiert
            if (!list.length) { fr.innerHTML = '<p class="ttwait">Noch keine geteilte Fahrt eines Freundes auf dieser Strecke.</p>'; return; }
            fr.innerHTML = list.map((g) => {
              const t = g.time / 1000, d = bt ? t - bt.time : null, nm = (g.by && g.by.name) || 'Freund';
              return `<button class="ttrow ttopt" role="radio" data-g="friend" data-id="${esc(g.id)}" data-name="${esc(nm)}"><span class="ttico cyan">${svg('profile', 20)}</span><span><b>${esc(nm)}</b><small>${d === null ? 'Geteilte Fahrt' : `${fmtDelta(d)} zu deiner Bestzeit`}</small></span><strong>${fmtTime(t)}</strong><i class="ttradio"></i></button>`;
            }).join('');
            mark();
          }).catch((e) => {
            if (!fr.isConnected) return;
            fr.innerHTML = `<p class="ttwait">${e && e.status === 404 ? 'Geteilte Fahrten sind auf dem Server noch nicht eingerichtet.' : 'Geteilte Fahrten gerade nicht erreichbar. Du kannst trotzdem fahren.'}</p>`;
            if (ttChoice && ttChoice.kind === 'friend') { ttChoice = null; mark(); }
          });
        }
        const sh = body.querySelector('[data-share]');
        if (sh) sh.addEventListener('click', () => { sound.play('tap', { gain: 0.4 }); if (onShareGhost) onShareGhost(W.id); });
        body.querySelector('[data-tt]').addEventListener('click', (e) => {
          const b = e.currentTarget;
          if (b.disabled) return;
          sound.play('tap', { gain: 0.7 });
          b.disabled = true; b.textContent = ttChoice ? 'Leihwagen und Geist laden …' : 'Leihwagen lädt …';      // höchstens 6 s
          if (onTimeTrial) onTimeTrial(ttChoice);
        });
      },
    },
    aufgaben: { ...aufg.tasks, bind(body) { aufg.tasks.bind(body); verpasstZeigen(body); } },
    tagesbelohnung: aufg.calendar,
    liste: {
      title: 'Bestenliste',
      body() {
        return `<div class="scroll">
            <div class="seg lbseg" role="tablist"><button data-t="week">Woche</button><button data-t="all">Gesamt</button><button data-t="friends">Freunde</button><button data-t="tt">Zeitrennen</button><button data-t="show">Showroom</button><button data-t="mine">Meine</button></div>
            <div class="lbsub" id="lbsub" hidden><div class="seg"><button data-s="week">Diese Woche</button><button data-s="all">Gesamt</button></div><button class="carbtn wide alt" id="lbmysr">${svg('car', 18)}Mein Showroom</button></div>
            <div class="lbsub" id="lbfm" hidden><div class="seg"><button data-fm="klassisch">Klassisch · Punkte</button><button data-fm="geister">Geisterfahrer · Punkte</button></div></div>
            <div class="lbsub" id="lbtt" hidden><div class="seg lbworlds">${WORLD_IDS.map((w) => `<button data-tw="${w}">${worldById(w).title}</button>`).join('')}</div><div class="seg"><button data-ts="all">Gesamt · Zeit</button><button data-ts="friends">Freunde · Zeit</button></div></div>
            <div id="lbpod"></div><button class="carbtn wide alt" id="lbme" hidden>Meine Position zeigen</button>
            <form class="lbfind" id="lbfind"><input type="search" inputmode="search" maxlength="20" placeholder="Fahrer suchen: #12345678 oder Name" aria-label="Fahrer suchen"><button type="submit" aria-label="Suchen">${svg('search', 18)}</button></form>
            <ol class="rows ranks lb" id="lb"></ol>
            <div id="lbown" role="status" hidden></div>
            <div id="lbjoin"></div>
          </div>`;
      },
      bind(body) {
        if (!lbTw) lbTw = worldById(save.world).id;
        const lb = body.querySelector('#lb'), join = body.querySelector('#lbjoin'), pod = body.querySelector('#lbpod'), meBtn = body.querySelector('#lbme'), own = body.querySelector('#lbown');
        let req = 0;
        /** feste Zeile „Dein Platz“ (Woche, Gesamt): x = { rank, score, km }, rank null = hinter den geladenen, x null = keine gewertete Runde */
        const zeigePlatz = (x, t, geladen) => {
          own.hidden = false;
          own.innerHTML = x ? `<span class="lbop">Dein Platz <b>${x.rank ? fmt(x.rank) : `hinter ${geladen}`}</b></span><span class="rn">${fmt(x.score)}</span>${x.km == null ? '' : `<span class="rv">${String(x.km).replace('.', ',')} km</span>`}`
            : `<span class="lbop">Dein Platz <b>–</b></span><span class="lbon">${t === 'week' ? 'Diese Woche noch keine gewertete Runde' : 'Noch keine gewertete Runde'}</span>`;
        };
        meBtn.addEventListener('click', () => { const m = body.querySelector('#lbpod .me, #lb li.me'); if (m) { m.scrollIntoView({ block: 'center', behavior: reducedMotion(save) ? 'auto' : 'smooth' }); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); } });
        // Freunde (Punkte je Modus) und Zeitrennen (Zeit je Strecke): getrennt sortiert, Server-Funktionen aus der Migration
        const showSocial = async (t, id) => {
          const p = save.profile;
          if (!p.token || !p.name) { lb.innerHTML = '<li class="empty">Gib dir im Fahrerprofil einen Namen, dann siehst du hier deine Freunde und Zeitrennen.</li>'; return; }
          lb.innerHTML = '<li class="empty">Lädt …</li>';
          const auth = { p_player: p.pid, p_secret: p.token };
          let rows;
          try {
            if (t === 'friends') {
              const list = await rpcOnline('autobahn_friends_board', auth);
              const k = lbFm === 'geister' ? 'gbest' : 'best';
              rows = (Array.isArray(list) ? list : []).filter((r) => (r[k] || 0) > 0 || r.me).sort((a, b) => (b[k] || 0) - (a[k] || 0)).map((r) => ({ ...r, val: (r[k] || 0) > 0 ? fmt(r[k]) : '–' }));
            } else {
              const key = ttKey(lbTw);
              const list = lbTs === 'friends' ? await rpcOnline('autobahn_tt_friends', { ...auth, p_key: key }) : await rpcOnline('autobahn_tt_board', { p_key: key, p_limit: 50 });
              rows = (Array.isArray(list) ? list : []).map((r) => ({ ...r, me: r.me || r.id === p.driverId, val: fmtTime(r.time / 1000) }));
            }
          } catch (e) {
            if (id === req) lb.innerHTML = `<li class="empty">${e.status === 404 ? 'Diese Liste ist auf dem Server noch nicht eingerichtet.' : 'Liste gerade nicht erreichbar (offline?)'}</li>`;
            return;
          }
          if (id !== req) return;
          rows = rows.filter((r) => notBlocked({ driver: r.id, driver_id: r.id }));
          const mit = Math.min(3, rows.filter((r) => r.val !== '–').length); pod.innerHTML = podiumHTML(rows.slice(0, mit));     // ohne Rekord kein Podestplatz
          lb.innerHTML = rows.length ? rows.map((r, i) => i < mit ? '' : `<li class="lbbn bn-${safeCos(r.cos).b} ${r.me ? 'me' : ''}" data-p="${esc(r.id)}"><span class="rk">${r.val === '–' ? '–' : i + 1}</span>${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<span class="rname">${esc(r.name)}<small>${esc(carName(r.car))}</small></span><span class="rn">${r.val}</span></li>`).join('')
            : `<li class="empty">${t === 'friends' ? 'Noch keine Freunde mit Rekord. Füge Freunde über das Menü hinzu.' : 'Auf dieser Strecke hat noch niemand eine Zeit gemeldet.'}</li>`;
          meBtn.hidden = !rows.some((r) => r.me);
        };
        const markSeg = (sel, attr, v) => body.querySelectorAll(`${sel} [data-${attr}]`).forEach((b) => b.setAttribute('aria-selected', String(b.dataset[attr] === v)));
        const markAll = () => { markSeg('#lbfm', 'fm', lbFm); markSeg('#lbtt', 'tw', lbTw); markSeg('#lbtt', 'ts', lbTs); };
        markAll();
        body.querySelector('#lbfm').addEventListener('click', (e) => { const b = e.target.closest('[data-fm]'); if (b) { lbFm = b.dataset.fm; markAll(); sound.play('tap', { gain: 0.35 }); show('friends'); } });
        body.querySelector('#lbtt').addEventListener('click', (e) => { const b = e.target.closest('[data-tw],[data-ts]'); if (!b) return; if (b.dataset.tw) lbTw = b.dataset.tw; else lbTs = b.dataset.ts; markAll(); sound.play('tap', { gain: 0.35 }); show('tt'); });
        const show = async (t) => {
          lbTab = t;
          body.querySelectorAll('.lbseg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));   // nur die Hauptreiter: Unterfilter behalten ihre Markierung
          const id = ++req;
          join.innerHTML = save.profile.name ? '' : '<button class="carbtn go wide" id="lbname">Namen wählen, um mitzumachen</button>';
          const jb = join.querySelector('#lbname');
          if (jb) jb.addEventListener('click', () => open('profil'));
          body.querySelector('#lbsub').hidden = t !== 'show';
          body.querySelector('#lbfm').hidden = t !== 'friends';
          body.querySelector('#lbtt').hidden = t !== 'tt';
          pod.innerHTML = ''; meBtn.hidden = own.hidden = true;
          if (t === 'friends' || t === 'tt') { await showSocial(t, id); return; }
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
            const alt = alteBest().filter((a) => a.m === 'klassisch' && (a.runs || []).length);
            lb.innerHTML += alt.map((a) => `<li class="lbalt">Nach früheren Regeln${a.bis ? ` · bis ${tagVon(a.bis)}` : ''}</li>${a.runs.map((r, i) => `<li class="alt"><span class="rk">${i + 1}</span><span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km ?? '–').replace('.', ',')} km</span></li>`).join('')}`).join('');
            return;
          }
          lb.innerHTML = '<li class="empty">Lädt …</li>';
          try {
            const roh = await board(t), list = roh.filter(notBlocked);
            if (id !== req) return;
            const isMe = (r) => (r.driver_id ? r.driver_id === save.profile.driverId : r.player === save.profile.pid);
            pod.innerHTML = podiumHTML(list.map((r) => ({ id: r.driver_id || r.player, name: r.name, avatar: r.avatar, cos: r.cos, car: r.car, val: fmt(r.score) })));
            lb.innerHTML = list.length ? list.map((r, i) => i < 3 ? '' : `<li class="lbbn bn-${safeCos(r.cos).b} ${isMe(r) ? 'me' : ''}" data-p="${esc(r.driver_id || r.player)}">
                <span class="rk">${i + 1}</span>${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<span class="rname">${esc(r.name)}<small>${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}${esc(carName(r.car))}</small></span>
                <span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km).replace('.', ',')} km</span></li>`).join('')
              : `<li class="empty">${t === 'week' ? 'Diese Woche ist noch niemand gefahren – sei der Erste!' : 'Noch keine Einträge – sei der Erste!'}</li>`;
            const ich = list.findIndex(isMe);
            meBtn.hidden = ich < 0;
            // eigener Platz: steht er nicht in der geladenen Liste, kennt ihn nur der Server; ohne Antwort bleibt die Zeile weg
            if (ich >= 0) zeigePlatz({ rank: ich + 1, score: list[ich].score, km: list[ich].km }, t, roh.length);
            else if (save.profile.name && save.profile.token) eigenerPlatz(save, t, roh.length).then((x) => { if (id === req) zeigePlatz(x, t, roh.length); }).catch(() => {});
          } catch {
            if (id === req) lb.innerHTML = '<li class="empty">Bestenliste gerade nicht erreichbar (offline?)</li>';
          }
        };
        body.querySelector('.lbseg').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) { show(b.dataset.t); sound.play('tap', { gain: 0.4 }); } });
        pod.addEventListener('click', (e) => { const c = e.target.closest('[data-p]'); if (c && /^[1-9][0-9]{7}$/.test(c.dataset.p)) { sound.play('tap', { gain: 0.4 }); openShowroom(c.dataset.p); } });
        const sub = body.querySelector('#lbsub .seg');
        const markSub = () => sub.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.s === lbShow)));
        markSub();
        body.querySelector('#lbmysr').addEventListener('click', meinShowroom);
        sub.addEventListener('click', (e) => { const b = e.target.closest('button[data-s]'); if (b) { lbShow = b.dataset.s; markSub(); show('show'); } });
        // Suche: erst beim Absenden (keine Anfrage je Tastendruck)
        body.querySelector('#lbfind').addEventListener('submit', async (e) => {
          e.preventDefault();
          const q = e.target.querySelector('input').value.trim();
          if (q.replace(/[^0-9a-zäöüß]/gi, '').length < 2) return;
          const id = ++req;
          own.hidden = true;
          lb.innerHTML = '<li class="empty">Sucht …</li>';
          try {
            const list = (await findDrivers(q)).filter(notBlocked);
            if (id !== req) return;
            lb.innerHTML = list.length ? list.map((r) => `<li class="lbbn bn-${safeCos(r.cos).b}" data-p="${esc(r.driver)}">${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}
                <span class="rname">${esc(r.name)}<small>#${esc(r.driver)}</small></span><span class="rv">${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}</span></li>`).join('')
              : '<li class="empty">Kein öffentliches Fahrerprofil gefunden.</li>';
          } catch { if (id === req) lb.innerHTML = '<li class="empty">Zum Suchen anderer Fahrerprofile benötigst du eine Internetverbindung.</li>'; }
        });
        // Einträge auch per Tastatur öffnen
        new MutationObserver(() => lb.querySelectorAll('li[data-p]:not([tabindex])').forEach((li) => { li.tabIndex = 0; })).observe(lb, { childList: true });
        lb.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('li[data-p]')) e.target.click(); });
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
            ${badgesHTML()}
            <div class="pquick"><button class="achbtn" id="pach">${svg('badge', 22)}<span><b>Erfolge</b><small>${achvCount(save)} von ${TOTAL}</small></span>${svg('right', 20)}</button>
            <button class="achbtn" id="pfriends">${svg('profile', 22)}<span><b>Freunde</b><small>1v1 und Vergleich</small></span>${svg('right', 20)}</button></div>
            <button class="achbtn" id="pshow">${svg('car', 22)}<span><b>Mein Showroom</b><small>Auto auswählen und ansehen</small></span>${svg('right', 20)}</button>
            <button class="carbtn wide alt" id="pcopy">Fahrer-ID #${esc(save.profile.driverId)} kopieren</button>
            ${showcaseHTML()}
            <h3 class="th">Persönliche Bestwerte</h3>
            <div class="pbest">${bestCells()}</div>
            ${alteBestHTML()}
            <h3 class="th">Titel</h3>
            <div class="prtitles">${titlesHTML()}</div>
            <h3 class="th">Abzeichen im Profil <span class="thsub">– bis zu drei</span></h3>
            <div class="prbadges">${badgePick()}</div>
            <h3 class="th">Banner &amp; Rahmen</h3>
            <div class="cosrow" data-kind="banner">${cosTiles('banner')}</div>
            <div class="cosrow" data-kind="frame">${cosTiles('frame')}</div>
            <p class="cosinfo" id="cosinfo">Tippe auf ein Banner oder einen Rahmen.</p>
            <h3 class="th">Events</h3>
            <div class="evlist">${evOverview()}</div>
            <h3 class="th">Fahrstatistiken <span class="thsub">– ${showroomOf(save).priv.profile ? 'Fahrten, Kilometer und Rekorde sehen andere Fahrer' : 'dein Profil ist nicht öffentlich'}</span></h3>
            ${row('Gefahrene Kilometer', km(st.meters))}${row('Fahrten', (st.runs || 0).toLocaleString('de-DE'))}
            ${row('Höchstgeschwindigkeit', `${Math.round(st.topSpeed || 0)} km/h`)}${row('Längste Fahrt', km(st.bestMeters))}
            ${row('Rekord', Math.round(save.best || 0).toLocaleString('de-DE'))}
            ${row('Knappe Überholmanöver', ((st.knapp || 0) + (st.haarscharf || 0)).toLocaleString('de-DE'))}
            
            ${row('Spielzeit', mins >= 60 ? `${Math.floor(mins / 60)} Std. ${mins % 60} Min.` : `${mins} Min.`)}
            <h3 class="th">Fahrzeuge</h3>
            ${row('Eigene Fahrzeuge', `${save.cars.owned.length} von ${playable.length}`)}
            <div class="sbar"><i style="width:${Math.round(100 * save.cars.owned.length / Math.max(1, playable.length))}%"></i></div>
            ${row('Meistgefahren', cm ? esc(name(cm[0])) : '–', cm ? km(cm[1]) : '')}
            ${row('Ausgewählt', esc(name(save.cars.selected)))}
            <h3 class="th">Münzen <span class="thsub">– nur für dich</span></h3>
            ${row('Insgesamt verdient', crTxt(st.coinsEarned || 0))}${row('Insgesamt ausgegeben', crTxt(st.coinsSpent || 0), since)}
            ${row('Aktuelles Guthaben', crTxt(save.coins))}
            <button class="carbtn wide alt" id="psettings">${svg('settings', 18)}Einstellungen</button>
          </div>`;
      },
      bind(body) {
        fillCard(body, plateOf(save));
        body.querySelector('#pach').addEventListener('click', () => { sound.play('tap', { gain: 0.4 }); open('erfolge'); });
        body.querySelector('#pshow').addEventListener('click', meinShowroom);
        body.querySelector('#pfriends').addEventListener('click', () => { sound.play('tap', { gain: 0.4 }); close(); if (onDuel) onDuel(); });
        body.querySelector('.prtitles').addEventListener('click', (e) => {
          const b = e.target.closest('[data-title]');
          if (!b) return;
          save.cosmetics.title = b.dataset.title || null;
          writeSave(save); pushProfile(save).catch(() => {}); renderChip(); sound.play('tap', { gain: 0.5 });
          open('profil', { back: true });
        });
        body.querySelector('.prbadges').addEventListener('click', (e) => {
          const b = e.target.closest('[data-badge]');
          if (!b) return;
          const list = Array.isArray(save.cosmetics.badges) ? save.cosmetics.badges.slice() : [];
          const k = b.dataset.badge, i = list.indexOf(k);
          if (i >= 0) list.splice(i, 1); else if (list.length < 3) list.push(k); else { sound.play('tap', { gain: 0.3, rate: 0.8 }); return; }
          save.cosmetics.badges = list;
          writeSave(save); pushProfile(save).catch(() => {}); sound.play('tap', { gain: 0.5 });
          open('profil', { back: true });
        });
        body.querySelector('#pplatebtn').addEventListener('click', () => { plateFrom = 'profil'; open('plate'); });
        body.querySelectorAll('[data-pframe]').forEach((b) => b.addEventListener('click', () => {
          if (b.disabled) return;
          save.plateFrame = b.dataset.pframe || null;
          writeSave(save); onCar(); sound.play('tap', { gain: 0.5 }); open('profil');
        }));
        body.querySelector('#psettings').addEventListener('click', () => open('settings'));
        body.querySelector('#pcopy').addEventListener('click', async (e) => {
          try { await navigator.clipboard.writeText(save.profile.driverId); e.target.textContent = 'Fahrer-ID kopiert'; } catch { e.target.textContent = `Fahrer-ID: ${save.profile.driverId}`; }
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
    modus: {
      title: 'Modus wählen',
      body() {
        const m = save.mode === 'geister' || save.mode === 'zeit' ? save.mode : 'klassisch', W = worldById(save.world);
        const bt = ttBest(save, W.id);
        const cards = [
          { k: 'klassisch', eye: 'Höchstpunktzahl', n: 'Klassisch', d: 'Überhole, weiche aus und halte deine Serie.', img: 'assets/menus/tunnel.webp', rec: bestOf(save, 'klassisch') ? fmt(bestOf(save, 'klassisch')) : null },
          { k: 'geister', eye: 'Gegenverkehr', n: 'Geisterfahrer', d: 'Finde die Lücke im Gegenverkehr.', img: 'assets/menus/gegenverkehr.webp', rec: bestOf(save, 'geister') ? fmt(bestOf(save, 'geister')) : null },
          { k: 'zeit', eye: `${TT.lengthM / 1000} km · ${TT.gates + 1} Tore`, n: 'Zeitrennen', d: 'Erreiche das Ziel vor Ablauf der Zeit.', img: `assets/menus/welten/${W.id}.webp`, rec: bt ? fmtTime(bt.time) : null },
          { k: 'duel', eye: 'Live · 3 Runden', n: '1v1 gegen Freunde', d: 'Ihr fahrt gleichzeitig mit demselben Verkehr.', img: 'assets/menus/duell.webp', rec: null },
        ];
        return `<div class="scroll modecards" role="radiogroup" aria-label="Spielmodus">${cards.map((c, i) => `<button class="modecard" role="radio" data-mode="${c.k}" aria-checked="${c.k === m}" style="--i:${i};background-image:linear-gradient(90deg,rgba(9,10,15,.92) 0%,rgba(9,10,15,.55) 55%,rgba(9,10,15,.15) 100%),url('${c.img}')">
            <small>${c.eye}</small><b>${c.n}</b><span>${c.d}</span>${c.rec ? `<em>${c.k === 'zeit' ? 'Bestzeit' : 'Rekord'} ${c.rec}</em>` : ''}<i class="mck" aria-hidden="true">${c.k === m ? svg('check', 16) : svg('right', 18)}</i></button>`).join('')}</div>`;
      },
      bind(body) {
        body.querySelector('.modecards').addEventListener('click', (e) => {
          const b = e.target.closest('[data-mode]');
          if (!b) return;
          sound.play('tap', { gain: 0.45 });
          const k = b.dataset.mode;
          if (k === 'duel') { close(); if (onDuel) onDuel(); return; }
          if (k !== save.mode && onMode) onMode(k);
          if (k === 'zeit') open('zeitrennen'); else close();
        });
      },
    },
    mehr: {
      title: 'Menü',
      body() {
        const t = (k, ic, n, d) => `<button class="qtile" data-q="${k}">${ic}<b>${n}</b><small>${d}</small></button>`;
        return `<div class="scroll"><div class="qgrid">
          ${t('shop', svg('cart', 26), 'Shop', 'Nitro, Diamanten, Pakete')}
          ${t('freunde', svg('profile', 26), 'Freunde', '1v1, Vergleich, geteilte Fahrten')}
          ${t('erfolge', svg('badge', 26), 'Erfolge', '105 Abzeichen und Titel')}
          ${t('profil', svg('profile', 26), 'Fahrerprofil', 'Banner, Rahmen, Kennzeichen')}
          ${t('welten', svg('flag', 26), 'Strecke wählen', worldById(save.world).title)}
          ${t('postfach', icoS(MAIL_I), 'Postfach', 'Neuigkeiten und Geschenke')}
          ${t('settings', svg('settings', 26), 'Einstellungen', 'Grafik, Sound, Steuerung, Konto')}
          ${IOS_APP ? '' : t('code', svg('gift', 26), 'Code einlösen', 'Geschenkcode eingeben')}
        </div></div>`;
      },
      bind(body) {
        body.querySelector('.qgrid').addEventListener('click', (e) => {
          const b = e.target.closest('[data-q]');
          if (!b) return;
          sound.play('tap', { gain: 0.4 });
          const q = b.dataset.q;
          if (q === 'shop') { close(); shopUI.openTab('nitro'); } else if (q === 'freunde') { close(); if (onDuel) onDuel(); } else if (q === 'code') redeemDialog(); else open(q);
        });
      },
    },
    postfach: {
      title: 'Postfach',
      body() {
        const items = mailItems(save), unread = items.filter((x) => !x.read && !x.claimed).length, W = worldById(save.world), fm = friendMailCached();
        const fmtD = (d) => { const t = d ? new Date(d) : null; return t && !isNaN(t) ? t.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }) : ''; };
        const carName = (k) => (CARS.find((c) => c.key === k) || {}).name || esc(k);
        const giftSum = (g) => [g.coins ? `${fmt(g.coins)} Münzen` : '', g.diamonds ? `${fmt(g.diamonds)} Diamanten` : '', ...(g.cars || []).map(carName), ...(g.items || []).map((x) => (x.startsWith('pass:') ? 'Premium-Pass' : x.startsWith('banner:') ? 'Banner' : 'Rahmen'))].filter(Boolean).join(' · ') || 'Belohnung';
        const wName = (key) => worldById(String(key || '').split('|')[0]).title;
        const row = (x) => {
          let ic = svg('info', 22), title = x.title, sub = '', text = x.text || '', act = '';
          if (x.kind === 'gift') { ic = svg('gift', 22); title = x.claimed ? 'Geschenk angesehen' : 'Geschenk'; sub = giftSum(x.gift); act = `<p class="mstate">${!x.claimed ? 'Schon gutgeschrieben' : x.gift.seit ? 'Gutgeschrieben' : 'Angesehen'} am ${fmtD(x.date)}</p>${x.claimed ? '' : `<button class="carbtn go mact" data-claim="${esc(x.gift.tx)}">Ansehen</button>`}`; }
          else if (x.kind === 'friend') { ic = svg('profile', 22); title = 'Freundschaftsanfrage'; sub = `${esc(x.friend.name)} möchte mit dir befreundet sein`; act = '<button class="carbtn mact" data-friends>Zur Freundesliste</button>'; }
          else if (x.kind === 'ghost') { ic = svg('flag', 22); title = `${esc(x.ghost.by && x.ghost.by.name || 'Freund')} hat dir eine Fahrt geschickt`; sub = `${wName(x.ghost.key)} · ${fmtTime(x.ghost.time / 1000)}`; act = `<button class="carbtn go mact" data-race="${esc(x.ghost.id)}">Dagegen fahren</button>`; }
          else { ic = x.kind === 'system' ? svg('info', 22) : svg('star', 22); sub = x.kind === 'system' ? 'Hinweis' : 'Neuigkeit'; title = esc(title); if (x.act && screens[x.act.screen]) act = `<button class="carbtn mact" data-goto="${esc(x.act.screen)}">${esc(x.act.label)}</button>`; }
          return `<li class="mrow${x.read || x.claimed ? '' : ' unread'}" data-id="${esc(x.id)}">
              <button class="mhead" aria-expanded="false">${ic}<span><b>${title}</b><small>${sub}</small></span><time>${fmtD(x.kind === 'friend' ? x.friend.at : x.date)}</time></button>
              <div class="mbody" hidden>${text ? `<p>${esc(text)}</p>` : ''}${act}</div></li>`;
        };
        const note = fm.err === 'profil' ? 'Gib dir im Fahrerprofil einen Namen, dann siehst du hier Freundschaftsanfragen und geteilte Fahrten.' : fm.err === 'setup' ? 'Freundesnachrichten sind auf dem Server noch nicht eingerichtet.' : fm.err === 'offline' ? 'Freundesnachrichten gerade nicht erreichbar.' : '';
        return `<div class="scroll">
            <div class="mhero" style="background-image:linear-gradient(180deg,rgba(9,10,15,.1),rgba(9,10,15,.85)),url('assets/menus/welten/${W.id}.webp')"><small>Fahrerpost</small><b>${unread ? `${unread} ungelesen` : 'Alles gelesen'}<i>.</i></b></div>
            <h3 class="th">Nachrichten</h3>
            <ul class="mlist">${items.map(row).join('')}</ul>
            ${note ? `<p class="pnote">${note}</p>` : ''}
          </div>`;
      },
      bind(body) {
        loadFriendMail(save).then(() => { if (openName === 'postfach' && !body.querySelector('.mrow .mbody:not([hidden])')) { const st = body.querySelector('.scroll')?.scrollTop || 0; body.innerHTML = screens.postfach.body(); screens.postfach.bind2(body); const sc = body.querySelector('.scroll'); if (sc) sc.scrollTop = st; } paintMailDot(); }).catch(() => {});
        screens.postfach.bind2(body);
      },
      bind2(body) {
        body.querySelector('.mlist')?.addEventListener('click', (e) => {
          const li = e.target.closest('.mrow');
          if (!li) return;
          const head = e.target.closest('.mhead');
          if (head) {
            const bd = li.querySelector('.mbody'), on = bd.hidden;
            bd.hidden = !on; head.setAttribute('aria-expanded', String(on));
            sound.play('tap', { gain: 0.3 });
            if (on && markRead(save, li.dataset.id)) { li.classList.remove('unread'); writeSave(save); paintMailDot(); const n = mailUnread(save), z = body.querySelector('.mhero b'); if (z) z.firstChild.data = n ? `${n} ungelesen` : 'Alles gelesen'; }
            return;
          }
          const claim = e.target.closest('[data-claim]');
          if (claim) {
            if (claim.disabled) return;
            claim.disabled = true; claim.textContent = 'Wird geöffnet …';   // gutgeschrieben ist es schon beim Eintreffen; doppeltes Tippen: nur eine Lieferung
            sound.play('tap', { gain: 0.5 });
            close();
            if (onMail) onMail({ kind: 'gift', tx: claim.dataset.claim });
            return;
          }
          if (e.target.closest('[data-friends]')) { close(); if (onDuel) onDuel(); return; }
          const race = e.target.closest('[data-race]');
          if (race) {
            const g = friendMailCached().ghosts.find((x) => x.id === race.dataset.race);
            if (!g) return;
            const wid = String(g.key).split('|')[0];
            if (onMode && save.mode !== 'zeit') onMode('zeit');
            if (onWorld && save.world !== wid) onWorld(wid);
            ttChoice = { kind: 'friend', id: g.id, name: (g.by && g.by.name) || 'Freund', key: g.key };
            open('zeitrennen');
            return;
          }
          const go = e.target.closest('[data-goto]');
          if (go) open(go.dataset.goto);
        });
      },
    },
    settings: {
      title: 'Einstellungen',
      body() {
        const s = save.settings;
        const ac = accState();
        const tabs = [['grafik', 'Grafik'], ['sound', 'Sound'], ['steuerung', 'Steuerung'], ['konto', 'Konto']];
        const tg = (id, on, label, sub = '') => `<div class="set row"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><button id="${id}" class="toggle" role="switch" aria-checked="${on}" aria-label="${label}"><i></i></button></div>`;
        const seg = (id, val, opts) => `<div class="setseg" role="radiogroup" id="${id}" aria-label="${id === 'setgfx' ? 'Grafikdetails' : 'Bedienung während der Fahrt'}">${opts.map(([k, n]) => `<button role="radio" data-v="${k}" aria-checked="${k === val}">${n}</button>`).join('')}</div>`;
        const panes = {
          grafik: `<h3 class="th">Grafik</h3>
            <div class="set"><span class="setl">Grafikdetails<small>Niedrig: weniger Deko, keine Schatten und Spiegelungen, geringere Auflösung</small></span>${seg('setgfx', s.gfx, [['auto', 'Automatisch'], ['hoch', 'Hoch'], ['niedrig', 'Niedrig']])}</div>
            ${tg('setrefl', s.reflect, 'Spiegelungen', s.gfx === 'niedrig' ? 'bei niedriger Grafik aus' : 'Lack, Glas und nasse Fahrbahn')}
            ${tg('setmotion', reducedMotion(save), 'Bewegung reduzieren', s.motion === null ? 'folgt der Systemeinstellung' : 'ohne Kamerafahrten, Lichtimpulse und Zählanimationen')}`,
          sound: `<h3 class="th">Sound</h3>
            <div class="set"><label for="setsound">Sound <output id="setsoundv">${s.sound} %</output></label><input id="setsound" type="range" min="0" max="100" step="5" value="${s.sound}"></div>
            <div class="set"><label for="setmusic">Musik <output id="setmusicv">${s.music} %</output></label><input id="setmusic" type="range" min="0" max="100" step="5" value="${s.music}"></div>
            ${Object.entries(KLANGGRUPPEN).map(([k, g]) => `<div class="set"><label for="setk_${k}">${g.name} <output id="setk_${k}v">${s.klang[k]} %</output></label><input id="setk_${k}" data-klang="${k}" type="range" min="0" max="100" step="5" value="${s.klang[k]}"></div>`).join('')}
            ${tg('setvib', s.vibration, 'Vibration')}`,
          steuerung: `<h3 class="th">Steuerung</h3>
            ${tg('setcam', s.camStable, 'Stabilisierte Kamera', 'weniger Wackeln und Neigung')}
            <div class="set"><span class="setl">Bedienung während der Fahrt<small>Seite von Nitro und Hupe, Tacho gegenüber</small></span>${seg('sethud', s.hud, [['rechts', 'Rechtshändig'], ['links', 'Linkshändig']])}</div>
            <h3 class="th">Hilfen</h3>
            <div id="tutrows"><button class="set row giftrow" id="settutdrive">${svg('right', 22)}<span>Fahrt-Tutorial wiederholen</span><i aria-hidden="true">${svg('right', 18)}</i></button>
            <button class="set row giftrow" id="settuttour">${svg('right', 22)}<span>Menü-Tour wiederholen</span><i aria-hidden="true">${svg('right', 18)}</i></button></div>`,
          konto: `<h3 class="th">Konto</h3>
            ${wieder.zeile()}${acc.visible() ? `<button class="set row giftrow accrow" id="setacc">${svg('profile', 22)}<span>${ac.label}<small>${ac.sub}</small></span><i aria-hidden="true">${svg('right', 18)}</i></button>` : ''}<button class="set row giftrow" id="setblocked">${svg('lock', 22)}<span>Blockierte Spieler<small>${(save.blocked || []).length} blockiert</small></span><i aria-hidden="true">${svg('right', 18)}</i></button>${IOS_APP ? '' : `<button class="set row giftrow" id="setgift">${svg('gift', 22)}<span>Code einlösen</span><i aria-hidden="true">${svg('right', 18)}</i></button>`}
            <h3 class="th">Privatsphäre</h3>
            ${[['profile', 'Öffentliches Profil'], ['showroom', 'Showroom sichtbar'], ['plate', 'Kennzeichen anzeigen'], ['stats', 'Fahrzeugstatistiken anzeigen']].map(([k, n]) => `<div class="set row">
              <span>${n}</span><button class="toggle" role="switch" aria-label="${n}" data-priv="${k}" aria-checked="${showroomOf(save).priv[k]}"><i></i></button></div>`).join('')}
            <p class="pnote setnote">Dein Kennzeichen wird nur übertragen, wenn „Kennzeichen anzeigen“ an ist. Sonst sehen andere ein neutrales Schild.</p>`,
        };
        return `<div class="settabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${k === setTab}">${n}</button>`).join('')}</div>
          <div class="scroll setpane" role="tabpanel">${panes[setTab] || panes.grafik}</div>`;
      },
      bind(body) {
        const q = (sel) => body.querySelector(sel);
        body.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
          if (b.dataset.tab === setTab) return;
          setTab = b.dataset.tab; sound.play('tap', { gain: 0.35 }); open('settings', { back: true });
        }));
        const pref = (k, v) => { save.settings[k] = v; writeSave(save); if (onPrefs) onPrefs(k); };
        q('#setwied')?.addEventListener('click', () => wieder.zeigen());
        q('#setacc')?.addEventListener('click', () => accountDialog());
        q('#setgift')?.addEventListener('click', () => redeemDialog());
        q('#setblocked')?.addEventListener('click', () => blockedDialog());
        q('#settutdrive')?.addEventListener('click', () => onTutorial && onTutorial('drive'));
        q('#settuttour')?.addEventListener('click', () => onTutorial && onTutorial('tour'));
        body.querySelectorAll('[data-priv]').forEach((b) => b.addEventListener('click', () => {
          const on = b.getAttribute('aria-checked') !== 'true';
          b.setAttribute('aria-checked', String(on));
          setPrivacy(save, b.dataset.priv, on);
          sound.play('tap', { gain: 0.4 });
        }));
        body.querySelectorAll('.setseg').forEach((g) => g.addEventListener('click', (e) => {
          const b = e.target.closest('[data-v]');
          if (!b) return;
          g.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
          sound.play('tap', { gain: 0.35 });
          pref(g.id === 'setgfx' ? 'gfx' : 'hud', b.dataset.v);
        }));
        const flip = (id, key, fn) => { const t = q(id); if (t) t.addEventListener('click', () => { const on = t.getAttribute('aria-checked') !== 'true'; t.setAttribute('aria-checked', String(on)); sound.play('tap', { gain: 0.35 }); fn(on); }); };
        flip('#setrefl', 'reflect', (on) => pref('reflect', on));
        flip('#setcam', 'camStable', (on) => pref('camStable', on));
        flip('#setmotion', 'motion', (on) => { pref('motion', on); const sm = q('#setmotion')?.closest('.set')?.querySelector('small'); if (sm) sm.textContent = 'ohne Kamerafahrten, Lichtimpulse und Zählanimationen'; });
        const r = q('#setsound');
        r?.addEventListener('input', () => { save.settings.sound = Number(r.value); q('#setsoundv').textContent = `${r.value} %`; onSettings(); });
        body.querySelectorAll('[data-klang]').forEach((x) => x.addEventListener('input', () => { save.settings.klang[x.dataset.klang] = Number(x.value); q(`#${x.id}v`).textContent = `${x.value} %`; onSettings(); }));
        const mu = q('#setmusic');
        mu?.addEventListener('input', () => { save.settings.music = Number(mu.value); q('#setmusicv').textContent = `${mu.value} %`; onSettings(); });
        const v = q('#setvib');
        v?.addEventListener('click', () => {
          save.settings.vibration = !save.settings.vibration;
          v.setAttribute('aria-checked', String(save.settings.vibration));
          onSettings();
          if (save.settings.vibration && navigator.vibrate) navigator.vibrate(30);
        });
      },
    },
  };

  // ---------- Guthaben → Shop und exakt zurück ----------
  // Genau ein Rückweg (kein Verlauf): Herkunftsmenü mit Scrollstand; Reiterwechsel im Shop ändern ihn nicht.
  let shopBack = null;
  function grabScroll() {
    const body = $('#screenbody'), all = [body, ...body.querySelectorAll('*')], out = [];
    all.forEach((e, i) => { if (e.scrollTop > 0 || e.scrollLeft > 0) out.push([i, e.scrollTop, e.scrollLeft]); });
    return out;
  }
  function putScroll(list) {
    const body = $('#screenbody'), all = [body, ...body.querySelectorAll('*')];
    list.forEach(([i, t, l]) => { const e = all[i]; if (e) { e.scrollTop = t; e.scrollLeft = l; } });
  }
  function dropShopBack() { const b = shopBack; shopBack = null; if (b && b.kind === 'ext' && b.drop) b.drop(); }
  /** Rückkehr aus dem Shop ins Ausgangsmenü (Schließen oder Zurück) */
  function shopGoBack() {
    const b = shopBack; shopBack = null;
    if (!b) return false;
    if (b.kind === 'screen') {
      if (b.car) { focusKey = b.car; gRueck = b.gar; }   // Garage: dasselbe Fahrzeug und dieselbe Ansicht wie vor dem Shop
      tuneRueck = b.tune;                          // Tuning: dasselbe Auto, dieselbe Stufe, derselbe Reiter
      open(b.name, { back: true });
      const sc = b.scroll;
      putScroll(sc); requestAnimationFrame(() => { putScroll(sc); setTimeout(() => putScroll(sc), 60); }); if (b.name === 'liste') { const el = $('#screenbody .scroll'); let v = el.scrollTop; for (const ms of [400, 900, 1500]) setTimeout(() => { if (el.isConnected && el.scrollTop === v) { putScroll(sc); v = el.scrollTop; } }, ms); }   // Liste lädt erst nach; wer selbst rollt, bleibt dort
    } else { close(); b.restore(); paintWallets(); }
    return true;
  }
  /** Tipp auf Münzen oder Diamanten in einer Guthabenleiste */
  function walletNav(tab, btn) {
    if (btn.closest('#idleinfo') && !$('#title').classList.contains('show')) return;   // während der Fahrt keine Shop-Aktion
    sound.play('tap', { gain: 0.35 });
    if (openName === 'diamanten') { shopUI.openTab(tab); return; }                    // im Shop nur den Reiter wechseln
    const ext = btn.closest('#rivals, #duel');
    if (ext && extBack[ext.id]) {
      const h = extBack[ext.id];
      ext.hidden = true;
      shopBack = { kind: 'ext', restore: () => { ext.hidden = false; }, drop: () => { ext.hidden = false; h.close(); } };
      shopUI.openTab(tab);
      return;
    }
    shopUI.openTab(tab);     // aus einem Vollbild-Menü: open('diamanten') merkt sich die Herkunft
  }
  const extBack = {};        // Menüs außerhalb von #screen (Rivalen, 1v1): { close() }
  function registerExtMenu(id, h) { extBack[id] = h; }

  function open(name, opt = {}) {
    if (name === 'diamanten' && openName && openName !== 'diamanten' && !shopBack) {
      shopBack = { kind: 'screen', name: openName, scroll: grabScroll(), car: openName === 'garage' && VEHICLES[carIndex] ? VEHICLES[carIndex].key : null,
        gar: openName === 'garage' ? { ueber: !$('#gliste').hidden, detail: gDetail } : null, tune: openName === 'tuning' && tuneStand ? tuneStand() : null };
    } else if (name !== 'diamanten' && !opt.back) dropShopBack();
    runLeave();
    if (openName === 'showroom' && name !== 'showroom') leaveShowroom();
    if (openName === 'tuning' || openName === 'garage') syncShowroom(save);
    if (name !== 'aufgaben' && name !== 'tagesbelohnung') verpasstWeg();
    const s = screens[name], rolle = name === 'profil' && openName === 'profil' ? grabScroll() : null;      // Titel, Abzeichen, Rahmen gewählt: Stelle behalten
    openName = name;
    garage.nitroPreview(false);
    if (name !== 'plate') plateCar = null;
    screen.className = `open s-${name}${name === 'garage' || name === 'tuning' || name === 'showroom' ? ' view3d' : ''}`;
    // Guthaben: gemeinsame Leiste im Kopf unter dem Titel, in jedem Menü (keine eigenen Kopien in den Seiten)
    screen.querySelector('.hslot').innerHTML = '';
    { const hb = screen.querySelector('.hback'); hb.hidden = true; hb.onclick = null; }
    stage.classList.add('menu');
    $('#screentitle').textContent = s.title;
    paintWallets(screen);
    // frisches Element je Öffnen: Klick-Handler einer früheren Seite (z. B. Streckenwahl) dürfen nicht in anderen Menüs weiterlaufen
    const old = $('#screenbody'), keepScroll = old.scrollTop, body = old.cloneNode(false);
    body.classList.remove('gueber');      // Garagen-Übersicht blendet sonst Tafel und Drehfläche der nächsten Seite aus
    old.replaceWith(body);
    body.innerHTML = s.body();
    body.scrollTop = keepScroll;
    if (!opt.quiet) onOpen(name);
    if (s.bind) s.bind(body); if (rolle) putScroll(rolle);
    const tab = name === 'plate' ? (plateCar ? 'garage' : 'profil') : name === 'settings' ? 'profil' : name === 'tuning' ? 'garage' : name === 'showroom' ? 'liste' : name === 'tagesbelohnung' ? 'aufgaben' : name;
    bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sheet === tab));
  }
  function close() {
    stopEsPreview(); esPending = null;
    runLeave();
    if (!openName) return;
    if (openName === 'diamanten') dropShopBack();
    if (openName === 'showroom') leaveShowroom();
    if (openName === 'tuning' || openName === 'garage') syncShowroom(save);
    verpasstWeg();
    openName = null;
    screen.className = ''; worldBack = false;      // Streckenwahl ohne Auswahl verlassen: der Rückweg ins Zeitrennen gilt nicht weiter
    stage.classList.remove('menu');
    $('#screenbody').innerHTML = '';
    bar.querySelectorAll('button').forEach((b) => b.classList.remove('on'));
    onClose();
  }
  bar.addEventListener('click', (e) => {
    if (e.target.closest('button[data-rv]')) { sound.play('tap', { gain: 0.35 }); if (onRivals) onRivals(); return; }
    const b = e.target.closest('button[data-sheet]');
    if (!b) return;
    if (b.dataset.sheet === 'pass') passUI.openFresh();
    if (openName === b.dataset.sheet) close(); else open(b.dataset.sheet);
    sound.play('tap', { gain: 0.35 });
  });
  screen.querySelector('.x').addEventListener('click', () => { if (openName === 'diamanten' && shopGoBack()) return; close(); });

  // ---------- Fenster, Fokus und „Zurück“ (ebenen.js) ----------
  let spiel = null;                                 // { state, tut, pauseRun } aus main.js, sobald alles aufgebaut ist
  const fahrtLaeuft = () => { const g = spiel; return !!(g && g.state && g.state.mode !== 'idle'); };
  ebenen = createEbenen({
    stage,
    schliessen: {
      '#modal': () => modalAb(),
      // erst ein Blatt innerhalb der Seite (Pass, Shop), dann die Unterseite, dann das Menü
      '#screen': () => {
        const blatt = [...screen.querySelectorAll('.bpov,.shov')].find((o) => !o.hidden), hb = screen.querySelector('.hback');
        if (blatt) blatt.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        else if (!hb.hidden) hb.click(); else screen.querySelector('.x').click();
      },
      '.hoc': () => crashView.zurueck(),
    },
    fahrt: {
      aktiv: fahrtLaeuft,
      zurueck() {
        const g = spiel;
        if (!fahrtLaeuft()) return false;
        if (g.state.mode === 'run' && g.pauseRun) g.pauseRun();
        return true;                                   // Crash-Zeitlupe: kein versehentliches Verlassen
      },
    },
    wechsel: () => meldungen.anstossen(),
  });

  // Doppeltipp: hat der erste Tipp eine Ebene geöffnet oder geschlossen, löst der zweite an derselben Stelle auf der neuen nichts aus
  let letzterTipp = null;
  window.addEventListener('click', (e) => {
    if (!e.isTrusted || !e.detail) return;                       // Tastatur und Skripte nicht
    const t = e.timeStamp, lage = `${openName}|${ebenen.oberste()}`, v = letzterTipp;
    if (v && t - v.t < 400 && lage !== v.lage && Math.hypot(e.clientX - v.x, e.clientY - v.y) < 24) { e.stopPropagation(); e.preventDefault(); return; }
    letzterTipp = { t, lage, x: e.clientX, y: e.clientY };
  }, true);

  // ---------- Meldungen im Hauptmenü (meldungen.js): Konto, Wiederherstellung, Einführung, Freischaltung, Rivale, Tagesbonus ----------
  meldungen.quelle('wiederherstellung', { bereit: wieder.bereit, zeigen: wieder.zeigen });
  // Speichern mitten im Spiel fehlgeschlagen: einmal je Sitzung Bescheid geben, sobald das Hauptmenü frei ist
  let vollGemeldet = false;
  setFehlerHook(() => {
    if (vollGemeldet) return; vollGemeldet = true;
    meldungen.melde('wiederherstellung', () => {
      modal(`<div class="wbox"><h3>Speichern fehlgeschlagen</h3><p class="note">Dein Gerät hat keinen Platz mehr für den Spielstand. Was du ab jetzt verdienst, ist nach dem Schließen weg. Gib Speicher frei${acc.visible() ? ' oder sichere deinen Stand mit einem Konto' : ''}.</p>
        <button class="carbtn go wide" data-close>Verstanden</button></div>`);
      return true;
    });
  });
  freischaltungen.anmelden(() => meldungen.anstossen());
  meldungen.quelle('freischaltung', { bereit: freischaltungen.bereit, zeigen: freischaltungen.zeige });
  let ab = 0;                                       // die erste Meldung wartet, bis das Spiel steht und alle ihre Meldungen angestellt sind
  function menueFrei(art) {
    if (!ab && window.__booted) ab = performance.now() + 2000;
    const g = spiel, oben = ebenen.oberste();
    if (!g || !g.state || g.state.mode !== 'idle' || g.state.laedt || document.hidden || openName || crashView.open || (art !== 'wiederherstellung' && art !== 'einladung' && (!ab || performance.now() < ab))) return false;
    if ((art === 'konto' || art === 'wiederherstellung') && (!oben || oben === '#onboard')) return true;   // vor der Profil-Einrichtung: wer seinen Stand zurückbekommt, braucht kein neues Profil
    return !oben && save.profile.setup && !(g.tut && (g.tut.active || g.tut.tourOn));
  }

  // ---------- Crash- und Ergebnisansicht (crashview.js, eine Instanz pro Bühne) ----------
  const crashView = createCrashView(stage, { ruhig: () => reducedMotion(save), auto: () => (spiel && spiel.autobild ? autoBild('hinten') : '') });
  /** r: state.result aus main.js (endRun). cont = bisherige Weiter-Aktion (genau einmal). */
  function showResult(r, cont) {
    const { title, score, meters, stats, earned, distPts, coins, credits = [], record, best, missionsDone = [], bestKm = null, labels = null, adDouble = null, rated = null } = r;
    const points = Object.keys(earned)
      .filter((k) => k !== 'meister' || earned[k] > 0)
      .sort((a, b) => earned[b] - earned[a])
      .map((k) => ({ label: (labels && labels[k]) || ACTIONS[k].label, n: stats[k] || 0, value: earned[k] }));
    points.push({ label: 'Strecke', n: 0, value: distPts });
    let shownCoins = coins;
    crashView.show({
      title, mode: r.modeLabel || 'Klassisch', score, meters, record: !!record, best: best ?? null,
      bestText: bestKm !== null ? `${fmt(best)} · ${bestKm.toFixed(1).replace('.', ',')} km` : null,
      ranked: rated ? { score: rated.score, meters: rated.meters } : null,
      excluded: r.excluded || null,
      points, credits: credits.map((c) => ({ label: c.label, n: c.n, cr: c.cr })),
      coins, xp: r.xp != null && r.xp > 0 ? r.xp : null, diamonds: r.diamonds || 0,
      tasks: missionsDone,
      double: !!(adDouble && coins > 0),
    }, {
      next: () => { sound.play('tap', { gain: 0.6 }); if (cont) cont(); },
      double: adDouble && coins > 0 ? async () => {
        const ok = await adDouble().catch(() => false);
        if (!ok) return false;
        sound.play('coins');
        shownCoins = coins * 2;
        return { coins: shownCoins, added: coins };
      } : null,
    });
  }
  function hideResult() { if (crashView.open && !crashView.offer) crashView.hide(); }

  function showIdle(on) {
    bar.classList.toggle('show', on);
    if (!on) { close(); setTimeout(() => ebenen.fahrt(), 0); } else meldungen.anstossen();
  }
  function refresh() {
    refreshMissions(save);
    if (spiel && onErfolge) onErfolge();          // Kauf, Aufgabenlohn, Tagesbelohnung …: Erfolge sofort (nur im Hauptmenü, main.js)
    paintMailDot();
    { const on = claimable(save) > 0 || !dailyState(save).claimed, tb = $('#taskdot'); tb.classList.toggle('on', on); const b = tb.closest('button'); if (on) b.setAttribute('aria-label', aufg.dotLabel); else b.removeAttribute('aria-label'); }
    refreshPass();
    showMode();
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
    paintWallets();
  }
  refresh();

  renderChip();
  const showGarage = (key) => { focusKey = key || null; open('garage'); };
  /** Der Server hat einen Kauf wegen eines veralteten Preises abgelehnt (coins.js): Artikel und Münzen sind zurückgetauscht */
  const kaufZurueck = (grund = 'preis') => { onCar(); refresh(); modal(`<div class="buyconf"><h3>Kauf zurückgenommen</h3><p class="tuinfo">${grund === 'funds' ? 'Dein bestätigtes Guthaben hat für diesen Kauf nicht gereicht. Der Artikel ist zurückgegeben, dein Guthaben stimmt wieder.' : 'Der Preis hatte sich geändert, bevor der Kauf bestätigt war. Du hast die Münzen zurück. Bitte lade das Spiel neu, damit du die aktuellen Preise siehst.'}</p><button class="carbtn go wide" data-close>OK</button></div>`); };
  return { verbinde: (g) => { spiel = g; }, kaufZurueck, registerExtMenu, accountBoot, accountDialog, onboard, renderChip, showGarage, showIdle, refresh, refreshPass, passLevelUp, openShowroom, showResult, hideResult, close, showDaily, maybeDaily: () => meldungen.melde('tagesbonus', () => aufg.maybeDaily()), melde: meldungen.melde, meldeQuelle: meldungen.quelle, zurueck: ebenen.zurueck, frei: () => menueFrei('einladung'), get ebene() { return ebenen.oberste(); }, get dailyOpen() { return aufg.popOpen; }, open, get screen() { return openName; }, get sheetOpen() { return !!openName; }, get resultOpen() { return crashView.open; }, crashView };
}
