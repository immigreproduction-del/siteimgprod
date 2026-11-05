/* Armadillo en 3D — les gens. Pas du RDR2, mais une ville qui tient debout : chacun a un métier et un emploi du temps, va d'un endroit à un autre par des chemins qui existent (les marches, pas à travers la rambarde),
   entre dans les bâtiments et en ressort, s'arrête pour parler, s'écarte quand on passe. Le chef de gare sort quand le train arrive, des voyageurs en descendent, le commis décharge le chariot. La nuit, on rentre ; le shérif fait sa ronde, sa lanterne à la main. */
import * as P from "./plan.js";
import { creerFigurant } from "./perso.js";
import { PIECES, devantLaPorte } from "./interieurs-plan.js";

const M = P.versMonde;

// ---------------------------------------------------------------------------------------- la carte des chemins : une grille de cinquante centimètres, tirée des prismes eux-mêmes
const CELL = 0.5, X0 = -96, Z0 = -66, NX = 384, NZ = 264;
const idc = (i, j) => i + j * NX;
const versI = (x) => Math.floor((x - X0) / CELL), versJ = (z) => Math.floor((z - Z0) / CELL);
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
export function batirCarte(solides) {
  const H = new Float32Array(NX * NZ), B = new Uint8Array(NX * NZ), base = new Float32Array(NX * NZ);
  const rel = solides.relief || (() => 0);
  for (let j = 0; j < NZ; j += 1) for (let i = 0; i < NX; i += 1) { base[idc(i, j)] = H[idc(i, j)] = rel(X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL); }
  const R = 0.34;
  for (const s of solides) {
    if (!s.poly || s.nom === "attelage" || s.nom === "train") continue;
    const xs = s.poly.map((p) => p[0]), zs = s.poly.map((p) => p[1]);
    const i0 = Math.max(0, versI(Math.min(...xs) - R)), i1 = Math.min(NX - 1, versI(Math.max(...xs) + R)), j0 = Math.max(0, versJ(Math.min(...zs) - R)), j1 = Math.min(NZ - 1, versJ(Math.max(...zs) + R));
    if (i0 > i1 || j0 > j1) continue;
    const yc = rel((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2);
    if (s.y0 > yc + 2.2) continue;
    const plancher = s.y1 <= yc + 1.3;
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) {
      const x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL, c = idc(i, j);
      if (plancher) { if (dedansP(s.poly, x, z) && s.y1 > H[c]) H[c] = s.y1; }
      else if (dedansP(s.poly, x, z) || bordP(s.poly, x, z) < R) B[c] = 1;
    }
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
  return { H, B, C };
}
class Chercheur {
  constructor(carte) {
    this.c = carte;
    const n = NX * NZ;
    this.g = new Float32Array(n);
    this.de = new Int32Array(n);
    this.tag = new Uint32Array(n);
    this.tour = 0;
    this.tas = [];
  }
  passe(a, b) { const { B, H } = this.c; return !B[b] && Math.abs(H[a] - H[b]) <= MARCHE_MAX; }
  // La case libre la plus proche d'un point.
  proche(x, z) {
    const { B } = this.c;
    const i0 = versI(x), j0 = versJ(z);
    for (let r = 0; r < 24; r += 1) {
      let mieux = -1, md = 1e9;
      for (let j = j0 - r; j <= j0 + r; j += 1) for (let i = i0 - r; i <= i0 + r; i += 1) {
        if (i < 1 || j < 1 || i >= NX - 1 || j >= NZ - 1) continue;
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r) continue;
        const c = idc(i, j);
        if (B[c]) continue;
        const d = (i - i0) ** 2 + (j - j0) ** 2;
        if (d < md) { md = d; mieux = c; }
      }
      if (mieux >= 0) return mieux;
    }
    return -1;
  }
  // A* : renvoie une liste de points, ou null.
  trouve(ax, az, bx, bz) {
    const dep = this.proche(ax, az), arr = this.proche(bx, bz);
    if (dep < 0 || arr < 0) return null;
    this.tour += 1;
    const { g, de, tag, tour, tas } = this;
    const { C } = this.c;
    tas.length = 0;
    const ib = arr % NX, jb = Math.floor(arr / NX);
    const h = (c) => { const i = c % NX, j = Math.floor(c / NX), dx = Math.abs(i - ib), dz = Math.abs(j - jb); return (dx + dz + (1.414 - 2) * Math.min(dx, dz)) * 0.84; };
    const pousse = (c, f) => {
      tas.push([f, c]);
      let k = tas.length - 1;
      while (k > 0) { const m = (k - 1) >> 1; if (tas[m][0] <= tas[k][0]) break; [tas[m], tas[k]] = [tas[k], tas[m]]; k = m; }
    };
    const prend = () => {
      const t = tas[0], l = tas.pop();
      if (tas.length) {
        tas[0] = l;
        let k = 0;
        for (;;) {
          const a = 2 * k + 1, b = a + 1;
          let m = k;
          if (a < tas.length && tas[a][0] < tas[m][0]) m = a;
          if (b < tas.length && tas[b][0] < tas[m][0]) m = b;
          if (m === k) break;
          [tas[m], tas[k]] = [tas[k], tas[m]];
          k = m;
        }
      }
      return t[1];
    };
    g[dep] = 0; de[dep] = -1; tag[dep] = tour;
    pousse(dep, h(dep));
    let n = 0, ok = false;
    const VOIS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (tas.length && n < 60000) {
      const c = prend();
      n += 1;
      if (c === arr) { ok = true; break; }
      const i = c % NX, j = Math.floor(c / NX);
      for (const [di, dj, k] of VOIS) {
        const ni = i + di, nj = j + dj;
        if (ni < 1 || nj < 1 || ni >= NX - 1 || nj >= NZ - 1) continue;
        const v = idc(ni, nj);
        if (!this.passe(c, v)) continue;
        if (k > 1 && (!this.passe(c, idc(ni, j)) || !this.passe(c, idc(i, nj)))) continue;
        const ng = g[c] + k * C[v];
        if (tag[v] === tour && g[v] <= ng) continue;
        tag[v] = tour;
        g[v] = ng;
        de[v] = c;
        pousse(v, ng + h(v));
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
    return pts.map((c) => [X0 + ((c % NX) + 0.5) * CELL, Z0 + (Math.floor(c / NX) + 0.5) * CELL]);
  }
  vue(a, b) {
    const { B, H } = this.c;
    const ia = a % NX, ja = Math.floor(a / NX), ib = b % NX, jb = Math.floor(b / NX);
    const n = Math.max(Math.abs(ib - ia), Math.abs(jb - ja)) * 2;
    let av = a;
    for (let k = 1; k <= n; k += 1) {
      const i = Math.round(ia + ((ib - ia) * k) / n), j = Math.round(ja + ((jb - ja) * k) / n);
      const c = idc(i, j);
      if (B[c] || Math.abs(H[c] - H[av]) > MARCHE_MAX) return false;
      // Une largeur de corps : on regarde aussi les cases voisines.
      if (B[idc(i + 1, j)] && B[idc(i - 1, j)]) return false;
      av = c;
    }
    return true;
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
  quai1: pl(76, 230, -1, 0), quai2: pl(76, 330, -1, 0), quai3: pl(76, 450, -1, 0), garePorche: pl(177, 300, 1, 0), gareQuaiPorte: pl(100, 300, -1, 0),
  docteurPorche: pl(178, 480, 1, 0), plateforme: pl(150, 560, 0, 1),
  carrefour: pl(240, 370), rue1: pl(320, 360), rue2: pl(480, 350), rue3: pl(620, 375), rue4: pl(760, 360), rue5: pl(835, 330), nord1: pl(212, 200), nord2: pl(208, 80), sud1: pl(214, 470),
  forge: pl(364, 64, 1, 0), grangePorte: pl(240, 104, 0, -1), corral: pl(150, 42, 0, -1), corralEst: pl(178, 0, -1, 0), derriereHotel: pl(510, 170), potence: pl(915, 240, 0, -1), chantier: pl(905, 500, 0.5, 0.5), chantier2: pl(945, 560, -0.6, -0.5),
  sortieEst: pl(1040, 60), sortieNord: pl(205, -100), sortieSud: pl(190, 640),
  chariot: pl(447, 412), rueDili: pl(486, 345, 0, 1),
};
for (const id of Object.keys(PIECES)) { const q = porte(id); if (q) LIEUX[`porte:${id}`] = { p: q, f: [0, 0], porte: id }; }

/* ---------------------------------------------------------------------------------------- les habitants. horaire : [de, à, tâches] ; une tâche : [où, quoi, durée min, durée max, poids].
   quoi : attendre, parler, balayer, travailler, dedans (entre dans le bâtiment du lieu), fumer, ronde. */
const T = (lieu, quoi = "attendre", a = 12, b = 40, poids = 1) => ({ lieu, quoi, a, b, poids });
const HABITANTS = [
  { nom: "le shérif", g: 16, vit: 1.35, lanterne: true, horaire: [
    [6, 8, [T("sherifPorche", "attendre", 30, 80), T("porte:sherif", "dedans", 40, 90)]],
    [8, 12, [T("sherifPorche", "attendre", 20, 60), T("rue4", "attendre", 6, 16), T("banquePorche", "parler", 12, 30), T("carrefour", "attendre", 6, 14), T("saloonTerrasse", "attendre", 10, 24), T("porte:sherif", "dedans", 30, 90)]],
    [12, 15, [T("sherifPorche2", "attendre", 60, 140), T("porte:sherif", "dedans", 30, 60)]],
    [15, 20, [T("rue3", "attendre", 6, 12), T("hotelPorche", "parler", 12, 24), T("potence", "attendre", 12, 22), T("sherifPorche", "attendre", 20, 60), T("saloonSud", "attendre", 10, 30)]],
    [20, 6, [T("rue4", "ronde", 3, 8), T("rue2", "ronde", 3, 8), T("carrefour", "ronde", 3, 8), T("saloonTerrasse", "ronde", 8, 20), T("magasinPorche", "ronde", 3, 6), T("sherifPorche", "attendre", 20, 50)]],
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
  { nom: "le palefrenier", g: 65, vit: 1.4, horaire: [
    [6, 20, [T("corral", "travailler", 40, 90), T("corralEst", "attendre", 14, 30), T("grangePorte", "travailler", 30, 60), T("quai1", "attendre", 8, 16)]],
    [20, 6, [T("corralEst", "attendre", 200, 400)]],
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
    [0, 9, [T("batCAngle", "attendre", 200, 500)]],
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

export function creerGens(scene, solides, autres) {
  let carte = null, chercheur = null;
  const toutes = [];
  const fairePerso = (d) => {
    const q = {
      ...d, f: creerFigurant(scene, d.g), x: 0, y: 0, z: 0, vx: 0, vz: 0, vu: false, tache: null, chemin: null, iChemin: 0, reste: 0, cache: false, faceX: 0, faceZ: 1, cherche: false, tParle: 0, avecQui: null, bloque: 0, phase: Math.random() * 6,
      ax: 0, az: 0,
    };
    toutes.push(q);
    return q;
  };
  for (const d of HABITANTS) fairePerso(d);
  const voyageurs = VOYAGEURS.map((d) => { const q = fairePerso(d); q.cache = true; q.voyage = "absent"; q.f.montrer(false); return q; });

  let heure = 12, file = [], tour = 0, pret = false;
  const hauteurEn = (x, z) => {
    const i = versI(x), j = versJ(z);
    if (i < 0 || j < 0 || i >= NX || j >= NZ) return solides.relief ? solides.relief(x, z) : 0;
    return carte.H[idc(i, j)];
  };
  const blocDe = (q, h) => q.horaire?.find(([a, b]) => dansHeure(h, a, b));
  const lieuDe = (t) => LIEUX[t.lieu] || LIEUX.carrefour;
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
  };
  const sortir = (q) => { q.cache = false; q.f.montrer(true); };
  const nouvelleTache = (q) => {
    const b = blocDe(q, heure);
    if (!b) return;
    const possibles = b[2].filter((t) => t !== q.tache || b[2].length === 1);
    const t = pese(possibles);
    q.tache = t;
    q.bloc = b;
    const l = lieuDe(t);
    q.arrive = false;
    q.reste = hasard(t.a, t.b);
    // Un petit écart autour du lieu : deux personnes ne se tiennent pas au même centimètre.
    const e = t.quoi === "dedans" ? 0 : 0.9;
    allerVers(q, l.p[0] + hasard(-e, e), l.p[1] + hasard(-e, e));
  };
  const tenir = (q, x, z) => { q.x = q.ax = x; q.z = q.az = z; q.y = hauteurEn(x, z); };

  function demarrer() {
    carte = batirCarte(solides);
    chercheur = new Chercheur(carte);
    pret = true;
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
      tenir(q, X0 + ((c % NX) + 0.5) * CELL, Z0 + (Math.floor(c / NX) + 0.5) * CELL);
      q.arrive = true;
      q.reste = hasard(t.a, t.b) * Math.random();
      if (t.quoi === "dedans" || t.quoi === "cacher") entrerDans(q, q.reste);
      q.faceX = l.f[0] || (Math.random() - 0.5);
      q.faceZ = l.f[1] || 0.5;
    }
  }

  function faireArrivee(q) {
    q.arrive = true;
    q.chemin = null;
    q.vx = q.vz = 0;
    const t = q.tache;
    if (!t) return;
    const l = lieuDe(t);
    if (l.f && (l.f[0] || l.f[1])) { q.faceX = l.f[0]; q.faceZ = l.f[1]; }
    if (t.quoi === "dedans" || t.quoi === "cacher") entrerDans(q, q.reste);
    if (t.quoi === "balayer" || t.quoi === "travailler") { q.ax = q.x; q.az = q.z; q.vaEt = 0; }
  }
  // S'arrêter pour parler : deux personnes qui se croisent, ou qui se retrouvent au même endroit.
  const parlerAvec = (a, b, d) => {
    a.avecQui = b; b.avecQui = a;
    a.tParle = b.tParle = d;
    a.vx = a.vz = b.vx = b.vz = 0;
  };

  function majPersonne(q, dt, now, corps, camera, etat) {
    if (q.cache) {
      q.reste -= dt;
      const b = blocDe(q, heure);
      // Sa journée change : il sort.
      if (q.voyage) return;
      if (q.reste <= 0 || (b && b !== q.bloc && q.tache?.quoi !== "cacher")) {
        const av = q.tache;
        sortir(q);
        nouvelleTache(q);
        // S'il sortait d'un bâtiment, il apparaît sur le seuil.
        if (av && LIEUX[av.lieu]) tenir(q, LIEUX[av.lieu].p[0], LIEUX[av.lieu].p[1]);
      }
      return;
    }
    // Conversation en cours.
    if (q.tParle > 0) {
      q.tParle -= dt;
      const a = q.avecQui;
      if (a) { q.faceX = a.x - q.x; q.faceZ = a.z - q.z; }
      q.vx = q.vz = 0;
      if (q.tParle <= 0) q.avecQui = null;
      return dessiner(q, dt, now, corps, camera, etat);
    }
    if (q.chemin) {
      const cible = q.chemin[q.iChemin];
      const dx = cible[0] - q.x, dz = cible[1] - q.z, d = Math.hypot(dx, dz);
      if (d < 0.35) {
        q.iChemin += 1;
        if (q.iChemin >= q.chemin.length) faireArrivee(q);
      }
      if (q.chemin) {
        let vise = q.vit;
        if (q.titube) vise *= 0.8 + Math.sin(now * 0.0017 + q.phase) * 0.3;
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
          if (dl < 1.7 && o.chemin && !q.dejaParle && !o.dejaParle && !q.voyage && !o.voyage && Math.random() < dt * 0.35) {
            q.dejaParle = o.dejaParle = hasard(40, 90);
            parlerAvec(q, o, hasard(6, 14));
          }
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
        ux += px; uz += pz;
        const l = Math.hypot(ux, uz) || 1;
        ux /= l; uz /= l;
        const k = Math.min(1, dt * 6);
        q.vx += (ux * vise - q.vx) * k;
        q.vz += (uz * vise - q.vz) * k;
        const nx = q.x + q.vx * dt, nz = q.z + q.vz * dt;
        // Jamais à travers un mur, même en s'écartant.
        const i = versI(nx), j = versJ(nz), av = idc(versI(q.x), versJ(q.z));
        const c = i >= 0 && j >= 0 && i < NX && j < NZ ? idc(i, j) : -1;
        if (c >= 0 && !carte.B[c] && Math.abs(carte.H[c] - carte.H[av]) <= MARCHE_MAX) {
          q.x = nx;
          q.z = nz;
          q.bloque = 0;
        } else {
          q.bloque += dt;
          const px2 = q.x + (dx / (d || 1)) * vise * dt, pz2 = q.z + (dz / (d || 1)) * vise * dt;
          q.x = px2; q.z = pz2;
          if (q.bloque > 1.5) { allerVers(q, q.viseX, q.viseZ); q.bloque = 0; }
        }
        q.faceX = q.vx; q.faceZ = q.vz;
      }
    } else if (q.cherche) {
      q.vx = q.vz = 0;
    } else if (q.arrive && q.tache) {
      // Sur place : ce qu'il fait là.
      q.reste -= dt;
      q.vx *= Math.max(0, 1 - dt * 8);
      q.vz *= Math.max(0, 1 - dt * 8);
      const quoi = q.tache.quoi;
      if (quoi === "balayer") {
        // Trois petits pas d'un côté, trois de l'autre, un nuage de poussière.
        const u = Math.sin(now * 0.0012 + q.phase);
        q.vx = Math.cos(q.phase) * u * 0.32;
        q.vz = Math.sin(q.phase) * u * 0.32;
        q.x = q.ax + Math.cos(q.phase) * Math.sin(now * 0.0012 + q.phase) * -0.8 * 0.4;
        q.z = q.az + Math.sin(q.phase) * Math.sin(now * 0.0012 + q.phase) * -0.8 * 0.4;
      } else if (quoi === "travailler") {
        // Il va et vient autour de son travail, avec des temps d'arrêt.
        q.vaEt -= dt;
        if (q.vaEt <= 0 && !q.chemin) {
          q.vaEt = hasard(4, 12);
          const c = chercheur.proche(q.ax + hasard(-3.2, 3.2), q.az + hasard(-3.2, 3.2));
          if (c >= 0 && Math.random() < 0.8) q.pas2 = [X0 + ((c % NX) + 0.5) * CELL, Z0 + (Math.floor(c / NX) + 0.5) * CELL];
        }
        if (q.pas2) {
          const dx = q.pas2[0] - q.x, dz = q.pas2[1] - q.z, d = Math.hypot(dx, dz);
          if (d < 0.2) q.pas2 = null;
          else {
            const nx = q.x + (dx / d) * q.vit * 0.75 * dt, nz = q.z + (dz / d) * q.vit * 0.75 * dt;
            const c = idc(versI(nx), versJ(nz));
            if (carte.B[c] || Math.abs(carte.H[c] - carte.H[idc(versI(q.x), versJ(q.z))]) > MARCHE_MAX) q.pas2 = null;
            else { q.vx = (dx / d) * q.vit * 0.75; q.vz = (dz / d) * q.vit * 0.75; q.x = nx; q.z = nz; q.faceX = dx; q.faceZ = dz; }
          }
        }
      } else if (quoi === "parler" && !q.dejaParle) {
        // Il y a quelqu'un d'autre ici ? On se parle.
        for (const o of toutes) {
          if (o === q || o.cache || o.tParle > 0 || o.chemin) continue;
          const dd = (o.x - q.x) ** 2 + (o.z - q.z) ** 2;
          if (dd < 9) { q.dejaParle = o.dejaParle = hasard(30, 70); parlerAvec(q, o, Math.min(q.reste, hasard(10, 24))); break; }
        }
      } else if (quoi === "ronde" && q.reste > 0) {
        // Il regarde autour de lui.
        const a = now * 0.0006 + q.phase;
        q.faceX = Math.cos(a);
        q.faceZ = Math.sin(a);
      }
      // Tourner la tête vers le perso quand il passe tout près.
      const ex = corps.x - q.x, ez = corps.z - q.z;
      if (ex * ex + ez * ez < 6 && !corps.abord) { q.faceX = ex; q.faceZ = ez; }
      if (q.reste <= 0 || (blocDe(q, heure) && blocDe(q, heure) !== q.bloc)) nouvelleTache(q);
    } else nouvelleTache(q);
    if (q.dejaParle) { q.dejaParle -= dt; if (q.dejaParle <= 0) q.dejaParle = 0; }
    dessiner(q, dt, now, corps, camera, etat);
  }
  function dessiner(q, dt, now, corps, camera, etat) {
    const yv = hauteurEn(q.x, q.z);
    // Les marches se montent, elles ne se téléportent pas : le corps rejoint doucement la hauteur du sol.
    q.y += (yv - q.y) * Math.min(1, dt * 11);
    const vu = (q.x - corps.x) ** 2 + (q.z - corps.z) ** 2 < 6400;
    q.f.maj(q.x, q.y, q.z, q.vx, q.vz, camera, now, dt, etat.teinte, vu, q.faceX, q.faceZ);
  }
  // Le train à quai, la diligence arrêtée, le chariot à décharger : ceux que ça concerne réagissent.
  function majEvenements(dt, corps) {
    const { train, coche, charretier } = autres();
    const aQuai = train.etat === "arret" && train.cible === 0;
    for (const q of toutes) {
      if (q.role === "gare" && !q.cache && aQuai && !q.surQuai) {
        q.surQuai = true;
        q.tache = T("quai2", "attendre", 30, 60);
        q.arrive = false;
        allerVers(q, LIEUX.quai2.p[0], LIEUX.quai2.p[1]);
      }
      if (q.role === "gare" && !aQuai) q.surQuai = false;
      if (q.role === "commis" && !q.cache && charretier.pause > 0 && !q.decharge && dansHeure(heure, 8, 19)) {
        q.decharge = true;
        q.tache = T("chariot", "travailler", charretier.pause, charretier.pause + 2);
        q.arrive = false;
        q.reste = charretier.pause;
        allerVers(q, LIEUX.chariot.p[0], LIEUX.chariot.p[1]);
      }
      if (q.role === "commis" && charretier.pause <= 0) q.decharge = false;
    }
    // Les voyageurs.
    for (const q of voyageurs) {
      if (q.voyage === "absent") {
        q.delai = (q.delai ?? hasard(0, 8)) - dt;
        const veh = q.role === "coche" ? coche : train;
        const ok = q.role === "coche" ? coche.pause > 0 && coche.pause < 66 : aQuai && train.attend > 20;
        if (ok && q.delai <= 0 && dansHeure(heure, 6, 22)) {
          // Il descend : du marchepied de sa voiture, ou de la portière.
          let x, z;
          if (q.role === "coche") { x = veh.g.position.x + Math.sin(veh.g.rotation.y) * 1.0; z = veh.g.position.z + Math.cos(veh.g.rotation.y) * 1.0; } else {
            const w = train.rame.vehicules[3 + (q.g % 2)];
            const c = Math.cos(w.yaw), s = Math.sin(w.yaw);
            const ex = (q.g % 3 === 0 ? 1 : -1) * 6.7;
            const qx = w.g.position.x + c * ex, qz = w.g.position.z - s * ex;
            x = qx + 2.6;
            z = qz;
          }
          sortir(q);
          tenir(q, x, z);
          q.voyage = "arrive";
          q.tache = T(q.vers, "dedans", 90, 180);
          q.arrive = false;
          q.reste = hasard(90, 180);
          allerVers(q, LIEUX[q.vers].p[0], LIEUX[q.vers].p[1]);
          q.delai = hasard(1, 6);
        }
      } else if (q.voyage === "arrive") {
        if (q.cache) {
          q.reste -= dt;
          if (q.reste <= 0) {
            // Il ressort et va attendre son train.
            sortir(q);
            q.voyage = "repart";
            const dest = q.role === "coche" ? LIEUX.rueDili : LIEUX[["quai1", "quai2", "quai3"][q.g % 3]];
            q.tache = T(q.role === "coche" ? "rueDili" : ["quai1", "quai2", "quai3"][q.g % 3], "attendre", 400, 500);
            q.arrive = false;
            q.reste = 450;
            allerVers(q, dest.p[0] + hasard(-1, 1), dest.p[1] + hasard(-1, 1));
          }
        }
      } else if (q.voyage === "repart") {
        // Le train est là, depuis un moment : il monte.
        const ok = q.role === "coche" ? coche.pause > 0 && coche.pause < 25 : aQuai && train.attend < 22;
        if (ok && q.arrive) { q.voyage = "absent"; q.cache = true; q.f.montrer(false); q.delai = hasard(30, 120); }
      }
    }
  }

  return {
    liste: toutes,
    get carte() { return carte; },
    trouve: (ax, az, bx, bz) => chercheur?.trouve(ax, az, bx, bz),
    get pret() { return pret; },
    // Les lanternes qu'ils portent.
    lampes(etat) {
      const l = [];
      if (etat.lampes < 0.05) return l;
      for (const q of toutes) if (q.lanterne && !q.cache) l.push({ x: q.x + 0.3, y: q.y + 0.85, z: q.z + 0.1, r: 7, c: [1, 0.66, 0.34], i: 3.4 * etat.lampes, phase: 2 });
      return l;
    },
    maj(dt, now, corps, camera, etat) {
      tour += 1;
      if (etat.heure !== undefined) heure = etat.heure;
      if (!pret) demarrer();
      // Au plus un chemin calculé par image, et pas à chaque image.
      if (file.length && tour % 2 === 0) {
        const q = file.shift();
        const p = chercheur.trouve(q.x, q.z, q.viseX, q.viseZ);
        q.cherche = false;
        if (p && p.length) { q.chemin = p; q.iChemin = 0; } else { q.chemin = null; q.arrive = true; }
      }
      majEvenements(dt, corps);
      for (const q of toutes) if (!(q.voyage && q.cache)) majPersonne(q, dt, now, corps, camera, etat);
    },
  };
}
