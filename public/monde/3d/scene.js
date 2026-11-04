/* Armadillo en 3D — ce qu'on voit, construit à partir de plan.js. Des volumes simples pour l'instant : le style viendra après.
   Chaque bâtiment est un groupe avec ses propres matières, pour pouvoir s'effacer quand il cache le perso (voir efface). */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { saloon } from "./saloon.js";

const { versMonde: M, ECHELLE: S, LARGEUR, HAUTEUR } = P;
const mat = (couleur, opts = {}) => K.toon(couleur, opts);

function boite(w, h, d, matiere) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matiere);
  m.castShadow = m.receiveShadow = true;
  return m;
}
function cylindre(r, h, matiere, faces = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, faces), matiere);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Un contour du plan élevé de y0 à y1.
function prisme(poly, y0, y1, matiere) {
  const forme = new THREE.Shape(poly.map(([x, y]) => {
    const [wx, wz] = M(x, y);
    return new THREE.Vector2(wx, -wz);
  }));
  const geo = new THREE.ExtrudeGeometry(forme, { depth: y1 - y0, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, matiere);
  m.position.y = y0;
  m.castShadow = m.receiveShadow = true;
  return m;
}

// Un toit à deux pentes sur le cadre du contour, le faîtage le long de son axe.
function toitPente(poly, h, faite, matiere) {
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const [x1, z1] = M(Math.min(...xs), Math.min(...ys));
  const [x2, z2] = M(Math.max(...xs), Math.max(...ys));
  const debord = 0.3;
  const a = x1 - debord, b = x2 + debord, c = z1 - debord, d = z2 + debord;
  const haut = Math.min(2.6, (faite === "ns" ? b - a : d - c) * 0.3);
  const y = h, t = h + haut;
  const pts = faite === "ns"
    ? [[a, y, c], [b, y, c], [b, y, d], [a, y, d], [(a + b) / 2, t, c], [(a + b) / 2, t, d]]
    : [[a, y, c], [b, y, c], [b, y, d], [a, y, d], [a, t, (c + d) / 2], [b, t, (c + d) / 2]];
  const faces = faite === "ns"
    ? [[0, 4, 1], [3, 2, 5], [0, 3, 5], [0, 5, 4], [1, 4, 5], [1, 5, 2]]
    : [[0, 3, 4], [1, 5, 2], [0, 4, 5], [0, 5, 1], [3, 2, 5], [3, 5, 4]];
  const pos = faces.flat().flatMap((i) => pts[i]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, matiere);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function panneau(texte, largeurM, hauteurM) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = Math.max(64, Math.round(1024 * hauteurM / largeurM));
  const g = c.getContext("2d");
  g.fillStyle = "#c49a6a";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "#3a2a1c";
  g.lineWidth = c.height * 0.08;
  g.strokeRect(0, 0, c.width, c.height);
  g.fillStyle = "#3a2a1c";
  let taille = c.height * 0.68;
  g.font = `700 ${taille}px "Oswald", Impact, "Arial Narrow", sans-serif`;
  while (g.measureText(texte).width > c.width * 0.9) { taille *= 0.95; g.font = `700 ${taille}px "Oswald", Impact, "Arial Narrow", sans-serif`; }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(texte, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(largeurM, hauteurM), K.toon("#ffffff", { map: t }));
}

const CAP = { n: Math.PI, s: 0, e: Math.PI / 2, o: -Math.PI / 2 };

// Pose un objet à plat contre le mur de la façade, à la position u (0 à 1) le long du mur.
function surFacade(objet, face, u, y, recul = 0.03) {
  const le = face.de + (face.a - face.de) * u;
  const [x, z] = face.dir === "n" || face.dir === "s" ? M(le, face.at) : M(face.at, le);
  const sens = { n: [0, -1], s: [0, 1], e: [1, 0], o: [-1, 0] }[face.dir];
  objet.position.set(x + sens[0] * recul, y, z + sens[1] * recul);
  objet.rotation.y = CAP[face.dir];
  return objet;
}

function poteaux(poly, deckH, hauteur, matiere, groupe) {
  for (let i = 0; i < poly.length; i += 1) {
    const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
    const len = Math.hypot(bx - ax, by - ay) * S;
    const n = Math.max(1, Math.round(len / 4));
    for (let k = 0; k < n; k += 1) {
      const [x, z] = M(ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
      const p = boite(0.2, hauteur - deckH, 0.2, matiere);
      p.position.set(x, deckH + (hauteur - deckH) / 2, z);
      groupe.add(p);
    }
  }
}

function batiment(b) {
  const g = new THREE.Group();
  g.name = b.id;
  const mur = mat(b.couleur);
  const toit = mat("#4d3c30");
  const bois = mat("#a07a52");
  const sombre = mat("#2a211a");
  g.add(prisme(b.poly, 0, b.h, mur));
  if (b.toit === "pente") g.add(toitPente(b.poly, b.h, b.faite, toit));
  else g.add(prisme(b.poly, b.h, b.h + 0.18, toit));
  if (b.porche) {
    g.add(prisme(b.porche, 0, b.deckH, bois));
    if (b.auvent) {
      // À part : quand il cache le perso, seul l'auvent s'efface, pas tout le bâtiment.
      const auvent = new THREE.Group();
      auvent.name = `${b.id}-auvent`;
      auvent.add(prisme(b.porche, b.auvent, b.auvent + 0.16, mat("#4d3c30")));
      g.add(auvent);
      g.userData.auvent = auvent;
      const dedansPoly = b.porche;
      const horsMur = dedansPoly.filter(([x, y]) => !b.poly.some(([px, py]) => Math.hypot(px - x, py - y) < 1));
      poteaux(horsMur.length > 2 ? horsMur : dedansPoly, b.deckH, b.auvent, bois, g);
    }
  }
  for (const m of b.marches || []) g.add(prisme(m.poly, 0, m.h, bois));
  if (b.face) {
    const f = b.face;
    const horizontal = f.dir === "n" || f.dir === "s";
    const longueur = Math.abs(f.a - f.de) * S;
    const sol = b.deckH || 0;
    const porte = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), sombre);
    g.add(surFacade(porte, f, 0.5, sol + 1.15));
    if (longueur > 5) {
      for (const u of [0.18, 0.82]) {
        const fenetre = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), sombre);
        g.add(surFacade(fenetre, f, u, sol + 1.6));
      }
    }
    if (b.fronton) {
      const avant = boite(horizontal ? longueur : 0.2, b.fronton - b.h + 0.2, horizontal ? 0.2 : longueur, mur);
      g.add(surFacade(avant, f, 0.5, b.h + (b.fronton - b.h) / 2, -0.1));
      avant.rotation.y = 0;
    }
    if (b.enseigne) {
      const haut = b.fronton ? b.h + (b.fronton - b.h) * 0.55 : Math.min(b.h - 0.5, sol + 3.5);
      const large = Math.min(longueur * 0.8, b.enseigne.length * 0.62 + 0.6);
      g.add(surFacade(panneau(b.enseigne, large, 0.95), f, 0.5, haut, 0.14));
    }
  }
  return g;
}

