# Weltweites Kennzeichensystem – Fortschritt

Auftrag vom 16.12.2026: Jedes Land bekommt sein eigenes Kennzeichen (Design, Maße, Schrift, Eingaberegeln), Vorder- und Heckschild, Zufallsgenerator, Speicherung je Auto. Diese Datei wird nach jedem fertigen Land aktualisiert (Prüfliste unten: `python3 tools/plates_progress.py`).

## Nächster Arbeitsschritt
**Nutzerauftrag 16.12.2026 20:49:** Kennzeichen-Grundstand fertigstellen, NICHT veröffentlichen, danach direkt das Fahrerprofil (docs/PROFIL-FORTSCHRITT.md) umsetzen; erst dann beides zusammen pushen.

Stand Kennzeichen (lokal, nicht gepusht):
- Fertig gebaut: `src/platedraw.js` (Engine), `src/platecore.js` (Regeln, Zufall, Migration, Online-Schlüssel), `src/plateui.js` (Menü mit Ländersuche, Favoriten, Zuletzt, Vorschau vorn/hinten), Schilder in echter Größe vorn+hinten am Auto (`cars.js`, Lage aus `glbcar.js plateSpots`).
- Profile: DE, NL, CH, LI, TR, AT, GB (`data/plates/*.json`, AT/TR/GB über `tools/plates_build_tr_at_gb.py`).
- Offen: ui.js-Seite „plate“ auf plateui umstellen, CSS, Test; danach US (51), JP, AE, dann alle übrigen Länder nach Kontinenten.
- Hinweis aus dem Profil-Auftrag: Ein persönliches Kennzeichen gilt für alle eigenen Autos (ersetzt die Kennzeichen je Auto; alte je-Auto-Kennzeichen werden gesichert und beim Einrichten zur Auswahl angeboten).

## Sicherung (vor Beginn, 16.12.2026 20:24)
- Git-Zweig `sicherung-vor-kennzeichen` (Stand 949beaf), auch auf GitHub.
- `/home/claude/backups/highway-overdose-vor-kennzeichen-20261216-202403.bundle` (geprüft: „is okay“) und `.tar.gz` – außerhalb des Spielordners.

## Analyse des bisherigen Systems
- `src/plates.js`: nur deutsches Layout (520 × 110, FE-ähnlich mit Barlow Condensed), Länderkennung im blauen Streifen für 32 Länder, Rest bleibt deutsch.
- Datenform: `{ country: 'D', code, letters, number }`. Gespeichert als Profil-Kennzeichen (`save.plate`) und je Auto (`tuning[auto].plate`, eigenes Kennzeichen für 500 CR, `plateBought`).
- Online: `plateKey = Land|Kürzel|Buchstaben|Zahl` ist eindeutig (Tabelle `autobahn_players`). Für deutsche Kennzeichen muss der Schlüssel gleich bleiben, sonst verlieren Spieler ihr reserviertes Kennzeichen.
- Darstellung am Auto: eine Fläche 0,512 × 0,114 m am Heck (`cars.js attachPlate`), Canvas 512 × 114. Kein Frontkennzeichen. Die Blender-Modelle haben eine eigene weiße Kennzeichenfläche (Material `plate`) vorn und hinten.
- Verkehr: zufällige deutsche Kennzeichen aus den Städten der Ausfahrten (bleibt so, die Strecke liegt im Ruhrgebiet).
- Deutsche Ortskürzel: vorhandene Liste aus „german-license-plate-prefixes“ (CC BY 3.0).

## Werkzeuge, Skills und Recherche (16.12.2026)
Installierte Skills: threejs-scene-setup, threejs-materials-lighting (Texturen, sRGB), game-ui-ux (Menü), impeccable/frontend-design (Gestaltung). Ein Kennzeichen-Skill existiert nicht; GitHub-Suche ergab nur Generatoren für einzelne Länder (CN, KR, IR, VN; Python, nicht übertragbar). Eigene Werkzeuge entstehen in `tools/plates_*.py` und `src/plate*.js`.

