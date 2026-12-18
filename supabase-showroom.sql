-- HIGHWAY OVERDOSE: öffentliche Fahrerprofile, Showroom und Fahrzeug-Likes
-- Einmal im Supabase SQL Editor ausführen (alles einfügen, "Run"). Kann gefahrlos mehrmals ausgeführt werden.
-- Setzt supabase.sql (Profile mit Fahrer-ID und Token) voraus.

-- ------------------------------------------------------------------ Privatsphäre am Profil
alter table public.autobahn_players add column if not exists priv jsonb not null
  default '{"profile": true, "showroom": true, "plate": false, "stats": true}'::jsonb;

-- ------------------------------------------------------------------ Ausstellungsfahrzeug (nur Konfigurationsdaten, kein 3D-Modell)
create table if not exists public.autobahn_showroom (
  player     uuid primary key references public.autobahn_players (player) on delete cascade,
  car        text not null,
  config     jsonb not null default '{}'::jsonb,   -- Lack, Felgen, Sticker, Unterboden, Boost-Farbe, Tieferlegung, Tuningstufen
  plate      jsonb,                                -- nur gespeichert, wenn der Besitzer das Kennzeichen freigibt
  updated_at timestamptz not null default now()
);
alter table public.autobahn_showroom enable row level security;   -- kein direkter Zugriff, nur über die Funktionen unten
revoke all on public.autobahn_showroom from anon, authenticated;

-- ------------------------------------------------------------------ Likes je Fahrzeug und Besitzer
create table if not exists public.autobahn_likes (
  owner      uuid not null references public.autobahn_players (player) on delete cascade,
  car        text not null,
  liker      uuid not null references public.autobahn_players (player) on delete cascade,
  active     boolean not null default true,
  created_at timestamptz not null default now(),   -- erster Like: zählt für die Woche, in der er vergeben wurde
  changed_at timestamptz not null default now(),
  primary key (owner, car, liker),
  check (owner <> liker)
);
create index if not exists autobahn_likes_car on public.autobahn_likes (owner, car) where active;
alter table public.autobahn_likes enable row level security;
revoke all on public.autobahn_likes from anon, authenticated;

-- ------------------------------------------------------------------ Kennzeichen nicht mehr öffentlich lesbar
-- Prüfen, ob ein Kennzeichen frei ist, geht jetzt über eine Funktion (die Kombination selbst wird nicht verraten).
create or replace function public.autobahn_plate_free(p_plate text, p_driver text default null)
returns boolean language sql security definer set search_path = public stable as $$
  select not exists (select 1 from autobahn_players where plate = p_plate and driver_id is distinct from p_driver);
$$;
revoke select on public.autobahn_players from anon, authenticated;
grant select (name, avatar, car, best, best_km, week, week_best, week_km, stats, updated_at, driver_id) on public.autobahn_players to anon, authenticated;

-- ------------------------------------------------------------------ Hilfen
-- Montag 00:00 deutscher Zeit (mit Sommer-/Winterzeit) als Zeitpunkt
create or replace function public.autobahn_week_start()
returns timestamptz language sql stable as $$
  select (date_trunc('week', now() at time zone 'Europe/Berlin')) at time zone 'Europe/Berlin';
$$;

create or replace function public.autobahn_car_likes(p_owner uuid, p_car text)
returns integer language sql security definer set search_path = public stable as $$
  select count(*)::int from autobahn_likes where owner = p_owner and car = p_car and active;
$$;

-- spielbare Fahrzeuge, die ausgestellt werden dürfen (Platzhalter ohne Modell nicht)
create or replace function public.autobahn_showroom_car_ok(p_car text)
returns boolean language sql immutable as $$
  select p_car = any (array['golf','mx5','m3','rs6','gt3rs','e60','urus','gt63','gtr','hellcat','aventador','rs3','m3e46csl','r34','cls63','m4f82','m5f90','r8','f812','multipla','m3e30','c63w204','supra','g63','panamera','c8','chiron','jesko','manta','evo2','quattro','m3gtr','carreragt','gryaris','s15','m1e26','m2g87','rsq8','slsblack','f40','mcl750','sf90','revuelto','jesko_od']);
