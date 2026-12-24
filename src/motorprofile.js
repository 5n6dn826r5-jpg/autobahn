// Klangprofile aller Fahrzeuge: technische Daten des Vorbilds (Quellen: Motorsound-Neubau/recherche) und Klanggestaltung.
// Zündfolge, Zündabstände und Abgasstränge bestimmen das Muster der Impulse, Rohrlängen und Resonanzen die Klangfarbe.
// Der Kern dazu: motorkern.js · Drehzahl und Gänge: antrieb.js · Lautheitsabgleich: PEGEL ganz unten (werkzeug/kalibrieren.mjs)

/** Abrollradius in m aus der Reifengrösse, z. B. '285/35 R19' (unter Last rund 3 % kleiner) */
const rad = (s) => { const [, b, q, z] = /(\d+)\/(\d+)\s*Z?R\s*(\d+)/.exec(s); return +((z * 25.4 / 2 + b * q / 100) / 1000 * 0.97).toFixed(4); };

/** Zündreihe: Zündfolge, Abstände in Grad Kurbelwelle (Zahl oder Muster) und Abgasstrang je Zylinder ({ Strang: [Zylinder] }) */
function zuendung(folge, abstand, straenge, laufzeit = {}) {
  const f = folge.split('-').map(Number), a = Array.isArray(abstand) ? abstand : [abstand], zuend = []; let w = 0;
  f.forEach((_, i) => { zuend.push(w); w += a[i % a.length]; });
  const strang = f.map((z) => { const g = straenge.findIndex((s) => s.includes(z)); if (g < 0) throw new Error(`Zylinder ${z} ohne Strang`); return g; });
  return { zuend, strang, lauf: f.map((z) => laufzeit[z] || 0), folge };
}

const GRUND = {
  streu: { zylinder: 0.06, takt: 0.07, leerlauf: 0.02, blubber: 0.25, blubStaerke: 0.7 },
  puls: { breite: 38, ms: 1.4, scharf: 0.6, hub: 0.22 },
  abgas: { kruemmer: [5, 0.5, 2600], rohr: [13, 0.34, 900], versatz: 0.05, kreuz: 0.3, treib: 1.2, rausch: 0.5, tpZu: 900, tpAuf: 4200, reso: [[180, 1, 3], [620, 1.2, 3]], hoehen: [-8, -2], hp: 32, breite: 0.3, strahl: [120, 420] },
  block: { reso: [[210, 1.2, 0.5], [480, 1.6, 0.35], [950, 2, 0.16]] },
  ansaugung: { pegel: 0.3, reso: [[170, 1.6, 0.8], [430, 2, 0.5], [900, 2.4, 0.25]], rausch: 0.25, rauschF: 1500 },
  mechanik: { pegel: 0.1, f: 2300, q: 1 },
  lader: null,
  knall: { f: 1500, koerper: 170, ms: 30, pegel: 0.8 },
  schalt: {},
  pegel: { gesamt: 1, auspuff: 1, motor: 0.5, schub: 0.8, ruhig: 0.5, unten: 0.5 },
  fahrt: { wind: 1, strasse: 1, reifenF: 420 },
  reise: 0.42,
};
const misch = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? misch(a[k], b[k]) : b[k]; return o; };

const turbo = (o) => ({ art: 'turbo', zahl: 1, f: [1700, 4300], pfeifen: 0.05, luft: 0.12, traege: 0.35, ab0: 0.14, voll: 0.45, ab: { f: 2100, dauer: 0.22, pegel: 0.3 }, ...o });

const P = {};
/** name: Bezeichnung des Motors für das Soundstudio · stand: 'referenz' (von Mert am 24.12.2026 freigegeben) oder 'ausgearbeitet' (nach demselben Maßstab, noch nicht angehört) */
const auto = (key, o) => {
  const p = P[key] = misch(GRUND, { key, stand: 'ausgearbeitet', saat: [...key].reduce((s, c) => s * 31 + c.charCodeAt(0) & 0xffff, 7), ...o });
  // Klangbalance an Messkurven echter Aufnahmen angeglichen (recherche/messung_aufnahmen.json, werkzeug/angleichen.mjs): weniger Zischen, mehr Motorkörper und Ansaugung
  p.abgas = { ...p.abgas, tpZu: p.abgas.tpZu * 1.6, tpAuf: p.abgas.tpAuf * 0.7, rausch: p.abgas.rausch * 0.6, versatz: p.abgas.versatz * 0.4 };
  // Ungleiche Rohre erzeugen halbe Ordnungen; bei hoher Drehzahl verdrängten sie die Zündordnung (pruefung/ordnungen.mjs). Crossplane-V8 behalten mehr davon.
  p.lauf = p.lauf.map((x) => x * (p.zyl === 8 ? 0.8 : 0.4)); p.pegel = { ...p.pegel, motor: p.pegel.motor * 3 }; p.ansaugung = { ...p.ansaugung, pegel: p.ansaugung.pegel * 2.5, rauschF: p.ansaugung.rauschF * 0.75 };
};

// ------------------------------------------------------------------ Referenzfahrzeuge

// S85: V10 mit gemeinsamen Hubzapfen, zündet abwechselnd nach 90 und 54 Grad. Jede Bank für sich gleichmässig (144 Grad), eigene Abgasanlage je Bank.
auto('e60', {
  stand: 'referenz', name: 'BMW S85B50', bauart: 'V10', zyl: 10, hubraum: 5.0, aufladung: 'Sauger',
  leer: 750, limit: 8250, reise: 0.44, ...zuendung('1-6-5-10-2-7-3-8-4-9', [90, 54], [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10]]),
  getriebe: { art: 'automatisiert', i: [3.985, 2.652, 1.806, 1.392, 1.159, 1, 0.833], achse: 3.62, rad: rad('285/35 R19'), dauer: 0.15 },
  puls: { breite: 34, ms: 1.05, scharf: 0.78, hub: 0.16 },
  streu: { zylinder: 0.045, takt: 0.06, leerlauf: 0.018, blubber: 0.2, blubStaerke: 0.55 },
  abgas: { kruemmer: [4.1, 0.56, 3400], rohr: [10.6, 0.3, 1300], versatz: 0.06, kreuz: 0.42, treib: 1.35, rausch: 0.42, tpZu: 1150, tpAuf: 5600, reso: [[235, 1.1, 2.5], [560, 1.3, 4], [1240, 1.5, 4.5]], hoehen: [-7, 0], breite: 0.36 },
  block: { reso: [[260, 1.3, 0.4], [610, 1.7, 0.4], [1180, 2.2, 0.2]] },
  ansaugung: { pegel: 0.62, reso: [[245, 2, 0.9], [590, 2.4, 0.85], [1120, 2.8, 0.42]], rausch: 0.3, rauschF: 1900 },
  mechanik: { pegel: 0.12, f: 2700 },
  knall: { f: 2300, koerper: 240, ms: 20, pegel: 0.75 }, schalt: { pegel: 0.75, f: 780, knall: 0.32 },
  start: { dauer: 0.66, stoss: 1.9 }, pegel: { ruhig: 0.48, unten: 0.42 },
});

// M156: V8 mit Crossplane-Welle. Je Bank folgen die Zündungen ungleichmässig (90/180/270 Grad) – daher das Bollern.
auto('c63w204', {
  stand: 'referenz', name: 'Mercedes-AMG M156', bauart: 'V8', zyl: 8, hubraum: 6.2, aufladung: 'Sauger',
  leer: 650, limit: 7200, reise: 0.36, ...zuendung('1-5-4-2-6-3-7-8', 90, [[1, 2, 3, 4], [5, 6, 7, 8]], { 1: 0.2, 4: 0.5, 6: 0.35, 7: 0.6 }),
  getriebe: { art: 'automatisiert', i: [4.38, 2.86, 1.92, 1.37, 1, 0.82, 0.73], achse: 2.82, rad: rad('255/30 R19'), dauer: 0.16 },
  puls: { breite: 44, ms: 1.9, scharf: 0.72, hub: 0.34 },
  streu: { zylinder: 0.09, takt: 0.1, leerlauf: 0.03, blubber: 0.95, blubStaerke: 1 },
  abgas: { kruemmer: [5.6, 0.5, 2100], rohr: [17.5, 0.42, 700], versatz: 0.09, kreuz: 0.16, treib: 1.95, rausch: 0.55, tpZu: 760, tpAuf: 5600, reso: [[92, 1, 3.5], [205, 1.1, 4], [470, 1.3, 3.5], [980, 1.6, 2]], hoehen: [-9, -2.5], hp: 34, breite: 0.44 },
  block: { reso: [[160, 1.1, 0.5], [370, 1.5, 0.35], [760, 2, 0.14]] },
  ansaugung: { pegel: 0.36, reso: [[135, 1.8, 0.9], [330, 2.2, 0.6], [720, 2.6, 0.26]], rausch: 0.24, rauschF: 1300 },
  mechanik: { pegel: 0.09, f: 2100 },
  knall: { f: 1050, koerper: 115, ms: 42, pegel: 1 }, schalt: { pegel: 0.4, f: 620, knall: 0.55 },
  start: { dauer: 0.6, stoss: 2.3 }, pegel: { ruhig: 0.5, unten: 0.55 },
});

// EA855 evo: fünf Zylinder, ein Zündabstand von 144 Grad. Fünf ungleich lange Wege in einen gemeinsamen Lader geben das typische Grollen.
auto('rs3', {
  stand: 'referenz', name: 'Audi EA855 evo', bauart: 'R5', zyl: 5, hubraum: 2.5, aufladung: 'Turbo',
  leer: 780, limit: 7000, reise: 0.4, ...zuendung('1-2-4-5-3', 144, [[1, 2, 3, 4, 5]], { 1: 0.9, 2: 0.25, 3: 0, 4: 0.35, 5: 1.05 }),
  getriebe: { art: 'dkg', i: [3.56, 2.53, 1.68, 1.02, 0.79, 0.76, 0.63], achse: [4.059, 3.45, 3.45, 4.059, 4.059, 3.45, 3.45], rad: rad('245/35 R19'), dauer: 0.11 },
  puls: { breite: 50, ms: 1.75, scharf: 0.62, hub: 0.3 },
  streu: { zylinder: 0.13, takt: 0.08, leerlauf: 0.025, blubber: 0.75, blubStaerke: 0.9 },
  abgas: { kruemmer: [3.4, 0.46, 2300], rohr: [14.8, 0.44, 950], kreuz: 0, treib: 1.7, rausch: 0.62, tpZu: 880, tpAuf: 3300, reso: [[165, 1.2, 3], [345, 1.4, 5.5], [860, 1.6, 4]], hoehen: [-9, -3], breite: 0.16 },
  block: { reso: [[230, 1.3, 0.6], [520, 1.7, 0.45], [1050, 2.2, 0.18]] },
  ansaugung: { pegel: 0.24, reso: [[190, 1.7, 0.8], [410, 2.2, 0.7], [820, 2.6, 0.3]], rausch: 0.5, rauschF: 1250 },
  mechanik: { pegel: 0.12, f: 2900, nagel: 0.05 },
  lader: turbo({ f: [1900, 4700], pfeifen: 0.085, luft: 0.2, traege: 0.3, ab0: 0.13, voll: 0.42, ab: { f: 2300, dauer: 0.2, pegel: 0.42 } }),
  knall: { f: 1700, koerper: 190, ms: 24, pegel: 0.9 }, schalt: { pegel: 0.28, f: 1000, knall: 0.6 },
  start: { dauer: 0.58, stoss: 2.0 }, pegel: { ruhig: 0.5, unten: 0.5, schub: 0.45 },
});

// RB26DETT: seidiger Reihensechser, Zylinder 1–3 und 4–6 auf je einem Lader. Kein Umluftventil-Zischen wie heute, sondern kurzes Flattern.
auto('r34', {
  stand: 'referenz', name: 'Nissan RB26DETT', bauart: 'R6', zyl: 6, hubraum: 2.6, aufladung: 'Biturbo',
  leer: 950, limit: 8000, reise: 0.43, ...zuendung('1-5-3-6-2-4', 120, [[1, 2, 3], [4, 5, 6]], { 1: 0.12, 3: 0.2, 4: 0.18, 6: 0.1 }),
  getriebe: { art: 'hand', i: [3.827, 2.36, 1.685, 1.312, 1, 0.793], achse: 3.545, rad: rad('245/40 R18'), dauer: 0.34 },
  puls: { breite: 46, ms: 1.5, scharf: 0.5, hub: 0.2 },
  streu: { zylinder: 0.05, takt: 0.06, leerlauf: 0.03, blubber: 0.35, blubStaerke: 0.7 },
  abgas: { kruemmer: [2.7, 0.42, 2600], rohr: [16.2, 0.36, 1000], versatz: 0.08, kreuz: 0.85, treib: 1.15, rausch: 0.5, tpZu: 820, tpAuf: 3700, reso: [[120, 1.2, 3], [420, 1.5, 3], [1480, 1.7, 5]], hoehen: [-8, -1.5], breite: 0.12 },
  block: { reso: [[290, 1.4, 0.45], [680, 1.8, 0.45], [1420, 2.4, 0.24]] },
  ansaugung: { pegel: 0.34, reso: [[210, 1.8, 0.6], [520, 2.2, 0.6], [1300, 2.6, 0.4]], rausch: 0.7, rauschF: 1700 },
  mechanik: { pegel: 0.16, f: 3000 },
  lader: turbo({ zahl: 2, f: [2100, 5200], pfeifen: 0.12, luft: 0.26, traege: 0.55, ab0: 0.24, voll: 0.58, ab: { f: 1700, dauer: 0.42, pegel: 0.75, flattern: 19 } }),
  getriebeTon: { ordnung: 13.7, pegel: 0.012 },
  knall: { f: 2000, koerper: 210, ms: 26, pegel: 0.85 }, schalt: { pegel: 0.55, f: 1150, knall: 0 },
  start: { dauer: 0.75, stoss: 1.7 }, pegel: { ruhig: 0.46, unten: 0.42 },
});