function muret(m) {
  const g = new THREE.Group();
  const matiere = mat(m.couleur);
  for (let i = 1; i < m.points.length; i += 1) {
    const [ax, az] = M(...m.points[i - 1]), [bx, bz] = M(...m.points[i]);
    const len = Math.hypot(bx - ax, bz - az);
    const b = boite(len, m.h, m.e * S, matiere);
    b.position.set((ax + bx) / 2, m.h / 2, (az + bz) / 2);
    b.rotation.y = -Math.atan2(bz - az, bx - ax);
    g.add(b);
  }
  return g;
}

// Le sol : le sable, et par-dessus une toile où sont tracés chemins, herbes et ballast.
function sol() {
  const g = new THREE.Group();
  const fond = new THREE.PlaneGeometry(1600, 1600);
  fond.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 1600; });
  const sable = new THREE.Mesh(fond, K.sable());
  sable.rotation.x = -Math.PI / 2;
  sable.receiveShadow = true;
  g.add(sable);

  const k = 3;
  const c = document.createElement("canvas");
  c.width = LARGEUR * k;
  c.height = HAUTEUR * k;
  const t = c.getContext("2d");
  t.scale(k, k);
  t.lineCap = t.lineJoin = "round";
  t.fillStyle = "#a9ad6b";
  for (const h of P.HERBES) {
    t.beginPath();
    t.ellipse(h.x, h.y, h.rx, h.ry, 0, 0, Math.PI * 2);
    t.fill();
  }
  t.strokeStyle = "#b37f5d";
  for (const ch of P.CHEMINS) {
    t.lineWidth = ch.l;
    t.beginPath();
    ch.p.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)));
    t.stroke();
  }
  // Les ornières des chariots, dans la grande rue et sur les chemins.
  t.strokeStyle = "rgba(92, 60, 40, 0.42)";
  t.lineWidth = 1.2;
  for (const [a, b] of [[[190, 340], [840, 348]], [[190, 352], [840, 360]], [[190, 382], [840, 376]], [[190, 394], [840, 388]], [[205, 300], [212, 430]], [[220, 300], [226, 430]]]) {
    t.beginPath();
    t.moveTo(...a);
    t.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 6, ...b);
    t.stroke();
  }
  t.strokeStyle = "#6e6a62";
  t.lineWidth = 30;
  t.beginPath();
  P.RAILS.forEach(([x, y], i) => (i ? t.lineTo(x, y) : t.moveTo(x, y)));
  t.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const dessus = new THREE.Mesh(new THREE.PlaneGeometry(LARGEUR * S, HAUTEUR * S), K.toon("#ffffff", { map: tex, transparent: true }));
  dessus.rotation.x = -Math.PI / 2;
  dessus.position.y = 0.01;
  dessus.receiveShadow = true;
  g.add(dessus);
  return g;
}

