// Musik, die mitwächst: je weiter du kommst, desto mehr Spuren, schneller und heller.
// Alles wird im Browser erzeugt (Web Audio), keine Dateien.
// Taktgeber nach dem Sequencer-Muster aus dem Skill „game-audio“ (opusgamelabs/game-creator, MIT):
// Noten werden 0,12 s im Voraus geplant und alle 25 ms nachgefüllt.
// Schichten nach dem Skill „audio-design“: dieselbe Schleife, Spuren werden ein- und ausgeblendet.

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

// a-Moll: Am – F – C – G (je ein Takt), Akkordtöne als MIDI
const CHORDS = [
  { root: 45, tones: [57, 60, 64] },
  { root: 41, tones: [53, 57, 60] },
  { root: 36, tones: [55, 60, 64] },
  { root: 43, tones: [55, 59, 62] },
];
// Melodie-Motive (16tel, -1 = Pause), Töne relativ zu A4 (69) in a-Moll-Pentatonik
const LEAD = [
  [0, -1, 3, -1, 5, -1, 7, 5, -1, 3, -1, 0, -1, -1, -2, -1],
  [7, -1, 10, -1, 12, -1, 10, 7, -1, 5, -1, 7, -1, -1, 3, -1],
  [12, -1, 10, 7, -1, 5, 7, -1, 10, -1, 7, -1, 5, 3, -1, -1],
  [5, -1, 7, -1, 3, -1, 0, -1, -2, -1, 0, 3, -1, -1, -1, -1],
];
// Schwellen: ab welcher Spannung eine Spur einsetzt
const LAYERS = { pad: 0, arpSoft: 0, bass: 0.08, kick: 0.2, hat: 0.3, arp: 0.42, snare: 0.55, lead: 0.72, hat16: 0.85 };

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
  }

  setVolume(v) { this.volume = v; if (this.out) this.out.gain.setTargetAtTime(v * 1.6, this.ctx.currentTime, 0.1); }

  start() {
    const ctx = this.sound.ctx;
    if (!ctx || this.ctx) return;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = this.volume * 1.6;
    // Filter auf allem: öffnet mit der Spannung, schließt beim Crash
    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 2200;
    this.lp.Q.value = 0.5;
    this.lp.connect(this.out).connect(ctx.destination);
    // Echo für Arpeggio und Melodie (punktierte Achtel)
    this.delay = ctx.createDelay(1);
    this.fb = ctx.createGain(); this.fb.gain.value = 0.32;
    this.wet = ctx.createGain(); this.wet.gain.value = 0.28;
    this.delay.connect(this.fb).connect(this.delay);
    this.delay.connect(this.wet).connect(this.lp);
    // eine Spur = ein Gain, damit sie weich ein- und ausblenden
    for (const k of Object.keys(LAYERS).concat('alarm')) {
      const g = ctx.createGain();
      g.gain.value = 0;
      g.connect(this.lp);
      if (k === 'arp' || k === 'arpSoft' || k === 'lead') g.connect(this.delay);
      this.gains[k] = g;
    }
    // Rauschen für Hi-Hat und Snare
    const nb = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = nb.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = nb;
    this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  /** jede Bildschirmaktualisierung: Spannung und Zustand setzen */
  update(dt, { mode, intensity, chase }) {
    if (!this.ctx) { if (this.sound.ctx) this.start(); return; }
    this.mode = mode;
    this.chase = chase;
    this.intensity = intensity;
    this.level += (intensity - this.level) * Math.min(1, dt * 0.6);
    const t = this.ctx.currentTime;
    // Spuren-Lautstärken
    for (const [k, th] of Object.entries(LAYERS)) {
      let on = this.level >= th ? 1 : 0;
      if (k === 'arpSoft') on = mode === 'menu' ? 1 : 0;
      if (mode === 'menu' && k !== 'pad' && k !== 'arpSoft') on = 0;
      if (mode === 'crash' && k !== 'pad') on = 0;
      this.gains[k].gain.setTargetAtTime(on, t, on ? 0.6 : 0.35);
    }
    this.gains.alarm.gain.setTargetAtTime(chase && mode === 'run' ? 1 : 0, t, 0.3);
    const cut = mode === 'crash' ? 500 : mode === 'menu' ? 1500 : 1400 + this.level * 5200 + (chase ? 1500 : 0);
    this.lp.frequency.setTargetAtTime(cut, t, mode === 'crash' ? 0.25 : 0.8);
    if (this.delay) this.delay.delayTime.setTargetAtTime((60 / this.bpm()) * 0.75, t, 0.5);
  }

  bpm() { return this.mode === 'menu' ? 100 : 112 + this.level * 18 + (this.chase ? 6 : 0); }

  schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') { if (ctx) this.next = ctx.currentTime + 0.1; return; }
    while (this.next < ctx.currentTime + 0.12) {
      this.playStep(this.step, this.next);
      this.next += 60 / this.bpm() / 4;
      this.step++;
    }
  }

  playStep(s, t) {
    const st = s % 16, bar = Math.floor(s / 16);
    const chord = CHORDS[bar % 4];
    const lift = this.level > 0.78 ? 2 : 0;           // ganz spät: einen Ganzton höher
    const sd = 60 / this.bpm() / 4;
    // Fläche: zu Taktbeginn den Akkord
    if (st === 0) for (const n of chord.tones) this.pad(n + lift, t, sd * 16);
    // Bass: Achtel mit Oktavsprung, später Sechzehntel
    if (st % 2 === 0 || (this.level > 0.6 && st % 4 === 3)) {
      const oct = st === 6 || st === 14 ? 12 : 0;
      this.tone('bass', 'sawtooth', mtof(chord.root + lift + oct), t, sd * 1.7, 0.16, 900);
    }
    // Bassdrum auf jedem Schlag
    if (st % 4 === 0) this.kick(t);
    // Hi-Hat auf den Offbeats, später alle Sechzehntel
    if (st % 4 === 2) this.hat('hat', t, 0.05, 0.05);
    if (st % 2 === 1) this.hat('hat16', t, 0.025, 0.028);
    // Snare auf 2 und 4
    if (st === 4 || st === 12) this.snare(t);
    // Arpeggio: Akkordtöne aufwärts
    const arpNotes = [...chord.tones, chord.tones[0] + 12, chord.tones[1] + 12, chord.tones[2] + 12];
    const n = arpNotes[[0, 1, 2, 3, 4, 3, 2, 1][st % 8] % arpNotes.length] + 12 + lift;
    this.tone('arp', 'square', mtof(n), t, sd * 0.8, 0.045, 2400);
    if (st % 2 === 0) this.tone('arpSoft', 'triangle', mtof(n), t, sd * 1.6, 0.05, 1800);
    // Melodie
    const m = LEAD[bar % 4][st];
    if (m >= 0) this.tone('lead', 'sawtooth', mtof(69 + m + lift), t, sd * 1.8, 0.07, 3200, true);
    // Verfolgung: drängende Halbton-Stöße
    if (st % 4 === 0 || st % 4 === 3) this.tone('alarm', 'square', mtof(chord.root + 24 + (st % 8 < 4 ? 1 : 0)), t, sd * 0.6, 0.05, 2600);
  }

  tone(layer, type, f, t, dur, gain, cutoff, detune = false) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = cutoff;
    fl.connect(g).connect(this.gains[layer]);
    const oscs = detune ? [-7, 7] : [0];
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

  pad(n, t, dur) {
    const ctx = this.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.035, t + 0.4);
    g.gain.setValueAtTime(0.035, t + dur - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.value = 900 + this.level * 1500;
    fl.connect(g).connect(this.gains.pad);
    for (const c of [-9, 0, 9]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(n);
      o.detune.value = c;
      o.connect(fl);
      o.start(t);
      o.stop(t + dur + 0.5);
    }
  }

  kick(t) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    o.connect(g).connect(this.gains.kick);
    o.start(t); o.stop(t + 0.3);
  }

  hat(layer, t, dur, gain) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.gains[layer]);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.01);
  }

  snare(t) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.7;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(f).connect(g).connect(this.gains.snare);
    src.start(t, Math.random() * 0.5); src.stop(t + 0.18);
    const o = ctx.createOscillator();
    const og = ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    og.gain.setValueAtTime(0.08, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    o.connect(og).connect(this.gains.snare);
    o.start(t); o.stop(t + 0.12);
  }
}