// 4,0-Liter-Boxer: zwei getrennte Dreiergruppen (je 240 Grad) links und rechts, kurze Wege, hart gelagert, laute Mechanik, Einzeldrosseln.
auto('gt3rs', {
  stand: 'referenz', name: 'Porsche 4.0 Sauger (992 GT3 RS)', bauart: 'B6', zyl: 6, hubraum: 4.0, aufladung: 'Sauger',
  leer: 950, limit: 9000, reise: 0.46, ...zuendung('1-6-2-4-3-5', 120, [[1, 2, 3], [4, 5, 6]], { 2: 0.1, 5: 0.12 }),
  getriebe: { art: 'dkg', i: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], achse: 4.27, rad: rad('335/30 R21'), dauer: 0.08 },
  puls: { breite: 32, ms: 1.15, scharf: 0.88, hub: 0.14 },
  streu: { zylinder: 0.07, takt: 0.075, leerlauf: 0.03, blubber: 0.45, blubStaerke: 0.8 },
  abgas: { kruemmer: [3.1, 0.6, 4200], rohr: [7.4, 0.38, 1700], versatz: 0.12, kreuz: 0.22, treib: 1.6, rausch: 0.7, tpZu: 1250, tpAuf: 6200, reso: [[150, 1.1, 2], [760, 1.5, 4.5], [1750, 1.5, 3.5]], hoehen: [-6, 0.5], breite: 0.3 },
  block: { reso: [[330, 1.4, 0.55], [890, 1.8, 0.5], [1650, 2.2, 0.3]] },
  ansaugung: { pegel: 0.72, reso: [[180, 2, 0.8], [390, 2.4, 1], [840, 2.6, 0.6]], rausch: 0.42, rauschF: 2100 },
  mechanik: { pegel: 0.3, f: 2500, q: 0.8 },
  knall: { f: 2600, koerper: 260, ms: 17, pegel: 0.8 }, schalt: { pegel: 0.55, f: 1350, knall: 0.4 },
  start: { dauer: 0.6, stoss: 1.8 }, pegel: { ruhig: 0.46, unten: 0.4, motor: 0.62 },
});

// L539: V12 mit 60 Grad Zündabstand, vier Dreiergruppen in zwei Bänken. Bei hoher Drehzahl verschmelzen die Zündungen zu einem hellen, harmonischen Ton.
auto('aventador', {
  stand: 'referenz', name: 'Lamborghini L539', bauart: 'V12', zyl: 12, hubraum: 6.5, aufladung: 'Sauger',
  leer: 900, limit: 8700, reise: 0.42, ...zuendung('1-12-4-9-2-11-6-7-3-10-5-8', 60, [[1, 2, 3], [10, 11, 12], [4, 5, 6], [7, 8, 9]], { 2: 0.08, 8: 0.1, 5: 0.06 }),
  getriebe: { art: 'automatisiert', i: [3.909, 2.438, 1.81, 1.458, 1.185, 0.967, 0.844], achse: 3.555, rad: rad('355/25 R21'), dauer: 0.13 },
  puls: { breite: 30, ms: 0.95, scharf: 0.92, hub: 0.12 },
  streu: { zylinder: 0.05, takt: 0.055, leerlauf: 0.025, blubber: 0.55, blubStaerke: 0.9 },
  abgas: { kruemmer: [3.6, 0.62, 4600], rohr: [8.6, 0.34, 1900], versatz: 0.05, kreuz: 0.5, treib: 1.75, rausch: 0.48, tpZu: 1200, tpAuf: 7000, reso: [[118, 1, 3], [430, 1.3, 3], [1050, 1.5, 4], [2150, 1.6, 3]], hoehen: [-6, 1], breite: 0.4 },
  block: { reso: [[190, 1.2, 0.5], [540, 1.7, 0.4], [1300, 2.2, 0.2]] },
  ansaugung: { pegel: 0.5, reso: [[215, 1.9, 0.8], [640, 2.3, 0.8], [1450, 2.8, 0.45]], rausch: 0.3, rauschF: 2300 },
  mechanik: { pegel: 0.14, f: 2600 },
  knall: { f: 2100, koerper: 150, ms: 30, pegel: 1 }, schalt: { pegel: 1, f: 560, knall: 0.75 },
  start: { dauer: 0.72, stoss: 2.4 }, pegel: { ruhig: 0.44, unten: 0.4 },
});

// ------------------------------------------------------------------ Übrige Fahrzeuge: mit der Recherche abgeglichen (recherche/abgleich_*.json)
// geschaetzt: Angaben ohne Beleg für genau diese Variante (Ersatzwerte, siehe recherche/*.json); betrifft nur den Klang, nie die Fahrwerte

const KREUZ_AMG = () => zuendung('1-5-4-2-6-3-7-8', 90, [[1, 2, 3, 4], [5, 6, 7, 8]], { 1: 0.15, 4: 0.4, 6: 0.3, 7: 0.45 });
const EA825 = () => zuendung('1-3-7-2-6-5-4-8', 90, [[1, 2, 3, 4], [5, 6, 7, 8]], { 2: 0.3, 4: 0.15, 5: 0.35, 7: 0.2 });
const FLACH_V8 = (l = {}) => zuendung('1-5-3-7-4-8-2-6', 90, [[1, 2, 3, 4], [5, 6, 7, 8]], l);
const REIHE6 = (l = {}) => zuendung('1-5-3-6-2-4', 120, [[1, 2, 3], [4, 5, 6]], l);
const REIHE4 = (l = {}) => zuendung('1-3-4-2', 180, [[1, 2, 3, 4]], l);
const ACHTGANG = [4.714, 3.143, 2.106, 1.667, 1.285, 1, 0.839, 0.667], BMW8 = [5, 3.2, 2.143, 1.72, 1.313, 1, 0.823, 0.64], AMG9 = [5.36, 3.25, 2.26, 1.64, 1.22, 1, 0.87, 0.72, 0.61];

// --- Drei- und Vierzylinder
auto('golf', { name: 'VW EA211 evo 1.0 TSI', bauart: 'R3', zyl: 3, hubraum: 1.0, aufladung: 'Turbo', leer: 850, limit: 6300, reise: 0.4, geschaetzt: ['Übersetzungen', 'Begrenzer'],
  ...zuendung('1-2-3', 240, [[1, 2, 3]], { 1: 0.15, 3: 0.2 }), getriebe: { art: 'hand', i: [3.769, 1.947, 1.281, 0.973, 0.778, 0.642], achse: 4.056, rad: rad('205/55 R16'), dauer: 0.42 },
  puls: { breite: 60, ms: 2.1, scharf: 0.3, hub: 0.3 }, streu: { zylinder: 0.07, takt: 0.06, leerlauf: 0.03, blubber: 0.05, blubStaerke: 0.3 },
  abgas: { kruemmer: [2.2, 0.3, 1400], rohr: [19, 0.3, 600], kreuz: 0, treib: 0.8, rausch: 0.3, tpZu: 520, tpAuf: 1500, reso: [[110, 1, 3], [310, 1.2, 2]], hoehen: [-12, -7], breite: 0.05 },
  block: { reso: [[260, 1.3, 0.7], [560, 1.7, 0.5], [1250, 2.2, 0.2]] }, ansaugung: { pegel: 0.22, reso: [[150, 1.6, 0.7], [360, 2, 0.5], [780, 2.4, 0.2]], rausch: 0.35, rauschF: 1100 },
  mechanik: { pegel: 0.13, f: 2600, nagel: 0.06 }, lader: turbo({ f: [1500, 3400], pfeifen: 0.02, luft: 0.11, traege: 0.28, ab0: 0.16, voll: 0.4, ab: { f: 1600, dauer: 0.14, pegel: 0.12 } }),
  knall: { f: 900, koerper: 200, ms: 20, pegel: 0.45 }, schalt: { pegel: 0.28, f: 700, knall: 0 }, pegel: { motor: 0.8, ruhig: 0.52, unten: 0.6 }, fahrt: { wind: 0.95, strasse: 1.1 } });
auto('gryaris', { name: 'Toyota G16E-GTS', bauart: 'R3', zyl: 3, hubraum: 1.6, aufladung: 'Turbo', leer: 900, limit: 7200, reise: 0.44, geschaetzt: ['Begrenzer'],
  ...zuendung('1-2-3', 240, [[1, 2, 3]], { 1: 0.5, 3: 0.3 }), getriebe: { art: 'hand', i: [3.538, 2.238, 1.535, 1.162, 1.081, 0.902], achse: [3.941, 3.941, 3.941, 3.941, 3.35, 3.35], rad: rad('225/40 R18'), dauer: 0.3 },
  puls: { breite: 50, ms: 1.7, scharf: 0.72, hub: 0.28 }, streu: { zylinder: 0.11, takt: 0.09, blubber: 0.7, blubStaerke: 0.8 },
  abgas: { kruemmer: [2.4, 0.42, 2300], rohr: [14, 0.4, 900], kreuz: 0, treib: 1.8, rausch: 0.6, tpZu: 760, tpAuf: 3000, reso: [[135, 1.1, 4], [390, 1.4, 4], [900, 1.6, 3]], hoehen: [-9, -3], breite: 0.18 },
  block: { reso: [[280, 1.3, 0.6], [640, 1.7, 0.5], [1300, 2.2, 0.2]] }, ansaugung: { pegel: 0.3, reso: [[190, 1.6, 0.8], [450, 2, 0.6], [950, 2.4, 0.3]], rausch: 0.6, rauschF: 1500 },
  mechanik: { pegel: 0.18, f: 2800, nagel: 0.06 }, begrenzer: { takt: 16, anteil: 0.5, rest: 0.05 }, lader: turbo({ schub: 0.5, f: [1900, 4600], pfeifen: 0.1, luft: 0.4, traege: 0.25, ab0: 0.1, voll: 0.42, ab: { f: 2400, dauer: 0.2, pegel: 0.5 } }),
  knall: { f: 1900, koerper: 200, ms: 22, pegel: 0.85 }, schalt: { pegel: 0.5, f: 1050 } });
auto('mx5', { name: 'Mazda BP-ZE', bauart: 'R4', zyl: 4, hubraum: 1.8, aufladung: 'Sauger', leer: 850, limit: 7000, reise: 0.46, geschaetzt: ['Begrenzer'],
  ...REIHE4({ 2: 0.15, 3: 0.1 }), getriebe: { art: 'hand', i: [3.136, 1.888, 1.33, 1, 0.814], achse: 4.1, rad: rad('185/60 R14'), dauer: 0.3 },
  puls: { breite: 48, ms: 1.35, scharf: 0.5, hub: 0.18}, streu: { zylinder: 0.06, takt: 0.07, leerlauf: 0.035, blubber: 0.3, blubStaerke: 0.45 },
  abgas: { kruemmer: [3.9, 0.46, 2400], rohr: [10.8, 0.36, 950], kreuz: 0, treib: 1.05, rausch: 0.5, tpZu: 850, tpAuf: 3100, reso: [[215, 1.2, 3], [640, 1.4, 4], [1400, 1.6, 3]], hoehen: [-8, -3], breite: 0.08 },
  block: { reso: [[320, 1.4, 0.55], [740, 1.8, 0.45], [1500, 2.3, 0.25]] }, ansaugung: { pegel: 0.32, reso: [[230, 1.8, 0.8], [540, 2.2, 0.7], [1100, 2.6, 0.35]], rausch: 0.35, rauschF: 1700 },
  mechanik: { pegel: 0.2, f: 3100 }, getriebeTon: { ordnung: 11.3, pegel: 0.008 }, knall: { f: 1500, koerper: 230, ms: 18, pegel: 0.5 }, schalt: { pegel: 0.6, f: 1300 }, fahrt: { wind: 1.15, strasse: 1.05 } });
