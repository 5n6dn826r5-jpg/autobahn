// Freunde und 1v1: Freundesliste über Supabase-Funktionen (supabase-1v1.sql), das Match über Supabase Realtime
// (Broadcast-Kanal je Einladung). 3 Runden, beide fahren gleichzeitig mit demselben Zufall (Verkehr, Wetter, Events).
// Wer zuerst crasht, verliert die Runde; sobald einer crasht, endet die Runde für beide. Ohne Polizei und Kontrollverlust.
// Bricht die Verbindung ab, wird das Match ohne Wertung beendet.
import { walletHTML, paintWallets } from './wallet.js?v=20261229210611';
import { rpc, SB_URL, KEY, pushProfile } from './online.js?v=20261229210611';
import { sauber } from './fremd.js?v=20261229210611';
import { buildCar, usesModel, hasModel, disposeCar } from './cars.js?v=20261229210611';
import { loadModel } from './glbcar.js?v=20261229210611';
import { CARS } from './garage.js?v=20261229210611';
import { applyCustom } from './custom.js?v=20261229210611';
import { customFor, selOf, writeSave, REGELN } from './save.js?v=20261229210611';
import { tuneOf, steerOf, lowerCar } from './tuning.js?v=20261229210611';
import { cleanSel } from './showroom.js?v=20261229210611';
import { kitBereit, kitErsetzen, kitLaden } from './bodykit.js?v=20261229210611';
import { avatarMarkup } from './profile.js?v=20261229210611';
import { framed, safeCos } from './cosmetics.js?v=20261229210611';
import { WORLD_IDS, worldById } from './worlds.js?v=20261229210611';
import { ttKey, ttBest, fmtTime, fmtDelta, laufend, zahlBild, TT } from './timetrial.js?v=20261229210611';
import { t, th, zahl, plus, datum, beiWechsel } from './i18n.js?v=20261229210611';
/** Kennung der Regeln: Beide im 1v1 brauchen denselben Verkehr und dieselbe Strecke */
const FAIR = `r${REGELN.klassisch}s${TT.version.track}b1`;      // b1: mit Bremse, gewertet wird state.wertT

const ROUNDS = 3, LOST_AFTER = 10000, ANTWORT_MS = 12000, EINLADUNG_MS = 125000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Fehlercodes des Servers → Text; unbekannte Codes bekommen den Text der Stelle (sonst), Rohtext vom Server erscheint nie */
const ERR = { profil: 'duel.error.profile', mehrdeutig: 'duel.error.ambiguous', unbekannt: 'duel.error.notFound', selbst: 'duel.error.self', schon: 'duel.error.already', zuviele: 'duel.error.tooMany', keinfreund: 'duel.error.notFriend', abgelaufen: 'duel.error.expired', auth: 'duel.error.auth', keinebestzeit: 'duel.error.otherBest', daten: 'duel.error.data' };
const errKey = (r, sonst) => ERR[r && r.err] || sonst;
const MISSING = 'duel.error.unavailable', OFFLINE = 'common.error.offline', NOCHMAL = 'duel.error.offlineRetry';
const TAG = { day: '2-digit', month: '2-digit', year: 'numeric' };
/** Serveraufruf mit Zeitgrenze: eine hängende Verbindung lässt keine Ansicht stehen */
const ruf = (fn, body) => new Promise((ok, nein) => {
  const t = setTimeout(() => nein(new Error(`${fn} zeit`)), ANTWORT_MS);
  rpc(fn, body).then(ok, nein).finally(() => clearTimeout(t));
});
/** Zahl aus einer fremden Nachricht: nur endliche Werte, auf den fahrbaren Bereich begrenzt */
const grenze = (v, lo, hi, sonst = lo) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : sonst);

// ---------------------------------------------------------------- Realtime (Phoenix-Protokoll, nur Broadcast)
class Channel {
  constructor(topic, onMsg, onState) {
    this.topic = `realtime:${topic}`; this.onMsg = onMsg; this.onState = onState; this.ref = 0; this.ok = false; this.q = [];
    this.open();
  }
  open() {
    const ws = this.ws = new WebSocket(`${SB_URL.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(KEY)}&vsn=1.0.0`);
    ws.onopen = () => {
      this.raw({ topic: this.topic, event: 'phx_join', payload: { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false } }, ref: String(++this.ref), join_ref: '1' });
      this.hb = setInterval(() => this.raw({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++this.ref) }), 25000);
    };
    ws.onmessage = (e) => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.event === 'phx_reply' && m.topic === this.topic && !this.ok) {
        this.ok = m.payload && m.payload.status === 'ok';
        this.onState(this.ok ? 'joined' : 'error');
        if (this.ok) { for (const x of this.q) this.send(x[0], x[1]); this.q = []; }
      } else if (m.event === 'broadcast' && m.payload) this.onMsg(m.payload.event, sauber(m.payload.payload || {}));
      else if (m.event === 'phx_error' || m.event === 'phx_close') this.onState('error');
    };
    ws.onclose = () => { clearInterval(this.hb); if (!this.closed) this.onState('closed'); };
    ws.onerror = () => {};
  }
  raw(o) { if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify(o)); }
  send(event, payload) {
    if (!this.ok) { if (this.q.length < 20) this.q.push([event, payload]); return; }
    this.raw({ topic: this.topic, event: 'broadcast', payload: { type: 'broadcast', event, payload }, ref: String(++this.ref), join_ref: '1' });
  }
  close() { this.closed = true; clearInterval(this.hb); try { this.raw({ topic: this.topic, event: 'phx_leave', payload: {}, ref: String(++this.ref) }); this.ws.close(); } catch { /* egal */ } }
}

