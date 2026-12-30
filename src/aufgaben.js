// HIGHWAY OVERDOSE – Aufgaben, Tagesbelohnung (7 Tage) und Meldung am Tagesanfang (Vorlage HO-Aufgaben).
// Alle drei Abholwege nutzen claimDaily / claimMission aus missions.js und denselben Spielstand.
// Vor jeder Buchung wird das Datum erneut geprüft: hat der Tag gewechselt, wird zuerst die Anzeige aktualisiert.

import { refreshMissions, textOf, rewardOf, claimMission, dailyState, dailyReward, claimDaily, dayKey, restText } from './missions.js?v=20261230164407';

import { t, th, esc, zahl, dez, plus } from './i18n.js?v=20261230164407';

const PATHS = {
  check: 'm5 12 4 4L19 6', arr: 'm9 5 7 7-7 7', double: 'm4 6 6 6-6 6m9-12 6 6-6 6',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  lock: 'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v2',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.4',
  fire: 'M12 2c1 5-6 7-6 13a6.6 6.6 0 0 0 13.2 0c0-3-1.6-6.3-3.1-7.5 0 2.4-1.1 3.3-2.1 3.6C15.5 7.6 14.8 4 12 2Z M11 20c-2-2-.7-5 1-6 .1 2.2 3.7 2.8 2.3 6',
  gift: 'M2.5 8h19v4h-19zM4 12v9h16v-9M12 8v13M12 8C8 8 5 7.8 5 5a2.5 2.5 0 0 1 4.4-1.6C10.7 4.9 12 8 12 8s1.3-3.1 2.6-4.6A2.5 2.5 0 0 1 19 5c0 2.8-3 3-7 3Z',
  cal: 'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15l3 3 5-5',
};
const I = (k) => `<svg class="ai ${k}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[k]}"/></svg>`;
// Symbole aus den vorhandenen Atlanten (wie im Shop): 0 Münzstapel, 6 Münze, 7 Nitro
const art = (k) => `<i aria-hidden="true" class="sha${k >= 6 ? ' it' : ''}" style="--x:${(k % 3) * 50}%;--y:${k % 6 >= 3 ? 100 : 0}%"></i>`;
const left = (kind) => esc(restText(hoursLeft(kind)));
const nextIn = (h) => (h >= 1 ? th('tasks.daily.nextInHours', { count: h }) : th('tasks.daily.nextSoon'));
function hoursLeft(kind) {
  const now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (kind === 'week') end.setDate(end.getDate() + ((8 - end.getDay()) % 7));
  return Math.max(0, Math.floor((end - now) / 3600000));
}
const MOTIF = { meters: 0, near: 1, exits: 2 };

/**
 * ctx: { save, sound, refresh(), open(name, opt), reopen(name), grabScroll(), putScroll(list), setBack(fn), stage, canPopup() }
 */
