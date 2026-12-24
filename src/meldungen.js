// Meldungen im Hauptmenü: eine Warteschlange, feste Reihenfolge, nie zwei Fenster übereinander.
// Jede Art steht höchstens einmal an. Gezeigt wird erst, wenn das Hauptmenü frei ist (keine Fahrt, keine Seite, kein Fenster).
export const ORDNUNG = ['konto', 'wiederherstellung', 'tutorial', 'freischaltung', 'rivale', 'tagesbonus'];
const PAUSE = 380;        // ms zwischen zwei Meldungen (Ausblenden der vorigen)

/** frei(art) → true, wenn jetzt etwas gezeigt werden darf */
export function createMeldungen({ frei }) {
  const warte = new Map();         // Art → zeigen()
  const quellen = new Map();       // Art → { bereit(), zeigen() } (z. B. Freischaltungen aus dem Spielstand)
  let timer = 0;
  const steht = (a) => warte.has(a) || !!(quellen.get(a) && quellen.get(a).bereit());
  function plane(ms = PAUSE) { if (!timer) timer = setTimeout(runde, ms); }
  function runde() {
    timer = 0;
    // streng der Reihe nach: Unwichtigeres wartet, bis das Wichtigere gezeigt ist
    for (const a of ORDNUNG.filter(steht)) {
      if (!frei(a)) { plane(); return; }
      const f = warte.get(a) || quellen.get(a).zeigen;
      warte.delete(a);
      let ok = false;
      try { ok = f(); } catch (e) { console.warn('Meldung', a, e); }
      if (ok !== false) { plane(); return; }         // false: gibt es nicht (mehr), die nächste Art ist dran
    }
  }
  return {
    /** einreihen; zeigen() darf false liefern (gibt es nicht mehr) */
    melde(art, zeigen) { if (ORDNUNG.includes(art)) { warte.set(art, zeigen); plane(); } },
    quelle(art, q) { quellen.set(art, q); },
    anstossen: () => plane(),
    streiche: (art) => warte.delete(art),
    get offen() { return ORDNUNG.filter(steht); },
  };
}
