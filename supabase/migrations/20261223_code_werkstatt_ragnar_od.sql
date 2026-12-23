-- Code-Werkstatt: Ragnar OVERDOSE Edition (jesko_od) einzeln erlauben. „Alle Autos“ enthält sie weiterhin nicht (Rivalen-Trophäe).
-- Ändert nur die Fahrzeugprüfung in autobahn_code_create; Rechte bleiben. Mehrfach ausführbar.
do $mig$
declare d text := pg_get_functiondef('public.autobahn_code_create'::regproc); n text;
begin
  if position('jesko_od' in d) > 0 then return; end if;
  n := replace(d, 'c <> all (cars_ok)', 'c <> all (cars_ok || array[''jesko_od''])');
  if n = d then raise exception 'Stelle in autobahn_code_create nicht gefunden'; end if;
  execute n;
end $mig$;
