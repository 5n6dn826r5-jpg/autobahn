# HIGHWAY OVERDOSE – Battle Pass, Saison 1: „RUHRPOTT NIGHTS“

Konzept zur Umsetzung durch Claude Code. Stand: 17.12.2026. Noch nichts davon ist im Spiel.

---

## 1. Überblick

| Punkt | Festlegung |
|---|---|
| Name | Saison 1 – RUHRPOTT NIGHTS |
| Dauer | 8 Wochen (56 Tage), Ende fest mit Datum und Uhrzeit (Serverzeit, Supabase) |
| Stufen | 50, jede Stufe hat eine Gratis- und eine Premium-Belohnung |
| XP für 50 Stufen | 52.000 XP |
| Premium | später Kauf über Google Play / App Store; bis dahin per Geschenkcode oder Freischaltung in Supabase |
| Regel | Alle Pass-Belohnungen sind **nicht im Shop kaufbar**. Wer Premium später kauft, bekommt alle bereits erreichten Premium-Stufen sofort. |

---

## 2. XP-Quellen

### 2.1 Fahren (in jeder Runde, Klassisch und 1v1)

| Aktion | XP |
|---|---|
| 1 km gefahren | 6 |
| Knapp überholt / Haarscharf | 2 / 4 |
| Polizei abgehängt | 40 |
| Event abgeschlossen (Stauende, Baustelle, Tunnel …) | 15 |
| Rettungsgasse gebildet | 25 |
| 1v1-Match gewonnen / verloren | 150 / 50 |

Geisterfahrer-Modus: gleiche Werte, km zählen ×1,5, weil Runden dort kürzer sind.

### 2.2 Missionen

- **Täglich:** 3 Missionen, zufällig aus der Liste unten, um 04:00 Uhr neu. Je 100–200 XP.
- **Wöchentlich:** 5 Missionen, montags 04:00 Uhr neu. Je 350–650 XP.
- Eine Mission darf pro Tag einmal getauscht werden (gratis).

### 2.3 Rechnung: Stufe 50 knapp vor Saisonende

**Stufenkurve:**

| Stufen | XP pro Stufe | XP im Bereich |
|---|---|---|
| 1–10 | 800 | 8.000 |
| 11–30 | 1.000 | 20.000 |
| 31–50 | 1.200 | 24.000 |
| **Gesamt** | | **52.000** |

**Annahme „normaler Spieler“:** spielt an 6 von 7 Tagen je 20–30 Minuten (Mittel 25 min, davon ca. 18 min reine Fahrzeit). Er erledigt im Schnitt 2,5 von 3 Tagesmissionen und 4 von 5 Wochenmissionen.

| Quelle | Rechnung | XP pro Spieltag |
|---|---|---|
| Fahrstrecke | ca. 40 km × 6 | 240 |
| Knappe Überholungen | ca. 40 × 2 | 80 |
| Polizei abgehängt | ca. 1 × 40 | 40 |
| Events | ca. 3 × 15 | 45 |
| 1v1 (gelegentlich) | Durchschnitt | 25 |
| Tagesmissionen | 2,5 × 150 | 375 |
| Wochenmissionen | 4 × 500 = 2.000 pro Woche ÷ 6 Spieltage | 333 |
| **Summe** | | **≈ 1.140** |

- Spieltage bis Stufe 50: 52.000 ÷ 1.140 ≈ **45,6 Spieltage**.
- Bei 6 Spieltagen pro Woche sind das 45,6 ÷ 6 ≈ 7,6 Wochen, also etwa **Tag 53 von 56**. Das ist knapp vor Saisonende, mit 3 Tagen Puffer.
- Wer 30 min täglich spielt (≈ +15 % Fahr-XP), ist etwa an Tag 50 fertig. Wer 20 min spielt, kommt mit allen Missionen noch auf etwa Tag 55.
- Vielspieler sind früher fertig. Nach Stufe 50 gibt es pro weitere 2.000 XP eine „Bonus-Kiste“ (5.000 CR), ohne Ende.

Im Code alle Zahlen in eine Konfig-Datei (`src/pass-config.js`), damit sie leicht änderbar sind.

---

## 3. Missionen

### 3.1 Tägliche Missionen (Pool: 24, je Tag 3 zufällig)

