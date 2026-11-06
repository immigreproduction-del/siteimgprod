/* Armadillo en 3D — le relief de Cholla Springs, sans aucun dessin (rien ici ne dépend de Three.js ni de la page).
   La ville est posée à plat au fond d'un large bassin. x vers l'est, z vers le sud, en mètres. Autour, à la place que leur donnent les deux jeux :
   au nord le désert plat et les Twin Rocks ; au nord-est Hanging Rock ; à l'est la route qui monte vers MacFarlane's Ranch ; au sud-est Coot's Chapel ; au sud Two Crows, puis Del Lobo Rock ;
   au sud-ouest les collines, Jorge's Gap, Mercer Station et Fort Mercer sur sa butte ; à l'ouest Odd Fellow's Rest et Ridgewood Farm, puis le mur édenté de Gaptooth Ridge ; au nord-ouest les falaises de Rattlesnake Hollow.
   Les distances sont resserrées, comme dans le jeu : tout se voit de la ville et tout peut s'atteindre à pied.
   Vu des rues, comme dans l'intro de RDR1 : à l'est, au bout de la grande rue, une haute crête de roche toute proche, derrière les dernières maisons ;
   à l'ouest, au-delà de la gare, une plaine de broussailles, des collines basses et rondes, et un horizon lointain presque plat. */

const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => a + (b - a) * t;

// ---------------------------------------------------------------------------------------- le bruit
const TABLE = new Float32Array(4096);
{
  let g = 271828;
  for (let i = 0; i < 4096; i += 1) { g = (g * 16807) % 2147483647; TABLE[i] = g / 2147483647; }
}
const h2 = (i, j) => TABLE[((i * 73 + j * 179 + (i >> 3) * 31) & 4095 + 4096) & 4095];
function bruit(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = h2(ix, iy), b = h2(ix + 1, iy), c = h2(ix, iy + 1), d = h2(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(x, y, oct = 4) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i += 1) {
    s += bruit(x + i * 17.3, y - i * 9.1) * a;
    n += a;
    a *= 0.5;
    x *= 2.03;
    y *= 2.03;
  }
  return s / n;
}

// ---------------------------------------------------------------------------------------- les lieux
export const LIEUX = {
  chapelle: { x: 430, z: 330, nom: "Coot's Chapel" },
  corbeaux: { x: -8, z: 590, nom: "Two Crows" },
  mercer: { x: -560, z: 887.9, nom: "Mercer Station" },
  ranch: { x: 1290, z: 175, nom: "MacFarlane's Ranch" },
  cimetiere: { x: -420, z: -55, nom: "Odd Fellow's Rest" },
  ferme: { x: -880, z: -190, nom: "Ridgewood Farm" },
  fort: { x: -1750, z: 1500, nom: "Fort Mercer" },
  pendu: { x: 590, z: -600, nom: "Hanging Rock" },
  jumeauxA: { x: 60, z: -930, nom: "Twin Rocks" },
  jumeauxB: { x: 300, z: -990, nom: "Twin Rocks" },
};

