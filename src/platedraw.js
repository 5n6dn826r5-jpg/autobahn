// HIGHWAY OVERDOSE – Zeichen-Engine für Kennzeichen aller Länder (Canvas 2D).
// Ein Länderprofil beschreibt jedes Schild in Millimetern (data/plates/<ISO>.json, Feld "layouts").
// Diese Datei zeichnet so ein Schild maßstabsgetreu in ein Canvas. Schriften und Bilder werden erst bei Bedarf geladen;
// gezeichnet wird nur, wenn sich das Kennzeichen ändert (nie pro Frame).
//
// Aufbau eines Schildes (alle Maße in mm):
//   mm: [Breite, Höhe], r: Eckenradius, bg: Farbe | { grad: [Farben], dir: 'v'|'h' }, fg: Schriftfarbe,
//   border: { w, c, inset, r }, bands: [{ side: 'l'|'r', w, bg, items: [...] }],
//   rows: [{ y, h, parts: [...], font, c, x0, x1, gap, track, alt, minScale }]  – Zeichenzeilen (automatisch zentriert)
//   items: [...] – frei gesetzte Texte und Embleme
// Teile einer Zeile: 'Text mit {feld}' (Leerzeichen = Gruppenabstand gap), { t, h, font, c }, { e: 'emblem', w, h, dy }, { gap: mm }
// Embleme: 'eu' (Sternenkranz), 'flag:XX', 'img:pfad', 'shield:pfad' (Bild im Wappenschild), 'chshield', 'seal-hu', 'seal-de'

const BASE = new URL('../', import.meta.url).href;

export const FONTS = {
  fe: { family: 'HO Plate FE', url: 'assets/plates/fonts/fe-mtl.woff2' },
  'fe-eng': { family: 'HO Plate FE Eng', url: 'assets/plates/fonts/fe-eng.woff2' },
  din: { family: 'HO Plate DIN', url: 'assets/plates/fonts/din-500.woff2' },
  'din-b': { family: 'HO Plate DIN Bold', url: 'assets/plates/fonts/din-700.woff2' },
  barlow: { family: 'Barlow Condensed', weight: 700 },          // Spielschrift (schon geladen)
  'barlow-i': { family: 'Barlow Condensed', weight: 700, style: 'italic' },
  serif: { family: 'Georgia, "Times New Roman", serif', weight: 700, system: true },
  jp: { family: 'HO Plate JP', url: 'assets/plates/fonts/jp.woff2' },
  ar: { family: 'HO Plate AR', url: 'assets/plates/fonts/ar.woff2' },
  script: { family: 'HO Plate Script', url: 'assets/plates/fonts/script.woff2' },
};

const fontState = new Map();   // id -> Promise | true
export function loadFont(id) {
  const f = FONTS[id] || FONTS.din;
  if (!f.url) return Promise.resolve(true);
  if (!fontState.has(id)) {
    const face = new FontFace(f.family, `url(${BASE}${f.url})`, { weight: String(f.weight || 400) });
    fontState.set(id, face.load().then((ff) => { document.fonts.add(ff); fontState.set(id, true); return true; })
      .catch((e) => { console.warn('Kennzeichenschrift fehlt', id, e); fontState.set(id, true); return false; }));
  }
  const s = fontState.get(id);
  return s === true ? Promise.resolve(true) : s;
}
const fontReady = (id) => !FONTS[id]?.url || fontState.get(id) === true;
const css = (id, px) => { const f = FONTS[id] || FONTS.din; return `${f.style || 'normal'} ${f.weight || 400} ${px}px ${f.system ? f.family : `"${f.family}"`}`; };

// Versalhöhe je Schrift (für exakte Schrifthöhen in mm)
const capCache = new Map();
function capRatio(g, id) {
  if (capCache.has(id) && fontReady(id)) return capCache.get(id);
  g.save(); g.font = css(id, 100);
  const m = g.measureText('H');
  g.restore();
  const r = (m.actualBoundingBoxAscent || 72) / 100;
  if (fontReady(id)) capCache.set(id, r);
  return r;
}

