// HIGHWAY OVERDOSE – Rivalen-Seite (Steckbriefe), Vorstellung des Leihwagens, Sieg-/Niederlage-Karte.
import { RIVALS, RACE, rivalById, raceMeters } from './rivals-config.js?v=20261224111855';
import { rvOf, statusOf, fmtTask, nextRival, isWon } from './rivals.js?v=20261224111855';
import { CARS } from './garage.js?v=20261224111855';
import { countUp, burst, reduced } from './passfx.js?v=20261224111855';
import { walletHTML, paintWallets } from './wallet.js?v=20261224111855';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('de-DE');
const carOf = (k) => CARS.find((c) => c.key === k) || CARS[0];
const km = (m) => (m / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 });
const condText = (n) => (n.task.km ? `${km(n.task.goal)} ${n.task.label}` : n.task.label.startsWith('×') ? `${n.task.goal}${n.task.label}` : `${n.task.goal} ${n.task.label}`);
const img = (k, cls = '') => `<img class="rv-img ${cls}" src="assets/cars/${esc(k)}.webp" alt="" loading="lazy" decoding="async" onerror="this.style.visibility='hidden'">`;

/**
 * h: { save, sound, startRace(r, rev), prepare(r) → Promise (Leihwagen-Modell laden), onClose(), onOpen() }
 */
