-- HIGHWAY OVERDOSE: Shop mit Diamanten (Premiumwährung)
-- Laut docs/SHOP.md seit 19.12.2026 im echten Projekt; die Änderungen vom 22.12.2026 (Stufenprüfung, gesehener Webpreis, Wiederholungen)
-- sind vorbereitet und noch nicht ausgeführt. Nur nach Freigabe im Supabase SQL-Editor ausführen, danach supabase-shop-katalog.sql.
-- Kann gefahrlos erneut ausgeführt werden. Setzt supabase.sql, supabase-pass.sql und supabase-account.sql voraus.
--
-- Grundsätze
-- * Das Diamanten-Guthaben liegt nur hier auf dem Server (autobahn_wallets). Spieler haben keine Schreibrechte auf Tabellen.
-- * Jede Änderung am Guthaben steht im Buchungsverlauf (autobahn_ledger). Abzug und Gegenleistung laufen in einer Transaktion.
-- * Jede Ausgabe trägt eine Vorgangs-ID (op). Dieselbe ID zweimal bucht nichts doppelt, sondern liefert das erste Ergebnis.
-- * Münzen und Battle-Pass-XP liegen im Spielstand auf dem Gerät. Der Server legt dafür Gutschriften mit fester ID an
--   (autobahn_grants). Das Spiel übernimmt jede Gutschrift genau einmal und merkt sich die IDs im Spielstand. Wird ein
--   älterer Cloud-Spielstand geladen, fehlen dort die IDs – die Gutschrift wird dann erneut übernommen, nichts geht verloren.
-- * Käufe mit Echtgeld schreiben nur Server-Funktionen gut (service_role), nach Prüfung beim Zahlungsanbieter.
-- * Live-Verkauf ist über autobahn_shop_settings abgeschaltet, bis er ausdrücklich freigegeben wird.

-- ---------------------------------------------------------------- Katalog (Inhalt: supabase-shop-katalog.sql)
create table if not exists public.autobahn_shop_items (
  id                text primary key,                          -- stabile Kennung, z. B. dia_turbo
  kind              text not null check (kind in ('diamonds', 'premium')),
  name              text not null,                             -- angezeigter Name
  diamonds          int  not null default 0 check (diamonds >= 0),
  app_price_cents   int,                                       -- Zielpreis App-Stores (EUR), nur zur Information
  web_price_cents   int,                                       -- Preis Website (EUR), wird so bei Stripe abgerechnet
  dia_price         int,                                       -- Premium: Preis in Diamanten
  apple_product_id  text unique,
  google_product_id text unique,
  sort              int  not null default 0,
  active            boolean not null default true
);
create table if not exists public.autobahn_shop_exchange (
  id text primary key, diamonds int not null check (diamonds > 0), coins int not null check (coins > 0),
  sort int not null default 0, active boolean not null default true
);
create table if not exists public.autobahn_shop_skip (
  id text primary key, tiers int not null check (tiers > 0), diamonds int not null check (diamonds > 0),
  sort int not null default 0, active boolean not null default true
);
create table if not exists public.autobahn_shop_settings (key text primary key, value jsonb not null);
insert into public.autobahn_shop_settings (key, value)
values ('sales', '{"web": false, "apple": false, "google": false, "test": false}')
on conflict (key) do nothing;

-- ---------------------------------------------------------------- Guthaben, Buchungen, Bestellungen, Gutschriften
create table if not exists public.autobahn_wallets (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  diamonds   int  not null default 0,                 -- kann nach einer Rückbuchung negativ werden (dann keine Ausgaben)
  updated_at timestamptz not null default now()
);
create table if not exists public.autobahn_ledger (
  id         bigserial primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  delta      int  not null,                           -- + Kauf, - Ausgabe oder Rückbuchung
  balance    int  not null,                           -- Stand danach
  kind       text not null,                           -- erlaubte Arten: autobahn_ledger_kind_check (unten)
  ref        text,                                    -- Bestellung, Tausch-ID oder Stufen-Paket
  op_id      uuid not null,                           -- Vorgangs-ID (verhindert doppelte Buchungen)
  detail     jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (user_id, op_id)
);
-- Buchungsarten. Dieselbe Liste steht in supabase-codes-diamanten.sql und supabase-streckenboni.sql, damit die Reihenfolge egal ist.
alter table public.autobahn_ledger drop constraint if exists autobahn_ledger_kind_check;
alter table public.autobahn_ledger add constraint autobahn_ledger_kind_check
  check (kind in ('purchase', 'exchange', 'skip', 'premium', 'reversal', 'admin', 'code', 'track'));
