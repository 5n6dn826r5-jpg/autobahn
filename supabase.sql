-- Autobahn: Profile, Online-Bestenliste und Kennzeichen-Sperre
-- Einmal im Supabase-Projekt (dasselbe wie ArrowAway) im SQL Editor ausführen: alles einfügen, "Run".
-- Kann gefahrlos mehrmals ausgeführt werden.

create table if not exists public.autobahn_players (
  player     uuid primary key,
  name       text not null check (char_length(name) between 2 and 16),
  avatar     text,                                  -- kleines Profilbild als JPEG-Daten-URL
  plate      text,                                  -- Kennzeichen, z. B. D|GE|MT|1907
  car        text,
  best       bigint not null default 0,             -- Rekord aller Zeiten
  best_km    real   not null default 0,
  week       text,                                  -- Woche des Wochenrekords, z. B. 2026-W51
  week_best  bigint not null default 0,
  week_km    real   not null default 0,
  stats      jsonb  not null default '{}'::jsonb,   -- Statistiken fürs Profil
  updated_at timestamptz not null default now()
);
create unique index if not exists autobahn_players_plate on public.autobahn_players (plate) where plate is not null;
create index if not exists autobahn_players_best on public.autobahn_players (best desc);
create index if not exists autobahn_players_week on public.autobahn_players (week, week_best desc);

-- Lesen darf jeder, schreiben nur über die Funktionen unten
alter table public.autobahn_players enable row level security;
drop policy if exists "autobahn lesen" on public.autobahn_players;
create policy "autobahn lesen" on public.autobahn_players for select to anon, authenticated using (true);
grant select on public.autobahn_players to anon, authenticated;

