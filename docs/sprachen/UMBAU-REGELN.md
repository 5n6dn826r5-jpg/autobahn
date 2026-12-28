# Umbau auf mehrere Sprachen: verbindliche Regeln

Ziel: Jeder sichtbare oder von Bedienungshilfen vorgelesene Text kommt aus dem Sprachkatalog. Das Spiel sieht auf Deutsch danach **exakt gleich** aus (Zeichen für Zeichen) und verhält sich gleich. Musik, Töne, Spielmechanik, Preise, Zeiten, Speicherformat und Serveraufrufe bleiben unverändert.

## Bausteine (`src/i18n.js`, bitte einmal lesen)

```js
import { t, th, zahl, dez, km, kmh, prozent, plus, uhr, dauer, datum, uhrzeit, aufzaehlung, beiWechsel, roh, esc, gross } from './i18n.js?v=20261226051401';
```
Den Versionsstempel `?v=…` genau so schreiben wie bei den anderen Importen der Datei.

| Aufruf | Wofür |
|---|---|
| `t(key, werte)` | reiner Text: `textContent`, `setAttribute`, Canvas, `el.placeholder` |
| `th(key, werte)` | alles, was in eine HTML-Zeichenkette/Vorlage kommt (Inhalt **und** Attribute wie `aria-label="${th('…')}"`). Entschärft Text und Werte. Also **nicht** zusätzlich `esc()`. |
| `roh('<svg …>')` | fertiges HTML als Wert für `th()` |
| `zahl(n)` | ganze Zahl mit Tausendertrennung (ersetzt `Math.round(n).toLocaleString('de-DE')`) |
| `dez(n, von, bis)` | Nachkommastellen (ersetzt `.toFixed(1).replace('.', ',')` und `toLocaleString('de-DE', {…})`) |
| `km(meter)` · `kmh(v)` · `prozent(0…100)` · `plus(n)` | Zahl mit Einheit/Vorzeichen in der Sprache |
| `uhr(s)` | Spielzeit 1:23 · `dauer(ms)` Restzeit in Worten · `datum(d, opt)` · `uhrzeit(d)` · `aufzaehlung(liste)` |
| `beiWechsel(fn)` | läuft nach einem Sprachwechsel |

Einfache Marken im Text sind erlaubt (`<b> <strong> <em> <i> <small> <span> <u> <br> <p> <ul> <li> <h3>`), ohne Eigenschaften. Braucht ein Teil eine Klasse, kommt er als Wert: `th('x.y', { n: roh('<b class="z">5</b>') })`.

## Katalog

Quelle ist `tools/sprachen/quelle/<bereich>.json`. Jeder Bearbeiter schreibt **nur** in seine eigene(n) Datei(en):

```json
{
  "garage.filter.owned": { "de": "Im Besitz", "wo": "Garage, Filterleiste: zeigt nur Autos, die dem Spieler gehören", "max": 14 },
  "pass.level.skip": { "de": "{count, plural, one {# Stufe überspringen} other {# Stufen überspringen}}", "wo": "Battle Pass, Kaufknopf. count = Anzahl gekaufter Stufen", "max": 26 }
}
```
- **Schlüssel**: englisch, `bereich.stelle.bedeutung`, camelCase, beschreibt die Bedeutung, nicht den Wortlaut. Eine Bedeutung = ein Schlüssel. Gleicher deutscher Text mit anderer Bedeutung = eigener Schlüssel („Pass“ = Battle Pass ≠ Alpenpass; „Überholen“ = Fahrmanöver; „Tauschen“ = Aufgabe oder Währung; „Runde“ = Fahrt oder Duellrunde; „Stufe“ = Pass, Tuning oder Erfolg; „frei“ = Spur frei / gratis / freigeschaltet).
- `de`: exakt der bisherige Text. `wo`: Bildschirm, Aktion, Bedeutung mehrdeutiger Wörter, was die Platzhalter enthalten. Das lesen die Übersetzer, die das Spiel nicht sehen. `max`: ungefähr verfügbare Zeichen, wenn es eng ist (Knöpfe, HUD, Reiter, Etiketten). `"gleich": true`, wenn der Text in anderen Sprachen unverändert bleiben darf (Eigennamen, „XP“, „1v1“).
- Allgemeines steht in `common.json` (OK, Zurück, Schließen, Münzen, Einheiten, Zeiten …): benutzen, nicht verändern, nicht doppelt anlegen.
- **Ganze Aussagen** mit benannten Platzhaltern. Nie Sätze zusammenkleben (`'Noch ' + n + ' Tage'`), nie „s“ oder „n“ anhängen, keine Satzteile in eigenen Schlüsseln. Mehrzahl immer mit `plural` (deutsche Formen `one`/`other`, bei Bedarf `=0`). Zahlen als **Zahl** übergeben (dann stimmt Mehrzahl und Format), Codes/IDs/Versionen/Kennzeichen als Zeichenkette.
- Keine geschweiften Klammern im Text ausser für Platzhalter. Ein Apostroph ist ein normales Zeichen.
- Verschachtelte Übersetzung als Funktion übergeben: `t('a.b', { car: () => t('c.d') })`.
- Unveränderlich, nicht in den Katalog: Highway Overdose, Automarken und Modellnamen, Fahrernamen, Kennzeichen, Codes, IDs, Ortsnamen und Beschriftung der deutschen Autobahnschilder (Canvas-Schilder der Strecke), Künstler/Musiktitel. Fantasienamen von Gegnern/Titeln/Rahmen, die eine Bedeutung tragen („Autobahnkönig“, „Der Professor“), kommen in den Katalog.

