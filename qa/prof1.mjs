import { chromium } from 'playwright';
import fs from 'fs';
const V = '20261216210719';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const R = {}, errors = [];
async function newPage(save, vp = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));   // Server ohne Update / offline-ähnlich
  await page.addInitScript((s) => { if (s && !localStorage.getItem('autobahn.save')) localStorage.setItem('autobahn.save', JSON.stringify(s)); }, save);
  await page.goto('http://localhost:8765/?fix');
  await page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
  return page;
}
const shot = (page, n) => page.screenshot({ path: '/home/claude/work/ho/pf-' + n + '.png' });
// ---------- neuer Spieler
let page = await newPage(null);
await page.waitForSelector('#onboard', { timeout: 15000 }); R.t1 = 'Einrichtung erscheint';
await page.waitForTimeout(600); await shot(page, '1');
R.t2 = await page.evaluate(() => document.querySelector('#obnext').disabled);
await page.fill('#obname', 'Me'); R.t2b = await page.evaluate(() => [document.querySelector('#obnext').disabled, document.querySelector('#obmsg').textContent]);
await page.fill('#obname', 'Mert Topaloglu'); R.t3 = await page.evaluate(() => [document.querySelector('#obnext').disabled, document.querySelector('.ob-av text')?.textContent, document.querySelector('#obcount').textContent]);
await page.click('.ob-av'); await page.waitForTimeout(400); await shot(page, '1b-avatare'); await page.click('.avopt[data-av="av:helm-red"]'); await page.waitForTimeout(300);
await page.click('#obnext'); await page.waitForTimeout(1500);
R.t4 = await page.evaluate(() => [document.querySelector('#psave').disabled, document.querySelector('#perr').textContent]);
await shot(page, '2');
// Abbruch im zweiten Schritt (T20): neu laden
await page.reload(); await page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
await page.waitForSelector('#onboard', { timeout: 15000 }); R.t20 = await page.evaluate(() => !window.game.save.profile.setup);
await page.fill('#obname', 'Mert'); await page.click('#obnext'); await page.waitForTimeout(1500);
await page.fill('#pf-code', 'GE'); await page.fill('#pf-letters', 'MT'); await page.fill('#pf-number', '2006'); await page.waitForTimeout(800);
R.plateOk = await page.evaluate(() => [document.querySelector('#psave').disabled, document.querySelector('#perr').textContent, document.querySelector('#psave').textContent]);
await page.click('#psave'); await page.waitForTimeout(1200); await shot(page, '3');
R.coinsBefore = await page.evaluate(() => window.game.save.coins);
await page.click('#obgo'); await page.waitForTimeout(700); await shot(page, '4-welcome'); await page.waitForTimeout(2100); await shot(page, '4b-welcome');
await page.waitForTimeout(3500);
R.t5 = await page.evaluate(() => { const s = window.game.save; return { setup: s.profile.setup, coins: s.coins, changes: s.profile.plateChanges, plate: s.plate.code + s.plate.letters + s.plate.number, id: s.profile.driverId, created: !!s.profile.createdAt, onboard: !!document.querySelector('#onboard') }; });
await shot(page, '5-menu');
// Logik: Preisstaffel, Abbruch, gleiches Kennzeichen, zu wenig Credits, Fehler beim Speichern
R.logic = await page.evaluate(async (V) => {
  const P = await import('/src/profile.js?v=' + V); const s = window.game.save; const out = {};
  const NL = (n) => ({ iso: 'NL', f: { serial: n } });
  s.coins = 100000;
  const costs = [];
  for (const n of ['GBB01B', 'GBB02B', 'GBB03B', 'GBB04B', 'GBB05B', 'GBB06B']) { const before = s.coins; const r = P.changePersonalPlate(s, NL(n)); costs.push(before - s.coins); }
  out.costs = costs; out.count = s.profile.plateChanges;
  const c0 = s.coins; out.same = P.changePersonalPlate(s, NL('GBB06B')).cost; out.sameCoins = s.coins === c0;
  out.formatOnly = P.changePersonalPlate(s, { ...NL('GBB06B'), rear: 'sq' }).cost;
  s.coins = 7500; const r = P.changePersonalPlate(s, NL('GBB07B')); out.poor = [r.ok, r.msg, s.coins, s.profile.plateChanges];
  s.coins = 50000; const orig = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('voll'); };
  const plateBefore = JSON.stringify(s.plate); const r2 = P.changePersonalPlate(s, NL('GBB08B')); Storage.prototype.setItem = orig;
  out.fail = [r2.ok, s.coins, JSON.stringify(s.plate) === plateBefore, s.profile.plateChanges];
  out.names = ['ab', '   ', 'Admin', 'Mert_99', 'A​B', 'Ölçek', '<b>x</b>', 'Mert Topaloglu'].map((n) => n + ' → ' + (P.validName(n) || 'ok'));
  out.cost7 = P.nextPlateCost(6); out.cost20 = P.nextPlateCost(19);
  return out;
}, V);
// Bestätigungsfenster (UI) und doppeltes Tippen
await page.evaluate(() => { window.game.save.coins = 40000; window.game.ui.open('plate'); }); await page.waitForTimeout(1500);
await page.evaluate(() => { const i = document.querySelector('#pf-serial'); i.value = 'GBB09B'; i.dispatchEvent(new Event('input')); }); await page.waitForTimeout(600);
await page.click('#psave'); await page.waitForTimeout(700); await shot(page, '6-bestaetigung');
const before = await page.evaluate(() => [window.game.save.coins, window.game.save.profile.plateChanges]);
await page.evaluate(() => { const b = document.querySelector('#pcyes'); b.click(); b.click(); b.click(); }); await page.waitForTimeout(800);
R.t17 = { before, after: await page.evaluate(() => [window.game.save.coins, window.game.save.profile.plateChanges, window.game.save.plate.f.serial]) };
// Fahrzeugwechsel und Neustart
await page.evaluate(() => { const s = window.game.save; s.cars.owned.push('e60'); s.cars.selected = 'e60'; });
R.t13 = await page.evaluate(async (V) => { const T = await import('/src/tuning.js?v=' + V); return T.plateOf(window.game.save, 'e60').f.serial; }, V);
await page.evaluate(() => window.game.ui.close && window.game.ui.close());
await page.reload(); await page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 }); await page.waitForTimeout(2500);
R.t15 = await page.evaluate(() => { const s = window.game.save; return { onboard: !!document.querySelector('#onboard'), setup: s.profile.setup, changes: s.profile.plateChanges, name: s.profile.name, id: s.profile.driverId }; });
await page.evaluate(() => window.game.ui.open('profil')); await page.waitForTimeout(1500); await shot(page, '7-profil');
// ---------- bestehender Spieler mit zwei Kennzeichen
const old = { v: 4, coins: 32000, best: 12345, cars: { owned: ['golf', 'e60', 'rs6'], selected: 'e60' }, plate: { country: 'D', code: 'GE', letters: 'MT', number: '2006' },
  profile: { pid: '11111111-2222-3333-4444-555555555555', name: 'Mert', avatar: '' }, tuning: { rs6: { plateBought: true, plate: { country: 'D', code: 'HER', letters: 'MT', number: '60' } } },
  stats: { meters: 250000, runs: 40 }, career: { meters: 250000, carMeters: { e60: 150000 } } };
const p2 = await newPage(old);
await p2.waitForSelector('#onboard', { timeout: 15000 });
R.t16 = await p2.evaluate(() => { const s = window.game.save; return { coins: s.coins, cars: s.cars.owned.join(','), best: s.best, km: s.stats.meters, name: document.querySelector('#obname').value, rs6plate: !!s.tuning.rs6.plate }; });
await p2.click('#obnext'); await p2.waitForTimeout(1500);
R.cands = await p2.evaluate(() => [...document.querySelectorAll('.ob-cands button')].map((b) => b.textContent));
await p2.screenshot({ path: '/home/claude/work/ho/pf-8-bestand.png' });
// kleiner Bildschirm
const p3 = await newPage(null, { width: 360, height: 640 }); await p3.waitForSelector('#onboard', { timeout: 15000 }); await p3.waitForTimeout(600);
await p3.screenshot({ path: '/home/claude/work/ho/pf-9-klein.png' });
console.log(JSON.stringify({ R, errors }, null, 1));
await browser.close();
