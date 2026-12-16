#!/usr/bin/env python3
"""HIGHWAY OVERDOSE – Länderliste für das weltweite Kennzeichensystem.

Baut data/plates/index.json aus etablierten Länderdatenbanken:
  - ISO 3166-1 mit deutschen Namen: npm i18n-iso-countries (MIT)
  - Kontinente: npm countries-list (MIT)
  - Kfz-Nationalitätszeichen: Wikipedia „International vehicle registration code“ (abgerufen 16.12.2026)

Aufruf (Pakete vorher mit `npm pack` entpacken):
  python3 tools/plates_index.py <i18n-iso-countries/package> <countries-list/package>

Bestehende Statusfelder in index.json bleiben erhalten (nur neue Länder kommen dazu).
Danach: python3 tools/plates_progress.py
"""
import json, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'data' / 'plates' / 'index.json'

# Kfz-Nationalitätszeichen (Unterscheidungszeichen) -> ISO 3166-1 alpha-2
VC = {
    'A': 'AT', 'AFG': 'AF', 'AL': 'AL', 'AM': 'AM', 'AND': 'AD', 'AUS': 'AU', 'AX': 'AX', 'AXA': 'AI', 'AZ': 'AZ',
    'B': 'BE', 'BD': 'BD', 'BDS': 'BB', 'BF': 'BF', 'BG': 'BG', 'BH': 'BZ', 'BIH': 'BA', 'BOL': 'BO', 'BR': 'BR',
    'BRN': 'BH', 'BRU': 'BN', 'BS': 'BS', 'BVI': 'VG', 'BW': 'BW', 'BY': 'BY', 'CAM': 'CM', 'CDN': 'CA', 'CGO': 'CD',
    'CH': 'CH', 'CI': 'CI', 'CL': 'LK', 'CO': 'CO', 'CR': 'CR', 'CU': 'CU', 'CY': 'CY', 'CZ': 'CZ', 'D': 'DE',
    'DK': 'DK', 'DOM': 'DO', 'DY': 'BJ', 'DZ': 'DZ', 'E': 'ES', 'EAK': 'KE', 'EAT': 'TZ', 'EAU': 'UG', 'EC': 'EC',
    'EG': 'EG', 'ER': 'ER', 'ES': 'SV', 'EST': 'EE', 'ETH': 'ET', 'F': 'FR', 'FIN': 'FI', 'FJI': 'FJ', 'FL': 'LI',
    'FO': 'FO', 'G': 'GA', 'GBG': 'GG', 'GBJ': 'JE', 'GBM': 'IM', 'GBZ': 'GI', 'GCA': 'GT', 'GE': 'GE', 'GH': 'GH',
    'GR': 'GR', 'GUY': 'GY', 'H': 'HU', 'HK': 'HK', 'HKJ': 'JO', 'HN': 'HN', 'HR': 'HR', 'I': 'IT', 'IL': 'IL',
    'IND': 'IN', 'IR': 'IR', 'IRL': 'IE', 'IRQ': 'IQ', 'IS': 'IS', 'J': 'JP', 'JA': 'JM', 'KG': 'KG', 'KH': 'KH',
    'KSA': 'SA', 'KWT': 'KW', 'KZ': 'KZ', 'L': 'LU', 'LAO': 'LA', 'LAR': 'LY', 'LB': 'LR', 'LS': 'LS', 'LT': 'LT',
    'LV': 'LV', 'M': 'MT', 'MA': 'MA', 'MAL': 'MY', 'MC': 'MC', 'MD': 'MD', 'MEX': 'MX', 'MNE': 'ME', 'MGL': 'MN',
    'MOC': 'MZ', 'MS': 'MU', 'MV': 'MV', 'MW': 'MW', 'MYA': 'MM', 'N': 'NO', 'NAM': 'NA', 'NAU': 'NR', 'NEP': 'NP',
    'NIC': 'NI', 'NL': 'NL', 'NMK': 'MK', 'NZ': 'NZ', 'OM': 'OM', 'P': 'PT', 'PA': 'PA', 'PE': 'PE', 'PK': 'PK',
    'PL': 'PL', 'PNG': 'PG', 'PY': 'PY', 'Q': 'QA', 'RA': 'AR', 'RC': 'TW', 'RCA': 'CF', 'RCB': 'CG', 'RCH': 'CL',
    'RG': 'GN', 'RH': 'HT', 'RI': 'ID', 'RIM': 'MR', 'RKS': 'XK', 'RL': 'LB', 'RM': 'MG', 'RMM': 'ML', 'RN': 'NE',
    'RO': 'RO', 'ROK': 'KR', 'ROU': 'UY', 'RP': 'PH', 'RSM': 'SM', 'RU': 'BI', 'RUS': 'RU', 'RWA': 'RW', 'S': 'SE',
    'SD': 'SZ', 'SGP': 'SG', 'SK': 'SK', 'SLO': 'SI', 'SME': 'SR', 'SN': 'SN', 'SO': 'SO', 'SRB': 'RS', 'SUD': 'SD',
    'SY': 'SC', 'SYR': 'SY', 'T': 'TH', 'TCH': 'TD', 'TG': 'TG', 'TJ': 'TJ', 'TM': 'TM', 'TN': 'TN', 'TO': 'TO',
    'TR': 'TR', 'TT': 'TT', 'UA': 'UA', 'UAE': 'AE', 'UK': 'GB', 'USA': 'US', 'UZ': 'UZ', 'V': 'VA', 'VN': 'VN',
    'WAG': 'GM', 'WAL': 'SL', 'WAN': 'NG', 'WD': 'DM', 'WG': 'GD', 'WL': 'LC', 'WS': 'WS', 'WV': 'VC', 'YAR': 'YE',
    'YV': 'VE', 'Z': 'ZM', 'ZA': 'ZA', 'ZW': 'ZW',
}
# Gebiete, die kein eigenes Unterscheidungszeichen in der Liste haben, aber eines auf dem Schild führen
VC_EXTRA = {'GL': 'KN'}   # Grönland: „KN“ (Kalaallit Nunaat) laut Schildern – noch zu belegen

