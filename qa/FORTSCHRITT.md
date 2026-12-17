# HIGHWAY OVERDOSE – QA-Spieltest (Phase 1), Zwischenstand 17.12.2026 01:35

Getestete Version: main 1cd6958 (Version 17.12. 00:16). Backup: /home/claude/backups/qa-vor-test-*.bundle.
Keine Änderung am Spielcode, kein Push auf main.

## Testsystem
- `sim.mjs <szenario> [läufe] [seed]` – Bots fahren im echten Spielcode (Browser, Simulationsschritte ohne Zeichnen, ~100× Echtzeit).
  Szenarien: normal, aggro, anfaenger, geist, events, chaos, kv (Kontrollverlust-Serie), langzeit (30 min Spielzeit), fps (15–120 Bilder/s).
  Isoliert: Server-Aufrufe abgefangen, Spielstand wird nicht geschrieben, Zufall mit Seed.
- Vorhandene Einzeltests aus work/ho wiederverwendbar: plates1 (Kennzeichen), prof1 (Profil/Preise), gift1 (Codes/Delivery), rim (Felgen), kv1 (Verkehr nach Schleudern), ug (Unterboden), final (Android-Start).

## Bisher gelaufen
- normal: 3 Fahrten (4,2 min Spielzeit, 12,8 km), keine JS-Fehler, 2 Kontrollverluste erfolgreich.

## Erste Auffälligkeiten (noch zu prüfen)
- Unfälle durch Spurwechsler („auto-gewechselt“, „lkw-gewechselt“) – prüfen, ob vermeidbar (Bot 1,5 s vorher alle Spuren < 1,1 s frei: 1 Fall).
- „Überlappungen“ zwischen NPCs gemessen (77 Bilder), Details leer → Messung prüfen (vermutlich Auslöser bei Spurwechsel/Elefantenrennen).
- „Pop-in“ < 120 m: nur beim Rundenstart (t=0, Startverkehr) → wahrscheinlich gewollt, kein Fehler.

## Nächste Schritte
1. Überlappungs-Messung korrigieren (Details sammeln), dann je Szenario 50–100 Läufe.
2. kv-Serie (100), fps-Vergleich, Langzeit, Geisterfahrer.
3. Menü/Ökonomie über die vorhandenen Einzeltests, Viewport-Prüfung.
4. Bericht nach Vorgabe (A–H), dann auf Freigabe warten.
