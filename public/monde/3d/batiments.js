/* Armadillo en 3D — tous les bâtiments de la ville, sauf ceux mesurés sur le vrai (saloon.js, sherif.js). Ils sont retapés d'après des images du jeu et des dessins du Kafmonde :
   les proportions sont à l'œil, les emplacements sont ceux du plan. Tout se fait en mètres du monde : un bâtiment est un contour du plan élevé, avec ses murs numérotés (0 le premier côté du contour),
   et sur un mur, u est la distance au milieu, vers la droite de qui le regarde de dehors. La ville est tenue : rien n'y est en ruine, simplement patiné par le vent et le soleil. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import { atelier, geoPoteauPorche } from "./pieces.js";

const M = P.versMonde;
const C = (poly) => poly.map(([x, y]) => M(x, y));
const parId = Object.fromEntries(P.BATIMENTS.map((b) => [b.id, b]));
const BROUILLE = 0.55;

function chantier(id, couleurs) {
  const b = parId[id];
  const groupe = new THREE.Group();
  groupe.name = id;
  const auvent = new THREE.Group();
  auvent.name = `${id}-auvent`;
  groupe.add(auvent);
  groupe.userData.auvent = auvent;
  const A = atelier(groupe, couleurs);
  const contour = C(b.poly);
  const xs = contour.map((p) => p[0]), zs = contour.map((p) => p[1]);
  return {
    b, groupe, auvent, A, ma: A.matieres(), contour, bbox: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
    hOcc: 7, polyAuvent: null, hAuvent: 0,
  };
}

// Un point sur un mur, à la distance e devant lui.
function surMur(contour, i, u, e = 0) {
  const a = contour[i], b = contour[(i + 1) % contour.length];
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  return [(a[0] + b[0]) / 2 - (u * dx) / L + (e * dz) / L, (a[1] + b[1]) / 2 - (u * dz) / L - (e * dx) / L];
}
const longueur = (contour, i) => { const a = contour[i], b = contour[(i + 1) % contour.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };

// Les profils du haut d'une fausse façade.
const droit = (L, h) => [[-L / 2, h], [L / 2, h]];
const gradins = (L, h1, h2, part = 0.5) => [[-L / 2, h1], [(-L * part) / 2, h1], [(-L * part) / 2, h2], [(L * part) / 2, h2], [(L * part) / 2, h1], [L / 2, h1]];
const doubleGradin = (L, h1, h2, h3) => [[-L / 2, h1], [-L * 0.34, h1], [-L * 0.34, h2], [-L * 0.17, h2], [-L * 0.17, h3], [L * 0.17, h3], [L * 0.17, h2], [L * 0.34, h2], [L * 0.34, h1], [L / 2, h1]];
const arrondi = (L, h1, h2) => {
  const pts = [[-L / 2, h1]];
  for (let k = 0; k <= 16; k += 1) {
    const t = -1 + (k / 16) * 2;
    pts.push([t * L * 0.42, h1 + (h2 - h1) * Math.cos((t * Math.PI) / 2)]);
  }
  pts.push([L / 2, h1]);
  return pts;
};
const creneaux = (L, h1, h2) => {
  const a = L * 0.11;
  return [[-L / 2, h1], [-L / 2, h2], [-L / 2 + a, h2], [-L / 2 + a, h1], [-a * 0.6, h1], [-a * 0.6, h2 + 0.35], [a * 0.6, h2 + 0.35], [a * 0.6, h1], [L / 2 - a, h1], [L / 2 - a, h2], [L / 2, h2], [L / 2, h1]];
};

// La corniche qui suit le haut d'une façade, et ses consoles.
function corniche(c, i, profil, { e = 0.2, h = 0.16, consoles = true } = {}) {
  const { A } = c;
  const r = A.milieuMur(c.contour, i);
  for (let k = 1; k < profil.length; k += 1) {
    const [u1, y1] = profil[k - 1], [u2, y2] = profil[k];
    const debord = u1 === u2 ? 0 : 0.1;
    A.poutre([u1 - debord, y1 + h / 2, 0.02], [u2 + debord, y2 + h / 2, 0.02], h, e, A.m.clair, r);
  }
  if (consoles) {
    const L = r.userData.L;
    const y = Math.min(...profil.map((p) => p[1]));
    for (let u = -L / 2 + 0.25; u <= L / 2; u += 1.1) A.boite(0.1, 0.28, 0.2, A.m.clair, r, A.m.encre, 0.008).position.set(u, y - 0.15, 0.08);
    A.boite(L, 0.16, 0.08, A.m.clair, r).position.set(0, y - 0.38, 0.02);
  }
}

// Un plancher devant le bâtiment, avec son bord.
function trottoir(c, dir) {
  const { A, b } = c;
  const poly = C(b.porche);
  A.plancher(poly, -0.04, b.deckH, dir);
}

/* Un auvent de la rue : de la ligne du mur à la ligne du bord, sur ses poteaux. dedans et dehors en points du plan, autant de chaque côté. */
function auventRue(c, dedans, dehors, yIn, yOut, o = {}) {
  const { A, b, auvent, ma } = c;
  const { style = "tuiles", tourne = false, jambes = true } = o;
  const d1 = C(dedans), d2 = C(dehors);
  A.auvent(d1, d2, yIn, yOut, { style, parent: auvent, mats: ma });
  for (const [px, py] of b.poteaux || []) {
    const [x, z] = M(px, py);
    if (tourne) {
      const hauteur = yOut - 0.2 - b.deckH;
      A.series(geoPoteauPorche(), [[x, b.deckH, z, hauteur / 3.57]], A.m.clair, A.m.encre);
    } else {
      // Les jambes de force partent vers les voisins, le long du bord.
      const js = [];
      if (jambes) {
        const voisins = (b.poteaux || []).map(([qx, qy]) => M(qx, qy)).filter(([qx, qz]) => qx !== x || qz !== z);
        const proches = voisins.sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z)).slice(0, 2);
        for (const [qx, qz] of proches) js.push([qx - x, qz - z]);
      }
      A.poteau(x, z, b.deckH, yOut - 0.1, { l: 0.2, jambes: js, pierre: b.deckH > 0.3 });
    }
  }
  c.polyAuvent = b.porche;
  c.hAuvent = yIn + 0.3;
}

// Le toit à deux pentes sur la boîte du contour.
function toit(c, faite, y1, y2, o = {}) {
  const [x1, z1, x2, z2] = o.boite || c.bbox;
  c.A.toit2p(x1, z1, x2, z2, faite, y1, y2, o);
}

