// Sound über Web Audio. Motor, Lader, Wind, Strasse, Fehlzündungen, Nitro und Vorbeifahrten rechnet motorsound.js live;
// die übrigen Geräusche kommen aus sounds/ (Liste in sounds/manifest.json). Fehlt die Liste, fehlen nur diese.
import { Motorsound, raumantwort } from './motorsound.js?v=20261230044944';
import { motorprofil } from './motorprofile.js?v=20261230044944';
import { KLANG_VORGABE } from './prefs.js?v=20261230044944';
import { t } from './i18n.js?v=20261230044944';

// Klänge ohne eigene Datei entstehen aus vorhandenen: [Klang, Dauer in s, Tempo von → über → bis]
const ERSATZ = {
  siren_start: ['siren', 1.3, [0.94, 1.06, 1]],     // Beginn einer Verfolgung, Verstärkung
};

/** Lautstärkegruppen (Einstellungen → Ton): Vorgabe in Prozent; Gesamtlautstärke und Musik bleiben eigene Regler */
export const KLANGGRUPPEN = Object.fromEntries(Object.entries({
  motor: 'audio.group.engine', lader: 'audio.group.turbo', fahrt: 'audio.group.wind', boost: 'audio.group.boost', knall: 'audio.group.backfire', umgebung: 'audio.group.traffic', menue: 'audio.group.menu',
}).map(([k, text]) => [k, { get name() { return t(text); }, wert: KLANG_VORGABE[k] }]));
/** Reglerstellung → Verstärkung: 80 ergibt genau 1 (Vorgaben in prefs.js: 75 bis 85) */
const reglerGain = (p) => (Math.max(0, Math.min(100, p)) / 80) ** 1.6;
const MENUE = new Set(['tap', 'coins', 'combo', 'record', 'win', 'exit', 'kv_tap', 'kv_ok', 'kv_warn']);
/** im Cockpit ungedämpft und etwas lauter: das Blinkerrelais sitzt im Armaturenbrett */
const INNEN = new Set(['blink_on', 'blink_off']), INNEN_PEGEL = 1.5;
/** Kabine (setInnen): Tiefpass Hz, Dröhnen der Karosserie (Hz, dB, Güte), Pegel. Draussen dämpft das Blech stärker als den Antrieb, der über Motorlager und Boden hereinkommt. */
const KABINE = {
  antrieb: { tiefpass: 2100, droehn: 115, hub: 4, guete: 0.9, pegel: 0.84 },
  aussen: { tiefpass: 1100, droehn: 150, hub: 3, guete: 0.9, pegel: 0.8 },
};
const AUSSEN = new Set(['fahrt', 'umgebung']);
/** Ebenen des Motorkerns im Innenraum: Auspuff und Wind treten zurück, Ansaugung, Mechanik, Getriebe und Reifen kommen vor */
const KABINE_EBENEN = { auspuff: 0.8, ansaugung: 1.25, mechanik: 1.3, getriebe: 1.25, wind: 0.75, strasse: 1.25 };
const kabinenEbenen = (k) => Object.fromEntries(Object.entries(KABINE_EBENEN).map(([e, w]) => [e, 1 + (w - 1) * k]));      // k = 0 ergibt genau 1
const KABINE_TC = 0.12, WECHSEL = 0.012;      // Glättung und Umschaltblende in s
const AUSGANG = 0.82;                          // Ausgangspegel hinter dem Begrenzer
const klemme = (x, a = 0, b = 1) => Math.max(a, Math.min(b, Number(x) || 0));
/** Auspuffsound aus dem Tuning: Klappe offen, Rauheit, Reaktionszeit */
const AUSPUFF = { serie: { klappe: 0, rau: 0 }, sport: { klappe: 0.5, rau: 0.18 }, race: { klappe: 0.9, rau: 0.6 } };

