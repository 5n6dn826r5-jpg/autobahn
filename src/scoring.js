// Punkte, Combo und Multiplikator laut Konzept.
// Jede Aktion (außer Strecke/Ausfahrt) verlängert die Combo; 4 s ohne Aktion beendet sie.
// Multiplikator: x2 ab der 2. Aktion, x3 ab der 4., x4 ab der 7., x5 ab der 10.

export const ACTIONS = {
  knapp:       { label: 'Knapp überholt', pts: 100 },
  haarscharf:  { label: 'Haarscharf', pts: 250 },
  doppel:      { label: 'Doppelter Spurwechsel', pts: 150 },
  slalom:      { label: 'Slalom', pts: 300 },
  luecke:      { label: 'Durch die Lücke', pts: 300 },
  kolonne:     { label: 'Kolonne', pts: 400 },
  elefant:     { label: 'Elefantenrennen überholt', pts: 250 },
  lastsecond:  { label: 'Last Second', pts: 200 },
  windschatten:{ label: 'Windschatten', pts: 150 },
  rechts:      { label: 'Rechts überholt', pts: 150 },
  baustelle:   { label: 'Baustelle gemeistert', pts: 150 },
  rettungsgasse: { label: 'Rettungsgasse gebildet', pts: 400 },
  wach:        { label: 'Wach geblieben', pts: 200 },
  ausfahrt:    { label: 'Ausfahrt', pts: 500, flat: true },
  rausch:      { label: 'Ausfahrt im Rausch', pts: 1000, flat: true },
  meister:     { label: 'Combo-Meister', pts: 1000, flat: true },
  draengler:   { label: 'Drängler ausgewichen', pts: 300 },
  abgehaengt:  { label: 'Polizei abgehängt', pts: 2000 },
  gecrasht:    { label: 'Polizei gecrasht', pts: 1500 },
  ausgetrickst:{ label: 'Polizei ausgetrickst', pts: 300 },
  blitzer:     { label: 'Geblitzt', pts: 0, flat: true },
  kontrolle:   { label: 'Kontrolle zurückgewonnen', pts: 1000, flat: true },   // Punkte aus config.js KONTROLLVERLUST   // Punkte nach Tempo (config.js SHOULDER_EVENTS.radar)
};

const COMBO_TIME = 4;
const fmt = (n) => Math.round(n).toLocaleString('de-DE');

export class Score {
  constructor(el) {
    this.el = el;           // { score, mult, bar, popups }
    this.reset();
  }

  reset() {
    this.total = 0;
    this.count = 0;
    this.comboT = 0;
    this.master = false;
    this.distAcc = 0;
    this.stats = {};
    this.earned = {};        // Punkte je Aktion (für die Ergebnis-Karte)
    this.distPts = 0;
    this.chase = 1;          // Polizei-Verfolgung (Etappe 3): x2
    this.nitro = 1;          // Nitro: x2
    this.rows = [];          // belegte Zeilen der Einblendungen
    if (this.factor === undefined) this.factor = 1;   // Geisterfahrer: weniger je Aktion (viel mehr Begegnungen)
    this.render();
  }

  get mult() {
    const c = this.count;
    return c >= 10 ? 5 : c >= 7 ? 4 : c >= 4 ? 3 : c >= 2 ? 2 : 1;
  }

  action(key, label, flatPts) {
    const a = ACTIONS[key];
    let pts;
    let m = 1;
    if (a.flat) {
      pts = flatPts ?? a.pts;
    } else {
      this.count++;
      this.comboT = COMBO_TIME;
      m = this.mult * this.chase * this.nitro * (this.boost || 1);   // boost: Battle-Pass Start-Multiplikator
      pts = (this.factor === 1 ? a.pts : Math.round(a.pts * this.factor / 5) * 5) * m;
    }
    this.total += pts;
    this.stats[key] = (this.stats[key] || 0) + 1;
    this.earned[key] = (this.earned[key] || 0) + pts;
    if (this.onAction) this.onAction(key, pts, a.flat ? 1 : this.mult);
    this.popup(label || a.label, pts, m);
    if (!a.flat && this.mult === 5 && !this.master) {
      this.master = true;
      this.action('meister');
    }
    this.render();
    return pts;
  }

