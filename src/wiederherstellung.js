// Anzeige nach einem Lesefehler des Spielstands (Laden, Sicherungen und Schreibschutz: save.js).
// Hier wird nur gezeigt und gefragt: Gelöscht wird nichts, neu begonnen nur nach zweiter Bestätigung.
import { ladeStatus, stelleWiederHer, neuBeginnen } from './save.js?v=20261224112555';

/** h: { save, modal, closeModal, esc, svg, sound, konto() Anmeldung öffnen oder null, erneut() später noch einmal zeigen } */
export function createWiederherstellung(h) {
  const { save, modal, closeModal, esc, svg } = h;
  let gezeigt = '';                       // je Ursache einmal je Sitzung; solange gesperrt ist, immer wieder
  const zeit = (t) => (t ? new Date(t).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'ohne Datum');
  const zahl = (n) => Math.round(n || 0).toLocaleString('de-DE');
  const neuLaden = () => location.reload();

  function karten(l) {
    return `<div class="wlist">${l.map((x) => `<button class="wkarte" data-key="${esc(x.key)}"><b>${zeit(x.at)}</b><small>${esc(x.name)}${x.info.name ? ` · ${esc(x.info.name)}` : ''}</small>
      <span>${zahl(x.info.km)} km · ${zahl(x.info.runs)} ${x.info.runs === 1 ? 'Fahrt' : 'Fahrten'} · ${zahl(x.info.cars)} ${x.info.cars === 1 ? 'Auto' : 'Autos'} · ${zahl(x.info.coins)} Münzen</span></button>`).join('')}</div>`;
  }
  /** Sicherung auswählen. zurueck: Weg zurück zur Ausgangsfrage */
  function waehlen(zurueck, fest) {
    const l = ladeStatus().sicherungen;
    modal(`<div class="wbox"><h3>Sicherung laden</h3><p class="note">${l.length ? 'Wähle den Stand, mit dem du weiterspielen willst. Der jetzige bleibt als Sicherung liegen.' : 'Auf diesem Gerät liegt keine lesbare Sicherung.'}</p>
      ${karten(l)}<p class="err" role="alert" id="wmsg"></p><button class="carbtn wide" data-w="zurueck">Zurück</button></div>`, (c) => {
      c.querySelector('[data-w="zurueck"]').addEventListener('click', zurueck);
      c.querySelectorAll('[data-key]').forEach((b) => b.addEventListener('click', () => {
        c.querySelectorAll('button').forEach((x) => { x.disabled = true; });
        if (stelleWiederHer(save, b.dataset.key)) { neuLaden(); return; }
        c.querySelectorAll('button').forEach((x) => { x.disabled = false; });
        c.querySelector('#wmsg').textContent = 'Diese Sicherung ließ sich nicht laden. Es wurde nichts verändert.';
      }));
    }, { fest });
  }
  function neuFrage() {
    modal(`<div class="wbox"><h3>Wirklich neu beginnen?</h3><p class="note">Du startest ohne Autos, Münzen und Rekorde. Die Kopie deines alten Spielstands bleibt auf diesem Gerät liegen.</p>
      <p class="err" role="alert" id="wmsg"></p><div class="pbtns"><button class="carbtn" data-w="nein">Zurück</button><button class="carbtn danger" data-w="ja">Neu beginnen</button></div></div>`, (c) => {
      c.querySelector('[data-w="nein"]').addEventListener('click', () => zeigen());
      c.querySelector('[data-w="ja"]').addEventListener('click', () => {
        if (neuBeginnen(save)) closeModal();
        else c.querySelector('#wmsg').textContent = 'Das hat nicht geklappt: Der Gerätespeicher ist voll oder gesperrt.';
      });
    }, { fest: true });
  }
  function zeigen() {
    const s = ladeStatus();
    if (s.ok) return false;
    gezeigt = s.grund;
    if (s.grund === 'zugriff') {
      modal(`<div class="wbox"><div class="wic">${svg('lock', 30)}</div><h3>Speichern ist blockiert</h3><p class="note">Dein Browser erlaubt dem Spiel keinen Speicher. Du kannst fahren, aber nach dem Schließen ist alles weg. Erlaube Websitedaten für diese Seite oder verlasse den privaten Modus.</p>
        <button class="carbtn go wide" data-close>Verstanden</button></div>`);
      return true;
    }
    if (s.grund === 'fenster') {
      modal(`<div class="wbox"><div class="wic">${svg('swap', 30)}</div><h3>Zweites Fenster offen</h3><p class="note">Das Spiel läuft in einem anderen Fenster mit einem anderen Profil. Damit nichts überschrieben wird, speichert dieses Fenster nicht mehr.</p>
        <button class="carbtn go wide" data-w="neu">Neu laden</button></div>`, (c) => c.querySelector('[data-w="neu"]').addEventListener('click', neuLaden));
      return true;
    }
    if (!s.gesperrt) {
      // Tagessicherung ist geladen: nur Bescheid geben
      modal(`<div class="wbox"><div class="wic ok">${svg('check', 30)}</div><h3>Spielstand wiederhergestellt</h3><p class="note">Dein letzter Spielstand war beschädigt. Du spielst jetzt mit der Sicherung vom <b>${zeit(s.at)}</b>. Was du danach gefahren oder gekauft hast, fehlt. Die beschädigte Datei haben wir aufgehoben.</p>
        ${s.sicherungen.length > 1 ? '<button class="carbtn wide" data-w="andere">Andere Sicherung wählen</button>' : ''}<button class="carbtn go wide" data-close>Weiterspielen</button></div>`, (c) => {
        c.querySelector('[data-w="andere"]')?.addEventListener('click', () => waehlen(() => zeigen(), false));
      });
      return true;
    }
    // nichts Lesbares geladen: gespeichert wird erst wieder nach einer Entscheidung
    modal(`<div class="wbox"><div class="wic">${svg('info', 30)}</div><h3>Spielstand nicht lesbar</h3><p class="note">Dein Spielstand auf diesem Gerät ist beschädigt. Wir haben nichts überschrieben. Bis du dich entscheidest, wird nicht gespeichert.</p>
      <div class="wwege">${s.sicherungen.length ? `<button class="carbtn go wide" data-w="sicherung">Sicherung laden (${s.sicherungen.length})</button>` : ''}${h.konto ? `<button class="carbtn${s.sicherungen.length ? '' : ' go'} wide" data-w="konto">Mit Konto anmelden</button>` : ''}
      <button class="carbtn wide" data-w="neu">Neu beginnen</button></div></div>`, (c) => {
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
      const t = s.grund === 'zugriff' ? 'Speichern ist blockiert' : s.grund === 'fenster' ? 'Dieses Fenster speichert nicht' : s.gesperrt ? 'Nicht lesbar, es wird nicht gespeichert' : `Sicherung vom ${zeit(s.at)} geladen`;
      return `<button class="set row giftrow wzeile" id="setwied">${svg('info', 22)}<span>Spielstand<small>${t}</small></span><i aria-hidden="true">${svg('right', 18)}</i></button>`;
    },
  };
}
