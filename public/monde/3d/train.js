/* Armadillo en 3D — le train, d'après celui de RDR1 (l'intro du jeu, la gare de Blackwater et l'arrivée à Armadillo), simplifié.
   La locomotive 4-4-0 numéro 11 : la tôle sombre, la boîte à fumée au graphite et sa porte ronde, la cheminée en entonnoir, la lanterne carrée sur sa console,
   le chasse-pierres couleur rouille, la cabine de bois sang-de-bœuf ; son tender chargé de bûches ; un fourgon ; deux voitures de voyageurs vert Pullman,
   à lanterneau et toits en capot sur les plateformes, et un vrai intérieur où l'on marche pendant que le pays défile derrière les fenêtres.
   Repère de chaque véhicule : l'avant vers +x, le dessus des rails à y = 0, l'axe de la voie à z = 0. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, lisser, rgb, nouvellesMatieres } from "./fabrique.js";

const nuance = (hex, k) => { const c = rgb(hex); return [c[0] * k, c[1] * k, c[2] * k]; };
const lisse = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// Les couleurs. Le fer et la fonte ; le laiton, rare, il brille d'autant. La tôle de la chaudière est du « fer de Russie », gris bleuté comme en 1880 ;
// la boîte à fumée et la cheminée sont au graphite ; le chasse-pierres est rouille, la cabine en bois sang-de-bœuf, les chiffres orange (le 11 de RDR1).
const FER = "#2b2c30", FER2 = "#1a1b1e", ACIER = "#7d8187", LAITON = "#c9a14e";
const TOLE = "#343c46", FRETTE = "#4a535d", BOITE = "#232427", PORTE = "#2e3034", ROUILLE = "#7a2f1d", CAB = "#6a2c1c", ORANGE = "#e08a36";
// Les roues : le bandage d'acier usé clair, la fonte des centres ; les toiles des roues de voitures sont rouges, comme dans le jeu.
const BANDAGE = "#8e9298", CENTRE = "#2a2b2f", TOILE = "#5a2216";
// Les voitures : vert Pullman ; le fourgon : sang-de-bœuf ; les toits de tôle goudronnée.
const VERT = "#3b4b35", SANG = "#5e2618", TOIT = "#3a3631";
const ECART = 0.72;

/* ---------------------------------------------------------------------------------------- des outils */
// Une nappe dont la face visible regarde vers « vers » (un vecteur, ou une fonction du point) : on n'a plus à deviner le sens.
function nappeVers(F, cle, g, vers, o = {}) {
  let somme = 0;
  for (let i = 0; i < g.length - 1; i += 1) {
    for (let j = 0; j < g[0].length - 1; j += 1) {
      const a = g[i][j], b = g[i][j + 1], d = g[i + 1][j];
      const N = croix([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]);
      const v = typeof vers === "function" ? vers(a) : vers;
      somme += N[0] * v[0] + N[1] * v[1] + N[2] * v[2];
    }
  }
  F.nappe(cle, g, { ...o, inverse: somme < 0 });
}
function quadVers(F, cle, a, b, c, d, coul, vers) {
  const N = croix([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
  if (N[0] * vers[0] + N[1] * vers[1] + N[2] * vers[2] >= 0) F.quad(cle, a, b, c, d, coul);
  else F.quad(cle, a, d, c, b, coul);
}
/* Un pan de planches debout, en vraie géométrie : chaque joint est une rainure en V où la lumière s'accroche (pas de trait peint).
   Le pan est dans le plan z = z0 et regarde vers +z si s > 0. Le fil du bois court à la verticale. */
function planches(F, cle, x0, x1, y0, y1, z0, s, c, o = {}) {
  const { large = 0.1, creux = 0.009, sombre = 0.52 } = o;
  const n = Math.max(1, Math.round((x1 - x0) / large)), l = (x1 - x0) / n, e = Math.min(0.014, l * 0.18);
  const pts = [[x0, 0, 0]];
  for (let k = 1; k < n; k += 1) { const x = x0 + k * l; pts.push([x - e, 0, k - 1], [x, creux, -1], [x + e, 0, k]); }
  pts.push([x1, 0, n - 1]);
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [xa, da, ka] = pts[i], [xb, db, kb] = pts[i + 1];
    const k = Math.max(ka, kb), sur = ka >= 0 && kb >= 0;
    const coul = sur ? nuance(c, 0.9 + ((k * 0.618) % 1) * 0.2) : nuance(c, sombre);
    const za = z0 - s * da, zb = z0 - s * db, du = k * 1.37;
    const A = [xa, y0, za], B = [xb, y0, zb], C = [xb, y1, zb], D = [xa, y1, za];
    const uv = [[y0, xa + du], [y0, xb + du], [y1, xb + du], [y1, xa + du]];
    if (s > 0) F.quad(cle, A, B, C, D, coul, uv);
    else F.quad(cle, B, A, D, C, coul, [uv[1], uv[0], uv[3], uv[2]]);
  }
}
// Fusionner des géométries indexées (les carreaux d'un flanc, les plaques peintes d'un véhicule) : un seul maillage, un seul appel de dessin.
function fusion(liste) {
  const n = liste.reduce((t, g) => t + g.attributes.position.count, 0);
  const p = new Float32Array(n * 3), m = new Float32Array(n * 3), u = new Float32Array(n * 2), idx = [];
  let i = 0;
  for (const g of liste) {
    p.set(g.attributes.position.array, i * 3);
    m.set(g.attributes.normal.array, i * 3);
    u.set(g.attributes.uv.array, i * 2);
    for (const k of g.index.array) idx.push(k + i);
    i += g.attributes.position.count;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute("position", new THREE.BufferAttribute(p, 3));
  o.setAttribute("normal", new THREE.BufferAttribute(m, 3));
  o.setAttribute("uv", new THREE.BufferAttribute(u, 2));
  o.setIndex(idx);
  return o;
}
/* Les inscriptions d'un véhicule : une seule toile, des plaques qui en prennent chacune un morceau (uv : [u0, v0, u1, v1]), un seul maillage.
   La toile garde ses couleurs quel que soit le style (garde) ; là où elle est transparente, on voit le bois : les lettres sont peintes à même les planches. */
function ecriteaux(parent, toile, plaques) {
  const geos = plaques.map(({ w, h, rond = false, uv: [u0, v0, u1, v1], p, ry = 0 }) => {
    const q = rond ? new THREE.CircleGeometry(w / 2, 28) : new THREE.PlaneGeometry(w, h);
    const a = q.attributes.uv;
    for (let i = 0; i < a.count; i += 1) a.setXY(i, u0 + a.getX(i) * (u1 - u0), v0 + a.getY(i) * (v1 - v0));
    q.rotateY(ry);
    q.translate(...p);
    return q;
  });
  const m = new THREE.Mesh(fusion(geos), K.toon("#ffffff", { map: toile, rugueux: 0.5, encreOk: 0, garde: 1, pied: 0, alphaTest: 0.5 }));
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
const POLICE_TRAIN = `700 VAR ${K.POLICE}`;

/* ---------------------------------------------------------------------------------------- les roues */
// Le profil d'une roue de wagon en fonte, à toile pleine : [rayon, position le long de l'essieu]. Le boudin est du côté de l'axe de la voie (h < 0 pour la roue de droite).
function profilRoueFonte(r, toile) {
  return [
    [0, -0.13, FER2], [0.075, -0.13, FER2, true], [0.086, -0.115, FER2, true], [0.086, -0.075, toile, true],
    [r * 0.62, -0.06, toile], [r - 0.075, -0.05, toile, true], [r - 0.075, -0.07, CENTRE, true],
    [r + 0.032, -0.07, BANDAGE, true], [r + 0.032, -0.05, BANDAGE, true], [r + 0.004, -0.032, BANDAGE, true], [r - 0.004, 0.055, BANDAGE, true],
    [r - 0.075, 0.055, CENTRE, true], [r - 0.075, 0.035, toile, true], [r * 0.6, 0.02, toile], [0.095, 0.03, toile, true],
    [0.095, 0.085, FER2, true], [0.06, 0.1, FER2, true], [0, 0.1, FER2],
  ];
}
// Retourner un profil le long de l'axe (la roue de gauche) : on garde le sens de parcours, donc les faces restent dehors.
const miroirProfil = (p) => p.map(([r, h, c, a]) => [r, -h, c, a]).reverse();
// Un essieu de wagon : deux roues pleines, l'essieu, ses fusées qui vont jusqu'aux boîtes. Une roue pleine qui tourne ne se voit pas tourner : il reste dans la fabrique du véhicule.
function essieuFonte(F, x, r, toile = TOILE) {
  for (const s of [-1, 1]) {
    const p = profilRoueFonte(r, toile);
    F.tour("fer", s > 0 ? p : miroirProfil(p), { axe: "z", x, y: r, z: s * ECART, segs: 22 });
  }
  F.tube("fer", [[x, r, -ECART - 0.24, 0.05], [x, r, ECART + 0.24, 0.05]], { c: FER2, cotes: 8, bouts: false });
}
/* Une roue à rayons (la locomotive) : le bandage et son boudin, la jante, les rayons effilés, le moyeu ; le contrepoids et le maneton pour les grandes. */
function roueRayons(F, r, s, o = {}) {
  const { rayons = 14, contrepoids = false, maneton = 0 } = o;
  const ri = r - 0.1, m = (p) => (s > 0 ? p : miroirProfil(p));
  // La jante et le bandage : un anneau fermé, parcouru dans le bon sens.
  F.tour("fer", m([
    [ri, 0.045, CENTRE], [ri, -0.045, CENTRE, true], [r - 0.055, -0.045, CENTRE, true], [r - 0.055, -0.07, BANDAGE, true],
    [r + 0.035, -0.07, BANDAGE, true], [r + 0.035, -0.05, BANDAGE, true], [r + 0.004, -0.032, BANDAGE, true], [r - 0.004, 0.06, BANDAGE, true],
    [r - 0.055, 0.06, BANDAGE, true], [r - 0.055, 0.045, CENTRE, true], [ri, 0.045, CENTRE],
  ]), { axe: "z", segs: r > 0.6 ? 40 : 28 });
  // Les rayons, un peu en biais vers le dehors.
  for (let i = 0; i < rayons; i += 1) {
    const a = ((i + 0.5) / rayons) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), q = r > 0.6 ? 0.17 : 0.1;
    F.tube("fer", [[ca * q, sa * q, s * 0.02, r > 0.6 ? 0.03 : 0.022], [ca * (ri + 0.01), sa * (ri + 0.01), s * 0.005, r > 0.6 ? 0.021 : 0.016]], { c: CENTRE, cotes: 5, ecr: 0.7, bouts: false, haut: [0, 0, 1] });
  }
  // Le moyeu.
  const q = r > 0.6 ? 0.19 : 0.11;
  F.tour("fer", m([[0, -0.1, FER2], [q * 0.8, -0.1, FER2, true], [q, -0.06, CENTRE], [q, 0.05, CENTRE, true], [q * 0.7, 0.085, FER2, true], [q * 0.4, 0.1, FER2], [0, 0.1, FER2]]), { axe: "z", segs: 16 });
  if (contrepoids) {
    // Le contrepoids : un secteur plein en face du maneton, entre les rayons.
    const D = 1.85, r0 = q + 0.02, r1 = ri - 0.005;
    F.dans(0, 0, 0, 0, 0, Math.PI + D / 2);
    F.tour("fer", m([[r0, 0.035, CENTRE], [r0, -0.04, CENTRE, true], [r1, -0.04, CENTRE, true], [r1, 0.035, CENTRE, true], [r0, 0.035, CENTRE]]), { axe: "z", segs: 10, angle: D });
    F.sors();
    for (const th of [Math.PI + D / 2, Math.PI - D / 2]) {
      const c = Math.cos(th), sn = Math.sin(th), dehors = th > Math.PI ? [-sn, c, 0] : [sn, -c, 0];
      quadVers(F, "fer", [c * r0, sn * r0, -0.04 * s], [c * r1, sn * r1, -0.04 * s], [c * r1, sn * r1, 0.035 * s], [c * r0, sn * r0, 0.035 * s], CENTRE, dehors);
    }
  }
  if (maneton) {
    // Le maneton : le bouton où s'accrochent les bielles, vers le dehors.
    F.tour("fer", m([[0, 0.03, ACIER], [0.062, 0.03, ACIER, true], [0.062, 0.07, ACIER, true], [0.048, 0.08, ACIER, true], [0.048, maneton - 0.02, ACIER], [0.036, maneton, ACIER, true], [0, maneton, ACIER]]), { axe: "z", x: 0.34, segs: 12 });
  }
}
// Un essieu de locomotive : il tourne pour de vrai, avec ses bielles.
function essieuRayons(r, o = {}) {
  const F = new Fabrique();
  for (const s of [-1, 1]) {
    F.dans(0, 0, s * ECART, 0, 0, s > 0 ? 0 : Math.PI / 2);
    roueRayons(F, r, s, o);
    F.sors();
  }
  F.tube("fer", [[0, 0, -ECART, 0.06], [0, 0, ECART, 0.06]], { c: FER2, cotes: 8, bouts: false });
  const g = F.finir();
  g.userData.vivant = true;
  g.userData.rayon = r;
  return g;
}

/* Un bogie à balanciers (« arch-bar ») : les fers plats en arc, les boîtes d'essieu, les colonnes, le ressort au milieu, la traverse danseuse ; et ses deux essieux.
   Tout est dans la fabrique du véhicule : un objet de moins par bogie. */
function bogie(F, x, o = {}) {
  const { empat = 1.5, r = 0.43, toile = TOILE } = o;
  const y = r;
  F.dans(x, 0, 0);
  for (const s of [-1, 1]) {
    const z = s * (ECART + 0.2);
    F.tube("fer", [[-empat / 2 - 0.2, y + 0.07, z, 0.018], [-empat / 2, y + 0.07, z, 0.018], [-empat / 2 + 0.24, y + 0.31, z, 0.018], [empat / 2 - 0.24, y + 0.31, z, 0.018], [empat / 2, y + 0.07, z, 0.018], [empat / 2 + 0.2, y + 0.07, z, 0.018]], { c: FER, cotes: 4, ecr: 0.5, haut: [0, 0, 1] });
    F.tube("fer", [[-empat / 2 - 0.2, y - 0.05, z, 0.016], [-empat / 2, y - 0.05, z, 0.016], [-empat / 2 + 0.27, y - 0.21, z, 0.016], [empat / 2 - 0.27, y - 0.21, z, 0.016], [empat / 2, y - 0.05, z, 0.016], [empat / 2 + 0.2, y - 0.05, z, 0.016]], { c: FER, cotes: 4, ecr: 0.5, haut: [0, 0, 1] });
    for (const e of [-1, 1]) {
      // La boîte d'essieu : un peu plus claire, on la lit au premier coup d'œil.
      F.boite("fer", 0.22, 0.22, 0.14, { x: (e * empat) / 2, y, z, c: "#3a3c41", ch: 0.018 });
      F.boite("fer", 0.16, 0.05, 0.16, { x: (e * empat) / 2, y: y + 0.13, z, c: FER, ch: 0.008 });
      F.boite("fer", 0.03, 0.16, 0.15, { x: (e * empat) / 2 + e * 0.115, y: y - 0.01, z, c: FER2, ch: 0.006 });
      F.boite("fer", 0.035, 0.52, 0.05, { x: e * 0.32, y: y + 0.05, z, c: FER, ch: 0.005 });
    }
    for (let k = 0; k < 4; k += 1) F.boite("fer", 0.44 - k * 0.07, 0.02, 0.09, { y: y + 0.07 + k * 0.024, z, c: k % 2 ? FER : FER2, ch: 0.003 });
    F.tube("fer", lisser([[0, y - 0.18, z, 0.04], [0, y + 0.05, z, 0.034]], 1), { c: ACIER, cotes: 7 });
  }
  F.boite("bois", 0.22, 0.16, ECART * 2 + 0.52, { y: y + 0.28, c: "#3a2a1e", fil: "z", ch: 0.012 });
  F.boite("bois", 0.36, 0.3, 1.8, { y: y + 0.5, c: "#2a1d14", fil: "z", ch: 0.02 });
  for (const s of [-1, 1]) F.boite("fer", 0.14, 0.18, 0.14, { y: y + 0.55, z: s * 0.82, c: FER2, ch: 0.012 });
  // Les freins : les sabots devant les roues, leurs poutres.
  for (const e of [-1, 1]) {
    F.boite("fer", 0.05, 0.08, ECART * 2 + 0.3, { x: e * 0.3, y: y - 0.05, c: FER2, fil: "z", ch: 0.006 });
    for (const s of [-1, 1]) F.boite("fer", 0.06, 0.22, 0.09, { x: e * (empat / 2 - r - 0.035), y: y + 0.02, z: s * ECART, c: "#3a3c41", ch: 0.008 });
  }
  for (const e of [-1, 1]) essieuFonte(F, (e * empat) / 2, r, toile);
  F.sors();
}

/* ---------------------------------------------------------------------------------------- la locomotive */
export function locomotive() {
  const g = new THREE.Group();
  g.name = "locomotive";
  const roues = [];
  const F = new Fabrique();
  const yB = 2.2, rB = 0.64, rS = 0.68, xAr = -2.3, xJ = 2.0, xAv = 3.12;
  const RM = 0.8, xM = [-0.05, -1.95];

  // Le châssis : les longerons, les plaques de garde où passent les essieux, la poutre de queue.
  for (const s of [-1, 1]) {
    F.boite("fer", 7.0, 0.2, 0.08, { x: -0.3, y: 1.14, z: s * 0.5, c: FER, ch: 0.01 });
    F.boite("fer", 7.0, 0.05, 0.05, { x: -0.3, y: 0.98, z: s * 0.5, c: FER2, ch: 0.006 });
    for (const x of xM) {
      F.boite("fer", 0.42, 0.36, 0.06, { x, y: 0.92, z: s * 0.5, c: FER2, ch: 0.01 });
      F.boite("fer", 0.24, 0.2, 0.12, { x, y: RM, z: s * 0.56, c: "#3a3c41", ch: 0.014 });
    }
  }
  F.boite("fer", 0.2, 0.3, 1.2, { x: -3.78, y: 1.02, c: FER2, ch: 0.014 });
  // La poutre avant, rouille ; le plancher du chasse-pierres ; le crochet d'attelage.
  F.boite("peint", 0.22, 0.32, 2.3, { x: 3.3, y: 1.12, c: ROUILLE, ch: 0.018 });
  F.boite("fer", 0.44, 0.035, 2.3, { x: 3.27, y: 1.3, c: FER, ch: 0.006 });
  F.boite("fer", 0.3, 0.12, 0.14, { x: 3.48, y: 0.96, c: FER2, ch: 0.012 });
  F.tube("fer", [[3.56, 0.96, -0.05, 0.022], [3.72, 0.96, -0.05, 0.022], [3.72, 0.96, 0.05, 0.022], [3.56, 0.96, 0.05, 0.022]], { c: ACIER, cotes: 5 });
  // Le chasse-pierres : des lattes rouille qui convergent vers la pointe, son cadre, la barre du haut.
  const latte = (i) => nuance(ROUILLE, i % 2 ? 1 : 0.84);
  F.tube("fer", [[3.38, 0.99, -1.12, 0.026], [3.38, 0.99, 1.12, 0.026]], { c: FER, cotes: 6 });
  for (let i = 0; i <= 12; i += 1) {
    const z = -1.1 + (i / 12) * 2.2;
    F.poutre("peint", [3.38, 0.97, z], [4.45, 0.16 + Math.abs(z) * 0.06, z * 0.1], 0.055, 0.035, { c: latte(i), ch: 0.006 });
  }
  for (let i = 0; i <= 6; i += 1) {
    const z = -1.1 + (i / 6) * 2.2;
    F.poutre("peint", [3.34, 0.22, z], [4.45, 0.16, z * 0.08], 0.05, 0.05, { c: nuance(ROUILLE, 0.7), ch: 0.006 });
    F.poutre("peint", [3.34, 0.22, z], [3.37, 0.98, z], 0.05, 0.05, { c: nuance(ROUILLE, 0.8), ch: 0.006 });
  }
  F.tube("fer", [[3.34, 0.2, -1.1, 0.022], [4.45, 0.15, 0, 0.026], [3.34, 0.2, 1.1, 0.022]], { c: FER, cotes: 5 });
  F.boule("fer", 0.05, { x: 4.47, y: 0.17, c: FER, segs: 6 });

  // La chaudière d'un seul tour : la plaque du fond (dans la cabine), la tôle et ses frettes, la boîte à fumée, son anneau rivé, sa porte bombée.
  const frettes = [-1.32, 0.3, 1.62];
  const prof = [[0, xAr, FER2], [rB - 0.04, xAr, FER2, true], [rB, xAr + 0.04, TOLE, true]];
  for (const b of frettes) prof.push([rB, b - 0.05, TOLE, true], [rB + 0.013, b - 0.045, FRETTE, true], [rB + 0.013, b + 0.045, FRETTE, true], [rB, b + 0.05, TOLE, true]);
  prof.push(
    [rB, xJ - 0.04, TOLE, true], [rS + 0.02, xJ - 0.02, FER, true], [rS + 0.02, xJ + 0.05, FER, true], [rS, xJ + 0.07, BOITE, true], [rS, xAv, BOITE, true],
    [rS + 0.03, xAv, FER, true], [rS + 0.03, xAv + 0.05, FER, true], [rS - 0.05, xAv + 0.05, FER, true], [rS - 0.05, xAv + 0.03, BOITE, true],
    [0.54, xAv + 0.03, BOITE, true], [0.54, xAv + 0.065, PORTE, true], [0.51, xAv + 0.08, PORTE], [0.42, xAv + 0.115, PORTE], [0.25, xAv + 0.14, PORTE], [0, xAv + 0.148, PORTE],
  );
  F.dans(0, yB, 0);
  F.tour("peint", prof, { axe: "x", segs: 32 });
  F.sors();
  // Les rivets : sur les frettes (le dessus seulement, c'est ce qu'on voit), à la jonction, autour de la façade.
  const rivet = (x, y, z) => F.boule("fer", 0.012, { x, y, z, c: FER, segs: 3 });
  for (const b of frettes) for (let k = 0; k <= 12; k += 1) { const a = -1.9 + (k / 12) * 3.8; rivet(b, yB + Math.cos(a) * (rB + 0.014), Math.sin(a) * (rB + 0.014)); }
  for (let k = 0; k < 16; k += 1) { const a = -2.2 + (k / 15) * 4.4; rivet(xJ + 0.015, yB + Math.cos(a) * (rS + 0.024), Math.sin(a) * (rS + 0.024)); }
  for (let k = 0; k < 22; k += 1) { const a = (k / 22) * Math.PI * 2; rivet(xAv + 0.055, yB + Math.cos(a) * (rS - 0.01), Math.sin(a) * (rS - 0.01)); }
  // La porte : la plaque du numéro au milieu, les deux pentures et leurs gonds, les tocs autour, la poignée en dessous.
  F.tour("fer", [[0, xAv + 0.15, FER2], [0.17, xAv + 0.15, FER2, true], [0.17, xAv + 0.165, LAITON, true], [0.15, xAv + 0.17, LAITON], [0.14, xAv + 0.162, FER2, true], [0, xAv + 0.162, FER2]], { axe: "x", y: yB, segs: 28 });
  for (const dy of [0.27, -0.27]) {
    F.poutre("fer", [xAv + 0.138, yB + dy, 0.02], [xAv + 0.105, yB + dy, 0.36], 0.014, 0.055, { c: FER, ch: 0.004 });
    F.poutre("fer", [xAv + 0.105, yB + dy, 0.36], [xAv + 0.07, yB + dy, 0.52], 0.014, 0.055, { c: FER, ch: 0.004 });
    F.tube("fer", [[xAv + 0.07, yB + dy - 0.05, 0.53, 0.026], [xAv + 0.07, yB + dy + 0.05, 0.53, 0.026]], { c: FER, cotes: 8 });
    F.boite("fer", 0.04, 0.12, 0.1, { x: xAv + 0.05, y: yB + dy, z: 0.6, c: FER2, ch: 0.008 });
  }
  for (let k = 0; k < 4; k += 1) { const a = Math.PI / 4 + (k * Math.PI) / 2; F.boite("fer", 0.05, 0.06, 0.06, { x: xAv + 0.07, y: yB + Math.cos(a) * 0.56, z: Math.sin(a) * 0.56, c: FER, ch: 0.01 }); }
  F.tour("fer", [[0, 0, FER], [0.04, 0, FER, true], [0.04, 0.06, FER, true], [0, 0.07, FER]], { axe: "x", x: xAv + 0.125, y: yB - 0.31, segs: 10 });
  F.poutre("fer", [xAv + 0.2, yB - 0.31, -0.15], [xAv + 0.2, yB - 0.31, 0.15], 0.035, 0.035, { c: ACIER, ch: 0.006 });
  // Les mains courantes : le long de la chaudière sur leurs colonnettes, puis en arc devant la boîte à fumée ; et les deux barres d'appui en biais, comme dans le jeu.
  const yMC = yB + 0.36, mc = [];
  for (const s of [-1, 1]) {
    const cote = [[-1.72, yMC, s * 0.66, 0.015], [1.95, yMC, s * 0.66, 0.015], [2.15, yMC, s * 0.7, 0.015], [2.95, yMC, s * 0.7, 0.015]];
    mc.push(s < 0 ? cote : cote.slice().reverse());
  }
  F.tube("laiton", [...mc[0], ...lisser([[2.95, yMC, -0.7, 0.015], [3.2, yMC + 0.06, -0.48, 0.015], [3.25, yMC + 0.1, 0, 0.015], [3.2, yMC + 0.06, 0.48, 0.015], [2.95, yMC, 0.7, 0.015]], 4).slice(1, -1), ...mc[1]], { c: LAITON, cotes: 6 });
  for (const s of [-1, 1]) {
    for (const x of [-1.2, 0.3, 1.62, 2.6]) { const r0 = x > xJ ? rS : rB; F.tube("fer", [[x, yMC, s * 0.66 * (x > xJ ? 1.06 : 1), 0.012], [x, yB + 0.3, s * Math.sqrt(r0 * r0 - 0.09), 0.016]], { c: FER, cotes: 5 }); }
    F.tube("fer", [[3.36, 1.33, s * 0.86, 0.016], [3.15, yB + 0.06, s * 0.66, 0.016]], { c: ACIER, cotes: 6 });
  }

  // La selle sous la boîte à fumée, les cylindres et leurs boîtes à tiroir, les glissières des crosses.
  F.boite("fer", 0.9, 0.42, 1.6, { x: 2.55, y: 1.42, c: FER2, ch: 0.02 });
  for (const s of [-1, 1]) {
    F.dans(2.55, 1.08, s * 1.0);
    F.tour("peint", [[0, -0.47, FER], [0.24, -0.47, FER, true], [0.29, -0.44, FRETTE, true], [0.29, -0.4, FRETTE, true], [0.26, -0.39, BOITE, true], [0.26, 0.37, BOITE, true], [0.29, 0.38, FRETTE, true], [0.29, 0.42, FRETTE, true], [0.2, 0.45, FER, true], [0.07, 0.46, FER], [0, 0.46, FER]], { axe: "x", segs: 22 });
    for (let k = 0; k < 10; k += 1) { const a = (k / 10) * Math.PI * 2; F.boule("fer", 0.014, { x: 0.455, y: Math.cos(a) * 0.17, z: Math.sin(a) * 0.17, c: FER2, segs: 3 }); }
    F.boite("peint", 0.78, 0.26, 0.32, { x: -0.04, y: 0.36, z: -s * 0.04, c: BOITE, ch: 0.03 });
    F.boite("fer", 0.82, 0.04, 0.36, { x: -0.04, y: 0.5, z: -s * 0.04, c: FRETTE, ch: 0.008 });
    // Les robinets de purge, sous le cylindre.
    for (const x of [-0.36, 0.36]) F.tube("fer", [[x, -0.25, 0, 0.014], [x, -0.36, 0, 0.012], [x + Math.sign(x) * 0.04, -0.4, 0, 0.01]], { c: ACIER, cotes: 5 });
    F.sors();
    for (const y of [1.2, 0.96]) F.boite("fer", 1.56, 0.035, 0.07, { x: 1.2, y, z: s * 1.0, c: ACIER, ch: 0.004 });
    F.boite("fer", 0.08, 0.56, 0.4, { x: 0.44, y: 1.18, z: s * 0.82, c: FER, ch: 0.01 });
  }
  // Les tabliers de chaque côté, au ras des grandes roues, leur cornière, leurs consoles.
  for (const s of [-1, 1]) {
    F.boite("peint", 3.8, 0.04, 0.46, { x: 0.12, y: 1.66, z: s * 0.97, c: "#24221f", ch: 0.008 });
    F.boite("fer", 3.8, 0.1, 0.03, { x: 0.12, y: 1.62, z: s * 1.19, c: FER2, ch: 0.004 });
    for (const x of [-1.6, -0.9, 0.9, 1.9]) F.poutre("fer", [x, 1.62, s * 0.55], [x, 1.62, s * 1.18], 0.04, 0.04, { c: FER2 });
    // Le marchepied qui descend du tablier au plancher avant.
    F.boite("fer", 0.24, 0.03, 0.3, { x: 2.18, y: 1.32, z: s * 1.05, c: FER2, ch: 0.004 });
    F.poutre("fer", [2.06, 1.64, s * 1.18], [2.06, 1.3, s * 1.18], 0.04, 0.02, { c: FER2 });
    // Les tuyaux d'alimentation le long de la chaudière.
    F.tube("fer", [[-1.72, yB - 0.26, s * 0.62, 0.024], [1.3, yB - 0.3, s * 0.6, 0.024], [1.45, yB - 0.42, s * 0.52, 0.024]], { c: ACIER, cotes: 6 });
    F.tube("laiton", [[1.45, yB - 0.42, s * 0.52, 0.03], [1.45, yB - 0.48, s * 0.47, 0.03]], { c: LAITON, cotes: 7 });
    // Les tuyaux de sable : du dôme jusque devant les grandes roues.
    F.tube("fer", lisser([[1.05, yB + rB - 0.02, s * 0.34, 0.014], [0.98, yB + 0.3, s * 0.62, 0.014], [0.9, 1.7, s * 0.72, 0.014], [0.86, 0.7, s * 0.72, 0.014], [0.84, 0.4, s * 0.72, 0.012]], 3), { c: FER, cotes: 5 });
  }

  // La cheminée en entonnoir : le fût et ses bagues, le collier, le grand cône, le rebord roulé, la grille d'en haut.
  F.tour("peint", [
    [0.46, -0.22, BOITE], [0.4, -0.02, BOITE, true], [0.27, 0.05, BOITE, true], [0.21, 0.08, BOITE, true], [0.21, 0.3, BOITE],
    [0.245, 0.31, FER, true], [0.245, 0.37, FER, true], [0.21, 0.38, BOITE, true], [0.205, 0.8, BOITE],
    [0.255, 0.82, FER, true], [0.255, 0.9, FER, true], [0.23, 0.92, BOITE, true], [0.58, 1.52, BOITE, true],
    [0.625, 1.55, FER, true], [0.625, 1.63, FER, true], [0.57, 1.66, "#1a1a1a", true], [0.32, 1.7, "#262624"], [0, 1.72, "#262624"],
  ], { x: 2.62, y: yB + rS, segs: 26 });
  // La lanterne carrée, sur sa console devant la cheminée : le coffre noir, le verre, le toit en pavillon et sa cheminette ; le 11 sur les côtés.
  const xL = 3.08, yL = yB + rS + 0.07;
  F.boite("fer", 0.66, 0.045, 0.56, { x: xL - 0.02, y: yL - 0.02, c: FER, ch: 0.008 });
  for (const s of [-1, 1]) F.poutre("fer", [xL - 0.3, yL - 0.03, s * 0.22], [xL - 0.38, yB + rS - 0.08, s * 0.2], 0.05, 0.05, { c: FER2 });
  F.boite("peint", 0.5, 0.56, 0.54, { x: xL, y: yL + 0.3, c: "#2a2826", ch: 0.025 });
  F.boite("fer", 0.06, 0.6, 0.58, { x: xL + 0.27, y: yL + 0.3, c: FER, ch: 0.012 });
  F.tour("lueur", [[0.2, 0, "#f2b45a"], [0.17, 0.035, "#ffd27c"], [0, 0.04, "#ffe7a0"]], { axe: "x", x: xL + 0.3, y: yL + 0.3, segs: 20 });
  F.anneau("fer", 0.23, 0.195, 0.05, { x: xL + 0.31, y: yL + 0.3, axe: "x", c: ACIER, segs: 24 });
  F.dans(xL, yL + 0.58, 0, 0, Math.PI / 4, 0);
  F.tour("peint", [[0.42, 0, FER, true], [0.42, 0.035, FER, true], [0.12, 0.2, "#2a2826", true], [0.075, 0.22, "#2a2826"], [0.075, 0.32, FER], [0.12, 0.34, FER, true], [0.11, 0.37, FER, true], [0, 0.39, FER]], { segs: 4 });
  F.sors();
  F.tube("fer", lisser([[xL - 0.2, yL + 0.82, 0, 0.012], [xL, yL + 0.93, 0, 0.012], [xL + 0.2, yL + 0.82, 0, 0.012]], 3), { c: FER, cotes: 5 });
  // La cloche sur son étrier, le dôme à sable, le dôme de vapeur avec ses soupapes et le sifflet.
  for (const s of [-1, 1]) F.poutre("fer", [1.72, yB + rB - 0.02, s * 0.2], [1.72, yB + rB + 0.46, s * 0.17], 0.05, 0.035, { c: FER });
  F.poutre("fer", [1.72, yB + rB + 0.46, -0.2], [1.72, yB + rB + 0.46, 0.2], 0.05, 0.04, { c: FER });
  F.tour("laiton", [[0, yB + rB + 0.13, LAITON], [0.12, yB + rB + 0.13, LAITON, true], [0.16, yB + rB + 0.14, LAITON, true], [0.15, yB + rB + 0.19], [0.11, yB + rB + 0.31], [0.095, yB + rB + 0.4], [0.05, yB + rB + 0.45], [0, yB + rB + 0.46]], { x: 1.72, segs: 16 });
  const dome = (x, r, h) => F.tour("peint", [
    [r + 0.14, yB + rB - 0.22, TOLE, true], [r + 0.1, yB + rB - 0.04, TOLE, true], [r + 0.02, yB + rB + 0.03, TOLE, true], [r, yB + rB + 0.06, TOLE, true],
    [r, yB + rB + h * 0.66, TOLE, true], [r + 0.022, yB + rB + h * 0.67, LAITON, true], [r + 0.022, yB + rB + h * 0.72, LAITON, true], [r * 0.97, yB + rB + h * 0.73, TOLE, true],
    [r * 0.8, yB + rB + h * 0.9, TOLE], [r * 0.45, yB + rB + h * 0.985, TOLE], [0, yB + rB + h, TOLE],
  ], { x, segs: 24 });
  dome(1.05, 0.3, 0.6);
  dome(-0.45, 0.34, 0.7);
  for (const s of [-1, 1]) F.tour("laiton", [[0.045, yB + rB + 0.66, LAITON, true], [0.045, yB + rB + 0.8, LAITON, true], [0.06, yB + rB + 0.81, LAITON, true], [0.06, yB + rB + 0.84], [0, yB + rB + 0.85]], { x: -0.45, z: s * 0.1, segs: 10 });
  F.tour("laiton", [[0.035, yB + rB + 0.6, LAITON], [0.035, yB + rB + 0.84, LAITON, true], [0.055, yB + rB + 0.85, LAITON, true], [0.05, yB + rB + 1.0], [0.03, yB + rB + 1.04], [0.01, yB + rB + 1.08], [0, yB + rB + 1.09]], { x: -0.62, segs: 12 });
  // Le foyer, entre les longerons, sous la chaudière.
  F.boite("peint", 1.4, 1.0, 0.94, { x: -1.92, y: 1.55, c: TOLE, ch: 0.04 });

  // La cabine : du bois sang-de-bœuf, des planches debout en bas, de grandes baies ouvertes, la façade autour de la chaudière, un toit cintré qui déborde.
  const xC = -2.75, lC = 1.94, y0 = 1.62, hC = 2.0, zC = 1.08, xCr = xC - lC / 2, xCf = xC + lC / 2;
  F.boite("bois", lC + 0.36, 0.06, 2.3, { x: xC - 0.1, y: y0 - 0.03, c: "#3a2a1e", fil: "x", ch: 0.008 });
  for (const s of [-1, 1]) {
    planches(F, "bois", xCr, xCf, y0 - 0.14, y0 + 0.95, s * (zC + 0.026), s, CAB, { large: 0.12 });
    F.boite("bois", lC, 1.09, 0.04, { x: xC, y: y0 + 0.405, z: s * (zC - 0.005), c: nuance(CAB, 0.62), ch: 0.004 });
    F.boite("bois", lC + 0.05, 0.05, 0.11, { x: xC, y: y0 + 0.975, z: s * (zC + 0.01), c: nuance(CAB, 0.72), ch: 0.008 });
    for (const [x, w] of [[xCr + 0.06, 0.12], [xC + 0.04, 0.1], [xCf - 0.06, 0.12]]) F.boite("bois", w, hC - 0.95, 0.08, { x, y: y0 + 0.95 + (hC - 0.95) / 2, z: s * zC, c: nuance(CAB, 0.92), fil: "y", ch: 0.01 });
    F.boite("bois", lC, 0.26, 0.07, { x: xC, y: y0 + hC - 0.13, z: s * zC, c: CAB, ch: 0.01 });
    // La main montoire et les deux marches, à l'arrière.
    F.poutre("laiton", [xCr - 0.07, y0 + 1.25, s * (zC + 0.08)], [xCr - 0.07, y0 - 0.3, s * (zC + 0.08)], 0.024, 0.024, { c: LAITON });
    for (const y of [0.82, 0.42]) F.boite("fer", 0.42, 0.03, 0.22, { x: xCr + 0.2, y, z: s * 1.18, c: FER2, ch: 0.004 });
    F.poutre("fer", [xCr + 0.2, 1.56, s * 1.24], [xCr + 0.2, 0.4, s * 1.24], 0.05, 0.016, { c: FER2 });
    // La façade : les côtés, au-delà de la chaudière, avec leur fenêtre.
    F.boite("bois", 0.06, 1.0, zC - 0.7, { x: xCf, y: y0 + 0.5, z: (s * (0.7 + zC)) / 2, c: CAB, ch: 0.008 });
    F.boite("bois", 0.06, hC - 1.62, zC - 0.7, { x: xCf, y: y0 + 1.62 + (hC - 1.62) / 2, z: (s * (0.7 + zC)) / 2, c: CAB, ch: 0.008 });
    for (const z of [0.73, zC - 0.03]) F.boite("bois", 0.07, 0.64, 0.06, { x: xCf, y: y0 + 1.31, z: s * z, c: nuance(CAB, 0.8), ch: 0.008 });
    // Les sièges du mécanicien et du chauffeur.
    F.boite("bois", 0.5, 0.06, 0.34, { x: xC - 0.25, y: y0 + 0.9, z: s * 0.86, c: "#4a2c18", ch: 0.01 });
    F.boite("cuir", 0.46, 0.06, 0.3, { x: xC - 0.25, y: y0 + 0.95, z: s * 0.86, c: "#3a2418", ch: 0.02 });
  }
  // Le haut de la façade, et autour de la chaudière : une plaque percée d'un vrai rond.
  {
    const Z = 0.7, yH = y0 + hC, rT = rB + 0.006, phis = [];
    for (let k = 0; k < 40; k += 1) phis.push(-Math.PI + (k / 40) * Math.PI * 2);
    for (const s of [-1, 1]) phis.push(Math.atan2(s * Z, yH - yB), Math.atan2(s * Z, y0 - yB));
    phis.sort((a, b) => a - b);
    phis.push(phis[0] + Math.PI * 2);
    const anneauCercle = [], bordRect = [];
    for (const p of phis) {
      const sz = Math.sin(p), cy = Math.cos(p);
      let t = 1e9;
      if (Math.abs(sz) > 1e-6) t = Math.min(t, Z / Math.abs(sz));
      if (cy > 1e-6) t = Math.min(t, (yH - yB) / cy);
      if (cy < -1e-6) t = Math.min(t, (y0 - yB) / cy);
      const r = Math.min(rT, t);
      anneauCercle.push([sz * r, yB + cy * r]);
      bordRect.push([sz * t, yB + cy * t]);
    }
    for (const [x, sens, c] of [[xCf + 0.03, 1, CAB], [xCf - 0.03, -1, nuance(CAB, 0.6)]]) {
      nappeVers(F, "bois", [anneauCercle.map(([z, y]) => [x, y, z]), bordRect.map(([z, y]) => [x, y, z])], [sens, 0, 0], { c });
    }
  }
  // Le fond de la chaudière : la porte du foyer et sa lueur, les manomètres, le régulateur, le levier de marche.
  F.boite("fer", 0.05, 0.34, 0.46, { x: xAr - 0.025, y: yB - 0.36, c: FER2, ch: 0.01 });
  F.boite("lueur", 0.012, 0.04, 0.3, { x: xAr - 0.055, y: yB - 0.36, c: "#ff8a3a", ch: 0 });
  for (const s of [-1, 1]) F.tour("laiton", miroirProfil([[0, 0, LAITON], [0.085, 0, LAITON, true], [0.085, 0.04, LAITON, true], [0.07, 0.045, "#ece4c8", true], [0, 0.045, "#ece4c8"]]), { axe: "x", x: xAr - 0.02, y: yB + 0.32, z: s * 0.22, segs: 14 });
  F.dans(xAr, 0, 0, 0, Math.PI, 0);
  F.poutre("laiton", [0.04, yB + 0.12, 0.08], [0.46, yB + 0.2, 0.36], 0.03, 0.03, { c: LAITON });
  F.sors();
  F.poutre("fer", [xC + 0.32, y0, -0.56], [xC + 0.18, y0 + 1.25, -0.56], 0.045, 0.03, { c: ACIER });
  // Le toit cintré : dessus, dessous, et ses chants ; une petite lucarne d'aération.
  {
    const xs = [xCr - 0.42, xCr - 0.2, xC, xCf + 0.06, xCf + 0.24], Zt = zC + 0.2, y0t = y0 + hC - 0.085;
    const prof = (x) => { const l = []; for (let j = 0; j <= 16; j += 1) { const z = -Zt + (2 * Zt * j) / 16; l.push([x, y0t + 0.27 * Math.pow(Math.max(0, 1 - (z / Zt) ** 2), 0.6), z]); } return l; };
    const haut = xs.map(prof), bas = haut.map((l) => l.map(([x, y, z]) => [x, y - 0.045, z]));
    nappeVers(F, "peint", haut, [0, 1, 0], { c: "#2b2723" });
    nappeVers(F, "peint", bas, [0, -1, 0], { c: "#5a3a22" });
    for (const j of [0, 16]) nappeVers(F, "peint", [haut.map((l) => l[j]), bas.map((l) => l[j])], [0, 0, j ? 1 : -1], { c: "#1e1b18" });
    nappeVers(F, "peint", [haut[0], bas[0]], [-1, 0, 0], { c: "#1e1b18" });
    nappeVers(F, "peint", [haut.at(-1), bas.at(-1)], [1, 0, 0], { c: "#1e1b18" });
    F.boite("peint", 0.5, 0.1, 0.5, { x: xC, y: y0t + 0.3, c: "#2b2723", ch: 0.02 });
    F.boite("peint", 0.6, 0.03, 0.6, { x: xC, y: y0t + 0.36, c: "#1e1b18", ch: 0.008 });
  }

  // Le bogie de tête : son châssis ; ses roues à rayons, elles, tournent.
  F.dans(2.55, 0, 0);
  for (const s of [-1, 1]) {
    const z = s * (ECART + 0.18);
    F.tube("fer", [[-0.78, 0.47, z, 0.02], [-0.58, 0.47, z, 0.02], [-0.3, 0.68, z, 0.02], [0.3, 0.68, z, 0.02], [0.58, 0.47, z, 0.02], [0.78, 0.47, z, 0.02]], { c: FER, cotes: 4, ecr: 0.5, haut: [0, 0, 1] });
    for (const e of [-1, 1]) F.boite("fer", 0.2, 0.2, 0.13, { x: e * 0.575, y: 0.4, z, c: "#3a3c41", ch: 0.016 });
    for (let k = 0; k < 4; k += 1) F.boite("fer", 0.4 - k * 0.07, 0.018, 0.08, { y: 0.56 + k * 0.022, z, c: k % 2 ? FER : FER2, ch: 0.003 });
  }
  F.boite("fer", 0.3, 0.14, 1.9, { y: 0.78, c: FER2, ch: 0.012 });
  F.sors();
  for (const e of [-1, 1]) {
    const w = essieuRayons(0.4, { rayons: 10 });
    w.position.set(2.55 + e * 0.575, 0.4, 0);
    roues.push(w);
    g.add(w);
  }
  F.finir(g);

  // Les plaques peintes : le 11 sur les flancs de la lanterne, au milieu de la porte, sur la cabine.
  const toile = K.peinture(768, 256, (x, W, H) => {
    const ecrire = (cx, fond, rond) => {
      x.fillStyle = fond;
      x.fillRect(cx - 128, 0, 256, H);
      x.strokeStyle = ORANGE;
      x.lineWidth = 8;
      if (rond) { x.beginPath(); x.arc(cx, 128, 112, 0, Math.PI * 2); x.stroke(); }
      else x.strokeRect(cx - 112, 16, 224, H - 32);
      x.fillStyle = ORANGE;
      x.font = POLICE_TRAIN.replace("VAR", "170px");
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText("11", cx, H / 2 + 8);
    };
    ecrire(128, "#1d1c1b", true);
    ecrire(384, "#1d1c1b", false);
    // Sur la cabine, le 11 est peint à même les planches, avec un filet d'ombre.
    x.clearRect(512, 0, 256, H);
    x.fillStyle = "#2a120a";
    x.fillText("11", 646, H / 2 + 14);
    x.fillStyle = ORANGE;
    x.fillText("11", 640, H / 2 + 8);
  });
  ecriteaux(g, toile, [
    { w: 0.27, h: 0.27, rond: true, uv: [0, 0, 1 / 3, 1], p: [xAv + 0.172, yB, 0], ry: Math.PI / 2 },
    { w: 0.3, h: 0.3, uv: [1 / 3, 0, 2 / 3, 1], p: [xL, yL + 0.3, 0.272] },
    { w: 0.3, h: 0.3, uv: [1 / 3, 0, 2 / 3, 1], p: [xL, yL + 0.3, -0.272], ry: Math.PI },
    { w: 0.6, h: 0.6, uv: [2 / 3, 0, 1, 1], p: [xC + 0.1, y0 + 0.45, zC + 0.04] },
    { w: 0.6, h: 0.6, uv: [2 / 3, 0, 1, 1], p: [xC + 0.1, y0 + 0.45, -zC - 0.04], ry: Math.PI },
  ]);

  // Les grandes roues motrices : elles tournent, avec leur contrepoids et leur maneton.
  for (const x of xM) {
    const w = essieuRayons(RM, { rayons: 14, contrepoids: true, maneton: 0.34 });
    w.position.set(x, RM, 0);
    roues.push(w);
    g.add(w);
  }

  // Les bielles, à part : elles bougent avec les roues.
  const B = [];
  for (const s of [-1, 1]) {
    const dec = s > 0 ? 0 : Math.PI / 2;
    const couplage = new Fabrique(), motrice = new Fabrique(), crosse = new Fabrique();
    const z = s * (ECART + 0.27);
    // La bielle d'accouplement : elle relie les deux grandes roues ; ses têtes rondes.
    couplage.boite("fer", xM[0] - xM[1], 0.08, 0.036, { x: 0, z, c: ACIER, ch: 0.012 });
    for (const e of [-1, 1]) couplage.tour("fer", [[0, -0.022, ACIER], [0.085, -0.022, ACIER, true], [0.085, 0.022, ACIER, true], [0, 0.022, ACIER]], { axe: "z", x: (e * (xM[0] - xM[1])) / 2, z, segs: 14 });
    // La bielle motrice : de la crosse à la roue de devant.
    motrice.boite("fer", 1.25, 0.09, 0.036, { x: 1.25 / 2, z: z + s * 0.05, c: ACIER, ch: 0.012 });
    motrice.tour("fer", [[0, -0.022, ACIER], [0.095, -0.022, ACIER, true], [0.095, 0.022, ACIER, true], [0, 0.022, ACIER]], { axe: "z", z: z + s * 0.05, segs: 14 });
    motrice.boite("fer", 0.14, 0.13, 0.05, { x: 1.25, z: z + s * 0.05, c: ACIER, ch: 0.014 });
    // La crosse et sa tige de piston.
    crosse.boite("fer", 0.26, 0.2, 0.09, { z: s * 1.0, c: FER, ch: 0.018 });
    crosse.tube("fer", [[0.1, 0, s * 1.0, 0.026], [1.1, 0, s * 1.0, 0.026]], { c: "#b0b4ba", cotes: 8, bouts: false });
    const gC = couplage.finir(), gM = motrice.finir(), gX = crosse.finir();
    for (const o of [gC, gM, gX]) { o.userData.vivant = true; g.add(o); }
    B.push({ gC, gM, gX, dec });
  }
  // essieux : où roulent ses roues, le long d'elle (le son claque à chaque joint des rails sous chacun, sons.js) ; cheminee : d'où part l'échappement.
  g.userData = { roues, bielles: B, xM, RM, manivelle: 0.34, longueur: 8.3, avant: 4.5, essieux: [2.55 + 0.575, 2.55 - 0.575, ...xM], cheminee: 2.62 };
  const yCrosse = 1.08;
  g.userData.maj = (angle) => {
    for (const b of B) {
      const a = angle + b.dec;
      const cx = Math.cos(a) * 0.34, cy = Math.sin(a) * 0.34;
      b.gC.position.set((xM[0] + xM[1]) / 2 + cx, RM + cy, 0);
      // La crosse coulisse sur sa glissière ; la bielle la relie au maneton.
      const px = xM[0] + cx, py = RM + cy;
      const L = 1.25, dy = yCrosse - py;
      const xc = px + Math.sqrt(Math.max(0.01, L * L - dy * dy));
      b.gX.position.set(xc, yCrosse, 0);
      b.gM.position.set(px, py, 0);
      b.gM.rotation.z = Math.atan2(dy, xc - px);
    }
  };
  g.userData.maj(0);
  return g;
}

/* ---------------------------------------------------------------------------------------- le tender */
export function tender() {
  const g = new THREE.Group();
  g.name = "tender";
  const F = new Fabrique();
  const L = 5.1, y = 1.2, h = 1.08, z = 1.2, TEND = "#2e3134";
  // Le châssis et les traverses de tête.
  F.boite("bois", L + 0.2, 0.16, 2.46, { y: y - 0.06, c: "#2e2620", fil: "x", ch: 0.012 });
  for (const e of [-1, 1]) F.boite("peint", 0.16, 0.3, 2.5, { x: e * (L / 2 + 0.08), y: y - 0.12, c: e < 0 ? ROUILLE : FER, ch: 0.014 });
  // La caisse à eau, en fer à cheval : ses flancs, leurs couvre-joints rivés, le rebord évasé qui retient le bois.
  for (const s of [-1, 1]) {
    F.boite("peint", L, h, 0.05, { y: y + h / 2, z: s * z, c: TEND, ch: 0.012 });
    for (let k = 0; k <= 10; k += 1) F.boite("peint", 0.05, h - 0.04, 0.018, { x: -L / 2 + 0.06 + (k * (L - 0.12)) / 10, y: y + h / 2, z: s * (z + 0.03), c: nuance(TEND, 1.18), ch: 0.004 });
    for (let k = 0; k <= 20; k += 1) for (const yy of [y + 0.08, y + h - 0.06]) F.boule("fer", 0.013, { x: -L / 2 + 0.06 + k * ((L - 0.12) / 20), y: yy, z: s * (z + 0.03), c: "#202326", segs: 3 });
    F.boite("peint", L + 0.04, 0.24, 0.03, { y: y + h + 0.1, z: s * (z + 0.05), rx: s * 0.5, c: nuance(TEND, 0.82), ch: 0.006 });
    // L'avant de la caisse : les deux bras du fer à cheval, leurs coffres à outils.
    F.boite("peint", 0.05, h, 0.7, { x: L / 2, y: y + h / 2, z: s * 0.85, c: TEND, ch: 0.01 });
    F.boite("peint", L - 1.3, 0.04, 0.7, { x: 0.65, y: y + h, z: s * 0.85, c: nuance(TEND, 0.9), ch: 0.006 });
    F.boite("bois", 0.5, 0.3, 0.55, { x: L / 2 - 0.35, y: y + h + 0.15, z: s * 0.85, c: "#4a3220", ch: 0.02 });
    F.boite("fer", 0.52, 0.03, 0.57, { x: L / 2 - 0.35, y: y + h + 0.31, z: s * 0.85, c: FER, ch: 0.006 });
    // Le marchepied et sa poignée, devant.
    F.boite("fer", 0.34, 0.03, 0.2, { x: 2.0, y: 0.72, z: s * 1.24, c: FER2, ch: 0.004 });
    F.poutre("fer", [2.0, 1.1, s * 1.24], [2.0, 0.72, s * 1.24], 0.05, 0.016, { c: FER2 });
    F.poutre("laiton", [L / 2 - 0.04, y + h + 0.2, s * (z + 0.07)], [L / 2 - 0.04, y + 0.1, s * (z + 0.07)], 0.022, 0.022, { c: LAITON });
  }
  F.boite("peint", 0.05, h, 2 * z + 0.05, { x: -L / 2, y: y + h / 2, c: TEND, fil: "z", ch: 0.012 });
  F.boite("peint", 0.03, 0.24, 2 * z + 0.12, { x: -L / 2 - 0.05, y: y + h + 0.1, rz: 0.5, c: nuance(TEND, 0.82), ch: 0.006 });
  F.boite("peint", 0.05, 0.42, 1.0, { x: L / 2, y: y + 0.21, c: TEND, ch: 0.008 });
  // Le pont arrière, sa trappe à eau ; l'échelle et le fanal de queue.
  F.boite("peint", 1.3, 0.04, 1.0, { x: -L / 2 + 0.65, y: y + h, c: nuance(TEND, 0.9), ch: 0.006 });
  F.tour("fer", [[0.3, y + h, FER, true], [0.3, y + h + 0.1, FER, true], [0.26, y + h + 0.11, FER2, true], [0, y + h + 0.12, FER2]], { x: -1.95, segs: 14 });
  for (const zz of [0.42, 0.78]) F.tube("fer", [[-L / 2 - 0.08, y + h + 0.05, zz, 0.014], [-L / 2 - 0.08, y - 0.05, zz, 0.014]], { c: FER, cotes: 5 });
  for (let k = 0; k < 4; k += 1) F.tube("fer", [[-L / 2 - 0.08, y + 0.12 + k * 0.26, 0.42, 0.012], [-L / 2 - 0.08, y + 0.12 + k * 0.26, 0.78, 0.012]], { c: FER, cotes: 4 });
  F.boite("peint", 0.2, 0.26, 0.2, { x: -L / 2 + 0.05, y: y + h + 0.24, z: -0.95, c: "#2a2826", ch: 0.02 });
  F.boite("lueur", 0.02, 0.12, 0.12, { x: -L / 2 - 0.055, y: y + h + 0.24, z: -0.95, c: "#e0503a", ch: 0 });
  F.boite("fer", 0.3, 0.12, 0.14, { x: -L / 2 - 0.25, y: 0.96, c: FER2, ch: 0.012 });
  // Le frein à main, à l'avant.
  F.tube("fer", [[L / 2 - 0.12, y, 1.0, 0.018], [L / 2 - 0.12, y + h + 0.45, 1.0, 0.018]], { c: FER, cotes: 6 });
  F.anneau("fer", 0.17, 0.15, 0.025, { x: L / 2 - 0.12, y: y + h + 0.45, z: 1.0, axe: "y", c: FER, segs: 20 });
  for (let k = 0; k < 2; k += 1) { const a = (k * Math.PI) / 2; F.poutre("fer", [L / 2 - 0.12 - Math.cos(a) * 0.15, y + h + 0.45, 1.0 - Math.sin(a) * 0.15], [L / 2 - 0.12 + Math.cos(a) * 0.15, y + h + 0.45, 1.0 + Math.sin(a) * 0.15], 0.02, 0.02, { c: FER }); }
  // Les bûches : la provision de bois, rangée par rangée, les bouts coupés plus clairs.
  const piles = [];
  for (let c = 0; c < 4; c += 1) {
    for (let i = 0; i < 14 - c * 2; i += 1) {
      const x = -1.3 + (i + c * 0.5) * 0.235 + ((i * 0.37) % 1) * 0.04;
      piles.push([x, y + h - 0.08 + c * 0.19, 0.095 + ((i * 3 + c) % 5) * 0.007]);
    }
  }
  piles.forEach(([x, yy, r], i) => {
    const lg = 0.92 + ((i * 0.618) % 1) * 0.12;
    const t = nuance("#4a3424", 0.8 + ((i * 0.37) % 1) * 0.4);
    for (const s of [-1, 1]) F.tube("bois", [[x, yy, s * 0.02, r], [x + 0.02, yy, s * lg, r * 0.96]], { c: t, cotes: 7, bouts: true, couleurs: [t, "#a8835a"] });
  });
  bogie(F, 1.55, { empat: 1.2, r: 0.42 });
  bogie(F, -1.55, { empat: 1.2, r: 0.42 });
  F.finir(g);
  // Le nom de la ligne, sur les flancs.
  const toile = K.peinture(1024, 128, (x, W, H) => {
    x.strokeStyle = "#b8853a";
    x.lineWidth = 5;
    x.strokeRect(10, 10, W - 20, H - 20);
    x.fillStyle = "#d9a24a";
    x.font = POLICE_TRAIN.replace("VAR", "78px");
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText("KAF  EXPRESS", W / 2, H / 2 + 4);
  });
  ecriteaux(g, toile, [
    { w: 2.4, h: 0.3, uv: [0, 0, 1, 1], p: [0.1, y + 0.56, z + 0.045] },
    { w: 2.4, h: 0.3, uv: [0, 0, 1, 1], p: [0.1, y + 0.56, -z - 0.045], ry: Math.PI },
  ]);
  g.userData = { roues: [], longueur: L + 0.5, essieux: [1.55 + 0.6, 1.55 - 0.6, -1.55 + 0.6, -1.55 - 0.6] };
  return g;
}

/* ---------------------------------------------------------------------------------------- les voitures : la coque commune, le fourgon, la voiture de voyageurs */
const LV = 12.4, ZV = 1.36, YP = 1.3, YM = 3.3;
// La section du toit à lanterneau, d'un côté (z ≥ 0), de l'égout au faîte : [z, hauteur au-dessus de YM]. Les points doublés font les arêtes vives.
// 0-5 : le bas-toit ; 6-7 : la paroi du lanterneau (ses petites vitres) ; 8-9 : le débord du lanterneau ; 10-15 : le dessus.
const SEC = (() => {
  const s = [];
  for (let k = 0; k <= 5; k += 1) { const z = 1.5 - (k / 5) * 0.57, u = (z - 0.93) / 0.57; s.push([z, 0.355 * Math.sqrt(Math.max(0, 1 - u * u))]); }
  s.push([0.93, 0.355], [0.93, 0.685], [0.93, 0.685], [0.99, 0.675]);
  for (let k = 0; k <= 5; k += 1) { const z = 0.99 * (1 - k / 5), u = z / 0.99; s.push([z, 0.675 + 0.275 * Math.sqrt(Math.max(0, 1 - u * u))]); }
  return s;
})();
// La normale de la section en chaque point (côté dehors), pour bomber les couvre-joints.
const NORM_SEC = SEC.map((p, j) => {
  const a = j > 0 && !(SEC[j - 1][0] === p[0] && SEC[j - 1][1] === p[1]) ? SEC[j - 1] : p;
  const b = j < SEC.length - 1 && !(SEC[j + 1][0] === p[0] && SEC[j + 1][1] === p[1]) ? SEC[j + 1] : p;
  const dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1;
  return [dy / l, -dz / l];
});
// Les couvre-joints de la tôle : sur le bas-toit et sur le dessus, pas sur la paroi vitrée.
const JOINT = SEC.map((p, j) => (j === 0 || (j >= 6 && j <= 10) ? 0 : 1));
const XS = LV / 2, POINTE = XS + 0.85, XB = XS - 0.12;
const yCapot = (z) => -0.05 + 0.55 * Math.sqrt(Math.max(0, 1 - (z / 1.5) ** 2));
// Un point du toit : sur la caisse, le lanterneau plein ; au-dessus des plateformes, il s'abaisse et le toit plonge en capot (le « bec de canard » de RDR1).
function pointToit(x, j, s, bosse = 0) {
  const [z, y] = SEC[j], k = lisse((Math.abs(x) - XB) / (POINTE - XB));
  let zz = z * (1 - 0.03 * k), yy = y + (yCapot(z) - y) * k;
  if (bosse) { const f = JOINT[j] * bosse * 0.016; zz += NORM_SEC[j][0] * f; yy += NORM_SEC[j][1] * f; }
  return [x, YM + yy, s * zz];
}
const PAS_JOINT = 0.64, NJ = 19;
const xJoint = (k) => (k - (NJ - 1) / 2) * PAS_JOINT;
/* La moitié d'un toit (côté s) : une vraie dalle fermée. Le dessus et ses couvre-joints, le dessous (le plafond dedans, la sous-face du capot dehors),
   le chant de l'égout et celui du bout du capot, la gouttière ; les petites vitres du lanterneau ; dedans, les courbes du plafond. */
function toit(F, s, o = {}) {
  const { cle = "peint", cleDedans = "mat", dedans = false, cVitre = "#5a4a32", vitre = "verre" } = o;
  const E = 0.045;
  // Les rangées du dessus : les capots, puis la caisse avec ses couvre-joints.
  const capot = []; for (let k = 8; k >= 1; k -= 1) capot.push(XB + ((POINTE - XB) * k) / 8);
  const rangs = capot.map((x) => [-x, 0]);
  rangs.push([-XB, 0]);
  for (let k = 0; k < NJ; k += 1) { const x = xJoint(k); rangs.push([x - 0.035, 0], [x - 0.014, 1], [x + 0.014, 1], [x + 0.035, 0]); }
  rangs.push([XB, 0], ...capot.slice().reverse().map((x) => [x, 0]));
  const dessus = rangs.map(([x, b]) => SEC.map((_, j) => pointToit(x, j, s, b)));
  nappeVers(F, cle, dessus, [0, 1, 0], { couleur: (i, j) => (j >= 6 && j <= 7 ? nuance(TOIT, 1.25) : rangs[i][1] ? nuance(TOIT, 1.2) : TOIT) });
  // Le dessous : moins de rangées ; le plafond s'arrête au droit des pignons, la sous-face du capot commence.
  const rangsB = [...capot.map((x) => -x), -(XS + 0.02), -(XS - 0.02), -XB, XB, XS - 0.02, XS + 0.02, ...capot.slice().reverse()];
  const sous = rangsB.map((x) => SEC.map((_, j) => { const p = pointToit(x, j, s); return [p[0], p[1] - E, p[2]]; }));
  const couleurDessous = (i, j) => {
    if (!dedans || Math.abs(rangsB[i]) > XS) return "#4e3624";
    return j >= 6 && j <= 9 ? "#7a4a26" : j > 9 ? "#ddc9a0" : "#cfb98d";
  };
  nappeVers(F, cleDedans, sous, [0, -1, 0], { couleur: couleurDessous });
  // Les chants : l'égout, et le bout de chaque capot ; un jonc roulé le long du bout, une gouttière le long de l'égout.
  nappeVers(F, cle, [rangsB.map((x) => pointToit(x, 0, s)), sous.map((l) => l[0])], [0, 0, s], { c: nuance(TOIT, 0.8) });
  for (const e of [-1, 1]) {
    const i = e < 0 ? 0 : rangsB.length - 1;
    const bord = SEC.map((_, j) => pointToit(e * POINTE, j, s));
    nappeVers(F, cle, [bord, sous[i]], [e, 0, 0], { c: nuance(TOIT, 0.8) });
    F.tube(cle, bord.filter((p, j) => j === 0 || p[1] !== bord[j - 1][1] || p[2] !== bord[j - 1][2]).map((p) => [p[0] + e * 0.005, p[1] - 0.012, p[2], 0.024]), { c: nuance(TOIT, 0.7), cotes: 5 });
  }
  F.tube(cle, [[-XB, YM - 0.025, s * 1.5, 0.02], [XB, YM - 0.025, s * 1.5, 0.02]], { c: nuance(TOIT, 0.7), cotes: 5 });
  // Les petites vitres du lanterneau, une case sur deux.
  for (let k = 0; k < NJ - 1; k += 2) {
    const xc = (xJoint(k) + xJoint(k + 1)) / 2;
    if (Math.abs(xc) > XB - 0.4) continue;
    F.boite(vitre, 0.4, 0.2, 0.026, { x: xc, y: YM + 0.52, z: s * 0.93, c: cVitre, ch: 0.006 });
  }
  if (dedans) {
    // Dedans, les courbes du plafond, de bois sombre, au droit des trumeaux.
    for (let k = 0; k <= 11; k += 1) {
      const x = (k - 5.5) * PAS_RANG;
      const bas = [1, 2, 3, 4, 5].map((j) => { const p = pointToit(x, j, s); return [x, p[1] - E - 0.014, s * Math.min(Math.abs(p[2]), ZV - 0.05), 0.022]; });
      const haut = [10, 11, 12, 13, 14, 15].map((j) => { const p = pointToit(x, j, s); return [x, p[1] - E - 0.014, s * Math.min(Math.abs(p[2]), 0.91), 0.022]; });
      F.tube("bois", bas, { c: "#6b4226", cotes: 4 });
      F.tube("bois", haut, { c: "#6b4226", cotes: 4 });
    }
  }
}
// Le pignon au-dessus de la porte, sous le toit : il ferme le haut de la caisse jusqu'au plafond (plus de jour entre la caisse et le toit).
function pignons(F, c, cDedans) {
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) {
      const yD = (z) => {
        // Sous le dessus du lanterneau tant qu'on est dedans, sous le bas-toit au-delà.
        const deck = 0.675 + 0.275 * Math.sqrt(Math.max(0, 1 - (z / 0.99) ** 2)), bas = 0.355 * Math.sqrt(Math.max(0, 1 - ((z - 0.93) / 0.57) ** 2));
        const y = z < 0.93 ? deck : bas, k = lisse((XS - XB) / (POINTE - XB));
        return YM + y + (yCapot(z) - y) * k - 0.045 + 0.02;
      };
      const zs = [0, 0.25, 0.48, 0.66, 0.8, 0.9, 0.929, 0.931, 1.04, 1.16, 1.27, ZV];
      for (let i = 0; i < zs.length - 1; i += 1) {
        const za = zs[i], zb = zs[i + 1];
        const ya = yD(za), yb = yD(zb);
        for (const [x, sens, coul] of [[e * (XS + 0.03), e, c], [e * (XS - 0.03), -e, cDedans]]) {
          quadVers(F, "bois", [x, YM - 0.02, s * za], [x, YM - 0.02, s * zb], [x, yb, s * zb], [x, ya, s * za], coul, [sens, 0, 0]);
        }
      }
    }
  }
}
// Sous la caisse : les longerons, les tirants à contre-fiche, le réservoir, le coffre.
function dessous(F) {
  for (const s of [-1, 1]) {
    F.boite("bois", LV + 1.5, 0.22, 0.12, { y: YP - 0.18, z: s * (ZV - 0.04), c: "#2a1d14", ch: 0.012 });
    F.tube("fer", [[-5.0, YP - 0.2, s * 0.62, 0.016], [-1.8, YP - 0.74, s * 0.62, 0.016], [1.8, YP - 0.74, s * 0.62, 0.016], [5.0, YP - 0.2, s * 0.62, 0.016]], { c: FER, cotes: 5 });
    for (const x of [-1.8, 1.8]) F.boite("fer", 0.06, 0.5, 0.06, { x, y: YP - 0.5, z: s * 0.62, c: FER2, ch: 0.006 });
    for (const e of [-1, 1]) {
      // Le marchepied, trois marches sous la plateforme : on monte depuis le quai.
      for (const [k, y] of [[0, YP - 0.24], [1, YP - 0.54], [2, YP - 0.84]]) F.boite("bois", 0.64, 0.035, 0.24 + 0.05 * k, { x: e * (LV / 2 + 0.44), y, z: s * (1.32 + k * 0.03), c: "#3a2a1e", fil: "x", ch: 0.004 });
      F.poutre("fer", [e * (LV / 2 + 0.1), YP - 0.1, s * 1.44], [e * (LV / 2 + 0.1), YP - 0.86, s * 1.42], 0.05, 0.014, { c: FER2 });
      F.poutre("fer", [e * (LV / 2 + 0.78), YP - 0.1, s * 1.44], [e * (LV / 2 + 0.78), YP - 0.86, s * 1.42], 0.05, 0.014, { c: FER2 });
    }
  }
  for (const x of [-3, 0, 3]) F.boite("bois", 0.16, 0.14, 2.6, { x, y: YP - 0.3, c: "#2a1d14", fil: "z", ch: 0.01 });
  F.tour("fer", [[0.2, -0.75, FER2, true], [0.22, -0.73, FER], [0.22, 0.73, FER], [0.2, 0.75, FER2, true], [0, 0.75, FER2]], { axe: "x", y: YP - 0.64, z: 0.1, segs: 14 });
  F.boite("bois", 0.9, 0.34, 0.5, { x: 1.2, y: YP - 0.52, z: -0.4, c: "#3a2a1e", ch: 0.02 });
}
// Les deux plateformes : le plancher, les grilles, la balustrade, les rampes, le frein à main, l'attelage à maillon.
function plateformes(F, c) {
  for (const e of [-1, 1]) {
    F.dans((e * (LV + 0.86)) / 2, 0, 0);
    for (let i = 0; i < 9; i += 1) F.boite("bois", 0.84, 0.05, (ZV * 2) / 9 - 0.006, { y: YP, z: -ZV + (i + 0.5) * ((ZV * 2) / 9), c: nuance("#6b4a2e", 0.9 + ((i * 0.618) % 1) * 0.2), fil: "x", ch: 0.003 });
    F.boite("bois", 0.14, 0.2, ZV * 2 + 0.06, { x: e * 0.46, y: YP - 0.12, c: "#2a1d14", fil: "z", ch: 0.012 });
    // La grille d'extrémité, en deux moitiés, ouverte au milieu pour passer d'une voiture à l'autre.
    for (const s of [-1, 1]) {
      const z0 = s * 0.42, z1 = s * (ZV - 0.02);
      F.tube("laiton", [[e * 0.4, YP + 1.0, z0, 0.016], [e * 0.4, YP + 1.0, z1, 0.016]], { c: LAITON, cotes: 6 });
      F.tube("fer", [[e * 0.4, YP + 0.5, z0, 0.012], [e * 0.4, YP + 0.5, z1, 0.012]], { c: FER, cotes: 5 });
      for (let k = 0; k <= 5; k += 1) {
        const z = z0 + ((z1 - z0) * k) / 5;
        F.tube("fer", [[e * 0.4, YP + 0.03, z, 0.009], [e * 0.4, YP + 1.0, z, 0.009]], { c: FER, cotes: 4, bouts: false });
      }
      // Les rampes des marches : le laiton qu'on prend pour se hisser.
      F.tube("laiton", lisser([[e * 0.4, YP + 1.0, s * (ZV - 0.02), 0.015], [e * 0.4, YP + 0.6, s * (ZV + 0.03), 0.015], [e * 0.4, YP - 0.78, s * (ZV + 0.04), 0.015]], 2), { c: LAITON, cotes: 6 });
      F.tube("laiton", [[-e * 0.38, YP + 1.3, s * (ZV + 0.04), 0.015], [-e * 0.38, YP - 0.78, s * (ZV + 0.04), 0.015]], { c: LAITON, cotes: 6 });
    }
    // Le frein à main : la colonne, le volant en haut (un par plateforme, au coin opposé).
    const zF = -e * (ZV - 0.22);
    F.tube("fer", [[e * 0.3, YP, zF, 0.02], [e * 0.3, YP + 1.12, zF, 0.018]], { c: FER, cotes: 6 });
    F.anneau("fer", 0.18, 0.155, 0.026, { x: e * 0.3, y: YP + 1.12, z: zF, axe: "y", c: FER, segs: 20 });
    for (let k = 0; k < 2; k += 1) { const a = (k * Math.PI) / 2 + 0.4; F.poutre("fer", [e * 0.3 - Math.cos(a) * 0.16, YP + 1.12, zF - Math.sin(a) * 0.16], [e * 0.3 + Math.cos(a) * 0.16, YP + 1.12, zF + Math.sin(a) * 0.16], 0.022, 0.022, { c: FER }); }
    // L'attelage : la boîte de traction, la tête, et le maillon qui pend d'un côté.
    F.boite("fer", 0.2, 0.14, 0.14, { x: e * 0.56, y: 0.98, c: FER2, ch: 0.014 });
    F.tour("fer", [[0, 0, FER], [0.08, 0, FER, true], [0.1, 0.03, FER], [0.1, 0.12, FER, true], [0, 0.12, FER2]], { axe: "x", x: e > 0 ? 0.6 : -0.72, y: 0.98, segs: 10 });
    if (e > 0) F.tube("fer", [[0.68, 0.98, -0.04, 0.02], [0.86, 0.98, -0.04, 0.02], [0.86, 0.98, 0.04, 0.02], [0.68, 0.98, 0.04, 0.02], [0.68, 0.98, -0.04, 0.02]], { c: ACIER, cotes: 5, bouts: false });
    F.sors();
  }
}
// Le nom peint en lettres d'or sur la planche au-dessus des fenêtres.
function bandeau(g, texte, y = YM - 0.14) {
  const tex = K.peinture(1536, 64, (x, W, H) => {
    x.fillStyle = "#d9b45a";
    x.font = POLICE_TRAIN.replace("VAR", "44px");
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(texte, W / 2, H / 2 + 2);
  });
  const m = K.toon("#ffffff", { map: tex, rugueux: 0.5, encreOk: 0, garde: 1, pied: 0, alphaTest: 0.5 });
  const p = new THREE.PlaneGeometry(7.2, 0.26);
  const out = [];
  for (const s of [-1, 1]) {
    const q = new THREE.Mesh(p, m);
    q.position.set(0, y, s * (ZV + 0.028));
    if (s < 0) q.rotation.y = Math.PI;
    g.add(q);
    out.push(q);
  }
  return out;
}

