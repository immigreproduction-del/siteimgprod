/* Armadillo en 3D — ce qui pousse et ce qui traîne par terre. Plus aucune silhouette découpée : chaque plante a de vrais volumes, écrits en code, que la lumière modèle et que le moteur encre comme le reste de la ville.
   Les saguaros ont leurs côtes, les figuiers leurs raquettes, la sauge ses feuilles, l'herbe ses brins. Le feuillage reçoit des normales « en boule » : il se modèle comme une masse, à la manière d'un décor peint, et non comme un tas de petits plans.
   Chaque plante existe en deux finesses ; une seule liste par espèce, remplie selon la distance au joueur, un peu à chaque image.
   Ce qui pousse où suit le vrai Cholla Springs : saguaros, figuiers de Barbarie et maquis partout, cholla et chamisa par endroits, l'arbre de Josué seulement au sud-ouest, des genévriers sur les mesas. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import * as R from "./relief.js";

function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const mel = (a, b, t) => a + (b - a) * t;
const hex = (s) => { const c = new THREE.Color(s); return [c.r, c.g, c.b]; };
const melC = (a, b, t) => [mel(a[0], b[0], t), mel(a[1], b[1], t), mel(a[2], b[2], t)];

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
  const seg = fin ? 16 : 8, anneaux = fin ? 3 : 1;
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
  for (let i = 0; i < (fin ? 7 : 2); i += 1) {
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

/* Le virevoltant (Salsola) : une boule irrégulière de tiges fines. Elles partent d'un point près du centre, se ramifient en s'ouvrant comme un parapluie,
   se recourbent le long de la sphère et se croisent ; on voit à travers, surtout sur les bords. Rayon 1 : la taille et l'aplatissement se règlent sur l'instance.
   fin = false donne une version à bon marché pour les boules lointaines : la même boule (le hasard est tiré dans le même ordre), sans les brindilles ni la moitié des arceaux, aux tiges plus épaisses pour qu'elles se lisent. */
