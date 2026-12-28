// Sucht sichtbare deutsche Rohtexte im Spielcode (Zeichenketten, Vorlagen, HTML-Attribute).
// Aufruf:  node --expose-internals tools/sprachen/rohtexte.mjs [--json] [--datei=ui.js] [--summe]
// Nutzt den in Node eingebauten Parser (acorn), daher ohne zusätzliche Pakete.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const req = createRequire(import.meta.url);
let acorn;
try { acorn = req('internal/deps/acorn/acorn/dist/acorn'); } catch { console.error('Bitte mit  node --expose-internals  starten.'); process.exit(2); }

export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

// Wörter, die eindeutig deutsch sind (kleine Auswahl häufiger Wörter der Oberfläche)
const DE_WORT = /(^|[^A-Za-zÄÖÜäöüß])(der|die|das|den|dem|des|ein|eine|einen|einem|einer|und|oder|nicht|kein|keine|mit|für|von|vom|zum|zur|auf|aus|bei|nach|vor|noch|schon|nur|wird|werden|ist|sind|hast|hat|du|dein|deine|dir|dich|bis|ab|zu|im|am|als|wenn|dann|mehr|alle|neu|neue|heute|morgen|Tag|Tage|Stunden|Woche|Münzen|Punkte|Auto|Autos|Runde|Fahrt|Strecke|Rekord|Weiter|Zurück|Schließen|Abbrechen|Kaufen|Spiel|Fahrer|Stufe|Gegner|Farbe|Musik|Name|Menü|gesperrt|gratis|frei|fertig|Fehler|Laden|lädt|Bitte)(?=$|[^A-Za-zÄÖÜäöüß])/;
const UMLAUT = /[äöüÄÖÜß]/;

