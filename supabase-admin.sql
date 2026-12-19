-- HIGHWAY OVERDOSE – Leitstelle (Admin-Modus) nur für eingetragene Spielkonten.
-- Das Spiel öffnet die Leitstelle nur, wenn autobahn_is_admin() für das angemeldete Konto „true“ meldet;
-- die PIN bleibt als zweite Stufe. Welche Konten Admins sind, steht nur in dieser Tabelle (nie im Spiel-Code).
-- Mehrfach ausführbar.

create table if not exists public.autobahn_admins (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  note       text,
  created_at timestamptz not null default now()
);
alter table public.autobahn_admins enable row level security;     -- keine Richtlinien: niemand liest oder schreibt direkt
revoke all on public.autobahn_admins from anon, authenticated;

-- true nur für ein angemeldetes Konto, das in autobahn_admins steht; Gäste und alle anderen: false
create or replace function public.autobahn_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (select 1 from public.autobahn_admins where user_id = auth.uid());
$$;
revoke all on function public.autobahn_is_admin() from public;
grant execute on function public.autobahn_is_admin() to anon, authenticated;