create table if not exists public.autobahn_orders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users (id) on delete set null,   -- Bestellungen bleiben für die Buchhaltung erhalten
  provider     text not null check (provider in ('stripe', 'apple', 'google')),
  item_id      text not null references public.autobahn_shop_items (id),
  diamonds     int  not null,
  amount_cents int,                                   -- bezahlter Betrag laut Anbieter (Stores: Zielpreis, echter Preis steht beim Store)
  currency     text,
  status       text not null default 'pending' check (status in ('pending', 'paid', 'reversed', 'failed', 'canceled')),
  test         boolean not null default false,        -- Testmodus / Sandbox
  provider_tx  text,                                  -- eindeutige Transaktion beim Anbieter
  provider_ref text,                                  -- z. B. Stripe-Checkout-Session
  reason       text,
  created_at   timestamptz not null default now(),
  paid_at      timestamptz,
  reversed_at  timestamptz,
  unique (provider, provider_tx)
);
create index if not exists autobahn_orders_user on public.autobahn_orders (user_id, created_at desc);
create table if not exists public.autobahn_grants (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('coins', 'pass_xp', 'premium')),
  amount     int  not null default 0,
  season     text,
  detail     jsonb not null default '{}',
  ledger_id  bigint references public.autobahn_ledger (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists autobahn_grants_user on public.autobahn_grants (user_id, created_at);

alter table public.autobahn_shop_items    enable row level security;
alter table public.autobahn_shop_exchange enable row level security;
alter table public.autobahn_shop_skip     enable row level security;
alter table public.autobahn_shop_settings enable row level security;
alter table public.autobahn_wallets       enable row level security;
alter table public.autobahn_ledger        enable row level security;
alter table public.autobahn_orders        enable row level security;
alter table public.autobahn_grants        enable row level security;
revoke all on public.autobahn_shop_items, public.autobahn_shop_exchange, public.autobahn_shop_skip, public.autobahn_shop_settings,
  public.autobahn_wallets, public.autobahn_ledger, public.autobahn_orders, public.autobahn_grants from anon, authenticated;
grant select, insert, update, delete on public.autobahn_shop_items, public.autobahn_shop_exchange, public.autobahn_shop_skip,
  public.autobahn_shop_settings, public.autobahn_wallets, public.autobahn_ledger, public.autobahn_orders, public.autobahn_grants to service_role;
revoke all on sequence public.autobahn_ledger_id_seq from anon, authenticated;
grant usage on sequence public.autobahn_ledger_id_seq to service_role;

-- ---------------------------------------------------------------- Hilfsfunktionen (nicht öffentlich)
-- XP für Stufe lvl (wie src/pass-config.js: PASS.xpFor)
create or replace function public.autobahn_pass_xp_for(lvl int)
returns int language sql immutable as $$ select case when lvl <= 10 then 800 when lvl <= 30 then 1000 else 1200 end $$;
create or replace function public.autobahn_pass_tiers() returns int language sql immutable as $$ select 50 $$;
-- XP für p_tiers Stufen nach Stufe p_level, und die Stufe zu einem XP-Stand (wie src/pass.js: levelOf)
create or replace function public.autobahn_pass_xp_span(p_level int, p_tiers int)
returns int language sql immutable set search_path = public as $$
  select coalesce(sum(autobahn_pass_xp_for(i)), 0)::int from generate_series(p_level + 1, p_level + p_tiers) i
$$;
create or replace function public.autobahn_pass_level_of(p_xp bigint)
returns int language sql immutable set search_path = public as $$
  select count(*)::int from generate_series(1, autobahn_pass_tiers()) n where autobahn_pass_xp_span(0, n) <= p_xp
$$;

-- Pass-XP, die der Server für dieses Konto belegen kann. bought: in dieser Saison mit Diamanten gekauft.
-- known: Stand der letzten Cloud-Sicherung (nur dieselbe Saison) und gekaufte XP, die dort noch nicht übernommen sind.
create or replace function public.autobahn_pass_known(p_user uuid, p_season text, out bought bigint, out known bigint)
language plpgsql stable security definer set search_path = public as $$
declare sv jsonb;
begin
  select save into sv from autobahn_accounts where user_id = p_user and split_part(save #>> '{pass,key}', '@', 1) = p_season;
  select coalesce(sum(amount), 0), coalesce(sum(amount) filter (where not coalesce(sv #> '{shop,applied}' ? id::text, false)), 0)
    into bought, known from autobahn_grants where user_id = p_user and kind = 'pass_xp' and season = p_season;
  if sv #>> '{pass,xp}' ~ '^[0-9]{1,9}([.][0-9]+)?$' then known := known + floor((sv #>> '{pass,xp}')::numeric)::bigint; end if;
end $$;

-- aktuelle Saison mit Angabe, ob sie gerade läuft
create or replace function public.autobahn_shop_season()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', id, 'starts_at', starts_at, 'ends_at', ends_at,
      'active', now() >= starts_at and now() < ends_at)
    from autobahn_season order by created_at desc limit 1), jsonb_build_object('active', false))
$$;

-- günstigste Kombination der aktiven Stufen-Pakete für genau p_tiers Stufen (null = nicht möglich)
create or replace function public.autobahn_skip_cost(p_tiers int)
returns int language plpgsql stable security definer set search_path = public as $$
declare best int[]; i int; r record;
begin
  if p_tiers is null or p_tiers <= 0 then return null; end if;
  best := array_fill(null::int, array[p_tiers + 1], array[0]);
  best[0] := 0;
  for i in 1..p_tiers loop
    for r in select tiers, diamonds from autobahn_shop_skip where active loop
      if r.tiers <= i and best[i - r.tiers] is not null and (best[i] is null or best[i - r.tiers] + r.diamonds < best[i]) then
        best[i] := best[i - r.tiers] + r.diamonds;
      end if;
    end loop;
  end loop;
  return best[p_tiers];
end $$;

-- Guthaben sperren und ändern, Buchung schreiben. p_need: Mindestguthaben vor der Buchung (für Ausgaben).
create or replace function public.autobahn_wallet_book(p_user uuid, p_delta int, p_kind text, p_ref text, p_op uuid,
  p_detail jsonb default '{}', p_need int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare bal int; lid bigint; old record;
begin
  insert into autobahn_wallets (user_id) values (p_user) on conflict (user_id) do nothing;
  select diamonds into bal from autobahn_wallets where user_id = p_user for update;   -- sperrt parallele Buchungen dieses Kontos
  select id, balance into old from autobahn_ledger where user_id = p_user and op_id = p_op;
  if found then return jsonb_build_object('ok', true, 'repeat', true, 'ledger', old.id, 'diamonds', bal); end if;
  if p_need is not null and bal < p_need then
    return jsonb_build_object('ok', false, 'err', 'funds', 'diamonds', bal, 'missing', p_need - bal);
  end if;
  bal := bal + p_delta;
  update autobahn_wallets set diamonds = bal, updated_at = now() where user_id = p_user;
  insert into autobahn_ledger (user_id, delta, balance, kind, ref, op_id, detail)
  values (p_user, p_delta, bal, p_kind, p_ref, p_op, coalesce(p_detail, '{}')) returning id into lid;
  return jsonb_build_object('ok', true, 'repeat', false, 'ledger', lid, 'diamonds', bal);
end $$;

-- Dieselbe Anfrage noch einmal (gleiche Vorgangs-ID, z. B. nach verlorener Antwort): Ergebnis der ersten Buchung, sonst null.
-- Steht vor allen anderen Prüfungen: Eine gebuchte Ausgabe wird auch nach einem Preis- oder Saisonwechsel als gebucht gemeldet.
create or replace function public.autobahn_op_done(p_user uuid, p_op uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('ok', true, 'repeat', true, 'ledger', l.id, 'grant', g.id,
      'diamonds', (select diamonds from autobahn_wallets where user_id = p_user))
    || case g.kind when 'coins' then jsonb_build_object('coins', g.amount)
         when 'pass_xp' then jsonb_build_object('xp', g.amount, 'to', (g.detail ->> 'to')::int) else '{}'::jsonb end
  from autobahn_ledger l left join autobahn_grants g on g.ledger_id = l.id
  where l.user_id = p_user and l.op_id = p_op limit 1
$$;

-- ---------------------------------------------------------------- Öffentlich: Katalog
create or replace function public.autobahn_shop_catalog()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'version', coalesce((select (value ->> 'version')::int from autobahn_shop_settings where key = 'katalog'), 1),
    'currency', 'EUR',
    'sales', coalesce((select value from autobahn_shop_settings where key = 'sales'), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'name', name, 'diamonds', diamonds,
        'app_price_cents', app_price_cents, 'web_price_cents', web_price_cents, 'dia_price', dia_price,
        'apple', apple_product_id, 'google', google_product_id) order by sort) from autobahn_shop_items where active), '[]'::jsonb),
    'exchange', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'diamonds', diamonds, 'coins', coins) order by sort)
        from autobahn_shop_exchange where active), '[]'::jsonb),
    'skip', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'tiers', tiers, 'diamonds', diamonds) order by sort)
        from autobahn_shop_skip where active), '[]'::jsonb),
    'season', autobahn_shop_season(),
    'tiers', autobahn_pass_tiers())
