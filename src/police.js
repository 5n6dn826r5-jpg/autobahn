// Polizei-Verfolgung: Streifenwagen mit Blaulicht kommt von hinten, fährt deine Linie mit kurzer
// Verzögerung nach, muss Verkehr ausweichen oder bremsen – und kann dabei selbst crashen.
import * as THREE from 'three';
import { buildCar } from './cars.js?v=20261223011427';
import { damageCar, repairCar } from './damage.js?v=20261223011427';
import { RAIL_INNER, laneX } from './world.js?v=20261223011427';
import { vfOf } from './ghost.js?v=20261223011427';
import { KONTROLLVERLUST } from './config.js?v=20261223011427';

const KV_GAP = KONTROLLVERLUST.policeGap;

const BLUE_ON = new THREE.MeshStandardMaterial({ color: 0x2a6bff, emissive: 0x1a5bff, emissiveIntensity: 4 });
const BLUE_OFF = new THREE.MeshStandardMaterial({ color: 0x0d2a66, roughness: 0.3 });
const STRIPE = new THREE.MeshStandardMaterial({ color: 0x1546a8, roughness: 0.35, metalness: 0.3 });
const BAR = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.4 });

export function buildPoliceCar() {
  const car = buildCar('kombi', 0xe9ebee);
  const W = car.wid, L = car.len;
  // blaue Streifen an den Seiten
  for (const s of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, L * 0.82), STRIPE);
    st.position.set(s * (W / 2 + 0.005), 0.62, 0.1);
    car.body.add(st);
  }
  // Motorhaube blau
  const hood = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.02, 0.9), STRIPE);
  hood.position.set(0, 0.86, -L / 2 + 0.55);
  hood.rotation.x = 0.12;
  car.body.add(hood);
  // Lichtleiste auf dem Dach
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.3), BAR);
  bar.position.set(0, 1.56, -0.1);
  car.body.add(bar);
  const lights = [];
  for (const s of [-1, 1]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.26), BLUE_OFF);
    l.position.set(s * 0.32, 1.62, -0.1);
    car.body.add(l);
    lights.push(l);
  }
  // Blaulicht-Schein: aufgemalt statt echter Lampe. Ein echtes Licht ändert die Lichterzahl der Szene,
  // dann übersetzt three.js alle Shader neu (auf dem Handy 1–2 s Standbild).
  const light = new THREE.Mesh(GLOW_GEO, new THREE.MeshBasicMaterial({
    map: glowTex(), color: 0x2a6bff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, fog: false,
  }));
  light.rotation.x = -Math.PI / 2;
  light.position.set(0, 0.05, -0.2);
  light.renderOrder = 2;
  car.body.add(light);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(), color: 0x5a8cff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false, fog: false,
  }));
  halo.scale.set(2.2, 1.2, 1);
  halo.position.set(0, 1.66, -0.1);
  car.body.add(halo);
  return { car, lights, light, halo };
}

/** Blaulicht eines Streifenwagens setzen (flash 0/1: welche Seite leuchtet; on = false: aus) */
export function policeLights(p, flash, on = true) {
  p.lights[0].material = on && flash ? BLUE_ON : BLUE_OFF;
  p.lights[1].material = on && !flash ? BLUE_ON : BLUE_OFF;
  p.light.material.opacity = on ? (flash ? 0.34 : 0.16) : 0;
  p.light.position.x = flash ? -0.6 : 0.6;
  p.halo.material.opacity = on ? (flash ? 0.9 : 0.35) : 0;
  p.halo.position.x = flash ? -0.32 : 0.32;
}

const GLOW_GEO = new THREE.PlaneGeometry(9, 12);
let glowTexture = null;
function glowTex() {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(c);
  glowTexture.colorSpace = THREE.SRGBColorSpace;
  return glowTexture;
}

