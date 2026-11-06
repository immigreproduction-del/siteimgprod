/* Armadillo en 3D — la vaisselle du saloon : le verre à whisky, la chope, le grand verre d'eau, la bouteille à étiquette.
   Dessinés comme la carte du saloon au Kafmonde (saloon-carte.js) : des formes franches, un cul de verre épais, le liquide qui se voit à travers la paroi,
   un trait de lumière sur le côté, une étiquette claire bordée de couleur.
   Plus grands que nature, à la mesure de ce que les persos tiennent en main dans leur dessin : le verre à whisky du Kafmonde fait 11 pixels, 20 cm à côté d'eux.
   Un vrai verre de 7 cm, vu de la caméra du jeu, n'était qu'un point blanc sur le comptoir, et la bouteille un trait sombre.
   Le décor (mobilier.js) et les envies (envies.js) les taillent ici : le verre qu'on vous sert au comptoir est celui qui attend sur les tables. */

export const VERRE = "#dce6e1", CUL = "#a9c4bb", LUMIERE = "#fffef6";
export const WHISKY = "#cf7a1c", BIERE = "#e3a536", MOUSSE = "#f7efd8", EAU = "#9fd0dc";

/* Encore un peu plus grands (passe du 2026-11-07, « un poil, pas beaucoup ») : 12 % de plus pour tout ce qu'on boit, sur les tables, au comptoir et en main.
   Les dessins ci-dessous restent à l'échelle 1 ; chaque fonction les grossit d'autant, et les mesures qu'on donne aux envies (GOBELET, CHOPE, GRAND, hauteurBouteille) le sont déjà. */
const PLUS = 1.12;
const grossir = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v * PLUS]));
/* Les mesures, à l'échelle 1, en mètres : la hauteur, le cul de verre, le rayon en bas et en haut, la hauteur du liquide quand il est plein. */
const GOBELET1 = { haut: 0.13, fond: 0.034, r0: 0.046, r1: 0.054, liquide: 0.068 };
const CHOPE1 = { haut: 0.19, fond: 0.03, r0: 0.056, r1: 0.06, liquide: 0.118, mousse: 0.026 };
const GRAND1 = { haut: 0.17, fond: 0.03, r0: 0.042, r1: 0.054, liquide: 0.11 };
export const GOBELET = grossir(GOBELET1), CHOPE = grossir(CHOPE1), GRAND = grossir(GRAND1);
// La bouteille haute (whisky, bière, salsepareille) et la fiole trapue (le rhum) : rayon, haut du corps, épaule, haut du col, étiquette.
const FORMES = {
  haute: { r: 0.062, corps: 0.235, epaule: 0.3, col: 0.023, haut: 0.372, e0: 0.07, e1: 0.19 },
  trapue: { r: 0.074, corps: 0.15, epaule: 0.21, col: 0.022, haut: 0.262, e0: 0.042, e1: 0.124 },
};
// Du pied au haut du bouchon : où est le bec de celle qu'on penche pour verser.
export const hauteurBouteille = (forme = "haute", s = 1) => (FORMES[forme].haut + 0.054) * s * PLUS;

const rayonA = (m, y) => m.r0 + ((m.r1 - m.r0) * y) / m.haut;

/* Le trait de lumière : deux minces bandes claires sur le flanc qu'on voit de la salle (vers l'ouest et le sud), comme le reflet de la carte du Kafmonde. */
function reflets(F, rBas, rHaut, y0, y1, s) {
  for (const [a, l] of [[2.0, 0.012], [2.7, 0.006]]) {
    const r = (rBas + rHaut) / 2 + 0.004;
    F.boite("peint", l * s, (y1 - y0) * s, 0.003 * s, { x: Math.cos(a) * r * s, y: ((y0 + y1) / 2) * s, z: Math.sin(a) * r * s, ry: Math.PI / 2 - a, rx: 0, c: LUMIERE, ch: 0 });
  }
}
// La paroi : le cul de verre plus sombre, le dehors, le bord épais, le dedans.
function paroi(F, m, s) {
  const e = 0.006, rf = rayonA(m, m.fond);
  F.tour("verre", [[m.r0, 0, CUL, true], [rf, m.fond - 0.001, CUL, true], [rf, m.fond, VERRE], [m.r1, m.haut, VERRE, true], [m.r1 - e, m.haut, VERRE, true], [rf - e, m.fond + 0.004, VERRE, true], [0, m.fond + 0.004, CUL]].map(([r, y, c, a]) => [r * s, y * s, c, a]), { segs: 12 });
}
/* Le liquide, juste au dehors de la paroi : vu de côté, il colore le verre jusqu'où il monte ; vu d'en haut, son disque est dans le verre.
   Il part du cul de verre : posé à part (L, celui des envies, qu'on remplit en l'étirant), son origine est son fond. */
function liquide(L, m, s, c, niveau, y0) {
  const h = m.liquide * niveau, rf = rayonA(m, m.fond) + 0.0025, rh = rayonA(m, m.fond + h) + 0.0025;
  const dessus = c === WHISKY ? "#e8a040" : c;
  L.tour("peint", [[rf, 0, c, true], [rh, h, c, true], [rh - 0.003, h, dessus, true], [0, h, dessus]].map(([r, y, cc, a]) => [r * s, y * s + y0, cc, a]), { segs: 12 });
}

// Le verre à whisky : un gobelet trapu à gros cul, de l'ambre vif. niveau : de 0 (vide) à 1.
export function gobelet(F, L = F, o = {}) {
  const { niveau = 1, c = WHISKY, m = GOBELET1 } = o, s = (o.s ?? 1) * PLUS;
  paroi(F, m, s);
  if (niveau > 0.02) liquide(L, m, s, c, niveau, L === F ? m.fond * s : 0);
  reflets(F, m.r0, m.r1, m.fond + 0.012, m.haut - 0.014, s);
  return m.fond * s;
}
// Le grand verre (l'eau) : plus haut, plus évasé.
export const grandVerre = (F, L = F, o = {}) => gobelet(F, L, { c: EAU, m: GRAND1, ...o });

