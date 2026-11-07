/* Armadillo en 3D — ce qui bouge sans qu'on y pense : les poules qui picorent et s'écartent, les cochons qui fouillent ou dorment, les chiens qui font leur tournée, les corbeaux sur les poteaux, le linge au vent, l'enseigne qui balance.
   Rien de tout ça n'a besoin de faire le malin : chacun a deux ou trois choses à faire, et les fait à son rythme. Ce qui est loin ne tourne pas. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import * as P from "./plan.js";
import { creerCorps, pas } from "./physique.js";
import { hauteurFine } from "./relief.js";
import { VENT, forceEn } from "./meteo.js";

const M = P.versMonde;
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const SP = new THREE.SphereGeometry(1, 10, 8), CY = new THREE.CylinderGeometry(1, 1, 1, 7), CO = new THREE.ConeGeometry(1, 1, 6), BO = new THREE.BoxGeometry(1, 1, 1);

// Une pièce d'animal : des formes simples, chacune sa couleur, fondues en une seule. [forme, couleur, position, rotation, échelle].
const couleur = new THREE.Color(), mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function fondre(pieces) {
  const pos = [], nor = [], col = [];
  for (const [g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of pieces) {
    const h = g.toNonIndexed();
    mat4.compose(v1.set(...p), quat.setFromEuler(eul.set(...r)), v2.set(...s));
    h.applyMatrix4(mat4);
    // Une couleur peut être une fonction de la position : la pièce est alors peinte par aplats, un triangle après l'autre (taches, ventre clair, rayures).
    const peint = typeof c === "function";
    if (!peint) couleur.set(c);
    const a = h.attributes.position, n = h.attributes.normal;
    for (let i = 0; i < a.count; i += 1) {
      if (peint && i % 3 === 0) couleur.set(c((a.getX(i) + a.getX(i + 1) + a.getX(i + 2)) / 3, (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3, (a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) / 3));
      pos.push(a.getX(i), a.getY(i), a.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(couleur.r, couleur.g, couleur.b);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  G.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  G.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  G.computeBoundingSphere();
  return G;
}
// Pour les bêtes : une boule plus fine (les taches de pelage y tombent plus net), des cylindres à rayons choisis, et un tronçon de membre d'un point à l'autre.
const BL = new THREE.SphereGeometry(1, 16, 12), BF = new THREE.SphereGeometry(1, 32, 22);
const cylindres = new Map();
const cyl = (haut, bas, n = 8) => {
  const k = `${haut}/${bas}/${n}`;
  if (!cylindres.has(k)) cylindres.set(k, new THREE.CylinderGeometry(haut, bas, 1, n));
  return cylindres.get(k);
};
const troncon = (g, c, A, B, z = 0) => {
  const dx = A[0] - B[0], dy = A[1] - B[1];
  return [g, c, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, z], [0, 0, Math.atan2(-dx, dy)], [1, Math.hypot(dx, dy), 1]];
};
// Décale des pièces (et les fonctions de couleur avec elles) : on dessine une tête autour de son centre, puis on la pose au bout du cou.
const decale = (liste, ox, oy) => liste.map(([g, c, [x, y, z], ...reste]) => [g, typeof c === "function" ? (a, b, d) => c(a - ox, b - oy, d) : c, [x + ox, y + oy, z], ...reste]);
// Une courbe douce qui passe par des repères sans jamais les dépasser (Hermite monotone) : entre deux repères, pas de bosse qui gonfle.
const douce = (xs, ys) => {
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i += 1) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  for (let i = 0; i < n; i += 1) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] > 0 ? (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]) : 0);
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i += 1;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
};
// Un fuseau : des sections elliptiques le long de x, chacune [x, y, haut, bas, demi-largeur] (y : la hauteur où la section est la plus large ; haut et bas : ce qui monte et ce qui descend de là).
// Tout varie en douceur d'une section à l'autre, les deux bouts se ferment en dôme (ca, cb : leur longueur) : une seule peau, lisse, que l'encre ne borde qu'au contour. sec(x) rend la section en x, pour peindre le pelage.
// plat (0 à 1) aplatit les normales dans le plan du profil : un membre fin ne se coupe plus en long en une face claire et une face sombre (ce qui le ferait lire comme un prisme),
// chaque côté prend un seul ton et la limite de l'ombre se range au bord, sous le trait du contour.
const fuseau = (S, { n = 20, m = 14, ca = 0.02, cb = 0.02, plat = 0 } = {}) => {
  const xs = S.map((s) => s[0]), F = [1, 2, 3, 4].map((k) => douce(xs, S.map((s) => s[k])));
  const x0 = xs[0], x1 = xs[xs.length - 1], xa = x0 - ca, xb = x1 + cb;
  const sec = (x) => {
    const u = Math.min(x1, Math.max(x0, x)), r = x < x0 ? Math.sqrt(Math.max(0, 1 - ((x0 - x) / ca) ** 2)) : x > x1 ? Math.sqrt(Math.max(0, 1 - ((x - x1) / cb) ** 2)) : 1;
    return [F[0](u), F[1](u) * r, F[2](u) * r, F[3](u) * r];
  };
  const pos = [xa, F[0](x0), 0], idx = [];
  for (let i = 1; i < n; i += 1) {
    const x = xa + ((xb - xa) * (1 - Math.cos((Math.PI * i) / n))) / 2, [y, h, b, w] = sec(x);
    for (let j = 0; j < m; j += 1) {
      const a = (2 * Math.PI * j) / m, s = Math.sin(a);
      pos.push(x, y + s * (s > 0 ? h : b), Math.cos(a) * w);
    }
  }
  pos.push(xb, F[0](x1), 0);
  const v = (i, j) => 1 + (i - 1) * m + (j % m), fin = 1 + (n - 1) * m;
  for (let j = 0; j < m; j += 1) idx.push(0, v(1, j), v(1, j + 1), v(n - 1, j), fin, v(n - 1, j + 1));
  for (let i = 1; i < n - 1; i += 1) for (let j = 0; j < m; j += 1) idx.push(v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j), v(i + 1, j + 1), v(i, j + 1));
  const G = new THREE.BufferGeometry();
  G.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  G.setIndex(idx);
  G.computeVertexNormals();
  if (plat) {
    const N = G.attributes.normal;
    for (let i = 0; i < N.count; i += 1) {
      const x = N.getX(i), y = N.getY(i) * (1 - plat), z = N.getZ(i), l = Math.hypot(x, y, z) || 1;
      N.setXYZ(i, x / l, y / l, z / l);
    }
  }
  // Pour peindre par aplats nets : un point est ramené au milieu de sa case (entre deux anneaux, entre deux côtés). Les deux triangles d'une case prennent ainsi la même couleur,
  // et les limites du pelage suivent les lignes du maillage au lieu de faire des dents de scie. Rend [x, ny, nz] : ny de -1 (dessous) à 1 (dessus), nz de 0 (milieu) à 1 (flanc).
  const caseDe = (x, y, z) => {
    const u = (Math.acos(Math.max(-1, Math.min(1, 1 - (2 * (x - xa)) / (xb - xa)))) / Math.PI) * n, i = Math.max(0, Math.min(n - 1, Math.floor(u)));
    const xq = xa + ((xb - xa) * (1 - Math.cos((Math.PI * (i + 0.5)) / n))) / 2;
    const [yc, h, b, w] = sec(x), s = (y - yc) / ((y > yc ? h : b) || 1e-6), c = z / (w || 1e-6);
    const j = Math.floor(((((Math.atan2(s, c) / (2 * Math.PI)) * m) % m) + m) % m), a = ((j + 0.5) * 2 * Math.PI) / m;
    return [xq, Math.sin(a), Math.abs(Math.cos(a))];
  };
  return { geo: G, sec, caseDe };
};
// Un segment de membre : un fuseau tendu de A vers B dans le plan du profil. Sections [t, décalage, devant, derrière, demi-largeur], t allant de 0 (en A) à 1 (en B) ;
// « devant » est le côté à gauche de la marche de A vers B (pour un segment qui descend, c'est l'avant du chien). Une couleur peut dépendre de (t, ny, nz), par cases entières.
const segment = (A, B, S, c, o) => {
  const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, F = fuseau(S.map(([t, ...r]) => [t * L, ...r]), o);
  const peint = typeof c === "function" ? (x, y, z) => { const [xq, ny, nz] = F.caseDe((x - A[0]) * ux + (y - A[1]) * uy, -(x - A[0]) * uy + (y - A[1]) * ux, z); return c(xq / L, ny, nz); } : c;
  return [F.geo, peint, [A[0], A[1], 0], [0, 0, Math.atan2(dy, dx)]];
};
const cap =(dx, dz) => Math.atan2(-dz, dx);
const versAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

/* gens : les habitants (gens.js). Les bêtes s'en servent pour savoir où l'on passe (sa carte : les clôtures, les tonneaux, la cage, les latrines arrêtent aussi une poule),
   pour trouver leur chemin (un chien qui suit le perso contourne le porche au lieu de buter dedans), et pour s'écarter des passants. */
