// HIGHWAY OVERDOSE – Fahr-Effekte aus dem Battle Pass: farbiger Reifenqualm, Burnout beim Start, Auspuff-Flammen und Fehlzündungen.
// Auswahl je Auto im Tuning (Optik → Extras), gespeichert in custom[<auto>].smoke / .exhaust / .burnout.
import * as THREE from 'three';
import { t } from './i18n.js?v=20261230044944';

export const SMOKES = {
  std: { get name() { return t('run.smoke.off'); }, rgb: null },
  smoke_white: { get name() { return t('run.smoke.white'); }, rgb: [0.94, 0.95, 0.98] },
  smoke_lila: { get name() { return t('run.smoke.purple'); }, rgb: [0.68, 0.34, 1.0] },
  smoke_red: { get name() { return t('run.smoke.red'); }, rgb: [1.0, 0.22, 0.26] },
};
export const EXHAUSTS = {
  std: { get name() { return t('tuning.stock'); } },
  exhaust_flame: { get name() { return t('run.exhaust.flames'); } },
  exhaust_backfire: { get name() { return t('run.exhaust.backfire'); } },
};
/** Reifenqualm-Farbe des gewählten Autos oder null (kein farbiger Qualm) */
export const smokeRgb = (c) => (c && SMOKES[c.smoke] ? SMOKES[c.smoke].rgb : null);

const v = new THREE.Vector3();
/**
 * h: { fx, sound, player, state, custom() -> custom des gefahrenen Autos, owned(key) -> im Pass abgeholt }
 */
