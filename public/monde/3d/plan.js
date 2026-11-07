/* Armadillo en 3D — le plan de la ville, sans aucun dessin : d'où tout le reste est construit (scene.js pour ce qu'on
   voit, solides() pour ce qui arrête les persos).
   Les coordonnées sont des pixels d'un plan de 1080 × 664, le nord en haut (x vers l'est, y vers le sud). Chaque bâtiment
   est un contour (poly) ; le reste décrit son volume. versMonde les change en mètres. */

import { VOIE_FINE, ROUTES, LIEUX, hauteur, pente, fbm, dansTunnel, dansPont, niveauEau, tasDeBlocs, dansBloc, assise } from "./relief.js";
import { lire, garder } from "./memoire.js";
import * as RT from "./routes.js";

export const ECHELLE = 0.135;   // mètres par pixel du plan
export const LARGEUR = 1080;
export const HAUTEUR = 664;

export const versMonde = (x, y) => [(x - LARGEUR / 2) * ECHELLE, (y - HAUTEUR / 2) * ECHELLE];
export const rect = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

// On arrive au carrefour, face à l'entrée du saloon.
export const DEPART = { x: 240, y: 365, lacet: 0.43 };

/* Le saloon est mesuré sur le vrai : ses données sont en mètres, dans son propre repère (x vers l'est, z vers le sud, y vers le haut).
   ORIGINE_SALOON le pose sur la ville : l'angle de sa terrasse tombe sur l'angle du carrefour. */
export const ORIGINE_SALOON = { x: -28.3, z: -12.35 };
export const saloonVersPlan = ([x, z]) => [(x + ORIGINE_SALOON.x) / ECHELLE + LARGEUR / 2, (z + ORIGINE_SALOON.z) / ECHELLE + HAUTEUR / 2];
const PH = 0.5;       // le dessus de la terrasse
// Les murs, dans l'ordre : 0 derrière, 1 le décroché, 2 derrière l'aile est, 3 l'est, 4 le sud de l'aile est, 5 l'est du pignon, 6 le sud, 7 le pan coupé, 8 l'ouest.
const S_MURS = [[-7.97, -11.23], [5.17, -11.23], [5.17, -10.33], [11.65, -10.33], [11.65, 3.55], [5.17, 3.55], [5.17, 6.81], [-3.25, 6.81], [-7.97, 2.09]];
// La terrasse et le balcon, en trois parties : les planches n'y vont pas dans le même sens (elles partent toujours du mur).
const S_TERRASSE = {
  ouest: [[-7.97, -4.73], [-10.92, -4.73], [-10.92, -3.25], [-10.16, -3.25], [-10.16, -0.11], [-10.88, -0.11], [-10.85, 1.13], [-10.76, 2.28], [-7.97, 2.09]],
  pan: [[-7.97, 2.09], [-10.76, 2.28], [-10.62, 2.91], [-10.45, 3.6], [-10.2, 4.35], [-9.95, 4.9], [-6.25, 8.6], [-5.3, 9.3], [-4.1, 9.85], [-3.25, 6.81]],
  sud: [[-3.25, 6.81], [-4.1, 9.85], [-3.18, 9.95], [-2, 10.03], [-0.6, 10.03], [-0.6, 9.86], [2.4, 9.86], [2.4, 10.05], [8.32, 10.05], [8.32, 6.81], [10.97, 6.81], [10.97, 3.55], [5.17, 3.55], [5.17, 6.81]],
};
const S_BALCON = {
  ouest: [[-7.97, -4.69], [-11.24, -4.69], [-11.3, -3.1], [-11.1, -0.7], [-11.07, 1.45], [-10.99, 2.1], [-7.97, 2.09]],
  pan: [[-7.97, 2.09], [-10.99, 2.1], [-10.87, 2.6], [-10.6, 3.4], [-10.37, 4.3], [-9.5, 5.8], [-6.3, 9], [-4.8, 9.85], [-3.25, 6.81]],
  sud: [[-3.25, 6.81], [-4.8, 9.85], [-3.9, 10.15], [-2.5, 10.24], [8.89, 10.26], [8.89, 7.15], [11.04, 7.15], [11.04, 3.55], [5.17, 3.55], [5.17, 6.81]],
};
// Le contour d'un seul tenant : l'extérieur des trois parties, puis le pied des murs.
const contourPlancher = ({ ouest, pan, sud }) => [...ouest.slice(1, -1), ...pan.slice(2, -1), ...sud.slice(2, -1), [5.17, 3.55], [5.17, 6.81], [-3.25, 6.81], [-7.97, 2.09], ouest[0]];
// Une marche en biais, sur l'angle : son centre, sa longueur le long du pan coupé, sa profondeur.
const enBiais = (cx, cz, l, d) => {
  const u = Math.SQRT1_2 * l / 2, n = Math.SQRT1_2 * d / 2;
  return [[cx - u + n, cz - u - n], [cx + u + n, cz + u - n], [cx + u - n, cz + u + n], [cx - u - n, cz - u + n]];
};
const rectM = (x1, z1, x2, z2) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
const S_MARCHES = [
  // À l'ouest, encastrées entre deux paires de poteaux.
  { poly: rectM(-10.91, -3.26, -10.54, -0.11), h: 0.23 }, { poly: rectM(-10.54, -3.26, -10.16, -0.11), h: 0.39 },
  // À l'angle, face aux battants.
  { poly: enBiais(-8.555, 7.49, 2.33, 0.37), h: 0.17 }, { poly: enBiais(-8.295, 7.225, 2.33, 0.37), h: 0.34 }, { poly: enBiais(-8.035, 6.96, 2.33, 0.37), h: PH - 0.01 },
  // Au milieu de la façade sud.
  { poly: rectM(-0.54, 10.56, 2.35, 10.88), h: 0.2 }, { poly: rectM(-0.54, 10.18, 2.35, 10.55), h: 0.37 }, { poly: rectM(-0.54, 9.86, 2.35, 10.19), h: PH - 0.01 },
  // Au bout est.
  { poly: rectM(11.71, 3.87, 12.03, 6.27), h: 0.21 }, { poly: rectM(11.33, 3.87, 11.7, 6.27), h: 0.37 }, { poly: rectM(10.97, 3.87, 11.34, 6.27), h: PH - 0.01 },
  // La porte de derrière.
  { poly: rectM(3.27, -12.27, 4.45, -11.96), h: 0.09 }, { poly: rectM(3.27, -11.95, 4.45, -11.58), h: 0.26 }, { poly: rectM(3.27, -11.59, 4.45, -11.2), h: 0.4 },
];

const BOIS = "#8a6240", SOMBRE = "#5c4330", CLAIR = "#b08a5e", ROUGE = "#8e4a36", VERT = "#5f7350", GRIS = "#7b736a";

// Une rangée de poteaux entre deux points du plan.
const rang = ([x1, y1], [x2, y2], n) => Array.from({ length: n + 1 }, (_, k) => [x1 + ((x2 - x1) * k) / n, y1 + ((y2 - y1) * k) / n]);
/* Le bureau du shérif est mesuré sur le vrai, façade au sud dans son repère : shérif x → z du monde, z → -x du monde. */
export const ORIGINE_SHERIF = { x: 48.235, z: -7.725 };
export const sherifVersPlan = ([x, z]) => [(ORIGINE_SHERIF.x - z) / ECHELLE + LARGEUR / 2, (ORIGINE_SHERIF.z + x) / ECHELLE + HAUTEUR / 2];
const SP = sherifVersPlan;
const SHERIF_PH = 0.55;

/* poteaux : ce qui porte l'auvent, en points du plan ; gardes : les barrières, en segments. Tous arrêtent les persos.
   poly : les murs. h : leur hauteur. toit : "pente" (faîtage nord-sud ou est-ouest selon faite) ou "plat".
   face : le côté de la porte (dir : n, s, e ou o ; at : la coordonnée du mur ; de, a : son étendue).
   fronton : la fausse façade au-dessus de la porte, en mètres. enseigne : ce qui est écrit dessus.
   porche : le plancher devant, deckH sa hauteur, auvent : sa couverture en mètres (sinon pas de couverture).
   marches : les marches, en contours, de la plus basse à la plus haute. */
export const BATIMENTS = [
  {
    // Le saloon est construit sur mesure (saloon.js, données dans SALOON) : ici, juste ce qui arrête les persos.
    id: "saloon", nom: "Saloon", surMesure: true, couleur: ROUGE, h: 9.2, toit: "plat",
    poly: S_MURS.map(saloonVersPlan),
    porche: contourPlancher(S_TERRASSE).map(saloonVersPlan),
    deckH: PH,
    marches: S_MARCHES.map((m) => ({ poly: m.poly.map(saloonVersPlan), h: m.h })),
  },
  {
    id: "gare", nom: "Gare", couleur: VERT, h: 5, toit: "pente", faite: "ns",
    /* Deux volumes, comme sur le vrai (RDR2 depuis la voie, RDR1 depuis le quai) : le grand hall vert, et à sa gauche quand on vient de la voie,
       l'aile des marchandises, plus basse et bien plus courte (le grand bâtiment qu'on voit derrière elle, c'est le saloon). Pas de télégraphe au sud.
       Le reste est un grand plancher : le quai, profond de près de sept mètres devant le perron. La voie n'a pas bougé ; c'est le bâtiment qui a reculé vers la rue. */
    poly: [[138, 186], [176, 186], [176, 246], [179, 246], [179, 352], [134, 352], [134, 246], [138, 246]],
    face: { dir: "e", at: 179, de: 270, a: 330 }, fronton: 0, enseigne: "ARMADILLO STATION",
    porche: [[66, 70], [183, 70], [183, 236], [197, 236], [197, 428], [91, 428], [91, 560], [66, 560]],
    deckH: 0.6, auvent: 3.4,
    poteaux: [[195, 250], [195, 277], [195, 321], [195, 349], [116, 190], [116, 222], [116, 254], [116, 286], [116, 324]],
    // La rambarde du porche sur la rue, ouverte devant les marches (intro de RDR1).
    gardes: [[[195, 250], [195, 277]], [[195, 321], [195, 349]]],
    marches: [
      // Le perron du hall, une marche au-dessus du quai.
      { poly: rect(116, 246, 134, 352), h: 0.84 },
      /* Des marches de bois ordinaires : un giron d'une trentaine de centimètres (2,3 px), pas d'un mètre. Leur largeur suit aussi la grille
         des gens (gens.js, une case de 50 cm, une marche d'au plus 30 cm d'une case à l'autre) : selon où tombe le bord du porche entre deux
         centres de case, deux marches de 20 cm suffisent (côté rue), ou il en faut trois de 14 à 16 cm, sinon une case sautait une marche
         et les gens ne passaient plus. Le test « les gens montent aux porches » le vérifie. */
      { poly: rect(199.3, 285, 201.6, 313), h: 0.2 }, { poly: rect(197, 285, 199.3, 313), h: 0.4 },
      { poly: rect(199.3, 398, 201.6, 426), h: 0.2 }, { poly: rect(197, 398, 199.3, 426), h: 0.4 },
      { poly: rect(187.9, 168, 190.35, 200), h: 0.16 }, { poly: rect(185.45, 168, 187.9, 200), h: 0.32 }, { poly: rect(183, 168, 185.45, 200), h: 0.46 },
      { poly: rect(110, 63.1, 150, 65.4), h: 0.16 }, { poly: rect(110, 65.4, 150, 67.7), h: 0.32 }, { poly: rect(110, 67.7, 150, 70), h: 0.46 },
      { poly: rect(66, 565, 91, 567.5), h: 0.16 }, { poly: rect(66, 562.5, 91, 565), h: 0.32 }, { poly: rect(66, 560, 91, 562.5), h: 0.46 },
    ],
  },
  {
    id: "dispensaire", nom: "Dispensaire", couleur: VERT, h: 4.2, toit: "plat",
    /* Le corps vert, et son annexe de planches brunes à droite quand on le regarde de la rue (le dessin du Kafmonde) : au nord, contre le quai,
       sous le château d'eau. Le porche court devant les deux et rejoint le plancher du quai.
       Les proportions sont celles du vrai (RDR2, capture 53), mesurées à la porte : le corps fait neuf mètres de large, l'annexe quatre, et toutes
       deux vont jusqu'au quai, sous un même toit plat, au même niveau, derrière la fausse façade. Le porche dépasse du corps au sud. */
    poly: rect(92, 462, 168, 529),
    // La porte est au milieu de face.de et face.a : batiments.js (la façade) et interieurs-plan.js (la pièce) la prennent là.
    face: { dir: "e", at: 168, de: 489.5, a: 497.5 }, fronton: 6.2, enseigne: "DOCTOR",
    // Les poteaux du vrai : à l'angle, à gauche de la porte, après la haute fenêtre, et devant l'annexe.
    porche: rect(168, 428, 188, 540), deckH: 0.6, auvent: 3.5, poteaux: [[186.5, 528], [186.5, 497.5], [186.5, 470], [186.5, 457]],
    /* Quatre marches d'un giron de 31 cm, larges comme sur le vrai, entre les deux poteaux du milieu : de la porte jusqu'après la haute fenêtre.
       Avec un giron plus court, une case de la grille des gens sautait une marche (voir la gare). */
    marches: [
      { poly: rect(194.9, 471.5, 197.2, 496), h: 0.12 }, { poly: rect(192.6, 471.5, 194.9, 496), h: 0.24 },
      { poly: rect(190.3, 471.5, 192.6, 496), h: 0.36 }, { poly: rect(188, 471.5, 190.3, 496), h: 0.48 },
    ],
  },
  { id: "annexe", nom: "Annexe du dispensaire", couleur: BOIS, h: 4.2, toit: "plat", poly: rect(92, 432, 168, 462) },
  {
    id: "boutiqueA", nom: "Boutique A", couleur: SOMBRE, h: 5, toit: "pente", faite: "ns", poly: rect(463, 182, 552, 283),
    face: { dir: "s", at: 283, de: 463, a: 552 }, fronton: 6.5, porche: rect(465, 283, 550, 300), deckH: 0.2, auvent: 3, poteaux: rang([467, 298.5], [548, 298.5], 4),
  },
  {
    id: "boutiqueB", nom: "Boutique B", couleur: CLAIR, h: 4.6, toit: "pente", faite: "ns", poly: rect(554, 182, 609, 283),
    face: { dir: "s", at: 283, de: 554, a: 609 }, fronton: 5.8, porche: rect(554, 283, 609, 300), deckH: 0.2,
  },
  {
    id: "maisonN", nom: "Maison", couleur: VERT, h: 4.6, toit: "pente", faite: "ns", poly: rect(612, 182, 667, 283),
    face: { dir: "s", at: 283, de: 612, a: 667 }, porche: rect(615, 283, 665, 298), deckH: 0.2, auvent: 3, poteaux: rang([617, 296.5], [663, 296.5], 3),
  },
  {
    id: "pompes", nom: "Pompes funèbres", couleur: SOMBRE, h: 4.4, toit: "plat", poly: rect(680, 198, 732, 283),
    face: { dir: "s", at: 283, de: 680, a: 732 }, porche: rect(682, 283, 732, 299), deckH: 0.2, auvent: 3, poteaux: rang([684, 297.5], [730, 297.5], 3),
  },
  {
    id: "pompesHaut", nom: "Pompes funèbres, haut", couleur: SOMBRE, h: 5.4, toit: "pente", faite: "ns", poly: rect(729, 148, 783, 283),
    face: { dir: "s", at: 283, de: 729, a: 783 }, porche: rect(732, 283, 780, 299), deckH: 0.2, auvent: 3, enseigne: "UNDERTAKER", poteaux: rang([734, 297.5], [778, 297.5], 3),
  },
  {
    id: "batimentC", nom: "Bâtiment C", couleur: CLAIR, h: 5, toit: "plat",
    poly: [[334, 430], [367, 430], [367, 599], [281, 599], [281, 480]],
    face: { dir: "n", at: 430, de: 334, a: 367 },
    porche: [[264, 498], [264, 463], [299, 416], [367, 416], [367, 430], [334, 430], [281, 480], [281, 498]], deckH: 0.2, auvent: 3, poteaux: [[265.5, 497], [265.5, 463], [276, 441], [300, 417.5], [333, 417.5], [365.5, 417.5]],
  },
  {
    id: "magasin", nom: "Magasin", couleur: VERT, h: 5, toit: "plat",
    poly: [[399, 430], [430, 430], [483, 484], [483, 549], [381, 549], [381, 465], [399, 465]],
    face: { dir: "n", at: 430, de: 399, a: 430 }, enseigne: "GENERAL STORE",
    porche: [[399, 415], [455, 415], [499, 459], [499, 497], [483, 497], [483, 484], [430, 430], [399, 430]], deckH: 0.2, auvent: 3, poteaux: [[401, 416.5], [428, 416.5], [455, 416.5], [477, 438], [497.5, 459.5], [497.5, 496]],
  },
  {
    id: "banque", nom: "Banque", couleur: ROUGE, h: 5.6, toit: "plat",
    poly: [[530, 430], [650, 430], [650, 515], [601, 515], [601, 582], [530, 582]],
    face: { dir: "n", at: 430, de: 530, a: 650 }, enseigne: "BANK",
    porche: rect(531, 415, 649, 430), deckH: 0.2, auvent: 3, poteaux: rang([533, 416.5], [647, 416.5], 5),
  },
  {
    id: "maisonS", nom: "Maison", couleur: GRIS, h: 4.6, toit: "pente", faite: "ns", poly: rect(663, 430, 750, 549),
    face: { dir: "n", at: 430, de: 663, a: 750 }, porche: rect(663, 415, 749, 430), deckH: 0.2, auvent: 3.4, poteaux: rang([665, 416.5], [747, 416.5], 4),
  },
  {
    id: "sherif", nom: "Shérif", surMesure: true, couleur: CLAIR, h: 3.7, fronton: 5.4, toit: "plat",
    poly: [[-4.4, -6.85], [3.92, -6.85], [3.92, 2.2], [-4.4, 2.2]].map(SP).reverse(),
    porche: [[-4.7, 2.2], [4.23, 2.2], [4.23, 5.35], [-4.7, 5.35]].map(SP).reverse(), deckH: SHERIF_PH,
    marches: [{ poly: [[-1.31, 5.66], [0.84, 5.66], [0.84, 6.01], [-1.31, 6.01]].map(SP).reverse(), h: 0.24 }, { poly: [[-1.31, 5.33], [0.84, 5.33], [0.84, 5.67], [-1.31, 5.67]].map(SP).reverse(), h: 0.4 }],
    poteaux: [[-4.58, 5.14], [-1.47, 5.14], [0.89, 5.14], [3.77, 5.14]].map(SP),
    gardes: [[[-4.49, 5.15], [-1.54, 5.15]], [[0.96, 5.15], [3.69, 5.15]], [[3.83, 2.3], [3.83, 5.15]], [[-4.5, 2.3], [-4.5, 5.15]]].map(([a, b]) => [SP(a), SP(b)]),
  },
  {
    id: "maisonE1", nom: "Maison", couleur: ROUGE, h: 4.2, toit: "pente", faite: "ew", poly: rect(881, 330, 965, 383),
    face: { dir: "o", at: 881, de: 330, a: 383 }, porche: rect(863, 332, 881, 382), deckH: 0.2, auvent: 3, poteaux: rang([864.5, 334], [864.5, 380], 2),
  },
  {
    id: "maisonE2", nom: "Maison", couleur: GRIS, h: 4.2, toit: "pente", faite: "ew", poly: rect(879, 397, 966, 450),
    face: { dir: "o", at: 879, de: 397, a: 450 }, porche: rect(863, 397, 879, 448), deckH: 0.2, auvent: 3, poteaux: rang([864.5, 399], [864.5, 446], 2),
  },
  { id: "remise", nom: "Remise des pompes funèbres", couleur: BOIS, h: 2.7, toit: "pente", faite: "ns", poly: rect(783, 205, 803, 262) },
  { id: "cabane", nom: "Cabane", couleur: ROUGE, h: 2.6, toit: "pente", faite: "ew", poly: rect(381, 82, 401, 102) },
];

