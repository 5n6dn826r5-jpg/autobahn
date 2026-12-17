// HIGHWAY OVERDOSE – Bilder für Battle-Pass-Belohnungen (SVG und CSS, keine Bilddateien).
//
// Stil-Leitfaden (für alle Icons gleich):
//  • Raster 64×64, Licht von oben links, Strich 2,4 (Umrisse) bzw. 1,6 (Details), runde Enden.
//  • Farben: Anthrazit #15171c (Flächen), Silber-Metall (Verlauf hell oben → dunkel unten), Racing Red #ff2438,
//    Gold #f2b530 nur für Credits/Legendär, Weiß für Glanzlichter. Schrift Barlow Condensed kursiv.
//  • Seltenheit steckt im Hintergrund-Schein der Bildfläche (CSS --rc), nicht im Icon selbst.
//  • Bewegung nur über transform/opacity (CSS), läuft nur auf sichtbaren Karten (.vis) und nie bei „Animationen reduzieren“.
import { BOOSTS, TITLES } from './pass-config.js?v=20261217180427';
import { PASS_PAINTS } from './optik.js?v=20261217180427';

const S = (inner, cls = '') => `<svg class="pi ${cls}" viewBox="0 0 64 64" aria-hidden="true">${inner}</svg>`;
const MET = 'url(#hoMet)', RED = 'url(#hoRed)', GOLD = 'url(#hoGold)', DARK = '#15171c';

/** gemeinsame Verläufe einmal ins Dokument */
export function ensureDefs() {
  if (document.getElementById('hoDefs')) return;
  const d = document.createElement('div');
  d.innerHTML = `<svg id="hoDefs" width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
    <linearGradient id="hoMet" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#b9c0c8"/><stop offset=".55" stop-color="#8d949d"/><stop offset="1" stop-color="#d9dde3"/></linearGradient>
    <linearGradient id="hoRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a76"/><stop offset=".5" stop-color="#ff2438"/><stop offset="1" stop-color="#a80f1d"/></linearGradient>
    <linearGradient id="hoGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset=".45" stop-color="#f2b530"/><stop offset="1" stop-color="#a86d10"/></linearGradient>
    <linearGradient id="hoBlue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bcd6ff"/><stop offset=".5" stop-color="#3d8bff"/><stop offset="1" stop-color="#173f99"/></linearGradient>
    ${['1f5bff', 'ff2bd6', 'ff2a0a', 'ff9a1a', 'ff1020', '2236ff'].map((c) => `<radialGradient id="ug${c}"><stop offset="0" stop-color="#${c}" stop-opacity="1"/><stop offset=".55" stop-color="#${c}" stop-opacity=".45"/><stop offset="1" stop-color="#${c}" stop-opacity="0"/></radialGradient>`).join('')}
  </defs></svg>`;
  document.body.appendChild(d.firstChild);
}