$$;

-- ---------------------------------------------------------------- Angemeldet: eigener Stand
-- Guthaben, alle Gutschriften (das Spiel übernimmt die noch fehlenden), letzte Bestellungen und Buchungen
create or replace function public.autobahn_shop_state()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth'; end if;
  return jsonb_build_object(
    'diamonds', coalesce((select diamonds from autobahn_wallets where user_id = uid), 0),
    'grants', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'amount', amount, 'season', season,
        'detail', detail, 'at', created_at) order by created_at) from autobahn_grants where user_id = uid), '[]'::jsonb),
    'orders', coalesce((select jsonb_agg(o) from (select jsonb_build_object('id', id, 'item', item_id, 'diamonds', diamonds,
        'provider', provider, 'status', status, 'test', test, 'at', created_at, 'paid_at', paid_at) o
        from autobahn_orders where user_id = uid order by created_at desc limit 20) x), '[]'::jsonb),
    'ledger', coalesce((select jsonb_agg(l) from (select jsonb_build_object('delta', delta, 'balance', balance, 'kind', kind,
        'ref', ref, 'at', created_at) l from autobahn_ledger where user_id = uid order by id desc limit 30) y), '[]'::jsonb));
end $$;

-- Status einer eigenen Bestellung (Website: „Zahlung wird geprüft“)
create or replace function public.autobahn_order_status(p_order uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); o record;
begin
  if uid is null then raise exception 'auth'; end if;
  select * into o from autobahn_orders where id = p_order and user_id = uid;
  if not found then return jsonb_build_object('ok', false, 'err', 'unknown'); end if;
  return jsonb_build_object('ok', true, 'status', o.status, 'item', o.item_id, 'diamonds', o.diamonds, 'test', o.test,
    'balance', coalesce((select diamonds from autobahn_wallets where user_id = uid), 0));
