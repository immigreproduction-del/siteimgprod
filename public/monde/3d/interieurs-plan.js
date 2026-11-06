/* Armadillo en 3D — les intérieurs, sans aucun dessin : ce qu'il y a dans chaque pièce, et ce qui y arrête le perso. Rien ici ne dépend de Three.js ni de la page.
   Une pièce est une scène à part, centrée sur son origine : x vers l'est, z vers le sud, la porte toujours dans le mur du sud. On y entre en poussant la porte de dehors, on en sort de même.
   meubles : { t: le type, x, z, q: quarts de tour, ... }. Les dimensions de chaque type (largeur, profondeur, hauteur) sont dans MEUBLES ; w, d, h les changent. */
import { rect, versMonde, ORIGINE_SALOON, SALOON, sherifVersPlan } from "./plan.js";

export const MEUBLES = {
  comptoir: [3, 0.7, 1], etagere: [2, 0.38, 2.6], table: [1.2, 1.2, 0.78], tabouret: [0.36, 0.36, 0.7], chaise: [0.44, 0.44, 0.9], piano: [1.7, 0.7, 1.3], poele: [0.8, 0.8, 1.1],
  lit: [1.05, 2.05, 0.7], bureau: [1.6, 0.75, 0.82], armoire: [1.2, 0.55, 2.2], cercueil: [0.75, 2.05, 0.6], cercueilDebout: [0.75, 0.3, 2.05], coffre: [1.5, 0.7, 2.1], guichet: [3, 0.7, 2.2],
  banc: [1.8, 0.5, 0.9], tonneau: [0.9, 0.9, 0.95], caisse: [0.9, 0.9, 0.9], escalier: [1.4, 4, 3.3], fauteuil: [0.8, 0.9, 1.3], sacs: [1.2, 0.8, 0.8], billard: [2.5, 1.35, 0.88], estrade: [4.5, 2.2, 0.26],
  cellule: [3, 0.14, 2.5], mannequin: [0.5, 0.5, 1.7], table2: [1.6, 0.85, 0.78],
  // Le comptoir fait 1 m (et non 1,12 m) : l'œuf ne dépasse guère 0,9 m, 1,2 m avec un haut-de-forme.
  // Le caillebotis : l'estrade de lattes derrière un comptoir, qui rend sa taille à l'employé (40 cm). Sa marche fait la moitié : on la monte sans sauter, puis l'estrade.
  caillebotis: [3, 1.4, 0.4], marche: [0.6, 0.9, 0.2],
};
/* Le perso est un œuf de 0,9 m (jusqu'à 1,2 m avec un chapeau haut) : derrière un comptoir ou un bureau, il disparaît. Derrière un comptoir, il se tient donc sur un caillebotis (voir plus haut). Derrière un bureau, il est assis sur sa chaise : ses pieds sont à hauteur de l'assise (58 cm), un peu enfoncés pour qu'il s'y creuse, et le bureau (82 cm) lui laisse le buste. */
export const SUR_CHAISE = 0.46;
// Ce qui ne gêne pas le passage.
export const SANS_OBSTACLE = new Set(["tapis", "lustre", "miroir", "tableau", "fenetre", "rideau", "lampe", "tete", "roue", "crane"]);
/* Ce sur quoi on peut sauter : la hauteur de ce qu'on a sous les pieds. On saute d'environ un mètre, et l'on enjambe 26 cm : tout ce qui fait moins de 1,25 m s'atteint.
   Une chaise, un banc, un fauteuil : on monte sur l'assise, pas sur le dossier. Ce qui est trop haut pour qu'on y monte arrête jusqu'à 2 m au moins. */
