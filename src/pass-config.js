// Battle Pass – alle Zahlen an einer Stelle (Konzept: docs/BATTLE-PASS.md). Saisonstart/-ende kommen vom Server (Supabase,
// Tabelle autobahn_season; neu starten: python3 tools/pass.py reset). Ohne Server gilt FALLBACK.
export const PASS = {
  name: 'MIDNIGHT RUN',
  days: 56,
  fallback: { id: 'S1', start: '2026-12-17T12:00:00+01:00' },
  tiers: 50,
  xpFor: (lvl) => (lvl <= 10 ? 800 : lvl <= 30 ? 1000 : 1200),   // XP für Stufe lvl
  bonusEvery: 2000, bonusCr: 5000,                               // nach Stufe 50: alle 2.000 XP eine Bonus-Kiste
  xp: { km: 6, knapp: 2, haarscharf: 4, abgehaengt: 40, event: 15, rettungsgasse: 25, duelWin: 150, duelLoss: 50, ghostKm: 1.5 },
  dailyCount: 3, weeklyCount: 5, resetHour: 4,
};

// Belohnungen: cr (Münzen), car, banner, frame, title, boost (xp|cr|puffer|start|chance), soon (kommt mit einem späteren Update)
const cr = (n) => ({ t: 'cr', n });
const car = (k) => ({ t: 'car', k });
const b = (k) => ({ t: 'boost', k });
const soon = (k, name) => ({ t: 'soon', k, name });
const title = (k) => ({ t: 'title', k });
export const TITLES = { raser: 'Autobahn-Raser', tunnelratte: 'Tunnelratte', polizeischreck: 'Polizeischreck', zechenkind: 'Nachtfalke', standstreifen: 'Standstreifen-König', legend: 'Highway Legend', kumpel: 'Schrauber', nachtschicht: 'Nachtschicht', kokereikoenig: 'Asphalt-König' };
export const BOOSTS = {
  xp: { name: 'XP-Boost', desc: '2× XP für 3 Fahrten', runs: 3 },
  cr: { name: 'Münzen-Boost', desc: '2× Münzen für 3 Fahrten', runs: 3 },
  puffer: { name: 'Polizei-Puffer', desc: 'Polizei erst nach 5 statt 3 knappen Überholungen (1 Fahrt)', runs: 1, unfair: true },
  start: { name: 'Start-Multiplikator', desc: 'Alle Aktionen ×1,5 (1 Fahrt)', runs: 1, unfair: true },
  chance: { name: 'Zweite Chance', desc: '1× weiterfahren nach einem Crash (1 Fahrt)', runs: 1, unfair: true },
};

