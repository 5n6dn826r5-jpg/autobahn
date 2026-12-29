// HIGHWAY OVERDOSE – Rivalen-Seite (Steckbriefe), Vorstellung des Leihwagens, Sieg-/Niederlage-Karte.
import { RIVALS, RACE, rivalById, raceMeters } from './rivals-config.js?v=20261229204403';
import { rvOf, statusOf, fmtTask, taskText, nextRival, isWon } from './rivals.js?v=20261229204403';
import { CARS } from './garage.js?v=20261229204403';
import { countUp, burst, reduced } from './passfx.js?v=20261229204403';
import { walletHTML, paintWallets } from './wallet.js?v=20261229204403';
import { t, th, zahl, dez, roh } from './i18n.js?v=20261229204403';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const carOf = (k) => CARS.find((c) => c.key === k) || CARS[0];
const strecke = (r) => t('common.unit.km', { n: () => dez(raceMeters(r) / 1000, 0, 1) });
/** Belohnung als Listenzeile, Zahl fett: „2.000 Münzen“ */
const fertig = (key, n) => `<li>${th(key, { count: n, n: () => roh(`<b>${zahl(n)}</b>`) })}</li>`;
/** dieselbe Zeile, die Zahl zählt ab 0 hoch (data-n). fertig() merkt den Endstand vor, damit ein späterer Sprachwechsel die Zeile findet */
const zaehlend = (key, n) => { if (!n) return ''; fertig(key, n); return `<li>${th(key, { count: n, n: roh(`<b data-n="${n}">0</b>`) })}</li>`; };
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
    return `<div class="rv-ruf"><div class="rv-rk"><span>${th('rivals.ruf.yours')}</span><b>${zahl(have)}</b>${n && need > have ? `<small>${th('rivals.ruf.nextStep', { n: need })}</small>` : ''}</div>
      <div class="rv-meter"><i style="transform:scaleX(${k.toFixed(3)})"></i></div></div>`;
  }
  function reward(r) {
    const rw = r.reward;
    return `<ul class="rv-rw">${fertig('rivals.amount.coins', rw.coins)}${fertig('rivals.amount.passXp', rw.xp)}${fertig('rivals.amount.ruf', rw.ruf)}<li>${th('rivals.card.rewardTitle', { title: () => r.title })}</li><li>${th('rivals.card.rewardPaint')}</li>${r.boss ? '<li>Ragnar OVERDOSE Edition</li>' : ''}</ul>`;
  }
  function card(r) {
    const st = statusOf(save, r);
    const plc = `<span class="rv-plc">${th('rivals.place', { place: r.place })}</span>`;
    const cars = [r.car, r.car2].filter(Boolean);
    if (st === 'won') {
      const wk = rvOf(save).rev[r.id];
      return `<article class="rv-card won">${plc}<div class="rv-pics">${cars.map((k) => img(k)).join('')}</div>
        <h3>${esc(r.name)}</h3><p class="rv-quote">${th('rivals.quote', { text: () => r.say.win })}</p>
        <div class="rv-stamp">${th('rivals.stamp.defeated')}</div>
        <button class="rv-btn ghost" data-rev="${r.id}">${th(wk ? 'rivals.card.rematch' : 'rivals.card.rematchReward')}</button></article>`;
    }
    if (st === 'ready') {
      const boss = r.boss;
      return `<article class="rv-card ready${boss ? ' boss' : ''}">${plc}<div class="rv-pics">${cars.map((k) => img(k, boss ? 'sil' : '')).join('')}</div>
        <h3>${esc(boss ? '???' : r.name)}</h3><p class="rv-sp">${esc(r.special)}</p>
        <dl class="rv-facts"><div><dt>${th('rivals.loaner')}</dt><dd>${esc(carOf(r.loaner).name)}</dd></div><div><dt>${th('rivals.card.distance')}</dt><dd>${esc(strecke(r))}</dd></div></dl>
        ${reward(r)}
        <button class="rv-btn big" data-go="${r.id}">${th('rivals.card.challenge')}</button></article>`;
    }
    if (st === 'next') {
      const s = rvOf(save), k = r.ruf ? Math.min(1, s.ruf / r.ruf) : 1;
      const tk = Math.min(1, (s.task.id === r.id ? s.task.n : 0) / r.task.goal);
      return `<article class="rv-card next${r.boss ? ' boss' : ''}">${plc}<div class="rv-pics">${cars.map((k2) => img(k2, 'sil')).join('')}</div>
        <h3>${esc(r.boss ? 'OVERDOSE' : r.name)}</h3><p class="rv-lock">${th('rivals.card.lockedBoth')}</p>
        <div class="rv-cond"><span>${th('rivals.card.rufProgress', { n: Math.round(Math.min(s.ruf, r.ruf)), goal: r.ruf })}</span><div class="rv-meter sm"><i style="transform:scaleX(${k.toFixed(3)})"></i></div></div>
        <div class="rv-cond"><span>${esc(fmtTask(save, r))}</span><div class="rv-meter sm"><i style="transform:scaleX(${tk.toFixed(3)})"></i></div></div>
        ${k >= 1 && tk >= 1 ? `<p class="rv-hint">${th('rivals.card.appearsNext')}</p>` : ''}</article>`;
    }
    return `<article class="rv-card hidden${r.boss ? ' boss' : ''}">${plc}<div class="rv-pics">${r.boss ? img(r.car, 'sil') : '<span class="rv-q">?</span>'}</div><h3>???</h3></article>`;
  }
  function render() {
    root.innerHTML = `<div class="rv-page"><div class="rv-top"><header class="rv-head"><h2>${th('rivals.page.title')}</h2><button class="rv-x" aria-label="${th('common.close')}"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>
      <div class="rv-wal">${walletHTML()}</div></div>
      ${rufBar()}
      <p class="rv-intro">${th('rivals.page.intro')}</p>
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
    modal(`<p class="rv-k">${th(rev ? 'rivals.head.rematch' : 'rivals.head.challenge', { place: r.place })}</p><h2>${esc(boss ? '???' : r.name)}</h2>
      <div class="rv-vs"><div>${img(r.car, boss ? 'sil' : '')}<small>${esc(boss ? '???' : carOf(r.car).name)}${r.car2 ? ` + ${esc(carOf(r.car2).name)}` : ''}</small></div><b>${th('rivals.intro.versus')}</b><div>${img(r.loaner)}<small>${th('rivals.loaner')}</small></div></div>
      <p class="rv-loan">${th('rivals.intro.loaner', { car: () => c.name, specs: () => t('rivals.intro.specs', { ps: Math.round(c.ps), time: () => dez(c.t100, 0, 2), speed: Math.round(c.vmax) }) })}</p>
      <p class="rv-sp">${esc(r.special)}</p>
      <p class="rv-dist">${th(rev ? 'rivals.intro.distanceRematch' : 'rivals.intro.distance', { distance: () => strecke(r) })}</p>
      <div class="rv-btns"><button class="rv-btn big" data-a="go">${th('rivals.intro.go')}</button><button class="rv-btn ghost" data-a="x">${th('common.back')}</button></div>`, (el) => {
      const go = el.querySelector('[data-a="go"]');
      go.addEventListener('click', () => {
        if (go.disabled) return;
        go.disabled = true; go.textContent = t('rivals.intro.loading');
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
      const lacke = () => rw.paints.map((p) => t('rivals.result.paint', { paint: () => p.name, car: () => carOf(p.car).name })).join(' · ');
      const lines = rw.already ? `<p class="rv-note">${th('rivals.result.rematchAlready')}</p>` : `
        <ul class="rv-got">${zaehlend('rivals.amount.coins', rw.coins)}${zaehlend('rivals.amount.passXp', rw.xp)}${zaehlend('rivals.amount.ruf', rw.ruf)}</ul>
        ${rw.first ? `<p class="rv-troph">${th(rw.car ? 'rivals.result.unlockedWithCar' : 'rivals.result.unlocked', { title: () => r.title, paints: lacke, sticker: () => r.name, special: 'Ragnar OVERDOSE Edition' })}</p>` : ''}`;
      modal(`<div class="rv-res win${boss ? ' boss' : ''}">
          <p class="rv-k">${th(res.rev ? 'rivals.head.rematch' : 'rivals.head.won', { place: r.place })}</p>
          <div class="rv-cardbig">${img(r.car, boss && rw.first ? 'reveal' : '')}<h2>${esc(r.name)}</h2><div class="rv-stamp big">${th('rivals.stamp.defeated')}</div></div>
          <p class="rv-quote">${th('rivals.quote', { text: () => r.say.win })}</p>
          ${lines}
          ${n && !res.rev ? `<div class="rv-nextc"><small>${th('rivals.result.nextRival', { place: n.place })}</small><b>${n.boss ? 'OVERDOSE' : esc(n.name)}</b><span>${n.ruf ? th('rivals.result.nextCondition', { ruf: n.ruf, task: () => taskText(n) }) : esc(taskText(n))}</span></div>` : ''}
          ${!n && rw.first ? `<p class="rv-champ">${th('rivals.result.champion')}</p>` : ''}
          <div class="rv-btns"><button class="rv-btn big" data-a="ok">${th('common.next')}</button></div></div>`, (el) => {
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
      modal(`<div class="rv-res loss"><p class="rv-k">${th(res.caught ? 'rivals.head.lostCaught' : res.crash ? 'rivals.head.lostCrash' : 'rivals.head.lost', { place: r.place })}</p>
          ${close1 ? `<p class="rv-close">${th('rivals.result.close', { n: () => dez(res.margin, 1) })}</p>` : ''}
          <div class="rv-cardbig">${img(r.car, r.boss && !isWon(save, r.id) ? 'sil' : '')}<h2>${esc(r.boss && !isWon(save, r.id) ? '???' : r.name)}</h2></div>
          <p class="rv-quote">${th('rivals.quote', { text: () => r.say.lose })}</p>
          <div class="rv-btns col"><button class="rv-btn big" data-a="again">${th('rivals.result.again')}</button><button class="rv-btn ghost" data-a="x">${th('common.back')}</button></div></div>`, (el) => {
        el.querySelector('[data-a="again"]').addEventListener('click', (e) => { const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
          Promise.resolve(h.prepare ? h.prepare(r) : true).then(() => { if (!b.isConnected) return; closeModal(); h.startRace(r, res.rev); }); });
        el.querySelector('[data-a="x"]').addEventListener('click', () => { closeModal(); open(); });
      });
    }
  }
  return { open, close, result, get isOpen() { return !root.hidden; }, render, closeModal };
}