# Gebiete ohne eigenes System: nutzen die Kennzeichen eines anderen Staates
USES = {
    'GP': 'FR', 'MQ': 'FR', 'GF': 'FR', 'RE': 'FR', 'YT': 'FR', 'PM': 'FR', 'BL': 'FR', 'MF': 'FR',
    'SJ': 'NO', 'CX': 'AU', 'CC': 'AU', 'NF': 'AU', 'TK': 'NZ', 'EH': 'MA',
}
# keine zivilen Pkw-Kennzeichen (unbewohnt oder nur Stationen)
NONE = {'AQ', 'BV', 'HM', 'TF', 'GS', 'UM', 'IO', 'PN'}

# Länder, die zu zwei Kontinenten gezählt werden (für den Filter)
CT_EXTRA = {'TR': ['EU', 'AS'], 'RU': ['EU', 'AS'], 'KZ': ['AS', 'EU'], 'GE': ['AS', 'EU'], 'AM': ['AS', 'EU'],
            'AZ': ['AS', 'EU'], 'CY': ['EU', 'AS'], 'EG': ['AF', 'AS']}

# Reihenfolge der Bearbeitung laut Auftrag
FIRST = ['DE', 'NL', 'CH', 'LI', 'TR', 'AT', 'GB', 'US', 'JP', 'AE']

# 193 UN-Mitgliedstaaten (ISO alpha-2) + 2 Beobachter (VA, PS)
UN = set('''AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM
CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN ID IR IQ IE
IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MD MC MN ME MA MZ MM NA NR NP NL NZ NI
NE NG KP MK NO OM PK PW PA PG PY PE PH PL PT QA KR RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SE
CH SY TJ TZ TH TL TG TO TT TN TR TM TV UG UA AE GB US UY UZ VU VE VN YE ZM ZW'''.split())
OBSERVER = {'VA', 'PS'}

STATUS_KEYS = ['recherche', 'quellen', 'design', 'schrift', 'masse', 'regeln', 'wappen', 'vorne', 'hinten', 'zufall', 'speichern', 'sicht']


def main(iso_pkg, cl_pkg):
    iso = pathlib.Path(iso_pkg)
    de = json.load(open(iso / 'langs' / 'de.json'))['countries']
    en = json.load(open(iso / 'langs' / 'en.json'))['countries']
    cl = json.load(open(pathlib.Path(cl_pkg) / 'countries.min.json'))
    old = {c['iso']: c for c in json.load(open(OUT))['countries']} if OUT.exists() else {}
    assert len(UN) == 193, len(UN)
    vc_of = {v: k for k, v in VC.items()}
    vc_of.update({k: v for k, v in VC_EXTRA.items()})
    out = []
    for a2 in sorted(set(de) | {'XK'}):
        name = de[a2] if isinstance(de[a2], str) else de[a2][0]
        ename = en[a2] if isinstance(en[a2], str) else en[a2][0]
        ct = CT_EXTRA.get(a2) or ([cl[a2]['continent']] if a2 in cl else ['EU' if a2 == 'XK' else '?'])
        e = {
            'iso': a2, 'de': name, 'en': ename,
            'vc': vc_of.get(a2),                       # Unterscheidungszeichen (None = keines bekannt)
            'ct': ct,
            'un': 'mitglied' if a2 in UN else 'beobachter' if a2 in OBSERVER else None,
        }
        if a2 in USES: e['uses'] = USES[a2]
        if a2 in NONE: e['none'] = True
        prev = old.get(a2, {})
        e['st'] = {k: prev.get('st', {}).get(k, False) for k in STATUS_KEYS}
        for k in ('note', 'profile', 'done', 'incomplete'):
            if k in prev: e[k] = prev[k]
        out.append(e)
    order = {k: i for i, k in enumerate(FIRST)}
    data = {
        'about': 'Länderliste Kennzeichen – Quellen: i18n-iso-countries (MIT), countries-list (MIT), Wikipedia International vehicle registration code',
        'first': FIRST,
        'countries': out,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    json.dump(data, open(OUT, 'w'), ensure_ascii=False, indent=0, separators=(',', ':'))
    n_un = sum(1 for e in out if e['un'] == 'mitglied'); n_obs = sum(1 for e in out if e['un'] == 'beobachter')
    own = [e for e in out if not e.get('uses') and not e.get('none')]
    print(f'{len(out)} Einträge, UN {n_un} + Beobachter {n_obs}, mit eigenem System {len(own)}, '
          f'ohne Unterscheidungszeichen {sum(1 for e in own if not e["vc"])}')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
