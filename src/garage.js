// Garage: große 3D-Vorschau auf einer Drehscheibe. Ziehen dreht das Auto.
import { lowerCar } from './tuning.js?v=20261216120050';
import * as THREE from 'three';
import { buildCar, setPlate, updatePopups, setNitro, usesModel, hasModel } from './cars.js?v=20261216120050';
import { loadModel } from './glbcar.js?v=20261216120050';
import { applyCustom } from './custom.js?v=20261216120050';

// shape = Modell in cars.js, paint = Lack ab Werk (Schlüssel aus custom.js)
// Fahrleistungen: Werksangaben ohne Tuning, jeweils die stärkste Serienversion
// (Ausnahmen: Golf als normales Startauto, E60 als M5 mit Werksoption ohne Abregelung).
// ps = Leistung, t100 = 0–100 km/h in s, vmax = Höchstgeschwindigkeit, tacho = Ende der Tachoskala.
// Reihenfolge und Preis nach Tempo: wer schneller ist, kostet mehr.
export const CARS = [
  { key: 'golf', name: 'VW Golf', variant: 'Golf 8 · 1.0 TSI', ps: 110, t100: 10.2, vmax: 202, tacho: 240, price: 0, shape: 'golf', model: true, paint: 'blau' },
  { key: 'mx5', name: 'Mazda MX-5', variant: 'NA · 1.8 16V', ps: 131, t100: 8.7, vmax: 197, tacho: 240, price: 1000, shape: 'mx5', model: true, paint: 'rot' },
  { key: 'm3', name: 'BMW M3 Competition', variant: 'G80 · M xDrive', ps: 530, t100: 3.5, vmax: 250, tacho: 330, price: 2500, shape: 'm3', model: true, paint: 'gruen' },
  { key: 'rs6', name: 'Audi RS6', variant: 'Avant performance', ps: 630, t100: 3.4, vmax: 280, tacho: 320, price: 4000, shape: 'rs6', model: true, paint: 'nardo' },
  { key: 'gt3rs', name: 'Porsche 911 GT3 RS', variant: '992', ps: 525, t100: 3.2, vmax: 296, tacho: 330, price: 6000, shape: 'gt3rs', model: true, paint: 'weiss' },
  { key: 'e60', name: 'BMW E60', variant: 'M5 · V10', ps: 507, t100: 4.7, vmax: 305, tacho: 330, price: 8000, shape: 'e60', model: true, paint: 'schwarz' },
  { key: 'urus', name: 'Lamborghini Urus', variant: 'SE Performante', ps: 812, t100: 3.3, vmax: 312, tacho: 360, price: 10000, shape: 'urus', model: true, paint: 'gelb' },
  { key: 'gt63', name: 'Mercedes-AMG GT 63', variant: 'S 4MATIC+ 4-Türer', ps: 639, t100: 3.2, vmax: 315, tacho: 360, price: 12000, shape: 'gt63', model: true, paint: 'silber' },
  { key: 'gtr', name: 'Nissan GT-R R35', variant: 'Nismo', ps: 600, t100: 2.8, vmax: 315, tacho: 340, price: 14000, shape: 'gtr', model: true, paint: 'silber' },
  { key: 'hellcat', name: 'Dodge Challenger Hellcat', variant: 'SRT Redeye', ps: 808, t100: 3.6, vmax: 327, tacho: 360, price: 17000, shape: 'hellcat', model: true, paint: 'violett' },
  { key: 'aventador', name: 'Lamborghini Aventador', variant: 'LP 780-4 Ultimae', ps: 780, t100: 2.8, vmax: 355, tacho: 400, price: 20000, shape: 'aventador', model: true, paint: 'orange' },
  // Blender-Modelle (models/cars); Fahrleistungen der stärksten Serienversion
  { key: 'rs3', name: 'Audi RS3', variant: 'Sportback 8Y', ps: 400, t100: 3.8, vmax: 290, tacho: 320, price: 12000, shape: 'rs3', model: true, paint: 'gruen' },
  { key: 'm3e46csl', name: 'BMW M3 CSL', variant: 'E46', ps: 360, t100: 4.9, vmax: 250, tacho: 300, price: 20000, shape: 'm3e46csl', model: true, paint: 'silber' },
  { key: 'r34', name: 'Nissan Skyline GT-R', variant: 'R34 · V-Spec', ps: 280, t100: 4.9, vmax: 250, tacho: 300, price: 60000, shape: 'r34', model: true, paint: 'blau' },
  { key: 'cls63', name: 'Mercedes CLS 63 AMG', variant: 'S 4MATIC · C218', ps: 585, t100: 3.6, vmax: 300, tacho: 330, price: 75000, shape: 'cls63', model: true, paint: 'weiss' },
  { key: 'm4f82', name: 'BMW M4 Competition', variant: 'F82', ps: 450, t100: 4.0, vmax: 280, tacho: 330, price: 110000, shape: 'm4f82', model: true, paint: 'gelb' },
  { key: 'm5f90', name: 'BMW M5 Competition', variant: 'F90 · LCI', ps: 625, t100: 3.3, vmax: 305, tacho: 330, price: 185000, shape: 'm5f90', model: true, paint: 'petrol' },
  { key: 'r8', name: 'Audi R8 V10', variant: 'performance quattro', ps: 620, t100: 3.1, vmax: 331, tacho: 360, price: 245000, shape: 'r8', model: true, paint: 'rot' },
  { key: 'f812', name: 'Ferrari 812 Superfast', variant: 'V12', ps: 800, t100: 2.9, vmax: 340, tacho: 360, price: 330000, shape: 'f812', model: true, paint: 'rot' },
  { key: 'multipla', name: 'Fiat Multipla', variant: '1.9 Multijet 120 · Facelift', ps: 120, t100: 12.1, vmax: 178, tacho: 220, price: 0, shape: 'multipla', model: true, paint: 'babyblau' },
  { key: 'm3e30', name: 'BMW M3', variant: 'E30 · Sport Evolution', ps: 238, t100: 6.5, vmax: 248, tacho: 280, price: 0, shape: 'm3e30', model: true, paint: 'weiss' },
];
export const carByKey = (k) => CARS.find((c) => c.key === k) || CARS[0];

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  grd.addColorStop(0, '#2a2d34');
  grd.addColorStop(0.45, '#17191e');
  grd.addColorStop(1, '#090a0d');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Garage {
  constructor(envTexture) {
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color(0x090a0d);
    s.fog = new THREE.Fog(0x090a0d, 22, 40);
    s.environment = envTexture;
    s.environmentIntensity = 0.7;

    this.cam = new THREE.PerspectiveCamera(32, 1, 0.5, 80);

    // Boden, der in den Hintergrund übergeht
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);

    // Drehscheibe mit roter Randlinie (Racing Red aus dem Logo)
    this.table = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.25, 3.3, 0.08, 96),
      new THREE.MeshStandardMaterial({ color: 0x1a1c22, metalness: 0.35, roughness: 0.45 }),
    );
    disc.position.y = 0.04;
    disc.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.02, 3.1, 128), new THREE.MeshBasicMaterial({ color: 0xff2438 }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.083;
    this.table.add(disc, ring);
    s.add(this.table);

    s.add(new THREE.HemisphereLight(0xcfe3ff, 0x0b2340, 0.55));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(-5, 9, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 2, far: 25 });
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    s.add(key);
    const rim = new THREE.DirectionalLight(0x9cc4ff, 1.6);
    rim.position.set(6, 4, -7);
    s.add(rim);

    // Stoff für Autos, deren Modell noch fehlt (Abdeckplane)
    this.cloth = new THREE.MeshStandardMaterial({ color: 0xb9bec6, roughness: 0.95, metalness: 0 });

    this.car = null;
    this.index = -1;
    this.angle = -2.5;     // Startwinkel: Front schräg zur Kamera
    this.radius = 2.4;     // halbe Länge des Autos plus Rand
    this.spin = 0;         // Schwung nach dem Loslassen
    this.dragging = false;
    this.slide = 0;        // Einfahr-Animation beim Wechsel
    this.slideDir = 1;
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.frame();
  }

  // Abstand so wählen, dass das Auto von der Seite gesehen die Bildbreite füllt
  frame() {
    const a = this.cam.aspect || 0.5;
    const vh = THREE.MathUtils.degToRad(this.cam.fov);
    const hh = 2 * Math.atan(Math.tan(vh / 2) * a);
    const d = Math.min(this.radius / Math.tan(hh / 2), 22);
    const el = THREE.MathUtils.degToRad(17);
    this.cam.position.set(0, Math.sin(el) * d + 0.7, Math.cos(el) * d);
    this.cam.lookAt(0, 0.7, 0);
    // Auto in die freie Fläche zwischen Kopfzeile und Leiste unten schieben (misst die UI, sonst 40 % Bildhöhe)
    const h = this.h || 800, w = this.w || 400;
    const free = this.fBot - this.fTop;
    const y = free > 80 ? this.fTop + free * 0.46 : h * 0.4;
    this.cam.setViewOffset(w, h, 0, h / 2 - y, w, h);
  }

  /** freie Fläche für das Auto (Bildschirm-Pixel von oben) */
  focus(top, bottom) {
    if (Math.abs((this.fTop || 0) - top) < 1 && Math.abs((this.fBot || 0) - bottom) < 1) return;
    this.fTop = top; this.fBot = bottom;
    this.frame();
  }

  /** Auto i auf die Scheibe stellen; sel = Optik, plate = Kennzeichen */
  show(i, dir = 1, sel = null, plate = null, force = false) {
    if (i === this.index && !force) { if (sel) this.preview(sel); if (plate) this.setPlate(plate); return; }
    this.index = i;
    const c = CARS[i];
    this.last = { sel, plate };
    if (this.car) this.table.remove(this.car.group);
    // Blender-Modell noch nicht geladen: Drehscheibe kurz leer, dann erscheint das Auto
    if (hasModel(c.shape) && !usesModel(c.shape)) {
      this.car = null;
      loadModel(c.shape).then(() => { if (this.index === i) { this.index = -1; this.show(i, dir, this.last.sel, this.last.plate, true); } });
      return;
    }
    const car = buildCar(c.shape, 0x3a3f46);
    if (c.model && sel) applyCustom(car, sel);
    if (plate) setPlate(car, plate);
    car.group.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
    if (!c.model) {
      // Plane über alles außer Reifen und Felgen
      for (const [k, m] of Object.entries(car.meshes)) {
        if (k === 'tire' || k === 'rim' || k === 'shadow') continue;
        m.material = this.cloth;
      }
      car.body.scale.set(1.03, 1.02, 1.02);
    }
    this.car = car;
    if (this.lowerM) lowerCar(car, this.lowerM);
    this.popT = 0;
    this.table.add(car.group);
    this.radius = car.len / 2 + 0.5;
    this.frame();
    this.slide = 1;
    this.slideDir = dir;
  }

  /** kein Auto auf der Drehscheibe (Platzhalter ohne Modell) */
  empty() {
    if (this.car) this.table.remove(this.car.group);
    this.car = null;
    this.index = -1;
  }

  /** Optik live ändern (Tuning: Optik) */
  preview(sel) {
    if (this.car && CARS[this.index].model) applyCustom(this.car, sel);
  }

  setPlate(p) { if (this.car) setPlate(this.car, p); }

  /** Tieferlegung (Tuning: Federung) auf der Drehscheibe zeigen */
  lower(m) { this.lowerM = m; if (this.car && this.index >= 0 && CARS[this.index].model) lowerCar(this.car, m); }

  /** Tuning: Nitro-Flammen an den Endrohren zeigen */
  nitroPreview(on) {
    this.nitroOn = on;
    if (!on && this.car && this.car.nitro) setNitro(this.car, 0, 0);
  }

  drag(dxPx) {
    const d = (dxPx / Math.max(1, this.w)) * Math.PI * 1.6;
    this.angle += d;
    this.spin = d * 60;
  }

  update(dt) {
    // Klappscheinwerfer im Wechsel auf und zu
    this.popT = (this.popT || 0) + dt;
    if (this.car) updatePopups(this.car, dt, (this.popT % 5.6) > 1.2 && (this.popT % 5.6) < 4.2 ? 1 : 0);
    if (this.car && this.nitroOn) setNitro(this.car, 0.85 + 0.15 * Math.sin(this.popT * 3), this.popT);
    if (!this.dragging) {
      this.spin *= Math.exp(-2.5 * dt);
      const auto = 0.25;                                     // langsames Drehen von selbst
      this.angle += (Math.abs(this.spin) > auto ? this.spin : auto) * dt;
    }
    this.table.rotation.y = this.angle;
    if (this.slide > 0) {
      this.slide = Math.max(0, this.slide - dt * 3.2);
      const k = this.slide * this.slide;
      if (this.car) {
        // fährt seitlich auf die Scheibe
        this.car.group.position.set(0, 0.08, 0);
        this.table.position.x = this.slideDir * k * 7;
      }
    } else this.table.position.x = 0;
  }
}
