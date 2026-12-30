// Streckenboni (V2): Extraleben, Superboost, XP-Boost und Diamant als Funde auf der Fahrbahn.
// Nur in den Einzelspieler-Modi Klassisch und Geisterfahrer. Erzeugung, Bewegung, Aufnahme und Zeiten hier;
// die Wirkung (Tempo, Rettung, XP, Wertung) setzt main.js mit den Werten aus diesem Modul um.
// Nichts davon wird gespeichert: jede neue Fahrt beginnt leer, alte Rückmeldungen werden über die Runden-ID verworfen.
import * as THREE from 'three';
import { STRECKENBONI as SB } from './config.js?v=20261230014131';
import { Rundenherz } from './rundenherz.js?v=20261230014131';
import * as acc from './account.js?v=20261230014131';
import { laneX } from './world.js?v=20261230014131';
import { mulberry32 } from './events.js?v=20261230014131';
import { t } from './i18n.js?v=20261230014131';

const KINDS = ['herz', 'superboost', 'xp', 'diamant'];
const ICON = {
  herz: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#ff4356" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.1 5.3 3 1.7-1.9 3.2-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z"/><path fill="#fff" d="M10.8 8.8h2.4v2.6h2.6v2.4h-2.6v2.6h-2.4v-2.6H8.2v-2.4h2.6z"/></svg>',
  superboost: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#509fff" d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
  xp: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><text x="12" y="17" text-anchor="middle" font-size="13" font-weight="800" font-style="italic" fill="#bc8aff" font-family="Barlow Condensed, sans-serif">XP</text></svg>',
};

export class TrackBonus {
  constructor({ scene, stage, sound, vib, flash, belegt = () => false }) {
    Object.assign(this, { scene, sound, vib, flash, belegt });
    this.runId = 0;
    this.active = false;
    this.items = [];
    this.heart = new Rundenherz({ soloErlaubt: false });
    this.superT = 0; this.xpT = 0;
    this.win = { km: 0, knapp: 0, haarscharf: 0, abgehaengt: 0, events: 0, rtw: 0 };
    this.xpSnap = null;
    this.dia = { run: null, token: null, left: 0, busy: false, off: !SB.diamonds, user: null, pending: [] };
    this.touchedHeart = null;
    this.t = 0;
    this.buildGfx();
    this.buildHud(stage);
  }

