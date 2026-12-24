// Automatische Bildqualität in Stufen. Zuerst weichen Spiegelungen, Schattenreichweite und Deko, die Auflösung zuletzt.
// Keine Stufe übersetzt Shader neu (das wäre selbst ein Hänger). Verkehr, Markierungen und Regeln bleiben auf jeder Stufe gleich.
// Mit Hysterese: runter nach 2 schlechten Messungen, rauf erst nach 5 guten; eine Stufe, die sich nicht hält, wird nicht wieder versucht.
export const STUFEN = [
  { spiegel: 1, schatten: 1, deko: 1, dpr: 1 },
  { spiegel: 0, schatten: 1, deko: 1, dpr: 1 },
  { spiegel: 0, schatten: 0.5, deko: 1, dpr: 1 },
  { spiegel: 0, schatten: 0.5, deko: 0.6, dpr: 1 },
  { spiegel: 0, schatten: 0.5, deko: 0.6, dpr: 0.85 },
  { spiegel: 0, schatten: 0, deko: 0.4, dpr: 0.72 },
  { spiegel: 0, schatten: 0, deko: 0.4, dpr: 0.6 },
];
const FENSTER = 2, WARM = 1.5, RUNTER = 2, RAUF = 5, RUHE = 6;

export class Bildqualitaet {
  /** anwenden(stufe): Werte übernehmen; ziel(): angestrebte Bilder je Sekunde */
  constructor(anwenden, ziel = () => 60) { this.anwenden = anwenden; this.ziel = ziel; this.an = false; this.start(false); }
  /** an = automatisch regeln; sonst volle Stufe und keine Messung */
  start(an) {
    this.an = an; this.stufe = 0; this.sperre = -1; this.warm = 0; this.gut = 0; this.schlecht = 0; this.seit = 99; this.zuletzt = 0;
    this.neu();
    this.anwenden(STUFEN[0], 0);
  }
  neu() { this.t = 0; this.n = 0; }
  /** je gezeichnetem Bild: raw = echte Zeit seit dem letzten Bild (s) */
  bild(raw) {
    if (!this.an) return;
    if (raw > 0.25) { this.neu(); this.warm = 0; return; }       // Laden, Menü oder Hintergrund: zählt nicht
    if (this.warm < WARM) { this.warm += raw; return; }
    this.t += raw; this.n++; this.seit += raw;
    if (this.t < FENSTER) return;
    const fps = this.n / this.t, z = this.ziel(); this.neu();
    if (fps < z * 0.87) { this.schlecht++; this.gut = 0; } else if (fps > z * 0.96) { this.gut++; this.schlecht = 0; } else { this.gut = 0; this.schlecht = 0; }
    // weit unter dem Ziel: nicht erst zwei Fenster abwarten
    if ((this.schlecht >= RUNTER || (this.schlecht && fps < z * 0.6)) && this.stufe < STUFEN.length - 1) {
      if (this.zuletzt === 1 && this.seit < 20) this.sperre = this.stufe;      // gerade erst hochgestuft und nicht gehalten
      this.setze(this.stufe + 1, -1);
    } else if (this.gut >= RAUF && this.stufe > 0 && this.stufe - 1 !== this.sperre && this.seit > RUHE) this.setze(this.stufe - 1, 1);
  }
  setze(s, richtung) {
    this.stufe = s; this.zuletzt = richtung; this.seit = 0; this.gut = 0; this.schlecht = 0; this.warm = WARM - 0.4;
    this.anwenden(STUFEN[s], s);
  }
}
