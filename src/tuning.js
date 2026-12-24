// HIGHWAY OVERDOSE – Tuning: Motor, Federung, Handling, Nitro (je 3 Stufen) und Optik, alles je Auto gespeichert.
// Die Stufen wirken nur über Werte, die die Fahrphysik wirklich kennt: Beschleunigung und Vmax (main.js),
// Lenkfeder, Grip und Quertempo (player.js), Wanken, Schräglage und Höhe der Karosserie, Nitro-Dauer und -Schub.
import { NITRO, STEER } from './config.js?v=20261224112555';
import { writeSave, validPlate } from './save.js?v=20261224112555';
import { normalizePlate } from './platecore.js?v=20261224112555';
import { tuningPreis } from './preise.js?v=20261224112555';
import { zahle } from './kauf.js?v=20261224112555';

// Leistungsstufen: Wirkung (Faktoren auf die Serienwerte, immer ab Serie gerechnet). Preise je Fahrzeugklasse: preise.js
export const AREAS = [
  {
    key: 'motor', name: 'Motor', icon: 'engine',
    info: 'Mehr Beschleunigung und Höchstgeschwindigkeit',
    stages: [
      { acc: 0.08, vmax: 0.03 },
      { acc: 0.16, vmax: 0.06 },
      { acc: 0.25, vmax: 0.10 },
    ],
  },
  {
    key: 'federung', name: 'Federung', icon: 'spring',
    info: 'Tieferlegung, weniger Wanken, ruhiger beim Spurwechsel',
    stages: [
      { lower: 0.025, roll: 0.25, yaw: 0.05, grip: 0.04 },
      { lower: 0.045, roll: 0.45, yaw: 0.10, grip: 0.08 },
      { lower: 0.065, roll: 0.65, yaw: 0.15, grip: 0.12 },
    ],
  },
  {
    key: 'handling', name: 'Handling', icon: 'wheel',
    info: 'Direktere Lenkung, mehr Grip, schnellerer Spurwechsel',
    stages: [
      { react: 0.10, grip: 0.08, lat: 0.05 },
      { react: 0.20, grip: 0.16, lat: 0.10 },
      { react: 0.30, grip: 0.25, lat: 0.15 },
    ],
  },
  {
    key: 'nitro', name: 'Nitro', icon: 'nitro',
    info: 'Längerer und stärkerer Schub',
    stages: [
      { time: 0.5, plus: 0, push: 0, over: 0 },
      { time: 0.5, plus: 15, push: 0.15, over: 0.02 },
      { time: 1.0, plus: 25, push: 0.25, over: 0.04 },
    ],
  },
];
export const areaOf = (key) => AREAS.find((a) => a.key === key);
export const ROMAN = ['Serie', 'I', 'II', 'III'];

/** Preis der Stufe n (1–3) für dieses Auto */
export const stagePrice = (key, area, n) => tuningPreis(key, area, n);

/** Tuning eines Autos (lvl = gekauft, on = eingebaut; plate = eigenes Kennzeichen nur für dieses Auto) */
export function tuneOf(save, key) {
  if (!save.tuning || typeof save.tuning !== 'object') save.tuning = {};
  let t = save.tuning[key];
  if (!t || typeof t !== 'object') t = save.tuning[key] = {};
  for (const a of AREAS) {
    const s = t[a.key] && typeof t[a.key] === 'object' ? t[a.key] : {};
    const lvl = Math.max(0, Math.min(3, Math.floor(Number(s.lvl) || 0)));
    const on = Math.max(0, Math.min(lvl, Math.floor(Number.isFinite(s.on) ? s.on : lvl)));
    t[a.key] = { lvl, on };
  }
  if (t.plate !== undefined) { if (validPlate(t.plate)) t.plate = normalizePlate(t.plate); else delete t.plate; }
  t.plateBought = !!t.plateBought;
  return t;
}

/** Stufe n kaufen: nur die nächste, nur zum bestätigten Preis; zieht einmal ab und baut sie ein (Ergebnis wie zahle()) */
export function buyStage(save, key, area, n, gezeigt) {
  const a = areaOf(area);
  const s = tuneOf(save, key)[area];
  if (!a || n !== s.lvl + 1 || !a.stages[s.lvl]) return { ok: false, err: 'gesperrt' };
  const r = zahle(save, `tune:${key}:${area}:${n}`, gezeigt);
  if (!r.ok) return r;
  s.lvl += 1;
  s.on = s.lvl;
  writeSave(save);
  return r;
}

/** gekaufte Stufe ein- oder ausbauen (0 = Serie) */
export function installStage(save, key, area, n) {
  const s = tuneOf(save, key)[area];
  if (!(n >= 0 && n <= s.lvl) || s.on === n) return false;
  s.on = n;
  writeSave(save);
  return true;
}