/* Les formes : x, z, demi-axes, hauteur, rotation. hard : la raideur de la falaise. talus : la largeur de l'éboulis. */
const FORMES = [
  // Les Twin Rocks : deux grands rochers de part et d'autre d'une brèche, au nord. La silhouette qu'on reconnaît de la ville.
  { x: 60, z: -930, rx: 88, rz: 74, h: 158, rot: 0.2, talus: 0.6, cime: 0.34, s: 11 },
  { x: 300, z: -990, rx: 104, rz: 82, h: 188, rot: -0.3, talus: 0.6, cime: 0.3, s: 23 },
  // Les mesas à mi-distance, celles qu'on voit au bout des rues sur les dessins : rose saumon, sommet plat, un peu de maquis.
  { x: -640, z: -600, rx: 240, rz: 118, h: 84, rot: 0.5, talus: 0.5, s: 3 },
  { x: -180, z: -1400, rx: 340, rz: 140, h: 118, rot: -0.1, talus: 0.5, s: 7 },
  { x: 900, z: -240, rx: 230, rz: 170, h: 100, rot: 0.35, talus: 0.55, s: 5 },
  { x: 1320, z: -760, rx: 320, rz: 180, h: 142, rot: -0.5, talus: 0.5, s: 31 },
  { x: 800, z: 800, rx: 190, rz: 126, h: 66, rot: 0.8, talus: 0.6, s: 13 },
  { x: 1500, z: 420, rx: 280, rz: 190, h: 130, rot: 0.1, talus: 0.5, s: 17 },
  // Hanging Rock : une arête basse et tourmentée.
  { x: 610, z: -640, rx: 92, rz: 34, h: 30, rot: -0.7, talus: 0.7, cime: 0.5, s: 19 },
  // Two Crows : un affleurement.
  { x: 30, z: 640, rx: 56, rz: 30, h: 22, rot: 0.25, talus: 0.9, cime: 0.6, s: 29 },
  // Le sud : Del Lobo Rock, le gros sommet en falaises, et ses voisines.
  { x: 340, z: 2350, rx: 520, rz: 360, h: 340, rot: 0.3, talus: 0.5, cime: 0.36, s: 37 },
  { x: -520, z: 2500, rx: 420, rz: 240, h: 190, rot: -0.2, talus: 0.5, s: 41 },
  { x: 1400, z: 2200, rx: 500, rz: 240, h: 210, rot: 0.5, talus: 0.5, s: 43 },
  // Le sud-ouest : les collines, puis la butte de Fort Mercer. Des collines, pas des mesas : un dos rond, pas de falaise (rond).
  { x: -1750, z: 1500, rx: 190, rz: 150, h: 92, rot: 0.2, talus: 0.9, s: 47 },
  { x: -1150, z: 1250, rx: 260, rz: 150, h: 46, rot: 0.7, talus: 1, rond: true, s: 53 },
  { x: -900, z: 1750, rx: 320, rz: 190, h: 64, rot: -0.3, talus: 1, rond: true, s: 59 },
  /* L'ouest, vu du porche du saloon au-delà de la gare : des collines basses et arrondies, couvertes de maquis, de plus en plus loin, de plus en plus pâles.
     Aucune ne monte à plus de deux degrés au-dessus de l'horizon : c'est la plaine qui domine, comme dans le jeu. */
  { x: -1250, z: 130, rx: 250, rz: 150, h: 34, rot: 0.3, talus: 1, rond: true, s: 221 },
  { x: -1520, z: -560, rx: 300, rz: 170, h: 46, rot: -0.2, talus: 1, rond: true, s: 223 },
  { x: -1950, z: 380, rx: 380, rz: 210, h: 60, rot: 0.15, talus: 0.9, rond: true, s: 227 },
  { x: -2350, z: -240, rx: 460, rz: 230, h: 70, rot: 0.4, talus: 0.9, rond: true, s: 229 },
  { x: -1060, z: 600, rx: 210, rz: 120, h: 24, rot: -0.5, talus: 1, rond: true, s: 233 },
  { x: -2700, z: 900, rx: 520, rz: 260, h: 80, rot: -0.3, talus: 0.9, rond: true, s: 239 },
  // Le nord-ouest : le mur de Rattlesnake Hollow.
  { x: -1900, z: -1780, rx: 780, rz: 170, h: 196, rot: 0.75, talus: 0.5, s: 61 },
  { x: -1100, z: -2300, rx: 520, rz: 150, h: 170, rot: 0.25, talus: 0.5, s: 67 },
  // Le nord lointain.
  { x: 500, z: -2650, rx: 760, rz: 190, h: 220, rot: -0.1, talus: 0.5, s: 71 },
  { x: 2100, z: -2000, rx: 620, rz: 220, h: 280, rot: 0.6, talus: 0.5, s: 73 },
  // L'est lointain.
  { x: 3000, z: 200, rx: 520, rz: 900, h: 190, rot: 0.05, talus: 0.5, s: 79 },
  // Le plan moyen : des aiguilles détachées des mesas, de petites buttes. Ce sont elles qui donnent la profondeur quand on regarde au bout d'une rue.
  { x: 300, z: -520, rx: 27, rz: 20, h: 58, rot: 0.4, talus: 0.8, cime: 0.4, s: 83 },
  { x: 345, z: -566, rx: 18, rz: 15, h: 76, rot: 1.1, talus: 0.8, cime: 0.34, s: 89 },
  { x: 258, z: -590, rx: 16, rz: 14, h: 46, rot: 0.2, talus: 0.9, cime: 0.4, s: 97 },
  { x: 575, z: 130, rx: 62, rz: 34, h: 40, rot: 0.6, talus: 0.8, s: 101 },
  { x: 200, z: 655, rx: 72, rz: 40, h: 34, rot: -0.4, talus: 0.8, s: 103 },
  { x: -345, z: 365, rx: 42, rz: 26, h: 28, rot: 0.9, talus: 0.9, cime: 0.55, s: 105 },
  { x: -770, z: 170, rx: 130, rz: 70, h: 22, rot: 0.3, talus: 1, rond: true, s: 107 },
  { x: -525, z: -335, rx: 40, rz: 30, h: 50, rot: 0.7, talus: 0.8, cime: 0.42, s: 111 },
  { x: -470, z: -390, rx: 17, rz: 14, h: 62, rot: 0.1, talus: 0.9, cime: 0.34, s: 113 },
  { x: 640, z: -230, rx: 15, rz: 13, h: 54, rot: 0.3, talus: 0.9, cime: 0.34, s: 115 },
  // Tout au loin, ce qui ferme l'horizon : le Rio Bravo au sud, les sierras partout ailleurs. La brume en fait des aplats bleutés.
  { x: 1800, z: 5500, rx: 2100, rz: 420, h: 720, rot: 0.1, talus: 0.5, cime: 0.4, s: 139 },
  { x: -2100, z: 5200, rx: 1500, rz: 380, h: 540, rot: -0.25, talus: 0.5, cime: 0.45, s: 149 },
  { x: -5600, z: 1500, rx: 1250, rz: 360, h: 230, rot: 0.3, talus: 0.9, rond: true, s: 151 },
  { x: -5200, z: -2600, rx: 1400, rz: 400, h: 300, rot: -0.4, talus: 0.5, cime: 0.4, s: 157 },
  { x: 900, z: -5700, rx: 1900, rz: 420, h: 640, rot: 0.05, talus: 0.5, cime: 0.42, s: 163 },
  { x: 5200, z: -2800, rx: 1300, rz: 420, h: 580, rot: 0.6, talus: 0.5, cime: 0.42, s: 167 },
  { x: 5600, z: 1800, rx: 1250, rz: 500, h: 500, rot: -0.2, talus: 0.5, cime: 0.45, s: 173 },
];
/* L'éperon du tunnel : une arête de roche en travers de la voie, au nord-est. Le train la traverse en tunnel : c'est par là qu'on arrive à Armadillo,
   et c'est à la sortie qu'on découvre le pays. Il est à part : le profil de la voie ne le voit pas, elle passe dessous. */