// Bilder (Flaggen, Wappen): einmal laden, danach aus dem Speicher
const imgs = new Map();
export function loadImg(src) {
  if (!imgs.has(src)) {
    const im = new Image();
    im.decoding = 'async';
    const p = new Promise((res) => { im.onload = () => res(true); im.onerror = () => res(false); });
    im.src = BASE + src;
    imgs.set(src, { im, p, ok: false });
    p.then((ok) => { imgs.get(src).ok = ok; });
  }
  return imgs.get(src).p;
}
const img = (src) => { const e = imgs.get(src); return e && e.ok ? e.im : null; };

/** Alle Schriften und Bilder eines Schildes (für whenReady) */
export function assetsOf(L, res) {
  const fonts = new Set(), pics = new Set();
  const visitPart = (p, font) => {
    if (typeof p === 'string') fonts.add(font);
    else if (p.t !== undefined) fonts.add(p.font || font);
    else if (p.e) { const e = fill(p.e, res); const src = emblemSrc(e); if (src) pics.add(src); }
  };
  for (const r of L.rows || []) { const f = r.font || L.font; fonts.add(f); if (r.alt) fonts.add(r.alt); (r.parts || []).forEach((p) => visitPart(p, f)); }
  for (const b of L.bands || []) (b.items || []).forEach((p) => visitPart(p, p.font || L.font));
  (L.items || []).forEach((p) => visitPart(p, p.font || L.font));
  if (L.bg && L.bg.img) pics.add(L.bg.img);
  return { fonts: [...fonts].filter(Boolean), pics: [...pics] };
}
function emblemSrc(e) {
  if (!e) return null;
  if (e.startsWith('flag:')) return `assets/plates/flags/${e.slice(5).toLowerCase()}.svg`;
  if (e.startsWith('img:')) return e.slice(4);
  if (e.startsWith('shield:')) return e.slice(7);
  if (e.startsWith('rsshield:')) return 'assets/plates/emblems/rs-cross.svg';
  return null;
}
export const ready = (L, res) => { const a = assetsOf(L, res); return Promise.all([...a.fonts.map(loadFont), ...a.pics.map(loadImg)]); };

/** dasselbe sofort beantwortet: ist schon alles geladen? */
export const fertig = (L, res) => { const a = assetsOf(L, res); return a.fonts.every(fontReady) && a.pics.every((s) => !!img(s)); };

/** Platzhalter {feld} ersetzen */
export function fill(s, res) {
  return String(s).replace(/\{([\w.-]+)\}/g, (_, k) => { const v = res(k); return v == null ? '' : String(v); });
}

// ---------------------------------------------------------------- Zeichnen

