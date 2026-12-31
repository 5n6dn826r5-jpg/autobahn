// Glücksrad: Felder, Ziel und Bewegung als reine Rechnung (ohne Seite, ohne Zufall). Anzeige: gluecksrad.js.
// Winkel in Grad. Scheibenwinkel 0 = oben, im Uhrzeigersinn. Die Scheibe dreht im Uhrzeigersinn, der Zeiger steht oben fest:
// Unter dem Zeiger liegt bei der Drehstellung rot immer der Scheibenwinkel −rot.

/** Dauer der Abschnitte in s, tempo = gewünschte Höchstdrehzahl in °/s, aus = Verlauf beim Ausrollen (Tempo = (1 − u)^aus) */
export const LAUF = { anlauf: 0.5, halten: 0.95, rollen: 2.6, aus: 1.5, tempo: 900 };

export const norm = (w) => ((w % 360) + 360) % 360;

/** Felder so breit wie ihre echte Gewinnchance (Gewicht w aus ADS.wheel) */
export function teile(W) {
  const summe = W.reduce((a, z) => a + z.w, 0);
  let a = 0;
  return W.map((z, i) => {
    const chance = z.w / summe, breite = chance * 360, von = a;
    a += breite;
    return { i, z, von, bis: a, breite, mitte: von + breite / 2, chance };
  });
}

/** Feld unter dem Zeiger bei Drehstellung rot */
export function feldBei(felder, rot) {
  const p = norm(-rot);
  return felder.find((f) => p >= f.von && p < f.bis) || felder[felder.length - 1];
}

/** Ruhestellung in Feld i; lage 0…1 bleibt in der mittleren Hälfte, also immer klar neben den Grenzen */
export const ruhe = (felder, i, lage = 0.5) => norm(-(felder[i].von + felder[i].breite * (0.25 + 0.5 * lage)));

/** Fahrplan von der jetzigen Stellung zur Ruhestellung. winkel(t) und tempo(t) hängen nur von der Zeit ab, nie von der Bildrate */
export function plane(von, ziel, L = LAUF) {
  const { anlauf: A, halten: H, rollen: R, aus: k } = L;
  const maß = A / 2 + H + R / (k + 1), rest = norm(ziel - von);
  const weg = rest + 360 * Math.max(2, Math.round((L.tempo * maß - rest) / 360)), v = weg / maß, dauer = A + H + R;
  const rollweg = (v * R) / (k + 1);
  return {
    von, nach: von + weg, v, dauer, rollbeginn: A + H,
    winkel(t) {
      if (t <= 0) return von;
      if (t >= dauer) return von + weg;
      if (t < A) { const s = t / A; return von + v * A * (s ** 3 - s ** 4 / 2); }
      if (t < A + H) return von + v * (A / 2 + t - A);
      return von + weg - rollweg * (1 - (t - A - H) / R) ** (k + 1);
    },
    tempo(t) {
      if (t <= 0 || t >= dauer) return 0;
      if (t < A) { const s = t / A; return v * s * s * (3 - 2 * s); }
      if (t < A + H) return v;
      return v * (1 - (t - A - H) / R) ** k;
    },
  };
}

/** wie viele Feldgrenzen zwischen zwei Drehstellungen (a < b) unter dem Zeiger durchgelaufen sind */
export function wechsel(felder, a, b) {
  let n = 0;
  for (const f of felder) n += Math.floor((b + f.von) / 360) - Math.floor((a + f.von) / 360);
  return n;
}

/** Abstand der nächsten Feldgrenze vom Zeiger in Grad: negativ = kommt noch, positiv = gerade vorbei */
export function grenzabstand(felder, rot) {
  let best = 360;
  for (const f of felder) { const d = norm(f.von + rot + 180) - 180; if (Math.abs(d) < Math.abs(best)) best = d; }
  return best;
}
