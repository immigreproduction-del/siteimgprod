/* Armadillo en 3D — ce qui pousse et ce qui traîne par terre. Plus aucune silhouette découpée : chaque plante a de vrais volumes, écrits en code, que la lumière modèle et que le moteur encre comme le reste de la ville.
   Les saguaros ont leurs côtes, les figuiers leurs raquettes, la sauge ses feuilles, l'herbe ses brins. Le feuillage reçoit des normales « en boule » : il se modèle comme une masse, à la manière d'un décor peint, et non comme un tas de petits plans.
   Chaque plante existe en deux finesses ; une seule liste par espèce, remplie selon la distance au joueur, un peu à chaque image.
   Ce qui pousse où suit le vrai Cholla Springs : saguaros, figuiers de Barbarie et maquis partout, cholla et chamisa par endroits, l'arbre de Josué seulement au sud-ouest, des genévriers sur les mesas ;
   à l'est, sur Mescalero et autour de MacFarlane's Ranch, un pays d'herbe planté de chênes. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import * as R from "./relief.js";
import { VENT, RAFALE_GLSL } from "./meteo.js";
import { REGLAGES_ROUTES } from "./routes.js";
import { AVANT_MATIERES } from "./rendu.js";
import { OMBRE_SEULE } from "./ombres.js";

function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const mel = (a, b, t) => a + (b - a) * t;
const hex = (s) => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; };
const melC = (a, b, t) => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];
const lisseF = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Un tirage fixé par le lieu : le même endroit donne toujours le même nombre, sans rien prendre aux suites de hasard.
const tache = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
/* La zone de secours des chênes, tant que le relief ne dit pas où ils poussent (couvert) : le dessus de Mescalero, une ellipse à l'est de la ville,
   et, moins serré, le pays autour de MacFarlane's Ranch. Par plaques : des bosquets, et des prés entre eux. */
function couvertSecours(x, z) {
  const e = Math.hypot((x - 920) / 330, (z - 120) / 230), d = Math.hypot(x - 1480, z + 240) / 380;
  if (e > 1 && d > 1) return 0;
  const k = Math.max(1 - lisseF(0.72, 1, e), 0.45 * (1 - lisseF(0.6, 1, d)));
  return k * Math.min(1, Math.max(0, (R.fbm(x * 0.007 + 13, z * 0.007 - 5, 3) - 0.26) * 3));
}

// ---------------------------------------------------------------------------------------- une forme qu'on remplit
class Forme {
  constructor() { this.p = []; this.n = []; this.c = []; this.v = []; this.i = []; }
  sommet(x, y, z, nx, ny, nz, c, vent = 0) {
    this.p.push(x, y, z);
    const l = Math.hypot(nx, ny, nz) || 1;
    this.n.push(nx / l, ny / l, nz / l);
    this.c.push(c[0], c[1], c[2]);
    this.v.push(vent);
    return this.p.length / 3 - 1;
  }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute("aVent", new THREE.Float32BufferAttribute(this.v, 1));
    g.setIndex(this.i);
    return g;
  }
}

// Une chaîne de points, rendue lisse.
function lisser(pts, n) {
  const out = [];
  const q = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let s = 0; s <= n; s += 1) {
    const f = (s / n) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const t = f - i;
    const [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)];
    const v = [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
    out.push(v);
  }
  return out;
}
/* Un tube le long d'un chemin. rayon(t) : le rayon à la position t (0 à 1) ; o.cotes : le nombre de côtes ; o.ampl : leur profondeur ; couleur(t, crete) : le ton, selon la position et si l'on est sur une côte ou dans un creux. */
function tube(F, chemin, rayon, o = {}) {
  const nb = o.rad ?? 8, cotes = o.cotes ?? 0, ampl = o.ampl ?? 0;
  const couleur = o.couleur;
  const n = chemin.length;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), T = new THREE.Vector3(), N1 = new THREE.Vector3(0, 0, 1), N2 = new THREE.Vector3();
  const base = F.p.length / 3;
  let L = 0;
  const longs = [0];
  for (let i = 1; i < n; i += 1) { L += Math.hypot(chemin[i][0] - chemin[i - 1][0], chemin[i][1] - chemin[i - 1][1], chemin[i][2] - chemin[i - 1][2]); longs.push(L); }
  for (let i = 0; i < n; i += 1) {
    A.fromArray(chemin[Math.max(0, i - 1)]);
    B.fromArray(chemin[Math.min(n - 1, i + 1)]);
    T.subVectors(B, A).normalize();
    // Un repère qui glisse sans tourner.
    N1.addScaledVector(T, -N1.dot(T));
    if (N1.lengthSq() < 1e-6) N1.set(1, 0, 0).addScaledVector(T, -T.x);
    N1.normalize();
    N2.crossVectors(T, N1);
    const t = longs[i] / L;
    const R0 = rayon(t);
    const dt = 0.02;
    const pente = (rayon(Math.min(1, t + dt)) - rayon(Math.max(0, t - dt))) / (Math.max(1e-4, (Math.min(1, t + dt) - Math.max(0, t - dt)) * L));
    for (let k = 0; k <= nb; k += 1) {
      const a = (k / nb) * Math.PI * 2;
      const cr = cotes ? Math.cos(a * cotes) : 0;
      const Rk = R0 * (1 + ampl * cr);
      const dR = cotes ? -R0 * ampl * cotes * Math.sin(a * cotes) : 0;
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = N1.x * ca + N2.x * sa, py = N1.y * ca + N2.y * sa, pz = N1.z * ca + N2.z * sa;
      const qx = -N1.x * sa + N2.x * ca, qy = -N1.y * sa + N2.y * ca, qz = -N1.z * sa + N2.z * ca;
      const k1 = dR / Math.max(Rk, 1e-4);
      const nx = px * 1 - qx * k1 - T.x * pente, ny = py - qy * k1 - T.y * pente, nz = pz - qz * k1 - T.z * pente;
      F.sommet(chemin[i][0] + px * Rk, chemin[i][1] + py * Rk, chemin[i][2] + pz * Rk, nx, ny, nz, couleur(t, cr * 0.5 + 0.5, a), o.vent ? o.vent(t) : 0);
    }
  }
  for (let i = 0; i < n - 1; i += 1) {
    for (let k = 0; k < nb; k += 1) {
      const a = base + i * (nb + 1) + k, b = a + 1, c = a + nb + 1, d = c + 1;
      F.tri(a, b, c);
      F.tri(b, d, c);
    }
  }
}
// Une petite boule déformée, à plat ou en boule.
const ICO = new THREE.IcosahedronGeometry(1, 1);
const ICO_P = (() => {
  const vus = new Map(), pts = [], idx = [];
  const p = ICO.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const cle = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!vus.has(cle)) { vus.set(cle, pts.length); pts.push([p.getX(i), p.getY(i), p.getZ(i)]); }
    idx.push(vus.get(cle));
  }
  return { pts, idx };
})();
const ICO0 = new THREE.IcosahedronGeometry(1, 0);
const ICO0_P = (() => {
  const vus = new Map(), pts = [], idx = [];
  const p = ICO0.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const cle = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!vus.has(cle)) { vus.set(cle, pts.length); pts.push([p.getX(i), p.getY(i), p.getZ(i)]); }
    idx.push(vus.get(cle));
  }
  return { pts, idx };
})();
// Plus ronde encore : les grosses masses d'un arbre vu de près, dont le contour ne doit pas montrer ses facettes.
const ICO2_P = (() => {
  const vus = new Map(), pts = [], idx = [];
  const p = new THREE.IcosahedronGeometry(1, 2).attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const cle = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!vus.has(cle)) { vus.set(cle, pts.length); pts.push([p.getX(i), p.getY(i), p.getZ(i)]); }
    idx.push(vus.get(cle));
  }
  return { pts, idx };
})();
function boule(F, cx, cy, cz, rx, ry, rz, couleur, o = {}) {
  const src = o.fin === false ? ICO0_P : ICO_P;
  const r = o.r, bosses = o.bosses ?? 0;
  const base = F.p.length / 3;
  for (const [x, y, z] of src.pts) {
    const k = 1 + (r ? (r() - 0.5) * bosses : 0);
    const nx = x / rx, ny = y / ry, nz = z / rz;
    F.sommet(cx + x * rx * k, cy + y * ry * k, cz + z * rz * k, nx, ny, nz, couleur(x, y, z), o.vent ?? 0);
  }
  for (let i = 0; i < src.idx.length; i += 3) F.tri(base + src.idx[i], base + src.idx[i + 1], base + src.idx[i + 2]);
}
/* Une feuille ou un brin : un ruban qui part de a, dans la direction d, retombe selon « courbe », pointu au bout. n(x, y, z) dit la normale (par défaut, celle du ruban). */
function lame(F, a, d, L, l, courbe, seg, cBase, cBout, o = {}) {
  const dirX = d[0], dirY = d[1], dirZ = d[2];
  const lg = Math.hypot(dirX, dirZ) || 1;
  // La largeur est perpendiculaire au brin et horizontale.
  const wx = -dirZ / lg, wz = dirX / lg;
  const norm = o.normale;
  const base = F.p.length / 3;
  let x = a[0], y = a[1], z = a[2];
  let vx = dirX, vy = dirY, vz = dirZ;
  const pas = L / seg;
  for (let i = 0; i <= seg; i += 1) {
    const t = i / seg;
    const e = l * (o.forme ? o.forme(t) : (1 - t ** 1.6)) * 0.5;
    const c = melC(cBase, cBout, t);
    const ventT = (o.vent ?? 1) * t * t;
    // La face : perpendiculaire au brin.
    const fx = vy * wz, fy = vz * wx - vx * wz, fz = -vy * wx;
    const n0 = norm ? norm(x, y, z) : [fx, fy, fz];
    if (i === seg) {
      const s = F.sommet(x, y, z, n0[0], n0[1], n0[2], c, ventT);
      const q = s - 2;
      F.tri(q, q + 1, s);
    } else {
      const s = F.sommet(x + wx * e, y, z + wz * e, n0[0], n0[1], n0[2], c, ventT);
      F.sommet(x - wx * e, y, z - wz * e, n0[0], n0[1], n0[2], c, ventT);
      if (i > 0) {
        F.tri(s - 2, s - 1, s);
        F.tri(s - 1, s + 1, s);
      }
    }
    x += vx * pas;
    y += vy * pas;
    z += vz * pas;
    vy -= courbe * pas;
    const v = Math.hypot(vx, vy, vz);
    vx /= v; vy /= v; vz /= v;
  }
  void base;
}
const enBoule = (cx, cy, cz, haut = 0.45) => (x, y, z) => {
  const dx = x - cx, dy = y - cy, dz = z - cz;
  const l = Math.hypot(dx, dy, dz) || 1;
  return [dx / l, dy / l + haut, dz / l];
};

// ---------------------------------------------------------------------------------------- les espèces
const SAG = { creux: hex("#2f4a24"), crete: hex("#6d8c42"), pointe: hex("#8aa04e"), pied: hex("#6a6a3a") };
function saguaro(bras, fin) {
  const F = new Forme();
  const r = hasard(601 + bras.length * 7);
  const tonDe = (t, cr) => {
    const c = melC(SAG.creux, SAG.crete, cr);
    return melC(melC(c, SAG.pied, (1 - Math.min(1, t * 7)) * 0.75), SAG.pointe, Math.max(0, t - 0.82) * 2.2);
  };
  const rangs = fin ? 22 : 6, rad = fin ? 36 : 8;
  const R0 = 0.082;
  const chemin = lisser([[0, -0.02, 0], [0, 0.3, 0], [0.004, 0.65, 0], [0, 1, 0]], rangs);
  const profil = (t) => R0 * (t > 0.93 ? Math.sqrt(Math.max(0.002, 1 - ((t - 0.93) / 0.07) ** 2)) : 1) * (1 - t * 0.12 + Math.sin(t * 9) * 0.008) * (t < 0.04 ? 1 + (0.04 - t) * 2 : 1);
  tube(F, chemin, profil, { rad, cotes: fin ? 12 : 0, ampl: 0.075, couleur: tonDe });
  for (const [az, y0, sortie, haut] of bras) {
    const ax = Math.cos(az), az2 = Math.sin(az);
    const pts = [[ax * R0 * 0.2, y0 - 0.012, az2 * R0 * 0.2], [ax * sortie * 0.55, y0 - 0.012, az2 * sortie * 0.55], [ax * sortie * 0.92, y0 + 0.012, az2 * sortie * 0.92], [ax * sortie, y0 + 0.07, az2 * sortie], [ax * sortie * 1.02, y0 + haut, az2 * sortie * 1.02]];
    const rb = R0 * 0.66;
    const prof = (t) => rb * (t > 0.88 ? Math.sqrt(Math.max(0.002, 1 - ((t - 0.88) / 0.12) ** 2)) : 1) * (0.86 + Math.min(1, t * 3) * 0.14);
    tube(F, lisser(pts, fin ? 16 : 5), prof, { rad: fin ? 24 : 6, cotes: fin ? 8 : 0, ampl: 0.08, couleur: tonDe });
  }
  if (fin) {
    // Les épines : de minuscules points pâles sur les côtes.
    const pale = hex("#e7dcae");
    for (let i = 0; i < 320; i += 1) {
      const y = 0.02 + r() * 0.92, cote = Math.floor(r() * 12), a = (cote / 12) * Math.PI * 2;
      const q = R0 * (1 - y * 0.12) * 1.08;
      const x = Math.cos(a) * q, z = Math.sin(a) * q, e = 0.0028;
      const s = F.sommet(x, y - e, z, Math.cos(a), 0, Math.sin(a), pale);
      F.sommet(x + Math.sin(a) * e * 1.4, y + e, z - Math.cos(a) * e * 1.4, Math.cos(a), 0.2, Math.sin(a), pale);
      F.sommet(x - Math.sin(a) * e * 1.4, y + e, z + Math.cos(a) * e * 1.4, Math.cos(a), 0.2, Math.sin(a), pale);
      F.tri(s, s + 1, s + 2);
    }
  }
  return F.geo();
}
const BRAS = [
  [[0.4, 0.5, 0.2, 0.26], [3.5, 0.6, 0.18, 0.2]],
  [[1.2, 0.42, 0.22, 0.32]],
  [[5.1, 0.46, 0.2, 0.22], [2.0, 0.6, 0.18, 0.18], [3.4, 0.36, 0.22, 0.14]],
  [],
];

