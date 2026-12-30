"""Welche Dateien braucht das Spiel? Abgeleitet aus index.html, allen Importen, den Stylesheets und den Pfaden im Code.
Damit fehlt nach einer neuen Datei nie etwas in der Offline-Liste (sw.js) oder in der iPhone-App (ios-app/www).

  python tools/dateiliste.py                 Liste in sw.js erneuern (macht tools/stamp.py automatisch)
  python tools/dateiliste.py --pruefen       nur prüfen: sw.js aktuell, alle Dateien vorhanden (Exit-Code 1 bei Fehler)
  python tools/dateiliste.py --ordner DIR    prüfen, ob DIR (z. B. ios-app/www) alles enthält, was das Spiel lädt

KERN  = ohne diese Dateien startet das Spiel nicht: Seite, Code, Stylesheets, three.js, Schriften. Der Service Worker
        schaltet eine neue Fassung erst frei, wenn sie alle da sind.
GRUND = Bilder, Töne und das Startauto für eine Fahrt ohne Netz; fehlt davon etwas, startet das Spiel trotzdem.
Ein „?“ am Ende bedeutet: wird mit ?v=<Version> geladen."""
import json, pathlib, posixpath, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
ANFANG, ENDE = '// <liste> von tools/dateiliste.py erzeugt, nicht von Hand ändern', '// </liste>'
BILD = r'(?:webp|png|jpg|jpeg|svg|ico|gif)'


