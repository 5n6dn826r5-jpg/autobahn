# HIGHWAY OVERDOSE – Marke

Logo, Symbol und App-Icon des Spiels. Das Spiel selbst nutzt nur `brand/logo.svg`, `brand/og-image.png` und `icons/ho-*`.
Dieser Ordner ist die Ablage für alles andere (Druck, Stores, Social Media, Werbung).

## Logo
- Konzept: **A – Motorsport** (B und C liegen in `konzepte/` nur als Vorschau).
- Aufbau: HIGHWAY (kleiner, weiter gesperrt, Silber) über OVERDOSE (groß, breit, nach vorn geneigt, Weiß).
- Markensymbol: das erste **O** ist ein Drehzahlmesser – roter Drehzahlbereich im Ring, Skalenstriche als feine
  Aussparungen an der Innenkante, schlanker roter Zeiger nahe dem Maximum. Ohne Schriftzug als Symbol und App-Icon nutzbar.
- Alle Dateien sind echte Vektorpfade (Schrift in Pfade umgewandelt, keine eingebetteten Bilder).

| Datei | Wofür |
|---|---|
| `logo/highway-overdose-zweizeilig-dunkel.svg` | Hauptlogo auf dunklem Grund (Weiß, Silber, Rot) |
| `logo/highway-overdose-zweizeilig-hell.svg` | auf hellem Grund (Schwarz, Anthrazit, Rot) |
| `logo/…-weiss.svg`, `logo/…-schwarz.svg` | einfarbig |
| `logo/highway-overdose-einzeilig-*.svg` | horizontale Variante |
| `png/*-1200.png` | transparente PNGs |
| `png/*-dunkel-4096.png` | hochauflösend, 4096 px breit, transparent |
| `symbol/symbol-*.svg` | Drehzahlmesser-O allein (farbig, hell, weiß, schwarz, klein ohne Skalenstriche) |
| `app-icon/app-icon.svg` | App-Icon 1024, Symbol in der sicheren Mitte (iOS 824 px) |
| `app-icon/app-icon-maskable.svg` | Android „maskable“, Symbol im 80-%-Kreis |
| `app-icon/app-icon-klein.svg` | für 16–48 px: ohne Skalenstriche, größer |
| `app-icon/icon-*.png` | 1024, 512, 192, 180 (Apple Touch), 152, 144, 96, 48, 32, 16 – deckend, ohne Alpha, ohne eingebaute Rundung |
| `app-icon/icon-maskable-*.png`, `favicon.ico` | Android/PWA und Browser |

Bearbeitbare Quelle: `quelle/final.py` (Werte oben ändern, dann `python3 final.py <ziel>`), Hilfsfunktionen in `quelle/logo.py`.
Benötigt: Python mit fontTools, skia-pathops, uharfbuzz, rsvg-convert, Pillow. Die Schriftdateien (siehe unten) neben `quelle/fonts/` legen.

## Farben
| Name | Hex | Einsatz |
|---|---|---|
| Tiefschwarz | `#090A0D` | Startbild, Hintergrund, Abdunklung, App-Icon |
| Anthrazit | `#17191E` | Menüflächen, Karten, Dialoge (hell: `#22252C`) |
| Weiß | `#FFFFFF` | Haupttexte, Punktestand, wichtige Werte, OVERDOSE |
| Silber | `#D9DDE3` | Beschriftungen, Nebenwerte, Trennlinien, HIGHWAY |
| Racing Red | `#FF2438` | Drehzahlbereich, aktive Auswahl, wichtigste Aktion |
| Münzgold | `#F2C230` | nur Münzen und Belohnungen (Funktionsfarbe) |

Wiederkehrende Form: Flächen mit angeschnittenen Ecken in der Neigung der Schrift (13°), rote Kante/Markierung für die aktive Auswahl.
Alle Werte stehen zentral in `style.css` unter `:root` (`--ho-…`).

## Schriften
| Schrift | Wo | Lizenz |
|---|---|---|
| Archivo (Expanded Black Italic, Expanded SemiBold Italic; aus der variablen Archivo-Italic, wdth 125) | nur im Logo, in Pfade umgewandelt und verändert (Drehzahlmesser-O) | SIL Open Font License 1.1 – kommerzielle Nutzung erlaubt, Schrift selbst nicht verkaufen |
| Barlow Condensed (600/700, normal und kursiv) | Überschriften, Zahlen, Knöpfe im Spiel | SIL Open Font License 1.1 (`fonts/OFL-LICENSE.txt`) |
| Barlow (500/600) | längere Texte im Spiel | SIL Open Font License 1.1 |

Quelle der Schriften: github.com/google/fonts (ofl/archivo, ofl/barlowcondensed, ofl/barlow).
Hinweis: Eine Markenrecherche (DPMA/EUIPO) für den Namen und das Logo ist damit nicht ersetzt.