// ---------------------------------------------------------------------------------------- la rangée du nord
function hotel() {
  const c = chantier("boutiqueA", { texture: "clins", mur: "#b98a55", clair: "#e0cfa8", plancher: "#9a7043", sombre: "#5c3f27", toit: "#6a5240", base: "#7e5a38", bois: "#6d8a8a", volets: "#5a4630", rampe: "#e0cfa8" });
  const { A, contour } = c;
  const L = longueur(contour, 2);
  const haut = doubleGradin(L, 7.4, 8, 8.6);
  const pas = L / 4;
  const ouv = [];
  for (const u of [-1.5 * pas, -0.5 * pas, 0.5 * pas, 1.5 * pas]) ouv.push({ i: 2, u, l: 1, y0: 3.95, y1: 5.55, type: "fenetre", style: "chapeau" });
  ouv.push({ i: 2, u: -0.5 * pas - 0.05, l: 1.1, y0: 3.72, y1: 5.9, type: "porte", vitree: true, vantaux: 2, couleur: "#6d8a8a" });
  ouv.splice(1, 1);
  for (const u of [-1.5 * pas, 1.5 * pas]) ouv.push({ i: 2, u, l: 1.5, y0: 0.9, y1: 2.5, type: "fenetre", nx: 2, ny: 1 });
  ouv.push({ i: 2, u: -0.5 * pas + 0.5, l: 1.5, y0: 0.22, y1: 2.65, type: "porte", vantaux: 2, vitree: true, couleur: "#6d8a8a" });
  ouv.push({ i: 2, u: 0.5 * pas, l: 1.5, y0: 0.9, y1: 2.5, type: "fenetre", nx: 2, ny: 1 });
  for (const [i, us] of [[1, [-3.5, 0, 3.5]], [3, [-3.5, 0, 3.5]]]) for (const u of us) { ouv.push({ i, u, l: 0.9, y0: 1.1, y1: 2.5, type: "fenetre" }); ouv.push({ i, u, l: 0.9, y0: 4, y1: 5.3, type: "fenetre", style: "volets" }); }
  ouv.push({ i: 0, u: 1, l: 1, y0: 0.02, y1: 2.2, type: "porte" }, { i: 0, u: -2.5, l: 0.9, y0: 1.2, y1: 2.5, type: "fenetre" }, { i: 0, u: -2.5, l: 0.9, y0: 4, y1: 5.3, type: "fenetre" });
  A.volume({ contour, h: 6.2, hauts: { 2: haut }, ouvertures: ouv, ceinture: [3.34, 3.5], base: 0.4 });
  corniche(c, 2, haut);
  toit(c, "z", 6.2, 8.1);
  trottoir(c, Math.PI / 2);
  // Le balcon : un plancher sur les poteaux, son garde-corps tourné. Il s'efface avec l'auvent.
  const [x1, z0] = M(465, 283), [x2, z1] = M(550, 299.5);
  const { auvent, ma, b } = c;
  A.plancher([[x1, z0], [x2, z0], [x2, z1], [x1, z1]], 3.32, 3.48, 0, ma.plancher, auvent, ma.encre);
  A.garde([x1, z1 - 0.05], [x2, z1 - 0.05], 3.48, { mats: ma, parent: auvent, h: 1, pas: 0.32, sans: 0.1 });
  A.garde([x1, z0 + 0.05], [x1, z1 - 0.05], 3.48, { mats: ma, parent: auvent, h: 1, pas: 0.32, sans: 0.1 });
  A.garde([x2, z1 - 0.05], [x2, z0 + 0.05], 3.48, { mats: ma, parent: auvent, h: 1, pas: 0.32, sans: 0.1 });
  for (const [px, py] of b.poteaux) {
    const [x, z] = M(px, py);
    A.series(geoPoteauPorche(), [[x, 0.2, z, 3.2 / 3.57]], A.m.clair, A.m.encre);
  }
  c.polyAuvent = b.porche;
  c.hAuvent = 4.5;
  // L'enseigne en haut de la façade.
  A.panneau(surMur(contour, 2, -L * 0.3, 0.1), surMur(contour, 2, L * 0.3, 0.1), 6.5, 7.72, "HOTEL", { deuxFaces: false, fond: "#e0cfa8", taille: 0.68 });
  const r = A.milieuMur(contour, 2);
  A.lanterne(r, -0.5 * pas - 0.4, 2.6);
  A.lanterne(r, -0.5 * pas + 1.4, 2.6);
  A.tuyau(c.bbox[0] + 3, c.bbox[1] + 5, 7, 8.6);
  // Sur le trottoir.
  const [tx, tz] = M(478, 287);
  A.banc([tx, tz], [tx + 1.8, tz], 0.2);
  A.chaise(tx + 7.6, 0.2, tz + 0.1, 0.4);
  A.tonneau(M(547, 286)[0], 0.2, M(547, 286)[1]);
  c.hOcc = 8.8;
  return c;
}

function armurier() {
  const c = chantier("boutiqueB", { texture: "clins", mur: "#cfc6d6", clair: "#efe6d2", plancher: "#9a7043", sombre: "#5e5068", toit: "#5f5048", base: "#8c7a8e", bois: "#4a3f52", volets: "#463c54", rampe: "#efe6d2" });
  const { A, contour } = c;
  const L = longueur(contour, 2);
  const haut = gradins(L, 7, 7.5, 0.56);
  const ouv = [];
  for (const u of [-2.2, 0, 2.2]) ouv.push({ i: 2, u, l: 0.92, y0: 3.75, y1: 5.8, type: "fenetre", style: "volets", arche: true });
  ouv.push({ i: 2, u: 0, l: 1.2, y0: 0.22, y1: 2.65, type: "porte", vitree: true }, { i: 2, u: -2.3, l: 1.2, y0: 0.9, y1: 2.5, type: "fenetre", nx: 1, ny: 1 }, { i: 2, u: 2.3, l: 1.2, y0: 0.9, y1: 2.5, type: "fenetre", nx: 1, ny: 1 });
  for (const i of [1, 3]) for (const u of [-3, 1, 4.5]) { ouv.push({ i, u, l: 0.85, y0: 1.2, y1: 2.5, type: "fenetre" }); ouv.push({ i, u, l: 0.85, y0: 4, y1: 5.3, type: "fenetre" }); }
  ouv.push({ i: 0, u: 0, l: 1, y0: 0.02, y1: 2.2, type: "porte" });
  A.volume({ contour, h: 6, hauts: { 2: haut }, ouvertures: ouv, ceinture: [3.3, 3.44], base: 0.36 });
  corniche(c, 2, haut, { consoles: false });
  toit(c, "z", 6, 7.4);
  trottoir(c, Math.PI / 2);
  A.panneau(surMur(contour, 2, -1.9, 0.08), surMur(contour, 2, 1.9, 0.08), 2.9, 3.28, "GUNSMITH", { deuxFaces: false, fond: "#463c54", couleur: "#efe6d2", taille: 0.72 });
  const r = A.milieuMur(contour, 2);
  A.lanterne(r, 0.95, 2.6);
  c.hOcc = 8;
  return c;
}