| # | Mission | XP |
|---|---|---|
| T1 | Fahre 15 km | 120 |
| T2 | Fahre 30 km insgesamt | 180 |
| T3 | Überhole 25× knapp | 120 |
| T4 | Schaffe 5× „Haarscharf“ | 150 |
| T5 | Hänge 1× die Polizei ab | 150 |
| T6 | Fahre eine Runde über 3 km | 130 |
| T7 | Erreiche einen Multiplikator von ×4 | 140 |
| T8 | Nutze 3× Nitro | 100 |
| T9 | Fahre 2 km ohne Spurwechsel-Fehler (kein Crash) in einer Runde | 120 |
| T10 | Fahre durch 3 Ausfahrten-Städte in einer Runde | 150 |
| T11 | Schließe 2 Events ab | 140 |
| T12 | Bilde 1× eine Rettungsgasse | 150 |
| T13 | Fahre durch einen Tunnel | 110 |
| T14 | Erreiche 250 km/h | 120 |
| T15 | Sammle 20.000 Punkte in einer Runde | 160 |
| T16 | Überhole 3 LKW im Windschatten | 130 |
| T17 | Weiche 2 Dränglern aus | 140 |
| T18 | Fahre 3 Runden mit einem anderen Auto als gestern | 100 |
| T19 | Fahre 1 km im Geisterfahrer-Modus | 150 |
| T20 | Spiele ein 1v1-Match | 150 |
| T21 | Mach 3 „Rechts überholt“ | 120 |
| T22 | Meistere eine Baustelle ohne Crash | 120 |
| T23 | Lass dich 1× blitzen | 100 |
| T24 | Sammle 3.000 CR an einem Tag | 140 |

### 3.2 Wöchentliche Missionen (Pool: 18, je Woche 5 zufällig)

| # | Mission | XP |
|---|---|---|
| W1 | Fahre 200 km | 600 |
| W2 | Überhole 250× knapp | 500 |
| W3 | Hänge 7× die Polizei ab | 600 |
| W4 | Schließe 20 Events ab | 550 |
| W5 | Gewinne 3 1v1-Matches | 650 |
| W6 | Fahre an 5 verschiedenen Tagen | 450 |
| W7 | Erreiche 3× einen Multiplikator von ×6 | 500 |
| W8 | Fahre eine Runde über 10 km | 600 |
| W9 | Bilde 5× eine Rettungsgasse | 450 |
| W10 | Fahre 5 Tunnel durch | 400 |
| W11 | Sammle 150.000 Punkte insgesamt | 500 |
| W12 | Erledige 12 Tagesmissionen | 550 |
| W13 | Fahre 5 Runden über 300 km/h | 450 |
| W14 | Fahre mit 4 verschiedenen Autos je 10 km | 400 |
| W15 | Überstehe 3× Unwetter | 450 |
| W16 | Passiere 10 Schwertransporte | 400 |
| W17 | Hänge die Polizei 2× in einer Runde ab | 650 |
| W18 | Kaufe oder montiere ein Optik-Teil | 350 |

Missionen, die ein gesperrtes Event brauchen (z. B. Unwetter erst ab 300 km), kommen nur, wenn das Event freigeschaltet ist.

---

## 4. Pass-Autos

### 4.1 Namen (fiktiv, im Stil der bestehenden Marken)

| Spur | Marke | Vorschlag Modellname | Vorbild |
|---|---|---|---|
| Gratis | Takumi | **Takumi Raijin GR4** | Toyota GR Yaris |
| Gratis | Kronwerk (KRP) | **Kronwerk K2 Furor** | BMW M2 G87 (CS) |
| Gratis | Vortex (VRS) | **Vortex Q8 Titan** | Audi RS Q8 performance |
| Premium | Kaizen (KRD) | **Kaizen Hayate S15** | Nissan Silvia S15 |
| Premium | Kronwerk | **Kronwerk K1 Legende** (Klassiker) | BMW M1 E26 |
| Premium | Falkenstein (FSP) | **Falkenstein Albatros Schwarzserie** (Flügeltüren) | Mercedes SLS AMG Black Series |
| Premium | Rossanti | **Rossanti Incendio** (Klassiker) | Ferrari F40 |
| Premium | **NEU: Calder** (England) | **Calder Sabre 750** | McLaren 750S |
| Premium | Rossanti | **Rossanti Fulmine** (Stufe 40) | Ferrari SF90 Stradale |
| Premium | Torvelli | **Torvelli Tempesta** (Stufe 50, Hauptpreis) | Lamborghini Revuelto |

### 4.2 Neue Marke: Calder (England)

