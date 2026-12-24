# Unterbodenbeleuchtung – Zwischenstand (16.12.2026, 22:47) – NICHT veröffentlicht

Gesichert auf Zweig `arbeit-unterboden` (nicht `main`, das Spiel ist unverändert). Backup vorher: Zweig `sicherung-vor-unterboden`,
`/home/claude/backups/highway-overdose-vor-unterboden-20261216-223432.bundle` + `.tar.gz`.

## Ursache der Kanten (alt)
`custom.js`: eine Fläche mit radialem Verlauf auf einer 64×128-Leinwand – der Kreis ist breiter als die Leinwand, links/rechts harte senkrechte Kanten.

## Neu (gebaut, erster Test läuft noch)
- `src/underglow.js`: Shader auf der Fahrbahn, 1 Fläche, 2 Durchgänge (Licht auf dem Belag multiplikativ = Asphalt sichtbar, kein Ausbrennen; schwaches additives Leuchten). 4 Leisten aus echten Modellmaßen (Reifen-Box → Achsen, Lack-Unterkante → Bodenfreiheit), 3 Gauß-Schichten, weiche Vereinigung, runder Randausgleich, Dithering. Tieferlegung (`car.lowerM`), Tag/Dämmerung/Nacht (`weather.mood.night`), Nässe (`weather.rain`). Modi Static, Breathing, Rainbow, Wave, Dual, Speed. Schwaches Punktlicht für Schimmer an Schwellern/Reifen.
- `src/glowui.js`: Optik → Extras → Unterboden: Ein/Aus, Tag/Nacht nur Vorschau, Modi, Farbkreis + Sättigung, 14 Neonfarben, Intensität 0–100 (Standard 75), Kauf einmal je Auto (damals 4.000, seit Preisliste 2 vom 22.12.2026: 6.000, Quelle `src/preise.js`), danach alles gratis.
- Speicherung je Auto: `custom.ug {on, hex, hex2, sat, int, mode}`, `custom.glowUnlock` (alte Käufe → freigeschaltet, alte Farbe übernommen).
- Geändert: custom.js, save.js (selOf + ug), garage.js (previewGlow, setNight, Tick), main.js (Tick), tuning.js (`car.lowerM`), ui.js (Extras-Zweig), style.css.

## Offen
1. Ergebnis des Tests `work/ho/ug.mjs nachher golf` ansehen (Bilder `ug-nachher-*`), Vergleich mit `ug-vorher-*`; Stärke/Breite in `UG` nachjustieren.
2. Zweites Auto prüfen (z. B. urus oder g63), Spiel-Fahrt bei Nacht.
3. Erst dann auf `main` übernehmen, stempeln, veröffentlichen, Versionsnummer nennen.

## Test 16.12. 23:46 (Golf, Bilder work/ho/ug-nachher-*)
- Weiche Ränder ohne Rechteck: ok. Alter Kauf → automatisch freigeschaltet, alte Farbe übernommen: ok. Menü, Modi, Dual, Speichern: ok, keine Fehler.
- Zu schwach: in der Garage kaum sichtbar, nachts nur dezent → `UG.mulNight/addNight` und Gain deutlich erhöhen (z. B. add 0.45, Kern breiter), Garage-Nachtfaktor prüfen.
- Optik-Panel verdeckt das Auto im Unterboden-Reiter → Panel kompakter oder Kamera höher/weiter.
- Branch muss vor dem Veröffentlichen auf den neuen main (Embleme, Felgen-Reiter) gebracht werden: `git rebase main` (Konflikte in custom.js/save.js/ui.js/optikui.js möglich).
