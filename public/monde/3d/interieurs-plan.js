/* Armadillo en 3D — les intérieurs, sans aucun dessin : ce qu'il y a dans chaque pièce, et ce qui y arrête le perso. Rien ici ne dépend de Three.js ni de la page.
   Une pièce est une scène à part, centrée sur son origine : x vers l'est, z vers le sud, la porte toujours dans le mur du sud. On y entre en poussant la porte de dehors, on en sort de même.
   meubles : { t: le type, x, z, q: quarts de tour, ... }. Les dimensions de chaque type (largeur, profondeur, hauteur) sont dans MEUBLES ; w, d, h les changent. */
import { rect, versMonde, ORIGINE_SALOON, SALOON, sherifVersPlan } from "./plan.js";

export const MEUBLES = {
  comptoir: [3, 0.7, 1.12], etagere: [2, 0.38, 2.6], table: [1.2, 1.2, 0.78], tabouret: [0.36, 0.36, 0.7], chaise: [0.44, 0.44, 0.9], piano: [1.7, 0.7, 1.3], poele: [0.8, 0.8, 1.1],
  lit: [1.05, 2.05, 0.7], bureau: [1.6, 0.75, 0.82], armoire: [1.2, 0.55, 2.2], cercueil: [0.75, 2.05, 0.6], cercueilDebout: [0.75, 0.3, 2.05], coffre: [1.5, 0.7, 2.1], guichet: [3, 0.7, 2.2],
  banc: [1.8, 0.5, 0.9], tonneau: [0.9, 0.9, 0.95], caisse: [0.9, 0.9, 0.9], escalier: [1.4, 4, 3.3], fauteuil: [0.8, 0.9, 1.3], sacs: [1.2, 0.8, 0.8], billard: [2.5, 1.35, 0.88], estrade: [4.5, 2.2, 0.26],
  cellule: [3, 0.14, 2.5], mannequin: [0.5, 0.5, 1.7], table2: [1.6, 0.85, 0.78],
};
// Ce qui ne gêne pas le passage.
export const SANS_OBSTACLE = new Set(["tapis", "lustre", "miroir", "tableau", "fenetre", "rideau", "lampe", "tete"]);
// Ce qu'on peut monter.
const PLAT = new Set(["estrade"]);

const M = (px, py) => versMonde(px, py);
const entreeSaloon = (() => {
  const p = SALOON.m.portes.battants;
  return [p.x + ORIGINE_SALOON.x, p.z + ORIGINE_SALOON.z];
})();

// Les portes du saloon : x, z dans la ville ; lx, lz, ly dans la pièce ; yMin, yMax : à quel étage elle se trouve, dehors.
const PS = SALOON.m.portes;
const porteS = (q, nx, nz, l, ly, yMin, yMax) => ({ x: q.x + ORIGINE_SALOON.x, z: q.z + ORIGINE_SALOON.z, nx, nz, l, lx: q.x, lz: q.z, ly, yMin, yMax });
const PORTES_SALOON = [
  porteS(PS.battants, Math.SQRT1_2, -Math.SQRT1_2, 1.9, 0, -9, 2),
  porteS(PS.sud, 0, -1, 1.2, 0, -9, 2),
  porteS(PS.derriere, 0, 1, 1.2, 0, -9, 2),
  porteS(PS.balcon, Math.SQRT1_2, -Math.SQRT1_2, 1.9, 3.12, 2.6, 9),
  porteS(PS.aile, 0, -1, 1.2, 3.12, 2.6, 9),
];
/* entree : où est la porte dehors (x, z en mètres), vers où l'on pousse pour entrer (nx, nz), sa largeur et le sol devant elle.
   gens : ceux qui sont là ; { x, z, g : la graine de leur apparence, va: [x, z] s'ils font des allers-retours }. */
