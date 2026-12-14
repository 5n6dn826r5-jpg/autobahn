// Alle Spielwerte an einer Stelle, damit sie nach Testrunden leicht angepasst werden können.
// Einheiten: Meter, Sekunden, km/h (wo angegeben).

export const ROAD = {
  laneWidth: 3.75,          // deutsche Autobahn: 3,75 m pro Spur
  lanes: 3,                 // immer 3 Spuren
  shoulderRight: 3.0,       // Standstreifen rechts
  shoulderLeft: 0.75,       // Randstreifen links bis zur Mittelleitplanke
  dashLength: 6,            // Leitlinie: 6 m Strich ...
  dashGap: 12,              // ... 12 m Lücke
  viewDistance: 420,        // so weit nach vorn wird die Welt aufgebaut
};

export const SPEED = {
  idleKmh: 80,              // Leerlauf vor dem ersten Wisch
  startKmh: 120,            // Tempo zu Beginn einer Runde
  maxKmh: 250,              // Tempo nach rampDistance
  rampDistance: 10000,      // nach etwa 10 km ist maxKmh erreicht
  accel: 6,                 // m/s² beim Hochbeschleunigen
};

export const STEER = {
  metersPerScreen: 9,       // Finger einmal über die ganze Breite = so viele Meter seitlich
  stiffness: 85,            // wie direkt das Auto dem Finger folgt (höher = direkter)
  damping: 1.0,             // 1 = ohne Nachschwingen
  maxLatSpeed: 14,          // höchste Quergeschwindigkeit (m/s)
  maxLatAccel: 55,          // höchste Querbeschleunigung (m/s²)
  keySpeed: 9,              // Tastatur: seitlich m/s
  yawFactor: 0.85,          // wie stark das Auto beim Lenken schräg steht
  rollFactor: 0.0012,       // leichte Seitenneigung (aus der Querbeschleunigung)
};

export const TRAFFIC = {
  speedKmh: 85,             // Tempo des Verkehrs (Etappe 1: alle gleich schnell)
  spawnAhead: 300,          // Abstand, in dem neue Autos auftauchen (im Dunst)
  gapStart: 9.5,             // Abstand zwischen Auto-Reihen zu Beginn
  gapEnd: 7,               // Abstand bei vollem Tempo (dichter)
  gapRandom: 0.9,            // zufälliger Zuschlag auf den Abstand (Anteil)
  twoCarsStart: 0.3,       // Wahrscheinlichkeit für 2 Autos nebeneinander zu Beginn
  twoCarsEnd: 0.62,         // ... bei vollem Tempo
  emptyRow: 0.02,           // Wahrscheinlichkeit für eine leere Reihe
  safeLaneShift: 0.65,       // wie oft die garantiert freie Spur wandert
  jitter: 3.2,              // Versatz der Autos innerhalb einer Reihe (m)
  despawnBehind: 30,        // hinter der Kamera entfernen
};

export const CAMERA = {
  height: 5.2,              // Höhe über der Fahrbahn
  back: 8.6,                // Abstand hinter dem Auto
  lookAhead: 9,             // Blickpunkt vor dem Auto
  lookY: 0.2,               // Höhe des Blickpunkts
  followX: 0.92,            // wie stark die Kamera seitlich mitgeht
  followRate: 5.5,          // Glättung (höher = direkter)
  fovMin: 58,               // Sichtfeld langsam
  fovMax: 66,               // Sichtfeld bei Höchsttempo
  minHalfWidth: 3.0,        // so viel Breite (m) soll auf Höhe des Autos mindestens sichtbar sein
};

export const CRASH = {
  slowmo: 0.25,             // Zeitlupen-Faktor
  slowmoTime: 1.1,          // Sekunden Zeitlupe (echte Zeit)
  cardAfter: 1.7,           // Sekunden bis zur Ergebnis-Karte
  haarscharfSlowmo: 0.35,   // kurze Zeitlupe bei „Haarscharf“ ...
  haarscharfTime: 0.3,      // ... für so viele Sekunden
};

export const kmh = (v) => v / 3.6;
