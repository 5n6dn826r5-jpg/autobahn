-- HIGHWAY OVERDOSE: Freunde und 1v1-Einladungen
-- Einmal im Supabase SQL-Editor ausführen (Inhalt einfügen, „Run“). Kann gefahrlos erneut ausgeführt werden.
-- Schreiben und Lesen nur über die Funktionen unten (geprüft mit dem geheimen Gerätetoken wie beim Profil).
-- Das Match selbst läuft über Supabase Realtime (Broadcast-Kanal je Match), dafür ist keine Tabelle nötig.

create table if not exists public.autobahn_friends (
  a          uuid not null references public.autobahn_players(player) on delete cascade,   -- hat angefragt
  b          uuid not null references public.autobahn_players(player) on delete cascade,   -- wurde angefragt
  status     text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a <> b)
);
create index if not exists autobahn_friends_b on public.autobahn_friends (b);

create table if not exists public.autobahn_invites (
  id         uuid primary key default gen_random_uuid(),
  from_p     uuid not null references public.autobahn_players(player) on delete cascade,
  to_p       uuid not null references public.autobahn_players(player) on delete cascade,
  seed       integer not null,
  status     text not null default 'open' check (status in ('open', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '2 minutes'
);
create index if not exists autobahn_invites_to on public.autobahn_invites (to_p, status);

alter table public.autobahn_friends enable row level security;
alter table public.autobahn_invites enable row level security;
revoke all on public.autobahn_friends from anon, authenticated;
revoke all on public.autobahn_invites from anon, authenticated;

-- Hilfsfunktion: öffentliche Angaben eines Spielers
create or replace function public.autobahn_pub(p uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', driver_id, 'name', name, 'avatar', avatar, 'car', car, 'best', best,
    'cos', stats -> 'cos', 'w1v1', coalesce((stats ->> 'w1v1')::int, 0), 'seen', updated_at)
  from autobahn_players where player = p
$$;

-- Freund anfragen: über Freundescode (Fahrer-ID, 8 Ziffern) oder genauen Spielernamen
create or replace function public.autobahn_friend_add(p_player uuid, p_secret text, p_query text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q text := btrim(coalesce(p_query, '')); target uuid; n int;
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  if not exists (select 1 from autobahn_players where player = p_player) then return jsonb_build_object('ok', false, 'err', 'profil'); end if;
  if q ~ '^#?[1-9][0-9]{7}$' then
    select player into target from autobahn_players where driver_id = ltrim(q, '#');
  else
    select count(*) into n from autobahn_players where lower(name) = lower(q);
    if n > 1 then return jsonb_build_object('ok', false, 'err', 'mehrdeutig'); end if;
    select player into target from autobahn_players where lower(name) = lower(q);
  end if;
  if target is null then return jsonb_build_object('ok', false, 'err', 'unbekannt'); end if;
  if target = p_player then return jsonb_build_object('ok', false, 'err', 'selbst'); end if;
  -- beide fragen im selben Moment an: nacheinander abarbeiten, sonst entstehen zwei offene Anfragen
  perform pg_advisory_xact_lock(hashtext(least(p_player::text, target::text) || greatest(p_player::text, target::text)));
  if exists (select 1 from autobahn_friends where (a = p_player and b = target) or (a = target and b = p_player and status = 'accepted')) then
    return jsonb_build_object('ok', false, 'err', 'schon');
  end if;
  -- hat der andere mich schon angefragt? Dann direkt Freunde
  if exists (select 1 from autobahn_friends where a = target and b = p_player) then
    update autobahn_friends set status = 'accepted' where a = target and b = p_player;
    return jsonb_build_object('ok', true, 'accepted', true);
  end if;
  if (select count(*) from autobahn_friends where a = p_player and status = 'pending') >= 30 then return jsonb_build_object('ok', false, 'err', 'zuviele'); end if;
  insert into autobahn_friends (a, b) values (p_player, target);
  return jsonb_build_object('ok', true, 'accepted', false);
end $$;

-- Anfrage annehmen/ablehnen bzw. Freund entfernen (p_other = Fahrer-ID)
create or replace function public.autobahn_friend_set(p_player uuid, p_secret text, p_other text, p_action text)
returns boolean language plpgsql security definer set search_path = public as $$
declare o uuid;
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  select player into o from autobahn_players where driver_id = p_other;
  if o is null then return false; end if;
  if p_action = 'accept' then
    update autobahn_friends set status = 'accepted' where a = o and b = p_player and status = 'pending';
    if not found then return false; end if;
    delete from autobahn_friends where a = p_player and b = o;      -- eigene Anfrage an denselben Spieler ist damit erledigt
    return true;
  elsif p_action in ('decline', 'remove') then
    delete from autobahn_friends where (a = o and b = p_player) or (a = p_player and b = o);
  else return false; end if;
  return found;
end $$;

-- Freundesliste mit offenen Anfragen (in = an mich, out = von mir)
create or replace function public.autobahn_friends_list(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  return coalesce((
    select jsonb_agg(autobahn_pub(case when f.a = p_player then f.b else f.a end)
      || jsonb_build_object('status', f.status, 'dir', case when f.a = p_player then 'out' else 'in' end) order by f.created_at desc)
    from autobahn_friends f where f.a = p_player or f.b = p_player), '[]'::jsonb);
end $$;

-- Freund einladen (nur angenommene Freunde); gibt Einladungs-ID und Seed zurück
create or replace function public.autobahn_invite(p_player uuid, p_secret text, p_friend text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare o uuid; i record;
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  select player into o from autobahn_players where driver_id = p_friend;
  if o is null or not exists (select 1 from autobahn_friends where status = 'accepted' and ((a = p_player and b = o) or (a = o and b = p_player))) then
    return jsonb_build_object('ok', false, 'err', 'keinfreund');
  end if;
  update autobahn_invites set status = 'cancelled' where from_p = p_player and status = 'open';
  insert into autobahn_invites (from_p, to_p, seed) values (p_player, o, floor(random() * 2000000000)::int) returning id, seed into i;
  return jsonb_build_object('ok', true, 'id', i.id, 'seed', i.seed);
end $$;

-- offene Einladungen an mich und Stand meiner eigenen
create or replace function public.autobahn_invites_poll(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  return jsonb_build_object(
    'in', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'from', autobahn_pub(v.from_p))) from autobahn_invites v
      where v.to_p = p_player and v.status = 'open' and v.expires_at > now()), '[]'::jsonb),
    'out', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'status', v.status, 'seed', v.seed, 'to', autobahn_pub(v.to_p))) from autobahn_invites v
      where v.from_p = p_player and v.created_at > now() - interval '3 minutes'), '[]'::jsonb));
