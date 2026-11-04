/* Armadillo en 3D — le plan de la ville, sans aucun dessin : d'où tout le reste est construit (scene.js pour ce qu'on
   voit, solides() pour ce qui arrête les persos).
   Les coordonnées sont des pixels d'un plan de 1080 × 664, le nord en haut (x vers l'est, y vers le sud). Chaque bâtiment
   est un contour (poly) ; le reste décrit son volume. versMonde les change en mètres. */

export const ECHELLE = 0.135;   // mètres par pixel du plan
export const LARGEUR = 1080;
export const HAUTEUR = 664;

export const versMonde = (x, y) => [(x - LARGEUR / 2) * ECHELLE, (y - HAUTEUR / 2) * ECHELLE];
export const rect = (x1, y1, x2, y2) => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

// On arrive au carrefour, face à l'entrée du saloon.
export const DEPART = { x: 240, y: 365, lacet: 0.43 };

// Le porche du saloon s'arrondit autour du carrefour : A0 sur le côté ouest, A6 sur la façade sud.
const ARC_SALOON = Array.from({ length: 7 }, (_, i) => {
  const t = i / 6;
  return [Math.round((249 + 61 * t * t) * 10) / 10, Math.round((315 - 70 * (1 - t) ** 2) * 10) / 10];
});
const SALOON_MURS = [[264, 131], [434, 131], [434, 266], [382, 266], [382, 282], [315, 282], [264, 232]];
const SALOON_DECK = [[249, 200], [264, 200], [264, 232], [315, 282], [382, 282], [382, 266], [415, 266], [415, 315], ...[...ARC_SALOON].reverse()];

const BOIS = "#8a6240", SOMBRE = "#5c4330", CLAIR = "#b08a5e", ROUGE = "#8e4a36", VERT = "#5f7350", GRIS = "#7b736a";

/* poly : les murs. h : leur hauteur. toit : "pente" (faîtage nord-sud ou est-ouest selon faite) ou "plat".
   face : le côté de la porte (dir : n, s, e ou o ; at : la coordonnée du mur ; de, a : son étendue).
   fronton : la fausse façade au-dessus de la porte, en mètres. enseigne : ce qui est écrit dessus.
   porche : le plancher devant, deckH sa hauteur, auvent : sa couverture en mètres (sinon pas de couverture).
   marches : les marches, en contours, de la plus basse à la plus haute. */
