-- HIGHWAY OVERDOSE – Regelversionen der Rekorde, Belege für Belohnungen, Münztausch mit bestätigter Menge.
-- NOCH NICHT AUSGEFÜHRT. Zuerst in einer Testumgebung prüfen (tests/server-regeln.test.mjs führt genau diese Datei aus).
-- Voraussetzung: supabase.sql, supabase-muenzen.sql, supabase-shop.sql. Mehrfach ausführbar, löscht und ändert keine Spielerdaten.
-- Reihenfolge: nach supabase-preise.sql. Wird supabase-preise.sql oder supabase-muenzen.sql später noch einmal ausgeführt, danach auch diese
-- Datei (Teil 3 ergänzt die dort angelegte Funktion autobahn_coins_sync).
-- Alte Spielversionen laufen unverändert weiter; das Spiel erkennt selbst, ob diese Datei schon ausgeführt ist.
-- Zurück: supabase-regeln-rueckweg.sql

begin;

-- ---------------------------------------------------------------- 1. Rekorde je Modus und Regelversion
-- autobahn_players.best bleibt der beste Wert aller Zeiten (Profil, Freunde); die Bestenliste liest ab jetzt diese Tabelle.
create table if not exists public.autobahn_scores (
  player     uuid   not null references public.autobahn_players (player) on delete cascade,
  mode       text   not null check (mode in ('klassisch', 'geister')),
  rules      int    not null check (rules between 1 and 99),
  best       bigint not null default 0,
  best_km    real   not null default 0,
  week       text,
  week_best  bigint not null default 0,
  week_km    real   not null default 0,
  updated_at timestamptz not null default now(),
  primary key (player, mode, rules)
);
create index if not exists autobahn_scores_best on public.autobahn_scores (mode, rules, best desc);
create index if not exists autobahn_scores_week on public.autobahn_scores (mode, rules, week, week_best desc);
alter table public.autobahn_scores enable row level security;      -- keine Richtlinien: nur über die Funktionen
revoke all on public.autobahn_scores from anon, authenticated;

-- Runde melden. p_week = Woche, in der sie gefahren wurde: Nur die laufende Woche zählt für den Wochenrekord.
create or replace function public.autobahn_score2(p_player uuid, p_secret text, p_mode text, p_rules int, p_score bigint, p_km real, p_week text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare w text := to_char((now() at time zone 'Europe/Berlin'), 'IYYY-"W"IW'); woche boolean := p_week is not distinct from w; s autobahn_scores;
begin
  if p_player is null or not autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if not exists (select 1 from autobahn_players where player = p_player) then return jsonb_build_object('ok', false, 'err', 'profil'); end if;
  if p_mode is null or p_mode not in ('klassisch', 'geister') or p_rules is null or p_rules not between 1 and 99
     or p_score is null or p_score < 0 or p_score > 100000000 or p_km is null or p_km < 0 or p_km > 100000 then return jsonb_build_object('ok', false, 'err', 'bad'); end if;
  insert into autobahn_scores as t (player, mode, rules, best, best_km, week, week_best, week_km)
  values (p_player, p_mode, p_rules, p_score, p_km, case when woche then w end, case when woche then p_score else 0 end, case when woche then p_km else 0 end)
  on conflict (player, mode, rules) do update set
    best_km    = case when p_score > t.best then p_km else t.best_km end,
    best       = greatest(t.best, p_score),
    week_km    = case when woche and (t.week is distinct from w or p_score > t.week_best) then p_km else t.week_km end,
    week_best  = case when not woche then t.week_best when t.week is distinct from w then p_score else greatest(t.week_best, p_score) end,
    week       = case when woche then w else t.week end,
    updated_at = now()
  returning * into s;
  -- bester Wert aller Zeiten fürs Profil und die Freundesliste
  if p_mode = 'klassisch' then
    update autobahn_players set
      best_km   = case when p_score > best then p_km else best_km end,
      best      = greatest(best, p_score),
      week_km   = case when woche and (week is distinct from w or p_score > week_best) then p_km else week_km end,
      week_best = case when not woche then week_best when week is distinct from w then p_score else greatest(week_best, p_score) end,
      week      = case when woche then w else week end,
      updated_at = now()
    where player = p_player;
  end if;
  return jsonb_build_object('ok', true, 'best', s.best, 'week_best', case when s.week = w then s.week_best else 0 end);
end $$;

-- Bestenliste je Modus und Regelversion (p_kind: 'week' oder 'all'); nur öffentliche Profilfelder
create or replace function public.autobahn_board2(p_mode text, p_rules int, p_kind text, p_limit int default 30)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(z.o order by z.n), '[]'::jsonb) from (
    select row_number() over (order by x.score desc, x.updated_at) n,
      jsonb_build_object('driver_id', p.driver_id, 'name', p.name, 'avatar', p.avatar, 'car', p.car, 'best', x.best, 'best_km', x.best_km,
        'week_best', x.week_best, 'week_km', x.week_km, 'score', x.score, 'km', x.km, 'cos', p.stats -> 'cos') o
    from (select s.*, case when p_kind = 'week' then s.week_best else s.best end score, case when p_kind = 'week' then s.week_km else s.best_km end km
          from autobahn_scores s where s.mode = p_mode and s.rules = p_rules
            and (p_kind is distinct from 'week' or s.week = to_char((now() at time zone 'Europe/Berlin'), 'IYYY-"W"IW'))) x
    join autobahn_players p on p.player = x.player
    where x.score > 0
    order by x.score desc, x.updated_at limit greatest(1, least(coalesce(p_limit, 30), 100))) z