function barbier() {
  const c = chantier("maisonN", { texture: "clins", mur: "#6c8ea3", clair: "#d9c294", plancher: "#9a7043", sombre: "#54473a", toit: "#6a5240", base: "#55707f", bois: "#9c4a33", rampe: "#d9c294" });
  const { A, contour, b } = c;
  const L = longueur(contour, 2);
  const haut = arrondi(L, 4.6, 6.1);
  const ouv = [
    { i: 2, u: 0, l: 1.15, y0: 0.22, y1: 2.6, type: "porte", vitree: true, couleur: "#9c4a33" },
    { i: 2, u: -2.3, l: 1.4, y0: 0.85, y1: 2.45, type: "fenetre", nx: 1, ny: 2 }, { i: 2, u: 2.3, l: 1.4, y0: 0.85, y1: 2.45, type: "fenetre", nx: 1, ny: 2, style: "rideaux" },
    { i: 2, u: 0, l: 1, y0: 3.8, y1: 5.3, type: "fenetre", arche: true },
    { i: 0, u: 1, l: 1, y0: 0.02, y1: 2.15, type: "porte" },
  ];
  for (const i of [1, 3]) for (const u of [-4, 0, 4]) ouv.push({ i, u, l: 0.85, y0: 1.2, y1: 2.5, type: "fenetre" });
  A.volume({ contour, h: 4.3, hauts: { 2: haut }, ouvertures: ouv, base: 0.36 });
  corniche(c, 2, haut, { consoles: false, h: 0.13 });
  toit(c, "z", 4.3, 5.7);
  trottoir(c, Math.PI / 2);
  auventRue(c, [[612, 283], [667, 283]], [[612, 298], [667, 298]], 3.6, 2.95);
  A.panneau(surMur(contour, 2, -1.8, 0.1), surMur(contour, 2, 1.8, 0.1), 3.08, 3.52, "BARBER", { deuxFaces: false, fond: "#d9c294", taille: 0.72 });
  // L'enseigne du barbier : un mât rayé, sur le trottoir.
  const [x, z] = M(617, 287);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 10), A.uni("#d8d0c0"));
  tube.position.set(x, 1.65, z);
  tube.castShadow = true;
  c.groupe.add(tube);
  for (let k = 0; k < 4; k += 1) {
    const bande = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.14, 10), A.uni(k % 2 ? "#3f5f8a" : "#b23a2c"));
    bande.position.set(x, 1.2 + k * 0.3, z);
    bande.rotation.z = 0.25;
    c.groupe.add(bande);
  }
  A.chaise(M(650, 287)[0], 0.2, M(650, 287)[1], 0);
  c.hOcc = 6.2;
  return c;
}

function poste() {
  const c = chantier("pompes", { texture: "clins", mur: "#46607a", clair: "#c9a673", plancher: "#9a7043", sombre: "#3f362e", toit: "#5f5048", base: "#364a5e", bois: "#7a6a58", rampe: "#c9a673" });
  const { A, contour } = c;
  const L = longueur(contour, 2);
  const haut = gradins(L, 4.8, 5.2, 0.5);
  const ouv = [{ i: 2, u: 0, l: 1.2, y0: 0.22, y1: 2.55, type: "porte", vitree: true }, { i: 2, u: -2.2, l: 1.2, y0: 0.9, y1: 2.4, type: "fenetre" }, { i: 2, u: 2.2, l: 1.2, y0: 0.9, y1: 2.4, type: "fenetre", style: "rideaux" }, { i: 0, u: 0, l: 1, y0: 0.02, y1: 2.15, type: "porte" }];
  for (const u of [-3, 2]) ouv.push({ i: 3, u, l: 0.85, y0: 1.2, y1: 2.4, type: "fenetre" });
  A.volume({ contour, h: 4, hauts: { 2: haut }, ouvertures: ouv, base: 0.36 });
  corniche(c, 2, haut, { consoles: false, h: 0.13 });
  toit(c, "z", 4, 5);
  trottoir(c, Math.PI / 2);
  auventRue(c, [[680, 283], [732, 283]], [[680, 299], [732, 299]], 3.5, 2.9);
  A.panneau(surMur(contour, 2, -1.9, 0.1), surMur(contour, 2, 1.9, 0.1), 3.6, 4.28, "POST OFFICE", { deuxFaces: false, fond: "#d9c294", taille: 0.56 });
  // La boîte aux lettres, et des caisses.
  const [x, z] = M(725, 285.5);
  A.caisse(x, 0.2, z, 0.75, 0.2);
  A.tonneau(M(690, 286)[0], 0.2, M(690, 286)[1]);
  c.hOcc = 5.8;
  return c;
}

function pompesFunebres() {
  const c = chantier("pompesHaut", { texture: "clins", mur: "#a57a4d", murHaut: "#34506e", textureHaut: "clins", clair: "#c9a673", plancher: "#9a7043", sombre: "#3f362e", toit: "#5f5048", base: "#6f5234", bois: "#b37a68", rampe: "#c9a673" });
  const { A, contour } = c;
  const L = longueur(contour, 2);
  const haut = creneaux(L, 5.2, 6);
  const ouv = [{ i: 2, u: 0, l: 1.4, y0: 0.22, y1: 2.6, type: "porte", vantaux: 2, vitree: true, couleur: "#b37a68" }, { i: 2, u: -2.3, l: 1, y0: 1, y1: 2.45, type: "fenetre", style: "rideaux" }, { i: 2, u: 2.3, l: 1, y0: 1, y1: 2.45, type: "fenetre", style: "rideaux" }, { i: 0, u: 0, l: 1.8, y0: 0.02, y1: 2.3, type: "porte", vantaux: 2 }];
  for (const i of [1, 3]) for (const u of [-6, -1, 4]) ouv.push({ i, u, l: 0.8, y0: 1.3, y1: 2.5, type: "fenetre" });
  // Le corps est brun, sa façade bleue sombre : le mur de façade garde sa propre matière.
  A.volume({ contour, h: 4.3, sauter: [2], ouvertures: ouv, base: 0.4 });
  const r = A.milieuMur(contour, 2);
  A.panMur(r, 0, haut, ouv.filter((t) => t.i === 2), A.m.murHaut);
  A.boite(L, 0.45, 0.05, A.m.base, r, A.m.encre, 0.01).position.set(0, 0.2, 0.02);
  for (const t of ouv) {
    if (t.i !== 2) continue;
    if (t.type === "porte") A.porte(r, t);
    else A.fenetre(r, t);
  }
  corniche(c, 2, haut, { consoles: false, h: 0.13 });
  toit(c, "z", 4.3, 5.8);
  trottoir(c, Math.PI / 2);
  auventRue(c, [[729, 283], [783, 283]], [[729, 299], [783, 299]], 3.6, 2.95);
  // L'enseigne, légèrement de travers comme sur le vrai.
  const s = A.panneau(surMur(contour, 2, -2.9, 0.1), surMur(contour, 2, 2.9, 0.1), 3.82, 4.95, "UNDERTAKER\nELDIN GRUBB", { deuxFaces: false, fond: "#e0cfa8", taille: 0.8 });
  s.rotation.z = 0.025;
  A.lanterne(r, 1.15, 2.6);
  // La remise.
  c.hOcc = 6.6;
  return c;
}