// Une raquette : un disque épais, ovale.
function raquette(F, c, az, tilt, l, tons, fin, r, fruit) {
  const u = [Math.cos(az) * Math.sin(tilt), Math.cos(tilt), Math.sin(az) * Math.sin(tilt)]; // l'axe de la raquette
  const w = [-Math.sin(az), 0, Math.cos(az)]; // sa largeur
  const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; // sa face
  const larg = l * 0.66, epais = l * 0.1;
  // De loin (fin = false), une raquette n'est plus qu'un éventail de six pointes, bombé au centre : on en voit des centaines, jusqu'à 900 m.
  const seg = fin ? 16 : 6, anneaux = fin ? 3 : 0;
  const ctr = [c[0] + u[0] * l, c[1] + u[1] * l, c[2] + u[2] * l];
  for (const face of [1, -1]) {
    const base = F.p.length / 3;
    F.sommet(ctr[0] + n[0] * epais * face, ctr[1] + n[1] * epais * face, ctr[2] + n[2] * epais * face, n[0] * face, n[1] * face, n[2] * face, tons[1], 0);
    for (let j = 1; j <= anneaux + 1; j += 1) {
      const q = j / (anneaux + 1);
      for (let k = 0; k < seg; k += 1) {
        const a = (k / seg) * Math.PI * 2;
        const ca = Math.cos(a), sa = Math.sin(a);
        const bombe = Math.sqrt(Math.max(0, 1 - q * q));
        const X = sa * larg * q, Y = ca * l * q;
        const nf = bombe + 0.18;
        const nX = sa * q / 0.66, nY = ca * q;
        const ton = melC(tons[1], tons[0], q * q * 0.9);
        F.sommet(ctr[0] + w[0] * X + u[0] * Y + n[0] * epais * bombe * face, ctr[1] + w[1] * X + u[1] * Y + n[1] * epais * bombe * face, ctr[2] + w[2] * X + u[2] * Y + n[2] * epais * bombe * face,
          w[0] * nX + u[0] * nY + n[0] * nf * face, w[1] * nX + u[1] * nY + n[1] * nf * face, w[2] * nX + u[2] * nY + n[2] * nf * face, ton, 0);
      }
    }
    for (let k = 0; k < seg; k += 1) {
      const a = base + 1 + k, b = base + 1 + (k + 1) % seg;
      if (face > 0) F.tri(base, a, b); else F.tri(base, b, a);
      for (let j = 0; j < anneaux; j += 1) {
        const a1 = a + j * seg, b1 = b + j * seg, a2 = a1 + seg, b2 = b1 + seg;
        if (face > 0) { F.tri(a1, a2, b1); F.tri(b1, a2, b2); } else { F.tri(a1, b1, a2); F.tri(b1, b2, a2); }
      }
    }
  }
  if (fin) {
    // Les aréoles : de petits points clairs, sur les deux faces.
    const pale = hex("#e8dfaa");
    for (let i = 0; i < 14; i += 1) {
      const X = (r() - 0.5) * larg * 1.4, Y = (r() - 0.5) * l * 1.5;
      const q2 = (X / larg) ** 2 + (Y / l) ** 2;
      if (q2 > 0.8) continue;
      const bombe = Math.sqrt(1 - q2) * epais * 1.03;
      const f = r() > 0.5 ? 1 : -1;
      const pX = ctr[0] + w[0] * X + u[0] * Y + n[0] * bombe * f, pY = ctr[1] + w[1] * X + u[1] * Y + n[1] * bombe * f, pZ = ctr[2] + w[2] * X + u[2] * Y + n[2] * bombe * f;
      const e = l * 0.022;
      const s = F.sommet(pX + u[0] * e, pY + u[1] * e, pZ + u[2] * e, n[0] * f, n[1] * f, n[2] * f, pale);
      F.sommet(pX + w[0] * e, pY + w[1] * e, pZ + w[2] * e, n[0] * f, n[1] * f, n[2] * f, pale);
      F.sommet(pX - w[0] * e, pY - w[1] * e, pZ - w[2] * e, n[0] * f, n[1] * f, n[2] * f, pale);
      if (f > 0) F.tri(s, s + 1, s + 2); else F.tri(s, s + 2, s + 1);
    }
  }
  if (fruit) {
    const rouge = hex(r() > 0.3 ? "#b5392e" : "#d7a93a");
    const a = (r() - 0.5) * 1.3;
    const fx = ctr[0] + w[0] * Math.sin(a) * larg + u[0] * Math.cos(a) * l, fy = ctr[1] + w[1] * Math.sin(a) * larg + u[1] * Math.cos(a) * l, fz = ctr[2] + w[2] * Math.sin(a) * larg + u[2] * Math.cos(a) * l;
    boule(F, fx, fy + l * 0.06, fz, l * 0.11, l * 0.16, l * 0.11, () => rouge, { fin });
  }
  // Le haut de la raquette, pour y poser la suivante.
  return [ctr[0] + u[0] * l * 0.88, ctr[1] + u[1] * l * 0.88, ctr[2] + u[2] * l * 0.88];
}
function figuier(graine, fin) {
  const F = new Forme();
  const r = hasard(graine);
  const tons = [[hex("#3f6a30"), hex("#7c9a48")], [hex("#47702f"), hex("#8ba552")], [hex("#4d7038"), hex("#6e9044")]];
  const pousse = (c, az, tilt, l, n) => {
    const t = tons[Math.floor(r() * 3)];
    const fin2 = raquette(F, c, az, tilt, l, t, fin, r, fin && r() > 0.55);
    if (n <= 0) return;
    const nb = n > 1 ? 2 : 1 + Math.floor(r() * 2);
    for (let i = 0; i < nb; i += 1) pousse(fin2, az + (r() - 0.5) * 1.8, Math.min(1.2, Math.max(-1.2, tilt + (r() - 0.5) * 1.4)), l * (0.8 + r() * 0.14), n - 1);
  };
  const nbp = 3 + Math.floor(r() * 2);
  for (let i = 0; i < nbp; i += 1) {
    const a = (i / nbp) * 6.28 + r();
    pousse([Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08], a, 0.3 + r() * 0.55, 0.2, 2);
  }
  return F.geo();
}
function cholla(graine, fin) {
  const F = new Forme();
  const r = hasard(graine);
  const sombre = hex("#566238"), clair = hex("#a6ad66"), pale = hex("#efe6b6");
  const pousse = (x, y, z, ax, ay, az, l, n) => {
    const v = Math.hypot(ax, ay, az);
    ax /= v; ay /= v; az /= v;
    const fx = x + ax * l, fy = y + ay * l, fz = z + az * l;
    const e = 0.026 + n * 0.012;
    tube(F, [[x, y, z], [(x + fx) / 2, (y + fy) / 2 + 0.005, (z + fz) / 2], [fx, fy, fz]], (t) => e * (t > 0.86 && n === 0 ? 0.6 : 1) * (1 + Math.sin(t * 9.4) * 0.08), { rad: fin ? 8 : 4, cotes: fin ? 4 : 0, ampl: 0.12, couleur: (t, cr) => melC(sombre, clair, cr * 0.7 + 0.3 * t) });
    if (fin) {
      for (let i = 0; i < 20; i += 1) {
        const u = r(), a = r() * 6.28, b = r() * 1.4 - 0.7;
        const px = x + ax * l * u, py = y + ay * l * u, pz = z + az * l * u;
        const dx = Math.cos(a) * Math.cos(b), dy = Math.sin(b), dz = Math.sin(a) * Math.cos(b);
        const s = F.sommet(px + dz * 0.004, py, pz - dx * 0.004, dx, dy + 0.4, dz, pale);
        F.sommet(px - dz * 0.004, py, pz + dx * 0.004, dx, dy + 0.4, dz, pale);
        F.sommet(px + dx * 0.05, py + dy * 0.05, pz + dz * 0.05, dx, dy + 0.4, dz, pale);
        F.tri(s, s + 1, s + 2);
      }
    }
    if (n > 0) {
      const nb = 2 + (n > 1 ? 1 : 0);
      for (let i = 0; i < nb; i += 1) pousse(fx, fy, fz, ax + (r() - 0.5) * 1.3, ay + (r() - 0.3) * 0.9, az + (r() - 0.5) * 1.3, l * (0.62 + r() * 0.2), n - 1);
    }
  };
  pousse(0, 0, 0, 0, 1, 0, 0.3, fin ? 3 : 2);
  return F.geo();
}
/* La sauge : des feuilles pointues en éventail, sombres au fond, claires devant, comme sur le dessin de la gare. */
function sauge(graine, tons, nb, largeur = 0.085) {
  const F = new Forme();
  const r = hasard(graine);
  const c = enBoule(0, 0.2, 0, 0.5);
  for (let i = 0; i < nb; i += 1) {
    const az = r() * 6.28, ht = 0.25 + r() * 0.95;
    const dir = [Math.cos(az) * (1.15 - ht * 0.75), ht, Math.sin(az) * (1.15 - ht * 0.75)];
    const coin = Math.floor(r() * 3);
    const L = 0.5 + r() * 0.5;
    const ton = melC(tons[coin], tons[coin + 1], 0.3 + r() * 0.7);
    lame(F, [(r() - 0.5) * 0.14, 0, (r() - 0.5) * 0.14], dir, L, largeur * (0.8 + r() * 0.5), 0.7 + r() * 0.5, 3, melC(tons[0], ton, 0.3), ton, { normale: c, forme: (t) => Math.sin(Math.min(1, t * 1.05 + 0.12) * Math.PI) ** 0.8, vent: 0.7 });
  }
  return F.geo();
}
/* Le maquis : quelques masses rondes et sombres, cachées sous beaucoup de petites feuilles. */
function maquis(graine, tons, lobes, feuilles, fin = true) {
  const F = new Forme();
  const r = hasard(graine);
  const L = [];
  for (let i = 0; i < lobes; i += 1) {
    const a = r() * 6.28, d = r() * 0.3;
    L.push([Math.cos(a) * d, 0.2 + r() * 0.36, Math.sin(a) * d, 0.12 + r() * 0.14]);
  }
  const brindille = hex("#54402a");
  // Les brindilles ne se voient que de près.
  for (let i = 0; i < (fin ? 7 : 0); i += 1) {
    const [x, y, z] = L[i % L.length];
    tube(F, [[(r() - 0.5) * 0.08, 0, (r() - 0.5) * 0.08], [x * 0.5, y * 0.55, z * 0.5], [x, y, z]], () => 0.012, { rad: 3, couleur: () => brindille });
  }
  for (const [x, y, z, ra] of L) {
    const dessous = melC(tons[0], [0.08, 0.09, 0.05], 0.4);
    boule(F, x, y, z, ra * 1.02, ra * 0.86, ra * 1.02, (u, v) => melC(dessous, fin ? tons[0] : tons[1], Math.min(1, Math.max(0, v * 0.5 + 0.5 + y - 0.3))), { r, bosses: 0.3, fin, vent: 0.25 });
  }
  for (let i = 0; i < feuilles; i += 1) {
    const [x, y, z, ra] = L[Math.floor(r() * L.length)];
    const az = r() * 6.28, el = r() * 1.7 - 0.35;
    const nx = Math.cos(az) * Math.cos(el), ny = Math.sin(el), nz = Math.sin(az) * Math.cos(el);
    const c = enBoule(0, 0.32, 0, 0.3);
    const t = Math.min(1, Math.max(0, ny * 0.45 + 0.35 + (y - 0.35) * 0.9 + r() * 0.3));
    const ton = t > 0.6 ? melC(tons[1], tons[2], (t - 0.6) * 2.5) : melC(tons[0], tons[1], t / 0.6);
    lame(F, [x + nx * ra * 0.7, y + ny * ra * 0.62, z + nz * ra * 0.7], [nx, ny + 0.32, nz], 0.14 + r() * 0.1, 0.06 + r() * 0.035, 0.6, 2, ton, melC(ton, tons[2], 0.35), { normale: c, forme: (q) => Math.sin(Math.min(1, q + 0.1) * Math.PI) ** 0.7, vent: 0.6 });
  }
  return F.geo();
}
function herbe(graine, tons, nb) {
  const F = new Forme();
  const r = hasard(graine);
  for (let i = 0; i < nb; i += 1) {
    const az = r() * 6.28, ec = r() * r() * 0.16;
    const pen = 0.1 + r() * 0.5;
    const ton = tons[Math.floor(r() * tons.length)];
    const norm = () => [Math.cos(az) * 0.35, 1, Math.sin(az) * 0.35];
    lame(F, [Math.cos(az) * ec, 0, Math.sin(az) * ec], [Math.cos(az) * pen, 1, Math.sin(az) * pen], 0.62 + r() * 0.5, 0.05, 0.6 + r() * 0.8, 3, melC(ton, hex("#6b5a2a"), 0.5), ton, { normale: norm });
  }
  return F.geo();
}
function yucca(graine, tons, fleurs, nb = 46, largeur = 0.06) {
  const F = new Forme();
  const r = hasard(graine);
  const c = enBoule(0, 0.25, 0, 0.35);
  for (let i = 0; i < nb; i += 1) {
    const az = (i * 2.39996) % 6.283, el = 0.1 + (i / nb) * 1.3;
    const dir = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
    const ton = melC(tons[0], tons[1], 0.15 + (i / nb) * 0.85);
    lame(F, [Math.cos(az) * 0.02, 0.03, Math.sin(az) * 0.02], dir, 0.55 + r() * 0.12, largeur, 0.25 + r() * 0.25, 2, melC(tons[0], ton, 0.4), ton, { normale: c, forme: (t) => 1 - t ** 3, vent: 0.18 });
  }
  if (fleurs) {
    const b = hex("#8a6b3a");
    const haut = 1.32;
    tube(F, [[0, 0.1, 0], [0.01, haut * 0.6, 0.005], [0.03, haut, 0.01]], (t) => 0.013 * (1 - t * 0.5), { rad: 5, couleur: () => b, vent: (t) => t * t * 0.3 });
    const pale1 = hex("#efe6c2"), pale2 = hex("#d9cc98");
    for (let i = 0; i < 22; i += 1) {
      const y = haut * (0.62 + r() * 0.36), a = r() * 6.28, d = 0.03 + (haut - y) * 0.18;
      const ton = r() > 0.5 ? pale1 : pale2;
      boule(F, Math.cos(a) * d + 0.02, y, Math.sin(a) * d, 0.024, 0.03, 0.024, () => ton, { fin: false, vent: 0.25 });
    }
  }
  return F.geo();
}
function chamisa(graine, fin) {
  const tons = [hex("#55633a"), hex("#7f8f52"), hex("#98a662"), hex("#b0b56e")];
  const F = new Forme();
  const r = hasard(graine);
  const c = enBoule(0, 0.2, 0, 0.5);
  const nb = fin ? 80 : 16;
  for (let i = 0; i < nb; i += 1) {
    const az = r() * 6.28, ht = 0.4 + r() * 0.9;
    const k = Math.floor(r() * 3);
    const ton = melC(tons[k], tons[k + 1], r());
    lame(F, [(r() - 0.5) * 0.12, 0, (r() - 0.5) * 0.12], [Math.cos(az) * (1 - ht * 0.5), ht, Math.sin(az) * (1 - ht * 0.5)], 0.45 + r() * 0.35, fin ? 0.045 : 0.1, 0.5, fin ? 3 : 2, melC(tons[0], ton, 0.3), ton, { normale: c, vent: 0.7 });
  }
  const j1 = hex("#eac83d"), j2 = hex("#d9a92c");
  for (let i = 0; i < (fin ? 34 : 10); i += 1) {
    const az = r() * 6.28, q = r() * 0.32;
    const x = Math.cos(az) * q, z = Math.sin(az) * q, y = 0.6 + (0.34 - q) * 0.7 + r() * 0.08;
    const ton = r() > 0.4 ? j1 : j2;
    boule(F, x, y, z, 0.07 + r() * 0.03, 0.04 + r() * 0.02, 0.07 + r() * 0.03, (u, v) => melC(ton, [1, 0.9, 0.5], Math.max(0, v) * 0.35), { fin: false, r, bosses: 0.2, vent: 0.5 });
  }
  return F.geo();
}
function barrique(fin) {
  const F = new Forme();
  const sombre = hex("#2f5228"), clair = hex("#6f9140");
  const chemin = [];
  const n = fin ? 16 : 5;
  for (let i = 0; i <= n; i += 1) chemin.push([0, (i / n) * 0.96, 0]);
  tube(F, chemin, (t) => 0.46 * Math.sqrt(Math.max(0.004, 1 - (t * 2 - 1) ** 2 * 0.96)) * (t < 0.5 ? 0.96 : 1), { rad: fin ? 42 : 8, cotes: fin ? 14 : 0, ampl: 0.07, couleur: (t, cr) => melC(sombre, clair, cr) });
  const rouge = hex("#df5438");
  for (let i = 0; i < (fin ? 9 : 3); i += 1) {
    const a = i * 2.4, q = 0.05 + (i % 3) * 0.05;
    boule(F, Math.cos(a) * q, 0.98, Math.sin(a) * q, 0.05, 0.05, 0.05, (u, v) => melC(rouge, hex("#f6c85a"), Math.max(0, v) * 0.6), { fin: false });
  }
  return F.geo();
}
function josue(graine, fin) {
  const F = new Forme();
  const r = hasard(graine);
  const ecorce = [hex("#4c3a26"), hex("#7a6243")];
  const f1 = hex("#3d5a2a"), f2 = hex("#8aa04f"), mort = hex("#7a6a3e");
  const pousse = (x, y, z, ax, ay, az, l, e, n) => {
    const v = Math.hypot(ax, ay, az);
    ax /= v; ay /= v; az /= v;
    const fx = x + ax * l, fy = y + ay * l, fz = z + az * l;
    const m = [(x + fx) / 2 + (r() - 0.5) * l * 0.2, (y + fy) / 2 + l * 0.04, (z + fz) / 2 + (r() - 0.5) * l * 0.2];
    tube(F, lisser([[x, y, z], m, [fx, fy, fz]], fin ? 6 : 2), (t) => e * (1 - t * 0.2), { rad: fin ? 7 : 4, couleur: (t, _, a) => melC(ecorce[0], ecorce[1], (Math.sin(a * 5 + t * 30 + y * 40) * 0.5 + 0.5)), cotes: 0 });
    if (n > 0) {
      const nb = n > 1 ? 2 + Math.floor(r() * 2) : 2;
      for (let i = 0; i < nb; i += 1) pousse(fx, fy, fz, ax + (r() - 0.5) * 1.5, ay + 0.15, az + (r() - 0.5) * 1.5, l * (0.68 + r() * 0.14), e * 0.74, n - 1);
    } else {
      const c = enBoule(fx, fy, fz, 0.3);
      const nbF = fin ? 70 : 12;
      for (let i = 0; i < nbF; i += 1) {
        const az2 = r() * 6.28, el = r() * 2.1 - 0.55;
        const d = [Math.cos(az2) * Math.cos(el), Math.sin(el), Math.sin(az2) * Math.cos(el)];
        const ton = el < -0.1 ? mort : melC(f1, f2, Math.min(1, el * 0.5 + 0.35 + r() * 0.3));
        lame(F, [fx, fy, fz], d, 0.1 + r() * 0.03, fin ? 0.012 : 0.04, 0.1, 1, melC(f1, ton, 0.5), ton, { normale: c, forme: () => 1, vent: 0.3 });
      }
    }
  };
  pousse(0, 0, 0, 0, 1, 0, 0.32, 0.05, 3);
  return F.geo();
}
function genevrier(graine, tons, fin) {
  const F = new Forme();
  const r = hasard(graine);
  const bois = hex("#5a4230");
  tube(F, [[0, 0, 0], [0.01, 0.2, 0.01], [0, 0.34, 0]], (t) => 0.06 * (1 - t * 0.5), { rad: 5, couleur: () => bois });
  const L = [];
  const nbL = fin ? 11 : 6;
  for (let i = 0; i < nbL; i += 1) {
    const a = r() * 6.28, d = r() * 0.34;
    L.push([Math.cos(a) * d, 0.42 + r() * 0.4 - d * 0.32, Math.sin(a) * d, 0.17 + r() * 0.12]);
  }
  for (const [x, y, z, ra] of L) {
    boule(F, x, y, z, ra * 1.1, ra * 0.86, ra * 1.1, (u, v) => {
      const hh = v * 0.5 + 0.5 + (y - 0.6) * 1.1;
      return hh > 0.62 ? melC(tons[1], tons[2], (hh - 0.62) * 1.8) : melC(tons[0], tons[1], Math.max(0, hh) / 0.62);
    }, { r, bosses: 0.26, fin, vent: 0.08 });
  }
  if (fin) {
    for (let i = 0; i < 180; i += 1) {
      const [x, y, z, ra] = L[Math.floor(r() * L.length)];
      const az = r() * 6.28, el = r() * 1.6 - 0.3;
      const nx = Math.cos(az) * Math.cos(el), ny = Math.sin(el), nz = Math.sin(az) * Math.cos(el);
      const t = Math.min(1, Math.max(0, ny * 0.5 + 0.45));
      const ton = melC(tons[0], tons[2], t);
      lame(F, [x + nx * ra * 0.92, y + ny * ra * 0.74, z + nz * ra * 0.92], [nx, ny + 0.2, nz], 0.07, 0.04, 0.4, 1, ton, ton, { normale: enBoule(x, y, z, 0.2), forme: () => 1, vent: 0.1 });
    }
  }
  return F.geo();
}
/* Le chêne de Mescalero (le chêne bleu des collines de Californie, dans le vrai) : un tronc court et tordu, un peu penché, évasé au pied, qui se partage vers le tiers
   de sa hauteur en deux ou trois charpentières ; chacune se divise à mi-chemin et porte quelques masses de feuillage. La couronne est aussi large que haute, faite de ces
   masses rondes, avec des jours entre elles : de loin, ce sont elles qu'on lit, comme sur les plateaux de RDR1.
   Le feuillage est modelé comme un décor peint, pas comme un nuage de feuilles : chaque touffe reçoit une normale mêlée de la sienne et de celle de toute la couronne.
   La couronne entière a ainsi un côté au soleil et un côté à l'ombre, et chaque touffe y garde son relief. Le dessous et le cœur sont plus sombres, le haut plus doré.
   Le port se tire d'abord, dans le même ordre pour les trois finesses : c'est le même arbre. finesse 2 : de près, des masses lisses, des touffes qui en débordent, des lobes
   sur le pourtour, toutes les branches. 1 : à mi-distance, une boule par masse, les touffes en plus simple. 0 : de loin, une boule à vingt faces par masse,
   le tronc et les charpentières, qu'on voit sous la couronne. Hauteur 1 : la taille se règle sur l'instance. */
