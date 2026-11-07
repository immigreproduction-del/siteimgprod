/* Armadillo en 3D — les routes du pays et ce qui les borde, sans aucun dessin (rien ici ne dépend de Three.js) : les réglages de leur terre battue,
   les poteaux indicateurs, le télégraphe de la route de l'est, la cabane du chemin de Coot's, les abreuvoirs, les carcasses, la clôture du bout des terres.
   Le tracé lui-même est dans relief.js (ROUTES) : il façonne le terrain. Ici, on ne fait que placer : environs.js et decor.js dessinent, plan.js en fait des solides,
   aux mêmes places, parce qu'ils lisent les mêmes listes. */
import { ROUTES, LIEUX, VOIE_FINE, hauteur, dansTunnel, dansPont } from "./relief.js";

/* Les réglages (les curseurs viendront) : on lit .v à chaque usage. Ceux du sol agissent en direct (le shader du terrain les lit à chaque image) ;
   ceux qui posent des objets (densités, télégraphe) servent au chargement. */
export const REGLAGES_ROUTES = {
  largeur: { nom: "Routes : largeur de la terre battue (×)", v: 1, min: 0.6, max: 1.5, pas: 0.05 },
  usure: { nom: "Routes : profondeur des ornières", v: 1, min: 0, max: 2, pas: 0.05 },
  paleur: { nom: "Routes : pâleur de la terre battue", v: 0.85, min: 0, max: 1, pas: 0.05 },
  crete: { nom: "Routes : herbe rase entre les ornières", v: 0.65, min: 0, max: 1, pas: 0.05 },
  cailloux: { nom: "Routes : cailloux des bas-côtés", v: 0.75, min: 0, max: 1, pas: 0.05 },
  sabots: { nom: "Routes : traces de sabots", v: 0.7, min: 0, max: 1, pas: 0.05 },
  pays: { nom: "Pays : terre de caliche, moins orange, autour de la ville", v: 0.4, min: 0, max: 1, pas: 0.05 },
  herbe: { nom: "Pays : herbe sèche du bord des routes (densité, au chargement)", v: 1, min: 0, max: 2, pas: 0.1 },
  bords: { nom: "Routes : touffes et buissons du bord (densité, au chargement)", v: 1, min: 0, max: 2, pas: 0.1 },
  telegraphe: { nom: "Routes : télégraphe de la route de l'est (au chargement)", v: 1, min: 0, max: 1, pas: 1 },
  carcasses: { nom: "Routes : carcasses au bord du chemin (au chargement)", v: 1, min: 0, max: 1, pas: 1 },
};

