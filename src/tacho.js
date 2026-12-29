// Tacho unten links: Skala bis zum Tacho-Ende des Autos, rote Marke bei der Vmax, Nadel und Zahl.
// Ein einziges SVG; pro Bild werden nur Nadel, Bogen und Zahl geändert.
// HUD-Regeln nach dem Skill „game-ui-frontend“ (openai/plugins, MIT): kompakt am Rand, Mitte und Auto frei.
import { th } from './i18n.js?v=20261229210547';

const C = 100;                    // Mittelpunkt im viewBox 0..200
const A0 = 140, SWEEP = 260;      // Skala von 140° (unten links) im Uhrzeigersinn über 260°
const rad = (d) => (d * Math.PI) / 180;
const pt = (a, r) => [C + r * Math.cos(rad(a)), C + r * Math.sin(rad(a))];
const f1 = (n) => n.toFixed(1);

function arcPath(r, a0, a1) {
  const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M${f1(x0)} ${f1(y0)} A${r} ${r} 0 ${large} 1 ${f1(x1)} ${f1(y1)}`;
}

// Schrittweite der Zahlen: höchstens 7 Abschnitte
function labelStep(max) {
  for (const s of [20, 30, 40, 50, 60, 80, 100]) if (max / s <= 7) return s;
  return 100;
}

export class Tacho {
  constructor(el) {
    this.el = el;
    this.max = 260;
    this.vmax = 200;
    this.shown = 0;       // angezeigte (geglättete) Geschwindigkeit
    this.textT = 0;
    this.lastText = '';
  }

  angle(v) { return A0 + SWEEP * Math.max(0, Math.min(1, v / this.max)); }

  /** Skala für ein Auto aufbauen: car = { tacho, vmax } */
  setCar(car) {
    this.max = car.tacho || 260;
    this.vmax = car.vmax || 200;
    const step = labelStep(this.max);
    const minor = step / (step % 20 === 0 ? 4 : 3);
    let ticks = '', labels = '';
    for (let v = 0; v <= this.max + 0.01; v += minor) {
      const major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
      const a = this.angle(v);
      const [x0, y0] = pt(a, 84), [x1, y1] = pt(a, major ? 72 : 78);
      ticks += `<line x1="${f1(x0)}" y1="${f1(y0)}" x2="${f1(x1)}" y2="${f1(y1)}" class="${major ? 'tk M' : 'tk'}"/>`;
      if (major) {
        const [lx, ly] = pt(a, 59);
        labels += `<text x="${f1(lx)}" y="${f1(ly + 4)}" class="tl">${Math.round(v)}</text>`;
      }
    }
    const av = this.angle(this.vmax);
    const [mx0, my0] = pt(av, 90), [mx1, my1] = pt(av, 70);
    this.el.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="97" class="tbg"/>
      <path d="${arcPath(86, A0, A0 + SWEEP)}" class="ttrack"/>
      <path d="${arcPath(86, av, A0 + SWEEP)}" class="tred"/>
      <path d="${arcPath(86, A0, A0 + SWEEP)}" class="tval" pathLength="1000" stroke-dasharray="1000" stroke-dashoffset="1000"/>
      ${ticks}${labels}
      <line x1="${f1(mx0)}" y1="${f1(my0)}" x2="${f1(mx1)}" y2="${f1(my1)}" class="tvmax"/>
      <g class="tneedle" transform="rotate(${A0} 100 100)">
        <path d="M100 96.6 L181 99.4 L181 100.6 L100 103.4 Z"/>
      </g>
      <circle cx="100" cy="100" r="9" class="tcap"/>
      <text x="100" y="150" class="tnum">0</text>
      <text x="100" y="166" class="tunit" data-t="run.speedUnit">${th('run.speedUnit')}</text>
    </svg>`;
    this.needle = this.el.querySelector('.tneedle');
    this.val = this.el.querySelector('.tval');
    this.num = this.el.querySelector('.tnum');
    this.lastText = '';
    this.update(this.shown, false, 1);
  }

  /** v = km/h, nitro = Nitro an, dt = Sekunden seit dem letzten Bild */
  update(v, nitro, dt) {
    if (!this.needle) return;
    this.shown += (v - this.shown) * (1 - Math.exp(-14 * dt));
    const a = this.angle(this.shown);
    this.needle.setAttribute('transform', `rotate(${a.toFixed(2)} 100 100)`);
    this.val.setAttribute('stroke-dashoffset', (1000 * (1 - Math.max(0, Math.min(1, this.shown / this.max)))).toFixed(1));
    this.el.classList.toggle('nitro', !!nitro);
    this.el.classList.toggle('over', this.shown > this.vmax + 1);
    // Zahl ruhiger aktualisieren, damit sie lesbar bleibt
    this.textT += dt;
    if (this.textT > 0.08) {
      this.textT = 0;
      const t = String(Math.round(this.shown));
      if (t !== this.lastText) { this.num.textContent = t; this.lastText = t; }
    }
  }
}
