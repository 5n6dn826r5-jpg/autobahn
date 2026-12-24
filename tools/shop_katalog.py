#!/usr/bin/env python3
"""Shop-Katalog übertragen: shop/katalog.json -> supabase-shop-katalog.sql (+ Kopie für die Website).

Preise und Mengen werden NUR in shop/katalog.json geändert. Danach:
    python3 tools/shop_katalog.py [Pfad zum Website-Ordner]
und die erzeugte supabase-shop-katalog.sql im Supabase SQL-Editor ausführen.
Die Kennungen (id) bleiben fest; Store-Produkt-IDs ebenfalls (Apple/Google erlauben keine Umbenennung).
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
K = json.loads((ROOT / 'shop' / 'katalog.json').read_text(encoding='utf-8'))


def q(v):
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, (int, float)):
        return str(int(v))
    return "'" + str(v).replace("'", "''") + "'"


def kombi(menge, angebote):
    """günstigster Preis, um mit den angegebenen (Menge, Preis)-Angeboten mindestens menge zu bekommen"""
    best = [0] + [None] * menge
    for i in range(1, menge + 1):
        best[i] = min(best[max(0, i - m)] + p for m, p in angebote)
    return best[menge]


def staffel(name, angebote):
    """größere Pakete: höherer Preis, günstiger je Stück und nie teurer als eine Kombination kleinerer Pakete"""
    a = sorted(angebote)
    for (m1, p1), (m2, p2) in zip(a, a[1:]):
        assert p2 > p1 and p2 / m2 < p1 / m1, f'{name}: Staffel {m1}/{m2}'
    for i, (m, p) in enumerate(a[1:], 1):
        assert kombi(m, a[:i]) > p, f'{name}: {m} ist über kleinere Pakete günstiger'


def check():
    basis = {x['id']: x for x in json.loads((ROOT / 'docs' / 'remaster' / 'preisbasis.json').read_text(encoding='utf-8'))['positionen']}

    def hoeher(kennung, preis, menge=None):
        alt = basis[kennung]
        assert preis > alt['preis'], f"{kennung}: {preis} ist nicht höher als die Basis {alt['preis']}"
        assert menge is None or menge == alt['menge'], f'{kennung}: Menge geändert'

    assert isinstance(K['version'], int) and K['version'] >= 2, 'version'
    ids = set()
    for p in K['pakete']:
        assert p['id'] not in ids, p['id']
        ids.add(p['id'])
        assert p['web_cent'] < p['app_cent'], f"{p['id']}: Webpreis muss unter dem App-Preis liegen"
        hoeher(p['id'] + ':web', p['web_cent'] / 100, p['diamanten'])
        for s in ('apple', 'google'):
            hoeher(f"{p['id']}:{s}", p['app_cent'] / 100, p['diamanten'])
    pm = K['premium']
    hoeher(pm['id'], pm['diamanten_preis'])
    hoeher(pm['id'] + ':apple', pm['app_cent'] / 100)
    for t in K['tausch']:
        hoeher(t['id'], t['diamanten'], t['muenzen'])
    for s in K['stufen']:
        hoeher(s['id'], s['diamanten'], s['stufen'])
    st = [(s['stufen'], s['diamanten']) for s in K['stufen']]
    vorher = 0
    for n in range(1, 51):                                      # genau n Stufen, wie autobahn_skip_cost
        best = [0]
        for i in range(1, n + 1):
            best.append(min(best[i - m] + p for m, p in st if m <= i))
        hoeher(f'skip_n:{n}', best[n], n)
        assert best[n] > vorher, f'{n} Stufen kosten nicht mehr als {n - 1}'
        vorher = best[n]
    staffel('Pakete App', [(p['diamanten'], p['app_cent']) for p in K['pakete']])
    staffel('Pakete Web', [(p['diamanten'], p['web_cent']) for p in K['pakete']])
    staffel('Tausch', [(t['muenzen'] // 1000, t['diamanten']) for t in K['tausch']])
    staffel('Stufen', st)


def sql():
    out = ['-- ERZEUGT von tools/shop_katalog.py aus shop/katalog.json – nicht von Hand ändern.',
           '-- Im Supabase SQL-Editor ausführen (nach supabase-shop.sql). Kann beliebig oft ausgeführt werden.', 'begin;']
    for i, p in enumerate(K['pakete']):
        out.append('insert into public.autobahn_shop_items (id, kind, name, diamonds, app_price_cents, web_price_cents, '
                   'apple_product_id, google_product_id, sort, active) values '
                   f"({q(p['id'])}, 'diamonds', {q(p['name'])}, {q(p['diamanten'])}, {q(p['app_cent'])}, {q(p['web_cent'])}, "
                   f"{q(p['apple'])}, {q(p['google'])}, {i}, true) on conflict (id) do update set name = excluded.name, "
                   'diamonds = excluded.diamonds, app_price_cents = excluded.app_price_cents, web_price_cents = excluded.web_price_cents, '
                   'apple_product_id = excluded.apple_product_id, google_product_id = excluded.google_product_id, sort = excluded.sort, active = true;')
    pm = K['premium']
    active = bool(pm.get('aktiv')) and pm.get('diamanten_preis') is not None
    out.append('insert into public.autobahn_shop_items (id, kind, name, dia_price, app_price_cents, apple_product_id, google_product_id, '
               f"sort, active) values ({q(pm['id'])}, 'premium', {q(pm['name'])}, {q(pm.get('diamanten_preis'))}, {q(pm.get('app_cent'))}, "
               f"{q(pm['apple'])}, {q(pm['google'])}, 100, {q(active)}) on conflict (id) do update set name = excluded.name, "
               'dia_price = excluded.dia_price, app_price_cents = excluded.app_price_cents, active = excluded.active;')
    keep = ', '.join(q(p['id']) for p in K['pakete'] + [pm])
    out.append(f'update public.autobahn_shop_items set active = false where id not in ({keep});')
    for tab, rows, cols in (('autobahn_shop_exchange', K['tausch'], ('diamanten', 'muenzen')),
                            ('autobahn_shop_skip', K['stufen'], ('stufen', 'diamanten'))):
        c1, c2 = ('diamonds', 'coins') if tab.endswith('exchange') else ('tiers', 'diamonds')
        for i, r in enumerate(rows):
            out.append(f'insert into public.{tab} (id, {c1}, {c2}, sort, active) values ({q(r["id"])}, {q(r[cols[0]])}, {q(r[cols[1]])}, {i}, true) '
                       f'on conflict (id) do update set {c1} = excluded.{c1}, {c2} = excluded.{c2}, sort = excluded.sort, active = true;')
        keep = ', '.join(q(r['id']) for r in rows)
        out.append(f'update public.{tab} set active = false where id not in ({keep});')
    v = K['verkauf']
    out.append("insert into public.autobahn_shop_settings (key, value) values ('sales', "
               f"'{json.dumps({'web': v['web'], 'apple': v['apple'], 'google': v['google'], 'test': v['test']})}') "
               'on conflict (key) do update set value = excluded.value;')
    out.append("insert into public.autobahn_shop_settings (key, value) values ('katalog', "
               f"'{json.dumps({'version': K['version'], 'stand': K['stand']})}') on conflict (key) do update set value = excluded.value;")
    out.append('commit;')
    return '\n'.join(out) + '\n'


def catalog_js():
    """Anzeige-Kopie (ohne Server erreichbar). Maßgeblich ist immer der Server-Katalog."""
    pm = K['premium']
    data = {
        'version': K['version'],
        'currency': K['waehrung'],
        'sales': K['verkauf'],
        'items': [{'id': p['id'], 'kind': 'diamonds', 'name': p['name'], 'diamonds': p['diamanten'], 'app_price_cents': p['app_cent'],
                   'web_price_cents': p['web_cent'], 'apple': p['apple'], 'google': p['google']} for p in K['pakete']]
        + ([{'id': pm['id'], 'kind': 'premium', 'name': pm['name'], 'dia_price': pm['diamanten_preis'], 'app_price_cents': pm.get('app_cent'),
             'apple': pm['apple'], 'google': pm['google']}] if pm.get('aktiv') and pm.get('diamanten_preis') is not None else []),
        'exchange': [{'id': t['id'], 'diamonds': t['diamanten'], 'coins': t['muenzen']} for t in K['tausch']],
        'skip': [{'id': s['id'], 'tiers': s['stufen'], 'diamonds': s['diamanten']} for s in K['stufen']],
        'tiers': 50,
    }
    return ('// ERZEUGT von tools/shop_katalog.py aus shop/katalog.json – nicht von Hand ändern.\n'
            f'export const SHOP_FALLBACK = Object.freeze({json.dumps(data, ensure_ascii=False)});\n')


if __name__ == '__main__':
    check()
    (ROOT / 'supabase-shop-katalog.sql').write_text(sql(), encoding='utf-8', newline='\n')
    (ROOT / 'src' / 'shop-katalog.js').write_text(catalog_js(), encoding='utf-8', newline='\n')
    print('supabase-shop-katalog.sql und src/shop-katalog.js geschrieben')
    if len(sys.argv) > 1:
        web = pathlib.Path(sys.argv[1])
        (web / 'shop-katalog.js').write_text(catalog_js(), encoding='utf-8', newline='\n')
        print('Website:', web / 'shop-katalog.js')
