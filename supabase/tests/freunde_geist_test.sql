-- Tests für 20261221_zeitrennen_freunde_geist.sql mit zwei Testkonten (A, B, befreundet) und einem unberechtigten Dritten (C).
-- Ausführen in einer Testdatenbank: psql -v ON_ERROR_STOP=1 -f freunde_geist_test.sql  (jede Prüfung meldet OK oder bricht ab)
\set ON_ERROR_STOP 1
begin;
create temp table t_ok (n serial, what text);
create or replace function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$
begin if not coalesce(c, false) then raise exception 'FEHLER: %', what; end if; insert into t_ok (what) values (what); end $$;

-- Testkonten (Geheimnisse ≥ 32 Zeichen, Hash wie autobahn_auth)
insert into autobahn_players (player, name, driver_id, secret_hash, best, stats) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'TestA', '91000001', encode(sha256(convert_to('A-geheim-A-geheim-A-geheim-A-geheim', 'UTF8')), 'hex'), 12000, '{"gbest": 3000}'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'TestB', '92000002', encode(sha256(convert_to('B-geheim-B-geheim-B-geheim-B-geheim', 'UTF8')), 'hex'), 9000, '{}'),
  ('cccccccc-0000-4000-8000-000000000003', 'TestC', '93000003', encode(sha256(convert_to('C-geheim-C-geheim-C-geheim-C-geheim', 'UTF8')), 'hex'), 500, '{}');
\set A '''aaaaaaaa-0000-4000-8000-000000000001'''
\set B '''bbbbbbbb-0000-4000-8000-000000000002'''
\set C '''cccccccc-0000-4000-8000-000000000003'''
\set SA '''A-geheim-A-geheim-A-geheim-A-geheim'''
\set SB '''B-geheim-B-geheim-B-geheim-B-geheim'''
\set SC '''C-geheim-C-geheim-C-geheim-C-geheim'''
\set K '''tokyo_bay|t1|gt3rs-serie|v1|r1'''

-- Freundschaft A <-> B über die bestehenden Funktionen
select pg_temp.ok((autobahn_friend_add(:A, :SA, '#92000002') ->> 'ok')::boolean, 'A fragt B an');
select pg_temp.ok((autobahn_friend_add(:B, :SB, '91000001') ->> 'accepted')::boolean, 'B nimmt durch Gegenanfrage an');
select pg_temp.ok(autobahn_friend_add(:A, :SA, '#91000001') ->> 'err' = 'selbst', 'eigene ID wird abgelehnt');
select pg_temp.ok(autobahn_friend_add(:A, :SA, '#92000002') ->> 'err' = 'schon', 'doppelte Anfrage wird abgelehnt');

-- Bestzeiten: Prüfung der Werte
select pg_temp.ok(autobahn_tt_submit(:A, 'falsch-falsch-falsch-falsch-falsch!', :K, 84102, array[19181,37154,53859,69463,84102]) ->> 'err' = 'auth', 'falsches Geheimnis');
select pg_temp.ok(autobahn_tt_submit(:A, :SA, :K, 84102, array[19181,37154,53859,69463,84200]) ->> 'err' = 'splits', 'Endzeit passt nicht zu den Zwischenzeiten');
select pg_temp.ok(autobahn_tt_submit(:A, :SA, :K, 84102, array[41000,50000,60000,70000,84102]) ->> 'err' = 'splits', 'Tor 1 nach Ablauf der Uhr');
select pg_temp.ok(autobahn_tt_submit(:A, :SA, :K, 15000, array[3000,6000,9000,12000,15000]) ->> 'err' = 'zeit', 'unmögliche Zeit');
select pg_temp.ok((autobahn_tt_submit(:A, :SA, :K, 84102, array[19181,37154,53859,69463,84102]) ->> 'improved')::boolean, 'A speichert Bestzeit');
select pg_temp.ok(not (autobahn_tt_submit(:A, :SA, :K, 85000, array[19181,37154,53859,69463,85000]) ->> 'improved')::boolean, 'langsamere Zeit ersetzt nichts');
select pg_temp.ok((autobahn_tt_submit(:B, :SB, :K, 86500, array[20000,38000,55000,71000,86500]) ->> 'ok')::boolean, 'B speichert Bestzeit');

-- Vergleich
select pg_temp.ok((autobahn_friend_compare(:A, :SA, '92000002') -> 'friend' -> 'tt' ->> 'tokyo_bay|t1|gt3rs-serie|v1|r1')::int = 86500, 'A sieht Bestzeit von B');
select pg_temp.ok((autobahn_friend_compare(:B, :SB, '91000001') -> 'friend' ->> 'gbest')::int = 3000, 'B sieht Geisterfahrer-Rekord von A');
select pg_temp.ok(autobahn_friend_compare(:C, :SC, '91000001') ->> 'err' = 'keinfreund', 'C (kein Freund) bekommt keinen Vergleich');

