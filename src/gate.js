// Installations-Seite: Im Browser auf dem Handy muss Highway Overdose erst auf den Home-Bildschirm,
// danach startet es dort wie eine echte App (Vollbild, offline). Aufbau wie bei ArrowAway.
// In der installierten App (standalone) und in automatischen Tests erscheint die Seite nicht.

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
        ${step(1, 'Tippe unten auf <b>•••</b> oder auf das <b>Teilen</b>-Symbol', DOTS + SHARE)}
        ${step(2, 'Wähle <b>Teilen</b> und dann <b>Zum Home-Bildschirm</b> (evtl. nach unten scrollen)', PLUS)}
        ${step(3, 'Tippe oben rechts auf <b>Hinzufügen</b>')}
        ${step(4, 'Starte <b>Highway Overdose</b> vom Home-Bildschirm', APP)}
      </ol>
      <div class="ghint"><b>Link in WhatsApp, Instagram & Co. geöffnet?</b> Dann geht es dort nicht. Kopiere den Link und öffne ihn in <b>Safari</b>.</div>
      <button class="gbtn alt" id="gCopy">Link kopieren</button>`;
  } else if (isAndroid) {
    body = `<button class="gbtn" id="gInstall" ${deferred ? '' : 'hidden'}>App installieren</button>
      <ol class="gsteps">
        ${step(1, 'Tippe in Chrome oben rechts auf <b>⋮</b>', VERT)}
        ${step(2, 'Wähle <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b>', PLUS)}
        ${step(3, 'Bestätige mit <b>Installieren</b>')}
        ${step(4, 'Starte <b>Highway Overdose</b> vom Startbildschirm', APP)}
      </ol>
      ${inApp ? '<div class="ghint">Du bist in einer App wie Instagram oder WhatsApp. Öffne den Link zuerst in <b>Chrome</b>.</div>' : ''}
      <button class="gbtn alt" id="gCopy">Link kopieren</button>`;
  } else {
    body = `<div class="ghint">Highway Overdose ist fürs Handy gemacht. Öffne diesen Link auf deinem iPhone oder Android-Handy und füge das Spiel zum Home-Bildschirm hinzu.</div>
      <button class="gbtn alt" id="gCopy">Link kopieren</button>
      <button class="glink" id="gSkip">Trotzdem hier im Browser spielen</button>`;
  }
  const v = new URL(import.meta.url).searchParams.get('v') || '';
  if (!gate.querySelector('.gver') && v.length >= 12) {
    const b = document.createElement('div');
    b.className = 'gver';
    b.textContent = `Version ${v.slice(6, 8)}.${v.slice(4, 6)}. ${v.slice(8, 10)}:${v.slice(10, 12)}`;
    gate.appendChild(b);
  }
  gate.querySelector('.gin').innerHTML = `
    <img class="glogo" src="brand/logo.svg" alt="HIGHWAY OVERDOSE">
    <h2>Hol dir Highway Overdose</h2>
    <p class="glead">Füge das Spiel zu deinem Home-Bildschirm hinzu – dann startet es wie eine echte App, im Vollbild, mit Ton und auch ohne Internet.</p>
    ${body}`;
  const c = gate.querySelector('#gCopy');
  if (c) c.addEventListener('click', async () => {
    const url = location.href.split('#')[0].split('?')[0];
    try { await navigator.clipboard.writeText(url); c.textContent = 'Link kopiert ✓'; } catch { c.textContent = url; }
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
    <h2>Geschafft!</h2><p class="glead">Highway Overdose ist jetzt auf deinem Startbildschirm. Öffne es dort, um zu spielen.</p>`;
}

if (!standalone && !navigator.webdriver) {
  const gate = document.createElement('div');
  gate.id = 'gate';
  gate.innerHTML = '<div class="gin"></div>';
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