/* Le saloon, pièce par pièce, tel que mesuré. Tout est en mètres dans son repère. i : le numéro du mur (voir S_MURS). */
const POTEAU = (x, z, a = 0) => ({ x, z, a });
export const SALOON = {
  // Ce que le reste de la ville utilise, en pixels du plan.
  murs: S_MURS.map(saloonVersPlan), deck: contourPlancher(S_TERRASSE).map(saloonVersPlan), face: 7, entree: (() => { const [x, y] = saloonVersPlan([-5.36, 4.62]); return { x, y }; })(),
  hDeck: PH, hBalcon: 3.62,
  // La suite, en mètres.
  m: {
    murs: S_MURS, terrasse: S_TERRASSE, balcon: S_BALCON, marches: S_MARCHES,
    hCeinture: [3.34, 3.62], hHaut: 6.7,
    // ---- Les fenêtres : le trou fait 76 cm de large. p : l'endroit, i : le mur.
    fenetresRez: [[-7.97, -4.23, 8], [-7.97, -0.57, 8], [11.65, -8.23, 3], [11.65, 0.95, 3], [-6.76, 3.2, 7], [-4.03, 5.95, 7], [-1.31, 6.81, 6], [2.75, 6.81, 6], [7.38, -10.33, 2]],
    fenetresEtage: [[-7.97, -7.6, 8], [-7.97, -3.6, 8], [-7.97, 0.65, 8], [11.65, -8.24, 3], [11.65, -3.7, 3], [11.65, 0.95, 3], [-6.78, 3.19, 7], [-4.04, 5.95, 7], [-0.49, 6.81, 6], [2.29, 6.81, 6], [7.38, -10.33, 2]],
    // Celle de derrière, fermée de lattes, et celle du bas, condamnée de planches en travers.
    fenetreLattes: [3.35, -11.23, 0],
    fenetreCondamnee: [7.41, -10.33, 2],
    // ---- Les portes. y0, y1 : le trou. l : sa largeur. c : sa largeur avec le cadre.
    portes: {
      battants: { x: -5.36, z: 4.62, i: 7, l: 1.64, y0: 0.56, y1: 2.72 },
      balcon: { x: -5.33, z: 4.65, i: 7, l: 1.84, y0: 3.64, y1: 5.84 },
      sud: { x: 0.72, z: 6.81, i: 6, l: 0.96, y0: 0.56, y1: 2.76 },
      derriere: { x: 3.85, z: -11.23, i: 0, l: 0.96, y0: 0.44, y1: 2.68 },
      aile: { x: 8.38, z: 3.55, i: 4, l: 1, y0: 3.6, y1: 5.76 },
    },
    // ---- Les poteaux doubles du porche : du sol au balcon, posés par paires.
    poteaux: [
      POTEAU(-10.78, -3.72), POTEAU(-10.78, -3.42), POTEAU(-10.78, 0.03), POTEAU(-10.78, 0.33),
      POTEAU(-9.81, 4.67, Math.PI / 4), POTEAU(-9.61, 4.88, Math.PI / 4), POTEAU(-6.39, 8.09, Math.PI / 4), POTEAU(-6.18, 8.31, Math.PI / 4),
      POTEAU(-4.22, 9.63, 0.42), POTEAU(-3.95, 9.75, 0.42), POTEAU(-1.01, 9.9), POTEAU(-0.71, 9.9), POTEAU(2.52, 9.9), POTEAU(2.82, 9.9),
      POTEAU(8.16, 9.9), POTEAU(8.16, 6.63), POTEAU(10.57, 6.64), POTEAU(10.87, 6.64),
    ],
    // ---- Sous le balcon : les solives qui partent du mur, et les grandes poutres qui les portent. [x1, z1, x2, z2]
    solives: [
      [-10.68, -3.72, -7.86, -3.72], [-10.68, -3.43, -7.86, -3.43], [-10.68, 0.03, -7.86, 0.03], [-10.68, 0.32, -7.86, 0.32],
      [-9.77, 4.64, -7.58, 2.42], [-9.57, 4.85, -7.38, 2.63], [-6.35, 8.06, -4.16, 5.84], [-6.14, 8.27, -3.96, 6.05],
      [-4.22, 9.56, -2.99, 6.72], [-3.95, 9.67, -2.72, 6.83], [-1, 9.8, -1, 6.78], [-0.71, 9.8, -0.71, 6.78], [2.53, 9.8, 2.53, 6.78], [2.82, 9.8, 2.82, 6.78],
      [8.16, 6.56, 8.16, 3.48], [10.58, 6.53, 10.58, 3.51], [10.87, 6.53, 10.87, 3.52], [8.16, 9.8, 8.16, 6.72], [5.04, 6.62, 8.06, 6.62], [8.25, 6.62, 10.5, 6.62],
    ],
    poutres: [
      [-10.95, -4.87, -10.95, 0.25], [-10.97, 0.25, -9.97, 4.98], [-9.85, 4.86, -6.36, 8.35], [-6.44, 8.33, -4.19, 9.89], [-4.24, 9.9, -0.87, 10.1], [-0.85, 10.07, 8.96, 10.07],
      [-9.45, -4.69, -9.45, 4.5], [-9.15, 3.05, -3.32, 8.88], [-3.57, 8.5, 8.34, 8.5], [5.16, 5.19, 11.14, 5.19], [5.25, 6.84, 11.14, 6.84], [5.25, 3.52, 11.61, 3.52],
    ],
    // ---- Le garde-corps du balcon : d'un gros poteau au suivant.
    poteauxBalcon: [[-8.13, -4.55], [-10.06, -4.55], [-10.81, -4.55], [-10.82, -1.97], [-10.82, 0.12], [-10.76, 2.15], [-9.96, 4.44], [-8.39, 6.23], [-6.25, 8.29], [-3.9, 9.84], [-1.38, 9.95], [1.35, 9.95], [3.97, 9.95], [6.36, 9.95], [8.74, 9.95], [8.75, 6.79], [10.79, 6.79], [10.79, 3.71]],
    gardeBalcon: [[-10.06, -4.55], [-10.81, -4.55], [-10.82, -1.97], [-10.82, 0.12], [-10.76, 2.15], [-9.96, 4.44], [-8.39, 6.23], [-6.25, 8.29], [-3.9, 9.84], [-1.38, 9.95], [1.35, 9.95], [3.97, 9.95], [6.36, 9.95], [8.74, 9.95], [8.75, 6.79], [10.79, 6.79], [10.79, 3.71]],
    barreauxBalcon: [
      [-10.43, -4.55], [-10.82, -4.02], [-10.82, -3.42], [-10.82, -2.39], [-10.82, 0.46], [-10.79, 1.27], [-10.77, 1.8], [-10.62, 2.65], [-10.47, 3.04], [-10.31, 3.47], [-10.14, 3.94],
      [-9.63, 4.84], [-9.35, 5.15], [-9.02, 5.51], [-8.68, 5.89], [-8, 6.59], [-7.67, 6.91], [-6.96, 7.59], [-6.61, 7.93], [-5.84, 8.57], [-5.48, 8.8], [-5.09, 9.05], [-4.62, 9.36], [-4.26, 9.6],
      [-3.33, 9.9], [-2.82, 9.91], [-2.36, 9.93], [-1.89, 9.95], [1.91, 9.96], [2.42, 9.96], [2.93, 9.96], [3.5, 9.95], [6.84, 9.95], [7.69, 9.95], [8.22, 9.95],
      [9.3, 6.8], [9.68, 6.8], [10.31, 6.8], [10.8, 4.1], [10.8, 5.96], [10.8, 6.44],
    ],
    // ---- Les planches peintes : sur la rambarde, et sur les murs. a, b : les bouts ; y0, y1 ; texte : ce qui y est écrit (le modèle n'en a pas).
    panneaux: [
      { a: [-1.52, 10.06], b: [1.49, 10.06], y0: 3.74, y1: 4.54, texte: "BEER · WHISKEY" },
      { a: [4.03, 10.06], b: [6.28, 10.06], y0: 3.78, y1: 4.6, texte: "CARD GAMES · BILLIARDS" },
      { a: [-10.93, 0.17], b: [-10.93, -1.95], y0: 3.74, y1: 4.52, texte: "BILLIARDS" },
      { a: [8.83, 9.35], b: [8.83, 7.23], y0: 3.82, y1: 4.62, texte: "ROOMS" },
    ],
    panneauxMur: [
      { a: [11.68, 3.29], b: [11.68, 0.9], y0: 3.62, y1: 4.37, texte: "SALOON" },
      { a: [-8, -4.42], b: [-8, -6.35], y0: 4.96, y1: 5.62, texte: "WHISKEY" },
      { a: [-7.99, -4.19], b: [-7.99, -6.29], y0: 5.82, y1: 6.31, texte: "BEER" },
      { a: [-4.41, -11.26], b: [-6.79, -11.26], y0: 3.4, y1: 4.09, texte: "SALOON" },
    ],
    // ---- En bas : les garde-corps et leurs barreaux.
    gardesBas: [[[-9.6, 4.88], [-8.75, 5.75]], [[-6.87, 7.6], [-6.4, 8.1]], [[-6.18, 8.3], [-4.23, 9.63]], [[8.15, 6.69], [8.15, 9.9]], [[8.22, 6.64], [10.52, 6.64]]],
    barreauxBas: [
      [-9.34, 5.12], [-8.99, 5.47], [-8.71, 5.8], [-6.86, 7.63], [-6.61, 7.84], [-5.83, 8.55], [-5.43, 8.81], [-5.02, 9.1], [-4.61, 9.37],
      [8.15, 7.2], [8.15, 7.76], [8.15, 8.29], [8.15, 8.88], [8.15, 9.4], [8.56, 6.65], [9.08, 6.65], [9.69, 6.65], [10.24, 6.65],
    ],
    // Les rampes des marches : du haut (sur la terrasse) au bas. [x1, z1, y1, x2, z2, y2]
    rampes: [[-8.72, 5.82, 0.72, -9.42, 6.49, 0.25], [-6.88, 7.65, 0.72, -7.58, 8.33, 0.25], [10.94, 3.77, 0.72, 12.1, 3.77, 0.2], [10.94, 6.37, 0.72, 12.1, 6.37, 0.2]],
    pommeaux: [[-9.42, 6.49, 0.28], [-7.58, 8.32, 0.28], [-8.72, 5.82, 0.5], [-6.88, 7.65, 0.5], [12.1, 3.77, 0.16], [12.11, 6.37, 0.18], [10.85, 3.77, 0.5], [10.86, 6.37, 0.5]],
    barreauxMarches: [[-9.01, 6.09, 0.53], [-9.3, 6.39, 0.33], [-7.14, 7.9, 0.59], [-7.43, 8.2, 0.37], [11.26, 3.77, 0.54], [11.67, 3.77, 0.36], [11.26, 6.38, 0.55], [11.72, 6.38, 0.35]],
    // ---- L'escalier extérieur : 18 marches, deux rampes, onze barreaux de chaque côté.
    escalier: {
      x1: -10.02, x2: -8.21, xRampe1: -10.07, xRampe2: -8.15, z1: -10.05, z2: -4.62,
      marches: [[0.13, -10.04, -9.74], [0.29, -9.72, -9.42], [0.48, -9.44, -9.15], [0.66, -9.17, -8.87], [0.88, -8.85, -8.55], [1.07, -8.57, -8.29], [1.27, -8.24, -7.93], [1.48, -7.92, -7.62], [1.68, -7.62, -7.34], [1.88, -7.31, -7], [2.09, -6.98, -6.69], [2.29, -6.69, -6.4], [2.49, -6.41, -6.11], [2.71, -6.09, -5.79], [2.9, -5.8, -5.51], [3.08, -5.57, -5.27], [3.27, -5.25, -4.96], [3.46, -4.96, -4.67]],
      barreaux: [[-9.57, 0.5], [-9.19, 0.81], [-8.63, 1.1], [-8.2, 1.4], [-7.74, 1.65], [-7.27, 1.99], [-6.81, 2.29], [-6.36, 2.62], [-5.89, 2.93], [-5.44, 3.23], [-5, 3.57]],
      pieds: [[-7.62, 1.44], [-5.77, 2.85], [-4.89, 3.48]],
    },
    // ---- Le toit. Le grand : brisé, plus raide vers le faîtage. Les deux ailes sont presque plates.
    toit: {
      profil: [[-2.88, 6.85], [-0.22, 8.08], [1.46, 9.18], [3.35, 8.2], [5.88, 7.02]], z1: -11.56, z2: 7.09,
      ouest: { poly: [[-8.1, -11.3], [-2, -11.3], [-2, 6.9], [-3.25, 6.92], [-8.08, 2.09]], y: 6.76 },
      est: { poly: [[5.17, -10.5], [11.8, -10.5], [11.8, 3.62], [5.17, 3.62]], y: 6.79 },
      tuyau: { x: 4.2, z: 6.09, y0: 7.75, y1: 8.8 },
    },
    // ---- Le haut du pan coupé : sa fausse façade en gradins. u : la distance le long du pan coupé, depuis l'ouest.
    fausseFacade: { a: [-7.97, 2.09], b: [-3.25, 6.81], profil: [[0, 6.65], [0, 7], [0.64, 7], [0.64, 7.27], [1.22, 7.27], [1.22, 8.17], [5.4, 8.17], [5.4, 7.29], [6, 7.29], [6, 7.03], [6.68, 7.03], [6.68, 6.65]] },
    // Le faux pignon de l'ouest : un mur en pointe, sans toit derrière.
    fauxPignon: { x: -7.93, profil: [[-6.67, 6.6], [-6.67, 7.15], [-5.35, 7.7], [-4.03, 8.5], [-2.6, 7.69], [-1.4, 7.23], [-1.4, 6.63]], rive: [[-6.98, 7], [-4.03, 8.57], [-1.05, 7.05]] },
    // ---- Les poteaux plaqués sur les murs. [x, z, largeur, y1]
    pilastres: [
      [-8, -11.24, 0.22, 6.94], [-8, -10.37, 0.17, 6.94], [-7.97, -6.55, 0.24, 7.11], [-7.94, -1.45, 0.23, 7.21], [-8.04, 2.04, 0.2, 6.94], [-7.88, 2.2, 0.2, 6.94], [-7.03, -11.24, 0.18, 6.94], [-1.98, -11.27, 0.2, 7.11],
      [5.21, -11.24, 0.2, 7.11], [5.22, -10.41, 0.17, 7.08], [-3.27, 6.8, 0.35, 6.96], [-2.05, 6.85, 0.22, 7.22], [5.22, 6.86, 0.2, 7.21], [5.23, 3.6, 0.17, 7.12],
      [11.68, -10.41, 0.2, 6.58], [11.68, -5.94, 0.16, 6.6], [11.68, -1.12, 0.16, 6.63], [11.68, 3.55, 0.16, 6.66],
    ],
    // Les couvre-joints : des planches debout. [x, z, y0, y1] ; le long du sud de l'aile est, et à l'est.
    couvreJoints: [
      ...[5.59, 6.53, 6.91, 8.44, 9.16, 11.27].map((x) => [x, 3.57, 0.05, 3.34, "x"]), ...[5.96, 7.3, 10.12].map((x) => [x, 3.55, 3.62, 6.58, "x"]),
      ...[-9.27, -6.61, -4.13, -3.58, -1.67, 2.09].map((z) => [11.67, z, 0, 3.05, "z"]), ...[-7.01, -5.48, -2.84].map((z) => [11.67, z, 3.12, 6.52, "z"]),
    ],
    // Les planches de réparation, posées à plat sur les murs. [x1, z1, x2, z2, y0, y1]
    liteaux: [
      [1.28, 6.84, 5.17, 6.84, 0.93, 1.1], [-3.27, 6.84, -2.04, 6.84, 1.06, 1.26], [-3.27, 6.84, -2.04, 6.84, 1.41, 1.6], [-0.88, 6.82, 0.13, 6.82, 1.86, 2.06], [1.32, 6.82, 2.33, 6.82, 2.35, 2.56], [-3.27, 6.84, -2.04, 6.84, 2.51, 2.71],
      [-3.3, 6.83, 5.17, 6.83, 3.95, 4.16], [-3.27, 6.83, -2.04, 6.83, 4.43, 4.6], [2.72, 6.83, 5.17, 6.83, 4.43, 4.62], [-0.07, 6.82, 1.89, 6.82, 5.24, 5.41], [2.72, 6.82, 5.17, 6.82, 5.38, 5.58], [-3.27, 6.82, -2.04, 6.82, 6.17, 6.36],
      [-4.63, 5.46, -3.36, 6.73, 3.78, 3.97], [-7.93, 2.18, -7.1, 2.98, 1.71, 1.89], [-7.93, 2.18, -7.1, 2.97, 2.63, 2.81], [-7.93, 2.17, -7.1, 2.96, 4.59, 4.77], [-7.93, 2.16, -7.1, 2.96, 5.03, 5.21], [-4.63, 5.53, -3.37, 6.79, 6.19, 6.39],
      [-7.98, -11.28, -7.98, -10.34, 0.81, 0.99], [-7.98, -11.28, -7.98, -10.34, 1.14, 1.32], [-7.98, -11.29, -7.98, -10.34, 2.08, 2.26], [-7.98, -11.3, -7.98, -10.35, 4, 4.18], [-7.98, -11.31, -7.98, -10.37, 5.92, 6.11],
      [-7.97, -10.27, -7.97, -8.02, 4.66, 4.83], [-7.97, -10.27, -7.97, -8.03, 4.97, 5.14], [-7.98, 1.06, -7.98, 2, 5.03, 5.22], [-7.97, -1.48, -7.97, 2.01, 5.81, 6.02], [-7.99, -10.25, -7.99, -6.65, 5.93, 6.11],
      [-7, -11.23, -1.98, -11.23, 0.2, 0.36], [-6.99, -11.24, -2.01, -11.24, 1.79, 1.97], [-6.96, -11.24, -1.97, -11.24, 2.11, 2.28], [-2.01, -11.23, 3.25, -11.23, 2.43, 2.6], [-6.95, -11.25, -1.95, -11.25, 4, 4.18], [-2.02, -11.26, 2.92, -11.26, 4.82, 4.99], [-2.07, -11.33, 5.19, -11.33, 5.78, 5.95],
      [5.2, 3.65, 5.2, 6.86, 0.6, 0.8], [5.21, 3.6, 5.21, 6.87, 1.39, 1.59], [5.21, 3.56, 5.21, 6.77, 2.82, 3.03], [5.2, 3.63, 5.2, 6.84, 3.81, 4.01], [5.22, 3.58, 5.22, 6.86, 4.28, 4.48], [5.21, 3.54, 5.21, 6.75, 6.19, 6.4],
      [5.18, -11.15, 5.18, -10.46, 0.35, 0.55], [5.18, -11.15, 5.18, -10.46, 0.8, 1], [5.18, -11.17, 5.18, -10.48, 4.02, 4.22], [5.19, -11.19, 5.19, -10.5, 6.11, 6.3],
    ],
    // ---- Ce qui traîne : le modèle n'en a pas, ils viennent du plan de la ville.
    tonneaux: [{ x: -2.75, z: 7.45, sol: PH }, { x: -1.9, z: 7.65, sol: PH }, { x: 3.7, z: 7.5, sol: PH }, { x: 10.05, z: 4.2, sol: PH }],
    caisses: [{ x: 4.65, z: 7.5, sol: PH, c: 1 }, { x: 4.65, z: 7.5, sol: PH + 1, c: 0.7, a: 0.4 }, { x: 6.6, z: 4.3, sol: PH, c: 0.9, a: 0.2 }],
    abreuvoirs: [{ x1: -3.97, z1: 10.55, x2: -1.05, z2: 11.45 }],
  },
};