function chene(graine, tons, port, finesse) {
  const F = new Forme();
  const r = hasard(graine), rb = hasard(graine * 3 + 7);
  const { large, haut, nb, penche, fourche, jours = 0 } = port;
  const ecorce = [hex("#342b24"), hex("#74685a")];
  // La fourche : au tiers, déportée du côté où l'arbre penche. La couronne penche avec lui.
  const aP = r() * 6.283, kP = penche * (0.6 + r() * 0.8);
  const Fk = [Math.cos(aP) * kP, fourche * (0.9 + r() * 0.2), Math.sin(aP) * kP];
  const C = [Fk[0] * 1.6, Fk[1] + haut * 0.95, Fk[2] * 1.6];
  // Les masses : une ceinture autour de la couronne, à des hauteurs différentes, rangée par azimut ; puis une ou deux en haut, qui ferment le dôme.
  const M = [];
  const rot = r() * 6.283, kR = large / 0.5;
  for (let i = 0; i < nb; i += 1) {
    const az = rot + (i / nb) * 6.283 + (r() - 0.5) * 0.7;
    const el = -0.46 + r() * 0.74, k = 0.5 + r() * 0.14 + jours * 0.18, h = Math.sqrt(1 - el * el);
    M.push({ c: [C[0] + Math.cos(az) * large * h * k, C[1] + el * haut * k, C[2] + Math.sin(az) * large * h * k], ra: (0.18 + r() * 0.07) * kR * (1 - jours * 0.14), az, el });
  }
  for (let i = 0; i < (jours ? 1 : 2); i += 1) {
    const a = r() * 6.283, d = r() * large * 0.28;
    M.push({ c: [C[0] + Math.cos(a) * d, C[1] + haut * (0.5 + r() * 0.16), C[2] + Math.sin(a) * d], ra: (0.19 + r() * 0.06) * kR, az: a, el: 1 });
  }
  // Au cœur, une masse qui bouche les trous de la couronne ; le vieux penché, lui, garde ses jours.
  if (!jours) M.push({ c: [C[0], C[1] - haut * 0.1, C[2]], ra: 0.25 * kR, az: rot, el: 0.5 });
  // Dans chaque masse, les touffes : la masse elle-même, un peu moins grosse, et une ou deux qui débordent vers dehors et vers le haut.
  for (const m of M) {
    m.S = [[m.c[0], m.c[1], m.c[2], m.ra * 0.86]];
    const nS = 1 + Math.floor(r() * 1.8);
    for (let j = 0; j < nS; j += 1) {
      const a = m.az + (r() - 0.5) * 2.6, e = (r() - 0.2) * 1.2, d = m.ra * (0.42 + r() * 0.18);
      m.S.push([m.c[0] + Math.cos(a) * Math.cos(e) * d, m.c[1] + Math.sin(e) * d * 0.75, m.c[2] + Math.sin(a) * Math.cos(e) * d, m.ra * (0.52 + r() * 0.16)]);
    }
  }
  // Le tronc : court, tordu, évasé au pied ; l'écorce en côtes.
  const eT = 0.05 * (0.9 + r() * 0.25);
  const t1 = [Fk[0] * 0.15 + (r() - 0.5) * 0.04, Fk[1] * 0.36, Fk[2] * 0.15 + (r() - 0.5) * 0.04];
  const t2 = [Fk[0] * 0.7 + (r() - 0.5) * 0.05, Fk[1] * 0.72, Fk[2] * 0.7 + (r() - 0.5) * 0.05];
  /* Les charpentières : de la fourche, chacune vers un groupe de masses voisines ; elles se divisent au coude, et les branches gagnent chaque masse en s'arquant,
     pour s'arrêter dans le feuillage. Les masses du haut prennent la charpentière la plus proche. */
  const nP = jours ? 2 : 2 + Math.floor(r() * 2);
  const ceinture = M.slice(0, nb);
  const charp = [];
  for (let g = 0; g < nP; g += 1) {
    const grp = ceinture.slice(Math.floor((g * nb) / nP), Math.floor(((g + 1) * nb) / nP));
    const mx = grp.reduce((s, m) => s + m.c[0], 0) / grp.length, my = grp.reduce((s, m) => s + m.c[1], 0) / grp.length, mz = grp.reduce((s, m) => s + m.c[2], 0) / grp.length;
    const f = 0.42 + r() * 0.12;
    const J = [Fk[0] + (mx - Fk[0]) * f + (r() - 0.5) * 0.04, Fk[1] + (my - Fk[1]) * f * 0.8 + 0.02, Fk[2] + (mz - Fk[2]) * f + (r() - 0.5) * 0.04];
    const mi = [(Fk[0] + J[0]) / 2 + (r() - 0.5) * 0.04, (Fk[1] + J[1]) / 2 - 0.01, (Fk[2] + J[2]) / 2 + (r() - 0.5) * 0.04];
    charp.push({ pts: [[Fk[0], Fk[1] - 0.04, Fk[2]], mi, J], J, grp });
  }
  for (const m of M.slice(nb)) charp.reduce((a, b) => (Math.hypot(a.J[0] - m.c[0], a.J[2] - m.c[2]) < Math.hypot(b.J[0] - m.c[0], b.J[2] - m.c[2]) ? a : b)).grp.push(m);
  const branches = [];
  for (const c of charp) {
    for (const m of c.grp) {
      const tg = [m.c[0] + (C[0] - m.c[0]) * 0.2, m.c[1] - m.ra * 0.3, m.c[2] + (C[2] - m.c[2]) * 0.2];
      const mi = [(c.J[0] + tg[0]) / 2 + (r() - 0.5) * 0.04, (c.J[1] + tg[1]) / 2 + 0.02 + r() * 0.03, (c.J[2] + tg[2]) / 2 + (r() - 0.5) * 0.04];
      branches.push({ m, pts: [c.J, mi, tg] });
    }
  }
  // La hauteur de l'arbre : tout est ramené à 1.
  const kN = 1 / Math.max(...M.map((m) => m.c[1] + m.ra * 0.82 * 1.05));

  // La normale de la couronne, et le ton : sombre dessous et au cœur, doré en haut et au bord.
  const nC = (x, y, z) => { const v = [(x - C[0]) / large, (y - C[1]) / haut, (z - C[2]) / large], l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const tonF = (x, y, z, ux, uy, uz) => {
    const gh = Math.min(1, Math.max(0, (y - (C[1] - haut)) / (2 * haut)));
    const n = nC(x, y, z);
    const t = Math.min(1, Math.max(0, 0.1 + uy * 0.26 + gh * 0.5 + (n[0] * ux + n[1] * uy + n[2] * uz) * 0.2));
    return t < 0.55 ? melC(tons[0], tons[1], t / 0.55) : melC(tons[1], tons[2], (t - 0.55) / 0.45);
  };
  const touffe = (cx, cy, cz, ra, src, bosses, vent) => {
    const base = F.p.length / 3;
    for (const [x, y, z] of src.pts) {
      const k = 1 + (rb() - 0.5) * bosses;
      const px = cx + x * ra * k, py = cy + y * ra * 0.82 * k, pz = cz + z * ra * k;
      const n = nC(px, py, pz);
      F.sommet(px, py, pz, x * 0.55 + n[0] * 0.45, y * 0.55 + n[1] * 0.45 + 0.1, z * 0.55 + n[2] * 0.45, tonF(px, py, pz, x, y, z), vent);
    }
    for (let i = 0; i < src.idx.length; i += 3) F.tri(base + src.idx[i], base + src.idx[i + 1], base + src.idx[i + 2]);
  };
  const bois = (t, cr) => melC(ecorce[0], ecorce[1], cr * 0.6 + 0.1);

  // Le bois.
  tube(F, lisser([[0, -0.04, 0], t1, t2, Fk], [1, 3, 8][finesse]), (t) => eT * (1 - t * 0.32) * (1 + Math.max(0, 0.14 - t) * 4.5), { rad: [5, 7, 11][finesse], cotes: finesse === 2 ? 6 : 0, ampl: 0.1, couleur: (t, cr) => melC(ecorce[0], ecorce[1], cr * 0.7 + t * 0.15) });
  for (const c of charp) tube(F, lisser(c.pts, [1, 2, 4][finesse]), (t) => eT * (0.66 - t * 0.24), { rad: [3, 5, 8][finesse], couleur: bois, vent: (t) => t * 0.02 });
  if (finesse > 0) {
    for (const b of branches) {
      tube(F, lisser(b.pts, finesse === 2 ? 3 : 1), (t) => eT * (0.38 - t * 0.2), { rad: finesse === 2 ? 6 : 4, couleur: bois, vent: (t) => 0.02 + t * 0.04 });
      // De près, les rameaux : du bout de la branche vers chaque touffe qui déborde.
      if (finesse === 2) for (const s of b.m.S.slice(1)) tube(F, [b.pts[2], [s[0], s[1] - s[3] * 0.3, s[2]]], (t) => eT * (0.17 - t * 0.09), { rad: 4, couleur: () => ecorce[0], vent: (t) => 0.06 + t * 0.06 });
    }
  }
  // Le feuillage.
  for (const m of M) {
    // La boule qui enveloppe les touffes de la masse : un peu moins grosse que leur réunion, pour que l'arbre ne gonfle pas en s'éloignant.
    const env = Math.max(...m.S.map((s) => Math.hypot(s[0] - m.c[0], (s[1] - m.c[1]) / 0.82, s[2] - m.c[2]) + s[3])) * 0.92;
    if (finesse === 0) { touffe(m.c[0], m.c[1], m.c[2], env, ICO0_P, 0.16, 0.08); continue; }
    if (finesse === 1) {
      touffe(m.c[0], m.c[1], m.c[2], m.ra * 0.9, ICO_P, 0.16, 0.08);
      for (const s of m.S.slice(1)) touffe(s[0], s[1], s[2], s[3] * 0.92, ICO0_P, 0.14, 0.1);
      continue;
    }
    m.S.forEach((s, j) => {
      touffe(s[0], s[1], s[2], s[3], j === 0 ? ICO2_P : ICO_P, j === 0 ? 0.05 : 0.1, 0.1);
      // Sur le pourtour, des lobes : le contour se festonne, la masse reste une masse.
      for (let i = 0; i < 2; i += 1) {
        const az = rb() * 6.283, el = rb() * 1.5 - 0.35;
        let ux = Math.cos(az) * Math.cos(el), uy = Math.sin(el), uz = Math.sin(az) * Math.cos(el);
        const n = nC(s[0], s[1], s[2]);
        if (ux * n[0] + uy * n[1] + uz * n[2] < 0) { ux = -ux; uz = -uz; }
        touffe(s[0] + ux * s[3] * 0.8, s[1] + uy * s[3] * 0.66, s[2] + uz * s[3] * 0.8, s[3] * (0.36 + rb() * 0.12), ICO_P, 0.08, 0.13);
      }
    });
  }
  for (let i = 0; i < F.p.length; i += 1) F.p[i] *= kN;
  return F.geo();
}
function broussaille(graine, fin) {
  const F = new Forme();
  const r = hasard(graine);
  const c1 = hex("#6e5230"), c2 = hex("#b39566");
  const pousse = (x, y, z, ax, ay, az, l, n) => {
    const v = Math.hypot(ax, ay, az);
    ax /= v; ay /= v; az /= v;
    const fx = x + ax * l, fy = y + ay * l, fz = z + az * l;
    tube(F, [[x, y, z], [fx, fy, fz]], (t) => (0.004 + n * 0.005) * (1 - t * 0.3), { rad: 3, couleur: (t) => melC(c1, c2, 0.3 + (3 - n) * 0.2 + t * 0.1), vent: () => (3 - n) * 0.2 });
    if (n > 0) for (let i = 0; i < 3; i += 1) pousse(fx, fy, fz, ax + (r() - 0.5) * 1.5, ay + (r() - 0.4) * 0.7, az + (r() - 0.5) * 1.5, l * 0.68, n - 1);
  };
  const nb = fin ? 6 : 3;
  for (let i = 0; i < nb; i += 1) {
    const a = r() * 6.28;
    pousse((r() - 0.5) * 0.06, 0, (r() - 0.5) * 0.06, Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6, 0.27, fin ? 3 : 1);
  }
  return F.geo();
}
function ocotillo(graine, fin) {
  const F = new Forme();
  const r = hasard(graine);
  const b1 = hex("#4e4530"), b2 = hex("#7e7a4c"), rouge = hex("#c8452e"), feuille = hex("#7d9240");
  const nb = fin ? 15 : 7;
  for (let i = 0; i < nb; i += 1) {
    const a = (i / nb) * 6.28 + r();
    const ev = 0.04 + r() * 0.22, H = 0.74 + r() * 0.26;
    const pts = lisser([[Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02], [Math.cos(a) * ev * 0.4, H * 0.4, Math.sin(a) * ev * 0.4], [Math.cos(a) * ev, H, Math.sin(a) * ev]], fin ? 6 : 2);
    tube(F, pts, (t) => 0.012 * (1 - t * 0.7), { rad: fin ? 5 : 3, cotes: 0, couleur: (t) => melC(b1, b2, t), vent: (t) => t * t * 0.5 });
    if (fin) {
      for (let k = 0; k < 16; k += 1) {
        const t = 0.15 + r() * 0.72;
        const p = pts[Math.floor(t * (pts.length - 1))];
        const az = r() * 6.28;
        lame(F, p, [Math.cos(az), 0.6, Math.sin(az)], 0.035, 0.018, 0.2, 1, feuille, feuille, { forme: () => 1, vent: 0.3 });
      }
    }
    const fin3 = pts.at(-1);
    boule(F, fin3[0], fin3[1] + 0.02, fin3[2], 0.012, 0.035, 0.012, () => rouge, { fin: false, vent: 0.5 });
  }
  return F.geo();
}

/* Le virevoltant (Salsola, la soude roulante) : une boule aérée mais dense de tiges sèches, courtes, cassées en zigzag, ramifiées et entrelacées, hérissées de piquants.
   Comme la vraie plante : un pied court, cassé net au ras du sol ; la tige mère monte dans la boule et lâche, à des hauteurs différentes, les tiges qui gagnent la coque
   et la longent en zigzag. À chaque nœud, du côté opposé à la cassure, une branche ; sur les branches, des ramilles raides ; sur le pourtour, des piquants.
   Pas de longues boucles lisses (elles faisaient cage, ou ressort) ; pas de départs en étoile autour du pied. Au fond, un fouillis serré de brins cassés.
   Le cœur est brun sombre, le pourtour clair et fin : de loin, la boule se lit par ses valeurs ; de près, par ses brins.
   Rayon 1 : la taille et l'aplatissement se règlent sur l'instance. Chaque sommet garde son écart à l'axe de son brin (aEp) : le dessin épaissit un brin qui deviendrait
   plus fin qu'un trait (vie.js), l'ombre aussi. fin = false : la version lointaine. Le hasard est tiré dans le même ordre : c'est la même boule, sans les piquants,
   avec une ramille sur deux et un nœud sur deux, mais tout son fond (le cœur garde sa valeur, la boule ne s'éclaircit pas de loin). */
export function boulePiquante(graine = 3331, fin = true) {
  const r = hasard(graine), r2 = hasard(graine * 7 + 13);
  const P = [], N = [], C = [], E = [], I = [];
  // Les tons : de la paille au beige grisé, un peu de brun roux. Le fond est brun sombre, les pointes presque blanches.
  const TONS = ["#c4ae80", "#b5a582", "#aa9d84", "#a09582", "#bea173", "#ae9670", "#cbbc92"].map(hex);
  const coeur = hex("#38291a"), pointe = hex("#f2e8c8"), roux = hex("#946446");
  const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // La boule n'est jamais tout à fait ronde : des bosses et des méplats, qui font aussi son roulis. Le 1,05 : la coque des brins affleure le rayon 1, là où elle touche le sol ; les piquants s'enfoncent à peine.
  const ph = [r() * 6.283, r() * 6.283, r() * 6.283, r() * 6.283];
  const gonfle = (p) => {
    const k = 1.05 + 0.084 * Math.sin(p[0] * 2.1 + p[1] * 1.3 + ph[0]) * Math.cos(p[2] * 2.3 + ph[1]) + 0.05 * Math.sin(p[1] * 3.4 + p[2] * 1.8 + ph[2]) * Math.sin(p[0] * 2.7 + ph[3]);
    return [p[0] * k, p[1] * k, p[2] * k];
  };
  const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const alea = () => nrm([r() - 0.5, r() - 0.5, r() - 0.5]);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const scal = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // Tourner v autour de l'axe unitaire k.
  const tourner = (v, k, a) => {
    const c = Math.cos(a), s = Math.sin(a), kv = croix(k, v), d = scal(k, v) * (1 - c);
    return [v[0] * c + kv[0] * s + k[0] * d, v[1] * c + kv[1] * s + k[1] * d, v[2] * c + kv[2] * s + k[2] * d];
  };
  // Une tige de soude : des segments droits et courts, cassés à chaque nœud d'un angle qui change de côté ; c'est au nœud, du côté opposé, que part la branche.
  // Elle revient vers sa coque (rho) sans s'y lisser et tremble un peu : loin dedans, elle va droit où elle vise (rho < 0 : jamais rappelée).
  // Elle rend ses nœuds, et de quel côté elle a cassé à chacun.
  const zigzag = (p0, d0, n, ds, rho, casse, tremble) => {
    let p = p0.slice(), d = nrm(d0), cote = r() < 0.5 ? -1 : 1;
    const pts = [p.slice()], cotes = [0];
    for (let k = 0; k < n; k += 1) {
      const rr = Math.hypot(p[0], p[1], p[2]) || 1e-4, u = [p[0] / rr, p[1] / rr, p[2] / rr];
      if (k > 0) { d = tourner(d, u, cote * casse * (0.55 + r() * 0.9)); cotes[k] = cote; cote = -cote; }
      const rad = scal(d, u), cible = Math.max(-0.8, Math.min(0.8, (rho - rr) * 2.4)), t = tremble;
      const w = rho < 0 ? 0 : 0.6 * Math.max(0, Math.min(1, (rr - rho * 0.5) / (rho * 0.35 + 1e-3)));
      d = nrm([d[0] + u[0] * (cible - rad) * w + (r() - 0.5) * t, d[1] + u[1] * (cible - rad) * w + (r() - 0.5) * t, d[2] + u[2] * (cible - rad) * w + (r() - 0.5) * t]);
      // Des entre-nœuds inégaux : un filet régulier ferait panier.
      const l = ds * (0.5 + r() * 1.0);
      p = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
      const rp = Math.hypot(p[0], p[1], p[2]);
      if (rp > 1.1) p = [p[0] * 1.1 / rp, p[1] * 1.1 / rp, p[2] * 1.1 / rp];
      pts.push(p.slice());
    }
    cotes[n] = cote;
    return { pts, cotes };
  };
  // La version lointaine garde un nœud sur deux : le zigzag (un ou deux pixels à cette distance) se perd, la trame reste.
  const garde = (pts) => (fin ? pts : pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1));
  // Un brin : un tube fin le long du chemin, qui s'amincit de e0 à e1. Sombre au fond de la boule, clair près du bord, plus clair encore à la pointe.
  // Sa normale penche vers celle de la boule : la boule se modèle comme une masse (une face au soleil, une face à l'ombre), pas comme un tas de bâtons.
  const brin = (chemin, e0, e1, ton, rad, dore = 0.3) => {
    const pts = chemin.map(gonfle), n = pts.length, base = P.length / 3;
    let L = 0;
    const lg = [0];
    for (let i = 1; i < n; i += 1) { L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]); lg.push(L); }
    // Le tour de la section se tire à part : la version lointaine saute des brins sans décaler le hasard de la forme.
    let N1 = nrm([r2() - 0.5, r2() - 0.5, r2() - 0.5]);
    const phase = r2() * 6.283;
    for (let i = 0; i < n; i += 1) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      const T = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      const pr = scal(N1, T);
      N1 = [N1[0] - T[0] * pr, N1[1] - T[1] * pr, N1[2] - T[2] * pr];
      if (Math.hypot(N1[0], N1[1], N1[2]) < 1e-4) N1 = nrm(croix(T, [0.3, 1, 0.2]));
      N1 = nrm(N1);
      const N2 = croix(T, N1);
      const t = lg[i] / (L || 1), e = e0 + (e1 - e0) * t;
      const p = pts[i], rr = Math.hypot(p[0], p[1], p[2]) || 1e-4;
      const prof = lisse(0.08, 0.95, rr);
      const c = melC(melC(coeur, ton, 0.08 + 0.92 * prof ** 1.3), pointe, lisse(0.5, 1, t) * dore * prof * prof);
      const sx = p[0] / rr, sy = p[1] / rr, sz = p[2] / rr;
      for (let k = 0; k < rad; k += 1) {
        const ang = phase + (k / rad) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang);
        const ox = N1[0] * ca + N2[0] * sa, oy = N1[1] * ca + N2[1] * sa, oz = N1[2] * ca + N2[2] * sa;
        P.push(p[0] + ox * e, p[1] + oy * e, p[2] + oz * e);
        E.push(ox * e, oy * e, oz * e);
        const nx = ox * 0.3 + sx * 0.7, ny = oy * 0.3 + sy * 0.7, nz = oz * 0.3 + sz * 0.7, m = Math.hypot(nx, ny, nz) || 1;
        N.push(nx / m, ny / m, nz / m);
        C.push(c[0], c[1], c[2]);
      }
    }
    for (let i = 0; i < n - 1; i += 1) {
      for (let k = 0; k < rad; k += 1) {
        const a = base + i * rad + k, b = base + i * rad + ((k + 1) % rad), c = a + rad, d = b + rad;
        I.push(a, b, c, b, d, c);
      }
    }
  };
  const ton = () => TONS[Math.floor(r() * TONS.length)];

  // Le pied : la tige mère, courte et plus grosse, cassée au ras du sol ; elle dépasse à peine, à peine plus claire à la cassure (pas un piquet blanc).
  const pied = [(r() - 0.5) * 0.08, -0.7, (r() - 0.5) * 0.08];
  {
    const d = nrm([(r() - 0.5) * 0.5, -1, (r() - 0.5) * 0.5]);
    const bout = [pied[0] + d[0] * 0.3, pied[1] + d[1] * 0.3, pied[2] + d[2] * 0.3];
    const milieu = [(pied[0] + bout[0]) / 2 + (r() - 0.5) * 0.04, (pied[1] + bout[1]) / 2, (pied[2] + bout[2]) / 2 + (r() - 0.5) * 0.04];
    brin(lisser([[pied[0], pied[1] + 0.08, pied[2]], milieu, bout], fin ? 4 : 2), 0.045, 0.038, hex("#97866a"), fin ? 6 : 4, 0.3);
  }
  // Le tronc : la tige mère continue du pied et monte dans la boule, en zigzag, jusqu'au-dessus du centre. Les tiges en partent à des hauteurs différentes :
  // rien ne rayonne d'un seul point, il n'y a pas d'étoile au ras du sol. Au fond de la boule, il est sombre.
  const tronc = zigzag([pied[0], pied[1] + 0.06, pied[2]], [(r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3], 4, 0.24, -1, 0.6, 0.12).pts;
  brin(tronc, 0.024, 0.014, melC(ton(), coeur, 0.5), fin ? 4 : 3, 0);
  // Les points d'où sortiront les piquants : les nœuds du pourtour.
  const ancres = [];
  // Les tiges : chacune sort du tronc vers son coin de sphère (une spirale régulière, un peu dérangée : la calotte est aussi pleine que le reste),
  // gagne la coque et la longe en zigzag. À chaque nœud, du côté opposé à la cassure, une branche ; sur les branches, des ramilles.
  // On ne dessine la tige qu'à partir de la coque : ses départs, droits et sombres, feraient une étoile au milieu ; le fouillis du fond en tient lieu.
  const nt = 14, rot = r() * 6.283;
  for (let i = 0; i < nt; i += 1) {
    // (Un peu plus de tiges vers le bas : elles partent du haut du tronc et ont plus de chemin à faire pour y aller.)
    const y = 1 - 2 * ((i + 0.2 + r() * 0.6) / nt) ** 0.8, rh = Math.sqrt(Math.max(0, 1 - y * y)), az = rot + i * 2.39996 + (r() - 0.5) * 0.5;
    const vise = [Math.cos(az) * rh, y, Math.sin(az) * rh];
    const s = (0.3 + (((i * 3) % nt + r()) / nt) * 0.7) * (tronc.length - 1), s0 = Math.min(tronc.length - 2, Math.floor(s)), f0 = s - s0;
    const o = [0, 1, 2].map((c) => tronc[s0][c] * (1 - f0) + tronc[s0 + 1][c] * f0);
    const cote0 = nrm(croix(vise, [r() - 0.5, r() - 0.5, r() - 0.5]));
    const d0 = [vise[0] * 0.85 - o[0] + cote0[0] * 0.45, vise[1] * 0.85 - o[1] + cote0[1] * 0.45, vise[2] * 0.85 - o[2] + cote0[2] * 0.45];
    const tige = zigzag(o, d0, 9, 0.21, 0.84 + r() * 0.12, 0.42, 0.25);
    const tm = ton();
    const dehors = Math.max(0, tige.pts.findIndex((p) => Math.hypot(p[0], p[1], p[2]) > 0.5));
    brin(garde(tige.pts.slice(dehors)), 0.022, 0.01, tm, 3);
    for (let k = 1; k < tige.pts.length - 1; k += 1) {
      const p = tige.pts[k];
      if (Math.hypot(p[0], p[1], p[2]) < 0.6) continue;
      const u = nrm(p), pa = tige.pts[k - 1];
      const din = nrm([p[0] - pa[0], p[1] - pa[1], p[2] - pa[2]]);
      const db = tourner(din, u, -(tige.cotes[k] || 1) * (0.5 + r() * 0.6)), leve = (r() - 0.35) * 0.8;
      // Chaque branche a sa profondeur, du milieu au bord (plus souvent près du bord) : l'entrelacs se fait dans l'épaisseur, sans vide entre le cœur et la coque.
      const rho = 0.48 + 0.52 * Math.sqrt(r());
      const tb = r() < 0.15 ? melC(tm, roux, 0.5) : (r() < 0.5 ? tm : ton());
      const br = zigzag(p, [db[0] + u[0] * leve, db[1] + u[1] * leve, db[2] + u[2] * leve], 5, 0.15, rho, 0.5, 0.3);
      brin(garde(br.pts), 0.015, 0.006, tb, 3);
      let premiere = true;
      for (let j = 1; j < br.pts.length; j += 1) {
        const q = br.pts[j], u2 = nrm(q), rq = Math.hypot(q[0], q[1], q[2]);
        if (rq > 0.72) ancres.push(q);
        if (j === br.pts.length - 1 || r() > 0.55) continue;
        // Une ramille : deux segments courts et raides, qui sortent vers le bord.
        const qa = br.pts[j - 1], dq = nrm([q[0] - qa[0], q[1] - qa[1], q[2] - qa[2]]);
        const dr = tourner(dq, u2, -(br.cotes[j] || 1) * (0.6 + r() * 0.7)), so = 0.35 + r() * 0.65;
        const ra = zigzag(q, [dr[0] + u2[0] * so, dr[1] + u2[1] * so, dr[2] + u2[2] * so], 2, 0.09, rq + 0.08 + r() * 0.12, 0.7, 0.35);
        const tt = r() < 0.5 ? tb : ton();
        if (fin || premiere) brin(garde(ra.pts), 0.0085, 0.0035, tt, 3, 0.5);
        premiere = false;
        if (rq > 0.6) ancres.push(ra.pts[1], ra.pts[2]);
      }
    }
  }
  // Le fond : un fouillis serré de brins courts et cassés, plus gros. C'est lui qui fait le cœur sombre, et le plein de l'ombre ; la version lointaine le garde tout entier.
  for (let i = 0; i < 62; i += 1) {
    const a = alea(), r0 = 0.08 + r() * 0.62;
    const p0 = [a[0] * r0, a[1] * r0 * 0.9 - 0.06, a[2] * r0];
    const f = zigzag(p0, alea(), 3, 0.13, 0.25 + r() * 0.5, 0.6, 0.3);
    brin(garde(f.pts), fin ? 0.013 : 0.016, 0.007, ton(), 3, 0);
  }
  // Les piquants : de tout petits brins raides sur les nœuds du pourtour, tournés vers dehors. Le bord est un hérissement, pas un cerceau.
  // Tirés en dernier : la version lointaine, qui n'en a pas, garde exactement la même boule.
  if (fin) {
    for (const q of ancres) {
      if (r() > 0.41) continue;
      const u = nrm(q), dp = nrm([u[0] * 0.8 + (r() - 0.5) * 1.3, u[1] * 0.8 + (r() - 0.5) * 1.3, u[2] * 0.8 + (r() - 0.5) * 1.3]), l = 0.045 + r() * 0.065;
      brin([q, [q[0] + dp[0] * l, q[1] + dp[1] * l, q[2] + dp[2] * l]], 0.0045, 0.0018, ton(), 3, 0.8);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute("aEp", new THREE.Float32BufferAttribute(E, 3));
  g.setIndex(I);
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------------------------------- les matières
const uTemps = { value: 0 };
const uPerso = { value: new THREE.Vector2() };
// Le vent du moment (meteo.js) : sa direction (x, z) et sa force rapportée à la brise ordinaire. uVentT : le temps des plantes, qui court plus vite quand il souffle.
// uVentR : le chemin des fronts de rafale et la force sans rafale (VENT.s, VENT.fond), pour que chaque plante prenne la rafale quand elle passe sur elle.
const uVent = { value: new THREE.Vector3(-1, 0, 1) }, uVentT = { value: 0 }, uVentR = { value: new THREE.Vector2(0, 0.35) };
// uEfface : 0 pendant le montage de l'arrivée en train. La caméra y est posée loin du perso ; couper ce qui passe entre eux ferait clignoter les plantes au passage du train.
const uEfface = { value: 1 };
function materiau(nom, o = {}) {
  const m = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, side: o.deuxFaces ? THREE.DoubleSide : THREE.FrontSide, shadowSide: THREE.DoubleSide });
  m.userData.g = { rugueux: { value: o.rugueux ?? 0.85 }, encre: { value: o.encre ?? 1 }, pied: { value: o.pied ?? 0 } };
  if (o.boule) m.defines = { ...(m.defines || {}), SANS_RETOURNE: 1 };
  /* Un arbre, lui, ne disparaît pas d'un coup : sa couronne cache le perso bien au-delà de son tronc. Quand il passe entre la caméra et le perso (la couronne entière compte,
     et la caméra prise dans le feuillage aussi), il est coupé à hauteur de hanche, comme un mur : il garde son pied, et son ombre reste au sol. */
  const efface = o.arbre ? `
        {
          vCoupeP = 1e5;
          vec2 aP = cameraPosition.xz, bP = uPerso - aP;
          float qP = clamp(dot(oVent.xz - aP, bP) / max(dot(bP, bP), 0.001), 0.0, 1.0);
          vec2 eP = oVent.xz - aP - bP * qP;
          float rP = length(instanceMatrix[0].xyz) * 0.55 + 0.6;
          if (uEfface > 0.5 && qP < 0.97 && dot(eP, eP) < rP * rP) vCoupeP = oVent.y + 1.1;
        }` : `
        // Une grande plante entre la caméra et le perso s'efface : son ombre reste au sol, comme pour un bâtiment.
        {
          float hPlante = length(instanceMatrix[1].xyz);
          if (hPlante > 1.0 && uEfface > 0.5) {
            vec2 aP = cameraPosition.xz, bP = uPerso - aP;
            float qP = clamp(dot(oVent.xz - aP, bP) / max(dot(bP, bP), 0.001), 0.0, 1.0);
            vec2 eP = oVent.xz - aP - bP * qP;
            float rP = 0.7 + hPlante * 0.14;
            if (qP > 0.02 && qP < 0.97 && dot(eP, eP) < rP * rP) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }
        }`;
  m.onBeforeCompile = (s) => {
    s.uniforms.uTemps = uTemps;
    s.uniforms.uPerso = uPerso;
    s.uniforms.uEfface = uEfface;
    s.uniforms.uVent = uVent;
    s.uniforms.uVentT = uVentT;
    s.uniforms.uVentR = uVentR;
    s.vertexShader = `attribute float aVent; uniform float uTemps, uEfface, uVentT; uniform vec2 uPerso, uVentR; uniform vec3 uVent;${o.arbre ? " varying float vCoupeP;" : ""}\n${RAFALE_GLSL}\n${s.vertexShader}`
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 oVent = instanceMatrix[3].xyz;
        float vt = sin(uVentT * 1.6 + oVent.x * 0.31 + oVent.z * 0.23) * 0.5 + sin(uVentT * 3.7 + oVent.x * 0.8 + position.y * 3.0) * 0.2;
        // Les rafales passent sur le pays en fronts, dans le sens du vent (meteo.js, les mêmes que pour le linge et la poussière) ; sous chacune, la
        // plante bat plus fort et se couche de ce côté-là. kP : la force du vent sur elle, rapportée à la brise.
        float rafP = profilRafale(uVentR.x - dot(oVent.xz, uVent.xy), oVent.z * uVent.x - oVent.x * uVent.y);
        float kP = clamp(uVentR.y * (0.85 + 0.55 * rafP) / 0.35, 0.35, 3.0);
        float vague = rafP * smoothstep(0.3, 1.2, kP);
        float ampV = mix(0.75, 1.0, smoothstep(0.4, 1.0, kP)) * (0.6 + 0.4 * kP) * (1.0 + vague);
        vec3 vM = vec3(uVent.x, 0.0, uVent.y);
        vec3 vL = vec3(dot(instanceMatrix[0].xyz, vM) / dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, vM) / dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, vM) / dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz));
        float couche = aVent * max(0.0, kP - 0.45) * 0.1 * (0.75 + 0.25 * vt + vague * 0.6);
        transformed.x += vt * aVent * 0.07 * ampV + vL.x * couche;
        transformed.y += vL.y * couche;
        transformed.z += vt * aVent * 0.04 * ampV + vL.z * couche;`)
      .replace("#include <project_vertex>", `#include <project_vertex>${efface}`);
    K.preparerG(s, m, o.arbre ? { declFs: "varying float vCoupeP;", avantSortie: "if (vMonde.y > vCoupeP && uCapture < 0.5) discard;" } : {});
  };
  m.customProgramCacheKey = () => `plante-${nom}`;
  return m;
}

