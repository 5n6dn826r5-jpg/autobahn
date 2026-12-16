// Optik aus dem Tuning: Lack, Felgen, Scheibentönung, Unterbodenbeleuchtung – je Auto gespeichert (Preise: tuning.js OPTIK_PRICE).
import * as THREE from 'three';
import { recolor } from './cars.js?v=20261216133738';

export const SHOP_CATS = [
  {
    key: 'paint', name: 'Lack', price: 1500,
    options: [
      ['blau', 'Autobahnblau', 0x2b5fae], ['weiss', 'Polarweiß', 0xececea], ['schwarz', 'Schwarz', 0x141619],
      ['silber', 'Silber', 0xb4b9bf], ['nardo', 'Nardograu', 0x7d8287], ['rot', 'Rot', 0xb3141c],
      ['gelb', 'Gelb', 0xf2c230], ['orange', 'Orange', 0xe8661c], ['gruen', 'Grün', 0x2f6a46],
      ['violett', 'Violett', 0x5b2d8a], ['babyblau', 'Babyblau', 0x8fb9e0], ['petrol', 'Petrol', 0x10565e],
    ],
  },
  {
    key: 'rims', name: 'Felgen', price: 3000,
    options: [
      ['silber', 'Silber', 0xb9c0c7], ['schwarz', 'Schwarz', 0x1d1f22], ['gold', 'Gold', 0xc9a24a],
      ['chrom', 'Chrom', 0xeef1f4], ['bronze', 'Bronze', 0x8a6a45], ['weiss', 'Weiß', 0xf0f0ee],
    ],
  },
  {
    key: 'tint', name: 'Tönung', price: 1000,
    options: [['keine', 'Keine', 0x40505e], ['leicht', 'Leicht', 0x2a3540], ['mittel', 'Mittel', 0x161d24], ['limo', 'Limo', 0x050607]],
  },
  {
    key: 'glow', name: 'Unterboden', price: 4000,
    options: [['aus', 'Aus', null], ['blau', 'Blau', 0x2f7bff], ['rot', 'Rot', 0xff2a3a], ['gruen', 'Grün', 0x22ff77], ['lila', 'Lila', 0xb04bff], ['weiss', 'Weiß', 0xffffff]],
  },
];

/** Standard-Optik eines Autos (kostenlos) */
export function defaultCustom(paintKey = 'blau') {
  return {
    paint: { owned: [paintKey], sel: paintKey },
    rims: { owned: ['silber'], sel: 'silber' },
    tint: { owned: ['keine'], sel: 'keine' },
    glow: { owned: ['aus'], sel: 'aus' },
  };
}

export const optionOf = (cat, key) => SHOP_CATS.find((c) => c.key === cat).options.find((o) => o[0] === key);

const cache = new Map();
const cached = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const rimMat = (hex) => cached(`rim${hex}`, () => new THREE.MeshStandardMaterial({ color: hex, metalness: 0.9, roughness: hex === 0xeef1f4 ? 0.08 : hex === 0x1d1f22 ? 0.4 : 0.25 }));
const glassMat = (hex) => cached(`glass${hex}`, () => new THREE.MeshPhysicalMaterial({ color: hex, metalness: 0.1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02 }));

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 64, 4, 32, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

/** wendet die gewählte Optik auf ein gebautes Auto an (sel: { paint, rims, tint, glow } als Schlüssel) */
export function applyCustom(car, sel) {
  const p = optionOf('paint', sel.paint);
  if (p) recolor(car, p[2]);
  const r = optionOf('rims', sel.rims);
  if (r && car.meshes.rim) car.meshes.rim.material = rimMat(r[2]);
  const t = optionOf('tint', sel.tint);
  if (t && car.meshes.glass) car.meshes.glass.material = glassMat(t[2]);
  const gl = optionOf('glow', sel.glow);
  if (!car.glow) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.03;
    m.scale.set(car.wid * 1.5, car.len * 1.05, 1);
    m.renderOrder = 2;
    car.group.add(m);
    car.glow = m;
  }
  car.glow.visible = !!(gl && gl[2] !== null);
  if (car.glow.visible) car.glow.material.color.setHex(gl[2]);
}