// ---------------------------------------------------------------- Bausteine
const coin = (x, y, r = 8) => `<ellipse cx="${x}" cy="${y + 2.5}" rx="${r}" ry="${r * 0.42}" fill="#8a5a10"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.42}" fill="${GOLD}" stroke="#6b4508" stroke-width="1"/><ellipse cx="${x}" cy="${y}" rx="${r * 0.55}" ry="${r * 0.22}" fill="none" stroke="#fff1b8" stroke-width="1" opacity=".7"/>`;
const stack = (x, y, n, r = 8) => Array.from({ length: n }, (_, i) => coin(x, y - i * 3.6, r)).join('');
const tyre = (x, y, r = 12) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0c0d10" stroke="#2b2e35" stroke-width="2"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="${MET}"/><circle cx="${x}" cy="${y}" r="${r * 0.18}" fill="#3a3f47"/>${[0, 72, 144, 216, 288].map((a) => `<line x1="${x}" y1="${y}" x2="${x + Math.cos(a * Math.PI / 180) * r * 0.5}" y2="${y + Math.sin(a * Math.PI / 180) * r * 0.5}" stroke="#4a4f58" stroke-width="1.6"/>`).join('')}`;
// flaches Auto in Seitenansicht (Silhouette), Front rechts
const carSide = (fill = '#1b1e24', stroke = '#3a3f47') => `<path d="M6 40 L8 33 Q10 30 16 29 L24 22 Q27 20 32 20 L42 20 Q46 20 49 23 L54 28 Q59 29 60 33 L60 40 Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M25 28 L30 23 L40 23 L44 28 Z" fill="#0b0c0f" opacity=".85"/><circle cx="18" cy="41" r="5.5" fill="#0c0d10" stroke="#2b2e35" stroke-width="1.6"/><circle cx="48" cy="41" r="5.5" fill="#0c0d10" stroke="#2b2e35" stroke-width="1.6"/>`;
const waves = (x, y, n = 3) => Array.from({ length: n }, (_, i) => `<path class="wv w${i}" d="M${x + i * 6} ${y - 7 - i * 3} Q${x + 5 + i * 7} ${y} ${x + i * 6} ${y + 7 + i * 3}" fill="none" stroke="#ff2438" stroke-width="2.4" stroke-linecap="round"/>`).join('');

// ---------------------------------------------------------------- Boosts (jeder eigen)
const BOOST = {
  xp: () => S(`<path d="M32 6 L54 18 L54 44 L32 58 L10 44 L10 18 Z" fill="${DARK}" stroke="${MET}" stroke-width="2.4" stroke-linejoin="round"/>
    <text x="32" y="27" text-anchor="middle" class="pit" font-size="11" fill="#d9dde3">2×</text><text x="32" y="45" text-anchor="middle" class="pit" font-size="18" fill="${RED}">XP</text>
    <g class="up"><path d="M51 14 l5 -6 l5 6" fill="none" stroke="#ff2438" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M51 22 l5 -6 l5 6" fill="none" stroke="#ff2438" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/></g>`, 'anim'),
  cr: () => S(`${stack(22, 54, 5, 15)}${stack(44, 57, 3, 13)}<rect x="34" y="6" width="26" height="15" rx="3" fill="${DARK}" stroke="${GOLD}" stroke-width="1.8"/><text x="47" y="18" text-anchor="middle" class="pit" font-size="11" fill="#f2b530">2×</text>`),
  puffer: () => S(`<path d="M32 18 L50 24 L50 38 Q50 50 32 58 Q14 50 14 38 L14 24 Z" fill="${DARK}" stroke="${MET}" stroke-width="2.4" stroke-linejoin="round"/>
    <g class="blink"><path d="M24 20 Q24 8 32 8 Q40 8 40 20 Z" fill="url(#hoBlue)"/><path d="M20 10 l-5 -3 M44 10 l5 -3 M32 3 v-2" stroke="#3d8bff" stroke-width="2" stroke-linecap="round"/></g>
    <rect x="22" y="19" width="20" height="3.5" rx="1.5" fill="#2b2e35"/><path d="M25 38 l5 5 l10 -11" fill="none" stroke="#5bd16b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`, 'anim'),
  start: () => S(`<rect x="10" y="6" width="22" height="52" rx="6" fill="${DARK}" stroke="${MET}" stroke-width="2.4"/>
    <circle cx="21" cy="18" r="6" fill="#4a0a10"/><circle cx="21" cy="32" r="6" fill="#4a0a10"/><circle class="go" cx="21" cy="46" r="6" fill="#2ee86b"/>
    <rect x="34" y="36" width="27" height="17" rx="3" fill="${RED}"/><text x="47.5" y="49" text-anchor="middle" class="pit" font-size="12" fill="#fff">×1,5</text>`, 'anim'),
  chance: () => S(`<path class="beat" d="M32 56 Q8 40 8 24 Q8 12 20 12 Q28 12 32 20 Q36 12 44 12 Q56 12 56 24 Q56 40 32 56 Z" fill="${RED}" stroke="#7a0a14" stroke-width="1.6"/>
    <text x="32" y="38" text-anchor="middle" class="pit" font-size="15" fill="#fff">+1</text><path d="M44 16 Q48 16 49 20" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7"/>`, 'anim'),
};

