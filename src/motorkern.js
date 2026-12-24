// Motorklang als Echtzeit-Simulation. Reine Rechnung ohne Web Audio: derselbe Kern läuft im AudioWorklet (motorworklet.js),
// im Ersatzweg ohne Worklet, im Soundstudio und beim Erzeugen der Hörproben.
//
// Weg des Klangs: Kurbelwinkel → Zündung jedes einzelnen Zylinders (Zündfolge, Zündabstände, Streuung je Takt)
//   → Abgaspuls → Krümmer je Abgasstrang (Laufzeiten) → Rohre mit Reflexion → X-/H-Rohr → Schalldämpfer/Klappe → Endrohre
// Daneben eigene Ebenen: Motorblock, Ansaugung, Mechanik, Lader, Getriebe, Wind, Strasse, Knallen, Boost, Vorbeifahrten.
// Resonanzen liegen fest in Hertz, nur die Zündungen folgen der Drehzahl – deshalb klingt Hochdrehen nicht wie schneller abgespielt.

export const EBENEN = ['auspuff', 'motor', 'ansaugung', 'mechanik', 'lader', 'getriebe', 'wind', 'strasse', 'knall', 'boost', 'verkehr'];
/** Ausgänge des Kerns: je Lautstärkeregler einer */
export const AUSGAENGE = ['motor', 'lader', 'fahrt', 'knall', 'boost', 'verkehr'];

const BLOCK = 128, TAU = Math.PI * 2, begrenze = (x, a, b) => (x < a ? a : x > b ? b : x), misch = (a, b, k) => a + (b - a) * k;
const weich = (x) => { x = begrenze(x, 0, 1); return x * x * (3 - 2 * x); };

class Biquad {
  constructor() { this.b0 = 1; this.b1 = this.b2 = this.a1 = this.a2 = this.z1 = this.z2 = 0; }
  setze(b0, b1, b2, a0, a1, a2) { const n = 1 / a0; this.b0 = b0 * n; this.b1 = b1 * n; this.b2 = b2 * n; this.a1 = a1 * n; this.a2 = a2 * n; return this; }
  tief(sr, f, q = 0.707) { const w = TAU * begrenze(f, 10, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q); return this.setze((1 - c) / 2, 1 - c, (1 - c) / 2, 1 + a, -2 * c, 1 - a); }
  hoch(sr, f, q = 0.707) { const w = TAU * begrenze(f, 5, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q); return this.setze((1 + c) / 2, -1 - c, (1 + c) / 2, 1 + a, -2 * c, 1 - a); }
  band(sr, f, q = 1) { const w = TAU * begrenze(f, 10, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q); return this.setze(a, 0, -a, 1 + a, -2 * c, 1 - a); }
  glocke(sr, f, q, db) { const A = 10 ** (db / 40), w = TAU * begrenze(f, 10, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / (2 * q); return this.setze(1 + a * A, -2 * c, 1 - a * A, 1 + a / A, -2 * c, 1 - a / A); }
  regal(sr, f, db) { const A = 10 ** (db / 40), w = TAU * begrenze(f, 10, sr * 0.45) / sr, c = Math.cos(w), a = Math.sin(w) / 2 * Math.SQRT2, s = 2 * Math.sqrt(A) * a; return this.setze(A * (A + 1 + (A - 1) * c + s), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - s), A + 1 - (A - 1) * c + s, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - s); }
  /** Abstrahlung am offenen Rohrende: Höhen werden zwischen f1 und f2 um 6 dB je Oktave stärker abgestrahlt */
  strahl(sr, f1, f2) { const a = 1 / Math.tan(Math.PI * f1 / sr), b = 1 / Math.tan(Math.PI * f2 / sr); return this.setze(1 + a, 1 - a, 0, 1 + b, 1 - b, 0); }
  /** Block filtern: aus = gefiltertes ein (darf derselbe Puffer sein) */
  block(ein, aus, n) {
    const b0 = this.b0, b1 = this.b1, b2 = this.b2, a1 = this.a1, a2 = this.a2; let z1 = this.z1, z2 = this.z2;
    for (let i = 0; i < n; i++) { const x = ein[i], y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; aus[i] = y; }
    this.z1 = z1 > 1e-15 || z1 < -1e-15 ? z1 : 0; this.z2 = z2 > 1e-15 || z2 < -1e-15 ? z2 : 0;      // winzige Reste löschen: sie bremsen den Prozessor
  }
  /** Block filtern und mit Faktor g dazumischen */
  dazu(ein, aus, n, g) {
    const b0 = this.b0, b1 = this.b1, b2 = this.b2, a1 = this.a1, a2 = this.a2; let z1 = this.z1, z2 = this.z2;
    for (let i = 0; i < n; i++) { const x = ein[i], y = b0 * x + z1; z1 = b1 * x - a1 * y + z2; z2 = b2 * x - a2 * y; aus[i] += y * g; }
    this.z1 = z1 > 1e-15 || z1 < -1e-15 ? z1 : 0; this.z2 = z2 > 1e-15 || z2 < -1e-15 ? z2 : 0;
  }
}

/** Rohrstück: Laufzeit hin und zurück, am Ende Reflexion mit Dämpfung der Höhen (offenes Ende: Vorzeichen dreht) */
class Rohr {
  constructor(sr, ms, r, tp) {
    this.d = Math.max(2, ms * 0.001 * sr); this.n = Math.ceil(this.d) + 4; this.p = new Float64Array(this.n); this.i = 0;
    this.r = -r; this.k = 1 - Math.exp(-TAU * tp / sr); this.lp = 0;
    this.g = 1 - this.d % 1; this.v = Math.floor(this.d);
  }
  block(x, n) {
    const p = this.p, N = this.n, g = this.g, h = 1 - g, r = this.r, k = this.k; let i = this.i, a = i - this.v, lp = this.lp; if (a < 0) a += N; let b = a - 1; if (b < 0) b += N;
    for (let j = 0; j < n; j++) {
      lp += (p[a] * g + p[b] * h - lp) * k; const y = x[j] + r * lp; p[i] = y; x[j] = y;
      b = a; if (++a >= N) a = 0; if (++i >= N) i = 0;
    }
    this.i = i; this.lp = lp > 1e-15 || lp < -1e-15 ? lp : 0;
  }
}

