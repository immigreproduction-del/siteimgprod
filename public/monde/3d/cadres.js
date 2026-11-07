/* Armadillo en 3D — la caméra « plan de décor » des intérieurs. Chaque pièce est cadrée comme un décor de théâtre : la caméra est posée devant le
   mur qu'on a ôté, de face, à l'horizontale (les verticales restent droites, comme dans l'illustration), juste assez loin pour voir toute la pièce,
   le mur du fond en toile de fond. Elle ne bouge presque pas : un rien quand le perso se déplace, pour que l'image vive. Dans une grande salle qui
   ne tient pas dans le cadre, elle glisse ce qu'il faut pour garder le perso à l'image, sans jamais montrer le noir autour de la pièce.
   Une pièce peut avoir plusieurs plans : un par étage ; au saloon, la grande salle, l'aile, l'étage de l'aile. On passe de l'un à l'autre par un
   court travelling. A et E tournent le décor d'un quart. Rien ici ne touche à la scène : on ne fait que poser la caméra. */
import * as THREE from "./vendor/three.module.min.js";
import { SALOON } from "./plan.js";
import { H1, HT } from "./saloon-dedans.js";

export const FOV_DECOR = 24;
const PIED = -0.2;
// Les marges du cadre, en coordonnées d'écran : un peu d'air sur les côtés, un peu plus en haut (le nom de la pièce y est écrit).
const MARGE_X = 0.93, MARGE_BAS = -0.9, MARGE_HAUT = 0.8;
// Au plus loin : le perso (un œuf de 90 cm) reste lisible. Au plus près : on ne colle pas au décor d'une petite pièce.
const D_MIN = 13, D_MAX = 31;
/* Quand le perso va vers le fond, ou revient vers nous, la caméra le suit à peine : le décor reste posé, comme une scène vue du parterre. Elle ne
   glisse davantage que s'il le faut pour garder sa tête (ou ses pieds) dans le cadre. De côté, elle suit comme avant. (Sur la galerie du saloon,
   elle avançait de près de 4 m vers le bar.) */
const AVANCE_FOND = 0.3, TETE_HAUT = 0.68, PIEDS_BAS = -0.82;
/* Entrer dans une pièce qu'un autre plan regarde d'ailleurs (au saloon, la salle vue de l'ouest, les chambres de l'aile vues de l'est) :
   - « axe » : on garde l'angle de la salle et l'on resserre sur la chambre, par-dessus la cloison coupée ; ni la position ni les flèches ne tournent ;
   - « pivot » : un long travelling qui tourne autour du perso jusqu'au plan de la chambre ;
   - « coupe » : le plan de la chambre, d'un coup (ce qu'il y avait jusqu'ici).
   D'une chambre à l'autre, c'est toujours le travelling doux. */
export const ENTREES = {
  axe: { nom: "Dans l'axe de la salle", resume: "En entrant dans une chambre, la caméra garde l'angle de la salle et se resserre sur la pièce : rien ne tourne, les flèches gardent leur sens." },
  pivot: { nom: "Pivot doux", resume: "En entrant dans une chambre, la caméra tourne lentement autour du perso jusqu'au plan de la chambre, vue de son mur du dehors." },
  coupe: { nom: "Coupe au plan de la chambre", resume: "En entrant dans une chambre, on coupe au plan de la chambre, vue de son mur du dehors, comme avant." },
};

const rect = (w, d) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
const dansPoly = (poly, x, z, marge = 0) => {
  let dans = false, d2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    if ((az > z) !== (bz > z) && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) dans = !dans;
    const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    d2 = Math.min(d2, (ax + ex * t - x) ** 2 + (az + ez * t - z) ** 2);
  }
  return dans || d2 < marge * marge;
};

/* Les plans d'une pièce. poly : ce qu'il faut voir (au sol) ; y : le plancher (null : celui où marche le perso, entre yBas et yHaut) ; yMin, yMax :
   où doit être le perso pour que ce plan soit le sien ; haut : jusqu'où montent les murs du fond ; lacet : d'où l'on regarde (0 : du sud vers le nord,
   la porte dans notre dos, le comptoir et ses étagères en face) ; tangage : de combien on plonge. */
