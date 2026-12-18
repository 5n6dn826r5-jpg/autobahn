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


def check():
    ids = set()
    for p in K['pakete']:
        assert p['id'] not in ids, p['id']
        ids.add(p['id'])
        assert p['diamanten'] > 0 and p['app_cent'] > 0 and p['web_cent'] > 0, p
    for t in K['tausch']:
        assert t['diamanten'] > 0 and t['muenzen'] > 0, t
    for s in K['stufen']:
        assert s['stufen'] > 0 and s['diamanten'] > 0, s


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
    out.append('commit;')
    return '\n'.join(out) + '\n'


def catalog_js():
    """Anzeige-Kopie (ohne Server erreichbar). Maßgeblich ist immer der Server-Katalog."""
    pm = K['premium']
    data = {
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
    (ROOT / 'supabase-shop-katalog.sql').write_text(sql(), encoding='utf-8')
    (ROOT / 'src' / 'shop-katalog.js').write_text(catalog_js(), encoding='utf-8')
    print('supabase-shop-katalog.sql und src/shop-katalog.js geschrieben')
    if len(sys.argv) > 1:
        web = pathlib.Path(sys.argv[1])
        (web / 'shop-katalog.js').write_text(catalog_js(), encoding='utf-8')
        print('Website:', web / 'shop-katalog.js')
