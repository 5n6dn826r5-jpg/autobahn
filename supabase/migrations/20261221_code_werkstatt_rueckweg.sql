-- Rückweg Code-Werkstatt: entfernt Funktionen und Freischaltliste. Erstellte Codes bleiben gültig (Spalte created_by bleibt).
drop function if exists public.autobahn_code_create(integer, integer, text[], boolean, text[], boolean, integer, boolean, text, timestamptz, text, text);
drop function if exists public.autobahn_code_maker_ok();
drop function if exists public.autobahn_code_maker_email();
drop table if exists public.autobahn_code_makers;
