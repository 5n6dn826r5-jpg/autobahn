// Bild des eigenen, umgebauten Autos für Profil und Ergebnis (Lack, Folie, Felgen, Bodykit, Kennzeichen, Tieferlegung).
// Aufgenommen wird der Wagen, der ohnehin vor der Kamera steht (player.car): kein zweites Modell, kein zusätzlicher Speicher.
// Er kommt für zwei Zeichnungen in die Garagenszene (deren Licht und Shader), danach zeichnet das Spiel sein normales Bild darüber.
// Nur im Menü und erst, wenn kurz Ruhe ist, nie während einer Fahrt. Gehalten werden höchstens zwei Autos (eigenes und Leihwagen)
// mit je zwei kleinen Bildern; fehlt eines, zeigt die Oberfläche das Serienbild aus assets/cars.
import * as THREE from 'three';
import { usesModel, hasModel, setNitro } from './cars.js?v=20261226051401';
import { whenReady } from './platecore.js?v=20261226051401';
import { kitLaden, spaeter } from './bodykit.js?v=20261226051401';

const BREITE = 640;                                     // größte Bildbreite in Gerätepixeln, Höhe = Hälfte
const RUHE = 1.1, PAUSE = 0.3;                          // Sekunden nach der letzten Änderung bzw. zwischen zwei Aufnahmen
const ANSICHT = {
  vorn: { dreh: 2.45, hoch: 0.2 },                      // schräg von vorn wie die Serienbilder (Profil)
  hinten: { dreh: -0.62, hoch: 0.13 },                  // schräg von hinten wie in der Fahrt, Kennzeichen lesbar (Ergebnis)
};
export const serienbild = (key) => `assets/cars/${encodeURIComponent(key)}.webp`;

