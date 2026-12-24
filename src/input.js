// Steuerung: Finger irgendwo auflegen und nach links/rechts ziehen – das Auto folgt der Bewegung.
// Am PC zum Testen: Pfeiltasten oder A/D gedrückt halten.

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

/** accept(e): true = Finger steuert, 'warten' = aufgelegt, zählt aber erst ab dem nächsten true (Countdown), sonst gehört er einem Menü.
 *  Wird auch bei jeder Bewegung gefragt: unter Pause und Fenstern lenkt ein liegender Finger nicht weiter. */
export function createInput(target, { onDrag, onKeys, onDown, accept = () => true }) {
  // Alle Finger auf der Strecke in der Reihenfolge des Auflegens. Es steuert nur der erste; hebt er ab, übernimmt der nächste
  // von seiner jetzigen Stelle aus (Daumenwechsel ohne Lücke und ohne Sprung).
  const finger = new Map();                 // pointerId → { x, w: Breite der Bühne bei x, wartet: im Countdown aufgelegt um }
  const release = () => finger.clear();

  target.addEventListener('pointerdown', (e) => {
    if (onDown) onDown(e);
    if (e.pointerType === 'mouse' && e.button !== 0) return;      // nur die linke Maustaste lenkt
    // Ein neuer erster Finger heißt: kein anderer Finger liegt mehr auf. Ein „hängender“ alter Finger (Loslassen kam nie an,
    // z. B. weil auf dem iPhone ein Dialog darüber aufging) darf die Steuerung nicht blockieren.
    if (e.isPrimary) release();
    const ok = accept(e);
    if (!ok) return;                        // Menü-Knöpfe nicht

    finger.set(e.pointerId, { x: e.clientX, w: target.clientWidth, wartet: ok === true ? 0 : performance.now() });
    try { target.setPointerCapture(e.pointerId); } catch { /* egal */ }
  });

  target.addEventListener('pointermove', (e) => {
    const f = finger.get(e.pointerId);
    if (!f) return;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { finger.delete(e.pointerId); return; }      // Loslassen kam nie an
    const dx = e.clientX - f.x, w = target.clientWidth, gedreht = w !== f.w;
    f.x = e.clientX; f.w = w;
    if (finger.keys().next().value !== e.pointerId || accept(e) !== true) return;
    f.wartet = 0;
    if (dx !== 0 && w && !gedreht) onDrag(dx, w);                 // Gerät gedreht: neue Koordinaten, der Sprung ist keine Bewegung
  });

  const end = (e) => { finger.delete(e.pointerId); };
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);
  target.addEventListener('lostpointercapture', end);
  // Loslassen außerhalb der Bühne (Dialog, Rivalen-Ergebnis über dem Spiel) zählt auch
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
  // Langes Drücken beim Lenken: kein Kontextmenü, es bräche die Berührung ab
  target.addEventListener('contextmenu', (e) => { if (finger.size) e.preventDefault(); });
  // Drehen um 180°: gleiche Breite, trotzdem neue Koordinaten
  window.addEventListener('orientationchange', () => { for (const f of finger.values()) f.w = 0; });

  const links = richtung(), rechts = richtung();
  const keys = {                            // main.js liest an/aus und setzt beim Pausieren auf false
    get left() { return links.an; }, set left(v) { if (!v) links.leer(); },
    get right() { return rechts.an; }, set right(v) { if (!v) rechts.leer(); },
  };
  const clearKeys = () => { links.leer(); rechts.leer(); };
  // Fokus weg: Finger und Tasten loslassen (das Loslassen kommt sonst nie an)
  window.addEventListener('blur', () => { release(); clearKeys(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { release(); clearKeys(); } });

  const welche = (e) => e.code || String(e.key).toLowerCase();    // die Taste selbst: mit Umschalt heißt sie beim Loslassen anders
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Meta') { clearKeys(); return; }                // Mac: mit gedrückter Befehlstaste kommt das Loslassen anderer Tasten nie an
    if (e.target && e.target.closest && e.target.closest('input, textarea, select')) return;   // Tippen in Feldern
    const pfeil = e.key === 'ArrowLeft' || e.key === 'ArrowRight';
    if (e.metaKey || e.altKey || (e.ctrlKey && !pfeil)) return;   // Tastenkürzel des Browsers sind kein Lenken
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') links.druck(welche(e));
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') rechts.druck(welche(e));
  });
  window.addEventListener('keyup', (e) => { links.los(welche(e)); rechts.los(welche(e)); }, true);
  onKeys(keys);
  return {
    /** neue Fahrt oder Startseite: liegende Finger loslassen; wer im Countdown aufgelegt hat, wartet weiter auf „Los“ */
    reset() { for (const [id, f] of finger) if (!f.wartet || performance.now() - f.wartet > 4000) finger.delete(id); },
    clearKeys,
  };
}