export const BATIMENTS = [
  {
    // Le saloon est construit sur mesure (saloon.js, données dans SALOON) : ici, juste ce qui arrête les persos.
    id: "saloon", nom: "Saloon", surMesure: true, couleur: ROUGE, h: 7, toit: "plat", fronton: 10,
    poly: [[264, 131], [434, 131], [434, 266], [382, 266], [382, 282], [315, 282], [264, 232]],
    porche: SALOON_DECK,
    deckH: 0.44,
    // Trois volées de trois marches (l'angle du carrefour, le milieu de la façade sud, le bout est), puis les deux portes de derrière.
    marches: [
      { poly: [[252.8, 273.5], [268.5, 301], [255.9, 308.18], [240.2, 280.68]], h: 0.11 },
      { poly: [[252.8, 273.5], [268.5, 301], [259.38, 306.2], [243.68, 278.7]], h: 0.22 },
      { poly: [[252.8, 273.5], [268.5, 301], [262.85, 304.22], [247.15, 276.72]], h: 0.33 },
      { poly: rect(336.5, 315, 360.5, 327), h: 0.11 }, { poly: rect(336.5, 315, 360.5, 323), h: 0.22 }, { poly: rect(336.5, 315, 360.5, 319), h: 0.33 },
      { poly: rect(415, 282, 427, 298), h: 0.11 }, { poly: rect(415, 282, 423, 298), h: 0.22 }, { poly: rect(415, 282, 419, 298), h: 0.33 },
      { poly: rect(277, 119, 299, 131), h: 0.15 }, { poly: rect(277, 125, 299, 131), h: 0.3 },
      { poly: rect(341, 119, 363, 131), h: 0.15 }, { poly: rect(341, 125, 363, 131), h: 0.3 },
    ],
  },
  {
    id: "gare", nom: "Gare", couleur: VERT, h: 4.6, toit: "pente", faite: "ns",
    poly: [[115, 232], [150, 232], [150, 248], [168, 248], [168, 350], [115, 350]],
    face: { dir: "e", at: 168, de: 270, a: 330 }, fronton: 0, enseigne: "ARMADILLO STATION",
    porche: [[83, 200], [150, 200], [150, 249], [183, 249], [183, 414], [83, 414]],
    deckH: 0.44, auvent: 0,
    marches: [{ poly: rect(183, 299, 191, 316), h: 0.22 }, { poly: rect(150, 414, 183, 423), h: 0.22 }],
  },
  {
    id: "dispensaire", nom: "Dispensaire", couleur: VERT, h: 4.2, toit: "plat",
    poly: rect(92, 436, 168, 520),
    face: { dir: "e", at: 168, de: 452, a: 504 }, fronton: 7, enseigne: "DOCTOR",
    porche: rect(168, 436, 188, 520), deckH: 0.6, auvent: 3.2,
    marches: [{ poly: rect(196, 466, 203, 490), h: 0.2 }, { poly: rect(188, 466, 196, 490), h: 0.4 }],
  },
  { id: "annexe", nom: "Annexe du dispensaire", couleur: BOIS, h: 3.4, toit: "plat", poly: rect(92, 520, 158, 552) },
  {
    id: "boutiqueA", nom: "Boutique A", couleur: SOMBRE, h: 5, toit: "pente", faite: "ns", poly: rect(463, 182, 552, 283),
    face: { dir: "s", at: 283, de: 463, a: 552 }, fronton: 6.5, porche: rect(465, 283, 550, 300), deckH: 0.2, auvent: 3,
  },
  {
    id: "boutiqueB", nom: "Boutique B", couleur: CLAIR, h: 4.6, toit: "pente", faite: "ns", poly: rect(554, 182, 609, 283),
    face: { dir: "s", at: 283, de: 554, a: 609 }, fronton: 5.8, porche: rect(554, 283, 609, 300), deckH: 0.2,
  },
  {
    id: "maisonN", nom: "Maison", couleur: VERT, h: 4.6, toit: "pente", faite: "ns", poly: rect(612, 182, 667, 283),
    face: { dir: "s", at: 283, de: 612, a: 667 }, porche: rect(615, 283, 665, 298), deckH: 0.2,
  },
  {
    id: "pompes", nom: "Pompes funèbres", couleur: SOMBRE, h: 4.4, toit: "plat", poly: rect(680, 198, 732, 283),
    face: { dir: "s", at: 283, de: 680, a: 732 }, porche: rect(682, 283, 732, 299), deckH: 0.2, enseigne: "UNDERTAKER",
  },
  {
    id: "pompesHaut", nom: "Pompes funèbres, haut", couleur: SOMBRE, h: 5.4, toit: "pente", faite: "ns", poly: rect(729, 148, 783, 283),
    face: { dir: "s", at: 283, de: 729, a: 783 }, porche: rect(732, 283, 780, 299), deckH: 0.2,
  },
  {
    id: "batimentC", nom: "Bâtiment C", couleur: CLAIR, h: 5, toit: "plat",
    poly: [[334, 430], [367, 430], [367, 599], [281, 599], [281, 480]],
    face: { dir: "n", at: 430, de: 334, a: 367 },
    porche: [[264, 498], [264, 463], [299, 416], [367, 416], [367, 430], [334, 430], [281, 480], [281, 498]], deckH: 0.2, auvent: 3,
  },
  {
    id: "magasin", nom: "Magasin", couleur: VERT, h: 5, toit: "plat",
    poly: [[399, 430], [430, 430], [483, 484], [483, 549], [381, 549], [381, 465], [399, 465]],
    face: { dir: "n", at: 430, de: 399, a: 430 }, enseigne: "GENERAL STORE",
    porche: [[399, 415], [455, 415], [499, 459], [499, 497], [483, 497], [483, 484], [430, 430], [399, 430]], deckH: 0.2, auvent: 3,
  },
  {
    id: "banque", nom: "Banque", couleur: ROUGE, h: 5.6, toit: "plat",
    poly: [[530, 430], [650, 430], [650, 515], [601, 515], [601, 582], [530, 582]],
    face: { dir: "n", at: 430, de: 530, a: 650 }, enseigne: "BANK",
    porche: rect(531, 415, 649, 430), deckH: 0.2,
  },
  {
    id: "maisonS", nom: "Maison", couleur: GRIS, h: 4.6, toit: "pente", faite: "ns", poly: rect(663, 430, 750, 549),
    face: { dir: "n", at: 430, de: 663, a: 750 }, porche: rect(663, 415, 749, 430), deckH: 0.2,
  },
  {
    id: "sherif", nom: "Shérif", couleur: CLAIR, h: 4.4, toit: "plat", poly: rect(881, 231, 965, 315),
    face: { dir: "o", at: 881, de: 231, a: 315 }, fronton: 6.2, enseigne: "SHERIFF",
    porche: rect(863, 231, 881, 315), deckH: 0.44, auvent: 3,
    marches: [{ poly: rect(855, 266, 863, 282), h: 0.22 }],
  },
  {
    id: "maisonE1", nom: "Maison", couleur: ROUGE, h: 4.2, toit: "pente", faite: "ew", poly: rect(881, 330, 965, 383),
    face: { dir: "o", at: 881, de: 330, a: 383 }, porche: rect(863, 332, 881, 382), deckH: 0.2,
  },
  {
    id: "maisonE2", nom: "Maison", couleur: GRIS, h: 4.2, toit: "pente", faite: "ew", poly: rect(879, 397, 966, 450),
    face: { dir: "o", at: 879, de: 397, a: 450 }, porche: rect(863, 397, 879, 448), deckH: 0.2,
  },
  { id: "forgeAbri", nom: "Forge", couleur: GRIS, h: 3, toit: "plat", poly: rect(252, 83, 312, 98) },
  { id: "cabane", nom: "Cabane", couleur: ROUGE, h: 2.6, toit: "pente", faite: "ew", poly: rect(381, 82, 401, 102) },
];

