/* Armadillo en 3D — ce qu'il y a autour de la ville, à sa place, pour qui connaît bien : au sud-est Coot's Chapel et son cimetière à gauche de l'église ; au sud l'affleurement de Two Crows,
   sa ruine de brique, son chariot et ses latrines ; à l'ouest Odd Fellow's Rest puis Ridgewood Farm, sa grange, ses champs et son moulin ; au sud-ouest Mercer Station, et Fort Mercer dans sa plaine ;
   au nord-nord-est Hanging Rock et l'arbre de la corde ; au sud-ouest, vers la rivière, les derricks de Plainview ; et aux carrefours, les poteaux qui disent où l'on va. Tout est en mètres, chaque lieu dans son repère. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import * as R from "./relief.js";
import { atelier } from "./pieces.js";
import { Fabrique } from "./fabrique.js";
import * as RT from "./routes.js";

function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const rectC = (x1, z1, x2, z2) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];

function lieu(id, couleurs, x, z, y = null) {
  const g = new THREE.Group();
  g.name = id;
  g.position.set(x, y ?? R.hauteur(x, z), z);
  g.updateMatrixWorld(true);
  const A = atelier(g, couleurs);
  // Le vrai sol, dans le repère du lieu : ce qui va loin du centre (les clôtures, les murs d'enceinte) quitte souvent le replat.
  const y0 = g.position.y, sol = (lx, lz) => R.hauteurFine(x + lx, z + lz) - y0;
  return { g, A, m: A.m, sol };
}
// Le sol descend-il sous y le long d'un segment (repère du lieu) ? De combien, au plus : de quoi enfoncer un mur sur une pente.
function creux(sol, a, b, y = 0) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
  let c = 0;
  for (let k = 0; k <= n; k += 1) c = Math.max(c, y - sol(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n));
  return c;
}
// Faut-il suivre le sol sur ce segment ? Seulement s'il s'écarte de y : ailleurs, la clôture reste telle qu'elle était, d'un seul tenant.
function suitLeSol(sol, a, b, y) {
  if (!sol) return false;
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.5));
  for (let k = 0; k <= n; k += 1) if (Math.abs(sol(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n) - y) > 0.08) return true;
  return false;
}

// Une branche ronde, de plus en plus fine.
function branche(A, g, a, b, r0, r1, matiere) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const d = new THREE.Vector3().subVectors(vb, va), l = d.length();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, l, 7, 1), matiere);
  c.position.copy(va).addScaledVector(d, 0.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  c.castShadow = true;
  g.add(c);
}
// Un arbre mort : tordu, sans une feuille.
function arbreMort(A, g, x, y, z, h, graine, matiere) {
  const r = hasard(graine * 197 + 3);
  const pointes = [];
  const pousse = (p, dir, l, e, n) => {
    const fin = [p[0] + dir[0] * l, p[1] + dir[1] * l, p[2] + dir[2] * l];
    branche(A, g, p, fin, e, e * 0.68, matiere);
    if (n <= 0) { pointes.push(fin); return; }
    const nb = n > 2 ? 2 : 1 + Math.round(r());
    for (let k = 0; k <= nb; k += 1) {
      const a = r() * 6.28, ec = 0.35 + r() * 0.55;
      const nd = new THREE.Vector3(dir[0] + Math.cos(a) * ec, dir[1] * 0.75 + (r() - 0.3) * 0.2, dir[2] + Math.sin(a) * ec).normalize();
      pousse(fin, [nd.x, nd.y, nd.z], l * (0.62 + r() * 0.2), e * 0.62, n - 1);
    }
  };
  pousse([x, y - 0.2, z], [0.08, 1, 0.05], h * 0.42, h * 0.052, 4);
  return pointes;
}
// Une clôture de piquets, d'un point à un autre.
/* Un soubassement sous un bâtiment posé sur une pente : du niveau du lieu jusqu'au plus bas du sol sous ses murs. Sur le replat, rien.
   Le lieu est posé à la hauteur de son centre ; là où le terrain descend, sans lui, on verrait le jour sous le plancher. */
function soubassement(A, g, sol, x1, z1, x2, z2, matiere) {
  const c = Math.max(creux(sol, [x1, z1], [x2, z1]), creux(sol, [x2, z1], [x2, z2]), creux(sol, [x2, z2], [x1, z2]), creux(sol, [x1, z2], [x1, z1]), creux(sol, [x1, z1], [x2, z2]), creux(sol, [x2, z1], [x1, z2]));
  if (c < 0.08) return;
  const b = A.boite(x2 - x1, c + 0.15, z2 - z1, matiere, g);
  b.position.set((x1 + x2) / 2, (0.05 - c - 0.1) / 2, (z1 + z2) / 2);
  b.name = "soubassement";
}
/* Une clôture de piquets, d'un point à un autre. sol(x, z) : le vrai sol dans le repère de g ; s'il s'écarte de y le long du segment,
   chaque piquet prend le sol sous lui et les lisses le suivent par tronçons de deux mètres, au lieu de flotter au-dessus d'un creux. */
function piquets(A, g, a, b, h, matiere, y = 0, pas = 0.26, sol = null) {
  const { boite, entre, poutre } = A;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.round(L / pas);
  const r = hasard(Math.round(a[0] * 7 + b[1] * 13 + 501));
  const suit = suitLeSol(sol, a, b, y);
  const au = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const pied = (t) => (suit ? sol(...au(t)) - 0.03 : y);
  for (let k = 0; k <= n; k += 1) {
    const t = k / n;
    const hh = h * (0.92 + r() * 0.1);
    const q = boite(0.09, hh, 0.035, matiere, g, null);
    q.position.set(a[0] + (b[0] - a[0]) * t, pied(t) + hh / 2, a[1] + (b[1] - a[1]) * t);
    q.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    q.rotation.z = (r() - 0.5) * 0.04;
  }
  if (!suit) {
    for (const f of [0.3, 0.76]) entre(a, b, y + h * f, 0.06, 0.03, matiere, g, null);
    return;
  }
  const m = Math.max(1, Math.round(L / 2));
  for (let k = 0; k < m; k += 1) {
    const [t0, t1] = [k / m, (k + 1) / m], [p0, p1] = [au(t0), au(t1)];
    for (const f of [0.3, 0.76]) poutre([p0[0], pied(t0) + h * f + 0.03, p0[1]], [p1[0], pied(t1) + h * f + 0.03, p1[1]], 0.06, 0.03, matiere, g, null);
  }
}
// Une barrière de ranch : deux lisses sur des poteaux bruts. sol : comme pour les piquets, chaque poteau sur son sol quand le terrain s'écarte de y.
function barriere(A, g, pts, matiere, y = 0, h = 1.05, sol = null) {
  const { boite, entre, poutre } = A;
  const r = hasard(Math.round(pts[0][0] * 11 + pts[0][1] * 3 + 77));
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [pts[i - 1], pts[i]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round(L / 2.8));
    const suit = suitLeSol(sol, a, b, y);
    const au = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const pied = (t) => (suit ? sol(...au(t)) - 0.05 : y);
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      const p = boite(0.14, h + 0.1, 0.14, matiere, g, null);
      p.position.set(a[0] + (b[0] - a[0]) * t, pied(t) + (h + 0.1) / 2, a[1] + (b[1] - a[1]) * t);
      p.rotation.y = r() * 2;
      p.rotation.z = (r() - 0.5) * 0.05;
    }
    if (!suit) {
      for (const f of [0.5, 0.88]) entre(a, b, y + h * f, 0.08, 0.04, matiere, g, null);
      continue;
    }
    for (let k = 0; k < n; k += 1) {
      const [t0, t1] = [k / n, (k + 1) / n], [p0, p1] = [au(t0), au(t1)];
      for (const f of [0.5, 0.88]) poutre([p0[0], pied(t0) + h * f + 0.04, p0[1]], [p1[0], pied(t1) + h * f + 0.04, p1[1]], 0.08, 0.04, matiere, g, null);
    }
  }
}
// Une tombe : la croix de bois ou la pierre, et la butte de terre.
// y : le sol sous la croix ou la pierre, le plus bas autour d'elle ; yB : celui de la butte, un peu enfoncée (sur une pente, rien ne flotte).
function tombe(A, g, x, z, r, terre, boisC, pierre, y = 0, yB = y) {
  const { boite } = A;
  const butte = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 5), terre);
  butte.scale.set(0.42, 0.14, 0.95);
  butte.position.set(x, yB + 0.02, z);
  butte.receiveShadow = butte.castShadow = true;
  g.add(butte);
  if (r() > 0.32) {
    const c = new THREE.Group();
    c.position.set(x, y, z - 0.95);
    c.rotation.z = (r() - 0.5) * 0.22;
    c.rotation.x = (r() - 0.5) * 0.16;
    g.add(c);
    const h = 0.9 + r() * 0.4;
    boite(0.09, h, 0.06, boisC, c, null).position.y = h / 2;
    boite(0.54, 0.08, 0.05, boisC, c, null).position.y = h * 0.72;
  } else {
    const f = new THREE.Shape();
    const w = 0.28 + r() * 0.12, hh = 0.6 + r() * 0.3;
    f.moveTo(-w, 0); f.lineTo(w, 0); f.lineTo(w, hh * 0.7); f.quadraticCurveTo(w, hh, 0, hh); f.quadraticCurveTo(-w, hh, -w, hh * 0.7); f.closePath();
    const p = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.09, bevelEnabled: false }), pierre);
    p.position.set(x, y, z - 1);
    p.rotation.y = (r() - 0.5) * 0.25;
    p.rotation.x = (r() - 0.5) * 0.12;
    p.castShadow = true;
    g.add(p);
  }
}