Verwendete freie Bausteine (Lizenz geprüft):
| Baustein | Quelle | Lizenz | Zweck |
|---|---|---|---|
| GL-Nummernschild Mtl/Eng | github.com/Gutenberg-Labo/GL-Nummernschild | frei, auch kommerziell | FE-Schrift (DE und Länder mit FE-Schrift) |
| D-DIN | npm typeface-d-din (Datto) | OFL 1.1 | DIN-1451-ähnliche Schilder |
| Noto Sans JP/KR/SC, Noto Kufi Arabic, Noto Sans Thai | npm @fontsource | OFL 1.1 | Japanisch, Koreanisch, Chinesisch, Arabisch, Thai (nur benötigte Zeichen) |
| flag-icons | npm flag-icons (lipis) | MIT | Flaggen im Menü und auf Schildern |
| coat-of-arms | npm coat-of-arms | MIT, Wappen je Datei (meist gemeinfrei, teils CC BY-SA, siehe NOTICE) | Staatswappen (z. B. FL) |
| ch-canton-symbols | npm (NZZ) | CC BY-SA 4.0 | 26 Kantonswappen |
| i18n-iso-countries, countries-list | npm | MIT | Länderliste, deutsche Namen, Kontinente |

Nicht erreichbar aus der Arbeitsumgebung: Wikimedia/Wikipedia per Download (nur als Text lesbar). Kostenpflichtige Schriften (Charles Wright UK, Kenteken NL u. a.) werden nicht verwendet; dort steht eine freie, ähnliche Schrift und der Vermerk „Schrift angenähert“.

## Architektur
- `data/plates/index.json`: alle 250 Einträge (ISO 3166-1 + Kosovo) mit deutschem Namen, Kfz-Kennung, Kontinent, Status.
- `data/plates/<ISO>.json`: Länderprofil (Maße vorn/hinten, Farben, Schrift, Aufbau, Felder, Formate, Regionen). Wird erst geladen, wenn das Land gewählt wird.
- `src/platecore.js`: Profile laden, Eingabe prüfen, Zufall, Text, Migration alter Kennzeichen (gemeinsame Regeln für Eingabe und Zufall).
- `src/platedraw.js`: Zeichen-Engine (Canvas, eine Textur je Schild, Zwischenspeicher, kein Neuzeichnen pro Frame).
- Am Auto: Schildfläche in echter Größe (mm), Frontschild an der vorderen Kennzeichenfläche des Modells, Halter dunkel statt weiß.

## Länder-Prüfliste
<!-- TABELLE -->
**Stand:** 7 von 228 Ländern/Gebieten mit eigenem System fertig, 0 als unvollständig markiert. 22 Gebiete nutzen fremde oder keine Kennzeichen.

Zeichen: ✓ erledigt · ~ teilweise · – offen. Ein Land ist erst fertig, wenn Design, Regeln, Maße und Darstellung geprüft sind.


### Europa (54)

| ISO | Kennung | Land | Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AL | AL | Albanien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AD | AND | Andorra | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BY | BY | Belarus | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BE | B | Belgien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BA | BIH | Bosnien und Herzegowina | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BG | BG | Bulgarien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| DE | D | Deutschland | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ | **fertig** – Plaketten vereinfacht |
| DK | DK | Dänemark | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| EE | EST | Estland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| FI | FIN | Finnland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| FR | F | Frankreich | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| FO | FO | Färöer | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GI | GBZ | Gibraltar | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GR | GR | Griechenland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GG | GBG | Guernsey | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IM | GBM | Insel Man | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IE | IRL | Irland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IS | IS | Island | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IT | I | Italien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| JE | GBJ | Jersey | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| XK | RKS | Kosovo | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| HR | HR | Kroatien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LV | LV | Lettland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LI | FL | Liechtenstein | ✓ | ✓ | ✓ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **fertig** – Schrift angenähert |
| LT | LT | Litauen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LU | L | Luxemburg | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MT | M | Malta | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MD | MD | Moldawien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MC | MC | Monaco | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ME | MNE | Montenegro | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NL | NL | Niederlande | ✓ | ✓ | ✓ | ~ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **fertig** – Schrift angenähert; Aufteilung 340 × 210 nicht belegt |
| MK | NMK | Nordmazedonien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NO | N | Norwegen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PL | PL | Polen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PT | P | Portugal | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| RO | RO | Rumänien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| RU | RUS | Russische Föderation | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SM | RSM | San Marino | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SE | S | Schweden | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CH | CH | Schweiz | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **fertig** – Schrift angenähert; kantonale Höchststellen nicht einzeln belegt |
| RS | SRB | Serbien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SK | SK | Slowakei | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SI | SLO | Slowenien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ES | E | Spanien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SJ | – | Svalbard und Jan Mayen | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von NO |
| CZ | CZ | Tschechische Republik | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TR | TR | Türkei | ✓ | ✓ | ✓ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **fertig** – Schrift angenähert |
| UA | UA | Ukraine | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| HU | H | Ungarn | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| VA | V | Vatikanstadt | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GB | UK | Vereinigtes Königreich | ✓ | ✓ | ✓ | ~ | ✓ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | **fertig** – Schrift angenähert; Nordirland offen |
| CY | CY | Zypern | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AX | AX | Åland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AT | A | Österreich | ✓ | ✓ | ✓ | ~ | ✓ | ✓ | ~ | ✓ | ✓ | ✓ | ✓ | ✓ | **fertig** – Landeswappen vereinfacht, Schrift angenähert |