// Clôtures et murets : des lignes de points, chacune avec sa hauteur.
export const MURETS = [
  { nom: "paddock", couleur: BOIS, h: 1.1, e: 1.5, points: [[230, 98], [220, 98], [220, -12], [250, -12], [250, 15]] },
  { nom: "paddock", couleur: BOIS, h: 1.1, e: 1.5, points: [[246, 98], [250, 98]] },
  { nom: "porcherie", couleur: BOIS, h: 1, e: 1.5, points: [[-34, 96], [-34, 170], [30, 170], [30, 96], [-34, 96]] },
  { nom: "clôture de la gare", couleur: BOIS, h: 1.1, e: 1.5, points: [[138, 34], [92, 34], [92, -60], [170, -60], [170, 34], [152, 34]] },
  { nom: "ruine", couleur: GRIS, h: 1.4, e: 4, points: [[930, 497], [982, 547], [997, 532], [1047, 578], [980, 647], [937, 603], [878, 518]] },
];
export const RUINE = [[878, 518], [930, 497], [982, 547], [997, 532], [1047, 578], [980, 647], [937, 603]];

export const CHATEAU = { x: 96, y: 405, r: 17, pied: 0.6, h: 9.2 };
export const CITERNE = { x: 112, y: 575, r: 11, pied: 0.35, h: 6.5 };
/* Les échelles qu'on peut monter. x, z : le pied ; nx, nz : d'où l'on vient (la normale qui sort de ce qu'elle dessert) ; y0, y1 ; sx, sz : où l'on prend pied en haut. */
const CH_XZ = versMonde(CHATEAU.x, CHATEAU.y), CH_Y = CHATEAU.pied + 4.6 + 0.18;
export const COURSIVE = { x: CH_XZ[0], z: CH_XZ[1], y: CH_Y, demi: 3.15, rCuve: CHATEAU.r * ECHELLE };
const EF = versMonde(925, 480);
export const ECHAFAUDAGE = { x: EF[0], z: EF[1], y: 2.74 };
export const ECHELLES = [
  { nom: "château d'eau", x: CH_XZ[0] + COURSIVE.demi + 0.24, z: CH_XZ[1], nx: 1, nz: 0, y0: 0, y1: CH_Y, sx: CH_XZ[0] + COURSIVE.demi - 0.4, sz: CH_XZ[1] },
  { nom: "échafaudage", x: EF[0] - 1.6, z: EF[1] + 1.9, nx: -0.675, nz: 0.737, y0: 0, y1: ECHAFAUDAGE.y, sx: EF[0] - 1.12, sz: EF[1] + 1.38 },
];
/* La grange du nord : tout en mètres de la ville. L'allée va d'ouest en est, les stalles de chaque côté, le fenil au-dessus. */
export const GRANGE = (() => {
  const [x0, z0] = versMonde(250, 15), [x1, z1] = versMonde(350, 100);
  const L = x1 - x0, zc = (z0 + z1) / 2;
  const stalles = [0, 1, 2, 3].map((k) => x0 + 0.8 + ((k + 0.5) * (L - 1.6)) / 4);
  const large = 5.2, demi = 4.6;
  return {
    x0, z0, x1, z1, zc, hMur: 4.3, hFaite: 9.4, H: 3.1, allee: 1.75, demiPorte: 1.9, stalles, xEchelle: x0 + L * 0.5, xPont: x1 - 2.2, largePont: 1.3,
    forge: { large, demi, hHaut: 3.9, hBas: 3, enclume: [x1 + 2.6, zc + 0.9], baquet: [x1 + 3.5, zc + 1.8], meule: [x1 + 1.1, zc + 3.1], feu: [x1 + large * 0.52, 1.1, zc - demi + 1.05] },
    // Les chevaux dans leur stalle : [numéro de la stalle, côté].
    chevaux: [[0, 1], [2, 1], [1, -1], [3, -1]],
  };
})();
ECHELLES.push({ nom: "fenil", x: GRANGE.xEchelle, z: GRANGE.zc + GRANGE.allee - 0.42, nx: 0, nz: -1, y0: 0, y1: GRANGE.H, sx: GRANGE.xEchelle, sz: GRANGE.zc + GRANGE.allee + 0.55 });
// La barrière du paddock, laissée ouverte : de son gond, au bout de la clôture, jusqu'à son bout. Le dessin (decor.js) et le solide la lisent ici.
export const BARRIERE_PADDOCK = [[230, 98], [230, 112]];
export const ENCLOS_GRANGE = { x1: 226, x2: 244, y1: -6, y2: 92 };
export const PLATEFORME = { poly: rect(92, 552, 176, 600), h: 0.35 };
/* À gauche du dispensaire vu de la rue (capture 53) : le plancher du porche continue le long du mur du sud, au même niveau, jusqu'au quai
   derrière et à la plateforme de la citerne, une marche plus bas. Deux marches au bout, vers le sud. batiments.js (docteur) le dessine. */
export const PLANCHER_DOCTEUR = {
  poly: [[91, 529], [168, 529], [168, 540], [188, 540], [188, 552], [91, 552]], h: 0.6,
  marches: [{ poly: rect(176, 554.3, 188, 556.6), h: 0.2 }, { poly: rect(176, 552, 188, 554.3), h: 0.4 }],
};
export const POTENCE = {
  poly: rect(888, 182, 943, 216), h: 1.8,
  // Sept marches sur le côté du sud, chacune assez basse pour se monter en marchant.
  marches: Array.from({ length: 7 }, (_, k) => ({ poly: rect(905, 216 + (6 - k) * 2.4, 925, 216 + (7 - k) * 2.4 + 0.1), h: (1.8 / 8) * (k + 1) })),
};
export const ESTRADES = [{ poly: rect(249, 499, 281, 532), h: 0.2, couleur: CLAIR }, { poly: rect(240, 533, 275, 575), h: 0.9, couleur: SOMBRE }];
export const CHARIOTS = [{ x: 505, y: 110, a: 0.5 }, { x: 990, y: 475, a: 2.6 }, { x: 150, y: 577, a: 1.2 }];
// Une seule ligne, du docteur au bout de la grande rue, du côté sud.
/* Les barres d'attache, le long de la rue. cote : le côté où sont les chevaux, toujours celui de la rue (1 ou -1, à gauche ou à droite du sens de la barre) ; le cheval a le nez sur la barre et la croupe vers la chaussée.
   chevaux : où ils sont le long d'elle. Devant le shérif, deux courtes barres encadrent les marches : l'entrée reste dégagée. */
export const BARRES = [
  { points: [[397, 311], [427, 311]], cote: 1, chevaux: [0.25, 0.75] },
  { points: [[560, 406], [590, 406]], cote: -1, chevaux: [0.3, 0.72] },
  { points: [[410, 406], [432, 406]], cote: -1, chevaux: [0.5] },
  { points: [[850, 241], [850, 259]], cote: 1, chevaux: [], auge: false },
  { points: [[850, 288], [850, 306]], cote: 1, chevaux: [0.5] },
  { points: [[475, 308], [505, 308]], cote: 1, chevaux: [0.6] },
];
/* Où se tient un cheval à une barre : le milieu de son corps, et vers où il regarde (angle de rotation autour de la verticale, sa tête est vers +x de son repère). */
export function chevauxDeLaBarre(b) {
  const [x1, z1] = versMonde(...b.points[0]), [x2, z2] = versMonde(...b.points[1]);
  const nx = -(z2 - z1), nz = x2 - x1, n = Math.hypot(nx, nz);
  const ux = (b.cote * nx) / n, uz = (b.cote * nz) / n;    // de la barre vers la rue
  return b.chevaux.map((t) => {
    const px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
    // Le poitrail à soixante centimètres de la barre ; il regarde la barre, donc la direction opposée à la rue.
    return { x: px + ux * 1.25, z: pz + uz * 1.25, a: Math.atan2(uz, -ux), ux, uz, barreX: px, barreZ: pz };
  });
}
/* Le bazar : tout ce qui traîne, posé une fois pour toutes. t la sorte, x et y sur le plan, a l'angle, b la hauteur de ce sur quoi c'est posé. */
export const TAILLES = {
  tonneau: [0.38, 0.95], couche: [0.5, 0.78], sac: [0.32, 0.55], sacs: [0.62, 0.8], caisse: [0.48, 0.95], grandeCaisse: [0.7, 1.35], petiteCaisse: [0.32, 0.62], table: [0.72, 0.86],
  latrines: [0.85, 2.5], tasBois: [1.1, 1], cage: [0.8, 1], ech: [0.3, 0.1], cochon: [0.5, 0.6], poule: [0.1, 0.1], linge: [0.1, 0.1], bidon: [0.18, 0.6], charrette: [1.35, 1.4], malle: [0.52, 0.58], foin: [0.7, 0.9], planches: [1.1, 0.5], brouette: [0.7, 0.75], abreuvoir: [0.95, 0.65], seau: [0.15, 0.3], tas: [0.9, 0.9],
};
const D_ = 0.6, P_ = 0.84;
export const BAZAR = [
  // Le quai, comme sur le dessin de la gare : la charrette, les tonneaux, les sacs, les caisses.
  { t: "charrette", x: 84, y: 112, a: 1.2, b: D_ },
  { t: "tonneau", x: 112, y: 96, b: D_ }, { t: "tonneau", x: 120, y: 92, b: D_ }, { t: "tonneau", x: 116, y: 103, b: D_ }, { t: "caisse", x: 132, y: 92, a: 0.2, b: D_ },
  { t: "foin", x: 148, y: 98, a: 0.05, b: D_ }, { t: "foin", x: 148, y: 110, a: -0.04, b: D_ }, { t: "tas", x: 150, y: 90, b: D_ + 0.0 },
  { t: "sac", x: 74, y: 190, a: 0.4, b: D_ }, { t: "couche", x: 78, y: 200, a: 0, b: D_ }, { t: "couche", x: 78, y: 210, a: 0.06, b: D_ }, { t: "couche", x: 78.5, y: 205, a: -0.05, b: D_ + 0.62 },
  { t: "tonneau", x: 76, y: 222, b: D_ }, { t: "tonneau", x: 76, y: 232, b: D_ }, { t: "tonneau", x: 84, y: 227, b: D_ },
  { t: "sacs", x: 90, y: 266, a: 0.3, b: D_ }, { t: "malle", x: 78, y: 286, a: 0.2, b: D_ }, { t: "petiteCaisse", x: 78, y: 276, a: 0.5, b: D_ },
  { t: "caisse", x: 74, y: 322, a: 0.1, b: D_ }, { t: "caisse", x: 74, y: 334, a: -0.2, b: D_ }, { t: "caisse", x: 74, y: 328, a: 0.4, b: D_ + 0.95 },
  /* Le pied de l'échelle du château d'eau (x 121, y 405, on y monte en venant de l'est) reste dégagé : la grande caisse et la petite posée dessus
     attendent un peu plus au nord, à plus d'un mètre d'elle. */
  { t: "grandeCaisse", x: 127, y: 391, a: 0.05, b: D_ }, { t: "table", x: 142, y: 412, a: 0, b: D_ }, { t: "tonneau", x: 156, y: 414, b: D_ }, { t: "tonneau", x: 166, y: 410, b: D_ }, { t: "petiteCaisse", x: 128, y: 391, a: 0.4, b: D_ + 1.35 },
  { t: "bidon", x: 100, y: 234, b: D_ }, { t: "bidon", x: 103, y: 238, b: D_ }, { t: "bidon", x: 99, y: 240, b: D_ }, { t: "bidon", x: 105, y: 232, b: D_ },
  { t: "malle", x: 127, y: 340, a: 0.15, b: P_ }, { t: "petiteCaisse", x: 127, y: 330, a: 0.7, b: P_ },
  // Le banc du porche, côté rue (x 182, y 332 à 351), reste dégagé devant : la malle attend au pied du mur du sud, le tonneau au bord du porche.
  { t: "tonneau", x: 178, y: 410, b: D_ }, { t: "sacs", x: 187, y: 262, a: 1.1, b: D_ }, { t: "malle", x: 166, y: 359, a: 0.08, b: D_ }, { t: "tonneau", x: 191, y: 362, b: D_ },
  // Le grand quai, comme sur le dessin et dans RDR2 : des tonneaux debout et couchés, des caisses, une malle, au milieu des planches.
  { t: "tonneau", x: 100, y: 262, b: D_ }, { t: "tonneau", x: 105, y: 267, b: D_ }, { t: "couche", x: 101, y: 275, a: 1.57, b: D_ }, { t: "caisse", x: 107, y: 280, a: 0.12, b: D_ },
  { t: "tonneau", x: 96, y: 372, b: D_ }, { t: "tonneau", x: 103, y: 368, b: D_ }, { t: "caisse", x: 92, y: 380, a: -0.2, b: D_ }, { t: "petiteCaisse", x: 92, y: 380, a: 0.35, b: D_ + 0.95 },
  { t: "tonneau", x: 70, y: 520, b: D_ }, { t: "tonneau", x: 80, y: 515, b: D_ }, { t: "planches", x: 78, y: 490, a: 1.55, b: D_ },
  // Le plancher du sud du dispensaire (capture 53) : du bois neuf bien rangé, le tonneau de pluie au coin, une caisse de fournitures.
  { t: "planches", x: 100, y: 545, a: 0.02, b: D_ }, { t: "planches", x: 100.5, y: 545.3, a: -0.03, b: D_ + 0.5 }, { t: "tonneau", x: 141, y: 533, b: D_ }, { t: "caisse", x: 152, y: 547, a: 0.12, b: D_ },
  // La ruelle entre le saloon et l'hôtel.
  { t: "caisse", x: 430, y: 205, a: 0.15 }, { t: "caisse", x: 442, y: 200, a: -0.3 }, { t: "petiteCaisse", x: 435, y: 203, a: 0.6, b: 0.95 }, { t: "tonneau", x: 423, y: 232 }, { t: "tonneau", x: 431, y: 240 },
  { t: "planches", x: 447, y: 262, a: 1.5 }, { t: "sacs", x: 425, y: 268, a: 0.8 }, { t: "seau", x: 438, y: 226 }, { t: "brouette", x: 452, y: 225, a: 2.1 },
  // Derrière les maisons du nord : le bois, les latrines, le linge, les poules.
  { t: "latrines", x: 505, y: 150, a: 0.15 }, { t: "latrines", x: 598, y: 160, a: -0.2 }, { t: "latrines", x: 700, y: 128, a: 0.3 },
  { t: "tasBois", x: 535, y: 166, a: 0 }, { t: "tasBois", x: 642, y: 170, a: 0.08 }, { t: "cage", x: 480, y: 150, a: 0.2 }, { t: "abreuvoir", x: 650, y: 140, a: 0.5 },
  { t: "linge", x: 560, y: 128, x2: 618, y2: 138 }, { t: "linge", x: 660, y: 165, x2: 672, y2: 118 },
  { t: "poule", x: 470, y: 165 }, { t: "poule", x: 486, y: 172 }, { t: "poule", x: 460, y: 160 }, { t: "poule", x: 496, y: 158 }, { t: "poule", x: 475, y: 138 },
  // La grande rue : ce qui attend sur les planches.
  { t: "tonneau", x: 469, y: 289, b: 0.2 }, { t: "tonneau", x: 477, y: 293, b: 0.2 }, { t: "petiteCaisse", x: 546, y: 291, a: 0.3, b: 0.2 }, { t: "sac", x: 556, y: 292, a: 1.1, b: 0.2 },
  { t: "caisse", x: 405, y: 423, a: 0.2, b: 0.2 }, { t: "caisse", x: 416, y: 421, a: -0.2, b: 0.2 }, { t: "tonneau", x: 427, y: 422, b: 0.2 }, { t: "sacs", x: 445, y: 424, a: 0.4, b: 0.2 }, { t: "bidon", x: 437, y: 420, b: 0.2 }, { t: "bidon", x: 439, y: 424, b: 0.2 },
  { t: "tonneau", x: 637, y: 421, b: 0.2 }, { t: "tonneau", x: 643, y: 425, b: 0.2 },
  // La ruelle du sud, le linge entre le magasin et la banque, les latrines.
  { t: "tonneau", x: 495, y: 506 }, { t: "tonneau", x: 503, y: 513 }, { t: "caisse", x: 516, y: 500, a: 0.5 }, { t: "linge", x: 490, y: 540, x2: 526, y2: 548 }, { t: "seau", x: 508, y: 526 },
  { t: "latrines", x: 430, y: 580, a: -0.15 }, { t: "latrines", x: 620, y: 608, a: 0.2 }, { t: "tasBois", x: 560, y: 598, a: 0.05 }, { t: "planches", x: 700, y: 575, a: 0.1 },
  { t: "tonneau", x: 655, y: 460 }, { t: "caisse", x: 656, y: 480, a: 0.3 },
  // Au bout de la rue, du côté des maisons.
  { t: "charrette", x: 858, y: 468, a: 2.2 }, { t: "foin", x: 830, y: 490, a: 0.4 }, { t: "foin", x: 842, y: 498, a: -0.1 }, { t: "abreuvoir", x: 858, y: 318, a: 1.5 }, { t: "tasBois", x: 975, y: 362, a: 1.5 }, { t: "latrines", x: 985, y: 425, a: 1.4 },
  { t: "linge", x: 870, y: 390, x2: 960, y2: 392 }, { t: "brouette", x: 870, y: 462, a: 0.5 },
  // Le long de la voie.
  { t: "caisse", x: 42, y: 40, a: 0.3 }, { t: "planches", x: 30, y: 60, a: 1.5 }, { t: "tonneau", x: 34, y: 76 },
  // La porcherie, à l'ouest.
  { t: "abreuvoir", x: 0, y: 106, a: 0.1 }, { t: "cochon", x: -14, y: 130, a: 0.5 }, { t: "cochon", x: 8, y: 145, a: 2.5 }, { t: "cochon", x: 16, y: 118, a: 4.1 }, { t: "cochon", x: -20, y: 152, a: 3 },
  // Près de la forge et de la grange.
  { t: "planches", x: 360, y: 120, a: 0.1 }, { t: "tonneau", x: 356, y: 106 }, { t: "foin", x: 408, y: 40, a: 0.3 }, { t: "foin", x: 416, y: 56, a: -0.2 },
];
/* Le mobilier des porches et des trottoirs, que batiments.js et sherif.js posent eux-mêmes (A.banc, A.chaise, A.tonneau, A.caisse) : on le voyait,
   on passait au travers. Mêmes places qu'eux, en pixels du plan (un mètre fait 7,41 px) ; sol : le plancher sous l'objet. Un banc va de a à b ;
   une caisse a son côté c, son angle a, et ce qui est posé dessus (sur : sa hauteur en plus). */
