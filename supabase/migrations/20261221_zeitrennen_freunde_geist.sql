-- HIGHWAY OVERDOSE · Overhaul V2 · Migration für eine TESTUMGEBUNG (nicht ungeprüft in Produktion ausführen)
-- Punkt 2/32/33: Bestzeiten im Zeitrennen (serverseitig geprüft), Vergleich unter Freunden, freigegebene Geisterfahrten.
-- Voraussetzung: supabase.sql (autobahn_players, autobahn_auth) und supabase-1v1.sql (autobahn_friends, autobahn_pub).
-- Rückweg: 20261221_zeitrennen_freunde_geist_rueckweg.sql · Tests: supabase/tests/freunde_geist_test.sql
-- Alle Schreib- und Lesepfade nur über Funktionen mit Gerätetoken (autobahn_auth) und Freundschaftsprüfung.
-- Keine persönlichen Kontodaten in Aufzeichnungen; keine privilegierten Schlüssel im Client nötig.

-- Bestzeit je Spieler und Konfiguration (Strecke|Streckenversion|Fahrzeug|Verkehrsversion|Regelversion)
create table if not exists public.autobahn_tt_best (
  player     uuid not null references public.autobahn_players(player) on delete cascade,
  track_key  text not null check (track_key ~ '^[a-z_]{3,20}\|t[0-9]{1,3}\|[a-z0-9-]{2,30}\|v[0-9]{1,3}\|r[0-9]{1,3}$'),
  time_ms    integer not null check (time_ms between 20000 and 88000),
  splits     integer[] not null,
  updated_at timestamptz not null default now(),
  primary key (player, track_key)
);

-- Geisterfahrt: eine je Spieler und Konfiguration (die zur Bestzeit passende), Freigabe einzeln je Freund
create table if not exists public.autobahn_ghosts (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null references public.autobahn_players(player) on delete cascade,
  track_key  text not null,
  time_ms    integer not null,
  data       text not null check (char_length(data) between 16 and 60000),
  created_at timestamptz not null default now(),
  unique (owner, track_key)
);
create table if not exists public.autobahn_ghost_share (
  ghost  uuid not null references public.autobahn_ghosts(id) on delete cascade,
  viewer uuid not null references public.autobahn_players(player) on delete cascade,
  primary key (ghost, viewer)
);
create index if not exists autobahn_ghost_share_viewer on public.autobahn_ghost_share (viewer);

alter table public.autobahn_tt_best enable row level security;
alter table public.autobahn_ghosts enable row level security;
alter table public.autobahn_ghost_share enable row level security;
revoke all on public.autobahn_tt_best from anon, authenticated;
revoke all on public.autobahn_ghosts from anon, authenticated;
revoke all on public.autobahn_ghost_share from anon, authenticated;

