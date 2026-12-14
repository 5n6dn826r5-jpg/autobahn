// Autobahn – Etappe 1: Fahrbahn, Verfolgerkamera, Golf, Wischen, Verkehr, Crash.
import * as THREE from 'three';
import { SPEED, CRASH, kmh } from './config.js';
import { createWorld } from './world.js';
import { Player } from './player.js';
import { Traffic } from './traffic.js';
import { ChaseCamera } from './camera.js';
import { createInput } from './input.js';

const canvas = document.querySelector('#c');
const stage = document.querySelector('#stage');
const hud = {
  dist: document.querySelector('#dist'),
  speed: document.querySelector('#speed'),
  hint: document.querySelector('#hint'),
  best: document.querySelector('#best'),
  title: document.querySelector('#title'),
  top: document.querySelector('#hud'),
  crash: document.querySelector('#crash'),
};

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

const scene = new THREE.Scene();
const world = createWorld(scene);
const player = new Player(scene);
const traffic = new Traffic(scene);
const chase = new ChaseCamera();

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
  scroll: 0,             // Meter insgesamt (für die Welt)
  crashT: 0,
  best: Number(localStorage.getItem('autobahn.bestDistance') || 0),
};

function toIdle() {
  state.mode = 'idle';
  state.speed = kmh(SPEED.idleKmh);
  state.distance = 0;
  player.reset();
  traffic.reset(player.lane);
  chase.snap(player.x);
  hud.hint.classList.add('show');
  hud.title.classList.add('show');
  hud.top.classList.remove('show');
  hud.crash.classList.remove('show');
  showBest();
}

function showBest() {
  hud.best.textContent = state.best > 0 ? `Rekord ${fmtKm(state.best)} km` : '';
}

function startRun() {
  state.mode = 'run';
  state.distance = 0;
  hud.hint.classList.remove('show');
  hud.title.classList.remove('show');
  hud.top.classList.add('show');
}

createInput(stage, (dir) => {
  if (state.mode === 'crash') return;
  if (state.mode === 'idle') startRun();
  player.steer(dir);
});

const fmtKm = (m) => (m / 1000).toFixed(1).replace('.', ',');

function crash(hit) {
  state.mode = 'crash';
  state.crashT = 0;
  const fromLeft = hit.x < player.x;
  player.crash(fromLeft);
  traffic.knock(hit, !fromLeft);
  chase.shake(1);
  hud.crash.classList.add('show');
  if (state.distance > state.best) {
    state.best = state.distance;
    localStorage.setItem('autobahn.bestDistance', String(Math.round(state.best)));
  }
  if (navigator.vibrate) navigator.vibrate(120);
}

function step(dt) {
  const progress = Math.min(1, state.distance / SPEED.rampDistance);
  if (state.mode === 'run') {
    const target = kmh(SPEED.startKmh + (SPEED.maxKmh - SPEED.startKmh) * progress);
    state.speed = Math.min(target, state.speed + SPEED.accel * dt);
    state.distance += state.speed * dt;
  } else if (state.mode === 'idle') {
    const target = kmh(SPEED.idleKmh);
    state.speed += (target - state.speed) * (1 - Math.exp(-2 * dt));
  } else {
    state.speed = Math.max(0, state.speed - 22 * dt);
  }
  state.scroll += state.speed * dt;

  player.update(dt, state.speed);
  traffic.update(dt, state.speed, progress, state.mode === 'run');

  if (state.mode === 'run') {
    const hit = traffic.collide(player);
    if (hit) crash(hit);
  }
}

const timer = new THREE.Timer();
timer.connect(document);

renderer.setAnimationLoop(() => {
  timer.update();
  let real = Math.min(Math.max(timer.getDelta(), 0), 0.1);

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

  world.update(state.scroll);
  const frac = Math.max(0, Math.min(1, (state.speed * 3.6 - SPEED.startKmh) / (SPEED.maxKmh - SPEED.startKmh)));
  chase.update(real, player.x, frac);

  hud.dist.textContent = `${fmtKm(state.distance)} km`;
  hud.speed.textContent = `${Math.round(state.speed * 3.6)} km/h`;

  renderer.render(scene, chase.cam);
});

toIdle();

// für Tests und Fehlersuche
Object.assign(window, { renderer, scene, game: { state, player, traffic, chase, toIdle } });
