-- Rückweg zu supabase-regeln.sql. Danach supabase-preise.sql (oder, falls nie ausgeführt, supabase-muenzen.sql) noch einmal ausführen:
-- Das stellt autobahn_coins_sync ohne die Ergänzungen wieder her. Buchungen, Guthaben und Profile bleiben unverändert.
-- Das Spiel nutzt danach von selbst wieder die alten Funktionen.
begin;
drop function if exists public.autobahn_rank2(uuid, text, text, int);
drop function if exists public.autobahn_board2(text, int, text, int);
drop function if exists public.autobahn_score2(uuid, text, text, int, bigint, real, text);
drop function if exists public.autobahn_shop_exchange(uuid, text, int, int);
-- Die Rekorde der neuen Regelversion bleiben in autobahn_scores liegen. Nur löschen, wenn sie sicher nicht mehr gebraucht werden:
-- drop table if exists public.autobahn_scores;
commit;
