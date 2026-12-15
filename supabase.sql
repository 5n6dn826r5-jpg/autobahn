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
