// HIGHWAY OVERDOSE – Rivalen: Fortschritt (Ruf, Spezialaufgaben, „Rivale entdeckt“), KI-Gegner im Rennen,
// Rennanzeige (Abstandsbalken, Pfeil, Sprechblasen), Zielportal, Sieg/Niederlage. Zahlen: rivals-config.js.
//
// Aufbau der KI (nach game-ai / utility): wahrnehmen (Verkehr vor ihm, freie Spuren) → entscheiden (Spur per
// Nutzwert: freie Strecke + Persönlichkeit) → fahren (Tempo-Kurve seines Autos, Spurwechsel mit Reaktionszeit).
// Kein Gummiband: Er fährt immer nach seiner eigenen Kurve. Außer Sicht (kein Verkehr modelliert) würfelt er im
// Schnitt so oft Fehler, wie er auch in Sicht hätte.
import * as THREE from 'three';
import { RIVALS, RUF, RACE, rivalById, raceMeters, OD_CAR } from './rivals-config.js?v=20261230164058';
import { buildCar, usesModel, hasModel, disposeCar } from './cars.js?v=20261230164058';
import { loadModel } from './glbcar.js?v=20261230164058';
import { CARS } from './garage.js?v=20261230164058';
import { applyCustom, defaultCustom, normalizeOptik } from './custom.js?v=20261230164058';
import { selOf } from './save.js?v=20261230164058';
import { Schnellfahrer, X as spurX } from './schnellfahrer.js?v=20261230164058';
import { paceKmh, kmh, SPEED } from './config.js?v=20261230164058';
import { laneX, ROADX } from './world.js?v=20261230164058';
import { passOf } from './pass.js?v=20261230164058';
import { TITLES } from './pass-config.js?v=20261230164058';
import { checkSpecials } from './career.js?v=20261230164058';
import { burst, reduced } from './passfx.js?v=20261230164058';
import { earn } from './coins.js?v=20261230164058';
import { t, th, dez, schrift, beiWechsel } from './i18n.js?v=20261230164058';

// Titel der Rivalen in die Titel-Liste (Anzeige im Profil wie die Pass-Titel)
for (const r of RIVALS) Object.defineProperty(TITLES, `rv_${r.id}`, { get: () => r.title, enumerable: true, configurable: true });

// Lackteile für Splitter (nie null – sonst bricht das Zeichnen ab)
const FALLBACK_MAT = new THREE.MeshStandardMaterial({ color: 0x202226, roughness: 0.5 });
const paintMatOf = (car) => (car && car.meshes && car.meshes.paint && car.meshes.paint.material) || FALLBACK_MAT;
const carInfo = (k) => CARS.find((c) => c.key === k) || CARS[0];
const SH_X = (ROADX.HALF + ROADX.EDGE_R) / 2;       // Mitte Standstreifen
const LANES = [laneX(0), laneX(1), laneX(2)];
const rnd = (a, b) => a + Math.random() * (b - a);
const isoWeek = () => { const d = new Date(); const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day); const y = new Date(Date.UTC(t.getUTCFullYear(), 0, 1)); return `${t.getUTCFullYear()}-${Math.ceil(((t - y) / 86400000 + 1) / 7)}`; };

// ---------------------------------------------------------------- Spielstand
export function rvOf(save) {
  let s = save.rivals;
  if (!s || typeof s !== 'object') s = save.rivals = {};
  if (!Number.isFinite(s.ruf) || s.ruf < 0) s.ruf = 0;
  if (!s.won || typeof s.won !== 'object') s.won = {};
  if (!Array.isArray(s.found)) s.found = [];
  if (!s.task || typeof s.task !== 'object') s.task = { id: null, n: 0 };
  if (!s.rev || typeof s.rev !== 'object') s.rev = {};
  return s;
}
export const isWon = (save, id) => !!rvOf(save).won[id];
export const nextRival = (save) => RIVALS.find((r) => !isWon(save, r.id)) || null;
export function taskCount(save, r) { const s = rvOf(save); return s.task.id === r.id ? s.task.n : 0; }
export const condMet = (save, r) => rvOf(save).ruf >= r.ruf && taskCount(save, r) >= r.task.goal;
/** won | ready | next | hidden */
export function statusOf(save, r) {
  if (isWon(save, r.id)) return 'won';
  const n = nextRival(save);
  if (!n || n.id !== r.id) return 'hidden';
  return rvOf(save).found.includes(r.id) ? 'ready' : 'next';
}
export const hasReady = (save) => { const n = nextRival(save); return !!n && statusOf(save, n) === 'ready'; };
/** Aufgabe eines Rivalen in Worten: mit Stand n („3 / 15 × Slalom“) oder nur das Ziel („15× Slalom“) */
export function taskText(r, n = null) {
  const { kind, goal, km } = r.task, wert = (v) => (km ? () => dez(v / 1000, 0, 1) : v);
  if (n === null) return t(`rivals.task.${kind}.goal`, { goal: wert(goal) });
  return t(`rivals.task.${kind}.progress`, { n: wert(Math.min(n, goal)), goal: wert(goal) });
}
export const fmtTask = (save, r) => taskText(r, taskCount(save, r));
/** Lack eines Rivalen (für dessen Auto) */
export function paintsOf(r) { const lack = (car, p) => ({ car, get name() { return p.name; }, fx: p.fx }), o = [lack(r.car, r.paint)]; if (r.car2) o.push(lack(r.car2, r.paint2)); return o; }

/** fertiges Rivalen-Auto (eigene Lackierung; OVERDOSE als schwarzer Schatten, solange unbesiegt) */
function rivalCar(scene, key, paint, shadow) {
  const info = carInfo(key);
  let car;
  try { car = buildCar(info.shape, 0x202226); } catch { car = buildCar('golf', 0x202226, { code: true }); }
  try {
    const sel = selOf(normalizeOptik(defaultCustom(info.paint), info.paint));
    sel.fx = { ...paint.fx };
    applyCustom(car, sel);
    // Punktlicht des Unterbodens weg: Rivalen leuchten nie, aber ein Licht mehr in der Szene lässt three.js alle Materialien neu übersetzen (Hänger bei Begegnung und Rennstart)
    if (car.ug) car.group.remove(car.ug.light);
  } catch (e) { console.warn('Rivale: Lack', e); }
  if (shadow) {
    car.schatten = [];
    car.group.traverse((o) => {
      if (!o.isMesh) return;
      o.material = [].concat(o.material).map((m) => {
        const emiss = m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.3;
        if (emiss) return m;                                   // Rücklichter bleiben
        const c = m.clone(); if (c.color) c.color.setHex(0x050506); if (c.map) c.map = null; c.metalness = 0; c.roughness = 1; if (c.emissive) c.emissive.setHex(0); car.schatten.push(c); return c;
      });
      if (o.material.length === 1) o.material = o.material[0];
    });
  }
  car.group.visible = false;
  scene.add(car.group);
  return car;
}