// Pulsformen (Abgas scharf/weich, Ausschieben, Ansaugen) als Tabellen
const TB = 2048, U = 8;
/** weiche Begrenzung, sehr nah an tanh, aber viel schneller */
const saett = (x) => { if (x > 3) return 1; if (x < -3) return -1; const q = x * x; return x * (27 + q) / (27 + 9 * q); };
const tabScharf = new Float32Array(TB + 2), tabWeich = new Float32Array(TB + 2), tabHub = new Float32Array(TB + 2);
for (let i = 0; i <= TB; i++) {
  const u = i / TB * U;
  tabScharf[i] = (1 - Math.exp(-u / 0.10)) ** 2 * Math.exp(-u) * 1.35;
  tabWeich[i] = (1 - Math.exp(-u / 0.55)) ** 2 * Math.exp(-u * 1.05) * 2.6;
  tabHub[i] = Math.sin(Math.PI * i / TB) ** 1.5;
}
tabScharf[TB] = tabWeich[TB] = tabHub[TB] = tabScharf[TB + 1] = tabWeich[TB + 1] = tabHub[TB + 1] = 0;

/** Drehzahlbegrenzer: Takte je Sekunde, Anteil der Aussetzer, Reststärke der Zündungen darin (Profilfeld begrenzer) */
const BEGRENZER = { takt: 12, anteil: 0.45, rest: 0.12 };

export class MotorKern {
  constructor(sr, profil, saat = 1) {
    this.sr = sr;
    this.saat = Int32Array.of(Math.imul(saat, 1640531527) | 1);
    // Zwischenspeicher für einen Block (höchstens 128 Werte je Durchgang)
    const puf = () => new Float64Array(BLOCK); this.W1 = puf(); this.W2 = puf(); this.TH = puf(); this.SA = puf(); this.AL = puf(); this.TI = puf(); this.NA = puf(); this.X = puf(); this.Y = puf(); this.Q = puf(); this.XL = puf(); this.XR = puf(); this.O = puf(); this.GX = [puf(), puf(), puf(), puf()];
    this.solo = Object.fromEntries(EBENEN.map((e) => [e, 1]));
    // geglättete Regelgrössen
    this.rpm = 0; this.last = 0; this.tempo = 0; this.nitro = 0; this.sup = 0; this.klappe = 0; this.rau = 0; this.an = 0; this.zeit = 1;
    this.theta = 0; this.anl = -1; this.ruhe = 0;
    this.stimmen = [];               // Vorbeifahrten
    this.setzeFahrgeraeusch();
    this.setzeProfil(profil);
  }

  zufall() { const s = Math.imul(this.saat[0], 1664525) + 1013904223 | 0; this.saat[0] = s; return s * 4.656612873077393e-10; }
  rauschen(b, n) { let s = this.saat[0]; for (let i = 0; i < n; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; b[i] = s * 4.656612873077393e-10; } this.saat[0] = s; }
  glocke() { return (this.zufall() + this.zufall() + this.zufall()) * 0.58; }       // annähernd normalverteilt

  setzeProfil(p) {
    const sr = this.sr; this.p = p;
    const n = (this.n = p.zuend.length), G = (this.G = Math.max(...p.strang) + 1);
    this.off = Float64Array.from(p.zuend); this.strang = Uint8Array.from(p.strang);
    this.laufzeit = Float64Array.from(p.lauf || p.zuend.map(() => 0));
    this.phi = new Float64Array(n); this.amp = new Float64Array(n).fill(1); this.scharf = new Float64Array(n); this.eigen = new Float64Array(n);
    // feste kleine Unterschiede der Zylinder: bei jedem Start gleich (Saat aus dem Profil), sonst klänge dasselbe Auto jedes Mal anders
    const alt = this.saat[0]; this.saat[0] = Math.imul(p.saat || 7, 7919);
    for (let i = 0; i < 8; i++) this.zufall();
    for (let i = 0; i < n; i++) this.eigen[i] = 1 + this.glocke() * p.streu.zylinder + (p.zylGain ? p.zylGain[i] - 1 : 0);
    this.saat[0] = alt;
        this.kr = []; this.mr = []; this.rh = [];
    for (let g = 0; g < G; g++) {
      const v = 1 + (p.abgas.versatz ?? 0.05) * (g - (G - 1) / 2);
      this.kr.push(new Rohr(sr, p.abgas.kruemmer[0] * v, p.abgas.kruemmer[1], p.abgas.kruemmer[2]));
      this.mr.push(new Rohr(sr, p.abgas.rohr[0] * v, p.abgas.rohr[1], p.abgas.rohr[2]));
      this.rh.push(new Biquad().hoch(sr, 420));
    }
    const paar = (f) => [f(), f()];
    this.dT = paar(() => new Biquad()); this.dT2 = paar(() => new Biquad());
    this.dH = paar(() => new Biquad().hoch(sr, p.abgas.hp ?? 32));
    this.dR = p.abgas.reso.map(([f, q, db]) => paar(() => new Biquad().glocke(sr, f, q, db)));
    this.dR.forEach((r, i) => { const [f, q, db] = p.abgas.reso[i]; r[1].glocke(sr, f * 1.035, q, db); });
    this.dS = paar(() => new Biquad()); this.dA = paar(() => new Biquad().strahl(sr, p.abgas.strahl[0], p.abgas.strahl[1]));
    this.blk = p.block.reso.map(([f, q]) => new Biquad().band(sr, f, q)); this.blkG = p.block.reso.map((r) => r[2]);
    this.an_ = p.ansaugung.reso.map(([f, q]) => new Biquad().band(sr, f, q)); this.anG = p.ansaugung.reso.map((r) => r[2]);
    this.anN = new Biquad().band(sr, p.ansaugung.rauschF || 1500, 0.8); this.anH = new Biquad().hoch(sr, 90);
    this.me = new Biquad().band(sr, p.mechanik.f, p.mechanik.q || 1.1); this.me2 = new Biquad().band(sr, p.mechanik.f * 1.9, 1.4);
    this.dk = new Biquad().band(sr, p.mechanik.nagelF || 1700, 2.2); this.dk2 = new Biquad().band(sr, (p.mechanik.nagelF || 1700) * 1.72, 2.5);
    this.tickE = 0; this.nagelE = 0; this.meP = 0;
    this.praes = paar(() => new Biquad().band(sr, 3300, 0.7)); this.praesE = 0;
    this.lp1 = 0; this.lp2 = 0;
    const l = p.lader;
    this.spool = 0; this.ladedruck = 0; this.pfP = [0, 0, 0, 0]; this.luft = new Biquad().band(sr, 2400, 0.7); this.pfN = new Biquad(); this.pfeif = 0; this.wob = 0;
    this.abE = 0; this.abT = 9; this.abF = new Biquad().band(sr, 1900, 0.8); this.abStaerke = 0;
    this.kP = [0, 0, 0]; this.gP = 0; this.gP2 = 0; this.eP = 0;
    this.ladArt = l ? l.art : null;
    this.schaltE = 0; this.schaltT = 9; this.sF = new Biquad().band(sr, 900, 1.3); this.sF2 = new Biquad().tief(sr, 180, 1.2);
    this.knallE = [0, 0, 0]; this.knT = [9, 9, 9]; this.knS = [0, 0, 0]; this.knF = [new Rohr(sr, p.abgas.kruemmer[0] * 1.15, 0.45, 2600), new Rohr(sr, p.abgas.rohr[0] * 1.08, 0.5, 1100)];
    this.knT1 = new Biquad().tief(sr, p.knall.f, 0.9); this.knB = new Biquad().glocke(sr, p.knall.koerper, 1.1, 7); this.knH = new Biquad().hoch(sr, 45);
    this.warte = [];                  // geplante Knalle { t, s }
    this.schubT = 9; this.lastAlt = 0; this.blub = 0; this.leerP = 0; this.leerD = 0; this.kombi = 1; this.rpmG = this.rpm;
    this.anP = 0; this.anF = new Biquad().band(sr, 1300, 1.2); this.anF2 = new Biquad().band(sr, 420, 1.4);
    this.hF = [];
  }