function remise() {
  const c = chantier("remise", { texture: "planches", mur: "#8a6a48", clair: "#a98a60", plancher: "#8b6239", sombre: "#54392a", toit: "#5e4a3e", base: "#6d4a30", bois: "#6f5234" });
  const { A, contour } = c;
  A.volume({ contour, h: 2.7, base: 0, ouvertures: [{ i: 1, u: 0, l: 1.9, y0: 0.02, y1: 2.15, type: "porte", vantaux: 2 }] });
  toit(c, "z", 2.7, 3.5);
  c.hOcc = 3.6;
  return c;
}

// ---------------------------------------------------------------------------------------- la rangée du sud
function bâtimentC() {
  const c = chantier("batimentC", { texture: "clins", mur: "#c09a64", clair: "#e5d3ac", plancher: "#9a7043", sombre: "#5c3f27", toit: "#6a5240", base: "#8a6a44", bois: "#7a4a30", volets: "#6f4a2e", rampe: "#e5d3ac" });
  const { A, contour } = c;
  // 0 le nord, 1 l'est, 2 le sud, 3 l'ouest, 4 l'angle coupé.
  const LA = longueur(contour, 4);
  const hautA = gradins(LA, 5.6, 6.3, 0.6);
  const ouv = [
    { i: 4, u: 0, l: 1.5, y0: 0.22, y1: 2.7, type: "porte", vantaux: 2, vitree: true, couleur: "#7a4a30" },
    { i: 4, u: -3, l: 1.2, y0: 0.9, y1: 2.5, type: "fenetre" }, { i: 4, u: 3, l: 1.2, y0: 0.9, y1: 2.5, type: "fenetre" },
    { i: 0, u: 0, l: 1, y0: 0.9, y1: 2.5, type: "fenetre", style: "rideaux" },
    { i: 3, u: 2, l: 1, y0: 1.1, y1: 2.5, type: "fenetre" }, { i: 3, u: -5, l: 1, y0: 1.1, y1: 2.5, type: "fenetre" },
    { i: 1, u: -8, l: 1, y0: 1.1, y1: 2.5, type: "fenetre" }, { i: 1, u: -3, l: 1, y0: 1.1, y1: 2.5, type: "fenetre" }, { i: 1, u: 2, l: 1, y0: 0.02, y1: 2.2, type: "porte" }, { i: 1, u: 7, l: 1, y0: 1.1, y1: 2.5, type: "fenetre" },
    { i: 2, u: 2, l: 1.1, y0: 0.02, y1: 2.2, type: "porte" },
  ];
  A.volume({ contour, h: 4.6, hauts: { 4: hautA }, ouvertures: ouv, base: 0.4 });
  corniche(c, 4, hautA);
  A.carreau(contour.map(([x, z]) => [x, 4.6, z]));
  // Le grand corps en second plan, avec ses deux pentes et ses appentis.
  const [x1, z1] = M(292, 500), [x2, z2] = M(367, 599);
  const ctr = [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
  const ouv2 = [{ i: 0, u: -3, l: 1, y0: 5.4, y1: 6.8, type: "fenetre", style: "volets" }, { i: 0, u: 3, l: 1, y0: 5.4, y1: 6.8, type: "fenetre", style: "volets" }, { i: 3, u: -3, l: 1, y0: 5.4, y1: 6.8, type: "fenetre" }, { i: 3, u: 3, l: 1, y0: 5.4, y1: 6.8, type: "fenetre" }, { i: 1, u: 0, l: 1, y0: 5.4, y1: 6.8, type: "fenetre" }];
  A.volume({ contour: ctr, h: 7.4, ouvertures: ouv2, base: 0, poteaux: 0.18 });
  A.toit2p(x1, z1, x2, z2, "x", 7.4, 9.3, { d: 0.4 });
  A.tuyau(x2 - 3, z1 + 3.5, 8.4, 10);
  // L'auvent qui suit la courbe de l'angle.
  trottoir(c, 0);
  auventRue(c, [[281, 498], [281, 480], [305, 455], [334, 430], [367, 430]], [[264, 498], [264, 463], [276, 440], [299, 416], [367, 416]], 3.6, 3);
  A.panneau(surMur(contour, 4, -3, 0.1), surMur(contour, 4, 3, 0.1), 3.78, 4.72, "ARMADILLO\nFEED & SEED", { deuxFaces: false, fond: "#e5d3ac", taille: 0.8 });
  const r = A.milieuMur(contour, 4);
  A.lanterne(r, 1.15, 2.7);
  A.lanterne(r, -1.15, 2.7);
  // Des sacs et des caisses, sous l'auvent.
  const [x, z] = M(350, 423);
  A.caisse(x, 0.2, z, 0.9, 0.1);
  A.caisse(x - 1, 0.2, z, 0.7, 0.4);
  A.tonneau(x + 1.1, 0.2, z);
  c.hOcc = 10;
  return c;
}

function magasin() {
  const c = chantier("magasin", { texture: "clins", mur: "#c9a25a", clair: "#efdfb8", plancher: "#9a7043", sombre: "#5c3f27", toit: "#6a5240", base: "#8f7040", bois: "#4f6f5a", rampe: "#efdfb8" });
  const { A, contour } = c;
  // 0 le nord, 1 l'angle coupé, 2 l'est, 3 le sud, 4 l'ouest, 5 le décroché, 6 le retour.
  const LA = longueur(contour, 1), LN = longueur(contour, 0);
  const haut1 = gradins(LA, 6.2, 7.1, 0.64), haut0 = droit(LN, 6.2);
  const ouv = [
    { i: 1, u: 0, l: 1.8, y0: 0.22, y1: 2.8, type: "porte", vantaux: 2, vitree: true, couleur: "#4f6f5a" },
    { i: 1, u: -3.2, l: 2, y0: 0.8, y1: 2.6, type: "fenetre", nx: 2, ny: 2 }, { i: 1, u: 3.2, l: 2, y0: 0.8, y1: 2.6, type: "fenetre", nx: 2, ny: 2 },
    { i: 0, u: 0, l: 1.8, y0: 0.8, y1: 2.6, type: "fenetre", nx: 2, ny: 2 },
    { i: 2, u: 2, l: 1.1, y0: 0.9, y1: 2.5, type: "fenetre" }, { i: 2, u: -2, l: 1.1, y0: 0.9, y1: 2.5, type: "fenetre" },
    { i: 3, u: 3, l: 1.8, y0: 0.02, y1: 2.4, type: "porte", vantaux: 2 }, { i: 4, u: 0, l: 1, y0: 1.2, y1: 2.5, type: "fenetre" },
  ];
  A.volume({ contour, h: 5.2, hauts: { 0: haut0, 1: haut1 }, ouvertures: ouv, base: 0.4 });
  corniche(c, 1, haut1);
  corniche(c, 0, haut0, { consoles: false });
  // Derrière la fausse façade, un toit à deux pentes.
  const [x1, z1] = M(381, 465), [x2, z2] = M(483, 549);
  A.toit2p(x1, z1, x2, z2, "x", 5.2, 7, { d: 0.35 });
  const z0 = M(0, 430)[1], xa = M(399, 0)[0], xb = M(483, 0)[0];
  A.carreau([[xa, 5.3, z0], [xb, 5.3, z0], [xb, 5.3, z1], [xa, 5.3, z1]]);
  trottoir(c, 0);
  auventRue(c, [[399, 430], [430, 430], [483, 484], [483, 497]], [[399, 415], [455, 415], [499, 459], [499, 497]], 3.65, 3);
  A.panneau(surMur(contour, 1, -4, 0.1), surMur(contour, 1, 4, 0.1), 3.95, 5.5, "GENERAL STORE\nARMADILLO", { deuxFaces: false, fond: "#efdfb8", taille: 0.82 });
  const r = A.milieuMur(contour, 1);
  A.lanterne(r, 1.5, 2.8);
  A.lanterne(r, -1.5, 2.8);
  // Devant le magasin, tout ce qu'on y vend.
  const [x, z] = M(415, 423);
  A.tonneau(x, 0.2, z);
  A.tonneau(x + 0.9, 0.2, z + 0.2);
  A.caisse(x + 2.2, 0.2, z, 0.9, 0.3);
  A.caisse(x + 2.2, 1.1, z, 0.6, 0.7);
  A.banc(M(447, 427), M(462, 441), 0.2);
  c.hOcc = 7.4;
  return c;
}

function banque() {
  const c = chantier("banque", { texture: "briques", mur: "#ab5e40", clair: "#a97c4d", plancher: "#9a7043", sombre: "#54392a", toit: "#5f5048", base: "#c9b89c", basePierre: true, bois: "#6f4a2e", rampe: "#a97c4d" });
  const { A, contour } = c;
  // 0 la façade, 1 l'est, 2 le décroché, 3 l'est du fond, 4 le sud, 5 l'ouest.
  const L = longueur(contour, 0);
  const haut = doubleGradin(L, 5.5, 6, 6.6);
  const ouv = [
    { i: 0, u: 0, l: 1.7, y0: 0.22, y1: 3.2, type: "porte", vantaux: 2, vitree: true, couleur: "#6f4a2e", arche: true, montant: 0.18 },
    { i: 1, u: 1, l: 1, y0: 1, y1: 2.8, type: "fenetre", style: "barreaux", arche: false }, { i: 1, u: -3, l: 1, y0: 1, y1: 2.8, type: "fenetre", style: "barreaux" },
    { i: 5, u: 3, l: 1, y0: 1, y1: 2.8, type: "fenetre", style: "barreaux" }, { i: 5, u: -5, l: 1, y0: 1, y1: 2.8, type: "fenetre", style: "barreaux" },
    { i: 4, u: 0, l: 1.1, y0: 0.02, y1: 2.2, type: "porte" },
  ];
  for (const u of [-5.8, -3, 3, 5.8]) ouv.push({ i: 0, u, l: 1.9, y0: 0.95, y1: 3.55, type: "fenetre", arche: true });
  A.volume({ contour, h: 4.6, hauts: { 0: haut }, ouvertures: ouv, base: 0.75, sauter: [], poteaux: 0.18 });
  corniche(c, 0, haut, { h: 0.22, e: 0.3 });
  A.carreau(contour.map(([x, z]) => [x, 4.7, z]));
  trottoir(c, Math.PI / 2);
  auventRue(c, [[530, 430], [650, 430]], [[530, 415], [650, 415]], 3.85, 3.2, { tourne: true });
  // Le nom est peint à même la brique.
  A.panneau(surMur(contour, 0, -6, 0.05), surMur(contour, 0, 6, 0.05), 4.15, 5.05, "BANK OF ARMADILLO", { deuxFaces: false, fond: "#ab5e40", couleur: "#f0e6cf", cadre: false, taille: 0.82 });
  const r = A.milieuMur(contour, 0);
  A.lanterne(r, 1.45, 2.85);
  A.lanterne(r, -1.45, 2.85);
  const [x, z] = M(545, 423);
  A.chaise(x, 0.2, z, Math.PI);
  A.tonneau(x + 1.1, 0.2, z + 0.2);
  A.banc(M(620, 428), M(640, 428), 0.2);
  c.hOcc = 7;
  return c;
}

function maisonBleue() {
  const c = chantier("maisonS", { texture: "clins", mur: "#5f87a0", clair: "#efe3c6", plancher: "#9a7043", sombre: "#4b3f35", toit: "#6a5240", base: "#4f7087", bois: "#a1533a", volets: "#3f566a", rampe: "#efe3c6" });
  const { A, contour } = c;
  const L = longueur(contour, 0);
  const ouv = [
    { i: 0, u: -3.6, l: 1.3, y0: 0.22, y1: 2.6, type: "porte", vitree: true, couleur: "#a1533a" }, { i: 0, u: 0, l: 1.5, y0: 0.9, y1: 2.5, type: "fenetre", nx: 1, ny: 2 }, { i: 0, u: 3.6, l: 1.5, y0: 0.9, y1: 2.5, type: "fenetre", nx: 1, ny: 2, style: "rideaux" },
    { i: 0, u: -3.6, l: 1, y0: 3.75, y1: 5.2, type: "fenetre", style: "volets" }, { i: 0, u: 0, l: 1.2, y0: 3.72, y1: 5.8, type: "porte", vitree: true, couleur: "#a1533a" }, { i: 0, u: 3.6, l: 1, y0: 3.75, y1: 5.2, type: "fenetre", style: "volets" },
    { i: 2, u: 0, l: 1.1, y0: 0.02, y1: 2.2, type: "porte" },
  ];
  for (const i of [1, 3]) for (const u of [-4, 0, 4]) { ouv.push({ i, u, l: 0.85, y0: 1.2, y1: 2.5, type: "fenetre" }); ouv.push({ i, u, l: 0.85, y0: 4, y1: 5.2, type: "fenetre" }); }
  A.volume({ contour, h: 6, ouvertures: ouv, ceinture: [3.3, 3.44], base: 0.36, frise: [5.8, 5.98] });
  toit(c, "x", 6, 8.1);
  trottoir(c, Math.PI / 2);
  // Le balcon et son appentis de tuiles, sur des poteaux tournés.
  const { auvent, ma, b } = c;
  const [x1, z0] = M(663, 430), [x2, z1] = M(749, 416);
  A.plancher([[x1, z1], [x2, z1], [x2, z0], [x1, z0]], 3.42, 3.56, 0, ma.plancher, auvent, ma.encre);
  A.garde([x2, z1 + 0.05], [x1, z1 + 0.05], 3.56, { mats: ma, parent: auvent, h: 1, pas: 0.26, sans: 0.1 });
  A.garde([x1, z1 + 0.05], [x1, z0 - 0.05], 3.56, { mats: ma, parent: auvent, h: 1, pas: 0.26, sans: 0.1 });
  A.garde([x2, z0 - 0.05], [x2, z1 + 0.05], 3.56, { mats: ma, parent: auvent, h: 1, pas: 0.26, sans: 0.1 });
  A.auvent([[x1, z0], [x2, z0]], [[x1, z1 - 0.1], [x2, z1 - 0.1]], 6, 5.3, { parent: auvent, mats: ma });
  for (const [px, py] of b.poteaux) {
    const [x, z] = M(px, py);
    A.series(geoPoteauPorche(), [[x, 0.2, z, 3.26 / 3.57], [x, 3.56, z, 1.75 / 3.57]], A.m.clair, A.m.encre);
  }
  c.polyAuvent = b.porche;
  c.hAuvent = 6.2;
  A.panneau(surMur(contour, 0, -5.3, 0.1), surMur(contour, 0, -1.3, 0.1), 2.85, 3.28, "ROOMS", { deuxFaces: false, fond: "#efe3c6", taille: 0.72 });
  A.tuyau(x1 + 2.5, z0 + 12, 7, 8.8);
  A.chaise(M(735, 423)[0], 0.2, M(735, 423)[1], Math.PI);
  c.hOcc = 8.3;
  return c;
}

// ---------------------------------------------------------------------------------------- à l'est de la grande rue
function maisonEst(id, couleurs, nom, hauteur) {
  const c = chantier(id, couleurs);
  const { A, contour, b } = c;
  const L = longueur(contour, 3);
  const deux = hauteur > 5;
  const hauteurs = deux ? [1.2, 2.5, 3.95, 5.2] : [1.05, 2.45];
  const ouv = [
    { i: 3, u: -1.4, l: 1.15, y0: 0.22, y1: 2.55, type: "porte", vitree: true },
    { i: 3, u: 1.6, l: 1.3, y0: 0.9, y1: 2.45, type: "fenetre", style: "rideaux" },
    { i: 1, u: 0, l: 1, y0: 0.02, y1: 2.2, type: "porte" },
  ];
  if (deux) for (const u of [-1.8, 1.8]) ouv.push({ i: 3, u, l: 0.95, y0: 3.9, y1: 5.2, type: "fenetre", style: "volets" });
  for (const i of [0, 2]) for (const u of [-3.4, 0.2, 3.4]) {
    ouv.push({ i, u, l: 0.85, y0: hauteurs[0], y1: hauteurs[1], type: "fenetre" });
    if (deux) ouv.push({ i, u, l: 0.85, y0: hauteurs[2], y1: hauteurs[3], type: "fenetre" });
  }
  // Le pignon regarde la rue : le mur de façade monte en pointe.
  A.volume({ contour, h: hauteur, ouvertures: ouv, base: 0.36, ceinture: deux ? [3.3, 3.44] : null });
  toit(c, "x", hauteur, hauteur + 2);
  trottoir(c, 0);
  const [[ax, ay], , [bx, by], [dx, dy]] = b.porche;
  const yb = b.porche.map((p) => p[1]);
  const y1 = Math.min(...yb), y2 = Math.max(...yb);
  const xf = Math.max(...b.porche.map((p) => p[0])), xo = Math.min(...b.porche.map((p) => p[0]));
  auventRue(c, [[xf, y2], [xf, y1]], [[xo, y2], [xo, y1]], 3.45, 2.9);
  A.panneau(surMur(contour, 3, -2.2, 0.08), surMur(contour, 3, 2.2, 0.08), 3.1, 3.42, nom, { deuxFaces: false, fond: couleurs.clair, taille: 0.7 });
  void ax; void ay; void bx; void by; void dx; void dy;
  void L;
  A.tuyau(c.bbox[2] - 3, c.bbox[1] + 1.5, hauteur + 0.5, hauteur + 2.6);
  c.hOcc = hauteur + 2.2;
  return c;
}

// ---------------------------------------------------------------------------------------- la gare
function gare() {
  const c = chantier("gare", { texture: "clins", mur: "#6f8795", clair: "#d8c8a4", plancher: "#b5793f", sombre: "#4a3a2c", toit: "#6a5240", base: "#58636c", bois: "#9c3f2e", rampe: "#d8c8a4", volets: "#465a68" });
  const { A, contour, b, groupe } = c;
  // 0 le nord, 1 le décroché est, 2 le retour, 3 la façade sur la ville, 4 le sud, 5 l'ouest sur les rails.
  const L3 = longueur(contour, 3);
  const haut = creneaux(L3, 5.8, 6.5);
  const ouv = [
    { i: 3, u: 0, l: 2.3, y0: 0.46, y1: 3.1, type: "porte", vantaux: 2, couleur: "#3a2c20", montant: 0.2 },
    { i: 3, u: -4.6, l: 1.2, y0: 1.2, y1: 2.9, type: "fenetre" }, { i: 3, u: 4.6, l: 1.2, y0: 1.2, y1: 2.9, type: "fenetre" },
    { i: 3, u: -2.5, l: 0.9, y0: 1.2, y1: 2.9, type: "fenetre" }, { i: 3, u: 2.5, l: 0.9, y0: 1.2, y1: 2.9, type: "fenetre" },
    { i: 5, u: 3.3, l: 1.3, y0: 0.46, y1: 2.8, type: "porte", vitree: true, couleur: "#9c3f2e" }, { i: 5, u: -3.2, l: 1.1, y0: 1.1, y1: 2.7, type: "fenetre", style: "volets" }, { i: 5, u: 0, l: 1.1, y0: 1.1, y1: 2.7, type: "fenetre", style: "volets" },
    { i: 4, u: -1.6, l: 1.1, y0: 1.1, y1: 2.7, type: "fenetre" }, { i: 4, u: 1.6, l: 1.1, y0: 1.1, y1: 2.7, type: "fenetre" },
    { i: 0, u: 0, l: 1.1, y0: 1.1, y1: 2.7, type: "fenetre" },
  ];
  A.volume({ contour, h: 4.2, hauts: { 3: haut }, ouvertures: ouv, base: 0.75 });
  corniche(c, 3, haut.slice(0, 2).concat(haut.slice(-2)).length ? [[-L3 / 2, 5.8], [L3 / 2, 5.8]] : haut, { consoles: true });
  const [x1, z1] = M(115, 248), [x2, z2] = M(168, 350);
  A.toit2p(x1, z1, x2, z2, "z", 4.2, 6.4, { d: 0.6 });
  // L'aile nord, plus basse.
  const [xa, za] = M(115, 232);
  A.toit2p(xa, za, M(150, 0)[0], z1, "x", 4.2, 5.4, { d: 0.4, pignons: true });
  // Le quai : les grandes planches orange, sur leurs piles de pierre.
  const quai = C(b.porche);
  A.plancher(quai, 0.04, b.deckH, 0);
  const pile = A.uni("#8f8378");
  const piles = [];
  for (const [px, py] of [[83, 200], [83, 240], [83, 280], [83, 320], [83, 360], [83, 400], [83, 414], [150, 200], [183, 249], [183, 285], [183, 335], [183, 375], [183, 414], [117, 414], [150, 414], [117, 200]]) piles.push(M(px, py));
  for (const [x, z] of piles) A.boite(0.42, 0.34, 0.42, pile, groupe, A.m.encre, 0.012).position.set(x, 0.16, z);
  // Le bord du quai, côté rails.
  A.entre(M(83, 200), M(83, 414), 0.3, 0.16, 0.1, A.m.sombre);
  A.entre(M(183, 249), M(183, 299), 0.3, 0.16, 0.1, A.m.sombre);
  A.entre(M(183, 316), M(183, 414), 0.3, 0.16, 0.1, A.m.sombre);
  A.marches(b.marches.map((s) => ({ poly: C(s.poly), h: s.h })), Math.PI / 2);
  // L'auvent sur la ville, à lattes, avec ses jambes de force.
  auventRue(c, [[168, 350], [168, 248]], [[183, 350], [183, 248]], 3.75, 3.2, { style: "lattes" });
  // L'auvent côté rails, à tuiles, sur des poteaux.
  const [xr1, zr1] = M(115, 258), [xr2, zr2] = M(115, 340);
  const [xq] = M(92, 0);
  A.auvent([[xr1, zr2], [xr1, zr1]], [[xq, zr2], [xq, zr1]], 4, 3.2, { parent: c.auvent, mats: c.ma });
  for (const py of [258, 285, 313, 340]) A.poteau(xq, M(0, py)[1], b.deckH, 3.1, { jambes: [[1, 0]], l: 0.2 });
  // Les enseignes : la grande sur le fronton, celle du télégraphe, le nom de la gare sur le toit.
  A.panneau(surMur(contour, 3, -5.8, 0.1), surMur(contour, 3, 5.8, 0.1), 4.4, 5.25, "SOUTHWESTERN RAILROAD COMPANY", { deuxFaces: false, fond: "#2f3a33", couleur: "#ecdcb0", taille: 0.56 });
  A.panneau(surMur(contour, 5, 1.4, 0.08), surMur(contour, 5, 4.9, 0.08), 3.2, 3.68, "TELEGRAPH", { deuxFaces: false, fond: "#e4d6b4", taille: 0.7 });
  const [xn, zn1] = M(141, 262), [, zn2] = M(141, 336);
  A.panneau([xn, zn1], [xn, zn2], 6.75, 7.9, "ARMADILLO STATION", { fond: "#e4d6b4", taille: 0.64, sous: 5.5 });
  // Ce qui attend le train.
  const [q1, q2] = M(104, 300);
  A.caisse(q1, b.deckH, q2, 1, 0.1);
  A.caisse(q1 + 1.15, b.deckH, q2 + 0.1, 0.8, 0.4);
  A.caisse(q1 + 0.2, b.deckH + 1, q2, 0.6, 0.7);
  for (const [dx, dz] of [[0, 3], [0.8, 3.3], [-0.1, 4.1]]) A.tonneau(q1 + dx, b.deckH, q2 + dz);
  // Les bidons de lait, et une malle.
  const bidon = new THREE.CylinderGeometry(0.16, 0.2, 0.55, 10);
  for (const [dx, dz] of [[1.8, -3], [2.2, -3.2], [2.1, -2.7], [1.7, -2.5]]) {
    const b2 = new THREE.Mesh(bidon, A.uni("#a8acae"));
    b2.position.set(q1 + dx, b.deckH + 0.28, q2 + dz);
    b2.castShadow = true;
    A.m.encre && groupe.add(b2);
  }
  const malle = A.boite(1, 0.55, 0.58, A.bois("#6e3f2a", { nb: 3 }), groupe);
  malle.position.set(M(176, 395)[0], b.deckH + 0.28, M(176, 395)[1]);
  malle.rotation.y = 0.3;
  A.tonneau(M(176, 405)[0], b.deckH, M(176, 405)[1]);
  A.banc(M(170, 356), M(170, 372), b.deckH);
  A.banc(M(118, 345), M(118, 330), b.deckH);
  const r = A.milieuMur(contour, 3);
  A.lanterne(r, -1.6, 3.05);
  A.lanterne(r, 1.6, 3.05);
  const r5 = A.milieuMur(contour, 5);
  A.lanterne(r5, 2.2, 2.9);
  A.tuyau(x1 + 2, z1 + 3, 5.2, 7.2);
  c.hOcc = 8;
  return c;
}

// ---------------------------------------------------------------------------------------- le docteur
function docteur() {
  const c = chantier("dispensaire", { texture: "debout", mur: "#5d7a4f", clair: "#c9a976", plancher: "#a0733f", sombre: "#4a3a2c", toit: "#70533f", base: "#6f5234", bois: "#c9b889", rampe: "#c9a976" });
  const { A, contour, b, groupe } = c;
  // 0 le nord, 1 la façade à l'est, 2 le sud, 3 l'ouest.
  const L = longueur(contour, 1);
  const haut = gradins(L, 5.4, 6, 0.5);
  const ouv = [
    { i: 1, u: 0, l: 1.3, y0: 0.62, y1: 3, type: "porte", vitree: true, couleur: "#c9b889" },
    { i: 1, u: -3.4, l: 1.3, y0: 1.3, y1: 2.9, type: "fenetre", style: "rideaux" }, { i: 1, u: 3.4, l: 1.3, y0: 1.3, y1: 2.9, type: "fenetre", style: "rideaux" },
    { i: 0, u: -3, l: 1, y0: 1.4, y1: 2.8, type: "fenetre" }, { i: 0, u: 3, l: 1, y0: 1.4, y1: 2.8, type: "fenetre" },
    { i: 3, u: 0, l: 1, y0: 0.2, y1: 2.3, type: "porte" },
  ];
  A.volume({ contour, h: 4.2, hauts: { 1: haut }, ouvertures: ouv, base: 0.6 });
  corniche(c, 1, haut);
  toit(c, "x", 4.2, 5.2);
  // Le plancher haut, sa jupe de bois, ses marches au milieu.
  trottoir(c, 0);
  const [xp1, zp1] = M(188, 436), [, zp2] = M(188, 520);
  const [, za] = M(0, 466), [, zb] = M(0, 490);
  A.entre([xp1, zp1], [xp1, za], 0, 0.58, 0.06, A.bois("#6f5234", { debout: true, nb: 9 }));
  A.entre([xp1, zb], [xp1, zp2], 0, 0.58, 0.06, A.bois("#6f5234", { debout: true, nb: 9 }));
  A.marches(b.marches.map((s) => ({ poly: C(s.poly), h: s.h })), Math.PI / 2);
  auventRue(c, [[168, 520], [168, 436]], [[188, 520], [188, 436]], 3.95, 3.35);
  // Les enseignes : le grand DOCTOR, la plaque à côté de la porte, le caducée pendu à sa potence.
  A.panneau(surMur(contour, 1, -2.9, 0.1), surMur(contour, 1, 2.9, 0.1), 4.1, 5.15, "DOCTOR", { deuxFaces: false, fond: "#efe3c6", taille: 0.74 });
  A.panneau(surMur(contour, 1, -1.5, 0.05), surMur(contour, 1, -0.82, 0.05), 1.55, 2.25, "E.J.\nPAULSON\nDOCTOR", { deuxFaces: false, fond: "#efe3c6", taille: 0.62 });
  // La potence en fer, au bout du plancher.
  const [px, pz] = M(186.5, 464.7);
  const fer = A.uni("#3a3a3e");
  A.poutre([px, 3, pz], [px + 1.1, 3, pz], 0.05, 0.05, fer);
  A.poutre([px, 2.3, pz], [px + 0.8, 3, pz], 0.04, 0.04, fer);
  A.panneau([px + 0.2, pz], [px + 1.1, pz], 2.1, 2.9, "+", {
    fond: "#efe3c6", couleur: "#2f6b57", taille: 0.1,
    deco: (g, l, h) => {
      g.strokeStyle = "#2f6b57";
      g.lineWidth = l * 0.03;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(l / 2, h * 0.14);
      g.lineTo(l / 2, h * 0.88);
      g.stroke();
      g.lineWidth = l * 0.02;
      g.beginPath();
      for (let k = 0; k <= 60; k += 1) {
        const t = k / 60;
        const x = l / 2 + Math.sin(t * Math.PI * 5) * l * 0.13, y = h * 0.24 + t * h * 0.58;
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.stroke();
      g.fillStyle = "#2f6b57";
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(l / 2, h * 0.2);
        g.quadraticCurveTo(l / 2 + s * l * 0.22, h * 0.08, l / 2 + s * l * 0.32, h * 0.24);
        g.quadraticCurveTo(l / 2 + s * l * 0.16, h * 0.22, l / 2, h * 0.27);
        g.fill();
      }
    },
  });
  const r = A.milieuMur(contour, 1);
  A.lanterne(r, 0.95, 3.05);
  A.banc(M(170, 442), M(170, 458), b.deckH);
  A.banc(M(170, 496), M(170, 512), b.deckH);
  A.tuyau(c.bbox[0] + 3.5, c.bbox[1] + 3, 5, 6.4);
  void groupe;
  c.hOcc = 6.6;
  return c;
}

function annexe() {
  const c = chantier("annexe", { texture: "planches", mur: "#b98f5c", clair: "#8a6a44", plancher: "#8b6239", sombre: "#54392a", toit: "#a55a35", base: "#7e5a38", bois: "#6f5234" });
  const { A, contour } = c;
  const ouv = [{ i: 1, u: 0, l: 1, y0: 0.02, y1: 2.2, type: "porte" }, { i: 2, u: 2.5, l: 0.9, y0: 1.2, y1: 2.3, type: "fenetre" }, { i: 2, u: -2.5, l: 0.9, y0: 1.2, y1: 2.3, type: "fenetre" }];
  A.volume({ contour, h: 3.2, ouvertures: ouv, base: 0.36 });
  toit(c, "x", 3.2, 4.3);
  c.hOcc = 4.5;
  return c;
}

// ---------------------------------------------------------------------------------------- la forge et la cabane
function forge() {
  const c = chantier("forgeAbri", { texture: "planches", mur: "#54392c", clair: "#8a6a44", plancher: "#7e5a38", sombre: "#332318", toit: "#5e4a3e", base: "#47301f", bois: "#3f2a1e" });
  const { A, contour, groupe } = c;
  // L'abri : ouvert au sud, adossé au grand mur.
  const [x1, z1] = M(252, 83), [x2, z2] = M(312, 98);
  A.carreau([[x1 - 0.2, 3.5, z1 - 0.2], [x2 + 0.2, 3.5, z1 - 0.2], [x2 + 0.2, 3, z2 + 0.2], [x1 - 0.2, 3, z2 + 0.2]]);
  for (const x of [x1, (x1 + x2) / 2, x2]) A.poteau(x, z2, 0, 3, { jambes: [[0, -1]], l: 0.22 });
  for (const x of [x1, x2]) A.boite(0.1, 3, z2 - z1, A.m.mur, groupe).position.set(x, 1.5, (z1 + z2) / 2);
  A.boite(x2 - x1, 3.2, 0.1, A.m.mur, groupe).position.set((x1 + x2) / 2, 1.6, z1);
  // L'enclume sur son billot, le foyer de briques et son tuyau, le baquet.
  const [ax, az] = M(272, 92);
  const billot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.65, 10), A.bois("#6f4a2e", { debout: true, nb: 7 }));
  billot.position.set(ax, 0.33, az);
  billot.castShadow = true;
  groupe.add(billot);
  const fer = A.uni("#3a3a3e");
  A.boite(0.56, 0.22, 0.2, fer, groupe).position.set(ax, 0.76, az);
  A.boite(0.28, 0.14, 0.14, fer, groupe, null).position.set(ax + 0.28, 0.82, az);
  A.boite(1.4, 1, 1.1, A.uni("#8c5a44"), groupe).position.set(x1 + 1.3, 0.5, z1 + 0.8);
  A.tuyau(x1 + 1.3, z1 + 0.8, 1, 4.6);
  A.tonneau(x2 - 1, 0, z2 - 0.6);
  A.tonneau(x2 - 1.8, 0, z2 - 0.5);
  void contour;
  c.hOcc = 3.6;
  return c;
}