// [Gratis, Premium] je Stufe 1–50
export const REWARDS = [
  [cr(1000), title('raser')], [b('xp'), cr(2000)], [cr(1000), soon('horn_retro', 'Hupe „Retro-Doppelhorn“')], [soon('smoke_white', 'Reifenqualm Weiß-Silber'), b('cr')],
  [car('gryaris'), car('s15')], [cr(1500), title('kumpel')], [b('cr'), soon('paint_pearl', 'Lack „Polarweiß Perleffekt“')],
  [cr(1500), soon('plate_retro', 'Kennzeichen „Schwarzes Retro“')], [{ t: 'banner', k: 'skyline' }, cr(3000)],
  [soon('paint_kohle', 'Lack „Carbon-Schwarz“'), car('m1e26')],
  [cr(2000), soon('ug_pulse', 'Unterboden „Pulsieren“')], [b('xp'), soon('horn_zeche', 'Hupe „Werkssirene“')], [cr(2000), { t: 'banner', k: 'kokerei' }],
  [title('tunnelratte'), b('cr')], [b('chance'), soon('paint_rost', 'Lack „Industrie-Rost“')], [cr(2500), b('cr')],
  [b('puffer'), cr(4000)], [car('m2g87'), car('slsblack')], [cr(2500), soon('smoke_lila', 'Reifenqualm Lila')],
  [{ t: 'frame', k: 'grubenlampe' }, soon('exhaust_flame', 'Auspuff-Flammen')],
  [cr(3000), title('polizeischreck')], [b('cr'), title('nachtschicht')], [cr(3000), soon('ug_cycle', 'Unterboden „Farbwechsel“')],
  [b('start'), cr(5000)], [car('rsq8'), car('f40')], [cr(3000), soon('horn_italo', 'Hupe „Italo-Fanfare“')], [b('xp'), soon('plate_chrome', 'Kennzeichen „Chrom-Rahmen“')],
  [cr(3500), { t: 'frame', k: 'hochofen' }], [soon('horn_schiff', 'Hupe „Schiffshorn“'), b('cr')], [title('zechenkind'), car('mcl750')],
  [cr(3500), soon('ug_glut', 'Unterboden „Glut“')], [b('chance'), soon('paint_chamaeleon', 'Lack „Chamäleon“')], [cr(4000), cr(6000)],
  [b('cr'), cr(7500)], [{ t: 'banner', k: 'foerderturm' }, soon('exhaust_backfire', 'Auspuff-Fehlzündungen')], [cr(4000), { t: 'frame', k: 'goldzeche' }],
  [b('puffer'), title('standstreifen')], [cr(4500), soon('ug_police', 'Unterboden „Polizei-Blitz“')], [b('xp'), soon('paint_chrome_red', 'Lack „Chrom Racing Red“')],
  [soon('paint_neon', 'Lack „Neon-Glow“'), car('sf90')],
  [cr(5000), title('kokereikoenig')], [b('start'), cr(10000)], [cr(5000), soon('plate_season', 'Kennzeichen „Saison-Rahmen“')],
  [soon('smoke_red', 'Reifenqualm Rot'), b('cr')], [cr(6000), soon('ug_nightblue', 'Unterboden „Nachtblau“')], [b('chance'), cr(15000)],
  [cr(7500), { t: 'frame', k: 'ruhrnights' }], [b('cr'), soon('paint_season', 'Saison-Lack „Midnight Run“')], [cr(10000), cr(25000)],
  [{ t: 'multi', list: [title('legend'), cr(20000)] }, { t: 'multi', list: [car('revuelto'), cr(50000)] }],
];
// zusätzlich zur Stufe 10 (Premium): Startanimation „Burnout“, zur 25 (Premium): Lack „Chrom Silber“
REWARDS[9][1] = { t: 'multi', list: [car('m1e26'), soon('start_burnout', 'Startanimation „Burnout“')] };
REWARDS[24][1] = { t: 'multi', list: [car('f40'), soon('paint_chrome', 'Lack „Chrom Silber“')] };
export const HIGHLIGHTS = [10, 25, 40, 50];
// Saisonmotiv im Battle Pass (Banner, kompakte Kopfbilder, Premium-Blatt) je Saison-ID; Folgesaisons hier eintragen
export const SEASON_ART = { S1: 'assets/pass/midnight.webp', default: 'assets/pass/midnight.webp' };

