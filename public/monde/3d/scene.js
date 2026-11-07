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

export async function construire(scene, qualite = { ombre: 4096 }, etape = () => null) {
  // Ni le ciel ni le soleil ne sont plus de vraies lumières pour three.js : ce sont des réglages, lus par le rendu (voir rendu.js et ombres.js).
  const ambiance = new THREE.HemisphereLight("#fff4df", "#b98a5e", 1.5);
  const soleil = new THREE.DirectionalLight("#fff0d6", 2.3);

  const leDecor = await decor(scene, qualite, etape);
  const occultants = [];
  // id : celui du bâtiment dans plan.js ; une pièce dit lesquels elle occupe (interieurs-plan.js, batiment), la vue cavalière les ouvre en entrant.
  const ajoute = (groupe, poly, h, id) => {
    if (groupe.userData.auvent) K.fusionner(groupe.userData.auvent);
    K.fusionner(groupe);
    scene.add(groupe);
    if (poly) occultants.push({ groupe, poly: poly.map(([x, y]) => M(x, y)), h, opacite: 1, vise: 1, id });
  };
  await etape("saloon");
  const leSaloon = saloon();
  leSaloon.groupe.userData.auvent = leSaloon.balcon;
  ajoute(leSaloon.groupe, P.SALOON.murs, 12, "saloon");
  occultants.push({ groupe: leSaloon.balcon, poly: P.SALOON.deck.map(([x, y]) => M(x, y)), h: P.SALOON.hBalcon + 1, opacite: 1, vise: 1, garde: true, lie: occultants.at(-1) });
  await etape("sherif");
  const leSherif = sherif();
  const sherifB = P.BATIMENTS.find((b) => b.id === "sherif");
  ajoute(leSherif.groupe, sherifB.poly, sherifB.fronton + 0.5, "sherif");
  occultants.push({ groupe: leSherif.auvent, poly: sherifB.porche.map(([x, y]) => M(x, y)), h: 3.7, opacite: 1, vise: 1, garde: true, lie: occultants.at(-1) });
  await etape("batiments");
  for (const c of batiments()) {
    ajoute(c.groupe, c.b.poly, c.hOcc, c.b.id);
    if (c.polyAuvent) occultants.push({ groupe: c.auvent, poly: c.polyAuvent.map(([x, y]) => M(x, y)), h: c.hAuvent, opacite: 1, vise: 1, garde: true, lie: occultants.at(-1) });
  }
  await etape("grange");
  occultants.push(...grange(scene));
  occultants.push(...(leDecor.occultants || []));
  await etape("occultants");
  separerMatieres(scene, occultants);
  for (const o of occultants) preparerOccultant(o);
  return { soleil, ambiance, occultants, leSaloon, leDecor };
}

/* Une matière partagée entre un bâtiment et son auvent, ou avec le décor : la coupe de l'un coupait l'autre (les croisillons de l'étage
   partaient avec l'auvent du dessous). Chaque occultant qui la partage reçoit sa jumelle. */
function separerMatieres(scene, occultants) {
  const proprio = new Map();
  for (const o of occultants) {
    if (!o.groupe) continue;
    const auvent = o.groupe.userData.auvent;
    o.groupe.traverse((m) => { if (m.isMesh && !auvent?.getObjectById(m.id)) proprio.set(m, o); });
  }
  const usages = new Map();
  scene.traverse((m) => {
    if (!m.isMesh || !m.material || Array.isArray(m.material) || !m.material.userData.g) return;
    if (!usages.has(m.material)) usages.set(m.material, new Set());
    usages.get(m.material).add(proprio.get(m) || null);
  });
  for (const [m, o] of proprio) {
    const mat = m.material;
    if (!mat || Array.isArray(mat) || !mat.userData.g || usages.get(mat).size < 2) continue;
    o.jumelles ??= new Map();
    if (!o.jumelles.has(mat)) o.jumelles.set(mat, K.jumelle(mat));
    m.material = o.jumelles.get(mat);
  }
}
// La hauteur du haut d'un occultant (son faîte), pour que la coupe parte de là : partie de 15 m, elle passait le plus clair de son temps dans le vide.
const boite = new THREE.Box3();
function hautDe(o) {
  if (!o.groupe) return o.h ?? 6;
  o.groupe.updateMatrixWorld(true);
  boite.setFromObject(o.groupe);
  return boite.isEmpty() ? o.h ?? 6 : boite.max.y;
}
// Le milieu de hauteur d'un objet : la coupe qui descend le cache quand elle passe dessous.
function milieuDe(m) {
  boite.setFromObject(m);
  return boite.isEmpty() ? 0 : (boite.min.y + boite.max.y) / 2;
}
/* L'effacement de ce qui cache le perso, lu à chaque image (un curseur peut le changer, curseurs.js). coupe : le temps que met la coupe pour
   descendre du faîte à la hanche, ou pour remonter. Dedans, un mur qui ne cache plus le perso ne se relève pas aussitôt : on attend qu'il soit
   vraiment sorti de son ombre (attente), puis il remonte lentement (retour). Un mur qui se dresse d'un coup devant la caméra, au moindre pas de
   côté, barrait le bas de l'image (capture 49). base : la hauteur de la base qu'on garde (voir plus bas). */
