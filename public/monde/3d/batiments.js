/* Armadillo en 3D — tous les bâtiments de la ville, sauf ceux mesurés sur le vrai (saloon.js, sherif.js). Ils sont retapés d'après des images du jeu et des dessins du Kafmonde :
   les proportions sont à l'œil, les emplacements sont ceux du plan. Tout se fait en mètres du monde : un bâtiment est un contour du plan élevé, avec ses murs numérotés (0 le premier côté du contour),
   et sur un mur, u est la distance au milieu, vers la droite de qui le regarde de dehors. La ville est tenue : rien n'y est en ruine, simplement patiné par le vent et le soleil. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import { atelier, geoPoteauPorche, geoPommeau, geoBarreau, MONDE } from "./pieces.js";
import { Fabrique } from "./fabrique.js";
import * as K from "./kit.js";

const M = P.versMonde;
const C = (poly) => poly.map(([x, y]) => M(x, y));
const parId = Object.fromEntries(P.BATIMENTS.map((b) => [b.id, b]));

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

/* Les poteaux d'angle d'un volume, arrêtés sous le toit. Ceux de A.volume montent 8 cm plus haut que le mur : là où le toit déborde
   au-dessus de l'angle, comme à la gare, leur bout carré sortait des bardeaux. Les mêmes angles que A.volume, ceux des murs qu'il saute en moins. */
function angles(A, contour, h, sauter = [], l = 0.2) {
  contour.forEach(([x, z], i) => {
    if (sauter.includes(i)) return;
    A.boite(l, h - 0.06, l, A.m.clair).position.set(x, (h - 0.06) / 2, z);
  });
}

/* Des marches pleines, posées sur le sable : chacune est un bloc de bois du sol à son dessus, comme le prisme qui porte le perso
   (plan.js, solides) ; posées en dalles à leur hauteur, elles flottaient. Elles suivent les contours et les hauteurs du plan. */
function marchesPleines(A, liste, dir) {
  for (const s of liste) A.plancher(C(s.poly), -0.05, s.h, dir);
}

/* Une ferme d'auvent à lattes, sur un poteau : un chevron porteur du haut du poteau jusqu'au mur, juste sous les lattes, et la jambe
   de force qui le soutient. Les lattes vont de yHaut (au mur, en xMur) à yBord (au bord, en xBord) ; la jambe finit dans le chevron,
   pas dans le vide sous les lattes. */
function ferme(A, x, z, xMur, xBord, yHaut, yBord, mats, parent) {
  const ligne = (xx) => yBord + ((yHaut - yBord) * (xx - xBord)) / (xMur - xBord);
  const s = Math.sign(xMur - x);
  A.poutre([x, ligne(x) - 0.13, z], [xMur, ligne(xMur) - 0.13, z], 0.2, 0.12, mats.clair, parent, mats.encre);
  A.poutre([x, yBord - 0.95, z], [x + s * 0.9, ligne(x + s * 0.9) - 0.2, z], 0.17, 0.13, mats.clair, parent, mats.encre);
}

/* Ce qui fait qu'un mur a vécu : des planches rajoutées, des affiches, un outil posé là, un clou et son fer à cheval. Tiré au sort, toujours le même, et jamais devant une ouverture. */
const AFFICHES = [];
function affiche(n) {
  if (AFFICHES[n]) return AFFICHES[n];
  const contenus = [
    ["WANTED", "DEAD OR ALIVE", "$500"], ["REWARD", "FOR THE CAPTURE OF", "$100"], ["GRAND BALL", "SATURDAY", "AT THE SALOON"], ["CATTLE AUCTION", "ARMADILLO", "SEPT. 12"],
    ["S.W.R.R.", "TIMETABLE", "EAST - WEST"], ["DR. BROWN'S", "SNAKE OIL", "CURES ALL"], ["LAND SALE", "CHOLLA SPRINGS", "ASK WITHIN"],
  ];
  const [a, b, c2] = contenus[n % contenus.length];
  const t = K.peinture(256, 360, (g, w, h) => {
    g.fillStyle = "#e0cfa2";
    g.fillRect(0, 0, w, h);
    let s = n * 91 + 17;
    const q = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 90; i += 1) {
      g.fillStyle = q() > 0.5 ? "rgba(120, 84, 44, 0.09)" : "rgba(255, 245, 215, 0.12)";
      g.fillRect(q() * w, q() * h, 8 + q() * 50, 2 + q() * 18);
    }
    g.fillStyle = "#2a1a10";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ajuste = (txt, taille, y) => { g.font = `700 ${taille}px ${K.POLICE}`; g.fillText(txt, w / 2, y, w - 26); };
    ajuste(a, 58, 56);
    g.fillRect(24, 92, w - 48, 4);
    ajuste(b, 26, 124);
    // Le portrait, ou le dessin, en hachures.
    g.strokeStyle = "#3a2616";
    g.lineWidth = 3;
    g.strokeRect(62, 150, w - 124, 118);
    for (let i = 0; i < 26; i += 1) { g.beginPath(); const x = 66 + q() * (w - 136); g.moveTo(x, 154 + q() * 30); g.lineTo(x + 8 - q() * 16, 264 - q() * 30); g.stroke(); }
    ajuste(c2, 42, 312);
    g.strokeStyle = "rgba(42, 26, 16, 0.75)";
    g.lineWidth = 7;
    g.strokeRect(5, 5, w - 10, h - 10);
  });
  return (AFFICHES[n] = K.toon("#ffffff", { garde: 1, pied: 0, map: t }));
}
function patiner(c, graine = 1) {
  const { A } = c;
  const { m, boite, poutre } = A;
  let s = graine * 2971 + 113;
  const q = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const reprises = [A.bois("#8d6b45", { nb: 2 }), A.bois("#a58357", { nb: 2 }), A.bois("#6d5238", { nb: 2 })];
  const fer = A.uni("#35302c");
  for (const v of A.volumes) {
    v.contour.forEach((a, i) => {
      // c.nets : les murs qu'on laisse comme le dessin les montre, sans reprise ni affiche (la façade du dispensaire).
      if (v.sauter?.includes(i) || c.nets?.includes(i)) return;
      const r = A.milieuMur(v.contour, i, v.parent);
      const L = r.userData.L;
      if (L < 2.5) return;
      const hMur = Array.isArray(v.hauts?.[i]) ? Math.min(...v.hauts[i].map((p) => p[1])) : (v.hauts?.[i] ?? v.h);
      const libre = (u, l, y0, y1) => Math.abs(u) + l / 2 < L / 2 - 0.15 && (v.parMur[i] || []).every((t) => Math.abs(u - t.u) > t.l / 2 + l / 2 + 0.22 || y1 < t.y0 - 0.1 || y0 > t.y1 + 0.28);
      // Des planches clouées par-dessus : une réparation, jamais tout à fait droite.
      const nb = Math.round(L / 3.4 * (0.5 + q()));
      for (let k = 0; k < nb; k += 1) {
        const u = (q() - 0.5) * L, l = 0.8 + q() * 1.5, y = q() < 0.6 ? 0.55 + q() * 0.9 : hMur - 0.5 - q() * 0.9;
        const nbP = 2 + Math.floor(q() * 2);
        if (!libre(u, l, y - 0.1, y + nbP * 0.23)) continue;
        for (let p = 0; p < nbP; p += 1) {
          const pl = boite(l + (q() - 0.5) * 0.25, 0.2, 0.035, reprises[Math.floor(q() * 3)], r, null);
          pl.position.set(u + (q() - 0.5) * 0.12, y + p * 0.22, 0.05);
          pl.rotation.z = (q() - 0.5) * 0.05;
        }
      }
      // Les affiches, à hauteur d'homme.
      if (q() < 0.42) {
        const u = (q() - 0.5) * L * 0.8, y = 1.05 + q() * 0.3;
        if (libre(u, 0.55, y, y + 0.72)) {
          const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), affiche(Math.floor(q() * 7)));
          f.position.set(u, y + 0.35, 0.07);
          f.rotation.z = (q() - 0.5) * 0.08;
          r.add(f);
        }
      }
      // Une planche ou une pelle posée contre le mur, un fer à cheval.
      if (q() < 0.26) {
        const u = (q() - 0.5) * L * 0.85;
        if (libre(u, 0.5, 0, 2)) {
          const h0 = 1.7 + q() * 0.7;
          if (q() < 0.5) {
            poutre([u, h0, 0.05], [u + 0.1, 0.02, 0.62], 0.05, 0.05, m.sombre, r, null);
            boite(0.24, 0.3, 0.03, fer, r, null).position.set(u + 0.1, 0.15, 0.62);
          } else {
            poutre([u, h0, 0.05], [u + 0.06, 0.02, 0.5], 0.03, 0.22, reprises[Math.floor(q() * 3)], r, null);
          }
        }
      }
      if (q() < 0.2) {
        const u = (q() - 0.5) * L * 0.85, y = 1.7 + q() * 0.6;
        if (libre(u, 0.24, y, y + 0.3)) {
          const ferC = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 5, 14, Math.PI * 1.45), fer);
          ferC.position.set(u, y, 0.03);
          ferC.rotation.z = -0.65;
          r.add(ferC);
        }
      }
    });
  }
}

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
      A.series(geoPoteauPorche(), [[x, b.deckH, z, hauteur / 3.57]], ma.clair, ma.encre, auvent);
    } else {
      // Les jambes de force partent vers les voisins, le long du bord.
      const js = [];
      if (jambes) {
        const voisins = (b.poteaux || []).map(([qx, qy]) => M(qx, qy)).filter(([qx, qz]) => qx !== x || qz !== z);
        const proches = voisins.sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z)).slice(0, 2);
        for (const [qx, qz] of proches) js.push([qx - x, qz - z]);
      }
      A.poteau(x, z, b.deckH, yOut - 0.1, { l: 0.2, jambes: js, pierre: b.deckH > 0.3, mats: ma, parent: auvent });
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
  toit(c, "z", 6.2, 8.1, { coupe: "b2" });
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
    A.series(geoPoteauPorche(), [[x, 0.2, z, 3.2 / 3.57]], ma.clair, ma.encre, auvent);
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
  toit(c, "z", 6, 7.4, { coupe: "b2" });
  trottoir(c, Math.PI / 2);
  A.panneau(surMur(contour, 2, -1.9, 0.08), surMur(contour, 2, 1.9, 0.08), 2.9, 3.28, "GUNSMITH", { deuxFaces: false, fond: "#463c54", couleur: "#efe6d2", taille: 0.72 });
  const r = A.milieuMur(contour, 2);
  A.lanterne(r, 0.95, 2.6);
  c.hOcc = 8;
  return c;
}

