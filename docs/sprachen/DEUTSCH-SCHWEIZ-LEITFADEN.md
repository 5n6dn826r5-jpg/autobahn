# Leitfaden «Deutsch (Schweiz)»

Verbindlich für den Katalog `de-CH`. Stand 27.12.2026. Es ist keine Prüfung durch eine Schweizer Fachperson erfolgt.

**Ziel:** Schweizer Standarddeutsch, wie es in einer Schweizer App steht. Kein Dialekt, kein verkleidetes Bundesdeutsch. Wer die Texte liest, soll nichts Auffälliges bemerken.

## 1. Grundregeln

1. **ss statt ß**, ohne Ausnahme: Strasse, gross, schliessen, weiss, ausserdem, Spass, dreissig.
2. **Umlaute bleiben**: ä, ö, ü, auch gross Ä, Ö, Ü. Nie Ae, Oe, Ue.
3. **Du-Ansprache**, klein geschrieben: du, dein, dir. Gleicher Ton wie im deutschen Original.
4. **Helvetismen dort, wo sie in der Schweiz das normale Wort sind** (Abschnitt 4). Keine Häufung, kein Dialekt.
5. **Anführungszeichen « »** ohne Leerzeichen innen, verschachtelt ‹ ›.
6. Bedeutung, Platzhalter und Marken der Vorlage bleiben unverändert.

## 2. ß: worauf zu achten ist

| Deutsch | Schweiz | Hinweis |
|---|---|---|
| Straße, groß, weiß, heiß, außen, Spaß | Strasse, gross, weiss, heiss, aussen, Spass | einfach ersetzen |
| Schließen, Größe, Maß, Fuß, stoßen, genießen | Schliessen, Grösse, Mass, Fuss, stossen, geniessen | einfach ersetzen |
| Buße (Strafe) | Busse | gleich geschrieben wie die Mehrzahl von Bus, im Satz klären |
| in Maßen | in Massen | wird missverständlich, umschreiben: «massvoll» |
| GROẞ, STRASSE | GROSS, STRASSE | nie ẞ |

Suchfunktionen sollen ß und ss gleich behandeln.

## 3. Zahlen, Geld, Datum

### 3.1 Was gilt

| Bereich | Im Spiel | Beispiel |
|---|---|---|
| Tausender | **’** (U+2019) | 1’119’482 Münzen |
| Vierstellige Zahlen | ebenfalls mit ’ | 1’234 Münzen |
| Dezimalzeichen | **Punkt** | 4.5 km · 12.8 s |
| Prozent | ohne Abstand | 25% · 12.5% |
| Franken | Währung vorne, Punkt | CHF 4.50 |
| Euro | Währung vorne, Punkt | EUR 4.99 |
| Geschwindigkeit, Strecke | Abstand vor der Einheit | 250 km/h · 3.2 km |
| Datum | Tag.Monat.Jahr | 27.12.2026 · 27. Dezember 2026 |
| Uhrzeit | 24 Stunden, Doppelpunkt | 14:05 |

Fahrer-IDs, Codes, Versionen und Kennzeichen nie mit Tausenderzeichen schreiben.

### 3.2 Geklärt: Dezimalzeichen und Apostroph

- **Dezimalzeichen:** CLDR legt für `de-CH` den **Punkt** fest (`<decimal>.</decimal>`). Das deutsche Komma gilt dort nicht.
- **Tausenderzeichen:** Hier gab es eine Änderung. In CLDR 45 stand für `de-CH` noch das typografische Zeichen ’ (U+2019). **Seit CLDR 48 ist es der gerade Apostroph ' (U+0027).** Die Versionshinweise von CLDR 48 nennen die Änderung ausdrücklich.
- **Folge:** Je nach Browser kommt also ’ oder '. In Node 26 (CLDR 48) ergibt `new Intl.NumberFormat('de-CH').format(1119482)` den Text `1'119'482`.
- **Entscheid:** Einheitlich **’** wie im Auftrag. Umsetzung: `de-CH` formatieren und danach `'` durch `’` ersetzen. Tests dürfen nicht auf das rohe Ergebnis des Browsers prüfen.

### 3.3 Abweichung von den Bundesregeln

Die Schreibweisungen der Bundeskanzlei gelten für amtliche Texte, nicht für ein Spiel. Sie sagen es teilweise anders:

| Punkt | Bundeskanzlei | Spiel | Grund |
|---|---|---|---|
| Tausender | fester Abstand, ab fünf Stellen; Apostroph «sollte nicht mehr» verwendet werden | ’ ab vier Stellen | Auftrag, CLDR, im Alltag verbreitet |
| Dezimalstellen | Komma, bei Geld Punkt | überall Punkt | CLDR, einheitliche Anzeige |
| Prozent | mit Abstand: 6 % | 25% | CLDR `de-CH` |
| Anführungszeichen | « » und ‹ › | gleich | – |

Für die Anführungszeichen hat CLDR `de-CH` keinen eigenen Eintrag und erbt „ “ aus Deutschland. Darum stehen « » fest im Katalogtext und werden nicht aus einer Bibliothek bezogen.

## 4. Wortliste

**Art:** **P** = immer ersetzen · **E** = empfohlen, wenn der Platz reicht · **K** = nur im passenden Zusammenhang

**Beleg:** **H** = Wikipedia, Liste von Helvetismen · **W** = anderer Wikipedia-Artikel · **A** = Vorgabe aus dem Auftrag · **–** = allgemeine Sprachkenntnis, nicht einzeln belegt

### 4.1 Auto und Verkehr

| Deutsch (Vorlage) | Deutsch (Schweiz) | Art | Beleg | Hinweis |
|---|---|---|---|---|
| Standstreifen | Pannenstreifen | P | A, W | auch im Titel: Pannenstreifen-König |
| parken | parkieren | P | A, H | geparkt = parkiert |
| Parkplatz suchen | Parkplatz suchen | – | – | bleibt |
| Reifen | Pneu (der), Mehrzahl Pneus | E | A, H | «Reifen» ist auch verständlich |
| Reifenwechsel | Pneuwechsel | E | – | |
| Reifenqualm (Effekt) | Reifenqualm | – | – | bleibt als fester Name des Effekts, «Pneuqualm» ist unüblich |
| Führerschein | Führerausweis | P | A, H | |
| Kennzeichen, Nummernschild | Nummernschild | P | A, H | amtlich: Kontrollschild. Im Spiel nur eine Form, auch in Zusammensetzungen: vorderes Nummernschild, Nummernschild ändern. Erklärungen zu deutschen und österreichischen Schildern siehe Abschnitt 6 |
| Fahrzeugschein, Fahrzeugbrief | Fahrzeugausweis | P | H | |
| LKW | Lastwagen | P | – | Mehrzahl gleich: «Zwei Lastwagen überholen sich». «Camion» nicht verwenden |
| PKW | Auto | P | – | amtlich PW (H) |
| Vorfahrt | Vortritt | P | H | |
| Vorfahrt gewähren | Vortritt gewähren | P | – | |
| Ampel | Ampel, Rotlicht | K | H | Rotlicht nur, wenn sie rot ist |
| Kreisverkehr | Kreisel | E | – | |
| Umgehungsstraße | Umfahrungsstrasse | P | H | |
| einordnen (Spur) | einspuren | K | H | im Tutorial besser «Spur wechseln» |
| Autofahrer | Autofahrer, Lenker | K | H | «Automobilist» klingt förmlich |
| Fahrer (Spieler) | Fahrer | – | – | bleibt |
| Motorrad | Motorrad | – | – | «Töff» ist umgangssprachlich (H) |
| Fahrrad | Velo | P | H | |
| Reisebus | Car, Reisecar | E | H | mit «Auto» auf Englisch verwechselbar |
| Gebrauchtwagen | Occasion, Occasionsauto | E | H | |
| Autohaus, Werkstatt | Garage | K | H | im Spiel ist Garage die Sammlung des Spielers |
| Tiefgarage | Einstellhalle | K | H | |
| Rettungswagen, Krankenwagen | Ambulanz | E | – | |
| Bürgersteig | Trottoir | P | H | |
| Zebrastreifen | Fussgängerstreifen | P | – | |
| Alleinunfall | Selbstunfall | P | H | |
| Falschfahrer | Falschfahrer, Geisterfahrer | – | – | beide üblich, Modusname «Geisterfahrer» bleibt |
| Bußgeld, Strafzettel | Busse | P | – | |
| Blitzer | Blitzer | – | – | bleibt |
| Winterreifen | Winterpneus | E | – | |
| Bahnschranke | Barriere | K | – | |
| Straßenbahn | Tram | P | – | |
| Wendeplatz | Kehrplatz | K | H | |
| Auto beim Amt anmelden | Auto einlösen | K | H | siehe Warnung unter der Tabelle |

