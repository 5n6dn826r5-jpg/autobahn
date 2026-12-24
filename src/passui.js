// HIGHWAY OVERDOSE – Battle Pass „Midnight Run“ (Vorlage HO-Battle-Pass): Belohnungen, Missionen, Boosts, Titel.
// Nur Darstellung und Bedienung. Regeln, Zahlen und Buchungen bleiben in pass.js / pass-config.js; Käufe laufen über den vorhandenen Shop.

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
  const fmt = (n) => Math.round(n).toLocaleString('de-DE');
  let tab = 0, week = false, focus = null, fresh = true, still = false, busy = false;
  const tabScroll = [0, 0, 0, 0];
  let root = null, tickT = null, toastT = null, lastFocus = null, lastWide = 0;
  let curDetail = [1, 0];                 // zuletzt geöffnete Detailkarte (für „Nochmal anhören“)
  const TABS = ['Belohnungen', 'Missionen', 'Boosts', 'Titel'];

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
    return d ? `${d} T ${h} Std` : h ? `${h} Std ${m} Min` : `${m} Min`;
  };
  const seasonLeft = () => left(P.seasonInfo().end - Date.now());
  const timer = (txt, key) => `<span class="bpt"${key ? ` data-cd="${key}"` : ''}>${I('clock')}<span>${txt}</span></span>`;
  // absolute Adresse: relative url() in CSS-Variablen würden sonst relativ zur Stylesheet-Datei aufgelöst
  const seasonArt = () => new URL((SEASON_ART && (SEASON_ART[P.seasonInfo().id] || SEASON_ART.default)) || 'assets/pass/midnight.webp', document.baseURI).href;
  const seasonName = () => { const w = String(PASS.name || 'Midnight Run').toUpperCase().split(' '); return `${esc(w[0])}<br><em>${esc(w.slice(1).join(' ') || '')}</em>`; };
  const topCar = () => {
    const r = reward(PASS.tiers, 1), list = r.t === 'multi' ? r.list : [r];
    const car = list.find((x) => x.t === 'car');
    return car ? c.vehicleInfo(car.k).name : c.labelOfR(r);
  };

  /** Darstellung einer Belohnung: kurzer Text, Zusatz, Bild, voller Name */
  function item(r) {
    const x = r.t === 'multi' ? r.list[0] : r, y = r.t === 'multi' ? r.list[1] : null;
    let text = '', sub = '', viz = '', name = '';
    if (x.t === 'cr') { text = `${fmt(x.n)} Münzen`; viz = art(0); }
    else if (x.t === 'car') { const vi = c.vehicleInfo(x.k); text = vi.model || vi.name; name = vi.name; viz = `<img alt="" src="${c.carImg(x.k)}" loading="lazy" decoding="async">`; }
    else if (x.t === 'boost') { const b = BOOSTS[x.k]; text = b.name; sub = b.runs === 1 ? '1 Fahrt' : `${b.runs} Fahrten`; viz = art(BOOST_ART[x.k] ?? 8) + (x.k === 'cr' || x.k === 'xp' ? '<i class="bpx2">×2</i>' : ''); name = `${b.name} · ${b.desc}`; }
    else if (x.t === 'title') { text = TITLES[x.k] || x.k; name = `Titel „${text}“`; viz = art(4); }
    else if (x.t === 'banner' || x.t === 'frame') { const full = c.labelOfR(x); text = x.t === 'banner' ? 'Banner' : 'Rahmen'; sub = (full.split('„')[1] || '').replace('“', ''); name = full; viz = `<span class="bpold">${c.rewardArt(x, c.artOpts)}</span>`; }
    else {
      name = x.name || c.labelOfR(x);
      const a = name.split(' „'); text = a[0]; sub = (a[1] || '').replace('“', '');
      viz = (x.k || '').startsWith('paint_') ? art(1) : `<span class="bpold">${c.rewardArt(x, c.artOpts)}</span>`;
    }
    if (!name) name = [text, sub].filter(Boolean).join(' · ');
    if (y) { sub = y.t === 'cr' ? `+${fmt(y.n)} Münzen` : (y.t === 'car' ? c.vehicleInfo(y.k).name : y.name || c.labelOfR(y)); name += ` + ${sub.replace(/^\+/, '')}`; }
    return { text, sub, viz, name, bonus: !!y };
  }

  // ------------------------------------------------------------ Bausteine
  const meter = (v, cls = '') => `<div class="bpline ${cls}" role="progressbar" aria-label="Fortschritt" aria-valuenow="${Math.round(100 * v)}" aria-valuemin="0" aria-valuemax="100"><i style="--w:${(100 * Math.max(0, Math.min(1, v))).toFixed(1)}%"></i></div>`;
  const btn = (a, t, cls = '', dis = false) => `<button type="button" class="bpbtn ${cls}" data-a="${a}"${dis ? ' disabled' : ''}>${t}</button>`;
  const smallBanner = (title, sub) => `<div class="bpsmall" style="--art:url('${seasonArt()}')"><span class="bpeye">${esc(String(PASS.name || 'Midnight Run'))}</span><h2 class="bptitle">${title}<em>.</em></h2>${sub}</div>`;

  function tile(i, t) {
    const r = item(reward(i, t)), s = state(i, t), p = t ? 'Premium' : 'Gratis';
    const label = { ok: 'abgeholt', take: 'abholen', lock: t && !prem() && i <= lvOf().lvl ? 'Premium nötig' : 'gesperrt' }[s];
    return `<button type="button" class="bptile ${t ? 'p ' : ''}${s}${i === PASS.tiers ? ' final' : ''}" data-a="detail:${i}:${t}" aria-label="Stufe ${i}, ${p}, ${esc(r.name)}, ${label}">
      <span class="bptag">${t ? I('star') : ''}${p}</span><span class="bpst ${s}">${s === 'take' ? '' : I(s === 'ok' ? 'check' : 'lock')}</span>
      <span class="bpviz">${r.viz}</span>
      <span class="bptxt">${s === 'take' ? '<span class="bpget">Abholen</span>' : `<b>${esc(r.text)}</b>${r.sub ? `<small class="${r.bonus ? 'bonus' : ''}">${esc(r.sub)}</small>` : ''}`}</span></button>`;
  }
  /** was die nächste Stufe bringt (mit Premium beide Reihen) */
  const nextGain = (i) => [0, 1].filter((t) => !t || prem()).map((t) => item(reward(i, t))).map((q) => [q.text, q.bonus ? '' : q.sub].filter(Boolean).join(' ')).join(' + ');
  const takeList = () => REWARDS.flatMap((_, j) => [0, 1].map((t) => [j + 1, t])).filter(([i, t]) => state(i, t) === 'take');
  function progress() {
    const lv = lvOf(), max = isMax(), bp = bonusProgress(), open = P.bonusOpen(save);
    const into = max ? bp : lv.into, need = max ? PASS.bonusEvery : lv.need;
    return `<div class="bpprog"><div class="bplvl">${lv.lvl}<small>STUFE</small></div>
      <div class="bpfill"><div class="bprow"><strong>${max ? 'Bonus-Kiste' : `Stufe ${lv.lvl + 1}`}</strong><span class="bpxp">${fmt(into)} / ${fmt(need)} XP</span></div>
      ${meter(into / need, still ? 'still' : '')}
      <p>${max ? `Je ${fmt(PASS.bonusEvery)} XP <b>+${fmt(PASS.bonusCr)} Münzen</b>${open ? ` · <b>${open} ${open === 1 ? 'Kiste' : 'Kisten'} bereit</b>` : ''}` : `Noch <b>${fmt(need - into)} XP</b> bis ${esc(nextGain(lv.lvl + 1))}`}</p></div>
      <button type="button" class="bpchest" data-a="${max ? 'bonus' : 'skip'}" aria-label="${max ? 'Bonus-Kiste ansehen' : 'Stufen überspringen'}">${art(max ? 2 : 10)}${max && open ? `<i class="bpdot">${open}</i>` : ''}</button></div>`;
  }
  function rewardsPage() {
    const lv = lvOf().lvl, max = isMax(), open = P.bonusOpen(save), ready = takeList().length;
    const cols = REWARDS.map((_, j) => { const i = j + 1;
      return `<div class="bpcol" data-col="${i}"><div class="bpstage${i <= lv ? ' done' : ''}${i === lv ? ' here' : ''}${i === PASS.tiers ? ' last' : ''}"><button type="button" data-a="pick:${i}" aria-label="Stufe ${i} anzeigen">${pad(i)}</button></div>${tile(i, 0)}${tile(i, 1)}</div>`; }).join('');
    return `<button type="button" class="bpbanner${fresh && !c.reduced() ? ' shine' : ''}" data-a="prize" style="--art:url('${seasonArt()}')" aria-label="Hauptpreis ${esc(topCar())} ansehen">
        <span class="bpseason"><span class="bpeye">Saison ${seasonNo()}</span><strong>${seasonName()}</strong>${timer(seasonLeft(), 'season')}</span>
        <span class="bpaward"><small>Hauptpreis · Stufe ${PASS.tiers}</small>${esc(topCar())}</span></button>
      ${progress()}
      <section class="bptrack">${ready ? `<button type="button" class="bpjump" data-a="jump">${I('check')}<b>${ready === 1 ? '1 Belohnung abholbar' : `${ready} Belohnungen abholbar`}</b><span>Hinspringen</span>${I('arr')}</button>` : ''}${open ? btn('claimBonus', `${art(2)}Bonus-Kiste${open > 1 ? `n ×${open}` : ''} abholen · +${fmt(open * PASS.bonusCr)}`, 'gold bpbonus') : ''}
        <div class="bptbar"><button type="button" class="bprange" data-a="range" aria-label="Stufe auswählen">Stufen <span class="bprl"></span>${I('down')}</button>
          <button type="button" class="bpskip${max ? ' max' : ''}" data-a="${max ? 'bonus' : 'skip'}">${max ? `${I('check')}Max. Stufe` : `${art(10)}Überspringen`}</button>
          <span class="bpnav"><button type="button" data-a="prev" aria-label="Vorherige Stufen">${I('back')}</button><button type="button" data-a="next" aria-label="Nächste Stufen">${I('arr')}</button></span></div>
        <div class="bprows" aria-hidden="true"></div>
        <div id="bptrack" class="bph">${cols}</div></section>`;
  }
  function missionsPage() {
    const m = P.missionsOf(save), list = week ? m.weekly : m.daily;
    const done = (l) => l.filter((x) => x.done).length;
    const rows = list.map((it, i) => {
      const d = P.defOf(it), v = Math.min(it.prog, d.goal), big = d.agg === 'max' || d.goal >= 1000;
      const val = (x) => (big ? fmt(Math.floor(x)) : String(Math.floor(x * 10) / 10).replace('.', ','));
      const ic = M_ICON[d.m] ?? 'star';
      return `<article class="bpmis${it.done ? ' complete' : ''}"><div class="bprow"><div class="bpmi">${typeof ic === 'number' ? art(ic) : I(ic)}</div><h3 class="bpgrow">${esc(d.txt)}</h3>
          <span class="bpgain">+${fmt(d.xp)}${art(8)}<span class="sr"> XP</span></span></div>
        <div class="bplow"><b>${val(v)} / ${d.goal % 1 ? d.goal.toLocaleString('de-DE') : fmt(d.goal)}</b>${meter(v / d.goal)}${it.done ? `<span class="bpfin">${I('check')}Erledigt</span>` : !week && !m.swapped ? `<button type="button" class="bpswap" data-a="swap:${i}">${I('swap')}Tauschen</button>` : ''}</div></article>`;
    }).join('');
    return `${smallBanner('Missionen', timer(`Noch ${seasonLeft()}`, 'season2'))}<div class="bppad">
      <div class="bpchips" role="tablist">${['Täglich', 'Wöchentlich'].map((l, i) => `<button type="button" role="tab" aria-selected="${!!i === week}" class="${!!i === week ? 'active' : ''}" data-a="period:${i}">${l}<small>${i ? done(m.weekly) : done(m.daily)} / ${i ? m.weekly.length : m.daily.length}</small></button>`).join('')}</div>
      <div class="bprow bpreset"><span>Neue Missionen in</span>${timer(left(week ? c.nextWeek() : P.nextDaily()), week ? 'week' : 'day')}</div>
      <div class="bplist">${rows}</div>
      <p class="bpctx">${I('info')}${week ? 'Wochenmissionen laufen unabhängig von den Tagesmissionen.' : m.swapped ? 'Du hast deinen heutigen Tausch genutzt.' : 'Du kannst pro Tag eine offene Mission tauschen.'}</p></div>`;
  }
  function boostCard(k) {
    const b = BOOSTS[k], s = st(), on = s.active[k] > 0, has = (s.boosts[k] || 0) > 0;
    const desc = on ? `Aktiv · noch ${s.active[k]} ${s.active[k] === 1 ? 'Fahrt' : 'Fahrten'}` : b.desc;
    return `<article class="bpboost${has ? ' owned' : on ? ' enabled' : ''}"><div class="bprow"><div class="bpsym">${art(BOOST_ART[k] ?? 8)}<small>×${s.boosts[k] || 0}</small></div>
      <div class="bpgrow"><h3>${esc(b.name)}</h3><p>${esc(desc)}</p>${k === 'chance' ? '<p class="bpnote">Pass-Boost · nicht das Herz von der Strecke</p>' : ''}${b.unfair ? `<span class="bpwarn">${I('info')}${b.runs === 1 ? '1 Fahrt' : `${b.runs} Fahrten`} ohne Bestenliste</span>` : ''}</div>
      <button type="button" class="${has ? 'fire' : on ? 'running' : 'find'}" data-a="boost:${k}">${has ? 'Aktivieren' : on ? `${I('check')}Aktiv` : `Fundorte ${I('arr')}`}</button></div></article>`;
  }
  function boostPage() {
    const s = st(), keys = Object.keys(BOOSTS), ready = keys.filter((k) => s.boosts[k] > 0 || s.active[k] > 0);
    const avail = keys.reduce((a, k) => a + (s.boosts[k] || 0), 0), act = keys.filter((k) => s.active[k] > 0).length;
    return `${smallBanner('Boosts', `<span class="bpt">${I('bolt')}<span>${avail} verfügbar · ${act} aktiv</span></span>`)}<div class="bppad"><div class="bplist">${[...ready, ...keys.filter((k) => !ready.includes(k))].map(boostCard).join('')}</div></div>`;
  }
  function titlePage() {
    const s = st(), eq = save.cosmetics?.title || '', keys = s.titles.filter((k) => TITLES[k]);
    // noch nicht verdiente Titel dieser Saison mit Fundort, statt einer leeren Seite
    const offen = REWARDS.flatMap((x, i) => x.flatMap((r, t) => (r.t === 'multi' ? r.list : [r]).filter((y) => y.t === 'title' && !s.titles.includes(y.k)).map((y) => ({ k: y.k, i: i + 1, t }))));
    const weg = offen.map((o) => `<button type="button" class="bptitem zu" data-a="go:${o.i}">${I('lock')}<div class="bpgrow"><h3>${esc(TITLES[o.k] || o.k)}</h3><p>Stufe ${o.i} · ${o.t ? 'Premium' : 'Gratis'}${state(o.i, o.t) === 'take' ? ' · jetzt abholbar' : ''}</p></div>${I('arr')}</button>`).join('');
    const list = [...keys.filter((k) => k === eq), ...keys.filter((k) => k !== eq)].map((k) => `<button type="button" class="bptitem${eq === k ? ' equipped' : ''}" data-a="title:${k}" aria-pressed="${eq === k}">${eq === k ? art(4) : I('badge')}<div class="bpgrow"><h3>${esc(TITLES[k])}</h3><p>${eq === k ? 'Ausgerüstet' : 'Titel auswählen'}</p></div>${I(eq === k ? 'check' : 'arr')}</button>`).join('');
    return `${smallBanner('Titel', `<span class="bpt">${I('badge')}<span>${keys.length} freigeschaltet</span></span>`)}<div class="bppad">
      ${keys.length ? `<div class="bplist">${list}</div>` : `<p class="bpctx">${I('info')}Dein Titel steht auf deiner Fahrerkarte. Hol dir den ersten im Pass.</p>`}
      ${eq ? btn('title:off', 'Titel ablegen', 'gray') : ''}
      ${weg ? `<h3 class="bphead">In dieser Saison</h3><div class="bplist">${weg}</div>` : ''}</div>`;
  }

  // ------------------------------------------------------------ Rahmen
  function body() {
    if (fresh) { focus = null; }
    const intro = fresh && !c.reduced();
    return `<div class="bp${intro ? ' intro' : ''}">
      <nav class="bptabs" role="tablist">${TABS.map((t, i) => `<button type="button" role="tab" data-a="tab:${i}" class="${tab === i ? 'on' : ''}" aria-selected="${tab === i}">${t}${i === 0 && unclaimed() ? '<i class="bpnew" aria-label="offene Belohnungen"></i>' : ''}</button>`).join('')}</nav>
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
    slot.innerHTML = `<button type="button" class="bpprem${prem() ? ' on' : ''}" data-a="premium">${I('star')}<span>${prem() ? 'Premium' : 'Premium holen'}</span></button>`;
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
      s.textContent = k === 'season' ? seasonLeft() : k === 'season2' ? `Noch ${seasonLeft()}` : left(k === 'week' ? c.nextWeek() : P.nextDaily());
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
    sh.innerHTML = `<div class="bpsh"><h2 id="bpsh">${title}</h2><button type="button" class="bpclose" data-a="close" aria-label="Zurück">${I('x')}</button></div>${html}`;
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
    const status = s === 'ok' ? `<p class="bpok">${I('check')}Bereits abgeholt</p>`
      : s === 'take' ? btn(`collect:${i}:${t}`, 'Abholen')
        : t && !prem() ? `<p class="bplk">${I('lock')}Premium${i > lv ? ` · ab Stufe ${i}` : ''}</p>${btn('premium', `${I('star')}Premium ansehen`, 'gold')}`
          : `<p class="bplk">${I('lock')}Ab Stufe ${i}</p>${lv < PASS.tiers ? btn('skip', `${art(10)}Stufen überspringen`) : ''}`;
    sheet(`Stufe ${i} · ${t ? 'Premium' : 'Gratis'}`, `<div class="bpfocus"><div class="bpviz big">${vizBig}</div><strong>${esc(q.name)}</strong>
      <p class="bpdesc">${esc(c.rewardInfo(r))}${soon ? ' Kommt mit einem Update.' : ''}</p>${i > lv ? `<p class="bpdesc">Erreiche Stufe ${i} zum Freischalten.</p>` : ''}
      ${hk ? btn('horn', 'Nochmal anhören', 'gray') : ''}${status}</div>`);
  }
  function premiumSheet() {
    const price = c.premiumPrice();
    const buy = price ? btn('buyPremium', `${I('star')}Premium für ${fmt(price)} ${art(10)}`, 'gold') : '';
    sheet(prem() ? 'Premium aktiv' : 'Premium-Pass', `<div class="bpgrand" style="--art:url('${seasonArt()}')"><h2 class="bptitle">${esc(String(PASS.name || 'Midnight Run'))}</h2></div>
      <p class="bpdesc">${prem() ? 'Die Premium-Reihe ist für diese Saison freigeschaltet.' : 'Erhalte Zugriff auf die Premium-Belohnungen dieser Saison. Das Freischalten überspringt keine Stufen.'}</p>
      ${prem() ? btn('close', 'Zurück', 'gray') : `${buy}${c.IOS_APP ? '' : btn('code', 'Geschenkcode', 'gray')}${!buy && c.IOS_APP ? '<p class="bpdesc">Premium ist gerade nicht verfügbar.</p>' : ''}`}`);
  }
  function bonusSheet() {
    const open = P.bonusOpen(save), bp = bonusProgress();
    sheet('Bonus-Kiste', `<div class="bpfocus"><div class="bpviz big">${art(2)}</div><strong class="gold">+${fmt(PASS.bonusCr)} Münzen</strong></div>
      <p class="bpdesc">${isMax() ? `Du hast Stufe ${PASS.tiers} erreicht. Für je ${fmt(PASS.bonusEvery)} weitere XP bekommst du eine Bonus-Kiste.` : `Ab Stufe ${PASS.tiers} gibt es für je ${fmt(PASS.bonusEvery)} weitere XP eine Bonus-Kiste.`}</p>
      ${meter(bp / PASS.bonusEvery)}<div class="bprow"><b>${fmt(bp)} / ${fmt(PASS.bonusEvery)} XP</b><span>${fmt(PASS.bonusEvery - bp)} XP fehlen</span></div>
      ${open ? btn('claimBonus', `Bonus-Kiste${open > 1 ? `n ×${open}` : ''} abholen`, 'gold') : btn('tab:1', 'Zu den Missionen')}`);
  }
  function boostSheet(k) {
    const b = BOOSTS[k], s = st(), has = s.boosts[k] > 0, on = s.active[k] > 0;
    const links = REWARDS.map((pair, j) => pair.map((r, t) => ((r.t === 'boost' && r.k === k) || (r.t === 'multi' && r.list.some((x) => x.t === 'boost' && x.k === k)) ? `<button type="button" data-a="go:${j + 1}">${art(BOOST_ART[k] ?? 8)}<span>Stufe ${j + 1} · ${t ? 'Premium' : 'Gratis'}</span><em>${claimed(j + 1, t) ? 'abgeholt' : state(j + 1, t) === 'take' ? 'abholbar' : ''}</em>${I('arr')}</button>` : '')).join('')).join('');
    sheet(esc(b.name), `<div class="bpfocus"><div class="bpviz big">${art(BOOST_ART[k] ?? 8)}</div><strong>${esc(b.desc)}</strong></div>
      ${b.unfair ? `<p class="bpdesc warn">${I('info')}Mit diesem Boost zählt ${b.runs === 1 ? 'die nächste Fahrt' : `jede der nächsten ${b.runs} Fahrten`} nicht für die Bestenliste.</p>` : ''}
      ${k === 'chance' ? '<p class="bpdesc">Die Zweite Chance ist ein Pass-Boost. Das Herz, das du auf der Strecke einsammelst, ist davon unabhängig.</p>' : ''}
      ${has ? btn(`activate:${k}`, b.unfair ? 'Trotzdem aktivieren' : 'Aktivieren', 'gold') : on ? `<p class="bpok">${I('check')}Aktiv · noch ${s.active[k]} ${s.active[k] === 1 ? 'Fahrt' : 'Fahrten'}</p>` : ''}
      <h3 class="bphead">Fundorte</h3><div class="bplinks">${links || '<p class="bpdesc">In dieser Saison nicht im Pass.</p>'}</div>`);
  }

  // ------------------------------------------------------------ Aktionen
  async function collect(i, t, b) {
    if (busy || state(i, t) !== 'take') return;
    busy = true;
    const r = c.claim(i, t ? 'p' : 'f');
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
      const res = await c.reveal({ img: carK && c.carImg(carK), brand: vi ? esc(vi.brandName) : '', name: esc(vi ? vi.model : c.labelOfR(r)), sub: carK ? `Stufe ${i} · jetzt in deiner Garage` : `Stufe ${i}`,
        rarity: c.RN[rar], color: c.RC[rar], icon: c.svg(c.iconOfR(r), 64), garage: !!carK });
      busy = false;
      if (res === 'garage') { c.showGarage(carK); return; }
    }
    busy = false;
    rerender();
    toast(`Abgeholt · ${item(r).name}`);
  }
  function act(key, b) {
    const [a, k, l] = key.split(':'), i = Number(k), t = Number(l);
    switch (a) {
      case 'close': return closeSheet();
      case 'tab': { const pane = $('.bppane'); if (pane) tabScroll[tab] = pane.scrollTop; closeSheet(); if (tab === i) return; tab = i; sound.play('tap', { gain: 0.3 }); still = false; c.rerender(); return; }
      case 'period': week = !!i; return rerender();
      case 'range': return sheet('Stufe auswählen', `<div class="bpgrid">${REWARDS.map((_, n) => `<button type="button" data-a="go:${n + 1}" class="${n + 1 === lvOf().lvl ? 'active' : n < lvOf().lvl ? 'earned' : 'locked'}">${n + 1}</button>`).join('')}</div>`);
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
      case 'detail': sound.play('tap', { gain: 0.3 }); return detail(i, t);
      case 'collect': return collect(i, t, b);
      case 'horn': { const hk = hornOf(reward(...curDetail)); if (hk) sound.play(c.hornSound(hk), { gain: 0.9 }); return; }
      case 'bonus': return bonusSheet();
      case 'claimBonus': {
        if (busy) return;
        busy = true;
        const got = c.claimBonus();
        busy = false;
        if (!got) return;
        const bx = (b || root).getBoundingClientRect();
        sound.play('coins'); c.burst(bx.left + bx.width / 2, bx.top + bx.height / 2, c.RC.leg, 18); c.flyUp(bx.left + bx.width / 2, bx.top, `+${fmt(got)} Münzen`, c.RC.leg);
        closeSheet(); rerender(); toast(`Bonus-Kiste · +${fmt(got)} Münzen`);
        return;
      }
      case 'skip': closeSheet(); if (isMax()) return bonusSheet(); return c.openShopTab('pass');
      case 'premium': return premiumSheet();
      case 'buyPremium': closeSheet(); return c.premiumOpen();
      case 'code': closeSheet(); return c.redeemDialog();
      case 'swap': {
        const m = P.missionsOf(save), d = P.defOf(m.daily[i]);
        return sheet('Mission tauschen', `<p class="bpdesc">„${esc(d.txt)}“ gegen eine neue Tagesmission tauschen? Der bisherige Fortschritt dieser Mission verfällt. Ein Tausch pro Tag.</p>${btn(`replace:${i}`, 'Mission tauschen')}${btn('close', 'Abbrechen', 'gray')}`);
      }
      case 'replace': if (c.swapDaily(i)) { closeSheet(); rerender(); toast('Neue Tagesmission'); } else closeSheet(); return;
      case 'boost': return boostSheet(k);
      case 'activate': if (busy) return; busy = true; { const okA = c.activateBoost(k); busy = false; if (okA) { sound.play('nitro', { gain: 0.35 }); closeSheet(); rerender(); toast(`${BOOSTS[k].name} aktiviert`); } } return;
      case 'title': { c.setTitle(k === 'off' ? null : k); rerender(); toast(k === 'off' ? 'Titel abgelegt' : `${TITLES[k]} ausgerüstet`); return; }
      default: return undefined;
    }
  }

  return {
    title: 'Battle Pass',
    body, bind,
    /** beim Öffnen über die Navigation: zur aktuellen Stufe bzw. offenen Belohnung springen */
    openFresh() { fresh = true; tab = 0; week = false; tabScroll.fill(0); },
    resize() { if (root && tab === 0 && Math.abs(root.clientWidth - lastWide) > 2) { lastWide = root.clientWidth; move(focus || 1, false); } },
  };
}
