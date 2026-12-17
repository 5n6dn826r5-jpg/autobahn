// HIGHWAY OVERDOSE – alle Texte des Tutorials an einer Stelle (zum Ändern einfach hier anpassen).
// Du-Form, kurz und locker. Platzhalter: {n} = Zahl.

export const TUT_TEXT = {
  welcome: {
    title: 'Willkommen bei Highway Overdose',
    text: 'Kurze Fahrstunde gefällig? In ein paar Minuten kennst du alle Manöver, Nitro, Polizei und Events – und am Ende gibt’s eine Belohnung.',
    start: 'Tutorial starten',
    skip: 'Wiederkehrender Spieler',
    reward: 'Belohnung: {cr} CR + {n} Nitro',
  },
  resume: {
    title: 'Tutorial fortsetzen?',
    text: 'Du warst zuletzt bei Station {n}. Willst du dort weitermachen?',
    yes: 'Weitermachen',
    no: 'Später',
  },
  bar: { station: 'Station {i} / {n}', skip: 'Überspringen', skipStation: 'Station überspringen', next: 'Weiter', again: 'Nochmal!', tipLabel: 'Tipp' },
  confirm: {
    title: 'Tutorial überspringen?',
    text: 'Du kannst es später in den Einstellungen wiederholen. Die Belohnung gibt’s nur für das komplette Tutorial.',
    yes: 'Ja, überspringen',
    no: 'Weiter üben',
  },
  fail: {
    crash: 'Crash – kein Problem, im Tutorial geht’s einfach nochmal los.',
    missed: 'Knapp daneben – gleich nochmal!',
  },
  sections: {
    start: 'Losfahren',
    punkte: 'Punkte',
    manoever: 'Manöver',
    nitro: 'Nitro',
    ausbrechen: 'Ausbrechen',
    strecke: 'Auf der Strecke',
    polizei: 'Polizei',
    events: 'Events',
    ende: 'Rundenende',
  },

  // Stationen des Fahrt-Tutorials (Klassik-Modus), in dieser Reihenfolge
  stations: {
    losfahren: {
      title: 'Losfahren',
      text: 'Dein Auto rollt schon. Wisch einmal übers Display – dann geht’s los und die Menüleiste verschwindet.',
      ok: 'Los geht’s!',
    },
    lenken: {
      title: 'Lenken',
      text: 'Dein Auto folgt deinem Finger. Zieh es nach ganz links und dann nach ganz rechts.',
      tip: 'Finger einfach liegen lassen und seitlich schieben – du musst nicht wischen.',
      ok: 'Sauber gelenkt!',
    },
    standstreifen: {
      title: 'Standstreifen',
      text: 'Rechts ist der Standstreifen – fahr kurz drauf und wieder runter. Länger als 3 Sekunden holt dir die Polizei. Leitplanke berühren = Crash.',
      tip: 'Ganz nach rechts ziehen, kurz bleiben, zurück in die Spur.',
      ok: 'Kurz drauf, wieder runter!',
    },
    punkte: {
      title: 'Punkte & Multiplikator',
      text: 'Jedes Manöver bringt Punkte. Schaffst du mehrere innerhalb von 4 Sekunden, steigt der Multiplikator bis ×5 (dann gibt’s den „Combo-Meister“). Jeder gefahrene Meter zählt auch.',
      ok: 'Verstanden!',
    },
    knapp: {
      title: 'Knapp überholt',
      text: 'Überhol das Auto vor dir mit weniger als 90 cm Abstand.',
      tip: 'Bleib in der Spur daneben, aber zieh nah an die Linie zu ihm ran.',
      ok: 'Knapp überholt!',
    },
    haarscharf: {
      title: 'Haarscharf',
      text: 'Jetzt noch enger: unter 25 cm – fast Lack an Lack.',
      tip: 'Zieh direkt neben ihn, während du vorbeifährst. Ein bisschen Mut!',
      ok: 'Haarscharf!',
    },
    luecke: {
      title: 'Durch die Lücke',
      text: 'Zwei Autos nebeneinander – fahr in der Mitte zwischen beiden durch.',
      tip: 'Halte dich in der mittleren Spur.',
      ok: 'Durch die Lücke!',
    },
    doppel: {
      title: 'Doppelter Spurwechsel',
      text: 'Wechsle in einem Zug über zwei Spuren – von ganz links nach ganz rechts oder andersrum.',
      tip: 'Ein schneller, langer Zug mit dem Finger, ohne anzuhalten.',
      ok: 'Doppelter Spurwechsel!',
    },
    slalom: {
      title: 'Slalom',
      text: 'Links, rechts, links: drei Spurwechsel schnell hintereinander.',
      tip: 'Kurze, schnelle Züge hin und her – alles innerhalb von 2,5 Sekunden.',
      ok: 'Slalom!',
    },
    rechts: {
      title: 'Rechts überholt',
      text: 'Überhol das Auto knapp auf der rechten Seite.',
      tip: 'Rechts daneben bleiben und nah an die Linie ziehen.',
      ok: 'Rechts überholt!',
    },
    windschatten: {
      title: 'Windschatten',
      text: 'Fahr dicht hinter den LKW (unter 10 m) und schwenk dann aus.',
      tip: 'Ganz nah ran, dann zur Seite raus – bevor du auffährst.',
      ok: 'Windschatten!',
    },
    kolonne: {
      title: 'Kolonne',
      text: 'Überhol fünf Autos in 3 Sekunden. Die Kolonne vor dir ist perfekt dafür – bleib einfach daneben.',
      tip: 'Nicht in die Kolonne ziehen, einfach in der Spur daneben vorbeirauschen.',
      ok: 'Kolonne!',
    },
    elefant: {
      title: 'Elefantenrennen',
      text: 'Zwei LKW überholen sich und blockieren zwei Spuren. Zieh an beiden vorbei.',
      tip: 'Die freie Spur ist ganz links.',
      ok: 'Elefantenrennen überholt!',
    },
    draengler: {
      title: 'Drängler',
      text: 'Gleich zieht dir jemand ohne Rücksicht in deine Spur. Weich aus und fahr an ihm vorbei.',
      tip: 'Achte auf den Blinker – dann sofort in seine alte Spur ausweichen.',
      ok: 'Drängler ausgewichen!',
    },
    lastsecond: {
      title: 'Last Second',
      text: 'Fahr auf das langsame Auto zu und wechsle erst im allerletzten Moment die Spur.',
      tip: 'Warte auf „Jetzt!“ – das Spiel wird dafür kurz langsamer.',
      now: 'Jetzt!',
      ok: 'Last Second!',
    },
    nitro: {
      title: 'Nitro',
      text: 'Tipp unten rechts auf Nitro: 3,5 Sekunden mehr Tempo und doppelte Punkte. Hier bekommst du 2 Kanister gratis – Nachschub gibt’s im Tuning und bei der Tagesbelohnung.',
      tip: 'Der runde Knopf mit der Flasche, ganz unten rechts. Daneben ist die Hupe – die ist nur zum Spaß.',
      ok: 'Nitro gezündet!',
    },
    ausbrechen: {
      title: 'Ausbrechen',
      text: 'Gleich bricht dein Heck aus! Die Zeit läuft langsamer – tipp so schnell du kannst, bis der Kreis voll ist.',
      tip: 'Mit zwei Fingern abwechselnd tippen geht am schnellsten.',
      fail: 'Zu langsam – das Auto dreht sich weg, im echten Spiel wäre die Runde vorbei. Nochmal!',
      ok: 'Kontrolle zurückgewonnen!',
    },
    blitzer: {
      title: 'Blitzer & Pannenautos',
      text: 'Auf dem Standstreifen stehen manchmal Pannenautos – nicht reinfahren! Der Blitzer bringt dagegen Punkte: je schneller, desto mehr (ab 120 km/h).',
      tip: 'Bleib auf den drei Fahrspuren, dann klappt’s von allein.',
      ok: 'Geblitzt!',
    },
    ausfahrt: {
      title: 'Ausfahrten',
      text: 'Jede Ausfahrt, an der du vorbeifährst, gibt Bonuspunkte. Ab Multiplikator ×3 ist es eine „Ausfahrt im Rausch“ – doppelt so viel!',
      ok: 'Ausfahrt!',
    },
    polizei: {
      title: 'Polizei',
      text: '3× zu knapp überholt oder zu lange auf dem Standstreifen? Dann kommt die Polizei. Halte durch, bis sie aufgibt (sonst 30 Sekunden, hier nur 12), oder lass sie in den Verkehr krachen. Während der Jagd zählen Punkte doppelt.',
      tip: 'Fahr dicht an Autos vorbei – dann muss die Polizei ausweichen („Polizei ausgetrickst“) und crasht vielleicht.',
      ok: 'Polizei abgehängt!',
    },
    events: {
      title: 'Events',
      text: 'Je mehr Kilometer du insgesamt fährst, desto mehr Events schalten sich frei: Baustelle, Stauende, Rettungsgasse, Tunnel … Hier eine Baustelle – eine Spur ist gesperrt.',
      tip: 'Achte auf die Warnschilder und wechsle rechtzeitig die Spur.',
      ok: 'Baustelle gemeistert!',
    },
    crash: {
      title: 'Crash',
      text: 'Ein Crash beendet die Runde. Probier’s aus: Fahr links in die Leitplanke!',
      result: 'Nach dem Crash siehst du deine Punkte, Credits und XP für den Battle Pass. Im Tutorial wird natürlich nichts gewertet.',
      ok: 'Runde vorbei!',
    },
  },

  done: {
    title: 'Tutorial geschafft!',
    text: 'Du bist bereit für die Autobahn.',
    modes: 'Neben Klassisch gibt’s noch den Geisterfahrer-Modus (der ganze Verkehr kommt dir entgegen) und 1v1 gegen deine Freunde – auswählbar unter dem Logo.',
    reward: 'Deine Belohnung',
    already: 'Die Belohnung hast du schon bekommen.',
    tour: 'Zur Menü-Tour',
    close: 'Fertig',
  },

  // Menü-Tour: target = CSS-Selektor, open = Bildschirm, der dafür geöffnet wird
  tour: [
    { target: '#menubar [data-sheet="garage"]', title: 'Garage', text: 'Hier wählst du dein Auto aus und kaufst neue.' },
    { target: '#tunego', open: 'garage', title: 'Tuning & Optik', text: 'Tuning macht dein Auto schneller (Motor, Nitro …). In der Optik änderst du nur das Aussehen: Lack, Felgen, Sticker, Unterboden.' },
    { target: '#showrow', open: 'garage', title: 'Showroom', text: 'Dein Showroom ist dein öffentliches Fahrerprofil: Stell hier ein Auto aus. Andere sehen es mit Lack, Tuning und Kennzeichen, dazu deine Fahrerdaten, und können es liken. Was öffentlich ist, legst du in den Einstellungen unter „Privatsphäre“ fest.' },
    { target: '#pplatebtn', open: 'profil', title: 'Kennzeichen', text: 'In deinem Profil (oben links) richtest du dein eigenes Kennzeichen ein.' },
    { target: '#menubar [data-sheet="aufgaben"]', title: 'Aufgaben', text: 'Tägliche und wöchentliche Aufgaben bringen extra Credits.' },
    { target: '#menubar [data-sheet="pass"]', title: 'Battle Pass', text: 'Mit jeder Fahrt sammelst du XP und steigst Stufen auf. Die Gratis-Reihe bekommt jeder, Premium hat zusätzliche Belohnungen.' },
    { target: '#menubar [data-sheet="liste"]', title: 'Bestenliste & Freunde', text: 'Vergleich dich mit anderen, finde Freunde und fordere sie zum 1v1 heraus.' },
    { target: '#modetab', title: 'Modus', text: 'Hier wählst du den Modus: Klassisch, Geisterfahrer oder 1v1.' },
    { target: '#tutrows', open: 'settings', title: 'Einstellungen', text: 'Hier kannst du das Tutorial jederzeit wiederholen.' },
  ],
  tourBar: { step: '{i} / {n}', end: 'Tour beenden', hint: 'Tippen = weiter' },

  settings: { drive: 'Fahrt-Tutorial wiederholen', tour: 'Menü-Tour wiederholen' },
};
