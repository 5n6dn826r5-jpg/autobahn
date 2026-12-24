// Action-Musik, die mitwächst: je weiter und schneller du fährst, desto mehr Spuren, schneller und härter.
// Alles wird im Browser erzeugt (Web Audio), keine Dateien.
// Taktgeber nach dem Sequencer-Muster aus dem Skill „game-audio“ (opusgamelabs/game-creator, MIT):
// Noten werden 0,12 s im Voraus geplant und alle 25 ms nachgefüllt.
// Schichten nach dem Skill „audio-design“: dieselbe Schleife, Spuren werden ein- und ausgeblendet.
//
// Aufbau: e-Moll, 8 Takte pro Abschnitt (Em – C – G – D – Em – C – D – H), Bassdrum auf jedem Schlag,
// Bass und Flächen pumpen im Takt (Sidechain), am Ende jedes Abschnitts Wirbel und Rauschen nach oben,
// am Anfang ein Becken.

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

// Akkorde pro Takt: Grundton (Bass, MIDI) und Akkordtöne (Mitte)
const CHORDS = [
  { root: 40, tones: [64, 67, 71] },   // Em
  { root: 36, tones: [64, 67, 72] },   // C
  { root: 43, tones: [62, 67, 71] },   // G
  { root: 38, tones: [62, 66, 69] },   // D
  { root: 40, tones: [64, 67, 71] },   // Em
  { root: 36, tones: [64, 67, 72] },   // C
  { root: 38, tones: [62, 66, 69] },   // D
  { root: 35, tones: [63, 66, 71] },   // H (Dominante, zieht zurück nach e-Moll)
];
// Melodie (16tel, -1 = Pause), Halbtöne über E4 (64)
const LEAD = [
  [12, -1, -1, 10, -1, 7, -1, -1, 10, -1, 12, -1, 15, -1, 14, -1],
  [12, -1, -1, -1, 7, -1, 8, -1, 7, -1, 3, -1, 5, -1, 7, -1],
  [10, -1, -1, 7, -1, 10, -1, -1, 12, -1, 10, -1, 7, -1, 5, -1],
  [10, -1, -1, -1, 14, -1, -1, -1, 12, -1, 10, -1, 7, -1, 5, -1],
  [12, -1, -1, 10, -1, 7, -1, -1, 10, -1, 12, -1, 15, -1, 19, -1],
  [19, -1, -1, 15, -1, 12, -1, -1, 15, -1, 19, -1, 20, -1, 19, -1],
  [14, -1, -1, 10, -1, 14, -1, 17, -1, 14, -1, 10, 14, -1, 17, -1],
  [19, -1, -1, -1, 14, -1, -1, -1, 11, -1, 14, -1, 19, -1, -1, -1],
];
// Bass: R = Grundton, O = Oktave (rollende 16tel)
const ROLL = [0, 0, 12, 0, 0, 0, 12, 0, 0, 0, 12, 0, 0, 12, 0, 12];
// Power-Akkorde auf diesen 16teln (synkopiert)
const STABS = new Set([0, 3, 6, 10, 12]);

// Schwellen: ab welcher Spannung eine Spur während der Fahrt einsetzt
const LAYERS = {
  pad: 0, bass: 0, kick: 0, hat: 0.1, clap: 0.22, arp: 0.32, perc: 0.4,
  stab: 0.5, riser: 0.55, lead: 0.62, hat16: 0.75,
};
// im Menü: ruhiger Groove mit gedämpftem Filter
const MENU = new Set(['pad', 'bass', 'kick', 'hat', 'arpSoft']);
// diese Spuren pumpen mit der Bassdrum
const DUCKED = new Set(['pad', 'bass', 'arp', 'arpSoft', 'stab', 'lead']);

export class Music {
  constructor(sound) {
    this.sound = sound;
    this.ctx = null;
    this.intensity = 0;      // gewünscht (0..1)
    this.level = 0;          // geglättet
    this.chase = false;
    this.mode = 'menu';      // menu | run | crash
    this.volume = 0.6;
    this.step = 0;
    this.gains = {};
    this.an = {};            // Spur gerade hörbar?
  }