const PX = 1 / ECHELLE;
const SPm = (x, z) => SP([x, z]);
export const MEUBLES = [
  // L'hôtel (hotel()) : le banc, la chaise, le tonneau du trottoir.
  { t: "banc", a: [478, 287], b: [478 + 1.8 * PX, 287], sol: 0.2 }, { t: "chaise", x: 478 + 7.6 * PX, y: 287 + 0.1 * PX, sol: 0.2 }, { t: "tonneau", x: 547, y: 286, sol: 0.2 },
  // Le barbier, la poste, la maison bleue.
  { t: "chaise", x: 650, y: 287, sol: 0.2 }, { t: "caisse", x: 725, y: 285.5, sol: 0.2, c: 0.75, a: 0.2 }, { t: "tonneau", x: 690, y: 286, sol: 0.2 }, { t: "chaise", x: 735, y: 423, sol: 0.2 },
  // Le Feed & Seed (bâtimentC()) : deux caisses et un tonneau sous l'auvent.
  { t: "caisse", x: 350, y: 423, sol: 0.2, c: 0.9, a: 0.1 }, { t: "caisse", x: 350 - 1 * PX, y: 423, sol: 0.2, c: 0.7, a: 0.4 }, { t: "tonneau", x: 350 + 1.1 * PX, y: 423, sol: 0.2 },
  // Le magasin général (magasin()) : deux tonneaux, deux caisses l'une sur l'autre, le banc en biais.
  { t: "tonneau", x: 415, y: 423, sol: 0.2 }, { t: "tonneau", x: 415 + 0.9 * PX, y: 423 + 0.2 * PX, sol: 0.2 }, { t: "caisse", x: 415 + 2.2 * PX, y: 423, sol: 0.2, c: 0.9, a: 0.3, sur: 0.6 },
  { t: "banc", a: [462, 441], b: [447, 427], sol: 0.2 },
  // La banque (banque()) : la chaise, le tonneau, le banc sous les fenêtres.
  { t: "chaise", x: 545, y: 423, sol: 0.2 }, { t: "tonneau", x: 545 + 1.1 * PX, y: 423 + 0.2 * PX, sol: 0.2 }, { t: "banc", a: [640, 426.8], b: [620, 426.8], sol: 0.2 },
  // La gare (gare()) : les deux bancs du perron, côté quai, et celui du porche, côté rue.
  { t: "banc", a: [130.8, 258], b: [130.8, 276], sol: 0.84 }, { t: "banc", a: [130.8, 322], b: [130.8, 345], sol: 0.84 }, { t: "banc", a: [182.2, 351], b: [182.2, 332], sol: 0.6 },
  // Le shérif (sherif.js, dans son repère) : le banc, les deux chaises, le tonneau du porche ; au pied, un tonneau et une caisse.
  { t: "banc", a: SPm(-3.95, 2.63), b: SPm(-2.2, 2.63), sol: SHERIF_PH }, ...[[2.5, 3.2], [1.55, 2.75]].map(([x, z]) => ({ t: "chaise", x: SPm(x, z)[0], y: SPm(x, z)[1], sol: SHERIF_PH })),
  { t: "tonneau", x: SPm(3.3, 2.72)[0], y: SPm(3.3, 2.72)[1], sol: SHERIF_PH }, { t: "tonneau", x: SPm(-4.15, 5.9)[0], y: SPm(-4.15, 5.9)[1], sol: 0 },
  { t: "caisse", x: SPm(4.55, 3.5)[0], y: SPm(4.55, 3.5)[1], sol: 0, c: 0.8, a: 0.3 + Math.PI / 2 },
  // Le dispensaire (docteur()) : les deux bancs du porche, sous les fenêtres.
  { t: "banc", a: [171.2, 516], b: [171.2, 503.5], sol: 0.6 }, { t: "banc", a: [171.2, 481], b: [171.2, 469], sol: 0.6 },
  // Et celui du plancher du sud (PLANCHER_DOCTEUR), contre le mur, à l'écart de la fenêtre.
  { t: "banc", a: [116, 532.2], b: [134, 532.2], sol: 0.6 },
];
export const POTEAUX = [{ x: 205, y: 545 }, { x: 236, y: 414 }, { x: 385, y: 411 }, { x: 510, y: 411 }, { x: 640, y: 411 }, { x: 765, y: 411 }, { x: 852, y: 404 }];
export const HAUT_POTEAU = 8;

// Le sol : ce qui est tracé sur le sable, en traits (largeur en pixels du plan) et en taches.
/* Les trajets des attelages, en pixels du plan : ils suivent les routes, gardent deux mètres entre eux et les chevaux attachés aux barres,
   contournent la potence et le paddock. Rien ne pousse dessus (libreDe), même hors du plan.
   Pour leurs haltes, ils se rangent sur le côté au lieu de rester au milieu de la grande rue : la diligence le long de l'hôtel, au nord,
   juste au-delà du cheval attaché à sa barre (y 335) ; le chariot à l'angle du magasin, au sud, entre l'abreuvoir de la barre et le poteau. */
export const TRAJETS = {
  diligence: [[1400, -90], [1080, 42], [930, 90], [828, 150], [816, 300], [800, 362], [700, 368], [615, 357], [572, 340], [545, 335], [510, 335], [478, 336], [450, 342], [415, 356], [360, 366], [260, 366], [218, 330], [210, 150], [200, 90], [197, 20], [194, -160], [190, -420]],
  chariot: [[1250, 30], [1080, 52], [930, 100], [834, 160], [812, 300], [796, 366], [680, 372], [640, 374], [585, 378], [555, 384], [528, 394], [505, 402], [488, 404], [470, 402], [452, 394], [431, 381], [398, 373], [340, 371], [240, 372], [214, 300], [208, 150], [200, 90], [197, 20], [194, -160], [190, -420]],
};
export const CHEMINS = [
  { l: 110, p: [[175, 365], [860, 365]] },
  { l: 56, p: [[197, 0], [200, 90], [208, 150], [214, 300], [212, 420], [216, 500], [210, 570], [240, 620]] },
  { l: 55, p: [[210, 570], [150, 664]] },
  { l: 44, p: [[240, 620], [420, 610], [640, 603], [760, 590], [825, 520], [835, 420]] },
  { l: 38, p: [[835, 420], [835, 300], [828, 150]] },
  { l: 34, p: [[828, 150], [930, 90], [1080, 42]] },
  { l: 28, p: [[372, 0], [440, 60], [470, 125], [560, 130], [700, 105], [800, 125], [828, 150]] },
];
export const HERBES = [
  { x: 132, y: -12, rx: 40, ry: 46 }, { x: 355, y: 95, rx: 95, ry: 42 }, { x: 880, y: 625, rx: 85, ry: 45 },
  { x: 1040, y: 430, rx: 26, ry: 50 }, { x: 1040, y: 290, rx: 16, ry: 16 }, { x: 465, y: 572, rx: 30, ry: 16 },
];
export const CAILLOUX = [
  { x: 552, y: 172, r: 13 }, { x: 672, y: 240, r: 11 }, { x: 760, y: 142, r: 12 }, { x: 240, y: 60, r: 9 },
  { x: 372, y: 480, r: 7 }, { x: 515, y: 470, r: 7 }, { x: 655, y: 470, r: 6 }, { x: 918, y: 322, r: 7 }, { x: 918, y: 390, r: 6 },
];
export const RAILS = [[51, -120], [51, 80], [51, 200], [51, 340], [51, 470], [49, 590], [46, 664]];

// Jusqu'où l'on peut marcher : la ville et bien au-delà, en mètres. Et jamais de l'autre côté de la voie (ligne : BORD_VOIE, plus bas).
/* À l'est, jusqu'à la clôture du bout des terres (routes.js, BOUT_EST) : MacFarlane's Ranch, sa maison à 1477 m, ses corrals et sa grange, est dans la balade.
   Ailleurs, le bord se sent venir : le pas ralentit dans les derniers mètres (physique.js, retenir les limites) au lieu de buter contre un mur. */
export const LIMITES = { minX: -1450, maxX: 1600, minZ: -1450, maxZ: 1450, doux: 40 };

/* Le désert autour de la ville : tout est tiré au hasard, mais toujours le même. En mètres. Rien sur les routes ni les bâtiments ;
   ce qui arrête le perso (grands saguaros, gros rochers) reste hors du cœur de la ville. */
