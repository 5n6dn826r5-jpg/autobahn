// HIGHWAY OVERDOSE – Werbung: nur belohnte Videos, die der Spieler selbst antippt (Münzen verdoppeln,
// einmal weiterfahren, Gratis-Belohnung). Läuft über das Capacitor-Plugin @capacitor-community/admob und ist
// nur aktiv, wenn die App dieses Plugin mitbringt (Android-Test-App, iPhone-App). Im Browser und in der normalen
// Android-App ist alles aus: available() = false, es wird nichts geladen und nichts angezeigt.
import { ADS } from './config.js?v=20261229215352';

const plugin = () => {
  const C = window.Capacitor;
  if (!C || !C.isPluginAvailable || !C.isPluginAvailable('AdMob')) return null;
  return (C.Plugins && C.Plugins.AdMob) || null;
};
const ios = () => { const C = window.Capacitor; return !!(C && C.getPlatform && C.getPlatform() === 'ios'); };

export function createAds({ sound, music }) {
  const S = { init: null, loaded: false, loading: null, busy: false, vol: null };

  const available = () => !!plugin();

  /** Einwilligung (Google UMP): nur fragen, wenn nötig. true = Werbung darf geladen werden (wertet nur das iPhone aus).
      Fehler (offline, keine Nachricht im AdMob-Konto) blockieren die Testanzeigen nicht, echte Werbung schon. */
  async function consent(A) {
    try {
      let info = await A.requestConsentInfo();
      if (info && !info.canRequestAds && !info.isConsentFormAvailable) return !!ADS.test;
      if (info && !info.canRequestAds && info.status === 'REQUIRED') info = await A.showConsentForm();
      return !!(info && info.canRequestAds);
    } catch (e) { console.warn('Werbung: Einwilligung', e); return !!ADS.test; }
  }

  function init() {
    if (!available()) return Promise.resolve(false);
    if (!S.init) {
      S.init = (async () => {
        const A = plugin();
        // iPhone: erst die Einwilligung, dann das Werbe-SDK starten (Vorgabe von Google). Solange sie offen ist: keine Werbung;
        // beim nächsten Tipp auf ein Video wird wieder gefragt.
        if (ios() && !(await consent(A))) { S.init = null; return false; }
        try { await A.initialize({ initializeForTesting: !!ADS.test }); } catch (e) { console.warn('Werbung: Start', e); S.init = null; return false; }
        if (!ios()) await consent(A);
        load();
        return true;
      })();
    }
    return S.init;
  }

  /** nächstes Video vorladen (eins auf Vorrat) */
  function load() {
    if (S.loaded || !available() || !S.init) return Promise.resolve(S.loaded);      // S.init leer: SDK nicht gestartet oder keine Einwilligung
    if (!S.loading) {
      S.loading = plugin().prepareRewardVideoAd({ adId: ios() ? ADS.rewardedIdIos : ADS.rewardedId, isTesting: !!ADS.test })
        .then(() => { S.loaded = true; return true; })
        .catch((e) => { console.warn('Werbung: laden', e); return false; })
        .finally(() => { S.loading = null; });
    }
    return S.loading;
  }

  // Spielton während des Videos aus, danach wie vorher
  function quiet(on) {
    if (on && !S.vol) {
      S.vol = { s: sound.volume, m: music.volume };
      sound.setVolume(0); music.setVolume(0);
    } else if (!on && S.vol) {
      sound.setVolume(S.vol.s); music.setVolume(S.vol.m);
      S.vol = null;
    }
  }

  /** belohntes Video zeigen; true = bis zur Belohnung angesehen, false = abgebrochen, keins da oder Fehler */
  async function show() {
    if (!available() || S.busy) return false;
    S.busy = true;
    let hs = [];
    try {
      if (!(await init())) return false;
      if (!S.loaded) await load();
      if (!S.loaded) return false;
      S.loaded = false;
      const A = plugin();
      let earned = false, fin;
      const done = new Promise((res) => { fin = res; });
      hs = await Promise.all([
        A.addListener('onRewardedVideoAdReward', () => { earned = true; }),
        A.addListener('onRewardedVideoAdDismissed', () => fin()),
        A.addListener('onRewardedVideoAdFailedToShow', () => fin()),
      ]);
      const guard = setTimeout(() => fin(), 180000);        // falls das Plugin nie meldet, dass das Video zu ist
      quiet(true);
      A.showRewardVideoAd().then(() => { earned = true; }).catch(() => fin());
      await done;
      clearTimeout(guard);
      return earned;
    } catch (e) {
      console.warn('Werbung: anzeigen', e);
      return false;
    } finally {
      for (const h of hs) { try { h.remove(); } catch { /* egal */ } }
      quiet(false);
      S.busy = false;
      load();
    }
  }

  return { available, init, show, get busy() { return S.busy; }, get ready() { return S.loaded && !S.busy; } };
}

/** Video-Belohnungen heute: { used, left } je Art (free | xp | wheel | trial), Zähler je Kalendertag im Spielstand */
const PER = { free: 'freePerDay', xp: 'xpPerDay', wheel: 'wheelPerDay', trial: 'trialPerDay' };
export function freeToday(save, kind = 'free') {
  const day = new Date().toLocaleDateString('sv');
  const a = save.ads && save.ads.day === day ? save.ads : { day };
  const used = a[kind] || 0;
  return { day, used, left: Math.max(0, ADS[PER[kind]] - used) };
}
/** eine Video-Belohnung der Art kind verbuchen */
export function countAd(save, kind) {
  const day = new Date().toLocaleDateString('sv');
  if (!save.ads || save.ads.day !== day) save.ads = { day, free: 0, xp: 0, wheel: 0, trial: 0 };
  save.ads[kind] = (save.ads[kind] || 0) + 1;
}
