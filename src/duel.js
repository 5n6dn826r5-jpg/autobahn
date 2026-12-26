// Freunde und 1v1: Freundesliste über Supabase-Funktionen (supabase-1v1.sql), das Match über Supabase Realtime
// (Broadcast-Kanal je Einladung). 3 Runden, beide fahren gleichzeitig mit demselben Zufall (Verkehr, Wetter, Events).
// Wer zuerst crasht, verliert die Runde; sobald einer crasht, endet die Runde für beide. Ohne Polizei und Kontrollverlust.
// Bricht die Verbindung ab, wird das Match ohne Wertung beendet.
import { walletHTML, paintWallets } from './wallet.js?v=20261226051401';
import { rpc, SB_URL, KEY, pushProfile } from './online.js?v=20261226051401';
import { sauber } from './fremd.js?v=20261226051401';
import { buildCar, usesModel, hasModel, disposeCar } from './cars.js?v=20261226051401';
import { loadModel } from './glbcar.js?v=20261226051401';
import { CARS } from './garage.js?v=20261226051401';
import { applyCustom } from './custom.js?v=20261226051401';
import { customFor, selOf, writeSave, REGELN } from './save.js?v=20261226051401';
import { tuneOf, steerOf, lowerCar } from './tuning.js?v=20261226051401';
import { cleanSel } from './showroom.js?v=20261226051401';
import { kitBereit, kitErsetzen, kitLaden } from './bodykit.js?v=20261226051401';
import { avatarMarkup } from './profile.js?v=20261226051401';
import { framed, safeCos } from './cosmetics.js?v=20261226051401';
import { WORLD_IDS, worldById } from './worlds.js?v=20261226051401';
import { ttKey, ttBest, fmtTime, fmtDelta, TT } from './timetrial.js?v=20261226051401';
/** Kennung der Regeln: Beide im 1v1 brauchen denselben Verkehr und dieselbe Strecke */
const FAIR = `r${REGELN.klassisch}s${TT.version.track}`;

