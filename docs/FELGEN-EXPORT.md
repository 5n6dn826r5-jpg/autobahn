# Felgen – Exportvorgaben und Freischaltung

Für Claude Code und für den Export aus Blender. Alle Felgen sind zentral in `src/optik.js` eingetragen (`WHEELS`, `SERIES_WHEELS`).
Ein Eintrag wird **nur** über sein Feld `status` freigeschaltet. Eine Datei im Ordner allein schaltet nichts frei.

## 1. Dateiformat

| Punkt | Vorgabe |
|---|---|
| Format | glTF 2.0 binär (`.glb`), ohne Draco und ohne Meshopt |
| Einheit | 1 Einheit = 1 Meter (Blender: Unit Scale 1.0, Metrisch) |
| Achsen | +Y nach oben (Blender-Export „+Y Up“ an) |
| Ausrichtung | Radachse entlang **X**, Außenseite (Speichenseite) zeigt nach **+X** |
| Drehpunkt (Pivot) | genau in der Radnabe: Mitte der Achse und Mitte der Felgenbreite |
| Transformationen | alle angewendet (Ctrl+A: Location, Rotation, Scale), Objekt bei 0/0/0 |
| Geometrie | trianguliert, Normalen korrekt nach außen, keine losen Vertices |
| Umfang | höchstens ca. 6.000 Dreiecke pro Rad (Felge plus Reifen) |
| Texturen | möglichst keine; falls nötig höchstens 512 × 512, eingebettet |

Im Spiel zeigt die Autofront nach −Z, +X ist also die rechte Fahrzeugseite. Exportiert wird darum **ein rechtes Rad**; für die linke Seite wird es beim Einbau gespiegelt.

## 2. Mesh- und Materialnamen

Jedes Teil ist ein eigenes Mesh mit gleichnamigem Material:

| Name | Inhalt | Im Spiel |
|---|---|---|
| `rim` | Felgenstern, Felgenbett, Lippe | bekommt die gewählte Felgenfarbe |
| `rimAccent` | Schrauben, Nabendeckel, polierte Lippe (optional) | bleibt wie exportiert |
| `tire` | Reifen | bleibt schwarz/gummi |

Keine Bremse und keinen Bremssattel exportieren: Die bleiben vom Auto.

## 3. Dateinamen und Ablage

Ordner: `models/wheels/` im Repo.

| Was | Dateiname |
|---|---|
| Tuningfelge, eine Größe | `<id>.glb`, z. B. `shiden-6r.glb` |
| Tuningfelge, weitere Größe | `<id>_<zoll>x<breite>.glb`, z. B. `shiden-6r_18x9.5.glb` |
| Serienfelge eines Autos | `serie-<autoId>.glb`, z. B. `serie-e60.glb` |

Die IDs stehen fest und dürfen nicht umbenannt werden (gespeicherte Käufe hängen daran):

| ID | Name im Spiel | Vorbild (nur intern) | geplanter Preis | Status |
|---|---|---|---|---|
| `shiden-6r` | Shiden 6R | RAYS TE37 SAGA S-plus | 3.000 CR | geplant |
| `raiko-ts2` | Raikō TS-2 | Enkei RPF1 | 3.000 CR | geplant |
| `corsa-wr` | Corsa WR | OZ Superturismo WRC | 3.000 CR | geplant |
| `maschenwerk-lx` | Maschenwerk LX | BBS LM | 3.000 CR | geplant |
| `kogei-s1` | Kōgei S1 | WORK Meister S1 3P | 3.000 CR | geplant |
| `aero-flux-5` | Aero Flux 5 | Vossen HF-5 | 3.000 CR | geplant |

Serienfelgen: ein Eintrag `serie-<autoId>` je Auto aus `src/marken.js`, Status `ausstehend`.

## 4. Größen

Größen werden als `Zoll x Breite` geschrieben (z. B. `18x9.5`). Die vorbereiteten Größen stehen im Feld `sizes` des Eintrags.
Sie werden im Spiel erst angezeigt, wenn sie für ein Auto geprüft sind (Feld `fits`).

Im Modell gilt:
- Felgendurchmesser = Zoll × 0,0254 m (Felgenhorn, ohne Reifen).
- Felgenbreite = Breite × 0,0254 m (Maulweite).
- Reifen-Außendurchmesser so wie das Serienrad des Autos, damit das Auto nicht höher oder tiefer steht.

## 5. Freischalten (Ablauf für Claude Code)

1. Datei nach `models/wheels/` legen (Namen wie oben).
2. Auf dem echten Spielmodell prüfen, je Auto und je Achse: Durchmesser, Breite, Abstand zu Kotflügel, Bremse und Federbein, Rad dreht sauber, kein Durchstechen beim Einfedern.
3. Nur geprüfte Größen in `fits` eintragen, getrennt für vorne und hinten:
   ```js
   fits: { e60: { front: '18x8.5', rear: '18x9.5' }, rs6: { front: '20x9.5', rear: '20x9.5' } }
   ```
4. Erst danach `status: 'aktiv'` setzen. Ohne Eintrag in `fits` bleibt die Felge für dieses Auto „passt nicht“.
5. Kauf- und Montagelogik (`buyWheel`, `mountWheel`) prüfen den Status und `fits` selbst; Platzhalter können weder gekauft noch montiert werden.
6. Gekaufte Sätze und die Serienfelge lassen sich danach kostenlos wieder montieren.
7. Serienfelgen (`serie-<autoId>`): erst nach Prüfung auf `aktiv` stellen und bewusst einschalten. Bis dahin fährt jedes Auto mit seinen bisherigen Rädern.
