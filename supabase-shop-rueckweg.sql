-- HIGHWAY OVERDOSE – Rückweg zur Shop-Fassung vom 19.12.2026 (Commit 835d756). Nur ausführen, wenn die neue Fassung Probleme macht.
-- Danach die beiden alten Dateien ausführen:  git show 835d756:supabase-shop.sql   und   git show 835d756:supabase-shop-katalog.sql
-- Ist die neue Server-Funktion shop-checkout schon deployt, zuerst die alte Fassung deployen, sonst schlagen Webbestellungen fehl.
-- Guthaben, Buchungen, Bestellungen und Gutschriften bleiben unverändert.
begin;
-- Fassung mit gesehenem Betrag entfernen, sonst wäre der Aufruf ohne Betrag nicht mehr eindeutig
drop function if exists public.autobahn_order_create_web(uuid, text, boolean, int);
delete from public.autobahn_shop_settings where key = 'katalog';          -- Kennung der Preisliste; die alte Fassung kennt sie nicht
commit;
