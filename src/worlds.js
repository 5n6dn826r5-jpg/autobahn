// Streckenwelten: je ein Profil für Gelände, Vegetation, Farben, Bauwerke, Licht, Schilder und Horizont.
// Geländefarben sind Faktoren auf die Bodentextur (Gras bzw. neutrale Körnung), Baumfarben Faktoren auf die Kronen.
// kits: welche Bauteile die Welt nutzt (nur diese werden geladen).
// moods: Abweichungen von den Grundstimmungen in weather.js; cycle: Tageszeitverlauf über die Strecke (Meter).
// Gespeichert wird nur die ID (save.world); unbekannte IDs fallen auf „autobahn“ zurück.

export const WORLD_IDS = ['autobahn', 'alpenpass', 'tokyo_bay', 'duenenring', 'red_canyon'];

const DAY_CYCLE = [[0, 'tag'], [2800, 'tag'], [3600, 'daemmerung'], [4400, 'nacht'], [7600, 'nacht'], [8400, 'daemmerung'], [9200, 'tag'], [12000, 'tag']];

export const WORLDS = {
  autobahn: {
    id: 'autobahn', title: 'Autobahn', region: 'Deutschland', landmarks: 'Waldbrücken und Windräder', seed: 101,
    terrain: { type: 'rolling', sectionM: 520, cutH: 7.5, fillH: 2.2, hillH: 26 },
    groundTex: 'grass',
    ground: [0.92, 1.0, 0.9],
    fields: [[1.55, 1.18, 0.55], [0.85, 1.12, 0.7], [1.35, 1.05, 0.75]],   // Raps/Getreide, sattes Grün, abgeerntet
    path: [1.9, 1.35, 1.25], paths: 1,
    kits: ['forest', 'median', 'overpass', 'turbines'],
    forest: { forestM: 300, forestCut: 0.46, forestTrees: 58, sparseTrees: 10, conifer: 0.58,
      spruceTint: [1, 1, 1], leafTints: [[0.78, 0.84, 0.72], [0.66, 0.78, 0.64], [0.95, 0.9, 0.62], [0.72, 0.88, 0.8]] },
    bridgeChance: 0.085, medianBush: 0.35, turbineChance: 0.16,
    horizon: { kind: 'hills', minH: 2, maxH: 40, low: [0.2, 0.28, 0.22], high: [0.36, 0.45, 0.5], haze: 0.5 },
    cycle: DAY_CYCLE, idleMood: 'tag', rainChance: 0.35,
    signColor: '#0B4E93',
  },

  alpenpass: {
    id: 'alpenpass', title: 'Alpenpass', region: 'Schweiz', landmarks: 'Bergsee und Viadukte', seed: 211,
    terrain: { type: 'alpine', cutH: 20, hillH: 70, lakeM: 1300, valleyM: 1700, lakeY: -17 },
    groundTex: 'grass',
    ground: [0.95, 1.06, 0.82],
    fields: [[1.12, 1.15, 0.78], [0.9, 1.1, 0.78], [1.05, 1.02, 0.8]],
    path: [1.5, 1.35, 1.2], paths: 0.4,
    rock: { col: [0.47, 0.46, 0.44], col2: [0.29, 0.29, 0.31], from: 0.2, to: 0.42, strata: 0.55 },
    kits: ['forest', 'deck', 'gallery', 'water'],
    forest: { forestM: 260, forestCut: 0.34, forestTrees: 62, sparseTrees: 16, conifer: 0.93, maxSlope: 0.9,
      spruceTint: [0.85, 0.92, 0.9], leafTints: [[0.7, 0.86, 0.66], [0.62, 0.78, 0.6]] },
    deck: { pillarEvery: 42, slab: 0x9c9890 },
    water: { y: -17, color: 0x2ab3ad, side: -1 },
    horizon: { kind: 'alps', height: 165 },
    moods: {
      tag: { zenith: 0x1b58b4, mid: 0x6ea4dc, horizon: 0xd8e6f0, sunDir: [-0.5, 0.62, -0.6], sunLight: 0xfff0dc, sunCol: 0xfff0d0, sunI: 3.1,
        hemiSky: 0xbcd2ec, hemiGround: 0x41503a, fog: 0xc4d6e6, fogNear: 190, fogFar: 580, cloud: 0.55 },
    },
    cycle: [[0, 'tag'], [3600, 'tag'], [4400, 'daemmerung'], [5200, 'nacht'], [7400, 'nacht'], [8200, 'daemmerung'], [9000, 'tag'], [12000, 'tag']],
    idleMood: 'tag', rainChance: 0.25,
    signColor: '#106b3c',
  },

  tokyo_bay: {
    id: 'tokyo_bay', title: 'Tokyo Bay', region: 'Japan', landmarks: 'Hochstrassen im Neonlicht', seed: 307,
    terrain: { type: 'city', groundY: -14, bayM: 900 },
    groundTex: 'plain',
    ground: [0.32, 0.33, 0.36],
    fields: [[0.3, 0.3, 0.33], [0.36, 0.35, 0.36], [0.28, 0.3, 0.34]],
    path: [0.5, 0.5, 0.52], paths: 0,
    kits: ['deck', 'buildings', 'barrier', 'lamps', 'crossing', 'tower', 'water', 'citylights'],
    deck: { pillarEvery: 30, slab: 0x6d7077, always: true },
    lamps: { every: 36, x: 'both', color: 0xffe6c0, pool: 1.0, height: 10 },
    water: { y: -14.4, color: 0x0b1628, side: -1 },
    horizon: { kind: 'tokyo', height: 120 },
    moods: {
      nacht: { zenith: 0x05060f, mid: 0x15112a, horizon: 0x5a3060, ground: 0x15131c, cloudCol: 0x2a2038, cloud: 0.9, stars: 0.15,
        sunLight: 0xb8b0ff, sunI: 0.45, hemiSky: 0x6b5d9e, hemiGround: 0x1c1720, hemiI: 0.48, envI: 0.32,
        fog: 0x2a1e38, fogNear: 70, fogFar: 380, exposure: 1.15 },
    },
    cycle: [[0, 'nacht'], [12000, 'nacht']],
    idleMood: 'nacht', rainChance: 0.75, idleRain: 0.65, startRain: 0.7,
    signColor: '#0f6b43',
  },

  duenenring: {
    id: 'duenenring', title: 'Dünenring', region: 'Emirate', landmarks: 'Sandrücken im Abendlicht', seed: 401,
    terrain: { type: 'dunes', duneH: 16, sectionM: 600 },
    groundTex: 'plain',
    ground: [0.98, 0.72, 0.46],
    fields: [[1.06, 0.8, 0.52], [0.92, 0.66, 0.42], [1.02, 0.76, 0.5]],
    path: [1.12, 0.92, 0.7], paths: 0,
    kits: ['palms', 'shrubs', 'lamps', 'median'],
    shrubs: { perChunk: 7, tints: [[0.55, 0.55, 0.32], [0.62, 0.56, 0.36], [0.48, 0.5, 0.3]] },
    lamps: { every: 48, x: 'right', color: 0xffcf8a, pool: 0.8, height: 11, curved: true },
    medianBush: 0.6,
    horizon: { kind: 'dubai', height: 110 },
    moods: {
      daemmerung: { zenith: 0x2a3d78, mid: 0xc98a66, horizon: 0xffb25e, ground: 0x4a3426, cloudCol: 0xffc290, cloud: 0.45, stars: 0.05,
        sunCol: 0xffd27a, sunGlow: 1.6, sunDir: [-0.32, 0.1, -0.94], sunLight: 0xffb478, sunI: 2.4,
        hemiSky: 0xd0a0a0, hemiGround: 0x6a4630, hemiI: 0.42, envI: 0.62, fog: 0xe3a676, fogNear: 140, fogFar: 560, exposure: 1.0, night: 0.3 },
      nacht: { horizon: 0x3a2a44, fog: 0x231d30, hemiGround: 0x2a2018 },
    },
    cycle: [[0, 'daemmerung'], [5200, 'daemmerung'], [6200, 'nacht'], [8600, 'nacht'], [9600, 'daemmerung'], [12000, 'daemmerung']],
    idleMood: 'daemmerung', rainChance: 0,
    signColor: '#0B4E93',
  },

  red_canyon: {
    id: 'red_canyon', title: 'Red Canyon', region: 'USA', landmarks: 'Sandstein und Stahlbrücken', seed: 503,
    terrain: { type: 'canyon', sectionM: 700, wallH: 30, dropM: 1100 },
    groundTex: 'plain',
    ground: [0.95, 0.44, 0.26],
    fields: [[1.0, 0.52, 0.32], [0.84, 0.4, 0.24], [1.02, 0.6, 0.4]],
    path: [1.0, 0.8, 0.6], paths: 0.3,
    rock: { col: [0.66, 0.24, 0.12], col2: [0.9, 0.5, 0.28], from: 0.24, to: 0.46, strata: 1 },
    kits: ['shrubs', 'mesas', 'archbridge'],
    shrubs: { perChunk: 16, tints: [[0.5, 0.56, 0.36], [0.62, 0.6, 0.4], [0.42, 0.5, 0.32]] },
    bridgeChance: 0.1,
    horizon: { kind: 'mesas', height: 95 },
    moods: {
      tag: { zenith: 0x1a5cb6, mid: 0x5d9fe0, horizon: 0xd6e4ee, sunDir: [-0.6, 0.55, -0.58], sunCol: 0xfff2da, sunLight: 0xffe8c8, sunI: 3.3,
        hemiSky: 0xb8d0ec, hemiGround: 0x7a4630, hemiI: 0.5, fog: 0xd9cbb8, fogNear: 200, fogFar: 600, cloud: 0.5 },
      daemmerung: { horizon: 0xff9a50, fog: 0xd8906a },
    },
    cycle: DAY_CYCLE, idleMood: 'tag', rainChance: 0.1,
    signColor: '#0f6b43',
  },
};

export function worldById(id) { return WORLDS[id] || WORLDS.autobahn; }
