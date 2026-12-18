"""Versionsnummer an alle eigenen Dateien hängen, damit Handys nach einem Update nie alte
und neue Dateien mischen (GitHub Pages und Browser speichern Dateien bis zu 10 Minuten).
Aufruf vor jedem Hochladen:  python3 tools/stamp.py"""
import re, time, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
v = time.strftime('%Y%m%d%H%M%S')

idx = root / 'index.html'
s = idx.read_text()
s = re.sub(r'(src/main\.js|src/gate\.js|assets/menus/(?:paddock|pakete|diamanten)\.css|style\.css|manifest\.webmanifest)(\?v=[0-9]+)?"', lambda m: f'{m.group(1)}?v={v}"', s)
# Anzahl der Spieldateien fürs Ladebild (Fortschritt beim Herunterladen)
s = re.sub(r'data-mods="[0-9]+"', f'data-mods="{len(list((root / "src").glob("*.js"))) + 1}"', s)
idx.write_text(s)

for f in (root / 'src').glob('*.js'):
    s = f.read_text()
    s = re.sub(r"""(from\s+['"])(\.{1,2}/[^'"?]+\.js)(\?v=[0-9]+)?(['"])""", lambda m: f'{m.group(1)}{m.group(2)}?v={v}{m.group(4)}', s)
    s = re.sub(r"""(import\(\s*['"])(\.{1,2}/[^'"?]+\.js)(\?v=[0-9]+)?(['"])""", lambda m: f'{m.group(1)}{m.group(2)}?v={v}{m.group(4)}', s)
    f.write_text(s)
print('Version', v)
