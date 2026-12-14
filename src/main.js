// Autobahn – Hauptschleife: Welt, Auto, Verkehr, Ausfahrten, Baustellen, Punkte.
import * as THREE from 'three';
import { SPEED, CRASH, STEER, ROAD, kmh } from './config.js?v=20261214170752';
import { createWorld, laneX } from './world.js?v=20261214170752';
import { Player } from './player.js?v=20261214170752';
import { Traffic } from './traffic.js?v=20261214170752';
import { ChaseCamera } from './camera.js?v=20261214170752';
import { createInput } from './input.js?v=20261214170752';
import { Features } from './features.js?v=20261214170752';
import { Score } from './scoring.js?v=20261214170752';
import { loadSignFont, setSignAniso } from './signs.js?v=20261214170752';

const canvas = document.querySelector('#c');
const stage = document.querySelector('#stage');
const $ = (s) => document.querySelector(s);
const hud = {
  top: $('#hud'), dist: $('#dist'), hint: $('#hint'), best: $('#best'), title: $('#title'),
  crash: $('#crash'), crashScore: $('#crashScore'),
};
loadSignFont();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// scharf auf dem Handy: bis zu 2-fache Auflösung, wird bei Ruckeln automatisch etwas gesenkt
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const world = createWorld(scene, renderer);
setSignAniso(world.assets.aniso);
const features = new Features(scene, world.assets);
const player = new Player(scene);
const traffic = new Traffic(scene);
const chase = new ChaseCamera();
const score = new Score({ score: $('#score'), mult: $('#mult'), bar: $('#combobar'), popups: $('#popups') });

function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h, false);
  chase.resize(w / h);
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
  best: Number(localStorage.getItem('autobahn.bestScore') || 0),
};

// Spurwechsel erkennen: Überfahren einer Leitlinie bzw. der Randlinie zum Standstreifen
const BOUNDS = [-ROAD.laneWidth / 2, ROAD.laneWidth / 2, ROAD.laneWidth * 1.5];
let prevX = 0;
let crossings = [];
let passTimes = [];
const elephantsDone = new Set();

function toIdle() {
  state.mode = 'idle';
  dragSum = 0;
  state.speed = kmh(SPEED.idleKmh);
  state.distance = 0;
  player.reset();
  traffic.reset(player.lane);
  features.stopRun();
  chase.snap(player.x);
  prevX = player.x;
  hud.hint.classList.add('show');
  hud.title.classList.add('show');
  hud.top.classList.remove('show');
  hud.crash.classList.remove('show');
  showBest();
}

function showBest() {
  hud.best.textContent = state.best > 0 ? `Rekord ${score.format(state.best)} Punkte` : '';
}

function startRun() {
  state.mode = 'run';
  state.distance = 0;
  score.reset();
  features.startRun(state.scroll);
  crossings = []; passTimes = []; elephantsDone.clear();
  prevX = player.x;
  hud.hint.classList.remove('show');
  hud.title.classList.remove('show');
  hud.top.classList.add('show');
}

features.on('exit', () => {
  if (state.mode !== 'run') return;
  const rausch = score.mult >= 3;
  score.action('ausfahrt');
  if (rausch) score.action('rausch');
});
features.on('zone', () => { if (state.mode === 'run') score.action('baustelle'); });
features.on('closure', (z) => traffic.purgeLane(z.lane, z.r0 - state.scroll, state.speed));

let keys = { left: false, right: false };
let dragSum = 0;
createInput(stage, {
  onDrag(dxPx, widthPx) {
    if (state.mode === 'crash') return;
    if (state.mode === 'idle') {
      dragSum += Math.abs(dxPx);
      if (dragSum < 10) return;          // kleine Zuckungen starten noch nicht
      startRun();
    }
    player.drag((dxPx / widthPx) * STEER.metersPerScreen);
  },
  onKeys(k) { keys = k; },
});

const fmtKm = (m) => (m / 1000).toFixed(1).replace('.', ',');

function endRun() {
  state.mode = 'crash';
  state.crashT = 0;
  chase.shake(1);
  hud.crashScore.textContent = `${score.format()} Punkte · ${fmtKm(state.distance)} km`;
  hud.crash.classList.add('show');
  if (score.total > state.best) {
    state.best = score.total;
    localStorage.setItem('autobahn.bestScore', String(Math.round(state.best)));
  }
  if (navigator.vibrate) navigator.vibrate(120);
}

function crash(hit) {
  const fromLeft = hit.x < player.x;
  player.crash(fromLeft);
  traffic.knock(hit, !fromLeft);
  endRun();
}

function crashSide(side) {
  player.crash(side < 0);
  player.vx = -side * 4;
  endRun();
}

