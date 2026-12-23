// Freunde und 1v1: Freundesliste über Supabase-Funktionen (supabase-1v1.sql), das Match über Supabase Realtime
// (Broadcast-Kanal je Einladung). 3 Runden, beide fahren gleichzeitig mit demselben Zufall (Verkehr, Wetter, Events).
// Wer zuerst crasht, verliert die Runde; sobald einer crasht, endet die Runde für beide. Ohne Polizei und Kontrollverlust.
// Bricht die Verbindung ab, wird das Match ohne Wertung beendet.
import { walletHTML, paintWallets } from './wallet.js?v=20261223010247';
import { rpc, SB_URL, KEY, pushProfile } from './online.js?v=20261223010247';
import { buildCar, usesModel, hasModel } from './cars.js?v=20261223010247';
import { loadModel } from './glbcar.js?v=20261223010247';
import { CARS } from './garage.js?v=20261223010247';
import { applyCustom } from './custom.js?v=20261223010247';
import { customFor, selOf, writeSave } from './save.js?v=20261223010247';
import { tuneOf, steerOf, lowerCar } from './tuning.js?v=20261223010247';
import { cleanSel } from './showroom.js?v=20261223010247';
import { avatarMarkup } from './profile.js?v=20261223010247';
import { framed, safeCos } from './cosmetics.js?v=20261223010247';
import { WORLD_IDS, worldById } from './worlds.js?v=20261223010247';
import { ttKey, fmtTime } from './timetrial.js?v=20261223010247';