export function fourgon() {
  const g = new THREE.Group();
  g.name = "fourgon";
  const F = new Fabrique();
  const c = SANG;
  dessous(F);
  plateformes(F, c);
  bogie(F, 4.4);
  bogie(F, -4.4);
  F.boite("bois", LV, 0.06, ZV * 2, { y: YP, c: "#4a3524", ch: 0.006 });
  const yHaut = YM + 0.2;
  for (const s of [-1, 1]) {
    // Les flancs : des planches debout, deux grandes portes à coulisse sur leur rail, deux petites fenêtres grillées, la planche de nom.
    planches(F, "bois", -XS, XS, YP - 0.04, yHaut, s * (ZV + 0.025), s, c);
    F.boite("bois", LV, yHaut - YP, 0.04, { y: (YP + yHaut) / 2, z: s * (ZV - 0.01), c: nuance(c, 0.6), ch: 0.004 });
    F.boite("bois", LV, 0.06, 0.035, { y: YP + 0.02, z: s * (ZV + 0.05), c: nuance(c, 0.75), ch: 0.006 });
    F.boite("bois", LV, 0.05, 0.03, { y: YM - 0.34, z: s * (ZV + 0.045), c: nuance(c, 0.75), ch: 0.006 });
    for (const x of [-2.2, 2.2]) {
      F.boite("bois", 1.5, 1.72, 0.05, { x, y: YP + 0.92, z: s * (ZV + 0.06), c: nuance(c, 0.88), ch: 0.01 });
      for (const xx of [x - 0.7, x + 0.7]) F.boite("bois", 0.08, 1.72, 0.03, { x: xx, y: YP + 0.92, z: s * (ZV + 0.09), c: nuance(c, 0.7), ch: 0.006 });
      F.poutre("bois", [x - 0.66, YP + 0.12, s * (ZV + 0.09)], [x + 0.66, YP + 1.72, s * (ZV + 0.09)], 0.08, 0.02, { c: nuance(c, 0.7) });
      F.boite("fer", 1.6, 0.045, 0.045, { x, y: YP + 1.82, z: s * (ZV + 0.075), c: FER2, ch: 0.004 });
      F.boite("fer", 1.6, 0.03, 0.04, { x, y: YP + 0.04, z: s * (ZV + 0.075), c: FER2, ch: 0.004 });
      F.boite("fer", 0.05, 0.22, 0.04, { x: x + 0.62, y: YP + 0.95, z: s * (ZV + 0.1), c: FER, ch: 0.006 });
    }
    for (const x of [-4.9, 4.9]) {
      F.boite("noir", 0.46, 0.4, 0.02, { x, y: YP + 1.4, z: s * (ZV + 0.04), c: "#0c0e12", ch: 0 });
      F.boite("bois", 0.54, 0.05, 0.04, { x, y: YP + 1.62, z: s * (ZV + 0.05), c: nuance(c, 0.7), ch: 0.006 });
      F.boite("bois", 0.54, 0.05, 0.04, { x, y: YP + 1.18, z: s * (ZV + 0.05), c: nuance(c, 0.7), ch: 0.006 });
      for (let k = 0; k < 4; k += 1) F.tube("fer", [[x - 0.18 + k * 0.12, YP + 1.2, s * (ZV + 0.06), 0.008], [x - 0.18 + k * 0.12, YP + 1.6, s * (ZV + 0.06), 0.008]], { c: FER, cotes: 4, bouts: false });
    }
    toit(F, s, { cle: "peint", cleDedans: "peint", cVitre: "#1a1c20", vitre: "noir" });
  }
  // Les bouts : la porte fermée, les échelles de fer aux coins (on monte au toit comme dans le jeu), les pignons.
  for (const e of [-1, 1]) {
    for (const s of [-1, 1]) F.boite("bois", 0.06, YM - YP + 0.2, ZV - 0.45, { x: e * XS, y: (YM + YP + 0.2) / 2, z: (s * (ZV + 0.45)) / 2, c, fil: "y", ch: 0.008 });
    F.boite("bois", 0.06, YM - YP - 1.9, 0.9, { x: e * XS, y: YP + 1.9 + (YM - YP - 1.9) / 2, c, fil: "z", ch: 0.008 });
    F.boite("bois", 0.05, 1.9, 0.94, { x: e * (XS + 0.01), y: YP + 0.95, c: nuance(c, 0.8), fil: "y", ch: 0.01 });
    F.boite("fer", 0.04, 0.04, 0.12, { x: e * (XS + 0.05), y: YP + 1.0, z: 0.3, c: FER, ch: 0.006 });
    const s = e, zE = s * (ZV - 0.12);
    for (const dz of [-0.2, 0.2]) F.tube("fer", [[e * (XS + 0.06), YP - 0.1, zE + dz, 0.015], [e * (XS + 0.06), YM + 0.35, zE + dz, 0.015]], { c: FER, cotes: 5 });
    for (let k = 0; k < 7; k += 1) F.tube("fer", [[e * (XS + 0.06), YP + 0.15 + k * 0.3, zE - 0.2, 0.012], [e * (XS + 0.06), YP + 0.15 + k * 0.3, zE + 0.2, 0.012]], { c: FER, cotes: 4, bouts: false });
  }
  pignons(F, c, nuance(c, 0.6));
  F.finir(g);
  bandeau(g, "KAF  EXPRESS   ·   U.S. MAIL   ·   BAGAGES");
  g.userData = { roues: [], longueur: LV + 1.72, essieux: [4.4 + 0.75, 4.4 - 0.75, -4.4 + 0.75, -4.4 - 0.75] };
  return g;
}