function cabane() {
  const c = chantier("cabane", { texture: "planches", mur: "#8e4a36", clair: "#c9a976", plancher: "#8b6239", sombre: "#4a3a2c", toit: "#5e4a3e", base: "#6d4a30", bois: "#6f5234" });
  const { A, contour } = c;
  A.volume({ contour, h: 2.6, base: 0, ouvertures: [{ i: 2, u: 0, l: 0.9, y0: 0.02, y1: 2, type: "porte" }, { i: 1, u: 0, l: 0.7, y0: 1.1, y1: 1.9, type: "fenetre" }] });
  toit(c, "x", 2.6, 3.7);
  c.hOcc = 3.7;
  return c;
}

/* Tous les bâtiments, chacun avec ce qu'il faut pour s'effacer. */
export function batiments() {
  void BROUILLE;
  return [
    hotel(), armurier(), barbier(), poste(), pompesFunebres(), remise(), bâtimentC(), magasin(), banque(), maisonBleue(),
    maisonEst("maisonE1", { texture: "clins", mur: "#7c3a2e", clair: "#d9c294", plancher: "#9a7043", sombre: "#4b3026", toit: "#5f5048", base: "#5e2c22", bois: "#3f4f58", volets: "#3a2c26", rampe: "#d9c294" }, "ASSAY OFFICE", 5.8),
    maisonEst("maisonE2", { texture: "clins", mur: "#8f877b", clair: "#e0d3b2", plancher: "#9a7043", sombre: "#4b4036", toit: "#6a5240", base: "#6f675c", bois: "#7a4a30", rampe: "#e0d3b2" }, "LAND OFFICE", 4.2),
    gare(), docteur(), annexe(), forge(), cabane(),
  ];
}