-- angemeldeter, vorhandener Spieler (autobahn_auth allein lässt neue Profile zu)
create or replace function public.autobahn_me(p_player uuid, p_secret text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  return autobahn_auth(p_player, p_secret) and exists (select 1 from autobahn_players where player = p_player);
end $$;

create or replace function public.autobahn_is_friend(p uuid, o uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from autobahn_friends where status = 'accepted' and ((a = p and b = o) or (a = o and b = p)))
$$;

-- Freundschaft beendet: gegenseitige Freigaben löschen (sonst leben sie bei einer neuen Freundschaft ungefragt wieder auf)
create or replace function public.autobahn_share_weg()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_is_friend(old.a, old.b) then
    delete from autobahn_ghost_share s using autobahn_ghosts g
      where g.id = s.ghost and ((g.owner = old.a and s.viewer = old.b) or (g.owner = old.b and s.viewer = old.a));
  end if;
  return null;
end $$;
revoke all on function public.autobahn_share_weg() from public, anon, authenticated;
drop trigger if exists autobahn_share_weg on public.autobahn_friends;
create trigger autobahn_share_weg after delete on public.autobahn_friends for each row execute function public.autobahn_share_weg();

-- Bestzeit melden: plausible Zeit, fünf streng steigende Zwischenzeiten, jedes Tor vor Ablauf der Uhr (32 s + 14 s je Tor, Regelversion 1: 40 s + 12 s; wie TT in src/timetrial.js)
create or replace function public.autobahn_tt_submit(p_player uuid, p_secret text, p_key text, p_time_ms integer, p_splits integer[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare i int; prev int := 0; cur int;
begin
  if not autobahn_me(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if p_key is null or p_key !~ '^[a-z_]{3,20}\|t[0-9]{1,3}\|[a-z0-9-]{2,30}\|v[0-9]{1,3}\|r[0-9]{1,3}$' then return jsonb_build_object('ok', false, 'err', 'key'); end if;
  if p_time_ms is null or p_time_ms < 20000 or p_time_ms > 88000 then return jsonb_build_object('ok', false, 'err', 'zeit'); end if;
  if p_splits is null or array_length(p_splits, 1) <> 5 then return jsonb_build_object('ok', false, 'err', 'splits'); end if;
  for i in 1..5 loop
    if p_splits[i] is null or p_splits[i] <= prev or p_splits[i] > (case when p_key like '%|r1' then 40000 + 12000 * (i - 1) else 32000 + 14000 * (i - 1) end) then return jsonb_build_object('ok', false, 'err', 'splits'); end if;
    prev := p_splits[i];
  end loop;
  if abs(p_splits[5] - p_time_ms) > 5 then return jsonb_build_object('ok', false, 'err', 'splits'); end if;
  select time_ms into cur from autobahn_tt_best where player = p_player and track_key = p_key;
  if cur is not null and cur <= p_time_ms then return jsonb_build_object('ok', true, 'improved', false, 'best', cur); end if;
  insert into autobahn_tt_best (player, track_key, time_ms, splits) values (p_player, p_key, p_time_ms, p_splits)
    on conflict (player, track_key) do update set time_ms = excluded.time_ms, splits = excluded.splits, updated_at = now();
  return jsonb_build_object('ok', true, 'improved', true, 'best', p_time_ms);
end $$;

-- Vergleich mit einem Freund: Rekorde je Modus und Bestzeiten je kompatibler Konfiguration (nur angenommene Freunde)
create or replace function public.autobahn_friend_compare(p_player uuid, p_secret text, p_other text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if not autobahn_me(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  select player into o from autobahn_players where driver_id = ltrim(coalesce(p_other, ''), '#');
  if o is null then return jsonb_build_object('ok', false, 'err', 'unbekannt'); end if;
  if o = p_player then return jsonb_build_object('ok', false, 'err', 'selbst'); end if;
  if not autobahn_is_friend(p_player, o) then return jsonb_build_object('ok', false, 'err', 'keinfreund'); end if;
  return jsonb_build_object('ok', true,
    'me', jsonb_build_object('best', (select best from autobahn_players where player = p_player), 'gbest', (select coalesce((stats ->> 'gbest')::bigint, 0) from autobahn_players where player = p_player),
      'tt', coalesce((select jsonb_object_agg(track_key, time_ms) from autobahn_tt_best where player = p_player), '{}'::jsonb)),
    'friend', autobahn_pub(o) || jsonb_build_object('gbest', (select coalesce((stats ->> 'gbest')::bigint, 0) from autobahn_players where player = o),
      'tt', coalesce((select jsonb_object_agg(track_key, time_ms) from autobahn_tt_best where player = o), '{}'::jsonb)));
end $$;

-- Geisterfahrt freigeben: nur zur eigenen, serverseitig gespeicherten Bestzeit; Empfänger nur angenommene Freunde
create or replace function public.autobahn_ghost_publish(p_player uuid, p_secret text, p_key text, p_time_ms integer, p_data text, p_to text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare best int; gid uuid; n int := 0; did text; v uuid;
begin
  if not autobahn_me(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  select time_ms into best from autobahn_tt_best where player = p_player and track_key = p_key;
  if best is null or abs(best - p_time_ms) > 5 then return jsonb_build_object('ok', false, 'err', 'keinebestzeit'); end if;
  if p_data is null or char_length(p_data) < 16 or char_length(p_data) > 60000 then return jsonb_build_object('ok', false, 'err', 'daten'); end if;
  insert into autobahn_ghosts (owner, track_key, time_ms, data) values (p_player, p_key, p_time_ms, p_data)
    on conflict (owner, track_key) do update set time_ms = excluded.time_ms, data = excluded.data, created_at = now()
    returning id into gid;
  delete from autobahn_ghost_share where ghost = gid;
  foreach did in array coalesce(p_to, '{}'::text[]) loop
    select player into v from autobahn_players where driver_id = ltrim(did, '#');
    if v is not null and v <> p_player and autobahn_is_friend(p_player, v) then
      insert into autobahn_ghost_share (ghost, viewer) values (gid, v) on conflict do nothing; n := n + 1;
    end if;
  end loop;
  return jsonb_build_object('ok', true, 'id', gid, 'shared', n);
end $$;

-- Für mich freigegebene Geister einer Konfiguration (Freundschaft wird beim Abruf erneut geprüft)
create or replace function public.autobahn_ghost_list(p_player uuid, p_secret text, p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_me(p_player, p_secret) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'time', g.time_ms, 'key', g.track_key, 'at', g.created_at, 'by', autobahn_pub(g.owner)) order by g.time_ms)
    from autobahn_ghosts g join autobahn_ghost_share s on s.ghost = g.id
    where s.viewer = p_player and g.track_key = p_key and autobahn_is_friend(p_player, g.owner)), '[]'::jsonb);
end $$;

create or replace function public.autobahn_ghost_get(p_player uuid, p_secret text, p_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare g record;
begin
  if not autobahn_me(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  select * into g from autobahn_ghosts where id = p_id;
  if g.id is null then return jsonb_build_object('ok', false, 'err', 'weg'); end if;
  if g.owner <> p_player and not (exists (select 1 from autobahn_ghost_share where ghost = g.id and viewer = p_player) and autobahn_is_friend(p_player, g.owner)) then
    return jsonb_build_object('ok', false, 'err', 'keinzugriff');
  end if;
  return jsonb_build_object('ok', true, 'id', g.id, 'key', g.track_key, 'time', g.time_ms, 'data', g.data, 'by', autobahn_pub(g.owner));
end $$;

-- Postfach: alle für mich freigegebenen Fahrten (über alle Strecken), nur von aktuellen Freunden
create or replace function public.autobahn_ghost_inbox(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_me(p_player, p_secret) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'key', g.track_key, 'time', g.time_ms, 'at', g.created_at, 'by', autobahn_pub(g.owner)) order by g.created_at desc)
    from autobahn_ghosts g join autobahn_ghost_share s on s.ghost = g.id
    where s.viewer = p_player and autobahn_is_friend(p_player, g.owner)), '[]'::jsonb);
end $$;

-- Bestenliste Zeitrennen je Strecke: öffentlich (nur öffentliche Profilangaben), oder nur Freunde und ich
create or replace function public.autobahn_tt_board(p_key text, p_limit integer default 50)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x ->> 'time')::int), '[]'::jsonb) from (
    select autobahn_pub(b.player) || jsonb_build_object('time', b.time_ms) as x
    from autobahn_tt_best b where b.track_key = p_key order by b.time_ms limit least(greatest(coalesce(p_limit, 50), 1), 100)) t
$$;
create or replace function public.autobahn_tt_friends(p_player uuid, p_secret text, p_key text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_me(p_player, p_secret) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(autobahn_pub(b.player) || jsonb_build_object('time', b.time_ms, 'me', b.player = p_player) order by b.time_ms)
    from autobahn_tt_best b where b.track_key = p_key and (b.player = p_player or autobahn_is_friend(p_player, b.player))), '[]'::jsonb);