- **Name:** Calder Automotive, Kürzel **CDR**. Ein schottisch-britischer Familienname wie beim Vorbild, kurz und schnell gesprochen.
- **Herkunft im Spiel:** „Surrey, England“.
- **Logo-Idee:** Ein schräger, nach rechts steigender Bogen mit spitzem Ende als dezente Anspielung auf den „Speedmark“-Schwung des Vorbilds. Darunter steht ein schmaler, weit gesperrter Schriftzug CALDER. Im Spiel in Silber auf Anthrazit; als Akzent ein Papaya-Ton, nur beim Bogen.
- **Bestehende Regel bleibt:** Keine echten Logos und Namen, nur Anspielungen. Die Fahrzeugmodelle baut Mert selbst in Blender.

---

## 5. Fahrleistungen (stärkste Serienversion)

| Pass-Auto | Vorbild (Version) | PS | 0–100 | Vmax |
|---|---|---|---|---|
| Takumi Raijin GR4 | Toyota GR Yaris (Facelift) | 280 | 5,5 s | 230 km/h (abger.) |
| Kronwerk K2 Furor | BMW M2 CS (G87) | 530 | 3,8 s | 302 km/h |
| Vortex Q8 Titan | Audi RS Q8 performance | 640 | 3,6 s | 305 km/h (mit Paket) |
| Kaizen Hayate S15 | Nissan Silvia S15 Spec-R | 250 | ca. 5,5 s* | 235 km/h |
| Kronwerk K1 Legende | BMW M1 E26 | 277 | 5,6 s | 262 km/h |
| Falkenstein Albatros | Mercedes SLS AMG Black Series | 631 | 3,6 s | 315 km/h (abger.) |
| Rossanti Incendio | Ferrari F40 | 478 | 4,1 s | 324 km/h |
| Calder Sabre 750 | McLaren 750S | 750 | 2,8 s | 332 km/h |
| Rossanti Fulmine | Ferrari SF90 Stradale | 1.000 | 2,5 s | 340 km/h |
| Torvelli Tempesta | Lamborghini Revuelto | 1.015 | 2,5 s | über 350 km/h |

\* Für die S15 gibt es keine offizielle Werksangabe. 5,5 s stammt aus Tests (Autocar).

**Einordnung zwischen bestehenden Autos (Spielwerte):**

| Pass-Auto | liegt etwa zwischen |
|---|---|
| Takumi Raijin GR4 | Golf (202 km/h, 10,2 s) und M3 (250 km/h, 3,5 s); spürbar schneller als der Golf, knapp unter dem M3 |
| Kaizen Hayate S15 | gleiche Klasse wie die GR4 (235 km/h), etwas langsamer beim Antritt |
| Kronwerk K1 Legende | über GR4/S15, unter dem M3 beim Antritt, aber höhere Vmax (262 km/h) |
| Kronwerk K2 Furor | zwischen GT3 RS (296) und E60 M5 (305); Antritt wie M3 |
| Vortex Q8 Titan | auf E60-Niveau (305 km/h), Antritt fast wie RS6 |
| Falkenstein Albatros | knapp über E60 (315 km/h), unter Aventador |
| Rossanti Incendio | zwischen E60 (305) und Aventador (355) |
| Calder Sabre 750 | knapp unter Aventador (332 vs. 355), gleicher Antritt (2,8 s) |
| Rossanti Fulmine | knapp unter Aventador (340), schnellerer Antritt (2,5 s) |
| Torvelli Tempesta | auf Aventador-Niveau (350+), Antritt besser; klar unter Chiron (420) und Jesko (480) |

Damit bleibt der Hauptpreis stark, ohne die Spitzenautos Chiron und Jesko zu entwerten.

---

## 6. Weitere Belohnungen (alle nicht im Shop kaufbar)

**Lackierungen (8):**

| Lackierung | Beschreibung |
|---|---|
| Chamäleon | Flip-Flop Lila → Grün, Farbe hängt vom Blickwinkel ab (Fresnel-Shader) |
| Chrom Silber | Spiegelchrom |
| Chrom Racing Red | Rotes Chrom |
| Kohle-Schwarz | Matt mit feinem Glitzer |
| Zechen-Rost | Industrie-Look: Rostflecken auf dunklem Stahl |
| Neon-Glow | Kanten leuchten nachts und im Tunnel, tags dezent |
| Polarweiß Perleffekt | Weißer Perleffekt |
| Ruhrpott Nights (Saison-Lack) | Dunkelblau mit Stadtlichter-Verlauf (warme Lichtpunkte unten, nach oben in Nachtblau) |

