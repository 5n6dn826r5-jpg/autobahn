// Shop im Spiel: Reiter „Münzen“ (Diamanten tauschen), „Diamanten“ (Pakete), „Nitro“ (Kanister für Münzen), „Battle Pass“
// und „Stufen überspringen“ im Battle Pass. Ablauf und Prüfungen: src/shop.js.
import * as S from './shop.js?v=20261229224714';
import { passOf, rewardText } from './pass.js?v=20261229224714';
import { REWARDS, PASS, verbinde } from './pass-config.js?v=20261229224714';
import * as acc from './account.js?v=20261229224714';
import { ADS, NITRO } from './config.js?v=20261229224714';
import { freeToday, countAd } from './ads.js?v=20261229224714';
import { writeSave } from './save.js?v=20261229224714';
import { earn } from './coins.js?v=20261229224714';
import { NITRO_PREIS } from './preise.js?v=20261229224714';
import { zahle } from './kauf.js?v=20261229224714';
import { vehicleInfo } from './marken.js?v=20261229224714';
import { BANNERS, FRAMES } from './cosmetics.js?v=20261229224714';
import { reduced } from './passfx.js?v=20261229224714';
import { t, th, roh, zahl, beiWechsel } from './i18n.js?v=20261229224714';

/** eisblauer Diamant (eigene Zeichnung) */
export function gem(size = 18, cls = '') {
  return `<img class="gem ${cls}" src="assets/menus/diamant.svg" width="${size}" height="${size}" alt="" aria-hidden="true" draggable="false">`;
}
/** Paketmotive (Vorlage Shop-Referenz) – Zuordnung über die Katalog-ID */
const MOTIF = { starter: '#9eeaff', turbo: '#438dff', nitro: '#be6aff', overdrive: '#ff932d', overdose: '#ff263e' };
const motifOf = (item) => { const k = String(item.id || '').replace(/^dia_/, ''); return MOTIF[k] ? { key: k, tone: MOTIF[k] } : null; };
const scene = (m) => `<span class="ho-scene"><img src="assets/menus/pakete/${m.key}.webp" draggable="false" alt=""><i></i></span>`;
const meter = (n) => `<span aria-hidden="true" class="ho-meter">${[1, 2, 3, 4, 5].map((i) => `<i${i <= n ? ' class="ho-full"' : ''}></i>`).join('')}</span>`;
const quantity = (n) => `<span class="ho-quantity">${gem(20, 'ho-gem')}<strong>${zahl(n)}</strong><span data-t="crash.rewards.diamonds" data-t-n="${Number(n)}">${th('crash.rewards.diamonds', { count: n })}</span></span>`;
const ico = {
  lock: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>',
  both: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="m5 5 6 7-6 7m9-14 6 7-6 7"/></svg>',
  close: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M5 5l14 14M5 19 19 5"/></svg>',
  driver: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M21 13c0-6-4-10-10-10C6 3 2 8 2 14l2 6 11 1 7-4-1-4Z"/><path d="M20 9h-8l-3 3 4 3h8M5 17l3 1"/></svg>',
};
/** Münzstapel für die Tauschzeilen (Höhe 1–4) */
const coinStack = (h) => `<i class="coinStack h${h}" aria-hidden="true"><b></b><b></b><b></b></i>`;
// {open}…{close} im Text umschließen das Wort „Diamanten“ (eigene Farbe), die Zahl steht davor oder danach
const DUN = { open: roh('<span class="dun">'), close: roh('</span>') };
const dia = (n) => th('shop.amount.diamonds', { count: Math.round(n), ...DUN });
/** Fehlercodes aus shop.js und vom Server → Text */
const FEHLER = {
  auth: 'shop.error.auth', offline: 'shop.error.offline', server: 'shop.error.server', funds: 'shop.error.funds', changed: 'shop.error.changed',
  season: 'shop.error.season', max: 'shop.error.max', range: 'shop.error.range', level: 'shop.error.level', cancel: 'shop.error.cancel',
  pending: 'shop.error.pending', closed: 'shop.error.closed', native: 'shop.error.native', platform: 'shop.error.platform', store: 'shop.error.store',
  owned: 'shop.error.owned', player: 'shop.error.player', profil: 'shop.error.profile', off: 'shop.error.off', verify: 'shop.error.verify',
};

