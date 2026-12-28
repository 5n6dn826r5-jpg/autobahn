// Setzt den deutschen Referenzkatalog aus tools/sprachen/quelle/*.json zusammen:  node tools/sprachen/bauen.mjs
import { quelle, schreibKatalog } from './lib.mjs';
const fehler = [], q = quelle(fehler);
for (const [k, v] of q) if (typeof v.de !== 'string' || !v.de.trim()) fehler.push(`${v.datei}: „${k}“ ohne deutschen Text`);
if (fehler.length) { fehler.forEach((f) => console.log('FEHLER', f)); process.exit(1); }
schreibKatalog('de', Object.fromEntries([...q].map(([k, v]) => [k, v.de])), [...q.keys()]);
console.log(`de.json: ${q.size} Texte`);