**Felgen (6):** Schmiede-Optik, Gold, Turbofan, Kreuzspeiche Retro, Tiefbett-Chrom, Carbon-Aero.

**Unterboden (exklusiv):** Pulsieren, Farbwechsel (Regenbogen), Polizei-Blitz (Rot/Weiß), Zechenglut (Orange flackernd), Saison-Farbe „Nachtblau“.

**Effekte:**

| Art | Varianten |
|---|---|
| Reifenqualm | Rot, Weiß-Silber, Lila |
| Bremslicht | Lauflicht, Doppelblitz |
| Auspuff | Flammen, Fehlzündungen beim Gaswegnehmen (Knall plus Flamme, nur Optik und Sound) |

**Hupen (4):** Schiffshorn (Duisburger Hafen), Zechensirene, Italo-Fanfare, Retro-Doppelhorn.

**Kennzeichen:** Saison-Rahmen „Ruhrpott Nights“, schwarzes Retro-Kennzeichen, Chrom-Rahmen.

**Spielertitel (unter dem Namen):** „Ruhrpott-Raser“, „Polizeischreck“, „Standstreifen-König“, „Tunnelratte“, „Zechenkind“, „Gelsenkirchen Legend“.

**Banner/Rahmen (Saison-Design):** Banner „Skyline Ruhrpott“, Banner „Förderturm bei Nacht“, Rahmen „Grubenlampe“, Rahmen „Ruhrpott Nights“ (animiert).

**Boosts:**

| Boost | Wirkung |
|---|---|
| XP-Boost | 2× XP für 3 Fahrten |
| Credit-Boost | 2× Credits für 3 Fahrten |
| Polizei-Puffer | Polizei erst nach 5 statt 3 knappen Überholungen, 1 Fahrt |
| Start-Multiplikator | ×1,5 zum Start, 1 Fahrt |
| Zweite Chance | 1× weiterfahren nach einem Crash |

**Credits-Pakete:** 1.000 bis 50.000 CR, steigend.

**Startanimation:** „Burnout am Start“ (Qualm, Reifenquietschen, Kamera-Schwenk).

### Boosts und faire Bestenliste (Vorschlag)

- **XP-Boost und Credit-Boost** ändern weder Punkte noch Crashs. Sie sind unbedenklich und überall erlaubt.
- **Polizei-Puffer, Start-Multiplikator und Zweite Chance** verändern Punkte oder Überleben. Eine Runde mit einem davon zählt **nicht für die Online-Bestenliste** und nicht für 1v1. Sie zählt nur für XP, Credits, Missionen und die eigene Statistik.
- Vor dem Start sieht der Spieler einen deutlichen Hinweis: „Geboostete Runde – zählt nicht für die Bestenliste“.
- Optional gibt es eine eigene Liste „Boost-Rekorde“.
- Der Server prüft das zusätzlich: `autobahn_score` nimmt Runden mit `boosted = true` nicht in `best`/`week_best` auf.

---

## 7. Stufentabelle (Gratis | Premium)

Highlights stehen auf den Stufen **10, 25, 40 und 50**. Keine Stufe ist leer.