function voie() {
  const g = new THREE.Group();
  const bois = mat("#4b3a2c"), acier = mat("#3a3a3e");
  // Le tracé, prolongé loin des deux côtés pour que le train vienne de quelque part.
  const [dx, dy] = [P.RAILS[0][0] - P.RAILS[1][0], P.RAILS[0][1] - P.RAILS[1][1]];
  const [ex, ey] = [P.RAILS.at(-1)[0] - P.RAILS.at(-2)[0], P.RAILS.at(-1)[1] - P.RAILS.at(-2)[1]];
  const trace = [[P.RAILS[0][0] + dx * 8, P.RAILS[0][1] + dy * 8], ...P.RAILS, [P.RAILS.at(-1)[0] + ex * 8, P.RAILS.at(-1)[1] + ey * 8]];
  const pts = trace.map(([x, y]) => { const [wx, wz] = M(x, y); return new THREE.Vector3(wx, 0.1, wz); });
  const courbe = new THREE.CatmullRomCurve3(pts);
  const longueur = courbe.getLength();
  const n = Math.round(longueur / 0.8);
  const traverse = new THREE.InstancedMesh(new THREE.BoxGeometry(2.5, 0.12, 0.26), bois, n);
  const objet = new THREE.Object3D();
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    objet.position.copy(p);
    objet.rotation.y = Math.atan2(v.x, v.z);
    objet.updateMatrix();
    traverse.setMatrixAt(i, objet.matrix);
  }
  traverse.receiveShadow = true;
  g.add(traverse);
  for (const cote of [-0.72, 0.72]) {
    const rail = pts.map((_, i) => {
      const u = i / (pts.length - 1);
      const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
      return new THREE.Vector3(p.x + v.z * cote, 0.22, p.z - v.x * cote);
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 200, 0.05, 6), acier);
    g.add(tube);
  }
  return g;
}

function chateau(c, hPied, matiere, matToit) {
  const g = new THREE.Group();
  const [x, z] = M(c.x, c.y);
  const r = c.r * S;
  const cuve = cylindre(r, 3.2, matiere, 16);
  cuve.position.set(x, hPied + 3.6 + 1.6, z);
  g.add(cuve);
  const chapeau = new THREE.Mesh(new THREE.ConeGeometry(r * 1.12, 1.1, 16), matToit);
  chapeau.position.set(x, hPied + 3.6 + 3.2 + 0.55, z);
  chapeau.castShadow = true;
  g.add(chapeau);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const pied = boite(0.28, 3.6, 0.28, matToit);
    pied.position.set(x + a * r * 0.68, hPied + 1.8, z + b * r * 0.68);
    g.add(pied);
  }
  return g;
}

function chariot(c) {
  const g = new THREE.Group();
  const [x, z] = M(c.x, c.y);
  const bois = mat("#8a6240"), roue = mat("#5c4330");
  const caisse = boite(3.2, 0.7, 1.7, bois);
  caisse.position.y = 0.9;
  g.add(caisse);
  for (const [a, b] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const r = cylindre(0.55, 0.12, roue, 14);
    r.rotation.x = Math.PI / 2;
    r.position.set(a * 1.1, 0.55, b * 0.95);
    g.add(r);
  }
  g.position.set(x, 0, z);
  g.rotation.y = -c.a;
  return g;
}

