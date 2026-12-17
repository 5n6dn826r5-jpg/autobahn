-- HIGHWAY OVERDOSE: "Unlock all"-Codes
-- Codes mit rewards.skip_owned = true überspringen Fahrzeuge, die der Spieler schon besitzt,
-- statt den ganzen Code abzulehnen. Alle anderen Codes verhalten sich wie bisher
-- (Fahrzeug schon im Besitz -> 'owned', Code bleibt unverbraucht).
-- Einmal im Supabase SQL-Editor ausführen. Ersetzt nur die Funktion autobahn_redeem2, keine Daten.

create or replace function public.autobahn_redeem2(p_player uuid, p_secret text, p_code text, p_owned text[])
returns jsonb language plpgsql security definer set search_path = public as $$
declare c autobahn_codes; d text; norm text; t uuid; fails int; rw jsonb; newcars jsonb;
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
  insert into autobahn_redemptions (code_id, player, rewards) values (c.id, p_player, rw) returning tx into t;
  update autobahn_codes set redemptions = redemptions + 1 where id = c.id;
  return jsonb_build_object('ok', true, 'tx', t, 'rewards', rw);
end $$;

grant execute on function public.autobahn_redeem2(uuid, text, text, text[]) to anon, authenticated;
