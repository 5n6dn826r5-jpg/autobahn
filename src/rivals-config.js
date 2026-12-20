// HIGHWAY OVERDOSE – Rivalen: alle Zahlen und Texte an einer Stelle (zum Anpassen).
// Platz 10 (leicht) bis Platz 1 (Endgegner). Interne IDs bleiben fest (Spielstand).

/** Ruf: nur sammeln, nie ausgeben. Vergabe in normalen Fahrten (Klassik, Geisterfahrer). */
export const RUF = {
  perKm: 10,                 // je gefahrenem Kilometer
  perManeuver: 1,            // je Manöver (knapp, haarscharf, Lücke, Slalom …)
  perCombo: 5,               // je Combo-Stufe ab ×3 (×3, ×4, ×5)
  meister: 10,               // Combo-Meister (×5) zusätzlich
  maneuvers: ['knapp', 'haarscharf', 'luecke', 'doppel', 'slalom', 'rechts', 'windschatten', 'kolonne', 'elefant', 'draengler', 'lastsecond'],
};

/** Rennen */
export const RACE = {
  kmMin: 3, kmMax: 15,       // Strecke Platz 10 … Platz 1 (dazwischen gleichmäßig)
  draftKmh: 32,              // Windschatten hinter dem Rivalen: so viel schneller (gilt für beide Seiten)
  draftGap: [4, 26],         // m: Bereich hinter dem anderen Auto, in dem Windschatten wirkt
  bumpLoss: 0.94,            // Rempler: beide behalten so viel Tempo
  bumpCooldown: 0.6,         // s
  closeLoss: 1.0,            // s: „Nur 0,4 s!“ ab einem Rückstand unter dieser Zeit
  revanche: { coins: 0.2, xp: 150, rufShare: 0.25, pace: 0.02, err: 0.6 },   // Revanche: Anteil Münzen, XP, Ruf-Anteil; stärker: +2 % Tempo, 60 % der Fehler
  virtualEvery: [260, 420],  // m: außer Sicht trifft der Rivale im Schnitt so oft auf Verkehr (für Fehler-Würfe)
};

/**
 * Schwierigkeit (20.12.2026 stärker: Tempo +0,03, Reaktion ×0,85, Fehler und Crashs halbiert; Freischaltung Ruf und Aufgabe ×1,5):
 *  pace   – Faktor auf die Tempo-Kurve seines Autos (1 = gleiche Regeln wie du)
 *  react  – Reaktionszeit (s) auf Verkehr vor ihm
 *  err    – Fehlerquote je Hindernis (zu spät reagiert, muss hart bremsen)
 *  crash  – Anteil der Fehler, die in einem Crash enden
 *  accel  – Faktor auf seine Beschleunigung
 */
