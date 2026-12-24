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
-- (welche Spalten lesbar sind, steht unten beim Fahrerprofil)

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
-- SHA-256 über die eingebaute Funktion sha256() (kein pgcrypto nötig, funktioniert in Supabase mit search_path = public)

alter table public.autobahn_players add column if not exists driver_id   text;
alter table public.autobahn_players add column if not exists secret_hash text;
alter table public.autobahn_players add column if not exists created_at  timestamptz not null default now();
create unique index if not exists autobahn_players_driver on public.autobahn_players (driver_id) where driver_id is not null;
-- Kennzeichen-Schlüssel weltweiter Kennzeichen sind länger (z. B. CH|ZH 123456)
-- (die Funktionen unten prüfen bis 40 Zeichen)

-- öffentlich lesbar bleiben nur unkritische Spalten; die interne Spieler-ID und der Hash nicht mehr
revoke all on public.autobahn_players from anon, authenticated;
grant select (name, avatar, car, best, best_km, week, week_best, week_km, stats, updated_at, driver_id) on public.autobahn_players to anon, authenticated;
-- Das Kennzeichen ist nur lesbar, solange es autobahn_plate_free (supabase-showroom.sql) nicht gibt. Danach bleibt es privat, auch wenn dieses Skript erneut läuft.
do $$ begin
  if to_regprocedure('public.autobahn_plate_free(text,text)') is null then
    execute 'grant select (plate) on public.autobahn_players to anon, authenticated';
  end if;
end $$;

-- Token prüfen: beim ersten Aufruf wird der Token an das Profil gebunden, danach muss er stimmen
create or replace function public.autobahn_auth(p_player uuid, p_secret text)
returns boolean language plpgsql security definer set search_path = public as $$
declare h text := encode(sha256(convert_to(coalesce(p_secret, ''), 'UTF8')), 'hex'); cur text;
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
          left(p_car, 20), coalesce(p_stats, '{}'::jsonb), p_driver, encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'), now())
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

grant execute on function public.autobahn_profile2(uuid, text, text, text, text, text, jsonb) to anon, authenticated;
grant execute on function public.autobahn_plate2(uuid, text, text) to anon, authenticated;
revoke all on function public.autobahn_auth(uuid, text) from public, anon, authenticated;
-- Die alten Funktionen (autobahn_profile, autobahn_plate, autobahn_score) prüfen keinen Token.
-- Sobald alle Spieler die neue Version haben, sollten sie entfernt bzw. auf Token-Prüfung umgestellt werden.


-- =====================================================================================================
-- Geschenkcodes und „Midnight Delivery“ (16.12.2026)
-- Codes werden nur als SHA-256-Hash gespeichert. Angelegt, geprüft und deaktiviert werden sie ausschließlich mit dem
-- privaten Verwaltungswerkzeug (tools/giftcodes.py, service_role-Schlüssel nur lokal beim Entwickler).
-- Das Spiel kann nur einlösen (mit geheimem Gerätetoken) und eigene Einlösungen wiederherstellen.
-- =====================================================================================================
create table if not exists public.autobahn_codes (
  id              uuid primary key default gen_random_uuid(),
  code_hash       text not null unique,
  rewards         jsonb not null,                       -- {"coins": 50000, "cars": ["e60", "aventador"]}
  max_redemptions integer not null default 1 check (max_redemptions >= 1),   -- 1 = weltweit genau einmal
  per_player      boolean not null default true,        -- jeder Spieler höchstens einmal
  driver_id       text,                                 -- nur für diese Fahrer-ID (optional)
  expires_at      timestamptz,                          -- Ablauf (optional)
  active          boolean not null default true,
  redemptions     integer not null default 0,
  note            text,                                 -- interne Notiz des Entwicklers
  created_at      timestamptz not null default now()
);
create table if not exists public.autobahn_redemptions (
  tx          uuid primary key default gen_random_uuid(),      -- eindeutige Transaktions-ID
  code_id     uuid not null references public.autobahn_codes(id),
  player      uuid not null,
  rewards     jsonb not null,
  created_at  timestamptz not null default now(),
  revealed    boolean not null default false
);
create index if not exists autobahn_redemptions_player on public.autobahn_redemptions (player);
create table if not exists public.autobahn_code_fails (player uuid not null, at timestamptz not null default now());
create index if not exists autobahn_code_fails_player on public.autobahn_code_fails (player, at);
alter table public.autobahn_codes enable row level security;
alter table public.autobahn_redemptions enable row level security;
alter table public.autobahn_code_fails enable row level security;
revoke all on public.autobahn_codes, public.autobahn_redemptions, public.autobahn_code_fails from anon, authenticated;
-- Verwaltungswerkzeug (tools/giftcodes.py, geheimer Schlüssel = Rolle service_role) darf Codes anlegen, ansehen, abschalten
grant select, insert, update on public.autobahn_codes to service_role;
grant select on public.autobahn_redemptions to service_role;

