// Verkehrsschilder als Texturen (Canvas) und einfache 3D-Schilder mit Pfosten/Schilderbrücke.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/addons/BufferGeometryUtils.js?v=20261223010247';

export let SIGN_BLUE = '#0B4E93';     // Autobahnblau (angelehnt an RAL 5017); je Welt umstellbar (Schweiz/Japan/USA grün)
export function setSignColor(c) { SIGN_BLUE = c || '#0B4E93'; }
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';

let fontReady = null;
export function loadSignFont() {
  if (!fontReady) {
    const faces = [
      new FontFace('Barlow Condensed', 'url(fonts/barlow-condensed-latin-600-normal.woff2)', { weight: '600' }),
      new FontFace('Barlow Condensed', 'url(fonts/barlow-condensed-latin-700-normal.woff2)', { weight: '700' }),
    ];
    fontReady = Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)).catch(() => null)));
  }
  return fontReady;
}

let maxAniso = 4;
export function setSignAniso(a) { maxAniso = a; }

function tex(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

function blueBoard(g, w, h) {
  g.fillStyle = SIGN_BLUE;
  roundRect(g, 0, 0, w, h, h * 0.06);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = h * 0.025;
  roundRect(g, h * 0.035, h * 0.035, w - h * 0.07, h * 0.93, h * 0.04);
  g.stroke();
}

function fitText(g, text, maxW, size, weight = 700) {
  let s = size;
  g.font = `${weight} ${s}px ${FONT}`;
  while (g.measureText(text).width > maxW && s > 10) { s -= 2; g.font = `${weight} ${s}px ${FONT}`; }
  return s;
}

// Ausfahrt-Nummer im weiß umrandeten Feld
function exitNumber(g, x, y, h, num) {
  const s = h * 0.8;
  g.font = `700 ${s}px ${FONT}`;
  const tw = g.measureText(String(num)).width;
  const w = Math.max(h * 0.9, tw + h * 0.35);
  g.strokeStyle = '#fff';
  g.lineWidth = h * 0.08;
  roundRect(g, x, y, w, h, h * 0.12);
  g.stroke();
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText(String(num), x + w / 2, y + h * 0.55);
  return w;
}

// Symbol Anschlussstelle: senkrechter Strich mit Abzweig nach rechts
function junctionSymbol(g, x, y, h) {
  g.strokeStyle = '#fff';
  g.lineCap = 'butt';
  g.lineWidth = h * 0.16;
  g.beginPath();
  g.moveTo(x, y + h); g.lineTo(x, y);
  g.stroke();
  g.lineWidth = h * 0.11;
  g.beginPath();
  g.moveTo(x, y + h * 0.75);
  g.quadraticCurveTo(x, y + h * 0.4, x + h * 0.35, y + h * 0.25);
  g.stroke();
}

function arrow(g, x, y, len, angle, width) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.fillStyle = '#fff';
  g.fillRect(-width / 2, -len * 0.25, width, len * 0.75);
  g.beginPath();
  g.moveTo(-width * 1.6, -len * 0.25);
  g.lineTo(0, -len * 0.75);
  g.lineTo(width * 1.6, -len * 0.25);
  g.closePath();
  g.fill();
  g.restore();
}

// Autobahn-Sinnbild (Brücke über zwei Fahrbahnen) – ohne Ortsnamen, überall verständlich
function autobahnSymbol(g, cx, top, h) {
  const w = h * 0.95;
  g.fillStyle = '#fff';
  // zwei Fahrbahnen, zum Horizont hin schmaler
  g.beginPath();
  g.moveTo(cx - w * 0.5, top + h); g.lineTo(cx - w * 0.07, top + h * 0.42); g.lineTo(cx - w * 0.03, top + h * 0.42); g.lineTo(cx - w * 0.12, top + h);
  g.closePath(); g.fill();
  g.beginPath();
  g.moveTo(cx + w * 0.5, top + h); g.lineTo(cx + w * 0.07, top + h * 0.42); g.lineTo(cx + w * 0.03, top + h * 0.42); g.lineTo(cx + w * 0.12, top + h);
  g.closePath(); g.fill();
  // Brücke
  g.lineWidth = h * 0.11;
  g.strokeStyle = '#fff';
  g.beginPath();
  g.moveTo(cx - w * 0.55, top + h * 0.3); g.quadraticCurveTo(cx, top - h * 0.02, cx + w * 0.55, top + h * 0.3);
  g.stroke();
}