/** Schild L mit Werten res in ein Canvas zeichnen. Das Canvas wird auf das Seitenverhältnis gebracht (Breite bleibt). */
export function drawLayout(canvas, L, res, { fit = false } = {}) {
  const [mw, mh] = L.mm;
  let W = canvas.width, H = Math.round(W * mh / mw);
  let ox = 0, oy = 0, k = W / mw;
  if (fit) {      // in ein vorhandenes Canvas einpassen (Vorschau, Bestenliste)
    H = canvas.height;
    k = Math.min(canvas.width / mw, canvas.height / mh) * 0.98;
    ox = (canvas.width - mw * k) / 2; oy = (canvas.height - mh * k) / 2;
  } else if (canvas.height !== H) canvas.height = H;
  const g = canvas.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.setTransform(k, 0, 0, k, ox, oy);       // ab hier in mm
  const r = L.r ?? 4;
  // Grundfläche
  g.save();
  g.beginPath(); g.roundRect(0, 0, mw, mh, r); g.clip();
  g.fillStyle = paint(g, L.bg || '#f4f4f0', mw, mh); g.fillRect(0, 0, mw, mh);
  if (L.bg && L.bg.img) { const im = img(L.bg.img); if (im) g.drawImage(im, 0, 0, mw, mh); }
  for (const s of L.stripes || []) { g.fillStyle = s.c; g.fillRect(s.x ?? 0, s.y, s.w ?? mw, s.h); }
  // Bänder (EU-Streifen links, Regionsfeld rechts)
  for (const b of L.bands || []) drawBand(g, L, b, res, mw, mh);
  g.restore();
  // Rand
  if (L.border) {
    const { w = 1, c = '#111', inset = 1, r: br = Math.max(0, r - inset) } = L.border;
    g.lineWidth = w; g.strokeStyle = c;
    g.beginPath(); g.roundRect(inset + w / 2, inset + w / 2, mw - 2 * inset - w, mh - 2 * inset - w, br); g.stroke();
  }
  // Zeilen und freie Elemente
  const lb = (L.bands || []).filter((b) => b.side !== 'r').reduce((a, b) => a + b.w + (b.x ?? (L.border ? L.border.inset + L.border.w : 0)), 0);
  const rb = (L.bands || []).filter((b) => b.side === 'r').reduce((a, b) => a + b.w + (b.x ?? (L.border ? L.border.inset + L.border.w : 0)), 0);
  for (const row of L.rows || []) drawRow(g, L, row, res, row.x0 ?? (lb + (L.pad ?? 6)), row.x1 ?? (mw - rb - (L.pad ?? 6)));
  for (const it of L.items || []) drawItem(g, L, it, res);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return { w: mw, h: mh };
}

function paint(g, bg, w, h) {
  if (typeof bg === 'string') return bg;
  if (bg.grad) {
    const gr = bg.dir === 'h' ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h);
    bg.grad.forEach((c, i) => gr.addColorStop(i / Math.max(1, bg.grad.length - 1), c));
    return gr;
  }
  return bg.c || '#f4f4f0';
}

function drawBand(g, L, b, res, mw, mh) {
  const inset = b.x ?? (L.border ? L.border.inset + L.border.w : 0);
  const top = b.y ?? inset, hh = b.h ?? mh - 2 * inset;
  const x = b.side === 'r' ? mw - inset - b.w : inset;
  g.save();
  g.fillStyle = paint(g, b.bg || '#003399', b.w, hh);
  g.beginPath(); g.roundRect(x, top, b.w, hh, b.r ?? (b.side === 'r' ? [0, 2, 2, 0] : [2, 0, 0, 2])); g.fill();
  g.translate(x + b.w / 2, top);
  for (const it of b.items || []) drawItem(g, L, { ...it, x: it.x ?? 0 }, res);
  g.restore();
}

function drawItem(g, L, it, res) {
  if (it.e) { drawEmblem(g, fill(it.e, res), it.x ?? 0, it.y ?? 0, it.w ?? it.h ?? 10, it.h ?? it.w ?? 10, it); return; }
  if (it.stars) { stars(g, it.x ?? 0, it.y, it.stars / 2, it.stars * 0.11); return; }
  const txt = fill(it.t, res);
  if (!txt) return;
  const font = it.font || L.font || 'din';
  const px = it.h / capRatio(g, font);
  g.save();
  g.font = css(font, px);
  g.fillStyle = it.c || L.fg || '#111';
  g.textAlign = it.align || 'center';
  g.textBaseline = 'alphabetic';
  let sx = 1;
  if (it.maxW) { const w = g.measureText(txt).width; if (w > it.maxW) sx = it.maxW / w; }
  g.translate(it.x ?? 0, it.y + it.h / 2);
  if (it.rot) g.rotate(it.rot);
  g.scale(sx, 1);
  if (it.stroke) { g.lineWidth = it.stroke.w; g.strokeStyle = it.stroke.c; g.strokeText(txt, 0, 0); }
  g.fillText(txt, 0, 0);
  g.restore();
}