export class Sound {
  constructor(version) {
    this.version = version;
    this.ctx = null;
    this.master = null;
    this.buffers = {};        // name -> [AudioBuffer, ...]
    this.ready = false;
    this.volume = 0.8;
    this.loops = {};
    this.lastPlay = {};
    this.manifest = null;
    this.einzel = new Set();  // laufende und geplante Einzelklänge
    this.preview = null;      // stop() der laufenden Klangprobe
    this.gruppen = Object.fromEntries(Object.entries(KLANGGRUPPEN).map(([k, g]) => [k, g.wert])); this.bus = null; this.motor = null; this.auspuff = 'serie';
    this.welt = this.innen = this.innenRegler = this.rauschen = null; this.innenK = this.ebenenK = 0;      // Kabine: Ziel 0…1 und Stand der Ebenenblende
    fetch(`sounds/manifest.json?v=${version}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => { this.manifest = m; if (m && this.ctx) this.load(); })
      .catch(() => {});
    // iPhone: Ton auch bei Stumm-Schalter (wie ein Video), sonst bleibt Web Audio manchmal ganz still
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* älteres iOS */ }
    // im Hintergrund still sein, beim Zurückkommen wieder an
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.schlafe(); else this.wake();
    });
    window.addEventListener('pagehide', () => this.schlafe());
    window.addEventListener('pageshow', () => this.wake());
    window.addEventListener('focus', () => this.wake());
    // Klangprobe endet, sobald etwas anderes angetippt wird (Auswahl, Übernehmen, Bereichswechsel, Schließen)
    document.addEventListener('click', (e) => { if (this.preview && !(e.target.closest && e.target.closest('[data-esplay]'))) this.stopPreview(); }, true);
  }

  /**
   * App geschlossen oder verdeckt: erst in wenigen Millisekunden ausblenden, dann anhalten. Ein harter Schnitt mitten in der Schwingung knackt,
   * und friert das Handy die Seite vorher ein, hängt der letzte Tonabschnitt fest. Die Blende läuft im Tonfaden und braucht das Programm nicht mehr.
   */
  schlafe() {
    if (!this.ctx || this.schlaf) return;
    this.ausgangsblende(0, 0.004);
    this.schlaf = setTimeout(() => { this.schlaf = 0; this.stopPreview(true); const c = this.ctx; if (c) c.suspend().catch(() => {}).then(() => { if (this.ctx === c && !document.hidden) this.wake(); }); if (this.keep) this.keep.pause(); }, 60);      // inzwischen wieder sichtbar: gleich weiter
  }
  /** Ausgang hinter dem Begrenzer weich auf Anteil k stellen, tc = Zeitkonstante in s */
  ausgangsblende(k, tc) {
    const g = this.endregler; if (!g) return; const t = this.ctx.currentTime; this.zu = k < 1;
    g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(AUSGANG * k, t, tc);
  }

  /** wieder anschalten, wenn der Browser den Ton angehalten oder unterbrochen hat (Anruf, App-Wechsel, Sperrbildschirm) */
  wake() {
    if (!this.ctx || document.hidden) return;
    if (this.schlaf) { clearTimeout(this.schlaf); this.schlaf = 0; this.stopPreview(true); }      // gleich wieder da, bevor angehalten wurde
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    if (this.zu) this.ausgangsblende(1, 0.03);
  }

  /** Browser erlauben Ton erst nach einer Berührung – bei jeder Berührung prüfen, nicht nur bei der ersten */
  unlock() {
    if (this.ctx && this.ctx.state === 'closed') {
      // alles Alte gehört zum geschlossenen Kontext: Hall, Motorfilter, Zeitmarken und Schleifen neu aufbauen (Klangdaten bleiben)
      this.ctx = this.rev = this.bus = this.motor = this.raum = this.preview = this.welt = this.innen = this.innenRegler = this.endregler = null; this.zu = false; clearTimeout(this.schlaf); this.schlaf = 0; this.lastPlay = {}; this.einzel.clear();
      for (const l of Object.values(this.loops)) { l.src = null; l.g = null; }
    }
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { this.ctx = new AC(); }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.out = this.limiter(this.ctx);
      this.master.connect(this.out);
      this.baueGruppen();
      this.ctx.onstatechange = () => { if (this.onState && this.ctx) this.onState(this.ctx.state); };
      if (this.ready) { for (const [name, l] of Object.entries(this.loops)) this.startLoop(name, l); }
      else if (this.manifest) this.load();
    }
    if (document.hidden) return;
    if (this.zu || this.schlaf) this.wake();
    if (this.ctx.state !== 'running') {
      this.ctx.resume().catch(() => {});
      // ein stiller Puffer innerhalb der Berührung schaltet ältere iPhones frei
      try {
        const b = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch { /* egal */ }
    }
    // ältere iPhones ohne audioSession: ein stilles HTML-Audio im Kreis schaltet auf „Wiedergabe“ (Stumm-Schalter)
    if (!navigator.audioSession && /iP(hone|ad|od)/.test(navigator.userAgent)) {
      if (!this.keep) {
        this.keep = new Audio(silentWav());
        this.keep.loop = true;
        this.keep.setAttribute('playsinline', '');
      }
      if (this.keep.paused) this.keep.play().catch(() => {});
    }
  }

  /** Begrenzer hinter allem (Geräusche, Hall, Musik): fängt Spitzen ab, leise Klänge bleiben unverändert */
  limiter(c) {
    if (!c.createDynamicsCompressor) return c.destination;
    const d = c.createDynamicsCompressor(), g = c.createGain();
    d.threshold.value = -3; d.knee.value = 0; d.ratio.value = 20; d.attack.value = 0.001; d.release.value = 0.12;
    g.gain.value = AUSGANG; this.endregler = g;                    // hebt die automatische Aufholverstärkung des Kompressors (1,7 dB) auf
    d.connect(g).connect(c.destination);
    return d;
  }

  async load() {
    if (this.loading) return;
    this.loading = true;
    const m = this.manifest;
    const jobs = [];
    for (const [name, files] of Object.entries(m.sounds || {})) {
      this.buffers[name] = [];
      for (const f of files) {
        jobs.push(fetch(`sounds/${f}?v=${this.version}`)
          .then((r) => r.arrayBuffer())
          .then((a) => new Promise((ok, bad) => this.ctx.decodeAudioData(a, ok, bad)))
          .then((b) => this.buffers[name].push(b))
          .catch(() => {}));
      }
    }
    await Promise.all(jobs);
    this.ready = true;
    for (const [name, l] of Object.entries(this.loops)) if (!l.src) this.startLoop(name, l);
  }

  /** je Gruppe ein Regler, dahinter die Summen „welt“ (Antrieb, aussen; hier greift die Kabine ein) und die Gesamtlautstärke, dazu der kurze Umgebungshall für Motor und Auspuff */
  baueGruppen() {
    const c = this.ctx; this.bus = {}; this.welt = {}; this.innenRegler = {};
    for (const n in KABINE) { const ein = c.createGain(), direkt = c.createGain(); ein.connect(direkt).connect(this.master); this.welt[n] = { ein, direkt, kette: null, frei: 0, ab: 0 }; }      // beide genau 1: ohne Kabine unverändert
    this.innen = c.createGain(); this.innen.connect(this.master);      // Klänge im Innenraum: an der Kabine vorbei, aber mit den Reglern ihrer Gruppe
    for (const k in this.gruppen) {
      const g = c.createGain(), i = c.createGain(); g.gain.value = i.gain.value = reglerGain(this.gruppen[k]);
      g.connect(k === 'menue' ? this.master : this.welt[AUSSEN.has(k) ? 'aussen' : 'antrieb'].ein); i.connect(this.innen); this.bus[k] = g; this.innenRegler[k] = i;
    }
    this.raum = c.createGain(); for (const k of ['motor', 'lader', 'knall']) this.bus[k].connect(this.raum);      // hinter den Reglern: 0 % ist wirklich still
    try { const v = c.createConvolver(), w = c.createGain(), h = c.createBiquadFilter(); v.normalize = false; v.buffer = raumantwort(c); w.gain.value = 0.3; h.type = 'highpass'; h.frequency.value = 140; this.raum.connect(h).connect(v).connect(w).connect(this.welt.antrieb.ein); } catch { /* ohne Hall geht es auch */ }
    clearTimeout(this.kabinenUhr); if (this.innenK > 0) this.stelleKabine();      // neuer Kontext mitten im Cockpit
  }
  /** Lautstärkegruppen setzen: { motor: 0…100, … } */
  setGruppen(w = {}) {
    for (const k in this.gruppen) if (Number.isFinite(w[k])) { this.gruppen[k] = Math.max(0, Math.min(100, w[k])); if (this.bus) for (const b of [this.bus, this.innenRegler]) b[k].gain.setTargetAtTime(reglerGain(this.gruppen[k]), this.ctx.currentTime, 0.04); }
  }
  ziele() { const b = this.bus; return { motor: b.motor, lader: b.lader, fahrt: b.fahrt, knall: b.knall, boost: b.boost, verkehr: b.umgebung }; }
  neuerMotor(key) { return new Motorsound(this.ctx, this.ziele(), key); }

  /** aktives Auto; beim Wechsel blendet der alte Motor aus, der neue springt an */
  useEngine(key) {
    if (!key || (this.engineKey === key && (this.motor || !this.ctx))) return;
    const erster = !this.motor; this.engineKey = key;
    if (!this.ctx) return;
    if (erster) { this.motor = this.neuerMotor(key); if (this.ebenenK > 0) this.motor.solo(kabinenEbenen(this.ebenenK)); this.motor.starte(); } else this.motor.wechsle(key, { start: true });
  }

  /**
   * ein Bild weiterfahren. e: { v, t100, vmax, nitro, sup, lenk, modus } (antrieb.js) · an: Motorlautstärke 0…1, wind: 0…1, zeitlupe: Tonhöhe bei Zeitlupe
   * Während einer Klangprobe schweigt der Fahrmotor.
   */
  fahre(dt, e, { an = 1, wind = 1, zeitlupe = 1 } = {}) {
    if (!this.motor || this.ctx.state !== 'running') return;
    this.still = false;
    this.motor.fahre(dt, e, { an: this.preview ? 0 : an, fahrt: this.preview ? 0 : wind, zeitlupe, ...AUSPUFF[this.auspuff] });
  }
  /** Fahrgeräusche aus (Pause, Menü); der Kern rechnet danach nicht mehr */
  ruhe() { if (this.motor) { this.motor.setze({ an: 0, fahrt: 0, nitro: 0, sup: 0 }); if (!this.still) this.motor.leeren(); } this.still = true; }
  get drehzahl() { return this.motor ? this.motor.stand.rpm : 0; }

  /** Motor eines Autos im Stand: springt an, Leerlauf, rev(0…1) = Gasstoss, stop(). Für Showroom und Auslieferung. */
  standmotor(key, { gain = 1, dauer = 0 } = {}) {
    if (!this.ctx || !this.bus) return { rev() {}, stop() {} };
    this.wake();
    const m = this.neuerMotor(key), p = motorprofil(key), stoss = []; let rpm = p.leer, alt = performance.now(), aus = false; m.starte(); m.setze({ an: gain, rpm, last: 0.05 });
    const takt = setInterval(() => {
      const jetzt = performance.now(), dt = Math.min(0.1, (jetzt - alt) / 1000); alt = jetzt;
      while (stoss.length && jetzt > stoss[0].bis) stoss.shift();
      const s = stoss.length && jetzt >= stoss[0].ab ? stoss[0] : null, ziel = s ? p.leer + (p.limit * (0.42 + 0.4 * s.k) - p.leer) : p.leer;
      rpm += (ziel - rpm) * (1 - Math.exp(-dt / (s ? 0.13 : 0.34))); m.setze({ rpm, last: s ? 0.85 : rpm > p.leer * 1.25 ? 0 : 0.06 });
    }, 16);
    const stop = (blende = 0.5) => { if (aus) return; aus = true; clearInterval(takt); m.setze({ an: 0 }, blende / 3); setTimeout(() => m.ende(), blende * 1000 + 60); this.staende.delete(stop); };
    this.staende = this.staende || new Set(); this.staende.add(stop);
    if (dauer) setTimeout(stop, dauer * 1000);
    return { rev(k = 1, inS = 0) { const ab = performance.now() + inS * 1000; stoss.push({ ab, bis: ab + 330 + 160 * k, k }); }, stop };
  }

  /** Boost-Vorschau im Showroom: Motor unter Last mit Nitro (2,6 s) */
  boostprobe(key) {
    if (!this.ctx || !this.bus) return { stop() {} };
    this.wake(); const m = this.neuerMotor(key), p = motorprofil(key); let aus = false;
    m.setze({ an: 0.8, fahrt: 0.9, rpm: p.limit * 0.62, last: 0.9, nitro: 1 }); const uhr = setTimeout(() => m.setze({ nitro: 0, last: 0, rpm: p.leer }, 0.25), 2100);
    const stop = (blende = 0.4) => { if (aus) return; aus = true; clearTimeout(uhr); m.setze({ an: 0, fahrt: 0 }, blende / 3); setTimeout(() => m.ende(), blende * 1000 + 60); this.staende.delete(stop); };
    this.staende = this.staende || new Set(); this.staende.add(stop); setTimeout(stop, 2700); return { stop };
  }

  /** Einzelklang merken, damit er sich beim Neustart beenden lässt; abgespielte Knoten trennen */
  merke(src, g, at) {
    const e = { src, g, at };
    this.einzel.add(e);
    src.onended = () => { this.einzel.delete(e); try { g.disconnect(); } catch { /* schon getrennt */ } };
    return e;
  }
  beende(e) {
    const t = this.ctx.currentTime;
    this.einzel.delete(e);
    try {
      if (e.at > t) { e.src.stop(); e.g.disconnect(); return; }
      e.g.gain.cancelScheduledValues(t); e.g.gain.setTargetAtTime(0, t, 0.025); e.src.stop(t + 0.15);
    } catch { /* schon aus */ }
  }
  /** Neustart: laufende Einzelklänge blenden aus, geplante entfallen, die Klangprobe endet. geplant = true: nur noch nicht begonnene */
  stopShots({ geplant = false } = {}) {
    this.lauf = (this.lauf || 0) + 1;
    if (!this.ctx) return;
    this.stopPreview();
    if (this.staende) for (const s of [...this.staende]) s(0.12);
    const t = this.ctx.currentTime;
    for (const e of [...this.einzel]) if (!geplant || e.at > t) this.beende(e);
  }

  /** Hall (Tunnel): 0 aus … 1 voll. Nur Fahr- und Umgebungsgeräusche hallen, Menü und Musik nicht. Ausserhalb des Tunnels ist die Faltung abgehängt. */
  setReverb(k) {
    if (!this.ctx || !this.bus) return; k = Math.max(0, Math.min(1, k)); const c = this.ctx;
    if (!this.rev) {
      if (k < 0.01) return;
      try { const send = c.createGain(), v = c.createConvolver(), lp = c.createBiquadFilter(), hp = c.createBiquadFilter(); send.gain.value = 0; v.normalize = false; v.buffer = raumantwort(c, true); lp.type = 'lowpass'; lp.frequency.value = 3200; hp.type = 'highpass'; hp.frequency.value = 170; send.connect(hp).connect(lp).connect(v).connect(this.welt.aussen.ein); this.rev = { send, an: false }; } catch { return; }
    }
    const R = this.rev, quellen = ['motor', 'lader', 'knall', 'boost', 'umgebung'].map((n) => this.bus[n]);
    if (k > 0.01 && !R.an) { R.an = true; clearTimeout(R.uhr); for (const q of quellen) q.connect(R.send); }
    R.send.gain.setTargetAtTime(k * 0.42, c.currentTime, 0.18);
    if (k <= 0.01 && R.an) { R.an = false; clearTimeout(R.uhr); R.uhr = setTimeout(() => { if (!R.an) for (const q of quellen) try { q.disconnect(R.send); } catch { /* schon getrennt */ } }, 1500); }
  }

  /**
   * Innenraumklang: 0 Verfolgersicht … 1 Cockpit. Darf in jedem Bild kommen, gleiche Werte kosten nichts; in Menüs auf 0 stellen (Garage-Proben laufen über dieselben Regler).
   * Bei 0 ist die Filterkette nach dem Ausklingen abgehängt.
   */
  setInnen(k) {
    k = klemme(k); if (k === this.innenK) return; this.innenK = k;
    this.blendeEbenen(); if (this.ctx && this.bus) this.stelleKabine();
  }

  /** Filterketten auf innenK stellen. In Reihe statt trocken/nass gemischt: eine Mischung mit dem phasengedrehten Tiefpass löscht Frequenzen aus. */
  stelleKabine() {
    const c = this.ctx, t = c.currentTime, k = this.innenK; clearTimeout(this.kabinenUhr);
    for (const n in KABINE) {
      const W = this.welt[n], V = KABINE[n]; if (!W.kette) { if (!k) continue; this.haengeEin(W, V); }
      const K = W.kette, ab = Math.max(t, W.ab), stell = (p, w) => p.setTargetAtTime(w, ab, KABINE_TC);
      stell(K.tp.detune, 1200 * Math.log2(V.tiefpass / (c.sampleRate / 2)) * k); stell(K.res.gain, V.hub * k); stell(K.pegel.gain, V.pegel ** k);
      W.reif = ab + KABINE_TC * 9;
    }
    if (!k) this.warteAufRuhe(c);
  }
  /** neutrale Kette einhängen: offener Tiefpass (Nyquist) und 0 dB lassen den Klang unverändert, deshalb ist die Blende dorthin unhörbar. Immer frische Filter, sonst knackt der alte Filterzustand. */
  haengeEin(W, V) {
    const c = this.ctx, tp = c.createBiquadFilter(), res = c.createBiquadFilter(), pegel = c.createGain(), nass = c.createGain();
    tp.type = 'lowpass'; tp.frequency.value = c.sampleRate / 2; tp.Q.value = -3; res.type = 'peaking'; res.frequency.value = V.droehn; res.Q.value = V.guete; res.gain.value = 0; nass.gain.value = 0;
    for (const p of [tp.frequency, tp.Q, res.frequency, res.detune, res.Q, res.gain]) try { p.automationRate = 'k-rate'; } catch { /* älteres iOS */ }      // tp.detune bleibt je Abtastwert: in Blockschritten knistert der Tiefpass beim Verlassen von Nyquist (-53 statt -82 dB)
    W.ein.connect(tp).connect(res).connect(pegel).connect(nass).connect(this.master);
    W.kette = { tp, res, pegel, nass }; this.blende(W, W.kette, 1); W.ab = W.frei;
  }
  /** zwischen direktem Weg und (gerade neutraler) Kette wechseln; über die Tonuhr, weil connect/disconnect nicht auf den Abtastwert genau greift */
  blende(W, K, an) {
    const t = Math.max(this.ctx.currentTime + 0.006, W.frei), e = (W.frei = t + WECHSEL);
    for (const [p, w] of [[W.direkt.gain, 1 - an], [K.nass.gain, an]]) { p.setValueAtTime(1 - w, t); p.linearRampToValueAtTime(w, e); }
  }
  /** Ketten abhängen, sobald die Tonuhr (steht bei angehaltenem Ton) die Rückkehr hinter sich hat */
  warteAufRuhe(c) {
    this.kabinenUhr = setTimeout(() => {
      if (this.ctx !== c || c.state === 'closed' || this.innenK > 0) return;
      let offen = false;
      for (const n in this.welt) {
        const W = this.welt[n], K = W.kette; if (!K) continue; if (c.currentTime < W.reif) { offen = true; continue; }
        W.kette = null; this.blende(W, K, 0); const frei = W.frei + 0.05;
        const weg = () => { if (c.state === 'closed') return; if (c.currentTime < frei) { setTimeout(weg, 150); return; } W.ein.disconnect(K.tp); K.nass.disconnect(); }; setTimeout(weg, 80);
      }
      if (offen) this.warteAufRuhe(c);
    }, 300);
  }
  /** Ebenen des Fahrmotors in kleinen Schritten nachführen: solo() selbst springt. Endet genau auf dem Ziel, in der Verfolgersicht also auf 1. */
  blendeEbenen() {
    if (this.ebenenUhr) return; let alt = performance.now();
    this.ebenenUhr = setInterval(() => {
      const jetzt = performance.now(), z = this.innenK, d = z - this.ebenenK; this.ebenenK = Math.abs(d) < 0.01 ? z : this.ebenenK + d * (1 - Math.exp((alt - jetzt) / 1000 / KABINE_TC)); alt = jetzt;
      if (this.motor) this.motor.solo(kabinenEbenen(this.ebenenK));
      if (this.ebenenK === z) { clearInterval(this.ebenenUhr); this.ebenenUhr = null; }
    }, 16);
  }

  /** gerechneter Innenraumklang möglich? Liefert den Kontext oder null (kein Ton, angehalten, zu dicht am letzten) */
  bereit(name, gap) {
    const c = this.ctx; if (!c || !this.bus) return null; if (c.state !== 'running') { this.wake(); return null; }
    if (c.currentTime - (this.lastPlay[name] ?? -9) < gap) return null; this.lastPlay[name] = c.currentTime; return c;
  }
  /** Rauschquelle an zufälliger Stelle; alle Innenraumklänge teilen sich einen Puffer (1,5 s) */
  rausche(t, bis) {
    const c = this.ctx, q = c.createBufferSource();
    if (!this.rauschen) { const b = this.rauschen = c.createBuffer(1, Math.round(c.sampleRate * 1.5), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    q.buffer = this.rauschen; q.loop = true; q.start(t, Math.random() * 1.4); q.stop(bis); return q;
  }
  filter(type, f, guete) { const b = this.ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = guete; return b; }
  /** Hüllkurvenregler, beginnt still */
  huelle() { const g = this.ctx.createGain(); g.gain.value = 0; return g; }
  /** Ausgang eines Innenraumklangs hinter dem Regler der Gruppe; eigener Knoten, damit stopShots() ihn neben der Hüllkurve ausblenden kann */
  ausgang(gruppe, pegel) { const g = this.ctx.createGain(); g.gain.value = pegel; g.connect(this.innenRegler[gruppe]); return g; }

  /** Verkleidung klappert kurz (knapp vorbei, Leitplanke). staerke 0…1; nur im Cockpit. Regler: Umgebung */
  klappern(staerke = 1) {
    const s = klemme(staerke); if (!s || !this.innenK) return; const c = this.bereit('klappern', 0.12); if (!c) return;
    const t = c.currentTime, n = 3 + Math.round(4 * s), h = this.huelle(), g = this.ausgang('umgebung', 0.2 + 0.4 * s); let u = t + 0.004;
    for (let i = 0; i < n; i++) { h.gain.setTargetAtTime((1 - 0.6 * i / n) * (0.6 + 0.4 * Math.random()), u, 0.0008); h.gain.setTargetAtTime(0, u + 0.003, 0.007); u += 0.018 + 0.03 * Math.random(); }
    const q = this.rausche(t, u + 0.07); q.connect(this.filter('bandpass', 1500 + 900 * Math.random(), 1.4)).connect(h); q.connect(this.filter('bandpass', 230, 1.2)).connect(h); h.connect(g);      // helles Plastik und dumpfer Träger
    this.merke(q, g, t);
  }

  /** Luftstoss neben einem LKW: tiefes Schütteln von der Seite. seite −1 links … 1 rechts, staerke 0…1; nur im Cockpit. Regler: Wind */
  windstoss(seite = 0, staerke = 1) {
    const s = klemme(staerke); if (!s || !this.innenK) return; const c = this.bereit('windstoss', 0.25); if (!c) return;
    const t = c.currentTime, dauer = 0.7 + 0.3 * s, h = this.huelle(), g = this.ausgang('fahrt', 1.9 * s), n = 128, kurve = new Float32Array(n), ph = Math.random() * 6.28;
    for (let i = 0; i < n; i++) { const x = i / (n - 1); kurve[i] = Math.sin(Math.PI * x ** 0.6) ** 1.5 * (0.68 + 0.32 * Math.sin(ph + 6.28 * 8 * dauer * x)); } kurve[n - 1] = 0;
    h.gain.setValueCurveAtTime(kurve, t + 0.005, dauer);
    const q = this.rausche(t, t + dauer + 0.05); let z = q.connect(this.filter('lowpass', 340, 0)).connect(this.filter('highpass', 45, 0)).connect(h);
    if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = klemme(seite, -1, 1) * 0.8; z = z.connect(p); }
    z.connect(g); this.merke(q, g, t);
  }

  /** Zündung: Relais, kurzer Anlasser, dazu ein leiser Ton, der mit den Zeigern hoch- und zurückläuft (1,15 s). Regler: Motor */
  zuendung() {
    const c = this.bereit('zuendung', 1.2); if (!c) return;
    const t = c.currentTime, g = this.ausgang('motor', 1), hq = this.huelle(), ha = this.huelle(), hz = this.huelle(), a = c.createOscillator(), z = c.createOscillator();
    hq.gain.setTargetAtTime(0.35, t + 0.004, 0.0008); hq.gain.setTargetAtTime(0, t + 0.007, 0.006);
    const q = this.rausche(t, t + 0.09); q.connect(this.filter('bandpass', 1700, 1.2)).connect(hq).connect(g);
    // Anlasser: Ritzel gegen die Verdichtung der Zylinder, deshalb schwankt er mit etwa 13 Hz
    const n = 96, kurve = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / (n - 1); kurve[i] = 0.13 * Math.min(1, x * 12, (1 - x) * 5) * (0.65 + 0.35 * Math.sin(6.28 * 13 * 0.4 * x)); }
    a.type = 'sawtooth'; a.frequency.setValueAtTime(92, t); a.frequency.linearRampToValueAtTime(128, t + 0.44); ha.gain.setValueCurveAtTime(kurve, t + 0.04, 0.4);
    a.connect(this.filter('lowpass', 850, 0)).connect(ha).connect(g); a.start(t); a.stop(t + 0.46);
    // Zeigerlauf: Tonhöhe folgt den Nadeln
    z.type = 'sine'; z.frequency.setValueAtTime(520, t); z.frequency.setValueAtTime(520, t + 0.38); z.frequency.exponentialRampToValueAtTime(1040, t + 0.7); z.frequency.exponentialRampToValueAtTime(660, t + 1.02);
    hz.gain.setTargetAtTime(0.07, t + 0.38, 0.05); hz.gain.setTargetAtTime(0, t + 0.9, 0.045);
    z.connect(hz).connect(g); z.start(t); z.stop(t + 1.15); this.merke(z, g, t);
  }

  /** weicher mechanischer Klick beim Sichtwechsel. art 'rein' (ins Cockpit) | 'raus' (tiefer). Regler: Menü, wie jede andere Bedienung */
  tick(art = 'rein') {
    const c = this.bereit('tick', 0.05); if (!c) return;
    const t = c.currentTime, raus = art === 'raus', g = this.ausgang('menue', 0.36), hq = this.huelle(), ho = this.huelle(), o = c.createOscillator(), q = this.rausche(t, t + 0.05);
    hq.gain.setTargetAtTime(0.5, t + 0.003, 0.0006); hq.gain.setTargetAtTime(0, t + 0.005, 0.004); q.connect(this.filter('bandpass', raus ? 1900 : 2500, 1.1)).connect(hq).connect(g);
    ho.gain.setTargetAtTime(0.35, t + 0.003, 0.001); ho.gain.setTargetAtTime(0, t + 0.007, 0.012); o.frequency.value = raus ? 165 : 210; o.connect(ho).connect(g); o.start(t); o.stop(t + 0.11); this.merke(o, g, t);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  has(name) { return this.ready && this.buffers[name] && this.buffers[name].length > 0; }

  /** einmal abspielen; rate = Tonhöhe/Tempo, gain = Lautstärke, gap = Mindestabstand in s */
  play(name, { rate = 1, gain = 1, gap = 0.03, delay = 0 } = {}) {
    if (name === 'start') { this.stopShots(); return; }      // neue Fahrt: nichts aus der alten Runde oder der Garage klingt nach; der Antritt kommt vom Motor selbst
    if (name === 'nitro' || name === 'nitro_loop') return;    // Nitro und Superboost rechnet der Motorkern aus dem Fahrzustand
    if (name === 'backfire') { if (this.motor && !this.still) this.motor.knall(gain * 1.15, delay); return; }
    const er = !this.has(name) && ERSATZ[name];
    if (!this.has(er ? er[0] : name) || !this.ctx) return;
    if (this.ctx.state !== 'running') { this.wake(); return; }
    const now = this.ctx.currentTime;
    if (now - (this.lastPlay[name] || -9) < gap) return;
    this.lastPlay[name] = now;
    const list = this.buffers[er ? er[0] : name];
    const src = this.ctx.createBufferSource();
    src.buffer = list[(Math.random() * list.length) | 0];
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    const innen = this.innenK > 0 && INNEN.has(name);
    g.gain.value = innen ? gain * INNEN_PEGEL : gain;
    src.connect(g).connect(innen ? this.innenRegler.umgebung : this.bus[MENUE.has(name) ? 'menue' : 'umgebung']);
    if (er) {
      const t = now + delay, [, dur, [r0, r1, r2]] = er, r = src.playbackRate;
      src.loop = true;
      r.setValueAtTime(r0 * rate, t); r.linearRampToValueAtTime(r1 * rate, t + dur * 0.4); r.linearRampToValueAtTime(r2 * rate, t + dur);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain * 0.7, t + 0.05); g.gain.setValueAtTime(gain * 0.7, t + dur * 0.6); g.gain.linearRampToValueAtTime(0, t + dur);
    }
    src.start(now + delay);
    if (er) src.stop(now + delay + er[1]);
    return this.merke(src, g, now + delay);
  }

  /** ein Fahrzeug fährt vorbei: { nah 0…1, seite −1…1, rel in m/s, lkw, gain } */
  vorbei(o) { if (this.motor && !this.still) this.motor.vorbei(o); }

  /** Dauerschleife (Regen, Martinshorn): steuerbar über rate und gain */
  loop(name) {
    if (!this.loops[name]) this.loops[name] = { rate: 1, gain: 0, src: null, g: null };
    const l = this.loops[name];
    if (!l.src && this.has(name) && this.ctx) this.startLoop(name, l);
    return {
      set: (rate, gain) => {
        l.rate = rate; l.gain = gain;
        if (l.src) {
          const t = this.ctx.currentTime;
          l.src.playbackRate.setTargetAtTime(rate, t, 0.06);
          l.g.gain.setTargetAtTime(gain, t, 0.08);
        } else if (gain > 0 && this.has(name) && this.ctx) this.startLoop(name, l);
      },
    };
  }

  startLoop(name, l) {
    if (!this.has(name)) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name][0];
    src.loop = true;
    src.playbackRate.value = l.rate;
    const g = this.ctx.createGain();
    g.gain.value = l.gain;
    src.connect(g).connect(this.bus.umgebung);
    src.start();
    l.src = src; l.g = g;
  }

  /** Auspuffsound des Tunings: 'serie' | 'sport' | 'race' */
  setAuspuff(mode) { this.auspuff = AUSPUFF[mode] ? mode : 'serie'; }

  /** laufende Klangprobe beenden; hart = sofort (App im Hintergrund, dort läuft kein Ausblenden mehr) */
  stopPreview(hart = false) { const p = this.preview; this.preview = null; if (p) p(hart); }

  /** Vorschau „Anhören“: Leerlauf, Hochdrehen, Gaswegnehmen (ca. 3 s); Rückgabe: stop(). Es läuft immer höchstens eine. */
  enginePreview(key, mode, { pops = false, gain = 0.9 } = {}) {
    this.stopPreview();
    if (!this.ctx || !this.bus) return () => {};
    if (this.ctx.state !== 'running') this.wake();
    const m = this.neuerMotor(key), p = motorprofil(key), A = AUSPUFF[mode] || AUSPUFF.serie; let stopped = false, geknallt = false, rpm = p.leer, alt = performance.now(), t = 0;
    const stop = (hart = false) => {
      if (this.preview === stop) this.preview = null;
      if (stopped) return;
      stopped = true; clearInterval(takt); m.ende(hart === true);
    };
    m.setze({ an: gain, rpm, last: 0.05, ...A });
    const takt = setInterval(() => {
      const jetzt = performance.now(), dt = Math.min(0.1, (jetzt - alt) / 1000); alt = jetzt;
      if (!m.node || this.ctx.state !== 'running') return;      // Worklet lädt noch: die Probe beginnt erst mit dem Ton
      t += dt; const gas = t > 0.7 && t < 1.85, ziel = gas ? p.limit * 0.9 : p.leer;
      rpm += (ziel - rpm) * (1 - Math.exp(-dt / (gas ? (mode === 'race' ? 0.28 : 0.4) : 0.42))); m.setze({ rpm, last: gas ? 1 : rpm > p.leer * 1.25 ? 0 : 0.06 });
      if (pops && t > 1.93 && !geknallt) { geknallt = true; m.knall(0.8); m.knall(0.6, 0.24); }      // Fehlzündungen nur beim Gaswegnehmen
      if (t > 2.85) m.setze({ an: 0 }, 0.09);
      if (t > 3.2) stop();
    }, 16);
    this.preview = stop;
    return stop;
  }
}

// 0,5 s Stille als WAV (8 kHz, 8 bit) für das HTML-Audio oben
function silentWav() {
  const n = 4000, buf = new Uint8Array(44 + n);
  const v = new DataView(buf.buffer);
  const str = (o, t) => { for (let i = 0; i < t.length; i++) buf[o + i] = t.charCodeAt(i); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  str(36, 'data'); v.setUint32(40, n, true);
  buf.fill(128, 44);
  let bin = '';
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  return `data:audio/wav;base64,${btoa(bin)}`;
}
