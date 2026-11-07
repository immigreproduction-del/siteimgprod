/* Armadillo en 3D — les gens. Pas du RDR2, mais une ville qui tient debout : chacun a un métier et un emploi du temps, va d'un endroit à un autre par des chemins qui existent (les marches, pas à travers la rambarde),
   entre dans les bâtiments par leur porte et en ressort, s'assoit sur un banc, s'adosse à un poteau, s'arrête pour parler, salue celui qui passe et s'écarte pour le laisser passer.
   Le chef de gare sort quand le train arrive, des voyageurs en descendent, le commis décharge le chariot. La nuit, on rentre ; le shérif fait sa ronde, sa lanterne à la main, et le poivrot dort dans son coin. */
import * as P from "./plan.js";
import { creerFigurant, DOSSIER_CHAISE, DOSSIER_BANC, regardPassant } from "./perso.js";
import { PIECES, devantLaPorte } from "./interieurs-plan.js";
import { VENT, forceEn } from "./meteo.js";
import { REGLAGES_VIE } from "./directeur.js";

const M = P.versMonde;

// ---------------------------------------------------------------------------------------- la carte des chemins : une grille de cinquante centimètres, tirée des prismes eux-mêmes
const CELL = 0.5, X0 = -96, Z0 = -66, NX = 384, NZ = 264;
const idc = (i, j) => i + j * NX;
const versI = (x) => Math.floor((x - X0) / CELL), versJ = (z) => Math.floor((z - Z0) / CELL);
const centreDe = (c) => [X0 + ((c % NX) + 0.5) * CELL, Z0 + (Math.floor(c / NX) + 0.5) * CELL];
const cellule = (x, z) => { const i = versI(x), j = versJ(z); return i >= 0 && j >= 0 && i < NX && j < NZ ? idc(i, j) : -1; };
const dedansP = (poly, x, z) => {
  let oui = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) oui = !oui;
  }
  return oui;
};
const bordP = (poly, x, z) => {
  let best = 1e9;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
const MARCHE_MAX = 0.3;
/* Ce qui se marche : les porches, les marches, les escaliers, l'estrade, le sol de la ruine. Le reste arrête, même bas : on ne monte pas sur un tonneau,
   une enclume ou une clôture pour couper au plus court (avant, tout ce qui passait sous 1,30 m comptait pour un plancher, et l'on voyait le forgeron debout sur son enclume). */
const PLANCHER = /porche|marche|escalier|plateforme|estrade|^sol|quai|perron/;
// Les bancs et les chaises des trottoirs, tels que batiments.js et sherif.js les posent : [a, b] pour un banc, [x, z, angle] pour une chaise.
const SH = (x, z) => M(...P.sherifVersPlan([x, z]));
const BANCS = [
  [M(478, 287), [M(478, 287)[0] + 1.8, M(478, 287)[1]]], [M(462, 441), M(447, 427)], [M(640, 426.8), M(620, 426.8)],
  [M(130.8, 258), M(130.8, 276)], [M(130.8, 322), M(130.8, 345)], [M(182.2, 351), M(182.2, 332)], [M(171.2, 516), M(171.2, 503.5)], [M(171.2, 481), M(171.2, 469)],
  [SH(-3.95, 2.63), SH(-2.2, 2.63)],
];
// Une chaise de la ville regarde vers (sin a, cos a) ; celles du shérif sont dans son repère, tourné d'un quart de tour.
const CHAISES = [
  [M(478, 287)[0] + 7.6, M(478, 287)[1] + 0.1, 0.4], [...M(650, 287), 0], [...M(545, 423), Math.PI], [...M(735, 423), Math.PI],
  [...SH(2.5, 3.2), -0.5 - Math.PI / 2], [...SH(1.55, 2.75), 0.3 - Math.PI / 2],
];
export function batirCarte(solides) {
  const H = new Float32Array(NX * NZ), B = new Uint8Array(NX * NZ), base = new Float32Array(NX * NZ);
  const rel = solides.relief || (() => 0);
  for (let j = 0; j < NZ; j += 1) for (let i = 0; i < NX; i += 1) { base[idc(i, j)] = H[idc(i, j)] = rel(X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL); }
  const R = 0.34;
  for (const s of solides) {
    if (!s.poly || s.nom === "attelage" || s.nom === "train" || s.nom === "passant") continue;
    const xs = s.poly.map((p) => p[0]), zs = s.poly.map((p) => p[1]);
    const i0 = Math.max(0, versI(Math.min(...xs) - R)), i1 = Math.min(NX - 1, versI(Math.max(...xs) + R)), j0 = Math.max(0, versJ(Math.min(...zs) - R)), j1 = Math.min(NZ - 1, versJ(Math.max(...zs) + R));
    if (i0 > i1 || j0 > j1) continue;
    const yc = rel((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2);
    if (s.y0 > yc + 2.2) continue;
    const plancher = s.y1 <= yc + 1.3 && (PLANCHER.test(s.nom || "") || s.y1 <= yc + 0.25);
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) {
      const x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL, c = idc(i, j);
      if (plancher) { if (dedansP(s.poly, x, z) && s.y1 > H[c]) H[c] = s.y1; }
      else if (dedansP(s.poly, x, z) || bordP(s.poly, x, z) < R) B[c] = 1;
    }
  }
  // Les bancs ne sont pas des solides pour le perso, mais on ne marche pas à travers : leur emprise arrête les gens.
  for (const [a, b] of BANCS) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let u = 0; u <= L; u += 0.25) { const c = cellule(a[0] + ((b[0] - a[0]) * u) / L, a[1] + ((b[1] - a[1]) * u) / L); if (c >= 0) B[c] = 1; }
  }
  // Un prix par case : un peu plus cher le long des murs (on marche au milieu), un peu moins sur les planches (on suit les trottoirs).
  const C = new Float32Array(NX * NZ).fill(1);
  for (let j = 1; j < NZ - 1; j += 1) for (let i = 1; i < NX - 1; i += 1) {
    const c = idc(i, j);
    if (B[c]) continue;
    let pres = 0;
    for (let dj = -1; dj <= 1; dj += 1) for (let di = -1; di <= 1; di += 1) if (B[idc(i + di, j + dj)]) pres += 1;
    C[c] = (pres ? 1.8 : 1) * (H[c] - base[c] > 0.12 ? 0.84 : 1);
  }
  fermerPoches(H, B);
  // D : ce qui arrête pour un temps (une voiture à l'arrêt). Un compte, pour deux voitures qui se recouvrent.
  return { H, B, C, D: new Uint8Array(NX * NZ) };
}
/* Les poches : des cases libres d'où l'on ne sort pas (entre deux caisses du magasin, derrière un tonneau). On les ferme, pour que personne n'y soit posé
   ni n'y cherche son chemin : l'épicier, posé au matin dans l'une d'elles, y restait planté toute la journée, chaque chemin lui étant refusé.
   On part du carrefour et l'on gagne de proche en proche, par les mêmes pas que le chercheur (une marche d'au plus trente centimètres) ; ce qu'on n'a pas atteint est fermé. */
function fermerPoches(H, B) {
  const vu = new Uint8Array(NX * NZ), file = new Int32Array(NX * NZ);
  let c0 = cellule(...M(240, 370));
  for (let r = 0; B[c0] && r < 40; r += 1) c0 += 1;
  let tete = 0, queue = 0;
  file[queue++] = c0; vu[c0] = 1;
  while (tete < queue) {
    const c = file[tete++], i = c % NX, j = Math.floor(c / NX);
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di, nj = j + dj;
      if (ni < 1 || nj < 1 || ni >= NX - 1 || nj >= NZ - 1) continue;
      const v = idc(ni, nj);
      if (vu[v] || B[v] || Math.abs(H[v] - H[c]) > MARCHE_MAX) continue;
      vu[v] = 1; file[queue++] = v;
    }
  }
  for (let c = 0; c < NX * NZ; c += 1) if (!vu[c]) B[c] = 1;
}
class Chercheur {
  constructor(carte) {
    this.c = carte;
    const n = NX * NZ;
    this.g = new Float32Array(n);
    this.de = new Int32Array(n);
    this.tag = new Uint32Array(n);
    this.ferme = new Uint32Array(n);
    this.tour = 0;
    // Le tas des cases à voir : leurs prix et leurs numéros, dans deux tableaux qui grandissent au besoin (pas un petit tableau par case : le ramasse-miettes s'en passe).
    this.tk = new Float32Array(4096);
    this.tv = new Int32Array(4096);
    this.tn = 0;
  }
  pousse(c, f) {
    if (this.tn >= this.tk.length) {
      const k = new Float32Array(this.tk.length * 2), v = new Int32Array(this.tv.length * 2);
      k.set(this.tk); v.set(this.tv);
      this.tk = k; this.tv = v;
    }
    const { tk, tv } = this;
    let i = this.tn++;
    while (i > 0) {
      const m = (i - 1) >> 1;
      if (tk[m] <= f) break;
      tk[i] = tk[m]; tv[i] = tv[m];
      i = m;
    }
    tk[i] = f; tv[i] = c;
  }
  prend() {
    const { tk, tv } = this;
    const c = tv[0], n = --this.tn;
    if (n > 0) {
      const f = tk[n], v = tv[n];
      let i = 0;
      for (;;) {
        const a = 2 * i + 1, b = a + 1;
        if (a >= n) break;
        const m = b < n && tk[b] < tk[a] ? b : a;
        if (tk[m] >= f) break;
        tk[i] = tk[m]; tv[i] = tv[m];
        i = m;
      }
      tk[i] = f; tv[i] = v;
    }
    return c;
  }
  passe(a, b) { const { B, D, H } = this.c; return !B[b] && !D[b] && Math.abs(H[a] - H[b]) <= MARCHE_MAX; }
  // La case libre la plus proche d'un point.
  proche(x, z) {
    const { B, D } = this.c;
    const i0 = versI(x), j0 = versJ(z);
    for (let r = 0; r < 24; r += 1) {
      let mieux = -1, md = 1e9;
      for (let j = j0 - r; j <= j0 + r; j += 1) for (let i = i0 - r; i <= i0 + r; i += 1) {
        if (i < 1 || j < 1 || i >= NX - 1 || j >= NZ - 1) continue;
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r) continue;
        const c = idc(i, j);
        if (B[c] || D[c]) continue;
        const d = (i - i0) ** 2 + (j - j0) ** 2;
        if (d < md) { md = d; mieux = c; }
      }
      if (mieux >= 0) return mieux;
    }
    return -1;
  }
  /* A* : renvoie une liste de points, ou null. L'estimation du reste est un peu forcée (×1,1 au lieu de ×0,84, le prix le plus bas d'une case) : le chemin est à peine plus long,
     mais on regarde bien moins de cases, et une traversée de la ville ne bute plus sur la limite (avant, du chantier ou de la forge, on ne trouvait pas le carrefour). */
  trouve(ax, az, bx, bz) {
    const dep = this.proche(ax, az), arr = this.proche(bx, bz);
    if (dep < 0 || arr < 0) return null;
    this.tour += 1;
    const { g, de, tag, ferme, tour } = this;
    const { C } = this.c;
    this.tn = 0;
    const ib = arr % NX, jb = Math.floor(arr / NX);
    const h = (c) => { const i = c % NX, j = Math.floor(c / NX), dx = Math.abs(i - ib), dz = Math.abs(j - jb); return (dx + dz + (1.414 - 2) * Math.min(dx, dz)) * 1.1; };
    g[dep] = 0; de[dep] = -1; tag[dep] = tour;
    this.pousse(dep, h(dep));
    let n = 0, ok = false;
    const VOIS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (this.tn && n < 60000) {
      const c = this.prend();
      if (ferme[c] === tour) continue;
      ferme[c] = tour;
      n += 1;
      if (c === arr) { ok = true; break; }
      const i = c % NX, j = Math.floor(c / NX);
      for (const [di, dj, k] of VOIS) {
        const ni = i + di, nj = j + dj;
        if (ni < 1 || nj < 1 || ni >= NX - 1 || nj >= NZ - 1) continue;
        const v = idc(ni, nj);
        if (!this.passe(c, v)) continue;
        if (k > 1 && (!this.passe(c, idc(ni, j)) || !this.passe(c, idc(i, nj)))) continue;
        if (ferme[v] === tour) continue;
        const ng = g[c] + k * C[v];
        if (tag[v] === tour && g[v] <= ng) continue;
        tag[v] = tour;
        g[v] = ng;
        de[v] = c;
        this.pousse(v, ng + h(v));
      }
    }
    if (!ok) return null;
    const brut = [];
    for (let c = arr; c !== -1; c = de[c]) brut.push(c);
    brut.reverse();
    // On tend le fil : on ne garde que les points où il faut vraiment tourner.
    const pts = [];
    let k = 0;
    pts.push(brut[0]);
    while (k < brut.length - 1) {
      let m = brut.length - 1;
      while (m > k + 1 && !this.vue(brut[k], brut[m])) m = Math.max(k + 1, m - Math.max(1, Math.floor((m - k) / 4)));
      pts.push(brut[m]);
      k = m;
    }
    return pts.map(centreDe);
  }
  vue(a, b) {
    const { B, D, H } = this.c;
    const [ax, az] = centreDe(a), [bx, bz] = centreDe(b), L = Math.hypot(bx - ax, bz - az);
    if (L < 1e-6) return true;
    // On suit le fil tous les quinze centimètres, par où passe vraiment le corps (en coupant l'angle de deux cases, on passe de l'une à l'autre sans toucher les voisines),
    // et sur deux lignes à vingt centimètres de part et d'autre : rien qui arrête, ni de marche trop haute d'un point au suivant.
    // Sans cela, le fil frôlait l'angle d'un perron : le corps passait au pied de la marche, butait, et le chef de gare faisait les cent pas au bas de l'escalier.
    const n = Math.ceil(L / 0.15), ux = (bx - ax) / L, uz = (bz - az) / L;
    const av = [a, a, a];
    for (let k = 1; k <= n; k += 1) {
      const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      for (let s = -1; s <= 1; s += 1) {
        // (les côtés pas aux deux bouts : on part d'un mur et l'on arrive contre un banc sans que cela compte)
        if (s && (t * L < 0.3 || (1 - t) * L < 0.3)) continue;
        const c = cellule(x - uz * 0.2 * s, z + ux * 0.2 * s);
        if (c < 0 || B[c] || D[c] || Math.abs(H[c] - H[av[s + 1]]) > MARCHE_MAX) return false;
        av[s + 1] = c;
      }
    }
    return true;
  }
  // Va-t-on en ligne droite de a à b, sans rien qui arrête ?
  voit(ax, az, bx, bz) {
    const a = cellule(ax, az), b = cellule(bx, bz);
    if (a < 0 || b < 0 || this.c.B[b] || this.c.D[b]) return false;
    return a === b || this.vue(a, b);
  }
}

