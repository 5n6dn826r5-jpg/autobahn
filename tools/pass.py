#!/usr/bin/env python3
"""Battle Pass verwalten (Admin, mit dem geheimen Schlüssel aus ~/.highway-overdose/admin.env).

  python3 tools/pass.py status                 Saison anzeigen
  python3 tools/pass.py reset [--days 56]      Saison neu starten (Fortschritt aller Spieler beginnt bei 0, Premium bleibt)
  python3 tools/pass.py premium 45892351       Premium für diese Fahrer-ID freischalten
  python3 tools/pass.py premium-off 45892351   Premium wieder entfernen
"""
import argparse, datetime as dt, sys
sys.path.insert(0, __import__('os').path.dirname(__file__))
from giftcodes import api as _api   # gleicher Zugang wie bei den Geschenkcodes

def api(method, path, body=None, prefer=None):
    code, data = _api(method, path, body, prefer)
    if code >= 300: sys.exit(f'Server-Fehler {code}: {data}')
    return data

def season():
    r = api('GET', 'autobahn_season?select=id,starts_at,ends_at&order=created_at.desc&limit=1')
    return r[0] if r else None

def player(driver):
    r = api('GET', f'autobahn_players?select=player,name&driver_id=eq.{driver}')
    if not r: sys.exit(f'Keine Fahrer-ID {driver} gefunden.')
    return r[0]

def main():
    ap = argparse.ArgumentParser(); sub = ap.add_subparsers(dest='cmd', required=True)
    sub.add_parser('status')
    rs = sub.add_parser('reset'); rs.add_argument('--days', type=int, default=56); rs.add_argument('--id', default=None)
    p1 = sub.add_parser('premium'); p1.add_argument('driver')
    p2 = sub.add_parser('premium-off'); p2.add_argument('driver')
    a = ap.parse_args()
    s = season()
    if a.cmd == 'status':
        print('Keine Saison eingetragen (supabase-pass.sql ausführen).' if not s else f"Saison {s['id']}: {s['starts_at']} bis {s['ends_at']}")
    elif a.cmd == 'reset':
        now = dt.datetime.now(dt.timezone.utc)
        sid = a.id or (s['id'] if s else 'S1')
        api('POST', 'autobahn_season', {'id': sid, 'starts_at': now.isoformat(), 'ends_at': (now + dt.timedelta(days=a.days)).isoformat()}, prefer='return=minimal')
        print(f'Saison {sid} neu gestartet: {a.days} Tage ab jetzt. Spieler sehen es beim nächsten Start.')
    else:
        if not s: sys.exit('Keine Saison eingetragen.')
        pl = player(a.driver)
        if a.cmd == 'premium':
            api('POST', 'autobahn_pass_premium', {'player': pl['player'], 'season': s['id'], 'via': 'admin'}, prefer='resolution=ignore-duplicates,return=minimal')
            print(f"Premium für {pl['name']} (#{a.driver}) in Saison {s['id']} freigeschaltet.")
        else:
            api('DELETE', f"autobahn_pass_premium?player=eq.{pl['player']}&season=eq.{s['id']}")
            print(f"Premium für {pl['name']} entfernt.")

if __name__ == '__main__':
    main()