// ---------------------------------------------------------------------------------------- Coot's Chapel
function chapelle() {
  const { x, z } = R.LIEUX.chapelle;
  const { g, A, m, sol } = lieu("coot", { texture: "clins", mur: "#d6cbb2", murHaut: "#d6cbb2", clair: "#bca06f", plancher: "#8b6239", sombre: "#54392a", toit: "#5c4c42", base: "#6d5c4a", bois: "#5a3a24", rampe: "#bca06f" }, x, z);
  const { boite, poutre, entre } = A;
  const nef = rectC(-4.2, -8, 4.2, 8);
  soubassement(A, g, sol, -4.2, -8, 4.2, 8, m.base);
  soubassement(A, g, sol, -1.9, -9.8, 1.9, -6, m.base);
  soubassement(A, g, sol, -2, -11.8, 2, -9.8, m.base);
  const arches = (i) => [-5, -1.7, 1.7, 5].map((u) => ({ i, u, l: 1.2, y0: 1.2, y1: 3.6, type: "fenetre", arche: true }));
  A.volume({ contour: nef, h: 4.6, base: 0.55, ouvertures: [...arches(1), ...arches(3), { i: 2, u: 0, l: 1, y0: 4.6, y1: 6.2, type: "fenetre", arche: true }] });
  A.toit2p(-4.2, -8, 4.2, 8, "z", 4.6, 8, { d: 0.45 });
  // Le clocher : une tour de clins, sa porte, le beffroi ouvert, la flèche et la croix.
  const tour = rectC(-1.9, -9.8, 1.9, -6);
  A.volume({ contour: tour, h: 10, base: 0.55, ouvertures: [
    { i: 0, u: 0, l: 2, y0: 0.42, y1: 3.2, type: "porte", vantaux: 2, couleur: "#5a3a24", montant: 0.18 },
    { i: 0, u: 0, l: 1, y0: 4.8, y1: 7, type: "fenetre", arche: true }, { i: 1, u: 0, l: 0.9, y0: 5.6, y1: 7.6, type: "fenetre", arche: true }, { i: 3, u: 0, l: 0.9, y0: 5.6, y1: 7.6, type: "fenetre", arche: true },
  ] });
  for (const [dx, dz] of [[-1.7, -9.6], [1.7, -9.6], [1.7, -6.2], [-1.7, -6.2]]) boite(0.26, 2.7, 0.26, m.clair, g).position.set(dx, 11.35, dz);
  boite(4.2, 0.2, 4.2, m.clair, g).position.set(0, 10.05, -7.9);
  boite(4.2, 0.22, 4.2, m.clair, g).position.set(0, 12.7, -7.9);
  for (const [a, b] of [[[-1.7, -9.6], [1.7, -9.6]], [[1.7, -9.6], [1.7, -6.2]], [[1.7, -6.2], [-1.7, -6.2]], [[-1.7, -6.2], [-1.7, -9.6]]]) entre(a, b, 10.6, 0.1, 0.1, m.clair);
  const cloche = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.72], [0.1, 0.7], [0.22, 0.56], [0.26, 0.28], [0.36, 0.06], [0.44, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 14), A.uni("#7a6a3a"));
  cloche.position.set(0, 11, -7.9);
  cloche.material.side = THREE.DoubleSide;
  cloche.castShadow = true;
  g.add(cloche);
  A.toitCroupe(-2, -9.9, 2, -5.9, 12.8, 17.2, { d: 0.25 });
  boite(0.12, 1.6, 0.12, m.sombre, g, null).position.set(0, 17.8, -7.9);
  boite(0.8, 0.12, 0.12, m.sombre, g, null).position.set(0, 18.05, -7.9);
  A.marches([{ poly: rectC(-1.7, -10.8, 1.7, -9.8), h: 0.34 }, { poly: rectC(-2, -11.8, 2, -10.8), h: 0.17 }], 0);
  A.panneau([-1.45, -9.98], [1.45, -9.98], 3.5, 4.1, "COOT'S CHAPEL", { deuxFaces: false, fond: "#e7dcc0", taille: 0.56 });
  // Le cimetière, à gauche de l'église, quand on lui fait face.
  const bois2 = A.bois("#b8ab91", { nb: 2 }), terre = K.toon("#a5683f"), boisC = A.bois("#6c5136", { nb: 2 }), pierre = K.enduit("#a39b8d");
  const blanc = A.uni("#c6bca6");
  const [c1, c2, c3, c4] = [[7, -11], [27, -11], [27, 11], [7, 11]];
  piquets(A, g, c1, [14.5, -11], 0.95, blanc, 0, 0.26, sol);
  piquets(A, g, [17, -11], c2, 0.95, blanc, 0, 0.26, sol);
  piquets(A, g, c2, c3, 0.95, blanc, 0, 0.26, sol);
  piquets(A, g, c3, c4, 0.95, blanc, 0, 0.26, sol);
  piquets(A, g, c4, c1, 0.95, blanc, 0, 0.26, sol);
  for (const px of [14.5, 17]) boite(0.2, 1.6, 0.2, m.clair, g, null).position.set(px, 0.8, -11);
  const r = hasard(2201);
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 6; j += 1) {
    if (r() < 0.2) continue;
    const tx = 9.6 + j * 2.9 + (r() - 0.5) * 0.6, tz = -6.6 + i * 4.6 + (r() - 0.5) * 0.7;
    tombe(A, g, tx, tz, r, terre, boisC, pierre, Math.min(sol(tx, tz - 1), sol(tx, tz), sol(tx, tz + 0.95)), sol(tx, tz) - 0.05);
  }
  arbreMort(A, g, 25, 0, -8, 6.5, 3, boisC);
  // Le chariot du pasteur, sous le soleil, et l'abreuvoir.
  return g;
}

// ---------------------------------------------------------------------------------------- Two Crows
function deuxCorbeaux() {
  const { x, z } = R.LIEUX.corbeaux;
  const { g, A, m, sol } = lieu("corbeaux", { texture: "planches", mur: "#7a5636", clair: "#8f6236", plancher: "#7a5636", sombre: "#4a3323", toit: "#54443a", base: "#6d4a30", bois: "#5a3a24", rampe: "#8f6236" }, x, z);
  const { boite, poutre, entre, plaque } = A;
  // La ruine de brique : quatre murs mordus, le ciel à la place du toit. C'est la seule ruine du coin : c'est son nom.
  const brique = K.briques("#a65e3e");
  brique.side = THREE.DoubleSide;
  const mur = (a, b, profil) => {
    const r = A.milieuMur([a, b], 0);
    // Là où le sol descend sous le mur, son pied descend avec lui (le bas des portes aussi : elles restent ouvertes jusqu'au sol).
    const enf = creux(sol, a, b);
    plaque(profil.map(([u, y]) => [u, y === 0 && enf > 0.05 ? -enf - 0.1 : y]), 0.42, brique, r, -0.42);
    return r;
  };
  const L = 9, Lp = 6.5;
  mur([-L / 2, -Lp], [L / 2, -Lp], [[-L / 2, 0], [L / 2, 0], [L / 2, 2.2], [3.1, 3], [2.6, 2.3], [1.4, 3.8], [0.6, 3.2], [-0.8, 4.3], [-2, 3.5], [-2.9, 4], [-L / 2, 2.6]]);
  mur([L / 2, -Lp], [L / 2, Lp], [[-Lp, 0], [-2.4, 0], [-2.4, 2.6], [-0.9, 2.6], [-0.9, 0], [Lp, 0], [Lp, 1.4], [4, 2.1], [2.6, 1.6], [1.4, 3], [-0.6, 3.6], [-2.8, 4.1], [-4.6, 3.3], [-Lp, 3.9]]);
  mur([L / 2, Lp], [-L / 2, Lp], [[-L / 2, 0], [L / 2, 0], [L / 2, 1.8], [2.8, 1], [1.4, 1.6], [0.2, 0.7], [-1.8, 1.3], [-3, 0.8], [-L / 2, 1.5]]);
  mur([-L / 2, Lp], [-L / 2, -Lp], [[-Lp, 0], [-1, 0], [-1, 2.5], [0.6, 2.5], [0.6, 0], [Lp, 0], [Lp, 3.8], [4.4, 3.2], [2.6, 3.8], [1.3, 3.3], [0, 3.6], [-1.5, 3], [-3.2, 3.3], [-4.8, 2.2], [-Lp, 2.8]]);
  // Les gravats et une vieille poutre.
  const rr = hasard(811);
  const eclat = K.briques("#a65e3e");
  for (let i = 0; i < 26; i += 1) {
    const b = boite(0.3 + rr() * 0.5, 0.18 + rr() * 0.22, 0.25 + rr() * 0.4, eclat, g, null);
    const a = rr() * 6.28, q = 5 + rr() * 2.5;
    b.position.set(Math.cos(a) * q * 1, sol(Math.cos(a) * q, Math.sin(a) * q * 1.2) + 0.1, Math.sin(a) * q * 1.2);
    b.rotation.set(rr() * 0.5, rr() * 3, rr() * 0.5);
  }
  poutre([-1, 2.9, -5.4], [2.6, 0.1, -1.8], 0.28, 0.24, m.sombre);
  poutre([-3, 2.6, 5.4], [0.5, 0.1, 2.8], 0.26, 0.22, m.sombre);
  // Le chariot abandonné, une roue en moins, la bâche en lambeaux.
  const ch = new THREE.Group();
  ch.position.set(10.5, 0, 3.5);
  ch.rotation.set(0.04, 0.8, 0.13);
  g.add(ch);
  const pl = A.bois("#7f6143", { nb: 4 }), rouille = A.uni("#3a3532");
  boite(3.6, 0.12, 1.6, pl, ch).position.set(0, 0.8, 0);
  for (const s of [-1, 1]) boite(3.6, 0.5, 0.06, pl, ch).position.set(0, 1.1, s * 0.78);
  boite(0.06, 0.5, 1.6, pl, ch).position.set(-1.77, 1.1, 0);
  const roue = (parent, wx, wy, wz, ray, ang = 0) => {
    const w = new THREE.Group();
    w.position.set(wx, wy, wz);
    w.rotation.set(ang, 0, 0);
    parent.add(w);
    w.add(new THREE.Mesh(new THREE.TorusGeometry(ray, 0.05, 6, 22), rouille));
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * 6.283;
      const s = boite(0.05, ray * 0.94, 0.04, pl, w, null);
      s.position.set(Math.sin(a) * ray * 0.5, Math.cos(a) * ray * 0.5, 0);
      s.rotation.z = -a;
    }
    const mo = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 8), pl);
    mo.rotation.x = Math.PI / 2;
    w.add(mo);
  };
  roue(ch, -1.2, 0.68, 0.92, 0.68);
  roue(ch, -1.2, 0.68, -0.92, 0.68);
  roue(ch, 1.25, 0.56, -0.92, 0.56);
  roue(g, 13.6, 0.12, 6.5, 0.56, Math.PI / 2.1);
  // Trois arceaux, un reste de toile.
  for (const t of [-1.3, 0, 1.3]) {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.03, 4, 12, Math.PI), m.sombre);
    arc.position.set(t, 1.3, 0);
    arc.rotation.y = Math.PI / 2;
    ch.add(arc);
  }
  const toile = K.toon("#c9b896");
  toile.side = THREE.DoubleSide;
  const lam = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.5, 10, 3, true, -0.4, 2), toile);
  lam.rotation.z = Math.PI / 2;
  lam.position.set(-0.8, 1.3, 0);
  lam.castShadow = true;
  ch.add(lam);
  // Les latrines, un peu à l'écart.
  const lat = new THREE.Group();
  lat.position.set(-13, 0, 5);
  lat.rotation.y = 0.4;
  g.add(lat);
  const bL = A.bois("#7f6143", { debout: true, nb: 6 });
  for (const [dx, dz, w, d] of [[0, -0.7, 1.4, 0.06], [0.7, 0, 0.06, 1.4], [-0.7, 0, 0.06, 1.4], [0, 0.7, 1.4, 0.06]]) boite(w, 2.3, d, bL, lat).position.set(dx, 1.15, dz);
  const dessus = boite(1.75, 0.08, 1.75, m.toit, lat);
  dessus.position.set(0, 2.42, 0);
  dessus.rotation.x = 0.16;
  // La porte, entrebâillée, sa lune.
  const pl2 = boite(1.1, 2.05, 0.05, A.bois("#6c5136", { debout: true, nb: 5 }), lat);
  pl2.position.set(0.35, 1.06, 0.92);
  pl2.rotation.y = 0.55;
  // L'arbre et ses deux corbeaux.
  const brun = A.bois("#5a4634", { nb: 2 });
  const pointes = arbreMort(A, g, 6, 0, -11, 7.4, 8, brun);
  const noir = A.uni("#17120f");
  const corbeau = (p) => {
    const c = new THREE.Group();
    c.position.set(p[0], p[1] + 0.12, p[2]);
    c.rotation.y = p[0];
    g.add(c);
    const co = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 6), noir);
    co.scale.set(1.5, 1, 0.9);
    c.add(co);
    const te = new THREE.Mesh(new THREE.SphereGeometry(0.07, 7, 6), noir);
    te.position.set(0.17, 0.08, 0);
    c.add(te);
    const be = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.1, 5), noir);
    be.rotation.z = -Math.PI / 2;
    be.position.set(0.26, 0.08, 0);
    c.add(be);
    const qu = boite(0.2, 0.02, 0.09, noir, c, null);
    qu.position.set(-0.22, -0.04, 0);
  };
  corbeau(pointes[0]);
  corbeau(pointes[Math.floor(pointes.length / 2)]);
  A.panneau([-3, 8.2], [0.2, 8.2], 1.05, 1.65, "TWO CROWS", { fond: "#c7ad80", sous: 0.0, taille: 0.6, usure: 1 });
  return g;
}

