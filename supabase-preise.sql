-- ERZEUGT von tools/muenzpreise.mjs aus src/preise.js – nicht von Hand ändern.
-- HIGHWAY OVERDOSE – Preisprüfung für Münzkäufe (Katalogversion 2). NUR FÜR DIE TESTUMGEBUNG vorbereitet, nicht live ausgeführt.
-- Reihenfolge: nach supabase-muenzen.sql und supabase-shop.sql, zusammen mit supabase-shop-katalog.sql. Mehrfach ausführbar.
-- Rückweg: supabase-muenzen.sql und supabase-shop.sql erneut ausführen (Tabellen dürfen stehen bleiben). Guthaben und Besitz ändern sich nicht.
-- VORSCHLAG, noch nicht freigegeben: kit:diff 4600, kit:hood 6500
--
-- Einstellungen in autobahn_coin_settings ('katalog'):
--   version       neueste Preisliste auf dem Server
--   min           älteste noch angenommene Preisliste (offene Käufe älterer Spielversionen zählen mit ihrem damaligen Preis)
--   ohne_version  true = Buchungen alter Spielversionen ohne Kennung werden noch angenommen. Erst auf false stellen, wenn alle Apps aktualisiert sind.
begin;
create table if not exists public.autobahn_coin_prices (
  version int not null, item text not null, price bigint not null check (price > 0), primary key (version, item)
);
create table if not exists public.autobahn_coin_settings (key text primary key, value jsonb not null);
alter table public.autobahn_coin_prices enable row level security;     -- keine Richtlinien: nur über die Funktion
alter table public.autobahn_coin_settings enable row level security;
revoke all on public.autobahn_coin_prices, public.autobahn_coin_settings from anon, authenticated;

