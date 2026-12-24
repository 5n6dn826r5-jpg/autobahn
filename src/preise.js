// HIGHWAY OVERDOSE – alle Münzpreise an EINER Stelle (Diamanten und Euro: shop/katalog.json).
// Diese Datei importiert nichts, damit jeder Baustein sie lesen kann.
//
// Regeln (tests/preise.test.mjs prüft sie gegen die eingefrorene Basis docs/remaster/preisbasis.json):
//  · Kennungen nie ändern. Jede Preisänderung erhöht KATALOG_VERSION.
//  · Jeder Kaufpreis liegt über dem Preis der Basis. Verglichen wird immer gegen dieselbe Basis, nie gegen den letzten Stand.
//  · Gekauftes bleibt gekauft, Gratisinhalte bleiben gratis (Preis 0 steht nur beim Startauto).

export const KATALOG_VERSION = 2;          // 1 = Stand 21.12.2026 (Basis) · 2 = Preisrevision 22.12.2026

/** Autos: Münzen. Kilometer-Freischaltung steht in career.js und ist unverändert.
 *  Einstieg +29 bis +50 %, Mittelklasse +44 bis +90 %, Spitze bis +160 %: Ab der Mitte zählt damit wieder der Preis, nicht nur die Strecke. */
export const AUTO_PREIS = {
  golf: 0,
  mx5: 1500, rs3: 15500, m3e46csl: 27000, c63w204: 49000, supra: 65000, r34: 89000,
  cls63: 115000, e60: 155000, hellcat: 175000, m4f82: 195000, rs6: 225000, gtr: 260000, m3: 285000, g63: 310000, panamera: 340000,
  m5f90: 390000, gt63: 440000, c8: 475000, urus: 520000, r8: 585000, gt3rs: 680000, f812: 820000,
  aventador: 1000000, chiron: 1450000, jesko: 1950000,
};

/** Fahrzeugklasse für Tuningpreise: Ein Hypercar kostet im Ausbau mehr als ein Golf (vorher für alle gleich) */
export const KLASSEN = ['', 'Einstieg', 'Sport', 'Oberklasse', 'Supersport', 'Hypercar'];
const KLASSE = {
  golf: 1, mx5: 1, multipla: 1, manta: 1, m3e30: 1, evo2: 1,
  rs3: 2, m3e46csl: 2, c63w204: 2, supra: 2, r34: 2, quattro: 2, gryaris: 2, s15: 2, m1e26: 2,
  cls63: 3, e60: 3, hellcat: 3, m4f82: 3, rs6: 3, gtr: 3, m3: 3, g63: 3, panamera: 3, m2g87: 3, rsq8: 3, m3gtr: 3,
  m5f90: 4, gt63: 4, c8: 4, urus: 4, r8: 4, gt3rs: 4, f812: 4, slsblack: 4, f40: 4, mcl750: 4, carreragt: 4,
  aventador: 5, chiron: 5, jesko: 5, jesko_od: 5, sf90: 5, revuelto: 5,
};
export const klasseVon = (key) => KLASSE[key] || 3;

// Grundpreise der Stufen I–III (Klasse Einstieg) und Aufschlag je Klasse: Stufe I moderat, Stufe III deutlich
const TUNING_BASIS = { motor: [5500, 12000, 30000], federung: [2200, 6000, 14500], handling: [3300, 8400, 18000], nitro: [4400, 10800, 24500] };
const TUNING_FAKTOR = [null, [1, 1, 1], [1.1, 1.2, 1.32], [1.25, 1.5, 1.8], [1.4, 1.9, 2.4], [1.6, 2.5, 3.5]];
/** Preis einer Tuningstufe (1–3) für ein bestimmtes Auto */
export const tuningPreis = (key, bereich, stufe) => Math.round(TUNING_BASIS[bereich][stufe - 1] * TUNING_FAKTOR[klasseVon(key)][stufe - 1] / 100) * 100;
export const TUNING_BEREICHE = Object.keys(TUNING_BASIS);
/** voller Ausbau (alle Bereiche, alle Stufen) */
export const vollausbauPreis = (key) => TUNING_BEREICHE.reduce((a, b) => a + [1, 2, 3].reduce((s, n) => s + tuningPreis(key, b, n), 0), 0);

/** Optik je Auto */
export const OPTIK_PREIS = { lack: 2200, felgen: 4200, boost: 12000, tint: 1400, unterboden: 6000 };
/** Anbauteile je Auto (ein Kauf schaltet alle Varianten und Oberflächen des Teils frei) */
export const KIT_PREIS = { lip: 3800, skirts: 4600, wing: 6500, wide: 14000, diff: 4600, hood: 6500 };
/** VORSCHLAG, NOCH NICHT FREIGEGEBEN: neue Teile ohne Preis in der Basis. Vor der Veröffentlichung bestätigen und den Server-Katalog
 *  (supabase-preise.sql) einspielen, sonst lehnt der Server diese Käufe ab. Nach der Freigabe Liste leeren. */
export const PREIS_VORSCHLAG = ['kit:diff', 'kit:hood'];
/** Nitro-Kanister: einzeln und 5er-Pack (Pack günstiger als 5 einzelne, teurer als 4) */
export const NITRO_PREIS = { einzeln: 160, pack: 5, packPreis: 700 };
/** Wunschkennzeichen ändern: n = bisher bezahlte Änderungen (die Ersteinrichtung bleibt gratis) */
export const kennzeichenPreis = (n) => Math.min((Math.max(0, n | 0) + 1) * 8000, 40000);

/** Preis einer Münz-Position über ihre stabile Kennung; undefined = unbekannt.
 *  car:<auto> · tune:<auto>:<bereich>:<1-3> · optik:<lack|felgen|boost|unterboden>:<auto> · optik:tint:<ton>:<auto> · kit:<teil>:<auto> · nitro:<1|5> · plate:<n> */
export function preisVon(id) {
  const [art, a, b, c] = String(id).split(':');
  if (art === 'car') return AUTO_PREIS[a];
  if (art === 'tune') return TUNING_BASIS[b] && c >= 1 && c <= 3 ? tuningPreis(a, b, +c) : undefined;
  if (art === 'optik') return a === 'tint' ? OPTIK_PREIS.tint : OPTIK_PREIS[a];
  if (art === 'kit') return KIT_PREIS[a];
  if (art === 'nitro') return a === '1' ? NITRO_PREIS.einzeln : a === String(NITRO_PREIS.pack) ? NITRO_PREIS.packPreis : undefined;
  if (art === 'plate') return kennzeichenPreis(+a);
  return undefined;
}
