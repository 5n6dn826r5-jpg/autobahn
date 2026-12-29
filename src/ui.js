// Menü im Leerlauf (Leiste unten, Vollbild-Seiten) und Ergebnis-Karte nach der Runde.
import { createCrashView } from './crashview.js?v=20261229090920';
import { freeToday, countAd } from './ads.js?v=20261229090920';
import { ACTIONS } from './scoring.js?v=20261229090920';
import { CARS } from './garage.js?v=20261229090920';
import { SHOP_CATS, optionOf, HORNS, hornSound } from './custom.js?v=20261229090920';
import { customFor, selOf, writeSave, setFehlerHook, bestOf, alteRekorde } from './save.js?v=20261229090920';
import { createWiederherstellung } from './wiederherstellung.js?v=20261229090920';
import { reducedMotion } from './prefs.js?v=20261229090920';
import { KLANGGRUPPEN } from './audio.js?v=20261229090920';
import { mailItems, mailUnread, markRead, loadFriendMail, friendMailCached, postLegen, hatPost } from './mail.js?v=20261229090920';
import { drawPlate } from './plates.js?v=20261229090920';
import { startOnboarding, cardHTML, fillCard, chooseAvatar } from './onboard.js?v=20261229090920';
import { nextPlateCost, isFormatOnly, changePersonalPlate, validName, cleanName, avatarMarkup, monthYear } from './profile.js?v=20261229090920';
import { plateBody, bindPlateEditor } from './plateui.js?v=20261229090920';
import { BANNERS, FRAMES, RARITY, status as cosStatus, condText, current as cosCurrent, safeCos, framed } from './cosmetics.js?v=20261229090920';
import { burst, flyUp, reveal, levelToast, reduced } from './passfx.js?v=20261229090920';
import { PASS_PAINTS } from './optik.js?v=20261229090920';
import { SMOKES, EXHAUSTS } from './drivefx.js?v=20261229090920';
import { PLATE_FRAMES } from './plateframe.js?v=20261229090920';
import { rewardArt, rewardInfo, ensureDefs } from './passicons.js?v=20261229090920';
import { showroomOf, canExhibit, exhibit, syncShowroom, setPrivacy, NEUTRAL_PLATE, flagOf, cleanSel } from './showroom.js?v=20261229090920';
import * as P from './pass.js?v=20261229090920';
import { PASS, REWARDS, HIGHLIGHTS, BOOSTS, TITLES, SEASON_ART, titelText, verbinde } from './pass-config.js?v=20261229090920';
import { createPassUI } from './passui.js?v=20261229090920';
import { EVENTS } from './config.js?v=20261229090920';
import { AREAS as TUNE_AREAS, areaOf, ROMAN, stagePrice, tuneOf, tunedCar, buyStage, installStage, plateOf, steerOf, effectRows } from './tuning.js?v=20261229090920';
import { VEHICLES, PASS_CARS, carState, buyCar, selectCar, setWish, vehicle } from './career.js?v=20261229090920';
import { vehicleInfo } from './marken.js?v=20261229090920';
import { createOptikUI } from './optikui.js?v=20261229090920';
import { createGlowUI } from './glowui.js?v=20261229090920';
import * as acc from './account.js?v=20261229090920';
import { createShopUI, gem } from './shopui.js?v=20261229090920';
import { refresh as shopRefresh } from './shop.js?v=20261229090920';
import { rpc as rpcOnline } from './online.js?v=20261229090920';
import { refreshMissions, claimable, dailyState, verpasstVon, verpasstGesehen, tagText } from './missions.js?v=20261229090920';
import { createAufgaben } from './aufgaben.js?v=20261229090920';
import { board, pushProfile, plateFree, claimPlate, profileOf, sync, redeemGift, publicProfile, likeCar, showroomBoard, findDrivers } from './online.js?v=20261229090920';
import { OPTIK_PREIS, KIT_PREIS } from './preise.js?v=20261229090920';
import { zahle, kaufDialog } from './kauf.js?v=20261229090920';
import { walletHTML, paintWallets, setupWallets } from './wallet.js?v=20261229090920';
import { WORLDS, WORLD_IDS, worldById } from './worlds.js?v=20261229090920';
import { TT, ttBest, ttAlt, fmtTime, fmtDelta, ttKey } from './timetrial.js?v=20261229090920';
import { loadOwnGhost } from './replay.js?v=20261229090920';
import { masteryOf, MASTERY_KM, masteryBadges } from './mastery.js?v=20261229090920';
import { KIT_PARTS, KIT_VARIANTEN, KIT_FINISHS, kitSets, kitVarianten, kitPlan, kitAussehen, kitStatus, sanitizeKit, pflegeKit, ladeTeile, spaeter } from './bodykit.js?v=20261229090920';
import { GF_TABS, ANSICHTEN, createGarageListe } from './garageliste.js?v=20261229090920';
import { createEbenen } from './ebenen.js?v=20261229090920';
import { createMeldungen } from './meldungen.js?v=20261229090920';
import { eigenerPlatz } from './leaderboard.js?v=20261229090920';
import { freischaltungen, enqueueUnlocks, unlockQ } from './unlock.js?v=20261229090920';
import { ACHV_ROWS } from './erfolge-data.js?v=20261229090920';
import { ownedTitles } from './titles.js?v=20261229090920';
import { ROMAN as AROMAN, CATEGORIES, catName, TOTAL, rowState, achvCount } from './achievements.js?v=20261229090920';
import { t, th, roh, zahl, dez, kmh, prozent, datum, uhrzeit, gross, gibts, beiWechsel } from './i18n.js?v=20261229090920';

const fmt = (n) => zahl(n);
const km = (m) => dez(m / 1000, 1);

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
// Liefert HTML. In einem Satz als Wert: th('…', { cost: () => roh(crTxt(n)) })
export const COIN = '<span class="cr" aria-hidden="true"></span>';
export const crTxt = (n) => `${zahl(n)}<span class="cru"> ${th('page.coins.unit', { count: Math.round(n) })}</span>`;
/** Betrag in Münzen als Wert für th() */
const betrag = (n) => () => roh(crTxt(n));

// iPhone-App (Capacitor-Hülle): keine angekündigten, noch nicht nutzbaren Funktionen (Apple 2.1), kein Freischalten per Code (3.1.1)
const IOS_APP = /HighwayOverdoseApp/.test(navigator.userAgent) && /iPhone|iPad|iPod/.test(navigator.userAgent);

