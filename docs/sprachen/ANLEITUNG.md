# Sprachen im Spiel: Anleitung

## Wie es aufgebaut ist
| Datei | Aufgabe |
|---|---|
| `src/sprachstart.js` | Liste aller Sprachen, Erkennung der Gerätesprache, lädt das Paket vor dem Spiel, Rückfallketten |
| `src/i18n.js` | Texte, Mehrzahl, Zahlen, Geld, Datum, Umschalten im laufenden Spiel |
| `src/sprachmenue.js`, `assets/menus/sprachen.css` | Sprachmenü, Globus, Hinweis beim ersten Start, Rechts-nach-links |
| `tools/sprachen/quelle/*.json` | **Deutscher Ausgangstext** mit Erklärung (`wo`), nach Bereichen getrennt. Nur hier wird Deutsch geändert. |
| `data/sprachen/<code>.json` | Fertige Pakete, werden vom Werkzeug geschrieben, nicht von Hand |
| `tools/sprachen/arbeit/<code>/` | Übersetzungen als Zeilen `Nummer|Text`, daraus entsteht das Paket |

Die Wahl steht im Spielstand unter `settings.sprache` (`{ m: 'auto' | 'manuell', k: 'code' }`). Alles andere im Spielstand ist sprachfrei.

## Neuer Text oder neues Menü
1. Text in die passende Datei in `tools/sprachen/quelle/` eintragen. Der Schlüssel hat immer einen Punkt und beschreibt die Bedeutung:
   ```json
   "garage.filter.owned": { "de": "Im Besitz", "wo": "Garage, Filterknopf: zeigt nur eigene Autos", "max": 14 }
   ```
   `wo` = Bildschirm, Auslöser, Platzhalter. `max` = Zeichen, die in den Platz passen. `"gleich": true` = darf in jeder Sprache gleich bleiben.
2. Im Code benutzen:
   - in HTML-Vorlagen `th('garage.filter.owned')`, für `textContent` und `aria-label` `t('…')`
   - Platzhalter mit Namen: `t('shop.balance.missing', { count: 12 })`. Mehrzahl steht im Text: `{count, plural, one {# Münze} other {# Münzen}}`
   - Zahlen nie von Hand: `zahl(n)`, `dez(n, stellen)`, `prozent(p)`, `km(m)`, `kmh(v)`, `plus(n)`, `geld(betrag, 'EUR')`, `datum(…)`, `uhrzeit(…)`
   - Namen von Spielern mit `esc(name)` und `translate="no"`
   - feste Texte in `index.html`: `data-t="schluessel"`
3. Keine Sätze zusammenkleben und nie übersetzte Wörter vergleichen, immer Kennungen.
4. In Schleifen, die jedes Bild laufen, keine Texte erzeugen: nur bei geändertem Wert.
5. Offene Ansichten stellt `i18n.js` selbst um. Texte auf Leinwänden oder in eigenen Zwischenspeichern brauchen `beiWechsel(() => …)`.
6. CSS mit logischen Seiten (`margin-inline-start`, `inset-inline-end`), Schriften nur über `--fam-cond` und `--fam-body`.
7. Danach:
   ```
   node tools/sprachen/bauen.mjs
   node tools/sprachen/paket.mjs aus
   node tools/sprachen/paket.mjs offen <code>
   ```
   Die offenen Zeilen je Sprache übersetzen, als `Nummer|Text` in eine neue Datei unter `tools/sprachen/arbeit/<code>/` legen, dann `node tools/sprachen/paket.mjs ein <code>`.
   Regeln für Übersetzer: `UEBERSETZEN.md`, für die Mundart zusätzlich `MUNDART-LEITFADEN.md`.

## Deutschen Text ändern
In `quelle/` ändern, `bauen.mjs` und `paket.mjs aus` aufrufen. `paket.mjs offen <code>` zeigt danach die veralteten Übersetzungen. Passt eine weiterhin, mit `paket.mjs ein <code> --bestaetigt` freigeben.

## Mundart korrigieren
`PRUEFTABELLE-AARGAU.xlsx` öffnen, in die Spalte „Deine Korrektur“ schreiben und speichern. Dann:
```
python tools/sprachen/prueftabelle.py ein
node tools/sprachen/paket.mjs ein gsw-CH-x-aargau
```
Fehlt ein Platzhalter wie `{count}`, sagt das Werkzeug das und übernimmt die Zeile nicht.

## Neue Sprache
1. Zeile in `LISTE` in `src/sprachstart.js`: Kürzel, eigener Name, Zeichen für den Globus, Zahlenformat, Schriftgruppe, Rückfallkette, drei Notfalltexte; bei Schrift von rechts nach links auch die Richtung.
2. `language.name.<code>` in `tools/sprachen/quelle/language.json`, Suchwörter in `src/sprachmenue.js`.
3. Alle Zeilen übersetzen (siehe oben). Erst wenn `paket.mjs ein <code> --strikt` ohne Fehler durchläuft, gehört die Sprache in die Liste.
4. iOS: Kürzel in `CFBundleLocalizations` (`ios-app/ios/App/App/Info.plist`).
5. `python tools/stamp.py` erneuert die Dateiliste des Service Workers, damit das Paket ohne Netz da ist.

## Prüfen
| Befehl | prüft |
|---|---|
| `node tests/sprachen-katalog.test.mjs` | fehlende, leere, veraltete Texte, Platzhalter, Mehrzahlformen |
| `node tests/sprachen-umbau.test.mjs` | feste Texte im Code, unbekannte Schlüssel |
| `node tests/sprachen-zahlen.test.mjs` | alle Texte mit 0, 1, 2, 3, 5, 11, 21, 101, siebenstellig, Kommazahl |
| `node tests/sprachen-wechsel.test.mjs de ar` | Umschalten auf jeder Seite, deutsche Reste, Rollstand, Spielstand |
| `node tests/sprachen-layout.test.mjs alle 320x568` | Überlauf und abgeschnittene Texte in jeder Sprache, dazu die verlängerte Prüfsprache `qps` |
| `node tests/sprachen-spiel.test.mjs` | Neuinstallation, Countdown, Kauf, schnelle Wechsel, fehlende Pakete |
| `node tests/sprachen-offline.test.mjs` | Start ohne Netz, Update, beschädigtes Paket |
| `node tests/sprachen-bilder.mjs ergebnis de,ar,ja --ziel=bilder` | Bilder derselben Seite nebeneinander |
| `node tools/sprachen/status.mjs` | schreibt `STATUS.md` |

Zum Ansehen: `?sprachtest=qps` zeigt die künstlich verlängerte Prüfsprache, `?sprachtest=ja` eine bestimmte Sprache. Beides wird nie gespeichert und steht nicht in der Auswahl.

## Was absichtlich gleich bleibt
Highway Overdose, Battle Pass, Automarken und Modelle, Spielernamen, Kennzeichen, Codes, Fahrer-ID, Saisonnamen, Ortsnamen und Schilder der Autobahn. Der Leitstand (`src/admin.js`) ist nur für die Betreiber und bleibt Deutsch. `bestaetigung.html` gehört zum E-Mail-Weg und hat eine eigene Umschaltung Deutsch/Englisch.