// ---------------------------------------------------------------- Credits: Stapelgröße nach Betrag
function crIcon(n) {
  if (n >= 10000) return S(`<rect x="8" y="22" width="48" height="32" rx="5" fill="${MET}" stroke="#5d636c" stroke-width="1.6"/><path d="M24 22 v-6 q0 -4 4 -4 h8 q4 0 4 4 v6" fill="none" stroke="${MET}" stroke-width="3.2"/>
    <rect x="8" y="33" width="48" height="8" fill="${GOLD}"/><rect x="28" y="30" width="8" height="14" rx="2" fill="${DARK}" stroke="#f2b530" stroke-width="1.4"/>${coin(50, 56, 6)}${coin(14, 57, 5)}`);
  if (n >= 4000) return S(`<rect x="30" y="16" width="28" height="15" rx="2" fill="#1f6e3a" stroke="#5bd16b" stroke-width="1.4" transform="rotate(-12 44 24)"/><text x="44" y="27" text-anchor="middle" class="pit" font-size="9" fill="#c9f5d6" transform="rotate(-12 44 24)">CR</text>${stack(20, 54, 5, 15)}${stack(44, 57, 3, 13)}`);
  return S(`${stack(32, 54, n >= 2000 ? 5 : 4, 17)}`);
}

// ---------------------------------------------------------------- Unterboden: Auto über Lichtschein, Ablauf wie im Spiel
const UGC = { pulse: ['1f5bff', '1f5bff'], cycle: ['1f5bff', 'ff2bd6'], glut: ['ff2a0a', 'ff9a1a'], police: ['2236ff', 'ff1020'], nightblue: ['2236ff', '2236ff'] };
function ugIcon(mode) {
  const [a, b] = UGC[mode] || UGC.pulse;
  return S(`<g class="ug m-${mode}"><ellipse class="g1" cx="33" cy="49" rx="34" ry="11" fill="url(#ug${a})"/><ellipse class="g2" cx="33" cy="49" rx="34" ry="11" fill="url(#ug${b})"/>
    <line class="g1" x1="9" y1="43.5" x2="57" y2="43.5" stroke="#${a}" stroke-width="1.8"/><line class="g2" x1="9" y1="43.5" x2="57" y2="43.5" stroke="#${b}" stroke-width="1.8"/></g>
    <g transform="translate(-4.2 -3.4) scale(1.13)">${carSide('#22262e', '#4a4f58')}</g>`, 'anim');
}

// ---------------------------------------------------------------- Reifenqualm, Burnout
const SMOKE_C = { smoke_white: '#eef0f6', smoke_lila: '#ae57ff', smoke_red: '#ff3844' };
function smokeIcon(col, marks = false) {
  return S(`${marks ? '<path d="M2 58 H44 M6 62 H50" stroke="#2b2e35" stroke-width="3" stroke-linecap="round"/>' : ''}
    <g class="smk"><circle class="pf p0" cx="40" cy="38" r="14" fill="${col}" opacity=".75"/><circle class="pf p1" cx="52" cy="26" r="11" fill="${col}" opacity=".6"/><circle class="pf p2" cx="56" cy="44" r="9" fill="${col}" opacity=".5"/><circle class="pf p3" cx="42" cy="16" r="7" fill="${col}" opacity=".4"/></g>
    ${tyre(22, 42, 19)}`, 'anim');
}

