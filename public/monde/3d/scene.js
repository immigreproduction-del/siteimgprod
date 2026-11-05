/* Armadillo en 3D — la scène : les lumières, le décor, les bâtiments et ce qui s'efface quand il cache le perso.
   Chaque bâtiment est un groupe avec ses propres matières, pour pouvoir s'effacer quand il cache le perso (voir efface). */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { saloon } from "./saloon.js";
import { sherif } from "./sherif.js";
import { batiments } from "./batiments.js";
import { decor } from "./decor.js";
import { grange } from "./grange.js";
import { dedans } from "./physique.js";

const { versMonde: M } = P;

export function construire(scene, qualite = { ombre: 4096 }) {
  // Ni le ciel ni le soleil ne sont plus de vraies lumières pour three.js : ce sont des réglages, lus par le rendu (voir rendu.js et ombres.js).
  const ambiance = new THREE.HemisphereLight("#fff4df", "#b98a5e", 1.5);
  const soleil = new THREE.DirectionalLight("#fff0d6", 2.3);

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
  occultants.push({ groupe: leSaloon.balcon, poly: P.SALOON.deck.map(([x, y]) => M(x, y)), h: P.SALOON.hBalcon + 1, opacite: 1, vise: 1, garde: true, lie: occultants.at(-1) });
  const leSherif = sherif();
  const sherifB = P.BATIMENTS.find((b) => b.id === "sherif");
  ajoute(leSherif.groupe, sherifB.poly, sherifB.fronton + 0.5);
  occultants.push({ groupe: leSherif.auvent, poly: sherifB.porche.map(([x, y]) => M(x, y)), h: 3.7, opacite: 1, vise: 1, garde: true, lie: occultants.at(-1) });
  for (const c of batiments()) {
    ajoute(c.groupe, c.b.poly, c.hOcc);
    if (c.polyAuvent) occultants.push({ groupe: c.auvent, poly: c.polyAuvent.map(([x, y]) => M(x, y)), h: c.hAuvent, opacite: 1, vise: 1, garde: true, lie: occultants.at(-1) });
  }
  occultants.push(...grange(scene));
  occultants.push(...(leDecor.occultants || []));
  for (const o of occultants) preparerOccultant(o);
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

// Les matières de chaque bâtiment, pour les effacer d'un coup. Ce qui est déjà transparent (une lueur, un rai de lumière) se contente de disparaître.
export function preparerOccultant(o) {
  if (!o.groupe) return;
  o.matieres = [];
  o.legers = [];
  const auvent = o.groupe.userData.auvent;
  o.groupe.traverse((m) => {
    if (!m.material || auvent?.getObjectById(m.id)) return;
    if (m.isSprite || m.isPoints || m.isLine || m.material.transparent) { o.legers.push(m); return; }
    if (!o.matieres.includes(m.material)) o.matieres.push(m.material);
  });
}

/* Ce qui cache le perso ne disparaît pas : on garde le plan des lieux, comme une maquette qu'on regarde par le dessus.
   - Un mur, un bâtiment : coupé à hauteur de hanche, on sait où il passe.
   - Un plancher, ce qu'il porte, un auvent (o.sous, o.siSous, o.garde) : rien ne bouge, c'est le trou autour du perso, dans kit.js, qui l'ouvre. La balustrade garde son sol.
   - Un plafond, une charpente : ils sont au-dessus de la coupe, donc partis. Rien ne voile l'image.
   o.coupeMin : la coupe ne descend pas plus bas (une cloison d'étage garde son pied, posé sur le plancher). */
const COUPE = 0.72;
function rangerLegers(o) {
  o.rangee = true;
  o.matieres = (o.matieres || []).filter(Boolean);
  // Ce qui a été posé à part (un tableau, le miroir) se coupe avec le reste. Le jour derrière les fenêtres et ce qui brille se cachent, simplement.
  o.legers = (o.legers || []).filter((l) => {
    if (!l.material || l.isSprite || l.isPoints || l.isLine || l.material.transparent || l.userData.jour || Array.isArray(l.material) || !l.material.userData.g) return true;
    if (!o.matieres.includes(l.material)) o.matieres.push(l.material);
    return false;
  });
}

// Ce qui cache le perso descend vite jusqu'à sa coupe, et remonte ensuite. Son ombre, elle, reste : un mur coupé projette toujours la sienne.
export function efface(occultants, camera, cible, dt) {
  const { x: ax, y: ay, z: az } = camera.position;
  const sol = cible.solVu ?? cible.y;
  const raccourci = 1 - Math.min(0.08, 0.5 / (Math.hypot(cible.x - ax, cible.z - az) || 1));
  const bx = ax + (cible.x - ax) * raccourci, by = ay + (cible.y + 1 - ay) * raccourci, bz = az + (cible.z - az) * raccourci;
  // Le bas de l'écran aussi : on suit le regard jusqu'au sol, pour qu'un toit juste sous la caméra ne masque pas la rue.
  const vers = Math.hypot(cible.x - ax, cible.z - az) || 1;
  const basAngle = camera.userData.basAngle ?? (Math.atan2(ay - cible.y - 1, vers) + camera.fov * (Math.PI / 360) * 0.85);
  const basEcran = Math.min(vers, ay / Math.tan(Math.max(0.05, basAngle)));
  const sx = ax + ((cible.x - ax) / vers) * basEcran, sz = az + ((cible.z - az) / vers) * basEcran;
  const dirX = cible.x - ax, dirZ = cible.z - az, dirN = Math.hypot(dirX, dirZ) || 1;
  for (const o of occultants) {
    if (camera.userData.coupeRangee && !o.centre) o.centre = [o.poly.reduce((s, q) => s + q[0], 0) / o.poly.length, o.poly.reduce((s, q) => s + q[1], 0) / o.poly.length];
    if (!o.rangee) rangerLegers(o);
    // « dos » : un mur vu de l'extérieur, qui ne ferait que cacher la pièce. « auDessus » : une ferme de charpente, quand on regarde d'en haut. « dessusDe » : une cloison de l'étage, quand on n'y est pas.
    const deDos = o.dos && (!o.siDedans || dedans(o.siDedans, cible.x, cible.z)) && (ax - o.dos.x) * o.dos.nx + (az - o.dos.z) * o.dos.nz < 0;
    if (o.auDessus !== undefined) o.vise = ay > o.auDessus ? 0 : 1;
    else if (o.sous || o.siSous || o.garde) o.vise = o.lie?.vise === 0 ? 0 : 1;
    else if (o.dessusDe !== undefined && cible.y < o.dessusDe - 1) o.vise = 0;
    else if (camera.userData.coupeRangee && ((o.centre[0] - cible.x) * dirX + (o.centre[1] - cible.z) * dirZ) / dirN < -4) o.vise = 0;
    else o.vise = deDos || coupe(o.poly, ax, ay, az, bx, by, bz, o.h) || coupe(o.poly, ax, ay, az, sx, cible.y, sz, o.h) ? 0 : 1;
    const avant = o.opacite;
    o.opacite += (o.vise - o.opacite) * Math.min(1, dt * 11);
    if (o.legers) {
      const cache = o.opacite < 0.5;
      for (const l of o.legers) l.visible = !cache;
    }
    if (Math.abs(o.vise - o.opacite) < 0.01) o.opacite = o.vise;
    if (o.opacite === 1 && avant === 1) continue;
    // La coupe suit le perso : il monte l'escalier, elle monte avec lui.
    const bas = Math.max(sol + COUPE, o.coupeMin ?? -99);
    const y = o.opacite === 1 ? 1e5 : bas + (sol + 15 - bas) * o.opacite * o.opacite;
    for (const m of o.matieres) {
      const g = m.userData.g;
      if (g) (g.coupe ??= { value: 1e5 }).value = y;
      else m.opacity = o.opacite;
    }
  }
}
