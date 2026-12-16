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
  startKmh: 150,            // Tempo zu Beginn einer Runde (mindestens)
  startShare: 0.6,          // schnelle Autos starten mit 60 % ihrer Vmax
  paceTopKmh: 360,          // Tempo-Kurve: so schnell nach paceDistance (jedes Auto höchstens bis zu seiner Vmax)
  paceDistance: 12000,      // Meter bis paceTopKmh
  paceCurve: 1.0,           // gleichmäßig ansteigend
  rampDistance: 10000,      // bis hierhin wird der Verkehr dichter
  accelFactor: 2.6,         // Faktor auf die echte Beschleunigung (aus 0–100 km/h), damit es im Spiel zackig wirkt
  decel: 4,                 // m/s² zurück aufs Tempo (nach Nitro)
};

// Tempo-Kurve: Zieltempo (km/h) nach gefahrener Strecke für ein Auto { vmax }.
// Schnelle Autos starten schneller (60 % ihrer Vmax, mindestens startKmh), alle steigen gleich steil an
// und bleiben an ihrer Vmax hängen.
export const startKmhOf = (car) => Math.max(SPEED.startKmh, SPEED.startShare * (car ? car.vmax : 0));
export const paceKmh = (m, car) => {
  const s = startKmhOf(car);
  const v = s + (SPEED.paceTopKmh - s) * Math.min(1, Math.max(0, m) / SPEED.paceDistance) ** SPEED.paceCurve;
  return car ? Math.min(car.vmax, v) : v;
};

export const NITRO = {
  time: 3.5,                // Sekunden pro Kanister
  plusKmh: 70,              // so viel schneller als das normale Tempo ...
  overVmax: 0.12,           // ... höchstens 12 % über der Vmax des Autos
  accelMult: 2.6,           // Beschleunigung während Nitro
  scoreMult: 2,             // Punkte ×2 während Nitro
  price: 100,               // Münzen pro Kanister
  pack: 5, packPrice: 400,  // 5er-Pack: einer gratis
  gift: 3,                  // Kanister zum Ausprobieren für jeden Spielstand
};

export const STEER = {
  metersPerScreen: 13.5,    // Finger einmal über die ganze Breite = so viele Meter seitlich (Leitplanke bis Leitplanke ≈ 1 Bildschirmbreite)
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

// Geisterfahrer: der ganze Verkehr auf deiner Fahrbahn kommt dir entgegen.
// Schwierigkeit nach Fahrzeit (s), dazwischen fließend: Abstand zwischen zwei Begegnungen (s),
// Anteil Zweiergruppen, Tempo-Streuung (km/h), LKW-Anteil, Anteil besonderer Muster (versetzt, Slalom, Kolonne)
export const GHOST = {
  curve: [
    [0,   1.35, 0.14, 8,  0.03, 0.12],
    [10,  0.98, 0.3,  18, 0.06, 0.25],
    [25,  0.74, 0.42, 28, 0.08, 0.35],
    [45,  0.58, 0.52, 36, 0.1,  0.4],
    [80,  0.48, 0.58, 42, 0.12, 0.44],
    [150, 0.42, 0.62, 44, 0.12, 0.46],   // Obergrenze
  ],
  calmFrom: 40,             // ab hier ab und zu kurz durchatmen ...
  calmEvery: [24, 34],      // ... alle 24–34 s ...
  calmLen: 3.5,             // ... für 3,5 s
  calmFactor: 2.2,          // dann so viel mehr Abstand
  laneKmh: [92, 108, 124],  // Grundtempo je Spur (links fährt der Gegenverkehr rechts, also langsamer)
  truckKmh: 84,
  spawnMin: 330,            // Autos tauchen im Dunst auf (Nebel ab 110 m, dicht bei 400 m)
  spawnMax: 392,
  // Fairness: neue Autos nur, wenn du mit vorsichtig angenommener Reaktion noch einen Weg hast
  latSpeed: 5.5,            // m/s quer (dein Auto schafft 14; die Tests prüfen mit 6 m/s und 0,35 s nach)
  react: 0.4,               // s, bevor du überhaupt lenkst
  extraKmh: 20,             // Reserve auf dein Tempo (Beschleunigen)
  nitroKmh: 35,             // zusätzliche Reserve, wenn Nitro bereitliegt
  marginX: 0.25,            // m Sicherheitsabstand seitlich ...
  marginZ: 0.8,             // ... und längs
  scoreFactor: 1,           // Punkte je Aktion: gemessen bringt der Modus je Minute ~2/3 der klassischen Punkte
                            // (keine Polizei, kein Rechts überholt/Windschatten, Kolonne nur knapp) – daher gleiche Werte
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
