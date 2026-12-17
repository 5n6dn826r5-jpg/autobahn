// Kontrollverlust: nach dem Abfangen keine Zusammenstöße zwischen alten und neuen Autos, kein doppelter Verkehr
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
page.on('pageerror', (e) => errors.push(e.message));
await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
await page.goto('http://localhost:8765/?fix');
await page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
await page.evaluate(() => { const s = window.game.save; s.profile.name = 'Mert'; s.profile.setup = true; });
const out = await page.evaluate(async () => {
  const g = window.game; const res = [];
  window.renderer.setAnimationLoop(null);                 // nur rechnen, nicht zeichnen
  for (let run = 0; run < 6; run++) {
    g.toIdle && g.toIdle(); g.startRun(); g.state.god = true;
    const dt = 1 / 60;
    for (let i = 0; i < 60 * 8; i++) { g.state.speed = Math.max(g.state.speed, 72); g.step(dt); }
    if (g.state.mode !== 'run') { res.push({ run, skip: g.state.mode }); continue; }
    g.kvForce();
    let gapT = 0, maxGap = 0, detail = null, t = 0, phases = new Set(), maxCars = 0, overlaps = 0, carsBefore = g.traffic.cars.length, firstBack = null, endT = null;
    while (t < 40 && g.state.mode === 'run') {
      g.state.speed = Math.max(g.state.speed, 72);
      if (g.kv.phase === 'active' && Math.random() < 0.15) g.kv.tap();   // Spieler tippt
      g.kv.realUpdate(dt);
      g.step(dt); t += dt; phases.add(g.kv.phase);
      if (endT === null && (g.kv.phase === 'free')) endT = t;
      const cars = g.traffic.cars.filter((e) => e.dir !== -1);
      if (endT !== null) {
        maxCars = Math.max(maxCars, cars.filter((e) => e.z < 0).length);
        if (cars.some((e) => e.z < -8 && e.z > -120)) gapT = 0; else { gapT += dt; maxGap = Math.max(maxGap, gapT); }
        if (firstBack === null && cars.some((e) => !e.kvBase && e.z < 0 && e.z > -150)) firstBack = +(t - endT).toFixed(1);
        for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) {
          const A = cars[a], B = cars[b];
          if (A.hit || B.hit) continue;
          if (Math.abs(A.x - B.x) < 1.6 && Math.abs(A.z - B.z) < (A.len + B.len) / 2) { overlaps++; if (overlaps === 1) { const f = (e) => ({ z: +e.z.toFixed(1), x: +e.x.toFixed(2), v: +e.speed.toFixed(1), pull: e.kvPull, base: e.kvBase && +e.kvBase.toFixed(1), ch: e.changer && e.changer.state, ex: !!e.exiting, tr: e.truck, el: e.elephant, gone: e.kvGone }); detail = { dt: +(t - endT).toFixed(2), phase: g.kv.phase, A: f(A), B: f(B), ps: +g.state.speed.toFixed(1) }; } }
        }
      }
      if (endT !== null && t - endT > 18) break;
    }
    res.push({ run, phases: [...phases].join(','), carsBefore, maxAhead: maxCars, overlaps, firstCarBackS: firstBack, maxGap: +maxGap.toFixed(1), detail, mode: g.state.mode });
  }
  return res;
});
console.log(JSON.stringify({ out, errors }, null, 0));
await browser.close();
