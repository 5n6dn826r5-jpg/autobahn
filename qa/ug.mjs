// Unterbodenbeleuchtung: Vergleichsbilder (Spielkamera Nacht/Tag, Garage). node ug.mjs <präfix> [car]
import { chromium } from 'playwright';
const pre = process.argv[2] || 'vorher', carKey = process.argv[3] || 'golf';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [], R = {};
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
const ready = () => page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
await page.goto('http://localhost:8765/?fix'); await ready();
await page.evaluate((k) => {
  const s = window.game.save; s.profile.name = 'Mert'; s.profile.setup = true;
  if (!s.cars.owned.includes(k)) s.cars.owned.push(k); s.cars.selected = k;
  const c = window.game.customFor(s, k, 'blau');
  c.glow.owned = ['aus', 'blau', 'rot']; c.glow.sel = 'blau';
  delete c.ug; delete c.glowUnlock;            // alter Spielstand: nur die frühere Farbwahl
  localStorage.setItem('autobahn.save', JSON.stringify(s));
}, carKey);
await page.reload(); await ready(); await page.waitForTimeout(3000);
await page.evaluate(() => document.querySelectorAll('#modal [data-close]').forEach((b) => b.click()));
const hideUi = () => page.addStyleTag({ content: '#stage > :not(#c){visibility:hidden!important}' });
const st = await hideUi();
for (const [mood, wait] of [['nacht', 5000], ['tag', 5000]]) {
  await page.evaluate((m) => { window.game.weather.force = m; }, mood);
  await page.waitForTimeout(wait);
  await page.screenshot({ path: `ug-${pre}-${carKey}-spiel-${mood}.png` });
}
const mig = await page.evaluate((k) => { const c = window.game.save.custom[k]; return { ug: c.ug, unlock: c.glowUnlock }; }, carKey);
await page.evaluate(() => { window.game.weather.force = null; window.game.ui.open('garage'); });
await page.evaluate(() => document.querySelectorAll('style').forEach((s) => { if (s.textContent.includes('visibility:hidden!important')) s.remove(); }));
await page.waitForTimeout(2500);
await page.screenshot({ path: `ug-${pre}-${carKey}-garage.png` });
if (pre !== 'vorher') {
  await page.evaluate(() => window.game.ui.open('tuning')); await page.waitForTimeout(1200);
  await page.click('.cats button[data-area="optik"]'); await page.waitForTimeout(500);
  await page.click('[data-osub="extras"]'); await page.waitForTimeout(400);
  await page.click('[data-o="glow"]'); await page.waitForTimeout(1500);
  await page.screenshot({ path: `ug-${pre}-${carKey}-menue-tag.png` });
  await page.click('[data-ugdn="1"]'); await page.waitForTimeout(1200);
  await page.screenshot({ path: `ug-${pre}-${carKey}-menue-nacht.png` });
  await page.click('[data-ugm="dual"]'); await page.waitForTimeout(300);
  await page.click('[data-uga="b"]'); await page.click('[data-ugp="16722902"]'); await page.waitForTimeout(1200);   // Neonpink hinten
  await page.screenshot({ path: `ug-${pre}-${carKey}-menue-dual.png` });
  R.dirty = await page.evaluate(() => document.querySelector('#tubtn').textContent);
  await page.click('#tubtn'); await page.waitForTimeout(600);
  R.saved = await page.evaluate((k) => JSON.parse(localStorage.getItem('autobahn.save')).custom[k].ug, carKey);
  await page.click('[data-o="tint"]'); await page.waitForTimeout(500);
  R.nightReset = await page.evaluate(() => window.game.garage.night);
}
console.log(JSON.stringify({ mig, R, errors }));
await browser.close();