auto('multipla', { name: 'Fiat 1.9 JTD Multijet', bauart: 'R4 Diesel', zyl: 4, hubraum: 1.9, aufladung: 'Turbo', leer: 850, limit: 4800, reise: 0.46, schaltpunkt: 0.86, geschaetzt: ['Übersetzungen', 'Begrenzer'],
  ...REIHE4({ 1: 0.1, 4: 0.15 }), getriebe: { art: 'hand', i: [3.598, 2.06, 1.332, 0.949, 0.753], achse: 3.63, rad: rad('185/65 R15'), dauer: 0.46 },
  puls: { breite: 66, ms: 2.4, scharf: 0.42, hub: 0.35 }, streu: { zylinder: 0.07, takt: 0.05, leerlauf: 0.015, blubber: 0, blubStaerke: 0.2 },
  abgas: { kruemmer: [2.6, 0.3, 1200], rohr: [20, 0.3, 500], kreuz: 0, treib: 0.8, rausch: 0.35, tpZu: 480, tpAuf: 1250, reso: [[95, 1, 3], [280, 1.2, 2]], hoehen: [-13, -9], breite: 0.04 },
  block: { reso: [[210, 1.2, 0.8], [620, 1.6, 0.7], [1450, 2, 0.4]] }, ansaugung: { pegel: 0.14, reso: [[130, 1.5, 0.6], [340, 2, 0.4], [700, 2.4, 0.2]], rausch: 0.5, rauschF: 1000 },
  mechanik: { pegel: 0.26, f: 1900, nagel: 0.75, nagelF: 1650 }, lader: turbo({ f: [1400, 3300], pfeifen: 0.07, luft: 0.16, traege: 0.4, ab0: 0.2, voll: 0.45, ab: null }),
  knall: { f: 700, koerper: 170, ms: 22, pegel: 0.35 }, schalt: { pegel: 0.4, f: 560 }, start: { dauer: 0.85, stoss: 1.25 }, pegel: { motor: 1, ruhig: 0.6, unten: 0.65, schub: 0.5 }, fahrt: { wind: 1.2, strasse: 1.1 } });
auto('manta', { name: 'Opel 20E (CIH)', bauart: 'R4', zyl: 4, hubraum: 2.0, aufladung: 'Sauger', leer: 850, limit: 6300, reise: 0.46, geschaetzt: ['Begrenzer'],
  ...REIHE4({ 1: 0.55, 2: 0.1, 4: 0.45 }), getriebe: { art: 'hand', i: [3.717, 2.019, 1.316, 1, 0.804], achse: 3.44, rad: rad('195/60 R14'), dauer: 0.42 },
  puls: { breite: 56, ms: 2, scharf: 0.62, hub: 0.32 }, streu: { zylinder: 0.14, takt: 0.12, leerlauf: 0.05, blubber: 0.8, blubStaerke: 0.7 },
  abgas: { kruemmer: [3.4, 0.44, 1900], rohr: [15.5, 0.42, 750], kreuz: 0, treib: 1.7, rausch: 0.55, tpZu: 720, tpAuf: 2500, reso: [[105, 1, 4], [260, 1.2, 4], [700, 1.5, 2]], hoehen: [-9, -5], breite: 0.08 },
  block: { reso: [[240, 1.2, 0.7], [590, 1.6, 0.5], [1200, 2, 0.3]] }, ansaugung: { pegel: 0.36, reso: [[160, 1.6, 0.9], [380, 2, 0.7], [820, 2.4, 0.3]], rausch: 0.4, rauschF: 1300 },
  mechanik: { pegel: 0.27, f: 2200 }, getriebeTon: { ordnung: 9.6, pegel: 0.014 }, knall: { f: 1200, koerper: 160, ms: 28, pegel: 0.7 }, schalt: { pegel: 0.7, f: 780 }, start: { dauer: 0.95, stoss: 1.7 }, fahrt: { wind: 1.2, strasse: 1.1 } });
auto('m3e30', { name: 'BMW S14B25', bauart: 'R4', zyl: 4, hubraum: 2.5, aufladung: 'Sauger', leer: 900, limit: 7250, reise: 0.46, geschaetzt: ['Begrenzer'],
  ...REIHE4({ 1: 0.1, 3: 0.25 }), getriebe: { art: 'hand', i: [3.72, 2.4, 1.77, 1.26, 1], achse: 3.15, rad: rad('225/45 R16'), dauer: 0.32 },
  puls: { breite: 42, ms: 1.7, scharf: 0.85, hub: 0.3}, streu: { zylinder: 0.1, takt: 0.1, leerlauf: 0.045, blubber: 0.6, blubStaerke: 0.75 },
  abgas: { kruemmer: [5.8, 0.55, 3000], rohr: [10.5, 0.38, 1200], kreuz: 0, treib: 1.9, rausch: 0.65, tpZu: 980, tpAuf: 4200, reso: [[150, 1.1, 3], [430, 1.3, 4], [1500, 1.6, 4]], hoehen: [-7, -1], breite: 0.08 },
  block: { reso: [[300, 1.4, 0.5], [820, 1.8, 0.5], [1600, 2.2, 0.3]] }, ansaugung: { pegel: 0.95, reso: [[260, 2.1, 1], [780, 2.3, 0.8], [1300, 2.6, 0.5]], rausch: 0.45, rauschF: 1900 },
  mechanik: { pegel: 0.28, f: 2900 }, getriebeTon: { ordnung: 10.4, pegel: 0.012 }, knall: { f: 2100, koerper: 230, ms: 20, pegel: 0.75 }, schalt: { pegel: 0.65, f: 1100 }, start: { dauer: 0.8, stoss: 1.8 }, fahrt: { wind: 1.1 } });
auto('evo2', { name: 'Mercedes M102 E 25/2', bauart: 'R4', zyl: 4, hubraum: 2.5, aufladung: 'Sauger', leer: 850, limit: 7700, reise: 0.44,
  ...REIHE4({ 2: 0.12, 4: 0.08 }), getriebe: { art: 'hand', i: [4.08, 2.52, 1.77, 1.26, 1], achse: 3.46, rad: rad('245/40 R17'), dauer: 0.38 },
  puls: { breite: 50, ms: 1.9, scharf: 0.48, hub: 0.3}, streu: { zylinder: 0.06, takt: 0.07, leerlauf: 0.03, blubber: 0.35, blubStaerke: 0.6 },
  abgas: { kruemmer: [6.4, 0.5, 2500], rohr: [14, 0.36, 900], kreuz: 0, treib: 1.35, rausch: 0.45, tpZu: 540, tpAuf: 4000, reso: [[130, 1.1, 3], [360, 1.3, 4], [960, 1.6, 3.5]], hoehen: [-13, -1.5], breite: 0.08 },
  block: { reso: [[250, 1.3, 0.5], [660, 1.8, 0.4], [1350, 2.2, 0.2]] }, ansaugung: { pegel: 0.28, reso: [[180, 1.8, 0.9], [420, 2.2, 0.8], [980, 2.6, 0.35]], rausch: 0.35, rauschF: 1600 },
  mechanik: { pegel: 0.13, f: 2500 }, getriebeTon: { ordnung: 10.1, pegel: 0.008 }, knall: { f: 1600, koerper: 190, ms: 24, pegel: 0.65 }, schalt: { pegel: 0.55, f: 850 }, start: { dauer: 0.8, stoss: 1.6 }, pegel: { unten: 0.3} });
auto('s15', { name: 'Nissan SR20DET', bauart: 'R4', zyl: 4, hubraum: 2.0, aufladung: 'Turbo', leer: 850, limit: 7200, reise: 0.43, geschaetzt: ['Begrenzer'],
  ...REIHE4({ 1: 0.35, 4: 0.3 }), getriebe: { art: 'hand', i: [3.626, 2.2, 1.541, 1.213, 1, 0.767], achse: 3.692, rad: rad('205/55 R16'), dauer: 0.32 },
  puls: { breite: 54, ms: 1.8, scharf: 0.45, hub: 0.24 }, streu: { zylinder: 0.08, takt: 0.08, blubber: 0.25, blubStaerke: 0.7 },
  abgas: { kruemmer: [2.5, 0.38, 2000], rohr: [15.2, 0.42, 1000], kreuz: 0, treib: 1.15, rausch: 0.6, tpZu: 740, tpAuf: 2000, reso: [[115, 1.1, 4], [330, 1.3, 3.5], [1050, 1.6, 3]], hoehen: [-10, -7], breite: 0.08 },
  block: { reso: [[270, 1.3, 0.55], [700, 1.8, 0.45], [1500, 2.2, 0.22]] }, ansaugung: { pegel: 0.2, reso: [[200, 1.7, 0.7], [470, 2.1, 0.6], [1100, 2.5, 0.35]], rausch: 0.8, rauschF: 1800 },
  mechanik: { pegel: 0.2, f: 3200 }, lader: turbo({ f: [2200, 5000], pfeifen: 0.2, luft: 0.28, traege: 0.45, ab0: 0.2, voll: 0.5, ab: { f: 1900, dauer: 0.34, pegel: 0.5, flattern: 23 } }),
  knall: { f: 1800, koerper: 190, ms: 24, pegel: 0.8 }, schalt: { pegel: 0.6, f: 1200 } });

// --- Fünf- und Sechszylinder
auto('quattro', { name: 'Audi KW 2.1 20V', bauart: 'R5', zyl: 5, hubraum: 2.1, aufladung: 'Turbo', leer: 850, limit: 7200, reise: 0.45, geschaetzt: ['Begrenzer'],
  ...zuendung('1-2-4-5-3', 144, [[1, 2, 3, 4, 5]], { 1: 0.6, 2: 0.45, 4: 0.1, 5: 0.75 }), getriebe: { art: 'hand', i: [3.5, 2.08, 1.37, 0.96, 0.82], achse: 3.88, rad: rad('235/45 R15'), dauer: 0.4 },
  puls: { breite: 44, ms: 1.5, scharf: 0.8, hub: 0.24 }, streu: { zylinder: 0.16, takt: 0.12, leerlauf: 0.06, blubber: 0.95, blubStaerke: 1.1 },
  abgas: { kruemmer: [2.9, 0.5, 2900], rohr: [10.8, 0.42, 1300], kreuz: 0, treib: 2, rausch: 0.7, tpZu: 950, tpAuf: 4000, reso: [[190, 1.1, 5], [520, 1.4, 4.5], [1350, 1.6, 3]], hoehen: [-7, -1.5], breite: 0.08 },
  block: { reso: [[290, 1.3, 0.6], [710, 1.7, 0.5], [1550, 2.1, 0.3]] }, ansaugung: { pegel: 0.3, reso: [[220, 1.7, 0.8], [490, 2.1, 0.7], [1050, 2.5, 0.35]], rausch: 0.7, rauschF: 1500 },
  mechanik: { pegel: 0.32, f: 2700 }, getriebeTon: { ordnung: 12.1, pegel: 0.022 }, lader: turbo({ f: [1800, 4200], pfeifen: 0.16, luft: 0.26, traege: 0.85, ab0: 0.3, voll: 0.62, ab: { f: 1500, dauer: 0.4, pegel: 0.65, flattern: 15 } }),
  knall: { f: 1900, koerper: 200, ms: 28, pegel: 1 }, schalt: { pegel: 0.8, f: 900 }, start: { dauer: 0.9, stoss: 1.7 }, fahrt: { wind: 1.15, strasse: 1.1 }, pegel: { motor: 0.35 } });
auto('m3e46csl', { name: 'BMW S54B32HP', bauart: 'R6', zyl: 6, hubraum: 3.2, aufladung: 'Sauger', leer: 900, limit: 8000, reise: 0.46,
  ...REIHE6({ 1: 0.12, 6: 0.15 }), getriebe: { art: 'automatisiert', i: [4.227, 2.528, 1.669, 1.226, 1, 0.828], achse: 3.62, rad: rad('265/30 R19'), dauer: 0.17 },
  puls: { breite: 36, ms: 1.2, scharf: 0.92, hub: 0.16 }, streu: { zylinder: 0.075, takt: 0.08, leerlauf: 0.04, blubber: 0.5, blubStaerke: 0.7 },
  abgas: { kruemmer: [4.3, 0.6, 3600], rohr: [8.6, 0.34, 1700], versatz: 0.04, kreuz: 0.55, treib: 1.9, rausch: 0.75, tpZu: 1050, tpAuf: 5200, reso: [[200, 1.1, 2.5], [640, 1.3, 3], [1650, 1.4, 6]], hoehen: [-6, 0.5], breite: 0.14 },
  block: { reso: [[300, 1.4, 0.4], [760, 1.8, 0.4], [1500, 2.2, 0.25]] }, ansaugung: { pegel: 1.5, reso: [[185, 2, 1.1], [470, 1.9, 1], [1020, 2.2, 0.7]], rausch: 0.45, rauschF: 1800 },
  mechanik: { pegel: 0.22, f: 2900 }, knall: { f: 2400, koerper: 240, ms: 18, pegel: 0.8 }, schalt: { pegel: 0.95, f: 850, knall: 0.3 }, start: { dauer: 0.68, stoss: 1.8 }, pegel: { auspuff: 0.65 } });
auto('m1e26', { name: 'BMW M88/1', bauart: 'R6', zyl: 6, hubraum: 3.5, aufladung: 'Sauger', leer: 950, limit: 7000, reise: 0.47,
  ...REIHE6({ 2: 0.1, 5: 0.14 }), getriebe: { art: 'hand', i: [2.42, 1.61, 1.14, 0.846, 0.704], achse: 4.22, rad: rad('225/50 R16'), dauer: 0.42 },
  puls: { breite: 40, ms: 1.5, scharf: 0.9, hub: 0.24 }, streu: { zylinder: 0.11, takt: 0.11, leerlauf: 0.055, blubber: 0.75, blubStaerke: 0.8 },
  abgas: { kruemmer: [5.2, 0.55, 2700], rohr: [8.2, 0.42, 1300], versatz: 0.09, kreuz: 0.4, treib: 1.7, rausch: 0.65, tpZu: 1000, tpAuf: 5000, reso: [[145, 1, 5.5], [390, 1.2, 4], [1100, 1.3, 5]], hoehen: [-7, 0.5], breite: 0.16 },
  block: { reso: [[240, 1.3, 0.6], [600, 1.7, 0.55], [1250, 2.1, 0.35]] }, ansaugung: { pegel: 0.85, reso: [[165, 1.8, 1], [430, 2.2, 1], [1080, 2.5, 0.5]], rausch: 0.5, rauschF: 1600 },
  mechanik: { pegel: 0.5, f: 2400 }, getriebeTon: { ordnung: 11.7, pegel: 0.02 }, knall: { f: 1700, koerper: 180, ms: 28, pegel: 0.85 }, schalt: { pegel: 0.85, f: 1000 }, start: { dauer: 1, stoss: 1.7 }, fahrt: { wind: 1.1, strasse: 1.05 } });
