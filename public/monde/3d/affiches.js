/* Armadillo en 3D — les affiches du Kafmonde 2D. L'avis de recherche « WANTED · 50 000 KP » et sa photo (assets/monde/armadillo/wanted.webp :
   le 2D la cloue au poteau du télégraphe d'Armadillo et la pend au bec du château d'eau de la gare), et l'avis du saloon (armaville : « les armes
   au vestiaire, le vestiaire est armé »). Comme dans le 2D, chacune est collée sur un panneau de trois planches, deux lattes clouées en travers
   au-dessus et au-dessous. La photo n'est qu'à trois endroits où l'on passe : la porte du saloon, celle du shérif, le château d'eau. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique } from "./fabrique.js";

const mats = {};
// La photo : chargée une fois, partagée. Ses bords sont déchirés (l'alpha de l'image) : on les découpe.
function matKP() {
  if (mats.kp) return mats.kp;
  const t = new THREE.TextureLoader().load("/assets/monde/armadillo/wanted.webp?v=1");
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return (mats.kp = K.toon("#ffffff", { map: t, garde: 1, pied: 0, rugueux: 0.82, encreOk: 0, alphaTest: 0.5 }));
}
// L'avis du saloon, peint ici : le papier, le titre, les trois répliques du 2D.
function matAvis() {
  if (mats.avis) return mats.avis;
  const t = K.peinture(300, 400, (g, w, h) => {
    g.fillStyle = "#ead9b0";
    g.fillRect(0, 0, w, h);
    let s = 71;
    const q = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 70; i += 1) {
      g.fillStyle = q() > 0.5 ? "rgba(120, 84, 44, 0.08)" : "rgba(255, 246, 220, 0.12)";
      g.fillRect(q() * w, q() * h, 10 + q() * 50, 2 + q() * 14);
    }
    g.fillStyle = "#3a2112";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ligne = (txt, poids, taille, y) => { g.font = `${poids} ${taille}px ${K.POLICE}`; g.fillText(txt, w / 2, y, w - 34); };
    ligne("AVIS", 700, 74, 58);
    g.fillRect(34, 100, w - 68, 4);
    ligne("LES ARMES", 700, 34, 134);
    ligne("AU VESTIAIRE", 700, 34, 172);
    g.fillStyle = "#8a2a1c";
    ligne("Le vestiaire est armé.", 400, 25, 210);
    g.fillStyle = "#3a2112";
    g.fillRect(70, 238, w - 140, 2);
    ligne("CE SOIR : PIANO", 400, 26, 268);
    ligne("DEMAIN : RÉPARATIONS", 400, 26, 300);
    g.fillRect(70, 324, w - 140, 2);
    ligne("WHISKY 3 KP  ·  DÉGÂTS 30 KP", 700, 22, 352);
    g.strokeStyle = "rgba(58, 33, 18, 0.7)";
    g.lineWidth = 6;
    g.strokeRect(6, 6, w - 12, h - 12);
  });
  return (mats.avis = K.toon("#ffffff", { map: t, garde: 1, pied: 0, rugueux: 0.82, encreOk: 0 }));
}

/* Une affiche clouée, dans le repère de parent : face vers +z, le dos du panneau en z, le milieu de l'affiche en (x, y).
   quoi : "kp" (la photo) ou "avis" ; toutes deux font 4 de haut pour 3 de large. l : la largeur de l'affiche. */
export function afficheClouee(parent, { quoi = "kp", x = 0, y = 1.7, z = 0.02, l = 0.5, penche = 0, planche = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = penche;
  parent.add(g);
  const h = l * (4 / 3), F = new Fabrique();
  // Sans panneau (planche : false), elle est collée à même le mur : là où la place manque, entre une porte et une fenêtre.
  const W = l + 0.14, H = h + 0.2, ep = planche ? 0.026 : 0;
  if (planche) {
    for (let k = 0; k < 3; k += 1) F.boite("bois", W / 3 - 0.008, H - (k === 1 ? 0 : 0.03), ep, { x: -W / 3 + (k * W) / 3, y: k === 1 ? 0 : -0.015 * (k - 1), z: ep / 2, c: ["#7b5a3a", "#8a6644", "#735234"][k], fil: "y", ch: 0.004 });
    // Les lattes, en travers, au ras de l'affiche ; deux clous chacune.
    for (const s of [-1, 1]) {
      const yl = s * (h / 2 + 0.045);
      F.boite("bois", W + 0.06, 0.06, 0.02, { y: yl, z: ep + 0.01, rz: s * 0.015, c: "#6a4a2e", ch: 0.004 });
      for (const xc of [-W / 2 + 0.06, W / 2 - 0.06]) F.boite("fer", 0.018, 0.018, 0.01, { x: xc, y: yl, z: ep + 0.024, c: "#2a2a2e", ch: 0.003 });
    }
    F.finir(g);
  }
  const p = new THREE.Mesh(new THREE.PlaneGeometry(l, h), quoi === "kp" ? matKP() : matAvis());
  p.position.z = ep + 0.003;
  p.receiveShadow = true;
  p.userData.affiche = quoi;
  g.add(p);
  return g;
}
