# Geschenkcodesystem und „Midnight Delivery“ – Fortschritt

Auftrag vom 16.12.2026 21:09. Erst danach wird alles (Kennzeichen weltweit + Fahrerprofil + Geschenkcodes) gemeinsam veröffentlicht (Nutzerwunsch: „fang dann auch direkt damit an vor dem veröffentlichen“).

## Sicherung
- Lokaler Zweig `sicherung-vor-geschenkcodes` (Stand c1ba6a0), `/home/claude/backups/highway-overdose-vor-geschenkcodes-20261216-211156.bundle` (geprüft) und `.tar.gz`.

## Analyse
- Rendering: three.js r187, ein WebGLRenderer (main.js), Spielszene mit Umgebungslicht; Autos als GLB (glbcar.js, Bauteile je Material zusammengeführt – Räder müssen für die Drehung je Rad getrennt werden).
- Sounds: `src/audio.js` (Effekte aus `sounds/*.mp3|wav`: tap, coins, record, win, start …), Musik `src/music.js`; Einstellungen Lautstärke/Musik/Vibration in `save.settings`.
- Backend: Supabase (öffentlicher Schlüssel im Spiel). Seit dem Fahrerprofil: geheimer Gerätetoken (`profile.token`, Server speichert Hash), öffentliche Fahrer-ID. Admin-Schlüssel (service_role) darf nie ins Repo.
- Fahrzeuge: garage.js `CARS` (model: true = spielbar), Preise/km in career.js, Namen/Marken in marken.js.
- Vorher gab es kein Geschenkcodesystem und keine „Midnight Delivery“-Animation im Spiel.

## Plan
1. **Server (supabase.sql)**: Tabellen `autobahn_codes` (Hash, Belohnungen als JSON, Ablauf, max. Einlösungen, einmal je Spieler, Fahrer-ID-Bindung, aktiv, Notiz), `autobahn_redemptions` (Transaktions-ID, Spieler, Belohnungen, enthüllt), `autobahn_code_fails` (Fehlversuche, Sperre). RPC `autobahn_redeem2(player, secret, code, owned[])` atomar mit Zeilensperre; `autobahn_my_gifts(player, secret)` zur Wiederherstellung. Verwaltung nur mit service_role.
2. **Verwaltung**: `tools/giftcodes.py` (nur Python-Standardbibliothek; Schlüssel aus `~/.highway-overdose/admin.env`, nie im Repo): erstellen (einzeln/mehrere, Credits, Fahrzeuge, Ablauf, Varianten), Status, deaktivieren, Liste. Fahrzeugnamen echt + fiktiv → IDs (`tools/gift_cars.json`). Klartext nur bei Erstellung.
3. **Skill** `highway-overdose-gift-codes` (SKILL.md, auch unter `.claude/skills/` im Repo).
4. **Spiel**: Einstellungen → „Code einlösen“ (Fenster mit Formatierung XXXX-XXXX-XXXX-XXXX, Einfügen, Laden). Belohnung wird vor der Animation gespeichert (`save.gifts.applied` = Transaktions-IDs, `save.gifts.pending` = noch nicht enthüllt); beim Start fortsetzbare Enthüllung; online Abgleich verpasster Belohnungen.
5. **Midnight Delivery** (`src/delivery.js`): eigene Szene im vorhandenen Renderer (Industriegarage, Betonboden mit Reflexionen, rote LED-Streifen, Rolltor, Bodennebel, Staub), verdeckte Karten (DOM, 3D-Drehung), Fahrzeugenthüllung (Motorstart je Motorart prozedural per Web Audio, Tor öffnet, Scheinwerfer, Auto rollt heraus mit drehenden Rädern, Kamera, Hero Shot, Logo, Name, Daten, Wischen zum Drehen), Credit-Animation (Münze, Partikel, Zähler), vier Stufen (Standard, Sport, Elite, Legendär), Überspringen, reduzierte Bewegung, Qualitätsstufen, Aufräumen der GPU-Ressourcen.
6. Tests (lokale Testdaten, keine Produktionscodes), Screenshots/Aufnahmen, Bericht.