// ---------------------------------------------------------------- Auspuff (von hinten)
function exhaustIcon(kind) {
  const flame = kind === 'exhaust_backfire'
    ? `<g class="bang"><path d="M32 6 L36 22 L50 12 L42 26 L58 28 L42 34 L52 46 L36 38 L32 54 L28 38 L12 46 L22 34 L6 28 L22 26 L14 12 L28 22 Z" fill="#ffd36b"/><circle cx="32" cy="30" r="8" fill="#fff6d8"/></g>
       <g class="spk"><path d="M8 8 l4 4 M58 10 l-4 4 M6 52 l4 -3 M58 54 l-4 -3" stroke="#ffb24a" stroke-width="2" stroke-linecap="round"/></g>`
    : `<g class="flm"><path d="M32 4 Q42 16 40 26 Q48 20 50 30 Q50 44 32 46 Q14 44 14 30 Q16 20 24 26 Q22 16 32 4 Z" fill="#ff7a1a"/><path d="M32 14 Q38 22 37 30 Q42 28 42 34 Q41 42 32 42 Q23 42 22 34 Q22 28 27 30 Q26 22 32 14 Z" fill="#ffd36b"/></g>`;
  return S(`${flame}<circle cx="32" cy="46" r="14" fill="${MET}" stroke="#5d636c" stroke-width="1.6"/><circle cx="32" cy="46" r="10" fill="#0c0d10"/><circle cx="32" cy="46" r="6" fill="#ff6a1a" opacity="${kind === 'exhaust_backfire' ? '.9' : '.6'}"/>`, 'anim');
}

// ---------------------------------------------------------------- Hupen (eigenes Detail je Hupe)
function hornIcon(k) {
  if (k === 'horn_retro') return S(`<path d="M8 26 L18 26 L34 16 L34 30 L18 30 Z" fill="${MET}" stroke="#5d636c" stroke-width="1.4"/><path d="M8 38 L18 38 L30 30 L30 44 L18 42 Z" fill="${MET}" stroke="#5d636c" stroke-width="1.4"/><rect x="4" y="24" width="6" height="20" rx="2" fill="${DARK}" stroke="#3a3f47"/>${waves(40, 30)}`, 'anim');
  if (k === 'horn_zeche') return S(`<rect x="29" y="38" width="6" height="22" fill="#3a3f47"/><path d="M14 38 Q14 16 32 16 Q50 16 50 38 Z" fill="${RED}" stroke="#7a0a14" stroke-width="1.6"/><path d="M20 30 h24 M18 35 h28" stroke="#7a0a14" stroke-width="2"/><circle cx="32" cy="12" r="4" fill="${MET}"/>
    <g class="wv w0"><path d="M6 22 Q2 30 6 38 M58 22 Q62 30 58 38" fill="none" stroke="#ff2438" stroke-width="2.4" stroke-linecap="round"/></g>`, 'anim');
  if (k === 'horn_italo') return S(`<path d="M6 34 L14 34 L36 20 L36 48 L14 38 Z" fill="${GOLD}" stroke="#8a5a10" stroke-width="1.4"/><rect x="2" y="31" width="6" height="8" rx="2" fill="${DARK}"/>
    <g class="note"><path d="M44 14 v14 a4 3 0 1 1 -2 -2 v-12 l12 -3 v12 a4 3 0 1 1 -2 -2 v-9 z" fill="#ff2438"/></g><g class="note n2"><path d="M46 38 v10 a3.5 2.6 0 1 1 -2 -2 v-8 z" fill="#ff2438"/></g>`, 'anim');
  if (k === 'horn_schiff') return S(`<path d="M6 30 L16 30 L44 12 L44 52 L16 36 Z" fill="${MET}" stroke="#5d636c" stroke-width="1.4"/><rect x="2" y="28" width="6" height="10" rx="2" fill="${DARK}"/>
    <g transform="translate(46 40) scale(.55)"><path d="M14 2 v26 M6 10 h16 M2 20 Q4 30 14 30 Q24 30 26 20" fill="none" stroke="#3d8bff" stroke-width="4" stroke-linecap="round"/><circle cx="14" cy="4" r="3.5" fill="none" stroke="#3d8bff" stroke-width="3"/></g>${waves(48, 22, 2)}`, 'anim');
  return S(`<path d="M8 26 h8 l16 -10 v32 l-16 -10 h-8 z" fill="${MET}"/>${waves(38, 32)}`, 'anim');
}