export const PIECES = {
  saloon: {
    nom: "Saloon", surMesure: true, camera: { tangage: 0.64, distance: 19 }, entrees: PORTES_SALOON,
    entree: { x: entreeSaloon[0], z: entreeSaloon[1], nx: Math.SQRT1_2, nz: -Math.SQRT1_2, l: 2 }, w: 17, d: 14, h: 4, u: -3.5, largeurPorte: 1.7,
    mur: { texture: "planches", couleur: "#8f4029", haut: "#a2533a" }, sol: "#96683b", battants: true,
    meubles: [
      { t: "comptoir", x: 1.5, z: -5.2, w: 9 }, { t: "etagere", x: 1.5, z: -6.75, w: 8.6, avec: "bouteilles" }, { t: "miroir", x: 1.5, z: -6.9, w: 3.6, y: 1.1, l: 1.4 },
      { t: "tabouret", x: -2, z: -4.3 }, { t: "tabouret", x: -0.3, z: -4.3 }, { t: "tabouret", x: 1.4, z: -4.3 }, { t: "tabouret", x: 3.1, z: -4.3 }, { t: "tabouret", x: 4.8, z: -4.3 },
      { t: "table", x: -5.5, z: -2.6, avec: "cartes" }, { t: "chaise", x: -6.6, z: -2.6, q: 1 }, { t: "chaise", x: -4.4, z: -2.6, q: 3 }, { t: "chaise", x: -5.5, z: -1.5, q: 2 },
      { t: "table", x: -1.2, z: 0, avec: "verres" }, { t: "chaise", x: -2.3, z: 0, q: 1 }, { t: "chaise", x: -0.1, z: 0, q: 3 }, { t: "chaise", x: -1.2, z: -1.1 },
      { t: "billard", x: 4.5, z: 1 }, { t: "lustre", x: -1, z: -1, y: 3.2 }, { t: "lustre", x: 4.5, z: 1, y: 3.2 },
      { t: "table", x: 2.4, z: 5, avec: "verres" }, { t: "chaise", x: 1.3, z: 5, q: 1 }, { t: "chaise", x: 3.5, z: 5, q: 3 },
      { t: "piano", x: -7.6, z: 0, q: 1 }, { t: "tabouret", x: -6.6, z: 0 }, { t: "estrade", x: -7.3, z: 4.3, q: 1, w: 4.6, d: 2.2 },
      { t: "poele", x: 7.4, z: -2 }, { t: "tonneau", x: 7.6, z: -5.8 }, { t: "tonneau", x: 7.6, z: -4.8 }, { t: "caisse", x: 7.4, z: 5.9 },
      { t: "escalier", x: 7.4, z: 2.6, d: 4 }, { t: "tapis", x: -1.2, z: 0, w: 4, d: 3, couleur: "#7a2f2a" },
      { t: "tableau", x: -8.45, z: -3, q: 1, w: 2, l: 1.1, y: 1.6, texte: "LA BELLE\nD'ARMADILLO" }, { t: "tableau", x: -3.5, z: -6.9, w: 1.7, l: 0.7, y: 1.8, texte: "WHISKEY\n2 KP" },
      { t: "tete", x: 8.4, z: -1, q: 3, y: 2.4 },
      { t: "fenetre", x: -8.45, z: -5.2, q: 1 }, { t: "fenetre", x: 8.45, z: 4.8, q: 3 },
    ],
    gens: [{ x: 1.5, z: -6, g: 2, va: [4, -6] }, { x: -2.3, z: 0.9, g: 5 }, { x: 0, z: -0.9, g: 8 }, { x: -6.6, z: -1.5, g: 11 }, { x: -7.3, z: 3, g: 14, y: 0.26, va: [-7.3, 5.6] }, { x: 4.4, z: 2.4, g: 21, va: [6.3, 2.2] }],
  },
  sherif: {
    nom: "Shérif", entree: (() => { const [px, py] = sherifVersPlan([-0.3, 2.2]); const [x, z] = M(px, py); return { x, z, nx: 1, nz: 0, l: 1.1 }; })(), w: 8.2, d: 9, h: 3.2, u: 0, largeurPorte: 1,
    mur: { texture: "enduit", couleur: "#d8b687" }, sol: "#8b6239",
    meubles: [
      { t: "cellule", x: -2.2, z: -1.6, w: 3.8 }, { t: "cellule", x: 2.2, z: -1.6, w: 3.8 }, { t: "cellule", x: 0, z: -3, q: 1, w: 2.8, sansPorte: true },
      { t: "lit", x: -3.3, z: -3.2, d: 1.9 }, { t: "lit", x: 3.3, z: -3.2, d: 1.9 },
      { t: "bureau", x: -2.3, z: 1.6, q: 2 }, { t: "chaise", x: -2.3, z: 0.75 }, { t: "lampe", x: -2.7, z: 1.6, y: 0.82 }, { t: "poele", x: 3.3, z: 0.4 }, { t: "armoire", x: 3.6, z: 2.6, q: 3, avec: "fusils" },
      { t: "tableau", x: -4.05, z: 3.2, q: 1, w: 1.6, l: 1, y: 1.5, texte: "WANTED\nMORT OU VIF" }, { t: "fenetre", x: -4.05, z: 1.6, q: 1, barreaux: true }, { t: "fenetre", x: 4.05, z: -3.5, q: 3, barreaux: true },
      { t: "chaise", x: -3.6, z: 2.6, q: 1 },
    ],
    gens: [{ x: -2.3, z: 0.2, g: 4 }, { x: 3.2, z: -3.9, g: 17 }],
  },
  hotel: {
    nom: "Hôtel", entree: { x: M(500, 283)[0], z: M(500, 283)[1], nx: 0, nz: -1, l: 1.6 }, w: 11, d: 10, h: 3.3, u: -1, largeurPorte: 1.5,
    mur: { texture: "clins", couleur: "#b98a55" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: 2.6, z: -2.8, w: 4 }, { t: "etagere", x: 2.6, z: -4.6, w: 3.6, avec: "cles" }, { t: "escalier", x: -4.5, z: -2.5, d: 4 },
      { t: "tapis", x: 0, z: 1.2, w: 4.5, d: 3.2, couleur: "#3f5f6a" }, { t: "table", x: 0, z: 1.2, avec: "verres" }, { t: "chaise", x: -1.1, z: 1.2, q: 1 }, { t: "chaise", x: 1.1, z: 1.2, q: 3 },
      { t: "banc", x: 4.7, z: 2, q: 3 }, { t: "lustre", x: 0, z: 0, y: 2.6 }, { t: "tableau", x: -1.5, z: -4.95, w: 1.5, l: 1, y: 1.6, texte: "CHAMBRES\n5 KP LA NUIT" }, { t: "fenetre", x: 5.45, z: -1, q: 3 }, { t: "fenetre", x: -5.45, z: 2.5, q: 1 },
    ],
    gens: [{ x: 2.6, z: -3.7, g: 7, va: [1.4, -3.7] }, { x: 1.1, z: 2.2, g: 12 }],
  },
  armurier: {
    nom: "Armurier", entree: { x: M(581.5, 283)[0], z: M(581.5, 283)[1], nx: 0, nz: -1, l: 1.3 }, w: 7, d: 10, h: 3.3, u: 0, largeurPorte: 1.2,
    mur: { texture: "clins", couleur: "#cfc6d6" }, sol: "#8b6239",
    meubles: [
      { t: "comptoir", x: 0, z: -1.8, w: 5 }, { t: "etagere", x: 0, z: -4.7, w: 6, avec: "fusils" }, { t: "etagere", x: -3.28, z: 1.8, q: 1, w: 4, avec: "fusils" }, { t: "etagere", x: 3.28, z: 1.8, q: 3, w: 4, avec: "boites" },
      { t: "caisse", x: 2.7, z: -3.6, w: 0.8, h: 0.8, d: 0.8 }, { t: "caisse", x: -2.7, z: -3.7, w: 0.8, h: 0.8, d: 0.8 }, { t: "lustre", x: 0, z: 0, y: 2.6 }, { t: "lampe", x: -1.6, z: -1.8, y: 1.12 },
    ],
    gens: [{ x: 0, z: -2.9, g: 6, va: [1.8, -2.9] }],
  },
  barbier: {
    nom: "Barbier", entree: { x: M(639.5, 283)[0], z: M(639.5, 283)[1], nx: 0, nz: -1, l: 1.3 }, w: 7, d: 9, h: 3.1, u: 0, largeurPorte: 1.15,
    mur: { texture: "clins", couleur: "#6c8ea3" }, sol: "#b69468",
    meubles: [
      { t: "fauteuil", x: -1.7, z: -2.6 }, { t: "fauteuil", x: 1.7, z: -2.6 }, { t: "miroir", x: -1.7, z: -4.4, w: 1.5, y: 1, l: 1.2 }, { t: "miroir", x: 1.7, z: -4.4, w: 1.5, y: 1, l: 1.2 },
      { t: "etagere", x: 0, z: -4.25, w: 1.2, h: 1.8, avec: "bouteilles" }, { t: "banc", x: -3.15, z: 1.8, q: 1 }, { t: "banc", x: 3.15, z: 1.8, q: 3 }, { t: "lustre", x: 0, z: 0, y: 2.5 },
      { t: "tableau", x: 3.45, z: -1, q: 3, w: 1.1, l: 0.7, y: 1.7, texte: "COUPE 1 KP" },
    ],
    gens: [{ x: 1.7, z: -1.7, g: 9, va: [-1.7, -1.7] }, { x: -1.7, z: -2.6, g: 22, y: 0.42 }],
  },
  poste: {
    nom: "Poste", entree: { x: M(706, 283)[0], z: M(706, 283)[1], nx: 0, nz: -1, l: 1.3 }, w: 7, d: 8, h: 3, u: 0, largeurPorte: 1.2,
    mur: { texture: "clins", couleur: "#46607a" }, sol: "#8b6239",
    meubles: [
      { t: "guichet", x: 0, z: -1.4, w: 6.8 }, { t: "etagere", x: 0, z: -3.7, w: 6, avec: "lettres" }, { t: "caisse", x: 2.7, z: -2.7, w: 0.7, h: 0.7, d: 0.7 }, { t: "sacs", x: -2.4, z: -2.8 },
      { t: "banc", x: -3.15, z: 2, q: 1 }, { t: "table2", x: 2.6, z: 1.6, q: 1 }, { t: "lustre", x: 0, z: 1, y: 2.4 },
    ],
    gens: [{ x: 0.2, z: -2.2, g: 13, va: [-1.4, -2.2] }],
  },
  pompes: {
    nom: "Pompes funèbres", entree: { x: M(756, 283)[0], z: M(756, 283)[1], nx: 0, nz: -1, l: 1.5 }, w: 7, d: 11, h: 3.3, u: 0, largeurPorte: 1.4,
    mur: { texture: "clins", couleur: "#34506e" }, sol: "#6a4e34",
    meubles: [
      { t: "cercueil", x: -1.7, z: 0.2 }, { t: "cercueil", x: 1.7, z: 0.2 }, { t: "cercueil", x: 0, z: -3 }, { t: "cercueilDebout", x: -3, z: -5.1 }, { t: "cercueilDebout", x: -2, z: -5.1 }, { t: "cercueilDebout", x: 2.5, z: -5.1 },
      { t: "bureau", x: 2.2, z: 3.8, q: 2 }, { t: "chaise", x: 2.2, z: 3 }, { t: "lustre", x: 0, z: 0, y: 2.5 }, { t: "tableau", x: 0, z: -5.45, w: 1.6, l: 0.8, y: 1.5, texte: "ELDIN GRUBB\nÀ VOTRE SERVICE" }, { t: "rideau", x: -3.45, z: 2, q: 1, w: 2 },
    ],
    gens: [{ x: 2.2, z: 2.4, g: 15 }],
  },
  feed: {
    nom: "Feed & Seed", entree: { x: M(307.5, 455)[0], z: M(307.5, 455)[1], nx: 0.686, nz: 0.727, l: 1.7 }, w: 10, d: 9, h: 3.4, u: 0, largeurPorte: 1.5,
    mur: { texture: "clins", couleur: "#c09a64" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: -2.2, z: -2.4, w: 4 }, { t: "etagere", x: -2.2, z: -4.1, w: 4, avec: "boites" }, { t: "sacs", x: 3.2, z: -3.7 }, { t: "sacs", x: 3.2, z: -2.6 }, { t: "sacs", x: 4.2, z: -3.2 }, { t: "sacs", x: 4.2, z: 1 }, { t: "sacs", x: 4.2, z: 2.1 },
      { t: "tonneau", x: -4.3, z: 2 }, { t: "tonneau", x: -4.3, z: 3.1 }, { t: "caisse", x: 1.8, z: 3 }, { t: "lustre", x: 0, z: 0, y: 2.7 },
    ],
    gens: [{ x: -2.2, z: -3.3, g: 18, va: [-0.8, -3.3] }],
  },
  magasin: {
    nom: "General Store", entree: { x: M(456.5, 457)[0], z: M(456.5, 457)[1], nx: -0.714, nz: 0.7, l: 2 }, w: 13, d: 10, h: 3.5, u: 0, largeurPorte: 1.8,
    mur: { texture: "clins", couleur: "#c9a25a" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: -1, z: -2.4, w: 6 }, { t: "comptoir", x: -5.4, z: -0.2, q: 1, w: 3.4 }, { t: "etagere", x: -1, z: -4.65, w: 9, avec: "boites" }, { t: "etagere", x: -6.3, z: 0.6, q: 1, w: 3.6, avec: "bouteilles" }, { t: "etagere", x: 6.3, z: -1, q: 3, w: 6, avec: "boites" },
      { t: "tonneau", x: 3, z: 0.2 }, { t: "tonneau", x: 4, z: 0.7 }, { t: "sacs", x: 4.8, z: -3.8 }, { t: "caisse", x: -3.2, z: 3.5 }, { t: "caisse", x: 3.5, z: 3.6 }, { t: "table2", x: 0.4, z: 1.2 }, { t: "mannequin", x: -2.2, z: 1.3 }, { t: "lustre", x: -1, z: 0, y: 2.8 },
    ],
    gens: [{ x: -1, z: -3.4, g: 19, va: [1.6, -3.4] }, { x: 2.8, z: 2, g: 24, va: [0.4, 2.3] }],
  },
  banque: {
    nom: "Banque", entree: { x: M(590, 430)[0], z: M(590, 430)[1], nx: 0, nz: 1, l: 1.8 }, w: 15, d: 10, h: 4, u: 0, largeurPorte: 1.7,
    mur: { texture: "briques", couleur: "#ab5e40" }, sol: "#a97c4d",
    meubles: [
      { t: "guichet", x: -1.2, z: -1.4, w: 12.4 }, { t: "coffre", x: 0, z: -4.5 }, { t: "bureau", x: -4.6, z: -3.5 }, { t: "chaise", x: -4.6, z: -2.7, q: 2 }, { t: "bureau", x: 4.2, z: -3.5 }, { t: "chaise", x: 4.2, z: -2.7, q: 2 },
      { t: "tapis", x: 0, z: 2, w: 5, d: 4.4, couleur: "#3f6a4a" }, { t: "banc", x: -6.9, z: 2.6, q: 1 }, { t: "banc", x: 6.9, z: 2.6, q: 3 }, { t: "lustre", x: 0, z: 1.5, y: 3.1 }, { t: "lustre", x: 0, z: -3, y: 3.1 },
      { t: "tableau", x: -7.45, z: -3.5, q: 1, w: 1.6, l: 1, y: 1.8, texte: "BANK OF\nARMADILLO" },
    ],
    gens: [{ x: -3, z: -2.2, g: 26, va: [-1.2, -2.2] }, { x: 3.2, z: -2.2, g: 28 }, { x: 0, z: 1, g: 31 }],
  },
  maisonBleue: {
    nom: "Rooms", entree: { x: M(733, 430)[0], z: M(733, 430)[1], nx: 0, nz: 1, l: 1.4 }, w: 9, d: 9, h: 3.2, u: 0, largeurPorte: 1.25,
    mur: { texture: "clins", couleur: "#5f87a0" }, sol: "#96683b",
    meubles: [
      { t: "lit", x: -3.2, z: -3 }, { t: "lit", x: 3.2, z: -3 }, { t: "armoire", x: 0, z: -4.1 }, { t: "table", x: 0, z: 0.4, avec: "verres" }, { t: "chaise", x: -1.1, z: 0.4, q: 1 }, { t: "chaise", x: 1.1, z: 0.4, q: 3 }, { t: "tapis", x: 0, z: 0.4, w: 3, d: 2.6, couleur: "#8e3425" }, { t: "poele", x: -3.8, z: 2.2 }, { t: "fenetre", x: 4.45, z: 0, q: 3 }, { t: "lustre", x: 0, z: 0, y: 2.5 },
    ],
    gens: [{ x: 1.1, z: 1.5, g: 33 }],
  },
  essai: {
    nom: "Assay Office", entree: { x: M(881, 346)[0], z: M(881, 346)[1], nx: 1, nz: 0, l: 1.3 }, w: 7.5, d: 9, h: 3, u: 0, largeurPorte: 1.15,
    mur: { texture: "clins", couleur: "#7c3a2e" }, sol: "#8b6239",
    meubles: [
      { t: "comptoir", x: 0, z: -1.6, w: 5 }, { t: "etagere", x: 0, z: -4.1, w: 6, avec: "bouteilles" }, { t: "coffre", x: 3, z: -3.5, w: 1.1, d: 0.7, h: 1.5 }, { t: "table2", x: -2.6, z: 1.8, q: 1 }, { t: "lampe", x: -2.6, z: 1.6, y: 0.78 }, { t: "lustre", x: 0, z: 0, y: 2.4 },
    ],
    gens: [{ x: 0, z: -2.7, g: 35 }],
  },
  cadastre: {
    nom: "Land Office", entree: { x: M(879, 413)[0], z: M(879, 413)[1], nx: 1, nz: 0, l: 1.3 }, w: 7.5, d: 9, h: 3, u: 0, largeurPorte: 1.15,
    mur: { texture: "clins", couleur: "#8f877b" }, sol: "#8b6239",
    meubles: [
      { t: "bureau", x: -1.8, z: -2.2, q: 2 }, { t: "chaise", x: -1.8, z: -3 }, { t: "etagere", x: 0, z: -4.1, w: 6.4, avec: "livres" }, { t: "table2", x: 2, z: 0, q: 1 }, { t: "tableau", x: -3.7, z: 0.5, q: 1, w: 2.4, l: 1.3, y: 1.2, texte: "CHOLLA SPRINGS\nPARCELLES" }, { t: "lustre", x: 0, z: 0, y: 2.4 },
    ],
    gens: [{ x: -1.8, z: -3, g: 37, y: 0 }],
  },
  gare: {
    nom: "Gare", entree: { x: M(168, 299)[0], z: M(168, 299)[1], nx: -1, nz: 0, l: 2.4 }, w: 13, d: 7, h: 3.6, u: 0, largeurPorte: 2.2,
    mur: { texture: "clins", couleur: "#6f8795" }, sol: "#a0733f",
    meubles: [
      { t: "guichet", x: 3.6, z: -1.4, w: 5.8 }, { t: "etagere", x: 3.6, z: -3.2, w: 5.2, avec: "lettres" }, { t: "bureau", x: 5, z: -2.4 }, { t: "banc", x: -2.6, z: -3.1 }, { t: "banc", x: -5.2, z: -3.1 }, { t: "banc", x: -2.6, z: 0.3, q: 2 }, { t: "banc", x: -5.2, z: 0.3, q: 2 },
      { t: "caisse", x: -5.8, z: 2.6 }, { t: "tonneau", x: 5.8, z: 2.6 }, { t: "lustre", x: -3, z: -1, y: 3 }, { t: "lustre", x: 3, z: 1, y: 3 }, { t: "fenetre", x: -6.45, z: -1, q: 1 }, { t: "tableau", x: -1, z: -3.45, w: 1.8, l: 0.9, y: 1.7, texte: "HORAIRES\nKAF EXPRESS" },
    ],
    gens: [{ x: 3.6, z: -2.2, g: 39, va: [1.8, -2.2] }, { x: -2.6, z: -2.5, g: 41 }, { x: -5, z: 1.2, g: 43, va: [-1, 1.4] }],
  },
  docteur: {
    nom: "Docteur", entree: { x: M(168, 478)[0], z: M(168, 478)[1], nx: -1, nz: 0, l: 1.4 }, w: 10, d: 10, h: 3.4, u: 0, largeurPorte: 1.3,
    mur: { texture: "debout", couleur: "#5d7a4f" }, sol: "#b69468",
    meubles: [
      { t: "lit", x: -3.8, z: -3.6 }, { t: "lit", x: -1.5, z: -3.6 }, { t: "rideau", x: -2.65, z: -3.3, q: 1, w: 2.4 }, { t: "armoire", x: 2, z: -4.4, avec: "bouteilles" }, { t: "armoire", x: 3.6, z: -4.4, avec: "bouteilles" },
      { t: "bureau", x: 2.8, z: -0.6, q: 2 }, { t: "chaise", x: 2.8, z: -1.4 }, { t: "lampe", x: 3.3, z: -0.6, y: 0.82 }, { t: "chaise", x: 2.8, z: 0.3, q: 2 }, { t: "banc", x: -4.6, z: 2, q: 1 }, { t: "poele", x: 4.3, z: 2.8 },
      { t: "tableau", x: -4.95, z: -1, q: 1, w: 1.5, l: 0.8, y: 1.6, texte: "E.J. PAULSON\nDOCTEUR" }, { t: "fenetre", x: 4.95, z: -1.5, q: 3 }, { t: "lustre", x: 0, z: 0, y: 2.7 },
    ],
    gens: [{ x: 2.8, z: -1.4, g: 45 }, { x: -1.5, z: -1.8, g: 47, va: [-3.5, -1.8] }],
  },
};

