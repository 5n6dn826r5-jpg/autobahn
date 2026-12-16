// HIGHWAY OVERDOSE – Optik-Menü im Tuning: Tabs Lack, Felgen, Sticker.
// Alles erscheint sofort in der 3D-Vorschau; gespeichert (und ggf. bezahlt) wird erst mit „Übernehmen“ bzw. nach Bestätigung.
// Wer die Optik verlässt, ohne zu übernehmen, bekommt den gespeicherten Zustand zurück.
import { SHOP_CATS, optionOf } from './custom.js?v=20261216171207';
import { selOf } from './save.js?v=20261216171207';
import { PAINT_PRICE, FINISHES, WHEELS, RIM_PRICE, wheelState, STICKERS, STICKER_CATS, MAX_STICKERS, stickerThumb, oldFinish } from './optik.js?v=20261216171207';

const I = {
  rim: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.4"/><path d="M12 9.6V3.2M14.3 11.3l6-2M13.4 14l3.8 5.2M10.6 14l-3.8 5.2M9.7 11.3l-6-2"/>',
  undo: '<path d="M9 7 4.5 11.5 9 16"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-2"/>',
  redo: '<path d="M15 7l4.5 4.5L15 16"/><path d="M19 11.5h-9a5 5 0 0 0 0 10h2"/>',
  rotl: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4 3.5v4h4"/>',
  rotr: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M20 3.5v4h-4"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  up: '<path d="M12 19V5M6.5 10.5 12 5l5.5 5.5"/>',
  down: '<path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  orbit: '<path d="M4 12c0-2.5 3.6-4.5 8-4.5s8 2 8 4.5-3.6 4.5-8 4.5"/><path d="M9 14l3 2.5-3 2.5"/>',
  pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
};
const ic = (k, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[k]}</svg>`;
const hex6 = (n) => `#${n.toString(16).padStart(6, '0').toUpperCase()}`;
const clone = (o) => JSON.parse(JSON.stringify(o));

// HSV (h 0..360, s/v 0..1) ↔ Zahl
function hsvToHex(h, s, v) {
  const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return (Math.round(f(5) * 255) << 16) | (Math.round(f(3) * 255) << 8) | Math.round(f(1) * 255);
}
function hexToHsv(n) {
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: ((h * 60) + 360) % 360, s: mx ? d / mx : 0, v: mx };
}
const SIZE = { nummer: 0.42, streifen: 0.6, form: 0.5, flamme: 1.15, sponsor: 0.62 };
const sizeOf = (t) => (t === 'side' ? 1.6 : t === 'twin' || t === 'twinB' ? 0.55 : SIZE[STICKERS[t].cat]);

