// Garage: große 3D-Vorschau auf einer Drehscheibe. Ziehen dreht das Auto.
import * as THREE from 'three';
import { buildCar, setPlate, updatePopups } from './cars.js?v=20261214212501';
import { applyCustom } from './custom.js?v=20261214212501';

// Autos laut Konzept. shape = vorläufige Grundform, bis das echte Modell in Etappe 5 kommt.
// shape = Modell in cars.js, paint = Lack ab Werk (Schlüssel aus custom.js)
export const CARS = [
  { key: 'golf', name: 'VW Golf', price: 0, shape: 'golf', model: true, paint: 'blau' },
  { key: 'mx5', name: 'Mazda MX-5', price: 1000, shape: 'mx5', model: true, paint: 'rot' },
  { key: 'rs6', name: 'Audi RS6', price: 1500, shape: 'rs6', model: true, paint: 'nardo' },
  { key: 'gt63', name: 'Mercedes-AMG GT 63', price: 3000, shape: 'gt63', model: true, paint: 'silber' },
  { key: 'm3', name: 'BMW M3 Competition', price: 4000, shape: 'm3', model: true, paint: 'gruen' },
  { key: 'urus', name: 'Lamborghini Urus', price: 5000, shape: 'urus', model: true, paint: 'gelb' },
  { key: 'hellcat', name: 'Dodge Challenger Hellcat', price: 6000, shape: 'hellcat', model: true, paint: 'violett' },
  { key: 'gt3rs', name: 'Porsche 911 GT3 RS', price: 8000, shape: 'gt3rs', model: true, paint: 'weiss' },
  { key: 'gtr', name: 'Nissan GT-R R35', price: 10000, shape: 'gtr', model: true, paint: 'silber' },
  { key: 'aventador', name: 'Lamborghini Aventador', price: 12000, shape: 'aventador', model: true, paint: 'orange' },
  { key: 'e60', name: 'BMW E60', price: 20000, shape: 'e60', model: true, paint: 'schwarz' },
];
export const carByKey = (k) => CARS.find((c) => c.key === k) || CARS[0];

function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(256, 256, 0, 256, 256, 256);
  grd.addColorStop(0, '#2b4f7a');
  grd.addColorStop(0.45, '#163a63');
  grd.addColorStop(1, '#082a52');
  g.fillStyle = grd;
  g.fillRect(0, 0, 512, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Garage {
  constructor(envTexture) {
    const s = (this.scene = new THREE.Scene());
    s.background = new THREE.Color(0x082a52);
    s.fog = new THREE.Fog(0x082a52, 22, 40);
    s.environment = envTexture;
    s.environmentIntensity = 0.7;

    this.cam = new THREE.PerspectiveCamera(32, 1, 0.5, 80);

    // Boden, der in den Hintergrund übergeht
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    s.add(floor);

    // Drehscheibe mit weißer Randlinie wie auf den Autobahnschildern
    this.table = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(3.25, 3.3, 0.08, 96),
      new THREE.MeshStandardMaterial({ color: 0x0e2f55, metalness: 0.35, roughness: 0.45 }),
    );
    disc.position.y = 0.04;
    disc.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.02, 3.1, 128), new THREE.MeshBasicMaterial({ color: 0xffffff }));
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
    // Auto über die Bildmitte schieben, unten ist Platz für Name und Knopf
    const h = this.h || 800, w = this.w || 400;
    this.cam.setViewOffset(w, h, 0, h * 0.1, w, h);
  }

  /** Auto i auf die Scheibe stellen; sel = Optik, plate = Kennzeichen */
  show(i, dir = 1, sel = null, plate = null, force = false) {
    if (i === this.index && !force) { if (sel) this.preview(sel); if (plate) this.setPlate(plate); return; }
    this.index = i;
    const c = CARS[i];
    if (this.car) this.table.remove(this.car.group);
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
    this.popT = 0;
    this.table.add(car.group);
    this.radius = car.len / 2 + 0.5;
    this.frame();
    this.slide = 1;
    this.slideDir = dir;
  }

  /** Optik live ändern (Shop) */
  preview(sel) {
    if (this.car && CARS[this.index].model) applyCustom(this.car, sel);
  }

  setPlate(p) { if (this.car) setPlate(this.car, p); }

  drag(dxPx) {
    const d = (dxPx / Math.max(1, this.w)) * Math.PI * 1.6;
    this.angle += d;
    this.spin = d * 60;
  }

  update(dt) {
    // Klappscheinwerfer im Wechsel auf und zu
    this.popT = (this.popT || 0) + dt;
    if (this.car) updatePopups(this.car, dt, (this.popT % 5.6) > 1.2 && (this.popT % 5.6) < 4.2 ? 1 : 0);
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