// ---------------------------------------------------------------- Lacke: Kotflügel-Ausschnitt mit echter Oberfläche
function paintIcon(k) {
  const P = PASS_PAINTS[k];
  if (!P) return S('');
  const hx = (n) => `#${n.toString(16).padStart(6, '0')}`;
  const c = hx(P.fx.hex), p = hx(P.fx.pearl), f = P.fx.finish, id = `pp${k}`;
  const stops = f === 'chrom' ? `<stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="${c}"/><stop offset=".48" stop-color="#1b1d22"/><stop offset=".62" stop-color="${c}"/><stop offset="1" stop-color="#ffffff"/>`
    : f === 'chamaeleon' ? `<stop offset="0" stop-color="${c}"/><stop offset=".5" stop-color="${p}"/><stop offset="1" stop-color="#d06bff"/>`
    : f === 'perl' ? `<stop offset="0" stop-color="${c}"/><stop offset=".65" stop-color="${c}"/><stop offset="1" stop-color="${p}"/>`
    : `<stop offset="0" stop-color="${c}"/><stop offset="1" stop-color="${c}"/>`;
  const glow = f === 'neon' ? `<ellipse cx="32" cy="36" rx="30" ry="20" fill="${c}" opacity=".28"/>` : '';
  const grain = k === 'paint_rost' ? Array.from({ length: 14 }, (_, i) => `<circle cx="${10 + (i * 37) % 46}" cy="${24 + (i * 23) % 22}" r="${1 + (i % 3) * 0.6}" fill="#3e1606" opacity=".55"/>`).join('') : '';
  const gloss = f === 'satin' || k === 'paint_rost' ? '' : '<path d="M14 26 Q30 18 50 22" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".7"/>';
  return S(`<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs>${glow}
    <path d="M4 48 Q4 22 30 18 Q52 16 60 30 L60 48 Q50 48 48 40 Q44 32 36 34 Q28 36 28 48 Z" fill="url(#${id})" stroke="#0b0c0f" stroke-width="1.6"/>${grain}${gloss}
    ${tyre(38, 50, 10)}`);
}

// ---------------------------------------------------------------- Kiste nach Stufe 50
export const chestIcon = () => S(`<path d="M8 28 Q8 14 32 14 Q56 14 56 28 Z" fill="${RED}" stroke="#7a0a14" stroke-width="1.6"/><rect x="8" y="28" width="48" height="26" rx="2" fill="${DARK}" stroke="${MET}" stroke-width="2"/>
  <rect x="8" y="26" width="48" height="5" fill="${GOLD}"/><rect x="28" y="24" width="8" height="12" rx="2" fill="${GOLD}" stroke="#6b4508"/><path class="up" d="M20 10 l3 -5 M32 8 v-6 M44 10 l-3 -5" stroke="#f2b530" stroke-width="2" stroke-linecap="round"/>`, 'anim');

