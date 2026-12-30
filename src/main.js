// Highway Overdose – Hauptschleife: Welt, Auto, Verkehr, Ausfahrten, Baustellen, Punkte.
import { t, th, texte, esc, dez, km, kmh as kmhText, prozent, beiWechsel, ausSpielstand, wahl as sprachwahl } from './i18n.js?v=20261230034800';
import { createSprachmenue } from './sprachmenue.js?v=20261230034800';
import { walletHTML, paintWallets } from './wallet.js?v=20261230034800';
import { needsSetup, ensureIdentity } from './profile.js?v=20261230034800';
import * as THREE from 'three';
import { SPEED, BREMSE, CRASH, STEER, ROAD, NITRO, GHOST, ADS, STRECKENBONI, KURVE, POLIZEI, kurve, kmh, paceKmh, startKmhOf } from './config.js?v=20261230034800';
import { createAds } from './ads.js?v=20261230034800';
import { startCoins, book, earn as earnCoins } from './coins.js?v=20261230034800';
import { nimmZurueck } from './kauf.js?v=20261230034800';
import { vfOf } from './ghost.js?v=20261230034800';
import { createWorld, laneX } from './world.js?v=20261230034800';
import { OppTraffic } from './decor.js?v=20261230034800';
import { Player } from './player.js?v=20261230034800';
import { npcReady, npcProbe, nachruesten, NPC_LOOKS, npcStand } from './npccars.js?v=20261230034800';
import { lowEnd } from './underglow.js?v=20261230034800';
import { Traffic } from './traffic.js?v=20261230034800';
import { ChaseCamera } from './camera.js?v=20261230034800';
import { Cockpit } from './cockpit.js?v=20261230034800';
import { createInput } from './input.js?v=20261230034800';
import { Bildtakt } from './bildtakt.js?v=20261230034800';
import { Bildqualitaet, STUFEN } from './bildqualitaet.js?v=20261230034800';
import { Features } from './features.js?v=20261230034800';
import { Score } from './scoring.js?v=20261230034800';
import { Police } from './police.js?v=20261230034800';
import { Particles } from './particles.js?v=20261230034800';
import { damageCar, repairCar } from './damage.js?v=20261230034800';
import { RAIL_INNER } from './world.js?v=20261230034800';
import { loadSignFont, setSignAniso, setSignColor } from './signs.js?v=20261230034800';
import { loadSave, writeSave, recordRun, customFor, selOf, importData } from './save.js?v=20261230034800';
import { createAdmin } from './admin.js?v=20261230034800';
import { applyCustom, defaultCustom, normalizeOptik } from './custom.js?v=20261230034800';
import { setPlate, updatePopups, tailMaterial, attachNitro, setNitro, hasModel, usesModel, buildCar } from './cars.js?v=20261230034800';
import { ShoulderEvents } from './shoulder.js?v=20261230034800';
import { Kontrollverlust } from './kontrolle.js?v=20261230034800';
import { loadModel } from './glbcar.js?v=20261230034800';
import { kitLaden } from './bodykit.js?v=20261230034800';
import { vorbereiten } from './lenkung.js?v=20261230034800';
import { tuneOf, tunedCar, steerOf, nitroOf, lowerCar, plateOf } from './tuning.js?v=20261230034800';
import { initCareer, migrateCareer, RunCredits, checkSpecials } from './career.js?v=20261230034800';
import { finishRun, refreshMissions } from './missions.js?v=20261230034800';
import { createTutorial } from './tutorial.js?v=20261230034800';
let tut = null;                     // Tutorial (tutorial.js), wird unten angelegt
import { createRivals, hasReady } from './rivals.js?v=20261230034800';
import { createRivalsUI } from './rivals-ui.js?v=20261230034800';
let rv = null, rvUI = null;         // Rivalen (rivals.js), werden unten angelegt
let race = null;                    // laufendes Rivalen-Rennen { r, rev, prevMode }
let rvSlow = { s: 1, t: 0 };        // Zeitlupe beim Zieleinlauf
import { sync as onlineSync, pushScore, giftShown, giftsOf, recoverGifts, rpc as onlineRpc } from './online.js?v=20261230034800';
import { syncShowroom } from './showroom.js?v=20261230034800';
import { hornSound } from './custom.js?v=20261230034800';
import { createDriveFx } from './drivefx.js?v=20261230034800';
import { createDelivery } from './delivery.js?v=20261230034800';
import { tickUnderglow } from './underglow.js?v=20261230034800';
import { Tacho } from './tacho.js?v=20261230034800';
import { EventDirector, mulberry32 } from './events.js?v=20261230034800';
import { createDuel } from './duel.js?v=20261230034800';
import { syncPass, beginRun as passBeginRun, addRun as passAddRun, passOf, levelOf as passLevelOf } from './pass.js?v=20261230034800';
import { Weather } from './weather.js?v=20261230034800';
import { createUI } from './ui.js?v=20261230034800';
import { initAccount } from './account.js?v=20261230034800';
import { initShop, refresh as shopRefresh } from './shop.js?v=20261230034800';
import { TrackBonus } from './streckenboni.js?v=20261230034800';
import { seasonInfo } from './pass.js?v=20261230034800';
import { PASS } from './pass-config.js?v=20261230034800';
import { Overlay } from './overlay.js?v=20261230034800';
import { Skidmarks } from './skidmarks.js?v=20261230034800';
import { Garage, carByKey } from './garage.js?v=20261230034800';
import { Sound } from './audio.js?v=20261230034800';
import { Music } from './music.js?v=20261230034800';
import { Landscape } from './landscape.js?v=20261230034800';
import { worldById } from './worlds.js?v=20261230034800';
import { Draft } from './draft.js?v=20261230034800';
import { Schnellfahrer } from './schnellfahrer.js?v=20261230034800';
import { initMastery, masteryAfterRun } from './mastery.js?v=20261230034800';
import { initAchv, evaluateAchv, bookRun, bump, achvLines } from './achievements.js?v=20261230034800';
import { TT, TimeTrialRun, TrialGates, TrialHUD, recordTrial, showTrialResult, ttKey, ttBest } from './timetrial.js?v=20261230034800';
import { reducedMotion, lowGfx } from './prefs.js?v=20261230034800';
import { logGift, isRead } from './mail.js?v=20261230034800';
import { createUnlock, enqueueUnlocks } from './unlock.js?v=20261230034800';
import { createAutobild } from './autobild.js?v=20261230034800';
import { Recorder, ReplayGhost, decodeRec, validateRec, encodeRec, storeOwnGhost, loadOwnGhost } from './replay.js?v=20261230034800';

texte(document);                    // feste Texte der Seite in der gewählten Sprache

// iPhone als App (Home-Bildschirm oder iOS-App): 100dvh passt dort nicht. Die Höhe kommt aus der echten Ansicht (innerHeight).
// iOS-Fehler: Oft endet die Ansicht ~59 px über dem Bildschirmrand, darunter liegt ein Streifen, den keine Seite nutzen kann.
// Dann darf #stage nicht bis zum Bildschirmrand reichen (sonst ist unten alles abgeschnitten). Nur der untere Sicherheitsrand
// (Abstand zur Home-Leiste) darf unter der Ansicht verschwinden – dort liegt nur Polster, kein Inhalt.
// Schrumpft die Ansicht erst später (z. B. nach der Tastatur), wird #stage einmal kurz ausgeblendet, damit WebKit neu misst.
{
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const full = ios && (navigator.standalone === true || !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()));
  if (full) {
    const probe = (side) => { const d = document.createElement('div'); d.id = `safe-probe-${side}`; d.setAttribute('aria-hidden', 'true');
      d.style.cssText = `position:fixed;left:0;top:0;width:0;height:env(safe-area-inset-${side},0px);visibility:hidden;pointer-events:none`;
      document.documentElement.appendChild(d); return () => d.getBoundingClientRect().height || 0; };
    const safeB = probe('bottom'), safeT = probe('top');
    const best = { p: 0, l: 0 };
    let tries = 0, healT = 0, kept = 0, lage = null;
    const portrait = () => innerHeight >= innerWidth;
    const typing = () => { const a = document.activeElement; return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.isContentEditable); };
    const viewH = () => { const v = window.visualViewport; return v && v.height > 0 && v.height < innerHeight - 4 ? v.height : innerHeight; };
    const screenH = () => (portrait() ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height));
    const shrunk = () => !typing() && viewH() < (portrait() ? best.p : best.l) - 4;
    const setH = () => {
      const p = portrait(), sh = screenH();
      if (typing() && kept && p === lage) return;         // Tastatur offen: Höhe halten
      const vh = typing() ? innerHeight : viewH();        // mit offener Tastatur gedreht: neue Lage, aber nicht auf den Rest über der Tastatur schrumpfen
      lage = p;
      if (p) best.p = Math.max(best.p, vh); else best.l = Math.max(best.l, vh);
      if (!shrunk()) tries = 0;
      const strip = vh < sh - 4 && safeT() > 0;           // Seite beginnt oben am Rand, unten fehlt ein Streifen
      const h = Math.round(Math.min(sh, vh + (strip ? safeB() : 0)));
      kept = h;
      document.documentElement.style.setProperty('--app-h', `${h}px`);
    };
    const flip = () => { const st = document.getElementById('stage'); if (st) { st.style.display = 'none'; void st.offsetHeight; st.style.display = ''; } };
    const heal = () => {
      setH();
      if (!shrunk() || tries >= 2) return;
      tries++; flip(); setTimeout(setH, 300);
    };
    const healSoon = (ms = 140) => { clearTimeout(healT); healT = setTimeout(heal, ms); };
    setH();
    setTimeout(() => { if (viewH() < screenH() - 4 && !typing()) { flip(); setTimeout(setH, 300); } }, 600);   // einmal beim Start
    addEventListener('resize', () => { setH(); if (shrunk()) healSoon(); });
    addEventListener('orientationchange', () => setTimeout(setH, 250));
    document.addEventListener('focusout', () => { healSoon(140); setTimeout(heal, 700); }, true);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) healSoon(300); });
  }
}

if (window.__load) window.__load(45);   // Spielcode und three.js sind geladen

const canvas = document.querySelector('#c');
const stage = document.querySelector('#stage');
const $ = (s) => document.querySelector(s);
const hud = {
  top: $('#hud'), dist: $('#dist'), hint: $('#hint'), title: $('#title'),
  crash: $('#crash'), crashScore: $('#crashScore'),
  dots: [...document.querySelectorAll('#dots i')], chasebar: $('#chasebar'), chasefill: $('#chasefill'),
  chasetime: $('#chasetime'), glow: $('#glow'), banner: $('#banner'), shoulder: $('#shoulder'), shoulderT: $('#shoulderT'),
  dash: $('#dash'), nitroBtn: $('#nitrobtn'), nitroCount: $('#nitrocount'), nitroRing: document.querySelector('#nitrobtn .nring'),
  pauseBtn: $('#pausebtn'), camBtn: $('#cambtn'),
};
const tacho = new Tacho($('#tacho'));
// Versionsnummer oben rechts im Startbildschirm (aus dem Zeitstempel der Datei): so sieht man, ob das Update da ist
export const BUILD = (() => {
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  return v.length >= 12 ? `${v.slice(6, 8)}.${v.slice(4, 6)}. ${v.slice(8, 10)}:${v.slice(10, 12)}` : 'dev';
})();
const zeigeVersion = () => { $('#build').textContent = t('system.version', { version: BUILD }); };
zeigeVersion();
hud.dist.textContent = km(0);                  // Startwert, bis das erste Bild gerechnet ist
loadSignFont();

// Android (z. B. Galaxy S20 FE, Note 20): viele Pixel, 120-Hz-Bildschirm, wird schnell warm → sparsamer starten
const ANDROID = /Android/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: ANDROID ? 'default' : 'high-performance' });
// scharf auf dem Handy, aber nicht mehr Pixel als nötig; wird bei Ruckeln automatisch gesenkt
let pixelRatio = Math.min(window.devicePixelRatio || 1, ANDROID ? 1.35 : 1.75);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const world = createWorld(scene, renderer);
if (window.__load) window.__load(65);   // Welt gebaut
setSignAniso(world.assets.aniso);
const features = new Features(scene, world.assets);
// Landschaft (Gelände, Baumgruppen, Brücken, Windräder, Horizont) ersetzt die alten Baumreihen und die flache Wiese
const land = new Landscape(scene, features, { aniso: world.assets.aniso, quality: ANDROID ? 'low' : 'high' });
world.trees.visible = false;
for (const m of world.outerGrass) m.visible = false;
for (const m of [...features.crownInst, features.trunkInst]) m.visible = false;
world.onAtmo = (a) => land.setAtmosphere(a);
const player = new Player(scene);
const traffic = new Traffic(scene);
const draft = new Draft();
const schnell = new Schnellfahrer({ traffic, player, stehend: () => shoulderEv.obstacles(state.scroll) });   // schneller Vordermann für den Windschatten
const ttGates = new TrialGates(scene);
let ttHud = null;              // Anzeige des Zeitrennens (wird bei der ersten Zeitfahrt angelegt)
let ttRec = null, ttGhost = null;   // Aufzeichnung der laufenden Zeitfahrt und gewählter Geist (replay.js)
const ttGhostEl = document.createElement('div'); ttGhostEl.id = 'ttghost'; ttGhostEl.hidden = true; ttGhostEl.setAttribute('aria-live', 'off');
// schmale hellblaue Ladeanzeige für den Windschattenschub
const draftBar = document.createElement('div');
draftBar.id = 'draftbar'; draftBar.setAttribute('aria-hidden', 'true');
draftBar.innerHTML = `<span data-t="run.draft.label">${th('run.draft.label')}</span><i><b></b></i>`;
// Zusätze „· bereit“ und „· ausscheren“ setzt style.css hinter das Wort (attr)
const draftZusatz = () => { const d = draftBar.firstChild.dataset; d.ready = t('run.draft.ready'); d.pull = t('run.draft.pullOut'); };
draftZusatz();
document.getElementById('dash').appendChild(draftBar);
let draftShown = '', draftFrei = '';
function paintDraft() {
  if (state.mode !== 'run' && draft.phase !== 'idle') draft.cancel();
  if (draft.phase === 'boost' && draftShown !== 'boost' && state.mode === 'run') bump(save, 'draft');   // ausgelöster Schub (Erfolge)
  const m = draft.meter, ph = m > 0 ? draft.phase : '';
  if (ph !== draftShown) { draftShown = ph; draftBar.className = ph; }
  if (ph) draftBar.lastChild.firstChild.style.transform = `scaleX(${m.toFixed(3)})`;
  const frei = draft.seiten(traffic.cars, player, state.speed);
  if (frei !== draftFrei) draftBar.dataset.frei = draftFrei = frei;
}
const chase = new ChaseCamera();
const fx = new Particles(scene);
const shoulderEv = new ShoulderEvents(scene, features, fx);   // Blitzer und Pannenautos auf dem Standstreifen
const police = new Police(scene);
const score = new Score({ score: $('#score'), mult: $('#mult'), bar: $('#combobar'), popups: $('#popups') });
const skid = new Skidmarks(scene);
const weather = new Weather(scene, world, renderer, tailMaterial());
const overlay = new Overlay(stage);

// Spielstand, Sound, Menü
const save = loadSave();
// Sprache vor dem ersten Speichern festhalten: ohne Eintrag gilt ein Spielstand als „von früher“ und bliebe auf Deutsch (sprachstart.js, ausStand)
if (!save.settings.sprache && sprachwahl().m !== 'bestand') save.settings.sprache = { m: sprachwahl().m === 'manuell' ? 'manuell' : 'auto', k: sprachwahl().k };
// Karriere (Münzen, Kilometer, Sonderaufgaben) auf Stand bringen; Platzhalter sind nie im Besitz oder ausgewählt
save.career = migrateCareer(save.career, save);
initCareer(save);
initMastery(save);          // Meisterschaft: bisher erreichte Stufen still übernehmen
// Erfolge: beim allerersten Mal still aus den Statistiken nachtragen; später Dazugekommenes (z. B. Kauf kurz vor dem Schließen) wird gezeigt
const achvBekannt = !!(save.achv && save.achv.got);
initAchv(save);
checkSpecials(save);    // schon erfüllte Sonderaufgaben: jetzt eingebaute Autos freischalten (vor dem Nachtragen, sie zählen für „Meine Sammlung“)
const achvStart = evaluateAchv(save);
writeSave(save);
const credits = new RunCredits(save);
// Streckenwelt: zuletzt gewählte (unbekannt -> Autobahn); Wechsel nur außerhalb einer Fahrt
function applyWorld(id) {
  const W = worldById(id);
  if (save.world !== W.id) { save.world = W.id; writeSave(save); }
  land.setWorld(W); weather.setWorld(W); setSignColor(W.signColor);
  stage.dataset.world = W.id;
  return W.id;
}
applyWorld(save.world);
let creditSaveT = 0;
// während der Fahrt in einer Leerlaufpause sichern, damit das Schreiben kein Bild aufhält
const sichereFahrt = () => {
  const los = () => { if (credits.dirty) { writeSave(save); credits.dirty = false; } };
  if (window.requestIdleCallback) requestIdleCallback(los, { timeout: 1500 }); else los();
};
// verdiente Münzen und Kilometer sofort sichern, wenn die App in den Hintergrund geht
for (const ev of ['pagehide', 'visibilitychange']) window.addEventListener(ev, () => { if (credits.dirty) { writeSave(save); credits.dirty = false; } });
const oppTraffic = new OppTraffic(traffic);
traffic.oncoming = save.mode === 'geister';   // zuletzt gewählter Spielmodus
const ghostMode = () => traffic.oncoming;
let duel = null;                 // 1v1-Runde: { seed, ... } (duel.js)
const sound = new Sound(new URL(import.meta.url).searchParams.get('v') || '0');
const evDir = new EventDirector({ scene, traffic, features, weather, sound, score, save, banner: (t, w) => banner(t, w), stage, steht: () => !!state.paused || state.mode !== 'run' });
sound.volume = save.settings.sound / 100;
sound.setGruppen(save.settings.klang);
// Ego-Perspektive: stellt chase.cam in den Fahrersitz und zeichnet den Innenraum davor (cockpit.js). Ohne sie bleibt alles wie bisher
const cockpit = new Cockpit({ renderer, scene, stage, chase, player, traffic, police, world, weather, land, sound, score, save, get state() { return state; } });
const music = new Music(sound);
music.volume = save.settings.music / 100;
// Werbung (belohnte Videos): nur aktiv, wenn die App das AdMob-Plugin hat (Android-Test-App), sonst alles aus
const ads = createAds({ sound, music });
if (ads.available()) setTimeout(() => ads.init(), 2000);
const vib = (p) => { if (save.settings.vibration && navigator.vibrate) navigator.vibrate(p); };
// Streckenboni: Funde auf der Fahrbahn (Herz, Superboost, XP, Diamant) – nur Klassisch/Geisterfahrer, nichts wird gespeichert
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(',');
const bonus = new TrackBonus({ belegt: () => state.mode === 'run' && (pol.bannerT > 0 || kv.meldet), scene, stage, sound, vib, flash: (c) => overlay.doFlash(0.12, hex2rgb(c)) });
bonus.onSuper = () => { drive.exhaustStart(); };
bonus.onDiamond = () => { shopRefresh().then(() => ui.refresh()).catch(() => {}); };
const runStats = () => { const s = score.stats, ed = evDir.runDone || {}; return { knapp: s.knapp || 0, haarscharf: s.haarscharf || 0, abgehaengt: s.abgehaengt || 0, events: Object.values(ed).reduce((a, b) => a + b, 0), rtw: ed.rtw || 0 }; };
const garage = new Garage(scene.environment);
try { garage.studioEnv(renderer); } catch (e) { console.warn('Garage: Studio-Umgebung nicht erstellt', e); }
garage.canvas = renderer.domElement;
// Bild des eigenen Autos für Profil und Ergebnis: nur im Menü und in Ruhe aufnehmen, nie während der Fahrt
const autobild = createAutobild({ renderer, garage, player, auto: () => (state.car && state.car.key) || save.cars.selected,
  darf: () => state.mode === 'idle' && !delivery.active && !admin.photo, danach: () => renderer.render(scene, chase.cam) });