/* Une espèce : toutes ses instances, et deux listes qu'on remplit selon la distance. Un grand arbre, qu'on voit de près comme à des kilomètres, en a une troisième
   entre les deux (o.moyenne, jusqu'à o.loinM). */
class Espece {
  constructor(haute, basse, mat, loinH, loinB, o = {}) {
    this.liste = [];
    this.haute = haute;
    this.basse = basse;
    this.moyenne = o.moyenne || null;
    this.loinM = o.loinM ?? loinH;
    this.mat = mat;
    this.loinH = loinH;
    this.loinB = loinB;
    this.ombre = o.ombre ?? true;
    // ombreLoin : la version lointaine porte-t-elle son ombre ? De loin, elle ne se voit guère et coûte dans chaque cascade.
    this.ombreLoin = o.ombreLoin ?? true;
    // largeur(h) : l'échelle en travers pour une plante de hauteur h. Un saguaro deux fois plus haut n'est pas deux fois plus gros.
    this.largeur = o.largeur || null;
    this.dernier = [1e9, 1e9];
  }
  ajoute(x, y, z, s, a, ton) { this.liste.push(x, y, z, s, a, ton[0], ton[1], ton[2]); }
  batir(groupe) {
    const n = this.liste.length / 8;
    this.n = n;
    if (!n) return;
    this.mats = new Float32Array(n * 16);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3(), haut = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < n; i += 1) {
      const L = this.liste;
      pos.set(L[i * 8], L[i * 8 + 1], L[i * 8 + 2]);
      q.setFromAxisAngle(haut, L[i * 8 + 4]);
      sc.setScalar(L[i * 8 + 3]);
      if (this.largeur) sc.x = sc.z = this.largeur(L[i * 8 + 3]);
      m.compose(pos, q, sc);
      m.toArray(this.mats, i * 16);
    }
    const creer = (geo) => {
      const inst = new THREE.InstancedMesh(geo, this.mat, n);
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      inst.instanceColor.setUsage(THREE.DynamicDrawUsage);
      inst.frustumCulled = false;
      inst.castShadow = this.ombre;
      inst.receiveShadow = true;
      inst.count = 0;
      // Pour les cartes d'ombre : où commence chaque anneau de distance, et ce qu'occupe la plus grande des plantes (voir ombreSeule).
      inst.userData.tri = { debuts: new Int32Array(Espece.ANNEAUX + 1), pas: 1, n: 0 };
      groupe.add(inst);
      // Son double, pour l'image : seulement ce que voit la caméra (voir AU_CADRE). boules : une boule autour de chaque plante de la liste.
      const vu = new THREE.InstancedMesh(geo, this.mat, n);
      vu.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      vu.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      vu.instanceColor.setUsage(THREE.DynamicDrawUsage);
      vu.frustumCulled = false;
      vu.castShadow = false;
      vu.receiveShadow = true;
      vu.count = 0;
      vu.visible = false;
      groupe.add(vu);
      Object.assign(inst.userData, { vu, boules: new Float32Array(n * 4), version: 0, versionVue: -1 });
      return inst;
    };
    this.iH = creer(this.haute);
    if (this.moyenne) this.iM = creer(this.moyenne);
    if (this.basse) {
      this.iB = creer(this.basse);
      this.iB.castShadow = this.ombre && this.ombreLoin;
    }
    for (const i of [this.iH, this.iM, this.iB]) if (i?.castShadow) ombreSeule(i);
    AU_CADRE.push({ groupe, insts: [this.iH, this.iM, this.iB].filter(Boolean) });
  }
  /* k : on repousse la bascule vers la version fine (le montage de l'arrivée, voir flore().maj). La limite lointaine, elle, ne bouge pas.
     cy : la hauteur du centre. Chaque liste est rangée par anneaux de distance au centre (64 anneaux, un tri par comptage : un saut du perso refait
     toutes les espèces d'un coup, il ne doit rien coûter de plus) ; une carte d'ombre du soleil n'en dessine que les premiers (voir ombreSeule). */
  remplir(cx, cz, k = 1, cy = undefined) {
    if (!this.n) return;
    this.dernier = [cx, cz];
    const L = this.liste, mats = this.mats;
    const r1 = Math.min(this.loinH * k, this.loinB) ** 2, r2 = this.loinB * this.loinB, rM = Math.max(this.loinM * this.loinM, r1);
    const NB = Espece.ANNEAUX;
    const lods = [[this.iH, Math.sqrt(r1)], [this.iM, Math.sqrt(rM)], [this.iB, Math.sqrt(r2)]];
    if (!this.code) {
      this.code = new Int32Array(this.n);
      this.finesse = new Int8Array(this.n);
      // Ce que chaque plante occupe, quelle que soit sa finesse : son haut, son bas, son rayon autour du pied.
      const geos = [this.haute, this.moyenne, this.basse].filter(Boolean).map((g) => { g.computeBoundingBox(); return g.boundingBox; });
      const haut = Math.max(...geos.map((b) => b.max.y)), bas = Math.min(...geos.map((b) => b.min.y));
      const large = Math.max(...geos.map((b) => Math.hypot(Math.max(-b.min.x, b.max.x), Math.max(-b.min.z, b.max.z)))) + 0.1;
      this.emprise = new Float32Array(this.n * 3);
      for (let i = 0; i < this.n; i += 1) {
        const s = L[i * 8 + 3];
        this.emprise[i * 3] = L[i * 8 + 1] + s * haut;
        this.emprise[i * 3 + 1] = L[i * 8 + 1] + s * bas;
        this.emprise[i * 3 + 2] = (this.largeur ? this.largeur(s) : s) * large;
      }
    }
    const code = this.code, fin = this.finesse, E = this.emprise, compte = new Int32Array(3 * (NB + 1));
    // Premier passage : la finesse et l'anneau de chaque plante (-1 : trop loin).
    const rM2 = this.iM ? rM : -1, rB2 = this.iB ? r2 : -1;
    const k0 = NB / lods[0][1], k1 = NB / lods[1][1], k2 = NB / lods[2][1];
    for (let i = 0, n = this.n; i < n; i += 1) {
      const dx = L[i * 8] - cx, dz = L[i * 8 + 2] - cz, d = dx * dx + dz * dz;
      let l = -1, a = 0;
      if (d < r1) { l = 0; a = Math.sqrt(d) * k0; } else if (d < rM2) { l = 1; a = Math.sqrt(d) * k1; } else if (d < rB2) { l = 2; a = Math.sqrt(d) * k2; }
      fin[i] = l;
      if (l < 0) continue;
      const c = l * (NB + 1) + Math.min(NB - 1, a | 0);
      code[i] = c;
      compte[c + 1] += 1;
    }
    // Où commence chaque anneau, finesse par finesse.
    for (let l = 0; l < 3; l += 1) for (let a = 1; a <= NB; a += 1) compte[l * (NB + 1) + a] += compte[l * (NB + 1) + a - 1];
    const tris = lods.map(([inst, r], l) => {
      if (!inst) return null;
      const t = inst.userData.tri;
      for (let a = 0; a <= NB; a += 1) t.debuts[a] = compte[l * (NB + 1) + a];
      Object.assign(t, { pas: r / NB, cx, cz, cy, dy: 0, rho: 0 });
      return t;
    });
    const curseur = compte.slice();
    const TT = lods.map(([inst]) => inst?.instanceMatrix.array), CC = lods.map(([inst]) => inst?.instanceColor.array), BB = lods.map(([inst]) => inst?.userData.boules);
    const dy = [0, 0, 0], rho = [0, 0, 0], y0 = cy ?? 0;
    // Second passage : chaque plante à sa place dans son anneau ; ce qu'elle occupe, en hauteur autour du centre et en travers autour de son pied.
    for (let i = 0; i < this.n; i += 1) {
      const l = fin[i];
      if (l < 0) continue;
      const j = curseur[code[i]]++, T = TT[l], C = CC[l];
      for (let q = 0; q < 16; q += 1) T[j * 16 + q] = mats[i * 16 + q];
      C[j * 3] = L[i * 8 + 5]; C[j * 3 + 1] = L[i * 8 + 6]; C[j * 3 + 2] = L[i * 8 + 7];
      // Sa boule : son pied, son haut, son large ; et le vent, qui peut la coucher de la moitié de sa taille.
      const B = BB[l], hP = (E[i * 3] - E[i * 3 + 1]) * 0.5;
      B[j * 4] = L[i * 8]; B[j * 4 + 1] = E[i * 3 + 1] + hP; B[j * 4 + 2] = L[i * 8 + 2];
      B[j * 4 + 3] = Math.hypot(E[i * 3 + 2], hP) + L[i * 8 + 3] * 0.5 + 1;
      const h = Math.max(Math.abs(E[i * 3] - y0), Math.abs(E[i * 3 + 1] - y0));
      if (h > dy[l]) dy[l] = h;
      if (E[i * 3 + 2] > rho[l]) rho[l] = E[i * 3 + 2];
    }
    for (let l = 0; l < 3; l += 1) if (tris[l]) { tris[l].dy = dy[l]; tris[l].rho = rho[l]; }
    for (let l = 0; l < 3; l += 1) {
      const inst = lods[l][0];
      if (!inst) continue;
      const t = tris[l], c = t.debuts[NB];
      t.n = c;
      if (cy === undefined) t.dy = Infinity;
      inst.count = c;
      inst.visible = c > 0;
      inst.instanceMatrix.clearUpdateRanges();
      inst.instanceMatrix.addUpdateRange(0, c * 16);
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.clearUpdateRanges();
      inst.instanceColor.addUpdateRange(0, c * 3);
      inst.instanceColor.needsUpdate = true;
      inst.userData.version += 1;
    }
  }
}
Espece.ANNEAUX = 64;