### Asien (51)

| ISO | Kennung | Land | Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AF | AFG | Afghanistan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AM | AM | Armenien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AZ | AZ | Aserbaidschan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BH | BRN | Bahrain | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BD | BD | Bangladesch | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BT | – | Bhutan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IO | – | Britisches Territorium im Indischen Ozean | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
| BN | BRU | Brunei Darussalam | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CN | – | China | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GE | GE | Georgien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| HK | HK | Hongkong | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IN | IND | Indien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ID | RI | Indonesien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IQ | IRQ | Irak | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IR | IR | Iran | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| IL | IL | Israel | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| JP | J | Japan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| YE | YAR | Jemen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| JO | HKJ | Jordanien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KH | KH | Kambodscha | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KZ | KZ | Kasachstan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| QA | Q | Katar | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KG | KG | Kirgisistan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CC | – | Kokosinseln | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von AU |
| KW | KWT | Kuwait | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LA | LAO | Laos | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LB | RL | Libanon | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MO | – | Macao | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MY | MAL | Malaysia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MV | MV | Malediven | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MN | MGL | Mongolei | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MM | MYA | Myanmar | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NP | NEP | Nepal | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KP | – | Nordkorea | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| OM | OM | Oman | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PK | PK | Pakistan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PH | RP | Philippinen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SA | KSA | Saudi-Arabien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SG | SGP | Singapur | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LK | CL | Sri Lanka | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PS | – | Staat Palästina | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SY | SYR | Syrien, Arabische Republik | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KR | ROK | Südkorea | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TJ | TJ | Tadschikistan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TW | RC | Taiwan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TH | T | Thailand | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TM | TM | Turkmenistan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| UZ | UZ | Usbekistan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AE | UAE | Vereinigte Arabische Emirate | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| VN | VN | Vietnam | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CX | – | Weihnachtsinsel | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von AU |

### Afrika (58)

| ISO | Kennung | Land | Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| DZ | DZ | Algerien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AO | – | Angola | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BJ | DY | Benin | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BW | BW | Botswana | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BF | BF | Burkina Faso | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BI | RU | Burundi | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| DJ | – | Dschibuti | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CI | CI | Elfenbeinküste | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ER | ER | Eritrea | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SZ | SD | Eswatini | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GA | G | Gabun | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GM | WAG | Gambia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GH | GH | Ghana | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GN | RG | Guinea | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GW | – | Guinea-Bissau | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CM | CAM | Kamerun | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CV | – | Kap Verde | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KE | EAK | Kenia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KM | – | Komoren | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CD | CGO | Kongo | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LS | LS | Lesotho | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LR | LB | Liberia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LY | LAR | Libyen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MG | RM | Madagaskar | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MW | MW | Malawi | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ML | RMM | Mali | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MA | MA | Marokko | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MR | RIM | Mauretanien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MU | MS | Mauritius | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| YT | – | Mayotte | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| MZ | MOC | Mosambik | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NA | NAM | Namibia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NE | RN | Niger | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NG | WAN | Nigeria | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CG | RCB | Republik Kongo | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| RW | RWA | Ruanda | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| RE | – | Réunion | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| ZM | Z | Sambia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SN | SN | Senegal | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SC | SY | Seychellen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SL | WAL | Sierra Leone | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ZW | ZW | Simbabwe | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SO | SO | Somalia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SH | – | St. Helena | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SD | SUD | Sudan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ST | – | São Tomé und Príncipe | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ZA | ZA | Südafrika | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SS | – | Südsudan | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TZ | EAT | Tansania, Vereinigte Republik | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TG | TG | Togo | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TD | TCH | Tschad | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TN | TN | Tunesien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| UG | EAU | Uganda | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| EH | – | Westsahara | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von MA |
| CF | RCA | Zentralafrikanische Republik | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| EG | EG | Ägypten | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GQ | – | Äquatorialguinea | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| ET | ETH | Äthiopien | – | – | – | – | – | – | – | – | – | – | – | – | offen |