const ASSISE = { chaise: 0.585, banc: 0.52, fauteuil: 0.5, tabouret: 0.7, lit: 0.62, cercueil: 0.6, billard: 0.88 };
const dessusMeuble = (t, h) => ASSISE[t] ?? (h <= 1.25 ? h : Math.max(h, 2));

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
    /* Le shérif est assis à son bureau, sur sa chaise ; son adjoint va et vient ; un prisonnier dans la cellule. qui : celui de la ville (gens.js), qu'on ne voit ici
       que s'il y est entré, avec son apparence ; assis : sur la chaise, pour de bon. */
    gens: [{ x: -2.3, z: 0.75, g: 4, y: SUR_CHAISE, qui: "le shérif", assis: true }, { x: 1.4, z: 0.9, g: 23, qui: "l'adjoint", va: [1.4, 2.7] }, { x: 3.2, z: -3.9, g: 17, qui: "le prisonnier" }],
  },
  hotel: {
    nom: "Hôtel", entree: { x: M(500, 283)[0], z: M(500, 283)[1], nx: 0, nz: -1, l: 1.6 }, w: 11, d: 10, h: 3.3, u: -1, largeurPorte: 1.5,
    mur: { texture: "clins", couleur: "#b98a55" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: 2.6, z: -2.5, w: 4 }, { t: "etagere", x: 2.6, z: -4.8, w: 3.6, avec: "cles" },
      { t: "caillebotis", x: 2.6, z: -3.67, w: 3.6, d: 1.78 }, { t: "marche", x: 0.5, z: -3.67, w: 0.6, d: 1 },
      { t: "tapis", x: 0, z: 1.2, w: 4.5, d: 3.2, couleur: "#3f5f6a" }, { t: "table", x: 0, z: 1.2, avec: "verres" }, { t: "chaise", x: -1.1, z: 1.2, q: 1 }, { t: "chaise", x: 1.1, z: 1.2, q: 3 },
      { t: "banc", x: 4.7, z: 2, q: 3 }, { t: "lustre", x: 0, z: 0, y: 2.6 }, { t: "tableau", x: -1.5, z: -4.95, w: 1.5, l: 1, y: 1.6, texte: "CHAMBRES\n5 KP LA NUIT" }, { t: "fenetre", x: 5.45, z: -1, q: 3 }, { t: "fenetre", x: -5.45, z: 2.5, q: 1 },
    ],
    gens: [{ x: 2.6, z: -4.29, g: 7, va: [1.4, -4.29] }, { x: 1.1, z: 2.2, g: 12 }, { x: -2, z: -4.25, g: 61, y: 3.3, va: [4, -4.25] }, { x: 1.6, z: 0.8, g: 63, y: 3.3 }],
    // Trois chambres sur le couloir, un escalier clos qui y mène.
    etage: {
      h: 3.3, papier: ["#4c2a24", "#68402f"], rideau: "#3f5a6a",
      esc: { x1: -5.35, x2: -4, z0: 1.3, z1: -3.5, cotes: [0, 1] },
      cloisons: [[-3.7, -3.5, 5.5, -3.5, [1.7, 4.9, 7.9]], [-3.7, -3.5, -3.7, 1.3, []], [-5.5, 1.3, -3.7, 1.3, []], [-0.2, -3.5, -0.2, 5, []], [2.8, -3.5, 2.8, 5, []]],
      meubles: [
        { t: "lit", x: -2.2, z: 3.8, a: Math.PI, couv: "#8a3a30" }, { t: "commode", x: -3, z: -3.15 }, { t: "chaise", x: -1, z: 1.2, a: 0.5 }, { t: "tapis", x: -2.2, z: 1.4, w: 1.8, d: 1.2, c: "#7a3a2a" },
        { t: "coffre", x: -4.6, z: 4.5 },
        { t: "lit", x: 1.3, z: 3.8, a: Math.PI, couv: "#3f5a6a" }, { t: "commode", x: 2, z: -3.15 }, { t: "chaise", x: 0.4, z: -0.5, a: -0.6 }, { t: "tapis", x: 1.3, z: 1.4, w: 1.8, d: 1.2, c: "#3f5a6a", c2: "#2f4450" },
        { t: "lit", x: 4.15, z: 3.8, a: Math.PI, couv: "#6a5a30" }, { t: "commode", x: 3.6, z: -3.15 }, { t: "armoire", x: 5.2, z: 0.6, a: -Math.PI / 2 },
        { t: "tapis", x: 1, z: -4.25, w: 8, d: 0.9, c: "#5a2a24", c2: "#6e3a2a" }, { t: "coffre", x: 4.8, z: -4.68 },
      ],
      fenetres: [[2, 7.7], [2, 4.2], [2, 1.35], [1, 0.75], [1, 6], [3, 2], [0, 1.6]],
      lampes: [[-2.2, 0.5], [1.3, 0.5], [4.1, 0.5], [1, -4.25]],
    },
  },
  armurier: {
    nom: "Armurier", entree: { x: M(581.5, 283)[0], z: M(581.5, 283)[1], nx: 0, nz: -1, l: 1.3 }, w: 7, d: 10, h: 3.3, u: 0, largeurPorte: 1.2,
    mur: { texture: "clins", couleur: "#cfc6d6" }, sol: "#8b6239",
    meubles: [
      { t: "comptoir", x: 0, z: -1.8, w: 5 }, { t: "etagere", x: 0, z: -4.8, w: 6, avec: "fusils" }, { t: "caillebotis", x: 0, z: -3.32, w: 4.4, d: 2.48 }, { t: "marche", x: 2.5, z: -2.7, w: 0.6, d: 0.8 }, { t: "etagere", x: -3.28, z: 1.8, q: 1, w: 4, avec: "fusils" }, { t: "etagere", x: 3.28, z: 1.8, q: 3, w: 4, avec: "boites" },
      { t: "caisse", x: 2.7, z: -3.6, w: 0.8, h: 0.8, d: 0.8 }, { t: "caisse", x: -2.7, z: -3.7, w: 0.8, h: 0.8, d: 0.8 }, { t: "lustre", x: 0, z: 0, y: 2.6 }, { t: "lampe", x: -1.6, z: -1.8, y: 1 },
    ],
    gens: [{ x: 0, z: -3.7, g: 6, va: [1.8, -3.7] }],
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
      { t: "guichet", x: 0, z: -1.4, w: 6.8 }, { t: "etagere", x: 0, z: -3.8, w: 6, avec: "lettres" }, { t: "caillebotis", x: 0.25, z: -2.62, w: 4, d: 1.88 }, { t: "caisse", x: 2.7, z: -2.7, w: 0.7, h: 0.7, d: 0.7 }, { t: "sacs", x: -2.4, z: -2.8 },
      { t: "banc", x: -3.15, z: 2, q: 1 }, { t: "table2", x: 2.6, z: 1.6, q: 1 }, { t: "lustre", x: 0, z: 1, y: 2.4 },
    ],
    gens: [{ x: 0.2, z: -3.2, g: 13, va: [-1.2, -3.2] }],
  },
  pompes: {
    nom: "Pompes funèbres", entree: { x: M(756, 283)[0], z: M(756, 283)[1], nx: 0, nz: -1, l: 1.5 }, w: 7, d: 11, h: 3.3, u: 0, largeurPorte: 1.4,
    mur: { texture: "clins", couleur: "#34506e" }, sol: "#6a4e34",
    meubles: [
      { t: "cercueil", x: -1.7, z: 0.2 }, { t: "cercueil", x: 1.7, z: 0.2 }, { t: "cercueil", x: 0, z: -3 }, { t: "cercueilDebout", x: -3, z: -5.1 }, { t: "cercueilDebout", x: -2, z: -5.1 }, { t: "cercueilDebout", x: 2.5, z: -5.1 },
      { t: "bureau", x: 2.2, z: 3.8, q: 2 }, { t: "chaise", x: 2.2, z: 3 }, { t: "lustre", x: 0, z: 0, y: 2.5 }, { t: "tableau", x: 0, z: -5.45, w: 1.6, l: 0.8, y: 1.5, texte: "ELDIN GRUBB\nÀ VOTRE SERVICE" }, { t: "rideau", x: -3.45, z: 2, q: 1, w: 2 },
    ],
    // Le croque-mort est assis à son bureau, sur sa chaise.
    gens: [{ x: 2.2, z: 3, g: 15, y: SUR_CHAISE, qui: "le croque-mort", assis: true }],
  },
  feed: {
    nom: "Feed & Seed", entree: { x: M(307.5, 455)[0], z: M(307.5, 455)[1], nx: 0.686, nz: 0.727, l: 1.7 }, w: 10, d: 9, h: 3.4, u: 0, largeurPorte: 1.5,
    mur: { texture: "clins", couleur: "#c09a64" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: -2.2, z: -2.1, w: 4 }, { t: "etagere", x: -2.2, z: -4.3, w: 4, avec: "boites" }, { t: "caillebotis", x: -2.2, z: -3.22, w: 3.6, d: 1.68 }, { t: "marche", x: -0.15, z: -3.22, w: 0.5, d: 0.9 }, { t: "sacs", x: 3.2, z: -3.7 }, { t: "sacs", x: 3.2, z: -2.6 }, { t: "sacs", x: 4.2, z: -3.2 }, { t: "sacs", x: 4.2, z: 1 }, { t: "sacs", x: 4.2, z: 2.1 },
      { t: "tonneau", x: -4.3, z: 2 }, { t: "tonneau", x: -4.3, z: 3.1 }, { t: "caisse", x: 1.8, z: 3 }, { t: "lustre", x: 0, z: 0, y: 2.7 },
    ],
    gens: [{ x: -2.2, z: -3.8, g: 18, va: [-0.8, -3.8] }],
  },
  magasin: {
    nom: "General Store", entree: { x: M(456.5, 457)[0], z: M(456.5, 457)[1], nx: -0.714, nz: 0.7, l: 2 }, w: 13, d: 10, h: 3.5, u: 0, largeurPorte: 1.8,
    mur: { texture: "clins", couleur: "#c9a25a" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: -1, z: -2.2, w: 6 }, { t: "caillebotis", x: -0.95, z: -3.52, w: 5.7, d: 2.08 }, { t: "marche", x: 2.15, z: -3.52, w: 0.5, d: 1 }, { t: "comptoir", x: -5.4, z: -0.2, q: 1, w: 3.4 }, { t: "etagere", x: -1, z: -4.8, w: 9, avec: "boites" }, { t: "etagere", x: -6.3, z: 0.6, q: 1, w: 3.6, avec: "bouteilles" }, { t: "etagere", x: 6.3, z: -1, q: 3, w: 6, avec: "boites" },
      { t: "tonneau", x: 3, z: 0.2 }, { t: "tonneau", x: 3.1, z: 1.3 }, { t: "sacs", x: 5.3, z: 2.6 }, { t: "caisse", x: -3.2, z: 3.5 }, { t: "caisse", x: 3.5, z: 3.6 }, { t: "table2", x: 0.4, z: 1.2 }, { t: "mannequin", x: -2.2, z: 1.3 }, { t: "lustre", x: -1, z: 0, y: 2.8 },
    ],
    gens: [{ x: -1, z: -3.95, g: 19, va: [1.6, -3.95], qui: "l'épicier" }, { x: 2.8, z: 2, g: 24, va: [0.4, 2.3] }, { x: 0.5, z: 3, g: 69, y: 3.5, va: [2.5, -1.5] }],
    etage: {
      h: 3.5, papier: ["#57482c", "#6c5a36"], rideau: "#6a5a30",
      esc: { x1: 4.4, x2: 5.75, z0: -4.2, z1: 0.3, cotes: [1, 0] },
      gardes: [[[4.3, 0.3], [4.3, -4.2]], [[4.3, -4.2], [5.85, -4.2]], [[5.85, -4.2], [5.85, 0.3]]],
      cloisons: [[-1, -5, -1, 5, [7]]],
      meubles: [
        { t: "rayons", x: 1.8, z: -4.7, w: 2.4 }, { t: "caisse", x: 0.2, z: 0.2, a: 0.2 }, { t: "caisse", x: 1.2, z: 0.3, s: 0.62, a: -0.2 }, { t: "caisse", x: 0.3, z: 1.3, s: 0.68, a: 0.5 },
        { t: "tonneau", x: 3, z: 3.8 }, { t: "tonneau", x: 3.9, z: 3.9 }, { t: "tonneau", x: 3.4, z: 2.9 }, { t: "sacs", x: 0.9, z: 4 }, { t: "sacs", x: 5.3, z: 3.7 },
        { t: "caisse", x: 2.8, z: -2.9, a: 0.1 }, { t: "caisse", x: 2.7, z: -1.8, s: 0.6, a: -0.3 },
        { t: "lit", x: -3.8, z: 3.8, a: Math.PI, couv: "#6a4a3a" }, { t: "commode", x: -2.2, z: -4.7 }, { t: "armoire", x: -6.1, z: -0.5, a: Math.PI / 2 }, { t: "chaise", x: -2.2, z: 2, a: 0.8 }, { t: "tapis", x: -3.8, z: 1, w: 2.2, d: 1.5, c: "#6a4a3a", c2: "#54392a" },
        { t: "table", x: -3.8, z: -2.4 }, { t: "chaise", x: -5, z: -2.4, a: Math.PI / 2 }, { t: "chaise", x: -2.6, z: -2.4, a: -Math.PI / 2 },
      ],
      fenetres: [[2, 4.5], [2, 10.3], [0, 2.7], [0, 7.5], [1, 7.5], [3, 4]],
      lampes: [[1.5, 1], [-3.8, 0.5]],
    },
  },
  banque: {
    nom: "Banque", entree: { x: M(590, 430)[0], z: M(590, 430)[1], nx: 0, nz: 1, l: 1.8 }, w: 15, d: 10, h: 4, u: 0, largeurPorte: 1.7,
    mur: { texture: "briques", couleur: "#ab5e40" }, sol: "#a97c4d",
    meubles: [
      { t: "guichet", x: -1.2, z: -1.1, w: 12.4 }, { t: "coffre", x: 0, z: -4.5 }, { t: "bureau", x: -4.6, z: -4.1 }, { t: "chaise", x: -4.6, z: -4.72 }, { t: "bureau", x: 4.2, z: -4.1 }, { t: "chaise", x: 4.2, z: -4.72 },
      // Les caissiers montent sur un caillebotis derrière le guichet, avec une marche à chaque bout.
      { t: "caillebotis", x: -0.3, z: -2.49, w: 8.2, d: 2.22 }, { t: "marche", x: -4.65, z: -2.49, w: 0.5, d: 0.9 }, { t: "marche", x: 4.05, z: -2.49, w: 0.5, d: 0.9 },
      { t: "tapis", x: 0, z: 2, w: 5, d: 4.4, couleur: "#3f6a4a" }, { t: "banc", x: -6.9, z: 2.6, q: 1 }, { t: "banc", x: 6.9, z: 2.6, q: 3 }, { t: "lustre", x: 0, z: 1.5, y: 3.1 }, { t: "lustre", x: 0, z: -3, y: 3.1 },
      { t: "tableau", x: -7.45, z: -3.5, q: 1, w: 1.6, l: 1, y: 1.8, texte: "BANK OF\nARMADILLO" },
    ],
    gens: [{ x: -3, z: -2.8, g: 26, va: [-1.2, -2.8] }, { x: 3.2, z: -2.8, g: 28 }, { x: 0, z: 1, g: 31 }, { x: 2, z: -3.5, g: 65, y: 4 + SUR_CHAISE }, { x: -3, z: -1.9, g: 67, y: 4, va: [-6, -1.9] }],
    etage: {
      h: 4, papier: ["#2c4034", "#3e5a48"], rideau: "#2f4a3a",
      esc: { x1: 5.7, x2: 7.1, z0: -4.2, z1: 1, cotes: [1, 0] },
      cloisons: [[5.5, -5, 5.5, 5, [8]], [-1.5, -5, -1.5, 5, [5]]],
      meubles: [
        { t: "bureau", x: 2, z: -2.6 }, { t: "chaise", x: 2, z: -3.5, a: Math.PI }, { t: "rayons", x: 2, z: -4.72, w: 2.4 }, { t: "chaise", x: 1.2, z: -1.4 }, { t: "chaise", x: 2.8, z: -1.4 },
        { t: "tapis", x: 2, z: -1.8, w: 4, d: 3.2, c: "#3f6a4a", c2: "#2f5038" }, { t: "poele", x: 4.8, z: 3.8 }, { t: "armoire", x: -0.8, z: 4.6, a: Math.PI }, { t: "table", x: 2, z: 2.6 }, { t: "chaise", x: 0.9, z: 2.6, a: Math.PI / 2 }, { t: "chaise", x: 3.1, z: 2.6, a: -Math.PI / 2 },
        { t: "rayons", x: -5.9, z: -3.4, w: 2.4 }, { t: "rayons", x: -3.3, z: -3.4, w: 2.4 }, { t: "rayons", x: -5.9, z: -0.6, w: 2.4 }, { t: "rayons", x: -3.3, z: -0.6, w: 2.4 }, { t: "rayons", x: -5.9, z: 2, w: 2.4 }, { t: "rayons", x: -3.3, z: 2, w: 2.4 },
        { t: "caisse", x: -6.9, z: 4.3, s: 0.62 }, { t: "coffre", x: 6.5, z: 4.66 },
      ],
      fenetres: [[2, 5.5], [2, 12], [0, 9.5], [0, 3], [3, 5], [1, 8]],
      lampes: [[2, -1], [2, 2.6], [-4.5, -1.9], [-4.5, 3.4], [6.5, 3]],
    },
  },
  maisonBleue: {
    nom: "Rooms", entree: { x: M(733, 430)[0], z: M(733, 430)[1], nx: 0, nz: 1, l: 1.4 }, w: 9, d: 9, h: 3.2, u: 0, largeurPorte: 1.25,
    mur: { texture: "clins", couleur: "#5f87a0" }, sol: "#96683b",
    meubles: [
      { t: "lit", x: -3.2, z: -3 }, { t: "lit", x: 3.2, z: -3 }, { t: "armoire", x: 0, z: -4.1 }, { t: "table", x: 0, z: 0.4, avec: "verres" }, { t: "chaise", x: -1.1, z: 0.4, q: 1 }, { t: "chaise", x: 1.1, z: 0.4, q: 3 }, { t: "tapis", x: 0, z: 0.4, w: 3, d: 2.6, couleur: "#8e3425" }, { t: "poele", x: -3.8, z: 2.2 }, { t: "fenetre", x: 4.45, z: 0, q: 3 }, { t: "lustre", x: 0, z: 0, y: 2.5 },
    ],
    gens: [{ x: 1.1, z: 1.5, g: 33 }, { x: -1, z: 2, g: 71, y: 3.2 }],
    etage: {
      h: 3.2, papier: ["#39505c", "#4a6673"], rideau: "#5f4a30",
      esc: { x1: 3, x2: 4.35, z0: 3.2, z1: -1.2, cotes: [1, 0] },
      gardes: [[[2.9, -1.2], [2.9, 3.2]], [[2.9, 3.2], [4.5, 3.2]]],
      cloisons: [[-4.5, 0, 2.9, 0, [6]]],
      meubles: [
        { t: "lit", x: -3.4, z: -3.3, couv: "#8a3a30" }, { t: "lit", x: 0.9, z: -3.3, couv: "#3f5a6a" }, { t: "commode", x: -1.2, z: -4.2 }, { t: "chaise", x: 0, z: -1, a: 0.7 }, { t: "tapis", x: -1.5, z: -1.8, w: 2, d: 1.4, c: "#7a3a2a" },
        { t: "lit", x: -3.6, z: 3.3, a: Math.PI, couv: "#6a5a30" }, { t: "armoire", x: -4.15, z: 1, a: Math.PI / 2 }, { t: "table", x: 0.9, z: 2.6 }, { t: "chaise", x: -0.3, z: 2.6, a: Math.PI / 2 }, { t: "tapis", x: -1, z: 2.2, w: 2, d: 1.4, c: "#3f5a6a", c2: "#2f4450" },
      ],
      fenetres: [[0, 3.1], [2, 6.9], [2, 3.5], [3, 6.5], [3, 2.5], [1, 7.6]],
      lampes: [[-1.5, -2], [-1, 2.4]],
    },
  },
  essai: {
    nom: "Assay Office", entree: { x: M(881, 346)[0], z: M(881, 346)[1], nx: 1, nz: 0, l: 1.3 }, w: 7.5, d: 9, h: 3, u: 0, largeurPorte: 1.15,
    mur: { texture: "clins", couleur: "#7c3a2e" }, sol: "#8b6239",
    meubles: [
      { t: "comptoir", x: 0, z: -1.6, w: 5 }, { t: "etagere", x: 0, z: -4.3, w: 6, avec: "bouteilles" }, { t: "caillebotis", x: 0, z: -2.97, w: 4.8, d: 2.18 }, { t: "marche", x: -2.7, z: -2.97, w: 0.6, d: 1 }, { t: "coffre", x: 3, z: -3.5, w: 1.1, d: 0.7, h: 1.5 }, { t: "table2", x: -2.6, z: 1.8, q: 1 }, { t: "lampe", x: -2.6, z: 1.6, y: 0.78 }, { t: "lustre", x: 0, z: 0, y: 2.4 },
    ],
    gens: [{ x: 0, z: -3.4, g: 35 }],
  },
  cadastre: {
    nom: "Land Office", entree: { x: M(879, 413)[0], z: M(879, 413)[1], nx: 1, nz: 0, l: 1.3 }, w: 7.5, d: 9, h: 3, u: 0, largeurPorte: 1.15,
    mur: { texture: "clins", couleur: "#8f877b" }, sol: "#8b6239",
    meubles: [
      { t: "bureau", x: -1.8, z: -2.2, q: 2 }, { t: "chaise", x: -1.8, z: -3 }, { t: "etagere", x: 0, z: -4.1, w: 6.4, avec: "livres" }, { t: "table2", x: 2, z: 0, q: 1 }, { t: "tableau", x: -3.7, z: 0.5, q: 1, w: 2.4, l: 1.3, y: 1.2, texte: "CHOLLA SPRINGS\nPARCELLES" }, { t: "lustre", x: 0, z: 0, y: 2.4 },
    ],
    // Le greffier est assis à son bureau, sur sa chaise.
    gens: [{ x: -1.8, z: -3, g: 37, y: SUR_CHAISE }],
  },
  /* La gare : la salle d'attente qu'on traverse en descendant du train, dans l'intro de RDR1. Deux portes face à face, celle de la rue au sud
     de la pièce, celle du quai au nord ; le papier peint à losanges sur un lambris sombre, la roue de chariot en lustre, les longs bancs contre
     les murs, le crâne de longhorn au-dessus de la porte de la rue, le guichet au fond, côté marchandises. Même disposition que ce qu'on voit
     de dehors par les portes ouvertes (batiments.js, salleDAttente). La pièce est tournée : son sud est l'est de la ville. */
  gare: {
    nom: "Gare", entree: { x: M(179, 299)[0], z: M(179, 299)[1], nx: -1, nz: 0, l: 2.4 }, w: 14, d: 5.9, h: 3.8, u: 0, largeurPorte: 2.2,
    porteNord: { u: 0, l: 2.3 },
    entrees: [
      { x: M(179, 299)[0], z: M(179, 299)[1], nx: -1, nz: 0, l: 2.4, lx: 0, lz: 2.95, ln: [0, -1], ly: 0 },
      { x: M(134, 299)[0], z: M(134, 299)[1], nx: 1, nz: 0, l: 2.5, lx: 0, lz: -2.95, ln: [0, 1], ly: 0 },
    ],
    mur: { texture: "planches", couleur: "#cdb98f", papier: true, base: "#55361f" }, sol: "#6b4628",
    meubles: [
      { t: "guichet", x: 4.6, z: 0, q: 3, w: 5.2 }, { t: "etagere", x: 6.78, z: 0, q: 3, w: 4.6, avec: "lettres" }, { t: "caillebotis", x: 5.78, z: 0, q: 3, w: 3.1, d: 1.6 }, { t: "marche", x: 5.78, z: 1.86, q: 3, w: 0.6, d: 0.9 },
      { t: "banc", x: -3.68, z: 2.65, q: 2, w: 3.85 }, { t: "banc", x: 2.8, z: 2.65, q: 2, w: 2.1 },
      { t: "banc", x: -3.73, z: -2.65, w: 3.75 }, { t: "banc", x: 2.88, z: -2.65, w: 2.05 },
      { t: "banc", x: -4, z: -0.3, q: 2, w: 2.6 }, { t: "banc", x: -4, z: 0.3, w: 2.6 },
      { t: "roue", x: 0, z: 0, y: 2.65 }, { t: "crane", x: 1.75, z: 2.92, q: 2, y: 2.95 },
      { t: "fenetre", x: 2.5, z: 2.9, q: 2 }, { t: "fenetre", x: -2.5, z: 2.9, q: 2 }, { t: "fenetre", x: 4.6, z: 2.9, q: 2 }, { t: "fenetre", x: -4.6, z: 2.9, q: 2 },
      { t: "fenetre", x: 4.6, z: -2.9 }, { t: "fenetre", x: -4.3, z: -2.9 }, { t: "fenetre", x: -6.95, z: 0, q: 1 },
      { t: "tableau", x: -2.1, z: -2.92, w: 0.6, l: 0.8, y: 1.55, texte: "WANTED\nDEAD OR\nALIVE" }, { t: "tableau", x: -2.85, z: -2.92, w: 0.55, l: 0.7, y: 1.45, texte: "S.W.R.R.\nHORAIRES" },
      { t: "tableau", x: 3.45, z: 2.92, q: 2, w: 0.55, l: 0.75, y: 1.5, texte: "BAL\nSAMEDI\nAU SALOON" },
      { t: "caisse", x: -6.3, z: 2.2 }, { t: "tonneau", x: -6.3, z: -2.2 },
    ],
    gens: [{ x: 5.8, z: -0.6, g: 39, va: [5.8, 0.9] }, { x: -3.2, z: -2.25, g: 41 }, { x: -4.6, z: 0.75, g: 43 }, { x: 2.2, z: 2.1, g: 44, va: [-1.2, 1.4] }],
  },
  /* Le dispensaire : tout le bâtiment, le corps et son annexe (batiments.js, docteur et annexe ; plan.js pour leur emprise). La pièce est tournée comme la gare :
     son sud est la rue, à l'est de la ville, et son est le nord de la ville, où est l'annexe. Elle fait leur largeur à tous deux (13 m) et leur profondeur (10 m).
     Une cloison, percée d'une porte, sépare la pièce du docteur de la salle de soins de l'annexe. Le mur de gauche, en entrant, est celui de la capture 54 :
     la grande réclame rouge, l'établi et ses flacons, les caisses et la malle dessous, le comptoir et la sacoche du médecin, et dans l'angle le secrétaire,
     sa machine à écrire et sa chaise. Derrière, la porte de service donne sur le quai. Les fenêtres sont celles de dehors, à leur place. */
  docteur: (() => {
    // Les deux portes de dehors (plan.js : la porte au milieu de face.de et face.a ; batiments.js : celle de derrière) ; la pièce est centrée sur le bâtiment entier.
    const DEVANT = M(168, 493.5), DERRIERE = M(92, 505), Y0 = 480.5, X0 = 130, E = 0.135;
    const dans = (px, py) => [+((Y0 - py) * E).toFixed(3), +((px - X0) * E).toFixed(3)];
    const [uDevant] = dans(168, 493.5), [uDerriere] = dans(92, 505), d = 10.26;
    return {
      nom: "Docteur", entree: { x: DEVANT[0], z: DEVANT[1], nx: -1, nz: 0, l: 1.3 }, w: 13.1, d, h: 3.6, u: uDevant, largeurPorte: 1.1,
      porteNord: { u: uDerriere, l: 1 },
      entrees: [
        { x: DEVANT[0], z: DEVANT[1], nx: -1, nz: 0, l: 1.3, lx: uDevant, lz: d / 2, ln: [0, -1], ly: 0 },
        { x: DERRIERE[0], z: DERRIERE[1], nx: 1, nz: 0, l: 1.2, lx: uDerriere, lz: -d / 2, ln: [0, 1], ly: 0 },
      ],
      // Un enduit gris vert au-dessus d'un lambris sombre, comme sur le vrai ; un plancher brun.
      mur: { texture: "enduit", couleur: "#8d8a6c", base: "#4f3524" }, sol: "#8a6040",
      meubles: [
        // Le mur de gauche (capture 54).
        { t: "reclame", x: -6.5, z: 1.1, q: 1, w: 1.7, h: 2.25, y: 1.15 },
        { t: "etabli", x: -6.27, z: 0.7, q: 1, w: 4.6 },
        { t: "caisse", x: -5.95, z: 2.55, w: 0.75, d: 0.75, h: 0.75 }, { t: "malle", x: -5.95, z: 1.45, q: 1 }, { t: "caisse", x: -5.92, z: 0.35, w: 0.68, d: 0.68, h: 0.68 },
        { t: "comptoirSoins", x: -4.95, z: -1.75, q: 1 },
        { t: "secretaire", x: -5.75, z: -4.75 }, { t: "chaise", x: -5.6, z: -3.9, q: 2 },
        { t: "fenetre", x: -6.5, z: 3.9, q: 1 },
        // Le fond, sur le quai : la porte de service, entre le tas de planches et les tonneaux du quai, une fenêtre, le diplôme, le poêle de la salle d'attente (son tuyau sort du toit plat, dehors).
        { t: "fenetre", x: -1.2, z: -5.08 }, { t: "tableau", x: 0.1, z: -5.08, w: 0.9, l: 0.65, y: 1.6, texte: "DR S. JAMES\nMÉDECIN" },
        { t: "poele", x: 1.4, z: -3.6 },
        // L'attente, côté rue : un banc sous chaque fenêtre de la façade, un autre contre la cloison, une chaise devant le comptoir.
        { t: "fenetre", x: -3.97, z: 5.08, q: 2 }, { t: "fenetre", x: 0.32, z: 5.08, q: 2 },
        { t: "banc", x: -3.97, z: 4.8, q: 2, w: 1.6 }, { t: "banc", x: 2.12, z: 3.4, q: 3, w: 1.8 }, { t: "chaise", x: -4, z: -1.5, q: 3 },
        { t: "etagere", x: 2.2, z: -3, q: 3, w: 1.6, h: 2.2, avec: "livres" },
        { t: "tapis", x: -1.4, z: 2.4, w: 3, d: 2, couleur: "#6a2f28" }, { t: "lustre", x: -2.2, z: 0.3, y: 2.8 },
        // La cloison : la porte de la salle de soins est près de la rue, en face de l'entrée.
        { t: "cloison", x: 2.5, z: -2.665, q: 1, w: 4.93, porte: -1 }, { t: "cloison", x: 2.5, z: 3.065, q: 1, w: 4.13, porte: 1, linteau: 1.2 },
        // La salle de soins, dans l'annexe : la table d'examen sous sa lampe, deux lits la tête au mur, l'armoire aux flacons, la cuvette et son broc.
        { t: "examen", x: 4.4, z: 2.6 }, { t: "lustre", x: 4.4, z: 2.4, y: 2.75 },
        { t: "table2", x: 6.27, z: 3.4, q: 1, w: 0.9, d: 0.55 },
        { t: "lit", x: 5.5, z: -0.6, q: 3 }, { t: "lit", x: 5.5, z: -4, q: 3 }, { t: "chaise", x: 3.6, z: -1.6, q: 1 },
        { t: "armoire", x: 2.875, z: -3.4, q: 1, avec: "bouteilles" }, { t: "lavabo", x: 3.8, z: -4.86 },
        { t: "fenetre", x: 6.5, z: 1, q: 3 }, { t: "fenetre", x: 6.5, z: 3.6, q: 3 }, { t: "fenetre", x: 4.59, z: -5.08 }, { t: "fenetre", x: 4.82, z: 5.08, q: 2 },
        { t: "portePleine", x: 6.5, z: -2, q: 3 }, { t: "lustre", x: 4.6, z: -2.2, y: 2.85 },
      ],
      // Le docteur est assis à son secrétaire, sur sa chaise ; un patient va de la salle d'attente à la salle de soins.
      gens: [{ x: -5.6, z: -3.9, g: 45, y: SUR_CHAISE, qui: "le docteur", assis: true }, { x: 0.8, z: 0.4, g: 47, va: [4, 0.4] }],
    };
  })(),
};
/* Les meubles du dispensaire (dispensaire-dedans.js pour leur dessin) : la réclame, l'établi, la malle, le comptoir du médecin, le secrétaire,
   les cloisons, la table d'examen, la cuvette, et une porte fermée. */
