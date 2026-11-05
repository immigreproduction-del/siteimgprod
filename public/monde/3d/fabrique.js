/* Armadillo en 3D — la fabrique : de quoi tailler de vrais objets dans le code. Une seule règle : chaque pièce est de la géométrie, lisse ou chanfreinée, avec sa couleur à elle,
   et tout ce qui partage une matière finit dans un seul maillage. Sert aux roues, aux voitures, au train, au mobilier. Les coordonnées sont en mètres, les UV aussi. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";

const coul = new THREE.Color();
export const rgb = (c) => {
  if (Array.isArray(c)) return c;
  coul.set(c);
  return [coul.r, coul.g, coul.b];
};

let matsPartagees = null;
// Les matières : du bois au fil visible, de la peinture laquée, du fer, du laiton, du cuir, de la toile.
export function matieres() {
  if (!matsPartagees) matsPartagees = nouvellesMatieres();
  return matsPartagees;
}
// Un jeu à part : pour ce qui doit pouvoir s'effacer tout seul (un flanc de voiture, un plancher d'étage).
export function nouvellesMatieres() {
  const g = K.grainBois();
  const toon = (o) => K.toon("#ffffff", { vertexColors: true, pied: 0.5, ...o });
  return {
    bois: toon({ map: g.map, relief: g.relief, rugueux: 0.74, encreOk: 0.7 }),
    peint: toon({ rugueux: 0.34, encreOk: 1 }),
    fer: toon({ rugueux: -0.46, encreOk: 1 }),
    laiton: toon({ rugueux: -0.24, encreOk: 1, pied: 0 }),
    cuir: toon({ rugueux: 0.42, encreOk: 0.6 }),
    toile: toon({ rugueux: 0.92, encreOk: 0.5 }),
    tissu: toon({ rugueux: 0.96, encreOk: 0.5, side: THREE.DoubleSide }),
    mat: toon({ rugueux: 0.8, encreOk: 0.5 }),
    noir: toon({ rugueux: 0.3, encreOk: 0.4, pied: 0 }),
    verre: K.toon("#ffffff", { vertexColors: true, rugueux: 0.06, encreOk: 0.5, pied: 0 }),
    lueur: K.toon("#ffffff", { vertexColors: true, rugueux: 0.5, encreOk: 0, pied: 0, emissif: 0xffa050 }),
  };
}

const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3();
const AXES = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

export class Fabrique {
  constructor() {
    this.lots = new Map();
    this.M = new THREE.Matrix4();
    this.N = new THREE.Matrix3();
    this.pile = [];
    this.E = new THREE.Object3D();
  }
  lot(cle) {
    if (!this.lots.has(cle)) this.lots.set(cle, { p: [], n: [], c: [], u: [], i: [] });
    return this.lots.get(cle);
  }
  // Se placer : tout ce qui suit est posé dans ce repère.
  dans(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    this.pile.push(this.M.clone());
    this.E.position.set(x, y, z);
    this.E.rotation.set(rx, ry, rz);
    this.E.scale.setScalar(s);
    this.E.updateMatrix();
    this.M.multiply(this.E.matrix);
    this.N.getNormalMatrix(this.M);
    return this;
  }
  sors() {
    this.M.copy(this.pile.pop());
    this.N.getNormalMatrix(this.M);
    return this;
  }
  avec(x, y, z, rx, ry, rz, fn) {
    this.dans(x, y, z, rx, ry, rz);
    fn(this);
    this.sors();
    return this;
  }
  sommet(l, x, y, z, nx, ny, nz, c, u = 0, v = 0) {
    vA.set(x, y, z).applyMatrix4(this.M);
    vB.set(nx, ny, nz).applyMatrix3(this.N).normalize();
    l.p.push(vA.x, vA.y, vA.z);
    l.n.push(vB.x, vB.y, vB.z);
    l.c.push(c[0], c[1], c[2]);
    l.u.push(u, v);
    return l.p.length / 3 - 1;
  }
  // Un quadrilatère à plat.
  quad(cle, a, b, c, d, couleur, uv = null) {
    const l = this.lot(cle), q = rgb(couleur);
    vA.fromArray(a); vB.fromArray(b); vC.fromArray(c);
    vD.subVectors(vB, vA).cross(vC.clone().sub(vA)).normalize();
    const n = [vD.x, vD.y, vD.z];
    const U = uv || [[0, 0], [Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 0], [Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])], [0, Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2])]];
    const i0 = this.sommet(l, ...a, ...n, q, ...U[0]);
    this.sommet(l, ...b, ...n, q, ...U[1]);
    this.sommet(l, ...c, ...n, q, ...U[2]);
    this.sommet(l, ...d, ...n, q, ...U[3]);
    l.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
    return this;
  }
  /* Une boîte, centrée sur (x, y, z), arêtes abattues. fil : l'axe le long duquel court le bois ("x", "y", "z"). */
  boite(cle, w, h, d, o = {}) {
    const { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, c = "#ffffff", ch = 0.006, fil = "x" } = o;
    const q = rgb(c);
    const l = this.lot(cle);
    const tourne = rx || ry || rz;
    this.dans(x, y, z, rx, ry, rz);
    const hx = w / 2, hy = h / 2, hz = d / 2, e = Math.min(ch, hx * 0.45, hy * 0.45, hz * 0.45);
    const graine = ((x * 12.9898 + y * 78.233 + z * 37.719 + w * 11.3 + h * 7.7) * 43758.5453) % 1;
    const uo = Math.abs(graine) * 3.7, vo = Math.abs(graine * 7.3) % 2;
    const face = (nx, ny, nz, ax, ay, az, bx, by, bz, ha, hb, hn) => {
      // Le plan de la face, moins le chanfrein ; puis les quatre biseaux.
      const px = nx * hn, py = ny * hn, pz = nz * hn;
      const pt = (s, t) => [px + ax * s + bx * t, py + ay * s + by * t, pz + az * s + bz * t];
      const uvDe = (P) => {
        const [a, b] = fil === "x" ? [P[0], nx ? P[2] : (ny ? P[2] : P[1])] : fil === "y" ? [P[1], nx ? P[2] : P[0]] : [P[2], ny ? P[0] : P[1]];
        return [a + uo, b + vo];
      };
      const ia = ha - e, ib = hb - e;
      const coins = [pt(-ia, -ib), pt(ia, -ib), pt(ia, ib), pt(-ia, ib)];
      const i0 = this.sommet(l, ...coins[0], nx, ny, nz, q, ...uvDe(coins[0]));
      this.sommet(l, ...coins[1], nx, ny, nz, q, ...uvDe(coins[1]));
      this.sommet(l, ...coins[2], nx, ny, nz, q, ...uvDe(coins[2]));
      this.sommet(l, ...coins[3], nx, ny, nz, q, ...uvDe(coins[3]));
      l.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      if (e <= 0) return;
      // Les biseaux, vers les arêtes de la face : un quart de la lumière accroche là.
      const bord = (s1, t1, s2, t2, ox, oy, oz) => {
        const a = pt(s1, t1), b = pt(s2, t2);
        const a2 = [a[0] + ox * e - nx * e, a[1] + oy * e - ny * e, a[2] + oz * e - nz * e];
        const b2 = [b[0] + ox * e - nx * e, b[1] + oy * e - ny * e, b[2] + oz * e - nz * e];
        const m = Math.SQRT1_2;
        const qq = [q[0] * 0.92, q[1] * 0.92, q[2] * 0.92];
        const j0 = this.sommet(l, ...a, (nx + ox) * m, (ny + oy) * m, (nz + oz) * m, qq, ...uvDe(a));
        this.sommet(l, ...b, (nx + ox) * m, (ny + oy) * m, (nz + oz) * m, qq, ...uvDe(b));
        this.sommet(l, ...b2, (nx + ox) * m, (ny + oy) * m, (nz + oz) * m, qq, ...uvDe(b2));
        this.sommet(l, ...a2, (nx + ox) * m, (ny + oy) * m, (nz + oz) * m, qq, ...uvDe(a2));
        l.i.push(j0, j0 + 2, j0 + 1, j0, j0 + 3, j0 + 2);
      };
      bord(-ia, -ib, ia, -ib, -bx, -by, -bz);
      bord(ia, ib, -ia, ib, bx, by, bz);
      bord(ia, -ib, ia, ib, ax, ay, az);
      bord(-ia, ib, -ia, -ib, -ax, -ay, -az);
    };
    face(1, 0, 0, 0, 0, -1, 0, 1, 0, hz, hy, hx);
    face(-1, 0, 0, 0, 0, 1, 0, 1, 0, hz, hy, hx);
    face(0, 1, 0, 1, 0, 0, 0, 0, -1, hx, hz, hy);
    face(0, -1, 0, 1, 0, 0, 0, 0, 1, hx, hz, hy);
    face(0, 0, 1, 1, 0, 0, 0, 1, 0, hx, hy, hz);
    face(0, 0, -1, -1, 0, 0, 0, 1, 0, hx, hy, hz);
    this.sors();
    void tourne;
    return this;
  }
  /* Une poutre d'un point à un autre : section w × h. */
  poutre(cle, a, b, w, h, o = {}) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const L = Math.hypot(dx, dy, dz);
    const m = new THREE.Matrix4();
    const X = new THREE.Vector3(dx / L, dy / L, dz / L);
    const haut = Math.abs(X.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
    const Z = new THREE.Vector3().crossVectors(X, haut).normalize();
    const Y = new THREE.Vector3().crossVectors(Z, X);
    m.makeBasis(X, Y, Z);
    m.setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    this.pile.push(this.M.clone());
    this.M.multiply(m);
    this.N.getNormalMatrix(this.M);
    this.boite(cle, L, h, w, o);
    this.sors();
    return this;
  }
  /* Un tube qui suit des points [x, y, z, rayon]. ecr : aplati (rapport hauteur / largeur). couleurs : une par point si besoin. */
  tube(cle, pts, o = {}) {
    const { c = "#ffffff", cotes = 8, ecr = 1, bouts = true, couleurs = null, haut = null } = o;
    const l = this.lot(cle);
    const n = pts.length;
    if (n < 2) return this;
    const T = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3();
    let debut = -1, dist = 0;
    for (let i = 0; i < n; i += 1) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (i === 0) {
        if (haut) R.set(...haut).cross(T).normalize();
        else R.set(Math.abs(T.y) > 0.9 ? 1 : 0, Math.abs(T.y) > 0.9 ? 0 : 1, 0).cross(T).normalize();
      }
      R.addScaledVector(T, -R.dot(T)).normalize();
      U.crossVectors(T, R).normalize();
      if (i) dist += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
      const q = rgb(couleurs ? couleurs[i] : c);
      const anneau = l.p.length / 3;
      if (i === 0) debut = anneau;
      for (let k = 0; k <= cotes; k += 1) {
        const a0 = (k / cotes) * Math.PI * 2, ca = Math.cos(a0), sa = Math.sin(a0);
        const r = p[3];
        const ox = R.x * ca * r + U.x * sa * r * ecr, oy = R.y * ca * r + U.y * sa * r * ecr, oz = R.z * ca * r + U.z * sa * r * ecr;
        const nx = R.x * ca * ecr + U.x * sa, ny = R.y * ca * ecr + U.y * sa, nz = R.z * ca * ecr + U.z * sa;
        this.sommet(l, p[0] + ox, p[1] + oy, p[2] + oz, nx, ny, nz, q, dist, (k / cotes) * r * 6.28);
      }
      if (i) {
        const a1 = anneau - cotes - 1;
        for (let k = 0; k < cotes; k += 1) l.i.push(a1 + k, a1 + k + 1, anneau + k + 1, a1 + k, anneau + k + 1, anneau + k);
      }
    }
    if (bouts) {
      for (const [idx, s] of [[0, 1], [n - 1, -1]]) {
        const p = pts[idx], v = pts[idx + (s > 0 ? 1 : -1)];
        const tx = p[0] - v[0], ty = p[1] - v[1], tz = p[2] - v[2], tl = Math.hypot(tx, ty, tz) || 1;
        const q = rgb(couleurs ? couleurs[idx] : c);
        const ctr = this.sommet(l, p[0], p[1], p[2], tx / tl, ty / tl, tz / tl, q, 0, 0);
        const a0 = idx === 0 ? debut : debut + (n - 1) * (cotes + 1);
        const pos = l.p, nor = l.n;
        const inv = new THREE.Matrix4().copy(this.M).invert();
        const vk = new THREE.Vector3();
        const bord = [];
        for (let k = 0; k <= cotes; k += 1) {
          vk.fromArray(pos, (a0 + k) * 3).applyMatrix4(inv);
          bord.push(this.sommet(l, vk.x, vk.y, vk.z, tx / tl, ty / tl, tz / tl, q, 0, 0));
        }
        void nor;
        for (let k = 0; k < cotes; k += 1) {
          if (idx === 0) l.i.push(ctr, bord[k + 1], bord[k]);
          else l.i.push(ctr, bord[k], bord[k + 1]);
        }
      }
    }
    return this;
  }
  /* Un volume de révolution autour d'un axe. profil : [[rayon, position, couleur?, arête?]...], du bas vers le haut. */
  tour(cle, profil, o = {}) {
    const { axe = "y", c = "#ffffff", segs = 18, x = 0, y = 0, z = 0, angle = Math.PI * 2 } = o;
    const l = this.lot(cle);
    this.dans(x, y, z, axe === "z" ? Math.PI / 2 : 0, 0, axe === "x" ? -Math.PI / 2 : 0);
    // On double les points marqués « arête » : une normale de chaque côté.
    const P = [];
    for (let i = 0; i < profil.length; i += 1) {
      const [r, h, cc, arete] = profil[i];
      const a = profil[Math.max(0, i - 1)], b = profil[Math.min(profil.length - 1, i + 1)];
      if (arete && i > 0 && i < profil.length - 1) {
        P.push({ r, h, cc, tr: r - a[0], th: h - a[1] });
        P.push({ r, h, cc, tr: b[0] - r, th: b[1] - h, coupe: true });
      } else P.push({ r, h, cc, tr: b[0] - a[0], th: b[1] - a[1] });
    }
    let avant = -1;
    for (let i = 0; i < P.length; i += 1) {
      const p = P[i];
      const tl = Math.hypot(p.tr, p.th) || 1;
      const nr = p.th / tl, nh = -p.tr / tl;
      const q = rgb(p.cc || c);
      const debut = l.p.length / 3;
      for (let k = 0; k <= segs; k += 1) {
        const a = (k / segs) * angle, ca = Math.cos(a), sa = Math.sin(a);
        this.sommet(l, ca * p.r, p.h, sa * p.r, ca * nr, nh, sa * nr, q, (k / segs) * angle * p.r, p.h);
      }
      if (i && !p.coupe) for (let k = 0; k < segs; k += 1) l.i.push(avant + k, debut + k, debut + k + 1, avant + k, debut + k + 1, avant + k + 1);
      avant = debut;
    }
    this.sors();
    return this;
  }
  /* Un anneau plat à section rectangulaire : un bandage, une jante. Autour de l'axe z par défaut. */
  anneau(cle, rExt, rInt, large, o = {}) {
    const { c = "#ffffff", segs = 40, x = 0, y = 0, z = 0, axe = "z", varie = null, angle = Math.PI * 2 } = o;
    const l = this.lot(cle);
    this.dans(x, y, z, axe === "y" ? Math.PI / 2 : 0, axe === "x" ? Math.PI / 2 : 0, 0);
    const ch = Math.min(0.006, (rExt - rInt) * 0.3, large * 0.3);
    for (let k = 0; k < segs; k += 1) {
      const a0 = (k / segs) * angle, a1 = ((k + 1) / segs) * angle;
      const q = rgb(varie ? varie(k) : c);
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const w = large / 2;
      const nappe = (r0, z0, nr0, nz0, r1, z1, nr1, nz1, uo) => {
        const i0 = l.p.length / 3;
        this.sommet(l, c0 * r0, s0 * r0, z0, c0 * nr0, s0 * nr0, nz0, q, a0 * r0 + uo, z0);
        this.sommet(l, c1 * r0, s1 * r0, z0, c1 * nr0, s1 * nr0, nz0, q, a1 * r0 + uo, z0);
        this.sommet(l, c1 * r1, s1 * r1, z1, c1 * nr1, s1 * nr1, nz1, q, a1 * r1 + uo, z1);
        this.sommet(l, c0 * r1, s0 * r1, z1, c0 * nr1, s0 * nr1, nz1, q, a0 * r1 + uo, z1);
        l.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
      };
      nappe(rExt, -w + ch, 1, 0, rExt, w - ch, 1, 0, 0);
      nappe(rInt, w - ch, -1, 0, rInt, -w + ch, -1, 0, 1);
      nappe(rExt - ch, w, 0, 1, rInt + ch, w, 0, 1, 2);
      nappe(rInt + ch, -w, 0, -1, rExt - ch, -w, 0, -1, 3);
      nappe(rExt, w - ch, Math.SQRT1_2, Math.SQRT1_2, rExt - ch, w, Math.SQRT1_2, Math.SQRT1_2, 4);
      nappe(rExt - ch, -w, Math.SQRT1_2, -Math.SQRT1_2, rExt, -w + ch, Math.SQRT1_2, -Math.SQRT1_2, 4);
      nappe(rInt + ch, w, -Math.SQRT1_2, Math.SQRT1_2, rInt, w - ch, -Math.SQRT1_2, Math.SQRT1_2, 4);
      nappe(rInt, -w + ch, -Math.SQRT1_2, -Math.SQRT1_2, rInt + ch, -w, -Math.SQRT1_2, -Math.SQRT1_2, 4);
    }
    this.sors();
    return this;
  }
  /* Une surface lisse sur une grille de points : grille[i][j] = [x, y, z]. Les normales sont celles de la surface. */
  nappe(cle, grille, o = {}) {
    const { c = "#ffffff", couleur = null, boucleJ = false, inverse = false, echUv = 1 } = o;
    const l = this.lot(cle);
    const ni = grille.length, nj = grille[0].length;
    const N = [];
    const g = (i, j) => grille[Math.max(0, Math.min(ni - 1, i))][boucleJ ? (j + nj) % nj : Math.max(0, Math.min(nj - 1, j))];
    for (let i = 0; i < ni; i += 1) {
      for (let j = 0; j < nj; j += 1) {
        const a = g(i + 1, j), b = g(i - 1, j), e = g(i, j + 1), f = g(i, j - 1);
        vA.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        vB.set(e[0] - f[0], e[1] - f[1], e[2] - f[2]);
        vC.crossVectors(vB, vA).normalize();
        if (inverse) vC.negate();
        N.push([vC.x, vC.y, vC.z]);
      }
    }
    const debut = l.p.length / 3;
    for (let i = 0; i < ni; i += 1) {
      for (let j = 0; j < nj; j += 1) {
        const p = grille[i][j], n = N[i * nj + j];
        const q = rgb(couleur ? couleur(i, j, p) : c);
        this.sommet(l, p[0], p[1], p[2], n[0], n[1], n[2], q, (i / (ni - 1)) * echUv * ni * 0.1, (j / nj) * echUv * nj * 0.1);
      }
    }
    const fin = boucleJ ? nj : nj - 1;
    for (let i = 0; i < ni - 1; i += 1) {
      for (let j = 0; j < fin; j += 1) {
        const a = debut + i * nj + j, b = debut + i * nj + ((j + 1) % nj), d = a + nj, e = b + nj;
        if (inverse) l.i.push(a, d, e, a, e, b);
        else l.i.push(a, e, d, a, b, e);
      }
    }
    return this;
  }
  // Une boule, un peu écrasée si l'on veut.
  boule(cle, r, o = {}) {
    const { x = 0, y = 0, z = 0, c = "#ffffff", sx = 1, sy = 1, sz = 1, segs = 12 } = o;
    const g = [];
    for (let i = 0; i <= segs; i += 1) {
      // Un rien à côté des pôles : une normale s'y calcule, pas de trou noir.
      const t = Math.max(0.015, Math.min(Math.PI - 0.015, (i / segs) * Math.PI)), ligne = [];
      for (let j = 0; j < segs * 2; j += 1) {
        const a = (j / (segs * 2)) * Math.PI * 2;
        ligne.push([x + Math.cos(a) * Math.sin(t) * r * sx, y + Math.cos(t) * r * sy, z + Math.sin(a) * Math.sin(t) * r * sz]);
      }
      g.push(ligne);
    }
    return this.nappe(cle, g, { c, boucleJ: true });
  }
  // Tout rassembler : un maillage par matière, dans un groupe. mats : pour remplacer une matière (un bois peint à part, par exemple).
  finir(parent = null, mats = {}) {
    const M = matieres();
    const groupe = parent || new THREE.Group();
    for (const [cle, l] of this.lots) {
      if (!l.i.length) continue;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(l.p, 3));
      geo.setAttribute("normal", new THREE.Float32BufferAttribute(l.n, 3));
      // Le fil du bois assombrit ce qu'il couvre (sa moyenne est grise) : on le compense, la couleur demandée reste la couleur vue.
      if (cle === "bois") for (let i = 0; i < l.c.length; i += 1) l.c[i] = Math.min(1, l.c[i] * 1.75);
      geo.setAttribute("color", new THREE.Float32BufferAttribute(l.c, 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(l.u, 2));
      geo.setIndex(l.i);
      const m = new THREE.Mesh(geo, mats[cle] || M[cle] || M.mat);
      m.castShadow = cle !== "lueur" && cle !== "verre";
      m.receiveShadow = true;
      m.name = cle;
      groupe.add(m);
    }
    return groupe;
  }
}

