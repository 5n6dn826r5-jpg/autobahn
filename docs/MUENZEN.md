# Münzen auf dem Server (Stand 22.12.2026)

Schritt 1 von 2 gegen Schummeln: Der **Münzstand** liegt auf dem Server (`supabase-muenzen.sql`), das Spiel bucht dorthin (`src/coins.js`).
Schritt 2, erster Teil (vorbereitet, nicht eingespielt): **Preistabelle** auf dem Server (`supabase-preise.sql`, erzeugt aus `src/preise.js`).
Später: **Besitz** (Autos, Tuning, Optik) ebenfalls auf dem Server.

## Ablauf

- Jede Münz-Änderung ist eine Buchung mit eigener ID (`save.coinQ`), zum Beispiel `run`, `pass`, `mission`, `spend`.
  `earn()` und `spend()` ändern den Stand sofort im Spiel und merken die Buchung.
- `autobahn_coins_sync` bucht sie. Danach gilt im Spiel: **Münzen = Server-Stand + noch offene Buchungen**.
  Wer die Münzen im Spielstand hochsetzt, bekommt beim nächsten Abgleich wieder den echten Stand.
- Abgleich: beim Start, kurz nach jeder Buchung, jede Minute. Nie während einer Fahrt (Münzen zählen mit).
- Die Münzen einer Fahrt werden am Ende als eine Buchung `run` geschickt (Fahrzeit und Münzboost dabei).
- Ohne Verbindung warten die Buchungen. Solange der Server nicht eingerichtet ist (404), läuft alles wie vorher.

## Regeln auf dem Server

| Art | Grenze |
|---|---|
| Übernahme beim ersten Abgleich | bisheriger Stand, höchstens 500.000 (einmal) |
| Fahrt `run` | 10.000 je Minute Fahrzeit, mit Münzboost doppelt; Fahrzeit-Vorrat wächst mit der echten Zeit, höchstens 240 Minuten |
| Video verdoppeln `ad_double` | höchstens die Münzen der zugehörigen Fahrt, einmal je Fahrt, 50 am Tag |
| Gratis-Video `ad_free` | 1.000, 3 am Tag |
| Glücksrad `ad_wheel` | 5.000, 1 am Tag |
| Battle Pass `pass` | 50.000 je Buchung, 400.000 am Tag |
| Aufgaben `mission` | 7.500 je Buchung, 15.000 am Tag |
| Tagesbonus `daily` | 1.000, einmal am Tag |
| Rivalen `rival` | 50.000 je Buchung, 200.000 am Tag |
| Tutorial `tutorial` | 2.500, einmal |
| Geschenkcode `code` | nur mit Beleg (`autobahn_redemptions`), einmal |
| Diamanten-Tausch `grant` | nur mit Beleg (`autobahn_grants`) und angemeldetem Konto, einmal |
| Leitstelle `admin`, `admin_zero` | nur Admin-Konten (`autobahn_is_admin`) |
| Ausgabe `spend` | nur mit genug Münzen; mit `supabase-preise.sql` auch nur zum Preis der mitgeschickten Preisliste (`m.v`); `refund` höchstens die Ausgabe, einmal |

Ein neuer Münz-Weg im Spiel braucht eine eigene Art hier und im SQL, sonst lehnt der Server ihn ab (`kind`).

## Reihenfolge der SQL-Dateien

`supabase-muenzen.sql` → `supabase-preise.sql` → `supabase-regeln.sql`. Alle drei sind mehrfach ausführbar und ändern keine Guthaben.
Alle legen `autobahn_coins_sync` an oder ergänzen sie: Wer eine davon erneut ausführt, führt danach die folgenden auch noch einmal aus.
Rückweg: `supabase-muenzen.sql` allein schaltet Preisprüfung und Belegregeln wieder ab.
Prüfung: `node tests/server-sql.test.mjs`, `node tests/server-preise.test.mjs`, `node tests/server-regeln.test.mjs`.
