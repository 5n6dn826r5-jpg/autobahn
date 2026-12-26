// Garage: Besitzfilter, Suche, Sortierung, Marke, Kategorie, Favoriten – und die Übersicht als Raster oder Liste.
// Rein zum Finden und Ansehen: Antippen zeigt ein Auto, ausgerüstet wird erst mit „Fahren“ in der 3D-Ansicht.
import { VEHICLES, carState } from './career.js?v=20261226051401';

export const GF_TABS = [['all', 'Alle'], ['own', 'Im Besitz'], ['not', 'Nicht im Besitz']];
export const ANSICHTEN = [['3d', 'Einzelansicht in 3D', 'wuerfel'], ['raster', 'Raster', 'raster'], ['liste', 'Liste', 'zeilen']];
// Schlüssel, Name, übliche Richtung (1 = aufsteigend)
export const SORTEN = [['frei', 'Freischaltung', 1], ['preis', 'Preis', 1], ['ps', 'Leistung (PS)', -1], ['vmax', 'Höchsttempo', -1], ['name', 'Name', 1]];
export const ARTEN = [['', 'Alle Kategorien'], ['kauf', 'Kaufautos'], ['jetzt', 'Jetzt kaufbar'], ['pass', 'Battle Pass'], ['sonder', 'Sonderaufgaben']];
export const MARKEN = [...new Map(VEHICLES.map((v) => [v.brand, v.brandName])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'de'));

const KEY = 'ho.garage.filter';      // eigener Schlüssel: der Spielstand bleibt unberührt
const glatt = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
const TEXT = VEHICLES.map((v) => glatt(`${v.brandName} ${v.model} ${v.name} ${v.perf || ''} ${v.perfName || ''}`));

/** Filterzustand je Profil: Besitzfilter, Suche, Sortierung, Ansicht, zuletzt gesehenes Auto und Rollstand je Besitzfilter */
export function ladeFilter(pid = '') {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(KEY)); } catch { /* unlesbar: von vorn */ }
  const alle = o && o.profile && typeof o.profile === 'object' ? o.profile : o && typeof o === 'object' && o.f ? { '': o } : {};
  const g = alle[pid] || (pid && alle['']) || {};          // vor der Profil-Einrichtung gewählte Filter gehen mit
  const aus = (l, v, d) => (l.some(([k]) => k === v) ? v : d);
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  return {
    f: aus(GF_TABS, g.f, 'all'), pos: obj(g.pos), roll: obj(g.roll), sort: aus(SORTEN, g.sort, 'frei'), dir: g.dir === -1 ? -1 : 1,
    marke: aus(MARKEN, g.marke, ''), art: aus(ARTEN, g.art, ''), fav: g.fav === true, q: typeof g.q === 'string' ? g.q.slice(0, 30) : '',
    ansicht: aus(ANSICHTEN, g.ansicht, '3d'),
  };
}
export function sichereFilter(pid, g) {
  try {
    let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch { /* neu */ }
    const alle = o && o.profile && typeof o.profile === 'object' ? o.profile : {};
    if (pid) delete alle[''];
    delete alle[pid]; alle[pid || ''] = g;                  // zuletzt benutzt steht hinten
    for (const k of Object.keys(alle).slice(0, -4)) delete alle[k];
    localStorage.setItem(KEY, JSON.stringify({ v: 2, profile: alle }));
  } catch { /* Speicher voll oder gesperrt: Filter gilt für diese Sitzung */ }
}

/**
 * h: { save, esc, svg, crTxt, sound, zeige(i) Auto in 3D zeigen, geaendert() Filter haben sich geändert }
 */
