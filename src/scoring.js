// Punkte, Combo und Multiplikator laut Konzept.
// Jede Aktion (außer Strecke/Ausfahrt) verlängert die Combo; 4 s ohne Aktion beendet sie.
// Multiplikator: x2 ab der 2. Aktion, x3 ab der 4., x4 ab der 7., x5 ab der 10.

import { t, esc, zahl, dez, plus, beiWechsel } from './i18n.js?v=20261230013504';

export const ACTIONS = {
  knapp:       { get label() { return t('score.action.closePass'); }, pts: 100 },
  haarscharf:  { get label() { return t('score.action.veryClosePass'); }, pts: 250 },
  doppel:      { get label() { return t('score.action.doubleLaneChange'); }, pts: 150 },
  slalom:      { get label() { return t('score.action.slalom'); }, pts: 300 },
  luecke:      { get label() { return t('score.action.throughGap'); }, pts: 300 },
  kolonne:     { get label() { return t('score.action.convoy'); }, pts: 400 },
  elefant:     { get label() { return t('score.action.truckRace'); }, pts: 250 },
  lastsecond:  { get label() { return t('score.action.lastSecond'); }, pts: 200 },
  windschatten:{ get label() { return t('score.action.slipstream'); }, pts: 150 },
  rechts:      { get label() { return t('score.action.passedOnRight'); }, pts: 150 },
  baustelle:   { get label() { return t('score.action.roadworks'); }, pts: 150 },
  rettungsgasse: { get label() { return t('score.action.emergencyLane'); }, pts: 400 },
  wach:        { get label() { return t('score.action.stayedAwake'); }, pts: 200 },
  ausfahrt:    { get label() { return t('score.action.exit'); }, pts: 500, flat: true },
  rausch:      { get label() { return t('score.action.exitRush'); }, pts: 1000, flat: true },
  meister:     { get label() { return t('score.action.comboMaster'); }, pts: 1000, flat: true },
  draengler:   { get label() { return t('score.action.tailgaterDodged'); }, pts: 300 },
  abgehaengt:  { get label() { return t('score.action.policeEscaped'); }, pts: 2000 },
  gecrasht:    { get label() { return t('score.action.policeCrashed'); }, pts: 1500 },
  ausgetrickst:{ get label() { return t('score.action.policeTricked'); }, pts: 300 },
  blitzer:     { get label() { return t('score.action.speedCamera'); }, pts: 0, flat: true },
  kontrolle:   { get label() { return t('score.action.controlRegained'); }, pts: 1000, flat: true },   // Punkte aus config.js KONTROLLVERLUST   // Punkte nach Tempo (config.js SHOULDER_EVENTS.radar)
};

const COMBO_TIME = 4;

export class Score {
  constructor(el) {
    this.el = el;           // { score, mult, bar, popups }
    this.txt = {};          // zuletzt gebildete Texte: nur bei geändertem Wert neu (zeige läuft je Bild)
    beiWechsel(() => { this.txt = {}; this.render(); this.zeige(); });   // auch in der Pause, dort läuft zeige nicht
    this.reset();
  }

  reset() {
    this.total = 0;
    this.count = 0;
    this.comboT = 0;
    this.master = false;
    this.langsam = false;    // stark abgebremst (main.js): Punkte ja, aber die Combo wächst nicht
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
      if (!this.langsam) { this.count++; this.comboT = COMBO_TIME; }
      m = this.mult * this.chase * this.nitro * (this.boost || 1);   // boost: Battle-Pass Start-Multiplikator
      pts = (this.factor === 1 ? a.pts : Math.round(a.pts * this.factor / 5) * 5) * m;
    }
    this.total += pts;
    this.stats[key] = (this.stats[key] || 0) + 1;
    this.earned[key] = (this.earned[key] || 0) + pts;
    if (this.onAction) this.onAction(key, pts, a.flat ? 1 : this.mult);
    this.popup(label || a.label, pts, m, label || key);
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
    const { score, mult, bar } = this.el, T = this.txt;
    if (T.total !== this.total) { T.total = this.total; T.punkte = zahl(this.total); }
    score.textContent = T.punkte;
    const m = this.mult * this.chase * this.nitro * (this.boost || 1);
    if (T.m !== m) { T.m = m; T.mult = `×${dez(m, 0, 2)}`; }
    if (mult.textContent !== T.mult) mult.textContent = T.mult;                 // nur bei neuer Stufe, sonst jedes Bild ein neuer Textknoten
    const wrap = mult.parentElement;
    wrap.classList.toggle('on', m > 1);
    const g = (this.nitro > 1 ? 1 : 0) + (this.chase > 1 ? 2 : 0) + (this.boost > 1 ? 4 : 0);
    if (T.g !== g) { T.g = g; T.grund = [g & 1 && t('score.reason.nitro'), g & 2 && t('score.reason.police'), g & 4 && t('score.reason.boost')].filter(Boolean).join(' · '); }
    if (wrap.dataset.grund !== T.grund) wrap.dataset.grund = T.grund;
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

  /** label: fertiger Text (t, nicht th). id: gleiche Kennung = gleiche Zeile */
  popup(label, pts, m, id = label) {
    const da = this.rows.find((r) => r.id === id);
    if (da) {                                   // gleiches Manöver, solange die Zeile steht: zusammenfassen
      da.label = label; da.n++; da.pts += pts; this.zeile(da, m);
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
    const entry = { row, el: d, id, label, n: 1, pts, t: 0 };
    this.rows.push(entry);
    d.style.setProperty('--row', String(row));
    this.zeile(entry, m);
    pops.appendChild(d);
    this.ablauf(entry);
  }
  zeile(r, m) {
    r.el.classList.toggle('big', r.pts >= 1000);
    r.el.innerHTML = `<span class="pl">${esc(r.n > 1 ? t('score.popup.repeated', { action: r.label, count: r.n }) : r.label)}</span><span class="pp">${plus(r.pts)}</span>${m > 1 ? `<span class="pm">×${dez(m, 0, 2)}</span>` : ''}`;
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

  format(n = this.total) { return zahl(n); }
}
