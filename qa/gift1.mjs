// Geschenkcodes + Midnight Delivery: Eingabe, Fehlertexte, Gutschrift vor der Animation, Ablauf, Wiederaufnahme
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const R = {}, errors = [], calls = [];
let reply = { ok: false, reason: 'used' };
const shot = (page, n) => page.screenshot({ path: '/home/claude/work/ho/gc-' + n + '.png' });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
await page.route('**/rest/v1/**', async (r) => {
  const u = r.request().url(); const fn = u.split('/rpc/')[1] || u;
  calls.push(fn);
  if (/autobahn_redeem2/.test(u)) { calls.push(JSON.parse(r.request().postData() || '{}')); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) }); }
  if (/autobahn_my_gifts/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  return r.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
});
process.on('exit', () => {});
const dump = () => console.log(JSON.stringify({ R, errors }, null, 1));
const ready = () => page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
await page.goto('http://localhost:8765/?fix'); await ready();
// fertiges Profil herstellen (wie nach der Einrichtung)
await page.evaluate(() => { const s = window.game.save; s.profile.name = 'Mert'; s.profile.setup = true; s.coins = 1000; localStorage.setItem('autobahn.save', JSON.stringify(s)); });
await page.reload(); await ready(); await page.waitForTimeout(2500);
await page.evaluate(() => { document.querySelectorAll('#modal [data-close]').forEach((b) => b.click()); window.game.ui.open('settings'); });
await page.waitForTimeout(700);
await page.click('#setgift'); await page.waitForTimeout(500);
await page.fill('#gcode', 'vzlq9vx6tkhbaven'); await page.waitForTimeout(200);
R.format = await page.evaluate(() => [document.querySelector('#gcode').value, document.querySelector('#gredeem').disabled]);
await shot(page, '1-eingabe');
// Fehlertexte
const msgs = {};
for (const reason of ['used', 'expired', 'disabled', 'owned', 'rate', 'unknown']) {
  reply = { ok: false, reason };
  await page.click('#gredeem'); await page.waitForTimeout(400);
  msgs[reason] = await page.textContent('#gmsg');
}
R.msgs = msgs;
await shot(page, '2-fehler');
R.sentOwned = calls.filter((c) => typeof c === 'object').pop();
// Erfolg: Credits + Auto
reply = { ok: true, tx: 'tx-1', rewards: { coins: 25000, cars: ['chiron'] } };
await page.click('#gredeem');
await page.waitForSelector('#delivery', { timeout: 5000 });
R.creditedBefore = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('autobahn.save')); return [s.coins, s.cars.owned.includes('chiron'), s.gifts.applied, s.gifts.pending.length]; });
await page.waitForTimeout(500); await shot(page, '3-eingetroffen');
await page.waitForSelector('.dl-cards:not([hidden])', { timeout: 5000 }); await page.waitForTimeout(1200);
R.cards = await page.evaluate(() => [document.querySelectorAll('.dl-card').length, document.querySelector('.dl-h').textContent]);
await shot(page, '4-karten');
// Auto-Karte aufdecken (zweite Karte)
await page.evaluate(() => { const c = (i) => document.querySelector(`.dl-card[data-i="${i}"]`); c(1).click(); c(1).click(); c(0).click(); });   // mehrfaches Tippen
await page.waitForTimeout(1200); await shot(page, '5-aufdecken');
await page.waitForTimeout(3500); await shot(page, '6-tor');
await page.waitForSelector('.dl-hero:not([hidden])', { timeout: 45000 }).catch(async (e) => { await shot(page, '6b-fehlt'); dump(); throw e; }); await page.waitForTimeout(1400);
await shot(page, '7-hero');
R.hero = await page.textContent('.dl-hero h2');
await page.click('.dl-hero .dl-next'); await page.waitForTimeout(900);
R.prog = await page.textContent('.dl-prog');
await page.click('.dl-card[data-i="0"]');
await page.waitForSelector('.dl-coins .dl-next:not([hidden])', { timeout: 12000 }); await page.waitForTimeout(400);
R.amount = await page.textContent('.dl-amount'); R.bal = await page.textContent('.dl-bal');
await shot(page, '8-credits');
await page.click('.dl-coins .dl-next');
await page.waitForSelector('.dl-sum:not([hidden])', { timeout: 5000 }); await page.waitForTimeout(700);
await shot(page, '9-uebersicht');
R.sum = await page.evaluate(() => document.querySelector('.dl-sum').innerText.replace(/\s+/g, ' '));
await page.click('[data-drive="chiron"]'); await page.waitForTimeout(1500);
R.after = await page.evaluate(() => { const s = window.game.save; return [!!document.querySelector('#delivery'), s.cars.selected, s.gifts.pending.length, s.coins]; });
R.revealedCall = calls.includes('autobahn_gift_revealed');
// Wiederaufnahme nach Neustart: offene Lieferung (nur Credits) im Speicher
await page.evaluate(() => { const s = window.game.save; s.gifts.pending = [{ tx: 'tx-2', coins: 500000, cars: [], at: '' }]; s.gifts.applied.push('tx-2'); localStorage.setItem('autobahn.save', JSON.stringify(s)); });
const coinsBefore = await page.evaluate(() => window.game.save.coins);
await page.reload(); await ready();
await page.waitForSelector('#delivery', { timeout: 8000 }); await page.waitForTimeout(1500);
R.resume = await page.evaluate(() => [document.querySelector('.dl-h')?.textContent, window.game.save.coins]);
R.resumeNoDouble = R.resume[1] === coinsBefore;
await page.click('.dl-skip'); await page.waitForTimeout(800); await shot(page, '10-skip');
await page.click('[data-close-d]'); await page.waitForTimeout(800);
R.resumeDone = await page.evaluate(() => [!!document.querySelector('#delivery'), window.game.save.gifts.pending.length, window.renderer.info.memory.geometries, window.renderer.info.memory.textures]);
// gleiche Transaktion noch einmal → keine zweite Gutschrift
R.dupe = await page.evaluate(async () => { const v = new URL(document.querySelector('script[src*="main.js"]').src).searchParams.get('v'); const O = await import('/src/online.js?v=' + v); const s = window.game.save; const c = s.coins; const r = O.applyGift(s, 'tx-1', { coins: 25000, cars: [] }); return [r, s.coins === c]; });
console.log(JSON.stringify({ R, errors }, null, 1));
await browser.close();
