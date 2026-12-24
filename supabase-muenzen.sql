-- HIGHWAY OVERDOSE – Münzen auf dem Server (Schritt 1: Kontostand, Buchungen, Obergrenzen).
-- Das Spiel merkt jede Münz-Änderung als Buchung (eigene ID, nie doppelt) und schickt sie mit autobahn_coins_sync.
-- Der Server prüft und bucht; sein Stand ist maßgeblich. Mehrfach ausführbar.
-- Achtung: Dieses Skript ersetzt autobahn_coins_sync durch die Fassung ohne Preisprüfung. Läuft supabase-preise.sql schon,
-- danach supabase-preise.sql erneut ausführen (oder bewusst weglassen: Das ist der Rückweg). Guthaben ändern sich dabei nicht.
--
-- Regeln (Entscheidung 19.12.2026):
--   Fahrt:        höchstens 10.000 Münzen je Minute Fahrzeit (Battle-Pass-Münzboost: doppelt).
--                 Fahrzeit kann nicht schneller verbraucht werden als die echte Zeit vergeht
--                 (Vorrat höchstens 240 Minuten) – erfundene Riesenfahrten bringen nichts.
--   Übernahme:    der bisherige Stand einmal, höchstens 500.000.
--   Belohnungen:  je Art eigene Grenzen (Battle Pass, Aufgaben, Tagesbonus, Rivalen, Tutorial, Werbung);
--                 Geschenkcodes und Diamanten-Tausch nur mit passendem Server-Beleg.
--   Ausgaben:     nur, wenn genug Münzen da sind.
--   Leitstelle:   Münzen geben oder auf 0 setzen nur für Admin-Konten (autobahn_is_admin, supabase-admin.sql).