/* L'enseigne du barbier : le cylindre de verre rayé, ses deux chapeaux de laiton, la boule au-dessus, tenu par deux potences de fer
   vissées sur la face côté rue du premier poteau du porche (px, pz : le milieu du poteau, de 20 cm). Posé à 54 cm du mur, sans rien
   pour le tenir, il flottait devant la fenêtre. Les rayures font l'hélice, deux tours de motif par tour de verre : elles se raccordent. */
let raiesBarbier = null;
function enseigneBarbier(parent, px, pz) {
  const zA = pz + 0.1 + 0.17, y0 = 1.08, y1 = 2.32, rv = 0.085;
  raiesBarbier ??= K.peinture(256, 512, (g, W, H) => {
    // Une période du motif, en hauteur de verre : un tour (2π r) monte de deux périodes, à 45°.
    const tour = 2 * Math.PI * rv, periode = tour / 2, nb = (y1 - y0) / periode;
    g.fillStyle = "#f2ece0";
    g.fillRect(0, 0, W, H);
    // Phase = 2u + nb·v ; une bande, c'est phase entre a et b (modulo 1). En pixels, v vers le bas : x = (phase − nb·(1 − y/H))·W/2.
    const bande = (a, b, coul) => {
      g.fillStyle = coul;
      for (let k = -Math.ceil(nb) - 2; k <= 3; k += 1) {
        const X = (ph, y) => ((ph + k - nb * (1 - y / H)) * W) / 2;
        g.beginPath();
        g.moveTo(X(a, 0), 0); g.lineTo(X(b, 0), 0); g.lineTo(X(b, H), H); g.lineTo(X(a, H), H);
        g.closePath();
        g.fill();
      }
    };
    bande(0, 0.3, "#b8302a");
    bande(0.5, 0.8, "#2f4f86");
  });
  const verre = new THREE.Mesh(new THREE.CylinderGeometry(rv, rv, y1 - y0, 20, 1, true), K.toon("#ffffff", { map: raiesBarbier, rugueux: 0.06, garde: 1, pied: 0 }));
  verre.position.set(px, (y0 + y1) / 2, zA);
  verre.castShadow = true;
  // Le verre et ses chapeaux restent alignés : la fusion gauchit à part chaque pièce longue (kit.js), elle ne touche pas à ce qui est « peint ».
  verre.userData.peint = true;
  parent.add(verre);
  const F = new Fabrique(), LAITON = "#c9a24a", FER = "#2c2b2e";
  // Les chapeaux : ils recouvrent les bouts du verre.
  F.tour("laiton", [[0, y0 - 0.2], [0.03, y0 - 0.19], [0.05, y0 - 0.14], [0.075, y0 - 0.1, LAITON, true], [0.112, y0 - 0.07, LAITON, true], [0.112, y0 + 0.005, LAITON, true], [0, y0 + 0.005]], { x: px, z: zA, c: LAITON, segs: 18 });
  F.tour("laiton", [[0, y1 - 0.005], [0.112, y1 - 0.005, LAITON, true], [0.112, y1 + 0.07, LAITON, true], [0.1, y1 + 0.09, LAITON, true], [0.07, y1 + 0.15], [0.035, y1 + 0.2], [0.018, y1 + 0.22], [0, y1 + 0.225]], { x: px, z: zA, c: LAITON, segs: 18 });
  F.boule("laiton", 0.045, { x: px, y: y1 + 0.27, z: zA, c: LAITON, segs: 8 });
  // Les potences : une platine vissée au poteau, un bras jusqu'au collier du chapeau ; celle du haut a sa jambe de force.
  for (const [y, jambe] of [[y0 - 0.035, false], [y1 + 0.035, true]]) {
    F.boite("fer", 0.1, 0.2, 0.014, { x: px, y, z: pz + 0.107, c: FER, ch: 0.003 });
    F.boite("fer", 0.026, 0.03, zA - 0.1 - (pz + 0.1), { x: px, y, z: (pz + 0.11 + zA - 0.1) / 2, c: FER, ch: 0.004 });
    F.anneau("fer", 0.124, 0.106, 0.034, { axe: "y", x: px, y, z: zA, c: FER, segs: 18 });
    if (jambe) F.poutre("fer", [px, y - 0.26, pz + 0.11], [px, y - 0.012, zA - 0.11], 0.016, 0.016, { c: FER });
  }
  for (const m of F.finir().children.slice()) { m.userData.peint = true; parent.add(m); }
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
  toit(c, "z", 4.3, 5.7, { coupe: "b2" });
  trottoir(c, Math.PI / 2);
  auventRue(c, [[612, 283], [667, 283]], [[612, 298], [667, 298]], 3.6, 2.95);
  A.panneau(surMur(contour, 2, -1.8, 0.1), surMur(contour, 2, 1.8, 0.1), 3.08, 3.52, "BARBER", { deuxFaces: false, fond: "#d9c294", taille: 0.72 });
  enseigneBarbier(c.groupe, ...M(617, 296.5));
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
  toit(c, "z", 4, 5, { coupe: "b2" });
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
  toit(c, "z", 4.3, 5.8, { coupe: "b2" });
  trottoir(c, Math.PI / 2);
  auventRue(c, [[729, 283], [783, 283]], [[729, 299], [783, 299]], 3.6, 2.95);
  // L'enseigne, légèrement de travers comme sur le vrai.
  const s = A.panneau(surMur(contour, 2, -2.9, 0.1), surMur(contour, 2, 2.9, 0.1), 3.82, 4.95, "UNDERTAKER\nELDIN GRUBB", { deuxFaces: false, fond: "#e0cfa8", taille: 0.6 });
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
  A.panneau(surMur(contour, 4, -3, 0.1), surMur(contour, 4, 3, 0.1), 3.78, 4.72, "ARMADILLO\nFEED & SEED", { deuxFaces: false, fond: "#e5d3ac", taille: 0.6 });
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
  const [x1, z1] = M(381, 492), [x2, z2] = M(483, 549);
  A.toit2p(x1, z1, x2, z2, "x", 5.2, 6.9, { d: 0.3 });
  A.carreau(contour.map(([x, z]) => [x, 5.15, z]));
  trottoir(c, 0);
  auventRue(c, [[399, 430], [430, 430], [483, 484], [483, 497]], [[399, 415], [455, 415], [499, 459], [499, 497]], 3.65, 3);
  A.panneau(surMur(contour, 1, -4, 0.1), surMur(contour, 1, 4, 0.1), 3.95, 5.5, "H.R. PUTNAN'S\nGENERAL MERCHANDISE", { deuxFaces: false, fond: "#efdfb8", taille: 0.6 });
  const r = A.milieuMur(contour, 1);
  A.lanterne(r, 1.5, 2.8);
  A.lanterne(r, -1.5, 2.8);
  // Devant le magasin, tout ce qu'on y vend.
  const [x, z] = M(415, 423);
  A.tonneau(x, 0.2, z);
  A.tonneau(x + 0.9, 0.2, z + 0.2);
  A.caisse(x + 2.2, 0.2, z, 0.9, 0.3);
  A.caisse(x + 2.2, 1.1, z, 0.6, 0.7);
  A.banc(M(462, 441), M(447, 427), 0.2);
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
  // À 43 cm du mur : l'appui de la fenêtre en arc, juste derrière, traversait le dossier.
  A.banc(M(640, 426.8), M(620, 426.8), 0.2);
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
    A.series(geoPoteauPorche(), [[x, 0.2, z, 3.26 / 3.57], [x, 3.56, z, 1.75 / 3.57]], ma.clair, ma.encre, auvent);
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
    const yb = b.porche.map((p) => p[1]);
  const y1 = Math.min(...yb), y2 = Math.max(...yb);
  const xf = Math.max(...b.porche.map((p) => p[0])), xo = Math.min(...b.porche.map((p) => p[0]));
  auventRue(c, [[xf, y2], [xf, y1]], [[xo, y2], [xo, y1]], 3.45, 2.9);
  A.panneau(surMur(contour, 3, -2.2, 0.08), surMur(contour, 3, 2.2, 0.08), 3.1, 3.42, nom, { deuxFaces: false, fond: couleurs.clair, taille: 0.7 });
  A.tuyau(c.bbox[2] - 3, c.bbox[1] + 1.5, hauteur + 0.5, hauteur + 2.6);
  c.hOcc = hauteur + 2.2;
  return c;
}