export const EPERON = { x: 560, z: -850, rx: 150, rz: 34, h: 46, rot: 1.107, talus: 0.42, s: 191, horsProfil: true };
/* La falaise du nord : à la sortie du tunnel, elle continue l'éperon à main droite. La voie la longe sur sa corniche, comme dans l'intro du jeu :
   la paroi à droite, le vide et le bassin à gauche. */
export const FALAISE = { x: 382, z: -826, rx: 175, rz: 22, h: 38, rot: 2.678, talus: 0.2, s: 197, horsProfil: true };
FORMES.push(EPERON, FALAISE);
let sansEperon = false;
/* Le rebord du plateau. Au nord de la ville, le pays se relève d'un ressaut de seize mètres : c'est sur ce plateau qu'arrive la voie, du nord-est.
   Elle le longe, rebord à gauche, puis descend dans le bassin en courbe, vers la ville, qu'on voit de haut. La ligne va d'est en ouest ; le plateau est à sa droite. */
export const REBORD = [[1900, -560], [1500, -640], [1150, -700], [880, -735], [650, -790], [548, -796], [470, -772], [392, -750], [324, -709], [253, -664], [187, -618], [128, -572], [60, -560], [-60, -572], [-240, -610], [-480, -700], [-760, -800], [-1100, -860]];
const HAUT_PLATEAU = 16;
function plateau(x, z) {
  if (z > -420 || z < -1500 || x > 2100 || x < -1300) return 0;
  let dm = Infinity, signe = 1;
  for (let i = 1; i < REBORD.length; i += 1) {
    const [ax, az] = REBORD[i - 1], [bx, bz] = REBORD[i];
    const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
    const dx = x - ax - vx * t, dz = z - az - vz * t, d2 = dx * dx + dz * dz;
    if (d2 < dm) { dm = d2; signe = vx * (z - az) - vz * (x - ax) >= 0 ? 1 : -1; }
  }
  // Le rebord n'est pas tiré au cordeau : des avancées, des criques.
  const d = signe * Math.sqrt(dm) + (fbm(x * 0.011 + 3.3, z * 0.011, 3) - 0.5) * 30;
  // En gradins : un premier ressaut raide, un replat, puis le haut.
  return HAUT_PLATEAU * (lisse(-4, 5, d) * 0.62 + lisse(18, 30, d) * 0.38) * (1 - lisse(1700, 2050, x)) * lisse(-1250, -950, x);
}
/* La baie du viaduc : juste après le tunnel, le rebord s'enfonce sous la voie ; elle la franchit sur un viaduc de bois, au pied de la falaise. */
export const BAIE = { x: 458, z: -786, ra: 74, rb: 50, rot: 2.678, prof: 15 };
function baie(x, z) {
  const c = Math.cos(BAIE.rot), s = Math.sin(BAIE.rot), dx = x - BAIE.x, dz = z - BAIE.z;
  const u = (dx * c + dz * s) / BAIE.ra, v = (-dx * s + dz * c) / BAIE.rb;
  const q = Math.hypot(u, v) * (1 + (fbm(x * 0.03, z * 0.03 + 9, 2) - 0.5) * 0.3);
  return q > 1.2 ? 0 : BAIE.prof * (1 - lisse(0.45, 1.05, q));
}
let sansBaie = false;
// La corniche : de la sortie du viaduc jusqu'au bas de la descente.
const corniche = (x, z) => x < 420 && x > 70 && z < -540 && z > -800;
// Gaptooth Ridge : une longue barre à l'ouest, et ses dents : des brèches régulières qui lui ont donné son nom.
// De la ville, on ne la devine qu'au loin, basse et pâle, derrière les collines rondes de l'ouest : ce n'est pas elle qui ferme l'horizon.
const GAPTOOTH = { x: -3600, z: -100, long: 2100, large: 300, h: 120, dents: 13 };

/* La crête de l'est : au bout de la grande rue, juste derrière les dernières maisons, une haute arête de roche, comme on la voit dans le jeu en sortant de la gare.
   Une ligne de faîte et sa hauteur à chaque point (x, z, h) : des sommets et des selles le long, des éperons et des ravines en travers, une paroi en gradins, un éboulis au pied.
   Plus haute vers le sud, plus basse au nord ; la route de l'est la passe par un col, caché derrière les maisons du bout de la rue. */