  setVolume(v) { this.volume = v; if (this.out) this.out.gain.setTargetAtTime(v * 1.0, this.ctx.currentTime, 0.1); }

  start() {
    const ctx = this.sound.ctx;
    if (!ctx || this.ctx) return;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.volume * 1.0;
    // Kompressor hält alles zusammen und schützt vor Übersteuern
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -16;
    this.comp.knee.value = 8;
    this.comp.ratio.value = 4;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.16;
    // Filter auf allem: öffnet mit der Spannung, schließt beim Crash
    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 2200;
    this.lp.Q.value = 0.6;
    this.lp.connect(this.comp).connect(this.out).connect(this.sound.out || ctx.destination);      // gemeinsamer Begrenzer mit den Geräuschen
    // Pumpen: alle Flächen, Bass und Synths laufen über diesen Gain, der bei jeder Bassdrum kurz wegtaucht
    this.duck = ctx.createGain();
    this.duck.connect(this.lp);
    // Verzerrer für Power-Akkorde und Melodie
    this.drive = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) { const x = (i / 511.5) - 1; curve[i] = Math.tanh(x * 3.2) / Math.tanh(3.2); }
    this.drive.curve = curve;
    this.drive.oversample = '2x';
    // Echo für Arpeggio und Melodie (punktierte Achtel)
    this.delay = ctx.createDelay(1);
    this.fb = ctx.createGain(); this.fb.gain.value = 0.3;
    this.wet = ctx.createGain(); this.wet.gain.value = 0.22;
    this.delay.connect(this.fb).connect(this.delay);
    this.delay.connect(this.wet).connect(this.duck);
    // eine Spur = ein Gain, damit sie weich ein- und ausblenden
    for (const k of Object.keys(LAYERS).concat('arpSoft', 'alarm')) {
      const g = ctx.createGain();
      g.gain.value = 0;
      if (k === 'stab' || k === 'lead') { g.connect(this.drive); }
      else g.connect(DUCKED.has(k) ? this.duck : this.lp);
      if (k === 'arp' || k === 'arpSoft' || k === 'lead') g.connect(this.delay);
      this.gains[k] = g;
    }
    this.drive.connect(this.duck);
    // Rauschen für Hi-Hat, Snare, Becken und Riser
    const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
    this.next = ctx.currentTime + 0.1;
    this.step = 0;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  /** jede Bildschirmaktualisierung: Spannung und Zustand setzen */
  update(dt, { mode, intensity, chase }) {
    // neuer Audio-Kontext (z. B. nach einem geschlossenen): neu aufbauen
    if (this.ctx && this.sound.ctx !== this.ctx) { clearInterval(this.timer); this.ctx = null; this.gains = {}; }
    if (!this.ctx) { if (this.sound.ctx) this.start(); return; }
    this.mode = mode;
    this.chase = chase;
    this.intensity = intensity;
    this.level += (intensity - this.level) * Math.min(1, dt * (intensity > this.level ? 0.9 : 0.6));
    const t = this.ctx.currentTime;
    for (const [k, g] of Object.entries(this.gains)) {
      if (k === 'alarm') continue;
      let on;
      if (mode === 'menu') on = MENU.has(k) ? 1 : 0;
      else if (mode === 'crash') on = k === 'pad' ? 1 : 0;
      else on = k === 'arpSoft' ? 0 : (this.level >= LAYERS[k] ? 1 : 0);
      // im Menü leiser Groove
      const vol = mode === 'menu' ? ({ kick: 0.55, bass: 0.6, hat: 0.5 }[k] || 1) : 1;
      g.gain.setTargetAtTime(on * vol, t, on ? 0.35 : 0.3);
      this.an[k] = on > 0;
    }
    this.an.alarm = chase && mode === 'run';
    this.gains.alarm.gain.setTargetAtTime(chase && mode === 'run' ? 1 : 0, t, 0.25);
    const cut = mode === 'crash' ? 450 : mode === 'menu' ? 1700 : 2400 + this.level * 7000 + (chase ? 1500 : 0);
    this.lp.frequency.setTargetAtTime(cut, t, mode === 'crash' ? 0.25 : 0.6);
    if (this.delay) this.delay.delayTime.setTargetAtTime((60 / this.bpm()) * 0.75, t, 0.5);
  }

