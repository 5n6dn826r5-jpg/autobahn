// Gemeinsames für die Sprachwerkzeuge: Quelle (tools/sprachen/quelle/*.json) und Kataloge (data/sprachen/<code>.json)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const QUELLE = path.join(WURZEL, 'tools/sprachen/quelle'), ZIEL = path.join(WURZEL, 'data/sprachen'), STAND = path.join(WURZEL, 'tools/sprachen/stand');
export const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 8);
/** alle Quelltexte: Map Schlüssel → { de, wo, max, gleich, datei }. gleich: true = darf in anderen Sprachen unverändert bleiben */
export function quelle(fehler = []) {
  const m = new Map();
  for (const f of fs.readdirSync(QUELLE).filter((x) => x.endsWith('.json')).sort()) {
    const roh = fs.readFileSync(path.join(QUELLE, f), 'utf8');
    for (const x of doppelt(roh)) fehler.push(`${f}: Schlüssel „${x}“ steht doppelt`);
    let j; try { j = JSON.parse(roh); } catch (e) { fehler.push(`${f}: ${e.message}`); continue; }
    for (const [k, v] of Object.entries(j)) {
      if (m.has(k)) { fehler.push(`${f}: „${k}“ gibt es schon in ${m.get(k).datei}`); continue; }
      m.set(k, { ...v, datei: f });
    }
  }
  return m;
}
/** mehrfach vergebene Schlüssel einer Datei (JSON.parse würde sie stillschweigend überschreiben) */
export function doppelt(roh) { const n = new Map(); for (const x of roh.matchAll(/^\s*"([\w.-]+)"\s*:/gm)) if (x[1].includes('.')) n.set(x[1], (n.get(x[1]) || 0) + 1); return [...n].filter(([, c]) => c > 1).map(([k]) => k); }
export const katalog = (k) => { try { return JSON.parse(fs.readFileSync(path.join(ZIEL, `${k}.json`), 'utf8')).texte; } catch { return null; } };
/** Katalog schreiben: ein Schlüssel je Zeile, Reihenfolge der Quelle */
export function schreibKatalog(k, texte, ordnung) {
  const zeilen = ordnung.filter((x) => texte[x] !== undefined).map((x) => `    ${JSON.stringify(x)}: ${JSON.stringify(texte[x])}`);
  fs.mkdirSync(ZIEL, { recursive: true });
  fs.writeFileSync(path.join(ZIEL, `${k}.json`), `{\n  "sprache": ${JSON.stringify(k)},\n  "texte": {\n${zeilen.join(',\n')}\n  }\n}\n`);
}
export const stand = (k) => { try { return JSON.parse(fs.readFileSync(path.join(STAND, `${k}.json`), 'utf8')); } catch { return {}; } };
export function schreibStand(k, s) { fs.mkdirSync(STAND, { recursive: true }); fs.writeFileSync(path.join(STAND, `${k}.json`), JSON.stringify(s, null, 0).replace(/,/g, ',\n') + '\n'); }
/** Sprachliste aus src/sprachstart.js (einzige Quelle) */
export function sprachstart({ navigator = { languages: ['de-DE'], language: 'de-DE' }, speicher = null, suche = '' } = {}) {
  const w = { location: { search: suche } };
  const doc = { currentScript: null, documentElement: { setAttribute() {} } };
  vm.runInNewContext(fs.readFileSync(path.join(WURZEL, 'src/sprachstart.js'), 'utf8'), { window: w, document: doc, navigator, location: w.location, URL, URLSearchParams, localStorage: { getItem: () => speicher }, fetch: () => Promise.reject(new Error('kein Netz')), setTimeout, clearTimeout, Promise, JSON });
  w.__sprache.bereit.catch(() => {});
  return w.__sprache;
}