// ---------------------------------------------------------------------------------------- Odd Fellow's Rest
function cimetiere() {
  const { x, z } = R.LIEUX.cimetiere;
  const { g, A, m, sol } = lieu("oddfellow", { texture: "planches", mur: "#7a5636", clair: "#94744a", plancher: "#7a5636", sombre: "#4a3323", toit: "#54443a", base: "#6d4a30", bois: "#5a3a24", rampe: "#94744a" }, x, z);
  const { boite, entre } = A;
  const b = A.bois("#7d6346", { nb: 2 }), terre = K.toon("#a5683f"), bc = A.bois("#63503a", { nb: 2 }), pierre = K.enduit("#a39b8d");
  const W = 19, D = 16;
  barriere(A, g, [[-2.2, -D], [-W, -D], [-W, D], [W, D], [W, -D], [2.2, -D]], b, 0, 1.05, sol);
  // Le portail et son nom.
  boite(0.32, 4.1, 0.32, b, g).position.set(-2.2, 2.05, -D);
  boite(0.32, 4.1, 0.32, b, g).position.set(2.2, 2.05, -D);
  A.panneau([2.6, -D], [-2.6, -D], 3.15, 3.95, "ODD FELLOW'S REST", { fond: "#c4ab7f", taille: 0.5, usure: 0.6 });
  A.panneau([-2.6, -D - 0.02], [2.6, -D - 0.02], 3.15, 3.95, "ODD FELLOW'S REST", { fond: "#c4ab7f", taille: 0.5, usure: 0.6, deuxFaces: false });
  const r = hasard(4177);
  for (let i = 0; i < 7; i += 1) for (let j = 0; j < 12; j += 1) {
    if (r() < 0.22 || (Math.abs(j - 5.5) < 1.1 && i < 2)) continue;
    const tx = -16 + j * 2.9 + (r() - 0.5) * 0.7, tz = -10 + i * 3.9 + (r() - 0.5) * 0.8;
    tombe(A, g, tx, tz, r, terre, bc, pierre, Math.min(sol(tx, tz - 1), sol(tx, tz), sol(tx, tz + 0.95)), sol(tx, tz) - 0.05);
  }
  arbreMort(A, g, -14, 0, -6, 7.2, 13, A.bois("#54402f", { nb: 2 }));
  arbreMort(A, g, 15, 0, 11, 5.6, 21, A.bois("#54402f", { nb: 2 }));
  return g;
}

