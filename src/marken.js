// HIGHWAY OVERDOSE – Markenwelt: alle Hersteller, Performance-Abteilungen und Modellnamen an einer Stelle.
// Die internen Fahrzeug-IDs (golf, e60, …) bleiben unverändert – Spielstände, Käufe und Tuning hängen daran.
// Technische Daten stehen in garage.js (CARS), Preise und Freischaltungen in career.js (REGULAR, SPECIAL);
// career.js führt alles in VEHICLES zusammen (Name, Hersteller, Logo, Performance, Daten, Preis, Freischaltung).
//
// Neues Auto: hier in MODELS eintragen (ID → Hersteller, Modell, Performance-Abteilung oder null),
// dann wie bisher in career.js (Preis/Freischaltung) und – sobald das 3D-Modell fertig ist – in garage.js.

const A = 'assets/marken/';

/** Hersteller: Anzeigename, Herkunft, Emblem (256 px, Metall) und vereinfachtes Emblem (128 px) für kleine Anzeigen */
export const BRANDS = Object.fromEntries([
  ['kronwerk', 'Kronwerk', 'Deutschland'],
  ['falkenstein', 'Falkenstein', 'Deutschland'],
  ['vortex', 'Vortex', 'Deutschland'],
  ['westwerk', 'Westwerk', 'Deutschland'],
  ['weissler', 'Weissler', 'Deutschland'],
  ['torvelli', 'Torvelli', 'Italien'],
  ['rossanti', 'Rossanti', 'Italien'],
  ['kaizen', 'Kaizen', 'Japan'],
  ['takumi', 'Takumi', 'Japan'],
  ['outlaw', 'Outlaw', 'USA'],
  ['redford', 'Redford', 'USA'],
  ['beaumont', 'Beaumont', 'Frankreich'],
  ['nordheim', 'Nordheim', 'Schweden'],
  ['rheinwerk', 'Rheinwerk', 'Deutschland'],
  ['fiorelli', 'Fiorelli', 'Italien'],
  ['calder', 'Calder', 'England'],
].map(([key, name, land]) => [key, { key, name, land, logo: `${A}${key}/emblem.png`, logoSmall: `${A}${key}/emblem-klein.png` }]));

/** Performance-Abteilungen */
export const DIVISIONS = Object.fromEntries([
  ['krp', 'kronwerk', 'Kronwerk Racing Performance'],
  ['fsp', 'falkenstein', 'Falkenstein Sport Performance'],
  ['vrs', 'vortex', 'Vortex Racing Sport'],
  ['wsc', 'westwerk', 'Westwerk Sport Club'],
  ['krd', 'kaizen', 'Kaizen Racing Division'],
].map(([key, brand, name]) => [key, { key, brand, short: key.toUpperCase(), name, logo: `${A}performance/${key}.png` }]));

/** Fahrzeuge: ID → [Hersteller, Modell, Performance-Abteilung] */
export const MODELS = {
  // spielbar (3D-Modell vorhanden)
  golf: ['westwerk', 'Urban', null],
  mx5: ['takumi', 'Kaze', null],                 // älteres Spielerauto, nicht in der Markenliste – vorläufig bei Takumi
  m3: ['kronwerk', 'K3 Evolution', 'krp'],
  rs6: ['vortex', 'R6 Storm', 'vrs'],
  gt3rs: ['weissler', '9R Track', null],
  e60: ['kronwerk', 'K5 V10', 'krp'],
  urus: ['torvelli', 'Toro', null],
  gt63: ['falkenstein', 'Spectre GT', 'fsp'],
  gtr: ['kaizen', 'Shogun', 'krd'],
  hellcat: ['outlaw', 'Demon V8', null],
  aventador: ['torvelli', 'Diavolo', null],
  rs3: ['vortex', 'R3 Pulse', 'vrs'],
  m3e46csl: ['kronwerk', 'K3 Lightweight', 'krp'],
  r34: ['kaizen', 'Ronin', 'krd'],
  cls63: ['falkenstein', 'S8 Phantom', 'fsp'],
  m4f82: ['kronwerk', 'K4 Apex', 'krp'],
  m5f90: ['kronwerk', 'K5 Apex', 'krp'],
  r8: ['vortex', 'R10', 'vrs'],
  f812: ['rossanti', 'Furia V12', null],
  multipla: ['fiorelli', 'Famiglia', null],
  m3e30: ['kronwerk', 'K3 Heritage', 'krp'],
  // seit 16.12.2026 ebenfalls mit Blender-Modell spielbar
  c63w204: ['falkenstein', 'C8 Inferno', 'fsp'],
  supra: ['takumi', 'Dragon', null],
  g63: ['falkenstein', 'Titan V8', 'fsp'],
  panamera: ['weissler', 'Grand Tourer', null],
  c8: ['redford', 'Venom', null],
  chiron: ['beaumont', 'Royale', null],
  jesko: ['nordheim', 'Ragnar', null],
  jesko_od: ['nordheim', 'Ragnar OVERDOSE Edition', null],
  manta: ['rheinwerk', 'Cobra', null],
  evo2: ['falkenstein', '190 Legend', null],
  quattro: ['vortex', 'Rally 84', null],
  m3gtr: ['kronwerk', 'K3 Track Edition', 'krp'],
  carreragt: ['weissler', 'Legacy V10', null],
  // Saison 1 (17.12.2026)
  gryaris: ['takumi', 'Raijin GR4', null],
  s15: ['kaizen', 'Hayate S15', 'krd'],
  m1e26: ['kronwerk', 'K1 Legende', null],
  m2g87: ['kronwerk', 'K2 Furor', 'krp'],
  rsq8: ['vortex', 'Q8 Titan', 'vrs'],
  slsblack: ['falkenstein', 'Albatros Schwarzserie', 'fsp'],
  f40: ['rossanti', 'Incendio', null],
  mcl750: ['calder', 'Sabre 750', null],
  sf90: ['rossanti', 'Fulmine', null],
  revuelto: ['torvelli', 'Tempesta', null],
};

/** alles zu einem Fahrzeug: Hersteller, Modell, Logos (unbekannte IDs bekommen einen neutralen Namen) */
export function vehicleInfo(id) {
  const m = MODELS[id];
  if (!m) return { brand: null, brandName: '', model: String(id || '–'), name: String(id || '–'), logo: null, logoSmall: null, perf: null, perfLogo: null, perfName: null };
  const b = BRANDS[m[0]], p = m[2] ? DIVISIONS[m[2]] : null;
  return {
    brand: b.key, brandName: b.name, model: m[1], name: `${b.name} ${m[1]}`, logo: b.logo, logoSmall: b.logoSmall,
    perf: p ? p.short : null, perfLogo: p ? p.logo : null, perfName: p ? p.name : null,
  };
}

/** Anzeigename, z. B. „Kronwerk K5 V10“ */
export const fullName = (id) => vehicleInfo(id).name;
