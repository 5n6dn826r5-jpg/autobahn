// Sprachstart: läuft als erstes Skript der Seite (klassisch, ohne Import), noch bevor etwas zu sehen ist.
// Legt die Sprache fest, setzt lang/dir am Wurzelelement und holt das Sprachpaket. Erst danach startet src/main.js.
// Hier steht auch die einzige Liste aller Sprachen. Eine neue Sprache: Zeile in LISTE, Datei data/sprachen/<code>.json
// (Anleitung: docs/sprachen/ANLEITUNG.md).
(function (w) {
  'use strict';
  /* k: Katalogschlüssel (Dateiname, steht im Spielstand) · n: Eigenname · l: lang-Angabe der Seite · f: Region für Zahlen und Daten
     p: Mehrzahlregeln · s: Schriftgruppe (sprachen.css) · r: Rückfallkette nach der eigenen Sprache (am Ende immer Deutsch als Referenz)
     z: Kürzel am Globus · h: Text der Startstörung [Meldung, Wiederholen, Zurück] */
  var LISTE = [
    { k: 'en', n: 'English', z: 'EN', l: 'en', f: 'en', s: 'latein', r: [], h: ['The game is stuck while starting.', 'Try again', 'Back'] },
    { k: 'de', n: 'Deutsch', z: 'DE', l: 'de', f: 'de-DE', s: 'latein', r: ['en'], h: ['Der Start hängt.', 'Wiederholen', 'Zurück'] },
    { k: 'de-CH', n: 'Deutsch (Schweiz)', z: 'CH', l: 'de-CH', f: 'de-CH', s: 'latein', r: ['de', 'en'], h: ['Der Start hängt.', 'Wiederholen', 'Zurück'] },
    { k: 'gsw-CH-x-aargau', n: 'Schwiizerdütsch (Aargau)', z: 'AG', l: 'gsw-CH', f: 'de-CH', p: 'de', s: 'latein', r: ['de-CH', 'de', 'en'], h: ['De Start hanget.', 'Nomol probiere', 'Zrugg'] },
    { k: 'fr', n: 'Français', z: 'FR', l: 'fr', f: 'fr-FR', s: 'latein', r: ['en'], h: ['Le jeu ne démarre pas.', 'Réessayer', 'Retour'] },
    { k: 'it', n: 'Italiano', z: 'IT', l: 'it', f: 'it-IT', s: 'latein', r: ['en'], h: ['Il gioco non si avvia.', 'Riprova', 'Indietro'] },
    { k: 'es-ES', n: 'Español (España)', z: 'ES', l: 'es-ES', f: 'es-ES', s: 'latein', r: ['es-419', 'en'], h: ['El juego no arranca.', 'Reintentar', 'Atrás'] },
    { k: 'es-419', n: 'Español (Latinoamérica)', z: 'LA', l: 'es-419', f: 'es-419', s: 'latein', r: ['es-ES', 'en'], h: ['El juego no inicia.', 'Reintentar', 'Atrás'] },
    { k: 'pt-BR', n: 'Português (Brasil)', z: 'BR', l: 'pt-BR', f: 'pt-BR', s: 'latein', r: ['pt-PT', 'en'], h: ['O jogo não está iniciando.', 'Tentar de novo', 'Voltar'] },
    { k: 'pt-PT', n: 'Português (Portugal)', z: 'PT', l: 'pt-PT', f: 'pt-PT', s: 'latein', r: ['pt-BR', 'en'], h: ['O jogo não arranca.', 'Tentar novamente', 'Voltar'] },
    { k: 'nl', n: 'Nederlands', z: 'NL', l: 'nl', f: 'nl-NL', s: 'latein', r: ['en'], h: ['Het spel start niet.', 'Opnieuw proberen', 'Terug'] },
    { k: 'pl', n: 'Polski', z: 'PL', l: 'pl', f: 'pl-PL', s: 'latein-ext', r: ['en'], h: ['Gra się nie uruchamia.', 'Spróbuj ponownie', 'Wstecz'] },
    { k: 'tr', n: 'Türkçe', z: 'TR', l: 'tr', f: 'tr-TR', s: 'latein-ext', r: ['en'], h: ['Oyun başlatılamıyor.', 'Tekrar dene', 'Geri'] },
    { k: 'ru', n: 'Русский', z: 'RU', l: 'ru', f: 'ru-RU', s: 'kyrillisch', r: ['en'], h: ['Игра не запускается.', 'Повторить', 'Назад'] },
    { k: 'uk', n: 'Українська', z: 'UK', l: 'uk', f: 'uk-UA', s: 'kyrillisch', r: ['en'], h: ['Гра не запускається.', 'Повторити', 'Назад'] },
    { k: 'ar', n: 'العربية', z: 'AR', l: 'ar', f: 'ar-u-nu-latn', s: 'arabisch', rtl: true, r: ['en'], h: ['تعذّر بدء اللعبة.', 'إعادة المحاولة', 'رجوع'] },
    { k: 'ja', n: '日本語', z: 'JA', l: 'ja', f: 'ja-JP', s: 'japanisch', r: ['en'], h: ['ゲームを起動できません。', '再試行', '戻る'] },
    { k: 'ko', n: '한국어', z: 'KO', l: 'ko', f: 'ko-KR', s: 'koreanisch', r: ['en'], h: ['게임을 시작할 수 없습니다.', '다시 시도', '뒤로'] },
    { k: 'zh-Hans', n: '简体中文', z: '简', l: 'zh-Hans', f: 'zh-CN', s: 'chinesisch-hans', r: ['zh-Hant', 'en'], h: ['游戏无法启动。', '重试', '返回'] },
    { k: 'zh-Hant', n: '繁體中文', z: '繁', l: 'zh-Hant', f: 'zh-TW', s: 'chinesisch-hant', r: ['zh-Hans', 'en'], h: ['遊戲無法啟動。', '重試', '返回'] },
    { k: 'id', n: 'Bahasa Indonesia', z: 'ID', l: 'id', f: 'id-ID', s: 'latein', r: ['ms', 'en'], h: ['Game tidak bisa dimulai.', 'Coba lagi', 'Kembali'] },
    { k: 'th', n: 'ไทย', z: 'TH', l: 'th', f: 'th-TH-u-ca-gregory-nu-latn', s: 'thai', r: ['en'], h: ['เกมไม่สามารถเริ่มได้', 'ลองอีกครั้ง', 'ย้อนกลับ'] },
    { k: 'vi', n: 'Tiếng Việt', z: 'VI', l: 'vi', f: 'vi-VN', s: 'latein-ext', r: ['en'], h: ['Trò chơi không khởi động được.', 'Thử lại', 'Quay lại'] },
    { k: 'hi', n: 'हिन्दी', z: 'HI', l: 'hi', f: 'hi-IN-u-nu-latn', s: 'devanagari', r: ['en'], h: ['गेम शुरू नहीं हो रहा है।', 'फिर कोशिश करें', 'वापस'] },
    { k: 'ms', n: 'Bahasa Melayu', z: 'MS', l: 'ms', f: 'ms-MY', s: 'latein', r: ['id', 'en'], h: ['Permainan tidak dapat dimulakan.', 'Cuba lagi', 'Kembali'] },
    { k: 'sv', n: 'Svenska', z: 'SV', l: 'sv', f: 'sv-SE', s: 'latein', r: ['en'], h: ['Spelet startar inte.', 'Försök igen', 'Tillbaka'] },
    { k: 'da', n: 'Dansk', z: 'DA', l: 'da', f: 'da-DK', s: 'latein', r: ['nb', 'en'], h: ['Spillet starter ikke.', 'Prøv igen', 'Tilbage'] },
    { k: 'nb', n: 'Norsk bokmål', z: 'NO', l: 'nb', f: 'nb-NO', s: 'latein', r: ['da', 'en'], h: ['Spillet starter ikke.', 'Prøv igjen', 'Tilbake'] },
    { k: 'fi', n: 'Suomi', z: 'FI', l: 'fi', f: 'fi-FI', s: 'latein', r: ['en'], h: ['Peli ei käynnisty.', 'Yritä uudelleen', 'Takaisin'] },
    { k: 'cs', n: 'Čeština', z: 'CS', l: 'cs', f: 'cs-CZ', s: 'latein-ext', r: ['en'], h: ['Hra se nespouští.', 'Zkusit znovu', 'Zpět'] },
    { k: 'ro', n: 'Română', z: 'RO', l: 'ro', f: 'ro-RO', s: 'latein-ext', r: ['en'], h: ['Jocul nu pornește.', 'Încearcă din nou', 'Înapoi'] },
    { k: 'el', n: 'Ελληνικά', z: 'EL', l: 'el', f: 'el-GR', s: 'griechisch', r: ['en'], h: ['Το παιχνίδι δεν ξεκινά.', 'Δοκίμασε ξανά', 'Πίσω'] },
    { k: 'hu', n: 'Magyar', z: 'HU', l: 'hu', f: 'hu-HU', s: 'latein-ext', r: ['en'], h: ['A játék nem indul el.', 'Újra', 'Vissza'] },
    { k: 'sq', n: 'Shqip', z: 'SQ', l: 'sq', f: 'sq-AL', s: 'latein', r: ['en'], h: ['Loja nuk po niset.', 'Provo përsëri', 'Kthehu'] },
    { k: 'hr', n: 'Hrvatski', z: 'HR', l: 'hr', f: 'hr-HR', s: 'latein-ext', r: ['sr-Latn', 'en'], h: ['Igra se ne pokreće.', 'Pokušaj ponovno', 'Natrag'] },
    { k: 'sr-Latn', n: 'Srpski (latinica)', z: 'SR', l: 'sr-Latn', f: 'sr-Latn-RS', s: 'latein-ext', r: ['hr', 'en'], h: ['Igra se ne pokreće.', 'Pokušaj ponovo', 'Nazad'] }
  ];
  var NACH = {}; LISTE.forEach(function (x) { NACH[x.k] = x; });

  // ältere oder andere Schreibweisen gespeicherter Schlüssel
  var ALIAS = { 'gsw': 'gsw-CH-x-aargau', 'gsw-ch': 'gsw-CH-x-aargau', 'es': 'es-ES', 'pt': 'pt-BR', 'zh': 'zh-Hans', 'zh-cn': 'zh-Hans', 'zh-tw': 'zh-Hant', 'no': 'nb', 'nn': 'nb', 'in': 'id', 'sr': 'sr-Latn' };
  /** gespeicherter Schlüssel → gültiger Katalogschlüssel oder '' */
  function gueltig(k) {
    if (typeof k !== 'string' || !k) return '';
    if (NACH[k]) return k;
    var s = k.replace(/_/g, '-').toLowerCase();
    for (var i = 0; i < LISTE.length; i++) if (LISTE[i].k.toLowerCase() === s) return LISTE[i].k;
    return ALIAS[s] || passend(k);
  }
  /** Gerätesprache (BCP 47) → Katalogschlüssel oder ''. Region und Schrift zählen mit. Die Aargauer Mundart wird nie von selbst gewählt. */
  function passend(tag) {
    var t = String(tag || '').replace(/_/g, '-').toLowerCase().split('-'), l = t[0], schrift = '', region = '';
    for (var i = 1; i < t.length; i++) {
      if (t[i].length === 1) break;                                     // Erweiterungen (-u-…, -x-…)
      if (/^[a-z]{4}$/.test(t[i])) schrift = schrift || t[i];
      else if (/^([a-z]{2}|[0-9]{3})$/.test(t[i])) region = region || t[i].toUpperCase();
    }
    if (l === 'de') return region === 'CH' || region === 'LI' ? 'de-CH' : 'de';
    if (l === 'gsw') return 'de-CH';
    if (l === 'es') return !region || /^(ES|EA|IC|AD|GI|GQ|PH|EH)$/.test(region) ? 'es-ES' : 'es-419';
    if (l === 'pt') return /^(PT|AO|MZ|CV|GW|ST|TL|MO|GQ|LU|CH)$/.test(region) ? 'pt-PT' : 'pt-BR';
    if (l === 'yue') return schrift === 'hans' || region === 'CN' ? 'zh-Hans' : 'zh-Hant';
    if (l === 'zh' || l === 'cmn') return schrift === 'hant' || (schrift !== 'hans' && /^(TW|HK|MO)$/.test(region)) ? 'zh-Hant' : 'zh-Hans';
    if (l === 'no' || l === 'nb' || l === 'nn') return 'nb';
    if (l === 'sr' || l === 'sh') return 'sr-Latn';
    if (l === 'in') return 'id';
    return NACH[l] ? l : '';
  }
  /** erste unterstützte Gerätesprache in der Reihenfolge des Geräts, sonst Englisch */
  function erkenne(liste) {
    var a = liste || (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']);
    for (var i = 0; i < a.length; i++) { var k = passend(a[i]); if (k) return k; }
    return 'en';
  }
  /** alle unterstützten Gerätesprachen, der Reihe nach und jede einmal; bei Schweizer Geräten steht die Aargauer Mundart daneben */
  function geraet(liste) {
    var a = liste || (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || '']), aus = [];
    var dazu = function (k) { if (k && aus.indexOf(k) < 0) aus.push(k); };
    for (var i = 0; i < a.length; i++) { var k = passend(a[i]); dazu(k); if (k === 'de-CH') dazu('gsw-CH-x-aargau'); }
    if (!aus.length) aus.push('en');
    return aus;
  }

  /** gespeicherte Wahl eines Spielstands: { m: 'auto' | 'manuell', k } → { m, k }. neu: noch kein Spielstand auf dem Gerät.
      Spielstände von früher kennen keine Sprache und bleiben auf Deutsch, bis der Spieler selbst wählt. */
  function ausStand(s) {
    var p = s && s.settings && s.settings.sprache, k = p && gueltig(p.k);
    if (p && p.m === 'manuell' && k) return { m: 'manuell', k: k };
    if (p && p.m === 'auto') return { m: 'auto', k: erkenne() };
    if (s && typeof s === 'object' && (s.cars || s.stats || s.profile)) return { m: 'bestand', k: 'de' };
    return { m: 'neu', k: erkenne() };
  }

  var hier = document.currentScript, V = (/[?&]v=([0-9]+)/.exec(hier && hier.src || '') || [])[1] || '';
  var basis = hier && hier.src ? new URL('../data/sprachen/', hier.src).href : 'data/sprachen/';
  var kataloge = {}, laufend = {};
  /** Sprachpaket holen (einmal je Sprache). Schlägt es fehl, kann später neu versucht werden. */
  function lade(k) {
    if (kataloge[k]) return Promise.resolve(kataloge[k]);
    if (laufend[k]) return laufend[k];
    var stop = w.AbortController ? new AbortController() : null, uhr = stop && setTimeout(function () { stop.abort(); }, 20000);      // nur bis zur Antwort: Kommen Daten, darf eine langsame Leitung fertig laden
    laufend[k] = fetch(basis + k + '.json' + (V ? '?v=' + V : ''), { credentials: 'same-origin', signal: stop ? stop.signal : undefined }).then(function (r) {
      clearTimeout(uhr);
      if (!r.ok) throw new Error('Sprachpaket ' + k + ': HTTP ' + r.status);
      return r.json();
    }).then(function (j) {
      if (!j || typeof j !== 'object' || !j.texte) throw new Error('Sprachpaket ' + k + ' ist beschädigt');
      kataloge[k] = j.texte; return j.texte;
    }).finally(function () { clearTimeout(uhr); delete laufend[k]; });
    return laufend[k];
  }
  var kette = function (k) { var a = [k].concat(NACH[k] ? NACH[k].r : []); if (a.indexOf('de') < 0) a.push('de'); return a; };
  /** Sprache für den Service Worker merken und ihre Pakete ablegen, damit sie nach einem Neustart auch ohne Netz da ist */
  function merke(k) {
    if (!w.caches || !navigator.serviceWorker) return;
    caches.open('highway-overdose-v1').then(function (c) {
      var l = kette(k);
      return Promise.all([c.put(new URL('../../__sprache__', basis), new Response(JSON.stringify(l)))].concat(l.map(function (x) {
        var url = basis + x + '.json' + (V ? '?v=' + V : '');
        return caches.match(url).then(function (da) { return da || c.add(url); }).catch(function () { /* ohne Netz: beim nächsten Mal */ });
      })));
    }).catch(function () { /* kein Speicher: Spiel läuft trotzdem */ });
  }
  function setzeWurzel(k) {
    var x = NACH[k] || NACH.en, d = document.documentElement;
    d.lang = x.l; d.dir = x.rtl ? 'rtl' : 'ltr'; d.setAttribute('data-schrift', x.s); d.setAttribute('data-sprache', x.k);
  }

  var stand = null; try { stand = JSON.parse(localStorage.getItem('autobahn.save') || 'null'); } catch (e) { stand = null; }
  var wahl = ausStand(stand), test = '';
  // nur für Prüfungen: ?sprachtest=qps zeigt eine künstlich verlängerte Sprache, ?sprachtest=<code> eine bestimmte. Wird nie gespeichert.
  try { test = new URLSearchParams(location.search).get('sprachtest') || ''; } catch (e) { test = ''; }
  if (test && test !== 'qps' && gueltig(test)) wahl = { m: wahl.m, k: gueltig(test) };

  var S = w.__sprache = {
    LISTE: LISTE, NACH: NACH, gueltig: gueltig, passend: passend, erkenne: erkenne, geraet: geraet, ausStand: ausStand, lade: lade, kette: kette, setzeWurzel: setzeWurzel, merke: merke,
    kataloge: kataloge, wahl: wahl, k: wahl.k, pseudo: test === 'qps', ersatz: '', version: V
  };
  setzeWurzel(S.k);
  // Eigenes Paket zuerst; fehlt es (ohne Netz), das nächste aus der Kette. Die Rückfalltexte halten den Start höchstens kurz auf.
  function erstes(l) { var k = l[0]; return lade(k).then(function () { return k; }, function (e) { if (l.length > 1) return erstes(l.slice(1)); throw e; }); }
  S.bereit = erstes(kette(S.k).concat(['en', 'de']).filter(function (x, i, a) { return a.indexOf(x) === i; })).then(function (k) {
    if (k !== S.k) { S.ersatz = S.k; S.k = k; setzeWurzel(k); } else if (!test) merke(k);
    var rest = kette(k).slice(1).map(function (x) { return lade(x).catch(function () { /* nur Rückfall */ }); });
    return Promise.race([Promise.all(rest), new Promise(function (ok) { setTimeout(ok, 1200); })]);
  });
})(window);
