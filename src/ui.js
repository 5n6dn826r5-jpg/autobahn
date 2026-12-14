// Menü im Leerlauf (Leiste unten, Vollbild-Seiten) und Ergebnis-Karte nach der Runde.
import { ACTIONS } from './scoring.js?v=20261214230054';
import { CARS } from './garage.js?v=20261214230054';
import { SHOP_CATS, optionOf } from './custom.js?v=20261214230054';
import { customFor, selOf, writeSave } from './save.js?v=20261214230054';
import { COUNTRIES, drawPlate, checkPlate } from './plates.js?v=20261214230054';
import { NITRO } from './config.js?v=20261214230054';

const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const km = (m) => (m / 1000).toFixed(1).replace('.', ',');

const ICON = {
  garage: '<path d="M3 11.5 12 5l9 6.5"/><path d="M5 10v9h14v-9"/><path d="M8 19v-3.5c0-.6.4-1 1-1h6c.6 0 1 .4 1 1V19"/><path d="M8.5 14.5l1-2.5h5l1 2.5"/>',
  shop: '<path d="M4 8h16l-1.2 11.2a1 1 0 0 1-1 .8H6.2a1 1 0 0 1-1-.8z"/><path d="M8.5 10V7a3.5 3.5 0 0 1 7 0v3"/>',
  liste: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4v1.5A3.5 3.5 0 0 0 7.5 11"/><path d="M17 6h3v1.5a3.5 3.5 0 0 1-3.5 3.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.2"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plate: '<rect x="2.5" y="7.5" width="19" height="9" rx="1.6"/><path d="M6 7.5v9"/><path d="M9 12h2.5M14 12h4"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  right: '<path d="M9 5l7 7-7 7"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
};
const svg = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
export const COIN = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#F2C230"/><circle cx="10" cy="10" r="6.4" fill="none" stroke="#B8860B" stroke-width="1.4"/><path d="M8.2 7.2h3.2M8.2 12.8h3.2M9.8 7.2v5.6" stroke="#8a6408" stroke-width="1.5" stroke-linecap="round"/></svg>';

