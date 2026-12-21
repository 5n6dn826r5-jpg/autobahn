# HIGHWAY OVERDOSE – Overhaul V2: Checkliste und Abnahme

Zweig `overhaul`, Basis `919a850` (Stand `main` vor dem Overhaul). Nichts davon ist veröffentlicht, gepusht oder in der
Produktionsdatenbank. Tests laufen lokal: Spiel auf Port 8765, alter Stand zum Vergleich auf Port 8766,
Testdatenbank „hofriends“ (PostgreSQL 16, lokal). Alle Online-Aufrufe der Spieltests werden abgefangen.

## Zuordnung: Punkt → Dateien → Test

| Punkt | Was vorhanden war | Was neu oder erweitert ist | Dateien | Test, Ergebnis |
|---|---|---|---|---|
| Etappe 2 (Strecke) | eine Landschaft (Autobahn) | Gelände je Welt, Bausätze (Wald, Viadukt, Galerie, Hochstraße, Bogenbrücke, Felswände, Dünen, Stadt), Horizont mit Silhouetten, Detailstufen | `landscape.js`, `worldart.js`, `worlds.js`, `world.js`, `weather.js` | `ovworlds.mjs`, `ovspots.mjs`, `ovdrone.mjs`, `ovfinal.mjs`: 5 Welten, Tag und Nacht/Nässe/niedrige Grafik, je 9,2 km ohne Fehler |
| 07 Welten | – | 5 Welten mit eigener Stimmung, Schildfarbe, Regen; Streckenwahl unter dem Auto, gespeichert | `worlds.js`, `ui.js` (Seite „Strecke wählen“), `save.js` | `ovpick.mjs` ✓ |
| 08 Baustellen | Absperrungen ohne Vorwarnung | Vorwarnung 800/400 m, Länge 260–520 m, gelbe Leitlinie, Bagger und Material, Ende-Schild, kontaktfrei zählt einmal | `features.js`, `signs.js` | `ovzone.mjs` ✓ |
| 09 Windschatten | LKW-Wertung 150 Punkte | eigener Schub-Zustand, Ladeanzeige, Ausscheren, +12 km/h für 1,5 s, 5 s Pause, nie mit Nitro; Wertung unverändert | `draft.js`, `config.js` (DRAFT), `main.js`, `style.css` | `ovdraft.mjs` ✓ |
| 02 Zeitrennen | – | 5 km, 40 s + 4 × 12 s, exakte Torzeiten, Leihwagen, Bestzeit je Welt und Regelversion, Ergebnis mit Abschnitten | `timetrial.js`, `main.js`, `ui.js` | `ovtt.mjs` ✓, `ovabnahme.mjs` (30/60/144 Bilder, Pause vor dem Tor) ✓ |
| 11 Meisterschaft | Kilometer je Auto | 10 Stufen, Belohnungen (Rahmen, Banner, Lacke, Titel) | `mastery.js`, `cosmetics.js`, `optik.js`, `optikui.js`, `ui.js` | `ovmastery.mjs` ✓ |
| 23 Erfolge | – | 105 Erfolge (21 Reihen × 5), Nachtrag aus Statistik, je Fahrt genau einmal | `erfolge-data.js`, `achievements.js`, `ui.js` | `ovachv.mjs` ✓ |
| 12 Auspuffsound | ein Motorklang | Serie/Sport/Race über Motor-Tuning, Vorschau, Fehlzündungen; Endrohre unverändert | `audio.js`, `drivefx.js`, `main.js`, `ui.js` | `ovesound.mjs` ✓ |
| 13 Bodykits | – | Lippe, Schweller, Flügel, Widebody als eigene Teile; Originalmodelle unverändert, „Serie“ entfernt alles | `bodykit.js`, `custom.js`, `ui.js` | `ovkit.mjs` (43 Modelle vermessen), `ovkitui.mjs` ✓ |
| 32 Freunde | Liste, Anfragen, 1v1 | Vergleich je Modus und Strecke, klare Fehlermeldungen, Freunde-Bestenliste | `duel.js`, `ui.js`, Migration | `ovreplay.mjs` ✓, SQL-Tests ✓ |
| 33 Geisterrennen | Geisterfahrer-Modus (`ghost.js`, unverändert) | Aufzeichnung 20 Hz, Kompression, Prüfung, bewusstes Teilen, Vorschau, Wiedergabe mit Umriss, Abstand am gleichen Meter, Widerruf und Löschen | `replay.js`, `main.js`, `duel.js`, `ui.js`, Migration | `ovreplay.mjs` ✓, `ovabnahme.mjs` (Geist bei 30 Bildern) ✓, 35 SQL-Prüfungen ✓ |
| 39 Hauptmenü | Fahrerkarte, Logo, Modus, Rekord, Guthaben, Fußleiste | Postfach, Einstellungen und Menü oben rechts, Kamerafahrt von schräg hinten, Lichtlauf über den Lack | `ui.js`, `camera.js`, `main.js`, `welten.css` | `ovui.mjs`, `ovmenus.mjs` ✓ |
| 40 Garage | Drehscheibe, Trägheit | Studio-Umgebung mit Lichtleisten (Spiegelung im Lack), Lichtsäulen, glänzenderer Boden | `garage.js`, `main.js` | Sichtprüfung (Bilder) |
| 41 Tuning | Stufen, Vorher/Nachher, Kosten | animierte Differenzbalken, Hinweis höchste Stufe | `ui.js`, `welten.css` | Sichtprüfung |
| 42 Fahrerprofil | Karte, Banner, Rahmen, Statistik | Schaukasten, Bestwerte, Titelwahl (Pass, Meisterschaft, Erfolge), bis zu drei Abzeichen, Schnellzugriff Erfolge und Freunde, Kennzeichnung öffentlich/privat | `ui.js`, `titles.js`, `onboard.js`, `online.js` | `ovabnahme.mjs` (Breiten) ✓ |
| 43 Bestenliste | Woche, Allzeit, Showroom, Meine | Podest 2 – 1 – 3 mit Fahrzeugbild oder Silhouette, Freunde (Punkte je Modus), Zeitrennen (Zeit je Strecke, Gesamt/Freunde), „Meine Position zeigen“ | `ui.js`, Migration | `ovui.mjs` ✓ |
| 44 Moduswahl | Aufklappliste | Karten mit Motiv, Regel, Rekord, Markierung; 1v1 bleibt | `ui.js`, `welten.css` | `ovui.mjs` ✓ |
| 45 Fahranzeige | Punkte, Multiplikator, Pause, Tacho, Nitro, Zeitrennen-HUD | Links-/Rechtshänder-Belegung | `welten.css`, `main.js` | `ovui.mjs` ✓ |
| 46 Pause | Punkte · km, Regler, Beenden, Countdown | Glasfläche mit Strecke, Modus, Distanz, Tempo, Zeit oder Punkten | `main.js`, `welten.css` | `ovui.mjs` ✓ |
| 47 Laden | echter Fortschritt, Fehler mit Neuladen | Streckenmotiv, aktueller Wagen, wechselnde Tipps, „Wiederholen“ und „Zurück“ | `index.html`, `welten.css` | Bild `nach-laden.png` |
| 48 Einstellungen | eine Seite | Bereiche Grafik, Sound, Steuerung, Konto; Grafikdetails, Spiegelungen, Bewegung reduzieren, stabilisierte Kamera, Linkshänder; sofort wirksam, nach Neustart erhalten | `prefs.js`, `save.js`, `ui.js`, `main.js`, `camera.js`, `landscape.js`, `world.js` | `ovui.mjs` ✓ |
| 49 Postfach | – | Neuigkeiten, Hinweise, Freundesanfragen, geteilte Fahrten, Geschenke; Lesen und Abholen getrennt, Doppeltipp sicher | `mail.js`, `ui.js`, `main.js` | `ovui.mjs` ✓ |
| 50 Freischaltungen | Lieferung für Geschenke | gemeinsame Inszenierung für Meisterschaft und Erfolge, gebündelt, überspringbar, kein erneutes Anzeigen | `unlock.js`, `main.js`, `mastery.js` | `ovui.mjs` ✓ |