$$;

-- ------------------------------------------------------------------ Schreiben (nur mit gültigem Token)
-- Ausstellungsfahrzeug setzen oder aktualisieren. p_car = null: nichts mehr ausstellen.
create or replace function public.autobahn_showroom_set(p_player uuid, p_secret text, p_car text, p_config jsonb, p_plate jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  if not exists (select 1 from autobahn_players where player = p_player) then raise exception 'profil'; end if;
  if p_car is null then delete from autobahn_showroom where player = p_player; return; end if;
  if not autobahn_showroom_car_ok(p_car) then raise exception 'auto'; end if;
  if octet_length(coalesce(p_config, '{}'::jsonb)::text) > 12000 or octet_length(coalesce(p_plate, 'null'::jsonb)::text) > 400 then raise exception 'gross'; end if;
  -- Kennzeichen nur speichern, wenn der Besitzer es freigegeben hat
  if not coalesce((select (priv->>'plate')::boolean from autobahn_players where player = p_player), false) then p_plate := null; end if;
  insert into autobahn_showroom (player, car, config, plate, updated_at)
  values (p_player, p_car, coalesce(p_config, '{}'::jsonb), p_plate, now())
  on conflict (player) do update set car = excluded.car, config = excluded.config, plate = excluded.plate, updated_at = now();
end $$;

-- Privatsphäre-Einstellungen
create or replace function public.autobahn_privacy(p_player uuid, p_secret text, p_priv jsonb)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  update autobahn_players set priv = jsonb_build_object(
    'profile',  coalesce((p_priv->>'profile')::boolean, true),
    'showroom', coalesce((p_priv->>'showroom')::boolean, true),
    'plate',    coalesce((p_priv->>'plate')::boolean, false),
    'stats',    coalesce((p_priv->>'stats')::boolean, true))
  where player = p_player;
  -- Kennzeichen nicht freigegeben: gespeicherte Kombination sofort entfernen
  if not coalesce((p_priv->>'plate')::boolean, false) then update autobahn_showroom set plate = null where player = p_player; end if;
end $$;

-- Like setzen (p_on = true) oder zurücknehmen. Gibt die neue Anzahl zurück.
create or replace function public.autobahn_like(p_player uuid, p_secret text, p_driver text, p_on boolean)
returns integer language plpgsql security definer set search_path = public as $$
declare o uuid; c text; pv jsonb;
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  if not exists (select 1 from autobahn_players where player = p_player) then raise exception 'profil'; end if;
  select p.player, s.car, p.priv into o, c, pv from autobahn_players p join autobahn_showroom s on s.player = p.player where p.driver_id = p_driver;
  if o is null then raise exception 'kein'; end if;
  if o = p_player then raise exception 'selbst'; end if;
  if not coalesce((pv->>'profile')::boolean, true) or not coalesce((pv->>'showroom')::boolean, true) then raise exception 'privat'; end if;
  if p_on then
    insert into autobahn_likes (owner, car, liker) values (o, c, p_player)
    on conflict (owner, car, liker) do update set active = true, changed_at = case when autobahn_likes.active then autobahn_likes.changed_at else now() end;
  else
    update autobahn_likes set active = false, changed_at = now() where owner = o and car = c and liker = p_player and active;
  end if;
  return autobahn_car_likes(o, c);
end $$;

-- ------------------------------------------------------------------ Lesen (nur freigegebene Daten)
-- Öffentliches Profil mit Showroom. p_viewer/p_secret optional: dann steht dabei, ob der Besucher schon geliked hat.
create or replace function public.autobahn_public_profile(p_driver text, p_viewer uuid default null, p_secret text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare p record; s record; pv jsonb; me boolean := false; liked boolean := false; rk int; total int;
begin
  select * into p from autobahn_players where driver_id = p_driver;
  if not found then return jsonb_build_object('error', 'missing'); end if;
  pv := coalesce(p.priv, '{}'::jsonb);
  if p_viewer is not null then me := (p_viewer = p.player) and autobahn_auth(p_viewer, p_secret); end if;
  if not me and not coalesce((pv->>'profile')::boolean, true) then return jsonb_build_object('error', 'private'); end if;
  select count(*) + 1 into rk from autobahn_players where best > p.best;
  select count(*)::int into total from autobahn_likes where owner = p.player and active;
  select * into s from autobahn_showroom where player = p.player;
  if found and p_viewer is not null and not me then
    select exists (select 1 from autobahn_likes where owner = p.player and car = s.car and liker = p_viewer and active) into liked;
  end if;
  return jsonb_build_object(
    'driver', p.driver_id, 'name', p.name, 'avatar', p.avatar, 'since', p.created_at, 'best', p.best, 'best_km', p.best_km,
    'rank', case when p.best > 0 then rk end, 'likes_total', total, 'me', me,
    'stats', case when coalesce((pv->>'stats')::boolean, true) or me then p.stats else jsonb_build_object('cos', p.stats->'cos') end,
    'stats_hidden', not coalesce((pv->>'stats')::boolean, true),
    'showroom', case
      when s.player is null then null
      when not coalesce((pv->>'showroom')::boolean, true) and not me then jsonb_build_object('hidden', true)
      else jsonb_build_object('car', s.car, 'config', s.config, 'updated', s.updated_at, 'likes', autobahn_car_likes(p.player, s.car), 'liked', liked,
        'plate', case when coalesce((pv->>'plate')::boolean, false) then s.plate end)
    end);
end $$;

-- Fahrzeug-Rangliste: p_kind 'week' (Likes, die diese Woche erstmals vergeben wurden und noch aktiv sind) oder 'all'
create or replace function public.autobahn_showroom_board(p_kind text, p_limit int default 30, p_offset int default 0)
returns table (driver text, name text, avatar text, car text, likes int, cos jsonb)
language sql security definer set search_path = public stable as $$
  select p.driver_id, p.name, p.avatar, s.car,
         (select count(*)::int from autobahn_likes l where l.owner = s.player and l.car = s.car and l.active
            and (p_kind <> 'week' or l.created_at >= autobahn_week_start())) as likes,
         p.stats->'cos'
  from autobahn_showroom s join autobahn_players p on p.player = s.player
  where p.driver_id is not null and coalesce((p.priv->>'profile')::boolean, true) and coalesce((p.priv->>'showroom')::boolean, true)
  order by likes desc, s.updated_at asc
  limit least(greatest(p_limit, 1), 50) offset greatest(p_offset, 0);
$$;

-- Suche nach Fahrer-ID (#12345678) oder Namensanfang; höchstens 20 Treffer, nur öffentliche Profile
create or replace function public.autobahn_find(p_q text)
returns table (driver text, name text, avatar text, car text, cos jsonb)
language sql security definer set search_path = public stable as $$
  select p.driver_id, p.name, p.avatar, p.car, p.stats->'cos'
  from autobahn_players p
  where p.driver_id is not null and coalesce((p.priv->>'profile')::boolean, true)
    and (p.driver_id = regexp_replace(coalesce(p_q, ''), '[^0-9]', '', 'g')
         or (char_length(btrim(coalesce(p_q, ''))) >= 2 and p.name ilike replace(replace(btrim(p_q), '%', ''), '_', '') || '%'))
  order by (p.driver_id = regexp_replace(coalesce(p_q, ''), '[^0-9]', '', 'g')) desc, p.best desc
  limit 20;
$$;

grant execute on function public.autobahn_plate_free(text, text), public.autobahn_showroom_set(uuid, text, text, jsonb, jsonb), public.autobahn_privacy(uuid, text, jsonb),
  public.autobahn_like(uuid, text, text, boolean), public.autobahn_public_profile(text, uuid, text), public.autobahn_showroom_board(text, int, int),
  public.autobahn_find(text) to anon, authenticated;
revoke execute on function public.autobahn_car_likes(uuid, text) from anon, authenticated, public;
