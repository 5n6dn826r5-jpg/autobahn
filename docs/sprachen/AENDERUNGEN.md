# Geänderte Dateien

Grundlage: `origin/main` (`ea300cf`, Fassung 20261226051401). Zweig `sprachauswahl` in der eigenen Arbeitskopie „Highway Overdose (Sprachen)“. Nichts ist eingecheckt, hochgeladen oder veröffentlicht.

## Neu
| Datei | Zweck |
|---|---|
| `src/sprachstart.js` | Sprachliste, Erkennung der Gerätesprache, Laden vor dem Spielstart, Rückfallketten |
| `src/i18n.js` | Texte, Mehrzahl, Zahlen, Geld, Datum, Umschalten ohne Neustart |
| `src/sprachmenue.js`, `assets/menus/sprachen.css` | Sprachmenü, Globus, Hinweis beim ersten Start, Rückgängig, Schriften je Schriftsystem, Rechts-nach-links |
| `data/sprachen/*.json` | ein Paket je Sprache |
| `tools/sprachen/` | Ausgangstexte, Übersetzungszeilen, Prüf- und Bauwerkzeuge, Prüftabelle, Status |
| `docs/sprachen/` | Leitfäden, Anleitung, Spielevergleich, Status, Prüftabelle, Bericht |
| `tests/sprachen-*.mjs`, `tests/lib/sprach*.mjs`, `tests/lib/seiten.mjs` | wiederholbare Prüfungen |

## Geändert
| Bereich | Dateien | Was |
|---|---|---|
| Start und Offline | `index.html`, `android-app/www/index.html`, `sw.js`, `tools/dateiliste.py`, `src/main.js`, `src/gate.js`, `src/ebenen.js` | Sprache wird vor dem ersten Bild geladen, Pakete liegen im Offline-Speicher, Sprachmenü ist oberste Ebene |
| iOS | `ios-app/ios/App/App/Info.plist` | Liste der 36 Sprachen |
| Menüs | `ui`, `aufgaben`, `passui`, `pass`, `pass-config`, `passfx`, `passicons`, `shop`, `shopui`, `kauf`, `wallet`, `delivery`, `mail`, `profile`, `account`, `achievements`, `erfolge-data`, `titles`, `cosmetics`, `garageliste`, `tuning`, `optik`, `optikui`, `custom`, `bodykit`, `glowui`, `underglow`, `plateui`, `platecore`, `plateframe`, `duel`, `rivals`, `rivals-ui`, `rivals-config`, `unlock`, `onboard`, `tutorial`, `tutorial-texte`, `prefs`, `online`, `save`, `wiederherstellung` (alle `src/*.js`) | feste deutsche Texte durch Katalogschlüssel ersetzt, Zahlen und Preise über gemeinsame Funktionen |
| Fahrt und Ergebnis | `crashview`, `events`, `timetrial`, `kontrolle`, `scoring`, `missions`, `mastery`, `streckenboni`, `replay`, `tacho`, `drivefx`, `career`, `worlds`, `config`, `audio` (alle `src/*.js`) | wie oben, keine Änderung an Wertung, Fahrverhalten, Ton oder Preisen |
| Aussehen | `style.css`, `crash.css`, `guthaben.css`, `assets/menus/*.css` | Abstände und Seiten logisch (Anfang/Ende statt links/rechts), Schriften über Variablen, gespiegelte Hintergründe für Arabisch (mit `/*rtl*/` markiert, erzeugt von `tools/sprachen/css-spiegeln.mjs`) |

## Kleine Korrekturen am deutschen Text
Beim Umbau fielen einige Fehler im Deutschen auf, die berichtigt sind, zum Beispiel:
- „Serienzustand: mehr beschleunigung und höchstgeschwindigkeit …“ → Grossschreibung
- „Geist: deine Bestzeit“, „Deine Bestzeit ist im Ziel“, „1 Sekunden“ → „1 Sekunde“
- Kilometer ab 1.000 haben jetzt überall einen Tausenderpunkt

## Absichtlich unverändert
Preise, Währung, Paketinhalte, Spielstandformat (nur `settings.sprache` und `settings.spracheGezeigt` sind neu), Server-Kennungen, Musik, Klänge, Modelle, Leitstand (`src/admin.js`), `bestaetigung.html` (E-Mail-Weg) und die Website.

## Nachtrag 28.12.2026
- `src/i18n.js`: jede umgestellte Textstelle merkt sich ihre Herkunft (kein „Strecke“ statt „Distanz“ nach dem Zurückschalten); `data-t-n` für Mengen; `verwirf()` bricht einen laufenden Wechsel ab
- `src/sprachmenue.js`, `src/main.js`: Hinweis bei fehlendem Sprachpaket, lädt nach, sobald wieder Netz da ist
- `src/sprachstart.js`, `index.html`: langsame Leitung darf fertig laden, Fehlermeldung auch ohne Sprachdatei
- `src/ui.js`: Einrichtung öffnet nie doppelt · `src/crashview.js`, `src/shopui.js`: Mengenwörter beugen sich beim Wechsel
- `assets/menus/sprachen.css`: Grössen für Schriften ausserhalb der schmalen Spielschrift
