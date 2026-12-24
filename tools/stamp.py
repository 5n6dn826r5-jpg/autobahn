"""Versionsnummer an alle eigenen Dateien hängen, damit Handys nach einem Update nie alte
und neue Dateien mischen (GitHub Pages und Browser speichern Dateien bis zu 10 Minuten).
Erneuert danach die Offline-Liste in sw.js (tools/dateiliste.py) – daran erkennt der Service Worker eine neue Fassung.
Aufruf vor jedem Hochladen:  python3 tools/stamp.py   (unter Windows: python tools/stamp.py)"""
import re, sys, time, pathlib
sys.dont_write_bytecode = True
import dateiliste
from dateiliste import lies, schreib             # UTF-8, Zeilenenden bleiben wie sie sind

root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%Y%m%d%H%M%S')

idx = root / 'index.html'
s = lies(idx)
# alle eigenen Skripte und Stylesheets sowie das Manifest – neue Dateien kommen von selbst dazu
s = re.sub(r'((?:href|src)=")((?!https?:|//|data:)[^"?#]+\.(?:js|css|webmanifest))(\?v=[0-9]+)?"', lambda m: f'{m.group(1)}{m.group(2)}?v={v}"', s)
# Anzahl der Spieldateien fürs Ladebild (Fortschritt beim Herunterladen)
# (src/bestaetigung.js gehört nur zur Bestätigungsseite und wird vom Spiel nie geladen)
s = re.sub(r'data-mods="[0-9]+"', f'data-mods="{len([f for f in (root / "src").glob("*.js") if f.name != "bestaetigung.js"]) + 1}"', s)
schreib(idx, s)

# Bestätigungsseite nach der Registrierung: eigene Dateien ebenfalls versionieren
bp = root / 'bestaetigung.html'
if bp.exists():
    b = lies(bp)
    b = re.sub(r'(src/bestaetigung\.js|bestaetigung/(?:rueckweg|ansicht)\.js|bestaetigung/bestaetigung\.css)(\?v=[0-9]+)?"', lambda m: f'{m.group(1)}?v={v}"', b)
    schreib(bp, b)

for f in (root / 'src').glob('*.js'):
    s = lies(f)
    s = re.sub(r"""(from\s+['"])(\.{1,2}/[^'"?]+\.js)(\?v=[0-9]+)?(['"])""", lambda m: f'{m.group(1)}{m.group(2)}?v={v}{m.group(4)}', s)
    s = re.sub(r"""(import\(\s*['"])(\.{1,2}/[^'"?]+\.js)(\?v=[0-9]+)?(['"])""", lambda m: f'{m.group(1)}{m.group(2)}?v={v}{m.group(4)}', s)
    schreib(f, s)

l = dateiliste.erneuere_sw(root)
for x in l.fehler:
    print('FEHLER', x)
print('Version', v, f'· Offline-Liste: {len(l.kern)} + {len(l.grund)} Dateien')
sys.exit(1 if l.fehler else 0)