/* Les carreaux des voitures. Ils avaient le verre de la ville (kit.js), qui peint derrière chaque vitre une pièce de 3,4 m de large : à travers
   un carreau de 80 cm, on n'en voyait qu'un morceau de plafond, de rideau, de lampe, rose le soir ; elle glissait avec le train ; et le ciel qu'elle
   reflétait était celui de midi, même la nuit. La voiture a un vrai intérieur, qui se dessine de toute façon : le carreau le laisse voir.
   C'est une lame posée par-dessus, après la lumière (avec les persos) : le ciel du moment de biais, l'horizon et le quai en bas, deux éclats
   de jour, une ombre de teinte. De face, on voit dedans ; de biais, le verre se ferme en miroir. La nuit, il ne reflète presque rien :
   on voit la voiture allumée, ses banquettes, ses voyageurs. */
let sceneDuTrain = null;
function carreaux() {
  const m = new THREE.MeshBasicMaterial({
    color: "#000000", transparent: true, depthWrite: false, toneMapped: false,
    // Prémultiplié : la couleur du reflet s'ajoute, l'alpha dit ce qu'on perd de l'intérieur.
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  m.onBeforeCompile = (s) => {
    // Les couleurs du ciel : celles du dôme (ciel.js), qui suivent l'heure ; GLOB n'a que celles de midi.
    const u = sceneDuTrain?.getObjectByName("ciel")?.material?.uniforms;
    s.uniforms.uHaut = u?.c1 ?? K.GLOB.uCielHaut;
    s.uniforms.uBas = u?.c3 ?? K.GLOB.uCielBas;
    s.uniforms.uJourV = u?.jour ?? { value: 1 };
    for (const k of ["tBruitG", "uSolG", "uSoleilDirG", "uSoleilCG"]) s.uniforms[k] = K.GLOB[k];
    s.vertexShader = `varying vec3 vMondeV; varying vec3 vNormV; varying vec2 vUvV;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vMondeV = (modelMatrix * vec4(transformed, 1.0)).xyz; vNormV = normalize(mat3(modelMatrix) * normal); vUvV = uv;`);
    s.fragmentShader = `uniform sampler2D tBruitG; uniform vec3 uHaut, uBas, uSolG, uSoleilDirG, uSoleilCG; uniform float uJourV; varying vec3 vMondeV; varying vec3 vNormV; varying vec2 vUvV;\n${s.fragmentShader}`.replace("#include <opaque_fragment>", `
      {
        vec3 V = normalize(vMondeV - cameraPosition);
        vec3 N = normalize(vNormV);
        vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
        float j = clamp(uJourV, 0.0, 1.0);
        // Combien le verre renvoie : un peu de face, presque tout de biais. Le jour, assez pour qu'on devine l'intérieur sans le voir en plein ;
        // la nuit, la voiture allumée passe encore de biais : le ciel noir n'a presque rien à y mettre.
        float c = max(dot(-V, N), 0.0);
        float F = mix(mix(0.1, 0.34, j), mix(0.55, 0.92, j), pow(1.0 - c, 3.0));
        vec3 R = reflect(V, N);
        // Le ciel du moment ; sous l'horizon, le quai et la terre ; sur l'horizon, une ligne de mesas, d'un trait net.
        vec3 ciel = mix(uBas, uHaut, smoothstep(0.03, 0.45, R.y));
        float az = atan(R.x, R.z);
        float mesa = 0.035 + 0.05 * step(0.55, texture2D(tBruitG, vec2(az * 0.21, 0.37)).r) + 0.025 * step(0.5, texture2D(tBruitG, vec2(az * 0.83, 0.71)).g);
        vec3 loin = mix(uBas, uSolG * vec3(0.78, 0.6, 0.55), 0.55) * mix(0.35, 1.0, j);
        vec3 refl = R.y < 0.0 ? uSolG * mix(0.08, 0.55, j) : R.y < mesa ? loin : ciel;
        // Deux éclats en biais, le jour : ils glissent quand on passe, comme sur une vraie vitre.
        float x = vUvV.x * 0.8 + vUvV.y * 0.55 + dot(V, T) * 0.7;
        float e = fract(x * 0.9);
        float eclat = (step(0.18, e) - step(0.3, e)) + 0.6 * (step(0.36, e) - step(0.4, e));
        refl += eclat * 0.35 * j * ciel;
        refl += uSoleilCG * pow(max(dot(R, uSoleilDirG), 0.0), 300.0) * 6.0 * j;
        // L'ombre du verre : un rien de vert sombre, plus marqué le jour, où l'intérieur est moins clair que la rue.
        float teinte = mix(0.05, 0.16, j) * (1.0 - F);
        float a = clamp(F + teinte, 0.0, 1.0);
        // La nuit, le verre lui-même prend un peu de la lumière des lampes : de loin et de biais, la voiture se lit allumée.
        vec3 lueur = vec3(1.0, 0.62, 0.32) * 0.07 * (1.0 - j) * (0.4 + F);
        gl_FragColor = vec4(refl * F + vec3(0.03, 0.045, 0.04) * teinte + lueur, a);
      }
      gAlbedo = vec4(0.0);
      gNormal = vec4(0.0);`);
  };
  m.customProgramCacheKey = () => "carreaux";
  return m;
}

// Le plan de la voiture : onze rangées, une par fenêtre. La caméra de l'arrivée s'assied sur la deuxième, côté gauche, au bord de l'allée.
const RANGS = 11, PAS_RANG = 1.045;
const xRang = (r) => (r - (RANGS - 1) / 2) * PAS_RANG;
const BOIS_SIEGE = "#4a2a17", BOIS_SIEGE2 = "#5e3820", CUIR_SIEGE = "#6a2a22";

/* Les places assises, dans le repère de la voiture : une par banquette, côté allée (l'autre, côté fenêtre, est derrière l'accoudoir et le dossier :
   un dessin plat y serait haché). On y regarde vers l'avant (+x). x : le dos contre le dossier, le dessin plus large que l'assise déborde
   devant ; y : le dessus du cuir ; z : le milieu de la place, s : le côté. zDessin : là où poser celui qui s'assoit. Son dessin est avancé
   de son rayon vers la caméra : il tombe ainsi juste derrière l'accoudoir, qui passe devant ses jambes comme devant celles d'un vrai voyageur. */
export const PLACES = [];
for (let r = 0; r < RANGS; r += 1) for (const s of [-1, 1]) PLACES.push({ r, s, x: xRang(r) + 0.14, z: s * 0.7, zDessin: s * 0.82, y: YP + 0.555 });

// La voiture de voyageurs : deux flancs à part (on peut retirer celui qui cache la caméra quand on est dedans), un intérieur tout entier.
export function voiture(numero = 1) {
  const g = new THREE.Group();
  g.name = `voiture-${numero}`;
  const c = VERT;
  const F = new Fabrique();     // ce qui reste toujours
  dessous(F);
  plateformes(F, c);
  bogie(F, 4.4);
  bogie(F, -4.4);
  // Le plancher, le tapis de l'allée.
  for (let i = 0; i < 12; i += 1) F.boite("bois", LV, 0.05, (ZV * 2) / 12 - 0.004, { y: YP, z: -ZV + (i + 0.5) * ((ZV * 2) / 12), c: nuance("#7a5636", 0.82 + ((i * 0.618) % 1) * 0.24), ch: 0.003 });
  F.boite("mat", LV - 0.2, 0.012, 0.64, { y: YP + 0.032, c: "#6e2428", ch: 0.003 });
  for (const s of [-1, 1]) F.boite("mat", LV - 0.2, 0.013, 0.05, { y: YP + 0.033, z: s * 0.28, c: "#c9a65a", ch: 0.002 });
  // Les bouts : la porte (ouverte, rabattue contre la cloison), les boiseries, les appliques de part et d'autre, le pignon jusqu'au plafond.
  for (const e of [-1, 1]) {
    F.dans(e * XS, 0, 0);
    for (const s of [-1, 1]) {
      F.boite("bois", 0.06, YM - YP, ZV - 0.42, { y: (YM + YP) / 2, z: (s * (ZV + 0.42)) / 2, c: nuance(c, 0.95), fil: "y", ch: 0.008 });
      F.boite("bois", 0.015, YM - YP, ZV - 0.42, { x: -e * 0.038, y: (YM + YP) / 2, z: (s * (ZV + 0.42)) / 2, c: "#7a4826", fil: "y", ch: 0 });
      F.boite("bois", 0.07, 1.92, 0.08, { y: YP + 0.96, z: s * 0.42, c: "#5a2f18", fil: "y", ch: 0.008 });
    }
    F.boite("bois", 0.06, YM - YP - 1.92, 0.9, { y: YP + 1.92 + (YM - YP - 1.92) / 2, c: nuance(c, 0.95), fil: "z", ch: 0.008 });
    F.boite("bois", 0.015, YM - YP - 1.92, 0.84, { x: -e * 0.038, y: YP + 1.92 + (YM - YP - 1.92) / 2, c: "#7a4826", fil: "z", ch: 0 });
    // La porte, ouverte en grand contre la cloison (du côté sans poêle ni fontaine) : panneau plein en bas, vitre en haut. De l'autre côté, l'applique.
    const zP = e < 0 ? -0.84 : 0.84;
    F.boite("bois", 0.04, 1.88, 0.78, { x: -e * 0.065, y: YP + 0.96, z: zP, c: "#5a2f18", fil: "y", ch: 0.01 });
    F.boite("verre", 0.046, 0.6, 0.5, { x: -e * 0.065, y: YP + 1.45, z: zP, c: "#3a4048", ch: 0.004 });
    F.boule("laiton", 0.025, { x: -e * 0.095, y: YP + 0.98, z: zP - Math.sign(zP) * 0.34, c: LAITON, segs: 5 });
    F.poutre("laiton", [-e * 0.04, YP + 1.62, -zP * 0.78], [-e * 0.14, YP + 1.7, -zP * 0.78], 0.02, 0.02, { c: LAITON });
    F.tour("laiton", [[0.03, YP + 1.66, LAITON], [0.05, YP + 1.69, LAITON]], { x: -e * 0.15, z: -zP * 0.78, segs: 8 });
    F.boule("lueur", 0.045, { x: -e * 0.15, y: YP + 1.75, z: -zP * 0.78, c: "#ffe2a8", segs: 6 });
    F.sors();
  }
  pignons(F, nuance(c, 0.95), "#7a4826");
  // Le poêle dans un coin, son tuyau jusqu'au lanterneau ; la fontaine dans l'autre.
  const xPoele = -XS + 0.36, zPoele = 0.82;
  F.tour("fer", [[0.2, YP + 0.05, FER2, true], [0.2, YP + 0.2, FER2, true], [0.27, YP + 0.3, FER], [0.27, YP + 0.8, FER], [0.22, YP + 1.0, FER2, true], [0.08, YP + 1.05, FER2, true], [0.07, YM + 0.82, FER2]], { x: xPoele, z: zPoele, segs: 14 });
  F.tour("laiton", [[0.16, YP + 0.05, LAITON, true], [0.16, YP + 0.6, "#8a6a3c"], [0.2, YP + 0.7, LAITON], [0.2, YP + 1.3, LAITON], [0.1, YP + 1.42, LAITON], [0, YP + 1.42, LAITON]], { x: XS - 0.42, z: -0.95, segs: 12 });
  // Les lampes du plafond, accrochées au lanterneau : le pavillon, la tige, le réservoir de laiton, le globe.
  const lampes = [];
  for (const x of [-3.4, 0, 3.4]) {
    F.tour("laiton", [[0.02, YM + 0.84, LAITON], [0.09, YM + 0.87, LAITON], [0.11, YM + 0.905, LAITON, true]], { x, segs: 12 });
    F.tube("laiton", [[x, YM + 0.85, 0, 0.012], [x, YM + 0.52, 0, 0.012]], { c: LAITON, cotes: 5 });
    F.tour("laiton", [[0.06, YM + 0.42, LAITON], [0.11, YM + 0.45, LAITON, true], [0.09, YM + 0.49, LAITON, true], [0.02, YM + 0.52, LAITON]], { x, segs: 12 });
    F.tour("lueur", [[0, YM + 0.27, "#ffd690"], [0.13, YM + 0.29, "#ffd690"], [0.15, YM + 0.36, "#ffe2a8"], [0.06, YM + 0.42, "#ffe9b8"]], { x, segs: 14 });
    // Sur le toit, la cheminette de la lampe.
    F.tour("fer", [[0.07, YM + 0.93, FER2, true], [0.05, YM + 1.08, FER2], [0.1, YM + 1.1, FER, true], [0, YM + 1.16, FER]], { x, segs: 8 });
    lampes.push({ x, y: YM + 0.35, z: 0 });
  }
  // Le cordon de la sonnette du mécanicien, qui court sous le plafond sur ses crochets.
  F.tube("cuir", [[-XS + 0.1, YM + 0.62, 0.3, 0.008], [XS - 0.1, YM + 0.62, 0.3, 0.008]], { c: "#8a6a40", cotes: 4 });
  for (let k = -5; k <= 5; k += 2) F.tube("laiton", [[k * PAS_RANG, YM + 0.62, 0.3, 0.006], [k * PAS_RANG, YM + 0.9, 0.3, 0.006]], { c: LAITON, cotes: 4, bouts: false });
  F.finir(g);

  // Les flancs : chacun à part. L'extérieur, ses planches debout, ses fenêtres en vrai trou et leurs impostes, la boiserie dedans, le filet à bagages, les sièges, la moitié du toit.
  const flancs = {}, vitres = {}, matsFlanc = {};
  const solidesBancs = [];
  const y1 = YP + 0.72, yT = YM - 0.5, y2 = YM - 0.3, yHaut = YM + 0.2, lf = 0.8;
  for (const s of [-1, 1]) {
    const M = new Fabrique();
    matsFlanc[s] = nouvellesMatieres();
    // Les sièges de ce côté, tous tournés vers l'avant : le cadre de bois, l'assise et le dossier de cuir, le flanc de fonte côté allée, la poignée de laiton.
    for (let r = 0; r < RANGS; r += 1) {
      const x = xRang(r), zB = s * 0.9;
      M.dans(x, YP, zB);
      M.boite("bois", 0.5, 0.05, 0.86, { y: 0.42, c: BOIS_SIEGE, fil: "z", ch: 0.008 });
      M.boite("cuir", 0.47, 0.11, 0.82, { x: 0.01, y: 0.5, c: CUIR_SIEGE, ch: 0.035 });
      M.boite("bois", 0.05, 0.56, 0.86, { x: -0.27, y: 0.7, rz: 0.1, c: BOIS_SIEGE, fil: "z", ch: 0.008 });
      M.boite("cuir", 0.08, 0.42, 0.8, { x: -0.215, y: 0.73, rz: 0.1, c: CUIR_SIEGE, ch: 0.03 });
      M.tube("bois", [[-0.3, 0.985, -0.44, 0.024], [-0.3, 0.985, 0.44, 0.024]], { c: BOIS_SIEGE2, cotes: 6 });
      M.boite("fer", 0.42, 0.4, 0.03, { y: 0.21, z: -s * 0.42, c: FER2, ch: 0.008 });
      M.boite("bois", 0.4, 0.04, 0.07, { y: 0.66, z: -s * 0.41, c: BOIS_SIEGE2, ch: 0.01 });
      M.poutre("fer", [0.05, 0.45, -s * 0.42], [0.05, 0.64, -s * 0.42], 0.03, 0.03, { c: FER2 });
      M.tube("laiton", lisser([[-0.3, 0.95, -s * 0.36, 0.011], [-0.32, 1.06, -s * 0.4, 0.011], [-0.3, 0.97, -s * 0.44, 0.011]], 3), { c: LAITON, cotes: 5 });
      M.sors();
      solidesBancs.push({ x, z: zB });
    }
    // Dehors : les planches du bas, la ceinture, les trumeaux entre les fenêtres, les bouts pleins, la planche de nom, les poteaux d'angle.
    planches(M, "bois", -XS, XS, YP - 0.04, y1, s * (ZV + 0.025), s, c);
    M.boite("bois", LV, y1 - YP + 0.04, 0.03, { y: (y1 + YP - 0.04) / 2, z: s * (ZV - 0.005), c: nuance(c, 0.6), ch: 0.003 });
    M.boite("bois", LV + 0.04, 0.07, 0.07, { y: y1, z: s * (ZV + 0.03), c: nuance(c, 0.78), ch: 0.01 });
    const bordF = xRang(0) - lf / 2, bordL = xRang(RANGS - 1) + lf / 2;
    for (const [x0, x1] of [[-XS, bordF], [bordL, XS]]) planches(M, "bois", x0, x1, y1 + 0.035, y2, s * (ZV + 0.025), s, c);
    M.boite("bois", XS - bordL, y2 - y1, 0.03, { x: (XS + bordL) / 2, y: (y1 + y2) / 2, z: s * (ZV - 0.005), c: nuance(c, 0.6), ch: 0.003 });
    M.boite("bois", XS - bordL, y2 - y1, 0.03, { x: -(XS + bordL) / 2, y: (y1 + y2) / 2, z: s * (ZV - 0.005), c: nuance(c, 0.6), ch: 0.003 });
    for (let r = 0; r < RANGS - 1; r += 1) {
      const x = (xRang(r) + xRang(r + 1)) / 2, w = PAS_RANG - lf;
      M.boite("bois", w, y2 - y1, 0.05, { x, y: (y1 + y2) / 2, z: s * ZV, c, fil: "y", ch: 0.008 });
      M.boite("bois", 0.02, y2 - y1 - 0.08, 0.012, { x, y: (y1 + y2) / 2, z: s * (ZV + 0.03), c: nuance(c, 0.66), fil: "y", ch: 0.002 });
    }
    M.boite("bois", LV, yHaut - y2, 0.05, { y: (y2 + yHaut) / 2, z: s * ZV, c: nuance(c, 0.92), ch: 0.006 });
    M.boite("bois", LV + 0.02, 0.04, 0.05, { y: y2 + 0.01, z: s * (ZV + 0.03), c: nuance(c, 0.7), ch: 0.008 });
    for (const e of [-1, 1]) M.boite("bois", 0.07, yHaut - YP + 0.04, 0.08, { x: e * (XS - 0.03), y: (YP + yHaut) / 2 - 0.02, z: s * (ZV + 0.01), c: nuance(c, 0.82), fil: "y", ch: 0.012 });
    // Dedans : le lambris, l'appui des fenêtres, les trumeaux vernis, le haut, les stores roulés.
    M.boite("bois", LV, y1 - YP, 0.016, { y: (y1 + YP) / 2, z: s * (ZV - 0.034), c: "#5e321c", ch: 0.003 });
    M.boite("bois", LV, 0.035, 0.09, { y: y1 + 0.015, z: s * (ZV - 0.07), c: "#7a4624", ch: 0.008 });
    for (let r = 0; r < RANGS - 1; r += 1) M.boite("bois", PAS_RANG - lf, y2 - y1, 0.016, { x: (xRang(r) + xRang(r + 1)) / 2, y: (y1 + y2) / 2, z: s * (ZV - 0.034), c: "#6b3a20", fil: "y", ch: 0.003 });
    for (const e of [-1, 1]) M.boite("bois", XS - bordL, y2 - y1, 0.016, { x: (e * (XS + bordL)) / 2, y: (y1 + y2) / 2, z: s * (ZV - 0.034), c: "#6b3a20", fil: "y", ch: 0.003 });
    M.boite("bois", LV, yHaut + 0.04 - y2, 0.016, { y: (y2 + yHaut + 0.04) / 2, z: s * (ZV - 0.034), c: "#7a4624", ch: 0.003 });
    const V = new THREE.Group();
    const vg = [];
    for (let r = 0; r < RANGS; r += 1) {
      const xc = xRang(r);
      // L'imposte : la traverse, le petit carreau ambré au-dessus ; le store roulé dedans.
      M.boite("bois", lf, 0.045, 0.06, { x: xc, y: yT, z: s * ZV, c: nuance(c, 0.85), ch: 0.006 });
      M.boite("verre", lf, y2 - yT - 0.025, 0.014, { x: xc, y: (yT + y2) / 2 + 0.012, z: s * ZV, c: "#6b5430", ch: 0.002 });
      M.boite("bois", 0.018, y2 - yT - 0.02, 0.03, { x: xc, y: (yT + y2) / 2 + 0.01, z: s * ZV, c: nuance(c, 0.8), ch: 0.002 });
      M.tube("mat", [[xc - lf / 2 + 0.02, yT - 0.05, s * (ZV - 0.06), 0.022], [xc + lf / 2 - 0.02, yT - 0.05, s * (ZV - 0.06), 0.022]], { c: "#b39c70", cotes: 6 });
      // Le carreau, à part : on l'enlève quand on est dedans, pour voir défiler le pays.
      const q = new THREE.PlaneGeometry(lf, yT - y1 - 0.06);
      q.translate(xc, (y1 + yT) / 2 + 0.01, 0);
      if (s < 0) { q.rotateY(Math.PI); q.translate(xc * 2, 0, 0); }
      q.translate(0, 0, s * ZV);
      vg.push(q);
    }
    // Le filet à bagages : deux tringles sur leurs consoles, quelques valises.
    M.tube("laiton", [[-XS + 0.3, y2 + 0.05, s * (ZV - 0.36), 0.009], [XS - 0.3, y2 + 0.05, s * (ZV - 0.36), 0.009]], { c: LAITON, cotes: 5 });
    M.tube("laiton", [[-XS + 0.3, y2 + 0.07, s * (ZV - 0.1), 0.009], [XS - 0.3, y2 + 0.07, s * (ZV - 0.1), 0.009]], { c: LAITON, cotes: 5 });
    for (let r = 0; r < RANGS - 1; r += 2) M.poutre("laiton", [(xRang(r) + xRang(r + 1)) / 2, y2 + 0.2, s * (ZV - 0.04)], [(xRang(r) + xRang(r + 1)) / 2, y2 + 0.05, s * (ZV - 0.38)], 0.016, 0.016, { c: LAITON });
    for (const [x, l, cv] of [[-3.9, 0.56, "#5e3a22"], [-1.2, 0.46, "#3f2c20"], [2.6, 0.62, "#6b4a2e"], [4.4, 0.42, "#51402e"]]) M.boite("cuir", l, 0.22, 0.32, { x: x * s, y: y2 + 0.2, z: s * (ZV - 0.22), c: cv, ch: 0.02 });
    toit(M, s, { dedans: true, cleDedans: "mat" });
    // Sur le toit, du côté du poêle, sa cheminée à chapeau.
    if (s > 0) M.tour("fer", [[0.13, YM + 0.79, FER2, true], [0.1, YM + 0.83, FER2, true], [0.07, YM + 0.86, FER2], [0.07, YM + 1.2, FER2], [0.17, YM + 1.22, FER, true], [0.17, YM + 1.26, FER, true], [0.05, YM + 1.33, FER], [0, YM + 1.34, FER]], { x: xPoele, z: zPoele, segs: 12 });
    const groupe = M.finir(null, matsFlanc[s]);
    g.add(groupe);
    /* Le verre : une lame par-dessus l'intérieur (carreaux). Après les voyageurs (leurs dessins sont à 2, perso.js), pour les voiler eux aussi ;
       avant la fumée et la vapeur (3, vie.js), qui passent devant les voitures sur le quai. */
    const mv = new THREE.Mesh(fusion(vg), carreaux());
    mv.layers.set(1);
    mv.renderOrder = 2.5;
    V.add(mv);
    g.add(V);
    flancs[s] = groupe;
    vitres[s] = V;
  }
  const noms = bandeau(g, numero % 2 ? "KAF  EXPRESS   ·   ARMADILLO" : "KAF  EXPRESS   ·   MERCER");
  // Ce qui arrête le perso à bord : les bancs de chaque côté de l'allée.
  const solides = [];
  for (const b of solidesBancs) {
    const zz = b.z, x = b.x;
    solides.push({ poly: [[x - 0.32, zz - 0.46], [x + 0.28, zz - 0.46], [x + 0.28, zz + 0.46], [x - 0.32, zz + 0.46]], y0: 0, y1: YP + 1.3, nom: "banc" });
  }
  // Le poêle et la fontaine.
  solides.push({ poly: [[-XS + 0.06, zPoele - 0.3], [xPoele + 0.3, zPoele - 0.3], [xPoele + 0.3, zPoele + 0.3], [-XS + 0.06, zPoele + 0.3]], y0: 0, y1: YM, nom: "poêle" });
  solides.push({ poly: [[XS - 0.72, -1.3], [XS - 0.1, -1.3], [XS - 0.1, -0.65], [XS - 0.72, -0.65]], y0: 0, y1: YM, nom: "fontaine" });
  g.userData = {
    roues: [], longueur: LV + 1.72, flancs, vitres, noms, lampes, solides, YP, essieux: [4.4 + 0.75, 4.4 - 0.75, -4.4 + 0.75, -4.4 - 0.75],
    // Les portes : l'accès depuis les plateformes.
    portes: [{ x: LV / 2 + 0.43 }, { x: -LV / 2 - 0.43 }],
    limites: { minX: -LV / 2 - 0.78, maxX: LV / 2 + 0.78, minZ: -ZV + 0.32, maxZ: ZV - 0.32 },
    // Couper la voiture du côté de la caméra : cote = 1 ou -1, ou 0 pour la refermer.
    couper(cote) {
      for (const s of [-1, 1]) {
        // Le flanc s'efface pour l'œil, mais il garde son ombre : le soleil n'entre que par les fenêtres.
        for (const m of Object.values(matsFlanc[s])) m.opacity = s === cote ? 0 : 1;
        vitres[s].visible = !cote;
      }
      noms[0].visible = cote !== -1;
      noms[1].visible = cote !== 1;
    },
  };
  return g;
}

/* La rame complète. */
export function creerRame(scene) {
  sceneDuTrain = scene;
  const loco = locomotive(), tend = tender(), fg = fourgon(), v1 = voiture(1), v2 = voiture(2);
  const vehicules = [];
  let d = 0;
  const poser = (g, avant, arriere, type) => {
    // d : où est le centre de ce véhicule, par rapport au nez de la locomotive.
    d -= avant;
    vehicules.push({ g, d, longueur: avant + arriere, type });
    d -= arriere + 0.5;
    scene.add(g);
  };
  poser(loco, 4.5, 3.9, "locomotive");
  poser(tend, 2.8, 2.8, "tender");
  poser(fg, LV / 2 + 0.92, LV / 2 + 0.92, "fourgon");
  poser(v1, LV / 2 + 0.92, LV / 2 + 0.92, "voiture");
  poser(v2, LV / 2 + 0.92, LV / 2 + 0.92, "voiture");
  const roues = vehicules.flatMap((v) => v.g.userData.roues);
  return { vehicules, roues, loco, longueurTotale: -d };
}
export const VOITURE = { LV, ZV, YP, YM };