// ---------------------------------------------------------------------------------------- la gare
/* Habiller l'intérieur d'un mur (repère r, +z dehors) : des bandes [y0, y1, matière, pas de la texture], découpées autour des trous. Le revêtement est à 32 cm dedans,
   tourné vers la pièce : assez loin pour que le mur, que K.fusionner tord un peu, ne le traverse jamais. */
const DEDANS = -0.32;
function revetir(r, L, trous, bandes) {
  const coupes = [...new Set([-L / 2, L / 2, ...trous.flatMap((t) => [t.u - t.l / 2, t.u + t.l / 2]).map((u) => Math.max(-L / 2, Math.min(L / 2, u)))])].sort((a, b) => a - b);
  for (const [ya, yb, matiere, pas] of bandes) {
    const pos = [], uv = [];
    for (let k = 1; k < coupes.length; k += 1) {
      const ua = coupes[k - 1], ub = coupes[k], um = (ua + ub) / 2;
      if (ub - ua < 0.01) continue;
      // Ce qui reste de la bande sur cette tranche, une fois ôtés les trous qui la traversent.
      let libres = [[ya, yb]];
      for (const t of trous) {
        if (Math.abs(um - t.u) > t.l / 2) continue;
        libres = libres.flatMap(([a, b]) => [[a, Math.min(b, t.y0)], [Math.max(a, t.y1), b]].filter(([c, d]) => d - c > 0.01));
      }
      for (const [a, b] of libres) {
        const A0 = [ua, a], B0 = [ub, a], C0 = [ub, b], D0 = [ua, b];
        for (const [x, y] of [A0, C0, B0, A0, D0, C0]) { pos.push(x, y, DEDANS); uv.push(-x / pas, y / pas); }
      }
    }
    if (!pos.length) continue;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, matiere);
    mesh.receiveShadow = true;
    r.add(mesh);
  }
}
// Les morceaux d'une ligne à la hauteur y, le long d'un mur, qui ne passent devant aucun trou.
const horsDesTrous = (L, trous, y) => {
  let libres = [[-L / 2, L / 2]];
  for (const t of trous) {
    if (y < t.y0 || y > t.y1) continue;
    libres = libres.flatMap(([a, b]) => [[a, Math.min(b, t.u - t.l / 2 - 0.2)], [Math.max(a, t.u + t.l / 2 + 0.2), b]].filter(([c, d]) => d - c > 0.05));
  }
  return libres;
};

/* La salle d'attente, telle qu'on la voit de dehors par ses deux portes ouvertes (intro de RDR1, quand John descend du train) : le papier peint
   à losanges au-dessus d'un lambris sombre, le plafond à solives, une roue de chariot pendue en lustre, les longs bancs à dossier contre les murs,
   le guichet au fond, et le crâne de longhorn sur sa plaque, au-dessus de la porte de la rue. On y entre par l'une ou l'autre porte : la pièce
   elle-même est dans interieurs-plan.js, et elle a la même disposition. */
function salleDAttente(c, hall, hHall, H, PERRON, PORTE_RUE, PORTE_QUAI, fenetres) {
  const { A, groupe } = c;
  const xs = hall.map((p) => p[0]), zs = hall.map((p) => p[1]);
  const x1 = Math.min(...xs) - DEDANS, x2 = Math.max(...xs) + DEDANS, z1 = Math.min(...zs) - DEDANS, z2 = Math.max(...zs) + DEDANS;
  const xm = (x1 + x2) / 2, zm = (z1 + z2) / 2;
  const sol = PERRON, plafond = hHall - 0.4, cimaise = sol + 1.05;
  const papierM = K.toon("#ffffff", { map: K.papierLosanges(), rugueux: 0.85, pied: 0 });
  const lambrisM = A.bois("#55361f", { debout: true, nb: 9 });
  const sombre = A.uni("#3d2616"), bois = A.uni("#4a2e1a"), fer = A.uni("#2c2926"), os = A.uni("#e2d6ba");
  const sol4 = [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
  // Le plancher, plus sombre que celui du quai ; le plafond de planches, et ses solives.
  A.plancher(sol4, sol - 0.12, sol, 0, A.bois("#6b4628", { nb: 5 }));
  A.plancher(sol4, plafond, plafond + 0.06, 0, A.uni("#5b3c23"), groupe, null);
  for (let z = z1 + 0.55; z < z2 - 0.2; z += 1.3) A.boite(x2 - x1, 0.2, 0.14, sombre, groupe, null).position.set(xm, plafond - 0.1, z);
  // Les murs, dedans : le lambris jusqu'à la cimaise, le papier au-dessus, autour des portes et des fenêtres.
  const ouvertures = [PORTE_RUE, PORTE_QUAI, ...fenetres];
  const reperes = [];
  for (let i = 0; i < 4; i += 1) {
    const r = A.milieuMur(hall, i);
    reperes.push(r);
    const L = r.userData.L + 2 * DEDANS, trous = ouvertures.filter((t) => t.i === i);
    revetir(r, L, trous, [[sol, cimaise, lambrisM, 2], [cimaise, plafond, papierM, 1]]);
    for (const [a, b] of horsDesTrous(L, trous, cimaise)) A.boite(b - a, 0.07, 0.05, sombre, r, null).position.set((a + b) / 2, cimaise, DEDANS - 0.02);
    for (const [a, b] of horsDesTrous(L, trous, sol + 0.08)) A.boite(b - a, 0.14, 0.04, sombre, r, null).position.set((a + b) / 2, sol + 0.07, DEDANS - 0.02);
    // L'embrasure des fenêtres, entre le mur et le revêtement.
    for (const t of trous) {
      if (t.type !== "fenetre") continue;
      const zc = (DEDANS - 0.12) / 2, ep = -DEDANS - 0.1;
      for (const s of [-1, 1]) A.boite(0.04, t.y1 - t.y0, ep, sombre, r, null).position.set(t.u + s * (t.l / 2 + 0.02), (t.y0 + t.y1) / 2, zc);
      for (const y of [t.y0 - 0.02, t.y1 + 0.02]) A.boite(t.l + 0.08, 0.04, ep, sombre, r, null).position.set(t.u, y, zc);
    }
  }
  // Les longs bancs à dossier : contre le mur de la rue et contre celui du quai, de part et d'autre des portes.
  // Ceux-ci ne sont qu'à voir : on s'assoit sur ceux de la pièce (interieurs-plan.js), pas au travers du mur.
  const sieges0 = MONDE.sieges.length;
  for (const [a, b] of [[zm + 1.75, zm + 5.6], [zm - 3.85, zm - 1.75]]) A.banc([x2 - 0.3, a], [x2 - 0.3, b], sol);
  for (const [a, b] of [[zm - 1.85, zm - 3.9], [zm + 5.6, zm + 1.85]]) A.banc([x1 + 0.3, a], [x1 + 0.3, b], sol);
  // Et une paire dos à dos, au milieu de la moitié sud.
  A.banc([xm - 0.3, zm + 2.7], [xm - 0.3, zm + 5.3], sol);
  A.banc([xm + 0.3, zm + 5.3], [xm + 0.3, zm + 2.7], sol);
  MONDE.sieges.splice(sieges0);
  // Le guichet, au fond, côté marchandises : un comptoir, sa grille, son écriteau.
  {
    const zg = z1 + 2.4, w = x2 - x1 - 1.6;
    A.boite(w, 1.08, 0.6, A.bois("#5e3b20", { debout: true, nb: 8 }), groupe).position.set(xm, sol + 0.54, zg);
    A.boite(w + 0.1, 0.07, 0.72, sombre, groupe).position.set(xm, sol + 1.11, zg);
    for (let k = 0; k <= 6; k += 1) A.boite(0.05, 1.3, 0.05, k % 3 ? fer : sombre, groupe, null).position.set(xm - w / 2 + (k * w) / 6, sol + 1.8, zg);
    A.boite(w, 0.08, 0.06, sombre, groupe, null).position.set(xm, sol + 2.47, zg);
    A.panneau([xm - 1.1, zg + 0.04], [xm + 1.1, zg + 0.04], sol + 2.55, sol + 2.95, "TICKETS", { deuxFaces: true, fond: "#e4d6b4", taille: 0.7 });
  }
  // La roue de chariot, pendue en lustre au-dessus du passage, ses bougies, ses chaînes.
  {
    const y = plafond - 1.15;
    const roue = new THREE.Group();
    roue.position.set(xm, y, zm);
    groupe.add(roue);
    const jante = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.05, 6, 28), bois);
    jante.rotation.x = Math.PI / 2;
    roue.add(jante);
    roue.add(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.18, 10), bois));
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * Math.PI * 2;
      const rayon = A.boite(0.64, 0.04, 0.04, bois, roue, null);
      rayon.position.set(Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4);
      rayon.rotation.y = -a;
    }
    for (let k = 0; k < 8; k += 1) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      A.boite(0.06, 0.17, 0.06, A.uni("#eee2c4"), roue, null).position.set(Math.cos(a) * 0.74, 0.13, Math.sin(a) * 0.74);
      A.boite(0.035, 0.06, 0.035, A.lampe, roue, null).position.set(Math.cos(a) * 0.74, 0.25, Math.sin(a) * 0.74);
    }
    for (let k = 0; k < 4; k += 1) {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      A.poutre([xm + Math.cos(a) * 0.7, y, zm + Math.sin(a) * 0.7], [xm, plafond - 0.02, zm], 0.022, 0.022, fer, groupe, null);
    }
    // La nuit, ses bougies éclairent la salle comme une lanterne : on la voit briller par les portes.
    MONDE.lanternes.push(new THREE.Vector3(xm, y + 0.2, zm));
  }
  // Le crâne de longhorn sur sa plaque, au-dessus et à gauche de la porte de la rue, quand on vient du quai.
  {
    const r = reperes[PORTE_RUE.i];
    const g = new THREE.Group();
    g.position.set(PORTE_RUE.u + PORTE_RUE.l / 2 + 0.6, PORTE_RUE.y1 + 0.32, DEDANS - 0.02);
    g.rotation.y = Math.PI;
    r.add(g);
    const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 14), sombre);
    plaque.rotation.x = Math.PI / 2;
    plaque.scale.set(1, 1, 1.15);
    plaque.position.z = 0.03;
    g.add(plaque);
    A.boite(0.25, 0.15, 0.14, os, g, null).position.set(0, 0.09, 0.12);
    A.boite(0.15, 0.32, 0.12, os, g, null).position.set(0, -0.1, 0.14);
    for (const s of [-1, 1]) {
      A.boite(0.055, 0.05, 0.03, fer, g, null).position.set(s * 0.06, 0.05, 0.2);
      A.poutre([s * 0.1, 0.12, 0.12], [s * 0.42, 0.16, 0.15], 0.06, 0.05, os, g, null);
      A.poutre([s * 0.42, 0.16, 0.15], [s * 0.66, 0.36, 0.12], 0.045, 0.04, os, g, null);
      A.poutre([s * 0.66, 0.36, 0.12], [s * 0.72, 0.47, 0.1], 0.03, 0.03, fer, g, null);
    }
  }
  // Les avis punaisés : sur le mur du quai à côté de la porte, et entre deux fenêtres côté rue.
  const avis = (r, u, y, n) => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), affiche(n));
    f.position.set(u, y, DEDANS - 0.015);
    f.rotation.y = Math.PI;
    r.add(f);
  };
  avis(reperes[PORTE_QUAI.i], -2.1, sol + 1.75, 4);
  avis(reperes[PORTE_QUAI.i], -2.75, sol + 1.6, 0);
  avis(reperes[PORTE_RUE.i], 3.45, sol + 1.7, 2);
  // Les battants des deux portes, ouverts en grand vers l'intérieur. Ceux du quai sont vitrés, et verts comme le mur.
  const battants = (t, couleur, vitree) => {
    const r = reperes[t.i];
    // Le chambranle va du dehors jusqu'au revêtement : on ne voit pas l'épaisseur du mur.
    const gc = new THREE.Group();
    gc.position.z = (DEDANS + 0.1) / 2;
    r.add(gc);
    A.cadrePorte(gc, t.u, t.l, t.y0, t.y1, 0.2, 0.12 - DEDANS, gc);
    const mat = A.bois(couleur, { debout: true, nb: 6 }), h = t.y1 - t.y0 - 0.04, lv = t.l / 2 - 0.03;
    for (const s of [-1, 1]) {
      const g = new THREE.Group();
      g.position.set(t.u + s * (t.l / 2 - 0.02), t.y0 + 0.02, DEDANS - 0.06);
      g.rotation.y = -s * 1.38;
      r.add(g);
      A.boite(lv, h, 0.05, mat, g).position.set((-s * lv) / 2, h / 2, 0);
      for (const y of vitree ? [0.28, 0.52] : [0.28, 0.72]) A.boite(lv - 0.12, 0.08, 0.075, sombre, g, null).position.set((-s * lv) / 2, h * y, 0);
      if (vitree) A.boite(lv - 0.24, h * 0.34, 0.07, A.vitre, g, null).position.set((-s * lv) / 2, h * 0.75, 0);
    }
  };
  battants(PORTE_RUE, "#3b2a1c", false);
  battants(PORTE_QUAI, "#3f6a3e", true);
}