/* Les pièces du saloon. i : le numéro du mur, dans l'ordre de murs (0 nord, 1 est, 2 et 3 le décroché, 4 l'entrée au sud, 5 le pan coupé, 6 ouest). */
const [A0, A1, , , A4, A5, A6] = ARC_SALOON;
// Les deux bouts des marches de l'angle, sur l'arc du porche : elles tombent juste en face des battants.
const MARCHE_NO = [252.8, 273.5], MARCHE_SE = [268.5, 301];
export const SALOON = {
  // face : le pan coupé, côté carrefour. C'est là que sont l'entrée, les battants et la fausse façade.
  murs: SALOON_MURS, deck: SALOON_DECK, face: 5, entree: { x: 289.5, y: 257 }, hDeck: 0.44, hRez: 3.5, hBalcon: 3.82, hEtage: 7.2,
  // Le toit : un grand pignon nord-sud au milieu, deux ailes presque plates de chaque côté, un petit pignon à l'ouest près de la fausse façade.
  pignon: { x1: 315, x2: 382, y1: 131, y2: 282, hAvantToit: 8.2, hFaitage: 10.9 },
  petitPignon: { x: 264, y1: 178, y2: 228, hAvantToit: 7.45, hFaitage: 9.75, xFin: 335 },
  balcon: SALOON_DECK,
  // Le palier, en haut de l'escalier extérieur.
  palier: [[246, 190], [264, 190], [264, 200], [249, 200], [249, 205], [246, 205]],
  gardeBalcon: [[246, 190], [246, 205], [249, 205], ...ARC_SALOON, [415, 315], [415, 266], [388, 266]],
  poteauxBalcon: [[249, 210], A0, MARCHE_NO, MARCHE_SE, A5, A6, [335, 315], [362, 315], [386, 315], [415, 315], [415, 290]],
  // Par paires de chaque côté des marches.
  poteaux: [[249, 210], A0, [250.8, 270], MARCHE_NO, MARCHE_SE, [271.7, 303.6], A5, A6, [331, 315], [335, 315], [362, 315], [366, 315], [386, 315], [415, 315], [415, 299], [415, 281], [415, 267]],
  // Il part du sol, derrière le bâtiment, et longe le mur ouest jusqu'au palier.
  escalier: { x1: 246, x2: 263, y1: 136, y2: 190, marches: 16 },
  // En bas : sur l'arrondi et au bout est. La façade sud reste ouverte.
  gardesBas: [[A6, A5, A4, MARCHE_SE], [MARCHE_NO, A1, A0, [249, 205]], [[386, 315], [415, 315], [415, 299]], [[415, 281], [415, 267]]],
  // Les rampes qui descendent le long des marches.
  rampesMarches: [[MARCHE_NO, [240.2, 280.68]], [MARCHE_SE, [255.9, 308.18]], [[415, 282], [427, 282]], [[415, 298], [427, 298]]],
  fenetresRez: [
    { x: 271.4, y: 239.3, i: 5 }, { x: 307.6, y: 274.7, i: 5 }, { x: 325, y: 282, i: 4 }, { x: 372, y: 282, i: 4 }, { x: 264, y: 205, i: 6 }, { x: 264, y: 170, i: 6 },
    { x: 434, y: 155, i: 1 }, { x: 434, y: 241, i: 1 }, { x: 408, y: 266, i: 2 },
  ],
  fenetresEtage: [
    { x: 271.4, y: 239.3, i: 5 }, { x: 307.6, y: 274.7, i: 5 }, { x: 333.5, y: 282, i: 4 }, { x: 363.5, y: 282, i: 4 }, { x: 264, y: 192, i: 6 }, { x: 264, y: 214, i: 6 }, { x: 264, y: 155, i: 6 },
    { x: 434, y: 155, i: 1 }, { x: 434, y: 198, i: 1 }, { x: 434, y: 241, i: 1 }, { x: 300, y: 131, i: 0 }, { x: 350, y: 131, i: 0 }, { x: 400, y: 131, i: 0 },
  ],
  // Les portes pleines : façade sud, derrière, et sur le balcon de l'aile est.
  portes: [{ x: 348.5, y: 282, i: 4, sol: 0.44 }, { x: 288, y: 131, i: 0, sol: 0.44 }, { x: 352, y: 131, i: 0, sol: 0.44 }, { x: 400, y: 266, i: 2, sol: 3.82 }],
  fenetresCondamnees: [{ x: 400, y: 131, i: 0, sol: 0.44 }],
  // Les montants qui rythment les murs est et nord.
  montants: [{ x: 434, y: 176, i: 1 }, { x: 434, y: 220, i: 1 }, { x: 315, y: 131, i: 0 }, { x: 382, y: 131, i: 0 }],
  // Les deux grands panneaux posés sur la rambarde du balcon, côté sud.
  panneaux: [{ x1: 335, x2: 362, texte: "BEER · WHISKEY" }, { x1: 386, x2: 415, texte: "CARD GAMES · BILLIARDS" }],
  tonneaux: [{ x: 304, y: 306, sol: 0.44 }, { x: 311, y: 309, sol: 0.44 }, { x: 362, y: 309, sol: 0.44 }, { x: 407, y: 275, sol: 0.44 }],
  caisses: [{ x: 322, y: 307, sol: 0.44, c: 1 }, { x: 322, y: 307, sol: 1.44, c: 0.7, a: 0.4 }, { x: 374, y: 309, sol: 0.44, c: 0.9, a: 0.2 }],
  abreuvoirs: [{ x1: 301, y1: 319, x2: 327, y2: 326 }],
};