export function plansDe(p) {
  if (p.surMesure) {
    // Les murs du saloon (plan.js) : la grande salle à l'ouest de x = 5,17 ; l'aile à l'est, coupée en pièces (saloon-dedans.js, les cloisons).
    const M = SALOON.m.murs, ouest = 5.17, est = 11.65;
    const salle = M.filter(([x]) => x <= ouest + 0.01);
    const aile = (z0, z1) => [[ouest, z0], [est, z0], [est, z1], [ouest, z1]];
    /* La grande salle, de l'ouest : le bar en face, ses trois arches, la galerie au-dessus, l'escalier à gauche. Elle est grande : la caméra suit
       un peu. Les pièces de l'aile se regardent de l'est, par leur mur du dehors qu'on ôte : chacune devient une petite scène, l'arrière-bar en fond. */
    const bas = { y: 0, yMax: H1 - 1, haut: H1, lacet: -Math.PI / 2, tangage: 0.56 };
    // lacetAxe : d'où regarder la chambre quand on garde l'angle de la salle (ENTREES.axe), par-dessus la galerie et la cloison coupée.
    const haut = { y: H1, yMin: H1 - 1, haut: HT, lacet: -Math.PI / 2, lacetAxe: Math.PI / 2, tangage: 0.6 };
    return [
      { nom: "salle", poly: salle, y: null, yBas: 0, yHaut: H1, haut: HT, lacet: Math.PI / 2, tangage: 0.44 },
      { nom: "réserve", poly: aile(-10.33, -4), ...bas },
      { nom: "poker", poly: aile(-4, 3.55), ...bas },
      { nom: "chambre du nord", poly: aile(-10.33, -5.95), ...haut },
      { nom: "chambre du milieu", poly: aile(-5.95, -1.2), ...haut },
      { nom: "chambre du sud", poly: aile(-1.2, 3.55), ...haut },
    ];
  }
  const poly = p.contour || rect(p.w, p.d);
  // Une pièce en plusieurs parties (une boutique et son arrière-boutique) : un plan pour chacune, le perso passe de l'un à l'autre par un travelling.
  if (p.parties) return p.parties.map((q) => ({ nom: q.nom, poly: q.poly, y: 0, haut: p.h, lacet: 0, tangage: 0.42 }));
  if (!p.etage) return [{ nom: "piece", poly, y: 0, haut: p.h, lacet: 0, tangage: 0.42 }];
  const h = p.etage.h;
  return [
    { nom: "bas", poly, y: 0, yMax: h - 1, haut: h, lacet: 0, tangage: 0.52 },
    { nom: "haut", poly, y: h, yMin: h - 1, haut: h + 3, lacet: 0, tangage: 0.6 },
  ];
}

/* La caméra droite, telle que main.js la pose (placerCamera) : à l'horizontale, l'image glissée vers le haut ; de très haut, elle s'incline à peine
   (bascule, passée par main.js). cible : le point visé ; il tombe à la hauteur PIED de l'écran. */
function poser(cam, cible, lacet, tangage, distance, bascule, W, H) {
  const horiz = Math.cos(tangage) * distance, hautCam = Math.sin(tangage) * distance + 0.35;
  cam.position.set(cible.x - Math.sin(lacet) * horiz, cible.y + hautCam, cible.z + Math.cos(lacet) * horiz);
  const t = Math.tan((cam.fov * Math.PI) / 360);
  const angle = Math.atan2(hautCam, horiz);
  const b = bascule(angle, t, PIED);
  cam.lookAt(cible.x, cam.position.y - Math.tan(b) * horiz, cible.z);
  const horizon = PIED + Math.tan(angle - b) / t;
  cam.setViewOffset(W, H, 0, (horizon * H) / 2, W, H);
  cam.updateMatrixWorld();
  cam.userData.horizon = horizon;
  cam.userData.basAngle = b + Math.atan((horizon + 1) * t);
  cam.userData.bascule = b;
}