Gesamtlauf `final.mjs` (bestehende Abläufe, Shop, Website): bestanden. Acceptance 01 (Spielstand dreimal geladen,
zweimal migriert, nichts verloren, fremde Felder bleiben, unlesbarer Stand wird gesichert) und 02 (alle Menüs bei
320, 360, 390, 430 px, langer Name, große Beträge) bestanden.

## Geänderte Spielwerte

- Windschatten: 12–36 m Abstand, höchstens 20 km/h Annäherung, 1,2 s laden, 650 ms einblenden, +12 km/h für 1,5 s,
  5 s Pause (`config.js` DRAFT). Bisherige Windschatten-Wertung (150 Punkte) unverändert.
- Baustellen: Länge 260–520 m, Vorwarnung 800 m und 400 m (`features.js`).
- Zeitrennen: 5 km, Start 40 s, Tore bei 1–4 km mit je 12 s, Ziel bei 5 km, höchstens 88 s (`timetrial.js` TT).
  Messung ohne Verkehr mit echter Beschleunigung: 84,10 s (Tokyo Bay), 84,76 s (Alpenpass) bei 30/60/144 Bildern
  gleich. Hinweis: Das Tempo läuft automatisch; Zeiten unterscheiden sich vor allem durch Berührungen.
- Meisterschaft: Stufen bei 0, 10, 30, 60, 120, 200, 300, 450, 650, 1000 km je Auto.
- Bodykit-Preise: Lippe 2.500, Schweller 3.000, Flügel 4.000, Widebody 8.000 Münzen.
- Erfolge: Schwellen aus `Konzept/Erfolge.json` (Version 1).

