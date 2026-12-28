# Übersetzen: Regeln für alle Sprachen

Highway Overdose ist ein schnelles Autobahnspiel fürs Handy (Browser und App). Man zieht mit dem Finger das Auto durch den Verkehr, überholt knapp, sammelt Punkte und Münzen, tunt Autos, macht Aufgaben und fährt gegen andere. Spieler sind meist 14 bis 35. Der Ton ist direkt, locker, kurz.

## Grundsätze
1. **Übersetze, was gemeint ist**, nicht Wort für Wort. Der Text soll klingen, als wäre das Spiel in dieser Sprache entstanden. Der Kontext (`wo`) sagt, wo der Text steht und was er auslöst.
2. **Bedeutung genau halten**: Kosten, Mengen, Fristen, Folgen („verfällt“, „endgültig“, „zählt nicht für die Bestenliste“) dürfen weder fehlen noch dazukommen. Bei Käufen, Verlusten, Kontozugriff und Löschen zählt Eindeutigkeit vor Lockerheit.
3. **Vertraute Anrede** in der Einzahl (tu, tú, você, ty, sen, ты/ти, du …), wie sie Spiele in dieser Sprache benutzen. Japanisch: knappe höfliche Spielsprache (です/ます in Sätzen, Knöpfe als Nomen/Verb). Koreanisch: 해요-Stil in Sätzen, Knöpfe knapp. Geschlecht des Spielers möglichst offen lassen.
4. **Kurz**: `höchstens` ist die ungefähre Zeichenzahl, die in den Platz passt. Wird es länger, kürzer formulieren statt abkürzen. Übliche Abkürzungen der Sprache sind erlaubt.
5. **Ein Begriff = eine Übersetzung.** Vor dem Start die eigene Begriffsliste festlegen und überall durchhalten.
6. Übliche Spielwörter bleiben, wenn Spieler dieser Sprache sie so sagen: Nitro, Battle Pass, XP, Boost, Tuning, Drift, 1v1, Crash.
7. Keine Klammern-Erklärungen, keine Fussnoten, keine Alternativen mit Schrägstrich, keine Ausrufezeichen dazu, keine Emojis dazu.

## Unveränderlich
Highway Overdose, Battle Pass, Automarken und Modellnamen, Namen von Lacken/Felgen, die schon Eigennamen sind (z. B. „Nardo“, „Midnight“), Fahrernamen, Codes, IDs, Kennzeichen, Google Play, App Store, PayPal, Stripe. Deutsche Ortsnamen und Autobahnnummern (A5) bleiben. Texte mit `[darf gleich bleiben]` nur ändern, wenn die Sprache wirklich ein eigenes Wort benutzt.

## Technik
- `{name}` sind Platzhalter: Schreibweise unverändert, jede genau so vorhanden, Stellung im Satz frei.
- Mehrzahl: `{count, plural, one {# Münze} other {# Münzen}}`. **Alle Formen der eigenen Sprache** angeben (siehe Auftrag), `#` ist die Zahl. `=0`, `=1` sind zusätzlich erlaubt. Steht im Deutschen nur `other`, weil die Form gleich ist, trotzdem alle nötigen Formen der eigenen Sprache schreiben. Wo die Zahl den Fall bestimmt, den Rest des Satzes mit in die Formen nehmen.
- Auswahl: `{kind, select, car {…} other {…}}`: die Wörter vor den Klammern (car, other) nicht übersetzen.
- `<b>…</b>`, `<br>` usw. bleiben erhalten, ihre Position folgt dem Satz. `\n` ist ein Zeilenumbruch.
- Keine geschweiften Klammern ausser für Platzhalter. Kein Leerzeichen am Anfang/Ende. Zahlen im Text (z. B. „16 Zeichen“) stimmen mit dem Original überein.
- Typische Zeichen der Sprache benutzen: Anführungszeichen, ¿ ¡, geschützte Leerzeichen vor : ! ? im Französischen (U+202F oder U+00A0), arabisches Komma und Fragezeichen, 、。.
- Grossschreibung: normale Satzschreibung der Sprache. Kein „Title Case“, auch nicht im Englischen. Wörter ganz in GROSSBUCHSTABEN im Original (Warntafeln im Spiel) auch gross, falls die Schrift das kennt. Viele Knöpfe werden vom Spiel selbst gross gezeigt.

