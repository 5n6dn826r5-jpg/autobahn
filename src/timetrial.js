// Zeitrennen (Punkt 2): 5 km, Uhr startet bei TT.startS, Tore bei 1, 2, 3 und 4 km schenken je einmal TT.bonusS, Ziel bei 5 km.
// Gewertet wird die verstrichene Fahrzeit (kleinste gewinnt). Timeout oder Crash = nicht beendet.
// Fairer Start: Leihwagen Weissler 9R Track (intern gt3rs) in Serie, ohne Nitro, Windschattenschub, Rettungen,
// Pickups, Polizei und Zufallsereignisse; Verkehr und Wetter aus einem festen Startwert je Welt.
// Bestzeiten gelten nur für dieselbe Strecken-, Fahrzeug-, Verkehrs- und Regelversion (Schlüssel ttKey).
import * as THREE from 'three';
import { ROADX } from './world.js?v=20261224122606';

export const TT = {
  lengthM: 5000, startS: 32, gateEvery: 1000, gates: 4, bonusS: 14,
  loaner: 'gt3rs',
  // Lenken kostet Tempo: je m/s Quertempo so viel Anteil am Zieltempo, höchstens max, geglättet über tau s.
  // Wer früh und ruhig die Spur wechselt, ist schneller als wer hin und her zieht.
  scrub: { perMs: 0.024, max: 0.12, tau: 0.45 },
  version: { track: 2, car: 'gt3rs-serie', traffic: 2, rules: 2 },
};
// gemessen mit tests/zeitrennen-messung.mjs: Testfahrer „erfahren“ kommt in 13, 11, 12, 10 und 11 von 24 Fahrten ins Ziel (ohne die Strecke zu kennen). Nach jeder Änderung am Verkehr (traffic.js, KURVE) neu messen.
const SEEDS = { autobahn: 71025, alpenpass: 72008, tokyo_bay: 73025, duenenring: 74005, red_canyon: 75003 };
export const ttSeed = (world) => SEEDS[world] || SEEDS.autobahn;
export const ttKey = (world) => `${world}|t${TT.version.track}|${TT.version.car}|v${TT.version.traffic}|r${TT.version.rules}`;
const zeitOk = (e) => !!e && typeof e === 'object' && Number.isFinite(e.time) && e.time > 0;      // beschädigte Einträge zählen nicht
export const ttBest = (save, world) => { const e = save.timeTrial && save.timeTrial[ttKey(world)]; return zeitOk(e) ? e : null; };
/** Bestzeiten früherer Strecken-, Verkehrs- oder Regelversionen: bleiben im Spielstand, zählen nicht gegen die heutigen. Je Strecke und Version { key, world, time, date } */
export const ttAlt = (save) => Object.entries(save.timeTrial || {}).filter(([k, e]) => zeitOk(e) && k.includes('|') && k !== ttKey(k.split('|')[0]))
  .map(([key, e]) => ({ key, world: key.split('|')[0], time: e.time, date: Number.isFinite(e.date) ? e.date : 0 })).sort((a, b) => a.time - b.time);

