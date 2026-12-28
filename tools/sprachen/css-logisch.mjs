// Stellt seitenabhängige CSS-Angaben auf Anfang/Ende um (margin-left → margin-inline-start …). Bei Schrift von links nach rechts
// ändert sich nichts, bei Arabisch spiegelt sich die Bedienoberfläche von selbst.
//   node tools/sprachen/css-logisch.mjs            umstellen
//   node tools/sprachen/css-logisch.mjs --pruefen  nur melden, was noch seitenfest ist
// Zeigefinger und Rahmen des Tutorials (per translate vom linken Rand gesetzt), Fahransicht (Tacho, Anzeigen auf der Strecke) und mittig gesetzte Teile (left: 50 % mit translateX) bleiben fest.
import fs from 'node:fs';
import path from 'node:path';
import { WURZEL } from './lib.mjs';
const DATEIEN = ['style.css', 'crash.css', 'guthaben.css', ...fs.readdirSync(path.join(WURZEL, 'assets/menus')).filter((f) => f.endsWith('.css')).map((f) => `assets/menus/${f}`)];
const FEST = /(^|[\s,>+~])(#c|#hud|#dash|#tacho|#nitrobtn|#hornbtn|#popups|#glow|#kv|#kvok|#shoulder|#countdown|#pausebtn|#stage|#logo|#ldlogo|#ldcar|#loader|#arrow\w*)(?![\w-])|\.kv\w*|\.tt-finger\b|\.tt-(?:spot|ring)\b|\.pop\b|\.plate\b|\.kz\w*|\/\* fest \*\//;
const pruefen = process.argv.includes('--pruefen');
const teile = (v) => { const o = []; let t = 0, a = ''; for (const c of v.trim()) { if (c === '(') t++; if (c === ')') t--; if (/\s/.test(c) && !t) { if (a) o.push(a); a = ''; } else a += c; } if (a) o.push(a); return o; };
const wichtig = (v) => { const m = /\s*!important\s*$/.exec(v); return m ? [v.slice(0, m.index), ' !important'] : [v, '']; };
let umgestellt = 0, geblieben = [];
function erklaere(sel, roh, datei) {
  const mittig = /translate(?:X|3d)?\(\s*-?50%/.test(roh) || /translate\s*:\s*-?50%/.test(roh);
  return roh.replace(/(^|[;{\s])((?:margin|padding|border)-(?:left|right)(?:-(?:width|color|style))?|left|right|text-align|float|clear|border-(?:top|bottom)-(?:left|right)-radius|margin|padding|inset|border-radius|scroll-(?:margin|padding)-(?:left|right))(\s*:\s*)([^;}]+)/g, (ganz, vor, p, dp, wert) => {
    const [v, w] = wichtig(wert); let neu = null;
    if (/^(margin|padding|border|scroll-margin|scroll-padding)-(left|right)/.test(p)) neu = `${p.replace('-left', '-inline-start').replace('-right', '-inline-end')}${dp}${wert}`;
    else if (p === 'left' || p === 'right') {
      if (v.trim() === '50%' || (mittig && /50%/.test(v))) { geblieben.push(`${datei}: ${sel.trim().slice(0, 60)} { ${p}: ${v} }`); return ganz; }
      neu = `inset-inline-${p === 'left' ? 'start' : 'end'}${dp}${wert}`;
    } else if (p === 'text-align') { if (!/^(left|right)$/.test(v.trim())) return ganz; neu = `${p}${dp}${v.trim() === 'left' ? 'start' : 'end'}${w}`; }
    else if (p === 'float' || p === 'clear') { if (!/^(left|right)$/.test(v.trim())) return ganz; neu = `${p}${dp}inline-${v.trim() === 'left' ? 'start' : 'end'}${w}`; }
    else if (/-radius$/.test(p) && p !== 'border-radius') neu = `border-${/top/.test(p) ? 'start' : 'end'}-${/left/.test(p) ? 'start' : 'end'}-radius${dp}${wert}`;
    else {
      const t = teile(v); if (t.length !== 4 || t.includes('/')) return ganz;
      if (p === 'border-radius') { if (t[0] === t[1] && t[2] === t[3]) return ganz; neu = `border-start-start-radius${dp}${t[0]}${w}; border-start-end-radius${dp}${t[1]}${w}; border-end-end-radius${dp}${t[2]}${w}; border-end-start-radius${dp}${t[3]}${w}`; }
      else { if (t[1] === t[3]) return ganz; neu = `${p}-block${dp}${t[0]}${t[0] === t[2] ? '' : ` ${t[2]}`}${w}; ${p}-inline${dp}${t[3]} ${t[1]}${w}`; }
    }
    umgestellt++; return vor + neu;
  });
}
for (const f of DATEIEN) {
  const p = path.join(WURZEL, f), alt = fs.readFileSync(p, 'utf8'); let aus = '', i = 0, stapel = [];
  // sehr kleine CSS-Zerlegung: Kommentare überspringen, je Block den Selektor kennen
  let sel = '', puffer = '';
  const ende = () => { const innen = stapel.at(-1); if (innen && innen.regel && !FEST.test(innen.sel)) aus += erklaere(innen.sel, puffer, f); else aus += puffer; puffer = ''; };
  while (i < alt.length) {
    if (alt.startsWith('/*', i)) { const e = alt.indexOf('*/', i + 2) + 2; puffer += alt.slice(i, e); i = e; continue; }
    const c = alt[i];
    if (c === '"' || c === "'") { let e = i + 1; while (alt[e] !== c) { if (alt[e] === '\\') e++; e++; } puffer += alt.slice(i, e + 1); i = e + 1; continue; }
    if (c === '{') { sel = puffer.replace(/\/\*[\s\S]*?\*\//g, ''); aus += puffer + c; puffer = ''; stapel.push({ sel: (stapel.filter((x) => x.regel).map((x) => x.sel).join(' ') + ' ' + sel), regel: !/^\s*@(media|supports|keyframes|font-face|layer|container|-webkit-keyframes)/.test(sel) && !stapel.some((x) => /@(-webkit-)?keyframes|@font-face/.test(x.kopf)), kopf: sel }); i++; continue; }
    if (c === '}') { ende(); aus += c; stapel.pop(); i++; continue; }
    puffer += c; i++;
  }
  aus += puffer;
  if (aus !== alt) { if (pruefen) console.log(`${f}: seitenfeste Angaben gefunden (ohne --pruefen umstellen)`); else fs.writeFileSync(p, aus); }
}
console.log(`${pruefen ? 'noch umzustellen' : 'umgestellt'}: ${umgestellt} · fest geblieben (mittig): ${geblieben.length}`);
if (process.argv.includes('--zeigen')) geblieben.forEach((x) => console.log('  ', x));
if (pruefen && umgestellt) process.exit(1);