// dein Auto mit gewählter Optik und Kennzeichen
/** nur der eigene Wagen: auch dunkle Anbauteile und Felgen werfen Schatten, sonst hat er helle Streifen (im Verkehr wäre das zu teuer) */
function vollerSchatten(car) {
  for (const k of ['paint', 'glass', 'tire', 'dark', 'trim', 'rim']) { const m = car.meshes[k]; if (m) { m.castShadow = true; m.material.shadowSide = THREE.DoubleSide; } }
}
/** Verkehr: so viel schneller ist dein Auto beim Start. Im 1v1 fester Wert (schnellstes Auto), damit beide dieselben Reihen bekommen */
function startTempo() { traffic.startRel = duel || state.timeTrial ? 58 : 0; }      // nur mit dem Leihwagen (1v1, Zeitrennen) vorab entzerrt; sonst fordern schnelle Autos vom ersten Meter an, wie früher
let probeWahl = null;            // eigenes Auto, das bei der Probefahrt ausgewählt war
// Jedes Spielerauto bringt ein Punktlicht mit (underglow.js). Bis es da ist, hält ein dunkles den Platz frei: Ändert sich die Zahl der Lichter,
// übersetzt three.js die Shader aller Materialien neu.
const platzLicht = new THREE.PointLight(0xffffff, 0, 2.2, 2); if (!lowEnd) scene.add(platzLicht);
let autoDa = false;
function applyPlayerCar(loaner = null) {
  if (!loaner) { state.trial = null; state.trialRun = null; }   // eigenes Auto: Probefahrt vorbei
  const c = carByKey(loaner || save.cars.selected);
  // Leihauto (Rivalen): Serienzustand, Standardlack, kein Tuning, Standard-Kennzeichen
  const sel = loaner ? selOf(normalizeOptik(defaultCustom(c.paint), c.paint)) : selOf(customFor(save, c.key, c.paint));
  // Tuning des Autos: Motor (Beschleunigung, Vmax), Federung und Handling (Lenkung, Karosserie), Nitro
  const t = loaner ? null : tuneOf(save, c.key);
  const tc = tunedCar(c, t);
  const st = steerOf(t);
  player.setCar(c.shape, (car) => { applyCustom(car, sel); setPlate(car, plateOf(save, loaner ? save.cars.selected : c.key)); attachNitro(car); lowerCar(car, st.lower); vollerSchatten(car); });
  scene.remove(platzLicht);
  autobild.melde({ key: c.key, shape: c.shape, leih: !!loaner, optik: sel, tiefer: st.lower });
  player.tune = st;
  state.nitroCfg = nitroOf(t);
  state.car = tc;
  state.vmax = tc.vmax;
  tacho.setCar(tc);
  const vorher = traffic.startRel; startTempo();
  if (state.mode === 'idle' && traffic.cars.length && traffic.startRel > vorher + 3) traffic.reset(player.lane);   // schnelleres Auto: Reihen mit genug Platz neu setzen
  // Blender-Modell lädt noch: sobald es da ist, das Auto im Menü austauschen (nie mitten in der Fahrt)
  if (hasModel(c.shape) && !usesModel(c.shape)) {
    loadModel(c.shape).then(async (ok) => {
      if (ok) await vorbereiten(c.shape);
      if (!ok || (loaner ? !race : save.cars.selected !== c.key)) return;
      if (state.mode === 'idle') applyPlayerCar(); else state.carSwapPending = true;
    });
  }
}
// Start: Schrift und das Modell deines Autos laden (höchstens 6 s warten, sonst Ersatzmodell, das später getauscht wird)
/** Tuningteile eines eigenen Autos laden, falls es welche trägt */
const teileLaden = (k) => kitLaden(carByKey(k).shape, save.custom && save.custom[k] && save.custom[k].kit);
const firstModel = Promise.race([Promise.all([loadModel(carByKey(save.cars.selected).shape), teileLaden(save.cars.selected)]), new Promise((r) => setTimeout(r, 6000))]);
Promise.all([loadSignFont(), firstModel]).then(() => {
  // Notausgang: kommt die Bildschleife nicht bis zur Vorbereitung, darf der Ladebildschirm trotzdem nicht stehen bleiben
  setTimeout(() => { if (!shaderStand && !document.hidden) { shaderStand = 2; shaderFertig(); } }, 1000);
  if (state.mode !== 'idle') { state.carSwapPending = autoDa = true; return; }     // es wird schon gefahren: erst danach tauschen
  applyPlayerCar(); autoDa = true; requestAnimationFrame(prewarm);
});
// danach im Hintergrund die Modelle deiner anderen Autos holen (nacheinander, damit das Netz frei bleibt)
setTimeout(() => {
  let chain = Promise.resolve();
  const frei = () => new Promise((r) => { const p = () => (state.mode === 'run' && !state.paused ? setTimeout(p, 1500) : r()); p(); });      // nie während einer Fahrt
  for (const k of save.cars.owned) chain = chain.then(frei).then(() => loadModel(carByKey(k).shape)).then(() => vorbereiten(carByKey(k).shape)).then(() => teileLaden(k));
}, 5000);
refreshMissions(save);
// Tagesbelohnung anbieten (nicht über der Installationsseite) und online abgleichen
// Fahrerprofil: ohne fertiges Profil erst die Einrichtung (nach Lade-/Installationsseite), sonst Tagesbelohnung
function afterStart() {
  if (document.getElementById('gate') || state.mode !== 'idle') { setTimeout(afterStart, 700); return; }
  ensureIdentity(save);
  if (!sprachmenue.zeigeFehlt()) sprachmenue.zeigeHinweis();                              // allererster Start: erkannte Sprache einmal nennen, liegt über der Einrichtung
  if (needsSetup(save)) ui.onboard(); else { resumeGifts(); ui.melde('tutorial', () => tut.checkStart()); ui.showDaily(); }
}
setTimeout(afterStart, 1600);
setTimeout(() => onlineSync(save).then(() => syncShowroom(save)), 2500);
window.addEventListener('online', () => onlineSync(save));
// Hupe (Battle Pass): eigener Knopf beim Fahren, Klang je Auto (Tuning → Optik → Extras → Hupe)
{
  let hornT = 0;
  document.getElementById('hornbtn').addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const now = performance.now();
    if (now - hornT < 450) return;
    hornT = now;
    const c = save.custom && save.custom[save.cars.selected];
    sound.play(hornSound(c && c.horn), { gain: 0.95 });
  });
}

// Beim Start alle Shader auf einmal anfordern und erst zeichnen, wenn sie fertig sind: dann übersetzt die Grafikkarte sie nebeneinander.
// Ohne das wartet das erste Bild auf jeden einzeln und das ganze Spiel steht so lange. 0 = offen, 1 = läuft, 2 = fertig
const startAb = performance.now();
let shaderStand = 0, shaderFertig;
const shaderBereit = new Promise((r) => { shaderFertig = r; });
function shaderVorab() {
  const ab = performance.now(), fertig = () => { shaderStand = 2; shaderFertig(); };
  shaderStand = 1;
  try { renderer.compile(scene, chase.cam); } catch { fertig(); return; }
  const schau = () => { if (performance.now() - ab > 15000 || renderer.info.programs.every((p) => p.isReady())) fertig(); else setTimeout(schau, 15); };
  schau();
}
/** wartende NPC-Autos auf die Blender-Karosserien umrüsten: im Menü alle, während der Fahrt nur unsichtbare */
let npcWarm = false;                 // schon mit den Blender-Karosserien vorgewärmt? Einmal genügt; kommen sie mitten in der Fahrt, wird es im nächsten Menü nachgeholt
function npcNachruesten() {
  for (const [typ, l] of traffic.pool) l.forEach((c, i) => { c.look ||= NPC_LOOKS[typ][i % NPC_LOOKS[typ].length]; });      // auch der Vorrat ist damit vor der Fahrt fertig
  nachruesten([...traffic.cars.map((e) => e.car), ...oppTraffic.cars.map((c) => c.car), ...[...traffic.pool.values()].flat()], state.mode === 'idle');
}

function npcVorwaermen() {
  if (npcStand.bereit && !npcWarm) requestAnimationFrame(() => { if (shaderStand !== 2) npcVorwaermen(); else if (!npcWarm && state.mode === 'idle') warmDraw(); });
}

// Alle Effekte einmal vorab übersetzen (Polizei, Nitro, Regen), damit es beim ersten Auftauchen nicht hängt
function prewarm() {
  const undo = [];
  for (const p of police.pool) {
    const g = p.car.group;
    undo.push(() => { g.visible = false; p.light.material.opacity = 0; p.halo.material.opacity = 0; });
    g.visible = true;
    g.position.set(0, 0, -25);
    p.light.material.opacity = 0.01;
    p.halo.material.opacity = 0.01;
  }
  if (player.car) { setNitro(player.car, 0.5, 0); undo.push(() => setNitro(player.car, 0, 0)); }
  // Crash-Effekte (kaputte Scheiben und Lichter, Funken, Trümmer, Rauch) einmal vorab, damit der erste Polizei-Crash nicht hängt
  const pc = police.pool[0];
  damageCar(pc.car, new THREE.Vector3(0, 0.6, -pc.car.len / 2), new THREE.Vector3(0, 0, 1), 0.6, false);
  damageCar(pc.car, new THREE.Vector3(0, 0.6, pc.car.len / 2), new THREE.Vector3(0, 0, -1), 0.6, false);
  undo.push(() => repairCar(pc.car));
  undo.push(shoulderEv.warm());
  if (weather.rainLines && !weather.rainLines.visible) { weather.rainLines.visible = true; undo.push(() => { weather.rainLines.visible = false; }); }
  try {
    renderer.compile(scene, chase.cam);
    // Texturen schon jetzt auf die Grafikkarte laden
    renderer.initTexture(police.pool[0].light.material.map);
    if (player.car && player.car.nitro) renderer.initTexture(player.car.nitro.glowMat.map);
  } catch { /* egal */ }
  for (const f of undo) f();
  // Handys bereiten manches erst beim ersten echten Zeichnen vor: Funken, Trümmer und Rauch daher
  // ein paar Bilder lang zeichnen, versteckt im Inneren deines Autos (fahren mit dir mit), dann weg
  let n = 0;
  const tick = () => {
    if (shaderStand !== 2) { requestAnimationFrame(tick); return; }      // vorher wird nicht gezeichnet: Funken und Rauch wären ungesehen vorbei
    if (!n) {
      fx.impact(player.x, 0.55, 0.1, state.speed, 0.9, pc.car.meshes.paint.material);
      fx.smokeFrom(() => ({ x: player.x, y: 0.6, z: 0.2, vRoad: state.speed }), 1);
    }
    if (++n === 2 && !npcWarm) warmDraw();
    if (n < 4) requestAnimationFrame(tick); else fx.clear();
  };
  requestAnimationFrame(tick);
}

// Das iPhone baut die Grafik für kaputte Scheiben und Lichter erst beim ersten echten Zeichnen –
// solange friert das Bild ein, während das Spiel weiterläuft. Deshalb einmal beim Start: Streifenwagen
// und je ein Verkehrsauto jeder Sorte kaputt vor die Kamera stellen, zeichnen, sofort reparieren und das
// normale Bild darüberzeichnen. Zu sehen ist davon nichts.
function warmDraw() {
  npcWarm = npcStand.bereit;
  const undo = [];
  const show = (car, x, z) => {
    const g = car.group, vis = g.visible, pos = g.position.clone();
    g.visible = true;
    g.position.set(x, 0, z);
    damageCar(car, new THREE.Vector3(0, 0.6, -car.len / 2), new THREE.Vector3(0, 0, 1), 0.6, false);
    damageCar(car, new THREE.Vector3(0, 0.6, car.len / 2), new THREE.Vector3(0, 0, -1), 0.6, false);
    undo.push(() => { repairCar(car); g.visible = vis; g.position.copy(pos); });
  };
  const camZ = chase.cam.position.z, camX = chase.cam.position.x;
  const probe = npcProbe(); probe.position.set(camX, 1, camZ - 20); scene.add(probe); undo.push(() => scene.remove(probe));      // alle NPC-Karosserien einmal hochladen
  let i = 0;
  for (const p of police.pool) show(p.car, camX + ((i++ % 3) - 1) * 3.2, camZ - 14 - Math.floor(i / 3) * 7);
  for (const list of traffic.pool.values()) {
    if (list[0]) show(list[0], camX + ((i % 3) - 1) * 3.2, camZ - 14 - Math.floor(i / 3) * 7);
    i++;
  }
  try { renderer.render(scene, chase.cam); } catch { /* egal */ }
  for (const f of undo) f();
  renderer.render(scene, chase.cam);
}

if (window.__load) window.__load(78);   // Autos und Verkehr bereit
let menuOpen = false;   // ein Menü ist offen -> Fahrgeräusche aus (updateSound)
const sprachmenue = createSprachmenue({ stage, save, speichern: () => writeSave(save), klang: () => sound.play('tap', { gain: 0.35 }) });
const ui = createUI(stage, save, {
  sound,
  sprachmenue,
  garage,
  ads,
  // Lack, Tuning oder Kennzeichen am eigenen Auto beenden eine wartende Probefahrt nicht, erst die Wahl eines anderen Autos
  onCar: () => (state.trial && !state.trialRun && save.cars.selected === probeWahl ? applyPlayerCar(state.trial) : applyPlayerCar()),
  // Probefahrt per Video: gesperrtes Auto im Serienzustand für eine Fahrt
  onTrial: (key, name) => { applyPlayerCar(key); probeWahl = save.cars.selected; state.trial = key; state.trialRun = null; banner(t('run.trial.started', { car: name || t('run.trial.carFallback') }), true); },
  onSettings() { writeSave(save); sound.setVolume(save.settings.sound / 100); sound.setGruppen(save.settings.klang); music.setVolume(save.settings.music / 100); },
  onOpen() { menuOpen = true; silenceLoops(); sound.play('tap', { gain: 0.7 }); },
  onClose() { menuOpen = false; sound.play('tap', { gain: 0.5, rate: 0.85 }); },
  onMode(m) { setMode(m); sound.play('tap', { gain: 0.6 }); },
  onWorld(id) { if (state.mode === 'idle') applyWorld(id); },
  onTimeTrial(choice) { startTimeTrial(choice || null); },
  onPrefs(k) { applyPrefs(k); },
  onMail(m) {
    if (m.kind !== 'gift' || delivery.active) return;
    const items = giftsOf(save).pending.filter((x) => x.tx === m.tx);   // nur bestätigte, noch nicht angesehene Gutschriften
    if (items.length) deliver(items);
  },
  async onShareGhost(world) {
    const data = loadOwnGhost(ttKey(world));
    if (!data) return;
    try { const rec = await decodeRec(data); duelUI.shareGhost({ key: rec.key, world, time: rec.time, splits: rec.splits, data }); }
    catch { banner(t('run.ghost.ownBroken'), false); }
  },
  onDuel() { sound.play('tap', { gain: 0.6 }); duelUI.openLobby(); },
  onGift(items) { ui.close(); deliver(items); },
  onTutorial(k) { if (state.mode !== 'idle' || !tut) return; if (k === 'drive') tut.startDrive(0); else tut.startTour(); },
  onRivals() { if (state.mode !== 'idle' || !rvUI) return; if (ui.screen) ui.close(); rvUI.open(); },
  onOnboarded() { if (tut) ui.melde('tutorial', () => tut.checkStart()); },
  onErfolge: () => erfolgeJetzt(),
});
initAccount(save);
initShop(save);
setTimeout(() => ui.accountBoot(), 1500);   // Konto: Rückkehr aus E-Mail-Link, sonst Cloud-Abgleich

// ---------- Midnight Delivery: Enthüllung von Belohnungen (sind beim Start schon gutgeschrieben und gespeichert) ----------
const delivery = createDelivery({ renderer, sound, save, stage });
const unlockUI = createUnlock({ stage, sound, save, onGarage: (it) => ui.showGarage(it.car), onProfile: () => ui.open('profil') });
let unlockWant = 0;   // > 0: Sekunden, bis die gesammelten Freischaltungen gezeigt werden
function deliver(items, resume = false) {
  if (delivery.active || !items || !items.length) return;
  delivery.start(items, {
    resume,
    onDone(result, rewards) {
      for (const it of items) logGift(save, it);          // Postfach: als abgeholt im Verlauf
      for (const tx of new Set(items.map((x) => x.tx))) giftShown(save, tx);
      sound.play('tap', { gain: 0.5 });
      ui.refresh();
      const k = result && (result.drive || (result.garage && (rewards.find((r) => r.kind === 'car') || {}).key));
      if (result && result.drive && save.cars.owned.includes(k)) {
        save.cars.selected = k; writeSave(save); applyPlayerCar(); ui.refresh();
        if (state.mode === 'idle') setTimeout(() => { if (state.mode === 'idle' && !ui.screen && !delivery.active) startRun(); }, 450);
      } else if (result && result.garage) ui.showGarage(k);
    },
  });
}
/** gutgeschriebene, noch nicht angesehene Geschenke liegen im Postfach (ungelesen: roter Punkt und Hinweis); auf dem Server verbuchte,
 *  hier fehlende Einlösungen werden nachgeholt (genau einmal je Transaktion) und ebenfalls dort abgelegt */
function resumeGifts() {
  recoverGifts(save).then((got) => { ui.refresh(); if (got.length && state.mode === 'idle') banner(t('run.giftInMailbox'), true); }).catch(() => {});
  if (giftsOf(save).pending.some((x) => !isRead(save, `gift:${x.tx}`))) { setTimeout(() => { if (state.mode === 'idle') banner(t('run.giftInMailbox'), true); }, 600); }
  return false;
}

/** Spielmodus wechseln (nur im Startbildschirm): Verkehr wird neu aufgebaut, die Wahl gespeichert */
const GHOST_LABELS = { get knapp() { return t('run.action.nearWrongway'); } };
const modusText = (m) => t(m === 'geister' ? 'mode.wrongway.name' : 'mode.classic.name');

function setMode(m) {
  const mode = m === 'geister' || m === 'zeit' ? m : 'klassisch';
  if (state.mode !== 'idle') return false;
  save.mode = mode;
  writeSave(save);
  if ((mode === 'geister') !== traffic.oncoming) traffic.setOncoming(mode === 'geister', player.lane);
  ui.refresh();
  return true;
}

// Manöver-Texte (Punkte-Einblendungen) knapp über der Motorhaube statt mitten im Blick nach vorn; sie folgen dem Auto
const popEl = $('#popups'), popV = new THREE.Vector3();
let stageW = 390, stageH = 844, popX = NaN, popY = NaN;
function placePopups() {
  chase.cam.updateMatrixWorld();
  popV.set(player.x, 1.05, -player.len / 2 - 0.5).project(chase.cam);    // Vorderkante der Motorhaube
  if (popV.z > 1 || !Number.isFinite(popV.x)) return;
  if (cockpit.voll) popV.set(0, -0.10, 0);                                  // im Cockpit: fester Platz am Himmel über der Straße
  const rand = Math.min(stageW / 2, 145);                                  // halbe Breite der längsten Zeile
  const cx = Math.max(rand, Math.min(stageW - rand, (popV.x * 0.5 + 0.5) * stageW));   // Text bleibt im Bild
  const y = (-popV.y * 0.5 + 0.5) * stageH - 32;                           // unterste Zeile endet knapp über der Haube
  if (Math.abs(cx - popX) < 0.5 && Math.abs(y - popY) < 0.5) return;
  popX = cx; popY = y;
  popEl.style.transform = `translate3d(${(cx - stageW / 2).toFixed(1)}px,${y.toFixed(1)}px,0)`;
}

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  stageW = w || stageW; stageH = h || stageH; popX = popY = -1;
  renderer.setSize(w, h, false);
  chase.resize(w / h);
  fx.setScale(h * renderer.getPixelRatio(), chase.cam.userData.cockpit ? chase.fov : chase.cam.fov);      // Funkengröße nie nach dem weiten Blick im Cockpit
  if (typeof overlay !== 'undefined') overlay.resize();
  if (typeof garage !== 'undefined') garage.resize(w, h);
}
window.addEventListener('resize', resize);
resize();

const state = {
  mode: 'idle',          // idle | run | crash
  speed: kmh(SPEED.idleKmh),
  distance: 0,           // gefahrene Meter in dieser Runde
  scroll: 0,             // Streckenmeter insgesamt (Position des Spielers)
  crashT: 0,
  time: 0,
  slowT: 0,              // kurze Zeitlupe (Haarscharf)
  result: null,          // Daten für die Ergebnis-Karte
  car: carByKey(save.cars.selected),   // Fahrleistungen deines Autos (garage.js)
  vmax: carByKey(save.cars.selected).vmax,
  nitroT: 0,             // verbleibende Nitro-Zeit (s)
  nitroK: 0,             // Stärke der Flammen und Effekte (geglättet)
  nitroCfg: nitroOf(null), // Nitro-Werte des Autos (mit Tuning, setzt applyPlayerCar)
  paused: false,         // Pause: false | 'menu' (Menü offen) | 'count' (Countdown läuft)
};

