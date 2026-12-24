-- Rückweg zu 20261221_zeitrennen_freunde_geist.sql: entfernt nur die neuen Funktionen und Tabellen.
-- Bestehende Freundschaften, Einladungen, Profile und Spielstände bleiben unberührt.
drop trigger if exists autobahn_share_weg on public.autobahn_friends;      -- zuerst: sonst scheitert danach jedes Entfernen eines Freundes
drop function if exists public.autobahn_share_weg();
drop function if exists public.autobahn_friends_board(uuid, text);
drop function if exists public.autobahn_tt_friends(uuid, text, text);
drop function if exists public.autobahn_tt_board(text, integer);
drop function if exists public.autobahn_ghost_inbox(uuid, text);
drop function if exists public.autobahn_ghost_revoke(uuid, text, text, text);
drop function if exists public.autobahn_ghost_mine(uuid, text);
drop function if exists public.autobahn_ghost_get(uuid, text, uuid);
drop function if exists public.autobahn_ghost_list(uuid, text, text);
drop function if exists public.autobahn_ghost_publish(uuid, text, text, integer, text, text[]);
drop function if exists public.autobahn_friend_compare(uuid, text, text);
drop function if exists public.autobahn_tt_submit(uuid, text, text, integer, integer[]);
drop function if exists public.autobahn_is_friend(uuid, uuid);
drop function if exists public.autobahn_me(uuid, text);
drop table if exists public.autobahn_ghost_share;
drop table if exists public.autobahn_ghosts;
drop table if exists public.autobahn_tt_best;