/** Rivalen-Auto aus der Szene nehmen und seine Grafikdaten freigeben */
function rivalWeg(scene, car) {
  scene.remove(car.group);
  for (const m of car.schatten || []) m.dispose();
  disposeCar(car);
}

// ---------------------------------------------------------------- Hauptobjekt
/**
 * G: { save, writeSave, scene, stage, state, player, traffic, score, police, kv, evDir, weather, sound, fx, chase, admin,
 *      startChase(), banner(t), vib(p), camera, onRaceEnd(res), modeOf() }
 */
export function createRivals(G) {
  const { save } = G;
  const S = () => rvOf(save);
  let run = null;        // normale Fahrt: { ruf, lastMult, taskN0, disc }
  let R = null;          // Rennen
  const dom = mountDom(G.stage);
  beiWechsel(() => { if (R) R.finishGrp.userData.beschriften(); });      // Sprachwechsel in der Pause: Zielportal neu beschriften

  // ---------------------------------------------------------------- normale Fahrten: Ruf + Aufgaben
  function trackTask(r) { const s = S(); if (s.task.id !== r.id) s.task = { id: r.id, n: 0 }; }
  function normalStart() {
    if (run && run.disc) endDiscovery();                   // letzte Fahrt ohne Abschluss verlassen
    const n = nextRival(save);
    if (n) trackTask(n);
    lastD = G.state.distance;
    run = { ruf: 0, lastMult: 1, task0: n ? taskCount(save, n) : 0, next: n ? n.id : null, met0: n ? condMet(save, n) : false, disc: null, t: 0 };
  }
  function addRuf(v) { if (!run || v <= 0) return; run.ruf += v; S().ruf += v; }
  function countTask(kind, v = 1) {
    const n = nextRival(save);
    if (!n || n.task.kind !== kind || isWon(save, n.id)) return;
    trackTask(n);
    S().task.n += v;
  }
  function onAction(key, mult) {
    if (R) return raceAction(key);
    if (!run) return;
    if (RUF.maneuvers.includes(key)) addRuf(RUF.perManeuver);
    if (key === 'meister') addRuf(RUF.meister);
    if (mult >= 3 && mult > run.lastMult) addRuf(RUF.perCombo * (mult - Math.max(2, run.lastMult)));
    run.lastMult = mult;
    countTask(key);
  }
  let lastD = 0;
  function normalTick(dt) {
    if (!run) return;
    const st = G.state;
    const dd = Math.max(0, st.distance - lastD); lastD = st.distance;
    run.t += dt;
    run.kmAcc = (run.kmAcc || 0) + dd;
    while (run.kmAcc >= 100) { run.kmAcc -= 100; addRuf(RUF.perKm / 10); }
    if (G.player.x > 5.925) countTask('shoulderM', dd);
    if (G.score.mult < 2) run.lastMult = G.score.mult;
    // „Rivale entdeckt“: Bedingungen erfüllt → in dieser Fahrt fährt er an dir vorbei
    const n = nextRival(save);
    if (!run.disc && !run.discWar && !st.gebremst && !G.schnell?.e && n && !S().found.includes(n.id) && condMet(save, n) && run.t > 7 && !G.police.active && G.kv.phase === 'off' && !G.evDir.features.zones.some((z) => !z.passed)) startDiscovery(n);      // nicht bei Baustellen: er kennt die Sperrung nicht
    if (run.disc) discoveryTick(dt);
  }
  /** Rundenende normal (Klassik/Geisterfahrer): Zeilen für die Ergebnis-Karte */
  function normalEnd(mode) {
    if (!run) return [];
    if (mode === 'klassisch') countTask('runs');
    if (run.disc) endDiscovery(true);
    dom.leer(); bub = null;                                // nichts davon steht noch über der Crash-Ansicht
    const lines = [];
    const s = S();
    if (run.ruf > 0) lines.push(t('rivals.end.ruf', { n: Math.round(run.ruf), total: Math.round(s.ruf) }));
    const n = run.next ? rivalById(run.next) : null;
    if (n && !isWon(save, n.id)) {
      const now = taskCount(save, n);
      if (now > run.task0) lines.push(t('rivals.end.taskProgress', { name: () => n.name, task: () => taskText(n, now) }));
      if (!run.met0 && condMet(save, n) && !s.found.includes(n.id)) lines.push(t('rivals.end.waiting'));
    }
    run = null;
    G.writeSave(save);
    return lines;
  }

  // ---------------------------------------------------------------- „Rivale entdeckt“
  // Begegnung: Er plant seinen Weg wie der Schnellfahrer 4,6 s voraus. So hängt er auch bei hohem Tempo nicht hinter Autos fest,
  // und nach dem Bremsen zieht er mit dir mit, statt zurückzufallen.
  const dichSelbst = { x: 0, z: 0, len: 4.6, wid: 1.9, speed: 0, lane: 1 };
  const planer = new Schnellfahrer({ traffic: G.traffic, player: G.player, stehend: () => {
    const P = G.player; Object.assign(dichSelbst, { x: P.x, len: P.len || 4.5, wid: P.wid || 1.9, speed: G.state.speed });
    return [...(G.stehend ? G.stehend() : []), ...(G.police.active ? G.police.units : []), dichSelbst];
  } });
  const DISC = { plus: 60, weg: 75, accel: 14, mit: 34, brems: 32, frei: 4, knapp: 2.2, hinten: 200, geduld: 20 };      // km/h schneller als du, danach; m/s² normal, neben und hinter dir, bremsen; s freier Weg zum Start, mindestens unterwegs; m hinter dir bis er aufgibt; s bis er aufgibt
  /** Weg für mehrere Tempi (km/h schneller als du, das liebste zuerst): das erste mit gutem Abstand, sonst das mit dem längsten freien Weg */
  function discPlan(z, lane, v, len, wid, tempi) {
    const ps = planer.ps = G.state.speed; let best = null; planer.phase = 'kommt';
    for (const plus of tempi) {
      if (plus <= 0 && best && best.free > DISC.knapp && best.luft >= 1.2) break;      // lieber eine kurze Lücke nutzen (er plant alle 0,1 s neu) als zurückfallen
      const vz = Math.max(G.traffic.speed, ps + kmh(plus));
      planer.e = { z, lane, speed: Math.min(v, vz), len, wid };       // langsamer geht fast sofort, schneller mit DISC.accel
      planer.acc = vz > v + 0.1 ? DISC.accel : 0; planer.vz = vz;
      const p = planer.plan(); p.vz = vz; p.gut = p.free > DISC.frei && p.luft >= 1.2;
      if (p.gut) { best = p; break; }
      if (!best || p.free > best.free + 0.3) best = p;
    }
    planer.e = null; return best;
  }
  function startDiscovery(r) {
    const P = G.player, v = G.state.speed + kmh(DISC.plus);
    let lane = null, bf = DISC.frei;
    for (const l of [P.lane - 1, P.lane + 1]) {
      if (l < 0 || l > 2 || G.traffic.cars.some((e) => Math.abs(e.x - LANES[l]) < 2 && e.z > -20 && e.z < 50)) continue;
      const p = discPlan(34, l, v, 4.7, 1.95, [DISC.plus]); if (p.gut && p.free > bf) { bf = p.free; lane = l; }
    }
    if (lane == null) return;
    const car = rivalCar(G.scene, r.car, r.paint, r.boss);
    run.disc = { r, car, x: LANES[lane], lane, z: 34, vNow: v, vz: v, t: 0, planT: 0, chg: null, free: bf, said: false };
    run.discWar = true;
    G.traffic.blockers = blockerList;                      // Verkehr zieht nicht in ihn hinein
    car.group.position.set(run.disc.x, 0, 34);
    car.group.visible = true;
    G.sound.vorbei({ nah: 0.6, seite: 0, rel: 34, gain: 0.8 });
  }
  function discoveryTick(dt) {
    const d = run.disc, len = d.car.len || 4.6, wid = d.car.wid || 1.9, P = G.player, ps = G.state.speed, x0 = d.x;
    d.t += dt;
    const spaet = !d.said && d.z > 4 && d.t > DISC.geduld;               // kein Durchkommen: unauffällig zurückfallen
    if (!d.chg && (d.planT -= dt) <= 0) {
      d.planT = 0.1;
      const p = discPlan(d.z, d.lane, d.vNow, len, wid, spaet ? [-40, -70] : d.z < -20 ? [DISC.weg, 110, 40, 5, -40] : [DISC.plus, 95, 30, 0, -40]); d.free = p.free; d.vz = p.vz;
      let dir = p.dir;
      if (!dir && p.free < 0.3 && d.lane < 3) {            // klebt schon hinter einem Auto: sobald daneben frei ist, raus
        const v = aheadIn(d.x, d.z, len, wid);
        if (v.e && v.gap < 12 && d.vNow - v.e.speed < 6) dir = [-1, 1].find((q) => LANES[d.lane + q] !== undefined && trafficFree(LANES[d.lane + q], d.z, 45)) || 0;
      }
      if (dir) { d.chg = { x0: d.x, t: 0, T: p.T }; d.lane += dir; }
    }
    if (d.chg) {
      const c = d.chg; c.t += dt; const k = Math.min(1, c.t / c.T);
      d.x = c.x0 + (spurX(d.lane) - c.x0) * k * k * (3 - 2 * k);
      if (k >= 1) { d.chg = null; d.planT = 0; }
    } else d.x += Math.max(-6.5 * dt, Math.min(6.5 * dt, spurX(d.lane) - d.x));
    let target = d.vz;
    // kein Weg mehr: rechtzeitig hinter dem Vordermann abbremsen
    const cur = aheadIn(d.x, d.z, len, wid), cl = cur.e ? d.vNow - cur.e.speed : 0;
    if (cur.e && cl > 0 && d.free < Math.min(DISC.frei, cl / DISC.brems + 0.6) && cur.gap < cl * cl / (2 * DISC.brems) + cl * 0.4 + 4) target = Math.min(target, cur.e.speed);
    // neben und hinter dir so kräftig wie du: Ziehst du nach dem Bremsen wieder an, fällt er nicht zurück
    d.vNow = d.vNow < target ? Math.min(target, d.vNow + (d.vNow < ps + kmh(DISC.plus) * 0.8 ? DISC.mit : DISC.accel) * dt) : Math.max(target, d.vNow - DISC.brems * dt);
    d.z -= (d.vNow - ps) * dt;
    const hit = unOverlap(d, len, wid);
    if (hit) { if (hit.side) { d.lane = Math.max(0, Math.min(2, laneOf(d.x))); d.chg = null; } else if (d.z > hit.e.z) d.vNow = Math.min(d.vNow, hit.e.speed); }
    // auch nicht durch dich: ziehst du in seine Spur, weicht er zur Seite aus
    const pox = (wid + P.wid) / 2 + 0.2 - Math.abs(d.x - P.x), poz = (len + (P.len || 4.5)) / 2 - Math.abs(d.z);
    if (pox > 0 && poz > 0) { d.x += (Math.sign(d.x - P.x) || 1) * Math.min(pox, 14 * dt); d.lane = Math.max(0, Math.min(3, laneOf(d.x))); d.chg = null; }
    d.car.group.position.set(d.x, 0, d.z);
    d.car.group.rotation.y = -(d.x - x0) / Math.max(dt, 1e-3) * 0.018;
    if (!d.said && d.z < -6) {
      d.said = true;
      const s = S();
      if (!s.found.includes(d.r.id)) s.found.push(d.r.id);
      s.dot = true;
      G.writeSave(save);
      bubble(d.r.boss ? '…' : d.r.say.discover, d.car, d.r.boss ? '???' : d.r.name, 3.2);
      dom.found(d.r);
      G.sound.play('record', { gain: 0.8 });
      G.vib([30, 40, 30]);
    }
    // weit vorn im Dunst weg. Kommt er nicht vorbei, verschwindet er hinter dir und kommt erst in der nächsten Fahrt wieder
    if (d.z < -280 || d.z > DISC.hinten || (d.t > DISC.geduld && d.z > 30) || d.t > 40) { endDiscovery(); }
  }
  function endDiscovery() {
    const d = run && run.disc;
    if (!d) return;
    rivalWeg(G.scene, d.car);
    if (bub && bub.car === d.car) { dom.bubble(null); bub = null; }
    run.disc = null;
    if (!R) G.traffic.blockers = null;
  }
  /** Rivalen (Rennen) und Begegnung als Hindernisse für den Verkehr: { x, z, len, wid, v } */
  const blk = [];
  function blockerList() {
    blk.length = 0;
    // dieselben Objekte je Auto (die Polizei merkt sich ihr Hindernis über die Objekt-Identität)
    if (R) for (const a of R.agents) blk.push(Object.assign(a.blk || (a.blk = {}), { x: a.x, z: -(a.d - G.state.distance), len: a.car.len || 4.6, wid: a.car.wid || 1.9, v: a.v, speed: a.v, dir: 1 }));
    const d = run && run.disc;
    if (d) blk.push(Object.assign(d.blk || (d.blk = {}), { x: d.x, z: d.z, len: d.car.len || 4.6, wid: d.car.wid || 1.9, v: d.vNow, speed: d.vNow, dir: 1 }));
    return blk;
  }

  // ---------------------------------------------------------------- Sprechblase
  let bub = null;
  function bubble(text, car, who, sec = 2.6) {
    bub = { car, t: sec };
    dom.bubble(text, who);
  }
  function bubbleTick(dt) {
    if (!bub) return;
    bub.t -= dt;
    if (bub.t <= 0 || !bub.car.group.parent) { dom.bubble(null); bub = null; return; }
    const p = project(bub.car.group.position, 1.7);
    dom.place(p);
  }
  const v3 = new THREE.Vector3();
  function project(pos, h = 1) {
    v3.set(pos.x, (pos.y || 0) + h, pos.z).project(G.chase.cam);
    const on = v3.z < 1 && Math.abs(v3.x) < 1.05 && Math.abs(v3.y) < 1.05;
    return { x: (v3.x * 0.5 + 0.5) * innerWidth, y: (-v3.y * 0.5 + 0.5) * innerHeight, on, behind: v3.z >= 1 };
  }

  // ---------------------------------------------------------------- Rennen
  function agentFor(r, key, paint, lane, role) {
    const info = carInfo(key);
    const car = rivalCar(G.scene, key, paint, r.boss && !isWon(save, r.id));
    const ready = !hasModel(info.shape) || usesModel(info.shape);
    const a = { r, key, info, car, role, lane, tlane: lane, x: LANES[lane], d: 0, v: G.state.speed, crashed: false, spin: 0, brakeT: 0, lateT: 0, decT: 0,
      obsIn: rnd(...RACE.virtualEvery), lastObs: null, slalomT: rnd(1.5, 3), bumpT: 0, nudgeT: 4, finishT: null, ahead0: false };
    if (!ready) loadModel(info.shape).then(() => { if (R && R.agents.includes(a) && !a.crashed) { const v = a.car.group.visible; rivalWeg(G.scene, a.car); const alt = a.car; a.car = rivalCar(G.scene, key, paint, r.boss && !isWon(save, r.id)); a.car.group.visible = v; if (bub && bub.car === alt) bub.car = a.car; } });
    return a;
  }
  /** wird von main.startRun() im Rennen aufgerufen */
  function raceBegin(r, rev) {
    const D = raceMeters(r);
    R = { r, rev, D, t: 0, agents: [], over: null, sayT: 6, phase: 0, nitro: r.raceNitro || 0, events: {}, finishGrp: buildFinish(), cam: null, lead: null, endT: 0 };
    const P = G.player;
    const pl = P.lane;
    const lanes = [0, 1, 2].filter((l) => l !== pl);
    R.agents.push(agentFor(r, r.car, r.paint, pl === 2 ? 1 : lanes[0], r.diff.twins ? 'runner' : 'solo'));
    if (r.car2) R.agents.push(agentFor(r, r.car2, r.paint2, pl === 2 ? 0 : lanes[1], 'blocker'));
    for (const a of R.agents) { a.d = 0; a.v = G.state.speed; a.car.group.visible = true; a.car.group.position.set(a.x, 0, 0); }
    G.traffic.blockers = blockerList;                      // Verkehr zieht nicht in Rivalen hinein und bremst hinter verunglückten
    // vor dem Start: Verkehr direkt neben/vor euch weg
    for (const e of G.traffic.cars.slice()) if (e.z > -45) { G.traffic.release(e); G.traffic.cars.splice(G.traffic.cars.indexOf(e), 1); }
    G.kv.nextT = Infinity;                                  // Ausbrechen nur in normalen Fahrten
    G.evDir.nextT = Infinity; G.evDir.nextTun = Infinity;  // Ereignisse nur nach Drehbuch
    if (r.night) G.weather.force = 'nacht';
    dom.raceShow(R, save);
    bubble(sayOf(r, 'start'), R.agents[0].car, nameOf(r), 2.8);
  }
  const nameOf = (r) => (r.boss && !isWon(save, r.id) ? '???' : r.name);
  const sayOf = (r, k) => r.say[k] || '…';
  const pace = (a) => {
    const d = a.r.diff;
    let p = d.pace * (R.rev ? 1 + RACE.revanche.pace : 1);
    let v = paceKmh(a.d, a.info) * p;
    if (d.topFade && v > d.topFade[0]) v = d.topFade[0] + (v - d.topFade[0]) * d.topFade[1];
    return kmh(v);
  };
  const errOf = (a) => a.r.diff.err * (R.rev ? RACE.revanche.err : 1);
  const accelOf = (a) => (kmh(100) / a.info.t100) * SPEED.accelFactor * (a.r.diff.accel || 1);

  // Hindernisse für Rivalen: Verkehr plus die Streifenwagen einer laufenden Verfolgung (je Bild neu, siehe tick)
  let OBS = G.traffic.cars;
  const obsNow = () => (G.police && G.police.active && G.police.units.length ? G.traffic.cars.concat(G.police.units) : G.traffic.cars);

  /** Verkehr vor einem Auto bei x: nächstes Auto vor z (Abstand > 0). Zählt auch Autos, die halb in der Spur sind
   *  (Spurwechsel) und verunglückte Autos (stehen bald), nicht die Gegenfahrbahn. Streifenwagen zählen mit. */
  function aheadIn(x, z, len, wid = 1.9) {
    let best = null, gap = Infinity;
    for (const e of OBS) {
      if (e.dir === -1 || Math.abs(e.x - x) > (e.wid + wid) / 2 + 0.15) continue;
      const g = z - e.z - (e.len + len) / 2;
      if (g > -1.5 && g < gap) { gap = g; best = e; }
    }
    return { e: best, gap };
  }
  /** Spur bei x frei von Verkehr und Spieler (vor dir bis look, neben/hinter dir 7 m) */
  function trafficFree(x, z, look) {
    for (const e of OBS) if (e.dir !== -1 && Math.abs(e.x - x) < 1.9 && e.z > z - look && e.z < z + 7) return false;
    if (Math.abs(G.player.x - x) < 1.9 && z > -9 && z < look) return false;          // Spieler (z = 0)
    return true;
  }
  function laneFree(a, x, z, look) {
    if (!trafficFree(x, z, look)) return false;
    for (const b of R.agents) if (b !== a && !b.crashed && Math.abs(b.x - x) < 1.9 && Math.abs(-(b.d - G.state.distance) - z) < 10) return false;
    return true;
  }
  /** Sicherheitsnetz: ein Rivale fährt nie sichtbar durch ein NPC-Auto. Deutliche Überlappung sofort auflösen –
   *  seitlich zurück in die eigene Spur oder hinter (vor) das Auto, je nachdem, was weniger verschiebt.
   *  o = { x, z }; gibt das Auto zurück (oder null) und meldet, ob längs aufgelöst wurde. */
  function unOverlap(o, len, wid) {
    for (const e of OBS) {
      if (e.dir === -1) continue;
      const ox = (wid + e.wid) / 2 - Math.abs(o.x - e.x), oz = (len + e.len) / 2 - Math.abs(o.z - e.z);
      if (ox <= 0.05 || oz <= 0.05) continue;
      if (ox < oz && !e.hit) { o.x += (Math.sign(o.x - e.x) || 1) * (ox + 0.05); return { e, side: true }; }
      o.z = o.z >= e.z ? e.z + (e.len + len) / 2 + 0.05 : e.z - (e.len + len) / 2 - 0.05;
      return { e, side: false };
    }
    return null;
  }
  function freeAhead(x, z) { const r = aheadIn(x, z, 4.6); return Math.min(220, r.gap); }

  function agentTick(a, dt) {
    const st = G.state, P = G.player, r = a.r;
    a.bumpT -= dt; a.decT -= dt; a.lateT -= dt; a.brakeT -= dt;
    if (a.crashed) {
      a.v = Math.max(0, a.v - 22 * dt);
      a.spin += dt * 4 * Math.max(0.2, a.v / 40);
      a.d += a.v * dt;
      const oc = { x: a.x, z: -(a.d - st.distance) };       // rutscht nicht durch andere Autos
      if (oc.z > -320 && oc.z < 40) { const hit = unOverlap(oc, a.car.len || 4.6, a.car.wid || 1.9); if (hit) { a.x = oc.x; a.d = st.distance - oc.z; if (!hit.side) a.v = Math.min(a.v, hit.e.speed); } }
      a.car.group.position.set(a.x, 0, -(a.d - st.distance));
      a.car.group.rotation.y = a.spin;
      a.car.group.visible = a.car.group.position.z < 40;
      return;
    }
    let target = pace(a);
    const z = -(a.d - st.distance);
    const len = a.car.len || 4.6;
    // Windschatten hinter dem Spieler
    if (z > 0 && Math.abs(a.x - P.x) < 1.4 && z - len > RACE.draftGap[0] && z < RACE.draftGap[1]) target += kmh(RACE.draftKmh);
    const inView = z > -300 && z < 26;
    if (inView) {
      const cur = aheadIn(a.x, z, len, a.car.wid || 1.9);
      const closing = a.v - (cur.e ? cur.e.speed : a.v);
      const look = Math.max(16, closing * (r.diff.react + 1.1) + 10);
      if (cur.e && cur.gap < look) {
        if (a.lastObs !== cur.e) {                      // neues Hindernis: Fehler würfeln
          a.lastObs = cur.e;
          if (Math.random() < errOf(a)) a.lateT = rnd(0.55, 0.95);
        }
        if (a.decT <= 0 && a.lateT <= 0) {
          a.decT = 0.3;
          const lanes = [a.tlane - 1, a.tlane + 1].filter((l) => l >= 0 && l <= 2);
          if (r.diff.shoulder && a.tlane === 2) lanes.push(3);
          let best = null, bs = -1;
          for (const l of lanes) {
            const lx = l === 3 ? SH_X : LANES[l];
            if (!laneFree(a, lx, z, Math.min(look, 34) + 6)) continue;
            let sc = freeAhead(lx, z) + Math.random() * 8;
            if (l === 3) sc += 60;
            if ((r.diff.tailgate || a.role === 'blocker') && l === P.lane) sc += 40;
            if (sc > bs) { bs = sc; best = l; }
          }
          if (best != null) a.tlane = best;
        }
        // keine Lücke (oder zu spät): auf das Tempo des Vordermanns bremsen
        if (a.tlane === laneOf(a.x) && cur.gap < look * 0.6) target = Math.min(target, cur.e.speed + Math.max(0, cur.gap - 6) * 0.9);
        if (cur.gap < 1.2) {
          if (a.lateT > 0 && a.rolled !== cur.e) { a.rolled = cur.e; if (Math.random() < r.diff.crash * 4) return crashAgent(a, cur.e); }
          a.v = Math.min(a.v, cur.e.speed);
          a.d = Math.min(a.d, st.distance - (cur.e.z + (cur.e.len + len) / 2 + 1.2));   // nie durch ein Auto hindurch
        }
      }
      // du bremst vor ihm: ausweichen, sonst mitbremsen statt auffahren
      if (st.gebremst && z > 0 && z < 90 && Math.abs(a.x - P.x) < 2.2) {
        if (a.decT <= 0) { a.decT = 0.3; const l = [a.tlane - 1, a.tlane + 1].find((q) => q >= 0 && q <= 2 && q !== P.lane && laneFree(a, LANES[q], z, 30)); if (l !== undefined) a.tlane = l; }
        target = Math.min(target, st.speed + Math.max(0, z - (len + (P.len || 4.5)) / 2 - 3) * 0.9);
      }
      // Persönlichkeit
      if (r.diff.slalom) { a.slalomT -= dt; if (a.slalomT <= 0) { a.slalomT = rnd(1.4, 2.6); const l = a.tlane + (a.tlane === 0 ? 1 : a.tlane === 2 ? -1 : Math.random() < 0.5 ? -1 : 1); if (laneFree(a, LANES[l], z, 40)) a.tlane = l; } }
      if (r.diff.shoulder && a.tlane === 2 && laneFree(a, SH_X, z, 60) && Math.random() < dt * 0.6) a.tlane = 3;
      if (r.diff.tailgate && z > 4 && z < 45 && a.decT <= 0) {       // klebt an deiner Stoßstange
        const pl = P.lane;
        if (a.tlane !== pl && laneFree(a, LANES[pl], z, 20)) a.tlane = pl;
        if (laneOf(a.x) === pl) target = Math.min(target, st.speed + (z - len - 6) * 0.8);
      }
      if (r.diff.tailgate && Math.abs(z) < len * 0.8 && Math.abs(a.x - P.x) < 4.2 && (a.nudgeT -= dt) <= 0) { a.nudgeT = rnd(4, 7); a.x += Math.sign(P.x - a.x) * 0.9; }   // schiebt dich zur Seite
      // Zwilling: blockt deine Spur – höchstens 6 s am Stück, dann 10 s Pause (kein Dauer-Gummiband)
      a.blockCd = (a.blockCd || 0) - dt;
      if (a.role === 'blocker' && a.blockCd <= 0 && z < -6 && z > -55) {
        const pl = P.lane;
        if (a.decT <= 0 && a.tlane !== pl && laneFree(a, LANES[pl], z, 25)) { a.tlane = pl; a.decT = 0.9; }
        if (laneOf(a.x) === pl) {
          target = Math.min(target, st.speed + kmh(3));
          a.blockT = (a.blockT || 0) + dt;
          if (a.blockT > 6) { a.blockT = 0; a.blockCd = 10; }
        }
      } else if (a.role === 'blocker') a.blockT = Math.max(0, (a.blockT || 0) - dt * 0.5);
    } else {
      // außer Sicht: im Schnitt so oft Verkehr wie in Sicht, gleiche Fehlerquote
      a.obsIn -= a.v * dt;
      if (a.obsIn <= 0) {
        a.obsIn = rnd(...RACE.virtualEvery);
        if (Math.random() < errOf(a)) { a.brakeT = rnd(0.9, 1.5); if (Math.random() < r.diff.crash) return crashAgent(a, null); }
      }
      a.tlane = Math.max(0, Math.min(2, a.tlane === 3 ? 2 : a.tlane));
    }
    if (a.brakeT > 0) target = Math.min(target, kmh(110));
    a.lost = (a.lost || 0) + Math.max(0, 1 - a.v / Math.max(1, pace(a))) * dt;   // Statistik: Zeitverlust gegenüber seiner Kurve
    // Tempo
    const acc = accelOf(a);
    if (a.v < target) a.v = Math.min(target, a.v + acc * dt);
    else a.v = Math.max(target, a.v - (st.gebremst && z > 0 ? 32 : 9) * dt);
    a.d += a.v * dt;
    // seitlich
    const tx = a.tlane === 3 ? SH_X : LANES[a.tlane];
    const lat = (r.diff.react < 0.4 ? 7.5 : 6) * dt;
    const dx = Math.max(-lat, Math.min(lat, tx - a.x));
    a.x += dx;
    // nie durch ein NPC-Auto (zieht es in seine Spur oder wechselt er in eine besetzte): auflösen, Spurwechsel abbrechen
    if (z > -320 && z < 40) {
      const o = { x: a.x, z: -(a.d - st.distance) };
      const hit = unOverlap(o, len, a.car.wid || 1.9);
      if (hit) {
        if (hit.side) { a.x = o.x; a.tlane = laneOf(a.x); }
        else { a.d = st.distance - o.z; if (o.z > hit.e.z) a.v = Math.min(a.v, hit.e.speed); }
      }
    }
    const nz = -(a.d - st.distance);
    a.car.group.position.set(a.x, 0, nz);
    a.car.group.rotation.y = -dx / Math.max(dt, 1e-3) * 0.018;
    a.car.group.visible = nz > -340 && nz < 32;
    // Kontakt mit dem Spieler: kein Crash, aber beide verlieren Tempo
    const ox = (a.car.wid + P.wid) / 2 - Math.abs(a.x - P.x), oz = (len + (P.len || 4.5)) / 2 - Math.abs(nz);
    if (ox > 0 && oz > 0 && a.bumpT <= 0) {
      a.bumpT = RACE.bumpCooldown;
      const side = Math.sign(a.x - P.x) || 1;
      if (oz > ox) { a.x += side * (ox * 0.6 + 0.2); P.x -= side * (ox * 0.4 + 0.15); }
      else if (nz < 0) a.d += 0.6; else a.d -= 0.6;
      a.v *= RACE.bumpLoss; G.state.speed *= RACE.bumpLoss;
      G.fx.impact((a.x + P.x) / 2, 0.5, nz / 2, G.state.speed, 0.35, paintMatOf(a.car));
      G.sound.play('scrape', { gain: 0.8 });
      G.chase.shake(0.35);
      G.vib(40);
      if (Math.random() < 0.6) bubble(sayOf(r, 'close'), a.car, nameOf(r), 2);
    }
    // Ziel
    if (a.d >= R.D && a.finishT == null) a.finishT = R.t;
  }
  const laneOf = (x) => (x > ROADX.HALF ? 3 : x < -1.875 ? 0 : x < 1.875 ? 1 : 2);
  function crashAgent(a, e) {
    a.crashed = true;
    G.sound.play('crash', { gain: 0.7 });
    G.fx.impact(a.x, 0.5, -(a.d - G.state.distance), a.v, 0.8, paintMatOf(a.car));
    if (e) e.hit = true;
    G.banner(t('rivals.race.rivalCrashed', { name: () => nameOf(a.r) }));
  }

  function raceTick(dt) {
    if (!R || R.over) return;
    const st = G.state;
    R.t += dt;
    for (const a of R.agents) agentTick(a, dt);
    // Sprüche
    R.sayT -= dt;
    const main = R.agents[0];
    const lead = st.distance >= Math.max(...R.agents.map((a) => (a.crashed ? -1 : a.d)));
    if (R.lead !== null && lead !== R.lead) bubble(sayOf(R.r, lead ? 'behind' : 'overtake'), main.car, nameOf(R.r), 2.4);
    R.lead = lead;
    if (R.sayT <= 0) { R.sayT = rnd(11, 16); bubble(sayOf(R.r, lead ? 'behind' : 'ahead'), main.car, nameOf(R.r), 2.4); }
    script();
    // Ende
    const alive = R.agents.filter((a) => !a.crashed);
    if (!alive.length) return finish('win', 0);
    const fin = alive.find((a) => a.finishT != null);
    if (fin) return finish('loss', (R.D - st.distance) / Math.max(10, st.speed));
    if (st.distance >= R.D) return finish('win', (R.D - Math.max(...alive.map((a) => a.d))) / Math.max(10, alive[0].v));
    dom.raceUpdate(R, st);
    R.finishGrp.position.z = -(R.D - st.distance);
    R.finishGrp.visible = R.finishGrp.position.z > -720;
  }
  // Drehbuch: Polizei, Unwetter, Tunnel, Phasen
  function script() {
    const r = R.r, f = G.state.distance / R.D, E = R.events, ctx = G.evDir.lastCtx;
    const go = (k) => { if (!E[k] && ctx && !G.evDir.cur) { E[k] = true; try { G.evDir.cur = G.evDir.begin(k, ctx); } catch (e) { console.warn('Event', k, e); } } };
    if (r.police && !E.police && R.t > 18) { E.police = true; R.allowPolice = true; G.startChase(); G.banner(t('rivals.race.policeChase')); }
    if (r.storm) { if (f > 0.3) go('unwetter'); if (f > 0.62 && !E.tunnel && ctx && !G.evDir.tun) { E.tunnel = true; try { G.evDir.tun = G.evDir.begin('tunnel', ctx); if (G.evDir.tun.skip) G.evDir.tun = null; } catch { /* */ } } }
    if (r.phases) {
      const ph = f < 1 / 3 ? 1 : f < 2 / 3 ? 2 : 3;
      if (ph !== R.phase) {
        R.phase = ph;
        dom.phase(ph, t(['', 'rivals.phase.traffic', 'rivals.phase.police', 'rivals.phase.storm'][ph]));
        if (ph === 2) { R.allowPolice = true; G.startChase(); }
        if (ph === 3) go('unwetter');
      }
    }
  }
  /** Verkehrsdichte im Rennen (OVERDOSE Phase 1: dicht) */
  const progressOverride = () => (R && R.r.phases && R.phase === 1 ? 1 : null);

  function raceAction() { /* Punkte und Münzen laufen normal; Ruf gibt es nur in normalen Fahrten */ }

  function finish(kind, margin) {
    R.over = kind;
    R.margin = margin;
    dom.raceHide();
    if (kind === 'win') {
      // Zieleinlauf: Zeitlupe, Kamera-Schwenk, Funken/Konfetti, „SIEG“
      R.cam = { t: 0 };
      G.slow(0.3, 1.6);
      G.sound.play('win', { gain: 0.9 });
      G.vib([40, 40, 80]);
      dom.victory(R.r.boss);
      setTimeout(() => { if (!reduced()) { const w = innerWidth, h = innerHeight; ['#FF2438', '#ffffff', '#c9ced6', '#f2c230'].forEach((c, i) => setTimeout(() => burst(w * (0.2 + 0.2 * i), h * 0.38, c, 14), i * 90)); } }, 150);
      endeNach(2600);
    } else {
      bubble(sayOf(R.r, 'lose'), R.agents[0].car, nameOf(R.r), 2.4);
      G.sound.play('tap', { gain: 0.7, rate: 0.6 });
      endeNach(1700);
    }
  }
  /** Crash des Spielers im Rennen = Niederlage (kein Rundenende mit Wertung); why: 'crash' | 'polizei' (angehalten) */
  function onPlayerEnd(why = 'crash') {
    if (!R || R.over) return !!R;
    R.over = 'loss'; R.margin = null; R.crash = true; R.caught = why === 'polizei';
    dom.raceHide();
    endeNach(1700);
    return true;
  }
  /** Rennende nach der Schlussszene; ein inzwischen neu gestartetes Rennen bleibt unberührt */
  function endeNach(ms) { const m = R; setTimeout(() => { if (R === m) endRace(); }, ms); }
  function endRace() {
    if (!R) return;
    const res = { r: R.r, rev: R.rev, win: R.over === 'win', margin: R.margin, crash: !!R.crash, caught: !!R.caught };
    window.__rvLast = { margin: R.margin, t: R.t, lost: R.agents.map((a) => +(a.lost || 0).toFixed(2)), d: R.agents.map((a) => Math.round(a.d)), D: R.D };
    if (res.win) res.reward = grant(R.r, R.rev);
    for (const a of R.agents) rivalWeg(G.scene, a.car);
    G.scene.remove(R.finishGrp);
    R.finishGrp.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    G.traffic.blockers = null;
    if (R.r.night) G.weather.force = null;
    R = null;
    dom.bubble(null); bub = null;
    G.onRaceEnd(res);
  }
  /** Belohnungen (erster Sieg) bzw. Revanche (einmal pro Woche) */
  function grant(r, rev) {
    const s = S(), p = passOf(save);
    const first = !s.won[r.id];
    let out;
    if (first) {
      s.won[r.id] = Date.now();
      out = { coins: r.reward.coins, xp: r.reward.xp, ruf: r.reward.ruf, title: r.title, paints: paintsOf(r), sticker: `rv_${r.id}`, first: true };
      if (!p.titles.includes(`rv_${r.id}`)) p.titles.push(`rv_${r.id}`);
      if (r.boss) {
        save.career.rivalOD = 1;
        const c = save.custom || (save.custom = {});
        c[OD_CAR] = normalizeOptik({ ...defaultCustom('schwarz'), fx: { ...r.paint.fx } }, 'schwarz');
        checkSpecials(save);
        out.car = OD_CAR;
      }
      const n = nextRival(save);
      if (n) s.task = { id: n.id, n: 0 };
    } else {
      const wk = isoWeek();
      if (s.rev[r.id] === wk) out = { coins: 0, xp: 0, ruf: 0, already: true };
      else { s.rev[r.id] = wk; out = { coins: Math.round(r.reward.coins * RACE.revanche.coins), xp: RACE.revanche.xp, ruf: Math.round(r.reward.ruf * RACE.revanche.rufShare) }; }
    }
    earn(save, 'rival', out.coins, `rival:${r.id}:${first ? 'sieg' : s.rev[r.id]}`);
    p.xp += out.xp;
    s.ruf += out.ruf;
    G.writeSave(save);
    return out;
  }
  /** Kamera nach dem Zieleinlauf: kurzer Schwenk um dein Auto */
  function camera(dt) {
    if (!R || !R.cam) return false;
    R.cam.t += dt;
    const k = Math.min(1, R.cam.t / 1.4), e = k * k * (3 - 2 * k);
    const ang = e * 1.9, dist = 6.4 - e * 1.4, P = G.player;
    const cam = G.chase.cam;
    cam.position.set(P.x + Math.sin(ang) * dist, 2.4 - e * 1.1, Math.cos(ang) * dist);
    cam.lookAt(P.x, 0.7, -0.5);
    return true;
  }
  /** Windschatten des Spielers hinter einem Rivalen (km/h Zuschlag) */
  function playerDraft() {
    if (!R || R.over) return 0;
    const P = G.player;
    for (const a of R.agents) {
      if (a.crashed) continue;
      const z = -(a.d - G.state.distance), len = a.car.len || 4.6;
      if (Math.abs(a.x - P.x) < 1.4 && -z - len > RACE.draftGap[0] && -z < RACE.draftGap[1]) return RACE.draftKmh;
    }
    return 0;
  }
  function useNitro() { if (!R || R.nitro <= 0) return false; R.nitro--; return true; }

  // ---------------------------------------------------------------- Zielportal
  function buildFinish() {
    const g = new THREE.Group();
    const c = document.createElement('canvas'); c.width = 1024; c.height = 128;
    const x = c.getContext('2d');
    const male = () => {
      for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#111317' : '#f4f6f9'; x.fillRect(i * 32, j * 32, 32, 32); }
      x.fillStyle = '#c8102e'; x.fillRect(352, 14, 320, 100);
      const text = t('timeTrial.gate.finish'), breit = (px) => { x.font = `italic 800 ${px}px ${schrift()}`; return x.measureText(text).width; };
      for (let px = 84; breit(px) > 300 && px > 28; px -= 4);      // längere Wörter anderer Sprachen: kleiner, damit sie ins rote Feld passen
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 512, 66);
    };
    male();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    g.userData.beschriften = () => { male(); tex.needsUpdate = true; };
    const w = ROADX.RAIL_R - ROADX.RAIL_L + 1;
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 8), new THREE.MeshBasicMaterial({ map: tex }));
    beam.position.set((ROADX.RAIL_R + ROADX.RAIL_L) / 2, 6.2, 0);
    const postM = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.6 });
    for (const px of [ROADX.RAIL_L - 0.4, ROADX.RAIL_R + 0.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.4, 7.4, 0.4), postM); p.position.set(px, 3.7, 0); g.add(p); }
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex }));
    line.position.set((ROADX.RAIL_R + ROADX.RAIL_L) / 2, 0.03, 0);
    g.add(beam, line);
    g.visible = false;
    G.scene.add(g);
    return g;
  }

  return {
    get race() { return R; },
    get discovery() { return run ? run.disc : null; },      // nur lesen (Tests: Begegnung in normalen Fahrten)
    get raceActive() { return !!R; },
    get allowPolice() { return !!(R && R.allowPolice); },
    get raceNitro() { return R ? R.nitro : 0; },
    progressOverride,
    tick(dt) { OBS = obsNow(); if (R) raceTick(dt); else normalTick(dt); bubbleTick(dt); },
    onAction, normalStart, normalEnd, raceBegin, onPlayerEnd, camera, playerDraft, useNitro,
    stopNormal() { if (run && run.disc) endDiscovery(); run = null; if (!R) { dom.leer(); bub = null; } },
    dom,
  };
}

