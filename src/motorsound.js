// Bindeglied zwischen Motorkern (motorkern.js) und Web Audio: Worklet starten, Regelgrössen übergeben, Umgebungshall.
// Dieselbe Klasse nutzen Spiel, Garage-Vorschau, Soundstudio und die Hörproben – es gibt keine zweite, schönere Fassung.
import { MotorKern, AUSGAENGE } from './motorkern.js?v=20261224122606';
import { Antrieb } from './antrieb.js?v=20261224122606';
import { motorprofil } from './motorprofile.js?v=20261224122606';

const V = (() => { try { return new URL(import.meta.url).search; } catch { return ''; } })();
const KANAELE = AUSGAENGE.map((k) => (k === 'lader' || k === 'knall' ? 1 : 2));
const REGLER = { rpm: 0.02, last: 0.025, tempo: 0.1, nitro: 0.02, sup: 0.02, klappe: 0.08, rau: 0.08, an: 0.03, fahrt: 0.06 };

/** Anteil aller gerechneten Fahrzeuggeräusche an der Gesamtmischung: so bleiben Musik, Münzen, Unfall und Meldungen verständlich (Abgleich: werkzeug/hoerproben.mjs altneu) */
export const MISCHUNG = 0.5;

const geladen = new WeakMap();
/** Worklet einmal je Tonkontext laden; false = nicht verfügbar (dann übernimmt der Ersatzweg mit demselben Kern) */
export function workletBereit(ctx) {
  if (!geladen.has(ctx)) {
    geladen.set(ctx, (async () => {
      if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return false;
      try { await ctx.audioWorklet.addModule(new URL(`./motorworklet.js${V}`, import.meta.url)); return true; } catch { return false; }
    })());
  }
  return geladen.get(ctx);
}

/** kurze Reflexionen an Strasse, Leitplanke und Bäumen (0,2 s) – nimmt dem Klang das Künstlich-Trockene; tunnel = langer Nachhall */
export function raumantwort(ctx, tunnel = false) {
  const sr = ctx.sampleRate, n = Math.round(sr * (tunnel ? 1.15 : 0.2)), b = ctx.createBuffer(2, n, sr); let s = tunnel ? 77 : 4711; const z = () => ((s = Math.imul(s, 1664525) + 1013904223 | 0) * 4.6566e-10);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let lp = 0, e = 0;
    for (const [ms, g] of tunnel ? [[17, 0.5], [29, 0.42], [43, 0.36], [61, 0.3], [83, 0.24]] : [[5.3, 0.5], [11.9, -0.3], [19.7, 0.26], [31.1, 0.2], [47.3, 0.12]]) { const i = Math.round(ms * (c ? 1.09 : 0.96) * 0.001 * sr); if (i + 6 < n) for (let j = 0; j < 6; j++) d[i + j] += g / 6 * 2.2; }
    const tau = (tunnel ? 0.3 : 0.042) * sr;
    for (let i = 0; i < n; i++) { const t = i / tau, k = tunnel ? 0.34 * Math.exp(-t * 0.35) + 0.06 : 0.42; lp += (z() - lp) * k; d[i] += lp * Math.exp(-t) * (tunnel ? 0.2 : 0.16) * Math.min(1, i / (0.004 * sr)); e += d[i] * d[i]; }
    const g = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= g * Math.min(1, (n - i) / (0.02 * sr));
  }
  return b;
}

export class Motorsound {
  /**
   * ziele: { motor, lader, fahrt, knall, boost, verkehr } – je ein AudioNode (Regler im Spiel)
   */
  constructor(ctx, ziele, key, { saat = (Math.random() * 1e9) | 0 } = {}) {
    this.ctx = ctx; this.key = key; this.profil = motorprofil(key); this.antrieb = new Antrieb(this.profil, saat % 2147483646 + 1);
    this.stand = { rpm: this.profil.leer, last: 0, tempo: 0, nitro: 0, sup: 0, klappe: 0, rau: 0, an: 0, fahrt: 0 }; this.warte = []; this.tot = false; this.gang = 1;
    this.eingang = AUSGAENGE.map((k) => { const g = ctx.createGain(); g.gain.value = MISCHUNG; g.connect(ziele[k]); return g; });
    this.fertig = workletBereit(ctx).then((ok) => {
      if (this.tot) return this;
      if (ok) try { this.alsWorklet(saat); } catch { this.alsErsatz(saat); } else this.alsErsatz(saat);
      for (const m of this.warte.splice(0)) this.sende(m);
      return this;
    });
  }

  alsWorklet(saat) {
    const n = this.node = new AudioWorkletNode(this.ctx, 'motor', { numberOfInputs: 0, numberOfOutputs: AUSGAENGE.length, outputChannelCount: KANAELE, processorOptions: { profil: this.profil, saat }, parameterData: this.stand });
    AUSGAENGE.forEach((_, i) => n.connect(this.eingang[i], i)); this.art = 'worklet';
  }