function potence() {
  const g = new THREE.Group();
  const bois = mat("#6b4e34");
  g.add(prisme(P.POTENCE.poly, 0, P.POTENCE.h, bois));
  const [cx, cz] = M(915, 199);
  for (const a of [-2, 2]) {
    const p = boite(0.26, 3.6, 0.26, bois);
    p.position.set(cx + a, P.POTENCE.h + 1.8, cz);
    g.add(p);
  }
  const barre = boite(4.5, 0.26, 0.26, bois);
  barre.position.set(cx, P.POTENCE.h + 3.6, cz);
  g.add(barre);
  return g;
}

// Les mesas, loin autour de la ville : elles donnent les repères quand on tourne la caméra.
function mesas() {
  const g = new THREE.Group();
  // Assez loin et assez basses pour laisser le ciel : la brume les fond dans l'horizon, à toute heure.
  const rouge = mat("#c9694c"), clair = mat("#d98a64");
  let graine = 7;
  const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  for (let i = 0; i < 26; i += 1) {
    const a = (i / 26) * Math.PI * 2 + hasard() * 0.15;
    const d = 520 + hasard() * 240;
    const w = 70 + hasard() * 130, h = 18 + hasard() * 22, p = 40 + hasard() * 50;
    const base = boite(w, h, p, i % 2 ? rouge : clair);
    base.castShadow = false;
    base.position.set(Math.cos(a) * d, h / 2, Math.sin(a) * d);
    base.rotation.y = -a + Math.PI / 2;
    g.add(base);
    const sommet = boite(w * 0.6, h * 0.35, p * 0.6, i % 2 ? clair : rouge);
    sommet.castShadow = false;
    sommet.position.copy(base.position);
    sommet.position.y = h + h * 0.175;
    sommet.rotation.y = base.rotation.y;
    g.add(sommet);
  }
  return g;
}

function cailloux() {
  const g = new THREE.Group();
  const pierre = mat("#857a70");
  let graine = 31;
  const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
  for (const c of P.CAILLOUX) {
    const n = Math.round(c.r * 0.9);
    for (let i = 0; i < n; i += 1) {
      const a = hasard() * Math.PI * 2, d = hasard() * c.r;
      const [x, z] = M(c.x + Math.cos(a) * d, c.y + Math.sin(a) * d);
      const r = 0.14 + hasard() * 0.2;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r), pierre);
      m.position.set(x, r * 0.6, z);
      m.castShadow = true;
      g.add(m);
    }
  }
  return g;
}