create table if not exists public.autobahn_coin_wallets (
  player     uuid primary key references public.autobahn_players (player) on delete cascade,
  balance    bigint not null default 0 check (balance >= 0),
  run_min    double precision not null default 240,      -- Fahrzeit-Vorrat in Minuten (füllt sich mit der echten Zeit)
  run_at     timestamptz not null default now(),
  migrated   boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.autobahn_coin_ledger (
  id         bigserial primary key,
  player     uuid not null references public.autobahn_players (player) on delete cascade,
  op         uuid not null unique,
  kind       text not null,
  ref        text,
  asked      bigint not null default 0,
  delta      bigint not null default 0,
  balance    bigint not null,
  detail     jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists autobahn_coin_ledger_kind on public.autobahn_coin_ledger (player, kind, created_at);
create index if not exists autobahn_coin_ledger_ref on public.autobahn_coin_ledger (player, kind, ref);
alter table public.autobahn_coin_wallets enable row level security;   -- keine Richtlinien: nur über die Funktion
alter table public.autobahn_coin_ledger enable row level security;
revoke all on public.autobahn_coin_wallets from anon, authenticated;
revoke all on public.autobahn_coin_ledger from anon, authenticated;
revoke all on sequence public.autobahn_coin_ledger_id_seq from anon, authenticated;

-- Buchungen abgleichen. p_local: Stand im Spiel ohne die noch offenen Buchungen (nur für die einmalige Übernahme).
-- p_ops: [{ op: uuid, k: Art, n: Betrag (positiv), ref, m: { t: Fahrzeit s, b: Münzboost } }]
-- Antwort: { ok, balance, res: [{ op, ok, d: gebuchter Betrag, err }] }
create or replace function public.autobahn_coins_sync(p_player uuid, p_secret text, p_local bigint default 0, p_ops jsonb default '[]'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_rate    constant int := 10000;          -- Münzen je Minute Fahrzeit
  c_boost   constant int := 2;              -- Battle-Pass-Münzboost
  c_vorrat  constant double precision := 240;
  c_migrate constant bigint := 500000;
  c_max_ops constant int := 200;            -- je Aufruf
  w     public.autobahn_coin_wallets;
  o     jsonb;
  k     text;
  r     text;
  amt   bigint;
  opid  uuid;
  ok    bigint;
  x     bigint;
  err   text;
  mins  double precision;
  det   jsonb;
  res   jsonb := '[]'::jsonb;
  n     int := 0;
  uid   uuid := auth.uid();
  day0  timestamptz := date_trunc('day', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
begin
  if p_player is null or not public.autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if not exists (select 1 from public.autobahn_players where player = p_player) then return jsonb_build_object('ok', false, 'err', 'profil'); end if;
  if jsonb_typeof(coalesce(p_ops, '[]'::jsonb)) <> 'array' then return jsonb_build_object('ok', false, 'err', 'ops'); end if;

  insert into public.autobahn_coin_wallets (player) values (p_player) on conflict (player) do nothing;
  select * into w from public.autobahn_coin_wallets where player = p_player for update;

  -- einmalige Übernahme des bisherigen Stands (gekappt)
  if not w.migrated then
    w.balance := greatest(0, least(coalesce(p_local, 0), c_migrate));
    w.migrated := true;
    insert into public.autobahn_coin_ledger (player, op, kind, asked, delta, balance)
    values (p_player, gen_random_uuid(), 'migration', greatest(0, coalesce(p_local, 0)), w.balance, w.balance);
  end if;

  -- Fahrzeit-Vorrat: wächst mit der echten Zeit, höchstens c_vorrat Minuten
  w.run_min := least(c_vorrat, w.run_min + greatest(0, extract(epoch from (now() - w.run_at))) / 60.0);
  w.run_at := now();

  for o in select value from jsonb_array_elements(coalesce(p_ops, '[]'::jsonb)) loop
    n := n + 1;
    exit when n > c_max_ops;
    err := null; ok := 0; det := '{}'::jsonb;
    begin
      opid := (o ->> 'op')::uuid;
      amt := floor(least(greatest(coalesce((o ->> 'n')::numeric, 0), 0), 100000000))::bigint;
      mins := least(greatest(coalesce((o -> 'm' ->> 't')::double precision, 0), 0), 7200) / 60.0;
    exception when others then
      opid := null;
    end;
    k := o ->> 'k';
    r := left(o ->> 'ref', 120);
    if opid is null or k is null then
      res := res || jsonb_build_object('op', o ->> 'op', 'ok', false, 'err', 'bad');
      continue;
    end if;
    -- dieselbe Buchung kommt nie zweimal durch (z. B. nach Verbindungsabbruch erneut geschickt)
    select delta, (detail ->> 'err') into x, err from public.autobahn_coin_ledger where op = opid and player = p_player;
    if found then
      res := res || (jsonb_build_object('op', opid, 'ok', err is null, 'd', x, 'dup', true) || (case when err is null then '{}'::jsonb else jsonb_build_object('err', err) end));
      continue;
    end if;
    if exists (select 1 from public.autobahn_coin_ledger where op = opid) then
      res := res || jsonb_build_object('op', opid, 'ok', false, 'err', 'bad');
      continue;
    end if;

    case k
      when 'run' then
        mins := least(mins, w.run_min);
        ok := least(amt, floor(mins * c_rate * (case when (o -> 'm' ->> 'b') = 'true' then c_boost else 1 end)))::bigint;
        w.run_min := w.run_min - mins;
        det := jsonb_build_object('min', round(mins::numeric, 2), 'b', (o -> 'm' ->> 'b') = 'true');
      when 'ad_double' then
        select delta into x from public.autobahn_coin_ledger where player = p_player and kind = 'run' and op::text = r;
        if not found then err := 'ref';
        elsif exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'ad_double' and ref = r and delta > 0) then err := 'used';
        elsif (select count(*) from public.autobahn_coin_ledger where player = p_player and kind = 'ad_double' and delta > 0 and created_at >= day0) >= 50 then err := 'day';
        else ok := least(amt, x); end if;
      when 'ad_free' then
        if (select count(*) from public.autobahn_coin_ledger where player = p_player and kind = 'ad_free' and delta > 0 and created_at >= day0) >= 3 then err := 'day';
        else ok := least(amt, 1000); end if;
      when 'ad_wheel' then
        if (select count(*) from public.autobahn_coin_ledger where player = p_player and kind = 'ad_wheel' and delta > 0 and created_at >= day0) >= 1 then err := 'day';
        else ok := least(amt, 5000); end if;
      when 'pass' then
        ok := least(amt, 50000, greatest(0, 400000 - (select coalesce(sum(delta), 0) from public.autobahn_coin_ledger where player = p_player and kind = 'pass' and created_at >= day0)));
      when 'mission' then
        ok := least(amt, 7500, greatest(0, 15000 - (select coalesce(sum(delta), 0) from public.autobahn_coin_ledger where player = p_player and kind = 'mission' and created_at >= day0)));
      when 'daily' then
        if exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'daily' and delta > 0 and created_at >= day0) then err := 'used';
        else ok := least(amt, 1000); end if;
      when 'rival' then
        ok := least(amt, 50000, greatest(0, 200000 - (select coalesce(sum(delta), 0) from public.autobahn_coin_ledger where player = p_player and kind = 'rival' and created_at >= day0)));
      when 'tutorial' then
        if exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'tutorial' and delta > 0) then err := 'used';
        else ok := least(amt, 2500); end if;
      when 'code' then
        select coalesce((rewards ->> 'coins')::bigint, 0) into x from public.autobahn_redemptions where tx::text = r and player = p_player;
        if not found then err := 'ref';
        elsif exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'code' and ref = r and delta > 0) then err := 'used';
        else ok := least(amt, x); end if;
      when 'grant' then
        if uid is null then err := 'konto';
        else
          select amount into x from public.autobahn_grants where id::text = r and user_id = uid and kind = 'coins';
          if not found then err := 'ref';
          elsif exists (select 1 from public.autobahn_coin_ledger where kind = 'grant' and ref = r and delta > 0) then err := 'used';
          else ok := least(amt, x); end if;
        end if;
      when 'admin' then
        if public.autobahn_is_admin() then ok := amt; else err := 'admin'; end if;
      when 'admin_zero' then
        if public.autobahn_is_admin() then ok := -w.balance; else err := 'admin'; end if;
      when 'spend' then
        if amt <= 0 then err := 'bad';
        elsif w.balance < amt then err := 'funds';
        else ok := -amt; end if;
      when 'refund' then
        select -delta into x from public.autobahn_coin_ledger where player = p_player and kind = 'spend' and op::text = r and delta < 0;
        if not found then err := 'ref';
        elsif exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'refund' and ref = r and delta > 0) then err := 'used';
        else ok := least(amt, x); end if;
      else
        err := 'kind';
    end case;

    if err is not null then
      res := res || jsonb_build_object('op', opid, 'ok', false, 'err', err);
      -- ohne Anmeldung (Diamanten-Tausch): nicht festhalten, das Spiel versucht es später mit Konto erneut
      if err <> 'konto' then
        insert into public.autobahn_coin_ledger (player, op, kind, ref, asked, delta, balance, detail)
        values (p_player, opid, k, r, greatest(amt, 0), 0, w.balance, jsonb_build_object('err', err));
      end if;
      continue;
    end if;
    w.balance := greatest(0, w.balance + ok);
    insert into public.autobahn_coin_ledger (player, op, kind, ref, asked, delta, balance, detail)
    values (p_player, opid, k, r, amt, ok, w.balance, det);
    res := res || jsonb_build_object('op', opid, 'ok', true, 'd', ok);
  end loop;

  update public.autobahn_coin_wallets
     set balance = w.balance, run_min = w.run_min, run_at = w.run_at, migrated = w.migrated, updated_at = now()
   where player = p_player;
  return jsonb_build_object('ok', true, 'balance', w.balance, 'res', res, 'more', n > c_max_ops);
end $$;
revoke all on function public.autobahn_coins_sync(uuid, text, bigint, jsonb) from public;
grant execute on function public.autobahn_coins_sync(uuid, text, bigint, jsonb) to anon, authenticated;
do $$ begin
  if to_regclass('public.autobahn_coin_prices') is not null then
    raise notice 'Die Preisprüfung ist jetzt aus. Zum Einschalten supabase-preise.sql erneut ausführen.';
  end if;
end $$;