## Datenbank (nur Testumgebung)

- Migration: `supabase/migrations/20261221_zeitrennen_freunde_geist.sql` (Tabellen `autobahn_tt_best`,
  `autobahn_ghosts`, `autobahn_ghost_share`; Funktionen für Bestzeit, Vergleich, Geist teilen/laden/zurückziehen,
  Postfach, Zeitrennen- und Freunde-Bestenliste). Zugriff nur über Funktionen mit Gerätetoken und Freundschaftsprüfung.
- Rückweg: `supabase/migrations/20261221_zeitrennen_freunde_geist_rueckweg.sql` (entfernt nur die neuen Teile).
- Tests: `supabase/tests/freunde_geist_test.sql` – zwei Testkonten und ein unberechtigter Dritter, 35 Prüfungen,
  läuft in einer Transaktion mit Rücknahme.
- Ohne Migration bleibt das Spiel spielbar; die neuen Bereiche melden „noch nicht eingerichtet“.

## Offene Gerätetests

- Bildraten und Speicher auf echten Geräten (Android, iPhone), besonders Grafik „Hoch“ und die Garage-Spiegelung.
  In der Testumgebung (Software-Rendering) gemessen: 93–123 Draw Calls bei Tag, 93–111 bei niedriger Grafik.
- Kamera- und Lichtlauf im Hauptmenü auf dem Gerät ansehen (Geschwindigkeit, Helligkeit).
- Haptik, Android-Zurück-Taste in den neuen Seiten (Postfach, Menü, Moduswahl), Ladebildschirm aus der App.
- Live-Duell und geteilte Fahrten zwischen zwei echten Geräten nach Einspielen der Migration in einer Testumgebung.

## Rückweg

Der Zweig `overhaul` ist getrennt von `main`. Zurück zum alten Stand: `main` (Commit `919a850`) bleibt unverändert.
Spielstände bleiben kompatibel: Der Schlüssel `autobahn.save` wird weiter genutzt, neue Felder (z. B. `mail`,
`unlockQ`, `timeTrial`, `achv`, Einstellungen) ignoriert der alte Stand. Neu sind nur die Schlüssel
`autobahn.ttghosts` (eigene Bestzeit-Geister) und `autobahn.save.lesefehler` (nur bei unlesbarem Stand).
