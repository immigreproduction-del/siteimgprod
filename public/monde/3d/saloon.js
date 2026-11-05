/* Armadillo en 3D — le saloon, retapé d'après les mesures du vrai (les chiffres sont dans SALOON.m, plan.js). Tout est en mètres,
   dans le repère du saloon ; seul le groupe est posé sur la ville. Rien n'est découpé dans une image, et aucun fichier extérieur
   n'est chargé. Ce qui s'efface seul quand il cache le perso (le plancher du balcon, sa charpente et ses garde-corps) est à part. */
import * as THREE from "./vendor/three.module.min.js";
import { ORIGINE_SALOON, SALOON } from "./plan.js";
import * as K from "./kit.js";

const D = SALOON.m, PH = SALOON.hDeck, HB = SALOON.hBalcon;
const ROUGE = "#99482f", ROUGE_HAUT = "#a2533a", CLAIR = "#ad7f4e", PLANCHER = "#8b6239", SOMBRE = "#5c3f27", TOIT = "#5e4a3e", BASE = "#6d4a30";
const VITRE_NUIT = new THREE.Color("#ffc873"), VITRE_JOUR = new THREE.Color("#2b3b55");

// Un fût tourné à section carrée : un profil [hauteur, largeur], tourné sur quatre faces. C'est la forme des barreaux et des poteaux du vrai.
function tourne(profil) {
  const geo = new THREE.LatheGeometry(profil.map(([y, w]) => new THREE.Vector2(w * Math.SQRT1_2, y)), 4).toNonIndexed();
  geo.rotateY(Math.PI / 4);
  geo.computeVertexNormals();
  return geo;
}
const BARREAU = [[0, 0.001], [0, 0.085], [0.2, 0.085], [0.25, 0.045], [0.29, 0.035], [0.33, 0.075], [0.42, 0.085], [0.5, 0.07], [0.6, 0.05], [0.7, 0.03], [0.74, 0.025], [0.76, 0.07], [0.8, 0.07], [0.8, 0.001]];
const GROS_POTEAU = [[0, 0.001], [0, 0.18], [0.26, 0.18], [0.3, 0.12], [0.36, 0.15], [0.55, 0.16], [0.72, 0.13], [0.77, 0.15], [0.82, 0.21], [0.95, 0.27], [1.03, 0.28], [1.1, 0.28], [1.1, 0.001]];
// Le poteau du porche, tel quel, de la base à la tête.
const POTEAU_PORCHE = [[-0.05, 0.001], [-0.05, 0.27], [0.62, 0.27], [0.68, 0.22], [0.72, 0.17], [0.8, 0.15], [2.72, 0.12], [2.8, 0.15], [2.86, 0.2], [3.03, 0.21], [3.1, 0.24], [3.22, 0.24], [3.24, 0.29], [3.52, 0.29], [3.52, 0.001]];

