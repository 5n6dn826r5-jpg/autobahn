// 105 permanente Erfolge (Konzept/Erfolge.json, Version 1): 21 Reihen mit je fünf Stufen.
// Je Stufe ein gestuftes Abzeichen (badge.<id>), auf Stufe V zusätzlich der Profiltitel (title.ho.<metric>).
export const ACHV_VERSION = 1;
export const ACHV_METRICS = {
 "meters": "Summe gültiger Fahrmeter aller gewerteten Runden.",
 "longest": "Höchste gültige Distanz einer einzelnen Fahrt in Metern.",
 "runs": "Anzahl abgeschlossener gewerteter Runden.",
 "exits": "Anzahl vom Spiel bestätigter Ausfahrten.",
 "wrongway": "Gültige Fahrmeter im Modus Geisterfahrer.",
 "close": "Vom vorhandenen Scoring als sehr knapp bestätigte Manöver.",
 "draft": "Tatsächlich ausgelöste Windschatten-Schübe.",
 "works": "Vom Anfang bis Ende kontaktfrei durchfahrene Baustellen.",
 "best": "Höchste vom Wertungssystem bestätigte Punktzahl einer Fahrt.",
 "gates": "Im Zeitrennen rechtzeitig durchfahrene Tore inklusive Ziel.",
 "finishes": "Innerhalb der Zeit abgeschlossene Zeitrennen.",
 "pbs": "Verbesserungen einer bestehenden persönlichen Zeit auf identischer Konfiguration.",
 "cars": "Höchste Anzahl verschiedener eigener Fahrzeuge ohne Leihwagen.",
 "driven": "Anzahl verschiedener eigener Fahrzeuge mit gültiger Fahrt.",
 "favorite": "Höchster Kilometerstand eines einzelnen eigenen Fahrzeugs in Metern.",
 "master": "Anzahl eigener Fahrzeuge auf Meisterschaftsstufe 10.",
 "streak": "Längste erreichte Serie aus der bestehenden Tagesbelohnung, unabhängig vom Wochenwechsel.",
 "quests": "Anzahl einmalig vergüteter Tagesaufgaben, automatisch oder manuell.",
 "worlds": "Anzahl verschiedener Welten mit jeweils mindestens 5.000 gültigen Fahrmetern.",
 "ghost": "Erfolgreich abgeschlossene Zeitrennen mit gültigem Freundesgeist.",
 "duel": "Regulär abgeschlossene 1v1-Duelle ohne abgebrochene Partien."
};
export const ACHV_ROWS = [
 {
  "metric": "meters",
  "cat": "Strecke",
  "name": "Kilometerjäger",
  "unit": "m",
  "th": [
   10000,
   50000,
   250000,
   1000000,
   5000000
  ],
  "targets": [
   "10 km insgesamt",
   "50 km insgesamt",
   "250 km insgesamt",
   "1.000 km insgesamt",
   "5.000 km insgesamt"
  ],
  "ids": [
   "ho.meters.1",
   "ho.meters.2",
   "ho.meters.3",
   "ho.meters.4",
   "ho.meters.5"
  ]
 },
 {
  "metric": "longest",
  "cat": "Strecke",
  "name": "Ausdauer",
  "unit": "m",
  "th": [
   2000,
   5000,
   10000,
   20000,
   40000
  ],
  "targets": [
   "2 km in einer Fahrt",
   "5 km in einer Fahrt",
   "10 km in einer Fahrt",
   "20 km in einer Fahrt",
   "40 km in einer Fahrt"
  ],
  "ids": [
   "ho.longest.1",
   "ho.longest.2",
   "ho.longest.3",
   "ho.longest.4",
   "ho.longest.5"
  ]
 },
 {
  "metric": "runs",
  "cat": "Strecke",
  "name": "Am Start",
  "unit": "count",
  "th": [
   5,
   25,
   100,
   300,
   1000
  ],
  "targets": [
   "5 Runden",
   "25 Runden",
   "100 Runden",
   "300 Runden",
   "1.000 Runden"
  ],
  "ids": [
   "ho.runs.1",
   "ho.runs.2",
   "ho.runs.3",
   "ho.runs.4",
   "ho.runs.5"
  ]
 },
 {
  "metric": "exits",
  "cat": "Strecke",
  "name": "Abzweigung",
  "unit": "count",
  "th": [
   5,
   20,
   75,
   200,
   500
  ],
  "targets": [
   "5 Ausfahrten passiert",
   "20 Ausfahrten passiert",
   "75 Ausfahrten passiert",
   "200 Ausfahrten passiert",
   "500 Ausfahrten passiert"
  ],
  "ids": [
   "ho.exits.1",
   "ho.exits.2",
   "ho.exits.3",
   "ho.exits.4",
   "ho.exits.5"
  ]
 },
 {
  "metric": "wrongway",
  "cat": "Strecke",
  "name": "Gegen den Strom",
  "unit": "m",
  "th": [
   1000,
   5000,
   20000,
   100000,
   400000
  ],
  "targets": [
   "1 km als Geisterfahrer",
   "5 km als Geisterfahrer",
   "20 km als Geisterfahrer",
   "100 km als Geisterfahrer",
   "400 km als Geisterfahrer"
  ],
  "ids": [
   "ho.wrongway.1",
   "ho.wrongway.2",
   "ho.wrongway.3",
   "ho.wrongway.4",
   "ho.wrongway.5"
  ]
 },
 {
  "metric": "close",
  "cat": "Können",
  "name": "Millimeterarbeit",
  "unit": "count",
  "th": [
   5,
   25,
   100,
   500,
   2000
  ],
  "targets": [
   "5 sehr knappe Manöver",
   "25 sehr knappe Manöver",
   "100 sehr knappe Manöver",
   "500 sehr knappe Manöver",
   "2.000 sehr knappe Manöver"
  ],
  "ids": [
   "ho.close.1",
   "ho.close.2",
   "ho.close.3",
   "ho.close.4",
   "ho.close.5"
  ]
 },
 {
  "metric": "draft",
  "cat": "Können",
  "name": "Sogwirkung",
  "unit": "count",
  "th": [
   1,
   5,
   25,
   100,
   400
  ],
  "targets": [
   "1 Windschatten-Schub",
   "5 Windschatten-Schübe",
   "25 Windschatten-Schübe",
   "100 Windschatten-Schübe",
   "400 Windschatten-Schübe"
  ],
  "ids": [
   "ho.draft.1",
   "ho.draft.2",
   "ho.draft.3",
   "ho.draft.4",
   "ho.draft.5"
  ]
 },
 {
  "metric": "works",
  "cat": "Können",
  "name": "Baustellenprofi",
  "unit": "count",
  "th": [
   1,
   3,
   10,
   40,
   120
  ],
  "targets": [
   "1 Baustelle ohne Kontakt",
   "3 Baustellen ohne Kontakt",
   "10 Baustellen ohne Kontakt",
   "40 Baustellen ohne Kontakt",
   "120 Baustellen ohne Kontakt"
  ],
  "ids": [
   "ho.works.1",
   "ho.works.2",
   "ho.works.3",
   "ho.works.4",
   "ho.works.5"
  ]
 },
 {
  "metric": "best",
  "cat": "Können",
  "name": "Schnelle Spur",
  "unit": "points",
  "th": [
   1000,
   5000,
   20000,
   50000,
   150000
  ],
  "targets": [
   "1.000 Punkte in einer Fahrt",
   "5.000 Punkte in einer Fahrt",
   "20.000 Punkte in einer Fahrt",
   "50.000 Punkte in einer Fahrt",
   "150.000 Punkte in einer Fahrt"
  ],
  "ids": [
   "ho.best.1",
   "ho.best.2",
   "ho.best.3",
   "ho.best.4",
   "ho.best.5"
  ]
 },
 {
  "metric": "gates",
  "cat": "Können",
  "name": "Zielsicher",
  "unit": "count",
  "th": [
   5,
   20,
   60,
   150,
   500
  ],
  "targets": [
   "5 Tore im Zeitrennen",
   "20 Tore im Zeitrennen",
   "60 Tore im Zeitrennen",
   "150 Tore im Zeitrennen",
   "500 Tore im Zeitrennen"
  ],
  "ids": [
   "ho.gates.1",
   "ho.gates.2",
   "ho.gates.3",
   "ho.gates.4",
   "ho.gates.5"
  ]
 },
 {
  "metric": "finishes",
  "cat": "Können",
  "name": "Auf die Sekunde",
  "unit": "count",
  "th": [
   1,
   3,
   10,
   25,
   100
  ],
  "targets": [
   "1 Zeitrennen im Ziel",
   "3 Zeitrennen im Ziel",
   "10 Zeitrennen im Ziel",
   "25 Zeitrennen im Ziel",
   "100 Zeitrennen im Ziel"
  ],
  "ids": [
   "ho.finishes.1",
   "ho.finishes.2",
   "ho.finishes.3",
   "ho.finishes.4",
   "ho.finishes.5"
  ]
 },
 {
  "metric": "pbs",
  "cat": "Können",
  "name": "Persönliche Bestform",
  "unit": "count",
  "th": [
   1,
   3,
   8,
   20,
   50
  ],
  "targets": [
   "1 eigene Bestzeit verbessert",
   "3 eigene Bestzeiten verbessert",
   "8 eigene Bestzeiten verbessert",
   "20 eigene Bestzeiten verbessert",
   "50 eigene Bestzeiten verbessert"
  ],
  "ids": [
   "ho.pbs.1",
   "ho.pbs.2",
   "ho.pbs.3",
   "ho.pbs.4",
   "ho.pbs.5"
  ]
 },
 {
  "metric": "cars",
  "cat": "Sammlung",
  "name": "Meine Sammlung",
  "unit": "count",
  "th": [
   2,
   4,
   8,
   12,
   20
  ],
  "targets": [
   "2 Autos im Besitz",
   "4 Autos im Besitz",
   "8 Autos im Besitz",
   "12 Autos im Besitz",
   "20 Autos im Besitz"
  ],
  "ids": [
   "ho.cars.1",
   "ho.cars.2",
   "ho.cars.3",
   "ho.cars.4",
   "ho.cars.5"
  ]
 },
 {
  "metric": "driven",
  "cat": "Sammlung",
  "name": "Vielseitig",
  "unit": "count",
  "th": [
   2,
   3,
   5,
   10,
   15
  ],
  "targets": [
   "2 verschiedene Autos gefahren",
   "3 verschiedene Autos gefahren",
   "5 verschiedene Autos gefahren",
   "10 verschiedene Autos gefahren",
   "15 verschiedene Autos gefahren"
  ],
  "ids": [
   "ho.driven.1",
   "ho.driven.2",
   "ho.driven.3",
   "ho.driven.4",
   "ho.driven.5"
  ]
 },
 {
  "metric": "favorite",
  "cat": "Sammlung",
  "name": "Lieblingsauto",
  "unit": "m",
  "th": [
   5000,
   25000,
   100000,
   300000,
   1000000
  ],
  "targets": [
   "5 km mit einem Auto",
   "25 km mit einem Auto",
   "100 km mit einem Auto",
   "300 km mit einem Auto",
   "1.000 km mit einem Auto"
  ],
  "ids": [
   "ho.favorite.1",
   "ho.favorite.2",
   "ho.favorite.3",
   "ho.favorite.4",
   "ho.favorite.5"
  ]
 },
 {
  "metric": "master",
  "cat": "Sammlung",
  "name": "Meisterstück",
  "unit": "count",
  "th": [
   1,
   2,
   3,
   5,
   10
  ],
  "targets": [
   "1 Auto auf Stufe 10",
   "2 Autos auf Stufe 10",
   "3 Autos auf Stufe 10",
   "5 Autos auf Stufe 10",
   "10 Autos auf Stufe 10"
  ],
  "ids": [
   "ho.master.1",
   "ho.master.2",
   "ho.master.3",
   "ho.master.4",
   "ho.master.5"
  ]
 },
 {
  "metric": "streak",
  "cat": "Sammlung",
  "name": "Seriensieger",
  "unit": "count",
  "th": [
   2,
   4,
   7,
   14,
   30
  ],
  "targets": [
   "2 Tage in Folge",
   "4 Tage in Folge",
   "7 Tage in Folge",
   "14 Tage in Folge",
   "30 Tage in Folge"
  ],
  "ids": [
   "ho.streak.1",
   "ho.streak.2",
   "ho.streak.3",
   "ho.streak.4",
   "ho.streak.5"
  ]
 },
 {
  "metric": "quests",
  "cat": "Sammlung",
  "name": "Dranbleiben",
  "unit": "count",
  "th": [
   3,
   10,
   25,
   75,
   200
  ],
  "targets": [
   "3 abgeholte Tagesaufgaben",
   "10 abgeholte Tagesaufgaben",
   "25 abgeholte Tagesaufgaben",
   "75 abgeholte Tagesaufgaben",
   "200 abgeholte Tagesaufgaben"
  ],
  "ids": [
   "ho.quests.1",
   "ho.quests.2",
   "ho.quests.3",
   "ho.quests.4",
   "ho.quests.5"
  ]
 },
 {
  "metric": "worlds",
  "cat": "Sammlung",
  "name": "Entdecker",
  "unit": "count",
  "th": [
   1,
   2,
   3,
   4,
   5
  ],
  "targets": [
   "1 Strecke mit 5 km",
   "2 Strecken mit 5 km",
   "3 Strecken mit 5 km",
   "4 Strecken mit 5 km",
   "5 Strecken mit 5 km"
  ],
  "ids": [
   "ho.worlds.1",
   "ho.worlds.2",
   "ho.worlds.3",
   "ho.worlds.4",
   "ho.worlds.5"
  ]
 },
 {
  "metric": "ghost",
  "cat": "Sammlung",
  "name": "Spurensuche",
  "unit": "count",
  "th": [
   1,
   3,
   10,
   30,
   100
  ],
  "targets": [
   "1 beendetes Geisterrennen",
   "3 beendete Geisterrennen",
   "10 beendete Geisterrennen",
   "30 beendete Geisterrennen",
   "100 beendete Geisterrennen"
  ],
  "ids": [
   "ho.ghost.1",
   "ho.ghost.2",
   "ho.ghost.3",
   "ho.ghost.4",
   "ho.ghost.5"
  ]
 },
 {
  "metric": "duel",
  "cat": "Sammlung",
  "name": "Zweikampf",
  "unit": "count",
  "th": [
   1,
   3,
   10,
   30,
   100
  ],
  "targets": [
   "1 beendetes 1v1-Duell",
   "3 beendete 1v1-Duelle",
   "10 beendete 1v1-Duelle",
   "30 beendete 1v1-Duelle",
   "100 beendete 1v1-Duelle"
  ],
  "ids": [
   "ho.duel.1",
   "ho.duel.2",
   "ho.duel.3",
   "ho.duel.4",
   "ho.duel.5"
  ]
 }
];