// Nitro: ein Kanister = NITRO.time Sekunden mehr Schub, Punkte ×2
function refreshNitro() {
  const n = tut?.active ? tut.freeNitro : race?.r.raceNitro ? rv.raceNitro : (save.nitro || 0);   // Tutorial / Rivalen-Rennen: gestellte Kanister
  hud.nitroCount.textContent = n > 99 ? '99+' : String(n);
  hud.nitroBtn.classList.toggle('empty', n <= 0 && state.nitroT <= 0);
}
function fireNitro() {
  if (state.timeTrial) return;                          // Zeitrennen: kein Nitro
  if (state.mode !== 'run' || state.paused || state.nitroT > 0 || bonus.superActive || ui.sheetOpen || ui.resultOpen || kv.driving) return;
  if (tut?.active) {
    if (!tut.useNitro()) { banner(t('run.nitro.none')); sound.play('tap', { gain: 0.5, rate: 0.7 }); return; }
  } else if (race?.r.raceNitro) {
    if (!rv.useNitro()) { banner(t('run.nitro.usedUp')); sound.play('tap', { gain: 0.5, rate: 0.7 }); return; }
  } else {
    if ((save.nitro || 0) <= 0) { banner(t('run.nitro.buyInShop')); sound.play('tap', { gain: 0.5, rate: 0.7 }); return; }
    save.nitro--;
    writeSave(save);
  }
  state.runNitro = (state.runNitro || 0) + 1;
  state.nitroT = state.nitroCfg.time;
  credits.nitroReset();
  score.nitro = NITRO.scoreMult;
  score.render();
  hud.nitroBtn.classList.add('on');
  refreshNitro();
  drive.exhaustStart();
  overlay.doFlash(0.07, '120,180,255');
  vib([20, 30, 40]);
}
function nitroEnd() {
  state.nitroT = 0;
  credits.nitroReset();
  score.nitro = 1;
  score.render();
  hud.nitroBtn.classList.remove('on');
  refreshNitro();
}
hud.nitroBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.unlock(); fireNitro(); });
hud.nitroBtn.addEventListener('click', (e) => e.preventDefault());
/** Verfolgerkamera ⇄ Cockpit, auch mitten in der Fahrt; die Wahl bleibt gespeichert */
function wechsleKamera() {
  if (state.mode !== 'run' || state.paused || !cockpit.gibtEs) return;
  save.settings.ansicht = cockpit.umschalten() ? 'cockpit' : 'verfolger'; credits.dirty = true;
  if (sound.tick) sound.tick(cockpit.wunsch ? 'rein' : 'raus');
  vib(12);
}
hud.camBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.unlock(); wechsleKamera(); });
hud.camBtn.addEventListener('click', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  if (e.repeat || (e.target && e.target.closest && e.target.closest('input, textarea, select'))) return;
  if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { if (state.paused === 'menu') resumeRun(); else pauseRun(); return; }
  if (kv.phase === 'active') { if (e.key === ' ' || e.code === 'Space') { e.preventDefault(); kv.tap(); } return; }
  if (e.key === ' ' && state.mode === 'run' && !state.paused) e.preventDefault();      // sonst drückt die Leertaste zusätzlich den Knopf mit dem Fokus
  if (e.key === ' ' && evDir.cur && evDir.cur.key === 'schlaf') return;      // Leertaste hält hier wach und zündet kein Nitro
  if ((e.key === 'c' || e.key === 'C') && !e.ctrlKey && !e.metaKey && !e.altKey) { wechsleKamera(); return; }
  if (e.key === 'n' || e.key === 'N' || e.key === 'Shift' || e.key === ' ') fireNitro();
});
refreshNitro();

// Spurwechsel erkennen: Überfahren einer Leitlinie bzw. der Randlinie zum Standstreifen
const BOUNDS = [-ROAD.laneWidth / 2, ROAD.laneWidth / 2, ROAD.laneWidth * 1.5];
let prevX = 0;
let bonusPrevX = 0, superWas = false;
let crossings = [];
let passTimes = [];
const elephantsDone = new Set();

// Polizei: Blaulicht-Punkte, Standstreifen-Countdown
const SHOULDER_X = ROAD.laneWidth * 1.5 + 0.3;   // rechts der durchgezogenen Randlinie
const SHOULDER_TIME = 3;                          // Sekunden auf dem Standstreifen, dann kommt die Polizei
const pol = { dots: 0, dotT: 0, shoulderT: SHOULDER_TIME, bannerT: 0 };
let komma = '';                                  // Dezimalzeichen der Sprache: der Countdown läuft in jedem Bild, ohne jedes Mal zu formatieren
const sek3 = (s) => s.toFixed(3).replace('.', komma ||= dez(0.5, 1).replace(/\d/g, ''));
hud.shoulderT.textContent = sek3(SHOULDER_TIME);

function showDots() {
  hud.dots.forEach((d, i) => d.classList.toggle('on', i < pol.dots));
}

// „Kontrolle zurückgewonnen“ und Fund-Hinweise stehen an derselben Stelle: immer nur eine Meldung zur Zeit
const grosseMeldung = () => kv.meldet || bonus.meldet;
const bannerQ = [];      // höchstens zwei wartende Meldungen, damit keine die andere sofort überschreibt
function banner(text, win = false) {
  if (state.paused === 'heart') return;          // Herz-Entscheidung: nichts drüberlegen
  if (state.mode === 'run' && hud.banner.textContent !== text && (pol.bannerT > 0.4 || grosseMeldung())) {
    if (!bannerQ.some((x) => x[0] === text)) bannerQ.push([text, win]);
    bannerQ.sort((a, b) => a[1] - b[1]); if (bannerQ.length > 2) bannerQ.splice(bannerQ[2][1] ? 2 : 0, 1);      // Warnungen vor Bonusmeldungen; zu viel ist zuerst ein Bonus
    pol.bannerT = Math.min(pol.bannerT, 0.8);
    return;
  }
  hud.banner.textContent = text;
  hud.banner.classList.toggle('win', win);
  hud.banner.classList.toggle('long', text.length > 20);
  hud.banner.classList.remove('show');
  void hud.banner.offsetWidth;
  hud.banner.classList.add('show');
  pol.bannerT = win ? 1.5 : 1.2;
}

function addDot() {
  if (tut?.blockPolice) return;
  // Rivalen-Rennen: Polizei wie in normalen Fahrten (knapp überholen, Standstreifen); Drehbuch-Rivalen holen sie zusätzlich
  if (police.active || state.mode !== 'run' || ghostMode()) return;   // Geisterfahrer: keine Polizei
  const need = state.boost && state.boost.puffer ? 5 : 3;      // Battle-Pass Polizei-Puffer
  pol.dots = Math.min(need, pol.dots + 1);
  pol.dotT = 0;
  showDots();
  if (pol.dots >= need) startChase();
}

function startChase() {
  if (tut?.blockPolice) return;
  if (admin.noPolice || ghostMode() || state.timeTrial) return;
  police.start(state.distance > POLIZEI.secondFrom ? 2 : 1, player, state.speed, traffic);
  score.chase = 2;
  pol.dots = 3;
  showDots();
  hud.chasebar.classList.add('on');
  hud.glow.classList.add('on');
  hud.glow.style.opacity = '0.2';
  hud.shoulder.classList.remove('show');
  banner(t('run.police.start'));
  sound.play('siren_start', { gain: 0.9 });
  vib([80, 60, 80]);
}

function endChase() {
  police.stop();
  score.chase = 1;
  pol.dots = 0;
  pol.dotT = 0;
  pol.shoulderT = SHOULDER_TIME;
  showDots();
  hud.chasebar.classList.remove('on');
  hud.glow.classList.remove('on');
  hud.glow.style.opacity = '0';
  chase.policeTarget = 0;
}

function updatePolice(dt) {
  // Blaulicht-Punkte verfallen nach 30 s ohne knappes Überholen
  if (!police.active && pol.dots > 0) {
    pol.dotT += dt;
    if (pol.dotT > 30) { pol.dots--; pol.dotT = 0; showDots(); }
  }
  // Standstreifen: Countdown, bei 0 kommt die Polizei
  if (!police.active && player.x > SHOULDER_X) {
    pol.shoulderT = Math.max(0, pol.shoulderT - dt);
    hud.shoulder.classList.add('show');
    hud.shoulder.classList.toggle('hot', pol.shoulderT < 1.5);
    hud.shoulderT.textContent = sek3(pol.shoulderT);
    if (pol.shoulderT <= 0) {
      if (ghostMode() || state.timeTrial) {
        // Geisterfahrer und Zeitrennen: keine Polizei – wer zu lange auf dem Standstreifen bleibt, ist raus
        hud.shoulder.classList.remove('show');
        player.crash(0, 0);
        state.crashCause = 'standstreifen';
        endRun('Erwischt!');
        return;
      }
      startChase();
    }
  } else if (!police.active) {
    if (!state.timeTrial) pol.shoulderT = SHOULDER_TIME;      // im Zeitrennen zählt die Zeit neben der Fahrbahn zusammen: keine Abkürzung am Verkehr vorbei
    hud.shoulder.classList.remove('show');
  }
  if (!police.active) return;

  const statics = shoulderEv.obstacles(state.scroll);     // Pannenautos, Blitzer, Kontrollen: die Polizei weicht aus
  const events = police.update(dt, { player, traffic, playerSpeed: state.speed, time: state.time, hold: kv.holdPolice || state.shieldT > 0, statics, distance: state.distance, zones: features.zones, rP: state.scroll, gebremst: state.gebremst });
  for (const ev of events) {
    if (ev.type === 'tricked') score.action('ausgetrickst');
    else if (ev.type === 'backup') { banner(t('run.police.backup')); sound.play('siren_start', { gain: 0.6 }); }
    else if (ev.type === 'crashed') {
      const u = ev.unit, e = ev.other;
      if (!e.still) traffic.knock(e, (u.x < e.x ? 1 : -1) * 1.8, (u.x < e.x ? 1 : -1) * 2);   // Stehendes bleibt stehen
      // Crash hinter der Kamera: keine Splitter, kein Rauch, keine kaputten Scheiben – sieht eh keiner
      if (u.z - u.len / 2 - 2 < chase.cam.position.z) {
        if (e.car) damageCar(e.car, v3.set(0, 0.6, e.len / 2), new THREE.Vector3(0, 0, -1), 0.45, false);
        fx.impact(u.x, 0.6, u.z - u.len / 2, u.speed, 0.9, u.p.car.meshes.paint.material);
        const uu = u;
        fx.smokeFrom(() => (uu.p.car.group.visible && uu.z - 3 < chase.cam.position.z ? { x: uu.x, y: 0.9, z: uu.z - 1.2, vRoad: uu.speed } : null), 1);
      }
      banner(t('run.police.crashed'));
      state.runPoliceCrashed = (state.runPoliceCrashed || 0) + 1;
      sound.play('crash', { gain: 0.7, rate: 0.95 });
    } else if (ev.type === 'caught' && state.mode === 'run') {
      state.crashCause = 'polizei';
      player.crash(0, 0);
      police.freeze(state.speed);
      hud.glow.classList.remove('on');
      hud.glow.style.opacity = '0';
      hud.chasebar.classList.remove('on');
      endRun('Angehalten!');
      return;
    } else if (ev.type === 'escaped' || ev.type === 'gaveup') {
      if (ev.crashedAll) score.action('gecrasht');
      score.action('abgehaengt');
      banner(t(ev.type === 'gaveup' ? 'run.police.gaveUp' : 'run.police.escaped'), true);
      overlay.burst();
      sound.play('win');
      vib([30, 40, 30, 40, 60]);
      endChase();
      return;
    }
  }
  // Anzeige: Abstand und Restzeit
  const d = police.nearest(player);
  const k = Math.max(0, Math.min(1, 1 - d / 60));
  hud.chasefill.style.transform = `scaleX(${k})`;
  hud.chasetime.textContent = String(Math.max(0, Math.ceil(30 - police.t)));
  hud.glow.style.opacity = String(0.12 + k * 0.3);
  chase.policeTarget = d < 45 ? 1 : 0.4;
}

// Kontrollverlust (kontrolle.js): Zeitlupe, Tipp-Kreis, Verkehr macht Platz
// Fahr-Effekte aus dem Battle Pass (Reifenqualm, Burnout, Auspuff)
const drive = createDriveFx({ fx, sound, player, state, custom: () => save.custom && save.custom[save.cars.selected], owned: (k) => !!(save.pass && (save.pass.soon || []).includes(k)) });
const kv = new Kontrollverlust({
  state, player, traffic, chase, fx, skid, sound, score, credits, save, features, shoulder: shoulderEv, police,
  railInner: RAIL_INNER,
  isBlocked: (prep) => !!(state.paused || ui.screen || ui.sheetOpen || ui.resultOpen || admin.photo || (!prep && state.slowT > 0)),
  onBegin() { if (state.nitroT > 0) nitroEnd(); keys.left = keys.right = keys.down = false; },
  onSuccess() { overlay.doFlash(0.4, '46,224,122'); if (pol.bannerT > 0) { pol.bannerT = 0; hud.banner.classList.remove('show'); } },
  onFail(sign) {
    // auch das ist ein Crash: ein gesammeltes Extraleben wird angeboten (Video-Rettung gibt es hier wie bisher nicht)
    if (!heartOffer(() => kvCrash(sign), null)) kvCrash(sign);
  },
});
function kvCrash(sign) {
  // vollständiger Kontrollverlust: das Auto dreht sich um die Hochachse und rutscht aus, viel Reifenqualm
  player.crash(sign * (3.2 + state.speed * 0.035), sign * 2.4);
  sound.play('squeal', { gain: 0.95, rate: 0.9 });
  sound.play('scrape', { gain: 0.35, delay: 0.5 });
  fx.smokeFrom(() => {
    const p = toWorld(player.x, player.yaw, 0, 0, 0.3, player.len / 2 - 0.7);
    return { x: p.x, y: p.y, z: p.z, vRoad: state.speed * 0.6 };
  }, 2.2, { dur: 1.8, light: true });
  chase.shake(0.7);
  state.crashCause = 'kontrollverlust';
  endRun('Kontrollverlust');
}

function toIdle() {
  if (!reducedMotion(save) && state.mode !== 'idle') chase.intro(1.5);   // Hauptmenü: kurze Kamerafahrt in die Fahrposition
  if (state.timeTrial && !state.timeTrial.shown) {   // Zeitrennen anders verlassen: ohne Wertung aufräumen
    state.timeTrial = null; ttRec = null; clearTrialGhost(); ttGates.hide(); if (ttHud) ttHud.show(false); stage.classList.remove('tt'); features.autoZones = true; credits.mute = false;
    setTimeout(() => { if (state.mode === 'idle') { applyPlayerCar(); refreshNitro(); } }, 0);
  }
  if (inputCtl) inputCtl.reset();               // Steuerung frei: ein nie angekommenes Loslassen blockiert die nächste Fahrt nicht
  if (heartPending) heartDecline();             // Herz verfällt: bisheriger Abschluss genau einmal
  if (cont) contDecline();                      // offenes Werbeangebot ebenso, vor bonus.stopRun() (neue Fahrtkennung)
  bonus.stopRun();
  flushRunCoins();
  if (credits.dirty) { writeSave(save); credits.dirty = false; }
  if (state.trial && state.trialRun === state.trial) applyPlayerCar();   // nach der Probefahrt wieder das eigene Auto                  // Rennen und 1v1 enden auch ohne endRun: Münzen der Runde buchen
  kv.reset();
  stage.classList.remove('running');
  if (state.carSwapPending) { state.carSwapPending = false; applyPlayerCar(); }
  state.paused = false;
  if (cont) contDecline();                     // offenes Werbeangebot: regulär abschließen
  $('#pause').classList.remove('show');
  $('#countdown').classList.remove('show');
  if (state.nitroT > 0) nitroEnd();
  state.nitroK = 0;
  setNitro(player.car, 0, 0);
  hud.dash.classList.remove('show');
  state.mode = 'idle';
  dragSum = 0;
  state.speed = kmh(SPEED.idleKmh);
  state.distance = 0;
  player.reset();
  fx.clear();
  police.reset();
  pol.dots = 0; pol.dotT = 0; pol.shoulderT = SHOULDER_TIME;
  showDots();
  score.chase = 1;
  hud.chasebar.classList.remove('on');
  hud.glow.classList.remove('on');
  hud.glow.style.opacity = '0';
  hud.shoulder.classList.remove('show');
  chase.policeTarget = 0;
  schnell.stop();
  startTempo();
  traffic.reset(player.lane);
  npcNachruesten();                            // erst jetzt: Fahrt ist zu Ende, Polizei und Verkehr sind abgeräumt
  npcVorwaermen();
  evDir.stop();
  traffic.rnd = traffic.rnd2 = traffic.rnd3 = Math.random;
  features.stopRun();
  shoulderEv.stopRun();
  chase.snap(player.x);
  prevX = player.x;
  state.result = null;
  state.slowT = 0;
  skid.clear();
  overlay.clear();
  score.clearPopups();
  bannerQ.length = 0; pol.bannerT = 0;         // keine wartende Meldung in die nächste Fahrt mitnehmen
  hud.banner.classList.remove('show');
  hud.hint.classList.add('show');
  hud.title.classList.add('show');
  hud.top.classList.remove('show');
  hud.crash.classList.remove('show');
  ui.hideResult();
  ui.refresh();
  ui.showIdle(true);
  weather.toIdle();
  setTimeout(probeZurueck, 0);                 // unterbrochene Probefahrt steht wieder bereit
  setTimeout(dailyTick, 450);                  // neuer Tag während der Fahrt: Meldung im Hauptmenü
}
// Tagesmeldung nach Tageswechsel: nur im freien Hauptmenü (keine Fahrt, kein Menü, kein Profil-Setup, kein Tutorial)
const OFFEN = '#ttres, #dailypop:not([hidden]), #duel:not([hidden]), .rv-modal:not([hidden]), #modal.show, .tt-modal.show, #ttour, #hounlock.show';     // liegt über dem Hauptmenü
function dailyTick() { if (state.mode === 'idle' && !ui.screen && !ui.resultOpen && !needsSetup(save) && !tut.active && !document.querySelector(OFFEN)) ui.maybeDaily(); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(dailyTick, 600); });