export function createOptikUI(h) {
  // h: { save, garage, crTxt, esc, svg, modal, closeModal, sound, writeSave, refresh, fit3d, onApply }
  const { save, garage, crTxt, esc, svg, modal, closeModal, sound, writeSave } = h;
  let car = null, cust = null, saved = null, draft = null;
  let hsv = { h: 0, s: 0, v: 0 }, pearlHsv = { h: 215, s: 0.6, v: 1 };
  let rimPick = null;                        // Felgenfarbe in der Vorschau
  let mode = 'drehen', armed = null, sel = -1, stCat = 'nummer';
  let hist = [], fut = [];
  let tb = null, btn = null, tab = 'lack';
  let raf = 0;

  const factoryHex = () => optionOf('paint', car.paint)[2];
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(saved);
  const needsPay = () => !!draft.fx && !cust.paintUnlock && JSON.stringify(draft.fx) !== JSON.stringify(saved.fx);
  const previewSel = () => ({ ...selOf(cust), paint: car.paint, fx: draft.fx, stickers: draft.stickers, rims: rimPick || cust.rims.sel });
  const preview = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => garage.preview(previewSel())); };

  function enter(c, cu) {
    car = c; cust = cu;
    saved = { fx: clone(cust.fx), stickers: clone(cust.stickers) };
    draft = clone(saved);
    hsv = hexToHsv(draft.fx ? draft.fx.hex : factoryHex());
    if (draft.fx) pearlHsv = hexToHsv(draft.fx.pearl);
    hist = []; fut = []; sel = -1; armed = null; rimPick = null;
  }
  /** Optik verlassen (anderer Bereich, anderes Auto, Menü zu): ohne Übernahme gilt wieder der gespeicherte Stand */
  function leave() {
    if (!car) return;
    cancelAnimationFrame(raf);
    draft = clone(saved); rimPick = null; sel = -1; armed = null; mode = 'drehen';
    garage.preview(selOf(cust));
    garage.resetView();
  }
  const placing = () => tab === 'sticker' && mode === 'platzieren';

  // ---------------------------------------------------------------- Rendern
  function render(target, button, which) {
    tb = target; btn = button; tab = which;
    garage.hold = true;
    if (tab === 'lack') renderPaint();
    else if (tab === 'felgen') renderWheels();
    else renderStickers();
    setButton();
    h.fit3d();
  }

  function setButton() {
    btn.className = 'carbtn'; btn.disabled = false;
    if (tab === 'felgen') {
      const pick = rimPick || cust.rims.sel;
      const ow = cust.rims.owned.includes(pick);
      if (ow && cust.rims.sel === pick) { btn.innerHTML = `${svg('check', 18)}Felgenfarbe montiert`; btn.classList.add('own'); btn.disabled = true; }
      else if (ow) { btn.textContent = 'Felgenfarbe montieren'; btn.classList.add('go'); }
      else if (save.coins < RIM_PRICE) { btn.innerHTML = `${svg('lock', 18)}Gesperrt · noch ${crTxt(RIM_PRICE - save.coins)}`; btn.disabled = true; }
      else { btn.innerHTML = `Felgenfarbe kaufen · ${crTxt(RIM_PRICE)}`; btn.classList.add('buy'); }
      return;
    }
    if (!dirty()) { btn.innerHTML = `${svg('check', 18)}Übernommen`; btn.classList.add('own'); btn.disabled = true; return; }
    if (needsPay()) {
      if (save.coins < PAINT_PRICE) { btn.innerHTML = `${svg('lock', 18)}Freie Lackwahl · noch ${crTxt(PAINT_PRICE - save.coins)}`; btn.disabled = true; }
      else { btn.innerHTML = `Lack freischalten · ${crTxt(PAINT_PRICE)}`; btn.classList.add('buy'); }
      return;
    }
    btn.textContent = 'Übernehmen'; btn.classList.add('go');
  }

  // ---------------------------------------------------------------- Lack
  function renderPaint() {
    const fin = draft.fx ? draft.fx.finish : null;
    tb.innerHTML = `<div class="paintrow">
        <canvas class="cwheel" id="cwheel" width="320" height="320" aria-label="Farbkreis: Farbton und Sättigung"></canvas>
        <div class="pcol">
          <div class="pfrow"><div class="pfield" id="pfield"></div><button class="werk${draft.fx ? '' : ' on'}" data-werk>Werkslack</button></div>
          <div class="phex" id="phex"></div>
          <label class="osl"><span>Sättigung</span><input type="range" id="psat" min="0" max="100" step="0.5"></label>
          <label class="osl"><span>Helligkeit</span><input type="range" id="pval" min="0" max="100" step="0.5"></label>
        </div>
      </div>
      <div class="fins" role="radiogroup" aria-label="Oberfläche">${FINISHES.map(([k, n]) => `<button role="radio" data-fin="${k}" aria-checked="${k === fin}" title="${n}">${n}</button>`).join('')}</div>
      <div class="pearl" id="pearl"${fin === 'perl' ? '' : ' hidden'}>
        <label class="osl hue"><span>Perlfarbe</span><input type="range" id="phue" min="0" max="360" step="1"></label>
        <label class="osl"><span>Perl-Sättigung</span><input type="range" id="psat2" min="0" max="100" step="1"></label>
        <label class="osl"><span>Stärke</span><input type="range" id="pamt" min="0" max="100" step="1"></label>
      </div>
      <p class="pinfo" id="pinfo"></p>`;
    drawWheel();
    syncPaint();
    const wh = tb.querySelector('#cwheel');
    const pickAt = (e) => {
      const r = wh.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      hsv.h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
      hsv.s = Math.min(1, Math.hypot(x, y) / 0.47);
      if (hsv.v < 0.05) hsv.v = 0.85;   // aus Schwarz heraus: sichtbar machen
      changeColor();
    };
    let down = false;
    wh.addEventListener('pointerdown', (e) => { down = true; wh.setPointerCapture(e.pointerId); pickAt(e); });
    wh.addEventListener('pointermove', (e) => { if (down) pickAt(e); });
    wh.addEventListener('pointerup', () => { down = false; });
    wh.addEventListener('pointercancel', () => { down = false; });
    tb.querySelector('#psat').addEventListener('input', (e) => { hsv.s = e.target.value / 100; changeColor(); });
    tb.querySelector('#pval').addEventListener('input', (e) => { hsv.v = e.target.value / 100; changeColor(); });
    const pearlIn = () => {
      pearlHsv.h = +tb.querySelector('#phue').value; pearlHsv.s = tb.querySelector('#psat2').value / 100;
      ensureFx(); draft.fx.pearl = hsvToHex(pearlHsv.h, pearlHsv.s, 1); draft.fx.amt = tb.querySelector('#pamt').value / 100;
      preview(); setButton();
    };
    ['#phue', '#psat2', '#pamt'].forEach((s) => tb.querySelector(s).addEventListener('input', pearlIn));
  }
  function ensureFx() {
    if (!draft.fx) draft.fx = { hex: hsvToHex(hsv.h, hsv.s, hsv.v), finish: oldFinish(factoryHex()), pearl: hsvToHex(pearlHsv.h, pearlHsv.s, 1), amt: 0.6 };
  }
  function changeColor() {
    ensureFx();
    draft.fx.hex = hsvToHex(hsv.h, hsv.s, hsv.v);
    syncPaint(); preview(); setButton();
  }
  function drawWheel() {
    const c = tb.querySelector('#cwheel'), g = c.getContext('2d'), W = c.width, R = W * 0.47;
    const img = g.createImageData(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x - W / 2, dy = y - W / 2, d = Math.hypot(dx, dy);
      const i = (y * W + x) * 4;
      if (d > R + 1) { img.data[i + 3] = 0; continue; }
      const n = hsvToHex(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, Math.min(1, d / R), 1);
      img.data[i] = n >> 16; img.data[i + 1] = (n >> 8) & 255; img.data[i + 2] = n & 255;
      img.data[i + 3] = d > R ? Math.round(255 * (R + 1 - d)) : 255;
    }
    g.putImageData(img, 0, 0);
    c.dataset.base = '1';
    c._base = g.getImageData(0, 0, W, W);
  }
  function syncPaint() {
    if (!tb) return;
    const hex = draft.fx ? draft.fx.hex : factoryHex();
    const c = tb.querySelector('#cwheel');
    if (c && c._base) {
      // Markierung auf dem Kreis
      const g = c.getContext('2d'), W = c.width, R = W * 0.47;
      g.putImageData(c._base, 0, 0);
      const a = (hsv.h * Math.PI) / 180, x = W / 2 + Math.cos(a) * hsv.s * R, y = W / 2 + Math.sin(a) * hsv.s * R;
      g.lineWidth = 5; g.strokeStyle = '#0a0b0d'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.stroke();
    }
    const q = (s) => tb.querySelector(s);
    if (q('#pfield')) q('#pfield').style.background = hex6(hex);
    if (q('#phex')) q('#phex').textContent = draft.fx ? hex6(hex) : `Werk · ${hex6(hex)}`;
    if (q('#psat')) { q('#psat').value = hsv.s * 100; q('#psat').style.setProperty('--a', hex6(hsvToHex(hsv.h, 0, hsv.v))); q('#psat').style.setProperty('--b', hex6(hsvToHex(hsv.h, 1, hsv.v))); }
    if (q('#pval')) { q('#pval').value = hsv.v * 100; q('#pval').style.setProperty('--b', hex6(hsvToHex(hsv.h, hsv.s, 1))); }
    if (q('#phue')) { q('#phue').value = pearlHsv.h; q('#psat2').value = pearlHsv.s * 100; q('#pamt').value = (draft.fx ? draft.fx.amt : 0.6) * 100; }
    if (q('[data-werk]')) q('[data-werk]').classList.toggle('on', !draft.fx);
    tb.querySelectorAll('[data-fin]').forEach((b) => b.setAttribute('aria-checked', String(!!draft.fx && b.dataset.fin === draft.fx.finish)));
    if (q('#pearl')) q('#pearl').hidden = !(draft.fx && draft.fx.finish === 'perl');
    if (q('#pinfo')) {
      q('#pinfo').innerHTML = cust.paintUnlock
        ? `${svg('check', 14)} Freie Lackwahl für dieses Auto freigeschaltet – alle Farben und Oberflächen gratis.`
        : `Freie Lackwahl: einmalig ${crTxt(PAINT_PRICE)} für dieses Auto, danach alle Farben und Oberflächen gratis. Werkslack ist immer kostenlos. Guthaben: ${crTxt(save.coins)}`;
    }
  }

  // ---------------------------------------------------------------- Felgen
  function renderWheels() {
    const rims = SHOP_CATS.find((c) => c.key === 'rims');
    const pick = rimPick || cust.rims.sel;
    tb.innerHTML = `<div class="osec"><div class="oh">Montiert</div>
        <div class="wmount"><span class="wic">${ic('rim', 30)}</span><span class="wn"><b>Serienfelge</b><small>Werksrad dieses Autos · kostenlos</small></span><span class="wst on">${svg('check', 14)}Montiert</span></div></div>
      <div class="osec"><div class="oh">Farbe der Serienfelge</div>
        <div class="swatches">${rims.options.map(([k, name, hx]) => `<button class="sw${k === pick ? ' on' : ''}" data-rim="${k}" aria-label="${name}" style="--c:${hex6(hx)}">${cust.rims.owned.includes(k) ? '' : `<span class="lk">${svg('lock', 12)}</span>`}</button>`).join('')}</div>
        <div class="carname small">${esc(optionOf('rims', pick)[1])} · ${cust.rims.sel === pick ? 'montiert' : cust.rims.owned.includes(pick) ? 'im Besitz' : `Vorschau · ${crTxt(RIM_PRICE)}`}</div></div>
      <div class="osec"><div class="oh">Tuning-Felgen <small>Katalog für alle Autos</small></div>
        <div class="wgrid">${WHEELS.map((w) => {
          const st = wheelState(cust, car.key, w.id);
          return `<button class="wcard${st === 'soon' ? ' soon' : ''}" data-wheel="${w.id}"><span class="wic">${ic('rim', 34)}</span><b>${esc(w.name)}</b>
            <small>${st === 'soon' ? 'Demnächst verfügbar' : st === 'nofit' ? 'Passt nicht' : st === 'mounted' ? 'Montiert' : st === 'owned' ? 'Im Besitz' : crTxt(w.price)}</small>
            ${st === 'soon' ? `<em>geplant ${crTxt(w.price)}</em>` : ''}</button>`;
        }).join('')}</div></div>`;
  }
  function wheelInfo(id) {
    const w = WHEELS.find((x) => x.id === id);
    // nur Information: keine Vorschau, kein Kauf, keine Montage
    modal(`<div class="buyconf"><h3>${esc(w.name)}</h3><p class="bname">Tuning-Felge · Demnächst verfügbar</p>
      <div class="wbig">${ic('rim', 84)}</div>
      <p class="tuinfo">${esc(w.info)}.</p>
      <dl><dt>Status</dt><dd>Demnächst verfügbar</dd><dt>Geplanter Preis</dt><dd>${crTxt(w.price)}</dd><dt>Passende Größen</dt><dd>nach Prüfung am Fahrzeug</dd></dl>
      <button class="carbtn wide" data-close>Schließen</button></div>`);
  }

  // ---------------------------------------------------------------- Sticker
  function renderStickers() {
    const n = draft.stickers.length;
    const s = sel >= 0 ? draft.stickers[sel] : null;
    tb.innerHTML = `<div class="stbar">
        <div class="seg" role="radiogroup" aria-label="Modus">
          <button role="radio" data-mode="drehen" aria-checked="${mode === 'drehen'}">${ic('orbit', 18)}Drehen</button>
          <button role="radio" data-mode="platzieren" aria-checked="${mode === 'platzieren'}">${ic('pin', 18)}Platzieren</button>
        </div>
        <button class="ib" data-undo aria-label="Rückgängig"${hist.length ? '' : ' disabled'}>${ic('undo')}</button>
        <button class="ib" data-redo aria-label="Wiederholen"${fut.length ? '' : ' disabled'}>${ic('redo')}</button>
      </div>
      ${s ? '' : `<div class="chips stcats">${STICKER_CATS.map(([k, nm]) => `<button data-stcat="${k}" class="${k === stCat ? 'on' : ''}">${nm}</button>`).join('')}</div>
      <div class="stlist">${Object.entries(STICKERS).filter(([, d]) => d.cat === stCat).map(([k, d]) => `<button class="stk${armed === k ? ' armed' : ''}" data-st="${k}" aria-label="${esc(d.name)}"><img src="${stickerThumb(k)}" alt=""></button>`).join('')}</div>`}
      <p class="sthint" id="sthint">${hint()}</p>
      ${s ? `<div class="sttools">
        <div class="stsel"><b>${esc(STICKERS[s.t].name)}</b><small>${sel + 1} von ${n}</small><button class="stnew" data-act="new">+ Neuer Sticker</button></div>
        <label class="osl"><span>Drehung</span><input type="range" id="strot" min="-180" max="180" step="1" value="${Math.round((s.r * 180) / Math.PI)}"></label>
        <label class="osl"><span>Größe</span><input type="range" id="stsize" min="8" max="160" step="1" value="${Math.round(s.s * 100)}"></label>
        <div class="stbtns">
          <button class="ib" data-act="dup" aria-label="Duplizieren"${n >= MAX_STICKERS ? ' disabled' : ''}>${ic('copy')}</button>
          <button class="ib" data-act="up" aria-label="Nach vorn"${sel < n - 1 ? '' : ' disabled'}>${ic('up')}</button>
          <button class="ib" data-act="down" aria-label="Nach hinten"${sel > 0 ? '' : ' disabled'}>${ic('down')}</button>
          <button class="ib del" data-act="del" aria-label="Löschen">${ic('trash')}</button>
        </div></div>` : ''}`;
    const rot = tb.querySelector('#strot'), size = tb.querySelector('#stsize');
    if (rot) {
      rot.addEventListener('pointerdown', snapshot); size.addEventListener('pointerdown', snapshot);
      rot.addEventListener('keydown', snapshot); size.addEventListener('keydown', snapshot);
      rot.addEventListener('input', () => { draft.stickers[sel].r = (rot.value * Math.PI) / 180; preview(); setButton(); });
      size.addEventListener('input', () => { draft.stickers[sel].s = size.value / 100; preview(); setButton(); });
    }
  }
  function hint() {
    if (mode === 'drehen') return 'Ziehen dreht das Auto, nach oben/unten ändert den Blickwinkel, zwei Finger zoomen. Zum Aufkleben „Platzieren“ wählen.';
    if (armed) return `Tippe auf eine lackierte Stelle, um „${esc(STICKERS[armed].name)}“ aufzukleben.`;
    if (sel >= 0) return 'Sticker ziehen zum Verschieben oder auf eine andere Stelle tippen. Antippen eines Stickers wählt ihn aus.';
    return draft.stickers.length >= MAX_STICKERS ? `Maximal ${MAX_STICKERS} Sticker pro Auto.` : 'Wähle oben einen Sticker oder tippe einen aufgeklebten an.';
  }
  function flash(t) { const e = tb && tb.querySelector('#sthint'); if (e) { e.textContent = t; e.classList.add('warn'); setTimeout(() => { if (e.isConnected) { e.classList.remove('warn'); e.textContent = hint(); } }, 1800); } }
  // Rückgängig/Wiederholen: Zustand der Sticker vor jeder Änderung merken
  let snapTaken = false;
  function snapshot() { if (snapTaken) return; hist.push(JSON.stringify(draft.stickers)); if (hist.length > 60) hist.shift(); fut = []; snapTaken = true; setTimeout(() => { snapTaken = false; }, 0); }
  const commitEdit = () => { snapTaken = false; };

  // Bühne: im Modus „Platzieren“ gehören einzelne Finger/Klicks dem Sticker, sonst dem Drehen
  let drag = null;
  function pointer(type, e) {
    if (type === 'down') {
      const hit = garage.pick(e.clientX, e.clientY);
      if (armed) {
        if (!hit) return;
        if (hit.kind !== 'paint') { flash('Hier geht kein Sticker: Scheiben, Leuchten, Reifen und Kennzeichen sind geschützt.'); return; }
        if (draft.stickers.length >= MAX_STICKERS) { flash(`Maximal ${MAX_STICKERS} Sticker pro Auto.`); return; }
        snapshot();
        draft.stickers.push({ t: armed, p: hit.point, n: hit.normal, r: 0, s: sizeOf(armed) });
        sel = draft.stickers.length - 1; armed = null;
        drag = { moved: false };
        sound.play('tap', { gain: 0.5 });
        preview(); renderStickers(); setButton();
        return;
      }
      if (hit && hit.kind === 'sticker') { sel = hit.index; drag = { moved: false, snap: false }; renderStickers(); setButton(); return; }
      if (hit && hit.kind === 'paint' && sel >= 0) {
        snapshot();
        Object.assign(draft.stickers[sel], { p: hit.point, n: hit.normal });
        drag = { moved: true }; preview(); setButton(); return;
      }
      if (hit && hit.kind === 'protected') flash('Hier geht kein Sticker: Scheiben, Leuchten, Reifen und Kennzeichen sind geschützt.');
      return;
    }
    if (type === 'move' && drag && sel >= 0) {
      const hit = garage.pick(e.clientX, e.clientY, true);
      if (!hit || hit.kind !== 'paint') return;
      if (!drag.moved && !drag.snap) { snapshot(); drag.snap = true; }
      drag.moved = true;
      Object.assign(draft.stickers[sel], { p: hit.point, n: hit.normal });
      preview(); setButton();
      return;
    }
    if (type === 'up' && drag) { drag = null; commitEdit(); renderStickers(); }
  }

  function stickerAct(a) {
    const n = draft.stickers.length;
    if (a === 'new') { sel = -1; mode = 'platzieren'; renderStickers(); return; }
    if (sel < 0) return;
    snapshot();
    const s = draft.stickers[sel];
    if (a === 'del') { draft.stickers.splice(sel, 1); sel = -1; }
    else if (a === 'dup' && n < MAX_STICKERS) {
      // Kopie leicht versetzt auf der Karosserie
      const c = clone(s);
      const moved = garage.snap(c.p, c.n, s.s * 0.8, s.r);
      if (moved) { c.p = moved.point; c.n = moved.normal; }
      draft.stickers.splice(sel + 1, 0, c); sel += 1;
    } else if (a === 'up' && sel < n - 1) { [draft.stickers[sel], draft.stickers[sel + 1]] = [draft.stickers[sel + 1], draft.stickers[sel]]; sel += 1; }
    else if (a === 'down' && sel > 0) { [draft.stickers[sel], draft.stickers[sel - 1]] = [draft.stickers[sel - 1], draft.stickers[sel]]; sel -= 1; }
    commitEdit();
    preview(); renderStickers(); setButton();
  }

  // ---------------------------------------------------------------- Klicks im Panel
  function click(e) {
    const t = e.target;
    const fin = t.closest('[data-fin]');
    if (fin) { ensureFx(); draft.fx.finish = fin.dataset.fin; if (draft.fx.finish === 'perl' && !draft.fx.pearl) draft.fx.pearl = hsvToHex(pearlHsv.h, pearlHsv.s, 1); syncPaint(); preview(); setButton(); sound.play('tap', { gain: 0.4 }); return true; }
    if (t.closest('[data-werk]')) { draft.fx = null; hsv = hexToHsv(factoryHex()); syncPaint(); preview(); setButton(); sound.play('tap', { gain: 0.4 }); return true; }
    const rim = t.closest('[data-rim]');
    if (rim) { rimPick = rim.dataset.rim; preview(); renderWheels(); setButton(); sound.play('tap', { gain: 0.4 }); return true; }
    const wh = t.closest('[data-wheel]');
    if (wh) { wheelInfo(wh.dataset.wheel); sound.play('tap', { gain: 0.4 }); return true; }
    const md = t.closest('[data-mode]');
    if (md) { mode = md.dataset.mode; if (mode === 'drehen') armed = null; renderStickers(); sound.play('tap', { gain: 0.4 }); return true; }
    const cat = t.closest('[data-stcat]');
    if (cat) { stCat = cat.dataset.stcat; renderStickers(); return true; }
    const st = t.closest('[data-st]');
    if (st) {
      armed = armed === st.dataset.st ? null : st.dataset.st;
      if (armed) { mode = 'platzieren'; sel = -1; }
      renderStickers(); sound.play('tap', { gain: 0.4 }); return true;
    }
    const act = t.closest('[data-act]');
    if (act) { stickerAct(act.dataset.act); sound.play('tap', { gain: 0.45 }); return true; }
    if (t.closest('[data-undo]') && hist.length) { fut.push(JSON.stringify(draft.stickers)); draft.stickers = JSON.parse(hist.pop()); sel = Math.min(sel, draft.stickers.length - 1); preview(); renderStickers(); setButton(); return true; }
    if (t.closest('[data-redo]') && fut.length) { hist.push(JSON.stringify(draft.stickers)); draft.stickers = JSON.parse(fut.pop()); sel = Math.min(sel, draft.stickers.length - 1); preview(); renderStickers(); setButton(); return true; }
    return false;
  }

  // ---------------------------------------------------------------- Übernehmen / Kaufen
  function commit() {
    cust.fx = clone(draft.fx);
    if (!cust.fx) cust.paint.sel = car.paint;
    cust.stickers = clone(draft.stickers);
    writeSave(save);
    saved = clone(draft);
    h.refresh(); h.onApply();
    garage.preview(previewSel());
  }
  function button() {
    if (tab === 'felgen') {
      const pick = rimPick || cust.rims.sel;
      if (cust.rims.owned.includes(pick)) { cust.rims.sel = pick; writeSave(save); rimPick = null; sound.play('tap', { gain: 0.6 }); h.onApply(); renderWheels(); setButton(); return; }
      confirmBuy(`Felgenfarbe ${esc(optionOf('rims', pick)[1])}`, RIM_PRICE, () => {
        if (save.coins < RIM_PRICE || cust.rims.owned.includes(pick)) return false;
        save.coins -= RIM_PRICE; cust.rims.owned.push(pick); cust.rims.sel = pick; rimPick = null; writeSave(save); return true;
      }, () => { renderWheels(); setButton(); });
      return;
    }
    if (!dirty()) return;
    if (needsPay()) {
      confirmBuy('Freie Lackwahl', PAINT_PRICE, () => {
        if (cust.paintUnlock || save.coins < PAINT_PRICE) return false;
        save.coins -= PAINT_PRICE; cust.paintUnlock = true; return true;
      }, () => { commit(); if (tab === 'lack') syncPaint(); setButton(); });
      return;
    }
    commit(); sound.play('tap', { gain: 0.6 });
    if (tab === 'lack') syncPaint(); else renderStickers();
    setButton();
  }
  function confirmBuy(what, price, pay, done) {
    modal(`<div class="buyconf"><h3>${what}</h3><p class="bname">${esc(car.name)}</p>
      <dl><dt>Preis</dt><dd>${crTxt(price)}</dd><dt>Guthaben</dt><dd>${crTxt(save.coins)}</dd><dt>Danach</dt><dd>${crTxt(save.coins - price)}</dd></dl>
      <button class="carbtn buy wide" data-buy>Kaufen und übernehmen</button><button class="carbtn wide" data-close>Abbrechen</button></div>`, (m) => {
      m.querySelector('[data-buy]').addEventListener('click', () => {
        const ok = pay();          // zieht höchstens einmal ab
        closeModal();
        if (!ok) return;
        sound.play('coins');
        h.refresh(); h.onApply();
        done();
      });
    });
  }

  return { enter, leave, render, click, button, pointer, placing, dirty: () => !!draft && dirty() };
}