export const CRETE = {
  s: 211, large: 66, talus: 0.95,
  p: [[400, -168, 4], [404, -124, 60], [410, -90, 66], [418, -52, 9], [425, -16, 56], [433, 32, 72], [446, 96, 84], [462, 150, 72], [480, 194, 40], [494, 224, 4]],
};
{
  const m = CRETE.large * 1.6 * (1 + CRETE.talus);
  const xs = CRETE.p.map((p) => p[0]), zs = CRETE.p.map((p) => p[1]);
  CRETE.boite = [Math.min(...xs) - m, Math.max(...xs) + m, Math.min(...zs) - m, Math.max(...zs) + m];
}
function crete(c, x, z) {
  const B = c.boite;
  if (x < B[0] || x > B[1] || z < B[2] || z > B[3]) return 0;
  // Le point le plus proche de la ligne de faîte : la hauteur de la crête là, et la distance parcourue le long d'elle.
  let dm = Infinity, hm = 0, sm = 0, s0 = 0;
  for (let i = 1; i < c.p.length; i += 1) {
    const [ax, az, ah] = c.p[i - 1], [bx, bz, bh] = c.p[i];
    const vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz, L = Math.sqrt(L2);
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2));
    const d2 = (x - ax - vx * t) ** 2 + (z - az - vz * t) ** 2;
    if (d2 < dm) { dm = d2; hm = mel(ah, bh, t * t * (3 - 2 * t)); sm = s0 + L * t; }
    s0 += L;
  }
  // Les éperons et les ravines : la largeur change vite le long de la crête, et un peu au hasard.
  // Là où elle s'étrécit, c'est une ravine qui descend la paroi ; là où elle s'élargit, un éperon.
  const rav = fbm(sm * 0.05 + c.s, 3.7, 3), rav2 = fbm(sm * 0.13 + c.s, 5.1, 2);
  const large = c.large * Math.max(0.3, 1 + (rav - 0.5) * 1.9 + (rav2 - 0.5) * 0.5 + (fbm(x * 0.02, z * 0.02 + c.s, 2) - 0.5) * 0.35);
  const q = Math.sqrt(dm) / large;
  if (q > 1 + c.talus) return 0;
  // Des sommets et des selles, et des pointes sur le faîte : une crête de roche, pas un dos rond.
  const pointe = Math.pow(1 - Math.abs(fbm(sm * 0.03 + c.s, 2.9, 3) * 2 - 1), 4);
  const h = hm * (0.74 + fbm(sm * 0.011 + c.s * 0.1, 8.1, 3) * 0.36 + pointe * 0.22);
  const hT = h * 0.16;
  // L'éboulis : un tablier concave au pied de la paroi.
  if (q >= 1) return hT * (1 - lisse(1, 1 + c.talus, q));
  // La paroi : presque droite jusqu'au faîte, qui reste une arête ; par gradins (les bancs durs).
  const prof = 1 - Math.pow(q, 0.95);
  const gradins = Math.min(1, Math.floor(prof * 6) / 6 * 0.3 + prof * 0.7);
  return hT + (h - hT) * gradins + (fbm(x * 0.05, z * 0.05 + c.s, 2) - 0.5) * h * 0.1 * (1 - q);
}

// Le dessin d'une forme : le talus, puis la falaise, puis le plateau. Le bord est mangé par le bruit.
function forme(f, x, z) {
  const dx = x - f.x, dz = z - f.z;
  if (Math.abs(dx) > f.rx * 3 + f.rz * 2 || Math.abs(dz) > f.rx * 2 + f.rz * 3) return 0;
  const c = Math.cos(f.rot), s = Math.sin(f.rot);
  const u = (dx * c + dz * s) / f.rx, v = (-dx * s + dz * c) / f.rz;
  const a = Math.atan2(v, u);
  const q = Math.hypot(u, v);
  const talus = f.talus ?? 0.5;
  if (q > 1.05 + talus * 1.6) return 0;
  // Le contour : des lobes, des baies, des éperons.
  const bord = 1 + (fbm(Math.cos(a) * 1.6 + f.s, Math.sin(a) * 1.6 - f.s, 4) - 0.5) * 0.85 + (fbm(x * 0.012 + f.s, z * 0.012, 3) - 0.5) * 0.45;
  const r = q / bord;
  // Une colline : pas de falaise ni de talus, un dos rond qui se fond dans la plaine.
  if (f.rond) return f.h * lisse(1 + talus, 0, r) * (1 + (fbm(x * 0.009 + f.s, z * 0.009, 3) - 0.5) * 0.35);
  const cime = f.cime ?? 0.92;
  // Les couches : la falaise tombe par ressauts.
  const hPied = f.h * 0.3 * lisse(1 + talus * 1.1, 1, r);
  const fal = lisse(1, 0.9, r);
  const ressauts = fal <= 0 ? 0 : Math.min(1, Math.floor(fal * 5) / 5 * 0.32 + fal * 0.68);
  let y = hPied + (f.h - hPied) * ressauts;
  if (r < 0.92) {
    if (cime < 0.7) y = f.h * (0.92 + (1 - lisse(0, 0.92, r)) * 0.08 + (fbm(x * 0.03, z * 0.03, 3) - 0.5) * 0.4); // les rochers qui finissent en pointe
    else y = f.h * (1 + (fbm(x * 0.012 + f.s, z * 0.012, 3) - 0.5) * 0.08);
  }
  return y;
}
function gaptooth(x, z) {
  const g = GAPTOOTH;
  const dz = (z - g.z) / g.long;
  if (Math.abs(dz) > 1.2) return 0;
  const ax = g.x + Math.sin(dz * 2.4) * 240;
  const dx = Math.abs(x - ax) / (g.large * (1 + (fbm(z * 0.002, 3.1, 3) - 0.5) * 0.6));
  if (dx > 2.3) return 0;
  const fin = lisse(1.15, 0.95, Math.abs(dz));
  const hPied = g.h * 0.3 * lisse(2.1, 1, dx);
  const fal = lisse(1, 0.86, dx);
  // Les dents : une brèche sur deux, plus ou moins profonde.
  const tw = dz * 0.5 + 0.5;
  const t = Math.max(0, tw + (fbm(tw * 6.3, 2.2, 2) - 0.5) * 0.12) * g.dents;
  const it = Math.floor(t), ft = t - it;
  const aleaA = fbm(it * 2.7 + 0.4, 4.1, 2), aleaB = fbm(it * 5.3 + 0.9, 8.3, 2), aleaC = fbm(it * 1.9 + 0.2, 13.7, 2);
  const creux = 0.08 + aleaB * 0.34;
  const dent = lisse(creux + 0.14, creux, Math.abs(ft - 0.5));
  const penche = 1 + (ft - 0.5) * (aleaC - 0.5) * 1.3;
  const hd = g.h * (0.54 + aleaA * 0.88) * penche * (1 - dent * (0.36 + aleaC * 0.5)) * (1 + (fbm(z * 0.006, 1.3, 3) - 0.5) * 0.3);
  return (hPied + (hd - hPied) * fal) * fin;
}