function gare() {
  const c = chantier("gare", { texture: "clins", mur: "#556f3f", murHaut: "#5f7a44", clair: "#d0913f", plancher: "#bb7d3a", sombre: "#5c3a20", toit: "#6d5848", base: "#3f3722", bois: "#3f6a3e", rampe: "#d0913f" });
  const { A, b, groupe, auvent } = c;
  const { m } = A;
  const H = b.deckH, PERRON = 0.84;
  const R = (x1, y1, x2, y2) => C([[x1, y1], [x2, y1], [x2, y2], [x1, y2]]);
  const orange = A.bois("#c5742c", { debout: true, nb: 10 });
  // Les lignes du plan : le bord des poteaux côté voie, le mur du hall et celui de l'aile côté voie, le mur du hall côté rue, le bord de son porche.
  const XP = 116, XH = 134, XA = 138, XN = 176, XE = 179, XR = 195.5;
  // La cheminée est sur le faîtage, au nord de l'enseigne.
  const zCheminee = M(0, 272)[1];

  // ---- Le grand hall : le vert des clins, ses grandes fenêtres, ses portes des deux côtés.
  const hall = R(XH, 246, XE, 352);   // 0 le nord, 1 l'est sur la ville, 2 le sud, 3 l'ouest sur les rails
  const hHall = 5;
  /* Les deux grandes portes se font face et restent ouvertes, comme dans l'intro de RDR1 : en descendant du train, on voit la rue
     au travers de la salle d'attente. Ce sont des trous dans le mur ; leurs battants sont rabattus dedans, contre le mur (plus bas). */
  const PORTE_RUE = { i: 1, u: 0, l: 2.4, y0: H, y1: H + 2.75 }, PORTE_QUAI = { i: 3, u: 0, l: 2.5, y0: PERRON, y1: PERRON + 2.75 };
  /* Côté voie, la fenêtre du sud sort de l'auvent : sur le vrai et sur le dessin, le bout vert du hall n'est pas couvert. Au sud, le guichet
     du télégraphe a sa fenêtre sur le quai (le télégraphe n'a plus son bâtiment à lui). */
  const FENETRES_HALL = [
    { i: 1, u: -4.6, l: 1.4, y0: H + 0.8, y1: H + 2.9, type: "fenetre" }, { i: 1, u: 4.6, l: 1.4, y0: H + 0.8, y1: H + 2.9, type: "fenetre" },
    { i: 1, u: -2.5, l: 1, y0: H + 0.8, y1: H + 2.9, type: "fenetre" }, { i: 1, u: 2.5, l: 1, y0: H + 0.8, y1: H + 2.9, type: "fenetre" },
    { i: 3, u: -4.6, l: 1.5, y0: PERRON + 0.75, y1: PERRON + 2.75, type: "fenetre" },
    { i: 3, u: 5, l: 1.5, y0: PERRON + 0.75, y1: PERRON + 2.75, type: "fenetre" },
    { i: 2, u: 0, l: 1.2, y0: H + 0.8, y1: H + 2.7, type: "fenetre" },
  ];
  A.volume({ contour: hall, h: hHall, base: 0, poteaux: false, ouvertures: [{ ...PORTE_RUE, type: "trou" }, { ...PORTE_QUAI, type: "trou" }, ...FENETRES_HALL] });
  angles(A, hall, hHall);
  salleDAttente(c, hall, hHall, H, PERRON, PORTE_RUE, PORTE_QUAI, FENETRES_HALL);
  /* La ceinture à hauteur d'appui et la frise sous l'avant-toit. La ceinture s'arrête aux portes : posée d'un angle à l'autre,
     elle barrait les deux grandes portes ouvertes à mi-cuisse, et se voyait au travers de la salle. */
  for (let i = 0; i < 4; i += 1) {
    const r = A.milieuMur(hall, i), L = r.userData.L;
    const trous = [PORTE_RUE, PORTE_QUAI].filter((t) => t.i === i);
    for (const [u1, u2] of horsDesTrous(L, trous, H + 0.72)) A.boite(u2 - u1, 0.14, 0.09, m.clair, r).position.set((u1 + u2) / 2, H + 0.72, 0.04);
    A.boite(L, 0.2, 0.1, m.clair, r).position.set(0, hHall - 0.12, 0.05);
  }
  /* Le toit en croupe, plus bas qu'avant (un tiers de pente, comme sur le vrai), qui déborde largement : on voit dessous les bouts des chevrons.
     Les arêtiers et le faîtage ont leur couvre-joint, la crête ses épis. */
  const [hx1, hz1] = M(XH, 246), [hx2, hz2] = M(XE, 352);
  const yFaite = 7, debord = 0.75;
  const { R1, R2 } = A.toitCroupe(hx1, hz1, hx2, hz2, hHall, yFaite, { d: debord });
  const pente = (yFaite - hHall) / ((hx2 - hx1) / 2);
  const surToit = (x) => hHall + pente * Math.min(x - hx1, hx2 - x);   // la hauteur du toit au-dessus du point x, loin des croupes
  const creteY = yFaite + 0.08;
  const pts = [];
  for (let z = R1[2] - 0.1; z <= R2[2] + 0.1; z += 0.42) if (Math.abs(z - zCheminee) > 0.5) pts.push([R1[0], creteY, z, 0.3, 0]);
  A.series(geoBarreau(), pts, m.clair);
  A.series(geoPommeau(), [[R1[0], creteY, R1[2], 0.72, 0], [R2[0], creteY, R2[2], 0.72, 0]], m.clair);
  /* Le nom de la gare, posé sur le versant de chaque côté, comme sur le dessin et dans les deux jeux : le bas de la planche sur les bardeaux,
     le haut sous le faîtage, tenu par ses jambes de force. */
  const planche = { deuxFaces: false, fond: "#b4692c", couleur: "#37170a", taille: 0.64, cadre: true, usure: 0.5 };
  const [, zs1] = M(0, 276), [, zs2] = M(0, 322);
  const yBas = hHall + 0.3, yHautP = yFaite - 0.42;
  for (const s of [-1, 1]) {
    // x : où le versant passe à la hauteur du bas de la planche, un peu en arrière pour qu'elle y repose.
    const x = s < 0 ? hx1 + (yBas - hHall) / pente + 0.06 : hx2 - (yBas - hHall) / pente - 0.06;
    A.panneau(s < 0 ? [x, zs1] : [x, zs2], s < 0 ? [x, zs2] : [x, zs1], yBas, yHautP, "ARMADILLO STATION", planche);
    for (const z of [zs1 + 0.8, (zs1 + zs2) / 2, zs2 - 0.8]) {
      const xd = x - s * 0.1, xp = x - s * 1.05;
      A.boite(0.1, yHautP - 0.15 - surToit(xd) + 0.1, 0.1, m.sombre, groupe, null).position.set(xd, (yHautP - 0.15 + surToit(xd) - 0.1) / 2, z);
      A.poutre([xd, yHautP - 0.35, z], [xp, surToit(xp) - 0.02, z], 0.08, 0.08, m.sombre, groupe, null);
    }
  }
  // La cheminée de briques du poêle de la salle, sur le faîtage, au nord de l'enseigne : son chapeau débordant, son solin.
  {
    const brique = K.briques("#a65e3e");
    const xc = (hx1 + hx2) / 2, zc = zCheminee;
    A.boite(0.62, 2.25, 0.62, brique, groupe).position.set(xc, yFaite + 1.25 - 2.25 / 2, zc);
    A.boite(0.8, 0.12, 0.8, brique, groupe).position.set(xc, yFaite + 1.08, zc);
    A.boite(0.74, 0.1, 0.74, A.uni("#3a3330"), groupe, null).position.set(xc, yFaite + 1.31, zc);
    A.boite(0.72, 0.08, 0.72, A.uni("#4a4a4e"), groupe, null).position.set(xc, yFaite + 0.05, zc);
    A.fumee(xc, yFaite + 1.45, zc);
  }

  // ---- L'aile des marchandises, au nord : plus basse et plus courte que le hall, les planches orange debout, les grandes portes, le pignon.
  const nord = R(XA, 186, XN, 246);   // 0 le nord, 1 l'est, 2 le sud (contre le hall), 3 l'ouest
  const hNord = 4.5;
  A.volume({
    contour: nord, h: hNord, base: 0, poteaux: false, matMur: orange, sauter: [2], ouvertures: [
      { i: 3, u: -1.4, l: 2.7, y0: H, y1: H + 2.8, type: "porte", vantaux: 2, couleur: "#9a5a26", montant: 0.22 },
      { i: 3, u: 2.45, l: 1.1, y0: H + 0.9, y1: H + 2.6, type: "fenetre" },
      { i: 1, u: 0.6, l: 2.7, y0: H, y1: H + 2.8, type: "porte", vantaux: 2, couleur: "#9a5a26", montant: 0.22 },
      { i: 1, u: -2.7, l: 1.1, y0: H + 0.9, y1: H + 2.6, type: "fenetre" },
      { i: 0, u: 0, l: 2.4, y0: H, y1: H + 2.6, type: "porte", vantaux: 2, couleur: "#9a5a26", montant: 0.22 },
    ],
  });
  angles(A, nord, hNord, [2]);
  const [nx1, nz1] = M(XA, 186), [nx2] = M(XN, 0);
  /* Son toit à deux pentes s'arrête dans celui du hall : il y entre jusqu'à s'y enfouir, sinon on voyait son bout ouvert au-dessus de la croupe.
     Son débord reste dans l'épaisseur des murs du hall. */
  A.toit2p(nx1, nz1, nx2, hz1 + 1.9, "z", hNord, 6.2, { d: 0.3, matPignon: orange, coupe: "b2" });
  // Le pignon du nord porte le nom de la compagnie au-dessus de sa grande porte, et sa lanterne.
  const rN = A.milieuMur(nord, 0);
  A.panneau([M(172, 0)[0], nz1 - 0.1], [M(142, 0)[0], nz1 - 0.1], H + 2.85, H + 3.5, "S.W.R.R. FREIGHT", { deuxFaces: false, fond: "#2f2a22", couleur: "#ecdcb0", taille: 0.62 });
  A.lanterne(rN, 1.75, H + 2.4);

  // ---- Le quai : un plancher épais sur sa longue poutre, elle-même sur ses plots. En dessous, le noir.
  const quai = C(b.porche);
  A.plancher(quai, H - 0.13, H, 0);
  const poutreBois = A.bois("#a5662e", { nb: 2 }), plot = A.bois("#b5722f", { debout: true, nb: 3 });
  const dessous = new THREE.MeshBasicMaterial({ color: "#1a0f08" });
  b.porche.forEach((a, i) => {
    const e = b.porche[(i + 1) % b.porche.length];
    const [ax, az] = M(...a), [ex, ez] = M(...e);
    A.entre([ax, az], [ex, ez], H - 0.34, 0.24, 0.2, poutreBois);
    const L = Math.hypot(ex - ax, ez - az);
    const n = Math.max(1, Math.round(L / 3.1));
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      A.boite(0.62, H - 0.34, 0.22, plot, groupe).position.set(ax + (ex - ax) * t, (H - 0.34) / 2, az + (ez - az) * t);
      const pl = groupe.children.at(-1);
      pl.rotation.y = -Math.atan2(ez - az, ex - ax);
    }
  });
  // Le fond noir sous le plancher : on ne voit pas le sable au travers.
  A.plancher(C([[70, 74], [179, 74], [179, 240], [193, 240], [193, 424], [87, 424], [87, 556], [70, 556]]), 0.02, H - 0.13, 0, dessous, groupe, null);
  marchesPleines(A, b.marches.slice(1), 0);
  // Le perron du hall, avec sa rive et ses deux marches.
  A.plancher(C(b.marches[0].poly), H, PERRON, Math.PI / 2);
  A.entre(M(XP, 246), M(XP, 352), H, PERRON - H, 0.06, poutreBois);

  /* ---- L'auvent à lattes du côté des rails, d'un seul tenant devant l'aile et le hall : ce sont ses lattes qui font les rayures d'ombre sur le mur.
     Il s'arrête avant le bout sud du hall, comme sur le dessin : la dernière fenêtre est au soleil. */
  const yHaut = 4.05, yBord = 3.3, zFin = 328;
  A.auvent(C([[XA, 186], [XA, 246]]), C([[XP, 186], [XP, 246]]), yHaut, yBord, { style: "lattes", parent: auvent, mats: c.ma });
  A.auvent(C([[XH, 246], [XH, zFin]]), C([[XP, 246], [XP, zFin]]), yHaut, yBord, { style: "lattes", parent: auvent, mats: c.ma });
  const pOuest = b.poteaux.filter(([x]) => x === XP).map(([, y]) => y);
  for (const py of pOuest) {
    const [x, z] = M(XP, py);
    const y0 = py > 246 ? PERRON : H;
    A.boite(0.3, yBord - y0, 0.3, c.ma.clair, auvent, c.ma.encre).position.set(x, (yBord + y0) / 2, z);
    // Les jambes de force, vers les voisins (dans la sablière) et vers le mur (dans le chevron porteur de la ferme).
    for (const dz of py === pOuest[0] ? [1] : py === pOuest.at(-1) ? [-1] : [1, -1]) A.poutre([x, yBord - 1, z], [x, yBord - 0.06, z + dz * 1], 0.17, 0.13, c.ma.clair, auvent, c.ma.encre);
    ferme(A, x, z, M(py > 246 ? XH : XA, 0)[0], x, yHaut, yBord, c.ma, auvent);
    A.boite(0.48, 0.2, 0.48, c.ma.sombre, auvent, c.ma.encre).position.set(x, y0 + 0.1, z);
  }
  A.entre(M(XP, 186), M(XP, zFin), yBord - 0.34, 0.22, 0.16, c.ma.clair, auvent, c.ma.encre);

  // L'auvent sur la ville, large, à lattes lui aussi.
  A.auvent(C([[XE, 246], [XE, 352]]), C([[XR, 246], [XR, 352]]), yHaut, yBord, { style: "lattes", parent: auvent, mats: c.ma });
  for (const py of [250, 277, 321, 349]) {
    const [x, z] = M(195, py);
    A.boite(0.28, yBord - H, 0.28, c.ma.clair, auvent, c.ma.encre).position.set(x, (yBord + H) / 2, z);
    for (const dz of py < 260 ? [1] : py > 340 ? [-1] : [1, -1]) A.poutre([x, yBord - 0.95, z], [x, yBord - 0.06, z + dz * 0.95], 0.16, 0.12, c.ma.clair, auvent, c.ma.encre);
    ferme(A, x, z, M(XE, 0)[0], M(XR, 0)[0], yHaut, yBord, c.ma, auvent);
    A.boite(0.44, 0.18, 0.44, c.ma.sombre, auvent, c.ma.encre).position.set(x, H + 0.09, z);
  }
  A.entre(M(195, 246), M(195, 352), yBord - 0.34, 0.22, 0.16, c.ma.clair, auvent, c.ma.encre);
  // La rambarde du porche sur la rue, comme dans l'intro : deux lisses et des barreaux plats, ouverte devant les marches.
  for (const [a, e] of [[250, 277], [321, 349]]) A.garde(M(195, a), M(195, e), H, { style: "plat", pas: 0.55, h: 0.95, sans: 0.2, mats: c.ma, parent: auvent });
  c.polyAuvent = [[108, 180], [200, 180], [200, 360], [108, 360]];
  c.hAuvent = 4.4;

  // ---- Les enseignes de la ville, et ce qui est accroché aux murs.
  A.panneau(M(XE + 0.1, 335), M(XE + 0.1, 263), hHall - 0.66, hHall - 0.06, "SOUTHWESTERN RAILROAD COMPANY", { deuxFaces: false, fond: "#2f3a2c", couleur: "#ecdcb0", taille: 0.56 });
  A.panneau(M(143, 352.1), M(170, 352.1), H + 2.95, H + 3.4, "TELEGRAPH", { deuxFaces: false, fond: "#e4d6b4", taille: 0.74 });
  const rO = A.milieuMur(hall, 3), rE = A.milieuMur(hall, 1);
  A.lanterne(rO, 1.9, PERRON + 2.6);
  A.lanterne(rO, -1.6, PERRON + 2.6);
  A.lanterne(rE, 1.7, H + 2.6);
  A.lanterne(rE, -1.7, H + 2.6);
  // L'horloge pendue sous l'auvent, devant la porte du quai, et le tableau des trains.
  const horloge = A.uni("#efe3c5");
  const [xh, zh] = M(124, 299), [xMur] = M(XH, 0), [xBord] = M(XP, 0);
  const sousAuvent = yBord + ((yHaut - yBord) * (xh - xBord)) / (xMur - xBord) - 0.16;
  A.boite(0.1, 0.4, 0.1, m.sombre, groupe, null).position.set(xh, sousAuvent - 0.2, zh);
  const cad = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.1, 18), horloge);
  cad.rotation.z = Math.PI / 2;
  cad.position.set(xh, sousAuvent - 0.74, zh);
  groupe.add(cad);
  const tor = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 5, 18), A.uni("#3a2112"));
  tor.rotation.y = Math.PI / 2;
  tor.position.copy(cad.position);
  groupe.add(tor);
  A.panneau(M(XH - 0.1, 311), M(XH - 0.1, 324), PERRON + 1, PERRON + 2.4, "ARRIVÉES\nDÉPARTS", { deuxFaces: false, fond: "#2b2a24", couleur: "#ece4cc", taille: 0.5, cadre: true });
  A.banc(M(130.8, 258), M(130.8, 276), PERRON);
  A.banc(M(130.8, 322), M(130.8, 345), PERRON);
  /* Le dossier contre le mur du hall : on s'y assoit face à la rue, tout le banc le long du hall. Son axe est à 43 cm du mur, pas à 27 :
     l'appui de la grande fenêtre sort de 18 cm, à la hauteur du dossier, et le traversait. */
  A.banc(M(182.2, 351), M(182.2, 332), H);
  c.hOcc = 9;
  return c;
}

