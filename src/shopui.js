// Diamanten-Shop im Spiel: Anzeige neben den Münzen, Reiter „Diamanten“ (kaufen, tauschen, Battle Pass)
// und „Stufen überspringen“ im Battle Pass. Ablauf und Prüfungen: src/shop.js.
import * as S from './shop.js?v=20261218193823';
import { REWARDS, PASS } from './pass-config.js?v=20261218193823';
import * as acc from './account.js?v=20261218193823';

/** eisblauer Diamant (eigene Zeichnung) */
export function gem(size = 18, cls = '') {
  return `<svg class="gem ${cls}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">
    <path d="M6 3h12l4 6-10 12L2 9z" fill="#7FDBFF"/><path d="M2 9h20L12 21z" fill="#3FB8E8"/>
    <path d="M6 3l3 6h6l3-6z" fill="#C9F1FF"/><path d="M9 9l3 12 3-12z" fill="#5CCBF2"/>
    <path d="M6 3h12l4 6H2z" fill="none" stroke="#E9FBFF" stroke-width=".8" stroke-linejoin="round"/></svg>`;
}
/** Diamantstapel: Stufe 1–5 zeigt 1, 2, 3, 5, 8 Steine */
function stack(level) {
  const pos = [[[0, 0]], [[-9, 4], [8, 0]], [[-11, 6], [0, -2], [11, 6]], [[-12, 8], [0, 6], [12, 8], [-6, -4], [6, -5]],
    [[-15, 10], [-5, 9], [5, 10], [15, 9], [-10, -1], [0, -2], [10, -1], [0, -12]]][level - 1];
  const s = level < 4 ? 26 : 22;
  return `<span class="dstack l${level}">${pos.map(([x, y]) => `<i style="--x:${x}px;--y:${y}px">${gem(s)}</i>`).join('')}</span>`;
}
const dia = (n) => `${Math.round(n).toLocaleString('de-DE')}<span class="dun"> Diamanten</span>`;

