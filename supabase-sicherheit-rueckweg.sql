-- Rückweg zu supabase-sicherheit.sql. Danach in dieser Reihenfolge erneut ausführen: supabase.sql, supabase-1v1.sql, supabase-showroom.sql,
-- supabase/migrations/20261221_zeitrennen_freunde_geist.sql. Das stellt die bisherigen Funktionen wieder her (auch autobahn_pub ohne fav und
-- autobahn_friends_list ohne at; das Spiel zeigt dann wie vorher das gewählte Auto und bei Anfragen kein Datum).
-- Private Statistiken werden vorher zurückkopiert, damit nichts fehlt (sie sind dann wieder direkt lesbar wie bisher).
begin;
drop trigger if exists autobahn_players_check on public.autobahn_players;
drop trigger if exists autobahn_showroom_check on public.autobahn_showroom;
update public.autobahn_players set stats = stats_priv, stats_priv = null where stats_priv is not null;
drop function if exists public.autobahn_players_check();
drop function if exists public.autobahn_showroom_check();
commit;
