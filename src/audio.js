// Sound über Web Audio: lädt die Geräusche aus sounds/ (Liste in sounds/manifest.json).
// Fehlt die Liste, bleibt alles still und das Spiel läuft trotzdem.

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
    fetch(`sounds/manifest.json?v=${version}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => { this.manifest = m; if (m && this.ctx) this.load(); })
      .catch(() => {});
    // im Hintergrund still sein
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) this.ctx.suspend(); else this.ctx.resume();
    });
  }

  /** Browser erlauben Ton erst nach einer Berührung */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      if (this.manifest) this.load();
    }
    if (this.ctx.state === 'suspended' && !document.hidden) this.ctx.resume();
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

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05);
  }

  has(name) { return this.ready && this.buffers[name] && this.buffers[name].length > 0; }

  /** einmal abspielen; rate = Tonhöhe/Tempo, gain = Lautstärke, gap = Mindestabstand in s */
  play(name, { rate = 1, gain = 1, gap = 0.03, delay = 0 } = {}) {
    if (!this.has(name) || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (now - (this.lastPlay[name] || -9) < gap) return;
    this.lastPlay[name] = now;
    const list = this.buffers[name];
    const src = this.ctx.createBufferSource();
    src.buffer = list[(Math.random() * list.length) | 0];
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master);
    src.start(now + delay);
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
    src.connect(g).connect(this.master);
    src.start();
    l.src = src; l.g = g;
  }
}