// ---------------------------------------------------------------------------------------- les lieux
const porte = (id) => { const e = PIECES[id]?.entree; return e ? devantLaPorte(e) : null; };
const pl = (x, y, fx = 0, fz = 0) => ({ p: M(x, y), f: [fx, fz] });
const Sx = (x, z) => pl((x - 28.3 + 0) / P.ECHELLE + P.LARGEUR / 2, (z - 12.35) / P.ECHELLE + P.HAUTEUR / 2);
const LIEUX = {
  hotelPorche: pl(508, 293, 0, 1), hotelBanc: pl(540, 292, 0, 1), boutiquePorche: pl(580, 292, 0, 1), maisonNPorche: pl(640, 292, 0, 1), pompesPorche: pl(756, 293, 0, 1),
  magasinPorche: pl(420, 423, 0, -1), magasinBout: pl(480, 450, -0.7, -0.7), banquePorche: pl(590, 423, 0, -1), maisonSPorche: pl(700, 423, 0, -1), batCPorche: pl(340, 423, 0, -1), batCAngle: pl(275, 460, 0.6, -0.8),
  sherifPorche: pl(868, 293, -1, 0), sherifPorche2: pl(868, 252, -1, 0), maisonE1: pl(871, 355, -1, 0), maisonE2: pl(871, 425, -1, 0),
  saloonTerrasse: Sx(-9, 3), saloonSud: Sx(4, 8), saloonEst: Sx(10, 5),
  quai1: pl(86, 250, -1, 0), quai2: pl(86, 305, -1, 0), quai3: pl(85, 445, -1, 0), garePorche: pl(188, 300, 1, 0), gareQuaiPorte: pl(122, 300, -1, 0),
  docteurPorche: pl(178, 510, 1, 0), plateforme: pl(150, 560, 0, 1),
  carrefour: pl(240, 370), rue1: pl(320, 360), rue2: pl(480, 350), rue3: pl(620, 375), rue4: pl(760, 360), rue5: pl(835, 330), nord1: pl(212, 200), nord2: pl(208, 80), sud1: pl(214, 470),
  forge: pl(364, 64, 1, 0), grangePorte: pl(240, 104, 0, -1), corral: pl(150, 42, 0, -1), corralEst: pl(178, 0, -1, 0), derriereHotel: pl(510, 170), potence: pl(915, 240, 0, -1), chantier: pl(905, 500, 0.5, 0.5), chantier2: pl(945, 560, -0.6, -0.5),
  sortieEst: pl(1040, 60), sortieNord: pl(205, -100), sortieSud: pl(190, 640),
  // Les attelages se rangent sur le côté pour leurs haltes (plan.js, TRAJETS) : le commis attend le chariot sur le porche, près de la porte du magasin, hors du passage
  // des tonneaux ; le voyageur attend la diligence sur le porche de l'hôtel, à deux pas de sa portière.
  chariot: pl(468, 462, 0.35, -0.94), rueDili: pl(532, 296, 0, 1),
  /* Les lieux des scènes (directeur.js). Les vitres : on se tient sur le porche, face à la façade. Les poteaux du télégraphe, côté rue. Le pied du château d'eau,
     près de son échelle. Le linge : sous les cordes de derrière les maisons du nord, de la ruelle du sud, d'entre les maisons de l'est. Le coin du colporteur,
     au bord de la rue devant le barbier ; celui du prêcheur, au carrefour, devant le Feed & Seed ; la roue à refaire, contre la forge. */
  vitreMagasin: pl(432, 427, 0, 1), vitreBanque: pl(570, 427, 0, 1), vitreHotel: pl(522, 286, 0, -1), vitreBoutique: pl(590, 286, 0, -1),
  poteau1: pl(385, 405, 0, 1), poteau2: pl(640, 405, 0, 1), poteau3: pl(765, 405, 0, 1),
  chateauPied: pl(124, 418, -1, 0), lingeN: pl(588, 141, 0, -1), lingeS: pl(508, 552, 0, -1), lingeE: pl(914, 387, 0, 1),
  colporteur: pl(652, 312, 0, 1), precheur: pl(304, 398, 0, -1), roue: pl(372, 74, -0.7, -0.7),
  bout1: pl(708, 360), bout2: pl(400, 365), rueNord: pl(212, 140),
};
// Ceux qui restent au sec quand il pleut : les porches, sous l'auvent ; la terrasse du saloon ; le quai, sous le toit de la gare.
const ABRIS = ["hotelPorche", "hotelBanc", "boutiquePorche", "maisonNPorche", "pompesPorche", "magasinPorche", "banquePorche", "maisonSPorche", "batCPorche", "sherifPorche", "sherifPorche2", "maisonE1", "maisonE2", "saloonTerrasse", "garePorche", "gareQuaiPorte", "docteurPorche", "vitreMagasin", "vitreBanque", "vitreHotel", "vitreBoutique", "forge", "grangePorte"];
for (const id of Object.keys(PIECES)) { const q = porte(id); if (q) LIEUX[`porte:${id}`] = { p: q, f: [0, 0], porte: id }; }
// Les portes où l'on entre : le seuil (x, z), vers où l'on pousse (nx, nz), et l'endroit devant.
const ENTREES = Object.entries(PIECES).filter(([, p]) => p.entree).map(([id, p]) => ({ id, e: p.entree, devant: devantLaPorte(p.entree) }));

/* ---------------------------------------------------------------------------------------- les habitants. horaire : [de, à, tâches] ; une tâche : [où, quoi, durée min, durée max, poids, et ce qu'on y ajoute].
   quoi : attendre (et, souvent, s'asseoir ou s'adosser là), surveiller (debout, l'œil sur les passants), parler, balayer, travailler, fumer, ronde, dedans (entre par la porte du lieu),
   cacher (rentre chez soi, par la porte la plus proche), dormir. dort : dedans, il dort (la pièce le montre endormi). Chacun a l'apparence de son nom (tenues.js). */
const T = (lieu, quoi = "attendre", a = 12, b = 40, poids = 1, plus = null) => ({ lieu, quoi, a, b, poids, ...plus });
/* Ce qu'ils disent quand on passe près d'eux (rue), ou, pour le shérif, à son bureau quand on y entre (bureau) : les répliques de leurs cartes du Kafmonde 2D
   (armaville.js et sherif.js pour le shérif, armaville.js pour l'ivrogne, armadillo.js pour le docteur et le cowboy). */