// ---------- Zeitrennen (timetrial.js)
let ttLoading = false;
let probeOffen = null;           // Probefahrt, die ein Rennen, 1v1 oder Zeitrennen unterbrochen hat
const probeMerken = () => { if (state.trial && !state.trialRun) probeOffen = state.trial; };
function probeZurueck() {
  if (!probeOffen || state.mode !== 'idle' || race || duel || state.timeTrial) return;
  const k = probeOffen; probeOffen = null;
  applyPlayerCar(k); state.trial = k; state.trialRun = null;
}
async function startTimeTrial(choice = null) {
  if (state.mode !== 'idle' || needsSetup(save) || tut?.active || ttLoading) return;
  if (ui.screen) ui.close();
  if (ui.resultOpen) ui.hideResult?.();
  ttLoading = state.laedt = true; lastGhostChoice = choice;            // „Nochmal fahren“ wiederholt genau diese Wahl
  const wait = setTimeout(() => { if (state.mode === 'idle') { banner(t('run.timeTrial.preparing')); pol.bannerT = 6; } }, 350);
  const world = worldById(save.world).id;
  const ghostP = choice ? loadTrialGhost(choice, world) : null;   // parallel zum Leihwagen, höchstens 5 s
  await prepareLoaner({ loaner: TT.loaner });            // Leihwagen-Modell laden (höchstens 6 s)
  const gh = ghostP ? await ghostP : null;
  clearTimeout(wait); ttLoading = state.laedt = false; hud.banner.classList.remove('show'); pol.bannerT = 0;      // sonst wartet „Geist nicht geladen“ hinter der Lademeldung
  if (state.mode !== 'idle' || ui.screen || ui.ebene || worldById(save.world).id !== world) return;      // inzwischen etwas anderes geöffnet oder die Strecke gewechselt
  if (!ttHud) ttHud = new TrialHUD(stage);
  if (!ttGhostEl.isConnected) stage.append(ttGhostEl);
  clearTrialGhost();
  if (gh && gh.rec) {
    let car;
    try { car = buildCar(carByKey(TT.loaner).shape, 0xd9dde1); } catch { car = buildCar('golf', 0xd9dde1, { code: true }); }
    ttGhost = new ReplayGhost(scene, car, gh.rec, gh.name);
    ttGhost.friend = choice.kind === 'friend';   // nur Freundesgeister zählen für den Erfolg
    ttGhostEl.textContent = ttGhost.friend ? t('run.ghost.label', { name: gh.name }) : t('run.ghost.labelOwn'); ttGhostEl.hidden = false;
  } else if (gh && gh.err) setTimeout(() => banner(t('run.ghost.notLoaded', { reason: gh.err }), false), 400);
  probeMerken();
  state.timeTrial = new TimeTrialRun(world, ttBest(save, world));
  ttRec = new Recorder(world);
  applyPlayerCar(TT.loaner);                             // Serie, Standardlack, kein Tuning; Besitz und aktives Auto bleiben
  features.autoZones = false;                            // keine Baustellen in der gewerteten Zeitfahrt
  credits.mute = true;                                   // keine Münzen im Zeitrennen (Ergebnis zählt nur als Zeit)
  stage.classList.add('tt');
  ttHud.reset();
  startRun();
}
function beginTrialCount() {
  // Countdown: Welt steht, danach startet die Simulationsuhr (TT.startS) am Startpunkt
  state.distance = 0;
  ttGates.show(state.scroll);
  ttHud.show(true); ttHud.update(state.timeTrial, 0);      // im Countdown steht schon die neue Fahrt, nicht der letzte Stand
  if (ttRec) ttRec.sample(0, 0, player.x, player.yaw);
  if (ttGhost) ttGhost.update(0, 0, player.x);
  state.paused = 'count';
  state.countEnd = performance.now() + COUNT_FROM * COUNT_STEP * 1000;
  state.countShown = 0;
  countEl.classList.add('show');
}
/** Ziel erreicht oder Zeit abgelaufen: Fahrt endet ohne Crash */
function trialStop() {
  const R = state.timeTrial;
  if (R.state === 'finish') { banner(t('run.timeTrial.finish'), true); sound.play('record', { gain: 0.6 }); vib(60); }
  else { banner(t('run.timeTrial.timeUp'), false); vib([40, 40, 80]); }
  state.mode = 'crash'; state.crashT = 0; state.result = null;   // ausrollen (keine Wertung)
  setTimeout(() => { if (state.timeTrial === R) trialFinish(); }, 1200);
}
function trialFinish() {
  const R = state.timeTrial;
  if (!R || R.shown) return;
  R.shown = true;
  const res = recordTrial(save, R);
  const rec = ttRec ? ttRec.finish(R) : null;
  const usedGhost = !!(ttGhost && ttGhost.friend);
  ttRec = null; clearTrialGhost();
  if (rec && res.record) encodeRec(rec).then((data) => storeOwnGhost(rec.key, data)).catch(() => {});   // eigener Bestzeit-Geist
  if (R.state === 'finish' && res.record && !state.god && admin.timeScale === 1) submitTrialTime(R);
  // Erfolge: Tore (inkl. Ziel, nur rechtzeitig), beendete Zeitrennen, verbesserte Bestzeiten, Meter je Welt
  bump(save, 'gates', R.splits.length);
  if (R.state === 'finish') bump(save, 'finishes');
  if (res.record && res.prev) bump(save, 'pbs');
  bookRun(save, { runId: state.runId, world: R.world, meters: Math.min(state.distance, TT.lengthM), ghost: false, replay: usedGhost && R.state === 'finish' });
  const aGain = evaluateAchv(save), ach = achvLines(aGain);
  queueUnlocks(null, [], aGain);
  if (ach.length) setTimeout(() => banner(ach[0], true), 600);
  writeSave(save);
  state.timeTrial = null;
  ttGates.hide(); ttHud.show(false);
  stage.classList.remove('tt');
  features.autoZones = true;
  credits.mute = false;
  toIdle();
  applyPlayerCar();
  refreshNitro();
  const canShare = !!(rec && res.record && save.profile.token && save.profile.name);
  showTrialResult(stage, { run: R, prev: res.prev, record: res.record, worldName: worldById(R.world).title, sound,
    onRetry: () => startTimeTrial(lastGhostChoice), onDone: () => { unlockWant = 0.6; },
    onShare: canShare ? () => encodeRec(rec).then((data) => duelUI.shareGhost({ key: rec.key, world: R.world, time: rec.time, splits: rec.splits, data })) : null });
}
let lastGhostChoice = null;
// ---------- Freischaltungen (unlock.js): erst nach gespeicherter Gutschrift, gebündelt, überspringbar ----------
const AROM = ['I', 'II', 'III', 'IV', 'V'];
// Texte liegen im Spielstand als { key, werte } (unlock.js, wort): sie erscheinen immer in der gewählten Sprache
const wortAus = (key, werte) => ({ key, werte });
const LOHN = { 'frame.steel': 'frameSteel', 'frame.gold': 'frameGold', 'finish.graphite': 'paintGraphite', 'finish.master': 'paintMaster', 'banner.apex': 'bannerApex' };      // Belohnung (mastery.js) → Text
function queueUnlocks(carKey, mGain, aGain) {
  const items = [];
  const cn = carKey ? carByKey(carKey).name : '';
  for (const { lvl, reward: R } of mGain) {
    const rarity = lvl >= 10 ? 'legend' : lvl >= 7 ? 'epic' : lvl >= 4 ? 'rare' : 'common';
    const it = { id: `m:${carKey}:${lvl}`, kind: R.kind, ref: R.ref || null, car: carKey, rarity, src: wortAus('result.unlock.mastery', { car: cn, level: lvl }), tier: String(lvl) };
    const titel = wortAus(lvl >= 9 ? 'titles.car.expert' : 'titles.car.driver', { car: cn });
    if (R.kind === 'title') it.text = titel;
    it.name = R.kind === 'title' ? wortAus('mastery.reward.title', { title: titel }) : R.kind === 'badge' ? wortAus('mastery.reward.badge', { name: wortAus(`mastery.${R.key}`) }) : LOHN[R.key] ? wortAus(`mastery.reward.${LOHN[R.key]}`) : R.name(cn);
    items.push(it);
  }
  for (const { row, tier } of aGain) {
    const name = wortAus(`achievements.${row.metric}.name`), n = row.th[tier - 1];
    items.push({ id: `a:${row.ids[tier - 1]}`, kind: tier === 5 ? 'title' : 'badge', name: tier === 5 ? wortAus('result.unlock.title', { title: name }) : wortAus('result.unlock.tier', { name, tier: AROM[tier - 1] }), text: name, tier: AROM[tier - 1], rarity: ['common', 'common', 'rare', 'epic', 'legend'][tier - 1],
      src: wortAus('result.unlock.achievement', { goal: wortAus(`achievements.${row.metric}.target`, row.unit === 'm' ? { km: n / 1000 } : { count: n }) }) });
  }
  if (items.length) { enqueueUnlocks(save, items); writeSave(save); }
}
/** Erfolge außerhalb einer Fahrt (Autokauf, Aufgabenlohn, Tagesbelohnung, 1v1): sofort vergeben, gezeigt wird über die gemeinsame Warteschlange */
function erfolgeJetzt(schon = []) {
  if (state.mode !== 'idle') return [];        // während und direkt nach einer Fahrt rechnet endRun/trialFinish ab
  const neu = [...schon, ...evaluateAchv(save)];
  if (neu.length) { queueUnlocks(null, [], neu); unlockUI.show(); }
  return neu;
}
function clearTrialGhost() {
  if (ttGhost) { ttGhost.dispose(); ttGhost = null; }
  ttGhostEl.hidden = true;
}
const GHOST_ERR = { keinzugriff: 'run.ghost.err.revoked', weg: 'run.ghost.err.deleted', auth: 'run.ghost.err.signedOut' };      // Servercode → Text
/** Geist laden und prüfen. Gibt { rec, name } oder { err } zurück; blockiert die Fahrt nie länger als 5 s. */
async function loadTrialGhost(choice, world) {
  lastGhostChoice = choice;
  const late = new Promise((res) => setTimeout(() => res({ err: t('run.ghost.err.timeout') }), 5000));
  const work = (async () => {
    try {
      let data, name, ms = null;
      if (choice.kind === 'own') { data = loadOwnGhost(ttKey(world)); name = ''; }
      else {
        if (!save.profile.token) return { err: t('run.ghost.err.noProfile') };
        const r = await onlineRpc('autobahn_ghost_get', { p_player: save.profile.pid, p_secret: save.profile.token, p_id: choice.id });
        if (!r || !r.ok) return { err: t(GHOST_ERR[r && r.err] || 'run.ghost.err.refused') };
        data = r.data; ms = r.time; name = (r.by && r.by.name) || choice.name || t('run.ghost.friend');
      }
      if (!data) return { err: t('run.ghost.err.none') };
      let rec;
      try { rec = await decodeRec(data); } catch { return { err: t('run.ghost.err.broken') }; }
      const bad = validateRec(rec, world, ms);
      return bad ? { err: bad } : { rec, name };
    } catch (e) { return { err: e && e.status === 404 ? t('run.ghost.err.notSetUp') : t('common.error.offline') }; }
  })();
  return Promise.race([work, late]);
}
/** neue Bestzeit an den Server melden (für Vergleich und Teilen unter Freunden); offline oder ohne Migration: still */
function submitTrialTime(R) {
  if (!save.profile.token || !save.profile.name || !navigator.onLine) return;
  const ms = Math.round(R.endT * 1000);
  const splits = R.splits.map((t) => Math.round(t * 1000)); splits[splits.length - 1] = ms;
  onlineRpc('autobahn_tt_submit', { p_player: save.profile.pid, p_secret: save.profile.token, p_key: ttKey(R.world), p_time_ms: ms, p_splits: splits }).catch(() => {});
}

function startRun() {
  if (needsSetup(save)) return;          // erst das Fahrerprofil einrichten
  if (document.activeElement) document.activeElement.blur();   // sonst drückt die Leertaste (Nitro) den zuletzt benutzten Menüknopf
  chase.stopIntro();
  cockpit.start();
  state.mode = 'run';
  state.runId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;   // eine Fahrt wird genau einmal gebucht
  stage.classList.add('running');
  state.distance = 0;
  if (state.trial && !race && !duel && !state.timeTrial) state.trialRun = state.trial;   // diese Fahrt ist die Probefahrt (Rennen, 1v1 und Zeitrennen verbrauchen sie nicht)
  state.runT = 0; state.wertT = 0; state.topKmh = 0; state.maxMult = 1; state.runNitro = 0; state.runPoliceCrashed = 0; state.crashCause = null; state.contUsed = false;
  score.reset(); bremseNeu();
  credits.reset(ghostMode());
  credits.booked = 0; state.runOp = null;
  score.factor = ghostMode() ? GHOST.scoreFactor : 1;
  // 1v1: gemeinsamer Zufall für Verkehr, Wetter und Events (beide bekommen dasselbe)
  const TTR = state.timeTrial;
  const seed = duel ? duel.seed : TTR ? TTR.seed : null;
  traffic.rnd = seed == null ? Math.random : mulberry32(seed);
  traffic.rnd2 = seed == null ? Math.random : mulberry32(seed + 7);
  traffic.rnd3 = seed == null ? Math.random : mulberry32(seed + 19);
  if (ghostMode()) traffic.ghost.startRun();             // nach dem Startwert: auch die Ruhephasen sind im 1v1 gleich
  if (seed != null) { startTempo(); traffic.reset(player.lane); }
  features.setSeed(seed);                                // 1v1 und Zeitrennen: Baustellen, Ausfahrten und Standstreifen für alle gleich
  features.startRun(state.scroll);
  evDir.startRun({ enabled: !ghostMode() && !TTR, seed });
  shoulderEv.startRun(state.scroll);
  schnell.startRun();
  if (TTR) { shoulderEv.running = false; features.autoZones = false; }      // evDir.startRun() hat die Baustellen wieder eingeschaltet
  crossings = []; passTimes = []; elephantsDone.clear();
  prevX = player.x;
  hud.hint.classList.remove('show');
  hud.title.classList.remove('show');
  hud.top.classList.add('show');
  hud.dash.classList.add('show');
  refreshNitro();
  ui.showIdle(false);
  weather.startRun(seed == null ? Math.random : mulberry32(seed + 3));
  sound.play('start', { gain: 0.8 });
  if (cockpit.wunsch && cockpit.gibtEs && sound.zuendung) sound.zuendung();       // im Cockpit: Relais und Zeigerlauf (nach 'start', das alte Töne beendet)
  drive.clear();
  if (!duel && !TTR) drive.burnout();               // Startanimation „Burnout“ (Battle Pass)
  if (!duel && !TTR) kv.startRun();
  // Battle-Pass-Boosts für diese Fahrt (im 1v1 nur XP/Münzen)
  state.boost = race || TTR ? {} : passBeginRun(save, !duel);   // Rivalen-Rennen: Boosts nicht verbrauchen (wirken dort nicht)
  state.boosted = !!(state.boost.puffer || state.boost.start || state.boost.chance);
  credits.boost = !!state.boost.cr;               // falls die App in der Fahrt beendet wird (coins.js fahrtOffen)
  pol.shoulderT = SHOULDER_TIME; superWas = false;
  state.shieldT = 0;
  state.rescue = null;                      // Wertungsstand vor einer Herz-Rettung
  {
    const solo = !tut?.active && !race && !duel && !admin.photo && !TTR;
    const si = seasonInfo(), now = Date.now();
    bonus.startRun({ allowed: solo, chance: !!state.boost.chance, ghost: ghostMode(), xpAllowed: si.start <= now && now < si.end });
  }
  score.boost = state.boost.start ? 1.5 : 1;
  if (state.boosted) banner(t('result.excluded.boosted'), false);
  if (tut?.active) tut.onRunStart();
  else if (race) { rv.raceBegin(race.r, race.rev); refreshNitro(); }
  else if (TTR) beginTrialCount();
  else if (!duel && !state.boosted) rv.normalStart();
  if (document.hidden && !duel) pauseRun();       // im Hintergrund gestartet: wartet in der Pause auf die Rückkehr
}

features.on('exit', (ex) => {
  if (state.mode !== 'run') return;
  credits.exit(ex);
  const rausch = score.mult >= 3;
  score.action('ausfahrt');
  if (rausch) score.action('rausch');
});
features.on('zone', () => { if (state.mode === 'run') { score.action('baustelle'); if (!tut?.active) bump(save, 'works'); } });
features.on('closure', (z) => traffic.purgeLane(z.lane, z.r0 - state.scroll, state.speed));

let keys = { left: false, right: false, down: false };
let dragSum = 0;
/** Tastenstart: gleiche Regeln wie beim Ziehen – nie unter einer offenen Meldung, Zeitrennen erst über die Startseite */
function keyStart() {
  if (ui.screen || ui.sheetOpen || ui.resultOpen || admin.photo || ui.ebene || document.querySelector(OFFEN)) { keys.left = keys.right = keys.down = false; return; }
  if (save.mode === 'zeit') { keys.left = keys.right = keys.down = false; ui.open('zeitrennen'); return; }
  startRun();
}
// Ton freischalten: Browser erlauben Ton erst nach einer Berührung
for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(ev, () => sound.unlock(), { passive: true });

var inputCtl = createInput(stage, {      // var: toIdle() läuft schon vor dieser Zeile
  onDown() { dragSum = 0; sound.unlock(); },       // jede Berührung zählt für sich
  accept(e) {
    if (state.paused === 'count' || duelUI.match?.phase === 'count') return !e.target.closest('button, [data-ui]:not(#duel)') && 'warten';   // im Countdown aufgelegt: lenkt ab „Los“
    return !e.target.closest('[data-ui]') && !ui.sheetOpen && !ui.resultOpen && !admin.photo && !state.paused
      && !(state.mode === 'idle' && (ui.screen || ui.ebene || document.querySelector(OFFEN)));      // Finger liegt noch, darüber ging ein Fenster auf
  },
  onDrag(dxPx, widthPx) {
    if (state.mode === 'crash' || kv.driving) return;
    if (state.mode === 'idle') {
      dragSum += Math.abs(dxPx);
      if (dragSum < 10) return;          // kleine Zuckungen starten noch nicht
      if (save.mode === 'zeit') { dragSum = 0; ui.open('zeitrennen'); return; }   // Zeitrennen: erst Startseite mit Regeln und Bestzeit
      startRun();
    }
    player.drag((dxPx / widthPx) * STEER.metersPerScreen);
  },
  onKeys(k) { keys = k; },
});

// ---------- Pause-Menü: Spiel steht, Lautstärke und Vibration einstellbar, Runde beenden; weiter nur mit Countdown
const pauseEl = $('#pause'), countEl = $('#countdown'), countNum = $('#countnum');
const COUNT_FROM = 3, COUNT_STEP = 0.75;          // 3 – 2 – 1, je 0,75 s
function silenceLoops() { sound.ruhe(); for (const n of ['rain', 'siren']) sound.loop(n).set(1, 0); }
function syncPauseSettings() {
  const s = save.settings;
  $('#psound').value = s.sound; $('#psoundv').textContent = prozent(s.sound);
  $('#pmusic').value = s.music; $('#pmusicv').textContent = prozent(s.music);
  $('#pmotor').value = s.klang.motor; $('#pmotorv').textContent = prozent(s.klang.motor);
  $('#pvib').setAttribute('aria-checked', String(s.vibration));
}
function pauseRun() {
  if (state.mode !== 'run' || ui.sheetOpen || ui.resultOpen) return;
  if (duel) { if (!state.paused) banner(t('run.pause.notInDuel')); return; }      // der Gegner fährt weiter: Anhalten wäre ein Vorteil
  if (state.paused === 'menu' || state.paused === 'offer' || state.paused === 'heart') return;      // „Weiterfahren?“ / Herz-Entscheidung läuft
  state.paused = 'menu';
  countEl.classList.remove('show');
  keys.left = keys.right = keys.down = false;          // dasselbe Objekt behalten: input.js schreibt weiter hinein
  silenceLoops();
  syncPauseSettings();
  {   // Glasfläche: Strecke, Modus, Distanz, Tempo und Zeit oder Punkte
    const mode = state.timeTrial ? t('mode.timetrial.name') : duel ? t('run.mode.duel') : race ? t('run.mode.rivals') : modusText(ghostMode() ? 'geister' : 'klassisch');
    const cells = [[th('run.stat.track'), worldById(save.world).title], [th('run.stat.mode'), mode],
      [th('run.stat.distance'), km(state.distance, state.timeTrial ? 3 : 1)], [th('run.stat.speed'), kmhText(state.speed * 3.6)],
      state.timeTrial ? [th('run.stat.time'), t('common.unit.seconds', { n: dez(state.timeTrial.t, 2) })] : [th('run.stat.points'), score.format()]];
    const hinweis = race ? 'run.pause.quitRace' : state.timeTrial ? 'run.pause.quitTimeTrial' : tut?.active ? 'run.pause.quitTutorial' : 'pause.quitNote';
    const pn = pauseEl.querySelector('.pnote'); pn.dataset.t = hinweis; pn.textContent = t(hinweis);
    $('#pausestat').innerHTML = cells.map(([k, v]) => `<span><small>${k}</small><b>${esc(v)}</b></span>`).join('');
  }
  if (!pauseEl.querySelector('[data-wallet]')) $('#pausestat').insertAdjacentHTML('afterend', walletHTML({ locked: true }));   // Guthaben nur anzeigen: keine Shop-Aktion während der Fahrt
  pauseEl.classList.add('show');
  paintWallets(pauseEl);
  hud.pauseBtn.classList.remove('show');
  sound.play('tap', { gain: 0.5 });
}
function resumeRun() {
  if (state.paused !== 'menu') return;
  pauseEl.classList.remove('show');
  writeSave(save);
  state.paused = 'count';
  state.countEnd = performance.now() + COUNT_FROM * COUNT_STEP * 1000;   // echte Uhrzeit: gleich lang, auch wenn das Handy ruckelt
  if (pauseEl.contains(document.activeElement)) document.activeElement.blur();   // sonst verstellen die Pfeiltasten den Regler, statt zu lenken
  state.countShown = 0;
  countEl.classList.add('show');
}
function updateCountdown() {
  const left = (state.countEnd - performance.now()) / 1000;
  const n = Math.ceil(left / COUNT_STEP);
  if (n !== state.countShown && n > 0) {
    state.countShown = n;
    countNum.textContent = String(n);
    countNum.classList.remove('pop'); void countNum.offsetWidth; countNum.classList.add('pop');
    sound.play('tap', { gain: 0.6, rate: n === 1 ? 1.25 : 1 });
  }
  if (left <= 0) {
    state.paused = false;
    countEl.classList.remove('show');
    timer.update();            // die Wartezeit zählt nicht als Spielzeit
  }
}
hud.pauseBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sound.unlock(); pauseRun(); });
$('#presume').addEventListener('click', () => { sound.play('tap', { gain: 0.6 }); resumeRun(); });
$('#pquit').addEventListener('click', () => {
  if (race || state.timeTrial) { pauseEl.classList.remove('show'); state.paused = false; endRun('Aufgegeben'); return; }   // Rivalen-Rennen/Zeitrennen: Aufgeben = nicht beendet
  if (tut?.active) { pauseEl.classList.remove('show'); state.paused = false; tut.abort(); return; }   // Tutorial: Stand bleibt, später fortsetzen
  // Runde regulär beenden: Punkte, Kilometer und Münzen zählen, Ergebnis-Karte sofort
  pauseEl.classList.remove('show');
  state.paused = false;
  endRun('Runde beendet');
  sofortErgebnis();                      // nur, wenn die Fahrt gerade wirklich gewertet wurde
});
$('#psound').addEventListener('input', (e) => { save.settings.sound = Number(e.target.value); $('#psoundv').textContent = prozent(e.target.value); sound.setVolume(save.settings.sound / 100); });
$('#pmotor').addEventListener('input', (e) => { save.settings.klang.motor = Number(e.target.value); $('#pmotorv').textContent = prozent(e.target.value); sound.setGruppen(save.settings.klang); });
$('#pmusic').addEventListener('input', (e) => { save.settings.music = Number(e.target.value); $('#pmusicv').textContent = prozent(e.target.value); music.setVolume(save.settings.music / 100); });
$('#pvib').addEventListener('click', () => {
  save.settings.vibration = !save.settings.vibration;
  $('#pvib').setAttribute('aria-checked', String(save.settings.vibration));
  if (save.settings.vibration && navigator.vibrate) navigator.vibrate(30);
  writeSave(save);
});
// App in den Hintergrund (Anruf, anderes Programm): automatisch pausieren
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'run' && !duel) pauseRun();
  else if (document.hidden && state.timeTrial && state.timeTrial.state !== 'run') trialFinish();      // Ziel gerade erreicht: sofort sichern, falls die App jetzt geschlossen wird
});
// anderes Fenster im Vordergrund (Computer) oder Grafikkarte weg: ebenfalls pausieren
window.addEventListener('blur', () => setTimeout(() => { if (!document.hasFocus() && state.mode === 'run' && !duel) pauseRun(); }, 60));      // auch im Countdown
renderer.domElement.addEventListener('webglcontextlost', () => { if (state.mode === 'run' && !duel) pauseRun(); });
// 0..1 für Sichtfeld und Tempostreifen (absolut, damit schnelle Autos schneller wirken); Nitro legt drauf
const speedFrac = () => Math.max(0, Math.min(1, (state.speed * 3.6 - 140) / 200)) + state.nitroK * 0.35;