auto('supra', { name: 'Toyota 2JZ-GTE', bauart: 'R6', zyl: 6, hubraum: 3.0, aufladung: 'Biturbo', leer: 650, limit: 6800, reise: 0.4,
  ...REIHE6({ 1: 0.15, 2: 0.1, 5: 0.12, 6: 0.18 }), getriebe: { art: 'hand', i: [3.827, 2.36, 1.685, 1.312, 1, 0.793], achse: 3.133, rad: rad('255/40 R17'), dauer: 0.36 },
  puls: { breite: 56, ms: 1.9, scharf: 0.35, hub: 0.3 }, streu: { zylinder: 0.05, takt: 0.06, leerlauf: 0.02, blubber: 0.45, blubStaerke: 0.85 },
  abgas: { kruemmer: [3.1, 0.42, 2000], rohr: [18, 0.28, 850], versatz: 0.05, kreuz: 1, treib: 1.45, rausch: 0.5, tpZu: 660, tpAuf: 2300, reso: [[88, 1, 5], [180, 1, 4], [520, 1.2, -3]], hoehen: [-10, -5], breite: 0.08 },
  block: { reso: [[220, 1.3, 0.55], [520, 1.7, 0.4], [1100, 2.2, 0.18]] }, ansaugung: { pegel: 0.22, reso: [[150, 1.7, 0.8], [380, 2.1, 0.7], [860, 2.5, 0.3]], rausch: 0.75, rauschF: 1450 },
  mechanik: { pegel: 0.13, f: 2600 }, lader: turbo({ zahl: 2, stufe: 0.55, f: [1700, 4500], pfeifen: 0.13, luft: 0.22, traege: 0.7, ab0: 0.22, voll: 0.62, ab: { f: 2000, dauer: 0.36, pegel: 0.8, flattern: 12 } }),
  knall: { f: 1500, koerper: 145, ms: 32, pegel: 0.95 }, schalt: { pegel: 0.6, f: 880 }, start: { dauer: 0.72, stoss: 1.8 }, pegel: { motor: 0.35 } });
auto('m4f82', { name: 'BMW S55B30', bauart: 'R6', zyl: 6, hubraum: 3.0, aufladung: 'Biturbo', leer: 750, limit: 7600, reise: 0.4,
  ...REIHE6({ 1: 0.2, 3: 0.3, 4: 0.25 }), getriebe: { art: 'dkg', i: [4.806, 2.593, 1.701, 1.277, 1, 0.844, 0.671], achse: 3.462, rad: rad('285/30 R20'), dauer: 0.09 },
  puls: { breite: 42, ms: 1.5, scharf: 0.8, hub: 0.2 }, streu: { zylinder: 0.09, takt: 0.11, blubber: 0.95, blubStaerke: 1.15 },
  abgas: { kruemmer: [2.4, 0.45, 2700], rohr: [12.2, 0.44, 1150], versatz: 0.12, kreuz: 0.35, treib: 2.1, rausch: 0.85, tpZu: 860, tpAuf: 4600, reso: [[190, 1.1, 2], [620, 1.4, 4], [1550, 1.3, 7]], hoehen: [-8, 0.5], breite: 0.3 },
  block: { reso: [[260, 1.3, 0.45], [680, 1.8, 0.4], [1350, 2.2, 0.2]] }, ansaugung: { pegel: 0.24, reso: [[180, 1.7, 0.7], [420, 2.1, 0.6], [900, 2.5, 0.3]], rausch: 0.5, rauschF: 1500 },
  mechanik: { pegel: 0.13, f: 2900, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [2000, 4800], pfeifen: 0.06, luft: 0.18, traege: 0.26, ab0: 0.13, voll: 0.38, ab: { f: 2300, dauer: 0.18, pegel: 0.36 } }),
  knall: { f: 2100, koerper: 210, ms: 24, pegel: 1.05 }, schalt: { pegel: 0.35, f: 1050, knall: 0.7 } });
auto('m3', { name: 'BMW S58B30 (M3 Competition xDrive)', bauart: 'R6', zyl: 6, hubraum: 3.0, aufladung: 'Biturbo', leer: 750, limit: 7200, reise: 0.38,
  ...REIHE6({ 2: 0.08, 5: 0.1 }), getriebe: { art: 'wandler', i: BMW8, achse: 3.154, rad: rad('285/30 R20'), dauer: 0.15 },
  puls: { breite: 52, ms: 1.8, scharf: 0.58, hub: 0.3 }, streu: { zylinder: 0.07, takt: 0.08, blubber: 0.6, blubStaerke: 0.85 },
  abgas: { kruemmer: [2.8, 0.4, 2100], rohr: [15.6, 0.46, 900], versatz: 0.03, kreuz: 0.7, treib: 1.65, rausch: 0.6, tpZu: 740, tpAuf: 2800, reso: [[110, 1, 2], [380, 1.5, 8], [850, 1, -5]], hoehen: [-9, -3.5], breite: 0.24 },
  block: { reso: [[230, 1.3, 0.5], [560, 1.7, 0.4], [1150, 2.2, 0.17]] }, ansaugung: { pegel: 0.22, reso: [[160, 1.7, 0.8], [370, 2.1, 0.6], [820, 2.5, 0.25]], rausch: 0.5, rauschF: 1300 },
  mechanik: { pegel: 0.1, f: 2700, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [1800, 4200], pfeifen: 0.05, luft: 0.2, traege: 0.24, ab0: 0.12, voll: 0.36, ab: { f: 1900, dauer: 0.2, pegel: 0.34 } }),
  knall: { f: 1500, koerper: 165, ms: 30, pegel: 0.95 }, schalt: { pegel: 0.16, f: 700, knall: 0.4 } });
auto('m2g87', { name: 'BMW S58B30 (M2 CS)', bauart: 'R6', zyl: 6, hubraum: 3.0, aufladung: 'Biturbo', leer: 780, limit: 7200, reise: 0.41,
  ...REIHE6({ 2: 0.25, 4: 0.12, 5: 0.3 }), getriebe: { art: 'wandler', i: BMW8, achse: 3.154, rad: rad('285/30 R20'), dauer: 0.12 },
  puls: { breite: 45, ms: 1.6, scharf: 0.75, hub: 0.24 }, streu: { zylinder: 0.09, takt: 0.1, blubber: 0.8, blubStaerke: 1 },
  abgas: { kruemmer: [2.8, 0.45, 2500], rohr: [13.1, 0.44, 1100], versatz: 0.06, kreuz: 0.45, treib: 1.7, rausch: 0.75, tpZu: 840, tpAuf: 4000, reso: [[155, 1.1, 5.5], [430, 1.3, 5], [1080, 1.5, 2]], hoehen: [-8, -2], breite: 0.24 },
  block: { reso: [[260, 1.3, 0.55], [630, 1.7, 0.5], [1280, 2.2, 0.24]] }, ansaugung: { pegel: 0.32, reso: [[185, 1.7, 0.8], [440, 2.1, 0.7], [960, 2.5, 0.35]], rausch: 0.55, rauschF: 1550 },
  mechanik: { pegel: 0.2, f: 2800, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [1900, 4500], pfeifen: 0.07, luft: 0.22, traege: 0.24, ab0: 0.12, voll: 0.36, ab: { f: 2150, dauer: 0.2, pegel: 0.42 } }),
  knall: { f: 1850, koerper: 190, ms: 26, pegel: 1 }, schalt: { pegel: 0.22, f: 900, knall: 0.6 }, pegel: { motor: 0.7 } });
auto('gtr', { name: 'Nissan VR38DETT', bauart: 'V6', zyl: 6, hubraum: 3.8, aufladung: 'Biturbo', leer: 750, limit: 7100, reise: 0.4,
  ...zuendung('1-2-3-4-5-6', 120, [[1, 3, 5], [2, 4, 6]], { 1: 0.5, 4: 0.45, 5: 0.2 }), getriebe: { art: 'dkg', i: [4.056, 2.301, 1.595, 1.248, 1.001, 0.796], achse: 3.7, rad: rad('285/35 R20'), dauer: 0.15},
  puls: { breite: 48, ms: 1.8, scharf: 0.72, hub: 0.34 }, streu: { zylinder: 0.1, takt: 0.09, blubber: 0.55, blubStaerke: 0.95 },
  abgas: { kruemmer: [2.3, 0.4, 2000], rohr: [16.8, 0.46, 800], versatz: 0.17, kreuz: 0.2, treib: 1.9, rausch: 0.65, tpZu: 700, tpAuf: 3200, reso: [[98, 1, 6], [230, 1.2, 2], [740, 1.2, 7]], hoehen: [-9, -2.5], breite: 0.36 },
  block: { reso: [[200, 1.2, 0.6], [470, 1.6, 0.5], [980, 2.1, 0.25]] }, ansaugung: { pegel: 0.24, reso: [[140, 1.6, 0.8], [330, 2, 0.6], [760, 2.4, 0.3]], rausch: 0.6, rauschF: 1300 },
  mechanik: { pegel: 0.42, f: 2300 }, getriebeTon: { ordnung: 14.3, pegel: 0.12}, lader: turbo({ zahl: 2, f: [1900, 4700], pfeifen: 0.1, luft: 0.34, traege: 0.3, ab0: 0.15, voll: 0.42, ab: { f: 2000, dauer: 0.24, pegel: 0.55 } }),
  knall: { f: 1400, koerper: 140, ms: 32, pegel: 1 }, schalt: { pegel: 0.75, f: 680, knall: 0.45 } });

// --- V8
auto('slsblack', { name: 'Mercedes-AMG M159', bauart: 'V8', zyl: 8, hubraum: 6.2, aufladung: 'Sauger', leer: 800, limit: 8000, reise: 0.4,
  ...KREUZ_AMG(), getriebe: { art: 'dkg', i: [3.4, 2.19, 1.63, 1.29, 1.03, 0.84, 0.72], achse: 4.44, rad: rad('325/30 R20'), dauer: 0.1 },
  puls: { breite: 36, ms: 1.5, scharf: 0.92, hub: 0.26 }, streu: { zylinder: 0.08, takt: 0.1, leerlauf: 0.035, blubber: 0.75, blubStaerke: 1.2 },
  abgas: { kruemmer: [4.7, 0.58, 3100], rohr: [9.8, 0.42, 1200], versatz: 0.1, kreuz: 0.12, treib: 2.2, rausch: 0.8, tpZu: 980, tpAuf: 5000, reso: [[112, 1, 3], [285, 1.2, 4], [760, 1.4, 4.5], [1500, 1.6, 3]], hoehen: [-7, 0], breite: 0.5 },
  block: { reso: [[190, 1.2, 0.45], [450, 1.6, 0.35], [930, 2, 0.18]] }, ansaugung: { pegel: 0.55, reso: [[170, 1.9, 0.9], [420, 2.3, 0.8], [980, 2.6, 0.4]], rausch: 0.35, rauschF: 1700 },
  mechanik: { pegel: 0.14, f: 2400 }, knall: { f: 1600, koerper: 135, ms: 34, pegel: 1.15 }, schalt: { pegel: 0.6, f: 750, knall: 0.75 }, start: { dauer: 0.62, stoss: 2.4 } });
auto('cls63', { name: 'Mercedes-AMG M157', bauart: 'V8', zyl: 8, hubraum: 5.5, aufladung: 'Biturbo', leer: 600, limit: 6500, reise: 0.35,
  ...KREUZ_AMG(), getriebe: { art: 'wandler', i: [4.38, 2.86, 1.92, 1.37, 1, 0.82, 0.73], achse: 2.65, rad: rad('285/30 R19'), dauer: 0.13},
  puls: { breite: 60, ms: 2.4, scharf: 0.45, hub: 0.25}, streu: { zylinder: 0.08, takt: 0.08, blubber: 0.35, blubStaerke: 0.8 },
  abgas: { kruemmer: [2.6, 0.36, 1500], rohr: [24, 0.44, 550], versatz: 0.04, kreuz: 0.45, treib: 0.75, rausch: 0.45, tpZu: 540, tpAuf: 2000, reso: [[60, 1, 4.5], [124, 1.1, 4], [290, 1.3, 3]], hoehen: [-11, -5.5], hp: 34, breite: 0.38 },
  block: { reso: [[140, 1.1, 0.5], [320, 1.5, 0.35], [680, 2, 0.14]] }, ansaugung: { pegel: 0.18, reso: [[120, 1.7, 0.8], [290, 2.1, 0.5], [640, 2.5, 0.2]], rausch: 0.4, rauschF: 1050 },
  mechanik: { pegel: 0.07, f: 2200, nagel: 0.04 }, lader: turbo({ zahl: 2, f: [1500, 3600], pfeifen: 0.03, luft: 0.13, traege: 0.3, ab0: 0.13, voll: 0.36, ab: { f: 1500, dauer: 0.22, pegel: 0.28 } }),
  knall: { f: 950, koerper: 100, ms: 44, pegel: 1 }, schalt: { pegel: 0.12, f: 520, knall: 0.7} });