// ---------------------------------------------------------------------------------------- les lignes : la voie, les routes, les lits de rivière à sec
// La voie : elle longe la ville à l'ouest ; au nord, elle s'en va vers l'est (MacFarlane's Ranch) ; au sud, vers le sud-ouest (Two Crows, Mercer Station, Benedict Point).
export const VOIE = [
  [2600, -1050], [1900, -1130], [1250, -1090], [760, -950], [340, -740], [90, -560], [-34, -380], [-58, -240], [-66, -106], [-66, -60], [-66, -18], [-66, 19], [-66, 37], [-66, 60], [-67, 90], [-69, 127], [-74, 190], [-92, 300],
  [-150, 460], [-250, 640], [-400, 790], [-468, 850], [-520, 884], [-560, 885], [-610, 885], [-668, 904], [-800, 980], [-1100, 1050], [-1500, 1180], [-2200, 1250],
];
export const ROUTES = [
  // La route de l'est : elle sort de la grande rue et monte la grande côte vers MacFarlane's Ranch.
  { l: 7, p: [[60, 3], [110, -18], [220, -30], [420, -60], [640, -30], [860, 70], [1100, 90], [1500, 130], [2400, 60]] },
  // La route du nord-est, celle de la diligence.
  { l: 5, p: [[73, -40], [120, -70], [240, -160], [420, -340], [600, -520], [820, -900], [1100, -1500]] },
  // Vers Coot's Chapel, au sud-est.
  { l: 4, p: [[40, 40], [90, 90], [200, 180], [330, 270], [410, 322]] },
  // Vers le sud : Two Crows, puis le Rio Bravo.
  { l: 4.5, p: [[-40, 45], [-46, 110], [-40, 240], [-30, 400], [-14, 560], [40, 760], [120, 1100], [170, 1700], [120, 2300]] },
  // Vers Mercer Station, le long de la voie, puis Fort Mercer sur sa butte.
  { l: 4, p: [[-40, 240], [-70, 400], [-180, 560], [-300, 730], [-470, 893], [-560, 917], [-800, 1040], [-1150, 1180], [-1500, 1380], [-1700, 1470]] },
  // Le chemin des Twin Rocks.
  { l: 3, p: [[73, -40], [86, -300], [128, -700], [180, -900]] },
  // L'allée de MacFarlane's Ranch.
  { l: 4, p: [[1292, 100], [1291, 130], [1290, 165]] },
  // Vers l'ouest : Odd Fellow's Rest, puis Ridgewood Farm.
  { l: 4, p: [[-68, -20], [-140, -28], [-280, -48], [-400, -60], [-640, -120], [-860, -190], [-1200, -240], [-2000, -180]] },
];
// Les lits de rivière à sec : Jorge's Gap au sud-ouest, un autre qui passe au sud et à l'est de la ville.
export const ARROYOS = [
  { l: 11, prof: 3.4, p: [[-1500, 1020], [-1180, 880], [-920, 720], [-690, 560], [-480, 470], [-310, 300], [-250, 170], [-300, 40], [-210, -120], [-260, -260], [-180, -470]] },
  { l: 8, prof: 2.4, p: [[1200, 440], [960, 470], [720, 400], [540, 480], [380, 470], [210, 330], [120, 300], [10, 330], [-120, 300], [-250, 170]] },
  { l: 6, prof: 1.8, p: [[640, -560], [500, -420], [360, -360], [260, -220], [190, -190], [150, -110]] },
];
function versSegment(px, pz, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1)));
  const dx = px - ax - vx * t, dz = pz - az - vz * t;
  return dx * dx + dz * dz;
}
function versLigne(pts, x, z) {
  let m = Infinity;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1], b = pts[i];
    const minx = Math.min(a[0], b[0]), maxx = Math.max(a[0], b[0]), minz = Math.min(a[1], b[1]), maxz = Math.max(a[1], b[1]);
    const r = Math.sqrt(m);
    if (x < minx - r || x > maxx + r || z < minz - r || z > maxz + r) continue;
    const d = versSegment(x, z, a[0], a[1], b[0], b[1]);
    if (d < m) m = d;
  }
  return Math.sqrt(m);
}
// Les méandres : un peu de bruit sur la distance fait onduler le lit.
const distArroyo = (a, x, z) => versLigne(a.p, x + (fbm(x * 0.009, z * 0.009, 2) - 0.5) * 70, z + (fbm(z * 0.009, x * 0.009, 2) - 0.5) * 70);

// ---------------------------------------------------------------------------------------- la hauteur
// Le rectangle de la ville, où tout reste à plat. Passé cela, le terrain se met à vivre.
const VILLE = { x: 92, z: 62 };
export function masqueVille(x, z) {
  const dx = Math.max(0, Math.abs(x) - VILLE.x), dz = Math.max(0, Math.abs(z) - VILLE.z);
  return lisse(0, 125, Math.hypot(dx, dz));
}
function ondulations(x, z) {
  // Au nord, le bassin reste presque plat. Au sud-ouest, les collines se lèvent ; à l'est, la grande côte.
  const nord = lisse(-200, -700, z);
  const sudOuest = lisse(150, 900, -x + z * 0.8);
  const est = lisse(200, 750, x);
  // À l'ouest, au-delà de la voie, la plaine de broussailles : à peine ondulée jusqu'aux collines rondes du fond, comme quand on quitte la ville à cheval dans le jeu.
  const plaine = lisse(-110, -420, x) * (1 - lisse(250, 750, z)) * lisse(-1000, -650, z) * (1 - lisse(-1500, -2100, x));
  const ampleur = (mel(1, 0.42, nord) + sudOuest * 1.5 + est * 1.1) * mel(1, 0.35, plaine);
  let y = (fbm(x * 0.0032 + 7, z * 0.0032, 4) - 0.5) * 44 * ampleur;
  y += (fbm(x * 0.012, z * 0.012 + 3, 3) - 0.5) * 9 * ampleur;
  y += (fbm(x * 0.05 + 11, z * 0.05, 2) - 0.5) * 1.5;
  // Les dunes basses : du sable poussé par le vent d'ouest.
  y += Math.sin((x + z * 0.4) * 0.05 + fbm(x * 0.01, z * 0.01, 2) * 8) * 0.28 * (1 - nord * 0.5);
  // La grande côte de l'est, celle que descend la route.
  y += est * 26 * lisse(450, 1100, x);
  y -= 2;
  return y;
}