$$;

-- Eigener Platz in derselben Liste, auch hinter den geladenen Einträgen: { week: { rank, score, km }, all: { … } }, null = keine gewertete Runde
create or replace function public.autobahn_rank2(p_player uuid, p_secret text, p_mode text, p_rules int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare w text := to_char((now() at time zone 'Europe/Berlin'), 'IYYY-"W"IW'); s autobahn_scores;
begin
  if p_player is null or not autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  select * into s from autobahn_scores where player = p_player and mode = p_mode and rules = p_rules;
  return jsonb_build_object('ok', true,
    'all', case when s.best > 0 then jsonb_build_object('score', s.best, 'km', s.best_km, 'rank', (select count(*) + 1 from autobahn_scores x
      where x.mode = p_mode and x.rules = p_rules and (x.best > s.best or (x.best = s.best and x.updated_at < s.updated_at)))) end,
    'week', case when s.week = w and s.week_best > 0 then jsonb_build_object('score', s.week_best, 'km', s.week_km, 'rank', (select count(*) + 1 from autobahn_scores x
      where x.mode = p_mode and x.rules = p_rules and x.week = w and (x.week_best > s.week_best or (x.week_best = s.week_best and x.updated_at < s.updated_at)))) end);
end $$;
revoke all on function public.autobahn_score2(uuid, text, text, int, bigint, real, text), public.autobahn_board2(text, int, text, int), public.autobahn_rank2(uuid, text, text, int) from public;
grant execute on function public.autobahn_score2(uuid, text, text, int, bigint, real, text) to anon, authenticated;
grant execute on function public.autobahn_board2(text, int, text, int) to anon, authenticated;
grant execute on function public.autobahn_rank2(uuid, text, text, int) to anon, authenticated;

-- ---------------------------------------------------------------- 2. Diamanten in Münzen: gebucht wird nur die gezeigte Menge
-- Zusätzliche Fassung mit p_coins; die bisherige (ohne p_coins) bleibt für ältere Spielversionen.
create or replace function public.autobahn_shop_exchange(p_op uuid, p_id text, p_cost int, p_coins int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); e record; alt record;
begin
  if uid is null then raise exception 'auth'; end if;
  if p_op is null then return jsonb_build_object('ok', false, 'err', 'op'); end if;
  -- derselbe Vorgang noch einmal (Antwort war verloren): frühere Buchung bestätigen, auch wenn sich das Angebot inzwischen geändert hat
  select l.id, (l.detail ->> 'coins')::int coins into alt from autobahn_ledger l where l.user_id = uid and l.op_id = p_op;
  if found then
    return jsonb_build_object('ok', true, 'repeat', true, 'ledger', alt.id, 'coins', alt.coins,
      'diamonds', coalesce((select diamonds from autobahn_wallets where user_id = uid), 0), 'grant', (select id from autobahn_grants where ledger_id = alt.id limit 1));
  end if;
  select * into e from autobahn_shop_exchange where id = p_id and active for share;
  if not found then return jsonb_build_object('ok', false, 'err', 'changed'); end if;
  if e.coins is distinct from p_coins or e.diamonds is distinct from p_cost then
    return jsonb_build_object('ok', false, 'err', 'changed', 'cost', e.diamonds, 'coins', e.coins);
  end if;
  return public.autobahn_shop_exchange(p_op, p_id, p_cost);
end $$;
revoke all on function public.autobahn_shop_exchange(uuid, text, int, int) from public, anon, authenticated;
grant execute on function public.autobahn_shop_exchange(uuid, text, int, int) to authenticated;

-- ---------------------------------------------------------------- 3. Münzbuchungen: ein Beleg zählt einmal, Tagesbonus je Tag
-- Ergänzt autobahn_coins_sync an drei Stellen (Rest bleibt, auch die Preisprüfung aus supabase-preise.sql):
--   a) Aufgaben, Battle Pass und Rivalen mit eindeutigem Beleg (daily:2026-12-22:near, pass:S1:12:f, rival:<id>:<woche>) nur einmal
--   b) Tagesbonus: Das Datum im Beleg zählt, nicht der Tag des Abgleichs (offline abgeholt); höchstens 31 Tage zurück, nie vor dem Münzkonto
--   c) Antwort enthält 'regeln': 2, damit das Spiel offline abgeholte Boni nicht mehr zurückhält
do $patch$
declare d text; neu text; a text; b text;
begin
  if to_regprocedure('public.autobahn_coins_sync(uuid,text,bigint,jsonb)') is null then raise exception 'Zuerst supabase-muenzen.sql ausführen'; end if;
  d := replace(pg_get_functiondef('public.autobahn_coins_sync(uuid,text,bigint,jsonb)'::regprocedure), E'\r', '');
  if position('''regeln'', 2' in d) > 0 then raise notice 'autobahn_coins_sync ist schon ergänzt'; return; end if;
  neu := d;
  -- a)
  a := E'\n    case k\n';
  b := E'\n    if (k = ''mission'' and r ~ ''^(daily|weekly):[0-9]{4}-'') or (k = ''pass'' and r ~ ''^pass:[^:]+:(bonus:[0-9]+|[0-9]+:[fp])$'') or (k = ''rival'' and r ~ ''^rival:'') then\n'
    || E'      if exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = k and ref = r and delta > 0) then\n'
    || E'        res := res || jsonb_build_object(''op'', opid, ''ok'', false, ''err'', ''used'');\n'
    || E'        insert into public.autobahn_coin_ledger (player, op, kind, ref, asked, delta, balance, detail)\n'
    || E'        values (p_player, opid, k, r, greatest(amt, 0), 0, w.balance, jsonb_build_object(''err'', ''used''));\n'
    || E'        continue;\n      end if;\n    end if;\n';
  if (length(neu) - length(replace(neu, a, ''))) / length(a) <> 1 then raise exception 'Stelle a nicht eindeutig'; end if;
  neu := replace(neu, a, b || a);
  -- b)
  a := 'if exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = ''daily'' and delta > 0 and created_at >= day0) then err := ''used'';';
  b := 'if r ~ ''^[0-9]{4}-[0-9]{2}-[0-9]{2}$'' and (r > to_char((now() at time zone ''Europe/Berlin'') + interval ''1 day'', ''YYYY-MM-DD'')'
    || ' or r < to_char(greatest((now() at time zone ''Europe/Berlin'') - interval ''31 days'', (w.created_at at time zone ''Europe/Berlin'') - interval ''1 day''), ''YYYY-MM-DD'')) then err := ''day'';'
    || E'\n        elsif r ~ ''^[0-9]{4}-[0-9]{2}-[0-9]{2}$'' and exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = ''daily'' and ref = r and delta > 0) then err := ''used'';'
    || E'\n        elsif coalesce(r, '''') !~ ''^[0-9]{4}-[0-9]{2}-[0-9]{2}$'' and exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = ''daily'' and delta > 0 and created_at >= day0) then err := ''used'';';
  if (length(neu) - length(replace(neu, a, ''))) / length(a) <> 1 then raise exception 'Stelle b nicht eindeutig'; end if;
  neu := replace(neu, a, b);
  -- c)
  a := 'return jsonb_build_object(''ok'', true, ''balance'', w.balance,';
  if (length(neu) - length(replace(neu, a, ''))) / length(a) <> 1 then raise exception 'Stelle c nicht eindeutig'; end if;
  neu := replace(neu, a, 'return jsonb_build_object(''ok'', true, ''regeln'', 2, ''balance'', w.balance,');
  execute neu;
end $patch$;

commit;

-- Prüfen: beide Zahlen müssen 1 sein
-- select count(*) from pg_proc where proname = 'autobahn_score2';
-- select count(*) from pg_proc where proname = 'autobahn_coins_sync' and prosrc like '%''regeln'', 2%';
