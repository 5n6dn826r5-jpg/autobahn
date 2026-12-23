#!/usr/bin/env python3
"""HIGHWAY OVERDOSE – privates Verwaltungswerkzeug für Geschenkcodes (nur für den Entwickler).

Zugang: service_role-Schlüssel des Supabase-Projekts. Er steht NIE im Repository, sondern nur lokal in
  ~/.highway-overdose/admin.env   (Rechte 600)
mit den Zeilen
  SUPABASE_URL=https://wzxwssutpvlzlkohkypy.supabase.co
  SUPABASE_SERVICE_ROLE_KEY=...
oder als gleichnamige Umgebungsvariablen. Gespeichert wird je Code nur sein SHA-256-Hash;
der Klartext erscheint ausschließlich bei der Erstellung (Bildschirm + private Exportdatei).

Beispiele
  python3 tools/giftcodes.py create --coins 1000
  python3 tools/giftcodes.py create --diamonds 10000                       (Diamanten: nur mit angemeldetem Spielkonto)
  python3 tools/giftcodes.py create --car "Lamborghini Aventador"
  python3 tools/giftcodes.py create --car e60 --coins 50000
  python3 tools/giftcodes.py create --coins 100000 --count 10
  python3 tools/giftcodes.py create --car "GT3 RS" --expires-days 7
  python3 tools/giftcodes.py create --coins 5000 --max 500 --expires-days 14 --note "TikTok Weihnachten"   (Aktionscode: 500 Spieler, je einmal)
  python3 tools/giftcodes.py create --car aventador --driver 84729163        (nur für diese Fahrer-ID)
  python3 tools/giftcodes.py status K7XP-4MRT-9WQF-8NHD
  python3 tools/giftcodes.py deactivate K7XP-4MRT-9WQF-8NHD
  python3 tools/giftcodes.py list --recent 20
  python3 tools/giftcodes.py cars
Nur Python-Standardbibliothek.
"""
import argparse, datetime as dt, hashlib, json, os, pathlib, secrets, sys, urllib.error, urllib.request

HERE = pathlib.Path(__file__).resolve().parent
CARS = json.load(open(HERE / 'gift_cars.json', encoding='utf-8'))['cars']
ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'      # ohne 0/O und 1/I (verwechselbar)
PRIVATE = pathlib.Path.home() / '.highway-overdose'


def config():
    env = {}
    f = PRIVATE / 'admin.env'
    if f.exists():
        for line in f.read_text().splitlines():
            if '=' in line and not line.strip().startswith('#'):
                k, v = line.split('=', 1); env[k.strip()] = v.strip()
    url = os.environ.get('SUPABASE_URL') or env.get('SUPABASE_URL')
    key = os.environ.get('SUPABASE_SERVICE_ROLE_KEY') or env.get('SUPABASE_SERVICE_ROLE_KEY')
    if not url or not key:
        sys.exit('Kein Zugang: ~/.highway-overdose/admin.env mit SUPABASE_URL und SUPABASE_SERVICE_ROLE_KEY anlegen (siehe Kopf dieser Datei).')
    return url.rstrip('/'), key