/* Le cadre de la caméra. Les plantes et les cailloux sont rangés autour du perso jusqu'à plus d'un kilomètre ; la caméra n'en voit souvent que
   quelques dizaines (une rue vue d'en haut : 39 sur 40 000). Les dessiner toutes coûtait à la carte graphique autant que le reste du décor
   (0,4 ms en 4K comme en 1600×900) : elle passe chaque sommet, même hors de l'image. Chaque finesse a donc un double, qui ne garde que ce que voit
   la caméra (la boule de chaque plante, que le vent ne fait pas sortir, dans un cadre un peu élargi pour le décalage de l'image) ; l'original
   garde toute la liste pour les cartes d'ombre, qui voient ailleurs. Juste avant le passage des matières (rendu.js), l'original sort de l'image
   (il ne revient que pour les cartes, voir OMBRE_SEULE dans ombres.js) et le double y entre ; juste après, tout reprend sa place : une autre
   prise de vue (les reflets des vitres) voit tout, comme avant.
   Le cadre gardé est plus large que celui de la caméra (EN_PLUS de l'écran de chaque côté, sans plan proche ni lointain) : tant que celui de la
   caméra y tient en entier (ses quatre coins proches dedans, ses quatre arêtes tournées vers l'intérieur), le tri reste bon, et on ne le refait que
   pour une liste qui vient d'être remplie. Pour qu'il coûte peu quand la caméra bouge, chaque liste est rangée dans une grille (des cases d'une
   quinzaine de plantes, avec leur boîte) : une case dehors est sautée, une case dedans est copiée sans regarder ses plantes. */