/** darf(): jetzt aufnehmen? · danach(): normales Bild wieder zeichnen · auto(): Schlüssel des gerade vorgeführten Autos */
export function createAutobild({ renderer, garage, player, darf, danach, auto }) {
  const cam = new THREE.PerspectiveCamera(24, 2, 0.5, 60);
  const lager = { eigen: null, leih: null };            // { key, kennung, vorn, hinten } – vorn/hinten = Blob-Adressen
  let ziel = null, offen = [], warte = 0, laeuft = false, zahl = 0;

  const frei = (b) => { for (const a of ['vorn', 'hinten']) if (b && b[a]) URL.revokeObjectURL(b[a]); };
  /** Bilder auf der offenen Seite nachziehen (Profil war schon offen, als das Bild fertig wurde) */
  function zeigen() {
    for (const im of document.querySelectorAll('img[data-autobild]')) {
      const s = quelle(im.dataset.autobild, im.dataset.auto);
      if (s.echt && im.getAttribute('src') !== s.src) { im.src = s.src; im.classList.add('echt'); }
    }
  }

  /** nach jedem Übernehmen, Autowechsel und beim Start: wie das Auto jetzt aussieht. Gleiches Aussehen macht nichts. */
  function melde(was) {
    const { key, shape, leih = false, optik = null, tiefer = 0 } = was;
    const schild = player.car.plate ? player.car.plate.value : null, modell = !hasModel(shape) || !!usesModel(shape);
    let kennung;
    try { kennung = JSON.stringify([key, modell, tiefer, optik, schild]); } catch { kennung = `${key}-${Math.random()}`; }
    ziel = { platz: leih ? 'leih' : 'eigen', key, kennung, bereit: false, shader: false };
    const da = lager[ziel.platz];
    offen = da && da.kennung === kennung && da.vorn && da.hinten ? [] : modell ? ['vorn', 'hinten'] : [];      // Ersatzmodell wird nicht aufgenommen
    warte = RUHE;
    const z = ziel, los = () => { z.bereit = true; };
    // Schild und Tuningteile abwarten. Teile nicht erreichbar: Bild in Serie, ein neues, sobald sie da sind
    Promise.all([schild ? whenReady(schild).catch(() => {}) : null, kitLaden(shape, optik && optik.kit).then((ok) => { if (!ok) { z.kennung += ' ohne Teile'; spaeter(lager, shape, () => { if (z === ziel) melde(was); }); } })]).then(los, los);
  }

  /** je Bild aus der Hauptschleife, vor dem normalen Zeichnen (das die Aufnahme noch im selben Bild überdeckt) */
  function takt(dt) {
    if (!offen.length || !ziel) return;
    if (!darf() || document.hidden) { warte = Math.max(warte, RUHE / 2); return; }
    if (!ziel.bereit || laeuft || (warte -= dt) > 0) return;
    const z = ziel, ansicht = offen[0];
    if (z.shader !== true) {                            // Shader vorab ohne Stocken übersetzen, das Zeichnen selbst dauert dann nur wenige Millisekunden
      if (z.shader) return;
      z.shader = 'laeuft'; const los = () => { z.shader = true; };
      if (renderer.compileAsync) renderer.compileAsync(player.car.group, cam, garage.scene).then(los, los); else los();
      return;
    }
    warte = PAUSE; offen.shift();
    let c = null;
    try { c = foto(ansicht); } catch (e) { offen = []; console.warn('Autobild nicht erstellt', e); }
    if (!c) return;
    laeuft = true;
    c.toBlob((b) => { laeuft = false; c.width = c.height = 0; if (b && z === ziel) ablegen(z, ansicht, URL.createObjectURL(b)); }, 'image/webp', 0.9);
  }

  function ablegen(z, ansicht, url) {
    let b = lager[z.platz];
    if (!b || b.kennung !== z.kennung) { const alt = b; b = lager[z.platz] = { key: z.key, kennung: z.kennung, vorn: null, hinten: null }; setTimeout(() => frei(alt), 1500); }
    if (b[ansicht]) URL.revokeObjectURL(b[ansicht]);
    b[ansicht] = url; zahl++;
    zeigen();
  }

  /** Auto freigestellt zeichnen: einmal vor Schwarz, einmal vor Weiß; aus dem Unterschied folgt die Deckkraft */
  function foto(ansicht) {
    const gl = renderer.getContext(), el = renderer.domElement, A = ANSICHT[ansicht], car = player.car, g = car.group, S = garage.scene;
    if (gl.isContextLost()) return null;
    const w = Math.min(BREITE, el.width, el.height * 2) & ~1, h = w >> 1, pr = renderer.getPixelRatio();
    const alt = { eltern: g.parent, ort: g.position.clone(), dreh: g.rotation.clone(), sicht: g.visible, neig: car.body.rotation.clone(), grund: S.background, nacht: garage.night,
      auto: renderer.shadowMap.autoUpdate, sch: renderer.getScissorTest(), sr: renderer.getScissor(new THREE.Vector4()), vp: renderer.getViewport(new THREE.Vector4()) };
    const versteckt = S.children.filter((o) => !o.isLight && o.visible), eigenerSchatten = garage.lights.some(([l]) => l.shadow && l.shadow.map);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    let voll = 0;
    try {
      for (const o of versteckt) o.visible = false;
      if (alt.nacht) garage.setNight(false);
      S.add(g); g.visible = true; g.position.set(0, 0, 0); g.rotation.set(0, A.dreh, 0); car.body.rotation.set(0, 0, 0);
      setNitro(car, 0, 0);
      rahmen(car, A);
      renderer.setViewport(0, 0, w / pr, h / pr); renderer.setScissor(0, 0, w / pr, h / pr); renderer.setScissorTest(true);
      const lies = (farbe) => { S.background = new THREE.Color(farbe); renderer.render(S, cam); x.drawImage(el, 0, el.height - h, w, h, 0, 0, w, h); return x.getImageData(0, 0, w, h); };
      const s = lies(0x000000); renderer.shadowMap.autoUpdate = false;
      const d = s.data, e = lies(0xffffff).data;
      for (let i = 0; i < d.length; i += 4) {
        const a = Math.max(0, Math.min(255, 255 - (e[i] - d[i] + e[i + 1] - d[i + 1] + e[i + 2] - d[i + 2]) / 3));
        if (a < 3) { d[i + 3] = 0; continue; }
        const k = 255 / a; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; d[i + 3] = a; voll++;
      }
      x.putImageData(s, 0, 0);
    } finally {
      if (alt.eltern) alt.eltern.add(g); else S.remove(g);
      g.position.copy(alt.ort); g.rotation.copy(alt.dreh); g.visible = alt.sicht; car.body.rotation.copy(alt.neig);
      S.background = alt.grund; for (const o of versteckt) o.visible = true;
      if (alt.nacht) garage.setNight(true);
      renderer.shadowMap.autoUpdate = alt.auto; renderer.setViewport(alt.vp); renderer.setScissor(alt.sr); renderer.setScissorTest(alt.sch);
      if (!eigenerSchatten) for (const [l] of garage.lights) if (l.shadow && l.shadow.map) { l.shadow.map.dispose(); l.shadow.map = null; }      // Garage noch nie offen: ihren Schattenspeicher nicht belegen
      danach();
    }
    return voll > w * h * 0.03 ? c : null;               // leeres Bild (Grafikspeicher weg): lieber das Serienbild
  }

  /** Kamera so weit weg, dass das ganze Auto samt Anbauteilen im Bild steht */
  const kasten = new THREE.Box3(), ein = new THREE.Box3(), ecke = new THREE.Vector3(), mitte = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3(), f = new THREE.Vector3(), lage = new THREE.Matrix4();
  function rahmen(car, A) {
    kasten.makeEmpty(); car.group.updateMatrixWorld(true);
    const inv = car.group.matrixWorld.clone().invert();
    for (const k of ['paint', 'glass', 'tire', 'dark', 'trim']) { const m = car.meshes[k]; if (!m || !m.geometry) continue; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); kasten.union(ein.copy(m.geometry.boundingBox).applyMatrix4(lage.multiplyMatrices(inv, m.matrixWorld))); }
    for (const m of (car.kitGroup && car.kitGroup.children) || []) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); kasten.union(ein.copy(m.geometry.boundingBox).applyMatrix4(lage.multiplyMatrices(inv, m.matrixWorld))); }
    if (kasten.isEmpty()) kasten.set(new THREE.Vector3(-car.wid / 2, 0, -car.len / 2), new THREE.Vector3(car.wid / 2, 1.4, car.len / 2));
    kasten.min.y = Math.min(0, kasten.min.y);
    kasten.getCenter(mitte).applyMatrix4(car.group.matrixWorld);
    f.set(0, -Math.sin(A.hoch), -Math.cos(A.hoch)); r.set(1, 0, 0); u.crossVectors(r, f);
    const th = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), tw = th * cam.aspect;
    let d = 0;
    for (let i = 0; i < 8; i++) {
      ecke.set(i & 1 ? kasten.max.x : kasten.min.x, i & 2 ? kasten.max.y : kasten.min.y, i & 4 ? kasten.max.z : kasten.min.z).applyMatrix4(car.group.matrixWorld).sub(mitte);
      d = Math.max(d, Math.abs(ecke.dot(r)) / (tw * 0.97) - ecke.dot(f), Math.abs(ecke.dot(u)) / (th * 0.94) - ecke.dot(f));
    }
    cam.position.copy(mitte).addScaledVector(f, -d); cam.lookAt(mitte); cam.updateMatrixWorld(true);
  }

  /** Bildadresse für ein Auto; ohne Schlüssel das gerade vorgeführte (Leihwagen zeigt den Leihwagen). echt = eigenes Bild statt Serienbild */
  function quelle(ansicht = 'vorn', key = null) {
    const k = key || auto(), reihe = key ? [lager.eigen, lager.leih] : ziel ? [lager[ziel.platz]] : [];
    for (const b of reihe) if (b && b.key === k && b[ansicht]) return { src: b[ansicht], echt: true, key: k };
    return { src: serienbild(k), echt: false, key: k };
  }
  return { melde, takt, quelle, get offen() { return offen.length; }, get zahl() { return zahl; }, get lager() { return lager; } };
}
