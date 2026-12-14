// Menü im Leerlauf (Leiste unten, Vollbild-Seiten) und Ergebnis-Karte nach der Runde.
import { ACTIONS } from './scoring.js?v=20261214204810';
import { CARS } from './garage.js?v=20261214204810';

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const km = (m) => (m / 1000).toFixed(1).replace('.', ',');

const ICON = {
  garage: '<path d="M3 11.5 12 5l9 6.5"/><path d="M5 10v9h14v-9"/><path d="M8 19v-3.5c0-.6.4-1 1-1h6c.6 0 1 .4 1 1V19"/><path d="M8.5 14.5l1-2.5h5l1 2.5"/>',
  shop: '<path d="M4 8h16l-1.2 11.2a1 1 0 0 1-1 .8H6.2a1 1 0 0 1-1-.8z"/><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3"/>',
  liste: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/><path d="M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
};
const svg = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
export const COIN = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#F2C230"/><circle cx="10" cy="10" r="6.4" fill="none" stroke="#B8860B" stroke-width="1.4"/><path d="M8.2 7.2h3.2M8.2 12.8h3.2M9.8 7.2v5.6" stroke="#8a6408" stroke-width="1.5" stroke-linecap="round"/></svg>';

// Shop-Artikel laut Konzept (kaufen kommt in Etappe 5)
const SHOP = [
  ['Lackfarben', 200, 'Neue Farbe für dein Auto'], ['Felgen', 300, 'Andere Felgen'],
  ['Scheibentönung', 400, 'Dunkle Scheiben'], ['Unterbodenbeleuchtung', 800, 'Leuchtet nachts unter dem Auto'],
];

