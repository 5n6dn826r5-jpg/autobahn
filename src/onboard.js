// HIGHWAY OVERDOSE – Fahrerprofil: Pflicht-Einrichtung (3 Schritte), Avatar-Auswahl mit Bildausschnitt, Fahrerkarte,
// Willkommensanimation (einmalig, überspringbar).
import { AVATARS, AUS_PROFIL, avatarMarkup, validName, cleanName, loadPhoto, cropPhoto, ensureIdentity, plateCandidates, changePersonalPlate, monthYear } from './profile.js?v=20261229210043';
import { plateBody, bindPlateEditor } from './plateui.js?v=20261229210043';
import { normalizePlate, countryOf, loadIndex, loadProfile, validate } from './platecore.js?v=20261229210043';
import { drawPlate, randomPlate } from './plates.js?v=20261229210043';
import { writeSave } from './save.js?v=20261229210043';
import { reducedMotion } from './prefs.js?v=20261229210043';
import { t, th, gross } from './i18n.js?v=20261229210043';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const flagSrc = (iso) => new URL(`../assets/plates/flags/${String(iso || 'de').toLowerCase()}.svg`, import.meta.url).href;

// ---------------------------------------------------------------- Fahrerkarte
/** Karte als HTML; Kennzeichen wird danach mit fillCard gezeichnet */
import { titleText } from './titles.js?v=20261229210043';
import { current as currentCos, framed } from './cosmetics.js?v=20261229210043';
export function cardHTML(save, d = {}) {
  const p = save.profile, plate = normalizePlate(d.plate || save.plate);
  const c = countryOf(plate.iso);
  const km = Math.floor((save.stats.meters || 0) / 1000);
  const cos = d.cos || currentCos(save), name = cleanName(d.name ?? p.name);
  return `<div class="dcard bn-${cos.b}" role="group" aria-label="${th('profile.card.label')}">
    <div class="dc-in">
      <div class="dc-top"><span class="dc-logo">HIGHWAY <b>OVERDOSE</b></span><span class="dc-type">${th('profile.card.type')}</span></div>
      <div class="dc-mid">${framed(avatarMarkup(d.name ?? p.name, d.avatar ?? p.avatar, 'dc-av'), cos.f, 'dc-fr')}
        <div class="dc-who"><span class="dc-name"${name ? ' translate="no"' : ''}>${name ? esc(name) : th('profile.card.unnamed')}</span>${(d.title ?? save.cosmetics?.title) ? `<span class="dc-title">${esc(titleText(d.title ?? save.cosmetics.title))}</span>` : ''}
          <span class="dc-k">${th('profile.card.id')}</span><span class="dc-id">#${esc(p.driverId)}</span></div>
        <img class="dc-flag" alt="${esc(c ? c.de : '')}" src="${flagSrc(plate.iso)}"></div>
      <canvas class="dc-plate" width="1024" height="300" aria-label="${th('profile.card.plate')}"></canvas>
      <div class="dc-foot"><span>${th('profile.card.memberSince', { date: () => gross(monthYear(p.createdAt)) })}</span><span>${th('profile.card.distance', { n: km })}</span></div>
      <span class="dc-glare" aria-hidden="true"></span>
    </div></div>`;
}
/** Kennzeichen zeichnen und leichte Neigung bei Berührung (nicht bei reduzierter Bewegung) */
export function fillCard(root, plate, save) {
  const card = root.querySelector('.dcard');
  if (!card) return;
  drawPlate(card.querySelector('.dc-plate'), normalizePlate(plate));
  if (reducedMotion(save) || root.closest?.('.rm')) return;
  const inner = card.querySelector('.dc-in');
  const move = (e) => {
    const r = card.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width - 0.5), y = ((e.clientY - r.top) / r.height - 0.5);
    inner.style.transform = `rotateX(${(-y * 10).toFixed(2)}deg) rotateY(${(x * 14).toFixed(2)}deg)`;
    inner.style.setProperty('--gx', `${(x + 0.5) * 100}%`); inner.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
  };
  card.addEventListener('pointermove', move);
  card.addEventListener('pointerleave', () => { inner.style.transform = ''; });
}

