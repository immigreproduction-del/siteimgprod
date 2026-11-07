/* Armadillo en 3D — l'atelier : toutes les pièces que les bâtiments de la ville ont en commun. Une fenêtre, une porte, un mur percé,
   un poteau tourné, un garde-corps, des marches, un auvent, une enseigne, une lanterne : chaque bâtiment les assemble avec ses mesures
   et ses couleurs, ce qui les fait se ressembler sans se répéter. Tout est en mètres, dans le repère du groupe du bâtiment.
   Un mur va de a à b, sa normale sort du bâtiment. On tourne donc les contours dans le sens des aiguilles d'une montre, vus de dessus.
   Sur un mur, u est la distance au milieu du mur, vers la droite de qui le regarde de dehors. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { lamesMur, lamesPlancher, bardeaux } from "./lames.js";
import { nappeBac } from "./eau.js";

// Un fût tourné à section carrée : un profil [hauteur, largeur], tourné sur quatre faces. C'est la forme des barreaux et des poteaux du vrai.
export function tourne(profil) {
  const geo = new THREE.LatheGeometry(profil.map(([y, w]) => new THREE.Vector2(w * Math.SQRT1_2, y)), 4).toNonIndexed();
  geo.rotateY(Math.PI / 4);
  geo.computeVertexNormals();
  return geo;
}
const BARREAU = [[0, 0.001], [0, 0.085], [0.2, 0.085], [0.25, 0.045], [0.29, 0.035], [0.33, 0.075], [0.42, 0.085], [0.5, 0.07], [0.6, 0.05], [0.7, 0.03], [0.74, 0.025], [0.76, 0.07], [0.8, 0.07], [0.8, 0.001]];
const GROS_POTEAU = [[0, 0.001], [0, 0.18], [0.26, 0.18], [0.3, 0.12], [0.36, 0.15], [0.55, 0.16], [0.72, 0.13], [0.77, 0.15], [0.82, 0.21], [0.95, 0.27], [1.03, 0.28], [1.1, 0.28], [1.1, 0.001]];
// Le poteau du porche : de la base à la tête, sur une hauteur de 3,57 m.
const POTEAU_PORCHE = [[0, 0.001], [0, 0.27], [0.67, 0.27], [0.73, 0.22], [0.77, 0.17], [0.85, 0.15], [2.77, 0.12], [2.85, 0.15], [2.91, 0.2], [3.08, 0.21], [3.15, 0.24], [3.27, 0.24], [3.29, 0.29], [3.57, 0.29], [3.57, 0.001]];
export const GEO = {};
const geoDe = (nom, profil) => GEO[nom] || (GEO[nom] = tourne(profil));
export const geoBarreau = () => geoDe("barreau", BARREAU);
export const geoGrosPoteau = () => geoDe("gros", GROS_POTEAU);
export const geoPommeau = () => geoDe("pommeau", GROS_POTEAU.map(([y, w]) => [y, w * 0.72]));
export const geoPoteauPorche = () => geoDe("porche", POTEAU_PORCHE);

// Ce qui change avec l'heure, pour toute la ville : les vitres, le verre des lanternes, et où sont les lanternes. Et les bancs et les chaises du dehors, où l'on peut s'asseoir (envies.js).
// portails : les portes ouvertes de la ville qui laissent voir une salle (portails.js, main.js voirDedans).
/* facades : les murs percés de chaque bâtiment, dans la ville (id du bâtiment, contour en mètres, ouvertures) ; les pièces y prennent leurs fenêtres
   et leurs portes (interieurs-plan.js, ouverturesPiece) : dedans, on les voit là où elles sont dehors. */
export const MONDE = { vitres: [], lampes: [], lanternes: [], fumees: [], fenetres: [], sieges: [], portails: [], facades: [] };
const VITRE_NUIT = new THREE.Color("#ffbe68").multiplyScalar(1.15), VITRE_JOUR = new THREE.Color("#2b3b55");
const LAMPE_JOUR = new THREE.Color("#7a5a2c");
export function majLumieres(ciel) {
  K.GLOB.uFenetres.value = ciel.fenetres;
  for (const l of MONDE.lampes) l.color.copy(LAMPE_JOUR).lerp(VITRE_NUIT, ciel.lampes);
}

const texMur = (nom, couleur) => {
  if (nom === "clins") return K.clins(couleur);
  if (nom === "briques") return K.briques(couleur);
  if (nom === "enduit") return K.enduit(couleur);
  if (nom === "debout") return K.planches(couleur, { debout: true, nb: 9 });
  return K.planches(couleur);
};