export function sichtbar(text) {
  const s = text.replace(/&[a-z#0-9]+;/gi, ' ').trim();
  if (!/[A-Za-zÄÖÜäöüß]{2,}/.test(s)) return false;
  return true;
}
/** Sieht die Zeichenkette nach Oberflächentext aus? */
export function textartig(s) {
  const t = s.trim();
  if (!sichtbar(t)) return false;
  if (/^(https?:|data:|\.{0,2}\/|#|\.|--|@|\[|var\(|rgba?\(|translate|scale|rotate|M\d|m\d)/.test(t)) return false;
  if (/^[a-z0-9_$.\-:/#\[\]="'*>,~+()\s|{}?!&;%^\\]*$/.test(t) && !DE_WORT.test(t)) return false;   // Bezeichner, Selektoren, CSS
  if (/[{};]/.test(t) && /[a-z-]+\s*:\s*[^;]+;/.test(t)) return false;                              // CSS-Blöcke
  if (UMLAUT.test(t) || DE_WORT.test(t)) return true;
  if (/^[A-ZÄÖÜ][a-zäöüß]{2,}/.test(t) || /\s[A-ZÄÖÜa-zäöüß]{3,}/.test(t) || /^[A-ZÄÖÜ]{3,}$/.test(t)) return true;
  return false;
}
/** HTML-Text in Einzeltexte und lesbare Attribute zerlegen */
export function ausHtml(html) {
  const out = [];
  for (const m of html.matchAll(/\b(aria-label|title|alt|placeholder|aria-valuetext|aria-description|content|data-label)="([^"]*)"/g)) if (sichtbar(m[2])) out.push({ art: 'attr:' + m[1], text: m[2] });
  const ohne = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/^[^<>]*?="?[^<>"]*"?>/, (x) => (/^[^<]*[a-z-]+=/.test(x) ? '\u0001' : x));
  for (const s of ohne.split(/<[^>]*>|<[^>]*$|^[^<>]*"[^<>]*>|\u0001/)) { const t = s.replace(/\s+/g, ' ').trim(); if (t && sichtbar(t)) out.push({ art: 'html', text: t }); }
  return out;
}

const UEBERGEHEN = new Set(['import', 'export']);
export function dateiTexte(datei, quelle = fs.readFileSync(datei, 'utf8')) {
  const kommentare = [];
  const ast = acorn.parse(quelle, { ecmaVersion: 'latest', sourceType: 'module', locations: true, onComment: kommentare });
  const erg = [];
  const melde = (n, text, art) => erg.push({ zeile: n.loc.start.line, art, text });
  const pruefe = (n, roh, istVorlage, werte) => {
    if (/<[a-z/!][^>]*>?/i.test(roh)) { for (const x of ausHtml(roh)) if (textartig(x.text.replace(/\{\d+\}/g, ' '))) melde(n, x.text, x.art); return; }
    if (textartig(roh.replace(/\{\d+\}/g, ' '))) melde(n, roh.replace(/\s+/g, ' ').trim(), istVorlage ? 'vorlage' : 'text');
  };
  (function geh(n, eltern) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'ImportDeclaration' || n.type === 'ExportAllDeclaration' || n.type === 'ImportExpression') return;
    if (n.type === 'ExportNamedDeclaration' && n.source) return;
    if (n.type === 'CallExpression') {
      const f = n.callee, name = f.type === 'Identifier' ? f.name : f.type === 'MemberExpression' && !f.computed ? f.property.name : '';
      const obj = f.type === 'MemberExpression' && f.object.type === 'Identifier' ? f.object.name : '';
      if (obj === 'console') return;
      if (/^(t|tx|tn|key)$/.test(name) && n.arguments[0]?.type === 'Literal') { n.arguments.slice(1).forEach((a) => geh(a, n)); return; }
      if (/^(querySelector|querySelectorAll|closest|matches|getElementById|getItem|setItem|removeItem|addEventListener|removeEventListener|createElement|createElementNS|setProperty|getContext)$/.test(name)) { n.arguments.slice(1).forEach((a) => geh(a, n)); if (f.object) geh(f.object, n); return; }
    }
    if (n.type === 'NewExpression' && n.callee.name === 'Error') return;
    if (n.type === 'Literal' && typeof n.value === 'string') { if (!(eltern?.type === 'Property' && eltern.key === n && !eltern.computed)) pruefe(n, n.value, false); return; }
    if (n.type === 'TemplateLiteral') {
      let roh = ''; n.quasis.forEach((q, i) => { roh += q.value.cooked ?? q.value.raw; if (i < n.expressions.length) roh += `{${i}}`; });
      pruefe(n, roh, true); n.expressions.forEach((e) => geh(e, n)); return;
    }
    for (const k of Object.keys(n)) {
      if (k === 'loc' || k === 'start' || k === 'end' || k === 'type') continue;
      const v = n[k];
      if (Array.isArray(v)) v.forEach((x) => x && typeof x.type === 'string' && geh(x, n));
      else if (v && typeof v.type === 'string') geh(v, n);
    }
  })(ast, null);
  return erg;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n) => (process.argv.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1];
  const src = path.join(WURZEL, 'src'), nur = arg('datei');
  const alle = [];
  for (const f of fs.readdirSync(src).filter((x) => x.endsWith('.js') && (!nur || nur.split(',').includes(x))).sort()) {
    try { for (const x of dateiTexte(path.join(src, f))) alle.push({ datei: f, ...x }); } catch (e) { console.error(f, e.message); process.exitCode = 1; }
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(alle, null, 1));
  else if (process.argv.includes('--summe')) {
    const m = new Map(); for (const x of alle) { const e = m.get(x.datei) || [0, 0]; e[0]++; e[1] += x.text.length; m.set(x.datei, e); }
    console.log([...m].sort((a, b) => b[1][0] - a[1][0]).map(([f, [n, c]]) => `${f} ${n}/${c}`).join(' · '));
    console.log('gesamt', alle.length, 'eindeutig', new Set(alle.map((x) => x.text)).size, 'Zeichen', alle.reduce((a, x) => a + x.text.length, 0));
  } else for (const x of alle) console.log(`${x.datei}:${x.zeile} [${x.art}] ${x.text}`);
}