/** Kennzeichen, das an diesem Auto hängt: eigenes (falls gekauft und gesetzt) sonst das aus dem Profil */
// seit dem Fahrerprofil: ein persönliches Kennzeichen für alle eigenen Autos (alte Kennzeichen je Auto bleiben gespeichert)
/** persönliches Kennzeichen; mit Pass-Rahmen (save.plateFrame) als Zusatzfeld frame */
export const plateOf = (save) => (save.plateFrame && save.plate && typeof save.plate === 'object' ? { ...save.plate, frame: save.plateFrame } : save.plate);

const stageOf = (area, n) => (n > 0 ? areaOf(area).stages[n - 1] : null);

/** Fahrleistungen mit eingebautem Motor (Serienwerte bleiben in CARS unverändert) */
export function tunedCar(car, t, n = t ? t.motor.on : 0) {
  const s = stageOf('motor', n);
  if (!s) return car;
  return { ...car, t100: Math.round((car.t100 / (1 + s.acc)) * 10) / 10, vmax: Math.round(car.vmax * (1 + s.vmax)), tuned: n };
}

/** Lenkung, Grip, Karosserie (Federung + Handling). Dämpfung bleibt kritisch: kein Nachschwingen, immer kontrollierbar. */
export function steerOf(t, f = t ? t.federung.on : 0, h = t ? t.handling.on : 0) {
  const F = stageOf('federung', f) || { lower: 0, roll: 0, yaw: 0, grip: 0 };
  const H = stageOf('handling', h) || { react: 0, grip: 0, lat: 0 };
  return {
    stiffness: STEER.stiffness * (1 + H.react),
    maxLatAccel: STEER.maxLatAccel * (1 + F.grip) * (1 + H.grip),
    maxLatSpeed: STEER.maxLatSpeed * (1 + H.lat),
    rollFactor: STEER.rollFactor * (1 - F.roll),
    yawFactor: STEER.yawFactor * (1 - F.yaw),
    lower: F.lower,
  };
}

/** Nitro mit eingebauter Stufe */
export function nitroOf(t, n = t ? t.nitro.on : 0) {
  const s = stageOf('nitro', n) || { time: 0, plus: 0, push: 0, over: 0 };
  return {
    time: NITRO.time + s.time,
    plusKmh: NITRO.plusKmh + s.plus,
    accelMult: NITRO.accelMult * (1 + s.push),
    overVmax: NITRO.overVmax + s.over,
  };
}

/** Karosserie absenken; Reifen und Felgen bleiben auf der Straße */
export function lowerCar(car, m) {
  if (!car || !car.body) return;
  car.lowerM = m;                       // Unterbodenlicht passt sich an
  for (const o of car.body.children) {
    if (o === car.meshes.tire || o === car.meshes.rim || o === car.meshes.disc || o === car.meshes.caliper) continue;
    if (o.userData.baseY === undefined) o.userData.baseY = o.position.y;
    o.position.y = o.userData.baseY - m;
  }
}

const dec = (n, d = 1) => n.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (x) => `${x > 0 ? '+' : ''}${Math.round(x * 100)} %`;

/** konkrete Wirkung einer Stufe gegenüber Serie, für die Anzeige vor dem Kauf */
export function effectRows(area, car, n) {
  if (area === 'motor') {
    const t = tunedCar(car, null, n);
    return [['0–100 km/h', `${dec(car.t100)} s`, `${dec(t.t100)} s`], ['Höchstgeschwindigkeit', `${car.vmax} km/h`, `${t.vmax} km/h`]];
  }
  if (area === 'federung') {
    const s = stageOf('federung', n);
    return [['Tieferlegung', '0 mm', `−${Math.round(s.lower * 1000)} mm`], ['Wanken', '100 %', `${Math.round((1 - s.roll) * 100)} %`],
      ['Stabilität beim Spurwechsel', 'Serie', pct(s.grip)]];
  }
  if (area === 'handling') {
    const s = stageOf('handling', n);
    return [['Lenkreaktion', 'Serie', pct(s.react)], ['Grip', 'Serie', pct(s.grip)], ['Spurwechsel-Tempo', 'Serie', pct(s.lat)]];
  }
  const a = nitroOf(null, 0), b = nitroOf(null, n);
  return [['Schub-Dauer', `${dec(a.time)} s`, `${dec(b.time)} s`], ['Extra-Tempo', `+${a.plusKmh} km/h`, `+${b.plusKmh} km/h`],
    ['Schubkraft', '100 %', `${Math.round((b.accelMult / a.accelMult) * 100)} %`]];
}