## Daten mit Texten

Module exportieren Tabellen mit deutschen Texten (`{ k: 'geister', n: 'Geisterfahrer' }`). **Form der Tabelle beibehalten**, damit andere Module unverändert funktionieren: aus dem Textfeld wird ein Getter:
```js
{ k: 'geister', get n() { return t('mode.wrongway.name'); }, … }
```
So stimmt der Text auch nach einem Sprachwechsel. Vorsicht bei `{ ...eintrag }`, `Object.assign`, `JSON.stringify`, `structuredClone`: das friert den Text ein. Dann den Schlüssel/die ID weitergeben oder den Getter neu anlegen. Texte, die beim Laden des Moduls in Konstanten landen (`const TXT = t('…')`), sind verboten: erst beim Anzeigen übersetzen.

**Kennung ≠ Anzeige.** Wird ein deutscher Text gespeichert, verglichen, als Schlüssel/Dateiname/CSS-Klasse benutzt oder an den Server geschickt (Titelname, Modus, Kategorie, Fehlercode), bleibt diese Kennung **unverändert**; nur die Anzeige wird übersetzt (Nachschlagefunktion Kennung → `t(…)`). Alte Spielstände und ältere Spielversionen müssen weiter funktionieren. Neue gespeicherte Texte: `{ key, werte }` ablegen statt Fertigtext; alte Fertigtexte weiter anzeigen können. Nie übersetzten Text vergleichen (`if (title === 'Crash')`), sondern eine ID.

**Servermeldungen**: bekannte Codes/Meldungen auf Schlüssel abbilden, Unbekanntes → `t('common.error.unknown')`. Rohtext vom Server nie anzeigen.

## Sprachwechsel ohne Neustart

`t()`/`th()`/`zahl()` … merken sich ihre Ergebnisse; beim Wechsel wird alles Sichtbare automatisch umgestellt, **wenn der ganze Textknoten bzw. das ganze Attribut aus einem Aufruf stammt**. Deshalb:
- Pro Textknoten genau ein Aufruf. Statt `` `${th('a')} · ${th('b')}` `` besser ein Schlüssel mit Platzhaltern oder je ein `<span>` … nur, wenn das Aussehen gleich bleibt; sonst ein Schlüssel mit Werten als Funktion.
- Texte, die ein Modul nur bei geändertem Wert neu setzt (HUD: `if (x !== alt) el.textContent = …`), brauchen `beiWechsel(() => { alt = null; })` oder ein erneutes Zeichnen. Canvas-/Textur-Texte ebenso neu zeichnen.
- Ein Sprachwechsel darf nichts auslösen: keine Runde, keinen Kauf, keine Belohnung, keinen Aufruf an den Server, keine zurückgesetzte Auswahl.
- Inhalte von Spielern (Fahrername, Nachricht, Kennzeichen, Code) in Elementen mit `translate="no"`, damit ein Fahrer namens „Garage“ nicht übersetzt wird.
- Keine Übersetzung im Renderloop: Text nur bei geändertem Wert setzen. Bei Texten je Bild das Ergebnis selbst merken und bei `beiWechsel` verwerfen.

## Schrift und Richtung

- Keine erzwungene Grossschreibung im Code (`toUpperCase()`): `gross(text)` oder CSS. Steht ein Text heute in Grossbuchstaben im Code (`'POLIZEI'`), bleibt er so im Katalog; im `wo` vermerken: „GROSSBUCHSTABEN, wo die Schrift das kennt“.
- Canvas-Texte: Schriftfamilie über `schrift()` aus i18n.js, wenn der Text übersetzt wird.
- Kein neues `left/right` in Inline-Stilen für Texte; `inset-inline-start`, `margin-inline`, `text-align: start` sind erwünscht.

## Vorgehen

1. Datei ganz lesen, `node --expose-internals tools/sprachen/rohtexte.mjs --datei=<datei.js>` zeigt gefundene Rohtexte (Heuristik: findet nicht alles, meldet auch Bezeichner).
2. Umbauen, Quelle schreiben, `node --check src/<datei>.js`, `node tools/sprachen/bauen.mjs` (prüft doppelte Schlüssel; Fehler in fremden Dateien nur melden).
3. Rohtextsuche erneut: nur noch Bezeichner/Eigennamen übrig. Kein `toLocaleString('de-DE')`, kein `.replace('.', ',')` mehr in der Datei.
4. Nur die eigenen Dateien ändern. Zeilenenden (CRLF) und Stil der Datei behalten. Braucht eine fremde Datei eine Anpassung: im Bericht nennen, nicht selbst ändern.