export const PAROLES = {
  "le shérif": {
    rue: ["Je vous ai à l'œil.", "On ne court pas, dans ma ville.", "Mes cellules sont fraîches. Tentant ?", "Encore lui…", "Circulez.", "Jolie tête. On dirait une affiche."],
    bureau: ["« W… A… N… » Wagon ?", "« Mort ou vif. » Non : « Mort ou neuf. »", "Je lis. Ne me dérange pas.", "Ce mot-là, je le connais. C'est… un mot.", "Qui a encore touché à mes papiers ?", "Tu as une tête à figurer sur mon mur."],
  },
  "le poivrot": { rue: ["Hic.", "J'ai glissé.", "Ch'suis pas saoul. C'est le désert qui penche.", "Je reviendrai. Avec un cheval.", "Ma… mon chapeau ?"] },
  "le docteur": { rue: ["Pas de contact. C'est contagieux.", "Prenez rendez-vous.", "Tirez la langue. Non, rentrez-la."] },
  "un rancher": { rue: ["Hé. Doucement.", "Tu cherches les ennuis ?", "Belle tête. Pour un étranger."] },
};
const HABITANTS = [
  /* Le shérif, comme au Kafmonde 2D : le plus clair de sa journée à son bureau, à essayer de lire ses avis de recherche. Il en sort faire un tour (il surveille le saloon,
     la rue, parle à qui passe), s'assoit un moment sur son porche, et rentre. Le soir, sa ronde à la lanterne ; passé une heure, il dort à son bureau. */
  { nom: "le shérif", g: 16, vit: 1.35, lanterne: true, horaire: [
    [6, 9, [T("porte:sherif", "dedans", 60, 140, 2), T("sherifPorche", "attendre", 30, 80)]],
    [9, 12, [T("porte:sherif", "dedans", 50, 120, 2), T("sherifPorche", "attendre", 20, 50), T("rue4", "surveiller", 8, 16), T("saloonTerrasse", "surveiller", 16, 32), T("banquePorche", "parler", 12, 30), T("carrefour", "surveiller", 8, 16)]],
    [12, 15, [T("sherifPorche2", "attendre", 60, 140), T("porte:sherif", "dedans", 40, 90, 2)]],
    [15, 20, [T("porte:sherif", "dedans", 50, 120, 2), T("rue3", "surveiller", 8, 14), T("hotelPorche", "parler", 12, 24), T("potence", "surveiller", 12, 22), T("sherifPorche", "attendre", 20, 60), T("saloonSud", "surveiller", 12, 30)]],
    [20, 1, [T("rue4", "ronde", 3, 8), T("rue2", "ronde", 3, 8), T("carrefour", "ronde", 3, 8), T("saloonTerrasse", "ronde", 8, 20), T("magasinPorche", "ronde", 3, 6), T("sherifPorche", "attendre", 20, 50)]],
    [1, 6, [T("porte:sherif", "dedans", 300, 600, 1, { dort: true })]],
  ] },
  { nom: "l'adjoint", g: 23, vit: 1.5, horaire: [
    [7, 19, [T("sherifPorche2", "attendre", 30, 70), T("porte:sherif", "dedans", 40, 120), T("rue5", "attendre", 5, 12), T("potence", "travailler", 30, 60)]],
    [19, 7, [T("porte:sherif", "dedans", 300, 600)]],
  ] },
  { nom: "le chef de gare", g: 30, vit: 1.3, role: "gare", horaire: [
    [5, 22, [T("garePorche", "attendre", 20, 50), T("porte:gare", "dedans", 30, 70), T("quai2", "attendre", 12, 30)]],
    [22, 5, [T("porte:gare", "dedans", 300, 600)]],
  ] },
  { nom: "l'épicier", g: 37, vit: 1.25, role: "commis", horaire: [
    [7, 9, [T("magasinPorche", "balayer", 25, 45), T("porte:magasin", "dedans", 15, 30)]],
    [9, 18, [T("porte:magasin", "dedans", 25, 70), T("magasinPorche", "attendre", 10, 30), T("magasinBout", "attendre", 8, 18)]],
    [18, 21, [T("saloonSud", "parler", 40, 90), T("porte:saloon", "dedans", 90, 200)]],
    [21, 7, [T("porte:magasin", "dedans", 300, 700)]],
  ] },
  { nom: "le banquier", g: 44, vit: 1.1, horaire: [
    [9, 16, [T("porte:banque", "dedans", 80, 200), T("banquePorche", "attendre", 8, 20)]],
    [16, 20, [T("hotelPorche", "parler", 20, 50), T("porte:hotel", "dedans", 60, 140)]],
    [20, 9, [T("porte:hotel", "dedans", 300, 700)]],
  ] },
  { nom: "le docteur", g: 51, vit: 1.2, horaire: [
    [8, 19, [T("docteurPorche", "attendre", 15, 40), T("porte:docteur", "dedans", 60, 150), T("quai3", "attendre", 8, 16), T("batCPorche", "parler", 14, 30)]],
    [19, 22, [T("porte:saloon", "dedans", 100, 240), T("saloonTerrasse", "fumer", 20, 50)]],
    [22, 8, [T("porte:docteur", "dedans", 300, 700)]],
  ] },
  { nom: "le forgeron", g: 58, vit: 1.2, horaire: [
    [7, 18, [T("forge", "travailler", 60, 140), T("corral", "attendre", 12, 24), T("nord1", "attendre", 3, 6)]],
    [18, 22, [T("saloonSud", "parler", 40, 90), T("porte:saloon", "dedans", 120, 240)]],
    [22, 7, [T("derriereHotel", "attendre", 2, 3), T("porte:saloon", "dedans", 300, 700)]],
  ] },
  // Le soir, le palefrenier rentre dormir dans la grange, avec ses bêtes (il restait planté au corral toute la nuit).
  { nom: "le palefrenier", g: 65, vit: 1.4, horaire: [
    [6, 20, [T("corral", "travailler", 40, 90), T("corralEst", "attendre", 14, 30), T("grangePorte", "travailler", 30, 60), T("quai1", "attendre", 8, 16)]],
    [20, 6, [T("grangePorte", "cacher", 300, 700)]],
  ] },
  { nom: "madame Finch", g: 72, vit: 1.05, horaire: [
    [8, 12, [T("maisonNPorche", "balayer", 20, 40), T("magasinPorche", "parler", 20, 50), T("porte:magasin", "dedans", 25, 60), T("rue3", "attendre", 3, 6), T("porte:poste", "dedans", 15, 40)]],
    [12, 15, [T("maisonNPorche", "attendre", 60, 120)]],
    [15, 20, [T("banquePorche", "parler", 20, 40), T("hotelBanc", "attendre", 30, 60), T("maisonNPorche", "balayer", 15, 30)]],
    [20, 8, [T("maisonNPorche", "cacher", 300, 700)]],
  ] },
  { nom: "madame Weeks", g: 79, vit: 1.1, horaire: [
    [9, 13, [T("maisonSPorche", "attendre", 25, 60), T("magasinPorche", "parler", 20, 50), T("rue3", "parler", 10, 20), T("porte:magasin", "dedans", 20, 50)]],
    [13, 16, [T("maisonSPorche", "attendre", 60, 120)]],
    [16, 20, [T("banquePorche", "parler", 20, 40), T("porte:hotel", "dedans", 40, 90), T("maisonE2", "attendre", 20, 40)]],
    [20, 9, [T("maisonSPorche", "cacher", 300, 700)]],
  ] },
  { nom: "le croque-mort", g: 86, vit: 0.95, horaire: [
    [8, 20, [T("pompesPorche", "attendre", 60, 140), T("porte:pompes", "dedans", 80, 180)]],
    [20, 8, [T("porte:pompes", "dedans", 300, 700)]],
  ] },
  { nom: "le poivrot", g: 93, vit: 0.85, titube: true, horaire: [
    [9, 13, [T("saloonEst", "attendre", 30, 70), T("carrefour", "attendre", 12, 26), T("saloonTerrasse", "attendre", 40, 90)]],
    [13, 24, [T("saloonSud", "attendre", 40, 100), T("porte:saloon", "dedans", 120, 300), T("rue1", "attendre", 10, 24)]],
    [0, 9, [T("batCAngle", "dormir", 200, 500)]],
  ] },
  { nom: "le maçon", g: 100, vit: 1.25, horaire: [
    [7, 12, [T("chantier", "travailler", 60, 130), T("chantier2", "travailler", 40, 100)]],
    [12, 14, [T("maisonE2", "attendre", 50, 100)]],
    [14, 18, [T("chantier", "travailler", 60, 130), T("chantier2", "travailler", 40, 100)]],
    [18, 7, [T("maisonE1", "cacher", 300, 700)]],
  ] },
  { nom: "le maçon 2", g: 107, vit: 1.3, horaire: [
    [7, 18, [T("chantier2", "travailler", 50, 120), T("chantier", "parler", 20, 40)]],
    [18, 23, [T("porte:saloon", "dedans", 160, 300), T("saloonSud", "parler", 40, 80)]],
    [23, 7, [T("maisonE1", "cacher", 300, 700)]],
  ] },
  { nom: "le gamin", g: 114, vit: 2.2, horaire: [
    [8, 13, [T("corral", "attendre", 12, 24), T("rue2", "attendre", 3, 8), T("nord1", "attendre", 3, 7), T("plateforme", "attendre", 10, 20), T("potence", "attendre", 8, 16)]],
    [13, 19, [T("derriereHotel", "attendre", 12, 24), T("rue3", "attendre", 3, 8), T("quai2", "attendre", 8, 18), T("chantier", "attendre", 8, 18)]],
    [19, 8, [T("maisonNPorche", "cacher", 300, 700)]],
  ] },
  /* Ceux qu'on ne voit que de loin en loin : ils restent chez eux (ou sur la route, pour le colporteur et le prêcheur, qui ne sont pas d'ici) tant que
     le directeur des scènes (directeur.js) ne les appelle pas. Le télégraphiste attend derrière son guichet, à la poste. */
  { nom: "le télégraphiste", g: 149, occasionnel: true, vit: 1.3, horaire: [[0, 24, [T("porte:poste", "dedans", 300, 700)]]] },
  { nom: "la blanchisseuse", g: 156, occasionnel: true, vit: 1.1, horaire: [[0, 24, [T("maisonE2", "cacher", 300, 700)]]] },
  { nom: "la fillette", g: 163, occasionnel: true, vit: 1.9, horaire: [[0, 24, [T("maisonNPorche", "cacher", 300, 700)]]] },
  { nom: "le colporteur", g: 170, occasionnel: true, vit: 0.95, horaire: [[0, 24, [T("sortieEst", "cacher", 300, 700)]]] },
  { nom: "le prêcheur", g: 177, occasionnel: true, vit: 1, horaire: [[0, 24, [T("sortieSud", "cacher", 300, 700)]]] },
];
// Les voyageurs : ils descendent du train ou de la diligence, vont à l'hôtel, reviennent prendre le suivant.
const VOYAGEURS = [{ nom: "un voyageur", g: 121, vit: 1.3, role: "train", vers: "porte:hotel" }, { nom: "une voyageuse", g: 128, vit: 1.15, role: "train", vers: "porte:magasin" }, { nom: "un passager", g: 135, vit: 1.25, role: "coche", vers: "porte:hotel" }, { nom: "un rancher", g: 142, vit: 1.35, role: "train", vers: "porte:banque" }];

const dansHeure = (h, a, b) => (a < b ? h >= a && h < b : h >= a || h < b);
const hasard = (a, b) => a + Math.random() * (b - a);
const pese = (liste) => {
  let s = 0;
  for (const e of liste) s += e.poids;
  let t = Math.random() * s;
  for (const e of liste) { t -= e.poids; if (t <= 0) return e; }
  return liste[liste.length - 1];
};
// Les rues : vers où regarde celui qui attend sur un trottoir.
const RUES = [[M(175, 365), M(860, 365)], [M(835, 420), M(835, 300)], [M(835, 300), M(828, 150)], [M(214, 300), M(212, 420)]];
const versLaRue = (x, z) => {
  let mieux = null, md = 1e9;
  for (const [a, b] of RUES) {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
    const px = a[0] + dx * t, pz = a[1] + dz * t, d = Math.hypot(px - x, pz - z);
    if (d < md) { md = d; mieux = [px - x, pz - z]; }
  }
  return mieux;
};

/* Qui est dans une pièce. Une pièce (interieurs.js) ne montre celui de la ville qui y travaille (le shérif à son bureau, le croque-mort au sien...) que s'il y est entré :
   on ne le croise pas sur son porche pour le retrouver à son bureau. Renvoie la personne s'il y est (sa tâche dit s'il y dort), null sinon ; sans ville, la pièce garde son monde. */
let enVille = null;
export function presence(nom, piece) {
  const q = enVille?.find((o) => o.nom === nom);
  if (!q) return { tache: null };
  return q.cache && !q.voyage && q.entree?.id === piece ? q : null;
}

