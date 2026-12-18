-- HIGHWAY OVERDOSE: Spielerkonten (Supabase Auth) mit Spielstand in der Cloud
-- Einmal im Supabase SQL-Editor ausführen. Kann gefahrlos erneut ausgeführt werden.
-- Anmeldung selbst läuft über Supabase Auth (E-Mail/Passwort, später Google, Apple, Facebook).
-- Hier liegt nur der Spielstand je Konto. Lesen und schreiben kann ihn nur das angemeldete Konto selbst (auth.uid()).

create table if not exists public.autobahn_accounts (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  save       jsonb,                                   -- kompletter Spielstand (ohne Admin-PIN)
  save_at    timestamptz,                             -- Zeitpunkt der letzten Sicherung
  created_at timestamptz not null default now()
);
alter table public.autobahn_accounts enable row level security;
revoke all on public.autobahn_accounts from anon, authenticated;

-- Spielstand des angemeldeten Kontos holen (legt die Zeile beim ersten Mal an)
create or replace function public.autobahn_account_get()
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); s jsonb; t timestamptz;
begin
  if uid is null then raise exception 'auth'; end if;
  insert into autobahn_accounts (user_id) values (uid) on conflict (user_id) do nothing;
  select save, save_at into s, t from autobahn_accounts where user_id = uid;
  return jsonb_build_object('save', s, 'at', t);
end $$;

-- Spielstand sichern. p_base = Zeitpunkt der Sicherung, auf der dieses Gerät aufbaut.
-- Hat inzwischen ein anderes Gerät gesichert, wird nichts überschrieben (ok = false), außer p_force = true.
create or replace function public.autobahn_account_put(p_save jsonb, p_base timestamptz, p_force boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); cur timestamptz; has boolean; t timestamptz := now();
begin
  if uid is null then raise exception 'auth'; end if;
  if p_save is null or jsonb_typeof(p_save) <> 'object' or octet_length(p_save::text) > 2000000 then
    return jsonb_build_object('ok', false, 'err', 'size');
  end if;
  insert into autobahn_accounts (user_id) values (uid) on conflict (user_id) do nothing;
  select save_at, save is not null into cur, has from autobahn_accounts where user_id = uid for update;
  if not p_force and has and cur is distinct from p_base then
    return jsonb_build_object('ok', false, 'err', 'conflict', 'at', cur);
  end if;
  update autobahn_accounts set save = p_save - 'admin', save_at = t where user_id = uid;
  return jsonb_build_object('ok', true, 'at', t);
end $$;

-- Konto löschen: Anmeldung, Cloud-Spielstand und das Online-Profil dieses Geräts
-- (Bestenliste, Freunde, Einladungen, Showroom, Likes, Premium-Pass hängen per „on delete cascade“ daran).
create or replace function public.autobahn_account_delete(p_player uuid, p_secret text)
returns boolean language plpgsql security definer set search_path = public, auth as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'auth'; end if;
  if p_player is not null and autobahn_auth(p_player, p_secret) then
    if to_regclass('public.autobahn_transfer') is not null then
      execute 'delete from public.autobahn_transfer where player = $1' using p_player;
    end if;
    delete from public.autobahn_players where player = p_player;
  end if;
  delete from public.autobahn_accounts where user_id = uid;
  delete from auth.users where id = uid;
  return true;
end $$;

revoke all on function public.autobahn_account_get() from public, anon;
revoke all on function public.autobahn_account_put(jsonb, timestamptz, boolean) from public, anon;
revoke all on function public.autobahn_account_delete(uuid, text) from public, anon;
grant execute on function public.autobahn_account_get() to authenticated;
grant execute on function public.autobahn_account_put(jsonb, timestamptz, boolean) to authenticated;
grant execute on function public.autobahn_account_delete(uuid, text) to authenticated;