def lies(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def schreib(p, s):
    with open(p, 'w', encoding='utf-8', newline='') as f:
        f.write(s)


def ohne_kommentare(js):
    js = re.sub(r'/\*.*?\*/', '', js, flags=re.S)
    return re.sub(r'^\s*//.*$', '', js, flags=re.M)


class Liste:
    def __init__(self, root=ROOT):
        self.root = pathlib.Path(root)
        self.fehler, self.hinweise, self.kern, self.grund = [], [], ['./'], []
        self.html = lies(self.root / 'index.html')
        m = re.search(r'src/main\.js\?v=([0-9]+)', self.html)
        self.version = m.group(1) if m else '0'
        if not m:
            self.fehler.append('index.html: src/main.js ohne ?v=')
        self._html()
        self._code()
        self._sprachen()
        self._styles()
        self._grund()

    # ------------------------------------------------------------ Hilfen
    def _da(self, pfad, woher):
        if not (self.root / pfad).is_file():
            self.fehler.append(f'{woher}: {pfad} fehlt')
            return False
        return True

    def _dazu(self, liste, pfad, v, woher):
        if not self._da(pfad, woher):
            return
        eintrag = pfad + ('?' if v else '')
        anders = pfad if v else pfad + '?'
        if anders in self.kern and liste is self.kern:
            self.fehler.append(f'{woher}: {pfad} wird mit und ohne ?v= geladen (doppelt)')
        if eintrag not in self.kern and eintrag not in liste:
            liste.append(eintrag)

    # ------------------------------------------------------------ KERN
    def _html(self):
        self.karte = json.loads(re.search(r'<script type="importmap">(.*?)</script>', self.html, re.S).group(1))['imports']
        self.start = []
        for url in re.findall(r'(?:href|src)="([^"#:]+)"', self.html):
            pfad, _, q = url.partition('?')
            if re.search(r'\.(?:css|js|webmanifest)$', pfad):
                if not q:
                    self.fehler.append(f'index.html: {pfad} ohne ?v= (tools/stamp.py ausführen)')
                elif q != f'v={self.version}':
                    self.fehler.append(f'index.html: {pfad} mit anderer Version ({q})')
                if pfad.endswith('.js'):
                    self.start.append(pfad)
                self._dazu(self.kern, pfad, bool(q), 'index.html')

    def _code(self):
        """alle Module, die von den Start-Skripten aus erreichbar sind"""
        offen, gesehen = list(self.start), set(self.start)
        self.module = []
        while offen:
            datei = offen.pop(0)
            if not (self.root / datei).is_file():
                continue
            self.module.append(datei)
            js = ohne_kommentare(lies(self.root / datei))
            # AudioWorklets werden nicht importiert, sondern über addModule geladen: für den Start ohne Netz genauso nötig
            js = re.sub(r'addModule\(new URL\(`(\./[\w-]+\.js)\$\{V\}`', rf"import '\1?v={self.version}'", js)
            for spec in re.findall(r"""(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([\w@./?=-]+)['"]""", js):
                ziel, _, q = self.karte.get(spec, spec).partition('?')
                if spec in self.karte:
                    ziel = posixpath.normpath(ziel)
                elif ziel.startswith('.'):
                    ziel = posixpath.normpath(posixpath.join(posixpath.dirname(datei), ziel))
                else:
                    self.fehler.append(f'{datei}: Import „{spec}“ ohne Eintrag in der Importmap')
                    continue
                if q and q != f'v={self.version}':
                    self.fehler.append(f'{datei}: {ziel} mit anderer Version ({q})')
                if datei.startswith('src/') and ziel.startswith('src/') and not q:
                    self.fehler.append(f'{datei}: {ziel} ohne ?v= (tools/stamp.py ausführen)')
                self._dazu(self.kern, ziel, bool(q), datei)
                if ziel not in gesehen:
                    gesehen.add(ziel)
                    offen.append(ziel)

    def _sprachen(self):
        """Rückfallsprachen gehören zum KERN. Das Paket der benutzten Sprache holt der Service Worker selbst dazu (sw.js, sprachpakete)."""
        js = lies(self.root / 'src/sprachstart.js')
        self.sprachen = re.findall(r"\{ ?k: '([\w-]+)'", js)
        if len(self.sprachen) < 2:
            self.fehler.append('src/sprachstart.js: Sprachliste nicht gefunden')
        for k in ('de', 'en'):
            self._dazu(self.kern, f'data/sprachen/{k}.json', True, 'Rückfallsprache')
        for k in self.sprachen:
            self._da(f'data/sprachen/{k}.json', 'src/sprachstart.js')

    def _styles(self):
        """Schriften gehören zum KERN, Bilder zum GRUND"""
        self.stylebilder = []
        for css in [e.rstrip('?') for e in self.kern if e.rstrip('?').endswith('.css')]:
            for url in re.findall(r"""url\(\s*['"]?([^'")]+)['"]?\s*\)""", re.sub(r'/\*.*?\*/', '', lies(self.root / css), flags=re.S)):
                url = url.partition('?')[0].partition('#')[0]
                if not url or ':' in url:
                    continue
                pfad = posixpath.normpath(posixpath.join(posixpath.dirname(css), url))
                if re.search(r'\.(?:woff2?|ttf)$', pfad):
                    self._dazu(self.kern, pfad, False, css)
                else:
                    self.stylebilder.append((pfad, css))

    # ------------------------------------------------------------ GRUND
    def _grund(self):
        d = lambda pfad, v=False, woher='tools/dateiliste.py': self._dazu(self.grund, pfad, v, woher)
        for url in re.findall(r'(?:href|src|content)="([^"#:?]+\.' + BILD + ')"', self.html):
            if 'og-image' not in url:                       # Vorschaubild für soziale Netze, lädt das Spiel nie
                d(url, woher='index.html')
        for i in json.loads(lies(self.root / 'manifest.webmanifest'))['icons']:
            d(i['src'], woher='manifest.webmanifest')
        for pfad, css in self.stylebilder:
            d(pfad, woher=css)
        # feste Pfade im Code (Pfade mit ${…} kommen beim Benutzen dazu)
        for datei in [m for m in self.module if m.startswith('src/')]:
            for pfad in re.findall(r"""['"`(]((?:assets|brand|icons|fonts)/[A-Za-z0-9_./-]+\.(?:""" + BILD[3:-1] + r"""|woff2))""", ohne_kommentare(lies(self.root / datei))):
                if (self.root / pfad).is_file():
                    d(pfad, woher=datei)
                else:                                       # z. B. Kennzeichenschriften für Länder, die es noch nicht gibt
                    self.hinweise.append(f'{datei}: {pfad} gibt es nicht')
        # Menübilder (Kapitel, Pakete, Welten), auch die mit zusammengesetztem Pfad
        for f in sorted((self.root / 'assets/menus').rglob('*')):
            if re.search(r'\.' + BILD + '$', f.name):
                d(f.relative_to(self.root).as_posix())
        # Startauto mit Bild, Motor und deutschem Kennzeichen; Töne laut Tonliste
        mv = re.search(r'MODEL_V = ([0-9]+)', lies(self.root / 'src/glbcar.js'))
        self.modell_v = mv.group(1) if mv else '0'
        if self._da('models/cars/golf.glb', 'Startauto'):
            v = re.search(r"^  golf: \{.*?\bv: (\d+)", lies(self.root / 'src/glbcar.js'), re.M)      # eigene Modellnummer des Autos geht vor
            self.grund.append(f'models/cars/golf.glb?v={v.group(1) if v else self.modell_v}')
        # NPC-Verkehr: Karosserien gehören zur ersten Fahrt ohne Netz
        nv = re.search(r'NPC_V = ([0-9]+)', lies(self.root / 'src/npccars.js'))
        for f in sorted((self.root / 'models/npc').glob('*.glb')):
            self.grund.append(f'models/npc/{f.name}?v={nv.group(1) if nv else 0}')
        d('assets/cars/golf.webp')
        for f in ('data/plates/index.json', 'data/plates/DE.json', 'data/kuerzel.json', 'sounds/manifest.json'):
            d(f, True)
        for dateien in json.loads(lies(self.root / 'sounds/manifest.json'))['sounds'].values():
            for f in dateien:
                d('sounds/' + f, True, 'sounds/manifest.json')

    # ------------------------------------------------------------ Ausgabe
    def pfade(self):
        return ['index.html' if e == './' else e.partition('?')[0] for e in self.kern + self.grund]

    def block(self):
        def js(name, liste):
            zeilen, z = [], ' '
            for e in liste:
                if len(z) + len(e) > 170:
                    zeilen.append(z)
                    z = ' '
                z += f" '{e}',"
            return f'const {name} = [\n' + '\n'.join(zeilen + [z]) + '\n];'
        return '\n'.join([ANFANG, f"const VERSION = '{self.version}';", js('KERN', self.kern), js('GRUND', self.grund), ENDE])


def ersetzt(sw, liste):
    a, e = sw.index(ANFANG), sw.index(ENDE) + len(ENDE)
    nl = '\r\n' if '\r\n' in sw else '\n'
    return sw[:a] + liste.block().replace('\n', nl) + sw[e:]


def erneuere_sw(root=ROOT):
    """Liste in sw.js neu schreiben; gibt die Liste zurück"""
    l = Liste(root)
    p = pathlib.Path(root) / 'sw.js'
    alt = lies(p)
    neu = ersetzt(alt, l)
    if neu != alt:
        schreib(p, neu)
    return l


def pruefe_ordner(l, ordner):
    """Enthält der Ordner alles, was index.html, Importe, Stylesheets und feste Pfade nennen – und alle Ordner, die das Spiel nachlädt?"""
    ziel = pathlib.Path(ordner)
    fehlt = [p for p in dict.fromkeys(l.pfade()) if not (ziel / p).is_file()]
    for d in ('models/cars', 'models/cockpit', 'models/tuning', 'models/npc', 'assets/cars', 'assets/pass', 'assets/marken', 'assets/plates', 'data/plates', 'data/sprachen'):
        for f in (l.root / d).rglob('*'):
            r = f.relative_to(l.root)
            if f.is_file() and not (ziel / r).is_file():
                fehlt.append(r.as_posix())
    return fehlt


if __name__ == '__main__':
    arg = sys.argv[1:]
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    if arg[:1] == ['--ordner']:
        l = Liste()
        fehler = l.fehler + [f'{arg[1]}: {p} fehlt' for p in pruefe_ordner(l, arg[1])]
    elif arg[:1] == ['--pruefen']:
        l = Liste()
        sw = lies(ROOT / 'sw.js')
        fehler = l.fehler + ([] if ersetzt(sw, l) == sw else ['sw.js: Liste ist veraltet (python tools/dateiliste.py ausführen)'])
    else:
        l = erneuere_sw()
        fehler = l.fehler
    for h in l.hinweise:
        print('Hinweis:', h)
    for f in fehler:
        print('FEHLER', f)
    gr = lambda liste: sum((l.root / (e.partition('?')[0] if e != './' else 'index.html')).stat().st_size for e in liste) / 1e6
    print(f'Version {l.version}: KERN {len(l.kern)} Dateien ({gr(l.kern):.1f} MB), GRUND {len(l.grund)} Dateien ({gr(l.grund):.1f} MB), {len(l.module)} Module')
    sys.exit(1 if fehler else 0)