**Warnung «einlösen»:** «Ein Auto einlösen» bedeutet in der Schweiz, es zum Verkehr zuzulassen. Für Codes ist «einlösen» richtig. Für ein gewonnenes Auto «abholen» schreiben.

### 4.2 Geld und Shop

| Deutsch (Vorlage) | Deutsch (Schweiz) | Art | Beleg | Hinweis |
|---|---|---|---|---|
| kostenlos | gratis | E | – | «kostenlos» ist auch richtig, in Rechtstexten lassen |
| Sonderangebot | Aktion | E | H | |
| Angebot (Shop) | Angebot | – | – | «Offerte» (H) meint ein schriftliches Angebot |
| niedriger Preis | tiefer Preis | P | H | auch: tiefe Kosten |
| billig | günstig | E | – | |
| Rückerstattung | Rückerstattung | – | – | bleibt |
| in Rechnung stellen | verrechnen | K | H | in Kaufdialogen «belasten» oder «abbuchen» |
| Einzelhandel | Detailhandel | P | H | |
| Geldautomat | Bancomat | K | – | |
| Taschengeld | Sackgeld | K | H | |
| Obergrenze, Limit | Limite | E | H | «Limit» geht auch |
| Quittung | Quittung | – | – | bleibt |
| Buchung, Reservierung | Reservation | K | H | |
| Pfand | Depot | K | H | |
| Gutschein | Gutschein | – | – | bleibt |
| Abo-Pause | Abostopp | K | H | |
| Einkaufen | Einkaufen | – | – | «posten» (H) ist umgangssprachlich |

### 4.3 Konto, Technik, Alltag

| Deutsch (Vorlage) | Deutsch (Schweiz) | Art | Beleg | Hinweis |
|---|---|---|---|---|
| Konten | Konten, Konti | K | H | im Spiel «Konten» |
| Leerzeichen | Leerschlag | E | H | bei Eingaberegeln für Namen |
| Unterbrechung | Unterbruch | E | H | «Verbindungsunterbruch» |
| Personalausweis | Identitätskarte, ID | P | H | |
| Anhang (E-Mail) | Beilage, Anhang | K | H | |
| Benutzer | Benutzer | – | – | «Benützer» kommt vor, nicht nötig |
| Handy | Handy | – | – | «Natel» (H) ist veraltet und eine Marke |
| innerhalb von 3 Tagen | innert 3 Tagen | E | H | nur bei Zeitangaben. «Innerhalb der Stufe» bleibt |
| etwaig, eventuell | allfällig | K | H | nur in Hilfetexten |
| Anruf | Anruf, Telefon | K | H | |
| Bestenliste | Rangliste | E | – | |
| Elfmeter, Tor | Penalty, Goal | K | H | das Tor im Zeitrennen bleibt «Tor» |
| das Match | der Match | P | H | kommt im 1v1 oft vor: «Du gewinnst den Match!», «hat den Match verlassen» |
| Pokal | Pokal, Cup | K | H | |
| Urlaub | Ferien | P | – | |
| Abendessen | Nachtessen | K | H | |
| grillen | grillieren | K | H | |
| Müll | Abfall | E | – | |
| Hausmeister | Abwart, Hauswart | K | H | |
| Änderung (Adresse) | Mutation | K | H | in der Oberfläche immer «Änderung» |
| Postfach | Postfach | – | – | bleibt |
| E-Mail (die) | das E-Mail, das Mail | E | – | «die E-Mail» ist auch richtig, einheitlich bleiben. Ist die Adresse gemeint, «E-Mail-Adresse» schreiben, dann stellt sich die Frage nicht |
| Januar | Januar | – | – | bleibt, «Jänner» ist österreichisch |

## 5. Muster aus dem Spiel

| Deutsch | Deutsch (Schweiz) |
|---|---|
| Schließen | Schliessen |
| Kurz auf den Standstreifen und zurück | Kurz auf den Pannenstreifen und zurück |
| Standstreifen-König | Pannenstreifen-König |
| Dicht hinter den LKW, dann raus | Dicht hinter den Lastwagen, dann raus |
| Dein persönliches Kennzeichen | Dein persönliches Nummernschild |
| Weißer Rennhelm | Weisser Rennhelm |
| Hier geht kein Sticker: Scheiben, Leuchten, Reifen und Kennzeichen sind geschützt. | Hier geht kein Sticker: Scheiben, Leuchten, Pneus und Nummernschild sind geschützt. |
| Zum Aufkleben „Platzieren“ wählen. | Zum Aufkleben «Platzieren» wählen. |
| Erlaubt sind Buchstaben, Zahlen, Leerzeichen | Erlaubt sind Buchstaben, Zahlen, Leerschläge |
| Du gewinnst das Match! | Du gewinnst den Match! |
| Schaffst du mehrere innerhalb von 4 Sekunden | Schaffst du mehrere innert 4 Sekunden |
| Dir fehlen 1.500 Münzen. | Dir fehlen 1’500 Münzen. |
| 4,5 km | 4.5 km |