/** Münzen dieser Runde an den Server buchen (einmal; bonus: Battle-Pass-Münzboost). Gibt die Buchungs-ID zurück. */
function flushRunCoins(bonus = 0) {
  const n = Math.round(credits.total + bonus - (credits.booked || 0));
  if (n > 0) {
    state.runOp = book(save, 'run', n, null, { t: Math.round(state.runT), b: bonus > 0 || !!(state.boost && state.boost.cr) });
    credits.booked = (credits.booked || 0) + n;
    credits.dirty = true;                         // Buchung selbst muss noch in den Spielstand
  }
  return state.runOp || null;
}

/** Kennungen der Rundenenden → [titleId, Text]. Die Kennung (auch aus duel.js, verglichen in tutorial.js) bleibt unverändert, übersetzt wird nur die Anzeige */
const ENDEN = {
  Crash: ['crash', 'run.crash'], Kontrollverlust: ['control', 'run.control.lost'], 'Erwischt!': ['caught', 'run.end.caught'], 'Angehalten!': ['stopped', 'run.end.stopped'],
  Aufgegeben: ['quit', 'run.end.quit'], 'Runde beendet': ['finished', 'run.end.finished'], 'Runde gewonnen': ['won', 'run.end.won'],
};
/** großer Schriftzug mit Punkten und Strecke über der Crash-Zeitlupe. Gibt [titleId, Text] zurück */
function endeSchriftzug(title) {
  const [titleId, titelKey] = ENDEN[title] || ENDEN.Crash, titel = t(titelKey), weg = state.distance;
  hud.crash.querySelector('.ct').textContent = titel;
  hud.crash.querySelector('.ct').classList.toggle('long', titel.length > 13);   // „Kontrollverlust“ passt sonst nicht auf schmale Handys
  hud.crashScore.textContent = t('run.crashSummary', { points: Math.round(score.total), distance: () => km(weg) });
  hud.crash.classList.add('show');
  hud.crash.classList.toggle('police', title !== 'Crash');
  return [titleId, titel];
}
function endRun(title = 'Crash') {
  if (state.mode !== 'run') return;      // jede Fahrt endet genau einmal: ein zweiter Aufruf zählt nichts doppelt
  evDir.ende();
  // Zeitrennen: Crash oder Aufgeben = nicht beendet, keine normale Wertung
  if (state.timeTrial) {
    state.timeTrial.dnf(title === 'Aufgegeben' || title === 'Runde beendet' ? 'quit' : state.crashCause === 'standstreifen' ? 'rand' : 'crash');
    if (state.nitroT > 0) nitroEnd();
    if (kv.phase !== 'fail') kv.reset();
    state.mode = 'crash'; state.crashT = 0; state.result = null;
    hud.shoulder.classList.remove('show');
    const quit = title !== 'Crash';
    const R = state.timeTrial;
    setTimeout(() => { if (state.timeTrial === R) trialFinish(); }, quit ? 0 : 1500);      // gehört nur zu dieser Fahrt
    return;
  }
  // Rivalen-Rennen: Crash oder von der Polizei angehalten = Niederlage, keine normale Wertung
  if (race && rv.onPlayerEnd(state.crashCause === 'polizei' ? 'polizei' : 'crash')) {
    flushRunCoins();
    if (state.nitroT > 0) nitroEnd();
    if (kv.phase !== 'fail') kv.reset();
    state.mode = 'crash'; state.crashT = 0; state.result = null;
    hud.shoulder.classList.remove('show');
    return;
  }
  // Tutorial: ein Crash beendet die Runde nicht, die Station startet neu (nichts wird gewertet)
  if (tut?.active && tut.onEnd(title)) {
    if (state.nitroT > 0) nitroEnd();
    if (kv.phase !== 'fail') kv.reset();
    state.mode = 'crash'; state.crashT = 0; state.result = null;
    hud.shoulder.classList.remove('show');
    return;
  }
  if (duel) duelUI.onRunEnd({ runT: state.wertT, d: state.distance });
  if (state.nitroT > 0) nitroEnd();
  if (kv.phase !== 'fail') kv.reset();      // Runde anders beendet (Crash in der Vorbereitung, Menü): Ereignis sofort weg
  state.mode = 'crash';
  state.crashT = 0;
  const [titleId, titel] = endeSchriftzug(title);
  hud.glow.classList.remove('on'); hud.glow.style.opacity = '0';
  hud.shoulder.classList.remove('show');
  const mode = ghostMode() ? 'geister' : 'klassisch';
  // Karriere: Runden ab 1 km, beste Runde, Punkte gesamt, Ausfahrten in einer Runde, Geisterfahrer-Zeit
  const C = save.career;
  if (state.distance >= 1000) C.runs1km++;
  C.bestRunMeters = Math.max(C.bestRunMeters, Math.round(state.rescue ? state.rescue.meters : state.distance));
  C.totalScore += Math.round(score.total);
  C.bestExitsRun = Math.max(C.bestExitsRun, credits.cities.size);
  if (mode === 'geister') C.bestGhostTime = Math.max(C.bestGhostTime, Math.round(state.rescue ? state.rescue.wertT : state.wertT));
  const specials = checkSpecials(save);
  // 1v1-Runden zählen nicht für Rekord und Bestenliste
  // Battle-Pass Münzen-Boost: Münzen dieser Fahrt doppelt
  const crBonus = state.boost && state.boost.cr ? Math.round(credits.total) : 0;
  if (crBonus) save.coins += crBonus;
  const runOp = flushRunCoins(crBonus);
  const rated = state.rescue || { score: score.total, meters: state.distance, runT: state.runT };   // nach Herz-Rettung: Stand davor
  const res = (duel || state.boosted) ? { coins: credits.total + crBonus, record: false, best: save.best, bestMeters: 0 } : recordRun(save, rated.score, rated.meters, mode, credits.total);
  if (crBonus && !(duel || state.boosted)) res.coins += crBonus;
  // Statistik und Aufgaben verbuchen
  const missionsDone = finishRun(save, {
    rated: duel || state.boosted ? null : rated,
    meters: state.distance, score: score.total, mult: state.maxMult, playTime: state.runT, topSpeed: state.topKmh,
    counts: score.stats, nitro: state.runNitro, policeCrashed: state.runPoliceCrashed, crashed: title !== 'Runde beendet' && title !== 'Runde gewonnen',
    coins: res.coins, car: state.trialRun ? null : save.cars.selected, mode,      // Probefahrt zählt für kein eigenes Auto
    near: credits.near, exitsPassed: credits.exits,
  });
  // Battle Pass: XP und Missionen dieser Fahrt
  const cnt = score.stats, ed = evDir.runDone || {};
  const passLv0 = passLevelOf(passOf(save).xp).lvl, passXp0 = passOf(save).xp;
  const passLines = passAddRun(save, {
    km: state.distance / 1000, ghost: mode === 'geister', ghostKm: mode === 'geister' ? state.distance / 1000 : 0, runKm: state.distance / 1000,
    mult: state.maxMult, nitro: state.runNitro, exits: credits.cities.size, topKmh: state.topKmh, score: score.total, coins: res.coins, runs: 1,
    knapp: cnt.knapp || 0, haarscharf: cnt.haarscharf || 0, abgehaengt: cnt.abgehaengt || 0, windschatten: cnt.windschatten || 0, draengler: cnt.draengler || 0,
    rechts: cnt.rechts || 0, baustelle: cnt.baustelle || 0, blitzer: cnt.blitzer || 0,
    events: Object.values(ed).reduce((a, b) => a + b, 0), rtw: ed.rtw || 0, tunnel: ed.tunnel || 0, unwetter: ed.unwetter || 0, schwer: ed.schwer || 0,
  }, state.boost && state.boost.xp, bonus.xpBonus(PASS.xp, runStats));
  const passLv1 = passLevelOf(passOf(save).xp).lvl, runXp = Math.max(0, Math.round(passOf(save).xp - passXp0));
  if (passLv1 > passLv0) { const zeig = () => { if (state.mode === 'run') setTimeout(zeig, 1000); else ui.passLevelUp(passLv1); }; setTimeout(zeig, 1400); }      // nie über einer Fahrt
  if (crBonus) passLines.push(t('result.coinBoost', { count: crBonus }));
  if (!duel) passLines.push(...rv.normalEnd(mode));   // Rivalen: Ruf und Aufgabe
  missionsDone.push(...passLines);
  const mGain = [];
  if (!state.trialRun) missionsDone.push(...masteryAfterRun(save, save.cars.selected, carByKey(save.cars.selected).name, mGain));
  bookRun(save, { runId: state.runId, world: save.world || 'autobahn', meters: state.distance, ghost: mode === 'geister' });
  const aGain = evaluateAchv(save);
  missionsDone.push(...achvLines(aGain));
  // Auto aus einer Sonderaufgabe: gehört schon dir, dieselbe Inszenierung wie jede andere Freischaltung (zuerst gezeigt)
  enqueueUnlocks(save, specials.filter((v) => v.playable).map((v) => ({ id: `s:${v.key}`, kind: 'car', car: v.key, name: v.name, rarity: 'legend', src: wortAus('result.unlock.special', { task: wortAus(`car.task.${v.key}.text`, { points: v.special.goal }) }) })));
  queueUnlocks(save.cars.selected, mGain, aGain);
  for (const v of specials) missionsDone.push(t(v.playable ? 'result.special.unlocked' : 'result.special.soon', { car: v.name }));
  writeSave(save); credits.dirty = false;         // alles dieser Fahrt steht jetzt im Spielstand
  state.result = {
    title: titel, titleId, score: score.total, meters: state.distance, stats: { ...score.stats }, earned: { ...score.earned },
    distPts: score.distPts, coins: res.coins, credits: credits.list(), record: res.record, best: res.best, chase: state.crashCause === 'polizei', shown: false, missionsDone,
    bestKm: mode === 'geister' ? res.bestMeters / 1000 : null, labels: mode === 'geister' ? GHOST_LABELS : null, runOp,
    noAds: bonus.adsBlocked, rated: state.rescue && !duel && !state.boosted ? { ...state.rescue } : null,
    modeId: mode, modeLabel: modusText(mode), xp: runXp, diamonds: bonus.runDia || 0,
    excluded: duel ? t('result.excluded.duel') : state.boosted ? t('result.excluded.boosted') : null,
  };
  // online melden (im Hintergrund) – die Bestenliste ist die des klassischen Modus
  if (mode === 'klassisch' && !duel && !state.boosted && !state.god && admin.timeScale === 1) pushScore(save, rated.score, rated.meters).then(() => onlineSync(save)).catch(() => {});
  else onlineSync(save).catch(() => {});
  setTimeout(() => syncShowroom(save), 4000);
  score.clearPopups();
  vib([60, 30, 120]);
}

function showResult() {
  const r = state.result;
  r.shown = true;
  hud.crash.classList.remove('show');
  hud.top.classList.remove('show');
  hud.dash.classList.remove('show');
  hud.banner.classList.remove('show');
  // Werbung: Münzen dieser Fahrt per Video verdoppeln (einmal; nur in der App mit Werbung)
  r.adDouble = ads.available() && r.coins > 0 && !duel && !r.noAds ? async () => {
    if (r.doubled) return false;
    const ok = await ads.show();
    if (!ok || r.doubled) return false;
    r.doubled = true;
    earnCoins(save, 'ad_double', r.coins, r.runOp);
    writeSave(save);
    return true;
  } : null;
  ui.showResult(r, () => { sound.play('tap', { gain: 0.6 }); toIdle(); unlockWant = 0.6; });
  if (r.coins > 0) sound.play('coins', { delay: 0.35 });
  if (r.record) sound.play('record', { delay: 0.8 });
}

const v3 = new THREE.Vector3();
// Punkt im Auto (lokal) -> Welt
function toWorld(x, yaw, z0, lx, ly, lz) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: x + lx * c + lz * s, y: ly, z: z0 - lx * s + lz * c };
}

// Rauch aus dem Motorraum des Spielers
function playerSmoke(strength) {
  fx.smokeFrom(() => {
    const a = player.len / 2 - 0.9;
    const p = toWorld(player.x, player.yaw, 0, 0, 0.95, -a);
    return { x: p.x, y: p.y, z: p.z, vRoad: state.speed };
  }, strength);
}

/** Aufprall zwischen deinem Auto und Fahrzeug e (auch nach dem ersten Crash) */
function impact(e, first) {
  const ext = player.extents(), oe = traffic.extents(e);
  const px = ext.hx + oe.hx - Math.abs(e.x - player.x);
  const pz = ext.hz + oe.hz - Math.abs(e.z);
  if (px <= 0 || pz <= 0) return false;
  const vr = state.speed - vfOf(e);                 // Auffahrgeschwindigkeit (m/s), frontal: beide Tempi zusammen
  const dx = e.x - player.x;
  const strength = Math.min(1, Math.abs(vr) / 25 + Math.abs(player.vx - (e.vx || 0)) / 20);
  if (pz < px) {
    // Auffahrunfall: auseinanderschieben, Tempo tauschen
    e.z += Math.sign(e.z || -1) * pz;
    if (vr > 0) {
      state.speed = Math.max(0, state.speed - vr * 0.62);
      if (e.dir === -1) e.speed = Math.max(0, e.speed - vr * 0.4);
      else e.speed += vr * 0.4;
    }
    const sp = (dx / (player.wid)) * (2 + Math.abs(vr) * 0.12);
    if (first || (Math.abs(vr) > 2 && state.time - (e.lastHit || -9) > 0.4)) {
      e.lastHit = state.time;
      player.spin += -sp;
      traffic.knock(e, sp * 0.8 + (e.spin || 0), (e.vx || 0) + dx * 0.8);
      const depth = Math.min(0.75, 0.3 + Math.abs(vr) * 0.03);
      const side = e.z < 0 ? -1 : 1;                 // Fahrzeug vor oder hinter dir
      damageCar(player.car, v3.set(Math.max(-0.7, Math.min(0.7, dx)), 0.6, side * player.len / 2), new THREE.Vector3(0, 0, -side), depth);
      damageCar(e.car, v3.set(Math.max(-0.7, Math.min(0.7, -dx)), 0.65, -side * e.len / 2), new THREE.Vector3(0, 0, side), depth * 0.85);
      const hit = toWorld(player.x, player.yaw, 0, 0, 0.6, side * player.len / 2);
      fx.impact(hit.x, 0.5, hit.z, state.speed, strength, player.car.meshes.paint.material);
      chase.shake(0.5 + strength * 0.6);
    }
  } else {
    // seitlich gestreift
    const sx = Math.sign(dx || 1);
    player.x -= sx * px * 0.5;
    e.x += sx * px * 0.5;
    const rvx = player.vx - (e.vx || 0);
    player.vx = -sx * Math.max(2, Math.abs(rvx) * 0.4);
    const sp = -sx * (1.5 + Math.abs(vr) * 0.06) * Math.sign(-e.z || 1);
    if (first || (Math.abs(rvx) > 2 && state.time - (e.lastHit || -9) > 0.4)) {
      e.lastHit = state.time;
      player.spin += sp;
      traffic.knock(e, -sp * 0.7 + (e.spin || 0), sx * Math.max(2, Math.abs(rvx) * 0.5));
      const depth = Math.min(0.55, 0.22 + Math.abs(rvx) * 0.03 + Math.abs(vr) * 0.01);
      const lz = Math.max(-player.len / 2 + 0.3, Math.min(player.len / 2 - 0.3, e.z));
      damageCar(player.car, v3.set(sx * player.wid / 2, 0.6, lz), new THREE.Vector3(-sx, 0, 0), depth);
      damageCar(e.car, v3.set(-sx * e.wid / 2, 0.6, Math.max(-e.len / 2 + 0.3, Math.min(e.len / 2 - 0.3, -e.z))), new THREE.Vector3(sx, 0, 0), depth * 0.8);
      fx.impact(player.x + sx * player.wid / 2, 0.5, lz, state.speed, strength * 0.8 + 0.2, player.car.meshes.paint.material);
      chase.shake(0.4 + strength * 0.5);
    }
    state.speed -= Math.abs(vr) * 0.15;
  }
  state.speed = Math.max(0, state.speed);
  return true;
}

/** Rettung in der Baustelle: aus der gesperrten in die nächste offene Spur. Der Crash davor war ein Kontakt: diese Baustelle zählt nicht als kontaktfrei */
function ausSperrung() {
  for (const z of features.zones) if (state.scroll > z.r0 - 20 && state.scroll < z.r1 + 50) z.touched = true;
  const r = state.scroll, zu = features.zones.filter((z) => r > z.r0 - 250 && r < z.r1 + 60).map((z) => z.lane), D = (l) => Math.abs(laneX(l) - player.x);
  if (zu.length) player.x = laneX([0, 1, 2].filter((l) => !zu.includes(l)).reduce((b, l) => (D(l) < D(b) ? l : b)));
}
/** Battle-Pass „Zweite Chance“: einmal pro Fahrt weiterfahren */
function secondChance(hit) {
  if (!state.boost || !state.boost.chance || state.mode !== 'run') return false;
  state.boost.chance = false; ausSperrung();
  if (hit) { const i = traffic.cars.indexOf(hit); if (i >= 0) { traffic.release(hit); traffic.cars.splice(i, 1); } }
  player.x = laneX(Math.max(0, Math.min(2, Math.round((player.x - laneX(0)) / (laneX(1) - laneX(0))))));
  player.targetX = player.x; player.vx = 0;             // sonst zieht das Auto zurück zum alten Ziel (Leitplanke)
  state.shieldT = 2.5;
  banner(t('run.secondChance'), true);
  sound.play('record', { gain: 0.6 });
  vib(80);
  return true;
}

// ---------- Streckenherz: nach einem tödlichen Crash Punkte zeigen und wählen lassen (keine Werbung, kein Countdown)
let heartPending = null;    // { fallback, hit, runId, done }