// ---------------------------------------------------------------- Avatar-Auswahl (Galerie mit Ausschnitt, Vorlagen, Initialen)
export function chooseAvatar({ modal, closeModal, name, current, onPick }) {
  const grid = AVATARS.map((a) => `<button class="avopt${a.id === current ? ' on' : ''}" data-av="${a.id}" aria-label="${esc(a.name)}">${avatarMarkup(name, a.id)}</button>`).join('');
  modal(`<div class="avpick"><h3>${th('profile.photo.title')}</h3>
      <label class="carbtn wide avfile">${th('profile.photo.fromGallery')}<input type="file" accept="image/*,.heic,.heif" hidden></label>
      <p class="note">${th('profile.photo.private')}</p>
      <div class="avgrid">${grid}</div>
      <button class="carbtn wide" data-av="">${th('profile.photo.useInitials')}</button>
      <button class="glink" data-close>${th('common.cancel')}</button></div>`, (c) => {
    c.addEventListener('click', (e) => { const b = e.target.closest('[data-av]'); if (!b) return; onPick(b.dataset.av); closeModal(); });
    c.querySelector('input[type=file]').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try { const ph = await loadPhoto(f); cropper({ modal, closeModal, ph, onPick }); } catch (err) { c.querySelector('.note').textContent = err.message; }
    });
  });
}
function cropper({ modal, closeModal, ph, onPick }) {
  let cx = 0.5, cy = 0.5, zoom = 1;
  modal(`<div class="avcrop"><h3>${th('profile.photo.crop')}</h3>
      <div class="crop"><canvas width="512" height="512"></canvas><i aria-hidden="true"></i></div>
      <label class="fl">${th('profile.photo.zoom')}</label><input type="range" min="1" max="4" step="0.01" value="1" class="crz">
      <div class="pbtns"><button class="carbtn" data-x>${th('common.cancel')}</button><button class="carbtn go" data-ok>${th('profile.photo.apply')}</button></div></div>`, (c) => {
    const cv = c.querySelector('canvas'), g = cv.getContext('2d'), img = ph.img;
    const draw = () => {
      const m = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
      cx = Math.max(m / 2 / img.naturalWidth, Math.min(1 - m / 2 / img.naturalWidth, cx));
      cy = Math.max(m / 2 / img.naturalHeight, Math.min(1 - m / 2 / img.naturalHeight, cy));
      g.clearRect(0, 0, 512, 512);
      g.drawImage(img, cx * img.naturalWidth - m / 2, cy * img.naturalHeight - m / 2, m, m, 0, 0, 512, 512);
    };
    let drag = null;
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx, cy }; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const r = cv.getBoundingClientRect(), m = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
      cx = drag.cx - ((e.clientX - drag.x) / r.width) * m / img.naturalWidth;
      cy = drag.cy - ((e.clientY - drag.y) / r.height) * m / img.naturalHeight;
      draw();
    });
    cv.addEventListener('pointerup', () => { drag = null; });
    c.querySelector('.crz').addEventListener('input', (e) => { zoom = Number(e.target.value); draw(); });
    c.querySelector('[data-x]').addEventListener('click', () => { URL.revokeObjectURL(ph.url); closeModal(); });
    c.querySelector('[data-ok]').addEventListener('click', () => { const out = cropPhoto(img, cx, cy, zoom); URL.revokeObjectURL(ph.url); onPick(out); closeModal(); });
    draw();
  });
}

// ---------------------------------------------------------------- Einrichtung
/**
 * h: { stage, save, garage, sound, modal, closeModal, carName(k), claim(plate) -> Promise<true|string>, sync(), onDone() }
 */
