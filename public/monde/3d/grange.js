/* Armadillo en 3D — la grange du nord, derrière le saloon : la grande bâtisse de planches sombres au toit de bardeaux, le nom du forgeron peint sur le long mur qui regarde le saloon.
   À l'ouest, ses portes coulissantes et le paddock ; dedans, l'allée, les stalles et leurs chevaux, le fenil de chaque côté, l'échelle qui y monte et la passerelle qui les relie.
   À l'est, l'appentis ouvert de la forge. Les dimensions sont dans plan.js (GRANGE), ce fichier les dessine. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, nouvellesMatieres, lisser } from "./fabrique.js";
import { atelier } from "./pieces.js";
import { tailleRoue } from "./attelages.js";
import { lames } from "./saloon-dedans.js";
import { GRANGE as G } from "./plan.js";

const FOIN = ["#c9a85a", "#d6b768", "#b9974c", "#ceb068"];
const FER = "#3a3a3c";
let graine = 1;
const hasard = () => { graine = (graine * 16807) % 2147483647; return (graine - 1) / 2147483646; };
const varie = (hex, e = 0.14) => { const c = new THREE.Color(hex), k = 1 - e + hasard() * e * 2; return [c.r * k, c.g * k, c.b * k]; };

// Un bardage de planches debout, avec ses couvre-joints : du point a au point b. hHaut(u) : jusqu'où monte le mur en u. trous : [{ u0, u1, y0, y1 }]. Dans le repère du mur, la grange est du côté +z.
function bardage(F, a, b, hHaut, trous = [], couleur = "#54392c") {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  F.dans(a[0], 0, a[1], 0, Math.atan2(-dz, dx), 0);
  let u = 0;
  while (u < L - 0.02) {
    const bw = Math.min(L - u, 0.27 + hasard() * 0.09);
    const m = u + bw / 2, H = hHaut(m);
    const coupes = trous.filter((t) => m > t.u0 && m < t.u1).sort((t1, t2) => t1.y0 - t2.y0);
    let y = 0;
    const plaque = (y0, y1) => {
      if (y1 - y0 < 0.01) return;
      F.boite("bois", bw - 0.01, y1 - y0, 0.04, { x: m, y: (y0 + y1) / 2, z: -0.1, c: varie(couleur), fil: "y", ch: 0.002 });
      F.boite("bois", 0.05, y1 - y0, 0.022, { x: u + bw, y: (y0 + y1) / 2, z: -0.13, c: varie(couleur, 0.08), fil: "y", ch: 0.004 });
    };
    for (const t of coupes) { plaque(y, Math.min(t.y0, H)); y = t.y1; }
    plaque(y, H);
    u += bw;
  }
  F.sors();
}
// Un cadre autour d'un trou, dans le repère du mur (a → b).
function cadre(F, a, b, u0, u1, y0, y1, c = "#6d4a30") {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  F.dans(a[0], 0, a[1], 0, Math.atan2(-dz, dx), 0);
  // Les montants s'arrêtent sous le linteau : s'ils montaient dedans, leurs faces se confondaient aux coins.
  for (const u of [u0 - 0.05, u1 + 0.05]) F.boite("bois", 0.1, y1 - y0 + 0.05, 0.2, { x: u, y: (y0 + y1 - 0.05) / 2, z: -0.09, c, fil: "y", ch: 0.01 });
  F.boite("bois", u1 - u0 + 0.2, 0.12, 0.2, { x: (u0 + u1) / 2, y: y1 + 0.06, z: -0.09, c, ch: 0.012 });
  F.sors();
}
const botte = (F, x, y, z, a = 0) => {
  F.dans(x, y, z, 0, a, 0);
  F.boite("toile", 1.12, 0.52, 0.6, { y: 0.26, c: varie(FOIN[Math.floor(hasard() * 4)]), ch: 0.05 });
  for (const s of [-0.28, 0.28]) F.boite("fer", 0.018, 0.53, 0.61, { x: s, y: 0.26, c: "#6a5230", ch: 0.002 });
  F.sors();
};
// Un tas de foin : des bosses, quelques brins qui dépassent.
const tasFoin = (F, x, y, z, rx, rz, h) => {
  const n = Math.round(9 + rx * rz * 3);
  for (let i = 0; i < n; i += 1) {
    const a = hasard() * 6.28, q = Math.sqrt(hasard());
    const bx = x + Math.cos(a) * q * rx, bz = z + Math.sin(a) * q * rz;
    const hh = h * (1 - q * 0.7);
    F.boule("toile", 0.36 + hasard() * 0.2, { x: bx, y: y + hh * 0.42, z: bz, c: varie(FOIN[i % 4], 0.08), sx: 1.2, sy: Math.max(0.6, hh * 0.9), sz: 1.15, segs: 9 });
  }
  for (let i = 0; i < n * 7; i += 1) {
    const a = hasard() * 6.28, q = Math.sqrt(hasard()) * 1.06, bx = x + Math.cos(a) * q * rx, bz = z + Math.sin(a) * q * rz;
    const by = y + h * (1 - q * 0.7) * (0.7 + hasard() * 0.34);
    F.tube("toile", [[bx, by, bz, 0.006], [bx + (hasard() - 0.5) * 0.5, by + 0.08 + hasard() * 0.2, bz + (hasard() - 0.5) * 0.5, 0.003]], { c: "#e0c67c", cotes: 3, bouts: false });
  }
};

export function grange(scene) {
  graine = 1871;
  const { x0, z0, x1, z1, zc, hMur, hFaite, H, allee, stalles, xEchelle, xPont, largePont, forge: FO } = G;
  const occ = [];
  const poly = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const dessus = (z) => hMur + (hFaite - hMur) * (1 - Math.abs(z - zc) / ((z1 - z0) / 2));
  const nouveau = (o) => {
    const q = { F: new Fabrique(), ...o };
    occ.push(q);
    return q;
  };
  const socle = new Fabrique();

  // ---- Les quatre murs : du dedans, ceux qui regardent la caméra s'en vont.
  const bande = (a, b, e = 0.4) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    return [[a[0] - nx * e, a[1] - nz * e], [b[0] - nx * e, b[1] - nz * e], [b[0] + nx * 0.05, b[1] + nz * 0.05], [a[0] + nx * 0.05, a[1] + nz * 0.05]];
  };
  const dos = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0], z: a[1], nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; };
  const A = { N: [[x0, z0], [x1, z0]], E: [[x1, z0], [x1, z1]], S: [[x1, z1], [x0, z1]], O: [[x0, z1], [x0, z0]] };
  const qN = nouveau({ poly: bande(...A.N), h: hMur + 1, dos: dos(...A.N), siDedans: poly });
  const qS = nouveau({ poly: bande(...A.S), h: hMur + 1, dos: dos(...A.S), siDedans: poly });
  const qE = nouveau({ poly: bande(...A.E), h: hFaite, dos: dos(...A.E), siDedans: poly });
  const qO = nouveau({ poly: bande(...A.O), h: hFaite, dos: dos(...A.O), siDedans: poly });

  const L = x1 - x0, D = z1 - z0;
  // Le nord : quatre petites lucarnes d'écurie.
  const lucN = stalles.map((x) => ({ u0: x - x0 - 0.45, u1: x - x0 + 0.45, y0: 1.7, y1: 2.4 }));
  bardage(qN.F, ...A.N, () => hMur, lucN);
  for (const t of lucN) {
    cadre(qN.F, ...A.N, t.u0, t.u1, t.y0, t.y1);
    for (let k = 0; k < 4; k += 1) qN.F.tube("fer", [[x0 + t.u0 + 0.1 + k * 0.23, 1.7, z0 - 0.06, 0.012], [x0 + t.u0 + 0.1 + k * 0.23, 2.4, z0 - 0.06, 0.012]], { c: FER, cotes: 4, bouts: false });
  }
  // Le sud : le grand mur plein qui porte le nom du forgeron, deux lucarnes tout en haut seulement.
  const lucS = [{ u0: L * 0.15 - 0.4, u1: L * 0.15 + 0.4, y0: 3.3, y1: 3.9 }, { u0: L * 0.85 - 0.4, u1: L * 0.85 + 0.4, y0: 3.3, y1: 3.9 }];
  bardage(qS.F, ...A.S, () => hMur, lucS);
  for (const t of lucS) {
    cadre(qS.F, ...A.S, t.u0, t.u1, t.y0, t.y1);
  }
  const nom = K.peinture(2048, 800, (g, W) => {
    g.clearRect(0, 0, W, 800);
    g.fillStyle = "#e6d6b4";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const ligne = (t, y, taille) => {
      g.font = `400 ${taille}px ${K.POLICE}`;
      const m = g.measureText(t).width;
      if (m > W * 0.92) { g.font = `400 ${Math.floor((taille * W * 0.92) / m)}px ${K.POLICE}`; }
      g.fillText(t, W / 2, y);
    };
    ligne("SHILLING & SONS", 215, 320);
    ligne("BLACKSMITH", 590, 300);
    // La peinture a vécu : elle s'en va par plaques, et en suivant les planches.
    g.globalCompositeOperation = "destination-out";
    let n = 7;
    const r = () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
    for (let i = 0; i < 700; i += 1) { g.fillStyle = "#000"; g.fillRect(r() * W, r() * 800, 2 + r() * 10, 1 + r() * 3); }
    for (let x = 0; x < W; x += 46) g.fillRect(x + r() * 4, 0, 2, 800);
    g.globalCompositeOperation = "source-over";
  });
  const mNom = K.toon("#ffffff", { map: nom, rugueux: 0.7, encreOk: 0, garde: 1, alphaTest: 0.5, pied: 0 });
  const pNom = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.84, 3.3), mNom);
  // Deux centimètres devant les couvre-joints (0,141 m) : plus près, le nom scintillait avec eux de loin.
  pNom.position.set((x0 + x1) / 2, 1.95, z1 + 0.165);
  scene.add(pNom);
  qS.legers = [pNom];

  // L'ouest : la grande porte, la porte du fenil au-dessus, un petit jour de chaque côté.
  const zd0 = zc - G.demiPorte, zd1 = zc + G.demiPorte;
  // A.O va du sud au nord : u = z1 - z.
  const uDe = (z) => z1 - z;
  const tO = [{ u0: uDe(zd1), u1: uDe(zd0), y0: 0, y1: 3.5 }, { u0: uDe(zc + 0.85), u1: uDe(zc - 0.85), y0: 5.1, y1: 6.7 }, { u0: uDe(zc + 4.3), u1: uDe(zc + 3.5), y0: 1.7, y1: 2.5 }, { u0: uDe(zc - 3.5), u1: uDe(zc - 4.3), y0: 1.7, y1: 2.5 }];
  bardage(qO.F, ...A.O, (u) => dessus(z1 - u), tO);
  for (const t of tO) cadre(qO.F, ...A.O, t.u0, t.u1, t.y0, t.y1);
  // Le rail, les galets, les deux grands vantaux poussés de chaque côté.
  const FO1 = qO.F;
  FO1.boite("fer", 0.05, 0.08, D - 0.5, { x: x0 - 0.2, y: 3.78, z: zc, c: "#2a2a2e", ch: 0.006 });
  FO1.boite("bois", 0.1, 0.16, D - 0.3, { x: x0 - 0.16, y: 3.92, z: zc, c: "#3a2616", ch: 0.01 });
  for (const s of [-1, 1]) {
    const zm = zc + s * (G.demiPorte + 1.04);
    FO1.dans(x0 - 0.28, 0, zm);
    for (let k = -4; k <= 4; k += 1) FO1.boite("bois", 0.05, 3.4, 0.23, { y: 1.78, z: k * 0.235, c: varie("#5e4232"), fil: "y", ch: 0.003 });
    for (const y of [0.22, 1.78, 3.36]) FO1.boite("bois", 0.05, 0.16, 2.1, { x: -0.04, y, c: "#6d4a30", ch: 0.012 });
    // Les écharpes, un peu en retrait des traverses : à la même profondeur, leurs bouts se battaient avec elles.
    for (const q of [[0.22, 1.78, 1], [1.78, 3.36, -1]]) FO1.poutre("bois", [-0.03, q[0], -1 * q[2]], [-0.03, q[1], 1 * q[2]], 0.04, 0.13, { c: "#6d4a30" });
    for (const q of [-0.72, 0.72]) {
      FO1.tour("fer", [[0.02, 0, FER], [0.07, 0.01, FER], [0.07, 0.04, FER], [0.02, 0.05, FER]], { axe: "x", x: 0.02, y: 3.76, z: q, segs: 10 });
      FO1.boite("fer", 0.015, 0.34, 0.05, { x: -0.0, y: 3.6, z: q, c: "#2a2a2e", ch: 0.002 });
    }
    FO1.sors();
  }
  // L'enseigne au-dessus de la porte.
  const enseigne = K.peinture(1024, 160, (g, W, Hh) => {
    g.fillStyle = "#3c2618";
    g.fillRect(0, 0, W, Hh);
    g.fillStyle = "#e0c88e";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `400 88px ${K.POLICE}`;
    g.fillText("LIVERY & FEED · J. OSTENHAUS", W / 2, Hh / 2 + 3);
  });
  FO1.boite("bois", 0.05, 0.62, 4, { x: x0 - 0.2, y: 4.36, z: zc, c: "#3c2618", ch: 0.012 });
  const pEns = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.56), K.toon("#ffffff", { map: enseigne, rugueux: 0.6, encreOk: 0, garde: 1 }));
  pEns.position.set(x0 - 0.24, 4.36, zc);
  pEns.rotation.y = -Math.PI / 2;
  scene.add(pEns);
  qO.legers = [pEns];
  // La porte du fenil ouverte contre le mur, le bec et sa poulie, la corde et sa botte.
  FO1.dans(x0 - 0.2, 0, zc - 1.6);
  for (let k = -3; k <= 3; k += 1) FO1.boite("bois", 0.04, 1.56, 0.21, { y: 5.9, z: k * 0.22, c: varie("#5e4232"), fil: "y", ch: 0.003 });
  for (const y of [5.3, 6.5]) FO1.boite("bois", 0.05, 0.12, 1.5, { x: -0.03, y, c: "#6d4a30", ch: 0.01 });
  FO1.sors();
  FO1.poutre("bois", [x0 + 0.6, hFaite - 0.56, zc], [x0 - 1.7, hFaite - 0.56, zc], 0.16, 0.2, { c: "#4a2c18", ch: 0.02 });
  for (const s of [-1, 1]) {
    FO1.quad("mat", [x0 - 1.72, hFaite - 0.24, zc], [x0 + 0.1, hFaite - 0.24, zc], [x0 + 0.1, hFaite - 1.08, zc + s * 1], [x0 - 1.72, hFaite - 1.08, zc + s * 1], "#3f3128");
    FO1.quad("mat", [x0 - 1.72, hFaite - 1.08, zc + s * 1], [x0 + 0.1, hFaite - 1.08, zc + s * 1], [x0 + 0.1, hFaite - 0.24, zc], [x0 - 1.72, hFaite - 0.24, zc], "#3f3128");
    FO1.poutre("bois", [x0 - 1.72, hFaite - 0.22, zc], [x0 - 1.72, hFaite - 1.1, zc + s * 1.02], 0.05, 0.12, { c: "#6d4a30" });
  }
  FO1.anneau("fer", 0.11, 0.04, 0.05, { axe: "z", x: x0 - 1.45, y: hFaite - 0.82, z: zc, c: "#2a2a2e", segs: 14 });
  FO1.tube("toile", [[x0 - 1.45, hFaite - 0.82, zc, 0.012], [x0 - 1.45, 5.75, zc, 0.012]], { c: "#a58a58", cotes: 4, bouts: false });
  FO1.tube("toile", lisser([[x0 - 1.34, hFaite - 0.82, zc, 0.012], [x0 - 0.9, 7, zc + 0.5, 0.012], [x0 - 0.3, 5.3, zc + 2.4, 0.012]], 4), { c: "#a58a58", cotes: 4, bouts: false });
  botte(FO1, x0 - 1.45, 5.22, zc, 0.5);

  // L'est : la petite porte de la forge, et un volet de fenil, fermé.
  const uE = (z) => z - z0;
  const tE = [{ u0: uE(zc - 0.7), u1: uE(zc + 0.7), y0: 0, y1: 2.4 }];
  bardage(qE.F, ...A.E, (u) => dessus(z0 + u), tE);
  cadre(qE.F, ...A.E, tE[0].u0, tE[0].u1, 0, 2.4);
  // Le volet se pose devant les couvre-joints (qui sortent jusqu'à 0,14 m) : à 0,1 m, ses planches étaient dans celles du mur et scintillaient avec elles.
  qE.F.dans(x1 + 0.18, 0, zc);
  for (let k = -3; k <= 3; k += 1) qE.F.boite("bois", 0.04, 1.6, 0.22, { y: 6, z: k * 0.23, c: varie("#5e4232"), fil: "y", ch: 0.003 });
  for (const y of [5.4, 6.6]) qE.F.boite("bois", 0.05, 0.12, 1.6, { x: 0.03, y, c: "#6d4a30", ch: 0.01 });
  qE.F.sors();

  /* Les quatre angles. Chaque bardage court à dix centimètres devant sa ligne et s'arrête au coin : entre les deux, il restait un vide
     carré de toute la hauteur, par où passait le jour (et le soir, la lumière du dedans). Un poteau cornier le bouche, et ses deux planches
     d'angle couvrent les bouts des bardages. Il part avec le pignon auquel il appartient. */
  for (const [q, x, sx] of [[qO, x0, -1], [qE, x1, 1]]) for (const [z, sz] of [[z0, -1], [z1, 1]]) {
    q.F.boite("bois", 0.26, hMur - 0.02, 0.26, { x, y: (hMur - 0.02) / 2, z, c: "#3f2a1e", fil: "y", ch: 0.012 });
    q.F.boite("bois", 0.22, hMur - 0.04, 0.035, { x: x + sx * 0.065, y: (hMur - 0.04) / 2, z: z + sz * 0.158, c: "#5e4232", fil: "y", ch: 0.005 });
    q.F.boite("bois", 0.035, hMur - 0.04, 0.22, { x: x + sx * 0.158, y: (hMur - 0.04) / 2, z: z + sz * 0.065, c: "#5e4232", fil: "y", ch: 0.005 });
  }

  // ---- Le dedans : la terre battue, la paille ; les poteaux, les stalles.
  socle.boite("mat", L - 0.1, 0.03, D - 0.1, { x: (x0 + x1) / 2, y: 0.015, z: zc, c: "#6e5436", ch: 0 });
  for (let i = 0; i < 560; i += 1) {
    const x = x0 + 0.2 + hasard() * (L - 0.4), z = z0 + 0.2 + hasard() * (D - 0.4), a = hasard() * 3.14;
    const dedansStalle = Math.abs(z - zc) > allee;
    if (!dedansStalle && hasard() > 0.35) continue;
    socle.boite("toile", 0.2 + hasard() * 0.24, 0.006, 0.012, { x, y: 0.036 + hasard() * 0.012, z, ry: a, c: varie(FOIN[i % 4], 0.2), ch: 0 });
  }
  const qSt = {};
  for (const s of [-1, 1]) qSt[s] = nouveau({ poly: s > 0 ? [[x0, zc + allee - 0.2], [x1, zc + allee - 0.2], [x1, z1], [x0, z1]] : [[x0, z0], [x1, z0], [x1, zc - allee + 0.2], [x0, zc - allee + 0.2]], h: 2.6, siDedans: poly });
  // Les poteaux qui portent tout, de chaque côté de l'allée.
  const pas = (L - 1.6) / stalles.length;
  const repartition = [];
  for (let k = 0; k <= stalles.length; k += 1) repartition.push(x0 + 0.8 + k * pas);
  for (const x of repartition) for (const s of [-1, 1]) qSt[s].F.boite("bois", 0.24, hMur - 0.1, 0.24, { x, y: (hMur - 0.1) / 2, z: zc + s * allee, c: "#4a2c18", fil: "y", ch: 0.022 });
  // Les stalles, des deux côtés : la cloison à mi-hauteur, le portillon, le râtelier, le seau.
  for (const s of [-1, 1]) {
    const socle = qSt[s].F;
    const zf = zc + s * allee, zb = s > 0 ? z1 - 0.12 : z0 + 0.12;
    for (let k = 0; k <= stalles.length; k += 1) {
      const x = repartition[k];
      const zm = (zf + zb) / 2, lg = Math.abs(zb - zf);
      for (let j = 0; j < 6; j += 1) socle.boite("bois", 0.05, 0.22, lg, { x, y: 0.14 + j * 0.23, z: zm, c: varie("#5e3b1f"), fil: "z", ch: 0.004 });
      socle.boite("bois", 0.09, 0.08, lg, { x, y: 1.48, z: zm, c: "#7a5636", fil: "z", ch: 0.014 });
    }
    for (let k = 0; k < stalles.length; k += 1) {
      const xm = (repartition[k] + repartition[k + 1]) / 2, lg = pas - 0.28;
      // Le portillon.
      socle.dans(xm, 0, zf);
      for (let j = -4; j <= 4; j += 1) socle.boite("bois", lg / 9 - 0.012, 1.26, 0.04, { x: (j * lg) / 9, y: 0.76, c: varie("#6d4326"), fil: "y", ch: 0.003 });
      for (const y of [0.3, 1.3]) socle.boite("bois", lg, 0.11, 0.05, { y, z: -0.03 * s, c: "#7a5636", ch: 0.01 });
      socle.poutre("bois", [-lg / 2 + 0.06, 0.32, -0.04 * s], [lg / 2 - 0.06, 1.28, -0.04 * s], 0.04, 0.09, { c: "#7a5636" });
      socle.tube("fer", [[lg / 2 - 0.1, 1.2, 0.05 * s, 0.012], [lg / 2 + 0.1, 1.2, 0.05 * s, 0.012]], { c: FER, cotes: 4 });
      socle.sors();
      // Le râtelier et sa mangeoire, au fond.
      socle.boite("bois", 1.5, 0.3, 0.42, { x: xm, y: 0.84, z: zb - s * 0.22, c: "#4a2c18", ch: 0.012 });
      socle.boite("toile", 1.3, 0.1, 0.32, { x: xm, y: 1.02, z: zb - s * 0.22, c: "#c9a85a", ch: 0.03 });
      for (let j = -5; j <= 5; j += 1) socle.tube("bois", [[xm + j * 0.14, 1.04, zb - s * 0.42, 0.012], [xm + j * 0.14, 1.9, zb - s * 0.06, 0.012]], { c: "#6d4326", cotes: 4 });
      socle.tour("fer", [[0.1, 0, "#5a5a60", true], [0.13, 0.28, "#5a5a60"], [0.11, 0.27, "#3a4a50"], [0, 0.22, "#3a4a50"]], { x: xm + 0.9, z: zb - s * 0.3, segs: 10 });
    }
  }
  // Dans l'allée : la brouette, la fourche, des bottes, les selles sur leur chevalet, la grosse lanterne.
  botte(socle, x1 - 1.1, 0, zc - allee + 0.42, 0.04);
  botte(socle, x1 - 1.15, 0.52, zc - allee + 0.45, -0.1);
  botte(socle, x1 - 2.3, 0, zc - allee + 0.42, 0.1);
  socle.dans(x0 + 2.2, 0, zc - allee + 0.5);
  for (const dx of [-0.45, 0.45]) {
    socle.poutre("bois", [dx, 0, -0.2], [dx, 0.96, 0], 0.05, 0.05, { c: "#6d4326" });
    socle.poutre("bois", [dx, 0, 0.2], [dx, 0.96, 0], 0.05, 0.05, { c: "#6d4326" });
  }
  socle.poutre("bois", [-0.5, 0.98, 0], [0.5, 0.98, 0], 0.09, 0.06, { c: "#7a5636", ch: 0.012 });
  socle.boite("cuir", 0.5, 0.14, 0.44, { y: 1.08, c: "#5a2e18", ch: 0.05 });
  socle.boite("mat", 0.62, 0.02, 0.66, { y: 1.01, c: "#7a3a2a", ch: 0.006 });
  socle.sors();
  // Le chevalet des harnais, contre un poteau : les colliers pendus.
  for (const [dz, c] of [[0, "#3a2010"], [0.46, "#4a2a14"]]) socle.anneau("cuir", 0.26, 0.16, 0.08, { axe: "x", x: x0 + 0.86 + pas, y: 2, z: zc + allee - 0.3 - dz, c, segs: 16 });
  // La fourche, posée de biais.
  socle.tube("bois", [[x1 - 3.5, 0.02, zc - allee + 0.2, 0.016], [x1 - 3.3, 1.5, zc - allee + 0.02, 0.016]], { c: "#a57d4e", cotes: 5 });
  for (const q of [-0.05, 0, 0.05]) socle.tube("fer", [[x1 - 3.5 + q, 0.02, zc - allee + 0.24, 0.006], [x1 - 3.46 + q, 0.34, zc - allee + 0.17, 0.008]], { c: FER, cotes: 3 });
  // La lanterne de l'allée, à la poutre, et celle du fenil.
  for (const x of [x0 + L * 0.35, x0 + L * 0.72]) {
    socle.tube("fer", [[x, hMur - 0.02, zc, 0.008], [x, 3.25, zc, 0.008]], { c: FER, cotes: 4, bouts: false });
    socle.tour("fer", [[0.03, 3.25, FER], [0.09, 3.18, FER], [0.05, 3.12, FER]], { x, z: zc, segs: 8 });
    socle.tour("lueur", [[0.05, 2.92, "#ffe2a8"], [0.065, 3.02, "#fff0c0"], [0.05, 3.12, "#ffe2a8"]], { x, z: zc, segs: 8 });
    socle.tour("fer", [[0.07, 2.84, FER], [0.07, 2.92, FER], [0.02, 2.94, FER]], { x, z: zc, segs: 8 });
  }

  // ---- Le fenil, de chaque côté, à hauteur de plancher ; le foin en tas, les bottes, la balustrade.
  const fenil = (s) => {
    const zf = zc + s * allee, zb = s > 0 ? z1 : z0;
    const pl = [[x0, Math.min(zf, zb)], [x1, Math.min(zf, zb)], [x1, Math.max(zf, zb)], [x0, Math.max(zf, zb)]];
    const q = nouveau({ poly: pl, h: H - 0.02, sous: true });
    lames(q.F, pl, H, [0.27, 0.17, 0.1], "x");
    q.F.boite("bois", L, 0.18, Math.abs(zb - zf), { x: (x0 + x1) / 2, y: H - 0.1, z: (zf + zb) / 2, c: "#3a2616", ch: 0.004 });
    q.F.boite("bois", L, 0.26, 0.2, { x: (x0 + x1) / 2, y: H - 0.15, z: zf, c: "#4a2c18", ch: 0.02 });
    const zh = zb - s * 1.45;
    tasFoin(q.F, x0 + L * 0.25, H, zh, 2, 0.65, 1.35);
    tasFoin(q.F, x0 + L * 0.66, H, zh, 2.3, 0.65, 1.2);
    for (const [dx, y, a] of [[1, 0, 0], [2.3, 0, 0.1], [1.6, 0.52, -0.1]]) botte(q.F, x0 + dx, H, zf + s * 0.9, a);
    // La balustrade, sauf en haut de l'échelle et à la passerelle.
    const haut = (xa, xb, debut = true) => {
      if (xb - xa < 0.2) return;
      const a = [xa, zf], b = [xb, zf];
      q.F.poutre("bois", [a[0], H + 1.02, a[1]], [b[0], H + 1.02, b[1]], 0.08, 0.05, { c: "#7a5636", ch: 0.014 });
      q.F.poutre("bois", [a[0], H + 0.5, a[1]], [b[0], H + 0.5, b[1]], 0.05, 0.08, { c: "#6d4326" });
      for (let x = xa; x <= xb + 0.01; x += (xb - xa) / Math.max(1, Math.round((xb - xa) / 1.5))) q.F.boite("bois", 0.09, 1.04, 0.09, { x, y: H + 0.52, z: zf, c: "#6d4326", fil: "y", ch: 0.012 });
      void debut;
    };
    const cases = s > 0 ? [[x0 + 0.2, xEchelle - 0.6], [xEchelle + 0.6, xPont - largePont / 2], [xPont + largePont / 2, x1 - 0.2]] : [[x0 + 0.2, xPont - largePont / 2], [xPont + largePont / 2, x1 - 0.2]];
    for (const [xa, xb] of cases) haut(xa, xb);
  };
  fenil(1);
  fenil(-1);
  // La passerelle qui relie les deux fenils, l'échelle qui y monte.
  {
    const q = nouveau({ poly: [[xPont - largePont / 2, zc - allee], [xPont + largePont / 2, zc - allee], [xPont + largePont / 2, zc + allee], [xPont - largePont / 2, zc + allee]], h: H - 0.02, sous: true });
    lames(q.F, q.poly, H, [0.3, 0.19, 0.11], "x");
    for (const s of [-1, 1]) {
      const x = xPont + (s * largePont) / 2;
      q.F.poutre("bois", [x, H - 0.08, zc - allee], [x, H - 0.08, zc + allee], 0.12, 0.16, { c: "#4a2c18", ch: 0.012 });
      q.F.poutre("bois", [x, H + 1, zc - allee], [x, H + 1, zc + allee], 0.07, 0.05, { c: "#7a5636", ch: 0.012 });
      for (const z of [zc - allee, zc, zc + allee]) q.F.boite("bois", 0.08, 1.02, 0.08, { x, y: H + 0.5, z, c: "#6d4326", fil: "y", ch: 0.01 });
    }
  }
  {
    const socle = qSt[1].F;
    const zB = zc + allee - 0.52;
    socle.dans(xEchelle, 0, 0);
    for (const s of [-0.24, 0.24]) socle.poutre("bois", [s, 0, zB], [s, H + 0.9, zc + allee + 0.08], 0.05, 0.08, { c: "#8a6a44" });
    for (let k = 1; k <= 12; k += 1) {
      const t = k / 13, y = t * (H + 0.9), z = zB + t * (allee + 0.08 - (allee - 0.52));
      socle.tube("bois", [[-0.24, y, zc + (z - zc), 0.016], [0.24, y, zc + (z - zc), 0.016]], { c: "#a58a58", cotes: 5 });
    }
    socle.sors();
  }

  // ---- La charpente : les entraits, les arbalétriers, les poinçons. Vue d'au-dessus, elle s'en va.
  const qC = nouveau({ poly, h: 0, auDessus: hMur + 0.5 });
  for (const x of repartition) {
    qC.F.poutre("bois", [x, hMur, z0], [x, hMur, z1], 0.18, 0.24, { c: "#4a2c18", ch: 0.02 });
    qC.F.poutre("bois", [x, hMur - 0.2, z0 + 0.1], [x, hFaite - 0.42, zc], 0.16, 0.2, { c: "#4a2c18", ch: 0.018 });
    qC.F.poutre("bois", [x, hMur - 0.2, z1 - 0.1], [x, hFaite - 0.42, zc], 0.16, 0.2, { c: "#4a2c18", ch: 0.018 });
    qC.F.boite("bois", 0.14, hFaite - hMur - 0.4, 0.14, { x, y: (hMur + hFaite - 0.4) / 2, z: zc, c: "#4a2c18", fil: "y", ch: 0.014 });
    for (const s of [-1, 1]) qC.F.poutre("bois", [x, hMur + 0.1, zc], [x, hMur + (hFaite - hMur) * 0.62, zc + s * D * 0.19], 0.1, 0.12, { c: "#54321d" });
  }
  for (const [z, y] of [[zc, hFaite - 0.46], [zc - D * 0.25, (hFaite + hMur) / 2 - 0.42], [zc + D * 0.25, (hFaite + hMur) / 2 - 0.42]]) qC.F.poutre("bois", [x0, y, z], [x1, y, z], 0.14, 0.16, { c: "#54321d", ch: 0.014 });
  // Sous la pente, le haut des pignons : une planche de rive qui suit le toit.
  for (const [q, x] of [[qO, x0 + 0.03], [qE, x1 - 0.03]]) for (const z of [z0, z1]) q.F.poutre("bois", [x, hMur - 0.1, z], [x, hFaite - 0.12, zc], 0.14, 0.42, { c: "#3a2616", ch: 0.012 });

  // ---- Le toit, ses bardeaux ; le lanterneau au faîte, sa girouette.
  const gT = new THREE.Group();
  const T = atelier(gT, { texture: "planches", mur: "#54392c", clair: "#6d4a30", plancher: "#7e5a38", sombre: "#332318", toit: "#5e4a3e", base: "#47301f", bois: "#3f2a1e" });
  T.toit2p(x0, z0, x1, z1, "x", hMur, hFaite, { d: 0.55, pignons: false, matPignon: T.m.mur });
  const qL = nouveau({ poly, h: 0, groupeT: gT, sous: true, hS: hFaite + 2 });
  {
    /* Le lanterneau : un socle bardé à cheval sur le faîte (il descend sous les deux pentes), quatre poteaux et leurs abat-vent,
       la sablière qui les coiffe, et le petit toit à quatre pans posé dessus, avec sa planche de rive et son plafond. Avant, les
       poteaux partaient du faîte au-dessus du vide des pentes et le toit flottait trente centimètres au-dessus d'eux. */
    const Fl = qL.F, xm = (x0 + x1) / 2, c = 0.8, s = 0.95;
    const pente = (hFaite - hMur) / (D / 2), yb = hFaite + 0.3, yp = yb + 0.92;
    const ySous = hFaite - pente * s - 0.08;
    Fl.boite("bois", s * 2, yb - ySous, s * 2, { x: xm, y: (yb + ySous) / 2, z: zc, c: "#54392c", fil: "y", ch: 0.01 });
    for (let k = -3; k <= 3; k += 1) for (const sz of [-1, 1]) Fl.boite("bois", 0.05, yb - ySous - 0.02, 0.022, { x: xm + k * 0.27, y: (yb + ySous) / 2, z: zc + sz * (s + 0.011), c: "#47301f", fil: "y", ch: 0.004 });
    Fl.boite("bois", s * 2 + 0.12, 0.08, s * 2 + 0.12, { x: xm, y: yb + 0.02, z: zc, c: "#6d4a30", ch: 0.012 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Fl.boite("bois", 0.13, yp - yb, 0.13, { x: xm + sx * c, y: (yb + yp) / 2, z: zc + sz * c, c: "#3f2a1e", fil: "y", ch: 0.012 });
    // Les abat-vent : le haut rentre, le bas sort, la pluie glisse dehors.
    for (let k = 0; k < 5; k += 1) for (const [sx, sz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const l = 2 * c - 0.12, y = yb + 0.2 + k * 0.155;
      Fl.boite("bois", sx ? 0.024 : l, 0.15, sx ? l : 0.024, { x: xm + sx * c, y, z: zc + sz * c, rx: sx ? 0 : -sz * 0.62, rz: sx ? sx * 0.62 : 0, c: "#4a3226", ch: 0.003 });
    }
    for (const sz of [-1, 1]) {
      Fl.boite("bois", 2 * c + 0.2, 0.12, 0.16, { x: xm, y: yp - 0.06, z: zc + sz * c, c: "#6d4a30", ch: 0.01 });
      Fl.boite("bois", 0.16, 0.12, 2 * c - 0.16, { x: xm + sz * c, y: yp - 0.06, z: zc, c: "#6d4a30", ch: 0.01 });
    }
    // Le petit toit à quatre pans : il repose sur la sablière.
    const r = 1.18, ye = yp + 0.08, ys = ye + 0.86;
    const coins = [[-r, -r], [r, -r], [r, r], [-r, r]];
    Fl.quad("peint", [xm - r, yp, zc - r], [xm + r, yp, zc - r], [xm + r, yp, zc + r], [xm - r, yp, zc + r], "#3a2c22");
    for (let k = 0; k < 4; k += 1) {
      const a = coins[k], b = coins[(k + 1) % 4];
      Fl.quad("peint", [xm + b[0], ye, zc + b[1]], [xm + a[0], ye, zc + a[1]], [xm, ys, zc], [xm, ys, zc], "#54463c");
      Fl.quad("bois", [xm + b[0], yp, zc + b[1]], [xm + a[0], yp, zc + a[1]], [xm + a[0], ye, zc + a[1]], [xm + b[0], ye, zc + b[1]], "#6d4a30");
    }
    Fl.tube("fer", [[xm, ys - 0.1, zc, 0.016], [xm, ys + 0.9, zc, 0.01]], { c: "#26262a", cotes: 5 });
    Fl.boule("laiton", 0.05, { x: xm, y: ys + 0.2, z: zc, c: "#b08a44", segs: 6 });
    Fl.tube("fer", [[xm - 0.42, ys + 0.5, zc, 0.006], [xm + 0.42, ys + 0.5, zc, 0.006]], { c: "#26262a", cotes: 4, bouts: false });
    Fl.tube("fer", [[xm, ys + 0.5, zc - 0.3, 0.005], [xm, ys + 0.5, zc + 0.3, 0.005]], { c: "#26262a", cotes: 4, bouts: false });
    Fl.boite("fer", 0.6, 0.18, 0.012, { x: xm + 0.1, y: ys + 0.72, z: zc, c: "#26262a", ch: 0.002 });
  }

  // ---- La forge : l'appentis ouvert sur l'est, son foyer, son enclume, sa meule, ses roues à cercler.
  const fx1 = x1 + FO.large;
  const gTF = new THREE.Group();
  const TF = atelier(gTF, { texture: "planches", mur: "#54392c", clair: "#6d4a30", plancher: "#7e5a38", sombre: "#332318", toit: "#5e4a3e", base: "#47301f", bois: "#3f2a1e" });
  TF.carreau([[x1, FO.hHaut, zc - FO.demi - 0.3], [fx1 + 0.4, FO.hBas, zc - FO.demi - 0.3], [fx1 + 0.4, FO.hBas, zc + FO.demi + 0.3], [x1, FO.hHaut, zc + FO.demi + 0.3]]);
  const qTF = nouveau({ poly: [[x1, zc - FO.demi], [fx1, zc - FO.demi], [fx1, zc + FO.demi], [x1, zc + FO.demi]], h: 0, groupeT: gTF, sous: true, hS: FO.hHaut + 2 });
  {
    // Sa charpente, sous les bardeaux.
    for (const z of [zc - FO.demi, zc, zc + FO.demi]) {
      qTF.F.poutre("bois", [x1, FO.hHaut - 0.14, z], [fx1 + 0.2, FO.hBas - 0.12, z], 0.12, 0.16, { c: "#4a2c18", ch: 0.012 });
    }
    qTF.F.poutre("bois", [fx1, FO.hBas - 0.12, zc - FO.demi - 0.2], [fx1, FO.hBas - 0.12, zc + FO.demi + 0.2], 0.16, 0.2, { c: "#4a2c18", ch: 0.018 });
  }
  const Ff = socle;
  for (const z of [zc - FO.demi, zc, zc + FO.demi]) {
    Ff.boite("bois", 0.2, FO.hBas - 0.2, 0.2, { x: fx1, y: (FO.hBas - 0.2) / 2, z, c: "#4a2c18", fil: "y", ch: 0.02 });
    for (const s of [-1, 1]) if ((z === zc) || (s > 0 ? z < zc : z > zc)) Ff.poutre("bois", [fx1, FO.hBas - 0.9, z], [fx1, FO.hBas - 0.28, z + s * 0.7], 0.1, 0.1, { c: "#54321d" });
  }
  // Le mur de fond, au nord : les planches, les outils pendus.
  bardage(Ff, [x1, zc - FO.demi], [fx1, zc - FO.demi], () => FO.hBas - 0.1, [], "#4a3226");
  // Le sol, noir de suie.
  Ff.boite("mat", FO.large, 0.024, FO.demi * 2, { x: x1 + FO.large / 2, y: 0.012, z: zc, c: "#3a2c20", ch: 0 });
  // Le foyer de briques, la hotte, le tuyau, les braises.
  {
    const hx = x1 + FO.large * 0.52, hz = zc - FO.demi + 1.05;
    for (let k = 0; k < 7; k += 1) for (let j = 0; j < 8; j += 1) {
      const dec = k % 2 ? 0.12 : 0;
      Ff.boite("mat", 0.25, 0.12, 0.25, { x: hx - 0.84 + j * 0.24 + dec, y: 0.07 + k * 0.125, z: hz + 0.72, c: varie("#7c4a38", 0.12), ch: 0.008 });
      Ff.boite("mat", 0.25, 0.12, 0.25, { x: hx - 0.84 + j * 0.24 + dec, y: 0.07 + k * 0.125, z: hz - 0.72, c: varie("#7c4a38", 0.12), ch: 0.008 });
    }
    for (let k = 0; k < 7; k += 1) for (let j = 0; j < 6; j += 1) for (const s of [-1, 1]) Ff.boite("mat", 0.25, 0.12, 0.25, { x: hx + s * 0.96, y: 0.07 + k * 0.125, z: hz - 0.6 + j * 0.24, c: varie("#7c4a38", 0.12), ch: 0.008 });
    Ff.boite("mat", 2, 0.08, 1.54, { x: hx, y: 0.9, z: hz, c: "#2a221c", ch: 0.01 });
    Ff.boule("lueur", 0.34, { x: hx, y: 0.92, z: hz, c: "#ff6a20", sx: 1.3, sy: 0.3, sz: 1, segs: 8 });
    for (let i = 0; i < 12; i += 1) Ff.boule("noir", 0.06 + hasard() * 0.04, { x: hx + (hasard() - 0.5) * 0.9, y: 0.95, z: hz + (hasard() - 0.5) * 0.7, c: "#1c1612", segs: 5 });
    Ff.tour("fer", [[0.82, 1.9, "#2a2a2e", true], [0.82, 2.0, "#2a2a2e"], [0.22, 2.7, "#2a2a2e"], [0.14, 2.76, "#2a2a2e"]], { x: hx, z: hz, segs: 4, angle: Math.PI / 4 });
    Ff.tube("fer", [[hx, 2.7, hz, 0.14], [hx, 5.3, hz, 0.14]], { c: "#26262a", cotes: 10, bouts: false });
    Ff.tour("fer", [[0.16, 5.3, "#26262a", true], [0.28, 5.42, "#26262a"], [0.28, 5.5, "#26262a"], [0.04, 5.68, "#26262a"]], { x: hx, z: hz, segs: 10 });
    for (const [dx, dz] of [[-0.72, -0.62], [0.72, -0.62], [-0.72, 0.62], [0.72, 0.62]]) Ff.tube("fer", [[hx + dx, 0.96, hz + dz, 0.014], [hx + dx, 1.98, hz + dz, 0.014]], { c: "#26262a", cotes: 4 });
    // Le soufflet, sur le côté.
    Ff.dans(hx - 1.45, 0.72, hz);
    Ff.boite("bois", 0.8, 0.05, 0.5, { y: 0.18, ry: 0, rz: 0.12, c: "#5e3b1f", ch: 0.01 });
    Ff.boite("bois", 0.8, 0.05, 0.5, { y: -0.14, c: "#5e3b1f", ch: 0.01 });
    Ff.boite("cuir", 0.72, 0.28, 0.42, { y: 0.02, c: "#3a2010", ch: 0.05 });
    for (const q of [[-0.3, -0.72], [0.3, -0.72]]) Ff.tube("bois", [[q[0], -0.14, -0.2, 0.024], [q[0], q[1], -0.24, 0.024]], { c: "#4a2c18", cotes: 5 });
    Ff.tube("fer", [[0.4, 0.02, 0, 0.04], [0.76, 0.14, 0, 0.03]], { c: "#26262a", cotes: 6 });
    Ff.sors();
  }
  // L'enclume sur son billot, le baquet, le râtelier à fers, la meule, les roues.
  {
    const ax = FO.enclume[0], az = FO.enclume[1];
    Ff.tour("bois", [[0.27, 0, "#6d4a30", true], [0.31, 0.08, "#5e3b1f"], [0.3, 0.6, "#6d4a30"], [0.28, 0.66, "#8a6a44", true], [0, 0.67, "#8a6a44"]], { x: ax, z: az, segs: 12 });
    Ff.boite("fer", 0.3, 0.05, 0.24, { x: ax, y: 0.695, z: az, c: "#2a2a2e", ch: 0.006 });
    Ff.boite("fer", 0.16, 0.12, 0.12, { x: ax, y: 0.78, z: az, c: "#2a2a2e", ch: 0.008 });
    Ff.boite("fer", 0.42, 0.09, 0.15, { x: ax - 0.02, y: 0.88, z: az, c: "#3a3a3e", ch: 0.008 });
    Ff.tube("fer", [[ax + 0.19, 0.885, az, 0.056], [ax + 0.42, 0.895, az, 0.008]], { c: "#3a3a3e", cotes: 7 });
    Ff.tube("bois", [[ax - 0.1, 0.94, az + 0.02, 0.016], [ax - 0.34, 0.97, az + 0.2, 0.016]], { c: "#a57d4e", cotes: 5 });
    Ff.boite("fer", 0.05, 0.07, 0.13, { x: ax - 0.08, y: 0.96, z: az, c: "#26262a", ch: 0.006 });
    // Le baquet de trempe.
    const bx = FO.baquet[0], bz = FO.baquet[1];
    Ff.tour("bois", [[0.38, 0, "#6d4a30", true], [0.44, 0.3, "#5e3b1f"], [0.46, 0.56, "#5e3b1f"], [0.41, 0.56, "#3a4a50"], [0, 0.46, "#3a4a50"]], { x: bx, z: bz, segs: 16 });
    for (const y of [0.1, 0.46]) Ff.anneau("fer", 0.465 - (0.46 - y) * 0.07, 0.42, 0.03, { axe: "y", x: bx, y, z: bz, c: "#26262a", segs: 16 });
    // Le râtelier à outils, sur le mur du fond.
    const zp = zc - FO.demi + 0.12;
    Ff.boite("bois", 2.2, 0.08, 0.04, { x: x1 + 1.5, y: 1.7, z: zp, c: "#6d4a30", ch: 0.008 });
    for (let k = 0; k < 7; k += 1) {
      const x = x1 + 0.6 + k * 0.3;
      if (k % 2) Ff.anneau("fer", 0.07, 0.05, 0.02, { axe: "z", x, y: 1.44, z: zp + 0.03, c: "#26262a", segs: 12 });
      else Ff.tube("fer", [[x, 1.72, zp + 0.03, 0.009], [x + 0.02, 1.04, zp + 0.03, 0.012]], { c: "#26262a", cotes: 4 });
    }
    // La meule sur son chevalet.
    const mx = FO.meule[0], mz = FO.meule[1];
    for (const s of [-1, 1]) {
      Ff.poutre("bois", [mx + s * 0.34, 0, mz - 0.34], [mx + s * 0.28, 0.62, mz], 0.06, 0.06, { c: "#6d4326" });
      Ff.poutre("bois", [mx + s * 0.34, 0, mz + 0.34], [mx + s * 0.28, 0.62, mz], 0.06, 0.06, { c: "#6d4326" });
    }
    Ff.anneau("mat", 0.36, 0.05, 0.1, { axe: "x", x: mx, y: 0.64, z: mz, c: "#a0988a", segs: 24 });
    Ff.tube("fer", [[mx - 0.42, 0.64, mz, 0.018], [mx + 0.42, 0.64, mz, 0.018], [mx + 0.42, 0.42, mz + 0.14, 0.012]], { c: "#26262a", cotes: 5 });
    // Les roues à cercler, appuyées dehors contre le poteau.
    const zr = zc + FO.demi - 0.5;
    for (const [dx, r, a] of [[0.35, 0.72, 0.15], [0.62, 0.62, 0.2]]) {
      Ff.dans(fx1 - 0.5 + dx, r, zr, 0, 0, a);
      Ff.dans(0, 0, 0, 0, Math.PI / 2, 0);
      tailleRoue(Ff, r, { c: "#a57d4e", rayons: 12, lod: 1 });
      Ff.sors();
      Ff.sors();
    }
    // Des barres de fer, des fers à cheval sur un clou.
    for (let k = 0; k < 7; k += 1) Ff.tube("fer", [[x1 + 0.3 + k * 0.05, 0.02, zc + FO.demi - 0.3, 0.012], [x1 + 0.36 + k * 0.05, 2.4, zc + FO.demi - 0.04, 0.012]], { c: "#2f2f33", cotes: 4 });
  }

  // ---- Tout finir.
  scene.add(socle.finir());
  const liste = [];
  for (const q of occ) {
    const mats = nouvellesMatieres();
    const gr = q.F.finir(null, mats);
    if (q.groupeT) { gr.add(q.groupeT); K.fusionner(q.groupeT); }
    scene.add(gr);
    const o = { groupe: gr, poly: q.poly, h: q.hS ?? q.h, sous: q.hS ? false : q.sous, dos: q.dos, siDedans: q.siDedans, auDessus: q.auDessus, opacite: 1, vise: 1 };
    if (q.legers) for (const l of q.legers) gr.add(l);
    liste.push(o);
  }
  return liste;
}
