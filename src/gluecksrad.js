// Glücksrad als Bremsscheibe: Drehzahlring aussen, roter Sattel als Zeiger. Zündung beim Öffnen, Drehzahl beim Drehen, Glut beim Bremsen,
// Entladung aus dem Zeiger beim Gewinn. Dieses Modul zeigt nur: Ob gedreht werden darf, was gewonnen ist und die Buchung kommen aus shopui.js.
// Zustände: bereit → wartet (angefragt) → dreht (Ergebnis bekannt und gebucht) → rastet → gewinn → flug (Anzeige zieht nach) → fertig · leer (heute gedreht)
import { t, th, zahl, prozent, dauer, beiWechsel, schrift } from './i18n.js?v=20261231023038';
import { reduced } from './passfx.js?v=20261231023038';
import { teile, feldBei, ruhe, plane, wechsel, grenzabstand, norm } from './radlauf.js?v=20261231023038';
import { FEST, SCHEIBE, SATTEL, bilder, bilderDa, bilderBereit, plaettchen, motiv, farben, maleScheibe, verwische, maleTreffer, maleGlut, maleGlanz, maleNabe, createRing, createStrecke } from './radbild.js?v=20261231023038';
import { createRadklang } from './radklang.js?v=20261231023038';

const MERK = 'autobahn.rad';                       // nur Anzeige: Drehstellung und heutiges Ergebnis, damit es Schliessen und Neustart übersteht
const klemme = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const sanft = (x) => { x = klemme(x); return x * x * (3 - 2 * x); };
const aus3 = (x) => 1 - (1 - klemme(x)) ** 3;
const federnd = (x) => { x = klemme(x) - 1; return 1 + 2.4 * x ** 3 + 1.4 * x * x; };
const ZOOM = 1.42, RASTEN = 0.24, HALTEN = [1.35, 1.6, 2.7], FLUG = 0.95;
const tag = () => new Date().toLocaleDateString('sv');
const bisMorgen = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d; };
const bildstil = (z) => { const m = motiv(z); return `background-image:url(assets/${m.b === 'lohn' ? 'pass/rewards.webp' : 'streckenboni.png'});background-position:${m.x * 50}% 0`; };

/**
 * felder: ADS.wheel · frei() → Drehungen, die heute noch gehen · konto() → { coins, nitro, boost } · pid: Spieler
 * drehen() → Promise<{ ok, i }>: zeigt das Video, bestimmt den Gewinn und bucht ihn (genau einmal) · gebucht(): Anzeigen ausserhalb nachziehen
 * verpasst(i): Ergebnis kam, als das Rad schon zu war · name(z): Gewinn als Text
 */
