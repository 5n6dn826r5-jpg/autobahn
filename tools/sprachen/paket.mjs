// Übersetzungsarbeit: Texte nummeriert ausgeben und übersetzte Zeilen geprüft in den Katalog übernehmen.
//   node tools/sprachen/paket.mjs aus                      alle Texte nach tools/sprachen/arbeit/NN.txt (Nummer|höchstens|deutsch|englisch|Kontext)
//   node tools/sprachen/paket.mjs ein <code> [--strikt] [--bestaetigt]    tools/sprachen/arbeit/<code>/*.txt (Nummer|Übersetzung) prüfen und nach data/sprachen/<code>.json übernehmen
//   node tools/sprachen/paket.mjs offen <code>             was in dieser Sprache fehlt oder veraltet ist (gleiches Format wie „aus“)
// Zeilenumbruch im Text = \n. Übernommen wird nur, was fehlerfrei ist; Fehler und Hinweise stehen mit Nummer in der Ausgabe.
import fs from 'node:fs';
import path from 'node:path';
import { WURZEL, quelle, katalog, schreibKatalog, stand, schreibStand, hash, sprachstart } from './lib.mjs';
import { pruefeText } from './regeln.mjs';
const [was, code] = process.argv.slice(2), A = path.join(WURZEL, 'tools/sprachen/arbeit'), JE = 260;
const f0 = [], q = quelle(f0); if (f0.length) { f0.forEach((f) => console.log('FEHLER', f)); process.exit(1); }
const zu = (s) => String(s ?? '').replace(/\n/g, '\\n').replace(/\|/g, '¦'), auf = (s) => s.replace(/\\n/g, '\n').replace(/¦/g, '|');
const IDX = path.join(A, 'index.json');
if (was === 'aus') {
  fs.mkdirSync(A, { recursive: true });
  // Nummern bleiben über mehrere Ausgaben hinweg gleich; neue Texte bekommen neue Nummern
  const alt = fs.existsSync(IDX) ? JSON.parse(fs.readFileSync(IDX, 'utf8')) : [], da = new Set(alt), idx = [...alt, ...[...q.keys()].filter((k) => !da.has(k))];
  fs.writeFileSync(IDX, JSON.stringify(idx, null, 0).replace(/,/g, ',\n'));
  const en = katalog('en') || {}, teile = []; let teil = [];
  idx.forEach((k, i) => { const v = q.get(k); if (!v) return; teil.push(`${i}|${v.max || ''}|${zu(v.de)}|${zu(en[k])}|${k}: ${zu(v.wo)}${v.gleich ? ' [darf gleich bleiben]' : ''}`); if (teil.length === JE) { teile.push(teil); teil = []; } });
  if (teil.length) teile.push(teil);
  for (const f of fs.readdirSync(A)) if (/^\d+\.txt$/.test(f)) fs.unlinkSync(path.join(A, f));
  teile.forEach((t, i) => fs.writeFileSync(path.join(A, `${String(i + 1).padStart(2, '0')}.txt`), t.join('\n') + '\n'));
  console.log(`${q.size} Texte in ${teile.length} Dateien (${A})`);
} else if (was === 'ein' || was === 'offen') {
  const S = sprachstart(), l = S.NACH[code]; if (!l) { console.log('unbekannte Sprache', code); process.exit(1); }
  const idx = JSON.parse(fs.readFileSync(IDX, 'utf8')), texte = katalog(code) || {}, st = stand(code), en = katalog('en') || {};
  if (was === 'ein') {
    const ordner = path.join(A, code), gesehen = new Map(); let ok = 0, schlecht = 0, hin = 0, veraltet = 0;
    for (const f of fs.readdirSync(ordner).filter((x) => x.endsWith('.txt')).sort()) {
      for (const z of fs.readFileSync(path.join(ordner, f), 'utf8').replace(/^\ufeff/, '').split(/\r?\n/)) {
        if (!z.trim()) continue;
        const m = /^\s*(\d+)\|(.*)$/.exec(z); if (!m) { console.log(`FEHLER ${f}: Zeile ohne Nummer: ${z.slice(0, 60)}`); schlecht++; continue; }
        gesehen.set(+m[1], { s: auf(m[2]), f });
      }
    }
    for (const [n, { s, f }] of gesehen) {
      const k = idx[n], v = q.get(k); if (!v) { console.log(`FEHLER ${f}: Nummer ${n} gibt es nicht`); schlecht++; continue; }
      const r = pruefeText(k, v, s, l);
      if (r.fehler.length) { console.log(`FEHLER ${n} ${k}: ${r.fehler.join(' · ')}  ← ${zu(s).slice(0, 140)}`); schlecht++; continue; }
      if (r.hinweise.length) { hin++; console.log(`Hinweis ${n} ${k}: ${r.hinweise.join(' · ')}  ← ${zu(s).slice(0, 100)}`); }
      // Deutsch inzwischen geändert, Übersetzung gleich geblieben: bleibt als veraltet vermerkt, bis sie neu geschrieben oder mit --bestaetigt freigegeben ist
      const h = hash(v.de); if (texte[k] !== s || !st[k] || st[k] === h || process.argv.includes('--bestaetigt')) st[k] = h; else veraltet++;
      texte[k] = s; ok++;
    }
    for (const k of Object.keys(texte)) if (!q.has(k)) { delete texte[k]; delete st[k]; }
    schreibKatalog(code, texte, [...q.keys()]); schreibStand(code, st);
    const offen = [...q.keys()].filter((k) => texte[k] === undefined).length;
    console.log(`${code}: ${ok} übernommen, ${schlecht} fehlerhaft, ${hin} mit Hinweis, ${offen} fehlen noch von ${q.size}${veraltet ? `, ${veraltet} veraltet (Deutsch geändert, siehe „offen ${code}“)` : ''}`);
    process.exit(process.argv.includes('--strikt') && (schlecht || offen) ? 1 : 0);
  }
  let n = 0; idx.forEach((k, i) => { const v = q.get(k); if (!v || (texte[k] !== undefined && st[k] === hash(v.de))) return; n++; console.log(`${i}|${v.max || ''}|${zu(v.de)}|${zu(en[k])}|${k}: ${zu(v.wo)}${texte[k] !== undefined ? ` [bisher: ${zu(texte[k])}]` : ''}`); });
  if (!n) console.log(`${code}: nichts offen`);
} else if (was === 'zeig') {
  // knappe Gegenüberstellung zum Gegenlesen: Nummer|höchstens|Deutsch|Übersetzung, in Teilen zu 900 Zeilen
  const idx = JSON.parse(fs.readFileSync(IDX, 'utf8')), t = katalog(code) || {}, P = path.join(A, '_pruefung'); fs.mkdirSync(P, { recursive: true });
  const z = idx.map((k, i) => (q.has(k) ? `${i}|${q.get(k).max || ''}|${zu(q.get(k).de)}|${zu(t[k])}` : '')).filter(Boolean), aus = [];
  for (let i = 0; i < z.length; i += 900) { const f = path.join(P, `${code}-${i / 900 + 1}.txt`); fs.writeFileSync(f, z.slice(i, i + 900).join('\n') + '\n'); aus.push(path.basename(f)); }
  console.log(`${z.length} Zeilen → tools/sprachen/arbeit/_pruefung/: ${aus.join(', ')}`);
} else if (was === 'basis-ch') {
  // Schweizer Hochdeutsch: mechanischer Teil (ss, Guillemets). Alles Weitere steht als eigene Zeilen in späteren Dateien des Ordners.
  const idx = JSON.parse(fs.readFileSync(IDX, 'utf8')), P = path.join(A, 'de-CH'); fs.mkdirSync(P, { recursive: true });
  const ch = (s) => s.replace(/ß/g, 'ss').replace(/„/g, '«').replace(/“/g, '»').replace(/‚/g, '‹').replace(/‘/g, '›');
  fs.writeFileSync(path.join(P, '00-basis.txt'), idx.map((k, i) => (q.has(k) ? `${i}|${zu(ch(q.get(k).de))}` : '')).filter(Boolean).join('\n') + '\n'); console.log('00-basis.txt geschrieben');
} else console.log('aus | ein <code> | offen <code> | zeig <code> | basis-ch');
