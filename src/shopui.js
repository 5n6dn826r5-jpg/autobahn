// Shop im Spiel: Reiter „Münzen“ (Diamanten tauschen), „Diamanten“ (Pakete), „Nitro“ (Kanister für Münzen), „Battle Pass“
// und „Stufen überspringen“ im Battle Pass. Ablauf und Prüfungen: src/shop.js.
import * as S from './shop.js?v=20261224122606';
import { passOf, rewardText } from './pass.js?v=20261224122606';
import { REWARDS, PASS } from './pass-config.js?v=20261224122606';
import * as acc from './account.js?v=20261224122606';
import { ADS, NITRO } from './config.js?v=20261224122606';
import { freeToday, countAd } from './ads.js?v=20261224122606';
import { writeSave } from './save.js?v=20261224122606';
import { earn } from './coins.js?v=20261224122606';
import { NITRO_PREIS } from './preise.js?v=20261224122606';
import { zahle } from './kauf.js?v=20261224122606';
import { vehicleInfo } from './marken.js?v=20261224122606';
import { BANNERS, FRAMES } from './cosmetics.js?v=20261224122606';
import { reduced } from './passfx.js?v=20261224122606';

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

export function createShopUI({ save, modal, closeModal, svg, esc, fmt, crTxt, sound, ads, onWallet, accountDialog, openScreen, isOpen, refreshAll }) {
  let tab = 'kaufen', busy = false, note = '', adBusy = false;

  // Werbung: Gratis-Belohnung per Video (nur wenn die App Werbung kann), höchstens ADS.freePerDay am Tag
  function freeHTML() {
    if (!ads || !ads.available()) return '';
    const f = freeToday(save), x = freeToday(save, 'xp'), w = freeToday(save, 'wheel'), gift = `${fmt(ADS.freeCoins)} Münzen + ${ADS.freeNitro} Nitro`;
    const xpOn = (passOf(save).active.xp || 0) > 0;
    const row = (attr, ok, ico, title, sub) => `<button type="button" class="dsrow free" ${attr} ${ok && !adBusy ? '' : 'disabled'}>
        <i class="dico" aria-hidden="true">${svg(ico, 22)}</i><span class="dsl">${title}<small>${adBusy ? 'Video läuft …' : sub}</small></span>
        <span class="dcost">${svg('play', 20)}</span></button>`;
    return `<div class="drows dfree">
      ${row('data-adfree', f.left, 'gift', `Gratis: ${gift}`, f.left ? `Video ansehen · noch ${f.left}× heute` : 'Für heute aufgebraucht – morgen wieder')}
      ${row('data-adxp', x.left && !xpOn, 'flame', 'Doppelte Battle-Pass-XP', xpOn ? 'Aktiv für deine nächste Fahrt' : x.left ? `Für die nächste Fahrt · noch ${x.left}× heute` : 'Für heute aufgebraucht – morgen wieder')}
      ${row('data-adwheel', w.left, 'star', 'Tägliches Glücksrad', w.left ? 'Münzen, Nitro oder XP-Boost gewinnen' : 'Heute schon gedreht – morgen wieder')}
    </div>`;
  }
  /** Video zeigen; true nur, wenn die Belohnung verdient wurde */
  async function watch() {
    adBusy = true; note = ''; rerender();
    const ok = await ads.show().catch(() => false);
    adBusy = false;
    if (!ok) { note = 'Kein Video verfügbar oder abgebrochen – es gab nichts. Versuch es gleich noch einmal.'; rerender(); }
    return ok;
  }
  async function watchFree() {
    if (adBusy || !freeToday(save).left) return;
    if (!(await watch())) return;
    countAd(save, 'free');
    earn(save, 'ad_free', ADS.freeCoins);
    save.nitro = Math.min(999, (save.nitro || 0) + ADS.freeNitro);
    writeSave(save);
    note = `+${fmt(ADS.freeCoins)} Münzen und ${ADS.freeNitro} Nitro erhalten.`;
    sound.play('coins'); refreshAll(); rerender();
  }
  async function watchXp() {
    if (adBusy || !freeToday(save, 'xp').left) return;
    if (!(await watch())) return;
    countAd(save, 'xp');
    const p = passOf(save); p.active.xp = Math.max(1, p.active.xp || 0);   // eine Fahrt mit doppelten XP
    writeSave(save);
    note = 'Doppelte Battle-Pass-XP für deine nächste Fahrt aktiv.';
    sound.play('coins'); refreshAll(); rerender();
  }
  // Glücksrad: Preis wird sofort gutgeschrieben, danach dreht das Rad zum gewonnenen Feld
  const WCOL = ['#e5383b', '#22252b', '#c9a227', '#22252b', '#e5383b', '#22252b', '#c9a227', '#2b2f36'];
  const prizeTxt = (z) => z.t === 'coins' ? `${fmt(z.n)} Münzen` : z.t === 'nitro' ? `${z.n} Nitro` : 'XP-Boost (3 Fahrten)';
  function wheelSVG() {
    const W = ADS.wheel, n = W.length, seg = 360 / n;
    const pt = (a, r) => [100 + r * Math.sin(a * Math.PI / 180), 100 - r * Math.cos(a * Math.PI / 180)];
    return W.map((z, i) => {
      const [x1, y1] = pt(i * seg, 96), [x2, y2] = pt((i + 1) * seg, 96), [tx, ty] = pt((i + 0.5) * seg, 62);
      const lab = z.t === 'coins' ? fmt(z.n) : z.t === 'nitro' ? `${z.n}× N₂O` : 'XP ×2';
      return `<path d="M100 100 L${x1.toFixed(2)} ${y1.toFixed(2)} A96 96 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z" fill="${WCOL[i % WCOL.length]}" stroke="#0a0b0d" stroke-width="1.5"/>
        <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" transform="rotate(${((i + 0.5) * seg).toFixed(1)} ${tx.toFixed(1)} ${ty.toFixed(1)})" text-anchor="middle" dominant-baseline="middle" class="wtx">${lab}</text>`;
    }).join('');
  }
  function openWheel() {
    if (adBusy) return;
    modal(`<div class="gift wheelbox"><h3>Glücksrad</h3>
      <div class="wheel"><svg viewBox="0 0 200 200" class="wdisc" aria-hidden="true"><circle cx="100" cy="100" r="99" fill="#0a0b0d"/>${wheelSVG()}<circle cx="100" cy="100" r="14" fill="#0a0b0d" stroke="#fff" stroke-width="2"/></svg><i class="wptr" aria-hidden="true"></i></div>
      <p class="gdesc" id="wmsg" role="status">${freeToday(save, 'wheel').left ? '1× am Tag drehen – nach einem kurzen Video.' : 'Heute schon gedreht – morgen wieder.'}</p>
      <button class="carbtn go wide" id="wspin" ${freeToday(save, 'wheel').left ? '' : 'disabled'}>${svg('play', 18)}Drehen · Video</button>
      <button class="carbtn wide" data-close>Schließen</button></div>`, (m) => {
      const btn = m.querySelector('#wspin'), msg = m.querySelector('#wmsg'), disc = m.querySelector('.wdisc');
      btn.addEventListener('click', async () => {
        if (adBusy || !freeToday(save, 'wheel').left) return;
        btn.disabled = true; msg.textContent = 'Video läuft …';
        adBusy = true;
        const ok = await ads.show().catch(() => false);
        adBusy = false;
        if (!ok) { msg.textContent = 'Kein Video verfügbar oder abgebrochen. Versuch es gleich noch einmal.'; btn.disabled = false; return; }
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
        msg.textContent = 'Das Rad dreht …';
        sound.play('tap', { gain: 0.4 });
        setTimeout(() => { msg.innerHTML = `Gewonnen: <b>${prizeTxt(z)}</b>${z.t === 'xpboost' ? ' – im Battle Pass unter Boosts aktivieren.' : ''}`; sound.play('coins'); btn.hidden = true; rerender(); }, ruhig ? 300 : 4300);
      });
    });
  }

  const chip = (id) => `<button class="plate dchip pd-gems" id="${id}" aria-label="Diamanten: Shop öffnen">${gem(18, 'pd-gem')}<span class="dval">0</span><span class="dplus pd-add" aria-hidden="true">+</span></button>`;
  function paintChips() {
    const st = S.state();
    document.querySelectorAll('.dchip .dval').forEach((e) => { e.textContent = st.diamonds == null ? '–' : fmt(st.diamonds); });
    if (onWallet) onWallet();
  }

  function msgOf(err, r = {}) {
    return ({
      auth: 'Bitte melde dich mit deinem Spielkonto an.',
      offline: r.unklar ? 'Die Antwort vom Shop fehlt. Wir prüfen, ob gebucht wurde. Es wird nie doppelt gebucht.' : 'Keine Verbindung zum Shop. Es wurde nichts gebucht.',
      server: 'Der Shop ist auf dem Server noch nicht eingerichtet.',
      funds: `Dir fehlen ${fmt(r.missing || 0)} Diamanten.`,
      changed: 'Preis oder Angebot hat sich geändert. Es wurde nichts gebucht – bitte neu prüfen.',
      season: 'Die Saison hat gewechselt oder ist beendet. Es wurde nichts gebucht.',
      max: 'Du hast die letzte Stufe schon erreicht.',
      range: 'So viele Stufen sind nicht mehr übrig. Es wurde nichts gebucht.',
      level: 'Dein Pass-Stand ist noch nicht abgeglichen. Es wurde nichts gebucht. Warte kurz und versuch es noch einmal.',
      cancel: 'Kauf abgebrochen. Es wurde nichts abgebucht.',
      pending: 'Die Zahlung wird noch geprüft. Die Diamanten kommen, sobald sie bestätigt ist.',
      closed: 'Käufe sind noch nicht freigeschaltet.',
      native: 'Käufe gehen nur in der App aus dem App Store oder von Google Play.',
      platform: 'Käufe sind hier nicht möglich.',
      store: 'Der Store hat den Kauf nicht abgeschlossen.',
      owned: 'Du hast den Premium-Pass schon.',
      player: 'Dein Fahrerprofil ist online noch nicht angemeldet. Es wurde nichts gebucht. Starte das Spiel mit Internet neu und versuche es noch einmal.',
      profil: 'Leg zuerst ein Fahrerprofil mit Namen an. Der Premium-Pass gehört zu deinem Profil. Es wurde nichts gebucht.',
      off: 'Der Premium-Pass ist gerade nicht im Shop.',
      verify: 'Der Kauf konnte noch nicht bestätigt werden. Er wird beim nächsten Start erneut geprüft.',
    })[err] || 'Das hat nicht geklappt. Es wurde nichts gebucht.';
  }
  // keep: Reiterwechsel/Kauf ohne Sprung nach oben (Scrollstand je Reiter)
  const rerender = () => { if (isOpen('diamanten')) openScreen('diamanten'); };

  // ---------------------------------------------------------------- Reiter (Vorlage HO-Nitro-Shop: Münzen, Diamanten, Nitro, Battle Pass)
  const TABS = [['tauschen', 'Münzen'], ['kaufen', 'Diamanten'], ['nitro', 'Nitro'], ['pass', 'Battle Pass']];
  const shopScroll = {};
  // Atlas-Felder wie im Battle Pass: 0 Münzstapel (rewards.webp), 7 Nitro, 10 Diamant (streckenboni.png), 4 Titelmedaille
  const art = (k, cls = '') => `<i aria-hidden="true" class="sha${k >= 6 ? ' it' : ''} ${cls}" style="--x:${(k % 3) * 50}%;--y:${k % 6 >= 3 ? 100 : 0}%"></i>`;
  const amt = (k, n) => `<span class="shamt">${art(k)}${fmt(n)}</span>`;
  function noticesHTML() {
    const st = S.state();
    const guest = !acc.user();
    const pend = (st.orders || []).filter((o) => o.status === 'pending' && Date.now() - Date.parse(o.at) < 86400000);
    const needAcc = tab !== 'nitro';
    const weg = needAcc && (st.status === 'offline' || st.status === 'server');
    return `${guest && needAcc ? `<div class="dacc"><p><b>Diamanten brauchen ein Spielkonto</b><small>Melde dich an, um sie zu kaufen oder auszugeben.</small></p><button class="carbtn go dlogin" data-login>Anmelden</button></div>` : ''}
      ${weg ? `<div class="dacc warn" role="status"><p><b>Shop nicht erreichbar</b><small>${msgOf(st.status)}</small></p><button class="carbtn" data-retry>Erneut versuchen</button></div>` : ''}
      ${needAcc && !guest && st.status === 'loading' && st.diamonds == null ? '<p class="dnote" role="status">Guthaben wird geladen …</p>' : ''}
      ${pend.length ? `<p class="dnote">${svg('clock', 16)} Zahlung wird geprüft (${pend.length}). Die Diamanten erscheinen nach der Bestätigung.</p>` : ''}
      ${note ? `<p class="dnote ok">${note}</p>` : ''}`;
  }
  function heroHTML() {
    if (tab === 'tauschen') return `<div class="shhero gold"><small>Diamanten tauschen</small><h2>Münzen<span>.</span></h2>${art(0, 'big')}</div>`;
    if (tab === 'kaufen') return `<div class="shhero cyan"><small>${S.PLATFORM === 'web' ? 'Webshop' : 'Store'}</small><h2>Diamanten<span>.</span></h2>${art(10, 'big')}</div>`;
    if (tab === 'nitro') return '<div class="shhero blue"><small>Boost</small><h2>Nitro<span>.</span></h2><p>Ein Vorrat für alle Autos</p></div>';
    const si = S.catalog().season, no = String((si && si.id) || 'S1').replace(/\D/g, '').padStart(2, '0');
    const w = String(PASS.name || 'Battle Pass').split(' ');
    return `<div class="shhero purple"><small>Saison ${no}</small><h2>${esc(w[0])}${w.length > 1 ? `<br>${esc(w.slice(1).join(' '))}` : ''}<span>.</span></h2></div>`;
  }
  function exchangeHTML() {
    const have = S.diamonds(), on = !!acc.user(), liste = S.catalog().exchange;
    if (!liste.length) return leer('Gerade gibt es keine Tauschangebote.');
    // Mengenvorteil gegenüber dem kleinsten Tausch, abgerundet – nichts Festes, nur was die Zahlen hergeben
    const klein = liste.reduce((a, b) => (b.diamonds < a.diamonds ? b : a)), kurs = (e) => e.coins / e.diamonds;
    const mehr = (e) => Math.floor((kurs(e) / kurs(klein) - 1) * 100 + 1e-9);
    return `<h3 class="shh">Tausch wählen</h3><div class="shrows">${liste.map((e) => `<button type="button" class="shrow" data-ex="${e.id}" ${on ? '' : 'disabled'}
        aria-label="${fmt(e.coins)} Münzen für ${fmt(e.diamonds)} Diamanten${have >= e.diamonds ? '' : ' – zu wenig Diamanten'}">${art(0)}<span class="shgrow">${fmt(e.coins)} Münzen${mehr(e) > 0 ? `<small>${mehr(e)} % mehr Münzen je Diamant</small>` : ''}</span><span class="shtag">${amt(10, e.diamonds)}</span></button>`).join('')}</div>
      <p class="shnote">${svg('info', 16)}Du bezahlst mit Diamanten aus deinem Guthaben – kein Echtgeld, kein Rücktausch.</p>`;
  }
  const leer = (t) => `<p class="dnote" role="status">${t}</p>`;
  function buyHTML() {
    const bs = S.buyState(), packs = S.catalog().items.filter((i) => i.kind === 'diamonds'), best = S.bestValue();
    if (!packs.length) return leer('Gerade gibt es keine Diamantpakete.');
    const rows = packs.map((p) => {
      const pr = S.priceOf(p);
      const on = bs.ok && (pr || bs.via === 'web');
      const label = !bs.ok ? (bs.why === 'closed' ? 'Noch nicht freigeschaltet' : 'Nicht verfügbar')
        : bs.via === 'web' ? 'Im Webshop kaufen' : pr ? 'Kaufen' : 'Preis lädt …';
      return `<button type="button" class="shrow" data-buy="${p.id}" ${on ? '' : 'disabled'} aria-label="Diamantpaket ${esc(p.name)}, ${fmt(p.diamonds)} Diamanten, ${pr ? esc(pr.text) : 'Preis nicht verfügbar'} – ${label}">
          ${art(10)}<span class="shgrow">${fmt(p.diamonds)} Diamanten<small>Paket ${esc(p.name)}${pr && pr.value > 0 && S.PLATFORM === 'web' ? ` · ${S.euro(Math.round(pr.value * 10000 / p.diamonds)).replace(/\s/g, '\u00a0')}\u00a0je\u00a0100` : ''}${best === p.id ? ' · bester Stückpreis' : ''}</small></span>
          <span class="shtag">${pr ? esc(pr.text) : '–'}${on ? svg('right', 14) : ''}</span></button>`;
    }).join('');
    const info = S.PLATFORM === 'web'
      ? 'Kauf mit echtem Geld im Webshop auf highwayoverdose.com. Die Diamanten erscheinen danach automatisch im Spiel.'
      : 'Kauf mit echtem Geld über deinen Store. Es gilt der dort angezeigte Preis.';
    return `<h3 class="shh">Pakete</h3>${bs.ok ? '' : `<p class="dnote">${msgOf(bs.why)}</p>`}${bs.test ? '<p class="dnote test"><b class="dtest">Testmodus</b> Es wird kein echtes Geld abgebucht.</p>' : ''}<div class="shrows">${rows}</div>
      <p class="shnote">${svg('cart', 16)}${info}</p>
      <p class="dfine">Diamanten verfallen nicht, auch nicht beim Saisonwechsel. Keine Auszahlung, kein Rücktausch, kein Handel zwischen Spielern.</p>`;
  }
  function passHTML() {
    const { lvl, left, offers } = S.skipOffers();
    const on = !!acc.user(), eins = offers.find((o) => o.tiers === 1);
    const spar = (o) => (eins && o.tiers > 1 ? Math.floor((1 - o.cost / (o.tiers * eins.cost)) * 100 + 1e-9) : 0);
    let body;
    if (!S.seasonActive()) body = '<p class="dnote">Gerade läuft keine Saison. Stufen können nicht gekauft werden.</p>';
    else if (left <= 0) body = '<p class="dnote">Du hast die letzte Stufe erreicht.</p>';
    else body = `<div class="shrows">${offers.map((o) => `<button type="button" class="shrow" data-skip="${o.tiers}" data-cost="${o.cost}" ${on ? '' : 'disabled'}>
          <span class="shgrow">${o.end ? 'Bis zum Ende' : `${o.tiers} ${o.tiers === 1 ? 'Stufe' : 'Stufen'}`}<small>Stufe ${lvl} auf ${lvl + o.tiers}${spar(o) > 0 ? ` · je Stufe ${spar(o)} % günstiger` : ''}</small></span>
          <span class="shtag">${amt(10, o.cost)}</span></button>`).join('')}</div>`;
    const pi = S.premiumItem(), hasPrem = (save.pass && save.pass.premium) === (S.catalog().season && S.catalog().season.id);
    const prem = pi && S.seasonActive() ? (hasPrem
      ? `<div class="shunlock done">${art(4)}<span class="shgrow">Premium-Pass<small>Schon freigeschaltet</small></span>${svg('check', 20)}</div>`
      : `<button type="button" class="shunlock" data-prem ${on ? '' : 'disabled'}>${art(4)}<span class="shgrow">Premium-Pass<small>Diese Saison</small></span>${amt(10, pi.dia_price)}</button>`) : '';
    return `${prem}<h3 class="shh">Stufen überspringen</h3>${body}
      <p class="dfine">Du bist auf Stufe ${lvl} von ${PASS.tiers}. Stufen schalten die Belohnungen frei, die du dann wie gewohnt abholst. Premium-Belohnungen gibt es nur mit dem Premium-Pass – ein Stufenkauf schaltet ihn nicht frei.</p>`;
  }
  // ---------------------------------------------------------------- Nitro (Münzen, gemeinsamer Vorrat save.nitro)
  const NITRO_MAX = 999;                         // Obergrenze des Spielstands (save.js)
  const nitroOffers = () => [{ n: 1, price: NITRO_PREIS.einzeln }, { n: NITRO_PREIS.pack, price: NITRO_PREIS.packPreis }];
  const nitroSaving = () => Math.floor((1 - NITRO_PREIS.packPreis / (NITRO_PREIS.pack * NITRO_PREIS.einzeln)) * 100);
  const bottles = (n) => (n === 1 ? art(7) : `<span class="shbundle">${art(7).repeat(5)}</span>`);
  function nitroHTML() {
    const sm = NITRO.scoreMult, smTxt = sm === 2 ? 'Doppelte Punkte' : `${String(sm).replace('.', ',')}-fache Punkte`;
    const sv = nitroSaving();
    return `<h3 class="shh">Kanister wählen</h3><div class="shoffers">${nitroOffers().map((o, i) => `<button type="button" class="shpack${i ? ' large' : ''}" data-nitro="${i}"
        aria-label="${o.n} ${o.n === 1 ? 'Kanister' : 'Kanister'} Nitro für ${fmt(o.price)} Münzen, ${fmt(Math.round(o.price / o.n))} Münzen pro Stück">
        ${i && sv > 0 ? `<span class="shribbon">${sv} % günstiger</span>` : ''}<span class="shviz">${bottles(o.n)}</span>
        <strong>${o.n} Kanister</strong><small>${fmt(Math.round(o.price / o.n))} Münzen pro Stück</small><span class="shprice">${amt(6, o.price)}</span></button>`).join('')}</div>
      <div class="shinfo">${svg('bolt', 26)}<div><b>${smTxt}</b><p>Solange Nitro aktiv ist, zählen deine Punkte ${sm === 2 ? 'doppelt' : `×${String(sm).replace('.', ',')}`}. Die Kanister gelten für alle deine Autos.</p></div></div>`;
  }
  function body() {
    const content = tab === 'tauschen' ? exchangeHTML() : tab === 'kaufen' ? buyHTML() : tab === 'nitro' ? nitroHTML() : passHTML();
    const free = freeHTML();
    return `<div class="shp t-${tab}">
      <nav class="shtabs" role="tablist">${TABS.map(([k, n]) => `<button type="button" role="tab" data-dt="${k}" class="${tab === k ? 'on' : ''}" aria-selected="${tab === k}">${n}</button>`).join('')}</nav>
      <div class="shpane dshop">${heroHTML()}<div class="shsec">${noticesHTML()}${content}${free ? `<h3 class="shh">Gratis</h3>${free}` : ''}</div></div>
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
    sh.innerHTML = `<div class="shsh"><h3 id="shsh">${title}</h3><button type="button" class="shclose" data-sx aria-label="Schließen">${ico.close}</button></div>${html}`;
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
  const line = (label, k, from, to) => `<div class="shline"><span>${label}</span><b>${art(k)}${fmt(from)}${svg('right', 13)}<em>${fmt(to)}</em></b></div>`;
  /** Bestätigung von unten: Anzahl, Nitro und Münzen vorher/nachher; nichts wird gebucht, bevor „Kaufen“ gedrückt ist */
  function nitroSheet(i, hinweis = '') {
    const o = nitroOffers()[i]; if (!o) return;
    const have = Math.max(0, save.nitro || 0), coins = Math.max(0, Math.round(save.coins || 0));
    if (have + o.n > NITRO_MAX) {
      const free = Math.max(0, NITRO_MAX - have);
      sheet('Nicht genug Platz', `<div class="shpile">${bottles(o.n)}</div><h2 class="shbig">+${o.n} Kanister</h2>
        <p class="shp2">Dein Vorrat fasst höchstens ${fmt(NITRO_MAX)} Kanister. Du hast schon ${fmt(have)}${free ? `, es ${free === 1 ? 'passt' : 'passen'} nur noch ${free} dazu` : ''}. Das ganze Paket passt nicht hinein – deshalb ist der Kauf gesperrt.</p>
        <button type="button" class="shcta gray" data-sx>Zurück</button>`);
      return;
    }
    if (coins < o.price) {
      sheet('Zu wenig Münzen', `<div class="shpile">${bottles(o.n)}</div><h2 class="shbig">+${o.n} Kanister</h2>
        ${line('Münzen', 6, coins, coins)}<p class="shp2">Kosten: ${fmt(o.price)} Münzen. Dir fehlen <b>${fmt(o.price - coins)} Münzen</b>. Du kannst Diamanten gegen Münzen tauschen – nichts passiert automatisch.</p>
        <button type="button" class="shcta" data-toswap>Münzen tauschen</button><button type="button" class="shcta gray" data-sx>Abbrechen</button>`,
      (sh) => sh.querySelector('[data-toswap]').addEventListener('click', () => { closeSheet(); tab = 'tauschen'; note = ''; rerender(true); }));
      return;
    }
    sheet('Nitro kaufen', `<div class="shpile">${bottles(o.n)}</div><h2 class="shbig">+${o.n} Kanister</h2>
      ${line('Nitro', 7, have, have + o.n)}${line('Münzen', 6, coins, coins - o.price)}<p class="derr" role="status">${hinweis}</p>
      <button type="button" class="shcta" data-buynitro>Kaufen für ${amt(6, o.price)}</button><button type="button" class="shcta gray" data-sx>Abbrechen</button>`,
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
    if (!r.ok) { busy = false; nitroSheet(i, r.err === 'preis' ? 'Der Preis hat sich geändert. Es wurde nichts abgebucht. Bitte prüfe den neuen Betrag.' : r.err === 'version' ? 'Es gibt neue Preise. Bitte lade das Spiel neu.' : ''); return; }
    save.nitro = have + o.n;
    writeSave(save);
    sound.play('coins');
    busy = false;
    closeSheet();
    refreshAll();
    rerender(true);
    toast(`${svg('check', 18)} +${o.n} Nitro-${o.n === 1 ? 'Kanister' : 'Kanister'}`);
  }
  const screen = {
    title: 'Shop',
    body,
    bind(el) {
      root = el.querySelector('.shp');
      const pane = root.querySelector('.shpane');
      pane.scrollTop = shopScroll[tab] || 0;
      pane.addEventListener('scroll', () => { shopScroll[tab] = pane.scrollTop; }, { passive: true });
      root.querySelector('.shov').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeSheet(); });
      root.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !root.querySelector('.shov').hidden) { e.preventDefault(); e.stopPropagation(); closeSheet(); } });
      root.querySelectorAll('[data-dt]').forEach((b) => b.addEventListener('click', () => { if (tab === b.dataset.dt) return; tab = b.dataset.dt; note = ''; sound.play('tap', { gain: 0.35 }); rerender(true); }));
      const lg = root.querySelector('[data-login]');
      if (lg) lg.addEventListener('click', () => accountDialog('login'));
      const rt = root.querySelector('[data-retry]');
      if (rt) rt.addEventListener('click', async () => { rt.disabled = true; rt.textContent = 'Lädt …'; await S.loadCatalog().catch(() => {}); await S.refresh().catch(() => {}); rerender(); });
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
    return `<dl><dt>Kosten</dt><dd>${dia(cost)}</dd><dt>Dein Guthaben</dt><dd>${dia(have)}</dd></dl>
      <p class="tuinfo"><b>Dir fehlen ${dia(cost - have)}.</b></p>
      <button class="carbtn wide go" data-topacks>Zu den Diamantpaketen</button><button class="carbtn wide" data-close>Abbrechen</button>`;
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
    const da = m.contains(btn) && m.closest('#modal')?.classList.contains('show');      // Fenster inzwischen zu: Ergebnis auf der Shopseite zeigen
    if (!r.ok && !da) { note = msgOf(r.err, r); if (/^(changed|season|range|max)$/.test(r.err)) await S.loadCatalog(); refreshAll(); rerender(); return; }
    if (r.ok) { if (da) closeModal(); note = done(r); sound.play('coins', { gain: 0.7 }); refreshAll(); rerender(); return; }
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
    const liste = `<p class="dsub">Diese Belohnungen werden abholbar${prem ? '' : ' (Premium nur mit Premium-Pass)'}:</p>
        <ul class="drw"><li class="h"><b>Stufe</b><span>Gratis</span><span>Premium</span></li>${rw.join('')}</ul>`;
    if (have < cost) { modal(`<div class="gift dconf steps"><h3>Stufen überspringen</h3><dl><dt>Aktuelle Stufe</dt><dd>${lvl}</dd><dt>Zielstufe</dt><dd>${to}</dd></dl>${liste}${shortHTML(cost)}</div>`, bindShort); return; }
    modal(`<div class="gift dconf steps"><h3>Stufen überspringen</h3>
        <dl><dt>Aktuelle Stufe</dt><dd>${lvl}</dd><dt>Zielstufe</dt><dd>${to}</dd><dt>Preis</dt><dd>${dia(cost)}</dd>
          <dt>Diamanten danach</dt><dd>${dia(have - cost)}</dd></dl>
        ${liste}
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
    (m) => m.querySelector('[data-ok]').addEventListener('click', () => run(m, () => S.buyPremium(cost), () => 'Premium-Pass freigeschaltet. Hol dir deine Premium-Belohnungen im Battle Pass.')));
  }
  function rewardName(r) {
    if (!r) return '';
    if (r.t === 'multi') return r.list.map(rewardName).join(' + ');
    const aus = (l, art) => { const x = l.find((b) => b.key === r.k); return x ? `${art} „${x.name}“` : art; };
    return r.t === 'cr' ? `${fmt(r.n)} Münzen` : r.t === 'car' ? vehicleInfo(r.k).name
      : r.t === 'banner' ? aus(BANNERS, 'Banner') : r.t === 'frame' ? aus(FRAMES, 'Rahmen') : r.name || rewardText(r) || 'Belohnung';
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
  /** Shop direkt in einem Reiter öffnen (kaufen | tauschen | pass) – derselbe Shop, keine Zwischenseite */
  const openTab = (t) => { tab = TABS.some(([k]) => k === t) ? t : 'kaufen'; note = ''; openScreen('diamanten'); };
  return { screen, chip, bindChips, passButton, bindPass, paintChips, premiumOpen, openTab, diamonds: () => S.state().diamonds, premiumPrice: () => (S.premiumItem() ? S.premiumItem().dia_price : null) };
}
