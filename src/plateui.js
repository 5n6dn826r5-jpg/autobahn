// HIGHWAY OVERDOSE – Kennzeichen-Menü: Land suchen (Name, ISO-Code oder Kfz-Kennung), Felder je Land,
// Live-Vorschau vorn/hinten und am Auto, Zufall, Zurücksetzen, Abbrechen, Übernehmen.
// Es erscheinen nur die Felder, die das gewählte Land wirklich braucht.
import { loadIndex, indexSync, countryOf, loadProfile, fieldsOf, optionsOf, validate, randomOf, whenReady,
  drawPlateSide, normalizePlate, plateKey, fixLegacy, charset, feldName, feldHinweis, optionName, formatName, profilNotiz } from './platecore.js?v=20261230164058';
import { t, th, esc, schrift, sprachInfo, beiWechsel } from './i18n.js?v=20261230164058';

const CT = [['', 'plate.continent.all'], ['EU', 'plate.continent.europe'], ['AS', 'plate.continent.asia'], ['AF', 'plate.continent.africa'], ['NA', 'plate.continent.northAmerica'], ['SA', 'plate.continent.southAmerica'], ['OC', 'plate.continent.oceania']];
const UIKEY = 'highway.plates.ui';      // zuletzt verwendet und Favoriten (eigener Schlüssel, alte Spielstände bleiben unberührt)
const uiState = () => { try { const s = JSON.parse(localStorage.getItem(UIKEY) || '{}'); return { recent: Array.isArray(s.recent) ? s.recent : [], fav: Array.isArray(s.fav) ? s.fav : [] }; } catch { return { recent: [], fav: [] }; } };
const uiWrite = (s) => { try { localStorage.setItem(UIKEY, JSON.stringify(s)); } catch { /* privat */ } };
const flag = (iso) => `assets/plates/flags/${iso.toLowerCase()}.svg`;
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const same = (a, b) => plateKey(a) === plateKey(b) && (a.rear || '') === (b.rear || '') && (a.front || '') === (b.front || '');

let abmelden = null;      // Sprachwechsel: nur das zuletzt geöffnete Menü hört mit

export function plateBody(h) {
  return `<div class="scroll plateform pw">
      <div class="pviews"><canvas id="pvcan" width="1024" height="420" aria-label="${th('plate.preview')}"></canvas>
        <div class="chips pside"><button data-side="rear" class="on">${th('plate.side.rear')}</button><button data-side="front">${th('plate.side.front')}</button></div></div>
      <button class="pcountry" id="pcountry" aria-label="${th('plate.country.choose')}"><img alt="" id="pcflag"><span><b id="pcname">…</b><small id="pcsub"></small></span><i aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></i></button>
      <div id="pfields"></div>
      <div id="pformats"></div>
      <p class="err" id="perr" role="alert"></p>
      <div class="pbtns"><button class="carbtn" id="prand">${th('plate.random')}</button><button class="carbtn" id="preset">${th('plate.reset')}</button></div>
      <button class="carbtn go wide" id="psave">${th('plate.apply')}</button>
      <button class="carbtn wide" id="pcancel">${th('common.cancel')}</button>
      <p class="note" id="pfree"></p>
      <p class="note psrc" id="psrc"></p>
      <p class="credit">${th('plate.credits')}</p>
    </div>`;
}

/**
 * h: { body, save, cur (gespeichertes Kennzeichen), forCar, modal, closeModal, sound, garage,
 *      onSave(p) -> Promise<boolean|string> (true = gespeichert, Text = Fehler), onCancel(), checkFree(p) -> Promise<true|false|null>, profileName,
 *      saveLabel, cancelLabel, freeNote (Texte; als Getter übergeben, dann stimmen sie auch nach einem Sprachwechsel), hint (HTML) }
 */
