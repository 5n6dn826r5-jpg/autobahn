# HIGHWAY OVERDOSE – Prüfbericht Phase 1 (17.12.2026, getestet: main 1cd6958 / Version 17.12. 00:16)
Keine Änderung am Spiel, kein Push auf main. Testsystem: `qa/` (Zweig qa-tests), Nutzung siehe FORTSCHRITT.md.

## A Übersicht
- Simulierte Bot-Fahrten im echten Spielcode (ohne Zeichnen, Seed 7): normal 100, aggressiv 100, Anfänger 50, Geisterfahrer 100, Events 50, Chaos 100, Kontrollverlust 100, Bildraten 6, Langzeit 1×30 min = 607 Läufe, ca. 7 h Spielzeit, ca. 1 040 km. Echte Rechenzeit ca. 2 min.
- Browser-Tests mit Oberfläche: Profil/Kennzeichenpreise, Geschenkcodes + Midnight Delivery, Felgenfarbe, 7 Kennzeichenländer × 100 Zufallsschilder, 9 Bildschirmgrößen.
- JavaScript-Fehler: 0. Ungültige Zahlen (NaN): 0.

## B Fehler
| ID | Problem | Ursache | Häufigkeit | Prio | Lösung |
|---|---|---|---|---|---|
| HO-BUG-001 | NPCs fahren durcheinander durch | Autos, die beim Kontrollverlust Platz machen, beschleunigen ohne Abstand zum Vordermann (oft LKW 38–54 m/s gegen 23,6 m/s); danach nur langsames Abbremsen | 13 Fälle in 100 normalen Fahrten, 3/50 Events, 1/100 KV, mehrfach im Langzeitlauf | P1/P2 | Folgeabstand: nie schneller als Vordermann bei < 40 m; Platz machen nur, wenn die Spur davor frei ist |
| HO-BUG-002 | Spurwechsler ziehen knapp vor dir rein | Start des Wechsels bei 40–200 m Abstand, unabhängig vom Tempounterschied (bei 250 km/h nur ~0,9 s) | 39 % der Unfälle des Normal-Bots durch Spurwechsler (Bot beachtet Blinker nicht → überschätzt) | P2 | Startabstand an Tempounterschied koppeln (≥ 2,5 s) |
| HO-BUG-003 | Unfall durch Polizei ohne Unfallursache | main.js „caught“: player.crash ohne crashCause | 45/100 aggressive Fahrten | P3 | crashCause = 'polizei' setzen |
| HO-BUG-004 | Punkte hängen evtl. von der Bildrate ab (vermutet) | bei 15 Bildern/s 2 430 Punkte, sonst 4 330–7 780, Strecke identisch (2,82–2,85 km) | 1 Messreihe, nicht deterministisch | prüfen | deterministischer Vergleich, ggf. Haarscharf-Erkennung unterteilen |
| HO-BUG-005 | Autos verschwinden sichtbar (vermutet) | unklar (5 Fälle < 140 m vor dir) | 5 in ~250 Fahrten | P3 | mit Aufzeichnung nachprüfen |

## D Kontrollverlust-Sonderbericht
Der beschriebene Fehler (erste Verkehrsgeneration fährt davon und verschwindet) ist in der getesteten Version nicht mehr reproduzierbar:
100 erzwungene Events (Tempo 140–250 km/h, schnelles/spätes Tippen, ¼ Geisterfahrer): 98 abgefangen, 2 bewusst zu langsam getippt → Unfall (gewollt).
Nach dem Abfangen: Ausrichten 0,35 s, kein Auto schneller als Spieler +9 m/s (0 Bilder), längste leere Strecke max. 2,4 s.
Ursache (vor 00:02, im Code belegt): Platz machende Autos fuhren nach dem Event mit +14 m/s davon und wurden erst hinter der Erzeugungslinie entfernt; in ihren Spuren durften keine neuen Autos entstehen; neue Reihen kamen erst weit vorn → „erste Generation verschwindet, zweite normal“. Behoben in 00:02/00:12/00:16.
Natürliche Events: 80 in 100 normalen Fahrten, alle abgefangen (≈ 0,75 pro Minute).

## E Performance
Simulation (30 min Spielzeit): Geometrien 124 und Texturen 37 konstant, Szenenobjekte 854 → ~1 050 und dann stabil, JS-Speicher 40–73 MB ohne Trend → kein Speicherleck gefunden. Echte FPS nicht messbar (Software-Grafik ohne GPU).

## G Reparaturreihenfolge
1. HO-BUG-001 (sichtbar, wirkt kaputt) 2. HO-BUG-002 (Fairness) 3. HO-BUG-003 4. HO-BUG-004/005 erst bestätigen.

## H Testlücken
Keine echten Handys, nur Chromium (kein WebKit/Firefox), keine echten FPS/Wärme, kein 30–60-min-Echtzeitlauf (nur simuliert), Blitzer/Pannenauto nicht gezielt gezählt, Bots einfach (Blinker werden ignoriert), keine Videos, Sound ungetestet, Menüs nur über vorhandene Einzeltests.

## Phase 2 (17.12.2026, freigegeben: alles außer HO-BUG-002)
- HO-BUG-001 behoben (traffic.js Folgeabstand). Regression: normal 100, events 50, kv 100, aggro 50 → 0 Überlappungen (vorher 13/3/1).
- HO-BUG-003 behoben (crashCause 'polizei').
- HO-BUG-004 nicht bestätigt: 6 Seeds × 6 Bildraten, Mittelwerte 6 280–7 688 Punkte ohne Trend, Strecke gleich → kein Fehler.
- HO-BUG-005 kein Fehler: alle „verschwundenen“ Autos sind Ausfahrer, 48 m neben der Fahrbahn auf der Rampe entfernt.
- HO-BUG-002 bleibt absichtlich (Nutzerwunsch).