export function startOnboarding(h) {
  const { save, sound } = h;
  ensureIdentity(save);
  const p = save.profile;
  const cands = plateCandidates(save, h.carName);
  const draft = { name: p.name || '', avatar: p.avatar || '', plate: (cands[0] && cands[0].plate) || null, step: 1 };
  // Der Vorschlag fürs erste Kennzeichen ist gewürfelt: nie eines zeigen, das die Eingabe selbst ablehnt (sonst geht es nicht weiter)
  if (draft.plate && cands.length === 1 && cands[0].labels.join() === AUS_PROFIL && draft.plate.iso === 'DE') loadProfile('DE').then((prof) => { for (let i = 0; i < 60 && validate(prof, draft.plate); i++) draft.plate = normalizePlate(randomPlate()); }).catch(() => {});
  const el = document.createElement('div');
  el.id = 'onboard';
  el.setAttribute('data-ui', '');
  if (reducedMotion(save)) el.classList.add('still');
  el.innerHTML = `<div class="ob-bg" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="ob-wrap"><div class="ob-prog" role="progressbar" aria-label="${th('onboard.progress.label')}" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1"><span data-s="1">${th('onboard.progress.profile')}</span><span data-s="2">${th('onboard.progress.plate')}</span><span data-s="3">${th('onboard.progress.card')}</span></div>
    <div class="ob-body"></div></div>`;
  h.stage.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const body = el.querySelector('.ob-body');
  const go = (n) => { draft.step = n; render(); };

  function render() {
    const prog = el.querySelector('.ob-prog');
    prog.setAttribute('aria-valuenow', draft.step); prog.setAttribute('aria-valuetext', t('onboard.progress.step', { step: draft.step, total: 3 }));
    el.querySelectorAll('.ob-prog span').forEach((s) => { s.classList.toggle('on', Number(s.dataset.s) <= draft.step); s.classList.toggle('jetzt', Number(s.dataset.s) === draft.step); });
    body.className = `ob-body ob-s${draft.step}`; el.querySelector('.ob-wrap').scrollTop = 0;
    body.classList.remove('in'); void body.offsetWidth; body.classList.add('in');
    if (draft.step === 1) step1(); else if (draft.step === 2) step2(); else step3();
  }

  function step1() {
    const auto = save.cars.selected;
    body.innerHTML = `<h1 class="ob-h">${th('onboard.profile.title')}</h1>
      <p class="ob-sub">${th('onboard.profile.text')}</p>
      <button class="ob-av" aria-label="${th('profile.photo.choose')}">${avatarMarkup(draft.name, draft.avatar, 'big')}<span class="cam">+</span></button>
      <div class="field ob-name"><label class="fl" for="obname">${th('onboard.name.label')}</label><input id="obname" class="pin" maxlength="16" autocomplete="nickname" placeholder="${th('onboard.name.placeholder')}" value="${esc(draft.name)}" enterkeyhint="next" aria-describedby="obmsg">
        <div class="ob-cnt"><span id="obmsg" role="status"></span><span id="obcount">0/16</span></div></div>
      <div class="ob-car"><img src="${new URL(`../assets/cars/${esc(auto)}.webp`, import.meta.url).href}" alt="" decoding="async"><span><small>${save.cars.owned.length > 1 ? th('onboard.car.yours') : th('onboard.car.first')}</small><b>${esc(h.carName(auto))}</b><small>${th('onboard.car.inGarage')}</small></span></div>
      <button class="carbtn go wide" id="obnext">${th('common.next')}</button>`;
    const inp = body.querySelector('#obname'), next = body.querySelector('#obnext');
    const upd = () => {
      draft.name = inp.value;
      const msg = validName(inp.value);
      body.querySelector('#obcount').textContent = `${[...cleanName(inp.value)].length}/16`;
      body.querySelector('#obmsg').textContent = inp.value && msg ? msg : '';
      next.disabled = !!msg;
      if (!draft.avatar || !draft.avatar.startsWith('data:')) body.querySelector('.ob-av').innerHTML = `${avatarMarkup(draft.name, draft.avatar, 'big')}<span class="cam">+</span>`;
    };
    inp.addEventListener('input', upd);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !next.disabled) next.click(); });
    body.querySelector('.ob-av').addEventListener('click', () => chooseAvatar({ modal: h.modal, closeModal: h.closeModal, name: draft.name, current: draft.avatar, onPick: (a) => { draft.avatar = a; body.querySelector('.ob-av').innerHTML = `${avatarMarkup(draft.name, a, 'big')}<span class="cam">+</span>`; } }));
    next.addEventListener('click', () => { if (validName(inp.value)) return; draft.name = cleanName(inp.value); sound.play('tap', { gain: 0.5 }); go(2); });
    upd();
  }

  /** Knopftext eines bisherigen Kennzeichens: „Profil“ steht immer vorn, danach die Namen der Autos */
  const herkunft = ([erste, ...rest]) => (erste !== AUS_PROFIL ? esc([erste, ...rest].join(', ')) : rest.length ? th('onboard.plate.fromProfileAndCars', { cars: rest.join(', ') }) : th('onboard.plate.fromProfile'));

  function step2() {
    const pick = cands.length > 1 ? `<div class="field"><span class="fl">${th('onboard.plate.choose')}</span>
      <div class="chips ob-cands">${cands.map((c, i) => `<button data-i="${i}">${herkunft(c.labels)}</button>`).join('')}</div></div>` : '';
    body.innerHTML = `<h1 class="ob-h">${th('onboard.plate.title')}</h1>
      <p class="ob-sub">${th('onboard.plate.text')}</p>
      ${pick}<div class="ob-plate"></div>`;
    const box = body.querySelector('.ob-plate');
    const mount = (cur) => {
      box.innerHTML = plateBody({});
      bindPlateEditor({
        body: box, cur: cur || draft.plate || { iso: 'DE', f: {} }, modal: h.modal, closeModal: h.closeModal, sound, garage: h.garage,
        needsSave: true, get saveLabel() { return t('common.next'); }, get cancelLabel() { return t('common.back'); }, get freeNote() { return t('onboard.plate.unique'); },
        checkFree: h.checkFree,
        onCancel: () => go(1),
        onDraft: (np) => { draft.plate = np; },
        async onSave(np) { draft.plate = np; sound.play('tap', { gain: 0.5 }); go(3); return true; },
      });
    };
    body.querySelector('.ob-cands')?.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (!b) return; draft.plate = cands[Number(b.dataset.i)].plate; mount(draft.plate); });
    mount(draft.plate || (save.plate && save.plate.iso ? null : null));
  }

  function step3() {
    body.innerHTML = `<h1 class="ob-h">${th('onboard.card.title')}</h1>
      <p class="ob-sub">${th('onboard.card.text')}</p>
      ${cardHTML(save, draft)}
      <p class="err" id="obfail" role="alert"></p>
      <div class="pbtns"><button class="carbtn" id="obedit">${th('onboard.card.edit')}</button><button class="carbtn go" id="obgo">${th('onboard.card.drive')}</button></div>`;
    fillCard(body, draft.plate, save);
    body.querySelector('#obedit').addEventListener('click', () => go(1));
    let done = false;
    body.querySelector('#obgo').addEventListener('click', async () => {
      if (done) return;          // nur einmal, auch bei mehrfachem Tippen
      if (validName(draft.name) || !draft.plate) { go(validName(draft.name) ? 1 : 2); return; }
      done = true;
      // Kennzeichen sichern (online, wenn möglich) – vergebene Kennzeichen gehen zurück zu Schritt 2
      const claim = await h.claim(draft.plate, draft.name);
      if (claim !== true) { done = false; body.querySelector('#obfail').textContent = claim; return; }
      p.name = draft.name; p.avatar = draft.avatar;
      if (!p.createdAt) p.createdAt = new Date().toISOString();
      if (!p.statsFrom) p.statsFrom = new Date().toISOString();
      const r = changePersonalPlate(save, draft.plate, { setup: true });
      if (!r.ok) { done = false; body.querySelector('#obfail').textContent = r.msg; return; }
      p.setup = true;
      writeSave(save);
      h.sync();
      welcome();
    });
  }

  // ---------------------------------------------------------------- Willkommensanimation (≈ 4 s, überspringbar)
  function welcome() {
    el.classList.add('wel');
    body.innerHTML = `<div class="wl-card">${cardHTML(save)}</div>
      <div class="wl-greet"><h1>${th('onboard.welcome.title', { name: () => gross(save.profile.name) })}</h1><p>${th('onboard.welcome.text')}</p></div>
      <button class="glink wl-skip">${th('onboard.welcome.skip')}</button>`;
    fillCard(body, save.plate, save);
    const timers = [];
    // reduzierte Bewegung: keine Kamerabewegung, nur ruhige Überblendungen – Begrüßung bleibt lesbar
    const T = reducedMotion(save) ? { w1: 0, w2: 700, start: 900, w3: 900, end: 2800 } : { w1: 50, w2: 1500, start: 2100, w3: 2500, end: 4300 };
    const at = (ms, f) => timers.push(setTimeout(f, ms));
    const finish = () => { timers.forEach(clearTimeout); el.classList.add('out'); setTimeout(() => { el.remove(); h.onDone(); }, 450); };
    body.querySelector('.wl-skip').addEventListener('click', finish);
    at(T.w1, () => { el.classList.add('w1'); sound.play('record', { gain: 0.5 }); });          // Karte in die Mitte, Lichtstreifen
    at(T.w2, () => { el.classList.add('w2'); h.showCar && h.showCar(); });                    // Szene: eigenes Auto mit Kennzeichen
    at(T.start, () => { sound.play('start', { gain: 0.7 }); h.lights && h.lights(true); });  // Motorstart, Scheinwerfer
    at(T.w3, () => el.classList.add('w3'));                                                    // Begrüßung
    at(T.end, finish);
  }

  loadIndex().finally(render);
  return el;
}