export function boulePiquante(graine = 3331, fin = true) {
  const F = new Forme();
  const r = hasard(graine);
  // Les tons de la paille : du blond au gris-beige, un peu de brun sec. Le cœur est plus sombre, comme dans l'ombre des tiges.
  const TONS = [hex("#c4ab74"), hex("#b3a074"), hex("#9d8e70"), hex("#928a77"), hex("#8c6f45"), hex("#baa97e")];
  const coeur = hex("#5a4528"), pointe = hex("#d8c89a");
  const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const alea = () => nrm([r() - 0.5, r() - 0.5, r() - 0.5]);
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // Un relief doux : la boule n'est jamais ronde, elle a des creux et des bosses.
  const ph = Array.from({ length: 6 }, () => r() * 6.283);
  const gonfle = (p) => {
    const k = 1 + 0.12 * Math.sin(p[0] * 2.2 + p[1] * 1.3 + ph[0]) * Math.cos(p[2] * 2.4 + ph[1]) + 0.07 * Math.sin(p[1] * 3.6 + p[2] * 1.9 + ph[2]) * Math.sin(p[0] * 2.9 + ph[3]);
    return [p[0] * k, p[1] * k, p[2] * k];
  };
  // Une tige : un tube fin qui s'amincit. Sombre près du cœur, claire à la pointe ; chaque tige a son ton.
  const tige = (pts, e, ton, nSeg, garde = true) => {
    if (!fin && !garde) return;
    const ch = lisser(pts.map(gonfle), nSeg ?? (fin ? pts.length + 1 : Math.max(3, pts.length - 1)));
    tube(F, ch, (t) => e * (fin ? 1 : 1.7) * (1 - t * 0.6), {
      rad: 3,
      couleur: (t) => {
        const q = ch[Math.round(t * (ch.length - 1))];
        const prof = lisse(0.1, 0.95, Math.hypot(q[0], q[1], q[2]));
        return melC(melC(coeur, ton, 0.3 + 0.7 * prof), pointe, lisse(0.55, 1, t) * 0.4 * prof);
      },
    });
  };
  // Une branche qui se ramifie : elle se recourbe de côté, la sphère la retient, et elle fait partir des cadettes.
  const branche = (p0, d0, L, niv, e, ton) => {
    const nb = niv === 0 ? 4 : 3;
    let p = p0.slice(), d = nrm(d0);
    const w = nrm(croix(d, alea()));
    const courbe = (0.5 + r() * 0.9) * (r() < 0.5 ? -1 : 1);
    const pts = [p.slice()], fourches = [];
    for (let k = 1; k <= nb; k += 1) {
      const rr = Math.hypot(p[0], p[1], p[2]);
      const ret = rr > 0.74 ? (rr - 0.74) * 2.6 / rr : 0;
      d = nrm([d[0] + w[0] * courbe * 0.42 + (r() - 0.5) * 0.3 - p[0] * ret, d[1] + w[1] * courbe * 0.42 + (r() - 0.5) * 0.3 - p[1] * ret, d[2] + w[2] * courbe * 0.42 + (r() - 0.5) * 0.3 - p[2] * ret]);
      p = [p[0] + d[0] * L / nb, p[1] + d[1] * L / nb, p[2] + d[2] * L / nb];
      const rp = Math.hypot(p[0], p[1], p[2]);
      if (rp > 1.0) p = [p[0] / rp, p[1] / rp, p[2] / rp];
      pts.push(p.slice());
      if (k >= 2 && k <= (niv === 0 ? 3 : 2)) fourches.push([p.slice(), d.slice()]);
    }
    tige(pts, e, ton, undefined, niv < 2);
    if (niv < 2) {
      for (const [fp, fd] of fourches) {
        const nf = niv === 0 ? 2 : (r() < 0.5 ? 2 : 1);
        for (let j = 0; j < nf; j += 1) {
          // La cadette part de côté, et plutôt vers l'extérieur.
          const a = alea();
          const sortie = nrm(fp);
          branche(fp, [fd[0] * 0.8 + a[0] * 1.0 + sortie[0] * 0.5, fd[1] * 0.8 + a[1] * 1.0 + sortie[1] * 0.5, fd[2] * 0.8 + a[2] * 1.0 + sortie[2] * 0.5], L * (0.6 + r() * 0.12), niv + 1, e * 0.68, ton);
        }
      }
    }
  };
  // Les maîtresses : réparties sur la sphère, elles partent toutes d'un point voisin du centre.
  const nm = 9;
  const base = [(r() - 0.5) * 0.14, (r() - 0.5) * 0.14, (r() - 0.5) * 0.14];
  for (let i = 0; i < nm; i += 1) {
    const y = 1 - (2 * (i + 0.5)) / nm, ra = Math.sqrt(1 - y * y), phi = i * 2.39996 + r() * 0.5;
    const d = nrm([Math.cos(phi) * ra + (r() - 0.5) * 0.3, y + (r() - 0.5) * 0.3, Math.sin(phi) * ra + (r() - 0.5) * 0.3]);
    branche(base, d, 0.62 + r() * 0.1, 0, 0.04, TONS[Math.floor(r() * TONS.length)]);
  }
  // Les arceaux : de longues tiges qui font le tour d'un bout de sphère et croisent les autres. C'est eux qui font la boule.
  const na = 26;
  for (let i = 0; i < na; i += 1) {
    const rho = 0.56 + Math.sqrt(r()) * 0.44;
    const p = alea(), t = nrm(croix(p, alea()));
    const ang = 1.0 + r() * 1.5, n = 7, dec = r() * 6.283;
    const pts = [];
    for (let k = 0; k <= n; k += 1) {
      const th = (ang * k) / n;
      const rk = rho * (1 + 0.07 * Math.sin(k * 1.7 + dec)) + (r() - 0.5) * 0.04;
      pts.push([(p[0] * Math.cos(th) + t[0] * Math.sin(th)) * rk, (p[1] * Math.cos(th) + t[1] * Math.sin(th)) * rk, (p[2] * Math.cos(th) + t[2] * Math.sin(th)) * rk]);
    }
    tige(pts, 0.019 + r() * 0.008, TONS[Math.floor(r() * TONS.length)], fin ? 12 : 6, i % 2 === 0);
  }
  // Les normales en boule : la boule se modèle comme une masse (une face claire, une face à l'ombre), pas comme un tas de bâtons.
  for (let i = 0; i < F.p.length; i += 3) {
    const x = F.p[i], y = F.p[i + 1], z = F.p[i + 2], l = Math.hypot(x, y, z) || 1;
    const nx = F.n[i] * 0.35 + (x / l) * 0.65, ny = F.n[i + 1] * 0.35 + (y / l) * 0.65, nz = F.n[i + 2] * 0.35 + (z / l) * 0.65, m = Math.hypot(nx, ny, nz) || 1;
    F.n[i] = nx / m; F.n[i + 1] = ny / m; F.n[i + 2] = nz / m;
  }
  // Une petite tige cassée dépasse, plus épaisse, claire à la cassure.
  {
    const d = nrm([r() - 0.5, -0.2 - r() * 0.5, r() - 0.5]);
    const a = [d[0] * 0.5, d[1] * 0.5, d[2] * 0.5], b = [d[0] * 1.13, d[1] * 1.13, d[2] * 1.13];
    const c = [(a[0] + b[0]) / 2 + (r() - 0.5) * 0.05, (a[1] + b[1]) / 2 + 0.03, (a[2] + b[2]) / 2 + (r() - 0.5) * 0.05];
    tube(F, lisser([a, c, b], 3), (t) => 0.034 - t * 0.008, { rad: 4, couleur: (t) => melC(hex("#a99a78"), hex("#efe6cc"), lisse(0.8, 1, t)) });
  }
  return F.geo();
}

