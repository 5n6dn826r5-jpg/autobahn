#!/usr/bin/env python3
"""Schreibt die Länder-Prüfliste in docs/KENNZEICHEN-FORTSCHRITT.md (zwischen den TABELLE-Markern).
Quelle ist data/plates/index.json (Statusfelder je Land). Der übrige Text der Datei bleibt unverändert."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
IDX = ROOT / 'data' / 'plates' / 'index.json'
DOC = ROOT / 'docs' / 'KENNZEICHEN-FORTSCHRITT.md'
CT = [('EU', 'Europa'), ('AS', 'Asien'), ('AF', 'Afrika'), ('NA', 'Nordamerika'), ('SA', 'Südamerika'), ('OC', 'Ozeanien'), ('AN', 'Antarktis')]
KEYS = ['recherche', 'quellen', 'design', 'schrift', 'masse', 'regeln', 'wappen', 'vorne', 'hinten', 'zufall', 'speichern', 'sicht']
HEAD = 'Rech. | Quell. | Design | Schrift | Maße | Regeln | Wappen | Vorne | Hinten | Zufall | Speich. | Sicht'


def mark(v):
    return '✓' if v is True else '~' if v == 'teil' else '–'


def table(data):
    cs = data['countries']
    out = []
    done = sum(1 for c in cs if c.get('done'))
    own = [c for c in cs if not c.get('uses') and not c.get('none')]
    inc = sum(1 for c in own if c.get('incomplete'))
    out.append(f'**Stand:** {done} von {len(own)} Ländern/Gebieten mit eigenem System fertig, {inc} als unvollständig markiert. '
               f'{len(cs) - len(own)} Gebiete nutzen fremde oder keine Kennzeichen.\n')
    out.append('Zeichen: ✓ erledigt · ~ teilweise · – offen. Ein Land ist erst fertig, wenn Design, Regeln, Maße und Darstellung geprüft sind.\n')
    for code, name in CT:
        group = [c for c in cs if c['ct'][0] == code]
        if not group:
            continue
        out.append(f'\n### {name} ({len(group)})\n')
        out.append(f'| ISO | Kennung | Land | {HEAD} | Status |')
        out.append('|' + '---|' * (16))
        for c in sorted(group, key=lambda c: c['de']):
            if c.get('none'):
                status = 'keine zivilen Kennzeichen'
            elif c.get('uses'):
                status = f'nutzt Kennzeichen von {c["uses"]}'
            elif c.get('done'):
                status = '**fertig**' + (f' – {c["note"]}' if c.get('note') else '')
            elif c.get('incomplete'):
                status = 'unvollständig – ' + c.get('note', '')
            else:
                status = 'offen'
            cells = ' | '.join(mark(c['st'].get(k)) for k in KEYS)
            out.append(f'| {c["iso"]} | {c.get("vc") or "–"} | {c["de"]} | {cells} | {status} |')
    return '\n'.join(out)


def main():
    data = json.load(open(IDX))
    doc = DOC.read_text()
    new = re.sub(r'<!-- TABELLE -->.*<!-- /TABELLE -->', lambda m: '<!-- TABELLE -->\n' + table(data) + '\n<!-- /TABELLE -->', doc, flags=re.S)
    DOC.write_text(new)
    print('Prüfliste aktualisiert')


if __name__ == '__main__':
    main()