end $$;

-- ---------------------------------------------------------------- Angemeldet: Ausgaben
-- Diamanten gegen Münzen. p_cost = Preis, den der Spieler gesehen hat (geändert → nichts gebucht, neue Vorschau).
create or replace function public.autobahn_shop_exchange(p_op uuid, p_id text, p_cost int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); e record; b jsonb; g uuid;
begin
  if uid is null then raise exception 'auth'; end if;
  if p_op is null then return jsonb_build_object('ok', false, 'err', 'op'); end if;
  b := autobahn_op_done(uid, p_op);
  if b is not null then return b; end if;
  select * into e from autobahn_shop_exchange where id = p_id and active;
  if not found then return jsonb_build_object('ok', false, 'err', 'changed'); end if;
  if e.diamonds is distinct from p_cost then
    return jsonb_build_object('ok', false, 'err', 'changed', 'cost', e.diamonds, 'coins', e.coins);
  end if;
  b := autobahn_wallet_book(uid, -e.diamonds, 'exchange', e.id, p_op, jsonb_build_object('coins', e.coins), e.diamonds);
  if not (b ->> 'ok')::boolean then return b; end if;
  if (b ->> 'repeat')::boolean then
    select id into g from autobahn_grants where ledger_id = (b ->> 'ledger')::bigint;
    return b || jsonb_build_object('grant', g);
  end if;
  insert into autobahn_grants (user_id, kind, amount, detail, ledger_id)
  values (uid, 'coins', e.coins, jsonb_build_object('exchange', e.id, 'diamonds', e.diamonds), (b ->> 'ledger')::bigint)
  returning id into g;
  return b || jsonb_build_object('grant', g, 'coins', e.coins);
