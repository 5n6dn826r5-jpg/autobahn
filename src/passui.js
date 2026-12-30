// HIGHWAY OVERDOSE – Battle Pass „Midnight Run“ (Vorlage HO-Battle-Pass): Belohnungen, Missionen, Boosts, Titel.
// Nur Darstellung und Bedienung. Regeln, Zahlen und Buchungen bleiben in pass.js / pass-config.js; Käufe laufen über den vorhandenen Shop.
import { t, th, zahl, dez, plus } from './i18n.js?v=20261230014131';
import { titelText, extraText, verbinde } from './pass-config.js?v=20261230014131';
import { find as kosmetik } from './cosmetics.js?v=20261230014131';

const P_ICON = {
  x: 'M5 5l14 14M19 5 5 19', check: 'm5 12 4 4L19 6', arr: 'm9 5 7 7-7 7', back: 'm15 5-7 7 7 7', down: 'm5 9 7 7 7-7',
  star: 'm12 2 3.2 6.6 7.3 1-5.3 5.2 1.3 7.1L12 18.5 5.5 22l1.3-7.2-5.3-5.2 7.3-1.1Z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2',
  lock: 'M6 10h12a1 1 0 0 1 1 1v9H5v-9a1 1 0 0 1 1-1ZM8 10V7a4 4 0 1 1 8 0v3m-4 4v2',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 11v5m0-9v.4', swap: 'M4 8h16l-4-4M20 16H4l4 4',
  road: 'M7 3 2 21M17 3l5 18M12 3v3m0 4v3m0 4v4', ghost: 'M4 21V10a8 8 0 1 1 16 0v11l-4-3-4 3-4-3zM9 10v2m6-2v2',
  horn: 'M3 9h6l8-5v16l-8-5H3zM9 9v6m12-6q2 3 0 6', badge: 'M18 9a6 6 0 1 1-12 0 6 6 0 0 1 12 0M8 14l-2 8 6-3 6 3-2-8',
  bolt: 'm14 2-11 12h8l-1 8 11-13h-8z', flag: 'M5 22V3m0 1c5-5 9 4 16-1v11c-7 5-11-4-16 1',
  cup: 'M6 3h12v5a6 6 0 0 1-12 0zM6 5H2v1c0 3 2 5 5 5M18 5h4v1c0 3-2 5-5 5M12 14v4m-5 3h10m-8 0 1-3h4l1 3',
  tasks: 'M6 3H4v18h16V3h-2M9 2h6v4H9zM8 11l1 1 2-2m3 1h2m-8 5 1 1 2-2m3 1h2',
  gauge: 'M4 18a8 8 0 1 1 16 0M12 18l4-6M7 15h1m8 0h1M12 9v1', cal: 'M4 6h16v14H4zM4 10h16M8 3v5m8-5v5',
  tunnel: 'M3 21V12a9 9 0 0 1 18 0v9M8 21v-7a4 4 0 0 1 8 0v7', cone: 'M9 4h6l4 15H5zM7 13h10M6 19h12',
  cloud: 'M7 18h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 1 9M9 21l1-2m4 2 1-2', truck: 'M2 7h12v9H2zM14 10h4l3 3v3h-7M6 19a2 2 0 1 0 0-.1M17 19a2 2 0 1 0 0-.1',
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 17a3.5 3.5 0 1 0 0-.1',
  duel: 'M4 4l7 7m-7 0 3-3M20 4l-7 7m7 0-3-3M8 15l-4 5m12-5 4 5', ambulance: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 9.5v4m-2-2h4',
  exit: 'M5 3h14v8H5zM12 11v10M9 7h6l-2-2m2 2-2 2', mult: 'M6 6l12 12M18 6 6 18M4 12h2m12 0h2',
};
const I = (k, cls = '') => `<svg class="bpi ${k} ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P_ICON[k]}"/></svg>`;
// Atlas-Felder: 0–5 assets/pass/rewards.webp (Münzstapel, Lackdose, Bonus-Kiste / Polizeilicht, Titelmedaille, Start-Multiplikator),
// 6–11 assets/streckenboni.png (Münze, Nitro, XP / Magnet, Diamant, Herz)
const art = (k, cls = '') => `<i aria-hidden="true" class="bpa${k >= 6 ? ' it' : ''} ${cls}" style="--x:${(k % 3) * 50}%;--y:${k % 6 >= 3 ? 100 : 0}%"></i>`;
const BOOST_ART = { cr: 6, xp: 8, puffer: 3, start: 5, chance: 11 };
// eigenes Symbol je Messgröße einer Mission
const M_ICON = { km: 'road', runKm: 'flag', knapp: 'swap', haarscharf: 'bolt', abgehaengt: 3, mult: 'mult', nitro: 7, exits: 'exit', events: 'star', rtw: 'ambulance',
  tunnel: 'tunnel', topKmh: 'gauge', score: 'cup', windschatten: 'wind', draengler: 'duel', ghostKm: 'ghost', duels: 'duel', duelWins: 'duel', rechts: 'arr', baustelle: 'cone',
  blitzer: 'camera', coins: 6, days: 'cal', dailies: 'tasks', unwetter: 'cloud', schwer: 'truck', runs: 'flag' };
const pad = (n) => String(n).padStart(2, '0');