const AU_CADRE = [];
const EN_PLUS = 0.03, JEU = 0.05;
const cadre = new THREE.Frustum(), mCadre = new THREE.Matrix4(), mInv = new THREE.Matrix4(), vC = new THREE.Vector3();
const gardes = new WeakMap(), coins = new Float32Array(24);
const enCours = [];
// Le cadre de la caméra dans le repère du groupe, élargi de marge sur les côtés (une fraction de l'écran).
function cadreDe(pv, groupe, marge) {
  mCadre.copy(pv).multiply(groupe.matrixWorld);
  const e = mCadre.elements, k = 1 / (1 + marge);
  for (const i of [0, 4, 8, 12]) { e[i] *= k; e[i + 1] *= k; }
  return mCadre;
}
// Les quatre côtés du cadre (un plan : sa normale vers l'intérieur et sa constante), repoussés de JEU mètres.
function cotes(m, PL) {
  cadre.setFromProjectionMatrix(m);
  for (let i = 0; i < 4; i += 1) { const p = cadre.planes[i]; PL[i * 4] = p.normal.x; PL[i * 4 + 1] = p.normal.y; PL[i * 4 + 2] = p.normal.z; PL[i * 4 + 3] = p.constant + JEU; }
}
// Le cadre m tient-il dans les côtés PL ? Ses coins sur le plan proche, puis ses arêtes (du coin proche au coin lointain).
function tientDans(m, PL) {
  mInv.copy(m).invert();
  for (let c = 0; c < 8; c += 1) {
    vC.set(c & 1 ? 1 : -1, c & 2 ? 1 : -1, c < 4 ? -1 : 1).applyMatrix4(mInv);
    coins[c * 3] = vC.x; coins[c * 3 + 1] = vC.y; coins[c * 3 + 2] = vC.z;
  }
  for (let c = 0; c < 4; c += 1) {
    const x = coins[c * 3], y = coins[c * 3 + 1], z = coins[c * 3 + 2], dx = coins[c * 3 + 12] - x, dy = coins[c * 3 + 13] - y, dz = coins[c * 3 + 14] - z;
    if (!Number.isFinite(dx + dy + dz + x + y + z)) return false;
    for (let p = 0; p < 16; p += 4) {
      if (PL[p] * x + PL[p + 1] * y + PL[p + 2] * z + PL[p + 3] < 0) return false;
      if (PL[p] * dx + PL[p + 1] * dy + PL[p + 2] * dz < 0) return false;
    }
  }
  return true;
}
// La grille d'une liste : ses plantes rangées case par case (ordre), où commence chaque case, et la boîte de chacune (boules comprises).
function grille(inst) {
  const ud = inst.userData, n = ud.tri.n, B = ud.boules;
  const nc = Math.max(1, Math.min(32, Math.round(Math.sqrt(n / 16)))), nC = nc * nc;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let j = 0; j < n; j += 1) { const x = B[j * 4], z = B[j * 4 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const kx = nc / Math.max(1e-3, x1 - x0) * 0.99999, kz = nc / Math.max(1e-3, z1 - z0) * 0.99999;
  const g = ud.grille && ud.grille.ordre.length >= n && ud.grille.nC === nC ? ud.grille : { ordre: new Uint32Array(inst.instanceMatrix.count), debuts: new Int32Array(nC + 1), boites: new Float32Array(nC * 6), nC, cases: new Uint16Array(inst.instanceMatrix.count) };
  const { ordre, debuts, boites, cases } = g;
  debuts.fill(0);
  boites.fill(Infinity);
  for (let c = 0; c < nC; c += 1) { boites[c * 6 + 3] = -Infinity; boites[c * 6 + 4] = -Infinity; boites[c * 6 + 5] = -Infinity; }
  for (let j = 0; j < n; j += 1) {
    const x = B[j * 4], y = B[j * 4 + 1], z = B[j * 4 + 2], r = B[j * 4 + 3];
    const c = Math.min(nc - 1, ((x - x0) * kx) | 0) * nc + Math.min(nc - 1, ((z - z0) * kz) | 0);
    cases[j] = c;
    debuts[c + 1] += 1;
    const b = c * 6;
    if (x - r < boites[b]) boites[b] = x - r; if (y - r < boites[b + 1]) boites[b + 1] = y - r; if (z - r < boites[b + 2]) boites[b + 2] = z - r;
    if (x + r > boites[b + 3]) boites[b + 3] = x + r; if (y + r > boites[b + 4]) boites[b + 4] = y + r; if (z + r > boites[b + 5]) boites[b + 5] = z + r;
  }
  for (let c = 0; c < nC; c += 1) debuts[c + 1] += debuts[c];
  const curseur = debuts.slice(0, nC);
  for (let j = 0; j < n; j += 1) ordre[curseur[cases[j]]++] = j;
  ud.grille = g;
  ud.versionGrille = ud.version;
  return g;
}
function trierAuCadre(inst, garde) {
  const ud = inst.userData, vu = ud.vu, B = ud.boules, PL = garde.PL;
  const g = ud.versionGrille === ud.version ? ud.grille : grille(inst);
  const { ordre, debuts, boites, nC } = g;
  const T = inst.instanceMatrix.array, C = inst.instanceColor.array, TV = vu.instanceMatrix.array, CV = vu.instanceColor.array;
  let k = 0;
  for (let c = 0; c < nC; c += 1) {
    const d0 = debuts[c], d1 = debuts[c + 1];
    if (d0 === d1) continue;
    // La boîte de la case : dehors (tout entière derrière un côté), dedans (devant les quatre), ou à cheval.
    const b = c * 6;
    let dedans = true, dehors = false;
    for (let p = 0; p < 16; p += 4) {
      const a = PL[p], bb = PL[p + 1], cc = PL[p + 2], w = PL[p + 3];
      const haut = a * (a > 0 ? boites[b + 3] : boites[b]) + bb * (bb > 0 ? boites[b + 4] : boites[b + 1]) + cc * (cc > 0 ? boites[b + 5] : boites[b + 2]) + w;
      if (haut < 0) { dehors = true; break; }
      const bas = a * (a > 0 ? boites[b] : boites[b + 3]) + bb * (bb > 0 ? boites[b + 1] : boites[b + 4]) + cc * (cc > 0 ? boites[b + 2] : boites[b + 5]) + w;
      if (bas < 0) dedans = false;
    }
    if (dehors) continue;
    for (let o = d0; o < d1; o += 1) {
      const j = ordre[o];
      if (!dedans) {
        const x = B[j * 4], y = B[j * 4 + 1], z = B[j * 4 + 2], r = -B[j * 4 + 3];
        if (PL[0] * x + PL[1] * y + PL[2] * z + PL[3] < r || PL[4] * x + PL[5] * y + PL[6] * z + PL[7] < r
          || PL[8] * x + PL[9] * y + PL[10] * z + PL[11] < r || PL[12] * x + PL[13] * y + PL[14] * z + PL[15] < r) continue;
      }
      for (let q = 0; q < 16; q += 1) TV[k * 16 + q] = T[j * 16 + q];
      CV[k * 3] = C[j * 3]; CV[k * 3 + 1] = C[j * 3 + 1]; CV[k * 3 + 2] = C[j * 3 + 2];
      k += 1;
    }
  }
  vu.count = k;
  vu.instanceMatrix.clearUpdateRanges();
  vu.instanceMatrix.addUpdateRange(0, k * 16);
  vu.instanceMatrix.needsUpdate = true;
  vu.instanceColor.clearUpdateRanges();
  vu.instanceColor.addUpdateRange(0, k * 3);
  vu.instanceColor.needsUpdate = true;
  ud.versionVue = ud.version;
  ud.gardeVue = garde.fois;
}
AVANT_MATIERES.add({
  // pv : la projection et la vue de la caméra, sans le décalage de l'image ; marge : de combien on élargit le cadre (une fraction de l'écran).
  avant(scene, pv, marge) {
    let groupeVu = null, garde = null;
    for (const { groupe, insts } of AU_CADRE) {
      if (groupe.parent !== scene || !groupe.visible) continue;
      if (groupe !== groupeVu) {
        // Le cadre gardé pour ce groupe ; refait (fois + 1) si celui de la caméra n'y tient plus.
        groupeVu = groupe;
        garde = gardes.get(groupe);
        if (!garde) { garde = { PL: new Float32Array(16), fois: 0 }; gardes.set(groupe, garde); }
        if (!garde.fois || !tientDans(cadreDe(pv, groupe, marge), garde.PL)) { cotes(cadreDe(pv, groupe, marge + EN_PLUS), garde.PL); garde.fois += 1; }
      }
      for (const inst of insts) {
        const ud = inst.userData;
        if (ud.gardeVue !== garde.fois || ud.versionVue !== ud.version) trierAuCadre(inst, garde);
        ud.vu.visible = inst.visible && ud.vu.count > 0;
        inst.layers.mask = 0;
        OMBRE_SEULE.add(inst);
        enCours.push(inst);
      }
    }
  },
  apres() {
    for (const inst of enCours) {
      inst.layers.mask = 1;
      OMBRE_SEULE.delete(inst);
      inst.userData.vu.visible = false;
    }
    enCours.length = 0;
  },
});

/* Une carte d'ombre du soleil ne couvre qu'un carré autour du perso (44 m de côté pour la plus fine) : y dessiner toutes les plantes jusqu'à 1,6 km,
   c'était des millions de triangles pour rien, à chaque image. Les listes étant rangées par anneaux de distance, on n'en dessine que le début : tout ce qui, au
   plus loin, peut encore tomber dans la boîte de la carte. Le compte est large (la pente du soleil, le relief, la taille de la plante) : rien de ce
   qui porte une ombre dans la carte n'en sort. Sous un soleil très bas, la boîte s'allonge sans fin sur le sol : on dessine tout, comme avant. */
function compteOmbre(t, camO) {
  if (!t.n || !Number.isFinite(t.dy)) return t.n;
  const e = camO.matrixWorld.elements;
  const fx = -e[8], fy = -e[9], fz = -e[10];
  const sinE = -fy / Math.hypot(fx, fy, fz);
  if (sinE < 0.08) return t.n;
  const cosE = Math.sqrt(1 - sinE * sinE);
  // L'axe de la boîte, là où il passe à la hauteur du centre ; puis le plus loin, sur le sol, qu'un point de la boîte puisse être de cet axe.
  const k = (e[13] - t.cy) / -fy;
  const qx = e[12] + fx * k - t.cx, qz = e[14] + fz * k - t.cz;
  const demi = camO.right;
  const D = Math.hypot(qx, qz) + Math.hypot(demi, (demi + t.dy * cosE) / sinE) + t.rho;
  // Tout l'anneau où tombe cette distance, et ceux d'avant.
  const a = Math.floor(D / t.pas);
  return a >= Espece.ANNEAUX ? t.n : t.debuts[a + 1];
}
function ombreSeule(inst) {
  // Avant chaque carte (ombres.js) : rien à y dessiner, on n'y entre pas.
  inst.userData.ombrePour = (camO) => compteOmbre(inst.userData.tri, camO) > 0;
  inst.onBeforeShadow = (r, o, cam, camO) => {
    const t = o.userData.tri, a = compteOmbre(t, camO);
    if (a < o.count) { t.compte = o.count; o.count = a; }
  };
  inst.onAfterShadow = (r, o) => {
    const t = o.userData.tri;
    if (t.compte !== undefined) { o.count = t.compte; t.compte = undefined; }
  };
}

/* D'où l'on règle les plantes et les pierres : le perso, ou la caméra du montage de l'arrivée (main.js passe alors sa position, un Vector3).
   saut : le centre a sauté (une coupe du montage, un perso déplacé d'un coup, le passage de l'un à l'autre). Il faut alors tout refaire sur-le-champ :
   espèce par espèce, on verrait les plantes changer de dessin par paquets, pendant une demi-seconde, alors que rien ne bouge.
   k : la caméra du montage est basse, au ras des herbes, et le plan est court ; le dessin fin y va un peu plus loin, pour que sa bascule se voie moins. */
function suiviDuCentre() {
  let ax = 1e9, az = 1e9, avantRegard = null;
  return (c) => {
    const regard = Boolean(c.isVector3);
    const saut = regard !== avantRegard || Math.hypot(c.x - ax, c.z - az) > 6;
    ax = c.x;
    az = c.z;
    avantRegard = regard;
    return { regard, saut, k: regard ? 1.5 : 1 };
  };
}

// ---------------------------------------------------------------------------------------- la population
export function flore(libre, qualite = {}) {
  const r = hasard(777);
  const densite = qualite.ao === 0 ? 0.45 : qualite.ao >= 16 ? 1.5 : 1;
  const nb = (n) => Math.round(n * densite);
  const mFeuille = materiau("feuille", { deuxFaces: true, boule: true, rugueux: 0.8, encre: 0.42 });
  const mHerbe = materiau("herbe", { deuxFaces: true, boule: true, rugueux: 0.8, encre: 0.42 });
  const mCactus = materiau("cactus", { rugueux: 0.55, encre: 1 });
  const mBois = materiau("bois", { deuxFaces: true, rugueux: 0.9, encre: 0.8 });
  const groupe = new THREE.Group();
  groupe.name = "plantes";
  const especes = {};
  /* Jusqu'où une plante garde son dessin fin : la caméra est à une quinzaine de mètres du perso, et passé une cinquantaine de mètres un buisson
     ne fait plus que quelques points à l'écran. En Ultra on garde les distances d'origine ; plus bas, on les resserre (c'est le gros des triangles). */
  const fin = qualite.ao >= 16 ? 1 : qualite.ao >= 10 ? 0.6 : qualite.ao > 0 ? 0.5 : 0.45;
  const E = (nom, haute, basse, mat, loinH, loinB, o) => { especes[nom] = new Espece(haute, basse, mat, Math.max(30, loinH * fin), loinB, o); };
  const tonsS = [["#2e4a22", "#44652a", "#6a8a34", "#a6b84c"], ["#34501f", "#4f7230", "#7a9a3e", "#b3bf52"], ["#3b4f28", "#5c7838", "#8a9e46", "#c2c45c"]].map((t) => t.map(hex));
  tonsS.forEach((t, i) => E(`sauge${i}`, sauge(11 + i * 7, t, 72), sauge(11 + i * 7, t, 12, 0.22), mFeuille, 110, 1600));
  const tonsM = [["#3f5036", "#74845c", "#a9b288"], ["#3c4e30", "#6c7f50", "#9caa6c"], ["#465236", "#83896a", "#b8ba92"], ["#4a5230", "#8b9052", "#bdbd6e"]].map((t) => t.map(hex));
  tonsM.forEach((t, i) => E(`maquis${i}`, maquis(211 + i * 9, t, 8, 300), maquis(211 + i * 9, t, 4, 6, false), mFeuille, 110, 1600));
  const tonsH = [["#d8b646", "#c49c34", "#ecd26c"], ["#ceab40", "#b48f2c", "#e2c45a"], ["#c4a650", "#a58a3c", "#d9c672"], ["#d2bb64", "#b89a44", "#e6da90"]].map((t) => t.map(hex));
  tonsH.forEach((t, i) => E(`herbe${i}`, herbe(401 + i * 13, t, 22 + i * 3), herbe(401 + i * 13, t, 7), mHerbe, 46, 240, { ombre: false }));
  tonsH.slice(0, 2).forEach((t, i) => E(`grande${i}`, herbe(451 + i * 13, t, 44), herbe(451 + i * 13, t, 12), mHerbe, 46, 240, { ombre: false }));
  [0, 1].forEach((i) => E(`broussaille${i}`, broussaille(511 + i * 10, true), broussaille(511 + i * 10, false), mBois, 60, 400));
  BRAS.forEach((b, i) => E(`saguaro${i}`, saguaro(b, true), saguaro(b, false), mCactus, 170, 3000, { largeur: (h) => (0.15 + 0.026 * h) / 0.082 }));
  [0, 1, 2].forEach((i) => E(`figuier${i}`, figuier(701 + i * 11, true), figuier(701 + i * 11, false), mCactus, 90, 900));
  [0, 1, 2].forEach((i) => E(`cholla${i}`, cholla(801 + i * 17, true), cholla(801 + i * 17, false), mCactus, 90, 900));
  [0, 1].forEach((i) => E(`chamisa${i}`, chamisa(901 + i * 19, true), chamisa(901 + i * 19, false), mFeuille, 90, 800));
  E("yucca0", yucca(1001, [hex("#35562e"), hex("#8fae58")], true), yucca(1001, [hex("#35562e"), hex("#8fae58")], false, 14, 0.13), mFeuille, 90, 900);
  E("yucca1", yucca(1011, [hex("#2f5a3a"), hex("#7da463")], false, 40, 0.07), yucca(1011, [hex("#2f5a3a"), hex("#7da463")], false, 12, 0.14), mFeuille, 90, 900);
  [0, 1, 2].forEach((i) => E(`josue${i}`, josue(1101 + i * 29, true), josue(1101 + i * 29, false), mBois, 180, 2000));
  const tonsG = [["#2c4122", "#5f7434", "#a0a84a"], ["#30452a", "#68783c", "#a8ac52"], ["#364624", "#74803c", "#b4b458"]].map((t) => t.map(hex));
  tonsG.forEach((t, i) => E(`genevrier${i}`, genevrier(1201 + i * 31, t, true), genevrier(1201 + i * 31, t, false), mFeuille, 200, 3200));
  E("barrique0", barrique(true), barrique(false), mCactus, 70, 500);
  [0, 1].forEach((i) => E(`ocotillo${i}`, ocotillo(1401 + i * 7, true), ocotillo(1401 + i * 7, false), mBois, 110, 1100));
  /* Les chênes : trois ports, le grand étalé, le rond, le vieux penché plein de jours. On les voit de très loin : trois finesses, la fine jusqu'à une centaine de mètres,
     la moyenne jusqu'à 360, la lointaine jusqu'à 2,6 km. Un chêne deux fois plus haut n'est pas deux fois plus large : les petits sont plus trapus. */
  const mChene = materiau("chene", { deuxFaces: true, boule: true, rugueux: 0.82, encre: 0.55, arbre: true });
  const tonsC = [["#26351d", "#4a5f31", "#88954f"], ["#29381f", "#506537", "#8e9a58"], ["#2e391e", "#586632", "#9a9a56"]].map((t) => t.map(hex));
  const PORTS = [
    { large: 0.52, haut: 0.3, nb: 7, penche: 0.05, fourche: 0.26 },
    { large: 0.45, haut: 0.34, nb: 6, penche: 0.035, fourche: 0.3 },
    { large: 0.5, haut: 0.28, nb: 5, penche: 0.11, fourche: 0.32, jours: 1 },
  ];
  PORTS.forEach((p, i) => E(`chene${i}`, chene(1501 + i * 37, tonsC[i], p, 2), chene(1501 + i * 37, tonsC[i], p, 0), mChene, 110, 2600, { moyenne: chene(1501 + i * 37, tonsC[i], p, 1), loinM: 360, largeur: (h) => 1.4 + h * 0.9, ombreLoin: false }));
  // Où poussent les chênes : le relief le dit (couvert) ; tant qu'il ne le dit pas, la zone de secours.
  const densiteChene = typeof R.couvert === "function" ? (x, z) => R.couvert(x, z)?.chene ?? 0 : couvertSecours;

  const ton = () => { const k = 0.86 + r() * 0.28; return [k * (0.96 + r() * 0.08), k, k * (0.92 + r() * 0.12)]; };
  // Sous les chênes, c'est un pays d'herbe, pas de désert : les grands cactus s'y font rares. Le hasard est tiré quand même, le reste de la flore ne bouge pas.
  const CACTUS = /^(saguaro|figuier|cholla|barrique|josue)/;
  /* Une plante tient-elle sur son pied ? Au bord d'une berge ou d'une paroi, le vrai sol peut tomber sous elle alors que la pente lue sur la grille paraît douce.
     Un tronc ne doit pas montrer plus de 20 cm de vide sous lui ; une touffe, pas plus du quart de sa hauteur. Là où la grille est douce (moins de 0,2)
     et d'accord avec le vrai sol, on ne mesure rien. Ailleurs on regarde : la grille lisse en pente de 0,3 ou 0,4 une marche d'un mètre, plus fine qu'elle. */
  const TRONC = { saguaro: (h) => 0.15 + 0.026 * h, josue: () => 0.35, chene: () => 0.5, genevrier: () => 0.4, ocotillo: () => 0.2 };
  const tient = (nom, x, z, y, h) => {
    if (R.pente(x, z) < 0.2 && Math.abs(y - R.hauteur(x, z)) < 0.25) return true;
    const famille = nom.replace(/\d+$/, ""), tronc = TRONC[famille];
    const pied = tronc ? tronc(h) : h * (famille === "herbe" || famille === "grande" ? 0.25 : 0.3);
    return y - R.solSous(x, z, pied, pied < 0.5 ? 4 : 8, y + 0.02) <= (tronc ? 0.2 : Math.max(0.2, h * 0.25));
  };
  const pose = (nom, x, z, hauteur) => {
    const e = especes[nom];
    if (!e) return;
    const y = R.hauteurFine(x, z);
    const a = r() * 6.283, t = ton();
    if (CACTUS.test(nom) && densiteChene(x, z) * 1.4 > tache(x, z)) return;
    if (!tient(nom, x, z, y - 0.02, hauteur)) return;
    e.ajoute(x, y - 0.02, z, hauteur, a, t);
  };
  // Le sol décide : en plaques, jamais de manière uniforme.
  const plaques = (x, z, e, s) => R.fbm(x * e + 41, z * e - 17, 3) > s;
  const tirer = (n, rMin, rMax, marge, test, fait) => {
    let faits = 0;
    for (let essai = 0; essai < n * 7 && faits < n; essai += 1) {
      const a = r() * Math.PI * 2, d = rMin + (rMax - rMin) * r() ** 1.5;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!libre(x, z, marge)) continue;
      if (R.pente(x, z) > 0.42) continue;
      if (test && !test(x, z)) continue;
      fait(x, z);
      faits += 1;
    }
  };

  // Le maquis et la sauge : le fond du paysage.
  tirer(nb(5200), 70, 1600, 0.5, (x, z) => plaques(x, z, 0.012, 0.42), (x, z) => pose(r() < 0.45 ? `sauge${Math.floor(r() * 3)}` : `maquis${Math.floor(r() * 4)}`, x, z, 0.75 + r() * 1.05));
  // L'herbe sèche, partout, très nombreuse.
  tirer(nb(16000), 50, 900, 0.2, (x, z) => plaques(x, z, 0.03, 0.34), (x, z) => pose(r() < 0.75 ? `herbe${Math.floor(r() * 4)}` : `grande${Math.floor(r() * 2)}`, x, z, 0.35 + r() * 0.42));
  // Le long des routes : ce que les roues épargnent, en touffes au bord, et le maquis qui revient juste derrière. Ça dessine la route de loin.
  for (const ro of R.LIGNES.ROUTES) {
    for (let k = 1; k < ro.p.length; k += 1) {
      const a = ro.p[k - 1], b = ro.p[k];
      if (Math.hypot(a[0], a[1]) < 125) continue;
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      for (let s = 0; s < L; s += 2.4 + r() * 4.2) {
        const c = r() < 0.5 ? -1 : 1, dec = (ro.l * 0.5 + 1 + r() * r() * 6) * c;
        const x = a[0] + (b[0] - a[0]) * (s / L) + nx * dec, z = a[1] + (b[1] - a[1]) * (s / L) + nz * dec;
        if (!libre(x, z, 0.05)) continue;
        const t = r();
        if (t < 0.62) pose(`herbe${Math.floor(r() * 4)}`, x, z, 0.3 + r() * 0.42);
        else if (t < 0.84) pose(`sauge${Math.floor(r() * 3)}`, x, z, 0.5 + r() * 0.6);
        else pose(`maquis${Math.floor(r() * 4)}`, x, z, 0.6 + r() * 0.7);
      }
    }
  }
  // Plus loin, le maquis continue : le pays ne se vide pas passé le premier kilomètre.
  tirer(nb(4200), 480, 2300, 1, (x, z) => plaques(x, z, 0.008, 0.44), (x, z) => pose(r() < 0.4 ? `sauge${Math.floor(r() * 3)}` : `maquis${Math.floor(r() * 4)}`, x, z, 1 + r() * 1.3));
  // Les broussailles.
  tirer(nb(900), 60, 800, 0.5, null, (x, z) => pose(`broussaille${Math.floor(r() * 2)}`, x, z, 0.7 + r() * 0.7));
  // Les saguaros : ils restent à distance des rues, de plus en plus nombreux quand on s'éloigne, et par colonies.
  const N = P.plantes();
  for (const s of N.saguaros) pose(`saguaro${s.v}`, s.x, s.z, s.h);
  for (const s of N.josues) pose(`josue${s.v}`, s.x, s.z, s.h);
  // Les figuiers de Barbarie, en colonies.
  tirer(nb(320), 85, 1300, 1, (x, z) => plaques(x, z, 0.008, 0.46), (x, z) => {
    const n = 2 + Math.floor(r() * 5);
    for (let i = 0; i < n; i += 1) {
      const a = r() * 6.28, d = r() * 3.6;
      if (libre(x + Math.cos(a) * d, z + Math.sin(a) * d, 0.6)) pose(`figuier${Math.floor(r() * 3)}`, x + Math.cos(a) * d, z + Math.sin(a) * d, 1.15 + r() * 0.9);
    }
  });
  // Le cholla, plutôt au sud et à l'est.
  tirer(nb(520), 85, 1300, 1, (x, z) => plaques(x + z * 0.5, z, 0.006, 0.47), (x, z) => pose(`cholla${Math.floor(r() * 3)}`, x, z, 1.1 + r() * 1.4));
  // La chamisa, en tache jaune, surtout le long des lits à sec.
  tirer(nb(520), 90, 1200, 0.6, (x, z) => R.dansArroyo(x, z) > 0.04 || r() < 0.12, (x, z) => pose(`chamisa${Math.floor(r() * 2)}`, x, z, 0.9 + r() * 0.8));
  tirer(nb(320), 100, 1200, 0.6, null, (x, z) => pose(`yucca${Math.floor(r() * 2)}`, x, z, 1 + r() * 1.1));
  tirer(nb(160), 100, 900, 0.6, null, (x, z) => pose("barrique0", x, z, 0.45 + r() * 0.35));
  // L'ocotillo : ses fouets et leur bout rouge.
  tirer(nb(220), 110, 1100, 1, (x, z) => plaques(x, z + 400, 0.009, 0.5), (x, z) => pose(`ocotillo${Math.floor(r() * 2)}`, x, z, 2.6 + r() * 2.1));
  // Les genévriers, sur le haut des mesas, et quelques-uns en plaine vers le nord.
  for (let i = 0; i < nb(2600); i += 1) {
    const a = r() * Math.PI * 2, d = 260 + r() * 2500;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    const y = R.hauteur(x, z);
    if (y < 34 || R.pente(x, z, 8) > 0.4) continue;
    if (!plaques(x, z, 0.01, 0.48)) continue;
    pose(`genevrier${Math.floor(r() * 3)}`, x, z, 6 + r() * 7);
  }

  // Au pied des maisons, comme sur les dessins : des touffes et de petits buissons le long des murs et des planchers.
  const bords = P.BATIMENTS.flatMap((b) => [b.porche, b.poly].filter(Boolean));
  for (const poly of bords) {
    for (let i = 0; i < poly.length; i += 1) {
      const [ax, az] = P.versMonde(...poly[i]), [bx, bz] = P.versMonde(...poly[(i + 1) % poly.length]);
      const L = Math.hypot(bx - ax, bz - az);
      for (let s = 0; s < L; s += 0.9 + r() * 1.6) {
        if (r() < 0.25) continue;
        const u = s / L;
        const nx = (bz - az) / L, nz = -(bx - ax) / L;
        const dec = 0.25 + r() * r() * 1.6;
        for (const c of [1, -1]) {
          const x = ax + (bx - ax) * u + nx * dec * c, z = az + (bz - az) * u + nz * dec * c;
          if (!libre(x, z, 0.06)) continue;
          const t = r();
          if (t < 0.72) pose(`herbe${Math.floor(r() * 4)}`, x, z, 0.26 + r() * 0.34);
          else if (t < 0.92) pose(`grande${Math.floor(r() * 2)}`, x, z, 0.3 + r() * 0.3);
          else pose(`sauge${Math.floor(r() * 3)}`, x, z, 0.45 + r() * 0.45);
        }
      }
    }
  }
  /* Le long de la voie, de la sortie du tunnel à la ville : ce qu'on voit du train dans le jeu. Sur le plateau et sa corniche, des saguaros, du maquis, des figuiers ;
     dans le bassin, un maquis serré, gris-vert, troué de sable, et de loin en loin un saguaro. */
  {
    const q = hasard(4321);
    const V = R.LIGNES.VOIE_FINE, i0 = R.TUNNEL ? R.TUNNEL.ib : V.length;
    const poseQ = (nom, x, z, h) => { const e = especes[nom]; if (!e) return; const y = R.hauteurFine(x, z) - 0.02, a = q() * 6.283, t = ton(); if (tient(nom, x, z, y, h)) e.ajoute(x, y, z, h, a, t); };
    for (let i = i0; i < V.length - 1; i += 1) {
      const [ax, az] = V[i], [bx, bz] = V[i + 1];
      if (Math.hypot(ax, az) < 170) break;
      const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let k = 0; k < nb(64); k += 1) {
        const u = q(), lat = (q() < 0.5 ? -1 : 1) * (6.5 + q() ** 1.9 * 170);
        const x = ax + (bx - ax) * u + nx * lat, z = az + (bz - az) * u + nz * lat;
        if (!libre(x, z, 0.4) || R.dansPont(x, z, 4)) continue;
        const pe = R.pente(x, z);
        if (pe > 0.62) continue;
        const haut = R.hauteur(x, z) > 6.5, t = q();
        if (haut) {
          if (t < 0.13) poseQ(`saguaro${Math.floor(q() * BRAS.length)}`, x, z, 2.8 + q() * 3.2);
          else if (t < 0.18) poseQ(`figuier${Math.floor(q() * 3)}`, x, z, 1 + q() * 0.8);
          else if (t < 0.7) poseQ(q() < 0.45 ? `sauge${Math.floor(q() * 3)}` : `maquis${Math.floor(q() * 4)}`, x, z, 0.7 + q() * 0.9);
          else poseQ(`herbe${Math.floor(q() * 4)}`, x, z, 0.35 + q() * 0.4);
        } else {
          if (pe > 0.4) continue;
          if (t < 0.035) poseQ(`saguaro${Math.floor(q() * BRAS.length)}`, x, z, 3 + q() * 3);
          else if (t < 0.07) poseQ(`cholla${Math.floor(q() * 3)}`, x, z, 1 + q() * 1.2);
          else if (t < 0.84) poseQ(q() < 0.4 ? `sauge${Math.floor(q() * 3)}` : `maquis${Math.floor(q() * 4)}`, x, z, 0.85 + q() * 1.1);
          else poseQ(`herbe${Math.floor(q() * 4)}`, x, z, 0.35 + q() * 0.45);
        }
      }
    }
  }
  // Le rebord du plateau : pas une dune lisse. Du maquis accroché à la pente, quelques saguaros sur le replat.
  {
    const q = hasard(5151);
    const poseQ = (nom, x, z, h) => { const e = especes[nom]; if (!e) return; const y = R.hauteurFine(x, z) - 0.02, a = q() * 6.283, t = ton(); if (tient(nom, x, z, y, h)) e.ajoute(x, y, z, h, a, t); };
    const RB = R.REBORD;
    for (let i = 1; i < RB.length; i += 1) {
      const [ax, az] = RB[i - 1], [bx, bz] = RB[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let k = 0; k < nb(L * 0.9); k += 1) {
        const u = q(), lat = (q() - 0.45) * 90;
        const x = ax + (bx - ax) * u + nx * lat, z = az + (bz - az) * u + nz * lat;
        if (!libre(x, z, 0.4) || R.pente(x, z) > 0.75 || R.dansPont(x, z, 4)) continue;
        const t = q();
        if (t < 0.08) poseQ(`saguaro${Math.floor(q() * BRAS.length)}`, x, z, 2.6 + q() * 3);
        else if (t < 0.7) poseQ(q() < 0.4 ? `sauge${Math.floor(q() * 3)}` : `maquis${Math.floor(q() * 4)}`, x, z, 0.6 + q() * 0.9);
        else poseQ(`herbe${Math.floor(q() * 4)}`, x, z, 0.3 + q() * 0.4);
      }
    }
  }
  /* La plaine de l'ouest, au-delà de la gare : dans l'intro de RDR1, quand on quitte la ville à cheval, c'est un maquis bas et gris-vert, serré, troué de terre nue,
     jusqu'aux collines du fond. Des touffes basses et des broussailles sèches ; les saguaros y restent rares. Son propre hasard : le reste de la flore ne bouge pas. */
  {
    const q = hasard(6262);
    const poseQ = (nom, x, z, h) => { const e = especes[nom]; if (!e) return; const y = R.hauteurFine(x, z) - 0.02, a = q() * 6.283, t = ton(); if (tient(nom, x, z, y, h)) e.ajoute(x, y, z, h, a, t); };
    for (let k = 0, faits = 0; k < nb(4600) * 6 && faits < nb(4600); k += 1) {
      const a = Math.PI * (0.62 + q() * 0.76), d = 85 + 1300 * q() ** 1.4;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (x > -75 || !plaques(x, z, 0.021, 0.31) || !libre(x, z, 0.5) || R.pente(x, z) > 0.42 || R.dansPont(x, z, 4)) continue;
      faits += 1;
      const t = q();
      if (t < 0.5) poseQ(`maquis${Math.floor(q() * 4)}`, x, z, 0.6 + q() * 0.8);
      else if (t < 0.82) poseQ(`sauge${Math.floor(q() * 3)}`, x, z, 0.5 + q() * 0.6);
      else poseQ(`broussaille${Math.floor(q() * 2)}`, x, z, 0.6 + q() * 0.6);
    }
  }
  /* Cholla Springs, du côté où l'on marche : le même maquis gris-vert, par plaques, troué de terre nue, des touffes basses et des broussailles.
     Et le long des routes, la végétation qui s'écarte : rien sur la terre battue, des touffes au ras du bord, puis le maquis qui revient à quelques mètres,
     plus serré qu'ailleurs (la terre remuée et l'eau qui ruisselle du chemin). Ça dessine la route de loin. Son propre hasard : le reste de la flore ne bouge pas.
     La densité suit REGLAGES_ROUTES.bords (routes.js), au chargement. */
  {
    const q = hasard(7373), dens = REGLAGES_ROUTES.bords.v;
    const poseQ = (nom, x, z, h) => { const e = especes[nom]; if (!e) return; const y = R.hauteurFine(x, z) - 0.02, a = q() * 6.283, t = ton(); if (tient(nom, x, z, y, h)) e.ajoute(x, y, z, h, a, t); };
    const buisson = (x, z, k) => {
      const t = q();
      if (t < 0.46) poseQ(`maquis${Math.floor(q() * 4)}`, x, z, (0.55 + q() * 0.75) * k);
      else if (t < 0.84) poseQ(`sauge${Math.floor(q() * 3)}`, x, z, (0.5 + q() * 0.6) * k);
      else poseQ(`broussaille${Math.floor(q() * 2)}`, x, z, (0.55 + q() * 0.55) * k);
    };
    const n = nb(5200 * dens);
    for (let k = 0, faits = 0; k < n * 6 && faits < n; k += 1) {
      const a = q() * Math.PI * 2, d = 110 + 1050 * q() ** 1.25;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (x < -75 && Math.abs(Math.atan2(z, -x)) < 1.2) continue;
      if (!plaques(x, z, 0.017, 0.4) || !libre(x, z, 0.5) || R.pente(x, z) > 0.42 || R.dansPont(x, z, 4)) continue;
      faits += 1;
      buisson(x, z, 1);
    }
    for (const ro of R.LIGNES.ROUTES) {
      for (let k = 1; k < ro.p.length; k += 1) {
        const a = ro.p[k - 1], b = ro.p[k];
        if (Math.hypot(a[0], a[1]) < 110 || Math.abs(a[0]) > 1650 || Math.abs(a[1]) > 1500) continue;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
        for (let s = q() * 3; s < L; s += 3.2 / dens + q() * 2.4 / dens) {
          const c = q() < 0.5 ? -1 : 1, dec = (ro.l * 0.5 + 1.4 + q() ** 1.7 * 16) * c;
          const x = a[0] + (b[0] - a[0]) * (s / L) + nx * dec, z = a[1] + (b[1] - a[1]) * (s / L) + nz * dec;
          if (!libre(x, z, 0.3) || R.pente(x, z) > 0.45) continue;
          buisson(x, z, Math.abs(dec) < ro.l * 0.5 + 3 ? 0.7 : 1);
        }
        // L'herbe sèche : un tapis de touffes blondes jusqu'à une dizaine de mètres du bord, qui s'éclaircit en s'éloignant (là où l'on marche, seulement).
        const dH = REGLAGES_ROUTES.herbe.v;
        if (dH <= 0 || Math.abs(a[0]) > 1600 || Math.abs(a[1]) > 1450) continue;
        // Par bouquets de trois à cinq touffes : c'est ainsi qu'elle pousse, et c'est ce qui fait tapis.
        for (let s = q() * 0.5; s < L; s += 0.55 / dH + q() * 0.45 / dH) {
          const c = q() < 0.5 ? -1 : 1, dec = (ro.l * 0.5 + 0.4 + q() ** 1.6 * 12) * c;
          const x0 = a[0] + (b[0] - a[0]) * (s / L) + nx * dec, z0 = a[1] + (b[1] - a[1]) * (s / L) + nz * dec;
          for (let t = 3 + Math.floor(q() * 3); t > 0; t -= 1) {
            const x = x0 + (q() - 0.5) * 1.3, z = z0 + (q() - 0.5) * 1.3;
            if (!libre(x, z, 0.05)) continue;
            poseQ(q() < 0.8 ? `herbe${Math.floor(q() * 4)}` : `grande${Math.floor(q() * 2)}`, x, z, 0.32 + q() * 0.4);
          }
        }
      }
    }
  }
  /* Au pied du ballast (plan.js, BORD_BALLAST), des deux côtés de la voie : de l'herbe sèche et un peu de sauge, là où l'eau qui ruisselle des
     cailloux les fait pousser. Par plaques, avec des trous : un bord de voie, pas une haie. C'est là que le perso s'arrête (physique.js, approcher) :
     il a les pieds dans l'herbe, pas contre un mur. Ni sur les quais, ni dans le tunnel ou sur le viaduc, ni sur une route. Une seule sauge, et des
     herbes qui ne portent pas d'ombre : loin de la ville, où rien d'autre ne pousse, chaque espèce qu'on y ajoute est un dessin de plus.
     Son propre hasard : le reste de la flore ne bouge pas. */
  {
    const q = hasard(4949), B = P.BORD_VOIE, B0 = P.BORD_BALLAST;
    const poseQ = (nom, x, z, h) => { const e = especes[nom]; if (!e) return; const y = R.hauteurFine(x, z) - 0.02, a = q() * 6.283, t = ton(); if (tient(nom, x, z, y, h)) e.ajoute(x, y, z, h, a, t); };
    const surRoute = (x, z) => R.LIGNES.ROUTES.some((ro) => R.LIGNES.versLigne(ro.p, x, z) < ro.l * 0.5 + 0.3);
    for (let i = 0; i < B.axe.length; i += 1) {
      const [ax, az] = B.axe[i], [nx, nz] = B.nor[i];
      if (B.quai[i] || Math.abs(ax) > 1700 || Math.abs(az) > 1600 || R.dansTunnel(ax, az) || R.dansPont(ax, az, 6)) continue;
      for (const c of [1, -1]) {
        if (R.fbm(B.s[i] * 0.021 + (c > 0 ? 3 : 71), 5.5, 2) < 0.47 || q() > 0.5 * densite) continue;
        const lat = c * (B0 - 0.2 + q() ** 1.5 * 1.9), le = (q() - 0.5) * 0.9;
        const x = ax + nx * lat - nz * le, z = az + nz * lat + nx * le;
        if (R.pente(x, z) > 0.42 || surRoute(x, z)) continue;
        const t = q();
        if (t < 0.72) poseQ(`herbe${Math.floor(q() * 4)}`, x, z, 0.3 + q() * 0.38);
        else if (t < 0.86) poseQ(`grande${Math.floor(q() * 2)}`, x, z, 0.35 + q() * 0.35);
        else poseQ("sauge0", x, z, 0.45 + q() * 0.45);
      }
    }
  }
  /* Les chênes de Mescalero et de MacFarlane's Ranch. Jamais en forêt : des bosquets lâches de trois à huit arbres et des isolés, avec des prés entre eux.
     Chaque case de quarante mètres reçoit un bosquet ou un isolé, d'autant plus souvent que la densité voulue est forte. Pas sur les pentes raides, ni sur les routes,
     la voie ou les lits à sec ; rien en ville. Dans un bosquet, les couronnes se touchent à peine. Son propre hasard : le reste de la flore ne bouge pas. */
  {
    const q = hasard(8080);
    const tonQ = () => { const k = 0.88 + q() * 0.24; return [k * (0.96 + q() * 0.08), k, k * (0.92 + q() * 0.1)]; };
    const [x0, x1, z0, z1] = typeof R.couvert === "function" ? [-2600, 2600, -2600, 2600] : [560, 1880, -640, 370];
    const CASE = 40, PAS = 16, arbres = [], voisins = new Map();
    const placer = (x, z, h) => {
      if ((Math.abs(x) < 260 && Math.abs(z) < 220) || Math.hypot(x - 1480, z + 240) < 45) return;
      if (!libre(x, z, 5) || R.pente(x, z, 6) > 0.3 || R.dansArroyo(x, z) > 0.4 || R.dansPont(x, z, 10)) return;
      const i0 = Math.floor(x / PAS), j0 = Math.floor(z / PAS);
      for (let i = i0 - 1; i <= i0 + 1; i += 1) {
        for (let j = j0 - 1; j <= j0 + 1; j += 1) {
          for (const b of voisins.get(`${i},${j}`) || []) if (Math.hypot(b[0] - x, b[1] - z) < 0.36 * (b[2] + h)) return;
        }
      }
      const a = [x, z, h];
      arbres.push(a);
      const c = `${i0},${j0}`;
      if (!voisins.has(c)) voisins.set(c, []);
      voisins.get(c).push(a);
    };
    const taille = () => 7 + q() ** 0.8 * 5;
    for (let x = x0; x < x1; x += CASE) {
      for (let z = z0; z < z1; z += CASE) {
        const cx = x + q() * CASE, cz = z + q() * CASE;
        const d = densiteChene(cx, cz);
        if (d < 0.02 || q() > d * 0.95) continue;
        // Un isolé : souvent le plus grand du pré.
        if (q() < 0.38) { placer(cx, cz, Math.min(12.5, taille() + 0.8)); continue; }
        const n = 3 + Math.floor(q() * 6), ray = 7 + n * 2.2 + q() * 6;
        for (let k = 0; k < n; k += 1) {
          const a = q() * 6.283, e = ray * Math.sqrt(q());
          placer(cx + Math.cos(a) * e, cz + Math.sin(a) * e, taille() * (k === 0 ? 1.04 : 0.96));
        }
      }
    }
    // Un plafond, quelle que soit l'étendue que donne le relief ; et moins d'arbres dans les réglages légers.
    const garde = Math.min(1, 0.4 + 0.6 * densite), plafond = 1600;
    const retenus = arbres.filter(() => q() < garde);
    while (retenus.length > plafond) retenus.splice(Math.floor(q() * retenus.length), 1);
    for (const [x, z, h] of retenus) {
      const t = q(), v = t < 0.4 ? 0 : t < 0.75 ? 1 : 2;
      // Le pied s'enfonce un peu : sur une pente, l'évasement du tronc ne flotte pas.
      especes[`chene${v}`].ajoute(x, R.hauteurFine(x, z) - 0.12 - R.pente(x, z, 2) * 0.6, z, h, q() * 6.283, tonQ());
      // À son pied, de l'herbe haute, surtout vers le bord de l'ombre : l'arbre tient au sol. On ne la voit que de près.
      for (let k = 0, n = 5 + Math.floor(q() * 5); k < n; k += 1) {
        const a = q() * 6.283, e = 1.2 + h * (0.12 + q() * 0.4), gx = x + Math.cos(a) * e, gz = z + Math.sin(a) * e;
        if (!libre(gx, gz, 0.2)) continue;
        const nom = q() < 0.6 ? `grande${Math.floor(q() * 2)}` : `herbe${Math.floor(q() * 4)}`;
        especes[nom].ajoute(gx, R.hauteurFine(gx, gz) - 0.02, gz, 0.45 + q() * 0.5, q() * 6.283, tonQ());
      }
    }
  }
  const liste = Object.values(especes);
  let total = 0;
  for (const e of liste) { e.batir(groupe); total += e.n || 0; }
  /* Un peu à chaque image : c'est invisible, et ça ne coûte rien. Le centre est le perso ; pendant le montage de l'arrivée en train, main.js passe
     la position de la caméra (un Vector3) : elle est posée loin du perso, et les plantes qu'on voit sont autour d'elle, pas autour de la voiture qui passe. */
  let tour = 0, tPrec = null;
  const suivi = suiviDuCentre();
  return {
    inst: groupe,
    nb: total,
    maj(t, corps) {
      uTemps.value = t;
      // Le vent de la météo : les plantes battent plus vite et plus large quand il forcit.
      uVentT.value += Math.max(0, Math.min(0.1, t - (tPrec ?? t))) * (0.6 + 0.4 * VENT.k);
      tPrec = t;
      uVent.value.set(VENT.x, VENT.z, VENT.k);
      uVentR.value.set(VENT.s, VENT.fond);
      if (!corps) return;
      const { regard, saut, k } = suivi(corps);
      uEfface.value = regard ? 0 : 1;
      uPerso.value.set(corps.x, corps.z);
      if (saut) {
        for (const e of liste) e.remplir(corps.x, corps.z, k, corps.y);
        return;
      }
      // La caméra du montage file avec le train, à quinze mètres par seconde : on suit plus vite, pour que la bascule du dessin fin se fasse par petites bandes.
      for (let i = 0, n = regard ? 8 : 2; i < n; i += 1) {
        const e = liste[tour];
        tour = (tour + 1) % liste.length;
        if (Math.hypot(corps.x - e.dernier[0], corps.z - e.dernier[1]) > e.loinH * k * 0.08) e.remplir(corps.x, corps.z, k, corps.y);
      }
    },
  };
}