auto('gt63', { name: 'Mercedes-AMG M177 (GT 63 S)', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 650, limit: 7000, reise: 0.37,
  ...KREUZ_AMG(), getriebe: { art: 'wandler', i: AMG9, achse: 3.27, rad: rad('295/35 R20'), dauer: 0.12 },
  puls: { breite: 48, ms: 1.9, scharf: 0.68, hub: 0.22}, streu: { zylinder: 0.09, takt: 0.1, blubber: 1, blubStaerke: 1.15 },
  abgas: { kruemmer: [1.5, 0.42, 2100], rohr: [15.8, 0.46, 780], versatz: 0.1, kreuz: 0.15, treib: 1.1, rausch: 0.65, tpZu: 700, tpAuf: 2900, reso: [[86, 1, 4.5], [215, 1.1, 5], [560, 1.4, 3.5]], hoehen: [-9, -3], breite: 0.42 },
  block: { reso: [[165, 1.1, 0.45], [390, 1.5, 0.35], [820, 2, 0.14]] }, ansaugung: { pegel: 0.2, reso: [[140, 1.7, 0.8], [340, 2.1, 0.5], [740, 2.5, 0.2]], rausch: 0.45, rauschF: 1250 },
  mechanik: { pegel: 0.08, f: 2400, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [1700, 4000], pfeifen: 0.07, luft: 0.27, traege: 0.24, ab0: 0.12, voll: 0.36, ab: { f: 1850, dauer: 0.2, pegel: 0.42} }),
  knall: { f: 1250, koerper: 118, ms: 38, pegel: 1.15 }, schalt: { pegel: 0.2, f: 640, knall: 0.7 } });
auto('g63', { name: 'Mercedes-AMG M177 (G 63)', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 620, limit: 6700, reise: 0.4, geschaetzt: ['Achsübersetzung'],
  ...zuendung('1-5-4-2-6-3-7-8', 90, [[1, 2, 3, 4], [5, 6, 7, 8]], { 1: 0.35, 3: 0.2, 4: 0.65, 6: 0.5, 7: 0.7 }), getriebe: { art: 'wandler', i: AMG9, achse: 3.45, rad: rad('275/50 R20'), dauer: 0.18 },
  puls: { breite: 52, ms: 2.1, scharf: 0.75, hub: 0.28}, streu: { zylinder: 0.12, takt: 0.12, leerlauf: 0.03, blubber: 0.6, blubStaerke: 1.2 },
  abgas: { kruemmer: [1.6, 0.44, 1900], rohr: [8.9, 0.52, 700], versatz: 0.16, kreuz: 0.05, treib: 1, rausch: 0.75, tpZu: 640, tpAuf: 2500, reso: [[98, 0.9, 5.5], [180, 1.1, 5], [430, 1.3, 3.5]], hoehen: [-10, -4], breite: 0.62 },
  block: { reso: [[150, 1.1, 0.5], [350, 1.5, 0.4], [720, 2, 0.15]] }, ansaugung: { pegel: 0.18, reso: [[125, 1.7, 0.8], [300, 2.1, 0.5], [680, 2.5, 0.2]], rausch: 0.45, rauschF: 1100 },
  mechanik: { pegel: 0.08, f: 2200, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [1500, 3700], pfeifen: 0.05, luft: 0.2, traege: 0.27, ab0: 0.12, voll: 0.36, ab: { f: 1650, dauer: 0.22, pegel: 0.3 } }),
  knall: { f: 1050, koerper: 105, ms: 44, pegel: 1.2 }, schalt: { pegel: 0.16, f: 540, knall: 0.55 }, fahrt: { wind: 1.45, strasse: 1.2, reifenF: 360 } });
// S63: gemeinsamer Krümmer über beide Bänke, jeder Lader bekommt alle 180 Grad einen Puls – darum glatter als die AMG-V8
auto('m5f90', { name: 'BMW S63B44T4', bauart: 'V8', zyl: 8, hubraum: 4.4, aufladung: 'Biturbo', leer: 650, limit: 7200, reise: 0.36,
  ...zuendung('1-5-4-8-6-3-7-2', 90, [[1, 4, 6, 7], [5, 8, 3, 2]], { 1: 0.12, 6: 0.3, 3: 0.22, 2: 0.1 }), getriebe: { art: 'wandler', i: BMW8, achse: 3.154, rad: rad('285/35 R20'), dauer: 0.13 },
  puls: { breite: 50, ms: 1.8, scharf: 0.55, hub: 0.3 }, streu: { zylinder: 0.06, takt: 0.07, blubber: 0.55, blubStaerke: 0.8 },
  abgas: { kruemmer: [2.9, 0.42, 1900], rohr: [16.6, 0.4, 850], versatz: 0.06, kreuz: 0.35, treib: 1.55, rausch: 0.5, tpZu: 660, tpAuf: 2700, reso: [[105, 1, 4], [270, 1.2, 4.5], [690, 1.4, 3.5]], hoehen: [-9, -3.5], breite: 0.34 },
  block: { reso: [[180, 1.2, 0.45], [420, 1.6, 0.35], [880, 2, 0.15]] }, ansaugung: { pegel: 0.2, reso: [[150, 1.7, 0.8], [350, 2.1, 0.5], [780, 2.5, 0.22]], rausch: 0.45, rauschF: 1250 },
  mechanik: { pegel: 0.08, f: 2600, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [1700, 4100], pfeifen: 0.05, luft: 0.19, traege: 0.22, ab0: 0.11, voll: 0.34, ab: { f: 1950, dauer: 0.18, pegel: 0.3 } }),
  knall: { f: 1350, koerper: 135, ms: 32, pegel: 0.95 }, schalt: { pegel: 0.16, f: 680, knall: 0.45 } });
auto('m3gtr', { name: 'BMW P60B40', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Sauger', leer: 1000, limit: 8000, reise: 0.46, geschaetzt: ['Übersetzungen', 'Begrenzer'],
  ...zuendung('1-8-3-6-4-5-2-7', 90, [[1, 2, 3, 4], [5, 6, 7, 8]], { 2: 0.08, 7: 0.1 }), getriebe: { art: 'hand', i: [4.227, 2.528, 1.669, 1.226, 1, 0.828], achse: 3.46, rad: rad('255/35 R19'), dauer: 0.26 },
  puls: { breite: 30, ms: 1, scharf: 1, hub: 0.12 }, streu: { zylinder: 0.09, takt: 0.1, leerlauf: 0.05, blubber: 0.6, blubStaerke: 1.3 },
  abgas: { kruemmer: [3.5, 0.64, 4600], rohr: [5.8, 0.46, 2100], versatz: 0.08, kreuz: 0.3, treib: 2.5, rausch: 0.95, tpZu: 1500, tpAuf: 7000, reso: [[180, 1, 2.5], [720, 1.3, 4], [1850, 1.4, 4]], hoehen: [-4, 1.5], breite: 0.4 },
  block: { reso: [[280, 1.3, 0.5], [780, 1.7, 0.45], [1700, 2.1, 0.3]] }, ansaugung: { pegel: 0.8, reso: [[250, 1.9, 0.9], [620, 2.3, 0.9], [1400, 2.6, 0.5]], rausch: 0.45, rauschF: 2200 },
  mechanik: { pegel: 0.22, f: 2800 }, getriebeTon: { ordnung: 12.9, pegel: 0}, knall: { f: 2600, koerper: 210, ms: 22, pegel: 1.25 }, schalt: { pegel: 1, f: 1250, knall: 0.7 }, start: { dauer: 0.75, stoss: 2 }, pegel: { unten: 0.42, ruhig: 0.42 }, fahrt: { wind: 1.1, strasse: 1.15 } });
auto('rs6', { name: 'Audi EA825 (RS 6 performance)', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 620, limit: 6800, reise: 0.36, geschaetzt: ['Begrenzer'],
  ...EA825(), getriebe: { art: 'wandler', i: ACHTGANG, achse: 3.2, rad: rad('285/30 R22'), dauer: 0.16 },
  puls: { breite: 54, ms: 2.1, scharf: 0.62, hub: 0.24}, streu: { zylinder: 0.085, takt: 0.09, blubber: 0.5, blubStaerke: 1 },
  abgas: { kruemmer: [1.4, 0.4, 1800], rohr: [18.8, 0.46, 700], versatz: 0.07, kreuz: 0.28, treib: 1.1, rausch: 0.58, tpZu: 620, tpAuf: 3100, reso: [[80, 1, 5], [185, 1.1, 5], [480, 1.4, 3.5]], hoehen: [-10, -3], breite: 0.42 },
  block: { reso: [[155, 1.1, 0.5], [360, 1.5, 0.35], [760, 2, 0.14]] }, ansaugung: { pegel: 0.18, reso: [[130, 1.7, 0.8], [310, 2.1, 0.5], [690, 2.5, 0.2]], rausch: 0.45, rauschF: 1150 },
  mechanik: { pegel: 0.08, f: 2500, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [1800, 4300], pfeifen: 0.04, luft: 0.18, traege: 0.26, ab0: 0.12, voll: 0.36, ab: { f: 1900, dauer: 0.2, pegel: 0.34 } }),
  knall: { f: 1150, koerper: 112, ms: 38, pegel: 1.05 }, schalt: { pegel: 0.16, f: 620, knall: 0.55 } });
auto('rsq8', { name: 'Audi EA825 (RS Q8 performance)', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 600, limit: 6800, reise: 0.36, geschaetzt: ['Begrenzer', 'Zündfolge (Motorfamilie)'],
  ...EA825(), getriebe: { art: 'wandler', i: ACHTGANG, achse: 3.2, rad: rad('295/35 R23'), dauer: 0.19 },
  puls: { breite: 62, ms: 2.4, scharf: 0.48, hub: 0.26}, streu: { zylinder: 0.08, takt: 0.08, blubber: 0.6, blubStaerke: 0.85 },
  abgas: { kruemmer: [1.6, 0.36, 1500], rohr: [22.5, 0.46, 560], versatz: 0.06, kreuz: 0.38, treib: 0.7, rausch: 0.45, tpZu: 500, tpAuf: 1900, reso: [[66, 1, 5], [140, 1.1, 5], [370, 1.4, 3]], hoehen: [-11, -6], hp: 34, breite: 0.36 },
  block: { reso: [[130, 1.1, 0.55], [300, 1.5, 0.35], [640, 2, 0.13]] }, ansaugung: { pegel: 0.15, reso: [[115, 1.7, 0.8], [270, 2.1, 0.5], [600, 2.5, 0.2]], rausch: 0.4, rauschF: 980 },
  mechanik: { pegel: 0.06, f: 2200, nagel: 0.04 }, lader: turbo({ zahl: 2, f: [1600, 3700], pfeifen: 0.035, luft: 0.12, traege: 0.3, ab0: 0.12, voll: 0.37, ab: { f: 1600, dauer: 0.24, pegel: 0.28 } }),
  knall: { f: 900, koerper: 95, ms: 46, pegel: 1 }, schalt: { pegel: 0.12, f: 500, knall: 0.4 }, fahrt: { wind: 1.25, strasse: 1.15, reifenF: 370 } });
auto('urus', { name: 'Lamborghini Urus (EA825, Hybrid)', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 680, limit: 6800, reise: 0.4, geschaetzt: ['Übersetzungen', 'Achsübersetzung', 'Zündfolge (Motorfamilie)'],
  ...EA825(), getriebe: { art: 'wandler', i: ACHTGANG, achse: 3.2, rad: rad('325/30 R23'), dauer: 0.13 },
  puls: { breite: 46, ms: 1.8, scharf: 0.82, hub: 0.22}, streu: { zylinder: 0.11, takt: 0.12, blubber: 1.1, blubStaerke: 1.3 },
  abgas: { kruemmer: [1.5, 0.46, 2300], rohr: [13.6, 0.5, 900], versatz: 0.2, kreuz: 0, treib: 1.1, rausch: 0.85, tpZu: 760, tpAuf: 3200, reso: [[104, 1, 4.5], [126, 5, -5], [260, 1.1, 5.5], [820, 1.4, 4]], hoehen: [-8, -2], breite: 0.52 },
  block: { reso: [[170, 1.1, 0.45], [410, 1.5, 0.35], [860, 2, 0.15]] }, ansaugung: { pegel: 0.2, reso: [[145, 1.7, 0.8], [350, 2.1, 0.5], [760, 2.5, 0.2]], rausch: 0.5, rauschF: 1300 },
  mechanik: { pegel: 0.08, f: 2400, nagel: 0.05 }, elektro: { pegel: 0.016, hz: 17 }, lader: turbo({ zahl: 2, f: [1800, 4200], pfeifen: 0.055, luft: 0.2, traege: 0.22, ab0: 0.11, voll: 0.34, ab: { f: 1900, dauer: 0.2, pegel: 0.34 } }),
  knall: { f: 1400, koerper: 120, ms: 40, pegel: 1.25 }, schalt: { pegel: 0.24, f: 620, knall: 0.8 }, start: { dauer: 0.6, stoss: 3.62}, fahrt: { wind: 1.2, strasse: 1.15, reifenF: 380 } });