## Stand (16.12.2026, 21:55) – alle Schritte umgesetzt
1. **Server** ✔ `supabase.sql`: Tabellen `autobahn_codes`, `autobahn_redemptions`, `autobahn_code_fails` (RLS, für anon gesperrt), Funktionen `autobahn_redeem2` (atomar mit `for update`, Gerätetoken, Fehlversuchssperre ab 8 in 10 min, Ablauf, deaktiviert, Fahrer-ID-Bindung, Limit, einmal je Spieler, „owned“ ohne Verbrauch), `autobahn_my_gifts` (Wiederherstellung), `autobahn_gift_revealed`. Muss einmal im Supabase-SQL-Editor ausgeführt werden.
2. **Verwaltung** ✔ `tools/giftcodes.py` + `tools/gift_cars.json` (33 Fahrzeuge, echte und fiktive Namen).
3. **Skill** ✔ `.claude/skills/highway-overdose-gift-codes/SKILL.md`.
4. **Spiel** ✔ Einstellungen → „Code einlösen“ (`ui.js` `redeemDialog`), `online.js` `redeemGift/applyGift/recoverGifts/giftShown`; `save.gifts` (`applied` Transaktionen, `pending` offene Enthüllungen) bleibt beim Laden erhalten. Vorläufiges Feld auf der Profilseite entfernt.
5. **Midnight Delivery** ✔ `src/delivery.js` + Stile in `style.css`: Phase 1 „LIEFERUNG EINGETROFFEN“ (Bassimpuls, Lichtstreif), Phase 2 Garage mit verdeckten Karten, Phase 3 Aufdecken (Fokus, Zittern, Riser, Drehung, Glühen in Stufenfarbe), Phase 4A Fahrzeug (Motorstart je Motorart hinter dem Tor, Tor öffnet, Scheinwerfer mit Lichtkegeln, Auto rollt mit drehenden Rädern heraus, Kamerafahrt, Hero-Shot mit Logo/Name/PS/Spitze/0–100, Wischen dreht), Phase 4B Credits (Münze, Partikel, Zähler, Guthaben zählt), Übersicht „LIEFERUNG ABGESCHLOSSEN“ mit JETZT FAHREN / ZUR GARAGE / SCHLIESSEN, „Alle aufdecken“, „Überspringen“, vier Stufen (Standard, Sport, Elite, Legendär; Legendär langsamer mit Zusatzperspektive), Ton und Vibration nach Einstellungen, reduzierte Bewegung, schwächere Geräte (weniger Nebel/Staub, ohne Schatten), Fortsetzen nach Neustart, Freigabe der GPU-Ressourcen.

## Tests
- SQL (PGlite mit pgcrypto): alle Fälle wie erwartet (Kleinschreibung ohne Bindestriche, doppelt, anderer Spieler, falscher Token, owned ohne Verbrauch, abgelaufen, deaktiviert, fremde Fahrer-ID, Limit 2, gleichzeitiges Einlösen, Fehlversuchssperre, Wiederherstellung).
- Browser (`gift1.mjs`, Server nachgestellt, nichts an den echten Server): Formatierung `VZLQ-9VX6-TKHB-AVEN`, alle acht Fehlertexte wörtlich, Besitzliste wird mitgeschickt, Gutschrift steht vor der Animation im Speicher, Karten/Anzahl, dreifaches Tippen startet nur eine Enthüllung, Fahrzeug- und Credit-Enthüllung, Übersicht, „Jetzt fahren“ wählt das Auto, Server-Markierung „enthüllt“, Fortsetzen nach Neustart ohne doppelte Gutschrift, gleiche Transaktion wird nie zweimal gutgeschrieben, keine Konsolenfehler.

## Grenzen
- Die Motorsounds sind im Spiel erzeugt (Web Audio), keine Aufnahmen echter Motoren.
- Neue Codes kann nur erstellen, wer den service_role-Schlüssel hat (lokal, nie im Repository).