def api(method, path, body=None, prefer=None):
    url, key = config()
    req = urllib.request.Request(f'{url}/rest/v1/{path}', method=method, data=None if body is None else json.dumps(body).encode(),
                                 headers={'apikey': key, **({} if key.startswith('sb_') else {'Authorization': f'Bearer {key}'}), 'Content-Type': 'application/json', **({'Prefer': prefer} if prefer else {})})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            t = r.read().decode()
            return r.status, (json.loads(t) if t else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def norm(code):
    return ''.join(ch for ch in code.upper() if ch.isalnum())


def pretty(n):
    return '-'.join(n[i:i + 4] for i in range(0, len(n), 4))


def hash_of(code):
    return hashlib.sha256(norm(code).encode()).hexdigest()


def new_code(groups=4):
    return ''.join(secrets.choice(ALPHABET) for _ in range(groups * 4))


def find_car(q):
    """echte oder fiktive Bezeichnung oder ID → ID (nur spielbare Fahrzeuge)"""
    s = q.lower().replace('-', ' ').strip()
    exact = [c for c in CARS if s in (c['id'], c['fiktiv'].lower(), c['echt'].lower().replace('-', ' '), c['modell'].lower())]
    hits = exact or [c for c in CARS if all(w in f"{c['id']} {c['fiktiv']} {c['echt']}".lower().replace('-', ' ') for w in s.split())]
    if len(hits) != 1:
        sys.exit(f'Fahrzeug „{q}“ ist nicht eindeutig: ' + (', '.join(f"{c['id']} ({c['echt']} / {c['fiktiv']})" for c in hits) or 'kein Treffer') + ' – `cars` zeigt alle.')
    c = hits[0]
    if not c['spielbar']:
        sys.exit(f"{c['echt']} ist noch nicht spielbar und kann nicht vergeben werden.")
    return c


def cmd_create(a):
    cars = [find_car(q) for q in (a.car or [])]
    if a.all_cars:                       # alle spielbaren Fahrzeuge (Liste tools/gift_cars.json)
        cars = [c for c in CARS if c['spielbar'] and not c.get('nur_einzeln')]   # Rivalen-Trophäe nur auf ausdrücklichen Wunsch
    if len({c['id'] for c in cars}) != len(cars):
        sys.exit('Ein Fahrzeug ist doppelt angegeben.')
    coins = int(a.coins or 0)
    if coins < 0 or coins > 10_000_000:
        sys.exit('Credits: 0 bis 10.000.000.')
    dia = int(a.diamonds or 0)               # Diamanten gehen beim Einlösen aufs Spielkonto (supabase-codes-diamanten.sql)
    if dia < 0 or dia > 1_000_000:
        sys.exit('Diamanten: 0 bis 1.000.000.')
    # Banner/Profilrahmen, die es nur per Code gibt (Liste in src/cosmetics.js, c: ['gift'])
    GIFT_ITEMS = {'banner': {'midnight': 'Midnight', 'silberpfeil': 'Silberpfeil'}, 'frame': {'codeblack': 'Code Black'}}
    items = []
    if a.all_cosmetics:                  # alle Banner und Rahmen aus src/cosmetics.js (auch Pass- und Geschenk-Designs)
        import re as _re
        src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'cosmetics.js'), encoding='utf-8').read()
        b0, f0 = src.index('BANNERS'), src.index('FRAMES')
        for kind, part in (('banner', src[b0:f0]), ('frame', src[f0:])):
            part = part[:part.index('];')]
            items += [f'{kind}:{k}' for k in _re.findall(r"key: '([a-z]+)'", part)]
    for kind, vals in (('banner', a.banner or []), ('frame', a.frame or [])):
        for v in vals:
            key = next((k for k, n in GIFT_ITEMS[kind].items() if v.lower().replace(' ', '') in (k, n.lower().replace(' ', ''))), None)
            if not key:
                sys.exit(f"Unbekannt: {kind} '{v}'. Möglich: {', '.join(GIFT_ITEMS[kind].values())}")
            items.append(f'{kind}:{key}')
    if not coins and not dia and not cars and not items and not a.pass_premium:
        sys.exit('Keine Belohnung angegeben (--coins, --diamonds, --car, --banner, --frame oder --pass-premium).')
    expires = None
    if a.expires_days:
        expires = (dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=a.expires_days)).isoformat()
    elif a.expires:
        expires = dt.datetime.fromisoformat(a.expires).astimezone(dt.timezone.utc).isoformat()
    rewards = {'coins': coins, 'cars': [c['id'] for c in cars]}
    if items:
        rewards['items'] = items
    if dia:
        rewards['diamonds'] = dia
    if a.all_cars:
        rewards['skip_owned'] = True          # Server überspringt schon vorhandene Fahrzeuge (supabase-unlockall.sql)
    if a.pass_premium:
        rewards['pass'] = a.pass_premium      # Battle-Pass-Premium für diese Saison (z. B. S1)
    if a.code:
        if len(norm(a.code)) < 12 or len(norm(a.code)) > 32:
            sys.exit('Eigener Code: 12 bis 32 Buchstaben/Ziffern.')
        if not a.driver:
            sys.exit('Eigener (erratbarer) Code nur mit --driver, sonst könnte ihn jeder einlösen.')
        if a.count != 1:
            sys.exit('Eigener Code geht nur mit --count 1.')
    made = []
    for _ in range(a.count):
        for attempt in range(5):           # bei (sehr unwahrscheinlicher) Dopplung neuen Code ziehen
            code = norm(a.code) if a.code else new_code()   # eigener Code-Text (nur mit --driver sinnvoll)
            row = {'code_hash': hash_of(code), 'rewards': rewards, 'max_redemptions': a.max, 'per_player': not a.repeat_per_player,
                   'driver_id': a.driver, 'expires_at': expires, 'note': a.note}
            st, res = api('POST', 'autobahn_codes', row, prefer='return=representation')
            if st == 201:
                made.append(pretty(code)); break
            if st != 409:
                sys.exit(f'Speichern fehlgeschlagen (HTTP {st}): {res}\nBereits erstellte Codes: {made}')
        else:
            sys.exit('Konnte keinen eindeutigen Code erzeugen.')
    # sicher exportieren: private Datei nur für den Entwickler
    PRIVATE.mkdir(mode=0o700, exist_ok=True)
    out = PRIVATE / f"codes-{dt.datetime.now().strftime('%Y%m%d-%H%M%S')}.txt"
    desc = ' + '.join(([f'{coins:,} CR'.replace(',', '.')] if coins else []) + ([f'{dia:,} Diamanten'.replace(',', '.')] if dia else []) + [f"{c['echt']} ({c['fiktiv']})" for c in cars])
    extra = [f'max. {a.max} Einlösungen' if a.max > 1 else 'weltweit einmal', f'Ablauf {expires[:10]}' if expires else 'kein Ablauf', f'nur Fahrer-ID {a.driver}' if a.driver else '',
             'Diamanten nur mit angemeldetem Spielkonto einlösbar' if dia else '']
    out.write_text(f'# {desc} · ' + ' · '.join(x for x in extra if x) + (f' · {a.note}' if a.note else '') + '\n' + '\n'.join(made) + '\n')
    os.chmod(out, 0o600)
    print(json.dumps({'gespeichert': True, 'belohnung': desc, 'codes': made, 'regeln': [x for x in extra if x], 'export': str(out)}, ensure_ascii=False, indent=1))