export function createPassUI(c) {
  const { save, P, PASS, REWARDS, TITLES, BOOSTS, SEASON_ART, esc, sound } = c;
  let tab = 0, week = false, focus = null, fresh = true, still = false, busy = false;
  const tabScroll = [0, 0, 0, 0];
  let root = null, tickT = null, toastT = null, lastFocus = null, lastWide = 0;
  let curDetail = [1, 0];                 // zuletzt geöffnete Detailkarte (für „Nochmal anhören“)
  const TABS = [() => th('pass.tab.rewards'), () => th('pass.tab.missions'), () => th('pass.tab.boosts'), () => th('pass.tab.titles')];

  // ------------------------------------------------------------ Daten
  const st = () => P.passOf(save);
  const lvOf = () => P.levelOf(st().xp);
  const prem = () => P.isPremium(save);
  const reward = (i, t) => REWARDS[i - 1][t];
  const claimed = (i, t) => st().claimed[t ? 'p' : 'f'].includes(i);
  const state = (i, t) => (claimed(i, t) ? 'ok' : i > lvOf().lvl || (t && !prem()) ? 'lock' : 'take');
  const isMax = () => lvOf().lvl >= PASS.tiers;
  const bonusProgress = () => { const over = Math.max(0, st().xp - P.totalXp()); return over % PASS.bonusEvery; };
  const unclaimed = () => P.claimable(save) > 0;
  const firstOpen = () => {
    const lv = lvOf().lvl;
    for (let i = 1; i <= lv; i++) if (state(i, 0) === 'take' || state(i, 1) === 'take') return i;
    return Math.min(PASS.tiers, lv + 1);
  };
  const seasonNo = () => { const n = String(P.seasonInfo().id).replace(/\D/g, ''); return pad(n || 1); };
  const left = (ms) => {
    ms = Math.max(0, ms);
    const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    return d ? t('pass.time.daysHours', { d, h }) : h ? t('pass.time.hoursMinutes', { h, m }) : t('pass.time.minutes', { m });
  };
  const seasonLeft = () => left(P.seasonInfo().end - Date.now());
  const nochSaison = () => t('pass.season.remaining', { time: () => seasonLeft() });
  const spur = (p) => (p ? t('pass.track.premium') : t('pass.track.free'));
  const stufe = (n) => th('pass.level.n', { n });
  /** „Stufe 12 · Premium“ */
  const platz = (i, p) => th('pass.tile.place', { n: i, track: () => spur(p) });
  const fahrten = (n) => t('pass.boost.runs', { count: n });
  const muenzenPlus = (n) => t('pass.reward.plusCoins', { count: n });
  const timer = (txt, key) => `<span class="bpt"${key ? ` data-cd="${key}"` : ''}>${I('clock')}<span>${esc(txt)}</span></span>`;
  // absolute Adresse: relative url() in CSS-Variablen würden sonst relativ zur Stylesheet-Datei aufgelöst
  const seasonArt = () => new URL((SEASON_ART && (SEASON_ART[P.seasonInfo().id] || SEASON_ART.default)) || 'assets/pass/midnight.webp', document.baseURI).href;
  const seasonName = () => { const w = String(PASS.name || 'Midnight Run').toUpperCase().split(' '); return `${esc(w[0])}<br><em>${esc(w.slice(1).join(' ') || '')}</em>`; };
  const topCar = () => {
    const r = reward(PASS.tiers, 1), list = r.t === 'multi' ? r.list : [r];
    const car = list.find((x) => x.t === 'car');
    return car ? c.vehicleInfo(car.k).name : c.labelOfR(r);
  };

  /** Darstellung einer Belohnung: kurzer Text, Zusatz, Bild, voller Name (alles reiner Text, in HTML mit esc) */
  function item(r) {
    const x = r.t === 'multi' ? r.list[0] : r, y = r.t === 'multi' ? r.list[1] : null;
    let text = '', sub = '', viz = '', name = '';
    if (x.t === 'cr') { text = t('common.amount.coins', { count: x.n }); viz = art(0); }
    else if (x.t === 'car') { const vi = c.vehicleInfo(x.k); text = vi.model || vi.name; name = vi.name; viz = `<img alt="" src="${c.carImg(x.k)}" loading="lazy" decoding="async">`; }
    else if (x.t === 'boost') { const b = BOOSTS[x.k]; text = b.name; sub = fahrten(b.runs); viz = art(BOOST_ART[x.k] ?? 8) + (x.k === 'cr' || x.k === 'xp' ? '<i class="bpx2">×2</i>' : ''); name = t('pass.boost.nameInfo', { name: () => b.name, info: () => b.desc }); }
    else if (x.t === 'title') { text = titelText(x.k); name = t('pass.named.title', { name: () => titelText(x.k) }); viz = art(4); }
    else if (x.t === 'banner' || x.t === 'frame') { text = x.t === 'banner' ? t('pass.kind.banner') : t('pass.kind.frame'); sub = (kosmetik(x.t, x.k) || {}).name || x.k; name = c.labelOfR(x); viz = `<span class="bpold">${c.rewardArt(x, c.artOpts)}</span>`; }
    else {
      const e = extraText(x.k); text = e.art || e.name; sub = e.art ? e.name : ''; name = e.voll;
      viz = (x.k || '').startsWith('paint_') ? art(1) : `<span class="bpold">${c.rewardArt(x, c.artOpts)}</span>`;
    }
    if (!name) name = text;
    if (y) {
      sub = y.t === 'cr' ? muenzenPlus(y.n) : y.t === 'car' ? c.vehicleInfo(y.k).name : y.name || c.labelOfR(y);
      name = verbinde('pass.reward.both', [x, y], (z) => (z === x ? item(x).name : z.t === 'cr' ? t('common.amount.coins', { count: z.n }) : z.t === 'car' ? c.vehicleInfo(z.k).name : z.name || c.labelOfR(z)));
    }
    return { text, sub, viz, name, bonus: !!y };
  }

  // ------------------------------------------------------------ Bausteine
  const meter = (v, cls = '') => `<div class="bpline ${cls}" role="progressbar" aria-label="${th('pass.progress.label')}" aria-valuenow="${Math.round(100 * v)}" aria-valuemin="0" aria-valuemax="100"><i style="--w:${(100 * Math.max(0, Math.min(1, v))).toFixed(1)}%"></i></div>`;
  const btn = (a, t, cls = '', dis = false) => `<button type="button" class="bpbtn ${cls}" data-a="${a}"${dis ? ' disabled' : ''}>${t}</button>`;
  const smallBanner = (title, sub) => `<div class="bpsmall" style="--art:url('${seasonArt()}')"><span class="bpeye">${esc(String(PASS.name || 'Midnight Run'))}</span><h2 class="bptitle">${title}<em>.</em></h2>${sub}</div>`;

  /** Zustand einer Belohnung in Worten (Vorleseprogramm) */
  const zustand = (i, p) => ({ ok: () => t('pass.state.claimed'), take: () => t('pass.state.claim'), lock: () => (p && !prem() && i <= lvOf().lvl ? t('pass.state.premiumNeeded') : t('pass.state.locked')) }[state(i, p)]());
  function tile(i, t) {
    const r = item(reward(i, t)), s = state(i, t);
    return `<button type="button" class="bptile ${t ? 'p ' : ''}${s}${i === PASS.tiers ? ' final' : ''}" data-a="detail:${i}:${t}" aria-label="${th('pass.tile.label', { n: i, track: () => spur(t), reward: () => item(reward(i, t)).name, state: () => zustand(i, t) })}">
      <span class="bptag">${t ? I('star') : ''}${esc(spur(t))}</span><span class="bpst ${s}">${s === 'take' ? '' : I(s === 'ok' ? 'check' : 'lock')}</span>
      <span class="bpviz">${r.viz}</span>
      <span class="bptxt">${s === 'take' ? `<span class="bpget">${th('pass.claim.action')}</span>` : `<b>${esc(r.text)}</b>${r.sub ? `<small class="${r.bonus ? 'bonus' : ''}">${esc(r.sub)}</small>` : ''}`}</span></button>`;
  }
  /** was die nächste Stufe bringt (mit Premium beide Reihen) */
  const nextGain = (i) => verbinde('pass.reward.both', [0, 1].filter((p) => !p || prem()).map((p) => item(reward(i, p))), (q) => (q.sub && !q.bonus ? t('pass.reward.detail', { item: q.text, detail: q.sub }) : q.text));
  const takeList = () => REWARDS.flatMap((_, j) => [0, 1].map((t) => [j + 1, t])).filter(([i, t]) => state(i, t) === 'take');
  function progress() {
    const lv = lvOf(), max = isMax(), bp = bonusProgress(), open = P.bonusOpen(save);
    const into = max ? bp : lv.into, need = max ? PASS.bonusEvery : lv.need;
    return `<div class="bpprog"><div class="bplvl">${lv.lvl}<small>${th('pass.level.caps')}</small></div>
      <div class="bpfill"><div class="bprow"><strong>${max ? th('pass.bonus.title') : stufe(lv.lvl + 1)}</strong><span class="bpxp">${th('pass.xp.progress', { xp: Math.round(into), goal: need })}</span></div>
      ${meter(into / need, still ? 'still' : '')}
      <p>${max ? (open ? th('pass.bonus.rateReady', { xp: PASS.bonusEvery, coins: PASS.bonusCr, count: open }) : th('pass.bonus.rate', { xp: PASS.bonusEvery, coins: PASS.bonusCr })) : th('pass.level.xpToNext', { xp: Math.round(need - into), reward: () => nextGain(lv.lvl + 1) })}</p></div>
      <button type="button" class="bpchest" data-a="${max ? 'bonus' : 'skip'}" aria-label="${max ? th('pass.bonus.view') : th('pass.skip.action')}">${art(max ? 2 : 10)}${max && open ? `<i class="bpdot">${open}</i>` : ''}</button></div>`;
  }
  function rewardsPage() {
    const lv = lvOf().lvl, max = isMax(), open = P.bonusOpen(save), ready = takeList().length;
    const cols = REWARDS.map((_, j) => { const i = j + 1;
      return `<div class="bpcol" data-col="${i}"><div class="bpstage${i <= lv ? ' done' : ''}${i === lv ? ' here' : ''}${i === PASS.tiers ? ' last' : ''}"><button type="button" data-a="pick:${i}" aria-label="${th('pass.level.show', { n: i })}">${pad(i)}</button></div>${tile(i, 0)}${tile(i, 1)}</div>`; }).join('');
    return `<button type="button" class="bpbanner${fresh && !c.reduced() ? ' shine' : ''}" data-a="prize" style="--art:url('${seasonArt()}')" aria-label="${th('pass.grand.view', { prize: () => topCar() })}">
        <span class="bpseason"><span class="bpeye">${th('pass.season.n', { n: seasonNo() })}</span><strong>${seasonName()}</strong>${timer(seasonLeft(), 'season')}</span>
        <span class="bpaward"><small>${th('pass.grand.tier', { n: PASS.tiers })}</small>${esc(topCar())}</span></button>
      ${progress()}
      <section class="bptrack">${ready ? `<button type="button" class="bpjump" data-a="jump">${I('check')}<b>${th('pass.claim.ready', { count: ready })}</b><span>${th('pass.claim.jump')}</span>${I('arr')}</button>` : ''}${open ? btn('claimBonus', `${art(2)}${th('pass.bonus.claimAmount', { count: open, coins: open * PASS.bonusCr })}`, 'gold bpbonus') : ''}
        <div class="bptbar"><button type="button" class="bprange" data-a="range" aria-label="${th('pass.level.choose')}">${th('pass.level.range')} <span class="bprl"></span>${I('down')}</button>
          <button type="button" class="bpskip${max ? ' max' : ''}" data-a="${max ? 'bonus' : 'skip'}">${max ? `${I('check')}${th('pass.level.max')}` : `${art(10)}${th('pass.skip.short')}`}</button>
          <span class="bpnav"><button type="button" data-a="prev" aria-label="${th('pass.level.prev')}">${I('back')}</button><button type="button" data-a="next" aria-label="${th('pass.level.next')}">${I('arr')}</button></span></div>
        <div class="bprows" aria-hidden="true"></div>
        <div id="bptrack" class="bph">${cols}</div></section>`;
  }
  function missionsPage() {
    const m = P.missionsOf(save), list = week ? m.weekly : m.daily;
    const done = (l) => l.filter((x) => x.done).length;
    const rows = list.map((it, i) => {
      const d = P.defOf(it), v = Math.min(it.prog, d.goal), big = d.agg === 'max' || d.goal >= 1000;
      const val = (x) => (big ? zahl(Math.floor(x)) : dez(Math.floor(x * 10) / 10, 0, 1));
      const ic = M_ICON[d.m] ?? 'star';
      return `<article class="bpmis${it.done ? ' complete' : ''}"><div class="bprow"><div class="bpmi">${typeof ic === 'number' ? art(ic) : I(ic)}</div><h3 class="bpgrow">${esc(d.txt)}</h3>
          <span class="bpgain">${plus(d.xp)}${art(8)}<span class="sr"> ${th('pass.xp.unit')}</span></span></div>
        <div class="bplow"><b>${th('pass.progress.of', { value: () => val(v), goal: () => dez(d.goal, 0, 3) })}</b>${meter(v / d.goal)}${it.done ? `<span class="bpfin">${I('check')}${th('pass.mission.done')}</span>` : !week && !m.swapped ? `<button type="button" class="bpswap" data-a="swap:${i}">${I('swap')}${th('pass.mission.swap')}</button>` : ''}</div></article>`;
    }).join('');
    return `${smallBanner(th('pass.tab.missions'), timer(nochSaison(), 'season2'))}<div class="bppad">
      <div class="bpchips" role="tablist">${[th('pass.mission.daily'), th('pass.mission.weekly')].map((l, i) => `<button type="button" role="tab" aria-selected="${!!i === week}" class="${!!i === week ? 'active' : ''}" data-a="period:${i}">${l}<small>${th('pass.progress.of', { value: i ? done(m.weekly) : done(m.daily), goal: i ? m.weekly.length : m.daily.length })}</small></button>`).join('')}</div>
      <div class="bprow bpreset"><span>${th('pass.mission.newIn')}</span>${timer(left(week ? c.nextWeek() : P.nextDaily()), week ? 'week' : 'day')}</div>
      <div class="bplist">${rows}</div>
      <p class="bpctx">${I('info')}${week ? th('pass.mission.weeklyNote') : m.swapped ? th('pass.mission.swapUsed') : th('pass.mission.swapNote')}</p></div>`;
  }
  function boostCard(k) {
    const b = BOOSTS[k], s = st(), on = s.active[k] > 0, has = (s.boosts[k] || 0) > 0;
    const desc = on ? t('pass.boost.activeLeft', { count: s.active[k] }) : b.desc;
    return `<article class="bpboost${has ? ' owned' : on ? ' enabled' : ''}"><div class="bprow"><div class="bpsym">${art(BOOST_ART[k] ?? 8)}<small>×${s.boosts[k] || 0}</small></div>
      <div class="bpgrow"><h3>${esc(b.name)}</h3><p>${esc(desc)}</p>${k === 'chance' ? `<p class="bpnote">${th('pass.boost.notHeart')}</p>` : ''}${b.unfair ? `<span class="bpwarn">${I('info')}${th('pass.boost.unranked', { count: b.runs })}</span>` : ''}</div>
      <button type="button" class="${has ? 'fire' : on ? 'running' : 'find'}" data-a="boost:${k}">${has ? th('pass.boost.activate') : on ? `${I('check')}${th('pass.boost.active')}` : `${th('pass.boost.places')} ${I('arr')}`}</button></div></article>`;
  }
  function boostPage() {
    const s = st(), keys = Object.keys(BOOSTS), ready = keys.filter((k) => s.boosts[k] > 0 || s.active[k] > 0);
    const avail = keys.reduce((a, k) => a + (s.boosts[k] || 0), 0), act = keys.filter((k) => s.active[k] > 0).length;
    return `${smallBanner(th('pass.tab.boosts'), `<span class="bpt">${I('bolt')}<span>${th('pass.boost.summary', { ready: avail, active: act })}</span></span>`)}<div class="bppad"><div class="bplist">${[...ready, ...keys.filter((k) => !ready.includes(k))].map(boostCard).join('')}</div></div>`;
  }
  function titlePage() {
    const s = st(), eq = save.cosmetics?.title || '', keys = s.titles.filter((k) => TITLES[k]);
    // noch nicht verdiente Titel dieser Saison mit Fundort, statt einer leeren Seite
    const offen = REWARDS.flatMap((x, i) => x.flatMap((r, t) => (r.t === 'multi' ? r.list : [r]).filter((y) => y.t === 'title' && !s.titles.includes(y.k)).map((y) => ({ k: y.k, i: i + 1, t }))));
    const weg = offen.map((o) => `<button type="button" class="bptitem zu" data-a="go:${o.i}">${I('lock')}<div class="bpgrow"><h3>${esc(titelText(o.k))}</h3><p>${state(o.i, o.t) === 'take' ? th('pass.tile.placeReady', { n: o.i, track: () => spur(o.t) }) : platz(o.i, o.t)}</p></div>${I('arr')}</button>`).join('');
    const list = [...keys.filter((k) => k === eq), ...keys.filter((k) => k !== eq)].map((k) => `<button type="button" class="bptitem${eq === k ? ' equipped' : ''}" data-a="title:${k}" aria-pressed="${eq === k}">${eq === k ? art(4) : I('badge')}<div class="bpgrow"><h3>${esc(titelText(k))}</h3><p>${eq === k ? th('pass.titles.equipped') : th('pass.titles.choose')}</p></div>${I(eq === k ? 'check' : 'arr')}</button>`).join('');
    return `${smallBanner(th('pass.tab.titles'), `<span class="bpt">${I('badge')}<span>${th('pass.titles.unlocked', { count: keys.length })}</span></span>`)}<div class="bppad">
      ${keys.length ? `<div class="bplist">${list}</div>` : `<p class="bpctx">${I('info')}${th('pass.titles.empty')}</p>`}
      ${eq ? btn('title:off', th('pass.titles.remove'), 'gray') : ''}
      ${weg ? `<h3 class="bphead">${th('pass.titles.thisSeason')}</h3><div class="bplist">${weg}</div>` : ''}</div>`;
  }

  // ------------------------------------------------------------ Rahmen
  function body() {
    if (fresh) { focus = null; }
    const intro = fresh && !c.reduced();
    return `<div class="bp${intro ? ' intro' : ''}">
      <nav class="bptabs" role="tablist">${TABS.map((name, i) => `<button type="button" role="tab" data-a="tab:${i}" class="${tab === i ? 'on' : ''}" aria-selected="${tab === i}">${name()}${i === 0 && unclaimed() ? `<i class="bpnew" aria-label="${th('pass.claim.open')}"></i>` : ''}</button>`).join('')}</nav>
      <div class="bppane"><section class="bparea a${tab}${still ? ' still' : ''}">${[rewardsPage, missionsPage, boostPage, titlePage][tab]()}</section></div>
      <div class="bpov" hidden><section class="bpsheet" role="dialog" aria-modal="true" aria-labelledby="bpsh"></section></div>
      <div class="bptoast" role="status" hidden></div></div>`;
  }
  const $ = (q) => root && root.querySelector(q);
  function step() { const cs = root.querySelectorAll('.bpcol'); return cs.length > 1 ? cs[1].offsetLeft - cs[0].offsetLeft : 1; }
  function move(i, smooth = true) {
    const tr = $('#bptrack'); if (!tr) return;
    const n = Math.max(1, Math.min(PASS.tiers - 2, i));
    tr.scrollTo({ left: step() * (n - 1), behavior: smooth && !c.reduced() ? 'smooth' : 'instant' });
    focus = n; update();
  }
  function update() {
    const tr = $('#bptrack'); if (!tr) return;
    focus = Math.min(PASS.tiers - 2, Math.max(1, 1 + Math.round(tr.scrollLeft / step())));
    const rl = $('.bprl'); if (rl) rl.textContent = `${pad(focus)}–${pad(focus + 2)}`;
    const pv = $('[data-a="prev"]'), nx = $('[data-a="next"]');
    if (pv) pv.disabled = focus <= 1;
    if (nx) nx.disabled = focus >= PASS.tiers - 2;
  }
  function paintHeader() {
    const slot = c.headerSlot();
    if (!slot) return;
    slot.innerHTML = `<button type="button" class="bpprem${prem() ? ' on' : ''}" data-a="premium">${I('star')}<span>${prem() ? th('pass.track.premium') : th('pass.premium.get')}</span></button>`;
    slot.firstElementChild.addEventListener('click', () => { sound.play('tap', { gain: 0.35 }); act('premium'); });
  }
  function bind(el) {
    root = el.querySelector('.bp');
    paintHeader();
    const pane = $('.bppane');
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (b && !b.disabled && root.contains(b)) { act(b.dataset.a, b); return; }
      if (e.target === $('.bpov')) closeSheet();
    });
    root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('.bpov').hidden) { e.preventDefault(); e.stopPropagation(); closeSheet(); } });
    if (tab === 0) {
      const tr = $('#bptrack');
      const target = focus ?? Math.max(1, firstOpen() - 1);
      move(target, false);
      tr.addEventListener('scroll', update, { passive: true });
      root.querySelectorAll('canvas[data-plate]').forEach((cv) => c.drawPlate(cv, { ...c.plateDemo, frame: cv.dataset.plate }));
    }
    pane.scrollTop = tabScroll[tab] || 0;
    pane.addEventListener('scroll', () => { tabScroll[tab] = pane.scrollTop; }, { passive: true });
    c.ensureDefs();
    clearInterval(tickT);
    tickT = setInterval(tick, 30000);
    lastWide = root.clientWidth;
    fresh = false; still = false;
    c.setLeave(leave);
  }
  function tick() {
    if (!root || !root.isConnected) { clearInterval(tickT); return; }
    root.querySelectorAll('[data-cd]').forEach((e) => {
      const k = e.dataset.cd, s = e.querySelector('span');
      s.textContent = k === 'season' ? seasonLeft() : k === 'season2' ? nochSaison() : left(k === 'week' ? c.nextWeek() : P.nextDaily());
    });
  }
  function leave() { clearInterval(tickT); clearTimeout(toastT); if (c.menubar) c.menubar.inert = false; root = null; }
  function rerender(keepScroll = true) {
    if (keepScroll && $('.bppane')) tabScroll[tab] = $('.bppane').scrollTop;
    still = true;
    c.rerender();
  }
  function toast(s) {
    const n = $('.bptoast'); if (!n) return;
    clearTimeout(toastT); n.hidden = false; n.textContent = s;
    toastT = setTimeout(() => { n.hidden = true; }, 2200);
  }

  // ------------------------------------------------------------ Detailblatt
  function sheet(title, html) {
    const ov = $('.bpov'), sh = $('.bpsheet');
    if (ov.hidden) lastFocus = document.activeElement;
    ov.hidden = false; $('.bppane').inert = true; $('.bptabs').inert = true; if (c.menubar) c.menubar.inert = true;
    sh.innerHTML = `<div class="bpsh"><h2 id="bpsh">${title}</h2><button type="button" class="bpclose" data-a="close" aria-label="${th('common.back')}">${I('x')}</button></div>${html}`;
    sh.scrollTop = 0;
    sh.querySelectorAll('canvas[data-plate]').forEach((cv) => c.drawPlate(cv, { ...c.plateDemo, frame: cv.dataset.plate }));
    sh.querySelector('.bpclose').focus({ preventScroll: true });
  }
  function closeSheet() {
    const ov = $('.bpov'); if (!ov) return;
    ov.hidden = true; $('.bpsheet').innerHTML = ''; $('.bppane').inert = false; $('.bptabs').inert = false; if (c.menubar) c.menubar.inert = false;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }
  const hornOf = (r) => (r.t === 'soon' && /^horn_/.test(r.k) ? r.k : r.t === 'multi' ? (r.list.find((x) => x.t === 'soon' && /^horn_/.test(x.k)) || {}).k : null);
  const isSoon = (x) => x.t === 'soon' && !c.PASS_PAINTS[x.k] && !/^(horn|ug|smoke|exhaust|plate)_/.test(x.k) && x.k !== 'start_burnout';
  function detail(i, t) {
    curDetail = [i, t];
    const r = reward(i, t), q = item(r), s = state(i, t), lv = lvOf().lvl;
    const hk = hornOf(r);
    if (hk) sound.play(c.hornSound(hk), { gain: 0.9 });
    const big = r.t === 'multi' ? r.list[0] : r;
    const vizBig = big.t === 'car' ? `<img alt="" src="${c.carImg(big.k)}" decoding="async">` : big.t === 'cr' || big.t === 'title' || big.t === 'boost' ? q.viz : `<span class="bpold">${c.rewardArt(big, c.artOpts)}</span>`;
    const soon = isSoon(r) || (r.t === 'multi' && r.list.some(isSoon));
    const status = s === 'ok' ? `<p class="bpok">${I('check')}${th('pass.claim.already')}</p>`
      : s === 'take' ? btn(`collect:${i}:${t}`, th('pass.claim.action'))
        : t && !prem() ? `<p class="bplk">${I('lock')}${i > lv ? th('pass.lock.premiumFrom', { n: i }) : th('pass.track.premium')}</p>${btn('premium', `${I('star')}${th('pass.premium.view')}`, 'gold')}`
          : `<p class="bplk">${I('lock')}${th('pass.lock.from', { n: i })}</p>${lv < PASS.tiers ? btn('skip', `${art(10)}${th('pass.skip.action')}`) : ''}`;
    sheet(platz(i, t), `<div class="bpfocus"><div class="bpviz big">${vizBig}</div><strong>${esc(q.name)}</strong>
      <p class="bpdesc">${soon ? th('pass.info.comingSoon', { info: () => c.rewardInfo(r) }) : esc(c.rewardInfo(r))}</p>${i > lv ? `<p class="bpdesc">${th('pass.level.reach', { n: i })}</p>` : ''}
      ${hk ? btn('horn', th('pass.horn.again'), 'gray') : ''}${status}</div>`);
  }
  function premiumSheet() {
    const price = c.premiumPrice();
    const buy = price ? btn('buyPremium', `${I('star')}${th('pass.premium.buy', { price })} ${art(10)}`, 'gold') : '';
    sheet(prem() ? th('pass.premium.active') : th('pass.premium.title'), `<div class="bpgrand" style="--art:url('${seasonArt()}')"><h2 class="bptitle">${esc(String(PASS.name || 'Midnight Run'))}</h2></div>
      <p class="bpdesc">${prem() ? th('pass.premium.activeNote') : th('pass.premium.note')}</p>
      ${prem() ? btn('close', th('common.back'), 'gray') : `${buy}${c.IOS_APP ? '' : btn('code', th('pass.premium.giftCode'), 'gray')}${!buy && c.IOS_APP ? `<p class="bpdesc">${th('pass.premium.unavailable')}</p>` : ''}`}`);
  }
  function bonusSheet() {
    const open = P.bonusOpen(save), bp = bonusProgress();
    sheet(th('pass.bonus.title'), `<div class="bpfocus"><div class="bpviz big">${art(2)}</div><strong class="gold">${esc(muenzenPlus(PASS.bonusCr))}</strong></div>
      <p class="bpdesc">${isMax() ? th('pass.bonus.infoMax', { n: PASS.tiers, xp: PASS.bonusEvery }) : th('pass.bonus.info', { n: PASS.tiers, xp: PASS.bonusEvery })}</p>
      ${meter(bp / PASS.bonusEvery)}<div class="bprow"><b>${th('pass.xp.progress', { xp: Math.round(bp), goal: PASS.bonusEvery })}</b><span>${th('pass.xp.missing', { xp: Math.round(PASS.bonusEvery - bp) })}</span></div>
      ${open ? btn('claimBonus', th('pass.bonus.claim', { count: open }), 'gold') : btn('tab:1', th('pass.bonus.toMissions'))}`);
  }
  function boostSheet(k) {
    const b = BOOSTS[k], s = st(), has = s.boosts[k] > 0, on = s.active[k] > 0;
    const links = REWARDS.map((pair, j) => pair.map((r, t) => ((r.t === 'boost' && r.k === k) || (r.t === 'multi' && r.list.some((x) => x.t === 'boost' && x.k === k)) ? `<button type="button" data-a="go:${j + 1}">${art(BOOST_ART[k] ?? 8)}<span>${platz(j + 1, t)}</span><em>${claimed(j + 1, t) ? th('pass.state.claimed') : state(j + 1, t) === 'take' ? th('pass.state.ready') : ''}</em>${I('arr')}</button>` : '')).join('')).join('');
    sheet(esc(b.name), `<div class="bpfocus"><div class="bpviz big">${art(BOOST_ART[k] ?? 8)}</div><strong>${esc(b.desc)}</strong></div>
      ${b.unfair ? `<p class="bpdesc warn">${I('info')}${th('pass.boost.unrankedNote', { count: b.runs })}</p>` : ''}
      ${k === 'chance' ? `<p class="bpdesc">${th('pass.boost.secondNote')}</p>` : ''}
      ${has ? btn(`activate:${k}`, b.unfair ? th('pass.boost.activateAnyway') : th('pass.boost.activate'), 'gold') : on ? `<p class="bpok">${I('check')}${th('pass.boost.activeLeft', { count: s.active[k] })}</p>` : ''}
      <h3 class="bphead">${th('pass.boost.places')}</h3><div class="bplinks">${links || `<p class="bpdesc">${th('pass.boost.notInSeason')}</p>`}</div>`);
  }

  // ------------------------------------------------------------ Aktionen
  async function collect(i, p, b) {
    if (busy || state(i, p) !== 'take') return;
    busy = true;
    const r = c.claim(i, p ? 'p' : 'f');
    if (!r) { busy = false; return; }
    const rar = c.rarOf(r, i), box = (b || $('.bpsheet')).getBoundingClientRect(), x = box.left + box.width / 2, y = box.top + Math.min(box.height / 2, 120);
    sound.play('coins', { gain: 0.6 });
    c.burst(x, y, c.RC[rar], rar === 'leg' ? 20 : 14);
    c.flyUp(x, y - 30, c.shortOfR(r), c.RC[rar]);
    closeSheet();
    const carK = c.carOfR(r);
    if (carK || rar === 'leg') {
      await new Promise((ok) => setTimeout(ok, c.reduced() ? 150 : 450));
      sound.play('win', { gain: 0.7 });
      const vi = carK && c.vehicleInfo(carK);
      const res = await c.reveal({ img: carK && c.carImg(carK), brand: vi ? esc(vi.brandName) : '', name: esc(vi ? vi.model : c.labelOfR(r)), sub: carK ? th('pass.reveal.inGarage', { n: i }) : stufe(i),
        rarity: c.RN[rar], color: c.RC[rar], icon: c.svg(c.iconOfR(r), 64), garage: !!carK });
      busy = false;
      if (res === 'garage') { c.showGarage(carK); return; }
    }
    busy = false;
    rerender();
    toast(t('pass.toast.claimed', { reward: () => item(r).name }));
  }
  function act(key, b) {
    const [a, k, l] = key.split(':'), i = Number(k), p = Number(l);
    switch (a) {
      case 'close': return closeSheet();
      case 'tab': { const pane = $('.bppane'); if (pane) tabScroll[tab] = pane.scrollTop; closeSheet(); if (tab === i) return; tab = i; sound.play('tap', { gain: 0.3 }); still = false; c.rerender(); return; }
      case 'period': week = !!i; return rerender();
      case 'range': return sheet(th('pass.level.choose'), `<div class="bpgrid">${REWARDS.map((_, n) => `<button type="button" data-a="go:${n + 1}" class="${n + 1 === lvOf().lvl ? 'active' : n < lvOf().lvl ? 'earned' : 'locked'}">${n + 1}</button>`).join('')}</div>`);
      case 'go': closeSheet(); focus = Math.max(1, Math.min(PASS.tiers - 2, i - 1)); if (tab !== 0) { tab = 0; tabScroll[0] = 0; still = false; c.rerender(); } else move(focus, false); return;
      case 'pick': return move(i - 1);
      case 'jump': {                      // erst die abholbaren im Bild, bei jedem weiteren Tippen die nächste, am Ende von vorn
        const l = takeList(); if (!l.length) return undefined;
        const da = focus || 1, sicht = l.find(([n]) => n >= da && n <= da + 2);
        const z = sicht && !b.dataset.war ? sicht : l.find(([n]) => n > da + 2) || l[0];
        b.dataset.war = '1';
        if (z !== sicht) move(z[0] - 1);
        $('#bptrack').scrollIntoView({ block: 'nearest', behavior: c.reduced() ? 'instant' : 'smooth' });
        root.querySelector(`.bpcol[data-col="${z[0]}"] .bptile.take`)?.focus({ preventScroll: true });
        return undefined;
      }
      case 'next': case 'prev': return move((focus || 1) + (a === 'next' ? 3 : -3));
      case 'prize': return detail(PASS.tiers, 1);
      case 'detail': sound.play('tap', { gain: 0.3 }); return detail(i, p);
      case 'collect': return collect(i, p, b);
      case 'horn': { const hk = hornOf(reward(...curDetail)); if (hk) sound.play(c.hornSound(hk), { gain: 0.9 }); return; }
      case 'bonus': return bonusSheet();
      case 'claimBonus': {
        if (busy) return;
        busy = true;
        const got = c.claimBonus();
        busy = false;
        if (!got) return;
        const bx = (b || root).getBoundingClientRect();
        sound.play('coins'); c.burst(bx.left + bx.width / 2, bx.top + bx.height / 2, c.RC.leg, 18); c.flyUp(bx.left + bx.width / 2, bx.top, muenzenPlus(got), c.RC.leg);
        closeSheet(); rerender(); toast(t('pass.toast.bonusClaimed', { count: got }));
        return;
      }
      case 'skip': closeSheet(); if (isMax()) return bonusSheet(); return c.openShopTab('pass');
      case 'premium': return premiumSheet();
      case 'buyPremium': closeSheet(); return c.premiumOpen();
      case 'code': closeSheet(); return c.redeemDialog();
      case 'swap': {
        const m = P.missionsOf(save), d = P.defOf(m.daily[i]);
        return sheet(th('pass.mission.swapTitle'), `<p class="bpdesc">${th('pass.mission.swapAsk', { mission: () => d.txt })}</p>${btn(`replace:${i}`, th('pass.mission.swapTitle'))}${btn('close', th('common.cancel'), 'gray')}`);
      }
      case 'replace': if (c.swapDaily(i)) { closeSheet(); rerender(); toast(t('pass.toast.newMission')); } else closeSheet(); return;
      case 'boost': return boostSheet(k);
      case 'activate': if (busy) return; busy = true; { const okA = c.activateBoost(k); busy = false; if (okA) { sound.play('nitro', { gain: 0.35 }); closeSheet(); rerender(); toast(t('pass.toast.boostOn', { boost: () => BOOSTS[k].name })); } } return;
      case 'title': { c.setTitle(k === 'off' ? null : k); rerender(); toast(k === 'off' ? t('pass.toast.titleOff') : t('pass.toast.titleOn', { title: () => titelText(k) })); return; }
      default: return undefined;
    }
  }

  return {
    get title() { return t('pass.name'); },
    body, bind,
    /** beim Öffnen über die Navigation: zur aktuellen Stufe bzw. offenen Belohnung springen */
    openFresh() { fresh = true; tab = 0; week = false; tabScroll.fill(0); },
    resize() { if (root && tab === 0 && Math.abs(root.clientWidth - lastWide) > 2) { lastWide = root.clientWidth; move(focus || 1, false); } },
  };
}
