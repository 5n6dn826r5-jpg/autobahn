// Steuerung: Finger irgendwo auflegen und nach links/rechts ziehen – das Auto folgt der Bewegung.
// Am PC zum Testen: Pfeiltasten oder A/D gedrückt halten.

export function createInput(target, { onDrag, onKeys, onDown, accept = () => true }) {
  let active = false;
  let lastX = 0;
  let pid = null;
  const release = () => { active = false; pid = null; };

  target.addEventListener('pointerdown', (e) => {
    if (onDown) onDown(e);
    // Ein neuer erster Finger heißt: kein anderer Finger liegt mehr auf. Ein „hängender“ alter Finger (Loslassen kam nie an,
    // z. B. weil auf dem iPhone ein Dialog darüber aufging) darf die Steuerung nicht blockieren.
    if (active && e.isPrimary && e.pointerId !== pid) release();
    if (active || !accept(e)) return; // nur ein Finger steuert; Menü-Knöpfe nicht

    active = true;
    pid = e.pointerId;
    lastX = e.clientX;
    try { target.setPointerCapture(e.pointerId); } catch { /* egal */ }
  });

  target.addEventListener('pointermove', (e) => {
    if (!active || e.pointerId !== pid) return;
    const dx = e.clientX - lastX;
    lastX = e.clientX;
    if (dx !== 0) onDrag(dx, target.clientWidth);
  });

  const end = (e) => {
    if (e.pointerId !== pid) return;
    release();
  };
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);
  target.addEventListener('lostpointercapture', end);
  // Loslassen außerhalb der Bühne (Dialog, Rivalen-Ergebnis über dem Spiel) zählt auch
  window.addEventListener('pointerup', end, true);
  window.addEventListener('pointercancel', end, true);
  window.addEventListener('blur', release);
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });

  const keys = { left: false, right: false };
  const set = (e, v) => {
    if (v && e.target && e.target.closest && e.target.closest('input, textarea, select')) return;   // Tippen in Feldern
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = v;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = v;
  };
  window.addEventListener('keydown', (e) => set(e, true));
  window.addEventListener('keyup', (e) => set(e, false));
  onKeys(keys);
  return { reset: release };
}