// La chope : du verre épais, une grosse anse, la bière et sa mousse qui déborde un peu. anse : l'angle de l'anse (0 : vers +x) ; les reflets, eux, restent face à la salle.
export function chope(F, L = F, o = {}) {
  const { niveau = 1, c = BIERE, anse = 0 } = o, s = (o.s ?? 1) * PLUS;
  const ca = Math.cos(anse), sa = Math.sin(anse);
  const m = CHOPE1;
  paroi(F, m, s);
  // Deux arêtes verticales, comme les pans de la chope dessinée.
  for (const a of [1.75, 2.95]) F.boite("verre", 0.008 * s, (m.haut - m.fond - 0.02) * s, 0.008 * s, { x: Math.cos(a) * (m.r1 + 0.001) * s, y: ((m.haut + m.fond) / 2) * s, z: Math.sin(a) * (m.r1 + 0.001) * s, ry: Math.PI / 2 - a, c: CUL, ch: 0 });
  F.tube("verre", [[m.r1 - 0.004, 0.158, 0, 0.014], [0.096, 0.156, 0, 0.015], [0.112, 0.118, 0, 0.016], [0.106, 0.064, 0, 0.015], [m.r0 - 0.004, 0.05, 0, 0.014]].map(([x, y, , r]) => [x * ca * s, y * s, -x * sa * s, r * s]), { c: VERRE, cotes: 8 });
  if (niveau > 0.02) {
    const y0 = L === F ? m.fond * s : 0, h = m.liquide * niveau, rh = rayonA(m, m.fond + h) + 0.0025;
    liquide(L, m, s, c, niveau, y0);
    // La mousse : un bourrelet clair au-dessus de la bière, bombé au milieu.
    L.tour("peint", [[rh, h, MOUSSE, true], [rh + 0.004, h + m.mousse * 0.5, MOUSSE], [rh + 0.002, h + m.mousse, MOUSSE], [rh * 0.6, h + m.mousse + 0.008, MOUSSE], [0, h + m.mousse + 0.011, MOUSSE]].map(([r, y, cc, a]) => [r * s, y * s + y0, cc, a]), { segs: 12 });
  }
  reflets(F, m.r0, m.r1, m.fond + 0.014, m.haut - 0.016, s);
  return m.fond * s;
}

/* La bouteille : son verre de couleur, l'épaule, le col, la bague, le bouchon ; l'étiquette claire bordée de deux bandes (bande), un trait de lumière.
   etiquette : null pour une bouteille nue. */
export function bouteille(F, o = {}) {
  const { verre = "#7a4418", etiquette = "#efe2c0", bande = "#a8322a", bouchon = "#c49a5a", forme = "haute" } = o, s = (o.s ?? 1) * PLUS;
  const P = FORMES[forme], col = P.col;
  F.tour("verre", [
    [P.r, 0, verre, true], [P.r, P.corps, verre], [P.r * 0.8, P.corps + (P.epaule - P.corps) * 0.55, verre], [col * 1.25, P.epaule, verre], [col, P.epaule + 0.02, verre],
    [col, P.haut, verre, true], [col + 0.006, P.haut + 0.002, verre, true], [col + 0.006, P.haut + 0.014, verre, true], [col - 0.003, P.haut + 0.015, bouchon, true],
    [col - 0.003, P.haut + 0.05, bouchon, true], [0, P.haut + 0.054, bouchon],
  ].map(([r, y, c, a]) => [r * s, y * s, c, a]), { segs: 10 });
  if (etiquette) {
    const rl = P.r + 0.0025, b = 0.013;
    F.tour("peint", [[rl, P.e0, bande, true], [rl, P.e0 + b, bande, true], [rl, P.e0 + b + 0.0005, etiquette, true], [rl, P.e1 - b - 0.0005, etiquette, true], [rl, P.e1 - b, bande, true], [rl, P.e1, bande]].map(([r, y, c, a]) => [r * s, y * s, c, a]), { segs: 10 });
  }
  reflets(F, P.r + (etiquette ? 0.003 : 0), P.r + (etiquette ? 0.003 : 0), 0.02, P.corps - 0.01, s);
  return hauteurBouteille(forme, s / PLUS);
}

/* En main, le verre est un dessin du Kafmonde (saloon-carte.js, art.js) : il y est à la mesure du Kafmonde, où il n'a rien à côté de lui.
   Ici, à côté des verres du comptoir, il paraissait deux fois plus petit qu'eux, et le verre qu'on vous fait glisser rapetissait en arrivant dans la main.
   On le grossit, le pied dans la main : enMain("whisky") donne le nom de ce dessin grossi, défini la première fois qu'on le demande. */
const GROS_EN_MAIN = 1.55 * PLUS;
const grossis = new Set();
export function enMain(dessin) {
  const Art = typeof window !== "undefined" ? window.WorldArt : null;
  if (!dessin || !Art?.defineDrinks || !Art.drawDrink) return dessin;
  if (!grossis.size) Art.defineDrinks({}, { grossi(ctx, s, level, handle) { ctx.scale(GROS_EN_MAIN, GROS_EN_MAIN); Art.drawDrink(ctx, s.de, 0, 0, level, 0, handle); } });
  if (!grossis.has(dessin)) { grossis.add(dessin); Art.defineDrinks({ [`gros-${dessin}`]: { glass: "grossi", de: dessin } }, {}); }
  return `gros-${dessin}`;
}