// Clôtures et murets : des lignes de points, chacune avec sa hauteur.
export const MURETS = [
  { nom: "enclos de la forge", couleur: ROUGE, h: 2.2, e: 3, points: [[330, 100], [248, 100], [248, 15], [350, 15], [350, 100]] },
  { nom: "stalle", couleur: SOMBRE, h: 2, e: 3, points: [[283, 18], [283, 48]] },
  { nom: "stalle", couleur: SOMBRE, h: 2, e: 3, points: [[315, 18], [315, 48]] },
  { nom: "clôture de la gare", couleur: BOIS, h: 1.1, e: 1.5, points: [[85, 200], [85, 66], [150, 66], [150, 200]] },
  { nom: "ruine", couleur: GRIS, h: 1.4, e: 4, points: [[930, 497], [982, 547], [997, 532], [1047, 578], [980, 647], [937, 603], [878, 518]] },
];
export const RUINE = [[878, 518], [930, 497], [982, 547], [997, 532], [1047, 578], [980, 647], [937, 603]];

export const CHATEAU = { x: 108, y: 390, r: 19, pied: 0.44, h: 8.5 };
export const CITERNE = { x: 112, y: 575, r: 11, pied: 0.35, h: 6.5 };
export const PLATEFORME = { poly: rect(92, 552, 176, 600), h: 0.35 };
export const POTENCE = { poly: rect(888, 182, 943, 216), h: 1.8 };
export const ESTRADES = [{ poly: rect(249, 499, 281, 532), h: 0.2, couleur: CLAIR }, { poly: rect(240, 533, 275, 575), h: 0.9, couleur: SOMBRE }];
export const CHARIOTS = [{ x: 505, y: 110, a: 0.5 }, { x: 990, y: 475, a: 2.6 }, { x: 150, y: 577, a: 1.2 }];
export const POTEAUX = [{ x: 205, y: 545 }, { x: 190, y: 413 }, { x: 440, y: 325 }, { x: 515, y: 405 }, { x: 640, y: 325 }, { x: 765, y: 405 }, { x: 850, y: 325 }];
export const HAUT_POTEAU = 8;