## 6. Was nicht künstlich verändert wird

- **Namen und Marken:** Highway Overdose, Nitro, Battle Pass, XP, Boost, Tuning, Showroom, 1v1, Automarken, Modellnamen, Fahrernamen.
- **Die deutsche Autobahn im Spiel:** Ortsnamen, Autobahnnummern und Schilder der Strecke, deutsche und österreichische Kennzeichen und ihre Beschriftung. Sie gehören zur Spielwelt.
- **Codes, IDs, Versionsnummern, Rechtstexte und Angaben von Zahlungsanbietern.**
- **Normale deutsche Wörter**, die in der Schweiz genauso üblich sind: Auto, Ausfahrt, Spur, Leitplanke, Baustelle, Stau, Rettungsgasse, Drängler, Lichthupe, Kolonne, Blitzer, Polizei, Unfall, Felge, Lack, Auspuff, Münzen, Guthaben, Kaufen, Einstellungen, Passwort, Speichern.
- **Satzbau und Ton:** Sätze, die schon passen, bleiben Wort für Wort gleich. Ein Text braucht keinen Helvetismus, um schweizerisch zu sein.
- **Kein Dialekt** in `de-CH`: kein Grüezi, Töff, Znüni, Chlapf, luege. Dafür gibt es «Schwiizerdütsch (Aargau)».
- **Keine veralteten oder rein amtlichen Wörter**, wo ein normales reicht: nicht Automobilist, Motorfahrzeug, Natel, bis anhin.
- **Eindeutige Kauf- und Kontotexte** nicht umformulieren, nur ß, Zahlen und Anführungszeichen anpassen.

## 7. Offene Punkte

| Punkt | Entscheid | Sicherheit |
|---|---|---|
| Nummernschild oder Kontrollschild | Nummernschild, weil im Alltag geläufiger | wahrscheinlich |
| Pneu oder Reifen in engen Feldern | Pneu | sicher verständlich |
| Prozent mit oder ohne Abstand | ohne, nach CLDR | Festlegung |
| Euro als «EUR 4.99» oder «€ 4.99» | EUR, so liefert es `de-CH` | Festlegung |
| Rangliste statt Bestenliste | Rangliste | wahrscheinlich |
| Reifenqualm neben Pneu | Name des Effekts bleibt | Festlegung |

## 8. Quellen

Alle hier genannten Seiten wurden für diesen Leitfaden geöffnet.

| Quelle | Wofür |
|---|---|
| Unicode CLDR, `de_CH.xml` in den Ständen 45, 48 und aktuell (github.com/unicode-org/cldr) | Dezimalpunkt, Apostroph, Währungs- und Prozentmuster |
| CLDR 48, Versionshinweise: https://cldr.unicode.org/downloads/cldr-48 | Wechsel des Tausenderzeichens für `de_CH` |
| Node 26 mit CLDR 48, eigene Probe | tatsächliche Ausgabe der Formate |
| Bundeskanzlei, Schreibweisungen, 2. Auflage 2013, korrigierte Ausgabe 2015: https://kr-geschaefte.zug.ch/dokumente/11187/3468-2-17179_Beilage2-Schreibweisungen-Bund.pdf | Randziffern 201–203, 512–514, 543–546, 557 |
| Wikipedia, Schreibweise von Zahlen: https://de.wikipedia.org/wiki/Schreibweise_von_Zahlen | Gebrauch in der Schweiz |
| Wikipedia, Liste von Helvetismen: https://de.wikipedia.org/wiki/Liste_von_Helvetismen | Wortliste, Zeichen H |
| Wikipedia, Seitenstreifen: https://de.wikipedia.org/wiki/Seitenstreifen | Pannenstreifen |

Nicht geprüft: Duden «Schweizerhochdeutsch» und das Variantenwörterbuch. Wörter ohne Beleg beruhen auf allgemeiner Sprachkenntnis.
