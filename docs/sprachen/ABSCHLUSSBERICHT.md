# Abschlussbericht Sprachauswahl, 28.12.2026

## Ergebnis
36 Sprachen sind im Spiel, je 2678 Texte, 0 fehlend, 0 fehlerhaft (Tabelle je Sprache: `STATUS.md`). Umschalten geht ohne Neustart, die Wahl bleibt gespeichert, die Gerätesprache wird beim ersten Start erkannt. Bestehende Spielstände bleiben auf Deutsch, bis der Spieler selbst wählt.

## Geprüft
- Kataloge 183/183, Zahlen und Mehrzahlformen 72/72 (149 202 Ausgaben), Offline 15/15
- Layout: alle Sprachen, alle Menüseiten in 320, 360, 390 und 430 Pixel Breite, dazu neuer Spielstand bei 360
- Sprachwechsel auf allen Seiten: Deutsch nach Englisch, Arabisch, Mundart, Japanisch, Russisch, Chinesisch, Thai
- Erster Start in 12 Gerätesprachen, Kauf und Countdown beim Wechsel, Abbruch beim Laden, fehlendes Paket, Start ohne Sprachdatei
- Deutsch alt gegen neu auf allen Menüseiten: Texte gleich bis auf Versionsnummer und neue Sprachbedienung
- Gesamte Testreihe gegen den Ausgangsstand: Was jetzt noch rot ist, war schon vorher rot (Liste unten)
- Zweite Durchsicht des Codes: vier Lücken bei schlechtem Netz und Abbruch gefunden, behoben, mit Tests gesichert

## Ehrlich offen
- **Kein Muttersprachler hat gelesen.** Übersetzt und gegengelesen hat KI. Bei den 46 unsicheren Mundartstellen hat der Auftraggeber am 29.12.2026 die Alternative gewählt (`MUNDART-LEITFADEN.md`, Abschnitt 0), für weitere Sprachen siehe `unsicher-weitere.json`.
- **Keine echten Handys geprüft**, nur Edge am Computer mit Handygrössen. Schriften für Kyrillisch, Griechisch, Arabisch usw. kommen vom Gerät und können anders aussehen. Offene Bildschirmtastatur und Vorleseprogramme sind nicht geprüft. Die Bildrate wurde nicht getrennt gemessen.
- Bestätigungsseite der E-Mail und Verwaltungsseite sind nicht übersetzt (ausserhalb des Auftrags).
- Android-Startseite ist übersetzt, aber nicht hochgeladen: Das würde automatisch eine neue App bauen und den Download ersetzen.

## Schon vorher rote Tests
bodykit-passung, ereignisse, fairness, kauf-menue, klang-quellen, layout (Garagenpfeile 37 Pixel breit), menue-meldungen, neustart-zustand, originale, plattform-dateien, polizei, preise, trefferflaechen, trefferflaechen-seiten, unterlagen, wirtschaft, zugang. Die Tests autobild, layout-system und zugang (Einrichtung) schwankten je nach Rechnerlast und sind einzeln grün. Der allgemeine Lauf von sprachen-layout überschreitet die Zeitgrenze, die Prüfung lief dafür in Teilen über alle Seiten. „pause“ im Wechseltest scheitert, weil der Test die Pause nicht zweimal öffnen kann.

## Auffälligkeiten im deutschen Original (nicht geändert)
- „nächste Stufe {n}“ bei den Rivalen meint den nötigen Ruf
- „Abgeschlossene Missionen“ im Showroom zählt Aufgaben
- „Kontakt kostet die Serie“ meint den Multiplikator
- „Boost kaufen“ kauft nur die Boost-Farbe

## Neue Texte später ergänzen
Siehe `ANLEITUNG.md`. Bilder und Aufnahme liegen im Ordner `bilder`, sie sind nicht Teil des Repos.
