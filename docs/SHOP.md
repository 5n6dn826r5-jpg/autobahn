# Diamanten-Shop – Aufbau und Schritte bis zum Live-Verkauf

Stand: 22.12.2026. Live ist der Stand vom 19.12.2026: Shop in Spiel und Website veröffentlicht, im Supabase laufen `supabase-shop.sql`, `supabase-shop-katalog.sql` und `supabase-melden.sql` von damals.
Verkauf mit echtem Geld und Testkäufe sind **aus** (`sales` überall `false`). Server-Funktionen sind noch nicht deployt.
**Vorbereitet, nicht eingespielt:** Preisliste Version 2, Stufenprüfung, gesehener Betrag im Web-Checkout. Reihenfolge und Rückweg: `docs/remaster/FREIGABEN.md`, Website: `docs/remaster/WEBSITE-UEBERGABE.md`.

## Preisliste Version 2
| Paket | Diamanten | App | Website |
|---|---|---|---|
| `dia_starter` | 100 | 1,29 € | 1,19 € |
| `dia_turbo` | 550 | 6,49 € | 5,99 € |
| `dia_nitro` | 1.200 | 12,99 € | 11,49 € |
| `dia_overdrive` | 2.600 | 26,99 € | 23,99 € |
| `dia_overdose` | 7.000 | 66,99 € | 59,99 € |

Premium-Pass 950 Diamanten · Stufen 1/5/10 = 120/550/1.050 Diamanten · Tausch 60/115/650/1.450 Diamanten = 5.000/10.000/60.000/150.000 Münzen.
Maßgeblich ist immer `shop/katalog.json`; geprüft mit `node tests/preise.test.mjs`. In der App gilt der Preis, den der Store anzeigt.

## Preise und Mengen ändern
Nur eine Datei: `shop/katalog.json` (Pakete, Tauschkurse, Stufen-Pakete, Premium-Pass, Verkauf an/aus).
Danach `python3 tools/shop_katalog.py ../highwayoverdose-web` ausführen. Das erzeugt `supabase-shop-katalog.sql`
(im Supabase SQL-Editor ausführen) und die Anzeige-Kopien `src/shop-katalog.js` (Spiel) und `shop-katalog.js` (Website).
Die Kennungen (`id`, Store-Produkt-IDs) nie ändern – Apple und Google erlauben keine Umbenennung.

## Bausteine
| Teil | Datei |
|---|---|
| Datenbank (Guthaben, Buchungen, Bestellungen, Gutschriften, Prüfungen) | `supabase-shop.sql` |
| Katalog-Inhalt | `supabase-shop-katalog.sql` (aus `shop/katalog.json`) |
| Server-Funktionen | `supabase/functions/` – `shop-checkout`, `shop-stripe-webhook`, `shop-apple`, `shop-apple-notify`, `shop-google`, `shop-google-notify` |
| Vorlage für Secrets (ohne Werte) | `supabase/functions/.env.example` |
| Diamanten per Geschenkcode | `supabase-codes-diamanten.sql` (Buchung aufs angemeldete Konto), Codes: `tools/giftcodes.py create --diamonds N` |
| Spiel: Ablauf | `src/shop.js` · Oberfläche `src/shopui.js` · Stil am Ende von `style.css` |
| Website | `shop.html`, `shop-en.html`, `shop.js`, `shop-katalog.js`, Stil am Ende von `site.css` |
| Native Käufe | Plugin `@capgo/native-purchases@8.11.2` in `ios-app/`; in `android-app/` erst mit der nächsten APK (siehe Google Play). `ios-app/capacitor.config.json` braucht `plugins.NativePurchases.autoFinishTransactions: false`, sonst schließt das Plugin bezahlte Käufe beim App-Start ab, bevor der Server sie gutgeschrieben hat |

## Sicherheit in Kürze
* Guthaben nur auf dem Server, Spieler haben keine Schreibrechte. Jede Ausgabe hat eine Vorgangs-ID, Abzug und Gegenleistung laufen in einer Transaktion (Zeilensperre gegen gleichzeitige Ausgaben).
* Echtgeld-Gutschriften nur durch Server-Funktionen: Stripe über signierten Webhook mit Zahlungsstatus „paid“, Apple über die App Store Server API, Google über die Play Developer API. Je Anbieter eindeutige Transaktions-ID.
* Käufe sind an das Konto gebunden (Apple `appAccountToken`, Google `obfuscatedAccountId` = Konto-ID).
* Rückerstattungen und Rückbuchungen buchen die Diamanten zurück (Guthaben kann negativ werden, dann keine Ausgaben).
* Münzen und Pass-Stufen kommen als Gutschriften mit fester ID. Das Spiel übernimmt jede genau einmal (`save.shop.applied`).
* Die Pass-Stufe meldet das Gerät (bzw. die Website aus der letzten Cloud-Sicherung). Der Server vergleicht sie mit der Sicherung und den schon gekauften Pass-XP: Eine Meldung, die mehr XP brächte als belegt, oder unter den gekauften XP liegt, lehnt er mit `err: 'level'` ab, ohne zu buchen. So gibt es nie mehr als die 52.000 XP der Stufenkurve. Saison, Preis und Restguthaben prüft er wie bisher.
* Dieselbe Vorgangs-ID liefert immer das Ergebnis der ersten Buchung (`repeat: true`), auch wenn sich Preis oder Saison inzwischen geändert haben.
* Web-Checkout: Die Website schickt den gesehenen Betrag mit (`amount_cents`). Weicht er vom Katalog ab, entsteht keine Bestellung (HTTP 409, `err: 'changed'`, neuer Betrag). Aufrufe ohne Betrag gelten wie bisher.
* Kommt eine Erstattung vor der Zahlungsmeldung an, antwortet der Webhook mit 409, damit Stripe sie später erneut sendet.