auto('panamera', { name: 'Porsche EA825 (Panamera Turbo S)', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 620, limit: 6800, reise: 0.36, geschaetzt: ['Zündfolge (Motorfamilie)'],
  ...EA825(), getriebe: { art: 'dkg', i: [5.97, 3.24, 2.08, 1.42, 1.05, 0.84, 0.68, 0.53], achse: 3.36, rad: rad('325/30 R21'), dauer: 0.1 },
  puls: { breite: 56, ms: 2, scharf: 0.42, hub: 0.22}, streu: { zylinder: 0.055, takt: 0.06, blubber: 0.3, blubStaerke: 0.6 },
  abgas: { kruemmer: [1.6, 0.38, 1800], rohr: [17.2, 0.36, 800], versatz: 0.05, kreuz: 0.6, treib: 0.8, rausch: 0.42, tpZu: 600, tpAuf: 2200, reso: [[118, 1, 3.5], [330, 1.2, 4], [900, 1.5, 3]], hoehen: [-10, -4], breite: 0.32 },
  block: { reso: [[185, 1.2, 0.45], [440, 1.6, 0.35], [920, 2, 0.14]] }, ansaugung: { pegel: 0.18, reso: [[155, 1.7, 0.8], [370, 2.1, 0.5], [820, 2.5, 0.22]], rausch: 0.42, rauschF: 1300 },
  mechanik: { pegel: 0.09, f: 2700, nagel: 0.05 }, lader: turbo({ zahl: 2, f: [1900, 4500], pfeifen: 0.04, luft: 0.18, traege: 0.24, ab0: 0.12, voll: 0.35, ab: { f: 2100, dauer: 0.17, pegel: 0.26 } }),
  knall: { f: 1400, koerper: 140, ms: 30, pegel: 0.8 }, schalt: { pegel: 0.2, f: 900, knall: 0.25 } });
auto('c8', { name: 'Chevrolet LT2', bauart: 'V8', zyl: 8, hubraum: 6.2, aufladung: 'Sauger', leer: 650, limit: 6600, reise: 0.34,
  ...zuendung('1-8-7-2-6-5-4-3', 90, [[1, 3, 5, 7], [2, 4, 6, 8]], { 1: 0.05, 4: 0.06, 5: 0.12, 7: 0.15, 8: 0.12 }), getriebe: { art: 'dkg', i: [2.91, 1.76, 1.22, 0.88, 0.65, 0.51, 0.4, 0.33], achse: 5.17, rad: rad('305/30 R20'), dauer: 0.1 },
  puls: { breite: 46, ms: 2, scharf: 0.8, hub: 0.28}, streu: { zylinder: 0.11, takt: 0.12, leerlauf: 0.035, blubber: 0.6, blubStaerke: 1.1 },
  abgas: { kruemmer: [4.4, 0.52, 2200], rohr: [10.4, 0.46, 850], versatz: 0.12, kreuz: 0.22, treib: 1.3, rausch: 0.6, tpZu: 800, tpAuf: 3300, reso: [[84, 0.9, 5], [230, 1.1, 5], [410, 1.3, 3.5], [1150, 1.6, 2]], hoehen: [-9, -3], breite: 0.34 },
  block: { reso: [[150, 1.1, 0.5], [340, 1.5, 0.4], [700, 2, 0.18]] }, ansaugung: { pegel: 0.42, reso: [[120, 1.8, 1], [300, 2.2, 0.8], [660, 2.6, 0.3]], rausch: 0.3, rauschF: 1150 },
  mechanik: { pegel: 0.16, f: 1900 }, knall: { f: 1100, koerper: 110, ms: 42, pegel: 1.05 }, schalt: { pegel: 0.4, f: 800, knall: 0.45 }, start: { dauer: 0.62, stoss: 2.3 } });
auto('hellcat', { name: 'Dodge 6.2 Supercharged HEMI', bauart: 'V8', zyl: 8, hubraum: 6.2, aufladung: 'Kompressor', leer: 750, limit: 6500, reise: 0.34,
  ...zuendung('1-8-4-3-6-5-7-2', 90, [[1, 3, 5, 7], [2, 4, 6, 8]], { 1: 0.35, 3: 0.6, 5: 0.8, 8: 0.7, 6: 0.3 }), getriebe: { art: 'wandler', i: [4.71, 3.14, 2.11, 1.67, 1.28, 1, 0.84, 0.67], achse: 2.62, rad: rad('305/35 R20'), dauer: 0.18 },
  puls: { breite: 56, ms: 2.5, scharf: 0.88, hub: 0.26}, streu: { zylinder: 0.15, takt: 0.15, leerlauf: 0.05, blubber: 1, blubStaerke: 1.2 },
  abgas: { kruemmer: [3.7, 0.5, 1900], rohr: [19.5, 0.4, 600], versatz: 0.14, kreuz: 0.1, treib: 0.8, rausch: 0.7, tpZu: 640, tpAuf: 2600, reso: [[68, 0.9, 5.5], [160, 1.1, 5], [360, 1.3, 3]], hoehen: [-10, -4.5], hp: 34, breite: 0.5 },
  block: { reso: [[130, 1.1, 0.55], [290, 1.5, 0.4], [620, 2, 0.16]] }, ansaugung: { pegel: 0.24, reso: [[105, 1.6, 0.9], [260, 2, 0.6], [580, 2.4, 0.25]], rausch: 0.4, rauschF: 1000 },
  mechanik: { pegel: 0.13, f: 1800 }, lader: { art: 'kompressor', ordnung: 9.44, pfeifen: 0.25, teile: [0.62, 0.22, 0.3] },
  knall: { f: 900, koerper: 90, ms: 50, pegel: 1.2 }, schalt: { pegel: 0.24, f: 480, knall: 0.4 }, start: { dauer: 0.7, stoss: 2.5 }, pegel: { unten: 0.62 } });
auto('f40', { name: 'Ferrari F120A', bauart: 'V8', zyl: 8, hubraum: 2.9, aufladung: 'Biturbo', leer: 1000, limit: 7750, reise: 0.46, geschaetzt: ['Zündfolge (Ferrari-V8 allgemein)', 'Zwischenübersetzung'],
  ...FLACH_V8({ 1: 0.4, 4: 0.35, 5: 0.3, 8: 0.45 }), getriebe: { art: 'hand', i: [2.77, 1.71, 1.23, 0.96, 0.77], achse: 3.9, rad: rad('335/35 R17'), dauer: 0.42 },
  puls: { breite: 40, ms: 1.45, scharf: 0.85, hub: 0.2 }, streu: { zylinder: 0.15, takt: 0.14, leerlauf: 0.06, blubber: 1, blubStaerke: 1.25 },
  abgas: { kruemmer: [2.8, 0.52, 2900], rohr: [7.8, 0.46, 1400], versatz: 0.1, kreuz: 0.15, treib: 2.2, rausch: 0.9, tpZu: 1500, tpAuf: 4300, reso: [[175, 1.1, 3.5], [510, 1.3, 4.5], [1420, 1.5, 4]], hoehen: [-7, -1], breite: 0.22 },
  block: { reso: [[260, 1.3, 0.6], [690, 1.7, 0.55], [1500, 2.1, 0.35]] }, ansaugung: { pegel: 0.36, reso: [[210, 1.7, 0.8], [520, 2.1, 0.7], [1150, 2.5, 0.4]], rausch: 0.9, rauschF: 1700 },
  mechanik: { pegel: 0.42, f: 2500 }, getriebeTon: { ordnung: 13.1, pegel: 0.03 }, lader: turbo({ zahl: 2, f: [1900, 4700], pfeifen: 0.15, luft: 0.75, traege: 0.95, ab0: 0.34, voll: 0.52, ab: { f: 1700, dauer: 0.45, pegel: 0.85, flattern: 16 } }),
  knall: { f: 2000, koerper: 185, ms: 28, pegel: 1.15 }, schalt: { pegel: 1, f: 1450 }, start: { dauer: 1, stoss: 1.7 }, fahrt: { wind: 1.15, strasse: 1.25 } });
auto('mcl750', { name: 'McLaren M840T', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 850, limit: 8500, reise: 0.42, geschaetzt: ['Zündfolge', 'Übersetzungen (720S)', 'Achsübersetzung'],
  ...FLACH_V8({}), getriebe: { art: 'dkg', i: [3.98, 2.61, 1.9, 1.48, 1.16, 0.91, 0.69], achse: 3.73, rad: rad('305/30 R20'), dauer: 0.08 },
  puls: { breite: 40, ms: 1.1, scharf: 0.68, hub: 0.16 }, streu: { zylinder: 0.03, takt: 0.07, blubber: 0.6, blubStaerke: 0.9 },
  abgas: { kruemmer: [2.3, 0.44, 3000], rohr: [8, 0.4, 1600], versatz: 0.02, kreuz: 0.6, treib: 1.7, rausch: 0.7, tpZu: 900, tpAuf: 6000, reso: [[240, 1.1, 1], [1080, 1.3, 4], [2100, 1.6, 3]], hoehen: [-8, -0.5], breite: 0.22 },
  block: { reso: [[250, 1.3, 0.45], [640, 1.7, 0.4], [1400, 2.1, 0.2]] }, ansaugung: { pegel: 0.24, reso: [[220, 1.7, 0.7], [560, 2.1, 0.6], [1250, 2.5, 0.35]], rausch: 0.7, rauschF: 2000 },
  mechanik: { pegel: 0.16, f: 3000 }, lader: turbo({ zahl: 2, f: [2200, 5200], pfeifen: 0.095, luft: 0.26, traege: 0.24, ab0: 0.14, voll: 0.4, ab: { f: 2500, dauer: 0.2, pegel: 0.5 } }),
  knall: { f: 2200, koerper: 200, ms: 22, pegel: 0.95 }, schalt: { pegel: 0.4, f: 1300, knall: 0.55 } });
auto('sf90', { name: 'Ferrari F154FA (Hybrid)', bauart: 'V8', zyl: 8, hubraum: 4.0, aufladung: 'Biturbo', leer: 850, limit: 8000, reise: 0.42, geschaetzt: ['Übersetzungen', 'Achsübersetzung', 'Zündfolge (schwache Quelle)'],
  ...FLACH_V8({}), getriebe: { art: 'dkg', i: [3.61, 2.34, 1.74, 1.4, 1.07, 0.87, 0.77, 0.67], achse: 4.51, rad: rad('315/30 R20'), dauer: 0.08 },
  puls: { breite: 38, ms: 1.35, scharf: 0.86, hub: 0.18 }, streu: { zylinder: 0.05, takt: 0.08, blubber: 0.75, blubStaerke: 1 },
  abgas: { kruemmer: [2.6, 0.52, 3400], rohr: [10, 0.42, 1500], versatz: 0.07, kreuz: 0.42, treib: 1.7, rausch: 0.65, tpZu: 960, tpAuf: 4200, reso: [[150, 1, 3.5], [460, 1.2, 4], [1320, 1.4, 5]], hoehen: [-7, 0], breite: 0.32 },
  block: { reso: [[230, 1.3, 0.45], [580, 1.7, 0.4], [1250, 2.1, 0.2]] }, ansaugung: { pegel: 0.26, reso: [[200, 1.7, 0.8], [490, 2.1, 0.7], [1080, 2.5, 0.35]], rausch: 0.55, rauschF: 1800 },
  mechanik: { pegel: 0.14, f: 2900 }, elektro: { pegel: 0.03, hz: 19 }, lader: turbo({ zahl: 2, f: [2000, 4600], pfeifen: 0.06, luft: 0.2, traege: 0.2, ab0: 0.13, voll: 0.38, ab: { f: 2200, dauer: 0.18, pegel: 0.4 } }),
  knall: { f: 2000, koerper: 170, ms: 26, pegel: 1.05 }, schalt: { pegel: 0.45, f: 1150, knall: 0.7 } });
const JESKO = (o) => ({ name: 'Jesko V8 Biturbo', bauart: 'V8', zyl: 8, hubraum: 5.1, aufladung: 'Biturbo', leer: 850, limit: 8500, reise: 0.4, geschaetzt: ['Zündfolge', 'Achsübersetzung'],
  ...FLACH_V8({ 2: 0.12, 5: 0.15 }), getriebe: { art: 'lst', i: [4.72, 3.6441, 2.8744, 2.25, 1.7371, 1.3702, 1.0783, 0.8325, 0.6566], achse: 3.1, rad: rad('325/30 R21'), dauer: 0.05 },
  puls: { breite: 40, ms: 1.8, scharf: 0.95, hub: 0.26 }, streu: { zylinder: 0.09, takt: 0.1, blubber: 1.1, blubStaerke: 1.4 },
  abgas: { kruemmer: [2.6, 0.56, 3000], rohr: [7.4, 0.38, 1500], versatz: 0.08, kreuz: 0.8, treib: 2.5, rausch: 0.95, tpZu: 940, tpAuf: 4500, reso: [[92, 0.9, 6], [310, 1.1, 4], [1040, 1.3, 4]], hoehen: [-8, -0.5], breite: 0.16 },
  block: { reso: [[190, 1.2, 0.5], [470, 1.6, 0.45], [1050, 2, 0.25]] }, ansaugung: { pegel: 0.26, reso: [[170, 1.7, 0.8], [430, 2.1, 0.7], [950, 2.5, 0.35]], rausch: 0.8, rauschF: 1600 },
  mechanik: { pegel: 0.26, f: 2400 }, getriebeTon: { ordnung: 15.7, pegel: 0.026 }, lader: turbo({ zahl: 2, f: [1700, 4400], pfeifen: 0.12, luft: 0.34, traege: 0.3, ab0: 0.2, voll: 0.5, ab: { f: 1800, dauer: 0.32, pegel: 0.8, flattern: 27 } }),
  knall: { f: 1700, koerper: 125, ms: 34, pegel: 1.3 }, schalt: { pegel: 0.4, f: 1700, knall: 0.8 }, start: { dauer: 0.7, stoss: 2.6 }, ...o });
