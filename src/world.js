// Die Autobahn: Fahrbahn, Markierungen, Leitplanken, Gegenfahrbahn, Wiese und Bäume.
// Alles Wiederholte steckt in Gruppen, die beim Fahren um ihre Periode verschoben werden.
import * as THREE from 'three';
import { ROAD } from './config.js';

const LW = ROAD.laneWidth;
const HALF = (ROAD.lanes * LW) / 2;            // 5,625 m: Fahrbahnrand links/rechts der Spuren
const EDGE_R = HALF + ROAD.shoulderRight;      // Ende Standstreifen
const EDGE_L = -HALF - ROAD.shoulderLeft;      // Ende Randstreifen links
const RAIL_R = EDGE_R + 0.45;
const RAIL_L = EDGE_L - 0.3;
const MEDIAN_W = 2.4;                          // Mittelstreifen (Gras)
const OPP_R = RAIL_L - 0.3 - MEDIAN_W;         // rechter Rand der Gegenfahrbahn (von uns aus)

export const laneX = (lane) => (lane - (ROAD.lanes - 1) / 2) * LW;

function noiseTexture(w, h, base, spread, streaks = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  const img = g.getImageData(0, 0, w, h);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * spread;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  if (streaks) {
    // leichte Fahrspuren (dunkler) im Asphalt
    g.globalAlpha = 0.06;
    g.fillStyle = '#000';
    for (const fx of [0.13, 0.24, 0.46, 0.57, 0.79, 0.9]) g.fillRect(fx * w - 3, 0, 6, h);
    g.globalAlpha = 1;
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

class Scroller {
  constructor(scene, period) {
    this.period = period;
    this.group = new THREE.Group();
    scene.add(this.group);
  }
  update(distance) {
    this.group.position.z = distance % this.period;
  }
}

export function createWorld(scene) {
  const far = ROAD.viewDistance;
  const near = 40;

  // Himmel als Verlauf + passender Nebel am Horizont
  const sky = document.createElement('canvas');
  sky.width = 2; sky.height = 256;
  const sg = sky.getContext('2d');
  const grd = sg.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#5f97cf');
  grd.addColorStop(0.55, '#a9cbe6');
  grd.addColorStop(1, '#d9e6ee');
  sg.fillStyle = grd;
  sg.fillRect(0, 0, 2, 256);
  const skyTex = new THREE.CanvasTexture(sky);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;
  scene.fog = new THREE.Fog(0xd3e2ec, 140, far - 30);

  // Licht
  scene.add(new THREE.HemisphereLight(0xdfeeff, 0x5a6a3a, 1.9));
  const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
  sun.position.set(30, 60, -20);
  scene.add(sun);

  const scrollers = [];

  // --- Fahrbahn + Markierungen (Periode 18 m = Strich + Lücke) ---
  const period = ROAD.dashLength + ROAD.dashGap;
  const sMark = new Scroller(scene, period);
  scrollers.push(sMark);
  const len = Math.ceil((far + near + period) / period) * period;
  const zMid = near - len / 2;

  const asphaltTex = noiseTexture(128, 128, '#55585c', 22, true);
  const roadW = EDGE_R - EDGE_L + 0.6;
  asphaltTex.repeat.set(1, len / period);
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(roadW, len).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: asphaltTex })
  );
  road.position.set((EDGE_R + EDGE_L) / 2, 0, zMid);
  sMark.group.add(road);

  const oppTex = asphaltTex.clone();
  oppTex.needsUpdate = true;
  const oppW = ROAD.lanes * LW + ROAD.shoulderRight + ROAD.shoulderLeft;
  const opp = new THREE.Mesh(
    new THREE.PlaneGeometry(oppW, len).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: oppTex })
  );
  opp.position.set(OPP_R - oppW / 2, 0, zMid);
  sMark.group.add(opp);

  const white = new THREE.MeshBasicMaterial({ color: 0xe9e9e4 });
  const solid = (x, w, parent) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2), white);
    m.position.set(x, 0.012, zMid);
    parent.add(m);
  };
  solid(HALF + 0.15, 0.3, sMark.group);   // Randlinie rechts (Standstreifen)
  solid(-HALF - 0.15, 0.3, sMark.group);  // Randlinie links
  // Gegenfahrbahn
  solid(OPP_R - ROAD.shoulderLeft - 0.15, 0.3, sMark.group);
  solid(OPP_R - ROAD.shoulderLeft - ROAD.lanes * LW + 0.15, 0.3, sMark.group);

  const dashGeo = new THREE.PlaneGeometry(0.15, ROAD.dashLength).rotateX(-Math.PI / 2);
  const nDash = Math.ceil(len / period);
  const dashXs = [];
  for (let i = 1; i < ROAD.lanes; i++) dashXs.push(-HALF + i * LW);
  const oppStart = OPP_R - ROAD.shoulderLeft - ROAD.lanes * LW;
  for (let i = 1; i < ROAD.lanes; i++) dashXs.push(oppStart + i * LW);
  const dashes = new THREE.InstancedMesh(dashGeo, white, nDash * dashXs.length);
  const tmp = new THREE.Object3D();
  let k = 0;
  for (let i = 0; i < nDash; i++) {
    for (const x of dashXs) {
      tmp.position.set(x, 0.012, near - i * period - ROAD.dashLength / 2);
      tmp.updateMatrix();
      dashes.setMatrixAt(k++, tmp.matrix);
    }
  }
  sMark.group.add(dashes);

  // Wiese (gleiche Periode, damit sie mitläuft)
  const grassTex = noiseTexture(128, 128, '#5f7d3c', 34);
  grassTex.repeat.set(6, len / period);
  const grassMat = new THREE.MeshLambertMaterial({ map: grassTex });
  const grassR = new THREE.Mesh(new THREE.PlaneGeometry(160, len).rotateX(-Math.PI / 2), grassMat);
  grassR.position.set(EDGE_R + 0.3 + 80, -0.02, zMid);
  const grassL = new THREE.Mesh(new THREE.PlaneGeometry(160, len).rotateX(-Math.PI / 2), grassMat);
  grassL.position.set(OPP_R - oppW - 80, -0.02, zMid);
  const median = new THREE.Mesh(new THREE.PlaneGeometry(MEDIAN_W + 0.6, len).rotateX(-Math.PI / 2), grassMat);
  median.position.set(OPP_R + MEDIAN_W / 2 + 0.3, -0.015, zMid);
  sMark.group.add(grassR, grassL, median);

  // --- Leitplanken: Band durchgehend, Pfosten alle 2 m (Periode 18 m passt) ---
  const railMat = new THREE.MeshPhongMaterial({ color: 0xb7bcc0, shininess: 70, specular: 0x888888 });
  const postMat = new THREE.MeshLambertMaterial({ color: 0x8a8f94 });
  const railGeo = new THREE.BoxGeometry(0.08, 0.32, len);
  const railXs = [RAIL_R, RAIL_L, OPP_R + 0.3];
  for (const x of railXs) {
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.set(x, 0.62, zMid);
    sMark.group.add(r);
  }
  const postGeo = new THREE.BoxGeometry(0.1, 0.62, 0.1);
  const nPost = Math.ceil(len / 2);
  const posts = new THREE.InstancedMesh(postGeo, postMat, nPost * railXs.length);
  k = 0;
  for (let i = 0; i < nPost; i++) {
    for (const x of railXs) {
      tmp.position.set(x + (x > 0 ? 0.09 : -0.09), 0.31, near - i * 2);
      tmp.updateMatrix();
      posts.setMatrixAt(k++, tmp.matrix);
    }
  }
  sMark.group.add(posts);

  // Leitpfosten mit Reflektor alle 50 m am rechten Rand
  const sPfosten = new Scroller(scene, 50);
  scrollers.push(sPfosten);
  const pfGeo = new THREE.BoxGeometry(0.12, 1.0, 0.12);
  const pfMat = new THREE.MeshLambertMaterial({ color: 0xf0f0ee });
  const bandGeo = new THREE.BoxGeometry(0.125, 0.2, 0.125);
  const bandMat = new THREE.MeshLambertMaterial({ color: 0x151515 });
  const reflGeo = new THREE.BoxGeometry(0.13, 0.08, 0.06);
  const reflMat = new THREE.MeshBasicMaterial({ color: 0xff8a1e });
  const nPf = Math.ceil((len + 50) / 50);
  for (let i = 0; i < nPf; i++) {
    const z = near - i * 50;
    const p = new THREE.Mesh(pfGeo, pfMat);
    p.position.set(RAIL_R + 0.55, 0.5, z);
    const b = new THREE.Mesh(bandGeo, bandMat);
    b.position.set(RAIL_R + 0.55, 0.82, z);
    const r = new THREE.Mesh(reflGeo, reflMat);
    r.position.set(RAIL_R + 0.55, 0.82, z + 0.04);
    sPfosten.group.add(p, b, r);
  }

  // --- Bäume und Büsche (Periode 300 m) ---
  const treePeriod = 300;
  const sTrees = new Scroller(scene, treePeriod);
  scrollers.push(sTrees);
  const treeSpan = Math.ceil((far + near + treePeriod) / treePeriod) * treePeriod;
  const crownGeo = new THREE.ConeGeometry(1, 2.6, 7);
  const roundGeo = new THREE.IcosahedronGeometry(1, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.16, 1, 5);
  const crownMats = [0x355a2a, 0x2f4f25, 0x45692f].map((c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3a2a });

  let s = 12345;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const treesPerSide = 70;
  const sides = [
    { minX: RAIL_R + 4, maxX: RAIL_R + 60 },
    { minX: OPP_R - oppW - 60, maxX: OPP_R - oppW - 4 },
  ];
  const nTreesPerPeriod = treesPerSide * sides.length;
  const reps = treeSpan / treePeriod;
  const total = nTreesPerPeriod * reps;
  const cones = crownMats.map((m) => new THREE.InstancedMesh(crownGeo, m, total));
  const rounds = crownMats.map((m) => new THREE.InstancedMesh(roundGeo, m, total));
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, total * 2);
  const counts = { cone: [0, 0, 0], round: [0, 0, 0], trunk: 0 };
  const layout = [];
  for (const side of sides) {
    for (let i = 0; i < treesPerSide; i++) {
      // mehr Bäume nah am Rand, in Gruppen
      const t = Math.pow(rnd(), 1.6);
      const x = side.minX < 0 ? side.maxX - t * (side.maxX - side.minX) : side.minX + t * (side.maxX - side.minX);
      layout.push({ x, z: -rnd() * treePeriod, sc: 0.8 + rnd() * 0.9, kind: rnd() < 0.55 ? 'cone' : 'round', c: Math.floor(rnd() * 3) });
    }
  }
  for (let r = 0; r < reps; r++) {
    for (const tr of layout) {
      const z = near + tr.z - r * treePeriod;
      const h = tr.sc;
      if (tr.kind === 'cone') {
        tmp.position.set(tr.x, 0.9 * h + 1.3 * h, z);
        tmp.scale.set(1.3 * h, h * 1.2, 1.3 * h);
        tmp.rotation.set(0, 0, 0);
        tmp.updateMatrix();
        cones[tr.c].setMatrixAt(counts.cone[tr.c]++, tmp.matrix);
      } else {
        tmp.position.set(tr.x, 1.0 * h + 1.5 * h, z);
        tmp.scale.set(1.9 * h, 1.7 * h, 1.9 * h);
        tmp.rotation.set(0, tr.x, 0);
        tmp.updateMatrix();
        rounds[tr.c].setMatrixAt(counts.round[tr.c]++, tmp.matrix);
      }
      tmp.position.set(tr.x, 0.5 * h * 1.8, z);
      tmp.scale.set(h, h * 1.8, h);
      tmp.rotation.set(0, 0, 0);
      tmp.updateMatrix();
      trunks.setMatrixAt(counts.trunk++, tmp.matrix);
    }
  }
  cones.forEach((m, i) => { m.count = counts.cone[i]; sTrees.group.add(m); });
  rounds.forEach((m, i) => { m.count = counts.round[i]; sTrees.group.add(m); });
  trunks.count = counts.trunk;
  sTrees.group.add(trunks);

  return {
    update(distance) {
      for (const sc of scrollers) sc.update(distance);
    },
  };
}