def code_row(code):
    st, res = api('GET', f'autobahn_codes?code_hash=eq.{hash_of(code)}&select=*,autobahn_redemptions(tx,player,created_at,revealed)')
    if st != 200:
        sys.exit(f'Abfrage fehlgeschlagen (HTTP {st}): {res}')
    return res[0] if res else None


def describe(r):
    names = {c['id']: f"{c['echt']} ({c['fiktiv']})" for c in CARS}
    rw = r['rewards']
    return {'belohnung': ([f"{rw.get('coins', 0):,} CR".replace(',', '.')] if rw.get('coins') else []) + ([f"{rw['diamonds']:,} Diamanten".replace(',', '.')] if rw.get('diamonds') else []) + [names.get(k, k) for k in rw.get('cars', [])] + list(rw.get('items', [])) + ([f"Battle-Pass-Premium {rw['pass']}"] if rw.get('pass') else []),
            'aktiv': r['active'], 'eingelöst': f"{r['redemptions']} von {r['max_redemptions']}", 'je Spieler einmal': r['per_player'],
            'nur Fahrer-ID': r['driver_id'], 'Ablauf': r['expires_at'], 'erstellt': r['created_at'], 'Notiz': r['note'],
            'Einlösungen': [{'Zeit': x['created_at'], 'Transaktion': x['tx'], 'enthüllt': x['revealed']} for x in r.get('autobahn_redemptions', [])]}