/** Crash mit gesammeltem Herz: Fahrt friert ein, Crash-Ansicht mit Punkten und Wahl. false = kein Herz */
function heartOffer(fallback, hit) {
  if (state.mode !== 'run' || race || duel || tut?.active || bonus.heart.status !== 'bereit') return false;
  if (!bonus.heart.crash()) return false;
  state.paused = 'heart';                 // Physik steht vor der Crash-Wirkung, Abrechnung erst nach der Entscheidung
  keys.left = keys.right = keys.down = false;          // dasselbe Objekt behalten: input.js schreibt weiter hinein
  silenceLoops();
  if (state.nitroT > 0) nitroEnd();
  heartPending = { fallback, hit, runId: bonus.runId, done: false };
  hud.banner.classList.remove('show');
  bonus.el.toast.classList.remove('show');
  // Crash-Ansicht mit Punktzahl und direkt darunter die Herzentscheidung (kein Countdown, kein Wegtippen)
  ui.crashView.show({
    offerHeart: true, title: t('run.crash'), titleId: 'crash', modeId: ghostMode() ? 'geister' : 'klassisch', mode: modusText(ghostMode() ? 'geister' : 'klassisch'),
    score: score.total, meters: state.distance, best: ghostMode() ? null : save.best, record: false,
    heartNote: t(state.boosted ? 'result.rescue.notRanked' : 'result.rescue.rankedUntilHere'),
  }, { resume: () => heartUse(), finish: () => { heartDecline(); sofortErgebnis(); } });
  sound.play('crash', { gain: 0.7 });
  vib([60, 40, 60]);
  return true;
}
/** nach „Runde beenden“ auf der Rettungsfrage: Auswertung ohne Umweg über die Crash-Zeitlupe */
function sofortErgebnis() { if (state.mode === 'crash' && state.result && !state.result.shown) showResult(); }
function heartClose() {
  if (ui.crashView.offer) ui.crashView.hide();       // Ansicht schließt sich bei einer Aktion selbst (genau einmal)
}
function heartUse() {
  const h = heartPending;
  if (!h || h.done || h.runId !== bonus.runId) return;
  if (!bonus.heart.einsetzen()) return;
  ausSperrung();
  h.done = true; heartPending = null;
  heartClose();
  if (kv.phase === 'fail') kv.nachRettung();     // gerettet nach Kontrollverlust: Zeitlupe, Tippkreis und Verkehr wieder normal
  // Wertung: nur der Stand direkt vor der Rettung zählt für Bestwerte und Bestenliste
  state.rescue = { score: score.total, meters: state.distance, runT: state.runT, wertT: state.wertT };
  if (h.hit) { const i = traffic.cars.indexOf(h.hit); if (i >= 0) { traffic.release(h.hit); traffic.cars.splice(i, 1); } }
  player.x = player.targetX = laneX(Math.max(0, Math.min(2, Math.round((player.x - laneX(0)) / (laneX(1) - laneX(0))))));
  player.vx = 0; player.spin = 0; player.yaw = 0;
  for (const e of traffic.cars.slice()) {
    if (Math.abs(e.z) < 30 && Math.abs(e.x - player.x) < 3.2) { traffic.release(e); traffic.cars.splice(traffic.cars.indexOf(e), 1); }
  }
  chase.snap(player.x);
  bonusPrevX = prevX = player.x;
  state.shieldT = STRECKENBONI.items.herz.shieldS;   // läuft auf der Spieluhr
  state.paused = 'count';                 // vor dem Hinweis: während der Herzwahl bleibt der Platz leer
  banner(t('run.continue'), true);
  sound.play('record', { gain: 0.6 });
  state.countEnd = performance.now() + COUNT_FROM * COUNT_STEP * 1000;
  state.countShown = 0;
  countEl.classList.add('show');
}
function heartDecline() {
  const h = heartPending;
  if (!h || h.done) return;
  h.done = true; heartPending = null;
  bonus.heart.beenden();
  heartClose();
  state.paused = false;
  if (h.runId === bonus.runId && state.mode === 'run') h.fallback();   // bisheriger Abschluss genau einmal
}

// ---------- Werbung: freiwilliges Video nach einem Crash (Crash-Ansicht, goldener Button) – einmal je Fahrt
// Zuerst läuft der Crash wie jeder andere (Zeitlupe, Blechschaden, Kameraschwenk), erst danach kommt das Angebot. Abgerechnet wird
// nach der Entscheidung. Kein Countdown, kein Autoplay: Werbung startet nur nach Tipp auf den Button; gerettet wird nur nach
// bestätigter Belohnung.
let cont = null;           // offenes Angebot: { hit, runId, done } und der Stand vor dem Aufprall { x, speed, fov, zeit, tempo, offen }

/** Crash abspielen (bild) und das Angebot dahinter vormerken, statt sofort abzurechnen; false = nicht möglich (dann normal weiter) */
function offerContinue(bild, hit) {
  if (bonus.adsBlocked || !ads.ready || state.mode !== 'run' || race || duel || tut?.active || state.contUsed || admin.photo
    || state.distance < ADS.continueMinMeters || kv.phase !== 'off' || state.paused) return false;
  keys.left = keys.right = keys.down = false;          // dasselbe Objekt behalten: input.js schreibt weiter hinein
  if (state.nitroT > 0) nitroEnd();
  cont = {
    hit, runId: bonus.runId, done: false, x: player.x, speed: state.speed, fov: chase.fov, zeit: state.time,
    tempo: [...traffic.cars.filter((e) => e.dir === -1), ...police.units].map((e) => [e, e.speed]),      // bremsen beim Crash mit
    offen: [...features.exits.filter((e) => !e.passed).map((e) => [e, 'passed']), ...shoulderEv.list.filter((e) => !e.done).map((e) => [e, 'done'])],
  };
  hud.banner.classList.remove('show');
  bild();
  state.mode = 'crash'; state.crashT = 0; state.result = null;
  endeSchriftzug('Crash');
  hud.glow.style.opacity = '0';
  hud.shoulder.classList.remove('show');
  score.clearPopups();
  vib([60, 40, 60]);
  return true;
}
/** Crash-Animation ist durch: jetzt das Angebot zeigen. Ist inzwischen kein Video mehr da, wird normal abgerechnet */
function contShow() {
  if (!ads.ready) { contDecline(); return; }
  state.paused = 'offer';                // alles steht, nur das Bild wird gezeichnet
  silenceLoops();
  hud.crash.classList.remove('show');
  ui.crashView.show({
    offerVideo: true, title: t('run.crash'), titleId: 'crash', modeId: ghostMode() ? 'geister' : 'klassisch', mode: modusText(ghostMode() ? 'geister' : 'klassisch'),
    score: score.total, meters: state.distance, best: ghostMode() ? null : save.best, record: false,
  }, {
    video: async () => {
      if (!cont || cont.done || cont.runId !== bonus.runId || bonus.adsBlocked) return false;
      sound.play('tap', { gain: 0.5 });
      const ok = await ads.show().catch(() => false);     // true nur bei verdienter Belohnung und geschlossenem Video
      return ok === true && !!cont && !cont.done && cont.runId === bonus.runId;
    },
    rewarded: () => contRevive(),
    finish: () => { contDecline(); sofortErgebnis(); },
  });
}
function contDecline() {
  if (!cont || cont.done) return;
  const c = cont, crashT = state.crashT;
  c.done = true; cont = null;
  if (ui.crashView.offerKind === 'video') ui.crashView.hide();
  state.paused = false;
  if (c.runId !== bonus.runId || state.mode !== 'crash') return;
  state.mode = 'run'; endRun();          // regulärer Abschluss genau einmal
  state.crashT = crashT;                 // der Crash war schon zu sehen: Zeitlupe und Schwenk nicht noch einmal
}
function contRevive() {
  if (!cont || cont.done) return;
  const c = cont;
  c.done = true; cont = null;
  if (c.runId !== bonus.runId || state.mode !== 'crash') return;
  state.contUsed = true;                 // höchstens eine erfolgreiche Videorettung je Fahrt
  // Crash zurücknehmen: heiles Auto mit dem Tempo von vorher, alle Unfallwagen, Trümmer und Rauch weg
  state.mode = 'run'; state.crashT = 0;
  state.speed = c.speed;
  for (const [e, v] of c.tempo) if (!e.crashed) e.speed = v;
  for (const [e, k] of c.offen) e[k] = false;       // beim Ausrollen überfahrene Ausfahrten und Blitzer zählen beim Weiterfahren
  const weg = (e) => { const i = traffic.cars.indexOf(e); if (i >= 0) { traffic.release(e); traffic.cars.splice(i, 1); } };
  if (c.hit) weg(c.hit);
  for (const e of traffic.cars.slice()) if (e.hit && e.lastHit >= c.zeit) weg(e);
  player.reset();
  fx.clear(); skid.clear(); overlay.clear();
  // weiter: Auto in die nächste Spur, Platz drumherum, kurzer Schutz, Countdown wie nach der Pause
  player.x = c.x; ausSperrung();
  player.x = player.targetX = laneX(Math.max(0, Math.min(2, Math.round((player.x - laneX(0)) / (laneX(1) - laneX(0))))));
  player.car.group.position.x = player.x;
  bonusPrevX = prevX = player.x;
  evDir.lage(state.scroll);
  for (const o of bonus.items) { o.lastZ = o.prevZ = state.scroll - o.r; if (!(o.grab > 0)) o.group.position.z = o.prevZ; }      // überrutschte Funde gelten nicht als eingesammelt
  const imWeg = (e) => (Math.abs(e.z) < 30 && Math.abs(e.x - player.x) < 3.2)
    || police.units.some((u) => !u.crashed && Math.abs(e.z - u.z) < (e.len + u.len) / 2 + 2 && Math.abs(e.x - u.x) < (e.wid + u.wid) / 2 + 0.3);      // Streifenwagen standen, der Verkehr lief weiter
  for (const e of traffic.cars.slice()) if (e.dir !== -1 && imWeg(e)) weg(e);
  state.shieldT = ADS.continueShield;
  banner(t('run.continue'), true);
  // im Countdown steht das Bild: Kamera, Umgebung und Tacho jetzt schon in Fahrstellung
  chase.fov = c.fov; chase.trauma = 0;
  cockpit.sofort(); renderNow(); weather.follow(chase.cam);
  tacho.update(state.speed * 3.6, false, 1);
  state.paused = 'count';
  state.countEnd = performance.now() + COUNT_FROM * COUNT_STEP * 1000;
  state.countShown = 0;
  countEl.classList.add('show');
}

function crash(hit) {
  if (state.timeTrial) { crashNow(hit); return; }      // Zeitrennen: keine Rettung
  evDir.ende();                           // Sekundenschlaf und Hinweise enden mit dem Crash, auch vor einer Rettung
  draft.cancel();                         // Windschattenschub endet mit dem Crash, auch vor einer Rettung
  bonus.fatal(runStats);
  if (secondChance(hit)) return;
  if (heartOffer(() => crashNow(hit), hit)) return;
  if (offerContinue(() => crashBild(hit), hit)) return;
  crashNow(hit);
}
function crashNow(hit) { crashBild(hit); endRun(); }
/** nur die Wirkung: Blech, Trümmer, Rauch, Ton */
function crashBild(hit) {
  cockpit.aufprall = { x: hit ? (hit.x - player.x) / 1.6 : 0 };             // Risse in der Scheibe nur bei echtem Aufprall, nicht bei jedem Fahrtende
  player.crash(0, 0);
  sound.play('crash');
  sound.play('glass', { delay: 0.06, gain: 0.8 });
  impact(hit, true);
  playerSmoke(1.6);
  const e = hit;
  fx.smokeFrom(() => (e.car.group.visible ? { x: e.x, y: 0.9, z: e.z, vRoad: e.speed } : null), 0.5);
  chase.shake(1);
}

// Leitplanke oder Baustelle
function crashSide(side) {
  if (state.timeTrial) { crashSideNow(side); return; }
  draft.cancel();
  evDir.ende();
  bonus.fatal(runStats);
  if (secondChance(null)) return;
  if (heartOffer(() => crashSideNow(side), null)) return;
  if (offerContinue(() => crashSideBild(side), null)) return;
  crashSideNow(side);
}
function crashSideNow(side) { crashSideBild(side); endRun(); }
function crashSideBild(side) {
  cockpit.aufprall = { x: side };
  const sp = side * (2 + state.speed * 0.05);
  player.crash(sp, -side * 3);
  sound.play('crash');
  sound.play('scrape', { delay: 0.05, gain: 0.8 });
  const depth = Math.min(0.6, 0.28 + state.speed * 0.006);
  damageCar(player.car, v3.set(side * player.wid / 2, 0.6, -player.len / 4), new THREE.Vector3(-side, 0, 0), depth);
  damageCar(player.car, v3.set(side * player.wid / 3, 0.6, -player.len / 2), new THREE.Vector3(-side * 0.3, 0, 1), depth * 0.6);
  fx.impact(player.x + side * player.wid / 2, 0.5, -1, state.speed, 0.8, player.car.meshes.paint.material);
  state.speed *= 0.55;
  playerSmoke(1.4);
  chase.shake(1);
}

/** nach dem Crash: weiterrutschen, abprallen, nichts fährt durcheinander durch */
function crashPhysics(dt) {
  for (const e of traffic.cars) impact(e, false);
  const ext = player.extents();
  if (player.x - ext.hx < RAIL_INNER.left) {
    player.x = RAIL_INNER.left + ext.hx; player.vx = Math.abs(player.vx) * 0.3; player.spin *= -0.5;
    if (state.speed > 3) fx.impact(player.x - ext.hx, 0.4, 0, state.speed, 0.2, player.car.meshes.paint.material);
  }
  if (player.x + ext.hx > RAIL_INNER.right && features.rightRailAt(state.scroll)) {
    player.x = RAIL_INNER.right - ext.hx; player.vx = -Math.abs(player.vx) * 0.3; player.spin *= -0.5;
    if (state.speed > 3) fx.impact(player.x + ext.hx, 0.4, 0, state.speed, 0.2, player.car.meshes.paint.material);
  }
  for (const e of traffic.cars) {
    if (!e.hit) continue;
    const oe = traffic.extents(e);
    if (e.x - oe.hx < RAIL_INNER.left) { e.x = RAIL_INNER.left + oe.hx; e.vx = Math.abs(e.vx) * 0.3; }
    if (e.x + oe.hx > RAIL_INNER.right) { e.x = RAIL_INNER.right - oe.hx; e.vx = -Math.abs(e.vx) * 0.3; }
  }
}

function laneOf(x) {
  if (x > BOUNDS[2]) return -1;   // Standstreifen
  return Math.max(0, Math.min(ROAD.lanes - 1, Math.round(x / ROAD.laneWidth + (ROAD.lanes - 1) / 2)));
}

/** Bremsen erlaubt? Nur Klassisch und Probefahrt (Gründe bei BREMSE in config.js) */
const bremseFrei = () => state.mode === 'run' && !state.paused && !ui.screen && !tut?.active && !kv.driving;
function bremseNeu() { state.bremsW = 0; state.gebremst = false; score.langsam = false; inputCtl?.bremsLos(); }
let quietschT = 0, tippT = 0, tippOffen = true;
try { tippOffen = !localStorage.getItem('ho_bremstipp'); } catch { /* ohne Speicher: Tipp je Start einmal */ }
const tippWeg = () => { tippOffen = false; try { localStorage.setItem('ho_bremstipp', '1'); } catch { /* egal */ } };
/** einmal je Bild: Stärke der Bremse aus Finger und Taste, für alle Teilschritte gleich */
function bremseLesen(real) {
  const taste = keys.down, vorher = state.bremsW;
  if (!bremseFrei()) { inputCtl.bremsLos(); state.bremsW = 0; tippT = 0; return; }
  state.bremsW = taste ? 1 : inputCtl.bremse();
  quietschT -= real;
  if (state.bremsW > 0) {
    if (!vorher) vib(12);
    if (tippOffen) tippWeg();                   // kann es schon
    if (state.bremsW > 0.85 && quietschT <= 0 && state.speed > kmh(150) && state.speed > bremsBoden() + 8) { quietschT = 1.5; sound.play('squeal', { gain: 0.28 }); }
  } else if (tippOffen && !police.active && kv.phase === 'off' && !grosseMeldung() && pol.bannerT <= 0 && (tippT += real) > 5) { tippWeg(); banner(t('run.hint.brake'), true); pol.bannerT = 3; }
}
const bremsBoden = () => kmh(BREMSE.bodenKmh);
/** Fährt das Auto von selbst bis zu seiner Höchstgeschwindigkeit (true) oder nach der Tempo-Kurve? */
const vollesTempo = () => !duel && !race && !state.timeTrial && !tut?.active && !ghostMode();

function detectLaneChanges() {
  const x = player.x;
  for (const b of BOUNDS) {
    if ((prevX - b) * (x - b) < 0) {
      const dir = Math.sign(x - prevX);
      // Last Second: Spur verlassen, kurz bevor man auf das Auto davor geprallt wäre
      const oldLane = laneOf(prevX);
      if (oldLane >= 0) {
        const ttc = traffic.ttcInLane(oldLane, player, state.speed - traffic.speed);
        if (ttc < 0.3) score.action('lastsecond');
      }
      if (score.langsam) { crossings = []; continue; }        // stark abgebremst: Slalom wäre geschenkt
      crossings.push({ t: state.time, dir });
      if (crossings.length > 3) crossings.shift();
      const n = crossings.length;
      const a = crossings[n - 1], b2 = crossings[n - 2], c = crossings[n - 3];
      if (n >= 3 && a.dir === -b2.dir && b2.dir === -c.dir && a.t - c.t < 2.5) {
        score.action('slalom');
        crossings = [];
      } else if (n >= 2 && a.dir === b2.dir && a.t - b2.t < 0.9) {
        score.action('doppel');
        crossings = [];
      }
    }
  }
  prevX = x;
}

function handleEvents(events) {
  for (const ev of events) {
    if (ev.type === 'luecke') { score.action('luecke'); credits.gap(state.time, state.nitroT > 0); }
    else if (ev.type === 'windschatten') score.action('windschatten');
    else if (ev.type === 'pass') {
      credits.pass(ev.e, ev.minGap, state.time, state.nitroT > 0);
      const near = ev.minGap < 0.9;
      sound.vorbei({ nah: Math.max(0, Math.min(1, 1.15 - ev.minGap / 1.6)), seite: Math.max(-1, Math.min(1, ((ev.e && ev.e.x) - player.x) / 2 || 0)), rel: state.speed - vfOf(ev.e), lkw: !!ev.truck });
      if (ev.minGap < 0.25) score.action('haarscharf');
      else if (ev.minGap < 0.9) score.action('knapp', ghostMode() ? GHOST_LABELS.knapp : undefined);
      if (ev.minGap < 0.9) addDot();
      if (ev.sab) score.action('draengler');
      if (!ghostMode() && ev.right && ev.minGap < 0.9 && ev.e.x < laneX(ROAD.lanes - 1) + 1) score.action('rechts');
      if (ev.elephant && !elephantsDone.has(ev.elephant)) {
        elephantsDone.add(ev.elephant);
        score.action('elefant');
      }
      // Geisterfahrer: jede Begegnung ist ein Vorbeifahren – Kolonne zählt dort nur knappe
      if (!ghostMode() || ev.minGap < 0.9) passTimes.push(state.time);
      passTimes = passTimes.filter((t) => state.time - t < 3);
      if (passTimes.length >= 5) {
        score.action('kolonne');
        passTimes = [];
      }
    }
  }
}