// Une courbe lisse entre des points [x, y, z, r] : n points par intervalle.
export function lisser(pts, n = 6) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k += 1) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1), f(2), Math.max(0.0005, f(3))]);
    }
  }
  out.push([...pts.at(-1)]);
  return out;
}

/* ---------------------------------------------------------------------------------------- la peau par volumes : une fonction de distance devient un maillage lisse (Naive Surface Nets, évalué seulement près de la surface). */
const COINS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
const ARETES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
export function peauVolume(sdf, min, max, pas) {
  const nx = Math.ceil((max[0] - min[0]) / pas) + 1, ny = Math.ceil((max[1] - min[1]) / pas) + 1, nz = Math.ceil((max[2] - min[2]) / pas) + 1;
  const V = new Float32Array(nx * ny * nz).fill(1);
  const id = (i, j, k) => i + j * nx + k * nx * ny;
  // D'abord un quadrillage grossier : on n'affine que les blocs que la surface peut traverser.
  const B = 8;
  const pasB = pas * B, diag = pasB * Math.sqrt(3) * 0.75;
  for (let kb = 0; kb < nz; kb += B) for (let jb = 0; jb < ny; jb += B) for (let ib = 0; ib < nx; ib += B) {
    const d = sdf(min[0] + (ib + B / 2) * pas, min[1] + (jb + B / 2) * pas, min[2] + (kb + B / 2) * pas);
    if (Math.abs(d) > diag * 1.5) {
      const s = d < 0 ? -1 : 1;
      for (let k = kb; k < Math.min(nz, kb + B + 1); k += 1) for (let j = jb; j < Math.min(ny, jb + B + 1); j += 1) for (let i = ib; i < Math.min(nx, ib + B + 1); i += 1) V[id(i, j, k)] = s;
      continue;
    }
    for (let k = kb; k < Math.min(nz, kb + B + 1); k += 1) for (let j = jb; j < Math.min(ny, jb + B + 1); j += 1) for (let i = ib; i < Math.min(nx, ib + B + 1); i += 1) V[id(i, j, k)] = sdf(min[0] + i * pas, min[1] + j * pas, min[2] + k * pas);
  }
  const cases = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], nor = [], idx = [];
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of ARETES) {
      const A = COINS[a], C = COINS[b];
      const va = V[id(i + A[0], j + A[1], k + A[2])], vb = V[id(i + C[0], j + C[1], k + C[2])];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += A[0] + (C[0] - A[0]) * t;
      sy += A[1] + (C[1] - A[1]) * t;
      sz += A[2] + (C[2] - A[2]) * t;
      c += 1;
    }
    if (!c) continue;
    const x = min[0] + (i + sx / c) * pas, y = min[1] + (j + sy / c) * pas, z = min[2] + (k + sz / c) * pas;
    cases[id(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const e = pas * 0.5;
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d, retourne) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (retourne) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const s0 = V[id(i, j, k)] < 0;
    if (s0 !== (V[id(i + 1, j, k)] < 0)) quad(cases[id(i, j - 1, k - 1)], cases[id(i, j, k - 1)], cases[id(i, j, k)], cases[id(i, j - 1, k)], !s0);
    if (s0 !== (V[id(i, j + 1, k)] < 0)) quad(cases[id(i - 1, j, k - 1)], cases[id(i - 1, j, k)], cases[id(i, j, k)], cases[id(i, j, k - 1)], !s0);
    if (s0 !== (V[id(i, j, k + 1)] < 0)) quad(cases[id(i - 1, j - 1, k)], cases[id(i, j - 1, k)], cases[id(i, j, k)], cases[id(i - 1, j, k)], !s0);
  }
  return { pos, nor, idx };
}
// Les briques des volumes : deux masses qui se fondent, un ovoïde, un fuseau.
export const fond = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const creuse = (a, b, k) => -fond(-a, b, k);
export const ovoide = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
};
export const fuseau = (x, y, z, ax, ay, az, bx, by, bz, ra, rb, ecrZ = 1) => {
  const wz = (z - az) * ecrZ, bzz = (bz - az) * ecrZ;
  const px = x - ax, py = y - ay, vx = bx - ax, vy = by - ay;
  const L2 = vx * vx + vy * vy + bzz * bzz;
  const t = Math.max(0, Math.min(1, (px * vx + py * vy + wz * bzz) / (L2 || 1)));
  return Math.hypot(px - vx * t, py - vy * t, wz - bzz * t) - (ra + (rb - ra) * t);
};
void AXES;