def cmd_status(a):
    r = code_row(a.code)
    print(json.dumps(describe(r) if r else {'gefunden': False, 'hinweis': 'Diesen Code gibt es nicht (oder er wurde falsch abgetippt).'}, ensure_ascii=False, indent=1, default=str))


def cmd_deactivate(a):
    r = code_row(a.code)
    if not r:
        sys.exit('Diesen Code gibt es nicht.')
    if r['redemptions'] >= r['max_redemptions'] and not a.force:
        sys.exit('Der Code ist bereits vollständig eingelöst – nichts zu deaktivieren.')
    st, res = api('PATCH', f"autobahn_codes?id=eq.{r['id']}", {'active': False}, prefer='return=representation')
    print(json.dumps({'deaktiviert': st == 200, 'status': describe(res[0]) if st == 200 else res}, ensure_ascii=False, indent=1, default=str))


def cmd_list(a):
    st, res = api('GET', f'autobahn_codes?select=*,autobahn_redemptions(tx,created_at,revealed)&order=created_at.desc&limit={a.recent}')
    if st != 200:
        sys.exit(f'Abfrage fehlgeschlagen (HTTP {st}): {res}')
    print(json.dumps([describe(r) for r in res], ensure_ascii=False, indent=1, default=str))


def cmd_cars(_):
    for c in CARS:
        print(f"{c['id']:10} {c['echt']:34} {c['fiktiv']:26} {'spielbar' if c['spielbar'] else 'nicht spielbar'}")


def main():
    p = argparse.ArgumentParser(description='Geschenkcodes für HIGHWAY OVERDOSE')
    sub = p.add_subparsers(dest='cmd', required=True)
    c = sub.add_parser('create'); c.add_argument('--coins', type=int, default=0); c.add_argument('--diamonds', type=int, default=0, help='Diamanten aufs Spielkonto (nur angemeldet einlösbar)'); c.add_argument('--all-cars', action='store_true'); c.add_argument('--code'); c.add_argument('--all-cosmetics', action='store_true'); c.add_argument('--car', action='append'); c.add_argument('--banner', action='append'); c.add_argument('--pass-premium', dest='pass_premium', default=None); c.add_argument('--frame', action='append')
    c.add_argument('--count', type=int, default=1); c.add_argument('--expires-days', type=float); c.add_argument('--expires')
    c.add_argument('--max', type=int, default=1, help='maximale Einlösungen insgesamt (Standard 1 = weltweit einmal)')
    c.add_argument('--repeat-per-player', action='store_true', help='ein Spieler darf mehrfach einlösen (nur ausdrücklich)')
    c.add_argument('--driver', help='nur für diese Fahrer-ID'); c.add_argument('--note')
    c.set_defaults(f=cmd_create)
    s = sub.add_parser('status'); s.add_argument('code'); s.set_defaults(f=cmd_status)
    d = sub.add_parser('deactivate'); d.add_argument('code'); d.add_argument('--force', action='store_true'); d.set_defaults(f=cmd_deactivate)
    l = sub.add_parser('list'); l.add_argument('--recent', type=int, default=20); l.set_defaults(f=cmd_list)
    sub.add_parser('cars').set_defaults(f=cmd_cars)
    a = p.parse_args()
    if a.cmd == 'create' and (a.count < 1 or a.count > 500):
        sys.exit('--count: 1 bis 500.')
    if a.cmd == 'create' and a.driver and not (len(a.driver) == 8 and a.driver.isdigit()):
        sys.exit('Fahrer-ID: 8 Ziffern.')
    a.f(a)


if __name__ == '__main__':
    main()