function hauteurSansPlat(x, z) {
  const m = masqueVille(x, z);
  let y = 0;
  if (m > 0) {
    y = ondulations(x, z) + plateau(x, z);
    if (!sansBaie) y -= baie(x, z);
    let dessus = 0;
    for (const f of FORMES) if (!sansEperon || !f.horsProfil) dessus = Math.max(dessus, forme(f, x, z));
    if (x < -2100) dessus = Math.max(dessus, gaptooth(x, z));
    dessus = Math.max(dessus, crete(CRETE, x, z));
    // Les formes se posent sur le sol, sans s'y ajouter à plat.
    y = Math.max(y, y * 0.5 + dessus) ;
    // Les lits à sec.
    for (const a of ARROYOS) {
      const d = distArroyo(a, x, z);
      if (d < a.l * 2.4) y -= a.prof * (1 - lisse(a.l * 0.45, a.l * 2.4, d));
    }
    y *= m;
  }
  // Les routes et la voie aplanissent ce qu'elles traversent.
  return y;
}

// Là où l'on a bâti, le terrain s'aplanit : une cour, une butte arasée.
const PLATS = [
  { x: 438, z: 330, r: 38 }, { x: -8, z: 590, r: 22 }, { x: -420, z: -55, r: 30 }, { x: -900, z: -190, r: 82 }, { x: -560, z: 888, r: 46, quai: true, yFixe: 9 }, { x: 1290, z: 175, r: 74 }, { x: -1750, z: 1500, r: 92 }, { x: 590, z: -600, r: 9 },
];
// La gare de Mercer est à la hauteur que la voie peut atteindre sans se casser : le terrain s'entaille autour d'elle.
for (const p of PLATS) p.y = p.yFixe ?? hauteurSansPlat(p.x, p.z);
export function hauteurBrute(x, z) {
  let y = hauteurSansPlat(x, z);
  for (const p of PLATS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r * 1.8) y += (p.y - y) * lisse(p.r * 1.8, p.r, d);
  }
  return y;
}

// Une courbe : Catmull-Rom centripète, la même que celle qui pose les rails. De longs segments droits ne font pas une route.
export function affiner(pts, pas = 20) {
  const out = [pts[0]];
  const dis = (a, b) => Math.max(1e-4, Math.pow((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, 0.25));
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p1 = pts[i], p2 = pts[i + 1];
    const p0 = i > 0 ? pts[i - 1] : [2 * p1[0] - p2[0], 2 * p1[1] - p2[1]];
    const p3 = i + 2 < pts.length ? pts[i + 2] : [2 * p2[0] - p1[0], 2 * p2[1] - p1[1]];
    const d0 = dis(p0, p1), d1 = dis(p1, p2), d2 = dis(p2, p3);
    const tan = (a, b, c, da, db) => [0, 1].map((k) => ((b[k] - a[k]) / da - (c[k] - a[k]) / (da + db) + (c[k] - b[k]) / db) * d1);
    const t1 = tan(p0, p1, p2, d0, d1), t2 = tan(p1, p2, p3, d1, d2);
    const L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(1, Math.ceil(L / pas));
    for (let k = 1; k <= n; k += 1) {
      const t = k / n, t2c = t * t, t3 = t2c * t;
      const h00 = 2 * t3 - 3 * t2c + 1, h10 = t3 - 2 * t2c + t, h01 = -2 * t3 + 3 * t2c, h11 = t3 - t2c;
      out.push([0, 1].map((c) => h00 * p1[c] + h10 * t1[c] + h01 * p2[c] + h11 * t2[c]));
    }
  }
  return out;
}
export const VOIE_FINE = affiner(VOIE, 14);
// Les routes serpentent un peu entre les points qu'on leur a donnés : elles vont où les roues ont bien voulu aller. Jamais dans la ville.
ROUTES.forEach((ro, i) => {
  const brut = affiner(ro.p, 22);
  let L = 0;
  for (let k = 1; k < brut.length; k += 1) L += Math.hypot(brut[k][0] - brut[k - 1][0], brut[k][1] - brut[k - 1][1]);
  let s = 0;
  ro.ctrl = ro.p;
  ro.p = brut.map(([x, z], k) => {
    const a = brut[Math.max(0, k - 1)], b = brut[Math.min(brut.length - 1, k + 1)];
    const ln = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    if (k) s += Math.hypot(x - brut[k - 1][0], z - brut[k - 1][1]);
    const onde = (fbm(s * 0.0085 + i * 9.7, 3.3 + i, 2) - 0.5) * 2 * ro.l * 1.7 + (fbm(s * 0.03, 7.7 + i, 2) - 0.5) * ro.l * 0.5;
    const f = masqueVille(x, z) * lisse(0, 70, s) * lisse(0, 70, L - s);
    return [x - ((b[1] - a[1]) / ln) * onde * f, z + ((b[0] - a[0]) / ln) * onde * f];
  });
});