/** 83.42 -> "01:23,42" */
export function fmtTime(s) {
  const cs = Math.max(0, Math.round(s * 100));
  const m = Math.floor(cs / 6000), sec = Math.floor((cs % 6000) / 100), c = cs % 100;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(c).padStart(2, '0')}`;
}
export const fmtDelta = (d) => { const c = Math.round(d * 100); return `${c < 0 ? '−' : c > 0 ? '+' : '±'}${(Math.abs(c) / 100).toFixed(2).replace('.', ',')} s`; };
const fmtSek = (t) => `${t.toFixed(2).replace('.', ',')} s`;

const RUND = 1e-6;   // s: Rundung beim Aufsummieren kleiner Schritte, damit „genau 0 zählt noch“ bei jeder Bildrate gilt

/** Ablauf einer Zeitfahrt auf der Simulationsuhr (nur in gewerteten Simulationsschritten weitergezählt).
 *  best: bisherige Bestzeit dieser Strecke (ttBest) für die Abweichung an den Toren, oder null */
export class TimeTrialRun {
  constructor(world, best = null) {
    this.world = world; this.seed = ttSeed(world);
    this.best = best && Array.isArray(best.splits) ? best.splits.slice() : null;
    this.lost = 0;               // aktueller Tempoverlust durchs Lenken (Anteil)
    this.t = 0; this.gate = 0; this.splits = []; this.state = 'run'; this.flash = 0; this.flashT = 0; this.endT = 0;
  }
  get remaining() { return TT.startS + this.gate * TT.bonusS - this.t; }
  get nextAt() { return (this.splits.length + 1) * TT.gateEvery; }
  /** Abweichung zur Bestzeit am zuletzt durchfahrenen Tor (s) oder null */
  get delta() { const i = this.splits.length - 1, b = i >= 0 && this.best ? this.best[i] : null; return Number.isFinite(b) ? this.splits[i] - b : null; }
  /** Tempofaktor aus dem Quertempo (m/s) */
  scrub(dt, vx) {
    const S = TT.scrub, want = Math.min(S.max, Math.abs(vx) * S.perMs);
    this.lost += (want - this.lost) * (1 - Math.exp(-dt / S.tau));
    return 1 - this.lost;
  }
  /** ein Simulationsschritt: Strecke d0 -> d1 in dt Sekunden. Tore werden auf den genauen Kreuzungszeitpunkt gerechnet. */
  step(dt, d0, d1) {
    if (this.state !== 'run' || !(dt > 0)) return;
    const t0 = this.t;
    this.t += dt;
    this.flashT = Math.max(0, this.flashT - dt);
    while (this.state === 'run' && this.splits.length <= TT.gates) {
      const at = this.nextAt;
      if (d1 < at) break;
      const f = d1 > d0 ? Math.min(1, Math.max(0, (at - d0) / (d1 - d0))) : 1;
      const tc = t0 + f * dt;
      if (TT.startS + this.gate * TT.bonusS - tc < -RUND) { this.timeout(); return; }   // genau 0 zählt noch
      this.splits.push(tc);
      if (this.splits.length <= TT.gates) { this.gate++; this.flash = this.gate; this.flashT = 1.6; }
      else { this.state = 'finish'; this.endT = tc; this.t = tc; return; }
    }
    if (this.state === 'run' && this.remaining < -RUND) this.timeout();
  }
  timeout() { this.state = 'timeout'; this.t = TT.startS + this.gate * TT.bonusS; this.endT = this.t; }
  dnf(why = 'crash') { if (this.state === 'run') { this.state = why; this.endT = this.t; } }
  /** Zeiten je Abschnitt (km 0–1, 1–2 …) */
  sectors() { return this.splits.map((t, i) => t - (i ? this.splits[i - 1] : 0)); }
}

// --- Tore in der Welt (Rahmen über die ganze geöffnete Fahrbahn) ---
function labelTex(text, finish) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(8,14,20,0.88)'; g.fillRect(0, 0, 512, 128);
  if (finish) { for (let x = 0; x < 512; x += 32) for (let y = 0; y < 128; y += 32) if (((x + y) / 32) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(x, y, 32, 32); } }
  g.strokeStyle = '#5ddfff'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 122);
  g.fillStyle = '#ffffff'; g.font = 'italic 700 66px "Barlow Condensed", "Arial Narrow", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
export class TrialGates {
  constructor(scene) {
    this.scene = scene; this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    const xa = ROADX.EDGE_L - 0.5, xb = ROADX.EDGE_R + 0.5, H = 6.6, w = xb - xa, cx = (xa + xb) / 2;
    const frame = new THREE.MeshBasicMaterial({ color: 0x5ddfff, transparent: true, opacity: 0.9, fog: false });
    const glow = new THREE.MeshBasicMaterial({ color: 0x5ddfff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    this.gates = [];
    for (let k = 1; k <= TT.gates + 1; k++) {
      const g = new THREE.Group(), fin = k > TT.gates;
      for (const x of [xa, xb]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, H, 0.22), frame); p.position.set(x, H / 2, 0); g.add(p); }
      const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, 0.22), frame); top.position.set(cx, H, 0); g.add(top);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.15), new THREE.MeshBasicMaterial({ map: labelTex(fin ? 'ZIEL' : `TOR ${k}  +${TT.bonusS} S`, fin), transparent: true, fog: false }));
      lab.position.set(cx, H - 0.1, 0.14);          // vor dem Balken, sonst läuft er mitten durch die Schrift
      g.add(lab);
      const line = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5).rotateX(-Math.PI / 2), glow); line.position.set(cx, 0.03, 0); line.renderOrder = 1; g.add(line);
      g.userData.k = k;
      this.group.add(g); this.gates.push(g);
    }
  }
  show(startR) { this.startR = startR; this.group.visible = true; }
  hide() { this.group.visible = false; }
  update(scroll, run) {
    if (!this.group.visible) return;
    for (const g of this.gates) {
      const r = this.startR + g.userData.k * TT.gateEvery;
      g.position.z = scroll - r;
      g.visible = scroll - r < 40 && r - scroll < 900 && (!run || run.splits.length < g.userData.k);
    }
  }
}

// --- Anzeige während der Fahrt ---
const FLAG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 21V4M5.5 4.5h12l-2.5 4 2.5 4h-12"/></svg>';
export class TrialHUD {
  constructor(stage) {
    const el = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild; };
    this.top = el(`<div id="tthud" aria-hidden="true"><div class="ttl"><small>Restzeit</small><b id="ttrem">00:${TT.startS},00</b></div>
      <div class="ttr"><small>Nächstes Tor</small><b id="ttnext">1.000 M</b></div><div class="ttbar"><i></i></div><div class="ttkm"><span id="ttkm">0,000</span> / 5 KM<em id="ttdelta" style="margin-left:12px;padding:1px 6px;border-radius:3px;background:rgba(8,14,20,.78)" hidden></em></div></div>`);
    this.chip = el(`<div id="ttchip" aria-hidden="true">${FLAG}<span>Tor <b>1</b> / 5</span></div>`);
    this.flashEl = el('<div id="ttflash" role="status" aria-live="polite" style="text-align:center"></div>');
    stage.append(this.top, this.chip, this.flashEl);
    this.rem = this.top.querySelector('#ttrem'); this.next = this.top.querySelector('#ttnext');
    this.bar = this.top.querySelector('.ttbar i'); this.km = this.top.querySelector('#ttkm'); this.gateN = this.chip.querySelector('b');
    this.deltaEl = this.top.querySelector('#ttdelta');
    this.lastFlash = 0;
  }
  show(on) { for (const e of [this.top, this.chip]) e.classList.toggle('show', on); if (!on) this.flashEl.classList.remove('show'); }
  update(run, dist) {
    const rem = Math.max(0, run.remaining);
    this.rem.textContent = fmtTime(rem);
    this.rem.classList.toggle('low', rem < 10 && run.state === 'run');
    const left = Math.max(0, run.nextAt - dist);
    this.next.textContent = run.splits.length > TT.gates ? 'ZIEL' : `${Math.round(left).toLocaleString('de-DE')} M`;
    this.top.querySelector('.ttr small').textContent = run.splits.length >= TT.gates ? 'Ziel' : 'Nächstes Tor';
    this.bar.style.transform = `scaleX(${Math.min(1, dist / TT.lengthM).toFixed(4)})`;
    this.km.textContent = (Math.min(dist, TT.lengthM) / 1000).toFixed(3).replace('.', ',');
    this.gateN.textContent = String(Math.min(TT.gates + 1, run.splits.length + 1));
    if (run.flash && run.flash !== this.lastFlash) {
      this.lastFlash = run.flash;
      // Gutschrift, Zeit des Abschnitts und Abweichung zur eigenen Bestzeit (bleibt bis zum nächsten Tor neben der Strecke stehen)
      const sek = run.sectors(), d = run.delta;
      this.flashEl.innerHTML = `Tor ${run.flash}  +${TT.bonusS} s<span style="display:block;margin-top:2px;font-size:16px">Abschnitt ${fmtSek(sek[sek.length - 1])}</span>`;
      this.deltaEl.textContent = d === null ? '' : `${fmtDelta(d)} zur Bestzeit`; this.deltaEl.hidden = d === null;
      this.deltaEl.style.color = d !== null && d <= 0 ? 'var(--ho-ok)' : '#ff8a95';
      this.flashEl.classList.remove('show'); void this.flashEl.offsetWidth; this.flashEl.classList.add('show');
    }
  }
  reset() { this.lastFlash = 0; this.deltaEl.textContent = ''; this.deltaEl.hidden = true; }
}

/** Ergebnis speichern (nur beendete Fahrten); Rückgabe: Vergleich mit der bisherigen Bestzeit */
export function recordTrial(save, run) {
  const key = ttKey(run.world);
  const prev = ttBest(save, run.world);
  const out = { prev, record: false };
  if (run.state !== 'finish') return out;
  const time = Math.round(run.endT * 1000) / 1000;
  if (!prev || time < prev.time) {
    if (!save.timeTrial || typeof save.timeTrial !== 'object') save.timeTrial = {};
    save.timeTrial[key] = { time, splits: run.splits.map((t) => Math.round(t * 1000) / 1000), date: Date.now(), runs: (prev?.runs || 0) + 1 };
    out.record = true;
  } else save.timeTrial[key].runs = (prev.runs || 0) + 1;
  return out;
}

/** Ergebniskarte: Zeit oder „nicht beendet“, Abschnitte mit Abweichung zur bisherigen Bestzeit, direkt wiederholen */
export function showTrialResult(stage, { run, prev, record, worldName, sound, onRetry, onDone, onShare }) {
  document.getElementById('ttres')?.remove();
  const done = run.state === 'finish';
  const why = { timeout: 'Zeit abgelaufen', crash: 'Crash', quit: 'Aufgegeben', rand: 'Zu lange auf dem Standstreifen' }[run.state] || 'Nicht beendet';
  const sec = run.sectors(), best = prev && Array.isArray(prev.splits) ? prev.splits.map((t, i) => t - (i ? prev.splits[i - 1] : 0)) : null;
  const rows = sec.map((t, i) => {
    const d = best && best[i] != null ? t - best[i] : null;
    return `<li><span>${i < TT.gates ? `${i} – ${i + 1} km` : `${TT.gates} – ${TT.gates + 1} km · Ziel`}</span><b>${fmtSek(t)}</b>${d === null ? '<em></em>' : `<em class="${d <= 0 ? 'up' : 'down'}">${fmtDelta(d)}</em>`}</li>`;
  }).join('');
  let delta = '';
  if (done && record && prev) delta = `<p class="ttd up">Neue Bestzeit · ${fmtDelta(run.endT - prev.time)}</p>`;
  else if (done && record) delta = '<p class="ttd up">Erste Bestzeit auf dieser Strecke</p>';
  else if (done && prev) delta = `<p class="ttd down">${fmtDelta(run.endT - prev.time)} zur Bestzeit ${fmtTime(prev.time)}</p>`;
  else if (prev) delta = `<p class="ttd">Bestzeit ${fmtTime(prev.time)}</p>`;
  const el = document.createElement('div');
  el.id = 'ttres'; el.setAttribute('data-ui', ''); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'ttrest');
  el.innerHTML = `<div class="ttcard">
      <small class="ttk">${worldName} / Zeitrennen</small>
      <h2 id="ttrest">${done ? 'Ziel' : why}<i>.</i></h2>
      <div class="tttime${done ? '' : ' dnf'}">${done ? fmtTime(run.endT) : 'Nicht beendet'}</div>
      ${delta}
      ${rows ? `<ol class="ttsec" aria-label="Abschnitte">${rows}</ol>` : `<p class="ttd">Kein Tor erreicht</p>`}
      <p class="ttnote">Leihwagen Serie · ohne Nitro, Rettung und Extras</p>
      <button class="ttgo" data-retry>Nochmal fahren</button>
      ${onShare ? '<button class="ttback ttshare" data-share>Als Geist an Freunde senden</button>' : ''}
      <button class="ttback" data-done>Weiter</button>
    </div>`;
  stage.appendChild(el);
  el.offsetWidth; el.classList.add('show');   // sofort offen: sonst legt sich bei spätem Bild das Freischaltfenster darüber
  const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 200); };
  el.querySelector('[data-retry]').addEventListener('click', (e) => { e.stopPropagation(); sound?.play('tap', { gain: 0.6 }); close(); onRetry(); });
  el.querySelector('[data-done]').addEventListener('click', (e) => { e.stopPropagation(); sound?.play('tap', { gain: 0.5 }); close(); onDone(); });
  const sh = el.querySelector('[data-share]');
  if (sh) sh.addEventListener('click', (e) => { e.stopPropagation(); sound?.play('tap', { gain: 0.5 }); close(); onShare(); });
  el.querySelector('[data-retry]').focus({ preventScroll: true });
  return el;
}
