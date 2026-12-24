# Menüdesign „Paddock“ (Spiel und Webshop)

Stand 18.12.2026, Branch `shop`, nur lokal (kein Push, keine Veröffentlichung).
Vorlage: `HO-Menues.zip` (Basis 36813a7, Build 18.12. 19:38). Die Bilder der Vorlage gelten für das Aussehen,
der aktuelle Code für Verhalten, Texte, Beträge, Produkt-IDs und Kaufwege.

## Einbindung im Spiel

| Datei | Zweck |
|---|---|
| `assets/menus/paddock.css` | Stylesheet der Vorlage, unverändert. Lädt einmal direkt nach `style.css`. |
| `assets/menus/pakete.css` | Paketkarten und Paketdetails (aus `Shop-Referenz/pakete.css`, gekapselt mit `.ho-`, Schriftpfade angepasst). Auch im Webshop (`shop/pakete.css`). |
| `assets/menus/diamanten.css` | Diamanten-Shop im Spiel, Pass-Kaufkarte, Bestätigungen; Anpassungen fürs Querformat. |
| `assets/menus/*.webp`, `diamant.svg` | 12 Kapitelbilder und Diamant der Vorlage. |
| `assets/menus/pakete/*.webp` | 5 Paketmotive (Starter, Turbo, Nitro, Overdrive, Overdose). |

- Versionierung: `tools/stamp.py` versieht die drei Stylesheets wie `style.css` mit `?v=`.
- Offline: `sw.js` legt Menübilder und Paketmotive beim Installieren ab (Cache-Name unverändert, keine Spielstände betroffen).
- iPhone-App: `tools/ios_www.sh` kopiert `assets/` vollständig. Android-App lädt das Spiel von GitHub Pages.

## Bestand (vor dem Umbau erfasst)

- Seiten (`src/ui.js`): Garage, Tuning, Kennzeichen, Battle Pass, Showroom, Aufgaben, Bestenliste, Fahrerprofil, Einstellungen, dazu Diamanten (`src/shopui.js`).
- Überlagerungen: `#loader`, `#gate`, `#title` (Start), `#modetab` (Moduswahl), `#menubar`, `#screen`, `#modal`, `#hint`, `#pause`, `#result`, `#kv`, `#ttour`, `#adminpin`; Rivalen, 1v1, Lieferung und Einführung in ihren Modulen.
- Einstiegspunkte: `#menubar [data-sheet]` (garage, aufgaben, pass, liste) plus Rivalen; Diamant-Anzeige `.dchip` (Start und Kopfzeile); „Stufen überspringen“ `#pskip` im Pass.

## Zuordnung vorher → nachher

Geändertes Markup nur an diesen Stellen, alle Handler, IDs und `data-`-Attribute bleiben:

| Stelle | Vorher | Nachher |
|---|---|---|
| Start: Rekord, Münzen, Diamanten | `#idleinfo`, `.dchip` | zusätzlich `pd-wallet`, `pd-gems`, `pd-gem`, `pd-add` |
| Kopf jeder Seite | Titel, Münzen, Diamanten, X in einer Zeile | `header.pd-wallet`: Titel und X oben, `.pd-values` (Münzen, Diamanten) darunter |
| Sichtbarkeit Kontostand im Kopf | Garage, Tuning, Pass, Diamanten | Garage, Tuning, Pass; im Diamanten-Shop zeigt die Guthabenleiste den Stand (keine doppelte Anzeige) |
| Shop: Guthaben | große Box `.dbal` | Leiste `.dhead.dwallet` (Diamanten mit „+“ zum Kaufen-Reiter, Münzen) |
| Shop: Pakete | Liste `.dpack` mit Knopf `[data-buy]` | Karten `.ho-card` (gleiche `[data-buy]`, gleiche Sperren, Preis aus Katalog bzw. Store) |
| Shop: Tauschen | `.dex` mit Knopf `[data-ex]` | ganze Zeile `.dsrow.coins[data-ex]` |
| Shop: Battle Pass | `.dex` mit `[data-skip]`, `[data-prem]` | `.dsrow.premium[data-prem]`, `.dsrow.steps[data-skip][data-cost]` |
| Paketdialog | Liste mit Stapelgrafik | Paketdetails (Motiv, Menge, Fahrer, Gesamtpreis, alle Pflichttexte), ohne Pfeile/Punkte, weil der Dialog kein Paket wechselt |
| Bestätigungen | `.gift.dconf` | zusätzlich `coins`, `steps`, `premium` (Kopfbild); „zu wenig“ als Tabelle |
| Pass-Knopf | `#pskip.pskip` | zusätzlich `pd-skip` |

Automatischer Abgleich (alter Stand gegen neuen, `src/ui.js`, `src/shopui.js`, `index.html`):
IDs 158 → 159 (neu nur `ho-name` im Paketdialog), `data-`-Attribute 53 → 53, Ereignisse 12 → 12, Formularfelder 14 → 14. Nichts entfernt.

Webshop (`shop.html`, `shop-en.html`, `shop.js`): IDs 11 → 12 (neu `ho-name`), `data-`-Attribute 10 → 12 (neu `data-lead`, `data-x`), Ereignisse und Formularfelder unverändert.
Seitenkopf kompakt (Brotkrumen zur Startseite, Titel, X zur Startseite), Fahrerleiste mit Name, Fahrer-ID, Abmelden und Guthaben.
Website-Navigation, Sprachwahl, Konto-Menü, Login, Kaufweg (Stripe), Prüfungen und Pflichttexte unverändert.

## Geprüft (isolierte Test-Datenbank, keine echten Käufe)

- Spiel 390 × 844, 320 × 568, Querformat 844 × 390, Tablet 768 × 1024; Webshop 320, 390, 430, Querformat, Tablet, 1366 auf Deutsch und Englisch.
- Gast, angemeldet, abgelaufene Sitzung, Verkauf gesperrt, Abbruch, Doppeltipp (eine Buchung), Erfolg, Fehler.
- Beispiele (Preisliste 2): Stufe 12 + 1.200 Diamanten → 5 Stufen (550) → Stufe 17, 650; Tausch 115 → 535 und 10.000 Münzen mehr; Paket für 1.450 → „Dir fehlen 915“; Abbrechen ändert nichts; Premium 950 bei 1.200 (frischer Stand) → 250, danach „Schon freigeschaltet“.
- Offline-Paket: Stylesheets und Bilder kommen ohne Netz aus dem Service-Worker-Speicher.
- Fahrt: keine zusätzlichen Animationen (gleiche Liste wie ohne Paddock); „Bewegung reduzieren“ schaltet alle Design-Animationen ab.
- Projekttests: `dbtest.sh` 31/31, Ablauf Website ↔ Spiel (`fullflow.mjs`).
