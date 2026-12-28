// Sprachauswahl: Knopf im Hauptmenü, Eintrag in den Einstellungen, Auswahlseite mit Suche und Vorschau, Hinweis beim ersten Start.
// Antippen zeigt nur eine Vorschau; umgestellt und gespeichert wird erst mit „Übernehmen“. Ein Wechsel ändert Texte, Formate und
// Schreibrichtung, sonst nichts (keine Fahrt, kein Kauf, keine Belohnung).
import { t, tIn, SPRACHEN, sprachInfo, sprache, wahl, erkannt, geraetesprachen, ladeSprache, waehle, wende, verwirf, beiWechsel, fehltPaket } from './i18n.js?v=20261228050039';

const svg = (p, n = 22) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const GLOBUS = '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3z"/>';
const ZU = '<path d="M6 6l12 12M18 6 6 18"/>', LUPE = '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>', HAKEN = '<path d="M5 12.5l4.2 4.2L19 7"/>';
const RECHTS = '<path d="M9 5l7 7-7 7"/>', GERAET = '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>', RUECK = '<path d="M8 5 4 9l4 4"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>';
export const globus = (n) => svg(GLOBUS, n);

// Suchwörter zusätzlich zu Eigenname, übersetztem Namen und Kürzel: übliche andere Namen, englisch, deutsch, ohne Sonderzeichen
const DE = 'deutsch german allemand tedesco aleman alemao duits niemiecki almanca nemecky ドイツ语 德语 немецкий ألمانية gjermanisht njemacki nemacki';
const SUCHE = {
  en: 'englisch anglais inglese ingles engels angielski ingilizce английский إنجليزية 英語 英语 영어 anglisht us uk usa',
  de: `${DE} deutschland oesterreich austria`,
  'de-CH': `${DE} schweiz schweizer hochdeutsch swiss suisse svizzera switzerland ch schriftdeutsch`,
  'gsw-CH-x-aargau': `${DE} aargau aargauerdütsch aargauerduetsch aargauertütsch aargauertuetsch aargauer mundart dialekt schweizerdeutsch schwiiz schwiizerduetsch schwizerdütsch schwyzerdütsch swiss german suisse allemand svizzero ag gsw aarau lenzburg suhr hunzenschwil`,
  fr: 'französisch franzoesisch french francese frances suisse romande', it: 'italienisch italian italien ticino', 'es-ES': 'spanisch spanish espagnol castellano espana', 'es-419': 'spanisch spanish espagnol castellano latam lateinamerika latin america mexico argentina colombia mx',
  'pt-BR': 'portugiesisch portuguese brasilianisch brazil brasilien', 'pt-PT': 'portugiesisch portuguese portugal', nl: 'niederländisch niederlaendisch dutch holländisch hollaendisch vlaams flämisch belgie', pl: 'polnisch polish polonais', tr: 'türkisch tuerkisch turkish turc turkce',
  ru: 'russisch russian russkij russki', uk: 'ukrainisch ukrainian ukrainska', ar: 'arabisch arabic arabe al-arabiya', ja: 'japanisch japanese nihongo jp', ko: 'koreanisch korean hangugeo hangul kr', 'zh-Hans': 'chinesisch chinese vereinfacht simplified zhongwen mandarin cn hans', 'zh-Hant': 'chinesisch chinese traditionell traditional zhongwen taiwan hongkong tw hk hant',
  id: 'indonesisch indonesian', th: 'thailändisch thailaendisch thai', vi: 'vietnamesisch vietnamese tieng viet vn', hi: 'hindi indisch indian', ms: 'malaiisch malay malaysia melayu', sv: 'schwedisch swedish se', da: 'dänisch daenisch danish dk', nb: 'norwegisch norwegian norsk no', fi: 'finnisch finnish', cs: 'tschechisch czech cestina cz', ro: 'rumänisch rumaenisch romanian romana moldau', el: 'griechisch greek ellinika gr', hu: 'ungarisch hungarian magyar',
  sq: 'albanisch albanian albanais kosovo shqiperi al', hr: 'kroatisch croatian hrvatska', 'sr-Latn': 'serbisch serbian latein latin srbija rs',
};
/** Suchform: klein, ohne Akzente, Sonderbuchstaben auf Grundbuchstaben */
export const suchform = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652\u0640]/g, '').replace(/ß/g, 'ss').replace(/ı/g, 'i').replace(/ø/g, 'o').replace(/đ/g, 'd').replace(/ł/g, 'l').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/[أإآ]/g, 'ا').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const nameHier = (k) => t(`language.name.${k}`);
/** Passt eine Sprache zur Eingabe? Jedes eingegebene Wort muss am Anfang eines Wortes stehen (Zeichenschriften: irgendwo). */
export function passt(l, eingabe) {
  const e = suchform(eingabe); if (!e) return true;
  const feld = ` ${suchform([l.n, nameHier(l.k), l.k, l.z, SUCHE[l.k] || ''].join(' '))} `;
  return e.split(' ').every((w) => feld.includes(` ${w}`) || (/[^\u0000-\u024f]/.test(w) && feld.includes(w)));
}
const sortiert = () => [...SPRACHEN].sort((a, b) => a.n.localeCompare(b.n, 'de'));
const eigen = (l) => `<bdi lang="${l.l}" dir="${l.rtl ? 'rtl' : 'ltr'}">${l.n}</bdi>`;