export class Police {
  constructor(scene) {
    this.scene = scene;
    this.units = [];
    this.pool = [buildPoliceCar(), buildPoliceCar()];
    for (const p of this.pool) { p.car.group.visible = false; scene.add(p.car.group); }
    this.active = false;
    this.t = 0;
    this.listeners = {};
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); }
  emit(ev, ...a) { for (const f of this.listeners[ev] || []) f(...a); }

  reset() {
    for (const u of this.units) { u.p.car.group.visible = false; u.p.light.material.opacity = 0; u.p.halo.material.opacity = 0; repairCar(u.p.car); }
    this.units = [];
    this.active = false;
    this.history = [];
  }

  start(n, player, playerSpeed, traffic) {
    this.reset();
    this.active = true;
    this.t = 0;
    this.farT = 0;
    this.trickCool = 0;
    this.reserve = n;            // Verstärkung: so oft kommt ein gecrashter Wagen von hinten wieder
    for (let i = 0; i < n; i++) {
      const p = this.pool[i];
      p.car.group.visible = true;
      p.car.group.rotation.set(0, 0, 0);
      const x = n === 1 ? player.x : Math.max(-3.75, Math.min(3.75, player.x + (i ? 3.75 : -3.75)));
      let z = 34 + i * 8;
      if (traffic) {
        for (let k = 0; k < 10; k++) {
          const blocked = traffic.cars.some((e) => Math.abs(e.x - x) < 2.6 && Math.abs(e.z - z) < (e.len + 4.9) / 2 + 3);
          if (!blocked) break;
          z += 9;
        }
      }
      this.units.push({
        p, x, z, vx: 0, yaw: 0, speed: playerSpeed + 4,
        len: p.car.len, wid: p.car.wid, crashed: false, crashedT: 0, spin: 0, braking: 0, wasClose: 0, lag: 0.12 + i * 0.12, seen: null, reactT: 0, dodgeT: 0, dodgeX: 0,
        offset: n === 1 ? 0 : (i ? 0.5 : -0.5),
      });
    }
  }

  /** nächstes Fahrzeug im Weg (vor dem Streifenwagen, in seiner Spur) */
  obstacle(u, traffic, x, look) {
    let best = null, bestGap = look;
    // auch Rivalen und Stehendes auf dem Standstreifen: die Polizei fährt herum statt hindurch
    for (const e of this.obs || traffic.cars) {
      if (e.z > u.z) continue;
      const gap = (u.z - u.len / 2) - (e.z + e.len / 2);
      if (gap < -0.5 || gap > bestGap) continue;
      if (Math.abs(e.x - x) < (e.wid + u.wid) / 2 + 0.25) { best = e; bestGap = gap; }
    }
    return best ? { e: best, gap: bestGap } : null;
  }

  laneClear(u, traffic, x, look) {
    for (const e of this.obs || traffic.cars) {
      if (e.z > u.z + u.len) continue;
      const gap = (u.z - u.len / 2) - (e.z + e.len / 2);
      if (gap > look) continue;
      if (Math.abs(e.x - x) < (e.wid + u.wid) / 2 + 0.3) return false;
    }
    return true;
  }

  /**
   * Gibt Ereignisse zurück: 'caught', 'crashed' (eine Einheit), 'escaped', 'gaveup', 'tricked'
   */
  update(dt, ctx) {
    if (!this.active) return [];
    const ev = [];
    const { player, traffic, playerSpeed, time, hold, statics } = ctx;
    // Hindernisse: Verkehr, Rivalen (Rennen, Begegnung) und Stehendes auf dem Standstreifen (Pannenautos,
    // Blitzer, Kontrollen). Rivalen weicht die Polizei nur aus, in Stehendes und Verkehr kann sie krachen.
    const still = statics && statics.length ? statics : null;
    this.hitList = still ? traffic.cars.concat(still) : traffic.cars;
    this.obs = traffic.blk && traffic.blk.length ? this.hitList.concat(traffic.blk) : this.hitList;
    // Kontrollverlust: Verfolgung läuft weiter (Blaulicht, Sirene, folgt dir), aber mit Abstand und ohne Zugriff;
    // die 30 s laufen so lange nicht weiter
    if (!hold) this.t += dt;
    this.trickCool -= dt;
    // Linie des Spielers mit Verzögerung
    this.history.push({ t: time, x: player.x });
    while (this.history.length > 2 && time - this.history[0].t > 4) this.history.shift();
    const lagged = (lag) => {
      for (let i = this.history.length - 1; i >= 0; i--) if (time - this.history[i].t >= lag) return this.history[i].x;
      return this.history[0].x;
    };

    const flash = Math.floor(this.t * 7) % 2;
    let allFar = true, anyActive = false;
    for (const u of this.units) {
      // Blaulicht
      u.p.lights[0].material = flash ? BLUE_ON : BLUE_OFF;
      u.p.lights[1].material = flash ? BLUE_OFF : BLUE_ON;
      u.p.light.material.opacity = u.crashed ? 0 : (flash ? 0.34 : 0.16);
      u.p.light.position.x = flash ? -0.6 : 0.6;
      u.p.halo.material.opacity = u.crashed ? 0 : (flash ? 0.9 : 0.35);
      u.p.halo.position.x = flash ? -0.32 : 0.32;

      if (u.crashed) {
        u.speed = Math.max(0, u.speed - 10 * dt);
        u.yaw += u.spin * dt; u.spin *= Math.exp(-1.4 * dt);
        u.x += u.vx * dt; u.vx *= Math.exp(-1.6 * dt);
        u.crashedT += dt;
        // Verstärkung: nach kurzer Zeit kommt der Wagen repariert von hinten wieder
        if (u.crashedT > 2.4 && this.reserve > 0) {
          this.reserve--;
          repairCar(u.p.car);
          u.crashed = false; u.crashedT = 0; u.spin = 0; u.vx = 0; u.yaw = 0; u.braking = 0; u.seen = null;
          u.z = 125; u.speed = playerSpeed + 12;
          u.x = Math.max(RAIL_INNER.left + 1, Math.min(RAIL_INNER.right - 1, laneX(Math.floor(Math.random() * 3))));
          u.p.car.group.rotation.set(0, 0, 0);
          anyActive = true;
          ev.push({ type: 'backup' });
        }
      } else {
        anyActive = true;
        // Zielspur: genau da, wo du an dieser Stelle des Verkehrs warst (dein Weg durch die Lücken),
        // plus eine kleine Reaktionszeit
        const closing = Math.max(4, playerSpeed - 23.6);
        let tx = lagged(Math.min(3.8, u.z / closing + u.lag)) + u.offset;
        // vorausschauen: je schneller er auf den Verkehr zufährt, desto weiter
        const look = 20 + Math.max(0, u.speed - 23) * 1.5;
        const ob = this.obstacle(u, traffic, u.x, look);
        if (ob) {
          // Reaktionszeit: erst nach 0,3 s wird ausgewichen oder gebremst
          if (u.seen !== ob.e) { u.seen = ob.e; u.reactT = 0.2; }
          u.reactT -= dt;
          if (u.reactT <= 0) {
            const cands = [laneX(0), laneX(1), laneX(2)].filter((x) => Math.abs(x - u.x) < 4.2 && Math.abs(x - u.x) > 0.5 && this.laneClear(u, traffic, x, look));
            if (cands.length) {
              u.dodgeX = cands.reduce((b, x) => (Math.abs(x - tx) < Math.abs(b - tx) ? x : b));
              u.dodgeT = 1.0;
            } else if (ob.gap < 22 + Math.max(0, u.speed - vfOf(ob.e)) * 0.35) u.braking = 0.6;
            if (u.wasClose > 0 && this.trickCool <= 0) { ev.push({ type: 'tricked' }); this.trickCool = 5; }
          }
        } else u.seen = null;
        if (u.dodgeT > 0) { u.dodgeT -= dt; tx = u.dodgeX; }
        // seitlich fahren (gedämpft, begrenzt)
        const ax = 24 * (tx - u.x) - 2 * Math.sqrt(24) * u.vx;
        u.vx = Math.max(-8.5, Math.min(8.5, u.vx + ax * dt));
        u.x = Math.max(RAIL_INNER.left + 1, Math.min(RAIL_INNER.right - 1, u.x + u.vx * dt));
        u.yaw += (-Math.atan2(u.vx, Math.max(u.speed, 5)) * 0.85 - u.yaw) * (1 - Math.exp(-12 * dt));
        // Tempo: holt auf, bremst bei Hindernis
        if (u.braking > 0) {
          u.braking -= dt;
          u.speed = Math.max((ob ? vfOf(ob.e) : playerSpeed) - 2, u.speed - 13 * dt);
        } else {
          // weit hinten kräftig aufholen, nah dran langsam heranschieben
          let want = playerSpeed + (u.z > 45 ? 16 : u.z > 15 ? 5 : 0.85);
          if (hold) want = playerSpeed + Math.max(-6, Math.min(16, (u.z - u.len / 2 - KV_GAP) * 0.35));
          u.speed += Math.max(-8 * dt, Math.min((u.z > 45 ? 10 : 6) * dt, want - u.speed));
        }
        // nah dran?
        const gapToPlayer = u.z - u.len / 2 - player.len / 2;
        u.wasClose = gapToPlayer < 8 && Math.abs(u.x - player.x) < 1.6 ? 1.2 : Math.max(0, u.wasClose - dt);
        // erwischt
        if (hold && gapToPlayer < 10) u.speed = Math.min(u.speed, playerSpeed - 3);
        else if (!hold && gapToPlayer < 0.2 && Math.abs(u.x - player.x) < (u.wid + player.wid) / 2 * 0.9) ev.push({ type: 'caught' });
        // in ein anderes Auto (oder etwas Stehendes auf dem Standstreifen) gekracht
        for (const e of this.hitList || traffic.cars) {
          if (Math.abs(e.z - u.z) < (e.len + u.len) / 2 * 0.92 && Math.abs(e.x - u.x) < (e.wid + u.wid) / 2 * 0.86) {
            u.crashed = true;
            const vr = u.speed - vfOf(e);
            u.speed = vfOf(e) + vr * 0.3;
            u.spin = (u.x < e.x ? 1 : -1) * 2.5;
            u.vx = (u.x < e.x ? -1 : 1) * 2;
            damageCar(u.p.car, new THREE.Vector3(0, 0.6, -u.len / 2), new THREE.Vector3(0, 0, 1), 0.5, false);
            ev.push({ type: 'crashed', unit: u, other: e });
            break;
          }
        }
      }
      u.z += (playerSpeed - u.speed) * dt;
      if (u.z < 140 && !u.crashed) allFar = false;
      u.p.car.group.position.set(u.x, 0, u.z);
      u.p.car.group.rotation.y = u.yaw;
    }
    // abgehängt: alle Streifenwagen weit hinten oder gecrasht
    // abgehängt: alle 2,5 s lang weiter als 140 m weg, oder alle gecrasht und keine Verstärkung mehr
    const waiting = !anyActive && this.reserve > 0;
    if (allFar && !waiting && !hold) this.farT += dt; else this.farT = 0;
    if (this.farT > 2.5 || (!anyActive && !waiting)) ev.push({ type: 'escaped', crashedAll: !anyActive });
    else if (this.t > 30) ev.push({ type: 'gaveup' });
    return ev;
  }

  /** Abstand des nächsten aktiven Streifenwagens (m), für die Anzeige */
  nearest(player) {
    let d = Infinity;
    for (const u of this.units) if (!u.crashed) d = Math.min(d, u.z - u.len / 2 - player.len / 2);
    return d;
  }

  /** nach Ende der Verfolgung: Wagen fallen zurück und verschwinden */
  stop() {
    this.active = false;
    for (const u of this.units) { u.p.car.group.visible = false; u.p.light.material.opacity = 0; u.p.halo.material.opacity = 0; repairCar(u.p.car); }
    this.units = [];
  }

  /** beim Erwischen: alle bremsen mit dir */
  freeze(playerSpeed) {
    for (const u of this.units) u.speed = playerSpeed;
  }

  get visibleUnits() { return this.units; }
}
