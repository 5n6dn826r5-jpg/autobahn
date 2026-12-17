import { chromium } from 'playwright';
const VPS = [[320, 568], [360, 800], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932], [768, 1024], [1920, 1080]];
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader'] });
const res = []; const errors = [];
for (const [w, h] of VPS) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 })).newPage();
  p.on('pageerror', (e) => errors.push(`${w}x${h}: ${e.message}`));
  await p.route('**/rest/v1/**', (r) => r.fulfill({ status: 404, body: '{}' }));
  await p.goto('http://localhost:8765/?fix'); await p.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
  await p.evaluate(() => { const s = window.game.save; s.profile.name = 'QA'; s.profile.setup = true; });
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelectorAll('#modal [data-close]').forEach((x) => x.click()));
  const check = async (name) => p.evaluate((name) => {
    const over = document.documentElement.scrollWidth > innerWidth + 1;
    const out = [...document.querySelectorAll('button, .carbtn, input')].filter((e) => { const r = e.getBoundingClientRect(); const st = getComputedStyle(e); return r.width > 0 && st.visibility !== 'hidden' && e.offsetParent && (r.right > innerWidth + 2 || r.left < -2); }).map((e) => (e.id || e.className || e.textContent).toString().slice(0, 24));
    return { name, over, out: out.slice(0, 5) };
  }, name);
  const r = [await check('menue')];
  for (const s of ['tuning', 'settings', 'profil', 'garage']) { await p.evaluate((s) => window.game.ui.open(s), s); await p.waitForTimeout(700); r.push(await check(s)); }
  if (w === 320) await p.screenshot({ path: 'results/vp-320-garage.png' });
  res.push({ vp: `${w}x${h}`, probs: r.filter((x) => x.over || x.out.length) });
  await p.close();
}
console.log(JSON.stringify({ res, errors }));
await b.close();
