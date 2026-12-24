# Fahrerprofil – Fortschritt

Auftrag vom 16.12.2026 20:49 („Verpflichtende Profilerstellung und persönliches Fahrerprofil“). Erst nach diesem Auftrag wird zusammen mit dem Kennzeichensystem veröffentlicht (Nutzerwunsch).

## Sicherung
- Lokaler Git-Zweig `sicherung-vor-profil` (Stand 0506e1a, enthält das noch nicht veröffentlichte Kennzeichensystem).
- `/home/claude/backups/highway-overdose-vor-profil-20261216-205242.bundle` (geprüft) und `.tar.gz`.

## Analyse (16.12.2026)
- Speicher: `localStorage['autobahn.save']` (save.js, Version 4). `profile = { pid (UUID), name, avatar (JPEG-Daten-URL) }`, `plate` (Profil-Kennzeichen), `tuning[auto].plate` + `plateBought` (eigenes Kennzeichen je Auto, 500 CR), `stats` (runs, meters, playTime, haarscharf, knapp, escapes, policeCrashed, draengler, nitro, crashes, exits, bestMeters, bestMult, topSpeed, coinsEarned, missions), `career.carMeters` (Strecke je Auto), `best`.
- Backend: Supabase (gleiches Projekt wie ArrowAway), nur öffentlicher Schlüssel im Spiel. Tabelle `autobahn_players` (öffentlich lesbar, auch die Spieler-UUID), Schreiben über RPC mit der UUID. **Schwachstelle:** Die UUID ist zugleich Kennung und Zugangsnachweis und öffentlich lesbar.
- Konten: keins (anonyme UUID im Gerät). Wiederherstellung nach Gerätewechsel: nicht möglich.
- Geschenkcodes / „Midnight Delivery“: im Spiel-Repository nicht vorhanden (Suche nach midnight, delivery, gift code, redeem ohne Treffer).
- Credits: `save.coins`; Abbuchungen an 6 Stellen (career, optikui, tuning ×2, ui ×2); ausgegebene Credits werden bisher nicht gezählt.
- Menü: Hauptmenü mit Leiste (Garage, Tuning, Aufgaben, Bestenliste, Profil); Seite `profil` mit Name, Bild, Kennzeichen, Statistik.

## Umsetzungsplan
1. `src/profile.js`: Fahrer-ID (8 Ziffern, öffentlich), geheimer Gerätetoken, Namensregeln, Initialen-Avatar, 12 Avatare, Kennzeichen-Preisstaffel `min((n+1)*5000, 25000)` (seit Preisliste 2 vom 22.12.2026: `min((n+1)*8000, 40000)`, Quelle `src/preise.js`), Änderung als eine Transaktion, Migration bestehender Spieler.
2. `src/onboard.js`: Pflicht-Einrichtung in 3 Schritten (Profil, Kennzeichen, Fahrerkarte), Willkommensanimation (überspringbar).
3. Fahrerkarte (`src/drivercard.js`) mit Neigung bei Berührung.
4. Hauptmenü oben links: Profil-Chip; Seite `profil` neu (Karte, Statistiken, Bearbeiten, ID kopieren).
5. Persönliches Kennzeichen für alle eigenen Autos (je-Auto-Kennzeichen gesichert, zur Auswahl angeboten); Tuning „Kennzeichen“ zeigt das persönliche Kennzeichen.
6. `supabase.sql`: Geheimtoken (Hash) je Spieler, öffentliche Fahrer-ID, gezielte Geschenkcodes (nur für eine Fahrer-ID, nur mit Token einlösbar). Muss vom Nutzer im Supabase-SQL-Editor ausgeführt werden; das Spiel funktioniert vorher weiter wie bisher.
7. Tests (Playwright) für die 20 Prüffälle, Screenshots, dann gemeinsam mit dem Kennzeichensystem veröffentlichen.

## Stand 16.12.2026 21:15 (lokal, nicht veröffentlicht)
Umgesetzt: profile.js, onboard.js (3 Schritte, Avatar-Auswahl mit Ausschnitt, 12 Avatare, Initialen, Fahrerkarte mit Neigung, Willkommensanimation),
Profil-Chip oben links, Profilseite (Karte, Statistiken, Bearbeiten, ID kopieren, Geschenkcode-Feld), persönliches Kennzeichen für alle Autos,
Preisstaffel mit Bestätigungsfenster, Migration bestehender Spieler (Kennzeichen-Auswahl), supabase.sql (Token, Fahrer-ID, Geschenkcodes – vom Nutzer auszuführen).
Getestet (prof1.mjs): T1–T5, T13, T15–T18, T20, Preisstaffel 5/10/15/20/25/25 Tsd. (damaliger Stand; heute 8/16/24/32/40/40 Tsd., geprüft in `tests/preise.test.mjs`), Abbruch/gleiches Kennzeichen/Format kostenlos, zu wenig Credits, Fehler beim Speichern ohne Verlust, Namensregeln.
Offen: Geschenkcode-Einlösung wird durch den neuen Auftrag „Geschenkcodesystem / Midnight Delivery“ ersetzt (docs/GESCHENK-FORTSCHRITT.md).

## Nächster Arbeitsschritt
Geschenkcodesystem (eigener Auftrag), danach alles zusammen veröffentlichen.
