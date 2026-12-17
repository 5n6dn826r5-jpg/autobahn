import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader'] });
const p = await b.newPage(); const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
await p.route('**/rest/v1/**', (r) => r.fulfill({ status: 404, body: '{}' }));
await p.goto('http://localhost:8765/?fix'); await p.waitForFunction(() => window.game, null, { timeout: 90000 });
const r = await p.evaluate(async () => {
  const v = new URL(document.querySelector('script[src*="main.js"]').src).searchParams.get('v');
  const C = await import('/src/platecore.js?v=' + v);
  const idx = (await C.loadIndex()).countries; const out = { countries: idx.length, profiles: 0, bad: [], ok: 0 };
  for (const c of idx.filter((x) => x.profile)) {
    out.profiles++;
    try {
      const prof = await C.loadProfile(c.iso);
      for (let i = 0; i < 100; i++) { const pl = C.randomOf(prof, {}, i + 1); const e = C.validate(prof, pl); if (e) { out.bad.push([c.iso, JSON.stringify(e).slice(0, 80)]); break; } out.ok++; }
      const cv = document.createElement('canvas'); C.drawPlateSide(cv, C.randomOf(prof, {}, 7), 'rear');
    } catch (e) { out.bad.push([c.iso, String(e).slice(0, 100)]); }
  }
  return out;
});
console.log(JSON.stringify({ r, errors }));
await b.close();