export function createUI(stage, save, { onSettings, onClose, onOpen, onCar, onTrial, onMode, onWorld, onTimeTrial, onShareGhost, onPrefs, onMail, onGift, onDuel, onTutorial, onOnboarded, onRivals, onErfolge, sprachmenue = null, sound, garage, ads }) {
  const $ = (s) => stage.querySelector(s);
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Avatar: eigenes Foto (nur lokal), vorgefertigter Avatar (av:…) oder Initialen – gleicher Stil wie die Fahrerkarte
  function cosTiles(kind) {
    const cur = cosCurrent(save)[kind === 'banner' ? 'b' : 'f'];
    return (kind === 'banner' ? BANNERS : FRAMES).map((it) => {
      const ok = cosStatus(save, kind, it).ok;
      const prev = kind === 'banner' ? `<span class="cprev bn-${it.key}"></span>` : `<span class="cprev fprev">${framed(avatar(save.profile.name, save.profile.avatar, 'cav'), it.key)}</span>`;
      return `<button class="cos rr-${it.r}${ok ? '' : ' lock'}${it.key === cur ? ' on' : ''}" data-k="${it.key}" aria-label="${ok ? esc(it.name) : th('page.profile.cosmeticLocked', { name: () => it.name })}">${prev}<b>${esc(it.name)}</b><small>${esc(ok ? RARITY[it.r] : condText(it.c))}</small></button>`;
    }).join('');
  }
  function evOverview() {
    const kmNow = (save.career?.meters || 0) / 1000, done = save.career?.events || {};
    return Object.entries(EVENTS.list).map(([k, v]) => {
      const open = kmNow >= v.unlockKm;
      return `<div class="srow ev${open ? '' : ' lock'}"><span>${open ? '' : svg('lock', 14)}${esc(v.name)}</span><b>${open ? th('page.events.done', { count: done[k] || 0 }) : th('page.events.unlockAt', { km: v.unlockKm })}</b></div>`;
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
    if (h) { h.id ||= 'mtitel'; karte.setAttribute('aria-labelledby', h.id); karte.removeAttribute('aria-label'); } else { karte.removeAttribute('aria-labelledby'); karte.setAttribute('aria-label', t('common.notice')); }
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
    const wert = (x, n) => (x.id === 'meters' ? dez(n / 1000, 1) : fmt(n));
    const zeile = (x) => { const p = Math.min(x.prog, x.goal), j = x.kind === 'weekly' ? 3 : ({ near: 1, exits: 2 }[x.id] || 0);
      return `<li class="aqjob missed j${j}"><div class="aqmotif"><i></i></div><div class="aqcontent"><div class="aqgoal">${esc(x.text)}</div>
        <div class="aqbar" aria-hidden="true"><b style="width:${Math.min(100, (p / x.goal) * 100) || 0}%"></b></div>
        <div class="aqrow"><span class="aqratio">${svg('close', 13)} ${th(x.id === 'meters' ? 'page.tasks.missedProgressKm' : 'page.tasks.missedProgress', { done: () => wert(x, p), goal: () => wert(x, x.goal) })}</span><span class="aqreward" aria-label="${th('page.tasks.missedReward', { count: x.coins })}"><i aria-hidden="true" class="sha it" style="--x:0%;--y:0%"></i>+${fmt(x.coins)}</span></div></div></li>`; };
    regeln.before(el(`<div class="aqmiss"><div class="aqsec"><h3>${th('page.tasks.missed')}</h3><span class="aqtime">${esc([...new Set(v.liste.map((x) => tagText(x.raum)))].join(' · '))}</span></div><ol>${v.liste.map(zeile).join('')}</ol></div>`));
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
    { k: 'klassisch', get n() { return t('mode.classic.name'); }, get d() { return t('mode.classic.text'); }, ic: 'car' },
    { k: 'geister', get n() { return t('mode.wrongway.name'); }, get d() { return t('mode.wrongway.text'); }, ic: 'flame' },
    { k: 'zeit', get n() { return t('mode.timetrial.name'); }, get d() { return t('mode.timetrial.text'); }, ic: 'flag' },
    { k: 'duel', get n() { return t('mode.duel.name'); }, get d() { return t('mode.duel.text'); }, ic: 'profile' },
  ];
  const modusName = (k) => MODES.find((x) => x.k === k).n;
  const modesel = el(`<div id="modetab" data-ui>
      <button class="mtab" aria-haspopup="dialog"><span class="mk" data-t="home.mode.label">${th('home.mode.label')}</span><b id="mtabname"></b><i class="mchev"></i></button>
    </div>`);
  // Unter dem Logo: Modusauswahl (ca. 58 %) und Rekord des aktiven Modus nebeneinander (Vorlage HO-Nitro-Design)
  const homerow = el(`<div id="homerow">
      <div class="hrec" role="group" aria-label="${th('home.record.points')}">
        <svg class="hrico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v5a6 6 0 0 1-12 0zM6 5H2v1c0 3 2 5 5 5M18 5h4v1c0 3-2 5-5 5M12 14v4m-5 3h10m-8 0 1-3h4l1 3"/></svg>
        <span><small>${th('home.record.points')}</small><b id="ibest">0</b></span></div></div>`);
  $('#logo').after(homerow);
  homerow.prepend(modesel);
  // Oben rechts (unter der Versionsnummer): Postfach, Einstellungen, Menü (Punkt 39)
  const MAIL_I = '<path d="M3.5 6.5h17v11h-17z"/><path d="m3.5 7 8.5 6.5L20.5 7"/>';
  const GRID_I = '<path d="M4 4h6.5v6.5H4zM13.5 4H20v6.5h-6.5zM4 13.5h6.5V20H4zM13.5 13.5H20V20h-6.5z"/>';
  const icoS = (p) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const topIcons = el(`<div id="topicons" data-ui>
      <button data-top="shop" data-t-label="home.shop.open" aria-label="${th('home.shop.open')}">${svg('cart', 22)}</button>
      <button data-top="mail" aria-label="${th('page.mail.title')}">${icoS(MAIL_I)}<i class="tdot" hidden></i></button>
      <button data-top="settings" data-t-label="settings.title" aria-label="${th('settings.title')}">${svg('settings', 22)}</button>
      <button data-top="menu" data-t-label="page.menu.title" aria-label="${th('page.menu.title')}">${icoS(GRID_I)}</button>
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
    b.setAttribute('aria-label', n ? t('home.mail.unread', { count: n }) : t('page.mail.title'));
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
    worldPill.setAttribute('aria-label', t('home.track.label', { track: () => W.title, region: () => W.region }));
  }
  function showMode() {
    showWorld();
    const m = save.mode === 'geister' || save.mode === 'zeit' ? save.mode : 'klassisch';
    modesel.querySelector('#mtabname').textContent = modusName(m);
    paintMailDot();
    const bv = homerow.querySelector('#ibest'), lab = homerow.querySelector('.hrec small');
    if (m === 'zeit') {
      const W = worldById(save.world), bt = ttBest(save, W.id), txt = bt ? fmtTime(bt.time) : '–';
      if (bv) bv.textContent = txt;
      if (lab) lab.textContent = t('home.record.time');
      homerow.querySelector('.hrec').setAttribute('aria-label', bt ? t('home.record.timeLabel', { track: () => W.title, time: () => fmtTime(bt.time) }) : t('home.record.timeLabelNone', { track: () => W.title }));
    } else {
      const best = bestOf(save) || 0;
      if (bv) bv.textContent = fmt(best);
      if (lab) lab.textContent = t('home.record.points');
      homerow.querySelector('.hrec').setAttribute('aria-label', t('home.record.pointsLabel', { mode: () => modusName(m), points: () => fmt(best) }));
    }
  }

  // ---------- Leiste unten ----------
  const bar = el(`<nav id="menubar" data-ui>
      <button data-sheet="garage">${svg('garage')}<span data-t="home.nav.garage">${th('home.nav.garage')}</span></button>
      <button data-sheet="aufgaben">${svg('tasks')}<span data-t="home.nav.tasks">${th('home.nav.tasks')}</span><i class="bdot" id="taskdot"></i></button>
      <button data-sheet="pass">${svg('star')}<span data-t="home.nav.pass">${th('home.nav.pass')}</span><i class="bdot" id="passdot"></i></button>
      <button data-sheet="liste">${svg('liste')}<span data-t="home.nav.leaderboard">${th('home.nav.leaderboard')}</span></button>
      <button data-rv>${svg('rival')}<span data-t="home.nav.rivals">${th('home.nav.rivals')}</span><i class="bdot" id="rvdot"></i></button>
    </nav>`);
  stage.appendChild(bar);

  // ---------- Vollbild-Seiten ----------
  const screen = el(`<div id="screen" data-ui>
      <header class="pd-wallet hw">
        <button class="hback" hidden aria-label="${th('common.back')}">${svg('left', 22)}</button>
        <h2 id="screentitle"></h2>
        <div class="hslot"></div>
        <button class="x" data-t-label="common.close" aria-label="${th('common.close')}">${svg('close', 24)}</button>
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
  const nameFehlt = () => modal(`<h3>${th('showroom.title')}</h3><p class="note">${th('showroom.needProfile')}</p><button class="carbtn go wide" data-close>${th('common.ok')}</button>`);
  /** eigener Showroom (aus Bestenliste und Profil) */
  function meinShowroom() { sound.play('tap', { gain: 0.4 }); if (!save.profile.name) nameFehlt(); else openShowroom(save.profile.driverId); }
  /** Auswahl der eigenen Autos für den Showroom: ausgestelltes zuerst, dann Favoriten, dann wie in der Garage */
  function showroomAuswahl() {
    if (!save.profile.name) { nameFehlt(); return; }
    const jetzt = showroomOf(save).car, fav = save.cars.favs || [];
    const rang = (k) => (k === jetzt ? 0 : fav.includes(k) ? 1 : 2);
    const l = VEHICLES.filter((v) => canExhibit(save, v.key)).sort((a, b) => rang(a.key) - rang(b.key));
    modal(`<h3>${th('showroom.choose.title')}</h3><p class="note">${th('showroom.choose.text')}</p>
      <p class="sherr" role="alert" hidden></p>
      <div class="srwahl">${l.map((v) => `<button data-sr="${v.key}"${v.key === jetzt ? ' class="on" aria-current="true"' : ''}><img src="assets/cars/${v.key}.webp" alt="" loading="lazy" decoding="async"><small>${esc(v.brandName)}</small><b>${esc(v.model)}</b>${v.key === jetzt ? `<i>${svg('check', 14)}${th('showroom.choose.current')}</i>` : ''}</button>`).join('')}</div>
      <button class="carbtn wide alt" data-close>${th('common.close')}</button>`, (m) => {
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
        f.textContent = t('showroom.choose.notSent');
      });
    });
  }
  /** Showroom verlassen: Vorschau verwerfen, Garage wieder normal, nächstes Garagen-Bild mit eigenem Auto neu aufbauen */
  function leaveShowroom() { showReq++; if (showLeave) { showLeave(); showLeave = null; } garage.setShowroom(false); garage.empty(); }

  // ---------- Sprachwechsel ----------
  // Texte aus einem einzigen Aufruf stellt i18n.js an Ort und Stelle um, auch in offenen Fenstern. Hier folgt, was aus mehreren Angaben entsteht:
  // Startseite, Kopf, Leiste und die offene Seite. Kein refresh(): ein Sprachwechsel prüft keine Aufgaben und Erfolge, spielt nichts ab und fragt keinen Server.
  // Eine Seite mit eigener Auswahl, Eingaben oder Serverdaten zeichnet sich selbst neu, wenn sie in bind() body._neuText = () => … setzt;
  // Seiten, die nur den Spielstand zeigen, werden wie bei „reopen“ still neu geöffnet.
  const NEU_OEFFNEN = new Set(['settings', 'mehr', 'modus', 'welten', 'profil', 'aufgaben', 'tagesbelohnung', 'pass']);
  beiWechsel(() => {
    showMode(); showWish();
    { const b = $('#taskdot').closest('button'), hb = screen.querySelector('.hback'); if (b.hasAttribute('aria-label')) b.setAttribute('aria-label', aufg.dotLabel); if (hb.hidden) hb.setAttribute('aria-label', t('common.back')); }
    paintWallets();
    const n = openName, body = $('#screenbody');
    if (!n) return;
    $('#screentitle').textContent = screens[n].title;
    if (body._neuText) body._neuText();
    else if (NEU_OEFFNEN.has(n)) {
      const alle = () => [...$('#screenbody').querySelectorAll('*')], fokus = alle().indexOf(document.activeElement), sc = grabScroll();
      open(n, { back: true, quiet: true }); putScroll(sc); requestAnimationFrame(() => { if (openName === n) putScroll(sc); });
      if (fokus >= 0) { const e = alle()[fokus]; if (e) e.focus({ preventScroll: true }); }
    }
    if (body.isConnected && body._fit) body._fit();
  });

  // Statistik als Kacheln (eigene oder von anderen aus der Online-Liste)
  function statsHTML(st, best) {
    const dec = (n) => dez(n, 0, 1);
    const time = (sec) => { const m = Math.floor((sec || 0) / 60); return m >= 60 ? t('common.time.hoursMinutes', { h: Math.floor(m / 60), m: m % 60 }) : t('common.time.minutes', { count: m }); };
    const items = [
      ['page.stats.record', best != null ? fmt(best) : null],
      ['page.stats.runs', st.runs != null ? fmt(st.runs) : null],
      ['page.stats.kilometers', st.km != null ? dec(st.km) : null],
      ['page.stats.longestRun', st.bestKm != null ? t('common.unit.km', { n: () => dec(st.bestKm) }) : null],
      ['page.stats.topSpeed', st.topSpeed ? kmh(st.topSpeed) : null],
      ['page.stats.closeCalls', st.haarscharf != null ? fmt(st.haarscharf) : null],
      ['page.stats.policeEscaped', st.escapes != null ? fmt(st.escapes) : null],
      ['page.stats.policeCrashed', st.policeCrashed != null ? fmt(st.policeCrashed) : null],
      ['page.stats.tailgaters', st.draengler != null ? fmt(st.draengler) : null],
      ['page.stats.nitro', st.nitro != null ? fmt(st.nitro) : null],
      ['page.stats.multiplier', st.bestMult ? `×${st.bestMult}` : null],
      ['page.stats.playTime', st.playTime != null ? time(st.playTime) : null],
      ['page.stats.streak', st.streak != null ? t('common.time.days', { count: st.streak }) : null],
      ['page.stats.tasks', st.missions != null ? fmt(st.missions) : null],
      ['page.stats.cars', st.cars != null ? `${st.cars} / ${CARS.length}` : null],
      ['page.stats.favorite', st.fav ? carName(st.fav) : null],
    ].filter((x) => x[1] != null);
    return `<div class="stats">${items.map(([k, v]) => `<div class="stat"><b>${esc(v)}</b><span>${th(k)}</span></div>`).join('')}</div>`;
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
      modal(`<div class="pconf"><h3>${th(ok ? 'page.plate.confirmTitle' : 'page.plate.notEnoughTitle')}</h3>
          <span class="fl">${th('page.plate.current')}</span><canvas width="1024" height="300" id="pcold"></canvas>
          <span class="fl">${th('page.plate.new')}</span><canvas width="1024" height="300" id="pcnew"></canvas>
          ${hinweis ? `<p class="tuinfo bneu" role="alert">${hinweis}</p>` : ''}
          ${ok ? `<dl><dt>${th('page.plate.balance')}</dt><dd>${crTxt(have)}</dd><dt>${th('page.plate.cost')}</dt><dd data-preis="${cost}">${crTxt(cost)}</dd><dt>${th('page.plate.balanceAfter')}</dt><dd>${crTxt(have - cost)}</dd><dt>${th('page.plate.nextCost')}</dt><dd>${crTxt(nextPlateCost(save.profile.plateChanges + 1))}</dd></dl>`
            : `<p class="tuinfo">${th('page.plate.notEnough', { cost: () => roh(crTxt(cost)), balance: () => roh(crTxt(have)), missing: () => roh(crTxt(cost - have)) })}</p>`}
          <p class="err" id="pcerr" role="alert"></p>
          <div class="pbtns"><button class="carbtn" id="pcno">${th('common.cancel')}</button><button class="carbtn buy" id="pcyes" ${ok ? '' : 'disabled'}>${th('page.plate.buy', { count: cost })}</button></div></div>`, (c) => {
        drawPlate(c.querySelector('#pcold'), save.plate);
        drawPlate(c.querySelector('#pcnew'), np);
        c.querySelector('#pcno').addEventListener('click', () => { closeModal(); resolve(false); });
        const yes = c.querySelector('#pcyes');
        yes.addEventListener('click', async () => {
          if (yes.disabled) return;
          yes.disabled = true;                       // mehrfaches Tippen bucht nicht doppelt ab
          let weg = false; c.querySelector('#pcno').addEventListener('click', () => { weg = true; });
          if (navigator.onLine) {
            try { if (!(await claimPlate(save, np))) { const txt = t('page.plate.taken'); c.querySelector('#pcerr').textContent = txt; resolve(txt); return; } } catch { /* offline: später */ }
          }
          if (weg || !yes.isConnected || !modalEl.classList.contains('show')) return;         // während der Prüfung abgebrochen: nichts buchen
          const r = changePersonalPlate(save, np, { gezeigt: cost });
          if (!r.ok && r.err === 'preis') { closeModal(); resolve(await confirmPlate(np, back, th('page.plate.priceChanged'))); return; }
          if (!r.ok) { c.querySelector('#pcerr').textContent = r.msg; yes.disabled = false; return; }
          closeModal(); onCar(); refresh(); sound.play('coins', { gain: 0.7 });
          resolve(true); back();
        });
      }, { ab: () => resolve(false) });
    });
  }

  // ---------- Fahrerprofil: Einrichtung, Profil-Chip oben links ----------
  const chip = el(`<button id="pchip" data-ui data-t-label="home.profile.open" aria-label="${th('home.profile.open')}"></button>`);
  $('#title').appendChild(chip);
  chip.addEventListener('click', () => open('profil'));
  function renderChip() {
    const p = save.profile;
    chip.hidden = !p.setup;
    chip.innerHTML = `${avatarMarkup(p.name, p.avatar, 'chipav')}<span translate="no"><b>${esc(p.name)}</b>${p.driverId ? `<small>#${esc(p.driverId)}</small>` : ''}</span>`;
  }
  function onboard() {
    if (document.getElementById('onboard')) return;      // nie zwei Einrichtungen übereinander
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
          return (await claimPlate(save, p)) ? true : t('page.plate.takenChooseOther');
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
    modal(`<div class="pedit"><h3>${th('page.profile.edit.title')}</h3>
        <button class="ob-av" id="peav" aria-label="${th('page.profile.edit.photo')}">${avatarMarkup(nm, av, 'big')}<span class="cam">+</span></button>
        ${av ? `<button class="glink" id="pedel">${th('page.profile.edit.removePhoto')}</button>` : ''}
        <div class="field"><input id="pename" class="pin" maxlength="24" value="${esc(nm)}" placeholder="${th('page.profile.edit.namePlaceholder')}"><div class="ob-cnt"><span id="pemsg" role="status"></span><span id="pecnt"></span></div></div>
        <div class="pbtns"><button class="carbtn" data-close>${th('common.cancel')}</button><button class="carbtn go" id="pesave">${th('common.save')}</button></div></div>`, (c) => {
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
    modal(`<div class="gift"><button class="gx" data-close aria-label="${th('common.close')}">${svg('close', 22)}</button>
        <div class="gic">${svg('gift', 34)}</div><h3>${th('settings.gift.title')}</h3>
        <p class="gdesc">${hint ? esc(hint) : th('settings.gift.text')}</p>
        <div class="gfield"><input id="gcode" class="pin" inputmode="text" autocapitalize="characters" autocomplete="one-time-code" spellcheck="false" maxlength="19" placeholder="XXXX-XXXX-XXXX-XXXX" aria-label="${th('settings.gift.inputLabel')}">
          <button class="gpaste" id="gpaste" aria-label="${th('settings.gift.pasteLabel')}">${th('settings.gift.paste')}</button></div>
        <p class="err" id="gmsg" role="alert"></p>
        <div class="pbtns"><button class="carbtn" data-close>${th('common.cancel')}</button><button class="carbtn go" id="gredeem" disabled>${th('settings.gift.redeem')}</button></div></div>`, (c) => {
      const inp = c.querySelector('#gcode'), btn = c.querySelector('#gredeem'), msg = c.querySelector('#gmsg');
      const fmt = (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16).replace(/(.{4})(?=.)/g, '$1-');
      const upd = () => { const v = fmt(inp.value); if (inp.value !== v) inp.value = v; btn.disabled = v.replace(/-/g, '').length < 16; msg.textContent = ''; };
      inp.addEventListener('input', upd);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !btn.disabled) btn.click(); });
      inp.addEventListener('focus', () => setTimeout(() => inp.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300));   // Tastatur verdeckt nichts
      c.querySelector('#gpaste').addEventListener('click', async () => { try { inp.value = await navigator.clipboard.readText(); upd(); inp.focus(); } catch { msg.textContent = t('settings.gift.pasteDenied'); } });
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        btn.disabled = true; btn.classList.add('busy'); inp.disabled = true;
        btn.innerHTML = `<span class="spin" aria-hidden="true"></span>${th('settings.gift.checking')}`;
        const r = await redeemGift(save, inp.value);
        btn.classList.remove('busy'); inp.disabled = false; btn.textContent = t('settings.gift.redeem');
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
  const PROV = [['google', 'Google'], ['apple', 'Apple'], ['facebook', 'Facebook']];
  const PICO = {
    google: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#4285F4" d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.2z"/><path fill="#34A853" d="M12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22z"/><path fill="#FBBC05" d="M6.4 14c-.2-.6-.3-1.3-.3-2s.1-1.4.3-2V7.4H3.1a10 10 0 0 0 0 9.2z"/><path fill="#EA4335" d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.4L6.4 10C7.2 7.7 9.4 6 12 6z"/></svg>',
    apple: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9s-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6s1.8-.8 3.3-.8 2 .8 3.3.8 2.2-1.3 3-2.5a10 10 0 0 0 1.4-2.8 4.3 4.3 0 0 1-2.4-4.2zM13.9 5a4.3 4.3 0 0 0 1-3.2 4.5 4.5 0 0 0-2.9 1.5 4.2 4.2 0 0 0-1 3.1A3.7 3.7 0 0 0 13.9 5z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z"/></svg>',
  };
  const accState = () => {
    const u = acc.user();
    if (!u) return { label: t('settings.account.label'), sub: t('settings.account.statusGuest') };
    const i = acc.syncInfo();
    return { label: t('settings.account.label'), sub: t(i.err === 'offline' ? 'settings.account.statusOffline' : i.dirty ? 'settings.account.statusPending' : 'settings.account.statusSaved') };
  };
  const fmtAt = (ms) => (ms ? t('settings.account.dateTime', { date: () => datum(ms), time: () => uhrzeit(ms) }) : t('settings.account.never'));
  /** opt.mail: Adresse einer eben angelegten Registrierung (Feld vorbelegen, Bestätigungsmail erneut anbieten) */
  function accountDialog(mode = 'login', note = '', opt = {}) {
    const u = acc.user();
    if (u) {
      const i = acc.syncInfo();
      const prov = u.provider === 'email' ? () => t('settings.account.providerOwn') : { google: 'Google', apple: 'Apple', facebook: 'Facebook' }[u.provider] || u.provider;
      modal(`<div class="gift acc"><button class="gx" data-close aria-label="${th('common.close')}">${svg('close', 22)}</button>
        <div class="gic">${svg('profile', 34)}</div><h3>${th('settings.account.title')}</h3>
        <p class="gdesc"><b${u.email ? ' translate="no"' : ''}>${u.email ? esc(u.email) : th('settings.account.noEmail')}</b><br>${th('settings.account.signedInWith', { provider: prov })}</p>
        <p class="acc-sync">${svg('check', 16)} <span style="display:contents">${th(i.dirty ? 'settings.account.lastBackupPending' : 'settings.account.lastBackup', { at: () => fmtAt(i.at) })}</span></p>
        ${note ? `<p class="acc-note">${note}</p>` : ''}
        <div class="pbtns"><button class="carbtn" id="aout">${th('settings.account.signOut')}</button><button class="carbtn go" id="anow">${th('settings.account.saveNow')}</button></div>
        <button class="acc-del" id="adel">${th('settings.account.delete')}</button>
        <p class="err" id="amsg" role="alert"></p></div>`, (c) => {
        const msg = c.querySelector('#amsg');
        c.querySelector('#anow').addEventListener('click', async (e) => {
          e.target.disabled = true; e.target.textContent = t('settings.account.saving');
          const ok = await acc.saveNow();
          if (ok) { accountDialog('login', th('settings.account.saved')); return; }
          e.target.disabled = false; e.target.textContent = t('settings.account.saveNow');
          const er = acc.syncInfo() ? acc.syncInfo().err : '';
          if (er === 'conflict') { closeModal(); acc.sync(askSave); return; }
          msg.textContent = t(er === 'offline' ? 'settings.account.saveOffline' : 'settings.account.saveFailed');
        });
        c.querySelector('#aout').addEventListener('click', async () => { await acc.signOut(); accountDialog('login', th('settings.account.signedOut')); refreshAcc(); });
        c.querySelector('#adel').addEventListener('click', () => deleteDialog());
      });
      return;
    }
    const reg = mode === 'register', fgt = mode === 'forgot';
    const goKey = fgt ? 'settings.account.sendLink' : reg ? 'settings.account.create' : 'settings.account.signIn';
    modal(`<div class="gift acc"><button class="gx" data-close aria-label="${th('common.close')}">${svg('close', 22)}</button>
      <div class="gic">${svg('profile', 34)}</div><h3>${th(fgt ? 'settings.account.forgotTitle' : goKey)}</h3>
      ${fgt ? `<p class="gdesc">${th('settings.account.forgotText')}</p>`
        : `<p class="gdesc">${th('settings.account.text')}</p>
      <p class="acc-guest">${svg('lock', 16)} ${th('settings.account.guestNote')}</p>
      ${PROV.some(([k]) => acc.PROVIDERS[k]) ? `<div class="acc-prov">${PROV.filter(([k]) => acc.PROVIDERS[k]).map(([k, n]) => `<button class="acc-pbtn ${k}" data-prov="${k}">${PICO[k]}<span>${th('settings.account.signInWith', { provider: n })}</span></button>`).join('')}</div>
      <div class="acc-or"><span>${th('settings.account.orOwn')}</span></div>` : ''}`}
      ${note ? `<p class="acc-note">${note}</p>` : ''}
      <form class="acc-form" novalidate>
        <input class="pin" id="aemail" type="email" autocomplete="email" inputmode="email" spellcheck="false" placeholder="${th('settings.account.email')}" aria-label="${th('settings.account.email')}" maxlength="120">
        ${fgt ? '' : `<input class="pin" id="apw" type="password" autocomplete="${reg ? 'new-password' : 'current-password'}" placeholder="${th(reg ? 'settings.account.passwordMin' : 'settings.account.password')}" aria-label="${th('settings.account.password')}" maxlength="72">`}
        ${reg ? `<input class="pin" id="apw2" type="password" autocomplete="new-password" placeholder="${th('settings.account.passwordRepeat')}" aria-label="${th('settings.account.passwordRepeat')}" maxlength="72">` : ''}
        <button class="carbtn go" id="ago" type="submit">${th(goKey)}</button>
      </form>
      <p class="err" id="amsg" role="alert"></p>
      <div class="acc-again" hidden><button class="carbtn wide" type="button" id="aagain">${th('settings.account.resend')}</button><p class="acc-note" role="status" hidden></p></div>
      <div class="acc-links">${fgt ? `<button data-m="login">${th('settings.account.backToSignIn')}</button>`
        : reg ? `<button data-m="login">${th('settings.account.haveAccount')}</button>` : `<button data-m="register">${th('settings.account.newAccount')}</button><button data-m="forgot">${th('settings.account.forgotLink')}</button>`}</div></div>`, (c) => {
      const msg = c.querySelector('#amsg'), go = c.querySelector('#ago');
      // Bestätigungsmail noch einmal: nach der Registrierung und wenn die Adresse noch nicht bestätigt ist
      let anMail = '', uhr = 0;
      const nochmal = c.querySelector('#aagain'), info = c.querySelector('.acc-again .acc-note');
      const takt = () => { const s = acc.resendWait(); if (!nochmal.isConnected) { clearInterval(uhr); return; } nochmal.disabled = s > 0; nochmal.textContent = s ? t('settings.account.resendIn', { seconds: s }) : t('settings.account.resend'); if (!s) { clearInterval(uhr); uhr = 0; } };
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
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = t('settings.account.emailInvalid'); return; }
        if (!fgt && reg && pw.length < 8) { msg.textContent = t('settings.account.passwordShort'); return; }
        if (!fgt && !pw) { msg.textContent = t('settings.account.passwordMissing'); return; }
        if (reg && pw !== c.querySelector('#apw2').value) { msg.textContent = t('settings.account.passwordMismatch'); return; }
        go.disabled = true; go.textContent = '…';
        const r = fgt ? await acc.recover(email) : reg ? await acc.signUp(email, pw) : await acc.signIn(email, pw);
        go.disabled = false; go.textContent = t(goKey);
        if (!r.ok) { msg.textContent = r.msg; if (r.unbestaetigt) erneutAnbieten(email); else if (email !== anMail) c.querySelector('.acc-again').hidden = true; return; }
        if (fgt) { accountDialog('login', th('settings.account.linkSent', { email })); return; }
        if (r.confirm) { accountDialog('login', th('settings.account.confirmSent', { email }), { mail: email }); return; }
        closeModal(); refreshAcc();
        await acc.sync(askSave);
        refreshAcc();
        accountDialog('login', th('settings.account.signedIn'));
      });
    });
  }
  function deleteDialog() {
    modal(`<div class="gift acc"><button class="gx" data-close aria-label="${th('common.close')}">${svg('close', 22)}</button>
      <h3>${th('settings.account.deleteTitle')}</h3>
      <p class="gdesc">${th('settings.account.deleteText')}</p>
      <input class="pin" id="dconf" placeholder="${th('settings.account.deletePlaceholder', { word: () => t('settings.account.deleteWord') })}" autocapitalize="characters" spellcheck="false" aria-label="${th('settings.account.deleteInputLabel')}">
      <div class="pbtns"><button class="carbtn" data-close>${th('common.cancel')}</button><button class="carbtn danger" id="dgo" disabled>${th('settings.account.deleteFinal')}</button></div>
      <p class="err" id="dmsg" role="alert"></p></div>`, (c) => {
      const inp = c.querySelector('#dconf'), go = c.querySelector('#dgo');
      const wort = (x) => gross(x.normalize('NFC').trim());      // das angezeigte Wort der gewählten Sprache, Groß- und Kleinschreibung egal
      inp.addEventListener('input', () => { go.disabled = wort(inp.value) !== wort(t('settings.account.deleteWord')); });
      go.addEventListener('click', async () => {
        go.disabled = true; go.textContent = t('settings.account.deleting');
        const r = await acc.deleteAccount();
        if (!r.ok) { go.disabled = false; go.textContent = t('settings.account.deleteFinal'); c.querySelector('#dmsg').textContent = r.msg || t('settings.account.deleteFailed'); return; }
        refreshAcc();
        accountDialog('login', th('settings.account.deleted'));
      });
    });
  }
  /** Auswahl, wenn Gerät und Konto unterschiedliche Spielstände haben */
  function askSave(local, cloud, opt = {}) {
    return new Promise((res) => {
      const card = (key, s, k) => `<button class="acc-pick" data-pick="${k}"><b>${th(key)}</b><span translate="no">${esc(s.name)}</span>
        <span>${th('settings.account.saveDrives', { km: s.km, runs: s.runs })}</span><span>${th('settings.account.saveCars', { cars: s.cars, coins: () => roh(crTxt(s.coins)) })}</span></button>`;
      modal(`<div class="gift acc"><h3>${th('settings.account.chooseTitle')}</h3>
        <p class="gdesc">${th('settings.account.chooseText')}</p>
        <div class="acc-picks">${card('settings.account.thisDevice', local, 'local')}${card('settings.account.cloud', cloud, 'cloud')}</div>
        ${opt.beide ? `<button class="carbtn go wide" data-pick="beide">${th('settings.account.merge')}</button><p class="gdesc" style="margin-top:10px">${th('settings.account.mergeText')}</p>` : ''}</div>`, (c) => {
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
    if (r.type === 'error') { meldungen.melde('konto', () => accountDialog('login', esc(r.msg))); return; }
    if (acc.user()) { await acc.sync(askSpaeter); meldungen.melde('konto', () => accountDialog('login', r.type === 'signup' ? th('settings.account.emailConfirmed') : '')); }
  }
  function passwordDialog() {
    modal(`<div class="gift acc"><h3>${th('settings.account.newPassword')}</h3>
      <form class="acc-form" novalidate><input class="pin" id="npw" type="password" autocomplete="new-password" placeholder="${th('settings.account.newPasswordMin')}" maxlength="72" aria-label="${th('settings.account.newPassword')}">
      <input class="pin" id="npw2" type="password" autocomplete="new-password" placeholder="${th('settings.account.repeat')}" maxlength="72" aria-label="${th('settings.account.passwordRepeat')}">
      <button class="carbtn go" type="submit">${th('common.save')}</button></form><p class="err" id="nmsg" role="alert"></p></div>`, (c) => {
      c.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const a = c.querySelector('#npw').value, b = c.querySelector('#npw2').value, m = c.querySelector('#nmsg');
        if (a.length < 8) { m.textContent = t('settings.account.minLength'); return; }
        if (a !== b) { m.textContent = t('settings.account.passwordMismatch'); return; }
        const r = await acc.newPassword(a);
        if (!r.ok) { m.textContent = r.msg; return; }
        await acc.sync(askSave);
        accountDialog('login', th('settings.account.passwordChanged'));
      });
    });
  }

  // ---------- Battle Pass: Darstellung (Seltenheit nur optisch, Logik in pass.js) ----------
  const RC = { std: '#C9CED6', rare: '#3D8BFF', epic: '#A55CFF', leg: '#F2B530' };
  const RN = { get std() { return RARITY.standard; }, get rare() { return RARITY.selten; }, get epic() { return RARITY.episch; }, get leg() { return RARITY.legendaer; } };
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
    if (r.t === 'banner') return t('page.pass.bannerReward', { name: () => (BANNERS.find((b) => b.key === r.k) || {}).name || r.k });
    if (r.t === 'frame') return t('page.pass.frameReward', { name: () => (FRAMES.find((b) => b.key === r.k) || {}).name || r.k });
    if (r.t === 'multi') return verbinde('pass.reward.both', r.list, labelOfR);
    return P.rewardText(r);
  }
  /** Beschriftung einer Belohnung zum Speichern: { key, werte } statt Fertigtext (mail.js und unlock.js zeigen sie in der gewählten Sprache).
   *  Ohne Schlüssel (Auto, Kennung aus einer anderen Version) der Text selbst */
  const EXTRA_ART = { horn: 'horn', paint: 'paint', plate: 'plate', ug: 'glow', start: 'start' }, BOOST_ART = { cr: 'coins', puffer: 'police', chance: 'second' };      // Schlüssel wie in pass-config.js
  function merkText(r) {
    if (r.t === 'cr') return { key: 'common.amount.coins', werte: { count: r.n } };
    if (r.t === 'boost') return { key: `pass.boost.${BOOST_ART[r.k] || r.k}.name` };
    const name = { title: `pass.title.${r.k}`, soon: `pass.extra.${r.k}`, banner: `cosmetics.banner.${r.k}`, frame: `cosmetics.frame.${r.k}` }[r.t];
    if (!name || !gibts(name)) return labelOfR(r);
    const art = r.t === 'soon' ? (r.k === 'paint_season' ? 'seasonPaint' : EXTRA_ART[r.k.split('_')[0]]) : '';
    const key = { title: 'pass.named.title', banner: 'page.pass.bannerReward', frame: 'page.pass.frameReward' }[r.t] || (art ? `pass.named.${art}` : '');
    return key ? { key, werte: { name: { key: name } } } : { key: name };
  }
  const artOpts = { avatar: (n, a, c) => avatar(n, a, c), framed: (h, f, c) => framed(h, f, c), carImg: (k) => carImg(k), esc: (x) => esc(x) };
  const shortOfR = (r) => (r.t === 'cr' ? t('pass.reward.plusCoins', { count: r.n }) : r.t === 'multi' ? r.list.map(shortOfR).join(' · ') : labelOfR(r));
  const MICON = { km: 'car', exits: 'car', rechts: 'car', tunnel: 'car', baustelle: 'car', unwetter: 'smoke', schwer: 'car', knapp: 'flame', haarscharf: 'flame', draengler: 'flame', windschatten: 'flame', nitro: 'flame',
    abgehaengt: 'siren', blitzer: 'siren', rtw: 'siren', coins: 'gift', score: 'star', mult: 'star', events: 'star', duels: 'profile', runs: 'flag', days: 'clock', dailies: 'clock' };
  const fmtLeft = (ms) => { const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), mi = Math.floor((ms % 3600000) / 60000); return d ? t('page.timeLeft.daysHours', { d, h }) : h ? t('page.timeLeft.hoursMinutes', { h, m: mi }) : t('page.timeLeft.minutes', { m: mi }); };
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
      enqueueUnlocks(save, da.map((r) => ({ id: `p:${n.saison}:${r.stufe}:${r.spur}:${r.t}`, kind: r.t, ...(r.t === 'car' ? { car: r.k } : { ref: r.k }), name: merkText(r), ...(r.t === 'title' ? { text: gibts(`pass.title.${r.k}`) ? { key: `pass.title.${r.k}` } : titelText(r.k) } : {}),
        rarity: RK[rarOf(r, r.stufe)] || 'rare', src: { key: 'page.pass.lateSource', werte: { level: r.stufe } } })));
      const mz = n.posten.reduce((s, r) => s + (r.t === 'cr' ? r.n : 0), 0), anzahl = new Map();
      for (const r of n.posten) if (r.t !== 'cr' && (r.neu || !['car', 'title', 'banner', 'frame'].includes(r.t))) { const l = labelOfR(r), a = anzahl.get(l); if (a) a.count++; else anzahl.set(l, { count: 1, item: merkText(r) }); }
      const teile = [...(mz ? [merkText({ t: 'cr', n: mz })] : []), ...[...anzahl.values()].map((a) => (a.count > 1 ? { key: 'page.pass.lateTimes', werte: a } : a.item))];
      postLegen(save, { id, title: { key: 'page.pass.lateTitle' }, text: { key: 'page.pass.lateText', werte: { items: { liste: teile.length ? teile : n.liste, mit: ', ' } } }, act: { screen: 'pass', label: { key: 'page.pass.lateAction' } } });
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
    const R = [['name', 'showroom.report.reasonName'], ['kennzeichen', 'showroom.report.reasonPlate'], ['betrug', 'showroom.report.reasonCheating'], ['sonstiges', 'showroom.report.reasonOther']];      // Kennung für den Server, Textschlüssel
    modal(`<div class="gift"><button class="gx" data-close aria-label="${th('common.close')}">${svg('close', 22)}</button><h3>${th('showroom.report.title', { name: String(name ?? '') })}</h3>
        <p class="gdesc">${th('showroom.report.text')}</p>
        <div class="rpreasons">${R.map(([k, key], i) => `<label class="rpr"><input type="radio" name="rpr" value="${k}" ${i === 0 ? 'checked' : ''}> ${th(key)}</label>`).join('')}</div>
        <textarea id="rpnote" maxlength="300" rows="3" placeholder="${th('showroom.report.notePlaceholder')}"></textarea>
        <p class="err" id="rpmsg" role="status"></p>
        <label class="rpr"><input type="checkbox" id="rpblock" checked> ${th('showroom.report.alsoBlock')}</label>
        <button class="carbtn buy wide" id="rpsend">${th('showroom.report.send')}</button><button class="carbtn wide" data-close>${th('common.cancel')}</button></div>`, (m) => {
      m.querySelector('#rpsend').addEventListener('click', async (e) => {
        const b = e.currentTarget; b.disabled = true;
        const reason = m.querySelector('input[name=rpr]:checked').value, note = m.querySelector('#rpnote').value.trim();
        let r = null;
        try { r = await rpcOnline('autobahn_report', { p_player: save.profile.pid, p_secret: save.profile.token, p_driver: driver, p_reason: reason, p_note: note || null }); } catch { r = null; }
        if (!r || !r.ok) { m.querySelector('#rpmsg').textContent = t(r && r.err === 'auth' ? 'showroom.report.needProfile' : 'showroom.report.failed'); b.disabled = false; return; }
        if (m.querySelector('#rpblock').checked && !blockedSet().has(driver)) toggleBlock(driver, name);
        m.innerHTML = `<div class="gift"><h3>${th('showroom.report.thanksTitle')}</h3><p class="gdesc">${th(blockedSet().has(driver) ? 'showroom.report.thanksBlocked' : 'showroom.report.thanks')}</p><button class="carbtn wide" data-close>${th('common.ok')}</button></div>`;
        if (openName === 'showroom') open('showroom');
      });
    });
  }
  function blockedDialog() {
    const list = save.blocked || [];
    modal(`<div class="gift"><button class="gx" data-close aria-label="${th('common.close')}">${svg('close', 22)}</button><h3>${th('settings.blocked.title')}</h3>
        ${list.length ? `<ul class="blist">${list.map((b) => `<li><span${b.name ? ' translate="no"' : ''}>${b.name ? esc(b.name) : th('settings.blocked.unnamed')}<small>#${esc(b.driver)}</small></span><button class="carbtn" data-unb="${esc(b.driver)}">${th('settings.blocked.remove')}</button></li>`).join('')}</ul>`
          : `<p class="gdesc">${th('settings.blocked.none')}</p>`}
        <p class="gdesc">${th('settings.blocked.text')}</p>
        <button class="carbtn wide" data-close>${th('settings.blocked.done')}</button></div>`, (m) => {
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
    redeemDialog: () => redeemDialog(shopUI.premiumPrice() ? '' : t('page.pass.premiumByCode')),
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
      return `<button class="pdslot pd${n}${r.me || (r.id && r.id === save.profile.driverId) ? ' me' : ''}" data-p="${esc(r.id || '')}" aria-label="${th('board.podium.label', { place: n, name: String(r.name ?? ''), value: String(r.val) })}">
          <div class="pdcar">${real ? `<img src="assets/cars/${esc(r.car)}.webp" alt="" loading="lazy" onerror="this.outerHTML=''">` : SIL}</div>
          <span class="pdname">${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<b translate="no">${esc(r.name)}</b></span><em>${r.val}</em>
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
    return sel.length ? `<div class="prbshow" aria-label="${th('page.profile.badges.label')}">${sel.map((x) => `<span class="prbadge t${x.tier}"><i>${x.z || AROMAN[x.tier - 1]}</i>${esc(x.r.name)}</span>`).join('')}</div>` : '';
  }
  function badgePick() {
    const all = badgeList(), sel = save.cosmetics?.badges || [];
    if (!all.length) return `<p class="pnote">${th('page.profile.badges.none')}</p>`;
    return all.map((x) => `<button class="prbadge pick t${x.tier}" data-badge="${x.r.metric}" aria-pressed="${sel.includes(x.r.metric)}"><i>${x.z || AROMAN[x.tier - 1]}</i>${esc(x.r.name)}</button>`).join('');
  }
  function titlesHTML() {
    const list = ownedTitles(save), eq = save.cosmetics?.title || '';
    if (!list.length) return `<p class="pnote">${th('page.profile.titles.none')}</p>`;
    return `<button class="prtitle" data-title="" aria-pressed="${!eq}">${th('page.profile.titles.without')}</button>` + list.map((x) => `<button class="prtitle" data-title="${esc(x.key)}" aria-pressed="${x.key === eq}">${esc(x.text)}<small>${esc(x.src)}</small></button>`).join('');
  }
  /** eigenes Auto, wie es gebaut ist (autobild.js); solange es noch kein Bild gibt oder es nicht lädt, das Serienbild */
  function autoBild(ansicht, k = null) {
    const s = spiel && spiel.autobild ? spiel.autobild.quelle(ansicht, k) : { src: `assets/cars/${k || save.cars.selected}.webp`, key: k || save.cars.selected };
    return `<img class="autobild${s.echt ? ' echt' : ''}" data-autobild="${ansicht}" data-auto="${esc(s.key)}" src="${esc(s.src)}" alt="" decoding="async" onerror="this.onerror=()=>{this.style.visibility='hidden'};this.classList.remove('echt');this.src='assets/cars/'+this.dataset.auto+'.webp'">`;
  }
  function showcaseHTML() {
    const k = save.cars.selected, c = CARS.find((x) => x.key === k), M = masteryOf(save, k);
    if (!c) return '';
    return `<div class="pshow">${autoBild('vorn', k)}<span><small>${th('page.profile.showcase.selected')}</small><b>${esc(c.name)}</b><em>${th('page.profile.showcase.mastery', { level: M.lvl })}</em></span></div>`;
  }
  function bestCells() {
    const km = (m) => t('common.unit.km', { n: () => dez(Math.round((m || 0) / 100) / 10, 0, 1) });
    const times = WORLD_IDS.map((w) => ttBest(save, w)).filter(Boolean).map((b) => b.time);
    const cells = [['mode.classic.name', fmt(save.best || 0)], ['mode.wrongway.name', fmt(bestOf(save, 'geister') || 0)], ['mode.timetrial.name', times.length ? fmtTime(Math.min(...times)) : '–'],
      ['page.best.distance', km(save.stats.meters)], ['page.stats.longestRun', km(save.stats.bestMeters)], ['page.best.streak', t('common.time.days', { count: save.daily?.best || 0 })]];
    return cells.map(([key, v]) => `<span><small>${th(key)}</small><b>${esc(v)}</b></span>`).join('');
  }
  /** Bestwerte früherer Regeln: bleiben sichtbar, zählen aber nicht gegen die heutigen */
  const tagVon = (z) => (z ? datum(z, { day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
  const alteBest = () => [['klassisch', 'mode.classic.name'], ['geister', 'mode.wrongway.name']].flatMap(([m, key]) => alteRekorde(save, m).filter((a) => a.best > 0).map((a) => ({ m, n: t(key), ...a })));
  function alteBestHTML() {
    const l = [...alteBest().map((a) => ({ n: a.n, tag: a.bis ? t('page.best.oldUntil', { date: () => tagVon(a.bis) }) : '', wert: fmt(a.best) })),
      ...ttAlt(save).filter((a) => WORLD_IDS.includes(a.world)).map((a) => ({ n: t('page.best.oldTimeTrial', { track: () => worldById(a.world).title }), tag: a.date ? t('page.best.oldFrom', { date: () => tagVon(a.date) }) : '', wert: fmtTime(a.time) }))];
    if (!l.length) return '';
    return `<div class="palt"><h4>${th('page.best.oldTitle')}</h4><p>${th('page.best.oldText')}</p>
      <ul>${l.map((a) => `<li><span>${esc(a.n)}${a.tag ? `<small>${esc(a.tag)}</small>` : ''}</span><b>${esc(a.wert)}</b></li>`).join('')}</ul></div>`;
  }
  /** Reiter der Tuning-Seite: [Kennung, Name] */
  const tuneBereiche = () => [...TUNE_AREAS.map((a) => [a.key, a.name]), ['optik', t('garage.tuning.looks')]];
  const screens = {
    diamanten: shopUI.screen,
    garage: {
      get title() { return t('garage.title'); },
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="phsym" id="phsym" hidden>${svg('car', 92)}<span>${th('garage.soon')}</span></div>
          <div class="carpanel">
            <div class="carfilt" id="carfilt" role="tablist" aria-label="${th('garage.filter.label')}"><i class="cfind" aria-hidden="true"></i>${GF_TABS.map(([k, n]) => `<button role="tab" data-gf="${k}" aria-selected="false"><span class="cfn">${esc(n)}</span><span class="cfc"></span></button>`).join('')}</div>
            <div class="cfaktiv" id="cfaktiv" hidden><span></span><button data-leerweg="reset">${th('garageList.filter.reset')}</button></div>
            <div class="gneu" id="gneu" role="status" hidden></div>
            <div class="cfempty" id="cfempty" hidden></div>
            <div class="carrow">
              <button class="arrow l" aria-label="${th('garage.car.previous')}">${svg('left', 26)}</button>
              <div class="carname" id="carname"></div>
              <button class="arrow r" aria-label="${th('garage.car.next')}">${svg('right', 26)}</button>
            </div>
            <div class="carspec" id="carspec"></div>
            <div class="unlock" id="unlock"></div>
            <div class="carbtns"><button class="carbtn" id="carbtn"></button><button class="wishbtn" id="wishbtn" aria-pressed="false" aria-label="${th('garage.wish.add')}">${svg('star', 22)}</button><button class="wishbtn fav" id="favbtn" aria-pressed="false" aria-label="${th('garage.favorite.add')}" hidden>${svg('heart', 22)}</button><button class="wishbtn tunego" id="tunego" aria-label="${th('garage.car.tune')}" hidden>${svg('tuning', 22)}<span>${th('garage.tuning.title')}</span></button></div>
            <button class="trialbtn" id="trialbtn" hidden></button>
          </div>${gl.html()}`;
      },
      bind(body) {
        const btn = body.querySelector('#carbtn');
        const trialBtn = body.querySelector('#trialbtn');
        const wishBtn = body.querySelector('#wishbtn');
        const favBtn = body.querySelector('#favbtn');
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
            b.setAttribute('aria-label', t('garage.filter.tabLabel', { tab: () => GF_TABS[n][1], count: cnt[b.dataset.gf] }));
            if (on) filt.style.setProperty('--cfi', n);
          });
          const none = list().length === 0;
          empty.hidden = !none; panel.classList.toggle('cfnone', none);
          if (none) { const x = gl.leer(); empty.innerHTML = `${svg(x.icon, 30)}<b>${esc(x.titel)}</b><span>${esc(x.text)}</span><button class="carbtn go" data-leerweg="${x.knopf[0]}">${esc(x.knopf[1])}</button>`; }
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
        slot.innerHTML = `<div class="gsicht" role="radiogroup" aria-label="${th('garage.view.label')}">${ANSICHTEN.map(([k, n, ic]) => `<button role="radio" data-gv="${k}" aria-label="${esc(n)}" title="${esc(n)}">${svg(ic, 21)}</button>`).join('')}</div>`;
        const ansicht = (an) => {
          (an ? sec.querySelector('.glplatz') : panel).prepend(filt);        // ein Besitzfilter, der mit der Ansicht umzieht
          body.classList.toggle('gueber', an);
          slot.querySelectorAll('[data-gv]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.gv === (an ? gf.ansicht : '3d'))));
          hback.hidden = an || !gDetail; hback.setAttribute('aria-label', t('garage.view.back')); hback.onclick = gDetail ? zurUebersicht : null;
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
          if (gNeu) neuEl.innerHTML = `${svg('check', 18)}<span>${th('garage.bought.message')}</span>${gf.f === 'not' ? `<button data-zumneuen>${th('garage.bought.show')}</button>` : ''}`;
        };
        neuEl.addEventListener('click', (e) => {
          if (!e.target.closest('[data-zumneuen]') || !gNeu) return;
          const i = VEHICLES.findIndex((v) => v.key === gNeu);
          gf.f = 'own'; if (!gl.passtJetzt(i)) gl.zuruecksetzen(); gfSave();
          sound.play('tap', { gain: 0.5 }); show(i, 0);
        });
        const kmTxt = (m) => () => dez(m / 1000, 0, 1);       // Kilometer als Wert für t() und th()
        const bar = (v, g) => `<div class="ubar"><i style="width:${Math.round(100 * Math.min(1, v / Math.max(1, g)))}%"></i></div>`;
        // Meisterschaft: Stufe, Fortschritt bis zur nächsten, nächste Belohnung, Meisterlack auf Stufe 10
        const masteryHTML = (v) => {
          const M = masteryOf(save, v.key);
          const dots = MASTERY_KM.map((_, i) => { const l = i + 1; return l <= M.lvl ? '<i class="on"></i>' : l === M.lvl + 1 ? `<i class="cur" style="--p:${Math.round(M.frac * 100)}%"></i>` : '<i></i>'; }).slice(1).join('');
          return `<div class="mst">
              <div class="mh"><b>${th('garage.mastery.level', { level: M.lvl })}</b><span>${M.max ? th('garage.mastery.max') : th('garage.progress.km', { done: () => zahl(M.into), goal: () => zahl(M.need) })}</span></div>
              <div class="mdots">${dots}</div>
              ${M.max ? '' : `<div class="mn">${th('garage.mastery.next', { reward: () => M.next.name(v.name) })}</div>`}</div>`;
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
          beschriften();
        };
        /** Name, Werte, Freischaltung und Knöpfe des gezeigten Autos; auch nach einem Sprachwechsel */
        const beschriften = () => {
          const v = VEHICLES[carIndex], st = carState(save, v.key), c = v.car;
          // Hersteller-Emblem, Marke (+ Performance-Abteilung), Modell
          body.querySelector('#carname').innerHTML = `${logoImg(v.logo, 'blogo', 52)}<span class="bname"><span>${esc(v.brandName)}</span>${v.perfLogo ? `<img class="plogo" src="${v.perfLogo}" alt="${esc(v.perf)}" title="${esc(v.perfName)}" height="18" decoding="async">` : ''}</span><span class="mname">${esc(v.model)}</span>`;
          body.querySelector('#carname').setAttribute('aria-label', v.name);
          body.querySelector('#carspec').innerHTML = c
            ? `<span class="cs">${th('car.unit.ps', { n: roh(`<b>${c.ps}</b>`) })}</span><i class="csep"></i><span class="cs">${th('garage.spec.sprint', { n: () => roh(`<b>${dez(c.t100, 0, 1)}</b>`) })}</span><i class="csep"></i><span class="cs">${th('common.unit.kmh', { n: roh(`<b>${c.vmax}</b>`) })}</span>`
            : `<span class="soon">${svg('clock', 15)}${th('garage.soon')}</span>`;
          // Freischaltung: Preis, Kilometer (mit Fortschritt) oder Sonderaufgabe
          let u = '';
          if (v.special) {
            const p = st.prog, isKm = v.special.unit === 'km';
            const stand = () => (isKm ? t('garage.progress.km', { done: kmTxt(p.value), goal: kmTxt(p.goal) }) : t('garage.progress.unit', { done: () => fmt(p.value), goal: () => fmt(p.goal), unit: () => v.special.unit }));
            u = `<div class="ul">${svg('star', 15)}<span>${th('garage.special.task', { task: () => v.special.task })}</span></div>${bar(p.value, p.goal)}
              <div class="us">${th(!p.done ? 'garage.special.freeAfter' : v.playable ? 'garage.special.done' : 'garage.special.doneSaved', { progress: stand })}</div>`;
          } else if (v.pass && !st.owned) {
            u = `<div class="ul">${svg('star', 15)}<span>${th(v.pass.track === 'p' ? 'garage.unlock.passPremium' : 'garage.unlock.passFree', { level: v.pass.tier })}</span></div><div class="us">${th('garage.unlock.passOnly')}</div>`;
          } else if (st.owned) {
            u = masteryHTML(v);   // ausgewählt / Favorit zeigen schon die Knöpfe
          } else {
            u = `<div class="ul">${svg(st.status === 'soon' ? 'clock' : st.kmOk ? 'cart' : 'lock', 15)}<span>${v.km ? th('garage.unlock.fromKm', { km: v.km, price: betrag(v.price) }) : th('garage.unlock.now', { price: betrag(v.price) })}</span></div>`;
            if (v.km) u += `${bar(st.kmDone, st.kmNeed)}<div class="us">${th(st.kmLeft > 0 ? 'garage.unlock.driven' : 'garage.unlock.drivenDone', { done: kmTxt(Math.min(st.kmDone, st.kmNeed)), goal: v.km, left: kmTxt(st.kmLeft) })}</div>`;
            if (st.missingCr > 0) u += `<div class="us">${th('garage.unlock.missingCoins', { price: betrag(st.missingCr) })}</div>`;
          }
          if (save.career.wish === v.key && !st.owned) {
            const angaben = [th('garage.wish.title')];
            if (st.status === 'soon') angaben.push(th('garage.soon'));
            if (!v.special && st.kmLeft > 0) angaben.push(th('garage.wish.kmLeft', { km: kmTxt(st.kmLeft) }));
            if (!v.special && st.missingCr > 0) angaben.push(th('garage.wish.coinsLeft', { price: betrag(st.missingCr) }));
            u += `<div class="uw">${svg('star', 14)}${angaben.join(' · ')}</div>`;
          }
          body.querySelector('#unlock').innerHTML = u;
          // Knopf: nur eingebaute Autos sind kaufbar oder auswählbar
          btn.className = 'carbtn';
          btn.disabled = false;
          if (st.status === 'selected') { btn.innerHTML = `${svg('check', 18)}${th('garageList.status.selected')}`; btn.classList.add('own'); btn.disabled = true; }
          else if (st.status === 'owned') { btn.textContent = t('garage.button.drive'); btn.classList.add('go'); }
          else if (st.status === 'buy') { btn.innerHTML = th('garage.button.buy', { price: betrag(v.price) }); btn.classList.add('buy'); }
          else if (st.status === 'soon') { btn.innerHTML = `${svg('clock', 18)}${th('garage.soon')}`; btn.disabled = true; }
          else if (st.status === 'pass') { btn.innerHTML = `${svg('star', 18)}${th('garage.button.pass', { level: v.pass.tier })}`; btn.disabled = true; }
          else if (st.status === 'km') { btn.innerHTML = `${svg('lock', 18)}${th('garage.button.lockedKm', { km: kmTxt(st.kmLeft) })}`; btn.disabled = true; }
          else if (st.status === 'cr') { btn.innerHTML = `${svg('lock', 18)}${th('garage.button.lockedCoins', { price: betrag(st.missingCr) })}`; btn.disabled = true; }
          else { btn.innerHTML = `${svg('star', 18)}${th('garageList.status.specialTask')}`; btn.disabled = true; }
          // Probefahrt per Video: gesperrte, spielbare Autos (nur wenn die App Werbung kann)
          const tr = ads && ads.available() && v.playable && !st.owned && st.status !== 'soon' ? freeToday(save, 'trial') : null;
          trialBtn.hidden = !tr;
          if (tr) { trialBtn.disabled = !tr.left; trialBtn.innerHTML = `${svg('play', 16)}<span>${th('garage.trial.title')}<small>${tr.left ? th('garage.trial.left', { count: tr.left }) : th('garage.trial.none')}</small></span>`; }
          wishBtn.hidden = st.owned;
          wishBtn.setAttribute('aria-pressed', String(save.career.wish === v.key));
          // Favorit nur bei gekauften Autos
          favBtn.hidden = !st.owned;
          body.querySelector('#tunego').hidden = !(st.owned && c);
          const isFav = favs().includes(v.key);
          favBtn.setAttribute('aria-pressed', String(isFav));
          favBtn.setAttribute('aria-label', t(isFav ? 'garage.favorite.remove' : 'garage.favorite.add'));
          fit3d(body);
        };
        trialBtn.addEventListener('click', async () => {
          const v = VEHICLES[carIndex];
          if (!ads || ads.busy || !freeToday(save, 'trial').left || !v.playable) return;
          sound.play('tap', { gain: 0.5 });
          trialBtn.disabled = true; trialBtn.querySelector('small').textContent = t('garage.trial.playing');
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
              titel: () => th('garage.buy.title'), name: esc(v.name), ids: `car:${v.key}`, knopf: () => th('custom.button.buy'),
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
        // Sprachwechsel: neu beschriften, ohne Auto, Filter oder Rollstand anzufassen (die Übersicht macht das selbst)
        body._neuText = () => {
          filt.querySelectorAll('.cfn').forEach((e, n) => { e.textContent = GF_TABS[n][1]; });
          paintFilt(); paintNeu(VEHICLES[carIndex].key);
          if (body.querySelector('#carname').firstChild && !(ads && ads.busy)) beschriften();
        };
      },
    },
    tuning: {
      get title() { return t('garage.tuning.title'); },
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="carpanel shoppanel tunepanel">
            <div class="carrow tucar">
              <button class="arrow l" aria-label="${th('garage.car.previous')}">${svg('left', 22)}</button>
              <div class="carname small" id="tucar"></div>
              <button class="arrow r" aria-label="${th('garage.car.next')}">${svg('right', 22)}</button>
            </div>
            <div class="cats" role="tablist">${tuneBereiche().map(([k, n]) => `<button role="tab" data-area="${k}">${esc(n)}<sup></sup></button>`).join('')}</div>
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
        let custom, preview, tu, pick;       // tu: Tuning dieses Autos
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
          tu = tuneOf(save, car.key);
          tuneCar = car.key;
          garage.show(CARS.indexOf(car), dir, preview, plateOf(save, car.key), true);
          garage.lower(steerOf(tu).lower);
          body.querySelector('#tucar').innerHTML = `${logoImg(vehicleInfo(car.key).logoSmall, 'tlogo', 26)}${esc(car.name)}${isSel() ? '' : ` <small>${th('garage.tuning.notSelected')}</small>`}`;
          const many = owned().length > 1;
          body.querySelectorAll('.tucar .arrow').forEach((x) => { x.hidden = !many; });
          view = null;
          pick = custom[ocat] ? custom[ocat].sel : null;
        };
        const stageBtn = (a, n) => {
          const s = tu[a.key];
          const cls = n === s.on ? 'inst' : n <= s.lvl ? 'own' : n === s.lvl + 1 ? 'next' : 'lock';
          const sub = n === s.on ? th('garage.tuning.stage.installed') : n <= s.lvl ? th('garage.tuning.stage.bought') : crTxt(stagePrice(car.key, a.key, n));
          return `<button class="stg ${cls}${n === view ? ' on' : ''}" data-n="${n}" aria-pressed="${n === view}"><b>${esc(ROMAN[n])}</b><small>${n === 0 && n !== s.on ? th('common.free') : sub}</small></button>`;
        };
        const SERIE_INFO = { motor: 'garage.tuning.stockInfo.engine', federung: 'garage.tuning.stockInfo.suspension', handling: 'garage.tuning.stockInfo.handling', nitro: 'garage.tuning.stockInfo.nitro' };
        const effTable = (a, n) => {
          if (n === 0) return `<p class="tuinfo">${th(SERIE_INFO[a.key])}</p>`;
          // Vorher/Nachher mit Differenzbalken (40 % Änderung = voller Balken), echte Werte und Änderung (k) aus tuning.js
          const maxNote = tu[a.key].lvl >= 3 ? `<p class="tuinfo tumax">${th('garage.tuning.maxReached')}</p>` : '';
          return `<table class="tueff"><tbody>${effectRows(a.key, car, n).map(([l, x, y, k]) => `<tr><th>${esc(l)}</th><td>${esc(x)}</td><td class="to">${esc(y)}</td></tr><tr class="tubar"><td colspan="3"><i style="--w:${Math.min(100, Math.round(k / 0.4 * 100))}%"></i></td></tr>`).join('')}</tbody></table>${maxNote}`;
        };
        const optikReiter = () => [['lack', t('custom.category.paint')], ['felgen', t('custom.category.rims')], ['boost', t('garage.optic.boost')], ['sticker', t('garage.optic.stickers')], ['bodykit', t('garage.optic.bodykit')], ['extras', t('garage.optic.extras')]];
        const render = () => {
          if (glowUI.active() && !(area === 'optik' && osub === 'extras' && ocat === 'glow' && glowCust === custom)) { glowUI.leave(); glowCust = null; }
          // Optik: kompaktes Panel, damit die 3D-Vorschau frei bleibt (Bereichsleiste ausgeblendet, Zurück-Pfeil in den Tabs)
          body.querySelector('.tunepanel').classList.toggle('optikmode', area === 'optik');
          body.querySelectorAll('.cats button').forEach((b) => {
            b.setAttribute('aria-selected', String(b.dataset.area === area));
            const a = areaOf(b.dataset.area);
            b.querySelector('sup').textContent = a && tu[a.key].on ? ROMAN[tu[a.key].on] : '';
          });
          garage.nitroPreview(area === 'nitro');
          btn.className = 'carbtn';
          btn.disabled = false;
          if (area !== 'optik') {
            const a = areaOf(area), s = tu[area];
            if (view === null) view = s.lvl < 3 ? s.lvl + 1 : s.on;
            garage.lower(steerOf(tu, area === 'federung' ? view : tu.federung.on).lower);
            let h = `<div class="stages">${[0, 1, 2, 3].map((n) => stageBtn(a, n)).join('')}</div>${effTable(a, view)}`;
            tb.innerHTML = h;
            const preis = view ? stagePrice(car.key, a.key, view) : 0;
            if (view === s.on) { btn.innerHTML = `${svg('check', 18)}${view ? th('garage.tuning.button.installed', { level: ROMAN[view] }) : th('garage.tuning.button.stockInstalled')}`; btn.classList.add('own'); btn.disabled = true; }
            else if (view <= s.lvl) { btn.textContent = view ? t('garage.tuning.button.install', { level: ROMAN[view] }) : t('garage.tuning.button.installStock'); btn.classList.add('go'); }
            else if (view > s.lvl + 1) { btn.innerHTML = `${svg('lock', 18)}${th('garage.tuning.button.buyFirst', { level: ROMAN[s.lvl + 1] })}`; btn.disabled = true; }
            else if (save.coins < preis) { btn.innerHTML = `${svg('lock', 18)}${th('garage.button.lockedCoins', { price: betrag(preis - save.coins) })}`; btn.disabled = true; }
            else { btn.innerHTML = th('garage.tuning.button.buy', { level: ROMAN[view], price: betrag(preis) }); btn.classList.add('buy'); }
            fit3d(body);
            return;
          }
          // Optik: Lack, Sticker (optikui.js) – Extras: Tönung, Unterboden, Kennzeichen (wie bisher je Auto)
          garage.lower(steerOf(tu).lower);
          const tabs = `<div class="chips tusub otabs" role="tablist"><button class="oback" data-oback aria-label="${th('garage.tuning.backToAreas')}">${svg('left', 18)}</button>${optikReiter().map(([k, n]) => `<button role="tab" data-osub="${k}" aria-selected="${k === osub}" class="${k === osub ? 'on' : ''}">${k === 'boost' ? svg('flame', 15) : ''}${esc(n)}</button>`).join('')}</div>`;
          if (osub === 'bodykit') { renderKit(tabs); return; }
          if (osub !== 'extras') {
            tb.innerHTML = `${tabs}<div class="obody" id="obody"></div>`;
            optik.render(tb.querySelector('#obody'), btn, osub);
            return;
          }
          garage.hold = false;
          const sub = `${tabs}<div class="chips tusub2">${SHOP_CATS.filter((c) => c.key === 'tint' || c.key === 'glow').map((c) => `<button data-o="${c.key}" class="${c.key === ocat ? 'on' : ''}">${esc(c.name)}</button>`).join('')}<button data-o="horn" class="${ocat === 'horn' ? 'on' : ''}">${svg('horn', 14)}${th('garage.optic.horn')}</button><button data-o="smoke" class="${ocat === 'smoke' ? 'on' : ''}">${th('garage.optic.smoke')}</button><button data-o="exhaust" class="${ocat === 'exhaust' ? 'on' : ''}">${th('garage.optic.exhaust')}</button></div>`;
          // Pass-Extras (Qualm, Auspuff): Liste wie bei der Hupe; Antippen übernimmt sofort (gratis)
          const ownedK = (k) => k === 'std' || !!(save.pass && (save.pass.soon || []).includes(k));
          const passList = (defs, field, icon, hint) => `${sub}<div class="hornlist">${Object.entries(defs).map(([k, d]) => {
            const ok = ownedK(k), cur = (custom[field] || 'std') === k;
            const dot = d.rgb ? `<i class="smdot" style="--c:rgb(${d.rgb.map((x) => Math.round(x * 255)).join(',')})"></i>` : svg(ok ? icon : 'lock', 18);
            return `<button class="hornbtn${cur ? ' on' : ''}" data-px="${field}:${k}" ${ok ? '' : 'disabled'}>${ok ? dot : svg('lock', 18)}<span>${esc(d.name)}</span>${ok ? '' : `<small>${th('garage.optic.passLevel', { level: REWARDS.findIndex((r) => JSON.stringify(r).includes(`"${k}"`)) + 1 })}</small>`}</button>`; }).join('')}</div>${hint}`;
          // Auspuffsound (Serie/Sport/Race) je Auto: erst „Übernehmen“ speichert; Sport/Race über Motor-Tuning freigeschaltet
          const esoundHTML = () => {
            const tt = tuneOf(save, car.key), lvl = (tt.motor && tt.motor.on) || 0, cur = custom.esound || 'serie';
            if (esPending == null || esFor !== car.key) { esPending = cur; esFor = car.key; }
            const modes = [['serie', 'tuning.stock', 'garage.exhaust.stockText', 0], ['sport', 'garage.exhaust.sport', 'garage.exhaust.sportText', 1], ['race', 'garage.exhaust.race', 'garage.exhaust.raceText', 3]];
            return `${sub}<h4 class="esh">${th('garage.exhaust.title')}</h4><div class="esound" role="radiogroup" aria-label="${th('garage.exhaust.title')}">${modes.map(([k, n, d, need]) => {
              const ok = lvl >= need;
              return `<button role="radio" data-es="${k}" aria-checked="${esPending === k}" ${ok ? '' : 'disabled'}>${ok ? '' : svg('lock', 14)}<b>${th(n)}</b><small>${ok ? th(d) : th('garage.exhaust.needEngine', { level: need === 1 ? 'I' : 'III' })}</small></button>`; }).join('')}</div>
              <div class="esrow"><button class="esplay" data-esplay>${svg('play', 16)}${th('garage.exhaust.listen')}</button><button class="esapply" data-esapply ${esPending === cur ? 'hidden' : ''}>${th('custom.button.apply')}</button></div>
              <h4 class="esh">${th('garage.exhaust.effect')}</h4>`;
          };
          if (ocat === 'smoke' || ocat === 'exhaust') {
            const burn = ownedK('start_burnout');
            tb.innerHTML = ocat === 'smoke'
              ? passList(SMOKES, 'smoke', 'smoke', `${burn ? `<div class="set row burnrow"><span>${th('garage.smoke.burnout')}</span><button class="toggle" role="switch" aria-label="${th('garage.smoke.burnout')}" data-burn aria-checked="${custom.burnout !== false}"><i></i></button></div>` : ''}<div class="carname small" id="optname">${th('garage.smoke.hint')}</div>`)
              : esoundHTML() + passList(EXHAUSTS, 'exhaust', 'exhaust', `<div class="carname small" id="optname">${th('garage.exhaust.hint')}</div>`).replace(sub, '');
            btn.innerHTML = `${svg('check', 18)}${th('custom.button.applied')}`; btn.className = 'carbtn own'; btn.disabled = true;
            fit3d(body);
            return;
          }
          if (ocat === 'horn') {
            // Hupe: Standard + im Battle Pass abgeholte Hupen; Antippen = probehören und sofort übernehmen (gratis)
            const own = Object.keys(HORNS).filter((k) => k === 'std' || (save.pass && (save.pass.soon || []).includes(k)));
            tb.innerHTML = `${sub}<div class="hornlist">${Object.entries(HORNS).map(([k, h]) => {
              const ok = own.includes(k);
              return `<button class="hornbtn${custom.horn === k ? ' on' : ''}" data-horn="${k}" ${ok ? '' : 'disabled'}>${svg(ok ? 'horn' : 'lock', 18)}<span>${esc(h.name)}</span>${ok ? '' : `<small>${th('garage.optic.fromPass')}</small>`}</button>`; }).join('')}</div>
              <div class="carname small" id="optname">${th('garage.horn.hint')}</div>`;
            btn.innerHTML = `${svg('check', 18)}${th('custom.button.applied')}`; btn.className = 'carbtn own'; btn.disabled = true;
            fit3d(body);
            return;
          }
          if (ocat === 'plate') ocat = 'tint';     // Kennzeichen gibt es nur noch im Profil
          if (ocat === 'plate') {
            // ein persönliches Kennzeichen für alle eigenen Autos (Fahrerprofil); Format passt sich am Auto an
            tb.innerHTML = `${sub}<canvas class="tuplate" id="tuplate" width="1024" height="228" aria-label="${th('garage.plate.label')}"></canvas>
              <div class="carname small" id="optname">${th('garage.plate.text')}</div>`;
            drawPlate(tb.querySelector('#tuplate'), save.plate);
            btn.textContent = t('garage.plate.change'); btn.classList.add('go');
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
            return `<button class="sw${k === pick ? ' on' : ''}${hex === null ? ' none' : ''}" data-k="${k}" aria-label="${esc(name)}" style="--c:${color}">${ow ? '' : `<span class="lk">${svg('lock', 12)}</span>`}</button>`;
          }).join('')}</div><div class="carname small" id="optname"></div>`;
          const opt = optionOf(cat.key, pick);
          const ow = custom[cat.key].owned.includes(pick);
          const stt = !ow ? 'garage.optic.state.preview' : custom[cat.key].sel === pick ? 'garage.optic.state.equipped' : 'common.owned';
          tb.querySelector('#optname').textContent = t('garage.optic.itemState', { category: () => cat.name, option: () => opt[1], state: () => t(stt) });
          if (ow && custom[cat.key].sel === pick) { btn.innerHTML = `${svg('check', 18)}${th('garageList.status.selected')}`; btn.classList.add('own'); btn.disabled = true; }
          else if (ow) { btn.textContent = t('garage.optic.select'); btn.classList.add('go'); }
          else if (save.coins < priceOf(cat.key)) { btn.innerHTML = `${svg('lock', 18)}${th('garage.button.lockedCoins', { price: betrag(priceOf(cat.key) - save.coins) })}`; btn.disabled = true; }
          else { btn.innerHTML = th('garage.button.buy', { price: betrag(priceOf(cat.key)) }); btn.classList.add('buy'); }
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
          const setHTML = sets.length < 2 ? '' : `<div class="kitsets" role="radiogroup" aria-label="${th('garage.bodykit.quickSelect')}">${sets.map((S) => {
            return `<button role="radio" data-kset="${S.key}" aria-checked="${S.on.map((p) => `${p}:${S.v[p]}`).join() === wahl}"><b>${esc(S.name)}</b></button>`; }).join('')}</div>`;
          const teile = da.map((P) => {
            const own = custom.kit.owned.includes(P.key), q = plan.find((x) => x.p === P.key);
            const knopf = (v, name) => `<button role="radio" data-kvar="${P.key}:${v}" aria-checked="${v === (q ? q.v : '')}">${esc(name)}</button>`;
            return `<section class="kitp" data-kpart="${P.key}"><h4><b>${esc(P.name)}</b><small class="${own ? 'own' : ''}">${own ? th('common.owned') : th('common.amount.coins', { count: KIT_PREIS[P.key] })}</small></h4>
              <div class="kitv" role="radiogroup" aria-label="${esc(P.name)}">${knopf('', t('tuning.stock'))}${kitVarianten(key, P.key).map((v) => knopf(v, KIT_VARIANTEN[v])).join('')}</div>
              ${q ? `<div class="kitf" role="radiogroup" aria-label="${th('garage.bodykit.finishLabel', { part: () => P.name })}">${KIT_FINISHS.map(([f, n]) => `<button role="radio" data-kfin="${P.key}:${f}" aria-checked="${f === q.f}"><i class="kf-${f}"></i>${esc(n)}</button>`).join('')}</div>` : ''}</section>`;
          }).join('');
          const stand = status === 'da' ? '' : `<p class="kitnote" role="status">${th(status === 'laedt' ? 'garage.bodykit.loading' : 'garage.bodykit.offline')}</p>`;
          tb.innerHTML = `${tabs}<div class="kitwrap">${stand}${da.length ? `${setHTML}<div class="kitparts">${teile}</div>` : `<p class="kitnote">${th('garage.bodykit.none')}</p>`}
            ${da.length && nicht.length ? `<p class="kitnote">${th('garage.bodykit.unavailable', { parts: () => nicht.map((P) => P.name).join(', ') })}</p>` : ''}
            <p class="kitnote">${th('garage.bodykit.note')}</p>
            ${kitSame() ? '' : `<button class="kitcancel" data-kcancel>${th('common.cancel')}</button>`}</div>`;
          const cost = plan.filter((q) => !custom.kit.owned.includes(q.p)).reduce((n, q) => n + KIT_PREIS[q.p], 0);
          btn.className = 'carbtn'; btn.disabled = false;
          if (kitSame()) { btn.innerHTML = `${svg('check', 18)}${th('custom.button.applied')}`; btn.classList.add('own'); btn.disabled = true; }
          else if (cost > save.coins) { btn.textContent = t('garage.bodykit.tooExpensive', { price: () => fmt(cost) }); btn.disabled = true; }
          else { btn.textContent = cost ? t('garage.bodykit.applyPrice', { price: () => t('common.amount.coins', { count: cost }) }) : t('custom.button.apply'); btn.classList.add('go'); }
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
            titel: () => th('garage.optic.bodykit'), name: esc(car.name), ids, knopf: () => th('custom.button.buy'),
            vor: `<ul class="bliste">${neu.map((p) => `<li><span>${esc(KIT_PARTS.find((x) => x.key === p).name)}</span><b>${crTxt(KIT_PREIS[p])}</b></li>`).join('')}</ul>`,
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
            if (pl.dataset.pl === 'profil') { delete tu.plate; writeSave(save); garage.setPlate(plateOf(save, car.key)); apply(); render(); }
            else if (!tu.plate) { plateCar = car.key; open('plate'); return; }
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
            const a = areaOf(area), s = tu[area];
            if (view <= s.lvl) { if (installStage(save, car.key, area, view)) { sound.play('tap', { gain: 0.6 }); apply(); render(); } return; }
            if (view !== s.lvl + 1) return;
            // Preis und Wirkung vor dem Kauf, abgebucht wird erst nach Bestätigung (einmal)
            const key = car.key, ar = area, n = view;
            kaufDialog({ save, modal, closeModal, crTxt }, {
              titel: () => th('garage.tuning.buyTitle', { area: () => a.name, level: ROMAN[n] }), name: esc(car.name), vor: effTable(a, n), ids: `tune:${key}:${ar}:${n}`, knopf: () => th('custom.button.buy'),
              buche: (preis) => buyStage(save, key, ar, n, preis),
              fertig: () => { sound.play('coins'); view = tu[ar].lvl < 3 ? tu[ar].lvl + 1 : tu[ar].on; refresh(); apply(); render(); },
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
              titel: () => th('garage.optic.itemTitle', { category: () => cat.name, option: () => optionOf(cat.key, item)[1] }), name: esc(car.name), ids: id, knopf: () => th('custom.button.buy'),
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
        // Sprachwechsel: Lack, Felgen, Boost, Sticker und Unterboden beschriften sich selbst (optikui.js, glowui.js); Vorschau und Auswahl bleiben
        body._neuText = () => {
          const namen = tuneBereiche(); body.querySelectorAll('.cats button').forEach((b, i) => { b.firstChild.nodeValue = namen[i][1]; });
          if (area !== 'optik' || osub === 'bodykit' || (osub === 'extras' && ocat !== 'glow')) { const sc = grabScroll(); render(); putScroll(sc); return; }
          const reiter = optikReiter(); tb.querySelectorAll('[data-osub]').forEach((b, i) => { b.lastChild.nodeValue = reiter[i][1]; });
        };
      },
    },
    plate: {
      get title() { return t('page.plate.title'); },
      body() { return plateBody({}); },
      bind(body) {
        const back = () => { if (plateFrom === 'tuning') { tuneReturn = true; open('tuning'); } else open('profil'); };
        bindPlateEditor({
          body, cur: save.plate, modal, closeModal, sound, garage,
          hint: `<p class="note pcost">${th('page.plate.nextChange', { price: betrag(nextPlateCost(save.profile.plateChanges)) })}</p>`,
          get freeNote() { return t('page.plate.uniqueNote'); },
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
      get title() { return t('showroom.title'); },
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="shtop" id="shtop"></div>
          <div class="shtools" id="shtools" hidden></div>
          <div class="carpanel shpanel" id="shpanel"><div class="shload"><i></i><span>${th('showroom.loading')}</span></div></div>`;
      },
      bind(body) {
        // Zurück: in die Bestenliste (bzw. das Menü, aus dem der Showroom kam), gleicher Reiter und Scrollstand
        { const hb = screen.querySelector('.hback'), f = showFrom || { name: 'liste', scroll: [] };
          hb.hidden = false; hb.setAttribute('aria-label', t(f.name === 'liste' ? 'showroom.backToBoard' : 'common.back'));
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
        const mein = driver === String(save.profile.driverId), WAHL = () => `<button class="carbtn go wide srknopf" data-srwahl>${svg('car', 18)}${th('showroom.pickCar')}</button>`;
        const fail = (key) => { if (my !== showReq) return; panel.innerHTML = `<div class="shmsg">${svg('car', 40)}<p>${th(key)}</p>${mein ? WAHL() : ''}</div>`; fit3d(body); };
        const modClick = (e) => {   // Melden/Blockieren (Elemente werden bei jedem Öffnen neu angelegt)
          if (e.target.closest('[data-srwahl]')) { sound.play('tap', { gain: 0.4 }); showroomAuswahl(); return; }
          const rp = e.target.closest('[data-report]'), bl = e.target.closest('[data-block]');
          if (rp) reportDialog(rp.dataset.report, rp.dataset.nm);
          if (bl) { const on = toggleBlock(bl.dataset.block, bl.dataset.nm); bl.textContent = t(on ? 'showroom.block.remove' : 'showroom.block.add'); sound.play('tap', { gain: 0.4 }); }
        };
        top.addEventListener('click', modClick); panel.addEventListener('click', modClick);
        if (!navigator.onLine) { fail('showroom.error.offline'); return; }
        publicProfile(save, driver).then((r) => {
          if (my !== showReq || openName !== 'showroom') return;
          if (!r || r.error === 'missing') return fail('showroom.error.notFound');
          if (r.error === 'private') return fail('showroom.error.private');
          const sh = r.showroom, stats = r.stats || {}, cos = safeCos(stats.cos);
          const plateShown = sh && sh.plate && typeof sh.plate === 'object' ? sh.plate : null;
          const idHtml = `<div class="shid bn-${cos.b}">${framed(avatar(r.name, r.avatar, 'md'), cos.f, 'frmd')}
              <div class="shname"><b translate="no">${esc(r.name)}</b><small>#${esc(r.driver)}${plateShown && flagOf(plateShown.iso) ? ` · ${flagOf(plateShown.iso)}` : ''}</small>
              ${r.rank ? `<small>${th('showroom.rank', { rank: () => fmt(r.rank) })}</small>` : ''}</div>
              <span class="shtotal" title="${th('showroom.likes.total')}">${svg('heart', 15)}${fmt(r.likes_total || 0)}</span>
              ${r.me ? '' : `<span class="shmod"><button class="shmb" data-report="${esc(r.driver)}" data-nm="${esc(r.name)}">${th('showroom.report.open')}</button><button class="shmb" data-block="${esc(r.driver)}" data-nm="${esc(r.name)}">${th(blockedSet().has(String(r.driver)) ? 'showroom.block.remove' : 'showroom.block.add')}</button></span>`}</div>`;
          top.innerHTML = idHtml;   // nur solange kein Auto steht (Meldungen); mit Auto wandert der Fahrer unten ins Feld
          if (!sh) return fail(r.me ? 'showroom.error.noCarOwn' : 'showroom.error.noCar');
          if (sh.hidden) return fail('showroom.error.hidden');
          const idx = CARS.findIndex((c) => c.key === sh.car);
          if (idx < 0 || !CARS[idx].model) return fail('showroom.error.carUnavailable');
          const cfg = sh.config && typeof sh.config === 'object' ? sh.config : {};
          const tune = cfg.tune && typeof cfg.tune === 'object' ? cfg.tune : {};
          try {
            garage.show(idx, 1, cleanSel(cfg.sel), PLATE_FRAMES[cfg.frame] ? { ...(plateShown || NEUTRAL_PLATE), frame: cfg.frame } : (plateShown || NEUTRAL_PLATE), true);
            garage.lower(steerOf(null, Math.min(3, Math.max(0, tune.federung | 0)), 0).lower);
          } catch (e) {
            console.warn('Showroom: Konfiguration fehlerhaft, Serienzustand gezeigt', e);
            try { garage.show(idx, 1, null, NEUTRAL_PLATE, true); } catch { return fail('showroom.error.loadFailed'); }
          }
          const vi = vehicleInfo(sh.car), base = CARS[idx], tc = tunedCar(base, null, Math.min(3, Math.max(0, tune.motor | 0)));
          const lv = (k) => Math.min(3, Math.max(0, tune[k] | 0));
          const cmp = (key, a, b, better) => `<div class="shst"><span>${th(key)}</span><b>${esc(a())}${b() !== a() ? ` <i class="${better ? 'up' : ''}">${th('showroom.data.tuned', { value: b })}</i>` : ''}</b></div>`;      // a, b: Werte ab Werk und mit Tuning als Funktion
          const zeile = (key, wert) => `<div class="shst"><span>${th(key)}</span><b>${esc(wert)}</b></div>`;
          const ps = () => t('car.unit.ps', { n: String(base.ps) }), sek = (n) => () => t('common.unit.seconds', { n: () => dez(n, 0, 1) }), kmWert = (n) => t('common.unit.km', { n: () => dez(n || 0, 0, 1) });
          const ug = cfg.sel && cfg.sel.ug && cfg.sel.ug.on;
          let liked = !!sh.liked, likes = sh.likes | 0, pending = false;
          panel.innerHTML = `<div class="shcar">${logoImg(vi.logo, 'blogo', 40)}<div class="shcn"><span>${esc(vi.brandName)}</span><b>${esc(vi.model)}</b></div>
              <button class="shlike${liked ? ' on' : ''}" id="shlike" ${r.me ? `disabled title="${th('showroom.likes.own')}"` : ''} aria-pressed="${liked}" aria-label="${th('showroom.likes.label')}">${svg('heart', 22)}<span>${fmt(likes)}</span></button></div>
            ${mein ? WAHL() : ''}<p class="sherr" id="sherr" hidden></p>
            <div class="shsec open"><button class="shsum" aria-expanded="true">${th('showroom.data.title')}</button><div class="shin"><div class="shinner">
              ${cmp('showroom.data.power', ps, ps)}
              ${cmp('tuning.effect.topSpeed', () => kmh(base.vmax), () => kmh(tc.vmax), true)}
              ${cmp('tuning.effect.acceleration', sek(base.t100), sek(tc.t100), true)}
              ${r.stats_hidden && !r.me ? '' : zeile('showroom.data.driven', kmWert(cfg.km))}
            </div></div></div>
            <div class="shsec"><button class="shsum" aria-expanded="false">${th('garage.tuning.title')}</button><div class="shin"><div class="shinner">
              ${TUNE_AREAS.map((a) => `<div class="shst"><span>${esc(a.name)}</span><b>${lv(a.key) ? th('showroom.data.stage', { level: ROMAN[lv(a.key)] || lv(a.key) }) : th('tuning.stock')}</b></div>`).join('')}
            </div></div></div>
            ${r.stats_hidden && !r.me ? '' : `<div class="shsec"><button class="shsum" aria-expanded="false">${th('showroom.stats.title')}</button><div class="shin"><div class="shinner">
              ${zeile('page.stats.record', fmt(r.best || 0))}
              ${zeile('showroom.stats.topSpeed', kmh(stats.topSpeed || 0))}
              ${zeile('showroom.stats.kilometers', kmWert(stats.km))}
              ${zeile('page.stats.runs', fmt(stats.runs || 0))}
              <div class="shst"><span>${th('showroom.stats.cars')}</span><b>${fmt(stats.cars || 0)} / ${CARS.filter((c) => c.model).length}</b></div>
              ${stats.fav ? zeile('showroom.stats.mostDriven', carName(stats.fav)) : ''}
              ${Number.isFinite(stats.missions) ? zeile('showroom.stats.missions', fmt(stats.missions)) : ''}
              ${zeile('showroom.stats.likes', fmt(r.likes_total || 0))}
            </div></div></div>`}`;
          top.innerHTML = '';
          panel.insertAdjacentHTML('afterbegin', idHtml);
          // Vorschau-Leiste (nur vorübergehend, ändert nichts am Fahrzeug des Besitzers)
          tools.hidden = false;
          tools.innerHTML = [['light', 'light', 'showroom.tool.light'], ...(ug ? [['ug', 'smoke', 'custom.category.underglow']] : []), ['engine', 'key', 'showroom.tool.engine'], ['horn', 'horn', 'showroom.tool.horn'], ['boost', 'flame', 'showroom.tool.boost'], ['cam', 'swap', 'showroom.tool.camera']]
            .map(([k, ic, key]) => `<button data-tool="${k}" aria-label="${th(key)}" title="${th(key)}">${svg(ic, 20)}</button>`).join('');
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
            if (!save.profile.name || !save.profile.token) { err.hidden = false; err.textContent = t('showroom.likes.needProfile'); return; }
            pending = true; err.hidden = true;
            const want = !liked;
            liked = want; likes = Math.max(0, likes + (want ? 1 : -1));
            const paint = () => { lb.classList.toggle('on', liked); lb.setAttribute('aria-pressed', String(liked)); lb.querySelector('span').textContent = fmt(likes); };
            paint();
            if (want) { lb.classList.remove('pop'); void lb.offsetWidth; lb.classList.add('pop'); sound.play('tap', { gain: 0.5 }); if (save.settings.vibration && navigator.vibrate) navigator.vibrate(12); }
            try { const n = await likeCar(save, r.driver, want); if (Number.isInteger(n)) { likes = Math.max(0, n); paint(); } }
            catch { liked = !want; likes = Math.max(0, likes + (want ? -1 : 1)); paint(); err.hidden = false; err.textContent = t('showroom.likes.failed'); }
            pending = false;
          });
          fit3d(body);
        }).catch(() => fail(navigator.onLine ? 'showroom.error.loadFailed' : 'showroom.error.offline'));
      },
    },
    welten: {
      get title() { return t('page.track.title'); },
      body() {
        const cur = worldById(save.world).id;
        return `<div class="scroll wlist" role="radiogroup" aria-label="${th('page.track.label')}">${WORLD_IDS.map((id) => {
          const W = WORLDS[id], on = id === cur;
          return `<button class="wcard${on ? ' on' : ''}" role="radio" aria-checked="${on}" data-world="${id}" style="background-image:url('assets/menus/welten/${id}.webp')">
              <span class="wpx"><small>${esc(W.region)}</small><b>${esc(W.title)}</b><em>${esc(W.landmarks)}</em></span>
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
      get title() { return t('page.achievements.title'); },
      neu: new Set(),
      /** still (Sprachwechsel): nichts prüfen, dieselben Reihen bleiben als neu markiert */
      body(still) {
        // neu: eben erreicht oder noch nicht in der Freischaltung gezeigt
        if (!still) { const jetzt = onErfolge ? onErfolge() : []; screens.erfolge.neu = new Set([...jetzt.map((x) => x.row.metric), ...unlockQ(save).map((x) => (/^a:ho\.([a-z]+)\./.exec(x.id) || [])[1]).filter(Boolean)]); }
        const fresh = screens.erfolge.neu;
        const n = achvCount(save), f = (v, unit) => (unit === 'm' ? t('common.unit.km', { n: () => dez(v / 1000, 0, 1) }) : zahl(Math.floor(v)));
        const rowHTML = (r) => {
          const S = rowState(save, r);
          const tierTxt = S.tier ? AROMAN[S.tier - 1] : '–';
          const ms = r.th.map((ziel, i) => { const got = save.achv.got[r.ids[i]]; return `<li class="${got ? 'ok' : ''}"><i class="abadge t${i + 1}${got ? '' : ' off'}">${AROMAN[i]}</i><span>${esc(r.targets[i])}</span><small>${got ? `${svg('check', 14)}${datum(got)}` : i === S.tier ? th('page.achievements.progress', { value: () => f(S.v, r.unit), goal: () => f(ziel, r.unit) }) : ''}</small></li>`; }).join('');
          return `<li class="arow${S.done ? ' done' : ''}${fresh.has(r.metric) ? ' new' : ''}">
              <button class="ahead" aria-expanded="false"><i class="abadge t${Math.max(1, S.tier)}${S.tier ? '' : ' off'}">${tierTxt}</i>
                <span class="atx"><b>${esc(r.name)}</b><small>${S.done ? th('page.achievements.allDone') : th('page.achievements.nextStage', { stage: AROMAN[S.tier] || 'I', goal: () => r.targets[S.tier] })}</small>
                <span class="abar"><i style="width:${Math.round(S.frac * 100)}%"></i></span></span>
                <span class="anum">${S.done ? svg('check', 18) : `${esc(f(S.v, r.unit))}<em>${th('page.achievements.goal', { goal: () => f(S.next, r.unit) })}</em>`}</span></button>
              <div class="adet" hidden><ol>${ms}</ol><p>${th('page.achievements.reward', { stages: AROMAN.join(' · '), title: () => r.name })}</p></div></li>`;
        };
        return `<div class="scroll achv">
            <div class="atotal"><b>${n}</b><span>${th('page.achievements.total', { total: TOTAL })}</span><div class="abar big"><i style="width:${Math.round(100 * n / TOTAL)}%"></i></div></div>
            ${CATEGORIES.map((c) => `<h3 class="th">${esc(catName(c))}</h3><ol class="arows">${ACHV_ROWS.filter((r) => r.cat === c).map(rowHTML).join('')}</ol>`).join('')}
          </div>`;
      },
      bind(body) {
        body._neuText = () => neuZeichnen(body, () => {
          const auf = [...body.querySelectorAll('.ahead')].map((h) => h.getAttribute('aria-expanded') === 'true');
          body.innerHTML = screens.erfolge.body(true);
          body.querySelectorAll('.ahead').forEach((h, i) => { if (auf[i]) { h.nextElementSibling.hidden = false; h.setAttribute('aria-expanded', 'true'); } });
        });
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
      get title() { return t('mode.timetrial.name'); },
      body() {
        const W = worldById(save.world), bt = ttBest(save, W.id), car = CARS.find((c) => c.key === TT.loaner), own = !!loadOwnGhost(ttKey(W.id));
        const steps = Array.from({ length: TT.gates + 1 }, (_, i) => `<li class="${i === TT.gates ? 'fin' : ''}">${i === TT.gates ? svg('flag', 16) : PINS}<span>${th('common.unit.km', { n: i + 1 })}</span></li>`).join('');
        return `<div class="scroll ttprep">
            <div class="tthero" style="background-image:url('assets/menus/welten/${W.id}.webp')"><small>${th('page.timeTrial.track', { region: () => W.region, distance: () => t('common.unit.km', { n: TT.lengthM / 1000 }) })}</small><b>${esc(W.title)}<i>.</i></b></div>
            <div class="ttrow"><span class="ttico">${CLOCK}</span><span><b>${th('page.timeTrial.startTime')}</b><small>${th('page.timeTrial.startTimeText', { bonus: TT.bonusS })}</small></span><strong>${th('common.unit.seconds', { n: TT.startS })}</strong></div>
            <ol class="ttroute" aria-label="${th('page.timeTrial.routeLabel')}">${steps}</ol>
            <h3 class="ttsub">${th('page.timeTrial.grid')}</h3>
            <div class="ttrow"><span class="ttico">${svg('garage', 20)}</span><span><b>${car ? esc(car.name) : th('duel.ghost.loaner')}</b><small>${th('page.timeTrial.loanerText')}</small></span><strong>${th('common.unit.kmh', { n: car ? car.vmax : '' })}</strong></div>
            <div class="ttrow"><span class="ttico gold">${svg('liste', 20)}</span><span><b>${th('page.timeTrial.yourBest')}</b><small>${th('page.timeTrial.noExtras')}</small></span><strong>${bt ? fmtTime(bt.time) : '–'}</strong></div>
            <button class="ttrow ttlink" data-tw><span class="ttico">${PIN_ICON}</span><span><b>${th('page.timeTrial.changeTrack')}</b><small>${esc(W.title)}</small></span>${svg('right', 20)}</button>
            <h3 class="ttsub">${th('page.timeTrial.opponent')}</h3>
            <div class="ttghosts" role="radiogroup" aria-label="${th('page.timeTrial.opponentLabel')}">
              <button class="ttrow ttopt" role="radio" data-g="none"><span class="ttico">${svg('clock', 20)}</span><span><b>${th('page.timeTrial.noGhost')}</b><small>${th('page.timeTrial.noGhostText')}</small></span><i class="ttradio"></i></button>
              ${own ? `<button class="ttrow ttopt" role="radio" data-g="own"><span class="ttico cyan">${svg('car', 20)}</span><span><b>${th('page.timeTrial.yourBest')}</b><small>${th('page.timeTrial.ownGhostText')}</small></span><strong>${bt ? fmtTime(bt.time) : ''}</strong><i class="ttradio"></i></button>` : ''}
              <div id="ttfr"><p class="ttwait">${th(save.profile.token && save.profile.name ? 'page.timeTrial.friendsLoading' : 'page.timeTrial.friendsNeedName')}</p></div>
            </div>
            ${own && save.profile.token && save.profile.name ? `<button class="ttrow ttlink" data-share><span class="ttico">${svg('profile', 20)}</span><span><b>${th('page.timeTrial.shareBest')}</b><small>${th('page.timeTrial.shareBestText')}</small></span>${svg('right', 20)}</button>` : ''}
            <button class="ttstart" data-tt>${th('duel.ghost.start')}</button>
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
            if (!list.length) { fr.innerHTML = `<p class="ttwait">${th('page.timeTrial.friendsEmpty')}</p>`; return; }
            fr.innerHTML = list.map((g) => {
              const zeit = g.time / 1000, d = bt ? zeit - bt.time : null, nm = (g.by && g.by.name) || '';      // ohne Namen: Ersatzname nur in der Anzeige
              return `<button class="ttrow ttopt" role="radio" data-g="friend" data-id="${esc(g.id)}" data-name="${esc(nm)}"><span class="ttico cyan">${svg('profile', 20)}</span><span><b${nm ? ' translate="no"' : ''}>${nm ? esc(nm) : th('run.ghost.friend')}</b><small>${d === null ? th('page.timeTrial.sharedRun') : th('duel.ghost.toYourBest', { delta: () => fmtDelta(d) })}</small></span><strong>${fmtTime(zeit)}</strong><i class="ttradio"></i></button>`;
            }).join('');
            mark();
          }).catch((e) => {
            if (!fr.isConnected) return;
            fr.innerHTML = `<p class="ttwait">${th(e && e.status === 404 ? 'page.timeTrial.friendsSetup' : 'page.timeTrial.friendsOffline')}</p>`;
            if (ttChoice && ttChoice.kind === 'friend') { ttChoice = null; mark(); }
          });
        }
        const sh = body.querySelector('[data-share]');
        if (sh) sh.addEventListener('click', () => { sound.play('tap', { gain: 0.4 }); if (onShareGhost) onShareGhost(W.id); });
        body.querySelector('[data-tt]').addEventListener('click', (e) => {
          const b = e.currentTarget;
          if (b.disabled) return;
          sound.play('tap', { gain: 0.7 });
          b.disabled = true; b.textContent = t(ttChoice ? 'page.timeTrial.loadingGhost' : 'page.timeTrial.loading');      // höchstens 6 s
          if (onTimeTrial) onTimeTrial(ttChoice);
        });
      },
    },
    aufgaben: { ...aufg.tasks, get title() { return aufg.tasks.title; }, bind(body) { aufg.tasks.bind(body); verpasstZeigen(body); } },
    tagesbelohnung: aufg.calendar,
    liste: {
      get title() { return t('board.title'); },
      body() {
        return `<div class="scroll">
            <div class="seg lbseg" role="tablist">${[['week', 'board.tab.week'], ['all', 'board.tab.all'], ['friends', 'board.tab.friends'], ['tt', 'board.tab.timeTrial'], ['show', 'board.tab.showroom'], ['mine', 'board.tab.mine']].map(([k, key]) => `<button data-t="${k}">${th(key)}</button>`).join('')}</div>
            <div class="lbsub" id="lbsub" hidden><div class="seg"><button data-s="week">${th('board.showroom.week')}</button><button data-s="all">${th('board.tab.all')}</button></div><button class="carbtn wide alt" id="lbmysr">${svg('car', 18)}${th('showroom.mine.title')}</button></div>
            <div class="lbsub" id="lbfm" hidden><div class="seg"><button data-fm="klassisch">${th('board.friends.classic')}</button><button data-fm="geister">${th('board.friends.wrongway')}</button></div></div>
            <div class="lbsub" id="lbtt" hidden><div class="seg lbworlds">${WORLD_IDS.map((w) => `<button data-tw="${w}">${esc(worldById(w).title)}</button>`).join('')}</div><div class="seg"><button data-ts="all">${th('board.timeTrial.all')}</button><button data-ts="friends">${th('board.timeTrial.friends')}</button></div></div>
            <div id="lbpod"></div><button class="carbtn wide alt" id="lbme" hidden>${th('board.showMe')}</button>
            <form class="lbfind" id="lbfind"><input type="search" inputmode="search" maxlength="20" placeholder="${th('board.search.placeholder')}" aria-label="${th('board.search.label')}"><button type="submit" aria-label="${th('board.search.submit')}">${svg('search', 18)}</button></form>
            <ol class="rows ranks lb" id="lb"></ol>
            <div id="lbown" role="status" hidden></div>
            <div id="lbjoin"></div>
          </div>`;
      },
      bind(body) {
        if (!lbTw) lbTw = worldById(save.world).id;
        const lb = body.querySelector('#lb'), join = body.querySelector('#lbjoin'), pod = body.querySelector('#lbpod'), meBtn = body.querySelector('#lbme'), own = body.querySelector('#lbown');
        let req = 0;
        const leer = (key) => `<li class="empty">${th(key)}</li>`, kmText = (v) => th('common.unit.km', { n: () => (v == null ? '–' : dez(v, 0, 2)) });
        /** feste Zeile „Dein Platz“ (Woche, Gesamt): x = { rank, score, km }, rank null = hinter den geladenen, x null = keine gewertete Runde */
        const zeigePlatz = (x, reiter, geladen) => {
          own.hidden = false;
          own.innerHTML = x ? `<span class="lbop">${th('board.own.rank', { rank: () => roh(`<b>${x.rank ? fmt(x.rank) : th('board.own.behind', { count: geladen })}</b>`) })}</span><span class="rn">${fmt(x.score)}</span>${x.km == null ? '' : `<span class="rv">${kmText(x.km)}</span>`}`
            : `<span class="lbop">${th('board.own.rank', { rank: () => roh('<b>–</b>') })}</span><span class="lbon">${th(reiter === 'week' ? 'board.own.noneWeek' : 'board.own.none')}</span>`;
        };
        meBtn.addEventListener('click', () => { const m = body.querySelector('#lbpod .me, #lb li.me'); if (m) { m.scrollIntoView({ block: 'center', behavior: reducedMotion(save) ? 'auto' : 'smooth' }); m.classList.remove('flash'); void m.offsetWidth; m.classList.add('flash'); } });
        // Freunde (Punkte je Modus) und Zeitrennen (Zeit je Strecke): getrennt sortiert, Server-Funktionen aus der Migration
        const showSocial = async (reiter, id) => {
          const p = save.profile;
          if (!p.token || !p.name) { lb.innerHTML = leer('board.needName'); return; }
          lb.innerHTML = leer('common.loading');
          const auth = { p_player: p.pid, p_secret: p.token };
          let rows;
          try {
            if (reiter === 'friends') {
              const list = await rpcOnline('autobahn_friends_board', auth);
              const k = lbFm === 'geister' ? 'gbest' : 'best';
              rows = (Array.isArray(list) ? list : []).filter((r) => (r[k] || 0) > 0 || r.me).sort((a, b) => (b[k] || 0) - (a[k] || 0)).map((r) => ({ ...r, val: (r[k] || 0) > 0 ? fmt(r[k]) : '–' }));
            } else {
              const key = ttKey(lbTw);
              const list = lbTs === 'friends' ? await rpcOnline('autobahn_tt_friends', { ...auth, p_key: key }) : await rpcOnline('autobahn_tt_board', { p_key: key, p_limit: 50 });
              rows = (Array.isArray(list) ? list : []).map((r) => ({ ...r, me: r.me || r.id === p.driverId, val: fmtTime(r.time / 1000) }));
            }
          } catch (e) {
            if (id === req) lb.innerHTML = leer(e.status === 404 ? 'board.error.setup' : 'board.error.list');
            return;
          }
          if (id !== req) return;
          rows = rows.filter((r) => notBlocked({ driver: r.id, driver_id: r.id }));
          const mit = Math.min(3, rows.filter((r) => r.val !== '–').length); pod.innerHTML = podiumHTML(rows.slice(0, mit));     // ohne Rekord kein Podestplatz
          lb.innerHTML = rows.length ? rows.map((r, i) => i < mit ? '' : `<li class="lbbn bn-${safeCos(r.cos).b} ${r.me ? 'me' : ''}" data-p="${esc(r.id)}"><span class="rk">${r.val === '–' ? '–' : i + 1}</span>${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<span class="rname" translate="no">${esc(r.name)}<small>${esc(carName(r.car))}</small></span><span class="rn">${r.val}</span></li>`).join('')
            : leer(reiter === 'friends' ? 'board.friends.empty' : 'board.timeTrial.empty');
          meBtn.hidden = !rows.some((r) => r.me);
        };
        const markSeg = (sel, attr, v) => body.querySelectorAll(`${sel} [data-${attr}]`).forEach((b) => b.setAttribute('aria-selected', String(b.dataset[attr] === v)));
        const markAll = () => { markSeg('#lbfm', 'fm', lbFm); markSeg('#lbtt', 'tw', lbTw); markSeg('#lbtt', 'ts', lbTs); };
        markAll();
        body.querySelector('#lbfm').addEventListener('click', (e) => { const b = e.target.closest('[data-fm]'); if (b) { lbFm = b.dataset.fm; markAll(); sound.play('tap', { gain: 0.35 }); show('friends'); } });
        body.querySelector('#lbtt').addEventListener('click', (e) => { const b = e.target.closest('[data-tw],[data-ts]'); if (!b) return; if (b.dataset.tw) lbTw = b.dataset.tw; else lbTs = b.dataset.ts; markAll(); sound.play('tap', { gain: 0.35 }); show('tt'); });
        const show = async (reiter) => {
          lbTab = reiter;
          body.querySelectorAll('.lbseg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === reiter)));   // nur die Hauptreiter: Unterfilter behalten ihre Markierung
          const id = ++req;
          join.innerHTML = save.profile.name ? '' : `<button class="carbtn go wide" id="lbname">${th('board.join')}</button>`;
          const jb = join.querySelector('#lbname');
          if (jb) jb.addEventListener('click', () => open('profil'));
          body.querySelector('#lbsub').hidden = reiter !== 'show';
          body.querySelector('#lbfm').hidden = reiter !== 'friends';
          body.querySelector('#lbtt').hidden = reiter !== 'tt';
          pod.innerHTML = ''; meBtn.hidden = own.hidden = true;
          if (reiter === 'friends' || reiter === 'tt') { await showSocial(reiter, id); return; }
          if (reiter === 'show') {
            lb.innerHTML = leer('common.loading');
            try {
              const list = (await showroomBoard(lbShow)).filter(notBlocked);
              if (id !== req) return;
              lb.innerHTML = list.length ? list.map((r, i) => `<li class="lbbn shrow bn-${safeCos(r.cos).b} ${i < 3 ? `top${i + 1}` : ''} ${r.driver === save.profile.driverId ? 'me' : ''}" data-p="${esc(r.driver)}">
                  <span class="rk">${i + 1}</span>${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<span class="rname" translate="no">${esc(r.name)}<small>${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}${esc(carName(r.car))}</small></span>
                  <img class="shthumb" src="assets/cars/${esc(r.car)}.webp" alt="" loading="lazy" decoding="async" onerror="this.remove()"><span class="shlikes">${svg('heart', 15)}${fmt(r.likes)}</span></li>`).join('')
                : leer(lbShow === 'week' ? 'board.showroom.emptyWeek' : 'board.showroom.empty');
            } catch { if (id === req) lb.innerHTML = leer('board.showroom.offline'); }
            return;
          }
          if (reiter === 'mine') {
            lb.innerHTML = save.runs.length
              ? save.runs.map((r, i) => `<li><span class="rk">${i + 1}</span><span class="rn">${fmt(r.score)}</span><span class="rv">${kmText(r.km)}</span></li>`).join('')
              : leer('board.mine.empty');
            const alt = alteBest().filter((a) => a.m === 'klassisch' && (a.runs || []).length);
            lb.innerHTML += alt.map((a) => `<li class="lbalt">${a.bis ? th('board.mine.oldRulesUntil', { date: () => tagVon(a.bis) }) : th('page.best.oldTitle')}</li>${a.runs.map((r, i) => `<li class="alt"><span class="rk">${i + 1}</span><span class="rn">${fmt(r.score)}</span><span class="rv">${kmText(r.km)}</span></li>`).join('')}`).join('');
            return;
          }
          lb.innerHTML = leer('common.loading');
          try {
            const geladen = await board(reiter), list = geladen.filter(notBlocked);
            if (id !== req) return;
            const isMe = (r) => (r.driver_id ? r.driver_id === save.profile.driverId : r.player === save.profile.pid);
            pod.innerHTML = podiumHTML(list.map((r) => ({ id: r.driver_id || r.player, name: r.name, avatar: r.avatar, cos: r.cos, car: r.car, val: fmt(r.score) })));
            lb.innerHTML = list.length ? list.map((r, i) => i < 3 ? '' : `<li class="lbbn bn-${safeCos(r.cos).b} ${isMe(r) ? 'me' : ''}" data-p="${esc(r.driver_id || r.player)}">
                <span class="rk">${i + 1}</span>${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}<span class="rname" translate="no">${esc(r.name)}<small>${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}${esc(carName(r.car))}</small></span>
                <span class="rn">${fmt(r.score)}</span><span class="rv">${kmText(r.km)}</span></li>`).join('')
              : leer(reiter === 'week' ? 'board.emptyWeek' : 'board.empty');
            const ich = list.findIndex(isMe);
            meBtn.hidden = ich < 0;
            // eigener Platz: steht er nicht in der geladenen Liste, kennt ihn nur der Server; ohne Antwort bleibt die Zeile weg
            if (ich >= 0) zeigePlatz({ rank: ich + 1, score: list[ich].score, km: list[ich].km }, reiter, geladen.length);
            else if (save.profile.name && save.profile.token) eigenerPlatz(save, reiter, geladen.length).then((x) => { if (id === req) zeigePlatz(x, reiter, geladen.length); }).catch(() => {});
          } catch {
            if (id === req) lb.innerHTML = leer('board.error.board');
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
          lb.innerHTML = leer('board.search.running');
          try {
            const list = (await findDrivers(q)).filter(notBlocked);
            if (id !== req) return;
            lb.innerHTML = list.length ? list.map((r) => `<li class="lbbn bn-${safeCos(r.cos).b}" data-p="${esc(r.driver)}">${framed(avatar(r.name, r.avatar, 'sm'), safeCos(r.cos).f, 'frsm')}
                <span class="rname" translate="no">${esc(r.name)}<small>#${esc(r.driver)}</small></span><span class="rv">${logoImg(r.car && vehicleInfo(r.car).logoSmall, 'rlogo', 14)}</span></li>`).join('')
              : leer('showroom.error.notFound');
          } catch { if (id === req) lb.innerHTML = leer('board.search.offline'); }
        });
        // Einträge auch per Tastatur öffnen
        new MutationObserver(() => lb.querySelectorAll('li[data-p]:not([tabindex])').forEach((li) => { li.tabIndex = 0; })).observe(lb, { childList: true });
        lb.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('li[data-p]')) e.target.click(); });
        lb.addEventListener('click', async (e) => {
          const li = e.target.closest('li[data-p]');
          if (!li) return;
          if (/^[1-9][0-9]{7}$/.test(li.dataset.p)) { sound.play('tap', { gain: 0.4 }); openShowroom(li.dataset.p); return; }
          modal(`<p class="note">${th('common.loading')}</p>`);
          try {
            const p = await profileOf(li.dataset.p);
            if (!p) { closeModal(); return; }
            modal(`<div class="mprof">${avatar(p.name, p.avatar, 'big')}<h3 translate="no">${esc(p.name)}</h3><p class="msub">${th('board.profile.drives', { car: () => carName(p.car) })}</p></div>
              ${statsHTML(p.stats || {}, p.best)}<button class="carbtn wide" data-close>${th('common.close')}</button>`);
          } catch { modal(`<p class="note">${th('board.profile.offline')}</p><button class="carbtn wide" data-close>${th('common.close')}</button>`); }
        });
        show(lbTab);
      },
    },
    profil: {
      get title() { return t('page.profile.title'); },
      body() {
        const st = save.stats, km = (m) => th('common.unit.km', { n: () => dez(Math.round((m || 0) / 100) / 10, 0, 1) });
        const since = save.profile.statsFrom ? th('page.profile.since', { date: () => monthYear(save.profile.statsFrom) }) : th('page.profile.sinceNow');
        const playable = CARS.filter((c) => c.model);
        const cm = Object.entries(save.career?.carMeters || {}).sort((a, b) => b[1] - a[1])[0];
        const name = (k) => (CARS.find((c) => c.key === k) || {}).name || k;
        const row = (key, v, note) => `<div class="srow"><span>${th(key)}</span><b>${v}</b>${note ? `<small>${note}</small>` : ''}</div>`;
        const mins = Math.round((st.playTime || 0) / 60);
        return `<div class="scroll prof2">
            ${cardHTML(save)}
            <div class="pbtns"><button class="carbtn" id="pedit">${th('page.profile.edit.title')}</button><button class="carbtn" id="pplatebtn">${th('garage.plate.change')}</button></div>
            ${Object.keys(PLATE_FRAMES).some((k) => (save.pass && (save.pass.soon || []).includes(k))) ? `<h3 class="th">${th('page.profile.plateFrames')}</h3>
            <div class="hornlist pframes">${[['', t('page.profile.plateFrameNone')], ...Object.entries(PLATE_FRAMES).map(([k, f]) => [k, f.name])].map(([k, n]) => { const ok = !k || (save.pass.soon || []).includes(k);
              return `<button class="hornbtn${(save.plateFrame || '') === k ? ' on' : ''}" data-pframe="${k}" ${ok ? '' : 'disabled'}>${svg(ok ? 'plate' : 'lock', 18)}<span>${esc(n)}</span>${ok ? '' : `<small>${th('garage.optic.fromPass')}</small>`}</button>`; }).join('')}</div>` : ''}
            ${badgesHTML()}
            <div class="pquick"><button class="achbtn" id="pach">${svg('badge', 22)}<span><b>${th('page.achievements.title')}</b><small>${th('page.profile.countOf', { count: achvCount(save), total: TOTAL })}</small></span>${svg('right', 20)}</button>
            <button class="achbtn" id="pfriends">${svg('profile', 22)}<span><b>${th('duel.friends.heading')}</b><small>${th('page.profile.friendsText')}</small></span>${svg('right', 20)}</button></div>
            <button class="achbtn" id="pshow">${svg('car', 22)}<span><b>${th('showroom.mine.title')}</b><small>${th('showroom.mine.text')}</small></span>${svg('right', 20)}</button>
            <button class="carbtn wide alt" id="pcopy">${th('page.profile.copyId', { id: String(save.profile.driverId ?? '') })}</button>
            ${showcaseHTML()}
            <h3 class="th">${th('page.best.title')}</h3>
            <div class="pbest">${bestCells()}</div>
            ${alteBestHTML()}
            <h3 class="th">${th('page.profile.titles.title')}</h3>
            <div class="prtitles">${titlesHTML()}</div>
            <h3 class="th">${th('page.profile.badges.label')} <span class="thsub">${th('page.profile.badges.limit')}</span></h3>
            <div class="prbadges">${badgePick()}</div>
            <h3 class="th">${th('page.profile.cosmetics.title')}</h3>
            <div class="cosrow" data-kind="banner">${cosTiles('banner')}</div>
            <div class="cosrow" data-kind="frame">${cosTiles('frame')}</div>
            <p class="cosinfo" id="cosinfo">${th('page.profile.cosmetics.hint')}</p>
            <h3 class="th">${th('page.events.title')}</h3>
            <div class="evlist">${evOverview()}</div>
            <h3 class="th">${th('page.profile.stats.title')} <span class="thsub">${th(showroomOf(save).priv.profile ? 'page.profile.stats.public' : 'page.profile.stats.private')}</span></h3>
            ${row('showroom.stats.kilometers', km(st.meters))}${row('page.stats.runs', zahl(st.runs || 0))}
            ${row('showroom.stats.topSpeed', esc(kmh(st.topSpeed || 0)))}${row('page.stats.longestRun', km(st.bestMeters))}
            ${row('page.stats.record', fmt(save.best || 0))}
            ${row('page.profile.stats.closePasses', zahl((st.knapp || 0) + (st.haarscharf || 0)))}
            
            ${row('page.profile.stats.playTime', mins >= 60 ? th('common.time.hoursMinutes', { h: Math.floor(mins / 60), m: mins % 60 }) : th('common.time.minutes', { count: mins }))}
            <h3 class="th">${th('showroom.stats.cars')}</h3>
            ${row('page.profile.cars.owned', th('page.profile.countOf', { count: save.cars.owned.length, total: playable.length }))}
            <div class="sbar"><i style="width:${Math.round(100 * save.cars.owned.length / Math.max(1, playable.length))}%"></i></div>
            ${row('showroom.stats.mostDriven', cm ? esc(name(cm[0])) : '–', cm ? km(cm[1]) : '')}
            ${row('page.profile.cars.selected', esc(name(save.cars.selected)))}
            <h3 class="th">${th('common.currency.coins')} <span class="thsub">${th('page.profile.coins.onlyYou')}</span></h3>
            ${row('page.profile.coins.earned', crTxt(st.coinsEarned || 0))}${row('page.profile.coins.spent', crTxt(st.coinsSpent || 0), since)}
            ${row('page.plate.balance', crTxt(save.coins))}
            <button class="carbtn wide alt" id="psettings">${svg('settings', 18)}${th('settings.title')}</button>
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
          try { await navigator.clipboard.writeText(save.profile.driverId); e.target.textContent = t('page.profile.idCopied'); } catch { e.target.textContent = t('page.profile.idShow', { id: String(save.profile.driverId ?? '') }); }
        });
        body.querySelector('#pedit').addEventListener('click', () => editProfile(() => open('profil')));
        body.querySelectorAll('.cosrow').forEach((rowEl) => rowEl.addEventListener('click', (e) => {
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          const kind = rowEl.dataset.kind, item = (kind === 'banner' ? BANNERS : FRAMES).find((x) => x.key === b.dataset.k);
          const stt = cosStatus(save, kind, item), info = body.querySelector('#cosinfo');
          if (!stt.ok) {
            const w = { name: () => roh(`<b>${esc(item.name)}</b>`), rarity: () => RARITY[item.r], condition: () => condText(item.c) };
            info.innerHTML = `${svg('lock', 14)} ${item.c && item.c[0] !== 'gift' ? th('page.profile.cosmetics.lockedProgress', { ...w, percent: () => prozent(Math.floor((stt.p || 0) * 100)) }) : th('page.profile.cosmetics.locked', w)}`;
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
          info.innerHTML = `${svg('check', 14)} ${th('page.profile.cosmetics.selected', { name: () => roh(`<b>${esc(item.name)}</b>`) })}`;
        }));
      },
    },
    modus: {
      get title() { return t('mode.title'); },
      body() {
        const m = save.mode === 'geister' || save.mode === 'zeit' ? save.mode : 'klassisch', W = worldById(save.world);
        const bt = ttBest(save, W.id);
        const cards = [
          { k: 'klassisch', eye: th('mode.classic.eyebrow'), n: th('mode.classic.name'), d: th('mode.classic.card'), img: 'assets/menus/tunnel.webp', rec: bestOf(save, 'klassisch') ? fmt(bestOf(save, 'klassisch')) : null },
          { k: 'geister', eye: th('mode.wrongway.eyebrow'), n: th('mode.wrongway.name'), d: th('mode.wrongway.card'), img: 'assets/menus/gegenverkehr.webp', rec: bestOf(save, 'geister') ? fmt(bestOf(save, 'geister')) : null },
          { k: 'zeit', eye: th('mode.timetrial.eyebrow', { distance: () => t('common.unit.km', { n: TT.lengthM / 1000 }), gates: TT.gates + 1 }), n: th('mode.timetrial.name'), d: th('mode.timetrial.card'), img: `assets/menus/welten/${W.id}.webp`, rec: bt ? fmtTime(bt.time) : null },
          { k: 'duel', eye: th('mode.duel.eyebrow'), n: th('mode.duel.name'), d: th('mode.duel.card'), img: 'assets/menus/duell.webp', rec: null },
        ];
        return `<div class="scroll modecards" role="radiogroup" aria-label="${th('mode.label')}">${cards.map((c, i) => `<button class="modecard" role="radio" data-mode="${c.k}" aria-checked="${c.k === m}" style="--i:${i};background-image:linear-gradient(var(--zur-seite,90deg),rgba(9,10,15,.92) 0%,rgba(9,10,15,.55) 55%,rgba(9,10,15,.15) 100%),url('${c.img}')">
            <small>${c.eye}</small><b>${c.n}</b><span>${c.d}</span>${c.rec ? `<em>${c.k === 'zeit' ? th('mode.record.time', { time: () => fmtTime(bt.time) }) : th('mode.record.points', { points: () => fmt(bestOf(save, c.k)) })}</em>` : ''}<i class="mck" aria-hidden="true">${c.k === m ? svg('check', 16) : svg('right', 18)}</i></button>`).join('')}</div>`;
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
      get title() { return t('page.menu.title'); },
      body() {
        const kachel = (k, ic, n, d) => `<button class="qtile" data-q="${k}">${ic}<b>${n}</b><small>${d}</small></button>`;      // n, d: HTML
        return `<div class="scroll"><div class="qgrid">
          ${kachel('shop', svg('cart', 26), th('shop.title'), th('page.menu.shopText'))}
          ${kachel('freunde', svg('profile', 26), th('duel.friends.heading'), th('page.menu.friendsText'))}
          ${kachel('erfolge', svg('badge', 26), th('page.achievements.title'), th('page.menu.achievementsText', { count: TOTAL }))}
          ${kachel('profil', svg('profile', 26), th('page.profile.title'), th('page.menu.profileText'))}
          ${kachel('welten', svg('flag', 26), th('page.track.title'), esc(worldById(save.world).title))}
          ${kachel('postfach', icoS(MAIL_I), th('page.mail.title'), th('page.menu.mailText'))}
          ${kachel('settings', svg('settings', 26), th('settings.title'), th('page.menu.settingsText'))}
          ${IOS_APP ? '' : kachel('code', svg('gift', 26), th('settings.gift.title'), th('page.menu.giftText'))}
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
      get title() { return t('page.mail.title'); },
      body() {
        const items = mailItems(save), unread = items.filter((x) => !x.read && !x.claimed).length, W = worldById(save.world), fm = friendMailCached();
        const fmtD = (d) => { const z = d ? new Date(d) : null; return z && !isNaN(z) ? datum(z, { day: '2-digit', month: '2-digit' }) : ''; };
        const carName = (k) => (CARS.find((c) => c.key === k) || {}).name || k;
        const giftSum = (g) => [g.coins ? t('common.amount.coins', { count: g.coins }) : '', g.diamonds ? t('common.amount.diamonds', { count: g.diamonds }) : '', ...(g.cars || []).map(carName), ...(g.items || []).map((x) => t(x.startsWith('pass:') ? 'shop.premium.name' : x.startsWith('banner:') ? 'shop.reward.banner' : 'shop.reward.frame'))].filter(Boolean).join(' · ') || t('shop.reward.other');
        const wName = (key) => worldById(String(key || '').split('|')[0]).title;
        const row = (x) => {      // title, sub, act: HTML
          let ic = svg('info', 22), title = x.title, sub = '', text = x.text || '', act = '';
          if (x.kind === 'gift') { ic = svg('gift', 22); title = th(x.claimed ? 'page.mail.giftSeen' : 'page.mail.gift'); sub = esc(giftSum(x.gift)); act = `<p class="mstate">${th(!x.claimed ? 'page.mail.creditedAlready' : x.gift.seit ? 'page.mail.credited' : 'page.mail.seen', { date: () => fmtD(x.date) })}</p>${x.claimed ? '' : `<button class="carbtn go mact" data-claim="${esc(x.gift.tx)}">${th('page.mail.open')}</button>`}`; }
          else if (x.kind === 'friend') { ic = svg('profile', 22); title = th('page.mail.friendRequest'); sub = th('page.mail.friendRequestText', { name: String(x.friend.name ?? '') }); act = `<button class="carbtn mact" data-friends>${th('page.mail.toFriends')}</button>`; }
          else if (x.kind === 'ghost') { ic = svg('flag', 22); title = th('page.mail.ghost', { name: () => (x.ghost.by && x.ghost.by.name) || t('run.ghost.friend') }); sub = th('page.mail.ghostText', { track: () => wName(x.ghost.key), time: () => fmtTime(x.ghost.time / 1000) }); act = `<button class="carbtn go mact" data-race="${esc(x.ghost.id)}">${th('page.mail.race')}</button>`; }
          else { ic = x.kind === 'system' ? svg('info', 22) : svg('star', 22); sub = th(x.kind === 'system' ? 'page.mail.kindNotice' : 'page.mail.kindNews'); title = esc(title); if (x.act && screens[x.act.screen]) act = `<button class="carbtn mact" data-goto="${esc(x.act.screen)}">${esc(x.act.label)}</button>`; }
          return `<li class="mrow${x.read || x.claimed ? '' : ' unread'}" data-id="${esc(x.id)}">
              <button class="mhead" aria-expanded="false">${ic}<span><b>${title}</b><small>${sub}</small></span><time>${fmtD(x.kind === 'friend' ? x.friend.at : x.date)}</time></button>
              <div class="mbody" hidden>${text ? `<p>${esc(text)}</p>` : ''}${act}</div></li>`;
        };
        const note = fm.err === 'profil' ? 'page.mail.needName' : fm.err === 'setup' ? 'page.mail.setup' : fm.err === 'offline' ? 'page.mail.offline' : '';
        return `<div class="scroll">
            <div class="mhero" style="background-image:linear-gradient(180deg,rgba(9,10,15,.1),rgba(9,10,15,.85)),url('assets/menus/welten/${W.id}.webp')"><small>${th('page.mail.hero')}</small><b>${unread ? th('page.mail.unread', { count: unread }) : th('page.mail.allRead')}<i>.</i></b></div>
            <h3 class="th">${th('page.mail.messages')}</h3>
            <ul class="mlist">${items.map(row).join('')}</ul>
            ${note ? `<p class="pnote">${th(note)}</p>` : ''}
          </div>`;
      },
      bind(body) {
        loadFriendMail(save).then(() => { if (openName === 'postfach' && !body.querySelector('.mrow .mbody:not([hidden])')) { const st = body.querySelector('.scroll')?.scrollTop || 0; body.innerHTML = screens.postfach.body(); screens.postfach.bind2(body); const sc = body.querySelector('.scroll'); if (sc) sc.scrollTop = st; } paintMailDot(); }).catch(() => {});
        screens.postfach.bind2(body);
        body._neuText = () => neuZeichnen(body, () => {
          const auf = new Set([...body.querySelectorAll('.mhead[aria-expanded="true"]')].map((h) => h.closest('.mrow').dataset.id));
          body.innerHTML = screens.postfach.body(); screens.postfach.bind2(body);
          body.querySelectorAll('.mrow').forEach((li) => { if (auf.has(li.dataset.id)) { li.querySelector('.mbody').hidden = false; li.querySelector('.mhead').setAttribute('aria-expanded', 'true'); } });
        });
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
            if (on && markRead(save, li.dataset.id)) { li.classList.remove('unread'); writeSave(save); paintMailDot(); const n = mailUnread(save), z = body.querySelector('.mhero b'); if (z) z.firstChild.data = n ? t('page.mail.unread', { count: n }) : t('page.mail.allRead'); }
            return;
          }
          const claim = e.target.closest('[data-claim]');
          if (claim) {
            if (claim.disabled) return;
            claim.disabled = true; claim.textContent = t('page.mail.opening');   // gutgeschrieben ist es schon beim Eintreffen; doppeltes Tippen: nur eine Lieferung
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
            ttChoice = { kind: 'friend', id: g.id, name: (g.by && g.by.name) || null, key: g.key };      // ohne Namen setzt die Anzeige „Freund“ ein
            open('zeitrennen');
            return;
          }
          const go = e.target.closest('[data-goto]');
          if (go) open(go.dataset.goto);
        });
      },
    },
    settings: {
      get title() { return t('settings.title'); },
      body() {
        const s = save.settings;
        const ac = accState();
        const tabs = [['grafik', 'settings.tab.graphics'], ['sound', 'settings.tab.sound'], ['steuerung', 'settings.tab.controls'], ['konto', 'settings.account.label']];
        const tg = (id, on, key, sub = '') => `<div class="set row"><span>${th(key)}${sub ? `<small>${th(sub)}</small>` : ''}</span><button id="${id}" class="toggle" role="switch" aria-checked="${on}" aria-label="${th(key)}"><i></i></button></div>`;
        const seg = (id, val, opts) => `<div class="setseg" role="radiogroup" id="${id}" aria-label="${th(id === 'setgfx' ? 'settings.graphics.detail' : 'settings.controls.hand')}">${opts.map(([k, key]) => `<button role="radio" data-v="${k}" aria-checked="${k === val}">${th(key)}</button>`).join('')}</div>`;
        const panes = {
          grafik: `<h3 class="th">${th('settings.tab.graphics')}</h3>
            <div class="set"><span class="setl">${th('settings.graphics.detail')}<small>${th('settings.graphics.detailText')}</small></span>${seg('setgfx', s.gfx, [['auto', 'settings.graphics.auto'], ['hoch', 'settings.graphics.high'], ['niedrig', 'settings.graphics.low']])}</div>
            ${tg('setrefl', s.reflect, 'settings.graphics.reflections', s.gfx === 'niedrig' ? 'settings.graphics.reflectionsOff' : 'settings.graphics.reflectionsText')}
            ${tg('setmotion', reducedMotion(save), 'settings.graphics.reduceMotion', s.motion === null ? 'settings.graphics.reduceMotionSystem' : 'settings.graphics.reduceMotionText')}`,
          sound: `<h3 class="th">${th('settings.tab.sound')}</h3>
            <div class="set"><label for="setsound">${th('pause.sound')} <output id="setsoundv">${prozent(s.sound)}</output></label><input id="setsound" type="range" min="0" max="100" step="5" value="${s.sound}"></div>
            <div class="set"><label for="setmusic">${th('pause.music')} <output id="setmusicv">${prozent(s.music)}</output></label><input id="setmusic" type="range" min="0" max="100" step="5" value="${s.music}"></div>
            ${Object.entries(KLANGGRUPPEN).map(([k, g]) => `<div class="set"><label for="setk_${k}">${esc(g.name)} <output id="setk_${k}v">${prozent(s.klang[k])}</output></label><input id="setk_${k}" data-klang="${k}" type="range" min="0" max="100" step="5" value="${s.klang[k]}"></div>`).join('')}
            ${tg('setvib', s.vibration, 'pause.vibration')}`,
          steuerung: `<h3 class="th">${th('settings.tab.controls')}</h3>
            ${tg('setcam', s.camStable, 'settings.controls.stableCamera', 'settings.controls.stableCameraText')}
            <div class="set"><span class="setl">${th('settings.controls.hand')}<small>${th('settings.controls.handText')}</small></span>${seg('sethud', s.hud, [['rechts', 'settings.controls.right'], ['links', 'settings.controls.left']])}</div>
            <h3 class="th">${th('settings.help.title')}</h3>
            <div id="tutrows"><button class="set row giftrow" id="settutdrive">${svg('right', 22)}<span>${th('settings.help.tutorial')}</span><i aria-hidden="true">${svg('right', 18)}</i></button>
            <button class="set row giftrow" id="settuttour">${svg('right', 22)}<span>${th('settings.help.menuTour')}</span><i aria-hidden="true">${svg('right', 18)}</i></button></div>`,
          konto: `<h3 class="th">${th('settings.account.label')}</h3>
            ${wieder.zeile()}${acc.visible() ? `<button class="set row giftrow accrow" id="setacc">${svg('profile', 22)}<span>${esc(ac.label)}<small>${esc(ac.sub)}</small></span><i aria-hidden="true">${svg('right', 18)}</i></button>` : ''}<button class="set row giftrow" id="setblocked">${svg('lock', 22)}<span>${th('settings.blocked.title')}<small>${th('settings.blocked.count', { count: (save.blocked || []).length })}</small></span><i aria-hidden="true">${svg('right', 18)}</i></button>${IOS_APP ? '' : `<button class="set row giftrow" id="setgift">${svg('gift', 22)}<span>${th('settings.gift.title')}</span><i aria-hidden="true">${svg('right', 18)}</i></button>`}
            <h3 class="th">${th('settings.privacy.title')}</h3>
            ${[['profile', 'settings.privacy.profile'], ['showroom', 'settings.privacy.showroom'], ['plate', 'settings.privacy.plate'], ['stats', 'settings.privacy.stats']].map(([k, key]) => `<div class="set row">
              <span>${th(key)}</span><button class="toggle" role="switch" aria-label="${th(key)}" data-priv="${k}" aria-checked="${showroomOf(save).priv[k]}"><i></i></button></div>`).join('')}
            <p class="pnote setnote">${th('settings.privacy.plateNote', { option: () => t('settings.privacy.plate') })}</p>`,
        };
        return `<div class="settabs" role="tablist">${tabs.map(([k, key]) => `<button role="tab" data-tab="${k}" aria-selected="${k === setTab}">${th(key)}</button>`).join('')}</div>
          <div class="scroll setpane" role="tabpanel">${sprachmenue ? sprachmenue.zeileHTML() : ''}${panes[setTab] || panes.grafik}</div>`;      // Sprache steht über jedem Bereich: der Rückweg muss ohne Lesen zu finden sein
      },
      bind(body) {
        const q = (sel) => body.querySelector(sel);
        if (sprachmenue) sprachmenue.bindeZeile(body);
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
        flip('#setmotion', 'motion', (on) => { pref('motion', on); const sm = q('#setmotion')?.closest('.set')?.querySelector('small'); if (sm) sm.textContent = t('settings.graphics.reduceMotionText'); });
        const r = q('#setsound');
        r?.addEventListener('input', () => { save.settings.sound = Number(r.value); q('#setsoundv').textContent = prozent(r.value); onSettings(); });
        body.querySelectorAll('[data-klang]').forEach((x) => x.addEventListener('input', () => { save.settings.klang[x.dataset.klang] = Number(x.value); q(`#${x.id}v`).textContent = prozent(x.value); onSettings(); }));
        const mu = q('#setmusic');
        mu?.addEventListener('input', () => { save.settings.music = Number(mu.value); q('#setmusicv').textContent = prozent(mu.value); onSettings(); });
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
  /** Seite mit eigenem Zustand nach einem Sprachwechsel neu zeichnen: Rollstand und Fokus bleiben */
  function neuZeichnen(body, malen) {
    const alle = () => [...body.querySelectorAll('*')], fokus = alle().indexOf(document.activeElement), sc = grabScroll();
    malen(); putScroll(sc);
    if (fokus >= 0) { const e = alle()[fokus]; if (e) e.focus({ preventScroll: true }); }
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
      modal(`<div class="wbox"><h3>${th('page.saveFailed.title')}</h3><p class="note">${th(acc.visible() ? 'page.saveFailed.textAccount' : 'page.saveFailed.text')}</p>
        <button class="carbtn go wide" data-close>${th('restore.blocked.ok')}</button></div>`);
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
    const { title, titleId, score, meters, stats, earned, distPts, coins, credits = [], record, best, missionsDone = [], bestKm = null, labels = null, adDouble = null, rated = null } = r;
    const points = Object.keys(earned)
      .filter((k) => k !== 'meister' || earned[k] > 0)
      .sort((a, b) => earned[b] - earned[a])
      .map((k) => ({ label: () => (labels && labels[k]) || ACTIONS[k].label, n: stats[k] || 0, value: earned[k] }));
    points.push({ label: () => t('page.result.distance'), n: 0, value: distPts });
    let shownCoins = coins;
    crashView.show({
      title, titleId, mode: r.modeLabel || (() => t('mode.classic.name')), score, meters, record: !!record, best: best ?? null,
      bestText: bestKm !== null ? () => t('page.result.best', { points: () => fmt(best), distance: () => t('common.unit.km', { n: () => dez(bestKm, 1) }) }) : null,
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
    showWish();
    paintWallets();
  }
  /** Wunschauto: verbleibende Strecke und fehlende Münzen */
  function showWish() {
    const w = save.career && save.career.wish && vehicle(save.career.wish);
    const wst = w && carState(save, w.key);
    wishEl.hidden = !w || wst.owned;
    if (w && !wst.owned) {
      wishEl.innerHTML = `${svg('star', 13)}<b>${esc(w.name)}</b>` + (wst.status === 'soon' ? ` · ${th('garage.soon')}` : '')
        + (!w.special && wst.kmLeft > 0 ? ` · ${th('garage.wish.kmLeft', { km: () => dez(wst.kmLeft / 1000, 0, 1) })}` : '') + (!w.special && wst.missingCr > 0 ? ` · ${th('garage.wish.coinsLeft', { price: betrag(wst.missingCr) })}` : '')
        + (w.special ? ` · ${th('garageList.status.specialTask')}` : '');
    }
  }
  refresh();

  renderChip();
  const showGarage = (key) => { focusKey = key || null; open('garage'); };
  /** Der Server hat einen Kauf wegen eines veralteten Preises abgelehnt (coins.js): Artikel und Münzen sind zurückgetauscht */
  const kaufZurueck = (grund = 'preis') => { onCar(); refresh(); modal(`<div class="buyconf"><h3>${th('page.refund.title')}</h3><p class="tuinfo">${th(grund === 'funds' ? 'page.refund.funds' : 'page.refund.price')}</p><button class="carbtn go wide" data-close>${th('common.ok')}</button></div>`); };
  return { verbinde: (g) => { spiel = g; }, kaufZurueck, registerExtMenu, accountBoot, accountDialog, onboard, renderChip, showGarage, showIdle, refresh, refreshPass, passLevelUp, openShowroom, showResult, hideResult, close, showDaily, maybeDaily: () => meldungen.melde('tagesbonus', () => aufg.maybeDaily()), melde: meldungen.melde, meldeQuelle: meldungen.quelle, zurueck: ebenen.zurueck, frei: () => menueFrei('einladung'), get ebene() { return ebenen.oberste(); }, get dailyOpen() { return aufg.popOpen; }, open, get screen() { return openName; }, get sheetOpen() { return !!openName; }, get resultOpen() { return crashView.open; }, crashView };
}