export function createRivalsUI(h) {
  const { save } = h;
  const root = document.createElement('div');
  root.id = 'rivals'; root.dataset.ui = ''; root.hidden = true;
  document.body.appendChild(root);
  const modalEl = document.createElement('div');
  modalEl.className = 'rv-modal'; modalEl.dataset.ui = ''; modalEl.hidden = true;
  document.body.appendChild(modalEl);

  function rufBar() {
    const s = rvOf(save), n = nextRival(save);
    const need = n ? n.ruf : 0, have = s.ruf;
    const k = n && need > 0 ? Math.min(1, have / need) : 1;
    return `<div class="rv-ruf"><div class="rv-rk"><span>Dein Ruf</span><b>${fmt(have)}</b>${n && need > have ? `<small>nächste Stufe ${fmt(need)}</small>` : ''}</div>
      <div class="rv-meter"><i style="transform:scaleX(${k.toFixed(3)})"></i></div></div>`;
  }
  function reward(r) {
    const rw = r.reward;
    return `<ul class="rv-rw"><li><b>${fmt(rw.coins)}</b> Münzen</li><li><b>${fmt(rw.xp)}</b> Pass-XP</li><li><b>${fmt(rw.ruf)}</b> Ruf</li><li>Titel „${esc(r.title)}“</li><li>Lack + Sticker</li>${r.boss ? '<li>Ragnar OVERDOSE Edition</li>' : ''}</ul>`;
  }
  function card(r) {
    const st = statusOf(save, r);
    const plc = `<span class="rv-plc">Platz ${r.place}</span>`;
    const cars = [r.car, r.car2].filter(Boolean);
    if (st === 'won') {
      const wk = rvOf(save).rev[r.id];
      return `<article class="rv-card won">${plc}<div class="rv-pics">${cars.map((k) => img(k)).join('')}</div>
        <h3>${esc(r.name)}</h3><p class="rv-quote">„${esc(r.say.win)}“</p>
        <div class="rv-stamp">BESIEGT</div>
        <button class="rv-btn ghost" data-rev="${r.id}">Revanche${wk ? '' : ' · Belohnung bereit'}</button></article>`;
    }
    if (st === 'ready') {
      const boss = r.boss;
      return `<article class="rv-card ready${boss ? ' boss' : ''}">${plc}<div class="rv-pics">${cars.map((k) => img(k, boss ? 'sil' : '')).join('')}</div>
        <h3>${esc(boss ? '???' : r.name)}</h3><p class="rv-sp">${esc(r.special)}</p>
        <dl class="rv-facts"><div><dt>Dein Leihwagen</dt><dd>${esc(carOf(r.loaner).name)}</dd></div><div><dt>Strecke</dt><dd>${km(raceMeters(r))} km</dd></div></dl>
        ${reward(r)}
        <button class="rv-btn big" data-go="${r.id}">Herausfordern</button></article>`;
    }
    if (st === 'next') {
      const s = rvOf(save), k = r.ruf ? Math.min(1, s.ruf / r.ruf) : 1;
      const tk = Math.min(1, (s.task.id === r.id ? s.task.n : 0) / r.task.goal);
      return `<article class="rv-card next${r.boss ? ' boss' : ''}">${plc}<div class="rv-pics">${cars.map((k2) => img(k2, 'sil')).join('')}</div>
        <h3>${esc(r.boss ? 'OVERDOSE' : r.name)}</h3><p class="rv-lock">Noch gesperrt – erfülle beides:</p>
        <div class="rv-cond"><span>Ruf ${fmt(Math.min(s.ruf, r.ruf))} / ${fmt(r.ruf)}</span><div class="rv-meter sm"><i style="transform:scaleX(${k.toFixed(3)})"></i></div></div>
        <div class="rv-cond"><span>${esc(fmtTask(save, r))}</span><div class="rv-meter sm"><i style="transform:scaleX(${tk.toFixed(3)})"></i></div></div>
        ${k >= 1 && tk >= 1 ? '<p class="rv-hint">Fahr los – er taucht in deiner nächsten Fahrt auf.</p>' : ''}</article>`;
    }
    return `<article class="rv-card hidden${r.boss ? ' boss' : ''}">${plc}<div class="rv-pics">${r.boss ? img(r.car, 'sil') : '<span class="rv-q">?</span>'}</div><h3>???</h3></article>`;
  }
  function render() {
    root.innerHTML = `<div class="rv-page"><div class="rv-top"><header class="rv-head"><h2>Rivalen</h2><button class="rv-x" aria-label="Schließen"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
      <div class="rv-wal">${walletHTML()}</div></div>
      ${rufBar()}
      <p class="rv-intro">Sammle Ruf in normalen Fahrten, erfülle die Aufgabe des nächsten Rivalen – dann fordert er dich heraus. Im Rennen fährst du einen Leihwagen in Serie.</p>
      <div class="rv-list">${RIVALS.map(card).join('')}</div></div>`;
    root.querySelector('.rv-x').addEventListener('click', close);
    requestAnimationFrame(() => paintWallets(root));
    root.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => intro(rivalById(b.dataset.go), false)));
    root.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', () => intro(rivalById(b.dataset.rev), true)));
  }
  function open() {
    rvOf(save).dot = false;
    render();
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('show'));
    const ready = root.querySelector('.rv-card.ready, .rv-card.next');
    if (ready) setTimeout(() => ready.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' }), 80);
    h.sound.play('tap', { gain: 0.4 });
    h.onOpen && h.onOpen();
  }
  function close() { root.classList.remove('show'); root.hidden = true; h.onClose && h.onClose(); }

  // ---------------------------------------------------------------- Dialoge
  function modal(html, bind) {
    modalEl.innerHTML = `<div class="rv-panel">${html}</div>`;
    modalEl.hidden = false;
    modalEl.classList.remove('show'); void modalEl.offsetWidth; modalEl.classList.add('show');
    bind && bind(modalEl);
    return modalEl;
  }
  function closeModal() { modalEl.classList.remove('show'); modalEl.hidden = true; modalEl.innerHTML = ''; }

  /** Vor dem Rennen: Leihwagen vorstellen */
  function intro(r, rev) {
    const c = carOf(r.loaner);
    const boss = r.boss && !isWon(save, r.id);
    modal(`<p class="rv-k">${rev ? 'Revanche' : 'Herausforderung'} · Platz ${r.place}</p><h2>${esc(boss ? '???' : r.name)}</h2>
      <div class="rv-vs"><div>${img(r.car, boss ? 'sil' : '')}<small>${esc(boss ? '???' : carOf(r.car).name)}${r.car2 ? ` + ${esc(carOf(r.car2).name)}` : ''}</small></div><b>VS</b><div>${img(r.loaner)}<small>Dein Leihwagen</small></div></div>
      <p class="rv-loan">Dein Leihwagen: <b>${esc(c.name)}</b><br><span>${fmt(c.ps)} PS · 0–100 in ${String(c.t100).replace('.', ',')} s · ${fmt(c.vmax)} km/h · Serie, ohne Tuning</span></p>
      <p class="rv-sp">${esc(r.special)}</p>
      <p class="rv-dist">Strecke: <b>${km(raceMeters(r))} km</b>${rev ? ' · etwas stärker als beim ersten Mal' : ''}</p>
      <div class="rv-btns"><button class="rv-btn big" data-a="go">Los geht’s</button><button class="rv-btn ghost" data-a="x">Zurück</button></div>`, (el) => {
      const go = el.querySelector('[data-a="go"]');
      go.addEventListener('click', () => {
        if (go.disabled) return;
        go.disabled = true; go.textContent = 'Leihwagen lädt …';
        // erst losfahren, wenn das Modell des Leihwagens da ist (sonst fährt das alte Ersatzmodell)
        Promise.resolve(h.prepare ? h.prepare(r) : true).then(() => { if (!go.isConnected) return; closeModal(); close(); h.startRace(r, rev); });
      });
      el.querySelector('[data-a="x"]').addEventListener('click', closeModal);
    });
    if (h.prepare) h.prepare(r);                              // Modell schon beim Öffnen vorladen
  }

  /** nach dem Rennen */
  function result(res) {
    const r = res.r;
    if (res.win) {
      const rw = res.reward || {};
      const n = nextRival(save);
      const boss = r.boss;
      const lines = rw.already ? '<p class="rv-note">Revanche gewonnen – die Wochen-Belohnung hast du schon.</p>' : `
        <ul class="rv-got">${rw.coins ? `<li><b data-n="${rw.coins}">0</b> Münzen</li>` : ''}${rw.xp ? `<li><b data-n="${rw.xp}">0</b> Pass-XP</li>` : ''}${rw.ruf ? `<li><b data-n="${rw.ruf}">0</b> Ruf</li>` : ''}</ul>
        ${rw.first ? `<p class="rv-troph">Neu: Titel „${esc(rw.title)}“ · ${rw.paints.map((p) => `Lack „${esc(p.name)}“ für deinen ${esc(carOf(p.car).name)}`).join(' · ')} · Sticker „${esc(r.name)}“${rw.car ? ' · <b>Ragnar OVERDOSE Edition</b> in deiner Garage' : ''}</p>` : ''}`;
      modal(`<div class="rv-res win${boss ? ' boss' : ''}">
          <p class="rv-k">${res.rev ? 'Revanche' : 'Rennen gewonnen'} · Platz ${r.place}</p>
          <div class="rv-cardbig">${img(r.car, boss && rw.first ? 'reveal' : '')}<h2>${esc(r.name)}</h2><div class="rv-stamp big">BESIEGT</div></div>
          <p class="rv-quote">„${esc(r.say.win)}“</p>
          ${lines}
          ${n && !res.rev ? `<div class="rv-nextc"><small>Nächster Rivale · Platz ${n.place}</small><b>${n.boss ? 'OVERDOSE' : esc(n.name)}</b><span>${n.ruf ? `${fmt(n.ruf)} Ruf + ` : ''}${esc(condText(n))}</span></div>` : ''}
          ${!n && rw.first ? '<p class="rv-champ">Du hast alle 10 Rivalen besiegt. Du bist jetzt die Nummer 1.</p>' : ''}
          <div class="rv-btns"><button class="rv-btn big" data-a="ok">Weiter</button></div></div>`, (el) => {
        el.querySelector('[data-a="ok"]').addEventListener('click', () => { closeModal(); open(); });
        el.querySelectorAll('[data-n]').forEach((b, i) => setTimeout(() => countUp(b, 0, Number(b.dataset.n), 900), 700 + i * 220));
        setTimeout(() => {
          const s = el.querySelector('.rv-stamp');
          if (s) { s.classList.add('go'); h.sound.play('scrape', { gain: 0.5 }); const b = s.getBoundingClientRect(); if (!reduced()) burst(b.left + b.width / 2, b.top + b.height / 2, '#FF2438', boss ? 22 : 12); }
          const nc = el.querySelector('.rv-nextc'); if (nc) setTimeout(() => nc.classList.add('in'), 1300);
        }, 380);
        h.sound.play('coins', { gain: 0.6, delay: 0.8 });
      });
    } else {
      const close1 = res.margin != null && res.margin < RACE.closeLoss;
      modal(`<div class="rv-res loss"><p class="rv-k">${res.caught ? 'Angehalten – Rennen verloren' : res.crash ? 'Crash – Rennen verloren' : 'Rennen verloren'} · Platz ${r.place}</p>
          ${close1 ? `<p class="rv-close">Nur ${res.margin.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s!</p>` : ''}
          <div class="rv-cardbig">${img(r.car, r.boss && !isWon(save, r.id) ? 'sil' : '')}<h2>${esc(r.boss && !isWon(save, r.id) ? '???' : r.name)}</h2></div>
          <p class="rv-quote">„${esc(r.say.lose)}“</p>
          <div class="rv-btns col"><button class="rv-btn big" data-a="again">Nochmal</button><button class="rv-btn ghost" data-a="x">Zurück</button></div></div>`, (el) => {
        el.querySelector('[data-a="again"]').addEventListener('click', (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
          Promise.resolve(h.prepare ? h.prepare(r) : true).then(() => { if (!b.isConnected) return; closeModal(); h.startRace(r, res.rev); }); });
        el.querySelector('[data-a="x"]').addEventListener('click', () => { closeModal(); open(); });
      });
    }
  }
  return { open, close, result, get isOpen() { return !root.hidden; }, render, closeModal };
}
