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

// Ab der zweiten Saison: anspruchsvoller und abwechslungsreicher, mit eigenen Kennungen. Bedingungen, damit jede Mission machbar ist:
// ev = nötiges Event, best = schon einmal so viele km in einer Fahrt geschafft, vmax = schon einmal so schnell gefahren, duell = schon ein 1v1 gespielt
export const DAILY_2 = [
  { id: 'D2-01', txt: 'Fahre 35 km', m: 'km', goal: 35, xp: 150 },
  { id: 'D2-02', txt: 'Fahre 60 km', m: 'km', goal: 60, xp: 210, best: 8 },
  { id: 'D2-03', txt: 'Überhole 60× knapp', m: 'knapp', goal: 60, xp: 150 },
  { id: 'D2-04', txt: 'Überhole 25× knapp in einer Runde', m: 'knapp', agg: 'max', goal: 25, xp: 170, best: 5 },
  { id: 'D2-05', txt: 'Schaffe 12× „Haarscharf“', m: 'haarscharf', goal: 12, xp: 160 },
  { id: 'D2-06', txt: 'Schaffe 6× „Haarscharf“ in einer Runde', m: 'haarscharf', agg: 'max', goal: 6, xp: 180, best: 5 },
  { id: 'D2-07', txt: 'Hänge 3× die Polizei ab', m: 'abgehaengt', goal: 3, xp: 170 },
  { id: 'D2-08', txt: 'Fahre eine Runde über 7 km', m: 'runKm', agg: 'max', goal: 7, xp: 160 },
  { id: 'D2-09', txt: 'Fahre eine Runde über 12 km', m: 'runKm', agg: 'max', goal: 12, xp: 210, best: 8 },
  { id: 'D2-10', txt: 'Fahre 3 Runden über 4 km', m: 'runKm', agg: 'count', min: 4, goal: 3, xp: 150 },
  { id: 'D2-11', txt: 'Erreiche in 3 Runden Multiplikator ×5', m: 'mult', agg: 'count', min: 5, goal: 3, xp: 170 },
  { id: 'D2-12', txt: 'Nutze 8× Nitro', m: 'nitro', goal: 8, xp: 120 },
  { id: 'D2-13', txt: 'Fahre an 7 Ausfahrten vorbei (eine Runde)', m: 'exits', agg: 'max', goal: 7, xp: 180, best: 8 },
  { id: 'D2-14', txt: 'Schließe 5 Events ab', m: 'events', goal: 5, xp: 170 },
  { id: 'D2-15', txt: 'Bilde 3× eine Rettungsgasse', m: 'rtw', goal: 3, xp: 170, ev: 'rtw' },
  { id: 'D2-16', txt: 'Fahre durch 3 Tunnel', m: 'tunnel', goal: 3, xp: 130, ev: 'tunnel' },
  { id: 'D2-17', txt: 'Erreiche in 3 Runden 280 km/h', m: 'topKmh', agg: 'count', min: 280, goal: 3, xp: 150, vmax: 280 },
  { id: 'D2-18', txt: '45.000 Punkte in einer Runde', m: 'score', agg: 'max', goal: 45000, xp: 190, best: 8 },
  { id: 'D2-19', txt: 'Sammle 60.000 Punkte', m: 'score', goal: 60000, xp: 150 },
  { id: 'D2-20', txt: '8× Windschatten', m: 'windschatten', goal: 8, xp: 150 },
  { id: 'D2-21', txt: 'Weiche 5 Dränglern aus', m: 'draengler', goal: 5, xp: 160 },
  { id: 'D2-22', txt: 'Fahre 3 km im Geisterfahrer-Modus', m: 'ghostKm', goal: 3, xp: 170 },
  { id: 'D2-23', txt: 'Spiele 3 1v1-Matches', m: 'duels', goal: 3, xp: 170, duell: true },
  { id: 'D2-24', txt: '8× „Rechts überholt“', m: 'rechts', goal: 8, xp: 140 },
  { id: 'D2-25', txt: 'Meistere 3 Baustellen', m: 'baustelle', goal: 3, xp: 140 },
  { id: 'D2-26', txt: 'Lass dich 3× blitzen', m: 'blitzer', goal: 3, xp: 120 },
  { id: 'D2-27', txt: 'Sammle 8.000 Münzen in Fahrten', m: 'coins', goal: 8000, xp: 160 },
  { id: 'D2-28', txt: 'Überstehe 2× Unwetter', m: 'unwetter', goal: 2, xp: 170, ev: 'unwetter' },
  { id: 'D2-29', txt: 'Passiere 3 Schwertransporte', m: 'schwer', goal: 3, xp: 150, ev: 'schwer' },
];
export const WEEKLY_2 = [
  { id: 'V2-01', txt: 'Fahre 400 km', m: 'km', goal: 400, xp: 700 },
  { id: 'V2-02', txt: 'Überhole 500× knapp', m: 'knapp', goal: 500, xp: 600 },
  { id: 'V2-03', txt: 'Schaffe 90× „Haarscharf“', m: 'haarscharf', goal: 90, xp: 600 },
  { id: 'V2-04', txt: 'Hänge 16× die Polizei ab', m: 'abgehaengt', goal: 16, xp: 700 },
  { id: 'V2-05', txt: 'Hänge die Polizei 4× in einer Runde ab', m: 'abgehaengt', agg: 'max', goal: 4, xp: 700, best: 8 },
  { id: 'V2-06', txt: 'Schließe 40 Events ab', m: 'events', goal: 40, xp: 650 },
  { id: 'V2-07', txt: 'Gewinne 5 1v1-Matches', m: 'duelWins', goal: 5, xp: 650, duell: true },
  { id: 'V2-08', txt: 'Fahre an 6 verschiedenen Tagen', m: 'days', goal: 6, xp: 500 },
  { id: 'V2-09', txt: '10 Runden mit Multiplikator ×5', m: 'mult', agg: 'count', min: 5, goal: 10, xp: 600 },
  { id: 'V2-10', txt: 'Fahre eine Runde über 18 km', m: 'runKm', agg: 'max', goal: 18, xp: 700, best: 8 },
  { id: 'V2-11', txt: 'Fahre 6 Runden über 8 km', m: 'runKm', agg: 'count', min: 8, goal: 6, xp: 650, best: 8 },
  { id: 'V2-12', txt: 'Fahre 12 Runden über 4 km', m: 'runKm', agg: 'count', min: 4, goal: 12, xp: 550 },
  { id: 'V2-13', txt: 'Bilde 11× eine Rettungsgasse', m: 'rtw', goal: 11, xp: 550, ev: 'rtw' },
  { id: 'V2-14', txt: 'Fahre durch 12 Tunnel', m: 'tunnel', goal: 12, xp: 500, ev: 'tunnel' },
  { id: 'V2-15', txt: 'Sammle 325.000 Punkte', m: 'score', goal: 325000, xp: 600 },
  { id: 'V2-16', txt: 'Erledige 18 Tagesmissionen', m: 'dailies', goal: 18, xp: 650 },
  { id: 'V2-17', txt: '8 Runden über 300 km/h', m: 'topKmh', agg: 'count', min: 300, goal: 8, xp: 500, vmax: 300 },
  { id: 'V2-18', txt: 'Sammle 55.000 Münzen in Fahrten', m: 'coins', goal: 55000, xp: 500 },
  { id: 'V2-19', txt: 'Überstehe 7× Unwetter', m: 'unwetter', goal: 7, xp: 550, ev: 'unwetter' },
  { id: 'V2-20', txt: 'Passiere 20 Schwertransporte', m: 'schwer', goal: 20, xp: 500, ev: 'schwer' },
  { id: 'V2-21', txt: 'Fahre 15 km im Geisterfahrer-Modus', m: 'ghostKm', goal: 15, xp: 600 },
  { id: 'V2-22', txt: 'Fahre in 5 Runden an je 5 Ausfahrten vorbei', m: 'exits', agg: 'count', min: 5, goal: 5, xp: 600, best: 5 },
  { id: 'V2-23', txt: '40× Windschatten', m: 'windschatten', goal: 40, xp: 550 },
  { id: 'V2-24', txt: 'Nutze 40× Nitro', m: 'nitro', goal: 40, xp: 450 },
  { id: 'V2-25', txt: 'Fahre 50 Runden', m: 'runs', goal: 50, xp: 450 },
];
// Missionen je Saison-ID. S1 läuft und bleibt, wie es ist; jede weitere Saison ohne eigenen Eintrag nutzt default.
// abwechslung: nie zwei Missionen mit derselben Messgröße zugleich und nie dieselbe Tagesmission wie am Vortag
export const SAISONS = {
  S1: { daily: DAILY, weekly: WEEKLY },
  default: { daily: DAILY_2, weekly: WEEKLY_2, abwechslung: true },
};
export const saisonConfig = (id) => (Object.hasOwn(SAISONS, id) ? SAISONS[id] : SAISONS.default);
