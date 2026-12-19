// Diamanten-Shop im Spiel: Anzeige neben den Münzen, Reiter „Diamanten“ (kaufen, tauschen, Battle Pass)
// und „Stufen überspringen“ im Battle Pass. Ablauf und Prüfungen: src/shop.js.
import * as S from './shop.js?v=20261219185739';
import { REWARDS, PASS } from './pass-config.js?v=20261219185739';
import * as acc from './account.js?v=20261219185739';
import { ADS } from './config.js?v=20261219185739';
import { freeToday } from './ads.js?v=20261219185739';
import { writeSave } from './save.js?v=20261219185739';
import { earn } from './coins.js?v=20261219185739';

/** eisblauer Diamant (eigene Zeichnung) */
export function gem(size = 18, cls = '') {
  return `<img class="gem ${cls}" src="assets/menus/diamant.svg" width="${size}" height="${size}" alt="" aria-hidden="true" draggable="false">`;
}
/** Paketmotive (Vorlage Shop-Referenz) – Zuordnung über die Katalog-ID */
const MOTIF = { starter: '#9eeaff', turbo: '#438dff', nitro: '#be6aff', overdrive: '#ff932d', overdose: '#ff263e' };
const motifOf = (item) => { const k = String(item.id || '').replace(/^dia_/, ''); return MOTIF[k] ? { key: k, tone: MOTIF[k] } : null; };
const scene = (m) => `<span class="ho-scene"><img src="assets/menus/pakete/${m.key}.webp" draggable="false" alt=""><i></i></span>`;
const meter = (n) => `<span aria-hidden="true" class="ho-meter">${[1, 2, 3, 4, 5].map((i) => `<i${i <= n ? ' class="ho-full"' : ''}></i>`).join('')}</span>`;
const quantity = (n) => `<span class="ho-quantity">${gem(20, 'ho-gem')}<strong>${Math.round(n).toLocaleString('de-DE')}</strong><span>Diamanten</span></span>`;
const ico = {
  lock: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><rect x="4" y="10" width="16" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/></svg>',
  both: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="m5 5 6 7-6 7m9-14 6 7-6 7"/></svg>',
  close: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M5 5l14 14M5 19 19 5"/></svg>',
  driver: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><path d="M21 13c0-6-4-10-10-10C6 3 2 8 2 14l2 6 11 1 7-4-1-4Z"/><path d="M20 9h-8l-3 3 4 3h8M5 17l3 1"/></svg>',
};
/** Münzstapel für die Tauschzeilen (Höhe 1–4) */
const coinStack = (h) => `<i class="coinStack h${h}" aria-hidden="true"><b></b><b></b><b></b></i>`;
const dia = (n) => `${Math.round(n).toLocaleString('de-DE')}<span class="dun"> Diamanten</span>`;

