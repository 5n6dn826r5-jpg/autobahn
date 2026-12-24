#!/usr/bin/env node
// Münzpreise für den Server: src/preise.js -> supabase-preise.sql (Migration für die Testumgebung, wird hier NICHT ausgeführt).
//   node tools/muenzpreise.mjs            schreibt die Datei
//   node tools/muenzpreise.mjs --pruefen  Rückgabe 1, wenn die Datei nicht zu src/preise.js passt
// Die Abgleich-Funktion wird aus supabase-muenzen.sql übernommen und an genau drei Stellen erweitert:
// Preisprüfung bei „spend“, engere „refund“-Regel, Katalogversion in der Antwort.
// Dazu die Obergrenze je Minute (c_rate): 15.000 statt 10.000, sonst kürzt der Server ehrliche Fahrten im voll ausgebauten Jesko.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AUTO_PREIS, KATALOG_VERSION, KIT_PREIS, NITRO_PREIS, OPTIK_PREIS, PREIS_VORSCHLAG, TUNING_BEREICHE, kennzeichenPreis, tuningPreis } from '../src/preise.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const ZIEL = `${root}supabase-preise.sql`;
const lies = (f) => readFileSync(root + f, 'utf8').replace(/\r\n/g, '\n');
const garage = lies('src/garage.js');
const autos = [...garage.slice(garage.indexOf('export const CARS'), garage.indexOf('];', garage.indexOf('export const CARS'))).matchAll(/key: '(\w+)'/g)].map((m) => m[1]);

/** alle Kennungen, wie das Spiel sie bucht (Optik und Anbauteile ohne das Auto am Ende: gleicher Preis für alle) */
export function katalog() {
  const k = {};
  for (const [a, p] of Object.entries(AUTO_PREIS)) if (p > 0) k[`car:${a}`] = p;
  for (const a of autos) for (const b of TUNING_BEREICHE) for (const n of [1, 2, 3]) k[`tune:${a}:${b}:${n}`] = tuningPreis(a, b, n);
  for (const a of ['lack', 'felgen', 'boost', 'unterboden']) k[`optik:${a}`] = OPTIK_PREIS[a];
  for (const t of ['leicht', 'mittel', 'limo']) k[`optik:tint:${t}`] = OPTIK_PREIS.tint;
  for (const [t, p] of Object.entries(KIT_PREIS)) k[`kit:${t}`] = p;
  k['nitro:1'] = NITRO_PREIS.einzeln; k[`nitro:${NITRO_PREIS.pack}`] = NITRO_PREIS.packPreis;
  for (let n = 0; n < 5; n++) k[`plate:${n}`] = kennzeichenPreis(n);
  return k;
}

function ersetze(s, a, b) { if (s.split(a).length !== 2) throw new Error(`supabase-muenzen.sql hat sich geändert: ${a.slice(0, 60)}`); return s.replace(a, () => b); }

