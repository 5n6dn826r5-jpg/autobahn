-- HIGHWAY OVERDOSE – Code-Werkstatt (Web-App zum Erstellen von Geschenkcodes)
-- Einmal im SQL Editor ausführen; mehrfach ausführbar. Ändert keine vorhandenen Codes oder Spielstände.
--
-- Wer Codes erstellen darf, steht nur in autobahn_code_makers (E-Mail-Adressen). Die Web-App meldet sich mit dem
-- normalen Spielkonto (E-Mail + Passwort) an und ruft autobahn_code_create() auf. Kein geheimer Schlüssel im Browser:
-- die Funktion prüft selbst, ob die angemeldete E-Mail freigeschaltet ist, und speichert wie tools/giftcodes.py
-- nur den SHA-256-Hash des Codes.
--
-- Freischalten:   insert into public.autobahn_code_makers (email, note) values ('name@example.com', 'Kumpel');
-- Sperren:        delete from public.autobahn_code_makers where email = 'name@example.com';

create table if not exists public.autobahn_code_makers (
  email      text primary key check (email = lower(email)),
  note       text,
  created_at timestamptz not null default now()
);
alter table public.autobahn_code_makers enable row level security;     -- keine Richtlinien: niemand liest oder schreibt direkt
revoke all on public.autobahn_code_makers from anon, authenticated;

-- wer welchen Code erstellt hat (bestehende Codes: leer)
alter table public.autobahn_codes add column if not exists created_by text;

-- angemeldete, bestätigte E-Mail des Aufrufers in Kleinschreibung (sonst null)
create or replace function public.autobahn_code_maker_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select m.email
    from public.autobahn_code_makers m
   where auth.uid() is not null
     and m.email = lower(coalesce(auth.jwt() ->> 'email', ''))
     and exists (select 1 from auth.users u where u.id = auth.uid() and lower(u.email) = m.email and u.email_confirmed_at is not null);
$$;

-- für die App: darf das angemeldete Konto Codes erstellen?
create or replace function public.autobahn_code_maker_ok()
returns boolean
language sql
stable
security definer
set search_path = public
as $$ select public.autobahn_code_maker_email() is not null; $$;