export function createGluecksrad({ stage, sound, svg, felder: W, frei, konto, pid, drehen, gebucht, verpasst, name, vib = () => {}, sparsam = () => false }) {
  const klang = createRadklang(sound), F = teile(W), FARBE = farben(F), engstes = Math.min(...F.map((f) => f.breite));
  // Stärke der Gewinnszene allein aus der echten Chance: seltenstes Feld bis 5 %, bis 10 %, sonst
  const stufe = (i) => (F[i].chance <= 0.05 ? 2 : F[i].chance <= 0.1 ? 1 : 0);
  let A = null;                                    // die offene Ansicht

  const lies = () => { try { const m = JSON.parse(localStorage.getItem(MERK) || 'null'); return m && typeof m === 'object' ? m : {}; } catch { return {}; } };
  const merke = (o) => { try { localStorage.setItem(MERK, JSON.stringify({ ...lies(), ...o })); } catch { /* nur Anzeige */ } };
  /** heutiges Ergebnis dieses Spielers, sofern das Feld noch dasselbe ist */
  function heutiges() {
    const m = lies(), z = W[m.i];
    return m.tag === tag() && m.pid === pid() && z && z.t === m.t && z.n === m.n ? m : null;
  }

  function markup() {
    const chip = (k, cls, titel) => `<div class="ho-stat ${cls}" data-k="${k}"><i class="ho-icon" aria-hidden="true"></i><span class="ho-text"><span>${th(titel)}</span><b>–</b></span></div>`;
    return `<canvas class="rad-strecke" aria-hidden="true"></canvas>
      <header class="rad-kopf"><h2 id="radtitel"><i aria-hidden="true"></i>${th('shop.wheel.title')}</h2><button type="button" class="rad-x" data-radzu data-t-label="common.close" aria-label="${th('common.close')}">${svg('close', 24)}</button></header>
      <div class="ho-wallet locked rad-konto">${chip('coins', 'ho-coins', 'common.currency.coins')}${chip('nitro', 'ho-nitro', 'common.currency.nitro')}${chip('boost', 'rad-boost', 'pass.boost.xp.name')}</div>
      <div class="rad-buehne"><div class="rad-kamera" aria-hidden="true"><div class="rad-scheibe"></div><canvas class="rad-ring"></canvas>
        <canvas class="rad-lage rad-glut"></canvas><canvas class="rad-lage rad-glanz"></canvas><canvas class="rad-nabe"></canvas><i class="rad-dunkel"></i>${SATTEL}</div></div>
      <canvas class="rad-fx" aria-hidden="true"></canvas>
      <div class="rad-preis" aria-hidden="true"><i></i><b></b></div>
      <footer class="rad-pult"><p class="rad-meldung" role="status"></p><p class="rad-uhr" hidden></p>
        <button type="button" class="rad-start"></button>
        <button type="button" class="rad-info" aria-expanded="false" aria-controls="radliste">${svg('info', 18)}<span>${th('shop.wheel.chances')}</span></button></footer>
      <div class="rad-liste" id="radliste" hidden><section><h3>${th('shop.wheel.chances')}</h3><p>${th('shop.wheel.size')}</p>
        <ul>${F.map((f, i) => `<li style="--f:${FARBE[i][2]}"><i style="${bildstil(f.z)}" aria-hidden="true"></i><span>${name(f.z, th)}</span><b>${prozent(f.chance * 100, 1)}</b></li>`).join('')}</ul>
        <button type="button" class="rad-start zu" data-listezu>${th('common.close')}</button></section></div>`;
  }

  // ---------------------------------------------------------------- öffnen und schliessen
  function auf() {
    if (A) weg();
    const el = document.createElement('section');
    el.id = 'gluecksrad'; el.className = 'show'; el.dataset.ui = ''; el.tabIndex = -1;
    for (const [k, v] of [['role', 'dialog'], ['aria-modal', 'true'], ['aria-labelledby', 'radtitel']]) el.setAttribute(k, v);
    el.innerHTML = markup();
    const q = (s) => el.querySelector(s), m = heutiges(), benutzt = !frei();
    const S = A = { el, z: '', t: 0, seit: 0, rot: norm(Number(lies().rot) || norm(-F[0].mitte)), v: 0, pegel: 0, hitze: 0, zoom: 1, passt: 1, weg: 0, zunge: 0, zungeV: 0, i: -1, plan: null, raffer: 1, rein: 75, rollt: 0, zoomVon: 1, stoss: 0, fehler: false, teil: [], guete: sparsam() ? 1 : 2,
      ruhig: reduced(), langsam: 0, uhr: '', kontoAlt: null, letzt: 0, raf: 0, wellen: [], angezeigt: '', bruch: 0, frame: 0, offen: [], weich: [],
      strecke: q('.rad-strecke'), kamera: q('.rad-kamera'), scheibe: q('.rad-scheibe'), glut: q('.rad-glut'), glanz: q('.rad-glanz'), nabe: q('.rad-nabe'), ringCv: q('.rad-ring'), dunkel: q('.rad-dunkel'), zungeEl: q('.rad-zunge'), zange: q('.rad-zange'),
      fx: q('.rad-fx'), preis: q('.rad-preis'), meldung: q('.rad-meldung'), uhrEl: q('.rad-uhr'), start: q('.rad-start'), info: q('.rad-info'), liste: q('.rad-liste'), konto: q('.rad-konto'), buehne: q('.rad-buehne') };
    S.fxc = S.fx.getContext('2d'); S.ring = createRing(S.ringCv); S.maleStrecke = createStrecke(S.strecke);
    stage.appendChild(el);
    if (benutzt && m) { S.i = m.i; S.rot = norm(m.rot); }
    layout(); S.bereit = bilderBereit() && schriftDa(); if (S.bereit) zeichne();
    S.start.addEventListener('click', tippe);
    el.addEventListener('click', (e) => {
      if (A !== S) return;
      if (e.target.closest('[data-radzu]')) { schliesse(); return; }
      if (e.target.closest('.rad-info')) { liste(S.liste.hidden); return; }
      if (e.target.closest('[data-listezu]') || e.target === S.liste) { liste(false); return; }
      if (S.z === 'gewinn' && S.t > 0.7) setz('flug');                          // Tippen überspringt nur das Stehenbleiben
    });
    S.beob = new ResizeObserver(() => { if (A === S && layout() && S.s0) zeichne(); }); S.beob.observe(el);
    S.sprache = beiWechsel(() => queueMicrotask(() => { if (A === S) { if (S.s0) zeichne(); texte(); zeigeKonto(); } }));
    if (!S.bereit) Promise.all([bilderDa(), document.fonts ? document.fonts.load(`italic 700 40px ${schrift()}`).catch(() => {}) : 0]).then(() => { if (A === S) { zeichne(); S.bereit = true; } });
    if (!S.bereit) setTimeout(() => { if (A === S && !S.s0) zeichne(); }, 1500);      // langsames Netz: Rad ohne Bilder zeigen, sie kommen nach
    // App mitten in der Drehung beendet: Der Gewinn ist gebucht, hier wird er nachgereicht
    if (benutzt && m && !m.gezeigt) { S.rein = 0; S.nachreichen = true; } else { if (benutzt && m && S.s0) treffer(); setz(benutzt ? 'leer' : 'bereit'); }
    zeigeKonto();
    S.letzt = performance.now(); S.raf = requestAnimationFrame(bild);
  }
  /** ein Schritt zurück: Liste zu, Drehung oder Gewinnszene abkürzen, sonst schliessen. Das Ergebnis steht zu diesem Zeitpunkt längst im Spielstand */
  function schliesse() {
    const S = A; if (!S) return;
    if (!S.liste.hidden) { liste(false); return; }
    if (S.z === 'dreht' && S.los) { S.raffer = 7; return; }
    if (S.z === 'rastet') return;
    if (S.z === 'gewinn') { setz('flug'); return; }
    sound.play('exit', { gain: 0.5 }); weg(true);
  }
  function weg(sanftZu = false) {
    const S = A; if (!S) return;
    A = null; cancelAnimationFrame(S.raf); S.beob.disconnect(); S.sprache(); klang.aus(); merke({ rot: norm(S.rot) });
    const raus = () => { if (S.schuld) gebucht();                                // Shop dahinter erst jetzt neu zeichnen: mitten im Gewinn oder beim Ausblenden würde das ruckeln
      S.el.querySelectorAll('canvas').forEach((c) => { if (vorrat && c === vorrat.cv) return; c.width = c.height = 0; }); S.el.remove(); };
    S.el.classList.remove('show'); S.el.inert = true;
    if (sanftZu && !S.ruhig) { S.el.classList.add('zu'); setTimeout(raus, 200); } else raus();
  }
  function liste(an) { const S = A; S.liste.hidden = !an; S.info.setAttribute('aria-expanded', String(an)); sound.play('tap', { gain: 0.3 }); (an ? S.liste.querySelector('[data-listezu]') : S.info).focus({ preventScroll: true }); }

  // ---------------------------------------------------------------- Maße und Zeichnungen
  function layout() {
    const S = A, r = S.el.getBoundingClientRect(), b = S.buehne.getBoundingClientRect(), quer = r.width > r.height;
    if (!b.width) return false;
    const seite = Math.floor(Math.min(b.width * (quer ? 0.92 : 0.945), b.height / 1.06)), sig = `${r.width}|${r.height}|${seite}`;
    if (sig === S.sig) return false;
    S.sig = sig; S.lang = ''; S.b = seite; S.kamera.style.setProperty('--b', `${seite}px`);
    S.cx = b.left - r.left + b.width / 2; S.cy = b.top - r.top + b.height / 2 + seite * 0.012; S.w = r.width; S.h = r.height; S.quer = quer;
    S.kamera.style.left = `${S.cx - (b.left - r.left)}px`; S.kamera.style.top = `${S.cy - (b.top - r.top)}px`;
    S.preis.style.left = `${S.cx}px`; S.preis.style.top = `${S.cy}px`; S.preis.style.setProperty('--b', `${seite}px`);
    const dpr = Math.min(window.devicePixelRatio || 1, S.guete > 1 ? 3 : 2), fd = Math.min(dpr, 1.5);
    S.fx.width = Math.round(r.width * fd); S.fx.height = Math.round(r.height * fd); S.fxk = fd;
    const sk = 460 / Math.max(r.width, r.height * 0.6); S.strecke.width = Math.round(r.width * sk); S.strecke.height = Math.round(r.height * sk); S.strecke.radX = S.cx / r.width; S.strecke.radY = S.cy / r.height; S.neu = true;
    S.px = aufloesung(seite, dpr, quer);
    const rp = Math.round(seite * 1.08 * Math.min(dpr, 2)); S.ringCv.width = S.ringCv.height = rp; S.ring = createRing(S.ringCv);
    return true;
  }
  function kopiere(cv, bildCv) { cv.width = bildCv.width; cv.height = bildCv.height; cv.getContext('2d', FEST).drawImage(bildCv, 0, 0); bildCv.width = bildCv.height = 0; }
  /** Die gezeichnete Scheibe bleibt als Vorrat liegen: Sie entsteht schon, wenn der Shop das Rad anbietet, und jedes weitere Öffnen nimmt sie wieder */
  let vorrat = null; const zeichen = (px) => `${px}|${document.documentElement.lang}`, schriftDa = () => !document.fonts || document.fonts.check(`italic 700 40px ${schrift()}`);
  function scheibeFuer(px) {
    const z = zeichen(px); if (vorrat && vorrat.z === z) return vorrat.cv;
    const cv = maleScheibe(F, px); if (bilderBereit() && schriftDa()) vorrat = { z, cv }; return cv;
  }
  const aufloesung = (seite, dpr, quer) => Math.min(1440, Math.ceil(seite * SCHEIBE / 1000 * dpr * (quer ? 1.15 : 1.3) / 160) * 160);
  function vorbereiten() {
    Promise.all([bilderDa(), document.fonts ? document.fonts.load(`italic 700 40px ${schrift()}`).catch(() => {}) : 0]).then(() => {
      const los = () => { const r = stage.getBoundingClientRect(); if (!A && r.width && r.width <= r.height) scheibeFuer(aufloesung(Math.floor(r.width * 0.945), Math.min(window.devicePixelRatio || 1, sparsam() ? 2 : 3), false)); };
      if (window.requestIdleCallback) requestIdleCallback(los, { timeout: 1500 }); else setTimeout(los, 250);
    });
  }
  /** Bilder der Scheibe: scharf sofort, die beiden unscharfen in den nächsten ruhigen Bildern (nie während der Drehung) */
  function zeichne() {
    const S = A; if (!S.px) return;
    const s0 = scheibeFuer(S.px); s0.className = 'rad-lage';
    const tr = document.createElement('canvas'); tr.width = tr.height = Math.min(900, S.px); tr.className = 'rad-lage rad-treffer'; tr.style.opacity = '0';
    S.scheibe.replaceChildren(s0, tr); S.s0 = s0; S.trefferCv = tr; S.weich = []; S.offen = [[Math.min(760, S.px), 9], [Math.min(560, S.px), 30]];
    if (S.gemalt !== S.px) { S.gemalt = S.px; const p = Math.min(720, S.px); kopiere(S.glut, maleGlut(Math.min(480, p))); kopiere(S.glanz, maleGlanz(p)); }
    kopiere(S.nabe, maleNabe(Math.round(S.px * 0.23)));
    if (S.i >= 0 && ['rastet', 'gewinn', 'flug', 'fertig', 'leer'].includes(S.z)) treffer();
  }
  function unschaerfe() {
    const S = A; if (!S.offen || !S.offen.length) return;
    const [px, grad] = S.offen.shift(), cv = verwische(S.s0, px, grad); cv.className = 'rad-lage'; cv.style.opacity = '0'; S.scheibe.insertBefore(cv, S.trefferCv); S.weich.push(cv);
  }
  const treffer = () => maleTreffer(A.trefferCv, F, F[A.i], FARBE[A.i][2]);
  /** Punkt des Rads (Winkel ab oben, Radius in Einheiten) in der Ansicht, mit Kamerafahrt */
  function ort(w, r) {
    const S = A, k = S.b / 1000, a = w * Math.PI / 180, oy = S.cy - 470 * k;
    return [S.cx + Math.sin(a) * r * k * S.zoom, oy + (S.cy - Math.cos(a) * r * k - oy) * S.zoom];
  }

  // ---------------------------------------------------------------- Texte und Anzeigen
  function texte() {
    const S = A, z = S.z, gew = S.i >= 0 ? W[S.i] : null, steht = gew && (z === 'fertig' || z === 'leer');
    const satz = () => (gew ? th(gew.t === 'xpboost' ? 'shop.wheel.wonBoost' : 'shop.wheel.won', { prize: () => name(gew) }) : '');
    S.meldung.innerHTML = z === 'bereit' ? (S.fehler ? th('shop.video.unavailable') : th('shop.wheel.rule')) : z === 'wartet' ? th('shop.video.running') : z === 'dreht' || z === 'rastet' ? th('shop.wheel.spinning')
      : z === 'leer' && !gew ? th('shop.wheel.used') : satz();
    S.meldung.classList.toggle('warn', z === 'bereit' && S.fehler); S.meldung.classList.toggle('gross', !!steht);
    const start = z === 'bereit' || z === 'wartet';
    S.start.classList.toggle('zu', !start); S.start.disabled = z === 'wartet';
    S.start.innerHTML = start ? `<span class="rad-licht" aria-hidden="true"></span>${svg('play', 24)}<span>${th('shop.wheel.spin')}</span>` : `<span>${th('common.close')}</span>`;
    S.uhrEl.hidden = !(z === 'fertig' || z === 'leer'); S.uhr = ''; stelleUhr(); if (S.z !== z) return;      // genau jetzt Mitternacht: Die Anzeige steht schon auf bereit
    einpassen();
    if (gew) { const m = motiv(gew), b = S.preis.firstElementChild.style; b.backgroundImage = `url(assets/${m.b === 'lohn' ? 'pass/rewards.webp' : 'streckenboni.png'})`; b.backgroundPosition = `${m.x * 50}% 0`; S.preis.lastElementChild.innerHTML = name(gew, th); S.el.style.setProperty('--gewinn', FARBE[S.i][2]); }
  }
  /** lange Texte nach dem Gewinn: Das Rad macht unten Platz, statt sie zu berühren */
  function einpassen() {
    const S = A; S.passt = 1; if (S.quer || !S.b) return;
    const oben = S.meldung.getBoundingClientRect().top - S.el.getBoundingClientRect().top - 6, halt = S.cy - 0.47 * S.b;
    S.passt = klemme((oben - halt) / (0.995 * S.b), 0.62, 1);
  }
  function stelleUhr() {
    const S = A; if (S.uhrEl.hidden) return;
    if (frei()) { S.i = -1; S.trefferCv.style.opacity = '0'; setz('bereit'); return; }      // Mitternacht: die nächste Drehung ist da
    const s = dauer(bisMorgen()); if (s !== S.uhr) { S.uhr = s; S.uhrEl.innerHTML = `${svg('clock', 17)}<span>${th('shop.free.wheelUsed')}</span><b>${s}</b>`; }
  }
  /** Anzeige oben: vor der Gutschrift der alte Stand, danach der wirkliche. k = Anteil beim Hochzählen */
  function zeigeKonto(k = 1) {
    const S = A, neu = konto(), alt = S.kontoAlt || neu, w = (n) => Math.round(alt[n] + (neu[n] - alt[n]) * k), sig = `${w('coins')}|${w('nitro')}|${w('boost')}`;
    if (sig === S.angezeigt) return; S.angezeigt = sig;
    const bs = [...S.konto.querySelectorAll('b')];
    for (const n of ['coins', 'nitro', 'boost']) S.konto.querySelector(`[data-k="${n}"] b`).textContent = zahl(w(n));
    const lang = bs.map((b) => b.textContent.length).join(); if (lang === S.lang) return; S.lang = lang;      // Schriftgrösse nur prüfen, wenn eine Stelle dazukommt
    for (const f of [1, 0.86, 0.74, 0.62, 0.5]) { S.konto.style.setProperty('--ho-fs', String(f)); if (!bs.some((b) => b.scrollWidth > b.clientWidth + 1)) break; }
  }

  // ---------------------------------------------------------------- Ablauf
  function setz(z) {
    const S = A; S.z = z; S.t = 0; S.el.dataset.z = z;
    if (z === 'rastet') { klang.windAus(); klang.einrasten(); vib(28); treffer(); S.v = 0; }
    if (z === 'gewinn') { const s = stufe(S.i); klang.gewinn(s); vib(s === 2 ? [40, 50, 40, 50, 120] : [20, 40, 40]); S.el.dataset.stufe = s; S.bruch = 0; }
    if (z === 'flug') { merke({ gezeigt: true }); S.gelandet = false; starteFlug(); }
    if (z === 'fertig') { S.kontoAlt = null; zeigeKonto(); }
    texte();
  }
  async function tippe(e) {
    const S = A; if (!S) return; e.stopPropagation();
    if (S.z === 'fertig' || S.z === 'leer') { schliesse(); return; }
    if (S.z !== 'bereit' || !frei()) return;                                     // genau eine Drehung je gültigem Tipp
    S.kontoAlt = { ...konto() }; S.fehler = false; klang.start(); vib(12); S.stoss = 1; setz('wartet');
    let r = { ok: false }; try { r = await drehen(); } catch (err) { console.warn('Glücksrad', err); }
    if (r.ok) { S.schuld = true; const z = W[r.i], w = norm(ruhe(F, r.i, Math.random())); merke({ tag: tag(), pid: pid(), i: r.i, t: z.t, n: z.n, rot: w, gezeigt: false }); S.zielRot = w; }      // Lage im Feld ist Zierde, das Feld steht fest
    if (A !== S) { if (r.ok) verpasst(r.i); return; }
    if (!r.ok) { S.kontoAlt = null; if (frei()) S.fehler = true; setz(frei() ? 'bereit' : 'leer'); return; }
    S.i = r.i; if (!S.s0) zeichne();
    if (!S.liste.hidden) { S.liste.hidden = true; S.info.setAttribute('aria-expanded', 'false'); }      // Liste darf die Drehung nicht verdecken
    if (S.ruhig) { S.plan = null; S.vonRot = S.rot; } else { while (S.offen.length) unschaerfe(); S.plan = plane(S.rot, S.zielRot); S.raffer = 1; S.rollt = 0; S.bremst = 0; klang.los(); }
    setz('dreht');
  }

  function bild(jetzt) {
    const S = A; if (!S) return;
    S.raf = requestAnimationFrame(bild);
    const roh = (jetzt - S.letzt) / 1000; S.letzt = jetzt; if (roh <= 0) return;
    if (!S.los) {                                                                // Das Rad fährt erst auf, wenn es gezeichnet ist: sonst verschluckt der Aufbau die Bewegung
      S.wart = (S.wart || 0) + roh; S.glatt = S.s0 && roh < 0.04 ? (S.glatt || 0) + 1 : 0;
      if (S.s0 && S.offen.length) { male(0); unschaerfe(); S.glatt = 0; return; }
      if (!S.s0 || (S.glatt < 2 && S.wart < 0.7)) { if (S.s0) male(0); return; }
      S.los = true; S.el.classList.add('los'); klang.zuendung(); if (S.nachreichen) setz('rastet');
    }
    const dt = S.z === 'dreht' && S.t < 0.1 && roh > 0.05 ? 0.016 : Math.min(roh, 0.25);                                              // verpasste Bilder holt die Zeit nach; nach langer Pause geht es an derselben Stelle weiter
    S.seit += dt; S.frame++;
    if (S.frame > 3 && S.z !== 'dreht') unschaerfe();
    if (roh < 0.2) { S.langsam = S.langsam * 0.95 + (roh > 0.024 ? 0.05 : 0); if (S.langsam > 0.6 && S.guete > 0 && S.seit > 1) { S.guete--; S.langsam = 0; } }
    S.t += dt * (S.z === 'dreht' ? S.raffer : 1);
    const kante = S.z;
    if (S.z === 'dreht') drehschritt(dt);
    else if (S.z === 'rastet' && S.t >= RASTEN) setz('gewinn');
    else if (S.z === 'gewinn' && S.t >= HALTEN[stufe(S.i)]) setz('flug');
    else if (S.z === 'flug' && S.t >= (S.ruhig ? 0.3 : FLUG)) setz('fertig');
    if (A !== S) return;
    if (S.frame % 20 === 0) { stelleUhr(); if (!S.kontoAlt) zeigeKonto(); }
    male(dt, kante);
  }
  function drehschritt(dt) {
    const S = A;
    if (!S.plan) {                                                               // reduzierte Bewegung: kurz abblenden, Feld steht
      if (S.t > 0.25) S.rot = S.zielRot;
      if (S.t > 0.5) setz('rastet'); return;
    }
    const P = S.plan, vor = S.rot; S.rot = P.winkel(S.t); S.v = P.tempo(S.t);
    const k = S.v / P.v, n = wechsel(F, vor, S.rot);
    if (n) { klang.klick(k); S.zunge = Math.max(S.zunge, 12 + 5 * k); S.zungeV = 0; }
    else if (Math.floor(vor / 15) !== Math.floor(S.rot / 15)) klang.freilauf(k);
    klang.wind(S.raffer > 1 ? k * 0.5 : k);
    const rollt = klemme((S.t - P.rollbeginn) / (P.dauer - P.rollbeginn)); S.rollt = rollt;
    S.bremst = rollt > 0 ? k * (1 - rollt) ** 0.4 : 0;
    S.hitze = klemme(S.hitze + (S.bremst * 1.9 - S.hitze * 0.42) * dt);
    if (S.guete > 1 && S.bremst > 0.12 && Math.random() < S.bremst * 0.9) funken(1 + (S.bremst * 2.4 | 0));
    if (S.t >= P.dauer) { S.rot = norm(P.nach); setz('rastet'); }
  }

  // ---------------------------------------------------------------- jedes Bild
  function male(dt) {
    const S = A, z = S.z, P = S.plan, k = P && z === 'dreht' ? S.v / P.v : 0, auf = S.ruhig ? 1 : klemme(S.seit / 0.6), ruhigK = z === 'dreht' && !P;
    if (z !== 'dreht') S.hitze *= Math.exp(-dt * 0.95);
    // Kamera: beim Anlauf ein kleiner Schritt zurück, beim Ausrollen an den Zeiger heran, beim Gewinn zurück zum ganzen Rad
    const nah = S.quer ? 1.16 : ZOOM;
    if (S.ruhig) S.zoom = z === 'fertig' || z === 'leer' ? S.passt : 1;
    else {
      if (z === 'dreht') S.zoom = 1 - 0.035 * sanft(S.t / 0.4) * (1 - sanft(S.rollt * 3)) + (nah - 1) * sanft((S.rollt - 0.24) / 0.5);
      else if (z === 'gewinn') S.zoom = 1 + (S.zoomVon - 1) * (1 - aus3(S.t / 0.5));
      else if (z === 'fertig' || z === 'leer') S.zoom += (S.passt - S.zoom) * (z === 'leer' ? 1 : 1 - Math.exp(-dt * 12));
      else if (z !== 'rastet') S.zoom = 1;
      if (z === 'dreht' || z === 'rastet') S.zoomVon = S.zoom;
    }
    const gr = S.zoom * (0.82 + 0.18 * federnd(auf)); S.kamera.style.transform = `translate(-50%,-50%) scale(${gr.toFixed(4)})`;
    // Scheibe: Stellung, Nachfedern beim Einrasten, Hereinrollen beim Öffnen
    const zitter = z === 'rastet' && !S.ruhig ? Math.min(0.55, engstes * 0.05) * Math.exp(-S.t * 13) * Math.sin(S.t * 46) : 0;
    S.scheibe.style.transform = `rotate(${(S.rot % 360 + zitter - S.rein * (1 - aus3(auf))).toFixed(3)}deg)`;
    if (S.weich.length > 1) {
      const a = S.guete > 0 ? sanft((S.v - 110) / 260) : 0, b = sanft((S.v - 420) / 330);
      if (a !== S.wa) { S.weich[0].style.opacity = a.toFixed(3); S.wa = a; } if (b !== S.wb) { S.weich[1].style.opacity = b.toFixed(3); S.wb = b; }
    }
    S.s0.style.opacity = ruhigK ? String(klemme(Math.abs(S.t - 0.25) / 0.25, 0.12)) : '1';
    const zeigt = z === 'rastet' ? klemme(S.t / 0.14) : z === 'gewinn' || z === 'flug' || z === 'fertig' || (z === 'leer' && S.i >= 0) ? 1 : 0;
    S.trefferCv.style.opacity = zeigt.toFixed(3);
    S.glut.style.opacity = S.hitze < 0.01 ? '0' : (S.hitze * (0.93 + 0.07 * Math.sin(S.seit * 31))).toFixed(3);
    S.glanz.style.transform = `rotate(${(Math.sin(S.rot / 57.3 * 0.5) * 7).toFixed(2)}deg)`;
    // Zeiger: Stifte biegen die Zunge, danach federt sie zurück. Beim Stillstand steht sie gerade
    const kn = Math.min(2.4, engstes * 0.18), d = grenzabstand(F, S.rot), druck = z === 'dreht' && P && d > -kn && d < kn ? 17 * (d + kn) / (2 * kn) : 0;
    const st = Math.min(dt, 0.05) / 5; for (let i = 0; i < 5; i++) { S.zungeV += (-1500 * S.zunge - 34 * S.zungeV) * st; S.zunge += S.zungeV * st; }
    if (druck > S.zunge) { S.zunge = druck; S.zungeV = 0; }
    S.zungeEl.style.transform = `rotate(${(-S.zunge).toFixed(2)}deg)`;
    S.stoss = (S.stoss || 0) * Math.exp(-dt * 9);
    const greift = S.ruhig ? 0 : z === 'dreht' ? -9 * sanft(S.t / 0.18) * (1 - sanft(S.rollt * 9)) + (S.bremst || 0) * Math.sin(S.seit * 90) * 1.4 : z === 'rastet' ? 13 * Math.exp(-S.t * 15) * Math.cos(S.t * 30) : S.stoss * 9;
    S.zange.style.transform = `translateY(${greift.toFixed(2)}px)`;
    ringBild(z, k, auf);
    // Strecke hinter dem Rad
    const tempo = z === 'dreht' ? k : z === 'gewinn' && stufe(S.i) === 2 ? 0.5 * (1 - klemme(S.t / 2.4)) : 0;
    S.fahrt = (S.fahrt || 0) + (tempo - (S.fahrt || 0)) * (1 - Math.exp(-dt * 7)); S.weg += dt * (S.ruhig ? 0 : (z === 'leer' || z === 'fertig' ? 0.35 : 1.2) + 46 * S.fahrt);
    if (S.neu || (!S.ruhig && S.guete > 0 && (S.fahrt > 0.02 && S.guete > 1 || S.frame % 2 === 0))) { S.maleStrecke(S.weg, S.fahrt, S.i >= 0 && z === 'gewinn' ? FARBE[S.i][2] : ''); S.neu = false; }
    if (z === 'wartet' && !S.warm) vorwaermen(); else preisBild(z);
    effekte(dt);
  }
  function ringBild(z, k, auf) {
    const S = A, s = S.seit, rot = (q) => (q > 0.66 ? '#ff2b43' : '#e9f0fa');
    let wert, farbe = rot;
    if (z === 'gewinn' || z === 'flug') {                                        // Entladung: das Licht läuft vom Zeiger um das ganze Rad, beim Flug läuft es unten aus
      const f = FARBE[S.i][2], lauf = S.ruhig ? 1 : z === 'gewinn' ? aus3((S.t - 0.05) / 0.5) * 1.1 : 1.1, leer = z === 'flug' ? sanft(S.t / 0.6) * 1.15 : 0, puls = S.ruhig ? 1 : 0.84 + 0.16 * Math.cos((S.t - 0.5) * 7);
      farbe = () => f; wert = (q) => { const o = 1 - q; return klemme((lauf - o) * 9) * klemme((o - leer) * 9 + (leer ? 0 : 1)) * puls; };
    } else if (z === 'wartet') {                                                 // angefragt: zwei Lichter laufen um das Rad
      wert = (q, i) => { const p = (s * 34) % 36, a = (p - i % 36 + 36) % 36; return 0.08 + Math.max(0, 1 - a / 11); };
    } else {
      const zuend = S.ruhig ? 0 : auf < 1 ? Math.sin(Math.PI * klemme(auf * 1.02)) ** 0.8 : 0;                                   // Zündung: einmal voll ausschlagen
      const leerlauf = z === 'bereit' ? 0.16 + (S.ruhig ? 0 : 0.03 * Math.sin(s * 2.1) + 0.018 * Math.sin(s * 5.3)) + S.stoss * 0.4 : 0;
      const ziel = z === 'dreht' ? 0.05 + 0.86 * k ** 0.85 + (k > 0.96 ? 0.02 * Math.sin(s * 40) : 0) : leerlauf;
      S.pegel += (ziel - S.pegel) * (z === 'rastet' ? 0.35 : 0.4); const p = Math.max(S.pegel, zuend * 0.92);
      wert = (q) => klemme((p - q) * 22 + 0.5) * (z === 'leer' || z === 'fertig' ? 0 : 1);
    }
    S.ring(wert, farbe);
  }
  /** Während das Video lädt, einmal alles fast unsichtbar zeigen, was beim Gewinn gebraucht wird: Bild, Schrift, Verdunklung, Markierung, Funken. So hängt der erste Gewinn nicht */
  function vorwaermen() {
    const S = A, n = S.wn = (S.wn || 0) + 1, z = W.find((x) => motiv(x).b === (n < 4 ? 'lohn' : 'funde')) || W[0], m = motiv(z), ic = S.preis.firstElementChild, tx = S.preis.lastElementChild; S.preisAn = true;
    if (n > 8) { S.warm = true; preisBild('wartet'); return; }
    ic.style.backgroundImage = `url(assets/${m.b === 'lohn' ? 'pass/rewards.webp' : 'streckenboni.png'})`; ic.style.backgroundPosition = `${m.x * 50}% 0`; ic.style.transform = 'translate(-50%,-50%)'; if (n === 1) tx.innerHTML = name(z, th);
    tx.style.opacity = '1'; tx.style.transform = 'translate(-50%,0)'; S.preis.style.opacity = S.dunkel.style.opacity = S.trefferCv.style.opacity = '0.011'; for (const w of S.weich) w.style.opacity = '0.011'; S.wa = S.wb = -1;
    const c = S.fxc; c.setTransform(S.fxk, 0, 0, S.fxk, 0, 0); c.globalAlpha = 0.011; c.lineCap = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(S.cx, S.cy, 90, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(S.cx, S.cy); c.lineTo(S.cx + 20, S.cy + 9); c.stroke();
    for (const x of W) c.drawImage(plaettchen(x), S.cx, S.cy, 40, 40); c.globalAlpha = 1; S.fxVoll = true;
  }
  function preisBild(z) {
    const S = A, el = S.preis, zeigt = z === 'gewinn' || z === 'flug';
    if (!zeigt) { if (S.preisAn) { el.style.opacity = '0'; S.dunkel.style.opacity = '0'; S.preisAn = false; } return; }
    S.preisAn = true; const f = F[S.i], ic = el.firstElementChild, tx = el.lastElementChild, k = S.b / 1000;
    if (z === 'gewinn') {
      const h = S.ruhig ? 1 : klemme((S.t - 0.04) / 0.5), w = ((f.mitte + S.rot + 180) % 360 + 360) % 360 - 180, [x0, y0] = ort(w, f.breite < 21 ? 300 : 186);      // Start genau auf dem Bild im getroffenen Feld
      if (S.bruch === 0) { S.vonX = x0 - S.cx; S.vonY = y0 - S.cy; S.vonW = w; S.bruch = 1; }
      const e = federnd(h), g = sanft(h), zx = 0, zy = -62 * k;
      el.style.opacity = '1'; ic.style.transform = `translate(-50%,-50%) translate(${(S.vonX + (zx - S.vonX) * g).toFixed(1)}px,${(S.vonY + (zy - S.vonY) * g).toFixed(1)}px) rotate(${(S.vonW * (1 - g)).toFixed(1)}deg) scale(${(0.36 + 0.64 * e).toFixed(3)})`;
      const q = S.ruhig ? 1 : klemme((S.t - 0.26) / 0.2); tx.style.opacity = q.toFixed(2); tx.style.transform = `translate(-50%,0) translateX(${(-26 * (1 - aus3(q))).toFixed(1)}px) scale(${(1.12 - 0.12 * aus3(q)).toFixed(3)})`;
      S.dunkel.style.opacity = (0.86 * sanft((S.t - 0.02) / 0.3)).toFixed(3);
      if (S.bruch === 1 && S.t > 0.3 && !S.ruhig) { S.bruch = 2; S.wellen.push({ t: 0, s: 1 }); if (stufe(S.i) > 0) S.wellen.push({ t: -0.16, s: 1.3 }); if (stufe(S.i) === 2) { S.wellen.push({ t: -0.34, s: 1.9 }); regen(); } else splitter(stufe(S.i) ? 26 : 12); }
    } else {
      const q = klemme(S.t / 0.3); el.style.opacity = (1 - q).toFixed(2); if (!S.ruhig) ic.style.transform = `translate(-50%,-50%) translate(0px,${(-62 * k).toFixed(1)}px) scale(${(1 - 0.45 * sanft(q)).toFixed(3)})`; S.dunkel.style.opacity = (0.86 * (1 - q)).toFixed(3);
    }
  }

  // ---------------------------------------------------------------- Funken, Splitter, Flug zur Anzeige
  const dazu = (o) => { if (A.teil.length < 110) A.teil.push(o); };
  function funken(n) {
    const S = A, [x, y] = ort(21, 455), v = S.b * 1.5;
    for (let i = 0; i < n; i++) { const w = (14 + Math.random() * 40) * Math.PI / 180, s = v * (0.5 + Math.random() * 0.9); dazu({ a: 'funke', x, y: y + (Math.random() - 0.5) * S.b * 0.05 * S.zoom, vx: Math.cos(w) * s, vy: Math.sin(w) * s, t: 0, d: 0.16 + Math.random() * 0.26 }); }
  }
  function splitter(n) {
    const S = A, r = S.b * 0.15;
    for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2 + Math.random() * 0.4, s = S.b * (0.75 + Math.random() * 0.7); dazu({ a: 'splitter', x: S.cx + Math.cos(w) * r, y: S.cy - S.b * 0.06 + Math.sin(w) * r, vx: Math.cos(w) * s, vy: Math.sin(w) * s, t: 0, d: 0.45 + Math.random() * 0.25 }); }
  }
  function regen() {
    const S = A; splitter(34);
    for (let i = 0; i < 26; i++) { const w = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, s = S.b * (1.5 + Math.random() * 1.3); dazu({ a: 'stueck', x: S.cx, y: S.cy, vx: Math.cos(w) * s, vy: Math.sin(w) * s, g: S.b * 4.2, t: -Math.random() * 0.25, d: 1.9, s: S.b * (0.07 + Math.random() * 0.06), w: Math.random() * 6, vw: (Math.random() - 0.5) * 9 }); }
  }
  function starteFlug() {
    const S = A, z = W[S.i], r = S.el.getBoundingClientRect(), chip = S.konto.querySelector(`[data-k="${z.t === 'coins' ? 'coins' : z.t === 'nitro' ? 'nitro' : 'boost'}"]`), i = chip.firstElementChild.getBoundingClientRect();
    S.chip = chip; if (S.ruhig) return;
    const n = z.t === 'coins' ? [6, 9, 14][stufe(S.i)] : z.n, x1 = i.left - r.left + i.width / 2, y1 = i.top - r.top + i.height / 2;
    for (let j = 0; j < n; j++) dazu({ a: 'flug', x0: S.cx, y0: S.cy - S.b * 0.062, x1, y1, seite: (j % 2 ? 1 : -1) * (0.3 + 0.7 * ((j * 0.37) % 1)) * S.b * 0.34, t: -j * (0.26 / n), d: 0.46, s0: S.b * (z.t === 'coins' ? 0.15 : 0.3), s1: i.width * 1.15 });
  }
  const muenze = () => plaettchen(W[A.i].t === 'coins' ? { t: 'coins', n: 1 } : W[A.i]);
  function effekte(dt) {
    const S = A, c = S.fxc, k = S.fxk;
    if (S.z === 'flug') {
      if (!S.gelandet && S.t > (S.ruhig ? 0.02 : 0.42)) { S.gelandet = true; S.landung = S.t; sound.play('coins', { gain: 0.8 }); S.chip.classList.remove('rad-an'); void S.chip.offsetWidth; S.chip.classList.add('rad-an'); }
      if (S.gelandet) zeigeKonto(S.ruhig ? 1 : klemme((S.t - S.landung) / 0.42));
    }
    if (!S.teil.length && !S.wellen.length) { if (S.fxVoll) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, S.fx.width, S.fx.height); S.fxVoll = false; } return; }
    S.fxVoll = true; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, S.w, S.h);
    const licht = S.i >= 0 ? FARBE[S.i][2] : '#fff';
    for (const w of S.wellen) {
      w.t += dt; const q = w.t / 0.62; if (q < 0) continue;
      c.globalAlpha = 0.75 * (1 - klemme(q)) ** 1.6; c.strokeStyle = licht; c.lineWidth = S.b * 0.03 * (1 - klemme(q)) + 1; c.beginPath(); c.arc(S.cx, S.cy - S.b * 0.03, S.b * (0.16 + 0.42 * w.s * aus3(q)), 0, Math.PI * 2); c.stroke();
    }
    S.wellen = S.wellen.filter((w) => w.t < 0.62);
    c.lineCap = 'round';
    for (const p of S.teil) {
      p.t += dt; if (p.t < 0) continue; const q = klemme(p.t / p.d);
      if (p.a === 'flug') {
        const e = q * q * (3 - 2 * q), g = Math.sin(Math.PI * q), x = p.x0 + (p.x1 - p.x0) * e + p.seite * g, y = p.y0 + (p.y1 - p.y0) * e ** 1.25;
        c.globalAlpha = q >= 1 ? 0 : 1; { const g2 = p.s0 + (p.s1 - p.s0) * e; c.drawImage(muenze(), x - g2 / 2, y - g2 / 2, g2, g2); } continue;
      }
      if (p.g) p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.a === 'stueck') { p.w += p.vw * dt; c.save(); c.translate(p.x, p.y); c.rotate(p.w); c.scale(0.35 + 0.65 * Math.abs(Math.cos(p.w * 1.7)), 1); c.globalAlpha = 1 - q ** 4; c.drawImage(muenze(), -p.s / 2, -p.s / 2, p.s, p.s); c.restore(); continue; }
      if (p.a === 'funke') p.vy += S.b * 3 * dt; else { p.vx *= Math.exp(-dt * 3.2); p.vy *= Math.exp(-dt * 3.2); }
      const l = p.a === 'funke' ? 0.022 : 0.035; c.globalAlpha = (1 - q) ** 0.8; c.strokeStyle = p.a === 'funke' ? (q < 0.4 ? '#fff0c2' : '#ff9a3c') : licht; c.lineWidth = p.a === 'funke' ? 1.6 : 2.6 * (1 - q) + 0.6;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * l, p.y - p.vy * l); c.stroke();
    }
    S.teil = S.teil.filter((p) => p.t < p.d && !(p.y > S.h + 60)); c.globalAlpha = 1;
  }

  bilder();
  return { auf, schliesse, vorbereiten, get offen() { return !!A; }, feldBei: () => (A ? feldBei(F, A.rot).i : -1) };
}