// ---------------------------------------------------------------------------------------- Ridgewood Farm
function ferme(rotor) {
  const { x, z } = R.LIEUX.ferme;
  const { g, A, m, sol } = lieu("ridgewood", { texture: "clins", mur: "#c9bda0", murHaut: "#c9bda0", clair: "#9a7a4e", plancher: "#8b6239", sombre: "#4b3a2a", toit: "#5e4e42", base: "#5f5244", bois: "#6a4630", rampe: "#a98a58" }, x, z);
  const { boite, poutre, entre } = A;
  // La maison : deux niveaux, un porche, une cheminée.
  const mai = rectC(-30, -22, -18, -12);
  soubassement(A, g, sol, -30, -22, -18, -12, m.base);
  soubassement(A, g, sol, -30.4, -12, -17.6, -9.2, m.base);
  soubassement(A, g, sol, -25, -9.2, -23, -8.5, m.base);
  A.volume({ contour: mai, h: 6.4, base: 0.5, etage: null, ouvertures: [
    { i: 2, u: 0, l: 1.4, y0: 0.5, y1: 3, type: "porte", vitree: true, couleur: "#6a4630" }, { i: 2, u: -3.6, l: 1.3, y0: 1.2, y1: 2.9, type: "fenetre" }, { i: 2, u: 3.6, l: 1.3, y0: 1.2, y1: 2.9, type: "fenetre" },
    { i: 2, u: -2.8, l: 1.2, y0: 4, y1: 5.7, type: "fenetre" }, { i: 2, u: 2.8, l: 1.2, y0: 4, y1: 5.7, type: "fenetre" },
    { i: 1, u: 2.5, l: 1.2, y0: 1.2, y1: 2.9, type: "fenetre" }, { i: 1, u: -2.5, l: 1.2, y0: 4, y1: 5.7, type: "fenetre" }, { i: 3, u: 0, l: 1.2, y0: 4, y1: 5.7, type: "fenetre" }, { i: 0, u: 2, l: 1.2, y0: 1.2, y1: 2.9, type: "fenetre" },
  ] });
  A.toit2p(-30, -22, -18, -12, "x", 6.4, 9.2, { d: 0.5 });
  A.plancher(rectC(-30.4, -12, -17.6, -9.2), 0.1, 0.45, 0);
  A.auvent([[-30.4, -12], [-17.6, -12]], [[-30.4, -9.2], [-17.6, -9.2]], 3.55, 3.05, {});
  for (const px of [-30, -26.4, -21.6, -18]) A.poteau(px, -9.4, 0.45, 3.05, { jambes: px === -30 ? [[1, 0]] : px === -18 ? [[-1, 0]] : [[1, 0], [-1, 0]], l: 0.2 });
  A.marches([{ poly: rectC(-25, -9.2, -23, -8.5), h: 0.26 }], 0);
  const brique = K.briques("#8f5a40");
  boite(1.1, 3.4, 0.9, brique, g).position.set(-20, 8.6, -19);
  // La grande grange, rouge sombre : ses portes, sa porte de fenil, sa poulie.
  const rouge = A.bois("#83382a", { debout: true, nb: 11 });
  const gr = rectC(8, -28, 28, -12);
  soubassement(A, g, sol, 8, -28, 28, -12, m.base);
  const hG = 6.6;
  A.volume({ contour: gr, h: hG, base: 0, matMur: rouge, ouvertures: [
    { i: 2, u: 0, l: 5, y0: 0.05, y1: 4.6, type: "porte", vantaux: 2, couleur: "#6e2e23", montant: 0.26 }, { i: 2, u: -7, l: 1.2, y0: 1.4, y1: 2.9, type: "fenetre" }, { i: 2, u: 7, l: 1.2, y0: 1.4, y1: 2.9, type: "fenetre" },
    { i: 1, u: 3, l: 1.2, y0: 1.4, y1: 2.9, type: "fenetre" }, { i: 1, u: -3, l: 1.2, y0: 1.4, y1: 2.9, type: "fenetre" }, { i: 3, u: 0, l: 3.4, y0: 0.05, y1: 3.8, type: "porte", vantaux: 2, couleur: "#6e2e23" },
  ] });
  A.toit2p(8, -28, 28, -12, "z", hG, 11.8, { d: 0.6, matPignon: rouge });
  const f = A.milieuMur(rectC(8, -28, 28, -12), 2);
  A.boite(2.6, 2.4, 0.1, A.bois("#6e2e23", { debout: true, nb: 5 }), f).position.set(0, 8.1, 0.06);
  A.poutre([18, 10.1, -11.8], [18, 10.1, -10], 0.22, 0.2, m.sombre);
  A.boite(0.3, 0.3, 0.3, A.uni("#3a3532"), g, null).position.set(18, 9.85, -10.2);
  A.boite(0.03, 6, 0.03, A.uni("#c9b896"), g, null).position.set(18, 6.8, -10.2);
  A.panneau([24.5, -11.93], [11.5, -11.93], 5, 6, "RIDGEWOOD FARM", { deuxFaces: false, fond: "#83382a", couleur: "#ecdfc0", taille: 0.74, cadre: false, usure: 0.5 });
  // Le moulin : la tour de cornières, le plancher, la roue à part, parce qu'elle tourne.
  const fer = A.uni("#5a5550"), mx = -6, mz = 8, hT = 11;
  const bas = 2.2, haut = 0.5;
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poutre([mx + sx * bas, 0, mz + sz * bas], [mx + sx * haut, hT, mz + sz * haut], 0.1, 0.1, fer);
  for (let k = 0; k < 5; k += 1) {
    const y0 = (k / 5) * hT, y1 = ((k + 1) / 5) * hT;
    const w0 = bas + (haut - bas) * (k / 5), w1 = bas + (haut - bas) * ((k + 1) / 5);
    for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
      poutre([mx + ax * w0, y0, mz + az * w0], [mx + bx * w1, y1, mz + bz * w1], 0.04, 0.04, fer, g, null);
      poutre([mx + bx * w0, y0, mz + bz * w0], [mx + ax * w1, y1, mz + az * w1], 0.04, 0.04, fer, g, null);
      poutre([mx + ax * w1, y1, mz + az * w1], [mx + bx * w1, y1, mz + bz * w1], 0.05, 0.05, fer, g, null);
    }
  }
  boite(1.6, 0.08, 1.6, A.bois("#6c5136", { nb: 3 }), g).position.set(mx, hT, mz);
  // La queue du moulin.
  const qx = mx, qy = hT + 0.8, qz = mz;
  boite(0.32, 0.36, 0.6, fer, g, null).position.set(qx, qy, qz);
  poutre([qx, qy, qz - 0.2], [qx, qy, qz - 2.9], 0.05, 0.05, fer, g, null);
  const queue = new THREE.Shape([[0, -0.55], [1.5, -0.3], [1.5, 0.3], [0, 0.55]].map(([a, b]) => new THREE.Vector2(a, b)));
  const qM = new THREE.Mesh(new THREE.ShapeGeometry(queue), A.uni("#b9b2a2"));
  qM.material.side = THREE.DoubleSide;
  qM.rotation.y = Math.PI / 2;
  qM.position.set(qx, qy, qz - 2.2);
  g.add(qM);
  // La roue : dix-huit pales qu'on voit tourner de la route.
  rotor.position.set(x + mx, g.position.y + qy, z + mz + 0.4);
  rotor.userData.vivant = true;
  const pale = new THREE.Shape([[-0.12, 0.42], [0.12, 0.42], [0.3, 2.2], [-0.3, 2.2]].map(([a, b]) => new THREE.Vector2(a, b)));
  const paleG = new THREE.ShapeGeometry(pale);
  const paleM = K.toon("#c4bdac");
  paleM.side = THREE.DoubleSide;
  for (let k = 0; k < 18; k += 1) {
    const p = new THREE.Mesh(paleG, paleM);
    p.rotation.z = (k / 18) * Math.PI * 2;
    p.rotation.y = 0;
    p.castShadow = true;
    rotor.add(p);
  }
  const cer = K.toon("#55504a");
  for (const ray of [0.5, 2.2]) rotor.add(new THREE.Mesh(new THREE.TorusGeometry(ray, 0.04, 5, 30), cer));
  // La cuve au pied du moulin, l'abreuvoir.
  const cuve = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.75, 1.5, 18, 1, false), A.bois("#7f6143", { debout: true, nb: 16 }));
  cuve.position.set(mx + 4.4, 0.75, mz + 1.8);
  cuve.castShadow = true;
  g.add(cuve);
  // Les champs : la terre retournée, les rangs verts, à l'ouest de la maison.
  const texChamp = K.peinture(512, 512, (t, w, h) => {
    const r = hasard(99);
    t.fillStyle = "#7f5636";
    t.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      t.fillStyle = "rgba(48, 28, 16, 0.75)";
      t.fillRect(0, y, w, 13);
      t.fillStyle = "rgba(186, 136, 90, 0.5)";
      t.fillRect(0, y + 20, w, 8);
    }
    for (let i = 0; i < 1400; i += 1) { t.fillStyle = r() > 0.5 ? "rgba(40, 22, 12, 0.35)" : "rgba(210, 164, 116, 0.28)"; t.fillRect(r() * w, r() * h, 2 + r() * 12, 1 + r() * 3); }
  });
  texChamp.wrapS = texChamp.wrapT = THREE.RepeatWrapping;
  const champ = (x1, z1, x2, z2, vert) => {
    const m2 = K.toon("#ffffff", { garde: 1, pied: 0, map: texChamp.clone() });
    m2.map.needsUpdate = true;
    m2.map.repeat.set((x2 - x1) / 8, (z2 - z1) / 8);
    // Le champ épouse le sol : un plan tout plat flotterait d'un mètre au bas de la pente.
    const geo = new THREE.PlaneGeometry(x2 - x1, z2 - z1, Math.ceil((x2 - x1) / 3), Math.ceil((z2 - z1) / 3)), P = geo.attributes.position;
    for (let i = 0; i < P.count; i += 1) P.setZ(i, sol((x1 + x2) / 2 + P.getX(i), (z1 + z2) / 2 - P.getY(i)));
    geo.computeVertexNormals();
    const c = new THREE.Mesh(geo, m2);
    c.rotation.x = -Math.PI / 2;
    c.position.set((x1 + x2) / 2, 0.05, (z1 + z2) / 2);
    c.receiveShadow = true;
    g.add(c);
    barriere(A, g, [[x1, z1], [x2, z1], [x2, z2], [x1, z2], [x1, z1]], A.bois("#7d6346", { nb: 2 }), 0, 1.05, sol);
    if (!vert) return;
    // Les rangs : des haies basses, irrégulières.
    const r = hasard(Math.round(x1 * 3 + z1 + 1000));
    const verts = [K.toon("#6f7f35"), K.toon("#869140"), K.toon("#5d6d30")];
    const bosse = new THREE.IcosahedronGeometry(0.42, 1);
    for (let zz = z1 + 1; zz < z2 - 0.5; zz += 2) for (let xx = x1 + 0.8; xx < x2 - 0.5; xx += 0.95 + r() * 0.6) {
      if (r() < 0.06) continue;
      const bb = new THREE.Mesh(bosse, verts[Math.floor(r() * 3)]);
      const s = 0.72 + r() * 0.75;
      const zh = zz + (r() - 0.5) * 0.3;
      bb.position.set(xx, sol(xx, zh) + 0.16 + s * 0.22, zh);
      bb.scale.set(s, s * (0.72 + r() * 0.5), s);
      bb.rotation.y = r() * 3;
      bb.castShadow = true;
      g.add(bb);
    }
  };
  champ(-74, -36, -38, -2, true);
  champ(-74, 4, -38, 34, false);
  champ(-30, 14, 2, 46, true);
  // L'épouvantail, une meule, un tas de foin.
  const ep = new THREE.Group();
  ep.position.set(-56, sol(-56, -20), -20);
  g.add(ep);
  boite(0.1, 2.3, 0.1, m.sombre, ep, null).position.y = 1.15;
  boite(1.7, 0.09, 0.09, m.sombre, ep, null).position.y = 1.7;
  const hab = K.toon("#7d6a4e");
  boite(0.6, 0.8, 0.28, hab, ep, null).position.y = 1.45;
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 7), K.toon("#c9b896"));
  tete.position.y = 2.15;
  ep.add(tete);
  const cha = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.26, 10), K.toon("#4f4032"));
  cha.position.y = 2.4;
  ep.add(cha);
  const foinM = K.toon("#d0aa58");
  for (const [mx2, mz2, s] of [[0, 6, 1], [5, 3, 0.8], [33, -5, 1.15], [38, -2, 0.9]]) {
    const me = new THREE.Mesh(new THREE.SphereGeometry(1.6, 10, 8), foinM);
    me.scale.set(s, s * 1.2, s);
    me.position.set(mx2, s * 0.8, mz2);
    me.castShadow = me.receiveShadow = true;
    g.add(me);
  }
  // La cour et ses barrières.
  barriere(A, g, [[-34, -30], [-34, 12], [-6, 14]], A.bois("#7d6346", { nb: 2 }), 0, 1.05, sol);
  barriere(A, g, [[30, -32], [46, -32], [46, -8], [30, -8]], A.bois("#7d6346", { nb: 2 }), 0, 1.05, sol);
  return g;
}

// ---------------------------------------------------------------------------------------- Mercer Station
function mercer() {
  const { x, z } = R.LIEUX.mercer;
  const { g, A, m } = lieu("mercer", { texture: "planches", mur: "#8b6a44", clair: "#b0844a", plancher: "#9a7043", sombre: "#54392a", toit: "#5e4e42", base: "#5f5244", bois: "#5a3a24", rampe: "#b0844a" }, x, z);
  const { boite, entre } = A;
  const b = rectC(-6, 3, 6, 10);
  // Le bâtiment est à part : il s'efface quand la caméra passe derrière lui, le quai reste.
  const coulGare = { texture: "planches", mur: "#8b6a44", clair: "#b0844a", plancher: "#9a7043", sombre: "#54392a", toit: "#5e4e42", base: "#5f5244", bois: "#5a3a24", rampe: "#b0844a" };
  const gare = lieu("mercer-gare", coulGare, x, z);
  g.userData.gare = gare.g;
  gare.A.volume({ contour: b, h: 4.2, base: 0.55, ouvertures: [{ i: 0, u: 0, l: 1.5, y0: 0.55, y1: 3.1, type: "porte", couleur: "#6a4630" }, { i: 0, u: -3.4, l: 1.2, y0: 1.3, y1: 3, type: "fenetre" }, { i: 0, u: 3.4, l: 1.2, y0: 1.3, y1: 3, type: "fenetre" }, { i: 1, u: 0, l: 1.2, y0: 1.3, y1: 3, type: "fenetre" }] });
  gare.A.toit2p(-6, 3, 6, 10, "x", 4.2, 6.2, { d: 0.5 });
  A.plancher(rectC(-30, -1, 40, 3), 0.1, 0.5, Math.PI / 2);
  const planche = A.bois("#6f5236", { nb: 3 });
  // Sa bordure, ses marches, derrière et aux deux bouts.
  boite(70, 0.44, 0.1, m.sombre, g, null).position.set(5, 0.24, -1);
  boite(70, 0.44, 0.1, m.sombre, g, null).position.set(5, 0.24, 3);
  boite(24, 0.25, 0.7, planche, g, null).position.set(-18, 0.125, 3.35);
  boite(34, 0.25, 0.7, planche, g, null).position.set(23, 0.125, 3.35);
  boite(0.7, 0.25, 4.7, planche, g, null).position.set(-30.35, 0.125, 1.35);
  boite(0.7, 0.25, 4.7, planche, g, null).position.set(40.35, 0.125, 1.35);
  // Les bancs, les malles, le nom de la gare aux deux bouts du quai.
  for (const bx of [-20, 18]) {
    boite(2.4, 0.08, 0.5, planche, g, null).position.set(bx, 0.98, 2.2);
    boite(2.4, 0.5, 0.06, planche, g, null).position.set(bx, 1.3, 2.46);
    for (const s of [-1, 1]) boite(0.08, 0.5, 0.5, m.sombre, g, null).position.set(bx + s, 0.74, 2.2);
  }
  A.caisse(-16, 0.5, 1.2, 0.9, 0.2);
  A.caisse(-15.2, 0.5, 1.6, 0.7, -0.3);
  A.caisse(24, 0.5, 1.8, 1.1, 0.5);
  for (const [nx, sens] of [[-26, 1], [34, -1]]) {
    for (const s of [-1.9, 1.9]) boite(0.12, 3, 0.12, m.sombre, g, null).position.set(nx + s, 2, 2.4);
    A.panneau([nx - 2.1 * sens, 2.36], [nx + 2.1 * sens, 2.36], 2.5, 3.1, "MERCER STATION", { deuxFaces: true, fond: "#e4d6b4", taille: 0.66, cadre: true });
  }
  A.auvent([[-6, 3], [6, 3]], [[-6, 0.4], [6, 0.4]], 3.5, 3, { style: "lattes" });
  for (const px of [-6, 0, 6]) A.poteau(px, 0.5, 0.5, 3, { jambes: [[0, 1]], l: 0.18 });
  A.panneau([-4.2, 2.9], [4.2, 2.9], 3.05, 3.5, "MERCER STATION", { deuxFaces: false, fond: "#e4d6b4", taille: 0.68 });
  A.tonneau(-11, 0.5, 1.8);
  A.tonneau(-10, 0.5, 2);
  A.caisse(11, 0.5, 2, 1, 0.3);
  // La citerne de la gare.
  const c = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.15, 2.8, 16), A.bois("#8a6240", { debout: true, nb: 16 }));
  c.position.set(17, 5.1, 6);
  c.castShadow = true;
  g.add(c);
  const ch = new THREE.Mesh(new THREE.ConeGeometry(2.4, 0.9, 16), m.toit);
  ch.position.set(17, 7, 6);
  g.add(ch);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) A.poutre([17 + sx * 2.1, 0, 6 + sz * 2.1], [17 + sx * 1.5, 3.7, 6 + sz * 1.5], 0.24, 0.24, m.clair);
  return g;
}

