// Admin-Modus „Leitstelle“: im Stil der LED-Anzeigen über der Autobahn.
// Öffnen: Logo im Menü 2 Sekunden gedrückt halten, dann PIN. Läuft live während der Fahrt.
// Nur für eingetragene Spielkonten: Der Server muss autobahn_is_admin() bestätigen (supabase-admin.sql),
// sonst öffnet sich nichts. Gäste und alle anderen Konten kommen nicht hinein.
import { TRAFFIC, KURVE, kmh, paceKmh } from './config.js?v=20261226051401';
import { writeSave } from './save.js?v=20261226051401';
import * as konto from './account.js?v=20261226051401';
import { CARS } from './garage.js?v=20261226051401';
import { SHOP_CATS } from './custom.js?v=20261226051401';
import { earn, adminZero } from './coins.js?v=20261226051401';

async function hash(pin) {
  const data = new TextEncoder().encode(`autobahn:${pin}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function createAdmin(stage, g) {
  const { save } = g;
  if (!save.admin) save.admin = {};
  const base = { gapStart: TRAFFIC.gapStart, gapEnd: TRAFFIC.gapEnd, twoCarsStart: TRAFFIC.twoCarsStart, twoCarsEnd: TRAFFIC.twoCarsEnd, kGap: KURVE.gapEnd, kTwo: KURVE.twoEnd };
  const A = {
    open: false, timeScale: 1, noPolice: false, photo: false, density: 1,
    orbit: { yaw: 0.6, pitch: 0.28, dist: 7.5 },
  };
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

  // ---------- Langes Drücken aufs Logo ----------
  const title = stage.querySelector('#title');
  const logo = stage.querySelector('#logo');
  logo.setAttribute('data-ui', '');
  logo.style.pointerEvents = 'auto';
  let holdT = null;
  const ring = el('<div id="holdring" aria-hidden="true"></div>');
  title.appendChild(ring);
  // Server fragen, ob das angemeldete Konto Admin ist (Ergebnis gilt für dieses Konto, bis es wechselt)
  let okFor = null;
  async function isAdmin() {
    const u = konto.user();
    if (!u || !u.id) return false;
    if (okFor === u.id) return true;
    try {
      if ((await konto.rpcU('autobahn_is_admin', {})) === true) { okFor = u.id; return true; }
    } catch { /* offline, abgemeldet oder noch nicht eingerichtet: kein Zugang */ }
    return false;
  }
  logo.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    ring.classList.add('on');
    holdT = setTimeout(async () => {
      ring.classList.remove('on');
      if (await isAdmin()) askPin();
      else { ring.classList.add('no'); setTimeout(() => ring.classList.remove('no'), 700); }
    }, 2000);
  });
  const cancel = () => { clearTimeout(holdT); ring.classList.remove('on'); };
  logo.addEventListener('pointerup', cancel);
  logo.addEventListener('pointerleave', cancel);
  logo.addEventListener('pointercancel', cancel);
  logo.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- PIN ----------
  const pinBox = el(`<div id="adminpin" data-ui role="dialog" aria-modal="true" aria-label="Leitstelle">
      <div class="led">
        <div class="ledt" id="pintitle">PIN</div>
        <div class="pindots" id="pindots"><i></i><i></i><i></i><i></i></div>
        <div class="pinpad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button data-n="${n}">${n}</button>`).join('')}<button data-n="x">✕</button><button data-n="0">0</button><button data-n="b">⌫</button></div>
        <div class="ledsub" id="pinmsg"></div>
      </div>
    </div>`);
  stage.appendChild(pinBox);
  let entry = '', firstNew = null;
  const setDots = () => pinBox.querySelectorAll('#pindots i').forEach((d, i) => d.classList.toggle('on', i < entry.length));
  function askPin() {
    entry = ''; firstNew = null;
    const isNew = !save.admin.pin;
    pinBox.querySelector('#pintitle').textContent = isNew ? 'NEUE PIN' : 'PIN';
    pinBox.querySelector('#pinmsg').textContent = isNew ? 'Lege eine 4-stellige PIN für die Leitstelle fest' : '';
    setDots();
    pinBox.classList.add('show');
  }
  pinBox.addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-n]');
    if (!b) return;
    const n = b.dataset.n;
    if (n === 'x') { pinBox.classList.remove('show'); return; }
    if (n === 'b') { entry = entry.slice(0, -1); setDots(); return; }
    if (entry.length >= 4) return;
    entry += n;
    setDots();
    if (entry.length < 4) return;
    const msg = pinBox.querySelector('#pinmsg');
    if (!save.admin.pin || firstNew !== null || A.changing) {
      if (firstNew === null) { firstNew = entry; entry = ''; setDots(); msg.textContent = 'PIN noch einmal eingeben'; return; }
      if (firstNew !== entry) { firstNew = null; entry = ''; setDots(); msg.textContent = 'Stimmt nicht überein, neu festlegen'; return; }
      save.admin.pin = await hash(entry);
      writeSave(save);
      A.changing = false;
      pinBox.classList.remove('show');
      show(true);
      return;
    }
    if (await hash(entry) === save.admin.pin) { pinBox.classList.remove('show'); show(true); }
    else { entry = ''; setDots(); msg.textContent = 'Falsche PIN'; pinBox.querySelector('.led').classList.remove('shake'); void pinBox.offsetWidth; pinBox.querySelector('.led').classList.add('shake'); }
  });

  // ---------- Leitstelle ----------
  const panel = el(`<aside id="admin" data-ui aria-label="Leitstelle">
      <header><span class="ledt">LEITSTELLE</span><button class="ab" data-a="min" aria-label="Einklappen">–</button><button class="ab" data-a="close" aria-label="Schließen">✕</button></header>
      <div class="abody">
        <section><h3>ANZEIGE</h3>
          <label class="atog"><input type="checkbox" data-t="stats"><span>Messwerte (FPS, Aufrufe)</span></label>
        </section>
        <section><h3>FAHREN</h3>
          <label class="atog"><input type="checkbox" data-t="god"><span>Unverwundbar</span></label>
          <div class="row"><span>Spieltempo</span><output id="ats">1,0×</output></div>
          <input type="range" min="0.25" max="2" step="0.25" value="1" data-r="ts">
          <div class="row"><span>Start bei</span></div>
          <div class="btns">${[0, 2, 5, 8, 12].map((k) => `<button data-a="km" data-k="${k}">${k} km</button>`).join('')}</div>
        </section>
        <section><h3>VERKEHR</h3>
          <div class="row"><span>Dichte</span><output id="adn">1,0×</output></div>
          <input type="range" min="0.5" max="2" step="0.25" value="1" data-r="dn">
          <div class="btns"><button data-a="clear">Verkehr leeren</button></div>
        </section>
        <section><h3>EREIGNISSE</h3>
          <div class="btns"><button data-a="police">Polizei rufen</button><button data-a="exit">Ausfahrt jetzt</button><button data-a="zone">Baustelle jetzt</button></div>
          <label class="atog"><input type="checkbox" data-t="nopolice"><span>Polizei aus</span></label>
        </section>
        <section><h3>WETTER</h3>
          <div class="btns" id="atod"><button data-a="tod" data-v="auto" class="on">Auto</button><button data-a="tod" data-v="tag">Tag</button><button data-a="tod" data-v="daemmerung">Dämmerung</button><button data-a="tod" data-v="nacht">Nacht</button></div>
          <div class="btns" id="arain"><button data-a="rain" data-v="auto" class="on">Regen auto</button><button data-a="rain" data-v="an">Regen an</button><button data-a="rain" data-v="aus">Regen aus</button></div>
        </section>
        <section><h3>FOTOMODUS</h3>
          <div class="btns"><button data-a="photo">Fotomodus starten</button></div>
        </section>
        <section><h3>SPIELSTAND</h3>
          <div class="row"><span>Münzen</span><output id="acoins">0</output></div>
          <div class="btns"><button data-a="c1">+1.000</button><button data-a="c10">+10.000</button><button data-a="c0">auf 0</button></div>
          <div class="row"><span>Nitro-Kanister</span><output id="anitro">0</output></div>
          <div class="btns"><button data-a="n10">+10 Nitro</button><button data-a="n0">Nitro auf 0</button></div>
          <div class="btns"><button data-a="unlock">Alles freischalten</button><button data-a="lock">Käufe zurücksetzen</button></div>
          <div class="btns"><button data-a="wipe">Rekord und Liste löschen</button></div>
          <div class="btns"><button data-a="export">Spielstand sichern</button><button data-a="import">Spielstand laden</button></div>
          <div class="btns"><button data-a="pin">PIN ändern</button></div>
          <input type="file" accept="application/json,.json" id="aimport" hidden>
        </section>
      </div>
    </aside>`);
  stage.appendChild(panel);
  const stats = el('<div id="admstats" aria-hidden="true"></div>');
  stage.appendChild(stats);
  const fmt = (n) => Math.round(n).toLocaleString('de-DE');
  const refresh = () => {
    panel.querySelector('#acoins').textContent = fmt(save.coins);
    panel.querySelector('#anitro').textContent = fmt(save.nitro || 0);
    g.ui.refresh();
    if (g.refreshNitro) g.refreshNitro();
  };

  function show(on) {
    A.open = on;
    panel.classList.toggle('show', on);
    panel.classList.remove('mini');
    refresh();
  }

  panel.addEventListener('change', (e) => {
    const t = e.target.dataset.t;
    if (!t) return;
    const v = e.target.checked;
    if (t === 'stats') stats.classList.toggle('show', v);
    if (t === 'god') g.state.god = v;
    if (t === 'nopolice') { A.noPolice = v; if (v && g.police.active) g.endChase('Polizei aus'); }
  });
  panel.addEventListener('input', (e) => {
    const r = e.target.dataset.r;
    if (r === 'ts') { A.timeScale = Number(e.target.value); panel.querySelector('#ats').textContent = `${A.timeScale.toFixed(2).replace('.', ',').replace(/0$/, '')}×`; }
    if (r === 'dn') {
      A.density = Number(e.target.value);
      panel.querySelector('#adn').textContent = `${A.density.toFixed(2).replace('.', ',').replace(/0$/, '')}×`;
      TRAFFIC.gapStart = base.gapStart / A.density;
      TRAFFIC.gapEnd = base.gapEnd / A.density;
      TRAFFIC.twoCarsStart = Math.min(0.95, base.twoCarsStart * Math.sqrt(A.density));
      TRAFFIC.twoCarsEnd = Math.min(0.95, base.twoCarsEnd * Math.sqrt(A.density));
      KURVE.gapEnd = base.kGap / A.density;                 // die Schwierigkeitskurve bestimmt die Dichte ab km 4 mit
      KURVE.twoEnd = Math.min(0.95, base.kTwo * Math.sqrt(A.density));
    }
  });

  const mark = (sel, b) => panel.querySelectorAll(`${sel} button`).forEach((x) => x.classList.toggle('on', x === b));
  const confirmTap = (btn, text) => {
    // zweimal tippen statt Dialog
    if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.label; return true; }
    btn.dataset.label = btn.textContent;
    btn.dataset.armed = '1';
    btn.textContent = text;
    setTimeout(() => { if (btn.dataset.armed) { delete btn.dataset.armed; btn.textContent = btn.dataset.label; } }, 2500);
    return false;
  };

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    const s = g.state;
    if (a === 'close') show(false);
    else if (a === 'min') panel.classList.toggle('mini');
    else if (a === 'km') startAt(Number(b.dataset.k));
    else if (a === 'clear') g.traffic.clear();
    else if (a === 'police') { if (s.mode === 'run' && !g.police.active) { const np = A.noPolice; A.noPolice = false; g.startChase(); A.noPolice = np; } }
    else if (a === 'exit') { if (s.mode === 'run') g.features.nextExitR = Math.min(g.features.nextExitR, s.scroll + 1050); }
    else if (a === 'zone') { if (s.mode === 'run') g.features.nextZoneR = s.scroll - 1; }
    else if (a === 'photo') startPhoto();
    else if (a === 'tod') { g.weather.force = b.dataset.v === 'auto' ? null : b.dataset.v; mark('#atod', b); }
    else if (a === 'rain') { g.weather.forceRain = b.dataset.v === 'auto' ? null : b.dataset.v === 'an'; mark('#arain', b); }
    else if (a === 'c1') { earn(save, 'admin', 1000); writeSave(save); refresh(); }
    else if (a === 'c10') { earn(save, 'admin', 10000); writeSave(save); refresh(); }
    else if (a === 'c0') { adminZero(save); writeSave(save); refresh(); }
    else if (a === 'n10') { save.nitro = (save.nitro || 0) + 10; writeSave(save); refresh(); }
    else if (a === 'n0') { save.nitro = 0; writeSave(save); refresh(); }
    else if (a === 'unlock') {
      save.cars.owned = CARS.map((c) => c.key);
      for (const c of CARS) {
        const cu = g.customFor(save, c.key, c.paint);
        for (const cat of SHOP_CATS) cu[cat.key].owned = cat.options.map((o) => o[0]);
      }
      writeSave(save); refresh();
    } else if (a === 'lock') {
      if (!confirmTap(b, 'Sicher? Nochmal tippen')) return;
      save.cars = { owned: ['golf'], selected: 'golf' };
      save.custom = {};
      writeSave(save); g.applyPlayerCar(); refresh();
    } else if (a === 'wipe') {
      if (!confirmTap(b, 'Sicher? Nochmal tippen')) return;
      save.best = 0; save.runs = []; save.rekordeAlt = {}; save.rekordJeRegel = {}; save.wochen = {};
      writeSave(save); refresh();
    } else if (a === 'export') {
      const blob = new Blob([JSON.stringify(save, null, 1)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = `highway-overdose-spielstand-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } else if (a === 'import') panel.querySelector('#aimport').click();
    else if (a === 'pin') { A.changing = true; show(false); askPin(); pinBox.querySelector('#pintitle').textContent = 'NEUE PIN'; firstNew = null; }
  });
  panel.querySelector('#aimport').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      g.importSave(d);
      refresh();
    } catch { /* ungültige Datei */ }
    e.target.value = '';
  });

  function startAt(km) {
    const s = g.state;
    if (s.mode !== 'idle') g.toIdle();
    g.startRun();
    s.distance = km * 1000;
    s.speed = kmh(paceKmh(s.distance, s.car));
    if (km >= 5) g.features.nextZoneR = s.scroll + 1300;
  }

  // ---------- Fotomodus: Pause, Kamera frei drehen, Bild speichern ----------
  const photoUi = el(`<div id="photoui" data-ui>
      <div class="pdrag" id="pdrag"></div>
      <div class="pbar led"><button data-p="shot">FOTO</button><button data-p="end">ENDE</button></div>
    </div>`);
  stage.appendChild(photoUi);
  function startPhoto() {
    A.photo = true;
    A.orbit.yaw = 0.6; A.orbit.pitch = 0.28; A.orbit.dist = 7.5;
    stage.classList.add('photo');
    panel.classList.add('mini');
    photoUi.classList.add('show');
  }
  function endPhoto() {
    A.photo = false;
    stage.classList.remove('photo');
    photoUi.classList.remove('show');
  }
  let pts = new Map(), lastD = 0;
  const pd = photoUi.querySelector('#pdrag');
  pd.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); try { pd.setPointerCapture(e.pointerId); } catch { /* egal */ } });
  pd.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      const [c, d] = [...pts.values()];
      const d1 = Math.hypot(c[0] - d[0], c[1] - d[1]);
      if (lastD) A.orbit.dist = Math.max(3, Math.min(25, A.orbit.dist * (d0 / Math.max(1, d1))));
      lastD = d1;
      return;
    }
    A.orbit.yaw -= (e.clientX - p[0]) * 0.008;
    A.orbit.pitch = Math.max(0.03, Math.min(1.3, A.orbit.pitch + (e.clientY - p[1]) * 0.006));
    pts.set(e.pointerId, [e.clientX, e.clientY]);
  });
  const up = (e) => { pts.delete(e.pointerId); lastD = 0; };
  pd.addEventListener('pointerup', up);
  pd.addEventListener('pointercancel', up);
  pd.addEventListener('wheel', (e) => { A.orbit.dist = Math.max(3, Math.min(25, A.orbit.dist * (1 + e.deltaY * 0.001))); }, { passive: true });
  photoUi.querySelector('.pbar').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-p]');
    if (!b) return;
    if (b.dataset.p === 'end') endPhoto();
    if (b.dataset.p === 'shot') {
      g.renderNow();
      g.renderer.domElement.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url; link.download = `highway-overdose-foto-${Date.now()}.png`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
      }, 'image/png');
    }
  });

  /** Kamera im Fotomodus um dein Auto */
  A.photoCamera = (cam, player) => {
    const o = A.orbit;
    const tx = player.x, ty = 0.7, tz = 0;
    cam.position.set(tx + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist, ty + Math.sin(o.pitch) * o.dist, tz + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist);
    cam.lookAt(tx, ty, tz);
  };

  // ---------- Messwerte ----------
  let acc = 0, frames = 0, fps = 0;
  A.frame = (real) => {
    if (!stats.classList.contains('show')) return;
    acc += real; frames++;
    if (acc < 0.25) return;
    fps = frames / acc; acc = 0; frames = 0;
    const info = g.renderer.info.render;
    let sp = '';
    try { const a = JSON.parse(localStorage.getItem('autobahn.spikes') || '[]'); if (a[0]) sp = ` · HÄNGER ${a[0].ms} MS (RECHNEN ${a[0].rechnen}, ZEICHNEN ${a[0].zeichnen}${a[0].polizei ? ', POLIZEI' : ''})`; } catch { /* egal */ }
    stats.textContent = `${fps.toFixed(0)} FPS · ${info.calls} AUFRUFE · ${(info.triangles / 1000).toFixed(0)}K DREIECKE · ×${g.renderer.getPixelRatio().toFixed(2)} · ${Math.round(g.state.speed * 3.6)} KM/H${sp}`;
  };

  return A;
}