export function creerBetes(scene, solides, gens = null) {
  const r = hasard(7321);
  const mat = K.toon("#ffffff", { vertexColors: true, rugueux: 0.92, encreOk: 0.42 });
  const racine = new THREE.Group();
  racine.name = "betes";
  scene.add(racine);
  const libreRoute = P.libreDe();
  const libre = (x, z, marge) => libreRoute(x, z, marge) && (!gens || gens.libre(x, z));
  const surCarte = (x, z) => !gens || gens.libre(x, z);
  // Les solides près de chaque chien, par cases de 16 m : la physique ne parcourt pas les 1 700 prismes du pays à chaque pas. Ce qui bouge (voitures, train, passants) y est toujours.
  const CASE_S = 16, parCase = new Map(), mobiles = [];
  const cleS = (i, j) => i * 10007 + j;
  for (const s of solides) {
    if (s.nom === "attelage" || s.nom === "train" || s.nom === "passant") { mobiles.push(s); continue; }
    if (!s.poly) continue;
    const xs = s.poly.map((p) => p[0]), zs = s.poly.map((p) => p[1]);
    const i0 = Math.floor((Math.min(...xs) - 1) / CASE_S), i1 = Math.floor((Math.max(...xs) + 1) / CASE_S), j0 = Math.floor((Math.min(...zs) - 1) / CASE_S), j1 = Math.floor((Math.max(...zs) + 1) / CASE_S);
    if ((i1 - i0) * (j1 - j0) > 400) continue;
    for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) { const k = cleS(i, j); if (!parCase.has(k)) parCase.set(k, []); parCase.get(k).push(s); }
  }
  const solidesPres = (q) => {
    const i = Math.floor(q.c.x / CASE_S), j = Math.floor(q.c.z / CASE_S), k = cleS(i, j);
    if (q.solK === k) return q.sol;
    const vus = new Set(mobiles);
    for (let di = -1; di <= 1; di += 1) for (let dj = -1; dj <= 1; dj += 1) for (const s of parCase.get(cleS(i + di, j + dj)) || []) vus.add(s);
    q.sol = [...vus];
    q.sol.relief = solides.relief;
    q.solK = k;
    return q.sol;
  };
  // Une voiture qui roule vers (x, z) : de quel côté se ranger. Celles qui sont arrêtées ne comptent pas (on regarde si leur emprise a bougé depuis l'image d'avant).
  const lesVoitures = solides.filter((s) => s.nom === "attelage").map((s) => ({ s, x: 0, z: 0, roule: false }));
  const majVoitures = () => {
    for (const v of lesVoitures) {
      const p = v.s.poly[0], x = p[0], z = p[1];
      // Arrêtée devant un chien qui l'empêche de passer (presse, vie.js), elle compte comme si elle roulait : il se lève et s'écarte.
      v.roule = v.s.minX < 1e8 && (Math.hypot(x - v.x, z - v.z) > 0.004 || v.s.presse);
      v.x = x; v.z = z;
    }
  };
  const voitureVient = (x, z) => {
    for (const { s, roule } of lesVoitures) {
      if (!roule) continue;
      const [a, b, c] = s.poly, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, ux = b[0] - a[0], uz = b[1] - a[1], L = Math.hypot(ux, uz) || 1;
      const dx = x - mx, dz = z - mz, l = (dx * ux + dz * uz) / L, t = (-dx * uz + dz * ux) / L;
      if (l > -L / 2 - 1 && l < L / 2 + 9 && Math.abs(t) < 1.9) return { s: t >= 0 ? 1 : -1, nx: -uz / L, nz: ux / L };
    }
    return null;
  };
  const piece = (geo, parent, ombre = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = ombre;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---------------------------------------------------------------- les poules
  // Les plumages : c le corps, p la poitrine, a l'aile, q la queue et le bout des ailes, k la collerette du cou et la tête. 
  const PLUMES = [
    { c: "#ebe3cf", p: "#f5efdf", a: "#d9ceb3", q: "#cbbf9f", k: "#f2e9d3" },                       // la blanche
    { c: "#a24f26", p: "#b8602c", a: "#82401e", q: "#2a2623", k: "#c4732f" },                       // la rousse
    { c: "#33292a", p: "#3e3433", a: "#261f20", q: "#35463e", k: "#3b3131" },                       // la noire aux reflets verts
    { c: "#f0e9d8", p: "#f7f1e2", a: "#e4dac3", q: "#27231f", k: "#2c2824" },                       // l'herminée : collier et queue noirs
    { c: "#9d9b98", p: "#cbc8c2", a: "#7f7c7a", q: "#4d4a49", k: "#b3b0ab" },                       // la grise cendrée
    { c: "#c68b40", p: "#d7a55c", a: "#a06a2e", q: "#2d241c", k: "#d9a257" },                       // la dorée
  ];
  const COQ = { c: "#a24f26", p: "#8f3f1f", a: "#7a3a1c", q: "#1f3c38", k: "#d5983c", coq: true };
  const ROUGE = "#c2312b", JAUNE = "#d9a63a";
  // Une poule en quatre morceaux : le buste (corps, queue relevée, ailes plaquées), la tête au bout du cou (crête, bec, barbillons), deux pattes jaunes, et une aile dépliée pour quand elle s'enfuit.
  const geoPoule = (pl) => {
    const coq = !!pl.coq;
    const buste = [
      [BF, pl.c, [0, 0.2, 0], [0, 0, -0.12], [0.145, 0.115, 0.1]],
      [BL, pl.p, [0.075, 0.2, 0], [0, 0, 0], [0.085, 0.1, 0.082]],
      ...[1, -1].flatMap((s) => [
        [BL, pl.a, [-0.01, 0.215, 0.088 * s], [0, 0, -0.12], [0.1, 0.065, 0.025]],
        [BL, pl.q, [-0.095, 0.205, 0.083 * s], [0, 0, -0.35], [0.05, 0.022, 0.018]],
        [BL, pl.c, [-0.02, 0.15, 0.052 * s], [0, 0, 0], [0.05, 0.05, 0.036]],
      ]),
      ...(coq ? [
        [BL, pl.q, [-0.19, 0.34, 0], [0, 0, -0.55], [0.16, 0.045, 0.014]],
        [BL, pl.q, [-0.215, 0.33, 0.03], [0.15, 0.25, -0.35], [0.14, 0.04, 0.012]],
        [BL, pl.q, [-0.215, 0.33, -0.03], [-0.15, -0.25, -0.35], [0.14, 0.04, 0.012]],
        [BL, pl.k, [-0.12, 0.28, 0], [0, 0, -0.5], [0.07, 0.04, 0.07]],
      ] : [
        [BL, pl.q, [-0.17, 0.285, 0], [0, 0, -0.95], [0.085, 0.028, 0.012]],
        [BL, pl.q, [-0.155, 0.28, 0.026], [0, 0.35, -0.8], [0.075, 0.025, 0.01]],
        [BL, pl.q, [-0.155, 0.28, -0.026], [0, -0.35, -0.8], [0.075, 0.025, 0.01]],
      ]),
    ];
    const tete = [
      troncon(cyl(0.028, 0.04, 10), pl.k, [0.03, 0.09], [-0.005, -0.02]),
      [BL, pl.k, [0.005, 0.01, 0], [0, 0, 0], [0.058, coq ? 0.075 : 0.055, 0.058]],
      [BL, pl.k, [0.05, 0.112, 0], [0, 0, 0], [0.04, 0.043, 0.036]],
      ...[1, -1].flatMap((s) => [
        [BL, ROUGE, [0.062, 0.106, 0.027 * s], [0, 0, 0], [0.022, 0.026, 0.01]],
        [BL, "#e9e3d3", [0.036, 0.096, 0.034 * s], [0, 0, 0], [0.012, 0.014, 0.006]],
        [BL, "#e2a22e", [0.062, 0.12, 0.031 * s], [0, 0, 0], [0.011, 0.011, 0.007]],
        [BL, "#18110d", [0.064, 0.12, 0.036 * s], [0, 0, 0], [0.006, 0.007, 0.005]],
      ]),
      [CO, JAUNE, [0.1, 0.108, 0], [0, 0, -Math.PI / 2], [0.016, 0.036, 0.013]],
      [CO, "#c4902c", [0.094, 0.096, 0], [0, 0, -Math.PI / 2 - 0.12], [0.011, 0.026, 0.01]],
      [BL, ROUGE, [0.043, 0.15, 0], [0, 0, 0], [0.032, 0.012, 0.008]],
      ...[0.026, 0.043, 0.06].map((x, i) => [BL, ROUGE, [x, 0.158 + (coq ? 0.01 : 0), 0], [0, 0, 0], [0.013, (coq ? 0.03 : 0.02) + (i === 1 ? 0.007 : 0), 0.007]]),
      ...[1, -1].map((s) => [BL, ROUGE, [0.076, 0.076, 0.007 * s], [0, 0, 0], [0.01, coq ? 0.03 : 0.022, 0.006]]),
    ];
    const patte = [
      [BL, pl.c, [0, -0.012, 0], [0, 0, 0], [0.045, 0.05, 0.036]],
      [cyl(1, 1, 6), JAUNE, [0, -0.07, 0], [0, 0, 0], [0.0085, 0.1, 0.0085]],
      [BL, JAUNE, [0.028, -0.118, 0], [0, 0, 0], [0.035, 0.007, 0.008]],
      ...[1, -1].map((s) => [BL, JAUNE, [0.02, -0.118, 0.014 * s], [0, -0.5 * s, 0], [0.028, 0.007, 0.007]]),
      [BL, JAUNE, [-0.012, -0.118, 0], [0, 0, 0], [0.016, 0.007, 0.007]],
    ];
    const aile = [
      [BL, pl.a, [-0.09, 0, 0], [0, 0, 0], [0.1, 0.012, 0.042]],
      [BL, pl.q, [-0.19, 0, 0.005], [0, 0.15, 0], [0.055, 0.01, 0.03]],
      [BL, pl.q, [-0.16, 0, -0.025], [0, -0.2, 0], [0.05, 0.01, 0.02]],
    ];
    return { corps: fondre(decale(buste, 0, -0.13)), tete: fondre(tete), patte: fondre(patte), aile: fondre(aile), coq };
  };
  const geosPoules = PLUMES.map(geoPoule);
  const geoCoq = geoPoule(COQ);
  const poules = [];
  // Le poulailler (bazar.js : une caisse sur pattes, sa rampe vers l'avant) : le pied de la rampe, là où elles montent le soir et redescendent le matin.
  const cage = P.BAZAR.find((c) => c.t === "cage");
  const rampe = cage && (() => { const [x, z] = M(cage.x, cage.y), a = cage.a ?? 0; return [x + 0.2 * Math.cos(a) + 1.7 * Math.sin(a), z - 0.2 * Math.sin(a) + 1.7 * Math.cos(a)]; })();
  const lieuxPoules = P.BAZAR.filter((c) => c.t === "poule").map((c) => [c.x, c.y]).concat([[484, 150], [452, 172], [226, 108], [214, 96]]);
  lieuxPoules.forEach(([px, py], i) => {
    const [x, z] = M(px, py), coq = i === 0 || i === 7, geo = coq ? geoCoq : geosPoules[Math.floor(r() * PLUMES.length)];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = r() * 6.28;
    g.scale.setScalar(coq ? 1.18 : 0.92 + r() * 0.16);
    // Le buste bascule autour de la hanche : tête en bas, queue en l'air, quand elle pique.
    const ct = new THREE.Group();
    ct.position.y = 0.13;
    g.add(ct);
    piece(geo.corps, ct);
    const tete = piece(geo.tete, ct, false);
    tete.position.set(0.1, 0.13, 0);
    const pattes = [1, -1].map((s) => {
      const m = piece(geo.patte, g, false);
      m.position.set(0.01, 0.125, 0.05 * s);
      return m;
    });
    const ailes = [1, -1].map((s) => {
      const m = piece(geo.aile, ct, false);
      m.position.set(0.005, 0.115, 0.092 * s);
      m.visible = false;
      return m;
    });
    racine.add(g);
    poules.push({ g, ct, tete, pattes, ailes, coq, x, z, hx: x, hz: z, a: g.rotation.y, etat: "picore", temps: r() * 4, geste: "pique", gt: 0, gd: 0.5, n: 1, pied: 0, bas: 0, cx: x, cz: z, vu: true, regard: 0, regardVise: 0, ph: r() * 6, nerv: 0, alerte: 0, ailesOuvertes: false, aCage: !!rampe && Math.hypot(x - rampe[0], z - rampe[1]) < 16, rentree: false, versCage: false, decal: r() });
  });
  const majPoule = (q, dt, t, corps, etat) => {
    const dj = Math.hypot(corps.x - q.x, corps.z - q.z);
    q.g.visible = dj < 70 && !q.rentree;
    const h = etat?.heure ?? 12;
    // Le soir, celles qui vivent près du poulailler y rentrent : chacune à son heure, elle va au pied de la rampe, monte et disparaît ; au matin, elle redescend.
    // (Les autres, loin de toute cage, dorment où elles sont.)
    if (q.aCage) {
      const soir = h >= 19.7 + q.decal * 0.7 || h < 5.5 + q.decal * 0.6;
      if (q.rentree) {
        if (soir) return;
        q.rentree = false; q.versCage = false;
        q.x = q.cx = rampe[0] + (r() - 0.5) * 0.3; q.z = q.cz = rampe[1] + 0.2 + r() * 0.3;
        q.etat = "picore"; q.temps = 1 + r() * 2;
        q.g.visible = dj < 70;
      } else if (soir && (q.etat === "picore" || q.etat === "dort")) {
        q.versCage = true; q.etat = "marche"; q.alerte = 0; q.temps = 40;
        q.cx = rampe[0] + (r() - 0.5) * 0.2; q.cz = rampe[1] + (r() - 0.5) * 0.2;
      } else if (!soir) q.versCage = false;
    }
    if (dj >= 70) return;
    q.nerv = Math.max(0, q.nerv - dt);
    // Ce qui l'effraie : le perso, un passant qui marche sur elle, un chien (de loin s'il court). m : la distance rapportée à celle où elle s'enfuit.
    let mx = corps.x, mz = corps.z, m = Math.abs(corps.y - hauteurFine(q.x, q.z)) < 1 ? dj / 1.7 : 99;
    if (gens) for (const o of gens.liste) {
      if (o.cache) continue;
      // Qui marche l'effraie de loin ; qui se tient là la pousse juste de quelques pas.
      const k = Math.hypot(o.x - q.x, o.z - q.z) / (Math.abs(o.vx) + Math.abs(o.vz) < 0.3 ? 0.22 : 1.1);
      if (k < m) { m = k; mx = o.x; mz = o.z; }
    }
    for (const c of chiens) {
      const k = Math.hypot(c.c.x - q.x, c.c.z - q.z) / (c.vit > 0.5 ? 2.6 : 1.1);
      if (k < m) { m = k; mx = c.c.x; mz = c.c.z; }
    }
    // Ça s'approche : d'abord elle se redresse et recule de quelques pas ; si ça insiste, elle file en battant des ailes, chacune de son côté.
    if (m < 1 && q.etat !== "fuit") {
      q.etat = "fuit";
      q.temps = 0.9 + r() * 0.7;
      q.alerte = 0;
      const a = Math.atan2(q.z - mz, q.x - mx) + (r() - 0.5) * 1.4;
      q.cx = q.x + Math.cos(a) * 4.5;
      q.cz = q.z + Math.sin(a) * 4.5;
    } else if (m < 2.05 && q.etat === "picore" && !q.nerv) {
      q.etat = "marche";
      q.alerte = 1;
      q.temps = 1.4 + r() * 0.8;
      q.nerv = 4;
      const a = Math.atan2(q.z - mz, q.x - mx) + (r() - 0.5);
      q.cx = q.x + Math.cos(a) * 2.4;
      q.cz = q.z + Math.sin(a) * 2.4;
    }
    // La nuit, elles dorment, posées sur leurs pattes repliées, la tête rentrée ; un bruit tout près les réveille.
    const nuit = h >= 20.5 || h < 5.5;
    if (nuit && !q.aCage && q.etat === "picore" && m > 2.05) q.etat = "dort";
    if (q.etat === "dort" && (!nuit || m < 2.05)) { q.etat = "picore"; q.temps = 1; }
    q.temps -= dt;
    const fuit = q.etat === "fuit", dort = q.etat === "dort";
    let v = 0, y = 0, bas = 0, tz = -0.1, ty = 0;
    if (dort) {
      tz = -0.75;
      q.regard += (0.5 - q.regard) * Math.min(1, dt * 2);
      ty = q.regard;
    } else if (q.etat === "picore") {
      // Un geste après l'autre : piquer (un à trois coups), gratter du pied puis piquer, guetter la tête haute.
      q.gt += dt;
      if (q.gt >= q.gd) {
        const u = r();
        q.gt = 0;
        if (u < 0.58) { q.geste = "pique"; q.n = 1 + Math.floor(r() * 3); q.gd = q.n * 0.36 + 0.2 + r() * 0.5; } else if (u < 0.78) { q.geste = "gratte"; q.n = 2 + Math.floor(r() * 2); q.pied = r() < 0.5 ? 0 : 1; q.gd = q.n * 0.34 + 0.5; } else { q.geste = "guette"; q.gd = 0.9 + r() * 1.5; q.regardVise = (r() - 0.5) * 1.8; }
      }
      q.pattes[0].rotation.z = q.pattes[1].rotation.z = 0;
      if (q.geste === "pique") {
        const x = q.gt / 0.36;
        bas = x < q.n ? Math.sin(Math.PI * (x % 1)) ** 0.6 : 0;
      } else if (q.geste === "gratte") {
        const x = q.gt / 0.34;
        bas = x < q.n ? 0.4 + 0.1 * Math.sin(x * 6.3) : Math.sin(Math.PI * Math.min(1, (x - q.n) * 2)) ** 0.6;
        if (x < q.n) q.pattes[q.pied].rotation.z = -0.95 * Math.max(0, Math.sin(x * 6.3 + 0.5));
      }
      q.regard += ((q.geste === "guette" ? q.regardVise : 0) - q.regard) * Math.min(1, dt * 8);
      tz = q.geste === "guette" ? 0.12 : -1.25 * bas - 0.1 * (1 - bas);
      ty = q.regard * (1 - bas);
      // Une voisine lui marche dessus : elle s'en va picorer plus loin.
      const voisine = poules.find((o) => o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 0.2);
      if (voisine && q.temps > 0.5) q.temps = 0;
      if (q.temps <= 0) {
        for (let i = 0; i < 6; i += 1) {
          const a = voisine ? Math.atan2(q.z - voisine.z, q.x - voisine.x) + (r() - 0.5) : r() * 6.28, d = voisine ? 0.6 + r() : 1 + r() * 5;
          const x = (voisine ? q.x : q.hx) + Math.cos(a) * d, z = (voisine ? q.z : q.hz) + Math.sin(a) * d;
          if (libre(x, z, 0.3) && poules.every((o) => o === q || Math.hypot(o.cx - x, o.cz - z) > 0.35)) { q.cx = x; q.cz = z; q.etat = "marche"; q.alerte = 0; q.temps = 6; break; }
        }
        if (q.etat === "picore") q.temps = 2;
      }
    } else {
      v = fuit ? 2.9 : q.alerte ? 1.15 : 0.6;
      let dx = q.cx - q.x, dz = q.cz - q.z;
      const d = Math.hypot(dx, dz) || 1;
      dx /= d; dz /= d;
      // Elle contourne ses sœurs plutôt que de leur passer dessus.
      for (const o of poules) {
        if (o === q) continue;
        const ex = q.x - o.x, ez = q.z - o.z, e = Math.hypot(ex, ez);
        if (e < 0.32 && e > 0.001) { dx += (ex / e) * (0.32 - e) * 4; dz += (ez / e) * (0.32 - e) * 4; }
      }
      const l = Math.hypot(dx, dz) || 1;
      dx /= l; dz /= l;
      const nx = q.x + dx * v * dt, nz = q.z + dz * v * dt;
      // Prise dans quelque chose (la cage, au lever du rideau) : elle en sort, où qu'elle aille. Posée au bord d'une route (là où elles ne vont pas) : elle en sort, mais jamais à travers un mur.
      if (libre(nx, nz, 0.15) || !surCarte(q.x, q.z) || (!libreRoute(q.x, q.z, 0.15) && surCarte(nx, nz))) { q.x = nx; q.z = nz; }
      else if (fuit) {
        // Un mur, une clôture dans sa fuite : elle file de biais.
        const a = Math.atan2(q.cz - q.z, q.cx - q.x) + (r() < 0.5 ? 1 : -1) * (0.8 + r() * 0.8);
        q.cx = q.x + Math.cos(a) * 3; q.cz = q.z + Math.sin(a) * 3;
        v = 0;
      } else if (q.versCage) {
        // La cage entre elle et la rampe : elle en fait le tour, un pas de côté après l'autre.
        const a = Math.atan2(dz, dx) + (r() < 0.5 ? 1 : -1) * (1.2 + r() * 0.6);
        q.cx = q.x + Math.cos(a) * 1.6; q.cz = q.z + Math.sin(a) * 1.6; q.temps = 4; v = 0;
      } else { q.temps = 0; v = 0; }
      q.a = versAngle(q.a, cap(dx, dz), Math.min(1, dt * 9));
      q.ph += dt * (fuit ? 26 : v * 34);
      const sn = Math.sin(q.ph);
      // La tête avance et recule à chaque pas ; alertée, elle la tient haute et la tourne vers le perso ; en fuite, elle saute et bat des ailes.
      tz = fuit ? 0.05 + sn * 0.08 : q.alerte ? 0.28 + sn * 0.1 : -0.12 + sn * 0.2;
      if (q.alerte) ty = Math.max(-1, Math.min(1, ((cap(corps.x - q.x, corps.z - q.z) - q.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI));
      y = Math.abs(Math.sin(q.ph * (fuit ? 0.5 : 1))) * (fuit ? 0.09 : 0.012);
      // Arrivée au pied de la rampe, le soir : elle monte et entre.
      if (q.versCage && !fuit && Math.hypot(q.x - rampe[0], q.z - rampe[1]) < 0.6) { q.rentree = true; q.versCage = false; q.g.visible = false; q.etat = "picore"; return; }
      if (d < 0.15 || q.temps <= 0) { q.etat = "picore"; q.alerte = 0; q.temps = 1.5 + r() * 5; q.gt = 0; q.gd = 0.4; }
    }
    // Les pattes et les ailes ne se calculent que de près.
    if (dj < 32) {
      const mv = v > 0, sn = Math.sin(q.ph), cs = Math.cos(q.ph);
      if (mv) {
        q.pattes[0].rotation.z = sn * (fuit ? 0.9 : 0.75);
        q.pattes[1].rotation.z = -sn * (fuit ? 0.9 : 0.75);
        q.pattes[0].position.y = 0.125 + Math.max(0, cs) * 0.012;
        q.pattes[1].position.y = 0.125 + Math.max(0, -cs) * 0.012;
      } else q.pattes[0].position.y = q.pattes[1].position.y = 0.125;
      q.tete.position.x = dort ? 0.055 : 0.1 + (mv && !fuit ? sn * 0.018 : 0);
      if (q.pattes[0].visible === dort) q.pattes[0].visible = q.pattes[1].visible = !dort;
      q.tete.rotation.set(0, ty, tz);
      q.ct.rotation.set(mv && !fuit ? sn * 0.05 : 0, 0, -0.3 * bas + (fuit ? -0.18 : 0) + (q.alerte ? 0.08 : 0));
      q.ct.position.y = dort ? 0.035 : 0.13 + (mv ? Math.abs(sn) * 0.008 : 0);
      if (fuit !== q.ailesOuvertes) { q.ailesOuvertes = fuit; for (const a of q.ailes) a.visible = fuit; }
      if (fuit) for (let i = 0; i < 2; i += 1) { const s = i === 0 ? 1 : -1; q.ailes[i].rotation.set(s * Math.sin(t * 34 + q.ph) * 0.55, s * 1.1, 0); }
    }
    q.g.position.set(q.x, hauteurFine(q.x, q.z) + y, q.z);
    q.g.rotation.y = q.a;
  };

  // ---------------------------------------------------------------- les cochons
  const PEAUX = [["#c8927a", "#b57f68"], ["#a8765e", "#946450"], ["#6a4a3a", "#584034"], ["#c8a08a", "#a97c66"]];
  // Le corps, sans les pattes : elles sont à part, chacune pend de son épaule ou de sa hanche et marche (avant, le cochon glissait sur quatre piquets).
  const corpsCochon = PEAUX.map(([a, b]) => fondre([
    [SP, a, [0, 0.42, 0], [0, 0, 0], [0.52, 0.3, 0.3]],
    [SP, b, [-0.1, 0.5, 0], [0, 0, 0], [0.34, 0.2, 0.25]],
    [SP, b, [-0.54, 0.5, 0], [0, 0, 0], [0.04, 0.04, 0.03]],
  ]));
  const patteCochon = PEAUX.map(([, b]) => fondre([[BO, b, [0, -0.11, 0], [0, 0, 0], [0.09, 0.22, 0.09]], [BO, "#3a2a22", [0.01, -0.215, 0], [0, 0, 0], [0.095, 0.03, 0.095]]]));
  const PATTES_C = [[0.3, 0.15, 0], [0.3, -0.15, Math.PI], [-0.3, 0.15, Math.PI], [-0.3, -0.15, 0]];
  const teteCochon = PEAUX.map(([a, b]) => fondre([
    [SP, a, [0.17, -0.02, 0], [0, 0, 0], [0.22, 0.19, 0.19]],
    [CY, b, [0.37, -0.05, 0], [0, 0, Math.PI / 2], [0.1, 0.1, 0.095]],
    [CO, b, [0.1, 0.18, 0.11], [0.3, 0, 0], [0.06, 0.13, 0.03]],
    [CO, b, [0.1, 0.18, -0.11], [-0.3, 0, 0], [0.06, 0.13, 0.03]],
    [SP, "#1c1410", [0.27, 0.05, 0.13], [0, 0, 0], [0.018, 0.018, 0.018]],
    [SP, "#1c1410", [0.27, 0.05, -0.13], [0, 0, 0], [0.018, 0.018, 0.018]],
  ]));
  const cochons = [];
  const lieuxC = P.BAZAR.filter((c) => c.t === "cochon");
  const [cxP, czP] = M(lieuxC.reduce((s, c) => s + c.x, 0) / (lieuxC.length || 1), lieuxC.reduce((s, c) => s + c.y, 0) / (lieuxC.length || 1));
  // L'enclos : le cadre de ses quatre clôtures, un peu rentré.
  const enclos = (() => {
    const cl = solides.filter((s) => s.nom === "porcherie" && s.poly);
    if (!cl.length) return [cxP - 3, czP - 3, cxP + 3, czP + 3];
    const xs = cl.flatMap((s) => s.poly.map((p) => p[0])), zs = cl.flatMap((s) => s.poly.map((p) => p[1]));
    return [Math.min(...xs) + 0.7, Math.min(...zs) + 0.7, Math.max(...xs) - 0.7, Math.max(...zs) - 0.7];
  })();
  const dansEnclos = (x, z) => x > enclos[0] && x < enclos[2] && z > enclos[1] && z < enclos[3] && surCarte(x, z);
  // À l'ombre ? On remonte vers le soleil : une clôture, l'abreuvoir, un poteau assez haut pour cacher le soleil à cette distance.
  const ombreSur = (x, z, soleil) => {
    if (!soleil || soleil.y < 0.08) return true;
    const h = Math.hypot(soleil.x, soleil.z) || 1, sx = soleil.x / h, sz = soleil.z / h, pente = soleil.y / h, y0 = hauteurFine(x, z);
    const k = parCase.get(cleS(Math.floor(x / CASE_S), Math.floor(z / CASE_S))) || [];
    for (let d = 0.25; d < 6; d += 0.25) {
      const px = x + sx * d, pz = z + sz * d, haut = y0 + 0.35 + d * pente;
      for (const s of k) if (s.y1 > haut && s.y0 < haut && px > s.minX - 0.05 && px < s.maxX + 0.05 && pz > s.minZ - 0.05 && pz < s.maxZ + 0.05) return true;
    }
    return false;
  };
  lieuxC.forEach((c, i) => {
    const [x, z] = M(c.x, c.y), k = i % PEAUX.length;
    const g = new THREE.Group();
    const corps = piece(corpsCochon[k], g);
    const tete = piece(teteCochon[k], g, false);
    tete.position.set(0.42, 0.46, 0);
    const pattes = PATTES_C.map(([px, pz]) => { const m = piece(patteCochon[k], g, false); m.position.set(px, 0.22, pz); return m; });
    racine.add(g);
    cochons.push({ g, corps, tete, pattes, x, z, a: c.a || 0, etat: i === 2 ? "couche" : "fouille", temps: 3 + r() * 8, cx: x, cz: z, ph: r() * 6, bas: 0, pas: r() * 6 });
  });
  const majCochon = (q, dt, t, corps, etat) => {
    const dj = Math.hypot(corps.x - q.x, corps.z - q.z);
    q.g.visible = dj < 90;
    if (dj >= 90) return;
    q.temps -= dt;
    let bas = 0, roule = 0, bob = 0, v = 0;
    if (q.etat === "couche") {
      bas = 1;
      roule = 0.32;
      q.tete.rotation.z = -0.2;
      q.corps.scale.y = 1 + Math.sin(t * 1.5 + q.ph) * 0.025;
    } else if (q.etat === "fouille") {
      q.corps.scale.y = 1;
      q.tete.rotation.z = -0.55 + Math.sin(t * 4.2 + q.ph) * 0.14 + Math.max(0, Math.sin(t * 0.7 + q.ph)) * 0.3;
      q.tete.rotation.y = Math.sin(t * 2.3 + q.ph) * 0.15;
    } else {
      q.corps.scale.y = 1;
      const dx = q.cx - q.x, dz = q.cz - q.z, d = Math.hypot(dx, dz) || 1;
      // Il tourne d'abord, puis avance : un cochon ne marche pas en crabe. Un autre cochon devant lui : il s'arrête et fouille là.
      q.a = versAngle(q.a, cap(dx, dz), Math.min(1, dt * 2.4));
      const fx = Math.cos(q.a), fz = -Math.sin(q.a), aligne = Math.max(0, (fx * dx + fz * dz) / d);
      v = 0.42 * aligne * aligne;
      const nx = q.x + fx * v * dt, nz = q.z + fz * v * dt;
      const gene = cochons.some((o) => o !== q && Math.hypot(o.x - nx, o.z - nz) < 0.95 && (o.x - q.x) * fx + (o.z - q.z) * fz > 0);
      if (gene || (!dansEnclos(nx, nz) && dansEnclos(q.x, q.z))) { q.etat = "fouille"; q.temps = 2 + r() * 4; v = 0; }
      else { q.x = nx; q.z = nz; }
      q.tete.rotation.z = -0.12 + Math.sin(t * 5) * 0.05;
      q.tete.rotation.y = 0;
      bob = Math.abs(Math.sin(q.pas * 2)) * 0.018 * Math.min(1, v / 0.3);
      if (d < 0.2) q.temps = 0;
      // Arrivé à sa place à l'ombre (ou arrêté en chemin) : il se couche.
      if (q.coucher && (q.temps <= 0 || q.etat === "fouille")) { q.coucher = false; q.etat = "couche"; q.temps = 20 + r() * 50; }
    }
    if (q.temps <= 0) {
      // Aux heures chaudes, on se couche plus souvent, et à l'ombre si l'on en trouve.
      const h = etat?.heure ?? 12, chaud = h > 10.5 && h < 17.5, u = r();
      const place = (ombre) => {
        let mieux = null;
        for (let k = 0; k < 14; k += 1) {
          const x = enclos[0] + r() * (enclos[2] - enclos[0]), z = enclos[1] + r() * (enclos[3] - enclos[1]);
          if (!dansEnclos(x, z) || cochons.some((o) => o !== q && (Math.hypot(o.x - x, o.z - z) < 1.3 || Math.hypot(o.cx - x, o.cz - z) < 1.3))) continue;
          mieux = [x, z];
          if (!ombre || ombreSur(x, z, etat?.dirOmbre)) break;
        }
        return mieux;
      };
      if (u < (chaud ? 0.3 : 0.4)) {
        const p = place(false);
        if (p) { [q.cx, q.cz] = p; q.etat = "marche"; q.temps = 20; } else { q.etat = "fouille"; q.temps = 3; }
      } else if (u < (chaud ? 0.55 : 0.82)) { q.etat = "fouille"; q.temps = 4 + r() * 9; }
      else {
        // Se coucher : d'abord y aller, si la place est ailleurs.
        const p = chaud ? place(true) : null;
        if (p && Math.hypot(p[0] - q.x, p[1] - q.z) > 0.5) { [q.cx, q.cz] = p; q.etat = "marche"; q.temps = 20; q.coucher = true; }
        else { q.etat = "couche"; q.temps = 16 + r() * 40; }
      }
    }
    // Les pattes : en diagonale, au pas ; couché, elles se replient sous lui.
    q.pas += v * dt * 9;
    q.bas = (q.bas ?? 0) + (bas - (q.bas ?? 0)) * Math.min(1, dt * 2);
    if (dj < 40) {
      const amp = Math.min(1, v / 0.3) * 0.42;
      q.pattes.forEach((m, i) => { m.rotation.z = Math.sin(q.pas + PATTES_C[i][2]) * amp + (i < 2 ? -1.2 : 1.2) * q.bas; });
    }
    q.g.position.set(q.x, hauteurFine(q.x, q.z) - q.bas * 0.2 + bob, q.z);
    q.g.rotation.set(roule * q.bas, q.a, 0);
  };

  // ---------------------------------------------------------------- les chiens
  // Un chien de ranch, sec et vif (bouvier australien, kelpie, un peu de coyote) : poitrine haute et étroite, ventre remonté, taille fine, dos droit, pattes longues et sèches,
  // tête fine au museau un peu plus court que le crâne, oreilles qui parlent, langue, queue qui pend jusqu'au jarret.
  // Le tronc, le cou, la tête et chaque segment de patte sont des fuseaux d'un seul tenant, pas des boules qui gonflent : la silhouette reste lisse et l'encre n'en trace que le contour.
  // Les marques du pelage sont peintes par aplats.
  // Repère : le chien regarde vers +x, le haut est +y, le sol est à 0. Une rotation en z positive fait avancer une patte qui pend.
  // Les mesures, pour 0,54 m au garrot (H) : corps 1,1 H de la pointe de l'épaule à la fesse ; poitrine profonde de 0,5 H (le coude à mi-hauteur) et large de 0,18 m ;
  // taille de 0,13 m vue de dessus ; ventre remonté à 0,66 H au flanc ; tête de 0,4 H dont 45 % de museau ; cou large de 0,1 m ; jarret à 0,26 H ; queue de 0,6 H.
  const EPAULE = [0.2, 0.44], HANCHE = [-0.2, 0.43], FESSE = [-0.262, 0.37], BASE_COU = [0.215, 0.465], PENTE_COU = 0.8, LONG_COU = 0.155;
  // Les patrons des pattes : [coude ou grasset, carpe ou jarret, milieu du pied], chacun par rapport à l'articulation d'au-dessus.
  const AV = [[-0.045, -0.17], [0.004, -0.19], [0.024, -0.056]], AR = [[0.075, -0.165], [-0.09, -0.125], [0.026, -0.12]];
  const ang = (v) => Math.atan2(v[1], v[0]);
  // Les poses. Assis : la fesse se pose au sol et le tronc se relève jusqu'à ce que les pattes avant, restées droites, touchent terre. Couché : le tronc descend jusqu'à poser la poitrine.
  // Pour chaque patte, on dit dans quelle direction va chaque segment (dans le repère du sol), et l'on en tire l'angle de chaque articulation.
  const poses = (() => {
    const SOL = 0.045, BAS = 0.235;
    let th = 0.9;
    for (let lo = 0.3, hi = 1.4, i = 0; i < 30; i += 1) {
      th = (lo + hi) / 2;
      if (SOL + Math.sin(th) * (EPAULE[0] - FESSE[0]) + Math.cos(th) * (EPAULE[1] - FESSE[1]) > EPAULE[1]) hi = th; else lo = th;
    }
    const angles = (V, d1, d2, d3, t) => { const a = d1 - ang(V[0]) - t, k = d2 - ang(V[1]) - t - a; return [a, k, d3 - ang(V[2]) - t - a - k]; };
    // La patte arrière repliée : la cuisse part de la hanche dans la direction phi, le jarret se pose au sol derrière le grasset, le pied à plat devant.
    const replie = (yHanche, phi, t) => {
      const L1 = Math.hypot(...AR[0]), L2 = Math.hypot(...AR[1]), dy = Math.max(0, Math.min(L2 * 0.98, yHanche + L1 * Math.sin(phi) - 0.032));
      return angles(AR, phi, Math.atan2(-dy, -Math.sqrt(L2 * L2 - dy * dy)), -0.08, t);
    };
    const yHancheAssis = SOL + Math.sin(th) * (HANCHE[0] - FESSE[0]) + Math.cos(th) * (HANCHE[1] - FESSE[1]);
    // Couché : le coude au sol juste derrière l'épaule, l'avant-bras à plat vers l'avant.
    const L1 = Math.hypot(...AV[0]), dyc = EPAULE[1] - BAS - 0.034;
    return {
      assis: { th, sol: SOL, cou: -0.55, j: [[-th, 0, 0], replie(yHancheAssis, 0.12, th)] },
      couche: { bas: BAS, j: [angles(AV, Math.atan2(-dyc, -Math.sqrt(Math.max(0, L1 * L1 - dyc * dyc))), -0.02, -0.15, 0), replie(HANCHE[1] - BAS, -0.55, 0)] },
    };
  })();
  const PYR = new THREE.ConeGeometry(1, 1, 4), CONE = new THREE.ConeGeometry(1, 1, 12);
  const faireChien = (pal, chaine, sx = 1) => {
    const g = new THREE.Group();
    const b = new THREE.Group();
    g.add(b);
    g.scale.setScalar(sx);
    const { pelage, ventre, museau, patte, chaussette, nez, oreille } = pal;
    const OEIL = "#17110d";
    // Le tronc : [x, y, haut, bas, demi-largeur]. Garrot à 0,54, fond de poitrine à 0,27, flanc remonté à 0,35, croupe à 0,52 ; du poitrail (0,30) à la fesse (-0,30).
    // Sec mais pas lévrier : le rein garde de l'épaisseur, la côte descend en pente douce vers le flanc.
    const T = fuseau([
      [-0.27, 0.44, 0.068, 0.065, 0.06],
      [-0.24, 0.443, 0.078, 0.08, 0.068],
      [-0.18, 0.447, 0.08, 0.09, 0.068],
      [-0.11, 0.45, 0.08, 0.1, 0.065],
      [-0.04, 0.436, 0.097, 0.124, 0.075],
      [0.04, 0.42, 0.116, 0.14, 0.085],
      [0.13, 0.415, 0.125, 0.145, 0.09],
      [0.21, 0.42, 0.115, 0.13, 0.082],
      [0.27, 0.425, 0.085, 0.08, 0.064],
    ], { n: 44, m: 28, ca: 0.026, cb: 0.032 });
    // Assez de côtés pour que la lumière tranchée suive une courbe et non les arêtes des triangles : seul le contour reste encré, sans plans facettés.
    // Le pelage du tronc, case par case : ny de -1 (dessous) à 1 (dessus), nz de 0 (milieu) à 1 (flanc). Le grand plastron clair descend du poitrail entre les pattes,
    // ou bien il n'y a qu'une tache blanche au milieu du poitrail (et, si on les veut, deux marques feu de part et d'autre) ; la selle couvre le dos.
    const peauTronc = (X, Y, Z) => {
      const [x, ny, nz] = T.caseDe(X, Y, Z);
      if (pal.plastron === "tache") {
        if (x > 0.255 && nz < 0.4 && ny < 0.3 && ny > -0.75) return pal.poitrail;
        if (pal.marques && x > 0.19 && ny < 0.1 && ny > -0.9 && nz > 0.4 && nz < 0.9) return pal.marques;
      } else if (pal.poitrail && ((x > 0.235 && nz < 0.7 && ny < 0.6) || (x > 0.17 && ny < -0.4 && nz < 0.7) || (x > 0.05 && ny < -0.85 && nz < 0.5))) return pal.poitrail;
      if (pal.selle && ny > 0.6 && x < 0.19 && x > -0.27) return pal.selle;
      if (ny < -0.6 && x < 0.06) return ventre;
      return pelage;
    };
    // Le tronc est centré sur lui-même pour respirer sans bouger.
    const troncMesh = piece(fondre(decale([[T.geo, peauTronc, [0, 0, 0]]], 0, -0.42)), b);
    troncMesh.position.y = 0.42;
    // Les pattes : chaque articulation est un groupe qui tourne, le segment qui la suit pend dessous. Devant : épaule, coude, carpe ; derrière : hanche, grasset, jarret.
    // Des segments secs mais d'os solide, assez épais pour se lire de loin ; le noir et feu a le bas des pattes feu, la couleur change d'un anneau à l'autre (t : de 0 en haut à 1 en bas du segment).
    const basFeu = (t0) => (t) => (t > t0 ? patte : pelage);
    const MB = { n: 18, m: 18, plat: 0.6 };
    const geoBras = fondre([segment([0.07, -0.04], AV[0], [[0, 0, 0.052, 0.052, 0.03], [0.5, 0, 0.046, 0.045, 0.029], [1, 0, 0.032, 0.033, 0.025]], pelage, { ...MB, ca: 0.025, cb: 0.02 })]);
    // L'avant-bras porte la pointe du coude en arrière, en haut.
    const geoAvantBras = fondre([
      segment([0, 0], AV[1], [[0, 0, 0.033, 0.035, 0.029], [0.3, 0, 0.027, 0.028, 0.025], [1, 0, 0.021, 0.021, 0.02]], basFeu(0.42), { ...MB, ca: 0.02, cb: 0.014 }),
      [BL, pelage, [-0.02, -0.004, 0], [0, 0, 0], [0.02, 0.025, 0.019]],
    ]);
    // Le carpe se lit comme un nœud au poignet ; le pied est rond et serré (pied de chat) : la plante et le bourrelet des doigts devant.
    const piedDeChat = (c, P) => [
      [BL, c, [P[0] - 0.002, P[1], 0], [0, 0, 0], [0.026, 0.019, 0.025]],
      [BL, c, [P[0] + 0.016, P[1] - 0.005, 0], [0, 0, 0], [0.016, 0.014, 0.023]],
    ];
    const geoPiedAv = fondre([
      [BL, patte, [0.001, -0.003, 0], [0, 0, 0], [0.022, 0.021, 0.021]],
      segment([0, 0], [0.012, -0.045], [[0, 0, 0.02, 0.02, 0.019], [1, 0, 0.018, 0.018, 0.018]], chaussette, { n: 8, m: 16, ca: 0.012, cb: 0.01, plat: 0.6 }),
      ...piedDeChat(chaussette, [AV[2][0], AV[2][1] - 0.001]),
    ]);
    // La cuisse est large de profil, plate de face, sa masse en arrière du fémur : de dos, c'est elle qui dessine la fesse, et la culotte de poil en bas, derrière.
    // La jambe porte le mollet en haut et la pointe du jarret en bas.
    const geoCuisse = fondre([segment([0, 0.02], AR[0], [[0, -0.035, 0.072, 0.12, 0.042], [0.45, -0.035, 0.062, 0.108, 0.04], [0.8, -0.022, 0.044, 0.078, 0.034], [1, 0, 0.031, 0.033, 0.026]], pelage, { n: 20, m: 20, ca: 0.03, cb: 0.015, plat: 0.55 })]);
    const geoJambe = fondre([
      segment([0, 0], AR[1], [[0, 0, 0.036, 0.056, 0.03], [0.35, 0, 0.028, 0.043, 0.026], [1, 0, 0.02, 0.021, 0.019]], basFeu(0.6), { ...MB, ca: 0.02, cb: 0.012 }),
      [BL, patte, [AR[1][0] - 0.017, AR[1][1] + 0.01, 0], [0, 0, 0], [0.016, 0.019, 0.015]],
    ]);
    const geoPiedAr = fondre([
      segment([0, 0], [0.008, -0.105], [[0, 0, 0.021, 0.021, 0.02], [1, 0, 0.018, 0.018, 0.018]], (t) => (t > 0.45 ? chaussette : patte), { n: 12, m: 16, ca: 0.012, cb: 0.01, plat: 0.6 }),
      ...piedDeChat(chaussette, AR[2]),
    ]);
    const jambe = (P, z, haut, bas, pied, V) => {
      const a = new THREE.Group();
      a.position.set(P[0], P[1], z);
      b.add(a);
      piece(haut, a);
      const k = new THREE.Group();
      k.position.set(V[0][0], V[0][1], 0);
      a.add(k);
      piece(bas, k);
      const o = new THREE.Group();
      o.position.set(V[1][0], V[1][1], 0);
      k.add(o);
      piece(pied, o);
      return { a, k, o };
    };
    const jambes = [
      jambe(EPAULE, 0.056, geoBras, geoAvantBras, geoPiedAv, AV),
      jambe(EPAULE, -0.056, geoBras, geoAvantBras, geoPiedAv, AV),
      jambe(HANCHE, 0.054, geoCuisse, geoJambe, geoPiedAr, AR),
      jambe(HANCHE, -0.054, geoCuisse, geoJambe, geoPiedAr, AR),
    ];
    // Le cou : un fuseau qui part du fond du poitrail et monte en biais jusqu'à la nuque, sans fanon. Une collerette légère : le poil gonfle un peu la gorge et les côtés vers la base.
    // Le groupe tourne à sa base (dans le poitrail) et porte la tête au bout.
    const cou = new THREE.Group();
    cou.position.set(BASE_COU[0], BASE_COU[1], 0);
    cou.rotation.z = PENTE_COU;
    b.add(cou);
    const Cc = fuseau([[-0.05, -0.008, 0.09, 0.105, 0.07], [0.03, -0.008, 0.078, 0.094, 0.062], [0.09, -0.004, 0.064, 0.074, 0.05], [0.135, 0, 0.056, 0.06, 0.045], [0.165, 0, 0.048, 0.05, 0.04]], { n: 20, m: 24, ca: 0.03, cb: 0.02 });
    const peauCou = (X, Y, Z) => (pal.gorge && Cc.caseDe(X, Y, Z)[1] < -0.35 ? pal.poitrail : pelage);
    // Le foulard noué : une bande autour du cou, la pointe qui tombe sur le poitrail. Le collier : une bande de cuir et sa plaque.
    // La pointe tombe vers le bas du monde, un peu en avant, le long du poitrail : cette direction, ramenée dans le repère du cou.
    const [, hC, , wC] = Cc.sec(0.045), cP = Math.cos(PENTE_COU), sP = Math.sin(PENTE_COU), chute = [cP * 0.24 - sP * 0.97, -sP * 0.24 - cP * 0.97];
    const parure = [
      ...(pal.foulard ? [
        [cyl(1, 1, 16), pal.foulard, [0.045, 0, 0], [0, 0, -Math.PI / 2], [hC + 0.008, 0.034, wC + 0.008]],
        [PYR, pal.foulard, [0.045 + chute[0] * 0.042, -hC - 0.004 + chute[1] * 0.042, 0], [0, 0, ang(chute) - Math.PI / 2], [0.012, 0.085, 0.048]],
      ] : []),
      ...(pal.collier ? [
        [cyl(1, 1, 16), pal.collier, [0.06, 0, 0], [0, 0, -Math.PI / 2], [hC + 0.005, 0.022, wC + 0.005]],
        [BL, "#d6aa45", [0.058, -hC - 0.013, 0], [0, 0, 0], [0.011, 0.005, 0.011]],
      ] : []),
    ];
    piece(fondre([[Cc.geo, peauCou], ...parure]), cou);
    // La tête : front plein, crâne large et plat entre les oreilles, stop léger, museau un peu plus court que le crâne, parallèle à lui et bien rempli (un bouvier, pas un lévrier) ;
    // la mâchoire dessous, la truffe au bout. Le groupe tourne à la nuque.
    const tete = new THREE.Group();
    tete.position.set(LONG_COU, 0, 0);
    tete.rotation.order = "ZYX";
    tete.rotation.z = -PENTE_COU;
    cou.add(tete);
    const Tt = fuseau([
      [-0.03, 0.032, 0.05, 0.047, 0.04],
      [0.0, 0.032, 0.064, 0.06, 0.052],
      [0.04, 0.032, 0.066, 0.062, 0.057],
      [0.07, 0.028, 0.056, 0.056, 0.049],
      [0.092, 0.018, 0.041, 0.05, 0.037],
      [0.13, 0.016, 0.034, 0.042, 0.031],
      [0.152, 0.016, 0.029, 0.034, 0.026],
    ], { n: 28, m: 24, ca: 0.012, cb: 0.012 });
    const levre = pal.levre || ventre;
    // Le pelage de la tête, case par case : la liste blanche sur le front, le museau (son chanfrein parfois sombre) et les lèvres, les joues feu.
    const peauTete = (X, Y, Z) => {
      const [x, ny, nz] = Tt.caseDe(X, Y, Z);
      if (pal.liste && x > 0.0 && x < 0.105 && nz < 0.4 && ny > 0.6) return pal.poitrail;
      if (x > 0.085) return ny < -0.3 ? levre : pal.chanfrein && ny > 0.75 && x < 0.14 ? pal.chanfrein : museau;
      if (pal.joue && ny < 0.15 && x > 0.02) return pal.joue;
      return pelage;
    };
    const Tm = fuseau([[0.035, -0.022, 0.012, 0.016, 0.03], [0.09, -0.026, 0.011, 0.012, 0.024], [0.135, -0.022, 0.009, 0.009, 0.017]], { n: 14, m: 16, ca: 0.01, cb: 0.012 });
    piece(fondre([
      [Tt.geo, peauTete],
      [Tm.geo, levre],
      [BL, nez, [0.16, 0.036, 0], [0, 0, 0], [0.017, 0.015, 0.021]],
      ...[1, -1].flatMap((s) => [
        [SP, OEIL, [0.068, 0.056, 0.04 * s], [0, 0.5 * s, 0], [0.011, 0.012, 0.009]],
        [SP, "#ffffff", [0.075, 0.061, 0.044 * s], [0, 0, 0], [0.0035, 0.0035, 0.0035]],
        ...(pal.sourcil ? [[SP, pal.sourcil, [0.064, 0.077, 0.035 * s], [0, 0.4 * s, 0], [0.012, 0.007, 0.009]]] : []),
      ]),
    ]), tete);
    // Les oreilles : dressées (moyennes, larges à la base, la conque tournée vers l'avant) ou tombantes (dressées aux deux tiers, la pointe repliée vers l'avant). Chacune tourne à sa base.
    const geoOreille = pal.oreilles === "tombantes"
      ? fondre([[CONE, oreille, [0, 0.03, 0], [0, 0, 0], [0.013, 0.06, 0.034]], [CONE, oreille, [0.02, 0.046, 0], [0, 0, -2.0], [0.008, 0.032, 0.026]]])
      : fondre([[CONE, oreille, [0, 0.036, 0], [0, 0, 0], [0.014, 0.072, 0.04]], [CONE, pal.conque || ventre, [0.009, 0.029, 0], [0, 0, 0], [0.006, 0.055, 0.027]]]);
    const oreilles = [1, -1].map((s) => {
      const o = piece(geoOreille, tete, false);
      o.position.set(-0.002, 0.07, 0.04 * s);
      return o;
    });
    const langue = piece(fondre([[BL, "#d96b7c", [0, 0, 0], [0, 0, -0.35], [0.03, 0.006, 0.014]]]), tete, false);
    langue.position.set(0.115, -0.038, 0);
    langue.visible = false;
    // La queue : deux tronçons en fuseau, fine à l'attache puis fournie en vraie brosse (le poil plus long dessous), en pointe au bout ; le premier balaie, le second se courbe.
    // Les deux bouts qui se touchent sont des dômes profonds : la jointure reste ronde quand elle plie. Elle descend jusqu'au jarret.
    const queue = new THREE.Group();
    queue.position.set(-0.282, 0.497, 0);
    b.add(queue);
    piece(fondre([segment([0, 0], [-0.15, 0], [[0, 0, 0.02, 0.02, 0.019], [0.5, 0, 0.03, 0.028, 0.026], [1, 0, 0.037, 0.033, 0.03]], pelage, { n: 14, m: 14, ca: 0.015, cb: 0.034, plat: 0.4 })]), queue, false);
    const queue2 = new THREE.Group();
    queue2.position.set(-0.15, 0, 0);
    queue.add(queue2);
    piece(fondre([segment([0, 0], [-0.15, 0], [[0, 0, 0.037, 0.033, 0.03], [0.4, 0, 0.036, 0.031, 0.029], [0.78, 0, 0.024, 0.021, 0.02], [1, 0, 0.012, 0.011, 0.011]], (t) => (t > 0.72 ? pal.bout || pelage : pelage), { n: 16, m: 14, ca: 0.034, cb: 0.03, plat: 0.4 })]), queue2, false);
    racine.add(g);
    const nodes = chaine.map(([x, y]) => M(x, y));
    const [x, z] = nodes[0];
    const corps = creerCorps(x, z);
    corps.y = hauteurFine(x, z);
    return { g, b, tronc: troncMesh, cou, tete, oreilles, langue, queue, queue2, jambes, pal, c: corps, nodes, i: 0, sens: 1, a: 0, etat: "assis", temps: 2 + r() * 6, marche: 0, envie: { x: 0, z: 0, saut: false, course: false, monte: 0 }, tenu: 0, xAv: x, zAv: z, suivi: 0, posture: 0, couche: 0, repu: 0, sx, vit: 0, calme: 0, rang: null, ph: r() * 6.28, flaire: 0, regard: 0 };
  };
  const chiens = [
    // Le roux : chien de ranch, selle brune, plastron blanc de la gorge au poitrail, liste blanche, chaussettes blanches, queue en faucille, foulard rouge.
    faireChien({ pelage: "#b97b45", ventre: "#ecd5a6", selle: "#93602f", poitrail: "#f3e5c6", gorge: true, museau: "#8c5a33", levre: "#ecd5a6", nez: "#1f1712", patte: "#b97b45", chaussette: "#f1e3c2", oreille: "#8a5530", conque: "#e3c49a", foulard: "#b5342b", oreilles: "dressees", queue: "faucille", bout: "#f3e5c6", liste: true },
      [[700, 372], [640, 376], [560, 352], [470, 352], [400, 362], [330, 372], [262, 345], [215, 306]]),
    // Le noir et feu, façon kelpie : oreilles à pointe repliée, joues, sourcils, museau et bas des pattes feu, une petite tache blanche au poitrail, collier de cuir avec sa plaque.
    faireChien({ pelage: "#2f2823", ventre: "#2f2823", poitrail: "#eadcc0", plastron: "tache", museau: "#bc844d", chanfrein: "#3a2c22", levre: "#bc844d", nez: "#14100d", patte: "#bc844d", chaussette: "#bc844d", oreille: "#231d19", joue: "#bc844d", sourcil: "#bc844d", collier: "#6c4a29", oreilles: "tombantes", queue: "droite", bout: "#eadcc0" },
      [[296, 128], [360, 122], [420, 170], [470, 240], [520, 320], [580, 346]], 0.88),
  ];
  // Le perso vu par les chiens : où il est, à quelle vitesse il va, vers où il va. Sert à donner à chaque chien sa place derrière lui.
  const perso = { x: 0, z: 0, v: 0, cap: 0, vu: false };
  const ecart = (a) => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const suivrePerso = (dt, corps) => {
    if (!perso.vu) { perso.x = corps.x; perso.z = corps.z; perso.vu = true; }
    const dx = corps.x - perso.x, dz = corps.z - perso.z, v = Math.hypot(dx, dz) / Math.max(dt, 0.001);
    perso.x = corps.x;
    perso.z = corps.z;
    if (v > 14) { perso.v = 0; return; }
    perso.v += (v - perso.v) * Math.min(1, dt * 6);
    if (v > 0.7) perso.cap = versAngle(perso.cap, Math.atan2(dz, dx), Math.min(1, dt * 1.6));
  };
  // Chacun sa place : deux chiens se mettent de part et d'autre, derrière le perso, chacun du côté d'où il vient, et gardent leur côté.
  let nSuivants = 0;
  const repartir = () => {
    const sv = chiens.filter((q) => q.etat === "suit");
    if (!sv.length) { nSuivants = 0; return; }
    if (sv.length === nSuivants && sv.every((q) => q.rang !== null)) return;
    if (!nSuivants && perso.v < 0.5) {
      const mx = sv.reduce((s, q) => s + q.c.x, 0) / sv.length, mz = sv.reduce((s, q) => s + q.c.z, 0) / sv.length;
      perso.cap = Math.atan2(perso.z - mz, perso.x - mx);
    }
    nSuivants = sv.length;
    const derriere = perso.cap + Math.PI;
    sv.map((q) => [q, ecart(Math.atan2(q.c.z - perso.z, q.c.x - perso.x) - derriere)]).sort((a, b) => a[1] - b[1]).forEach(([q], i) => { q.rang = i - (sv.length - 1) / 2; });
  };
  const PLACE = 2.3, ECARTE = 1.6, DIST_CHIENS = 1.5;

  // Le chemin d'un chien vers un but : tout droit si rien ne gêne, sinon par le chercheur des gens (contourner un porche, une maison, une barrière).
  // Un seul chemin calculé par image pour tous les chiens ; on garde le sien tant que le but ne s'en écarte pas.
  let budgetChemin = 1;
  const etapeVers = (q, vise, dt) => {
    q.trajetAge = (q.trajetAge ?? 99) + dt;
    if (!gens || !gens.pret || gens.voit(q.c.x, q.c.z, vise[0], vise[1])) { q.trajet = null; return vise; }
    const fin = q.trajet && q.trajet[q.trajet.length - 1];
    if ((!q.trajet || Math.hypot(fin[0] - vise[0], fin[1] - vise[1]) > 2.5 || q.trajetAge > 5) && budgetChemin > 0) {
      budgetChemin -= 1;
      q.trajet = gens.trouve(q.c.x, q.c.z, vise[0], vise[1]);
      q.iT = 1;
      q.trajetAge = 0;
    }
    if (!q.trajet || q.trajet.length < 2) return vise;
    // Le point suivant : on saute ceux qu'on voit déjà en ligne droite.
    while (q.iT < q.trajet.length - 1 && (Math.hypot(q.trajet[q.iT][0] - q.c.x, q.trajet[q.iT][1] - q.c.z) < 0.6 || gens.voit(q.c.x, q.c.z, ...q.trajet[q.iT + 1]))) q.iT += 1;
    return q.trajet[Math.min(q.iT, q.trajet.length - 1)];
  };

  const majChien = (q, dt, t, corps) => {
    const dj = Math.hypot(corps.x - q.c.x, corps.z - q.c.z);
    q.g.visible = dj < 110;
    if (dj >= 110 && q.etat !== "trotte") return;
    q.temps -= dt;
    q.repu = Math.max(0, q.repu - dt);
    q.envie.x = q.envie.z = 0;
    q.envie.course = false;
    let vise = null, vit = 0;
    // Quelqu'un passe : il regarde, remue la queue ; une fois sur trois, il vient voir ; une fois sur quatre, il aboie un peu, puis s'en désintéresse. Mais pas sur les planchers ni les échelles.
    if (q.etat !== "suit" && q.etat !== "aboie" && q.etat !== "accompagne" && dj < 6.5 && !q.repu && corps.y < 1) {
      q.repu = 40;
      const u = r();
      if (u < 0.36) { q.etat = "suit"; q.temps = 14 + r() * 22; q.rang = null; }
      else if (u < 0.6) { q.etat = "aboie"; q.temps = 1.8 + r() * 2.2; q.jappe = 0; }
    }
    if (q.etat === "suit") {
      if (dj > 34 || q.temps <= 0 || corps.y > 2) { q.etat = "trotte"; q.temps = 30; q.rang = null; } else {
        // Il rejoint sa place derrière le perso ; une fois dessus, il n'en bouge plus tant que le perso reste là.
        const a = perso.cap + Math.PI + (q.rang ?? 0) * ECARTE, px = perso.x + Math.cos(a) * PLACE, pz = perso.z + Math.sin(a) * PLACE;
        const ds = Math.hypot(px - q.c.x, pz - q.c.z);
        if (ds > (perso.v > 0.5 ? 0.5 : 1.4)) {
          vise = [px, pz];
          vit = ds > 8 ? 1 : ds > 4 ? 0.7 : ds > 2 ? 0.5 : 0.34;
        }
      }
    } else if (q.etat === "accompagne") {
      /* Il a adopté un passant (directeur.js) : il trotte derrière lui, un peu de côté, s'arrête quand il s'arrête ; au bout d'un moment, ou s'il entre quelque part, il retourne à ses affaires. */
      const m = q.maitre;
      if (!m || m.cache || q.temps <= 0 || Math.hypot(m.x - q.c.x, m.z - q.c.z) > 30) { q.etat = "trotte"; q.temps = 30; q.maitre = null; }
      else {
        const v = Math.hypot(m.vx, m.vz);
        if (v > 0.2) { q.capM = Math.atan2(m.vz, m.vx); }
        const a = (q.capM ?? 0) + Math.PI + 0.45, px = m.x + Math.cos(a) * 1.5, pz = m.z + Math.sin(a) * 1.5, ds = Math.hypot(px - q.c.x, pz - q.c.z);
        if (ds > (v > 0.3 ? 0.4 : 1.1)) { vise = [px, pz]; vit = ds > 5 ? 0.85 : ds > 2 ? 0.55 : 0.38; }
      }
    } else if (q.etat === "aboie") {
      // Planté face au perso, il aboie par petites salves ; puis il renifle par terre et s'en va.
      q.jappe += dt;
      if (q.temps <= 0 || dj > 12) { q.etat = "debout"; q.temps = 2 + r() * 2.5; }
    } else if (q.etat === "trotte") {
      const n = q.nodes[q.i];
      vise = n;
      vit = 0.42;
      // De temps en temps, une odeur : il s'arrête, le nez au sol.
      q.tOdeur = (q.tOdeur ?? 10 + r() * 20) - dt;
      if (q.tOdeur <= 0) { q.tOdeur = 15 + r() * 30; q.etat = "debout"; q.temps = 2 + r() * 3; vise = null; }
      else if (Math.hypot(n[0] - q.c.x, n[1] - q.c.z) < 1.4 || q.temps <= 0) {
        q.i += q.sens;
        if (q.i >= q.nodes.length || q.i < 0) { q.sens = -q.sens; q.i = Math.max(0, Math.min(q.nodes.length - 1, q.i + q.sens * 2)); }
        q.trajet = null;
        const u = r();
        if (u < 0.3) { q.etat = "assis"; q.temps = 5 + r() * 14; } else if (u < 0.52) { q.etat = "couche"; q.temps = 12 + r() * 30; } else if (u < 0.7) { q.etat = "debout"; q.temps = 3 + r() * 5; } else q.temps = 30;
        vise = null;
      }
    } else if (q.temps <= 0) { q.etat = "trotte"; q.temps = 30; }
    // Deux chiens trop proches s'écartent ; un chien trop près du perso ou d'un passant lui laisse la place. Un chien qui dormait là se lève pour céder.
    let sx = 0, sz = 0;
    for (const o of chiens) {
      if (o === q) continue;
      let dx = q.c.x - o.c.x, dz = q.c.z - o.c.z, d = Math.hypot(dx, dz);
      if (d >= DIST_CHIENS) continue;
      if (d < 0.03) { const a = chiens.indexOf(q) * 2.4 + 1; dx = Math.cos(a); dz = Math.sin(a); d = 1; }
      const f = (1 - Math.min(d, DIST_CHIENS) / DIST_CHIENS) * 1.5;
      sx += (dx / d) * f;
      sz += (dz / d) * f;
    }
    if ((q.etat === "suit" || q.etat === "aboie") && dj < DIST_CHIENS && dj > 0.01) {
      const f = (1 - dj / DIST_CHIENS) * 1.2;
      sx += ((q.c.x - corps.x) / dj) * f;
      sz += ((q.c.z - corps.z) / dj) * f;
    }
    if (gens) for (const o of gens.liste) {
      if (o.cache) continue;
      const dx = q.c.x - o.x, dz = q.c.z - o.z, d = Math.hypot(dx, dz);
      if (d < 0.9 && d > 0.01 && Math.abs(o.y - q.c.y) < 1) { const f = (1 - d / 0.9) * 1.3; sx += (dx / d) * f; sz += (dz / d) * f; }
    }
    // Une voiture qui vient : il se range sur le côté.
    const vv = voitureVient(q.c.x, q.c.z);
    if (vv) { sx += vv.nx * vv.s * 1.4; sz += vv.nz * vv.s * 1.4; }
    const pousse = Math.hypot(sx, sz);
    if (pousse > 0.2 && (q.etat === "assis" || q.etat === "couche")) { q.etat = "debout"; q.temps = 2.5 + r() * 2; }
    if (vise) {
      const but = etapeVers(q, vise, dt);
      const dx = but[0] - q.c.x, dz = but[1] - q.c.z, d = Math.hypot(dx, dz) || 1;
      q.envie.x = (dx / d) * vit;
      q.envie.z = (dz / d) * vit;
    } else q.trajet = null;
    if (pousse > 0.05 && q.etat !== "assis" && q.etat !== "couche") {
      q.envie.x += sx;
      q.envie.z += sz;
      const m = Math.hypot(q.envie.x, q.envie.z);
      if (m > 1.2) { q.envie.x *= 1.2 / m; q.envie.z *= 1.2 / m; }
    }
    const em = Math.hypot(q.envie.x, q.envie.z);
    if (em > 0.08) {
      // Il tourne avant de partir : s'il doit faire demi-tour, il le fait presque sur place, au lieu de filer à reculons.
      const vers = cap(q.envie.x, q.envie.z), al = Math.cos(ecart(vers - q.a));
      q.a = versAngle(q.a, vers, Math.min(1, dt * (al < 0 ? 9 : 6)));
      const k = 0.12 + 0.88 * Math.max(0, Math.cos(ecart(vers - q.a))) ** 2;
      q.envie.x *= k; q.envie.z *= k;
    } else if (q.etat === "suit" || q.etat === "aboie" || (q.etat === "debout" && dj < 6)) {
      // À l'arrêt près du perso, il se tourne vers lui, doucement (vite s'il aboie).
      const v = cap(corps.x - q.c.x, corps.z - q.c.z);
      if (Math.abs(ecart(v - q.a)) > (q.etat === "aboie" ? 0.15 : 0.7)) q.a = versAngle(q.a, v, Math.min(1, dt * (q.etat === "aboie" ? 5 : 1.8)));
    }
    pas(q.c, q.envie, solidesPres(q), Math.min(dt, 0.1));
    const parcouru = Math.hypot(q.c.x - q.xAv, q.c.z - q.zAv);
    q.xAv = q.c.x;
    q.zAv = q.c.z;
    const vitesse = parcouru / Math.max(dt, 0.001);
    // Coincé : il cherche un autre chemin ; s'il bute encore, il renonce (il s'assoit, ou passe au repère suivant). Plus de petits sauts de côté.
    if (vise && vitesse < 0.1) {
      q.tenu += dt;
      if (q.tenu > 1.2) {
        q.tenu = 0;
        q.trajet = null;
        q.trajetAge = 99;
        q.coinces = (q.coinces || 0) + 1;
        if (q.coinces > 2) {
          q.coinces = 0;
          if (q.etat === "suit") { q.etat = "assis"; q.temps = 4 + r() * 5; q.rang = null; } else q.i = Math.max(0, Math.min(q.nodes.length - 1, q.i + q.sens));
        }
      }
    } else { q.tenu = 0; if (vitesse > 0.3) q.coinces = 0; }
    q.calme = q.etat === "suit" && !vise && em < 0.05 ? q.calme + dt : 0;
    q.vit += (vitesse - q.vit) * Math.min(1, dt * 8);
    q.marche += Math.min(vitesse, 3.2) * dt * 7.2;

    // La posture : debout, assis, couché. On passe de l'une à l'autre sans à-coup. Un chien qui suit et attend s'assoit au bout de quelques secondes.
    const k = Math.min(1, dt * 5);
    q.posture += (((q.etat === "assis" || q.calme > 3.5) ? 1 : 0) - q.posture) * k;
    q.couche += ((q.etat === "couche" ? 1 : 0) - q.couche) * k;
    const pp = q.posture, ll = q.couche, ss = Math.max(0, 1 - pp - ll);
    const bouge = Math.min(1, q.vit * 1.5), A = bouge * ss;
    const os = Math.sin(q.marche);
    const pres = dj < 9;
    const { assis, couche } = poses;
    // Le tronc : assis, il bascule autour de la fesse posée au sol ; couché, il descend sur la poitrine ; au trot, il tangue à peine et rebondit à chaque appui. Il respire.
    const th = assis.th * pp, co = Math.cos(th), si = Math.sin(th), [fx, fy] = FESSE;
    q.b.rotation.set(0, os * 0.03 * A, th + Math.sin(q.marche * 2) * 0.02 * A);
    q.b.position.set(fx - (fx * co - fy * si), fy - (fy - assis.sol) * pp - (fx * si + fy * co) - couche.bas * ll + Math.abs(os) * 0.016 * A, 0);
    const souffle = Math.sin(t * (pres ? 3.4 : 2.1) + q.ph) * 0.012 * (1 + pp + ll);
    q.tronc.scale.set(1, 1 + souffle, 1 + souffle * 0.7);
    // Les pattes : au trot, en diagonale. Devant, le carpe se replie quand la patte revient ; derrière, le grasset et le jarret se plient. Assis ou couché, chaque articulation prend sa place.
    for (let i = 0; i < 4; i += 1) {
      const j = q.jambes[i], devant = i < 2, ph = q.marche + (i === 0 || i === 3 ? 0 : Math.PI) + (devant ? 0 : 0.35), sn = Math.sin(ph), cs = Math.max(0, Math.cos(ph));
      const pa = assis.j[devant ? 0 : 1], pc = couche.j[devant ? 0 : 1];
      j.a.rotation.z = sn * (devant ? 0.5 : 0.45) * A + pa[0] * pp + pc[0] * ll;
      j.k.rotation.z = (devant ? cs * 0.25 : -cs * 0.5) * A + pa[1] * pp + pc[1] * ll;
      j.o.rotation.z = (devant ? -cs * 1.0 : cs * 0.5) * A + pa[2] * pp + pc[2] * ll;
    }
    // Il regarde celui qui passe ; il flaire le sol quand il s'arrête ; sa queue et ses oreilles disent le reste. Le cou porte le gros du geste, la tête le finit.
    q.flaire += (((q.etat === "debout" || (q.etat === "trotte" && bouge < 0.3)) && (!pres || q.repu > 25) ? Math.max(0, Math.sin(t * 0.9 + q.ph)) ** 0.6 : 0) - q.flaire) * Math.min(1, dt * 4);
    const veut = pres ? ecart(cap(corps.x - q.c.x, corps.z - q.c.z) - q.a) : Math.sin(t * 0.3 + q.sx) * 0.3 + Math.sin(t * 0.77 + q.ph) * 0.2;
    q.regard += (Math.max(-1.1, Math.min(1.1, veut)) - q.regard) * Math.min(1, dt * 5);
    const dors = 0.5 + 0.5 * Math.sin(t * 0.07 + q.ph), fl = q.flaire * ss;
    // Il aboie : par salves de trois, le cou tendu, le nez qui se relève à chaque coup, la queue raide et haute.
    const pj = (q.jappe ?? 0) % 0.42, jappe = q.etat === "aboie" && Math.floor((q.jappe ?? 0) / 0.42) % 4 !== 3 && pj < 0.15 ? Math.sin((pj / 0.15) * Math.PI) : 0, aboie = q.etat === "aboie" ? 1 : 0;
    // n : le cou se lève (+) ou s'abaisse (-) ; h : où pointe le nez, par rapport à l'horizontale du sol (assis, la tête reste droite quand le tronc bascule).
    const n = -0.1 * bouge * ss - 1.45 * fl + assis.cou * pp + ll * (-0.3 - 0.5 * dors * dors) + aboie * 0.12 + jappe * 0.1;
    const h = ss * (-0.1 - 0.06 * bouge + Math.sin(t * 1.3) * 0.02) - 0.75 * fl - th + ll * (0.05 - 0.35 * dors * dors) + jappe * 0.3;
    q.cou.rotation.set(0, q.regard * 0.6, PENTE_COU + n);
    q.tete.rotation.set(pres ? Math.sin(t * 0.8 + q.ph) * 0.12 : 0, q.regard * 0.4, h - PENTE_COU - n);
    const vif = pres ? 1 : 0, fau = q.pal.queue === "faucille";
    // La queue pend au repos en légère courbe, se tient à mi-hauteur au trot, se relève et bat quand il est content ; la faucille du roux se recourbe vers le haut. Couché, elle s'enroule sur le côté.
    q.queue.rotation.y = Math.sin(t * (vif ? 14 : bouge > 0.2 ? 6 : 2) + q.ph) * (vif ? 0.55 : bouge > 0.2 ? 0.2 : 0.08) * (1 - ll) * (1 - 0.85 * aboie) + 0.8 * ll;
    q.queue.rotation.z = ss * (vif ? (fau ? 0.1 : 0.4) : 1.05 - 0.4 * bouge) * (1 - 0.7 * aboie) - 0.62 * pp + 0.75 * ll;
    q.queue2.rotation.z = ss * (vif && fau ? -0.75 : -0.25) + Math.sin(t * 5 + q.ph) * 0.06 * vif - 0.45 * ll - 0.1 * pp;
    // Les oreilles : dressées quand on les regarde, couchées en arrière au trot ; les tombantes ballottent.
    for (let i = 0; i < 2; i += 1) {
      const s = i === 0 ? 1 : -1, o = q.oreilles[i];
      if (q.pal.oreilles === "tombantes") o.rotation.set(s * (0.35 + 0.1 * vif), 0, 0.05 + Math.sin(q.marche + i) * 0.15 * A - 0.2 * vif);
      else o.rotation.set(s * (0.28 - 0.1 * vif), 0, 0.15 - 0.15 * vif + 0.45 * A + 0.15 * ll);
    }
    q.langue.visible = bouge > 0.45 || (q.etat === "suit" && dj < 8) || jappe > 0.3;
    if (q.langue.visible) q.langue.scale.set(1, 1 + Math.sin(t * 13) * 0.35, 1);
    q.g.position.set(q.c.x, q.c.yVu ?? q.c.y, q.c.z);
    q.g.rotation.y = q.a;
  };

  // ---------------------------------------------------------------- les corbeaux, sur les poteaux et le faîte de la grange
  const corpsC = fondre([
    [SP, "#1f1d22", [0, 0, 0], [0, 0, 0.14], [0.13, 0.075, 0.07]],
    [SP, "#1f1d22", [0.115, 0.05, 0], [0, 0, 0], [0.052, 0.05, 0.046]],
    [CO, "#2d2a26", [0.175, 0.045, 0], [0, 0, -Math.PI / 2], [0.016, 0.06, 0.014]],
    [BO, "#17151a", [-0.17, -0.03, 0], [0, 0, 0.12], [0.15, 0.012, 0.06]],
    [CY, "#17151a", [0.0, -0.09, 0.025], [0, 0, 0], [0.007, 0.07, 0.007]],
    [CY, "#17151a", [0.0, -0.09, -0.025], [0, 0, 0], [0.007, 0.07, 0.007]],
  ]);
  const aile = fondre([[BO, "#17151a", [0, 0, 0.14], [0, 0, 0], [0.11, 0.01, 0.26]]]);
  const G0 = P.GRANGE;
  const perchoirs = [
    ...P.POTEAUX.map((c) => { const [x, z] = M(c.x, c.y); return [x, P.HAUT_POTEAU + 0.13, z]; }),
    [G0.x0 + 3, G0.hFaite + 0.13, G0.zc], [G0.x0 + 8, G0.hFaite + 0.13, G0.zc], [G0.x1 - 4, G0.hFaite + 0.13, G0.zc],
  ];
  const corbeaux = [0, 2, 3, 5, 7, 9].map((i, n) => {
    const g = new THREE.Group();
    piece(corpsC, g);
    const ailes = [1, -1].map((s) => {
      const m = piece(aile, g);
      m.position.set(0, 0.035, 0.03 * s);
      m.scale.z = s;
      m.visible = false;
      return m;
    });
    g.scale.setScalar(1.25);
    racine.add(g);
    const p = perchoirs[i % perchoirs.length];
    g.position.set(p[0], p[1], p[2]);
    return { g, ailes, p, a: r() * 6.28, vole: false, u: 0, de: p, vers: p, milieu: p, duree: 1, attend: 15 + r() * 90, tourne: 2 + r() * 6, n };
  });
  const majCorbeau = (q, dt, t, corps) => {
    if (q.vole) {
      q.u += dt / q.duree;
      const u = Math.min(1, q.u), i = 1 - u;
      const x = i * i * q.de[0] + 2 * i * u * q.milieu[0] + u * u * q.vers[0];
      const y = i * i * q.de[1] + 2 * i * u * q.milieu[1] + u * u * q.vers[1];
      const z = i * i * q.de[2] + 2 * i * u * q.milieu[2] + u * u * q.vers[2];
      q.a = versAngle(q.a, cap(x - q.g.position.x, z - q.g.position.z), Math.min(1, dt * 5));
      q.g.position.set(x, y, z);
      q.g.rotation.set(0, q.a, 0);
      const bat = Math.sin(t * 15 + q.n) * 0.75 * (u > 0.82 ? 0.6 : 1) + 0.1;
      q.ailes[0].rotation.x = -bat;
      q.ailes[1].rotation.x = bat;
      if (u >= 1) {
        q.vole = false;
        q.p = q.vers;
        for (const a of q.ailes) a.visible = false;
        q.attend = 25 + r() * 120;
      }
      return;
    }
    q.attend -= dt;
    q.tourne -= dt;
    if (q.tourne <= 0) { q.tourne = 1.2 + r() * 6; q.a += (r() - 0.5) * 2.4; q.g.rotation.y = q.a; }
    const dj = Math.hypot(corps.x - q.p[0], corps.z - q.p[2]);
    if (q.attend <= 0 || (dj < 5 && corps.y > q.p[1] - 10)) {
      const libres = perchoirs.filter((p) => p !== q.p && !corbeaux.some((c) => c.p === p || c.vers === p));
      if (!libres.length) { q.attend = 20; return; }
      const v = libres[Math.floor(r() * libres.length)];
      q.de = [q.g.position.x, q.g.position.y, q.g.position.z];
      q.vers = v;
      const L = Math.hypot(v[0] - q.de[0], v[2] - q.de[2]);
      q.milieu = [(q.de[0] + v[0]) / 2 + (r() - 0.5) * L * 0.4, Math.max(q.de[1], v[1]) + 6 + L * 0.1, (q.de[2] + v[2]) / 2 + (r() - 0.5) * L * 0.4];
      q.duree = Math.max(3, L / 8);
      q.u = 0;
      q.vole = true;
      for (const a of q.ailes) a.visible = true;
    }
  };

  // ---------------------------------------------------------------- le vent : le linge, l'enseigne
  /* Le vent de la météo (meteo.js, VENT) et ses rafales, là où pend chaque chose : le linge se soulève sous le vent, du côté où il va, d'autant
     plus haut qu'il souffle (il pend par temps calme, presque à l'horizontale au vent de poussière) ; l'enseigne penche et se balance, poussée
     à chaque front de rafale qui passe. Chacun garde le repère de sa face (nx, nz) et de sa longueur (tx, tz), dans le monde. */
  const toiles = [], balances = [];
  const face = (o) => {
    o.getWorldQuaternion(quat);
    v1.set(0, 0, 1).applyQuaternion(quat);
    v2.set(1, 0, 0).applyQuaternion(quat);
    const ln = Math.hypot(v1.x, v1.z) || 1, lt = Math.hypot(v2.x, v2.z) || 1;
    const r = { nx: v1.x / ln, nz: v1.z / ln, tx: v2.x / lt, tz: v2.z / lt };
    o.getWorldPosition(v1);
    return Object.assign(r, { wx: v1.x, wz: v1.z });
  };
  scene.traverse((o) => {
    if (o.userData.toile) {
      const q = o.geometry.attributes.position;
      toiles.push({ m: o, q, x0: Float32Array.from({ length: q.count }, (_, i) => q.getX(i)), y0: Float32Array.from({ length: q.count }, (_, i) => q.getY(i)), z0: Float32Array.from({ length: q.count }, (_, i) => q.getZ(i)), l: o.geometry.parameters?.width ?? o.userData.toile.l, h: o.geometry.parameters?.height ?? o.userData.toile.h, ph: toiles.length * 1.37, ...face(o), leve: 0, biais: 0, bat: 0 });
    }
    if (o.userData.balance) balances.push({ o, ph: balances.length * 2.1, ...face(o), a: 0, w: 0 });
  });
  // Combien une toile se lève pour une force du vent sur sa face : presque rien à la brise de chaleur, un tiers d'angle droit à la brise, presque l'horizontale au grand vent.
  const leveDe = (f) => 1.45 * (1 - Math.exp(-2.4 * Math.pow(Math.max(0, f), 1.5)));
  /* Les normales d'une toile qui bat, à chaque image : le calcul même de three (computeVertexNormals puis normalizeNormals, géométrie indexée),
     opération pour opération et dans le même ordre, mais droit dans les tableaux, sans passer par ses vecteurs ni par setXYZ. Les mêmes
     nombres au bit près, en trois fois moins de temps. */
  const normalesDeToile = (geo) => {
    const P = geo.attributes.position.array, na = geo.attributes.normal, N = na.array, I = geo.index.array;
    N.fill(0);
    for (let i = 0, il = geo.index.count; i < il; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      const bx = P[b], by = P[b + 1], bz = P[b + 2];
      const cbx = P[c] - bx, cby = P[c + 1] - by, cbz = P[c + 2] - bz;
      const abx = P[a] - bx, aby = P[a + 1] - by, abz = P[a + 2] - bz;
      const x = cby * abz - cbz * aby, y = cbz * abx - cbx * abz, z = cbx * aby - cby * abx;
      const nax = N[a] + x, nay = N[a + 1] + y, naz = N[a + 2] + z;
      const nbx = N[b] + x, nby = N[b + 1] + y, nbz = N[b + 2] + z;
      const ncx = N[c] + x, ncy = N[c + 1] + y, ncz = N[c + 2] + z;
      N[a] = nax; N[a + 1] = nay; N[a + 2] = naz;
      N[b] = nbx; N[b + 1] = nby; N[b + 2] = nbz;
      N[c] = ncx; N[c + 1] = ncy; N[c + 2] = ncz;
    }
    for (let i = 0; i < N.length; i += 3) {
      const x = N[i], y = N[i + 1], z = N[i + 2], k = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
      N[i] = x * k; N[i + 1] = y * k; N[i + 2] = z * k;
    }
    na.needsUpdate = true;
  };
  const majVent = (t, dt, corps) => {
    const dl = Math.min(1, dt * 3), vx = VENT.x, vz = VENT.z;
    for (const c of toiles) {
      if (Math.hypot(c.wx - corps.x, c.wz - corps.z) > 60) continue;
      const F = forceEn(c.wx, c.wz);
      // Le vent de face soulève la toile ; celui qui file le long de la corde la fait pencher de côté et battre davantage.
      const dn = vx * c.nx + vz * c.nz, dtg = vx * c.tx + vz * c.tz;
      const viseLeve = leveDe(F * (0.25 + 0.75 * Math.abs(dn))) * Math.max(-1, Math.min(1, dn * 4));
      // Elle met un instant à monter sous la rafale, et retombe plus doucement.
      c.leve += (viseLeve - c.leve) * (Math.abs(viseLeve) > Math.abs(c.leve) ? dl : dl * 0.6);
      c.biais += (Math.max(-0.4, Math.min(0.4, dtg * F * 0.6)) - c.biais) * dl;
      c.bat += dt * (2.2 + 7 * F);
      const amp = (0.03 + 0.3 * F) * (0.7 + 0.5 * (1 - Math.abs(dn)));
      const Q = c.q.array;
      for (let i = 0; i < c.q.count; i += 1) {
        const u = c.x0[i] / c.l + 0.5, v = Math.max(0, (c.h / 2 - c.y0[i]) / c.h);
        // La toile pend de la corde : chaque point, à la profondeur d sous elle, tourne autour de la corde ; le bas plus que le haut, et le battement court du haut vers le bas.
        const d = v * c.h;
        const th = c.leve * (0.55 + 0.45 * v) + amp * v * (Math.sin(c.bat + u * 5 - v * 4 + c.ph) + 0.5 * Math.sin(c.bat * 1.9 + u * 11 + v * 3 + c.ph * 2));
        const sh = Math.sin(th), ch = Math.cos(th);
        Q[i * 3] = c.x0[i] + d * c.biais * ch;
        Q[i * 3 + 1] = c.h / 2 - d * ch;
        Q[i * 3 + 2] = c.z0[i] * ch + d * sh;
      }
      c.q.needsUpdate = true;
      normalesDeToile(c.m.geometry);
    }
    // L'enseigne : un pendule (soixante-dix centimètres, une seconde et demie l'aller-retour), que le vent penche sous lui et que chaque rafale relance.
    const w0 = 4.1;
    for (const b of balances) {
      const F = forceEn(b.wx, b.wz), dn = vx * b.nx + vz * b.nz;
      // rotation.x négative : le bas de l'enseigne part vers sa face (+z). Elle est lourde : un quart d'angle droit au plus.
      const vise = -0.42 * (1 - Math.exp(-3 * (F * dn) ** 2)) * Math.sign(dn) + F * 0.05 * (Math.sin(t * 2.3 + b.ph) + 0.6 * Math.sin(t * 3.7 + b.ph * 1.7));
      b.w += (-w0 * w0 * (b.a - vise) - 2 * 0.12 * w0 * b.w) * dt;
      b.a += b.w * dt;
      b.o.rotation.x = b.a;
    }
  };

  return {
    chiens,
    // Un chien suit quelqu'un de la ville un moment (directeur.js).
    accompagner(c, q, duree) { c.etat = "accompagne"; c.maitre = q; c.temps = duree; c.rang = null; c.capM = Math.atan2(q.vz, q.vx); },
    poules,
    cochons,
    corbeaux,
    maj(dt, now, corps, etat) {
      const t = now / 1000, d = Math.min(dt, 0.1);
      majVoitures();
      budgetChemin = 1;
      for (const q of poules) majPoule(q, d, t, corps, etat);
      for (const q of cochons) majCochon(q, d, t, corps, etat);
      suivrePerso(d, corps);
      repartir();
      for (const q of chiens) majChien(q, d, t, corps);
      for (const q of corbeaux) majCorbeau(q, d, t, corps);
      majVent(t, d, corps);
    },
  };
}