-- Einlösen: atomar (Zeilensperre), Server entscheidet über die Belohnung. Ergebnis:
--   {ok:true, tx, rewards} · {ok:false, reason: auth|rate|unknown|used|expired|disabled|other|owned|konto|server}
-- Diese Funktion steht wortgleich in supabase.sql, supabase-unlockall.sql und supabase-codes-diamanten.sql (Prüfung:
-- tests/server-sql.test.mjs). So ist die Reihenfolge egal, und ein erneut ausgeführtes Skript verbraucht nie einen Code, ohne die Diamanten zu buchen.
create or replace function public.autobahn_redeem2(p_player uuid, p_secret text, p_code text, p_owned text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare c autobahn_codes; d text; norm text; t uuid; fails int; rw jsonb; newcars jsonb; dia int; uid uuid := auth.uid(); b jsonb;
begin
  if not autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'reason', 'auth'); end if;
  select count(*) into fails from autobahn_code_fails where player = p_player and at > now() - interval '10 minutes';
  if fails >= 8 then return jsonb_build_object('ok', false, 'reason', 'rate'); end if;
  norm := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if char_length(norm) < 12 or char_length(norm) > 32 then
    insert into autobahn_code_fails (player) values (p_player);
    return jsonb_build_object('ok', false, 'reason', 'unknown');
  end if;
  select * into c from autobahn_codes where code_hash = encode(sha256(convert_to(norm, 'UTF8')), 'hex') for update;
  if not found then
    insert into autobahn_code_fails (player) values (p_player);
    return jsonb_build_object('ok', false, 'reason', 'unknown');
  end if;
  if not c.active then return jsonb_build_object('ok', false, 'reason', 'disabled'); end if;
  if c.expires_at is not null and c.expires_at < now() then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  if c.driver_id is not null then
    select driver_id into d from autobahn_players where player = p_player;
    if d is distinct from c.driver_id then return jsonb_build_object('ok', false, 'reason', 'other'); end if;
  end if;
  if c.redemptions >= c.max_redemptions then return jsonb_build_object('ok', false, 'reason', 'used'); end if;
  if c.per_player and exists (select 1 from autobahn_redemptions where code_id = c.id and player = p_player) then
    return jsonb_build_object('ok', false, 'reason', 'used');
  end if;
  rw := c.rewards;
  if coalesce((c.rewards ->> 'skip_owned')::boolean, false) then
    -- Unlock all: nur fehlende Fahrzeuge vergeben
    newcars := coalesce((select jsonb_agg(k) from jsonb_array_elements_text(coalesce(c.rewards -> 'cars', '[]'::jsonb)) k
                         where not (k = any(coalesce(p_owned, '{}')))), '[]'::jsonb);
    rw := jsonb_set(c.rewards - 'skip_owned', '{cars}', newcars);
  elsif exists (select 1 from jsonb_array_elements_text(coalesce(c.rewards -> 'cars', '[]'::jsonb)) k where k = any(coalesce(p_owned, '{}'))) then
    -- Fahrzeug schon im Besitz: Code bleibt unverbraucht (keine automatische Umwandlung in Credits)
    return jsonb_build_object('ok', false, 'reason', 'owned');
  end if;
  -- Diamanten nur mit Anmeldung; je Konto höchstens einmal je Code (sonst ginge es über mehrere Fahrerprofile)
  dia := greatest(0, coalesce((rw ->> 'diamonds')::int, 0));
  if dia > 0 then
    -- Diamanten-Guthaben (supabase-shop.sql) noch nicht eingespielt: nichts verbrauchen, der Code bleibt gültig
    if to_regprocedure('public.autobahn_wallet_book(uuid,integer,text,text,uuid,jsonb,integer)') is null then
      return jsonb_build_object('ok', false, 'reason', 'server');
    end if;
    if uid is null then return jsonb_build_object('ok', false, 'reason', 'konto'); end if;
    if c.per_player and exists (select 1 from autobahn_ledger where user_id = uid and kind = 'code' and ref = c.id::text) then
      return jsonb_build_object('ok', false, 'reason', 'used');
    end if;
  end if;
  t := gen_random_uuid();
  insert into autobahn_redemptions (tx, code_id, player, rewards) values (t, c.id, p_player, rw);
  update autobahn_codes set redemptions = redemptions + 1 where id = c.id;
  if dia > 0 then
    b := autobahn_wallet_book(uid, dia, 'code', c.id::text, t, jsonb_build_object('player', p_player, 'tx', t));
    return jsonb_build_object('ok', true, 'tx', t, 'rewards', rw, 'diamonds', (b ->> 'diamonds')::int);
  end if;
  return jsonb_build_object('ok', true, 'tx', t, 'rewards', rw);
end $$;

-- Wiederherstellung: alle Einlösungen dieses Spielers (das Spiel schreibt nur fehlende Transaktionen gut)
create or replace function public.autobahn_my_gifts(p_player uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('tx', tx, 'rewards', rewards, 'at', created_at, 'revealed', revealed) order by created_at)
                   from autobahn_redemptions where player = p_player), '[]'::jsonb);
end $$;

-- Enthüllung abgeschlossen (nur Statusanzeige für den Entwickler)
create or replace function public.autobahn_gift_revealed(p_player uuid, p_secret text, p_tx uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if autobahn_auth(p_player, p_secret) then update autobahn_redemptions set revealed = true where tx = p_tx and player = p_player; end if;
end $$;

grant execute on function public.autobahn_redeem2(uuid, text, text, text[]) to anon, authenticated;
grant execute on function public.autobahn_my_gifts(uuid, text) to anon, authenticated;
grant execute on function public.autobahn_gift_revealed(uuid, text, uuid) to anon, authenticated;
