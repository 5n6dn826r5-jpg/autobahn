// HIGHWAY OVERDOSE – Unterboden im Optik-Menü (Extras → Unterboden): Ein/Aus, Modus, Farbkreis, Neon-Farben, Intensität,
// Tag/Nacht nur für die Vorschau. Alles wirkt sofort am Auto in der Garage; gespeichert wird erst mit „Übernehmen“.
// Kauf wie bisher einmal je Auto (Preis unverändert); danach alle Farben und Modi gratis. Wer früher eine Farbe hatte, hat sie frei.
import { UG, sanitizeUg } from './underglow.js?v=20261229210043';
import { zahle, kaufDialog } from './kauf.js?v=20261229210043';
import { t, th, esc, roh, prozent, beiWechsel } from './i18n.js?v=20261229210043';

const clone = (o) => JSON.parse(JSON.stringify(o));
const hex6 = (n) => `#${n.toString(16).padStart(6, '0').toUpperCase()}`;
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

let offen = null;                         // Auffrischen des gerade sichtbaren Unterboden-Menüs (es gibt höchstens eines)
beiWechsel(() => offen && offen());

export function createGlowUI(h) {
  // h: { save, garage, crTxt, svg, modal, closeModal, sound, writeSave, refresh, onApply, price, carName }
  const { save, garage, crTxt, svg, sound } = h;
  let cust = null, saved = null, draft = null, tb = null, btn = null, edit = 'a', raf = 0;
  const dirty = () => JSON.stringify(draft) !== JSON.stringify(saved);
  const needsPay = () => draft.on && !cust.glowUnlock;
  const live = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => garage.previewGlow(draft)); };
  const curHex = () => (edit === 'b' ? draft.hex2 : draft.hex);

  function enter(cu) {
    cust = cu;
    saved = sanitizeUg(cust.ug);
    draft = clone(saved);
    edit = 'a';
  }
  /** nicht übernommene Auswahl mitnehmen (Ausflug in den Shop) und danach wieder einsetzen */
  const entwurf = () => (cust && draft && dirty() ? clone(draft) : null);
  const setzeEntwurf = (d) => { if (cust && d) { draft = sanitizeUg(d); live(); } };
  /** Unterboden verlassen (anderer Reiter, Menü zu): gespeicherter Stand und normale Garage */
  function leave() {
    offen = null;
    if (!cust) return;
    cancelAnimationFrame(raf);
    draft = clone(saved);
    garage.setNight(false);
    garage.resetView();
    cust = null;
  }

  // Battle-Pass-Modi: nur, wenn im Pass abgeholt (die Unterbodenbeleuchtung am Auto braucht es trotzdem)
  const passModes = () => UG.passModes.filter((x) => save.pass && (save.pass.soon || []).includes(x[2]));
  const FIXED = new Set(UG.passModes.filter((x) => x[3]).map((x) => x[0]));

  /** Preis als Wert für th() */
  const preis = (n) => () => roh(crTxt(n));
  /** nach einem Sprachwechsel neu beschriften; Entwurf, Auswahl und Blickwinkel bleiben */
  function auffrischen() {
    if (!cust || !tb || !tb.isConnected || !tb.querySelector('#uginfo')) return;
    const { elev, hold } = garage;
    render(tb, btn);
    garage.elev = elev; garage.hold = hold;
  }

  function render(target, button) {
    tb = target; btn = button; offen = auffrischen;
    const m = draft.mode;
    tb.innerHTML = `<div class="ugbox">
      <div class="ugtop"><label class="ugon"><button class="toggle" role="switch" id="ugon" aria-checked="${draft.on}" aria-label="${th('glow.toggle')}"><i></i></button><span>${th('custom.category.underglow')}</span></label>
        <div class="ugdn" role="radiogroup" aria-label="${th('glow.preview.label')}">${[th('glow.preview.day'), th('glow.preview.night')].map((n, i) => `<button role="radio" data-ugdn="${i}" aria-checked="${garage.night === !!i}">${n}</button>`).join('')}</div></div>
      <div class="chips ugmodes" role="radiogroup" aria-label="${th('glow.mode.label')}">${UG.modes.map(([k, n]) => `<button role="radio" data-ugm="${k}" class="${k === m ? 'on' : ''}" aria-checked="${k === m}">${esc(n)}</button>`).join('')}${passModes().map(([k, n]) => `<button role="radio" data-ugm="${k}" class="ugpass${k === m ? ' on' : ''}" aria-checked="${k === m}" title="${th('pass.name')}">${svg('star', 13)}${esc(n)}</button>`).join('')}</div>
      <div class="ugcol"${m === 'rainbow' || FIXED.has(m) ? ' hidden' : ''}>
        ${m === 'dual' || m === 'cycle' ? `<div class="ugab" role="radiogroup" aria-label="${th('glow.color.edit')}">${(m === 'cycle' ? [['a', th('glow.color.first')], ['b', th('glow.color.second')]] : [['a', th('glow.color.front')], ['b', th('glow.color.rear')]]).map(([k, n]) => `<button role="radio" data-uga="${k}" aria-checked="${edit === k}"><i style="--c:${hex6(k === 'a' ? draft.hex : draft.hex2)}"></i>${n}</button>`).join('')}</div>` : ''}
        <div class="paintrow">
          <canvas class="cwheel" id="ugwheel" width="320" height="320" aria-label="${th('custom.colorWheel')}"></canvas>
          <div class="pcol">
            <div class="pfrow"><div class="pfield" id="ugfield"></div></div>
            <div class="phex" id="ughex"></div>
            <label class="osl"><span>${th('custom.slider.saturation')}</span><input type="range" id="ugsat" min="0" max="100" step="1"></label>
          </div>
        </div>
        <div class="ugpre" role="radiogroup" aria-label="${th('glow.presets')}">${UG.presets.map(([k, n, x]) => `<button role="radio" data-ugp="${x}" title="${esc(n)}" aria-label="${esc(n)}" style="--c:${hex6(x)}"></button>`).join('')}</div>
      </div>
      <label class="osl ugint"><span>${th('glow.intensity')} <output id="ugintv"></output></span><input type="range" id="ugint" aria-label="${th('glow.intensity')}" min="0" max="100" step="1" value="${draft.int}"></label>
      <p class="pinfo" id="uginfo"></p></div>`;
    if (m !== 'rainbow') drawWheel();
    sync();
    const wh = tb.querySelector('#ugwheel');
    if (wh) {
      const pickAt = (e) => {
        const r = wh.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        setHex(hsvToHex(((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, Math.min(1, Math.hypot(x, y) / 0.47), 1));
      };
      let down = false;
      wh.addEventListener('pointerdown', (e) => { down = true; wh.setPointerCapture(e.pointerId); pickAt(e); });
      wh.addEventListener('pointermove', (e) => { if (down) pickAt(e); });
      wh.addEventListener('pointerup', () => { down = false; });
      wh.addEventListener('pointercancel', () => { down = false; });
      tb.querySelector('#ugsat').addEventListener('input', (e) => { const c = hexToHsv(curHex()); setHex(hsvToHex(c.h, e.target.value / 100, 1)); });
    }
    tb.querySelector('#ugint').addEventListener('input', (e) => { draft.int = +e.target.value; if (draft.int > 0 && !draft.on) draft.on = true; sync(); live(); setButton(); });
    tb.querySelector('.ugbox').addEventListener('click', onClick);
    // Unterboden gut sichtbar: etwas flacher auf das Auto schauen, Drehen bleibt
    garage.elev = 9; garage.hold = false;
    setButton();
    live();
  }
  function setHex(x) {
    if (edit === 'b') draft.hex2 = x; else draft.hex = x;
    if (!draft.on) draft.on = true;
    if (draft.int === 0) draft.int = UG.defaultInt;
    sync(); live(); setButton();
  }
  function onClick(e) {
    const z = e.target;
    if (z.closest('#ugon')) { draft.on = !draft.on; if (draft.on && draft.int === 0) draft.int = UG.defaultInt; tap(); return; }
    const dn = z.closest('[data-ugdn]');
    if (dn) { garage.setNight(dn.dataset.ugdn === '1'); tb.querySelectorAll('[data-ugdn]').forEach((b) => b.setAttribute('aria-checked', String(b === dn))); sound.play('tap', { gain: 0.4 }); return; }
    const md = z.closest('[data-ugm]');
    if (md) { draft.mode = md.dataset.ugm; if (draft.mode !== 'dual' && draft.mode !== 'cycle') edit = 'a'; if (!draft.on) draft.on = true; render(tb, btn); sound.play('tap', { gain: 0.4 }); return; }
    const ab = z.closest('[data-uga]');
    if (ab) { edit = ab.dataset.uga; render(tb, btn); sound.play('tap', { gain: 0.4 }); return; }
    const p = z.closest('[data-ugp]');
    if (p) { setHex(Number(p.dataset.ugp)); sound.play('tap', { gain: 0.4 }); }
  }
  function tap() { sync(); live(); setButton(); sound.play('tap', { gain: 0.4 }); }

  function drawWheel() {
    const c = tb.querySelector('#ugwheel'), g = c.getContext('2d'), W = c.width, R = W * 0.47;
    const img = g.createImageData(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x - W / 2, dy = y - W / 2, d = Math.hypot(dx, dy), i = (y * W + x) * 4;
      if (d > R + 1) continue;
      const n = hsvToHex(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360, Math.min(1, d / R), 1);
      img.data[i] = n >> 16; img.data[i + 1] = (n >> 8) & 255; img.data[i + 2] = n & 255;
      img.data[i + 3] = d > R ? Math.round(255 * (R + 1 - d)) : 255;
    }
    g.putImageData(img, 0, 0);
    c._base = img;
  }
  function sync() {
    if (!tb) return;
    const q = (s) => tb.querySelector(s), x = curHex(), c = hexToHsv(x);
    const wh = q('#ugwheel');
    if (wh && wh._base) {
      const g = wh.getContext('2d'), W = wh.width, R = W * 0.47;
      g.putImageData(wh._base, 0, 0);
      const a = (c.h * Math.PI) / 180, px = W / 2 + Math.cos(a) * c.s * R, py = W / 2 + Math.sin(a) * c.s * R;
      g.lineWidth = 5; g.strokeStyle = '#0a0b0d'; g.beginPath(); g.arc(px, py, 13, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 3; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(px, py, 13, 0, Math.PI * 2); g.stroke();
    }
    if (q('#ugfield')) q('#ugfield').style.background = hex6(x);
    if (q('#ughex')) q('#ughex').textContent = hex6(x);
    if (q('#ugsat')) { q('#ugsat').value = c.s * 100; q('#ugsat').style.setProperty('--a', '#ffffff'); q('#ugsat').style.setProperty('--b', hex6(hsvToHex(c.h, 1, 1))); }
    tb.querySelectorAll('[data-ugp]').forEach((b) => b.setAttribute('aria-checked', String(Number(b.dataset.ugp) === x)));
    tb.querySelectorAll('[data-uga] i').forEach((i, k) => i.style.setProperty('--c', hex6(k ? draft.hex2 : draft.hex)));
    if (q('#ugon')) q('#ugon').setAttribute('aria-checked', String(draft.on));
    if (q('#ugint')) q('#ugint').value = draft.on ? draft.int : 0;
    if (q('#ugintv')) q('#ugintv').textContent = draft.on ? prozent(draft.int) : t('glow.intensity.off');
    if (q('#uginfo')) {
      // kurz halten: das Menü soll den Bereich unter dem Auto (wo das Licht leuchtet) nicht verdecken
      q('#uginfo').hidden = !!cust.glowUnlock;
      q('#uginfo').innerHTML = cust.glowUnlock ? '' : th('glow.offer', { price: preis(h.price) });
    }
  }
  function setButton() {
    btn.className = 'carbtn'; btn.disabled = false;
    if (!dirty()) { btn.innerHTML = `${svg('check', 18)}${th('custom.button.applied')}`; btn.classList.add('own'); btn.disabled = true; return; }
    if (needsPay()) {
      if (save.coins < h.price) { btn.innerHTML = `${svg('lock', 18)}${th('glow.button.missing', { price: preis(h.price - save.coins) })}`; btn.disabled = true; }
      else { btn.innerHTML = th('glow.button.buy', { price: preis(h.price) }); btn.classList.add('buy'); }
      return;
    }
    btn.textContent = t('custom.button.apply'); btn.classList.add('go');
  }

  function commit() {
    cust.ug = clone(draft);
    h.writeSave(save);
    saved = clone(draft);
    h.refresh(); h.onApply();
    garage.previewGlow(draft);
    sync(); setButton();
  }
  /** Hauptknopf: übernehmen oder (einmalig) freischalten – abgebucht wird erst nach Bestätigung, höchstens einmal */
  function button() {
    if (!cust || !dirty()) return;
    if (!needsPay()) { commit(); sound.play('tap', { gain: 0.6 }); return; }
    const c = cust, id = `optik:unterboden:${h.carKey()}`;
    kaufDialog({ save, modal: h.modal, closeModal: h.closeModal, crTxt }, {
      titel: () => th('glow.purchase'), name: h.carName(), ids: id,
      buche: (betrag) => {
        if (!c || c !== cust || c.glowUnlock) return { ok: false };
        const r = zahle(save, id, betrag);
        if (r.ok) c.glowUnlock = true;
        return r;
      },
      fertig: () => { sound.play('coins'); commit(); },
    });
  }
  return { enter, leave, render, button, entwurf, setzeEntwurf, dirty: () => !!draft && dirty(), active: () => !!cust };
}