export function createAufgaben(ctx) {
  const { save, sound } = ctx;
  let renderedDay = '';            // Tag, für den die Anzeige gebaut wurde
  let shownDay = '';               // Tag, an dem die Meldung wirklich zu sehen war (höchstens einmal je Tag)
  let aufScroll = null;            // Scrollstand der Aufgaben beim Wechsel in die 7-Tage-Übersicht
  let busy = false;
  let pop = null, popTimer = 0, popDay = '';

  const vib = () => { if (navigator.vibrate && save.settings.vibration) navigator.vibrate([20, 30, 20]); };
  const view = () => { const st = dailyState(save); return { st, day: st.next, r: dailyReward(st.next) }; };
  const first = (day) => day - ((day - 1) % 7);
  const time = (txt) => `<span class="aqtime">${I('clock')}${txt}</span>`;

  function pay(day, words = false) {
    const r = dailyReward(day);
    return `<span class="aqpay"><span class="aqamt" aria-label="${th('common.amount.coins', { count: r.coins })}">${art(6)}${plus(r.coins)}${words ? ` <small>${th('tasks.reward.coinsUnit', { count: r.coins })}</small>` : ''}</span>${r.nitro ? `<span class="aqamt nit" aria-label="${th('common.amount.nitro', { count: r.nitro })}">${art(7)}${plus(r.nitro)}${words ? ` <small>${th('common.currency.nitro')}</small>` : ''}</span>` : ''}</span>`;
  }
  const goldBtn = (attr, html) => `<button type="button" class="aqgold" ${attr}>${html}</button>`;

  // ---------- Aufgabenliste ----------
  function mission(kind, m, i) {
    const j = kind === 'weekly' ? 3 : (MOTIF[m.id] ?? 0);
    const isKm = m.id === 'meters';
    const prog = Math.min(m.prog, m.goal);
    const ratio = isKm ? th('tasks.progress.km', { done: () => dez(prog / 1000), goal: () => dez(m.goal / 1000) }) : th('tasks.progress.count', { done: Math.round(prog), goal: Math.round(m.goal) });
    const title = esc(textOf(kind, m)), coins = rewardOf(kind, m).coins;
    return `<li class="aqjob j${j}${m.done ? ' done' : ''}${m.claimed ? ' paid' : ''}"><div class="aqmotif"><i></i></div><div class="aqcontent"><div class="aqgoal">${title}</div>
      <div class="aqbar" role="progressbar" aria-label="${title}" aria-valuenow="${Math.round(prog)}" aria-valuemin="0" aria-valuemax="${m.goal}"><b style="width:${Math.min(100, (prog / m.goal) * 100)}%"></b></div>
      <div class="aqrow"><span class="aqratio">${m.claimed ? `${I('check')} ${th('tasks.claimed')}` : ratio}</span><span class="aqreward" aria-label="${th('common.amount.coins', { count: coins })}">${art(6)}${plus(coins)}</span></div></div>
      ${m.done && !m.claimed ? goldBtn(`data-mission="${kind}:${i}"`, th('tasks.claim')) : ''}</li>`;
  }
  function summary() {
    const { st, day } = view();
    return `<div class="aqpromo${st.claimed ? ' received' : ''}"><div class="aqshine"></div><div class="aqeyebrow">${I('gift')}${th('tasks.daily.title')}</div>
      <div class="aqtoday">${th('tasks.day', { n: day })}${st.claimed ? ` <span>${I('check')} ${th('tasks.claimed')}</span>` : ''}</div>${pay(day)}
      <div class="aqactions">${st.claimed ? `<span class="aqtomorrow">${I('clock')} ${th('tasks.daily.tomorrowContinues')}</span>` : goldBtn('data-claim', th('tasks.claim'))}<button type="button" class="aqall" data-week>${I('cal')}${th('tasks.daily.overview')} ${I('arr')}</button></div></div>`;
  }
  function tasksBody() {
    refreshMissions(save);
    renderedDay = dayKey();
    const m = save.missions;
    return `<div class="aq"><div class="aqpane"><div class="aqquests">${summary()}
      <div class="aqsec"><h3>${th('tasks.today')}</h3>${time(left('day'))}</div><ol>${m.daily.map((x, i) => mission('daily', x, i)).join('')}</ol>
      <div class="aqsec"><h3>${th('tasks.thisWeek')}</h3>${time(left('week'))}</div><ol>${m.weekly.map((x, i) => mission('weekly', x, i)).join('')}</ol>
      <p class="aqrules">${I('info')}${th('tasks.rules')}</p></div></div><div class="aqtoast" role="status" hidden></div></div>`;
  }

  // ---------- 7-Tage-Übersicht ----------
  function tile(d, i, st) {
    const done = d <= st.streak, today = d === st.next && !done, r = dailyReward(d);
    const cap = `<div class="aqcap"><b>${th('tasks.day', { n: d })}</b>${done ? `<i aria-label="${th('tasks.claimed')}">${I('check')}</i>` : today ? `<strong>${th('tasks.tile.today')}</strong>` : I('lock')}</div>`;
    if (i === 6) return `<li class="aqtile final${done ? ' paid' : today ? ' active' : ''}"${today ? ' aria-current="date"' : ''}>${cap}<div class="aqfinalpay">${pay(d, true)}</div></li>`;
    return `<li class="aqtile${done ? ' paid' : today ? ' active' : ''}"${today ? ' aria-current="date"' : ''}>${cap}<div class="aqprize">${art(i < 2 ? 6 : 0)}${r.nitro ? art(7) : ''}</div><div class="aqvalue">${zahl(r.coins)}${r.nitro ? `<span> ${th('tasks.reward.andNitro', { count: r.nitro })}</span>` : ''}</div></li>`;
  }
  function calendarBody() {
    renderedDay = dayKey();
    const { st, day, r } = view(), f = first(day);
    let tiles = '';
    for (let i = 0; i < 7; i++) tiles += tile(f + i, i, st);
    return `<div class="aq"><div class="aqpane"><div class="aqdaily"><div class="aqintro"><span class="aqeyebrow">${I('fire')}${th('tasks.streak.title')}</span><div class="aqtoday">${th('tasks.streak.days', { count: st.streak })}</div><p>${r.bonus ? th('tasks.streak.boostActive', { percent: r.bonus }) : th('tasks.streak.keep')}</p></div>
      <div class="aqsec"><h3>${th('tasks.daily.range', { from: f, to: f + 6 })}</h3>${time(st.claimed ? nextIn(hoursLeft('day')) : left('day'))}</div><ol class="aqtiles">${tiles}</ol>${peakHTML(day)}
      <div class="aqfoot">${st.claimed ? `<div class="aqgot">${I('check')}${th('tasks.daily.claimedToday')}</div><div class="aqnext">${th('tasks.daily.tomorrow')} ${pay(day + 1)}</div>`
        : `${goldBtn('data-claim', `${th('tasks.daily.claimDay', { n: day })} ${I('double')}`)}<p>${th('tasks.streak.missWarning')}</p>`}</div></div></div><div class="aqtoast" role="status" hidden></div></div>`;
  }

  // ---------- Buchung (gemeinsam) ----------
  /** Tagesbelohnung buchen. Gibt die Belohnung zurück oder null (schon abgeholt, Tageswechsel → neu anzeigen). */
  function bookDaily() {
    if (busy) return null;
    if (dayKey() !== renderedDay) return 'stale';
    busy = true;
    try {
      const r = claimDaily(save);          // prüft Datum und Berechtigung selbst noch einmal
      if (!r) return null;
      sound.play('coins'); vib(); ctx.refresh();
      return r;
    } finally { busy = false; }
  }
  function toast(root, html) {
    const n = root.querySelector('.aqtoast');
    if (!n) return;
    n.innerHTML = html; n.hidden = false;
    clearTimeout(n._t); n._t = setTimeout(() => { n.hidden = true; }, 2100);
  }
  const gotText = (r) => `${I('check')} ${r.nitro ? th('tasks.toast.coinsNitro', { coins: r.coins, nitro: r.nitro }) : th('tasks.toast.coins', { count: r.coins })}`;

  function bindCommon(body, name) {
    const root = body.querySelector('.aq');
    body.querySelectorAll('[data-claim]').forEach((b) => b.addEventListener('click', () => {
      const r = bookDaily();
      ctx.reopen(name);
      const nr = ctx.body().querySelector('.aq');
      if (r === 'stale') toast(nr, th('tasks.toast.newDay'));
      else if (r) toast(nr, gotText(r));
    }));
    return root;
  }
  function tasksBind(body) {
    bindCommon(body, 'aufgaben');
    body.querySelectorAll('[data-mission]').forEach((b) => b.addEventListener('click', () => {
      if (busy) return;
      const [kind, i] = b.dataset.mission.split(':');
      if (dayKey() !== renderedDay) { ctx.reopen('aufgaben'); toast(ctx.body().querySelector('.aq'), th('tasks.toast.newDay')); return; }
      busy = true;
      let r = null;
      try { r = claimMission(save, kind, Number(i)); } finally { busy = false; }
      if (!r) return;
      sound.play('coins'); vib(); ctx.refresh();
      ctx.reopen('aufgaben');
      toast(ctx.body().querySelector('.aq'), `${I('check')} ${th('tasks.toast.coins', { count: r.coins })}`);
    }));
    const wk = body.querySelector('[data-week]');
    if (wk) wk.addEventListener('click', () => { sound.play('tap', { gain: 0.35 }); aufScroll = ctx.grabScroll(); ctx.open('tagesbelohnung'); });
  }
  function calendarBind(body) {
    bindCommon(body, 'tagesbelohnung');
    ctx.setBack(t('tasks.daily.backToTasks'), () => {
      sound.play('tap', { gain: 0.35 });
      const sc = aufScroll; aufScroll = null;
      ctx.open('aufgaben', { back: true });
      if (sc) { ctx.putScroll(sc); requestAnimationFrame(() => ctx.putScroll(sc)); }
    });
  }

  /** nächster Tag der Serie, der mehr bringt als die Tage davor: Nitro dazu oder ein höherer Serienbonus */
  function peak(day) {
    const jetzt = dailyReward(day);
    for (let d = day + 1; d <= day + 7; d++) { const r = dailyReward(d); if (r.nitro || r.bonus > jetzt.bonus) return { d, r }; }
    return null;
  }
  function peakHTML(day) {
    const h = peak(day);
    if (!h) return '';
    const lohn = () => (h.r.nitro ? t('tasks.peak.coinsNitro', { coins: h.r.coins, nitro: h.r.nitro }) : t('common.amount.coins', { count: h.r.coins }));
    return `<div class="aqpeak"><small>${th('tasks.peak.title')}</small><b>${th('tasks.day', { n: h.d })}</b><span>${h.r.bonus > dailyReward(day).bonus ? th('tasks.peak.withBonus', { reward: lohn, bonus: () => t('tasks.streak.bonus', { percent: h.r.bonus }) }) : esc(lohn())}</span></div>`;
  }

  // ---------- Meldung am Tagesanfang ----------
  function popHTML(got) {
    const { st, day } = view(), r = dailyReward(day), f = first(day);
    const streak = got ? st.streak - 1 : st.streak;           // gesicherte Serie vor dem heutigen Abholen
    let steps = '';
    for (let d = f; d < f + 7; d++) {
      const prev = d <= streak, now = d === day;
      steps += `<li class="${prev ? 'prev' : now ? 'now' : ''}" aria-label="${prev ? th('tasks.step.claimed', { n: d }) : now ? th('tasks.step.today', { n: d }) : th('tasks.day', { n: d })}"><span>${prev ? I('check') : d}</span></li>`;
    }
    const head = r.bonus ? th('tasks.streak.bonus', { percent: r.bonus }) : streak === 0 ? th('tasks.streak.start') : th('tasks.streak.daysInRow', { count: streak });
    return `<div class="dpop" role="dialog" aria-modal="true" aria-labelledby="dp-title" tabindex="-1"><div class="dpbody">
      <div class="dpkicker"><i></i>${I(got ? 'check' : 'gift')}${got ? th('tasks.claimed') : th('tasks.daily.title')}<i></i></div>
      <h2 id="dp-title">${got ? th('tasks.popup.secured') : th('tasks.popup.day', { n: day })}<em>.</em></h2>
      <div class="dpcase"><div class="aqshine"></div></div>${pay(day, true)}
      <div class="dpseq"><div class="dprow"><b>${I('fire')}${head}</b><small>${th('tasks.popup.dayOfSeven', { n: ((day - 1) % 7) + 1 })}</small></div><ol class="dpsteps">${steps}</ol></div>${peakHTML(day)}
      <p>${got ? th('tasks.popup.balanceUpdated') : th('tasks.popup.claimUntilMidnight')}</p></div>
      <div class="dpactions">${got ? `<div class="aqgot">${I('check')}${th('tasks.popup.received')}</div>` : `${goldBtn('data-claim', `${th('tasks.popup.claimNow')} ${I('double')}`)}<button type="button" class="dplater" data-later>${th('common.later')}</button>`}</div></div>`;
  }
  function ensurePop() {
    if (pop) return pop;
    pop = document.createElement('div');
    pop.id = 'dailypop'; pop.hidden = true; pop.setAttribute('data-ui', '');
    ctx.stage.appendChild(pop);
    pop.addEventListener('click', (e) => {
      if (e.target === pop) return later();
      if (e.target.closest('[data-later]')) return later();
      if (e.target.closest('[data-claim]')) return claimPop();
    });
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); later(); return; }
      if (e.key === 'Tab') {
        const a = pop.querySelector('[data-claim]'), b = pop.querySelector('[data-later]');
        if (!a || !b) { e.preventDefault(); return; }
        e.preventDefault();
        (document.activeElement === a ? b : document.activeElement === b ? a : e.shiftKey ? b : a).focus();
      }
    });
    return pop;
  }
  function renderPop(got) {
    ensurePop().innerHTML = popHTML(got);
    pop.querySelector('.dpop').focus({ preventScroll: true });
  }
  const popOpen = () => !!pop && !pop.hidden;
  function closePop() { if (!pop) return; clearTimeout(popTimer); pop.hidden = true; pop.innerHTML = ''; ctx.refresh(); }
  /** „Später“, Zurück, Tippen daneben: nur schließen – keine Buchung, Serie und Aufgaben bleiben unverändert */
  function later() { if (!popOpen() || pop.dataset.got) return; sound.play('tap', { gain: 0.35 }); closePop(); }
  function claimPop() {
    if (!popOpen() || pop.dataset.got) return;
    if (dayKey() !== popDay) { popDay = dayKey(); renderedDay = popDay; if (dailyState(save).claimed) { closePop(); return; } renderPop(false); return; }   // Tageswechsel: erst neu anzeigen
    renderedDay = popDay;
    const r = bookDaily();
    if (!r || r === 'stale') { closePop(); return; }
    pop.dataset.got = '1';
    renderPop(true);
    popTimer = setTimeout(() => { delete pop.dataset.got; closePop(); }, 900);
  }
  /** Meldung zeigen, wenn die Tagesbelohnung offen ist und nichts anderes im Weg ist */
  function showDaily() {
    if (dailyState(save).claimed || popOpen() || !ctx.canPopup()) return false;
    popDay = shownDay = dayKey();          // erst merken, wenn sie wirklich erscheint: ist gerade etwas im Weg, kommt sie später
    renderedDay = popDay;
    ensurePop().hidden = false;
    delete pop.dataset.got;
    renderPop(false);
    return true;
  }
  /** nach Tageswechsel (App kam zurück, Menü wieder frei): Meldung einmal für den neuen Tag */
  function maybeDaily() { return dayKey() !== shownDay && showDaily(); }

  return {
    // title als Getter: nach einem Sprachwechsel neu lesen, nicht mit { ...tasks } einfrieren
    tasks: { get title() { return t('tasks.title'); }, body: tasksBody, bind: tasksBind },
    calendar: { get title() { return t('tasks.daily.title'); }, body: calendarBody, bind: calendarBind },
    showDaily, maybeDaily, get popOpen() { return popOpen(); }, get dotLabel() { return t('tasks.dotLabel'); },
  };
}