export function creerGens(scene, solides, autres) {
  let carte = null, chercheur = null;
  const toutes = [];
  enVille = toutes;
  // Les places : les sièges des bancs et des chaises, les poteaux des trottoirs où l'on s'adosse. Une personne par place.
  const sieges = [], appuis = [];
  const fairePerso = (d) => {
    const q = {
      ...d, f: creerFigurant(scene, d.g, d.nom), x: 0, y: 0, z: 0, vx: 0, vz: 0, tache: null, chemin: null, iChemin: 0, reste: 0, cache: false, faceX: 0, faceZ: 1, cherche: false, tParle: 0, avecQui: null, bloque: 0, phase: Math.random() * 6,
      ax: 0, az: 0, fondu: 1, seuil: null, place: null, assis: false, pas2: null, retard: 0, tRegard: hasard(2, 6), tMot: hasard(2, 5), salue: 0, saluePlus: 0, vuJoueur: false, essais: 0, dMeilleur: 1e9, tProgres: 0, entree: null,
    };
    // Son emprise, pour le perso : on ne traverse pas les gens. Elle n'est posée que près du perso (voir maj).
    q.solide = { poly: Array.from({ length: 6 }, () => [0, 0]), y0: 0, y1: 0, nom: "passant", minX: 1e9, maxX: 1e9, minZ: 1e9, maxZ: 1e9 };
    solides.push(q.solide);
    toutes.push(q);
    return q;
  };
  for (const d of HABITANTS) fairePerso(d);
  const voyageurs = VOYAGEURS.map((d) => { const q = fairePerso(d); q.cache = true; q.voyage = "absent"; q.f.montrer(false); return q; });

  let heure = 12, file = [], tour = 0, pret = false;
  const hauteurEn = (x, z) => { const c = cellule(x, z); return c < 0 ? (solides.relief ? solides.relief(x, z) : 0) : carte.H[c]; };
  const libre = (c) => c >= 0 && !carte.B[c] && !carte.D[c];
  const blocDe = (q, h) => q.horaire?.find(([a, b]) => dansHeure(h, a, b));
  // Le lieu d'une tâche : un nom de LIEUX, ou, pour une scène (directeur.js), un point [x, z] ou ce qui le donne au moment d'y aller (on va voir quelqu'un là où il est).
  const lieuDe = (t) => {
    if (typeof t.lieu === "string") return LIEUX[t.lieu] || LIEUX.carrefour;
    const p = typeof t.lieu === "function" ? t.lieu() : t.lieu;
    return { p: p || LIEUX.carrefour.p, f: t.f || [0, 0] };
  };
  // La porte d'une tâche : celle du lieu, ou, pour rentrer chez soi, la plus proche du perron (à dix mètres au plus).
  const entreeDe = (t) => {
    if (typeof t.lieu === "string" && t.lieu.startsWith("porte:")) return ENTREES.find((e) => e.id === t.lieu.slice(6)) || null;
    const l = lieuDe(t);
    let mieux = null, md = 10;
    for (const e of ENTREES) { const d = Math.hypot(e.devant[0] - l.p[0], e.devant[1] - l.p[1]); if (d < md) { md = d; mieux = e; } }
    return mieux;
  };
  // Aller quelque part : la demande rejoint la file, on calcule au plus un chemin par image.
  const allerVers = (q, x, z) => {
    q.cherche = true;
    q.chemin = null;
    q.viseX = x;
    q.viseZ = z;
    if (!file.includes(q)) file.push(q);
  };
  const entrerDans = (q, duree) => {
    q.cache = true;
    q.f.montrer(false);
    q.reste = duree;
    q.seuil = null;
    q.solide.minX = q.solide.maxX = 1e9;
  };
  const tenir = (q, x, z) => { q.x = q.ax = x; q.z = q.az = z; q.y = hauteurEn(x, z); };
  // Passer un seuil : quelques pas en ligne droite, en s'effaçant (on entre) ou en apparaissant (on sort). Sans porte, on s'efface sur place.
  const passerSeuil = (q, vers, entre, y, puis) => {
    const l = Math.hypot(vers[0] - q.x, vers[1] - q.z);
    q.seuil = { de: [q.x, q.z], vers, entre, y, l, u: 0, duree: Math.max(0.8, l / (q.vit * 0.7)), puis };
    q.chemin = null;
    q.pas2 = null;
    q.fondu = entre ? 1 : 0;
  };
  // Se lever, quitter sa place.
  const lacherPlace = (q) => {
    if (q.place) q.place.pris = null;
    q.place = null;
    q.assis = false;
    q.adosse = false;
  };
  const placeLibre = (liste, [x, z], r) => {
    const l = liste.filter((p) => !p.pris && Math.hypot(p.x - x, p.z - z) < r);
    return l.length ? l[Math.floor(Math.random() * l.length)] : null;
  };
  /* Il pleut : ceux qui n'ont rien à faire dehors vont attendre sous un auvent, le plus proche de là où ils allaient. */
  const SEUIL_PLUIE = 0.2;
  let pluie = 0;
  const abrite = (t) => t.quoi === "dedans" || t.quoi === "cacher" || t.quoi === "dormir" || (typeof t.lieu === "string" && ABRIS.includes(t.lieu));
  const abriPour = (q, t) => {
    const l = lieuDe(t).p;
    let mieux = "hotelPorche", md = 1e9;
    for (const k of ABRIS) { const p = LIEUX[k].p, d = Math.hypot(p[0] - l[0], p[1] - l[1]) + Math.hypot(p[0] - q.x, p[1] - q.z); if (d < md) { md = d; mieux = k; } }
    return T(mieux, "attendre", t.a, t.b);
  };
  // Une scène (directeur.js) est finie, ou interrompue : il rend la main à sa journée, et le directeur le sait.
  const finirProgramme = (q) => {
    const f = q.finProgramme;
    q.programme = null;
    q.finProgramme = null;
    f?.(q);
  };
  const nouvelleTache = (q, t0 = null) => {
    // La tâche qu'on quitte a peut-être quelque chose à ranger (le damier, le seau).
    const avant = q.tache;
    if (avant?.apres) { avant.apres(q); avant.apres = null; }
    let t = t0;
    // Une scène en cours : sa tâche suivante ; à la fin, sa journée reprend.
    if (!t && q.programme) {
      if (q.programme.length) t = q.programme.shift();
      else finirProgramme(q);
    }
    const b = blocDe(q, heure);
    if (!b && !t) return;
    lacherPlace(q);
    if (q.titube) q.f.mimique(-1, 0, 0);
    if (!t) {
      const possibles = b[2].filter((t) => t !== q.tache || b[2].length === 1);
      t = pese(possibles);
      q.bloc = b;
      if (pluie > SEUIL_PLUIE && !abrite(t)) t = abriPour(q, t);
    }
    q.tache = t;
    q.arrive = false;
    q.reste = hasard(t.a, t.b);
    q.essais = 0;
    q.retard = 0;
    q.entree = null;
    const l = lieuDe(t);
    let x = l.p[0], z = l.p[1];
    if (t.quoi === "dedans" || t.quoi === "cacher") {
      q.entree = entreeDe(t);
      if (q.entree) [x, z] = q.entree.devant;
    } else if (t.siege) {
      // Une scène lui a gardé sa place (la partie de dames, sur un banc).
      lacherPlace(q);
      t.siege.pris = q; q.place = t.siege; [x, z] = t.siege.debout;
    } else {
      // Un petit écart autour du lieu : deux personnes ne se tiennent pas au même centimètre. Sauf pour une scène, qui veut sa vitre ou son poteau.
      if (!t.precis) {
        x += hasard(-0.9, 0.9);
        z += hasard(-0.9, 0.9);
      }
      // Attendre, c'est souvent s'asseoir sur le banc d'à côté, ou s'adosser à un poteau du trottoir.
      if ((t.quoi === "attendre" || t.quoi === "fumer") && !t.precis) {
        const p = (Math.random() < 0.55 && placeLibre(sieges, l.p, 7)) || (Math.random() < 0.35 && placeLibre(appuis, l.p, 5)) || null;
        if (p) { p.pris = q; q.place = p; [x, z] = p.debout; }
      }
    }
    allerVers(q, x, z);
  };

  function demarrer() {
    carte = batirCarte(solides);
    chercheur = new Chercheur(carte);
    pret = true;
    // Les sièges : deux ou trois par banc, un par chaise, à la hauteur du plancher. On s'assoit dos au dossier ; si le devant est un mur, le banc est à l'envers et l'on regarde de l'autre côté.
    const siege = (x, z, fx, fz, h, dossier = DOSSIER_BANC) => {
      let dx = fx, dz = fz;
      if (!libre(cellule(x + dx * 0.65, z + dz * 0.65))) { dx = -dx; dz = -dz; }
      const debout = [x + dx * 0.65, z + dz * 0.65];
      if (!libre(cellule(...debout))) return;
      const sol = hauteurEn(...debout);
      // Son dossier, pour que l'assis passe devant (perso.js).
      sieges.push({ x, z, fx: dx, fz: dz, y: sol + h, sol, debout, siege: true, pris: null, dossier: { fx: dx, fz: dz, ...dossier } });
    };
    for (const [a, b] of BANCS) {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      for (const u of L > 2.2 ? [0.2, 0.5, 0.8] : [0.28, 0.72]) siege(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, nx, nz, 0.42);
    }
    for (const [x, z, a] of CHAISES) siege(x, z, Math.sin(a), Math.cos(a), 0.52, DOSSIER_CHAISE);
    // Les poteaux des trottoirs : on s'y adosse du côté du plancher, face à la rue.
    for (const b of P.BATIMENTS) {
      if (!b.poteaux || !b.porche) continue;
      const cx = b.poly.reduce((s, p) => s + p[0], 0) / b.poly.length, cy = b.poly.reduce((s, p) => s + p[1], 0) / b.poly.length;
      for (const [px, py] of b.poteaux) {
        const [x, z] = M(px, py), [bx, bz] = M(cx, cy);
        let dx = bx - x, dz = bz - z;
        if (Math.abs(dx) > Math.abs(dz)) { dx = Math.sign(dx); dz = 0; } else { dz = Math.sign(dz); dx = 0; }
        const sx = x + dx * 0.5, sz = z + dz * 0.5, c = cellule(sx, sz);
        if (c < 0 || carte.H[c] < 0.1) continue;
        // On y arrive d'une case libre toute proche (pas à travers les bidons ou les caisses qui seraient autour).
        const p = chercheur.proche(sx, sz), [px2, pz2] = p >= 0 ? centreDe(p) : [1e9, 1e9];
        if (Math.hypot(px2 - sx, pz2 - sz) > 0.6 || Math.abs(carte.H[p] - carte.H[c]) > 0.05) continue;
        const r = versLaRue(sx, sz);
        appuis.push({ x: sx, z: sz, fx: r[0], fz: r[1], debout: [px2, pz2], poteau: [x, z], sol: carte.H[c], pris: null });
      }
    }
    // Au lever du rideau, chacun est déjà au travail.
    for (const q of toutes) {
      if (q.voyage) continue;
      const b = blocDe(q, heure);
      if (!b) continue;
      const t = pese(b[2]);
      q.tache = t;
      q.bloc = b;
      const l = lieuDe(t);
      const c = chercheur.proche(l.p[0] + hasard(-1, 1), l.p[1] + hasard(-1, 1));
      if (c < 0) continue;
      tenir(q, ...centreDe(c));
      if (t.quoi === "dormir") { q.assis = true; q.tMot = 0; }
      q.arrive = true;
      q.reste = hasard(t.a, t.b) * Math.random();
      if (t.quoi === "dedans" || t.quoi === "cacher") {
        q.entree = entreeDe(t);
        if (q.entree) tenir(q, q.entree.e.x + q.entree.e.nx * 0.3, q.entree.e.z + q.entree.e.nz * 0.3);
        entrerDans(q, q.reste);
      }
      q.faceX = l.f[0] || (Math.random() - 0.5);
      q.faceZ = l.f[1] || 0.5;
      if (t.quoi === "balayer") commencerBalai(q);
      if (t.quoi === "travailler") { q.vaEt = 0; }
    }
  }

  function faireArrivee(q) {
    q.arrive = true;
    q.chemin = null;
    const t = q.tache;
    if (!t) return;
    const l = lieuDe(t);
    if (l.f && (l.f[0] || l.f[1])) { q.faceX = l.f[0]; q.faceZ = l.f[1]; }
    // Le retour chez soi d'une scène : elle est finie dès qu'on y arrive (le directeur peut en lancer une autre), même s'il y reste un moment.
    if (t.finScene && q.programme && !q.programme.length) finirProgramme(q);
    if (t.quoi === "dedans" || t.quoi === "cacher") {
      // On passe la porte : un pas jusqu'au seuil, et l'on s'efface dedans. Sans porte (la grange), on s'efface sur place.
      const e = q.entree;
      passerSeuil(q, e ? [e.e.x + e.e.nx * 0.3, e.e.z + e.e.nz * 0.3] : [q.x, q.z], true, q.y, () => entrerDans(q, q.reste));
      return;
    }
    // Le dernier pas jusqu'au banc ou au poteau : la place elle-même est sur une case qui arrête.
    if (q.place) q.pas2 = { x: q.place.x, z: q.place.z, libre: true, v: 0.7, puis: () => { if (!q.place) return; q.assis = !!q.place.siege; q.adosse = !q.place.siege; q.faceX = q.place.fx; q.faceZ = q.place.fz; } };
    if (t.quoi === "balayer") commencerBalai(q);
    if (t.quoi === "travailler") { q.ax = q.x; q.az = q.z; q.vaEt = 0; }
    if (t.quoi === "dormir") { q.assis = true; q.tMot = 0; }
    // Une scène : il s'assoit par terre s'il le faut (la roue à refaire), dit sa première réplique un peu après, et ce qu'il est venu faire commence.
    if (t.quoi === "geste") { q.tDireT = hasard(0.8, 3); if (t.assis && !q.place) q.assis = true; }
    t.arrivee?.(q, horloge);
  }
  // Balayer : de petits pas d'avant en arrière le long du trottoir, là où il y a la place.
  const commencerBalai = (q) => {
    q.ax = q.x; q.az = q.z; q.tBalai = 0; q.axeBalai = null;
    const c0 = cellule(q.x, q.z);
    for (const [ux, uz] of [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]]) {
      let ok = true;
      for (const s of [-0.45, -0.2, 0.2, 0.45]) { const c = cellule(q.x + ux * s, q.z + uz * s); if (!libre(c) || Math.abs(carte.H[c] - carte.H[c0]) > 0.05) ok = false; }
      if (ok) { q.axeBalai = [ux, uz]; break; }
    }
    // Il balaie tourné d'un seul côté : le balai va et vient dans le dessin (tenues.js), les pieds suivent à petits pas.
    if (q.axeBalai) { q.faceX = q.axeBalai[0]; q.faceZ = q.axeBalai[1]; }
  };
  // Ce qu'il dit pendant une scène (les répliques de la tâche, une toutes les quelques secondes), seulement si le perso est assez près pour l'entendre.
  const direScene = (q, dt, now, corps, liste) => {
    q.tDireT = (q.tDireT ?? 1) - dt;
    if (q.tDireT > 0 || !liste?.length) return;
    const t = q.tache;
    q.tDireT = t.tDire ? hasard(t.tDire * 0.8, t.tDire * 1.3) : hasard(6, 11);
    if (Math.hypot(corps.x - q.x, corps.z - q.z) > (t.portee ?? 22)) return;
    q.nDireT = ((q.nDireT ?? Math.floor(Math.random() * liste.length)) + 1) % liste.length;
    q.f.dire(liste[q.nDireT], now, 3000);
    if (t.mimiques && Math.random() < 0.4) q.f.mimique(t.mimiques[Math.floor(Math.random() * t.mimiques.length)], now, 1400);
  };
  // Où regarde celui qui fait une scène : vers ce qu'elle dit (un point, ou ce qui le donne), sinon vers le côté de son lieu.
  const viseScene = (t) => (typeof t.face === "function" ? t.face() : t.face) || null;
  // S'arrêter pour parler : deux personnes qui se croisent, ou qui se retrouvent au même endroit.
  const parlerAvec = (a, b, d) => {
    a.avecQui = b; b.avecQui = a;
    a.tParle = b.tParle = d;
    a.vx = a.vz = b.vx = b.vz = 0;
    a.pas2 = b.pas2 = null;
    // On se salue d'abord, de la main, une fois sur deux.
    if (Math.random() < 0.5) (Math.random() < 0.5 ? a : b).f.geste("wave", horloge, 1500);
  };
  // Un pas : vers (ux, uz) à la vitesse vise, jamais dans une case qui arrête. Si le pas droit est bouché, on glisse le long (sur un seul axe) ; sinon on s'arrête.
  // La vitesse est celle du déplacement réel : le dessin marche quand le corps avance, et seulement alors.
  const avancer = (q, ux, uz, vise, dt) => {
    const k = Math.min(1, dt * 6);
    const vx = q.vx + (ux * vise - q.vx) * k, vz = q.vz + (uz * vise - q.vz) * k;
    const av = cellule(q.x, q.z), coince = av < 0 || !libre(av);
    for (const [ex, ez] of [[vx, vz], [vx, 0], [0, vz]]) {
      if (Math.abs(ex) + Math.abs(ez) < 1e-4) continue;
      const nx = q.x + ex * dt, nz = q.z + ez * dt, c = cellule(nx, nz);
      if (c === av || (c >= 0 && (coince || (libre(c) && Math.abs(carte.H[c] - carte.H[av]) <= MARCHE_MAX)))) {
        q.x = nx; q.z = nz; q.vx = ex; q.vz = ez;
        return true;
      }
    }
    q.vx = q.vz = 0;
    return false;
  };
  // Quelques pas en ligne droite, sans chemin : le dernier mètre jusqu'au banc, un pas de côté, un va-et-vient au travail. libre : on ne regarde pas la carte.
  const petitPas = (q, dt) => {
    const p = q.pas2, dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
    const v = p.v || q.vit * 0.7;
    if (d < 0.05) { q.pas2 = null; q.vx = q.vz = 0; p.puis?.(); return; }
    const s = Math.min(v * dt, d);
    if (p.libre) { q.x += (dx / d) * s; q.z += (dz / d) * s; q.vx = (dx / d) * (s / dt); q.vz = (dz / d) * (s / dt); }
    else if (!avancer(q, dx / d, dz / d, v, dt)) { q.pas2 = null; p.puis?.(); return; }
    q.faceX = dx; q.faceZ = dz;
  };
  // S'écarter d'un pas (un mètre) dans la direction (ux, uz), ou de biais, là où c'est libre.
  const ecarter = (q, ux, uz, long = 0.9) => {
    for (const a of [0, 0.7, -0.7, 1.4, -1.4]) {
      const c = Math.cos(a), s = Math.sin(a), dx = ux * c - uz * s, dz = ux * s + uz * c;
      if (chercheur.voit(q.x, q.z, q.x + dx * long, q.z + dz * long)) { q.pas2 = { x: q.x + dx * long, z: q.z + dz * long, v: 1.1 }; return true; }
    }
    return false;
  };
  /* Une voiture qui roule vers soi, ou qui s'est arrêtée devant soi et attend de passer (presse, vie.js) : on se range sur le côté, du côté où l'on est déjà.
     (nx, nz) : par où s'écarter. Celle qui attend regarde tout son passage, virages compris (au carrefour, le chariot tourne vers le nord : celui qui
     s'était rangé en travers de sa marche se retrouvait dans le virage, et le chariot restait là). */
  const voitureQuiVient = (q) => {
    const { coche, charretier } = autres();
    for (const a of [coche, charretier]) {
      if (a.attend > 0 || (a.v < 0.15 && !a.presse) || !a.dirX) continue;
      const p = a.g.position, dx = q.x - p.x, dz = q.z - p.z, l = dx * a.dirX + dz * a.dirZ, t = -dx * a.dirZ + dz * a.dirX;
      if (l > -2.5 && l < 13 && Math.abs(t) < 1.9) { const s = t >= 0 ? 1 : -1; return { a, t, nx: -a.dirZ * s, nz: a.dirX * s }; }
      if (!a.presse || !a.ligne) continue;
      const sur = a.surLeTrajet(q.x, q.z, a.s + 0.5, a.s + a.avant + 9, 1.9);
      if (sur === null) continue;
      const L = a.ligne, i = Math.min(Math.floor(sur), L.length / 2 - 2), ax = L[2 * i], az = L[2 * i + 1], vx = L[2 * i + 2] - ax, vz = L[2 * i + 3] - az, n = Math.hypot(vx, vz) || 1;
      const s = (-(q.x - ax) * vz + (q.z - az) * vx) / n >= 0 ? 1 : -1;
      return { a, t: s, nx: (-vz / n) * s, nz: (vx / n) * s };
    }
    return null;
  };

  function majPersonne(q, dt, now, corps, camera, etat) {
    if (q.saluePlus > 0) q.saluePlus -= dt;
    if (q.cache) {
      q.reste -= dt;
      if (q.voyage) return;
      // Sa journée change, ou son temps dedans est fini : il sort par la porte, pas tous à la même seconde.
      const b = blocDe(q, heure);
      const change = b && b !== q.bloc && q.tache?.quoi !== "cacher" && !q.programme;
      if (change && q.retard <= 0 && q.reste > 0) { q.retard = hasard(2, 70); }
      if (q.retard > 0) { q.retard -= dt; if (q.retard > 0 && q.reste > 0) return; }
      // La nuit, celui qui dort chez lui y reste : on ne sort pas pour rentrer aussitôt.
      // (Revenu d'une scène là où sa journée le veut, à la poste, sur la route : il y reste aussi.)
      if (q.reste <= 0 && !q.programme && q.tache?.finScene && b && b[2].length === 1 && b[2][0].lieu === q.tache.lieu) { q.bloc = b; q.tache = b[2][0]; }
      if (q.reste <= 0 && !change && !q.programme && b && b === q.bloc && b[2].length === 1 && b[2][0] === q.tache) { q.reste = hasard(q.tache.a, q.tache.b); return; }
      if (q.reste <= 0 || change) sortirDe(q, q.entree, () => nouvelleTache(q));
      return;
    }
    // Un seuil : il entre, ou il sort.
    if (q.seuil) {
      const s = q.seuil;
      s.u = Math.min(1, s.u + dt / s.duree);
      const nx = s.de[0] + (s.vers[0] - s.de[0]) * s.u, nz = s.de[1] + (s.vers[1] - s.de[1]) * s.u;
      q.vx = (nx - q.x) / dt; q.vz = (nz - q.z) / dt;
      if (s.l > 0.05) { q.faceX = q.vx; q.faceZ = q.vz; }
      q.x = nx; q.z = nz;
      q.fondu = s.entre ? Math.min(1, (1 - s.u) * 1.6) : Math.min(1, s.u * 1.6);
      if (s.u >= 1) { q.seuil = null; q.fondu = s.entre ? 0 : 1; q.vx = q.vz = 0; s.puis?.(); }
      if (q.cache) return;
      return dessiner(q, dt, now, corps, camera, etat);
    }
    // Conversation en cours.
    if (q.tParle > 0) {
      q.tParle -= dt;
      const a = q.avecQui;
      if (a && !a.cache) {
        const dx = a.x - q.x, dz = a.z - q.z, d = Math.hypot(dx, dz) || 1;
        q.faceX = dx; q.faceZ = dz;
        // La bonne distance pour parler : un peu plus d'un mètre. Trop près, on recule d'un pas ; trop loin, on s'approche.
        const ecart = d - 1.15;
        if (q.pas2) petitPas(q, dt);
        else if (!q.assis && Math.abs(ecart) > (a.assis ? 0.6 : 0.3)) {
          // Recule d'un pas (ou s'approche) ; si un mur l'en empêche, un pas de côté.
          if (!avancer(q, (dx / d) * Math.sign(ecart), (dz / d) * Math.sign(ecart), 0.5, dt) && ecart < 0 && !a.pas2) ecarter(q, -dx / d, -dz / d, 0.6);
        }
        else { q.vx *= 0.5; q.vz *= 0.5; if (Math.abs(q.vx) + Math.abs(q.vz) < 0.02) q.vx = q.vz = 0; }
        // De temps en temps un rire, un clin d'œil.
        q.tMot -= dt;
        if (q.tMot <= 0) { q.tMot = hasard(3, 8); if (Math.random() < 0.45) q.f.mimique(Math.random() < 0.65 ? 1 : 4, now, 1200); }
      } else q.tParle = 0;
      if (q.tParle <= 0) q.avecQui = null;
      return dessiner(q, dt, now, corps, camera, etat);
    }
    if (q.chemin) {
      let cible = q.chemin[q.iChemin];
      let dx = cible[0] - q.x, dz = cible[1] - q.z, d = Math.hypot(dx, dz);
      if (d < 0.35) {
        q.iChemin += 1;
        q.dMeilleur = 1e9;
        if (q.iChemin >= q.chemin.length) { faireArrivee(q); return dessiner(q, dt, now, corps, camera, etat); }
        cible = q.chemin[q.iChemin];
        dx = cible[0] - q.x; dz = cible[1] - q.z; d = Math.hypot(dx, dz);
      }
      // Son allure : la sienne, ou celle de la scène (le télégraphiste court) ; plus vite sous la pluie, moins vite contre le vent.
      let vise = q.tache?.vit ?? q.vit;
      if (q.titube || q.tache?.titube) vise *= 0.8 + Math.sin(now * 0.0017 + q.phase) * 0.3;
      if (pluie > SEUIL_PLUIE && !q.voyage) vise *= 1.25;
      if (q.f.penche) vise *= 1 - 0.18 * Math.max(0, -(q.f.penche[0] * dx + q.f.penche[1] * dz) / (d || 1));
      let ux = dx / (d || 1), uz = dz / (d || 1);
      // On s'écarte de ceux qu'on croise, et du perso. Toujours du même côté : celui de droite.
      let px = 0, pz = 0;
      for (const o of toutes) {
        if (o === q || o.cache) continue;
        const ex = o.x - q.x, ez = o.z - q.z, dd = ex * ex + ez * ez;
        if (dd > 3.5) continue;
        const dl = Math.sqrt(dd) || 1;
        const devant = (ex * ux + ez * uz) / dl;
        if (devant < 0.2) continue;
        const f = (1 - dl / 1.87) * devant;
        px += -uz * f;
        pz += ux * f;
        if (dl < 0.8) vise *= 0.6;
        // Deux connaissances qui se croisent : on s'arrête un instant.
        if (dl < 1.7 && o.chemin && !q.dejaParle && !o.dejaParle && !q.voyage && !o.voyage && !q.tache?.vit && !o.tache?.vit && Math.random() < dt * REGLAGES_VIE.rencontres.v) {
          q.dejaParle = o.dejaParle = hasard(40, 90);
          parlerAvec(q, o, hasard(6, 14));
        }
      }
      // Un chien en travers : on l'enjambe pas, on le contourne.
      for (const c of autres().chiens || []) {
        const ex = c.c.x - q.x, ez = c.c.z - q.z, dl = Math.hypot(ex, ez);
        if (dl > 1.6 || dl < 0.01) continue;
        const devant = (ex * ux + ez * uz) / dl;
        if (devant < 0.2) continue;
        const f = (1 - dl / 1.6) * devant * 1.2;
        px += -uz * f;
        pz += ux * f;
      }
      const ex = corps.x - q.x, ez = corps.z - q.z, dl = Math.hypot(ex, ez);
      if (dl < 2.2 && !corps.abord) {
        const devant = (ex * ux + ez * uz) / (dl || 1);
        if (devant > 0) {
          const f = (1 - dl / 2.2) * 1.6;
          px += -uz * f;
          pz += ux * f;
          if (dl < 1) vise *= 0.3;
        }
      }
      // Une voiture vient : on s'en écarte, du côté où l'on est déjà.
      const v = voitureQuiVient(q);
      if (v) { px += v.nx * 2.2; pz += v.nz * 2.2; }
      ux += px; uz += pz;
      const l = Math.hypot(ux, uz) || 1;
      ux /= l; uz /= l;
      if (avancer(q, ux, uz, vise, dt)) q.bloque = Math.max(0, q.bloque - dt);
      else q.bloque += dt;
      // Il n'avance plus vers son prochain point (un mur, une voiture arrêtée, quelqu'un) : il cherche un autre chemin ; au bout de trois, il fait autre chose.
      if (d < q.dMeilleur - 0.05) { q.dMeilleur = d; q.tProgres = 0; } else q.tProgres += dt;
      if (q.bloque > 1.2 || q.tProgres > 2.5) {
        q.bloque = 0; q.tProgres = 0; q.dMeilleur = 1e9;
        q.essais += 1;
        if (q.essais > 3) { q.chemin = null; q.arrive = true; q.reste = Math.min(q.reste, hasard(2, 6)); if (q.tache?.quoi === "dedans" || q.tache?.quoi === "cacher") q.tache = { ...q.tache, quoi: "attendre" }; }
        else allerVers(q, q.viseX, q.viseZ);
      }
      if (q.vx || q.vz) { q.faceX = q.vx; q.faceZ = q.vz; }
      // Celui qui court porter un télégramme, le crieur : ils le disent en chemin.
      if (q.tache?.crie) direScene(q, dt, now, corps, q.tache.crie);
      reagir(q, dt, now, corps);
    } else if (q.cherche) {
      q.vx = q.vz = 0;
    } else if (q.arrive && q.tache) {
      // Sur place : ce qu'il fait là.
      q.reste -= dt;
      const quoi = q.tache.quoi;
      if (q.pas2) petitPas(q, dt);
      else { q.vx = q.vz = 0; }
      if (quoi === "dormir") {
        // Assis par terre dans son coin, il ronfle : la bulle au nez, des Z.
        q.tMot -= dt;
        if (q.tMot <= 0) { q.tMot = 30; q.f.mimique(9, now, 3.6e6); }
      } else if (quoi === "geste") {
        // Une scène (directeur.js) : il fait ce qu'il est venu faire, tourné vers son ouvrage ; ce qu'il a en main bouge dans le dessin (tenues.js). Il en dit un mot de temps en temps.
        const v = viseScene(q.tache);
        if (v && !q.pas2) { q.faceX = v[0] - q.x; q.faceZ = v[1] - q.z; }
        direScene(q, dt, now, corps, q.tache.dire);
      } else if (q.assis || q.adosse) {
        if (!q.salue) { q.faceX = q.place ? q.place.fx : q.faceX; q.faceZ = q.place ? q.place.fz : q.faceZ; }
        // Deux voisins de banc se mettent à parler.
        if (q.place && !q.dejaParle && Math.random() < dt * 0.05) {
          const o = toutes.find((o) => o !== q && o.assis && !o.cache && !o.tParle && Math.hypot(o.x - q.x, o.z - q.z) < 1.6);
          if (o) { q.dejaParle = o.dejaParle = hasard(40, 80); parlerAvec(q, o, hasard(8, 18)); }
        }
      } else if (quoi === "balayer" && !q.pas2) {
        // Le balai va et vient le long du trottoir ; le corps suit, à petits pas. La vitesse est la vraie dérivée du mouvement : les pieds ne glissent pas.
        // Lentement (moins de vingt centimètres par seconde) : le dessin ne se retourne pas à chaque aller et retour.
        if (q.axeBalai) {
          q.tBalai += dt;
          const w = 0.45, a = 0.34, s = -a * Math.sin(w * q.tBalai), v = -a * w * Math.cos(w * q.tBalai);
          q.x = q.ax + q.axeBalai[0] * s; q.z = q.az + q.axeBalai[1] * s;
          q.vx = q.axeBalai[0] * v; q.vz = q.axeBalai[1] * v;
        }
      } else if (quoi === "travailler") {
        // Il va et vient autour de son travail, avec des temps d'arrêt.
        q.vaEt = (q.vaEt ?? 0) - dt;
        if (q.vaEt <= 0 && !q.pas2) {
          q.vaEt = hasard(4, 12);
          const c = chercheur.proche(q.ax + hasard(-3.2, 3.2), q.az + hasard(-3.2, 3.2));
          // Pas là où un autre travaille déjà : deux maçons ne se marchent pas dessus.
          if (c >= 0 && Math.random() < 0.8) { const [x, z] = centreDe(c); if (chercheur.voit(q.x, q.z, x, z) && toutes.every((o) => o === q || o.cache || (Math.hypot(o.x - x, o.z - z) > 1.2 && (!o.pas2 || Math.hypot(o.pas2.x - x, o.pas2.z - z) > 1.2)))) q.pas2 = { x, z, v: q.vit * 0.75 }; }
        }
      } else if (quoi === "parler" && !q.dejaParle) {
        // Il y a quelqu'un d'autre ici ? On se parle.
        for (const o of toutes) {
          if (o === q || o.cache || o.tParle > 0 || o.chemin || o.seuil || o.voyage) continue;
          const dd = (o.x - q.x) ** 2 + (o.z - q.z) ** 2;
          if (dd < 9) { q.dejaParle = o.dejaParle = hasard(30, 70); parlerAvec(q, o, Math.min(q.reste, hasard(10, 24))); break; }
        }
      } else if (quoi === "ronde" && q.reste > 0) {
        // Il regarde autour de lui.
        const a = now * 0.0006 + q.phase;
        q.faceX = Math.cos(a);
        q.faceZ = Math.sin(a);
      } else if (!q.pas2) {
        /* Il attend : il regarde passer les gens, la rue, puis de l'autre côté. Des yeux d'abord (f.oeil, les pupilles du dessin) ; le corps ne suit que de loin
           en loin (REGLAGES_VIE.corpsTourne). Se tourner, pour un dessin plat, c'est basculer tout entier d'un bord à l'autre : avant, celui qui attendait le
           faisait toutes les trois à neuf secondes, et toute la rue clignotait. */
        q.tRegard -= dt;
        if (q.tRegard <= 0) {
          const R = REGLAGES_VIE;
          q.tRegard = hasard(0.6, 1.4) * (60 / Math.max(0.5, R.coupsDOeil.v));
          const o = toutes.find((o) => o !== q && !o.cache && o.chemin && Math.hypot(o.x - q.x, o.z - q.z) < 12);
          let vx, vz;
          if (o && Math.random() < 0.6) { vx = o.x - q.x; vz = o.z - q.z; }
          else { const r = versLaRue(q.x, q.z), a = hasard(-1.3, 1.3), c = Math.cos(a), s = Math.sin(a); vx = r[0] * c - r[1] * s; vz = r[0] * s + r[1] * c; }
          if (Math.random() < R.corpsTourne.v) { q.faceX = vx; q.faceZ = vz; q.tOeil = 0; }
          else { q.oeilVise = [q.x + vx, q.z + vz]; q.tOeil = hasard(1.5, 3.5); }
        }
      }
      q.tache?.pendant?.(q, dt, now);
      reagir(q, dt, now, corps);
      // Une voiture vient droit sur lui : il se range. Assis ou adossé, il ne se lève que pour celle qui s'est arrêtée devant lui et attend de passer.
      const v = q.pas2 ? null : voitureQuiVient(q);
      if (v && (!(q.assis || q.adosse) || v.a.presse)) { lacherPlace(q); ecarter(q, v.nx, v.nz, 2.4); }
      else if (!q.pas2 && !q.assis && !q.adosse) {
        // Deux personnes debout au même endroit : la seconde fait un pas de côté.
        for (const o of toutes) {
          if (o === q || o.cache || o.assis) continue;
          const ex = q.x - o.x, ez = q.z - o.z, dd = Math.hypot(ex, ez);
          if (dd < 0.55 && toutes.indexOf(o) < toutes.indexOf(q)) { ecarter(q, dd > 0.01 ? ex / dd : 1, dd > 0.01 ? ez / dd : 0, 0.7); break; }
        }
      }
      // Fin de la tâche, ou sa journée change : il se lève et passe à autre chose. Quand l'heure change, pas tous à la même seconde.
      const b = blocDe(q, heure);
      const change = b && b !== q.bloc && !q.programme;
      if (change && q.retard <= 0) q.retard = hasard(1, 60);
      if (q.retard > 0) { q.retard -= dt; if (q.retard <= 0) q.reste = 0; }
      if (q.reste <= 0 && !q.pas2 && !q.salue) {
        if (q.voyage) q.reste = 5;
        else if (q.place) {
          // Se lever : un pas pour quitter le banc ou le poteau, puis la suite.
          const p = q.place;
          lacherPlace(q);
          q.pas2 = { x: p.debout[0], z: p.debout[1], libre: true, v: 0.7, puis: () => nouvelleTache(q) };
        } else nouvelleTache(q);
      }
    } else nouvelleTache(q);
    if (q.dejaParle) { q.dejaParle -= dt; if (q.dejaParle <= 0) q.dejaParle = 0; }
    dessiner(q, dt, now, corps, camera, etat);
  }
  /* Ce qu'il fait quand le perso passe : la plupart continuent ce qu'ils font ; certains le suivent des yeux, quelques-uns se tournent vers lui
     un moment (perso.js, regardPassant). Celui qui marche le salue parfois de la main s'il vient vers lui ; celui qui se tourne aussi. Et l'on
     lui laisse la place s'il vient dessus. */
  const OCCUPE = new Set(["dormir", "balayer", "travailler", "ronde", "geste", "courir"]);
  function reagir(q, dt, now, corps) {
    if (corps.abord) { q.f.oeil = null; return; }
    const ex = corps.x - q.x, ez = corps.z - q.z, d = Math.hypot(ex, ez), memeEtage = Math.abs(corps.y - q.y) < 1.5;
    const occupe = Boolean(q.chemin || q.pas2 || q.seuil || q.tParle > 0) || OCCUPE.has(q.tache?.quoi);
    const r = (q.regardP ||= { garde: null });
    const regard = memeEtage ? regardPassant(r, ex, ez, d, q.faceX, q.faceZ, occupe, dt) : regardPassant(r, 0, 0, 1e9, 0, 0, true, dt);
    if (d < 4 && memeEtage && !q.vuJoueur) {
      q.vuJoueur = true;
      if (q.saluePlus <= 0 && !q.tParle && q.tache?.quoi !== "dormir" && Math.random() < 0.55 && q.chemin && ex * q.vx + ez * q.vz > 0) { q.salue = 1.8; q.saluePlus = hasard(60, 150); q.f.geste("wave", now, 1800); }
      // Ceux qui ont leurs répliques du 2D en lâchent une, pas à chaque passage ; sans forcément se tourner.
      const dit = PAROLES[q.nom]?.rue;
      if (dit && !q.tParle && q.tache?.quoi !== "dormir" && (q.tDire ?? 0) < now && Math.random() < 0.7) {
        q.tDire = now + hasard(20, 45) * 1000;
        q.nDire = ((q.nDire ?? Math.floor(Math.random() * dit.length)) + 1) % dit.length;
        q.f.dire(dit[q.nDire], now, 2800);
      }
    } else if (d > 5.5) q.vuJoueur = false;
    if (q.salue > 0) { q.salue -= dt; if (q.salue <= 0) q.salue = 0; }
    // Il se tourne : on garde ce qu'il regardait, il y revient ensuite. Celui qui se tourne salue parfois.
    if (regard === 2 && !q.chemin) {
      if (!r.garde) {
        r.garde = [q.faceX, q.faceZ];
        if (q.saluePlus <= 0 && Math.random() < 0.4) { q.salue = 1.8; q.saluePlus = hasard(60, 150); q.f.geste("wave", now, 1800); }
      }
      q.faceX = ex; q.faceZ = ez;
    } else if (r.garde) {
      if (!q.chemin && !q.pas2) [q.faceX, q.faceZ] = r.garde;
      r.garde = null;
    }
    // Les yeux : le perso qui passe, sinon ce qu'il guettait de lui-même (le train qui entre, celui qui passe dans la rue).
    if (q.tOeil > 0) q.tOeil -= dt;
    q.f.oeil = regard === 1 ? [corps.x, corps.z] : q.tOeil > 0 ? q.oeilVise : null;
    if (q.chemin || !memeEtage || q.tache?.quoi === "dormir") return;
    // Trop près : il lui laisse la place, d'un pas en arrière ou de côté.
    if (d < 0.8 && !q.assis && !q.pas2) { lacherPlace(q); ecarter(q, -ex / (d || 1), -ez / (d || 1)); }
  }
  // Sortir d'un bâtiment : il apparaît sur le seuil, dans l'encadrement de la porte, et fait un pas dehors.
  function sortirDe(q, e, puis) {
    q.cache = false;
    q.f.montrer(true);
    q.retard = 0;
    if (e) {
      q.x = e.e.x + e.e.nx * 0.3; q.z = e.e.z + e.e.nz * 0.3;
      q.y = hauteurEn(...e.devant);
      passerSeuil(q, e.devant, false, q.y, puis);
    } else {
      q.y = hauteurEn(q.x, q.z);
      passerSeuil(q, [q.x, q.z], false, q.y, puis);
    }
  }
  function dessiner(q, dt, now, corps, camera, etat) {
    const yv = q.seuil ? q.seuil.y : q.assis && q.place ? q.place.y : hauteurEn(q.x, q.z);
    // Les marches se montent, elles ne se téléportent pas : le corps rejoint doucement la hauteur du sol.
    q.y += (yv - q.y) * Math.min(1, dt * 11);
    const vu = (q.x - corps.x) ** 2 + (q.z - corps.z) ** 2 < 6400;
    const f = q.f;
    f.fondu = q.fondu;
    f.assis = q.assis;
    f.appui = q.adosse && q.place ? q.place.poteau : null;
    f.solY = q.assis && q.place ? q.place.sol : null;
    f.dossier = q.assis && q.place ? q.place.dossier || null : null;
    f.lanterne = Boolean(q.lanterne || q.tache?.lanterne) && etat.lampes >= 0.05;
    // Ce qu'il a en main : ce que dit sa tâche (une scène), ou le balai de celui qui balaie.
    const t = q.tache, o = q.cache ? null : t?.objet ? (typeof t.objet === "function" ? t.objet(q) : t.objet) : t?.quoi === "balayer" && q.arrive && !q.chemin ? "balai" : null;
    f.objet = o || null;
    // Le vent : au-delà de la brise, il s'y penche (perso.js), d'autant plus qu'il souffle fort là où il est.
    const vent = VENT.fond > 0.45 && !q.assis && !q.adosse ? Math.min(1, Math.max(0, (forceEn(q.x, q.z) - 0.5) / 0.55)) : 0;
    f.penche = vent > 0.1 ? [VENT.x * vent, VENT.z * vent] : null;
    f.maj(q.x, q.y, q.z, q.vx, q.vz, camera, now, dt, etat.teinte, vu, q.faceX, q.faceZ);
  }
  // Son emprise pour le perso : un hexagone de 22 cm de rayon, seulement s'il est là, entier, et près du perso.
  function poserSolide(q, corps) {
    const s = q.solide;
    if (q.cache || q.fondu < 0.6 || corps.abord || Math.abs(q.x - corps.x) > 10 || Math.abs(q.z - corps.z) > 10) { s.minX = s.maxX = 1e9; return; }
    const r = 0.22;
    for (let k = 0; k < 6; k += 1) { s.poly[k][0] = q.x + Math.cos((k * Math.PI) / 3) * r; s.poly[k][1] = q.z + Math.sin((k * Math.PI) / 3) * r; }
    s.minX = q.x - r; s.maxX = q.x + r; s.minZ = q.z - r; s.maxZ = q.z + r;
    s.y0 = q.y - 0.1; s.y1 = q.y + 1.8;
  }
  /* Le train à quai, de même : l'emprise de la rame (la caisse, ses marchepieds, et une marge pour le dessin du passant) compte dans D
     tant qu'il est là. Personne ne longe la voie à le frôler ni ne coupe entre deux voitures ; on attend qu'il soit parti pour traverser. */
  const EMPRISE_TRAIN = 1.95;
  let train0 = null;
  function majTrain() {
    const { train } = autres();
    if (!carte || !train?.rame) return;
    const aQuai = train.present && train.etat === "arret";
    if (aQuai && !train0) {
      const cases = [];
      for (const w of train.rame.vehicules) {
        const p = w.g.position, dem = (w.longueur || 14) / 2 + 0.3;
        const r = dem + EMPRISE_TRAIN;
        for (let j = versJ(p.z - r); j <= versJ(p.z + r); j += 1) for (let i = versI(p.x - r); i <= versI(p.x + r); i += 1) {
          if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
          const c = idc(i, j), [x, z] = centreDe(c), dx = x - p.x, dz = z - p.z;
          if (Math.abs(dx * w.dirX + dz * w.dirZ) < dem && Math.abs(dz * w.dirX - dx * w.dirZ) < EMPRISE_TRAIN) { carte.D[c] += 1; cases.push(c); }
        }
      }
      train0 = cases;
    } else if (!aQuai && train0) {
      for (const c of train0) carte.D[c] -= 1;
      train0 = null;
    }
  }
  // Une voiture à l'arrêt arrête aussi les gens : ses cases comptent dans D tant qu'elle ne repart pas.
  const garees = new Map();
  function majVoitures() {
    majTrain();
    const { coche, charretier } = autres();
    for (const a of [coche, charretier]) {
      const arretee = a.attend <= 0 && a.v < 0.05 && a.solide.minX < 1e8;
      const deja = garees.get(a);
      if (arretee && !deja) {
        const cases = [], poly = a.solide.poly;
        for (let j = versJ(a.solide.minZ); j <= versJ(a.solide.maxZ); j += 1) for (let i = versI(a.solide.minX); i <= versI(a.solide.maxX); i += 1) {
          if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
          const x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL;
          if (dedansP(poly, x, z) || bordP(poly, x, z) < 0.3) { const c = idc(i, j); carte.D[c] += 1; cases.push(c); }
        }
        garees.set(a, cases);
      } else if (!arretee && deja) {
        for (const c of deja) carte.D[c] -= 1;
        garees.delete(a);
      }
    }
  }
  /* Les accessoires des scènes (directeur.js) arrêtent les gens comme une voiture garée : la carriole du colporteur posée au bord de la rue, le damier
     entre les deux joueurs, la roue couchée devant la forge. Ils n'étaient pas dans la carte des chemins : les passants les traversaient.
     bloquer(cle, poly, marge) : ses cases comptent dans D (poly null : on les rend) ; ceux dont le chemin y passe en cherchent un autre. Une case libre
     se marche jusqu'à son bord : avec des cases de 50 cm, il faut une marge d'un demi-mètre pour que le dessin du passant ne mange pas l'objet. */
  const bloques = new Map();
  function bloquer(cle, poly, marge = 0.3) {
    const deja = bloques.get(cle);
    if (deja) { for (const c of deja) carte.D[c] -= 1; bloques.delete(cle); }
    if (!poly || !carte) return;
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]), cases = [];
    for (let j = versJ(Math.min(...zs) - marge); j <= versJ(Math.max(...zs) + marge); j += 1) for (let i = versI(Math.min(...xs) - marge); i <= versI(Math.max(...xs) + marge); i += 1) {
      if (i < 0 || j < 0 || i >= NX || j >= NZ) continue;
      const x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL;
      if (dedansP(poly, x, z) || bordP(poly, x, z) < marge) { const c = idc(i, j); carte.D[c] += 1; cases.push(c); }
    }
    bloques.set(cle, cases);
    const ici = new Set(cases);
    for (const q of toutes) {
      if (!q.chemin || q.cache) continue;
      // Son chemin d'ici au bout : un point tous les vingt-cinq centimètres.
      let ax = q.x, az = q.z, coupe = false;
      for (let k = q.iChemin; k < q.chemin.length && !coupe; k += 1) {
        const [bx, bz] = q.chemin[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25);
        for (let u = 1; u <= n && !coupe; u += 1) coupe = ici.has(cellule(ax + ((bx - ax) * u) / n, az + ((bz - az) * u) / n));
        ax = bx; az = bz;
      }
      if (coupe) allerVers(q, q.viseX, q.viseZ);
    }
  }
  /* Où descend un voyageur : au bout d'une voiture, côté quai, sur une case d'où l'on peut aller en ville. Chacun la sienne.
     Il apparaît au pied du marchepied, sur le quai, et s'en écarte : il ne naît pas sur la marche, collé à la caisse (1,36 m de l'axe),
     où, vu le long du train, sa tête sortait d'entre deux voitures comme s'il était dans le train. */
  const PIED_MARCHE = 2.05, PIED_QUAI = 2.9;
  function descenteTrain(q, train, but) {
    const essais = [];
    for (const w of train.rame.vehicules) if (w.type === "voiture") for (const s of [1, -1]) essais.push([w, s]);
    const k0 = q.g % essais.length;
    for (let k = 0; k < essais.length; k += 1) {
      const [w, s] = essais[(k0 + k) % essais.length];
      const p = w.g.position, dem = (w.longueur || 14) / 2 - 0.7;
      // Le quai est à l'est de la voie.
      let nx = -w.dirZ, nz = w.dirX;
      if (nx < 0) { nx = -nx; nz = -nz; }
      const px = p.x + w.dirX * dem * s, pz = p.z + w.dirZ * dem * s;
      const c = chercheur.proche(px + nx * PIED_QUAI, pz + nz * PIED_QUAI);
      if (c < 0) continue;
      const [cx, cz] = centreDe(c);
      if (Math.hypot(cx - px - nx * PIED_QUAI, cz - pz - nz * PIED_QUAI) > 1.6) continue;
      // La case trouvée ne doit pas être plus près de la voie que le pied du marchepied.
      if ((cx - p.x) * nx + (cz - p.z) * nz < PIED_MARCHE + 0.3) continue;
      if (toutes.some((o) => o !== q && !o.cache && Math.hypot(o.x - cx, o.z - cz) < 1)) continue;
      const ch = chercheur.trouve(cx, cz, but[0], but[1]);
      if (ch) return { porte: [px + nx * PIED_MARCHE, pz + nz * PIED_MARCHE], pied: [cx, cz], ch };
    }
    return null;
  }
  // La portière la plus proche du train, pour y monter : on s'efface au pied du marchepied, sur le quai, pas contre la caisse.
  function portiereTrain(q, train) {
    let mieux = null, md = 1e9;
    for (const w of train.rame.vehicules) {
      if (w.type !== "voiture") continue;
      let nx = -w.dirZ, nz = w.dirX;
      if (nx < 0) { nx = -nx; nz = -nz; }
      for (const s of [1, -1]) {
        const dem = (w.longueur || 14) / 2 - 0.7, x = w.g.position.x + w.dirX * dem * s + nx * PIED_MARCHE, z = w.g.position.z + w.dirZ * dem * s + nz * PIED_MARCHE, d = Math.hypot(x - q.x, z - q.z);
        if (d < md) { md = d; mieux = [x, z]; }
      }
    }
    return md < 12 ? mieux : null;
  }
  // Le train à quai, la diligence arrêtée, le chariot à décharger : ceux que ça concerne réagissent.
  let aQuaiAvant = false, pluieAvant = 0;
  function majEvenements(dt, corps) {
    const { train, coche, charretier } = autres();
    const aQuai = train.etat === "arret" && train.cible === 0;
    /* Le train entre en gare : ceux qui sont dehors, pas trop loin, lèvent les yeux vers lui ; quelques-uns se tournent. Ceux qui marchent, qui parlent, qui dorment, non. */
    if (aQuai && !aQuaiAvant && train.rame) {
      const loco = train.rame.vehicules[0].g.position;
      for (const q of toutes) {
        if (q.cache || q.voyage || q.chemin || q.seuil || q.tParle > 0 || q.tache?.quoi === "dormir" || Math.hypot(q.x - loco.x, q.z - loco.z) > 95 || Math.random() > 0.65) continue;
        q.oeilVise = [loco.x, loco.z];
        q.tOeil = hasard(3, 7);
        if (!q.assis && !q.adosse && Math.random() < REGLAGES_VIE.corpsTourne.v * 2) { q.faceX = loco.x - q.x; q.faceZ = loco.z - q.z; }
      }
    }
    aQuaiAvant = aQuai;
    // La pluie commence : ceux qui sont dehors, à découvert, vont s'abriter (nouvelleTache leur trouve un auvent), en pressant le pas.
    if (pluie > SEUIL_PLUIE && pluieAvant <= SEUIL_PLUIE) {
      for (const q of toutes) {
        if (q.cache || q.voyage || q.programme || q.seuil || !q.tache || abrite(q.tache)) continue;
        if (q.chemin || q.cherche) nouvelleTache(q);
        else { q.reste = Math.min(q.reste, hasard(0.3, 4)); q.retard = 0; }
      }
    }
    pluieAvant = pluie;
    for (const q of toutes) {
      if (q.voyage || q.cache || q.seuil || q.programme) continue;
      if (q.role === "gare" && aQuai && !q.surQuai) {
        q.surQuai = true;
        nouvelleTache(q, T("quai2", "attendre", 30, 60));
      }
      if (q.role === "gare" && !aQuai) q.surQuai = false;
      if (q.role === "commis" && charretier.pause > 0 && !q.decharge && dansHeure(heure, 8, 19)) {
        q.decharge = true;
        nouvelleTache(q, T("chariot", "attendre", charretier.pause, charretier.pause + 2));
      }
      if (q.role === "commis" && charretier.pause <= 0) q.decharge = false;
    }
    // Les voyageurs.
    for (const q of voyageurs) {
      if (q.voyage === "absent") {
        q.delai = (q.delai ?? hasard(0, 8)) - dt;
        const ok = q.role === "coche" ? coche.pause > 0 && coche.pause < 66 : aQuai && train.attend > 20;
        if (!ok || q.delai > 0 || !dansHeure(heure, 6, 22)) continue;
        q.delai = hasard(1, 6);
        const but = LIEUX[q.vers].p;
        let d = null;
        if (q.role === "coche") {
          // Il descend du marchepied, sur le flanc de la voiture : du côté où il va (la diligence se range le long de l'hôtel).
          const g = coche.g, sx = Math.sin(g.rotation.y), sz = Math.cos(g.rotation.y);
          const sien = sx * (but[0] - g.position.x) + sz * (but[1] - g.position.z) >= 0 ? 1 : -1;
          for (const s of [sien, -sien]) {
            const c = chercheur.proche(g.position.x + sx * 1.6 * s, g.position.z + sz * 1.6 * s);
            if (c < 0) continue;
            const pied = centreDe(c), ch = chercheur.trouve(pied[0], pied[1], but[0], but[1]);
            if (ch) { d = { porte: [g.position.x + sx * 1.15 * s, g.position.z + sz * 1.15 * s], pied, ch }; break; }
          }
        } else d = descenteTrain(q, train, but);
        if (!d) continue;
        q.cache = false;
        q.f.montrer(true);
        q.x = d.porte[0]; q.z = d.porte[1];
        q.y = hauteurEn(...d.pied);
        q.voyage = "arrive";
        q.tache = T(q.vers, "dedans", 90, 180);
        q.entree = entreeDe(q.tache);
        q.reste = hasard(90, 180);
        q.arrive = false;
        // Il pose le pied sur le quai, puis prend son chemin.
        passerSeuil(q, d.pied, false, q.y, () => { q.chemin = d.ch; q.iChemin = 0; q.dMeilleur = 1e9; q.essais = 0; });
      } else if (q.voyage === "arrive") {
        if (q.cache) {
          q.reste -= dt;
          if (q.reste <= 0) {
            // Il ressort et va attendre son train, ou sa diligence.
            sortirDe(q, q.entree, () => {
              q.voyage = "repart";
              const lieu = q.role === "coche" ? "rueDili" : ["quai1", "quai2", "quai3"][q.g % 3];
              q.tache = T(lieu, "attendre", 400, 500);
              q.arrive = false;
              q.reste = 450;
              // Un banc de la gare, s'il y en a un de libre.
              const p = placeLibre(sieges, LIEUX[lieu].p, 12);
              if (p) { p.pris = q; q.place = p; allerVers(q, ...p.debout); } else allerVers(q, LIEUX[lieu].p[0] + hasard(-1, 1), LIEUX[lieu].p[1] + hasard(-1, 1));
            });
          }
        } else if (!q.chemin && !q.cherche && !q.seuil && q.arrive && q.tache?.quoi !== "dedans") {
          // Il n'a pas trouvé son chemin : il rentre à la gare, et l'on n'en parle plus.
          passerSeuil(q, [q.x, q.z], true, q.y, () => { entrerDans(q, 0); q.voyage = "absent"; q.delai = hasard(60, 160); });
        }
      } else if (q.voyage === "repart" && !q.cache && !q.seuil && !q.pas2) {
        // Le train est là, depuis un moment : il se lève, et monte par la portière la plus proche.
        const ok = q.role === "coche" ? coche.pause > 0 && coche.pause < 25 : aQuai && train.attend < 22;
        if (ok && q.arrive && q.place) {
          const p = q.place;
          lacherPlace(q);
          q.pas2 = { x: p.debout[0], z: p.debout[1], libre: true, v: 0.7 };
        } else if (ok && q.arrive) {
          let vers = [q.x, q.z];
          if (q.role === "coche") { const g = coche.g, sx = Math.sin(g.rotation.y), sz = Math.cos(g.rotation.y), s = (q.x - g.position.x) * sx + (q.z - g.position.z) * sz > 0 ? 1 : -1; vers = [g.position.x + sx * 1.15 * s, g.position.z + sz * 1.15 * s]; }
          else vers = portiereTrain(q, train) || vers;
          lacherPlace(q);
          passerSeuil(q, vers, true, q.y, () => { entrerDans(q, 0); q.voyage = "absent"; q.delai = hasard(30, 120); });
        }
      }
    }
  }

  let horloge = 0;
  return {
    liste: toutes,
    get carte() { return carte; },
    /* Pour le directeur des scènes (directeur.js). donner : une suite de tâches à jouer (T), puis fin(q) ; annuler : il s'arrête là (la pluie, une scène qui n'a plus de sens).
       disponible : il peut jouer une scène (ni en voyage, ni déjà pris, ni en train de passer une porte ; chezSoi : même s'il est rentré pour la nuit). */
    T, LIEUX, ABRIS,
    get heure() { return heure; },
    get pluie() { return pluie; },
    get sieges() { return sieges; },
    trouver: (nom) => toutes.find((q) => q.nom === nom) || null,
    disponible(q, chezSoi = false) {
      if (!q || q.voyage || q.programme || q.seuil || q.tParle > 0 || q.tache?.quoi === "dormir" || q.tache?.dort) return false;
      if (q.occasionnel || chezSoi) return true;
      const b = blocDe(q, heure);
      return !(b && b[2].length === 1 && (b[2][0].quoi === "cacher" || b[2][0].quoi === "dedans") && b[2][0].a >= 200);
    },
    donner(q, taches, fin) {
      q.programme = taches.slice();
      q.finProgramme = fin;
      q.retard = 0;
      // Il est dedans : il sortira par sa porte. Il passe une porte : on le prend de l'autre côté. Il marche, attend, est assis : il y va maintenant (en se levant d'abord).
      if (q.cache || q.seuil) { q.reste = 0; return; }
      if (q.chemin || q.cherche || !q.arrive) { nouvelleTache(q); return; }
      q.reste = 0;
    },
    annuler(q) {
      if (!q.programme) return;
      q.programme.length = 0;
      if (q.chemin || q.cherche) nouvelleTache(q);
      else if (!q.cache && !q.seuil) q.reste = Math.min(q.reste, 0.5);
    },
    distanceA: (q, x, z) => Math.hypot(q.x - x, q.z - z),
    trouve: (ax, az, bx, bz) => chercheur?.trouve(ax, az, bx, bz),
    bloquer,
    // Pour les bêtes : une ligne droite libre ? une case libre ?
    voit: (ax, az, bx, bz) => (chercheur ? chercheur.voit(ax, az, bx, bz) : true),
    libre: (x, z) => (carte ? libre(cellule(x, z)) : true),
    get pret() { return pret; },
    // Les lanternes qu'ils portent.
    lampes(etat) {
      const l = [];
      if (etat.lampes < 0.05) return l;
      for (const q of toutes) if ((q.lanterne || q.tache?.lanterne) && !q.cache) l.push({ x: q.x + 0.3, y: q.y + 0.85, z: q.z + 0.1, r: 7, c: [1, 0.66, 0.34], i: 3.4 * etat.lampes * q.fondu, phase: 2 });
      return l;
    },
    maj(dt, now, corps, camera, etat) {
      tour += 1;
      horloge = now;
      if (etat.heure !== undefined) heure = etat.heure;
      pluie = etat.pluie ?? 0;
      if (!pret) demarrer();
      majVoitures();
      // Au plus un chemin calculé par image, et pas à chaque image.
      if (file.length && tour % 2 === 0) {
        const q = file.shift();
        const p = chercheur.trouve(q.x, q.z, q.viseX, q.viseZ);
        q.cherche = false;
        q.dMeilleur = 1e9; q.tProgres = 0; q.bloque = 0;
        if (p && p.length) { q.chemin = p; q.iChemin = 0; } else {
          // Pas de chemin : il reste là un moment, puis fait autre chose (et n'entre pas par une porte qu'il n'atteint pas).
          q.chemin = null; q.arrive = true; q.reste = Math.min(q.reste, hasard(3, 8));
          if (q.tache && (q.tache.quoi === "dedans" || q.tache.quoi === "cacher")) q.tache = { ...q.tache, quoi: "attendre" };
          lacherPlace(q);
        }
      }
      majEvenements(dt, corps);
      for (const q of toutes) {
        if (!(q.voyage && q.cache)) majPersonne(q, dt, now, corps, camera, etat);
        poserSolide(q, corps);
      }
    },
  };
}