let nature = null, libreCache = null;
export function libreDe() {
  if (libreCache) return libreCache;
  const boites = BATIMENTS.flatMap((b) => [b.poly, b.porche, ...(b.marches || []).map((m) => m.poly)].filter(Boolean))
    .concat(MURETS.map((m) => m.points), [rect(192, -16, 392, 102), RUINE, PLATEFORME.poly, PLANCHER_DOCTEUR.poly, POTENCE.poly, ...ESTRADES.map((e) => e.poly)])
    .map((poly) => {
      const pts = poly.map(([x, y]) => versMonde(x, y));
      return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
    });
  const segments = [];
  for (const ch of CHEMINS) {
    const p = [...ch.p];
    const [a, b] = [p[0], p[1]], [y, z] = [p.at(-2), p.at(-1)];
    if (a[0] <= 0 || a[1] <= 0 || a[0] >= LARGEUR || a[1] >= HAUTEUR) p.unshift([a[0] + (a[0] - b[0]) * 0.4, a[1] + (a[1] - b[1]) * 0.4]);
    if (z[0] <= 0 || z[1] <= 0 || z[0] >= LARGEUR || z[1] >= HAUTEUR) p.push([z[0] + (z[0] - y[0]) * 0.4, z[1] + (z[1] - y[1]) * 0.4]);
    for (let i = 1; i < p.length; i += 1) segments.push([...versMonde(...p[i - 1]), ...versMonde(...p[i]), ch.l * ECHELLE * 0.42]);
  }
  for (let i = 1; i < VOIE_FINE.length; i += 1) segments.push([...VOIE_FINE[i - 1], ...VOIE_FINE[i], 8]);
  for (const t of Object.values(TRAJETS)) for (let i = 1; i < t.length; i += 1) segments.push([...versMonde(...t[i - 1]), ...versMonde(...t[i]), 3.2]);
  for (const ro of ROUTES) for (let i = 1; i < ro.p.length; i += 1) segments.push([...ro.p[i - 1], ...ro.p[i], ro.l * 0.5]);
  // Les routes sont faites de centaines de petits bouts : on ne regarde que ceux de la case où l'on est.
  const CASE = 64, cases = new Map(), cle = (i, j) => (i + 4000) * 10000 + j + 4000;
  for (const s of segments) {
    const [ax, az, bx, bz, l] = s, m = l + 10;
    const i0 = Math.floor((Math.min(ax, bx) - m) / CASE), i1 = Math.floor((Math.max(ax, bx) + m) / CASE);
    const j0 = Math.floor((Math.min(az, bz) - m) / CASE), j1 = Math.floor((Math.max(az, bz) + m) / CASE);
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) {
      const c = cle(i, j);
      if (!cases.has(c)) cases.set(c, []);
      cases.get(c).push(s);
    }
  }
  const horsDeRoute = (x, z, marge) => {
    const liste = cases.get(cle(Math.floor(x / CASE), Math.floor(z / CASE)));
    if (!liste) return true;
    return liste.every(([ax, az, bx, bz, l]) => {
      const vx = bx - ax, vz = bz - az;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
      return Math.hypot(x - ax - vx * t, z - az - vz * t) > l + marge;
    });
  };
  const lieux = LIEUX_LIBRES;
  // Hors de l'eau : on ne demande la hauteur du sol que là où il y a de l'eau.
  const horsDeLEau = (x, z) => { const ne = niveauEau(x, z); return ne === -Infinity || hauteur(x, z) > ne + 0.4; };
  // Toutes les boîtes tiennent dans la ville : au-delà de leur enveloppe, un point est hors de chacune, sans les passer une à une.
  const env = boites.reduce((e, [x1, z1, x2, z2]) => [Math.min(e[0], x1), Math.min(e[1], z1), Math.max(e[2], x2), Math.max(e[3], z2)], [Infinity, Infinity, -Infinity, -Infinity]);
  const horsDesBoites = (x, z, marge) => x < env[0] - marge || x > env[2] + marge || z < env[1] - marge || z > env[3] + marge || boites.every(([x1, z1, x2, z2]) => x < x1 - marge || x > x2 + marge || z < z1 - marge || z > z2 + marge);
  libreCache = (x, z, marge) => horsDesBoites(x, z, marge) && horsDeRoute(x, z, marge) && lieux.every(([lx, lz, lr]) => Math.hypot(x - lx, z - lz) > lr + marge) && horsDeLEau(x, z) && !dansBloc(x, z, marge);
  return libreCache;
}
// Les lieux construits, où rien ne pousse : Coot's Chapel, Two Crows, le cimetière, la ferme, Mercer Station… Tout suit LIEUX (relief.js).
const LIEUX_LIBRES = [["chapelle", 44], ["corbeaux", 26], ["cimetiere", 30], ["ferme", 78], ["mercer", 52], ["ranch", 72], ["pendu", 12], ["fort", 90], ["plainview", 150]].map(([l, r]) => [LIEUX[l].x, LIEUX[l].z, r]).concat([[RT.CABANE.x, RT.CABANE.z + 0, 22]]);
const SOLIDES_ENVIRONS = [
  { nom: "chapelle", l: "chapelle", x1: -4.2, z1: -8, x2: 4.2, z2: 8, h: 8 }, { nom: "clocher", l: "chapelle", x1: -1.9, z1: -9.8, x2: 1.9, z2: -6, h: 12 },
  { nom: "ruine", l: "corbeaux", x1: -4.5, z1: -6.5, x2: 4.5, z2: -6, h: 4 }, { nom: "ruine", l: "corbeaux", x1: 4.1, z1: -6.5, x2: 4.5, z2: 6.5, h: 4 }, { nom: "ruine", l: "corbeaux", x1: -4.5, z1: 6.1, x2: 4.5, z2: 6.5, h: 2 }, { nom: "ruine", l: "corbeaux", x1: -4.5, z1: -6.5, x2: -4.1, z2: 6.5, h: 4 },
  { nom: "maison", l: "ferme", x1: -30, z1: -22, x2: -18, z2: -12, h: 9 }, { nom: "grange", l: "ferme", x1: 8, z1: -28, x2: 28, z2: -12, h: 11 }, { nom: "cuve", l: "ferme", x1: -3.3, z1: 8, x2: 0, z2: 11.5, h: 2 },
  { nom: "gare de Mercer", l: "mercer", x1: -6, z1: 3, x2: 6, z2: 10, h: 6 },
  { nom: "quai de Mercer", l: "mercer", x1: -30, z1: -1, x2: 40, z2: 3, h: 0.5 },
  { nom: "marche du quai", l: "mercer", x1: -30, z1: 3, x2: -6, z2: 3.7, h: 0.25 },
  { nom: "marche du quai", l: "mercer", x1: 6, z1: 3, x2: 40, z2: 3.7, h: 0.25 },
  { nom: "marche du quai", l: "mercer", x1: -30.7, z1: -1, x2: -30, z2: 3.7, h: 0.25 },
  { nom: "marche du quai", l: "mercer", x1: 40, z1: -1, x2: 40.7, z2: 3.7, h: 0.25 },
  { nom: "maison du ranch", l: "ranch", x1: -12, z1: -8, x2: 12, z2: 6, h: 9 },
  { nom: "grange du ranch", l: "ranch", x1: 22, z1: -14, x2: 44, z2: 4, h: 11 },
  { nom: "écurie du ranch", l: "ranch", x1: -36, z1: -6, x2: -20, z2: 2, h: 5 },
];

/* ---------------------------------------------------------------------------------------- le bord de la voie
   Le joueur ne va pas sur la voie : c'est la première borne de sa balade, le pays d'en face se regarde de loin. Les gens, les attelages et le train
   n'en savent rien. La limite est une ligne du côté de la ville, sans clôture (l'utilisateur, le 2026-11-07 : « la barrière tout du long je suis
   pas fan ») :
   - le long des quais, c'est leur bord : on ne descend pas sur la voie, on monte dans le train par ses portes (main.js, monter). Il arrête net ;
   - ailleurs, le pied du ballast. On ne bute pas : dans les derniers mètres, le pas ralentit et se détourne le long des rails (physique.js,
     approcher). Ce qui le dit sans le dire : le talus du ballast, des touffes à son pied, et de loin en loin les tas de l'équipe de la voie,
     traverses et rails de rechange, et des rochers (decor.js, bordDeLaVoie ; flore.js ; plantes, plus bas). Sous le viaduc, la ligne s'écarte
     des chevalets et traverse le ravin ;
   - où une route traverse la voie, un vrai passage à niveau, des planches entre les rails, sous sa croix de Saint-André (passages). On ne le
     traverse pas pour autant : les terres d'en face (la porcherie, Odd Fellow's Rest, les Twin Rocks) restent hors de portée, et les tenir
     de l'autre côté demanderait une seconde limite en plein pays, plus visible que celle-ci. On s'arrête où l'on s'arrête devant les rails.
   En mètres, dans le sens de VOIE_FINE (du nord-est au sud-ouest) ; la ville est à gauche de ce sens. physique.js (retenir) garde le perso
   à son RAYON de la ligne et le laisse glisser le long ; il n'y arrive qu'au pas, après la retenue douce. */
// Le pied du talus du ballast, en mètres de l'axe de la voie (decor.js le dessine là ; la ligne passe 20 cm plus loin).
export const BORD_BALLAST = 2.8;
export const BORD_VOIE = (() => {
  // La voie, un point tous les mètres ; son sens est lissé sur huit mètres, pour que la ligne ne fasse pas un coude à chaque point de VOIE_FINE.
  const axe = [], s = [];
  let d = 0;
  for (let i = 1; i < VOIE_FINE.length; i += 1) {
    const [ax, az] = VOIE_FINE[i - 1], [bx, bz] = VOIE_FINE[i];
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L));
    for (let k = i === 1 ? 0 : 1; k <= n; k += 1) { axe.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); s.push(d + (L * k) / n); }
    d += L;
  }
  const N = axe.length;
  const nor = axe.map((_, i) => {
    const a = axe[Math.max(0, i - 4)], b = axe[Math.min(N - 1, i + 4)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  // Pour chaque point, la distance (le long de la voie) au plus proche des points marqués : de quoi faire des rampes douces.
  const distA = (marque) => {
    const out = new Float64Array(N).fill(Infinity);
    for (let i = 0, der = -Infinity; i < N; i += 1) { if (marque(i)) der = s[i]; out[i] = s[i] - der; }
    for (let i = N - 1, der = Infinity; i >= 0; i -= 1) { if (marque(i)) der = s[i]; out[i] = Math.min(out[i], der - s[i]); }
    return out;
  };
  // La ligne passe au pied du talus du ballast (2,8 m de l'axe, decor.js), à 3 m ; sous le viaduc, à 10 m, au large des chevalets, et elle y vient en pente douce.
  const off = new Float64Array(N).fill(BORD_BALLAST + 0.2);
  const surPont = axe.map(([x, z]) => dansPont(x, z, 1)), dPont = distA((i) => surPont[i]);
  for (let i = 0; i < N; i += 1) off[i] = Math.max(off[i], 10 - dPont[i] * 0.35);
  /* Les quais : le grand quai de la gare, jusqu'au bout de ses marches derrière le dispensaire, et celui de Mercer Station (SOLIDES_ENVIRONS).
     Leur bord est la limite ; la ligne en part, à son coin, et rejoint le pied du ballast en trois mètres. */
  const QUAIS = [
    [versMonde(66, 70), versMonde(66, 567.5)],
    [[LIEUX.mercer.x - 30.7, LIEUX.mercer.z - 1], [LIEUX.mercer.x + 40.7, LIEUX.mercer.z - 1]],
  ];
  const quai = axe.map(([px, pz], i) => {
    const [nx, nz] = nor[i];
    for (const [[ax, az], [bx, bz]] of QUAIS) {
      // Le rayon qui part de l'axe vers la ville rencontre-t-il le bord du quai ?
      const ex = bx - ax, ez = bz - az, den = nx * ez - nz * ex;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((ax - px) * ez - (az - pz) * ex) / den, u = ((ax - px) * nz - (az - pz) * nx) / den;
      if (u >= 0 && u <= 1 && t > 0 && t < 6) return t;
    }
    return null;
  });
  const enQuai = quai.map((t) => t !== null);
  for (let i = 0, der = null; i < N; i += 1) { if (enQuai[i]) der = i; if (der !== null) off[i] = Math.min(off[i], quai[der] + (s[i] - s[der]) * 0.5); }
  for (let i = N - 1, der = null; i >= 0; i -= 1) { if (enQuai[i]) der = i; if (der !== null) off[i] = Math.min(off[i], quai[der] + (s[der] - s[i]) * 0.5); }
  const pts = axe.map(([x, z], i) => [x + nor[i][0] * off[i], z + nor[i][1] * off[i]]);
  /* Les passages à niveau : là où une route croise la ligne. (x, z) : là où elle la croise ; (ax, az) : là où elle croise l'axe de la voie ;
     (rx, rz) : son sens, de la ville vers la voie ; route : sa largeur ; l : la longueur du passage, le long de la voie (decor.js y pose ses planches) ;
     croix : le pied de la croix de Saint-André, côté ville, au bord de la route (decor.js la dessine, solides() l'arrête). Le perso s'y arrête comme ailleurs. */
  const passages = [];
  const PAQ = 40, paquets = [];
  for (let k = 0; k < N - 1; k += PAQ) {
    const fin = Math.min(N - 1, k + PAQ), xs = pts.slice(k, fin + 1).map((p) => p[0]), zs = pts.slice(k, fin + 1).map((p) => p[1]);
    paquets.push({ k, fin, x1: Math.min(...xs), x2: Math.max(...xs), z1: Math.min(...zs), z2: Math.max(...zs) });
  }
  for (const ro of ROUTES) {
    for (let j = 1; j < ro.p.length; j += 1) {
      const [ax, az] = ro.p[j - 1], [bx, bz] = ro.p[j];
      for (const q of paquets) {
        if (Math.max(ax, bx) < q.x1 || Math.min(ax, bx) > q.x2 || Math.max(az, bz) < q.z1 || Math.min(az, bz) > q.z2) continue;
        for (let i = q.k; i < q.fin; i += 1) {
          const [cx, cz] = pts[i], [dx, dz] = pts[i + 1];
          const rx = bx - ax, rz = bz - az, ux = dx - cx, uz = dz - cz, den = rx * uz - rz * ux;
          if (Math.abs(den) < 1e-9) continue;
          const t = ((cx - ax) * uz - (cz - az) * ux) / den, u = ((cx - ax) * rz - (cz - az) * rx) / den;
          if (t < 0 || t > 1 || u < 0 || u > 1) continue;
          const sB = s[i] + u * (s[i + 1] - s[i]);
          if (passages.some((b) => Math.abs(b.s - sB) < 20)) continue;
          const lr = Math.hypot(rx, rz) || 1, sens = rx * nor[i][0] + rz * nor[i][1] > 0 ? -1 : 1;
          // Une route qui croise de biais occupe plus de voie qu'elle n'est large.
          const biais = Math.max(0.5, Math.abs(rx * nor[i][0] + rz * nor[i][1]) / lr);
          const px = cx + ux * u, pz = cz + uz * u, rxN = (rx / lr) * sens, rzN = (rz / lr) * sens;
          passages.push({ s: sB, i, x: px, z: pz, ax: px + (rxN * off[i]) / biais, az: pz + (rzN * off[i]) / biais, rx: rxN, rz: rzN, route: ro.l, l: ro.l / biais + 1, nx: nor[i][0], nz: nor[i][1] });
        }
      }
    }
  }
  /* La croix : à 1,4 m de la ligne, côté ville, juste au-delà du bord de la route, du côté où la route (qui croise de biais) laisse le plus de place.
     (u : le sens de la voie ; la route arrive à la ligne en (x, z), venant de -r.) */
  for (const b of passages) {
    const a0 = pts[Math.max(0, b.i - 2)], a1 = pts[Math.min(N - 1, b.i + 3)], lu = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) || 1;
    const ux = (a1[0] - a0[0]) / lu, uz = (a1[1] - a0[1]) / lu;
    const auRoute = ([x, z]) => {
      const vx = -b.rx * 12, vz = -b.rz * 12, t = Math.max(0, Math.min(1, ((x - b.x) * vx + (z - b.z) * vz) / (vx * vx + vz * vz)));
      return Math.hypot(x - b.x - vx * t, z - b.z - vz * t);
    };
    const [p, q] = [-1, 1].map((sg) => [b.x + sg * ux * (b.l / 2 + 0.9) + b.nx * 1.4, b.z + sg * uz * (b.l / 2 + 0.9) + b.nz * 1.4]);
    b.croix = auRoute(p) >= auRoute(q) ? p : q;
  }
  // Là où l'on peut venir au bord : partout où l'on marche, sauf le long des quais (leur bord suffit) et autour du tunnel, taillé dans la roche.
  const dTunnel = distA((i) => dansTunnel(...axe[i]));
  const vu = pts.map(([x, z], i) => !enQuai[i] && dTunnel[i] > 30 && Math.abs(x) < 1470 && Math.abs(z) < 1470);
  return { pts, axe, nor, off: Array.from(off), s, quai: enQuai, vu, passages };
})();
LIMITES.ligne = BORD_VOIE;

/* Les tas de l'équipe de la voie : traverses de rechange empilées, rails de rechange sur leurs cales, une pile de traverses croisées. Posés au pied
   du ballast, de loin en loin (plus serrés près de la ville et de Mercer Station, où l'équipe travaille), le plus souvent du côté de la ville :
   ils disent le bord de la voie sans en faire une ligne, et l'on en fait le tour. decor.js (bordsDeVoie) les dessine, solides() les rend solides.
   x, z : le milieu du tas au sol ; ux, uz : le sens de la voie ; cote : 1 du côté de la ville, -1 en face ; L, l, h : longueur, largeur, hauteur.
   Tirés à la première demande, pas à l'import : ils lisent le sol, et la grille des hauteurs ne doit pas se faire avant qu'on en ait besoin. */
let tasCache = null;
export const tasDeLaVoie = () => (tasCache ??= (() => {
  const B = BORD_VOIE, N = B.axe.length;
  let g = 2611;
  const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  const FORMES = { traverses: { L: 2.6, l: 1.25, h: 0.72 }, rails: { L: 9.1, l: 1.05, h: 0.46 }, croisees: { L: 2.6, l: 2.6, h: 0.9 } };
  const surRoute = (x, z, m) => ROUTES.some((ro) => ro.p.some((p, j) => {
    if (!j) return false;
    const [ax, az] = ro.p[j - 1], [bx, bz] = p, vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    return Math.hypot(x - ax - vx * t, z - az - vz * t) < ro.l / 2 + m;
  }));
  const pres = ([x, z]) => Math.hypot(x, z) < 420 || Math.hypot(x - LIEUX.mercer.x, z - LIEUX.mercer.z) < 260;
  const out = [];
  for (let i = 0, prochain = 0; i < N; i += 1) {
    if (B.s[i] < prochain) continue;
    const ici = pres(B.axe[i]);
    prochain = B.s[i] + (ici ? 55 + r() * 85 : 170 + r() * 230);
    const t = r(), sorte = t < 0.48 ? "traverses" : t < 0.8 ? "rails" : "croisees", F = FORMES[sorte];
    const cote = r() < 0.72 ? 1 : -1, lat = cote * (BORD_BALLAST + 0.55 + F.l / 2 + r() * 0.7);
    const a = B.axe[Math.max(0, i - 5)], b = B.axe[Math.min(N - 1, i + 5)], lu = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ux = (b[0] - a[0]) / lu, uz = (b[1] - a[1]) / lu, [nx, nz] = B.nor[i];
    const x = B.axe[i][0] + nx * lat, z = B.axe[i][1] + nz * lat;
    // Là où l'on peut venir, hors des quais, du tunnel, du viaduc et des passages ; ni sur une route, ni dans la ville, ni en pente, ni dans l'eau.
    if (!B.vu[i] || dansPont(x, z, 8) || B.passages.some((p) => Math.abs(p.s - B.s[i]) < F.L / 2 + 14)) continue;
    if (Math.abs(x) < 112 && Math.abs(z) < 84) continue;
    if (Math.hypot(x - LIEUX.mercer.x, z - LIEUX.mercer.z) < 58 || surRoute(x, z, F.L / 2 + 2) || pente(x, z) > 0.18 || niveauEau(x, z) > hauteur(x, z) - 0.5) continue;
    out.push({ x, z, ux, uz, cote, sorte, ...F, i });
  }
  return out;
})());