/** Ankündigungstafel (1000 m): Nummer, Symbol, „Ausfahrt“ (keine Ortsnamen) */
export function announcementTexture(num) {
  const city = 'Ausfahrt';
  const [c, g] = canvas(1024, 512);
  blueBoard(g, 1024, 512);
  const nw = exitNumber(g, 60, 60, 120, num);
  junctionSymbol(g, 60 + nw + 70, 50, 140);
  g.fillStyle = '#fff';
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  fitText(g, city, 880, 190);
  g.fillText(city, 70, 420);
  return tex(c);
}

/** Vorwegweiser-Tafel über der Fahrbahn: geradeaus weiter auf der Autobahn (Pfeil + Sinnbild) */
export function straightTexture() {
  const [c, g] = canvas(1024, 512);
  blueBoard(g, 1024, 512);
  arrow(g, 300, 335, 260, 0, 46);
  autobahnSymbol(g, 650, 120, 280);
  return tex(c);
}

/** Vorwegweiser-Tafel über der Ausfahrtsspur: Ausfahrt nach rechts (keine Ortsnamen) */
export function exitBoardTexture(num, dist) {
  const city = 'Ausfahrt';
  const [c, g] = canvas(1024, 512);
  blueBoard(g, 1024, 512);
  const nw = exitNumber(g, 60, 50, 110, num);
  g.fillStyle = '#fff';
  g.textAlign = 'left';
  fitText(g, `${dist}`, 300, 90, 600);
  g.fillText(`${dist}`, 60 + nw + 40, 140);
  fitText(g, city, 700, 160);
  g.fillText(city, 60, 330);
  arrow(g, 880, 360, 230, Math.PI * 0.75, 40);
  return tex(c);
}

/** Zeichen 333: Ausfahrt */
export function ausfahrtTexture() {
  const [c, g] = canvas(1024, 384);
  blueBoard(g, 1024, 384);
  g.fillStyle = '#fff';
  g.textAlign = 'left';
  fitText(g, 'Ausfahrt', 640, 190);
  g.fillText('Ausfahrt', 70, 255);
  arrow(g, 860, 230, 230, Math.PI * 0.25, 40);
  return tex(c);
}

/** Zeichen 450: Ankündigungsbake mit n Streifen */
export function bakeTexture(n) {
  const [c, g] = canvas(128, 512);
  g.fillStyle = SIGN_BLUE;
  g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#fff';
  const h = 512 / 4;
  for (let i = 0; i < n; i++) {
    const y0 = 512 - (i + 1) * h + 18;
    g.beginPath();
    g.moveTo(0, y0 + 40); g.lineTo(128, y0); g.lineTo(128, y0 + 48); g.lineTo(0, y0 + 88);
    g.closePath(); g.fill();
  }
  return tex(c);
}

/** Leitbake (Baustelle): rot-weiß schräg gestreift */
export function leitbakeTexture() {
  const [c, g] = canvas(128, 512);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 128, 512);
  g.fillStyle = '#d0101a';
  for (let y = -128; y < 640; y += 110) {
    g.beginPath();
    g.moveTo(0, y + 55); g.lineTo(128, y); g.lineTo(128, y + 55); g.lineTo(0, y + 110);
    g.closePath(); g.fill();
  }
  return tex(c);
}

/** Zeichen 123: Baustelle (Warndreieck mit Arbeiter) */
export function baustelleTexture() {
  const [c, g] = canvas(512, 460);
  g.fillStyle = '#fff';
  g.strokeStyle = '#c8101a';
  g.lineWidth = 46;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(256, 40); g.lineTo(480, 430); g.lineTo(32, 430); g.closePath();
  g.fill(); g.stroke();
  g.fillStyle = '#111';
  // Arbeiter mit Schaufel und Erdhaufen
  g.beginPath(); g.arc(250, 190, 26, 0, Math.PI * 2); g.fill();
  g.save(); g.translate(240, 280); g.rotate(-0.35); g.fillRect(-18, -60, 36, 110); g.restore();
  g.save(); g.translate(205, 340); g.rotate(0.3); g.fillRect(-9, -40, 18, 80); g.restore();
  g.save(); g.translate(275, 345); g.rotate(-0.15); g.fillRect(-9, -40, 18, 80); g.restore();
  g.save(); g.translate(300, 255); g.rotate(0.9); g.fillRect(-5, -70, 10, 140); g.restore();
  g.beginPath(); g.moveTo(320, 380); g.quadraticCurveTo(360, 320, 410, 380); g.closePath(); g.fill();
  return tex(c);
}

