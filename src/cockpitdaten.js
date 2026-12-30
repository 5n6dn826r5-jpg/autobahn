// Cockpits der Autos. Neues Auto mit Ego-Perspektive = Modell aus dem Generator (models/cockpit/<name>.glb) + ein Eintrag hier.
// Alle Maße in Fahrzeugkoordinaten: x rechts, y oben, z nach hinten, Meter.
import { WERKSTOFFE } from './cockpitmat.js?v=20261230014131';

export const COCKPIT_V = 1;          // bei neuen Modelldateien erhöhen

const VORGABE = {
  auge: [-0.37, 1.45, -0.03],        // Augpunkt im Innenraum (für das Hochformat komponiert, siehe Generator)
  blick: [-0.30, 1.66],              // Augpunkt in der Welt: etwas höher und näher zur Mitte, damit Spur und Lücken lesbar bleiben
  scheibe: [1.60, -0.35, 0.80, 1.02],// Dachkante y, z; halbe Innenbreite; Fensterunterkante (für den wandernden Sonnenfleck)
  band: [0.935, -0.95],              // Lage des Lichtbands y, z
  haube: { z: -1.03, y: 1.06, tiefer: 0.15 },     // Haube des echten Autos: alles vor z; etwas abgesenkt, damit mehr Straße zu sehen ist
  lenkung: 62,                       // Lenkradausschlag in Grad bei vollem Einschlag
  uhr: { farbe: '#ff7d1e', hell: '#ffe9d2' }, glut: [1.0, 0.2, 0.012], grund: [0.95, 0.24, 0.03],
  stoffe: {},                        // Werkstoffnummer -> [Farbe, Rauheit, Metall, Muster, Kachel, Stärke] (nur Abweichungen)
};

const AUTOS = {
  // Kronwerk K5 V10: Anthrazit mit Cognac-Leder
  e60: { modell: 'e60', titel: 'K5 V10', stoffe: { 3: ['#a3182b', 0.5, 0, 1, 0.07, 0.5], 4: ['#5e3419', 0.58, 0, 1, 0.07, 0.5] } },
};

/** nur die Frage, ob es eins gibt (jedes Bild gestellt, deshalb ohne neue Objekte) */
export const hatCockpit = (form) => Object.hasOwn(AUTOS, form);
/** Cockpit zu einer Fahrzeugform oder null (dann gibt es für dieses Auto keine Ego-Perspektive) */
export function cockpitVon(form) {
  const a = AUTOS[form];
  return a ? { ...VORGABE, ...a, haube: { ...VORGABE.haube, ...a.haube }, uhr: { ...VORGABE.uhr, ...a.uhr }, tabelle: WERKSTOFFE.map((w, i) => (a.stoffe && a.stoffe[i]) || w) } : null;
}
