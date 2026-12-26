// Garage: große 3D-Vorschau auf einer Drehscheibe. Ziehen dreht das Auto.
import { fullName } from './marken.js?v=20261226051401';
import { lowerCar } from './tuning.js?v=20261226051401';
import * as THREE from 'three';
import { buildCar, setPlate, updatePopups, setNitro, usesModel, hasModel, disposeCar } from './cars.js?v=20261226051401';
import { loadModel } from './glbcar.js?v=20261226051401';
import { setUnderglow, tickUnderglow } from './underglow.js?v=20261226051401';
import { applyCustom } from './custom.js?v=20261226051401';
import { stickerEuler } from './optik.js?v=20261226051401';

// shape = Modell in cars.js, paint = Lack ab Werk (Schlüssel aus custom.js)
// Fahrleistungen: Werksangaben ohne Tuning, jeweils die stärkste Serienversion
// (Ausnahmen: Golf als normales Startauto, E60 als M5 mit Werksoption ohne Abregelung).
// ps = Leistung, t100 = 0–100 km/h in s, vmax = Höchstgeschwindigkeit, tacho = Ende der Tachoskala.
// Kaufpreise stehen in preise.js, Freischaltungen in career.js.
export const CARS = [
  { key: 'golf', name: fullName('golf'), ps: 110, t100: 10.2, vmax: 202, tacho: 240, shape: 'golf', model: true, paint: 'blau' },
  { key: 'mx5', name: fullName('mx5'), ps: 131, t100: 8.7, vmax: 197, tacho: 240, shape: 'mx5', model: true, paint: 'rot' },
  { key: 'm3', name: fullName('m3'), ps: 530, t100: 3.5, vmax: 250, tacho: 330, shape: 'm3', model: true, paint: 'gruen' },
  { key: 'rs6', name: fullName('rs6'), ps: 630, t100: 3.4, vmax: 280, tacho: 320, shape: 'rs6', model: true, paint: 'nardo' },
  { key: 'gt3rs', name: fullName('gt3rs'), ps: 525, t100: 3.2, vmax: 296, tacho: 330, shape: 'gt3rs', model: true, paint: 'weiss' },
  { key: 'e60', name: fullName('e60'), ps: 507, t100: 4.7, vmax: 305, tacho: 330, shape: 'e60', model: true, paint: 'schwarz' },
  { key: 'urus', name: fullName('urus'), ps: 812, t100: 3.3, vmax: 312, tacho: 360, shape: 'urus', model: true, paint: 'gelb' },
  { key: 'gt63', name: fullName('gt63'), ps: 639, t100: 3.2, vmax: 315, tacho: 360, shape: 'gt63', model: true, paint: 'silber' },
  { key: 'gtr', name: fullName('gtr'), ps: 600, t100: 2.8, vmax: 315, tacho: 340, shape: 'gtr', model: true, paint: 'silber' },
  { key: 'hellcat', name: fullName('hellcat'), ps: 808, t100: 3.6, vmax: 327, tacho: 360, shape: 'hellcat', model: true, paint: 'violett' },
  { key: 'aventador', name: fullName('aventador'), ps: 780, t100: 2.8, vmax: 355, tacho: 400, shape: 'aventador', model: true, paint: 'orange' },
  // Blender-Modelle (models/cars); Fahrleistungen der stärksten Serienversion
  { key: 'rs3', name: fullName('rs3'), ps: 400, t100: 3.8, vmax: 290, tacho: 320, shape: 'rs3', model: true, paint: 'gruen' },
  { key: 'm3e46csl', name: fullName('m3e46csl'), ps: 360, t100: 4.9, vmax: 250, tacho: 300, shape: 'm3e46csl', model: true, paint: 'silber' },
  { key: 'r34', name: fullName('r34'), ps: 280, t100: 4.9, vmax: 250, tacho: 300, shape: 'r34', model: true, paint: 'blau' },
  { key: 'cls63', name: fullName('cls63'), ps: 585, t100: 3.6, vmax: 300, tacho: 330, shape: 'cls63', model: true, paint: 'weiss' },
  { key: 'm4f82', name: fullName('m4f82'), ps: 450, t100: 4.0, vmax: 280, tacho: 330, shape: 'm4f82', model: true, paint: 'gelb' },
  { key: 'm5f90', name: fullName('m5f90'), ps: 625, t100: 3.3, vmax: 305, tacho: 330, shape: 'm5f90', model: true, paint: 'petrol' },
  { key: 'r8', name: fullName('r8'), ps: 620, t100: 3.1, vmax: 331, tacho: 360, shape: 'r8', model: true, paint: 'rot' },
  { key: 'f812', name: fullName('f812'), ps: 800, t100: 2.9, vmax: 340, tacho: 360, shape: 'f812', model: true, paint: 'rot' },
  { key: 'multipla', name: fullName('multipla'), ps: 120, t100: 12.1, vmax: 178, tacho: 220, shape: 'multipla', model: true, paint: 'babyblau' },
  { key: 'm3e30', name: fullName('m3e30'), ps: 238, t100: 6.5, vmax: 248, tacho: 280, shape: 'm3e30', model: true, paint: 'weiss' },
  // Blender-Modelle, neu am 16.12.2026 (Preise und Freischaltung: career.js)
  { key: 'c63w204', name: fullName('c63w204'), ps: 507, t100: 4.2, vmax: 280, tacho: 320, shape: 'c63w204', model: true, paint: 'schwarz' },
  { key: 'supra', name: fullName('supra'), ps: 330, t100: 4.9, vmax: 250, tacho: 300, shape: 'supra', model: true, paint: 'orange' },
  { key: 'g63', name: fullName('g63'), ps: 585, t100: 4.5, vmax: 240, tacho: 280, shape: 'g63', model: true, paint: 'nardo' },
  { key: 'panamera', name: fullName('panamera'), ps: 630, t100: 3.1, vmax: 315, tacho: 340, shape: 'panamera', model: true, paint: 'silber' },
  { key: 'c8', name: fullName('c8'), ps: 502, t100: 3.5, vmax: 312, tacho: 340, shape: 'c8', model: true, paint: 'rot' },
  { key: 'chiron', name: fullName('chiron'), ps: 1500, t100: 2.4, vmax: 420, tacho: 500, shape: 'chiron', model: true, paint: 'blau' },
  { key: 'jesko_od', name: fullName('jesko_od'), ps: 1622, t100: 2.5, vmax: 480, tacho: 500, shape: 'jesko', model: true, paint: 'schwarz' },
  { key: 'jesko', name: fullName('jesko'), ps: 1622, t100: 2.5, vmax: 480, tacho: 500, shape: 'jesko', model: true, paint: 'weiss' },
  { key: 'manta', name: fullName('manta'), ps: 110, t100: 10.5, vmax: 188, tacho: 220, shape: 'manta', model: true, paint: 'gelb' },
  { key: 'evo2', name: fullName('evo2'), ps: 235, t100: 7.1, vmax: 250, tacho: 280, shape: 'evo2', model: true, paint: 'schwarz' },
  { key: 'quattro', name: fullName('quattro'), ps: 306, t100: 4.8, vmax: 250, tacho: 280, shape: 'quattro', model: true, paint: 'weiss' },
  { key: 'm3gtr', name: fullName('m3gtr'), ps: 350, t100: 4.7, vmax: 295, tacho: 320, shape: 'm3gtr', model: true, paint: 'silber' },
  { key: 'carreragt', name: fullName('carreragt'), ps: 612, t100: 3.9, vmax: 330, tacho: 360, shape: 'carreragt', model: true, paint: 'silber' },
  { key: 'gryaris', name: fullName('gryaris'), ps: 280, t100: 5.5, vmax: 230, tacho: 260, shape: 'gryaris', model: true, paint: 'weiss' },
  { key: 's15', name: fullName('s15'), ps: 250, t100: 5.5, vmax: 235, tacho: 260, shape: 's15', model: true, paint: 'silber' },
  { key: 'm1e26', name: fullName('m1e26'), ps: 277, t100: 5.6, vmax: 262, tacho: 280, shape: 'm1e26', model: true, paint: 'weiss' },
  { key: 'm2g87', name: fullName('m2g87'), ps: 530, t100: 3.8, vmax: 302, tacho: 330, shape: 'm2g87', model: true, paint: 'blau' },
  { key: 'rsq8', name: fullName('rsq8'), ps: 640, t100: 3.6, vmax: 305, tacho: 330, shape: 'rsq8', model: true, paint: 'nardo' },
  { key: 'slsblack', name: fullName('slsblack'), ps: 631, t100: 3.6, vmax: 315, tacho: 340, shape: 'slsblack', model: true, paint: 'orange' },
  { key: 'f40', name: fullName('f40'), ps: 478, t100: 4.1, vmax: 324, tacho: 360, shape: 'f40', model: true, paint: 'rot' },
  { key: 'mcl750', name: fullName('mcl750'), ps: 750, t100: 2.8, vmax: 332, tacho: 360, shape: 'mcl750', model: true, paint: 'orange' },
  { key: 'sf90', name: fullName('sf90'), ps: 1000, t100: 2.5, vmax: 340, tacho: 360, shape: 'sf90', model: true, paint: 'rot' },
  { key: 'revuelto', name: fullName('revuelto'), ps: 1015, t100: 2.5, vmax: 350, tacho: 380, shape: 'revuelto', model: true, paint: 'gelb' },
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
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 64), new THREE.MeshStandardMaterial({ map: floorTexture(), roughness: 0.62, metalness: 0.12 }));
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

    const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x0b2340, 0.55);
    s.add(hemi);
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
    this.lights = [[hemi, 0.55], [key, 2.6], [rim, 1.6]];
    this.night = false;

    // weiche Lichtleisten im Hintergrund (Punkt 40); spiegeln sich über die Studio-Umgebung im Lack
    this.strips = new THREE.Group();
    const glowTex = (() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 8;
      const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 8);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    // senkrechte Lichtsäulen links und rechts hinter der Drehscheibe (im Bild neben dem Auto)
    for (const [x, z, h, o] of [[-3.1, -7, 2.8, 0.6], [3.1, -7, 2.8, 0.6], [-4.6, -12, 2.6, 0.32], [4.6, -12, 2.6, 0.32]]) {
      const core = new THREE.Mesh(new THREE.PlaneGeometry(0.07, h), new THREE.MeshBasicMaterial({ color: 0xf2f4f8, transparent: true, opacity: o + 0.3, fog: false }));
      const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.1, h * 1.02), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xcfd8e6, transparent: true, opacity: o * 0.4, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
      core.position.set(x, h / 2 + 0.05, z); halo.position.set(x, h / 2 + 0.05, z - 0.02);
      this.strips.add(core, halo);
    }
    s.add(this.strips);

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
    this.zoom = 1;         // Optik-Vorschau: 0,45 (nah) … 1,35 (weit)
    this.elev = 17;        // Blickhöhe in Grad
    this.hold = false;     // true: kein Drehen von selbst (Optik, Sticker platzieren)
    this.ray = new THREE.Raycaster();
  }

  /** Optik-Vorschau: zoomen (Faktor relativ) und Blickhöhe ändern (Grad) */
  zoomBy(f) { this.zoom = THREE.MathUtils.clamp(this.zoom * f, 0.45, 1.35); this.frame(); }
  tilt(dDeg) { this.elev = THREE.MathUtils.clamp(this.elev + dDeg, 4, 72); this.frame(); }
  resetView() { this.zoom = 1; this.elev = 17; this.hold = false; this.frame(); }

  /** Fläche für Sticker: das Lack-Netz, mit Bodykit auch Haube und Radläufe (bodykit.js) */
  lackNetz() {
    const pm = this.car && this.car.meshes.paint;
    if (!pm || !this.car.kitFlaeche) return pm;
    const m = (this.kitNetz ||= new THREE.Mesh());
    m.geometry = this.car.kitFlaeche(); m.matrixWorld.copy(pm.matrixWorld);
    return m;
  }

  /** Punkt auf der Lackfläche um dist in Schriftrichtung versetzen (Sticker duplizieren) */
  snap(pL, nL, dist, rot) {
    const pm = this.car && this.car.meshes.paint;
    if (!pm) return null;
    const n = new THREE.Vector3().fromArray(nL).normalize();
    const x = new THREE.Vector3(1, 0, 0).applyEuler(stickerEuler(n, rot));
    const target = new THREE.Vector3().fromArray(pL).addScaledVector(x, dist);
    this.scene.updateMatrixWorld(true);
    const origin = pm.localToWorld(target.clone().addScaledVector(n, 0.4));
    const dir = n.clone().transformDirection(pm.matrixWorld).negate();
    this.ray.set(origin, dir);
    const hit = this.ray.intersectObject(this.lackNetz(), false)[0];
    if (!hit) return null;
    return { point: pm.worldToLocal(hit.point.clone()).toArray(), normal: hit.face.normal.clone().normalize().toArray() };
  }

  /** Was liegt unter dem Finger? { kind: 'paint' | 'sticker' | 'protected', point, normal (im Lack-Mesh), index } oder null */
  pick(clientX, clientY, paintOnly = false) {
    if (!this.car || !this.canvas) return null;
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    this.scene.updateMatrixWorld(true);
    this.ray.setFromCamera(ndc, this.cam);
    const pm = this.car.meshes.paint, netz = this.lackNetz();
    const objs = netz !== pm ? [netz] : [];
    this.car.body.traverseVisible((o) => { if (o.isMesh && (!paintOnly || (o === pm && netz === pm))) objs.push(o); });
    const hits = this.ray.intersectObjects(objs, false);
    let hit = hits[0];
    if (!hit) return null;
    if (netz !== pm) hit = hits.find((h) => h.object === netz && h.distance < hits[0].distance + 0.001) || hit;      // Anbauteil genau dort: zählt als Lack
    // Sticker liegen genau auf dem Lack: bei fast gleichem Abstand zählt der Sticker
    if (!paintOnly) { const st = hits.find((h) => h.object.userData.sticker !== undefined && h.distance < hits[0].distance + 0.03); if (st) hit = st; }
    if (hit.object.userData.sticker !== undefined && !paintOnly) return { kind: 'sticker', index: hit.object.userData.sticker };
    if (hit.object !== pm && hit.object !== netz) return { kind: 'protected', name: Object.entries(this.car.meshes).find(([, m]) => m === hit.object)?.[0] || '' };
    const point = pm.worldToLocal(hit.point.clone());
    const normal = hit.face.normal.clone().normalize();
    return { kind: 'paint', point: point.toArray(), normal: normal.toArray() };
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
    const el = THREE.MathUtils.degToRad(this.elev);
    const h = this.h || 800, w = this.w || 400;
    const free = this.fBot - this.fTop, hoch = Math.max(0, (this.hoehe || 0) - 1.5);      // Geländewagen und Vans: mehr Höhe einplanen, sonst rutscht das Dach unter die Kopfzeile
    const links = this.fL || 0, rechts = this.fR || w;                       // freie Breite (Querformat: Bedienfeld rechts)
    let d = Math.min(this.radius / Math.tan(hh / 2) * w / Math.max(80, rechts - links), 22);
    // Auch in der Höhe einpassen: Das Auto (mit Blickwinkel) darf nie höher sein als die freie Fläche über dem Menü,
    // sonst liegt es auf kurzen Bildschirmen oder bei hohen Menüs (Unterboden) dahinter.
    if (free > 40) d = Math.max(d, Math.min((this.radius * (0.585 + 1.17 * Math.sin(el)) + hoch * 1.2) * h / (2 * Math.tan(vh / 2) * free * 0.92), 40));
    d *= this.zoom;
    // Nebel wandert mit der Kamera, sonst verschluckt er das Auto, sobald sie weit weg steht (wenig Platz über dem Menü)
    this.scene.fog.near = Math.max(22, d + 6); this.scene.fog.far = Math.max(40, d + 24);
    const y0 = 0.7 + hoch * 0.6;
    this.cam.position.set(0, Math.sin(el) * d + y0, Math.cos(el) * d);
    this.cam.lookAt(0, y0, 0);
    // Auto in die freie Fläche zwischen Kopfzeile und Leiste unten schieben (misst die UI, sonst 40 % Bildhöhe)
    const y = free > 40 ? this.fTop + free * 0.46 : h * 0.4;
    this.cam.setViewOffset(w, h, w / 2 - (links + rechts) / 2, h / 2 - y, w, h);
  }

  /** freie Fläche für das Auto (Bildschirm-Pixel von oben) */
  focus(top, bottom, left = 0, right = 0) {
    if (Math.abs((this.fTop || 0) - top) < 1 && Math.abs((this.fBot || 0) - bottom) < 1 && (this.fL || 0) === left && (this.fR || 0) === right) return;
    this.fTop = top; this.fBot = bottom; this.fL = left; this.fR = right;
    this.frame();
  }

  /** Auto i auf die Scheibe stellen; sel = Optik, plate = Kennzeichen */
  show(i, dir = 1, sel = null, plate = null, force = false) {
    if (i === this.index && !force) { if (sel) this.preview(sel); if (plate) this.setPlate(plate); return; }
    this.index = i;
    const c = CARS[i];
    this.last = { sel, plate };
    if (this.hl) this.headlights(false);
    if (this.car) { this.table.remove(this.car.group); disposeCar(this.car); }     // Kennzeichen, Sticker und eigenen Lack freigeben, sonst wächst der Speicher beim Durchblättern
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
    this.hoehe = new THREE.Box3().setFromObject(car.body).max.y;
    this.frame();
    this.slide = 1;
    this.slideDir = dir;
  }

  /** kein Auto auf der Drehscheibe (Platzhalter ohne Modell) */
  empty() {
    if (this.hl) this.headlights(false);
    if (this.car) { this.table.remove(this.car.group); disposeCar(this.car); }
    this.car = null;
    this.index = -1;
  }

  /** Optik live ändern (Tuning: Optik) */
  preview(sel) {
    if (this.car && CARS[this.index].model) applyCustom(this.car, sel);
  }

  setPlate(p) { if (this.car) setPlate(this.car, p); }
  /** Unterboden live ändern (Schieberegler, Farbkreis), ohne die übrige Optik neu aufzubauen */
  previewGlow(u) { if (this.car && this.car.ug) setUnderglow(this.car, u); }
  /** Studio-Umgebung: dunkler Raum mit drei Lichtleisten oben und weichen Seitenflächen (Spiegelungen im Lack) */
  studioEnv(renderer) {
    const env = new THREE.Scene();
    env.background = new THREE.Color(0x050608);
    const panel = (w, h, x, y, z, rx, ry, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.rotation.set(rx, ry, 0); env.add(m);
    };
    for (const x of [-2.2, 0, 2.2]) panel(0.45, 9, x, 6, 0, -Math.PI / 2, 0, 3.2);   // Lichtleisten über dem Auto
    panel(7, 2.2, -8, 2.2, 0, 0, Math.PI / 2, 0.9);                                  // weiche Seitenflächen
    panel(7, 2.2, 8, 2.2, 0, 0, -Math.PI / 2, 0.6);
    panel(12, 0.25, 0, 3.4, -9, 0, 0, 1.6);                                          // Leiste hinten
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(env, 0.035).texture;
    pm.dispose();
    this.scene.environment = tex;
    this.baseEnvI = 0.85;
    this.scene.environmentIntensity = this.night ? 0.1 : this.baseEnvI;
  }
  /** Tag/Nacht nur für die Vorschau der Unterbodenbeleuchtung; die übrige Garage bleibt unverändert */
  setNight(on) {
    this.night = !!on;
    for (const [l, i] of this.lights) l.intensity = i * (on ? 0.14 : 1);
    this.scene.environmentIntensity = on ? 0.1 : (this.baseEnvI || 0.7);
    if (this.strips) this.strips.visible = !on;
  }

  // ---------------------------------------------------------------- Showroom (öffentliches Profil)
  /** Showroom-Ausstattung ein/aus: Rückwand mit Logo, rote LED-Leisten, glänzenderer Boden. Normale Garage bleibt unverändert. */
  setShowroom(on) {
    this.showroom = !!on;
    if (on && !this.deco) {
      const g = (this.deco = new THREE.Group());
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384;
      const cx = cv.getContext('2d');
      const grd = cx.createLinearGradient(0, 0, 0, 384); grd.addColorStop(0, '#0c0d10'); grd.addColorStop(1, '#16181d');
      cx.fillStyle = grd; cx.fillRect(0, 0, 1024, 384);
      const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      const img = new Image();
      img.onload = () => { cx.globalAlpha = 0.16; const w = 560, h = w * img.height / img.width; cx.drawImage(img, (1024 - w) / 2, 300 - h / 2, w, h); tex.needsUpdate = true; };
      img.src = 'brand/logo.svg';
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 9.75), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
      wall.position.set(0, 3.2, -14);
      const led = new THREE.MeshBasicMaterial({ color: 0xff2438, fog: false });
      const strip1 = new THREE.Mesh(new THREE.BoxGeometry(26, 0.05, 0.05), led); strip1.position.set(0, 0.03, -13.9);
      const strip2 = new THREE.Mesh(new THREE.BoxGeometry(26, 0.05, 0.05), led); strip2.position.set(0, 1.6, -13.9);
      g.add(wall, strip1, strip2);
      this.scene.add(g);
      this.floorMat = this.scene.children.find((o) => o.isMesh && o.geometry.type === 'CircleGeometry')?.material;
    }
    if (this.deco) this.deco.visible = this.showroom;
    if (this.floorMat) { this.floorMat.roughness = on ? 0.55 : 0.62; this.floorMat.metalness = on ? 0.25 : 0.12; }
    this.scene.fog.far = on ? 60 : 40;
    if (!on) { this.headlights(false); this.setNight(false); this.boostPreview(false); this.hold = false; this.zoom = 1; this.elev = 17; this.frame(); }
  }

  /** Scheinwerfer der Vorschau ein/aus (eigenes Material nur für dieses Auto, zwei Spotlights) */
  headlights(on) {
    const car = this.car;
    if (this.hl) { this.hl.forEach((l) => { l.parent && l.parent.remove(l); l.dispose && l.dispose(); }); this.hl = null; }
    if (!car || !car.meshes.head) return false;
    const m = car.meshes.head;
    if (!m.userData.ownMat) { m.material = m.material.clone(); m.userData.ownMat = true; m.userData.baseInt = m.material.emissiveIntensity; }
    m.material.emissiveIntensity = on ? 4 : m.userData.baseInt;
    if (!on) return false;
    const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3());
    car.group.worldToLocal(c);
    const dir = Math.sign(c.z) || -1;
    this.hl = [];
    for (const sx of [-1, 1]) {
      const l = new THREE.SpotLight(0xfff3e0, 40, 14, 0.5, 0.6, 1.5);
      l.position.set(sx * 0.55, c.y, c.z);
      l.target.position.set(sx * 0.8, 0, c.z + dir * 6);
      car.group.add(l, l.target);
      this.hl.push(l, l.target);
    }
    return true;
  }

  /** Tieferlegung (Tuning: Federung) auf der Drehscheibe zeigen */
  lower(m) { this.lowerM = m; if (this.car && this.index >= 0 && CARS[this.index].model) lowerCar(this.car, m); }

  /** Tuning: Nitro-Flammen an den Endrohren zeigen */
  /** Optik → Boost: kurze Boost-Stöße in der gewählten Farbe, Blick schräg von hinten (kein echter Boost) */
  boostPreview(on) {
    this.boostOn = on; this.boostT = 0;
    if (on) { this.hold = true; this.spin = 0; }
    else if (this.car && this.car.nitro && !this.nitroOn) setNitro(this.car, 0, 0);
  }
  nitroPreview(on) {
    this.nitroOn = on;
    if (!on && this.car && this.car.nitro) setNitro(this.car, 0, 0);
  }

  drag(dxPx) {
    const d = (dxPx / Math.max(1, this.w)) * Math.PI * 1.6;
    this.angle += d;
    this.spin = d * 60;
    this.ziel = null;
  }

  /** Bodykit: Auto zum gewählten Teil drehen (Winkel ab Heckansicht, auf der näheren Seite). Ziehen beendet die Drehung sofort */
  blick(w) { this.ziel = Math.sin(this.angle) < 0 ? -w : w; this.hold = true; this.spin = 0; }

  update(dt) {
    // Klappscheinwerfer im Wechsel auf und zu
    this.popT = (this.popT || 0) + dt;
    // Unterboden: Garage gilt als Halbdunkel; „Speed“ zeigt in der Vorschau einen Tempoverlauf
    if (this.car && this.car.ug) tickUnderglow(this.car, dt, { night: this.night ? 1 : 0.8, wet: 0, speed: (0.5 - 0.5 * Math.cos(this.popT * 0.9)) * 75 });
    if (this.car) updatePopups(this.car, dt, (this.popT % 5.6) > 1.2 && (this.popT % 5.6) < 4.2 ? 1 : 0);
    if (this.car && this.nitroOn) setNitro(this.car, 0.85 + 0.15 * Math.sin(this.popT * 3), this.popT);
    else if (this.car && this.boostOn) {
      this.boostT += dt;
      const c = this.boostT % 2.4, k = c < 0.15 ? c / 0.15 : c < 1.1 ? 1 : c < 1.45 ? 1 - (c - 1.1) / 0.35 : 0;   // ein-/ausblenden
      setNitro(this.car, k * (0.9 + 0.1 * Math.sin(this.boostT * 9)), this.popT);
      if (!this.dragging && Math.abs(this.spin) < 0.05) this.angle += (Math.atan2(Math.sin(0.55 - this.angle), Math.cos(0.55 - this.angle))) * (1 - Math.exp(-3 * dt));
    }
    if (this.ziel != null && !this.dragging) {
      const d = Math.atan2(Math.sin(this.ziel - this.angle), Math.cos(this.ziel - this.angle));
      this.angle += this.calm ? d : d * (1 - Math.exp(-5 * dt));
      if (this.calm || Math.abs(d) < 0.004) this.ziel = null;
    }
    if (!this.dragging) {
      this.spin *= Math.exp(-2.5 * dt);
      const auto = this.hold || this.calm ? 0 : 0.25;                     // langsames Drehen von selbst (nicht in der Optik)
      this.angle += (Math.abs(this.spin) > auto ? this.spin : auto) * dt;
    }
    this.table.rotation.y = this.angle;
    if (this.slide > 0) {
      this.slide = this.calm ? 0 : Math.max(0, this.slide - dt * 3.2);
      const k = this.slide * this.slide;
      if (this.car) {
        // fährt seitlich auf die Scheibe
        this.car.group.position.set(0, 0.08, 0);
        this.table.position.x = this.slideDir * k * 7;
      }
    } else this.table.position.x = 0;
  }
}
