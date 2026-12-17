-- HIGHWAY OVERDOSE: Battle Pass (Saison und Premium)
-- Einmal im Supabase SQL-Editor ausführen. Kann gefahrlos erneut ausgeführt werden.
-- Saison neu starten: python3 tools/pass.py reset   ·   Premium freischalten: python3 tools/pass.py premium <Fahrer-ID>

create table if not exists public.autobahn_season (
  id         text not null,                       -- z. B. S1
  starts_at  timestamptz not null,
  ends_at    timestamptz not null,
  created_at timestamptz not null default now()
);
create table if not exists public.autobahn_pass_premium (
  player     uuid not null references public.autobahn_players(player) on delete cascade,
  season     text not null,
  via        text not null default 'admin',       -- admin, code, store
  created_at timestamptz not null default now(),
  primary key (player, season)
);
alter table public.autobahn_season enable row level security;
alter table public.autobahn_pass_premium enable row level security;
revoke all on public.autobahn_season from anon, authenticated;
revoke all on public.autobahn_pass_premium from anon, authenticated;
grant select, insert, update, delete on public.autobahn_season, public.autobahn_pass_premium to service_role;

-- Saison 1 startet jetzt (nur wenn noch keine Saison eingetragen ist)
insert into public.autobahn_season (id, starts_at, ends_at)
select 'S1', now(), now() + interval '56 days' where not exists (select 1 from public.autobahn_season);

create or replace function public.autobahn_season_get()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('id', id, 'starts_at', starts_at, 'ends_at', ends_at)
    from autobahn_season order by created_at desc limit 1), '{}'::jsonb)
$$;

create or replace function public.autobahn_pass_status(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare s jsonb := autobahn_season_get();
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  return s || jsonb_build_object('premium', exists (select 1 from autobahn_pass_premium where player = p_player and season = s ->> 'id'));
end $$;

grant execute on function public.autobahn_season_get() to anon, authenticated;
grant execute on function public.autobahn_pass_status(uuid, text) to anon, authenticated;