export function createShopUI({ save, modal, closeModal, svg, esc, fmt, crTxt, sound, ads, accountDialog, openScreen, isOpen, refreshAll }) {
  let tab = 'kaufen', busy = false, note = '', adBusy = false;

  // Werbung: Gratis-Belohnung per Video (nur wenn die App Werbung kann), höchstens ADS.freePerDay am Tag
  function freeHTML() {
    if (!ads || !ads.available()) return '';
    const f = freeToday(save), gift = `${fmt(ADS.freeCoins)} Münzen + ${ADS.freeNitro} Nitro`;
    return `<div class="drows dfree"><button type="button" class="dsrow free" data-adfree ${f.left && !adBusy ? '' : 'disabled'}>
        <i class="dico" aria-hidden="true">${svg('gift', 22)}</i><span class="dsl">Gratis: ${gift}<small>${adBusy ? 'Video läuft …' : f.left ? `Video ansehen · noch ${f.left}× heute` : 'Für heute aufgebraucht – morgen wieder'}</small></span>
        <span class="dcost">${svg('play', 20)}</span></button></div>`;
  }
  async function watchFree() {
    if (adBusy || !freeToday(save).left) return;
    adBusy = true; note = ''; rerender();
    const ok = await ads.show().catch(() => false);
    adBusy = false;
    if (ok) {
      const f = freeToday(save);
      save.ads = { day: f.day, free: f.used + 1 };
      earn(save, 'ad_free', ADS.freeCoins);
      save.nitro = Math.min(999, (save.nitro || 0) + ADS.freeNitro);
      writeSave(save);
      note = `+${fmt(ADS.freeCoins)} Münzen und ${ADS.freeNitro} Nitro erhalten.`;
      sound.play('coins');
      refreshAll();
    } else note = 'Kein Video verfügbar oder abgebrochen – es gab nichts. Versuch es gleich noch einmal.';
    rerender();
  }

  const chip = (id) => `<button class="plate dchip pd-gems" id="${id}" aria-label="Diamanten: Shop öffnen">${gem(18, 'pd-gem')}<span class="dval">0</span><span class="dplus pd-add" aria-hidden="true">+</span></button>`;
  function paintChips() {
    const st = S.state();
    document.querySelectorAll('.dchip .dval').forEach((e) => { e.textContent = st.diamonds == null ? '–' : fmt(st.diamonds); });
  }

  function msgOf(err, r = {}) {
    return ({
      auth: 'Bitte melde dich mit deinem Spielkonto an.',
      offline: 'Keine Verbindung zum Shop. Es wurde nichts gebucht.',
      server: 'Der Shop ist auf dem Server noch nicht eingerichtet.',
      funds: `Dir fehlen ${fmt(r.missing || 0)} Diamanten.`,
      changed: 'Preis oder Angebot hat sich geändert. Es wurde nichts gebucht – bitte neu prüfen.',
      season: 'Die Saison hat gewechselt oder ist beendet. Es wurde nichts gebucht.',
      max: 'Du hast die letzte Stufe schon erreicht.',
      range: 'So viele Stufen sind nicht mehr übrig. Es wurde nichts gebucht.',
      cancel: 'Kauf abgebrochen. Es wurde nichts abgebucht.',
      pending: 'Die Zahlung wird noch geprüft. Die Diamanten kommen, sobald sie bestätigt ist.',
      closed: 'Käufe sind noch nicht freigeschaltet.',
      native: 'Käufe gehen nur in der App aus dem App Store oder von Google Play.',
      platform: 'Käufe sind hier nicht möglich.',
      store: 'Der Store hat den Kauf nicht abgeschlossen.',
      owned: 'Du hast den Premium-Pass schon.',
      player: 'Dein Online-Profil fehlt noch. Öffne einmal die Bestenliste, dann klappt es.',
      profil: 'Leg zuerst ein Fahrerprofil mit Namen an. Der Premium-Pass gehört zu deinem Profil. Es wurde nichts gebucht.',
      off: 'Der Premium-Pass ist gerade nicht im Shop.',
      verify: 'Der Kauf konnte noch nicht bestätigt werden. Er wird beim nächsten Start erneut geprüft.',
    })[err] || 'Das hat nicht geklappt. Es wurde nichts gebucht.';
  }
  const rerender = () => { if (isOpen('diamanten')) openScreen('diamanten'); };

  // ---------------------------------------------------------------- Reiter
  function headHTML() {
    const st = S.state();
    const bal = st.diamonds == null ? '–' : fmt(st.diamonds);
    const guest = !acc.user();
    const pend = (st.orders || []).filter((o) => o.status === 'pending' && Date.now() - Date.parse(o.at) < 86400000);
    return `<div class="dhead dwallet">
        <button class="dbal" data-dt="kaufen" aria-label="Diamanten kaufen">${gem(24)}<b>${bal}</b><span>Diamanten</span><span class="dplus pd-add" aria-hidden="true">+</span></button>
        <span class="dcoins"><b>${fmt(save.coins)}</b><span class="cru">Münzen</span></span>
      </div>
      ${guest ? `<button class="carbtn wide dlogin" data-login>Anmelden</button>` : ''}
      ${guest ? '<p class="dnote">Diamanten gehören zu deinem Spielkonto. Melde dich an, um sie zu kaufen oder auszugeben.</p>' : ''}
      ${st.status === 'offline' || st.status === 'server' ? `<p class="dnote warn">${msgOf(st.status)}</p>` : ''}
      ${pend.length ? `<p class="dnote">${svg('clock', 16)} Zahlung wird geprüft (${pend.length}). Die Diamanten erscheinen nach der Bestätigung.</p>` : ''}
      ${note ? `<p class="dnote ok">${note}</p>` : ''}
      ${freeHTML()}
      <div class="dtabs" role="tablist">
        ${[['kaufen', 'Diamanten kaufen'], ['tauschen', 'Münzen tauschen'], ['pass', 'Battle Pass']].map(([k, n]) =>
          `<button role="tab" data-dt="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${n}</button>`).join('')}
      </div>`;
  }
  function buyHTML() {
    const bs = S.buyState(), packs = S.catalog().items.filter((i) => i.kind === 'diamonds'), best = S.bestValue();
    const rows = packs.map((p, i) => {
      const pr = S.priceOf(p), m = motifOf(p) || { key: 'starter', tone: MOTIF.starter };
      const on = bs.ok && (pr || bs.via === 'web');
      const label = !bs.ok ? (bs.why === 'closed' ? 'Noch nicht freigeschaltet' : 'Nicht verfügbar')
        : bs.via === 'web' ? 'Im Webshop kaufen' : pr ? 'Kaufen' : 'Preis lädt …';
      return `<button type="button" class="ho-card ho-${m.key}" data-buy="${p.id}" ${on ? '' : 'disabled'}
          aria-label="${esc(p.name)}, ${fmt(p.diamonds)} Diamanten, ${pr ? esc(pr.text) : 'Preis nicht verfügbar'} – ${label}">
          <span class="ho-inner"><span class="ho-cardhead"><span class="ho-title">${esc(p.name)}</span>${meter(Math.min(5, i + 1))}</span>
          ${scene(m)}${quantity(p.diamonds)}
          <span class="ho-price"><span>${pr ? esc(pr.text) : '–'}</span><small>${label}</small></span>
          ${best === p.id && bs.ok ? '<span class="ho-best">Bester Stückpreis</span>' : ''}</span></button>`;
    }).join('');
    const info = S.PLATFORM === 'web'
      ? 'Kauf mit echtem Geld im Webshop auf highwayoverdose.com. Die Diamanten erscheinen danach automatisch im Spiel.'
      : 'Kauf mit echtem Geld über deinen Store. Es gilt der dort angezeigte Preis.';
    return `<p class="dsub">${svg('cart', 16)} ${info}${bs.test ? ' <b class="dtest">Testmodus · keine echte Zahlung</b>' : ''}</p><div class="ho-skin ho-app dpacks"><div class="ho-grid">${rows}</div></div>
      <p class="dfine">Diamanten verfallen nicht, auch nicht beim Saisonwechsel. Keine Auszahlung, kein Rücktausch, kein Handel zwischen Spielern.</p>`;
  }
  function exchangeHTML() {
    const have = S.diamonds();
    return `<p class="dsub">${gem(16)} Ausgabe aus deinem Diamanten-Guthaben – kein Echtgeld.</p>
      <div class="drows">${S.catalog().exchange.map((e, i) => `<button type="button" class="dsrow coins" data-ex="${e.id}" ${acc.user() ? '' : 'disabled'}>
          ${coinStack(i + 1)}<span class="dsl">${fmt(e.coins)} Münzen<small>${have >= e.diamonds ? 'Tauschen' : 'Ansehen'}</small></span>
          <span class="dcost">${gem(18)}${fmt(e.diamonds)}</span></button>`).join('')}</div>`;
  }
  function passHTML() {
    const { lvl, left, offers } = S.skipOffers();
    let body;
    if (!S.seasonActive()) body = '<p class="dnote">Gerade läuft keine Saison. Stufen können nicht gekauft werden.</p>';
    else if (left <= 0) body = '<p class="dnote">Du hast die letzte Stufe erreicht.</p>';
    else body = offers.map((o) => `<button type="button" class="dsrow steps" data-skip="${o.tiers}" data-cost="${o.cost}" ${acc.user() ? '' : 'disabled'}>
          <i class="dico" aria-hidden="true">${o.end ? '»' : `+${o.tiers}`}</i><span class="dsl">${o.end ? 'Bis zum Ende' : `${o.tiers} ${o.tiers === 1 ? 'Stufe' : 'Stufen'}`}<small>Stufe ${lvl} → ${lvl + o.tiers}</small></span>
          <span class="dcost">${gem(18)}${fmt(o.cost)}</span></button>`).join('');
    const pi = S.premiumItem(), hasPrem = (save.pass && save.pass.premium) === (S.catalog().season && S.catalog().season.id);
    const prem = pi && S.seasonActive() ? (hasPrem
      ? `<div class="dsrow premium done"><i class="dico" aria-hidden="true">${svg('star', 22)}</i><span class="dsl">Premium-Pass<small>Schon freigeschaltet</small></span></div>`
      : `<button type="button" class="dsrow premium" data-prem ${acc.user() ? '' : 'disabled'}><i class="dico" aria-hidden="true">${svg('star', 22)}</i>
          <span class="dsl">Premium-Pass<small>Diese Saison</small></span><span class="dcost">${gem(18)}${fmt(pi.dia_price)}</span></button>`) : '';
    return `<p class="dsub">${gem(16)} Ausgabe aus deinem Diamanten-Guthaben – kein Echtgeld. Du bist auf Stufe ${lvl} von ${PASS.tiers}.</p><div class="drows">${prem}${body}</div>
      <p class="dfine">Stufen schalten die Belohnungen frei, die du dann wie gewohnt abholst. Premium-Belohnungen gibt es nur mit dem Premium-Pass – ein Stufenkauf schaltet ihn nicht frei.</p>`;
  }
  const screen = {
    title: 'Diamanten',
    body() { return `<div class="scroll dshop">${headHTML()}<div class="dbody">${tab === 'kaufen' ? buyHTML() : tab === 'tauschen' ? exchangeHTML() : passHTML()}</div></div>`; },
    bind(body) {
      body.querySelectorAll('[data-dt]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.dt; note = ''; sound.play('tap', { gain: 0.35 }); rerender(); }));
      const lg = body.querySelector('[data-login]');
      if (lg) lg.addEventListener('click', () => accountDialog('login'));
      body.querySelectorAll('[data-buy]').forEach((b) => b.addEventListener('click', () => confirmBuy(S.catalog().items.find((i) => i.id === b.dataset.buy))));
      body.querySelectorAll('[data-ex]').forEach((b) => b.addEventListener('click', () => confirmExchange(S.catalog().exchange.find((e) => e.id === b.dataset.ex))));
      const pb = body.querySelector('[data-prem]');
      if (pb) pb.addEventListener('click', confirmPremium);
      body.querySelectorAll('[data-skip]').forEach((b) => b.addEventListener('click', () => confirmSkip(Number(b.dataset.skip), Number(b.dataset.cost))));
      const fr = body.querySelector('[data-adfree]');
      if (fr) fr.addEventListener('click', () => { sound.play('tap', { gain: 0.35 }); watchFree(); });
    },
  };

  // ---------------------------------------------------------------- Bestätigungen
  /** zu wenig Guthaben: Fehlbetrag und freiwilliger Weg zu den Paketen – nie ein automatischer Kauf */
  function shortHTML(cost) {
    const have = S.diamonds();
    return `<dl><dt>Kosten</dt><dd>${dia(cost)}</dd><dt>Dein Guthaben</dt><dd>${dia(have)}</dd></dl>
      <p class="tuinfo"><b>Dir fehlen ${dia(cost - have)}.</b></p>
      <button class="carbtn wide go" data-topacks>Zu den Diamant-Paketen</button><button class="carbtn wide" data-close>Abbrechen</button>`;
  }
  function bindShort(m) {
    const t = m.querySelector('[data-topacks]');
    if (t) t.addEventListener('click', () => { closeModal(); tab = 'kaufen'; openScreen('diamanten'); });
  }
  async function run(m, fn, done) {
    if (busy) return;
    busy = true;
    m.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    const btn = m.querySelector('[data-ok]');
    if (btn) btn.textContent = 'Wird gebucht …';
    const r = await fn();
    busy = false;
    if (r.ok) { closeModal(); note = done(r); sound.play('coins', { gain: 0.7 }); refreshAll(); rerender(); return; }
    const box = m.querySelector('.derr');
    if (box) box.textContent = msgOf(r.err, r);
    m.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    if (btn) btn.textContent = 'Erneut versuchen';
    if (r.err === 'changed' || r.err === 'season' || r.err === 'range' || r.err === 'max') {
      await S.loadCatalog(); refreshAll();
      if (btn) { btn.disabled = true; btn.textContent = 'Neue Vorschau nötig'; }
    }
  }

  function confirmExchange(e) {
    if (!e) return;
    const have = S.diamonds();
    if (have < e.diamonds) { modal(`<div class="gift dconf coins"><h3>Münzen tauschen</h3>${shortHTML(e.diamonds)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf coins"><h3>Münzen tauschen</h3>
        <dl><dt>Du bekommst</dt><dd>${crTxt(e.coins)}</dd><dt>Kosten</dt><dd>${dia(e.diamonds)}</dd>
          <dt>Diamanten danach</dt><dd>${dia(have - e.diamonds)}</dd><dt>Münzen danach</dt><dd>${crTxt(save.coins + e.coins)}</dd></dl>
        <p class="dfine">Ausgabe aus deinem Guthaben. Kein Rücktausch.</p><p class="derr" role="status"></p>
        <button class="carbtn buy wide" data-ok>${gem(16)} ${fmt(e.diamonds)} Diamanten tauschen</button><button class="carbtn wide" data-close>Abbrechen</button></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.exchange(e), () => `${fmt(e.coins)} Münzen gutgeschrieben.`)));
  }

  /** Stufen-Vorschau: aktuelle Stufe, Zielstufe, betroffene Belohnungen, Preis, Restguthaben */
  function confirmSkip(tiers, cost) {
    const { lvl, offers } = S.skipOffers();
    const o = offers.find((x) => x.tiers === tiers && x.cost === cost);
    if (!o) { note = ''; rerender(); return; }
    const have = S.diamonds(), to = lvl + tiers, prem = (save.pass && save.pass.premium) === (S.catalog().season && S.catalog().season.id);
    const rw = [];
    for (let t = lvl + 1; t <= to; t++) {
      const [f, p] = REWARDS[t - 1];
      rw.push(`<li><b>${t}</b><span>${esc(rewardName(f))}</span><span class="${prem ? '' : 'lk'}">${prem ? '' : svg('lock', 12)}${esc(rewardName(p))}</span></li>`);
    }
    if (have < cost) { modal(`<div class="gift dconf steps"><h3>Stufen überspringen</h3><p>Stufe ${lvl} ${svg('right', 14)} Stufe ${to}</p>${shortHTML(cost)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf steps"><h3>Stufen überspringen</h3>
        <dl><dt>Aktuelle Stufe</dt><dd>${lvl}</dd><dt>Zielstufe</dt><dd>${to}</dd><dt>Preis</dt><dd>${dia(cost)}</dd>
          <dt>Diamanten danach</dt><dd>${dia(have - cost)}</dd></dl>
        <p class="dsub">Diese Belohnungen werden abholbar${prem ? '' : ' (Premium nur mit Premium-Pass)'}:</p>
        <ul class="drw"><li class="h"><b>Stufe</b><span>Gratis</span><span>Premium</span></li>${rw.join('')}</ul>
        <p class="dfine">Dein Fortschritt innerhalb der Stufe bleibt erhalten. Fahrerlevel und Bestenliste ändern sich nicht.</p><p class="derr" role="status"></p>
        <button class="carbtn buy wide" data-ok>${gem(16)} ${fmt(cost)} Diamanten ausgeben</button><button class="carbtn wide" data-close>Abbrechen</button></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => {
      // Stufe, Saison und Preis direkt vor dem Buchen erneut prüfen
      const now = S.skipOffers();
      if (now.lvl !== lvl || !now.offers.some((x) => x.tiers === tiers && x.cost === cost)) { closeModal(); confirmSkip(tiers, cost); return; }
      run(m, () => S.skip(tiers, cost, lvl), () => `Stufe ${to} erreicht. Hol dir deine Belohnungen im Battle Pass.`);
    }));
  }
  function confirmPremium() {
    const pi = S.premiumItem(); if (!pi) return;
    const have = S.diamonds(), cost = pi.dia_price;
    if (have < cost) { modal(`<div class="gift dconf premium"><h3>Premium-Pass</h3>${shortHTML(cost)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf premium"><h3>Premium freischalten</h3>
        <dl><dt>Premium-Pass</dt><dd>Diese Saison</dd><dt>Saison</dt><dd>${esc((S.catalog().season && S.catalog().season.id) || '')}</dd><dt>Preis</dt><dd>${dia(cost)}</dd><dt>Diamanten danach</dt><dd>${dia(have - cost)}</dd></dl>
        <p class="dfine">Schaltet die Premium-Reihe dieser Saison frei, auch für schon erreichte Stufen. Gilt nur für die laufende Saison.</p><p class="derr" role="status"></p>
        <button class="carbtn buy wide" data-ok>${gem(16)} ${fmt(cost)} Diamanten ausgeben</button><button class="carbtn wide" data-close>Abbrechen</button></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.buyPremium(), () => 'Premium-Pass freigeschaltet. Hol dir deine Premium-Belohnungen im Battle Pass.')));
  }
  function rewardName(r) {
    if (!r) return '';
    if (r.t === 'multi') return r.list.map(rewardName).join(' + ');
    return r.t === 'cr' ? `${r.n.toLocaleString('de-DE')} Münzen` : r.t === 'car' ? 'Auto' : r.t === 'boost' ? 'Boost' : r.t === 'title' ? 'Titel'
      : r.t === 'banner' ? 'Banner' : r.t === 'frame' ? 'Rahmen' : r.name || 'Belohnung';
  }

  function confirmBuy(item) {
    if (!item) return;
    const bs = S.buyState();
    if (!bs.ok) { modal(`<div class="gift dconf"><h3>${esc(item.name)}</h3><p>${msgOf(bs.why)}</p><button class="carbtn wide" data-close>OK</button></div>`); return; }
    if (bs.via !== 'web' && !acc.user()) { accountDialog('login', 'Melde dich an, damit die Diamanten deinem Spielkonto gehören.'); return; }
    const pr = S.priceOf(item), m = motifOf(item) || { key: 'starter', tone: MOTIF.starter };
    const who = (save.profile && save.profile.name) || (acc.user() && acc.user().email) || 'Gast';
    modal(`<div class="gift dconf dpkg ho-skin"><div class="ho-modal ho-detail ho-${m.key}">
        <div class="ho-top"><span class="ho-kicker"><i></i>Diamantpaket</span><button type="button" class="ho-close" data-close aria-label="Schließen">${ico.close}</button></div>
        <div class="ho-current"><h2 id="ho-name">${esc(item.name)}</h2>${scene(m)}${quantity(item.diamonds)}</div>
        <div class="ho-check"><span class="ho-recipient"><span class="ho-id">${ico.driver}</span><span><small>Fahrer</small><b class="ho-user">${esc(who)}</b></span></span>
          <span class="ho-total"><small>Gesamtpreis</small><b>${pr ? esc(pr.text) : '–'}</b></span></div>
        <p class="ho-fine">${svg('cart', 14)} Kauf mit echtem Geld${pr ? ` · ${esc(pr.text)}` : ''}${bs.test ? ' · <b class="dtest">Testmodus</b>' : ''}<br>
          ${bs.via === 'web' ? 'Der Kauf läuft im Webshop. Melde dich dort mit demselben Spielkonto an.' : 'Der Store zeigt dir den endgültigen Preis und fragt nach deiner Bestätigung.'}</p>
        <div class="ho-foot"><button type="button" class="ho-continue" data-ok>${ico.lock}<span>${bs.via === 'web' ? 'Webshop öffnen' : 'Weiter zum Store'}</span>${ico.both}</button>
          <button type="button" class="ho-cancel" data-close>Abbrechen</button></div>
        <p class="derr ho-message" role="status"></p></div></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.buy(item), (r) => (r.web ? 'Webshop geöffnet. Nach dem Kauf erscheinen die Diamanten hier.' : `${fmt(r.added)} Diamanten gutgeschrieben.`))));
  }

  /** Knopf im Battle Pass */
  const premiumOpen = () => { tab = 'pass'; note = ''; openScreen('diamanten'); };
  const passButton = () => `<button class="pskip pd-skip" id="pskip">${gem(20)}<span><b>Stufen überspringen</b><small>Mit Diamanten · ab ${fmt(Math.min(...S.catalog().skip.map((s) => s.diamonds)))}</small></span></button>`;
  function bindPass(body) {
    const b = body.querySelector('#pskip');
    if (b) b.addEventListener('click', () => { tab = 'pass'; note = ''; openScreen('diamanten'); });
  }
  function bindChips(root) {
    root.querySelectorAll('.dchip').forEach((c) => { if (c.dataset.b) return; c.dataset.b = '1'; c.addEventListener('click', () => { tab = 'kaufen'; note = ''; sound.play('tap', { gain: 0.35 }); openScreen('diamanten'); }); });
    paintChips();
  }
  S.onShop(() => {
    paintChips();
    const got = S.takeApplied();
    if (got.length && !busy) {
      const coins = got.filter((g) => g.kind === 'coins').reduce((a, g) => a + g.amount, 0);
      const tiers = got.filter((g) => g.kind === 'pass_xp').reduce((a, g) => a + ((g.detail && g.detail.tiers) || 0), 0);
      note = [coins ? `${fmt(coins)} Münzen` : '', tiers ? `${tiers} Battle-Pass-${tiers === 1 ? 'Stufe' : 'Stufen'}` : ''].filter(Boolean).join(' und ') + (coins || tiers ? ' aus dem Shop übernommen.' : '');
      refreshAll();
    }
    rerender();
  });
  return { screen, chip, bindChips, passButton, bindPass, paintChips, premiumOpen, premiumPrice: () => (S.premiumItem() ? S.premiumItem().dia_price : null) };
}