  setzeFahrgeraeusch() {
    const sr = this.sr, paar = (f) => [f(), f()];
    this.wP = [new Float64Array(3), new Float64Array(3)]; this.wT = paar(() => new Biquad()); this.wB = paar(() => new Biquad()); this.boe = 0; this.boeZ = 0;
    this.stT = paar(() => new Biquad()); this.stB = new Biquad(); this.stK = new Biquad().hoch(sr, 55);
    this.bI = { t: 9, s: 0 }; this.bP = 0; this.bN = new Biquad(); this.bN2 = new Biquad(); this.bL = new Biquad().hoch(sr, 40); this.nitAlt = 0; this.supAlt = 0; this.bPh = 0; this.bAus = 9;
  }

  /** Motor anlassen: Anlasser dreht, Motor springt an, kurzer Drehzahlstoss, Leerlauf */
  starte() { this.anl = 0; this.an = Math.max(this.an, 0.001); }
  /** Schaltvorgang: art hand|wandler|dkg|automatisiert|lst, hoch = true beim Hochschalten */
  schalte(art, hoch, last = 1) {
    const s = this.p.schalt || {};
    this.schaltT = 0; this.schaltA = art;
    this.schaltE = (s.pegel ?? { hand: 0.5, wandler: 0.12, dkg: 0.3, automatisiert: 0.8, lst: 0.25 }[art] ?? 0.3) * (0.55 + 0.45 * last) * (0.88 + 0.12 * this.zufall());
    this.sF.band(this.sr, (s.f || 900) * (1 + 0.08 * this.zufall()) * (hoch ? 1 : 0.85), 1.3);
    // Zündunterbrechung unter Last: kurzer, zum Motor passender Schaltknall aus dem Auspuff
    if (hoch && last > 0.75 && s.knall) this.knalle(s.knall * (0.8 + 0.2 * Math.abs(this.zufall())), 0.035);
  }
  /** Knall im Auspuff: läuft durch dieselben Rohre wie der Motor und klingt deshalb je Auto anders */
  knalle(staerke = 1, inS = 0) { if (this.warte.length < 12) this.warte.push({ t: inS, s: staerke }); }
  /** Lastwechsel: Folge aus 2–4 ungleichmässigen Knallen */
  knallfolge(staerke = 1) { const n = 2 + ((this.zufall() + 1) * 1.4 | 0); let t = 0.02; for (let i = 0; i < n; i++) { this.knalle(staerke * (1 - i * 0.2) * (0.75 + 0.25 * this.zufall()), t); t += 0.07 + 0.11 * Math.abs(this.zufall()); } }
  /** Fahrzeug fährt vorbei: nah 0…1, seite −1…1, rel = Relativtempo in m/s, lkw */
  vorbei({ nah = 0.5, seite = 1, rel = 25, lkw = false, gain = 1 } = {}) {
    if (this.stimmen.length >= 4) this.stimmen.shift();
    const d = misch(4.5, 1.3, nah), v = Math.max(8, Math.abs(rel));
    this.stimmen.push({ t: -Math.min(0.5, 9 / v), d, v, seite, lkw, g: gain * (lkw ? 1.25 : 1) * misch(0.3, 1, nah * nah), f: (lkw ? 520 : 900) * (0.9 + 0.12 * this.zufall()), a: new Biquad(), b: new Biquad(), c: 0, ph: 0 });
  }

