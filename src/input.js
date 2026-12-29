// Steuerung: Finger irgendwo auflegen und nach links/rechts ziehen – das Auto folgt der Bewegung.
// Nach unten ziehen und halten bremst, loslassen oder hochschieben gibt wieder Gas.
// Am PC zum Testen: Pfeiltasten oder A/D gedrückt halten, S oder Pfeil runter bremst.

// Geste in Pixeln: Lenken geht quer, schräges Lenken darf nie bremsen
export const G = {
  tot: 28,                  // so weit nach unten, bis die Bremse greift
  aus: 14,                  // darunter löst sie wieder
  schritt: 6,               // erst ab so viel Weg auswerten (Zittern)
  quer: 1, querAn: 0.35,    // so viel seitlicher Weg wird abgezogen (vor / nach dem Greifen)
  rueck: 1.5,               // Hochschieben löst schneller als Runterziehen greift
  leck: 12,                 // px/s: eine langsam sinkende Hand bremst nie
  min: 0.35,                // Stärke beim Greifen, voll nach 8 % der Höhe (40–72 px)
};

/** Eine Lenkrichtung der Tastatur: gedrückt, solange eine ihrer Tasten unten ist. Ein Tipp, der zwischen zwei Bildern beginnt und endet
 *  (10–20 Bilder/s), zählt genau ein Bild lang statt gar nicht. */
function richtung() {
  const unten = new Set();
  let gelesen = true, tipp = 0;             // tipp: Zeitpunkt des Loslassens, solange noch kein Bild die Taste gesehen hat
  return {
    get an() {
      gelesen = true;
      if (tipp && performance.now() - tipp > 250) tipp = 0;       // zu alt (Pause, Menü): zählt nicht nach
      if (tipp) queueMicrotask(() => { tipp = 0; });              // alle Teilschritte dieses Bildes sehen ihn, das nächste nicht mehr
      return unten.size > 0 || tipp > 0;
    },
    druck(k) { if (!unten.size) gelesen = false; unten.add(k); },
    los(k) { if (unten.delete(k) && !unten.size && !gelesen) tipp = performance.now(); },
    leer() { unten.clear(); tipp = 0; gelesen = true; },
  };
}

/** Bremsweg eines Fingers. Quer gezogener Weg zählt dagegen, damit Spurwechsel mit schrägem Daumen nicht bremsen. */
export function bremsNeu(x, y, t) { return { x, y, t, tief: 0, an: false, y0: y, voll: 40 }; }
export function bremsWeg(b, x, y, t, h) {
  if (!Number.isFinite(y) || !Number.isFinite(b.y)) return;
  if (!b.an) b.tief = Math.max(0, b.tief - G.leck * Math.max(0, t - b.t) / 1000);
  b.t = t;
  const quer = Math.abs(x - b.x), dy = y - b.y;
  if (Math.hypot(quer, dy) < G.schritt) return;
  b.x = x; b.y = y;
  if (b.an) b.tief += dy > 0 ? Math.max(0, dy - G.querAn * quer) : -G.rueck * Math.max(0, -dy - G.querAn * quer);
  else b.tief += dy > 0 ? Math.max(0, dy - G.quer * quer) : dy;
  if (b.tief <= 0) { b.tief = 0; b.an = false; b.y0 = y; return; }
  if (!b.an && b.tief >= G.tot) {
    b.an = true;
    b.voll = Math.max(16, Math.min(72, Math.max(40, 0.08 * h), h - 20 - y));      // Finger tief unten: weniger Weg bis zur vollen Bremse
  } else if (b.an && (b.tief < G.aus || y <= b.y0)) { b.an = false; b.tief = 0; b.y0 = y; return; }
  if (b.an) b.tief = Math.min(b.tief, G.tot + b.voll);
}
export const bremsKraft = (b) => (b.an ? G.min + (1 - G.min) * Math.max(0, Math.min(1, (b.tief - G.tot) / b.voll)) : 0);

/** accept(e): true = Finger steuert, 'warten' = aufgelegt, zählt aber erst ab dem nächsten true (Countdown), sonst gehört er einem Menü.
 *  Wird auch bei jeder Bewegung gefragt: unter Pause und Fenstern lenkt ein liegender Finger nicht weiter. */
