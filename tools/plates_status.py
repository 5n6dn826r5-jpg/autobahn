#!/usr/bin/env python3
"""Trägt den Bearbeitungsstand je Land in data/plates/index.json ein und erneuert die Prüfliste.
profile = es gibt data/plates/<ISO>.json. Statuswerte: True (erledigt), 'teil' (teilweise), False (offen)."""
import json, pathlib, subprocess, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
IDX = ROOT / 'data' / 'plates' / 'index.json'
ALL = ['recherche', 'quellen', 'design', 'schrift', 'masse', 'regeln', 'wappen', 'vorne', 'hinten', 'zufall', 'speichern', 'sicht']
T = 'teil'
# Stand je Land (nach Tests aktualisieren)
STATUS = {
    'DE': dict(st={**{k: True for k in ALL}, 'wappen': T}, note='Plaketten vereinfacht'),
    'NL': dict(st={**{k: True for k in ALL}, 'schrift': T, 'masse': T}, note='Schrift angenähert; Aufteilung 340 × 210 nicht belegt', incomplete=False),
    'CH': dict(st={**{k: True for k in ALL}, 'schrift': T, 'regeln': T}, note='Schrift angenähert; kantonale Höchststellen nicht einzeln belegt'),
    'LI': dict(st={**{k: True for k in ALL}, 'schrift': T}, note='Schrift angenähert'),
    'TR': dict(st={**{k: True for k in ALL}, 'schrift': T}, note='Schrift angenähert'),
    'AT': dict(st={**{k: True for k in ALL}, 'schrift': T, 'wappen': T}, note='Landeswappen vereinfacht, Schrift angenähert'),
    'GB': dict(st={**{k: True for k in ALL}, 'schrift': T, 'regeln': T}, note='Schrift angenähert; Nordirland offen'),
}

def main():
    data = json.load(open(IDX))
    for c in data['countries']:
        c['profile'] = (ROOT / 'data' / 'plates' / f"{c['iso']}.json").exists()
        if not c['profile']: c.pop('profile')
        s = STATUS.get(c['iso'])
        if s:
            c['st'] = {k: s['st'].get(k, False) for k in ALL}
            c['note'] = s.get('note', '')
            core = all(c['st'][k] for k in ('design', 'regeln', 'masse', 'vorne', 'hinten', 'sicht'))
            c['done'] = bool(core) and not s.get('incomplete')
            if s.get('incomplete'): c['incomplete'] = True
            else: c.pop('incomplete', None)
    json.dump(data, open(IDX, 'w'), ensure_ascii=False, indent=0, separators=(',', ':'))
    subprocess.run([sys.executable, str(ROOT / 'tools' / 'plates_progress.py')], check=True)

if __name__ == '__main__':
    main()