// ---------------------------------------------------------------------------------------- le docteur
/* Le modèle est le dispensaire de RDR2 (capture 53), et ses couleurs celles du Kafmonde (maps/armadillo.js, armadillo.webp) : un vert de sauge passé,
   une haute fausse façade au dessus droit, et tout le bois d'un même brun roux, des poteaux aux cadres, de la porte à l'enseigne. Les proportions sont
   mesurées sur le vrai, à la porte : la fausse façade monte à deux fois et demie sa hauteur au-dessus du plancher, le corps fait huit portes de large.
   Derrière elle, le toit est plat, au même niveau que celui de l'annexe. Le toit du porche est fait de planches qui descendent du mur, la plaque du docteur
   a ses coins échancrés, et le caducée pend en écusson sous une potence à volute. Les lettres ont l'empattement du dessin. */
const LETTRES_DOCTEUR = 'Rockwell, "Rockwell Nova", Georgia, "Times New Roman", serif';

/* Le toit plat du dispensaire et de son annexe : des planches goudronnées au ras du haut des murs, à la hauteur du plan (la même pour les deux),
   des lattes clouées en travers, et une planche de rive tout autour. Il déborde un peu sur les côtés ; du côté de la fausse façade, il s'arrête contre elle.
   sans : les côtés où il ne déborde pas, parce qu'un autre volume ou la fausse façade y est ("n", "e", "s", "o"). */
