// AudioWorklet: lässt den Motorkern (motorkern.js) im Tonfaden des Browsers laufen, unabhängig von der Bildrate.
import { MotorKern, AUSGAENGE } from './motorkern.js?v=20261224122606';

class MotorProzessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    const p = (name, d = 0, max = 1) => ({ name, defaultValue: d, minValue: 0, maxValue: max, automationRate: 'k-rate' });
    return [p('rpm', 800, 20000), p('last'), p('tempo', 0, 200), p('nitro'), p('sup'), p('klappe'), p('rau'), p('an'), p('fahrt')];
  }
  constructor(o) {
    super();
    const { profil, saat } = o.processorOptions;
    this.kern = new MotorKern(sampleRate, profil, saat); this.warte = []; this.neu = null; this.lebt = true; this.z = {};
    this.aus = Object.fromEntries(AUSGAENGE.map((k) => [k, null]));
    this.port.onmessage = (e) => { const m = e.data; if (m.t === 'ende') this.lebt = false; else if (m.bei) { this.warte.push(m); this.warte.sort((a, b) => a.bei - b.bei); } else this.tu(m); };
  }
  tu(m) {
    const k = this.kern;
    if (m.t === 'profil') { this.neu = m.profil; this.start = m.start; }        // erst ausblenden, dann tauschen: kein Knacken beim Autowechsel
    else if (m.t === 'start') { if (this.neu) this.start = true; else k.starte(); }
    else if (m.t === 'schalten') k.schalte(m.art, m.hoch, m.last);
    else if (m.t === 'knall') k.knalle(m.staerke, m.in || 0);
    else if (m.t === 'folge') k.knallfolge(m.staerke);
    else if (m.t === 'vorbei') k.vorbei(m);
    else if (m.t === 'solo') Object.assign(k.solo, m.solo);
    else if (m.t === 'leeren') { this.warte.length = 0; k.warte.length = 0; k.stimmen.length = 0; }
  }
  process(_, outs, P) {
    if (!this.lebt) return false;
    while (this.warte.length && this.warte[0].bei <= currentTime) this.tu(this.warte.shift());
    const z = this.z; for (const n in P) z[n] = P[n][0];
    if (this.neu) {
      if (this.kern.an < 0.004) { this.kern.setzeProfil(this.neu); this.kern.rpm = Math.max(z.rpm, this.neu.leer); this.neu = null; if (this.start) { this.start = false; this.kern.starte(); } }
      else z.an = 0;
    }
    AUSGAENGE.forEach((k, i) => { this.aus[k] = outs[i]; });
    this.kern.rechne(this.aus, outs[0][0].length, z);
    return true;
  }
}
registerProcessor('motor', MotorProzessor);