// ---------------------------------------------------------------------------------------- Fort Mercer, dans la plaine du Rio Bravo : une silhouette qu'on reconnaît de loin
function fort() {
  const { x, z } = R.LIEUX.fort;
  const { g, A, m, sol } = lieu("fort", { texture: "enduit", mur: "#cdaa82", clair: "#a58460", plancher: "#8b6239", sombre: "#54392a", toit: "#5e4e42", base: "#a58460", bois: "#5a3a24", rampe: "#a58460" }, x, z);
  const { boite } = A;
  const ad = K.enduit("#cdaa82");
  const W = 62, D = 46, H = 11;
  const crenele = (a, b, n) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    // Enfoncé d'un mètre, et plus là où la butte descend sous lui : un mur d'enceinte ne flotte pas au-dessus de la pente.
    const enf = Math.max(1, creux(sol, a, b) + 0.3);
    const mur = boite(L, H - 1 + enf, 3, ad, g, null);
    mur.position.set((a[0] + b[0]) / 2, (H - 1 - enf) / 2, (a[1] + b[1]) / 2);
    mur.rotation.y = -Math.atan2(dz, dx);
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      const c = boite(1.8, 1.5, 3, ad, g, null);
      c.position.set(a[0] + dx * t, H - 0.25, a[1] + dz * t);
      c.rotation.y = mur.rotation.y;
    }
  };
  crenele([-W, -D], [-9, -D], 11);
  crenele([9, -D], [W, -D], 11);
  crenele([W, -D], [W, D], 20);
  crenele([W, D], [-W, D], 26);
  crenele([-W, D], [-W, -D], 20);
  // La grande porte, sa tour, et les tours d'angle.
  const enfP = Math.max(1, creux(sol, [-13, -D - 0.2], [13, -D - 0.2]) + 0.3);
  boite(26, 17 + enfP, 5, ad, g, null).position.set(0, (17 - enfP) / 2, -D - 0.2);
  const n = A.uni("#17120f");
  boite(10, 8, 0.4, n, g, null).position.set(0, 3.5, -D - 2.9);
  for (const k of [-10, -6, -2, 2, 6, 10]) boite(2.2, 2, 5, ad, g, null).position.set(k, 18, -D - 0.2);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.4, 17, 14), ad);
    t.position.set(sx * W, 7, sz * D);
    t.castShadow = true;
    g.add(t);
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * 6.283;
      boite(1.7, 1.6, 1.2, ad, g, null).position.set(sx * W + Math.cos(a) * 6.5, 16, sz * D + Math.sin(a) * 6.5);
    }
  }
  // Les bâtiments de la cour, un clocher, le drapeau.
  for (const [cx, cz, w, h, d] of [[-30, -16, 34, 10, 16], [28, -14, 28, 12, 18], [0, 22, 60, 13, 16], [-36, 24, 16, 16, 16]]) boite(w, h, d, ad, g, null).position.set(cx, h / 2 - 1, cz);
  boite(0.5, 20, 0.5, m.sombre, g, null).position.set(0, 28, -D);
  const dr = new THREE.Mesh(new THREE.PlaneGeometry(7, 4), A.uni("#7c2e22"));
  dr.material.side = THREE.DoubleSide;
  dr.position.set(3.6, 35.5, -D);
  g.add(dr);
  return g;
}

// ---------------------------------------------------------------------------------------- Hanging Rock
function pendu() {
  const { x, z } = R.LIEUX.pendu;
  const { g, A } = lieu("pendu", { texture: "planches", mur: "#7a5636", clair: "#8f6236", plancher: "#7a5636", sombre: "#4a3323", toit: "#54443a", base: "#6d4a30", bois: "#5a3a24", rampe: "#8f6236" }, x, z);
  // L'arbre de la corde : sa grosse branche horizontale, tendue au-dessus du vide, et le nœud.
  const brun = A.bois("#4e3a2a", { nb: 2 });
  arbreMort(A, g, 0, 0, 0, 12, 34, brun);
  branche(A, g, [0, 4.4, 0], [6.4, 6.3, 1.2], 0.3, 0.13, brun);
  branche(A, g, [6.4, 6.3, 1.2], [9, 6.6, 1.6], 0.13, 0.05, brun);
  const corde = K.toon("#b09a6a");
  const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 5), corde);
  fil.position.set(6.2, 5.15, 1.15);
  g.add(fil);
  const noeud = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 5, 14), corde);
  noeud.position.set(6.2, 3.8, 1.15);
  noeud.rotation.y = 0.5;
  noeud.castShadow = true;
  g.add(noeud);
  const bout = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.3, 6), corde);
  bout.position.set(6.2, 4.1, 1.15);
  g.add(bout);
  A.panneau([-4, 3], [-1.2, 3.2], 1.1, 1.65, "HANGING ROCK", { fond: "#c7ad80", sous: 0, taille: 0.56, usure: 1 });
  return g;
}

// ---------------------------------------------------------------------------------------- Plainview : les derricks, au loin, sur la plaine du sud
function derricks() {
  const racine = new THREE.Group();
  racine.name = "plainview";
  const A = atelier(racine, { texture: "planches", mur: "#5a4332", clair: "#6f5236", plancher: "#5a4332", sombre: "#3a2a20", toit: "#3a3532", base: "#3a2a20", bois: "#3a2a20", rampe: "#6f5236" });
  const { poutre, boite } = A;
  const bois1 = A.bois("#5a4332", { nb: 2 });
  // Plainview, le champ de pétrole du Rio Bravo, au sud-ouest de la ville (LIEUX.plainview).
  const { x: px, z: pz } = R.LIEUX.plainview;
  for (const [ox, oz, h] of [[-100, -30, 24], [-50, -80, 26], [18, 0, 23], [-130, 40, 25], [70, -50, 27], [130, 40, 24], [-20, 80, 26]]) {
    const x = px + ox, z = pz + oz, y = R.hauteur(x, z);
    const b = 4.2, t = 0.7;
    // Chaque pied descend jusqu'à son sol : sur la pente, le derrick ne tient pas sur un seul niveau.
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poutre([x + sx * b, Math.min(y, R.hauteurFine(x + sx * b, z + sz * b)) - 0.15, z + sz * b], [x + sx * t, y + h, z + sz * t], 0.32, 0.32, bois1, racine, null);
    const nb = 7;
    for (let k = 0; k < nb; k += 1) {
      const y0 = (k / nb) * h, y1 = ((k + 1) / nb) * h, w0 = b + (t - b) * (k / nb), w1 = b + (t - b) * ((k + 1) / nb);
      for (const [ax, az, bx, bz] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        poutre([x + ax * w1, y + y1, z + az * w1], [x + bx * w1, y + y1, z + bz * w1], 0.2, 0.2, bois1, racine, null);
        poutre([x + ax * w0, y + y0, z + az * w0], [x + bx * w1, y + y1, z + bz * w1], 0.12, 0.12, bois1, racine, null);
      }
    }
    // La cabane : son toit à 2,4 m de son sol, ses murs jusqu'au plus bas de ses coins.
    const yC = R.hauteurFine(x + 7, z + 2), basC = Math.min(yC, ...[[5.5, 0], [8.5, 0], [5.5, 4], [8.5, 4]].map(([dx, dz]) => R.hauteurFine(x + dx, z + dz))) - 0.1;
    boite(3, yC + 2.4 - basC, 4, bois1, racine, null).position.set(x + 7, (yC + 2.4 + basC) / 2, z + 2);
  }
  return K.fusionner(racine);
}

