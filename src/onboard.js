// HIGHWAY OVERDOSE – Fahrerprofil: Pflicht-Einrichtung (3 Schritte), Avatar-Auswahl mit Bildausschnitt, Fahrerkarte,
// Willkommensanimation (einmalig, überspringbar).
import { AVATARS, avatarMarkup, validName, cleanName, loadPhoto, cropPhoto, ensureIdentity, plateCandidates, changePersonalPlate, monthYear } from './profile.js?v=20261224112555';
import { plateBody, bindPlateEditor } from './plateui.js?v=20261224112555';
import { normalizePlate, countryOf, loadIndex, loadProfile, validate } from './platecore.js?v=20261224112555';
import { drawPlate, randomPlate } from './plates.js?v=20261224112555';
import { writeSave } from './save.js?v=20261224112555';
import { reducedMotion } from './prefs.js?v=20261224112555';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const flagSrc = (iso) => new URL(`../assets/plates/flags/${String(iso || 'de').toLowerCase()}.svg`, import.meta.url).href;

// ---------------------------------------------------------------- Fahrerkarte
/** Karte als HTML; Kennzeichen wird danach mit fillCard gezeichnet */
import { titleText } from './titles.js?v=20261224112555';
import { current as currentCos, framed } from './cosmetics.js?v=20261224112555';
export function cardHTML(save, d = {}) {
  const p = save.profile, plate = normalizePlate(d.plate || save.plate);
  const c = countryOf(plate.iso);
  const km = Math.floor((save.stats.meters || 0) / 1000);
  const cos = d.cos || currentCos(save);
  return `<div class="dcard bn-${cos.b}" role="group" aria-label="Deine Fahrerkarte">
    <div class="dc-in">
      <div class="dc-top"><span class="dc-logo">HIGHWAY <b>OVERDOSE</b></span><span class="dc-type">DRIVER CARD</span></div>
      <div class="dc-mid">${framed(avatarMarkup(d.name ?? p.name, d.avatar ?? p.avatar, 'dc-av'), cos.f, 'dc-fr')}
        <div class="dc-who"><span class="dc-name">${esc(cleanName(d.name ?? p.name) || 'Fahrer')}</span>${(d.title ?? save.cosmetics?.title) ? `<span class="dc-title">${esc(titleText(d.title ?? save.cosmetics.title))}</span>` : ''}
          <span class="dc-k">DRIVER ID</span><span class="dc-id">#${esc(p.driverId)}</span></div>
        <img class="dc-flag" alt="${esc(c ? c.de : '')}" src="${flagSrc(plate.iso)}"></div>
      <canvas class="dc-plate" width="1024" height="300" aria-label="Dein Kennzeichen"></canvas>
      <div class="dc-foot"><span><i>MITGLIED SEIT</i>${esc(monthYear(p.createdAt).toUpperCase())}</span><span><i>GEFAHRENE DISTANZ</i>${km.toLocaleString('de-DE')} KM</span></div>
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
  modal(`<div class="avpick"><h3>Profilbild</h3>
      <label class="carbtn wide avfile">Bild aus Galerie wählen<input type="file" accept="image/*,.heic,.heif" hidden></label>
      <p class="note">Eigene Bilder bleiben privat auf diesem Gerät.</p>
      <div class="avgrid">${grid}</div>
      <button class="carbtn wide" data-av="">Initialen verwenden</button>
      <button class="glink" data-close>Abbrechen</button></div>`, (c) => {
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
  modal(`<div class="avcrop"><h3>Ausschnitt wählen</h3>
      <div class="crop"><canvas width="512" height="512"></canvas><i aria-hidden="true"></i></div>
      <label class="fl">Zoom</label><input type="range" min="1" max="4" step="0.01" value="1" class="crz">
      <div class="pbtns"><button class="carbtn" data-x>Abbrechen</button><button class="carbtn go" data-ok>Übernehmen</button></div></div>`, (c) => {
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
  if (draft.plate && cands.length === 1 && cands[0].labels.join() === 'Profil' && draft.plate.iso === 'DE') loadProfile('DE').then((prof) => { for (let i = 0; i < 60 && validate(prof, draft.plate); i++) draft.plate = normalizePlate(randomPlate()); }).catch(() => {});
  const el = document.createElement('div');
  el.id = 'onboard';
  el.setAttribute('data-ui', '');
  if (reducedMotion(save)) el.classList.add('still');
  el.innerHTML = `<div class="ob-bg" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="ob-wrap"><div class="ob-prog" role="progressbar" aria-label="Einrichtung" aria-valuemin="1" aria-valuemax="3" aria-valuenow="1"><span data-s="1">Profil</span><span data-s="2">Kennzeichen</span><span data-s="3">Fahrerkarte</span></div>
    <div class="ob-body"></div></div>`;
  h.stage.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  const body = el.querySelector('.ob-body');
  const go = (n) => { draft.step = n; render(); };

  function render() {
    const prog = el.querySelector('.ob-prog');
    prog.setAttribute('aria-valuenow', draft.step); prog.setAttribute('aria-valuetext', `Schritt ${draft.step} von 3`);
    el.querySelectorAll('.ob-prog span').forEach((s) => { s.classList.toggle('on', Number(s.dataset.s) <= draft.step); s.classList.toggle('jetzt', Number(s.dataset.s) === draft.step); });
    body.className = `ob-body ob-s${draft.step}`; el.querySelector('.ob-wrap').scrollTop = 0;
    body.classList.remove('in'); void body.offsetWidth; body.classList.add('in');
    if (draft.step === 1) step1(); else if (draft.step === 2) step2(); else step3();
  }

  function step1() {
    const auto = save.cars.selected;
    body.innerHTML = `<h1 class="ob-h">WILLKOMMEN BEI<br><span>HIGHWAY OVERDOSE</span></h1>
      <p class="ob-sub">Leg dein Fahrerprofil an. Das dauert keine Minute.</p>
      <button class="ob-av" aria-label="Profilbild wählen">${avatarMarkup(draft.name, draft.avatar, 'big')}<span class="cam">+</span></button>
      <div class="field ob-name"><label class="fl" for="obname">Fahrername</label><input id="obname" class="pin" maxlength="16" autocomplete="nickname" placeholder="3 bis 16 Zeichen" value="${esc(draft.name)}" enterkeyhint="next" aria-describedby="obmsg">
        <div class="ob-cnt"><span id="obmsg" role="status"></span><span id="obcount">0/16</span></div></div>
      <div class="ob-car"><img src="${new URL(`../assets/cars/${esc(auto)}.webp`, import.meta.url).href}" alt="" decoding="async"><span><small>${save.cars.owned.length > 1 ? 'Dein Auto' : 'Dein erstes Auto'}</small><b>${esc(h.carName(auto))}</b><small>Steht schon in deiner Garage</small></span></div>
      <button class="carbtn go wide" id="obnext">Weiter</button>`;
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

  function step2() {
    const pick = cands.length > 1 ? `<div class="field"><span class="fl">Deine bisherigen Kennzeichen – welches wird dein persönliches?</span>
      <div class="chips ob-cands">${cands.map((c, i) => `<button data-i="${i}">${esc(c.labels.join(', '))}</button>`).join('')}</div></div>` : '';
    body.innerHTML = `<h1 class="ob-h">DEIN KENNZEICHEN</h1>
      <p class="ob-sub">Das erste ist kostenlos. Spätere Änderungen kosten Münzen.</p>
      ${pick}<div class="ob-plate"></div>`;
    const box = body.querySelector('.ob-plate');
    const mount = (cur) => {
      box.innerHTML = plateBody({});
      bindPlateEditor({
        body: box, cur: cur || draft.plate || { iso: 'DE', f: {} }, modal: h.modal, closeModal: h.closeModal, sound, garage: h.garage,
        needsSave: true, saveLabel: 'Weiter', cancelLabel: 'Zurück', freeNote: 'Jedes Kennzeichen gibt es nur einmal.',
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
    body.innerHTML = `<h1 class="ob-h">DEINE FAHRERKARTE</h1>
      <p class="ob-sub">Alles richtig? Du kannst sie später im Profil ändern.</p>
      ${cardHTML(save, draft)}
      <p class="err" id="obfail" role="alert"></p>
      <div class="pbtns"><button class="carbtn" id="obedit">Ändern</button><button class="carbtn go" id="obgo">Losfahren</button></div>`;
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
      <div class="wl-greet"><h1>WILLKOMMEN, ${esc(save.profile.name.toUpperCase())}</h1><p>DEINE REISE BEGINNT JETZT.</p></div>
      <button class="glink wl-skip">Überspringen</button>`;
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
