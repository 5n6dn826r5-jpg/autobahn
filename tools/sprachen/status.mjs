// Stand je Sprache und Bildschirm als Tabelle: node tools/sprachen/status.mjs → docs/sprachen/STATUS.md
// Gezählt wird, was wirklich im Paket steht. „Rückfall“ = im Spiel erschiene Ersatz aus einer anderen Sprache.
import fs from 'node:fs';
import path from 'node:path';
import { WURZEL, quelle, katalog, stand, hash, sprachstart } from './lib.mjs';
import { pruefeText } from './regeln.mjs';
const q = quelle([]), S = sprachstart(), n = q.size, D = path.join(WURZEL, 'docs/sprachen');
let lesung = {}; try { lesung = JSON.parse(fs.readFileSync(path.join(D, 'lesung.json'), 'utf8')); } catch { /* noch keine Angaben */ }
const BEREICH = [['Start, Tutorial, Einstellungen', /^(start|system|language|onboard|tutorial|home|settings|pause|gate|update|install)\./], ['Garage, Tuning, Optik', /^(garage|garageList|tuning|optic|glow|car|vehicle|kit|bodykit|custom|page\.garage|page\.tuning)/], ['Fahrt und Ereignisse', /^(run|score|event|hud|police|control|ghost|timetrial|timeTrial|result|audio|world|mode|replay|common)/], ['Crash und Ergebnis', /^(crash|mastery|page\.result|unlock)/],
  ['Aufgaben und Post', /^(tasks|mail|daily|page\.(tasks|mail|daily))/], ['Battle Pass', /^(pass|cosmetics|titles|title|page\.pass)/], ['Shop und Währungen', /^(shop|buy|delivery|wallet)/], ['Rivalen und 1v1', /^(rivals|rival|duel)/], ['Profil, Konto, Erfolge', /^(profile|account|achievements|achievement|showroom|board|plate|page|report|friends|online|save|restore)/]];
const wo = (k) => (BEREICH.find(([, r]) => r.test(k)) || ['Übriges'])[0], bereiche = [...BEREICH.map((b) => b[0]), 'Übriges'];
const zeilen = [], felder = [];
for (const l of S.LISTE) {
  const t = katalog(l.k) || {}, st = l.k === 'de' ? null : stand(l.k); let da = 0, alt = 0, gleich = 0, fehler = 0; const je = Object.fromEntries(bereiche.map((b) => [b, [0, 0]]));
  for (const [k, v] of q) { const f = je[wo(k)]; f[1]++; if (t[k] === undefined) continue; da++; f[0]++; if (st && st[k] !== hash(v.de)) alt++; if (l.k !== 'de' && t[k] === v.de && !v.gleich) gleich++; if (l.k !== 'de' && pruefeText(k, v, t[k], l).fehler.length) fehler++; }
  const e = lesung[l.k] || {}, offen = n - da;
  zeilen.push(`| ${l.n} | \`${l.k}\` | ${n} | ${da} | ${offen} | ${alt} | ${l.k === 'de' ? '–' : gleich} | ${fehler} | ${l.k === 'de' ? 'Ausgangstext' : e.gegengelesen ? `gegengelesen (${e.gegengelesen})` : offen ? 'offen' : 'nicht gegengelesen'} | ${e.bild || '–'} | nein |`);
  felder.push(`| \`${l.k}\` | ${bereiche.map((b) => (je[b][1] ? (je[b][0] === je[b][1] ? '✓' : `${je[b][0]}/${je[b][1]}`) : '–')).join(' | ')} |`);
}
fs.writeFileSync(path.join(D, 'STATUS.md'), `# Stand der Sprachen

Erzeugt mit \`node tools/sprachen/status.mjs\`. ${S.LISTE.length} Sprachen, ${n} Texte je Sprache.

- **Übersetzt**: Texte, die im Paket der Sprache selbst stehen. **Rückfall/offen**: fehlen dort, im Spiel erschiene die nächste Sprache der Kette.
- **Veraltet**: Der deutsche Text wurde nach der Übersetzung geändert.
- **Wie Deutsch**: wörtlich gleich, meist Eigennamen und Wörter wie „Garage“ oder „Nitro“. Bei Deutsch (Schweiz) und Aargauisch ist das oft richtig.
- **Gegengelesen** heisst: ein zweiter, unabhängiger KI-Durchgang über alle Texte. **Muttersprachlich geprüft ist keine Sprache.**

| Sprache | Kürzel | Texte | Übersetzt | Rückfall/offen | Veraltet | Wie Deutsch | Technische Fehler | Sprachprüfung | Bildprüfung | Muttersprachlich |
|---|---|---|---|---|---|---|---|---|---|---|
${zeilen.join('\n')}

## Je Bildschirm

✓ = alle Texte des Bereichs übersetzt

| Kürzel | ${bereiche.join(' | ')} |
|---|${bereiche.map(() => '---').join('|')}|
${felder.join('\n')}
`);
const ohne = [...q.keys()].filter((k) => wo(k) === 'Übriges'); console.log(`STATUS.md: ${S.LISTE.length} Sprachen, Bereich „Übriges“ ${ohne.length}`, [...new Set(ohne.map((k) => k.split('.')[0]))].join(' '));
