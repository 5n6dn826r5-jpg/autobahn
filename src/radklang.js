// Klang des Glücksrads: kurz gerechnete Geräusche über die Gruppe „Menü“ des vorhandenen Tonsystems (audio.js). Keine eigenen Dateien.
let rausch = null;                                                            // eine Sekunde Rauschen, je Tonkontext einmal
function rauschen(c) {
  if (rausch && rausch.c === c) return rausch.b;
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
  let s = 22222; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  rausch = { c, b }; return b;
}

export function createRadklang(sound) {
  let fahrt = null, letzter = 0;
  const bereit = () => (sound.ctx && sound.ctx.state === 'running' && sound.bus ? sound.ctx : null);
  /** Hüllkurve am Menüregler; trennt sich nach dem Klang selbst */
  function huelle(c, an, spitze, dauer) {
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, an);
    g.gain.exponentialRampToValueAtTime(spitze, an + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, an + dauer);
    g.connect(sound.bus.menue); return g;
  }
  function ton(f0, f1, dauer, pegel, { art = 'sine', in: spaeter = 0 } = {}) {
    const c = bereit(); if (!c) return;
    const an = c.currentTime + spaeter, o = c.createOscillator(), g = huelle(c, an, pegel, dauer);
    o.type = art; o.frequency.setValueAtTime(f0, an); o.frequency.exponentialRampToValueAtTime(f1, an + dauer);
    o.connect(g); o.start(an); o.stop(an + dauer + 0.02); o.onended = () => g.disconnect();
  }
  function stoss(freq, guete, dauer, pegel, { typ = 'bandpass', in: spaeter = 0 } = {}) {
    const c = bereit(); if (!c) return;
    const an = c.currentTime + spaeter, s = c.createBufferSource(), f = c.createBiquadFilter(), g = huelle(c, an, pegel, dauer);
    s.buffer = rauschen(c); f.type = typ; f.frequency.value = freq; f.Q.value = guete;
    s.connect(f).connect(g); s.start(an, (an * 7.13) % 0.8, dauer + 0.02); s.onended = () => g.disconnect();
  }
  return {
    /** Zündung beim Öffnen */
    zuendung() { stoss(2600, 1.2, 0.05, 0.1); ton(190, 420, 0.32, 0.035, { art: 'triangle', in: 0.03 }); },
    /** Finger auf dem Startknopf */
    start() { stoss(1500, 1.4, 0.05, 0.22); ton(150, 70, 0.14, 0.2); },
    /** Bremse löst, Scheibe zieht an */
    los() { stoss(900, 0.8, 0.12, 0.16); ton(70, 210, 0.42, 0.13, { art: 'triangle' }); },
    /** Feldgrenze am Zeiger; tempo 0…1. Schnell: leiser und höchstens alle 48 ms, langsam: jeder Kontakt einzeln */
    klick(tempo) {
      const c = bereit(); if (!c || c.currentTime - letzter < 0.048) return;
      letzter = c.currentTime; const k = 1 - Math.min(1, tempo);
      stoss(2100 + 900 * tempo, 3.2, 0.028 + 0.02 * k, 0.12 + 0.3 * k); ton(980 - 260 * k, 420, 0.03 + 0.035 * k, 0.05 + 0.13 * k, { art: 'triangle' });
    },
    /** Freilauf zwischen den Grenzen, nur beim langsamen Ausrollen und sehr leise */
    freilauf(tempo) { if (tempo < 0.34) stoss(3800, 5, 0.012, 0.045 * (1 - tempo / 0.34) + 0.012); },
    /** Fahrtwind der Scheibe, läuft nur während der Drehung */
    wind(tempo) {
      const c = bereit(); if (!c) return;
      if (!fahrt) {
        const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = rauschen(c); s.loop = true; f.type = 'bandpass'; f.Q.value = 0.9; g.gain.value = 0;
        s.connect(f).connect(g).connect(sound.bus.menue); s.start(); fahrt = { c, s, f, g };
      }
      if (fahrt.c !== c) { fahrt = null; return; }
      fahrt.g.gain.setTargetAtTime(0.085 * tempo * tempo, c.currentTime, 0.04); fahrt.f.frequency.setTargetAtTime(260 + 900 * tempo, c.currentTime, 0.05);
    },
    windAus() {
      if (!fahrt) return; const { c, s, g } = fahrt; fahrt = null;
      try { g.gain.setTargetAtTime(0, c.currentTime, 0.03); s.stop(c.currentTime + 0.2); s.onended = () => g.disconnect(); } catch { /* Kontext geschlossen */ }
    },
    /** Sattel greift */
    einrasten() { ton(120, 46, 0.2, 0.5); stoss(1250, 2.2, 0.06, 0.4); stoss(3300, 6, 0.09, 0.12, { in: 0.018 }); },
    /** Gewinn: stufe 0 häufig, 1 seltener, 2 das seltenste Feld */
    gewinn(stufe) {
      const n = [[523, 784], [523, 659, 988], [392, 523, 659, 784, 1175]][stufe];
      n.forEach((f, i) => { ton(f, f * 1.003, 0.34 + 0.1 * stufe, 0.13, { art: 'triangle', in: i * 0.075 }); ton(f * 2, f * 2, 0.2, 0.035, { in: i * 0.075 }); });
      if (stufe === 2) { stoss(500, 0.5, 0.7, 0.2, { typ: 'lowpass' }); ton(65, 40, 0.6, 0.4); }
    },
    aus() { this.windAus(); },
    get laeuft() { return !!fahrt; },
  };
}
