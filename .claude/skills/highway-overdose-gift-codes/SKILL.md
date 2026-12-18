---
name: highway-overdose-gift-codes
description: Geschenkcodes für das Handyspiel HIGHWAY OVERDOSE erstellen, prüfen und deaktivieren (Credits, Fahrzeuge oder beides), wenn Mert per Nachricht neue Codes anfordert.
---

# Geschenkcodes für HIGHWAY OVERDOSE

Mert schreibt zum Beispiel „Mach mir einen Code mit 1.000 Credits“, „Code für den Lamborghini Aventador“
oder „10 Codes mit je 100.000 Credits, 7 Tage gültig“. Daraus wird **ein Aufruf** des Verwaltungswerkzeugs
`tools/giftcodes.py` im Repository `5n6dn826r5-jpg/autobahn`. Codes wirken sofort, ohne neues Update des Spiels:
Der Server speichert nur den SHA-256-Hash, das Spiel prüft beim Einlösen online.

## Ablauf

1. Repository bereitstellen (falls nicht vorhanden): `git clone https://github.com/5n6dn826r5-jpg/autobahn`.
2. Zugang prüfen: `~/.highway-overdose/admin.env` (Rechte 600) mit `SUPABASE_URL` und `SUPABASE_SERVICE_ROLE_KEY`,
   oder gleichnamige Umgebungsvariablen. Fehlt der Schlüssel, Mert fragen. Den Schlüssel **nie** ins Repository,
   in Dateien des Spiels, in Commits oder in eine Antwort schreiben.
3. Wunsch in Optionen übersetzen (Tabelle unten). Unklar (z. B. „ein schnelles Auto“, mehrere passende Modelle) → nachfragen.
4. Ausführen, z. B. `python3 tools/giftcodes.py create --car "Lamborghini Aventador"`.
5. Antwort an Mert: nur die Codes, die das Werkzeug nach HTTP 201 ausgegeben hat, dazu Belohnung, Gültigkeit,
   Anzahl Einlösungen. Die Exportdatei `~/.highway-overdose/codes-<zeit>.txt` erwähnen.

## Übersetzung

| Mert schreibt | Option |
|---|---|
| „1.000 Credits“, „100k“, „eine Million“ | `--coins 1000` / `--coins 100000` / `--coins 1000000` |
| Fahrzeugname, echt oder fiktiv („Aventador“, „GT3 RS“, „Kronwerk K5 V10“, „BMW M5 E60“) | `--car "<Name>"` (mehrfach möglich); das Werkzeug löst Namen über `tools/gift_cars.json` auf |
| „Auto und Credits“ | `--car … --coins …` |
| „10k Diamanten“, „500 Diamanten“ | `--diamonds 10000` / `--diamonds 500` (geht aufs Spielkonto; nur angemeldet einlösbar) |
| „10 Codes“ | `--count 10` (jeder Code einzeln, jeweils weltweit einmal) |
| „7 Tage gültig“, „bis 31.12.“ | `--expires-days 7` / `--expires 2026-12-31` |
| „Aktionscode für 500 Leute“ | `--max 500` (jeder Spieler einmal) |
| „nur für Fahrer 84729163“ | `--driver 84729163` |
| „darf mehrfach von derselben Person“ | `--repeat-per-player` (nur auf ausdrücklichen Wunsch) |
| Notiz („TikTok Weihnachten“) | `--note "…"` |

Weitere Befehle: `status <CODE>`, `deactivate <CODE>` (bei schon eingelöstem Code nur mit `--force`),
`list --recent 20`, `cars` (alle einlösbaren Fahrzeuge mit echten und fiktiven Namen).

## Regeln

- Niemals Codes erfinden, raten oder ausgeben, die nicht gespeichert wurden. Meldet das Werkzeug einen Fehler,
  den Fehler nennen und keinen Code.
- Standard: jeder Code weltweit genau einmal einlösbar. Mehrfachcodes nur, wenn Mert es so sagt.
- Nur spielbare Fahrzeuge aus `tools/gift_cars.json`. Ein Auto, das es im Spiel nicht gibt, ablehnen und
  ähnliche vorschlagen (`cars`).
- Keine Testcodes in der Produktion liegen lassen: Codes, die nur zum Ausprobieren erstellt wurden, danach mit
  `deactivate` abschalten.
- Im Spiel heißen die Autos fiktiv (z. B. „Beaumont Royale“); die Liste ordnet echte Vorbilder zu.
- Diamanten gehören zum Spielkonto: Der Server bucht sie beim Einlösen aufs angemeldete Konto. Ohne Anmeldung kommt eine
  Meldung, und der Code bleibt unverbraucht. Ein Konto kann denselben Diamanten-Code nur einmal einlösen.
- Besitzt ein Spieler ein enthaltenes Auto schon, lehnt der Server ab („Du besitzt dieses Fahrzeug bereits.“)
  und der Code bleibt unverbraucht. Autos werden nie in Credits umgewandelt.

## Was der Spieler sieht

Einstellungen → „Code einlösen“ → Code eingeben (Bindestriche und Großschreibung automatisch) → „Einlösen“.
Danach startet die „Midnight Delivery“: verdeckte Karten vor einer nächtlichen Garage, Fahrzeuge rollen mit
Motorsound aus dem Tor, Credits zählen hoch. Die Belohnung ist schon vor der Animation gespeichert.
