# Streckenboni (V2)

Vier Funde auf der Fahrbahn, nur in **Klassisch** und **Geisterfahrer** (nicht Tutorial, 1v1, Rivalen).
Code: `src/streckenboni.js` (Erzeugung, Bewegung, Aufnahme, Zeiten, HUD), `src/rundenherz.js` (Herz-Zustände, Referenz unverändert),
Einbindung in `src/main.js` (startRun, step, crash/crashSide, Herz-Entscheidung, endRun), XP in `src/pass.js` (addRun, `trackXp`).
Werte: `STRECKENBONI` in `src/config.js`. Atlas: `assets/streckenboni.png` (3×2, Kacheln 5/1/2/4).

| Fund | Wirkung | Startwert |
|---|---|---|
| Extraleben | ab 1.500 m, höchstens 1 Aufnahme je Fahrt; beim nächsten tödlichen Crash Wahl „Extraleben einsetzen“ / „Runde beenden“; ab Fund keine Werbung in der Runde | Gewicht 10, Schutz 2,5 s |
| Superboost | sofort 4 s, Nitro-Zusatztempo und -Beschleunigung × 1,5, kein Vorratsverbrauch | Gewicht 50 |
| XP-Boost | 15 s doppelte Fahrt-XP (nur Zeitfenster, nicht mit Pass-XP-Boost kombiniert) | Gewicht 30 |
| Diamant | +1 nach Serverbestätigung, höchstens 3 je Konto und UTC-Tag, nur angemeldet | Gewicht 10 |

Erste Gelegenheit bei 350 m, danach alle 500–750 m. Eigener Zufallsstrom (Verkehr/Events unverändert).
Nach einer Herz-Rettung zählt für Rekord und Bestenliste nur der Stand vor der Rettung.

**Diamanten:** brauchen `supabase-streckenboni.sql` (im Supabase-SQL-Editor ausführen). Ohne diesen Server-Teil
schaltet das Spiel Streckendiamanten automatisch ab (RPC fehlt = 404). Abschalten von Hand: `STRECKENBONI.diamonds = false`.
