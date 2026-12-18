# Diamanten-Shop – Aufbau und Schritte bis zum Live-Verkauf

Stand: 19.12.2026 · Shop in Spiel und Website veröffentlicht. Im Supabase eingespielt: `supabase-shop.sql`, `supabase-shop-katalog.sql`, `supabase-melden.sql`.
Verkauf mit echtem Geld und Testkäufe sind **aus** (`sales` überall `false`). Server-Funktionen sind noch nicht deployt.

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
| Native Käufe | Plugin `@capgo/native-purchases@7.16.0` in `ios-app/`; in `android-app/` erst mit der nächsten APK (siehe Google Play) |

## Sicherheit in Kürze
* Guthaben nur auf dem Server, Spieler haben keine Schreibrechte. Jede Ausgabe hat eine Vorgangs-ID, Abzug und Gegenleistung laufen in einer Transaktion (Zeilensperre gegen gleichzeitige Ausgaben).
* Echtgeld-Gutschriften nur durch Server-Funktionen: Stripe über signierten Webhook mit Zahlungsstatus „paid“, Apple über die App Store Server API, Google über die Play Developer API. Je Anbieter eindeutige Transaktions-ID.
* Käufe sind an das Konto gebunden (Apple `appAccountToken`, Google `obfuscatedAccountId` = Konto-ID).
* Rückerstattungen und Rückbuchungen buchen die Diamanten zurück (Guthaben kann negativ werden, dann keine Ausgaben).
* Münzen und Pass-Stufen kommen als Gutschriften mit fester ID. Das Spiel übernimmt jede genau einmal (`save.shop.applied`).
* Die Pass-Stufe meldet das Gerät (bzw. die Website aus der letzten Cloud-Sicherung). Saison, Preis und Restguthaben prüft der Server.

## Schritte vor dem Live-Verkauf
### Recht und Steuern (vorher klären)
1. Gewerbe anmelden; steuerliche Einordnung (Kleinunternehmer oder Umsatzsteuer, ggf. OSS für EU-Kunden).
2. Website: Impressum vollständig (Telefon oder Kontaktformular), AGB, Widerrufsbelehrung für digitale Inhalte, Datenschutz um Stripe, Apple/Google-Käufe ergänzen. Hinweise „keine Käufe“ entfernen.
3. App-Store-Eintrag und Spielregeln anpassen (Käufe, Preise, Erstattung, Altersvorgaben).

### Supabase
1. Erledigt am 19.12.2026: `supabase-shop.sql`, `supabase-shop-katalog.sql` und `supabase-melden.sql` laufen im echten Projekt.
   Testkäufe schreiben dort echte Diamanten gut. Für eine Testphase `"test": true` im Katalog setzen, Katalog-SQL ausführen und danach wieder auf `false`.
2. Funktionen deployen: `supabase functions deploy shop-checkout shop-apple shop-google` und `supabase functions deploy shop-stripe-webhook shop-apple-notify shop-google-notify --no-verify-jwt`.
3. Secrets setzen (`supabase secrets set …`, Werte nur bei dir): siehe `.env.example`.

### Stripe (Website)
1. Konto anlegen, zuerst nur Testmodus. `STRIPE_SECRET_KEY` = Test-Schlüssel `sk_test_…`.
2. Webhook-Endpunkt `https://<projekt>.supabase.co/functions/v1/shop-stripe-webhook` mit den Ereignissen `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`, `charge.dispute.created`; Signing-Secret als `STRIPE_WEBHOOK_SECRET`.
3. Testkauf mit Stripe-Testkarte über `shop.html?shoptest`.

### Apple (App Store)
1. Paid-Apps-Vertrag, Bank- und Steuerdaten in App Store Connect; Small Business Program beantragen (15 %).
2. Fünf In-App-Käufe vom Typ **Verbrauchsartikel** mit den IDs aus `shop/katalog.json` und den Zielpreisen anlegen.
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