/** Bild-HTML für eine Belohnung (ohne Autos: die haben eigene Bilder). r = Belohnung, o = { avatar(), framed(), carImg(), esc() } */
export function rewardArt(r, o) {
  if (r.t === 'multi') {
    const main = r.list.find((x) => x.t !== 'cr') || r.list[0], extra = r.list.find((x) => x !== main);
    const word = (x) => (x.t === 'cr' ? `${x.n.toLocaleString('de-DE')} CR` : x.t === 'title' ? 'Titel' : (x.k || '').startsWith('paint_') ? 'Lack' : x.k === 'start_burnout' ? 'Burnout' : 'Extra');
    return `${rewardArt(main, o)}${extra ? `<span class="pcorner">+ ${word(extra)}</span>` : ''}`;
  }
  if (r.t === 'car') return `<img class="pimg" src="${o.carImg(r.k)}" alt="" loading="lazy" decoding="async">`;
  if (r.t === 'boost') return `<span class="pic">${(BOOST[r.k] || BOOST.xp)()}</span>`;
  if (r.t === 'cr') return `<span class="pic">${crIcon(r.n)}</span>`;
  if (r.t === 'title') return `<span class="ptplate"><b>${o.esc(TITLES[r.k] || r.k)}</b></span>`;
  if (r.t === 'banner') return `<span class="pbanner bn-${r.k}"></span>`;
  if (r.t === 'frame') return `<span class="pframe">${o.framed(o.avatar('HO', null, 'sm'), r.k, 'frsm')}</span>`;
  if (r.t === 'soon') {
    const k = r.k;
    if (k.startsWith('plate_')) return `<canvas class="pplate" width="300" height="66" data-plate="${k}"></canvas>`;
    if (k.startsWith('ug_')) return `<span class="pic">${ugIcon(k.slice(3))}</span>`;
    if (k.startsWith('smoke_')) return `<span class="pic">${smokeIcon(SMOKE_C[k] || '#ddd')}</span>`;
    if (k === 'start_burnout') return `<span class="pic">${smokeIcon('#d9dde3', true)}</span>`;
    if (k.startsWith('exhaust_')) return `<span class="pic">${exhaustIcon(k)}</span>`;
    if (k.startsWith('horn_')) return `<span class="pic">${hornIcon(k)}</span>`;
    if (k.startsWith('paint_')) return `<span class="pic">${paintIcon(k)}</span>`;
  }
  return `<span class="pic">${S('<circle cx="32" cy="32" r="20" fill="#2b2e35"/>')}</span>`;
}

/** kurze Beschreibung für die Detailansicht */
export function rewardInfo(r) {
  if (r.t === 'multi') return r.list.map(rewardInfo).join(' ');
  if (r.t === 'boost') { const b = BOOSTS[r.k]; return `${b.desc}.${b.unfair ? ' Geboostete Fahrten zählen nicht für die Bestenliste.' : ''} Aktivieren unten unter „Boosts“.`; }
  if (r.t === 'cr') return `${r.n.toLocaleString('de-DE')} Credits sofort aufs Konto.`;
  if (r.t === 'car') return 'Das Auto kommt direkt in deine Garage, inklusive Tuning und Optik.';
  if (r.t === 'title') return 'Erscheint auf deiner Profilkarte unter deinem Namen. Auswahl unten unter „Titel“.';
  if (r.t === 'banner') return 'Hintergrund deiner Profilkarte und deines Eintrags in der Bestenliste.';
  if (r.t === 'frame') return 'Rahmen um dein Profilbild – im Profil und in der Bestenliste.';
  const k = r.k || '';
  if (k.startsWith('plate_')) return 'Rahmen für dein Kennzeichen, für alle deine Autos. Auswahl im Profil unter „Kennzeichen-Rahmen“.';
  if (k.startsWith('ug_')) return 'Neuer Unterboden-Modus. Tuning → Optik → Extras → Unterboden (braucht die Unterbodenbeleuchtung am Auto).';
  if (k.startsWith('smoke_')) return 'Farbiger Reifenqualm bei Doppel-, Slalom-Manövern und Kontrollverlust. Tuning → Optik → Extras → Qualm.';
  if (k === 'start_burnout') return 'Beim Losfahren drehen die Räder kurz durch – mit Qualm in deiner Qualmfarbe.';
  if (k === 'exhaust_flame') return 'Feuerstoß aus den Endrohren beim Zünden und am Ende von Nitro. Tuning → Optik → Extras → Auspuff.';
  if (k === 'exhaust_backfire') return 'Drei Knalle mit Flammen und Funken, wenn Nitro endet. Tuning → Optik → Extras → Auspuff.';
  if (k.startsWith('horn_')) return 'Neue Hupe für den Hupen-Knopf beim Fahren. Tuning → Optik → Extras → Hupe.';
  if (k.startsWith('paint_')) return 'Pass-Lack für alle deine Autos, gratis. Tuning → Optik → Lack → Pass-Lacke.';
  return '';
}