export function construire(scene) {
  scene.fog = new THREE.Fog("#e9d8b8", 170, 900);
  const ambiance = new THREE.HemisphereLight("#fff4df", "#b98a5e", 1.5);
  scene.add(ambiance);
  const soleil = new THREE.DirectionalLight("#fff0d6", 2.3);
  soleil.castShadow = true;
  // Une seule carte d'ombres pour toute la ville, refaite seulement quand le soleil a bougé (voir ciel.js).
  soleil.shadow.mapSize.set(4096, 4096);
  Object.assign(soleil.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 300 });
  soleil.shadow.bias = -0.0006;
  soleil.shadow.autoUpdate = false;
  scene.add(soleil, soleil.target);

  scene.add(K.fusionner(sol()), K.fusionner(voie()), K.fusionner(mesas()), K.fusionner(cailloux()));
  const occultants = [];
  const ajoute = (groupe, poly, h) => {
    if (groupe.userData.auvent) K.fusionner(groupe.userData.auvent);
    K.fusionner(groupe);
    scene.add(groupe);
    if (poly) occultants.push({ groupe, poly: poly.map(([x, y]) => M(x, y)), h, opacite: 1, vise: 1 });
  };
  const leSaloon = saloon();
  leSaloon.groupe.userData.auvent = leSaloon.balcon;
  ajoute(leSaloon.groupe, P.SALOON.murs, 12);
  occultants.push({ groupe: leSaloon.balcon, poly: P.SALOON.deck.map(([x, y]) => M(x, y)), h: P.SALOON.hBalcon + 1, opacite: 1, vise: 1 });
  for (const b of P.BATIMENTS) {
    if (b.surMesure) continue;
    const g = batiment(b);
    ajoute(g, b.poly, Math.max(b.h, b.fronton || 0) + (b.toit === "pente" ? 2 : 0));
    if (g.userData.auvent) occultants.push({ groupe: g.userData.auvent, poly: b.porche.map(([x, y]) => M(x, y)), h: b.auvent + 0.2, opacite: 1, vise: 1 });
  }
  for (const m of P.MURETS) ajoute(muret(m));
  const sols = new THREE.Group();
  sols.add(prisme(P.RUINE, 0, 0.12, mat("#6f6a64")));
  sols.add(prisme(P.PLATEFORME.poly, 0, P.PLATEFORME.h, mat("#a07a52")));
  for (const e of P.ESTRADES) sols.add(prisme(e.poly, 0, e.h, mat(e.couleur)));
  scene.add(K.fusionner(sols), K.fusionner(potence()));
  const eau = chateau(P.CHATEAU, P.CHATEAU.pied, mat("#8a6240"), mat("#5c4330"));
  ajoute(eau, null);
  ajoute(chateau(P.CITERNE, P.CITERNE.pied, mat("#6e5a48"), mat("#4a3b2e")), null);
  for (const c of P.CHARIOTS) scene.add(K.fusionner(chariot(c)));
  const bois = mat("#6b4e34");
  const lesPoteaux = new THREE.Group();
  for (const p of P.POTEAUX) {
    const [px, pz] = M(p.x, p.y);
    const poteau = boite(0.24, P.HAUT_POTEAU, 0.24, bois);
    poteau.position.set(px, P.HAUT_POTEAU / 2, pz);
    const traverse = boite(1.8, 0.18, 0.18, bois);
    traverse.position.set(px, P.HAUT_POTEAU - 0.5, pz);
    lesPoteaux.add(poteau, traverse);
  }
  scene.add(K.fusionner(lesPoteaux));

  // Les matières de chaque bâtiment, pour les rendre transparentes d'un coup.
  for (const o of occultants) {
    if (!o.groupe) continue;
    o.matieres = [];
    const auvent = o.groupe.userData.auvent;
    o.groupe.traverse((m) => {
      if (!m.material || m.isSprite || o.matieres.includes(m.material) || auvent?.getObjectById(m.id)) return;
      o.matieres.push(m.material);
    });
    for (const m of o.matieres) m.userData.transparente = m.transparent;
  }
  return { soleil, ambiance, occultants, leSaloon };
}

// Le segment caméra → perso coupe-t-il le contour, plus bas que le bâtiment ?
function coupe(poly, ax, ay, az, bx, by, bz, h) {
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [cx, cz] = poly[j], [dx, dz] = poly[i];
    const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
    if (Math.abs(d) < 1e-9) continue;
    const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d;
    const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && ay + (by - ay) * t < h) return true;
  }
  return false;
}

// Ce qui cache le perso s'efface doucement, et revient ensuite.
export function efface(occultants, camera, cible, dt) {
  const { x: ax, y: ay, z: az } = camera.position;
  const raccourci = 0.92;
  const bx = ax + (cible.x - ax) * raccourci, by = ay + (cible.y + 1 - ay) * raccourci, bz = az + (cible.z - az) * raccourci;
  // Le bas de l'écran aussi : on suit le regard jusqu'au sol, pour qu'un toit juste sous la caméra ne masque pas la rue.
  const vers = Math.hypot(cible.x - ax, cible.z - az) || 1;
  const basEcran = Math.min(vers, ay / Math.tan(Math.max(0.05, Math.atan2(ay - cible.y - 1, vers) + camera.fov * (Math.PI / 360) * 0.85)));
  const sx = ax + ((cible.x - ax) / vers) * basEcran, sz = az + ((cible.z - az) / vers) * basEcran;
  for (const o of occultants) {
    o.vise = coupe(o.poly, ax, ay, az, bx, by, bz, o.h) || coupe(o.poly, ax, ay, az, sx, cible.y, sz, o.h) ? 0.16 : 1;
    const avant = o.opacite;
    o.opacite += (o.vise - o.opacite) * Math.min(1, dt * 8);
    if (Math.abs(o.vise - o.opacite) < 0.01) o.opacite = o.vise;
    if (o.opacite === avant) continue;
    for (const m of o.matieres) {
      m.opacity = o.opacite;
      m.depthWrite = o.opacite > 0.95;
      // Transparent seulement le temps de s'effacer : un objet opaque coûte bien moins cher à dessiner.
      const transparente = o.opacite < 1 || m.userData.transparente;
      if (m.transparent !== transparente) {
        m.transparent = transparente;
        m.needsUpdate = true;
      }
      // L'encre ne fait que brouiller à travers un mur effacé.
      if (m.side === THREE.BackSide) m.visible = o.opacite > 0.6;
    }
  }
}
