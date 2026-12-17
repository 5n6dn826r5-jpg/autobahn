// HIGHWAY OVERDOSE – QA: Testbots im echten Spielcode (Browser, Simulationsschritte ohne Zeichnen).
// node sim.mjs <szenario> [läufe] [seed]   → JSON-Zusammenfassung auf stdout, Details in results/
// Szenarien: normal, aggro, anfaenger, geist, events, kv, langzeit, fps, chaos
import { chromium } from 'playwright';
import fs from 'fs';
const [scen = 'normal', runsArg = '10', seedArg = '1'] = process.argv.slice(2);
const RUNS = +runsArg, SEED = +seedArg;
fs.mkdirSync('/home/claude/work/qa/results', { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
// isoliert: kein echter Server (Bestenliste, Profile, Codes), reproduzierbarer Zufall
await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
await page.addInitScript((seed) => {
  let a = seed >>> 0;
  Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}, SEED);
await page.goto('http://localhost:8765/?fix');
await page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
await page.waitForTimeout(1500);
const out = await page.evaluate(async ({ scen, RUNS }) => {
  const g = window.game;
  window.renderer.setAnimationLoop(null);
  g.save.profile.name = 'QA-Bot'; g.save.profile.setup = true;
  localStorage.setItem = () => {};   // Testfahrten schreiben keinen Spielstand
  document.querySelectorAll('#modal [data-close]').forEach((b) => b.click());
  const LW = 3.75, laneX = (l) => (l - 1) * LW;
  const BOT = {
    normal: { react: 0.35, look: 2.2, err: 0.01, shoulder: false },
    aggro: { react: 0.15, look: 1.1, err: 0.0, shoulder: true, weave: true },
    anfaenger: { react: 0.8, look: 1.4, err: 0.06, shoulder: false },
    geist: { react: 0.3, look: 2.4, err: 0.01, shoulder: false },
    events: { react: 0.3, look: 2.0, err: 0.0, shoulder: false, kvTap: true },
    chaos: { react: 0.05, look: 1.5, err: 0.25, shoulder: true },
  }[scen] || { react: 0.3, look: 2, err: 0, shoulder: false };
  const free = (x) => {   // freie Strecke vor dir in Spur x (m)
    let d = 999;
    for (const e of g.traffic.cars) if (!e.hit && Math.abs(e.x - x) < 1.9 && e.z < 2) d = Math.min(d, -e.z - e.len / 2);
    return d;
  };
  const runOne = (opt) => {
    if (g.state.mode !== 'idle') g.toIdle();
    if (opt.ghost) g.setMode('geister'); else g.setMode('klassisch');
    g.startRun();
    if (opt.god) g.state.god = true;
    const dt = opt.dt || 1 / 60;
    const R = { det: { overlap: [], popIn: [], vanish: [] }, t: 0, km: 0, cause: null, anomalies: { overlap: 0, popIn: 0, vanish: 0, fastAway: 0, nan: 0 }, kv: { n: 0, ok: 0, fail: 0, gapMax: 0, backT: [] }, events: {}, unfair: 0, samples: [] };
    let decideT = 0, ttl = 0, prev = new Map(), seen = new WeakSet(), lastKv = 'off', gapT = 0, kvEnd = null, hist = [];
    const tMax = opt.tMax || 300;
    while (R.t < tMax && g.state.mode === 'run') {
      const ps = g.state.speed;
      // Bot-Entscheidung mit Reaktionszeit
      decideT -= dt;
      if (decideT <= 0 && !g.kv.driving) {
        decideT = BOT.react;
        const lanes = [0, 1, 2].map(laneX);
        if (BOT.shoulder) lanes.push(laneX(2) + 3.2);
        const cur = lanes.reduce((b, x) => (Math.abs(x - g.player.x) < Math.abs(b - g.player.x) ? x : b), lanes[0]);
        const need = Math.max(25, ps * BOT.look);
        let target = cur;
        if (free(cur) < need || (BOT.weave && Math.random() < 0.1)) {
          const ci = lanes.indexOf(cur);
          const cand = [lanes[ci - 1], lanes[ci + 1]].filter((x) => x !== undefined);
          target = cand.reduce((b, x) => (free(x) > free(b) ? x : b), cur);
        }
        if (Math.random() < BOT.err) target = lanes[(Math.random() * lanes.length) | 0];
        g.player.targetX = target;
      }
      if ((opt.kv || opt.god) && g.kv.phase === 'active') { const late = opt.kvLate ? 0.06 : 0.25; if (Math.random() < late) g.kv.tap(); }
      g.kv.realUpdate(dt);
      g.step(dt); R.t += dt;
      // Messung
      const cars = g.traffic.cars;
      const now = new Map();
      for (const e of cars) {
        now.set(e, e.z);
        if (!seen.has(e)) { seen.add(e); if (e.z < -5 && e.z > -120 && e.dir !== -1) { R.anomalies.popIn++; if (R.det.popIn.length < 6) R.det.popIn.push({ t: +R.t.toFixed(1), z: +e.z.toFixed(0), kv: g.kv.phase, ch: e.changer && e.changer.state, ex: !!e.exiting, sh: !!e.shoulder }); } }
        if (e.dir !== -1 && e.z < 0 && !e.hit && e.speed > ps + 9 && g.kv.phase === 'off') R.anomalies.fastAway++;
      }
      for (const [e, z] of prev) if (!now.has(e) && z < 5 && z > -140 && !e.hit) { R.anomalies.vanish++; if (R.det.vanish.length < 6) R.det.vanish.push({ t: +R.t.toFixed(1), z: +z.toFixed(0), x: +e.x.toFixed(1), kv: g.kv.phase, ex: e.exiting ? e.exiting.state : null, sh: !!e.shoulder, gone: !!e.kvGone }); }
      prev = now;
      if (!(Number.isFinite(g.player.x) && Number.isFinite(ps) && Number.isFinite(g.state.distance))) R.anomalies.nan++;
      const live = cars.filter((e) => !e.hit && e.dir !== -1);
      for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
        const A = live[a], B = live[b];
        if (Math.abs(A.x - B.x) < 1.6 && Math.abs(A.z - B.z) < (A.len + B.len) / 2 - 0.2) { R.anomalies.overlap++; if (R.det.overlap.length < 6 && !(R.det.overlap.at(-1) && R.t - R.det.overlap.at(-1).t < 1)) { const f = (e) => ({ z: +e.z.toFixed(1), x: +e.x.toFixed(1), v: +e.speed.toFixed(1), ch: e.changer && e.changer.state, ex: e.exiting ? 1 : 0, el: e.elephant, tr: e.truck, sab: e.sab }); R.det.overlap.push({ t: +R.t.toFixed(1), kv: g.kv.phase, A: f(A), B: f(B) }); } }
      }
      if (opt.sample && g.kv.phase === 'off' && Math.floor(R.t / 3) !== Math.floor((R.t - dt) / 3)) {
        const why = !(g.state.speed * 3.6 >= 130) ? 'tempo' : Math.abs(g.player.x) > 5.625 - 0.7 ? 'standstreifen' : g.features.zones.some((z) => z.r1 > g.state.scroll - 60 && z.r0 < g.state.scroll + 700) ? 'baustelle' : g.state.slowT > 0 ? 'zeitlupe' : g.state.runT < g.kv.nextT ? 'wartezeit' : 'frei';
        R.why = R.why || {}; R.why[why] = (R.why[why] || 0) + 1;
      }
      // Kontrollverlust
      const ph = g.kv.phase;
      if (ph !== lastKv) {
        if (ph === 'active') R.kv.n++;
        if (ph === 'prep') R.kv.prep = (R.kv.prep || 0) + 1;
        if (lastKv === 'prep' && ph === 'off') { R.kv.abort = (R.kv.abort || 0) + 1; R.kv.abortT = R.kv.abortT || []; if (R.kv.abortT.length < 40) R.kv.abortT.push(Math.round(R.t)); }
        if (lastKv === 'align' && ph === 'free') { R.kv.ok++; kvEnd = R.t; gapT = 0; }
        if (ph === 'fail') R.kv.fail++;
        lastKv = ph;
      }
      if (kvEnd !== null && R.t - kvEnd < 12) {
        if (cars.some((e) => e.dir !== -1 && e.z < -8 && e.z > -120)) { if (gapT > R.kv.gapMax) R.kv.gapMax = gapT; gapT = 0; } else gapT += dt;
      }
      // unvermeidbar? alle Spuren zugleich knapp blockiert
      hist.push([R.t, [0, 1, 2].map((l) => free(laneX(l)) / Math.max(5, ps))]);
      if (hist.length > 240) hist.shift();
      if (opt.sample && Math.floor(R.t / opt.sample) !== Math.floor((R.t - dt) / opt.sample)) {
        let objs = 0; g.renderNow ? 0 : 0; window.scene?.traverse?.(() => objs++);
        R.samples.push({ t: Math.round(R.t), cars: cars.length, objs, geo: window.renderer.info.memory.geometries, tex: window.renderer.info.memory.textures, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null });
      }
    }
    R.km = +(g.state.distance / 1000).toFixed(2);
    R.cause = g.state.mode === 'crash' ? (g.state.crashCause || 'unbekannt') : null;
    if (R.cause && R.cause.startsWith('auto') || R.cause && R.cause.startsWith('lkw')) {
      const h = hist.find((x) => x[0] > R.t - 1.6);
      if (h && h[1].every((ttc) => ttc < 1.1)) R.unfair++;      // 1,5 s vor dem Unfall: jede Spur < 1,1 s frei
    }
    R.score = g.score && (g.score.total ?? g.score.value ?? null);
    if (!R.samples.length) delete R.samples;
    return R;
  };
  const res = [];
  const t0 = performance.now();
  if (scen === 'fps') {
    for (const dt of [1 / 15, 1 / 24, 1 / 30, 1 / 60, 1 / 90, 1 / 120]) res.push({ fps: Math.round(1 / dt), ...runOne({ god: true, dt, tMax: 60 }) });
  } else if (scen === 'langzeit') {
    res.push(runOne({ god: true, tMax: 1800, sample: 120 }));
  } else if (scen === 'kv') {
    for (let i = 0; i < RUNS; i++) {
      if (g.state.mode !== 'idle') g.toIdle();
      g.setMode(i % 4 === 3 ? 'geister' : 'klassisch');
      g.startRun(); g.state.god = true;
      const dt = 1 / 60; let t = 0;
      const pre = 4 + (i % 5) * 6;        // unterschiedliche Tempi
      while (t < pre) { g.step(dt); g.kv.realUpdate(dt); t += dt; }
      const ps = g.state.speed * 3.6;
      g.kvForce();
      let ok = false, fail = false, kvEnd = null, gap = 0, gapMax = 0, fast = 0, overlap = 0, alignT = null, align0 = null, phases = [];
      const late = i % 3 === 2;
      while (t < pre + 40 && g.state.mode === 'run') {
        if (g.kv.phase === 'active' && Math.random() < (late ? 0.05 : 0.3)) g.kv.tap();
        g.kv.realUpdate(dt); g.step(dt); t += dt;
        const ph = g.kv.phase;
        if (phases.at(-1) !== ph) phases.push(ph);
        if (ph === 'align' && align0 === null) align0 = t;
        if (ph === 'free' && kvEnd === null) { kvEnd = t; ok = true; alignT = +(t - align0).toFixed(2); }
        if (ph === 'fail') fail = true;
        if (kvEnd !== null && t - kvEnd < 10) {
          const cars = g.traffic.cars.filter((e) => e.dir !== -1 && !e.hit);
          if (cars.some((e) => e.z < -8 && e.z > -120)) { gapMax = Math.max(gapMax, gap); gap = 0; } else gap += dt;
          for (const e of cars) if (e.z < 0 && e.speed > g.state.speed + 9) fast++;
          for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) if (Math.abs(cars[a].x - cars[b].x) < 1.6 && Math.abs(cars[a].z - cars[b].z) < (cars[a].len + cars[b].len) / 2 - 0.2) overlap++;
        }
        if (kvEnd !== null && t - kvEnd > 10 && g.kv.phase === 'off') break;
      }
      res.push({ i, ghost: i % 4 === 3, kmh: Math.round(ps), late, ok, fail, alignT, gapMax: +gapMax.toFixed(1), fastFrames: fast, overlap, phases: phases.join('>') });
    }
  } else {
    for (let i = 0; i < RUNS; i++) res.push(runOne({ ghost: scen === 'geist', kv: true, tMax: scen === 'chaos' ? 120 : 300 }));
  }
  return { scen, wallS: Math.round((performance.now() - t0) / 1000), res };
}, { scen, RUNS });
fs.writeFileSync(`/home/claude/work/qa/results/${scen}-s${SEED}.json`, JSON.stringify({ ...out, errors }, null, 1));
// kurze Zusammenfassung
const r = out.res, sum = (f) => r.reduce((a, x) => a + (f(x) || 0), 0);
const causes = {}; r.forEach((x) => { if (x.cause) causes[x.cause] = (causes[x.cause] || 0) + 1; });
console.log(JSON.stringify({ scen, runs: r.length, wallS: out.wallS, errors: errors.slice(0, 5), simMin: +(sum((x) => x.t) / 60).toFixed(1), km: +sum((x) => x.km).toFixed(1), causes,
  overlap: sum((x) => x.anomalies?.overlap ?? x.overlap), popIn: sum((x) => x.anomalies?.popIn), vanish: sum((x) => x.anomalies?.vanish), fastAway: sum((x) => x.anomalies?.fastAway ?? x.fastFrames), nan: sum((x) => x.anomalies?.nan),
  kvN: sum((x) => x.kv?.n), kvOk: sum((x) => x.kv?.ok ?? (x.ok ? 1 : 0)), kvFail: sum((x) => x.kv?.fail ?? (x.fail ? 1 : 0)), unfair: sum((x) => x.unfair) }));
await browser.close();
