// Sound über Web Audio: lädt die Geräusche aus sounds/ (Liste in sounds/manifest.json).
// Fehlt die Liste, bleibt alles still und das Spiel läuft trotzdem.

// Klänge ohne eigene Datei entstehen aus vorhandenen: [Klang, Dauer in s, Tempo von → über → bis]
const ERSATZ = {
  siren_start: ['siren', 1.3, [0.94, 1.06, 1]],     // Beginn einer Verfolgung, Verstärkung
  start: ['engine', 1.1, [0.6, 1.5, 0.95]],         // Fahrtbeginn: kurzer Gasstoß
};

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
    fetch(`sounds/manifest.json?v=${version}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => { this.manifest = m; if (m && this.ctx) this.load(); })
      .catch(() => {});
    // iPhone: Ton auch bei Stumm-Schalter (wie ein Video), sonst bleibt Web Audio manchmal ganz still
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* älteres iOS */ }
    // im Hintergrund still sein, beim Zurückkommen wieder an
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) { this.stopPreview(true); this.ctx.suspend().catch(() => {}); if (this.keep) this.keep.pause(); }
      else this.wake();
    });
    window.addEventListener('pageshow', () => this.wake());
    window.addEventListener('focus', () => this.wake());
    // Klangprobe endet, sobald etwas anderes angetippt wird (Auswahl, Übernehmen, Bereichswechsel, Schließen)
    document.addEventListener('click', (e) => { if (this.preview && !(e.target.closest && e.target.closest('[data-esplay]'))) this.stopPreview(); }, true);
  }

  /** wieder anschalten, wenn der Browser den Ton angehalten oder unterbrochen hat (Anruf, App-Wechsel, Sperrbildschirm) */
  wake() {
    if (!this.ctx || document.hidden) return;
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  /** Browser erlauben Ton erst nach einer Berührung – bei jeder Berührung prüfen, nicht nur bei der ersten */
  unlock() {
    if (this.ctx && this.ctx.state === 'closed') {
      // alles Alte gehört zum geschlossenen Kontext: Hall, Motorfilter, Zeitmarken und Schleifen neu aufbauen (Klangdaten bleiben)
      this.ctx = this.rev = this.eng = this.preview = null; this.lastPlay = {}; this.einzel.clear();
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
      this.ctx.onstatechange = () => { if (this.onState && this.ctx) this.onState(this.ctx.state); };
      if (this.ready) { for (const [name, l] of Object.entries(this.loops)) this.startLoop(name, l); if (this.engineKey) this.applyEngine(this.engineKey); }
      else if (this.manifest) this.load();
    }
    if (document.hidden) return;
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
    g.gain.value = 0.82;                    // hebt die automatische Aufholverstärkung des Kompressors (1,7 dB) auf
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
    this.engineDefault = this.buffers.engine;
    for (const [name, l] of Object.entries(this.loops)) if (!l.src) this.startLoop(name, l);
    if (this.engineKey) this.applyEngine(this.engineKey);
  }

  /** Motorsound des Autos (sounds/engine/<key>.wav, nach der Motorisierung berechnet); lädt erst bei Bedarf */
  engineBuf(key) {
    this.engineCache = this.engineCache || {};
    if (!this.engineCache[key]) {
      this.engineCache[key] = fetch(`sounds/engine/${key}.wav?v=${this.version}`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('fehlt'))))
        .then((a) => new Promise((ok, bad) => this.ctx.decodeAudioData(a, ok, bad)))
        .catch(() => { delete this.engineCache[key]; return null; });
    }
    return this.engineCache[key];
  }

  /** aktives Auto für die Motorschleife; ohne eigene Datei bleibt der bisherige Motorsound */
  useEngine(key) {
    if (!key || this.engineKey === key) return;
    this.engineKey = key;
    if (this.ctx && this.ready) this.applyEngine(key);
  }

  applyEngine(key) {
    this.engineBuf(key).then((b) => {
      if (this.engineKey !== key) return;
      this.buffers.engine = b ? [b] : this.engineDefault;
      const l = this.loops.engine;
      if (!l || !l.src || !this.buffers.engine || l.src.buffer === this.buffers.engine[0]) return;
      // weich überblenden: alte Schleife aus, neue mit gleichem Tempo und gleicher Lautstärke an
      const old = l.src, og = l.g, t = this.ctx.currentTime;
      og.gain.setTargetAtTime(0, t, 0.08);
      old.onended = () => { try { this.eng.output.disconnect(og); og.disconnect(); } catch { /* schon getrennt */ } };      // sonst sammelt sich je Autowechsel ein Regler an
      old.stop(t + 0.5);
      l.src = null; l.g = null;
      this.startLoop('engine', l);
      l.g.gain.setValueAtTime(0, t);
      l.g.gain.setTargetAtTime(l.gain, t, 0.08);
    });
  }

  /** Motor eines bestimmten Autos einmal abspielen (Showroom „Motor starten“) */
  engineShot(key, { rate = 1, gain = 1, delay = 0 } = {}) {
    if (!this.ctx) return;
    if (this.ctx.state !== 'running') { this.wake(); return; }
    const lauf = this.lauf;
    this.engineBuf(key).then((b) => {
      if (lauf !== this.lauf) return;       // inzwischen geschlossen oder neu gestartet
      if (!b) { this.play('engine', { rate, gain, delay, gap: 0 }); return; }
      const t = this.ctx.currentTime + delay, src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = b; src.playbackRate.value = rate;
      const dur = b.duration / rate;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.04);
      g.gain.setValueAtTime(gain, t + dur - 0.15); g.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(g).connect(this.master);
      src.start(t); src.stop(t + dur);
      this.merke(src, g, t);
    });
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
    const t = this.ctx.currentTime;
    for (const e of [...this.einzel]) if (!geplant || e.at > t) this.beende(e);
  }

  /** Hall (Tunnel): 0 aus … 1 voll. Kurzes Echo mit Rückkopplung, kaum Rechenaufwand */
  setReverb(k) {
    if (!this.ctx || !this.master) return;
    if (!this.rev) {
      if (k < 0.01) return;
      const c = this.ctx, send = c.createGain(), d1 = c.createDelay(0.5), d2 = c.createDelay(0.5), fb = c.createGain(), lp = c.createBiquadFilter();
      send.gain.value = 0; d1.delayTime.value = 0.067; d2.delayTime.value = 0.113; fb.gain.value = 0.42; lp.type = 'lowpass'; lp.frequency.value = 2400;
      this.master.connect(send); send.connect(d1); d1.connect(lp); lp.connect(d2); d2.connect(fb); fb.connect(d1);
      lp.connect(this.out); d2.connect(this.out);
      this.rev = send;
    }
    this.rev.gain.setTargetAtTime(Math.max(0, Math.min(1, k)) * 0.55, this.ctx.currentTime, 0.15);
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  has(name) { return this.ready && this.buffers[name] && this.buffers[name].length > 0; }

  /** einmal abspielen; rate = Tonhöhe/Tempo, gain = Lautstärke, gap = Mindestabstand in s */
  play(name, { rate = 1, gain = 1, gap = 0.03, delay = 0 } = {}) {
    if (name === 'start') this.stopShots();      // neue Fahrt: nichts aus der alten Runde oder der Garage klingt nach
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
    g.gain.value = gain;
    src.connect(g).connect(this.master);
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

  /** Dauerschleife (Motor, Wind, Martinshorn): steuerbar über rate und gain */
  loop(name) {
    if (!this.loops[name]) this.loops[name] = { rate: 1, gain: 0, src: null, g: null };
    const l = this.loops[name];
    if (!l.src && this.has(name) && this.ctx) this.startLoop(name, l);
    return {
      set: (rate, gain) => {
        l.rate = rate; l.gain = gain;
        if (l.src) {
          const t = this.ctx.currentTime;
          l.src.playbackRate.setTargetAtTime(rate, t, name === 'engine' ? this.engineTc : 0.06);
          l.g.gain.setTargetAtTime(this.preview && name === 'engine' ? 0 : gain, t, 0.08);      // während der Klangprobe schweigt der Standmotor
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
    if (name === 'engine') {
      // Auspuffsound: Tiefen (Sport) und rauer Mitteltonbereich (Race) als Filter vor der Lautstärke; Serie = neutral
      if (!this.eng) this.eng = this.engineChain();
      src.connect(this.eng.input);
      this.eng.output.connect(g);
    } else src.connect(g);
    g.connect(this.master);
    src.start();
    l.src = src; l.g = g;
  }

  /** Filterkette für den Motor: Low-Shelf (Tiefen unter Last), Peaking (Rauheit), Ausgleich der Lautstärke */
  engineChain() {
    const c = this.ctx, low = c.createBiquadFilter(), mid = c.createBiquadFilter(), trim = c.createGain();
    low.type = 'lowshelf'; low.frequency.value = 160; low.gain.value = 0;
    mid.type = 'peaking'; mid.frequency.value = 1500; mid.Q.value = 1.1; mid.gain.value = 0;
    trim.gain.value = 1;
    low.connect(mid); mid.connect(trim);
    return { input: low, output: trim, low, mid, trim };
  }

  /** Klang je Modus und Last (0 Gas weg … 1 Volllast). Serie bleibt die Originalmischung. */
  static engineParams(mode, load) {
    if (mode === 'sport') return { low: 3 + 5 * load, mid: 1, trim: 0.84 - 0.06 * load, tc: 0.05 };
    if (mode === 'race') return { low: 3, mid: 2 + 4 * load, trim: 0.86 - 0.05 * load, tc: 0.022 };
    return { low: 0, mid: 0, trim: 1, tc: 0.06 };
  }
  engineTone(mode, load) {
    if (!this.eng || !this.ctx) return;
    this.engMode = mode;
    const P = Sound.engineParams(mode, load), t = this.ctx.currentTime;
    this.eng.low.gain.setTargetAtTime(P.low, t, 0.12);
    this.eng.mid.gain.setTargetAtTime(P.mid, t, 0.08);
    this.eng.trim.gain.setTargetAtTime(P.trim, t, 0.12);
  }
  /** Reaktionszeit der Motorschleife (Race: direkter auf Drehzahl und Lastwechsel) */
  get engineTc() { return Sound.engineParams(this.engMode || 'serie', 0.5).tc; }

  /** laufende Klangprobe beenden; hart = sofort (App im Hintergrund, dort läuft kein Ausblenden mehr) */
  stopPreview(hart = false) { const p = this.preview; this.preview = null; if (p) p(hart); }

  /** Vorschau „Anhören“: Leerlauf, Hochdrehen, Gaswegnehmen (ca. 3 s); Rückgabe: stop(). Es läuft immer höchstens eine. */
  enginePreview(key, mode, { pops = false, gain = 0.55 } = {}) {
    this.stopPreview();
    if (!this.ctx) return () => {};
    if (this.ctx.state !== 'running') this.wake();
    let src = null, g = null, popT = [], knall = [], stopped = false;
    const stop = (hart = false) => {
      if (this.preview === stop) this.preview = null;
      if (stopped) return;
      stopped = true;
      for (const id of popT) clearTimeout(id);
      for (const e of knall) if (this.einzel.has(e)) this.beende(e);
      if (src && g) { const t = this.ctx.currentTime; if (hart === true) g.disconnect(); g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, 0.04); try { src.stop(t + 0.2); } catch { /* schon aus */ } }
    };
    this.preview = stop;
    this.engineBuf(key).then((b) => {
      const buf = b || (this.buffers.engine && this.buffers.engine[0]);
      if (!buf || stopped) return;
      const c = this.ctx, t = c.currentTime + 0.02, ch = this.engineChain();
      src = c.createBufferSource(); g = c.createGain();
      src.buffer = buf; src.loop = true;
      const P0 = Sound.engineParams(mode, 0.2), P1 = Sound.engineParams(mode, 1), P2 = Sound.engineParams(mode, 0);
      const fast = mode === 'race' ? 0.5 : 1;
      const r = src.playbackRate;
      r.setValueAtTime(0.62, t); r.setValueAtTime(0.62, t + 0.7);
      r.linearRampToValueAtTime(1.45, t + 0.7 + 0.9 * fast);
      r.setValueAtTime(1.45, t + 1.85); r.exponentialRampToValueAtTime(0.66, t + 1.85 + 0.7 * fast);
      ch.low.gain.setValueAtTime(P0.low, t); ch.low.gain.linearRampToValueAtTime(P1.low, t + 1.5); ch.low.gain.linearRampToValueAtTime(P2.low, t + 2.2);
      ch.mid.gain.setValueAtTime(P0.mid, t); ch.mid.gain.linearRampToValueAtTime(P1.mid, t + 1.5); ch.mid.gain.linearRampToValueAtTime(P2.mid, t + 2.2);
      ch.trim.gain.value = P1.trim;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.08);
      g.gain.setValueAtTime(gain, t + 2.75); g.gain.linearRampToValueAtTime(0, t + 3.1);
      src.connect(ch.input); ch.output.connect(g).connect(this.master);
      src.start(t); src.stop(t + 3.15);
      src.onended = () => { try { ch.output.disconnect(); g.disconnect(); } catch { /* schon getrennt */ } stop(); };
      // Fehlzündungen nur beim Gaswegnehmen (Lastwechsel), höchstens zwei
      if (pops) popT = [1880, 2120].map((ms, i) => setTimeout(() => { if (!stopped) { const e = this.play('backfire', { gain: 0.7 - i * 0.15, rate: 0.96 + i * 0.06, gap: 0.1 }); if (e) knall.push(e); } }, ms + (mode === 'race' ? 0 : 120)));
    });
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