// La voie et les routes : on adoucit ce qu'elles traversent. On lit la hauteur le long de la ligne, très lissée, puis on y ramène le terrain tout près, en pente douce.
const lignesPlates = (() => {
  const faire = (pts, largeur, lissage, fen, voie = false, rails = null) => {
    sansEperon = sansBaie = voie;
    const hs = pts.map(([x, z]) => hauteurBrute(x, z));
    sansEperon = sansBaie = false;
    const ys = hs.map((_, i) => {
      let s = 0, c = 0;
      for (let k = -fen; k <= fen; k += 1) if (hs[i + k] !== undefined) { s += hs[i + k]; c += 1; }
      return s / c;
    });
    // Devant un quai, la voie est à la hauteur du quai.
    pts.forEach(([x, z], i) => {
      for (const p of PLATS) {
        if (!p.quai) continue;
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < p.r + 260) ys[i] = mel(p.y, ys[i], lisse(p.r, p.r + 260, d));
      }
    });
    // Un passage à niveau : la route monte ou descend à la hauteur des rails, en rampe, au lieu de passer dessous.
    if (rails) {
      pts.forEach(([x, z], i) => {
        let dm = Infinity, yv = 0;
        for (const s of rails.seg) {
          if (s.tube || s.pont || (Math.abs(x - s.a[0]) > 200 && Math.abs(x - s.b[0]) > 200)) continue;
          const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
          const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
          const d2 = (x - s.a[0] - vx * t) ** 2 + (z - s.a[1] - vz * t) ** 2;
          if (d2 < dm) { dm = d2; yv = mel(s.ya, s.yb, t); }
        }
        if (dm < 120 * 120) ys[i] = mel(yv, ys[i], lisse(12, 120, Math.sqrt(dm)));
      });
    }
    const seg = [];
    let d = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      seg.push({ a: pts[i - 1], b: pts[i], ya: ys[i - 1], yb: ys[i], d0: d, d1: d + L, i, lis: voie && corniche(pts[i - 1][0], pts[i - 1][1]) ? 9 : lissage });
      d += L;
    }
    const l = { seg, largeur, lissage, voie };
    if (voie) {
      // Le tunnel : les segments où l'éperon passe 8 m au-dessus du sol d'origine. Ses deux bouches, à la distance où ça commence et finit.
      const vrai = pts.map(([x, z]) => hauteurBrute(x, z));
      const dans = pts.map(([x, z], i) => forme(EPERON, x, z) > 8 && vrai[i] - ys[i] > 9);
      // Seulement dans la baie : ailleurs, un remblai suffit (le terrain est ramené à la voie).
      for (const s of seg) s.pont = !dans[s.i] && (baie(...s.a) > 1 || baie(...s.b) > 1) && vrai[s.i] < s.yb - 2.5 && vrai[s.i - 1] < s.ya - 2.5;
      const i0 = dans.indexOf(true), i1 = dans.lastIndexOf(true);
      if (i0 > 0) {
        for (const s of seg) s.tube = s.i > i0 && s.i <= i1 + 1;
        const dA = seg[i0 - 1].d1, dB = seg[i1].d1;
        l.tunnel = { dA, dB, a: [...pts[i0], ys[i0]], b: [...pts[i1 + 1] ?? pts[i1], ys[i1 + 1] ?? ys[i1]], ia: i0, ib: i1 + 1 };
      }
    }
    return l;
  };
  const voie = faire(VOIE_FINE, 7, 34, 24, true);
  return [voie, ...ROUTES.map((r) => faire(r.p, r.l * 1.3, r.l * 5, 6, false, voie))];
})();
const CASE_L = 96, grilleLignes = new Map();
const cleL = (i, j) => (i + 2000) * 5000 + j + 2000;
for (const l of lignesPlates) {
  const m = l.largeur + l.lissage;
  for (const s of l.seg) {
    const i0 = Math.floor((Math.min(s.a[0], s.b[0]) - m) / CASE_L), i1 = Math.floor((Math.max(s.a[0], s.b[0]) + m) / CASE_L);
    const j0 = Math.floor((Math.min(s.a[1], s.b[1]) - m) / CASE_L), j1 = Math.floor((Math.max(s.a[1], s.b[1]) + m) / CASE_L);
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) {
      const c = cleL(i, j);
      let e = grilleLignes.get(c);
      if (!e) grilleLignes.set(c, (e = []));
      let b = e[e.length - 1];
      if (!b || b.l !== l) e.push((b = { l, segs: [] }));
      b.segs.push(s);
    }
  }
}
function aplanir(x, z, y) {
  const e = grilleLignes.get(cleL(Math.floor(x / CASE_L), Math.floor(z / CASE_L)));
  if (!e) return y;
  let res = y;
  for (const { l, segs } of e) {
    let dm = Infinity, ym = 0, sm = null, tm = 0;
    for (const s of segs) {
      const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
      const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
      const dx = x - s.a[0] - vx * t, dz = z - s.a[1] - vz * t, d2 = dx * dx + dz * dz;
      if (d2 < dm) { dm = d2; ym = mel(s.ya, s.yb, t); sm = s; tm = t; }
    }
    const lat = Math.sqrt(dm);
    if (sm?.tube) {
      const T = l.tunnel, d = mel(sm.d0, sm.d1, tm), bout = Math.min(d - T.dA, T.dB - d);
      // Les premiers mètres sous la roche restent dans la tranchée : la bouche et son fronton sont dehors, devant la paroi.
      if (bout < 4.5) { const k = 1 - lisse(l.largeur, l.largeur + 6, lat); if (k > 0) res = mel(res, ym, k); continue; }
      if (bout < 14 && lat < 3.4) res = Math.min(res, ym - 0.4);
      else if (lat < 6.5) res = Math.max(res, ym + 8.5);
      continue;
    }
    // Sous le viaduc, le sol reste où il est : c'est le vide qu'il franchit.
    if (sm?.pont) continue;
    const k = 1 - lisse(l.largeur, l.largeur + (sm.lis ?? l.lissage), lat);
    if (k > 0) res = mel(res, ym, k);
  }
  return res;
}
const LIGNE_VOIE = lignesPlates[0];
export const TUNNEL = LIGNE_VOIE.tunnel ?? null;
export function hauteurVoie(x, z) {
  if (Math.abs(x) <= VILLE.x && Math.abs(z) <= VILLE.z) return 0;
  let dm = Infinity, ym = 0;
  for (const s of LIGNE_VOIE.seg) {
    const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
    if (Math.abs(x - s.a[0]) > 400 && Math.abs(x - s.b[0]) > 400) continue;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
    const dx = x - s.a[0] - vx * t, dz = z - s.a[1] - vz * t, d2 = dx * dx + dz * dz;
    if (d2 < dm) { dm = d2; ym = mel(s.ya, s.yb, t); }
  }
  return ym * masqueVille(x, z);
}
// Les viaducs : les suites de segments au-dessus du vide, en distance le long de la voie, avec leurs bouts.
export const PONTS = (() => {
  const out = [];
  let cur = null;
  for (const s of LIGNE_VOIE.seg) {
    if (s.pont) { if (!cur) out.push((cur = { dA: s.d0, a: s.a, i0: s.i })); cur.dB = s.d1; cur.b = s.b; cur.i1 = s.i; }
    else cur = null;
  }
  return out;
})();
export function dansPont(x, z, marge = 7) {
  for (const P0 of PONTS) {
    for (let i = P0.i0; i <= P0.i1; i += 1) {
      const s = LIGNE_VOIE.seg[i - 1];
      const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
      const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
      if ((x - s.a[0] - vx * t) ** 2 + (z - s.a[1] - vz * t) ** 2 < marge * marge) return true;
    }
  }
  return false;
}
// Dans le tunnel ? Le point de la voie le plus proche est-il sous la roche.
export function dansTunnel(x, z) {
  if (!TUNNEL) return false;
  let dm = Infinity, tube = false;
  for (let i = Math.max(1, TUNNEL.ia - 3); i <= Math.min(LIGNE_VOIE.seg.length, TUNNEL.ib + 3); i += 1) {
    const s = LIGNE_VOIE.seg[i - 1];
    const vx = s.b[0] - s.a[0], vz = s.b[1] - s.a[1];
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * vx + (z - s.a[1]) * vz) / (vx * vx + vz * vz || 1)));
    const d2 = (x - s.a[0] - vx * t) ** 2 + (z - s.a[1] - vz * t) ** 2;
    if (d2 < dm) { dm = d2; tube = Boolean(s.tube); }
  }
  return tube && dm < 49;
}
export const hauteurPourMaillage = (x, z) => aplanir(x, z, hauteurBrute(x, z)) * masqueVille(x, z);
// La hauteur exacte, pour le pied du perso.
export const hauteurFine = (x, z) => (Math.abs(x) <= VILLE.x && Math.abs(z) <= VILLE.z ? 0 : hauteurPourMaillage(x, z));