-- einen Code erstellen. Grenzen wie tools/giftcodes.py. Antwort: {"ok": true, "code": "ABCD-EFGH-JKLM-NPQR"} oder {"ok": false, "err": "..."}
create or replace function public.autobahn_code_create(
  p_coins integer default 0, p_diamonds integer default 0, p_cars text[] default '{}', p_all_cars boolean default false,
  p_items text[] default '{}', p_pass boolean default false, p_max integer default 1, p_repeat boolean default false,
  p_driver text default null, p_expires timestamptz default null, p_note text default null, p_code text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  maker text := public.autobahn_code_maker_email();
  cars_ok constant text[] := array['golf','mx5','m3','rs6','gt3rs','e60','urus','gt63','gtr','hellcat','aventador','rs3','m3e46csl','r34','cls63','m4f82','m5f90','r8','f812','multipla','m3e30','c63w204','supra','g63','panamera','c8','chiron','jesko','manta','evo2','quattro','m3gtr','carreragt','gryaris','s15','m1e26','m2g87','rsq8','slsblack','f40','mcl750','sf90','revuelto'];
  alpha constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  cars text[]; items text[]; rw jsonb; season text; code text; b bytea; i int; k int; tries int := 0;
begin
  if maker is null then return jsonb_build_object('ok', false, 'err', 'nicht_freigeschaltet'); end if;
  p_coins := coalesce(p_coins, 0); p_diamonds := coalesce(p_diamonds, 0);
  if p_coins < 0 or p_coins > 10000000 then return jsonb_build_object('ok', false, 'err', 'credits'); end if;
  if p_diamonds < 0 or p_diamonds > 1000000 then return jsonb_build_object('ok', false, 'err', 'diamanten'); end if;
  if coalesce(p_max, 1) < 1 or p_max > 1000000 then return jsonb_build_object('ok', false, 'err', 'einloesungen'); end if;
  if p_driver is not null and p_driver !~ '^\d{8}$' then return jsonb_build_object('ok', false, 'err', 'fahrer'); end if;
  if p_expires is not null and p_expires <= now() then return jsonb_build_object('ok', false, 'err', 'ablauf'); end if;
  if length(coalesce(p_note, '')) > 200 then return jsonb_build_object('ok', false, 'err', 'notiz'); end if;

  if coalesce(p_all_cars, false) then cars := cars_ok;
  else
    select coalesce(array_agg(distinct c), '{}') into cars from unnest(coalesce(p_cars, '{}')) c;
    if exists (select 1 from unnest(cars) c where c <> all (cars_ok)) then return jsonb_build_object('ok', false, 'err', 'fahrzeug'); end if;
  end if;
  select coalesce(array_agg(distinct x), '{}') into items from unnest(coalesce(p_items, '{}')) x;
  if exists (select 1 from unnest(items) x where x !~ '^(banner|frame):[a-z0-9]{2,30}$') then return jsonb_build_object('ok', false, 'err', 'optik'); end if;
  if coalesce(p_pass, false) then
    select s.id into season from public.autobahn_season s where now() between s.starts_at and s.ends_at order by s.starts_at desc limit 1;
    if season is null then return jsonb_build_object('ok', false, 'err', 'keine_saison'); end if;
  end if;
  if p_coins = 0 and p_diamonds = 0 and cardinality(cars) = 0 and cardinality(items) = 0 and season is null then
    return jsonb_build_object('ok', false, 'err', 'keine_belohnung');
  end if;

  rw := jsonb_build_object('coins', p_coins, 'cars', to_jsonb(cars));
  if cardinality(items) > 0 then rw := rw || jsonb_build_object('items', to_jsonb(items)); end if;
  if p_diamonds > 0 then rw := rw || jsonb_build_object('diamonds', p_diamonds); end if;
  if coalesce(p_all_cars, false) then rw := rw || jsonb_build_object('skip_owned', true); end if;
  if season is not null then rw := rw || jsonb_build_object('pass', season); end if;

  if p_code is not null then                       -- eigener (erratbarer) Code nur mit Fahrer-ID, wie im Werkzeug
    code := regexp_replace(upper(p_code), '[^A-Z0-9]', '', 'g');
    if length(code) < 12 or length(code) > 32 then return jsonb_build_object('ok', false, 'err', 'eigener_code_laenge'); end if;
    if p_driver is null then return jsonb_build_object('ok', false, 'err', 'eigener_code_fahrer'); end if;
  end if;

  loop
    tries := tries + 1;
    if p_code is null then                         -- 16 Zeichen aus 32 Buchstaben/Ziffern, Zufall aus gen_random_uuid()
      b := decode(replace(gen_random_uuid()::text, '-', ''), 'hex') || decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
      code := ''; k := 0;
      for i in 0..31 loop
        continue when (i % 16) in (6, 8);          -- Versions-/Variantenbits sind nicht zufällig
        code := code || substr(alpha, (get_byte(b, i) % 32) + 1, 1);
        k := k + 1; exit when k = 16;
      end loop;
    end if;
    begin
      insert into public.autobahn_codes (code_hash, rewards, max_redemptions, per_player, driver_id, expires_at, note, created_by)
      values (encode(sha256(convert_to(code, 'UTF8')), 'hex'), rw, coalesce(p_max, 1), not coalesce(p_repeat, false),
              p_driver, p_expires, nullif(trim(p_note), ''), maker);
      exit;
    exception when unique_violation then
      if p_code is not null then return jsonb_build_object('ok', false, 'err', 'code_vergeben'); end if;
      if tries >= 5 then return jsonb_build_object('ok', false, 'err', 'kein_code'); end if;
    end;
  end loop;
  return jsonb_build_object('ok', true, 'code', regexp_replace(code, '(.{4})(?!$)', '\1-', 'g'), 'pass', season);
end;
$$;

revoke all on function public.autobahn_code_maker_email() from public, anon, authenticated;
revoke all on function public.autobahn_code_maker_ok() from public, anon;
revoke all on function public.autobahn_code_create(integer, integer, text[], boolean, text[], boolean, integer, boolean, text, timestamptz, text, text) from public, anon;
grant execute on function public.autobahn_code_maker_ok() to authenticated;
grant execute on function public.autobahn_code_create(integer, integer, text[], boolean, text[], boolean, integer, boolean, text, timestamptz, text, text) to authenticated;

-- Deine eigene E-Mail und die deiner Leute hier eintragen (Kleinschreibung), dann ausführen:
-- insert into public.autobahn_code_makers (email, note) values ('deine@email.de', 'Mert') on conflict do nothing;
