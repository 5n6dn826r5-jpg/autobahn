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
  { id: 'T1', txt: 'Fahre 15 km', m: 'km', goal: 15, xp: 120 },
  { id: 'T2', txt: 'Fahre 30 km', m: 'km', goal: 30, xp: 180 },
  { id: 'T3', txt: 'Überhole 25× knapp', m: 'knapp', goal: 25, xp: 120 },
  { id: 'T4', txt: 'Schaffe 5× „Haarscharf“', m: 'haarscharf', goal: 5, xp: 150 },
  { id: 'T5', txt: 'Hänge 1× die Polizei ab', m: 'abgehaengt', goal: 1, xp: 150 },
  { id: 'T6', txt: 'Fahre eine Runde über 3 km', m: 'runKm', agg: 'max', goal: 3, xp: 130 },
  { id: 'T7', txt: 'Erreiche Multiplikator ×4', m: 'mult', agg: 'max', goal: 4, xp: 140 },
  { id: 'T8', txt: 'Nutze 3× Nitro', m: 'nitro', goal: 3, xp: 100 },
  { id: 'T9', txt: 'Fahre 2 km am Stück ohne Crash', m: 'runKm', agg: 'max', goal: 2, xp: 120 },
  { id: 'T10', txt: 'Fahre an 3 Ausfahrten vorbei (eine Runde)', m: 'exits', agg: 'max', goal: 3, xp: 150 },
  { id: 'T11', txt: 'Schließe 2 Events ab', m: 'events', goal: 2, xp: 140 },
  { id: 'T12', txt: 'Bilde 1× eine Rettungsgasse', m: 'rtw', goal: 1, xp: 150, ev: 'rtw' },
  { id: 'T13', txt: 'Fahre durch einen Tunnel', m: 'tunnel', goal: 1, xp: 110, ev: 'tunnel' },
  { id: 'T14', txt: 'Erreiche 250 km/h', m: 'topKmh', agg: 'max', goal: 250, xp: 120 },
  { id: 'T15', txt: '20.000 Punkte in einer Runde', m: 'score', agg: 'max', goal: 20000, xp: 160 },
  { id: 'T16', txt: '3× Windschatten', m: 'windschatten', goal: 3, xp: 130 },
  { id: 'T17', txt: 'Weiche 2 Dränglern aus', m: 'draengler', goal: 2, xp: 140 },
  { id: 'T18', txt: 'Fahre 3 Runden über 1 km', m: 'runKm', agg: 'count', min: 1, goal: 3, xp: 100 },
  { id: 'T19', txt: 'Fahre 1 km im Geisterfahrer-Modus', m: 'ghostKm', goal: 1, xp: 150 },
  { id: 'T20', txt: 'Spiele ein 1v1-Match', m: 'duels', goal: 1, xp: 150 },
  { id: 'T21', txt: '3× „Rechts überholt“', m: 'rechts', goal: 3, xp: 120 },
  { id: 'T22', txt: 'Meistere eine Baustelle', m: 'baustelle', goal: 1, xp: 120 },
  { id: 'T23', txt: 'Lass dich 1× blitzen', m: 'blitzer', goal: 1, xp: 100 },
  { id: 'T24', txt: 'Sammle 3.000 Münzen', m: 'coins', goal: 3000, xp: 140 },
];
export const WEEKLY = [
  { id: 'W1', txt: 'Fahre 200 km', m: 'km', goal: 200, xp: 600 },
  { id: 'W2', txt: 'Überhole 250× knapp', m: 'knapp', goal: 250, xp: 500 },
  { id: 'W3', txt: 'Hänge 7× die Polizei ab', m: 'abgehaengt', goal: 7, xp: 600 },
  { id: 'W4', txt: 'Schließe 20 Events ab', m: 'events', goal: 20, xp: 550 },
  { id: 'W5', txt: 'Gewinne 3 1v1-Matches', m: 'duelWins', goal: 3, xp: 650 },
  { id: 'W6', txt: 'Fahre an 5 verschiedenen Tagen', m: 'days', goal: 5, xp: 450 },
  { id: 'W7', txt: '3 Runden mit Multiplikator ×5', m: 'mult', agg: 'count', min: 5, goal: 3, xp: 500 },
  { id: 'W8', txt: 'Fahre eine Runde über 10 km', m: 'runKm', agg: 'max', goal: 10, xp: 600 },
  { id: 'W9', txt: 'Bilde 5× eine Rettungsgasse', m: 'rtw', goal: 5, xp: 450, ev: 'rtw' },
  { id: 'W10', txt: 'Fahre durch 5 Tunnel', m: 'tunnel', goal: 5, xp: 400, ev: 'tunnel' },
  { id: 'W11', txt: 'Sammle 150.000 Punkte', m: 'score', goal: 150000, xp: 500 },
  { id: 'W12', txt: 'Erledige 12 Tagesmissionen', m: 'dailies', goal: 12, xp: 550 },
  { id: 'W13', txt: '5 Runden über 300 km/h', m: 'topKmh', agg: 'count', min: 300, goal: 5, xp: 450 },
  { id: 'W14', txt: 'Sammle 25.000 Münzen', m: 'coins', goal: 25000, xp: 400 },
  { id: 'W15', txt: 'Überstehe 3× Unwetter', m: 'unwetter', goal: 3, xp: 450, ev: 'unwetter' },
  { id: 'W16', txt: 'Passiere 10 Schwertransporte', m: 'schwer', goal: 10, xp: 400, ev: 'schwer' },
  { id: 'W17', txt: 'Hänge die Polizei 2× in einer Runde ab', m: 'abgehaengt', agg: 'max', goal: 2, xp: 650 },
  { id: 'W18', txt: 'Fahre 30 Runden', m: 'runs', goal: 30, xp: 350 },
];