/** Eine Zeichenzeile: Teile messen, bei Platzmangel Engschrift (alt), dann schmaler, zentriert zeichnen */
function drawRow(g, L, row, res, x0, x1) {
  let font = row.font || L.font || 'din';
  const gap = row.gap ?? 6, track = row.track ?? 0;
  const items = [];
  for (const p of row.parts || []) {
    if (typeof p === 'string') {
      const toks = fill(p, res).split(' ');
      toks.forEach((t, i) => { if (i) items.push({ gap }); if (t) items.push({ t, h: row.h }); });
    } else if (p.gap !== undefined) items.push({ gap: p.gap });
    else if (p.t !== undefined) { const t = fill(p.t, res); if (t) items.push({ t, h: p.h ?? row.h, font: p.font, c: p.c, dy: p.dy || 0, track: p.track }); }
    else if (p.e) { const e = fill(p.e, res); if (e) items.push({ e, w: p.w, h: p.h, dy: p.dy || 0, opt: p }); }
  }
  // überflüssige Abstände am Rand und doppelte Abstände entfernen
  const clean = items.filter((it, i, a) => !(it.gap !== undefined && (i === 0 || i === a.length - 1 || a[i - 1].gap !== undefined)));
  const measure = (f) => {
    let w = 0;
    for (const it of clean) {
      if (it.gap !== undefined) it.w2 = it.gap;
      else if (it.e) it.w2 = it.w;
      else {
        const ff = it.font || f; const px = it.h / capRatio(g, ff);
        g.font = css(ff, px);
        const tr = it.track ?? track;
        it.w2 = g.measureText(it.t).width + tr * Math.max(0, [...it.t].length - 1);
        it.px = px; it.ff = ff; it.tr = tr;
      }
      w += it.w2;
    }
    return w;
  };
  let total = measure(font);
  const avail = x1 - x0;
  if (total > avail && row.alt) { font = row.alt; total = measure(font); }
  let sx = total > avail ? avail / total : 1;
  sx = Math.max(sx, row.minScale ?? 0.7);
  let shrink = total * sx > avail ? avail / (total * sx) : 1;      // notfalls kleiner (sollte bei gültigen Eingaben nicht vorkommen)
  g.save();
  const cx = row.align === 'l' ? x0 : row.align === 'r' ? x1 - total * sx * shrink : x0 + (avail - total * sx * shrink) / 2;
  g.translate(cx, row.y);
  g.scale(sx * shrink, shrink);
  let x = 0;
  for (const it of clean) {
    if (it.e) drawEmblem(g, it.e, x + it.w / 2, it.dy, it.w, it.h, it.opt);
    else if (it.t) {
      g.font = css(it.ff, it.px);
      g.fillStyle = it.c || row.c || L.fg || '#111';
      g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      const base = it.h / 2 + (it.dy || 0) + (row.dy || 0);
      if (!it.tr) g.fillText(it.t, x, base);
      else { let xx = x; for (const ch of it.t) { g.fillText(ch, xx, base); xx += g.measureText(ch).width + it.tr; } }
    }
    x += it.w2;
  }
  g.restore();
}

// Sternenkranz der EU: 12 Sterne
function stars(g, cx, cy, r, size) {
  g.fillStyle = '#ffcc00';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    star(g, cx + Math.sin(a) * r, cy - Math.cos(a) * r, size);
  }
}
function star(g, x, y, s) {
  g.beginPath();
  for (let k = 0; k < 10; k++) {
    const rr = k % 2 ? s * 0.38 : s, b = -Math.PI / 2 + (k * Math.PI) / 5;
    g.lineTo(x + Math.cos(b) * rr, y + Math.sin(b) * rr);
  }
  g.closePath(); g.fill();
}

// Wappenschild (oben gerade, unten rund zulaufend)
function shieldPath(g, x, y, w, h) {
  g.beginPath();
  g.moveTo(x - w / 2, y - h / 2);
  g.lineTo(x + w / 2, y - h / 2);
  g.lineTo(x + w / 2, y + h * 0.05);
  g.quadraticCurveTo(x + w / 2, y + h * 0.38, x, y + h / 2);
  g.quadraticCurveTo(x - w / 2, y + h * 0.38, x - w / 2, y + h * 0.05);
  g.closePath();
}

