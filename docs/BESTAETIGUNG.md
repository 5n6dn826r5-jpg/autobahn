# Bestätigung nach der Registrierung

Stand 18.12.2026, Branch `shop`, nur lokal (nicht veröffentlicht, keine echte Mail verschickt).
Vorlage: `HO-Bestaetigung.zip` (E-Mail, Zielseite, Vergleichsbilder).

## Ablauf

1. Im Spiel „Konto erstellen“ → `signUp()` in `src/account.js` schickt die Registrierung mit dem eigenen Rückweg
   `https://5n6dn826r5-jpg.github.io/autobahn/bestaetigung.html` (`SIGNUP_URL` in `src/authcore.js`).
2. Supabase Auth verschickt über Brevo (Absender `noreply@highwayoverdose.com`) genau eine Mail aus der Vorlage
   „Confirm signup“. Knopf und Ersatzlink zeigen beide auf `{{ .ConfirmationURL }}`.
3. Supabase prüft den Link und leitet auf die Bestätigungsseite weiter (`#access_token=…&type=signup`).
4. `bestaetigung/rueckweg.js` nimmt die Rückgabe sofort aus der Adressleiste (noch vor dem Zeichnen) und hält sie nur im Speicher.
5. `src/bestaetigung.js` prüft genau einmal:
   - Fehlerangabe von Supabase (abgelaufen, schon benutzt, manipuliert) → „Link ungültig“.
   - Nutzerabfrage `GET /auth/v1/user` mit dem Zugriffstoken dieses Vorgangs; Erfolg nur mit bestätigter E-Mail und `type=signup`.
   - Verbindungs- oder Serverfehler → „Prüfung unterbrochen“.
   - Sitzung wird unter dem bisherigen Schlüssel `autobahn.auth` übernommen → „Du bist angemeldet und kannst direkt losfahren.“
   - Ist auf dem Gerät eine andere Person angemeldet, bleibt deren Sitzung; die Seite zeigt dann „Du kannst dich jetzt im Spiel anmelden.“
   - Der Spielstand `autobahn.save` wird nicht angefasst.
6. „Zum Spiel“ öffnet `./` (Spieleinstieg auf demselben Ursprung, keine Tokens in der Adresse). Das Spiel macht den Cloud-Abgleich wie bisher,
   auch mit der Auswahl bei abweichenden Spielständen. Kein automatischer Wechsel: Die Seite bleibt stehen, bis man tippt.

Unverändert: „Passwort vergessen“, Anbieter-Anmeldung, Anmeldung, Passwort ändern, Konto löschen, Spielstände, Shop und Zahlungen.
Schon verschickte alte Bestätigungslinks (Rückweg Spieleinstieg) funktionieren weiter wie bisher.

## Dateien

| Datei | Zweck |
|---|---|
| `bestaetigung.html` | Zielseite (Gestaltung der Vorlage, CSP, `no-referrer`, `noindex`, kein Manifest, kein Installationshinweis) |
| `bestaetigung/bestaetigung.css`, `bestaetigung/ansicht.js` | Gestaltung und Texte der Vorlage; Links auf die echten Seiten von highwayoverdose.com, „Zum Spiel“ auf `./` |
| `bestaetigung/rueckweg.js` | nimmt die Rückgabe sofort aus der Adressleiste |
| `bestaetigung/media/` | Hintergrundmotive und Marke (byte-gleich mit der Website); Logo aus `brand/`, Schriften aus `fonts/` |
| `src/bestaetigung.js` | echte Prüfung (statt des globalen `window.hoSignupResult` der Vorlage, direkter Modulaufruf) |
| `src/authcore.js` | gemeinsame Werte: Supabase-Adresse, öffentlicher Schlüssel, Rückwege, Sitzungsformat |
| `src/account.js`, `src/online.js` | nutzen `authcore.js`; nur `signUp` bekommt den neuen Rückweg |
| `sw.js` | Bestätigungsseite wird nie aus dem Speicher geliefert und nie gespeichert |
| `tools/stamp.py` | versioniert auch die Dateien der Bestätigungsseite |
| `supabase/mail/` | fertige Mail (Deutsch als Standard, Englisch separat), Betreff, Textfassung; dazu `passwort-*` für „Reset Password“ (gleicher Platzhalter `{{ .ConfirmationURL }}`, Eintragen: `docs/remaster/FREIGABEN.md`) |

## Noch nötige Einstellungen (von Hand, nicht durch Claude)