insert into public.autobahn_coin_prices (version, item, price) values
  (2, 'car:mx5', 1500),
  (2, 'car:rs3', 15500),
  (2, 'car:m3e46csl', 27000),
  (2, 'car:c63w204', 49000),
  (2, 'car:supra', 65000),
  (2, 'car:r34', 89000),
  (2, 'car:cls63', 115000),
  (2, 'car:e60', 155000),
  (2, 'car:hellcat', 175000),
  (2, 'car:m4f82', 195000),
  (2, 'car:rs6', 225000),
  (2, 'car:gtr', 260000),
  (2, 'car:m3', 285000),
  (2, 'car:g63', 310000),
  (2, 'car:panamera', 340000),
  (2, 'car:m5f90', 390000),
  (2, 'car:gt63', 440000),
  (2, 'car:c8', 475000),
  (2, 'car:urus', 520000),
  (2, 'car:r8', 585000),
  (2, 'car:gt3rs', 680000),
  (2, 'car:f812', 820000),
  (2, 'car:aventador', 1000000),
  (2, 'car:chiron', 1450000),
  (2, 'car:jesko', 1950000),
  (2, 'tune:golf:motor:1', 5500),
  (2, 'tune:golf:motor:2', 12000),
  (2, 'tune:golf:motor:3', 30000),
  (2, 'tune:golf:federung:1', 2200),
  (2, 'tune:golf:federung:2', 6000),
  (2, 'tune:golf:federung:3', 14500),
  (2, 'tune:golf:handling:1', 3300),
  (2, 'tune:golf:handling:2', 8400),
  (2, 'tune:golf:handling:3', 18000),
  (2, 'tune:golf:nitro:1', 4400),
  (2, 'tune:golf:nitro:2', 10800),
  (2, 'tune:golf:nitro:3', 24500),
  (2, 'tune:mx5:motor:1', 5500),
  (2, 'tune:mx5:motor:2', 12000),
  (2, 'tune:mx5:motor:3', 30000),
  (2, 'tune:mx5:federung:1', 2200),
  (2, 'tune:mx5:federung:2', 6000),
  (2, 'tune:mx5:federung:3', 14500),
  (2, 'tune:mx5:handling:1', 3300),
  (2, 'tune:mx5:handling:2', 8400),
  (2, 'tune:mx5:handling:3', 18000),
  (2, 'tune:mx5:nitro:1', 4400),
  (2, 'tune:mx5:nitro:2', 10800),
  (2, 'tune:mx5:nitro:3', 24500),
  (2, 'tune:m3:motor:1', 6900),
  (2, 'tune:m3:motor:2', 18000),
  (2, 'tune:m3:motor:3', 54000),
  (2, 'tune:m3:federung:1', 2800),
  (2, 'tune:m3:federung:2', 9000),
  (2, 'tune:m3:federung:3', 26100),
  (2, 'tune:m3:handling:1', 4100),
  (2, 'tune:m3:handling:2', 12600),
  (2, 'tune:m3:handling:3', 32400),
  (2, 'tune:m3:nitro:1', 5500),
  (2, 'tune:m3:nitro:2', 16200),
  (2, 'tune:m3:nitro:3', 44100),
  (2, 'tune:rs6:motor:1', 6900),
  (2, 'tune:rs6:motor:2', 18000),
  (2, 'tune:rs6:motor:3', 54000),
  (2, 'tune:rs6:federung:1', 2800),
  (2, 'tune:rs6:federung:2', 9000),
  (2, 'tune:rs6:federung:3', 26100),
  (2, 'tune:rs6:handling:1', 4100),
  (2, 'tune:rs6:handling:2', 12600),
  (2, 'tune:rs6:handling:3', 32400),
  (2, 'tune:rs6:nitro:1', 5500),
  (2, 'tune:rs6:nitro:2', 16200),
  (2, 'tune:rs6:nitro:3', 44100),
  (2, 'tune:gt3rs:motor:1', 7700),
  (2, 'tune:gt3rs:motor:2', 22800),
  (2, 'tune:gt3rs:motor:3', 72000),
  (2, 'tune:gt3rs:federung:1', 3100),
  (2, 'tune:gt3rs:federung:2', 11400),
  (2, 'tune:gt3rs:federung:3', 34800),
  (2, 'tune:gt3rs:handling:1', 4600),
  (2, 'tune:gt3rs:handling:2', 16000),
  (2, 'tune:gt3rs:handling:3', 43200),
  (2, 'tune:gt3rs:nitro:1', 6200),
  (2, 'tune:gt3rs:nitro:2', 20500),
  (2, 'tune:gt3rs:nitro:3', 58800),
  (2, 'tune:e60:motor:1', 6900),
  (2, 'tune:e60:motor:2', 18000),
  (2, 'tune:e60:motor:3', 54000),
  (2, 'tune:e60:federung:1', 2800),
  (2, 'tune:e60:federung:2', 9000),
  (2, 'tune:e60:federung:3', 26100),
  (2, 'tune:e60:handling:1', 4100),
  (2, 'tune:e60:handling:2', 12600),
  (2, 'tune:e60:handling:3', 32400),
  (2, 'tune:e60:nitro:1', 5500),
  (2, 'tune:e60:nitro:2', 16200),
  (2, 'tune:e60:nitro:3', 44100),
  (2, 'tune:urus:motor:1', 7700),
  (2, 'tune:urus:motor:2', 22800),
  (2, 'tune:urus:motor:3', 72000),
  (2, 'tune:urus:federung:1', 3100),
  (2, 'tune:urus:federung:2', 11400),
  (2, 'tune:urus:federung:3', 34800),
  (2, 'tune:urus:handling:1', 4600),
  (2, 'tune:urus:handling:2', 16000),
  (2, 'tune:urus:handling:3', 43200),
  (2, 'tune:urus:nitro:1', 6200),
  (2, 'tune:urus:nitro:2', 20500),
  (2, 'tune:urus:nitro:3', 58800),
  (2, 'tune:gt63:motor:1', 7700),
  (2, 'tune:gt63:motor:2', 22800),
  (2, 'tune:gt63:motor:3', 72000),
  (2, 'tune:gt63:federung:1', 3100),
  (2, 'tune:gt63:federung:2', 11400),
  (2, 'tune:gt63:federung:3', 34800),
  (2, 'tune:gt63:handling:1', 4600),
  (2, 'tune:gt63:handling:2', 16000),
  (2, 'tune:gt63:handling:3', 43200),
  (2, 'tune:gt63:nitro:1', 6200),
  (2, 'tune:gt63:nitro:2', 20500),
  (2, 'tune:gt63:nitro:3', 58800),
  (2, 'tune:gtr:motor:1', 6900),
  (2, 'tune:gtr:motor:2', 18000),
  (2, 'tune:gtr:motor:3', 54000),
  (2, 'tune:gtr:federung:1', 2800),
  (2, 'tune:gtr:federung:2', 9000),
  (2, 'tune:gtr:federung:3', 26100),
  (2, 'tune:gtr:handling:1', 4100),
  (2, 'tune:gtr:handling:2', 12600),
  (2, 'tune:gtr:handling:3', 32400),
  (2, 'tune:gtr:nitro:1', 5500),
  (2, 'tune:gtr:nitro:2', 16200),
  (2, 'tune:gtr:nitro:3', 44100),
  (2, 'tune:hellcat:motor:1', 6900),
  (2, 'tune:hellcat:motor:2', 18000),
  (2, 'tune:hellcat:motor:3', 54000),
  (2, 'tune:hellcat:federung:1', 2800),
  (2, 'tune:hellcat:federung:2', 9000),
  (2, 'tune:hellcat:federung:3', 26100),
  (2, 'tune:hellcat:handling:1', 4100),
  (2, 'tune:hellcat:handling:2', 12600),
  (2, 'tune:hellcat:handling:3', 32400),
  (2, 'tune:hellcat:nitro:1', 5500),
  (2, 'tune:hellcat:nitro:2', 16200),
  (2, 'tune:hellcat:nitro:3', 44100),
  (2, 'tune:aventador:motor:1', 8800),
  (2, 'tune:aventador:motor:2', 30000),
  (2, 'tune:aventador:motor:3', 105000),
  (2, 'tune:aventador:federung:1', 3500),
  (2, 'tune:aventador:federung:2', 15000),
  (2, 'tune:aventador:federung:3', 50800),
  (2, 'tune:aventador:handling:1', 5300),
  (2, 'tune:aventador:handling:2', 21000),
  (2, 'tune:aventador:handling:3', 63000),
  (2, 'tune:aventador:nitro:1', 7000),
  (2, 'tune:aventador:nitro:2', 27000),
  (2, 'tune:aventador:nitro:3', 85800),
  (2, 'tune:rs3:motor:1', 6100),
  (2, 'tune:rs3:motor:2', 14400),
  (2, 'tune:rs3:motor:3', 39600),
  (2, 'tune:rs3:federung:1', 2400),
  (2, 'tune:rs3:federung:2', 7200),
  (2, 'tune:rs3:federung:3', 19100),
  (2, 'tune:rs3:handling:1', 3600),
  (2, 'tune:rs3:handling:2', 10100),
  (2, 'tune:rs3:handling:3', 23800),
  (2, 'tune:rs3:nitro:1', 4800),
  (2, 'tune:rs3:nitro:2', 13000),
  (2, 'tune:rs3:nitro:3', 32300),
  (2, 'tune:m3e46csl:motor:1', 6100),
  (2, 'tune:m3e46csl:motor:2', 14400),
  (2, 'tune:m3e46csl:motor:3', 39600),
  (2, 'tune:m3e46csl:federung:1', 2400),
  (2, 'tune:m3e46csl:federung:2', 7200),
  (2, 'tune:m3e46csl:federung:3', 19100),
  (2, 'tune:m3e46csl:handling:1', 3600),
  (2, 'tune:m3e46csl:handling:2', 10100),
  (2, 'tune:m3e46csl:handling:3', 23800),
  (2, 'tune:m3e46csl:nitro:1', 4800),
  (2, 'tune:m3e46csl:nitro:2', 13000),
  (2, 'tune:m3e46csl:nitro:3', 32300),
  (2, 'tune:r34:motor:1', 6100),
  (2, 'tune:r34:motor:2', 14400),
  (2, 'tune:r34:motor:3', 39600),
  (2, 'tune:r34:federung:1', 2400),
  (2, 'tune:r34:federung:2', 7200),
  (2, 'tune:r34:federung:3', 19100),
  (2, 'tune:r34:handling:1', 3600),
  (2, 'tune:r34:handling:2', 10100),
  (2, 'tune:r34:handling:3', 23800),
  (2, 'tune:r34:nitro:1', 4800),
  (2, 'tune:r34:nitro:2', 13000),
  (2, 'tune:r34:nitro:3', 32300),
  (2, 'tune:cls63:motor:1', 6900),
  (2, 'tune:cls63:motor:2', 18000),
  (2, 'tune:cls63:motor:3', 54000),
  (2, 'tune:cls63:federung:1', 2800),
  (2, 'tune:cls63:federung:2', 9000),
  (2, 'tune:cls63:federung:3', 26100),
  (2, 'tune:cls63:handling:1', 4100),
  (2, 'tune:cls63:handling:2', 12600),
  (2, 'tune:cls63:handling:3', 32400),
  (2, 'tune:cls63:nitro:1', 5500),
  (2, 'tune:cls63:nitro:2', 16200),
  (2, 'tune:cls63:nitro:3', 44100),
  (2, 'tune:m4f82:motor:1', 6900),
  (2, 'tune:m4f82:motor:2', 18000),
  (2, 'tune:m4f82:motor:3', 54000),
  (2, 'tune:m4f82:federung:1', 2800),
  (2, 'tune:m4f82:federung:2', 9000),
  (2, 'tune:m4f82:federung:3', 26100),
  (2, 'tune:m4f82:handling:1', 4100),
  (2, 'tune:m4f82:handling:2', 12600),
  (2, 'tune:m4f82:handling:3', 32400),
  (2, 'tune:m4f82:nitro:1', 5500),
  (2, 'tune:m4f82:nitro:2', 16200),
  (2, 'tune:m4f82:nitro:3', 44100),
  (2, 'tune:m5f90:motor:1', 7700),
  (2, 'tune:m5f90:motor:2', 22800),
  (2, 'tune:m5f90:motor:3', 72000),
  (2, 'tune:m5f90:federung:1', 3100),
  (2, 'tune:m5f90:federung:2', 11400),
  (2, 'tune:m5f90:federung:3', 34800),
  (2, 'tune:m5f90:handling:1', 4600),
  (2, 'tune:m5f90:handling:2', 16000),
  (2, 'tune:m5f90:handling:3', 43200),
  (2, 'tune:m5f90:nitro:1', 6200),
  (2, 'tune:m5f90:nitro:2', 20500),
  (2, 'tune:m5f90:nitro:3', 58800),
  (2, 'tune:r8:motor:1', 7700),
  (2, 'tune:r8:motor:2', 22800),
  (2, 'tune:r8:motor:3', 72000),
  (2, 'tune:r8:federung:1', 3100),
  (2, 'tune:r8:federung:2', 11400),
  (2, 'tune:r8:federung:3', 34800),
  (2, 'tune:r8:handling:1', 4600),
  (2, 'tune:r8:handling:2', 16000),
  (2, 'tune:r8:handling:3', 43200),
  (2, 'tune:r8:nitro:1', 6200),
  (2, 'tune:r8:nitro:2', 20500),
  (2, 'tune:r8:nitro:3', 58800),
  (2, 'tune:f812:motor:1', 7700),
  (2, 'tune:f812:motor:2', 22800),
  (2, 'tune:f812:motor:3', 72000),
  (2, 'tune:f812:federung:1', 3100),
  (2, 'tune:f812:federung:2', 11400),
  (2, 'tune:f812:federung:3', 34800),
  (2, 'tune:f812:handling:1', 4600),
  (2, 'tune:f812:handling:2', 16000),
  (2, 'tune:f812:handling:3', 43200),
  (2, 'tune:f812:nitro:1', 6200),
  (2, 'tune:f812:nitro:2', 20500),
  (2, 'tune:f812:nitro:3', 58800),
  (2, 'tune:multipla:motor:1', 5500),
  (2, 'tune:multipla:motor:2', 12000),
  (2, 'tune:multipla:motor:3', 30000),
  (2, 'tune:multipla:federung:1', 2200),
  (2, 'tune:multipla:federung:2', 6000),
  (2, 'tune:multipla:federung:3', 14500),
  (2, 'tune:multipla:handling:1', 3300),
  (2, 'tune:multipla:handling:2', 8400),
  (2, 'tune:multipla:handling:3', 18000),
  (2, 'tune:multipla:nitro:1', 4400),
  (2, 'tune:multipla:nitro:2', 10800),
  (2, 'tune:multipla:nitro:3', 24500),
  (2, 'tune:m3e30:motor:1', 5500),
  (2, 'tune:m3e30:motor:2', 12000),
  (2, 'tune:m3e30:motor:3', 30000),
  (2, 'tune:m3e30:federung:1', 2200),
  (2, 'tune:m3e30:federung:2', 6000),
  (2, 'tune:m3e30:federung:3', 14500),
  (2, 'tune:m3e30:handling:1', 3300),
  (2, 'tune:m3e30:handling:2', 8400),
  (2, 'tune:m3e30:handling:3', 18000),
  (2, 'tune:m3e30:nitro:1', 4400),
  (2, 'tune:m3e30:nitro:2', 10800),
  (2, 'tune:m3e30:nitro:3', 24500),
  (2, 'tune:c63w204:motor:1', 6100),
  (2, 'tune:c63w204:motor:2', 14400),
  (2, 'tune:c63w204:motor:3', 39600),
  (2, 'tune:c63w204:federung:1', 2400),
  (2, 'tune:c63w204:federung:2', 7200),
  (2, 'tune:c63w204:federung:3', 19100),
  (2, 'tune:c63w204:handling:1', 3600),
  (2, 'tune:c63w204:handling:2', 10100),
  (2, 'tune:c63w204:handling:3', 23800),
  (2, 'tune:c63w204:nitro:1', 4800),
  (2, 'tune:c63w204:nitro:2', 13000),
  (2, 'tune:c63w204:nitro:3', 32300),
  (2, 'tune:supra:motor:1', 6100),
  (2, 'tune:supra:motor:2', 14400),
  (2, 'tune:supra:motor:3', 39600),
  (2, 'tune:supra:federung:1', 2400),
  (2, 'tune:supra:federung:2', 7200),
  (2, 'tune:supra:federung:3', 19100),
  (2, 'tune:supra:handling:1', 3600),
  (2, 'tune:supra:handling:2', 10100),
  (2, 'tune:supra:handling:3', 23800),
  (2, 'tune:supra:nitro:1', 4800),
  (2, 'tune:supra:nitro:2', 13000),
  (2, 'tune:supra:nitro:3', 32300),
  (2, 'tune:g63:motor:1', 6900),
  (2, 'tune:g63:motor:2', 18000),
  (2, 'tune:g63:motor:3', 54000),
  (2, 'tune:g63:federung:1', 2800),
  (2, 'tune:g63:federung:2', 9000),
  (2, 'tune:g63:federung:3', 26100),
  (2, 'tune:g63:handling:1', 4100),
  (2, 'tune:g63:handling:2', 12600),
  (2, 'tune:g63:handling:3', 32400),
  (2, 'tune:g63:nitro:1', 5500),
  (2, 'tune:g63:nitro:2', 16200),
  (2, 'tune:g63:nitro:3', 44100),
  (2, 'tune:panamera:motor:1', 6900),
  (2, 'tune:panamera:motor:2', 18000),
  (2, 'tune:panamera:motor:3', 54000),
  (2, 'tune:panamera:federung:1', 2800),
  (2, 'tune:panamera:federung:2', 9000),
  (2, 'tune:panamera:federung:3', 26100),
  (2, 'tune:panamera:handling:1', 4100),
  (2, 'tune:panamera:handling:2', 12600),
  (2, 'tune:panamera:handling:3', 32400),
  (2, 'tune:panamera:nitro:1', 5500),
  (2, 'tune:panamera:nitro:2', 16200),
  (2, 'tune:panamera:nitro:3', 44100),
  (2, 'tune:c8:motor:1', 7700),
  (2, 'tune:c8:motor:2', 22800),
  (2, 'tune:c8:motor:3', 72000),
  (2, 'tune:c8:federung:1', 3100),
  (2, 'tune:c8:federung:2', 11400),
  (2, 'tune:c8:federung:3', 34800),
  (2, 'tune:c8:handling:1', 4600),
  (2, 'tune:c8:handling:2', 16000),
  (2, 'tune:c8:handling:3', 43200),
  (2, 'tune:c8:nitro:1', 6200),
  (2, 'tune:c8:nitro:2', 20500),
  (2, 'tune:c8:nitro:3', 58800),
  (2, 'tune:chiron:motor:1', 8800),
  (2, 'tune:chiron:motor:2', 30000),
  (2, 'tune:chiron:motor:3', 105000),
  (2, 'tune:chiron:federung:1', 3500),
  (2, 'tune:chiron:federung:2', 15000),
  (2, 'tune:chiron:federung:3', 50800),
  (2, 'tune:chiron:handling:1', 5300),
  (2, 'tune:chiron:handling:2', 21000),
  (2, 'tune:chiron:handling:3', 63000),
  (2, 'tune:chiron:nitro:1', 7000),
  (2, 'tune:chiron:nitro:2', 27000),
  (2, 'tune:chiron:nitro:3', 85800),
  (2, 'tune:jesko_od:motor:1', 8800),
  (2, 'tune:jesko_od:motor:2', 30000),
  (2, 'tune:jesko_od:motor:3', 105000),
  (2, 'tune:jesko_od:federung:1', 3500),
  (2, 'tune:jesko_od:federung:2', 15000),
  (2, 'tune:jesko_od:federung:3', 50800),
  (2, 'tune:jesko_od:handling:1', 5300),
  (2, 'tune:jesko_od:handling:2', 21000),
  (2, 'tune:jesko_od:handling:3', 63000),
  (2, 'tune:jesko_od:nitro:1', 7000),
  (2, 'tune:jesko_od:nitro:2', 27000),
  (2, 'tune:jesko_od:nitro:3', 85800),
  (2, 'tune:jesko:motor:1', 8800),
  (2, 'tune:jesko:motor:2', 30000),
  (2, 'tune:jesko:motor:3', 105000),
  (2, 'tune:jesko:federung:1', 3500),
  (2, 'tune:jesko:federung:2', 15000),
  (2, 'tune:jesko:federung:3', 50800),
  (2, 'tune:jesko:handling:1', 5300),
  (2, 'tune:jesko:handling:2', 21000),
  (2, 'tune:jesko:handling:3', 63000),
  (2, 'tune:jesko:nitro:1', 7000),
  (2, 'tune:jesko:nitro:2', 27000),
  (2, 'tune:jesko:nitro:3', 85800),
  (2, 'tune:manta:motor:1', 5500),
  (2, 'tune:manta:motor:2', 12000),
  (2, 'tune:manta:motor:3', 30000),
  (2, 'tune:manta:federung:1', 2200),
  (2, 'tune:manta:federung:2', 6000),
  (2, 'tune:manta:federung:3', 14500),
  (2, 'tune:manta:handling:1', 3300),
  (2, 'tune:manta:handling:2', 8400),
  (2, 'tune:manta:handling:3', 18000),
  (2, 'tune:manta:nitro:1', 4400),
  (2, 'tune:manta:nitro:2', 10800),
  (2, 'tune:manta:nitro:3', 24500),
  (2, 'tune:evo2:motor:1', 5500),
  (2, 'tune:evo2:motor:2', 12000),
  (2, 'tune:evo2:motor:3', 30000),
  (2, 'tune:evo2:federung:1', 2200),
  (2, 'tune:evo2:federung:2', 6000),
  (2, 'tune:evo2:federung:3', 14500),
  (2, 'tune:evo2:handling:1', 3300),
  (2, 'tune:evo2:handling:2', 8400),
  (2, 'tune:evo2:handling:3', 18000),
  (2, 'tune:evo2:nitro:1', 4400),
  (2, 'tune:evo2:nitro:2', 10800),
  (2, 'tune:evo2:nitro:3', 24500),
  (2, 'tune:quattro:motor:1', 6100),
  (2, 'tune:quattro:motor:2', 14400),
  (2, 'tune:quattro:motor:3', 39600),
  (2, 'tune:quattro:federung:1', 2400),
  (2, 'tune:quattro:federung:2', 7200),
  (2, 'tune:quattro:federung:3', 19100),
  (2, 'tune:quattro:handling:1', 3600),
  (2, 'tune:quattro:handling:2', 10100),
  (2, 'tune:quattro:handling:3', 23800),
  (2, 'tune:quattro:nitro:1', 4800),
  (2, 'tune:quattro:nitro:2', 13000),
  (2, 'tune:quattro:nitro:3', 32300),
  (2, 'tune:m3gtr:motor:1', 6900),
  (2, 'tune:m3gtr:motor:2', 18000),
  (2, 'tune:m3gtr:motor:3', 54000),
  (2, 'tune:m3gtr:federung:1', 2800),
  (2, 'tune:m3gtr:federung:2', 9000),
  (2, 'tune:m3gtr:federung:3', 26100),
  (2, 'tune:m3gtr:handling:1', 4100),
  (2, 'tune:m3gtr:handling:2', 12600),
  (2, 'tune:m3gtr:handling:3', 32400),
  (2, 'tune:m3gtr:nitro:1', 5500),
  (2, 'tune:m3gtr:nitro:2', 16200),
  (2, 'tune:m3gtr:nitro:3', 44100),
  (2, 'tune:carreragt:motor:1', 7700),
  (2, 'tune:carreragt:motor:2', 22800),
  (2, 'tune:carreragt:motor:3', 72000),
  (2, 'tune:carreragt:federung:1', 3100),
  (2, 'tune:carreragt:federung:2', 11400),
  (2, 'tune:carreragt:federung:3', 34800),
  (2, 'tune:carreragt:handling:1', 4600),
  (2, 'tune:carreragt:handling:2', 16000),
  (2, 'tune:carreragt:handling:3', 43200),
  (2, 'tune:carreragt:nitro:1', 6200),
  (2, 'tune:carreragt:nitro:2', 20500),
  (2, 'tune:carreragt:nitro:3', 58800),
  (2, 'tune:gryaris:motor:1', 6100),
  (2, 'tune:gryaris:motor:2', 14400),
  (2, 'tune:gryaris:motor:3', 39600),
  (2, 'tune:gryaris:federung:1', 2400),
  (2, 'tune:gryaris:federung:2', 7200),
  (2, 'tune:gryaris:federung:3', 19100),
  (2, 'tune:gryaris:handling:1', 3600),
  (2, 'tune:gryaris:handling:2', 10100),
  (2, 'tune:gryaris:handling:3', 23800),
  (2, 'tune:gryaris:nitro:1', 4800),
  (2, 'tune:gryaris:nitro:2', 13000),
  (2, 'tune:gryaris:nitro:3', 32300),
  (2, 'tune:s15:motor:1', 6100),
  (2, 'tune:s15:motor:2', 14400),
  (2, 'tune:s15:motor:3', 39600),
  (2, 'tune:s15:federung:1', 2400),
  (2, 'tune:s15:federung:2', 7200),
  (2, 'tune:s15:federung:3', 19100),
  (2, 'tune:s15:handling:1', 3600),
  (2, 'tune:s15:handling:2', 10100),
  (2, 'tune:s15:handling:3', 23800),
  (2, 'tune:s15:nitro:1', 4800),
  (2, 'tune:s15:nitro:2', 13000),
  (2, 'tune:s15:nitro:3', 32300),
  (2, 'tune:m1e26:motor:1', 6100),
  (2, 'tune:m1e26:motor:2', 14400),
  (2, 'tune:m1e26:motor:3', 39600),
  (2, 'tune:m1e26:federung:1', 2400),
  (2, 'tune:m1e26:federung:2', 7200),
  (2, 'tune:m1e26:federung:3', 19100),
  (2, 'tune:m1e26:handling:1', 3600),
  (2, 'tune:m1e26:handling:2', 10100),
  (2, 'tune:m1e26:handling:3', 23800),
  (2, 'tune:m1e26:nitro:1', 4800),
  (2, 'tune:m1e26:nitro:2', 13000),
  (2, 'tune:m1e26:nitro:3', 32300),
  (2, 'tune:m2g87:motor:1', 6900),
  (2, 'tune:m2g87:motor:2', 18000),
  (2, 'tune:m2g87:motor:3', 54000),
  (2, 'tune:m2g87:federung:1', 2800),
  (2, 'tune:m2g87:federung:2', 9000),
  (2, 'tune:m2g87:federung:3', 26100),
  (2, 'tune:m2g87:handling:1', 4100),
  (2, 'tune:m2g87:handling:2', 12600),
  (2, 'tune:m2g87:handling:3', 32400),
  (2, 'tune:m2g87:nitro:1', 5500),
  (2, 'tune:m2g87:nitro:2', 16200),
  (2, 'tune:m2g87:nitro:3', 44100),
  (2, 'tune:rsq8:motor:1', 6900),
  (2, 'tune:rsq8:motor:2', 18000),
  (2, 'tune:rsq8:motor:3', 54000),
  (2, 'tune:rsq8:federung:1', 2800),
  (2, 'tune:rsq8:federung:2', 9000),
  (2, 'tune:rsq8:federung:3', 26100),
  (2, 'tune:rsq8:handling:1', 4100),
  (2, 'tune:rsq8:handling:2', 12600),
  (2, 'tune:rsq8:handling:3', 32400),
  (2, 'tune:rsq8:nitro:1', 5500),
  (2, 'tune:rsq8:nitro:2', 16200),
  (2, 'tune:rsq8:nitro:3', 44100),
  (2, 'tune:slsblack:motor:1', 7700),
  (2, 'tune:slsblack:motor:2', 22800),
  (2, 'tune:slsblack:motor:3', 72000),
  (2, 'tune:slsblack:federung:1', 3100),
  (2, 'tune:slsblack:federung:2', 11400),
  (2, 'tune:slsblack:federung:3', 34800),
  (2, 'tune:slsblack:handling:1', 4600),
  (2, 'tune:slsblack:handling:2', 16000),
  (2, 'tune:slsblack:handling:3', 43200),
  (2, 'tune:slsblack:nitro:1', 6200),
  (2, 'tune:slsblack:nitro:2', 20500),
  (2, 'tune:slsblack:nitro:3', 58800),
  (2, 'tune:f40:motor:1', 7700),
  (2, 'tune:f40:motor:2', 22800),
  (2, 'tune:f40:motor:3', 72000),
  (2, 'tune:f40:federung:1', 3100),
  (2, 'tune:f40:federung:2', 11400),
  (2, 'tune:f40:federung:3', 34800),
  (2, 'tune:f40:handling:1', 4600),
  (2, 'tune:f40:handling:2', 16000),
  (2, 'tune:f40:handling:3', 43200),
  (2, 'tune:f40:nitro:1', 6200),
  (2, 'tune:f40:nitro:2', 20500),
  (2, 'tune:f40:nitro:3', 58800),
  (2, 'tune:mcl750:motor:1', 7700),
  (2, 'tune:mcl750:motor:2', 22800),
  (2, 'tune:mcl750:motor:3', 72000),
  (2, 'tune:mcl750:federung:1', 3100),
  (2, 'tune:mcl750:federung:2', 11400),
  (2, 'tune:mcl750:federung:3', 34800),
  (2, 'tune:mcl750:handling:1', 4600),
  (2, 'tune:mcl750:handling:2', 16000),
  (2, 'tune:mcl750:handling:3', 43200),
  (2, 'tune:mcl750:nitro:1', 6200),
  (2, 'tune:mcl750:nitro:2', 20500),
  (2, 'tune:mcl750:nitro:3', 58800),
  (2, 'tune:sf90:motor:1', 8800),
  (2, 'tune:sf90:motor:2', 30000),
  (2, 'tune:sf90:motor:3', 105000),
  (2, 'tune:sf90:federung:1', 3500),
  (2, 'tune:sf90:federung:2', 15000),
  (2, 'tune:sf90:federung:3', 50800),
  (2, 'tune:sf90:handling:1', 5300),
  (2, 'tune:sf90:handling:2', 21000),
  (2, 'tune:sf90:handling:3', 63000),
  (2, 'tune:sf90:nitro:1', 7000),
  (2, 'tune:sf90:nitro:2', 27000),
  (2, 'tune:sf90:nitro:3', 85800),
  (2, 'tune:revuelto:motor:1', 8800),
  (2, 'tune:revuelto:motor:2', 30000),
  (2, 'tune:revuelto:motor:3', 105000),
  (2, 'tune:revuelto:federung:1', 3500),
  (2, 'tune:revuelto:federung:2', 15000),
  (2, 'tune:revuelto:federung:3', 50800),
  (2, 'tune:revuelto:handling:1', 5300),
  (2, 'tune:revuelto:handling:2', 21000),
  (2, 'tune:revuelto:handling:3', 63000),
  (2, 'tune:revuelto:nitro:1', 7000),
  (2, 'tune:revuelto:nitro:2', 27000),
  (2, 'tune:revuelto:nitro:3', 85800),
  (2, 'optik:lack', 2200),
  (2, 'optik:felgen', 4200),
  (2, 'optik:boost', 12000),
  (2, 'optik:unterboden', 6000),
  (2, 'optik:tint:leicht', 1400),
  (2, 'optik:tint:mittel', 1400),
  (2, 'optik:tint:limo', 1400),
  (2, 'kit:lip', 3800),
  (2, 'kit:skirts', 4600),
  (2, 'kit:wing', 6500),
  (2, 'kit:wide', 14000),
  (2, 'kit:diff', 4600),
  (2, 'kit:hood', 6500),
  (2, 'nitro:1', 160),
  (2, 'nitro:5', 700),
  (2, 'plate:0', 8000),
  (2, 'plate:1', 16000),
  (2, 'plate:2', 24000),
  (2, 'plate:3', 32000),
  (2, 'plate:4', 40000)