export function createShopUI({ save, modal, closeModal, svg, esc, fmt, crTxt, sound, accountDialog, openScreen, isOpen, refreshAll }) {
  let tab = 'kaufen', busy = false, note = '';

  const chip = (id) => `<button class="plate dchip" id="${id}" aria-label="Diamanten: Shop öffnen">${gem(18)}<span class="dval">0</span><span class="dplus" aria-hidden="true">+</span></button>`;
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
    return `<div class="dhead">
        <div class="dbal">${gem(30)}<b>${bal}</b><span>Diamanten</span></div>
        ${guest ? `<button class="carbtn" data-login>Anmelden</button>` : ''}
      </div>
      ${guest ? '<p class="dnote">Diamanten gehören zu deinem Spielkonto. Melde dich an, um sie zu kaufen oder auszugeben.</p>' : ''}
      ${st.status === 'offline' || st.status === 'server' ? `<p class="dnote warn">${msgOf(st.status)}</p>` : ''}
      ${pend.length ? `<p class="dnote">${svg('clock', 16)} Zahlung wird geprüft (${pend.length}). Die Diamanten erscheinen nach der Bestätigung.</p>` : ''}
      ${note ? `<p class="dnote ok">${note}</p>` : ''}
      <div class="dtabs" role="tablist">
        ${[['kaufen', 'Diamanten kaufen'], ['tauschen', 'Münzen tauschen'], ['pass', 'Battle Pass']].map(([k, n]) =>
          `<button role="tab" data-dt="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${n}</button>`).join('')}
      </div>`;
  }
  function buyHTML() {
    const bs = S.buyState(), packs = S.catalog().items.filter((i) => i.kind === 'diamonds'), best = S.bestValue();
    const rows = packs.map((p, i) => {
      const pr = S.priceOf(p);
      const label = !bs.ok ? (bs.why === 'closed' ? 'Noch nicht freigeschaltet' : 'Nicht verfügbar')
        : bs.via === 'web' ? 'Im Webshop kaufen' : pr ? `Kaufen · ${esc(pr.text)}` : 'Preis lädt …';
      return `<div class="dpack">
          ${stack(i + 1)}
          <div class="dpi"><b>${esc(p.name)}</b><span>${dia(p.diamonds)}</span>${best === p.id ? '<em class="dbest">Bester Stückpreis</em>' : ''}</div>
          <div class="dpb"><span class="dprice">${pr ? esc(pr.text) : '–'}</span>
            <button class="carbtn buy money" data-buy="${p.id}" ${bs.ok && (pr || bs.via === 'web') ? '' : 'disabled'}>${label}</button></div>
        </div>`;
    }).join('');
    const info = S.PLATFORM === 'web'
      ? 'Kauf mit echtem Geld im Webshop auf highwayoverdose.com. Die Diamanten erscheinen danach automatisch im Spiel.'
      : 'Kauf mit echtem Geld über deinen Store. Es gilt der dort angezeigte Preis.';
    return `<p class="dsub">${svg('cart', 16)} ${info}${bs.test ? ' <b class="dtest">Testmodus · keine echte Zahlung</b>' : ''}</p><div class="dpacks">${rows}</div>
      <p class="dfine">Diamanten verfallen nicht, auch nicht beim Saisonwechsel. Keine Auszahlung, kein Rücktausch, kein Handel zwischen Spielern.</p>`;
  }
  function exchangeHTML() {
    const have = S.diamonds();
    return `<p class="dsub">${gem(16)} Ausgabe aus deinem Diamanten-Guthaben – kein Echtgeld.</p>
      <div class="dexs">${S.catalog().exchange.map((e) => `<div class="dex">
          <span class="dexl">${gem(20)}<b>${fmt(e.diamonds)}</b></span><span class="dexa">${svg('right', 18)}</span>
          <span class="dexr">${crTxt(e.coins)}</span>
          <button class="carbtn" data-ex="${e.id}" ${acc.user() ? '' : 'disabled'}>${have >= e.diamonds ? 'Tauschen' : 'Ansehen'}</button></div>`).join('')}</div>`;
  }
  function passHTML() {
    const { lvl, left, offers } = S.skipOffers();
    let body;
    if (!S.seasonActive()) body = '<p class="dnote">Gerade läuft keine Saison. Stufen können nicht gekauft werden.</p>';
    else if (left <= 0) body = '<p class="dnote">Du hast die letzte Stufe erreicht.</p>';
    else body = `<div class="dexs">${offers.map((o) => `<div class="dex">
          <span class="dexl">${o.end ? 'Bis zum Ende' : `${o.tiers} ${o.tiers === 1 ? 'Stufe' : 'Stufen'}`}</span>
          <span class="dexr">Stufe ${lvl} ${svg('right', 14)} ${lvl + o.tiers}</span>
          <button class="carbtn" data-skip="${o.tiers}" data-cost="${o.cost}" ${acc.user() ? '' : 'disabled'}>${gem(14)} ${fmt(o.cost)}</button></div>`).join('')}</div>`;
    const pi = S.premiumItem(), hasPrem = (save.pass && save.pass.premium) === (S.catalog().season && S.catalog().season.id);
    const prem = pi && S.seasonActive() ? `<div class="dex dprem"><span class="dexl">${svg('star', 18)} Premium-Pass</span><span class="dexr">${hasPrem ? 'Schon freigeschaltet' : 'Diese Saison'}</span><span></span>
      ${hasPrem ? '' : `<button class="carbtn" data-prem ${acc.user() ? '' : 'disabled'}>${gem(14)} ${fmt(pi.dia_price)}</button>`}</div>` : '';
    return `<p class="dsub">${gem(16)} Ausgabe aus deinem Diamanten-Guthaben – kein Echtgeld. Du bist auf Stufe ${lvl} von ${PASS.tiers}.</p>${prem}${body}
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
    },
  };

  // ---------------------------------------------------------------- Bestätigungen
  /** zu wenig Guthaben: Fehlbetrag und freiwilliger Weg zu den Paketen – nie ein automatischer Kauf */
  function shortHTML(cost) {
    const have = S.diamonds();
    return `<p class="tuinfo">Kosten ${dia(cost)}. Dein Guthaben: ${dia(have)}.<br><b>Dir fehlen ${dia(cost - have)}.</b></p>
      <button class="carbtn wide" data-topacks>Zu den Diamant-Paketen</button><button class="carbtn wide" data-close>Abbrechen</button>`;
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
    if (have < e.diamonds) { modal(`<div class="gift dconf"><h3>Münzen tauschen</h3>${shortHTML(e.diamonds)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf"><h3>Münzen tauschen</h3>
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
    if (have < cost) { modal(`<div class="gift dconf"><h3>Stufen überspringen</h3><p>Stufe ${lvl} ${svg('right', 14)} Stufe ${to}</p>${shortHTML(cost)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf"><h3>Stufen überspringen</h3>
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
    if (have < cost) { modal(`<div class="gift dconf"><h3>Premium-Pass</h3>${shortHTML(cost)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf"><h3>Premium-Pass</h3>
        <dl><dt>Saison</dt><dd>${esc((S.catalog().season && S.catalog().season.id) || '')}</dd><dt>Preis</dt><dd>${dia(cost)}</dd><dt>Diamanten danach</dt><dd>${dia(have - cost)}</dd></dl>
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
    const pr = S.priceOf(item);
    modal(`<div class="gift dconf"><h3>${esc(item.name)} kaufen</h3>
        <div class="dbuyart">${stack(S.catalog().items.filter((i) => i.kind === 'diamonds').indexOf(item) + 1)}<b>${dia(item.diamonds)}</b></div>
        <p class="dmoney">${svg('cart', 16)} Kauf mit echtem Geld${pr ? ` · ${esc(pr.text)}` : ''}${bs.test ? ' · <b class="dtest">Testmodus</b>' : ''}</p>
        <p class="dfine">${bs.via === 'web' ? 'Der Kauf läuft im Webshop. Melde dich dort mit demselben Spielkonto an.' : 'Der Store zeigt dir den endgültigen Preis und fragt nach deiner Bestätigung.'}</p>
        <p class="derr" role="status"></p>
        <button class="carbtn buy wide money" data-ok>${bs.via === 'web' ? 'Webshop öffnen' : 'Weiter zum Store'}</button><button class="carbtn wide" data-close>Abbrechen</button></div>`,
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.buy(item), (r) => (r.web ? 'Webshop geöffnet. Nach dem Kauf erscheinen die Diamanten hier.' : `${fmt(r.added)} Diamanten gutgeschrieben.`))));
  }

  /** Knopf im Battle Pass */
  const premiumOpen = () => { tab = 'pass'; note = ''; openScreen('diamanten'); };
  const passButton = () => `<button class="pskip" id="pskip">${gem(20)}<span><b>Stufen überspringen</b><small>Mit Diamanten · ab ${fmt(Math.min(...S.catalog().skip.map((s) => s.diamonds)))}</small></span></button>`;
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