/** Zeichen 123 mit Zusatzzeichen „Entfernung“ darunter (Vorwarnung, z. B. 800 m) */
export function baustelleDistTexture(text) {
  const [c, g] = canvas(512, 660);
  g.drawImage(baustelleTexture().image, 0, 0);
  g.fillStyle = '#fff'; g.strokeStyle = '#111'; g.lineWidth = 10;
  g.fillRect(56, 488, 400, 150); g.strokeRect(61, 493, 390, 140);
  g.fillStyle = '#111';
  g.font = `700 104px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 566);
  return tex(c);
}

/** Zeichen 282: Ende aller Streckenverbote (weiße Scheibe, schwarze Schrägstreifen) */
export function endeTexture() {
  const [c, g] = canvas(256, 256);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#222'; g.lineWidth = 6; g.stroke();
  g.save(); g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.clip();
  g.strokeStyle = '#333'; g.lineWidth = 7;
  for (let k = -5; k <= 5; k++) { g.beginPath(); g.moveTo(40 + k * 16, 250); g.lineTo(250 + k * 16, 40); g.stroke(); }
  g.restore();
  return tex(c);
}

/** fahrbare Absperrtafel: rot-weiß, Pfeil aus gelben Leuchten */
export function absperrTexture(dir) {
  const [c, g] = canvas(512, 512);
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#d0101a';
  for (let x = -512; x < 1024; x += 128) {
    g.beginPath();
    g.moveTo(x, 512); g.lineTo(x + 64, 512); g.lineTo(x + 64 + 512, 0); g.lineTo(x + 512, 0);
    g.closePath(); g.fill();
  }
  g.fillStyle = '#111';
  g.fillRect(70, 150, 372, 212);
  return tex(c);
}

// --- 3D-Teile -------------------------------------------------------------

const postMat = new THREE.MeshStandardMaterial({ color: 0x9aa1a7, metalness: 0.6, roughness: 0.45 });
const backMat = new THREE.MeshStandardMaterial({ color: 0x8d949a, metalness: 0.5, roughness: 0.5 });

/** Schild auf zwei Pfosten (Breite w, Höhe h, Unterkante y0) */
export function postSign(texture, w, h, y0) {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45, metalness: 0.1 }));
  face.position.set(0, y0 + h / 2, 0.06);
  const back = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), backMat);
  back.position.set(0, y0 + h / 2, 0);
  back.castShadow = true;
  g.add(face, back);
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, y0 + h, 10), postMat);
    p.position.set(sx * w * 0.3, (y0 + h) / 2, -0.1);
    p.castShadow = true;
    g.add(p);
  }
  return g;
}

/** Schilderbrücke über der Fahrbahn: Pfosten bei xL und xR, Tafeln [{tex, x, w}] */
export function gantry(xL, xR, boards) {
  const g = new THREE.Group();
  const H = 7.2;
  const steel = [];
  for (const x of [xL, xR]) steel.push(new THREE.BoxGeometry(0.45, H, 0.45).translate(x, H / 2, 0));
  const span = xR - xL;
  for (const y of [H - 0.15, H - 1.15]) steel.push(new THREE.BoxGeometry(span, 0.18, 0.18).translate((xL + xR) / 2, y, -0.35));
  const n = Math.floor(span / 1.6);
  for (let i = 0; i < n; i++) {
    const s = new THREE.BoxGeometry(0.06, 1.35, 0.06).rotateZ(i % 2 ? 0.75 : -0.75);
    s.translate(xL + (i + 0.5) * (span / n), H - 0.65, -0.35);
    steel.push(s);
  }
  const frame = new THREE.Mesh(mergeGeometries(steel, false), postMat);
  frame.castShadow = true;
  g.add(frame);
  for (const b of boards) {
    const h = b.w * 0.5;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(b.w, h), new THREE.MeshStandardMaterial({ map: b.tex, roughness: 0.45, metalness: 0.1 }));
    face.position.set(b.x, H - 0.2 - h / 2, 0.02);
    const back = new THREE.Mesh(new THREE.BoxGeometry(b.w, h, 0.1), backMat);
    back.position.set(b.x, H - 0.2 - h / 2, -0.05);
    back.castShadow = true;
    g.add(back, face);
  }
  return g;
}