// Le contour d'un meuble, en mètres.
export function emprise(m) {
  const base = MEUBLES[m.t];
  const w = m.w ?? base[0], d = m.d ?? base[1], h = m.h ?? base[2];
  const [lx, lz] = (m.q ?? 0) % 2 ? [d, w] : [w, d];
  return { x1: m.x - lx / 2, z1: m.z - lz / 2, x2: m.x + lx / 2, z2: m.z + lz / 2, w, d, h };
}

const EP = 0.5;
// Ce qui arrête le perso dans une pièce : les quatre murs, la porte restant ouverte, et les meubles.
export function solidesPiece(p) {
  const { w, d, h, u, largeurPorte: l } = p;
  const R = (x1, z1, x2, z2, y1, nom) => ({ poly: rect(x1, z1, x2, z2), y0: 0, y1, nom });
  const out = [
    R(-w / 2 - EP, -d / 2 - EP, w / 2 + EP, -d / 2, h, "mur"), R(-w / 2 - EP, -d / 2, -w / 2, d / 2 + EP, h, "mur"), R(w / 2, -d / 2, w / 2 + EP, d / 2 + EP, h, "mur"),
    R(-w / 2, d / 2, u - l / 2, d / 2 + EP, h, "mur"), R(u + l / 2, d / 2, w / 2, d / 2 + EP, h, "mur"),
  ];
  for (const m of p.meubles) {
    if (SANS_OBSTACLE.has(m.t)) continue;
    const e = emprise(m);
    out.push(R(e.x1, e.z1, e.x2, e.z2, PLAT.has(m.t) ? e.h : Math.max(e.h, 2), m.t));
  }
  return out;
}

