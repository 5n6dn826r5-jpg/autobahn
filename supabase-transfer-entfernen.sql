-- HIGHWAY OVERDOSE: alte Funktion „Spielstand übertragen“ (Code) auf dem Server entfernen
-- Optional. Seit dem Spielerkonto (18.12.2026) nutzt das Spiel sie nicht mehr. Kann gefahrlos erneut ausgeführt werden.
drop function if exists public.autobahn_transfer_put(uuid, text, text, text);
drop function if exists public.autobahn_transfer_get(text);
drop table if exists public.autobahn_transfer;