auto('jesko', JESKO({}));
// OVERDOSE Edition: gleicher Motor (kein belegter Unterschied), als Spielvariante offener abgestimmt und etwas tiefer
auto('jesko_od', JESKO({ name: 'Jesko V8 Biturbo (OVERDOSE Edition)', abgas: { kruemmer: [3.2, 0.6, 3300], rohr: [5.6, 0.52, 1700], versatz: 0.11, kreuz: 0.55, treib: 2.8, rausch: 1.05, tpZu: 1050, tpAuf: 5200, reso: [[80, 0.9, 6.5], [265, 1.1, 4], [1800, 1.5, 4.5]], hoehen: [-7, 0], breite: 0.3 }, knall: { f: 1900, koerper: 110, ms: 38, pegel: 1.4 } }));

// --- V10, V12, W16
auto('r8', { name: 'Audi 5.2 FSI', bauart: 'V10', zyl: 10, hubraum: 5.2, aufladung: 'Sauger', leer: 850, limit: 8700, reise: 0.42,
  ...zuendung('1-6-5-10-2-7-3-8-4-9', [54, 90], [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10]], { 1: 0.18, 5: 0.22, 8: 0.2, 10: 0.12 }), getriebe: { art: 'dkg', i: [3.13, 2.59, 1.88, 1.14, 0.9, 0.88, 0.65], achse: [4.46, 3.59, 3.59, 4.46, 4.46, 3.59, 3.59], rad: rad('305/30 R20'), dauer: 0.09 },
  puls: { breite: 36, ms: 1.2, scharf: 0.92, hub: 0.2 }, streu: { zylinder: 0.075, takt: 0.08, blubber: 0.8, blubStaerke: 1 },
  abgas: { kruemmer: [2.3, 0.6, 3600], rohr: [8.4, 0.44, 1600], versatz: 0.1, kreuz: 0.14, treib: 2, rausch: 0.7, tpZu: 1050, tpAuf: 5600, reso: [[128, 1, 3], [345, 1.2, 2.5], [760, 1.3, 3.5], [2000, 1.6, 3]], hoehen: [-6, 0.5], breite: 0.46 },
  block: { reso: [[210, 1.3, 0.45], [520, 1.7, 0.4], [1100, 2.1, 0.2]] }, ansaugung: { pegel: 0.46, reso: [[200, 1.9, 0.8], [500, 2.3, 0.8], [1280, 2.7, 0.4]], rausch: 0.35, rauschF: 2000 },
  mechanik: { pegel: 0.15, f: 2700 }, knall: { f: 2200, koerper: 175, ms: 26, pegel: 1.05 }, schalt: { pegel: 0.45, f: 1100, knall: 0.7 }, start: { dauer: 0.62, stoss: 2.4 } });
auto('carreragt', { name: 'Porsche M80/01', bauart: 'V10', zyl: 10, hubraum: 5.7, aufladung: 'Sauger', leer: 900, limit: 8400, reise: 0.46, geschaetzt: ['Zündfolge', 'Zündabstände (aus Bankwinkel abgeleitet)'],
  ...zuendung('1-6-5-10-2-7-3-8-4-9', [68, 76], [[1, 2, 3, 4, 5], [6, 7, 8, 9, 10]]), getriebe: { art: 'hand', i: [3.2, 1.87, 1.36, 1.07, 0.9, 0.75], achse: 4.44, rad: rad('335/30 R20'), dauer: 0.26 },
  puls: { breite: 28, ms: 0.85, scharf: 1, hub: 0.08 }, streu: { zylinder: 0.04, takt: 0.055, leerlauf: 0.02, blubber: 0.5, blubStaerke: 0.8 },
  abgas: { kruemmer: [2.2, 0.68, 5400], rohr: [6, 0.36, 2600], versatz: 0.04, kreuz: 0.65, treib: 1.7, rausch: 0.5, tpZu: 1500, tpAuf: 8000, reso: [[260, 1.1, 2], [1180, 1.3, 5], [2450, 1.5, 4]], hoehen: [-4, 2], breite: 0.3 },
  block: { reso: [[310, 1.4, 0.45], [860, 1.8, 0.45], [1800, 2.2, 0.28]] }, ansaugung: { pegel: 0.6, reso: [[290, 2, 0.7], [760, 2.4, 0.9], [1700, 2.8, 0.55]], rausch: 0.35, rauschF: 2500 },
  mechanik: { pegel: 0.4, f: 3200 }, getriebeTon: { ordnung: 13.3, pegel: 0.02 }, knall: { f: 2900, koerper: 250, ms: 18, pegel: 0.9 }, schalt: { pegel: 0.75, f: 1500 }, start: { dauer: 0.7, stoss: 2.2 }, pegel: { unten: 0.36 } });
auto('f812', { name: 'Ferrari F140 GA', bauart: 'V12', zyl: 12, hubraum: 6.5, aufladung: 'Sauger', leer: 850, limit: 8900, reise: 0.42, geschaetzt: ['Zündfolge', 'Achsübersetzung'],
  ...zuendung('1-7-5-11-3-9-6-12-2-8-4-10', [65, 55], [[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]]), getriebe: { art: 'dkg', i: [3.34, 2.29, 1.73, 1.37, 1.11, 0.9, 0.7], achse: 4.38, rad: rad('315/35 R20'), dauer: 0.08 },
  puls: { breite: 28, ms: 0.9, scharf: 0.95, hub: 0.1 }, streu: { zylinder: 0.03, takt: 0.045, blubber: 0.6, blubStaerke: 0.8 },
  abgas: { kruemmer: [4, 0.5, 4800], rohr: [12.4, 0.3, 1800], versatz: 0.025, kreuz: 0.75, treib: 1.1, rausch: 0.4, tpZu: 1000, tpAuf: 7400, reso: [[155, 1, 2.5], [560, 1.2, 4], [1520, 1.4, 5]], hoehen: [-7, 1.5], breite: 0.4 },
  block: { reso: [[220, 1.3, 0.4], [600, 1.7, 0.35], [1400, 2.2, 0.18]] }, ansaugung: { pegel: 0.58, reso: [[240, 2, 0.8], [700, 2.4, 0.95], [1600, 2.8, 0.5]], rausch: 0.28, rauschF: 2400 },
  mechanik: { pegel: 0.12, f: 2900 }, knall: { f: 2300, koerper: 190, ms: 24, pegel: 0.9 }, schalt: { pegel: 0.45, f: 1150, knall: 0.55 }, start: { dauer: 0.7, stoss: 2.3 } });
auto('revuelto', { name: 'Lamborghini L545 (Hybrid)', bauart: 'V12', zyl: 12, hubraum: 6.5, aufladung: 'Sauger', leer: 900, limit: 9500, reise: 0.42, geschaetzt: ['Zündfolge', 'Übersetzungen', 'Achsübersetzung'],
  ...zuendung('1-12-4-9-2-11-6-7-3-10-5-8', 60, [[1, 2, 3], [10, 11, 12], [4, 5, 6], [7, 8, 9]], { 4: 0.06, 11: 0.08 }), getriebe: { art: 'dkg', i: [3.6, 2.44, 1.84, 1.46, 1.19, 0.99, 0.83, 0.7], achse: 3.65, rad: rad('345/30 R21'), dauer: 0.08 },
  puls: { breite: 29, ms: 0.85, scharf: 0.98, hub: 0.1 }, streu: { zylinder: 0.05, takt: 0.06, blubber: 0.7, blubStaerke: 1 },
  abgas: { kruemmer: [4, 0.58, 4600], rohr: [7.8, 0.4, 1800], versatz: 0.02, kreuz: 0.35, treib: 2, rausch: 0.6, tpZu: 1200, tpAuf: 6200, reso: [[165, 1, 4], [370, 1.2, 3.5], [900, 1.4, 3.5], [1900, 1.6, 2]], hoehen: [-6, -1], breite: 0.42 },
  block: { reso: [[210, 1.3, 0.45], [580, 1.7, 0.4], [1450, 2.1, 0.22]] }, ansaugung: { pegel: 0.55, reso: [[235, 1.9, 0.8], [690, 2.3, 0.85], [1550, 2.7, 0.5]], rausch: 0.32, rauschF: 2400 },
  mechanik: { pegel: 0.16, f: 2800 }, elektro: { pegel: 0.035, hz: 21 }, knall: { f: 2300, koerper: 165, ms: 28, pegel: 1.05 }, schalt: { pegel: 0.5, f: 950, knall: 0.7 }, start: { dauer: 0.55, stoss: 2.4 } });
auto('chiron', { name: 'Bugatti W16 Quadturbo', bauart: 'W16', zyl: 16, hubraum: 8.0, aufladung: 'Quadturbo', leer: 700, limit: 6700, reise: 0.36, geschaetzt: ['Zündfolge (Veyron)', 'Übersetzungen', 'Achsübersetzung'],
  ...zuendung('1-14-9-4-7-12-15-6-13-8-3-16-11-2-5-10', 45, [[1, 2, 3, 4], [9, 10, 11, 12], [5, 6, 7, 8], [13, 14, 15, 16]], { 1: 0.2, 6: 0.3, 11: 0.25, 16: 0.35 }), getriebe: { art: 'dkg', i: [3.33, 2.07, 1.58, 1.19, 0.98, 0.81, 0.72], achse: 2.85, rad: rad('355/25 R21'), dauer: 0.12 },
  puls: { breite: 34, ms: 1, scharf: 0.6, hub: 0.15}, streu: { zylinder: 0.07, takt: 0.1, blubber: 0.6, blubStaerke: 1 },
  abgas: { kruemmer: [2.7, 0.44, 1900], rohr: [12.4, 0.5, 850], versatz: 0.05, kreuz: 0.5, treib: 0.9, rausch: 0.9, tpZu: 620, tpAuf: 2700, reso: [[64, 0.9, 5], [135, 1.1, 5], [330, 1.3, 4.5], [780, 1.5, 3]], hoehen: [-10, -4], hp: 32, breite: 0.34 },
  block: { reso: [[120, 1.1, 0.6], [280, 1.5, 0.5], [640, 2, 0.22]] }, ansaugung: { pegel: 0.3, reso: [[110, 1.6, 0.9], [280, 2, 0.8], [620, 2.4, 0.4]], rausch: 1, rauschF: 1100 },
  mechanik: { pegel: 0.14, f: 2000 }, lader: turbo({ zahl: 4, stufe: 0.53, f: [1300, 3500], pfeifen: 0.09, luft: 0.6, traege: 0.55, ab0: 0.14, voll: 0.58, ab: { f: 1300, dauer: 0.42, pegel: 0.75 } }),
  knall: { f: 950, koerper: 88, ms: 48, pegel: 1.1 }, schalt: { pegel: 0.35, f: 600, knall: 0.4 }, start: { dauer: 0.8, stoss: 2.1 } });