export const REGLAGES_EFFACEMENT = {
  coupe: { nom: "Ce qui cache le perso : durée de la coupe (s)", v: 0.4, min: 0.05, max: 1.5, pas: 0.05 },
  attente: { nom: "Dedans : attente avant qu'un mur remonte (s)", v: 0.9, min: 0, max: 4, pas: 0.05 },
  retour: { nom: "Dedans : durée de la remontée (s)", v: 1.4, min: 0.2, max: 4, pas: 0.05 },
  base: { nom: "Hauteur de la base qu'on garde, au-dessus du sol (m)", v: 0.72, min: 0.2, max: 2, pas: 0.02 },
};
const RE = REGLAGES_EFFACEMENT;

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

/* Le regard de l'objectif vers le perso (ses pieds, sa hanche, sa tête) passe-t-il, entre les hauteurs o.suspendu, au-dessus du contour de la lampe
   (à m près) ? On suit chaque regard à quatre hauteurs dans cette tranche. */
function suspenduDevant(o, ax, ay, az, cible, m) {
  const [y0, y1] = o.suspendu;
  for (const h of [0.15, 0.5, 0.9]) {
    const by = (cible.yVu ?? cible.y) + h;
    if (ay <= y1 || by >= y0) continue;
    for (let k = 0; k < 4; k += 1) {
      const y = y1 + ((y0 - y1) * k) / 3, s = (y - ay) / (by - ay);
      if (s > 0 && s < 1 && pres(o.poly, ax + (cible.x - ax) * s, az + (cible.z - az) * s, m)) return true;
    }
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
   o.coupeMin : la coupe ne descend pas plus bas (une cloison d'étage garde son pied, posé sur le plancher). La hauteur de la coupe : RE.base. */
// Le point est-il dans le contour, ou à moins de m de son bord ?
function pres(poly, x, z, m = 0) {
  if (dedans(poly, x, z)) return true;
  if (!m) return false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    if (Math.hypot(x - ax - dx * t, z - az - dz * t) < m) return true;
  }
  return false;
}
const centreDe = (o) => (o.c ??= [o.poly.reduce((s, q) => s + q[0], 0) / o.poly.length, o.poly.reduce((s, q) => s + q[1], 0) / o.poly.length]);
function rangerLegers(o) {
  o.rangee = true;
  o.matieres = (o.matieres || []).filter(Boolean);
  // Ce qui a été posé à part (un tableau, le miroir) se coupe avec le reste. Le jour derrière les fenêtres et ce qui brille se cachent, simplement.
  o.legers = (o.legers || []).filter((l) => {
    if (!l.material || l.isSprite || l.isPoints || l.isLine || l.material.transparent || l.userData.jour || Array.isArray(l.material) || !l.material.userData.g) return true;
    if (!o.matieres.includes(l.material)) o.matieres.push(l.material);
    return false;
  });
  // Ce qui ne sait pas se couper (une lueur, une vitre, un objet sans la coupe) se cache quand la coupe passe sous son milieu.
  o.legersY = o.legers.map((l) => milieuDe(l));
  o.entiers = [];
  if (o.groupe) {
    const auvent = o.groupe.userData.auvent;
    o.groupe.traverse((m) => {
      if (!m.isMesh || !m.material || Array.isArray(m.material) || m.material.userData.g || o.legers.includes(m) || auvent?.getObjectById(m.id)) return;
      o.entiers.push({ m, y: milieuDe(m) });
    });
  }
  o.haut = hautDe(o);
}

/* Ce qui cache le perso descend vite jusqu'à sa coupe, et remonte ensuite. Son ombre, elle, reste : un mur coupé projette toujours la sienne.
   Dedans (vu.interieur), la vue reste ouverte : les murs se coupent à la hanche du plancher que la caméra regarde (vu.base, le plus bas de son
   plan : dans la grande salle du saloon, c'est la salle, même quand le perso est sur la galerie ou dans l'escalier), le regard est pris plus
   large que le seul trait vers le perso, et ce qui a été coupé attend avant de remonter, lentement. */
export function efface(occultants, camera, cible, dt, vu = {}) {
  const { x: ax, y: ay, z: az } = camera.position;
  const sol = cible.solVu ?? cible.y;
  const dedansV = Boolean(vu.interieur);
  // La vue cavalière (cavaliere.js, REGLAGES_CAVALIERE) : on coupe plus tôt, d'un regard plus large, et l'on remonte plus tard, plus doucement.
  const cav = vu.cav;
  const solCoupe = vu.base !== undefined ? Math.min(sol, vu.base) : sol;
  /* vu.socle : la hauteur de la base qu'on garde, si elle n'est pas celle de RE.base ; vu.arret : où s'arrête le regard vers le perso, devant lui.
     Dedans, en cavalière (main.js, REGLAGES_CAVALIERE) : de haut, une base de 72 cm cachait les deux tiers de l'œuf qui longe le mur de devant, et
     une cloison dressée à quarante centimètres devant lui (à l'étage) ne se coupait pas, le regard s'arrêtant à cinquante. */
  const hBase = vu.socle ?? RE.base.v;
  const raccourci = 1 - Math.min(0.08, (vu.arret ?? 0.5) / (Math.hypot(cible.x - ax, cible.z - az) || 1));
  const bx = ax + (cible.x - ax) * raccourci, by = ay + (cible.y + 1 - ay) * raccourci, bz = az + (cible.z - az) * raccourci;
  // Le bas de l'écran aussi : on suit le regard jusqu'au sol, pour qu'un toit juste sous la caméra ne masque pas la rue.
  const vers = Math.hypot(cible.x - ax, cible.z - az) || 1;
  const basAngle = camera.userData.basAngle ?? (Math.atan2(ay - cible.y - 1, vers) + camera.fov * (Math.PI / 360) * 0.85);
  const basEcran = Math.min(vers, ay / Math.tan(Math.max(0.05, basAngle)));
  const sx = ax + ((cible.x - ax) / vers) * basEcran, sz = az + ((cible.z - az) / vers) * basEcran;
  const dirX = cible.x - ax, dirZ = cible.z - az, dirN = Math.hypot(dirX, dirZ) || 1;
  /* Dedans, le regard pris large : à trois quarts de mètre de part et d'autre de lui (un peu en deçà, pour ne pas couper le mur qu'il longe),
     et vers ses pieds. Un mur déjà coupé le reste tant qu'il frôle un regard plus large encore : il ne remonte pas au premier pas de côté. */
  const cX = -dirZ / dirN, cZ = dirX / dirN, rX = bx - (dirX / dirN) * 0.4, rZ = bz - (dirZ / dirN) * 0.4;
  /* En cavalière, de très loin, le perso est petit : un toit qui ne cache encore que ses pieds, ou qu'il croisera au pas suivant, le cachera dans
     un instant. On vise ses pieds, sa hanche et au-dessus de sa tête (tete), de part et d'autre de lui (marge), là où il est et là où il sera dans
     `anticipe` secondes. Ce qui est déjà coupé le reste tant qu'il frôle un regard plus large encore (margeGarde). */
  const visees = [];
  if (cav) {
    const ant = cav.anticipe.v;
    for (const [px, pz] of [[cible.x, cible.z], [cible.x + (cible.vx || 0) * ant, cible.z + (cible.vz || 0) * ant]]) {
      for (const h of [0.15, 1, cav.tete.v]) visees.push([ax + (px - ax) * raccourci, ay + ((h < 0.5 ? sol : cible.y) + h - ay) * raccourci, az + (pz - az) * raccourci]);
    }
  }
  const cachePerso = (o) => {
    const m = o.opacite < 1 ? cav.margeGarde.v : cav.marge.v;
    for (const [px, py, pz] of visees) for (const s of [0, -m, m]) if (coupe(o.poly, ax, ay, az, px + cX * s, py, pz + cZ * s, o.h)) return true;
    return false;
  };
  const large = (o) => {
    const m = o.opacite < 1 ? 1.4 : 0.75;
    for (const s of [-m, m]) if (coupe(o.poly, ax, ay, az, rX + cX * s, by, rZ + cZ * s, o.h)) return true;
    return coupe(o.poly, ax, ay, az, bx, sol + 0.15, bz, o.h);
  };
  /* Dedans, le regard vers ses flancs, à sa hanche et à ses pieds. Une cloison que la caméra voit par la tranche, droit devant lui, dans l'axe : ni le regard
     vers lui (qui frôle son bout) ni le regard large (pris en deçà, il s'en écarte trop tôt) ne la traversent, et elle lui barrait la moitié du
     corps (l'hôtel, à l'étage, au bout de la cloison du couloir). Coupée, elle le reste tant qu'un regard un peu plus large la traverse : tous
     les écarts jusqu'au plus large, puisqu'une cloison mince peut passer entre deux. */
  const flancs = (o) => {
    for (const m of o.opacite < 1 ? [0.1, 0.2, 0.3] : [0.2]) for (const s of [-m, m]) for (const y of [by, sol + 0.15]) if (coupe(o.poly, ax, ay, az, bx + cX * s, y, bz + cZ * s, o.h)) return true;
    return false;
  };
  /* L'étage au-dessus du perso : il est sous un plancher, la caméra le regarde d'en haut. Tout l'étage s'en va, à partir de ce plancher : plancher, balustrades, meubles, cloisons.
     Il en sort, l'étage revient. Une marge au bord évite le va-et-vient. Rien n'est troué : on voit le niveau où l'on est, en entier. */
  const etages = [];
  // Ou bien ce plancher, sa balustrade, passent entre l'œil et le perso : une galerie vue d'en haut, le perso juste derrière, dans la salle. On suit le regard vers son buste et sa tête.
  const masque = (o, m) => {
    for (const hc of [0.5, 1.05]) {
      const ty = cible.y + hc;
      for (const y of [o.h, o.h + 0.55, o.h + 1.1]) {
        const s = (y - ty) / (ay - ty);
        if (s <= 0 || s >= 1) continue;
        if (pres(o.poly, cible.x + (ax - cible.x) * s, cible.z + (az - cible.z) * s, m)) return true;
      }
    }
    return false;
  };
  for (const o of occultants) {
    if (!o.sous) continue;
    o.etageCoupe = ay > o.h - 0.2 && cible.y < o.h - 1.1 && (pres(o.poly, cible.x, cible.z, o.etageCoupe ? 0.8 : 0) || masque(o, o.etageCoupe ? 0.6 : 0.15));
    if (o.etageCoupe) etages.push(o);
  }
  for (const o of occultants) {
    if (camera.userData.coupeRangee && !o.centre) o.centre = [o.poly.reduce((s, q) => s + q[0], 0) / o.poly.length, o.poly.reduce((s, q) => s + q[1], 0) / o.poly.length];
    if (!o.rangee) rangerLegers(o);
    // « dos » : un mur vu de l'extérieur, qui ne ferait que cacher la pièce. « auDessus » : une ferme de charpente, quand on regarde d'en haut. « dessusDe » : une cloison de l'étage, quand on n'y est pas.
    const deDos = o.dos && (!o.siDedans || dedans(o.siDedans, cible.x, cible.z)) && (ax - o.dos.x) * o.dos.nx + (az - o.dos.z) * o.dos.nz < 0;
    let coupeY = null, lent = false;
    const surEtage = o.dessusDe !== undefined ? etages.find((f) => Math.abs(f.h - o.dessusDe) < 0.4 && pres(f.poly, ...centreDe(o), 0.6)) : null;
    /* Ce qui est parti avec l'étage (on était en bas) revient avec lui quand on y monte, sans attendre, comme le plancher : en cavalière, on arrivait
       en haut sur un plancher semé de moignons de cloisons et d'armoires, qui ne se relevaient qu'au bout de deux secondes. Ce qui s'est coupé devant
       le perso, lui, attend toujours avant de remonter. */
    if (surEtage || (o.dessusDe !== undefined && cible.y < o.dessusDe - 1)) o.parEtage = true;
    else if (o.opacite >= 1) o.parEtage = false;
    if (o.auDessus !== undefined) o.vise = ay > o.auDessus ? 0 : 1;
    else if (o.sous) { o.vise = o.etageCoupe ? 0 : 1; coupeY = o.h - 0.35; }
    else if (o.siSous) {
      // Une balustrade part avec son plancher : elle ne reste jamais au-dessus du vide.
      o.sol ??= occultants.find((f) => f.sous && (f.poly === o.siSous || pres(f.poly, ...centreDe(o), 0.3))) || null;
      o.vise = o.sol?.etageCoupe ? 0 : 1;
      coupeY = (o.sol?.h ?? o.h - 1.1) - 0.35;
    } else if (o.garde) {
      // Un auvent, un balcon : on passe dessous, il s'en va jusqu'à ses poteaux. Son bâtiment est coupé : il part avec lui.
      if (o.lie?.vise === 0) o.vise = 0;
      else {
        o.dessous = ay > o.h - 0.2 && cible.y < o.h - 1.2 && pres(o.poly, cible.x, cible.z, o.dessous ? 0.8 : 0);
        // En cavalière : un peu avant d'y passer (là où il va), et il reste ouvert tant qu'on le frôle ; il ne remonte qu'ensuite, doucement.
        if (cav && !o.dessous && ay > o.h - 0.2 && cible.y < o.h - 1.2) {
          const ant = cav.anticipe.v;
          o.dessous = pres(o.poly, cible.x, cible.z, o.opacite < 1 ? cav.margeGarde.v * 0.6 : 0.35) || pres(o.poly, cible.x + (cible.vx || 0) * ant, cible.z + (cible.vz || 0) * ant, 0.2);
        }
        o.vise = o.dessous ? 0 : 1;
        coupeY = o.h - 1.3;
        lent = Boolean(cav);
      }
    } else if (surEtage) { o.vise = 0; coupeY = surEtage.h - 0.35; }
    else if (o.dessusDe !== undefined && cible.y < o.dessusDe - 1) o.vise = 0;
    else if (camera.userData.coupeRangee && ((o.centre[0] - cible.x) * dirX + (o.centre[1] - cible.z) * dirZ) / dirN < -4) o.vise = 0;
    else if (o.escalier) {
      /* Un escalier plein (celui du saloon, des marches posées sur leur massif) : le perso qui passe derrière, ou dessous, dans le couloir et la
         pièce sous la galerie, ne s'y devine plus en fantôme. Il se coupe à la hanche du rez-de-chaussée et garde ses premières marches.
         Jamais quand on est dessus ou au pied : on y marche. */
      const enBas = sol < (o.pied ?? 0) + 0.45 && !pres(o.poly, cible.x, cible.z, o.vise === 0 ? 0.1 : 0.2);
      /* Le regard vers son buste et vers ses pieds, jusqu'à lui (le trait raccourci s'arrêtait avant le bout des marches quand il s'y adosse),
         sans plus : au pied des marches, l'escalier doit rester entier. Qui y monte le retrouve aussitôt. */
      o.vise = enBas && (coupe(o.poly, ax, ay, az, cible.x, cible.y + 1, cible.z, o.h) || coupe(o.poly, ax, ay, az, cible.x, sol + 0.15, cible.z, o.h)) ? 0 : 1;
      lent = dedansV && enBas;
    } else if (o.suspendu) {
      /* Une lampe pendue au plafond, un lustre (interieurs.js, etages.js) : de haut, elle passe devant le perso bien plus souvent qu'un meuble. Elle
         s'en va (le perso est un œuf de 90 cm : un anneau de fer devant sa tête suffit à le perdre) quand le regard vers lui traverse sa hauteur
         au-dessus de son contour, élargi de la carrure du perso ; elle revient doucement. */
      o.vise = suspenduDevant(o, ax, ay, az, cible, o.opacite < 1 ? 0.6 : 0.35) ? 0 : 1;
      if (o.vise === 0) o.parEtage = false;
      lent = !o.parEtage;
    } else {
      // o.premierPlan : un poteau planté au milieu du premier plan d'une scène du dehors (scenes.js) s'efface aussi.
      o.vise = deDos || o.premierPlan || coupe(o.poly, ax, ay, az, bx, by, bz, o.h) || coupe(o.poly, ax, ay, az, sx, cible.y, sz, o.h) || (dedansV && (large(o) || flancs(o))) || (cav && cachePerso(o)) ? 0 : 1;
      if (o.vise === 0) o.parEtage = false;
      lent = (dedansV || Boolean(cav)) && !o.parEtage;
    }
    /* Le passage d'une seule caméra, en cavalière (main.js, cavaliere.js) : le bâtiment où l'on entre s'ouvre du faîte au pied avant qu'on y
       entre, avec ses auvents et les maisons de devant ; en sortant, il est encore ouvert, et se referme pendant que la caméra s'élargit.
       o.force : { t : le temps qu'il reste ouvert, baisse, remonte : les durées }. Après, la règle d'ordinaire reprend, sans attendre. */
    if (o.force) {
      o.force.t -= dt;
      if (o.force.t > 0) { o.vise = 0; if (!o.garde) coupeY = null; }
      else if (o.opacite >= 1 || o.vise === 0) o.force = null;
    }
    const avant = o.opacite;
    // Toujours le même temps, à vitesse égale : descendre du faîte à la hanche, ou remonter. Ni coup sec, ni traîne.
    // Dedans, un mur, un escalier attendent un peu avant de remonter, puis prennent leur temps. Un étage, lui, revient dès qu'on y monte.
    let vise = o.vise;
    if (lent && vise > o.opacite && !o.force) {
      o.attente = (o.attente ?? 0) + dt;
      if (o.attente < (cav ? cav.attente.v : RE.attente.v)) vise = o.opacite;
    } else o.attente = 0;
    const pasC = dt / (o.force ? (vise > o.opacite ? o.force.remonte : o.force.baisse) : lent && vise > o.opacite ? (cav ? cav.remonte.v : RE.retour.v) : cav ? cav.baisse.v : RE.coupe.v);
    o.opacite = vise > o.opacite ? Math.min(vise, o.opacite + pasC) : Math.max(vise, o.opacite - pasC);
    if (o.opacite === 1 && avant === 1) {
      if (o.legers) for (const l of o.legers) l.visible = true;
      continue;
    }
    // La coupe suit le perso : il monte l'escalier, elle monte avec lui, en glissant.
    if (o.vise === 0) o.coupeY = coupeY ?? Math.max(solCoupe + hBase, o.coupeMin ?? -99);
    const basVise = o.coupeY ?? Math.max(solCoupe + hBase, o.coupeMin ?? -99);
    // Dedans, la coupe qui monte (on gravit un escalier) le fait sans hâte : elle ne doit pas barrer l'image d'un coup.
    o.basVu = avant === 1 || o.basVu === undefined ? basVise : o.basVu + (basVise - o.basVu) * Math.min(1, dt * (dedansV && basVise > o.basVu ? 2.5 : 8));
    const bas = o.basVu;
    const haut = Math.max(o.haut ?? o.h ?? 6, bas + 0.5) + 0.05;
    const e = o.opacite * o.opacite * (3 - 2 * o.opacite);
    const y = o.opacite === 1 ? 1e5 : bas + (haut - bas) * e;
    if (o.legers) o.legers.forEach((l, i) => { l.visible = y > (o.legersY?.[i] ?? -1e5); });
    if (o.entiers) for (const q of o.entiers) q.m.visible = y > q.y;
    for (const m of o.matieres) {
      const g = m.userData.g;
      if (g) (g.coupe ??= { value: 1e5 }).value = y;
    }
  }
}