export function createGarageListe(h) {
  const { save, esc, svg, crTxt } = h;
  const pid = () => (save.profile && save.profile.pid) || '';
  let fuer = pid();
  const g = ladeFilter(fuer);
  /** anderes Profil geladen: dessen Filter, nicht die des vorigen */
  const profil = () => { const p = pid(); if (p === fuer) return; if (fuer) Object.assign(g, ladeFilter(p)); fuer = p; };
  const sichern = () => { fuer = fuer || pid(); sichereFilter(fuer, g); };
  const favs = () => (save.cars.favs ||= []);
  const besitz = (i) => carState(save, VEHICLES[i].key).owned;
  const inTab = (f, i) => f === 'all' || (f === 'own') === besitz(i);
  const zahl = (n) => Math.round(n).toLocaleString('de-DE');

  function passt(i) {
    const v = VEHICLES[i];
    if (g.marke && v.brand !== g.marke) return false;
    if (g.fav && !favs().includes(v.key)) return false;
    if (g.art === 'kauf' && (v.pass || v.special)) return false;
    if (g.art === 'pass' && !v.pass) return false;
    if (g.art === 'sonder' && !v.special) return false;
    if (g.art === 'jetzt' && carState(save, v.key).status !== 'buy') return false;
    if (g.q.trim() && !glatt(g.q).trim().split(/\s+/).every((w) => TEXT[i].includes(w))) return false;
    return true;
  }
  function sortiert() {
    const alle = VEHICLES.map((_, i) => i);
    if (g.sort === 'frei') {
      // Favoriten (eigene Autos) zuerst, dann die Reihenfolge der Freischaltung
      const f = favs().map((k) => VEHICLES.findIndex((v) => v.key === k)).filter((i) => i >= 0 && save.cars.owned.includes(VEHICLES[i].key));
      const rest = alle.filter((i) => !f.includes(i));
      return g.dir < 0 ? [...f, ...rest.reverse()] : [...f, ...rest];
    }
    if (g.sort === 'name') return alle.sort((a, b) => g.dir * VEHICLES[a].model.localeCompare(VEHICLES[b].model, 'de', { numeric: true }));
    // ohne Preis (Pass, Sonderaufgabe) oder ohne Daten: immer ans Ende
    const wert = (i) => { const v = VEHICLES[i]; return g.sort === 'preis' ? (v.pass || v.special ? null : v.price) : v.car ? v.car[g.sort] : null; };
    return alle.sort((a, b) => { const x = wert(a), y = wert(b); if (x === y) return a - b; if (x == null) return 1; if (y == null) return -1; return g.dir * (x - y); });
  }
  const liste = (f = g.f) => sortiert().filter((i) => inTab(f, i) && passt(i));
  /** Zahlen an den Besitzfiltern: immer der ganze Katalog, beide Teilmengen ergeben zusammen „Alle“ */
  function zahlen() { const own = VEHICLES.reduce((n, _, i) => n + (besitz(i) ? 1 : 0), 0); return { all: VEHICLES.length, own, not: VEHICLES.length - own }; }
  /** zusätzlich zum Besitz aktive Filter */
  function aktiv() {
    const l = [];
    if (g.q.trim()) l.push(`„${g.q.trim()}“`);
    if (g.marke) l.push((MARKEN.find(([k]) => k === g.marke) || [])[1]);
    if (g.art) l.push((ARTEN.find(([k]) => k === g.art) || [])[1]);
    if (g.fav) l.push('Favoriten');
    return l;
  }
  function zuruecksetzen() { g.q = ''; g.marke = ''; g.art = ''; g.fav = false; sichern(); }

  /** Warum ist die Auswahl leer? { icon, titel, text, knopf: [Aktion, Beschriftung] } */
  function leer() {
    const z = zahlen();
    if (g.f === 'not' && !z.not) return { icon: 'check', titel: 'Du besitzt bereits alle verfügbaren Fahrzeuge.', text: 'Wechsle zu „Alle“, um sie dir anzusehen.', knopf: ['alle', 'Alle Autos zeigen'] };
    if (g.fav && g.f === 'not') return { icon: 'heart', titel: 'Favoriten sind immer deine eigenen Autos.', text: 'Ein Auto, das du noch haben willst, markierst du mit dem Stern als Wunschauto.', knopf: ['reset', 'Filter zurücksetzen'] };
    if (g.fav && !favs().length) return { icon: 'heart', titel: 'Du hast noch keine Favoriten.', text: 'Tippe bei einem eigenen Auto auf das Herz, dann steht es hier und in der Garage ganz vorn.', knopf: ['reset', 'Filter zurücksetzen'] };
    if (g.art === 'jetzt' && !g.q.trim() && !g.marke && !g.fav) return g.f === 'own'
      ? { icon: 'cart', titel: 'Kaufbare Autos besitzt du noch nicht.', text: 'Wechsle zu „Nicht im Besitz“.', knopf: ['nicht', 'Nicht im Besitz zeigen'] }
      : { icon: 'cart', titel: 'Gerade ist kein Auto kaufbar.', text: 'Fahr weiter: Kilometer schalten neue Autos frei, Münzen bezahlen sie.', knopf: ['reset', 'Filter zurücksetzen'] };
    return { icon: 'search', titel: 'Kein Auto gefunden.', text: `${aktiv().join(' · ')}${g.f === 'own' ? ' – unter „Im Besitz“' : g.f === 'not' ? ' – unter „Nicht im Besitz“' : ''}`, knopf: ['reset', 'Filter zurücksetzen'] };
  }

  // ---------- Übersicht ----------
  let wurzel = null, gezeigt = null, mehr = !!(g.marke || g.art || g.fav || g.sort !== 'frei');
  function stand(v, st) {
    if (st.status === 'selected') return ['dein', 'check', 'Ausgewählt'];
    if (st.owned) return ['own', 'key', 'Im Besitz'];
    if (st.status === 'buy') return ['buy', 'cart', crTxt(v.price)];
    if (st.status === 'cr') return ['cr', '', crTxt(v.price)];
    if (st.status === 'km') return ['km', 'lock', `Ab ${zahl(v.km)} km`];
    if (st.status === 'pass') return ['pass', 'star', `Pass-Stufe ${v.pass.tier}`];
    if (st.status === 'soon') return ['km', 'clock', 'Demnächst'];
    return ['task', 'star', 'Sonderaufgabe'];
  }
  function karte(i) {
    const v = VEHICLES[i], st = carState(save, v.key), [cls, ic, txt] = stand(v, st), c = v.car;
    const herz = st.owned && favs().includes(v.key), wunsch = !st.owned && save.career.wish === v.key;
    return `<li><button class="gkarte ${cls}${v.key === gezeigt ? ' vor' : ''}" data-auto="${i}" data-key="${v.key}"${st.selected ? ' aria-current="true"' : ''}>
        <span class="gbild"><img src="assets/cars/${esc(v.key)}.webp" alt="" loading="lazy" decoding="async" width="320" height="180">${herz ? `<i class="gmark">${svg('heart', 15)}</i>` : wunsch ? `<i class="gmark w">${svg('star', 15)}</i>` : ''}</span>
        <span class="gtext"><small>${esc(v.brandName)}</small><b>${esc(v.model)}</b>${c ? `<span class="gwerte">${zahl(c.ps)} PS<i></i>${zahl(c.vmax)} km/h</span>` : ''}</span>
        <span class="gstand">${ic ? svg(ic, 14) : ''}<span>${txt}</span></span>
        ${herz ? '<span class="nurvor">Favorit</span>' : wunsch ? '<span class="nurvor">Wunschauto</span>' : ''}</button></li>`;
  }
  const kopfHTML = () => `<div class="glkopf">
      <div class="glplatz"></div>
      <div class="glsuche"><label class="glfeld">${svg('search', 20)}<input type="search" id="gsuche" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" placeholder="Auto oder Marke" aria-label="Auto oder Marke suchen"></label>
        <button class="glmehr" data-mehr aria-expanded="false" aria-controls="glwahl">${svg('regler', 20)}<span>Filter</span><i hidden></i></button></div>
      <div class="glwahl" id="glwahl" hidden>
        <label class="glsel"><small>Sortieren</small><select data-w="sort">${SORTEN.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <button class="gldir" data-dir aria-label="Reihenfolge umkehren">${svg('umkehr', 20)}</button>
        <label class="glsel"><small>Marke</small><select data-w="marke"><option value="">Alle Marken</option>${MARKEN.map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select></label>
        <label class="glsel"><small>Kategorie</small><select data-w="art">${ARTEN.map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>
        <button class="glfav" data-fav aria-pressed="false">${svg('heart', 18)}<span>Favoriten</span></button>
      </div>
      <div class="glinfo"><span id="glzahl" role="status"></span><button data-leer hidden>Zurücksetzen</button></div>
    </div>`;
  const html = () => profil() || `<section class="gliste" id="gliste" aria-label="Alle Autos" hidden>${kopfHTML()}<div class="glleer" hidden></div><ul class="glraster" id="glraster"></ul></section>`;

  function malen({ halten = false } = {}) {
    if (!wurzel) return;
    const l = liste(), a = aktiv(), $ = (s) => wurzel.querySelector(s), ul = $('#glraster');
    ul.className = g.ansicht === 'liste' ? 'glraster zeilen' : 'glraster';
    ul.innerHTML = l.map(karte).join('');
    ul.hidden = !l.length;
    const le = $('.glleer'); le.hidden = !!l.length;
    if (!l.length) { const t = leer(); le.innerHTML = `${svg(t.icon, 34)}<b>${esc(t.titel)}</b><span>${esc(t.text)}</span><button class="carbtn go" data-leerweg="${t.knopf[0]}">${t.knopf[1]}</button>`; }
    $('#glzahl').textContent = `${l.length === 1 ? '1 Auto' : `${l.length} Autos`}${a.length ? ` · ${a.join(' · ')}` : ''}`;
    $('[data-leer]').hidden = !a.length;
    const mb = $('[data-mehr]'), n = [g.marke, g.art, g.fav, g.sort !== 'frei'].filter(Boolean).length, badge = mb.querySelector('i');
    mb.setAttribute('aria-expanded', String(mehr)); mb.classList.toggle('an', mehr);
    mb.setAttribute('aria-label', n ? `Filter und Sortierung, ${n} aktiv` : 'Filter und Sortierung');
    badge.hidden = !n; badge.textContent = n;
    $('#glwahl').hidden = !mehr;
    const inp = $('#gsuche'); if (inp.value !== g.q) inp.value = g.q;
    wurzel.querySelectorAll('[data-w]').forEach((s) => { s.value = g[s.dataset.w]; });
    $('[data-fav]').setAttribute('aria-pressed', String(g.fav));
    $('[data-dir]').classList.toggle('ab', g.dir < 0);
    if (!halten) rollen();
  }
  /** Rollstand dieses Besitzfilters wiederherstellen; beim ersten Mal steht das ausgewählte Auto im Bild */
  function rollen() {
    const r = g.roll[g.f];
    if (Number.isFinite(r)) { wurzel.scrollTop = r; return; }
    const k = wurzel.querySelector('[aria-current]');
    wurzel.scrollTop = 0;
    if (!k) return;
    const kopf = wurzel.querySelector('.glkopf').offsetHeight, y = k.getBoundingClientRect().top - wurzel.getBoundingClientRect().top;
    if (y + k.offsetHeight > wurzel.clientHeight - 90) wurzel.scrollTop = Math.max(0, y - kopf - 12);
  }
  let rollT = 0;
  function merkeRollen() { if (!wurzel || wurzel.hidden) return; g.roll[g.f] = Math.round(wurzel.scrollTop); }
  function neu() { delete g.roll[g.f]; sichern(); malen(); h.geaendert(); }

  function bind(sec) {
    wurzel = sec;
    wurzel.addEventListener('scroll', () => { clearTimeout(rollT); rollT = setTimeout(() => { merkeRollen(); sichern(); }, 200); }, { passive: true });
    const inp = wurzel.querySelector('#gsuche');
    let t = 0;
    inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { g.q = inp.value; neu(); }, 120); });
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') inp.blur(); });
    wurzel.addEventListener('change', (e) => {
      const s = e.target.closest('[data-w]'); if (!s) return;
      g[s.dataset.w] = s.value;
      if (s.dataset.w === 'sort') g.dir = (SORTEN.find(([k]) => k === s.value) || [])[2] || 1;
      h.sound.play('tap', { gain: 0.4 }); neu();
    });
    wurzel.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.auto !== undefined) { merkeRollen(); sichern(); h.sound.play('tap', { gain: 0.5 }); h.zeige(Number(b.dataset.auto)); return; }
      if (b.dataset.mehr !== undefined) { mehr = !mehr; merkeRollen(); malen(); }
      else if (b.dataset.dir !== undefined) { g.dir = -g.dir; neu(); }
      else if (b.dataset.fav !== undefined) { g.fav = !g.fav; neu(); }
      else if (b.dataset.leer !== undefined || b.dataset.leerweg !== undefined) leerWeg(b.dataset.leerweg || 'reset');
      else return;
      h.sound.play('tap', { gain: 0.4 });
    });
  }
  /** Ausweg aus einer leeren Auswahl */
  function leerWeg(k) {
    if (k === 'alle') g.f = 'all'; else if (k === 'nicht') g.f = 'not'; else zuruecksetzen();
    neu();
  }
  return {
    g, liste, zahlen, aktiv, zuruecksetzen, leer, leerWeg, sichern, inTab, html, bind,
    passtJetzt: (i) => inTab(g.f, i) && passt(i),
    zeigen(an, key) { gezeigt = key || null; if (!an) merkeRollen(); wurzel.hidden = !an; if (an) malen(); },
    malen: (key) => { gezeigt = key || gezeigt; malen({ halten: true }); },
    merkeRollen: () => { merkeRollen(); sichern(); },
    fokusSuche: () => wurzel && wurzel.querySelector('#gsuche').focus(),
  };
}