### Nordamerika (41)

| ISO | Kennung | Land | Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| VI | – | Amerikanische Jungferninseln | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AI | AXA | Anguilla | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AG | – | Antigua und Barbuda | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AW | – | Aruba | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BS | BS | Bahamas | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BB | BDS | Barbados | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BZ | BH | Belize | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BM | – | Bermuda | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BQ | – | Bonaire | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| VG | BVI | Britische Jungferninseln | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CR | CR | Costa Rica | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CW | – | Curaçao | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| DM | WD | Dominica | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| DO | DOM | Dominikanische Republik | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SV | ES | El Salvador | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GD | WG | Grenada | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GL | KN | Grönland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GP | – | Guadeloupe | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| GT | GCA | Guatemala | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| HT | RH | Haiti | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| HN | HN | Honduras | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| JM | JA | Jamaika | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KY | – | Kaimaninseln | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CA | CDN | Kanada | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CU | CU | Kuba | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MQ | – | Martinique | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| MX | MEX | Mexiko | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MS | – | Montserrat | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NI | NIC | Nicaragua | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PA | PA | Panama | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PR | – | Puerto Rico | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BL | – | Saint-Barthélemy | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| MF | – | Saint-Martin | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| PM | – | Saint-Pierre und Miquelon | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| SX | – | Sint Maarten | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KN | – | St. Kitts und Nevis | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| LC | WL | St. Lucia | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| VC | WV | St. Vincent und die Grenadinen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TT | TT | Trinidad und Tobago | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TC | – | Turks- und Caicosinseln | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| US | USA | Vereinigte Staaten von Amerika | – | – | – | – | – | – | – | – | – | – | – | – | offen |

### Südamerika (14)

| ISO | Kennung | Land | Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AR | RA | Argentinien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BO | BOL | Bolivien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| BR | BR | Brasilien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CL | RCH | Chile | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| EC | EC | Ecuador | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| FK | – | Falklandinseln | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GF | – | Französisch-Guayana | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von FR |
| GY | GUY | Guyana | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CO | CO | Kolumbien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PY | PY | Paraguay | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PE | PE | Peru | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| SR | SME | Suriname | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| UY | ROU | Uruguay | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| VE | YV | Venezuela | – | – | – | – | – | – | – | – | – | – | – | – | offen |

### Ozeanien (27)

| ISO | Kennung | Land | Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AS | – | Amerikanisch-Samoa | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| AU | AUS | Australien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| CK | – | Cookinseln | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| FJ | FJI | Fidschi | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PF | – | Französisch-Polynesien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| GU | – | Guam | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| KI | – | Kiribati | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| MH | – | Marshallinseln | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| FM | – | Mikronesien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NR | NAU | Nauru | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NC | – | Neukaledonien | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NZ | NZ | Neuseeland | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NU | – | Niue | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| NF | – | Norfolkinsel | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von AU |
| MP | – | Nördliche Marianen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TL | – | Osttimor | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PW | – | Palau | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PG | PNG | Papua-Neuguinea | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| PN | – | Pitcairninseln | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
| SB | – | Salomonen | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| WS | WS | Samoa | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TK | – | Tokelau | – | – | – | – | – | – | – | – | – | – | – | – | nutzt Kennzeichen von NZ |
| TO | TO | Tonga | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| TV | – | Tuvalu | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| UM | – | United States Minor Outlying Islands | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
| VU | – | Vanuatu | – | – | – | – | – | – | – | – | – | – | – | – | offen |
| WF | – | Wallis und Futuna | – | – | – | – | – | – | – | – | – | – | – | – | offen |

### Antarktis (5)

| ISO | Kennung | Land | Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AQ | – | Antarktis | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
| BV | – | Bouvetinsel | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
| TF | – | Französische Süd- und Antarktisgebiete | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
| HM | – | Heard und McDonaldinseln | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
| GS | – | Südgeorgien und die Südlichen Sandwichinseln | – | – | – | – | – | – | – | – | – | – | – | – | keine zivilen Kennzeichen |
<!-- /TABELLE -->
