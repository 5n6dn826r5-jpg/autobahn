-- HIGHWAY OVERDOSE – Showroom: „Ragnar OVERDOSE Edition“ (jesko_od) darf ausgestellt werden.
-- Einmal im Supabase-SQL-Editor ausführen. Ändert nur die Liste der erlaubten Autos, keine Daten.
create or replace function public.autobahn_showroom_car_ok(p_car text)
returns boolean language sql immutable as $$
  select p_car = any (array['golf','mx5','m3','rs6','gt3rs','e60','urus','gt63','gtr','hellcat','aventador','rs3','m3e46csl','r34','cls63','m4f82','m5f90','r8','f812','multipla','m3e30','c63w204','supra','g63','panamera','c8','chiron','jesko','manta','evo2','quattro','m3gtr','carreragt','gryaris','s15','m1e26','m2g87','rsq8','slsblack','f40','mcl750','sf90','revuelto','jesko_od']);
$$;