// ---------------------------------------------------------------------------------------- les pierres : des vraies, taillées, que l'encre du rendu détoure
/* Une pierre ne ressemble pas à une patate : on la taille par quelques plans, et elle garde des facettes franches que le soleil accroche. */
function geoCaillou(graine, details = 2) {
  const g = new THREE.IcosahedronGeometry(1, details);
  const p = g.attributes.position;
  const r = hasard(graine);
  const plans = [];
  for (let i = 0; i < 7; i += 1) {
    const az = r() * 6.283, el = r() * 1.4 - 0.2;
    plans.push([Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el), 0.56 + r() * 0.3]);
  }
  const dep = [r() * 10, r() * 10, r() * 10];
  for (let i = 0; i < p.count; i += 1) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + Math.sin(x * 3.1 + dep[0]) * Math.sin(y * 3.7 + dep[1]) * Math.sin(z * 2.9 + dep[2]) * 0.14;
    x *= k; y *= k; z *= k;
    for (const [a, b, c, d] of plans) {
      const t = x * a + y * b + z * c - d;
      if (t > 0) { x -= a * t; y -= b * t; z -= c * t; }
    }
    p.setXYZ(i, x, Math.max(y * 0.8, -0.32), z);
  }
  // Les facettes : les sommets ne sont pas partagés (IcosahedronGeometry les duplique), la normale reste celle de la face, mais on l'adoucit un peu en la tirant vers le centre.
  g.computeVertexNormals();
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i += 1) {
    const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1;
    const nx = n.getX(i) * 0.72 + (p.getX(i) / l) * 0.28, ny = n.getY(i) * 0.72 + (p.getY(i) / l) * 0.28, nz = n.getZ(i) * 0.72 + (p.getZ(i) / l) * 0.28;
    const q = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(i, nx / q, ny / q, nz / q);
  }
  const c = new Float32Array(p.count * 3).fill(1);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  g.setAttribute("aVent", new THREE.BufferAttribute(new Float32Array(p.count), 1));
  return g;
}
export function pierres(libre, qualite = {}) {
  const groupe = new THREE.Group();
  groupe.name = "pierres";
  const r = hasard(1999);
  const tons = ["#8a6a60", "#a07a60", "#7b6168", "#96755a", "#b09072", "#6e5a58"].map(hex);
  const ton = () => { const t = tons[Math.floor(r() * tons.length)]; const k = 0.82 + r() * 0.36; return [t[0] * k, t[1] * k, t[2] * k]; };
  const mat = materiau("pierre", { rugueux: 0.9, encre: 1, pied: 0 });
  const densite = qualite.ao === 0 ? 0.5 : 1;
  // Les gros : ce sont aussi des obstacles (plan.js). Les moyens. Le gravier, qu'on ne voit que tout près.
  const gros = [0, 1, 2].map((i) => new Espece(geoCaillou(31 + i * 19, 2), geoCaillou(31 + i * 19, 1), mat, 160, 2200, { ombreLoin: false }));
  const moyens = [0, 1, 2].map((i) => new Espece(geoCaillou(131 + i * 13, 1), geoCaillou(131 + i * 13, 0), mat, 70, 500));
  const gravier = [0, 1].map((i) => new Espece(geoCaillou(231 + i * 17, 1), geoCaillou(231 + i * 17, 0), mat, 22, 64, { ombre: false }));
  /* Une pierre, sur son vrai sol (relief.js, assise) : enfoncée si elle flotte un peu sur une pente, écartée si elle déborde dans le vide.
     Les dés sont tirés avant, toujours : une pierre écartée ne change ni la forme, ni la teinte, ni le tour des suivantes. y : une hauteur déjà décidée (plan.js), ou null si on l'a écartée. */
  const ajoute = (x, z, s, lot, y) => {
    const e = lot[Math.floor(r() * lot.length)], a = r() * 6.283, t = ton();
    const yP = y === undefined ? R.assise(x, z, s, R.hauteur(x, z) + s * 0.1) : y;
    if (yP !== null) e.ajoute(x, yP, z, s, a, t);
  };
  const N = P.plantes();
  for (const b of N.rochers) ajoute(b.x, b.z, b.s, gros, b.ecarte ? null : b.y);
  // Tout le long du rebord : des blocs tombés, au pied du ressaut.
  {
    const q = hasard(3141);
    const RB = R.REBORD;
    for (let i = 1; i < RB.length; i += 1) {
      const [ax, az] = RB[i - 1], [bx, bz] = RB[i], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let k = 0; k < L * 0.09 * densite; k += 1) {
        const u = q(), lat = (q() - 0.6) * 60;
        const x = ax + (bx - ax) * u + nx * lat, z = az + (bz - az) * u + nz * lat;
        if (!libre(x, z, 1) || R.dansPont(x, z, 5)) continue;
        const s = 0.5 + q() ** 2.2 * 3.2;
        ajoute(x, z, s, s > 1.2 ? gros : moyens);
      }
    }
  }
  // Au bord du plateau, le long de la corniche : des blocs tombés du rebord, gros et moyens, comme sous la falaise dans le jeu.
  {
    const q = hasard(2718);
    const V = R.LIGNES.VOIE_FINE, i0 = R.TUNNEL ? R.TUNNEL.ib : V.length;
    for (let i = i0; i < V.length - 1; i += 1) {
      const [ax, az] = V[i], [bx, bz] = V[i + 1];
      if (Math.hypot(ax, az) < 450) break;
      const L = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let k = 0; k < 5 * densite; k += 1) {
        const u = q(), lat = (q() < 0.62 ? -1 : 1) * (9 + q() * 70);
        const x = ax + (bx - ax) * u + nx * lat, z = az + (bz - az) * u + nz * lat;
        if (!libre(x, z, 1) || R.dansPont(x, z, 5)) continue;
        const s = 0.5 + q() ** 2 * 2.6;
        ajoute(x, z, s, s > 1.2 ? gros : moyens);
      }
    }
  }
  const grappe = (x, z, n, s) => {
    for (let i = 0; i < n; i += 1) {
      const a = r() * 6.28, d = r() * r() * s * 8;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (libre(px, pz, 0.05)) ajoute(px, pz, s * (0.3 + r() * r() * 1.2), s > 0.2 ? moyens : gravier);
    }
  };
  for (let i = 0; i < 820 * densite; i += 1) {
    const a = r() * 6.28, d = 30 + r() ** 1.4 * 700;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9;
    if (!libre(x, z, 0.1)) continue;
    grappe(x, z, 2 + Math.floor(r() * 7), 0.12 + r() * r() * 0.55);
  }
  // Le gravier, en semis : dans toute la ville et autour, là où l'on marche.
  for (let i = 0; i < 26000 * densite; i += 1) {
    const a = r() * 6.28, d = 4 + r() ** 0.8 * 340;
    const x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8;
    if (R.fbm(x * 0.09 + 5, z * 0.09, 2) < 0.46) continue;
    if (!libre(x, z, 0.03)) continue;
    ajoute(x, z, 0.02 + r() * r() * 0.07, gravier);
  }
  // Les galets des lits à sec.
  for (let i = 0; i < 6000 * densite; i += 1) {
    const a = r() * 6.28, d = 60 + r() * 900;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (R.dansArroyo(x, z) < 0.25) continue;
    if (libre(x, z, 0.05)) ajoute(x, z, 0.06 + r() * r() * 0.32, r() > 0.75 ? moyens : gravier);
  }
  // Au bord des rues.
  for (const c of P.CAILLOUX) {
    const [x, z] = P.versMonde(c.x, c.y);
    grappe(x, z, 6, 0.28);
  }
  const liste = [...gros, ...moyens, ...gravier];
  for (const e of liste) e.batir(groupe);
  let tour = 0;
  const suivi = suiviDuCentre();
  // Comme pour les plantes : le centre est le perso, ou la caméra du montage ; après un saut, tout est refait d'un coup.
  groupe.userData.maj = (corps) => {
    const { regard, saut, k } = suivi(corps);
    if (saut) {
      for (const e of liste) e.remplir(corps.x, corps.z, k, corps.y);
      return;
    }
    for (let i = 0, n = regard ? 3 : 1; i < n; i += 1) {
      const e = liste[tour];
      tour = (tour + 1) % liste.length;
      if (Math.hypot(corps.x - e.dernier[0], corps.z - e.dernier[1]) > e.loinH * k * 0.1) e.remplir(corps.x, corps.z, k, corps.y);
    }
  };
  return groupe;
}