export function plantes() {
  if (nature) return nature;
  let g = 90210;
  const r = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  const libre = libreDe();
  const [cx1, cz1] = versMonde(60, 0), [cx2, cz2] = versMonde(1010, 640);
  const auCoeur = (x, z) => x > cx1 && x < cx2 && z > cz1 && z < cz2;
  const tire = (n, rMin, rMax, marge, test, fait) => {
    let faits = 0;
    for (let essai = 0; essai < n * 8 && faits < n; essai += 1) {
      const a = r() * Math.PI * 2, d = rMin + (rMax - rMin) * r() ** 1.3;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!libre(x, z, marge) || pente(x, z) > 0.4) continue;
      if (test && !test(x, z)) continue;
      fait(x, z);
      faits += 1;
    }
  };
  const saguaros = [], josues = [], rochers = [];
  // Les saguaros, en colonies, de plus en plus nombreux quand on s'éloigne : on en voit des milliers de haut, disent ceux qui y sont allés.
  /* Sauf à l'ouest, au-delà de la gare : dans l'intro de RDR1, c'est une plaine de broussailles où l'on n'en voit que de loin en loin.
     On en garde un sur trois, au hasard de leur place (pas avec r : les rochers et les arbres de Josué tirés après ne bougent pas). */
  const aLOuest = (x, z) => x < -75 && Math.abs(Math.atan2(z, -x)) < 1.2;
  const auHasard = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
  tire(1500, 92, 1600, 2.2, (x, z) => fbm(x * 0.007 + 3, z * 0.007, 3) > 0.47, (x, z) => {
    const h = 2.6 + r() * 3.4, v = Math.floor(r() * 4);
    if (aLOuest(x, z) && auHasard(x, z) > 0.33) return;
    saguaros.push({ x, z, h, v, solide: Math.hypot(x, z) < 520 });
  });
  // Trois tout près : on les voit depuis le dispensaire, comme sur le dessin.
  for (const [px, py] of [[40, 440], [20, 500], [12, 395]]) {
    const [x, z] = versMonde(px, py);
    saguaros.push({ x, z, h: 3.6 + r() * 1.6, v: Math.floor(r() * 4), solide: true });
  }
  // L'arbre de Josué : seulement au sud-ouest, vers Mercer Station et Gaptooth.
  tire(170, 380, 1600, 3, (x, z) => x < -240 && z > 240, (x, z) => { josues.push({ x, z, h: 5 + r() * 4, v: Math.floor(r() * 3), solide: false }); });
  // Les gros rochers, seuls ou en petits groupes.
  tire(260, 88, 1000, 1.6, null, (x, z) => {
    const n = 1 + Math.floor(r() * 4);
    for (let i = 0; i < n; i += 1) {
      const px = x + (r() - 0.5) * 5, pz = z + (r() - 0.5) * 5;
      const s = 0.35 + r() ** 2.2 * 3.2;
      if (libre(px, pz, s)) rochers.push({ x: px, z: pz, s, solide: s > 0.95 && Math.hypot(px, pz) < 560 && !auCoeur(px, pz) });
    }
  });
  /* Les tas de gros blocs ronds de Cholla Springs (relief.js : les affleurements, les Twin Rocks, Hanging Rock, Repentance Rock) : de vrais rochers.
     Un caillou d'échelle s fait environ 1,4 s de large et 0,6 s de haut. Ils arrêtent le perso jusqu'à 1,8 km. */
  for (const b of tasDeBlocs(-2200, -2200, 2200, 2200)) {
    const s = b.r * (b.forme ? 1.25 : 1.3);
    rochers.push({ x: b.x, z: b.z, s, solide: Math.hypot(b.x, b.z) < 1800, tas: true });
  }
  /* Au pied du ballast, loin de la ville : des pierres que les terrassiers ont roulées hors de l'emprise, seules ou par deux ou trois, de loin en loin ;
     sous le viaduc, des blocs tombés dans le fond du ravin, plus serrés, là où passe la limite (à 10 m des rails, au large des chevalets).
     Les grosses arrêtent le perso, comme un tas de traverses : on en fait le tour. Tirées à part (leur propre hasard), après tous les autres rochers. */
  {
    const B = BORD_VOIE, N = B.axe.length;
    let h = 7717;
    const q = () => { h = (h * 16807) % 2147483647; return h / 2147483647; };
    for (let i = 0, prochain = 0; i < N; i += 1) {
      if (B.s[i] < prochain) continue;
      const [ax, az] = B.axe[i], [nx, nz] = B.nor[i], sousPont = dansPont(ax, az, 1);
      prochain = B.s[i] + (sousPont ? 16 + q() * 18 : 45 + q() * 120);
      if (!B.vu[i] || Math.hypot(ax, az) < 260 || Math.hypot(ax - LIEUX.mercer.x, az - LIEUX.mercer.z) < 75 || B.passages.some((p) => Math.abs(p.s - B.s[i]) < 20)) continue;
      if (tasDeLaVoie().some((t) => Math.abs(B.s[t.i] - B.s[i]) < t.L / 2 + 6)) continue;
      const cote = q() < 0.62 ? 1 : -1, n = 1 + Math.floor(q() * q() * 3);
      for (let k = 0; k < n; k += 1) {
        const s = 0.45 + q() ** 1.6 * 1.05, lat = cote * (B.off[i] + 0.15 + s * 0.7 + q() * 2.2), le = (q() - 0.5) * 6;
        const x = ax + nx * lat - nz * le, z = az + nz * lat + nx * le;
        if (niveauEau(x, z) > hauteur(x, z) - 0.3 || pente(x, z) > 0.35) continue;
        rochers.push({ x, z, s, solide: s > 0.8, voie: true });
      }
    }
  }
  /* Chaque rocher sur son vrai sol (relief.js, assise) : celui qui déborde au bord d'une falaise est écarté, celui qui flotte un peu sur une pente est enfoncé.
     L'écarté reste dans la liste, marqué : pierres() (flore.js) tire quand même ses dés, et les autres rochers gardent leur forme, leur teinte et leur tour.
     Il n'arrête plus le perso. Le reste ne bouge pas : y est la hauteur où pierres() le pose. */
  // C'est long (le vrai sol sous chacun) : gardé d'une visite à l'autre (memoire.js), tant que relief.js et plan.js ne changent pas. NaN : écarté.
  // (Sans la mémoire, dans les essais sous Node, on calcule.)
  const gardee = typeof lire === "function" ? lire("rochers", "assise") : null;
  const ys = gardee instanceof Float32Array && gardee.length === rochers.length ? gardee : null;
  const neufs = ys ? null : new Float32Array(rochers.length);
  rochers.forEach((b, i) => {
    let y;
    if (ys) y = Number.isNaN(ys[i]) ? null : ys[i];
    else { y = assise(b.x, b.z, b.s, hauteur(b.x, b.z) + b.s * 0.1); neufs[i] = y === null ? NaN : y; }
    if (y === null) { b.ecarte = true; b.solide = false; } else b.y = y;
  });
  if (neufs && typeof garder === "function") garder("rochers", "assise", neufs);
  nature = { saguaros, josues, rochers };
  return nature;
}

// Les poteaux du télégraphe le long de la voie, et ceux de la route de l'est : les mêmes listes que decor.js (routes.js), là où ils sont dessinés.
const POTEAUX_VOIE = RT.poteauxDeLaVoie().filter(Boolean).map((p) => [p.x, p.z]).concat(RT.poteauxDeLEst().map((p) => [p.x, p.z]));

/* Les solides dehors, à leur taille. Ce qui se dessine dans bazar.js, environs.js et decor.js est repris ici en mètres, à la même place
   et avec le même angle : une meule, une caisse ou une clôture arrêtent le perso, ou on monte dessus s'il est bas. Les tombes, les
   bornes et les cairns reprennent les tirages de environs.js dans le même ordre, pour tomber aux mêmes endroits. */
const alea = (graine) => { let g = graine; return () => { g = (g * 16807) % 2147483647; return g / 2147483647; }; };
// Le point (cu, cv) du repère d'un objet posé en (ox, oz) et tourné de a.
const enRepere = (ox, oz, a, cu, cv) => [ox + cu * Math.cos(a) + cv * Math.sin(a), oz - cu * Math.sin(a) + cv * Math.cos(a)];
// Un pavé de L × W, centré en (cu, cv) dans le repère de l'objet, tourné en plus de ai.
const pave = (ox, oz, a, cu, cv, L, W, ai = 0) => {
  const [mx, mz] = enRepere(ox, oz, a, cu, cv), t = a + ai, c = Math.cos(t), s = Math.sin(t);
  const p = (u, v) => [mx + u * c + v * s, mz - u * s + v * c];
  return [p(-L / 2, -W / 2), p(L / 2, -W / 2), p(L / 2, W / 2), p(-L / 2, W / 2)];
};
// Un disque en douze côtés, en (x, z) du monde, ou centré dans le repère d'un objet.
const disque = (x, z, r) => Array.from({ length: 12 }, (_, i) => [x + Math.cos((i / 12) * Math.PI * 2) * r, z + Math.sin((i / 12) * Math.PI * 2) * r]);
const disqueObjet = (ox, oz, a, cu, cv, r) => { const [x, z] = enRepere(ox, oz, a, cu, cv); return disque(x, z, r); };
// Une bande de l'épaisseur e le long du segment de p à q.
const ruban = (p, q, e) => {
  const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (-(q[1] - p[1]) / L) * e / 2, nz = ((q[0] - p[0]) / L) * e / 2;
  return [[p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz]];
};
const carre = (x, z, c) => [[x - c / 2, z - c / 2], [x + c / 2, z - c / 2], [x + c / 2, z + c / 2], [x - c / 2, z + c / 2]];
const milieuPoly = (poly) => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
const enMonde = (ox, oz, pts) => pts.map(([x, z]) => [ox + x, oz + z]);
// La distance d'un point à un contour (zéro dedans), pour écarter une clôture d'un mur.
const distContour = (poly, x, z) => {
  let d = 1e9, dedans = false;
  for (let a = 0, b = poly.length - 1; a < poly.length; b = a, a += 1) {
    const [ax, az] = poly[b], [bx, bz] = poly[a];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) dedans = !dedans;
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return dedans ? 0 : d;
};

// Un objet du bazar, d'après bazar.js : même origine, même angle (c.a, ou celui que bazar.js tire de la place), mêmes dimensions.
// Une botte de foin fait 1,4 × 0,85 × 0,7 m ; un tas de bottes, trois bottes ; une caisse, un cube de son côté.
function solidesBazar(c) {
  const [ox, oz] = versMonde(c.x, c.y), a = c.a ?? ((c.x * 13.7 + c.y * 7.3) % 6.28), b = c.b || 0;
  const bo = (poly, h) => ({ poly, y0: 0, y1: b + h, nom: c.t });
  switch (c.t) {
    case "tonneau": return [bo(disqueObjet(ox, oz, a, 0, 0, 0.39), 0.95)];
    case "couche": return [bo(pave(ox, oz, a, 0, 0, 0.78, 1.0), 0.78)];
    case "sac": return [bo(disqueObjet(ox, oz, a, 0, 0, 0.34), 0.55)];
    case "sacs": return [bo(pave(ox, oz, a, 0, -0.15, 1.3, 1.18), 0.8)];
    case "caisse": return [bo(pave(ox, oz, a, 0, 0, 0.95, 0.95), 0.95)];
    case "grandeCaisse": return [bo(pave(ox, oz, a, 0, 0, 1.35, 1.35), 1.35)];
    case "petiteCaisse": return [bo(pave(ox, oz, a, 0, 0, 0.62, 0.62), 0.62)];
    case "table": return [bo(pave(ox, oz, a, 0, 0, 1.35, 1.0), 0.86)];
    case "bidon": return [bo(disqueObjet(ox, oz, a, 0, 0, 0.19), 0.6)];
    case "malle": return [bo(pave(ox, oz, a, 0, 0, 1.0, 0.58), 0.71)];
    case "foin": return [bo(pave(ox, oz, a, 0, 0, 1.4, 0.85), 0.7)];
    case "tas": return [bo(pave(ox, oz, a, -0.85, 0, 1.4, 0.85, 0.05), 0.7), bo(pave(ox, oz, a, 0.65, 0.05, 1.4, 0.85, -0.04), 0.7), bo(pave(ox, oz, a, -0.05, 0, 1.4, 0.85, 0.1), 1.4)];
    case "planches": return [bo(pave(ox, oz, a, 0, 0, 2.7, 1.04), 0.55)];
    case "seau": return [bo(disqueObjet(ox, oz, a, 0, 0, 0.15), 0.3)];
    case "abreuvoir": return [bo(pave(ox, oz, a, 0, 0, 1.9, 0.8), 0.7)];
    case "brouette": return [bo(pave(ox, oz, a, -0.08, 0, 1.52, 0.54), 0.75)];
    case "latrines": return [bo(pave(ox, oz, a, 0, 0, 1.8, 1.8), 2.5)];
    case "tasBois": return [bo(pave(ox, oz, a, 0, 0, 2.4, 0.8), 1.0), bo(disqueObjet(ox, oz, a, 0.5, 1.0, 0.3), 0.56)];
    case "cage": return [bo(pave(ox, oz, a, 0, 0, 1.6, 1.36), 1.25), bo(pave(ox, oz, a, 0.2, 0.92, 0.3, 0.67), 0.52)];
    case "charrette": return [bo(pave(ox, oz, a, 0, 0, 2.4, 1.9), 1.25), bo(pave(ox, oz, a, 1.8, 0, 1.2, 0.8), 0.45)];
    // Le linge : deux poteaux, aux deux bouts de la corde (la corde est au-dessus de la tête).
    case "linge": return [[c.x, c.y], [c.x2, c.y2]].map(([x, y]) => { const [px, pz] = versMonde(x, y); return { poly: carre(px, pz, 0.2), y0: 0, y1: 2.25, nom: "poteau du linge" }; });
    default: return [];
  }
}

/* Un meuble des porches (MEUBLES), à la taille de ce que dessine pieces.js : un banc (assise à 45 cm, dossier à 86 cm, 34 cm de profondeur
   et le dossier derrière), une chaise (un carré de 50 cm, son dossier à 1,18 m, tournée comme on veut : un disque), un tonneau, une caisse. */
function solidesMeuble(m) {
  const bo = (poly, h) => ({ poly, y0: 0, y1: m.sol + h, nom: m.t });
  if (m.t === "banc") return [bo(ruban(versMonde(...m.a), versMonde(...m.b), 0.5), 0.86)];
  const [x, z] = versMonde(m.x, m.y);
  if (m.t === "chaise") return [bo(disque(x, z, 0.3), 1.18)];
  if (m.t === "tonneau") return [bo(disque(x, z, 0.36), 0.92)];
  if (m.t === "caisse") return [bo(pave(x, z, m.a || 0, 0, 0, m.c, m.c), m.c + (m.sur || 0))];
  return [];
}

