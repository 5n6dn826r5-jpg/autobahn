# Werbung im Spiel (Stand 19.12.2026)

Nur **belohnte Videos**, die der Spieler selbst antippt. Keine Banner, keine Werbung zwischendurch.

| Stelle | Was passiert | Einstellung (`src/config.js` → `ADS`) |
|---|---|---|
| Ergebnis-Karte nach der Fahrt | „Münzen verdoppeln“: die Münzen dieser Fahrt noch einmal | – (einmal je Fahrt) |
| Crash in einer normalen Fahrt | „Weiterfahren?“: Auto zurück in die Spur, kurzer Schutz, Countdown | `continueSec` 6 s Angebot, `continueShield` 3 s, ab `continueMinMeters` 300 m; einmal je Fahrt; nicht in Rennen, 1v1 und Tutorial |
| Shop (Diamanten) | „Gratis: 1.000 Münzen + 1 Nitro“ | `freeCoins`, `freeNitro`, `freePerDay` 3 |

## Wo die Werbung läuft

- `src/ads.js` ist nur aktiv, wenn die App das Capacitor-Plugin **AdMob** mitbringt.
  Im Browser, in der normalen Android-App und in der iPhone-App ist alles aus.
- Die **Test-App** „HO Test“ (App-ID `de.highwayoverdose.game.test`) bringt das Plugin mit.
  Gebaut von `.github/workflows/android-test.yml` aus `tools/android-test.sh`, Download in der
  Vorab-Release **apk-test**. Die normale App und ihre Release **apk** bleiben unberührt.
- Es laufen nur **Google-Testanzeigen** (`ADS.test = true`, Test-App-ID und Test-Anzeigenblock von Google).
  Kein AdMob-Konto, kein Geld, keine echten Anzeigen.

## Vor echter Werbung (später)

1. AdMob-Konto anlegen (Gewerbe/Steuerdaten), App eintragen → echte **App-ID** und **Anzeigenblock-ID** „Belohnt“.
2. Echte IDs eintragen: App-ID ins Manifest (wie in `tools/android-test.sh`), Anzeigenblock in `ADS.rewardedId`, `ADS.test = false`.
3. Einwilligung (DSGVO): in AdMob eine Einwilligungsnachricht (UMP) für EU anlegen – `src/ads.js` fragt sie schon ab.
4. Datenschutzerklärung (Website) um Google AdMob ergänzen.
5. Die normale App bekommt das Plugin erst danach (fester Signierschlüssel vorher klären, siehe `docs/SHOP.md`).
