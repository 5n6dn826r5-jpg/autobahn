// Hintergründe für Schrift von rechts nach links spiegeln: Neben jede Regel, die ein Bild mit gerichtetem Verlauf oder fester Seite (left/right) zeigt,
// kommt dieselbe Angabe gespiegelt mit :where([dir="rtl"]). :where zählt nicht zur Spezifität, die Rangfolge der Regeln bleibt also gleich.
// node tools/sprachen/css-spiegeln.mjs [--liste]     Mehrfach aufrufbar: alte gespiegelte Regeln (Kennzeichen /*rtl*/) werden ersetzt.
import fs from 'node:fs';
import path from 'node:path';
import { WURZEL } from './lib.mjs';
const liste = process.argv.includes('--liste'), D = path.join(WURZEL, 'assets/menus'), dateien = [...['style.css', 'crash.css', 'guthaben.css'].map((f) => path.join(WURZEL, f)), ...fs.readdirSync(D).filter((f) => f.endsWith('.css')).map((f) => path.join(D, f))];
const teile = (s, z) => { const o = []; let t = 0, a = 0, q = ''; for (let i = 0; i < s.length; i++) { const c = s[i]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '(') t++; else if (c === ')') t--; else if (c === z && !t) { o.push(s.slice(a, i)); a = i + 1; } } o.push(s.slice(a)); return o; };
const winkel = (s) => s.replace(/(linear-gradient\(\s*)(-?[\d.]+)deg/g, (_, a, w) => `${a}${((360 - +w) % 360 + 360) % 360}deg`).replace(/(linear-gradient\(\s*to )([^,]+)/g, (_, a, r) => a + tausche(r)).replace(/(radial-gradient\([^,()]*\bat )([^,]+)/g, (_, a, r) => a + ort(r));
const tausche = (s) => s.replace(/\b(left|right)\b/g, (x) => (x === 'left' ? 'right' : 'left'));
const ort = (s) => (/\b(left|right)\b/.test(s) ? tausche(s) : s.replace(/^(\s*)(-?[\d.]+)%/, (_, l, p) => `${l}${+(100 - p).toFixed(2)}%`));
/** eine Ebene von background: alles außerhalb von Klammern ist Lage/Größe */
const ebene = (s) => { const k = []; let i = 0, aus = '', tief = 0, puffer = ''; for (; i < s.length; i++) { const c = s[i]; if (c === '(') { if (!tief) { const m = /[\w-]+$/.exec(aus); puffer = m ? m[0] : ''; aus = aus.slice(0, aus.length - puffer.length); } tief++; } if (tief) puffer += c; else aus += c; if (c === ')' && !--tief) { k.push(puffer); aus += `\u0001${k.length - 1}\u0001`; puffer = ''; } }
  aus = /\b(left|right)\b/.test(aus) ? tausche(aus) : aus.replace(/(^|\u0001\s+)(-?[\d.]+)%(?=\s+-?[\d.]+(%|px)|\s*\/)/, (_, l, p) => `${l}${+(100 - p).toFixed(2)}%`);
  return aus.replace(/\u0001(\d+)\u0001/g, (_, n) => winkel(k[n])); };
const spiegel = (p, v) => (/image$|^mask$|^-webkit-mask$/.test(p) ? teile(v, ',').map(ebene).join(',') : teile(v, ',').map(ebene).join(','));
let n = 0;
for (const f of dateien) {
  const roh = fs.readFileSync(f, 'utf8'), s = roh.replace(/[ \t]*:where\(\[dir="rtl"\]\)[^{}]*\{[^{}]*\}\/\*rtl\*\/(\r?\n)?/g, ''), ohne = s.replace(/\/\*[\s\S]*?\*\//g, (x) => x.replace(/[^\r\n]/g, ' ')), nl = s.includes('\r\n') ? '\r\n' : '\n'; let aus = '', ab = 0;
  for (const r of ohne.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const sel = r[1].trim().replace(/\s+/g, ' '); if (!sel || /\[dir=|^@|^(from|to|[\d.]+%)/.test(sel) || /#(hud|dash)\b/.test(sel)) continue;
    const kn = s.slice(r.index + r[1].length + 1, r.index + r[0].length - 1), neu = [];
    for (const d of teile(kn, ';')) { const i = d.indexOf(':'); if (i < 0) continue; const p = d.slice(0, i).trim(), v = d.slice(i + 1).trim(); if (!/^(background|background-image|background-position|mask-image|-webkit-mask-image|--[\w-]*(bg|bild|hinter)[\w-]*)$/.test(p)) continue; const m = spiegel(p, v); const seite = [...v.matchAll(/linear-gradient\(\s*(?:(-?[\d.]+)deg|to ([a-z ]+))/g)].some((g) => (g[1] ? Math.abs(Math.sin(+g[1] * Math.PI / 180)) > 0.7 : /left|right/.test(g[2]))), durch = /transparent|rgba|#[0-9a-f]{8}\b|#[0-9a-f]{4}\b|color-mix/i.test(v);
      if (m !== v && !/aqmotif|sprite/.test(sel) && (/url\(|var\(--(art|[\w-]*img|[\w-]*bild)/.test(v) || /mask/.test(p) || (p === 'background-position' && !/%/.test(v)) || (seite && durch))) neu.push(`${p}:${m}`); }
    if (!neu.length) continue; n++; if (liste) { console.log(`${path.basename(f)} ${sel.slice(0, 70)} → ${neu.join(';').slice(0, 150)}`); continue; }
    const ende = r.index + r[0].length; aus += s.slice(ab, ende) + nl + `:where([dir="rtl"]) ${teile(sel, ',').map((x) => x.trim()).join(', :where([dir="rtl"]) ')}{${neu.join(';')}}/*rtl*/`; ab = ende;
  }
  aus += s.slice(ab); if (!liste && aus !== roh) fs.writeFileSync(f, aus);
}
console.log(n, 'Regeln');