  bpm() { return this.mode === 'menu' ? 112 : 138 + this.level * 22 + (this.chase ? 6 : 0); }

  schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') { if (ctx) this.next = ctx.currentTime + 0.1; return; }
    if (this.next < ctx.currentTime - 0.2) this.next = ctx.currentTime + 0.05;   // nach einer Pause nicht nachholen
    while (this.next < ctx.currentTime + 0.12) {
      if (this.volume > 0) this.playStep(this.step, this.next);      // Musik aus: der Takt läuft weiter, aber es entsteht kein Ton
      this.next += 60 / this.bpm() / 4;
      this.step++;
    }
  }

  playStep(s, t) {
    const st = s % 16, bar = Math.floor(s / 16) % 8;
    const chord = CHORDS[bar];
    const lift = this.level > 0.85 ? 2 : 0;          // ganz spät: einen Ganzton höher
    const sd = 60 / this.bpm() / 4;
    const run = this.mode === 'run';
    // Spuren, die gerade ausgeblendet sind, gar nicht erst berechnen
    const an = (k) => this.an[k] !== false;
    // Fläche: zu Taktbeginn den Akkord
    if (st === 0 && an('pad')) for (const n of chord.tones) this.pad(n + lift - 12, t, sd * 16);
    // Becken am Anfang jedes Abschnitts
    if (st === 0 && bar === 0 && run && this.level >= LAYERS.perc) this.cymbal(t);
    // Bassdrum auf jedem Schlag, dazu Pumpen
    if (st % 4 === 0 && an('kick')) { this.kick(t); this.pump(t, sd); }
    // Bass: im Menü und am Anfang Achtel zwischen den Schlägen, später rollende 16tel
    const rolling = run && this.level >= 0.3;
    if (!an('bass')) { /* stumm */ } else if (rolling) this.bass(chord.root + lift + ROLL[st], t, sd * 0.9);
    else if (st % 4 === 2) this.bass(chord.root + lift + 12, t, sd * 1.6);
    // Hi-Hat: offen zwischen den Schlägen, später alle 16tel
    if (st % 4 === 2 && an('hat')) this.hat('hat', t, 0.09, 0.07);
    if ((st % 2 === 1 || st % 4 === 0) && an('hat16')) this.hat('hat16', t, 0.025, 0.03);
    // Klatscher/Snare auf 2 und 4
    if ((st === 4 || st === 12) && an('clap')) this.clap(t);
    // Wirbel und Rauschen im letzten Takt des Abschnitts
    if (bar === 7 && run) {
      if (this.level >= LAYERS.riser) {
        if (st === 0) this.riser(t, sd * 16);
        if (st >= 8) this.snareHit('riser', t, 0.05 + (st - 8) * 0.012);
      }
      if (this.level >= LAYERS.perc && st >= 12) this.tom(t, 220 - (st - 12) * 35);
    }
    if (bar === 3 && run && this.level >= LAYERS.perc && st >= 13) this.tom(t, 200 - (st - 13) * 40);
    // Arpeggio: Akkordtöne auf und ab über zwei Oktaven
    const arpNotes = [...chord.tones, chord.tones[0] + 12, chord.tones[1] + 12, chord.tones[2] + 12];
    const n = arpNotes[[0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3, 4, 5, 4, 3][st]] + lift;
    if (an('arp')) this.tone('arp', 'square', mtof(n), t, sd * 0.7, 0.04, 3000);
    if (st % 2 === 0 && an('arpSoft')) this.tone('arpSoft', 'triangle', mtof(n), t, sd * 1.6, 0.05, 1800);
    // Power-Akkorde (Grundton, Quinte, Oktave), verzerrt
    if (STABS.has(st) && an('stab')) {
      const r = chord.root + 24 + lift;
      for (const m of [r, r + 7, r + 12]) this.tone('stab', 'sawtooth', mtof(m), t, sd * (st === 0 ? 1.8 : 1.2), 0.035, 2600);
    }
    // Melodie
    const m = LEAD[bar][st];
    if (m >= 0 && an('lead')) this.tone('lead', 'sawtooth', mtof(64 + m + lift), t, sd * 1.7, 0.05, 3400, true);
    // Verfolgung: drängende Halbton-Stöße wie ein Alarm
    if ((st % 4 === 0 || st % 4 === 3) && an('alarm')) this.tone('alarm', 'square', mtof(chord.root + 36 + (st % 8 < 4 ? 1 : 0)), t, sd * 0.6, 0.045, 2600);
  }

  // Sidechain: Bass, Flächen und Synths tauchen bei jeder Bassdrum kurz weg
  pump(t, sd) {
    const g = this.duck.gain;
    const depth = this.mode === 'menu' ? 0.55 : 0.3;
    g.cancelScheduledValues(t);
    g.setValueAtTime(depth, t);
    g.setTargetAtTime(1, t + 0.015, sd * 0.9);
  }

  tone(layer, type, f, t, dur, gain, cutoff, detune = false) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = cutoff;
    fl.connect(g).connect(this.gains[layer]);
    const oscs = detune ? [-9, 9] : [0];
    for (const c of oscs) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = c;
      o.connect(fl);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }

  bass(n, t, dur) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.Q.value = 6;
    fl.frequency.setValueAtTime(1400 + this.level * 1200, t);
    fl.frequency.exponentialRampToValueAtTime(220, t + dur);
    fl.connect(g).connect(this.gains.bass);
    for (const [type, mul, c] of [['sawtooth', 1, -6], ['sawtooth', 1, 6], ['square', 0.5, 0]]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = mtof(n) * mul;
      o.detune.value = c;
      o.connect(fl);
      o.start(t);
      o.stop(t + dur + 0.02);
    }
  }

  pad(n, t, dur) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.25);
    g.gain.setValueAtTime(0.03, t + dur - 0.2);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.3);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = 1000 + this.level * 2200;
    fl.connect(g).connect(this.gains.pad);
    for (const c of [-12, 0, 12]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(n);
      o.detune.value = c;
      o.connect(fl);
      o.start(t);
      o.stop(t + dur + 0.4);
    }
  }

  kick(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(170, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g).connect(this.gains.kick);
    o.start(t); o.stop(t + 0.34);
    // Klick am Anfang, damit sie auch auf Handy-Lautsprechern durchkommt
    const c = ctx.createOscillator();
    const cg = ctx.createGain();
    c.type = 'square';
    c.frequency.setValueAtTime(1100, t);
    c.frequency.exponentialRampToValueAtTime(300, t + 0.012);
    cg.gain.setValueAtTime(0.06, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.015);
    c.connect(cg).connect(this.gains.kick);
    c.start(t); c.stop(t + 0.02);
  }

  noiseHit(layer, t, { type = 'highpass', freq = 7000, q = 0.7, gain, dur, attack = 0.002, sweepTo = 0 }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.gains[layer]);
    src.start(t, dur > 0.5 ? Math.random() * 0.4 : Math.random() * 2.5); src.stop(t + dur + 0.02);
  }

  hat(layer, t, dur, gain) { this.noiseHit(layer, t, { freq: 7500, gain, dur }); }

  clap(t) {
    // drei schnelle Stöße wie Hände, dazu ein Snare-Körper
    for (const o of [0, 0.011, 0.022]) this.noiseHit('clap', t + o, { type: 'bandpass', freq: 1500, q: 0.9, gain: 0.16, dur: o === 0.022 ? 0.16 : 0.03 });
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(240, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08);
    og.gain.setValueAtTime(0.09, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og).connect(this.gains.clap);
    o.start(t); o.stop(t + 0.12);
  }

  snareHit(layer, t, gain) { this.noiseHit(layer, t, { type: 'bandpass', freq: 1900, q: 0.8, gain, dur: 0.09 }); }

  tom(t, f) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.18);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(this.gains.perc);
    o.start(t); o.stop(t + 0.24);
  }

  cymbal(t) { this.noiseHit('perc', t, { freq: 5200, gain: 0.09, dur: 1.6, attack: 0.004 }); }

  riser(t, dur) { this.noiseHit('riser', t, { type: 'bandpass', freq: 400, q: 1.2, gain: 0.07, dur, attack: dur * 0.9, sweepTo: 7000 }); }
}
