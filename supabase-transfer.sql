-- HIGHWAY OVERDOSE: Spielstand auf ein anderes Gerät oder in die App übertragen
-- Einmal im Supabase SQL-Editor ausführen. Kann gefahrlos erneut ausgeführt werden.
-- Der Spielstand wird auf dem alten Gerät mit dem Übertragungscode verschlüsselt (AES-GCM).
-- Der Server speichert nur den verschlüsselten Text und einen Hash des Codes – lesen kann ihn nur, wer den Code hat.
-- Jeder Code gilt 30 Minuten und genau einmal.

create table if not exists public.autobahn_transfer (
  id         text primary key,                     -- SHA-256 des Codes (hex)
  player     uuid not null,
  data       text not null,                        -- verschlüsselter Spielstand
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 minutes'
);
alter table public.autobahn_transfer enable row level security;
revoke all on public.autobahn_transfer from anon, authenticated;

create or replace function public.autobahn_transfer_put(p_player uuid, p_secret text, p_id text, p_data text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not autobahn_auth(p_player, p_secret) then raise exception 'auth'; end if;
  if p_id !~ '^[0-9a-f]{64}$' or p_data is null or char_length(p_data) > 1500000 then return false; end if;
  delete from autobahn_transfer where expires_at < now() or player = p_player;   -- alter Code dieses Spielers wird ungültig
  insert into autobahn_transfer (id, player, data) values (p_id, p_player, p_data);
  return true;
end $$;

create or replace function public.autobahn_transfer_get(p_id text)
returns text language plpgsql security definer set search_path = public as $$
declare d text;
begin
  delete from autobahn_transfer where id = p_id and expires_at > now() returning data into d;   -- nur einmal abrufbar
  return d;
end $$;

grant execute on function public.autobahn_transfer_put(uuid, text, text, text) to anon, authenticated;
grant execute on function public.autobahn_transfer_get(text) to anon, authenticated;
