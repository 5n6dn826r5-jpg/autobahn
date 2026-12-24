-- HIGHWAY OVERDOSE – Schutz der Profile: alte Funktionen ohne Token, geprüfte Profilangaben, private Statistik.
-- NOCH NICHT AUSGEFÜHRT. Zuerst in einer Testumgebung prüfen (tests/sicherheit.test.mjs führt genau diese Datei aus).
-- Voraussetzung: supabase.sql, supabase-showroom.sql, supabase-1v1.sql, 20261221_zeitrennen_freunde_geist.sql. Als letzte Datei ausführen und
-- wiederholen, wenn eine der genannten später noch einmal läuft. Mehrfach ausführbar.
-- Vorhandene Zeilen: Rekorde, Namen und Kennzeichen bleiben. Bereinigt werden nur Angaben, die keine Zahl bzw. Kennung sind, und alte
-- hochgeladene Fotos als Avatar (das Spiel zeigt seit dem 16.12. nur noch vorgefertigte Avatare).
-- Alte Spielversionen laufen weiter. Zurück: supabase-sicherheit-rueckweg.sql

begin;

alter table public.autobahn_players add column if not exists stats_priv jsonb;      -- vollständige Statistik, wenn sie nicht öffentlich ist (nicht lesbar)

-- Kennungen wie asphalt, m3e46csl, av:driver, titel_1
create or replace function public.autobahn_is_id(p text, p_max int default 40)
returns boolean language sql immutable set search_path = public as $$ select p is not null and char_length(p) <= p_max and p ~ '^[A-Za-z0-9_:.\-]+$' $$;