  /** z: Zielwerte am Blockende; aus: { motor:[L,R], lader:[M], fahrt:[L,R], knall:[M], boost:[L,R], verkehr:[L,R] } */
  rechne(aus, len, z) {
    const sr = this.sr, dt = len / sr, p = this.p, S = this.solo;
    const M = aus.motor, F = aus.fahrt, B = aus.boost, V = aus.verkehr, La = aus.lader[0], Kn = aus.knall[0];
    for (const k of AUSGAENGE) for (const c of aus[k]) c.fill(0, 0, len);
    // --- Zustand glätten (Zielwerte kommen 60-mal je Sekunde, der Klang darf davon nichts merken)
    const zu = (a, b, tc) => a + (b - a) * (1 - Math.exp(-dt / tc));
    const an0 = this.an; this.an = zu(this.an, z.an, z.an > this.an ? 0.05 : 0.09);
    this.tempo = zu(this.tempo, z.tempo, 0.15); this.nitro = zu(this.nitro, z.nitro, z.nitro > this.nitro ? 0.05 : 0.22); this.sup = zu(this.sup, z.sup, z.sup > this.sup ? 0.05 : 0.3);
    this.klappe = zu(this.klappe, z.klappe, 0.1); this.rau = zu(this.rau, z.rau, 0.1);
    const last0 = this.last; this.last = zu(this.last, z.last, 0.035);
    if (z.fahrt > 0.001 || this.fahrtG > 0.001) this.fahrgeraeusche(F, B, len, dt, z); else this.fahrtG = 0;
    if (this.stimmen.length) this.verkehr(V, len);
    if (this.an < 0.0006 && z.an <= 0 && this.anl < 0) { this.an = 0; this.ruhe += dt; if (!this.warte.length) return; } else this.ruhe = 0;

    // --- Anlassen
    const leer = p.leer, limit = p.limit;
    let zielRpm = z.rpm, zuendet = 1, anlasser = 0;
    if (this.anl >= 0) {
      const t = (this.anl += dt), a = p.start || { dauer: 0.62, stoss: 1.75 }, u = t - a.dauer;
      if (u < 0) { zielRpm = 230 + 25 * Math.sin(t * 34); zuendet = 0; anlasser = Math.min(1, t / 0.04) * Math.min(1, -u / 0.05); this.rpm = zielRpm; }
      else if (u < 1.5) { const k = u < 0.16 ? weich(u / 0.16) : Math.exp(-(u - 0.16) / 0.36); zielRpm = Math.max(z.rpm, misch(leer * (u < 0.16 ? 0.45 : 1), leer * a.stoss, k)); this.last = Math.max(this.last, 0.45 * k); }
      else this.anl = -1;
    }
    // --- Leerlauf schwankt leicht und unregelmässig
    this.leerP += dt; if (this.leerP > 0.11) { this.leerP = 0; this.leerD = this.leerD * 0.72 + this.glocke() * 0.3; }
    const nahLeer = begrenze(1.6 - zielRpm / leer, 0, 1);
    this.leerS = zu(this.leerS || 0, this.leerD, 0.12);
    zielRpm *= 1 + this.leerS * (0.012 + (p.streu.leerlauf || 0.02) * nahLeer);
    const rpm0 = this.rpm; this.rpm = zu(this.rpm || zielRpm, zielRpm, 0.016);
    // Drehzahlbegrenzer: Zündung setzt kurz aus, unregelmässig, nie als Dauerton
    let aussetzen = 0;
    if (this.rpm > limit) { this.rpm = limit; const bg = p.begrenzer || BEGRENZER; this.begP = (this.begP || 0) + dt * (bg.takt + 2 * this.leerS); aussetzen = this.begP % 1 < bg.anteil ? 1 - bg.rest : 0; }
    const rN = begrenze(this.rpm / limit, 0, 1), last = this.last, L = begrenze(last, 0, 1);
    // --- Schubbetrieb: nach dem Gaswegnehmen kurz Nachblubbern, dann Ruhe
    const schub = weich((0.14 - last) / 0.12) * weich((this.rpm / leer - 1.35) / 0.8);
    if (this.lastAlt > 0.45 && last < 0.2 && this.schubT > 0.5) { this.schubT = 0; if (this.ladedruck > 0.42 && p.lader && p.lader.ab) { this.abE = this.ladedruck; this.abT = 0; } }
    if (last > 0.5 || last < 0.2) this.lastAlt = last;
    this.schubT += dt;
    const blubber = schub * p.streu.blubber * Math.exp(-this.schubT / 1.1) * (1 + 0.8 * this.rau);

    // --- Vorberechnung für den Block
    const n = this.n, G = this.G, phi = this.phi, dps = this.rpm * 6, dTheta0 = rpm0 * 6 / sr, dTheta1 = dps / sr;
    const breite = p.puls.breite + p.puls.ms * 0.001 * dps, iu = TB / U / breite, hubW = 1 / 215 * TB;
    const lastA = (0.22 + 0.78 * L ** 0.85) * (1 + 0.12 * z.nitro + 0.18 * z.sup) * zuendet, scharfK = begrenze(p.puls.scharf * (0.25 + 0.75 * L) + 0.25 * this.rau, 0, 1), hubK = p.puls.hub * (0.35 + 0.65 * L);
    const cv = p.streu.takt * (1 + 1.6 * nahLeer) + 0.5 * schub, rauschA = p.abgas.rausch * (0.35 + 0.65 * L) * (0.4 + 0.6 * rN) * (1 + 0.6 * this.rau);
    const treib = Math.min(1.9, p.abgas.treib * (0.5 + 0.5 * L + 0.2 * z.nitro + 0.3 * this.rau)), itreib = 1 / Math.tanh(treib * 0.9 + 0.05) * 0.9;
    const offen = begrenze(Math.max(weich((L - 0.35) / 0.5) * weich((rN - 0.25) / 0.35), this.klappe), 0, 1);
    // Schalldämpfer: öffnet mit Last, Drehzahl und Klappe; im Schub und bei ruhiger Fahrt schliesst er
    const tp = misch(p.abgas.tpZu, p.abgas.tpAuf, offen) * (1 + 0.35 * this.rau);
    for (let c = 0; c < 2; c++) { this.dT[c].tief(sr, tp, 0.62); this.dT2[c].tief(sr, tp * 2.1, 0.6); this.dS[c].regal(sr, 2600, misch(p.abgas.hoehen[0], p.abgas.hoehen[1], offen) + 2 * this.rau); }
    const kreuz = p.abgas.kreuz, breit = p.abgas.breite ?? 0.3;
    const g1 = 0.5 + breit * 0.5, g2 = 0.5 - breit * 0.5;
    // Lautstärke: ruhig bei gleichmässiger Fahrt, kräftig unter Last
    const pg = p.pegel; let dyn = (1 + 0.4 * weich((L - 0.55) / 0.45)) * misch(pg.schub, misch(pg.ruhig, 1, L ** 0.8), weich(L / 0.22)) * misch(pg.unten, 1, weich((rN - 0.08) / 0.75)) * Math.exp(misch(Math.log(pg.leer ?? 1) * begrenze((0.9 - L) / 0.86, 0, 1), Math.log(pg.reise ?? 1) * begrenze((1 - L) / 0.73, 0, 1) ** 1.25, weich((this.rpm / leer - 1) / 2.6)));
    // Ausgleichskurve je Auto: einzelne Rohrresonanzen machten sonst manche Drehzahlen bis 9 dB lauter oder leiser (Klangfarbe bleibt)
    if (pg.voll) { const x = begrenze((rN - 0.25) * 20, 0, pg.voll.length - 1.001), i = x | 0, r = x - i; dyn *= Math.exp(0.11513 * misch(pg.ruhe[i] + (pg.ruhe[i + 1] - pg.ruhe[i]) * r, pg.voll[i] + (pg.voll[i + 1] - pg.voll[i]) * r, begrenze((L - 0.3) / 0.7, 0, 1))); }
    // zwischen Leerlauf und 25 % der Höchstdrehzahl: gleichmässig, ohne Lautstärkebuckel beim sanften Anfahren
    if (pg.tief && rN < 0.25) { const x = begrenze((this.rpm - leer) / (0.25 * limit - leer), 0, 0.999) * (pg.tief.length - 1), i = x | 0; dyn *= Math.exp(0.11513 * (1 - L) * (pg.tief[i] + (pg.tief[i + 1] - pg.tief[i]) * (x - i))); }
    const gA = pg.gesamt * dyn * S.auspuff * pg.auspuff, gB = pg.gesamt * dyn * S.motor * pg.motor;
    const gI = pg.gesamt * S.ansaugung * p.ansaugung.pegel * (0.05 + 0.95 * L ** 1.4) * misch(0.25, 1, weich(rN * 1.15)) * zuendet, gIn = p.ansaugung.rausch * (0.2 + 0.8 * L);
    const gM = pg.gesamt * S.mechanik * p.mechanik.pegel * (0.35 + 0.65 * rN) * (0.75 + 0.25 * L), nagel = (p.mechanik.nagel || 0) * misch(1, 0.55, rN) * zuendet, tickK = Math.exp(-1 / (sr * 0.0022)), nagelK = Math.exp(-1 / (sr * 0.0016));
    const knK = [Math.exp(-1 / (sr * p.knall.ms * 0.001)), 0]; knK[1] = Math.exp(-1 / (sr * p.knall.ms * 0.00035));
    // --- Lader
    const l = p.lader; let gT = 0, gTn = 0, gK = 0, pf = 0, lStufe = 1;
    if (l && l.art === 'turbo') {
      const ziel = weich((rN - l.ab0) / (l.voll - l.ab0)) * (0.12 + 0.88 * L); this.spool = zu(this.spool, ziel, ziel > this.spool ? l.traege : l.traege * 0.8);
      this.ladedruck = zu(this.ladedruck, this.spool * weich(L * 1.4), 0.09);
      pf = misch(l.f[0], l.f[1], this.spool ** 0.8 * (0.62 + 0.38 * rN));       // Ton folgt der Drehzahl, sonst bliebe er bei Vollgas als fester hoher Ton stehen
      const ls = l.schub ?? 0.25, q = this.spool * (ls + (1 - ls) * L); lStufe = l.stufe ? weich((rN - l.stufe) / 0.12) : 1;
      gT = pg.gesamt * S.lader * l.pfeifen * q * q; gTn = pg.gesamt * S.lader * l.luft * q ** 1.5 * (0.55 + 0.45 * lStufe); this.pfN.band(sr, pf, 14); this.luft.band(sr, misch(900, 2300, this.spool), 0.7);
    } else if (l && l.art === 'kompressor') { this.spool = zu(this.spool, weich(L * 1.1) * 0.85 + 0.15, 0.08); gK = pg.gesamt * S.lader * l.pfeifen * (0.12 + 0.88 * this.spool) * misch(0.25, 1, weich(rN * 1.3)); }
    const abK = Math.exp(-1 / (sr * (l && l.ab ? l.ab.dauer : 0.2) * 0.45));
    const gE = p.elektro ? pg.gesamt * S.getriebe * p.elektro.pegel * weich(this.tempo / 12) * (0.35 + 0.65 * L) * misch(1, 0.5, weich(this.tempo / 90)) : 0, fE = p.elektro ? 260 + this.tempo * p.elektro.hz : 0;
    const gG = p.getriebeTon ? pg.gesamt * S.getriebe * p.getriebeTon.pegel * (0.3 + 0.7 * L) * weich(rN * 1.4) : 0, fG = p.getriebeTon ? this.rpm / 60 * p.getriebeTon.ordnung : 0;
    const gS = pg.gesamt * S.getriebe * 1.6, schK = Math.exp(-1 / (sr * 0.028)), gKn = pg.gesamt * S.knall * p.knall.pegel;
    // geplante Knalle einsortieren
    for (let i = this.warte.length - 1; i >= 0; i--) { const w = this.warte[i]; w.t -= dt; if (w.t <= 0) { this.warte.splice(i, 1); let j = 0; for (let k = 1; k < 3; k++) if (this.knallE[k] < this.knallE[j]) j = k; this.knallE[j] = 1; this.knS[j] = w.s; this.knT1.tief(sr, p.knall.f * (0.8 + 0.25 * this.zufall()), 0.9); } }
    const knallt = this.knallE[0] + this.knallE[1] + this.knallE[2] > 1e-4 || this.knNach > 0; if (this.knallE[0] + this.knallE[1] + this.knallE[2] > 1e-4) this.knNach = 0.35; else this.knNach = Math.max(0, (this.knNach || 0) - dt);
    const ML = M[0], MR = M[1] || M[0], an1 = this.an, lz = this.laufzeit, W1 = this.W1, W2 = this.W2, TH = this.TH, SA = this.SA, AL = this.AL, TI = this.TI, NA = this.NA, X = this.X, Y = this.Y, Q = this.Q, XL = this.XL, XR = this.XR, O = this.O, GX = this.GX;
    this.rauschen(W1, len); this.rauschen(W2, len);
    let th = this.theta; for (let i = 0; i < len; i++) { th += dTheta0 + (dTheta1 - dTheta0) * i / len; if (th >= 720) th -= 720; TH[i] = th; } this.theta = th;
    SA.fill(0); AL.fill(0); TI.fill(0); NA.fill(0); for (let g = 0; g < G; g++) GX[g].fill(0);
    // --- jeder Zylinder für sich: Auslasspuls, Ausschieben, Ansaugen
    const ansO = 720 - (360 - (p.ansaugung.versatz ?? 20)), saugW = hubW * 1.05;
    for (let c = 0; c < n; c++) {
      const versatz = (((720 - this.off[c] - lz[c] * 0.001 * dps) % 720) + 720) % 720, gx = GX[this.strang[c]]; let alt = phi[c], amp = this.amp[c], sch = this.scharf[c];
      for (let i = 0; i < len; i++) {
        let f = TH[i] + versatz; if (f >= 720) f -= 720;
        if (f < alt - 300) {            // neuer Takt dieses Zylinders: eigene Stärke, eigene Schärfe
          let a = this.eigen[c] * (1 + this.glocke() * cv);
          if (aussetzen) a *= 1 - aussetzen;
          if (blubber > 0.01 && this.zufall() * 0.5 + 0.5 < blubber * 0.33) { a = (2.2 + 2.4 * Math.abs(this.zufall())) * p.streu.blubStaerke * 0.55; sch = 1; } else sch = begrenze(scharfK + this.zufall() * 0.12, 0, 1);
          amp = a > 0.02 ? a : 0.02; TI[i] += 0.5 + 0.25 * this.zufall(); if (nagel) NA[i] += (0.6 + 0.4 * this.zufall()) * amp;
        }
        alt = f; let v = 0; const u = f * iu;
        if (u < TB) { const j = u | 0, r = u - j, a = tabScharf[j], b = tabWeich[j]; v = (a + (tabScharf[j + 1] - a) * r) * sch + (b + (tabWeich[j + 1] - b) * r) * (1 - sch); }
        const h = f * hubW; if (h < TB) v += tabHub[h | 0] * hubK;
        v *= amp; gx[i] += v; AL[i] += v;
        let q = f + ansO; if (q >= 720) q -= 720; q *= saugW; if (q < TB) SA[i] += tabHub[q | 0];
      }
      phi[c] = alt; this.amp[c] = amp; this.scharf[c] = sch;
    }
    // --- Abgas: je Strang Strömungsrauschen, Druckwelle steilt sich auf, Krümmer und Rohr
    XL.fill(0); XR.fill(0);
    for (let g = 0; g < G; g++) {
      const gx = GX[g]; this.rh[g].block(g & 1 ? W2 : W1, Q, len);
      for (let i = 0; i < len; i++) { const roh = gx[i] * lastA; gx[i] = saett((roh + Q[i] * rauschA * roh) * treib) * itreib; }
      this.kr[g].block(gx, len); this.mr[g].block(gx, len);
      const ziel = g & 1 ? XR : XL; for (let i = 0; i < len; i++) ziel[i] += gx[i];
    }
    if (G === 1) XR.set(XL); else { const k1 = 1 - kreuz * 0.5, k2 = kreuz * 0.5; for (let i = 0; i < len; i++) { const x = XL[i], y = XR[i]; XL[i] = x * k1 + y * k2; XR[i] = y * k1 + x * k2; } }
    for (let c = 0; c < 2; c++) { const x = c ? XR : XL; this.dH[c].block(x, x, len); this.dA[c].block(x, x, len); this.dT[c].block(x, x, len); this.dT2[c].block(x, x, len); for (let r = 0; r < this.dR.length; r++) this.dR[r][c].block(x, x, len); this.dS[c].block(x, x, len); }
    // --- Motorblock (Verbrennungsdruck über das Gehäuse) und Ansaugung (Druckschwingung im Saugrohr plus Luftrauschen im Takt)
    X.fill(0); for (let r = 0; r < this.blk.length; r++) this.blk[r].dazu(AL, X, len, this.blkG[r] * lastA * gB);
    if (gI > 1e-6) { Y.fill(0); for (let r = 0; r < this.an_.length; r++) this.an_[r].dazu(SA, Y, len, this.anG[r]); this.anN.block(W2, Q, len); for (let i = 0; i < len; i++) Y[i] += Q[i] * SA[i] * gIn; this.anH.dazu(Y, X, len, gI); }
    // --- Mechanik: Ventiltrieb und Einspritzung als feines, unregelmässiges Ticken im Rauschen, kein Ton
    if (gM > 1e-6) {
      let te = this.tickE; for (let i = 0; i < len; i++) { te = te * tickK + TI[i]; Q[i] = W1[i] * (0.18 + te); Y[i] = W2[i] * (0.08 + te); } this.tickE = te;
      this.me.dazu(Q, X, len, gM); this.me2.dazu(Y, X, len, gM * 0.45);
      if (nagel) { let ne = this.nagelE; for (let i = 0; i < len; i++) { ne = ne * nagelK + NA[i]; Q[i] = W1[i] * ne; } this.nagelE = ne; this.dk.dazu(Q, X, len, gM * nagel * 5); this.dk2.dazu(Q, X, len, gM * nagel * 3.2); }
    }
    if (anlasser) {
      const kA = anlasser * 0.32 * pg.gesamt * S.mechanik; for (let i = 0; i < len; i++) { const drk = 0.55 + 0.45 * Math.sin(TH[i] * n * Math.PI / 720); this.anP = (this.anP + 230 * 9.2 / 60 / sr) % 1; Q[i] = W1[i] * 0.5 * drk; Y[i] = ((this.anP * 6 % 1) * 2 - 1) * 0.55 * drk; }
      this.anF.dazu(Q, X, len, kA); this.anF2.dazu(Y, X, len, kA);
    }
    for (let i = 0; i < len; i++) { const a = XL[i], b = XR[i], m = X[i]; XL[i] = (a * g1 + b * g2) * gA + m; XR[i] = (b * g1 + a * g2) * gA + m; }
    // --- Präsenzbereich 2–5 kHz zügeln: auf Handylautsprechern sonst schnell scharf
    this.praes[0].block(XL, X, len); this.praes[1].block(XR, Y, len); let pe = this.praesE;
    for (let i = 0; i < len; i++) {
      const e = Math.abs(X[i]) + Math.abs(Y[i]); pe += (e - pe) * (e > pe ? 0.004 : 0.0004);
      let zg = 0; if (pe > 0.05) { zg = (pe - 0.05) / pe; if (zg > 0.7) zg = 0.7; }
      const hu = an0 + (an1 - an0) * i / len; ML[i] = (XL[i] - X[i] * zg) * hu; MR[i] = (XR[i] - Y[i] * zg) * hu;
    }
    this.praesE = pe;
    // --- Lader, Umluft, Getriebe, Elektroantrieb
    O.fill(0); let laut = false;
    if (gT > 1e-5 || gTn > 1e-5) {
      laut = true; const nl = l.zahl; let wob = this.wob;
      for (let j = 0; j < nl; j++) { let q = this.pfP[j], w0 = wob; const f = 1 + 0.021 * j, gs = 0.25 * gT / nl * (j >= nl / 2 ? lStufe : 1); for (let i = 0; i < len; i++) { w0 += (W1[i] * 0.012 - w0) * 0.0008; q += pf * (f + w0) / sr; if (q >= 1) q -= 1; O[i] += Math.sin(TAU * q) * gs; } this.pfP[j] = q; if (j === nl - 1) wob = w0; }
      this.wob = wob; this.pfN.dazu(W1, O, len, 1.6 * gT); this.luft.dazu(W2, O, len, gTn);
    }
    if (this.abE > 0.004) {
      laut = true; const A = l.ab; let ab = this.abE, t = this.abT; this.abF.band(sr, misch(A.f * 0.55, A.f, Math.exp(-t * 5)), 0.8);
      for (let i = 0; i < len; i++) { t += 1 / sr; ab *= abK; let e = ab * Math.min(1, t / 0.012); if (A.flattern) e *= 0.35 + 0.65 * Math.max(0, Math.sin(TAU * (A.flattern * t - A.flattern * 0.7 * t * t))) ** 0.7; Q[i] = W1[i] * e; }
      this.abE = ab; this.abT = t; this.abF.dazu(Q, O, len, A.pegel * pg.gesamt * S.lader);
    }
    if (gK > 1e-5) { laut = true; const fa = rpm0 / 60 * l.ordnung / sr, fb = this.rpm / 60 * l.ordnung / sr; for (let j = 0; j < 3; j++) { let q = this.kP[j]; const m = j === 2 ? 0.5 : j + 1, t = l.teile[j] * gK; for (let i = 0; i < len; i++) { q += (fa + (fb - fa) * i / len) * m; if (q >= 1) q -= 1; O[i] += Math.sin(TAU * q) * t; } this.kP[j] = q; } }
    if (gE > 1e-5) { laut = true; let q = this.eP; for (let i = 0; i < len; i++) { q += fE / sr; if (q >= 1) q -= 1; O[i] += (Math.sin(TAU * q) * 0.6 + Math.sin(TAU * q * 2) * 0.18) * gE; } this.eP = q; }
    if (gG > 1e-5) { laut = true; let q = this.gP; for (let i = 0; i < len; i++) { q += fG / sr; if (q >= 1) q -= 1; O[i] += (Math.sin(TAU * q) + 0.4 * Math.sin(TAU * 2 * q)) * (0.7 + 0.3 * W2[i]) * gG; } this.gP = q; }
    if (this.schaltE > 0.002) { laut = true; let e = this.schaltE; for (let i = 0; i < len; i++) { e *= schK; Q[i] = W2[i] * e; } this.schaltE = e; this.sF.dazu(Q, O, len, 1.6 * gS); this.sF2.dazu(Q, O, len, 2.4 * gS); }
    if (laut) for (let i = 0; i < len; i++) La[i] = O[i] * (an0 + (an1 - an0) * i / len);
    // --- Knallen im Auspuff
    if (knallt) {
      for (let i = 0; i < len; i++) { let x = 0; for (let j = 0; j < 3; j++) { const e = this.knallE[j]; if (e > 1e-4) { this.knallE[j] = e * knK[0]; x += (e * e * (0.6 + 0.9 * W1[i]) * 1.1 + (e > 0.9 ? 1.5 : 0)) * this.knS[j]; } } Q[i] = saett(x * 1.5); }
      this.knF[0].block(Q, len); this.knF[1].block(Q, len); this.knT1.block(Q, Q, len); this.knB.block(Q, Q, len); this.knH.block(Q, Q, len); for (let i = 0; i < len; i++) Kn[i] = Q[i] * gKn;
    }
    if (!(Math.abs(ML[len - 1]) < 50)) this.setzeProfil(p);      // Schutz: ein instabiler Filter darf nie als Dauerton stehen bleiben
  }

