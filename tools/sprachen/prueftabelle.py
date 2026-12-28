"""Prüftabelle Deutsch – Aargauisch als Excel-Datei (ohne Zusatzpakete).
   python tools/sprachen/prueftabelle.py aus          schreibt docs/sprachen/PRUEFTABELLE-AARGAU.xlsx
   python tools/sprachen/prueftabelle.py ein [datei]  übernimmt die Spalte „Deine Korrektur“ nach tools/sprachen/arbeit/gsw-CH-x-aargau/zzz-nutzer.txt
   Danach: node tools/sprachen/paket.mjs ein gsw-CH-x-aargau
   Unsichere Stellen stehen in docs/sprachen/unsicher-aargau.json: [{ "nummer": 18, "grund": "…", "alternative": "…" }]"""
import glob, json, os, re, sys, zipfile
from xml.sax.saxutils import escape
W = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CODE = 'gsw-CH-x-aargau'
P = lambda *a: os.path.join(W, *a)
lies = lambda p: json.load(open(p, encoding='utf-8'))
KOPF = ['Nr.', 'Bildschirm', 'Deutsch', 'Schwiizerdütsch (Aargau)', 'Kontext', 'Platzhalter', 'Unsicher, weil', 'Alternative', 'Deine Korrektur']
BREIT = [7, 20, 46, 46, 44, 16, 44, 34, 46]
BEREICH = [('Start und Einstellungen', r'^(start|system|language|onboard|tutorial|home|settings|pause|gate|update|install)\.'), ('Garage und Tuning', r'^(garage|garageList|tuning|optic|glow|car|vehicle|kit|bodykit|custom|page\.(garage|tuning))'),
  ('Fahrt', r'^(run|score|event|hud|police|control|ghost|timetrial|timeTrial|result|audio|world|mode|replay|common)'), ('Crash und Ergebnis', r'^(crash|mastery|page\.result|unlock)'), ('Aufgaben und Post', r'^(tasks|mail|daily|page\.(tasks|mail|daily))'),
  ('Battle Pass', r'^(pass|cosmetics|titles|title|page\.pass)'), ('Shop', r'^(shop|buy|delivery|wallet)'), ('Rivalen und 1v1', r'^(rivals|rival|duel)'), ('Profil, Konto, Erfolge', r'.')]
SONDER = r'\{[^{},]+'
def zeilen():
    q = {}
    for f in sorted(glob.glob(P('tools/sprachen/quelle/*.json'))): q.update(lies(f))
    t = lies(P('data/sprachen', CODE + '.json'))['texte']; idx = lies(P('tools/sprachen/arbeit/index.json'))
    try: uns = {int(x['nummer']): x for x in lies(P('docs/sprachen/unsicher-aargau.json'))}
    except FileNotFoundError: uns = {}
    for n, k in enumerate(idx):
        if k not in q or k not in t: continue
        v = q[k]; u = uns.get(n, {}); feld = ' '.join(sorted({m + '}' for m in re.findall(SONDER, v['de']) if re.fullmatch(r'\{\w+', m)}))
        yield [n, next(b for b, r in BEREICH if re.search(r, k)), v['de'], t[k], v.get('wo', ''), feld, u.get('grund', ''), u.get('alternative', ''), '']
def blatt(daten):
    sp = lambda i: chr(65 + i); o = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols>']
    o += [f'<col min="{i+1}" max="{i+1}" width="{b}" customWidth="1"/>' for i, b in enumerate(BREIT)] + ['</cols><sheetData>']
    for z, werte in enumerate([KOPF, *daten], 1):
        o.append(f'<row r="{z}">')
        for i, w in enumerate(werte):
            s = 1 if z == 1 else 3 if i == 8 else 4 if werte[6] and i in (3, 6, 7) else 2
            o.append(f'<c r="{sp(i)}{z}" s="{s}"><v>{w}</v></c>' if isinstance(w, int) else f'<c r="{sp(i)}{z}" s="{s}" t="inlineStr"><is><t xml:space="preserve">{escape(w)}</t></is></c>')
        o.append('</row>')
    o.append(f'</sheetData><autoFilter ref="A1:{sp(len(KOPF)-1)}{len(daten)+1}"/></worksheet>'); return ''.join(o)