// ---------------------------------------------------------------------------------------- la hauteur en jeu : une grille lue à la volée, pour le perso et ce qu'on pose au sol
const N = 512, COTE = 3000; // ±1500 m
let grille = null;
function preparer() {
  grille = new Float32Array((N + 1) * (N + 1));
  for (let j = 0; j <= N; j += 1) {
    for (let i = 0; i <= N; i += 1) {
      grille[i + j * (N + 1)] = hauteurPourMaillage((i / N - 0.5) * COTE, (j / N - 0.5) * COTE);
    }
  }
}
export function hauteur(x, z) {
  if (Math.abs(x) <= VILLE.x && Math.abs(z) <= VILLE.z) return 0;
  if (!grille) preparer();
  const u = (x / COTE + 0.5) * N, v = (z / COTE + 0.5) * N;
  if (u < 0 || v < 0 || u >= N || v >= N) return hauteurPourMaillage(x, z);
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
  const a = grille[i + j * (N + 1)], b = grille[i + 1 + j * (N + 1)], c = grille[i + (j + 1) * (N + 1)], d = grille[i + 1 + (j + 1) * (N + 1)];
  return (a + (b - a) * fu + (c - a) * fv + (a - b - c + d) * fu * fv) * (masqueVille(x, z) > 0 ? 1 : 0);
}
// La pente, pour éviter de poser un cactus sur une falaise.
export function pente(x, z, e = 4) {
  return Math.hypot(hauteur(x + e, z) - hauteur(x - e, z), hauteur(x, z + e) - hauteur(x, z - e)) / (2 * e);
}
// À quel point on est dans un lit de rivière à sec (0 à 1) : sert au dessin du sol et à la flore.
export function dansArroyo(x, z) {
  let k = 0;
  for (const a of ARROYOS) {
    const d = distArroyo(a, x, z);
    if (d < a.l * 1.5) k = Math.max(k, 1 - lisse(a.l * 0.5, a.l * 1.5, d));
  }
  return k;
}
export const LIGNES = { VOIE, VOIE_FINE, ROUTES, ARROYOS, versLigne };
