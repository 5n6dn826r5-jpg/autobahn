// Menü im Leerlauf (Leiste unten, Vollbild-Seiten) und Ergebnis-Karte nach der Runde.
import { ACTIONS } from './scoring.js?v=20261216020834';
import { CARS } from './garage.js?v=20261216020834';
import { SHOP_CATS, optionOf } from './custom.js?v=20261216020834';
import { customFor, selOf, writeSave, bestOf } from './save.js?v=20261216020834';
import { COUNTRIES, drawPlate, checkPlate } from './plates.js?v=20261216020834';
import { NITRO } from './config.js?v=20261216020834';
import { refreshMissions, textOf, rewardOf, claimMission, claimable, dailyState, dailyReward, claimDaily, timeLeft } from './missions.js?v=20261216020834';
import { board, pushProfile, plateFree, claimPlate, shrinkImage, profileOf, sync } from './online.js?v=20261216020834';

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
  check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="M11 11l8-8M16 6l2.5 2.5M14 8l2 2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  tasks: '<rect x="4" y="3.5" width="16" height="17" rx="2.5"/><path d="M8 9l1.6 1.6L13 7.2"/><path d="M8 15.5l1.6 1.6L13 13.7"/><path d="M15 9h2M15 15.5h2"/>',
  profile: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-3.8 3.9-6 7.5-6s6.7 2.2 7.5 6"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13.5" r="3.5"/>',
  flame: '<path d="M12 21c-3.9 0-6.5-2.7-6.5-6.2 0-3.8 3.1-5.4 3.6-9.3 2.4 1.5 3.6 3.7 3.4 6.3 1.2-.8 1.9-2 2-3.5 2.2 1.8 4 4.1 4 6.6 0 3.5-2.6 6.1-6.5 6.1z"/>',
  gift: '<rect x="3.5" y="9" width="17" height="11.5" rx="1.5"/><path d="M3.5 13h17M12 9v11.5"/><path d="M12 9C9.5 9 7 8 7 6s2.5-2.2 5 3c2.5-5.2 5-5 5-3s-2.5 3-5 3z"/>',
};
const svg = (name, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
export const COIN = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#F2C230"/><circle cx="10" cy="10" r="6.4" fill="none" stroke="#B8860B" stroke-width="1.4"/><path d="M8.2 7.2h3.2M8.2 12.8h3.2M9.8 7.2v5.6" stroke="#8a6408" stroke-width="1.5" stroke-linecap="round"/></svg>';

export function createUI(stage, save, { onSettings, onClose, onOpen, onCar, onMode, sound, garage }) {
  const $ = (s) => stage.querySelector(s);
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const avatar = (name, src, cls = '') => (src
    ? `<span class="av ${cls}"><img src="${esc(src)}" alt=""></span>`
    : `<span class="av ${cls}"><b>${esc((name || '?').slice(0, 1).toUpperCase())}</b></span>`);
  const carName = (k) => (CARS.find((c) => c.key === k) || {}).name || '–';
  const NITRO_IC = '<svg class="nic" viewBox="0 0 20 20" aria-hidden="true"><rect x="6" y="5" width="8" height="13" rx="3" fill="#D9DDE3"/><rect x="8" y="2.5" width="4" height="3" rx="1" fill="#D9DDE3"/></svg>';
  const rewardTxt = (r) => `${COIN}${fmt(r.coins)}${r.nitro ? ` <span class="rn2">${NITRO_IC}${r.nitro}</span>` : ''}`;

  // ---------- kleines Fenster (fremdes Profil, Tagesbelohnung) ----------
  const modalEl = el('<div id="modal" data-ui><div class="mcard"></div></div>');
  stage.appendChild(modalEl);
  function modal(html, bind) {
    modalEl.querySelector('.mcard').innerHTML = html;
    modalEl.classList.add('show');
    if (bind) bind(modalEl.querySelector('.mcard'));
  }
  function closeModal() { modalEl.classList.remove('show'); }
  modalEl.addEventListener('click', (e) => { if (e.target === modalEl || e.target.closest('[data-close]')) closeModal(); });

  // Tagesbelohnung als Block (im Fenster und auf der Aufgaben-Seite)
  function dailyHTML() {
    const st = dailyState(save);
    const first = Math.floor((st.next - 1) / 7) * 7 + 1;
    let days = '';
    for (let d = first; d < first + 7; d++) {
      const r = dailyReward(d);
      const cls = d <= st.streak && (st.claimed || d < st.next) ? 'done' : (!st.claimed && d === st.next) ? 'today' : '';
      days += `<div class="day ${cls}${(d - 1) % 7 === 6 ? ' big' : ''}"><span class="dn">Tag ${d}</span>${COIN}<b>${fmt(r.coins)}</b>${r.nitro ? `<span class="dnit">${NITRO_IC}${r.nitro}</span>` : ''}</div>`;
    }
    const r = dailyReward(st.next);
    return `<div class="dailybox">
        <div class="dh"><span class="dt">${svg('gift', 20)}Tagesbelohnung</span><span class="streak${st.streak ? ' on' : ''}">${svg('flame', 18)}${st.streak} ${st.streak === 1 ? 'Tag' : 'Tage'} Serie</span></div>
        <div class="days">${days}</div>
        ${st.claimed ? '<button class="carbtn wide" disabled>Morgen wieder da</button>'
          : `<button class="carbtn go wide" data-claimdaily>Abholen · ${rewardTxt(r)}</button>`}
        <p class="dnote">${st.claimed ? 'Komm morgen wieder, sonst beginnt deine Serie von vorn.' : r.bonus ? `Serien-Bonus +${r.bonus} %` : 'Jeden Tag abholen hält die Serie am Leben.'}</p>
      </div>`;
  }
  function bindDaily(root, after) {
    const b = root.querySelector('[data-claimdaily]');
    if (!b) return;
    b.addEventListener('click', () => {
      const r = claimDaily(save);
      if (!r) return;
      sound.play('coins');
      if (navigator.vibrate && save.settings.vibration) navigator.vibrate([20, 30, 20]);
      refresh();
      after();
    });
  }
  /** beim Start im Menü: Tagesbelohnung anbieten, wenn noch nicht abgeholt */
  function showDaily() {
    if (dailyState(save).claimed || openName) return;
    const render = () => modal(`${dailyHTML()}<button class="glink" data-close>Später</button>`, (c) => bindDaily(c, () => { render(); setTimeout(closeModal, 900); }));
    render();
  }

  // ---------- Leerlauf: Rekord und Münzen unter dem Logo ----------
  const info = el(`<div id="idleinfo">
      <div class="plate"><span class="pk">Rekord</span><span class="pv" id="ibest">0</span></div>
      <div class="plate"><span class="pv">${COIN}<span id="icoins">0</span></span></div>
    </div>`);
  $('#title').appendChild(info);

  // ---------- Spielmodus: Klassisch oder Geisterfahrer (gespeichert) ----------
  const MODE_DESC = { klassisch: '', geister: 'Alle kommen dir entgegen. Wie lange hältst du durch?' };
  const modesel = el(`<div id="modesel" data-ui>
      <div class="seg" role="tablist"><button data-mode="klassisch" role="tab">Klassisch</button><button data-mode="geister" role="tab">Geisterfahrer</button></div>
      <div class="mdesc"></div>
    </div>`);
  $('#title').appendChild(modesel);
  modesel.querySelector('.seg').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mode]');
    if (b && b.dataset.mode !== save.mode && onMode) onMode(b.dataset.mode);
  });
  function showMode() {
    const m = save.mode === 'geister' ? 'geister' : 'klassisch';
    modesel.querySelectorAll('button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
    modesel.querySelector('.mdesc').textContent = MODE_DESC[m];
    modesel.classList.toggle('desc', !!MODE_DESC[m]);
  }

  // ---------- Leiste unten ----------
  const bar = el(`<nav id="menubar" data-ui>
      <button data-sheet="garage">${svg('garage')}<span>Garage</span></button>
      <button data-sheet="shop">${svg('shop')}<span>Shop</span></button>
      <button data-sheet="aufgaben">${svg('tasks')}<span>Aufgaben</span><i class="bdot" id="taskdot"></i></button>
      <button data-sheet="liste">${svg('liste')}<span>Bestenliste</span></button>
      <button data-sheet="profil">${svg('profile')}<span>Profil</span></button>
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
  let lbTab = 'week';

  // Statistik als Kacheln (eigene oder von anderen aus der Online-Liste)
  function localStats() {
    const s = save.stats;
    const fav = Object.entries(save.carRuns || {}).sort((a, b) => b[1] - a[1])[0];
    return {
      runs: s.runs, km: Math.round(s.meters / 100) / 10, bestKm: Math.round(s.bestMeters / 100) / 10, topSpeed: s.topSpeed,
      haarscharf: s.haarscharf, escapes: s.escapes, policeCrashed: s.policeCrashed, draengler: s.draengler, nitro: s.nitro,
      bestMult: s.bestMult, playTime: s.playTime, streak: save.daily.best || 0, missions: s.missions, cars: save.cars.owned.length,
      fav: fav ? fav[0] : '',
    };
  }
  function statsHTML(st, best) {
    const dec = (n) => String(n ?? 0).replace('.', ',');
    const time = (sec) => { const m = Math.floor((sec || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)} Std. ${m % 60} Min.` : `${m} Min.`; };
    const items = [
      ['Rekord', best != null ? fmt(best) : null],
      ['Runden', st.runs != null ? fmt(st.runs) : null],
      ['Kilometer', st.km != null ? dec(st.km) : null],
      ['Längste Fahrt', st.bestKm != null ? `${dec(st.bestKm)} km` : null],
      ['Höchsttempo', st.topSpeed ? `${st.topSpeed} km/h` : null],
      ['Haarscharf', st.haarscharf != null ? fmt(st.haarscharf) : null],
      ['Polizei abgehängt', st.escapes != null ? fmt(st.escapes) : null],
      ['Polizei gecrasht', st.policeCrashed != null ? fmt(st.policeCrashed) : null],
      ['Drängler ausgewichen', st.draengler != null ? fmt(st.draengler) : null],
      ['Nitro gezündet', st.nitro != null ? fmt(st.nitro) : null],
      ['Bester Multiplikator', st.bestMult ? `×${st.bestMult}` : null],
      ['Fahrzeit', st.playTime != null ? time(st.playTime) : null],
      ['Längste Serie', st.streak != null ? `${st.streak} ${st.streak === 1 ? 'Tag' : 'Tage'}` : null],
      ['Aufgaben geschafft', st.missions != null ? fmt(st.missions) : null],
      ['Autos', st.cars != null ? `${st.cars} / ${CARS.length}` : null],
      ['Lieblingsauto', st.fav ? carName(st.fav) : null],
    ].filter((x) => x[1] != null);
    return `<div class="stats">${items.map(([k, v]) => `<div class="stat"><b>${esc(v)}</b><span>${k}</span></div>`).join('')}</div>`;
  }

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
          // Zustände eindeutig mit Text und Symbol: Ausgewählt, Im Besitz, Kaufen, Gesperrt
          body.querySelector('.carpanel').classList.toggle('sel', own && sel);
          body.querySelector('#carinfo').innerHTML = own
            ? (sel ? `<span class="st">${svg('check', 16)}Dein Auto</span>` : `<span class="st">${svg('key', 16)}Im Besitz</span>`)
            : `${COIN}${fmt(c.price)}<span class="sep"></span>${missing > 0 ? `noch ${fmt(missing)} Münzen` : 'genug Münzen'}`;
          btn.className = 'carbtn';
          btn.disabled = false;
          if (own && sel) { btn.innerHTML = `${svg('check', 18)}Ausgewählt`; btn.classList.add('own'); btn.disabled = true; }
          else if (own) { btn.textContent = 'Fahren'; btn.classList.add('go'); }
          else if (!c.model) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · Modell kommt noch`; btn.disabled = true; }
          else if (missing > 0) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · ${COIN}${fmt(c.price)}`; btn.disabled = true; }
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
            if (save.coins < pack.price) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${fmt(pack.price - save.coins)} Münzen`; btn.disabled = true; }
            else { btn.innerHTML = `Kaufen ${COIN}${fmt(pack.price)}`; btn.classList.add('buy'); }
            return;
          }
          sw.innerHTML = cat.options.map(([k, name, hex]) => {
            const owned = custom[cat.key].owned.includes(k);
            const color = hex === null ? 'transparent' : `#${hex.toString(16).padStart(6, '0')}`;
            return `<button class="sw${k === pick ? ' on' : ''}${hex === null ? ' none' : ''}" data-k="${k}" aria-label="${name}" style="--c:${color}">${owned ? '' : `<span class="lk">${svg('lock', 12)}</span>`}</button>`;
          }).join('');
          const opt = optionOf(cat.key, pick);
          const owned = custom[cat.key].owned.includes(pick);
          // Vorschau, Besitz und ausgerüstet klar getrennt
          const state = !owned ? 'Vorschau' : custom[cat.key].sel === pick ? 'Ausgerüstet' : 'Im Besitz';
          body.querySelector('#optname').textContent = `${cat.name}: ${opt[1]} · ${state}`;
          btn.className = 'carbtn';
          btn.disabled = false;
          if (owned && custom[cat.key].sel === pick) { btn.innerHTML = `${svg('check', 18)}Ausgewählt`; btn.classList.add('own'); btn.disabled = true; }
          else if (owned) { btn.textContent = 'Auswählen'; btn.classList.add('go'); }
          else if (save.coins < cat.price) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${fmt(cat.price - save.coins)} Münzen`; btn.disabled = true; }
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
            <p class="note" id="pfree">${save.profile.name ? 'Jedes Kennzeichen gibt es nur einmal: vergebene sind gesperrt.' : 'Lege im Profil einen Namen an, dann wird dein Kennzeichen für dich gesperrt.'}</p>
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
          saveBtn.disabled = !!msg || same || taken;
          saveBtn.textContent = same && !msg ? 'Ist dein Kennzeichen' : taken ? 'Schon vergeben' : 'Übernehmen';
          garage.setPlate(p);
          if (!msg && !same) checkFree();
        };
        // online prüfen, ob es schon jemand hat (kurz warten, bis fertig getippt ist)
        let taken = false, freeT = 0, freeReq = 0;
        const checkFree = () => {
          clearTimeout(freeT);
          freeT = setTimeout(async () => {
            const id = ++freeReq;
            const free = await plateFree(save, p);
            if (id !== freeReq) return;
            const was = taken;
            taken = free === false;
            body.querySelector('#pfree').textContent = free === null ? 'Offline: Ob das Kennzeichen frei ist, wird beim Speichern geprüft.'
              : taken ? 'Dieses Kennzeichen hat schon jemand.' : 'Frei ✓';
            if (was !== taken) update();
          }, 450);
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
        saveBtn.addEventListener('click', async () => {
          if (!codes || checkPlate(p, codes) || taken) return;
          if (save.profile.name && navigator.onLine) {
            try {
              const ok = await claimPlate(save, p);
              if (!ok) { taken = true; body.querySelector('#pfree').textContent = 'Dieses Kennzeichen hat schon jemand.'; update(); return; }
            } catch { /* offline: wird später gesichert */ }
          }
          save.plate = { ...p };
          writeSave(save);
          onCar();
          sound.play('exit', { gain: 0.6 });
          update();
        });
        update();
      },
    },
    aufgaben: {
      title: 'Aufgaben',
      body() {
        refreshMissions(save);
        const m = save.missions;
        const row = (kind) => (t, i) => {
          const pct = Math.round(100 * Math.min(1, t.prog / t.goal));
          const isKm = t.id.toLowerCase().includes('meters');
          const prog = isKm ? `${km(t.prog)} / ${km(t.goal)} km` : `${fmt(t.prog)} / ${fmt(t.goal)}`;
          const btn = t.claimed ? `<span class="tok">${svg('right', 16)}Erledigt</span>`
            : t.done ? `<button class="carbtn go tclaim" data-k="${kind}" data-i="${i}">Abholen</button>` : '';
          return `<li class="task${t.done ? ' done' : ''}${t.claimed ? ' claimed' : ''}">
              <div class="tt">${textOf(kind, t)}</div>
              <div class="tbar"><i style="width:${pct}%"></i></div>
              <div class="tf"><span class="tp">${prog}</span><span class="trw">${rewardTxt(rewardOf(kind, t))}</span>${btn}</div>
            </li>`;
        };
        return `<div class="scroll tasks">
            <div id="dailyslot">${dailyHTML()}</div>
            <h3 class="th">Heute <span>${timeLeft('day')}</span></h3>
            <ul class="tlist">${m.daily.map(row('daily')).join('')}</ul>
            <h3 class="th">Diese Woche <span>${timeLeft('week')}</span></h3>
            <ul class="tlist">${m.weekly.map(row('weekly')).join('')}</ul>
            <p class="note">Alle Fahrer bekommen dieselben Aufgaben. Fortschritt zählt am Ende jeder Runde.</p>
          </div>`;
      },
      bind(body) {
        const again = () => open('aufgaben', true);
        bindDaily(body, again);
        body.querySelectorAll('.tclaim').forEach((b) => b.addEventListener('click', () => {
          const r = claimMission(save, b.dataset.k, Number(b.dataset.i));
          if (!r) return;
          sound.play('coins');
          refresh();
          again();
        }));
      },
    },
    liste: {
      title: 'Bestenliste',
      body() {
        return `<div class="scroll">
            <div class="seg" role="tablist"><button data-t="week">Diese Woche</button><button data-t="all">Allzeit</button><button data-t="mine">Meine Runden</button></div>
            <ol class="rows ranks lb" id="lb"></ol>
            <div id="lbjoin"></div>
          </div>`;
      },
      bind(body) {
        const lb = body.querySelector('#lb'), join = body.querySelector('#lbjoin');
        let req = 0;
        const show = async (t) => {
          lbTab = t;
          body.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.t === t)));
          const id = ++req;
          join.innerHTML = save.profile.name ? '' : '<button class="carbtn go wide" id="lbname">Namen wählen, um mitzumachen</button>';
          const jb = join.querySelector('#lbname');
          if (jb) jb.addEventListener('click', () => open('profil'));
          if (t === 'mine') {
            lb.innerHTML = save.runs.length
              ? save.runs.map((r, i) => `<li><span class="rk">${i + 1}</span><span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km).replace('.', ',')} km</span></li>`).join('')
              : '<li class="empty">Noch keine Runde gefahren</li>';
            return;
          }
          lb.innerHTML = '<li class="empty">Lädt …</li>';
          try {
            const list = await board(t);
            if (id !== req) return;
            lb.innerHTML = list.length ? list.map((r, i) => `<li class="${r.player === save.profile.pid ? 'me' : ''}" data-p="${esc(r.player)}">
                <span class="rk">${i + 1}</span>${avatar(r.name, r.avatar, 'sm')}<span class="rname">${esc(r.name)}<small>${esc(carName(r.car))}</small></span>
                <span class="rn">${fmt(r.score)}</span><span class="rv">${String(r.km).replace('.', ',')} km</span></li>`).join('')
              : `<li class="empty">${t === 'week' ? 'Diese Woche ist noch niemand gefahren – sei der Erste!' : 'Noch keine Einträge – sei der Erste!'}</li>`;
          } catch {
            if (id === req) lb.innerHTML = '<li class="empty">Bestenliste gerade nicht erreichbar (offline?)</li>';
          }
        };
        body.querySelector('.seg').addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b) { show(b.dataset.t); sound.play('tap', { gain: 0.4 }); } });
        lb.addEventListener('click', async (e) => {
          const li = e.target.closest('li[data-p]');
          if (!li) return;
          modal('<p class="note">Lädt …</p>');
          try {
            const p = await profileOf(li.dataset.p);
            if (!p) { closeModal(); return; }
            modal(`<div class="mprof">${avatar(p.name, p.avatar, 'big')}<h3>${esc(p.name)}</h3><p class="msub">fährt ${esc(carName(p.car))}</p></div>
              ${statsHTML(p.stats || {}, p.best)}<button class="carbtn wide" data-close>Schließen</button>`);
          } catch { modal('<p class="note">Profil gerade nicht erreichbar.</p><button class="carbtn wide" data-close>Schließen</button>'); }
        });
        show(lbTab);
      },
    },
    profil: {
      title: 'Profil',
      body() {
        const p = save.profile;
        return `<div class="scroll prof">
            <div class="phead">
              <button class="avbtn" id="pav" aria-label="Profilbild wählen">${avatar(p.name, p.avatar, 'big')}<span class="cam">${svg('camera', 16)}</span></button>
              <input type="file" id="pfile" accept="image/*" hidden>
              <div class="pfield"><label class="fl" for="pname">Name</label>
                <input id="pname" class="pin" maxlength="16" autocomplete="nickname" placeholder="z. B. Mert" value="${esc(p.name)}"></div>
            </div>
            ${p.avatar ? '<button class="glink" id="pavdel">Bild entfernen</button>' : ''}
            <button class="carbtn go wide" id="psaveprof">Speichern</button>
            <p class="err" id="pmsg" role="status"></p>
            <div class="pplate"><canvas id="pplatec" width="512" height="114" aria-label="Dein Kennzeichen"></canvas>
              <button class="carbtn" id="pplatebtn">${svg('plate', 18)}Kennzeichen ändern</button></div>
            <h3 class="th">Statistik</h3>
            ${statsHTML(localStats(), save.best)}
            <button class="carbtn wide alt" id="psettings">${svg('settings', 18)}Einstellungen</button>
          </div>`;
      },
      bind(body) {
        drawPlate(body.querySelector('#pplatec'), save.plate);
        const name = body.querySelector('#pname'), msg = body.querySelector('#pmsg');
        const file = body.querySelector('#pfile');
        let pendingAv = null;
        body.querySelector('#pav').addEventListener('click', () => file.click());
        file.addEventListener('change', async () => {
          const f = file.files && file.files[0];
          if (!f) return;
          try {
            pendingAv = await shrinkImage(f);
            body.querySelector('#pav').innerHTML = `${avatar(name.value, pendingAv, 'big')}<span class="cam">${svg('camera', 16)}</span>`;
            msg.textContent = 'Bild gewählt – jetzt speichern';
          } catch { msg.textContent = 'Das Bild konnte nicht geladen werden.'; }
        });
        const del = body.querySelector('#pavdel');
        if (del) del.addEventListener('click', () => { pendingAv = ''; body.querySelector('#pav').innerHTML = `${avatar(name.value, '', 'big')}<span class="cam">${svg('camera', 16)}</span>`; del.remove(); msg.textContent = 'Bild entfernt – jetzt speichern'; });
        body.querySelector('#psaveprof').addEventListener('click', async () => {
          const n = name.value.trim().replace(/\s+/g, ' ');
          if (n.length < 2) { msg.textContent = 'Der Name braucht mindestens 2 Zeichen.'; return; }
          if (!/^[\p{L}\p{N} ._-]+$/u.test(n)) { msg.textContent = 'Bitte nur Buchstaben, Zahlen, Leerzeichen, Punkt, Strich.'; return; }
          save.profile.name = n;
          if (pendingAv !== null) save.profile.avatar = pendingAv;
          writeSave(save);
          sound.play('exit', { gain: 0.6 });
          msg.textContent = 'Gespeichert';
          try {
            await pushProfile(save);
            await sync(save);
            msg.textContent = 'Gespeichert – du bist in der Online-Bestenliste';
          } catch { msg.textContent = 'Gespeichert – wird hochgeladen, sobald du online bist'; }
        });
        body.querySelector('#pplatebtn').addEventListener('click', () => open('plate'));
        body.querySelector('#psettings').addEventListener('click', () => open('settings'));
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
    const tab = name === 'plate' || name === 'settings' ? 'profil' : name;
    bar.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.sheet === tab));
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
    sound.play('tap', { gain: 0.35 });
  });
  screen.querySelector('.x').addEventListener('click', close);

  // ---------- Ergebnis-Karte ----------
  const card = el(`<div id="result" data-ui>
      <div class="card">
        <div class="rt" id="rtitle">Crash</div>
        <div class="rscore"><span id="rscore">0</span><span class="ru">Punkte</span></div>
        <div class="rrec" id="rrec"></div>
        <ul class="rlist" id="rlist"></ul>
        <ul class="rmis" id="rmis"></ul>
        <div class="rfoot">
          <div class="rcoins">${COIN}<span id="rcoins">+0</span></div>
          <div class="rdist" id="rdist">0,0 km</div>
        </div>
      </div>
      <div class="rhint">Tippen zum Weiterfahren</div>
    </div>`);
  stage.appendChild(card);
  let cardShownAt = 0, countAnim = 0, onContinue = null;

  function showResult({ title, score, meters, stats, earned, distPts, coins, record, best, chase, missionsDone = [], bestKm = null, labels = null }, cont) {
    $('#rmis').innerHTML = missionsDone.map((t) => `<li>${svg('tasks', 16)}<span>Aufgabe erfüllt: ${esc(t)}</span></li>`).join('');
    onContinue = cont;
    $('#rtitle').textContent = title;
    $('#rtitle').classList.toggle('police', chase);
    $('#rrec').innerHTML = (record ? '<span class="new">Neuer Rekord</span>' : `Rekord ${fmt(best)}`)
      + (bestKm !== null ? ` · ${bestKm.toFixed(1).replace('.', ',')} km` : '');
    const rows = Object.keys(earned)
      .filter((k) => k !== 'meister' || earned[k] > 0)
      .sort((a, b) => earned[b] - earned[a])
      .map((k) => [(labels && labels[k]) || ACTIONS[k].label, stats[k], earned[k]]);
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
    refreshMissions(save);
    $('#taskdot').classList.toggle('on', claimable(save) > 0 || !dailyState(save).claimed);
    $('#ibest').textContent = fmt(bestOf(save));
    showMode();
    $('#icoins').textContent = fmt(save.coins);
    $('#scoins').textContent = fmt(save.coins);
  }
  refresh();

  return { showIdle, refresh, showResult, hideResult, close, showDaily, open, get screen() { return openName; }, get sheetOpen() { return !!openName; }, get resultOpen() { return card.classList.contains('show'); } };
}