// ---------------------------------------------------------------- DOM im Spiel (Rennbalken, Sprechblase, Einblendungen)
function mountDom(stage) {
  const root = document.createElement('div');
  root.id = 'rvhud';
  root.innerHTML = `<div class="rv-bar" hidden><div class="rv-track"><i class="rv-me"></i><i class="rv-op"></i><i class="rv-op2"></i><b class="rv-flag"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M5.5 21V4M5.5 4.5h12l-2.5 4 2.5 4h-12"/></svg></b></div><span class="rv-gap"></span></div>
    <div class="rv-arrow" hidden><span></span></div>
    <div class="rv-bub" hidden><b></b><span></span></div>
    <div class="rv-found" hidden><small data-t="rivals.hud.discovered">${th('rivals.hud.discovered')}</small><b></b></div>
    <div class="rv-phase" hidden></div>
    <div class="rv-win" hidden><b data-t="rivals.hud.victory">${th('rivals.hud.victory')}</b></div>`;
  stage.appendChild(root);
  const q = (s) => root.querySelector(s);
  let gapAlt = null, weitAlt = null;                    // zuletzt gezeigter Abstand: neuer Text nur bei neuem Wert
  beiWechsel(() => { gapAlt = weitAlt = null; });
  const anim = (el, cls, ms) => { el.hidden = false; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; el.classList.remove(cls); }, ms); };
  return {
    bubble(text, who) {
      const b = q('.rv-bub');
      if (!text) { b.hidden = true; b.classList.remove('show'); return; }
      b.querySelector('b').textContent = who || '';
      b.querySelector('span').textContent = text;
      b.hidden = false; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    },
    place(p) {
      const b = q('.rv-bub');
      const x = Math.max(80, Math.min(innerWidth - 80, p.on ? p.x : p.behind ? innerWidth - 90 : (p.x < innerWidth / 2 ? 80 : innerWidth - 80)));
      const y = p.on ? Math.max(170, Math.min(innerHeight - 260, p.y - 18)) : (p.behind ? innerHeight - 200 : 190);
      b.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
    },
    found(r) {
      const f = q('.rv-found');
      f.querySelector('b').textContent = r.boss ? '???' : r.name;
      anim(f, 'go', 3200);
    },
    /** Einblendungen und ihre Timer beenden (Menü, neue Fahrt) */
    leer() { this.bubble(null); for (const k of ['.rv-found', '.rv-phase', '.rv-win']) { const e = q(k); clearTimeout(e._t); e.hidden = true; e.classList.remove('go'); } },
    phase(n, text) { const p = q('.rv-phase'); p.textContent = text; anim(p, 'go', 2400); },
    victory(boss) { const w = q('.rv-win'); w.classList.toggle('boss', !!boss); anim(w, 'go', 2500); },
    raceShow(R) {
      const b = q('.rv-bar'); b.hidden = false;
      q('.rv-op2').hidden = R.agents.length < 2;
      b.classList.add('show');
    },
    raceHide() { q('.rv-bar').hidden = true; q('.rv-arrow').hidden = true; },
    raceUpdate(R, st) {
      const tr = q('.rv-track');
      const pos = (d) => `translateX(${Math.max(0, Math.min(1, d / R.D)) * (tr.clientWidth - 14)}px)`;
      q('.rv-me').style.transform = pos(st.distance);
      q('.rv-op').style.transform = pos(R.agents[0].d);
      if (R.agents[1]) q('.rv-op2').style.transform = pos(R.agents[1].d);
      const alive = R.agents.filter((a) => !a.crashed);
      const best = alive.length ? alive.reduce((m, a) => (a.d > m.d ? a : m)) : null;
      const gapEl = q('.rv-gap');
      if (best) {
        const s = (st.distance - best.d) / Math.max(10, st.speed);
        const vz = s >= 0 ? '+' : '−', gap = vz + Math.abs(s).toFixed(1);
        if (gap !== gapAlt) { gapAlt = gap; gapEl.textContent = t('common.unit.seconds', { n: () => `${vz}${dez(Math.abs(s), 1)}` }); }
        gapEl.classList.toggle('behind', s < 0);
        // Pfeil am Rand, wenn der Rivale außer Sicht ist
        const z = -(best.d - st.distance), ar = q('.rv-arrow');
        if (z < -150 || z > 8) {
          ar.hidden = false;
          ar.classList.toggle('down', z > 0);
          const weit = Math.round(Math.abs(z));
          if (weit !== weitAlt) { weitAlt = weit; ar.querySelector('span').textContent = t('common.unit.m', { n: weit }); }
        } else ar.hidden = true;
      }
    },
  };
}
