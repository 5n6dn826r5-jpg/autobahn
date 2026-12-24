-- HIGHWAY OVERDOSE: Spieler melden (Apple-Regel 1.2). Laut docs/SHOP.md seit 19.12.2026 im echten Projekt.
-- Kann gefahrlos erneut ausgeführt werden. Setzt supabase.sql voraus (autobahn_players, autobahn_auth).
-- Blockieren läuft nur auf dem Gerät (Spielstand: save.blocked) und braucht keinen Server.
-- Meldungen ansehen (SQL-Editor):  select * from autobahn_reports where status = 'offen' order by created_at;
-- Erledigt markieren:              update autobahn_reports set status = 'erledigt', note_admin = '…' where id = …;

create table if not exists public.autobahn_reports (
  id         bigserial primary key,
  reporter   uuid not null references public.autobahn_players (player) on delete cascade,
  target     text not null,                                   -- Fahrer-ID der gemeldeten Person (8 Ziffern)
  reason     text not null check (reason in ('name', 'kennzeichen', 'betrug', 'sonstiges')),
  note       text check (char_length(note) <= 300),
  snapshot   jsonb,                                           -- Name und Kennzeichen zum Zeitpunkt der Meldung
  status     text not null default 'offen' check (status in ('offen', 'erledigt', 'abgelehnt')),
  note_admin text,
  created_at timestamptz not null default now()
);
create index if not exists autobahn_reports_open on public.autobahn_reports (status, created_at);
alter table public.autobahn_reports enable row level security;
revoke all on public.autobahn_reports from anon, authenticated;
revoke all on sequence public.autobahn_reports_id_seq from anon, authenticated;
grant usage on sequence public.autobahn_reports_id_seq to service_role;
grant select, insert, update, delete on public.autobahn_reports to service_role;

-- Melden: höchstens 20 Meldungen am Tag je Spieler, dieselbe Person höchstens einmal am Tag
create or replace function public.autobahn_report(p_player uuid, p_secret text, p_driver text, p_reason text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare snap jsonb;
begin
  if not autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if p_driver !~ '^[1-9][0-9]{7}$' then return jsonb_build_object('ok', false, 'err', 'input'); end if;
  if p_reason not in ('name', 'kennzeichen', 'betrug', 'sonstiges') then return jsonb_build_object('ok', false, 'err', 'input'); end if;
  if (select count(*) from autobahn_reports where reporter = p_player and created_at > now() - interval '1 day') >= 20
     or exists (select 1 from autobahn_reports where reporter = p_player and target = p_driver and created_at > now() - interval '1 day') then
    return jsonb_build_object('ok', true, 'repeat', true);
  end if;
  select jsonb_build_object('name', name, 'driver', driver_id) into snap from autobahn_players where driver_id = p_driver;
  if snap is null then return jsonb_build_object('ok', false, 'err', 'missing'); end if;
  insert into autobahn_reports (reporter, target, reason, note, snapshot)
  values (p_player, p_driver, p_reason, nullif(left(coalesce(p_note, ''), 300), ''), snap);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function public.autobahn_report(uuid, text, text, text, text) from public;
grant execute on function public.autobahn_report(uuid, text, text, text, text) to anon, authenticated;