export function createUI(stage, save, { onSettings, onClose, onOpen, sound, garage }) {
  const $ = (s) => stage.querySelector(s);
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  // ---------- Leerlauf: Rekord und Münzen unter dem Logo ----------
  const info = el(`<div id="idleinfo">
      <div class="plate"><span class="pk">Rekord</span><span class="pv" id="ibest">0</span></div>
      <div class="plate"><span class="pv">${COIN}<span id="icoins">0</span></span></div>
    </div>`);
  $('#title').appendChild(info);

  // ---------- Leiste unten ----------
  const bar = el(`<nav id="menubar" data-ui>
      <button data-sheet="garage">${svg('garage')}<span>Garage</span></button>
      <button data-sheet="shop">${svg('shop')}<span>Shop</span></button>
      <button data-sheet="liste">${svg('liste')}<span>Bestenliste</span></button>
      <button data-sheet="settings">${svg('settings')}<span>Einstellungen</span></button>
    </nav>`);
  stage.appendChild(bar);

  // ---------- Vollbild-Seiten ----------
  const screen = el(`<div id="screen" data-ui>
      <header>
        <h2 id="screentitle"></h2>
        <div class="plate hc">${COIN}<span id="scoins">0</span></div>
        <button class="x" aria-label="Schließen">${svg('close', 24)}</button>
      </header>
      <div id="screenbody"></div>
    </div>`);
  stage.appendChild(screen);
  let openName = null;
  let carIndex = 0;

  const screens = {
    garage: {
      title: 'Garage',
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="carpanel">
            <div class="cardots">${CARS.map((_, i) => `<i data-i="${i}"></i>`).join('')}</div>
            <div class="carrow">
              <button class="arrow l" aria-label="Voriges Auto">${svg('left', 26)}</button>
              <div class="carname" id="carname"></div>
              <button class="arrow r" aria-label="Nächstes Auto">${svg('right', 26)}</button>
            </div>
            <div class="carinfo" id="carinfo"></div>
            <button class="carbtn" id="carbtn" disabled></button>
          </div>`;
      },
      bind(body) {
        const show = (i, dir) => {
          carIndex = (i + CARS.length) % CARS.length;
          const c = CARS[carIndex];
          garage.show(carIndex, dir);
          body.querySelectorAll('.cardots i').forEach((d, k) => d.classList.toggle('on', k === carIndex));
          body.querySelector('#carname').textContent = c.name;
          const own = c.price === 0;
          const missing = Math.max(0, c.price - save.coins);
          body.querySelector('#carinfo').innerHTML = own
            ? 'Dein Auto'
            : `${COIN}${fmt(c.price)}<span class="sep"></span>${missing > 0 ? `noch ${fmt(missing)} Münzen` : 'genug Münzen'}`;
          const btn = body.querySelector('#carbtn');
          btn.innerHTML = own ? 'Ausgewählt' : `${svg('lock', 18)}Kaufen ab Etappe 5`;
          btn.classList.toggle('own', own);
        };
        body.querySelector('.arrow.l').addEventListener('click', () => { show(carIndex - 1, -1); sound.play('tap', { gain: 0.5 }); });
        body.querySelector('.arrow.r').addEventListener('click', () => { show(carIndex + 1, 1); sound.play('tap', { gain: 0.5 }); });
        // Ziehen dreht das Auto
        const st = body.querySelector('#carstage');
        let px = null;
        st.addEventListener('pointerdown', (e) => { px = e.clientX; garage.dragging = true; try { st.setPointerCapture(e.pointerId); } catch { /* egal */ } });
        st.addEventListener('pointermove', (e) => { if (px === null) return; const d = e.clientX - px; px = e.clientX; garage.drag(d); });
        const up = () => { if (px === null) return; px = null; garage.dragging = false; };
        st.addEventListener('pointerup', up);
        st.addEventListener('pointercancel', up);
        show(carIndex, 1);
      },
    },
    shop: {
      title: 'Shop',
      body() {
        return `<div class="scroll"><p class="note">Optik für dein Auto. Kaufen kommt mit der nächsten Etappe.</p>
          <ul class="rows">${SHOP.map(([n, p, d]) => `<li><span class="rn">${n}</span><span class="rv">${COIN}${fmt(p)}</span><span class="rs">${d}</span></li>`).join('')}</ul></div>`;
      },
    },
    liste: {
      title: 'Bestenliste',
      body() {
        const runs = save.runs;
        const rows = runs.length
          ? runs.map((r, i) => `<li><span class="rk">${i + 1}</span><span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km).replace('.', ',')} km</span></li>`).join('')
          : '<li class="empty">Noch keine Runde gefahren</li>';
        return `<div class="scroll"><p class="note">Deine besten Runden auf diesem Handy. Die Online-Liste mit deinen Freunden kommt in Etappe 6.</p>
          <ol class="rows ranks">${rows}</ol></div>`;
      },
    },
    settings: {
      title: 'Einstellungen',
      body() {
        const s = save.settings;
        return `<div class="scroll"><div class="set">
            <label for="setsound">Sound <output id="setsoundv">${s.sound} %</output></label>
            <input id="setsound" type="range" min="0" max="100" step="5" value="${s.sound}">
          </div>
          <div class="set row">
            <span>Vibration</span>
            <button id="setvib" class="toggle" role="switch" aria-checked="${s.vibration}"><i></i></button>
          </div>
          ${sound.ready ? '' : '<p class="note">Die Geräusche kommen noch dazu.</p>'}</div>`;
      },
      bind(body) {
        const r = body.querySelector('#setsound');
        r.addEventListener('input', () => {
          save.settings.sound = Number(r.value);
          body.querySelector('#setsoundv').textContent = `${r.value} %`;
          onSettings();
        });
        const v = body.querySelector('#setvib');
        v.addEventListener('click', () => {
          save.settings.vibration = !save.settings.vibration;
          v.setAttribute('aria-checked', String(save.settings.vibration));
          onSettings();
          if (save.settings.vibration && navigator.vibrate) navigator.vibrate(30);
        });
      },
    },
  };

  function open(name) {
    const s = screens[name];
    openName = name;
    screen.className = `open s-${name}`;
    screen.querySelector('.hc').hidden = !(name === 'garage' || name === 'shop');
    stage.classList.add('menu');
    $('#screentitle').textContent = s.title;
    $('#scoins').textContent = fmt(save.coins);
    const body = $('#screenbody');
    body.innerHTML = s.body();
    onOpen(name);
    if (s.bind) s.bind(body);
    bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sheet === name));
  }
  function close() {
    if (!openName) return;
    openName = null;
    screen.className = '';
    stage.classList.remove('menu');
    $('#screenbody').innerHTML = '';
    bar.querySelectorAll('button').forEach((b) => b.classList.remove('on'));
    onClose();
  }
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-sheet]');
    if (!b) return;
    if (openName === b.dataset.sheet) close(); else open(b.dataset.sheet);
  });
  screen.querySelector('.x').addEventListener('click', close);

  // ---------- Ergebnis-Karte ----------
  const card = el(`<div id="result" data-ui>
      <div class="card">
        <div class="rt" id="rtitle">Crash</div>
        <div class="rscore"><span id="rscore">0</span><span class="ru">Punkte</span></div>
        <div class="rrec" id="rrec"></div>
        <ul class="rlist" id="rlist"></ul>
        <div class="rfoot">
          <div class="rcoins">${COIN}<span id="rcoins">+0</span></div>
          <div class="rdist" id="rdist">0,0 km</div>
        </div>
      </div>
      <div class="rhint">Tippen zum Weiterfahren</div>
    </div>`);
  stage.appendChild(card);
  let cardShownAt = 0, countAnim = 0, onContinue = null;

  function showResult({ title, score, meters, stats, earned, distPts, coins, record, best, chase }, cont) {
    onContinue = cont;
    $('#rtitle').textContent = title;
    $('#rtitle').classList.toggle('police', chase);
    $('#rrec').innerHTML = record ? '<span class="new">Neuer Rekord</span>' : `Rekord ${fmt(best)}`;
    const rows = Object.keys(earned)
      .filter((k) => k !== 'meister' || earned[k] > 0)
      .sort((a, b) => earned[b] - earned[a])
      .map((k) => [ACTIONS[k].label, stats[k], earned[k]]);
    const shown = rows.slice(0, 6);
    const rest = rows.slice(6).reduce((a, r) => a + r[2], 0);
    let html = shown.map(([l, n, p], i) => `<li style="--i:${i}"><span class="ln">${l}${n > 1 ? ` <em>×${n}</em>` : ''}</span><span class="lp">${fmt(p)}</span></li>`).join('');
    if (rest > 0) html += `<li style="--i:${shown.length}"><span class="ln">Weitere Aktionen</span><span class="lp">${fmt(rest)}</span></li>`;
    html += `<li style="--i:${shown.length + (rest > 0 ? 1 : 0)}"><span class="ln">Strecke</span><span class="lp">${fmt(distPts)}</span></li>`;
    $('#rlist').innerHTML = html;
    $('#rcoins').textContent = `+${fmt(coins)}`;
    $('#rdist').textContent = `${km(meters)} km`;
    card.classList.add('show');
    cardShownAt = performance.now();
    // Punktzahl schnell hochzählen
    const t0 = performance.now();
    cancelAnimationFrame(countAnim);
    const tick = () => {
      const k = Math.min(1, (performance.now() - t0) / 700);
      $('#rscore').textContent = fmt(score * (1 - Math.pow(1 - k, 3)));
      if (k < 1) countAnim = requestAnimationFrame(tick);
    };
    tick();
  }
  function hideResult() { card.classList.remove('show'); }
  card.addEventListener('click', () => {
    if (performance.now() - cardShownAt < 600 || !onContinue) return;   // nicht versehentlich wegtippen
    const f = onContinue; onContinue = null;
    f();
  });

  function showIdle(on) {
    bar.classList.toggle('show', on);
    if (!on) close();
  }
  function refresh() {
    $('#ibest').textContent = fmt(save.best);
    $('#icoins').textContent = fmt(save.coins);
  }
  refresh();

  return { showIdle, refresh, showResult, hideResult, close, get screen() { return openName; }, get sheetOpen() { return !!openName; }, get resultOpen() { return card.classList.contains('show'); } };
}