export function createUI(stage, save, { onSettings, onClose, onOpen, onCar, sound, garage }) {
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
      <button data-sheet="plate">${svg('plate')}<span>Kennzeichen</span></button>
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

  // Ziehen dreht das Auto in der 3D-Vorschau
  function dragRotate(st) {
    let px = null;
    st.addEventListener('pointerdown', (e) => { px = e.clientX; garage.dragging = true; try { st.setPointerCapture(e.pointerId); } catch { /* egal */ } });
    st.addEventListener('pointermove', (e) => { if (px === null) return; const d = e.clientX - px; px = e.clientX; garage.drag(d); });
    const up = () => { if (px === null) return; px = null; garage.dragging = false; };
    st.addEventListener('pointerup', up);
    st.addEventListener('pointercancel', up);
  }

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
            <div class="carspec" id="carspec"></div>
            <div class="carinfo" id="carinfo"></div>
            <button class="carbtn" id="carbtn"></button>
          </div>`;
      },
      bind(body) {
        const btn = body.querySelector('#carbtn');
        const show = (i, dir) => {
          carIndex = (i + CARS.length) % CARS.length;
          const c = CARS[carIndex];
          garage.show(carIndex, dir, selOf(customFor(save, c.key, c.paint)), save.plate);
          body.querySelectorAll('.cardots i').forEach((d, k) => d.classList.toggle('on', k === carIndex));
          body.querySelector('#carname').textContent = c.name;
          const dec = (n) => String(n).replace('.', ',');
          body.querySelector('#carspec').innerHTML = `<span class="cv">${c.variant}</span>`
            + `<span class="cs"><b>${c.ps}</b> PS</span><span class="cs"><b>${dec(c.t100)}</b> s auf 100</span><span class="cs"><b>${c.vmax}</b> km/h</span>`;
          const own = save.cars.owned.includes(c.key);
          const sel = save.cars.selected === c.key;
          const missing = Math.max(0, c.price - save.coins);
          body.querySelector('#carinfo').innerHTML = own
            ? (sel ? 'Dein Auto' : 'Gekauft')
            : `${COIN}${fmt(c.price)}<span class="sep"></span>${missing > 0 ? `noch ${fmt(missing)} Münzen` : 'genug Münzen'}`;
          btn.className = 'carbtn';
          btn.disabled = false;
          if (own && sel) { btn.textContent = 'Ausgewählt'; btn.classList.add('own'); btn.disabled = true; }
          else if (own) { btn.textContent = 'Fahren'; btn.classList.add('go'); }
          else if (!c.model) { btn.innerHTML = `${svg('lock', 18)}Modell kommt noch`; btn.disabled = true; }
          else if (missing > 0) { btn.innerHTML = `${svg('lock', 18)}${COIN}${fmt(c.price)}`; btn.disabled = true; }
          else { btn.innerHTML = `Kaufen ${COIN}${fmt(c.price)}`; btn.classList.add('buy'); }
        };
        btn.addEventListener('click', () => {
          const c = CARS[carIndex];
          if (!save.cars.owned.includes(c.key)) {
            if (save.coins < c.price || !c.model) return;
            save.coins -= c.price;
            save.cars.owned.push(c.key);
            sound.play('coins');
          } else sound.play('tap', { gain: 0.6 });
          save.cars.selected = c.key;
          writeSave(save);
          refresh();
          onCar();
          show(carIndex, 0);
        });
        body.querySelector('.arrow.l').addEventListener('click', () => { show(carIndex - 1, -1); sound.play('tap', { gain: 0.5 }); });
        body.querySelector('.arrow.r').addEventListener('click', () => { show(carIndex + 1, 1); sound.play('tap', { gain: 0.5 }); });
        dragRotate(body.querySelector('#carstage'));
        carIndex = Math.max(0, CARS.findIndex((c) => c.key === save.cars.selected));
        show(carIndex, 1);
      },
    },
    shop: {
      title: 'Shop',
      body() {
        return `<div class="stagearea" id="carstage"></div>
          <div class="carpanel shoppanel">
            <div class="cats" role="tablist">${SHOP_CATS.map((c) => `<button role="tab" data-cat="${c.key}">${c.name}</button>`).join('')}<button role="tab" data-cat="nitro" class="ncat">Nitro</button></div>
            <div class="swatches" id="swatches"></div>
            <div class="carname small" id="optname"></div>
            <button class="carbtn" id="shopbtn"></button>
          </div>`;
      },
      bind(body) {
        const car = CARS.find((c) => c.key === save.cars.selected) || CARS[0];
        const custom = customFor(save, car.key, car.paint);
        const preview = selOf(custom);                    // was gerade zu sehen ist
        garage.show(CARS.indexOf(car), 1, preview, save.plate, true);
        let cat = SHOP_CATS[0];
        let pick = custom[cat.key].sel;
        const NCAT = { key: 'nitro', name: 'Nitro' };
        const PACKS = [{ n: 1, price: NITRO.price }, { n: NITRO.pack, price: NITRO.packPrice }];
        let pack = PACKS[1];
        const btn = body.querySelector('#shopbtn');
        const render = () => {
          body.querySelectorAll('.cats button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === cat.key)));
          const sw = body.querySelector('#swatches');
          garage.nitroPreview(cat === NCAT);
          if (cat === NCAT) {
            // Nitro-Kanister: gelten für alle Autos
            sw.innerHTML = PACKS.map((p) => `<button class="pack${p === pack ? ' on' : ''}" data-pack="${p.n}">`
              + `<span class="pn">${p.n}×</span><span class="pc">${COIN}${fmt(p.price)}</span>${p.n > 1 ? '<span class="pt">1 gratis</span>' : ''}</button>`).join('');
            body.querySelector('#optname').textContent = `Im Vorrat: ${save.nitro || 0} · je ${String(NITRO.time).replace('.', ',')} s Schub, Punkte ×${NITRO.scoreMult}`;
            btn.className = 'carbtn';
            btn.disabled = false;
            if (save.coins < pack.price) { btn.innerHTML = `${svg('lock', 18)}noch ${fmt(pack.price - save.coins)} Münzen`; btn.disabled = true; }
            else { btn.innerHTML = `Kaufen ${COIN}${fmt(pack.price)}`; btn.classList.add('buy'); }
            return;
          }
          sw.innerHTML = cat.options.map(([k, name, hex]) => {
            const owned = custom[cat.key].owned.includes(k);
            const color = hex === null ? 'transparent' : `#${hex.toString(16).padStart(6, '0')}`;
            return `<button class="sw${k === pick ? ' on' : ''}${hex === null ? ' none' : ''}" data-k="${k}" aria-label="${name}" style="--c:${color}">${owned ? '' : `<span class="lk">${svg('lock', 12)}</span>`}</button>`;
          }).join('');
          const opt = optionOf(cat.key, pick);
          body.querySelector('#optname').textContent = `${cat.name}: ${opt[1]}`;
          const owned = custom[cat.key].owned.includes(pick);
          btn.className = 'carbtn';
          btn.disabled = false;
          if (owned && custom[cat.key].sel === pick) { btn.textContent = 'Ausgewählt'; btn.classList.add('own'); btn.disabled = true; }
          else if (owned) { btn.textContent = 'Auswählen'; btn.classList.add('go'); }
          else if (save.coins < cat.price) { btn.innerHTML = `${svg('lock', 18)}noch ${fmt(cat.price - save.coins)} Münzen`; btn.disabled = true; }
          else { btn.innerHTML = `Kaufen ${COIN}${fmt(cat.price)}`; btn.classList.add('buy'); }
          preview[cat.key] = pick;
          garage.preview(preview);
        };
        body.querySelector('.cats').addEventListener('click', (e) => {
          const b = e.target.closest('button[data-cat]');
          if (!b) return;
          // Vorschau der anderen Kategorie auf das Gespeicherte zurück
          if (cat !== NCAT) preview[cat.key] = custom[cat.key].sel;
          cat = b.dataset.cat === 'nitro' ? NCAT : SHOP_CATS.find((c) => c.key === b.dataset.cat);
          if (cat !== NCAT) pick = custom[cat.key].sel;
          render();
          sound.play('tap', { gain: 0.4 });
        });
        body.querySelector('#swatches').addEventListener('click', (e) => {
          const pb = e.target.closest('button[data-pack]');
          if (pb) { pack = PACKS.find((p) => p.n === Number(pb.dataset.pack)); render(); sound.play('tap', { gain: 0.4 }); return; }
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          pick = b.dataset.k;
          render();
          sound.play('tap', { gain: 0.4 });
        });
        btn.addEventListener('click', () => {
          if (cat === NCAT) {
            if (save.coins < pack.price) return;
            save.coins -= pack.price;
            save.nitro = (save.nitro || 0) + pack.n;
            writeSave(save);
            sound.play('coins');
            refresh();
            render();
            return;
          }
          const slot = custom[cat.key];
          if (!slot.owned.includes(pick)) {
            if (save.coins < cat.price) return;
            save.coins -= cat.price;
            slot.owned.push(pick);
            sound.play('coins');
          } else sound.play('tap', { gain: 0.6 });
          slot.sel = pick;
          writeSave(save);
          refresh();
          onCar();
          render();
        });
        dragRotate(body.querySelector('#carstage'));
        render();
      },
    },
    plate: {
      title: 'Kennzeichen',
      body() {
        return `<div class="scroll plateform">
            <canvas id="platebig" width="1024" height="228" aria-label="Vorschau Kennzeichen"></canvas>
            <div class="field"><span class="fl">Land</span>
              <div class="chips" id="countries">${COUNTRIES.map(([c]) => `<button data-c="${c}">${c}</button>`).join('')}</div></div>
            <div class="field"><label class="fl" for="pcode">Kürzel</label>
              <input id="pcode" class="pin" maxlength="3" autocomplete="off" autocapitalize="characters" spellcheck="false">
              <div class="hint" id="pcodename"></div>
              <ul class="matches" id="pmatches"></ul></div>
            <div class="field two">
              <div><label class="fl" for="plet">Buchstaben</label><input id="plet" class="pin" maxlength="2" autocomplete="off" autocapitalize="characters" spellcheck="false"></div>
              <div><label class="fl" for="pnum">Zahlen</label><input id="pnum" class="pin" maxlength="4" inputmode="numeric" pattern="[0-9]*" autocomplete="off"></div>
            </div>
            <p class="err" id="perr" role="alert"></p>
            <button class="carbtn go wide" id="psave">Übernehmen</button>
            <p class="note">Bereits vergebene Kennzeichen werden gesperrt, sobald die Online-Bestenliste kommt (Etappe 6).</p>
            <p class="credit">Kürzel-Liste: german-license-plate-prefixes von Jannis R, CC BY 3.0</p>
          </div>`;
      },
      bind(body) {
        const p = { ...save.plate };
        const canvas = body.querySelector('#platebig');
        const code = body.querySelector('#pcode'), let_ = body.querySelector('#plet'), num = body.querySelector('#pnum');
        const err = body.querySelector('#perr'), saveBtn = body.querySelector('#psave');
        code.value = p.code; let_.value = p.letters; num.value = p.number;
        let codes = null;          // Map Kürzel -> Bezirk
        const update = () => {
          drawPlate(canvas, p);
          body.querySelectorAll('#countries button').forEach((b) => b.classList.toggle('on', b.dataset.c === (p.country || 'D')));
          if (!codes) return;
          const msg = checkPlate(p, codes);
          err.textContent = msg;
          body.querySelector('#pcodename').textContent = codes.get(p.code) || '';
          const same = p.country === save.plate.country && p.code === save.plate.code && p.letters === save.plate.letters && p.number === save.plate.number;
          saveBtn.disabled = !!msg || same;
          saveBtn.textContent = same && !msg ? 'Ist dein Kennzeichen' : 'Übernehmen';
          garage.setPlate(p);
        };
        const matches = () => {
          const q = code.value;
          const ul = body.querySelector('#pmatches');
          if (!codes || !q || codes.has(q) && document.activeElement !== code) { ul.innerHTML = ''; return; }
          const list = [...codes].filter(([k]) => k.startsWith(q)).slice(0, 6);
          ul.innerHTML = list.map(([k, n]) => `<li><button data-k="${k}"><b>${k}</b>${n}</button></li>`).join('');
        };
        fetch(`data/kuerzel.json?v=${sound.version}`).then((r) => r.json()).then((list) => { codes = new Map(list); update(); matches(); }).catch(() => {});
        const clean = (v, re) => v.toUpperCase().replace(re, '');
        code.addEventListener('input', () => { code.value = clean(code.value, /[^A-ZÄÖÜ]/g); p.code = code.value; update(); matches(); });
        code.addEventListener('blur', () => setTimeout(matches, 150));
        let_.addEventListener('input', () => { let_.value = clean(let_.value, /[^A-Z]/g); p.letters = let_.value; update(); });
        num.addEventListener('input', () => { num.value = num.value.replace(/[^0-9]/g, ''); p.number = num.value; update(); });
        body.querySelector('#pmatches').addEventListener('click', (e) => {
          const b = e.target.closest('button[data-k]');
          if (!b) return;
          code.value = p.code = b.dataset.k;
          code.blur();
          update(); matches();
        });
        body.querySelector('#countries').addEventListener('click', (e) => {
          const b = e.target.closest('button[data-c]');
          if (!b) return;
          p.country = b.dataset.c;
          update();
          sound.play('tap', { gain: 0.4 });
        });
        saveBtn.addEventListener('click', () => {
          if (!codes || checkPlate(p, codes)) return;
          save.plate = { ...p };
          writeSave(save);
          onCar();
          sound.play('exit', { gain: 0.6 });
          update();
        });
        update();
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
          <div class="set">
            <label for="setmusic">Musik <output id="setmusicv">${s.music} %</output></label>
            <input id="setmusic" type="range" min="0" max="100" step="5" value="${s.music}">
          </div>
          <div class="set row">
            <span>Vibration</span>
            <button id="setvib" class="toggle" role="switch" aria-checked="${s.vibration}"><i></i></button>
          </div>
          </div>`;
      },
      bind(body) {
        const r = body.querySelector('#setsound');
        r.addEventListener('input', () => {
          save.settings.sound = Number(r.value);
          body.querySelector('#setsoundv').textContent = `${r.value} %`;
          onSettings();
        });
        const mu = body.querySelector('#setmusic');
        mu.addEventListener('input', () => {
          save.settings.music = Number(mu.value);
          body.querySelector('#setmusicv').textContent = `${mu.value} %`;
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
    garage.nitroPreview(false);
    screen.className = `open s-${name}${name === 'garage' || name === 'shop' ? ' view3d' : ''}`;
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
    $('#scoins').textContent = fmt(save.coins);
  }
  refresh();

  return { showIdle, refresh, showResult, hideResult, close, get screen() { return openName; }, get sheetOpen() { return !!openName; }, get resultOpen() { return card.classList.contains('show'); } };
}