| Stufe | Gratis | Premium |
|---|---|---|
| 1 | 1.000 CR | Spielertitel „Ruhrpott-Raser“ |
| 2 | XP-Boost | 2.000 CR |
| 3 | 1.000 CR | Hupe „Retro-Doppelhorn“ |
| 4 | Reifenqualm Weiß-Silber | Credit-Boost |
| 5 | **Takumi Raijin GR4** | **Kaizen Hayate S15** |
| 6 | 1.500 CR | Felge „Kreuzspeiche Retro“ |
| 7 | Credit-Boost | Lack „Polarweiß Perleffekt“ |
| 8 | 1.500 CR | Kennzeichen „Schwarzes Retro“ |
| 9 | Banner „Skyline Ruhrpott“ | 3.000 CR |
| **10** | **Lack „Kohle-Schwarz“** | **Kronwerk K1 Legende** + Startanimation „Burnout“ |
| 11 | 2.000 CR | Unterboden „Pulsieren“ |
| 12 | XP-Boost | Hupe „Zechensirene“ |
| 13 | 2.000 CR | Felge „Schmiede-Optik“ |
| 14 | Spielertitel „Tunnelratte“ | Credit-Boost |
| 15 | Zweite Chance | Lack „Zechen-Rost“ |
| 16 | 2.500 CR | Bremslicht „Lauflicht“ |
| 17 | Polizei-Puffer | 4.000 CR |
| 18 | **Kronwerk K2 Furor** | **Falkenstein Albatros Schwarzserie** |
| 19 | 2.500 CR | Reifenqualm Lila |
| 20 | Rahmen „Grubenlampe“ | Auspuff „Flammen“ |
| 21 | 3.000 CR | Spielertitel „Polizeischreck“ |
| 22 | Credit-Boost | Felge „Tiefbett-Chrom“ |
| 23 | 3.000 CR | Unterboden „Farbwechsel“ |
| 24 | Start-Multiplikator | 5.000 CR |
| **25** | **Vortex Q8 Titan** | **Rossanti Incendio** + Lack „Chrom Silber“ |
| 26 | 3.000 CR | Hupe „Italo-Fanfare“ |
| 27 | XP-Boost | Kennzeichen „Chrom-Rahmen“ |
| 28 | 3.500 CR | Felge „Turbofan“ |
| 29 | Hupe „Schiffshorn“ | Credit-Boost |
| 30 | Spielertitel „Zechenkind“ | **Calder Sabre 750** |
| 31 | 3.500 CR | Unterboden „Zechenglut“ |
| 32 | Zweite Chance | Lack „Chamäleon“ |
| 33 | 4.000 CR | Bremslicht „Doppelblitz“ |
| 34 | Credit-Boost | 7.500 CR |
| 35 | Banner „Förderturm bei Nacht“ | Auspuff „Fehlzündungen“ |
| 36 | 4.000 CR | Felge „Gold“ |
| 37 | Polizei-Puffer | Spielertitel „Standstreifen-König“ |
| 38 | 4.500 CR | Unterboden „Polizei-Blitz“ |
| 39 | XP-Boost | Lack „Chrom Racing Red“ |
| **40** | **Lack „Neon-Glow“** | **Rossanti Fulmine** |
| 41 | 5.000 CR | Felge „Carbon-Aero“ |
| 42 | Start-Multiplikator | 10.000 CR |
| 43 | 5.000 CR | Kennzeichen „Saison-Rahmen“ |
| 44 | Reifenqualm Rot | Credit-Boost |
| 45 | 6.000 CR | Unterboden „Nachtblau“ (Saison) |
| 46 | Zweite Chance | 15.000 CR |
| 47 | 7.500 CR | Rahmen „Ruhrpott Nights“ (animiert) |
| 48 | Credit-Boost | Lack „Ruhrpott Nights“ (Saison-Lack) |
| 49 | 10.000 CR | 25.000 CR |
| **50** | **Spielertitel „Gelsenkirchen Legend“** + 20.000 CR | **Torvelli Tempesta** (Hauptpreis) + 50.000 CR |

**Summen:**

| Spur | Autos | Credits | Sonstiges |
|---|---|---|---|
| Gratis | 3 | 96.000 CR | Lacke, Titel, Banner, Rahmen, Boosts |
| Premium | 7 | 121.500 CR | dazu alle Optik-Teile |

Im Spiel (`src/pass-config.js`, Stand 22.12.2026): gratis 96.000, Premium 127.500 Münzen.

---

## 8. Design: Battle-Pass-Bildschirm (Handy, Hochformat)

Von oben nach unten:

1. **Kopf:** „SAISON 1 · RUHRPOTT NIGHTS“ in Barlow Condensed Kursiv, rechts der Countdown „noch 23 T 14 Std“. Hintergrund ist eine dunkle Ruhrpott-Skyline mit Förderturm und Lichtpunkten.
2. **Stufe und XP-Balken:** Große Stufenzahl (z. B. „17“), daneben der Balken „640 / 1.000 XP“ in Racing Red auf Anthrazit.
3. **Stufenleiste (horizontal wischbar):**
   - Pro Stufe eine Spalte mit Nummer oben, darunter zwei Karten: **Gratis** (Anthrazit, Silberrand) und **Premium** (Schwarz, roter Rand).
   - Gesperrte Premium-Karten tragen ein Schloss.
   - Abholbare Karten pulsieren leicht; geholte Karten bekommen einen Haken.
   - Highlight-Stufen 10, 25, 40 und 50 sind breiter und zeigen das Auto.
   - Die Leiste springt beim Öffnen zur aktuellen Stufe.