  /** Wind und Reifen (beide nur Rauschen, nie ein Ton) sowie Nitro und Superboost */
  fahrgeraeusche(F, B, len, dt, z) {
    const sr = this.sr, S = this.solo, p = this.p, fg = p.fahrt || {}, v = this.tempo, vk = begrenze(v / 83, 0, 1.2);      // 83 m/s = 300 km/h
    const g0 = this.fahrtG || 0; this.fahrtG = g0 + (z.fahrt - g0) * (1 - Math.exp(-dt / 0.08)); const g1 = this.fahrtG;
    this.boeZ -= dt; if (this.boeZ <= 0) { this.boeZ = 0.4 + 0.9 * Math.abs(this.zufall()); this.boeA = this.zufall(); }
    this.boe += ((this.boeA || 0) - this.boe) * (1 - Math.exp(-dt / 0.5));
    const wind = (fg.wind ?? 1) * S.wind * 0.165 * vk ** 1.5 * (1 + 0.16 * this.boe) * (1 + 0.25 * this.nitro + 0.5 * this.sup), fw = 260 + 620 * vk + 90 * this.boe + 500 * this.sup;
    for (let c = 0; c < 2; c++) { this.wT[c].tief(sr, fw * (c ? 1.07 : 0.95), 0.6); this.wB[c].band(sr, fw * 1.9, 0.6); this.stT[c].tief(sr, (fg.reifenF || 420) * (0.8 + 0.35 * vk), 0.7); }
    const str = (fg.strasse ?? 1) * S.strasse * 0.15 * weich(v / 45) * (0.55 + 0.45 * vk); this.stB.band(sr, 760 + 260 * vk, 1.1);
    // Boost: Impuls beim Zünden, Luftstrom solange er läuft, weiches Ausklingen
    if (z.nitro > 0.5 && this.nitAlt <= 0.5) { this.bI = { t: 0, s: 1, sup: false }; } if (z.sup > 0.5 && this.supAlt <= 0.5) { this.bI = { t: 0, s: 1, sup: true }; }
    this.nitAlt = z.nitro; this.supAlt = z.sup;
    const I = this.bI, su = this.sup, ni = Math.max(this.nitro, su), boost = ni > 0.002 || I.t < 1.6, gB = 0.5 * S.boost * g1;
    if (boost) { this.bN.band(sr, misch(620, 430, su) * (1 + 0.35 * ni), 0.65); this.bN2.tief(sr, misch(300, 190, su), 0.8); }
    const bd = I.sup ? 0.42 : 0.2, f0 = I.sup ? 78 : 112, f1 = I.sup ? 31 : 48, FL = F[0], FR = F[1] || F[0], BL = B[0], BR = B[1] || B[0];
    const Q = this.Q, X = this.X, W = this.W1, Y = this.Y; Y.fill(0); this.rauschen(W, len); this.stB.dazu(W, Y, len, 0.1 * str);
    for (let c = 0; c < 2; c++) {
      this.rauschen(W, len); const q = this.wP[c], ziel = c ? FR : FL; let a = q[0], b = q[1], d = q[2];
      for (let i = 0; i < len; i++) { const w = W[i]; a = 0.99765 * a + w * 0.099; b = 0.963 * b + w * 0.2965; d = 0.57 * d + w * 1.0527; Q[i] = (a + b + d + w * 0.1848) * 0.22; }      // rosa Rauschen (drei Pole)
      q[0] = a; q[1] = b; q[2] = d; X.set(Y); this.wT[c].dazu(Q, X, len, wind); this.wB[c].dazu(Q, X, len, 0.35 * wind); this.stT[c].dazu(Q, X, len, str);
      for (let i = 0; i < len; i++) ziel[i] = X[i] * (g0 + (g1 - g0) * i / len);
    }
    if (boost) {
      this.rauschen(W, len); X.fill(0); Y.fill(0); let t = I.t, q = this.bP, h = this.bPh;
      for (let i = 0; i < len; i++) {
        t += 1 / sr;
        if (t < 1.6) {
          const e = Math.min(1, t / 0.006) * Math.exp(-t / bd); q += (f1 + (f0 - f1) * Math.exp(-t / (bd * 0.45))) / sr; const wum = Math.sin(TAU * q);
          let x = (saett(wum * (I.sup ? 2.2 : 1.5)) * (I.sup ? 1.05 : 0.7) + W[i] * 0.5 * Math.exp(-t / (I.sup ? 0.09 : 0.045))) * e;
          if (I.sup && t > 0.13) x += Math.sin(TAU * q * 0.5) * 0.75 * Math.exp(-(t - 0.13) / 0.5) * Math.min(1, (t - 0.13) / 0.05);
          X[i] = x;
        }
      }
      I.t = t; this.bP = q; h = (h + (su > 0.02 ? 5.5 : 9) * dt) % 1; this.bPh = h;
      this.bN.dazu(W, X, len, (0.42 + 0.3 * su) * ni * (0.88 + 0.12 * Math.sin(TAU * h))); this.bN2.dazu(W, X, len, (0.5 + 1.3 * su) * ni); this.bL.block(X, X, len);
      for (let i = 0; i < len; i++) BL[i] = BR[i] = X[i] * gB;
    }
  }