/** Lautheitsabgleich (werkzeug/kalibrieren.mjs): [Vollgas, ruhige Fahrt, Leerlauf]. Bei Vollgas sind alle Autos gleich laut, ruhige Fahrt liegt 7 bis 12 dB darunter. */
const PEGEL = { e60: [0.148, 2.499, 13.806], c63w204: [0.195, 2.392, 7.881], rs3: [0.288, 1.166, 9.509], r34: [0.21, 3.023, 19.071], gt3rs: [0.115, 2.888, 16.533], aventador: [0.094, 3.556, 14.399], golf: [0.207, 2.591, 20.826], gryaris: [0.121, 2.568, 20], mx5: [0.146, 2.495, 16.853], multipla: [0.202, 1.247, 19.666], manta: [0.192, 1.65, 12.962], m3e30: [0.123, 2.271, 12.626], evo2: [0.202, 2.301, 24.043], s15: [0.174, 2.395, 14.104], quattro: [0.202, 1.186, 7.354], m3e46csl: [0.147, 3.171, 20.988], m1e26: [0.105, 2.653, 16.785], supra: [0.302, 2.764, 17.195], m4f82: [0.145, 2.83, 12.726], m3: [0.223, 2.763, 18.127], m2g87: [0.13, 3.119, 15.68], gtr: [0.136, 2.639, 19.233], slsblack: [0.131, 2.275, 9.544], cls63: [0.33, 3.159, 19.999], gt63: [0.182, 2.843, 15.506], g63: [0.155, 2.853, 16.924], m5f90: [0.263, 2.621, 10.219], m3gtr: [0.096, 2.271, 11.943], rs6: [0.218, 3.146, 15.751], rsq8: [0.297, 3.212, 21.878], urus: [0.137, 2.878, 18.679], panamera: [0.287, 3.621, 15.744], c8: [0.162, 2.879, 15.393], hellcat: [0.149, 3.086, 13.508], f40: [0.123, 2.24, 7.715], mcl750: [0.175, 2.863, 10.166], sf90: [0.145, 2.274, 12.248], jesko: [0.16, 1.99, 7.648], jesko_od: [0.153, 1.873, 8.467], r8: [0.172, 1.603, 8.303], carreragt: [0.118, 2.515, 12.584], f812: [0.12, 2.281, 11.151], revuelto: [0.086, 2.812, 8.069], chiron: [0.116, 3.734, 11.043] };
/** Lautstärkeausgleich über die Drehzahl in Zehntel-dB, 25 bis 100 % der Höchstdrehzahl in Schritten von 5 %: [Vollgas, ruhige Last]; dritte Reihe: Leerlauf bis 25 % bei wenig Gas (werkzeug/kalibrieren.mjs) */
const KURVE = { e60: ['30 10 -15 -7 7 -11 -4 -32 -4 8 4 1 -10 -4 10 17', '21 12 -16 -10 8 -11 -4 -30 6 15 8 5 -11 -4 4 8', '0 -32 -51 -51 -47 -44 -29 0'], c63w204: ['23 8 6 3 -8 -6 -16 -6 -16 -15 -10 1 5 0 16 16', '16 4 24 7 -20 -20 -25 -2 -10 8 0 0 -2 -12 12 20', '0 15 -9 -30 -70 -29 -8 0'], rs3: ['17 6 3 0 4 -15 -13 -6 -5 -1 -17 -5 4 14 13 2', '-4 0 8 19 20 -10 -16 -12 -3 3 -26 -12 2 12 6 14', '0 -4 -14 -21 -26 -3 14 0'], r34: ['23 26 5 -8 -6 -16 -19 -8 -18 -18 -6 -1 0 15 19 13', '-2 16 5 -1 6 -7 -10 3 -14 -15 -5 0 -5 15 12 1', '0 1 2 -10 -16 -14 -14 0'], gt3rs: ['28 18 -8 -8 -11 -5 -15 -5 -6 -13 -2 -2 -5 4 15 15', '9 12 -7 -4 -4 1 -7 5 2 -13 -5 -4 -6 3 13 6', '0 -16 -30 -30 -33 -29 -10 0'], aventador: ['18 25 21 4 -26 -26 -10 -13 -15 2 -11 -16 -3 6 13 32', '4 23 25 11 -30 -26 1 -10 -14 4 -14 -18 0 6 5 30', '0 -20 -38 -61 -42 -18 -29 0'], golf: ['26 17 7 -2 -10 -17 -15 -12 -3 -10 -12 -12 -6 2 15 31', '-8 1 5 9 7 -1 -1 -1 6 -5 -10 -15 -10 -5 6 20', '0 -13 -16 -23 -16 -13 -1 0'], gryaris: ['24 11 4 10 -8 -18 -15 -17 -14 -12 -2 9 2 5 2 22', '-11 -5 6 26 9 -3 -7 -13 -8 -6 3 10 -1 -3 -11 14', '0 -14 -24 -22 -30 -16 -7 0'], mx5: ['23 11 10 13 -5 -13 -28 -25 -15 -7 -1 5 -8 0 7 32', '-4 0 16 26 8 -5 -24 -24 -13 -4 4 5 -9 -4 0 26', '0 -6 -13 -20 -25 -17 -7 0'], multipla: ['21 20 4 -3 -10 -12 -11 -6 -11 -12 -12 -8 -1 8 10 25', '-6 -1 -7 -4 -2 4 12 16 11 3 -6 -8 -5 -3 -7 4', '0 -15 -7 -7 -4 -4 -3 0'], manta: ['13 26 6 -2 -9 -14 -8 -1 -17 -19 -20 -4 2 15 16 16', '-13 12 10 10 0 -1 5 9 -10 -18 -28 -11 1 15 9 11', '0 -19 -4 -10 -5 -5 -4 0'], m3e30: ['8 10 -11 16 -7 -14 -6 -15 2 8 7 5 -5 -6 5 5', '-15 -4 -12 24 3 -5 0 -14 12 20 22 13 -12 -20 -9 -2', '0 -2 -13 -15 -19 -2 14 0'], evo2: ['27 4 6 1 -4 -25 3 0 -10 -20 -27 2 11 2 6 25', '-12 -12 6 5 7 -8 27 16 5 -12 -26 10 10 -12 -16 14', '0 -25 -34 -32 -33 -18 -2 0'], s15: ['27 14 3 -9 -9 -8 2 -14 -20 -18 -8 5 3 5 2 26', '4 5 6 -3 0 3 12 -7 -18 -20 -7 8 5 -1 -12 25', '0 -28 -28 -27 -28 -29 -19 0'], quattro: ['12 21 5 2 -10 -12 -20 -3 -8 -10 -6 1 -14 14 17 10', '-10 18 17 17 -4 -8 -17 1 -6 -13 -16 -9 -26 16 20 20', '0 -18 -31 -14 -11 -11 -12 0'], m3e46csl: ['11 4 0 -3 -5 -6 2 4 -5 -8 -8 -3 -3 2 7 9', '-13 -7 4 4 0 2 23 17 -2 -10 -11 -4 -10 -4 4 6', '0 -16 -26 -22 -17 -12 -5 0'], m1e26: ['13 8 12 -2 -8 -8 -6 -5 -8 3 -2 -16 -25 0 15 30', '-13 -10 10 5 6 11 8 6 2 9 0 -23 -36 -10 8 28', '0 -5 -18 -12 -14 -16 -7 0'], supra: ['26 25 13 -12 -13 -11 -26 -18 -6 -15 -10 2 5 4 18 18', '11 25 16 -9 -10 -8 -23 -12 0 -14 -8 0 1 1 19 13', '0 -26 -20 -2 -16 -10 -6 0'], m4f82: ['28 18 6 4 -2 -17 -33 -15 -10 -10 -13 -9 4 8 11 30', '14 15 10 12 4 -17 -33 -11 -7 -12 -15 -10 7 9 8 26', '0 -19 -15 -22 -15 2 3 0'], m3: ['24 11 18 -1 -24 -15 -5 -21 -19 3 -11 -12 12 23 5 10', '-2 7 28 5 -18 -8 0 -18 -14 9 -7 -14 13 17 -3 6', '0 -10 -25 -10 -4 -7 -9 0'], m2g87: ['27 19 4 4 -9 -25 -21 -8 -5 -19 -16 -5 14 11 9 20', '9 12 7 12 -5 -24 -17 1 -2 -18 -14 2 19 7 0 10', '0 -8 -9 -22 -4 13 0 0'], gtr: ['24 16 15 -9 -9 -7 -18 -27 -8 -6 -6 -3 1 3 15 20', '-5 10 24 2 1 -1 -14 -21 -1 -3 -5 -11 -9 -1 15 19', '0 -18 -17 -2 -10 -3 -3 0'], slsblack: ['15 8 6 7 -1 -11 -8 -18 -16 -10 -9 3 3 9 13 8', '-3 4 16 16 4 -9 -6 -21 -21 -10 -5 10 7 10 10 -1', '0 -9 -10 -15 -12 -20 -6 0'], cls63: ['16 12 -4 -1 -7 -4 -3 -10 -9 -10 6 -4 -3 -8 15 13', '-3 14 1 1 -3 -2 2 -8 -8 -9 10 -4 -3 -14 16 9', '0 -27 -56 -44 -18 -11 -13 0'], gt63: ['22 8 0 9 -8 -8 -5 -20 -8 -8 -17 2 -4 2 9 27', '9 10 5 18 -6 -6 -8 -23 -7 -8 -20 8 -6 -4 7 30', '0 -14 -11 -23 -32 -39 -12 0'], g63: ['24 7 -3 -8 -6 4 -4 -20 -16 -1 3 0 -2 4 7 12', '8 6 -1 -6 -1 10 -3 -20 -14 4 4 3 -1 1 1 6', '0 -26 -31 -35 -35 -27 -9 0'], m5f90: ['31 -3 -6 -6 -11 3 -15 -5 0 -4 7 -4 2 5 -1 9', '24 -2 -2 -4 -10 8 -15 -7 -4 -4 11 -6 -2 -1 -3 18', '0 -5 -24 -37 -47 -38 -22 0'], m3gtr: ['17 19 11 -18 -9 -5 -8 -1 2 -6 -7 -40 -8 8 15 31', '-11 9 18 -12 5 10 -1 10 7 -3 -16 -54 -16 5 14 34', '0 -6 -23 -10 -23 -3 -7 0'], rs6: ['18 5 11 -7 -1 -6 -8 -3 -18 -1 -18 -8 -7 7 22 14', '7 6 19 -7 0 -6 -4 1 -21 4 -25 -6 -11 8 22 12', '0 -1 -21 -36 -40 -19 7 0'], rsq8: ['12 17 -3 5 -5 3 -12 -5 -20 -12 -10 -3 -1 2 14 18', '-3 22 -1 6 -2 8 -10 -3 -21 -13 -9 -4 2 -2 13 17', '0 -23 -46 -45 -27 -7 -6 0'], urus: ['15 14 2 2 0 2 -16 -14 -8 -20 -17 0 -5 6 16 22', '-6 16 9 8 9 10 -15 -15 -11 -22 -19 3 -9 3 17 21', '0 -17 -11 -5 -12 -11 -12 0'], panamera: ['29 6 -5 0 -8 4 -9 -11 -7 -28 -2 -10 -2 9 6 27', '22 11 -1 6 -7 7 -11 -14 -8 -36 -3 -15 0 10 6 33', '0 -16 -21 -32 -37 -33 -23 0'], c8: ['9 4 8 -2 6 6 -7 -7 -2 -7 -33 -20 1 9 12 24', '-11 -1 11 5 17 13 -3 2 8 -12 -43 -26 -4 3 10 30', '0 -13 -19 -17 -16 11 13 0'], hellcat: ['21 -11 7 -4 -6 -3 0 1 0 0 -14 -12 -6 -2 10 18', '2 -19 12 6 0 2 10 9 5 0 -18 -18 -12 -4 10 17', '0 -24 -33 -42 -31 -25 -6 0'], f40: ['30 11 -16 -6 -4 -8 -11 -8 -4 0 -1 4 -4 -1 7 12', '16 0 -23 -2 9 5 0 -1 1 -3 -7 3 -10 -6 4 12', '0 -2 -14 -32 -13 -8 -2 0'], mcl750: ['31 9 -7 -10 -3 -12 -18 -18 1 2 1 4 7 7 -1 6', '19 3 -6 -5 6 -12 -21 -14 11 6 -3 5 15 7 -9 -1', '0 -10 -15 -28 -17 0 4 0'], sf90: ['22 3 -6 -3 -12 -17 -4 -7 -1 3 20 7 -6 0 10 -10', '-3 -5 0 7 -6 -11 3 -1 1 7 26 8 -8 1 3 -22', '0 -11 -28 -15 2 -6 1 0'], jesko: ['24 7 -22 -4 2 -5 -7 -5 2 1 1 -3 -6 3 9 3', '11 0 -24 -1 13 -1 -1 0 7 2 5 -5 -9 3 2 -2', '0 -23 -30 -41 -34 -17 1 0'], jesko_od: ['9 12 9 -15 -9 -4 -2 7 5 -1 -13 -28 -7 7 14 16', '-13 8 18 -12 -3 3 6 23 14 0 -29 -46 -12 8 14 22', '0 -14 -41 -47 -29 -16 -5 0'], r8: ['7 14 0 3 -5 -6 -8 -18 -1 1 -4 7 5 -23 13 14', '-9 16 12 11 -2 -6 -11 -19 6 4 -4 5 -10 -39 16 32', '0 3 -6 -26 -6 11 2 0'], carreragt: ['30 2 -24 -4 -3 -7 -5 1 4 15 -7 -15 1 7 -4 10', '13 -8 -30 3 10 1 5 6 8 18 -3 -16 -3 3 -12 7', '0 -5 -17 -49 -23 -7 -2 0'], f812: ['24 21 3 -17 -10 -11 13 -8 -13 -35 -15 2 6 24 -1 19', '10 20 11 -21 -9 -7 23 -3 -16 -37 -12 1 3 28 -10 18', '0 -39 -69 -50 -13 -43 -29 0'], revuelto: ['30 9 -4 -13 -16 7 15 -21 -28 -12 -3 13 4 -17 12 23', '25 10 -8 -18 -14 19 26 -24 -30 -11 -4 9 0 -21 12 27', '0 -22 -29 -38 -49 -50 -28 0'], chiron: ['19 3 11 0 5 -10 -7 -27 -16 -11 -8 3 3 12 10 11', '16 0 16 1 10 -8 -5 -35 -15 -19 -10 9 4 17 13 6', '0 -24 -39 -20 -19 -39 -42 0'] };
// Eigenes Objekt je Auto: ohne die Kopie teilen sich alle Autos ohne eigene Pegelangaben das aus GRUND und das letzte überschreibt alle.
for (const k in P) { const [gesamt, reise, leer] = PEGEL[k] || [0.25, 1, 1]; const [voll, ruhe, tief] = (KURVE[k] || []).map((z) => z.split(' ').map((x) => x / 10)); P[k].pegel = { ...P[k].pegel, gesamt, reise, leer, voll, ruhe, tief }; }

export const MOTORPROFILE = P;
/** Profil eines Autos; unbekannte Autos bekommen das des Startautos, nie Stille */
export const motorprofil = (key) => P[key] || P.golf || P.e60;