// Missionen: m = Messgröße aus der Fahrt, agg = 'sum' (aufaddieren) oder 'max' (eine Runde reicht) oder 'count' (Runden mit Bedingung), ev = nötiges Event
export const DAILY = [
  { id: 'T1', txt: 'Fahre 25 km', m: 'km', goal: 25, xp: 120 },
  { id: 'T2', txt: 'Fahre 45 km', m: 'km', goal: 45, xp: 180 },
  { id: 'T3', txt: 'Überhole 40× knapp', m: 'knapp', goal: 40, xp: 120 },
  { id: 'T4', txt: 'Schaffe 8× „Haarscharf“', m: 'haarscharf', goal: 8, xp: 150 },
  { id: 'T5', txt: 'Hänge 2× die Polizei ab', m: 'abgehaengt', goal: 2, xp: 150 },
  { id: 'T6', txt: 'Fahre eine Runde über 4,5 km', m: 'runKm', agg: 'max', goal: 4.5, xp: 130 },
  { id: 'T7', txt: 'Erreiche Multiplikator ×5', m: 'mult', agg: 'max', goal: 5, xp: 140 },
  { id: 'T8', txt: 'Nutze 5× Nitro', m: 'nitro', goal: 5, xp: 100 },
  { id: 'T9', txt: 'Fahre 3 km am Stück ohne Crash', m: 'runKm', agg: 'max', goal: 3, xp: 120 },
  { id: 'T10', txt: 'Fahre an 5 Ausfahrten vorbei (eine Runde)', m: 'exits', agg: 'max', goal: 5, xp: 150 },
  { id: 'T11', txt: 'Schließe 3 Events ab', m: 'events', goal: 3, xp: 140 },
  { id: 'T12', txt: 'Bilde 2× eine Rettungsgasse', m: 'rtw', goal: 2, xp: 150, ev: 'rtw' },
  { id: 'T13', txt: 'Fahre durch 2 Tunnel', m: 'tunnel', goal: 2, xp: 110, ev: 'tunnel' },
  { id: 'T14', txt: 'Erreiche 300 km/h', m: 'topKmh', agg: 'max', goal: 300, xp: 120 },
  { id: 'T15', txt: '30.000 Punkte in einer Runde', m: 'score', agg: 'max', goal: 30000, xp: 160 },
  { id: 'T16', txt: '5× Windschatten', m: 'windschatten', goal: 5, xp: 130 },
  { id: 'T17', txt: 'Weiche 3 Dränglern aus', m: 'draengler', goal: 3, xp: 140 },
  { id: 'T18', txt: 'Fahre 5 Runden über 1 km', m: 'runKm', agg: 'count', min: 1, goal: 5, xp: 100 },
  { id: 'T19', txt: 'Fahre 1,5 km im Geisterfahrer-Modus', m: 'ghostKm', goal: 1.5, xp: 150 },
  { id: 'T20', txt: 'Spiele 2 1v1-Matches', m: 'duels', goal: 2, xp: 150 },
  { id: 'T21', txt: '5× „Rechts überholt“', m: 'rechts', goal: 5, xp: 120 },
  { id: 'T22', txt: 'Meistere 2 Baustellen', m: 'baustelle', goal: 2, xp: 120 },
  { id: 'T23', txt: 'Lass dich 2× blitzen', m: 'blitzer', goal: 2, xp: 100 },
  { id: 'T24', txt: 'Sammle 4.500 Münzen', m: 'coins', goal: 4500, xp: 140 },
];
export const WEEKLY = [
  { id: 'W1', txt: 'Fahre 300 km', m: 'km', goal: 300, xp: 600 },
  { id: 'W2', txt: 'Überhole 375× knapp', m: 'knapp', goal: 375, xp: 500 },
  { id: 'W3', txt: 'Hänge 11× die Polizei ab', m: 'abgehaengt', goal: 11, xp: 600 },
  { id: 'W4', txt: 'Schließe 30 Events ab', m: 'events', goal: 30, xp: 550 },
  { id: 'W5', txt: 'Gewinne 5 1v1-Matches', m: 'duelWins', goal: 5, xp: 650 },
  { id: 'W6', txt: 'Fahre an 6 verschiedenen Tagen', m: 'days', goal: 6, xp: 450 },
  { id: 'W7', txt: '5 Runden mit Multiplikator ×5', m: 'mult', agg: 'count', min: 5, goal: 5, xp: 500 },
  { id: 'W8', txt: 'Fahre eine Runde über 15 km', m: 'runKm', agg: 'max', goal: 15, xp: 600 },
  { id: 'W9', txt: 'Bilde 8× eine Rettungsgasse', m: 'rtw', goal: 8, xp: 450, ev: 'rtw' },
  { id: 'W10', txt: 'Fahre durch 8 Tunnel', m: 'tunnel', goal: 8, xp: 400, ev: 'tunnel' },
  { id: 'W11', txt: 'Sammle 225.000 Punkte', m: 'score', goal: 225000, xp: 500 },
  { id: 'W12', txt: 'Erledige 18 Tagesmissionen', m: 'dailies', goal: 18, xp: 550 },
  { id: 'W13', txt: '8 Runden über 300 km/h', m: 'topKmh', agg: 'count', min: 300, goal: 8, xp: 450 },
  { id: 'W14', txt: 'Sammle 37.500 Münzen', m: 'coins', goal: 37500, xp: 400 },
  { id: 'W15', txt: 'Überstehe 5× Unwetter', m: 'unwetter', goal: 5, xp: 450, ev: 'unwetter' },
  { id: 'W16', txt: 'Passiere 15 Schwertransporte', m: 'schwer', goal: 15, xp: 400, ev: 'schwer' },
  { id: 'W17', txt: 'Hänge die Polizei 3× in einer Runde ab', m: 'abgehaengt', agg: 'max', goal: 3, xp: 650 },
  { id: 'W18', txt: 'Fahre 45 Runden', m: 'runs', goal: 45, xp: 350 },
];