  /** Vorbeifahrende Autos: Luftverdrängung mit Doppler aus Abstand und Relativtempo */
  verkehr(V, len) {
    const sr = this.sr, dt = len / sr, S = this.solo.verkehr;
    for (let k = this.stimmen.length - 1; k >= 0; k--) {
      const s = this.stimmen[k], x0 = s.v * s.t, r = Math.hypot(x0, s.d), vr = s.v * x0 / r, dop = 1 / (1 + vr / 343 * 1.6), nah = s.d / r;
      s.a.band(sr, s.f * dop * (0.7 + 0.5 * nah), 0.75); s.b.tief(sr, (s.lkw ? 170 : 240) * dop, 0.8);
      const ziel = s.g * nah ** 1.8 * 0.9 * S, c0 = s.c, pan = s.seite * begrenze(0.35 + 0.45 * nah, 0, 0.8), gl = Math.sqrt((1 - pan) / 2), gr = Math.sqrt((1 + pan) / 2);
      s.c = ziel;
      const X = this.X, W = this.W1; X.fill(0); this.rauschen(W, len); s.a.dazu(W, X, len, 0.8); s.b.dazu(W, X, len, 2.2);
      for (let i = 0; i < len; i++) { const y = X[i] * (c0 + (ziel - c0) * i / len); V[0][i] += y * gl; if (V[1]) V[1][i] += y * gr; }
      s.t += dt; if (s.t > Math.min(1.1, 16 / s.v)) { if (s.c > 0.004 && s.t < 1.4) s.g *= 0.85; else this.stimmen.splice(k, 1); }
    }
  }
}
