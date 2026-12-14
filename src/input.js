// Steuerung: nur Wischen nach links/rechts. Der Wisch zählt schon während der Finger
// sich bewegt (nicht erst beim Loslassen), damit es sich direkt anfühlt.
// Pro Berührung gibt es einen Spurwechsel; nur wer im selben Wisch deutlich die Richtung
// umkehrt, bekommt einen zweiten Wechsel in die Gegenrichtung.
import { STEER } from './config.js';

export function createInput(target, onSteer) {
  let active = false;
  let startX = 0, startY = 0;
  let dir = 0;          // Richtung des letzten Wechsels in dieser Berührung
  let extreme = 0;      // weitester Punkt in dieser Richtung

  target.addEventListener('pointerdown', (e) => {
    active = true;
    dir = 0;
    startX = e.clientX; startY = e.clientY;
  });

  target.addEventListener('pointermove', (e) => {
    if (!active) return;
    const x = e.clientX;
    if (dir === 0) {
      const dx = x - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) >= STEER.swipeMinPx && Math.abs(dx) > Math.abs(dy) * 1.1) {
        dir = dx < 0 ? -1 : 1;
        extreme = x;
        onSteer(dir);
      }
      return;
    }
    if ((x - extreme) * dir > 0) extreme = x;                 // weiter in dieselbe Richtung
    if ((extreme - x) * dir > STEER.swipeMinPx * 2) {         // deutlich zurück
      dir = -dir;
      extreme = x;
      onSteer(dir);
    }
  });

  const end = () => { active = false; };
  target.addEventListener('pointerup', end);
  target.addEventListener('pointercancel', end);

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') onSteer(-1);
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') onSteer(1);
  });
}