-- Profil anlegen oder ändern
create or replace function public.autobahn_profile(p_player uuid, p_name text, p_avatar text, p_car text, p_stats jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare n text := left(btrim(coalesce(p_name, '')), 16);
begin
  if char_length(n) < 2 then return; end if;
  insert into autobahn_players (player, name, avatar, car, stats, updated_at)
  values (p_player, n,
          case when char_length(p_avatar) <= 24000 then p_avatar end,
          left(p_car, 20), coalesce(p_stats, '{}'::jsonb), now())
  on conflict (player) do update set
    name = excluded.name, avatar = excluded.avatar, car = excluded.car,
    stats = excluded.stats, updated_at = now();
end $$;

-- Ergebnis einer Runde melden: Rekord aller Zeiten und Rekord dieser Woche (Woche nach deutscher Zeit)
create or replace function public.autobahn_score(p_player uuid, p_score bigint, p_km real)
returns void language plpgsql security definer set search_path = public as $$
declare w text := to_char((now() at time zone 'Europe/Berlin'), 'IYYY-"W"IW');
begin
  if p_score is null or p_score < 0 or p_score > 100000000 then return; end if;
  update autobahn_players set
    best_km    = case when p_score > best then p_km else best_km end,
    best       = greatest(best, p_score),
    week_km    = case when week is distinct from w or p_score > week_best then p_km else week_km end,
    week_best  = case when week is distinct from w then p_score else greatest(week_best, p_score) end,
    week       = w,
    updated_at = now()
  where player = p_player;
end $$;

-- Kennzeichen sichern: false, wenn es schon jemand anderes hat
create or replace function public.autobahn_plate(p_player uuid, p_plate text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_plate is null or char_length(p_plate) > 24 then return false; end if;
  if exists (select 1 from autobahn_players where plate = p_plate and player <> p_player) then return false; end if;
  update autobahn_players set plate = p_plate, updated_at = now() where player = p_player;
  return found;
exception when unique_violation then
  return false;
end $$;

grant execute on function public.autobahn_profile(uuid, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.autobahn_score(uuid, bigint, real) to anon, authenticated;
grant execute on function public.autobahn_plate(uuid, text) to anon, authenticated;

-- =====================================================================================================
-- Fahrerprofil (16.12.2026): geheimer Gerätetoken, öffentliche Fahrer-ID, gezielte Geschenkcodes
-- Einmal im SQL Editor ausführen. Das Spiel funktioniert auch vorher (dann mit den alten Funktionen oben).
-- Der Token liegt nur auf dem Gerät; der Server speichert nur seinen SHA-256-Hash. Wer nur die Fahrer-ID
-- oder den Namen kennt, kann nichts ändern und keinen Code einlösen.
-- =====================================================================================================
create extension if not exists pgcrypto;

alter table public.autobahn_players add column if not exists driver_id   text;
alter table public.autobahn_players add column if not exists secret_hash text;
alter table public.autobahn_players add column if not exists created_at  timestamptz not null default now();
create unique index if not exists autobahn_players_driver on public.autobahn_players (driver_id) where driver_id is not null;
-- Kennzeichen-Schlüssel weltweiter Kennzeichen sind länger (z. B. CH|ZH 123456)
-- (die Funktionen unten prüfen bis 40 Zeichen)

-- öffentlich lesbar bleiben nur unkritische Spalten; die interne Spieler-ID und der Hash nicht mehr
revoke select on public.autobahn_players from anon, authenticated;
grant select (name, avatar, plate, car, best, best_km, week, week_best, week_km, stats, updated_at, driver_id) on public.autobahn_players to anon, authenticated;

-- Token prüfen: beim ersten Aufruf wird der Token an das Profil gebunden, danach muss er stimmen
create or replace function public.autobahn_auth(p_player uuid, p_secret text)
returns boolean language plpgsql security definer set search_path = public as $$
declare h text := encode(digest(coalesce(p_secret, ''), 'sha256'), 'hex'); cur text;
begin
  if p_secret is null or char_length(p_secret) < 32 then return false; end if;
  select secret_hash into cur from autobahn_players where player = p_player;
  if not found then return true; end if;                 -- neues Profil
  if cur is null then update autobahn_players set secret_hash = h where player = p_player; return true; end if;
  return cur = h;
end $$;

create or replace function public.autobahn_profile2(p_player uuid, p_secret text, p_driver text, p_name text, p_avatar text, p_car text, p_stats jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare n text := left(btrim(coalesce(p_name, '')), 16);
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  if char_length(n) < 2 or p_driver !~ '^[1-9][0-9]{7}$' then return; end if;
  insert into autobahn_players (player, name, avatar, car, stats, driver_id, secret_hash, updated_at)
  values (p_player, n, case when p_avatar like 'av:%' and char_length(p_avatar) <= 40 then p_avatar end,
          left(p_car, 20), coalesce(p_stats, '{}'::jsonb), p_driver, encode(digest(p_secret, 'sha256'), 'hex'), now())
  on conflict (player) do update set
    name = excluded.name, avatar = excluded.avatar, car = excluded.car, stats = excluded.stats,
    driver_id = coalesce(autobahn_players.driver_id, excluded.driver_id), updated_at = now();
end $$;

create or replace function public.autobahn_plate2(p_player uuid, p_secret text, p_plate text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then return false; end if;
  if p_plate is null or char_length(p_plate) > 40 then return false; end if;
  if exists (select 1 from autobahn_players where plate = p_plate and player <> p_player) then return false; end if;
  update autobahn_players set plate = p_plate, updated_at = now() where player = p_player;
  return found;
exception when unique_violation then return false;
end $$;

-- Geschenkcodes: nur für eine Fahrer-ID, einmal einlösbar; gespeichert wird nur der Hash des Codes
create table if not exists public.autobahn_gifts (
  code_hash   text primary key,
  driver_id   text not null,
  coins       integer not null default 0 check (coins between 0 and 10000000),
  cars        text[]  not null default '{}',
  note        text,
  created_at  timestamptz not null default now(),
  redeemed_at timestamptz,
  redeemed_by uuid
);
alter table public.autobahn_gifts enable row level security;     -- keine Policy: von außen weder lesbar noch schreibbar
revoke all on public.autobahn_gifts from anon, authenticated;

create or replace function public.autobahn_redeem(p_player uuid, p_secret text, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g autobahn_gifts; d text;
begin
  if not autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  select driver_id into d from autobahn_players where player = p_player;
  select * into g from autobahn_gifts where code_hash = encode(digest(upper(p_code), 'sha256'), 'hex') for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'unknown'); end if;
  if g.redeemed_at is not null then return jsonb_build_object('ok', false, 'reason', 'used'); end if;
  if d is null or g.driver_id <> d then return jsonb_build_object('ok', false, 'reason', 'other'); end if;
  update autobahn_gifts set redeemed_at = now(), redeemed_by = p_player where code_hash = g.code_hash;
  return jsonb_build_object('ok', true, 'coins', g.coins, 'cars', to_jsonb(g.cars));
end $$;

-- Code anlegen (nur im SQL Editor, nicht aus dem Spiel aufrufbar). Beispiel:
--   select autobahn_make_gift('84729163', 100000, array['aventador'], 'Geschenk für Mert');
-- Gibt den Klartext-Code zurück; gespeichert wird nur sein Hash.
create or replace function public.autobahn_make_gift(p_driver text, p_coins integer, p_cars text[], p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare c text := upper(encode(gen_random_bytes(6), 'hex'));
begin
  c := substr(c, 1, 4) || '-' || substr(c, 5, 4) || '-' || substr(c, 9, 4);
  insert into autobahn_gifts (code_hash, driver_id, coins, cars, note) values (encode(digest(c, 'sha256'), 'hex'), p_driver, coalesce(p_coins, 0), coalesce(p_cars, '{}'), p_note);
  return c;
end $$;
revoke all on function public.autobahn_make_gift(text, integer, text[], text) from public, anon, authenticated;

grant execute on function public.autobahn_profile2(uuid, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.autobahn_plate2(uuid, text, text) to anon, authenticated;
grant execute on function public.autobahn_redeem(uuid, text, text) to anon, authenticated;
revoke all on function public.autobahn_auth(uuid, text) from public, anon, authenticated;
-- Die alten Funktionen (autobahn_profile, autobahn_plate, autobahn_score) prüfen keinen Token.
-- Sobald alle Spieler die neue Version haben, sollten sie entfernt bzw. auf Token-Prüfung umgestellt werden.
