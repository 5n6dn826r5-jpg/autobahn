// Alle Spielwerte an einer Stelle, damit sie nach Testrunden leicht angepasst werden können.
// Einheiten: Meter, Sekunden, km/h (wo angegeben).
import { t } from './i18n.js?v=20261231012229';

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

// Tempo in Klassisch und Probefahrt: jedes Auto zieht vom Start an mit seiner eigenen Beschleunigung (t100) bis zu seiner
// Höchstgeschwindigkeit durch, das Tempo bestimmst du mit der Bremse. Alle anderen Modi folgen weiter der Tempo-Kurve.
// Bremsen (Finger nach unten ziehen, S oder Pfeil runter) geht in jedem Modus außer dem Tutorial. Im 1v1 zählt gebremste Zeit
// nur anteilig (state.wertT): Wer langsamer fährt, überlebt nicht einfach länger.
export const BREMSE = {
  kraft: 12,                // m/s² bei voller Bremse …
  luft: 10,                 // … und dazu der Luftwiderstand: so viel mehr bei 400 km/h
  bodenKmh: 120,            // langsamer wird es nie (Verkehr fährt 76–94 km/h, sonst fährt er dir hinten auf)
  erholMin: 0.25,           // danach: so viel Schub bleibt mindestens bis zum alten Tempo (sonst 0,08: zäher Rest vor der Vmax)
  fertig: 0.99,             // ab diesem Teil des alten Tempos gilt die Bremsung als vorbei
  langsam: 0.75,            // unter diesem Teil der Tempo-Kurve wächst die Combo nicht weiter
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

// Windschattenschub (Punkt 9): eigener Zustand neben der LKW-Windschattenwertung (150 Punkte, traffic.js)
export const DRAFT = {
  gapMin: 12, gapMax: 36,        // Abstand Stoßstange zu Stoßstange (m)
  maxClosingKmh: 20,             // höchstens so schnell auf den Vordermann zu
  chargeMs: 1200,                // so lange stabil dahinter -> aufgeladen
  releaseMs: 650,                // Schub weich einblenden
  exitMs: 650,                   // so lange darf die Zielspur nach dem Ausscheren noch frei werden
  followMs: 1200,                // wechselt der Vordermann die Spur: so lange bleibt die Ladung, wenn du ihm folgst
  durationMs: 1500,              // Schubdauer
  plusKmh: 12,                   // zusätzliches Tempo (begrenzt durch die Höchstgeschwindigkeit)
  cooldownMs: 5000,              // danach Pause; pro Überholvorgang nur einmal
};

// Schnellfahrer: Vordermann für den Windschatten (schnellfahrer.js)
export const SCHNELLFAHRER = {
  first: [1500, 2600], every: [3000, 4600],   // m: erster in der Fahrt, dann wieder alle ... (ergibt rund einen je 5 freie km)
  minKmh: 150, maxRel: 130,                   // erst ab diesem Tempo; m/s Unterschied zum Verkehr, bis zu dem er es schafft
  accel: 11,                                  // m/s²
  slowerKmh: 9, awayKmh: 35, awayAccel: 5,    // km/h langsamer als du, solange er vor dir ist; danach so viel schneller
  gap: 27, gapMin: 12, stay: 8,               // lässt dich so nah heran (m), unter gapMin oder nach 8 s zieht er davon
  behindKmh: 25,                              // km/h langsamer als du, wenn du an ihm vorbei bist
  keep: 9,                                    // zieht erst ab so viel Abstand (m) in deine Spur
  changeT: 0.5, quickT: 0.4,                  // s je Spurwechsel, zur Not schneller
};

export const NITRO = {
  time: 3.5,                // Sekunden pro Kanister
  plusKmh: 70,              // so viel schneller als das normale Tempo ...
  overVmax: 0.12,           // ... höchstens 12 % über der Vmax des Autos
  accelMult: 2.6,           // Beschleunigung während Nitro
  scoreMult: 2,             // Punkte ×2 während Nitro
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

// Schwierigkeitskurve Klassisch (Regel 2, 22.12.2026): hängt nur von der gefahrenen Strecke ab, nie von Käufen,
// Guthaben oder Werbung. w steigt von 0 (Einstieg) auf 1 (Obergrenze); dazwischen kurze Erholungsphasen.
// Paare [a, b]: Wert bei w = 0 (wie Regel 1) und bei w = 1. Messwerte: docs/remaster/BALANCE.md
export const KURVE = {
  from: 600, full: 4000, exp: 0.6,         // Einstieg bis 600 m ohne Verschärfung, Obergrenze ab 4 km
  waveFrom: 1500, waveLen: 1600, calmLen: 240,   // ab 1,5 km alle 1,6 km eine Erholung von 240 m (rund 3–4 s)
  calmLaneTime: 0.75,                       // Erholung: mehr Zeit je Spurwechsel, keine Spurwechsler, keine Pärchen
  laneTime: [0.38, 0.24], laneExtra: [6.3, 7.2],   // wandert die freie Spur: mindestens so viele s Fahrweg (gegenüber dem Verkehr) plus m Platz
  gapEnd: 7.6, twoEnd: 0.85,                 // engste Reihen, meiste Pärchen (wirkt vor allem bei langsamen Autos)
  speedVar: 9, speedStep: 4,                // Tempo der Reihen: höchstens ± 9 km/h um 85, von Reihe zu Reihe höchstens ± 4
  change: [65, 28], changeRetry: [35, 9],  // m zwischen zwei spontanen Spurwechseln, m bis zum nächsten Versuch
  toYou: 0.9, toYouTry: 6,                  // Anteil der Spurwechsel, die in deine Spur zielen; so oft nur sie versuchen
  weg: { react: [0.4, 0.35], quer: [5, 6], luft: 0.4 },  // Wegprüfung vor jedem Spurwechsel: s Reaktionszeit, m/s zur Seite (Einstieg, Obergrenze), m Luft neben jedem Auto
  sab: [1100, 420], sabRetry: 12, sabWindow: [1.5, 3.1],   // Drängler: Abstand (m), neuer Versuch (m), Zeitfenster vor dir (s)
  convoy: { from: 2500, chance: 0.07, rows: [3, 6], pause: 14 },   // LKW-Konvoi: eine Spur ist über mehrere Reihen dicht
  elephant: [0.16, 0.22],
  allow: { changer: 600, truck: 1000, sabotage: 1200, elephant: 4000 },   // ab dieser Strecke (m)
};
/** Stand der Kurve nach m Metern: { w, base, calm } */
export const kurve = (m) => {
  const base = Math.min(1, Math.max(0, (m - KURVE.from) / (KURVE.full - KURVE.from))) ** KURVE.exp;
  const calm = m > KURVE.waveFrom && (m - KURVE.waveFrom) % KURVE.waveLen > KURVE.waveLen - KURVE.calmLen;
  return { w: calm ? 0 : base, base, calm };
};
const FLACH = { w: 0, base: 0, calm: false };
/** ohne Kurve (Hauptmenü, Tutorial, Rivalen-Rennen): Verkehr wie bisher */
export const ohneKurve = () => FLACH;

// Spurlage: kein Auto fährt exakt mittig. Versatz als Anteil des freien Platzes in der Spur ((Spurbreite − Fahrzeugbreite) / 2:
// Kleinwagen 1,02 m, SUV 0,92 m, LKW 0,58 m). Gemessen: auf der Leitlinie sind es je Seite nur 25–40 cm bis zur Trefferfläche,
// deshalb reichen die 5–20 cm der meisten Autos allein nicht – einzelne müssen spürbar näher an der Linie fahren.
export const SPURLAGE = {
  typen: [   // Anteil, Grundversatz (von–bis), Lenkkorrektur in m (von–bis), Dauer einer Korrektur (s), Pause dazwischen (s)
    { key: 'genau',   p: 0.25, base: [0, 0.10],    amp: [0.02, 0.04], move: [3.5, 6],   pause: [2.5, 6] },
    { key: 'normal',  p: 0.55, base: [0.10, 0.42], amp: [0.04, 0.09], move: [2.5, 5.5], pause: [0.8, 3.5] },
    { key: 'ungenau', p: 0.20, base: [0.40, 0.60], amp: [0.08, 0.12], move: [2, 4.5],   pause: [0.2, 1.6] },
  ],
  rand: 0.24,               // m Luft zwischen Karosserie und Leitlinie bleiben immer
  stufe: [0.9, 1.12],       // Grundversatz: Rundenbeginn → spät in der Runde
  ruhe: [0.7, 1.5],         // s bis zur Begegnung: darüber lenkt das Auto frei, darunter wird es ruhig, zuletzt hält es seine Lage
};

// Geisterfahrer: der ganze Verkehr auf deiner Fahrbahn kommt dir entgegen.
// Schwierigkeit nach Fahrzeit (s), dazwischen fließend: Abstand zwischen zwei Begegnungen (s),
// Anteil Zweiergruppen, Tempo-Streuung (km/h), LKW-Anteil, Anteil besonderer Muster (versetzt, Slalom, Kolonne)
export const GHOST = {
  curve: [
    // Regel 2 (22.12.2026): Einstieg unverändert, danach schneller dichter und mehr zusammenhängende Folgen
    // (Regel 1: Stufen bei 7/18/32/56/105 s, Abstände 0,78/0,59/0,46/0,38/0,34 s)
    [0,   1.08, 0.22, 8,  0.03, 0.12],
    [6,   0.70, 0.44, 18, 0.06, 0.28],
    [14,  0.50, 0.58, 28, 0.08, 0.42],
    [26,  0.385, 0.66, 36, 0.1,  0.5],
    [46,  0.32, 0.72, 42, 0.12, 0.55],
    [85,  0.30, 0.75, 44, 0.12, 0.58],   // Obergrenze
  ],
  relRef: 78, relClamp: [0.92, 1.1],  // Abstände wachsen mit dem Begegnungstempo (m/s): schnelle Autos bekommen etwas mehr Zeit
  gateStep: [0.85, 0.62],             // Torfolge: s zwischen zwei Toren (Einstieg … Obergrenze), freie Spur rückt je Tor höchstens eine weiter
  calmFrom: 50,             // ab hier ab und zu kurz durchatmen ... (vorher 40)
  calmEvery: [24, 34],      // ... alle 24–34 s ...
  calmLen: 3.5,             // ... für 3,5 s
  calmFactor: 1.8,          // dann so viel mehr Abstand (vorher 2,2)
  laneKmh: [92, 108, 124],  // Grundtempo je Spur (links fährt der Gegenverkehr rechts, also langsamer)
  truckKmh: 84,
  spawnMin: 330,            // Autos tauchen im Dunst auf (Nebel ab 110 m, dicht bei 400 m)
  spawnMax: 392,
  // Fairness: neue Autos nur, wenn du mit vorsichtig angenommener Reaktion noch einen Weg hast
  latSpeed: 5.5,            // m/s quer (dein Auto schafft 14; die Tests prüfen mit 6 m/s und 0,35 s nach)
  react: 0.4,               // s, bevor du überhaupt lenkst
  extraKmh: 20,             // Reserve auf dein Tempo (Beschleunigen)
  nitroKmh: 35,             // zusätzliche Reserve für Nitro – immer gleich, damit der Verkehr nie von gekauften Kanistern abhängt
  marginX: 0.25,            // m Sicherheitsabstand seitlich ...
  marginZ: 0.8,             // ... und längs
  scoreFactor: 1,           // Punkte je Aktion: gemessen bringt der Modus je Minute ~2/3 der klassischen Punkte
                            // (keine Polizei, kein Rechts überholt/Windschatten, Kolonne nur knapp) – daher gleiche Werte
};

// Verfolgung: der Druck steigt mit der Dauer (Auslöser, Puffer, Punkte und die 30 s bleiben gleich)
export const POLIZEI = {
  rampFrom: 6, rampTo: 24,      // s: in dieser Zeit steigt der Druck von 0 auf 1
  push: [0.85, 1.2],            // m/s schneller als du, wenn er dicht hinter dir ist
  mid: [5, 5.8],                // ... mittlerer Abstand
  react: [0.2, 0.16],           // s Reaktionszeit auf Hindernisse
  secondFrom: 12000,            // m: ab hier von Anfang an zwei Wagen
  joinAfter: 20, joinFrom: 4000,   // sonst kommt nach 20 s ein zweiter dazu, wenn du schon 4 km gefahren bist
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

// Ereignisse auf dem Standstreifen: mobiler Blitzer, Pannenautos und Polizeikontrollen. Alles hier zentral einstellbar.
export const SHOULDER_EVENTS = {
  firstAfter: [400, 800],    // erstes Ereignis nach so vielen Metern Runde (zufällig dazwischen; vorher 700–1.300)
  minGap: 300,              // gemeinsame Mindestpause zwischen zwei Ereignissen (m) ...
  extraGap: 300,            // ... plus zufällig bis zu so viel mehr (im Schnitt alle 450 m; vorher 900 m)
  planAhead: 1000,          // so weit voraus wird ein Ereignis eingeplant (Ausfahrten und Baustellen sind dann bekannt)
  buildAhead: 470,          // ab hier wird es gebaut und ist im Dunst zu sehen (bei 360 km/h > 4 s Reaktionszeit)
  minAhead: 520,            // nie näher als so viel vor dem Spieler einplanen
  exitClear: [330, 140],    // Abstand vor/nach einer Ausfahrt (dort ist der Standstreifen Ausfahrtsspur)
  zoneClear: [460, 120],    // Abstand vor/nach einer Baustelle (Warnschild 400 m vorher)
  share: { blitzer: 0.38, panne: 0.40, kontrolle: 0.22 },
  // Blitzer: Punkte nach gemessenem Tempo (höchste erreichte Stufe zählt, darunter nichts)
  radar: [[240, 800], [200, 500], [160, 250], [120, 100]],
  radarLine: 18,            // m: Messlinie quer über alle Spuren, so weit vor dem Gerät (dort wird gemessen und geblitzt)
  flashTime: 0.22,          // s, so lange leuchtet der Blitz
  flashRadius: 7,           // m, so weit erhellt er die Umgebung
  // Pannenautos: Schadensvarianten (Anteile) und Warndreieck
  variants: { reifen: 0.33, motor: 0.32, unfall: 0.30, brand: 0.05 },
  triangle: 25,             // m vor dem Pannenauto ...
  triangleSec: 0.5,         // ... bei hohem Tempo mehr: mindestens so viele Sekunden Fahrt dazwischen ...
  triangleMax: 60,          // ... höchstens so viele Meter
  // Polizeikontrolle: Streifenwagen steht mit Blaulicht hinter einem angehaltenen Auto
  controlGap: 2.4,          // m Luft zwischen Streifenwagen und angehaltenem Auto
};

// Event „Kontrollverlust“: Schleudern, Spieler stabilisiert durch schnelles Tippen. Alles hier zentral einstellbar.
export const KONTROLLVERLUST = {
  trafficUntouched: true,   // Verkehr wird für das Ereignis nicht angepasst (keine Toleranz, kein freier Raum)
  minKmh: 130,              // erst ab diesem Tempo
  firstAfter: [15, 30],     // erste Gelegenheit nach so vielen Sekunden Runde (zufällig dazwischen)
  gap: [30, 60],            // Abstand zwischen zwei Gelegenheiten (s)
  cooldown: 20,             // nach einem Kontrollverlust zusätzlich so lange Ruhe (s)
  chance: [0.85, 1],        // Wahrscheinlichkeit je Gelegenheit bei 130 km/h ... ab 290 km/h
  nitroBoost: 1.3,          // während Nitro etwas wahrscheinlicher
  retry: 6,                 // Gelegenheit blockiert (Baustelle, Zeitlupe …): so viele Sekunden später neu prüfen
  zoneClear: 700,           // so viele Meter voraus keine Baustelle
  shoulderClear: 1400,      // Blitzer, Pannenautos und Kontrollen bis so weit voraus werden beim Ausbrechen entfernt
  policeGap: 24,            // Polizei während des Ereignisses: hält etwa so viel Abstand (m), fängt dich nicht
  // freier Raum um dich (m): vorn wächst er mit dem Tempo
  clearAhead: 28, clearAheadPerMs: 0.35, clearBehind: 14,
  prepMax: 12,              // so lange (Spielzeit) darf die Vorbereitung dauern, sonst verschieben
  ghostWindow: 7,           // Geisterfahrer: so viele Sekunden Fahrt voraus kein Gegenverkehr
  // Tippen (Echtzeit, unabhängig von Zeitlupe und Bildrate)
  fillStart: 40, drain: 28, tap: 12, maxTime: 4, warnBelow: 20,   // drain: % pro Sekunde, maxTime: Zeitlimit (s)
  // Zeitlupe und Schleudern
  slowmo: 0.4, slowIn: 0.35, slowOut: 0.3,   // Weltgeschwindigkeit; Übergänge in Sekunden
  yawMax: 0.6, yawMin: 0.16, swayHz: 1.15,   // Ausschlag um die Hochachse (rad) bei 0 % / kurz vor 100 %, Pendeltakt (Spielzeit)
  speedLoss: 2.5,           // m/s² Tempoverlust beim Schleudern (Spielzeit)
  // Belohnung
  points: 1000, credits: 250, reactBonus: [[1.5, 500], [2.5, 250]],
  // Verkehr
  grace: 1.1,                                // s Schutz nach dem Abfangen: Zeit für einen Spurwechsel
  freeAfter: 0.3, rebuild: 1,                // freier Fahrraum danach, dann Verkehr schrittweise zurück (s)
  aheadAccel: 5, pullAway: 4,                // weit vorausfahrende Autos: Beschleunigung (m/s²) und Vorsprung (m/s)
  brakeDecel: 5, brakeTo: 0.55,              // nachfolgende Autos: Bremsen (m/s²) bis auf diesen Anteil ihres Tempos
  reactDelay: [0.15, 0.9], reactPerM: 0.006, // Reaktionszeit je Auto, plus je Meter Abstand (Welle nach hinten)
  hazardHz: 1.5,                             // Warnblinker-Takt (Zyklen pro Sekunde)
};

export const kmh = (v) => v / 3.6;

// ---------------------------------------------------------------- Zufällige Events
// unlockKm: ab so vielen Gesamt-Kilometern (Profil) kann das Event kommen. Hier einfach ändern.
export const EVENTS = {
  firstAfter: 60,            // Sekunden: in der ersten Minute eines Laufs kein Event
  gap: [35, 70],             // Sekunden Pause nach einem Event
  tunnelGap: [80, 150],      // Tunnel darf zusätzlich laufen, eigener Abstand
  list: {
    stau:      { get name() { return t('event.name.jam'); },       unlockKm: 0 },
    baustelle: { get name() { return t('event.name.roadworks'); }, unlockKm: 0 },
    ladung:    { get name() { return t('event.name.cargo'); },     unlockKm: 25 },
    tunnel:    { get name() { return t('event.name.tunnel'); },    unlockKm: 25 },
    rtw:       { get name() { return t('event.name.ambulance'); }, unlockKm: 75 },
    schwer:    { get name() { return t('event.name.heavy'); },     unlockKm: 150 },
    unwetter:  { get name() { return t('event.name.storm'); },     unlockKm: 300 },
    konvoi:    { get name() { return t('event.name.convoy'); },    unlockKm: 500 },
    schlaf:    { get name() { return t('event.name.sleep'); },     unlockKm: 800 },
  },
};

// Werbung: nur belohnte Videos, die man selbst antippt. Aktiv nur mit AdMob-Plugin (Android-Test-App, iPhone-App),
// vorerst ausschließlich Google-Testanzeigen. Alles hier zentral einstellbar.
export const ADS = {
  test: true,                                              // Testanzeigen (keine echte Werbung, kein Geld)
  rewardedId: 'ca-app-pub-3940256099942544/5224354917',    // Google-Testanzeige „belohntes Video“ (Android)
  rewardedIdIos: 'ca-app-pub-3940256099942544/1712485313', // dasselbe fürs iPhone
  freeCoins: 1000, freeNitro: 1, freePerDay: 3,
  xpPerDay: 3,                                             // „Doppelte XP für die nächste Fahrt“ per Video
  wheelPerDay: 1,                                          // Glücksrad per Video
  trialPerDay: 3,                                          // Probefahrt mit einem gesperrten Auto per Video
  // Glücksrad: Felder mit Gewicht (w). t: coins | nitro | xpboost (XP-Boost für 3 Fahrten ins Inventar)
  wheel: [
    { t: 'coins', n: 500, w: 26 }, { t: 'nitro', n: 1, w: 16 }, { t: 'coins', n: 1000, w: 20 }, { t: 'xpboost', n: 1, w: 9 },
    { t: 'coins', n: 2500, w: 12 }, { t: 'nitro', n: 2, w: 9 }, { t: 'coins', n: 1500, w: 14 }, { t: 'coins', n: 5000, w: 4 },
  ],           // Gratis-Belohnung im Shop: je Video, höchstens so oft am Tag
  continueSec: 6,                                          // so lange steht „Weiterfahren?“ nach einem Crash
  continueShield: 3,                                       // s Schutz nach dem Weiterfahren
  continueMinMeters: 0,                                  // erst ab dieser Strecke anbieten
};

// Streckenboni (V2): vier Funde auf der Fahrbahn. Werte = Startwerte, Herzgrenze (1 je Fahrt) ist fest.
export const STRECKENBONI = {
  atlas: 'assets/streckenboni.png', columns: 3, rows: 2,           // 5 Herz, 1 Superboost, 2 XP, 4 Diamant
  firstAtM: 350, gapM: [500, 750],                                // erste Gelegenheit, danach alle 500–750 m
  sizeM: 2.1, hoverM: 1.6,                                        // Größe in der Welt (vorher 1,05), Schwebehöhe
  hitSizeM: 1.05,                                                 // Trefferzone wie vorher (nur die Anzeige ist größer)
  pickupTol: 0.35,                                                // Toleranz zur Fahrzeugbreite (m)
  sightS: 2.0, planMinM: 90,                                      // mindestens 2 s freie Sicht (inkl. Nitro)
  items: {
    herz: { tile: 5, weight: 10, minAtM: 1500, shieldS: 2.5, color: '#ff4356', get label() { return t('run.bonus.heart'); } },
    superboost: { tile: 1, weight: 50, durationS: 4, factor: 1.5, color: '#509fff', get label() { return t('run.bonus.superboost'); } },
    xp: { tile: 2, weight: 30, durationS: 15, multiplier: 2, color: '#bc8aff', get label() { return t('run.bonus.doubleXp'); } },
    diamant: { tile: 4, weight: 10, perUtcDay: 3, color: '#53e1ff', get label() { return t('run.bonus.diamond'); } },
  },
  diamonds: true,                                                 // Schalter: Streckendiamanten (Server: supabase-streckenboni.sql)
};