/** Embleme; (x, y) = Mitte, w/h in mm */
function drawEmblem(g, e, x, y, w, h, o = {}) {
  g.save();
  if (e === 'eu') stars(g, x, y, w / 2, w * 0.11);
  else if (e === 'chshield') {
    shieldPath(g, x, y, w, h); g.fillStyle = '#e8112d'; g.fill();
    g.lineWidth = 0.6; g.strokeStyle = '#111'; g.stroke();
    g.fillStyle = '#fff';
    const a = w * 0.17, b = w * 0.52, cy = y - h * 0.06;
    g.fillRect(x - a / 2, cy - b / 2, a, b); g.fillRect(x - b / 2, cy - a / 2, b, a);
  } else if (e.startsWith('shield:')) {
    const im = img(e.slice(7));
    shieldPath(g, x, y, w, h);
    g.save(); g.clip();
    g.fillStyle = '#ddd'; g.fillRect(x - w / 2, y - h / 2, w, h);
    if (im) g.drawImage(im, x - w / 2, y - h / 2, w, h);
    g.restore();
    shieldPath(g, x, y, w, h); g.lineWidth = o.lw ?? 0.6; g.strokeStyle = o.lc || '#111'; g.stroke();
  } else if (e.startsWith('flag:') || e.startsWith('img:')) {
    const im = img(emblemSrc(e));
    if (im) {
      // Seitenverhältnis des Bildes beibehalten (Flaggen 4:3 in w × h einpassen)
      const ar = (im.naturalWidth || 4) / (im.naturalHeight || 3);
      let ww = w, hh = w / ar;
      if (hh > h) { hh = h; ww = h * ar; }
      if (o.frame) { g.fillStyle = o.frame; g.fillRect(x - ww / 2 - 0.4, y - hh / 2 - 0.4, ww + 0.8, hh + 0.8); }
      g.drawImage(im, x - ww / 2, y - hh / 2, ww, hh);
    }
  } else if (e === 'seals2') { sealHU(g, x, y - 21.5, 17.5, o); sealDE(g, x, y + 19.5, 22.5, o); }   // Heckschild: HU-Plakette über der Zulassungsplakette
  else if (e.startsWith('shieldp:')) {     // Wappenschild geteilt (oben/unten), z. B. Liechtenstein gold/rot
    const [, c1, c2] = e.split(':');
    shieldPath(g, x, y, w, h); g.save(); g.clip();
    g.fillStyle = c1; g.fillRect(x - w / 2, y - h / 2, w, h / 2 + 0.01);
    g.fillStyle = c2; g.fillRect(x - w / 2, y, w, h / 2);
    g.restore(); shieldPath(g, x, y, w, h); g.lineWidth = o.lw ?? 0.7; g.strokeStyle = o.lc || '#111'; g.stroke();
  } else if (e.startsWith('at:')) atArms(g, e.slice(3), x, y, w, h);
  else if (e === 'seal-hu') sealHU(g, x, y, w / 2, o);
  else if (e === 'seal-de') sealDE(g, x, y, w / 2, o);
  else if (e.startsWith('mkbox:')) {        // Nordmazedonien: rotes Feld, gelbe kyrillische Buchstaben (2 × 2)
    const t = e.slice(6), rows = [t.slice(0, 2), t.slice(2, 4)].filter(Boolean);
    g.fillStyle = '#d20000'; g.fillRect(x - w / 2, y - h / 2, w, h);
    g.fillStyle = '#ffe600'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const ch = h * 0.34, px = ch / capRatio(g, 'din');
    g.font = css('din', px);
    rows.forEach((r, i) => { const yy = y - h / 2 + h * (i ? 0.86 : 0.43); const mw2 = g.measureText(r).width; g.save(); g.translate(x, yy); if (mw2 > w * 0.86) g.scale(w * 0.86 / mw2, 1); g.fillText(r, 0, 0); g.restore(); });
  } else if (e.startsWith('rsshield:')) {   // Serbien: Kreuzschild, darunter der Ortscode in Kyrillisch
    const im = img('assets/plates/emblems/rs-cross.svg'), sh = h * 0.7;
    if (im) g.drawImage(im, x - (sh * 100 / 120) / 2, y - h / 2, sh * 100 / 120, sh);
    const ch = h * 0.24, px = ch / capRatio(g, 'din');
    g.font = css('din', px); g.fillStyle = o.c || '#111'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText(e.slice(9), x, y + h / 2);
  } else if (e === 'holo') {                // Albanien: Sicherheitshologramm (silbern)
    const gr = g.createRadialGradient(x - w * 0.15, y - h * 0.15, 0, x, y, w / 2);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#c9ced6'); gr.addColorStop(1, '#8e959f');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, Math.min(w, h) / 2, 0, Math.PI * 2); g.fill();
  } else if (e === 'dot') { g.fillStyle = o.c || '#111'; g.beginPath(); g.arc(x, y, w / 2, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

// HU-Plakette (Prüfplakette): Farbe nach Jahr, Monat oben (12 Felder), Jahreszahl in der Mitte
const HU_COLORS = ['#f08a24', '#2f7fd1', '#f4d21f', '#9b6b3e', '#f29bc0', '#38a84a'];   // 2021 orange … 2026 grün (6-Jahres-Zyklus)
function sealHU(g, x, y, r, o) {
  const year = o.year || 2028;
  g.fillStyle = HU_COLORS[((year - 2021) % 6 + 6) % 6];
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 0.35;
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
    g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62); g.lineTo(x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98); g.stroke();
  }
  g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${r * 0.62}px "Barlow Condensed", sans-serif`;
  g.fillText(String(year % 100).padStart(2, '0'), x, y + r * 0.04);
  g.beginPath(); g.moveTo(x, y - r * 0.98); g.lineTo(x - r * 0.12, y - r * 0.7); g.lineTo(x + r * 0.12, y - r * 0.7); g.fill();
}
// Zulassungsplakette (Stempelplakette): silbern, Landeswappen in der Mitte, Umschrift
function sealDE(g, x, y, r, o) {
  const gr = g.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  gr.addColorStop(0, '#f4f5f7'); gr.addColorStop(1, '#b9bec6');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#7d848e'; g.lineWidth = 0.4; g.beginPath(); g.arc(x, y, r * 0.78, 0, Math.PI * 2); g.stroke();
  // Umschrift als Punktreihe (lesbar wäre sie in dieser Größe ohnehin nicht)
  g.fillStyle = '#5f6670';
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; g.fillRect(x + Math.cos(a) * r * 0.89 - 0.35, y + Math.sin(a) * r * 0.89 - 0.35, 0.7, 0.7); }
  shieldPath(g, x, y, r * 0.78, r * 0.95);
  g.fillStyle = o.arms || '#e9c33b'; g.fill();
  g.fillStyle = o.arms2 || '#1a1a1a';
  g.beginPath(); g.ellipse(x, y - r * 0.08, r * 0.2, r * 0.26, 0, 0, Math.PI * 2); g.fill();     // Adler stark vereinfacht
  g.fillRect(x - r * 0.32, y - r * 0.12, r * 0.64, r * 0.08);
}

// Landeswappen Österreich, stark vereinfacht (Schildfarben und Grundfigur), darunter der Landesname
const AT_ARMS = {
  W: { f: ['#e1001a'], cross: '#fff', n: 'WIEN' },
  N: { f: ['#1f4ea3'], dots: '#f2c400', n: 'NIEDERÖSTERREICH' },
  O: { f: ['#f2c400', '#e1001a'], pale: true, stripes: '#fff', n: 'OBERÖSTERREICH' },
  S: { f: ['#f2c400', '#e1001a'], pale: true, bar: '#fff', n: 'SALZBURG' },
  T: { f: ['#f4f4f0'], eagle: '#e1001a', n: 'TIROL' },
  V: { f: ['#f4f4f0'], banner: '#e1001a', n: 'VORARLBERG' },
  K: { f: ['#f2c400', '#e1001a'], pale: true, bar: '#fff', n: 'KÄRNTEN' },
  ST: { f: ['#1b7a3a'], panther: '#f4f4f0', n: 'STEIERMARK' },
  B: { f: ['#f2c400'], eagle: '#e1001a', n: 'BURGENLAND' },
};
function atArms(g, st, x, y, w, h) {
  const a = AT_ARMS[st] || AT_ARMS.W;
  const sh = h * 0.74, sy = y - h * 0.11;
  shieldPath(g, x, sy, w, sh); g.save(); g.clip();
  if (a.pale) { g.fillStyle = a.f[0]; g.fillRect(x - w / 2, sy - sh / 2, w / 2, sh); g.fillStyle = a.f[1]; g.fillRect(x, sy - sh / 2, w / 2, sh); }
  else { g.fillStyle = a.f[0]; g.fillRect(x - w / 2, sy - sh / 2, w, sh); }
  if (a.stripes) { g.fillStyle = a.stripes; for (let i = 0; i < 2; i++) g.fillRect(x, sy - sh / 2 + sh * (0.25 + i * 0.3), w / 2, sh * 0.12); }
  if (a.bar) { g.fillStyle = a.bar; g.fillRect(x, sy - sh * 0.08, w / 2, sh * 0.16); }
  if (a.pale) { g.fillStyle = '#111'; g.beginPath(); g.ellipse(x - w / 4, sy, w * 0.13, sh * 0.25, 0, 0, Math.PI * 2); g.fill(); }
  if (a.cross) { g.fillStyle = a.cross; g.fillRect(x - w / 2, sy - sh * 0.07, w, sh * 0.14); g.fillRect(x - w * 0.08, sy - sh / 2, w * 0.16, sh); }
  if (a.dots) { g.fillStyle = a.dots; [[-0.25, -0.25], [0.25, -0.25], [0, 0], [-0.22, 0.22], [0.22, 0.22]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + dx * w, sy + dy * sh, w * 0.08, 0, Math.PI * 2); g.fill(); }); }
  if (a.eagle) { g.fillStyle = a.eagle; g.beginPath(); g.ellipse(x, sy, w * 0.14, sh * 0.28, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x - w * 0.42, sy - sh * 0.2); g.quadraticCurveTo(x, sy + sh * 0.05, x + w * 0.42, sy - sh * 0.2); g.lineTo(x + w * 0.3, sy + sh * 0.1); g.quadraticCurveTo(x, sy + sh * 0.2, x - w * 0.3, sy + sh * 0.1); g.closePath(); g.fill(); }
  if (a.banner) { g.fillStyle = a.banner; g.fillRect(x - w * 0.28, sy - sh * 0.3, w * 0.56, sh * 0.34); g.fillRect(x - w * 0.28, sy + sh * 0.04, w * 0.12, sh * 0.26); g.fillRect(x - w * 0.06, sy + sh * 0.04, w * 0.12, sh * 0.26); g.fillRect(x + w * 0.16, sy + sh * 0.04, w * 0.12, sh * 0.26); }
  if (a.panther) { g.fillStyle = a.panther; g.beginPath(); g.ellipse(x, sy + sh * 0.02, w * 0.16, sh * 0.3, 0.35, 0, Math.PI * 2); g.fill(); }
  g.restore();
  shieldPath(g, x, sy, w, sh); g.lineWidth = 0.5; g.strokeStyle = '#111'; g.stroke();
  g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const fs = h * 0.15;
  g.font = `700 ${fs}px "HO Plate DIN Bold", "Barlow Condensed", sans-serif`;
  const tw = g.measureText(a.n).width, max = w * 1.7;
  g.save(); g.translate(x, y + h / 2); if (tw > max) g.scale(max / tw, 1); g.fillText(a.n, 0, 0); g.restore();
}