4. **Knopf „PREMIUM FREISCHALTEN“:** volle Breite, Racing Red. Ist Premium aktiv, steht dort „PREMIUM AKTIV“ in Silber.
5. **Missionen:** Tabs „Täglich“ (3) und „Wöchentlich“ (5). Jede Mission hat Titel, Fortschrittsbalken und XP-Wert sowie „Tauschen“ (1× pro Tag). Darunter steht „Neue Missionen in 6 Std 12 Min“.

**Lackvorschau:**

| Lack | So soll er aussehen |
|---|---|
| Chamäleon | Lila an den zur Kamera gewandten Flächen, Grün an den Kanten (Fresnel-Mischung) |
| Neon-Glow | dunkler Grundlack; Kanten (Türlinie, Schweller, Haubenrand) leuchten. Die Stärke folgt `weather.mood.night` und `weather.tunnel` (beides existiert schon); tags nur 20 % |
| Ruhrpott Nights | Nachtblau oben, unten warmer Verlauf mit vielen kleinen orangen Lichtpunkten wie eine Stadt bei Nacht |

Die Mockups liegen als eigene Design-Seite bei (siehe Link in der Nachricht).

---

## 9. Premium-Preis

**Aktuell (Preisliste 2, 22.12.2026): 950 Diamanten**, Zielpreis 9,99 €, falls der Pass später direkt im Store verkauft wird. Maßgeblich ist `shop/katalog.json`. Die Tabelle ist das Konzept vom 17.12.2026.

| Punkt | Inhalt |
|---|---|
| Marktüblich | Ein Premium-Pass kostet bei Handyspielen meist **5–10 €** (Brawl Pass 8,99 $, Plus-Variante 12,99 $; Fortnite 800 V-Bucks). |
| Empfehlung (überholt) | 4,99 € für Saison 1, weil Spiel und Community neu sind. Optional später „Premium+“ für 9,99 € mit 10 Stufen sofort. |
| Kauf später | Google Play Billing / StoreKit. Der Server prüft den Beleg und setzt `premium = true`. |
| Bis dahin | Freischaltung per **Geschenkcode** (`tools/giftcodes.py … --pass-premium S1`, neues Reward-Feld `"pass": "S1"`). Oder Mert setzt in Supabase in der Tabelle `autobahn_pass` das Feld `premium = true` für eine Fahrer-ID. |
| Regel | Echtgeld erst mit echtem Store-Kauf. Keine Testcodes in der Produktion liegen lassen. |

---

## 10. Technische Umsetzung (für Claude Code)

**Daten**

- `src/pass-config.js`: Saison-ID, Start und Ende, Stufenkurve, XP-Werte, Missionspools und Stufentabelle. Alles als Daten, nicht im Code verstreut.
- Speicherstand: neues Feld `save.pass = { season: 'S1', xp, claimed: { free: [], prem: [] }, missions: { day, daily: [], weekly: [], swapUsed }, boosts: {} }`. Bestehende Schlüssel bleiben unverändert, `autobahn.save` bleibt.

**Server (Supabase, eigene SQL-Datei `supabase-pass.sql`)**

- Tabelle `autobahn_pass` mit den Spalten player, season, premium, xp_sync und updated_at.
- Funktionen `autobahn_pass_get` und `autobahn_pass_sync`, jeweils mit Token-Prüfung wie beim Profil.
- Premium wird nur serverseitig gesetzt: Code, Admin oder später der Store.

**Fahrzeuge und Optik**

- Pass-Autos: neue Einträge in `GLB_CARS` und `CARS` mit `pass: 'S1'`. Der Shop blendet sie aus („Nur im Battle Pass“). Die Modelle liefert Mert als GLB aus Blender.
- Neue Lacke als Erweiterung von `custom.js` (fx-Typen `chameleon`, `chrome`, `matteflake`, `rust`, `neon`, `pearl`, `season`), möglichst ohne neue Lichter (Handy-Leistung).

**Abläufe**

- Missionen hängen sich an die vorhandenen Statistik-Ereignisse (`finishRun`, `score.action`, Event-Regie `evDir.end`, Duel `matchEnd`).
- Boosts: Laufmarke `state.boosted` setzen und `pushScore` dann überspringen (siehe Kapitel 6).

**UI und Test**

- Eintrag „Pass“ in der unteren Leiste; der Bildschirm wie in Kapitel 8.
- Abschlusstest: Simulation von 56 Tagen mit dem Normalspieler-Modell. Erwartung: Stufe 50 zwischen Tag 50 und 55.
