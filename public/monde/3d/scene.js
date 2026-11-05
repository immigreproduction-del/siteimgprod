/* Armadillo en 3D — la scène : les lumières, le décor, les bâtiments et ce qui s'efface quand il cache le perso.
   Chaque bâtiment est un groupe avec ses propres matières, pour pouvoir s'effacer quand il cache le perso (voir efface). */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { saloon } from "./saloon.js";
import { sherif } from "./sherif.js";
import { batiments } from "./batiments.js";
import { decor } from "./decor.js";

const { versMonde: M } = P;

export function construire(scene, qualite = { ombre: 4096 }) {
  const ambiance = new THREE.HemisphereLight("#fff4df", "#b98a5e", 1.5);
  scene.add(ambiance);
  const soleil = new THREE.DirectionalLight("#fff0d6", 2.3);
  soleil.castShadow = true;
  // Une seule carte d'ombres pour toute la ville, refaite seulement quand le soleil a bougé (voir ciel.js).
  soleil.shadow.mapSize.set(qualite.ombre, qualite.ombre);
  Object.assign(soleil.shadow.camera, { left: -125, right: 125, top: 125, bottom: -125, near: 1, far: 520 });
  soleil.shadow.bias = -0.0004;
  soleil.shadow.normalBias = 0.03;
  soleil.shadow.radius = 1.2;
  soleil.shadow.autoUpdate = false;
  scene.add(soleil, soleil.target);

  const leDecor = decor(scene, qualite);
  const occultants = [];
  const ajoute = (groupe, poly, h) => {
    if (groupe.userData.auvent) K.fusionner(groupe.userData.auvent);
    K.fusionner(groupe);
    scene.add(groupe);
    if (poly) occultants.push({ groupe, poly: poly.map(([x, y]) => M(x, y)), h, opacite: 1, vise: 1 });
  };
  const leSaloon = saloon();
  leSaloon.groupe.userData.auvent = leSaloon.balcon;
  ajoute(leSaloon.groupe, P.SALOON.murs, 12);
  occultants.push({ groupe: leSaloon.balcon, poly: P.SALOON.deck.map(([x, y]) => M(x, y)), h: P.SALOON.hBalcon + 1, opacite: 1, vise: 1 });
  const leSherif = sherif();
  const sherifB = P.BATIMENTS.find((b) => b.id === "sherif");
  ajoute(leSherif.groupe, sherifB.poly, sherifB.fronton + 0.5);
  occultants.push({ groupe: leSherif.auvent, poly: sherifB.porche.map(([x, y]) => M(x, y)), h: 3.7, opacite: 1, vise: 1 });
  for (const c of batiments()) {
    ajoute(c.groupe, c.b.poly, c.hOcc);
    if (c.polyAuvent) occultants.push({ groupe: c.auvent, poly: c.polyAuvent.map(([x, y]) => M(x, y)), h: c.hAuvent, opacite: 1, vise: 1 });
  }
  // Les matières de chaque bâtiment, pour les rendre transparentes d'un coup.
  for (const o of occultants) {
    if (!o.groupe) continue;
    o.matieres = [];
    const auvent = o.groupe.userData.auvent;
    o.groupe.traverse((m) => {
      if (!m.material || m.isSprite || o.matieres.includes(m.material) || auvent?.getObjectById(m.id)) return;
      o.matieres.push(m.material);
    });
    for (const m of o.matieres) m.userData.transparente = m.transparent;
  }
  return { soleil, ambiance, occultants, leSaloon, leDecor };
}

// Le segment caméra → perso coupe-t-il le contour, plus bas que le bâtiment ?
function coupe(poly, ax, ay, az, bx, by, bz, h) {
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [cx, cz] = poly[j], [dx, dz] = poly[i];
    const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
    if (Math.abs(d) < 1e-9) continue;
    const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d;
    const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && ay + (by - ay) * t < h) return true;
  }
  return false;
}

// Ce qui cache le perso s'efface doucement, et revient ensuite.
export function efface(occultants, camera, cible, dt) {
  const { x: ax, y: ay, z: az } = camera.position;
  const raccourci = 1 - Math.min(0.08, 0.5 / (Math.hypot(cible.x - ax, cible.z - az) || 1));
  const bx = ax + (cible.x - ax) * raccourci, by = ay + (cible.y + 1 - ay) * raccourci, bz = az + (cible.z - az) * raccourci;
  // Le bas de l'écran aussi : on suit le regard jusqu'au sol, pour qu'un toit juste sous la caméra ne masque pas la rue.
  const vers = Math.hypot(cible.x - ax, cible.z - az) || 1;
  const basAngle = camera.userData.basAngle ?? (Math.atan2(ay - cible.y - 1, vers) + camera.fov * (Math.PI / 360) * 0.85);
  const basEcran = Math.min(vers, ay / Math.tan(Math.max(0.05, basAngle)));
  const sx = ax + ((cible.x - ax) / vers) * basEcran, sz = az + ((cible.z - az) / vers) * basEcran;
  for (const o of occultants) {
    // Ce qui cache le perso s'en va tout à fait : sur un dessin, on n'aurait pas dessiné ce premier plan. Pas de fantôme.
    o.vise = coupe(o.poly, ax, ay, az, bx, by, bz, o.h) || coupe(o.poly, ax, ay, az, sx, cible.y, sz, o.h) ? 0 : 1;
    const avant = o.opacite;
    o.opacite += (o.vise - o.opacite) * Math.min(1, dt * 11);
    if (o.groupe) {
      const cache = o.opacite < 0.02;
      for (const c of o.groupe.children) {
        if (c === o.groupe.userData.auvent) continue;
        c.visible = !cache;
      }
    }
    if (Math.abs(o.vise - o.opacite) < 0.01) o.opacite = o.vise;
    if (o.opacite === avant) continue;
    for (const m of o.matieres) {
      m.opacity = o.opacite;
      m.depthWrite = o.opacite > 0.95;
      // Transparent seulement le temps de s'effacer : un objet opaque coûte bien moins cher à dessiner.
      const transparente = o.opacite < 1 || m.userData.transparente;
      if (m.transparent !== transparente) {
        m.transparent = transparente;
        m.needsUpdate = true;
      }
      // L'encre ne fait que brouiller à travers un mur effacé.
      if (m.side === THREE.BackSide) m.visible = o.opacite > 0.6;
    }
  }
}