// ---------------------------------------------------------------------------------------- les matières
const uTemps = { value: 0 };
const uPerso = { value: new THREE.Vector2() };
function materiau(nom, o = {}) {
  const m = new THREE.MeshBasicMaterial({ color: "#ffffff", vertexColors: true, side: o.deuxFaces ? THREE.DoubleSide : THREE.FrontSide, shadowSide: THREE.DoubleSide });
  m.userData.g = { rugueux: { value: o.rugueux ?? 0.85 }, encre: { value: o.encre ?? 1 }, pied: { value: o.pied ?? 0 } };
  if (o.boule) m.defines = { ...(m.defines || {}), SANS_RETOURNE: 1 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uTemps = uTemps;
    s.uniforms.uPerso = uPerso;
    s.vertexShader = `attribute float aVent; uniform float uTemps; uniform vec2 uPerso;\n${s.vertexShader}`
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vec3 oVent = instanceMatrix[3].xyz;
        float vt = sin(uTemps * 1.6 + oVent.x * 0.31 + oVent.z * 0.23) * 0.5 + sin(uTemps * 3.7 + oVent.x * 0.8 + position.y * 3.0) * 0.2;
        transformed.x += vt * aVent * 0.07;
        transformed.z += vt * aVent * 0.04;`)
      .replace("#include <project_vertex>", `#include <project_vertex>
        // Une grande plante entre la caméra et le perso s'efface : son ombre reste au sol, comme pour un bâtiment.
        {
          float hPlante = length(instanceMatrix[1].xyz);
          if (hPlante > 1.0) {
            vec2 aP = cameraPosition.xz, bP = uPerso - aP;
            float qP = clamp(dot(oVent.xz - aP, bP) / max(dot(bP, bP), 0.001), 0.0, 1.0);
            vec2 eP = oVent.xz - aP - bP * qP;
            float rP = 0.7 + hPlante * 0.14;
            if (qP > 0.02 && qP < 0.97 && dot(eP, eP) < rP * rP) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          }
        }`);
    K.preparerG(s, m);
  };
  m.customProgramCacheKey = () => `plante-${nom}`;
  return m;
}

/* Une espèce : toutes ses instances, et deux listes qu'on remplit selon la distance. */
class Espece {
  constructor(haute, basse, mat, loinH, loinB, o = {}) {
    this.liste = [];
    this.haute = haute;
    this.basse = basse;
    this.mat = mat;
    this.loinH = loinH;
    this.loinB = loinB;
    this.ombre = o.ombre ?? true;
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
      groupe.add(inst);
      return inst;
    };
    this.iH = creer(this.haute);
    if (this.basse) this.iB = creer(this.basse);
  }
  remplir(cx, cz) {
    if (!this.n) return;
    this.dernier = [cx, cz];
    const L = this.liste, H = this.iH.instanceMatrix.array, CH = this.iH.instanceColor.array, B = this.iB?.instanceMatrix.array, CB = this.iB?.instanceColor.array;
    const r1 = this.loinH * this.loinH, r2 = this.loinB * this.loinB;
    let nh = 0, nb = 0;
    for (let i = 0; i < this.n; i += 1) {
      const dx = L[i * 8] - cx, dz = L[i * 8 + 2] - cz, d = dx * dx + dz * dz;
      if (d < r1) {
        for (let k = 0; k < 16; k += 1) H[nh * 16 + k] = this.mats[i * 16 + k];
        CH[nh * 3] = L[i * 8 + 5]; CH[nh * 3 + 1] = L[i * 8 + 6]; CH[nh * 3 + 2] = L[i * 8 + 7];
        nh += 1;
      } else if (B && d < r2) {
        for (let k = 0; k < 16; k += 1) B[nb * 16 + k] = this.mats[i * 16 + k];
        CB[nb * 3] = L[i * 8 + 5]; CB[nb * 3 + 1] = L[i * 8 + 6]; CB[nb * 3 + 2] = L[i * 8 + 7];
        nb += 1;
      }
    }
    const poser = (inst, c) => {
      inst.count = c;
      inst.visible = c > 0;
      inst.instanceMatrix.clearUpdateRanges();
      inst.instanceMatrix.addUpdateRange(0, c * 16);
      inst.instanceMatrix.needsUpdate = true;
      inst.instanceColor.clearUpdateRanges();
      inst.instanceColor.addUpdateRange(0, c * 3);
      inst.instanceColor.needsUpdate = true;
    };
    poser(this.iH, nh);
    if (this.iB) poser(this.iB, nb);
  }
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
  const E = (nom, haute, basse, mat, loinH, loinB, o) => { especes[nom] = new Espece(haute, basse, mat, loinH, loinB, o); };
  const tonsS = [["#2e4a22", "#44652a", "#6a8a34", "#a6b84c"], ["#34501f", "#4f7230", "#7a9a3e", "#b3bf52"], ["#3b4f28", "#5c7838", "#8a9e46", "#c2c45c"]].map((t) => t.map(hex));
  tonsS.forEach((t, i) => E(`sauge${i}`, sauge(11 + i * 7, t, 72), sauge(11 + i * 7, t, 12, 0.22), mFeuille, 110, 1600));
  const tonsM = [["#3f5036", "#74845c", "#a9b288"], ["#3c4e30", "#6c7f50", "#9caa6c"], ["#465236", "#83896a", "#b8ba92"], ["#4a5230", "#8b9052", "#bdbd6e"]].map((t) => t.map(hex));
  tonsM.forEach((t, i) => E(`maquis${i}`, maquis(211 + i * 9, t, 8, 300), maquis(211 + i * 9, t, 4, 14, false), mFeuille, 110, 1600));
  const tonsH = [["#d8b646", "#c49c34", "#ecd26c"], ["#ceab40", "#b48f2c", "#e2c45a"], ["#c4a650", "#a58a3c", "#d9c672"], ["#d2bb64", "#b89a44", "#e6da90"]].map((t) => t.map(hex));
  tonsH.forEach((t, i) => E(`herbe${i}`, herbe(401 + i * 13, t, 22 + i * 3), herbe(401 + i * 13, t, 7), mHerbe, 46, 240, { ombre: false }));
  tonsH.slice(0, 2).forEach((t, i) => E(`grande${i}`, herbe(451 + i * 13, t, 44), herbe(451 + i * 13, t, 12), mHerbe, 46, 240, { ombre: false }));
  [0, 1].forEach((i) => E(`broussaille${i}`, broussaille(511 + i * 10, true), broussaille(511 + i * 10, false), mBois, 60, 400));
  BRAS.forEach((b, i) => E(`saguaro${i}`, saguaro(b, true), saguaro(b, false), mCactus, 170, 3000));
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

  const ton = () => { const k = 0.86 + r() * 0.28; return [k * (0.96 + r() * 0.08), k, k * (0.92 + r() * 0.12)]; };
  const pose = (nom, x, z, hauteur) => {
    const e = especes[nom];
    if (!e) return;
    const y = R.hauteurFine(x, z);
    e.ajoute(x, y - 0.02, z, hauteur, r() * 6.283, ton());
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
  const liste = Object.values(especes);
  let total = 0;
  for (const e of liste) { e.batir(groupe); total += e.n || 0; }
  // Un peu à chaque image : c'est invisible, et ça ne coûte rien.
  let tour = 0, debut = true;
  return {
    inst: groupe,
    nb: total,
    maj(t, corps) {
      uTemps.value = t;
      if (!corps) return;
      uPerso.value.set(corps.x, corps.z);
      if (debut) {
        for (const e of liste) e.remplir(corps.x, corps.z);
        debut = false;
        return;
      }
      for (let k = 0; k < 2; k += 1) {
        const e = liste[tour];
        tour = (tour + 1) % liste.length;
        if (Math.hypot(corps.x - e.dernier[0], corps.z - e.dernier[1]) > e.loinH * 0.08) e.remplir(corps.x, corps.z);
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
  const gros = [0, 1, 2].map((i) => new Espece(geoCaillou(31 + i * 19, 2), geoCaillou(31 + i * 19, 1), mat, 160, 2200));
  const moyens = [0, 1, 2].map((i) => new Espece(geoCaillou(131 + i * 13, 1), geoCaillou(131 + i * 13, 0), mat, 70, 500));
  const gravier = [0, 1].map((i) => new Espece(geoCaillou(231 + i * 17, 1), geoCaillou(231 + i * 17, 0), mat, 22, 64, { ombre: false }));
  const ajoute = (x, z, s, lot) => {
    const e = lot[Math.floor(r() * lot.length)];
    e.ajoute(x, R.hauteur(x, z) + s * 0.1, z, s, r() * 6.283, ton());
  };
  const N = P.plantes();
  for (const b of N.rochers) ajoute(b.x, b.z, b.s, gros);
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
  let tour = 0, debut = true;
  groupe.userData.maj = (corps) => {
    if (debut) {
      for (const e of liste) e.remplir(corps.x, corps.z);
      debut = false;
      return;
    }
    const e = liste[tour];
    tour = (tour + 1) % liste.length;
    if (Math.hypot(corps.x - e.dernier[0], corps.z - e.dernier[1]) > e.loinH * 0.1) e.remplir(corps.x, corps.z);
  };
  return groupe;
}