/** Gesperrte Bereiche und Ausfahrten dieses Schritts: dieselben drei Behälter, jeden Schritt neu gefüllt (kein Speicherabfall während der Fahrt) */
const offeneZonen = { offen: [], zu: new Set() }, exitsR = [];
function zonenJetzt() {
  const { offen, zu } = offeneZonen;
  offen.length = 0; zu.clear();
  for (const z of features.zones) if (!z.passed) { offen.push(z); zu.add(z.lane); }
  for (const z of evDir.zones()) { offen.push(z); zu.add(z.lane); }
  return offeneZonen;
}
function exitsJetzt() {
  exitsR.length = 0;
  for (const e of features.exits) exitsR.push(e.rg);
  exitsR.push(features.nextExitR);
  return exitsR;
}
function step(dt) {
  state.time += dt;
  let zielTempo = 0, planRel = 0;                    // volles Tempo gegenüber dem Verkehr: danach richten sich die Abstände der Reihen voraus
  const progress = rv?.progressOverride() ?? Math.min(1, state.distance / SPEED.rampDistance);
  if (state.mode === 'run') {
    // Zieltempo: Tempo-Kurve nach Strecke, begrenzt durch die Vmax deines Autos; Nitro legt drauf
    const car = state.car;
    let lim = kmh(car.vmax);
    const voll = vollesTempo();
    let target = voll ? lim : kmh(paceKmh(state.distance, car));
    if (voll) planRel = target - traffic.speed;
    const plan = target, brems = state.bremsW || 0;
    if (state.gebremst && !ghostMode()) planRel = plan - traffic.speed;      // auch auf der Tempo-Kurve: Abstände fürs alte Tempo halten
    zielTempo = plan;
    let aMul = 1;
    if (tut?.cap) target = Math.min(target, kmh(tut.cap));
    if (state.timeTrial) target *= state.timeTrial.scrub(dt, player.vx);   // Lenken kostet Tempo
    if (race) target += kmh(rv.playerDraft());          // Windschatten hinter dem Rivalen
    // Windschattenschub (eigener Zustand; nicht im Rivalenrennen, Zeitrennen, Tutorial oder Geisterfahrer-Modus, nie mit Nitro/Superboost)
    const dX = draft.update(dt, { cars: traffic.cars, player, speed: state.speed,
      enabled: !race && !state.timeTrial && !tut?.cap && !ghostMode() && !duel, blocked: state.nitroT > 0 || bonus.superActive || kv.driving || zonenJetzt().offen.some((z) => z.r0 < state.scroll + 150) });      // Baustelle: gesperrte Spuren, kein Schub hinein
    if (dX > 0) { if (voll) lim += dX; target = Math.min(lim, target + dX); }
    if (state.nitroT > 0 && !bonus.superActive) {      // Superboost geht vor: der gekaufte Kanister wartet solange, statt nebenher abzulaufen
      state.nitroT = Math.max(0, state.nitroT - dt);
      const N = state.nitroCfg;
      lim *= 1 + N.overVmax;
      target = Math.min(lim, target + kmh(N.plusKmh));
      aMul = N.accelMult;
      if (state.nitroT === 0) { if (!bonus.superActive) drive.exhaustEnd(); nitroEnd(); }
    }
    if (bonus.superActive) {
      // Superboost: Zusatztempo und Beschleunigungsbonus des Fahrzeug-Nitros × 1,5 (nicht das ganze Tempo), höhere Obergrenze
      const N = state.nitroCfg, f = STRECKENBONI.items.superboost.factor;
      let lim2 = kmh(car.vmax) * (1 + N.overVmax * f);
      let t2 = Math.min(lim2, (voll ? plan : kmh(paceKmh(state.distance, car))) + kmh(N.plusKmh * f));
      if (tut?.cap) t2 = Math.min(t2, kmh(tut.cap));
      lim = lim2; target = t2; aMul = 1 + (N.accelMult - 1) * f;
      superWas = true;
    } else if (superWas) { superWas = false; if (state.nitroT <= 0) drive.exhaustEnd(); }
    if (kv.driving) {
      // Schleudern: kein Vortrieb, das Tempo nimmt in kv.drive leicht ab
    } else if (brems > 0 && state.speed >= bremsBoden()) {
      state.gebremst = true;
      state.speed = Math.max(bremsBoden(), state.speed - (BREMSE.kraft + BREMSE.luft * (state.speed / 111) ** 2) * brems * dt);
    } else if (state.speed < target) {
      if (brems > 0) { state.gebremst = true; target = Math.min(target, bremsBoden()); }      // langsamer als erlaubt (Start): trotz Bremse bis dorthin
      // Beschleunigung aus der echten 0–100-Zeit, nimmt zur Vmax hin ab; nach dem Bremsen zieht jedes Auto bis zum alten Tempo durch
      const a0 = (100 / 3.6) / car.t100 * SPEED.accelFactor * aMul;
      const fall = Math.max(state.gebremst ? BREMSE.erholMin : 0.08, 1 - (state.speed / lim) ** 2);
      state.speed = Math.min(target, state.speed + a0 * fall * dt);
    } else {
      state.speed = Math.max(target, state.speed - SPEED.decel * dt);
    }
    if (state.gebremst) {
      if (!(brems > 0) && state.speed >= BREMSE.fertig * plan) state.gebremst = false;
      score.langsam = state.gebremst && state.speed < BREMSE.langsam * kmh(paceKmh(state.distance, car));
    }
    const dPrev = state.distance;
    state.distance += state.speed * dt;
    if (state.timeTrial && state.timeTrial.state === 'run') {
      const R = state.timeTrial;
      R.step(dt, dPrev, state.distance);
      if (ttRec) ttRec.sample(R.state === 'finish' ? R.endT : R.t, R.state === 'finish' ? TT.lengthM : state.distance, player.x, player.yaw);   // im Ziel genau bei 5 km
      if (ttGhost) { ttGhost.update(R.t, state.distance, player.x); ttGhostEl.textContent = ttGhost.label(); }
      if (R.state !== 'run') trialStop();
    }
    // Münzen je 100 m (und je 5 km im Geisterfahrer-Modus); Kilometer zählen dauerhaft, auch je Auto
    credits.distance(state.distance, state.runT);
    if (!tut?.active && !state.timeTrial) {   // Tutorial- und Zeitrennen-Kilometer zählen nicht (Events, Statistik)
      save.career.meters += state.speed * dt;
      // je Auto (Meisterschaft): nur das eigene Auto, nie ein Leihwagen
      if (!(race && race.r.loaner) && !state.trialRun) save.career.carMeters[save.cars.selected] = (save.career.carMeters[save.cars.selected] || 0) + state.speed * dt;
    }
    creditSaveT += dt;
    if (creditSaveT > 8 && credits.dirty) { creditSaveT = 0; sichereFahrt(); }
    state.runT += dt;
    state.wertT += state.gebremst ? dt * Math.min(1, state.speed / plan) : dt;      // gebremst zählt die Zeit nur anteilig (1v1, Bestzeit bei den Geisterfahrern)
    if (state.speed * 3.6 > state.topKmh) state.topKmh = state.speed * 3.6;
    score.distance(state.speed * dt);
  } else if (state.mode === 'idle') {
    const target = kmh(SPEED.idleKmh);
    state.speed += (target - state.speed) * (1 - Math.exp(-2 * dt));
  } else {
    state.speed = Math.max(0, state.speed - 9 * dt);
    crashPhysics(dt);
    if (police.active) police.freeze(state.speed);
  }
  state.scroll += state.speed * dt;
  const rP = state.scroll;

  // Kontrollverlust: auslösen, Ablauf, beim Schleudern führt das Ereignis das Auto (keine Lenkung)
  if ((state.mode === 'run' && !duel) || kv.phase === 'fail') kv.step(dt);
  if (state.paused) return;            // Crash mit Rettungsangebot: im selben Schritt darf nichts mehr treffen
  const kd = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (kd !== 0 && state.mode !== 'crash' && !kv.driving) {
    if (state.mode === 'idle') keyStart();
    if (state.mode === 'run') player.drag(kd * STEER.keySpeed * dt);
  }
  player.bremst = state.mode === 'run' && state.bremsW > 0;
  player.nicken = state.mode === 'run' && !!state.gebremst;
  if (!kv.driving) player.update(dt, state.speed); else player.schleudern(dt, state.speed);      // Schleudern: nur Räder und Bremslicht
  const nOn = state.nitroT > 0 || bonus.superActive;
  state.nitroK += ((nOn ? 1 : 0) - state.nitroK) * (1 - Math.exp(-(nOn ? 14 : 5) * dt));
  setNitro(player.car, state.nitroK, state.time);
  features.update(dt, rP, state.time);
  if (duel) duelUI.frame(dt);
  if (state.mode === 'run') evDir.update(dt, { rP, ps: state.speed, player, traffic, gebremst: state.gebremst, blocked: police.active || kv.phase !== 'off' || (state.gebremst && state.speed < kmh(150)), crash: (cause) => { if (state.god) return; state.crashCause = cause; crashSide(player.x > 0 ? 1 : -1); } });
  if (state.paused) return;
  const shoulderOut = shoulderEv.update(dt, rP, state.time, { speed: state.speed, playerX: player.x, playerHalfW: player.wid / 2, camZ: chase.cam.position.z });
  if (state.mode === 'run') {
    for (const ev of shoulderOut) {
      // Blitzer: gemessenes Tempo und Punkte kurz einblenden, einmal je Vorbeifahrt
      if (ev.type === 'radar' && ev.pts > 0) {
        score.action('blitzer', t('run.radar.flashed', { speed: () => kmhText(ev.kmh) }), ev.pts);
        sound.play('tap', { gain: 0.8, rate: 1.7 });
      }
    }
  }
  fx.update(dt, state.speed);
  drive.update(dt);
  skid.update(dt, player, rP);
  updatePopups(player.car, dt, state.mode === 'run' ? 1 : 0);

  const run = state.mode === 'run';
  const d = state.distance;
  if (run) {
    schnell.update(dt, { distance: d, speed: state.speed, gebremst: state.gebremst, enabled: !race && !state.timeTrial && !tut?.active && !ghostMode() && !duel,
      busy: police.active || kv.phase !== 'off' || !!(evDir.cur && !evDir.cur.done) || features.zones.some((z) => !z.passed && z.r0 < rP + 900) });
  }
  traffic.viewZ = state.mode === 'run' ? chase.cam.position.z + 0.5 : Infinity;
  const events = traffic.update(dt, {
    playerSpeed: state.speed, planRel, zielTempo, gebremst: state.gebremst, progress, spawning: run && !tut?.ownTraffic, closed: zonenJetzt().zu,
    zones: zonenJetzt().offen,
    kurve: run && !race && !tut?.active ? kurve(d) : null,          // Rivalen-Rennen und Tutorial: Verkehr wie abgestimmt
    allowTruck: run && d > KURVE.allow.truck, allowChanger: run && d > KURVE.allow.changer && !tut?.active && !(state.gebremst && state.speed < kmh(140)), allowSabotage: run && d > KURVE.allow.sabotage && !tut?.active,
    allowElephant: run && d > KURVE.allow.elephant && !tut?.active, allowConvoy: run && d > KURVE.convoy.from,
    features, rP, player, scoring: run,
    idleSpawn: state.mode === 'idle', brake: state.mode === 'crash',
    kv: kv.trafficCtx(),
    dodge: kv.driving,
  });
  oppTraffic.update(dt, state.speed, ghostMode());   // Gegenfahrbahn: nur Kulisse
  police.nachlauf(dt, state.speed, traffic);         // Streifenwagen: nach dem Ende zurückfallen, nach deinem Crash weiter blinken
  if (state.mode === 'run' && rv) rv.tick(dt);

  if (run) {
    bonus.tick(d);
    bonus.update({ dt, distance: d, scroll: rP, speed: state.speed, nitroKmh: state.nitroCfg ? state.nitroCfg.plusKmh * STRECKENBONI.items.superboost.factor : 0,
      player, traffic, features, ev: evDir, zones: zonenJetzt().offen,
      exitsR: exitsJetzt(), stats: runStats,
      blocked: police.active || kv.phase !== 'off' || !!(evDir.cur && !evDir.cur.done) });
    handleEvents(events);
    if (kv.shielded) prevX = player.x;          // Rutschen zählt nicht als Spurwechsel
    else detectLaneChanges();
    score.update(dt);
    if ((!state.god || state.godPolice) && !duel) updatePolice(dt);
    if (state.mode !== 'run') return;
    bonus.collect({ player, prevX: bonusPrevX, distance: d, stats: runStats });
    bonusPrevX = player.x;
    if (state.shieldT > 0) state.shieldT -= dt;
    if (state.shieldT > 0) features.hitsConstruction(rP, player.x, player.wid / 2 * 0.9, player.len / 2 * 0.95);   // mit Schutz durch die Absperrung: zählt nicht als kontaktfrei
    if (state.god || kv.shielded || state.shieldT > 0) return;        // beim Schleudern ist der Raum frei: entschieden wird nur durchs Tippen
    const hit = traffic.collide(player);
    if (hit && hit.special) { state.crashCause = hit.special; crash(hit); return; }
    if (hit) { state.crashCause = (hit.truck ? 'lkw' : 'auto') + (hit.changer && hit.changer.state !== 'wait' && hit.changer.state !== 'done' ? '-wechsel' : '') + (hit.exiting ? '-ausfahrt' : '') + (hit.sab ? '-draengler' : '') + (hit.changer && hit.changer.state === 'done' ? '-gewechselt' : '') + ' z' + hit.z.toFixed(1) + ' x' + (hit.x - player.x).toFixed(1); crash(hit); return; }
    const rail = player.railContact();
    if (rail < 0 || (rail > 0 && features.rightRailAt(rP))) { state.crashCause = 'planke'; crashSide(rail); return; }
    if (features.hitsConstruction(rP, player.x, player.wid / 2 * 0.9, player.len / 2 * 0.95)) {
      state.crashCause = 'baustelle';
      crashSide(player.x > 0 ? 1 : -1);
      return;
    }
    const evHit = evDir.hits(rP, player.x, player.wid / 2 * 0.9, player.len / 2 * 0.95);
    if (evHit) { state.crashCause = evHit; crashSide(player.x > 0 ? 1 : -1); return; }
    const sh = shoulderEv.hits(rP, player.x, player.wid / 2 * 0.9, player.len / 2 * 0.95);
    if (sh) { state.crashCause = sh.kind === 'blitzer' ? 'blitzer' : sh.kind === 'kontrolle' ? 'polizeikontrolle' : 'pannenauto'; crashSide(player.x < sh.x ? 1 : -1); }
  }
}

// 120-Hz-Handys rechnen sonst doppelt so viel und werden heiß: nur jedes zweite Bild, gleichmäßig verteilt (bildtakt.js)
const takt = new Bildtakt();
// Automatische Bildqualität (nur bei Grafikdetails „Automatisch“): Stufen und Hysterese in bildqualitaet.js
const fixedQuality = location.search.includes('fix');
let dprGrund = pixelRatio, quali = null;
const spiegelAn = () => save.settings.reflect !== false && save.settings.gfx !== 'niedrig' && (!quali || STUFEN[quali.stufe].spiegel === 1);
quali = new Bildqualitaet((q) => {
  const r = spiegelAn();
  if (world.reflect !== r) { world.reflect = r; if (world.lastAtmo) world.setAtmosphere(world.lastAtmo); }
  if (world.shadowLevel !== q.schatten) world.setShadowLevel(q.schatten);
  land.setDichte(q.deko);
  const p = Math.max(Math.min(1, dprGrund), dprGrund * q.dpr);
  if (Math.abs(p - pixelRatio) > 0.01) { pixelRatio = p; renderer.setPixelRatio(p); resize(); }
}, () => Math.min(60, takt.hz));
/** Einstellungen anwenden: Bewegung, HUD-Seite, Kamera, Spiegelungen, Grafikdetails (sofort sichtbar) */
function applyPrefs(k) {
  const s = save.settings;
  stage.classList.toggle('rm', reducedMotion(save));
  stage.classList.toggle('hudl', s.hud === 'links');
  chase.stable = !!s.camStable;
  cockpit.wunsch = s.ansicht === 'cockpit';
  garage.calm = chase.calm = reducedMotion(save);                       // kein Wackeln, Pendeln, Neigen, Schwenken
  world.reflect = spiegelAn();
  if (world.lastAtmo) world.setAtmosphere(world.lastAtmo);
  if (k && k !== 'gfx') return;
  if (state.mode === 'idle') land.setQuality(lowGfx(save, ANDROID) ? 'low' : 'high');   // Deko neu nur im Startbildschirm
  else gfxPending = true;
  const cap = s.gfx === 'niedrig' ? 1 : s.gfx === 'hoch' ? (ANDROID ? 1.6 : 2) : (ANDROID ? 1.35 : 1.75);
  pixelRatio = dprGrund = Math.min(window.devicePixelRatio || 1, cap);
  renderer.setPixelRatio(pixelRatio); resize();
  const sh = s.gfx !== 'niedrig';
  if (renderer.shadowMap.enabled !== sh) {
    renderer.shadowMap.enabled = sh;
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => { m.needsUpdate = true; }); });
  }
  quali.start(s.gfx === 'auto' && !fixedQuality);
}
let gfxPending = false;
// Lichtlauf über den Lack im Hauptmenü (aus bei reduzierter Bewegung)
const sweep = new THREE.PointLight(0xfff4e8, 0, 6.5, 2);
scene.add(sweep);
let sweepT = 0;
function updateSweep(real) {
  const on = state.mode === 'idle' && !ui.screen && !reducedMotion(save);
  if (!on) { if (sweep.intensity) sweep.intensity = 0; return; }
  sweepT += real;
  const ph = (sweepT % 7) / 7;                                  // alle 7 s einmal von vorn nach hinten
  const f = Math.sin(Math.PI * Math.min(1, ph * 1.6)) ** 2;     // ein- und ausblenden, dann Pause
  sweep.position.set(player.x - 1.3, 2.3, -2.6 + Math.min(1, ph * 1.6) * 4.4);
  sweep.intensity = 9 * f;
}
// Admin-Modus „Leitstelle“
const admin = createAdmin(stage, {
  save, state, police, traffic, features, ui, renderer, customFor, weather,
  refreshNitro, startRun, toIdle, startChase, endChase: () => { endChase(); banner(t('run.police.off')); }, applyPlayerCar, renderNow: () => renderNow(),
  importSave: (d) => { importData(save, d); ausSpielstand(save); applyPlayerCar(); ui.refresh(); },      // der geladene Stand bringt seine Sprache mit
});

// ---------- Tutorial (tutorial.js): Willkommen, Fahrstunde im Klassik-Modus, Menü-Tour
/** Tutorial: nach einem Crash an derselben Stelle weiterfahren (heiles Auto, kein Verkehr, keine Polizei) */
function tutRespawn() {
  hud.crash.classList.remove('show');
  if (police.active) endChase();
  police.reset();
  kv.reset(); kv.nextT = Infinity;
  if (state.nitroT > 0) nitroEnd();
  player.reset();
  traffic.clear();
  fx.clear(); skid.clear(); overlay.clear();
  state.mode = 'run'; state.crashT = 0; state.result = null; state.slowT = 0;
  state.speed = kmh(140); bremseNeu();
  state.shieldT = 1.2;
  chase.snap(player.x);
  prevX = player.x; crossings = []; passTimes = [];
  pol.dots = 0; pol.dotT = 0; pol.shoulderT = SHOULDER_TIME; showDots();
  hud.shoulder.classList.remove('show');
}
// ---------- Rivalen (rivals.js / rivals-ui.js)
function rvDot() { const d = document.getElementById('rvdot'); if (d && rv) d.classList.toggle('on', hasReady(save)); }
function startRace(r, rev) {
  if (state.mode !== 'idle') toIdle();
  if (ui.screen) ui.close();
  const prevMode = ghostMode() ? 'geister' : 'klassisch';
  if (prevMode !== 'klassisch') setMode('klassisch');
  probeMerken();
  race = { r, rev, prevMode };
  applyPlayerCar(r.loaner);
  refreshNitro();
  startRun();
}
rv = createRivals({
  save, writeSave, scene, stage, state, player, traffic, score, police, kv, evDir, weather, sound, fx, chase, admin, schnell,
  stehend: () => shoulderEv.obstacles(state.scroll),
  startChase: () => startChase(), banner: (t) => banner(t), vib,
  slow: (s, t) => { rvSlow = { s, t }; },
  onRaceEnd(res) {
    const prev = race && race.prevMode;
    race = null;
    toIdle();
    if (prev && prev !== 'klassisch') setMode(prev);
    applyPlayerCar();
    refreshNitro();
    rvDot();
    rvUI.result(res);
  },
});
// Leihwagen-Modell vor dem Rennen laden (höchstens 6 s warten, wie beim Spielstart; danach Ersatzmodell)
const prepareLoaner = (r) => Promise.race([loadModel(carByKey(r.loaner).shape), new Promise((res) => setTimeout(res, 6000))]);
rvUI = createRivalsUI({ save, sound, startRace, prepare: prepareLoaner, onOpen: () => {}, onClose: () => rvDot() });
ui.registerExtMenu('rivals', { close: () => rvUI.close() });
setInterval(rvDot, 3000);
tut = createTutorial({
  state, save, writeSave, player, traffic, score, police, kv, features, shoulderEv, evDir, sound, admin, credits, ui,
  laneX, kmh, startRun, toIdle, respawn: tutRespawn, startChase, refreshNitro, vib,
  setMode, getMode: () => (ghostMode() ? 'geister' : 'klassisch'),
  showDaily: () => { if (state.mode === 'idle' && !ui.screen) ui.showDaily(); },
});