export function sql() {
  const M = lies('supabase-muenzen.sql');
  const a = M.indexOf('create or replace function public.autobahn_coins_sync'), e = M.indexOf('end $$;', a) + 7;
  let f = M.slice(a, e);
  f = ersetze(f, `  c_rate    constant int := 10000;          -- Münzen je Minute Fahrzeit\n`, `  c_rate    constant int := 15000;          -- Münzen je Minute Fahrzeit (Jesko im Vollausbau schafft ehrlich über 11.000)\n`);
  f = ersetze(f, `  uid   uuid := auth.uid();\n`, `  uid   uuid := auth.uid();\n  kv    int;                                -- Katalogversion der Buchung\n  kset  jsonb := coalesce((select value from public.autobahn_coin_settings where key = 'katalog'), '{}'::jsonb);\n`);
  f = ersetze(f, `        if amt <= 0 then err := 'bad';
        elsif w.balance < amt then err := 'funds';
        else ok := -amt; end if;`, `        -- Preis prüfen: Buchungen tragen Kennung (ref) und Katalogversion (m.v). Versionen ab „min“ gelten mit ihrem eigenen Preis
        -- (offline gekauft, später abgeglichen). Eine dem Server noch unbekannte neuere Version zahlt mindestens den zuletzt bekannten Preis.
        kv := case when (o -> 'm' ->> 'v') ~ '^[0-9]{1,6}$' then (o -> 'm' ->> 'v')::int end;
        x := public.autobahn_coin_price(r, least(kv, coalesce((kset ->> 'version')::int, 0)));
        if amt <= 0 then err := 'bad';
        elsif kv is null and coalesce((kset ->> 'ohne_version')::boolean, true) = false then err := 'preis';
        elsif kv < coalesce((kset ->> 'min')::int, 1) then err := 'preis';
        elsif kv <= coalesce((kset ->> 'version')::int, 0) and x is distinct from amt then err := 'preis';
        elsif kv > coalesce((kset ->> 'version')::int, 0) and amt < x then err := 'preis';
        elsif w.balance < amt then err := 'funds';
        else ok := -amt; det := jsonb_strip_nulls(jsonb_build_object('v', kv)); end if;`);
  f = ersetze(f, `        select -delta into x from public.autobahn_coin_ledger where player = p_player and kind = 'spend' and op::text = r and delta < 0;`,
    `        -- Erstattung gibt es im Spiel nur, wenn das Speichern eines neuen Kennzeichens scheitert
        select -delta into x from public.autobahn_coin_ledger where player = p_player and kind = 'spend' and op::text = r and delta < 0
          and (ref = 'kennzeichen' or ref like 'plate:%') and created_at > now() - interval '7 days';`);
  f = ersetze(f, `'res', res, 'more', n > c_max_ops);`, `'res', res, 'more', n > c_max_ops,
    'kat_min', coalesce((kset ->> 'min')::int, 1));`);
  const S = lies('supabase-shop.sql');
  const ca = S.indexOf('create or replace function public.autobahn_shop_catalog()'), ce = S.indexOf('$$;', S.indexOf('$$', ca) + 2) + 3;
  const c = S.slice(ca, ce);                       // bringt die Katalogversion schon selbst mit
  const zeilen = Object.entries(katalog()).map(([k, p]) => `  (${KATALOG_VERSION}, '${k}', ${p})`);
  return `-- ERZEUGT von tools/muenzpreise.mjs aus src/preise.js – nicht von Hand ändern.
-- HIGHWAY OVERDOSE – Preisprüfung für Münzkäufe (Katalogversion ${KATALOG_VERSION}). NUR FÜR DIE TESTUMGEBUNG vorbereitet, nicht live ausgeführt.
-- Reihenfolge: nach supabase-muenzen.sql und supabase-shop.sql, zusammen mit supabase-shop-katalog.sql. Mehrfach ausführbar.
-- Rückweg: supabase-muenzen.sql und supabase-shop.sql erneut ausführen (Tabellen dürfen stehen bleiben). Guthaben und Besitz ändern sich nicht.
${PREIS_VORSCHLAG.length ? `-- VORSCHLAG, noch nicht freigegeben: ${PREIS_VORSCHLAG.map((k) => `${k} ${katalog()[k]}`).join(', ')}\n` : ''}--
-- Einstellungen in autobahn_coin_settings ('katalog'):
--   version       neueste Preisliste auf dem Server
--   min           älteste noch angenommene Preisliste (offene Käufe älterer Spielversionen zählen mit ihrem damaligen Preis)
--   ohne_version  true = Buchungen alter Spielversionen ohne Kennung werden noch angenommen. Erst auf false stellen, wenn alle Apps aktualisiert sind.
begin;
create table if not exists public.autobahn_coin_prices (
  version int not null, item text not null, price bigint not null check (price > 0), primary key (version, item)
);
create table if not exists public.autobahn_coin_settings (key text primary key, value jsonb not null);
alter table public.autobahn_coin_prices enable row level security;     -- keine Richtlinien: nur über die Funktion
alter table public.autobahn_coin_settings enable row level security;
revoke all on public.autobahn_coin_prices, public.autobahn_coin_settings from anon, authenticated;

insert into public.autobahn_coin_prices (version, item, price) values
${zeilen.join(',\n')}
on conflict (version, item) do update set price = excluded.price;
insert into public.autobahn_coin_settings (key, value) values ('katalog', '{"version": ${KATALOG_VERSION}, "min": 1, "ohne_version": true}')
on conflict (key) do update set value = public.autobahn_coin_settings.value || jsonb_build_object('version', ${KATALOG_VERSION});

-- Preis einer Kennung: genau, sonst ohne das Auto am Ende (Optik, Anbauteile); Kennzeichen ab der fünften Änderung gleich
create or replace function public.autobahn_coin_price(p_ref text, p_version int)
returns bigint language sql stable security definer set search_path = public as $$
  select price from autobahn_coin_prices where version = p_version and item = case
    when p_ref ~ '^plate:[0-9]{1,6}$' then 'plate:' || least(split_part(p_ref, ':', 2)::int, 4)
    when p_ref ~ '^(optik|kit):' then regexp_replace(p_ref, ':[a-z0-9_]+$', '')
    else p_ref end
$$;
revoke all on function public.autobahn_coin_price(text, int) from public, anon, authenticated;

${f}

${c}
commit;
`;
}

if (process.argv[1] && fileURLToPath(import.meta.url).toLowerCase() === process.argv[1].replace(/\//g, '\\').toLowerCase()) {
  const neu = sql();
  if (process.argv.includes('--pruefen')) {
    let alt = ''; try { alt = readFileSync(ZIEL, 'utf8').replace(/\r\n/g, '\n'); } catch { /* fehlt */ }
    console.log(alt === neu ? 'supabase-preise.sql passt zu src/preise.js' : 'supabase-preise.sql ist veraltet');
    process.exit(alt === neu ? 0 : 1);
  }
  writeFileSync(ZIEL, neu);
  console.log('supabase-preise.sql geschrieben:', Object.keys(katalog()).length, 'Preise');
}