let compteLames = 0;
export function atelier(groupe, couleurs = {}) {
  const c = {
    mur: "#99482f", murHaut: null, clair: "#ad7f4e", plancher: "#8b6239", sombre: "#5c3f27", toit: "#5e4a3e", base: "#6d4a30", bois: "#8f6236", rampe: null,
    texture: "planches", ...couleurs,
  };
  // Ce qui s'efface avec le bâtiment et ce qui s'efface avec son balcon ont chacun leurs matières.
  const matieres = () => {
    const encre = K.encre();
    const mur = texMur(c.texture, c.mur);
    const memeHaut = !c.murHaut && !c.textureHaut;
    const mats = {
      encre, mur, murHaut: memeHaut ? mur : texMur(c.textureHaut || c.texture, c.murHaut || c.mur), clair: K.planches(c.clair, { nb: 2 }), sombre: K.planches(c.sombre, { nb: 2 }),
      base: c.basePierre ? K.toon(c.base) : K.planches(c.base, { nb: 5 }), plancher: K.planches(c.plancher, { nb: 5 }), toit: K.tuiles(c.toit), rampe: K.toon(c.rampe || c.clair),
    };
    mats.toit.side = THREE.DoubleSide;
    return mats;
  };
  const m = matieres();
  // Une matière de chaque sorte par bâtiment : c'est ce qui garde peu d'appels de dessin une fois tout fondu.
  const volumes = [];
  const memoire = new Map();
  const garde_ = (cle, faire) => { if (!memoire.has(cle)) memoire.set(cle, faire()); return memoire.get(cle); };
  const uni = (couleur) => garde_(`u${couleur}`, () => K.toon(couleur));
  const bois = (couleur, opts = {}) => garde_(`p${couleur}${opts.debout}${opts.nb}`, () => K.planches(couleur, opts));
  const noir = new THREE.MeshBasicMaterial({ color: "#150d08" });
  const vitre = K.verre();
  const lampe = new THREE.MeshBasicMaterial({ color: LAMPE_JOUR.clone() });
  const porteBois = bois(c.bois, { debout: true, nb: 6 });
  MONDE.vitres.push(vitre);
  MONDE.lampes.push(lampe);

  // ---------------------------------------------------------------- les outils de base
  const boite = (w, h, d, matiere, parent = groupe, encreM = m.encre, e = 0.018) => {
    const b = new THREE.Mesh(K.uvMetres(new THREE.BoxGeometry(w, h, d), w, h, d), matiere);
    b.castShadow = b.receiveShadow = true;
    if (encreM) K.encrer(b, encreM, e);
    parent.add(b);
    return b;
  };
  // Une boîte longue d'un point à un autre, à la hauteur y.
  const entre = (a, b, y, haut, epais, matiere, parent = groupe, encreM = m.encre, e = 0.015) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const p = boite(len, haut, epais, matiere, parent, encreM, e);
    p.position.set((a[0] + b[0]) / 2, y + haut / 2, (a[1] + b[1]) / 2);
    p.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    return p;
  };
  // Une poutre entre deux points de l'espace.
  const poutre = (a, b, haut, epais, matiere, parent = groupe, encreM = m.encre) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    const d = new THREE.Vector3().subVectors(B, A), len = d.length();
    const p = boite(len, haut, epais, matiere, parent, encreM, 0.012);
    p.position.copy(A).addScaledVector(d, 0.5);
    p.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.normalize());
    return p;
  };
  // Un repère au sol, tourné selon une normale : son +z sort, son +x va à droite de qui regarde depuis dehors.
  const repere = (x, z, nx, nz, parent = groupe) => {
    const r = new THREE.Group();
    r.position.set(x, 0, z);
    r.rotation.y = Math.atan2(nx, nz);
    parent.add(r);
    return r;
  };
  const planPeint = (largeur, hauteur, matiere, parent, y, z = 0.02, x = 0) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(largeur, hauteur), matiere);
    p.position.set(x, y, z > 0 ? Math.max(z, 0.042) : z);
    parent.add(p);
    return p;
  };
  // Une forme plate extrudée, dans le plan d'un repère. y monte ; l'épaisseur va vers +z depuis z0.
  const plaque = (points, epais, matiere, parent = groupe, z0 = 0, encreM = null, e = 0.012) => {
    const f = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
    const p = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: epais, bevelEnabled: false }), matiere);
    p.position.z = z0;
    p.castShadow = p.receiveShadow = true;
    if (encreM) K.encrer(p, encreM, e);
    parent.add(p);
    return p;
  };
  // Un plancher : ses planches vont dans le sens dir (en radians).
  const plancher = (poly, y0, y1, dir, matiere = m.plancher, parent = groupe, encreM = m.encre) => {
    const forme = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const geo = new THREE.ExtrudeGeometry(forme, { depth: y1 - y0, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv;
    const co = Math.cos(dir), si = Math.sin(dir);
    for (let i = 0; i < P.count; i += 1) {
      if (Math.abs(N.getY(i)) > 0.9) UV.setXY(i, P.getX(i) * co + P.getZ(i) * si, -P.getX(i) * si + P.getZ(i) * co);
    }
    const p = new THREE.Mesh(geo, matiere);
    p.position.y = y0;
    p.castShadow = p.receiveShadow = true;
    if (encreM) K.encrer(p, encreM, 0.012);
    parent.add(p);
    if (matiere.userData?.lames) {
      const g = lamesPlancher(poly, y1, dir, 0.2, ++compteLames);
      if (g) {
        const lames = new THREE.Mesh(g, K.matiereLame(matiere));
        lames.userData.lames = true;
        lames.receiveShadow = true;
        parent.add(lames);
      }
    }
    return p;
  };
  // Un même fût posé cent fois : tout est fondu ensuite (K.fusionner). Points : [x, y, z, échelle en hauteur, angle].
  const series = (geo, points, matiere = m.rampe, encreM = m.encre, parent = groupe, e = 0.009) => {
    for (const [x, y, z, sy = 1, a = 0] of points) {
      const o = new THREE.Mesh(geo, matiere);
      o.position.set(x, y, z);
      o.scale.set(1, sy, 1);
      o.rotation.y = a;
      o.castShadow = true;
      if (encreM) K.encrer(o, encreM, e);
      parent.add(o);
    }
  };

  // ---------------------------------------------------------------- les murs
  // Le repère du milieu d'un mur, dans un contour.
  const milieuMur = (contour, i, parent = groupe) => {
    const a = contour[i], b = contour[(i + 1) % contour.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const r = repere((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, dz / L, -dx / L, parent);
    r.userData.L = L;
    return r;
  };
  // Un mur percé. haut : soit une hauteur, soit un profil [[u, y], ...] du haut du mur, de gauche à droite (pour un pignon, une fausse façade).
  const trouDe = (t) => {
    const h = new THREE.Path();
    const [g, d] = [t.u - t.l / 2, t.u + t.l / 2];
    h.moveTo(g, t.y0);
    if (t.arche) {
      h.lineTo(g, t.y1 - t.l / 2);
      h.absarc(t.u, t.y1 - t.l / 2, t.l / 2, Math.PI, 0, true);
    } else {
      h.lineTo(g, t.y1);
      h.lineTo(d, t.y1);
    }
    h.lineTo(d, t.y0);
    h.closePath();
    return h;
  };
  const panMur = (rep, y0, haut, trous, matiere, e = 0.14) => {
    const L = rep.userData.L;
    const profil = Array.isArray(haut) ? haut : [[-L / 2, haut], [L / 2, haut]];
    const f = new THREE.Shape([new THREE.Vector2(-L / 2, y0), new THREE.Vector2(L / 2, y0), ...profil.slice().reverse().map(([u, y]) => new THREE.Vector2(u, y))]);
    for (const t of trous) if (t.y0 >= y0 && t.y1 <= (Array.isArray(haut) ? Infinity : haut)) f.holes.push(trouDe(t));
    const mur = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: e, bevelEnabled: false }), matiere);
    mur.position.z = -e;
    mur.castShadow = mur.receiveShadow = true;
    rep.add(mur);
    const l = matiere.userData?.lames;
    if (l) {
      const tTrous = trous.filter((t) => t.y1 > y0);
      const geo = lamesMur(L, y0, haut, tTrous, l, ++compteLames);
      if (geo) {
        const lames = new THREE.Mesh(geo, K.matiereLame(matiere));
        lames.userData.lames = true;
        lames.receiveShadow = true;
        rep.add(lames);
      }
    }
    return mur;
  };

  // ---------------------------------------------------------------- les fenêtres et les portes
  const croisillons = (r, u, w, y0, y1, nx = 1, ny = 2, parent = r) => {
    const cy = (y0 + y1) / 2;
    for (let k = 1; k <= nx; k += 1) boite(0.035, y1 - y0, 0.03, m.sombre, parent, null).position.set(u - w / 2 + (k * w) / (nx + 1), cy, -0.07);
    for (let k = 1; k <= ny; k += 1) boite(w, 0.035, 0.03, m.sombre, parent, null).position.set(u, y0 + (k * (y1 - y0)) / (ny + 1), -0.07);
  };
  /* Le dormant : le cadre sombre de la vitre, dans le trou, à la profondeur de la vitre. Les petits bois s'arrêtent dessus :
     sans lui, ils butaient contre l'ébrasement et semblaient traverser le chambranle dès qu'on regardait la fenêtre de biais.
     haut : false quand une imposte ferme déjà le dessus. Rend le rectangle libre, où poser les petits bois. */
  const DORMANT = 0.05;
  const dormant = (r, u, w, y0, y1, haut = true) => {
    const d = DORMANT, ys = haut ? y1 - d : y1;
    for (const s of [-1, 1]) boite(d, y1 - y0, 0.06, m.sombre, r, null).position.set(u + s * (w / 2 - d / 2), (y0 + y1) / 2, -0.08);
    boite(w - 2 * d, d, 0.06, m.sombre, r, null).position.set(u, y0 + d / 2, -0.08);
    if (haut) boite(w - 2 * d, d, 0.06, m.sombre, r, null).position.set(u, y1 - d / 2, -0.08);
    return [w - 2 * d, y0 + d, ys];
  };
  // Les petits bois d'une vitre, posés dans son dormant.
  const vitrage = (r, u, w, y0, y1, nx, ny, haut = true) => {
    const [wi, yi0, yi1] = dormant(r, u, w, y0, y1, haut);
    croisillons(r, u, wi, yi0, yi1, nx, ny);
  };
  // Une fenêtre : le cadre, le seuil, la vitre dans le trou. t = { u, l, y0, y1, style }.
  const fenetre = (r, t) => {
    const { u, l: w, y0, y1, style = "simple" } = t;
    const cy = (y0 + y1) / 2;
    const fond = style === "noire" || style === "lattes" || style === "condamnee" || style === "barreaux" ? noir : vitre;
    if (fond === vitre) {
      r.updateWorldMatrix(true, false);
      const centre = new THREE.Vector3(u, t.arche ? cy - w / 4 : cy, 0).applyMatrix4(r.matrixWorld);
      const n = new THREE.Vector3(0, 0, 1).transformDirection(r.matrixWorld);
      MONDE.fenetres.push({ x: centre.x, y: centre.y, z: centre.z, n: [n.x, n.y, n.z], hl: w / 2, hh: (t.arche ? y1 - y0 - w / 2 : y1 - y0) / 2, nx: t.nx ?? 1, ny: t.ny ?? 2 });
    }
    if (t.arche) {
      const pts = [[u - w / 2, y0], [u + w / 2, y0]];
      for (let k = 0; k <= 10; k += 1) { const a = (k / 10) * Math.PI; pts.push([u + Math.cos(a) * (w / 2), y1 - w / 2 + Math.sin(a) * (w / 2)]); }
      plaque(pts, 0.01, fond, r, -0.1);
      // L'imposte en éventail, et le cadre en arc.
      boite(w, 0.05, 0.03, m.sombre, r, null).position.set(u, y1 - w / 2, -0.07);
      for (const a of [0.55, 1.05, 1.57, 2.09, 2.59]) {
        const b = boite(w / 2, 0.03, 0.03, m.sombre, r, null);
        b.position.set(u + Math.cos(a) * w / 4, y1 - w / 2 + Math.sin(a) * w / 4, -0.07);
        b.rotation.z = a;
      }
      for (let k = 0; k < 10; k += 1) {
        const a1 = (k / 10) * Math.PI, a2 = ((k + 1) / 10) * Math.PI, R = w / 2 + 0.04;
        const seg = boite(R * 0.34, 0.09, 0.14, m.clair, r, k % 3 ? null : m.encre, 0.008);
        seg.position.set(u + Math.cos((a1 + a2) / 2) * R, y1 - w / 2 + Math.sin((a1 + a2) / 2) * R, 0.02);
        seg.rotation.z = (a1 + a2) / 2 + Math.PI / 2;
      }
      vitrage(r, u, w, y0, y1 - w / 2 - 0.025, t.nx ?? 2, t.ny ?? 2, false);
      for (const s of [-1, 1]) boite(0.07, y1 - y0 - w / 2 + 0.04, 0.2, m.clair, r).position.set(u + s * (w / 2 + 0.03), (y0 + y1 - w / 2) / 2, 0);
    } else {
      planPeint(w, y1 - y0, fond, r, cy, -0.1, u);
      for (const s of [-1, 1]) boite(0.06, y1 - y0 + 0.08, 0.25, m.clair, r).position.set(u + s * (w / 2 + 0.03), cy, 0.02);
      boite(w + 0.14, 0.08, 0.25, m.clair, r).position.set(u, y1 + 0.03, 0.02);
    }
    boite(w + 0.2, 0.09, 0.3, m.clair, r).position.set(u, y0 - 0.045, 0.03);
    if (style === "simple" && !t.arche) vitrage(r, u, w, y0, y1, t.nx ?? 1, t.ny ?? 2);
    if (style === "chapeau") {
      vitrage(r, u, w, y0, y1, 1, 2);
      // Un linteau en biseau, un chapeau, et le dessin en sablier du vrai.
      plaque([[u - 0.31, y1 - 0.02], [u + 0.31, y1 - 0.02], [u + 0.4, y1 + 0.26], [u - 0.4, y1 + 0.26]], 0.07, m.clair, r, 0, m.encre);
      boite(0.92, 0.08, 0.14, m.clair, r).position.set(u, y1 + 0.28, 0.05);
      for (const s of [-1, 1]) {
        const b = boite(0.5, 0.03, 0.02, m.sombre, r, null);
        b.position.set(u, y1 + 0.12, 0.08);
        b.rotation.z = s * 0.45;
      }
    }
    if (style === "volets") {
      if (!t.arche) vitrage(r, u, w, y0, y1, 1, 2);
      // Les volets ouverts commencent après le chambranle : collés plus près, le chambranle les traversait.
      for (const s of [-1, 1]) {
        const v = boite(w * 0.55, y1 - y0, 0.04, bois(c.volets || c.sombre, { nb: 12 }), r, m.encre, 0.01);
        v.position.set(u + s * (w / 2 + 0.075 + w * 0.275), cy, 0.03);
      }
    }
    if (style === "rideaux") {
      vitrage(r, u, w, y0, y1, 1, 2);
      const blanc = uni("#e8dcc4");
      for (const s of [-1, 1]) {
        const b = planPeint(w * 0.3, (y1 - y0) * 0.9, blanc, r, y1 - (y1 - y0) * 0.45, -0.05, u + s * w * 0.32);
        b.renderOrder = 1;
      }
    }
    if (style === "barreaux") {
      const fer = uni("#3a3a3e");
      for (let k = 0; k < 5; k += 1) boite(0.03, y1 - y0, 0.03, fer, r, null).position.set(u - w / 2 + ((k + 0.5) * w) / 5, cy, -0.03);
      boite(w, 0.04, 0.03, fer, r, null).position.set(u, cy, -0.03);
    }
    if (style === "lattes") for (let k = 0; k < 5; k += 1) boite(w, 0.1, 0.03, m.clair, r, m.encre, 0.008).position.set(u, y0 + 0.12 + (k * (y1 - y0)) / 5, -0.04);
    if (style === "condamnee") {
      const planche = bois("#8a6a44", { nb: 2 });
      const n = Math.max(3, Math.round((y1 - y0) / 0.22));
      for (let k = 0; k < n; k += 1) {
        const b = boite(w + 0.38, 0.13, 0.05, planche, r, m.encre, 0.01);
        b.position.set(u, y0 + 0.14 + (k * (y1 - y0 - 0.2)) / (n - 1), 0.15);
        b.rotation.z = (k % 2 ? -1 : 1) * (0.12 + ((k * 7) % 5) * 0.06);
      }
    }
  };
  // Le cadre d'une porte : deux montants du seuil au linteau, un seuil, un linteau qui dépasse.
  const cadrePorte = (r, u, l, y0, y1, montant = 0.14, prof = 0.25, parent = r) => {
    for (const s of [-1, 1]) boite(montant, y1 - y0 + 0.1, prof, m.clair, parent).position.set(u + s * (l / 2 + montant / 2), (y0 + y1) / 2, 0);
    boite(l + 2 * montant + 0.1, 0.12, prof + 0.02, m.clair, parent).position.set(u, y1 + 0.06, 0);
    boite(l, 0.13, prof, m.clair, parent).position.set(u, y0 - 0.065, 0);
  };
  // Une porte fermée : un ou deux vantaux, leurs traverses, une poignée, et si l'on veut une vitre en haut (carreaux : ses petits bois, [en largeur, en hauteur]).
  const porte = (r, t) => {
    const { u, l, y0, y1, vantaux = 1, vitree = false, couleur } = t;
    const h = y1 - y0, lv = l / vantaux;
    const matPorte = couleur ? bois(couleur, { debout: true, nb: 6 }) : porteBois;
    /* Une porte vitrée a un vrai jour dans son battant, où la vitre se pose en retrait. Peinte devant le battant à un
       centimètre, elle se battait avec lui en profondeur et sortait en biais de son cadre. */
    const jour = (cx) => ({ x0: cx - (lv - 0.2) / 2, x1: cx + (lv - 0.2) / 2, y0: y0 + h * 0.5 + 0.045, y1: y0 + h * 0.9 });
    const jours = vitree ? Array.from({ length: vantaux }, (_, k) => jour(u - l / 2 + lv * (k + 0.5))) : [];
    if (vitree) {
      const f = new THREE.Shape([new THREE.Vector2(u - l / 2, y0), new THREE.Vector2(u + l / 2, y0), new THREE.Vector2(u + l / 2, y1), new THREE.Vector2(u - l / 2, y1)]);
      for (const j of jours) {
        const p = new THREE.Path();
        p.moveTo(j.x0, j.y0); p.lineTo(j.x0, j.y1); p.lineTo(j.x1, j.y1); p.lineTo(j.x1, j.y0); p.closePath();
        f.holes.push(p);
      }
      const geo = new THREE.ShapeGeometry(f);
      // Les mêmes coordonnées de texture qu'un plan entier, pour que les planches ne bougent pas.
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i += 1) uv.setXY(i, (pos.getX(i) - (u - l / 2)) / l, (pos.getY(i) - y0) / h);
      const battant = new THREE.Mesh(geo, matPorte);
      battant.position.z = -0.08;
      r.add(battant);
    } else planPeint(l, h, matPorte, r, (y0 + y1) / 2, -0.08, u);
    for (let k = 0; k < vantaux; k += 1) {
      const cx = u - l / 2 + lv * (k + 0.5);
      boite(lv - 0.12, 0.09, 0.03, m.sombre, r, null).position.set(cx, y0 + h * 0.28, -0.06);
      boite(lv - 0.12, 0.09, 0.03, m.sombre, r, null).position.set(cx, y0 + h * (vitree ? 0.5 : 0.72), -0.06);
      if (vitree) {
        // La vitre en retrait du battant, la traverse du milieu en bas, une moulure sur les trois autres côtés, et la croix.
        const j = jours[k], gw = j.x1 - j.x0, gh = j.y1 - j.y0, d = 0.04;
        planPeint(gw, gh, vitre, r, (j.y0 + j.y1) / 2, -0.1, cx);
        for (const s of [-1, 1]) boite(d, gh, 0.03, m.sombre, r, null).position.set(cx + s * (gw / 2 + d / 2), (j.y0 + j.y1) / 2, -0.06);
        boite(gw + 2 * d, d, 0.03, m.sombre, r, null).position.set(cx, j.y1 + d / 2, -0.06);
        croisillons(r, cx, gw, j.y0, j.y1, ...(t.carreaux || [1, 1]));
      }
    }
    if (vantaux > 1) boite(0.05, h, 0.03, m.sombre, r, null).position.set(u, (y0 + y1) / 2, -0.06);
    const p = boite(0.05, 0.05, 0.05, uni("#c9a24a"), r, null);
    p.position.set(u + (vantaux > 1 ? 0.06 : l / 2 - 0.1), y0 + h * 0.46, -0.04);
    cadrePorte(r, u, l, y0, y1, t.montant ?? 0.14, t.prof ?? 0.25);
  };

  /* Un volume : un contour, des murs percés, des poteaux aux angles, un bas, une ceinture. Options :
     h, contour, ouvertures : [{ i, u, l, y0, y1, type: "fenetre" | "porte" | "trou", style, ... }], etage : hauteur où le mur change de matière,
     hauts : { i: profil } pour les murs qui ne s'arrêtent pas à h, ceinture, base, frise, poteaux : false pour s'en passer. */
  const volume = (o) => {
    const { contour, h, ouvertures = [], etage = null, hauts = {}, ceinture = null, base = 0.5, frise = null, poteaux = 0.2, matMur = m.mur, matHaut = m.murHaut, parent = groupe, sauter = [] } = o;
    const parMur = contour.map(() => []);
    for (const t of ouvertures) parMur[t.i].push(t);
    volumes.push({ contour, h, hauts, parMur, parent, sauter, matMur });
    // Pour les pièces : ce mur percé, dans la ville (le bureau du shérif est tourné dans son groupe). Un bâtiment refait remplace l'ancien.
    {
      const id = parent.name || groupe.name;
      parent.updateWorldMatrix(true, false);
      const V = new THREE.Vector3(), dansVille = contour.map(([x, z]) => { V.set(x, 0, z).applyMatrix4(parent.matrixWorld); return [V.x, V.z]; });
      const cle = `${id}:${dansVille[0].map((v) => v.toFixed(2))}`;
      const k = MONDE.facades.findIndex((f) => f.cle === cle);
      const f = { id, cle, contour: dansVille, ouvertures: ouvertures.map(({ i, u, l, y0, y1, type, style }) => ({ i, u, l, y0, y1, type, style })) };
      if (k < 0) MONDE.facades.push(f); else MONDE.facades[k] = f;
    }
    contour.forEach((a, i) => {
      if (sauter.includes(i)) return;
      const r = milieuMur(contour, i, parent);
      const haut = hauts[i] ?? h;
      if (etage && !Array.isArray(haut)) {
        panMur(r, 0, etage, parMur[i], matMur);
        panMur(r, etage, haut, parMur[i], matHaut);
      } else if (etage) {
        panMur(r, 0, etage, parMur[i], matMur);
        panMur(r, etage, haut, parMur[i], matHaut);
      } else {
        panMur(r, 0, haut, parMur[i], matMur);
      }
      const L = r.userData.L;
      if (base) boite(L, base + 0.05, 0.05, m.base, r, m.encre, 0.01).position.set(0, base / 2 - 0.025, 0.02);
      if (ceinture) boite(L, ceinture[1] - ceinture[0], 0.09, m.clair, r).position.set(0, (ceinture[0] + ceinture[1]) / 2, 0.04);
      if (frise) boite(L, frise[1] - frise[0], 0.08, m.clair, r).position.set(0, (frise[0] + frise[1]) / 2, 0.03);
      for (const t of parMur[i]) {
        if (t.type === "porte") porte(r, t);
        else if (t.type === "fenetre") fenetre(r, t);
      }
      if (poteaux) {
        const y1 = (Array.isArray(haut) ? Math.min(haut[0][1], haut.at(-1)[1]) : haut) + 0.08;
        boite(poteaux, y1, poteaux, m.clair, parent).position.set(a[0], y1 / 2, a[1]);
      }
    });
  };

  // ---------------------------------------------------------------- les toits
  // Une surface de toit : un quadrilatère de points 3D. Dessous, un peu d'encre pour le fermer.
  const carreau = (points, matiere = m.toit, parent = groupe, ep = 0.07, le = null) => {
    const tri = [];
    for (let i = 1; i < points.length - 1; i += 1) tri.push(points[0], points[i], points[i + 1]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(tri.flat(), 3));
    const e1 = new THREE.Vector3().subVectors(new THREE.Vector3(...points[1]), new THREE.Vector3(...points[0])).normalize();
    const n = new THREE.Vector3().subVectors(new THREE.Vector3(...points[2]), new THREE.Vector3(...points[1])).normalize();
    const axeU = le ? new THREE.Vector3(...le).normalize() : n;
    const haut = le ? new THREE.Vector3().subVectors(new THREE.Vector3(...points[1]), new THREE.Vector3(...points[0])).normalize() : e1;
    if (le) { const nrm = new THREE.Vector3().crossVectors(axeU, haut).normalize(); haut.crossVectors(nrm, axeU).normalize(); }
    const uv = (p) => { const v = new THREE.Vector3(...p); return [v.dot(axeU), v.dot(haut)]; };
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(tri.flatMap(uv), 2));
    geo.computeVertexNormals();
    const toit = new THREE.Mesh(geo, matiere);
    toit.castShadow = toit.receiveShadow = true;
    parent.add(toit);
    if (matiere.userData?.bardeaux) {
      const gb = bardeaux(points, ++compteLames);
      if (gb) {
        const b = new THREE.Mesh(gb, K.matiereBardeau(matiere));
        b.userData.lames = true;
        b.receiveShadow = true;
        parent.add(b);
      }
    }
    if (ep) {
      const inverse = geo.clone();
      const a = inverse.attributes.position.array, u = inverse.attributes.uv.array, no = inverse.attributes.normal.array;
      for (let i = 0; i + 8 < a.length; i += 9) {
        for (let k = 0; k < 3; k += 1) { const x = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = x; }
      }
      for (let i = 0; i + 5 < u.length; i += 6) {
        for (let k = 0; k < 2; k += 1) { const x = u[i + 2 + k]; u[i + 2 + k] = u[i + 4 + k]; u[i + 4 + k] = x; }
      }
      inverse.computeVertexNormals();
      const dessous = new THREE.Mesh(inverse, m.sombre);
      dessous.position.y = -ep;
      parent.add(dessous);
    }
    return toit;
  };
  /* Un toit à deux pentes sur un rectangle [x1, z1, x2, z2] : faite "z" (le faîtage va du nord au sud) ou "x". Débord d. Avec les planches de rive et les pignons. */
  const toit2p = (x1, z1, x2, z2, faite, y1, y2, o = {}) => {
    const { d = 0.35, pignons = true, rive = true, matPignon = m.murHaut, parent = groupe, coupe = null } = o;
    const P = (a, b, y) => (faite === "z" ? [a, y, b] : [b, y, a]);
    const [a1, a2, b1, b2] = faite === "z" ? [x1, x2, z1, z2] : [z1, z2, x1, x2];
    const am = (a1 + a2) / 2, pente = (y2 - y1) / ((a2 - a1) / 2);
    const yb = y1 - pente * d;
    // Du côté d'une fausse façade, le toit s'arrête derrière elle.
    const B1 = coupe === "b1" ? b1 : b1 - d, B2 = coupe === "b2" ? b2 : b2 + d;
    carreau([P(a1 - d, B1, yb), P(am, B1, y2), P(am, B2, y2), P(a1 - d, B2, yb)], m.toit, parent);
    carreau([P(a2 + d, B2, yb), P(am, B2, y2), P(am, B1, y2), P(a2 + d, B1, yb)], m.toit, parent);
    for (const b of [b1, b2]) {
      if ((coupe === "b1" && b === b1) || (coupe === "b2" && b === b2)) continue;
      if (pignons) {
        const r = new THREE.Group();
        r.position.set(...(faite === "z" ? [0, 0, b] : [b, 0, 0]));
        if (faite !== "z") r.rotation.y = Math.PI / 2;
        parent.add(r);
        const X = (a) => (faite === "z" ? a : -a);
        plaque([[X(a1), y1 - 0.02], [X(a2), y1 - 0.02], [X(am), y2 - 0.03]], 0.12, matPignon, r, -0.06);
      }
      if (rive) {
        const zz = b === b1 ? b - d : b + d;
        for (const a of [a1, a2]) poutre(P(a === a1 ? a1 - d : a2 + d, zz, yb + 0.02), P(am, zz, y2 + 0.04), 0.2, 0.1, m.clair, parent);
      }
    }
    // La planche du faîtage.
    poutre(P(am, B1, y2 + 0.04), P(am, B2, y2 + 0.04), 0.09, 0.2, m.clair, parent);
    // Les bouts de chevrons sous les avant-toits.
    const n = Math.max(2, Math.round((b2 - b1) / 0.9));
    for (let k = 0; k <= n; k += 1) {
      const b = b1 + ((b2 - b1) * k) / n;
      for (const a of [a1, a2]) {
        const s = a === a1 ? -1 : 1;
        poutre(P(a + s * d * 0.96, b, yb - 0.03), P(a - s * 0.2, b, y1 + pente * 0.2 - 0.05), 0.09, 0.07, m.sombre, parent, null);
      }
    }
  };
  /* Un toit en croupe, quatre pentes sur un rectangle : c'est celui du grand hall de la gare. */
  const toitCroupe = (x1, z1, x2, z2, y1, y2, o = {}) => {
    const { d = 0.45, parent = groupe, mat = m.toit } = o;
    const hw = (x2 - x1) / 2, hl = (z2 - z1) / 2;
    const pente = (y2 - y1) / Math.min(hw, hl);
    const yb = y1 - pente * d;
    const X1 = x1 - d, X2 = x2 + d, Z1 = z1 - d, Z2 = z2 + d, xm = (x1 + x2) / 2, zm = (z1 + z2) / 2;
    const surZ = hl >= hw;
    const R1 = surZ ? [xm, y2, z1 + hw] : [x1 + hl, y2, zm], R2 = surZ ? [xm, y2, z2 - hw] : [x2 - hl, y2, zm];
    const A1 = [X1, yb, Z1], B1 = [X2, yb, Z1], C1 = [X2, yb, Z2], D1 = [X1, yb, Z2];
    const X = [1, 0, 0], Z = [0, 0, 1];
    if (surZ) {
      carreau([A1, R1, R2, D1], mat, parent, 0.07, Z);
      carreau([C1, R2, R1, B1], mat, parent, 0.07, Z);
      carreau([B1, R1, A1], mat, parent, 0.07, X);
      carreau([D1, R2, C1], mat, parent, 0.07, X);
    } else {
      carreau([A1, R1, B1], mat, parent, 0.07, X);
      carreau([C1, R2, D1], mat, parent, 0.07, X);
      carreau([D1, R1, A1], mat, parent, 0.07, Z);
      carreau([B1, R2, C1], mat, parent, 0.07, Z);
    }
    if (Math.hypot(R2[0] - R1[0], R2[2] - R1[2]) > 0.05) poutre([R1[0], y2 + 0.04, R1[2]], [R2[0], y2 + 0.04, R2[2]], 0.12, 0.26, m.clair, parent);
    for (const [c0, rr] of [[A1, R1], [B1, R1], [C1, R2], [D1, R2]]) poutre([c0[0], c0[1] + 0.05, c0[2]], [rr[0], y2 + 0.03, rr[2]], 0.11, 0.2, m.clair, parent);
    for (const [a, b] of [[A1, B1], [B1, C1], [C1, D1], [D1, A1]]) poutre(a, b, 0.2, 0.1, m.clair, parent);
    // Les bouts de chevrons, sous l'avant-toit.
    for (const [a, b] of [[[x1, z1], [x1, z2]], [[x2, z1], [x2, z2]]]) {
      const s = a[0] === x1 ? -1 : 1;
      const nb = Math.max(2, Math.round((b[1] - a[1]) / 0.9));
      for (let k = 0; k <= nb; k += 1) {
        const z = a[1] + ((b[1] - a[1]) * k) / nb;
        poutre([a[0] + s * d * 0.96, yb - 0.03, z], [a[0] - s * 0.2, y1 + pente * 0.2 - 0.05, z], 0.09, 0.07, m.sombre, parent, null);
      }
    }
    return { R1, R2 };
  };
  /* Un auvent en appentis, le long d'une suite de points : du mur (dedans, yIn) au bord (dehors, yOut). style "tuiles" ou "lattes". */
  const auvent = (dedans, dehors, yIn, yOut, o = {}) => {
    const { style = "tuiles", parent = groupe, mats = m } = o;
    for (let i = 1; i < dedans.length; i += 1) {
      const [a, b, c2, d] = [dedans[i - 1], dedans[i], dehors[i], dehors[i - 1]];
      if (style === "tuiles") carreau([[a[0], yIn, a[1]], [d[0], yOut, d[1]], [c2[0], yOut, c2[1]], [b[0], yIn, b[1]]], mats.toit, parent, 0.05);
      // Les chevrons, et par-dessus les lattes si l'auvent en est couvert.
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(L / (style === "lattes" ? 0.36 : 1.2)));
      for (let k = 0; k <= n; k += 1) {
        const t = k / n;
        const pi = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], po = [d[0] + (c2[0] - d[0]) * t, d[1] + (c2[1] - d[1]) * t];
        if (style === "lattes") {
          const dec = ((k * 37) % 7) * 0.012;
          const q = poutre([pi[0], yIn + dec, pi[1]], [po[0] + (po[0] - pi[0]) * 0.04, yOut + dec, po[1] + (po[1] - pi[1]) * 0.04], 0.04, 0.3 - ((k * 13) % 5) * 0.02, mats.clair, parent, mats.encre);
          q.rotation.x += ((k * 53) % 9 - 4) * 0.012;
        } else {
          poutre([pi[0], yIn - 0.1, pi[1]], [po[0], yOut - 0.1, po[1]], 0.1, 0.07, mats.sombre, parent, null);
        }
      }
      entre(d, c2, yOut - 0.2, 0.2, 0.09, mats.clair, parent, mats.encre);
    }
  };

  // ---------------------------------------------------------------- poteaux, garde-corps, marches
  // Un poteau carré, de y0 à y1, avec ses jambes de force vers les directions données. Sa base de pierre, comme sur les dessins du Kafmonde.
  const poteau = (x, z, y0, y1, o = {}) => {
    const { l = 0.2, jambes = [], mats = m, parent = groupe, pierre = false } = o;
    boite(l, y1 - y0, l, mats.clair, parent, mats.encre).position.set(x, (y0 + y1) / 2, z);
    for (const [dx, dz] of jambes) {
      const n = Math.hypot(dx, dz);
      poutre([x, y1 - 0.75, z], [x + (dx / n) * 0.65, y1 - 0.08, z + (dz / n) * 0.65], 0.1, 0.08, mats.clair, parent, mats.encre);
    }
    if (pierre) boite(l + 0.14, 0.34, l + 0.14, mats === m ? uni("#8f8378") : (mats.pierre ||= K.toon("#8f8378")), parent, mats.encre).position.set(x, 0.16, z);
  };
  // Un garde-corps d'un point à un autre : la lisse du bas, celle du haut, les barreaux tournés ou plats.
  const garde = (a, b, y0, o = {}) => {
    const { h = 0.92, pas = 0.46, style = "tourne", mats = m, parent = groupe, sans = 0.25 } = o;
    entre(a, b, y0 + 0.12, 0.07, 0.08, mats.clair, parent, mats.encre);
    entre(a, b, y0 + h, 0.09, 0.09, mats.clair, parent, mats.encre);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(1, Math.round((L - 2 * sans) / pas));
    const pts = [];
    for (let k = 0; k <= n; k += 1) {
      const t = (sans + ((L - 2 * sans) * k) / n) / L;
      pts.push([a[0] + (b[0] - a[0]) * t, y0 + 0.14, a[1] + (b[1] - a[1]) * t, (h - 0.1) / 0.8]);
    }
    if (style === "tourne") series(geoBarreau(), pts, mats.rampe, mats.encre, parent);
    else {
      for (const [x, y, z, sy] of pts) {
        const q = boite(0.07, 0.8 * sy, 0.05, mats.clair, parent, mats.encre, 0.008);
        q.position.set(x, y + 0.4 * sy, z);
        q.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      }
    }
  };
  /* Des marches : marches = [{ poly, h }, ...], limons = suite de points hauts et bas. dir : le sens des planches.
     Chacune est pleine, du sable à son dessus, comme le prisme qui la fait monter : en dalle de huit centimètres à sa hauteur, elle flottait. */
  const marches = (liste, dir = 0, o = {}) => {
    const { mats = m, parent = groupe } = o;
    for (const s of liste) plancher(s.poly, -0.05, s.h, dir, mats.plancher, parent, mats.encre);
    for (const [a, b, h = 0.34] of o.limons || []) entre(a, b, -0.02, h, 0.06, mats.sombre, parent, null);
  };

  // ---------------------------------------------------------------- les choses peintes et les lanternes
  // Une planche peinte, avec son texte. fond, encreTexte, taille (part de la hauteur), recto seul ou recto verso.
  const panneau = (a, b, y0, y1, texte, o = {}) => {
    const { mats = m, parent = groupe, fond = "#e0cfa8", couleur = "#3a2112", deuxFaces = true, sous = null, taille = 0.52, cadre = true, deco = null, usure = 0 } = o;
    const larg = Math.hypot(b[0] - a[0], b[1] - a[1]), haut = y1 - y0;
    const support = entre(a, b, y0, haut, 0.06, uni(c.clair), parent, mats.encre, 0.012);
    // La planche reste droite, sa peinture avec : gauchies chacune de son côté, elles se croiseraient (voir K.fusionner).
    support.userData.peint = true;
    const lignes = String(texte).split("\n");
    const tex = K.peinture(1024, Math.max(64, Math.round((1024 * haut) / larg)), (g, l, h) => {
      g.fillStyle = fond;
      g.fillRect(0, 0, l, h);
      g.strokeStyle = "rgba(60, 35, 18, 0.28)";
      g.lineWidth = 3;
      for (let y = h * 0.2; y < h; y += Math.max(26, h * 0.24)) { g.beginPath(); g.moveTo(0, y); g.lineTo(l, y + 2); g.stroke(); }
      if (cadre) {
        g.strokeStyle = K.ENCRE;
        g.lineWidth = 12;
        g.strokeRect(0, 0, l, h);
      }
      g.fillStyle = couleur;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const nb = lignes.length;
      lignes.forEach((ligne, i) => {
        const part = i === 0 || nb === 1 ? 1 : 0.62;
        g.font = `700 ${Math.round((h * taille * part) / (nb === 1 ? 1 : nb * 0.72))}px ${K.POLICE}`;
        g.fillText(ligne, l / 2, (h * (i + 0.5)) / nb + 4, l - 50);
      });
      if (deco) deco(g, l, h);
      if (usure) {
        g.fillStyle = fond;
        let s = lignes.join("").length * 91 + 7;
        for (let k = 0; k < usure * 60; k += 1) {
          s = (s * 16807) % 2147483647;
          g.fillRect((s % 997) / 997 * l, (s % 613) / 613 * h, 6 + (s % 19), 2 + (s % 5));
        }
      }
    });
    const faces = deuxFaces ? [1, -1] : [1];
    // La face avant regarde à droite du sens de a vers b, soit dehors si l'on suit le contour.
    for (const s of faces) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(larg - 0.04, haut - 0.04), K.toon("#ffffff", { map: tex, garde: 1, pied: 0 }));
      p.position.set(0, 0, s * 0.036);
      p.userData.peint = true;
      if (s < 0) p.rotation.y = Math.PI;
      support.add(p);
    }
    if (sous) for (const t of [0.15, 0.85]) {
      const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      boite(0.03, y0 - sous + haut * 0.1, 0.03, uni("#4a4a4e"), parent, null).position.set(x, (y0 + sous) / 2, z);
    }
    return support;
  };
  // Une lanterne, sur un repère : sa potence, sa cage, son verre. Elle s'allume le soir avec les autres.
  const lanterne = (r, x, y, z = 0, o = {}) => {
    const { taille = 1, mats = m } = o;
    const l = new THREE.Group();
    l.position.set(x, y, z);
    l.scale.setScalar(taille);
    r.add(l);
    boite(0.05, 0.05, 0.34, mats.sombre, l, null).position.set(0, 0.26, 0.16);
    boite(0.05, 0.14, 0.05, mats.sombre, l, null).position.set(0, 0.2, 0.3);
    const corps = boite(0.2, 0.32, 0.2, lampe, l, mats.encre, 0.02);
    corps.castShadow = false;
    corps.position.set(0, 0, 0.3);
    boite(0.27, 0.06, 0.27, mats.sombre, l, null).position.set(0, 0.19, 0.3);
    boite(0.24, 0.05, 0.24, mats.sombre, l, null).position.set(0, -0.18, 0.3);
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boite(0.02, 0.32, 0.02, mats.sombre, l, null).position.set(dx * 0.1, 0, 0.3 + dz * 0.1);
    l.updateWorldMatrix(true, false);
    MONDE.lanternes.push(new THREE.Vector3(0, 0, 0.36).applyMatrix4(l.matrixWorld));
    return l;
  };
  // Une fumée au-dessus d'un tuyau de poêle, repérée en coordonnées du groupe.
  const fumee = (x, y, z) => {
    groupe.updateWorldMatrix(true, false);
    MONDE.fumees.push(new THREE.Vector3(x, y, z).applyMatrix4(groupe.matrixWorld));
  };
  // Un tuyau de poêle : un fût, un collier, un chapeau.
  const tuyau = (x, z, y0, y1) => {
    const fer = uni("#4a4a4e");
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, y1 - y0, 10), fer);
    f.position.set(x, (y0 + y1) / 2, z);
    f.castShadow = true;
    K.encrer(f, m.encre, 0.012);
    groupe.add(f);
    const collier = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.14, 10), fer);
    collier.position.set(x, y0 + 0.08, z);
    groupe.add(collier);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.09, 10), fer);
    cap.position.set(x, y1 + 0.1, z);
    groupe.add(cap);
    fumee(x, y1 + 0.2, z);
  };

  // ---------------------------------------------------------------- ce qui est posé sur les planches
  const tonneau = (x, y, z, parent = groupe) => {
    const fut = new THREE.Mesh(geoTonneau(), bois("#9b6a3a", { debout: true, nb: 10 }));
    fut.position.set(x, y + 0.45, z);
    fut.castShadow = fut.receiveShadow = true;
    K.encrer(fut, m.encre, 0.02);
    parent.add(fut);
    for (const dy of [-0.27, 0.27]) {
      const cercle = new THREE.Mesh(geoCercle(), uni("#4a4a4e"));
      cercle.rotation.x = Math.PI / 2;
      cercle.position.set(x, y + 0.45 + dy, z);
      parent.add(cercle);
    }
  };
  const caisse = (x, y, z, cote = 0.9, a = 0, parent = groupe) => {
    const b = boite(cote, cote, cote, bois("#a37a4a", { nb: 4 }), parent);
    b.position.set(x, y + cote / 2, z);
    b.rotation.y = a;
    for (const sz of [-1, 1]) for (const s of [-1, 1]) {
      const croix = boite(cote * 1.3, 0.07, 0.03, m.clair, b, null);
      croix.position.z = sz * (cote / 2 + 0.018);
      croix.rotation.z = s * Math.PI / 4;
    }
    return b;
  };
  // Un banc, le long d'un segment du plancher.
  const banc = (a, b, y, parent = groupe) => {
    // L'assise est à y + 0,45, le dossier du côté opposé à la normale (nx, nz) : assis, on lui fait face.
    MONDE.sieges.push({ type: "banc", a, b, y: y + 0.45, parent });
    entre(a, b, y + 0.42, 0.06, 0.34, m.plancher, parent);
    const nx = -(b[1] - a[1]), nz = b[0] - a[0], n = Math.hypot(nx, nz);
    const dx = (-nx / n) * 0.16, dz = (-nz / n) * 0.16;
    entre([a[0] + dx, a[1] + dz], [b[0] + dx, b[1] + dz], y + 0.82, 0.14, 0.04, m.plancher, parent);
    entre([a[0] + dx, a[1] + dz], [b[0] + dx, b[1] + dz], y + 0.62, 0.1, 0.04, m.plancher, parent);
    for (const t of [0.1, 0.9]) {
      const [px, pz] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      boite(0.06, 0.5, 0.05, m.sombre, parent, null).position.set(px + dx, y + 0.7, pz + dz);
      for (const s of [-1, 1]) boite(0.07, 0.42, 0.07, m.sombre, parent, m.encre, 0.008).position.set(px + (s * nx * 0.13) / n, y + 0.21, pz + (s * nz * 0.13) / n);
    }
  };
  const chaise = (x, y, z, a = 0, parent = groupe) => {
    // Le dossier est en z négatif : assis, on regarde vers (sin a, cos a).
    MONDE.sieges.push({ type: "chaise", x, z, y: y + 0.57, a, parent });
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = a;
    g.scale.setScalar(1.18);
    parent.add(g);
    boite(0.42, 0.05, 0.42, m.plancher, g, m.encre, 0.008).position.y = 0.46;
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) boite(0.05, dz < 0 ? 1 : 0.46, 0.05, m.sombre, g, null).position.set(dx * 0.18, dz < 0 ? 0.5 : 0.23, dz * 0.18);
    for (const h of [0.72, 0.88]) boite(0.38, 0.06, 0.03, m.plancher, g, null).position.set(0, h, -0.18);
  };
  /* Un abreuvoir de planches, en (x, y, z), sa longueur tournée de a autour de la verticale (comme rotation.y). l, w : sa longueur, sa largeur ;
     h : la hauteur de son bord au-dessus de y ; pieds : la hauteur de ses quatre pieds (0 : posé sur deux patins). Deux longs côtés et deux bouts
     de planches épaisses, un rebord, des fers aux coins ; dedans, le bois mouillé au-dessus de l'eau, et l'eau à neuf centimètres sous le bord (eau.js). */
  const abreuvoir = (x, y, z, a = 0, o = {}) => {
    const { l = 1.9, w = 0.75, h = 0.55, pieds = 0, couleur = "#6b4a30", parent = groupe } = o;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = a;
    parent.add(g);
    const planche = bois(couleur, { nb: 9 }), fer = uni("#34302c"), mouille = uni("#3a281a");
    const e = 0.065, y0 = pieds > 0 ? pieds : 0.08, hb = h - y0, yEau = h - 0.09;
    if (pieds > 0) for (const sx of [-1, 1]) for (const sz of [-1, 1]) boite(0.1, pieds, 0.1, m.sombre, g, null).position.set(sx * (l / 2 - 0.16), pieds / 2, sz * (w / 2 - 0.1));
    else for (const sx of [-1, 1]) boite(0.12, y0, w + 0.1, m.sombre, g, m.encre, 0.01).position.set(sx * (l / 2 - 0.3), y0 / 2, 0);
    for (const s of [-1, 1]) {
      boite(l, hb, e, planche, g).position.set(0, y0 + hb / 2, s * (w / 2 - e / 2));
      boite(e, hb, w - 2 * e, planche, g).position.set(s * (l / 2 - e / 2), y0 + hb / 2, 0);
      // Le rebord des longs côtés, un peu plus large que la planche.
      boite(l + 0.05, 0.04, e + 0.05, planche, g, m.encre, 0.01).position.set(0, h + 0.02, s * (w / 2 - e / 2));
      // Le bois mouillé, juste au-dessus de l'eau, sur les quatre faces du dedans.
      boite(l - 2 * e, 0.06, 0.004, mouille, g, null).position.set(0, yEau + 0.025, s * (w / 2 - e - 0.002));
      boite(0.004, 0.06, w - 2 * e, mouille, g, null).position.set(s * (l / 2 - e - 0.002), yEau + 0.025, 0);
      // Les fers : un feuillard debout près de chaque bout, et celui qui ceinture le bout.
      for (const sz of [-1, 1]) boite(0.05, hb - 0.03, 0.012, fer, g, null).position.set(s * (l / 2 - 0.17), y0 + hb / 2, sz * (w / 2 + 0.006));
      for (const yy of [0.28, 0.72]) boite(0.012, 0.045, w + 0.024, fer, g, null).position.set(s * (l / 2 + 0.006), y0 + hb * yy, 0);
    }
    boite(l - 2 * e, 0.05, w - 2 * e, planche, g, null).position.set(0, y0 + 0.025, 0);
    const eauB = nappeBac(l - 2 * e, w - 2 * e);
    eauB.position.y = yEau;
    g.add(eauB);
    return g;
  };

  return {
    volumes, m, c, uni, bois, matieres, noir, vitre, lampe, boite, entre, poutre, repere, planPeint, plaque, plancher, series, milieuMur, panMur, fenetre, porte, cadrePorte, croisillons, volume, carreau, toit2p, toitCroupe, auvent,
    poteau, garde, marches, panneau, lanterne, tuyau, fumee, tonneau, caisse, banc, chaise, abreuvoir,
  };
}

let tonneauGeo = null, cercleGeo = null;
function geoTonneau() {
  if (tonneauGeo) return tonneauGeo;
  const g = new THREE.CylinderGeometry(0.34, 0.34, 0.9, 12, 3);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const k = 1 + 0.14 * (1 - (2 * pos.getY(i) / 0.9) ** 2);
    pos.setX(i, pos.getX(i) * k);
    pos.setZ(i, pos.getZ(i) * k);
  }
  g.computeVertexNormals();
  return (tonneauGeo = g);
}
function geoCercle() {
  return cercleGeo || (cercleGeo = new THREE.TorusGeometry(0.37, 0.022, 5, 18));
}
