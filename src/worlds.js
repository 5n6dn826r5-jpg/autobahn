// Streckenwelten: je ein Profil für Gelände, Vegetation, Farben, Bauwerke, Licht, Schilder und Horizont.
// Geländefarben sind Faktoren auf die Bodentextur (Gras bzw. neutrale Körnung), Baumfarben Faktoren auf die Kronen.
// kits: welche Bauteile die Welt nutzt (nur diese werden geladen).
// moods: Abweichungen von den Grundstimmungen in weather.js; cycle: Tageszeitverlauf über die Strecke (Meter).
// Gespeichert wird nur die ID (save.world); unbekannte IDs fallen auf „autobahn“ zurück.

import { t } from './i18n.js?v=20261231012229';

export const WORLD_IDS = ['autobahn', 'alpenpass', 'tokyo_bay', 'duenenring', 'red_canyon'];

const DAY_CYCLE = [[0, 'tag'], [2800, 'tag'], [3600, 'daemmerung'], [4400, 'nacht'], [7600, 'nacht'], [8400, 'daemmerung'], [9200, 'tag'], [12000, 'tag']];

export const WORLDS = {
  autobahn: {
    id: 'autobahn', get title() { return t('world.autobahn.title'); }, get region() { return t('world.autobahn.region'); }, get landmarks() { return t('world.autobahn.landmarks'); }, seed: 101,
    terrain: { type: 'rolling', sectionM: 520, cutH: 7.5, fillH: 2.2, hillH: 26 },
    groundTex: 'grass',
    ground: [0.92, 1.0, 0.9],
    fields: [[1.55, 1.18, 0.55], [0.85, 1.12, 0.7], [1.35, 1.05, 0.75]],   // Raps/Getreide, sattes Grün, abgeerntet
    path: [1.9, 1.35, 1.25], paths: 1,
    kits: ['forest', 'gras', 'median', 'overpass', 'turbines', 'kreuz'],
    forest: { forestM: 300, forestCut: 0.4, conifer: 0.55, nadel: ['fichte1', 'fichte2', 'tanne'], laub: ['buche', 'eiche', 'birke'] },
    bridgeChance: 0.19, median: { chance: 0.42, sorten: ['busch1', 'busch2'], h: 1.0 }, turbineChance: 0.16,
    horizon: { kind: 'hills', minH: 2, maxH: 40, low: [0.2, 0.28, 0.22], high: [0.36, 0.45, 0.5], haze: 0.5 },
    cycle: DAY_CYCLE, idleMood: 'tag', rainChance: 0.35,
    look: { asphalt: [0.98, 1.0, 1.02], dust: [0.33, 0.32, 0.27, 0.22], mitte: 'gras', mitteCol: [0.86, 0.9, 0.78], saum: [0.62, 0.6, 0.55], env: { col: [0.09, 0.13, 0.06], h: 0.3 } },
    saum: [0.72, 0.7, 0.63], signColor: '#0B4E93',
  },

  alpenpass: {
    id: 'alpenpass', get title() { return t('world.alpenpass.title'); }, get region() { return t('world.alpenpass.region'); }, get landmarks() { return t('world.alpenpass.landmarks'); }, seed: 211,
    terrain: { type: 'alpine', fein: true, cutH: 20, hillH: 70 },
    groundTex: 'grass',
    ground: [0.95, 1.06, 0.82],
    fields: [[1.12, 1.15, 0.78], [0.9, 1.1, 0.78], [1.05, 1.02, 0.8]],
    path: [1.5, 1.35, 1.2], paths: 0.4,
    rock: { col: [0.5, 0.485, 0.455], col2: [0.27, 0.27, 0.285], from: 0.2, to: 0.42, strata: 0.55, art: 'berg' },
    kits: ['forest', 'gras', 'deck', 'gallery', 'water', 'viadukt', 'fels'],
    fels: { n: 13, oben: [0.3, 0.36, 0.16] },
    forest: { forestM: 260, forestCut: 0.34, conifer: 0.92, maxSlope: 0.95, nadel: ['fichte1', 'fichte2', 'tanne', 'laerche'], laub: ['birke'] },
    deck: { pillarEvery: 42, slab: 0x9c9890 },
    water: { y: -6.5, color: 0x0f7f86, flach: [0.13, 0.52, 0.47], side: -1 },
    horizon: { kind: 'alps', height: 165, yaw: 0.78, schwenk: 0.24 },
    moods: {
      tag: { zenith: 0x1b58b4, mid: 0x6ea4dc, horizon: 0xd8e6f0, sunDir: [-0.5, 0.62, -0.6], sunLight: 0xffeace, sunCol: 0xfff0d0, sunI: 3.7,
        hemiSky: 0xd0d8e0, hemiGround: 0x66705a, hemiI: 1.05, envI: 0.68, fog: 0xa2bac2, fogNear: 290, fogFar: 640, cloud: 0.55 },
    },
    cycle: [[0, 'tag'], [3600, 'tag'], [4400, 'daemmerung'], [5200, 'nacht'], [7400, 'nacht'], [8200, 'daemmerung'], [9000, 'tag'], [12000, 'tag']],
    idleMood: 'tag', rainChance: 0.25,
    look: { asphalt: [1.0, 1.03, 1.08], dust: [0.42, 0.42, 0.4, 0.28], mitte: 'gras', mitteCol: [0.86, 0.94, 0.72], saum: [0.74, 0.74, 0.73], env: { col: [0.12, 0.17, 0.17], h: 0.46 } },
    saum: [0.85, 0.84, 0.8], signColor: '#106b3c',
  },

  tokyo_bay: {
    id: 'tokyo_bay', get title() { return t('world.tokyo_bay.title'); }, get region() { return t('world.tokyo_bay.region'); }, get landmarks() { return t('world.tokyo_bay.landmarks'); }, seed: 307,
    terrain: { type: 'city', groundY: -14, bayM: 900 },
    groundTex: 'plain',
    ground: [0.32, 0.33, 0.36],
    fields: [[0.3, 0.3, 0.33], [0.36, 0.35, 0.36], [0.28, 0.3, 0.34]],
    path: [0.5, 0.5, 0.52], paths: 0,
    kits: ['deck', 'buildings', 'barrier', 'lamps', 'crossing', 'tower', 'water', 'citylights', 'ebene2'],
    deck: { pillarEvery: 30, slab: 0x6d7077, always: true },
    lamps: { every: 36, x: 'both', color: 0xffe6c0, pool: 1.0, height: 10 },
    water: { y: -14.4, color: 0x0b1628, flach: [0.02, 0.04, 0.07], side: -1 },
    horizon: { kind: 'tokyo', height: 120, yaw: -0.98 },
    moods: {
      nacht: { zenith: 0x05060f, mid: 0x15112a, horizon: 0x5a3060, ground: 0x15131c, cloudCol: 0x2a2038, cloud: 0.9, stars: 0.15,
        sunLight: 0xb8b0ff, sunI: 0.9, hemiSky: 0x9184c4, hemiGround: 0x4a3d56, hemiI: 2.6, envI: 1.2,
        fog: 0x2f2144, fogNear: 130, fogFar: 640, exposure: 1.5 },
    },
    cycle: [[0, 'nacht'], [12000, 'nacht']],
    idleMood: 'nacht', rainChance: 0.75, idleRain: 0.65, startRain: 0.7,
    nassLicht: 0.13, nassFahrlicht: 0.5,      // Lichtstreifen auf nasser Straße: viele Laternen und Neon hintereinander, voll überstrahlen sie die Autos
    look: { asphalt: [0.8, 0.8, 0.86], dust: [0.2, 0.2, 0.22, 0.06], mitte: 'beton', mitteCol: [0.42, 0.43, 0.46], rail: 'beton', pfosten: 'jp', saum: [0.4, 0.41, 0.44], env: { col: [0.13, 0.08, 0.2], h: 0.42, neon: true } },
    signColor: '#0f6b43',
  },

  duenenring: {
    id: 'duenenring', get title() { return t('world.duenenring.title'); }, get region() { return t('world.duenenring.region'); }, get landmarks() { return t('world.duenenring.landmarks'); }, seed: 401,
    terrain: { type: 'dunes', duneH: 16, sectionM: 600 },
    groundTex: 'plain',
    ground: [0.98, 0.72, 0.46],
    fields: [[1.06, 0.8, 0.52], [0.92, 0.66, 0.42], [1.02, 0.76, 0.5]],
    path: [1.12, 0.92, 0.7], paths: 0,
    kits: ['palms', 'shrubs', 'gras', 'lamps', 'median', 'flimmern'],
    shrubs: { perChunk: 9, sorten: ['busch1', 'busch1', 'busch2', 'gras1', 'gras1'] },
    gras: { n: 22, sorten: ['gras1'], h: 0.8 },
    lamps: { every: 48, x: 'right', color: 0xffcf8a, pool: 0.8, height: 11, curved: true },
    median: { chance: 0.62, sorten: ['busch2', 'busch2', 'gras1'], h: 1.0 },
    horizon: { kind: 'dubai', height: 110, yaw: -1.26 },
    moods: {
      daemmerung: { zenith: 0x2a3d78, mid: 0xc98a66, horizon: 0xffb25e, ground: 0x4a3426, cloudCol: 0xffc290, cloud: 0.45, stars: 0.05,
        sunCol: 0xffd27a, sunGlow: 1.6, sunDir: [-0.32, 0.1, -0.94], sunLight: 0xffb478, sunI: 2.4,
        hemiSky: 0xd0a0a0, hemiGround: 0x6a4630, hemiI: 0.42, envI: 0.62, fog: 0xe3a676, fogNear: 140, fogFar: 560, exposure: 1.0, night: 0.3 },
      nacht: { horizon: 0x3a2a44, fog: 0x231d30, hemiGround: 0x2a2018 },
    },
    cycle: [[0, 'daemmerung'], [5200, 'daemmerung'], [6200, 'nacht'], [8600, 'nacht'], [9600, 'daemmerung'], [12000, 'daemmerung']],
    idleMood: 'daemmerung', rainChance: 0,
    look: { asphalt: [1.1, 1.0, 0.88], dust: [0.66, 0.47, 0.29, 0.95], mitte: 'sand', mitteCol: [0.92, 0.66, 0.42], saum: [0.86, 0.68, 0.48], env: { col: [0.42, 0.26, 0.14], h: 0.12 } },
    saum: [1.05, 0.8, 0.54], saumB: 1.6, signColor: '#0B4E93',
  },

  red_canyon: {
    id: 'red_canyon', get title() { return t('world.red_canyon.title'); }, get region() { return t('world.red_canyon.region'); }, get landmarks() { return t('world.red_canyon.landmarks'); }, seed: 503,
    terrain: { type: 'canyon', fein: true, sectionM: 700, wallH: 30, dropM: 1100 },
    groundTex: 'plain',
    ground: [0.95, 0.44, 0.26],
    fields: [[1.0, 0.52, 0.32], [0.84, 0.4, 0.24], [1.02, 0.6, 0.4]],
    path: [1.0, 0.8, 0.6], paths: 0.3,
    rock: { col: [0.66, 0.24, 0.12], col2: [0.9, 0.5, 0.28], from: 0.24, to: 0.46, strata: 1, art: 'sand' },
    kits: ['shrubs', 'gras', 'mesas', 'archbridge', 'fels'],
    fels: { n: 11, oben: [0.62, 0.3, 0.18], lose: 0.22 },
    shrubs: { perChunk: 22, sorten: ['busch1', 'busch2', 'busch2', 'gras1', 'wacholder', 'busch1', 'gras1', 'kiefer'] },
    gras: { n: 26, sorten: ['gras1'], h: 0.85 },
    bridgeChance: 0.1,
    horizon: { kind: 'mesas', height: 130, yaw: 0.6, schwenk: 0.2 },
    moods: {
      tag: { zenith: 0x0f4c9e, mid: 0x3f86d0, horizon: 0xc2d6e6, sunDir: [-0.66, 0.5, -0.5], sunCol: 0xffecc8, sunLight: 0xffdcae, sunI: 3.9,
        hemiSky: 0xd6d0cc, hemiGround: 0x9a5a3c, hemiI: 0.95, envI: 0.7, fog: 0xd8ac90, fogNear: 300, fogFar: 640, cloud: 0.62 },
      daemmerung: { horizon: 0xff9a50, fog: 0xd8906a },
    },
    cycle: DAY_CYCLE, idleMood: 'tag', rainChance: 0.1,
    look: { asphalt: [1.12, 0.98, 0.9], dust: [0.5, 0.24, 0.13, 0.75], mitte: 'sand', mitteCol: [0.78, 0.42, 0.27], railCol: 0x9a7f6c, pfosten: 'us', saum: [0.72, 0.47, 0.35], env: { col: [0.36, 0.13, 0.06], h: 0.38 } },
    saum: [0.98, 0.56, 0.38], saumB: 1.5, signColor: '#0f6b43',
  },
};

export function worldById(id) { return WORLDS[id] || WORLDS.autobahn; }
