/* Armadillo en 3D — tout ce qui n'est pas un bâtiment : le sol et ses routes, la voie ferrée, le télégraphe, le château d'eau, les corrals, la forge, le chantier,
   les chariots ; et autour de la ville, le désert de Cholla Springs : saguaros, sauge, rochers, mesas. Ce qui revient souvent est instancié : un seul appel de dessin pour des centaines d'objets. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { atelier } from "./pieces.js";
import * as R from "./relief.js";
import { terrain } from "./terrain.js";
import { flore, pierres } from "./flore.js";
import { environs } from "./environs.js";
import { bazar } from "./bazar.js";

const { versMonde: M, ECHELLE: S, LARGEUR, HAUTEUR } = P;
const C = (poly) => poly.map(([x, y]) => M(x, y));
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- la voie ferrée
// La voie : elle vient de l'est, longe la gare, repart vers le sud-ouest. Sa hauteur suit le terrain, très adoucie.
const courbeDeLaVoie = () => {
  const pts = R.LIGNES.VOIE.map(([x, z]) => new THREE.Vector3(x, R.hauteur(x, z) + 0.1, z));
  const brut = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const n = 90;
  const ech = brut.getSpacedPoints(n).map((p) => { p.y = R.hauteur(p.x, p.z) + 0.1; return p; });
  const lisse = ech.map((p, i) => { let s = 0, c = 0; for (let k = -3; k <= 3; k += 1) { const q = ech[i + k]; if (q) { s += q.y; c += 1; } } return new THREE.Vector3(p.x, s / c, p.z); });
  return new THREE.CatmullRomCurve3(lisse, false, "centripetal");
};
function voie(courbe) {
  const g = new THREE.Group();
  const longueur = courbe.getLength();
  const n = Math.round(longueur / 0.72);
  const bois = K.toon("#7a5636"), acier = K.toon("#5b5659");
  const traverse = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.14, 0.26), bois, n);
  const o = new THREE.Object3D();
  const r = hasard(99);
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    o.position.set(p.x, p.y + 0.12, p.z);
    o.rotation.y = Math.atan2(v.x, v.z) + (r() - 0.5) * 0.05;
    o.updateMatrix();
    traverse.setMatrixAt(i, o.matrix);
  }
  traverse.receiveShadow = true;
  g.add(traverse);
  // Le ballast : un long ruban en bosse, de cailloux gris.
  const texBallast = K.peinture(256, 256, (t, w, h) => {
    t.fillStyle = "#8b857a";
    t.fillRect(0, 0, w, h);
    const q = hasard(5);
    for (let i = 0; i < 900; i += 1) {
      t.fillStyle = q() > 0.5 ? "rgba(60, 52, 46, 0.5)" : "rgba(214, 206, 190, 0.5)";
      t.fillRect(q() * w, q() * h, 2 + q() * 5, 2 + q() * 4);
    }
  });
  texBallast.wrapS = texBallast.wrapT = THREE.RepeatWrapping;
  const pts = [], uvs = [], idx = [];
  const nn = Math.round(longueur / 3);
  const profil = [[-2.6, -0.1, 0], [-1.6, 0.1, 1.4], [1.6, 0.1, 4.6], [2.6, -0.1, 6]];
  for (let i = 0; i <= nn; i += 1) {
    const u = i / nn;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    for (const [d, y, uu] of profil) {
      pts.push(p.x + v.z * d, p.y + y, p.z - v.x * d);
      uvs.push(uu * 0.5, (u * longueur) / 3);
    }
    if (i < nn) for (let k = 0; k < 3; k += 1) {
      const a = i * 4 + k;
      idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const ballast = new THREE.Mesh(geo, K.toon("#ffffff", { garde: 1, pied: 0, map: texBallast, side: THREE.DoubleSide }));
  ballast.receiveShadow = true;
  g.add(ballast);
  // Les rails.
  for (const cote of [-0.72, 0.72]) {
    const rail = [];
    const m = Math.round(longueur / 6);
    for (let i = 0; i <= m; i += 1) {
      const u = i / m;
      const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
      rail.push(new THREE.Vector3(p.x + v.z * cote, p.y + 0.25, p.z - v.x * cote));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), m * 2, 0.055, 5), acier);
    tube.castShadow = true;
    g.add(tube);
  }
  return g;
}

// ---------------------------------------------------------------------------------------- les équipements de la ville
function equipements() {
  const groupe = new THREE.Group();
  groupe.name = "equipements";
  const A = atelier(groupe, { texture: "planches", mur: "#6a4331", clair: "#8f6236", plancher: "#9a7043", sombre: "#54392a", toit: "#5e4a3e", base: "#6d4a30", bois: "#6f5234", rampe: "#8f6236" });
  const { m, boite, entre, poutre } = A;
  const fer = A.uni("#3f3f44");
  const pierre = A.uni("#8f8378");

  // Une échelle entre deux hauteurs.
  const echelle = (x, z, y0, y1, dx, dz) => {
    const nx = -dz, nz = dx;
    for (const s of [-1, 1]) boite(0.07, y1 - y0, 0.07, m.clair).position.set(x + nx * 0.22 * s, (y0 + y1) / 2, z + nz * 0.22 * s);
    for (let y = y0 + 0.3; y < y1; y += 0.38) entre([x + nx * -0.25, z + nz * -0.25], [x + nx * 0.25, z + nz * 0.25], y, 0.05, 0.05, m.clair, groupe, m.encre, 0.006);
  };

  // Un réservoir : ses jambes, ses croix, sa cuve de douves et ses cercles, son chapeau.
  const reservoir = ({ x: px, y: py, r: rp, pied }, hPied, hCuve, cuveC, bec) => {
    const [x, z] = M(px, py);
    const r = rp * S;
    const j = r * 0.7;
    const coins = [[-j, -j], [j, -j], [j, j], [-j, j]];
    const haut = pied + hPied;
    for (const [dx, dz] of coins) {
      poutre([x + dx * 1.25, pied, z + dz * 1.25], [x + dx, haut, z + dz], 0.46, 0.46, m.clair);
      boite(0.55, 0.28, 0.55, pierre).position.set(x + dx * 1.25, pied + 0.14, z + dz * 1.25);
    }
    for (let k = 0; k < 4; k += 1) {
      const [ax, az] = coins[k], [bx, bz] = coins[(k + 1) % 4];
      const f = (d, t) => d * (1.25 - 0.25 * t);
      for (const [t0, t1] of [[0.05, 0.5], [0.5, 0.95]]) {
        const y0 = pied + hPied * t0, y1 = pied + hPied * t1;
        poutre([x + f(ax, t0), y0, z + f(az, t0)], [x + f(bx, t1), y1, z + f(bz, t1)], 0.28, 0.14, m.clair);
        poutre([x + f(bx, t0), y0, z + f(bz, t0)], [x + f(ax, t1), y1, z + f(az, t1)], 0.28, 0.14, m.clair);
        poutre([x + f(ax, t1), y1, z + f(az, t1)], [x + f(bx, t1), y1, z + f(bz, t1)], 0.3, 0.18, m.clair);
      }
    }
    // Le plancher sous la cuve, la cuve, les cercles.
    const plancher = new THREE.Mesh(new THREE.BoxGeometry(j * 2 + 1.5, 0.32, j * 2 + 1.5), m.plancher);
    plancher.position.set(x, haut + 0.02, z);
    for (const s of [-1, 1]) {
      entre([x - j - 0.75, z + s * (j + 0.75)], [x + j + 0.75, z + s * (j + 0.75)], haut - 0.42, 0.28, 0.2, m.clair);
      entre([x + s * (j + 0.75), z - j - 0.75], [x + s * (j + 0.75), z + j + 0.75], haut - 0.42, 0.28, 0.2, m.clair);
    }
    plancher.castShadow = true;
    K.encrer(plancher, m.encre, 0.02);
    groupe.add(plancher);
    const geo = new THREE.CylinderGeometry(r, r * 1.03, hCuve, 20, 1, true);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r, uv.getY(i) * hCuve);
    const cuve = new THREE.Mesh(geo, A.bois(cuveC, { debout: true, nb: 14 }));
    cuve.position.set(x, haut + 0.14 + hCuve / 2, z);
    cuve.castShadow = true;
    groupe.add(cuve);
    for (let k = 0; k < 4; k += 1) {
      const cercle = new THREE.Mesh(new THREE.TorusGeometry(r + 0.03, 0.035, 5, 28), fer);
      cercle.rotation.x = Math.PI / 2;
      cercle.position.set(x, haut + 0.4 + (k * (hCuve - 0.5)) / 3, z);
      groupe.add(cercle);
    }
    const chapeau = new THREE.Mesh(new THREE.ConeGeometry(r * 1.14, r * 0.55, 20), m.toit);
    chapeau.position.set(x, haut + 0.14 + hCuve + (r * 0.55) / 2, z);
    chapeau.castShadow = true;
    K.encrer(chapeau, m.encre, 0.03);
    groupe.add(chapeau);
    const boule = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), fer);
    boule.position.set(x, haut + 0.14 + hCuve + r * 0.55 + 0.04, z);
    groupe.add(boule);
    // Le contour de la cuve : un cercle d'encre haut et bas, et l'échelle.
    echelle(x + r + 0.32, z, pied, haut + hCuve + 0.1, 1, 0);
    if (bec) {
      // Le bec verseur vers la voie.
      poutre([x - r, haut + hCuve * 0.35, z], [x - r - 2.5, haut - 0.3, z], 0.26, 0.26, m.clair);
      boite(0.3, 0.6, 0.3, fer).position.set(x - r - 2.5, haut - 0.6, z);
      entre([x - r, z + 0.3], [x - r - 2.2, z + 0.3], haut + hCuve * 0.6, 0.05, 0.05, fer, groupe, null);
    }
  };
  reservoir(P.CHATEAU, 4.6, 3.9, "#a36f3a", true);
  reservoir(P.CITERNE, 3.4, 2.6, "#8a6240", false);

  // Une barrière de poteaux et de deux lisses.
  const barriere = (pts, h = 1.15, pas = 2.6) => {
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1], b = pts[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(L / pas));
      for (let k = 0; k <= n; k += 1) {
        const t = k / n;
        const p = boite(0.15, h + 0.1, 0.15, m.clair, groupe, m.encre, 0.01);
        p.position.set(a[0] + (b[0] - a[0]) * t, (h + 0.1) / 2, a[1] + (b[1] - a[1]) * t);
        p.rotation.y = k * 0.6;
      }
      for (const y of [h * 0.48, h * 0.86]) entre(a, b, y, 0.09, 0.05, m.clair);
    }
  };
  const corral = P.MURETS.find((x) => x.nom === "clôture de la gare");
  barriere(C(corral.points));
  barriere(C(P.MURETS.find((x) => x.nom === "porcherie").points));

  // La forge et sa grange : les grands murs de planches sombres, le nom peint, le toit sur les stalles.
  const enclos = P.MURETS.find((x) => x.nom === "enclos de la forge");
  const murs = C(enclos.points);
  const planchesForge = A.bois("#54392c", { debout: true, nb: 9 });
  for (let i = 1; i < murs.length; i += 1) {
    entre(murs[i - 1], murs[i], 0, 2.5, 0.12, planchesForge);
    entre(murs[i - 1], murs[i], 2.42, 0.14, 0.2, m.clair);
    const L = Math.hypot(murs[i][0] - murs[i - 1][0], murs[i][1] - murs[i - 1][1]);
    for (let k = 0; k <= L / 3; k += 1) {
      const t = (k * 3) / L;
      boite(0.16, 2.6, 0.16, m.clair).position.set(murs[i - 1][0] + (murs[i][0] - murs[i - 1][0]) * t, 1.3, murs[i - 1][1] + (murs[i][1] - murs[i - 1][1]) * t);
    }
  }
  // Le nom, en grand, sur le mur du sud, côté saloon.
  A.panneau(M(250, 101.5), M(329, 101.5), 0.6, 2.2, "SHILLING & SONS\nBLACKSMITH", { deuxFaces: false, fond: "#54392c", couleur: "#e8d9b6", cadre: false, taille: 0.94 });
  // La grange : le fond de l'enclos, couvert.
  const [gx1, gz1] = M(248, 15), [gx2, gz2] = M(350, 50);
  const grange = [[gx1, gz1], [gx2, gz1], [gx2, gz2], [gx1, gz2]];
  A.volume({ contour: grange, h: 3.7, sauter: [2], poteaux: 0.22, base: 0, matMur: A.m.mur, ouvertures: [{ i: 0, u: 3, l: 2, y0: 0.05, y1: 2.6, type: "porte", vantaux: 2 }, { i: 1, u: 0, l: 0.9, y0: 2.3, y1: 3.3, type: "fenetre", style: "lattes" }] });
  A.toit2p(gx1, gz1, gx2, gz2, "x", 3.7, 5.7, { d: 0.45, matPignon: A.m.mur });
  entre([gx1, gz2], [gx2, gz2], 3.45, 0.26, 0.2, m.clair);
  for (const px of [248, 283, 315, 350]) boite(0.22, 3.6, 0.22, m.clair).position.set(M(px, 0)[0], 1.8, gz2);
  for (const px of [283, 315]) entre(M(px, 18), M(px, 48), 0, 2, 0.12, planchesForge);
  // Du foin dans les stalles, une brouette, un abreuvoir dans la cour.
  const foin = A.uni("#d9b45e");
  const bale = (x, y, z, a = 0) => {
    const b = boite(1.15, 0.58, 0.62, foin, groupe, m.encre, 0.012);
    b.position.set(x, y + 0.29, z);
    b.rotation.y = a;
    for (const s of [-0.3, 0.3]) boite(0.03, 0.6, 0.64, fer, b, null).position.x = s;
  };
  for (const [px, py, h, a] of [[258, 30, 0, 0.1], [272, 32, 0, -0.2], [264, 30, 0.58, 0.3], [295, 28, 0, 0.5], [335, 30, 0, 0.2], [330, 40, 0, 1.2], [334, 34, 0.58, 0.6]]) bale(M(px, py)[0], h, M(px, py)[1], a);
  const [ax, az] = M(340, 80);
  boite(2.3, 0.55, 0.7, A.bois("#5c3f27", { nb: 3 })).position.set(ax, 0.28, az);
  const eau = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.02, 0.52), A.uni("#5fb3bd"));
  eau.position.set(ax, 0.56, az);
  groupe.add(eau);

  // Le chantier : là où le plan a son grand muret. Une maison neuve monte : ses fondations, sa charpente, ses échafaudages, son bois empilé.
  const pierres = K.briques("#b0a18c");
  const fond = P.MURETS.find((x) => x.nom === "ruine");
  const pts = C(fond.points);
  for (let i = 1; i < pts.length; i += 1) entre(pts[i - 1], pts[i], 0, fond.h, fond.e * S, pierres, groupe, m.encre, 0.015);
  const sol2 = C(P.RUINE);
  A.plancher(sol2, 0, 0.14, 0.78);
  for (let i = 0; i < pts.length; i += 1) {
    const [x, z] = pts[i];
    boite(0.24, 4.2, 0.24, A.bois("#c49a62", { nb: 2 })).position.set(x, fond.h + 2.1, z);
    if (i > 0) {
      entre(pts[i - 1], pts[i], fond.h + 4.1, 0.22, 0.2, A.bois("#c49a62", { nb: 2 }));
      entre(pts[i - 1], pts[i], fond.h + 1, 0.12, 0.1, A.bois("#c49a62", { nb: 2 }));
      const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (let k = 1; k < L / 2.2; k += 1) {
        const t = (k * 2.2) / L;
        boite(0.11, 4.1, 0.11, A.bois("#c49a62", { nb: 2 })).position.set(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, fond.h + 2.05, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t);
      }
    }
  }
  // Une première moitié de chevrons.
  const [cx, cz] = M(960, 570);
  for (const [px, py] of [[930, 497], [982, 547], [1047, 578], [980, 647], [937, 603]]) {
    const [x, z] = M(px, py);
    poutre([x, fond.h + 4.2, z], [cx, fond.h + 7, cz], 0.17, 0.1, A.bois("#c49a62", { nb: 2 }));
  }
  // L'échafaudage sur le côté.
  const [ex, ez] = M(925, 480);
  for (const [dx, dz] of [[0, 0], [2.4, 2.2], [-1.2, 1.3], [1.2, 3.5]]) boite(0.13, 5.2, 0.13, m.clair).position.set(ex + dx, 2.6, ez + dz);
  entre([ex - 1.2, ez + 1.3], [ex + 1.2, ez + 3.5], 2.7, 0.08, 0.7, m.plancher);
  entre([ex, ez], [ex + 2.4, ez + 2.2], 2.7, 0.08, 0.7, m.plancher);
  echelle(ex - 1.6, ez + 1.9, 0, 3.4, 0.7, 0.7);
  // Le bois empilé.
  const [lx, lz] = M(900, 470);
  const clair = A.bois("#c49a62", { nb: 2 });
  for (let e = 0; e < 4; e += 1) for (let k = 0; k < 4 - e; k += 1) {
    const b = boite(3.6, 0.13, 0.26, clair, groupe, m.encre, 0.008);
    b.position.set(lx, 0.09 + e * 0.14, lz + k * 0.3 + e * 0.15);
    b.rotation.y = 0.05 * ((k * 3) % 3 - 1);
  }

  // La potence, sur sa petite estrade à l'écart, avec ses marches.
  const hp = P.POTENCE.h;
  A.plancher(C(P.POTENCE.poly), hp - 0.14, hp);
  const pc = C(P.POTENCE.poly);
  for (const [x, z] of pc) boite(0.26, hp, 0.26, m.clair).position.set(x, hp / 2, z);
  for (let i = 0; i < 4; i += 1) {
    const a = pc[i], b = pc[(i + 1) % 4];
    entre(a, b, 0.1, hp - 0.2, 0.06, A.bois("#6a4331", { debout: true, nb: 9 }));
    entre(a, b, hp, 0.1, 0.1, m.clair);
    if (i === 2) continue;
    A.garde(a, b, hp, { h: 0.95, style: "plat", pas: 1.2 });
  }
  A.marches(P.POTENCE.marches.map((s) => ({ poly: C(s.poly), h: s.h })), 0);
  const [px, pz] = M(915, 199);
  for (const a of [-1.8, 1.8]) boite(0.26, 3.6, 0.26, m.clair).position.set(px + a, hp + 1.8, pz);
  boite(4.4, 0.26, 0.26, m.clair).position.set(px, hp + 3.6, pz);
  for (const s of [-1, 1]) poutre([px + s * 1.8, hp + 2.8, pz], [px + s * 0.95, hp + 3.55, pz], 0.14, 0.1, m.clair);
  // Une planche peinte : la justice du Kafmonde ne pend personne, elle amuse.
  A.panneau([px - 0.9, pz], [px + 0.9, pz], hp + 2.8, hp + 3.42, "JUSTICE", { fond: "#e4d6b4", taille: 0.62 });

  // Les estrades du fond de la rue du sud : un quai de chargement, avec ses caisses.
  for (const e of P.ESTRADES) {
    A.plancher(C(e.poly), 0, e.h, 0);
    for (const [x, z] of C(e.poly)) boite(0.3, e.h + 0.02, 0.3, pierre).position.set(x, e.h / 2, z);
    const [cx2, cz2] = M(e.poly[0][0] + 12, e.poly[0][1] + 15);
    A.caisse(cx2, e.h, cz2, 0.9, 0.2);
    A.caisse(cx2 + 1.1, e.h, cz2 + 0.3, 0.7, 0.5);
    if (e.h > 0.5) A.tonneau(cx2 + 2.2, e.h, cz2 - 0.3);
  }
  // La plateforme du docteur, et son chargement.
  A.plancher(C(P.PLATEFORME.poly), 0.02, P.PLATEFORME.h, 0);
  for (const [x, z] of C(P.PLATEFORME.poly)) boite(0.34, 0.34, 0.34, pierre).position.set(x, 0.17, z);
  for (const [px2, py2, s, a] of [[165, 560, 1, 0.1], [156, 562, 0.8, 0.4], [168, 572, 0.9, 0.2]]) A.caisse(M(px2, py2)[0], P.PLATEFORME.h, M(px2, py2)[1], s, a);

  // Les chariots : le plateau, les ridelles, les roues rouges et leurs rayons, le timon.
  const planche = A.bois("#a0733f", { nb: 4 });
  const rouge = A.uni("#b0432e");
  const roue = (parent, x, z, r) => {
    const g = new THREE.Group();
    g.position.set(x, r, z);
    parent.add(g);
    const j = new THREE.Mesh(new THREE.TorusGeometry(r - 0.03, 0.045, 6, 22), rouge);
    j.castShadow = true;
    g.add(j);
    const moyeu = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 10), rouge);
    moyeu.rotation.x = Math.PI / 2;
    g.add(moyeu);
    for (let k = 0; k < 6; k += 1) {
      const a = (k / 6) * Math.PI;
      const s = boite(0.035, 2 * r - 0.08, 0.035, rouge, g, null);
      s.rotation.z = a;
    }
  };
  for (const c of P.CHARIOTS) {
    const g = new THREE.Group();
    const [x, z] = M(c.x, c.y);
    g.position.set(x, 0, z);
    g.rotation.y = -c.a;
    groupe.add(g);
    boite(3.2, 0.14, 1.4, planche, g).position.y = 0.92;
    for (const s of [-1, 1]) {
      boite(3.2, 0.42, 0.06, planche, g).position.set(0, 1.2, s * 0.7);
      boite(0.06, 0.42, 1.4, planche, g).position.set(s * 1.6, 1.2, 0);
      for (const t of [-1.2, 1.2]) boite(0.07, 0.62, 0.08, m.clair, g, null).position.set(t, 1.1, s * 0.72);
    }
    for (const dx of [-1.05, 1.05]) {
      const e = boite(0.1, 0.1, 1.8, m.sombre, g, null);
      e.position.set(dx, dx > 0 ? 0.55 : 0.68, 0);
      for (const s of [-1, 1]) roue(g, dx, s * 0.9, dx > 0 ? 0.55 : 0.68);
    }
    poutre([1.6, 0.6, 0], [3.5, 0.34, 0], 0.08, 0.08, m.sombre, g);
    // Son chargement.
    A.caisse(-0.7, 1, 0.1, 0.8, 0.2, g);
    A.tonneau(0.5, 1, -0.2, g);
  }

  // Les barres d'attache, et un abreuvoir à côté de chacune.
  for (const b of P.BARRES) {
    const [a, c] = C(b.points);
    for (const p of [a, c]) A.boite(0.16, 1.1, 0.16, m.clair).position.set(p[0], 0.55, p[1]);
    entre(a, c, 0.98, 0.11, 0.1, m.clair);
    const ux = c[0] - a[0], uz = c[1] - a[1], L = Math.hypot(ux, uz);
    const [tx, tz] = [c[0] + (ux / L) * 1.3, c[1] + (uz / L) * 1.3];
    const bac = boite(1.5, 0.5, 0.6, A.bois("#5c3f27", { nb: 3 }));
    bac.position.set(tx, 0.25, tz);
    bac.rotation.y = -Math.atan2(uz, ux);
    const ee = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.02, 0.44), A.uni("#5fb3bd"));
    ee.position.set(tx, 0.51, tz);
    ee.rotation.y = -Math.atan2(uz, ux);
    groupe.add(ee);
  }

  // Les poteaux du télégraphe de la grande rue, et ceux qui suivent la voie, reliés par leurs fils.
  const fils = [];
  const poteauTelegraphe = (x, z, a) => {
    const g = new THREE.Group();
    const y0 = R.hauteur(x, z);
    g.position.set(x, y0, z);
    g.rotation.y = a;
    groupe.add(g);
    const h = P.HAUT_POTEAU;
    const f = new THREE.Mesh(POTEAU_GEO, m.clair);
    f.position.y = h / 2;
    f.castShadow = true;
    K.encrer(f, m.encre, 0.018);
    g.add(f);
    for (const [y, l] of [[h - 0.5, 2.1], [h - 1.1, 1.6]]) {
      boite(l, 0.14, 0.14, m.clair, g, m.encre, 0.01).position.y = y;
      for (const s of [-1, 1]) {
        poutre([0, y - 0.65, 0], [s * l * 0.33, y - 0.05, 0], 0.05, 0.05, fer, g, null);
        for (const d of [0.47, 0.9]) {
          if (d * l / 2 < 0.2) continue;
          const iso = new THREE.Mesh(ISOLATEUR, A.uni("#6fa39a"));
          iso.position.set((s * d * l) / 2, y + 0.14, 0);
          g.add(iso);
        }
      }
    }
    const o2 = (dx, y) => new THREE.Vector3(x + Math.cos(a) * dx, y0 + y, z - Math.sin(a) * dx);
    return [-0.94, 0.94].map((d) => o2(d, h - 0.3)).concat([-0.72, 0.72].map((d) => o2(d, h - 0.9)));
  };
  const relie = (ancres) => {
    for (let i = 1; i < ancres.length; i += 1) {
      for (let k = 0; k < ancres[i].length; k += 1) {
        const a = ancres[i - 1][k], b = ancres[i][k];
        const n = 8, L = a.distanceTo(b);
        for (let s = 0; s < n; s += 1) {
          const pt = (t) => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - (1 - (2 * t - 1) ** 2) * L * 0.018);
          fils.push(pt(s / n), pt((s + 1) / n));
        }
      }
    }
  };
  // Dans la grande rue : du haut de chaque rangée vers l'autre, dans l'ordre où elles vont.
  const rue = P.POTEAUX.map((p) => {
    const [x, z] = M(p.x, p.y);
    return poteauTelegraphe(x, z, 0);
  });
  relie(rue);
  // Le long de la voie.
  const courbe = courbeDeLaVoie();
  const lignes = [];
  const n = Math.round(courbe.getLength() / 42);
  for (let i = 1; i < n; i += 1) {
    const u = i / n;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    const x = p.x - v.z * 5.5, z = p.z + v.x * 5.5;
    lignes.push(poteauTelegraphe(x, z, Math.atan2(v.x, v.z) + Math.PI / 2));
  }
  let tronçon = [];
  for (const a of lignes) {
    if (a) tronçon.push(a);
    else { relie(tronçon); tronçon = []; }
  }
  relie(tronçon);
  const lignesFils = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(fils), new THREE.LineBasicMaterial({ color: "#2b1d16", transparent: true, opacity: 0.6 }));
  lignesFils.userData.vivant = true;

  K.fusionner(groupe);
  groupe.add(lignesFils);
  return groupe;
}
const POTEAU_GEO = new THREE.CylinderGeometry(0.1, 0.13, P.HAUT_POTEAU, 7);
{
  const uv = POTEAU_GEO.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 0.7, uv.getY(i) * P.HAUT_POTEAU);
}
const ISOLATEUR = new THREE.CylinderGeometry(0.035, 0.05, 0.12, 6);

export function decor(scene, qualite) {
  const courbe = courbeDeLaVoie();
  const sol = terrain(qualite);
  scene.add(sol, K.fusionner(voie(courbe)), equipements());
  const libre = P.libreDe();
  scene.add(bazar());
  const plantes = flore(libre, qualite);
  const cailloux = pierres(libre, qualite);
  scene.add(plantes.inst, cailloux);
  const majFlore = plantes.maj;
  plantes.maj = (t, corps) => { majFlore(t, corps); if (corps) cailloux.userData.maj(corps); };
  const loin = environs();
  scene.add(loin.groupe);
  return { courbe, rotor: loin.rotor, plantes, sol };
}