-- Geist: nur zur eigenen Bestzeit, nur an Freunde
select pg_temp.ok(autobahn_ghost_publish(:A, :SA, :K, 80000, repeat('x', 100), array['92000002']) ->> 'err' = 'keinebestzeit', 'Geist muss zur gespeicherten Bestzeit passen');
select pg_temp.ok((autobahn_ghost_publish(:A, :SA, :K, 84102, repeat('x', 100), array['92000002', '93000003']) ->> 'shared')::int = 1, 'Freigabe nur an Freund B, nicht an C');
select pg_temp.ok(jsonb_array_length(autobahn_ghost_list(:B, :SB, :K)) = 1, 'B sieht den Geist');
select pg_temp.ok(jsonb_array_length(autobahn_ghost_list(:B, :SB, 'alpenpass|t1|gt3rs-serie|v1|r1')) = 0, 'nur kompatible Konfiguration');
select pg_temp.ok(jsonb_array_length(autobahn_ghost_list(:C, :SC, :K)) = 0, 'C sieht keinen Geist');
select pg_temp.ok((autobahn_ghost_get(:B, :SB, (select id from autobahn_ghosts where owner = :A)) ->> 'ok')::boolean, 'B lädt den Geist');
select pg_temp.ok(jsonb_array_length(autobahn_ghost_inbox(:B, :SB)) = 1, 'Postfach von B zeigt die Fahrt');
select pg_temp.ok(jsonb_array_length(autobahn_ghost_inbox(:C, :SC)) = 0, 'Postfach von C bleibt leer');
select pg_temp.ok(jsonb_array_length(autobahn_tt_friends(:A, :SA, :K)) = 2, 'Freunde-Zeiten: A und B');
select pg_temp.ok(jsonb_array_length(autobahn_tt_friends(:C, :SC, :K)) = 0, 'C sieht keine Freunde-Zeiten');
select pg_temp.ok((autobahn_tt_board(:K) -> 0 ->> 'time')::int = 84102 and (autobahn_tt_board(:K) -> 0) ? 'name' and not ((autobahn_tt_board(:K) -> 0) ? 'player'), 'öffentliche Zeitrennen-Liste: schnellste zuerst, ohne Konto-ID');
select pg_temp.ok(jsonb_array_length(autobahn_friends_board(:A, :SA)) = 2 and jsonb_array_length(autobahn_friends_board(:C, :SC)) = 1, 'Freunde-Bestenliste: A mit B, C nur allein');
select pg_temp.ok(autobahn_ghost_get(:C, :SC, (select id from autobahn_ghosts where owner = :A)) ->> 'err' = 'keinzugriff', 'C darf den Geist nicht laden');
select pg_temp.ok(autobahn_ghost_get(:C, 'falsch-falsch-falsch-falsch-falsch!', (select id from autobahn_ghosts where owner = :A)) ->> 'err' = 'auth', 'ohne gültiges Geheimnis kein Zugriff');
select pg_temp.ok((select count(*) from autobahn_ghosts g where g.data ~ 'TestA|91000001|geheim') = 0, 'keine Kontodaten in der Aufzeichnung');

-- Freundschaft beendet: Zugriff sofort weg
select autobahn_friend_set(:B, :SB, '91000001', 'remove');
select pg_temp.ok(jsonb_array_length(autobahn_ghost_list(:B, :SB, :K)) = 0 and jsonb_array_length(autobahn_ghost_inbox(:B, :SB)) = 0, 'nach Entfernen der Freundschaft kein Geist mehr');
select pg_temp.ok(autobahn_ghost_get(:B, :SB, (select id from autobahn_ghosts where owner = :A)) ->> 'err' = 'keinzugriff', 'nach Entfernen kein Laden mehr');
-- Widerruf und Löschen
select pg_temp.ok((autobahn_ghost_revoke(:A, :SA, :K) ->> 'deleted')::int = 1, 'A löscht den Geist');
select pg_temp.ok(not exists (select 1 from autobahn_ghost_share), 'Freigaben mitgelöscht');

-- direkter Tabellenzugriff ist für Clients gesperrt
select pg_temp.ok(not has_table_privilege('anon', 'autobahn_ghosts', 'select') and not has_table_privilege('anon', 'autobahn_tt_best', 'insert'), 'Tabellen nur über Funktionen');
select pg_temp.ok(not has_function_privilege('anon', 'autobahn_me(uuid, text)', 'execute'), 'Hilfsfunktion nicht öffentlich');

select count(*) || ' Prüfungen bestanden' as ergebnis from t_ok;
rollback;