def aus():
    alle = list(zeilen()); unsicher = [z for z in alle if z[6]]; ziel = P('docs/sprachen/PRUEFTABELLE-AARGAU.xlsx')
    H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'; R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'; M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
    rand = '<border><left/><right/><top/><bottom/><diagonal/></border>'; ff = lambda c: f'<fill><patternFill patternType="solid"><fgColor rgb="FF{c}"/></patternFill></fill>'
    ausr = '<alignment vertical="top" wrapText="1"/>'
    stil = f'{H}<styleSheet xmlns="{M}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>{ff("B0182C")}{ff("EAF4EA")}{ff("FFF1CC")}</fills><borders count="1">{rand}</borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/>' + ''.join(f'<xf fontId="{a}" fillId="{b}" applyFont="1" applyFill="1" applyAlignment="1">{ausr}</xf>' for a, b in ((1, 2), (0, 0), (0, 3), (0, 4))) + '</cellXfs></styleSheet>'
    with zipfile.ZipFile(ziel, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml', f'{H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + ''.join(f'<Override PartName="/xl/worksheets/sheet{i}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' for i in (1, 2)) + '</Types>')
        z.writestr('_rels/.rels', f'{H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="{R}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        z.writestr('xl/workbook.xml', f'{H}<workbook xmlns="{M}" xmlns:r="{R}"><sheets><sheet name="Zuerst ansehen" sheetId="1" r:id="rId1"/><sheet name="Alle Texte" sheetId="2" r:id="rId2"/></sheets></workbook>')
        z.writestr('xl/_rels/workbook.xml.rels', f'{H}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + ''.join(f'<Relationship Id="rId{i}" Type="{R}/worksheet" Target="worksheets/sheet{i}.xml"/>' for i in (1, 2)) + f'<Relationship Id="rId3" Type="{R}/styles" Target="styles.xml"/></Relationships>')
        z.writestr('xl/styles.xml', stil); z.writestr('xl/worksheets/sheet1.xml', blatt(unsicher)); z.writestr('xl/worksheets/sheet2.xml', blatt(alle))
    print(f'{ziel}: {len(alle)} Texte, davon {len(unsicher)} unsicher')
def ein(datei):
    import xml.etree.ElementTree as E
    N = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'; neu = {}
    with zipfile.ZipFile(datei) as z:
        gem = [''.join(t.text or '' for t in s.iter(N + 't')) for s in E.fromstring(z.read('xl/sharedStrings.xml')).findall(N + 'si')] if 'xl/sharedStrings.xml' in z.namelist() else []
        for name in sorted(n for n in z.namelist() if re.fullmatch(r'xl/worksheets/sheet\d+\.xml', n)):
            for r in E.fromstring(z.read(name)).iter(N + 'row'):
                w = {}
                for c in r.findall(N + 'c'):
                    v = c.find(N + 'v'); x = ''.join(t.text or '' for t in c.iter(N + 't')) if c.get('t') == 'inlineStr' else (gem[int(v.text)] if c.get('t') == 's' else v.text) if v is not None else ''; w[re.match(r'[A-Z]+', c.get('r')).group()] = x
                if re.fullmatch(r'\d+(\.0)?', w.get('A', '')) and w.get('I', '').strip(): neu[int(float(w['A']))] = w['I'].strip()
    ziel = P('tools/sprachen/arbeit', CODE, 'zzz-nutzer.txt'); alt = {}
    if os.path.exists(ziel): alt = {int(l.split('|', 1)[0]): l.split('|', 1)[1] for l in open(ziel, encoding='utf-8').read().splitlines() if '|' in l}
    alt.update({n: t.replace('\n', '\\n').replace('|', '¦') for n, t in neu.items()})
    open(ziel, 'w', encoding='utf-8', newline='\n').write(''.join(f'{n}|{t}\n' for n, t in sorted(alt.items()))); print(f'{len(neu)} Korrekturen → {ziel}\nJetzt: node tools/sprachen/paket.mjs ein {CODE}')
if __name__ == '__main__':
    if sys.argv[1:2] == ['ein']: ein(sys.argv[2] if len(sys.argv) > 2 else P('docs/sprachen/PRUEFTABELLE-AARGAU.xlsx'))
    else: aus()