// ---------------------------------------------------------------------------------------- les poteaux des carrefours
function poteaux() {
  const racine = new THREE.Group();
  racine.name = "panneaux";
  const A = atelier(racine, { texture: "planches", mur: "#7a5636", clair: "#94744a", plancher: "#7a5636", sombre: "#4a3323", toit: "#54443a", base: "#6d4a30", bois: "#5a3a24", rampe: "#94744a" });
  const fut = A.bois("#6c5136", { nb: 2 });
  const un = (x, z, panneaux) => {
    const y = R.hauteur(x, z);
    A.boite(0.17, 3.1, 0.17, fut, racine, null).position.set(x, y + 1.55, z);
    panneaux.forEach(([texte, cible], i) => {
      const dx = cible[0] - x, dz = cible[1] - z, n = Math.hypot(dx, dz) || 1, L = 1.9;
      const a = [x + (dx / n) * 0.1, z + (dz / n) * 0.1], b = [x + (dx / n) * L, z + (dz / n) * L];
      const yy = y + 2.5 - i * 0.42;
      A.panneau(a, b, yy, yy + 0.33, texte, { fond: "#c4ab7f", taille: 0.62, cadre: true, usure: 0.3 });
    });
  };
  // Les flèches visent les vrais lieux (LIEUX, relief.js), là où la carte du jeu les met. La liste est dans routes.js : plan.js en fait des obstacles aux mêmes places.
  for (const ind of RT.INDICATEURS) un(...ind.p, ind.panneaux);
  return K.fusionner(racine);
}

// ---------------------------------------------------------------------------------------- MacFarlane's Ranch, au bout de la route de l'est
function ranch() {
  const { x, z } = R.LIEUX.ranch;
  const { g, A, m, sol } = lieu("macfarlane", { texture: "clins", mur: "#d8cdb4", murHaut: "#d8cdb4", clair: "#9a7a4e", plancher: "#8b6239", sombre: "#4b3a2a", toit: "#6a5344", base: "#6b5a4a", bois: "#6a4630", rampe: "#b89a68" }, x, z);
  const { boite, poutre } = A;
  // La grande maison blanche : deux niveaux, une galerie sur toute la façade, tournée vers la route.
  const fen = (i, u, y0, y1) => ({ i, u, l: 1.3, y0, y1, type: "fenetre" });
  A.volume({ contour: rectC(-12, -8, 12, 6), h: 7, base: 0.6, etage: null, ouvertures: [
    { i: 0, u: 0, l: 1.6, y0: 0.6, y1: 3.1, type: "porte", vitree: true, couleur: "#5b3f2a" }, fen(0, -7.5, 1.3, 3), fen(0, -3.8, 1.3, 3), fen(0, 3.8, 1.3, 3), fen(0, 7.5, 1.3, 3),
    fen(0, -7.5, 4.4, 6.1), fen(0, -3.8, 4.4, 6.1), fen(0, 0, 4.4, 6.1), fen(0, 3.8, 4.4, 6.1), fen(0, 7.5, 4.4, 6.1),
    fen(1, 3, 1.3, 3), fen(1, -3, 1.3, 3), fen(1, 0, 4.4, 6.1), fen(3, 3, 1.3, 3), fen(3, -3, 1.3, 3), fen(3, 0, 4.4, 6.1), fen(2, -5, 1.3, 3), fen(2, 5, 1.3, 3), fen(2, 0, 4.4, 6.1),
  ] });
  A.toit2p(-12, -8, 12, 6, "x", 7, 10.4, { d: 0.5 });
  A.plancher(rectC(-12.4, -11, 12.4, -8), 0.1, 0.55, 0);
  A.auvent([[-12.4, -8], [12.4, -8]], [[-12.4, -11], [12.4, -11]], 3.8, 3.2, {});
  for (const px of [-12.2, -7.3, -2.4, 2.4, 7.3, 12.2]) A.poteau(px, -10.8, 0.55, 3.2, { jambes: px < -12 ? [[1, 0]] : px > 12 ? [[-1, 0]] : [[1, 0], [-1, 0]], l: 0.2 });
  A.marches([{ poly: rectC(-1.4, -11.7, 1.4, -11), h: 0.28 }], 0);
  const brique = K.briques("#8f5a40");
  boite(1.1, 3.6, 0.9, brique, g).position.set(-8, 9.6, -1);
  boite(1.1, 3.6, 0.9, brique, g).position.set(8, 9.6, -1);
  // La grange, l'écurie.
  const rouge = A.bois("#7c3a2a", { debout: true, nb: 11 });
  A.volume({ contour: rectC(22, -14, 44, 4), h: 6.6, base: 0, matMur: rouge, ouvertures: [
    { i: 3, u: 0, l: 5, y0: 0.05, y1: 4.6, type: "porte", vantaux: 2, couleur: "#642a20", montant: 0.26 }, { i: 3, u: -6.5, l: 1.2, y0: 1.4, y1: 2.9, type: "fenetre" }, { i: 3, u: 6.5, l: 1.2, y0: 1.4, y1: 2.9, type: "fenetre" }, { i: 0, u: 0, l: 3.4, y0: 0.05, y1: 3.8, type: "porte", vantaux: 2, couleur: "#642a20" },
  ] });
  A.toit2p(22, -14, 44, 4, "x", 6.6, 11.4, { d: 0.6, matPignon: rouge });
  A.volume({ contour: rectC(-36, -6, -20, 2), h: 3.2, base: 0, matMur: A.bois("#7d6244", { debout: true, nb: 9 }), ouvertures: [0, 1, 2, 3].map((k) => ({ i: 0, u: -5.4 + k * 3.6, l: 1.5, y0: 0.05, y1: 2.5, type: "porte", couleur: "#54392a" })) });
  A.toit2p(-36, -6, -20, 2, "x", 3.2, 4.9, { d: 0.5 });
  // Les corrals.
  const lisses = A.bois("#7d6244", { nb: 2 });
  barriere(A, g, [[-58, -34], [-22, -34], [-22, -11], [-58, -11], [-58, -34]], lisses, 0, 1.05, sol);
  barriere(A, g, [[22, -40], [58, -40], [58, -18], [22, -18], [22, -40]], lisses, 0, 1.05, sol);
  barriere(A, g, [[-58, -11], [-58, 22], [-22, 22]], lisses, 0, 1.05, sol);
  // La citerne.
  const c = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.35, 3, 16), A.bois("#8a6240", { debout: true, nb: 16 }));
  c.position.set(-15, 5.4, 16);
  c.castShadow = true;
  g.add(c);
  const ch = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1, 16), m.toit);
  ch.position.set(-15, 7.4, 16);
  g.add(ch);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poutre([-15 + sx * 2.3, 0, 16 + sz * 2.3], [-15 + sx * 1.6, 3.9, 16 + sz * 1.6], 0.24, 0.24, m.clair);
  A.tonneau(14, 0.55, -9.4);
  A.tonneau(15, 0.55, -9.2);
  A.caisse(-10, 0.55, -9.6, 0.9, 0.3);
  // Le portique, au bout de l'allée.
  const pq = A.bois("#54392a", { debout: true, nb: 2 });
  for (const s of [-4.8, 4.8]) boite(0.42, 6.4, 0.42, pq, g, null).position.set(s, 3.2, -44);
  boite(11.2, 0.36, 0.36, pq, g, null).position.set(0, 6.1, -44);
  A.panneau([-4, -44.22], [4, -44.22], 4.5, 5.75, "MACFARLANE'S RANCH", { deuxFaces: true, fond: "#c4ab7f", taille: 0.7, cadre: true, usure: 0.3 });
  return g;
}