on conflict (version, item) do update set price = excluded.price;
insert into public.autobahn_coin_settings (key, value) values ('katalog', '{"version": 2, "min": 1, "ohne_version": true}')
on conflict (key) do update set value = public.autobahn_coin_settings.value || jsonb_build_object('version', 2);

-- Preis einer Kennung: genau, sonst ohne das Auto am Ende (Optik, Anbauteile); Kennzeichen ab der fünften Änderung gleich
create or replace function public.autobahn_coin_price(p_ref text, p_version int)
returns bigint language sql stable security definer set search_path = public as $$
  select price from autobahn_coin_prices where version = p_version and item = case
    when p_ref ~ '^plate:[0-9]{1,6}$' then 'plate:' || least(split_part(p_ref, ':', 2)::int, 4)
    when p_ref ~ '^(optik|kit):' then regexp_replace(p_ref, ':[a-z0-9_]+$', '')
    else p_ref end
$$;
revoke all on function public.autobahn_coin_price(text, int) from public, anon, authenticated;

create or replace function public.autobahn_coins_sync(p_player uuid, p_secret text, p_local bigint default 0, p_ops jsonb default '[]'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  c_rate    constant int := 15000;          -- Münzen je Minute Fahrzeit (Jesko im Vollausbau schafft ehrlich über 11.000)
  c_boost   constant int := 2;              -- Battle-Pass-Münzboost
  c_vorrat  constant double precision := 240;
  c_migrate constant bigint := 500000;
  c_max_ops constant int := 200;            -- je Aufruf
  w     public.autobahn_coin_wallets;
  o     jsonb;
  k     text;
  r     text;
  amt   bigint;
  opid  uuid;
  ok    bigint;
  x     bigint;
  err   text;
  mins  double precision;
  det   jsonb;
  res   jsonb := '[]'::jsonb;
  n     int := 0;
  uid   uuid := auth.uid();
  kv    int;                                -- Katalogversion der Buchung
  kset  jsonb := coalesce((select value from public.autobahn_coin_settings where key = 'katalog'), '{}'::jsonb);
  day0  timestamptz := date_trunc('day', now() at time zone 'Europe/Berlin') at time zone 'Europe/Berlin';
begin
  if p_player is null or not public.autobahn_auth(p_player, p_secret) then return jsonb_build_object('ok', false, 'err', 'auth'); end if;
  if not exists (select 1 from public.autobahn_players where player = p_player) then return jsonb_build_object('ok', false, 'err', 'profil'); end if;
  if jsonb_typeof(coalesce(p_ops, '[]'::jsonb)) <> 'array' then return jsonb_build_object('ok', false, 'err', 'ops'); end if;

  insert into public.autobahn_coin_wallets (player) values (p_player) on conflict (player) do nothing;
  select * into w from public.autobahn_coin_wallets where player = p_player for update;

  -- einmalige Übernahme des bisherigen Stands (gekappt)
  if not w.migrated then
    w.balance := greatest(0, least(coalesce(p_local, 0), c_migrate));
    w.migrated := true;
    insert into public.autobahn_coin_ledger (player, op, kind, asked, delta, balance)
    values (p_player, gen_random_uuid(), 'migration', greatest(0, coalesce(p_local, 0)), w.balance, w.balance);
  end if;

  -- Fahrzeit-Vorrat: wächst mit der echten Zeit, höchstens c_vorrat Minuten
  w.run_min := least(c_vorrat, w.run_min + greatest(0, extract(epoch from (now() - w.run_at))) / 60.0);
  w.run_at := now();

  for o in select value from jsonb_array_elements(coalesce(p_ops, '[]'::jsonb)) loop
    n := n + 1;
    exit when n > c_max_ops;
    err := null; ok := 0; det := '{}'::jsonb;
    begin
      opid := (o ->> 'op')::uuid;
      amt := floor(least(greatest(coalesce((o ->> 'n')::numeric, 0), 0), 100000000))::bigint;
      mins := least(greatest(coalesce((o -> 'm' ->> 't')::double precision, 0), 0), 7200) / 60.0;
    exception when others then
      opid := null;
    end;
    k := o ->> 'k';
    r := left(o ->> 'ref', 120);
    if opid is null or k is null then
      res := res || jsonb_build_object('op', o ->> 'op', 'ok', false, 'err', 'bad');
      continue;
    end if;
    -- dieselbe Buchung kommt nie zweimal durch (z. B. nach Verbindungsabbruch erneut geschickt)
    select delta, (detail ->> 'err') into x, err from public.autobahn_coin_ledger where op = opid and player = p_player;
    if found then
      res := res || (jsonb_build_object('op', opid, 'ok', err is null, 'd', x, 'dup', true) || (case when err is null then '{}'::jsonb else jsonb_build_object('err', err) end));
      continue;
    end if;
    if exists (select 1 from public.autobahn_coin_ledger where op = opid) then
      res := res || jsonb_build_object('op', opid, 'ok', false, 'err', 'bad');
      continue;
    end if;

    case k
      when 'run' then
        mins := least(mins, w.run_min);
        ok := least(amt, floor(mins * c_rate * (case when (o -> 'm' ->> 'b') = 'true' then c_boost else 1 end)))::bigint;
        w.run_min := w.run_min - mins;
        det := jsonb_build_object('min', round(mins::numeric, 2), 'b', (o -> 'm' ->> 'b') = 'true');
      when 'ad_double' then
        select delta into x from public.autobahn_coin_ledger where player = p_player and kind = 'run' and op::text = r;
        if not found then err := 'ref';
        elsif exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'ad_double' and ref = r and delta > 0) then err := 'used';
        elsif (select count(*) from public.autobahn_coin_ledger where player = p_player and kind = 'ad_double' and delta > 0 and created_at >= day0) >= 50 then err := 'day';
        else ok := least(amt, x); end if;
      when 'ad_free' then
        if (select count(*) from public.autobahn_coin_ledger where player = p_player and kind = 'ad_free' and delta > 0 and created_at >= day0) >= 3 then err := 'day';
        else ok := least(amt, 1000); end if;
      when 'ad_wheel' then
        if (select count(*) from public.autobahn_coin_ledger where player = p_player and kind = 'ad_wheel' and delta > 0 and created_at >= day0) >= 1 then err := 'day';
        else ok := least(amt, 5000); end if;
      when 'pass' then
        ok := least(amt, 50000, greatest(0, 400000 - (select coalesce(sum(delta), 0) from public.autobahn_coin_ledger where player = p_player and kind = 'pass' and created_at >= day0)));
      when 'mission' then
        ok := least(amt, 7500, greatest(0, 15000 - (select coalesce(sum(delta), 0) from public.autobahn_coin_ledger where player = p_player and kind = 'mission' and created_at >= day0)));
      when 'daily' then
        if exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'daily' and delta > 0 and created_at >= day0) then err := 'used';
        else ok := least(amt, 1000); end if;
      when 'rival' then
        ok := least(amt, 50000, greatest(0, 200000 - (select coalesce(sum(delta), 0) from public.autobahn_coin_ledger where player = p_player and kind = 'rival' and created_at >= day0)));
      when 'tutorial' then
        if exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'tutorial' and delta > 0) then err := 'used';
        else ok := least(amt, 2500); end if;
      when 'code' then
        select coalesce((rewards ->> 'coins')::bigint, 0) into x from public.autobahn_redemptions where tx::text = r and player = p_player;
        if not found then err := 'ref';
        elsif exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'code' and ref = r and delta > 0) then err := 'used';
        else ok := least(amt, x); end if;
      when 'grant' then
        if uid is null then err := 'konto';
        else
          select amount into x from public.autobahn_grants where id::text = r and user_id = uid and kind = 'coins';
          if not found then err := 'ref';
          elsif exists (select 1 from public.autobahn_coin_ledger where kind = 'grant' and ref = r and delta > 0) then err := 'used';
          else ok := least(amt, x); end if;
        end if;
      when 'admin' then
        if public.autobahn_is_admin() then ok := amt; else err := 'admin'; end if;
      when 'admin_zero' then
        if public.autobahn_is_admin() then ok := -w.balance; else err := 'admin'; end if;
      when 'spend' then
        -- Preis prüfen: Buchungen tragen Kennung (ref) und Katalogversion (m.v). Versionen ab „min“ gelten mit ihrem eigenen Preis
        -- (offline gekauft, später abgeglichen). Eine dem Server noch unbekannte neuere Version zahlt mindestens den zuletzt bekannten Preis.
        kv := case when (o -> 'm' ->> 'v') ~ '^[0-9]{1,6}$' then (o -> 'm' ->> 'v')::int end;
        x := public.autobahn_coin_price(r, least(kv, coalesce((kset ->> 'version')::int, 0)));
        if amt <= 0 then err := 'bad';
        elsif kv is null and coalesce((kset ->> 'ohne_version')::boolean, true) = false then err := 'preis';
        elsif kv < coalesce((kset ->> 'min')::int, 1) then err := 'preis';
        elsif kv <= coalesce((kset ->> 'version')::int, 0) and x is distinct from amt then err := 'preis';
        elsif kv > coalesce((kset ->> 'version')::int, 0) and amt < x then err := 'preis';
        elsif w.balance < amt then err := 'funds';
        else ok := -amt; det := jsonb_strip_nulls(jsonb_build_object('v', kv)); end if;
      when 'refund' then
        -- Erstattung gibt es im Spiel nur, wenn das Speichern eines neuen Kennzeichens scheitert
        select -delta into x from public.autobahn_coin_ledger where player = p_player and kind = 'spend' and op::text = r and delta < 0
          and (ref = 'kennzeichen' or ref like 'plate:%') and created_at > now() - interval '7 days';
        if not found then err := 'ref';
        elsif exists (select 1 from public.autobahn_coin_ledger where player = p_player and kind = 'refund' and ref = r and delta > 0) then err := 'used';
        else ok := least(amt, x); end if;
      else
        err := 'kind';
    end case;

    if err is not null then
      res := res || jsonb_build_object('op', opid, 'ok', false, 'err', err);
      -- ohne Anmeldung (Diamanten-Tausch): nicht festhalten, das Spiel versucht es später mit Konto erneut
      if err <> 'konto' then
        insert into public.autobahn_coin_ledger (player, op, kind, ref, asked, delta, balance, detail)
        values (p_player, opid, k, r, greatest(amt, 0), 0, w.balance, jsonb_build_object('err', err));
      end if;
      continue;
    end if;
    w.balance := greatest(0, w.balance + ok);
    insert into public.autobahn_coin_ledger (player, op, kind, ref, asked, delta, balance, detail)
    values (p_player, opid, k, r, amt, ok, w.balance, det);
    res := res || jsonb_build_object('op', opid, 'ok', true, 'd', ok);
  end loop;

  update public.autobahn_coin_wallets
     set balance = w.balance, run_min = w.run_min, run_at = w.run_at, migrated = w.migrated, updated_at = now()
   where player = p_player;
  return jsonb_build_object('ok', true, 'balance', w.balance, 'res', res, 'more', n > c_max_ops,
    'kat_min', coalesce((kset ->> 'min')::int, 1));
end $$;

create or replace function public.autobahn_shop_catalog()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'version', coalesce((select (value ->> 'version')::int from autobahn_shop_settings where key = 'katalog'), 1),
    'currency', 'EUR',
    'sales', coalesce((select value from autobahn_shop_settings where key = 'sales'), '{}'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'name', name, 'diamonds', diamonds,
        'app_price_cents', app_price_cents, 'web_price_cents', web_price_cents, 'dia_price', dia_price,
        'apple', apple_product_id, 'google', google_product_id) order by sort) from autobahn_shop_items where active), '[]'::jsonb),
    'exchange', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'diamonds', diamonds, 'coins', coins) order by sort)
        from autobahn_shop_exchange where active), '[]'::jsonb),
    'skip', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'tiers', tiers, 'diamonds', diamonds) order by sort)
        from autobahn_shop_skip where active), '[]'::jsonb),
    'season', autobahn_shop_season(),
    'tiers', autobahn_pass_tiers())
$$;
commit;
