// Streckenwelten: je ein Profil für Gelände, Vegetation, Farben, Bauwerke und Horizont.
// Farben der Geländeecken sind Faktoren auf die Grastextur (1 = Textur unverändert), Baumfarben Faktoren auf die Kronen.
// Gespeichert wird nur die ID (save.world); unbekannte IDs fallen auf „autobahn“ zurück.

export const WORLD_IDS = ['autobahn', 'alpenpass', 'tokyo_bay', 'duenenring', 'red_canyon'];

export const WORLDS = {
  autobahn: {
    id: 'autobahn', title: 'Autobahn', region: 'Deutschland', seed: 101,
    terrain: { sectionM: 520, cutH: 7.5, fillH: 2.2, hillH: 26 },
    ground: [0.92, 1.0, 0.9],
    fields: [[1.55, 1.18, 0.55], [0.85, 1.12, 0.7], [1.35, 1.05, 0.75]],   // Raps/Getreide, sattes Grün, abgeerntet
    path: [1.9, 1.35, 1.25], paths: 1,
    forestM: 300, forestCut: 0.46, forestTrees: 58, sparseTrees: 10, conifer: 0.58,
    leafTints: [[0.78, 0.84, 0.72], [0.66, 0.78, 0.64], [0.95, 0.9, 0.62], [0.72, 0.88, 0.8]],
    bridgeChance: 0.085, medianBush: 0.35, turbineChance: 0.16,
    horizon: { minH: 2, maxH: 40, low: [0.2, 0.28, 0.22], high: [0.36, 0.45, 0.5], haze: 0.5 },
  },
};

export function worldById(id) { return WORLDS[id] || WORLDS.autobahn; }