export function createShopUI({ save, modal, closeModal, svg, esc, crTxt, sound, ads, onWallet, accountDialog, openScreen, isOpen, refreshAll }) {
  let tab = 'kaufen', busy = false, note = null, adBusy = false;          // note: Funktion, die den Hinweis als HTML liefert (stimmt so auch nach einem Sprachwechsel)

  // Werbung: Gratis-Belohnung per Video (nur wenn die App Werbung kann), höchstens ADS.freePerDay am Tag
  function freeHTML() {
    if (!ads || !ads.available()) return '';
    const f = freeToday(save), x = freeToday(save, 'xp'), w = freeToday(save, 'wheel');
    const xpOn = (passOf(save).active.xp || 0) > 0;
    const row = (attr, ok, ico, title, sub) => `<button type="button" class="dsrow free" ${attr} ${ok && !adBusy ? '' : 'disabled'}>
        <i class="dico" aria-hidden="true">${svg(ico, 22)}</i><span class="dsl">${title}<small>${adBusy ? th('shop.video.running') : sub}</small></span>
        <span class="dcost">${svg('play', 20)}</span></button>`;
    return `<div class="drows dfree">
      ${row('data-adfree', f.left, 'gift', th('shop.free.gift', { coins: ADS.freeCoins, nitro: ADS.freeNitro }), f.left ? th('shop.free.giftLeft', { left: f.left }) : th('shop.free.usedUp'))}
      ${row('data-adxp', x.left && !xpOn, 'flame', th('shop.free.xp'), xpOn ? th('shop.free.xpActive') : x.left ? th('shop.free.xpLeft', { left: x.left }) : th('shop.free.usedUp'))}
      ${row('data-adwheel', w.left, 'star', th('shop.free.wheel'), w.left ? th('shop.free.wheelText') : th('shop.free.wheelUsed'))}
    </div>`;
  }
  /** Video zeigen; true nur, wenn die Belohnung verdient wurde */
  async function watch() {
    adBusy = true; note = null; rerender();
    const ok = await ads.show().catch(() => false);
    adBusy = false;
    if (!ok) { note = () => th('shop.video.noReward'); rerender(); }
    return ok;
  }
  async function watchFree() {
    if (adBusy || !freeToday(save).left) return;
    if (!(await watch())) return;
    countAd(save, 'free');
    earn(save, 'ad_free', ADS.freeCoins);
    save.nitro = Math.min(999, (save.nitro || 0) + ADS.freeNitro);
    writeSave(save);
    note = () => th('shop.free.giftReceived', { coins: ADS.freeCoins, nitro: ADS.freeNitro });
    sound.play('coins'); refreshAll(); rerender();
  }
  async function watchXp() {
    if (adBusy || !freeToday(save, 'xp').left) return;
    if (!(await watch())) return;
    countAd(save, 'xp');
    const p = passOf(save); p.active.xp = Math.max(1, p.active.xp || 0);   // eine Fahrt mit doppelten XP
    writeSave(save);
    note = () => th('shop.free.xpReceived');
    sound.play('coins'); refreshAll(); rerender();
  }
  // Glücksrad: Preis wird sofort gutgeschrieben, danach dreht das Rad zum gewonnenen Feld
  const WCOL = ['#e5383b', '#22252b', '#c9a227', '#22252b', '#e5383b', '#22252b', '#c9a227', '#2b2f36'];
  const prizeTxt = (z) => z.t === 'coins' ? t('common.amount.coins', { count: z.n }) : z.t === 'nitro' ? t('common.amount.nitro', { count: z.n }) : t('shop.wheel.prizeBoost');
  function wheelSVG() {
    const W = ADS.wheel, n = W.length, seg = 360 / n;
    const pt = (a, r) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)];
    return W.map((z, i) => {
      const [x1, y1] = pt(i * seg, 96), [x2, y2] = pt((i + 1) * seg, 96), [tx, ty] = pt((i + 0.5) * seg, 62);
      const lab = z.t === 'coins' ? zahl(z.n) : z.t === 'nitro' ? th('shop.wheel.fieldNitro', { n: z.n }) : th('shop.wheel.fieldXp');
      return `<path d="M100 100 L${x1.toFixed(2)} ${y1.toFixed(2)} A96 96 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z" fill="${WCOL[i % WCOL.length]}" stroke="#0a0b0d" stroke-width="1.5"/>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${((i + 0.5) * seg).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})" text-anchor="middle" dominant-baseline="middle" class="wtx">${lab}</text>`;
    }).join('');
  }
  function openWheel() {
    if (adBusy) return;
    modal(`<div class="gift wheelbox"><h3>${th('shop.wheel.title')}</h3>
      <div class="wheel"><svg viewBox="0 0 200 200" class="wdisc" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="#0a0b0d"/>${wheelSVG()}<circle cx="100" cy="100" r="14" fill="#0a0b0d" stroke="#fff" stroke-width="2"/></svg><i class="wptr" aria-hidden="true"></i></div>
      <p class="gdesc" id="wmsg" role="status">${freeToday(save, 'wheel').left ? th('shop.wheel.rule') : th('shop.wheel.used')}</p>
      <button class="carbtn go wide" id="wspin" ${freeToday(save, 'wheel').left ? '' : 'disabled'}>${svg('play', 18)}${th('shop.wheel.spin')}</button>
      <button class="carbtn wide" data-close>${th('common.close')}</button></div>`, (m) => {
      const btn = m.querySelector('#wspin'), msg = m.querySelector('#wmsg'), disc = m.querySelector('.wdisc');
      btn.addEventListener('click', async () => {
        if (adBusy || !freeToday(save, 'wheel').left) return;
        btn.disabled = true; msg.textContent = t('shop.video.running');
        adBusy = true;
        const ok = await ads.show().catch(() => false);
        adBusy = false;
        if (!ok) { msg.textContent = t('shop.video.unavailable'); btn.disabled = false; return; }
        const W = ADS.wheel, tot = W.reduce((a, z) => a + z.w, 0);
        let r = Math.random() * tot, i = 0;
        while (r >= W[i].w && i < W.length - 1) { r -= W[i].w; i++; }
        const z = W[i];
        countAd(save, 'wheel');
        if (z.t === 'coins') earn(save, 'ad_wheel', z.n);
        else if (z.t === 'nitro') save.nitro = Math.min(999, (save.nitro || 0) + z.n);
        else { const p = passOf(save); p.boosts.xp = (p.boosts.xp || 0) + z.n; }
        writeSave(save); refreshAll();
        const seg = 360 / W.length, jitter = (Math.random() - 0.5) * seg * 0.6;
        const ruhig = reduced();             // reduzierte Bewegung: Feld steht sofort, ohne Drehung
        disc.style.transition = ruhig ? 'none' : 'transform 4.2s cubic-bezier(.12,.7,.08,1)';
        disc.style.transform = `rotate(${5 * 360 - (i + 0.5) * seg + jitter}deg)`;
        msg.textContent = t('shop.wheel.spinning');
        sound.play('tap', { gain: 0.4 });
        setTimeout(() => { msg.innerHTML = th(z.t === 'xpboost' ? 'shop.wheel.wonBoost' : 'shop.wheel.won', { prize: () => prizeTxt(z) }); sound.play('coins'); btn.hidden = true; rerender(); }, ruhig ? 300 : 4300);
      });
    });
  }

  const chip = (id) => `<button class="plate dchip pd-gems" id="${id}" aria-label="${th('shop.chip.aria')}">${gem(18, 'pd-gem')}<span class="dval">0</span><span class="dplus pd-add" aria-hidden="true">+</span></button>`;
  function paintChips() {
    const st = S.state();
    document.querySelectorAll('.dchip .dval').forEach((e) => { e.textContent = st.diamonds == null ? '–' : zahl(st.diamonds); });
    document.querySelectorAll('.dchip').forEach((e) => e.setAttribute('aria-label', t('shop.chip.aria')));
    if (onWallet) onWallet();
  }

  /** Meldung zu einem Fehlercode; text = t (textContent) oder th (HTML) */
  const msgOf = (err, r = {}, text = th) => text(err === 'offline' && r.unklar ? 'shop.error.offlineUnclear' : FEHLER[err] || 'shop.error.unknown', { count: r.missing || 0 });
  // keep: Reiterwechsel/Kauf ohne Sprung nach oben (Scrollstand je Reiter)
  const rerender = () => { if (isOpen('diamanten')) openScreen('diamanten'); };

  // ---------------------------------------------------------------- Reiter (Vorlage HO-Nitro-Shop: Münzen, Diamanten, Nitro, Battle Pass)
  const TABS = [['tauschen', 'common.currency.coins'], ['kaufen', 'common.currency.diamonds'], ['nitro', 'common.currency.nitro'], ['pass', 'shop.name.battlePass']];
  const shopScroll = {};
  // Atlas-Felder wie im Battle Pass: 0 Münzstapel (rewards.webp), 7 Nitro, 10 Diamant (streckenboni.png), 4 Titelmedaille
  const art = (k, cls = '') => `<i aria-hidden="true" class="sha${k >= 6 ? ' it' : ''} ${cls}" style="--x:${(k % 3) * 50}%;--y:${k % 6 >= 3 ? 100 : 0}%"></i>`;
  const amt = (k, n) => `<span class="shamt">${art(k)}${zahl(n)}</span>`;
  function noticesHTML() {
    const st = S.state();
    const guest = !acc.user();
    const pend = (st.orders || []).filter((o) => o.status === 'pending' && Date.now() - Date.parse(o.at) < 86400000);
    const needAcc = tab !== 'nitro';
    const weg = needAcc && (st.status === 'offline' || st.status === 'server');
    return `${guest && needAcc ? `<div class="dacc"><p><b>${th('shop.account.title')}</b><small>${th('shop.account.text')}</small></p><button class="carbtn go dlogin" data-login>${th('shop.account.login')}</button></div>` : ''}
      ${weg ? `<div class="dacc warn" role="status"><p><b>${th('shop.offline.title')}</b><small>${msgOf(st.status)}</small></p><button class="carbtn" data-retry>${th('common.retry')}</button></div>` : ''}
      ${needAcc && !guest && st.status === 'loading' && st.diamonds == null ? `<p class="dnote" role="status">${th('shop.balance.loading')}</p>` : ''}
      ${pend.length ? `<p class="dnote">${svg('clock', 16)} ${th('shop.pending.payments', { count: pend.length })}</p>` : ''}
      ${note ? `<p class="dnote ok">${note()}</p>` : ''}`;
  }
  function heroHTML() {
    if (tab === 'tauschen') return `<div class="shhero gold"><small>${th('shop.hero.exchange')}</small><h2>${th('common.currency.coins')}<span>.</span></h2>${art(0, 'big')}</div>`;
    if (tab === 'kaufen') return `<div class="shhero cyan"><small>${S.PLATFORM === 'web' ? th('shop.hero.webshop') : th('shop.hero.store')}</small><h2>${th('common.currency.diamonds')}<span>.</span></h2>${art(10, 'big')}</div>`;
    if (tab === 'nitro') return `<div class="shhero blue"><small>${th('shop.hero.nitro')}</small><h2>${th('common.currency.nitro')}<span>.</span></h2><p>${th('shop.hero.nitroText')}</p></div>`;
    const si = S.catalog().season, no = String((si && si.id) || 'S1').replace(/\D/g, '').padStart(2, '0');
    const w = String(PASS.name || t('shop.name.battlePass')).split(' ');
    return `<div class="shhero purple"><small>${th('shop.hero.season', { no })}</small><h2>${esc(w[0])}${w.length > 1 ? `<br>${esc(w.slice(1).join(' '))}` : ''}<span>.</span></h2></div>`;
  }
  function exchangeHTML() {
    const have = S.diamonds(), on = !!acc.user(), liste = S.catalog().exchange;
    if (!liste.length) return leer(th('shop.exchange.none'));
    // Mengenvorteil gegenüber dem kleinsten Tausch, abgerundet – nichts Festes, nur was die Zahlen hergeben
    const klein = liste.reduce((a, b) => (b.diamonds < a.diamonds ? b : a)), kurs = (e) => e.coins / e.diamonds;
    const mehr = (e) => Math.floor((kurs(e) / kurs(klein) - 1) * 100 + 1e-9);
    return `<h3 class="shh">${th('shop.exchange.choose')}</h3><div class="shrows">${liste.map((e) => `<button type="button" class="shrow" data-ex="${e.id}" ${on ? '' : 'disabled'}
        aria-label="${th(have >= e.diamonds ? 'shop.exchange.aria' : 'shop.exchange.ariaShort', { coins: e.coins, diamonds: e.diamonds })}">${art(0)}<span class="shgrow">${th('common.amount.coins', { count: e.coins })}${mehr(e) > 0 ? `<small>${th('shop.exchange.bonus', { percent: mehr(e) })}</small>` : ''}</span><span class="shtag">${amt(10, e.diamonds)}</span></button>`).join('')}</div>
      <p class="shnote">${svg('info', 16)}${th('shop.exchange.info')}</p>`;
  }
  const leer = (html) => `<p class="dnote" role="status">${html}</p>`;
  /** Preis als Funktion, damit seine Schreibweise beim Sprachwechsel mitgeht */
  const preisText = (item, pr) => () => (S.priceOf(item) || pr).text;
  function buyHTML() {
    const bs = S.buyState(), packs = S.catalog().items.filter((i) => i.kind === 'diamonds'), best = S.bestValue();
    if (!packs.length) return leer(th('shop.pack.none'));
    const rows = packs.map((p) => {
      const pr = S.priceOf(p);
      const on = bs.ok && (pr || bs.via === 'web');
      const label = !bs.ok ? (bs.why === 'closed' ? 'shop.pack.statusClosed' : 'shop.pack.statusUnavailable')
        : bs.via === 'web' ? 'shop.pack.statusWeb' : pr ? 'shop.pack.statusBuy' : 'shop.pack.statusLoading';
      // Preis je 100 Diamanten nur im Web (dort steht der Preis fest), „bester Stückpreis“ nur beim günstigsten Paket
      const je = pr && pr.value > 0 && S.PLATFORM === 'web' ? { unit: () => S.euro(Math.round(pr.value * 10000 / p.diamonds)).replace(/\s/g, '\u00a0') } : null;
      const sub = best === p.id ? (je ? 'shop.pack.subUnitBest' : 'shop.pack.subBest') : je ? 'shop.pack.subUnit' : 'shop.pack.sub';
      return `<button type="button" class="shrow" data-buy="${p.id}" ${on ? '' : 'disabled'} aria-label="${th('shop.pack.aria', { name: p.name, count: p.diamonds, price: pr ? preisText(p, pr) : () => t('shop.pack.noPrice'), status: () => t(label) })}">
          ${art(10)}<span class="shgrow">${th('common.amount.diamonds', { count: p.diamonds })}<small>${th(sub, { name: p.name, ...je })}</small></span>
          <span class="shtag">${pr ? esc(pr.text) : '–'}${on ? svg('right', 14) : ''}</span></button>`;
    }).join('');
    const info = S.PLATFORM === 'web'
      ? th('shop.pack.infoWeb')
      : th('shop.pack.infoStore');
    return `<h3 class="shh">${th('shop.pack.heading')}</h3>${bs.ok ? '' : `<p class="dnote">${msgOf(bs.why)}</p>`}${bs.test ? `<p class="dnote test"><b class="dtest">${th('shop.test.badge')}</b> ${th('shop.test.text')}</p>` : ''}<div class="shrows">${rows}</div>
      <p class="shnote">${svg('cart', 16)}${info}</p>
      <p class="dfine">${th('shop.pack.terms')}</p>`;
  }
  function passHTML() {
    const { lvl, left, offers } = S.skipOffers();
    const on = !!acc.user(), eins = offers.find((o) => o.tiers === 1);
    const spar = (o) => (eins && o.tiers > 1 ? Math.floor((1 - o.cost / (o.tiers * eins.cost)) * 100 + 1e-9) : 0);
    let body;
    if (!S.seasonActive()) body = `<p class="dnote">${th('shop.skip.noSeason')}</p>`;
    else if (left <= 0) body = `<p class="dnote">${th('shop.skip.done')}</p>`;
    else body = `<div class="shrows">${offers.map((o) => `<button type="button" class="shrow" data-skip="${o.tiers}" data-cost="${o.cost}" ${on ? '' : 'disabled'}>
          <span class="shgrow">${o.end ? th('shop.skip.toEnd') : th('shop.skip.tiers', { count: o.tiers })}<small>${th(spar(o) > 0 ? 'shop.skip.fromToSaving' : 'shop.skip.fromTo', { from: lvl, to: lvl + o.tiers, percent: spar(o) })}</small></span>
          <span class="shtag">${amt(10, o.cost)}</span></button>`).join('')}</div>`;
    const pi = S.premiumItem(), hasPrem = (save.pass && save.pass.premium) === (S.catalog().season && S.catalog().season.id);
    const prem = pi && S.seasonActive() ? (hasPrem
      ? `<div class="shunlock done">${art(4)}<span class="shgrow">${th('shop.premium.name')}<small>${th('shop.premium.unlocked')}</small></span>${svg('check', 20)}</div>`
      : `<button type="button" class="shunlock" data-prem ${on ? '' : 'disabled'}>${art(4)}<span class="shgrow">${th('shop.premium.name')}<small>${th('shop.premium.thisSeason')}</small></span>${amt(10, pi.dia_price)}</button>`) : '';
    return `${prem}<h3 class="shh">${th('shop.skip.title')}</h3>${body}
      <p class="dfine">${th('shop.skip.info', { level: lvl, tiers: PASS.tiers })}</p>`;
  }
  // ---------------------------------------------------------------- Nitro (Münzen, gemeinsamer Vorrat save.nitro)
  const NITRO_MAX = 999;                         // Obergrenze des Spielstands (save.js)
  const nitroOffers = () => [{ n: 1, price: NITRO_PREIS.einzeln }, { n: NITRO_PREIS.pack, price: NITRO_PREIS.packPreis }];
  const nitroSaving = () => Math.floor((1 - NITRO_PREIS.packPreis / (NITRO_PREIS.pack * NITRO_PREIS.einzeln)) * 100);
  const bottles = (n) => (n === 1 ? art(7) : `<span class="shbundle">${art(7).repeat(5)}</span>`);
  function nitroHTML() {
    const sm = NITRO.scoreMult, smTxt = sm === 2 ? th('shop.nitro.double') : th('shop.nitro.multi', { n: sm });
    const sv = nitroSaving();
    return `<h3 class="shh">${th('shop.nitro.choose')}</h3><div class="shoffers">${nitroOffers().map((o, i) => `<button type="button" class="shpack${i ? ' large' : ''}" data-nitro="${i}"
        aria-label="${th('shop.nitro.aria', { count: o.n, price: o.price, each: Math.round(o.price / o.n) })}">
        ${i && sv > 0 ? `<span class="shribbon">${th('shop.nitro.saving', { percent: sv })}</span>` : ''}<span class="shviz">${bottles(o.n)}</span>
        <strong>${th('shop.nitro.cans', { count: o.n })}</strong><small>${th('shop.nitro.each', { count: Math.round(o.price / o.n) })}</small><span class="shprice">${amt(6, o.price)}</span></button>`).join('')}</div>
      <div class="shinfo">${svg('bolt', 26)}<div><b>${smTxt}</b><p>${sm === 2 ? th('shop.nitro.infoDouble') : th('shop.nitro.infoMulti', { n: sm })}</p></div></div>`;
  }
  function body() {
    const content = tab === 'tauschen' ? exchangeHTML() : tab === 'kaufen' ? buyHTML() : tab === 'nitro' ? nitroHTML() : passHTML();
    const free = freeHTML();
    return `<div class="shp t-${tab}">
      <nav class="shtabs" role="tablist">${TABS.map(([k, n]) => `<button type="button" role="tab" data-dt="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${th(n)}</button>`).join('')}</nav>
      <div class="shpane dshop">${heroHTML()}<div class="shsec">${noticesHTML()}${content}${free ? `<h3 class="shh">${th('shop.free.heading')}</h3>${free}` : ''}</div></div>
      <div class="shov" hidden><section class="shsheet" role="dialog" aria-modal="true" aria-labelledby="shsh"></section></div>
      <div class="shtoast" role="status" hidden></div></div>`;
  }
  let root = null, toastT = null, lastFocus = null;
  const $r = (q) => root && root.querySelector(q);
  function toast(t) { const n = $r('.shtoast'); if (!n) return; clearTimeout(toastT); n.innerHTML = t; n.hidden = false; toastT = setTimeout(() => { n.hidden = true; }, 2200); }
  function sheet(title, html, bindFn) {
    const ov = $r('.shov'), sh = $r('.shsheet');
    if (!ov) return;
    if (ov.hidden) lastFocus = document.activeElement;
    ov.hidden = false; $r('.shpane').inert = true; $r('.shtabs').inert = true;
    sh.innerHTML = `<div class="shsh"><h3 id="shsh">${title}</h3><button type="button" class="shclose" data-sx aria-label="${th('common.close')}">${ico.close}</button></div>${html}`;
    sh.querySelectorAll('[data-sx]').forEach((b) => b.addEventListener('click', closeSheet));
    if (bindFn) bindFn(sh);
    sh.scrollTop = 0; sh.querySelector('.shclose').focus({ preventScroll: true });
  }
  function closeSheet() {
    const ov = $r('.shov'); if (!ov || ov.hidden) return;
    ov.hidden = true; $r('.shsheet').innerHTML = ''; $r('.shpane').inert = false; $r('.shtabs').inert = false;
    if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    lastFocus = null;
  }
  const line = (label, k, from, to) => `<div class="shline"><span>${label}</span><b>${art(k)}${zahl(from)}${svg('right', 13)}<em>${zahl(to)}</em></b></div>`;
  /** Bestätigung von unten: Anzahl, Nitro und Münzen vorher/nachher; nichts wird gebucht, bevor „Kaufen“ gedrückt ist */
  function nitroSheet(i, hinweis = '') {
    const o = nitroOffers()[i]; if (!o) return;
    const have = Math.max(0, save.nitro || 0), coins = Math.max(0, Math.round(save.coins || 0));
    if (have + o.n > NITRO_MAX) {
      const free = Math.max(0, NITRO_MAX - have);
      sheet(th('shop.nitro.fullTitle'), `<div class="shpile">${bottles(o.n)}</div><h2 class="shbig">${th('shop.nitro.plusCans', { count: o.n })}</h2>
        <p class="shp2">${th(free ? 'shop.nitro.partText' : 'shop.nitro.fullText', { max: NITRO_MAX, have, free })}</p>
        <button type="button" class="shcta gray" data-sx>${th('common.back')}</button>`);
      return;
    }
    if (coins < o.price) {
      sheet(th('shop.nitro.shortTitle'), `<div class="shpile">${bottles(o.n)}</div><h2 class="shbig">${th('shop.nitro.plusCans', { count: o.n })}</h2>
        ${line(th('common.currency.coins'), 6, coins, coins)}<p class="shp2">${th('shop.nitro.shortText', { cost: o.price, missing: o.price - coins })}</p>
        <button type="button" class="shcta" data-toswap>${th('shop.exchange.title')}</button><button type="button" class="shcta gray" data-sx>${th('common.cancel')}</button>`,
      (sh) => sh.querySelector('[data-toswap]').addEventListener('click', () => { closeSheet(); tab = 'tauschen'; note = null; rerender(true); }));
      return;
    }
    sheet(th('shop.nitro.buyTitle'), `<div class="shpile">${bottles(o.n)}</div><h2 class="shbig">${th('shop.nitro.plusCans', { count: o.n })}</h2>
      ${line(th('common.currency.nitro'), 7, have, have + o.n)}${line(th('common.currency.coins'), 6, coins, coins - o.price)}<p class="derr" role="status">${hinweis}</p>
      <button type="button" class="shcta" data-buynitro>${th('shop.nitro.buyFor', { price: () => roh(amt(6, o.price)) })}</button><button type="button" class="shcta gray" data-sx>${th('common.cancel')}</button>`,
    (sh) => sh.querySelector('[data-buynitro]').addEventListener('click', (e) => buyNitro(i, e.currentTarget, o.price)));
  }
  function buyNitro(i, btn, gezeigt) {
    if (busy) return;
    busy = true;
    if (btn) btn.disabled = true;
    const o = nitroOffers()[i], have = Math.max(0, save.nitro || 0);
    // direkt vor dem Abbuchen erneut prüfen: Platz und Münzen – sonst nichts buchen
    if (!o || have + o.n > NITRO_MAX || (save.coins || 0) < o.price) { busy = false; nitroSheet(i); return; }
    const r = zahle(save, `nitro:${o.n}`, gezeigt);
    if (!r.ok) { busy = false; nitroSheet(i, r.err === 'preis' ? th('buy.error.priceChanged') : r.err === 'version' ? th('buy.version.short') : ''); return; }
    save.nitro = have + o.n;
    writeSave(save);
    sound.play('coins');
    busy = false;
    closeSheet();
    refreshAll();
    rerender(true);
    toast(`${svg('check', 18)} ${th('shop.nitro.added', { count: o.n })}`);
  }
  const screen = {
    get title() { return t('shop.title'); },
    body,
    bind(el) {
      root = el.querySelector('.shp');
      // Sprachwechsel (ui.js): still neu zeichnen, ohne Ton und ohne Serverabfrage. Ein offenes Blatt stellt i18n.js an Ort und Stelle um
      el._neuText = () => {
        if (!root.querySelector('.shov').hidden) return;
        const i = [...el.querySelectorAll('button')].indexOf(document.activeElement);
        el.innerHTML = body(); screen.bind(el);
        if (i >= 0) el.querySelectorAll('button')[i]?.focus({ preventScroll: true });
      };
      const pane = root.querySelector('.shpane');
      pane.scrollTop = shopScroll[tab] || 0;
      pane.addEventListener('scroll', () => { shopScroll[tab] = pane.scrollTop; }, { passive: true });
      root.querySelector('.shov').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });
      root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.querySelector('.shov').hidden) { e.preventDefault(); e.stopPropagation(); closeSheet(); } });
      root.querySelectorAll('[data-dt]').forEach((b) => b.addEventListener('click', () => { if (tab === b.dataset.dt) return; tab = b.dataset.dt; note = null; sound.play('tap', { gain: 0.35 }); rerender(true); }));
      const lg = root.querySelector('[data-login]');
      if (lg) lg.addEventListener('click', () => accountDialog('login'));
      const rt = root.querySelector('[data-retry]');
      if (rt) rt.addEventListener('click', async () => { rt.disabled = true; rt.textContent = t('common.loading'); await S.loadCatalog().catch(() => {}); await S.refresh().catch(() => {}); rerender(); });
      root.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => confirmBuy(S.catalog().items.find((i) => i.id === b.dataset.buy))));
      root.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => confirmExchange(S.catalog().exchange.find((e) => e.id === b.dataset.ex))));
      root.querySelectorAll('[data-nitro]').forEach((b) => b.addEventListener('click', () => { sound.play('tap', { gain: 0.35 }); nitroSheet(Number(b.dataset.nitro)); }));
      const pb = root.querySelector('[data-prem]');
      if (pb) pb.addEventListener('click', confirmPremium);
      root.querySelectorAll('[data-skip]').forEach((b) => b.addEventListener('click', () => confirmSkip(Number(b.dataset.skip), Number(b.dataset.cost))));
      const fr = root.querySelector('[data-adfree]');
      if (fr) fr.addEventListener('click', () => { sound.play('tap', { gain: 0.35 }); watchFree(); });
      const fx = root.querySelector('[data-adxp]');
      if (fx) fx.addEventListener('click', () => { sound.play('tap', { gain: 0.35 }); watchXp(); });
      const fw = root.querySelector('[data-adwheel]');
      if (fw) fw.addEventListener('click', () => { sound.play('tap', { gain: 0.35 }); openWheel(); });
    },
  };

  // ---------------------------------------------------------------- Bestätigungen
  /** zu wenig Guthaben: Fehlbetrag und freiwilliger Weg zu den Paketen – nie ein automatischer Kauf */
  function shortHTML(cost) {
    const have = S.diamonds();
    return `<dl><dt>${th('shop.label.cost')}</dt><dd>${dia(cost)}</dd><dt>${th('shop.label.balance')}</dt><dd>${dia(have)}</dd></dl>
      <p class="tuinfo">${th('shop.short.missing', { count: Math.round(cost - have), ...DUN })}</p>
      <button class="carbtn wide go" data-topacks>${th('shop.short.toPacks')}</button><button class="carbtn wide" data-close>${th('common.cancel')}</button>`;
  }
  function bindShort(m) {
    const b = m.querySelector('[data-topacks]');
    if (b) b.addEventListener('click', () => { closeModal(); tab = 'kaufen'; openScreen('diamanten'); });
  }
  async function run(m, fn, done) {
    if (busy) return;
    busy = true;
    m.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const btn = m.querySelector('[data-ok]');
    if (btn) btn.textContent = t('shop.action.booking');
    const r = await fn();
    busy = false;
    const da = m.contains(btn) && m.closest('#modal')?.classList.contains('show');      // Fenster inzwischen zu: Ergebnis auf der Shopseite zeigen
    if (!r.ok && !da) { note = () => msgOf(r.err, r); if (/^(changed|season|range|max)$/.test(r.err)) await S.loadCatalog(); refreshAll(); rerender(); return; }
    if (r.ok) { if (da) closeModal(); note = done(r); sound.play('coins', { gain: 0.7 }); refreshAll(); rerender(); return; }
    const box = m.querySelector('.derr');
    if (box) box.textContent = msgOf(r.err, r, t);
    m.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    if (btn) btn.textContent = t('common.retry');
    if (r.err === 'changed' || r.err === 'season' || r.err === 'range' || r.err === 'max') {
      await S.loadCatalog(); refreshAll();
      if (btn) { btn.disabled = true; btn.textContent = t('shop.action.newPreview'); }
    }
  }

  function confirmExchange(e) {
    if (!e) return;
    const have = S.diamonds();
    if (have < e.diamonds) { modal(`<div class="gift dconf coins"><h3>${th('shop.exchange.title')}</h3>${shortHTML(e.diamonds)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf coins"><h3>${th('shop.exchange.title')}</h3>
        <dl><dt>${th('shop.label.receive')}</dt><dd>${crTxt(e.coins)}</dd><dt>${th('shop.label.cost')}</dt><dd>${dia(e.diamonds)}</dd>
          <dt>${th('shop.label.diamondsAfter')}</dt><dd>${dia(have - e.diamonds)}</dd><dt>${th('shop.label.coinsAfter')}</dt><dd>${crTxt(save.coins + e.coins)}</dd></dl>
        <p class="dfine">${th('shop.exchange.terms')}</p><p class="derr" role="status"></p>
        <button class="carbtn buy wide" data-ok>${gem(16)} ${th('shop.exchange.confirm', { count: e.diamonds })}</button><button class="carbtn wide" data-close>${th('common.cancel')}</button></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.exchange(e), () => () => th('shop.exchange.done', { count: e.coins }))));
  }

  /** Stufen-Vorschau: aktuelle Stufe, Zielstufe, betroffene Belohnungen, Preis, Restguthaben */
  function confirmSkip(tiers, cost) {
    const { lvl, offers } = S.skipOffers();
    const o = offers.find((x) => x.tiers === tiers && x.cost === cost);
    if (!o) { note = null; rerender(); return; }
    const have = S.diamonds(), to = lvl + tiers, prem = (save.pass && save.pass.premium) === (S.catalog().season && S.catalog().season.id);
    const rw = [];
    for (let n = lvl + 1; n <= to; n++) {
      const [f, p] = REWARDS[n - 1];
      rw.push(`<li><b>${n}</b><span>${esc(rewardName(f))}</span><span class="${prem ? '' : 'lk'}">${prem ? '' : svg('lock', 12)}${esc(rewardName(p))}</span></li>`);
    }
    const liste = `<p class="dsub">${th(prem ? 'shop.skip.rewards' : 'shop.skip.rewardsNoPremium')}</p>
        <ul class="drw"><li class="h"><b>${th('shop.skip.colTier')}</b><span>${th('shop.skip.colFree')}</span><span>${th('shop.skip.colPremium')}</span></li>${rw.join('')}</ul>`;
    if (have < cost) { modal(`<div class="gift dconf steps"><h3>${th('shop.skip.title')}</h3><dl><dt>${th('shop.skip.current')}</dt><dd>${lvl}</dd><dt>${th('shop.skip.target')}</dt><dd>${to}</dd></dl>${liste}${shortHTML(cost)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf steps"><h3>${th('shop.skip.title')}</h3>
        <dl><dt>${th('shop.skip.current')}</dt><dd>${lvl}</dd><dt>${th('shop.skip.target')}</dt><dd>${to}</dd><dt>${th('buy.label.price')}</dt><dd>${dia(cost)}</dd>
          <dt>${th('shop.label.diamondsAfter')}</dt><dd>${dia(have - cost)}</dd></dl>
        ${liste}
        <p class="dfine">${th('shop.skip.terms')}</p><p class="derr" role="status"></p>
        <button class="carbtn buy wide" data-ok>${gem(16)} ${th('shop.action.spend', { count: cost })}</button><button class="carbtn wide" data-close>${th('common.cancel')}</button></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => {
      // Stufe, Saison und Preis direkt vor dem Buchen erneut prüfen
      const now = S.skipOffers();
      if (now.lvl !== lvl || !now.offers.some((x) => x.tiers === tiers && x.cost === cost)) { closeModal(); confirmSkip(tiers, cost); return; }
      run(m, () => S.skip(tiers, cost, lvl), () => () => th('shop.skip.reached', { level: to }));
    }));
  }
  function confirmPremium() {
    const pi = S.premiumItem(); if (!pi) return;
    const have = S.diamonds(), cost = pi.dia_price;
    if (have < cost) { modal(`<div class="gift dconf premium"><h3>${th('shop.premium.name')}</h3>${shortHTML(cost)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf premium"><h3>${th('shop.premium.unlock')}</h3>
        <dl><dt>${th('shop.premium.name')}</dt><dd>${th('shop.premium.thisSeason')}</dd><dt>${th('shop.label.season')}</dt><dd>${esc((S.catalog().season && S.catalog().season.id) || '')}</dd><dt>${th('buy.label.price')}</dt><dd>${dia(cost)}</dd><dt>${th('shop.label.diamondsAfter')}</dt><dd>${dia(have - cost)}</dd></dl>
        <p class="dfine">${th('shop.premium.terms')}</p><p class="derr" role="status"></p>
        <button class="carbtn buy wide" data-ok>${gem(16)} ${th('shop.action.spend', { count: cost })}</button><button class="carbtn wide" data-close>${th('common.cancel')}</button></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.buyPremium(cost), () => () => th('shop.premium.done'))));
  }
  /** Name einer Belohnung als reiner Text */
  function rewardName(r) {
    if (!r) return '';
    if (r.t === 'multi') return verbinde('pass.reward.both', r.list, rewardName);
    const aus = (l, mitName, ohne) => { const x = l.find((b) => b.key === r.k); return x ? t(mitName, { name: () => x.name }) : t(ohne); };
    return r.t === 'cr' ? t('common.amount.coins', { count: r.n }) : r.t === 'car' ? vehicleInfo(r.k).name
      : r.t === 'banner' ? aus(BANNERS, 'shop.reward.bannerNamed', 'shop.reward.banner') : r.t === 'frame' ? aus(FRAMES, 'shop.reward.frameNamed', 'shop.reward.frame') : r.name || rewardText(r) || t('shop.reward.other');
  }

  function confirmBuy(item) {
    if (!item) return;
    const bs = S.buyState();
    if (!bs.ok) { modal(`<div class="gift dconf"><h3 translate="no">${esc(item.name)}</h3><p>${msgOf(bs.why)}</p><button class="carbtn wide" data-close>${th('common.ok')}</button></div>`); return; }
    if (bs.via !== 'web' && !acc.user()) { accountDialog('login', th('shop.account.beforeBuy')); return; }
    const pr = S.priceOf(item), m = motifOf(item) || { key: 'starter', tone: MOTIF.starter };
    const geldText = pr ? th('shop.pack.realMoneyPrice', { price: preisText(item, pr) }) : th('shop.pack.realMoney');
    const who = (save.profile && save.profile.name) || (acc.user() && acc.user().email) || '';
    modal(`<div class="gift dconf dpkg ho-skin"><div class="ho-modal ho-detail ho-${m.key}">
        <div class="ho-top"><span class="ho-kicker"><i></i>${th('shop.pack.kicker')}</span><button type="button" class="ho-close" data-close aria-label="${th('common.close')}">${ico.close}</button></div>
        <div class="ho-current"><h2 id="ho-name" translate="no">${esc(item.name)}</h2>${scene(m)}${quantity(item.diamonds)}</div>
        <div class="ho-check"><span class="ho-recipient"><span class="ho-id">${ico.driver}</span><span><small>${th('shop.pack.driver')}</small><b class="ho-user"${who ? ` translate="no">${esc(who)}` : `>${th('shop.pack.guest')}`}</b></span></span>
          <span class="ho-total"><small>${th('shop.pack.total')}</small><b>${pr ? esc(pr.text) : '–'}</b></span></div>
        <p class="ho-fine">${svg('cart', 14)} ${bs.test ? `<span>${geldText}</span> · <b class="dtest">${th('shop.test.badge')}</b>` : geldText}<br>
          ${bs.via === 'web' ? th('shop.pack.viaWeb') : th('shop.pack.viaStore')}</p>
        <div class="ho-foot"><button type="button" class="ho-continue" data-ok>${ico.lock}<span>${bs.via === 'web' ? th('shop.pack.openWeb') : th('shop.pack.openStore')}</span>${ico.both}</button>
          <button type="button" class="ho-cancel" data-close>${th('common.cancel')}</button></div>
        <p class="derr ho-message" role="status"></p></div></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.buy(item), (r) => () => (r.web ? th('shop.pack.webOpened') : th('shop.pack.done', { count: r.added })))));
  }

  /** Knopf im Battle Pass */
  const premiumOpen = () => { tab = 'pass'; note = null; openScreen('diamanten'); };
  const passButton = () => `<button class="pskip pd-skip" id="pskip">${gem(20)}<span><b>${th('shop.skip.title')}</b><small>${th('shop.skip.from', { n: Math.min(...S.catalog().skip.map((s) => s.diamonds)) })}</small></span></button>`;
  function bindPass(body) {
    const b = body.querySelector('#pskip');
    if (b) b.addEventListener('click', () => { tab = 'pass'; note = null; openScreen('diamanten'); });
  }
  function bindChips(root) {
    root.querySelectorAll('.dchip').forEach((c) => { if (c.dataset.b) return; c.dataset.b = '1'; c.addEventListener('click', () => { tab = 'kaufen'; note = null; sound.play('tap', { gain: 0.35 }); openScreen('diamanten'); }); });
    paintChips();
  }
  S.onShop(() => {
    paintChips();
    const got = S.takeApplied();
    if (got.length && !busy) {
      const coins = got.filter((g) => g.kind === 'coins').reduce((a, g) => a + g.amount, 0);
      const tiers = got.filter((g) => g.kind === 'pass_xp').reduce((a, g) => a + ((g.detail && g.detail.tiers) || 0), 0);
      note = coins || tiers ? () => th(coins && tiers ? 'shop.grant.both' : coins ? 'shop.grant.coins' : 'shop.grant.tiers', { coins, tiers }) : null;
      refreshAll();
    }
    rerender();
  });
  beiWechsel(() => paintChips());          // Zahl und Name der Guthabenknöpfe
  /** Shop direkt in einem Reiter öffnen (kaufen | tauschen | pass) – derselbe Shop, keine Zwischenseite */
  const openTab = (t) => { tab = TABS.some(([k]) => k === t) ? t : 'kaufen'; note = null; openScreen('diamanten'); };
  return { screen, chip, bindChips, passButton, bindPass, paintChips, premiumOpen, openTab, diamonds: () => S.state().diamonds, premiumPrice: () => (S.premiumItem() ? S.premiumItem().dia_price : null) };
}