export const RIVALS = [
  {
    id: 'tim', place: 10, name: 'Tacho-Tim', car: 'mx5', loaner: 'golf',
    paint: { name: 'Tim Limette', fx: { hex: 0x8fdc2a, finish: 'metallic', pearl: 0xffffff, amt: 0.6 } },
    emblem: { c1: '#8fdc2a', c2: '#111317', glyph: 'T' },
    diff: { pace: 1.005, react: 0.637, err: 0.12, crash: 0.04, accel: 0.95 },
    ruf: 0, task: { kind: 'runs', goal: 2, label: 'Fahrten im Klassik-Modus beenden' },
    special: 'Einsteiger, macht oft Fehler – gut zum Reinkommen.',
    reward: { coins: 2000, xp: 300, ruf: 150 }, title: 'Tacho-Tamer',
    say: {
      discover: 'Du bist also der Neue? Wir sehen uns.',
      start: 'Hoffentlich hast du Zeit mitgebracht!', overtake: 'Hehe, vorbei!', close: 'Uff, das war knapp!', behind: 'Warte doch mal!', ahead: 'Siehst du meine Rücklichter?',
      win: 'Okay … du bist gut.', lose: 'Vielleicht beim nächsten Mal, Anfänger.',
    },
  },
  {
    id: 'familie', place: 9, name: 'Die Familienkutsche', car: 'multipla', loaner: 'mx5',
    paint: { name: 'Familien-Babyblau', fx: { hex: 0x8fc8ff, finish: 'perl', pearl: 0xffe14a, amt: 0.8 } },
    emblem: { c1: '#8fc8ff', c2: '#ffe14a', glyph: 'F' },
    diff: { pace: 1.03, react: 0.51, err: 0.075, crash: 0.025, accel: 1.0, shoulder: true },
    ruf: 750, task: { kind: 'shoulderM', goal: 4500, label: 'km auf dem Standstreifen fahren', km: true },
    special: 'Spaß-Rivale, überraschend schnell, nimmt gern den Standstreifen.',
    reward: { coins: 4000, xp: 430, ruf: 200 }, title: 'Familienschreck',
    say: {
      discover: 'Mama hat gesagt, ich darf heute schnell fahren!', start: 'Anschnallen, Kinder!', overtake: 'Platz da, Familie kommt!', close: 'Huch! Die Kinder schlafen!',
      behind: 'Wir haben Pause gemacht, okay?', ahead: 'Wer bremst, verliert!', win: 'Okay … du bist gut. Die Kinder sind beeindruckt.', lose: 'Von einem Familienwagen abgehängt. Autsch.',
    },
  },
  {
    id: 'ralle', place: 8, name: 'Retro-Ralle', car: 'm3e30', loaner: 'supra',
    paint: { name: 'Ralles Retro-Orange', fx: { hex: 0xff7a1a, finish: 'glanz', pearl: 0xffffff, amt: 0.6 } },
    emblem: { c1: '#ff7a1a', c2: '#f4f6f9', glyph: 'R' },
    diff: { pace: 1.05, react: 0.425, err: 0.06, crash: 0.025, accel: 1.0, slalom: true },
    ruf: 2250, task: { kind: 'slalom', goal: 15, label: '× Slalom' },
    special: 'Fährt ständig Slalom und blockiert dabei Spuren.',
    reward: { coins: 6500, xp: 560, ruf: 250 }, title: 'Ralle-Räumer',
    say: {
      discover: 'Früher war alles besser – auch die Autos.', start: 'Old School, Baby!', overtake: 'Retro schlägt Modern!', close: 'Hoppla, schön geschlängelt!',
      behind: 'Mein Vergaser braucht kurz …', ahead: 'Links, rechts, links – kannst du das?', win: 'Okay … du bist gut. Fast wie in den 80ern.', lose: 'Klassiker gewinnen eben.',
    },
  },
  {
    id: 'draengler', place: 7, name: 'Der Drängler', car: 'rs6', loaner: 'm3gtr',
    paint: { name: 'Drängler-Mattschwarz', fx: { hex: 0x141518, finish: 'satin', pearl: 0xff2438, amt: 0.6 } },
    emblem: { c1: '#141518', c2: '#ff2438', glyph: 'D' },
    diff: { pace: 1.05, react: 0.383, err: 0.05, crash: 0.02, accel: 1.0, tailgate: true },
    ruf: 4500, task: { kind: 'draengler', goal: 22, label: '× Drängler ausgewichen' },
    special: 'Klebt an deiner Stoßstange, drängelt und schiebt dich Richtung Verkehr.',
    reward: { coins: 9000, xp: 690, ruf: 300 }, title: 'Drängler-Schreck',
    say: {
      discover: 'Linke Spur ist meine Spur.', start: 'Mach Platz oder ich mach ihn mir!', overtake: 'Rechts ist frei, Schnecke!', close: 'Weg da!',
      behind: 'Ich sitz dir im Nacken …', ahead: 'Lichthupe gefällig?', win: 'Okay … du bist gut. Respekt.', lose: 'Hab doch gesagt: Platz da!',
    },
  },
  {
    id: 'nachtfalke', place: 6, name: 'Nachtfalke', car: 'r34', loaner: 'm3e46csl', night: true,
    paint: { name: 'Nachtfalke Violett', fx: { hex: 0x2a1550, finish: 'perl', pearl: 0x19e0ff, amt: 0.9 } },
    emblem: { c1: '#2a1550', c2: '#19e0ff', glyph: 'N' },
    diff: { pace: 1.075, react: 0.34, err: 0.035, crash: 0.015, accel: 1.0 },
    ruf: 7500, task: { kind: 'windschatten', goal: 45, label: '× Windschatten' },
    special: 'Rennen bei Nacht. Er ist etwas schneller – nur mit Windschatten holst du ihn ein.',
    reward: { coins: 13000, xp: 820, ruf: 400 }, title: 'Falkenjäger',
    say: {
      discover: 'Die Nacht gehört mir.', start: 'Halt dich an meinen Rücklichtern fest.', overtake: 'Zu langsam für die Nacht.', close: 'Knapp. Aber elegant.',
      behind: 'Nutz meinen Windschatten, solange du kannst.', ahead: 'Im Dunkeln sieht man dich gar nicht.', win: 'Okay … du bist gut. Die Nacht gehört jetzt dir.', lose: 'Im Dunkeln bist du verloren.',
    },
  },
  {
    id: 'zwillinge', place: 5, name: 'Die Zwillinge', car: 'm4f82', car2: 'c63w204', loaner: 'rs3',
    paint: { name: 'Zwilling Türkis', fx: { hex: 0x0fb5ae, finish: 'metallic', pearl: 0xffffff, amt: 0.6 } },
    paint2: { name: 'Zwilling Magenta', fx: { hex: 0xd0147a, finish: 'metallic', pearl: 0xffffff, amt: 0.6 } },
    emblem: { c1: '#0fb5ae', c2: '#d0147a', glyph: 'Z' },
    diff: { pace: 1.05, react: 0.357, err: 0.035, crash: 0.015, accel: 1.0, twins: true },
    ruf: 12000, task: { kind: 'doppel', goal: 15, label: '× Doppelter Spurwechsel' },
    special: 'Zwei Gegner gleichzeitig: Du musst vor beiden ins Ziel. Einer blockt, einer zieht davon.',
    reward: { coins: 17000, xp: 950, ruf: 500 }, title: 'Zwillingsbrecher',
    say: {
      discover: 'Wir sind zu zweit. Du nicht.', start: 'Doppelt hält besser!', overtake: 'Einer von uns ist immer vorn.', close: 'Huch – Bruder, pass auf!',
      behind: 'Mein Bruder regelt das.', ahead: 'Komm doch vorbei … wenn du kannst.', win: 'Okay … du bist gut. Sogar gegen uns beide.', lose: 'Zwei gegen einen – war klar.',
    },
  },
  {
    id: 'outlaw', place: 4, name: 'Outlaw', car: 'hellcat', loaner: 'carreragt', police: true,
    paint: { name: 'Outlaw Blutrot', fx: { hex: 0x6a0a0c, finish: 'metallic', pearl: 0xff7a1a, amt: 0.7 } },
    emblem: { c1: '#6a0a0c', c2: '#ff7a1a', glyph: 'O' },
    diff: { pace: 1.05, react: 0.34, err: 0.03, crash: 0.015, accel: 1.45, topFade: [280, 0.95] },
    ruf: 18000, task: { kind: 'abgehaengt', goal: 8, label: '× Polizei abgehängt' },
    special: 'Brutal beim Beschleunigen, schwächer bei hohem Tempo. Die Polizei jagt euch beide.',
    reward: { coins: 22000, xp: 1080, ruf: 650 }, title: 'Gesetzeshüter',
    say: {
      discover: 'Regeln? Nie gehört.', start: 'Hörst du die Sirenen? Die sind für uns.', overtake: 'V8 sagt Tschüss!', close: 'Ha! Fast!',
      behind: 'Oben raus fehlt mir die Luft …', ahead: 'Die Cops kriegen dich zuerst!', win: 'Okay … du bist gut. Für einen Gesetzestreuen.', lose: 'Outlaws gewinnen immer.',
    },
  },
  {
    id: 'professor', place: 3, name: 'Der Professor', car: 'gt3rs', loaner: 'cls63', raceNitro: 3,
    paint: { name: 'Professor Silber', fx: { hex: 0xd9dde3, finish: 'metallic', pearl: 0xff2438, amt: 0.5 } },
    emblem: { c1: '#d9dde3', c2: '#c8102e', glyph: 'P' },
    diff: { pace: 1.065, react: 0.272, err: 0, crash: 0, accel: 1.0 },
    ruf: 25500, task: { kind: 'haarscharf', goal: 75, label: '× Haarscharf' },
    special: 'Fährt perfekte Linien ohne Fehler. Nur mit gutem Nitro-Timing zu schlagen (3 Nitro für das Rennen gestellt).',
    reward: { coins: 28000, xp: 1210, ruf: 800 }, title: 'Professor-Bezwinger',
    say: {
      discover: 'Interessant. Lass uns das berechnen.', start: 'Die Ideallinie lügt nie.', overtake: 'Physik ist auf meiner Seite.', close: 'Präzise wie immer.',
      behind: 'Eine kleine Abweichung. Wird korrigiert.', ahead: 'Deine Linie ist … ineffizient.', win: 'Okay … du bist gut. Das war nicht berechnet.', lose: 'Wie vorhergesagt.',
    },
  },
  {
    id: 'diavolo', place: 2, name: 'Diavolo', car: 'aventador', loaner: 'revuelto', storm: true,
    paint: { name: 'Diavolo Inferno', fx: { hex: 0xb0101a, finish: 'chamaeleon', pearl: 0xffb020, amt: 1 } },
    emblem: { c1: '#b0101a', c2: '#ffb020', glyph: 'Δ' },
    diff: { pace: 1.04, react: 0.289, err: 0.02, crash: 0.01, accel: 1.0 },
    ruf: 34500, task: { kind: 'kontrolle', goal: 15, label: '× Ausbrechen abgefangen' },
    special: 'Mitten im Rennen kommen Unwetter und ein Tunnel dazu.',
    reward: { coins: 36000, xp: 1350, ruf: 1000 }, title: 'Teufelsaustreiber',
    say: {
      discover: 'Willkommen in der Hölle.', start: 'Es wird gleich ungemütlich.', overtake: 'Brenn!', close: 'Heiß, oder?',
      behind: 'Der Sturm ist auf meiner Seite.', ahead: 'Spürst du die Hitze?', win: 'Okay … du bist gut. Teuflisch gut.', lose: 'Zur Hölle mit dir.',
    },
  },
  {
    id: 'overdose', place: 1, name: 'OVERDOSE', car: 'jesko', loaner: 'chiron', raceNitro: 3, boss: true, phases: true,
    paint: { name: 'OVERDOSE Black', fx: { hex: 0x0b0b0d, finish: 'perl', pearl: 0xff2438, amt: 1 } },
    emblem: { c1: '#0b0b0d', c2: '#ff2438', glyph: 'OD' },
    // Leihauto Royale ist auf 15 km rund 8,8 s langsamer als der Ragnar: OVERDOSE fährt deshalb gedrosselt und macht
    // seltene Fehler. Gemessen (fehlerfreie Fahrt, ohne Nitro, je ein Rennen): mit 0,973 hast du 1,8 s bzw. 2,1 s gewonnen,
    // OVERDOSE verlor im Verkehr 6,6–6,9 s. Mit 0,99 (~3 s schneller) ist er ohne Nitro rund 1 s vorn –
    // mit gutem Nitro-Timing (3 Kanister gestellt, ~2 s) gewinnst du knapp.
    diff: { pace: 1.02, react: 0.255, err: 0.015, crash: 0.005, accel: 1.0 },
    ruf: 45000, task: { kind: 'meister', goal: 5, label: '× Combo-Meister' },
    special: 'Rennen in 3 Phasen: dichter Verkehr → Polizei → Unwetter. 3 Nitro für das Rennen gestellt.',
    reward: { coins: 50000, xp: 1500, ruf: 1500 }, title: 'OVERDOSE-Bezwinger',
    say: {
      discover: '…', start: 'Du hast keine Ahnung, worauf du dich einlässt.', overtake: 'Zu langsam.', close: '…',
      behind: 'Das ändert nichts.', ahead: 'Du bist nur ein Schatten.', win: 'Okay … du bist gut. Du bist jetzt die Overdose.', lose: 'Komm wieder, wenn du bereit bist.',
    },
  },
];

export const rivalById = (id) => RIVALS.find((r) => r.id === id) || null;
/** Strecke in m für einen Rivalen (Platz 10: 3 km … Platz 1: 15 km) */
export const raceMeters = (r) => Math.round((RACE.kmMin + (10 - r.place) * (RACE.kmMax - RACE.kmMin) / 9) * 1000);
/** Exklusives Auto nach Platz 1 */
export const OD_CAR = 'jesko_od';