  /** ohne AudioWorklet (sehr alte Geräte, unsichere Verbindung): derselbe Kern in einem ScriptProcessor */
  alsErsatz(saat) {
    const c = this.ctx, summe = KANAELE.reduce((a, b) => a + b, 0), len = 2048, n = this.node = c.createScriptProcessor(len, 0, summe), kern = this.kern = new MotorKern(c.sampleRate, this.profil, saat);
    const teil = c.createChannelSplitter(summe); n.connect(teil); let k = 0;
    AUSGAENGE.forEach((_, i) => { if (KANAELE[i] === 1) teil.connect(this.eingang[i], k++); else { const m = c.createChannelMerger(2); teil.connect(m, k++, 0); teil.connect(m, k++, 1); m.connect(this.eingang[i]); } });
    const bl = {}, z = { ...this.stand }; AUSGAENGE.forEach((a, i) => { bl[a] = Array.from({ length: KANAELE[i] }, () => new Float32Array(128)); });
    n.onaudioprocess = (e) => {
      for (let i = 0; i < len; i += 128) {
        for (const r in z) z[r] += (this.stand[r] - z[r]) * (1 - Math.exp(-128 / c.sampleRate / REGLER[r]));
        if (this.neu) { if (kern.an < 0.004) { kern.setzeProfil(this.neu.profil); this.neu = null; if (this.neuStart) { this.neuStart = false; kern.starte(); } } else z.an = 0; }
        kern.rechne(bl, 128, z); let j = 0; for (const a of AUSGAENGE) for (const x of bl[a]) e.outputBuffer.getChannelData(j++).set(x, i);
      }
    };
    this.art = 'ersatz';
  }

  sende(m) {
    if (this.tot) return;
    if (!this.node) { this.warte.push(m); return; }
    if (this.art === 'worklet') { this.node.port.postMessage(m); return; }
    const k = this.kern;
    if (m.t === 'profil') { this.neu = m; this.neuStart = m.start; } else if (m.t === 'start') { if (this.neu) this.neuStart = true; else k.starte(); }
    else if (m.t === 'schalten') k.schalte(m.art, m.hoch, m.last); else if (m.t === 'knall') k.knalle(m.staerke, m.in || 0); else if (m.t === 'folge') k.knallfolge(m.staerke);
    else if (m.t === 'vorbei') k.vorbei(m); else if (m.t === 'solo') Object.assign(k.solo, m.solo); else if (m.t === 'leeren') { k.warte.length = 0; k.stimmen.length = 0; }
  }

  /** Regelgrössen setzen; zeit = für vorgeplante Hörproben, tc überschreibt die Glättung */
  setze(z, tc) {
    const t = this.ctx.currentTime;
    for (const r in z) {
      if (!(r in REGLER) || !Number.isFinite(z[r])) continue;
      if (this.stand[r] === z[r]) continue;
      this.stand[r] = z[r];
      if (this.art === 'worklet') this.node.parameters.get(r).setTargetAtTime(z[r], t, tc || REGLER[r]);
    }
  }
  /** Werte gelten sofort nach dem Laden des Worklets auch dann, wenn sie vorher gesetzt wurden (parameterData) */
  wechsle(key, { start = false } = {}) {
    if (key === this.key) { if (start) this.starte(); return; }
    this.key = key; this.profil = motorprofil(key); this.antrieb.setze(this.profil); this.sende({ t: 'profil', profil: this.profil, start });
  }
  starte() { this.sende({ t: 'start' }); }
  knall(staerke = 1, inS = 0) { this.sende({ t: 'knall', staerke, in: inS }); }
  knallfolge(staerke = 1) { this.sende({ t: 'folge', staerke }); }
  vorbei(o) { this.sende({ t: 'vorbei', ...o }); }
  solo(s) { this.sende({ t: 'solo', solo: s }); }
  leeren() { this.sende({ t: 'leeren' }); }

  /** ein Bild lang weiterfahren: Fahrzustand → Drehzahl, Last, Schaltvorgänge → Klang */
  fahre(dt, e, { an = 1, fahrt = 1, klappe = 0, rau = 0, zeitlupe = 1 } = {}) {
    const a = this.antrieb.schritt(dt, e); this.gang = a.gang;
    for (const ev of a.ereignisse) this.sende({ t: 'schalten', art: ev.art, hoch: ev.hoch, last: ev.last });
    this.setze({ rpm: a.rpm * zeitlupe, last: a.last, tempo: e.v, nitro: e.nitro ? 1 : 0, sup: e.sup ? 1 : 0, klappe, rau, an, fahrt });
    return a;
  }

  /** aus: ausblenden und alles freigeben */
  ende(sofort = false) {
    if (this.tot) return; this.setze({ an: 0, fahrt: 0 }, 0.03);
    const zu = () => { this.tot = true; try { if (this.node) { if (this.art === 'worklet') this.node.port.postMessage({ t: 'ende' }); else this.node.onaudioprocess = null; this.node.disconnect(); } } catch { /* schon getrennt */ } for (const g of this.eingang) try { g.disconnect(); } catch { /* schon getrennt */ } };
    if (sofort) zu(); else setTimeout(zu, 350);
  }
}