  // ---------------------------------------------------------------- Grafik (einmal laden, wiederverwenden)
  buildGfx() {
    const tex = new THREE.TextureLoader().load(SB.atlas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.mats = {};
    for (const k of KINDS) {
      const it = SB.items[k], t = tex.clone();
      const col = it.tile % SB.columns, row = Math.floor(it.tile / SB.columns);
      t.repeat.set(1 / SB.columns, 1 / SB.rows);
      t.offset.set(col / SB.columns, 1 - (row + 1) / SB.rows);
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      this.mats[k] = new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false });
    }
    // flache helle Bodenellipse und kleine Funken in der Farbe des Fundes
    const g = document.createElement('canvas'); g.width = g.height = 64;
    const c = g.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    const glow = new THREE.CanvasTexture(g);
    this.groundGeo = new THREE.PlaneGeometry(1, 1);
    this.groundMat = {}; this.sparkMat = {};
    for (const k of KINDS) {
      const col = new THREE.Color(SB.items[k].color);
      this.groundMat[k] = new THREE.MeshBasicMaterial({ map: glow, color: col.clone().lerp(new THREE.Color(0xffffff), 0.5), transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
      this.sparkMat[k] = new THREE.SpriteMaterial({ map: glow, color: col, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    }
    this.pool = [];
  }
  makeItem() {
    const o = { group: new THREE.Group(), sprite: new THREE.Sprite(this.mats.herz), ground: new THREE.Mesh(this.groundGeo, this.groundMat.herz), sparks: [] };
    o.ground.rotation.x = -Math.PI / 2;
    o.ground.position.y = 0.03;
    o.group.add(o.ground, o.sprite);
    for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(this.sparkMat.herz); s.scale.setScalar(0.16 * SB.sizeM / 1.05); o.sparks.push(s); o.group.add(s); }
    this.scene.add(o.group);
    return o;
  }
  take(kind) {
    const o = this.pool.pop() || this.makeItem();
    o.kind = kind; o.sprite.material = this.mats[kind]; o.ground.material = this.groundMat[kind];
    for (const s of o.sparks) s.material = this.sparkMat[kind];
    o.sprite.scale.setScalar(SB.sizeM); o.ground.scale.set(SB.sizeM * 1.25, SB.sizeM * 0.6, 1);
    o.group.visible = true; o.phase = Math.random() * 6.28; o.grab = 0; o.cancel = false;
    return o;
  }
  drop(o) { o.group.visible = false; this.pool.push(o); }

  // ---------------------------------------------------------------- Anzeige im Spiel (Herz, Zeiten, kurze Hinweise)
  buildHud(stage) {
    const h = document.createElement('div');
    h.id = 'sbhud';
    h.innerHTML = `<span class="sbh-heart" hidden>${ICON.herz}</span><span class="sbh-t sb-super" hidden>${ICON.superboost}<b></b></span><span class="sbh-t sb-xp" hidden>${ICON.xp}<b></b></span>`;
    const t = document.createElement('div');
    t.id = 'sbtoast'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite');
    stage.append(h, t);
    this.el = { hud: h, heart: h.querySelector('.sbh-heart'), sup: h.querySelector('.sb-super'), xp: h.querySelector('.sb-xp'), toast: t };
    this.el.supT = this.el.sup.querySelector('b'); this.el.xpT = this.el.xp.querySelector('b');
  }
  get meldet() { return performance.now() < (this.toastBis || 0); }
  /** Fund kurz benennen; steht gerade eine große Meldung im Bild, erst danach (höchstens 7 s später). text: Funktion, damit auch dann die Sprache stimmt */
  toast(text, color, versuch = 0) {
    const e = this.el.toast;
    if (versuch < 28 && this.belegt()) { clearTimeout(this.toastT); this.toastT = setTimeout(() => this.toast(text, color, versuch + 1), 250); return; }
    this.toastBis = performance.now() + 1900;
    e.textContent = typeof text === 'function' ? text() : text; e.style.setProperty('--sbc', color || '#fff');
    e.classList.remove('show'); void e.offsetWidth; e.classList.add('show');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => e.classList.remove('show'), 1800);
  }
  /** läuft in jedem Simulationsschritt: nur bei einer sichtbaren Änderung (Herz, volle Sekunde) in die Seite schreiben */
  renderHud() {
    const heart = this.active && this.heart.status === 'bereit', sup = Math.ceil(this.superT), xp = Math.ceil(this.xpT);
    const bild = `${this.active}|${heart}|${sup}|${xp}`;
    if (bild === this.hudBild) return;
    this.hudBild = bild;
    const e = this.el;
    e.heart.hidden = !heart;
    e.sup.hidden = !(sup > 0); if (sup > 0) e.supT.textContent = t('common.unit.seconds', { n: sup });
    e.xp.hidden = !(xp > 0); if (xp > 0) e.xpT.textContent = t('common.unit.seconds', { n: xp });
    e.hud.classList.toggle('on', this.active && (heart || sup > 0 || xp > 0));
  }

  // ---------------------------------------------------------------- Rundenbeginn und -ende
  /** o: { allowed, chance (Pass-Boost „Zweite Chance“ aktiv), ghost, xpAllowed } */
  startRun(o) {
    this.stopRun();
    this.runId++;
    this.active = !!o.allowed;
    this.ghost = !!o.ghost;
    this.heart = new Rundenherz({ soloErlaubt: !!o.allowed, zweiteChanceBeimStart: !!o.chance });
    this.xpAllowed = !!o.xpAllowed;
    this.rnd = mulberry32((Math.random() * 2 ** 31) | 0);     // eigener Zufall: Verkehr und Events bleiben unverändert
    this.nextAt = SB.firstAtM;
    this.tries = 0;
    this.findNo = 0;
    this.runDia = 0;                                          // in dieser Fahrt bestätigte Diamanten (Ergebnisansicht)
    if (this.active && !this.dia.off) this.diaStart(this.runId);
    this.renderHud();
  }
  /** Ende, Abbruch, Menü, Moduswechsel: alles Temporäre weg, alte Rückmeldungen ungültig */
  stopRun() {
    this.runId++;
    this.active = false;
    for (const o of this.items) this.drop(o);
    this.items = [];
    this.superT = 0; this.xpT = 0; this.xpSnap = null; this.touchedHeart = null;
    this.win = { km: 0, knapp: 0, haarscharf: 0, abgehaengt: 0, events: 0, rtw: 0 };
    this.heart = new Rundenherz({ soloErlaubt: false });
    this.dia.run = null; this.dia.token = null; this.dia.busy = false;
    clearTimeout(this.toastT); this.toastBis = 0; this.el.toast.classList.remove('show');
    this.renderHud();
  }
  /** Werbung in dieser Runde gesperrt (sobald ein Herz gefunden wurde – auch nach Verbrauch oder Verzicht) */
  get adsBlocked() { return this.heart.werbungSperren; }
  get superActive() { return this.superT > 0; }

  /** tödlicher Crash: laufende Effekte enden sofort (auch wenn danach das Herz eingesetzt wird) */
  fatal(stats) {
    if (this.xpT > 0) this.xpClose(stats);
    this.superT = 0; this.xpT = 0;
    this.touchedHeart = null;                  // im selben Schritt berührt: der Crash war zuerst, das Herz zählt auch nach einer Rettung nicht
    for (const o of this.items) if (o.kind !== 'herz') o.cancel = true;
    this.renderHud();
  }

  // ---------------------------------------------------------------- XP-Fenster
  xpOpen(stats) { this.xpSnap = { ...stats() }; }
  xpClose(stats) {
    if (!this.xpSnap) return;
    const s = stats(), a = this.xpSnap;
    for (const k of ['knapp', 'haarscharf', 'abgehaengt', 'events', 'rtw']) this.win[k] += Math.max(0, (s[k] || 0) - (a[k] || 0));
    this.xpSnap = null;
  }
  /** zusätzliche Pass-XP aus den aktiven Zeitfenstern (beim endgültigen Abschluss einmal verbuchen) */
  xpBonus(X, stats) {
    if (this.xpT > 0) this.xpClose(stats);
    const w = this.win;
    const xp = w.km * X.km * (this.ghost ? X.ghostKm : 1) + w.knapp * X.knapp + w.haarscharf * X.haarscharf + w.abgehaengt * X.abgehaengt
      + w.events * X.event + w.rtw * X.rettungsgasse;
    this.win = { km: 0, knapp: 0, haarscharf: 0, abgehaengt: 0, events: 0, rtw: 0 };
    return Math.max(0, Math.round(xp * (SB.items.xp.multiplier - 1)));
  }

  // ---------------------------------------------------------------- jeder Simulationsschritt
  /** c: { dt, distance, scroll, speed, nitroKmh, player, traffic, features, ev, blocked, stats } */
  update(c) {
    this.t += c.dt;
    if (!this.active) return;
    // Zeiten laufen nur mit der Fahrzeit
    if (this.superT > 0) this.superT = Math.max(0, this.superT - c.dt);
    if (this.xpT > 0) {
      this.win.km += c.speed * c.dt / 1000;
      this.xpT = Math.max(0, this.xpT - c.dt);
      if (this.xpT === 0) this.xpClose(c.stats);
    }
    // ein im letzten Schritt berührtes Herz zählt erst, wenn kein Crash dazwischenkam (frühere Kollision zuerst)
    if (this.touchedHeart) { const o = this.touchedHeart; this.touchedHeart = null; this.apply(o, c); }
    this.plan(c);
    this.move(c);
    this.renderHud();
  }

  /** nächste Gelegenheit planen (genug Vorlauf für mindestens 2 s freie Sicht) */
  plan(c) {
    const ps = c.speed + (c.nitroKmh || 0) / 3.6;
    const ahead = Math.min(260, Math.max(SB.planMinM, ps * SB.sightS + 45));
    if (c.distance < this.nextAt - ahead) return;
    if (c.distance > this.nextAt + 60) { this.skip(); return; }        // nach Pause oder Ruckler nichts nachholen
    if (c.blocked) { this.postpone(); return; }
    const kind = this.pick(c);
    if (!kind) { this.skip(); return; }
    const r = c.scroll + (this.nextAt - c.distance);
    const lanes = [0, 1, 2].sort(() => this.rnd() - 0.5);
    const lane = lanes.find((l) => this.safe(l, r, c));
    if (lane === undefined) { this.postpone(); return; }
    if (kind === 'diamant') this.dia.token = null;                     // ausgegebener Fund wird verbraucht
    const o = this.take(kind);
    o.r = r; o.x = laneX(lane); o.lane = lane; o.find = this.lastFind; o.prevZ = -(r - c.scroll);
    this.items.push(o);
    this.nextAt += SB.gapM[0] + this.rnd() * (SB.gapM[1] - SB.gapM[0]);
    this.tries = 0;
  }
  postpone() { if (++this.tries > 5) this.skip(); else this.nextAt += 40; }
  skip() { this.nextAt += SB.gapM[0] + this.rnd() * (SB.gapM[1] - SB.gapM[0]); this.tries = 0; }

  /** Typ ziehen: gesperrte Typen vorher entfernen, restliche Gewichte normieren */
  pick(c) {
    const onRoad = (k) => this.items.some((o) => o.kind === k && !o.cancel);
    const ok = {
      herz: this.heart.darfErscheinen && this.nextAt >= SB.items.herz.minAtM && !onRoad('herz'),
      superboost: this.superT <= 0 && !onRoad('superboost'),
      xp: this.xpAllowed && this.xpT <= 0 && !onRoad('xp'),
      diamant: !this.dia.off && !!this.dia.token && this.dia.left > 0 && !onRoad('diamant'),
    };
    const list = KINDS.filter((k) => ok[k]);
    if (!list.length) return null;
    const tot = list.reduce((a, k) => a + SB.items[k].weight, 0);
    let x = this.rnd() * tot;
    for (const k of list) { x -= SB.items[k].weight; if (x < 0) { if (k === 'diamant') this.lastFind = this.dia.token; else this.lastFind = null; return k; } }
    return list[list.length - 1];
  }

  /** Spur sicher? Baustellen, Events, Ausfahrten, Verkehr beim Eintreffen (auch Gegenverkehr) */
  safe(lane, r, c) {
    const x = laneX(lane), ps = Math.max(5, c.speed);
    for (const z of c.zones) if (z.lane === lane && r > z.r0 - 140 && r < z.r1 + 80) return false;
    if (c.features.hitsConstruction(r, x, 1.2, 3)) return false;
    if (c.ev && c.ev.hits && c.ev.hits(r, x, 1.2, 3)) return false;
    for (const rg of c.exitsR) if (r > rg - 320 && r < rg + 160) return false;
    const t = (r - c.scroll) / ps;                                        // Zeit bis zum Eintreffen
    for (const e of c.traffic.cars) {
      if (Math.abs(e.x - x) > 2.4) continue;
      const close = e.dir === -1 ? ps + (e.speed || 0) : ps - (e.speed || 0);
      const zt = e.z + close * t;                                         // Position des Autos, wenn der Fund beim Spieler ist
      if (zt > -32 && zt < 12) return false;
    }
    return true;
  }

  /** mit der Welt bewegen; kurz vor der Aufnahme nochmal prüfen (nie in ein Hindernis locken) */
  move(c) {
    for (const o of this.items.slice()) {
      const z = -(o.r - c.scroll);
      if (o.grab > 0) {                                                   // ~180 ms zum Auto ziehen
        o.grab += c.dt / 0.18;
        const k = Math.min(1, o.grab - 1);
        o.group.position.set(o.x + (c.player.x - o.x) * k, 0, z * (1 - k) - k * 0.8);
        o.sprite.position.y = SB.hoverM + 0.5 * k;
        o.sprite.scale.setScalar(SB.sizeM * (1 - 0.6 * k));
        o.ground.visible = false;
        if (k >= 1) this.remove(o);
        continue;
      }
      if (o.cancel || z > 12) { this.remove(o); continue; }
      if (z < 0 && z > -70) {
        for (const e of c.traffic.cars) {
          if (Math.abs(e.x - o.x) < 1.9 && Math.abs(e.z - z) < (e.len || 4.5) / 2 + 2) { o.cancel = true; break; }
        }
        // Spur inzwischen gesperrt (Baustelle, Einsatzstelle, Unfall): Fund verschwindet
        if (c.features.hitsConstruction(o.r, o.x, 0.6, 1.2) || (c.ev && c.ev.hits && c.ev.hits(o.r, o.x, 0.6, 1.2))
          || (c.zones || []).some((q) => q.lane === o.lane && o.r > q.r0 - 12 && o.r < q.r1 + 4)) o.cancel = true;
        if (o.cancel) { this.remove(o); continue; }
      }
      o.group.position.set(o.x, 0, z);
      const bob = Math.sin(this.t * 2.4 + o.phase);
      o.sprite.position.y = SB.hoverM + bob * 0.07;
      o.sprite.scale.setScalar(SB.sizeM * (1 + 0.04 * bob));
      o.ground.visible = true;
      o.sparks.forEach((s, i) => { const a = this.t * 1.6 + o.phase + i * 2.09; const f = SB.sizeM / 1.05; s.position.set(Math.cos(a) * 0.55 * f, SB.hoverM + Math.sin(a * 1.3) * 0.35 * f, Math.sin(a) * 0.3 * f); });
      o.lastZ = o.prevZ; o.prevZ = z;
    }
  }
  /** nur für Tests: Fund direkt vor das Auto legen */
  debugPlace(kind, lane, ahead, scroll) {
    const o = this.take(kind); o.r = scroll + ahead; o.x = laneX(lane); o.lane = lane; o.find = null; o.prevZ = -ahead; this.items.push(o); return o;
  }
  remove(o) { const i = this.items.indexOf(o); if (i >= 0) this.items.splice(i, 1); this.drop(o); }

  /** Aufnahme: überstrichener Weg zwischen letztem und aktuellem Schritt, physische Fahrzeugbreite + Toleranz */
  collect(c) {
    if (!this.active) return;
    const hw = c.player.wid / 2 + SB.pickupTol + (SB.hitSizeM || SB.sizeM) * 0.35, hl = c.player.len / 2;
    const x0 = c.prevX, x1 = c.player.x;
    const hits = [];
    for (const o of this.items) {
      if (o.grab > 0 || o.cancel) continue;
      const za = o.lastZ ?? o.prevZ, zb = o.prevZ;
      const lo = Math.min(za, zb) - 0.4, hi = Math.max(za, zb) + 0.4;
      if (hi < -hl || lo > hl) continue;
      const lat = Math.min(Math.abs(o.x - x0), Math.abs(o.x - x1), (o.x - x0) * (o.x - x1) < 0 ? 0 : Infinity);
      if (lat > hw) continue;
      hits.push({ o, when: -Math.max(za, zb) });                          // näher dran = früher berührt
    }
    hits.sort((a, b) => a.when - b.when);
    for (const { o } of hits) {
      o.grab = 1;
      if (o.kind === 'herz') { this.touchedHeart = o; continue; }        // erst im nächsten Schritt gültig
      this.apply(o, c);
    }
  }

  apply(o, c) {
    const it = SB.items[o.kind];
    this.flash && this.flash(it.color);
    this.vib && this.vib(30);
    if (o.kind === 'herz') {
      if (!this.heart.sammeln()) return;
      for (const x of this.items) if (x.kind === 'herz' && x !== o) x.cancel = true;
      this.toast(() => it.label, it.color);
      this.sound.play('record', { gain: 0.5, rate: 1.2 });
    } else if (o.kind === 'superboost') {
      this.superT = it.durationS;
      this.toast(() => it.label, it.color);
      this.onSuper && this.onSuper();
    } else if (o.kind === 'xp') {
      if (this.xpT <= 0) this.xpOpen(c.stats);
      this.xpT = it.durationS;
      this.toast(() => it.label, it.color);
      this.sound.play('win', { gain: 0.45, rate: 1.4 });          // deutlich anders als der Diamant (Münzklang)
    } else if (o.kind === 'diamant') {
      this.sound.play('coins', { gain: 0.6, rate: 1.4 });
      this.diaClaim(o.find, c.distance);
    }
    this.renderHud();
  }

  // ---------------------------------------------------------------- Diamanten (Server prüft und bucht; hier nur Anfrage + Anzeige)
  async diaStart(run) {
    const u = acc.user();
    if (!u) { this.dia.left = 0; return; }
    this.dia.user = u.id;
    try {
      const r = await acc.rpcU('autobahn_track_run_start', { p_mode: this.ghost ? 'geister' : 'klassisch' });
      if (run !== this.runId || !r || !r.ok) return;
      this.dia.run = r.run; this.dia.left = r.left | 0;
      this.diaOffer(run);
    } catch (e) { if (e && e.status === 404) this.dia.off = true; }   // Server-Teil noch nicht eingerichtet: Diamanten aus
  }
  /** einen Diamant-Fund vom Server ausgeben lassen (vorab, damit die Strecke nicht wartet) */
  async diaOffer(run) {
    const d = this.dia;
    if (d.busy || d.token || !d.run || d.left <= 0 || run !== this.runId) return;
    d.busy = true;
    try {
      const r = await acc.rpcU('autobahn_track_offer', { p_run: d.run, p_meters: Math.round(this.lastDistance || 0) });
      if (run !== this.runId) return;
      if (r && r.ok) d.token = r.find; d.left = r ? r.left | 0 : 0;
    } catch { /* offline: kein Diamant */ }
    finally { if (run === this.runId) d.busy = false; }
  }
  async diaClaim(find, meters) {
    const run = this.runId, d = this.dia, user = d.user, serverRun = d.run;
    if (!find || !serverRun) return;
    const once = async () => acc.rpcU('autobahn_track_diamond', { p_run: serverRun, p_find: find, p_meters: Math.round(meters) });
    let r = null;
    for (let i = 0; i < 3 && !r; i++) {
      try { r = await once(); } catch { await new Promise((ok) => setTimeout(ok, 1500 * (i + 1))); }   // gleicher Vorgang, Server liefert dasselbe Ergebnis
    }
    const u = acc.user();
    if (!r || !u || u.id !== user) return;                                // anderes Konto: keine Anzeige
    if (r.ok && r.granted) {
      if (run === this.runId) { this.runDia = (this.runDia || 0) + 1; this.toast(() => SB.items.diamant.label, SB.items.diamant.color); d.left = r.left | 0; this.diaOffer(run); }
      this.onDiamond && this.onDiamond(r.diamonds);
    } else if (run === this.runId && r.left != null) d.left = r.left | 0;
  }
  /** Fahrstrecke für Plausibilität der nächsten Ausgabe merken */
  tick(distance) {
    this.lastDistance = distance;
    if (this.active && !this.dia.off && !this.dia.token && this.dia.run && this.dia.left > 0 && !this.dia.busy) this.diaOffer(this.runId);
  }
}
