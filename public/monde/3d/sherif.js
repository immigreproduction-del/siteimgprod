/* Armadillo en 3D — le bureau du shérif, retapé d'après les mesures du vrai. Tout est en mètres dans son repère : la façade regarde +z, le groupe la tourne vers la rue.
   Le vrai est à moitié écroulé : ici il tient debout. Mêmes volumes, même auvent de lattes, même enseigne, mais l'enduit est entier et le haut du mur n'a plus son trou. */
import * as THREE from "./vendor/three.module.min.js";
import { ORIGINE_SHERIF } from "./plan.js";
import * as K from "./kit.js";
import { atelier } from "./pieces.js";
import { afficheClouee } from "./affiches.js";

const PH = 0.55;
// Les murs : 0 derrière, 1 l'est, 2 la façade, 3 l'ouest.
const MURS = [[-4.4, -6.85], [3.92, -6.85], [3.92, 2.2], [-4.4, 2.2]];

export function sherif() {
  const groupe = new THREE.Group();
  groupe.name = "sherif";
  groupe.position.set(ORIGINE_SHERIF.x, 0, ORIGINE_SHERIF.z);
  groupe.rotation.y = -Math.PI / 2;
  const auvent = new THREE.Group();
  groupe.add(auvent);
  groupe.userData.auvent = auvent;
  const A = atelier(groupe, { texture: "enduit", mur: "#d8b687", clair: "#8f6236", plancher: "#9a7043", sombre: "#54392a", toit: "#6b5442", base: "#a98a63", basePierre: true, bois: "#8e3f2c", volets: "#47382e" });
  const { m, boite, entre, poutre } = A;
  const ma = A.matieres();

  const haut = 3.32;
  const barreaux = (u, l, y0, y1, i) => ({ i, u, l, y0, y1, type: "fenetre", style: "barreaux" });
  A.volume({
    contour: MURS, h: haut, base: 0.55, poteaux: 0,
    hauts: { 2: 5.02 },
    ouvertures: [
      { i: 2, u: -0.06, l: 0.96, y0: PH + 0.01, y1: 2.74, type: "porte", vantaux: 1, couleur: "#8e3f2c", vitree: false, montant: 0.17, prof: 0.28 },
      barreaux(-2.835, 0.95, 1.56, 3.0, 2), barreaux(2.74, 0.96, 1.56, 3.0, 2),
      barreaux(2.285, 0.82, 1.5, 2.23, 1), barreaux(-3.095, 0.82, 1.5, 2.23, 1),
      barreaux(1.995, 0.82, 1.58, 2.25, 3),
      barreaux(-1.74, 0.82, 1.49, 2.15, 0),
    ],
  });

  // Les volets ouverts, à plat sur la façade.
  const volet = A.bois("#47382e", { nb: 12 });
  for (const [x1, x2] of [[-4.37, -3.66], [-2.46, -1.78], [1.19, 1.87], [3.13, 3.8]]) boite(x2 - x1, 1.5, 0.05, volet, groupe, m.encre, 0.01).position.set((x1 + x2) / 2, 2.25, 2.24);

  // Le haut de la façade : son chapeau de bois épais.
  entre([-4.93, 2.14], [4.45, 2.14], 5.0, 0.24, 0.5, m.clair);
  entre([-4.75, 2.14], [4.27, 2.14], 4.84, 0.16, 0.34, m.sombre);
  // Les consoles sous le chapeau.
  for (let x = -4.3; x <= 3.9; x += 1.37) boite(0.14, 0.32, 0.26, m.clair).position.set(x, 4.68, 2.3);

  // Le toit, presque plat, qui descend vers l'arrière ; les bouts de chevrons qui dépassent.
  A.carreau([[-4.9, 3.62, 2.1], [4.44, 3.62, 2.1], [4.44, 3.18, -7.28], [-4.9, 3.18, -7.28]]);
  for (const [x1, x2] of [[-4.42, -4.9], [3.94, 4.44]]) {
    for (let z = 1.6; z > -7; z -= 1.4) {
      const y = 3.18 + ((z + 7.28) / 9.38) * 0.44;
      poutre([x1, y - 0.1, z], [x2, y - 0.1, z], 0.13, 0.1, m.clair);
    }
  }
  for (let x = -3.9; x < 3.8; x += 1.4) poutre([x, 3.1, -6.85], [x, 3.08, -7.28], 0.13, 0.1, m.clair);
  entre([-4.9, -7.28], [4.44, -7.28], 3.05, 0.12, 0.06, m.clair);
  for (const x of [-4.9, 4.44]) entre([x, -7.28], [x, 2.1], 3.14, 0.14, 0.06, m.clair);
  // Les poteaux des angles de derrière.
  for (const x of [-4.48, 4.03]) boite(0.22, 3.2, 0.3, m.clair).position.set(x, 1.6, -6.85);

  // Le tuyau du poêle, qui sort par le mur de l'ouest.
  poutre([-4.45, 2.6, -2.33], [-5.05, 2.6, -2.33], 0.19, 0.19, A.uni("#4a4a4e"));
  A.tuyau(-5.05, -2.33, 2.5, 4.77);

  // Le porche : le plancher, sa jupe, les poteaux, la poutre, l'auvent de lattes.
  A.plancher([[-4.7, 2.2], [4.23, 2.2], [4.23, 5.35], [-4.7, 5.35]], 0.04, PH, Math.PI / 2);
  for (const [x, l] of [[-3.1, 1.6], [2.6, 2.4]]) boite(l, 0.35, 0.06, m.base).position.set(x, 0.18, 5.36);
  for (const x of [-4.58, -1.47, 0.89, 3.77]) {
    boite(0.24, 1.02, 0.24, ma.clair, auvent, ma.encre).position.set(x, 0.57, 5.14);
    boite(0.19, 1.8, 0.19, ma.clair, auvent, ma.encre).position.set(x, 1.95, 5.14);
    boite(0.32, 0.26, 0.32, ma.base, auvent, ma.encre).position.set(x, 0.12, 5.14);
  }
  for (const s of [[-4.58, 1], [-1.47, -1], [0.89, 1], [3.77, -1]]) poutre([s[0], 2.15, 5.14], [s[0] + s[1] * 0.56, 2.76, 5.14], 0.09, 0.08, ma.clair, auvent, ma.encre);
  entre([-4.72, 5.18], [4.08, 5.18], 2.77, 0.28, 0.21, ma.clair, auvent, ma.encre);
  for (const x of [3.89, -4.46]) entre([x, 2.2], [x, 5.24], 2.81, 0.45, 0.14, ma.clair, auvent, ma.encre);
  A.auvent([[-4.7, 2.2], [4.2, 2.2]], [[-4.7, 5.65], [4.2, 5.65]], 3.65, 2.95, { style: "lattes", parent: auvent, mats: ma });

  // Les barrières : la lisse, le bas, les barreaux bruts, comme des branches à peine équarries.
  const lisse = (a, b) => {
    entre(a, b, 1.44, 0.14, 0.13, m.clair);
    entre(a, b, 0.72, 0.09, 0.08, m.clair);
  };
  lisse([-4.49, 5.15], [-1.54, 5.15]);
  lisse([0.96, 5.15], [3.69, 5.15]);
  lisse([3.83, 2.3], [3.83, 5.15]);
  lisse([-4.5, 2.3], [-4.5, 5.15]);
  const brut = (x, z, k) => {
    const b = boite(0.085, 0.93, 0.085, m.clair, groupe, m.encre, 0.01);
    b.position.set(x, 1, z);
    b.rotation.z = ((k * 37) % 5 - 2) * 0.012;
    b.rotation.y = k * 0.7;
  };
  [-4, -3.3, -2.65, -1.9, 1.22, 1.7, 2.38, 2.9, 3.3].forEach((x, k) => brut(x, 5.15, k));
  [2.68, 3.16, 3.72, 4.28, 4.75].forEach((z, k) => { brut(3.83, z, k + 3); brut(-4.5, z, k + 7); });

  // Les marches : deux, au milieu.
  A.marches([{ poly: [[-1.31, 5.66], [0.84, 5.66], [0.84, 6.01], [-1.31, 6.01]], h: 0.24 }, { poly: [[-1.31, 5.33], [0.84, 5.33], [0.84, 5.67], [-1.31, 5.67]], h: 0.4 }], 0);
  for (const x of [-1.33, 0.86]) entre([x, 5.3], [x, 6.04], -0.02, 0.28, 0.07, m.sombre);

  // L'enseigne, accrochée à la poutre par deux chaînes, avec son étoile.
  A.panneau([-3.38, 5.34], [-1.62, 5.34], 2.04, 2.66, "SHERIFF", {
    fond: "#2f2318", couleur: "#ecd9a8", taille: 0.56, deuxFaces: true,
    deco: (g, l, h) => {
      for (const x of [0.07, 0.93]) {
        g.fillStyle = "#d8b24e";
        g.beginPath();
        for (let k = 0; k < 10; k += 1) {
          const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? h * 0.1 : h * 0.24;
          g.lineTo(l * x + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
        }
        g.closePath();
        g.fill();
      }
    },
  });
  for (const x of [-3.2, -1.8]) boite(0.035, 0.14, 0.035, A.uni("#3a3a3e"), groupe, null).position.set(x, 2.71, 5.34);

  // Ce qui vit sur le porche : le banc du shérif, sa chaise, le tonneau, les lanternes, les avis de recherche.
  const r = A.milieuMur(MURS, 2);
  for (const s of [-1, 1]) A.lanterne(r, -0.06 + s * 0.85, 2.72, 0);
  const avis = K.peinture(256, 340, (g, w) => {
    g.fillStyle = "#e6d6ae";
    g.fillRect(0, 0, w, 340);
    g.fillStyle = "#3a2112";
    g.textAlign = "center";
    g.font = `700 54px ${K.POLICE}`;
    g.fillText("WANTED", w / 2, 62);
    g.strokeRect(58, 84, 140, 130);
    g.beginPath();
    g.ellipse(w / 2, 150, 36, 44, 0, 0, Math.PI * 2);
    g.fill();
    g.font = `700 36px ${K.POLICE}`;
    g.fillText("REWARD", w / 2, 268);
  });
  const matAvis = K.toon("#ffffff", { garde: 1, pied: 0, map: avis });
  for (const [u, y, a] of [[-1.0, 1.72, 0.05]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), matAvis);
    p.position.set(u, y, 0.02);
    p.rotation.z = a;
    r.add(p);
  }
  // De l'autre côté de la porte, à la place des deux avis sans visage : celui du 2D, la photo à 50 000 KP, sur son panneau (affiches.js).
  // Pas plus petit que l'avis sans visage d'en face : il se rapproche de la porte, où le mur a de la place, et ne touche pas le volet.
  afficheClouee(r, { quoi: "kp", x: 1.07, y: 1.68, z: 0.02, l: 0.54, penche: -0.02 });
  // À 43 cm du mur : l'appui de la fenêtre à barreaux, derrière, entrait dans le dossier.
  A.banc([-3.95, 2.63], [-2.2, 2.63], PH);
  A.chaise(2.5, PH, 3.2, -0.5);
  A.chaise(1.55, PH, 2.75, 0.3);
  A.tonneau(3.3, PH, 2.72);
  A.tonneau(-4.15, 0, 5.9);
  A.caisse(4.55, 0, 3.5, 0.8, 0.3);
  // Quelques pierres au pied des angles, pas plus.
  const pierre = A.uni("#a58f72");
  for (const [x, z, s] of [[4.2, 2.4, 0.2], [4.35, 1.9, 0.14], [-4.65, -6.4, 0.18], [4.3, -6.9, 0.15]]) boite(s * 1.5, s * 0.7, s, pierre, groupe, m.encre, 0.01).position.set(x, s * 0.3, z);
  return { groupe, auvent };
}
