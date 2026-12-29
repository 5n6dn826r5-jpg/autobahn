// Anzeige nach einem Lesefehler des Spielstands (Laden, Sicherungen und Schreibschutz: save.js).
// Hier wird nur gezeigt und gefragt: Gelöscht wird nichts, neu begonnen nur nach zweiter Bestätigung.
import { ladeStatus, stelleWiederHer, neuBeginnen } from './save.js?v=20261229194542';
import { t, th, datum, ausSpielstand } from './i18n.js?v=20261229194542';

/** h: { save, modal, closeModal, esc, svg, sound, konto() Anmeldung öffnen oder null, erneut() später noch einmal zeigen } */
export function createWiederherstellung(h) {
  const { save, modal, closeModal, esc, svg } = h;
  let gezeigt = '';                       // je Ursache einmal je Sitzung; solange gesperrt ist, immer wieder
  const zeit = (x) => (x ? datum(x, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : t('restore.noDate'));
  // der Sprachstart kennt nur den unlesbaren Stand: Sprache der geladenen Tagessicherung übernehmen
  { const s = ladeStatus(); if (!s.ok && s.quelle) ausSpielstand(save); }
  const neuLaden = () => location.reload();

  function karten(l) {
    return `<div class="wlist">${l.map((x) => `<button class="wkarte" data-key="${esc(x.key)}"><b>${esc(zeit(x.at))}</b><small>${x.info.name ? th('restore.backup.withDriver', { backup: () => x.name, driver: String(x.info.name) }) : esc(x.name)}</small>
      <span>${th('restore.backup.stats', { km: Math.round(x.info.km || 0), runs: Math.round(x.info.runs || 0), cars: x.info.cars, coins: Math.round(x.info.coins || 0) })}</span></button>`).join('')}</div>`;
  }
  /** Sicherung auswählen. zurueck: Weg zurück zur Ausgangsfrage */
  function waehlen(zurueck, fest) {
    const l = ladeStatus().sicherungen;
    modal(`<div class="wbox"><h3>${th('restore.pick.title')}</h3><p class="note">${l.length ? th('restore.pick.text') : th('restore.pick.empty')}</p>
      ${karten(l)}<p class="err" role="alert" id="wmsg"></p><button class="carbtn wide" data-w="zurueck">${th('common.back')}</button></div>`, (c) => {
      c.querySelector('[data-w="zurueck"]').addEventListener('click', zurueck);
      c.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => {
        c.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        if (stelleWiederHer(save, b.dataset.key)) { neuLaden(); return; }
        c.querySelectorAll('button').forEach((x) => { x.disabled = false; });
        c.querySelector('#wmsg').textContent = t('restore.pick.failed');
      }));
    }, { fest });
  }
  function neuFrage() {
    modal(`<div class="wbox"><h3>${th('restore.startOver.title')}</h3><p class="note">${th('restore.startOver.text')}</p>
      <p class="err" role="alert" id="wmsg"></p><div class="pbtns"><button class="carbtn" data-w="nein">${th('common.back')}</button><button class="carbtn danger" data-w="ja">${th('restore.startOver.button')}</button></div></div>`, (c) => {
      c.querySelector('[data-w="nein"]').addEventListener('click', () => zeigen());
      c.querySelector('[data-w="ja"]').addEventListener('click', () => {
        if (neuBeginnen(save)) closeModal();
        else c.querySelector('#wmsg').textContent = t('restore.startOver.failed');
      });
    }, { fest: true });
  }
  function zeigen() {
    const s = ladeStatus();
    if (s.ok) return false;
    gezeigt = s.grund;
    if (s.grund === 'zugriff') {
      modal(`<div class="wbox"><div class="wic">${svg('lock', 30)}</div><h3>${th('restore.blocked.title')}</h3><p class="note">${th('restore.blocked.text')}</p>
        <button class="carbtn go wide" data-close>${th('restore.blocked.ok')}</button></div>`);
      return true;
    }
    if (s.grund === 'fenster') {
      modal(`<div class="wbox"><div class="wic">${svg('swap', 30)}</div><h3>${th('restore.window.title')}</h3><p class="note">${th('restore.window.text')}</p>
        <button class="carbtn go wide" data-w="neu">${th('restore.window.reload')}</button></div>`, (c) => c.querySelector('[data-w="neu"]').addEventListener('click', neuLaden));
      return true;
    }
    if (!s.gesperrt) {
      // Tagessicherung ist geladen: nur Bescheid geben
      modal(`<div class="wbox"><div class="wic ok">${svg('check', 30)}</div><h3>${th('restore.recovered.title')}</h3><p class="note">${th('restore.recovered.text', { time: () => zeit(s.at) })}</p>
        ${s.sicherungen.length > 1 ? `<button class="carbtn wide" data-w="andere">${th('restore.recovered.other')}</button>` : ''}<button class="carbtn go wide" data-close>${th('restore.recovered.continue')}</button></div>`, (c) => {
        c.querySelector('[data-w="andere"]')?.addEventListener('click', () => waehlen(() => zeigen(), false));
      });
      return true;
    }
    // nichts Lesbares geladen: gespeichert wird erst wieder nach einer Entscheidung
    modal(`<div class="wbox"><div class="wic">${svg('info', 30)}</div><h3>${th('restore.unreadable.title')}</h3><p class="note">${th('restore.unreadable.text')}</p>
      <div class="wwege">${s.sicherungen.length ? `<button class="carbtn go wide" data-w="sicherung">${th('restore.unreadable.load', { count: s.sicherungen.length })}</button>` : ''}${h.konto ? `<button class="carbtn${s.sicherungen.length ? '' : ' go'} wide" data-w="konto">${th('restore.unreadable.signIn')}</button>` : ''}
      <button class="carbtn wide" data-w="neu">${th('restore.startOver.button')}</button></div></div>`, (c) => {
      c.querySelector('[data-w="sicherung"]')?.addEventListener('click', () => waehlen(() => zeigen(), true));
      c.querySelector('[data-w="konto"]')?.addEventListener('click', () => { h.erneut(); h.konto(); });
      c.querySelector('[data-w="neu"]').addEventListener('click', () => neuFrage());
    }, { fest: true });
    return true;
  }
  return {
    zeigen,
    bereit() { const s = ladeStatus(); return !s.ok && (gezeigt !== s.grund || (s.gesperrt && s.grund === 'unlesbar')); },
    /** Zeile in den Einstellungen (Konto), solange nach einem Lesefehler etwas zu klären ist */
    zeile() {
      const s = ladeStatus();
      if (s.ok) return '';
      const stand = s.grund === 'zugriff' ? th('restore.blocked.title') : s.grund === 'fenster' ? th('restore.row.window') : s.gesperrt ? th('restore.row.unreadable') : th('restore.row.recovered', { time: () => zeit(s.at) });
      return `<button class="set row giftrow wzeile" id="setwied">${svg('info', 22)}<span>${th('restore.row.title')}<small>${stand}</small></span><i aria-hidden="true">${svg('right', 18)}</i></button>`;
    },
  };
}
