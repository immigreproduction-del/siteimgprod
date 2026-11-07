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
  /* Chaque pièce a la taille de son bâtiment (batiment : son id dans plan.js et batiments.js), et sa porte est à la place de celle de la façade.
     Ses fenêtres et ses portes fermées ne sont pas ici : ce sont celles de la façade, posées en construisant la pièce (ouverturesPiece, plus bas).
     Le mobilier évite leurs jours ; ce qui était contre un mur l'est resté quand la pièce a pris les mesures du bâtiment. */
  sherif: {
    nom: "Shérif", entree: (() => { const [px, py] = sherifVersPlan([-0.3, 2.2]); const [x, z] = M(px, py); return { x, z, nx: 1, nz: 0, l: 1.1 }; })(), w: 8.32, d: 9.05, h: 3.2, u: -0.06, largeurPorte: 1, batiment: ["sherif"],
    mur: { texture: "enduit", couleur: "#d8b687" }, sol: "#8b6239",
    meubles: [
      { t: "cellule", x: -2.23, z: -1.6, w: 3.86 }, { t: "cellule", x: 2.23, z: -1.6, w: 3.86 }, { t: "cellule", x: 0, z: -3.06, q: 1, w: 2.93, sansPorte: true },
      { t: "lit", x: -3.33, z: -3.3, d: 1.9 }, { t: "lit", x: 3.33, z: -3.3, d: 1.9 },
      { t: "bureau", x: -2.3, z: 1.6, q: 2 }, { t: "chaise", x: -2.3, z: 0.75 }, { t: "lampe", x: -2.7, z: 1.6, y: 0.82 }, { t: "poele", x: 3.3, z: 0.4 },
      // L'armoire aux fusils contre la façade, entre la porte et la fenêtre : le mur de l'est a les siennes.
      { t: "armoire", x: 1.25, z: 4.2, q: 2, avec: "fusils" },
      { t: "tableau", x: -4.11, z: 3.45, q: 1, w: 1.6, l: 1, y: 1.5, texte: "WANTED\nMORT OU VIF" },
      { t: "chaise", x: -3.6, z: 2.6, q: 1 },
    ],
    /* Le shérif est assis à son bureau, sur sa chaise ; son adjoint va et vient ; un prisonnier dans la cellule. qui : celui de la ville (gens.js), qu'on ne voit ici
       que s'il y est entré, avec son apparence ; assis : sur la chaise, pour de bon. */
    gens: [{ x: -2.3, z: 0.75, g: 4, y: SUR_CHAISE, qui: "le shérif", assis: true }, { x: 1.4, z: 0.9, g: 23, qui: "l'adjoint", va: [1.4, 2.7] }, { x: 3.2, z: -3.9, g: 17, qui: "le prisonnier" }],
  },
  hotel: {
    nom: "Hôtel", entree: { x: M(500, 283)[0], z: M(500, 283)[1], nx: 0, nz: -1, l: 1.6 }, w: 12.02, d: 13.63, h: 3.3, u: -1.01, largeurPorte: 1.5, batiment: ["boutiqueA"],
    mur: { texture: "clins", couleur: "#b98a55" }, sol: "#9a7043",
    meubles: [
      // La réception au fond, à droite de la porte de derrière : la fenêtre du fond reste au-dessus du comptoir, les clés à côté d'elle.
      { t: "comptoir", x: 3.6, z: -4.315, w: 4 }, { t: "etagere", x: 4.55, z: -6.615, w: 2.8, avec: "cles" },
      { t: "caillebotis", x: 3.6, z: -5.485, w: 3.6, d: 1.78 }, { t: "marche", x: 1.5, z: -5.485, w: 0.6, d: 1 },
      { t: "tapis", x: 0, z: 3, w: 4.5, d: 3.2, couleur: "#3f5f6a" }, { t: "table", x: 0, z: 3, avec: "verres" }, { t: "chaise", x: -1.1, z: 3, q: 1 }, { t: "chaise", x: 1.1, z: 3, q: 3 },
      { t: "banc", x: 5.21, z: 3.8, q: 3 }, { t: "lustre", x: 0, z: 1, y: 2.6 }, { t: "lustre", x: 3, z: -2.6, y: 2.6 },
      { t: "fauteuil", x: -3.2, z: -3.6, q: 2 }, { t: "poele", x: -3.2, z: -5.7 },
      { t: "tableau", x: -3.4, z: -6.765, w: 1.5, l: 1, y: 1.6, texte: "CHAMBRES\n5 KP LA NUIT" },
    ],
    gens: [{ x: 3.6, z: -6.05, g: 7, va: [2.2, -6.05] }, { x: 1.1, z: 4, g: 12 }, { x: -2, z: -2.6, g: 61, y: 3.3, va: [4, -2.6] }, { x: 1.6, z: 2.6, g: 63, y: 3.3 }],
    /* Trois chambres sur la rue, comme les trois fenêtres de la façade ; la porte du balcon est dans celle de l'ouest. Derrière elles, le couloir et le palier,
       où arrive l'escalier, le long du mur de l'ouest. */
    etage: {
      h: 3.3, papier: ["#4c2a24", "#68402f"], rideau: "#3f5a6a",
      esc: { x1: -5.86, x2: -4.5, z0: 1.6, z1: -3.2, cotes: [0, 1] },
      cloisons: [[-4.3, -1.6, 6.01, -1.6, [2.3, 6.4, 7.7]], [-4.3, -3.3, -4.3, 1.6, []], [-6.01, 1.6, -4.3, 1.6, []], [-0.2, -1.6, -0.2, 6.815, []], [2.8, -1.6, 2.8, 6.815, []]],
      meubles: [
        { t: "lit", x: -3.55, z: 5.7, a: Math.PI, couv: "#8a3a30" }, { t: "commode", x: -3.05, z: -1.25 }, { t: "chaise", x: -1, z: 3, a: 0.5 }, { t: "tapis", x: -2.2, z: 3.2, w: 1.8, d: 1.2, c: "#7a3a2a" },
        { t: "coffre", x: -4.9, z: 6.3 },
        { t: "lit", x: 0.7, z: -0.45, couv: "#3f5a6a" }, { t: "commode", x: 2.5, z: 3, a: -Math.PI / 2 }, { t: "chaise", x: 0.4, z: 1.6, a: -0.6 }, { t: "tapis", x: 1.3, z: 3.2, w: 1.8, d: 1.2, c: "#3f5a6a", c2: "#2f4450" },
        { t: "lit", x: 4.9, z: -0.45, couv: "#6a5a30" }, { t: "commode", x: 3.5, z: 6.4, a: Math.PI }, { t: "armoire", x: 5.71, z: 2, a: -Math.PI / 2 },
        { t: "tapis", x: 1.5, z: -2.45, w: 7, d: 0.9, c: "#5a2a24", c2: "#6e3a2a" }, { t: "coffre", x: 4.8, z: -6.45 }, { t: "commode", x: -2.6, z: -6.5 }, { t: "armoire", x: -0.8, z: -6.5 },
      ],
      lampes: [[-2.2, 2.3], [1.3, 2.3], [4.4, 2.3], [1, -4]],
    },
  },
  armurier: {
    nom: "Armurier", entree: { x: M(581.5, 283)[0], z: M(581.5, 283)[1], nx: 0, nz: -1, l: 1.3 }, w: 7.42, d: 13.63, h: 3.3, u: 0, largeurPorte: 1.2, batiment: ["boutiqueB"],
    mur: { texture: "clins", couleur: "#cfc6d6" }, sol: "#8b6239",
    meubles: [
      // Le comptoir au fond ; derrière, les râteliers de part et d'autre de la porte de derrière. Le long des murs, les râteliers entre les fenêtres.
      { t: "comptoir", x: 0, z: -3.615, w: 5 }, { t: "etagere", x: -2.1, z: -6.615, w: 2.9, avec: "fusils" }, { t: "etagere", x: 2.1, z: -6.615, w: 2.9, avec: "fusils" },
      { t: "caillebotis", x: 0, z: -4.85, w: 4.4, d: 1.9 }, { t: "marche", x: 2.5, z: -4.515, w: 0.6, d: 0.8 },
      { t: "etagere", x: -3.49, z: 2.75, q: 1, w: 2.4, avec: "fusils" }, { t: "etagere", x: -3.49, z: -1, q: 1, w: 2.4, avec: "fusils" },
      { t: "etagere", x: 3.49, z: 1, q: 3, w: 2.4, avec: "boites" }, { t: "etagere", x: 3.49, z: 5.15, q: 3, w: 2.4, avec: "boites" },
      { t: "caisse", x: 2.7, z: -5.4, w: 0.8, h: 0.8, d: 0.8 }, { t: "caisse", x: -2.7, z: -5.5, w: 0.8, h: 0.8, d: 0.8 }, { t: "table2", x: 1.4, z: 1 }, { t: "caisse", x: -2.5, z: 5.7, w: 0.7, h: 0.7, d: 0.7 },
      { t: "lustre", x: 0, z: 1.5, y: 2.6 }, { t: "lustre", x: 0, z: -3, y: 2.6 }, { t: "lampe", x: -1.6, z: -3.615, y: 1 },
    ],
    gens: [{ x: 0, z: -5.5, g: 6, va: [1.8, -5.5] }],
  },
  barbier: {
    nom: "Barbier", entree: { x: M(639.5, 283)[0], z: M(639.5, 283)[1], nx: 0, nz: -1, l: 1.3 }, w: 7.42, d: 13.63, h: 3.1, u: 0, largeurPorte: 1.15, batiment: ["maisonN"],
    mur: { texture: "clins", couleur: "#6c8ea3" }, sol: "#b69468",
    meubles: [
      // Les deux fauteuils face au mur du fond, chacun son miroir ; entre eux, l'étagère, et la porte de derrière à gauche.
      { t: "fauteuil", x: -2.6, z: -4.915 }, { t: "fauteuil", x: 2, z: -4.915 }, { t: "miroir", x: -2.6, z: -6.715, w: 1.2, y: 1, l: 1.2 }, { t: "miroir", x: 2, z: -6.715, w: 1.3, y: 1, l: 1.2 },
      { t: "etagere", x: 0.35, z: -6.565, w: 0.9, h: 1.8, avec: "bouteilles" }, { t: "banc", x: -3.36, z: 4.1, q: 1 }, { t: "banc", x: 3.36, z: 4.1, q: 3 },
      { t: "lustre", x: 0, z: 2, y: 2.5 }, { t: "lustre", x: 0, z: -3.5, y: 2.5 }, { t: "poele", x: -2.6, z: 1.6 },
      { t: "tableau", x: 3.66, z: -2, q: 3, w: 1.1, l: 0.7, y: 1.7, texte: "COUPE 1 KP" },
    ],
    gens: [{ x: 2, z: -3.9, g: 9, va: [-2.6, -3.9] }, { x: -2.6, z: -4.915, g: 22, y: 0.42 }],
  },
  poste: {
    nom: "Poste", entree: { x: M(706, 283)[0], z: M(706, 283)[1], nx: 0, nz: -1, l: 1.3 }, w: 7.02, d: 11.47, h: 3, u: 0, largeurPorte: 1.2, batiment: ["pompes"],
    mur: { texture: "clins", couleur: "#46607a" }, sol: "#8b6239",
    meubles: [
      // Le guichet d'un mur à l'autre ; derrière, l'employé, sa fenêtre, et la porte de derrière entre les casiers.
      { t: "guichet", x: 0, z: -2, w: 6.9 }, { t: "etagere", x: -2, z: -5.535, w: 2.6, avec: "lettres" }, { t: "etagere", x: 2, z: -5.535, w: 2.6, avec: "lettres" },
      { t: "caillebotis", x: 0.25, z: -3.3, w: 4, d: 1.88 }, { t: "caisse", x: 2.7, z: -4.6, w: 0.7, h: 0.7, d: 0.7 }, { t: "sacs", x: -2.4, z: -4.6 },
      { t: "banc", x: -3.21, z: 3.8, q: 1 }, { t: "table2", x: 2.6, z: 3.3, q: 1 }, { t: "lustre", x: 0, z: 2, y: 2.4 }, { t: "lustre", x: 0, z: -3.6, y: 2.4 },
    ],
    gens: [{ x: 0.2, z: -3.4, g: 13, va: [-1.2, -3.4] }],
  },
  pompes: {
    nom: "Pompes funèbres", entree: { x: M(756, 283)[0], z: M(756, 283)[1], nx: 0, nz: -1, l: 1.5 }, w: 7.29, d: 18.23, h: 3.3, u: 0, largeurPorte: 1.4, batiment: ["pompesHaut"],
    mur: { texture: "clins", couleur: "#34506e" }, sol: "#6a4e34",
    // Le bâtiment a dix-huit mètres de fond : le salon sur la rue, l'atelier derrière une cloison. Chacun a son plan (cadres.js).
    parties: [{ nom: "salon", poly: rect(-3.645, -1.95, 3.645, 9.115) }, { nom: "atelier", poly: rect(-3.645, -9.115, 3.645, -1.95) }],
    meubles: [
      { t: "cercueil", x: -1.7, z: 3.815 }, { t: "cercueil", x: 1.7, z: 3.815 }, { t: "cercueil", x: 0, z: 0.615 }, { t: "cercueilDebout", x: -2.4, z: -1.5 }, { t: "cercueilDebout", x: -1.5, z: -1.5 }, { t: "cercueilDebout", x: 1.4, z: -1.5 },
      { t: "bureau", x: 2.2, z: 7.415, q: 2 }, { t: "chaise", x: 2.2, z: 6.615 }, { t: "lustre", x: 0, z: 3.615, y: 2.5 }, { t: "tableau", x: -0.1, z: -1.85, w: 1.6, l: 0.8, y: 1.5, texte: "ELDIN GRUBB\nÀ VOTRE SERVICE" }, { t: "rideau", x: -3.6, z: 5.615, q: 1, w: 2 },
      { t: "cloison", x: -0.75, z: -1.95, w: 5.79, porte: 1 }, { t: "cloison", x: 3.445, z: -1.95, w: 0.4, porte: -1, linteau: 1.1 },
      // L'atelier : l'établi, un cercueil qu'on finit, ceux qui attendent debout contre le mur du fond, de part et d'autre de la grande porte.
      { t: "table2", x: -1.4, z: -5.4, w: 2.2, d: 0.9 }, { t: "cercueil", x: 1.5, z: -5.2 }, { t: "cercueilDebout", x: -2.6, z: -8.95 }, { t: "cercueilDebout", x: -1.7, z: -8.95 }, { t: "cercueilDebout", x: 2.6, z: -8.95 },
      { t: "caisse", x: 2.9, z: -7.4, w: 0.8, h: 0.8, d: 0.8 }, { t: "tonneau", x: -3, z: -2.8 }, { t: "lustre", x: 0, z: -5.5, y: 2.5 },
    ],
    // Le croque-mort est assis à son bureau, sur sa chaise ; son aide travaille à l'atelier.
    gens: [{ x: 2.2, z: 6.615, g: 15, y: SUR_CHAISE, qui: "le croque-mort", assis: true }, { x: -1.4, z: -4.6, g: 52, va: [1.5, -4.4] }],
  },
  /* Le Feed & Seed : le bâtiment a son angle coupé sur la rue, et la porte dans ce pan coupé. La pièce a le même contour, dans un repère tourné
     d'un demi-tour (son sud est la rue, au nord de la ville) : la boutique devant, le grain derrière une cloison. */
  feed: {
    nom: "Feed & Seed", entree: { x: M(307.5, 455)[0], z: M(307.5, 455)[1], nx: 0.686, nz: 0.727, l: 1.7 }, h: 3.4, largeurPorte: 1.5, batiment: ["batimentC"],
    contour: [[-1.35, 11.4075], [-5.805, 11.4075], [-5.805, -11.4075], [5.805, -11.4075], [5.805, 4.6575]],
    entrees: [{ x: M(307.5, 455)[0], z: M(307.5, 455)[1], nx: 0.686, nz: 0.727, l: 1.7, lx: 2.2275, lz: 8.0325, ln: [-0.686, -0.727], ly: 0 }],
    parties: [{ nom: "boutique", poly: [[-1.35, 11.4075], [-5.805, 11.4075], [-5.805, -1], [5.805, -1], [5.805, 4.6575]] }, { nom: "grain", poly: rect(-5.805, -11.4075, 5.805, -1) }],
    mur: { texture: "clins", couleur: "#c09a64" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: -2.2, z: 1.55, w: 4 }, { t: "etagere", x: -2.2, z: -0.72, w: 4, avec: "boites" }, { t: "caillebotis", x: -2.2, z: 0.35, w: 3.6, d: 1.68 }, { t: "marche", x: -0.15, z: 0.35, w: 0.5, d: 0.9 },
      { t: "sacs", x: 3.4, z: 0.3 }, { t: "sacs", x: 4.6, z: 0.3 }, { t: "sacs", x: 4, z: 1.2 }, { t: "sacs", x: 4.6, z: 3.2 },
      { t: "tonneau", x: -5, z: 4 }, { t: "tonneau", x: -5, z: 5 }, { t: "caisse", x: -1.9, z: 10.2 }, { t: "lustre", x: 0, z: 5, y: 2.7 }, { t: "lustre", x: -2.2, z: 2.6, y: 2.7 },
      { t: "cloison", x: -2.4025, z: -1, w: 6.805, porte: 1 }, { t: "cloison", x: 4.0025, z: -1, w: 3.605, porte: -1, linteau: 1.2 },
      // Le grain : les sacs en tas, les tonneaux, les caisses, de part et d'autre de l'allée qui mène à la porte de derrière.
      { t: "sacs", x: 3.5, z: -3.6 }, { t: "sacs", x: 4.7, z: -3.6 }, { t: "sacs", x: 4.1, z: -2.7 }, { t: "sacs", x: 4.7, z: -7.4 }, { t: "sacs", x: 3.5, z: -7.4 },
      { t: "tonneau", x: -4.9, z: -5.4 }, { t: "tonneau", x: -4.9, z: -6.4 }, { t: "tonneau", x: -4, z: -5.9 }, { t: "caisse", x: 1, z: -9.8 }, { t: "caisse", x: 2.1, z: -10.2, w: 0.8, h: 0.8, d: 0.8 },
      { t: "lustre", x: 0, z: -6, y: 2.7 },
    ],
    gens: [{ x: -2.2, z: 0.1, g: 18, va: [-0.8, 0.1] }, { x: 1, z: -6, g: 56, va: [1.6, -2.4] }],
  },
  /* Le magasin général : lui aussi a son angle coupé, la porte et deux vitrines dedans. Même repère tourné que le Feed & Seed. La boutique devant ;
     derrière une cloison, la réserve, où l'épicier a son lit (il n'y a pas d'étage : dehors, le bâtiment n'a de fenêtres qu'en bas). */
  magasin: {
    nom: "General Store", entree: { x: M(456.5, 457)[0], z: M(456.5, 457)[1], nx: -0.714, nz: 0.7, l: 2 }, h: 3.5, largeurPorte: 1.8, batiment: ["magasin"],
    contour: [[4.455, 8.0325], [0.27, 8.0325], [-6.885, 0.7425], [-6.885, -8.0325], [6.885, -8.0325], [6.885, 3.3075], [4.455, 3.3075]],
    entrees: [{ x: M(456.5, 457)[0], z: M(456.5, 457)[1], nx: -0.714, nz: 0.7, l: 2, lx: -3.3075, lz: 4.3875, ln: [0.714, -0.7], ly: 0 }],
    parties: [{ nom: "boutique", poly: [[4.455, 8.0325], [0.27, 8.0325], [-6.885, 0.7425], [-6.885, -3.4], [6.885, -3.4], [6.885, 3.3075], [4.455, 3.3075]] }, { nom: "réserve", poly: rect(-6.885, -8.0325, 6.885, -3.4) }],
    mur: { texture: "clins", couleur: "#c9a25a" }, sol: "#9a7043",
    meubles: [
      { t: "comptoir", x: 1.5, z: -0.6, w: 6 }, { t: "caillebotis", x: 1.55, z: -1.92, w: 5.7, d: 2.08 }, { t: "marche", x: -1.55, z: -1.92, w: 0.5, d: 1 }, { t: "etagere", x: 1.5, z: -3.15, w: 6.6, avec: "boites" },
      { t: "comptoir", x: 5.3, z: 1.2, q: 3, w: 3.4 }, { t: "etagere", x: 6.69, z: 1.2, q: 3, w: 3.6, avec: "bouteilles" },
      { t: "tonneau", x: 3.6, z: 5.4 }, { t: "tonneau", x: 3.6, z: 6.4 }, { t: "sacs", x: -5.6, z: -2.7 }, { t: "caisse", x: -2.2, z: 0.8 }, { t: "caisse", x: 1.6, z: 6.9 },
      { t: "table2", x: 0.8, z: 3 }, { t: "mannequin", x: -5.4, z: -0.4 }, { t: "lustre", x: 0, z: 3, y: 2.8 }, { t: "lustre", x: 1.5, z: -1.2, y: 2.8 },
      { t: "cloison", x: -5.2425, z: -3.4, w: 3.285, porte: 1 }, { t: "cloison", x: 2.2425, z: -3.4, w: 9.285, porte: -1, linteau: 1.2 },
      // La réserve : les caisses, les tonneaux et les sacs qui étaient à l'étage, l'allée vers la porte de derrière, et le coin de l'épicier.
      { t: "caisse", x: 2.5, z: -5 }, { t: "caisse", x: 3.4, z: -5.2, w: 0.62, h: 0.62, d: 0.62 }, { t: "caisse", x: 2.6, z: -6.1, w: 0.68, h: 0.68, d: 0.68 },
      { t: "tonneau", x: 5.6, z: -7.2 }, { t: "tonneau", x: 4.6, z: -7.3 }, { t: "tonneau", x: 5.2, z: -6.3 }, { t: "sacs", x: 2.2, z: -7.3 }, { t: "sacs", x: 6.1, z: -4.4 },
      { t: "etagere", x: 0.2, z: -7.84, w: 2.4, avec: "boites" },
      { t: "lit", x: -6.3, z: -6.9 }, { t: "armoire", x: -6.6, z: -4.2, q: 1 }, { t: "chaise", x: -4.6, z: -6.2, q: 3 }, { t: "lustre", x: 0, z: -5.7, y: 2.8 },
    ],
    gens: [{ x: 1.5, z: -1.95, g: 19, va: [3.6, -1.95], qui: "l'épicier" }, { x: 0.5, z: 2, g: 24, va: [-1.5, 1.5] }, { x: 2.5, z: -6.9, g: 69, va: [4.6, -4.6] }],
  },
  /* La banque : la salle des guichets sur la rue, et derrière, l'aile plus étroite (le décroché du plan) : le bureau du directeur et les archives.
     Ils étaient à un étage que la banque n'a pas : dehors, elle n'a qu'un niveau, son toit plat à 4,7 m. Même repère qu'avant (son sud est la rue). */
  banque: {
    nom: "Banque", entree: { x: M(590, 430)[0], z: M(590, 430)[1], nx: 0, nz: 1, l: 1.8 }, h: 4, largeurPorte: 1.7, batiment: ["banque"],
    contour: [[8.1, 5.7375], [-8.1, 5.7375], [-8.1, -5.7375], [-1.485, -5.7375], [-1.485, -14.7825], [8.1, -14.7825]],
    entrees: [{ x: M(590, 430)[0], z: M(590, 430)[1], nx: 0, nz: 1, l: 1.8, lx: 0, lz: 5.7375, ln: [0, -1], ly: 0 }],
    parties: [{ nom: "salle", poly: rect(-8.1, -5.7375, 8.1, 5.7375) }, { nom: "bureaux", poly: rect(-1.485, -14.7825, 8.1, -5.7375) }],
    mur: { texture: "briques", couleur: "#ab5e40" }, sol: "#a97c4d",
    meubles: [
      { t: "guichet", x: -1.55, z: -0.3625, w: 13.1 }, { t: "coffre", x: 0, z: -3.7625 }, { t: "bureau", x: -4.6, z: -3.3625 }, { t: "chaise", x: -4.6, z: -3.9825 }, { t: "bureau", x: 4.2, z: -3.3625 }, { t: "chaise", x: 4.2, z: -3.9825 },
      // Les caissiers montent sur un caillebotis derrière le guichet, avec une marche à chaque bout.
      { t: "caillebotis", x: -0.3, z: -1.7525, w: 8.2, d: 2.22 }, { t: "marche", x: -4.65, z: -1.7525, w: 0.5, d: 0.9 }, { t: "marche", x: 4.05, z: -1.7525, w: 0.5, d: 0.9 },
      { t: "tapis", x: 0, z: 2.7375, w: 5, d: 4.4, couleur: "#3f6a4a" }, { t: "banc", x: -7.5, z: 3.3375, q: 1 }, { t: "banc", x: 7.5, z: 3.3375, q: 3 }, { t: "lustre", x: 0, z: 2.2375, y: 3.1 }, { t: "lustre", x: 0, z: -2.2625, y: 3.1 },
      { t: "tableau", x: -8.05, z: -4.9, q: 1, w: 1.6, l: 1, y: 1.8, texte: "BANK OF\nARMADILLO" },
      { t: "cloison", x: 0.2575, z: -5.7375, w: 3.485, porte: 1 }, { t: "cloison", x: 5.55, z: -5.7375, w: 5.1, porte: -1, linteau: 1 },
      // Derrière : le directeur à son bureau, face à la porte ; les archives le long du mur ; une table pour recevoir ; le poêle.
      { t: "tapis", x: 3.3, z: -8.6, w: 4, d: 3.2, couleur: "#3f6a4a" }, { t: "bureau", x: 3.3, z: -8.6, q: 2 }, { t: "chaise", x: 3.3, z: -9.45 }, { t: "chaise", x: 2.7, z: -7.5, q: 2 }, { t: "chaise", x: 3.9, z: -7.5, q: 2 },
      { t: "etagere", x: -1.29, z: -8.6, q: 1, w: 4, avec: "livres" }, { t: "etagere", x: -1.29, z: -12.9, q: 1, w: 3, avec: "livres" }, { t: "etagere", x: 0.6, z: -14.59, w: 2.6, avec: "livres" },
      { t: "table", x: 5.6, z: -11.2 }, { t: "chaise", x: 4.5, z: -11.2, q: 1 }, { t: "chaise", x: 6.7, z: -11.2, q: 3 }, { t: "poele", x: 7.2, z: -13.6 }, { t: "armoire", x: 6, z: -14.5 },
      { t: "lustre", x: 3.3, z: -9.6, y: 3.1 },
    ],
    gens: [{ x: -3, z: -2.06, g: 26, va: [-1.2, -2.06] }, { x: 3.2, z: -2.06, g: 28 }, { x: 0, z: 1.74, g: 31 }, { x: 3.3, z: -9.45, g: 65, y: SUR_CHAISE, assis: true }, { x: 0.5, z: -11.5, g: 67, va: [0.5, -7.5] }],
  },
  maisonBleue: {
    nom: "Rooms", entree: { x: M(733, 430)[0], z: M(733, 430)[1], nx: 0, nz: 1, l: 1.4 }, w: 11.74, d: 16.07, h: 3.2, u: -3.6, largeurPorte: 1.25, batiment: ["maisonS"],
    mur: { texture: "clins", couleur: "#5f87a0" }, sol: "#96683b",
    meubles: [
      // La salle sur la rue ; au fond, deux lits de part et d'autre de la porte de derrière ; l'escalier contre le mur de l'est.
      { t: "table", x: 0.4, z: 3.6, avec: "verres" }, { t: "chaise", x: -0.7, z: 3.6, q: 1 }, { t: "chaise", x: 1.5, z: 3.6, q: 3 }, { t: "tapis", x: 0.4, z: 3.6, w: 3, d: 2.6, couleur: "#8e3425" },
      { t: "poele", x: -4.6, z: 2 }, { t: "lustre", x: 0.4, z: 3, y: 2.5 }, { t: "lustre", x: 0.4, z: -4.5, y: 2.5 },
      { t: "lit", x: -3.2, z: -6.95 }, { t: "lit", x: 2.6, z: -6.95 }, { t: "armoire", x: -5.595, z: -6.2, q: 1 },
    ],
    gens: [{ x: 1.6, z: 4.6, g: 33 }, { x: -1, z: 4, g: 71, y: 3.2 }],
    /* En haut : la chambre sur la rue, avec la porte du balcon au milieu de la façade ; derrière une cloison, la chambre aux deux lits, où arrive l'escalier. */
    etage: {
      h: 3.2, papier: ["#39505c", "#4a6673"], rideau: "#5f4a30",
      esc: { x1: 4.37, x2: 5.72, z0: 2, z1: -2.4, cotes: [1, 0] },
      gardes: [[[4.27, -2.5], [4.27, 2.1]], [[4.27, 2.1], [5.87, 2.1]]],
      cloisons: [[-5.87, 1, 4.17, 1, [8.47]]],
      meubles: [
        { t: "lit", x: -3.4, z: -6.9, couv: "#8a3a30" }, { t: "lit", x: 0.9, z: -6.9, couv: "#3f5a6a" }, { t: "commode", x: -1.25, z: -7.75 }, { t: "chaise", x: 0, z: -4.5, a: 0.7 }, { t: "tapis", x: -1.5, z: -5, w: 2, d: 1.4, c: "#7a3a2a" },
        { t: "lit", x: -1.9, z: 6.95, a: Math.PI, couv: "#6a5a30" }, { t: "armoire", x: -5.58, z: 2.3, a: Math.PI / 2 }, { t: "table", x: 2.2, z: 4.6 }, { t: "chaise", x: 1, z: 4.6, a: Math.PI / 2 }, { t: "tapis", x: 0.8, z: 4.2, w: 2, d: 1.4, c: "#3f5a6a", c2: "#2f4450" },
      ],
      lampes: [[-1.5, -5], [-1, 4.4]],
    },
  },
  essai: {
    nom: "Assay Office", entree: { x: M(881, 346)[0], z: M(881, 346)[1], nx: 1, nz: 0, l: 1.3 }, w: 7.16, d: 11.34, h: 3, u: -1.4, largeurPorte: 1.15, batiment: ["maisonE1"],
    mur: { texture: "clins", couleur: "#7c3a2e" }, sol: "#8b6239",
    meubles: [
      { t: "comptoir", x: 0, z: -2.77, w: 5 }, { t: "etagere", x: -2, z: -5.47, w: 2.6, avec: "bouteilles" }, { t: "etagere", x: 2, z: -5.47, w: 2.6, avec: "bouteilles" },
      { t: "caillebotis", x: 0, z: -3.95, w: 4.8, d: 1.8 }, { t: "marche", x: -2.7, z: -3.95, w: 0.6, d: 1 }, { t: "coffre", x: 3, z: -4.67, w: 1.1, d: 0.7, h: 1.5 },
      { t: "table2", x: -2.9, z: 2, q: 1 }, { t: "lampe", x: -2.9, z: 1.8, y: 0.78 }, { t: "banc", x: 3.33, z: 1.8, q: 3 }, { t: "lustre", x: 0, z: 1.5, y: 2.4 }, { t: "lustre", x: 0, z: -2.5, y: 2.4 },
    ],
    gens: [{ x: 0, z: -4.6, g: 35 }],
  },
  cadastre: {
    nom: "Land Office", entree: { x: M(879, 413)[0], z: M(879, 413)[1], nx: 1, nz: 0, l: 1.3 }, w: 7.16, d: 11.75, h: 3, u: -1.41, largeurPorte: 1.15, batiment: ["maisonE2"],
    mur: { texture: "clins", couleur: "#8f877b" }, sol: "#8b6239",
    meubles: [
      { t: "bureau", x: -1.8, z: -3.575, q: 2 }, { t: "chaise", x: -1.8, z: -4.375 }, { t: "etagere", x: -2.05, z: -5.675, w: 2.7, avec: "livres" }, { t: "etagere", x: 2.05, z: -5.675, w: 2.7, avec: "livres" },
      { t: "table2", x: 2.2, z: 1.5, q: 1 }, { t: "tableau", x: -3.53, z: 1.8, q: 1, w: 2.2, l: 1.3, y: 1.2, texte: "CHOLLA SPRINGS\nPARCELLES" }, { t: "banc", x: 3.33, z: -1.9, q: 3 },
      { t: "lustre", x: 0, z: 1, y: 2.4 }, { t: "lustre", x: 0, z: -2.5, y: 2.4 },
    ],
    // Le greffier est assis à son bureau, sur sa chaise.
    gens: [{ x: -1.8, z: -4.375, g: 37, y: SUR_CHAISE }],
  },
  /* La gare : la salle d'attente qu'on traverse en descendant du train, dans l'intro de RDR1. Deux portes face à face, celle de la rue au sud
     de la pièce, celle du quai au nord ; le papier peint à losanges sur un lambris sombre, la roue de chariot en lustre, les longs bancs contre
     les murs, le crâne de longhorn au-dessus de la porte de la rue, le guichet au fond, côté marchandises. Même disposition que ce qu'on voit
     de dehors par les portes ouvertes (batiments.js, salleDAttente). La pièce est tournée : son sud est l'est de la ville. */
  gare: {
    nom: "Gare", entree: { x: M(179, 299)[0], z: M(179, 299)[1], nx: -1, nz: 0, l: 2.4 }, w: 14.31, d: 6.075, h: 3.8, u: 0, largeurPorte: 2.2, batiment: ["gare"],
    porteNord: { u: 0, l: 2.3 },
    entrees: [
      { x: M(179, 299)[0], z: M(179, 299)[1], nx: -1, nz: 0, l: 2.4, lx: 0, lz: 3.0375, ln: [0, -1], ly: 0 },
      { x: M(134, 299)[0], z: M(134, 299)[1], nx: 1, nz: 0, l: 2.5, lx: 0, lz: -3.0375, ln: [0, 1], ly: 0 },
    ],
    mur: { texture: "planches", couleur: "#cdb98f", papier: true, base: "#55361f" }, sol: "#6b4628",
    meubles: [
      { t: "guichet", x: 4.6, z: 0, q: 3, w: 5.2 }, { t: "etagere", x: 6.935, z: 0, q: 3, w: 4.6, avec: "lettres" }, { t: "caillebotis", x: 5.78, z: 0, q: 3, w: 3.1, d: 1.6 }, { t: "marche", x: 5.78, z: 1.86, q: 3, w: 0.6, d: 0.9 },
      { t: "banc", x: -3.68, z: 2.74, q: 2, w: 3.85 }, { t: "banc", x: 2.8, z: 2.74, q: 2, w: 2.1 },
      { t: "banc", x: -3.73, z: -2.74, w: 3.75 }, { t: "banc", x: 2.88, z: -2.74, w: 2.05 },
      { t: "banc", x: -4, z: -0.3, q: 2, w: 2.6 }, { t: "banc", x: -4, z: 0.3, w: 2.6 },
      { t: "roue", x: 0, z: 0, y: 2.65 }, { t: "crane", x: 1.75, z: 3.01, q: 2, y: 2.95 },
      { t: "tableau", x: -2.1, z: -3.01, w: 0.6, l: 0.8, y: 1.55, texte: "WANTED\nDEAD OR\nALIVE" }, { t: "tableau", x: -2.85, z: -3.01, w: 0.55, l: 0.7, y: 1.45, texte: "S.W.R.R.\nHORAIRES" },
      { t: "tableau", x: 3.45, z: 3.01, q: 2, w: 0.55, l: 0.75, y: 1.5, texte: "BAL\nSAMEDI\nAU SALOON" },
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
      nom: "Docteur", entree: { x: DEVANT[0], z: DEVANT[1], nx: -1, nz: 0, l: 1.3 }, w: 13.1, d, h: 3.6, u: uDevant, largeurPorte: 1.1, batiment: ["dispensaire", "annexe"],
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
        // Le fond, sur le quai : la porte de service, entre le tas de planches et les tonneaux du quai, une fenêtre, le diplôme, le poêle de la salle d'attente (son tuyau sort du toit plat, dehors).
        { t: "tableau", x: 0.1, z: -5.08, w: 0.9, l: 0.65, y: 1.6, texte: "DR S. JAMES\nMÉDECIN" },
        { t: "poele", x: 1.4, z: -3.6 },
        // L'attente, côté rue : un banc sous chaque fenêtre de la façade, un autre contre la cloison, une chaise devant le comptoir.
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
        { t: "lustre", x: 4.6, z: -2.2, y: 2.85 },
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
/* Les murs d'une pièce, d'après son contour (dans le sens de rect : l'intérieur à gauche de qui longe le mur, le nord d'abord) : pour chacun, ses deux bouts,
   sa direction t, sa normale vers dedans n, et les portes qu'on y passe (les entrées qui tombent dessus), avec leur place s depuis le premier bout. */
export function mursPiece(p) {
  const c = p.contour;
  return c.map((a, i) => {
    const b = c[(i + 1) % c.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const portes = p.entrees.filter((e) => murDe(c, e.lx, e.lz).i === i).map((e) => ({ e, s: (e.lx - a[0]) * t[0] + (e.lz - a[1]) * t[1], l: e.lp }));
    return { a, b, L, t, n: [-t[1], t[0]], portes };
  });
}
// Le mur le plus proche d'un point : son numéro, la distance, et la place du pied du point le long du mur.
export function murDe(c, x, z) {
  let best = { i: -1, dist: Infinity, s: 0 };
  c.forEach((a, i) => {
    const b = c[(i + 1) % c.length], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez || 1;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / L2));
    const dist = Math.hypot(a[0] + ex * k - x, a[1] + ez * k - z);
    if (dist < best.dist) best = { i, dist, s: k * Math.sqrt(L2) };
  });
  return best;
}
export function solidesPiece(p) {
  const h = murHaut(p), H_MUR = h + 30;
  const R = (x1, z1, x2, z2, y1, nom) => ({ poly: rect(x1, z1, x2, z2), y0: 0, y1, nom });
  /* Chaque mur : une bande d'un demi-mètre côté dehors, coupée aux portes ; aux angles saillants, un carré qui ferme le coin. Les angles rentrants
     (la banque, le magasin) n'en ont pas besoin : les bandes s'y croisent dehors. */
  const out = [];
  const bande = (m, s0, s1, y0, nom) => {
    const [a, t, n] = [m.a, m.t, m.n], P = (s, e) => [a[0] + t[0] * s - n[0] * e, a[1] + t[1] * s - n[1] * e];
    out.push({ poly: [P(s0, 0), P(s1, 0), P(s1, EP), P(s0, EP)], y0, y1: H_MUR, nom });
  };
  const murs = mursPiece(p);
  murs.forEach((m, i) => {
    let s = 0;
    for (const q of [...m.portes].sort((x, y) => x.s - y.s)) {
      if (q.s - q.l / 2 > s) bande(m, s, q.s - q.l / 2, 0, "mur");
      // Au-dessus d'une porte, à l'étage : le linteau (on ne saute pas dehors par-dessus).
      if (p.etage) bande(m, q.s - q.l / 2, q.s + q.l / 2, 2.7, "linteau");
      s = q.s + q.l / 2;
    }
    if (m.L > s) bande(m, s, m.L, 0, "mur");
    const av = murs[(i + murs.length - 1) % murs.length];
    // Le coin au premier bout : saillant si le mur d'avant tourne vers dedans.
    if (av.t[0] * m.t[1] - av.t[1] * m.t[0] > 1e-6) {
      const [x, z] = m.a, ox = -(m.n[0] + av.n[0]) * EP, oz = -(m.n[1] + av.n[1]) * EP;
      out.push({ poly: rect(Math.min(x, x + ox), Math.min(z, z + oz), Math.max(x, x + ox), Math.max(z, z + oz)), y0: 0, y1: H_MUR, nom: "mur" });
    }
  });
  if (p.etage) out.push(...solidesEtage(p));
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
export const entreeDansLaPiece = (p) => (p.entrees?.[0]?.ln ? [p.entrees[0].lx + p.entrees[0].ln[0] * 0.9, p.entrees[0].lz + p.entrees[0].ln[1] * 0.9] : [p.u, p.d / 2 - 0.9]);
// Une scène vide n'a pas de limites propres : les murs suffisent, mais on borne pour rester à côté des portes.
export const limitesPiece = (p) => {
  if (!p.contour) return { minX: -p.w / 2 - 0.5, maxX: p.w / 2 + 0.5, minZ: -p.d / 2 - 0.5, maxZ: p.d / 2 + 1.5 };
  const xs = p.contour.map((q) => q[0]), zs = p.contour.map((q) => q[1]);
  return { minX: Math.min(...xs) - 1.5, maxX: Math.max(...xs) + 1.5, minZ: Math.min(...zs) - 1.5, maxZ: Math.max(...zs) + 1.5 };
};

/* De combien la pièce est tournée par rapport à la ville, vue par la porte e : un lacet de la pièce plus tour donne celui de la ville (0 au saloon,
   qui est dans le repère de la ville ; π à la banque, dont le sud est le nord de la ville). Le lacet 0 regarde vers le -z. */
export const tourDe = (e) => {
  const [lx, lz] = e.ln || [e.nx, e.nz];
  return Math.atan2(e.nx, -e.nz) - Math.atan2(lx, -lz);
};
// De la ville à la pièce, par la porte e (le même passage que portails.js, pieceVersVille, à l'envers).
export function versLaPiece(e, X, Z, direction = false) {
  const [lnx, lnz] = e.ln || [e.nx, e.nz];
  const phi = Math.atan2(e.nx, e.nz) - Math.atan2(lnx, lnz), c = Math.cos(phi), s = Math.sin(phi);
  const dx = direction ? X : X - e.x, dz = direction ? Z : Z - e.z;
  const x = dx * c - dz * s, z = dx * s + dz * c;
  return direction ? [x, z] : [e.lx + x, e.lz + z];
}

/* Les fenêtres et les portes de la pièce : celles de sa façade (pieces.js, MONDE.facades : chaque bâtiment y laisse ses murs percés), ramenées dans la
   pièce par sa porte. Dehors, l'ouverture est mesurée depuis le sol ; dedans, depuis le plancher, qui est au seuil de la porte d'entrée.
   En bas : une fenêtre (sa largeur, son appui, son linteau), ou une porte fermée. À l'étage (les pièces qui en ont un) : [mur, place, largeur, appui, linteau],
   comptés depuis le plancher du haut, dans les fenêtres ou les portes de l'étage (etages.js). Ce qui ne tombe sur aucun mur de la pièce (l'aile de la gare)
   ou plus haut que ses murs (l'étage d'un bâtiment dont on ne visite que le bas) n'y est pas. */
export function ouverturesPiece(p, facades) {
  const ids = p.batiment || [], e0 = p.entrees[0];
  const toutes = [];
  for (const f of facades) {
    if (!ids.includes(f.id)) continue;
    for (const t of f.ouvertures) {
      const a = f.contour[t.i], b = f.contour[(t.i + 1) % f.contour.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      const X = (a[0] + b[0]) / 2 + t.u * nz, Z = (a[1] + b[1]) / 2 - t.u * nx;
      toutes.push({ ...t, X, Z, P: versLaPiece(e0, X, Z), N: versLaPiece(e0, nx, nz, true) });
    }
  }
  // Le plancher : le seuil de la porte par où l'on entre.
  const seuil = toutes.filter((t) => t.type !== "fenetre").sort((q, r) => Math.hypot(q.X - e0.x, q.Z - e0.z) - Math.hypot(r.X - e0.x, r.Z - e0.z))[0];
  const sol = seuil && Math.hypot(seuil.X - e0.x, seuil.Z - e0.z) < 1 ? seuil.y0 : 0;
  const murs = mursPiece(p), haut = p.etage?.h, out = { meubles: [], fenetres: [], portes: [], sol };
  for (const t of toutes) {
    const { i, dist, s } = murDe(p.contour, t.P[0], t.P[1]);
    const m = murs[i];
    // Sur un mur de la pièce, et tourné comme lui (vers dehors).
    if (i < 0 || dist > 0.6 || t.N[0] * -m.n[0] + t.N[1] * -m.n[1] < 0.7) continue;
    // Les portes par où l'on entre sont déjà des trous dans le mur.
    if (t.type !== "fenetre" && p.entrees.some((e) => Math.hypot(e.lx - t.P[0], e.lz - t.P[1]) < 0.9)) continue;
    const y0 = +(t.y0 - sol).toFixed(3), y1 = +(t.y1 - sol).toFixed(3);
    if (haut !== undefined && y0 > haut - 0.5) {
      if (y1 - haut > murHaut(p) - haut) continue;
      (t.type === "fenetre" ? out.fenetres : out.portes).push([i, +s.toFixed(3), t.l, +(y0 - haut).toFixed(3), +(y1 - haut).toFixed(3)]);
      continue;
    }
    if (y1 > p.h + 0.05) continue;
    // Contre le mur, côté pièce, à cinq centimètres de lui ; a : vers où il regarde (sa face vers dedans).
    const x = m.a[0] + m.t[0] * s + m.n[0] * 0.05, z = m.a[1] + m.t[1] * s + m.n[1] * 0.05, a = Math.atan2(m.n[0], m.n[1]);
    if (t.type === "fenetre") out.meubles.push({ t: "fenetre", x: +x.toFixed(3), z: +z.toFixed(3), a, l: t.l, y0, y1, barreaux: t.style === "barreaux" });
    else out.meubles.push({ t: "portePleine", x: +x.toFixed(3), z: +z.toFixed(3), a, w: t.l, h: +(y1 - Math.max(0, y0)).toFixed(3) });
  }
  return out;
}

/* Chaque pièce ordinaire a son contour (un rectangle w × d, sauf la banque, le magasin et le Feed & Seed) et ses entrées, comme la gare : où est la porte
   dehors (x, z, nx, nz, l), où elle est dans la pièce (lx, lz, ln : vers où l'on entre), et sa largeur dedans (lp). */
for (const p of Object.values(PIECES)) {
  if (p.surMesure) continue;
  p.contour ??= rect(-p.w / 2, -p.d / 2, p.w / 2, p.d / 2);
  // Le contour tourne dans le sens de rect : l'intérieur est à gauche de qui longe ses murs (mursPiece).
  if (p.contour.reduce((s, [x, z], i) => { const [x2, z2] = p.contour[(i + 1) % p.contour.length]; return s + x * z2 - x2 * z; }, 0) < 0) p.contour.reverse();
  p.entrees ??= [{ ...p.entree, lx: p.u, lz: p.d / 2, ln: [0, -1], ly: 0 }];
  for (const e of p.entrees) e.lp ??= e.lz < 0 && p.porteNord ? p.porteNord.l : p.largeurPorte;
}
