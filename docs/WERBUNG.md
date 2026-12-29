# Werbung im Spiel (Stand 29.12.2026)

Nur **belohnte Videos**, die der Spieler selbst antippt. Keine Banner, keine Werbung zwischendurch.

| Stelle | Was passiert | Einstellung (`src/config.js` → `ADS`) |
|---|---|---|
| Ergebnis-Karte nach der Fahrt | „Münzen verdoppeln“: die Münzen dieser Fahrt noch einmal | – (einmal je Fahrt) |
| Crash in einer normalen Fahrt | „Weiterfahren?“: Auto zurück in die Spur, kurzer Schutz, Countdown | `continueSec` 6 s Angebot, `continueShield` 3 s, ab `continueMinMeters` 300 m; einmal je Fahrt; nicht in Rennen, 1v1 und Tutorial |
| Shop (Diamanten) | „Gratis: 1.000 Münzen + 1 Nitro“ | `freeCoins`, `freeNitro`, `freePerDay` 3 |
| Shop (Diamanten) | Doppelte XP für die nächste Fahrt | `xpPerDay` 3 |
| Shop (Diamanten) | Glücksrad | `wheel`, `wheelPerDay` 1 |
| Garage, gesperrtes Auto | Probefahrt | `trialPerDay` 3 |

Belohnung gibt es nur, wenn das Video bis zur Belohnung lief. Abbruch oder Fehler: nichts, auch kein Abzug vom Tageszähler.

## Wo die Werbung läuft

- `src/ads.js` ist nur aktiv, wenn die App das Capacitor-Plugin **AdMob** mitbringt.
  Im Browser und in der normalen Android-App ist alles aus.
- Die **Test-App** „HO Test“ (App-ID `de.highwayoverdose.game.test`) bringt das Plugin mit.
  Gebaut von `.github/workflows/android-test.yml` aus `tools/android-test.sh`, Download in der
  Vorab-Release **apk-test**. Die normale App und ihre Release **apk** bleiben unberührt.
- Es laufen nur **Google-Testanzeigen** (`ADS.test = true`, Test-App-ID und Test-Anzeigenblock von Google).
  Kein AdMob-Konto, kein Geld, keine echten Anzeigen.

## iPhone-App (`ios-app/`)

- Plugin `@capacitor-community/admob` **8.2.1**, fest eingetragen. Ab 8.3 hängt es von einem weiteren, sehr jungen
  Fremdpaket ab (nur für Anzeigen im Seiteninhalt, die das Spiel nicht nutzt).
- Google-Test-App-ID steht in `Info.plist` (`GADApplicationIdentifier`), das Test-Video in `ADS.rewardedIdIos`.
  Android behält `ADS.rewardedId`. Der Bau bricht ab, wenn eine andere Werbe-ID auftaucht (`codemagic.yaml`, „Ergebnis prüfen“).
- `SKAdNetworkItems`: Googles Liste mit 50 Einträgen, Stand 29.12.2026
  (<https://developers.google.com/admob/ios/quick-start>). Vor echter Werbung neu abgleichen.
- Einwilligung (UMP) läuft auf dem iPhone **vor** dem Start des Werbe-SDK. Bleibt die Abfrage unbeantwortet, wird nichts geladen;
  beim nächsten Tipp auf ein Video wird wieder gefragt. Scheitert die Abfrage selbst (offline, keine Nachricht im
  AdMob-Konto), laufen Testanzeigen trotzdem, echte Werbung (`ADS.test = false`) nicht.
  Wer in der Abfrage ablehnt, kann trotzdem Videos ansehen; Google richtet die Auswahl dann nach der Ablehnung.
- **Keine Tracking-Abfrage (ATT)**: kein `NSUserTrackingUsageDescription`, `requestTrackingAuthorization` wird nie aufgerufen.
  Der Bau bricht ab, wenn der Eintrag auftaucht.
- `PrivacyInfo.xcprivacy` beschreibt, was die App selbst erfasst (E-Mail, Spieler-ID, Spielstand, eigenes Profilfoto in der Cloud-Sicherung, Käufe). Das Werbe-SDK bringt sein eigenes mit.

## Vor echter Werbung (später)

1. AdMob-Konto anlegen (Gewerbe/Steuerdaten), App eintragen → echte **App-ID** und **Anzeigenblock-ID** „Belohnt“.
2. Echte IDs eintragen: App-ID ins Manifest (wie in `tools/android-test.sh`) bzw. in die `Info.plist`, Anzeigenblock in `ADS.rewardedId` / `ADS.rewardedIdIos`, `ADS.test = false`.
3. Einwilligung (DSGVO): in AdMob eine Einwilligungsnachricht (UMP) für EU anlegen – `src/ads.js` fragt sie schon ab.
   Dazu gehört ein Punkt in den Einstellungen, über den man die Einwilligung ändern kann (`showPrivacyOptionsForm`) – fehlt noch,
   braucht einen neuen Text in allen Sprachen.
4. Datenschutzerklärung (Website) um Google AdMob ergänzen, ebenso die Datenschutzangaben in App Store Connect.
5. Die normale App bekommt das Plugin erst danach (fester Signierschlüssel vorher klären, siehe `docs/SHOP.md`).
