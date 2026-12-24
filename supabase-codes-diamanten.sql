-- HIGHWAY OVERDOSE: Geschenkcodes mit Diamanten
-- Einmal im Supabase SQL-Editor ausführen. Kann gefahrlos erneut ausgeführt werden.
-- Setzt supabase.sql und supabase-shop.sql voraus. Ändert keine Spielstände und keine Codes.
--
-- * Ein Code kann zusätzlich zu Münzen, Fahrzeugen und Designs Diamanten enthalten (rewards.diamonds).
-- * Diamanten gehören zum Spielkonto: Sie werden beim Einlösen auf das angemeldete Konto gebucht (auth.uid()),
--   in derselben Transaktion wie die Einlösung. Ohne Anmeldung kommt 'konto' zurück und der Code bleibt unverbraucht.
-- * Ein Konto kann denselben Diamanten-Code nur einmal einlösen (auch über verschiedene Fahrerprofile).
-- * Im Diamanten-Verlauf erscheint die Gutschrift als Buchungsart 'code' (Bezug: Code-ID, Vorgang: Einlöse-Transaktion).

alter table public.autobahn_ledger drop constraint if exists autobahn_ledger_kind_check;
alter table public.autobahn_ledger add constraint autobahn_ledger_kind_check
  check (kind in ('purchase', 'exchange', 'skip', 'premium', 'reversal', 'admin', 'code', 'track'));   -- gleiche Liste in supabase-shop.sql und supabase-streckenboni.sql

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

grant execute on function public.autobahn_redeem2(uuid, text, text, text[]) to anon, authenticated;