/* Le perso est-il en train d'entrer par la porte de dehors ? Il est tout contre elle, il pousse vers elle. */
export function pousseLaPorte(e, corps) {
  const dx = corps.x - e.x, dz = corps.z - e.z;
  const devant = -(dx * e.nx + dz * e.nz);
  const cote = Math.abs(dx * e.nz - dz * e.nx);
  const pousse = corps.vx * e.nx + corps.vz * e.nz;
  return devant > -0.2 && devant < 0.75 && cote < e.l / 2 && pousse > 1;
}
// Et où il réapparaît en ressortant : devant la porte, sur le plancher.
export const devantLaPorte = (e) => [e.x - e.nx * 1.25, e.z - e.nz * 1.25];
// Dans la pièce, sort-il par le mur du sud ?
export const sortDeLaPiece = (p, corps) => {
  if (p.entrees) {
    // Plusieurs portes : est-on passé de l'autre côté de l'une d'elles, à son étage ?
    for (const e of p.entrees) {
      const dx = corps.x - e.lx, dz = corps.z - e.lz;
      const dedans = dx * e.nx + dz * e.nz, cote = Math.abs(dx * e.nz - dz * e.nx);
      if (dedans < -0.16 && dedans > -1.2 && cote < e.l / 2 + 0.2 && Math.abs(corps.y - e.ly) < 1) return e;
    }
    return null;
  }
  return corps.z > p.d / 2 + 0.05 && Math.abs(corps.x - p.u) < p.largeurPorte / 2 + 0.3;
};
export const entreeDansLaPiece = (p) => [p.u, p.d / 2 - 0.9];
// Une scène vide n'a pas de limites propres : les murs suffisent, mais on borne pour rester à côté de la porte.
export const limitesPiece = (p) => ({ minX: -p.w / 2 - 0.5, maxX: p.w / 2 + 0.5, minZ: -p.d / 2 - 0.5, maxZ: p.d / 2 + 1.5 });