export function bindPlateEditor(h) {
  const { body, sound, garage } = h;
  const $ = (s) => body.querySelector(s);
  const saved = normalizePlate(h.cur);
  const drafts = new Map();       // Eingaben je Land bleiben erhalten, solange das Menü offen ist
  let p = saved, prof = null, side = 'rear', taken = false, freeT = 0, freeReq = 0;
  const canvas = $('#pvcan');
  if (h.cancelLabel) $('#pcancel').textContent = h.cancelLabel;
  if (h.hint) $('#pfree').insertAdjacentHTML('beforebegin', h.hint);

  const setP = (np) => { p = np; drafts.set(p.iso, p); if (h.onDraft) h.onDraft(p); };
  async function useCountry(iso, keep) {
    const c = countryOf(iso);
    const real = c && c.uses ? c.uses : iso;
    $('#pcname').textContent = c ? c.de : iso;
    const codes = () => (c.vc ? t('plate.country.codes', { code: c.vc, iso: c.iso }) : t('plate.country.iso', { iso: c.iso }));
    $('#pcsub').textContent = !c ? '' : c.uses ? t('plate.country.uses', { codes, country: () => countryOf(c.uses)?.de || c.uses }) : codes();
    $('#pcflag').src = new URL(`../${flag(iso)}`, import.meta.url).href;
    try { prof = await loadProfile(real); } catch { $('#perr').textContent = t('plate.error.load'); return; }
    if (keep) setP(fixLegacy(prof, keep));
    else setP(drafts.get(real) || (saved.iso === real ? fixLegacy(prof, saved) : randomOf(prof)));
    renderFields(); renderFormats(); update();
    $('#psrc').textContent = profilNotiz(prof);
  }

  // ---------------------------------------------------------------- Felder
  function renderFields() {
    const box = $('#pfields');
    box.innerHTML = fieldsOf(prof, p).map((f) => fieldHTML(f)).join('');
    for (const f of fieldsOf(prof, p)) bindField(f);
  }
  const optsOf = (f) => optionsOf(prof, f, p);
  const nameOf = (f, o) => optionName(prof, f, o);
  function fieldHTML(f) {
    const v = p.f?.[f.k] ?? '';
    const lab = `<label class="fl" for="pf-${f.k}">${esc(feldName(f))}</label>`;
    if (f.type === 'fixed') return `<div class="field">${lab}<input id="pf-${f.k}" class="pin" value="${f.value}" disabled></div>`;
    if (f.type === 'list' || f.type === 'region' || f.type === 'choice') {
      const os = optsOf(f);
      if (os.length <= 8 && !f.search && !f.src) return `<div class="field"><span class="fl">${esc(feldName(f))}</span><div class="chips" data-chips="${f.k}">${os.map((o) => `<button data-v="${o.id}" class="${o.id === v ? 'on' : ''}">${esc(nameOf(f, o))}</button>`).join('')}</div></div>`;
      if (!f.search && !f.src && os.length <= 40) return `<div class="field">${lab}<select id="pf-${f.k}" class="pin psel">${os.map((o) => `<option value="${o.id}" ${o.id === v ? 'selected' : ''}>${(o.c && o.c !== o.n) || o.id !== o.n ? th('plate.codeName', { code: o.c && o.c !== o.n ? o.c : o.id, name: () => nameOf(f, o) }) : esc(nameOf(f, o))}</option>`).join('')}</select></div>`;
      const cur = os.find((o) => o.id === v);
      return `<div class="field">${lab}<input id="pf-${f.k}" class="pin" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(feldHinweis(f))}" value="${cur ? cur.id : v}">
        <div class="hint" id="ph-${f.k}">${cur ? esc(nameOf(f, cur)) : ''}</div><ul class="matches" id="pm-${f.k}"></ul></div>`;
    }
    if (f.type === 'pick') {
      return `<div class="field"><span class="fl">${esc(feldName(f))}</span><div class="chips pick" data-pick="${f.k}">${[...charset(f.letters)].map((c) => `<button data-v="${c}" class="${c === v ? 'on' : ''}">${c}</button>`).join('')}</div></div>`;
    }
    const digits = f.type === 'num' || /^[0-9]+$/.test([...charset(f.letters || 'A-Z')].join(''));
    const max = f.type === 'serial' ? 12 : f.max ?? 9;
    return `<div class="field">${lab}<input id="pf-${f.k}" class="pin" maxlength="${max}" autocomplete="off" autocapitalize="characters" spellcheck="false"
      ${digits ? 'inputmode="numeric" pattern="[0-9]*"' : ''} value="${v}"></div>`;
  }
  function bindField(f) {
    const chips = body.querySelector(`[data-chips="${f.k}"], [data-pick="${f.k}"]`);
    if (chips) chips.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b) return; change(f, b.dataset.v, true); sound.play('tap', { gain: 0.4 }); });
    const inp = $(`#pf-${f.k}`);
    if (!inp || f.type === 'fixed') return;
    if (inp.tagName === 'SELECT') { inp.addEventListener('change', () => change(f, inp.value, true)); return; }
    if (f.type === 'list' || f.type === 'region' || f.type === 'choice') {
      const ul = $(`#pm-${f.k}`), hint = $(`#ph-${f.k}`);
      const show = () => {
        const q = norm(inp.value);
        if (!q) { ul.innerHTML = ''; return; }
        const os = optsOf(f);
        const exact = os.filter((o) => norm(o.id) === q || norm(o.c) === q);
        const starts = os.filter((o) => !exact.includes(o) && (norm(o.id).startsWith(q) || norm(o.n).startsWith(q) || norm(nameOf(f, o)).startsWith(q)));
        const has = os.filter((o) => !exact.includes(o) && !starts.includes(o) && (norm(o.n).includes(q) || norm(nameOf(f, o)).includes(q)));
        ul.innerHTML = [...exact, ...starts, ...has].slice(0, 7).map((o) => `<li><button data-k="${o.id}"><b>${o.c || o.id}</b>${esc(nameOf(f, o))}</button></li>`).join('');
      };
      inp.addEventListener('input', () => {
        inp.value = inp.value.toUpperCase();
        const o = optsOf(f).find((x) => x.id.toUpperCase() === inp.value || (x.c || '').toUpperCase() === inp.value);
        hint.textContent = o ? nameOf(f, o) : '';
        if (o) change(f, o.id, false); else { p = { ...p, f: { ...p.f, [f.k]: inp.value } }; drafts.set(p.iso, p); update(); }
        show();
      });
      inp.addEventListener('focus', show);
      inp.addEventListener('blur', () => setTimeout(() => { ul.innerHTML = ''; }, 160));
      ul.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-k]'); if (!b) return;
        const o = optsOf(f).find((x) => x.id === b.dataset.k);
        inp.value = o.id; hint.textContent = nameOf(f, o); ul.innerHTML = '';
        change(f, o.id, true); inp.blur();
      });
      return;
    }
    // Texteingabe: Großschreibung, nur erlaubte Zeichen, Trennzeichen kommen automatisch
    const allowed = new Set(f.type === 'num' ? [...'0123456789'] : f.type === 'serial' ? [...charset(f.letters || 'A-Z'), ...'0123456789'] : charset(f.letters || f.chars || 'A-Z'));
    inp.addEventListener('input', () => {
      const v = [...inp.value.toUpperCase()].filter((c) => allowed.has(c)).join('').slice(0, f.type === 'serial' ? 12 : f.max ?? 9);
      if (inp.value !== v) inp.value = v;
      change(f, v, false);
    });
  }
  function change(f, v, rerender) {
    const before = fieldsOf(prof, p).map((x) => x.k).join();
    setP({ ...p, f: { ...p.f, [f.k]: v } });
    // abhängige Felder (z. B. Code je Emirat) zurücksetzen, wenn ihr Wert nicht mehr passt
    for (const g of fieldsOf(prof, p)) if (g.from === f.k && !optionsOf(prof, g, p).some((o) => o.id === p.f[g.k])) setP({ ...p, f: { ...p.f, [g.k]: optionsOf(prof, g, p)[0]?.id || '' } });
    if (rerender || before !== fieldsOf(prof, p).map((x) => x.k).join()) renderFields();
    renderFormats();
    update();
  }

  // ---------------------------------------------------------------- Schildformate
  function renderFormats() {
    const r = prof.regionField ? optionsOf(prof, prof.fields.find((x) => x.k === prof.regionField), p).find((o) => o.id === p.f[prof.regionField]) : null;
    const rear = (r && r.rear) || prof.rear || [], front = (r && r.front) || prof.front || [];
    const chips = (k, list, cur) => `<div class="field"><span class="fl">${k === 'rear' ? th('plate.format.rear') : th('plate.format.front')}</span><div class="chips" data-fmt="${k}">${list.map((o) => `<button data-v="${o.id}" class="${o.id === cur ? 'on' : ''}">${esc(formatName(o))}</button>`).join('')}</div></div>`;
    let html = '';
    if (rear.length > 1) html += chips('rear', rear, rear.some((o) => o.id === p.rear) ? p.rear : rear[0].id);
    if (front.length > 1) html += chips('front', front, front.some((o) => o.id === p.front) ? p.front : front[0].id);
    if (!front.length || (front.length === 1 && front[0].id === 'none')) html += `<p class="note">${th('plate.front.notUsed')}</p>`;
    $('#pformats').innerHTML = html;
  }
  $('#pformats').addEventListener('click', (e) => {
    const b = e.target.closest('[data-fmt] button[data-v]'); if (!b) return;
    const k = b.closest('[data-fmt]').dataset.fmt;
    setP({ ...p, [k]: b.dataset.v });
    if (k !== side) { side = k; body.querySelectorAll('.pside button').forEach((x) => x.classList.toggle('on', x.dataset.side === side)); }
    renderFormats(); update(); sound.play('tap', { gain: 0.4 });
  });

  // ---------------------------------------------------------------- Vorschau, Prüfung, Speichern
  function draw() {
    const ok = drawPlateSide(canvas, p, side, { fit: true });
    if (!ok) { const g = canvas.getContext('2d'); g.clearRect(0, 0, canvas.width, canvas.height); g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `600 44px ${schrift()}`; g.textAlign = 'center'; g.fillText(side === 'front' ? t('plate.canvas.noFront') : t('plate.canvas.none'), canvas.width / 2, canvas.height / 2 + 14); }
  }
  if (abmelden) abmelden();
  abmelden = beiWechsel(() => { if (canvas.isConnected && prof) draw(); });      // Text auf der Leinwand („Kein Frontkennzeichen“)
  function update() {
    if (!prof) return;
    const msg = validate(prof, p);
    $('#perr').textContent = msg;
    draw();
    whenReady(p).then(() => draw()).catch(() => {});
    if (!msg) garage.setPlate(p);
    const isSaved = same(p, saved) && !h.needsSave;
    const btn = $('#psave');
    btn.disabled = !!msg || isSaved || taken;
    btn.textContent = isSaved && !msg ? t('plate.state.current') : taken ? t('plate.state.taken') : (h.saveLabel || t('plate.apply'));
    if (!msg && !isSaved && h.checkFree) checkFree();
    else if (!h.forCar) $('#pfree').textContent = h.freeNote || '';
  }
  function checkFree() {
    clearTimeout(freeT);
    freeT = setTimeout(async () => {
      const id = ++freeReq;
      const free = await h.checkFree(p);
      if (id !== freeReq) return;
      const was = taken;
      taken = free === false;
      $('#pfree').textContent = free === null ? t('plate.free.offline') : taken ? t('plate.free.taken') : t('plate.free.available');
      if (was !== taken) update();
    }, 450);
  }
  body.querySelector('.pside').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-side]'); if (!b) return;
    side = b.dataset.side;
    body.querySelectorAll('.pside button').forEach((x) => x.classList.toggle('on', x === b));
    draw();
  });
  $('#prand').addEventListener('click', () => {
    // Zufall im gewählten Land; Region bleibt, wenn eine gewählt ist
    const keep = { rear: p.rear, front: p.front, f: prof.regionField && p.f[prof.regionField] ? { [prof.regionField]: p.f[prof.regionField] } : {} };
    setP(randomOf(prof, keep));
    renderFields(); renderFormats(); update();
    sound.play('tap', { gain: 0.5 });
  });
  $('#preset').addEventListener('click', () => { drafts.clear(); useCountry(saved.iso, saved); sound.play('tap', { gain: 0.4 }); });
  $('#pcancel').addEventListener('click', () => { garage.setPlate(saved); h.onCancel(); });
  $('#psave').addEventListener('click', async () => {
    if (validate(prof, p) || taken) return;
    const res = await h.onSave(normalizePlate(p));
    if (res === true) { remember(p.iso); h.saved && h.saved(); }
    else if (typeof res === 'string') { taken = true; $('#pfree').textContent = res; update(); }
  });
  function remember(iso) {
    const s = uiState();
    s.recent = [iso, ...s.recent.filter((x) => x !== iso)].slice(0, 6);
    uiWrite(s);
  }

  // ---------------------------------------------------------------- Länderauswahl
  $('#pcountry').addEventListener('click', () => openPicker());
  function openPicker() {
    let ct = '', q = '';
    const idx = indexSync();
    const rowHTML = (c, st) => {
      const real = c.uses ? countryOf(c.uses) : c;
      const ok = !!(real && real.profile && !c.none), codes = [c.vc, c.iso].filter(Boolean).join(' · ');
      return `<li><button class="crow${ok ? '' : ' off'}" data-iso="${c.iso}" ${ok ? '' : 'aria-disabled="true"'}>
        <img loading="lazy" alt="" src="${new URL(`../${flag(c.iso)}`, import.meta.url).href}"><span><b>${esc(c.de)}</b><small>${c.none ? th('plate.country.none', { codes }) : !ok ? th('plate.country.soon', { codes }) : c.uses ? th('plate.country.like', { codes, country: () => real.de }) : codes}</small></span>
        </button><button class="cfav${st.fav.includes(c.iso) ? ' on' : ''}" data-fav="${c.iso}" aria-label="${th('plate.country.favorite', { country: () => c.de })}" aria-pressed="${st.fav.includes(c.iso)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg></button></li>`;
    };
    const list = () => {
      const st = uiState();
      const qq = norm(q);
      const match = (c) => (!ct || c.ct.includes(ct)) && (!qq || norm(c.de).includes(qq) || norm(c.deutsch).includes(qq) || norm(c.en).includes(qq) || norm(c.iso) === qq || norm(c.vc) === qq || (qq.length > 1 && norm(c.vc).startsWith(qq)));
      const all = idx.countries.filter(match).map((c) => [c.de, c]).sort((a, b) => a[0].localeCompare(b[0], sprachInfo().l)).map((x) => x[1]);      // Name je Land nur einmal übersetzen
      // genaue Treffer bei Kennung/ISO zuerst (FL → Liechtenstein)
      if (qq) all.sort((a, b) => (norm(b.vc) === qq || norm(b.iso) === qq) - (norm(a.vc) === qq || norm(a.iso) === qq));
      const sec = (titel, arr) => (arr.length ? `<li class="csec">${titel}</li>${arr.map((c) => rowHTML(c, st)).join('')}` : '');
      const by = (isos) => isos.map(countryOf).filter((c) => c && match(c));
      return (qq ? '' : sec(th('plate.list.favorites'), by(st.fav)) + sec(th('plate.list.recent'), by(st.recent))) + sec(qq ? th('plate.list.hits', { count: all.length }) : th('plate.list.all'), all);
    };
    h.modal(`<div class="cpick"><h3>${th('plate.country.choose')}</h3>
      <input class="pin csearch" id="csearch" placeholder="${th('plate.country.search')}" autocomplete="off" spellcheck="false">
      <div class="chips cct">${CT.filter(([k]) => !k || idx.countries.some((c) => c.ct.includes(k))).map(([k, n]) => `<button data-ct="${k}" class="${k === ct ? 'on' : ''}">${th(n)}</button>`).join('')}</div>
      <ul class="clist" id="clist">${list()}</ul><button class="carbtn wide" data-close>${th('common.close')}</button></div>`, (c) => {
      const ul = c.querySelector('#clist');
      c.querySelector('#csearch').addEventListener('input', (e) => { q = e.target.value; ul.innerHTML = list(); });
      c.querySelector('.cct').addEventListener('click', (e) => { const b = e.target.closest('[data-ct]'); if (!b) return; ct = b.dataset.ct; c.querySelectorAll('.cct button').forEach((x) => x.classList.toggle('on', x === b)); ul.innerHTML = list(); });
      ul.addEventListener('click', (e) => {
        const fb = e.target.closest('[data-fav]');
        if (fb) { const s = uiState(); const i = fb.dataset.fav; s.fav = s.fav.includes(i) ? s.fav.filter((x) => x !== i) : [i, ...s.fav]; uiWrite(s); ul.innerHTML = list(); return; }
        const b = e.target.closest('.crow'); if (!b || b.classList.contains('off')) return;
        h.closeModal();
        sound.play('tap', { gain: 0.5 });
        useCountry(b.dataset.iso);
      });
    });
  }

  loadIndex().then(() => useCountry(saved.iso || 'DE', saved));
}