function toitPlat(c, sans = []) {
  const { A, groupe, b } = c;
  const [x1, z1, x2, z2] = c.bbox, d = 0.16, y = b.h + 0.03;
  const X1 = sans.includes("o") ? x1 : x1 - d, X2 = sans.includes("e") ? x2 - 0.14 : x2 + d;
  const Z1 = sans.includes("n") ? z1 : z1 - d, Z2 = sans.includes("s") ? z2 : z2 + d;
  // Les lattes sont du bois sombre du bâtiment : une matière de moins, un appel de dessin de moins.
  const goudron = A.bois("#55453a", { nb: 9 }), latte = A.m.sombre;
  A.carreau([[X1, y, Z1], [X1, y, Z2], [X2, y, Z2], [X2, y, Z1]], goudron, groupe, 0.05);
  // Les lattes qui tiennent le papier goudronné, d'un bord à l'autre.
  for (let x = X1 + 0.6; x < X2 - 0.3; x += 1.25) A.boite(0.05, 0.035, Z2 - Z1 - 0.1, latte, groupe, null).position.set(x, y + 0.017, (Z1 + Z2) / 2);
  // La rive : une planche debout sur chaque côté qui déborde.
  const rive = (a, bb) => A.poutre(a, bb, 0.24, 0.05, A.m.clair, groupe);
  if (!sans.includes("n")) rive([X1, y - 0.08, Z1], [X2, y - 0.08, Z1]);
  if (!sans.includes("s")) rive([X1, y - 0.08, Z2], [X2, y - 0.08, Z2]);
  if (!sans.includes("o")) rive([X1, y - 0.08, Z1], [X1, y - 0.08, Z2]);
  if (!sans.includes("e")) rive([X2, y - 0.08, Z1], [X2, y - 0.08, Z2]);
}