  distance(m) {
    this.distAcc += m;
    while (this.distAcc >= 100) {
      this.distAcc -= 100;
      this.total += 10 * this.nitro;
      this.distPts += 10 * this.nitro;
    }
  }

  update(dt) {
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) {
        this.count = 0;
        this.master = false;
      }
    }
    this.render();
  }

  /** Anzeige vormerken: Gerechnet wird in Teilschritten, geschrieben nur einmal je Bild (zeige) */
  render() { this.neu = true; }
  zeige() {
    if (!this.neu) return;
    this.neu = false;
    const { score, mult, bar } = this.el;
    score.textContent = fmt(this.total);
    const m = this.mult * this.chase * this.nitro * (this.boost || 1);
    const mt = `×${String(m).replace('.', ',')}`;
    if (mult.textContent !== mt) mult.textContent = mt;                 // nur bei neuer Stufe, sonst jedes Bild ein neuer Textknoten
    const wrap = mult.parentElement;
    wrap.classList.toggle('on', m > 1);
    const grund = [this.nitro > 1 && 'Nitro', this.chase > 1 && 'Polizei', this.boost > 1 && 'Boost'].filter(Boolean).join(' · ');
    if (wrap.dataset.grund !== grund) wrap.dataset.grund = grund;
    const level = String(Math.min(5, Math.floor(m)));
    if (wrap.dataset.level !== level) {
      // kurzer Puls bei jeder neuen Stufe
      if (m > Number(wrap.dataset.level || 1)) { wrap.classList.remove('bump'); void wrap.offsetWidth; wrap.classList.add('bump'); }
      wrap.dataset.level = level;
    }
    wrap.classList.toggle('chase', this.chase > 1);
    wrap.classList.toggle('nitro', this.nitro > 1);
    bar.style.transform = `scaleX(${Math.max(0, this.comboT / COMBO_TIME)})`;
  }

  popup(label, pts, m) {
    const da = this.rows.find((r) => r.label === label);
    if (da) {                                   // gleiches Manöver, solange die Zeile steht: zusammenfassen
      da.n++; da.pts += pts; this.zeile(da, m);
      this.el.popups.appendChild(da.el);         // neu einhängen: Einblendung beginnt von vorn
      this.ablauf(da);
      return;
    }
    const d = document.createElement('div');
    d.className = 'pop';
    // unterste freie Zeile nehmen, damit sich nichts überlagert
    const pops = this.el.popups;
    if (this.rows.length >= 3) {
      const old = this.rows.shift();
      old.el.remove();
    }
    let row = 0;
    while (this.rows.some((r) => r.row === row)) row++;
    const entry = { row, el: d, label, n: 1, pts, t: 0 };
    this.rows.push(entry);
    d.style.setProperty('--row', String(row));
    this.zeile(entry, m);
    pops.appendChild(d);
    this.ablauf(entry);
  }
  zeile(r, m) {
    r.el.classList.toggle('big', r.pts >= 1000);
    r.el.innerHTML = `<span class="pl">${r.label}${r.n > 1 ? ` ${r.n}×` : ''}</span><span class="pp">+${fmt(r.pts)}</span>${m > 1 ? `<span class="pm">×${String(m).replace('.', ',')}</span>` : ''}`;
  }
  ablauf(r) {
    clearTimeout(r.t);
    r.t = setTimeout(() => {
      r.el.remove();
      const i = this.rows.indexOf(r);
      if (i >= 0) this.rows.splice(i, 1);
    }, 1100);
  }

  clearPopups() {
    for (const r of this.rows) r.el.remove();
    this.rows = [];
  }

  format(n = this.total) { return fmt(n); }
}