function laneOf(x) {
  if (x > BOUNDS[2]) return -1;   // Standstreifen
  return Math.max(0, Math.min(ROAD.lanes - 1, Math.round(x / ROAD.laneWidth + (ROAD.lanes - 1) / 2)));
}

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
    if (ev.type === 'luecke') score.action('luecke');
    else if (ev.type === 'windschatten') score.action('windschatten');
    else if (ev.type === 'pass') {
      if (ev.minGap < 0.25) score.action('haarscharf');
      else if (ev.minGap < 0.9) score.action('knapp');
      if (ev.right && ev.minGap < 2.3 && ev.e.x < laneX(ROAD.lanes - 1) + 1) score.action('rechts');
      if (ev.elephant && !elephantsDone.has(ev.elephant)) {
        elephantsDone.add(ev.elephant);
        score.action('elefant');
      }
      passTimes.push(state.time);
      passTimes = passTimes.filter((t) => state.time - t < 3);
      if (passTimes.length >= 5) {
        score.action('kolonne');
        passTimes = [];
      }
    }
  }
}

function step(dt) {
  state.time += dt;
  const progress = Math.min(1, state.distance / SPEED.rampDistance);
  if (state.mode === 'run') {
    const target = kmh(SPEED.startKmh + (SPEED.maxKmh - SPEED.startKmh) * progress);
    state.speed = Math.min(target, state.speed + SPEED.accel * dt);
    state.distance += state.speed * dt;
    score.distance(state.speed * dt);
  } else if (state.mode === 'idle') {
    const target = kmh(SPEED.idleKmh);
    state.speed += (target - state.speed) * (1 - Math.exp(-2 * dt));
  } else {
    state.speed = Math.max(0, state.speed - 22 * dt);
  }
  state.scroll += state.speed * dt;
  const rP = state.scroll;

  const kd = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  if (kd !== 0 && state.mode !== 'crash') {
    if (state.mode === 'idle') startRun();
    player.drag(kd * STEER.keySpeed * dt);
  }
  player.update(dt, state.speed);
  features.update(dt, rP, state.time);

  const run = state.mode === 'run';
  const d = state.distance;
  const events = traffic.update(dt, {
    playerSpeed: state.speed, progress, spawning: run, closed: features.closedLanes(),
    allowTruck: run && d > 1000, allowChanger: run && d > 2000, allowElephant: run && d > 4000,
    features, rP, player, scoring: run,
  });

  if (run) {
    handleEvents(events);
    detectLaneChanges();
    score.update(dt);
    if (state.god) return;
    const hit = traffic.collide(player);
    if (hit) { crash(hit); return; }
    const rail = player.railContact();
    if (rail < 0 || (rail > 0 && features.rightRailAt(rP))) { crashSide(rail); return; }
    if (features.hitsConstruction(rP, player.x, player.wid / 2 * 0.9, player.len / 2 * 0.95)) {
      crashSide(player.x > 0 ? 1 : -1);
    }
  }
}

// Auflösung anpassen, falls das Handy nicht hinterherkommt
let qT = 0, qFrames = 0, qChecks = 0, qWarm = 0;
const fixedQuality = location.search.includes('fix');
function adaptQuality(real) {
  if (qChecks >= 3 || fixedQuality) return;
  if (qWarm < 1.5) { qWarm += real; return; }
  qT += real; qFrames++;
  if (qT < 2.5) return;
  const fps = qFrames / qT;
  qT = 0; qFrames = 0; qChecks++;
  if (fps < 48 && pixelRatio > 1.25) {
    pixelRatio = Math.max(1.25, pixelRatio - 0.35);
    renderer.setPixelRatio(pixelRatio);
    resize();
  }
}

const timer = new THREE.Timer();
timer.connect(document);

renderer.setAnimationLoop(() => {
  timer.update();
  const real = Math.min(Math.max(timer.getDelta(), 0), 0.1);

  let scale = 1;
  if (state.mode === 'crash') {
    state.crashT += real;
    scale = state.crashT < CRASH.slowmoTime ? CRASH.slowmo : 1;
    if (state.crashT > CRASH.resetAfter) toIdle();
  }
  let dt = real * scale;
  // kleine Teilschritte, damit bei hohem Tempo nichts durchrutscht
  while (dt > 0) {
    const h = Math.min(dt, 1 / 90);
    step(h);
    dt -= h;
  }

  const frac = Math.max(0, Math.min(1, (state.speed * 3.6 - SPEED.startKmh) / (SPEED.maxKmh - SPEED.startKmh)));
  chase.update(real, player.x, frac);
  world.update(state.scroll, chase.cam, chase.x);
  features.updateRoadside(state.scroll);
  adaptQuality(real);

  hud.dist.textContent = `${fmtKm(state.distance)} km`;
  renderer.render(scene, chase.cam);
});

toIdle();
requestAnimationFrame(() => requestAnimationFrame(() => $('#loader').classList.add('hide')));

// für Tests und Fehlersuche
function renderNow() {
  chase.snap(player.x);
  hud.dist.textContent = `${fmtKm(state.distance)} km`;
  const frac = Math.max(0, Math.min(1, (state.speed * 3.6 - SPEED.startKmh) / (SPEED.maxKmh - SPEED.startKmh)));
  chase.update(1 / 60, player.x, frac);
  world.update(state.scroll, chase.cam, chase.x);
  features.updateRoadside(state.scroll);
  renderer.render(scene, chase.cam);
}
Object.assign(window, { renderer, scene, game: { state, player, traffic, chase, features, score, toIdle, startRun, step, renderNow } });