export function createDriveFx(h) {
  const { fx, sound, player, state } = h;
  const jobs = [];          // laufende Effekte { t, dur, tick(dt, k) }
  const cur = () => h.custom() || {};

  /** Qualm an den Hinterrädern (lokale Fahrzeug-Koordinaten → Welt) */
  function wheelPuff(rgb, amt = 1) {
    const car = player.car;
    if (!car) return;
    const lz = car.len / 2 - 0.8;
    for (const lx of [-0.8, 0.8]) {
      car.group.localToWorld(v.set(lx * (car.wid / 2) / 0.95, 0.22, lz));
      fx.puff({
        x: v.x + (Math.random() - 0.5) * 0.3, y: v.y, z: v.z + (Math.random() - 0.5) * 0.3,
        vx: lx * (0.6 + Math.random() * 0.8), vy: 0.35 + Math.random() * 0.5, vRoad: state.speed * 0.78,
        life: 0.9 + Math.random() * 0.5, s0: 0.45, grow: 2.2 * amt, a0: 0.4 * amt, c0: 0.9, c1: 0.95, drag: 0.7,
        size: 0.5, alpha: 0, r: rgb[0], g: rgb[1], b: rgb[2], rgb,
      });
    }
  }

  /** kurzer farbiger Reifenqualm (Doppel/Slalom), nur mit gewähltem Pass-Qualm */
  function tyreSmoke(dur = 0.45) {
    const rgb = smokeRgb(cur());
    if (!rgb) return;
    let acc = 0;
    jobs.push({ t: 0, dur, tick(dt) { acc += dt * 16; while (acc > 1) { acc -= 1; wheelPuff(rgb, 0.9); } } });
  }

  /** Startanimation „Burnout“: Räder drehen durch, Qualm (Pass-Farbe oder hellgrau), leichtes Zittern */
  function burnout() {
    const c = cur();
    if (!h.owned('start_burnout') || c.burnout === false) return false;
    const rgb = smokeRgb(c) || [0.86, 0.87, 0.9];
    sound.play('burnout', { gain: 0.7 });
    let acc = 0;
    jobs.push({ t: 0, dur: 1.1, tick(dt, k) {
      acc += dt * 26 * (1 - k * 0.6);
      while (acc > 1) { acc -= 1; wheelPuff(rgb, 1.25); }
      const car = player.car;
      if (car) car.body.rotation.z = Math.sin(performance.now() / 22) * 0.012 * (1 - k);
    }, end() { if (player.car) player.car.body.rotation.z = 0; } });
    return true;
  }

  /** Flammen-Stoß aus den Endrohren (Welt-Koordinaten über car.body) */
  function pipeFlames(n, big) {
    const car = player.car;
    if (!car || !car.pipes) return;
    car.body.updateMatrixWorld(true);
    for (const p of car.pipes) {
      car.body.localToWorld(v.set(p.x, p.y, p.z));
      for (let i = 0; i < n; i++) {
        fx.flame({ x: v.x + (Math.random() - 0.5) * 0.05, y: v.y + (Math.random() - 0.5) * 0.04, z: v.z + 0.05 + i * 0.06,
          vx: (Math.random() - 0.5) * 0.3, vy: 0.2 + Math.random() * 0.4, vRoad: state.speed - (5 + Math.random() * 4),
          life: (big ? 0.22 : 0.15) + Math.random() * 0.1, s0: (big ? 0.42 : 0.3) + Math.random() * 0.15, size: 0.4, alpha: 0, r: 1, g: 0.7, b: 0.2 });
      }
    }
  }
  function sparks(n) {
    const car = player.car;
    if (!car || !car.pipes) return;
    for (const p of car.pipes) {
      car.body.localToWorld(v.set(p.x, p.y, p.z));
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        fx.sparks.add({ x: v.x, y: v.y, z: v.z + 0.05, vx: Math.cos(a) * 1.5, vy: 0.8 + Math.random() * 2, vz: 2 + Math.random() * 3, vRoad: state.speed,
          life: 0.18 + Math.random() * 0.2, age: 0, size: 0.05 + Math.random() * 0.04, r: 1, g: 0.6 + Math.random() * 0.3, b: 0.2, alpha: 1, kind: 'spark' });
      }
    }
  }

  /** Nitro gezündet: Flammen-Stoß (Flammen und Fehlzündungen) */
  function exhaustStart() {
    const e = cur().exhaust;
    if (e === 'exhaust_flame' || e === 'exhaust_backfire') pipeFlames(5, true);
  }
  /** Nitro vorbei: Flammen bzw. 3 Fehlzündungen mit Knall und Funken */
  function exhaustEnd() {
    const e = cur().exhaust;
    if (e === 'exhaust_flame') pipeFlames(4, false);
    else if (e === 'exhaust_backfire') {
      lastPop = performance.now() / 1000 + 0.5;
      [0, 0.17, 0.41].forEach((d, i) => setTimeout(() => {
        if (state.mode !== 'run') return;
        pipeFlames(3, true); sparks(6);
        sound.play('backfire', { gain: 0.85, rate: 0.95 + Math.random() * 0.1 });
      }, d * 1000 + (i ? Math.random() * 40 : 0)));
    }
  }

  /** einzelne Fehlzündung beim Gaswegnehmen (Race-Auspuffsound): kurzer Knall, kleine Flamme */
  let lastPop = -9;
  function liftPop() {
    const now = performance.now() / 1000;
    if (now - lastPop < 1.5 || cur().exhaust !== 'exhaust_backfire') return;
    lastPop = now;
    pipeFlames(2, true); sparks(3);
    sound.play('backfire', { gain: 0.6, rate: 1 + Math.random() * 0.08 });
  }

  function update(dt) {
    for (let i = jobs.length - 1; i >= 0; i--) {
      const j = jobs[i];
      j.t += dt;
      const k = Math.min(1, j.t / j.dur);
      j.tick(dt, k);
      if (j.t >= j.dur) { if (j.end) j.end(); jobs.splice(i, 1); }
    }
  }
  function clear() { for (const j of jobs) if (j.end) j.end(); jobs.length = 0; }

  return { tyreSmoke, burnout, exhaustStart, exhaustEnd, liftPop, update, clear };
}