// ---------------------------------------------------------------------------------------- se placer le long d'une route
// Le point de la route i le plus proche de (x, z), et sa direction.
export function surRoute(i, x, z) {
  const ro = ROUTES[i];
  let m = 0, md = Infinity;
  ro.p.forEach((q, k) => { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < md) { md = e; m = k; } });
  const a = ro.p[Math.max(0, m - 1)], b = ro.p[Math.min(ro.p.length - 1, m + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return { x: ro.p[m][0], z: ro.p[m][1], ux: (b[0] - a[0]) / n, uz: (b[1] - a[1]) / n, k: m };
}
// Au bord de la route i, à d mètres de son milieu (d > 0 : à gauche dans le sens de la route, vu de dessus, x vers l'est et z vers le sud).
export function auBordDe(i, x, z, d) {
  const p = surRoute(i, x, z);
  return [p.x - p.uz * d, p.z + p.ux * d];
}
// Le bord habituel des poteaux : 3,4 m au-delà de la terre battue (c = -1 : de l'autre côté).
export const auBord = (i, x, z, c = 1) => auBordDe(i, x, z, (ROUTES[i].l * 0.5 + 3.4) * c);
// Un point à s mètres du début de la route i (le long de son tracé), et sa direction.
export function aLaDistance(i, s) {
  const p = ROUTES[i].p;
  let t = 0;
  for (let k = 1; k < p.length; k += 1) {
    const L = Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
    if (t + L >= s || k === p.length - 1) {
      const u = Math.min(1, Math.max(0, (s - t) / (L || 1)));
      return { x: p[k - 1][0] + (p[k][0] - p[k - 1][0]) * u, z: p[k - 1][1] + (p[k][1] - p[k - 1][1]) * u, ux: (p[k][0] - p[k - 1][0]) / (L || 1), uz: (p[k][1] - p[k - 1][1]) / (L || 1) };
    }
    t += L;
  }
  return null;
}

// ---------------------------------------------------------------------------------------- les poteaux indicateurs
/* À chaque sortie de la ville et à chaque embranchement : un poteau, ses planches tournées vers les lieux qu'elles nomment.
   Celui qui les lit vient d'où il vient : au bord de la route, du côté où l'on roule en arrivant. */
const L = LIEUX;
const v = (l) => [l.x, l.z];
const VILLE = [0, 0];
/* Les routes ont été relevées sur la carte de RDR2 (relief.js, ROUTES) : les poteaux sont aux sorties et aux carrefours de ce tracé. La route de MacFarlane
   quitte la grande route de l'est à 180 m de la ville et monte au nord ; la grande route va au pied de la falaise et la longe vers le lac. */
export const INDICATEURS = [
  // Les sorties de la ville.
  { p: auBord(0, 92, -19), panneaux: [["MACFARLANE'S RANCH", v(L.ranch)], ["COOT'S CHAPEL", v(L.chapelle)], ["LAKE DON JULIO", v(L.lac)]] },
  { p: [-36, 62], panneaux: [["TWO CROWS", v(L.corbeaux)], ["MERCER STATION", v(L.mercer)], ["FORT MERCER", v(L.fort)], ["ODD FELLOW'S REST", v(L.cimetiere)]] },
  { p: [-36, -56], panneaux: [["HANGING ROCK", v(L.pendu)], ["TWIN ROCKS", v(L.jumeauxA)]] },
  // Les embranchements.
  { p: auBord(1, 190, -45, -1), panneaux: [["HANGING ROCK", v(L.pendu)], ["MACFARLANE'S RANCH", v(L.ranch)], ["ARMADILLO", VILLE]] },
  { p: auBord(0, 330, 35), panneaux: [["COOT'S CHAPEL", v(L.chapelle)], ["LAKE DON JULIO", v(L.lac)], ["ARMADILLO", VILLE]] },
  { p: auBord(0, 575, -13), panneaux: [["LAKE DON JULIO", v(L.lac)], ["ARMADILLO", VILLE]] },
  { p: auBord(8, 230, 45, -1), panneaux: [["TWO CROWS", v(L.corbeaux)], ["MERCER STATION", v(L.mercer)], ["ARMADILLO", VILLE]] },
  { p: auBord(3, -184, 358, -1), panneaux: [["ARMADILLO", VILLE], ["TWO CROWS", v(L.corbeaux)], ["MERCER STATION", v(L.mercer)]] },
  { p: auBord(3, -316, 520), panneaux: [["TWO CROWS", v(L.corbeaux)], ["MERCER STATION", v(L.mercer)], ["DEL LOBO ROCK", v(L.delLobo)], ["ARMADILLO", VILLE]] },
  { p: auBord(4, -770, 600), panneaux: [["MERCER STATION", v(L.mercer)], ["FORT MERCER", v(L.fort)], ["ARMADILLO", VILLE]] },
  { p: auBord(7, -900, 100), panneaux: [["ODD FELLOW'S REST", v(L.cimetiere)], ["RIDGEWOOD FARM", v(L.ferme)], ["ARMADILLO", VILLE]] },
  { p: auBord(1, 545, -292), panneaux: [["MACFARLANE'S RANCH", v(L.ranch)], ["PIKE'S BASIN", v(L.pike)], ["ARMADILLO", VILLE]] },
  { p: auBord(1, 300, -312, -1), panneaux: [["HANGING ROCK", v(L.pendu)], ["MACFARLANE'S RANCH", v(L.ranch)], ["ARMADILLO", VILLE]] },
  { p: auBord(2, 372, 175), panneaux: [["COOT'S CHAPEL", v(L.chapelle)], ["ARMADILLO", VILLE]] },
  { p: auBord(5, -334, -421), panneaux: [["TWIN ROCKS", v(L.jumeauxA)], ["ARMADILLO", VILLE]] },
];

// ---------------------------------------------------------------------------------------- le télégraphe
/* Le long de la voie : un poteau tous les 42 m environ, à 5,5 m de l'axe, du côté opposé à la ville (comme decor.js les dessine), hors du tunnel et du viaduc.
   Une seule liste pour le dessin et pour les solides : ils ne peuvent plus se perdre de vue. */
export function poteauxDeLaVoie() {
  const V = VOIE_FINE, cum = [0];
  for (let i = 1; i < V.length; i += 1) cum.push(cum[i - 1] + Math.hypot(V[i][0] - V[i - 1][0], V[i][1] - V[i - 1][1]));
  const tot = cum[cum.length - 1], n = Math.round(tot / 42), out = [];
  let k = 1;
  for (let i = 1; i < n; i += 1) {
    const s = (i / n) * tot;
    while (k < V.length - 1 && cum[k] < s) k += 1;
    const u = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1);
    const tx = (V[k][0] - V[k - 1][0]) / (cum[k] - cum[k - 1] || 1), tz = (V[k][1] - V[k - 1][1]) / (cum[k] - cum[k - 1] || 1);
    const px = V[k - 1][0] + (V[k][0] - V[k - 1][0]) * u, pz = V[k - 1][1] + (V[k][1] - V[k - 1][1]) * u;
    const x = px - tz * 5.5, z = pz + tx * 5.5;
    out.push(dansTunnel(x, z) || dansPont(x, z, 9) ? null : { x, z, a: Math.atan2(tx, tz) + Math.PI / 2 });
  }
  return out;
}
/* Le long de la grande route de l'est : la ligne de la grande rue continue, côté nord (côté falaise, quand elle la longe), à sept mètres du milieu,
   un poteau tous les 46 m, jusqu'au bout de la route. Dans le jeu, le fil suit les routes autant que la voie ; c'est lui qui dit, de loin, où va la route. */