end $$;

-- Battle-Pass-Stufen überspringen. p_level = aktuelle Stufe laut Spielstand, p_season = Saison laut Gerät.
-- Gutschrift: XP genau für die Stufen p_level+1 … p_level+p_tiers (Teilfortschritt in der Stufe bleibt erhalten).
-- Die Stufe wird geprüft, weil höhere Stufen mehr XP kosten: Eine Meldung, die mehr XP brächte als der belegte Stand
-- (Cloud-Sicherung und bisherige Käufe), oder die unter den schon gekauften XP liegt, wird mit err = 'level' abgelehnt.
-- Gebucht wird dann nichts; nach dem nächsten Abgleich des Spielstands geht es.
create or replace function public.autobahn_shop_skip(p_op uuid, p_tiers int, p_cost int, p_season text, p_level int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s jsonb := autobahn_shop_season(); c int; xp int; b jsonb; g uuid; k record; lvl int;
begin
  if uid is null then raise exception 'auth'; end if;
  if p_op is null then return jsonb_build_object('ok', false, 'err', 'op'); end if;
  perform 1 from autobahn_wallets where user_id = uid for update;         -- zwei Käufe desselben Kontos nacheinander prüfen
  b := autobahn_op_done(uid, p_op);
  if b is not null then return b; end if;
  if not coalesce((s ->> 'active')::boolean, false) then return jsonb_build_object('ok', false, 'err', 'season', 'season', s); end if;
  if p_season is distinct from s ->> 'id' then return jsonb_build_object('ok', false, 'err', 'season', 'season', s); end if;
  if p_level is null or p_level < 0 then return jsonb_build_object('ok', false, 'err', 'level'); end if;
  if p_level >= autobahn_pass_tiers() then return jsonb_build_object('ok', false, 'err', 'max'); end if;
  if p_tiers is null or p_tiers < 1 or p_level + p_tiers > autobahn_pass_tiers() then
    return jsonb_build_object('ok', false, 'err', 'range', 'left', autobahn_pass_tiers() - p_level);
  end if;
  c := autobahn_skip_cost(p_tiers);
  if c is null then return jsonb_build_object('ok', false, 'err', 'changed'); end if;
  if c is distinct from p_cost then return jsonb_build_object('ok', false, 'err', 'changed', 'cost', c); end if;
  xp := autobahn_pass_xp_span(p_level, p_tiers);
  select * into k from autobahn_pass_known(uid, s ->> 'id');
  lvl := autobahn_pass_level_of(k.known);
  if p_level < autobahn_pass_level_of(k.bought) or (p_level > lvl and xp > autobahn_pass_xp_span(lvl, p_tiers)) then
    return jsonb_build_object('ok', false, 'err', 'level', 'level', lvl);
  end if;
  b := autobahn_wallet_book(uid, -c, 'skip', p_tiers::text, p_op,
    jsonb_build_object('from', p_level, 'to', p_level + p_tiers, 'season', s ->> 'id', 'xp', xp), c);
  if not (b ->> 'ok')::boolean then return b; end if;
  if (b ->> 'repeat')::boolean then
    select id into g from autobahn_grants where ledger_id = (b ->> 'ledger')::bigint;
    return b || jsonb_build_object('grant', g);
  end if;
  insert into autobahn_grants (user_id, kind, amount, season, detail, ledger_id)
  values (uid, 'pass_xp', xp, s ->> 'id', jsonb_build_object('from', p_level, 'to', p_level + p_tiers, 'tiers', p_tiers),
    (b ->> 'ledger')::bigint)
  returning id into g;
  return b || jsonb_build_object('grant', g, 'xp', xp, 'to', p_level + p_tiers);
end $$;

-- Premium-Pass der laufenden Saison mit Diamanten (nur wenn im Katalog ein Diamantenpreis gesetzt und aktiv ist)
create or replace function public.autobahn_shop_premium(p_op uuid, p_player uuid, p_secret text, p_season text, p_cost int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s jsonb := autobahn_shop_season(); it record; b jsonb; g uuid;
begin
  if uid is null then raise exception 'auth'; end if;
  if p_op is null then return jsonb_build_object('ok', false, 'err', 'op'); end if;
  b := autobahn_op_done(uid, p_op);
  if b is not null then return b; end if;
  select * into it from autobahn_shop_items where kind = 'premium' and active and dia_price is not null limit 1;
  if not found then return jsonb_build_object('ok', false, 'err', 'off'); end if;
  if not coalesce((s ->> 'active')::boolean, false) or p_season is distinct from s ->> 'id' then
    return jsonb_build_object('ok', false, 'err', 'season', 'season', s);
  end if;
  if it.dia_price is distinct from p_cost then return jsonb_build_object('ok', false, 'err', 'changed', 'cost', it.dia_price); end if;
  if not autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'player'); end if;
  -- Premium hängt am Online-Fahrerprofil. Ohne Profil vor der Buchung abbrechen, statt erst beim Eintrag zu scheitern.
  if not exists (select 1 from autobahn_players where player = p_player) then return jsonb_build_object('ok', false, 'err', 'profil'); end if;
  if exists (select 1 from autobahn_pass_premium where player = p_player and season = s ->> 'id') then
    return jsonb_build_object('ok', false, 'err', 'owned');
  end if;
  b := autobahn_wallet_book(uid, -it.dia_price, 'premium', s ->> 'id', p_op, jsonb_build_object('player', p_player), it.dia_price);
  if not (b ->> 'ok')::boolean or (b ->> 'repeat')::boolean then return b; end if;
  insert into autobahn_pass_premium (player, season, via) values (p_player, s ->> 'id', 'diamonds') on conflict do nothing;
  insert into autobahn_grants (user_id, kind, season, detail, ledger_id)
  values (uid, 'premium', s ->> 'id', jsonb_build_object('player', p_player), (b ->> 'ledger')::bigint) returning id into g;
  return b || jsonb_build_object('grant', g);
end $$;

-- ---------------------------------------------------------------- Nur Server-Funktionen (service_role): Käufe
-- Ist der Verkauf über diesen Anbieter erlaubt? Testkäufe nur, wenn 'test' an ist; echte nur, wenn der Anbieter freigegeben ist.
create or replace function public.autobahn_sales_open(p_provider text, p_test boolean)
returns boolean language sql stable security definer set search_path = public as $$
  select case when p_test then coalesce((value ->> 'test')::boolean, false) else coalesce((value ->> case p_provider
    when 'stripe' then 'web' else p_provider end)::boolean, false) end
  from autobahn_shop_settings where key = 'sales'
$$;

-- Website: Bestellung anlegen (Preis und Menge kommen nur aus dem Katalog)
-- p_seen: Betrag in Cent, den der Käufer gesehen hat. Weicht er vom Katalog ab, entsteht keine Bestellung (err = 'changed' mit neuem Betrag).
-- null = ältere Website ohne diese Angabe, wird weiter angenommen; Stripe zeigt den Betrag vor dem Bezahlen in jedem Fall.
drop function if exists public.autobahn_order_create_web(uuid, text, boolean);      -- frühere Fassung ohne p_seen
create or replace function public.autobahn_order_create_web(p_user uuid, p_item text, p_test boolean, p_seen int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it record; oid uuid;
begin
  if not coalesce(autobahn_sales_open('stripe', p_test), false) then return jsonb_build_object('ok', false, 'err', 'closed'); end if;
  if not exists (select 1 from auth.users where id = p_user) then return jsonb_build_object('ok', false, 'err', 'user'); end if;
  select * into it from autobahn_shop_items where id = p_item and kind = 'diamonds' and active and web_price_cents is not null;
  if not found then return jsonb_build_object('ok', false, 'err', 'item'); end if;
  if p_seen is not null and p_seen <> it.web_price_cents then
    return jsonb_build_object('ok', false, 'err', 'changed', 'item', it.id, 'diamonds', it.diamonds, 'amount_cents', it.web_price_cents, 'currency', 'EUR');
  end if;
  insert into autobahn_orders (user_id, provider, item_id, diamonds, amount_cents, currency, test)
  values (p_user, 'stripe', it.id, it.diamonds, it.web_price_cents, 'EUR', p_test) returning id into oid;
  return jsonb_build_object('ok', true, 'order', oid, 'item', it.id, 'name', it.name, 'diamonds', it.diamonds,
    'amount_cents', it.web_price_cents, 'currency', 'EUR');
end $$;

-- Stripe: bezahlte Checkout-Session (nur aus dem signierten Webhook). Doppelte Meldungen ändern nichts.
create or replace function public.autobahn_order_paid_stripe(p_order uuid, p_tx text, p_session text, p_amount int,
  p_currency text, p_test boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; b jsonb;
begin
  select * into o from autobahn_orders where id = p_order for update;
  if not found then return jsonb_build_object('ok', false, 'err', 'unknown'); end if;
  if o.status = 'paid' or o.status = 'reversed' then return jsonb_build_object('ok', true, 'repeat', true, 'status', o.status); end if;
  if o.provider <> 'stripe' or o.test is distinct from p_test then return jsonb_build_object('ok', false, 'err', 'mismatch'); end if;
  if o.amount_cents is distinct from p_amount or upper(p_currency) <> o.currency then
    update autobahn_orders set status = 'failed', reason = 'Betrag passt nicht: ' || p_amount || ' ' || p_currency where id = o.id;
    return jsonb_build_object('ok', false, 'err', 'amount');
  end if;
  if o.user_id is null then
    update autobahn_orders set status = 'failed', reason = 'Konto gelöscht', provider_tx = p_tx where id = o.id;
    return jsonb_build_object('ok', false, 'err', 'user');
  end if;
  update autobahn_orders set status = 'paid', provider_tx = p_tx, provider_ref = p_session, paid_at = now() where id = o.id;
  b := autobahn_wallet_book(o.user_id, o.diamonds, 'purchase', o.id::text, o.id,
    jsonb_build_object('provider', 'stripe', 'item', o.item_id, 'test', o.test));
  return b || jsonb_build_object('order', o.id);
end $$;

-- App Store / Google Play: geprüfter Kauf. p_tx = Transaktions-ID beim Store (eindeutig). Doppelte Meldungen ändern nichts.
create or replace function public.autobahn_order_paid_store(p_user uuid, p_provider text, p_product text, p_tx text,
  p_test boolean, p_ref text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare it record; o record; oid uuid; b jsonb;
begin
  if p_provider not in ('apple', 'google') or p_tx is null or p_tx = '' then return jsonb_build_object('ok', false, 'err', 'input'); end if;
  select * into o from autobahn_orders where provider = p_provider and provider_tx = p_tx;
  if found then
    if o.user_id is distinct from p_user then return jsonb_build_object('ok', false, 'err', 'other_user'); end if;
    return jsonb_build_object('ok', true, 'repeat', true, 'status', o.status, 'order', o.id,
      'diamonds', coalesce((select diamonds from autobahn_wallets where user_id = p_user), 0));
  end if;
  if not coalesce(autobahn_sales_open(p_provider, p_test), false) then return jsonb_build_object('ok', false, 'err', 'closed'); end if;
  select * into it from autobahn_shop_items
  where kind = 'diamonds' and (case p_provider when 'apple' then apple_product_id else google_product_id end) = p_product;
  if not found then return jsonb_build_object('ok', false, 'err', 'item'); end if;
  begin
    insert into autobahn_orders (user_id, provider, item_id, diamonds, amount_cents, currency, status, test, provider_tx, provider_ref, paid_at)
    values (p_user, p_provider, it.id, it.diamonds, it.app_price_cents, 'EUR', 'paid', p_test, p_tx, p_ref, now())
    returning id into oid;
  exception when unique_violation then
    return jsonb_build_object('ok', true, 'repeat', true);         -- gleichzeitige zweite Meldung derselben Transaktion
  end;
  b := autobahn_wallet_book(p_user, it.diamonds, 'purchase', oid::text, oid,
    jsonb_build_object('provider', p_provider, 'item', it.id, 'test', p_test));
  return b || jsonb_build_object('order', oid, 'item', it.id, 'added', it.diamonds);
end $$;

-- Rückerstattung oder Rückbuchung: Diamanten werden wieder abgezogen (Guthaben kann negativ werden, dann sind
-- Ausgaben gesperrt, bis es wieder im Plus ist). Bereits übernommene Münzen und Stufen bleiben im Buchungsverlauf sichtbar.
create or replace function public.autobahn_order_reverse(p_provider text, p_tx text, p_reason text, p_order uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o record; b jsonb;
begin
  if p_order is not null then select * into o from autobahn_orders where id = p_order for update;
  else select * into o from autobahn_orders where provider = p_provider and provider_tx = p_tx for update; end if;
  if not found then return jsonb_build_object('ok', false, 'err', 'unknown'); end if;
  if o.status = 'reversed' then return jsonb_build_object('ok', true, 'repeat', true); end if;
  if o.status <> 'paid' then
    update autobahn_orders set status = 'canceled', reason = p_reason where id = o.id;
    return jsonb_build_object('ok', true, 'status', 'canceled');
  end if;
  update autobahn_orders set status = 'reversed', reversed_at = now(), reason = p_reason where id = o.id;
  if o.user_id is null then return jsonb_build_object('ok', true, 'status', 'reversed', 'note', 'Konto gelöscht'); end if;
  b := autobahn_wallet_book(o.user_id, -o.diamonds, 'reversal', o.id::text,
    (substr(md5('reverse:' || o.id::text), 1, 8) || '-' || substr(md5('reverse:' || o.id::text), 9, 4) || '-' ||
     substr(md5('reverse:' || o.id::text), 13, 4) || '-' || substr(md5('reverse:' || o.id::text), 17, 4) || '-' ||
     substr(md5('reverse:' || o.id::text), 21, 12))::uuid,
    jsonb_build_object('reason', p_reason, 'provider', o.provider));
  return b || jsonb_build_object('status', 'reversed', 'order', o.id);
end $$;

-- Website: Checkout-Session zur Bestellung merken
create or replace function public.autobahn_order_set_ref(p_order uuid, p_ref text)
returns void language sql security definer set search_path = public as $$
  update autobahn_orders set provider_ref = p_ref where id = p_order and status = 'pending'
$$;

-- ---------------------------------------------------------------- Rechte
-- Neue Funktionen sind sonst für alle aufrufbar: zuerst sperren, dann gezielt freigeben. Andere Funktionen bleiben unberührt.
revoke all on function public.autobahn_pass_xp_for(int), public.autobahn_pass_tiers(), public.autobahn_shop_season(),
  public.autobahn_pass_xp_span(int, int), public.autobahn_pass_level_of(bigint), public.autobahn_pass_known(uuid, text),
  public.autobahn_op_done(uuid, uuid),
  public.autobahn_skip_cost(int), public.autobahn_wallet_book(uuid, int, text, text, uuid, jsonb, int),
  public.autobahn_shop_catalog(), public.autobahn_shop_state(), public.autobahn_order_status(uuid),
  public.autobahn_shop_exchange(uuid, text, int), public.autobahn_shop_skip(uuid, int, int, text, int),
  public.autobahn_shop_premium(uuid, uuid, text, text, int), public.autobahn_sales_open(text, boolean),
  public.autobahn_order_create_web(uuid, text, boolean, int), public.autobahn_order_paid_stripe(uuid, text, text, int, text, boolean),
  public.autobahn_order_paid_store(uuid, text, text, text, boolean, text), public.autobahn_order_reverse(text, text, text, uuid),
  public.autobahn_order_set_ref(uuid, text)
  from public, anon, authenticated;
grant execute on function public.autobahn_shop_catalog() to anon, authenticated;
grant execute on function public.autobahn_shop_state() to authenticated;
grant execute on function public.autobahn_order_status(uuid) to authenticated;
grant execute on function public.autobahn_shop_exchange(uuid, text, int) to authenticated;
grant execute on function public.autobahn_shop_skip(uuid, int, int, text, int) to authenticated;
grant execute on function public.autobahn_shop_premium(uuid, uuid, text, text, int) to authenticated;
grant execute on function public.autobahn_order_create_web(uuid, text, boolean, int) to service_role;
grant execute on function public.autobahn_order_paid_stripe(uuid, text, text, int, text, boolean) to service_role;
grant execute on function public.autobahn_order_paid_store(uuid, text, text, text, boolean, text) to service_role;
grant execute on function public.autobahn_order_reverse(text, text, text, uuid) to service_role;
grant execute on function public.autobahn_order_set_ref(uuid, text) to service_role;