export function creerCadreur(bascule) {
  const essai = new THREE.PerspectiveCamera(FOV_DECOR, 1, 0.5, 9000);
  const v = new THREE.Vector3(), T = new THREE.Vector3();
  const caches = new Map();
  const etat = { piece: null, plan: null, quart: 0, T: new THREE.Vector3(), D: 15, L: 0, tangage: 0.5, sol: 0, pret: false, entree: "axe", pivot: 0, lacetDehors: null };

  /* Cadrer un plan : la distance la plus courte qui fait tout tenir, et le point visé qui centre l'ensemble. On cherche la distance par dichotomie,
     puis on recentre, et on recommence (la perspective déplace un peu les choses). Si la pièce ne tient pas à D_MAX, on note de combien la caméra
     pourra glisser de chaque côté pour suivre le perso. */
  function cadrer(plan, quart, aspect, sol, lacet = plan.lacet) {
    const L = lacet + (quart * Math.PI) / 2, tg = plan.tangage;
    const fx = Math.sin(L), fz = -Math.cos(L), rx = Math.cos(L), rz = Math.sin(L);
    const cx = plan.poly.reduce((s, q) => s + q[0], 0) / plan.poly.length, cz = plan.poly.reduce((s, q) => s + q[1], 0) / plan.poly.length;
    // Les coins au sol, et le haut des murs du fond (ceux de devant sont coupés).
    const points = [];
    for (const [x, z] of plan.poly) {
      points.push([x, sol, z]);
      if ((x - cx) * fx + (z - cz) * fz > -0.5) points.push([x, sol + (plan.haut - (plan.y ?? 0)), z]);
    }
    essai.aspect = aspect;
    essai.fov = FOV_DECOR;
    essai.updateProjectionMatrix();
    const W = 1000 * aspect, H = 1000;
    const boite = (D) => {
      poser(essai, T, L, tg, D, bascule, W, H);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of points) {
        v.set(p[0], p[1], p[2]).project(essai);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
      }
      return { x0, x1, y0, y1 };
    };
    const tient = (b) => b.x0 >= -MARGE_X && b.x1 <= MARGE_X && b.y0 >= MARGE_BAS && b.y1 <= MARGE_HAUT;
    T.set(cx, sol, cz);
    let D = D_MIN;
    for (let tour = 0; tour < 4; tour += 1) {
      let a = 4, z = 90;
      for (let i = 0; i < 24; i += 1) { const m = (a + z) / 2; if (tient(boite(m))) z = m; else a = m; }
      D = Math.max(D_MIN, Math.min(D_MAX, z));
      const b = boite(D);
      // Recentrer : l'écart du milieu de la boîte, ramené en mètres à la distance du point visé.
      const t = Math.tan((FOV_DECOR * Math.PI) / 360);
      const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2 - (MARGE_HAUT + MARGE_BAS) / 2;
      T.x += rx * mx * D * t * aspect + fx * my * D * t / Math.max(0.35, Math.sin(tg));
      T.z += rz * mx * D * t * aspect + fz * my * D * t / Math.max(0.35, Math.sin(tg));
    }
    // De combien la pièce déborde du cadre, de chaque côté (en mètres, le long de la droite de l'écran et de sa profondeur).
    const b = boite(D);
    const t = Math.tan((FOV_DECOR * Math.PI) / 360);
    const debordX = Math.max(0, Math.max(b.x1 - MARGE_X, -MARGE_X - b.x0) * D * t * aspect);
    const debordY = Math.max(0, Math.max(b.y1 - MARGE_HAUT, MARGE_BAS - b.y0) * D * t / Math.max(0.35, Math.sin(tg)));
    // Ce qu'il y a à voir, de part et d'autre du point visé : pour savoir à quelle vitesse suivre le perso.
    let r0 = 1e9, r1 = -1e9, f0 = 1e9, f1 = -1e9;
    for (const [x, z] of plan.poly) {
      const r = (x - T.x) * rx + (z - T.z) * rz, f = (x - T.x) * fx + (z - T.z) * fz;
      r0 = Math.min(r0, r); r1 = Math.max(r1, r); f0 = Math.min(f0, f); f1 = Math.max(f1, f);
    }
    const demiR = Math.max(1, (r1 - r0) / 2), demiF = Math.max(1, (f1 - f0) / 2);
    return {
      L, tangage: tg, D, T: T.clone(), rx, rz, fx, fz,
      // Le glissement permis, et la part du pas du perso que la caméra suit : un dixième dans une pièce qui tient, plus dans une grande salle.
      limR: Math.max(0.5, debordX), limF: Math.max(0.4, debordY),
      kR: Math.min(1, 0.1 + debordX / demiR), kF: Math.min(1, 0.1 + debordY / demiF),
    };
  }

  function planDuPerso(plans, corps) {
    const y = corps.solVu ?? corps.y;
    const ok = (q, m) => dansPoly(q.poly, corps.x, corps.z, m) && (q.yMin === undefined || y >= q.yMin - m) && (q.yMax === undefined || y <= q.yMax + m);
    // Le plan en cours garde la main tant qu'on n'en est pas franchement sorti : pas d'aller-retour au seuil d'une porte.
    if (etat.plan && plans.includes(etat.plan) && ok(etat.plan, 0.6)) return etat.plan;
    return plans.find((q) => ok(q, 0)) || plans.find((q) => ok(q, 1.5)) || etat.plan || plans[0];
  }

  return {
    etat,
    // Oublier où l'on en était : la prochaine image se pose d'un coup (en entrant dans une pièce, en changeant de vue).
    oublier() { etat.pret = false; etat.piece = null; },
    /* En entrant : le lacet de la caméra du dehors, ramené dans la pièce (main.js, changerDeMonde). Le décor se pose sur le quart de tour le plus proche :
       on continue de marcher dans le même sens à l'écran, on voit la pièce du côté d'où l'on voyait le bâtiment. Le saloon garde ses plans à lui. */
    viser(lacet) { etat.lacetDehors = lacet; },
    tourner(sens) { etat.quart = (etat.quart + sens + 4) % 4; },
    // Comment on entre dans une pièce regardée d'ailleurs (ENTREES).
    entrer(id) { if (ENTREES[id]) etat.entree = id; },
    /* Le plancher que regarde le plan où est le perso, quelle que soit la caméra : le plus bas de ce plan. Dans la grande salle du saloon, c'est
       la salle, même depuis la galerie : les murs devant elle s'y coupent (scene.js, efface), la vue reste ouverte. */
    base(piece, corps) {
      piece.plansDecor ??= plansDe(piece.p);
      const q = planDuPerso(piece.plansDecor, corps);
      return q.y ?? q.yBas ?? 0;
    },
    /* Poser la caméra pour cette image. piece : la pièce (construite) ; vue : celle de main.js, qu'on tient à jour (lacet, tangage, distance), pour
       que les commandes et l'effacement des murs suivent. */
    placer(camera, piece, corps, vue, dt) {
      const p = piece.p;
      const nouvelle = etat.piece !== piece;
      if (nouvelle) {
        etat.piece = piece;
        etat.pret = false;
        etat.quart = 0;
        piece.plansDecor ??= plansDe(p);
      }
      const plans = piece.plansDecor;
      const plan = planDuPerso(plans, corps);
      if (nouvelle && etat.lacetDehors !== null && !p.surMesure) etat.quart = (((Math.round((etat.lacetDehors - plan.lacet) / (Math.PI / 2)) % 4) + 4) % 4);
      if (nouvelle) etat.lacetDehors = null;
      const change = plan !== etat.plan;
      etat.plan = plan;
      // Le plancher : celui du plan, ou celui sous les pieds (dans la grande salle du saloon, la galerie est au même plan), sans les sauts.
      const solPerso = Math.max(plan.yBas ?? -1e9, Math.min(plan.yHaut ?? 1e9, corps.solVu ?? corps.y));
      const solVise = plan.y ?? solPerso;
      etat.sol = etat.pret ? etat.sol + (solVise - etat.sol) * Math.min(1, dt * 2) : solVise;
      const aspect = camera.aspect;
      const axe = etat.entree === "axe" && plan.lacetAxe !== undefined;
      const cle = `${plans.indexOf(plan)}:${etat.quart}:${aspect.toFixed(2)}:${plan.y === null ? Math.round(etat.sol * 2) / 2 : ""}${axe ? ":axe" : ""}`;
      let c = caches.get(piece)?.get(cle);
      if (!c) {
        if (!caches.has(piece)) caches.set(piece, new Map());
        c = cadrer(plan, etat.quart, aspect, plan.y === null ? Math.round(etat.sol * 2) / 2 : plan.y, axe ? plan.lacetAxe : plan.lacet);
        caches.get(piece).set(cle, c);
      }
      // Le point visé : celui du cadre, glissé d'une part du chemin du perso depuis le milieu, dans les limites du décor.
      const pr = (corps.x - c.T.x) * c.rx + (corps.z - c.T.z) * c.rz, pf = (corps.x - c.T.x) * c.fx + (corps.z - c.T.z) * c.fz;
      const gr = Math.max(-c.limR, Math.min(c.limR, pr * c.kR)), gfPlein = Math.max(-c.limF, Math.min(c.limF, pf * c.kF));
      // En profondeur, à peine : vers le fond comme vers nous, la caméra ne bouge que ce qu'il faut pour garder sa tête, ou ses pieds, dans le cadre.
      let gf = gfPlein * AVANCE_FOND;
      const ty = etat.sol;
      if (gfPlein !== 0) {
        essai.aspect = aspect;
        essai.fov = FOV_DECOR;
        essai.updateProjectionMatrix();
        const yP = corps.yVu ?? corps.y;
        for (let i = 0; i < 8 && Math.abs(gf) < Math.abs(gfPlein); i += 1) {
          T.set(c.T.x + c.rx * gr + c.fx * gf, ty, c.T.z + c.rz * gr + c.fz * gf);
          poser(essai, T, c.L, c.tangage, c.D, bascule, 1000 * aspect, 1000);
          if (gfPlein > 0 ? v.set(corps.x, yP + 1.5, corps.z).project(essai).y < TETE_HAUT : v.set(corps.x, yP, corps.z).project(essai).y > PIEDS_BAS) break;
          gf += (gfPlein * (1 - AVANCE_FOND)) / 6;
        }
      }
      const tx = c.T.x + c.rx * gr + c.fx * gf, tz = c.T.z + c.rz * gr + c.fz * gf;
      // D'un plan à l'autre, si l'on ne regarde plus du même côté : on coupe (ENTREES.coupe), ou l'on tourne lentement (pivot). En gardant l'angle (axe), rien ne tourne.
      const tourne = change && Math.abs(Math.atan2(Math.sin(c.L - etat.L), Math.cos(c.L - etat.L))) > 1;
      const coupe = tourne && etat.entree !== "pivot";
      if (tourne && !coupe) etat.pivot = 2.2;
      if (!etat.pret || coupe) {
        etat.T.set(tx, ty, tz);
        etat.D = c.D;
        etat.L = c.L;
        etat.tangage = c.tangage;
        etat.pret = true;
        etat.pivot = 0;
      } else {
        // Dans un plan, la caméra glisse sans hâte ; d'un plan à l'autre, c'est un travelling d'une seconde à peu près ; un pivot prend deux secondes.
        etat.pivot = Math.max(0, etat.pivot - dt);
        const k = Math.min(1, dt * (etat.pivot > 0 ? 1.6 : change || etat.transition > 0 ? 3.2 : 2.2));
        etat.transition = change ? 1.2 : Math.max(0, (etat.transition ?? 0) - dt);
        etat.T.x += (tx - etat.T.x) * k;
        etat.T.y += (ty - etat.T.y) * k;
        etat.T.z += (tz - etat.T.z) * k;
        etat.D += (c.D - etat.D) * k;
        etat.tangage += (c.tangage - etat.tangage) * k;
        etat.L += Math.atan2(Math.sin(c.L - etat.L), Math.cos(c.L - etat.L)) * k;
      }
      if (camera.fov !== FOV_DECOR) { camera.fov = FOV_DECOR; camera.updateProjectionMatrix(); }
      poser(camera, etat.T, etat.L, etat.tangage, etat.D, bascule, innerWidth, innerHeight);
      vue.lacet = vue.lacetVise = etat.L;
      vue.tangage = etat.tangage;
      vue.distance = etat.D;
      return plan;
    },
  };
}