-- Statistik fürs Profil: nur bekannte Felder, Zahlen als Zahlen, Kennungen als Kennungen
create or replace function public.autobahn_clean_stats(p jsonb)
returns jsonb language plpgsql immutable set search_path = public as $$
declare r jsonb := '{}'::jsonb; k text; v jsonb; c jsonb := '{}'::jsonb; bd jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return r; end if;
  foreach k in array array['runs','km','bestKm','escapes','haarscharf','topSpeed','cars','streak','missions','gbest','w1v1'] loop
    v := p -> k;
    if jsonb_typeof(v) = 'number' then
      r := r || jsonb_build_object(k, case when k in ('km', 'bestKm', 'topSpeed') then round(least(greatest(v::text::numeric, 0), 1000000000), 1) else floor(least(greatest(v::text::numeric, 0), 1000000000)) end);
    end if;
  end loop;
  if jsonb_typeof(p -> 'fav') = 'string' and autobahn_is_id(p ->> 'fav', 20) then r := r || jsonb_build_object('fav', p ->> 'fav'); end if;
  if jsonb_typeof(p -> 'cos') = 'object' then
    foreach k in array array['b','f','t'] loop
      if jsonb_typeof(p -> 'cos' -> k) = 'string' and autobahn_is_id(p -> 'cos' ->> k) then c := c || jsonb_build_object(k, p -> 'cos' ->> k);
      elsif jsonb_typeof(p -> 'cos' -> k) = 'null' then c := c || jsonb_build_object(k, null); end if;
    end loop;
    if jsonb_typeof(p -> 'cos' -> 'bd') = 'array' then
      select coalesce(jsonb_agg(x.e order by x.n), '[]'::jsonb) into bd from jsonb_array_elements(p -> 'cos' -> 'bd') with ordinality x(e, n)
        where x.n <= 3 and jsonb_typeof(x.e) = 'string' and autobahn_is_id(x.e #>> '{}');
      c := c || jsonb_build_object('bd', bd);
    end if;
    r := r || jsonb_build_object('cos', c);
  end if;
  return r;
end $$;

-- Ausstellungsfahrzeug: Texte mit spitzen Klammern entfallen, Kilometer nur als Zahl
create or replace function public.autobahn_clean_json(p jsonb, p_depth int default 0)
returns jsonb language plpgsql immutable set search_path = public as $$
declare r jsonb; k text; v jsonb;
begin
  if p is null or p_depth > 6 then return 'null'::jsonb; end if;
  case jsonb_typeof(p)
    when 'object' then
      r := '{}'::jsonb;
      for k, v in select * from jsonb_each(p) loop
        if k !~ '[<>]' and not (p_depth = 0 and k = 'km' and jsonb_typeof(v) <> 'number') then r := r || jsonb_build_object(k, autobahn_clean_json(v, p_depth + 1)); end if;
      end loop;
      return r;
    when 'array' then
      select coalesce(jsonb_agg(autobahn_clean_json(x.e, p_depth + 1) order by x.n), '[]'::jsonb) into r from jsonb_array_elements(p) with ordinality x(e, n);
      return r;
    when 'string' then return case when (p #>> '{}') ~ '[<>]' then 'null'::jsonb else p end;
    else return p;
  end case;
end $$;

-- gilt für jeden Schreibweg, auch für die alten Funktionen
create or replace function public.autobahn_players_check()
returns trigger language plpgsql security definer set search_path = public as $$
declare s jsonb;
begin
  if new.avatar is not null and not (new.avatar like 'av:%' and autobahn_is_id(new.avatar)) then new.avatar := null; end if;
  if new.car is not null and not autobahn_is_id(new.car, 20) then new.car := null; end if;
  -- neue Angaben übernehmen; sonst (z. B. nur Privatsphäre geändert) mit der vollständigen Statistik weiterrechnen
  if tg_op = 'INSERT' or new.stats is distinct from old.stats then s := autobahn_clean_stats(new.stats);
  else s := autobahn_clean_stats(coalesce(new.stats_priv, new.stats)); end if;
  if coalesce((new.priv ->> 'stats')::boolean, true) and coalesce((new.priv ->> 'profile')::boolean, true) then
    new.stats := s; new.stats_priv := null;
  else
    new.stats := case when s ? 'cos' then jsonb_build_object('cos', s -> 'cos') else '{}'::jsonb end; new.stats_priv := s;
  end if;
  return new;
end $$;
drop trigger if exists autobahn_players_check on public.autobahn_players;
create trigger autobahn_players_check before insert or update of stats, avatar, car, priv on public.autobahn_players for each row execute function public.autobahn_players_check();

create or replace function public.autobahn_showroom_check()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.config := autobahn_clean_json(new.config); if new.plate is not null then new.plate := autobahn_clean_json(new.plate); end if;
  return new;
end $$;
drop trigger if exists autobahn_showroom_check on public.autobahn_showroom;
create trigger autobahn_showroom_check before insert or update of config, plate on public.autobahn_showroom for each row execute function public.autobahn_showroom_check();

-- vorhandene Zeilen einmal durch dieselbe Prüfung schicken
update public.autobahn_players set stats = stats;
update public.autobahn_showroom set config = config;

-- ---------------------------------------------------------------- alte Funktionen: geschützte Profile nur noch mit Token (autobahn_profile2, autobahn_plate2)
create or replace function public.autobahn_profile(p_player uuid, p_name text, p_avatar text, p_car text, p_stats jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare n text := left(btrim(coalesce(p_name, '')), 16);
begin
  if char_length(n) < 2 then return; end if;
  insert into autobahn_players as t (player, name, avatar, car, stats, updated_at)
  values (p_player, n, case when char_length(p_avatar) <= 40 then p_avatar end, left(p_car, 20), coalesce(p_stats, '{}'::jsonb), now())
  on conflict (player) do update set name = excluded.name, avatar = excluded.avatar, car = excluded.car, stats = excluded.stats, updated_at = now()
    where t.secret_hash is null;
end $$;

create or replace function public.autobahn_plate(p_player uuid, p_plate text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if p_plate is null or char_length(p_plate) > 24 then return false; end if;
  if exists (select 1 from autobahn_players where plate = p_plate and player <> p_player) then return false; end if;
  update autobahn_players set plate = p_plate, updated_at = now() where player = p_player and secret_hash is null;
  return found;
exception when unique_violation then return false;
end $$;

-- Punkte alter Versionen kommen weiter ohne Token an (sonst verlören sie ihre Rekorde); unmögliche Angaben werden abgewiesen
create or replace function public.autobahn_score(p_player uuid, p_score bigint, p_km real)
returns void language plpgsql security definer set search_path = public as $$
declare w text := to_char((now() at time zone 'Europe/Berlin'), 'IYYY-"W"IW');
begin
  if p_score is null or p_score < 0 or p_score > 100000000 or p_km is null or p_km < 0 or p_km > 100000 then return; end if;
  update autobahn_players set
    best_km    = case when p_score > best then p_km else best_km end,
    best       = greatest(best, p_score),
    week_km    = case when week is distinct from w or p_score > week_best then p_km else week_km end,
    week_best  = case when week is distinct from w then p_score else greatest(week_best, p_score) end,
    week       = w,
    updated_at = now()
  where player = p_player;
end $$;

-- ---------------------------------------------------------------- Lesen: der Besitzer und seine Freunde sehen die vollständige Statistik
create or replace function public.autobahn_stat(p uuid, p_key text)
returns bigint language sql stable security definer set search_path = public as $$
  select coalesce((select case when jsonb_typeof(s -> p_key) = 'number' then floor(least((s ->> p_key)::numeric, 1000000000))::bigint end
    from (select coalesce(stats_priv, stats) s from autobahn_players where player = p) x), 0)
$$;

-- fav: Lieblingsauto, nur wenn Profil und Statistik öffentlich sind (sonst null)
create or replace function public.autobahn_pub(p uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', driver_id, 'name', name, 'avatar', avatar, 'car', car, 'best', best,
    'cos', stats -> 'cos', 'w1v1', autobahn_stat(p, 'w1v1'), 'seen', updated_at,
    'fav', case when coalesce((priv ->> 'stats')::boolean, true) and coalesce((priv ->> 'profile')::boolean, true) then stats ->> 'fav' end)
  from autobahn_players where player = p
$$;

-- Freundesliste wie in supabase-1v1.sql, zusätzlich at: Tag der Anfrage
create or replace function public.autobahn_friends_list(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  return coalesce((
    select jsonb_agg(autobahn_pub(case when f.a = p_player then f.b else f.a end)
      || jsonb_build_object('status', f.status, 'dir', case when f.a = p_player then 'out' else 'in' end, 'at', f.created_at) order by f.created_at desc)
    from autobahn_friends f where f.a = p_player or f.b = p_player), '[]'::jsonb);
end $$;

do $$
declare d text;
begin
  -- dieselben Funktionen wie bisher, nur mit geprüftem Lesen der Zahl
  for d in select pg_get_functiondef(p.oid) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('autobahn_friend_compare', 'autobahn_friends_board') loop
    d := replace(d, '(select coalesce((stats ->> ''gbest'')::bigint, 0) from autobahn_players where player = p_player)', 'autobahn_stat(p_player, ''gbest'')');
    d := replace(d, '(select coalesce((stats ->> ''gbest'')::bigint, 0) from autobahn_players where player = o)', 'autobahn_stat(o, ''gbest'')');
    d := replace(d, 'coalesce((p.stats ->> ''gbest'')::bigint, 0)', 'autobahn_stat(p.player, ''gbest'')');
    execute d;
  end loop;
  for d in select pg_get_functiondef(p.oid) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'autobahn_public_profile' loop
    d := replace(d, 'or me then p.stats else', 'or me then coalesce(p.stats_priv, p.stats) else');
    execute d;
  end loop;
end $$;

-- Die Tabelle selbst zeigt Spalten wie bisher, die private Statistik gehört nicht dazu
revoke all on public.autobahn_players from anon, authenticated;
grant select (name, avatar, car, best, best_km, week, week_best, week_km, stats, updated_at, driver_id) on public.autobahn_players to anon, authenticated;
revoke all on function public.autobahn_is_id(text, int), public.autobahn_clean_stats(jsonb), public.autobahn_clean_json(jsonb, int), public.autobahn_players_check(),
  public.autobahn_showroom_check(), public.autobahn_stat(uuid, text), public.autobahn_pub(uuid) from public, anon, authenticated;
grant execute on function public.autobahn_profile(uuid, text, text, text, jsonb), public.autobahn_plate(uuid, text), public.autobahn_score(uuid, bigint, real),
  public.autobahn_friends_list(uuid, text) to anon, authenticated;

commit;