export function saloon() {
  const groupe = new THREE.Group();
  groupe.name = "saloon";
  groupe.position.set(ORIGINE_SALOON.x, 0, ORIGINE_SALOON.z);
  const balcon = new THREE.Group();
  balcon.name = "saloon-balcon";
  groupe.add(balcon);

  // Ce qui s'efface avec le bâtiment et ce qui s'efface avec le balcon ont chacun leurs matières.
  const matieres = () => {
    const encre = K.encre();
    return {
      encre, mur: K.planches(ROUGE), murHaut: K.planches(ROUGE_HAUT), clair: K.planches(CLAIR, { nb: 2 }), sombre: K.planches(SOMBRE, { nb: 2 }), base: K.planches(BASE, { nb: 5 }),
      plancher: K.planches(PLANCHER, { nb: 5 }), toit: K.tuiles(TOIT), rampe: K.toon(CLAIR),
    };
  };
  const m = matieres(), mb = matieres();
  m.toit.side = THREE.DoubleSide;
  m.murHaut.side = THREE.DoubleSide;
  const noir = new THREE.MeshBasicMaterial({ color: "#150d08" });
  const vitre = new THREE.MeshBasicMaterial({ color: VITRE_JOUR.clone() });
  const lampe = new THREE.MeshBasicMaterial({ color: "#7a5a2c" });
  const porteBois = K.planches("#8f6236", { debout: true, nb: 6 });
  const lueurs = [];

  // ---------------------------------------------------------------- petits outils
  const boite = (w, h, d, matiere, parent, encreM = m.encre, e = 0.018) => {
    const b = new THREE.Mesh(K.uvMetres(new THREE.BoxGeometry(w, h, d), w, h, d), matiere);
    b.castShadow = b.receiveShadow = true;
    if (encreM) K.encrer(b, encreM, e);
    parent.add(b);
    return b;
  };
  // Une boîte longue d'un point à un autre, à la hauteur y.
  const entre = (a, b, y, haut, epais, matiere, parent, encreM = m.encre, e = 0.015) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const p = boite(len, haut, epais, matiere, parent, encreM, e);
    p.position.set((a[0] + b[0]) / 2, y + haut / 2, (a[1] + b[1]) / 2);
    p.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    return p;
  };
  // Une poutre entre deux points de l'espace.
  const poutre = (a, b, haut, epais, matiere, parent, encreM = m.encre) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = new THREE.Vector3().subVectors(B, A), len = d.length();
    const p = boite(len, haut, epais, matiere, parent, encreM, 0.012);
    p.position.copy(A).addScaledVector(d, 0.5);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    return p;
  };
  // Un repère posé sur un mur : son +z sort du mur, son x le longe, son origine est au sol, au point donné.
  const normale = (i) => {
    const a = D.murs[i], b = D.murs[(i + 1) % D.murs.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz);
    return [dz / n, -dx / n];
  };
  const surMur = (x, z, i, parent = groupe) => {
    const [nx, nz] = normale(i);
    const r = new THREE.Group();
    r.position.set(x, 0, z);
    r.rotation.y = Math.atan2(nx, nz);
    parent.add(r);
    return r;
  };
  const planPeint = (largeur, hauteur, matiere, parent, y, z = 0.02, x = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), matiere);
    p.position.set(x, y, z);
    parent.add(p);
    return p;
  };
  // Un plancher : ses planches vont dans le sens dir (en radians), et partent donc du mur.
  const plancher = (poly, y0, y1, dir, matiere, parent, encreM) => {
    const forme = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(forme, { depth: y1 - y0, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv;
    const c = Math.cos(dir), s = Math.sin(dir);
    for (let i = 0; i < P.count; i += 1) {
      if (Math.abs(N.getY(i)) > 0.9) UV.setXY(i, P.getX(i) * c + P.getZ(i) * s, -P.getX(i) * s + P.getZ(i) * c);
    }
    const p = new THREE.Mesh(geo, matiere);
    p.position.y = y0;
    p.castShadow = p.receiveShadow = true;
    if (encreM) K.encrer(p, encreM, 0.012);
    parent.add(p);
    return p;
  };
  // Le même objet, plusieurs fois : [x, y, z, échelle en hauteur, angle].
  const series = (geo, points, matiere, encreM, parent, e = 0.009) => {
    const inst = new THREE.InstancedMesh(geo, matiere, points.length);
    const o = new THREE.Object3D();
    points.forEach(([x, y, z, sy = 1, a = 0], i) => {
      o.position.set(x, y, z);
      o.scale.set(1, sy, 1);
      o.rotation.y = a;
      o.updateMatrix();
      inst.setMatrixAt(i, o.matrix);
    });
    inst.castShadow = true;
    parent.add(inst);
    K.encrerInstances(inst, encreM, e);
    return inst;
  };
  const geoBarreau = tourne(BARREAU), geoPoteau = tourne(GROS_POTEAU), geoPommeau = tourne(GROS_POTEAU.map(([y, w]) => [y, w * 0.72]));
  // Une planche peinte, avec son texte.
  const panneauPeint = (a, b, y0, y1, texte, parent, mats) => {
    const larg = Math.hypot(b[0] - a[0], b[1] - a[1]), haut = y1 - y0;
    const fond = entre(a, b, y0, haut, 0.06, K.toon(CLAIR), parent, mats.encre, 0.012);
    const tex = K.peinture(1024, Math.round((1024 * haut) / larg), (g, l, h) => {
      g.fillStyle = "#e0cfa8";
      g.fillRect(0, 0, l, h);
      g.strokeStyle = K.ENCRE;
      g.lineWidth = 12;
      g.strokeRect(0, 0, l, h);
      g.fillStyle = "#3a2112";
      g.font = `700 ${Math.round(h * 0.52)}px ${K.POLICE}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(texte, l / 2, h / 2 + 4, l - 50);
    });
    for (const s of [1, -1]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(larg - 0.04, haut - 0.04), K.toon("#ffffff", { map: tex }));
      p.position.set(0, 0, s * 0.033);
      if (s < 0) p.rotation.y = Math.PI;
      fond.add(p);
    }
    return fond;
  };

  // ---------------------------------------------------------------- les murs, avec leurs vrais trous
  // Les trous de chaque mur, en largeur et en hauteur.
  const trous = D.murs.map(() => []);
  const P = D.portes;
  for (const [x, z, i] of D.fenetresRez) trous[i].push({ x, z, l: 0.76, y0: 1.5, y1: 2.82 });
  for (const [x, z, i] of D.fenetresEtage) trous[i].push({ x, z, l: 0.76, y0: 4.52, y1: 5.58 });
  for (const [x, z, i] of [D.fenetreLattes]) trous[i].push({ x, z, l: 0.76, y0: 4.5, y1: 5.56 });
  for (const [x, z, i] of [D.fenetreCondamnee]) trous[i].push({ x, z, l: 0.76, y0: 1.48, y1: 2.78 });
  for (const p of Object.values(P)) trous[p.i].push({ x: p.x, z: p.z, l: p.l, y0: p.y0, y1: p.y1 });
  // Un mur : le contour de a à b, de y0 à y1, avec les trous qui tombent dedans. Sa face extérieure est sur la ligne de a à b.
  const pan = (i, y0, y1, matiere) => {
    const a = D.murs[i], b = D.murs[(i + 1) % D.murs.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const repere = surMur((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, i);
    const forme = new THREE.Shape([new THREE.Vector2(-L / 2, y0), new THREE.Vector2(L / 2, y0), new THREE.Vector2(L / 2, y1), new THREE.Vector2(-L / 2, y1)]);
    for (const t of trous[i]) {
      if (t.y0 < y0 || t.y1 > y1) continue;
      // Le long du mur, le x du repère va de b vers a.
      const u = -(((t.x - a[0]) * dx + (t.z - a[1]) * dz) / L - L / 2);
      const h = new THREE.Path();
      h.moveTo(u - t.l / 2, t.y0);
      h.lineTo(u - t.l / 2, t.y1);
      h.lineTo(u + t.l / 2, t.y1);
      h.lineTo(u + t.l / 2, t.y0);
      h.closePath();
      forme.holes.push(h);
      // Derrière le trou, le noir de l'intérieur ou la vitre (voir plus bas).
    }
    const geo = new THREE.ExtrudeGeometry(forme, { depth: 0.14, bevelEnabled: false });
    const mur = new THREE.Mesh(geo, matiere);
    mur.position.z = -0.14;
    mur.castShadow = mur.receiveShadow = true;
    repere.add(mur);
  };
  D.murs.forEach((_, i) => {
    pan(i, 0, 3.45, m.mur);
    pan(i, 3.45, D.hHaut + 0.1, m.murHaut);
    const a = D.murs[i], b = D.murs[(i + 1) % D.murs.length], [nx, nz] = normale(i);
    // Le bas, la ceinture entre les deux niveaux, la frise du haut, posés sur le mur : ils dépassent un peu.
    const hors = (e) => [[a[0] + nx * e, a[1] + nz * e], [b[0] + nx * e, b[1] + nz * e]];
    const [a1, b1] = hors(0.02);
    if (i < 6 || i === 8) entre(a1, b1, -0.05, 0.92, 0.05, m.base, groupe, m.encre, 0.01);
    const [a2, b2] = hors(0.04);
    entre(a2, b2, D.hCeinture[0], D.hCeinture[1] - D.hCeinture[0], 0.09, m.clair, groupe);
    const [a3, b3] = hors(0.03);
    if (i !== 7) entre(a3, b3, 6.48, 0.2, 0.08, m.clair, groupe);
  });
  // Le dessus des ailes : la corniche qui dépasse, au ras du toit.
  for (const [a, b] of [[[-8.15, -11.3], [-1.95, -11.3]], [[-8.09, -11.3], [-8.09, 2.1]], [[5.2, -10.46], [11.8, -10.46]], [[11.76, -10.5], [11.76, 3.65]], [[5.2, 3.6], [11.8, 3.6]], [[-3.25, 6.86], [-2, 6.86]]]) {
    entre(a, b, 6.68, 0.1, 0.18, m.clair, groupe);
  }

  // ---------------------------------------------------------------- les poteaux plaqués, les couvre-joints, les planches de réparation
  for (const [x, z, w, y1] of D.pilastres) boite(w, y1 + 0.1, w, m.clair, groupe).position.set(x, (y1 - 0.1) / 2, z);
  for (const [x, z, y0, y1, sens] of D.couvreJoints) {
    const b = sens === "x" ? boite(0.2, y1 - y0, 0.09, m.clair, groupe) : boite(0.09, y1 - y0, 0.2, m.clair, groupe);
    b.position.set(x, (y0 + y1) / 2, z);
  }
  for (const [x1, z1, x2, z2, y0, y1] of D.liteaux) entre([x1, z1], [x2, z2], y0, y1 - y0, 0.05, m.murHaut, groupe, m.encre, 0.008);

  // ---------------------------------------------------------------- les fenêtres
  // Un cadre : deux montants, un seuil qui dépasse. Dans le trou, la vitre et ses croisillons.
  const cadre = (r, y0, y1, lieu) => {
    const w = 0.76, c = (y0 + y1) / 2;
    planPeint(w, y1 - y0, lieu, r, c, -0.1);
    for (const s of [-1, 1]) boite(0.06, y1 - y0 + 0.08, 0.25, m.clair, r).position.set(s * (w / 2 + 0.03), c, 0.02);
    boite(w + 0.2, 0.09, 0.3, m.clair, r).position.set(0, y0 - 0.045, 0.03);
    boite(w + 0.14, 0.08, 0.25, m.clair, r).position.set(0, y1 + 0.03, 0.02);
    return { w, c };
  };
  const croisillons = (r, w, y0, y1) => {
    const c = (y0 + y1) / 2;
    boite(0.04, y1 - y0, 0.03, m.sombre, r, null).position.set(0, c, -0.07);
    for (const dy of [-(y1 - y0) / 6, (y1 - y0) / 6]) boite(w, 0.04, 0.03, m.sombre, r, null).position.set(0, c + dy, -0.07);
  };
  for (const [x, z, i] of D.fenetresRez) {
    const r = surMur(x, z, i);
    const { w } = cadre(r, 1.5, 2.82, vitre);
    croisillons(r, w, 1.5, 2.82);
  }
  // À l'étage, un linteau en biseau et un chapeau, posés au-dessus du cadre.
  const chapeau = (r) => {
    const f = new THREE.Shape([new THREE.Vector2(-0.31, 5.56), new THREE.Vector2(0.31, 5.56), new THREE.Vector2(0.4, 5.84), new THREE.Vector2(-0.4, 5.84)]);
    const lin = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.07, bevelEnabled: false }), m.clair);
    lin.position.z = 0;
    lin.castShadow = true;
    K.encrer(lin, m.encre, 0.012);
    r.add(lin);
    boite(0.92, 0.08, 0.14, m.clair, r).position.set(0, 5.86, 0.05);
    // Le dessin en sablier du linteau.
    for (const s of [-1, 1]) {
      const b = boite(0.5, 0.03, 0.02, m.sombre, r, null);
      b.position.set(0, 5.7, 0.08);
      b.rotation.z = s * 0.45;
    }
  };
  for (const [x, z, i] of D.fenetresEtage) {
    const r = surMur(x, z, i);
    const { w } = cadre(r, 4.52, 5.58, vitre);
    croisillons(r, w, 4.52, 5.58);
    chapeau(r);
  }
  // Derrière, en haut : fermée de lattes.
  {
    const [x, z, i] = D.fenetreLattes;
    const r = surMur(x, z, i);
    cadre(r, 4.5, 5.56, noir);
    chapeau(r);
    for (let k = 0; k < 5; k += 1) boite(0.76, 0.1, 0.03, m.clair, r, m.encre, 0.008).position.set(0, 4.62 + k * 0.2, -0.04);
    const b = boite(0.8, 0.07, 0.03, m.clair, r, m.encre, 0.008);
    b.position.set(0, 5.32, -0.02);
    b.rotation.z = 0.35;
  }
  // Derrière, en bas : condamnée, des planches clouées en travers.
  {
    const [x, z, i] = D.fenetreCondamnee;
    const r = surMur(x, z, i);
    cadre(r, 1.48, 2.78, noir);
    const bois = K.planches("#8a6a44", { nb: 2 });
    for (const [y, a] of [[1.72, 0.12], [1.86, -0.24], [2.08, 0.42], [2.3, -0.38], [2.42, 0.2], [2.58, -0.1]]) {
      const b = boite(1.15, 0.13, 0.05, bois, r, m.encre, 0.01);
      b.position.set(0, y, 0.15);
      b.rotation.z = a;
    }
  }

  // ---------------------------------------------------------------- les portes
  // Le cadre d'une porte : deux montants du seuil au linteau, un seuil, un linteau qui dépasse.
  const cadrePorte = (r, l, y0, y1, montant = 0.14, prof = 0.25) => {
    for (const s of [-1, 1]) boite(montant, y1 - y0 + 0.1, prof, m.clair, r).position.set(s * (l / 2 + montant / 2), (y0 + y1) / 2, 0);
    boite(l + 2 * montant + 0.1, 0.12, prof + 0.02, m.clair, r).position.set(0, y1 + 0.06, 0);
    boite(l, y0 > 3 ? 0.2 : 0.13, prof, m.clair, r).position.set(0, y0 - (y0 > 3 ? 0.1 : 0.065), 0);
  };
  const vantail = (r, l, y0, y1) => {
    planPeint(l, y1 - y0, porteBois, r, (y0 + y1) / 2, -0.08);
    boite(l - 0.12, 0.1, 0.03, m.sombre, r, null).position.set(0, y0 + (y1 - y0) * 0.28, -0.06);
    boite(l - 0.12, 0.1, 0.03, m.sombre, r, null).position.set(0, y0 + (y1 - y0) * 0.72, -0.06);
  };
  const pivots = [];
  {
    const p = P.battants;
    const r = surMur(p.x, p.z, p.i);
    planPeint(p.l, p.y1 - p.y0, noir, r, (p.y0 + p.y1) / 2, -0.1);
    cadrePorte(r, p.l, p.y0, p.y1, 0.25, 0.3);
    // Les battants : chacun tourne autour de son gond.
    for (const s of [-1, 1]) {
      const w = p.l;
      const gond = new THREE.Group();
      gond.position.set(s * w / 2, p.y0 + 0.5, 0.02);
      gond.userData.vivant = true;
      r.add(gond);
      const forme = new THREE.Shape();
      forme.moveTo(0, 0);
      forme.lineTo(-s * w / 2, 0);
      forme.lineTo(-s * w / 2, 0.95);
      forme.quadraticCurveTo(-s * w * 0.22, 1.42, 0, 1.3);
      forme.closePath();
      const volet = new THREE.Mesh(new THREE.ExtrudeGeometry(forme, { depth: 0.05, bevelEnabled: false }), K.planches("#9a6233", { nb: 16 }));
      volet.castShadow = true;
      K.encrer(volet, m.encre, 0.012);
      gond.add(volet);
      pivots.push({ gond, s, angle: 0, vitesse: 0 });
    }
    // La porte du balcon, au-dessus : deux vantaux fermés.
    const q = P.balcon;
    const rb = surMur(q.x, q.z, q.i);
    
    planPeint(q.l, q.y1 - q.y0, porteBois, rb, (q.y0 + q.y1) / 2, -0.08);
    boite(0.05, q.y1 - q.y0, 0.03, m.sombre, rb, null).position.set(0, (q.y0 + q.y1) / 2, -0.06);
    cadrePorte(rb, q.l, q.y0, q.y1, 0.2, 0.25);
    for (const k of ["sud", "derriere", "aile"]) {
      const c = P[k];
      const rc = surMur(c.x, c.z, c.i);
      vantail(rc, c.l, c.y0, c.y1);
      cadrePorte(rc, c.l, c.y0, c.y1);
    }

    // De part et d'autre des battants : les lanternes et leur lumière, les affiches WANTED en dessous.
    const lumieres = [];
    for (const s of [-1, 1]) {
      const l = new THREE.Group();
      l.position.set(s * 1.3, 2.75, 0);
      r.add(l);
      boite(0.05, 0.05, 0.32, m.sombre, l, null).position.set(0, 0.24, 0.16);
      const corps = boite(0.2, 0.32, 0.2, lampe, l, m.encre, 0.02);
      corps.castShadow = false;
      corps.position.set(0, 0, 0.28);
      boite(0.27, 0.06, 0.27, m.sombre, l, null).position.set(0, 0.19, 0.28);
      const halo = K.lueur("rgba(255, 196, 110, 1)", 3.2);
      halo.position.set(0, 0, 0.36);
      l.add(halo);
      lueurs.push(halo);
      const pt = new THREE.PointLight("#ffb46a", 0, 11, 1.8);
      pt.position.set(0, -0.1, 0.8);
      l.add(pt);
      lumieres.push(pt);
      const affiche = K.peinture(256, 340, (g, w, h) => {
        g.fillStyle = "#e6d6ae";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#3a2112";
        g.textAlign = "center";
        g.font = `700 54px ${K.POLICE}`;
        g.fillText("WANTED", w / 2, 62);
        g.strokeRect(58, 84, 140, 130);
        g.fillStyle = "rgba(58, 33, 18, 0.72)";
        g.beginPath();
        g.ellipse(w / 2, 150, 36, 44, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#3a2112";
        g.font = `700 36px ${K.POLICE}`;
        g.fillText("50 000 KP", w / 2, 268);
        g.font = `400 22px ${K.POLICE}`;
        g.fillText("MORT OU VIF", w / 2, 306);
      });
      planPeint(0.42, 0.56, K.toon("#ffffff", { map: affiche }), r, 1.75, 0.02, s * 1.3);
    }
    groupe.userData.lumieres = lumieres;

    // La plaque, au-dessus des battants.
    const plaque = K.peinture(512, 80, (g, w, h) => {
      g.fillStyle = "#b58a56";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#3a2112";
      g.font = `700 50px ${K.POLICE}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("CHEZ DR SKY JAMES", w / 2, h / 2 + 3);
    });
    boite(2.1, 0.36, 0.06, K.toon(CLAIR), r, m.encre, 0.01).position.set(0, 3.08, 0.03);
    planPeint(2, 0.3, K.toon("#ffffff", { map: plaque }), r, 3.08, 0.065);
  }

  // ---------------------------------------------------------------- le haut du pan coupé : sa fausse façade en gradins, l'enseigne, les consoles
  {
    const F = D.fausseFacade;
    const L = Math.hypot(F.b[0] - F.a[0], F.b[1] - F.a[1]);
    const r = surMur((F.a[0] + F.b[0]) / 2, (F.a[1] + F.b[1]) / 2, 7);
    // Le long du pan coupé, u part de l'ouest ; le x du repère va dans l'autre sens.
    const X = (u) => L / 2 - u;
    const f = new THREE.Shape(F.profil.map(([u, y]) => new THREE.Vector2(X(u), y)).reverse());
    const mur = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.14, bevelEnabled: false }), m.murHaut);
    mur.position.z = -0.14;
    mur.castShadow = true;
    r.add(mur);
    // Le mur plein, entre le haut du balcon et la corniche du bas.
    boite(7.3, 0.24, 0.3, m.clair, r).position.set(X(3.33), 6.94, 0.08);
    // La moulure, puis la corniche du haut, posée sur neuf consoles.
    boite(X(1.22) - X(5.4), 0.2, 0.05, m.clair, r).position.set(X(3.31), 7.66, 0.025);
    boite(4.9, 0.17, 0.48, m.clair, r).position.set(X(3.31), 8.18, 0.12);
    for (let k = 0; k < 9; k += 1) {
      const c = boite(0.1, 0.36, 0.06, m.clair, r, m.encre, 0.01);
      c.position.set(X(1.4 + k * 0.478), 7.92, 0.08);
      c.rotation.x = -0.28;
    }
    for (const s of [1.22, 5.4]) boite(0.14, 0.86, 0.12, m.clair, r).position.set(X(s), 7.75, 0.04);
    // Les épaules : une petite corniche et deux consoles.
    for (const c of [0.93, 5.72]) {
      boite(0.95, 0.12, 0.42, m.clair, r).position.set(X(c), 7.3, 0.12);
      for (const d of [-0.2, 0.2]) {
        const b = boite(0.09, 0.26, 0.06, m.clair, r, m.encre, 0.01);
        b.position.set(X(c + d), 7.13, 0.09);
        b.rotation.x = -0.28;
      }
    }
    // L'enseigne, dans son cadre.
    const texte = K.peinture(1024, 300, (g, w, h) => {
      g.fillStyle = "#c79a63";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(60, 35, 18, 0.45)";
      g.lineWidth = 3;
      for (let y = 40; y < h; y += 56) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + 3); g.stroke(); }
      g.strokeStyle = K.ENCRE;
      g.lineWidth = 14;
      g.strokeRect(0, 0, w, h);
      g.fillStyle = "#3a2112";
      g.font = `700 215px ${K.POLICE}`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.letterSpacing = "26px";
      g.fillText("SALOON", w / 2 + 12, h / 2 + 8);
    });
    const u = 3.24;
    boite(3.18, 0.92, 0.08, K.toon(CLAIR), r, m.encre, 0.015).position.set(X(u), 6.36, 0.05);
    planPeint(3.04, 0.8, K.toon("#ffffff", { map: texte }), r, 6.36, 0.095, X(u));
  }

  // ---------------------------------------------------------------- le toit : le grand, brisé ; deux ailes presque plates
  {
    const T = D.toit;
    const carreau = (points) => {
      const tri = [];
      for (let i = 1; i < points.length - 1; i += 1) tri.push(points[0], points[i], points[i + 1]);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(tri.flat(), 3));
      geo.setAttribute("uv", new THREE.Float32BufferAttribute(tri.flatMap(([x, y, z]) => [z, x + y]), 2));
      geo.computeVertexNormals();
      const toit = new THREE.Mesh(geo, m.toit);
      toit.castShadow = toit.receiveShadow = true;
      groupe.add(toit);
      const dessous = new THREE.Mesh(geo, m.encre);
      dessous.position.y = -0.07;
      groupe.add(dessous);
    };
    for (let i = 1; i < T.profil.length; i += 1) {
      const [x1, y1] = T.profil[i - 1], [x2, y2] = T.profil[i];
      carreau([[x1, y1, T.z1], [x2, y2, T.z1], [x2, y2, T.z2], [x1, y1, T.z2]]);
    }
    // Les deux ailes : des plaques, un peu de biais pour que l'eau coule.
    plancher(T.ouest.poly, T.ouest.y - 0.08, T.ouest.y, Math.PI / 2, m.toit, groupe, m.encre);
    plancher(T.est.poly, T.est.y - 0.08, T.est.y, Math.PI / 2, m.toit, groupe, m.encre);

    // Les pignons du grand toit, devant et derrière : le mur, la sablière, le poinçon, les jambes de force, les planches de rive.
    const gable = (z, sens) => {
      const f = new THREE.Shape([[-2.05, 6.7], [5.17, 6.7], [5.17, 7.28], [3.35, 8.17], [1.46, 9.14], [-0.22, 8.08], [-2.05, 7.2]].map(([x, y]) => new THREE.Vector2(x, y)));
      const mur = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false }), m.murHaut);
      mur.position.z = sens > 0 ? z - 0.1 : z;
      mur.castShadow = true;
      groupe.add(mur);
      const zz = z + sens * 0.07;
      poutre([-2.05, 7.08, zz], [5.2, 7.08, zz], 0.2, 0.1, m.clair, groupe);
      poutre([1.45, 7.1, zz], [1.45, 9.05, zz], 0.2, 0.12, m.clair, groupe);
      poutre([-0.33, 7.05, zz], [1.42, 8.04, zz], 0.12, 0.08, m.clair, groupe);
      poutre([3.15, 7.05, zz], [1.48, 8.3, zz], 0.12, 0.08, m.clair, groupe);
      for (let i = 1; i < T.profil.length; i += 1) {
        const [x1, y1] = T.profil[i - 1], [x2, y2] = T.profil[i];
        poutre([x1, y1 + 0.02, z + sens * 0.2], [x2, y2 + 0.02, z + sens * 0.2], 0.2, 0.14, m.clair, groupe);
      }
    };
    gable(6.81, 1);
    gable(-11.23, -1);
    // Le haut des murs du pignon, au-dessus des ailes, et sa sablière.
    for (const x of [-2.1, 5.2]) {
      entre([x, -11.25], [x, 6.8], 6.7, 0.55, 0.1, m.murHaut, groupe);
      entre([x, -11.25], [x, 6.8], 7.05, 0.26, 0.28, m.clair, groupe);
      for (const z of [-6.87, -3.1, 0.36]) boite(0.18, 0.56, 0.18, m.clair, groupe).position.set(x, 6.84, z);
    }

    // Le faux pignon de l'ouest : un mur plat, une ferme, deux planches de rive.
    const G = D.fauxPignon;
    const fp = new THREE.Shape(G.profil.map(([z, y]) => new THREE.Vector2(z, y)));
    const faux = new THREE.Mesh(new THREE.ExtrudeGeometry(fp, { depth: 0.08, bevelEnabled: false }), m.murHaut);
    faux.rotation.y = -Math.PI / 2;
    faux.position.x = G.x;
    faux.castShadow = true;
    groupe.add(faux);
    const x = G.x - 0.06;
    poutre([x, 7.12, -6.6], [x, 7.12, -1.48], 0.2, 0.14, m.clair, groupe);
    poutre([x, 7.12, -4.07], [x, 8.42, -4.07], 0.17, 0.08, m.clair, groupe);
    poutre([x, 7.12, -5.12], [x, 8, -4.08], 0.1, 0.07, m.clair, groupe);
    poutre([x, 7.12, -3], [x, 8.04, -4.06], 0.1, 0.07, m.clair, groupe);
    for (let i = 1; i < G.rive.length; i += 1) {
      const [z1, y1] = G.rive[i - 1], [z2, y2] = G.rive[i];
      poutre([G.x - 0.03, y1, z1], [G.x - 0.03, y2, z2], 0.14, 0.32, m.clair, groupe);
    }

    // Le tuyau du poêle : un fût, un collier, un chapeau sur quatre pattes.
    const { x: tx, z: tz, y0, y1 } = T.tuyau;
    const fer = K.toon("#4a4a4e");
    const fut = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, y1 - y0, 10), fer);
    fut.position.set(tx, (y0 + y1) / 2, tz);
    fut.castShadow = true;
    K.encrer(fut, m.encre, 0.012);
    groupe.add(fut);
    const collier = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10), fer);
    collier.position.set(tx, y0 + 0.08, tz);
    groupe.add(collier);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.09, 10), fer);
    cap.position.set(tx, y1 + 0.1, tz);
    groupe.add(cap);

    // Les bardeaux qui se soulèvent : des petites plaques éparpillées, et le bord du grand toit tout dentelé.
    let g = 7919;
    const hasard = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
    const hauteurToit = (px) => {
      for (let i = 1; i < T.profil.length; i += 1) {
        const [x1, y1] = T.profil[i - 1], [x2, y2] = T.profil[i];
        if (px <= x2) return y1 + ((y2 - y1) * (px - x1)) / (x2 - x1);
      }
      return T.profil[T.profil.length - 1][1];
    };
    const bardeau = new THREE.BoxGeometry(0.26, 0.03, 0.22);
    const places = [];
    for (let k = 0; k < 110; k += 1) {
      const px = -2.7 + hasard() * 8.3, pz = T.z1 + 0.3 + hasard() * (T.z2 - T.z1 - 0.6);
      places.push([px, hauteurToit(px) + 0.02, pz, 1, hasard() * 0.5 - 0.25]);
    }
    for (let k = 0; k < 42; k += 1) places.push([-7.8 + hasard() * 5.6, T.ouest.y + 0.015, -11 + hasard() * 12, 1, hasard() * 0.5 - 0.25]);
    for (let k = 0; k < 42; k += 1) places.push([5.4 + hasard() * 6.1, T.est.y + 0.015, -10.3 + hasard() * 13.6, 1, hasard() * 0.5 - 0.25]);
    // Le bord dentelé : le long des deux avant-toits du grand toit.
    for (let z = T.z1 + 0.1; z < T.z2; z += 0.27) {
      places.push([-2.72 - 0.05 * (hasard() - 0.5) - 0.1 * hasard(), hauteurToit(-2.72) + 0.03, z, 1, hasard() * 0.3 - 0.15]);
      places.push([5.72 + 0.1 * hasard(), hauteurToit(5.72) + 0.03, z, 1, hasard() * 0.3 - 0.15]);
    }
    series(bardeau, places, K.tuiles(TOIT), m.encre, groupe, 0.012);
  }

  // ---------------------------------------------------------------- la terrasse : ses planches, ses marches, le bandeau qui la ferme en dessous
  const O = Math.PI / 2;
  plancher(D.terrasse.ouest, PH - 0.1, PH, 0, m.plancher, groupe, m.encre);
  plancher(D.terrasse.pan, PH - 0.1, PH, -Math.PI / 4, m.plancher, groupe, m.encre);
  plancher(D.terrasse.sud, PH - 0.1, PH, O, m.plancher, groupe, m.encre);
  for (const [a, b] of [[[-10.55, -4.67], [-10.55, -3.81]], [[-10.1, -3.16], [-10.1, -0.25]], [[-10.44, -0.04], [-9.83, 4.26]], [[-9.96, 4.34], [-6.19, 8.12]], [[-6.02, 8.25], [-4.12, 9.52]], [[-3.87, 9.6], [-0.87, 9.75]], [[-0.85, 9.72], [8.32, 9.72]], [[8.2, 6.5], [8.2, 9.72]], [[8.2, 6.52], [11.17, 6.52]], [[10.9, 3.6], [10.9, 6.52]], [[-10.55, -4.72], [-8.05, -4.72]]]) {
    entre(a, b, -0.05, PH - 0.08, 0.08, m.base, groupe, m.encre, 0.008);
  }
  for (const s of D.marches) plancher(s.poly, s.h - 0.08, s.h, 0, m.plancher, groupe, m.encre);
  // Les limons, sous les marches.
  for (const z of [-3.18, -1.58, -0.21]) entre([-10.96, z], [-10.1, z], -0.02, 0.32, 0.06, m.sombre, groupe, null);
  for (const x of [-0.47, 2.24]) entre([x, 9.8], [x, 10.96], -0.02, 0.36, 0.06, m.sombre, groupe, null);
  for (const z of [3.98, 6.19]) entre([10.93, z], [12.11, z], -0.02, 0.36, 0.06, m.sombre, groupe, null);
  for (const x of [3.37, 4.38]) entre([x, -12.35], [x, -11.2], -0.1, 0.42, 0.06, m.sombre, groupe, null);
  for (const [a, b] of [[[-8.57, 5.98], [-9.27, 6.63]], [[-6.97, 7.58], [-7.69, 8.2]]]) entre(a, b, -0.02, 0.36, 0.06, m.sombre, groupe, null);

  // ---------------------------------------------------------------- les poteaux du porche, doubles, de la pierre de base à la tête
  series(tourne(POTEAU_PORCHE), D.poteaux.map((p) => [p.x, 0, p.z, 1, p.a]), m.clair, m.encre, groupe);

  // ---------------------------------------------------------------- les garde-corps du bas
  {
    const barreaux = [];
    for (const [a, b] of D.gardesBas) {
      entre(a, b, PH + 0.14, 0.08, 0.09, m.clair, groupe);
      entre(a, b, PH + 0.96, 0.1, 0.09, m.clair, groupe);
    }
    for (const [x, z] of D.barreauxBas) barreaux.push([x, 0.7, z]);
    for (const [x, z, y] of D.barreauxMarches) barreaux.push([x, y, z]);
    // L'escalier : onze barreaux de chaque côté.
    const E = D.escalier;
    for (const x of [E.xRampe1, E.xRampe2]) for (const [z, y] of E.barreaux) barreaux.push([x, y, z]);
    series(geoBarreau, barreaux, m.rampe, m.encre, groupe);
    for (const [x1, z1, y1, x2, z2, y2] of D.rampes) {
      poutre([x1, y1 + 0.8, z1], [x2, y2 + 0.8, z2], 0.09, 0.09, m.clair, groupe);
      poutre([x1, y1, z1], [x2, y2, z2], 0.07, 0.09, m.clair, groupe);
    }
    series(geoPommeau, D.pommeaux.map(([x, z, y]) => [x, y, z, 1.02]), m.clair, m.encre, groupe);
  }

  // ---------------------------------------------------------------- l'escalier extérieur
  {
    const E = D.escalier;
    const large = E.x2 - E.x1, cx = (E.x1 + E.x2) / 2;
    for (const [h, z1, z2] of E.marches) {
      const t = boite(large, 0.06, z2 - z1, m.plancher, groupe, m.encre, 0.008);
      t.position.set(cx, h - 0.03, (z1 + z2) / 2);
    }
    // Les limons et les rampes, de chaque côté.
    for (const x of [E.xRampe1, E.xRampe2]) {
      poutre([x, 0.02, E.z1], [x, 3.5, E.z2], 0.2, 0.1, m.clair, groupe);
      poutre([x, 1.05, E.z1], [x, 4.56, E.z2], 0.09, 0.1, m.clair, groupe);
      // Le poteau du bas.
      series(geoPommeau, [[x, 0, -10.11, 1.05]], m.clair, m.encre, groupe);
      // Les pieds qui le portent.
      for (const [z, h] of E.pieds) boite(0.11, h + 0.05, 0.14, m.clair, groupe).position.set(x + (x < cx ? -0.02 : 0.02), (h - 0.05) / 2, z);
      poutre([x + (x < cx ? -0.05 : 0.05), 0.85, -7.8], [x + (x < cx ? -0.05 : 0.05), 1.82, -4.72], 0.12, 0.08, m.clair, groupe);
    }
    // Le mur de planches sous le haut de l'escalier, avec ses lisses.
    const bois = K.planches(SOMBRE, { debout: true, nb: 6 });
    for (const [x1, x2, y1] of [[-10.09, -9.53, 2.76], [-9.48, -9.19, 2.74], [-9.16, -8.85, 2.76], [-8.82, -8.04, 2.79]]) {
      boite(x2 - x1, y1 - 0.18, 0.05, bois, groupe, m.encre, 0.008).position.set((x1 + x2) / 2, (y1 + 0.18) / 2, -4.74);
    }
    for (const [x1, x2, y0, h] of [[-10.24, -8.02, 0.38, 0.14], [-10.29, -8.04, 2.16, 0.18]]) {
      boite(x2 - x1, h, 0.08, m.clair, groupe, m.encre, 0.008).position.set((x1 + x2) / 2, y0 + h / 2, -4.79);
    }
    for (const [a, b] of [[[-9.96, 0.95], [-8.3, 1.66]], [[-9.92, 1.96], [-8.1, 1.03]], [[-9.93, 2.22], [-8.2, 2.5]]]) {
      poutre([a[0], a[1], -4.71], [b[0], b[1], -4.71], 0.13, 0.05, m.clair, groupe);
    }
  }

  // ---------------------------------------------------------------- le balcon : plancher, charpente, garde-corps. À part : il s'efface seul
  plancher(D.balcon.ouest, HB - 0.11, HB, 0, mb.plancher, balcon, mb.encre);
  plancher(D.balcon.pan, HB - 0.11, HB, -Math.PI / 4, mb.plancher, balcon, mb.encre);
  plancher(D.balcon.sud, HB - 0.11, HB, O, mb.plancher, balcon, mb.encre);
  for (const [x1, z1, x2, z2] of D.solives) entre([x1, z1], [x2, z2], 3.22, 0.2, 0.11, mb.clair, balcon, mb.encre);
  for (const [x1, z1, x2, z2] of D.poutres) entre([x1, z1], [x2, z2], 3.36, 0.21, 0.11, mb.clair, balcon, mb.encre);
  for (let i = 1; i < D.gardeBalcon.length; i += 1) {
    const a = D.gardeBalcon[i - 1], b = D.gardeBalcon[i];
    entre(a, b, 3.72, 0.08, 0.1, mb.clair, balcon, mb.encre);
    entre(a, b, 4.52, 0.1, 0.1, mb.clair, balcon, mb.encre);
  }
  series(geoBarreau, D.barreauxBalcon.map(([x, z]) => [x, 3.78, z]), mb.rampe, mb.encre, balcon);
  series(geoPoteau, D.poteauxBalcon.map(([x, z]) => [x, 3.64, z]), mb.clair, mb.encre, balcon);
  for (const p of D.panneaux) panneauPeint(p.a, p.b, p.y0, p.y1, p.texte, balcon, mb);
  for (const p of D.panneauxMur) panneauPeint(p.a, p.b, p.y0, p.y1, p.texte, groupe, m);

  // ---------------------------------------------------------------- les tonneaux, les caisses, l'abreuvoir
  for (const t of D.tonneaux) {
    const bois = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 14, 3), K.planches("#9b6a3a", { debout: true, nb: 10 }));
    const pos = bois.geometry.attributes.position;
    for (let i = 0; i < pos.count; i += 1) {
      // Le ventre du tonneau.
      const k = 1 + 0.14 * (1 - (2 * pos.getY(i) / 0.9) ** 2);
      pos.setX(i, pos.getX(i) * k);
      pos.setZ(i, pos.getZ(i) * k);
    }
    bois.geometry.computeVertexNormals();
    bois.position.set(t.x, t.sol + 0.45, t.z);
    bois.castShadow = bois.receiveShadow = true;
    K.encrer(bois, m.encre, 0.02);
    groupe.add(bois);
    for (const dy of [-0.27, 0.27]) {
      const cercle = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.022, 6, 22), K.toon("#4a4a4e"));
      cercle.rotation.x = Math.PI / 2;
      cercle.position.set(t.x, t.sol + 0.45 + dy, t.z);
      groupe.add(cercle);
    }
  }
  for (const c of D.caisses) {
    const b = boite(c.c, c.c, c.c, K.planches("#a37a4a", { nb: 4 }), groupe);
    b.position.set(c.x, c.sol + c.c / 2, c.z);
    b.rotation.y = c.a || 0;
    for (const s of [-1, 1]) {
      const croix = boite(c.c * 1.3, 0.08, 0.04, m.clair, b, null);
      croix.position.z = c.c / 2 + 0.025;
      croix.rotation.z = s * Math.PI / 4;
    }
  }
  for (const a of D.abreuvoirs) {
    const w = a.x2 - a.x1, d = a.z2 - a.z1;
    const bac = boite(w, 0.55, d, K.planches(SOMBRE, { nb: 3 }), groupe);
    bac.position.set((a.x1 + a.x2) / 2, 0.275, (a.z1 + a.z2) / 2);
    const eau = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.02, d - 0.16), K.toon("#5fb3bd"));
    eau.position.set((a.x1 + a.x2) / 2, 0.56, (a.z1 + a.z2) / 2);
    groupe.add(eau);
  }

  // Les battants, là où ils sont dans le monde.
  const px = P.battants.x + ORIGINE_SALOON.x, pz = P.battants.z + ORIGINE_SALOON.z;
  return {
    groupe,
    balcon,
    // Les battants s'ouvrent quand on approche, et reviennent en battant comme de vrais battants ; le soir, tout s'allume.
    maj(dt, corps, ciel) {
      const pres = Math.hypot(corps.x - px, corps.z - pz) < 2.6 && Math.abs(corps.y - PH) < 0.6;
      for (const p of pivots) {
        const cible = pres ? 1.25 : 0;
        p.vitesse += ((cible - p.angle) * 46 - p.vitesse * 3.4) * dt;
        p.angle += p.vitesse * dt;
        p.gond.rotation.y = -p.s * p.angle;
      }
      vitre.color.copy(VITRE_JOUR).lerp(VITRE_NUIT, ciel.fenetres);
      lampe.color.set("#7a5a2c").lerp(VITRE_NUIT, ciel.lampes);
      for (const h of lueurs) h.material.opacity = ciel.lampes * 0.8;
      for (const l of groupe.userData.lumieres) l.intensity = ciel.lampes * 11;
    },
  };
}
