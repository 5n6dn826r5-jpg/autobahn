// Installations-Seite: Im Browser auf dem Handy muss Highway Overdose erst auf den Home-Bildschirm,
// danach startet es dort wie eine echte App (Vollbild, offline). Aufbau wie bei ArrowAway.
// In der installierten App (standalone) und in automatischen Tests erscheint die Seite nicht.
import { t, th, datum, uhrzeit, sprachInfo, beiWechsel } from './i18n.js?v=20261230014131';

const ua = navigator.userAgent;
const standalone = matchMedia('(display-mode: standalone)').matches
  || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true
  || /HighwayOverdoseApp/.test(ua);   // Android-App (Capacitor-Hülle)
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(ua);
const inApp = /Instagram|FBAN|FBAV|Snapchat|TikTok|musical_ly|WhatsApp|Line\//i.test(ua);

const SHARE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const DOTS = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="19" cy="12" r="2" fill="currentColor"/></svg>';
const VERT = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="5" r="2" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="currentColor"/><circle cx="12" cy="19" r="2" fill="currentColor"/></svg>';
const PLUS = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 8v8M8 12h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const APP = '<img class="ic app" src="icons/ho-apple-touch-icon.png" alt="">';
const step = (n, txt, ic = '') => `<li><span class="n">${n}</span><span class="t">${txt}</span><span class="i">${ic}</span></li>`;

let deferred = null;

function render(gate) {
  let body = '';
  if (isIOS) {
    body = `<ol class="gsteps">
        ${step(1, th('install.ios.tapShare'), DOTS + SHARE)}
        ${step(2, th('install.ios.addToHome'), PLUS)}
        ${step(3, th('install.ios.add'))}
        ${step(4, th('install.ios.start'), APP)}
      </ol>
      <div class="ghint">${th('install.ios.inAppHint')}</div>
      <button class="gbtn alt" id="gCopy">${th('install.copyLink')}</button>`;
  } else if (isAndroid) {
    body = `<button class="gbtn" id="gInstall" ${deferred ? '' : 'hidden'}>${th('install.android.install')}</button>
      <ol class="gsteps">
        ${step(1, th('install.android.tapMenu'), VERT)}
        ${step(2, th('install.android.addToHome'), PLUS)}
        ${step(3, th('install.android.confirm'))}
        ${step(4, th('install.android.start'), APP)}
      </ol>
      ${inApp ? `<div class="ghint">${th('install.android.inAppHint')}</div>` : ''}
      <button class="gbtn alt" id="gCopy">${th('install.copyLink')}</button>`;
  } else {
    body = `<div class="ghint">${th('install.desktopHint')}</div>
      <button class="gbtn alt" id="gCopy">${th('install.copyLink')}</button>
      <button class="glink" id="gSkip">${th('install.playHere')}</button>`;
  }
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  if (!gate.querySelector('.gver') && v.length >= 12) {
    const b = document.createElement('div');
    b.className = 'gver';
    const am = new Date(+v.slice(0, 4), +v.slice(4, 6) - 1, +v.slice(6, 8), +v.slice(8, 10), +v.slice(10, 12));
    b.textContent = t('install.version', { date: () => datum(am, { day: '2-digit', month: '2-digit' }), time: () => uhrzeit(am) });
    gate.appendChild(b);
  }
  gate.querySelector('.gin').innerHTML = `
    <img class="glogo" src="brand/logo.svg" alt="HIGHWAY OVERDOSE">
    <h2>${th('install.title')}</h2>
    <p class="glead">${th('install.lead')}</p>
    ${body}`;
  const c = gate.querySelector('#gCopy');
  if (c) c.addEventListener('click', async () => {
    const url = location.href.split('#')[0].split('?')[0];
    try { await navigator.clipboard.writeText(url); c.textContent = t('install.linkCopied'); } catch { c.textContent = url; }
  });
  const i = gate.querySelector('#gInstall');
  if (i) i.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    const r = await deferred.userChoice;
    deferred = null;
    if (r.outcome === 'accepted') done(gate);
  });
  const k = gate.querySelector('#gSkip');
  if (k) k.addEventListener('click', () => { gate.remove(); document.documentElement.classList.remove('gated'); });
  if (isIOS && !gate.querySelector('.gptr')) {
    const pt = document.createElement('div');
    pt.className = 'gptr';
    pt.innerHTML = '<svg viewBox="0 0 24 24" width="46" height="46" aria-hidden="true"><path d="M12 3v16M5 13l7 7 7-7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    gate.appendChild(pt);
  }
}

function done(gate) {
  gate.querySelector('.gin').innerHTML = `<img class="glogo" src="brand/logo.svg" alt="HIGHWAY OVERDOSE">
    <h2>${th('install.done.title')}</h2><p class="glead">${th('install.done.text')}</p>`;
}

if (!standalone && !navigator.webdriver) {
  const gate = document.createElement('div');
  gate.id = 'gate';
  // Sprachwahl: das Spiel lädt hinter dieser Seite schon und öffnet auf dieses Zeichen seine Sprachauswahl (sprachmenue.js)
  gate.innerHTML = `<button type="button" class="glang" data-t-label="language.setting" aria-label="${th('language.setting')}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3z"/></svg><b translate="no">${sprachInfo().z}</b></button><div class="gin"></div>`;
  const gl = gate.querySelector('.glang');
  gl.addEventListener('click', () => { globalThis.__sprachwunsch = true; dispatchEvent(new Event('ho-sprache')); });
  beiWechsel(() => { gl.querySelector('b').textContent = sprachInfo().z; });
  document.body.appendChild(gate);
  document.documentElement.classList.add('gated');
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
    const i = gate.querySelector('#gInstall');
    if (i) i.hidden = false;
  });
  addEventListener('appinstalled', () => done(gate));
  render(gate);
}
