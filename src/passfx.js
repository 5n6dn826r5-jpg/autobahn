// Battle Pass: kurze Effekte (Partikel, Hochzählen, Vollbild-Moment, Stufenaufstieg).
// Nur transform und opacity, damit es auf Mittelklasse-Handys flüssig bleibt.

import { th, zahl } from './i18n.js?v=20261229210043';

/** reduzierte Bewegung: nach dem Start gilt die Wahl aus den Einstellungen (main.js setzt .rm am #stage), vorher die Systemeinstellung */
export const reduced = () => {
  const s = window.__booted && document.getElementById('stage');
  return s ? s.classList.contains('rm') : !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
};

let layer = null;
function fxLayer() {
  if (!layer || !layer.isConnected) {
    layer = document.createElement('div');
    layer.id = 'passfx';
    document.body.appendChild(layer);
  }
  return layer;
}

/** kurzer Partikel-Burst in der Seltenheitsfarbe (Bildschirmkoordinaten) */
export function burst(x, y, color, n = 14) {
  if (reduced()) n = 0;
  const L = fxLayer();
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = 'pfx';
    p.style.cssText = `left:${x}px;top:${y}px;background:${color}`;
    L.appendChild(p);
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = 46 + Math.random() * 46, s = 0.6 + Math.random() * 0.8;
    p.animate([
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d - 12}px)) scale(${s * 0.3})`, opacity: 0 },
    ], { duration: 520 + Math.random() * 220, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => p.remove();
  }
}

/** Belohnung fliegt von der Karte nach oben */
export function flyUp(x, y, text, color) {
  const L = fxLayer();
  const t = document.createElement('span');
  t.className = 'pfly';
  t.textContent = text;
  t.style.cssText = `left:${x}px;top:${y}px;color:${color}`;
  L.appendChild(t);
  t.animate([
    { transform: 'translate(-50%,-50%) scale(.7)', opacity: 0 },
    { transform: 'translate(-50%,-90%) scale(1.08)', opacity: 1, offset: 0.25 },
    { transform: 'translate(-50%,-260%) scale(1)', opacity: 0 },
  ], { duration: reduced() ? 600 : 1050, easing: 'ease-out' }).onfinish = () => t.remove();
}

/** Zahl in einem Element hochzählen (Format der Sprache) */
export function countUp(el, from, to, ms = 700) {
  if (!el) return;
  if (reduced() || from === to) { el.textContent = zahl(to); return; }
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    el.textContent = zahl(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Vollbild-Moment für Autos und legendäre Belohnungen. Gibt 'garage' oder 'weiter' zurück. */
export function reveal({ img, brand, name, sub, rarity, color, icon, garage }) {
  return new Promise((resolve) => {
    const o = document.createElement('div');
    o.id = 'passreveal';
    o.dataset.ui = '';
    o.style.setProperty('--rc', color);
    o.innerHTML = `<div class="rvbeam"></div><div class="rvglow"></div>
      <div class="rvbox">
        <p class="rvrar">${rarity}</p>
        ${img ? `<img class="rvcar" src="${img}" alt="" decoding="async">` : `<div class="rvicon">${icon || ''}</div>`}
        ${brand ? `<p class="rvbrand">${brand}</p>` : ''}
        <h3 class="rvname">${name}</h3>
        ${sub ? `<p class="rvsub">${sub}</p>` : ''}
        <div class="rvbtns">${garage ? `<button class="carbtn go" data-r="garage">${th('pass.reveal.garage')}</button>` : ''}<button class="carbtn" data-r="weiter">${th('common.next')}</button></div>
      </div>`;
    document.body.appendChild(o);
    requestAnimationFrame(() => o.classList.add('on'));
    o.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-r]');
      if (!b) return;
      o.classList.remove('on');
      setTimeout(() => o.remove(), 220);
      resolve(b.dataset.r);
    });
  });
}

/** „STUFE X“ nach einer Fahrt */
export function levelToast(n) {
  const old = document.getElementById('passlvl');
  if (old) old.remove();
  const t = document.createElement('div');
  t.id = 'passlvl';
  t.innerHTML = `<span class="plk">${th('pass.name')}</span><b>${th('pass.level.n', { n })}</b><span class="plh">${th('pass.levelUp.reward')}</span>`;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('on'));
  setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 400); }, 2600);
}