## Prüfen (lokal, ohne Netz)
* `node tests/server-sql.test.mjs` – alle SQL-Dateien in dokumentierter und in gemischter Reihenfolge, Rechte, Codes, Stufenkauf, Bestellungen
* `node tests/server-preise.test.mjs`, `node tests/server-regeln.test.mjs` – Preisprüfung, Rekorde und Belege
* `node tests/server-checkout.test.mjs` – Server-Funktionen (braucht Deno)
* `node tests/shop-kauf.test.mjs` – Käufe in der App gegen eine nachgestellte Kauf-Erweiterung: Kauf, Abbruch, Server weg und Wiederherstellung (Neustart, Rückkehr in die App, Anmeldung)

## Schritte vor dem Live-Verkauf
### Recht und Steuern (vorher klären)
1. Gewerbe anmelden; steuerliche Einordnung (Kleinunternehmer oder Umsatzsteuer, ggf. OSS für EU-Kunden).
2. Website: Impressum vollständig (Telefon oder Kontaktformular), AGB, Widerrufsbelehrung für digitale Inhalte, Datenschutz um Stripe, Apple/Google-Käufe ergänzen. Hinweise „keine Käufe“ entfernen.
3. App-Store-Eintrag und Spielregeln anpassen (Käufe, Preise, Erstattung, Altersvorgaben).

### Supabase
1. Erledigt am 19.12.2026: `supabase-shop.sql`, `supabase-shop-katalog.sql` und `supabase-melden.sql` laufen im echten Projekt. Die Fassungen vom 22.12.2026 fehlen dort noch;
   **erst das SQL, dann die Funktion `shop-checkout`** (sie ruft die neue Fassung von `autobahn_order_create_web` auf).
   Testkäufe schreiben dort echte Diamanten gut. Für eine Testphase `"test": true` im Katalog setzen, Katalog-SQL ausführen und danach wieder auf `false`.
2. Funktionen deployen: `supabase functions deploy shop-checkout shop-apple shop-google` und `supabase functions deploy shop-stripe-webhook shop-apple-notify shop-google-notify --no-verify-jwt`.
3. Secrets setzen (`supabase secrets set …`, Werte nur bei dir): siehe `.env.example`.

### Stripe (Website)
1. Konto anlegen, zuerst nur Testmodus. `STRIPE_SECRET_KEY` = Test-Schlüssel `sk_test_…`.
2. Webhook-Endpunkt `https://<projekt>.supabase.co/functions/v1/shop-stripe-webhook` mit den Ereignissen `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`; Signing-Secret als `STRIPE_WEBHOOK_SECRET`.
3. Testkauf mit Stripe-Testkarte über `shop.html?shoptest`.

### Apple (App Store)
1. Paid-Apps-Vertrag, Bank- und Steuerdaten in App Store Connect; Small Business Program beantragen (15 %).
2. Fünf In-App-Käufe vom Typ **Verbrauchsartikel** mit den IDs aus `shop/katalog.json` und den Zielpreisen anlegen. Gibt es den Zielpreis dort nicht als Preispunkt, den nächsthöheren nehmen und `app_cent` anpassen.
3. In-App-Kauf-Schlüssel erzeugen → `APPLE_IAP_ISSUER_ID`, `APPLE_IAP_KEY_ID`, `APPLE_IAP_PRIVATE_KEY`.
4. App Store Server Notifications V2 auf `…/functions/v1/shop-apple-notify` (Produktion und Sandbox).
5. Testen per TestFlight (Sandbox) mit `?shoptest`-Schalter im Spiel; für Live `"apple": true` im Katalog.

### Google Play
0. Vor der nächsten APK: festen Signierschlüssel als Secret `ANDROID_KEYSTORE_B64` (und `ANDROID_KEYSTORE_PASS`) hinterlegen. Ohne ihn erzeugt der Bau jedes Mal
   einen neuen Schlüssel, und vorhandene Apps lassen sich nur nach Deinstallation aktualisieren (lokaler Spielstand weg). Dann das Plugin
   `@capgo/native-purchases@7.16.0` wieder in `android-app/package.json` eintragen; es wurde am 19.12. zurückgenommen, damit kein APK-Bau startet.
1. Händlerkonto, fünf In-App-Produkte mit den IDs aus `shop/katalog.json`.
2. Dienstkonto mit Zugriff auf die Play Console → JSON als `GOOGLE_SERVICE_ACCOUNT`.
3. Echtzeit-Benachrichtigungen (Pub/Sub, Push auf `…/functions/v1/shop-google-notify?token=<GOOGLE_PUSH_TOKEN>`).
4. Lizenztester für Testkäufe; für Live `"google": true` im Katalog.

### Live schalten
`"verkauf"` in `shop/katalog.json` auf die freigegebenen Anbieter setzen, Katalog-SQL ausführen. Erst nach ausdrücklicher Freigabe.

## Regeln der Stores (bei Veröffentlichung erneut prüfen)
* In der iPhone- und Android-App nur Store-Käufe; keine Links, Knöpfe oder Preisvergleiche zum Webshop (Apple 3.1.1, 3.1.3; Google Play Zahlungsrichtlinien). Im Code: `IN_APP` in `src/shop.js`.
* Auf der Website gekaufte Diamanten dürfen in der App genutzt werden (Apple 3.1.3(b) „Multiplatform Services“), solange sie dort auch per In-App-Kauf erhältlich sind.
* Premium-Pass und andere Freischaltungen in der iPhone-App nicht per eigenem Code (3.1.1) – Code-Eingabe ist dort ausgeblendet.
