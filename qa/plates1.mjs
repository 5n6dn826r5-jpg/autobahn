import { chromium } from 'playwright';
import fs from 'fs';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.route('**/rest/v1/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
await page.addInitScript(() => { if (!localStorage.getItem('autobahn.save')) localStorage.setItem('autobahn.save', JSON.stringify({ v: 4, coins: 20000, cars: { owned: ['golf', 'e60'], selected: 'e60' }, plate: { country: 'D', code: 'GE', letters: 'MT', number: '2006' }, career: { meters: 50000, carMeters: {} } })); });
await page.goto('http://localhost:8765/?fix');
await page.waitForFunction(() => window.game && window.renderer?.info.render.calls > 0, null, { timeout: 90000 });
await page.waitForTimeout(1500);
const R = await page.evaluate(async (V) => {
  const C = await import('/src/platecore.js?v=' + V);
  const out = { checks: {} };
  const rows = [];
  for (const iso of ['DE', 'NL', 'CH', 'LI', 'TR', 'AT', 'GB']) {
    const prof = await C.loadProfile(iso);
    for (const side of ['rear', 'front']) for (const v of (side === 'rear' ? prof.rear : prof.front)) {
      const p = C.randomOf(prof, { [side]: v.id, rear: side === 'rear' ? v.id : undefined, front: side === 'front' ? v.id : undefined });
      p[side] = v.id;
      await C.whenReady(p);
      const cv = document.createElement('canvas'); cv.width = 520;
      const sz = C.drawPlateSide(cv, p, side);
      rows.push({ cv, label: iso + ' ' + side + ' ' + v.id + ' ' + C.plateText(p) + (sz ? ' ' + sz.w + 'x' + sz.h : ' -'), err: C.validate(prof, p) });
    }
    // Regeln: Zufall 200x gültig
    let bad = 0; for (let i = 0; i < 200; i++) if (C.validate(prof, C.randomOf(prof))) bad++;
    out.checks[iso] = { badRandom: bad, example: C.validate(prof, { iso, f: prof.example }) || 'ok' };
  }
  // DE Regeln
  const de = C.profileSync('DE');
  out.de = ['GE|MT|2006', 'HER|MT|60', 'B|V|10', 'M|AB|1234', 'GE|SS|1', 'GE|AB|0123', 'GEX|AB|1', 'HER|AB|1234'].map((s) => { const [code, letters, number] = s.split('|'); return s + ' → ' + (C.validate(de, { iso: 'DE', f: { code, letters, number } }) || 'ok'); });
  out.keyDE = C.plateKey(C.normalizePlate({ country: 'D', code: 'GE', letters: 'MT', number: '2006' }));
  out.migNL = JSON.stringify(C.migratePlate({ country: 'NL', code: 'GE', letters: 'MT', number: '60' }));
  // Kontaktbogen
  const big = document.createElement('canvas'); big.width = 1100; big.height = rows.length * 130 + 20;
  const g = big.getContext('2d'); g.fillStyle = '#30343a'; g.fillRect(0, 0, big.width, big.height);
  rows.forEach((r, i) => { const s = Math.min(500 / r.cv.width, 110 / r.cv.height); g.drawImage(r.cv, 10, 10 + i * 130, r.cv.width * s, r.cv.height * s); g.fillStyle = r.err ? '#f66' : '#fff'; g.font = '16px sans-serif'; g.fillText(r.label + (r.err ? ' FEHLER ' + r.err : ''), 530, 60 + i * 130); });
  out.img = big.toDataURL('image/jpeg', 0.85);
  return out;
}, '20261216204949');
fs.writeFileSync('/home/claude/work/ho/plates1.jpg', Buffer.from(R.img.split(',')[1], 'base64')); delete R.img;
// Menü
await page.evaluate(() => { document.querySelector('#modal')?.classList.remove('show'); window.game.ui.open('plate'); });
await page.waitForTimeout(1800);
await page.screenshot({ path: '/home/claude/work/ho/pmenu.png' });
await page.click('#pcountry'); await page.waitForTimeout(400);
await page.fill('#csearch', 'FL'); await page.waitForTimeout(300);
R.firstHit = await page.evaluate(() => document.querySelector('#clist .crow b')?.textContent);
await page.screenshot({ path: '/home/claude/work/ho/ppick.png' });
await page.click('#clist .crow'); await page.waitForTimeout(1500);
await page.screenshot({ path: '/home/claude/work/ho/pli.png' });
R.carPlate = await page.evaluate(() => { const c = window.game.garage.car; return c && c.plate ? { iso: c.plate.value.iso, rear: c.plate.rear.mesh.scale.toArray().map((x) => +x.toFixed(3)), front: c.plate.front && c.plate.front.group.visible ? c.plate.front.mesh.scale.toArray().map((x) => +x.toFixed(3)) : null } : null; });
console.log(JSON.stringify({ R, errors }, null, 1));
await browser.close();
