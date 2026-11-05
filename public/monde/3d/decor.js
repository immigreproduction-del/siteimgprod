/* Armadillo en 3D — tout ce qui n'est pas un bâtiment : le sol et ses routes, la voie ferrée, le télégraphe, le château d'eau, les corrals, la forge, le chantier,
   les chariots ; et autour de la ville, le désert de Cholla Springs : saguaros, sauge, rochers, mesas. Ce qui revient souvent est instancié : un seul appel de dessin pour des centaines d'objets. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { atelier } from "./pieces.js";

const { versMonde: M, ECHELLE: S, LARGEUR, HAUTEUR } = P;
const C = (poly) => poly.map(([x, y]) => M(x, y));
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- le sol
// Les routes, prolongées au-delà du plan pour qu'elles viennent de quelque part.
const prolonge = (p) => {
  const [a, b] = [p[0], p[1]], [y, z] = [p.at(-2), p.at(-1)];
  const out = [...p];
  const bord = ([x, yy]) => x <= 0 || yy <= 0 || x >= LARGEUR || yy >= HAUTEUR;
  if (bord(a)) out.unshift([a[0] + (a[0] - b[0]) * 12, a[1] + (a[1] - b[1]) * 12]);
  if (bord(z)) out.push([z[0] + (z[0] - y[0]) * 12, z[1] + (z[1] - y[1]) * 12]);
  return out;
};
function dessineRoutes(t) {
  t.lineCap = t.lineJoin = "round";
  const trace = (p) => { t.beginPath(); p.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y))); t.stroke(); };
  for (const ch of P.CHEMINS) {
    const p = prolonge(ch.p);
    t.strokeStyle = "rgba(190, 128, 82, 0.5)";
    t.lineWidth = ch.l + 8;
    trace(p);
    t.strokeStyle = "#c58c5d";
    t.lineWidth = ch.l;
    trace(p);
    t.strokeStyle = "rgba(216, 164, 112, 0.5)";
    t.lineWidth = ch.l * 0.45;
    trace(p);
  }
}
function sol() {
  const g = new THREE.Group();
  const fond = new THREE.PlaneGeometry(2600, 2600);
  fond.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 2600; });
  const sable = new THREE.Mesh(fond, K.sable());
  sable.rotation.x = -Math.PI / 2;
  sable.receiveShadow = true;
  g.add(sable);

  // Au loin : une grande toile peu précise. Les taches de sauge, les routes, les zones plus sombres.
  const large = document.createElement("canvas");
  large.width = large.height = 2048;
  const COTE = 1000; // mètres
  const l = large.getContext("2d");
  const r = hasard(1711);
  for (let i = 0; i < 520; i += 1) {
    const teinte = r();
    l.fillStyle = teinte < 0.45 ? "rgba(170, 160, 96, 0.28)" : teinte < 0.8 ? "rgba(205, 130, 80, 0.2)" : "rgba(255, 224, 164, 0.24)";
    l.beginPath();
    l.ellipse(r() * 2048, r() * 2048, 8 + r() * 80, 6 + r() * 40, r() * 3, 0, Math.PI * 2);
    l.fill();
  }
  l.save();
  const k1 = 2048 / COTE * S;
  l.translate(1024, 1024);
  l.scale(k1, k1);
  l.translate(-LARGEUR / 2, -HAUTEUR / 2);
  dessineRoutes(l);
  l.restore();
  const texLarge = new THREE.CanvasTexture(large);
  texLarge.colorSpace = THREE.SRGBColorSpace;
  texLarge.anisotropy = 8;
  const dessous = new THREE.Mesh(new THREE.PlaneGeometry(COTE, COTE), K.toon("#ffffff", { map: texLarge, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
  dessous.rotation.x = -Math.PI / 2;
  dessous.position.y = 0.012;
  dessous.receiveShadow = true;
  dessous.renderOrder = -2;
  g.add(dessous);

  // Dans la ville : une toile fine, où l'on voit les ornières, les traces de sabots et les cailloux.
  const k = 3;
  const marge = 40; // pixels du plan en plus de chaque côté
  const c = document.createElement("canvas");
  c.width = (LARGEUR + 2 * marge) * k;
  c.height = (HAUTEUR + 2 * marge) * k;
  const t = c.getContext("2d");
  t.scale(k, k);
  t.translate(marge, marge);
  t.fillStyle = "rgba(169, 173, 107, 0.65)";
  for (const h of P.HERBES) {
    t.beginPath();
    t.ellipse(h.x, h.y, h.rx, h.ry, 0, 0, Math.PI * 2);
    t.fill();
  }
  dessineRoutes(t);
  // Les ornières.
  t.strokeStyle = "rgba(92, 60, 40, 0.34)";
  t.lineWidth = 1.2;
  for (const [a, b] of [[[190, 340], [840, 348]], [[190, 352], [840, 360]], [[190, 382], [840, 376]], [[190, 394], [840, 388]], [[205, 300], [212, 430]], [[220, 300], [226, 430]]]) {
    t.beginPath();
    t.moveTo(...a);
    t.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 6, ...b);
    t.stroke();
  }
  // Les traces de sabots et de bottes, les cailloux, le long des routes.
  const q = hasard(77);
  for (const ch of P.CHEMINS) {
    for (let i = 1; i < ch.p.length; i += 1) {
      const [a, b] = [ch.p[i - 1], ch.p[i]];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let n = 0; n < len * 1.6; n += 1) {
        const u = q(), d = (q() - 0.5) * ch.l;
        const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
        const x = a[0] + (b[0] - a[0]) * u + nx * d, y = a[1] + (b[1] - a[1]) * u + ny * d;
        const s = q();
        if (s < 0.5) {
          t.fillStyle = "rgba(112, 72, 46, 0.3)";
          t.beginPath();
          t.ellipse(x, y, 0.6, 0.45, q() * 3, 0, Math.PI * 2);
          t.fill();
        } else if (s < 0.8) {
          t.fillStyle = "rgba(240, 200, 150, 0.25)";
          t.fillRect(x, y, 1.2 + q() * 2, 0.4);
        } else {
          t.fillStyle = "rgba(70, 48, 40, 0.65)";
          t.fillRect(x, y, 0.5, 0.5);
        }
      }
    }
  }
  // L'ombre douce au pied des trottoirs.
  t.fillStyle = "rgba(112, 72, 46, 0.14)";
  for (const b of P.BATIMENTS) {
    if (!b.porche) continue;
    t.beginPath();
    b.porche.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)));
    t.closePath();
    t.lineWidth = 6;
    t.strokeStyle = "rgba(112, 72, 46, 0.16)";
    t.stroke();
  }
  // Le ballast de la voie, là où la toile l'attrape.
  t.strokeStyle = "#8b857a";
  t.lineWidth = 30;
  t.beginPath();
  P.RAILS.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)));
  t.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const dessus = new THREE.Mesh(new THREE.PlaneGeometry((LARGEUR + 2 * marge) * S, (HAUTEUR + 2 * marge) * S), K.toon("#ffffff", { map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  dessus.rotation.x = -Math.PI / 2;
  dessus.position.y = 0.02;
  dessus.receiveShadow = true;
  dessus.renderOrder = -1;
  g.add(dessus);
  return g;
}

// ---------------------------------------------------------------------------------------- la voie ferrée
const courbeDeLaVoie = () => {
  const [dx, dy] = [P.RAILS[0][0] - P.RAILS[1][0], P.RAILS[0][1] - P.RAILS[1][1]];
  const [ex, ey] = [P.RAILS.at(-1)[0] - P.RAILS.at(-2)[0], P.RAILS.at(-1)[1] - P.RAILS.at(-2)[1]];
  const trace = [[P.RAILS[0][0] + dx * 14, P.RAILS[0][1] + dy * 14], ...P.RAILS, [P.RAILS.at(-1)[0] + ex * 12, P.RAILS.at(-1)[1] + ey * 12]];
  return new THREE.CatmullRomCurve3(trace.map(([x, y]) => { const [wx, wz] = M(x, y); return new THREE.Vector3(wx, 0.1, wz); }));
};
function voie(courbe) {
  const g = new THREE.Group();
  const longueur = courbe.getLength();
  const n = Math.round(longueur / 0.75);
  const bois = K.toon("#6b4e38"), acier = K.toon("#4a4a50");
  const traverse = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.14, 0.26), bois, n);
  const o = new THREE.Object3D();
  const r = hasard(99);
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    o.position.set(p.x, 0.22, p.z);
    o.rotation.y = Math.atan2(v.x, v.z) + (r() - 0.5) * 0.03;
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
  const nn = 400;
  const profil = [[-2.5, 0.01, 0], [-1.6, 0.2, 1.4], [1.6, 0.2, 4.6], [2.5, 0.01, 6]];
  for (let i = 0; i <= nn; i += 1) {
    const u = i / nn;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    for (const [d, y, uu] of profil) {
      pts.push(p.x + v.z * d, y, p.z - v.x * d);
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
  const ballast = new THREE.Mesh(geo, K.toon("#ffffff", { map: texBallast, side: THREE.DoubleSide }));
  ballast.receiveShadow = true;
  g.add(ballast);
  // Les rails.
  for (const cote of [-0.72, 0.72]) {
    const rail = [];
    const m = 300;
    for (let i = 0; i <= m; i += 1) {
      const u = i / m;
      const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
      rail.push(new THREE.Vector3(p.x + v.z * cote, 0.35, p.z - v.x * cote));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 300, 0.055, 5), acier);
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
      poutre([x + dx * 1.25, pied, z + dz * 1.25], [x + dx, haut, z + dz], 0.3, 0.3, m.clair);
      boite(0.55, 0.28, 0.55, pierre).position.set(x + dx * 1.25, pied + 0.14, z + dz * 1.25);
    }
    for (let k = 0; k < 4; k += 1) {
      const [ax, az] = coins[k], [bx, bz] = coins[(k + 1) % 4];
      const f = (d, t) => d * (1.25 - 0.25 * t);
      for (const [t0, t1] of [[0.05, 0.5], [0.5, 0.95]]) {
        const y0 = pied + hPied * t0, y1 = pied + hPied * t1;
        poutre([x + f(ax, t0), y0, z + f(az, t0)], [x + f(bx, t1), y1, z + f(bz, t1)], 0.13, 0.08, m.clair);
        poutre([x + f(bx, t0), y0, z + f(bz, t0)], [x + f(ax, t1), y1, z + f(az, t1)], 0.13, 0.08, m.clair);
        poutre([x + f(ax, t1), y1, z + f(az, t1)], [x + f(bx, t1), y1, z + f(bz, t1)], 0.15, 0.1, m.clair);
      }
    }
    // Le plancher sous la cuve, la cuve, les cercles.
    const plancher = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.35, r + 0.35, 0.14, 16), m.plancher);
    plancher.position.set(x, haut + 0.07, z);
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
      poutre([x - r, haut + hCuve * 0.35, z], [x - r - 1.6, haut - 0.4, z], 0.22, 0.22, m.clair);
      boite(0.26, 0.5, 0.26, fer).position.set(x - r - 1.6, haut - 0.65, z);
      entre([x - r, z + 0.3], [x - r - 1.3, z + 0.3], haut + hCuve * 0.6, 0.04, 0.04, fer, groupe, null);
    }
  };
  reservoir(P.CHATEAU, 3.6, 3.6, "#9b6a3a", true);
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
    g.position.set(x, 0, z);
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
    const o2 = (dx, y) => new THREE.Vector3(x + Math.cos(a) * dx, y, z - Math.sin(a) * dx);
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
  const n = 26;
  for (let i = 1; i < n; i += 1) {
    const u = i / n;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    const x = p.x - v.z * 5.5, z = p.z + v.x * 5.5;
    if (x > M(83, 0)[0] - 3 && z > M(0, 196)[1] && z < M(0, 420)[1]) { lignes.push(null); continue; }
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

// ---------------------------------------------------------------------------------------- la nature
function instances(geo, matiere, liste, poser, { ombre = false, encre = null, e = 0.02 } = {}) {
  const inst = new THREE.InstancedMesh(geo, matiere, liste.length);
  const o = new THREE.Object3D();
  liste.forEach((p, i) => {
    poser(p, o);
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
  });
  inst.castShadow = ombre;
  inst.receiveShadow = false;
  // Les instances sont partout : on ne perd pas de temps à les tester une à une, ni le lot entier.
  inst.frustumCulled = false;
  const g = new THREE.Group();
  g.add(inst);
  if (encre) K.encrerInstances(inst, encre, e).frustumCulled = false;
  return g;
}

// Un saguaro : un tronc et ses bras, côtelés d'un trait de plus sombre. Un seul mètre de haut : l'instance le met à sa taille.
function geoSaguaro(variante) {
  const parts = [];
  const tronc = new THREE.CylinderGeometry(0.075, 0.09, 1, 7, 1);
  tronc.translate(0, 0.5, 0);
  parts.push(tronc);
  const dome = new THREE.SphereGeometry(0.075, 7, 2, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.translate(0, 1, 0);
  parts.push(dome);
  const bras = (s, y, haut, loin) => {
    const courbe = new THREE.CatmullRomCurve3([new THREE.Vector3(0, y, 0), new THREE.Vector3(s * loin * 0.7, y - 0.01, 0), new THREE.Vector3(s * loin, y + 0.06, 0), new THREE.Vector3(s * loin, y + haut, 0)]);
    parts.push(new THREE.TubeGeometry(courbe, 5, 0.052, 5));
    const bout = new THREE.SphereGeometry(0.052, 5, 2, 0, Math.PI * 2, 0, Math.PI / 2);
    bout.translate(s * loin, y + haut, 0);
    parts.push(bout);
  };
  if (variante >= 1) bras(1, 0.42, 0.28, 0.2);
  if (variante >= 1) bras(-1, 0.56, 0.2, 0.17);
  if (variante >= 2) bras(1, 0.66, 0.16, 0.14);
  const total = parts.reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count), 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let ici = 0;
  for (const g0 of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.set(g.attributes.position.array, ici * 3);
    nor.set(g.attributes.normal.array, ici * 3);
    uv.set(g.attributes.uv.array, ici * 2);
    ici += g.attributes.position.count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

function nature() {
  const g = new THREE.Group();
  g.name = "nature";
  const N = P.plantes();
  const encre = K.encre();
  const RAYON_ENCRE = 150;
  const parDistance = (liste, poser, matiere, geo, o = {}) => {
    const pres = liste.filter((p) => Math.hypot(p.x, p.z) < RAYON_ENCRE), loin = liste.filter((p) => Math.hypot(p.x, p.z) >= RAYON_ENCRE);
    if (pres.length) g.add(instances(geo, matiere, pres, poser, { ...o, encre }));
    if (loin.length) g.add(instances(geo, matiere, loin, poser, { ...o, encre: null }));
  };

  // Les saguaros : le vert du dessin, avec ses côtes.
  const cotes = K.peinture(128, 64, (t, w, h) => {
    t.fillStyle = "#5e8d52";
    t.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 14) {
      t.fillStyle = "#3f6b3e";
      t.fillRect(x, 0, 3, h);
      t.fillStyle = "#7eaa66";
      t.fillRect(x + 4, 0, 3, h);
    }
  });
  cotes.wrapS = cotes.wrapT = THREE.RepeatWrapping;
  const matCactus = K.toon("#ffffff", { map: cotes });
  for (let v = 0; v < 3; v += 1) {
    const liste = N.saguaros.filter((s) => s.v === v);
    if (!liste.length) continue;
    parDistance(liste, (s, o) => {
      o.position.set(s.x, -0.05, s.z);
      o.rotation.y = s.a;
      o.scale.setScalar(s.h);
    }, matCactus, geoSaguaro(v), { ombre: true, e: 0.011 });
  }

  // La sauge : deux boules vert-gris qui se chevauchent.
  const boule1 = new THREE.IcosahedronGeometry(0.55, 1);
  const boule2 = new THREE.IcosahedronGeometry(0.42, 0);
  boule2.translate(0.42, -0.08, 0.2);
  const pb = new Float32Array([...boule1.attributes.position.array, ...boule2.attributes.position.array]);
  const geoB = new THREE.BufferGeometry();
  geoB.setAttribute("position", new THREE.BufferAttribute(pb, 3));
  geoB.computeVertexNormals();
  geoB.setAttribute("uv", new THREE.BufferAttribute(new Float32Array((pb.length / 3) * 2), 2));
  const couleursB = ["#8ea070", "#a2ad7a", "#74905f"];
  couleursB.forEach((cc, v) => {
    const liste = N.buissons.filter((b) => b.v === v);
    parDistance(liste, (b, o) => {
      o.position.set(b.x, b.s * 0.28, b.z);
      o.rotation.set(0, b.a, 0);
      o.scale.set(b.s, b.s * 0.72, b.s);
    }, K.toon(cc), geoB, { ombre: false, e: 0.035 });
  });

  // Les touffes d'herbe sèche : deux plans croisés, un dessin à l'encre.
  const texHerbe = K.peinture(128, 128, (t, w, h) => {
    t.clearRect(0, 0, w, h);
    const r = hasard(55);
    t.lineCap = "round";
    for (let i = 0; i < 26; i += 1) {
      const x0 = w / 2 + (r() - 0.5) * 44, x1 = x0 + (r() - 0.5) * 80, y1 = h * (0.08 + r() * 0.45);
      t.strokeStyle = "#241610";
      t.lineWidth = 5.5;
      t.beginPath();
      t.moveTo(x0, h);
      t.quadraticCurveTo(x0, (h + y1) / 2, x1, y1);
      t.stroke();
      t.strokeStyle = r() > 0.5 ? "#e0c060" : "#c9a648";
      t.lineWidth = 3;
      t.beginPath();
      t.moveTo(x0, h);
      t.quadraticCurveTo(x0, (h + y1) / 2, x1, y1);
      t.stroke();
    }
  });
  const matHerbe = K.toon("#ffffff", { map: texHerbe, alphaTest: 0.5, side: THREE.DoubleSide });
  const p1 = new THREE.PlaneGeometry(1, 1);
  p1.translate(0, 0.5, 0);
  const p2 = p1.clone();
  p2.rotateY(Math.PI / 2);
  const posH = new Float32Array([...p1.toNonIndexed().attributes.position.array, ...p2.toNonIndexed().attributes.position.array]);
  const uvH = new Float32Array([...p1.toNonIndexed().attributes.uv.array, ...p2.toNonIndexed().attributes.uv.array]);
  const geoH = new THREE.BufferGeometry();
  geoH.setAttribute("position", new THREE.BufferAttribute(posH, 3));
  geoH.setAttribute("uv", new THREE.BufferAttribute(uvH, 2));
  const norH = new Float32Array(posH.length);
  for (let i = 1; i < norH.length; i += 3) norH[i] = 1;
  geoH.setAttribute("normal", new THREE.BufferAttribute(norH, 3));
  g.add(instances(geoH, matHerbe, N.touffes, (t, o) => {
    o.position.set(t.x, 0, t.z);
    o.rotation.y = t.a;
    o.scale.set(t.s, t.s * 0.8, t.s);
  }));

  // Les rochers : violets et bruns, posés à plat.
  const geoR = new THREE.DodecahedronGeometry(1, 0);
  const couleursR = ["#8a6a6e", "#9c7360", "#76586a"];
  couleursR.forEach((cc, v) => {
    const liste = N.rochers.filter((b) => b.v === v);
    parDistance(liste, (b, o) => {
      o.position.set(b.x, b.s * 0.28, b.z);
      o.rotation.set(b.a * 0.2, b.a, b.a * 0.13);
      o.scale.set(b.s, b.s * 0.62, b.s * 0.82);
    }, K.toon(cc, { flatShading: true }), geoR, { ombre: true, e: 0.03 });
  });
  return g;
}

// ---------------------------------------------------------------------------------------- les mesas
function textureStrates() {
  return K.peinture(64, 512, (t, w, h) => {
    const r = hasard(808);
    let y = 0;
    const tons = ["#c9694c", "#d98a64", "#b65a45", "#e0a078", "#a64e40", "#d17a58", "#efb88c"];
    while (y < h) {
      const e = 12 + r() * 46;
      t.fillStyle = tons[Math.floor(r() * tons.length)];
      t.fillRect(0, y, w, e);
      t.fillStyle = "rgba(60, 26, 20, 0.35)";
      t.fillRect(0, y + e - 3, w, 3);
      y += e;
    }
  });
}
function mesa(cx, cz, rayon, haut, graine, matiere) {
  const r = hasard(graine);
  const n = 11 + Math.floor(r() * 5);
  const bruit = Array.from({ length: n }, () => 0.72 + r() * 0.5);
  const anneaux = [[1.35, 0], [1.12, 0.18], [0.92, 0.4], [0.86, 0.72], [0.66, 0.74], [0.6, 1]];
  const pos = [], uv = [];
  const point = (i, a) => {
    const t = (i / n) * Math.PI * 2;
    const b = bruit[i % n] * a[0] * rayon;
    return [cx + Math.cos(t) * b * (1 + 0.2 * Math.sin(graine)), a[1] * haut, cz + Math.sin(t) * b];
  };
  for (let k = 1; k < anneaux.length; k += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = point(i, anneaux[k - 1]), b = point(i + 1, anneaux[k - 1]), c = point(i + 1, anneaux[k]), d = point(i, anneaux[k]);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
      const v0 = anneaux[k - 1][1], v1 = anneaux[k][1], u0 = i * 0.5, u1 = (i + 1) * 0.5;
      uv.push(u0, v0, u1, v1, u1, v0, u0, v0, u0, v1, u1, v1);
    }
  }
  const sommet = [cx, haut, cz];
  for (let i = 0; i < n; i += 1) {
    pos.push(...point(i + 1, anneaux.at(-1)), ...point(i, anneaux.at(-1)), ...sommet);
    uv.push(0, 1, 0.1, 1, 0.05, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, matiere);
  return { m, tete: Array.from({ length: n }, (_, i) => point(i, [0.5 + r() * 0.1, 1])) };
}
function mesas() {
  const g = new THREE.Group();
  g.name = "mesas";
  const tex = textureStrates();
  tex.wrapS = THREE.RepeatWrapping;
  const mat = K.toon("#ffffff", { map: tex, side: THREE.DoubleSide });
  const matLoin = K.toon("#ffffff", { map: tex, side: THREE.DoubleSide });
  const encre = K.encre();
  const r = hasard(2025);
  const tetes = [];
  // Les grandes, loin, tout autour ; une plus massive au nord, comme la montagne qu'on voit derrière la ville sur le vrai.
  const liste = [];
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2 + r() * 0.16;
    const d = 430 + r() * 300;
    liste.push([Math.cos(a) * d, Math.sin(a) * d, 45 + r() * 80, 30 + r() * 42]);
  }
  liste.push([-60, -520, 170, 95], [140, -560, 120, 72], [-380, -450, 110, 62], [520, 120, 120, 58], [-560, 100, 90, 52]);
  liste.forEach(([x, z, ry, h], i) => {
    const { m, tete } = mesa(x, z, ry, h, 31 + i * 17, i % 2 ? mat : matLoin);
    K.encrer(m, encre, 0.9);
    g.add(m);
    tetes.push(...tete);
  });
  // Les petites buttes, plus près, pour donner du relief au désert.
  for (let i = 0; i < 18; i += 1) {
    const a = r() * Math.PI * 2, d = 220 + r() * 170;
    const { m, tete } = mesa(Math.cos(a) * d, Math.sin(a) * d * 0.9, 14 + r() * 22, 7 + r() * 14, 400 + i * 13, mat);
    K.encrer(m, encre, 0.22);
    g.add(m);
    if (i % 2) tetes.push(...tete.slice(0, 3));
  }
  K.fusionner(g);
  // Les touffes d'arbres sur les têtes.
  const geoT = new THREE.IcosahedronGeometry(1, 1);
  const inst = instances(geoT, K.toon("#6f7a3e"), tetes, ([x, y, z], o) => {
    o.position.set(x, y + 1, z);
    o.rotation.y = x;
    const s = 3 + (Math.abs(x * z) % 5);
    o.scale.set(s, s * 0.7, s);
  }, { encre, e: 0.12 });
  g.add(inst);
  return g;
}

// ---------------------------------------------------------------------------------------- au loin : la chapelle de Coot, le moulin à vent, un corral perdu
function auLoin() {
  const groupe = new THREE.Group();
  groupe.name = "loin";
  const A = atelier(groupe, { texture: "clins", mur: "#a2432f", clair: "#e0cfa8", plancher: "#8b6239", sombre: "#54392a", toit: "#5e4a3e", base: "#7a3626", bois: "#54392a" });
  const { m, boite, entre, poutre } = A;
  // La chapelle, au sud-est, au milieu des saguaros.
  const [x, z] = [165, 92];
  const ctr = [[x - 4, z - 7], [x + 4, z - 7], [x + 4, z + 7], [x - 4, z + 7]];
  const vitraux = [];
  for (const i of [1, 3]) for (const u of [-4, 0, 4]) if (i === 1 || u) vitraux.push({ i, u, l: 1, y0: 1.8, y1: 4, type: "fenetre", style: "noire", arche: true });
  A.volume({ contour: ctr, h: 5, base: 0.4, ouvertures: vitraux });
  A.toit2p(x - 4, z - 7, x + 4, z + 7, "z", 5, 7.8, { d: 0.45 });
  // Le clocher, au bout de l'ouest.
  const [cx, cz] = [x - 4.5, z];
  const ctr2 = [[cx - 1.5, cz - 1.5], [cx + 1.5, cz - 1.5], [cx + 1.5, cz + 1.5], [cx - 1.5, cz + 1.5]];
  A.volume({ contour: ctr2, h: 8, base: 0.4, ouvertures: [{ i: 3, u: 0, l: 1.4, y0: 0.05, y1: 2.7, type: "porte", vantaux: 2, couleur: "#e0cfa8" }, { i: 3, u: 0, l: 0.9, y0: 5.8, y1: 7.3, type: "fenetre", style: "noire", arche: true }] });
  const y = 8;
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boite(0.22, 2, 0.22, m.clair).position.set(cx + dx * 1.3, y + 1, cz + dz * 1.3);
  const cloche = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 10), A.uni("#b08a3e"));
  cloche.position.set(cx, y + 1.1, cz);
  cloche.castShadow = true;
  groupe.add(cloche);
  const flèche = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3, 4), m.toit);
  flèche.position.set(cx, y + 3.5, cz);
  flèche.rotation.y = Math.PI / 4;
  flèche.castShadow = true;
  K.encrer(flèche, m.encre, 0.03);
  groupe.add(flèche);
  // Sa croix.
  boite(0.12, 1, 0.12, m.clair).position.set(cx, y + 5.4, cz);
  boite(0.6, 0.12, 0.12, m.clair).position.set(cx, y + 5.5, cz);
  // Le cimetière, à côté.
  for (let k = 0; k < 10; k += 1) {
    const c = boite(0.5, 0.75, 0.08, A.bois("#c49a62", { nb: 2 }), groupe, m.encre, 0.012);
    c.position.set(x + 8 + (k % 5) * 1.6, 0.36, z - 5 + Math.floor(k / 5) * 3 + (k % 2) * 0.2);
    c.rotation.y = Math.PI / 2 + (k % 3 - 1) * 0.06;
  }

  // Le moulin à vent, au nord-est de la ville, sur sa tour de bois : la roue tourne (voir vie.js).
  const [wx, wz] = [118, -60];
  const hTour = 10;
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    poutre([wx + dx * 1.6, 0, wz + dz * 1.6], [wx + dx * 0.4, hTour, wz + dz * 0.4], 0.16, 0.16, A.uni("#8a6a4a"));
    A.boite(0.45, 0.3, 0.45, A.uni("#8f8378"), groupe).position.set(wx + dx * 1.6, 0.14, wz + dz * 1.6);
  }
  for (const t of [0.25, 0.5, 0.75]) {
    const q = 1.6 - 1.2 * t, yy = hTour * t;
    for (const [[a1, b1], [a2, b2]] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) entre([wx + a1 * q, wz + b1 * q], [wx + a2 * q, wz + b2 * q], yy, 0.1, 0.08, A.uni("#8a6a4a"));
  }
  // La cuve du moulin, à son pied.
  const cuve = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 1, 14), A.bois("#8a6240", { debout: true, nb: 12 }));
  cuve.position.set(wx + 4, 0.5, wz + 1);
  cuve.castShadow = true;
  K.encrer(cuve, m.encre, 0.02);
  groupe.add(cuve);
  K.fusionner(groupe);

  // La roue du moulin reste à part, parce qu'elle tourne.
  const rotor = new THREE.Group();
  rotor.position.set(wx, hTour + 0.4, wz + 0.5);
  rotor.userData.vivant = true;
  const mPale = A.uni("#d9cdb0");
  for (let k = 0; k < 14; k += 1) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.2, 0.03), mPale);
    b.position.set(Math.cos((k / 14) * Math.PI * 2) * 1.2, Math.sin((k / 14) * Math.PI * 2) * 1.2, 0);
    b.rotation.z = (k / 14) * Math.PI * 2 - Math.PI / 2;
    b.rotation.y = 0.35;
    rotor.add(b);
  }
  groupe.add(rotor);
  const queue = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 2), A.uni("#a2432f"));
  queue.position.set(wx, hTour + 0.4, wz - 1.2);
  groupe.add(queue);
  return { groupe, rotor };
}

export function decor(scene) {
  const courbe = courbeDeLaVoie();
  scene.add(K.fusionner(sol()), K.fusionner(voie(courbe)), equipements(), nature(), mesas());
  const loin = auLoin();
  scene.add(loin.groupe);
  return { courbe, rotor: loin.rotor };
}