end $$;
-- Punkte-Bestenliste nur mit Freunden (und mir)
create or replace function public.autobahn_friends_board(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_me(p_player, p_secret) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(autobahn_pub(p.player) || jsonb_build_object('me', p.player = p_player, 'gbest', coalesce((p.stats ->> 'gbest')::bigint, 0)) order by p.best desc)
    from autobahn_players p where p.player = p_player or autobahn_is_friend(p_player, p.player)), '[]'::jsonb);
end $$;

-- eigene Freigaben ansehen, widerrufen (Freigabe entziehen) oder ganz löschen
create or replace function public.autobahn_ghost_mine(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_me(p_player, p_secret) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'key', g.track_key, 'time', g.time_ms,
      'to', coalesce((select jsonb_agg(p.driver_id) from autobahn_ghost_share s join autobahn_players p on p.player = s.viewer where s.ghost = g.id), '[]'::jsonb)))
    from autobahn_ghosts g where g.owner = p_player), '[]'::jsonb);
end $$;

create or replace function public.autobahn_ghost_revoke(p_player uuid, p_secret text, p_key text, p_viewer text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare gid uuid; v uuid; n int;
begin
  if not autobahn_me(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  select id into gid from autobahn_ghosts where owner = p_player and track_key = p_key;
  if gid is null then return jsonb_build_object('ok', true, 'deleted', 0); end if;
  if p_viewer is null then delete from autobahn_ghosts where id = gid; return jsonb_build_object('ok', true, 'deleted', 1); end if;
  select player into v from autobahn_players where driver_id = ltrim(p_viewer, '#');
  delete from autobahn_ghost_share where ghost = gid and viewer = v;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'revoked', n);
end $$;

revoke all on function public.autobahn_me(uuid, text) from public, anon, authenticated;
revoke all on function public.autobahn_is_friend(uuid, uuid) from public, anon, authenticated;
grant execute on function public.autobahn_tt_submit(uuid, text, text, integer, integer[]) to anon, authenticated;
grant execute on function public.autobahn_friend_compare(uuid, text, text) to anon, authenticated;
grant execute on function public.autobahn_ghost_publish(uuid, text, text, integer, text, text[]) to anon, authenticated;
grant execute on function public.autobahn_ghost_list(uuid, text, text) to anon, authenticated;
grant execute on function public.autobahn_ghost_get(uuid, text, uuid) to anon, authenticated;
grant execute on function public.autobahn_ghost_mine(uuid, text) to anon, authenticated;
grant execute on function public.autobahn_ghost_revoke(uuid, text, text, text) to anon, authenticated;
grant execute on function public.autobahn_ghost_inbox(uuid, text) to anon, authenticated;
grant execute on function public.autobahn_tt_board(text, integer) to anon, authenticated;
grant execute on function public.autobahn_tt_friends(uuid, text, text) to anon, authenticated;
grant execute on function public.autobahn_friends_board(uuid, text) to anon, authenticated;