const ROUNDS = 3, LOST_AFTER = 10000;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ERR = { profil: 'Leg zuerst ein Online-Profil an (Name).', mehrdeutig: 'Mehrere Spieler heißen so – nimm den Freundescode.', unbekannt: 'Kein Spieler gefunden.', selbst: 'Das bist du selbst.', schon: 'Schon befreundet oder angefragt.', zuviele: 'Zu viele offene Anfragen.', keinfreund: 'Nur Freunde können eingeladen werden.', abgelaufen: 'Die Einladung ist abgelaufen.', auth: 'Dein Online-Profil ist auf diesem Gerät nicht angemeldet.', keinebestzeit: 'Auf dem Server liegt eine andere Bestzeit – fahr die Zeit noch einmal und teile dann.', daten: 'Die Aufzeichnung ist beschädigt oder zu groß.' };
const MISSING = 'Diese Funktion ist auf dem Server noch nicht eingerichtet (Migration ausstehend).';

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
      } else if (m.event === 'broadcast' && m.payload) this.onMsg(m.payload.event, m.payload.payload || {});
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
  // h: { save, stage, scene, sound, startRound(seed), endRound(title), toIdle(), getRun(): {mode, runT, d, x, speed, score, car} , modal, closeModal, svg }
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
  stage.append(root, hud);
  const show = (html, bind) => { root.innerHTML = html; root.hidden = false; requestAnimationFrame(() => paintWallets(root)); root.querySelectorAll('[data-x]').forEach((b) => b.addEventListener('click', () => { closeUi(); })); if (bind) bind(root); };
  let gen = 0;   // wird beim Schließen erhöht: späte Server-Antworten öffnen ein geschlossenes Fenster nicht wieder
  const live = () => { const g = gen; return () => g === gen; };
  const closeUi = () => { gen++; root.hidden = true; root.innerHTML = ''; lobbyOpen = false; };
  const av = (p, cls = 'sm') => framed(`<span class="av ${cls}">${avatarMarkup(p.name, p.avatar)}</span>`, safeCos(p.cos).f, cls === 'sm' ? 'frsm' : '');

  // ---------------------------------------------------------------- Freunde
  async function loadFriends() {
    const r = await rpc('autobahn_friends_list', auth());
    friends = Array.isArray(r) ? r : [];
    return friends;
  }
  function lobbyHTML(msg = '') {
    const acc = friends.filter((f) => f.status === 'accepted'), inc = friends.filter((f) => f.status === 'pending' && f.dir === 'in'), out = friends.filter((f) => f.status === 'pending' && f.dir === 'out');
    const tile = (f, inner, attrs = '') => `<li class="dtile lbbn bn-${safeCos(f.cos).b}" ${attrs}>${av(f, 'md')}<b>${esc(f.name)}</b><small>${f.w1v1 || 0} 1v1-Siege</small>${inner}</li>`;
    return `<div class="dpanel"><div class="dhead"><h2>1v1 gegen Freunde</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>${walletHTML()}
      <div class="dscroll">
        <p class="dcode">Dein Freundescode <b>#${esc(save.profile.driverId)}</b> <button class="dsmall" id="dcopy">Kopieren</button></p>
        <div class="dadd"><input id="dq" placeholder="Spielername oder Freundescode" maxlength="16" autocomplete="off"><button class="carbtn go" id="dadd">Hinzufügen</button></div>
        <p class="dmsg" id="dmsg">${esc(msg)}</p>
        <div class="dlists">
        ${inc.length ? `<h3 class="th">Anfragen</h3><ul class="dgrid">${inc.map((f) => tile(f, `<span class="dbtns"><button class="dsmall go" data-acc="${esc(f.id)}">Annehmen</button><button class="dsmall" data-dec="${esc(f.id)}">Nein</button></span>`)).join('')}</ul>` : ''}
        <h3 class="th">Freunde <span class="thsub">– zum Einladen antippen</span></h3>
        <ul class="dgrid">${acc.length ? acc.map((f) => tile(f, `<button class="dsmall dx" data-rem="${esc(f.id)}" aria-label="${esc(f.name)} entfernen">✕</button><button class="dsmall dcmp" data-cmp="${esc(f.id)}" aria-label="Mit ${esc(f.name)} vergleichen">Vergleich</button>`, `data-inv="${esc(f.id)}" role="button" tabindex="0" aria-label="${esc(f.name)} einladen"`)).join('') : '<li class="empty">Noch keine Freunde – füge jemanden über Namen oder Code hinzu.</li>'}</ul>
        ${out.length ? `<h3 class="th">Gesendet</h3><ul class="dgrid">${out.map((f) => tile(f, '<span class="dwait">wartet auf Antwort</span>')).join('')}</ul>` : ''}
        <div id="dshared"></div>
        </div>
        <p class="dnote">3 Runden · beide fahren gleichzeitig mit demselben Verkehr · wer zuerst crasht, verliert die Runde · ohne Polizei und Kontrollverlust</p>
      </div></div>`;
  }
  async function openLobby(msg = '') {
    if (!save.profile.name || !save.profile.token) { show(`<div class="dpanel"><div class="dhead"><h2>1v1</h2><button class="dclose" data-x>✕</button></div>${walletHTML()}<p class="dmsg">${ERR.profil}</p></div>`); return; }
    lobbyOpen = true;
    show('<div class="dpanel"><p class="dmsg">Lädt …</p></div>');
    const ok = live();
    try { await loadFriends(); } catch (e) {
      if (!ok()) return;
      show(`<div class="dpanel"><div class="dhead"><h2>1v1</h2><button class="dclose" data-x>✕</button></div>${walletHTML()}<p class="dmsg">${e.status === 404 ? 'Der Server ist für Freunde/1v1 noch nicht eingerichtet (supabase-1v1.sql ausführen).' : 'Gerade keine Verbindung.'}</p></div>`);
      return;
    }
    if (!lobbyOpen || !ok()) return;
    show(lobbyHTML(msg), bindLobby);
    startPolling();
  }
  function bindLobby(el) {
    const msg = (t) => { el.querySelector('#dmsg').textContent = t; };
    el.querySelector('#dcopy').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(save.profile.driverId); e.target.textContent = 'Kopiert ✓'; } catch { e.target.textContent = save.profile.driverId; } });
    const add = async () => {
      const q = el.querySelector('#dq').value.trim();
      if (q.length < 2) return;
      try {
        const ok = live();
        const r = await rpc('autobahn_friend_add', { ...auth(), p_query: q });
        if (!ok()) return;
        openLobby(r && r.ok ? (r.accepted ? 'Ihr seid jetzt Freunde!' : 'Anfrage gesendet.') : (ERR[r && r.err] || 'Hat nicht geklappt.'));
      } catch { msg('Gerade keine Verbindung.'); }
    };
    el.querySelector('#dadd').addEventListener('click', add);
    el.querySelector('#dq').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    el.querySelector('.dlists').addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-acc],button[data-dec],button[data-rem],button[data-cmp],[data-inv]');
      if (!b) return;
      h.sound.play('tap', { gain: 0.5 });
      if (b.dataset.cmp) return openCompare(friends.find((f) => f.id === b.dataset.cmp));
      if (b.dataset.inv) return invite(friends.find((f) => f.id === b.dataset.inv));
      if (b.dataset.rem && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Sicher?'; return; }
      const action = b.dataset.acc ? 'accept' : b.dataset.dec ? 'decline' : 'remove';
      const ok = live();
      try { await rpc('autobahn_friend_set', { ...auth(), p_other: b.dataset.acc || b.dataset.dec || b.dataset.rem, p_action: action }); } catch { msg('Gerade keine Verbindung – bitte noch einmal versuchen.'); return; }
      if (!ok()) return;
      openLobby({ accept: 'Freund hinzugefügt.', decline: 'Anfrage abgelehnt.', remove: 'Freund entfernt. Geteilte Geister sind für euch beide nicht mehr sichtbar.' }[action]);
    });
    loadShared(el);
  }

  // ---------------------------------------------------------------- Vergleich je Modus und Strecke (Punkt 32)
  async function openCompare(f) {
    if (!f) return;
    show(`<div class="dpanel"><div class="dhead"><h2>Vergleich</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div><p class="dmsg">Lädt …</p></div>`);
    let r; const ok = live();
    try { r = await rpc('autobahn_friend_compare', { ...auth(), p_other: f.id }); } catch (e) {
      if (!ok()) return;
      show(`<div class="dpanel"><div class="dhead"><h2>Vergleich</h2><button class="dclose" data-x>✕</button></div><p class="dmsg">${e.status === 404 ? MISSING : 'Gerade keine Verbindung.'}</p><button class="dsmall" data-back>Zurück</button></div>`, (el) => el.querySelector('[data-back]').addEventListener('click', () => openLobby()));
      return;
    }
    if (!ok()) return;
    if (!r || !r.ok) { openLobby(ERR[r && r.err] || 'Vergleich nicht möglich.'); return; }
    const A = r.me || {}, B = r.friend || {};
    const row = (label, a, b, fmt, lowWins = false) => {
      const has = (v) => v !== null && v !== undefined && v > 0;
      const win = has(a) && has(b) ? (lowWins ? (a < b ? 'a' : b < a ? 'b' : '') : (a > b ? 'a' : b > a ? 'b' : '')) : has(a) ? 'a' : has(b) ? 'b' : '';
      return `<tr><th scope="row">${label}</th><td class="${win === 'a' ? 'lead' : ''}">${has(a) ? fmt(a) : '–'}</td><td class="${win === 'b' ? 'lead' : ''}">${has(b) ? fmt(b) : '–'}</td></tr>`;
    };
    const pts = (v) => Number(v).toLocaleString('de-DE');
    const tt = WORLD_IDS.map((id) => worldById(id)).map((w) => row(w.title, A.tt?.[ttKey(w.id)], B.tt?.[ttKey(w.id)], (ms) => fmtTime(ms / 1000), true)).join('');
    show(`<div class="dpanel"><div class="dhead"><h2>Du gegen ${esc(B.name || f.name)}</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>
      <div class="dscroll">
        <table class="dcmpt"><thead><tr><th></th><th scope="col">Du</th><th scope="col">${esc(B.name || f.name)}</th></tr></thead>
          <tbody><tr class="sec"><th colspan="3">Rekorde je Modus</th></tr>
          ${row('Klassisch', A.best, B.best, pts)}${row('Geisterfahrer', A.gbest, B.gbest, pts)}
          <tr class="sec"><th colspan="3">Zeitrennen je Strecke</th></tr>${tt}</tbody></table>
        <p class="dnote">Zeiten zählen nur mit gleicher Strecken-, Fahrzeug- und Regelversion. Ein Strich heißt: noch keine gemeldete Zeit.</p>
        <div class="dbtns wide"><button class="carbtn go" data-inv>1v1 einladen</button><button class="dsmall" data-back>Zurück</button></div>
      </div></div>`, (el) => {
      el.querySelector('[data-inv]').addEventListener('click', () => invite(f));
      el.querySelector('[data-back]').addEventListener('click', () => openLobby());
    });
  }

  // ---------------------------------------------------------------- Geteilte Zeitrennen-Geister (Punkt 33)
  async function loadShared(el) {
    const box = el.querySelector('#dshared');
    if (!box) return;
    let mine;
    try { mine = await rpc('autobahn_ghost_mine', auth()); } catch { return; }   // ohne Migration: Bereich bleibt leer
    if (!Array.isArray(mine) || !mine.length || !box.isConnected) return;
    const wname = (key) => { const id = WORLD_IDS.find((w) => ttKey(w) === key); return id ? worldById(id).title : key.split('|')[0]; };
    box.innerHTML = `<h3 class="th">Geteilte Zeitrennen <span class="thsub">– nur ausgewählte Freunde sehen sie</span></h3>
      <ul class="dshl">${mine.map((g) => `<li><span><b>${esc(wname(g.key))}</b><small>${fmtTime(g.time / 1000)} · an ${g.to.length} ${g.to.length === 1 ? 'Freund' : 'Freunde'}</small></span><button class="dsmall" data-unshare="${esc(g.key)}">Zurückziehen</button></li>`).join('')}</ul>`;
    box.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-unshare]');
      if (!b) return;
      if (!b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Löschen?'; return; }
      const ok = live();
      try { const r = await rpc('autobahn_ghost_revoke', { ...auth(), p_key: b.dataset.unshare, p_viewer: null }); if (!ok()) return; openLobby(r && r.ok ? 'Geist gelöscht. Niemand kann ihn mehr laden.' : 'Hat nicht geklappt.'); } catch { if (ok()) openLobby('Gerade keine Verbindung.'); }
    });
  }
  /** Bestzeit-Geist bewusst an ausgewählte Freunde senden (aufgerufen von der Ergebniskarte oder der Startseite) */
  async function shareGhost(g) {
    const panel = (body, bind) => show(`<div class="dpanel"><div class="dhead"><h2>Geist teilen</h2><button class="dclose" data-x aria-label="Schließen">✕</button></div>${body}</div>`, bind);
    if (!save.profile.name || !save.profile.token) { panel(`<p class="dmsg">${ERR.profil}</p>`); return; }
    panel('<p class="dmsg">Lädt …</p>');
    let shared = []; const ok = live();
    try { await loadFriends(); } catch (e) { if (!ok()) return; panel(`<p class="dmsg">${e.status === 404 ? MISSING : 'Gerade keine Verbindung.'}</p>`); return; }
    try { const mine = await rpc('autobahn_ghost_mine', auth()); const m = Array.isArray(mine) && mine.find((x) => x.key === g.key); if (m) shared = m.to; } catch { /* Vorauswahl leer */ }
    if (!ok()) return;
    const acc = friends.filter((f) => f.status === 'accepted');
    if (!acc.length) { panel('<p class="dmsg">Du hast noch keine Freunde. Füge zuerst jemanden über Namen oder Freundescode hinzu.</p><div class="dbtns wide"><button class="carbtn go" data-lobby>Freunde öffnen</button></div>', (el) => el.querySelector('[data-lobby]').addEventListener('click', () => openLobby())); return; }
    const wname = worldById(g.world).title;
    panel(`<div class="dscroll">
        <p class="gsharesub"><b>${esc(wname)}</b> · ${fmtTime(g.time)}</p>
        <p class="dnote">Ausgewählte Freunde können gegen deine Fahrt antreten. Sie sehen nur Zeit und Fahrlinie. Du kannst die Freigabe jederzeit zurückziehen; nicht ausgewählte Freunde verlieren den Zugriff.</p>
        <ul class="dpick">${acc.map((f) => `<li><label>${av(f)}<span>${esc(f.name)}</span><input type="checkbox" value="${esc(f.id)}" ${shared.includes(f.id) ? 'checked' : ''}></label></li>`).join('')}</ul>
        <p class="dmsg" id="dmsg"></p>
        <div class="dbtns wide"><button class="carbtn go" data-send>Senden</button><button class="dsmall" data-x>Abbrechen</button></div>
      </div>`, (el) => {
      el.querySelector('[data-send]').addEventListener('click', async (e) => {
        const b = e.currentTarget, to = [...el.querySelectorAll('.dpick input:checked')].map((i) => i.value), msg = (t) => { el.querySelector('#dmsg').textContent = t; };
        b.disabled = true; msg('Wird gesendet …');
        try {
          const ms = Math.round(g.time * 1000), splits = g.splits.map((t) => Math.round(t * 1000)); splits[splits.length - 1] = ms;
          const s1 = await rpc('autobahn_tt_submit', { ...auth(), p_key: g.key, p_time_ms: ms, p_splits: splits });
          if (!s1 || !s1.ok) { msg(ERR[s1 && s1.err] || 'Zeit wurde nicht angenommen.'); b.disabled = false; return; }
          const r = await rpc('autobahn_ghost_publish', { ...auth(), p_key: g.key, p_time_ms: ms, p_data: g.data, p_to: to });
          if (!r || !r.ok) { msg(ERR[r && r.err] || 'Teilen hat nicht geklappt.'); b.disabled = false; return; }
          if (!root.isConnected || root.hidden) return;
          panel(`<p class="dmsg">${r.shared ? `Geteilt mit ${r.shared} ${r.shared === 1 ? 'Freund' : 'Freunden'}.` : 'Freigabe für alle Freunde zurückgezogen.'}</p><div class="dbtns wide"><button class="carbtn go" data-x>Fertig</button></div>`);
        } catch (err) { msg(err.status === 404 ? MISSING : 'Gerade keine Verbindung – bitte noch einmal versuchen.'); b.disabled = false; }
      });
    });
  }

  // ---------------------------------------------------------------- Einladungen
  async function invite(f, rematch = false) {
    if (!f) return;
    const ok = live();
    try {
      const r = await rpc('autobahn_invite', { ...auth(), p_friend: f.id });
      if (!ok()) { if (r && r.ok) rpc('autobahn_invite_set', { ...auth(), p_invite: r.id, p_action: 'cancel' }).catch(() => {}); return; }
      if (!r || !r.ok) { openLobby(ERR[r && r.err] || 'Einladung ging nicht.'); return; }
      waitInv = { id: r.id, seed: r.seed, opp: f, t0: Date.now() };
      show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(f, 'big')}<h2>Warte auf ${esc(f.name)} …</h2><p class="dmsg" id="dwm">${rematch ? 'Revanche angefragt' : 'Einladung gesendet'}. ${esc(f.name)} muss annehmen – die Anfrage gilt 2 Minuten.</p><button class="carbtn wide" id="dcancel">Abbrechen</button></div>`, (el) => {
        el.querySelector('#dcancel').addEventListener('click', () => { rpc('autobahn_invite_set', { ...auth(), p_invite: waitInv.id, p_action: 'cancel' }).catch(() => {}); waitInv = null; openLobby(); });
      });
      startPolling(2000);
    } catch { if (ok()) openLobby('Gerade keine Verbindung.'); }
  }
  function startPolling(ms = 0) {
    clearTimeout(pollT);
    const every = ms || (waitInv ? 2000 : lobbyOpen ? 3500 : 7000);
    pollT = setTimeout(poll, every);
  }
  async function poll() {
    try {
      if (!save.profile.token || !navigator.onLine || document.hidden) return;
      if (M) return;                                                     // im Match keine neuen Einladungen
      const run = h.getRun();
      const r = await rpc('autobahn_invites_poll', auth());
      if (!r) return;
      if (waitInv) {
        const o = (r.out || []).find((x) => x.id === waitInv.id);
        if (o && o.status === 'accepted') { const w = waitInv; waitInv = null; return startMatch(w.id, w.seed, true, w.opp); }
        if ((o && (o.status === 'declined' || o.status === 'cancelled')) || Date.now() - waitInv.t0 > 125000) {
          const nm = waitInv.opp.name; waitInv = null; openLobby(o && o.status === 'declined' ? `${nm} hat abgelehnt.` : 'Keine Antwort – Einladung abgelaufen.'); return;
        }
      }
      const blocked = new Set((save.blocked || []).map((b) => b.driver));
      const inv = (r.in || []).find((x) => !shownInv.has(x.id) && !(x.from && blocked.has(String(x.from.id))));
      if (inv && run.mode === 'idle' && !waitInv) { shownInv.add(inv.id); askInvite(inv); }
    } catch { /* Server ohne Funktionen oder offline */ } finally { if (!M && (lobbyOpen || waitInv || friends.some((f) => f.status === 'accepted'))) startPolling(); }
  }
  function askInvite(inv) {
    const f = inv.from;
    h.sound.play('coins', { gain: 0.5 });
    const rev = lastOpp && lastOpp.id && lastOpp.id === f.id && Date.now() - lastOpp.t < 300000;
    show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(f, 'big')}<h2>${esc(f.name)} ${rev ? 'will eine Revanche!' : 'fordert dich heraus!'}</h2><p class="dmsg">1v1 · 3 Runden</p>
      <button class="carbtn go wide" id="dacc">Annehmen</button><button class="carbtn wide" id="ddec">Ablehnen</button></div>`, (el) => {
      el.querySelector('#dacc').addEventListener('click', async () => {
        try {
          const r = await rpc('autobahn_invite_set', { ...auth(), p_invite: inv.id, p_action: 'accept' });
          if (!r || !r.ok) { openLobby(ERR[r && r.err] || 'Die Einladung gilt nicht mehr.'); return; }
          startMatch(inv.id, r.seed, false, r.from || f);
        } catch { openLobby('Gerade keine Verbindung.'); }
      });
      el.querySelector('#ddec').addEventListener('click', () => { rpc('autobahn_invite_set', { ...auth(), p_invite: inv.id, p_action: 'decline' }).catch(() => {}); closeUi(); });
    });
  }

  // ---------------------------------------------------------------- Match
  function startMatch(id, seed, host, opp) {
    clearTimeout(pollT);
    M = { id, seed: seed | 0, host, opp: { ...opp }, round: 0, wins: [0, 0], phase: 'connect', lastRx: Date.now(), heard: false, my: null, their: null, pos: null, ghost: null, sendT: 0 };
    show(`<div class="dpanel dwaitp">${walletHTML({ locked: true })}${av(opp, 'big')}<h2>Verbinde mit ${esc(opp.name)} …</h2><p class="dmsg">Gleich geht's los.</p><button class="carbtn wide" id="dleave">Abbrechen</button></div>`, (el) => {
      el.querySelector('#dleave').addEventListener('click', () => abort('Match abgebrochen.', true));
    });
    M.ch = new Channel(`ho-duel-${id}`, onMsg, (s) => { if (s === 'error' || s === 'closed') { if (M && M.phase !== 'done') abort('Verbindung verloren – Match abgebrochen, keine Wertung.'); } });
    M.hiT = setInterval(() => { if (M) M.ch.send('hi', { ...me(), host }); }, 1000);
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
        M.heard = true; clearInterval(M.hiT); M.ch.send('hi', { ...me(), host: M.host });
        Object.assign(M.opp, { name: p.name || M.opp.name, avatar: p.avatar ?? M.opp.avatar, car: p.car, cos: p.cos, sel: p.sel || null, low: Number.isFinite(p.low) ? Math.max(0, Math.min(0.1, p.low)) : 0, id: p.id || M.opp.id });
        const oi = CARS.find((c) => c.key === p.car);
        if (oi && hasModel(oi.shape)) loadModel(oi.shape);      // Modell des Gegners schon während des Countdowns laden
        if (M.host) setTimeout(() => nextRound(), 1200);
      }
    } else if (ev === 'go') { if (!M.host) countdown(p.r); }
    else if (ev === 'p') { if (p.r === M.round) M.pos = { ...p, at: performance.now() }; }
    else if (ev === 'cr') { if (p.r === M.round) theirCrash(p); }
    else if (ev === 'bye') abort(`${M.opp.name} hat das Match verlassen – keine Wertung.`);
  }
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
      if (!M) return;
      show(`<div class="dcount"><p>Runde ${r} von ${ROUNDS}</p><b>${n > 0 ? n : 'LOS!'}</b><span>${esc(save.profile.name)} ${M.wins[0]} : ${M.wins[1]} ${esc(M.opp.name)}</span></div>`);
      h.sound.play('tap', { gain: 0.8, rate: n > 0 ? 1 : 1.5 });
      if (n === 0) {
        setTimeout(() => { if (!M) return; closeUi(); M.phase = 'run'; buildGhost(); h.startRound(M.seed + r * 7919); updateHud(); }, 350);
        return;
      }
      n--; setTimeout(tick, 900);
    };
    tick();
  }
  /** eigener Crash (endRun im Spiel) */
  function onRunEnd(info) {
    if (!M || M.phase !== 'run' || M.stopping) return;
    M.my = { t: info.runT, d: info.d };
    M.ch.send('cr', { r: M.round, t: info.runT, d: info.d });
    if (M.their) resolve();
    else M.waitT = setTimeout(() => { if (M && !M.their && M.phase === 'run') { M.ch.send('cr', { r: M.round, t: M.my.t, d: M.my.d }); } }, 1500);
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
    M.phase = 'end';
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
    setTimeout(() => {
      if (!M) return;
      if (last) return matchEnd();
      show(`<div class="dpanel dres">${walletHTML({ locked: true })}<p class="dk">Runde ${M.round} von ${ROUNDS}</p><h2 class="${iWin ? 'win' : 'loss'}">${iWin ? 'Runde gewonnen!' : 'Runde verloren'}</h2>
        <div class="dvs"><span>${av(me())}<b>${esc(save.profile.name)}</b><i>${Math.round(a.d)} m</i></span><strong>${M.wins[0]} : ${M.wins[1]}</strong><span>${av(M.opp)}<b>${esc(M.opp.name)}</b><i>${Math.round(b.d)} m</i></span></div>
        <p class="dmsg">Nächste Runde gleich …</p></div>`);
      if (M.host) setTimeout(() => nextRound(), 4200);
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
    if (mine) M.ch.send('bye', {});
    const wasRun = M.phase === 'run';
    leave(false);
    if (wasRun || h.getRun().mode !== 'idle') h.toIdle();
    show(`<div class="dpanel dres">${walletHTML({ locked: true })}<h2 class="loss">Match abgebrochen</h2><p class="dmsg">${esc(text)}</p><button class="carbtn wide" data-x>OK</button></div>`);
  }
  function leave(sendBye) {
    if (!M) return;
    if (sendBye) M.ch.send('bye', {});
    clearInterval(M.hiT); clearInterval(M.watch); clearTimeout(M.waitT);
    const ch = M.ch;
    setTimeout(() => ch.close(), 300);
    hideGhost(); hud.hidden = true; stage.classList.remove('duel');
    M = null;
    h.onDuelEnd();
    startPolling();
  }

  // ---------------------------------------------------------------- Gegner: Geisterauto und Anzeige
  function buildGhost() {
    stage.classList.add('duel');
    const info = CARS.find((c) => c.key === M.opp.car) || CARS[0];
    const ready = !hasModel(info.shape) || usesModel(info.shape);
    const key = `${info.key}:${ready}`;
    if (M.ghost && M.ghost.key === key) { M.ghost.car.group.visible = false; return; }
    if (M.ghost) h.scene.remove(M.ghost.car.group);
    // Modell noch nicht geladen: kurz Ersatz, danach das echte Auto des Gegners
    if (!ready) loadModel(info.shape).then(() => { if (M && M.ghost && M.ghost.key === key) { const v = M.ghost.car.group.visible; buildGhost(); if (M.ghost) M.ghost.car.group.visible = v; } });
    let car;
    try { car = buildCar(info.shape, 0xd9dde1); } catch { car = buildCar('golf', 0xd9dde1, { code: true }); }
    if (info.model && M.opp.sel) { try { applyCustom(car, cleanSel(M.opp.sel)); } catch (e) { console.warn('1v1: Optik des Gegners nicht übernommen', e); } }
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
  window.addEventListener('pagehide', () => { if (M) M.ch.send('bye', {}); });

  return { openLobby, closeUi, frame, onRunEnd, shareGhost, openCompare, active: () => !!M && (M.phase === 'run' || M.phase === 'count' || M.phase === 'end'), get match() { return M; } };
}