function docteur() {
  const c = chantier("dispensaire", { texture: "debout", mur: "#727a5a", clair: "#9a6240", plancher: "#a36c46", sombre: "#4b2c1e", toit: "#70533f", base: "#5a3826", bois: "#5c3426", rampe: "#9a6240" });
  const { A, contour, b, groupe, auvent } = c;
  c.nets = [1];
  // 0 le nord, contre l'annexe ; 1 la façade à l'est ; 2 le sud, sur la plateforme ; 3 l'ouest, sur le quai.
  const L = longueur(contour, 1), H = b.h, D = b.deckH;
  const yN = Math.min(...b.poly.map((p) => p[1])), yS = Math.max(...b.poly.map((p) => p[1]));
  // Sur la façade, u va vers le nord (la droite de qui la regarde depuis la rue) ; la porte est au milieu de face.de et face.a.
  const uDe = (y) => ((yN + yS) / 2 - y) * P.ECHELLE;
  const uPorte = uDe((b.face.de + b.face.a) / 2);
  const haut = droit(L, 6.1);
  /* Comme sur le vrai : à gauche, une fenêtre plus large que haute, à six carreaux, sous la plaque du docteur ; la porte, vitrée en haut de six carreaux ;
     à droite, une haute fenêtre étroite, à huit carreaux, qui descend presque au banc. Ni rideaux ni volets : on voit le noir de la pièce.
     Au sud, une fenêtre près de la rue (la réclame et l'établi occupent le reste du mur, dedans) ; derrière, sur le quai, la porte de service, de plain-pied. */
  const ouv = [
    { i: 1, u: uPorte, l: 1.1, y0: 0.62, y1: 2.95, type: "porte", vitree: true, couleur: "#5c3426", carreaux: [2, 1] },
    { i: 1, u: -1.95, l: 1.25, y0: 1.6, y1: 2.6, type: "fenetre", nx: 2, ny: 1 },
    { i: 1, u: 2.35, l: 0.85, y0: 1.12, y1: 2.95, type: "fenetre", nx: 1, ny: 3 },
    { i: 2, u: 3.9, l: 1, y0: 1.45, y1: 2.75, type: "fenetre" },
    { i: 3, u: 1.28, l: 1, y0: 0.62, y1: 2.75, type: "porte", vitree: true, couleur: "#5c3426", carreaux: [1, 2] },
    { i: 3, u: -0.82, l: 1, y0: 1.45, y1: 2.75, type: "fenetre" },
  ];
  A.volume({ contour, h: H, hauts: { 1: haut }, ouvertures: ouv, base: 0.6 });
  // Le haut de la fausse façade : une seule planche de rive, droite.
  corniche(c, 1, haut, { consoles: false, h: 0.18, e: 0.16 });
  toitPlat(c, ["n", "e"]);
  /* Vue de côté, une fausse façade n'est qu'un carton : on lui donne ses joues, qui reviennent d'un mètre sur les murs du nord et du sud
     en descendant vers le toit, et derrière elle, ses étais posés sur le toit plat, qu'on voit en venant de la voie. */
  {
    const [xF, zN] = M(168, yN), [, zS] = M(0, yS), zm = (zN + zS) / 2;
    const joue = [[0, H - 0.08], [1.1, H - 0.08], [1.1, H + 0.55], [0, 6.12]];
    for (const [z, nz] of [[zN, -1], [zS, 1]]) {
      const r = A.repere(xF, z, 0, nz);
      // Le +x du repère va vers l'est au sud, vers l'ouest au nord : la joue part vers l'ouest dans les deux cas.
      const s = nz > 0 ? -1 : 1;
      A.plaque(joue.map(([u, y]) => [s * u, y]), 0.12, A.m.mur, r, -0.1, A.m.encre);
      A.poutre([xF, 6.2, z], [xF - 1.15, H + 0.63, z], 0.14, 0.16, A.m.clair, groupe);
    }
    for (const z of [zm - 3, zm - 1, zm + 1, zm + 3]) {
      A.poutre([xF - 0.12, 5.75, z], [xF - 1.9, H + 0.05, z], 0.12, 0.1, A.m.clair, groupe);
      A.boite(0.1, 1.9, 0.12, A.m.clair, groupe, null).position.set(xF - 0.12, 5.1, z);
    }
  }
  // Le plancher haut, sa jupe de bois, ses marches entre les deux poteaux du milieu. Il court aussi devant l'annexe, rejoint le quai de la gare, et dépasse du corps au sud.
  trottoir(c, 0);
  const xs = b.porche.map((p) => p[0]), ys = b.porche.map((p) => p[1]);
  const xBord = Math.max(...xs), yP1 = Math.min(...ys), yP2 = Math.max(...ys);
  const mY = b.marches.flatMap((m) => m.poly.map((p) => p[1])), xM = Math.max(...b.marches.flatMap((m) => m.poly.map((p) => p[0])));
  const yM1 = Math.min(...mY), yM2 = Math.max(...mY);
  const jupe = A.bois("#6f5234", { debout: true, nb: 9 });
  A.entre(M(xBord, yP1), M(xBord, yM1), 0, D - 0.02, 0.06, jupe);
  A.entre(M(xBord, yM2), M(xBord, yP2), 0, D - 0.02, 0.06, jupe);
  A.entre(M(168, yP2), M(xBord, yP2), 0, D - 0.02, 0.06, jupe);
  marchesPleines(A, b.marches, Math.PI / 2);
  /* À gauche, vu de la rue (capture 53) : le plancher continue le long du mur du sud, au même niveau, jusqu'au quai derrière et à la plateforme
     de la citerne (plan.js, PLANCHER_DOCTEUR). Sa jupe au-dessus de la plateforme et au bout, ses deux marches vers le sud, son banc contre le mur. */
  {
    const PD = P.PLANCHER_DOCTEUR;
    A.plancher(C(PD.poly), -0.04, D, 0);
    A.entre(M(91, 552), M(176, 552), 0, D - 0.02, 0.06, jupe);
    A.entre(M(xBord, 540), M(xBord, 552), 0, D - 0.02, 0.06, jupe);
    marchesPleines(A, PD.marches, 0);
    A.banc(M(116, 532.2), M(134, 532.2), D);
  }
  // Les limons de l'escalier, de chaque côté, du bord du plancher au sable.
  for (const y of [yM1, yM2]) {
    const [x0, z] = M(xBord, y), [x1] = M(xM, y);
    A.poutre([x0, D + 0.02, z], [x1 + 0.05, 0.04, z], 0.24, 0.07, A.m.clair, groupe);
  }
  // Le toit du porche, du coin sud du corps jusque devant l'annexe : un fond de planches sombres, et par-dessus les planches claires qui descendent du mur, chacune arrêtée un peu plus loin que sa voisine.
  const yA1 = 456, yA2 = yS, yIn = 4, yOut = 3.5;
  c.ma.toit = K.planches("#7a4a2e", { debout: true, nb: 8 });
  c.ma.toit.side = THREE.DoubleSide;
  // Des poteaux droits sous la poutre, sans jambes de force, comme sur le vrai.
  auventRue(c, [[168, yA2], [168, yA1]], [[xBord, yA2], [xBord, yA1]], yIn, yOut, { jambes: false });
  {
    const [xm] = M(168, 0), [xb] = M(xBord, 0), [, z1] = M(0, yA1), [, z2] = M(0, yA2);
    const pente = (yIn - yOut) / (xb - xm), planche = K.planches("#c0824f", { nb: 2 });
    const n = Math.round((z2 - z1) / 0.33);
    for (let k = 0; k < n; k += 1) {
      const z = z1 + ((z2 - z1) * (k + 0.5)) / n, bout = 0.04 + ((k * 37) % 7) * 0.018, dy = 0.022 + ((k * 13) % 5) * 0.005;
      A.poutre([xm, yIn + dy, z], [xb + bout, yOut + dy - pente * bout, z], 0.035, (z2 - z1) / n - 0.035, planche, auvent, c.ma.encre);
    }
  }
  // Les enseignes : la planche DOCTOR sur la fausse façade, la plaque au-dessus de la fenêtre, le caducée pendu à sa potence.
  const lettre = (g, texte, x, y, taille, couleur) => {
    g.fillStyle = couleur;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${Math.round(taille)}px ${LETTRES_DOCTEUR}`;
    g.fillText(texte, x, y);
  };
  // Sur le vrai, l'enseigne est modeste : un quart de la largeur de la fausse façade, dans son tiers du bas. Un peu plus grande ici, pour qu'on la lise de la rue.
  A.panneau(surMur(contour, 1, uPorte - 1.45, 0.1), surMur(contour, 1, uPorte + 1.45, 0.1), 4.45, 5.3, "", {
    deuxFaces: false, fond: "#9b5d42", cadre: true,
    // Deux planches, leurs clous, les lettres brun sombre gravées dans le bois.
    deco: (g, l, h) => {
      g.fillStyle = "rgba(58, 30, 18, 0.5)";
      g.fillRect(0, h * 0.5 - 2, l, 4);
      for (const [x, y] of [[0.035, 0.22], [0.965, 0.22], [0.035, 0.78], [0.965, 0.78]]) { g.beginPath(); g.arc(x * l, y * h, 7, 0, Math.PI * 2); g.fill(); }
      lettre(g, "DOCTOR", l / 2, h * 0.53, h * 0.64, "#3a1e12");
    },
  });
  A.panneau(surMur(contour, 1, -2.95, 0.06), surMur(contour, 1, -1.05, 0.06), 2.76, 3.32, "", {
    deuxFaces: false, fond: "#7a4a2e", cadre: false,
    // La plaque claire aux coins échancrés, sur sa planche brune ; le nom du docteur de la ville, Sky James, en petit, « DOCTOR » en grand.
    deco: (g, l, h) => {
      const r = h * 0.2, m = 10;
      g.beginPath();
      g.moveTo(m + r, m);
      g.lineTo(l - m - r, m);
      g.arc(l - m, m, r, Math.PI, Math.PI / 2, true);
      g.lineTo(l - m, h - m - r);
      g.arc(l - m, h - m, r, -Math.PI / 2, -Math.PI, true);
      g.lineTo(m + r, h - m);
      g.arc(m, h - m, r, 0, -Math.PI / 2, true);
      g.lineTo(m, m + r);
      g.arc(m, m, r, Math.PI / 2, 0, true);
      g.closePath();
      g.fillStyle = "#dcd2bf";
      g.fill();
      g.lineWidth = 9;
      g.strokeStyle = "#3a2216";
      g.stroke();
      lettre(g, "- S. JAMES -", l / 2, h * 0.33, h * 0.26, "#3a2216");
      lettre(g, "DOCTOR", l / 2, h * 0.66, h * 0.36, "#3a2216");
    },
  });
  /* La plaque de laiton à côté de la porte, à hauteur d'yeux : le nom en entier, et le métier. */
  A.panneau(surMur(contour, 1, uPorte - 1.22, 0.05), surMur(contour, 1, uPorte - 0.8, 0.05), 1.5, 2.04, "", {
    deuxFaces: false, fond: "#c9a24a", cadre: false,
    deco: (g, l, h) => {
      g.strokeStyle = "#5a4214";
      g.lineWidth = 14;
      g.strokeRect(18, 18, l - 36, h - 36);
      g.fillStyle = "rgba(255, 240, 190, 0.35)";
      g.fillRect(30, 30, l * 0.18, h - 60);
      lettre(g, "DR", l / 2, h * 0.2, l * 0.16, "#3b2a0e");
      lettre(g, "SKY", l / 2, h * 0.38, l * 0.2, "#3b2a0e");
      lettre(g, "JAMES", l / 2, h * 0.56, l * 0.2, "#3b2a0e");
      g.fillRect(l * 0.25, h * 0.68, l * 0.5, 5);
      lettre(g, "PHYSICIAN", l / 2, h * 0.8, l * 0.11, "#3b2a0e");
    },
  });
  // La potence en fer, sur le poteau du porche devant l'annexe : la barre, sa jambe, et la volute qui les lie.
  const [px, pz] = M(...b.poteaux.at(-1));
  const fer = A.uni("#3a3a3e");
  A.poutre([px, 3, pz], [px + 1.1, 3, pz], 0.05, 0.05, fer);
  A.poutre([px, 2.3, pz], [px + 0.8, 3, pz], 0.04, 0.04, fer);
  for (const [x, y, rr, a0, a] of [[px + 0.3, 2.78, 0.15, 0.2, 4.4], [px + 0.42, 2.83, 0.06, 1.2, 4.2], [px + 1.08, 2.92, 0.06, -1.2, 4]]) {
    const volute = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 5, 20, a), fer);
    volute.position.set(x, y, pz);
    volute.rotation.z = a0;
    groupe.add(volute);
  }
  // L'enseigne pend à deux anneaux, à part : le vent la balance. Un écusson pointu, comme sur le dessin (armadillo/enseigne.webp).
  const pivotE = new THREE.Group();
  pivotE.position.set(px + 0.65, 2.97, pz);
  pivotE.userData.vivant = true;
  pivotE.userData.balance = true;
  groupe.add(pivotE);
  for (const s of [-0.26, 0.26]) A.boite(0.014, 0.1, 0.014, fer, pivotE, null).position.set(s, -0.04, 0);
  {
    const ecu = [[-0.32, -0.08], [0.32, -0.08], [0.32, -0.72], [0, -0.98], [-0.32, -0.72]];
    A.plaque(ecu, 0.05, A.uni("#7a4a2e"), pivotE, -0.025, A.m.encre);
    const dessin = K.peinture(256, 352, (g, W, H2) => {
      const P2 = ecu.map(([x, y]) => [((x + 0.32) / 0.64) * W, ((-0.08 - y) / 0.9) * H2]);
      g.fillStyle = "#7a4a2e";
      g.fillRect(0, 0, W, H2);
      g.beginPath();
      P2.forEach(([x, y], i) => { const xx = W / 2 + (x - W / 2) * 0.9, yy = H2 * 0.04 + y * 0.9; if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); });
      g.closePath();
      g.fillStyle = "#eab47a";
      g.fill();
      g.lineWidth = 5;
      g.strokeStyle = "#5a3220";
      g.stroke();
      // Le caducée : le bâton, les deux serpents enlacés, les ailes, la boule.
      const cx = W / 2, rouge = "#7c2f1c";
      g.strokeStyle = rouge;
      g.fillStyle = rouge;
      g.lineCap = "round";
      g.lineWidth = 12;
      g.beginPath(); g.moveTo(cx, H2 * 0.15); g.lineTo(cx, H2 * 0.8); g.stroke();
      g.beginPath(); g.arc(cx, H2 * 0.13, 10, 0, Math.PI * 2); g.fill();
      g.lineWidth = 7;
      for (const s of [-1, 1]) {
        g.beginPath();
        for (let k = 0; k <= 40; k += 1) {
          const t = k / 40, x = cx + s * Math.sin(t * Math.PI * 3) * W * 0.13, y = H2 * 0.3 + t * H2 * 0.44;
          if (k) g.lineTo(x, y); else g.moveTo(x, y);
        }
        g.stroke();
        g.beginPath();
        g.moveTo(cx, H2 * 0.2);
        g.quadraticCurveTo(cx + s * W * 0.2, H2 * 0.1, cx + s * W * 0.34, H2 * 0.17);
        g.quadraticCurveTo(cx + s * W * 0.22, H2 * 0.2, cx + s * W * 0.3, H2 * 0.24);
        g.quadraticCurveTo(cx + s * W * 0.14, H2 * 0.26, cx, H2 * 0.27);
        g.fill();
      }
    });
    const face = new THREE.ShapeGeometry(new THREE.Shape(ecu.map(([x, y]) => new THREE.Vector2(x, y))));
    const uv = face.attributes.uv, pos = face.attributes.position;
    for (let k = 0; k < pos.count; k += 1) uv.setXY(k, (pos.getX(k) + 0.32) / 0.64, 1 - (-0.08 - pos.getY(k)) / 0.9);
    const peint = K.toon("#ffffff", { map: dessin, garde: 1, pied: 0 });
    for (const s of [1, -1]) {
      const f = new THREE.Mesh(face, peint);
      f.position.z = s * 0.032;
      if (s < 0) f.rotation.y = Math.PI;
      pivotE.add(f);
    }
  }
  const r = A.milieuMur(contour, 1);
  A.lanterne(r, uPorte + 1.14, 3.05);
  // Les bancs du vrai, sous les deux fenêtres, à 43 cm du mur comme celui de la gare : plus près, l'appui des fenêtres traversait leur dossier (gens.js en a la copie).
  A.banc(M(171.2, 516), M(171.2, 503.5), D);
  A.banc(M(171.2, 481), M(171.2, 469), D);
  // Le tuyau du poêle de la salle d'attente (interieurs-plan.js), qui sort du toit plat.
  A.tuyau(...M(103.3, 470.1), H, H + 1.5);
  c.hOcc = 6.6;
  return c;
}

/* L'annexe du dispensaire : à droite du corps vert quand on le regarde de la rue, de planches brunes, aussi profonde que lui et sous le même toit plat,
   au même niveau (capture 53, et les vues de nuit 41 et 42 : un long bâtiment au toit plat). Dedans, la salle de soins, qu'une porte relie à la pièce du docteur.
   Une fenêtre sur la rue, la plaque ovale du cabinet à côté ; sur le quai, une porte et deux fenêtres. */
function annexe() {
  // Le même brun roux que l'aile du dessin, à côté du vert du dispensaire.
  const c = chantier("annexe", { texture: "debout", mur: "#a26a46", clair: "#7a4a2e", plancher: "#8b6239", sombre: "#4b2c1e", toit: "#7e5440", base: "#5a3826", bois: "#5c3426" });
  const { A, contour, groupe, b } = c;
  c.nets = [1];
  // 0 le nord, vers le plancher du quai ; 1 l'est, sur la rue ; 2 le sud, contre le dispensaire ; 3 l'ouest, sur le quai.
  const ouv = [
    { i: 1, u: 0.3, l: 0.95, y0: 1.5, y1: 2.75, type: "fenetre", nx: 1, ny: 2 },
    { i: 0, u: 2, l: 1, y0: 0.62, y1: 2.8, type: "porte", couleur: "#5c3426" },
    { i: 0, u: -1, l: 0.95, y0: 1.5, y1: 2.6, type: "fenetre" }, { i: 0, u: -3.6, l: 0.95, y0: 1.5, y1: 2.6, type: "fenetre" },
    { i: 3, u: 0, l: 0.8, y0: 1.5, y1: 2.5, type: "fenetre" },
  ];
  A.volume({ contour, h: b.h, sauter: [2], ouvertures: ouv, base: 0.6 });
  toitPlat(c, ["s"]);
  // La plaque ovale du cabinet, à gauche de la fenêtre sur la rue, comme celle du vrai.
  {
    const r = A.milieuMur(contour, 1);
    const ov = [];
    for (let k = 0; k < 28; k += 1) { const a = (k / 28) * Math.PI * 2; ov.push([Math.cos(a) * 0.34, Math.sin(a) * 0.24]); }
    const g = new THREE.Group();
    g.position.set(-0.75, 2.55, 0.03);
    r.add(g);
    A.plaque(ov.map(([x, y]) => [x * 1.08, y * 1.1]), 0.04, A.m.sombre, g, 0, A.m.encre);
    const dessin = K.peinture(256, 180, (t, W, H2) => {
      t.fillStyle = "#e6dcc6";
      t.fillRect(0, 0, W, H2);
      t.fillStyle = "#3a2216";
      t.textAlign = "center";
      t.textBaseline = "middle";
      t.font = `700 52px ${LETTRES_DOCTEUR}`;
      t.fillText("S. JAMES", W / 2, H2 * 0.4, W * 0.8);
      t.font = `700 24px ${LETTRES_DOCTEUR}`;
      t.fillText("CONSULTATIONS", W / 2, H2 * 0.68, W * 0.74);
    });
    const face = new THREE.ShapeGeometry(new THREE.Shape(ov.map(([x, y]) => new THREE.Vector2(x, y))));
    const uv = face.attributes.uv, pos = face.attributes.position;
    for (let k = 0; k < pos.count; k += 1) uv.setXY(k, (pos.getX(k) + 0.34) / 0.68, (pos.getY(k) + 0.24) / 0.48);
    const f = new THREE.Mesh(face, K.toon("#ffffff", { map: dessin, garde: 1, pied: 0 }));
    f.position.z = 0.045;
    g.add(f);
  }
  c.hOcc = 4.6;
  return c;
}

// ---------------------------------------------------------------------------------------- la forge et la cabane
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
  const liste = [
    hotel(), armurier(), barbier(), poste(), pompesFunebres(), remise(), bâtimentC(), magasin(), banque(), maisonBleue(),
    maisonEst("maisonE1", { texture: "clins", mur: "#7c3a2e", clair: "#d9c294", plancher: "#9a7043", sombre: "#4b3026", toit: "#5f5048", base: "#5e2c22", bois: "#3f4f58", volets: "#3a2c26", rampe: "#d9c294" }, "ASSAY OFFICE", 5.8),
    maisonEst("maisonE2", { texture: "clins", mur: "#8f877b", clair: "#e0d3b2", plancher: "#9a7043", sombre: "#4b4036", toit: "#6a5240", base: "#6f675c", bois: "#7a4a30", rampe: "#e0d3b2" }, "LAND OFFICE", 4.2),
    gare(), docteur(), annexe(), cabane(),
  ];
  liste.forEach((c, i) => patiner(c, i + 1));
  return liste;
}