export function createInput(target, { onDrag, onKeys, onDown, accept = () => true }) {
  // Alle Finger auf der Strecke in der Reihenfolge des Auflegens. Es steuert nur der erste; hebt er ab, übernimmt der nächste
  // von seiner jetzigen Stelle aus (Daumenwechsel ohne Lücke und ohne Sprung).
  const finger = new Map();                 // pointerId → { x, w: Breite der Bühne bei x, wartet: im Countdown aufgelegt um, b: Bremsweg }
  const release = () => finger.clear();

  target.addEventListener('pointerdown', (e) => {
    if (onDown) onDown(e);
    if (e.pointerType === 'mouse' && e.button !== 0) return;      // nur die linke Maustaste lenkt
    // Ein neuer erster Finger heißt: kein anderer Finger liegt mehr auf. Ein „hängender“ alter Finger (Loslassen kam nie an,
    // z. B. weil auf dem iPhone ein Dialog darüber aufging) darf die Steuerung nicht blockieren.
    if (e.isPrimary) release();
    const ok = accept(e);
    if (!ok) return;                        // Menü-Knöpfe nicht

    finger.set(e.pointerId, { x: e.clientX, w: target.clientWidth, wartet: ok === true ? 0 : performance.now(), b: bremsNeu(e.clientX, e.clientY, performance.now()) });
    try { target.setPointerCapture(e.pointerId); } catch { /* egal */ }
  });

  target.addEventListener('pointermove', (e) => {
    const f = finger.get(e.pointerId);
    if (!f) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { finger.delete(e.pointerId); return; }      // Loslassen kam nie an
    const dx = e.clientX - f.x, w = target.clientWidth, gedreht = w !== f.w;
    f.x = e.clientX; f.w = w;
    if (finger.keys().next().value !== e.pointerId || accept(e) !== true) { f.b = bremsNeu(e.clientX, e.clientY, performance.now()); return; }
    f.wartet = 0;
    if (gedreht) f.b = bremsNeu(e.clientX, e.clientY, performance.now()); else bremsWeg(f.b, e.clientX, e.clientY, performance.now(), target.clientHeight);
    if (dx !== 0 && w && !gedreht) onDrag(dx, w);                 // Gerät gedreht: neue Koordinaten, der Sprung ist keine Bewegung
  });

  const end = (e) => { finger.delete(e.pointerId); };
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);
  target.addEventListener('lostpointercapture', end);
  // Loslassen außerhalb der Bühne (Dialog, Rivalen-Ergebnis über dem Spiel) zählt auch
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
  // Kein Finger mehr auf dem Bildschirm, aber das Loslassen kam nicht an: sonst bliebe die Bremse hängen
  for (const n of ['touchend', 'touchcancel']) window.addEventListener(n, (e) => { if (e.touches && e.touches.length === 0) release(); }, { capture: true, passive: true });
  // Langes Drücken beim Lenken: kein Kontextmenü, es bräche die Berührung ab
  target.addEventListener('contextmenu', (e) => { if (finger.size) e.preventDefault(); });
  // Drehen um 180°: gleiche Breite, trotzdem neue Koordinaten
  window.addEventListener('orientationchange', () => { for (const f of finger.values()) { f.w = 0; f.b.tief = 0; f.b.an = false; } });

  const links = richtung(), rechts = richtung(), runter = richtung();
  const keys = {                            // main.js liest an/aus und setzt beim Pausieren auf false
    get left() { return links.an; }, set left(v) { if (!v) links.leer(); },
    get right() { return rechts.an; }, set right(v) { if (!v) rechts.leer(); },
    get down() { return runter.an; }, set down(v) { if (!v) runter.leer(); },
  };
  const clearKeys = () => { links.leer(); rechts.leer(); runter.leer(); };
  // Fokus weg: Finger und Tasten loslassen (das Loslassen kommt sonst nie an)
  window.addEventListener('blur', () => { release(); clearKeys(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); clearKeys(); } });

  const welche = (e) => e.code || String(e.key).toLowerCase();    // die Taste selbst: mit Umschalt heißt sie beim Loslassen anders
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Meta') { clearKeys(); return; }                // Mac: mit gedrückter Befehlstaste kommt das Loslassen anderer Tasten nie an
    if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;   // Tippen in Feldern
    const pfeil = e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowDown';
    if (e.metaKey || e.altKey || (e.ctrlKey && !pfeil)) return;   // Tastenkürzel des Browsers sind kein Lenken
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') links.druck(welche(e));
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') rechts.druck(welche(e));
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') runter.druck(welche(e));
  });
  window.addEventListener('keyup', (e) => { links.los(welche(e)); rechts.los(welche(e)); runter.los(welche(e)); }, true);
  onKeys(keys);
  return {
    /** neue Fahrt oder Startseite: liegende Finger loslassen; wer im Countdown aufgelegt hat, wartet weiter auf „Los“ */
    reset() { for (const [id, f] of finger) if (!f.wartet || performance.now() - f.wartet > 4000) finger.delete(id); },
    clearKeys,
    /** Stärke der Bremse 0 … 1, nur der steuernde Finger zählt */
    bremse() { const f = finger.values().next().value; return f ? bremsKraft(f.b) : 0; },
    /** Bremse lösen: ein liegender Finger muss neu nach unten ziehen */
    bremsLos() { for (const f of finger.values()) { f.b.tief = 0; f.b.an = false; f.b.y0 = f.b.y; } },
  };
}