export function createSprachmenue({ stage, save, speichern, klang = () => {}, offenMelden = () => {} }) {
  const bau = (html) => { const x = document.createElement('template'); x.innerHTML = html.trim(); return x.content.firstChild; };
  // allererster Start auf diesem Gerät (main.js hat die erkannte Sprache schon als „Automatisch“ im Spielstand festgehalten)
  const neu = wahl().m === 'neu';

  // ---------------------------------------------------------------- Knopf im Hauptmenü
  const pille = bau(`<button id="sprachpille" data-ui aria-haspopup="dialog">${svg(GLOBUS, 19)}<b translate="no"></b><i hidden></i></button>`);
  function malePille() {
    pille.querySelector('b').textContent = sprachInfo().z;
    pille.setAttribute('aria-label', t('language.pill', { name: sprachInfo().n }));
    pille.querySelector('i').hidden = !!save.settings.sprache || wahl().m !== 'bestand';      // Spielstände von früher: einmal darauf hinweisen
  }
  pille.addEventListener('click', (e) => { e.stopPropagation(); if (!pille.closest('#title')?.classList.contains('show')) return; klang(); oeffne(); });
  /** Eintrag für die Einstellungen (HTML), Klick über bindeZeile() */
  const zeileHTML = () => `<button type="button" class="sprachzeile" aria-haspopup="dialog">${svg(GLOBUS, 26)}<span><small>${t('language.setting')}</small><b lang="${sprachInfo().l}" translate="no">${sprachInfo().n}</b></span>${svg(RECHTS, 20)}</button>`;
  const bindeZeile = (wurzel) => wurzel.querySelector('.sprachzeile')?.addEventListener('click', () => { klang(); oeffne(); });

  // ---------------------------------------------------------------- Auswahlseite
  const el = bau(`<section id="sprachmenue" data-ui role="dialog" aria-modal="true" aria-labelledby="smtitel" hidden>
    <header class="smkopf">${svg(GLOBUS, 26)}<h2 id="smtitel"></h2><button type="button" class="smzu" data-zu>${svg(ZU, 24)}</button></header>
    <div class="smsuche">${svg(LUPE)}<input type="search" id="smeingabe" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"><button type="button" class="smleer" hidden>${svg(ZU, 18)}</button></div>
    <div class="smliste" role="radiogroup" aria-labelledby="smtitel"></div>
    <div class="smvor" role="group" aria-live="polite" hidden></div></section>`);
  stage.append(el);
  const $ = (s) => el.querySelector(s), liste = $('.smliste'), feld = $('#smeingabe'), vor = $('.smvor');
  let gewaehlt = null, woher = null, zug = 0, lauf = 0;                // gewaehlt: { m, k } in der Vorschau
  const aktiv = () => (save.settings.sprache?.m === 'auto' ? { m: 'auto', k: sprache() } : { m: 'manuell', k: sprache() });

  function zeile(l, art = '') {
    const a = aktiv(), hier = nameHier(l.k), auto = art === 'auto';
    const an = auto ? a.m === 'auto' : l.k === a.k && (a.m !== 'auto' || art === 'aktuell');
    const w = gewaehlt && (auto ? gewaehlt.m === 'auto' : gewaehlt.m !== 'auto' && gewaehlt.k === l.k);
    const kopf = auto ? `<b>${t('language.device')}</b><small>${eigen(l)}</small>` : `<b translate="no">${eigen(l)}</b>${suchform(hier) === suchform(l.n) ? '' : `<small>${hier}</small>`}`;
    return `<button type="button" class="smz${w ? ' wahl' : ''}" role="radio" aria-checked="${an}" data-k="${l.k}" data-m="${auto ? 'auto' : 'manuell'}">${auto ? svg(GERAET) : ''}<span class="smn">${kopf}</span>${an ? `<span class="smh">${svg(HAKEN, 16)}</span>` : ''}</button>`;
  }
  function maleListe() {
    const q = feld.value.trim(), alle = sortiert(), mit = alle.filter((l) => passt(l, q)), hoch = liste.scrollTop;
    $('.smleer').hidden = !feld.value;
    let h = '';
    if (!q) {
      const nach = (k) => alle.find((l) => l.k === k), a = sprache();
      const tipp = geraetesprachen().filter((k) => k !== a);
      h += zeile(nach(erkannt()), 'auto') + `<h3>${t('language.current')}</h3>${zeile(nach(a), 'aktuell')}`;
      if (tipp.length) h += `<h3>${t('language.suggested')}</h3>${tipp.map((k) => zeile(nach(k))).join('')}`;
      h += `<h3>${t('language.all')}</h3>`;
    }
    liste.innerHTML = h + (mit.length ? mit.map((l) => zeile(l)).join('') : `<p class="smnix">${t('language.none')}</p>`);
    liste.scrollTop = hoch;
  }
  function maleKopf() {
    $('#smtitel').textContent = t('language.title');
    $('[data-zu]').setAttribute('aria-label', t('common.close'));
    feld.placeholder = t('language.search'); feld.setAttribute('aria-label', t('language.search'));
    $('.smleer').setAttribute('aria-label', t('language.clear'));
  }

  /** Antippen: zwei Spielsätze in der neuen Sprache zeigen. Die Seite selbst bleibt in der bisherigen, verständlichen Sprache. */
  const abbruch = () => { if (lauf) { lauf = 0; verwirf(); } };      // „Übernehmen“ lädt noch: die neue Entscheidung des Spielers gilt
  async function vorschau(m, k) {
    abbruch();
    const id = ++zug, l = sprachInfo(k); gewaehlt = { m, k };
    liste.querySelectorAll('.smz').forEach((z) => z.classList.toggle('wahl', z.dataset.k === k && z.dataset.m === m));
    const knoepfe = (ja, an) => `<div class="smkn"><button type="button" class="smknopf" data-ab>${svg(ZU, 20)}${t('common.cancel')}</button><button type="button" class="smknopf go" data-ja lang="${l.l}" dir="${l.rtl ? 'rtl' : 'ltr'}"${an ? '' : ' disabled'}>${svg(HAKEN, 22)}<span translate="no">${ja}</span></button></div>`;
    const kopf = `<small>${t('language.preview')} · ${eigen(l)}</small>`;
    vor.innerHTML = `${kopf}<div class="smsatz"><span>${t('common.loading')}</span></div>${knoepfe('…', false)}`; vor.hidden = false;
    try {
      await ladeSprache(k); if (id !== zug) return;
      vor.innerHTML = `${kopf}<div class="smsatz" lang="${l.l}" dir="${l.rtl ? 'rtl' : 'ltr'}" translate="no"><b></b><span></span></div>${knoepfe('', true)}`;
      vor.querySelector('.smsatz b').textContent = tIn(k, 'start.hint.drag'); vor.querySelector('.smsatz span').textContent = tIn(k, 'language.sample.again');
      vor.querySelector('[data-ja] span').textContent = tIn(k, 'language.apply');
    } catch {
      if (id !== zug) return;
      vor.innerHTML = `${kopf}<div class="smsatz"><span class="smfehl">${t('language.missing', { name: sprachInfo().n })}</span></div>${knoepfe(l.z, false)}`;
    }
    const z = liste.querySelector('.smz.wahl'); if (z) z.scrollIntoView({ block: 'nearest' });
  }
  function keineVorschau() { abbruch(); zug++; gewaehlt = null; vor.hidden = true; vor.replaceChildren(); liste.querySelectorAll('.wahl').forEach((z) => z.classList.remove('wahl')); }

  async function uebernehmen() {
    if (!gewaehlt) return;
    const alt = save.settings.sprache ? { ...save.settings.sprache } : null, altK = sprache(), { m, k } = gewaehlt;
    const b = vor.querySelector('[data-ja]'); if (b) b.disabled = true;
    const nr = lauf = ++zug, r = await waehle(save, m, k);
    if (lauf === nr) lauf = 0;
    if (r === 'ueberholt') return;
    if (r !== 'ok') { vorschau(m, k); return; }
    speichern(); malePille(); schliesse();
    if (altK !== sprache()) zeigeRueck(alt, altK);
  }

  function oeffne(k = null) {
    if (!el.hidden) return;
    // über der Installationsseite liegt nur, was in ihr steckt oder nach ihr kommt
    const tor = document.getElementById('gate'); (tor ? tor.parentNode : stage).append(el); el.classList.toggle('fest', !!tor);
    woher = document.activeElement; feld.value = ''; keineVorschau(); maleKopf(); maleListe(); liste.scrollTop = 0;
    el.hidden = false; offenMelden(true);
    requestAnimationFrame(() => (liste.querySelector('[aria-checked="true"]') || $('[data-zu]')).focus({ preventScroll: true }));
    if (k) vorschau('manuell', k);
  }
  function schliesse() {
    if (el.hidden) return;
    keineVorschau(); el.hidden = true; feld.blur(); offenMelden(false);
    if (woher?.isConnected) woher.focus({ preventScroll: true }); woher = null;
  }
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    const z = e.target.closest('.smz');
    if (z) { klang(); vorschau(z.dataset.m, z.dataset.k); return; }
    if (e.target.closest('[data-ja]')) { klang(); uebernehmen(); return; }
    if (e.target.closest('[data-ab]')) { const v = liste.querySelector('.wahl'); keineVorschau(); v?.focus({ preventScroll: true }); return; }
    if (e.target.closest('.smleer')) { feld.value = ''; maleListe(); feld.focus(); return; }
    if (e.target.closest('[data-zu]')) schliesse();
  });
  feld.addEventListener('input', () => { liste.scrollTop = 0; maleListe(); });
  el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter' && e.target === feld) { const z = liste.querySelectorAll('.smz'); if (z.length === 1) z[0].click(); feld.blur(); return; }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const l = [...liste.querySelectorAll('.smz')], i = l.indexOf(document.activeElement);
    const n = e.key === 'ArrowDown' ? l[i + 1] : i > 0 ? l[i - 1] : feld; if (n) { e.preventDefault(); n.focus(); }
  });
  for (const a of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove']) el.addEventListener(a, (e) => e.stopPropagation(), { passive: true });

  // ---------------------------------------------------------------- Rückgängig (kurz nach dem Wechsel)
  let rueck = null, rueckUhr = 0;
  const rueckWeg = () => { clearTimeout(rueckUhr); rueck?.remove(); rueck = null; };
  function zeigeRueck(alt, altK) {
    rueckWeg(); const l = sprachInfo(altK);
    rueck = bau(`<div id="sprachrueck" data-ui role="status"><span></span><button type="button" class="smknopf">${svg(RUECK, 20)}<span translate="no">${eigen(l)}</span></button></div>`);
    const male = () => { if (!rueck) return; rueck.querySelector('span').textContent = t('language.changed'); rueck.querySelector('button').setAttribute('aria-label', t('language.undo', { name: l.n })); };
    const tor = document.getElementById('gate'); male(); (tor ? tor.parentNode : stage).append(rueck); rueck.classList.toggle('fest', !!tor);
    rueck.querySelector('button').addEventListener('click', async (e) => {
      e.stopPropagation(); klang(); rueckWeg();
      if (await wende(altK) !== 'ok') return;
      if (alt) save.settings.sprache = alt; else delete save.settings.sprache;
      wahl().m = alt ? alt.m : 'bestand'; wahl().k = altK;
      speichern(); malePille();
    });
    rueckUhr = setTimeout(rueckWeg, 9000);
  }

  // ---------------------------------------------------------------- erster Start: erkannte Sprache einmal bestätigen
  let hinweis = null;
  function hinweisWeg() { if (!hinweis) return; hinweis.remove(); hinweis = null; offenMelden(false); }
  function zeigeHinweis() {
    if (!neu || hinweis || save.settings.spracheGezeigt) return false;
    save.settings.spracheGezeigt = true; speichern();
    const ag = sprache() === 'de-CH', l = sprachInfo();
    hinweis = bau(`<div id="sprachhinweis" data-ui><div class="shk" role="dialog" aria-modal="true" aria-labelledby="shname">
      <div class="sht">${svg(GLOBUS, 30)}<span><small>${t('language.setting')}</small><b id="shname" translate="no">${eigen(l)}</b></span></div>
      <div class="shb"><button type="button" class="smknopf go" data-weiter>${svg(HAKEN, 22)}${t('common.next')}</button>${ag ? '<button type="button" class="smknopf" data-ag lang="gsw-CH" translate="no">Schwiizerdütsch (Aargau)</button>' : ''}<button type="button" class="smknopf" data-andere>${svg(GLOBUS, 20)}${t('language.change')}</button></div></div></div>`);
    stage.append(hinweis); offenMelden(true);
    hinweis.addEventListener('click', (e) => {
      e.stopPropagation(); const b = e.target.closest('button');
      if (!b && e.target !== hinweis) return;
      klang(); hinweisWeg();
      if (b?.matches('[data-andere]')) oeffne(); else if (b?.matches('[data-ag]')) oeffne('gsw-CH-x-aargau');
    });
    for (const a of ['pointerdown', 'pointermove', 'touchstart', 'touchmove']) hinweis.addEventListener(a, (e) => e.stopPropagation(), { passive: true });
    return true;
  }
  /** Beim Start fehlte das gewählte Paket (ohne Netz): sagen, welche Sprache gerade einspringt */
  addEventListener('online', async () => { const k = fehltPaket(); if (k && await wende(k) === 'ok') { rueckWeg(); malePille(); } });
  const paketFehlt = () => (fehltPaket() ? t('language.fallback', { wanted: sprachInfo(fehltPaket()).n, name: sprachInfo().n }) : '');

  /** einmal nach dem Start zeigen, mit Knopf zur Sprachauswahl */
  function zeigeFehlt() {
    if (!paketFehlt() || rueck) return false;
    rueck = bau(`<div id="sprachrueck" data-ui role="status"><span></span><button type="button" class="smknopf">${svg(GLOBUS, 20)}<span></span></button></div>`);
    rueck.querySelector('span').textContent = paketFehlt(); rueck.querySelector('button span').textContent = t('language.change');
    rueck.querySelector('button').addEventListener('click', (e) => { e.stopPropagation(); klang(); rueckWeg(); oeffne(); });
    stage.append(rueck); clearTimeout(rueckUhr); rueckUhr = setTimeout(rueckWeg, 9000);
    return true;
  }

  addEventListener('ho-sprache', () => oeffne()); if (globalThis.__sprachwunsch) queueMicrotask(() => oeffne());   // Knopf auf der Installationsseite
  // Betriebsart „Gerätesprache“: ändert der Spieler die Sprache seines Handys, zieht das Spiel sofort nach
  addEventListener('languagechange', async () => {
    if (save.settings.sprache?.m !== 'auto' || erkannt() === sprache()) return;
    if (await waehle(save, 'auto') === 'ok') { speichern(); malePille(); }
  });
  beiWechsel(() => { malePille(); if (!el.hidden) { maleKopf(); maleListe(); } });
  malePille();
  return { pille, oeffne, schliesse, offen: () => !el.hidden, zeileHTML, bindeZeile, zeigeHinweis, hinweisWeg, paketFehlt, zeigeFehlt };
}