## Begriffe
| Deutsch | Bedeutung im Spiel |
|---|---|
| Runde / Fahrt | Ein Versuch vom Losfahren bis zum Crash (engl. *run*). „Runde“ im Duell (Best of 3) = Teil eines Matches (engl. *round*). |
| Haarscharf / Knapp vorbei | Sehr dichtes Überholen gibt Bonuspunkte (engl. *close call / near miss*). |
| Windschatten | Dicht hinter einem Auto fahren lädt einen Schub auf (engl. *slipstream*). Ausscheren = dann zur Seite ziehen und überholen. |
| Geisterfahrer (Modus) | Man fährt selbst gegen den Verkehr (engl. *wrong way*). Geisterfahrer (Hindernis) = jemand kommt entgegen. Kein Spuk! |
| Geist | Durchsichtige Aufzeichnung einer Bestzeit im Zeitrennen (engl. *ghost*). |
| Standstreifen | Seitenstreifen der Autobahn (engl. *hard shoulder*). |
| Rettungsgasse | In Deutschland Pflicht: Autos weichen zu beiden Seiten aus, damit Rettungswagen durchkommen (engl. *emergency corridor*). |
| Drängler | Auto, das dicht auffährt und Lichthupe gibt (engl. *tailgater*). Lichthupe = kurz aufblenden. |
| Kolonne | Mehrere Autos/Lkw dicht hintereinander. |
| Stufe | Pass-Stufe (*tier/level*), Tuning-Stufe (*stage*) oder Fahrer-Level: siehe Kontext. |
| Serie | „ab Werk / Standardteil“ beim Tuning (engl. *stock*), sonst Siegesserie oder Tagesserie (*streak*): siehe Kontext. |
| Lack / Folie / Sticker | Autolackierung / Beklebung / Aufkleber. |
| Unterboden | Unterbodenbeleuchtung (engl. *underglow*). |
| Aufgabe | Auftrag im Spiel (engl. *mission/task*). |
| Rivalen | Bereich für Duelle gegen Freunde (engl. *rivals*). Revanche = Rückspiel. |
| Leihwagen / Probefahrt | Auto für eine einzige Fahrt. |
| Kiste / Bonus-Kiste | Belohnungskiste nach der letzten Pass-Stufe. |
| Kennzeichen | Nummernschild am Auto, frei gestaltbar (engl. *licence plate*). |
| Fahrerkarte / Fahrerprofil | Profilkarte des Spielers im Stil eines Führerscheins. |
| Extraleben | Nach einem Crash einmal weiterfahren (engl. *extra life*). |
| Sicherung / Spielstand | Gespeicherter Fortschritt (engl. *backup / save*). |
| Münzen / Diamanten | Verdiente Währung / Premiumwährung. |

## Stellen, an denen Übersetzer schon gestolpert sind
- „noch {price}“ auf einem Knopf (Lack, Felgen, Unterboden, Boost) = so viel **fehlt** dem Spieler noch, kein Kaufpreis.
- „{count}×“ ohne Mehrzahl im Deutschen: Braucht die eigene Sprache Formen, ist `{count, plural, …}` auch dort erlaubt, wo im Deutschen nur `{count}` steht.
- Eingesetzte Namen ({player}, {car}, {world}, {name}, {bonus}, {provider}) lassen sich nicht beugen: Satz so bauen, dass der Name in der Grundform stehen kann (Doppelpunkt, Anführungszeichen, eigener Satzteil). Kein Artikel, kein angehängter Fall, keine Vermutung zum Geschlecht.
- {reason}, {reward}, {task} setzen fertige Texte ein, oft ganze Sätze mit Punkt.
- Texte, die einen Menüpunkt, Reiter oder Knopf nennen, müssen genau so lauten wie dieser (Grep nach dem deutschen Wort in den Arbeitsdateien).
- Texte mit Gedankenstrich am Anfang werden hinter eine Überschrift gesetzt.
- „5 Tore“ im Zeitrennen = vier Zwischentore und das Ziel.
- Französisch, Spanisch, Italienisch, Portugiesisch: Die Form `many` gilt ab einer Million („1 000 000 de pièces“, „1.000.000 de monedas“).
- Formen für Kommazahlen (z. B. Russisch, Polnisch, Tschechisch `other`/`many`) kommen bei Sekunden wirklich vor („2,5 Sekunden“).

## Arbeitsformat
`tools/sprachen/arbeit/NN.txt` enthält je Zeile: `Nummer|höchstens|Deutsch|Englisch|Schlüssel: Kontext`. Die Übersetzung kommt nach `tools/sprachen/arbeit/<code>/NN.txt`, je Zeile nur `Nummer|Übersetzung` (gleiche Nummern, jede Zeile, keine Leerzeilen nötig, `\n` für Umbruch, `¦` statt `|`).
Danach `node tools/sprachen/paket.mjs ein <code>`: übernimmt alles Fehlerfreie und nennt Fehler und Hinweise mit Nummer. Fehler beheben (nur die betroffenen Zeilen in der Datei ändern) und wiederholen, bis „0 fehlerhaft“ und „0 fehlen“ dasteht. Hinweise einzeln ansehen: zu lang → kürzen, wenn es ohne Verlust geht; „unverändert deutsch“ → nur bei echten Eigennamen lassen.