end $$;

-- Einladung annehmen/ablehnen (Empfänger) oder zurückziehen (Absender)
create or replace function public.autobahn_invite_set(p_player uuid, p_secret text, p_invite uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v record;
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  select * into v from autobahn_invites where id = p_invite;
  if not found then return jsonb_build_object('ok', false); end if;
  if p_action = 'cancel' and v.from_p = p_player then
    update autobahn_invites set status = 'cancelled' where id = p_invite and status = 'open';
    return jsonb_build_object('ok', true);
  end if;
  if v.to_p <> p_player or v.status <> 'open' or v.expires_at < now() then return jsonb_build_object('ok', false, 'err', 'abgelaufen'); end if;
  update autobahn_invites set status = case when p_action = 'accept' then 'accepted' else 'declined' end where id = p_invite;
  return jsonb_build_object('ok', true, 'seed', v.seed, 'from', autobahn_pub(v.from_p));
end $$;

-- alte Einladungen aufräumen (läuft bei jeder neuen Einladung mit)
create or replace function public.autobahn_invites_cleanup() returns trigger language plpgsql security definer set search_path = public as $$
begin delete from autobahn_invites where created_at < now() - interval '1 day'; return new; end $$;
drop trigger if exists autobahn_invites_cleanup on public.autobahn_invites;
create trigger autobahn_invites_cleanup after insert on public.autobahn_invites for each statement execute function public.autobahn_invites_cleanup();

revoke execute on function public.autobahn_pub(uuid) from public, anon, authenticated;
grant execute on function public.autobahn_friend_add(uuid, text, text) to anon, authenticated;
grant execute on function public.autobahn_friend_set(uuid, text, text, text) to anon, authenticated;
grant execute on function public.autobahn_friends_list(uuid, text) to anon, authenticated;
grant execute on function public.autobahn_invite(uuid, text, text) to anon, authenticated;
grant execute on function public.autobahn_invites_poll(uuid, text) to anon, authenticated;
grant execute on function public.autobahn_invite_set(uuid, text, uuid, text) to anon, authenticated;