Object.assign(MEUBLES, {
  reclame: [1.5, 0.04, 2], etabli: [4.6, 0.55, 0.95], malle: [0.95, 0.6, 0.95], comptoirSoins: [2.5, 0.7, 1], secretaire: [1.5, 0.75, 1.25],
  cloison: [1, 0.16, 3.6], examen: [0.75, 1.9, 0.85], lavabo: [0.8, 0.5, 0.85], portePleine: [1, 0.05, 2.2],
});
SANS_OBSTACLE.add("reclame").add("portePleine");

// Le contour d'un meuble, en mètres.
export function emprise(m) {
  const base = MEUBLES[m.t];
  const w = m.w ?? base[0], d = m.d ?? base[1], h = m.h ?? base[2];
  const [lx, lz] = (m.q ?? 0) % 2 ? [d, w] : [w, d];
  return { x1: m.x - lx / 2, z1: m.z - lz / 2, x2: m.x + lx / 2, z2: m.z + lz / 2, w, d, h };
}

const EP = 0.5;
// Ce qui arrête le perso dans une pièce : les quatre murs, la porte restant ouverte, et les meubles.
export const nbMarches = (e) => Math.round(e.h / 0.18);
// Le plancher du haut autour de sa trémie : quatre morceaux au plus.
export function trouEtage(p) {
  const { w, d, etage: e } = p, s = e.esc;
  let x1 = s.x1 - 0.1, x2 = s.x2 + 0.1;
  if (x1 + w / 2 < 0.4) x1 = -w / 2;
  if (w / 2 - x2 < 0.4) x2 = w / 2;
  const z1 = Math.min(s.z0, s.z1), z2 = Math.max(s.z0, s.z1);
  const morceaux = [[-w / 2, -d / 2, x1, d / 2], [x2, -d / 2, w / 2, d / 2], [x1, -d / 2, x2, z1], [x1, z2, x2, d / 2]].filter(([a, b, c, f]) => c - a > 0.03 && f - b > 0.03);
  return { x1, x2, z1, z2, morceaux };
}
export function marchesEtage(e) {
  const n = nbMarches(e), s = e.esc, dz = (s.z1 - s.z0) / n, dy = e.h / n;
  return Array.from({ length: n }, (_, k) => {
    const za = s.z0 + k * dz, zb = za + dz;
    return { poly: rect(s.x1, Math.min(za, zb), s.x2, Math.max(za, zb)), y0: 0, y1: (k + 1) * dy, nom: "marche" };
  });
}
export const DIM_ETAGE = { lit: [1.1, 2.1, 1.2], commode: [1.05, 0.52, 1.2], chaise: [0.44, 0.44, 1], bureau: [1.7, 0.84, 1], armoire: [1.28, 0.58, 2.2], caisse: [0.8, 0.8, 1], tonneau: [0.7, 0.7, 1], rayons: [2.4, 0.45, 2.2], table: [1.24, 1.24, 1], poele: [0.72, 0.72, 2], sacs: [1.2, 0.9, 0.8], coffre: [0.92, 0.54, 0.7] };
export const murHaut = (p) => (p.etage ? p.etage.h + 3.2 : p.h);
function solidesEtage(p) {
  const e = p.etage, H = e.h, HM = H + 3.2, s = e.esc, out = [];
  const bande = (a, b, ep, y0, y1, nom) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / L) * ep * 0.5, nz = ((b[0] - a[0]) / L) * ep * 0.5;
    out.push({ poly: [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y0, y1, nom });
  };
  out.push(...marchesEtage(e));
  for (const [x1, z1, x2, z2] of trouEtage(p).morceaux) out.push({ poly: rect(x1, z1, x2, z2), y0: H - 0.25, y1: H, nom: "plancher" });
  for (const [a, b] of e.gardes || []) bande(a, b, 0.14, H, H + 1.2, "balustrade");
  (s.cotes || [1, 1]).forEach((c, k) => {
    if (!c) return;
    const x = k ? s.x2 + 0.03 : s.x1 - 0.03;
    bande([x, s.z0], [x, s.z1], 0.1, 0, H + 1.1, "rampe");
  });
  for (const [x1, z1, x2, z2, portes] of e.cloisons || []) {
    const L = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / L, uz = (z2 - z1) / L;
    let u = 0;
    for (const t of [...portes].sort((a, b) => a - b)) {
      if (t - 0.5 > u) bande([x1 + ux * u, z1 + uz * u], [x1 + ux * (t - 0.5), z1 + uz * (t - 0.5)], 0.16, H, HM + 30, "cloison");
      u = t + 0.5;
    }
    if (L > u) bande([x1 + ux * u, z1 + uz * u], [x2, z2], 0.16, H, HM + 30, "cloison");
  }
  for (const m of e.meubles) {
    const dim = DIM_ETAGE[m.t];
    if (!dim) continue;
    const tourne = Math.abs(Math.sin(m.a ?? 0)) > 0.7;
    const lx = (tourne ? dim[1] : dim[0]) / 2, lz = (tourne ? dim[0] : dim[1]) / 2;
    out.push({ poly: rect(m.x - lx, m.z - lz, m.x + lx, m.z + lz), y0: H, y1: H + dessusMeuble(m.t, dim[2]), nom: m.t });
  }
  return out;
}
export function solidesPiece(p) {
  const { w, d, u, largeurPorte: l } = p;
  const h = murHaut(p), H_MUR = h + 30;
  const R = (x1, z1, x2, z2, y1, nom) => ({ poly: rect(x1, z1, x2, z2), y0: 0, y1, nom });
  // Le mur du nord est plein, sauf si la pièce a une seconde porte de ce côté (la gare : celle du quai).
  const pn = p.porteNord;
  const nord = pn ? [R(-w / 2 - EP, -d / 2 - EP, pn.u - pn.l / 2, -d / 2, H_MUR, "mur"), R(pn.u + pn.l / 2, -d / 2 - EP, w / 2 + EP, -d / 2, H_MUR, "mur")] : [R(-w / 2 - EP, -d / 2 - EP, w / 2 + EP, -d / 2, H_MUR, "mur")];
  const out = [
    ...nord, R(-w / 2 - EP, -d / 2, -w / 2, d / 2 + EP, H_MUR, "mur"), R(w / 2, -d / 2, w / 2 + EP, d / 2 + EP, H_MUR, "mur"),
    R(-w / 2, d / 2, u - l / 2, d / 2 + EP, H_MUR, "mur"), R(u + l / 2, d / 2, w / 2, d / 2 + EP, H_MUR, "mur"),
  ];
  if (p.etage) {
    out.push({ poly: rect(u - l / 2, d / 2, u + l / 2, d / 2 + EP), y0: 2.7, y1: H_MUR, nom: "linteau" });
    out.push(...solidesEtage(p));
  }
  for (const m of p.meubles) {
    if (SANS_OBSTACLE.has(m.t)) continue;
    const e = emprise(m);
    out.push(R(e.x1, e.z1, e.x2, e.z2, dessusMeuble(m.t, e.h), m.t));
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
      const dx = corps.x - e.lx, dz = corps.z - e.lz, [nx, nz] = e.ln || [e.nx, e.nz];
      const dedans = dx * nx + dz * nz, cote = Math.abs(dx * nz - dz * nx);
      if (dedans < -0.16 && dedans > -1.2 && cote < e.l / 2 + 0.2 && Math.abs(corps.y - e.ly) < 1.5) return e;
    }
    return null;
  }
  return corps.z > p.d / 2 + 0.05 && Math.abs(corps.x - p.u) < p.largeurPorte / 2 + 0.3;
};
export const entreeDansLaPiece = (p) => [p.u, p.d / 2 - 0.9];
// Une scène vide n'a pas de limites propres : les murs suffisent, mais on borne pour rester à côté de la porte.
export const limitesPiece = (p) => ({ minX: -p.w / 2 - 0.5, maxX: p.w / 2 + 0.5, minZ: -p.d / 2 - 0.5, maxZ: p.d / 2 + 1.5 });