export function poteauxDeLEst() {
  if (!REGLAGES_ROUTES.telegraphe.v) return [];
  const out = [], p = ROUTES[0].p;
  let long = 0;
  for (let k = 1; k < p.length; k += 1) long += Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]);
  for (let s = 34; s < long - 20; s += 46) {
    const q = aLaDistance(0, s);
    if (!q || q.x > 1440) break;
    // Côté nord : à gauche quand on va vers l'est (z vers le sud).
    const x = q.x + q.uz * 7, z = q.z - q.ux * 7;
    out.push({ x, z, a: Math.atan2(q.ux, q.uz) + Math.PI / 2 });
  }
  return out;
}

// ---------------------------------------------------------------------------------------- ce qui borde les routes
// Un nombre au hasard, toujours le même.
const alea = (graine) => { let g = graine; return () => { g = (g * 16807) % 2147483647; return g / 2147483647; }; };

/* La cabane du chemin de Coot's : dans le jeu, quelques cabanes isolées le long du chemin de la chapelle, au sud-est de la ville (carte de RDR2 : les
   petits carrés à l'ouest du chemin, à 120 m de la grande route). Une cabane de planches, son appentis, un petit corral, le bois coupé, les latrines,
   un abreuvoir. Tournée vers le chemin.
   Son repère : x en travers, z de l'avant (négatif, côté porte) vers l'arrière ; a la tourne (comme rotation.y), y est son sol. */
export const CABANE = (() => {
  const q = surRoute(2, 352, 112);
  // À l'ouest du chemin, entre lui et la traverse : la porte le regarde, à vingt-quatre mètres.
  const x = q.x - q.uz * 24, z = q.z + q.ux * 24;
  const dx = q.x - x, dz = q.z - z;
  /* Son sol, lu à la première demande : à l'import, lire une hauteur faisait toute la grille des hauteurs (relief.js), avant que main.js ne
     reprenne celle que le navigateur a gardée (memoire.js). La même hauteur, plus tard. */
  let y;
  return { x, z, a: Math.atan2(-dx, -dz), get y() { return (y ??= hauteur(x, z)); } };
})();
// Les morceaux de la cabane, dans son repère : ce qui est dessiné (environs.js) et ce qui arrête (plan.js).
export const CABANE_PLAN = {
  maison: { x1: -3.4, z1: -2.6, x2: 3.4, z2: 3, h: 2.7, faite: 4.2 },
  appentis: { x1: 3.4, z1: -0.6, x2: 5.9, z2: 3, h: 2.1 },
  corral: [[-6, 6], [-6, 19], [7, 19], [7, 9]],
  bois: { x: -5, z: -1.2 },
  latrines: { x: 7.5, z: 11.5 },
  abreuvoir: { x: -8.6, z: 8, a: Math.PI / 2 },
};
// Un point du repère de la cabane, dans le monde.
export const dansCabane = (x, z) => {
  const c = Math.cos(CABANE.a), s = Math.sin(CABANE.a);
  return [CABANE.x + x * c + z * s, CABANE.z - x * s + z * c];
};

// Les abreuvoirs des carrefours : une auge de planches sur ses pieds, pour les chevaux des voyageurs.
export const ABREUVOIRS = [
  { p: auBordDe(0, 262, 19, 6.4), a: -0.25 },
  { p: auBordDe(9, -44, -230, 5.8), a: 1.5 },
  { p: auBordDe(3, -170, 312, -6.4), a: 1.2 },
].map(({ p, a }) => ({ x: p[0], z: p[1], a }));

/* Les carcasses : une vache ou un cheval tombés au bord du chemin, ce qu'il en reste. Seulement là où l'on marche, et pas près de la ville. */
export function carcasses() {
  if (!REGLAGES_ROUTES.carcasses.v) return [];
  const r = alea(7717);
  return [[0, 700, 205, 9], [2, 385, 212, -8], [3, -300, 440, 8.5], [9, -20, -320, 8], [1, 455, -335, -9], [4, -480, 571, 8]].map(([i, x, z, d]) => {
    const [px, pz] = auBordDe(i, x, z, d);
    return { x: px, z: pz, a: r() * 6.283, cheval: r() < 0.35 };
  });
}

/* Le bout des terres, à l'est : la clôture de barbelés du pays de MacFarlane, d'un bout à l'autre, avec sa barrière fermée sur la route.
   C'est la limite de la balade de ce côté : on la voit venir, et la route continue, derrière, vers l'est. */
export const BOUT_EST = 1600;
export function clotureDuBout() {
  const pts = [];
  for (let z = -1100; z <= 1446; z += 8) {
    const x = BOUT_EST - 1.5 + Math.sin(z * 0.013) * 1.2;
    pts.push([x, z]);
  }
  // La barrière est sur la route de MacFarlane (1) : c'est elle qui passe le bout des terres ; la grande route (0) reste au pied de la falaise.
  const route = surRoute(1, BOUT_EST, -320);
  return { pts, barriere: { z: route.z, l: ROUTES[1].l + 2.4 } };
}