// Les lieux et les routes : ce qui se dessine dans environs.js et decor.js, à la place de LIEUX, des routes et de la ville.
function solidesDehors(existants) {
  const out = [];
  // Une clôture de bord de route ne se pose pas contre un bâtiment : on l'écarte d'un mètre de ses murs.
  const presDUnMur = (x, z) => existants.some((s) => s.y1 > 3 && distContour(s.poly, x, z) < 1);
  // Dans un lieu bâti, tout se pose au sol du lieu (comme dans environs.js) ; ailleurs, au sol de chaque point.
  let gLieu = null;
  // Un solide posé sur le sol : sa hauteur se compte au-dessus de la terre. Il descend assez bas pour tenir sur une pente.
  const poser = (poly, h, nom, g = null) => { const [x, z] = milieuPoly(poly), base = g ?? gLieu ?? hauteur(x, z); out.push({ poly, y0: base - 6, y1: base + h, nom }); };
  const pieu = (x, z, c, h, nom) => poser(carre(x, z, c), h, nom);
  const cloture = (p, q, h, nom) => poser(ruban(p, q, 0.14), h, nom, gLieu ?? Math.max(hauteur(p[0], p[1]), hauteur(q[0], q[1])));
  const suivre = (pts, h, nom) => { for (let i = 1; i < pts.length; i += 1) cloture(pts[i - 1], pts[i], h, nom); };
  // Une tombe, comme tombe() dans environs.js : la croix (son montant, sa barre) ou la pierre, avec le même tirage de nombres.
  const tombeSol = (r, ox, oz, a, x, z) => {
    if (r() > 0.32) {
      r(); r();
      const h = 0.9 + r() * 0.4;
      poser(pave(ox, oz, a, x, z - 0.95, 0.54, 0.12), h, "tombe");
    } else {
      const w = 0.28 + r() * 0.12, hh = 0.6 + r() * 0.3, ry = (r() - 0.5) * 0.25;
      r();
      poser(pave(ox, oz, a, x, z - 1, 2 * w, 0.1, ry), hh, "tombe");
    }
  };
  // Les poteaux indicateurs : même calcul qu'auBord dans environs.js.
  const auBord = (i, x, z) => {
    const ro = ROUTES[i];
    let m = 0, md = Infinity;
    ro.p.forEach((q, k) => { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < md) { md = e; m = k; } });
    const a = ro.p[Math.max(0, m - 1)], b = ro.p[Math.min(ro.p.length - 1, m + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [ro.p[m][0] - ((b[1] - a[1]) / n) * (ro.l * 0.5 + 3.4), ro.p[m][1] + ((b[0] - a[0]) / n) * (ro.l * 0.5 + 3.4)];
  };
  // Le bord d'une route, à d mètres du point le plus proche de (x, z) : pour les épaves.
  const bord = (i, x, z, d) => {
    const ro = ROUTES[i];
    let m = 0, md = Infinity;
    ro.p.forEach((q, k) => { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < md) { md = e; m = k; } });
    const a = ro.p[Math.max(0, m - 1)], b = ro.p[Math.min(ro.p.length - 1, m + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [ro.p[m][0] - ((b[1] - a[1]) / n) * d, ro.p[m][1] + ((b[0] - a[0]) / n) * d];
  };

  // La ferme : ses meules, son moulin, sa galerie, ses clôtures, son épouvantail.
  {
    const [fx, fz] = [LIEUX.ferme.x, LIEUX.ferme.z];
    gLieu = hauteur(fx, fz);
    for (const [mx, mz, s] of [[0, 6, 1], [5, 3, 0.8], [33, -5, 1.15], [38, -2, 0.9]]) poser(disque(fx + mx, fz + mz, 1.6 * s), 2.72 * s, "meule");
    // Le moulin est un treillis : on bloque son pied, les contreventements arrêtent le perso.
    pieu(fx - 6, fz + 8, 4.8, 2.0, "pied du moulin");
    poser(pave(fx, fz, 0, -24, -10.6, 12.8, 2.8), 0.45, "galerie");
    for (const px of [-30, -26.4, -21.6, -18]) pieu(fx + px, fz - 9.4, 0.2, 3.05, "poteau de la galerie");
    suivre(enMonde(fx, fz, [[-34, -30], [-34, 12], [-6, 14]]), 1.05, "clôture");
    suivre(enMonde(fx, fz, [[30, -32], [46, -32], [46, -8], [30, -8]]), 1.05, "clôture");
    for (const [x1, z1, x2, z2] of [[-74, -36, -38, -2], [-74, 4, -38, 34], [-30, 14, 2, 46]]) suivre(enMonde(fx, fz, [[x1, z1], [x2, z1], [x2, z2], [x1, z2], [x1, z1]]), 1.05, "clôture");
    pieu(fx - 56, fz - 20, 0.5, 2.4, "épouvantail");
  }
  // MacFarlane's Ranch : sa galerie, ses barriques et sa caisse, ses corrals, sa citerne, son portique.
  {
    const [rx, rz] = [LIEUX.ranch.x, LIEUX.ranch.z];
    gLieu = hauteur(rx, rz);
    poser(pave(rx, rz, 0, 0, -9.5, 24.8, 3), 0.55, "galerie");
    for (const px of [-12.2, -7.3, -2.4, 2.4, 7.3, 12.2]) pieu(rx + px, rz - 10.8, 0.2, 3.2, "poteau de la galerie");
    poser(pave(rx, rz, 0, 0, -11.35, 2.8, 0.7), 0.28, "marche");
    for (const [cx, cz] of [[14, -9.4], [15, -9.2]]) poser(disqueObjet(rx, rz, 0, cx, cz, 0.39), 1.45, "barrique");
    poser(pave(rx, rz, 0, -10, -9.6, 0.9, 0.9, 0.3), 1.45, "caisse");
    suivre(enMonde(rx, rz, [[-58, -34], [-22, -34], [-22, -11], [-58, -11], [-58, -34]]), 1.05, "corral");
    suivre(enMonde(rx, rz, [[22, -40], [58, -40], [58, -18], [22, -18], [22, -40]]), 1.05, "corral");
    suivre(enMonde(rx, rz, [[-58, -11], [-58, 22], [-22, 22]]), 1.05, "corral");
    pieu(rx - 15, rz + 16, 4.8, 2.0, "pied de la citerne");
    for (const s of [-4.8, 4.8]) pieu(rx + s, rz - 44, 0.42, 6.4, "portique");
  }
  // Mercer Station : les bancs, les caisses et les barriques du quai, les poteaux de l'auvent et des panneaux, la citerne de la gare.
  {
    const [mx, mz] = [LIEUX.mercer.x, LIEUX.mercer.z];
    gLieu = hauteur(mx, mz);
    for (const bx of [-20, 18]) poser(pave(mx, mz, 0, bx, 2.22, 2.4, 0.54), 1.55, "banc");
    for (const [cx, cz, cote, a, haut] of [[-16, 1.2, 0.9, 0.2, 1.4], [-15.2, 1.6, 0.7, -0.3, 1.2], [24, 1.8, 1.1, 0.5, 1.6], [11, 2, 1, 0.3, 1.5]]) poser(pave(mx, mz, 0, cx, cz, cote, cote, a), haut, "caisse");
    for (const [cx, cz] of [[-11, 1.8], [-10, 2]]) poser(disqueObjet(mx, mz, 0, cx, cz, 0.39), 1.4, "barrique");
    for (const px of [-6, 0, 6]) pieu(mx + px, mz + 0.5, 0.18, 3.5, "poteau de l'auvent");
    for (const x of [-27.9, -24.1, 32.1, 35.9]) pieu(mx + x, mz + 2.4, 0.12, 3.5, "poteau du panneau");
    pieu(mx + 17, mz + 6, 4.5, 2.0, "pied de la citerne de la gare");
  }
  // Coot's Chapel : les marches du clocher, le cimetière clos de piquets, ses tombes, son arbre mort.
  {
    const [cx, cz] = [LIEUX.chapelle.x, LIEUX.chapelle.z];
    gLieu = hauteur(cx, cz);
    poser(pave(cx, cz, 0, 0, -10.3, 3.4, 1.0), 0.34, "marche");
    poser(pave(cx, cz, 0, 0, -11.3, 4, 1), 0.17, "marche");
    suivre(enMonde(cx, cz, [[7, -11], [14.5, -11]]), 0.95, "clôture du cimetière");
    suivre(enMonde(cx, cz, [[17, -11], [27, -11], [27, 11], [7, 11], [7, -11]]), 0.95, "clôture du cimetière");
    pieu(cx + 14.5, cz - 11, 0.2, 1.6, "poteau du portail");
    pieu(cx + 17, cz - 11, 0.2, 1.6, "poteau du portail");
    const r = alea(2201);
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 6; j += 1) {
      if (r() < 0.2) continue;
      const x = 9.6 + j * 2.9 + (r() - 0.5) * 0.6, z = -6.6 + i * 4.6 + (r() - 0.5) * 0.7;
      tombeSol(r, cx, cz, 0, x, z);
    }
    poser(disque(cx + 25, cz - 8, 0.34), 2.5, "arbre mort");
  }
  // Odd Fellow's Rest : la clôture à portail, ses poteaux, ses tombes, ses deux arbres morts.
  {
    const [ox, oz] = [LIEUX.cimetiere.x, LIEUX.cimetiere.z];
    gLieu = hauteur(ox, oz);
    suivre(enMonde(ox, oz, [[-2.2, -16], [-19, -16], [-19, 16], [19, 16], [19, -16], [2.2, -16]]), 1.05, "clôture du cimetière");
    pieu(ox - 2.2, oz - 16, 0.32, 4.1, "poteau du portail");
    pieu(ox + 2.2, oz - 16, 0.32, 4.1, "poteau du portail");
    const r = alea(4177);
    for (let i = 0; i < 7; i += 1) for (let j = 0; j < 12; j += 1) {
      if (r() < 0.22 || (Math.abs(j - 5.5) < 1.1 && i < 2)) continue;
      const x = -16 + j * 2.9 + (r() - 0.5) * 0.7, z = -10 + i * 3.9 + (r() - 0.5) * 0.8;
      tombeSol(r, ox, oz, 0, x, z);
    }
    poser(disque(ox - 14, oz - 6, 0.37), 2.5, "arbre mort");
    poser(disque(ox + 15, oz + 11, 0.29), 2.5, "arbre mort");
  }
  // Two Crows : le chariot abandonné, les latrines, l'arbre mort.
  {
    const [kx, kz] = [LIEUX.corbeaux.x, LIEUX.corbeaux.z];
    gLieu = hauteur(kx, kz);
    // Jusqu'en haut des arceaux de sa bâche : on ne se tient pas dessous, debout sur le plancher.
    poser(pave(kx, kz, 0, 10.5, 3.5, 3.6, 2.0, 0.8), 2.3, "chariot abandonné");
    poser(pave(kx, kz, 0, -13, 5, 1.46, 1.46, 0.4), 2.45, "latrines");
    // Le panneau de Two Crows : une planche à hauteur de tête, sur ses montants.
    poser(ruban([kx - 3, kz + 8.2], [kx + 0.2, kz + 8.2], 0.1), 1.65, "panneau");
    // Les deux poutres tombées dans la ruine, en travers, du sol jusqu'à la hauteur de la tête.
    poser(ruban([kx - 1, kz - 5.4], [kx + 2.6, kz - 1.8], 0.28), 1.3, "poutre tombée");
    poser(ruban([kx - 3, kz + 5.4], [kx + 0.5, kz + 2.8], 0.26), 1.3, "poutre tombée");
    poser(disque(kx + 6, kz - 11, 0.38), 2.5, "arbre mort");
  }
  // Hanging Rock : l'arbre de la corde.
  gLieu = null;
  poser(disque(LIEUX.pendu.x, LIEUX.pendu.z, 0.62), 2.5, "arbre de la corde", hauteur(LIEUX.pendu.x, LIEUX.pendu.z));
  poser(ruban([LIEUX.pendu.x - 4, LIEUX.pendu.z + 3], [LIEUX.pendu.x - 1.2, LIEUX.pendu.z + 3.2], 0.1), 1.65, "panneau", hauteur(LIEUX.pendu.x, LIEUX.pendu.z));
  // Plainview : les derricks de la plaine du sud, leurs pieds, leur cabane.
  for (const [x, z, h] of [[70, 1470, 24], [120, 1420, 26], [188, 1500, 23], [40, 1540, 25], [240, 1450, 27], [300, 1540, 24], [150, 1580, 26]]) {
    pieu(x, z, 8.4, 2.0, "derrick");
    poser(pave(x, z, 0, 7, 2, 3, 4), 2.4, "cabane du derrick");
  }
  // Le château d'eau et la citerne : leurs pieds.
  for (const c of [CHATEAU, CITERNE]) {
    const [x, z] = versMonde(c.x, c.y), j = c.r * ECHELLE * 0.7, h = c.pied + (c === CHATEAU ? 4.6 : 3.4);
    pieu(x, z, 2 * j * 1.25 + 0.46, 2.0, c === CHATEAU ? "pied du château d'eau" : "pied de la citerne");
  }
  // Les poteaux indicateurs des carrefours (au sol de chaque point).
  gLieu = null;
  for (const { p: [x, z] } of RT.INDICATEURS) pieu(x, z, 0.17, 3.1, "poteau indicateur");
  // Les poteaux du télégraphe le long de la voie : huit mètres, comme dans decor.js.
  for (const [x, z] of POTEAUX_VOIE) pieu(x, z, 0.4, HAUT_POTEAU, "poteau du télégraphe");
  // Les bords des routes : les bornes, les cairns et les croix, tirés comme dans abords() ; puis les clôtures ; puis les épaves.
  {
    const r = alea(4242);
    ROUTES.forEach((ro) => {
      let s = 0, suite = 110 + r() * 110;
      for (let k = 1; k < ro.p.length; k += 1) {
        const a = ro.p[k - 1], b = ro.p[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        s += L;
        if (s < suite) continue;
        suite = s + 210 + r() * 260;
        if (Math.hypot(a[0], a[1]) < 130 || Math.abs(a[0]) > 1480 || Math.abs(a[1]) > 1480) continue;
        const c = r() < 0.5 ? 1 : -1, dec = (ro.l * 0.5 + 2.2 + r() * 1.4) * c;
        const x = a[0] - ((b[1] - a[1]) / L) * dec, z = a[1] + ((b[0] - a[0]) / L) * dec;
        const t = r();
        if (t < 0.52) { for (let i = 0; i < 6; i += 1) r(); pieu(x, z, 0.16, 1.25, "borne"); }
        else if (t < 0.86) { for (let i = 0; i < 66; i += 1) r(); poser(disque(x, z, 0.55), 0.7, "cairn"); }
        else { const ry = r() * 6.28; tombeSol(r, x, z, ry, 0, 0); }
      }
    });
    // Les clôtures le long des terres : une barrière à 4,2 m du bord, comme cloture() dans environs.js.
    const clotureRoute = (ro, test, cote) => {
      const pts = [];
      for (let k = 1; k < ro.p.length; k += 1) {
        const a = ro.p[k - 1], b = ro.p[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        if (!test(a[0], a[1])) { if (pts.length) pts.length = 0; continue; }
        const dec = (ro.l * 0.5 + 4.2) * cote;
        const n = Math.max(1, Math.round(L / 9));
        for (let q = 0; q <= n; q += 1) {
          const u = q / n, x = a[0] + (b[0] - a[0]) * u - ((b[1] - a[1]) / L) * dec, z = a[1] + (b[1] - a[1]) * u + ((b[0] - a[0]) / L) * dec;
          if (pts.length) {
            const p = pts[pts.length - 1];
            if (Math.hypot(p[0] - x, p[1] - z) < 2) continue;
            if (!presDUnMur((p[0] + x) / 2, (p[1] + z) / 2)) cloture(p, [x, z], 1.05, "clôture de terre");
          }
          pts.push([x, z]);
        }
      }
    };
    const [est, , , , , , , ouest] = ROUTES;
    clotureRoute(est, (x) => x > 1130 && x < 1270, 1);
    clotureRoute(est, (x) => x > 1310 && x < 1450, 1);
    clotureRoute(est, (x) => x > 1180 && x < 1420, -1);
    clotureRoute(ouest, (x) => x < -780 && x > -1010, 1);
    clotureRoute(ouest, (x) => x < -700 && x > -830, -1);
    // Les épaves : la caisse de la voiture, et sa roue de face.
    for (const [args, a] of [[[0, 300, -38, 7.5], 0.5], [[3, -150, 450, -7], 2], [[4, -560, 532, 8], 4.1]]) {
      const [x, z] = bord(...args);
      poser(pave(x, z, a, 0, 0, 3.4, 1.5), 1.1, "épave");
      poser(pave(x, z, a, 1.3, -0.8, 1.16, 0.1), 1.16, "épave");
      poser(pave(x, z, a, 2.95, 0.15, 2.3, 0.2), 0.62, "brancard de l'épave");
    }
    // Les abreuvoirs des carrefours, les carcasses (on monte sur leurs os), la clôture du bout des terres et sa barrière (routes.js, comme environs.js).
    for (const b of RT.ABREUVOIRS) poser(pave(b.x, b.z, b.a, 0, 0, 2.2, 0.7), 0.55, "abreuvoir");
    for (const k of RT.carcasses()) poser(pave(k.x, k.z, k.a, 0, 0, 2.2, 0.8), 0.4, "carcasse");
    const { pts, barriere: bar } = RT.clotureDuBout();
    for (let i = 1; i < pts.length; i += 1) {
      const [a, b] = [pts[i - 1], pts[i]];
      if (Math.abs((a[1] + b[1]) / 2 - bar.z) < bar.l / 2 + 4) continue;
      cloture(a, b, 1.3, "clôture du bout des terres");
    }
    cloture([RT.BOUT_EST - 1.5, bar.z - bar.l / 2 - 4], [RT.BOUT_EST - 1.5, bar.z + bar.l / 2 + 4], 1.6, "barrière du bout des terres");
  }
  // La cabane du chemin de Coot's : la maison, l'appentis, le corral, les latrines, le bois, l'abreuvoir (routes.js, CABANE_PLAN).
  {
    const C = RT.CABANE, Pl = RT.CABANE_PLAN, W = (x, z) => RT.dansCabane(x, z);
    gLieu = C.y;
    const boite = (x1, z1, x2, z2, h, nom) => poser([W(x1, z1), W(x2, z1), W(x2, z2), W(x1, z2)], h, nom);
    boite(Pl.maison.x1, Pl.maison.z1, Pl.maison.x2, Pl.maison.z2, Pl.maison.faite, "cabane");
    boite(Pl.appentis.x1, Pl.appentis.z1 + 0.1, Pl.appentis.x2, Pl.appentis.z1 + 0.25, Pl.appentis.h, "appentis");
    boite(Pl.appentis.x2 - 0.15, Pl.appentis.z1, Pl.appentis.x2, Pl.appentis.z2, Pl.appentis.h, "appentis");
    boite(Pl.appentis.x1, Pl.appentis.z2 - 0.15, Pl.appentis.x2, Pl.appentis.z2, Pl.appentis.h, "appentis");
    boite(Pl.latrines.x - 0.7, Pl.latrines.z - 0.7, Pl.latrines.x + 0.7, Pl.latrines.z + 0.7, 2.4, "latrines");
    boite(Pl.bois.x - 0.55, Pl.bois.z - 0.5, Pl.bois.x + 1.9, Pl.bois.z + 0.5, 0.5, "bois coupé");
    const ab = Pl.abreuvoir;
    boite(ab.x - 0.3, ab.z - 0.9, ab.x + 0.3, ab.z + 0.9, 0.5, "abreuvoir");
    gLieu = null;
    suivre(Pl.corral.map(([x, z]) => W(x, z)), 1.15, "corral");
    gLieu = null;
  }
  // Les derniers : le bois empilé, l'échafaudage, les caisses des estrades et du quai du docteur, les abreuvoirs des barres.
  {
    const [lx, lz] = versMonde(900, 470);
    poser(pave(lx, lz, 0, 0, 0.45, 3.6, 1.16), 0.6, "bois empilé");
    const [ex, ez] = versMonde(925, 480);
    for (const [dx, dz] of [[0, 0], [2.4, 2.2], [-1.2, 1.3], [1.2, 3.5]]) pieu(ex + dx, ez + dz, 0.13, 5.2, "échafaudage");
    for (const e of ESTRADES) {
      const [cx, cz] = versMonde(e.poly[0][0] + 12, e.poly[0][1] + 15);
      poser(pave(cx, cz, 0.2, 0, 0, 0.9, 0.9), e.h + 0.9, "caisse");
      poser(pave(cx + 1.1, cz + 0.3, 0.5, 0, 0, 0.7, 0.7), e.h + 0.7, "caisse");
      if (e.h > 0.5) poser(disqueObjet(cx, cz, 0, 2.2, -0.3, 0.39), e.h + 0.9, "barrique");
    }
    for (const [px, py, s, a] of [[165, 560, 1, 0.1], [156, 562, 0.8, 0.4], [168, 572, 0.9, 0.2]]) {
      const [x, z] = versMonde(px, py);
      poser(pave(x, z, a, 0, 0, s, s), PLATEFORME.h + s, "caisse");
    }
    // L'abreuvoir du paddock, et la barrière laissée ouverte à côté.
    const [ax, az] = versMonde(236, 34);
    poser(pave(ax, az, 0, 0, 0, 2.3, 0.7), 0.55, "abreuvoir du paddock");
    poser(ruban(versMonde(...BARRIERE_PADDOCK[0]), versMonde(...BARRIERE_PADDOCK[1]), 0.1), 1.0, "barrière du paddock");
    for (const b of BARRES) {
      if (b.auge === false) continue;
      const [[x1, z1], [x2, z2]] = b.points.map(([x, y]) => versMonde(x, y));
      const ux = x2 - x1, uz = z2 - z1, L = Math.hypot(ux, uz);
      poser(pave(x2 + (ux / L) * 1.3, z2 + (uz / L) * 1.3, -Math.atan2(uz, ux), 0, 0, 1.5, 0.6), 0.5, "abreuvoir");
    }
  }
  return out;
}

// Tout ce qui arrête les persos ou les porte : des prismes (contour en mètres, y0 → y1).
export function solides() {
  const prisme = (poly, y0, y1, nom) => ({ poly: poly.map(([x, y]) => versMonde(x, y)), y0, y1, nom });
  const out = [];
  for (const b of BATIMENTS) {
    out.push(prisme(b.poly, 0, Math.max(b.h, b.fronton || 0), b.id));
    if (b.porche) out.push(prisme(b.porche, 0, b.deckH, `${b.id}-porche`));
    for (const m of b.marches || []) out.push(prisme(m.poly, 0, m.h, `${b.id}-marche`));
    for (const [x, y] of b.poteaux || []) out.push(prisme(rect(x - 0.9, y - 0.9, x + 0.9, y + 0.9), 0, b.auvent || 3, `${b.id}-poteau`));
    for (const [[x1, y1], [x2, y2]] of b.gardes || []) {
      const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len * 0.6, ny = (x2 - x1) / len * 0.6;
      out.push(prisme([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]], 0, b.deckH + 1.1, `${b.id}-garde`));
    }
  }
  for (const m of MURETS) {
    for (let i = 1; i < m.points.length; i += 1) {
      const [x1, y1] = m.points[i - 1], [x2, y2] = m.points[i];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = -(y2 - y1) / len * m.e / 2, ny = (x2 - x1) / len * m.e / 2;
      out.push(prisme([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]], 0, m.h, m.nom));
    }
  }
  {
    const G = GRANGE, F0 = G.forge;
    const R = (x1, z1, x2, z2, y0, y1, nom) => out.push({ poly: [[Math.min(x1, x2), Math.min(z1, z2)], [Math.max(x1, x2), Math.min(z1, z2)], [Math.max(x1, x2), Math.max(z1, z2)], [Math.min(x1, x2), Math.max(z1, z2)]], y0, y1, nom });
    const { x0, z0, x1, z1, zc, hMur, hFaite, H, allee, demiPorte, xEchelle, xPont, largePont } = G;
    const e = 0.16;
    R(x0, z0 - e, x1, z0, 0, hMur, "grange");
    R(x0, z1, x1, z1 + e, 0, hMur, "grange");
    R(x0 - e, z0, x0, zc - demiPorte, 0, hFaite, "grange");
    R(x0 - e, zc + demiPorte, x0, z1, 0, hFaite, "grange");
    R(x0 - e, zc - demiPorte, x0, zc + demiPorte, 3.5, hFaite, "grange");
    R(x1, z0, x1 + e, zc - 0.7, 0, hFaite, "grange");
    R(x1, zc + 0.7, x1 + e, z1, 0, hFaite, "grange");
    R(x1, zc - 0.7, x1 + e, zc + 0.7, 2.4, hFaite, "grange");
    // Les vantaux poussés.
    for (const s of [-1, 1]) R(x0 - 0.36, zc + s * demiPorte, x0 - 0.16, zc + s * (demiPorte + 2.1), 0, 3.5, "vantail");
    // Les stalles : le devant, à mi-hauteur.
    for (const s of [-1, 1]) R(x0 + 0.3, zc + s * allee, x1 - 0.3, zc + s * (allee + 0.14), 0, 1.5, "stalle");
    // Le fenil et la passerelle.
    R(x0, z0, x1, zc - allee, H - 0.25, H, "fenil");
    R(x0, zc + allee, x1, z1, H - 0.25, H, "fenil");
    R(xPont - largePont / 2, zc - allee, xPont + largePont / 2, zc + allee, H - 0.25, H, "passerelle");
    for (const s of [-1, 1]) R(xPont + (s * largePont) / 2 - 0.05, zc - allee, xPont + (s * largePont) / 2 + 0.05, zc + allee, H, H + 1.2, "garde");
    const garde = (xa, xb, z) => { if (xb > xa) R(xa, z - 0.05, xb, z + 0.05, H, H + 1.2, "garde"); };
    garde(x0, xEchelle - 0.6, zc + allee);
    garde(xEchelle + 0.6, xPont - largePont / 2, zc + allee);
    garde(xPont + largePont / 2, x1, zc + allee);
    garde(x0, xPont - largePont / 2, zc - allee);
    garde(xPont + largePont / 2, x1, zc - allee);
    // Les tas de foin, là-haut : on ne les traverse pas.
    for (const s of [-1, 1]) {
      const zh = (s > 0 ? z1 : z0) - s * 1.45;
      R(x0 + (x1 - x0) * 0.25 - 2, zh - 0.9, x0 + (x1 - x0) * 0.25 + 2, zh + 0.9, H, H + 1.5, "foin");
      R(x0 + (x1 - x0) * 0.66 - 2.3, zh - 0.9, x0 + (x1 - x0) * 0.66 + 2.3, zh + 0.9, H, H + 1.5, "foin");
      R(x0 + 0.6, zc + s * (allee + 0.65), x0 + 2.9, zc + s * (allee + 1.25), H, H + 1, "bottes");
    }
    // Dans l'allée.
    R(x1 - 2.9, zc - allee + 0.12, x1 - 0.55, zc - allee + 0.74, 0, 1, "bottes");
    R(x0 + 1.7, zc - allee + 0.22, x0 + 2.7, zc - allee + 0.78, 0, 1.2, "chevalet");
    // La forge.
    const fx = x1 + F0.large;
    for (const z of [zc - F0.demi, zc, zc + F0.demi]) R(fx - 0.14, z - 0.14, fx + 0.14, z + 0.14, 0, F0.hBas, "poteau");
    R(x1, zc - F0.demi - 0.1, fx, zc - F0.demi, 0, F0.hBas, "mur de la forge");
    const [hx, , hz] = F0.feu;
    R(hx - 1.1, hz - 0.85, hx + 1.1, hz + 0.85, 0, 1.2, "foyer");
    R(hx - 1.9, hz - 0.3, hx - 1.05, hz + 0.3, 0, 1, "soufflet");
    R(F0.enclume[0] - 0.32, F0.enclume[1] - 0.32, F0.enclume[0] + 0.32, F0.enclume[1] + 0.32, 0, 1, "enclume");
    R(F0.baquet[0] - 0.45, F0.baquet[1] - 0.45, F0.baquet[0] + 0.45, F0.baquet[1] + 0.45, 0, 0.7, "baquet");
    R(F0.meule[0] - 0.36, F0.meule[1] - 0.38, F0.meule[0] + 0.36, F0.meule[1] + 0.38, 0, 1, "meule");
    R(fx - 0.3, zc + F0.demi - 0.8, fx + 0.5, zc + F0.demi - 0.2, 0, 1.4, "roues");
  }
  out.push(prisme(RUINE, 0, 0.12, "sol de la ruine"));
  out.push(prisme(PLATEFORME.poly, 0, PLATEFORME.h, "plateforme"));
  out.push(prisme(PLANCHER_DOCTEUR.poly, 0, PLANCHER_DOCTEUR.h, "plancher du dispensaire"));
  for (const m of PLANCHER_DOCTEUR.marches) out.push(prisme(m.poly, 0, m.h, "marche du dispensaire"));
  out.push(prisme(POTENCE.poly, 0, POTENCE.h, "potence"));
  for (const m of POTENCE.marches) out.push(prisme(m.poly, 0, m.h, "marche de la potence"));
  for (const b of BARRES) {
    const [[x1, y1], [x2, y2]] = b.points;
    const len = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / len * 0.8, ny = (x2 - x1) / len * 0.8;
    out.push(prisme([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]], 0, 1.05, "barre d'attache"));
  }
  // Les chevaux à la barre arrêtent aussi : on les contourne.
  for (const b of BARRES) for (const c of chevauxDeLaBarre(b)) {
    const tx = -c.uz * 0.36, tz = c.ux * 0.36, l0 = -0.4, l1 = 2.05;
    out.push({ poly: [[c.barreX + c.ux * l0 + tx, c.barreZ + c.uz * l0 + tz], [c.barreX + c.ux * l1 + tx, c.barreZ + c.uz * l1 + tz], [c.barreX + c.ux * l1 - tx, c.barreZ + c.uz * l1 - tz], [c.barreX + c.ux * l0 - tx, c.barreZ + c.uz * l0 - tz]], y0: 0, y1: 1.5, nom: "cheval" });
  }
  /* Le bazar, à la forme de chaque objet (voir solidesBazar), puis les lieux et les routes (voir solidesDehors). Ce qui est posé sur un autre objet
     compte aussi : son prisme part du sol et monte jusqu'à son dessus. Sans lui, la pile s'arrêtait au premier étage, et la petite caisse du dessus,
     qui déborde, se traversait. */
  for (const c of BAZAR) if (c.solide !== false) out.push(...solidesBazar(c));
  for (const m of MEUBLES) out.push(...solidesMeuble(m));
  // Les lieux bâtis des environs : leurs murs, en mètres, à la hauteur du terrain.
  for (const s of SOLIDES_ENVIRONS) {
    const { x: cx, z: cz } = LIEUX[s.l], y = hauteur(cx, cz);
    out.push({ poly: rectM(cx + s.x1, cz + s.z1, cx + s.x2, cz + s.z2), y0: y - 1, y1: y + s.h, nom: s.nom });
  }
  for (const p of POTEAUX) out.push(prisme(rect(p.x - 1.1, p.y - 1.1, p.x + 1.1, p.y + 1.1), 0, HAUT_POTEAU, "poteau du télégraphe"));
  for (const s of plantes().saguaros) if (s.solide) out.push({ poly: rectM(s.x - 0.32, s.z - 0.32, s.x + 0.32, s.z + 0.32), y0: hauteur(s.x, s.z) - 1, y1: hauteur(s.x, s.z) + s.h, nom: "saguaro" });
  for (const b of BORD_VOIE.passages) {
    const [x, z] = b.croix, y = hauteur(x, z);
    out.push({ poly: rectM(x - 0.15, z - 0.15, x + 0.15, z + 0.15), y0: y - 1, y1: y + 3.3, nom: "croix du passage à niveau" });
  }
  for (const t of tasDeLaVoie()) {
    const y = hauteur(t.x, t.z), du = t.L / 2, dl = t.l / 2, [ux, uz] = [t.ux, t.uz];
    out.push({ poly: [[-du, -dl], [du, -dl], [du, dl], [-du, dl]].map(([a, b]) => [t.x + ux * a - uz * b, t.z + uz * a + ux * b]), y0: y - 1, y1: y + t.h, nom: t.sorte === "rails" ? "rails de rechange" : "traverses" });
  }
  for (const b of plantes().rochers) if (b.solide) out.push({ poly: rectM(b.x - b.s * 0.7, b.z - b.s * 0.55, b.x + b.s * 0.7, b.z + b.s * 0.55), y0: hauteur(b.x, b.z) - 1, y1: hauteur(b.x, b.z) + b.s * 0.7, nom: "rocher" });
  for (const e of ESTRADES) out.push(prisme(e.poly, 0, e.h, "estrade"));
  // Le saloon : tout est en mètres, dans son repère. Ce qui est sous la terrasse et le plancher est déjà dans BATIMENTS.
  const D = SALOON.m;
  const monde = ([x, z]) => [x + ORIGINE_SALOON.x, z + ORIGINE_SALOON.z];
  const prismeM = (poly, y0, y1, nom) => out.push({ poly: poly.map(monde), y0, y1, nom });
  const bande = (a, b, e, y0, y1, nom) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len * e / 2, nz = (b[0] - a[0]) / len * e / 2;
    prismeM([[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y0, y1, nom);
  };
  const HB = SALOON.hBalcon;
  prismeM(contourPlancher(D.balcon), HB - 0.2, HB, "balcon");
  for (let i = 1; i < D.gardeBalcon.length; i += 1) bande(D.gardeBalcon[i - 1], D.gardeBalcon[i], 0.2, HB - 0.2, HB + 1.1, "garde-corps du balcon");
  const E = D.escalier;
  for (const [h, z1, z2] of E.marches) prismeM(rectM(E.x1, z1, E.x2, z2 + 0.02), 0, h, "escalier");
  for (const x of [E.xRampe1, E.xRampe2]) bande([x, E.z1], [x, E.z2], 0.14, 0, HB + 1.1, "rampe de l'escalier");
  for (const g of D.gardesBas) bande(g[0], g[1], 0.16, 0, PH + 1, "garde-corps");
  for (const [x1, z1, , x2, z2] of D.rampes) bande([x1, z1], [x2, z2], 0.14, 0, PH + 1, "rampe");
  for (const p of D.poteaux) prismeM(rectM(p.x - 0.13, p.z - 0.13, p.x + 0.13, p.z + 0.13), 0, HB - 0.2, "poteau");
  for (const t of D.tonneaux) prismeM(Array.from({ length: 10 }, (_, i) => [t.x + Math.cos(i * 0.628) * 0.43, t.z + Math.sin(i * 0.628) * 0.43]), 0, t.sol + 1, "tonneau");
  for (const c of D.caisses) prismeM(rectM(c.x - c.c / 2, c.z - c.c / 2, c.x + c.c / 2, c.z + c.c / 2), 0, c.sol + c.c, "caisse");
  for (const a of D.abreuvoirs) prismeM(rectM(a.x1, a.z1, a.x2, a.z2), 0, 0.55, "abreuvoir");
  for (const c of [CHATEAU, CITERNE]) {
    const rond = Array.from({ length: 12 }, (_, i) => [c.x + Math.cos(i / 12 * Math.PI * 2) * c.r * 0.72, c.y + Math.sin(i / 12 * Math.PI * 2) * c.r * 0.72]);
    out.push(prisme(rond, c.pied, c.pied + 3, c === CHATEAU ? "château d'eau" : "citerne"));
  }
  // La coursive du château d'eau : son plancher, sa cuve, sa balustrade, ouverte sur l'échelle.
  {
    const { x, z, y, demi, rCuve } = COURSIVE;
    out.push({ poly: rectM(x - demi, z - demi, x + demi, z + demi), y0: y - 0.3, y1: y, nom: "coursive" });
    out.push({ poly: Array.from({ length: 16 }, (_, i) => [x + Math.cos((i / 16) * Math.PI * 2) * rCuve, z + Math.sin((i / 16) * Math.PI * 2) * rCuve]), y0: y, y1: y + 4.2, nom: "cuve" });
    const garde = (x1, z1, x2, z2) => out.push({ poly: rectM(Math.min(x1, x2) - 0.04, Math.min(z1, z2) - 0.04, Math.max(x1, x2) + 0.04, Math.max(z1, z2) + 0.04), y0: y, y1: y + 1.05, nom: "balustrade" });
    garde(x - demi, z - demi, x + demi, z - demi);
    garde(x - demi, z + demi, x + demi, z + demi);
    garde(x - demi, z - demi, x - demi, z + demi);
    garde(x + demi, z - demi, x + demi, z - 0.42);
    garde(x + demi, z + 0.42, x + demi, z + demi);
    // L'échafaudage : ses deux planches.
    const E = ECHAFAUDAGE;
    const planche = (ax, az, bx, bz) => {
      const l = Math.hypot(bx - ax, bz - az), nx = (-(bz - az) / l) * 0.38, nz = ((bx - ax) / l) * 0.38;
      out.push({ poly: [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]], y0: E.y - 0.2, y1: E.y, nom: "planche de l'échafaudage" });
    };
    planche(E.x - 1.2, E.z + 1.3, E.x + 1.2, E.z + 3.5);
    planche(E.x, E.z, E.x + 2.4, E.z + 2.2);
  }
  /* Les chariots dételés (decor.js, SORTES) : jusqu'en haut de leur chargement, le foin, la bâche, le bazar. À 1,10 m, on sautait sur le plancher
     et on se tenait debout dans le foin ou sous la toile. */
  CHARIOTS.forEach((c, i) => {
    const ca = Math.cos(c.a) * 12, sa = Math.sin(c.a) * 12, cb = -Math.sin(c.a) * 7, sb = Math.cos(c.a) * 7;
    out.push(prisme([[c.x - ca - cb, c.y - sa - sb], [c.x + ca - cb, c.y + sa - sb], [c.x + ca + cb, c.y + sa + sb], [c.x - ca + cb, c.y - sa + sb]], 0, [2.05, 2.75, 2.1][i % 3], "chariot"));
  });
  // Les lieux, les routes et les pieux du dehors : en dernier, pour voir les murs déjà posés.
  out.push(...solidesDehors(out));
  return out;
}