### Supabase → Authentication → URL Configuration
- **Site URL:** `https://5n6dn826r5-jpg.github.io/autobahn/` (falls dort noch `http://localhost:3000` steht).
- **Redirect URLs:** diese exakte Adresse hinzufügen:
  `https://5n6dn826r5-jpg.github.io/autobahn/bestaetigung.html`
  Für „Passwort vergessen“ und Anbieter-Anmeldung muss außerdem `https://5n6dn826r5-jpg.github.io/autobahn/` erlaubt sein
  (genau so oder über den vorhandenen Eintrag `https://5n6dn826r5-jpg.github.io/autobahn/**`).
  Fehlt der Eintrag, landet die Bestätigung auf der Site URL. Dann zeigt das Spiel wie bisher „E-Mail bestätigt – du bist angemeldet.“, nur ohne die neue Seite.

### Supabase → Authentication → Emails → Templates → „Confirm signup“
- **Subject:** `Bestätige deine E-Mail-Adresse für HIGHWAY OVERDOSE`
- **Message body:** kompletter Inhalt von `supabase/mail/registrierung-de.html` (Quelltext einfügen, nicht die Vorschau). Speichern.
- „Confirm email“ bleibt eingeschaltet (geprüft: Bestätigung ist im Projekt aktiv).
- Englisch: `supabase/mail/registrierung-en.html` und `betreff-en.txt` liegen bereit. Supabase hat nur eine Vorlage je Mailart;
  das Spiel ist auf Deutsch, deshalb ist Deutsch der Standard.
- Nur-Text-Fassung (`registrierung-*.txt`): Supabase verschickt Auth-Mails ausschließlich als HTML. Die Textdateien sind
  zum Abgleich und für einen späteren eigenen Versand gedacht.

### Brevo (Versanddienst bleibt, verifizierter Absender bleibt)
- Klick-Tracking lässt sich bei Transaktions-Mails nicht selbst abschalten (laut Brevo nur auf Anfrage beim Support bzw. im Enterprise-Tarif).
  Empfehlung: beim Brevo-Support anfragen, das Link-Tracking für Transaktions-Mails zu deaktivieren.
- Bis dahin: **Einstellungen → Default settings → Tracking → Anonymous email tracking: Yes → Activate → Save**.
- Optional: **Einstellungen → Transactional emails → Retention rules** auf wenige Tage, weil Brevo Vorschauen der Mails samt Link speichert.

## Geprüft (simuliert, ohne echte Mail und ohne Änderung an Supabase)

- Mail: Deutsch und Englisch, Desktop 640 px, Handy 375 px, 320 px; mit Bildern, ohne Bilder (Alternativtext, Knopf und Ersatzlink bedienbar),
  ohne Webschriften (Systemschrift); beide Links identisch `{{ .ConfirmationURL }}`; keine Skripte, keine eingebetteten Bilder, keine relativen Pfade.
  Die Ressourcen `media/share.jpg` und `fonts/…woff2` liegen im veröffentlichten Stand von highwayoverdose.com.
- Seite: 5 Zustände × 7 Größen (320 × 568 bis 1440 × 900, Querformat, Tablet) × 2 Sprachen ohne Überlauf, ohne abgeschnittene Texte, Bedienflächen ≥ 44 px.
- Abläufe (36/36): Erfolg, Neuladen, Zurück, „Zum Spiel“ mit Upload bzw. Auswahl der Spielstände, anderes Gerät, andere Person angemeldet,
  Fehler im Fragment oder Query, Code statt Token, falscher Kontext, unvollständige Rückgabe, manipuliertes Token, unbestätigte E-Mail,
  Verbindungsabbruch, Serverfehler, langsame Prüfung, direkter Aufruf; keine Tokens in Adressen, Logs oder als Referrer.
- Regression (11/11): Registrierung mit neuem Rückweg, Passwort vergessen und Anbieter-Anmeldung mit bisherigem Rückweg, Rückkehr ins Spiel
  (Passwort, Anbieter, alter Bestätigungslink, Fehler) wie bisher; Service Worker speichert die Seite nie.

## Bekannte Grenzen

- Manche Postfächer prüfen Links vorab (Sicherheits-Scanner). Das kann den Einmal-Link verbrauchen; die Seite zeigt dann „Link ungültig“.
  Abhilfe wäre ein Code statt Link oder eine Seite mit Bestätigungsknopf. Beides bedeutet einen zweiten Schritt und ist deshalb nicht umgesetzt.
- GitHub Pages erlaubt keine eigenen Kopfzeilen (`Cache-Control: no-store`). Die Rückgabe steht nur im Fragment (`#…`), das nie an einen Server
  oder in einen HTTP-Speicher gelangt, und wird sofort entfernt.
- In den Apps gibt es keine App-Links: Der Link aus der Mail öffnet den Browser. Wer in der App spielt, meldet sich dort einmal mit E-Mail und Passwort an.