// Le sol : ce qui est tracé sur le sable, en traits (largeur en pixels du plan) et en taches.
export const CHEMINS = [
  { l: 110, p: [[175, 365], [860, 365]] },
  { l: 70, p: [[150, 0], [195, 150], [212, 300], [212, 420], [216, 500], [210, 570], [240, 620]] },
  { l: 55, p: [[210, 570], [150, 664]] },
  { l: 44, p: [[240, 620], [420, 610], [640, 603], [760, 590], [825, 520], [835, 420]] },
  { l: 38, p: [[835, 420], [835, 300], [828, 150]] },
  { l: 34, p: [[828, 150], [930, 90], [1080, 42]] },
  { l: 28, p: [[372, 0], [440, 60], [470, 125], [560, 130], [700, 105], [800, 125], [828, 150]] },
];
export const HERBES = [
  { x: 118, y: 133, rx: 32, ry: 62 }, { x: 355, y: 95, rx: 95, ry: 42 }, { x: 880, y: 625, rx: 85, ry: 45 },
  { x: 1040, y: 430, rx: 26, ry: 50 }, { x: 1040, y: 290, rx: 16, ry: 16 }, { x: 465, y: 572, rx: 30, ry: 16 },
];
export const CAILLOUX = [
  { x: 552, y: 172, r: 13 }, { x: 672, y: 240, r: 11 }, { x: 760, y: 142, r: 12 }, { x: 240, y: 60, r: 9 },
  { x: 372, y: 480, r: 7 }, { x: 515, y: 470, r: 7 }, { x: 655, y: 470, r: 6 }, { x: 918, y: 322, r: 7 }, { x: 918, y: 390, r: 6 },
];
export const RAILS = [[28, 0], [42, 80], [55, 200], [58, 340], [50, 470], [38, 590], [25, 664]];