const ROUNDS = 3, LOST_AFTER = 10000, ANTWORT_MS = 12000, EINLADUNG_MS = 125000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ERR = { profil: 'Leg zuerst ein Fahrerprofil mit Namen an.', mehrdeutig: 'Mehrere Spieler heißen so – nimm die Fahrer-ID.', unbekannt: 'Kein Spieler gefunden.', selbst: 'Das bist du selbst.', schon: 'Schon befreundet oder angefragt.', zuviele: 'Zu viele offene Anfragen.', keinfreund: 'Nur Freunde können eingeladen werden.', abgelaufen: 'Die Einladung ist abgelaufen.', auth: 'Dein Online-Profil ist auf diesem Gerät nicht angemeldet.', keinebestzeit: 'Auf dem Server liegt eine andere Bestzeit – fahr die Zeit noch einmal und teile dann.', daten: 'Die Aufzeichnung ist beschädigt oder zu groß.' };
const MISSING = 'Das ist gerade nicht verfügbar. Versuch es später noch einmal.';
const OFFLINE = 'Gerade keine Verbindung.';
/** Serveraufruf mit Zeitgrenze: eine hängende Verbindung lässt keine Ansicht stehen */
const ruf = (fn, body) => new Promise((ok, nein) => {
  const t = setTimeout(() => nein(new Error(`${fn} zeit`)), ANTWORT_MS);
  rpc(fn, body).then(ok, nein).finally(() => clearTimeout(t));
});
/** Zahl aus einer fremden Nachricht: nur endliche Werte, auf den fahrbaren Bereich begrenzt */
const zahl = (v, lo, hi, sonst = lo) => (Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : sonst);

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
  const tag = (f) => { const d = f.at ? new Date(f.at) : null; return d && !isNaN(d) ? d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' }) : ''; };
  function lobbyHTML(msg = '') {
    const acc = freunde(), zu = friends.filter((f) => f.status === 'accepted' && gesperrt(f.id)), inc = friends.filter((f) => f.status === 'pending' && f.dir === 'in'), out = friends.filter((f) => f.status === 'pending' && f.dir === 'out');
    const tile = (f, inner, attrs = '') => `<li class="dtile lbbn bn-${safeCos(f.cos).b}" ${attrs}>${av(f, 'md')}<b>${esc(f.name)}</b><small>${f.status === 'pending' && tag(f) ? `${f.dir === 'in' ? 'Anfrage vom' : 'Angefragt am'} ${tag(f)}` : `${f.w1v1 || 0} 1v1-${+f.w1v1 === 1 ? 'Sieg' : 'Siege'}`}</small>${inner}</li>`;
    return `<div class="dpanel"><div class="dhead"><h2>1v1 gegen Freunde</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>${walletHTML()}
      <div class="dscroll">
        <p class="dcode">Deine Fahrer-ID <b>#${esc(save.profile.driverId)}</b> <button class="dsmall" id="dcopy">Kopieren</button></p>
        <div class="dadd"><input id="dq" placeholder="Spielername oder Fahrer-ID" maxlength="16" autocomplete="off"><button class="carbtn go" id="dadd">Hinzufügen</button></div>
        <p class="dmsg" id="dmsg" role="status">${esc(msg)}</p>
        <div class="dlists">
        ${inc.length ? `<h3 class="th">Anfragen</h3><ul class="dgrid">${inc.map((f) => tile(f, `<span class="dbtns"><button class="dsmall go" data-acc="${esc(f.id)}">Annehmen</button><button class="dsmall" data-dec="${esc(f.id)}">Nein</button></span><span class="dbtns"><button class="dsmall" data-blk="${esc(f.id)}" aria-label="${esc(f.name)} blockieren">Blockieren</button></span>`)).join('')}</ul>` : ''}
        <h3 class="th">Freunde <span class="thsub">– zum Einladen antippen</span></h3>
        <ul class="dgrid">${acc.length ? acc.map((f) => tile(f, `<button class="dsmall dx" data-rem="${esc(f.id)}" aria-label="${esc(f.name)} entfernen">✕</button><button class="dsmall dcmp" data-cmp="${esc(f.id)}" aria-label="Mit ${esc(f.name)} vergleichen">Vergleich</button>`, `data-inv="${esc(f.id)}" role="button" tabindex="0" aria-label="${esc(f.name)} einladen"`)).join('') : '<li class="empty">Noch keine Freunde – füge jemanden über Namen oder Fahrer-ID hinzu.</li>'}</ul>
        ${out.length ? `<h3 class="th">Gesendet</h3><ul class="dgrid">${out.map((f) => tile(f, `<span class="dwait">wartet auf Antwort</span><span class="dbtns"><button class="dsmall" data-rev="${esc(f.id)}" aria-label="Anfrage an ${esc(f.name)} zurückziehen">Zurückziehen</button></span>`)).join('')}</ul>` : ''}
        ${zu.length ? `<h3 class="th">Blockiert</h3><ul class="dgrid">${zu.map((f) => tile(f, `<span class="dwait">blockiert</span><button class="dsmall dx" data-rem="${esc(f.id)}" aria-label="${esc(f.name)} entfernen">✕</button>`)).join('')}</ul>` : ''}
        <div id="dshared"></div>
        </div>
        <p class="dnote">3 Runden · beide fahren gleichzeitig mit demselben Verkehr · wer zuerst crasht, verliert die Runde · ohne Polizei und Kontrollverlust</p>
      </div></div>`;
  }
  async function openLobby(msg = '') {
    if (!save.profile.name || !save.profile.token) { show(`<div class="dpanel"><div class="dhead"><h2>1v1</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>${walletHTML()}<p class="dmsg">${ERR.profil}</p></div>`); return; }
    lobbyOpen = true;
    show('<div class="dpanel"><p class="dmsg">Lädt …</p></div>');
    const ok = live();
    try { await loadFriends(); } catch (e) {
      if (!ok()) return;
      show(`<div class="dpanel"><div class="dhead"><h2>1v1</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>${walletHTML()}<p class="dmsg">${e.status === 404 ? MISSING : OFFLINE}</p><button class="carbtn wide" data-neu>Noch einmal versuchen</button></div>`, (el) => el.querySelector('[data-neu]').addEventListener('click', () => openLobby()));
      return;
    }
    if (!lobbyOpen || !ok()) return;
    show(lobbyHTML(msg), bindLobby);
    startPolling();
  }
  function bindLobby(el) {
    const msg = (t) => { const m = el.querySelector('#dmsg'); if (m) m.textContent = t; };      // Fenster kann inzwischen zu sein
    el.querySelector('#dcopy').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(save.profile.driverId); e.target.textContent = 'Kopiert ✓'; } catch { e.target.textContent = save.profile.driverId; } });
    const add = async () => {
      const q = el.querySelector('#dq').value.trim();
      const knopf = el.querySelector('#dadd');
      if (knopf.disabled) return;
      if (q.length < 2) { msg('Gib einen Spielernamen oder eine Fahrer-ID ein.'); return; }
      if (gesperrt(q.replace(/^#/, ''))) { msg('Diesen Spieler hast du blockiert.'); return; }
      const ok = live();
      knopf.disabled = true; msg('Wird gesendet …');
      try {
        const r = await ruf('autobahn_friend_add', { ...auth(), p_query: q.replace(/^#(?=\d{8}$)/, '') });
        if (!ok()) return;
        openLobby(r && r.ok ? (r.accepted ? 'Ihr seid jetzt Freunde!' : 'Anfrage gesendet.') : (ERR[r && r.err] || 'Hat nicht geklappt.'));
      } catch (e) { if (ok()) { knopf.disabled = false; msg(e.status === 404 ? MISSING : 'Gerade keine Verbindung – bitte noch einmal versuchen.'); } }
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
      if ((D.rem || D.blk) && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Sicher?'; return; }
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
        if (D.blk) openLobby('Spieler blockiert.'); else msg('Gerade keine Verbindung – bitte noch einmal versuchen.');
        return;
      }
      if (!ok()) return;
      openLobby(D.blk ? 'Spieler blockiert.' : D.rev ? 'Anfrage zurückgezogen.' : r === false && D.acc ? 'Diese Anfrage gibt es nicht mehr.'
        : { accept: 'Freund hinzugefügt.', decline: 'Anfrage abgelehnt.', remove: 'Freund entfernt. Geteilte Geister sind für euch beide nicht mehr sichtbar.' }[action]);
    });
    loadShared(el);
  }

  // ---------------------------------------------------------------- Vergleich je Modus und Strecke (Punkt 32)
  async function openCompare(f) {
    if (!f) return;
    show(`<div class="dpanel"><div class="dhead"><h2>Vergleich</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div><p class="dmsg">Lädt …</p></div>`);
    let r; const ok = live();
    // für mich freigegebene Fahrten dieses Freundes; ohne Antwort bleibt der Vergleich ohne die Knöpfe „Geist“
    const geister = ruf('autobahn_ghost_inbox', auth()).then((l) => (Array.isArray(l) ? l : []).filter((g) => g && g.id && g.time > 0 && g.by && String(g.by.id) === String(f.id)), () => []);
    try { r = await ruf('autobahn_friend_compare', { ...auth(), p_other: f.id }); } catch (e) {
      if (!ok()) return;
      show(`<div class="dpanel"><div class="dhead"><h2>Vergleich</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div><p class="dmsg">${e.status === 404 ? MISSING : OFFLINE}</p><button class="dsmall" data-back>Zurück</button></div>`, (el) => el.querySelector('[data-back]').addEventListener('click', () => openLobby()));
      return;
    }
    if (!ok()) return;
    if (!r || !r.ok) { openLobby(ERR[r && r.err] || 'Vergleich nicht möglich.'); return; }
    const A = r.me || {}, B = r.friend || {};
    const pts = (v) => Number(v).toLocaleString('de-DE');
    const row = (label, a, b, fmt, lowWins = false, key = '') => {
      const has = (v) => v !== null && v !== undefined && v > 0;
      const win = has(a) && has(b) ? (lowWins ? (a < b ? 'a' : b < a ? 'b' : '') : (a > b ? 'a' : b > a ? 'b' : '')) : has(a) ? 'a' : has(b) ? 'b' : '';
      return `<tr${key ? ` data-k="${esc(key)}"` : ''}><th scope="row">${label}</th><td class="${win === 'a' ? 'lead' : ''}">${has(a) ? fmt(a) : '–'}</td><td class="${win === 'b' ? 'lead' : ''}">${has(b) ? fmt(b) : '–'}</td><td class="${win === 'a' ? 'lead' : ''}">${has(a) && has(b) ? (lowWins ? fmtDelta((a - b) / 1000) : `${a < b ? '−' : '+'}${pts(Math.abs(a - b))}`) : '–'}</td></tr>`;
    };
    const auto = (k) => { const c = CARS.find((x) => x.key === k); return c ? esc(c.name) : '–'; };
    const autoZeile = (name, mein, sein) => `<tr><th scope="row">${name}</th><td>${auto(mein)}</td><td>${auto(sein)}</td><td></td></tr>`;
    // Lieblingsauto nur, wenn der Freund seine Statistik öffentlich zeigt (sonst fav = null). Server ohne fav: gewähltes Auto wie bisher
    const liebling = (Object.entries(save.carRuns || {}).sort((a, b) => b[1] - a[1])[0] || [save.cars.selected])[0];
    const autos = 'fav' in B ? (B.fav ? autoZeile('Lieblingsauto', liebling, B.fav) : '') : B.car || f.car ? autoZeile('Auto', save.cars.selected, B.car || f.car) : '';
    const tt = WORLD_IDS.map((id) => worldById(id)).map((w) => row(w.title, A.tt?.[ttKey(w.id)], B.tt?.[ttKey(w.id)], (ms) => fmtTime(ms / 1000), true, ttKey(w.id))).join('');
    show(`<div class="dpanel"><div class="dhead"><h2>Du gegen ${esc(B.name || f.name)}</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>
      <div class="dscroll">
        <table class="dcmpt"><thead><tr><th></th><th scope="col">Du</th><th scope="col">${esc(B.name || f.name)}</th><th scope="col">Abstand</th></tr></thead>
          <tbody>${autos}<tr class="sec"><th colspan="4">Rekorde je Modus</th></tr>
          ${row('Klassisch', A.best, B.best, pts)}${row('Geisterfahrer', A.gbest, B.gbest, pts)}
          <tr class="sec"><th colspan="4">Zeitrennen je Strecke</th></tr>${tt}</tbody></table>
        <p class="dnote">Zeiten zählen nur mit gleicher Strecken-, Fahrzeug- und Regelversion. Ein Strich heißt: noch keine gemeldete Zeit.</p>
        <div class="dbtns wide"><button class="carbtn go" data-inv>1v1 einladen</button><button class="dsmall" data-back>Zurück</button></div>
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
          b.className = 'dsmall dgeist'; b.textContent = 'Geist'; b.setAttribute('aria-label', `Geist von ${f.name} auf ${z.cells[0].textContent} ansehen`);
          b.addEventListener('click', () => { h.sound.play('tap', { gain: 0.5 }); openGeist(g, f); });
          z.cells[0].append(b);
        }
      });
    });
  }

  // ---------------------------------------------------------------- Vorschau einer freigegebenen Fahrt: alles in einem Block, Start von hier
  function openGeist(g, f) {
    const W = worldById(String(g.key).split('|')[0]), wagen = CARS.find((c) => c.key === TT.loaner), t = g.time / 1000, meine = ttBest(save, W.id);
    const zeile = (l, b, s = '') => `<div><dt>${l}</dt><dd><b>${b}</b>${s ? `<small>${s}</small>` : ''}</dd></div>`;
    show(`<div class="dpanel"><div class="dhead"><h2>Geist</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>
      <div class="dscroll">
        <div class="dgv">
          <div class="dgk" style="background-image:linear-gradient(90deg,rgba(9,10,15,.88),rgba(9,10,15,.35)),url('assets/menus/welten/${W.id}.webp')">${av(f, 'md')}<span><small>Freigegebene Fahrt von</small><b>${esc(f.name)}</b></span></div>
          <dl>
            ${zeile('Auto', wagen ? esc(wagen.name) : 'Leihwagen', 'Einheitswagen, Serie, für beide gleich')}
            ${zeile('Zeit', fmtTime(t), meine ? `${fmtDelta(t - meine.time)} zu deiner Bestzeit` : 'Du hast hier noch keine Bestzeit')}
            ${zeile('Welt', W.title, W.region)}
            ${zeile('Strecke', `${TT.lengthM / 1000} km`, `${TT.gates} Zwischentore, Ziel bei ${TT.lengthM / 1000} km`)}
            ${zeile('Regeln', `${TT.startS} s Startzeit, je Tor ${TT.bonusS} s dazu`, 'Gleicher Startverkehr für beide, er reagiert auf deine Fahrweise. Ohne Nitro, Rettung und Extras. Der Geist kann dich nicht rammen.')}
          </dl>
        </div>
      </div>
      <div class="dbtns wide"><button class="carbtn go" data-los>Zeitrennen starten</button><button class="dsmall" data-back>Zurück</button></div></div>`, (el) => {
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
    const wname = (key) => { const id = WORLD_IDS.find((w) => ttKey(w) === key); return id ? worldById(id).title : key.split('|')[0]; };
    box.innerHTML = `<h3 class="th">Geteilte Zeitrennen <span class="thsub">– nur ausgewählte Freunde sehen sie</span></h3>
      <ul class="dshl">${mine.map((g) => `<li><span><b>${esc(wname(g.key))}</b><small>${fmtTime(g.time / 1000)} · an ${g.to.length} ${g.to.length === 1 ? 'Freund' : 'Freunde'}</small></span><button class="dsmall" data-unshare="${esc(g.key)}">Zurückziehen</button></li>`).join('')}</ul>`;
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-unshare]');
      if (!b) return;
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Löschen?'; return; }
      const ok = live();
      try { const r = await ruf('autobahn_ghost_revoke', { ...auth(), p_key: b.dataset.unshare, p_viewer: null }); if (!ok()) return; openLobby(r && r.ok ? 'Geist gelöscht. Niemand kann ihn mehr laden.' : 'Hat nicht geklappt.'); } catch { if (ok()) openLobby('Gerade keine Verbindung.'); }
    });
  }
  /** Bestzeit-Geist bewusst an ausgewählte Freunde senden (aufgerufen von der Ergebniskarte oder der Startseite) */
  async function shareGhost(g) {
    const panel = (body, bind) => show(`<div class="dpanel"><div class="dhead"><h2>Geist teilen</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>${body}</div>`, bind);
    if (!save.profile.name || !save.profile.token) { panel(`<p class="dmsg">${ERR.profil}</p>`); return; }
    panel('<p class="dmsg">Lädt …</p>');
    let shared = []; const ok = live();
    try { await loadFriends(); } catch (e) { if (!ok()) return; panel(`<p class="dmsg">${e.status === 404 ? MISSING : 'Gerade keine Verbindung.'}</p>`); return; }
    try { const mine = await ruf('autobahn_ghost_mine', auth()); const m = Array.isArray(mine) && mine.find((x) => x.key === g.key); if (m) shared = m.to; } catch { /* Vorauswahl leer */ }
    if (!ok()) return;
    const acc = freunde();
    if (!acc.length) { panel('<p class="dmsg">Du hast noch keine Freunde. Füge zuerst jemanden über Namen oder Fahrer-ID hinzu.</p><div class="dbtns wide"><button class="carbtn go" data-lobby>Freunde öffnen</button></div>', (el) => el.querySelector('[data-lobby]').addEventListener('click', () => openLobby())); return; }
    const wname = worldById(g.world).title;
    panel(`<div class="dscroll">
        <p class="gsharesub"><b>${esc(wname)}</b> · ${fmtTime(g.time)}</p>
        <p class="dnote">Ausgewählte Freunde können gegen deine Fahrt antreten. Sie sehen nur Zeit und Fahrlinie. Du kannst die Freigabe jederzeit zurückziehen; nicht ausgewählte Freunde verlieren den Zugriff.</p>
        <ul class="dpick">${acc.map((f) => `<li><label>${av(f)}<span>${esc(f.name)}</span><input type="checkbox" value="${esc(f.id)}" ${shared.includes(f.id) ? 'checked' : ''}></label></li>`).join('')}</ul>
        <p class="dmsg" id="dmsg" role="status"></p>
        <div class="dbtns wide"><button class="carbtn go" data-send>Senden</button><button class="dsmall" data-x>Abbrechen</button></div>
      </div>`, (el) => {
      el.querySelector('[data-send]').addEventListener('click', async (e) => {
        const b = e.currentTarget, to = [...el.querySelectorAll('.dpick input:checked')].map((i) => i.value), msg = (t) => { el.querySelector('#dmsg').textContent = t; };
        b.disabled = true; msg('Wird gesendet …');
        try {
          const ms = Math.round(g.time * 1000), splits = g.splits.map((t) => Math.round(t * 1000)); splits[splits.length - 1] = ms;
          const s1 = await ruf('autobahn_tt_submit', { ...auth(), p_key: g.key, p_time_ms: ms, p_splits: splits });
          if (!s1 || !s1.ok) { msg(ERR[s1 && s1.err] || 'Zeit wurde nicht angenommen.'); b.disabled = false; return; }
          const r = await ruf('autobahn_ghost_publish', { ...auth(), p_key: g.key, p_time_ms: ms, p_data: g.data, p_to: to });
          if (!r || !r.ok) { msg(ERR[r && r.err] || 'Teilen hat nicht geklappt.'); b.disabled = false; return; }
          if (!root.isConnected || root.hidden) return;
          panel(`<p class="dmsg">${r.shared ? `Geteilt mit ${r.shared} ${r.shared === 1 ? 'Freund' : 'Freunden'}.` : 'Freigabe für alle Freunde zurückgezogen.'}</p><div class="dbtns wide"><button class="carbtn go" data-x>Fertig</button></div>`);
        } catch (err) { msg(err.status === 404 ? MISSING : 'Gerade keine Verbindung – bitte noch einmal versuchen.'); b.disabled = false; }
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
      if (!r || !r.ok) { openLobby(ERR[r && r.err] || 'Einladung ging nicht.'); return; }
      waitInv = { id: r.id, seed: r.seed, opp: f, t0: Date.now() };
      show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(f, 'big')}<h2>Warte auf ${esc(f.name)} …</h2><p class="dmsg" id="dwm">${rematch ? 'Revanche angefragt' : 'Einladung gesendet'}. ${esc(f.name)} muss annehmen – die Anfrage gilt 2 Minuten.</p><button class="carbtn wide" id="dcancel">Abbrechen</button></div>`, (el) => {
        el.querySelector('#dcancel').addEventListener('click', () => { einladungWeg(); openLobby(); });
      });
      startPolling(2000);
    } catch (e) { if (ok()) openLobby(e.status === 404 ? MISSING : OFFLINE); }
  }
  function startPolling(ms = 0) {
    clearTimeout(pollT);
    const every = ms || (waitInv ? 2000 : lobbyOpen || offen ? 3500 : 7000);
    pollT = setTimeout(poll, every);
  }
  async function poll() {
    try {
      // Frist läuft auch ohne Netz ab: das Warten endet immer
      if (waitInv && Date.now() - waitInv.t0 > EINLADUNG_MS) { waitInv = null; openLobby('Keine Antwort – Einladung abgelaufen.'); return; }
      if (!save.profile.token || !navigator.onLine || document.hidden) return;
      if (M) return;                                                     // im Match keine neuen Einladungen
      const run = h.getRun();
      const r = await ruf('autobahn_invites_poll', auth());
      if (!r) return;
      if (waitInv) {
        const o = (r.out || []).find((x) => x.id === waitInv.id);
        if (o && o.status === 'accepted') { const w = waitInv; waitInv = null; return startMatch(w.id, w.seed, true, w.opp); }
        if (o && (o.status === 'declined' || o.status === 'cancelled')) {
          const nm = waitInv.opp.name; waitInv = null; openLobby(o && o.status === 'declined' ? `${nm} hat abgelehnt.` : 'Keine Antwort – Einladung abgelaufen.'); return;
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
  function melde(f, titel, text) {
    hinweis.innerHTML = `${av(f)}<span><b>${esc(titel)}</b><small>${esc(text)}</small></span>`; hinweis.hidden = false;
    const bis = Date.now() + 7000;
    clearInterval(hinweisT); hinweisT = setInterval(() => { if (Date.now() > bis || h.getRun().mode !== 'idle') { hinweis.hidden = true; clearInterval(hinweisT); } }, 250);      // nie während einer Fahrt
  }
  function einladungVorbei() {
    const f = offen.inv.from; offen = null; clearTimeout(offenT);
    if (h.getRun().mode === 'idle' && !M) melde(f, 'Einladung abgelaufen', `Die Einladung von ${f.name} gilt nicht mehr.`);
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
    if (h.getRun().mode === 'idle' && !offen.gemeldet) { offen.gemeldet = true; h.sound.play('coins', { gain: 0.4 }); melde(offen.inv.from, `${offen.inv.from.name} fordert dich heraus`, 'Die Einladung öffnet sich, sobald du hier fertig bist.'); }
    offenT = setTimeout(einladungZeigen, 300);
  }
  function askInvite(inv) {
    const f = inv.from;
    h.sound.play('coins', { gain: 0.5 });
    const rev = lastOpp && lastOpp.id && lastOpp.id === f.id && Date.now() - lastOpp.t < 300000;
    show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(f, 'big')}<h2>${esc(f.name)} ${rev ? 'will eine Revanche!' : 'fordert dich heraus!'}</h2><p class="dmsg">1v1 · 3 Runden</p>
      <button class="carbtn go wide" id="dacc">Annehmen</button><button class="carbtn wide" id="ddec">Ablehnen</button></div>`, (el) => {
      el.querySelector('#dacc').addEventListener('click', async (e) => {
        if (e.currentTarget.disabled) return;
        e.currentTarget.disabled = true;                  // Doppeltipp nimmt nicht zweimal an
        const ok = live();
        try {
          const r = await ruf('autobahn_invite_set', { ...auth(), p_invite: inv.id, p_action: 'accept' });
          if (!ok() || M) return;
          if (!r || !r.ok) { openLobby(ERR[r && r.err] || 'Die Einladung gilt nicht mehr.'); return; }
          startMatch(inv.id, r.seed, false, r.from || f);
        } catch { if (ok()) openLobby(OFFLINE); }
      });
      el.querySelector('#ddec').addEventListener('click', () => { ruf('autobahn_invite_set', { ...auth(), p_invite: inv.id, p_action: 'decline' }).catch(() => {}); closeUi(); });
    });
  }

  // ---------------------------------------------------------------- Match
  function startMatch(id, seed, host, opp) {
    clearTimeout(pollT);
    M = { id, seed: seed | 0, host, opp: { ...opp }, round: 0, wins: [0, 0], phase: 'connect', lastRx: Date.now(), heard: false, my: null, their: null, pos: null, ghost: null, sendT: 0 };
    show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(opp, 'big')}<h2>Verbinde mit ${esc(opp.name)} …</h2><p class="dmsg">Gleich geht’s los.</p><button class="carbtn wide" id="dleave">Abbrechen</button></div>`, (el) => {
      el.querySelector('#dleave').addEventListener('click', () => abort('Match abgebrochen.', true));
    });
    const m = M;
    try {
      M.ch = new Channel(`ho-duel-${id}`, (ev, p) => { if (M === m && p && typeof p === 'object') onMsg(ev, p); }, (s) => { if (M === m && (s === 'error' || s === 'closed') && M.phase !== 'done') abort('Verbindung verloren – Match abgebrochen, keine Wertung.'); });
    } catch { abort('Verbindung nicht möglich – Match abgebrochen, keine Wertung.'); return; }
    M.hiT = setInterval(() => { if (M) M.ch.send('hi', { ...me(), host, regel: FAIR }); }, 1000);
    M.watch = setInterval(() => {
      if (!M) return;
      if (M.phase !== 'run' || h.getRun().mode !== 'run') M.ch.send('ping', {});
      const limit = M.heard ? LOST_AFTER : 30000;
      if (Date.now() - M.lastRx > limit) abort(M.heard ? 'Verbindung verloren – Match abgebrochen, keine Wertung.' : `${M.opp.name} ist nicht beigetreten – Match abgebrochen.`);
    }, 1000);
  }
  function onMsg(ev, p) {
    if (!M) return;
    M.lastRx = Date.now();
    if (ev === 'hi') {
      if (!M.heard) {
        M.heard = true; clearInterval(M.hiT); M.ch.send('hi', { ...me(), host: M.host, regel: FAIR });
        // andere Spielfassung = anderer Verkehr und andere Strecke: kein faires Match (ältere Fassungen schicken gar keine Angabe)
        if (p.regel !== FAIR) { abort(`${M.opp.name} fährt mit einer anderen Spielversion. Ladet beide das Spiel neu, dann klappt das Match.`, true); return; }
        Object.assign(M.opp, { name: String(p.name || M.opp.name || '').slice(0, 24), avatar: typeof p.avatar === 'string' && p.avatar.startsWith('av:') ? p.avatar : null, car: p.car, cos: p.cos, sel: p.sel || null, low: Number.isFinite(p.low) ? Math.max(0, Math.min(0.1, p.low)) : 0, id: p.id || M.opp.id });
        const oi = CARS.find((c) => c.key === p.car);
        if (oi && hasModel(oi.shape)) loadModel(oi.shape);      // Modell des Gegners schon während des Countdowns laden
        if (M.host) spaeter(nextRound, 1200);
      }
    } else if (ev === 'go') { if (!M.host && p.r === M.round + 1 && p.r <= ROUNDS) countdown(p.r); }
    else if (ev === 'p') { if (p.r === M.round && Number.isFinite(p.d) && Number.isFinite(p.x)) M.pos = { x: zahl(p.x, -15, 15), d: zahl(p.d, 0, 1e6), s: zahl(p.s, 0, 160), sc: zahl(p.sc, 0, 1e9), at: performance.now() }; }
    else if (ev === 'cr') {
      if (p.r !== M.round) return;
      // Gegenüber wiederholt sein Ergebnis: meins kam dort nicht an – einmal nachreichen
      if (M.their) { if (M.my && !p.nach) M.ch.send('cr', { r: M.round, ...M.my, nach: true }); return; }
      if (M.phase === 'run') theirCrash({ t: zahl(p.t, 0, 1e5), d: zahl(p.d, 0, 1e6), alive: !!p.alive });
    }
    else if (ev === 'bye') abort(`${M.opp.name} hat das Match verlassen – keine Wertung.`);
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
      show(`<div class="dcount"><p>Runde ${r} von ${ROUNDS}</p><b>${n > 0 ? n : 'LOS!'}</b><span>${esc(save.profile.name)} ${M.wins[0]} : ${M.wins[1]} ${esc(M.opp.name)}</span></div>`);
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
    if (!M.my) {
      // du fährst noch: Runde gewonnen, endet jetzt auch für dich
      const run = h.getRun();
      M.my = { t: Math.max(run.runT, p.t + 0.001), d: run.d, alive: true };
      M.stopping = true; h.endRound('Runde gewonnen'); M.stopping = false;
      M.ch.send('cr', { r: M.round, t: M.my.t, d: M.my.d, alive: true });   // dem anderen sagen: Runde vorbei, ich war noch drin
    }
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
      show(`<div class="dpanel dres">${walletHTML({ locked: true })}<p class="dk">Runde ${M.round} von ${ROUNDS}</p><h2 class="${iWin ? 'win' : 'loss'}">${iWin ? 'Runde gewonnen!' : 'Runde verloren'}</h2>
        <div class="dvs"><span>${av(me())}<b>${esc(save.profile.name)}</b><i>${Math.round(a.d)} m</i></span><strong>${M.wins[0]} : ${M.wins[1]}</strong><span>${av(M.opp)}<b>${esc(M.opp.name)}</b><i>${Math.round(b.d)} m</i></span></div>
        <p class="dmsg">Nächste Runde gleich …</p></div>`);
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
    show(`<div class="dpanel dres">${walletHTML({ locked: true })}<p class="dk">Match beendet</p><h2 class="${won ? 'win' : 'loss'}">${won ? 'Du gewinnst das Match!' : `${esc(opp.name)} gewinnt`}</h2>
      <div class="dvs"><span>${av(me())}<b>${esc(save.profile.name)}</b></span><strong>${w[0]} : ${w[1]}</strong><span>${av(opp)}<b>${esc(opp.name)}</b></span></div>
      <p class="dmsg">1v1-Siege gesamt: ${C.wins1v1}</p>
      ${won ? '<button class="carbtn go wide" data-x>Fertig</button>' : '<p class="dmsg">Revanche?</p><button class="carbtn go wide" id="drev">Revanche fordern</button><button class="carbtn wide" data-x>Nein, fertig</button>'}</div>`, (el) => {
      const b = el.querySelector('#drev');
      if (b) b.addEventListener('click', async () => {
        b.disabled = true;
        try { if (!friends.some((f) => f.id === opp.id)) await loadFriends(); } catch { /* unten */ }
        const f = friends.find((x) => x.id === opp.id && x.status === 'accepted') || (opp.id ? { ...opp } : null);
        if (!f) { openLobby('Revanche ging nicht – lade über die Freundesliste ein.'); return; }
        invite(f, true);
      });
    });
    lastOpp = { id: opp.id, t: Date.now() };
  }
  function abort(text, mine = false) {
    if (!M) return;
    if (mine && M.ch) M.ch.send('bye', {});
    const wasRun = M.phase === 'run';
    leave(false);
    if (wasRun || h.getRun().mode !== 'idle') h.toIdle();
    show(`<div class="dpanel dres">${walletHTML({ locked: true })}<h2 class="loss">Match abgebrochen</h2><p class="dmsg">${esc(text)}</p><button class="carbtn wide" data-x>OK</button></div>`);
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
    hud.hidden = false;
    hud.innerHTML = `${av(M.opp)}<span class="dhn">${esc(M.opp.name)}<small id="dhd">–</small></span><b class="dhs">${M.wins[0]}:${M.wins[1]}</b>`;
  }
  /** jedes Bild während der Runde */
  function frame(dt) {
    if (!M || M.phase !== 'run') return;
    const run = h.getRun();
    M.sendT -= dt;
    if (M.sendT <= 0 && run.mode === 'run') { M.sendT = 0.1; M.ch.send('p', { r: M.round, x: +run.x.toFixed(2), d: Math.round(run.d * 10) / 10, s: Math.round(run.speed * 10) / 10, sc: Math.round(run.score) }); }
    const g = M.ghost, p = M.pos;
    if (!g || !p) return;
    const od = p.d + p.s * Math.min(0.5, (performance.now() - p.at) / 1000);
    const z = -(od - run.d);
    g.car.group.visible = z > -320 && z < 25 && !M.their;
    g.car.group.position.set(p.x, 0, z);
    const el = hud.querySelector('#dhd');
    if (el) { const diff = Math.round(run.d - od); el.textContent = `${diff >= 0 ? '+' : ''}${diff.toLocaleString('de-DE')} m · ${(p.sc || 0).toLocaleString('de-DE')} Pkt.`; }
  }

  // Einladungen auch außerhalb der Lobby bemerken (wenn Freunde da sind)
  setTimeout(async () => { if (save.profile.token && navigator.onLine) { try { await loadFriends(); } catch { /* egal */ } startPolling(); } }, 4000);
  window.addEventListener('pagehide', () => { if (M && M.ch) M.ch.send('bye', {}); });

  return { openLobby, closeUi, frame, onRunEnd, shareGhost, openCompare, active: () => !!M && (M.phase === 'run' || M.phase === 'count' || M.phase === 'end'), get match() { return M; } };
}