// ---------------------------------------------------------------------------------------- ce qu'on croise au bord des routes
function abords() {
  const racine = new THREE.Group();
  racine.name = "abords";
  const A = atelier(racine, { texture: "planches", mur: "#7a5636", clair: "#94744a", plancher: "#7a5636", sombre: "#4a3323", toit: "#54443a", base: "#6d4a30", bois: "#5a3a24", rampe: "#94744a" });
  const r = hasard(4242);
  const bois = A.bois("#6c5136", { nb: 2 }), gris = A.bois("#8d7e68", { nb: 3 }), pierre = K.toon("#9b8c78", { rugueux: 0.95 }), blanc = K.toon("#d9d0ba", { rugueux: 0.9 }), fer = K.toon("#4d4640", { rugueux: 0.6 }), terre = K.toon("#a5764c", { rugueux: 1 });
  const GP = new THREE.IcosahedronGeometry(1, 0);
  const caillou = (x, y, z, s, mat = pierre) => {
    const c = new THREE.Mesh(GP, mat);
    c.scale.set(s * (0.8 + r() * 0.5), s * (0.55 + r() * 0.4), s * (0.8 + r() * 0.5));
    c.rotation.set(r() * 3, r() * 3, r() * 3);
    c.position.set(x, y, z);
    c.castShadow = true;
    racine.add(c);
  };
  // Les bornes : un piquet au bout blanc. Les cairns : ceux qui sont passés avant ont empilé des pierres.
  const borne = (x, z) => {
    const y = R.hauteur(x, z);
    A.boite(0.14, 1.1, 0.14, bois, racine, null).position.set(x, y + 0.5, z);
    A.boite(0.16, 0.26, 0.16, blanc, racine, null).position.set(x, y + 1.1, z);
    caillou(x + 0.16, y + 0.08, z + 0.1, 0.17);
  };
  const cairn = (x, z) => {
    const y = R.hauteur(x, z);
    for (let i = 0; i < 6; i += 1) caillou(x + (r() - 0.5) * 0.8, y + 0.14, z + (r() - 0.5) * 0.8, 0.2 + r() * 0.16);
    caillou(x, y + 0.42, z, 0.22);
    caillou(x + 0.04, y + 0.66, z - 0.03, 0.14, blanc);
  };
  const croix = (x, z) => {
    const gT = new THREE.Group();
    gT.position.set(x, R.hauteur(x, z), z);
    gT.rotation.y = r() * 6.28;
    racine.add(gT);
    tombe(A, gT, 0, 0, r, terre, gris, pierre);
  };
  R.LIGNES.ROUTES.forEach((ro) => {
    let s = 0, suite = 110 + r() * 110;
    for (let k = 1; k < ro.p.length; k += 1) {
      const a = ro.p[k - 1], b = ro.p[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      s += L;
      if (s < suite) continue;
      suite = s + 210 + r() * 260;
      if (Math.hypot(a[0], a[1]) < 130 || Math.abs(a[0]) > 1480 || Math.abs(a[1]) > 1480) continue;
      const c = r() < 0.5 ? 1 : -1, dec = (ro.l * 0.5 + 2.2 + r() * 1.4) * c;
      const x = a[0] - ((b[1] - a[1]) / L) * dec, z = a[1] + ((b[0] - a[0]) / L) * dec;
      const t = r();
      if (t < 0.52) borne(x, z);
      else if (t < 0.86) cairn(x, z);
      else croix(x, z);
    }
  });
  // Les clôtures, quand on approche des terres de quelqu'un.
  const cloture = (ro, test, cote) => {
    const pts = [];
    for (let k = 1; k < ro.p.length; k += 1) {
      const a = ro.p[k - 1], b = ro.p[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      if (!test(a[0], a[1])) { if (pts.length) pts.length = 0; continue; }
      const dec = (ro.l * 0.5 + 4.2) * cote;
      const n = Math.max(1, Math.round(L / 9));
      for (let q = 0; q <= n; q += 1) {
        const u = q / n, x = a[0] + (b[0] - a[0]) * u - ((b[1] - a[1]) / L) * dec, z = a[1] + (b[1] - a[1]) * u + ((b[0] - a[0]) / L) * dec;
        if (pts.length) {
          const p = pts[pts.length - 1];
          if (Math.hypot(p[0] - x, p[1] - z) < 2) continue;
          barriere(A, racine, [p, [x, z]], gris, Math.min(R.hauteur(p[0], p[1]), R.hauteur(x, z)) + 0.02, 1.05, R.hauteurFine);
        }
        pts.push([x, z]);
      }
    }
  };
  // Les terres de MacFarlane : le long de la route du ranch (1), sur les hautes terres. À l'ouest, celles d'Odd Fellow's Rest.
  const [, est, , , , , , ouest] = R.LIGNES.ROUTES;
  cloture(est, (x) => x > 1130 && x < 1270, 1);
  cloture(est, (x) => x > 1310 && x < 1450, 1);
  cloture(est, (x) => x > 1180 && x < 1420, -1);
  cloture(ouest, (x) => x < -780 && x > -1010, 1);
  cloture(ouest, (x) => x < -700 && x > -830, -1);
  // Une charrette qui n'a pas fini le voyage, trois fois au bord du chemin.
  const roue = (gg, x, y, z, ry, rx) => {
    const w = new THREE.Group();
    w.position.set(x, y, z);
    w.rotation.set(rx, ry, 0);
    gg.add(w);
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.042, 6, 22), fer);
    w.add(t);
    const moyeu = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8), gris);
    moyeu.rotation.x = Math.PI / 2;
    w.add(moyeu);
    for (let k = 0; k < 10; k += 1) {
      const a = (k / 10) * 6.283;
      A.poutre([0, 0, 0], [Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0], 0.035, 0.035, gris, w, null);
    }
  };
  const epave = (x, z, a) => {
    const gg = new THREE.Group();
    // Au plus bas du sol sous elle : sur une pente, elle s'enfonce un peu d'un côté plutôt que de flotter de l'autre.
    gg.position.set(x, Math.min(R.hauteur(x, z), R.solSous(x, z, 2.2)), z);
    gg.rotation.y = a;
    racine.add(gg);
    const incline = (b, px, py, pz) => { b.position.set(px, py, pz); b.rotation.z = 0.17; b.rotation.x = -0.1; return b; };
    incline(A.boite(3.4, 0.1, 1.4, gris, gg, null), 0, 0.56, 0);
    incline(A.boite(3.4, 0.48, 0.06, gris, gg, null), 0, 0.84, -0.68);
    incline(A.boite(2.2, 0.48, 0.06, gris, gg, null), 0.5, 0.84, 0.68);
    A.boite(0.1, 0.1, 1.5, bois, gg, null).position.set(1.1, 0.46, 0);
    roue(gg, 1.3, 0.58, -0.8, 0, 0);
    roue(gg, -1.6, 0.06, 1.4, 0.4, Math.PI / 2 - 0.03);
    A.poutre([1.8, 0.62, 0], [4.1, 0.05, 0.3], 0.07, 0.07, bois, gg, null);
    for (let k = 0; k < 4; k += 1) caillou(-1 + r() * 2.4, 0.08, -1.3 + r() * 2.6, 0.12 + r() * 0.1);
  };
  const bord = (i, x, z, d) => {
    const ro = R.LIGNES.ROUTES[i];
    let m = 0, md = Infinity;
    ro.p.forEach((q, k) => { const e = (q[0] - x) ** 2 + (q[1] - z) ** 2; if (e < md) { md = e; m = k; } });
    const a = ro.p[Math.max(0, m - 1)], b = ro.p[Math.min(ro.p.length - 1, m + 1)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [ro.p[m][0] - ((b[1] - a[1]) / n) * d, ro.p[m][1] + ((b[0] - a[0]) / n) * d];
  };
  epave(...bord(0, 300, 28, 7.5), 0.5);
  epave(...bord(3, -240, 392, -7), 2);
  epave(...bord(4, -560, 560, 8), 4.1);
  return K.fusionner(racine);
}

// ---------------------------------------------------------------------------------------- les bords des routes : la cabane, les abreuvoirs, les carcasses, le bout des terres
// La cabane du chemin de Coot's (routes.js, CABANE) : des planches grises, un toit de bardeaux, un appentis, le corral derrière, le bois coupé, les latrines.
function cabane() {
  const C = RT.CABANE, Pl = RT.CABANE_PLAN;
  const { g, A, m, sol } = lieu("cabane-coot", { texture: "planches", mur: "#8a7660", murHaut: "#8a7660", clair: "#a28b6a", plancher: "#7a5c40", sombre: "#4a3828", toit: "#5e5046", base: "#5a4a3a", bois: "#5a4230", rampe: "#a28b6a" }, C.x, C.z, C.y);
  g.rotation.y = C.a;
  g.updateMatrixWorld(true);
  // Le sol, dans le repère tourné de la cabane.
  const solT = (x, z) => { const [wx, wz] = RT.dansCabane(x, z); return R.hauteurFine(wx, wz) - C.y; };
  const { x1, z1, x2, z2, h, faite } = Pl.maison;
  soubassement(A, g, solT, x1, z1, x2, z2, m.base);
  A.volume({ contour: rectC(x1, z1, x2, z2), h, base: 0.35, ouvertures: [
    { i: 0, u: -0.9, l: 1, y0: 0.35, y1: 2.3, type: "porte", couleur: "#4e3624" }, { i: 0, u: 1.9, l: 0.8, y0: 1.1, y1: 1.9, type: "fenetre" },
    { i: 1, u: 0.4, l: 0.8, y0: 1.1, y1: 1.9, type: "fenetre" }, { i: 3, u: -0.6, l: 0.8, y0: 1.1, y1: 1.9, type: "fenetre" },
  ] });
  A.toit2p(x1, z1, x2, z2, "x", h, faite, { d: 0.4 });
  // Le tuyau du poêle, sur le pan arrière.
  const fer = A.uni("#3b3632");
  const tuyau = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.6, 8), fer);
  tuyau.position.set(-1.6, faite - 0.2, 1.4);
  tuyau.castShadow = true;
  g.add(tuyau);
  // L'appentis, ouvert devant : le bois du poêle et les outils au sec.
  const ap = Pl.appentis;
  A.volume({ contour: rectC(ap.x1, ap.z1, ap.x2, ap.z2), h: ap.h, base: 0.05, ouvertures: [{ i: 0, u: 0, l: ap.x2 - ap.x1 - 0.4, y0: 0.05, y1: ap.h - 0.15, type: "trou" }] });
  A.auvent([[ap.x1, ap.z1 - 0.3], [ap.x1, ap.z2 + 0.3]], [[ap.x2 + 0.3, ap.z1 - 0.3], [ap.x2 + 0.3, ap.z2 + 0.3]], h - 0.15, ap.h, {});
  // Le corral : des lisses grises sur des poteaux bruts.
  barriere(A, g, Pl.corral, A.bois("#8d7e68", { nb: 3 }), 0, 1.15, solT);
  // Le bois coupé, empilé contre le mur.
  const buche = A.bois("#7a5c40", { nb: 2 });
  for (let k = 0; k < 9; k += 1) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.9, 6), buche);
    b.rotation.x = Math.PI / 2;
    b.position.set(Pl.bois.x + (k % 4) * 0.25 - 0.37 + (Math.floor(k / 4) % 2) * 0.12, 0.13 + Math.floor(k / 4) * 0.22, Pl.bois.z);
    g.add(b);
  }
  A.boite(0.9, 0.08, 1.4, buche, g, null).position.set(Pl.bois.x + 1.4, 0.45, Pl.bois.z - 0.4);
  // Les latrines.
  const lt = Pl.latrines;
  A.volume({ contour: rectC(lt.x - 0.7, lt.z - 0.7, lt.x + 0.7, lt.z + 0.7), h: 2.2, base: 0.05, ouvertures: [{ i: 2, u: 0, l: 0.6, y0: 0.05, y1: 1.9, type: "porte", couleur: "#5a4230" }] });
  A.toit2p(lt.x - 0.8, lt.z - 0.8, lt.x + 0.8, lt.z + 0.8, "z", 2.2, 2.5, { d: 0.1 });
  A.abreuvoir(Pl.abreuvoir.x, solT(Pl.abreuvoir.x, Pl.abreuvoir.z), Pl.abreuvoir.z, Pl.abreuvoir.a, { l: 1.8, w: 0.6, h: 0.5, couleur: "#5c3f27" });
  return g;
}

/* Une carcasse : les côtes d'une vache (ou d'un cheval), la colonne, le crâne, quelques os épars. Blanchie par le soleil.
   Taillée d'un bloc (fabrique.js) : avant, des boîtes et des tores, le crâne n'était qu'une boîte. Maintenant un vrai crâne de vache, comme ceux
   qu'on cloue au-dessus des portes : la boîte crânienne ronde, le chanfrein qui s'effile jusqu'au mufle, les orbites creuses, les naseaux,
   les cornes en lyre, la mâchoire tombée à côté. Celui du cheval est long et sans cornes. La colonne en vertèbres, le bassin en ailes. */