// Tout ce qui arrête les persos ou les porte : des prismes (contour en mètres, y0 → y1).
export function solides() {
  const prisme = (poly, y0, y1, nom) => ({ poly: poly.map(([x, y]) => versMonde(x, y)), y0, y1, nom });
  const out = [];
  for (const b of BATIMENTS) {
    out.push(prisme(b.poly, 0, Math.max(b.h, b.fronton || 0), b.id));
    if (b.porche) out.push(prisme(b.porche, 0, b.deckH, `${b.id}-porche`));
    for (const m of b.marches || []) out.push(prisme(m.poly, 0, m.h, `${b.id}-marche`));
  }
  for (const m of MURETS) {
    for (let i = 1; i < m.points.length; i += 1) {
      const [x1, y1] = m.points[i - 1], [x2, y2] = m.points[i];
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const nx = -(y2 - y1) / len * m.e / 2, ny = (x2 - x1) / len * m.e / 2;
      out.push(prisme([[x1 + nx, y1 + ny], [x2 + nx, y2 + ny], [x2 - nx, y2 - ny], [x1 - nx, y1 - ny]], 0, m.h, m.nom));
    }
  }
  out.push(prisme(RUINE, 0, 0.12, "sol de la ruine"));
  out.push(prisme(PLATEFORME.poly, 0, PLATEFORME.h, "plateforme"));
  out.push(prisme(POTENCE.poly, 0, POTENCE.h, "potence"));
  for (const e of ESTRADES) out.push(prisme(e.poly, 0, e.h, "estrade"));
  // Le saloon : le balcon, son garde-corps, l'escalier, les garde-corps du bas, et ce qui est posé dessus.
  const S = SALOON;
  const bande = (a, b, e, y0, y1, nom) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len * e / 2, ny = (b[0] - a[0]) / len * e / 2;
    out.push(prisme([[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]], y0, y1, nom));
  };
  out.push(prisme(S.balcon, S.hBalcon - 0.2, S.hBalcon, "balcon"));
  out.push(prisme(S.palier, S.hBalcon - 0.2, S.hBalcon, "palier"));
  for (let i = 1; i < S.gardeBalcon.length; i += 1) bande(S.gardeBalcon[i - 1], S.gardeBalcon[i], 2, S.hBalcon - 0.2, S.hBalcon + 1, "garde-corps du balcon");
  const E = S.escalier;
  for (let i = 0; i < E.marches; i += 1) {
    const y1 = E.y1 + ((E.y2 - E.y1) * i) / E.marches, y2 = E.y1 + ((E.y2 - E.y1) * (i + 1)) / E.marches;
    out.push(prisme(rect(E.x1, y1, E.x2, y2), 0, (S.hBalcon * (i + 1)) / E.marches, "escalier"));
  }
  bande([E.x1, E.y1], [E.x1, E.y2], 1.2, 0, S.hBalcon + 1, "rampe de l'escalier");
  for (const [a, b] of S.rampesMarches) bande(a, b, 1.2, 0, S.hDeck + 0.9, "rampe");
  for (const g of S.gardesBas) for (let i = 1; i < g.length; i += 1) bande(g[i - 1], g[i], 1.6, 0, S.hDeck + 0.9, "garde-corps");
  for (const t of S.tonneaux) out.push(prisme(Array.from({ length: 10 }, (_, i) => [t.x + Math.cos(i * 0.628) * 3.2, t.y + Math.sin(i * 0.628) * 3.2]), 0, t.sol + 1, "tonneau"));
  for (const c of S.caisses) out.push(prisme(rect(c.x - c.c * 3.7, c.y - c.c * 3.7, c.x + c.c * 3.7, c.y + c.c * 3.7), 0, c.sol + c.c, "caisse"));
  for (const a of S.abreuvoirs) out.push(prisme(rect(a.x1, a.y1, a.x2, a.y2), 0, 0.55, "abreuvoir"));
  for (const c of [CHATEAU, CITERNE]) {
    const rond = Array.from({ length: 12 }, (_, i) => [c.x + Math.cos(i / 12 * Math.PI * 2) * c.r * 0.72, c.y + Math.sin(i / 12 * Math.PI * 2) * c.r * 0.72]);
    out.push(prisme(rond, c.pied, c.pied + 3, c === CHATEAU ? "château d'eau" : "citerne"));
  }
  for (const c of CHARIOTS) {
    const ca = Math.cos(c.a) * 12, sa = Math.sin(c.a) * 12, cb = -Math.sin(c.a) * 7, sb = Math.cos(c.a) * 7;
    out.push(prisme([[c.x - ca - cb, c.y - sa - sb], [c.x + ca - cb, c.y + sa - sb], [c.x + ca + cb, c.y + sa + sb], [c.x - ca + cb, c.y - sa + sb]], 0, 1.1, "chariot"));
  }
  return out;
}
