// Bestätigungsseite: die Rückgabe von Supabase Auth (#access_token=… oder Fehlerangaben) sofort aus der Adressleiste nehmen,
// noch bevor die Seite gezeichnet wird. Der Wert bleibt nur im Speicher dieses Skripts und wird genau einmal an die
// Prüfung (src/bestaetigung.js) übergeben. Keine Ablage in localStorage oder sessionStorage, keine Ausgabe.
(() => {
  'use strict';
  let ret = { hash: location.hash.slice(1), search: location.search.slice(1) };
  if (ret.hash || ret.search) {
    try { history.replaceState(null, '', location.pathname); } catch { /* ältere Browser: Prüfung läuft trotzdem */ }
  }
  Object.defineProperty(window, 'hoTakeReturn', {
    configurable: true,
    value: () => {
      const r = ret || { hash: '', search: '' };
      ret = null;
      delete window.hoTakeReturn;
      return r;
    },
  });
})();
