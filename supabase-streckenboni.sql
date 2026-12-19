-- Streckenboni: Diamanten als Fund auf der Fahrbahn (höchstens 3 je Konto und UTC-Tag).
-- Der Server gibt Funde aus, prüft die Einlösung und bucht über die bestehende Diamanten-Wallet (autobahn_wallet_book).
-- Voraussetzung: supabase-shop.sql (autobahn_wallets, autobahn_ledger, autobahn_wallet_book).
-- Ausführen im Supabase-SQL-Editor. Kann mehrfach ausgeführt werden.

-- Ledger-Art 'track' zulassen (bestehende Arten bleiben)
alter table public.autobahn_ledger drop constraint if exists autobahn_ledger_kind_check;
alter table public.autobahn_ledger add constraint autobahn_ledger_kind_check
  check (kind in ('purchase', 'exchange', 'skip', 'premium', 'reversal', 'admin', 'code', 'track'));

-- Fahrten mit Streckenboni (nur zum Prüfen der Einlösungen; ältere Einträge räumt run_start auf)
create table if not exists public.autobahn_track_runs (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  mode       text not null check (mode in ('klassisch', 'geister')),
  started_at timestamptz not null default now()
);
create index if not exists autobahn_track_runs_user on public.autobahn_track_runs (user_id, started_at desc);

-- ausgegebene Diamant-Funde und ihre Einlösung (Konto + Fahrt + Fund einmalig)
create table if not exists public.autobahn_track_finds (
  find_id    uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  run_id     uuid not null references public.autobahn_track_runs (id) on delete cascade,
  offered_m  int  not null,
  offered_at timestamptz not null default now(),
  claimed_at timestamptz,
  claim_day  date,                       -- UTC-Tag der Einlösung (vom Server bestimmt)
  granted    boolean,                    -- true = gebucht, false = abgelehnt (Ergebnis bleibt für Wiederholungen gleich)
  result     jsonb
);
create index if not exists autobahn_track_finds_day on public.autobahn_track_finds (user_id, claim_day) where granted;
create index if not exists autobahn_track_finds_run on public.autobahn_track_finds (run_id);

alter table public.autobahn_track_runs enable row level security;
alter table public.autobahn_track_finds enable row level security;
revoke all on public.autobahn_track_runs, public.autobahn_track_finds from anon, authenticated;

-- verbleibende Diamanten heute (UTC)
create or replace function public.autobahn_track_left(p_user uuid)
returns int language sql stable security definer set search_path = public as $$
  select greatest(0, 3 - (select count(*) from autobahn_track_finds
    where user_id = p_user and granted and claim_day = (now() at time zone 'utc')::date))::int
$$;

-- Fahrt beginnen (nur angemeldet, nur Klassisch und Geisterfahrer)
create or replace function public.autobahn_track_run_start(p_mode text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); rid uuid;
begin
  if uid is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if p_mode not in ('klassisch', 'geister') then return jsonb_build_object('ok', false, 'err', 'mode'); end if;
  delete from autobahn_track_runs where user_id = uid and started_at < now() - interval '2 days';
  insert into autobahn_track_runs (user_id, mode) values (uid, p_mode) returning id into rid;
  return jsonb_build_object('ok', true, 'run', rid, 'left', autobahn_track_left(uid));
end $$;

-- Diamant-Fund ausgeben: höchstens ein offener Fund je Fahrt, Ausgaben passend zur Strecke, nur wenn heute noch etwas frei ist
create or replace function public.autobahn_track_offer(p_run uuid, p_meters int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r record; n int; f uuid; lft int;
begin
  if uid is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  perform pg_advisory_xact_lock(hashtext('track:' || uid::text));
  select * into r from autobahn_track_runs where id = p_run and user_id = uid;
  if not found or r.started_at < now() - interval '3 hours' then return jsonb_build_object('ok', false, 'err', 'run'); end if;
  lft := autobahn_track_left(uid);
  if lft <= 0 then return jsonb_build_object('ok', false, 'err', 'day', 'left', 0); end if;
  select find_id into f from autobahn_track_finds where run_id = p_run and claimed_at is null limit 1;
  if found then return jsonb_build_object('ok', true, 'find', f, 'left', lft); end if;
  select count(*) into n from autobahn_track_finds where run_id = p_run;
  if n >= 1 + greatest(0, coalesce(p_meters, 0)) / 400 then return jsonb_build_object('ok', false, 'err', 'rate', 'left', lft); end if;
  insert into autobahn_track_finds (user_id, run_id, offered_m) values (uid, p_run, greatest(0, coalesce(p_meters, 0))) returning find_id into f;
  return jsonb_build_object('ok', true, 'find', f, 'left', lft);
end $$;

-- Diamant einlösen: Konto, Fahrt, ausgegebener Fund, plausible Strecke, einmalig; Tageslimit und Gutschrift atomar.
-- Menge immer 1. Wiederholte Anfragen liefern dasselbe Ergebnis (auch nach Tageswechsel).
create or replace function public.autobahn_track_diamond(p_run uuid, p_find uuid, p_meters int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); r record; f record; secs double precision; res jsonb; b jsonb; day date := (now() at time zone 'utc')::date;
begin
  if uid is null then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  perform pg_advisory_xact_lock(hashtext('track:' || uid::text));   -- zwei Geräte desselben Kontos nacheinander
  select * into f from autobahn_track_finds where find_id = p_find and user_id = uid and run_id = p_run for update;
  if not found then return jsonb_build_object('ok', false, 'err', 'find'); end if;
  if f.claimed_at is not null then return coalesce(f.result, jsonb_build_object('ok', true, 'granted', f.granted)) || jsonb_build_object('repeat', true); end if;
  select * into r from autobahn_track_runs where id = p_run and user_id = uid;
  secs := extract(epoch from now() - r.started_at);
  if r.started_at < now() - interval '3 hours' then
    res := jsonb_build_object('ok', false, 'granted', false, 'err', 'old');
  elsif coalesce(p_meters, 0) < f.offered_m or coalesce(p_meters, 0) < 250 or p_meters > secs * 140 + 300 then
    res := jsonb_build_object('ok', false, 'granted', false, 'err', 'implausible');
  elsif autobahn_track_left(uid) <= 0 then
    res := jsonb_build_object('ok', true, 'granted', false, 'err', 'day', 'left', 0);
  else
    b := autobahn_wallet_book(uid, 1, 'track', p_run::text || ':' || p_find::text, p_find, jsonb_build_object('run', p_run, 'meters', p_meters));
    if not (b ->> 'ok')::boolean then return b; end if;
    update autobahn_track_finds set granted = true, claim_day = day where find_id = p_find;
    res := jsonb_build_object('ok', true, 'granted', true, 'diamonds', (b ->> 'diamonds')::int, 'left', autobahn_track_left(uid));
  end if;
  update autobahn_track_finds set claimed_at = now(), granted = coalesce(granted, false), claim_day = coalesce(claim_day, day), result = res where find_id = p_find;
  return res;
end $$;

revoke all on function public.autobahn_track_left(uuid) from public, anon, authenticated;
revoke all on function public.autobahn_track_run_start(text), public.autobahn_track_offer(uuid, int), public.autobahn_track_diamond(uuid, uuid, int) from public, anon;
grant execute on function public.autobahn_track_run_start(text), public.autobahn_track_offer(uuid, int), public.autobahn_track_diamond(uuid, uuid, int) to authenticated;