// 1v1 gegen Freunde
let duelVorher = null;           // Modus vor dem Match (1v1 wird klassisch gefahren)
const duelUI = createDuel({
  save, stage, scene, sound,
  startRound(seed) {
    if (state.trial) { probeMerken(); applyPlayerCar(); }                     // im 1v1 fährt das Auto, das der Gegner sieht
    if (ghostMode()) { duelVorher = 'geister'; setMode('klassisch'); }
    duel = { seed }; toIdle(); startRun();
  },
  endRound(title) { if (state.mode === 'run') endRun(title); },
  toIdle() { if (state.mode !== 'idle') toIdle(); },
  getRun: () => ({ mode: state.mode, runT: state.wertT, rueck: state.runT - state.wertT, d: state.distance, x: player.x, speed: state.speed, score: score.total }),
  frei: () => ui.frei(), oben: () => ui.ebene,
  /** Vorschau einer freigegebenen Fahrt: Strecke des Geistes wählen und das Zeitrennen mit ihm starten */
  startGhost(wahl, strecke) { if (state.mode !== 'idle') return; if (save.mode !== 'zeit') setMode('zeit'); if (save.world !== strecke) applyWorld(strecke); startTimeTrial(wahl); },
  onDuelEnd() { duel = null; startTempo(); setTimeout(() => { if (duelVorher && !duel && setMode(duelVorher)) duelVorher = null; probeZurueck(); }, 0); },
  onMatch(won) { const l0 = passLevelOf(passOf(save).xp).lvl; passAddRun(save, { km: 0, duels: 1, duelWins: won ? 1 : 0, duelLosses: won ? 0 : 1 }); writeSave(save); const l1 = passLevelOf(passOf(save).xp).lvl; if (l1 > l0) setTimeout(() => ui.passLevelUp(l1), 900); setTimeout(() => erfolgeJetzt(), 0); },
});

ui.registerExtMenu('duel', { close: () => duelUI.closeUi() });
const frameCost = { step: 0, render: 0 };
const timer = new THREE.Timer();
timer.connect(document);

let distShown = -1, pausenBild = 0;
// Sprachwechsel (nur außerhalb einer Fahrt möglich): einmal geschriebene Texte neu setzen, gemerkte verwerfen
beiWechsel(() => { komma = ''; distShown = -1; bannerQ.length = 0; zeigeVersion(); draftZusatz(); hud.dist.textContent = km(state.distance); hud.shoulderT.textContent = sek3(pol.shoulderT); });
const mainLoop = (now) => {
  if (now && !takt.tick(now)) return;
  timer.update();
  const raw = Math.max(timer.getDelta(), 0);
  const real = Math.min(raw, 0.1);
  // Hänger-Messung: lange Pause zwischen zwei Bildern während der Fahrt festhalten (Leitstelle > Messwerte)
  if (raw > 0.3 && state.mode === 'run') {
    const sp = { ms: Math.round(raw * 1000), rechnen: Math.round(frameCost.step), zeichnen: Math.round(frameCost.render), polizei: police.active, km: +(state.distance / 1000).toFixed(1), v: BUILD };
    try { const a = JSON.parse(localStorage.getItem('autobahn.spikes') || '[]'); a.unshift(sp); localStorage.setItem('autobahn.spikes', JSON.stringify(a.slice(0, 5))); } catch { /* egal */ }
  }

  admin.frame(real);
  // Musik: Spannung wächst mit der Strecke, Polizei und hohem Multiplikator
  const runMode = state.mode === 'run' && !ui.screen && state.paused !== 'menu' && state.paused !== 'heart' && state.paused !== 'offer';
  const tension = Math.min(1, 0.2 + 0.7 * Math.min(1, state.distance / 8000) + 0.15 * Math.max(0, Math.min(1, (state.speed * 3.6 - 150) / 200))
    + (score.mult >= 4 ? 0.08 : 0) + (police.active ? 0.25 : 0) + state.nitroK * 0.15);
  music.update(real, { mode: runMode ? 'run' : state.mode === 'crash' ? 'crash' : 'menu', intensity: runMode ? tension : 0, chase: police.active });
  // Unterbodenbeleuchtung deines Autos: Modus, Tageszeit, Nässe, Tempo (Echtzeit, unabhängig von der Bildrate)
  if (player.car) tickUnderglow(player.car, real, { night: weather.mood.night, wet: weather.rain, speed: state.speed });
  autobild.takt(real);
  // Lieferung läuft: eigene Garagenszene, Spiel steht
  if (delivery.active) { delivery.frame(real); return; }
  // Fotomodus: Spiel steht, Kamera frei
  if (admin.photo) {
    admin.photoCamera(chase.cam, player);
    renderer.render(scene, chase.cam);
    return;
  }
  bremseLesen(real);
  // Vollbild-Menü offen: Spiel pausiert; in der Garage läuft nur die 3D-Vorschau
  if (ui.screen) {
    if (ui.screen === 'garage' || ui.screen === 'tuning' || ui.screen === 'showroom') {
      garage.update(real);
      renderer.render(garage.scene, garage.cam);
    }
    return;
  }

  // Crash mit Werbeangebot: erst die Animation bis zu der Stelle, an der sonst die Ergebnis-Karte kommt
  if (cont && !state.paused && state.crashT > CRASH.cardAfter) contShow();
  // Pause: alles steht, nur das Bild wird gezeichnet; nach „Weiterfahren“ läuft erst der Countdown
  hud.pauseBtn.classList.toggle('show', state.mode === 'run' && !state.paused && !ui.screen);
  hud.camBtn.classList.toggle('show', state.mode === 'run' && !state.paused && !ui.screen && cockpit.gibtEs); hud.camBtn.classList.toggle('laedt', cockpit.laedt);
  if (state.paused) {
    if (state.paused === 'count') updateCountdown();
    else if (state.paused === 'menu' && (pausenBild = (pausenBild + 1) % 6)) return;      // steht ohnehin: spart Strom und Wärme
    if (cockpit.an) cockpit.update(0, speedFrac());      // Fenstergröße kann sich in der Pause ändern
    cockpit.zeichne();
    return;
  }

  if (tut) tut.update(real);
  let scale = 1;
  if (state.mode === 'crash') {
    state.crashT += real;
    scale = state.crashT < CRASH.slowmoTime ? CRASH.slowmo : 1;
    if (state.result && !state.result.shown && state.crashT > CRASH.cardAfter && !duel) showResult();
  } else if (state.slowT > 0) {
    state.slowT -= real;
    scale = CRASH.haarscharfSlowmo;
  }
  if (rvSlow.t > 0) { rvSlow.t -= real; scale = Math.min(scale, rvSlow.s); }
  // Kontrollverlust: Tippen und Anzeige in Echtzeit, Welt in Zeitlupe (weich übergeblendet)
  kv.realUpdate(real);
  scale = Math.min(scale, kv.scale);
  let dt = real * scale * admin.timeScale;
  // kleine Teilschritte, damit bei hohem Tempo nichts durchrutscht
  const tStep = performance.now();
  while (dt > 0) {
    const h = Math.min(dt, 1 / 90);
    step(h);
    dt -= h;
    if (state.paused) break;          // z. B. „Weiterfahren?“ nach einem Crash: ab sofort steht alles
  }
  score.zeige();
  frameCost.step = performance.now() - tStep;

  const frac = speedFrac();
  if (state.mode === 'crash') chase.updateCrash(real, player, state.crashT);
  else { chase.tunnelK = weather.tunnel; chase.zugZiel = player.nicken ? player.laengs : 0; chase.update(real, player.x, frac); cockpit.gesperrt = !!rv && !!rv.camera(real); }
  cockpit.update(real, frac);
  updateSweep(real);
  if (unlockUI.active && state.mode !== 'idle') unlockUI.hide();   // Freischaltung nie über einer Fahrt
  if (unlockWant > 0 && (unlockWant -= real) <= 0) {   // Freischaltungen nur einmal direkt nach einer Fahrt, nie über einem Menü
    unlockWant = 0;
    unlockUI.show();   // nur anstellen: gezeigt wird über die Warteschlange im Hauptmenü
  }
  if (gfxPending && state.mode === 'idle') { gfxPending = false; land.setQuality(lowGfx(save, ANDROID) ? 'low' : 'high'); }
  if (state.mode === 'run') placePopups();
  world.update(state.scroll, chase.cam, chase.x);
  weather.shade = land.shade;
  weather.update(real * admin.timeScale, state.distance, state.mode !== 'idle', player, state.speed);
  weather.follow(chase.cam);
  features.updateRoadside(state.scroll); land.update(state.scroll, chase.cam, real);
  quali.bild(raw);

  const strecke = Math.round(state.distance / 100);
  if (strecke !== distShown) { distShown = strecke; hud.dist.textContent = km(state.distance); }      // nur wenn sich die Anzeige ändert
  paintDraft();
  if (state.timeTrial && ttHud) ttHud.update(state.timeTrial, state.distance);
  ttGates.update(state.scroll, state.timeTrial);
  if (state.mode !== 'idle') tacho.update(state.speed * 3.6, state.nitroT > 0, real);
  if (state.nitroT > 0) hud.nitroRing.setAttribute('stroke-dashoffset', (1000 * (1 - state.nitroT / state.nitroCfg.time)).toFixed(0));
  if (pol.bannerT > 0) { pol.bannerT -= real; if (pol.bannerT <= 0) hud.banner.classList.remove('show'); }
  else if (bannerQ.length) { if (state.mode !== 'run') bannerQ.length = 0; else if (!grosseMeldung()) banner(...bannerQ.shift()); }
  overlay.update(real, frac, state.mode === 'run' && (!cockpit.voll || state.nitroT > 0));       // Tempostreifen lägen sonst über dem Armaturenbrett
  // Ton darf nie das Zeichnen verhindern
  try { updateSound(real, frac); } catch (e) { window.__soundErr = String(e && e.message || e); }
  // Hinter dem Ladebildschirm wartet das Zeichnen, bis dein Auto da ist (bei langsamem Netz höchstens 4 s) und die Shader fertig sind.
  // Hier steht alles so, wie es das erste Bild braucht (Licht, Umgebung, Schatten). Eine Fahrt wird immer gezeichnet.
  if (shaderStand !== 2 && state.mode === 'idle') {
    if (!shaderStand && (autoDa || performance.now() - startAb > 4000)) shaderVorab();
    if (shaderStand !== 2) return;
  }
  const tRender = performance.now();
  cockpit.zeichne();
  frameCost.render = performance.now() - tRender;
};
renderer.setAnimationLoop(mainLoop);
window.__resume = () => renderer.setAnimationLoop(mainLoop);

// Effekte und Töne zu den Punkte-Aktionen
const COMBO_STEP = [1, 1, 1.189, 1.335, 1.498, 2];      // x1..x5: Grundton, kleine Terz, Quarte, Quinte, Oktave
let lastMult = 1;
score.onAction = (key, pts, m) => {
  if (tut?.active) tut.onAction(key);
  else if (rv && !duel) rv.onAction(key, m);
  if (score.mult > state.maxMult) state.maxMult = score.mult;
  if (key === 'haarscharf') {
    // Zeitlupe bei jedem Haarscharf wieder (wie früher); der Blitz bleibt sanft und kommt höchstens alle 1,5 s,
    // damit es bei vielen knappen Manövern hintereinander nicht flackert
    state.slowT = CRASH.haarscharfTime;
    if (state.time - (state.lastFlash ?? -99) > 1.5) {
      state.lastFlash = state.time;
      overlay.doFlash(0.18);
    }
    sound.play('horn', { gain: 0.8, delay: 0.08 });
    vib(25);
  }
  if (key === 'doppel' || key === 'slalom') {
    // nur Reifenspuren und Quietschen: Qualm hinter dem Auto stünde direkt vor der Kamera
    skid.start(0.65);
    sound.play('squeal', { gain: 0.7 });
    drive.tyreSmoke();
  }
  if (key === 'ausfahrt') sound.play('exit', { gain: 0.8 });
  const mult = score.mult;
  if (!ACTION_FLAT.has(key)) sound.play('combo', { rate: COMBO_STEP[Math.min(5, mult)], gain: 0.55, gap: 0.05 });
  if (mult > lastMult && mult >= 2) vib(15);
  lastMult = mult;
};
const ACTION_FLAT = new Set(['ausfahrt', 'rausch', 'meister', 'kontrolle']);

// Motor, Fahrtwind, Martinshorn, Blinker
let blinkOn = false, sirenPrev = 0;
let engHi = -99, engPopT = -99;
function updateSound(real, frac) {
  sound.useEngine((state.car && state.car.key) || save.cars.selected);      // auch Leihwagen und Probefahrt klingen nach sich selbst
  if (sound.setInnen) sound.setInnen(menuOpen ? 0 : cockpit.k);      // im Innenraum: Außenwelt gedämpft, Motor näher
  if (menuOpen) return;                        // in Menüs (Garage, Pass, Showroom …) keine Motor-/Fahrgeräusche
  const run = state.mode === 'run', crashMode = state.mode === 'crash';
  const fade = crashMode ? Math.max(0, 1 - state.crashT * 1.5) : 1;
  const ks = kv.scale;                         // Zeitlupe beim Kontrollverlust: Motor tiefer, Umgebung leiser
  // Auspuffsound des eigenen Autos (Leihwagen: Serie)
  const cu = save.custom && save.custom[save.cars.selected], loaned = !!state.timeTrial || !!state.trial || !!(race && race.r.loaner);
  const motor = !loaned && cu && cu.esound && cu.esound !== 'serie' ? tuneOf(save, save.cars.selected).motor.on || 0 : 0;
  const emode = motor >= 1 && cu.esound === 'sport' ? 'sport' : motor >= 3 && cu.esound === 'race' ? 'race' : 'serie';
  sound.setAuspuff(emode);
  // Drehzahl, Gang und Last leitet antrieb.js aus dem Tempo ab; an der Fahrphysik ändert das nichts
  sound.fahre(real, {
    v: state.speed, t100: state.car && state.car.t100, vmax: state.vmax || 250, nitro: run && state.nitroT > 0 && !bonus.superActive, sup: run && bonus.superActive,
    lenk: Math.abs(player.vx || 0) / 6, bremse: run && state.bremsW > 0, modus: run ? (kv.driving ? 'crash' : 'fahrt') : crashMode ? 'crash' : 'rollen',
  }, { an: (run ? 1 : 0.7) * fade * (0.75 + 0.25 * ks), wind: (crashMode ? Math.max(0, 1 - state.crashT) : 1) * (0.45 + 0.55 * ks), zeitlupe: 0.8 + 0.2 * ks });
  // Fehlzündung bei deutlichem Lastwechsel (Race + freigeschaltete Fehlzündungen), nie doppelt mit dem Nitro-Ende
  const last = sound.motor ? sound.motor.antrieb.gas : 0;
  if (last > 0.55) engHi = state.time;
  if (run && emode === 'race' && cu && cu.exhaust === 'exhaust_backfire' && last < 0.15 && state.time - engHi < 0.7 && state.time - engPopT > 4 && state.nitroT <= 0) {
    engPopT = state.time; drive.liftPop();
  }
  if (!sound.ready) return;
  sound.loop('rain').set(1, weather.rain * (1 - weather.tunnel * 0.85) * 0.55 * (0.5 + 0.5 * ks));
  // Martinshorn: lauter, je näher, Tonhöhe nach Annäherung (Doppler)
  if (police.active && run) {
    const d = police.nearest(player);
    if (Number.isFinite(d)) {
      const closing = sirenPrev > 0 ? (sirenPrev - d) / Math.max(real, 1e-3) : 0;
      sirenPrev = d;
      const rate = 1 + Math.max(-0.07, Math.min(0.07, closing * 0.012));
      sound.loop('siren').set(rate, 0.25 + 0.55 * Math.max(0, Math.min(1, 1 - d / 90)));
    } else {
      // alle Streifenwagen gecrasht, Verstärkung unterwegs: kein Abstand (unendlich) – früher ergab das
      // eine ungültige Tonhöhe, der Ton warf einen Fehler und das Bild wurde nicht mehr gezeichnet
      sound.loop('siren').set(1, 0.12);
      sirenPrev = 0;
    }
  } else {
    sound.loop('siren').set(1.12, run ? evDir.siren * 0.7 : 0);     // Rettungsgasse: Martinshorn des RTW
    sirenPrev = 0;
  }
  // Blinker-Klicken im Takt der Lampe
  const on = player.blinkHold > 0 && (player.blinkT % 0.66) < 0.36;
  if (on !== blinkOn && player.blinkHold > 0) sound.play(on ? 'blink_on' : 'blink_off', { gain: 0.45, gap: 0.1 });
  blinkOn = on;
}

// Home-Bildschirm-App: offline startbar
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Münzen auf dem Server (coins.js): Abgleich beim Start, nach Änderungen und jede Minute – nie mitten in einer Fahrt
startCoins({
  save, writeSave,
  blocked: () => state.mode === 'run' || credits.total > (credits.booked || 0),
  onChange: () => { try { ui.refresh(); } catch { /* Anzeige folgt beim nächsten Öffnen */ } },
  // Kauf mit falschem Preis abgelehnt: Artikel zurückgeben, Münzen sind wieder da
  onReject: (ops, grund) => { if (ops.filter((o) => nimmZurueck(save, o.ref)).length) { writeSave(save); const zeig = () => { if (state.mode !== 'idle') { setTimeout(zeig, 1000); return; } try { ui.kaufZurueck(grund); } catch { /* nur Hinweis */ } }; zeig(); } },      // nie über einer Fahrt
});

toIdle();
applyPrefs();
if (!reducedMotion(save)) chase.intro(1.8);
if (window.__load) window.__load(90);
syncPass(save).then(() => ui.refreshPass && ui.refreshPass()).catch(() => {});
if (achvBekannt) erfolgeJetzt(achvStart);
window.__booted = true;
// NPC-Karosserien: der Ladebildschirm wartet kurz auf sie, damit schon der erste Verkehr stimmt. Dauert es länger, fahren
// die Code-Modelle; ausgetauscht wird dann nur, was gerade nicht zu sehen ist (oder im Menü), nie ein Auto in Sicht.
Promise.all([shaderBereit, Promise.race([npcReady, new Promise((r) => setTimeout(r, 1500))])]).then(() => {
  npcNachruesten();
  requestAnimationFrame(() => requestAnimationFrame(() => { if (window.__load) window.__load(100); $('#loader').classList.add('hide'); }));
});
npcReady.then(() => { npcNachruesten(); npcVorwaermen(); });

// für Tests und Fehlersuche
function renderNow() {
  if (state.mode === 'crash') {
    chase.updateCrash(1 / 60, player, state.crashT);
    hud.dist.textContent = km(state.distance);
    world.update(state.scroll, chase.cam, chase.x);
    cockpit.update(1 / 60, 0);
    features.updateRoadside(state.scroll); land.update(state.scroll, chase.cam);
    cockpit.zeichne();
    return;
  }
  chase.snap(player.x);
  hud.dist.textContent = km(state.distance);
  const frac = speedFrac();
  chase.update(1 / 60, player.x, frac); cockpit.update(1 / 60, frac);
  world.update(state.scroll, chase.cam, chase.x);
  features.updateRoadside(state.scroll); land.update(state.scroll, chase.cam);
  cockpit.zeichne();
}
ui.verbinde({ state, tut, pauseRun, autobild });
// Nur am eigenen Rechner (Tests, Fehlersuche). Im ausgelieferten Spiel führt kein Weg von der Konsole zu Spielstand, Unverwundbarkeit oder Rundenende.
if (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) && location.port) Object.assign(window, { renderer, scene, game: { land, draft, schnell, tut, autobild, setWorld: (id) => (state.mode === 'idle' ? applyWorld(id) : null), get world() { return save.world || 'autobahn'; }, get rv() { return rv; }, get rvUI() { return rvUI; }, startRace: (r, rev) => startRace(r, rev), get race() { return race; }, events: evDir, setDuel: (d) => { duel = d; }, setMode, get mode() { return ghostMode() ? 'geister' : 'klassisch'; }, state, player, traffic, chase, cockpit, features, score, police, pol, ui, save, garage, weather, admin, music, overlay, skid, sound, toIdle, startRun, startChase, showResult, step, renderNow, fireNitro, tacho, applyPlayerCar, fx, damageCar, credits, endRun, shoulder: shoulderEv, bonus, crashSide: (sd) => crashSide(sd), get heartPending() { return heartPending; }, pauseRun, resumeRun, kv, kvForce: () => kv.force(), customFor, get duelUI() { return duelUI; } } });