function carcasse(A, g, x, z, a, cheval, r) {
  const OS = "#ddd3bc", PATINE = "#c4b796", TROU = "#3b2f25", CORNE = "#d2c39a", POINTE = "#5d4c3a", CUIR = "#7c5a3e";
  const c = new THREE.Group();
  c.position.set(x, Math.min(R.hauteur(x, z), R.solSous(x, z, 1.2)), z);
  c.rotation.y = a;
  g.add(c);
  const L = cheval ? 1.1 : 1;
  const F = new Fabrique();
  // La colonne : une vertèbre tous les dix centimètres (le fil se gonfle et se pince), et leurs épines, dressées.
  const col = [];
  for (let k = 0; k <= 22; k += 1) { const u = k / 22; col.push([(-0.95 + 1.9 * u) * L, 0.3 + 0.05 * Math.sin(u * Math.PI), 0.025 * Math.sin(u * 6), k % 2 ? 0.045 : 0.066]); }
  F.tube("mat", col, { c: OS, cotes: 7 });
  for (let k = 2; k < 20; k += 2) { const [px, py, pz] = col[k]; F.tube("mat", [[px, py + 0.03, pz, 0.026], [px - 0.03, py + 0.13 + 0.05 * Math.sin((k / 22) * Math.PI), pz, 0.01]], { c: OS, cotes: 5 }); }
  // Les côtes, couchées sur le flanc : des arcs qui sortent du sable et retombent par-dessus la colonne, cassés pour certaines.
  for (let k = 0; k < 9; k += 1) {
    const R0 = 0.34 * L * (0.62 + 0.42 * Math.sin(((k + 0.5) / 9) * Math.PI)), arc = Math.PI * (0.5 + r() * 0.42);
    const x0 = (-0.55 + k * 0.14) * L, pench = (r() - 0.5) * 0.35, tord = (r() - 0.5) * 0.3, pts = [];
    for (let j = 0; j <= 8; j += 1) {
      const t = (j / 8) * arc, ry = Math.sin(t) * R0, rz = Math.cos(t) * R0;
      pts.push([x0 + rz * tord + ry * pench * 0.5, 0.02 + ry, rz, 0.024 - 0.01 * (j / 8)]);
    }
    F.tube("mat", pts, { couleurs: pts.map((_, j) => (j < 2 ? PATINE : OS)), cotes: 5 });
  }
  // Le bassin : deux ailes plates, relevées de part et d'autre de la colonne, percées chacune d'un trou.
  for (const s of [-1, 1]) {
    F.dans(-1.02 * L, 0.2, s * 0.12, s * 0.65, 0, 0);
    F.boule("mat", 0.17, { sx: 0.7, sy: 0.16, sz: 0.9, c: OS, segs: 8 });
    F.boule("noir", 0.035, { x: 0.02, y: 0.02, z: s * 0.03, sx: 1, sy: 0.5, sz: 1, c: TROU, segs: 6 });
    F.sors();
  }
  // Le crâne, à part du corps, un peu tourné : la nuque vers la colonne, le mufle vers l'extérieur.
  F.dans(1.35 * L, 0, 0.25, 0, -(0.5 + r() * 0.4), 0);
  const lg = cheval ? 1.35 : 1;
  F.boule("mat", 0.11, { x: 0, y: 0.12, z: 0, sx: 1, sy: 0.85, sz: 1.2, c: OS, segs: 10 });
  F.tube("mat", [[0.03, 0.13, 0, 0.1], [0.16 * lg, 0.11, 0, 0.082], [0.3 * lg, 0.085, 0, 0.06], [0.43 * lg, 0.065, 0, 0.044], [0.47 * lg, 0.06, 0, 0.03]], { c: OS, cotes: 8, ecr: 0.75, haut: [0, 1, 0] });
  for (const s of [-1, 1]) {
    // Les orbites, deux creux sombres au bord du front ; les naseaux, au bout.
    F.boule("noir", 0.038, { x: 0.08 * lg, y: 0.16, z: s * 0.085, sx: 1, sy: 0.85, sz: 0.7, c: TROU, segs: 6 });
    F.boule("noir", 0.016, { x: 0.47 * lg, y: 0.075, z: s * 0.018, c: TROU, segs: 5 });
    // Les cornes en lyre : elles partent du haut du crâne, filent de côté, remontent et pointent vers l'avant.
    if (!cheval) F.tube("mat", [[-0.03, 0.18, s * 0.1, 0.032], [-0.05, 0.21, s * 0.22, 0.026], [-0.01, 0.28, s * 0.32, 0.018], [0.06, 0.35, s * 0.36, 0.009], [0.11, 0.38, s * 0.36, 0.003]], { couleurs: [CORNE, CORNE, CORNE, POINTE, POINTE], cotes: 6 });
  }
  // La mâchoire, tombée à côté.
  F.tube("mat", [[0.06, 0.025, 0.16, 0.026], [0.25 * lg, 0.02, 0.19, 0.02], [0.44 * lg, 0.018, 0.2, 0.014]], { c: PATINE, cotes: 5 });
  F.sors();
  // Les os des pattes, épars, leurs têtes plus grosses que le fût ; et ce qui reste du cuir.
  for (let k = 0; k < 4; k += 1) {
    const px = (r() - 0.5) * 2.6, pz = 0.5 + r() * 0.9 * (r() < 0.5 ? -1 : 1), aa = r() * 6.28, qx = px + Math.cos(aa) * 0.55, qz = pz + Math.sin(aa) * 0.55;
    F.tube("mat", [[px, 0.045, pz, 0.05], [px + (qx - px) * 0.15, 0.04, pz + (qz - pz) * 0.15, 0.03], [px + (qx - px) * 0.85, 0.04, pz + (qz - pz) * 0.85, 0.026], [qx, 0.045, qz, 0.045]], { c: OS, cotes: 6 });
  }
  // Le cuir : un lambeau plat, déchiré, collé au sable.
  const bords = Array.from({ length: 11 }, () => 0.7 + r() * 0.5), rc = r() * 6.28;
  F.nappe("cuir", [0.05, 0.55, 1].map((u) => bords.map((b, j) => { const t = (j / bords.length) * Math.PI * 2 + rc; return [-0.2 + Math.cos(t) * 0.45 * u * b, 0.025 + 0.012 * (1 - u), -0.32 + Math.sin(t) * 0.3 * u * b]; })), { c: CUIR, boucleJ: true });
  F.finir(c);
  void A;
}

function bordsDesRoutes() {
  const racine = new THREE.Group();
  racine.name = "bords des routes";
  const A = atelier(racine, { texture: "planches", mur: "#7a5636", clair: "#94744a", plancher: "#7a5636", sombre: "#4a3323", toit: "#54443a", base: "#6d4a30", bois: "#5a3a24", rampe: "#94744a" });
  const r = hasard(9137);
  // Les abreuvoirs des carrefours, à moitié pleins.
  for (const b of RT.ABREUVOIRS) A.abreuvoir(b.x, Math.min(R.hauteur(b.x, b.z), R.solSous(b.x, b.z, 1)) - 0.03, b.z, b.a, { l: 2.2, w: 0.7, h: 0.55, couleur: "#5c3f27" });
  for (const k of RT.carcasses()) carcasse(A, racine, k.x, k.z, k.a, k.cheval, r);
  /* Le bout des terres, à l'est : la clôture de barbelés, ses piquets de cèdre tous les huit mètres, trois fils ; sur la route, la grande barrière fermée,
     ses deux poteaux d'angle. Là où le sol plonge (un ravin, une rive), elle s'arrête : le pays ferme de lui-même. */
  const { pts, barriere: bar } = RT.clotureDuBout();
  const piquet = A.bois("#6a5640", { nb: 2 });
  const fils = [];
  let prec = null;
  for (const [x, z] of pts) {
    const surRoute = Math.abs(z - bar.z) < bar.l / 2;
    const ok = !surRoute && R.pente(x, z) < 0.55 && !R.dansEau(x, z, 0.1);
    if (!ok) { prec = null; continue; }
    const y = Math.min(R.hauteur(x, z), R.solSous(x, z, 0.12)) - 0.05;
    const p = A.boite(0.12, 1.45, 0.12, piquet, racine, null);
    p.position.set(x, y + 0.72, z);
    p.rotation.set((r() - 0.5) * 0.06, r() * 2, (r() - 0.5) * 0.06);
    const ici = [0.45, 0.85, 1.25].map((h) => new THREE.Vector3(x, y + h, z));
    if (prec) for (let k = 0; k < 3; k += 1) fils.push(prec[k], ici[k]);
    prec = ici;
  }
  {
    const x = RT.BOUT_EST - 1.5, z0 = bar.z - bar.l / 2, z1 = bar.z + bar.l / 2, y = R.hauteur(x, bar.z);
    const gros = A.bois("#54392a", { debout: true, nb: 2 });
    for (const z of [z0, z1]) A.boite(0.3, 2.1, 0.3, gros, racine, null).position.set(x, Math.min(y, R.hauteur(x, z)) + 0.9, z);
    // Les deux vantaux, fermés, de cinq lisses chacun, et leur écharpe.
    for (const [za, zb] of [[z0, bar.z - 0.05], [bar.z + 0.05, z1]]) {
      for (let k = 0; k < 5; k += 1) A.poutre([x, y + 0.25 + k * 0.28, za + 0.15], [x, y + 0.25 + k * 0.28, zb - 0.05], 0.06, 0.1, piquet, racine, null);
      A.poutre([x, y + 0.25, za + 0.2], [x, y + 1.37, zb - 0.1], 0.05, 0.09, piquet, racine, null);
      A.boite(0.08, 1.3, 0.1, piquet, racine, null).position.set(x, y + 0.82, zb - 0.06);
    }
    // La chaîne et son cadenas, au milieu.
    A.boite(0.14, 0.16, 0.1, A.uni("#3a3430"), racine, null).position.set(x - 0.06, y + 1.05, bar.z);
  }
  const groupe = K.fusionner(racine);
  // La cabane n'était pas fondue : 237 objets, autant d'appels à chaque image où le train passe devant. Fondue telle quelle, sans être tordue.
  groupe.add(K.fusionnerTelQuel(cabane()));
  const lignes = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(fils), new THREE.LineBasicMaterial({ color: "#3a332c", transparent: true, opacity: 0.55 }));
  lignes.userData.vivant = true;
  return { groupe, lignes };
}

export function environs() {
  const groupe = new THREE.Group();
  groupe.name = "environs";
  const rotor = new THREE.Group();
  groupe.add(rotor);
  const laGare = mercer();
  const gareM = K.fusionner(laGare.userData.gare);
  groupe.add(gareM);
  for (const g of [chapelle(), deuxCorbeaux(), cimetiere(), ferme(rotor), laGare, fort(), pendu(), ranch()]) groupe.add(K.fusionner(g));
  const { x: gx, z: gz } = R.LIEUX.mercer, gy = R.hauteur(gx, gz);
  const occultants = [{ groupe: gareM, poly: [[gx - 6, gz + 3], [gx + 6, gz + 3], [gx + 6, gz + 10], [gx - 6, gz + 10]], h: gy + 6.3, opacite: 1, vise: 1 }];
  groupe.add(derricks(), poteaux(), abords());
  const bords = bordsDesRoutes();
  groupe.add(bords.groupe, bords.lignes);
  return { groupe, rotor, occultants };
}
