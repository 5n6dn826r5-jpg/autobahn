// HIGHWAY OVERDOSE – Optik-Menü im Tuning: Tabs Lack, Sticker.
// Alles erscheint sofort in der 3D-Vorschau; gespeichert (und ggf. bezahlt) wird erst mit „Übernehmen“ bzw. nach Bestätigung.
// Wer die Optik verlässt, ohne zu übernehmen, bekommt den gespeicherten Zustand zurück.
import { optionOf } from './custom.js?v=20261230024402';
import { selOf } from './save.js?v=20261230024402';
import { masteryOf } from './mastery.js?v=20261230024402';
import { FINISHES, PASS_PAINTS, sanitizeFx, STICKERS, STICKER_CATS, MAX_STICKERS, stickerThumb, oldFinish } from './optik.js?v=20261230024402';
import { OPTIK_PREIS } from './preise.js?v=20261230024402';
import { zahle, kaufDialog } from './kauf.js?v=20261230024402';
import { t, th, roh, beiWechsel } from './i18n.js?v=20261230024402';

const I = {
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
const BOOST_PRICE = OPTIK_PREIS.boost;    // Boost-Farbe: einmal je Auto, Original bleibt gratis – nur Optik, kein Leistungsplus
// Textschlüssel des Namens, Farbe
const BOOST_PRESETS = [['custom.color.neonBlue', 0x1f6bff], ['custom.color.iceBlue', 0x9fd8ff], ['custom.color.cyan', 0x00e5ff], ['custom.color.red', 0xff2a1a], ['custom.color.orange', 0xff7a00], ['custom.color.toxicGreen', 0x5cff1f], ['custom.color.violet', 0x8a3dff], ['custom.color.pink', 0xff2fb4], ['custom.color.goldenYellow', 0xffc21a], ['custom.color.white', 0xf4f7ff]];
const RIM_PRICE = OPTIK_PREIS.felgen;      // Felgenfarbe: einmal je Auto (wie früher eine Felgenfarbe), danach jede Farbe gratis
const PAINT_PRICE = OPTIK_PREIS.lack;   // freie Lackwahl: einmal je Auto
const SIZE = { nummer: 0.42, streifen: 0.6, form: 0.5, flamme: 1.15, sponsor: 0.62, tag: 0.8 };
const sizeOf = (t) => (t === 'side' ? 1.6 : t === 'twin' || t === 'twinB' ? 0.55
  : STICKERS[t].cat === 'tag' ? SIZE.tag * Math.min(1, STICKERS[t].aspect)   // Tags: längste Seite 0,8 m (Neon steht hochkant)
  : SIZE[STICKERS[t].cat]);

let offen = null;                         // Auffrischen der gerade sichtbaren Optik (es gibt höchstens eine)
beiWechsel(() => offen && offen());

export function createOptikUI(h) {
  // h: { save, garage, crTxt, esc, svg, modal, closeModal, sound, writeSave, refresh, fit3d, onApply }
  const { save, garage, crTxt, esc, svg, modal, closeModal, sound, writeSave } = h;
  let car = null, cust = null, saved = null, draft = null;
  let hsv = { h: 0, s: 0, v: 0 }, pearlHsv = { h: 215, s: 0.6, v: 1 };
  let mode = 'drehen', armed = null, sel = -1, stCat = 'nummer';
  let hist = [], fut = [];
  let tb = null, btn = null, tab = 'lack';
  let raf = 0;

  const factoryHex = () => optionOf('paint', car.paint)[2];
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(saved);
  // Pass-Lacke: im Battle Pass abgeholt -> für jedes eigene Auto gratis
  const rvWon = (id) => !!(save.rivals && save.rivals.won && save.rivals.won[id]);
  const passPaints = () => Object.keys(PASS_PAINTS).filter((k) => { const P = PASS_PAINTS[k]; if (P.mastery) return save.cars.owned.includes(car.key) && masteryOf(save, car.key).lvl >= P.mastery; return P.rival ? P.car === car.key && rvWon(P.rival) : save.pass && Array.isArray(save.pass.soon) && save.pass.soon.includes(k); });
  const samefx = (a, b) => JSON.stringify(sanitizeFx(a)) === JSON.stringify(sanitizeFx(b));
  const isPassFx = (fx) => !!fx && passPaints().some((k) => samefx(PASS_PAINTS[k].fx, fx));
  const needsPay = () => !!draft.fx && !cust.paintUnlock && JSON.stringify(draft.fx) !== JSON.stringify(saved.fx) && !isPassFx(draft.fx);
  const needsBoostPay = () => draft.boost !== null && !cust.boostUnlock && draft.boost !== saved.boost;
  const needsRimPay = () => draft.rimFx !== null && !cust.rimUnlock && draft.rimFx !== saved.rimFx;
  const previewSel = () => ({ ...selOf(cust), paint: car.paint, fx: draft.fx, rimFx: draft.rimFx, boost: draft.boost, stickers: draft.stickers });
  const preview = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => garage.preview(previewSel())); };

  function enter(c, cu) {
    car = c; cust = cu;
    saved = { fx: clone(cust.fx), stickers: clone(cust.stickers), rimFx: cust.rimFx ?? null, boost: cust.boost ?? null };
    draft = clone(saved);
    hsv = hexToHsv(draft.fx ? draft.fx.hex : factoryHex());
    if (draft.fx) pearlHsv = hexToHsv(draft.fx.pearl);
    hist = []; fut = []; sel = -1; armed = null;
  }
  /** Optik verlassen (anderer Bereich, anderes Auto, Menü zu): ohne Übernahme gilt wieder der gespeicherte Stand */
  function leave() {
    offen = null;
    if (!car) return;
    cancelAnimationFrame(raf);
    draft = clone(saved); sel = -1; armed = null; mode = 'drehen';
    garage.boostPreview(false);
    garage.preview(selOf(cust));
    garage.resetView();
  }
  /** nicht übernommene Auswahl mitnehmen (Ausflug in den Shop) und danach wieder einsetzen */
  const entwurf = () => (car && draft && dirty() ? clone(draft) : null);
  function setzeEntwurf(d) {
    if (!car || !d) return;
    draft = { ...clone(saved), ...clone(d) };
    hsv = hexToHsv(draft.fx ? draft.fx.hex : factoryHex());
    if (draft.fx) pearlHsv = hexToHsv(draft.fx.pearl);
    preview();
  }
  const placing = () => tab === 'sticker' && mode === 'platzieren';

  // ---------------------------------------------------------------- Rendern
  /** Preis als Wert für th() */
  const preis = (n) => () => roh(crTxt(n));
  /** nach einem Sprachwechsel neu beschriften; Entwurf, Auswahl und gespeicherter Stand bleiben */
  function auffrischen() {
    if (!draft || !tb || !tb.isConnected || !tb.querySelector(tab === 'sticker' ? '#sthint' : '#pinfo')) return;
    if (tab === 'lack') renderPaint(); else if (tab === 'felgen') renderRim(); else if (tab === 'boost') renderBoost(); else renderStickers();
    setButton();
  }
  function render(target, button, which) {
    tb = target; btn = button; tab = which; offen = auffrischen;
    garage.hold = true;
    garage.boostPreview(tab === 'boost');
    if (tab === 'lack') renderPaint();
    else if (tab === 'felgen') renderRim();
    else if (tab === 'boost') renderBoost();
    else renderStickers();
    setButton();
    h.fit3d();
  }

  function setButton() {
    btn.className = 'carbtn'; btn.disabled = false;
    if (!dirty()) { btn.innerHTML = `${svg('check', 18)}${th('custom.button.applied')}`; btn.classList.add('own'); btn.disabled = true; return; }
    if (needsBoostPay()) {
      if (save.coins < BOOST_PRICE) { btn.innerHTML = `${svg('lock', 18)}${th('optic.boost.button.missing', { price: preis(BOOST_PRICE - save.coins) })}`; btn.disabled = true; }
      else { btn.innerHTML = th('optic.boost.button.buy', { price: preis(BOOST_PRICE) }); btn.classList.add('buy'); }
      return;
    }
    if (needsRimPay()) {
      if (save.coins < RIM_PRICE) { btn.innerHTML = `${svg('lock', 18)}${th('optic.rims.button.missing', { price: preis(RIM_PRICE - save.coins) })}`; btn.disabled = true; }
      else { btn.innerHTML = th('optic.rims.button.buy', { price: preis(RIM_PRICE) }); btn.classList.add('buy'); }
      return;
    }
    if (needsPay()) {
      if (save.coins < PAINT_PRICE) { btn.innerHTML = `${svg('lock', 18)}${th('optic.paint.button.missing', { price: preis(PAINT_PRICE - save.coins) })}`; btn.disabled = true; }
      else { btn.innerHTML = th('optic.paint.button.buy', { price: preis(PAINT_PRICE) }); btn.classList.add('buy'); }
      return;
    }
    btn.textContent = t('custom.button.apply'); btn.classList.add('go');
  }

  // ---------------------------------------------------------------- Felgen: nur Farbe (Farbkreis wie beim Lack)
  let rimHsv = { h: 0, s: 0, v: 0.75 };
  function renderRim() {
    if (draft.rimFx !== null) rimHsv = hexToHsv(draft.rimFx);
    tb.innerHTML = `<div class="paintrow">
        <canvas class="cwheel" id="cwheel" width="320" height="320" aria-label="${th('optic.rims.wheel')}"></canvas>
        <div class="pcol">
          <div class="pfrow"><div class="pfield" id="pfield"></div><button class="werk${draft.rimFx === null ? ' on' : ''}" data-rimserie>${th('tuning.stock')}</button></div>
          <div class="phex" id="phex"></div>
          <label class="osl"><span>${th('custom.slider.saturation')}</span><input type="range" id="psat" min="0" max="100" step="0.5"></label>
          <label class="osl"><span>${th('custom.slider.brightness')}</span><input type="range" id="pval" min="0" max="100" step="0.5"></label>
        </div>
      </div><p class="pinfo" id="pinfo"></p>`;
    drawWheel();
    syncRim();
    const wh = tb.querySelector('#cwheel');
    const pickAt = (e) => {
      const r = wh.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      rimHsv.h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360; rimHsv.s = Math.min(1, Math.hypot(x, y) / 0.47);
      if (rimHsv.v < 0.05) rimHsv.v = 0.75;
      rimChange();
    };
    let down = false;
    wh.addEventListener('pointerdown', (e) => { down = true; wh.setPointerCapture(e.pointerId); pickAt(e); });
    wh.addEventListener('pointermove', (e) => { if (down) pickAt(e); });
    wh.addEventListener('pointerup', () => { down = false; });
    wh.addEventListener('pointercancel', () => { down = false; });
    tb.querySelector('#psat').addEventListener('input', (e) => { rimHsv.s = e.target.value / 100; rimChange(); });
    tb.querySelector('#pval').addEventListener('input', (e) => { rimHsv.v = e.target.value / 100; rimChange(); });
    tb.querySelector('[data-rimserie]').addEventListener('click', () => { draft.rimFx = null; syncRim(); preview(); setButton(); sound.play('tap', { gain: 0.4 }); });
  }
  function rimChange() { draft.rimFx = hsvToHex(rimHsv.h, rimHsv.s, rimHsv.v); syncRim(); preview(); setButton(); }
  function syncRim() {
    const c = tb.querySelector('#cwheel'), q = (x) => tb.querySelector(x);
    if (c && c._base) {
      const g = c.getContext('2d'), W = c.width, R = W * 0.47;
      g.putImageData(c._base, 0, 0);
      if (draft.rimFx !== null) {
        const a = (rimHsv.h * Math.PI) / 180, x = W / 2 + Math.cos(a) * rimHsv.s * R, y = W / 2 + Math.sin(a) * rimHsv.s * R;
        g.lineWidth = 5; g.strokeStyle = '#0a0b0d'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.stroke();
      }
    }
    q('#pfield').style.background = draft.rimFx === null ? 'linear-gradient(135deg,#d9dde2,#7d848c)' : hex6(draft.rimFx);
    q('#phex').textContent = draft.rimFx === null ? t('optic.rims.stock') : hex6(draft.rimFx);
    q('[data-rimserie]').classList.toggle('on', draft.rimFx === null);
    q('#psat').value = rimHsv.s * 100; q('#pval').value = rimHsv.v * 100;
    q('#psat').style.setProperty('--a', hex6(hsvToHex(rimHsv.h, 0, rimHsv.v))); q('#psat').style.setProperty('--b', hex6(hsvToHex(rimHsv.h, 1, rimHsv.v)));
    q('#pval').style.setProperty('--b', hex6(hsvToHex(rimHsv.h, rimHsv.s, 1)));
    q('#pinfo').innerHTML = cust.rimUnlock
      ? `${svg('check', 14)} ${th('optic.rims.unlocked')}`
      : th('optic.rims.offer', { price: preis(RIM_PRICE), balance: preis(save.coins) });
  }

  // ---------------------------------------------------------------- Boost-Farbe: Vorlagen + Farbkreis, Vorschau mit Boost-Stößen
  let boostHsv = { h: 215, s: 0.9, v: 1 };
  function renderBoost() {
    if (draft.boost !== null) boostHsv = hexToHsv(draft.boost);
    tb.innerHTML = `<div class="bpre" role="group" aria-label="${th('optic.boost.presets')}">
        <button data-bpre="-1" class="bvor"><i style="background:linear-gradient(135deg,#cdeeff,#2f7dff)"></i>${th('optic.boost.original')}</button>
        ${BOOST_PRESETS.map(([n, c], i) => `<button data-bpre="${i}" class="bvor"><i style="background:${hex6(c)}"></i>${th(n)}</button>`).join('')}
      </div>
      <div class="paintrow">
        <canvas class="cwheel" id="cwheel" width="320" height="320" aria-label="${th('optic.boost.wheel')}"></canvas>
        <div class="pcol">
          <div class="pfrow"><div class="pfield" id="pfield"></div></div>
          <div class="phex" id="phex"></div>
          <label class="osl"><span>${th('custom.slider.saturation')}</span><input type="range" id="psat" min="0" max="100" step="0.5"></label>
          <label class="osl"><span>${th('custom.slider.brightness')}</span><input type="range" id="pval" min="20" max="100" step="0.5"></label>
        </div>
      </div><p class="pinfo" id="pinfo"></p>`;
    drawWheel();
    syncBoost();
    const wh = tb.querySelector('#cwheel');
    const pickAt = (e) => {
      const r = wh.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      boostHsv.h = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360; boostHsv.s = Math.min(1, Math.hypot(x, y) / 0.47);
      if (boostHsv.v < 0.3) boostHsv.v = 1;
      boostChange();
    };
    let down = false;
    wh.addEventListener('pointerdown', (e) => { down = true; wh.setPointerCapture(e.pointerId); pickAt(e); });
    wh.addEventListener('pointermove', (e) => { if (down) pickAt(e); });
    wh.addEventListener('pointerup', () => { down = false; });
    wh.addEventListener('pointercancel', () => { down = false; });
    tb.querySelector('#psat').addEventListener('input', (e) => { boostHsv.s = e.target.value / 100; boostChange(); });
    tb.querySelector('#pval').addEventListener('input', (e) => { boostHsv.v = e.target.value / 100; boostChange(); });
    tb.querySelectorAll('[data-bpre]').forEach((b) => b.addEventListener('click', () => {
      const i = +b.dataset.bpre;
      draft.boost = i < 0 ? null : BOOST_PRESETS[i][1];
      if (draft.boost !== null) boostHsv = hexToHsv(draft.boost);
      syncBoost(); preview(); setButton(); sound.play('tap', { gain: 0.4 });
    }));
  }
  function boostChange() { draft.boost = hsvToHex(boostHsv.h, boostHsv.s, boostHsv.v); syncBoost(); preview(); setButton(); }
  function syncBoost() {
    const c = tb.querySelector('#cwheel'), q = (x) => tb.querySelector(x);
    if (c && c._base) {
      const g = c.getContext('2d'), W = c.width, R = W * 0.47;
      g.putImageData(c._base, 0, 0);
      if (draft.boost !== null) {
        const a = (boostHsv.h * Math.PI) / 180, x = W / 2 + Math.cos(a) * boostHsv.s * R, y = W / 2 + Math.sin(a) * boostHsv.s * R;
        g.lineWidth = 5; g.strokeStyle = '#0a0b0d'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.stroke();
      }
    }
    q('#pfield').style.background = draft.boost === null ? 'linear-gradient(135deg,#cdeeff,#2f7dff)' : hex6(draft.boost);
    q('#phex').textContent = draft.boost === null ? t('optic.boost.original') : hex6(draft.boost);
    tb.querySelectorAll('[data-bpre]').forEach((b) => { const i = +b.dataset.bpre; b.classList.toggle('on', i < 0 ? draft.boost === null : draft.boost === BOOST_PRESETS[i][1]); });
    q('#psat').value = boostHsv.s * 100; q('#pval').value = boostHsv.v * 100;
    q('#psat').style.setProperty('--a', hex6(hsvToHex(boostHsv.h, 0, boostHsv.v))); q('#psat').style.setProperty('--b', hex6(hsvToHex(boostHsv.h, 1, boostHsv.v)));
    q('#pval').style.setProperty('--b', hex6(hsvToHex(boostHsv.h, boostHsv.s, 1)));
    q('#pinfo').innerHTML = cust.boostUnlock
      ? `${svg('check', 14)} ${th('optic.boost.unlocked')}`
      : th('optic.boost.offer', { price: preis(BOOST_PRICE), balance: preis(save.coins) });
  }

  // ---------------------------------------------------------------- Lack
  function renderPaint() {
    const fin = draft.fx ? draft.fx.finish : null;
    tb.innerHTML = `<div class="paintrow">
        <canvas class="cwheel" id="cwheel" width="320" height="320" aria-label="${th('custom.colorWheel')}"></canvas>
        <div class="pcol">
          <div class="pfrow"><div class="pfield" id="pfield"></div><button class="werk${draft.fx ? '' : ' on'}" data-werk>${th('optic.paint.factory')}</button></div>
          <div class="phex" id="phex"></div>
          <label class="osl"><span>${th('custom.slider.saturation')}</span><input type="range" id="psat" min="0" max="100" step="0.5"></label>
          <label class="osl"><span>${th('custom.slider.brightness')}</span><input type="range" id="pval" min="0" max="100" step="0.5"></label>
        </div>
      </div>
      <div class="fins" role="radiogroup" aria-label="${th('optic.finish.label')}">${FINISHES.map(([k, n]) => `<button role="radio" data-fin="${k}" aria-checked="${k === fin}" title="${esc(n)}">${esc(n)}</button>`).join('')}</div>
      ${passPaints().length ? `<div class="ppaints" role="radiogroup" aria-label="${th('optic.passPaint.group')}"><span class="ppk">${svg('star', 13)}${th('optic.passPaint.title')}<b id="ppname"></b></span>${passPaints().map((k) => { const P = PASS_PAINTS[k];
        return `<button role="radio" data-ppaint="${k}" aria-checked="${isPassFx(draft.fx) && samefx(P.fx, draft.fx)}" class="fin-${P.fx.finish}" style="--c:${hex6(P.fx.hex)};--p:${hex6(P.fx.pearl)}" title="${esc(P.name)}" aria-label="${esc(P.name)}"><i></i></button>`; }).join('')}</div>` : ''}
      <div class="pearl" id="pearl"${fin === 'perl' && !isPassFx(draft.fx) ? '' : ' hidden'}>
        <label class="osl hue"><span>${th('optic.pearl.color')}</span><input type="range" id="phue" min="0" max="360" step="1"></label>
        <label class="osl"><span>${th('optic.pearl.saturation')}</span><input type="range" id="psat2" min="0" max="100" step="1"></label>
        <label class="osl"><span>${th('optic.pearl.strength')}</span><input type="range" id="pamt" min="0" max="100" step="1"></label>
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
    tb.querySelectorAll('[data-ppaint]').forEach((b) => b.addEventListener('click', () => {
      const P = PASS_PAINTS[b.dataset.ppaint];
      draft.fx = { ...sanitizeFx(P.fx) };
      hsv = hexToHsv(P.fx.hex); pearlHsv = { ...hexToHsv(P.fx.pearl), v: 1 };
      tb.querySelectorAll('[data-ppaint]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
      syncPaint(); preview(); setButton();
    }));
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
    if (q('#phex')) q('#phex').textContent = draft.fx ? hex6(hex) : t('optic.paint.factoryHex', { hex: hex6(hex) });
    if (q('#psat')) { q('#psat').value = hsv.s * 100; q('#psat').style.setProperty('--a', hex6(hsvToHex(hsv.h, 0, hsv.v))); q('#psat').style.setProperty('--b', hex6(hsvToHex(hsv.h, 1, hsv.v))); }
    if (q('#pval')) { q('#pval').value = hsv.v * 100; q('#pval').style.setProperty('--b', hex6(hsvToHex(hsv.h, hsv.s, 1))); }
    if (q('#phue')) { q('#phue').value = pearlHsv.h; q('#psat2').value = pearlHsv.s * 100; q('#pamt').value = (draft.fx ? draft.fx.amt : 0.6) * 100; }
    if (q('[data-werk]')) q('[data-werk]').classList.toggle('on', !draft.fx);
    tb.querySelectorAll('[data-fin]').forEach((b) => b.setAttribute('aria-checked', String(!!draft.fx && b.dataset.fin === draft.fx.finish)));
    tb.querySelectorAll('[data-ppaint]').forEach((b) => b.setAttribute('aria-checked', String(!!draft.fx && samefx(PASS_PAINTS[b.dataset.ppaint].fx, draft.fx))));
    // Perl-Regler nur beim frei gewählten Perleffekt, nicht bei fertigen Pass-Lacken
    if (q('#pearl')) q('#pearl').hidden = !(draft.fx && draft.fx.finish === 'perl' && !isPassFx(draft.fx));
    if (q('#ppname')) { const k = Object.keys(PASS_PAINTS).find((x) => draft.fx && samefx(PASS_PAINTS[x].fx, draft.fx)); q('#ppname').textContent = k ? ` · ${PASS_PAINTS[k].name}` : ''; }
    if (q('#pinfo')) {
      q('#pinfo').innerHTML = isPassFx(draft.fx) ? `${svg('star', 14)} ${th('optic.passPaint.info')}` : cust.paintUnlock
        ? `${svg('check', 14)} ${th('optic.paint.unlocked')}`
        : th('optic.paint.offer', { price: preis(PAINT_PRICE), balance: preis(save.coins) });
    }
  }

  // ---------------------------------------------------------------- Sticker
  function renderStickers() {
    const n = draft.stickers.length;
    const s = sel >= 0 ? draft.stickers[sel] : null;
    tb.innerHTML = `<div class="stbar">
        <div class="seg" role="radiogroup" aria-label="${th('optic.stickerTool.mode')}">
          <button role="radio" data-mode="drehen" aria-checked="${mode === 'drehen'}">${ic('orbit', 18)}${th('optic.stickerTool.rotateCar')}</button>
          <button role="radio" data-mode="platzieren" aria-checked="${mode === 'platzieren'}">${ic('pin', 18)}${th('optic.stickerTool.place')}</button>
        </div>
        <button class="ib" data-undo aria-label="${th('optic.stickerTool.undo')}"${hist.length ? '' : ' disabled'}>${ic('undo')}</button>
        <button class="ib" data-redo aria-label="${th('optic.stickerTool.redo')}"${fut.length ? '' : ' disabled'}>${ic('redo')}</button>
      </div>
      ${s ? '' : `<div class="chips stcats">${STICKER_CATS.filter(([k]) => k !== 'rival' || Object.values(STICKERS).some((d) => d.rival && rvWon(d.rival))).map(([k, nm]) => `<button data-stcat="${k}" class="${k === stCat ? 'on' : ''}">${esc(nm)}</button>`).join('')}</div>
      <div class="stlist">${Object.entries(STICKERS).filter(([, d]) => d.cat === stCat && (!d.rival || rvWon(d.rival))).map(([k, d]) => `<button class="stk${armed === k ? ' armed' : ''}" data-st="${k}"${d.thumbBg ? ` style="background:${d.thumbBg}"` : ''} aria-label="${esc(d.name)}"><img src="${stickerThumb(k)}" alt=""></button>`).join('')}</div>`}
      <p class="sthint" id="sthint">${hint()}</p>
      ${s ? `<div class="sttools">
        <div class="stsel"><b>${esc(STICKERS[s.t].name)}</b><small>${th('optic.stickerTool.position', { index: sel + 1, total: n })}</small><button class="stnew" data-act="new">${th('optic.stickerTool.new')}</button></div>
        <label class="osl"><span>${th('optic.stickerTool.rotation')}</span><input type="range" id="strot" min="-180" max="180" step="1" value="${Math.round((s.r * 180) / Math.PI)}"></label>
        <label class="osl"><span>${th('optic.stickerTool.size')}</span><input type="range" id="stsize" min="8" max="160" step="1" value="${Math.round(s.s * 100)}"></label>
        <div class="stbtns">
          <button class="ib" data-act="dup" aria-label="${th('optic.stickerTool.duplicate')}"${n >= MAX_STICKERS ? ' disabled' : ''}>${ic('copy')}</button>
          <button class="ib" data-act="up" aria-label="${th('optic.stickerTool.forward')}"${sel < n - 1 ? '' : ' disabled'}>${ic('up')}</button>
          <button class="ib" data-act="down" aria-label="${th('optic.stickerTool.backward')}"${sel > 0 ? '' : ' disabled'}>${ic('down')}</button>
          <button class="ib del" data-act="del" aria-label="${th('common.delete')}">${ic('trash')}</button>
        </div></div>` : ''}`;
    const rot = tb.querySelector('#strot'), size = tb.querySelector('#stsize');
    if (rot) {
      rot.addEventListener('pointerdown', snapshot); size.addEventListener('pointerdown', snapshot);
      rot.addEventListener('keydown', snapshot); size.addEventListener('keydown', snapshot);
      rot.addEventListener('input', () => { draft.stickers[sel].r = (rot.value * Math.PI) / 180; preview(); setButton(); });
      size.addEventListener('input', () => { draft.stickers[sel].s = size.value / 100; preview(); setButton(); });
    }
  }
  /** Hinweis unter den Stickern (HTML) */
  function hint() {
    if (mode === 'drehen') return th('optic.stickerHint.rotate', { place: () => t('optic.stickerTool.place') });
    if (armed) { const d = STICKERS[armed]; return th('optic.stickerHint.armed', { name: () => d.name }); }
    if (sel >= 0) return th('optic.stickerHint.selected');
    return draft.stickers.length >= MAX_STICKERS ? th('optic.stickerHint.max', { count: MAX_STICKERS }) : th('optic.stickerHint.choose');
  }
  function flash(text) { const e = tb && tb.querySelector('#sthint'); if (e) { e.textContent = text; e.classList.add('warn'); setTimeout(() => { if (e.isConnected) { e.classList.remove('warn'); e.innerHTML = hint(); } }, 1800); } }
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
        if (hit.kind !== 'paint') { flash(t('optic.stickerHint.protected')); return; }
        if (draft.stickers.length >= MAX_STICKERS) { flash(t('optic.stickerHint.max', { count: MAX_STICKERS })); return; }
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
      if (hit && hit.kind === 'protected') flash(t('optic.stickerHint.protected'));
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
    const z = e.target;
    const fin = z.closest('[data-fin]');
    if (fin) { ensureFx(); draft.fx.finish = fin.dataset.fin; if (draft.fx.finish === 'perl' && !draft.fx.pearl) draft.fx.pearl = hsvToHex(pearlHsv.h, pearlHsv.s, 1); syncPaint(); preview(); setButton(); sound.play('tap', { gain: 0.4 }); return true; }
    if (z.closest('[data-werk]')) { draft.fx = null; hsv = hexToHsv(factoryHex()); syncPaint(); preview(); setButton(); sound.play('tap', { gain: 0.4 }); return true; }
    const md = z.closest('[data-mode]');
    if (md) { mode = md.dataset.mode; if (mode === 'drehen') armed = null; renderStickers(); sound.play('tap', { gain: 0.4 }); return true; }
    const cat = z.closest('[data-stcat]');
    if (cat) { stCat = cat.dataset.stcat; renderStickers(); return true; }
    const st = z.closest('[data-st]');
    if (st) {
      armed = armed === st.dataset.st ? null : st.dataset.st;
      if (armed) { mode = 'platzieren'; sel = -1; }
      renderStickers(); sound.play('tap', { gain: 0.4 }); return true;
    }
    const act = z.closest('[data-act]');
    if (act) { stickerAct(act.dataset.act); sound.play('tap', { gain: 0.45 }); return true; }
    if (z.closest('[data-undo]') && hist.length) { fut.push(JSON.stringify(draft.stickers)); draft.stickers = JSON.parse(hist.pop()); sel = Math.min(sel, draft.stickers.length - 1); preview(); renderStickers(); setButton(); return true; }
    if (z.closest('[data-redo]') && fut.length) { hist.push(JSON.stringify(draft.stickers)); draft.stickers = JSON.parse(fut.pop()); sel = Math.min(sel, draft.stickers.length - 1); preview(); renderStickers(); setButton(); return true; }
    return false;
  }

  // ---------------------------------------------------------------- Übernehmen / Kaufen
  function commit() {
    cust.fx = clone(draft.fx);
    if (!cust.fx) cust.paint.sel = car.paint;
    cust.stickers = clone(draft.stickers);
    cust.rimFx = draft.rimFx;
    cust.boost = cust.boostUnlock ? draft.boost : null;
    writeSave(save);
    saved = clone(draft);
    h.refresh(); h.onApply();
    garage.preview(previewSel());
  }
  function button() {
    if (!dirty()) return;
    if (needsBoostPay()) {
      confirmBuy(() => th('optic.boost.purchase'), 'boost', 'boostUnlock', () => { commit(); if (tab === 'boost') syncBoost(); setButton(); });
      return;
    }
    if (needsRimPay()) {
      confirmBuy(() => th('optic.rims.purchase'), 'felgen', 'rimUnlock', () => { commit(); if (tab === 'felgen') syncRim(); setButton(); });
      return;
    }
    if (needsPay()) {
      confirmBuy(() => th('optic.paint.purchase'), 'lack', 'paintUnlock', () => { commit(); if (tab === 'lack') syncPaint(); setButton(); });
      return;
    }
    commit(); sound.play('tap', { gain: 0.6 });
    if (tab === 'lack') syncPaint(); else if (tab === 'felgen') syncRim(); else if (tab === 'boost') syncBoost(); else renderStickers();
    setButton();
  }
  /** Freischaltung kaufen: what = Funktion → Name (HTML), art = Kennung in preise.js, feld = Merker im Spielstand (nie doppelt abbuchen) */
  function confirmBuy(what, art, feld, done) {
    const c = cust, key = car.key;
    kaufDialog({ save, modal, closeModal, crTxt }, {
      titel: what, name: esc(car.name), ids: `optik:${art}:${key}`,
      buche: (betrag) => {
        if (c[feld] || c !== cust) return { ok: false };
        const r = zahle(save, `optik:${art}:${key}`, betrag);
        if (r.ok) c[feld] = true;
        return r;
      },
      fertig: () => { sound.play('coins'); h.refresh(); h.onApply(); done(); },
    });
  }

  return { enter, leave, render, click, button, pointer, placing, entwurf, setzeEntwurf, dirty: () => !!draft && dirty() };
}