// ---------------------------------------------------------------- Modul
export function createDuel(h) {
  // h: { save, stage, scene, sound, startRound(seed), endRound(title), toIdle(), getRun(): {mode, runT, d, x, speed, score, car},
  //      frei(): Hauptmenü ohne Seite und Fenster, oben(): oberstes offenes Fenster, startGhost(wahl, strecke) }
  const { save, stage } = h;
  const myLook = () => {
    const k = save.cars.selected, info = CARS.find((c) => c.key === k);
    try { return { sel: info && info.model ? selOf(customFor(save, k, info.paint)) : null, low: steerOf(tuneOf(save, k)).lower }; } catch { return { sel: null, low: 0 }; }
  };
  const me = () => ({ id: save.profile.driverId, name: save.profile.name, avatar: (save.profile.avatar || '').startsWith('av:') ? save.profile.avatar : null, car: save.cars.selected, cos: safeCos(save.cosmetics && { b: save.cosmetics.banner, f: save.cosmetics.frame }), ...myLook() });
  const auth = () => ({ p_player: save.profile.pid, p_secret: save.profile.token });
  let friends = [], lobbyOpen = false, pollT = null, waitInv = null, shownInv = new Set();
  let M = null;               // laufendes Match
  let lastOpp = null;         // letzter Gegner (Revanche erkennen)

  const root = document.createElement('div'); root.id = 'duel'; root.hidden = true; root.dataset.ui = '';
  const hud = document.createElement('div'); hud.id = 'duelhud'; hud.hidden = true;
  const hinweis = document.createElement('div'); hinweis.id = 'dhint'; hinweis.hidden = true; hinweis.setAttribute('role', 'status');
  stage.append(root, hud, hinweis);
  const show = (html, bind) => { root.innerHTML = html; root.hidden = false; requestAnimationFrame(() => paintWallets(root)); root.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => { closeUi(); })); if (bind) bind(root); };
  let gen = 0;   // wird beim Schließen erhöht: späte Server-Antworten öffnen ein geschlossenes Fenster nicht wieder
  const live = () => { const g = gen; return () => g === gen; };
  /** eigene offene Einladung zurücknehmen (Abbrechen, Fenster zu): eine späte Zusage startet dann kein Match mehr */
  const einladungWeg = () => { if (!waitInv) return; const id = waitInv.id; waitInv = null; ruf('autobahn_invite_set', { ...auth(), p_invite: id, p_action: 'cancel' }).catch(() => {}); };
  const closeUi = () => { einladungWeg(); gen++; root.hidden = true; root.innerHTML = ''; lobbyOpen = false; };
  const av = (p, cls = 'sm') => framed(`<span class="av ${cls}">${avatarMarkup(p.name, p.avatar)}</span>`, safeCos(p.cos).f, cls === 'sm' ? 'frsm' : '');

  // ---------------------------------------------------------------- Freunde
  const gesperrt = (id) => (save.blocked || []).some((b) => b.driver === String(id));
  async function loadFriends() {
    const r = await ruf('autobahn_friends_list', auth());
    // blockierte Spieler: keine Anfragen mehr; eine bestehende Freundschaft lässt sich nur noch entfernen
    friends = (Array.isArray(r) ? r : []).filter((f) => f && f.id && !(f.status === 'pending' && f.dir === 'in' && gesperrt(f.id)));
    return friends;
  }
  /** angenommene Freunde, mit denen gespielt und geteilt werden kann */
  const freunde = () => friends.filter((f) => f.status === 'accepted' && !gesperrt(f.id));
  /** Tag der Anfrage; Server ohne die Angabe (at): kein Datum */
  const tag = (f) => { const d = f.at ? new Date(f.at) : null; return d && !isNaN(d) ? d : null; };
  // Meldungen der Freundesliste kommen als Funktion (() => th('…')): übersetzt wird erst beim Anzeigen, auch wenn dazwischen geladen wurde
  function lobbyHTML(msg = null) {
    const acc = freunde(), zu = friends.filter((f) => f.status === 'accepted' && gesperrt(f.id)), inc = friends.filter((f) => f.status === 'pending' && f.dir === 'in'), out = friends.filter((f) => f.status === 'pending' && f.dir === 'out');
    const tile = (f, inner, attrs = '') => `<li class="dtile lbbn bn-${safeCos(f.cos).b}" ${attrs}>${av(f, 'md')}<b translate="no">${esc(f.name)}</b><small>${f.status === 'pending' && tag(f) ? (f.dir === 'in' ? th('duel.request.receivedOn', { date: () => datum(tag(f), TAG) }) : th('duel.request.sentOn', { date: () => datum(tag(f), TAG) })) : th('duel.friends.wins', { count: +f.w1v1 || 0 })}</small>${inner}</li>`;
    return `<div class="dpanel"><div class="dhead"><h2>${th('duel.title')}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div>${walletHTML()}
      <div class="dscroll">
        <p class="dcode">${th('duel.driverId.label')} <b translate="no">#${esc(save.profile.driverId)}</b> <button class="dsmall" id="dcopy">${th('duel.driverId.copy')}</button></p>
        <div class="dadd"><input id="dq" placeholder="${th('duel.add.placeholder')}" maxlength="16" autocomplete="off"><button class="carbtn go" id="dadd">${th('duel.add.button')}</button></div>
        <p class="dmsg" id="dmsg" role="status">${msg ? msg() : ''}</p>
        <div class="dlists">
        ${inc.length ? `<h3 class="th">${th('duel.request.heading')}</h3><ul class="dgrid">${inc.map((f) => tile(f, `<span class="dbtns"><button class="dsmall go" data-acc="${esc(f.id)}">${th('duel.request.accept')}</button><button class="dsmall" data-dec="${esc(f.id)}">${th('duel.request.decline')}</button></span><span class="dbtns"><button class="dsmall" data-blk="${esc(f.id)}" aria-label="${th('duel.friends.blockLabel', { name: f.name })}">${th('duel.friends.block')}</button></span>`)).join('')}</ul>` : ''}
        <h3 class="th">${th('duel.friends.heading')} <span class="thsub">${th('duel.friends.tapToInvite')}</span></h3>
        <ul class="dgrid">${acc.length ? acc.map((f) => tile(f, `<button class="dsmall dx" data-rem="${esc(f.id)}" aria-label="${th('duel.friends.removeLabel', { name: f.name })}">✕</button><button class="dsmall dcmp" data-cmp="${esc(f.id)}" aria-label="${th('duel.compare.buttonLabel', { name: f.name })}">${th('duel.compare.button')}</button>`, `data-inv="${esc(f.id)}" role="button" tabindex="0" aria-label="${th('duel.invite.tileLabel', { name: f.name })}"`)).join('') : `<li class="empty">${th('duel.friends.empty')}</li>`}</ul>
        ${out.length ? `<h3 class="th">${th('duel.request.sentHeading')}</h3><ul class="dgrid">${out.map((f) => tile(f, `<span class="dwait">${th('duel.request.waiting')}</span><span class="dbtns"><button class="dsmall" data-rev="${esc(f.id)}" data-t="duel.request.withdraw" aria-label="${th('duel.request.withdrawLabel', { name: f.name })}">${th('duel.request.withdraw')}</button></span>`)).join('')}</ul>` : ''}
        ${zu.length ? `<h3 class="th">${th('duel.friends.blockedHeading')}</h3><ul class="dgrid">${zu.map((f) => tile(f, `<span class="dwait">${th('duel.friends.blockedState')}</span><button class="dsmall dx" data-rem="${esc(f.id)}" aria-label="${th('duel.friends.removeLabel', { name: f.name })}">✕</button>`)).join('')}</ul>` : ''}
        <div id="dshared"></div>
        </div>
        <p class="dnote">${th('duel.rules', { rounds: ROUNDS })}</p>
      </div></div>`;
  }
  async function openLobby(msg = null) {
    if (!save.profile.name || !save.profile.token) { show(`<div class="dpanel"><div class="dhead"><h2>${th('duel.heading')}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div>${walletHTML()}<p class="dmsg">${th('duel.error.profile')}</p></div>`); return; }
    lobbyOpen = true;
    show(`<div class="dpanel"><p class="dmsg">${th('common.loading')}</p></div>`);
    const ok = live();
    try { await loadFriends(); } catch (e) {
      if (!ok()) return;
      show(`<div class="dpanel"><div class="dhead"><h2>${th('duel.heading')}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div>${walletHTML()}<p class="dmsg">${th(e.status === 404 ? MISSING : OFFLINE)}</p><button class="carbtn wide" data-neu>${th('duel.retry')}</button></div>`, (el) => el.querySelector('[data-neu]').addEventListener('click', () => openLobby()));
      return;
    }
    if (!lobbyOpen || !ok()) return;
    show(lobbyHTML(msg), bindLobby);
    startPolling();
  }
  function bindLobby(el) {
    const msg = (text) => { const m = el.querySelector('#dmsg'); if (m) m.textContent = text; };      // Fenster kann inzwischen zu sein
    el.querySelector('#dcopy').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(save.profile.driverId); e.target.textContent = t('duel.driverId.copied'); } catch { e.target.textContent = save.profile.driverId; } });
    const add = async () => {
      const q = el.querySelector('#dq').value.trim();
      const knopf = el.querySelector('#dadd');
      if (knopf.disabled) return;
      if (q.length < 2) { msg(t('duel.add.tooShort')); return; }
      if (gesperrt(q.replace(/^#/, ''))) { msg(t('duel.add.isBlocked')); return; }
      const ok = live();
      knopf.disabled = true; msg(t('duel.sending'));
      try {
        const r = await ruf('autobahn_friend_add', { ...auth(), p_query: q.replace(/^#(?=\d{8}$)/, '') });
        if (!ok()) return;
        openLobby(r && r.ok ? (r.accepted ? () => th('duel.add.nowFriends') : () => th('duel.add.sent')) : () => th(errKey(r, 'duel.error.failed')));
      } catch (e) { if (ok()) { knopf.disabled = false; msg(t(e.status === 404 ? MISSING : NOCHMAL)); } }
    };
    el.querySelector('#dadd').addEventListener('click', add);
    el.querySelector('#dq').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    el.querySelector('.dlists').addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-acc],button[data-dec],button[data-rem],button[data-rev],button[data-blk],button[data-cmp],[data-inv]');
      if (!b || b.disabled) return;
      h.sound.play('tap', { gain: 0.5 });
      if (b.dataset.cmp) return openCompare(friends.find((f) => f.id === b.dataset.cmp));
      if (b.dataset.inv) return invite(friends.find((f) => f.id === b.dataset.inv));
      const D = b.dataset;
      if ((D.rem || D.blk) && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = t('duel.sure'); return; }
      const id = D.acc || D.dec || D.rem || D.rev || D.blk, action = D.acc ? 'accept' : D.dec || D.blk ? 'decline' : 'remove';
      if (D.blk) {      // wirkt sofort und auch ohne Netz; aufheben geht unter „Blockierte Spieler“ in den Einstellungen
        const f = friends.find((x) => x.id === id);
        save.blocked ||= [];
        if (!gesperrt(id)) { save.blocked.push({ driver: String(id), name: String((f && f.name) || '').slice(0, 24) }); writeSave(save); }
      }
      const ok = live(); let r;
      b.disabled = true;
      try { r = await ruf('autobahn_friend_set', { ...auth(), p_other: id, p_action: action }); } catch {
        if (!ok()) return;
        b.disabled = false;
        if (D.blk) openLobby(() => th('duel.friends.blocked')); else msg(t(NOCHMAL));
        return;
      }
      if (!ok()) return;
      openLobby(D.blk ? () => th('duel.friends.blocked') : D.rev ? () => th('duel.request.withdrawn') : r === false && D.acc ? () => th('duel.request.gone')
        : { accept: () => th('duel.friends.added'), decline: () => th('duel.request.declined'), remove: () => th('duel.friends.removed') }[action]);
    });
    loadShared(el);
  }

  // ---------------------------------------------------------------- Vergleich je Modus und Strecke (Punkt 32)
  async function openCompare(f) {
    if (!f) return;
    show(`<div class="dpanel"><div class="dhead"><h2>${th('duel.compare.heading')}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div><p class="dmsg">${th('common.loading')}</p></div>`);
    let r; const ok = live();
    // für mich freigegebene Fahrten dieses Freundes; ohne Antwort bleibt der Vergleich ohne die Knöpfe „Geist“
    const geister = ruf('autobahn_ghost_inbox', auth()).then((l) => (Array.isArray(l) ? l : []).filter((g) => g && g.id && g.time > 0 && g.by && String(g.by.id) === String(f.id)), () => []);
    try { r = await ruf('autobahn_friend_compare', { ...auth(), p_other: f.id }); } catch (e) {
      if (!ok()) return;
      show(`<div class="dpanel"><div class="dhead"><h2>${th('duel.compare.heading')}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div><p class="dmsg">${th(e.status === 404 ? MISSING : OFFLINE)}</p><button class="dsmall" data-back>${th('common.back')}</button></div>`, (el) => el.querySelector('[data-back]').addEventListener('click', () => openLobby()));
      return;
    }
    if (!ok()) return;
    if (!r || !r.ok) { openLobby(() => th(errKey(r, 'duel.compare.failed'))); return; }
    const A = r.me || {}, B = r.friend || {};
    const row = (label, a, b, fmt, lowWins = false, key = '') => {
      const has = (v) => v !== null && v !== undefined && v > 0;
      const win = has(a) && has(b) ? (lowWins ? (a < b ? 'a' : b < a ? 'b' : '') : (a > b ? 'a' : b > a ? 'b' : '')) : has(a) ? 'a' : has(b) ? 'b' : '';
      return `<tr${key ? ` data-k="${esc(key)}"` : ''}><th scope="row">${label}</th><td class="${win === 'a' ? 'lead' : ''}">${has(a) ? fmt(a) : '–'}</td><td class="${win === 'b' ? 'lead' : ''}">${has(b) ? fmt(b) : '–'}</td><td class="${win === 'a' ? 'lead' : ''}">${has(a) && has(b) ? (lowWins ? fmtDelta((a - b) / 1000) : plus(a - b)) : '–'}</td></tr>`;
    };
    const auto = (k) => { const c = CARS.find((x) => x.key === k); return c ? esc(c.name) : '–'; };
    const autoZeile = (name, mein, sein) => `<tr><th scope="row">${name}</th><td>${auto(mein)}</td><td>${auto(sein)}</td><td></td></tr>`;
    // Lieblingsauto nur, wenn der Freund seine Statistik öffentlich zeigt (sonst fav = null). Server ohne fav: gewähltes Auto wie bisher
    const liebling = (Object.entries(save.carRuns || {}).sort((a, b) => b[1] - a[1])[0] || [save.cars.selected])[0];
    const autos = 'fav' in B ? (B.fav ? autoZeile(th('duel.compare.favoriteCar'), liebling, B.fav) : '') : B.car || f.car ? autoZeile(th('duel.car'), save.cars.selected, B.car || f.car) : '';
    const tt = WORLD_IDS.map((id) => worldById(id)).map((w) => row(th(`world.${w.id}.title`), A.tt?.[ttKey(w.id)], B.tt?.[ttKey(w.id)], (ms) => fmtTime(ms / 1000), true, ttKey(w.id))).join('');
    show(`<div class="dpanel"><div class="dhead"><h2>${th('duel.compare.title', { name: B.name || f.name })}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div>
      <div class="dscroll">
        <table class="dcmpt"><thead><tr><th></th><th scope="col">${th('duel.compare.you')}</th><th scope="col" translate="no">${esc(B.name || f.name)}</th><th scope="col">${th('duel.compare.gap')}</th></tr></thead>
          <tbody>${autos}<tr class="sec"><th colspan="4">${th('duel.compare.records')}</th></tr>
          ${row(th('mode.classic.name'), A.best, B.best, zahl)}${row(th('mode.wrongway.name'), A.gbest, B.gbest, zahl)}
          <tr class="sec"><th colspan="4">${th('duel.compare.timeTrials')}</th></tr>${tt}</tbody></table>
        <p class="dnote">${th('duel.compare.note')}</p>
        <div class="dbtns wide"><button class="carbtn go" data-inv>${th('duel.invite.button')}</button><button class="dsmall" data-back>${th('common.back')}</button></div>
      </div></div>`, (el) => {
      el.querySelector('[data-inv]').addEventListener('click', () => invite(f));
      el.querySelector('[data-back]').addEventListener('click', () => openLobby());
      const zeilen = [...el.querySelectorAll('.dcmpt tr[data-k]')];
      geister.then((l) => {
        if (!ok()) return;
        for (const g of l) {
          const z = zeilen.find((x) => x.isConnected && x.dataset.k === g.key);      // nur Strecken- und Regelversion von heute
          if (!z || z.querySelector('.dgeist')) continue;
          const b = document.createElement('button');
          b.className = 'dsmall dgeist'; b.textContent = t('duel.ghost.button'); b.setAttribute('aria-label', t('duel.ghost.viewLabel', { name: f.name, world: () => t(`world.${String(g.key).split('|')[0]}.title`) }));
          b.addEventListener('click', () => { h.sound.play('tap', { gain: 0.5 }); openGeist(g, f); });
          z.cells[0].append(b);
        }
      });
    });
  }

  // ---------------------------------------------------------------- Vorschau einer freigegebenen Fahrt: alles in einem Block, Start von hier
  function openGeist(g, f) {
    const W = worldById(String(g.key).split('|')[0]), wagen = CARS.find((c) => c.key === TT.loaner), zeit = g.time / 1000, meine = ttBest(save, W.id);
    const zeile = (l, b, s = '') => `<div><dt>${l}</dt><dd><b>${b}</b>${s ? `<small>${s}</small>` : ''}</dd></div>`;
    show(`<div class="dpanel"><div class="dhead"><h2>${th('duel.ghost.heading')}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div>
      <div class="dscroll">
        <div class="dgv">
          <div class="dgk" style="background-image:linear-gradient(var(--zur-seite,90deg),rgba(9,10,15,.88),rgba(9,10,15,.35)),url('assets/menus/welten/${W.id}.webp')">${av(f, 'md')}<span><small>${th('duel.ghost.sharedBy')}</small><b translate="no">${esc(f.name)}</b></span></div>
          <dl>
            ${zeile(th('duel.car'), wagen ? esc(wagen.name) : th('duel.ghost.loaner'), th('duel.ghost.carNote'))}
            ${zeile(th('duel.ghost.time'), fmtTime(zeit), meine ? th('duel.ghost.toYourBest', { delta: () => fmtDelta(zeit - meine.time) }) : th('duel.ghost.noBest'))}
            ${zeile(th('duel.ghost.world'), th(`world.${W.id}.title`), th(`world.${W.id}.region`))}
            ${zeile(th('duel.ghost.track'), th('common.unit.km', { n: TT.lengthM / 1000 }), th('duel.ghost.trackInfo', { count: TT.gates, km: TT.lengthM / 1000 }))}
            ${zeile(th('duel.ghost.rules'), th('duel.ghost.rulesTime', { start: TT.startS, bonus: TT.bonusS }), th('duel.ghost.rulesInfo'))}
          </dl>
        </div>
      </div>
      <div class="dbtns wide"><button class="carbtn go" data-los>${th('duel.ghost.start')}</button><button class="dsmall" data-back>${th('common.back')}</button></div></div>`, (el) => {
      el.querySelector('[data-back]').addEventListener('click', () => openCompare(f));
      el.querySelector('[data-los]').addEventListener('click', () => { closeUi(); h.startGhost({ kind: 'friend', id: g.id, name: f.name, key: g.key }, W.id); });
    });
  }

  // ---------------------------------------------------------------- Geteilte Zeitrennen-Geister (Punkt 33)
  async function loadShared(el) {
    const box = el.querySelector('#dshared');
    if (!box) return;
    let mine;
    try { mine = await ruf('autobahn_ghost_mine', auth()); } catch { return; }   // ohne Migration: Bereich bleibt leer
    if (!Array.isArray(mine) || !mine.length || !box.isConnected) return;
    const wname = (key) => { const id = WORLD_IDS.find((w) => ttKey(w) === key); return id ? th(`world.${id}.title`) : esc(key.split('|')[0]); };
    box.innerHTML = `<h3 class="th">${th('duel.shared.heading')} <span class="thsub">${th('duel.shared.note')}</span></h3>
      <ul class="dshl">${mine.map((g) => `<li><span><b>${wname(g.key)}</b><small>${th('duel.shared.item', { time: () => fmtTime(g.time / 1000), count: g.to.length })}</small></span><button class="dsmall" data-unshare="${esc(g.key)}">${th('duel.shared.revoke')}</button></li>`).join('')}</ul>`;
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-unshare]');
      if (!b) return;
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = t('duel.shared.revokeSure'); return; }
      const ok = live();
      try { const r = await ruf('autobahn_ghost_revoke', { ...auth(), p_key: b.dataset.unshare, p_viewer: null }); if (!ok()) return; openLobby(r && r.ok ? () => th('duel.shared.revoked') : () => th('duel.error.failed')); } catch { if (ok()) openLobby(() => th(OFFLINE)); }
    });
  }
  /** Bestzeit-Geist bewusst an ausgewählte Freunde senden (aufgerufen von der Ergebniskarte oder der Startseite) */
  async function shareGhost(g) {
    const panel = (body, bind) => show(`<div class="dpanel"><div class="dhead"><h2>${th('duel.share.heading')}</h2><button class="dclose" data-x aria-label="${th('common.close')}">✕</button></div>${body}</div>`, bind);
    if (!save.profile.name || !save.profile.token) { panel(`<p class="dmsg">${th('duel.error.profile')}</p>`); return; }
    panel(`<p class="dmsg">${th('common.loading')}</p>`);
    let shared = []; const ok = live();
    try { await loadFriends(); } catch (e) { if (!ok()) return; panel(`<p class="dmsg">${th(e.status === 404 ? MISSING : OFFLINE)}</p>`); return; }
    try { const mine = await ruf('autobahn_ghost_mine', auth()); const m = Array.isArray(mine) && mine.find((x) => x.key === g.key); if (m) shared = m.to; } catch { /* Vorauswahl leer */ }
    if (!ok()) return;
    const acc = freunde();
    if (!acc.length) { panel(`<p class="dmsg">${th('duel.share.noFriends')}</p><div class="dbtns wide"><button class="carbtn go" data-lobby>${th('duel.share.openFriends')}</button></div>`, (el) => el.querySelector('[data-lobby]').addEventListener('click', () => openLobby())); return; }
    panel(`<div class="dscroll">
        <p class="gsharesub"><b>${th(`world.${worldById(g.world).id}.title`)}</b> · <span>${fmtTime(g.time)}</span></p>
        <p class="dnote">${th('duel.share.note')}</p>
        <ul class="dpick">${acc.map((f) => `<li><label>${av(f)}<span translate="no">${esc(f.name)}</span><input type="checkbox" value="${esc(f.id)}" ${shared.includes(f.id) ? 'checked' : ''}></label></li>`).join('')}</ul>
        <p class="dmsg" id="dmsg" role="status"></p>
        <div class="dbtns wide"><button class="carbtn go" data-send>${th('duel.share.send')}</button><button class="dsmall" data-x>${th('common.cancel')}</button></div>
      </div>`, (el) => {
      el.querySelector('[data-send]').addEventListener('click', async (e) => {
        const b = e.currentTarget, to = [...el.querySelectorAll('.dpick input:checked')].map((i) => i.value), msg = (text) => { el.querySelector('#dmsg').textContent = text; };
        b.disabled = true; msg(t('duel.sending'));
        try {
          const ms = Math.round(g.time * 1000), splits = g.splits.map((x) => Math.round(x * 1000)); splits[splits.length - 1] = ms;
          const s1 = await ruf('autobahn_tt_submit', { ...auth(), p_key: g.key, p_time_ms: ms, p_splits: splits });
          if (!s1 || !s1.ok) { msg(t(errKey(s1, 'duel.share.timeRejected'))); b.disabled = false; return; }
          const r = await ruf('autobahn_ghost_publish', { ...auth(), p_key: g.key, p_time_ms: ms, p_data: g.data, p_to: to });
          if (!r || !r.ok) { msg(t(errKey(r, 'duel.share.failed'))); b.disabled = false; return; }
          if (!root.isConnected || root.hidden) return;
          panel(`<p class="dmsg">${r.shared ? th('duel.share.done', { count: r.shared }) : th('duel.share.revokedAll')}</p><div class="dbtns wide"><button class="carbtn go" data-x>${th('duel.done')}</button></div>`);
        } catch (err) { msg(t(err.status === 404 ? MISSING : NOCHMAL)); b.disabled = false; }
      });
    });
  }

  // ---------------------------------------------------------------- Einladungen
  async function invite(f, rematch = false) {
    if (!f || M || waitInv) return;
    const ok = live();
    try {
      const r = await ruf('autobahn_invite', { ...auth(), p_friend: f.id });
      if (!ok()) { if (r && r.ok) ruf('autobahn_invite_set', { ...auth(), p_invite: r.id, p_action: 'cancel' }).catch(() => {}); return; }
      if (!r || !r.ok) { openLobby(() => th(errKey(r, 'duel.invite.failed'))); return; }
      waitInv = { id: r.id, seed: r.seed, opp: f, t0: Date.now() };
      show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(f, 'big')}<h2>${th('duel.invite.waiting', { name: f.name })}</h2><p class="dmsg" id="dwm">${rematch ? th('duel.invite.rematchSent', { name: f.name }) : th('duel.invite.sent', { name: f.name })}</p><button class="carbtn wide" id="dcancel">${th('common.cancel')}</button></div>`, (el) => {
        el.querySelector('#dcancel').addEventListener('click', () => { einladungWeg(); openLobby(); });
      });
      startPolling(2000);
    } catch (e) { if (ok()) openLobby(() => th(e.status === 404 ? MISSING : OFFLINE)); }
  }
  function startPolling(ms = 0) {
    clearTimeout(pollT);
    const every = ms || (waitInv ? 2000 : lobbyOpen || offen ? 3500 : 7000);
    pollT = setTimeout(poll, every);
  }
  async function poll() {
    try {
      // Frist läuft auch ohne Netz ab: das Warten endet immer
      if (waitInv && Date.now() - waitInv.t0 > EINLADUNG_MS) { waitInv = null; openLobby(() => th('duel.invite.noAnswer')); return; }
      if (!save.profile.token || !navigator.onLine || document.hidden) return;
      if (M) return;                                                     // im Match keine neuen Einladungen
      const run = h.getRun();
      const r = await ruf('autobahn_invites_poll', auth());
      if (!r) return;
      if (waitInv) {
        const o = (r.out || []).find((x) => x.id === waitInv.id);
        if (o && o.status === 'accepted') { const w = waitInv; waitInv = null; return startMatch(w.id, w.seed, true, w.opp); }
        if (o && (o.status === 'declined' || o.status === 'cancelled')) {
          const nm = waitInv.opp.name; waitInv = null; openLobby(o && o.status === 'declined' ? () => th('duel.invite.declined', { name: nm }) : () => th('duel.invite.noAnswer')); return;
        }
      }
      const rein = (r.in || []).filter((x) => x.from && !gesperrt(x.from.id));
      if (offen && !rein.some((x) => x.id === offen.inv.id)) einladungVorbei();
      const inv = rein.find((x) => !shownInv.has(x.id));
      if (inv && !offen && run.mode === 'idle' && !waitInv) { shownInv.add(inv.id); offen = { inv, bis: Date.now() + EINLADUNG_MS, gemeldet: false }; einladungZeigen(); }
    } catch { /* Server ohne Funktionen oder offline */ } finally { if (!M && (lobbyOpen || waitInv || offen || freunde().length)) startPolling(); }
  }

  // Eine Einladung legt sich nie über ein Fenster oder eine Seite: Dann steht oben ein Hinweis, und sie geht auf, sobald alles zu ist.
  // Die Frist läuft dabei weiter; der Server nimmt eine abgelaufene Einladung nicht mehr an.
  let offen = null, offenT = null, hinweisT = null;
  /** titel, text: HTML aus th() */
  function melde(f, titel, text) {
    hinweis.innerHTML = `${av(f)}<span><b>${titel}</b><small>${text}</small></span>`; hinweis.hidden = false;
    const bis = Date.now() + 7000;
    clearInterval(hinweisT); hinweisT = setInterval(() => { if (Date.now() > bis || h.getRun().mode !== 'idle') { hinweis.hidden = true; clearInterval(hinweisT); } }, 250);      // nie während einer Fahrt
  }
  function einladungVorbei() {
    const f = offen.inv.from; offen = null; clearTimeout(offenT);
    if (h.getRun().mode === 'idle' && !M) melde(f, th('duel.invite.expiredTitle'), th('duel.invite.expiredText', { name: f.name }));
  }
  /** eigenes Fenster offen: nur die Freundesliste ohne angefangene Eingabe und das Matchergebnis (Revanche) machen Platz */
  function platzFrei() {
    if (M || waitInv || h.getRun().mode !== 'idle') return false;
    if (root.hidden) return h.frei();
    const q = root.querySelector('#dq');
    return h.oben() === '#duel' && (q ? !q.value.trim() && document.activeElement !== q : !!root.querySelector('.dres'));
  }
  function einladungZeigen() {
    clearTimeout(offenT);
    if (!offen) return;
    if (Date.now() > offen.bis) { einladungVorbei(); return; }
    if (platzFrei()) { const { inv } = offen; offen = null; hinweis.hidden = true; askInvite(inv); return; }
    if (h.getRun().mode === 'idle' && !offen.gemeldet) { offen.gemeldet = true; h.sound.play('coins', { gain: 0.4 }); melde(offen.inv.from, th('duel.invite.pendingTitle', { name: offen.inv.from.name }), th('duel.invite.pendingText')); }
    offenT = setTimeout(einladungZeigen, 300);
  }
  function askInvite(inv) {
    const f = inv.from;
    h.sound.play('coins', { gain: 0.5 });
    const rev = lastOpp && lastOpp.id && lastOpp.id === f.id && Date.now() - lastOpp.t < 300000;
    show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(f, 'big')}<h2>${rev ? th('duel.invite.wantsRematch', { name: f.name }) : th('duel.invite.challenge', { name: f.name })}</h2><p class="dmsg">${th('duel.invite.format', { rounds: ROUNDS })}</p>
      <button class="carbtn go wide" id="dacc">${th('duel.invite.accept')}</button><button class="carbtn wide" id="ddec">${th('duel.invite.decline')}</button></div>`, (el) => {
      el.querySelector('#dacc').addEventListener('click', async (e) => {
        if (e.currentTarget.disabled) return;
        e.currentTarget.disabled = true;                  // Doppeltipp nimmt nicht zweimal an
        const ok = live();
        try {
          const r = await ruf('autobahn_invite_set', { ...auth(), p_invite: inv.id, p_action: 'accept' });
          if (!ok() || M) return;
          if (!r || !r.ok) { openLobby(() => th(errKey(r, 'duel.invite.gone'))); return; }
          startMatch(inv.id, r.seed, false, r.from || f);
        } catch { if (ok()) openLobby(() => th(OFFLINE)); }
      });
      el.querySelector('#ddec').addEventListener('click', () => { ruf('autobahn_invite_set', { ...auth(), p_invite: inv.id, p_action: 'decline' }).catch(() => {}); closeUi(); });
    });
  }

  // ---------------------------------------------------------------- Match
  function startMatch(id, seed, host, opp) {
    clearTimeout(pollT);
    M = { id, seed: seed | 0, host, opp: { ...opp }, round: 0, wins: [0, 0], phase: 'connect', lastRx: Date.now(), heard: false, my: null, their: null, pos: null, ghost: null, sendT: 0 };
    show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(opp, 'big')}<h2>${th('duel.connect.title', { name: opp.name })}</h2><p class="dmsg">${th('duel.connect.text')}</p><button class="carbtn wide" id="dleave">${th('common.cancel')}</button></div>`, (el) => {
      el.querySelector('#dleave').addEventListener('click', () => abort(th('duel.abort.byYou'), true));
    });
    const m = M;
    try {
      M.ch = new Channel(`ho-duel-${id}`, (ev, p) => { if (M === m && p && typeof p === 'object') onMsg(ev, p); }, (s) => { if (M === m && (s === 'error' || s === 'closed') && M.phase !== 'done') abort(th('duel.abort.lost')); });
    } catch { abort(th('duel.abort.noConnection')); return; }
    M.hiT = setInterval(() => { if (M) M.ch.send('hi', { ...me(), host, regel: FAIR }); }, 1000);
    M.watch = setInterval(() => {
      if (!M) return;
      if (M.phase !== 'run' || h.getRun().mode !== 'run') M.ch.send('ping', {});
      const limit = M.heard ? LOST_AFTER : 30000;
      if (Date.now() - M.lastRx > limit) abort(M.heard ? th('duel.abort.lost') : th('duel.abort.notJoined', { name: M.opp.name }));
    }, 1000);
  }
  function onMsg(ev, p) {
    if (!M) return;
    M.lastRx = Date.now();
    if (ev === 'hi') {
      if (!M.heard) {
        M.heard = true; clearInterval(M.hiT); M.ch.send('hi', { ...me(), host: M.host, regel: FAIR });
        // andere Spielfassung = anderer Verkehr und andere Strecke: kein faires Match (ältere Fassungen schicken gar keine Angabe)
        if (p.regel !== FAIR) { abort(th('duel.abort.version', { name: M.opp.name }), true); return; }
        Object.assign(M.opp, { name: String(p.name || M.opp.name || '').slice(0, 24), avatar: typeof p.avatar === 'string' && p.avatar.startsWith('av:') ? p.avatar : null, car: p.car, cos: p.cos, sel: p.sel || null, low: Number.isFinite(p.low) ? Math.max(0, Math.min(0.1, p.low)) : 0, id: p.id || M.opp.id });
        const oi = CARS.find((c) => c.key === p.car);
        if (oi && hasModel(oi.shape)) loadModel(oi.shape);      // Modell des Gegners schon während des Countdowns laden
        if (M.host) spaeter(nextRound, 1200);
      }
    } else if (ev === 'go') { if (!M.host && p.r === M.round + 1 && p.r <= ROUNDS) countdown(p.r); }
    else if (ev === 'p') { if (p.r === M.round && Number.isFinite(p.d) && Number.isFinite(p.x)) M.pos = { x: grenze(p.x, -15, 15), d: grenze(p.d, 0, 1e6), s: grenze(p.s, 0, 160), sc: grenze(p.sc, 0, 1e9), at: performance.now() }; }
    else if (ev === 'cr') {
      if (p.r !== M.round) return;
      // Gegenüber wiederholt sein Ergebnis: meins kam dort nicht an – einmal nachreichen
      if (M.their) { if (M.my && !p.nach) M.ch.send('cr', { r: M.round, ...M.my, nach: true }); return; }
      if (M.phase === 'run') theirCrash({ t: grenze(p.t, 0, 1e5), d: grenze(p.d, 0, 1e6), alive: !!p.alive });
    }
    else if (ev === 'bye') abort(th('duel.abort.oppLeft', { name: M.opp.name }));
  }
  /** Zeitschaltung, die nur im selben Match noch wirkt */
  function spaeter(f, ms) { const m = M; setTimeout(() => { if (M && M === m) f(); }, ms); }
  function nextRound() {
    if (!M) return;
    const r = M.round + 1;
    M.ch.send('go', { r });
    countdown(r);
  }
  function countdown(r) {
    if (!M || M.round >= r) return;
    M.round = r; M.my = null; M.their = null; M.pos = null; M.phase = 'count';
    h.toIdle();
    let n = 3;
    const tick = () => {
      show(`<div class="dcount"><p>${th('duel.round.of', { round: r, total: ROUNDS })}</p><b>${n > 0 ? n : th('duel.round.go')}</b><span translate="no">${esc(save.profile.name)} ${M.wins[0]} : ${M.wins[1]} ${esc(M.opp.name)}</span></div>`);
      h.sound.play('tap', { gain: 0.8, rate: n > 0 ? 1 : 1.5 });
      if (n === 0) {
        spaeter(() => { closeUi(); M.phase = 'run'; buildGhost(); h.startRound(M.seed + r * 7919); updateHud(); }, 350);
        return;
      }
      n--; spaeter(tick, 900);
    };
    tick();
  }
  /** eigener Crash (endRun im Spiel) */
  function onRunEnd(info) {
    if (!M || M.phase !== 'run' || M.stopping) return;
    M.my = { t: info.runT, d: info.d };
    M.ch.send('cr', { r: M.round, t: info.runT, d: info.d });
    if (M.their) resolve();
    else { clearInterval(M.waitT); M.waitT = setInterval(() => { if (M && M.my && !M.their && M.phase === 'run') M.ch.send('cr', { r: M.round, t: M.my.t, d: M.my.d }); }, 1500); }
  }
  function theirCrash(p) {
    if (M.their) return;
    M.their = { t: p.t, d: p.d, alive: !!p.alive };
    if (!M.my && !nochHinten()) return gewonnen();
    if (M.my) resolve();
  }
  /** Du hast gebremst und deine gewertete Zeit liegt noch unter der des Gegners: weiterfahren, bis du ihn eingeholt hast */
  function nochHinten() { const run = h.getRun(); return !M.their.alive && run.rueck > 0.3 && run.runT <= M.their.t; }
  /** du fährst noch: Runde gewonnen, endet jetzt auch für dich */
  function gewonnen() {
      const run = h.getRun(), p = M.their;
      M.my = { t: Math.max(run.runT, p.t + 0.001), d: run.d, alive: true };
      M.stopping = true; h.endRound('Runde gewonnen' /* Kennung für endRun in main.js, nicht der Anzeigetext */); M.stopping = false;
      M.ch.send('cr', { r: M.round, t: M.my.t, d: M.my.d, alive: true });   // dem anderen sagen: Runde vorbei, ich war noch drin
      resolve();
  }
  function resolve() {
    if (!M || M.phase !== 'run') return;
    M.phase = 'end'; clearInterval(M.waitT);
    const a = M.my, b = M.their;
    let iWin;
    if (a.alive) iWin = true;
    else if (b.alive) iWin = false;
    else if (Math.abs(a.t - b.t) > 0.05) iWin = a.t > b.t;
    else if (Math.abs(a.d - b.d) > 0.5) iWin = a.d > b.d;
    else iWin = M.host;
    M.wins[iWin ? 0 : 1]++;
    h.sound.play(iWin ? 'win' : 'tap', { gain: 0.8 });
    hideGhost();
    const last = M.round >= ROUNDS;
    spaeter(() => {
      if (last) return matchEnd();
      show(`<div class="dpanel dres">${walletHTML({ locked: true })}<p class="dk">${th('duel.round.of', { round: M.round, total: ROUNDS })}</p><h2 class="${iWin ? 'win' : 'loss'}">${iWin ? th('duel.round.won') : th('duel.round.lost')}</h2>
        <div class="dvs"><span>${av(me())}<b translate="no">${esc(save.profile.name)}</b><i>${th('common.unit.m', { n: String(Math.round(a.d)) })}</i></span><strong>${M.wins[0]} : ${M.wins[1]}</strong><span>${av(M.opp)}<b translate="no">${esc(M.opp.name)}</b><i>${th('common.unit.m', { n: String(Math.round(b.d)) })}</i></span></div>
        <p class="dmsg">${th('duel.round.next')}</p></div>`);
      if (M.host) spaeter(nextRound, 4200);
    }, 1400);
  }
  function matchEnd() {
    const won = M.wins[0] > M.wins[1];
    M.phase = 'done';
    const C = save.career;
    C.matches1v1 = (C.matches1v1 || 0) + 1;
    if (won) C.wins1v1 = (C.wins1v1 || 0) + 1;
    writeSave(save);
    if (h.onMatch) h.onMatch(won);      // Battle Pass: XP und Missionen
    pushProfile(save).catch(() => {});
    const opp = M.opp, w = [...M.wins];
    leave(false);
    h.toIdle();
    show(`<div class="dpanel dres">${walletHTML({ locked: true })}<p class="dk">${th('duel.match.over')}</p><h2 class="${won ? 'win' : 'loss'}">${won ? th('duel.match.youWin') : th('duel.match.oppWins', { name: opp.name })}</h2>
      <div class="dvs"><span>${av(me())}<b translate="no">${esc(save.profile.name)}</b></span><strong>${w[0]} : ${w[1]}</strong><span>${av(opp)}<b translate="no">${esc(opp.name)}</b></span></div>
      <p class="dmsg">${th('duel.match.totalWins', { count: C.wins1v1 || 0 })}</p>
      ${won ? `<button class="carbtn go wide" data-x>${th('duel.done')}</button>` : `<p class="dmsg">${th('duel.rematch.question')}</p><button class="carbtn go wide" id="drev">${th('duel.rematch.ask')}</button><button class="carbtn wide" data-x>${th('duel.rematch.no')}</button>`}</div>`, (el) => {
      const b = el.querySelector('#drev');
      if (b) b.addEventListener('click', async () => {
        b.disabled = true;
        try { if (!friends.some((f) => f.id === opp.id)) await loadFriends(); } catch { /* unten */ }
        const f = friends.find((x) => x.id === opp.id && x.status === 'accepted') || (opp.id ? { ...opp } : null);
        if (!f) { openLobby(() => th('duel.rematch.failed')); return; }
        invite(f, true);
      });
    });
    lastOpp = { id: opp.id, t: Date.now() };
  }
  /** text: HTML aus th() */
  function abort(text, mine = false) {
    if (!M) return;
    if (mine && M.ch) M.ch.send('bye', {});
    const wasRun = M.phase === 'run';
    leave(false);
    if (wasRun || h.getRun().mode !== 'idle') h.toIdle();
    show(`<div class="dpanel dres">${walletHTML({ locked: true })}<h2 class="loss">${th('duel.abort.title')}</h2><p class="dmsg">${text}</p><button class="carbtn wide" data-x>${th('common.ok')}</button></div>`);
  }
  function leave(sendBye) {
    if (!M) return;
    if (sendBye && M.ch) M.ch.send('bye', {});
    clearInterval(M.hiT); clearInterval(M.watch); clearInterval(M.waitT);
    const ch = M.ch;
    if (ch) setTimeout(() => ch.close(), 300);
    dropGhost(); hud.hidden = true; stage.classList.remove('duel');
    M = null;
    h.onDuelEnd();
    startPolling();
  }

  // ---------------------------------------------------------------- Gegner: Geisterauto und Anzeige
  function buildGhost() {
    stage.classList.add('duel');
    const info = CARS.find((c) => c.key === M.opp.car) || CARS[0];
    const kit = info.model && M.opp.sel ? cleanSel(M.opp.sel)?.kit : null;
    const ready = (!hasModel(info.shape) || usesModel(info.shape)) && kitBereit(info.shape, kit);
    const key = `${info.key}:${ready}`;
    if (M.ghost && M.ghost.key === key) { M.ghost.car.group.visible = false; return; }
    dropGhost();
    // Modell noch nicht geladen: kurz Ersatz, danach das echte Auto des Gegners
    if (!ready) Promise.all([loadModel(info.shape), kitLaden(info.shape, kit)]).then(() => { if (M && M.ghost && M.ghost.key === key) { const v = M.ghost.car.group.visible; buildGhost(); if (M.ghost) M.ghost.car.group.visible = v; } });
    let car;
    try { car = buildCar(info.shape, 0xd9dde1); } catch { car = buildCar('golf', 0xd9dde1, { code: true }); }
    if (info.model && M.opp.sel) { try { applyCustom(car, cleanSel(M.opp.sel)); if (car.ug && !car.ug.set.on) car.group.remove(car.ug.light); } catch (e) { console.warn('1v1: Optik des Gegners nicht übernommen', e); } }
    if (M.opp.low) lowerCar(car, M.opp.low);
    car.group.traverse((o) => {
      if (!o.isMesh) return;
      o.material = [].concat(o.material).map((m) => { const c = m.clone(); c.transparent = true; c.opacity = 0.55; c.depthWrite = false; return c; });
      if (o.material.length === 1) o.material = o.material[0];
      o.castShadow = false;
    });
    car.group.visible = false;
    h.scene.add(car.group);
    M.ghost = { car, key };
    kitErsetzen(car, kit, () => { if (M && M.ghost && M.ghost.car === car) { const v = car.group.visible; dropGhost(); buildGhost(); if (M.ghost) M.ghost.car.group.visible = v; } });
  }
  /** Gegnerauto entfernen und seine Grafikdaten freigeben (Modellwechsel, Matchende) */
  function dropGhost() {
    if (!M || !M.ghost) return;
    const { car } = M.ghost; M.ghost = null;
    h.scene.remove(car.group);
    car.group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) m.dispose(); });      // Kopien aus buildGhost
    disposeCar(car);
  }
  function hideGhost() { if (M && M.ghost) M.ghost.car.group.visible = false; }
  function updateHud() {
    if (!M) return;
    hud.hidden = false; M.abstand = null;
    hud.innerHTML = `${av(M.opp)}<span class="dhn" translate="no">${esc(M.opp.name)}<small id="dhd">–</small></span><b class="dhs">${M.wins[0]}:${M.wins[1]}</b>`;
  }
  /** Vorsprung und Punkte des Gegners: in jedem Bild, nach einem Sprachwechsel noch einmal mit denselben Werten */
  function zeigeAbstand() {
    const el = hud.querySelector('#dhd'), a = M && M.abstand;
    if (el && a) el.textContent = laufend('duel.hud.gap', { distance: `${a.diff >= 0 ? '+' : ''}${zahlBild(a.diff)}`, score: zahlBild(a.sc) });
  }
  beiWechsel(zeigeAbstand);
  /** jedes Bild während der Runde */
  function frame(dt) {
    if (!M || M.phase !== 'run') return;
    const run = h.getRun();
    if (M.their && !M.my && run.mode === 'run' && !nochHinten()) return gewonnen();
    M.sendT -= dt;
    if (M.sendT <= 0 && run.mode === 'run') { M.sendT = 0.1; M.ch.send('p', { r: M.round, x: +run.x.toFixed(2), d: Math.round(run.d * 10) / 10, s: Math.round(run.speed * 10) / 10, sc: Math.round(run.score) }); }
    const g = M.ghost, p = M.pos;
    if (!g || !p) return;
    const od = p.d + p.s * Math.min(0.5, (performance.now() - p.at) / 1000);
    const z = -(od - run.d);
    g.car.group.visible = z > -320 && z < 25 && !M.their;
    g.car.group.position.set(p.x, 0, z);
    M.abstand = { diff: Math.round(run.d - od), sc: p.sc || 0 };
    zeigeAbstand();
  }

  // Einladungen auch außerhalb der Lobby bemerken (wenn Freunde da sind)
  setTimeout(async () => { if (save.profile.token && navigator.onLine) { try { await loadFriends(); } catch { /* egal */ } startPolling(); } }, 4000);
  window.addEventListener('pagehide', () => { if (M && M.ch) M.ch.send('bye', {}); });

  return { openLobby, closeUi, frame, onRunEnd, shareGhost, openCompare, active: () => !!M && (M.phase === 'run' || M.phase === 'count' || M.phase === 'end'), get match() { return M; } };
}
