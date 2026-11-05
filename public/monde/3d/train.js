/* Armadillo en 3D — le train. Une locomotive américaine 4-4-0 de 1880 : cheminée en diamant, grande lanterne, chasse-pierres, roues motrices rouges, bielles qui travaillent pour de vrai ; son tender et ses bûches ;
   un fourgon ; deux voitures de voyageurs à lanterneau, plateformes, marchepieds, bogies à balanciers, et un vrai intérieur où l'on peut marcher pendant que le pays défile derrière les fenêtres.
   Repère de chaque véhicule : l'avant vers +x, le dessus des rails à y = 0, l'axe de la voie à z = 0. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, lisser, rgb, nouvellesMatieres } from "./fabrique.js";
import { tailleRoue } from "./attelages.js";

const nuance = (hex, k) => { const c = rgb(hex); return [c[0] * k, c[1] * k, c[2] * k]; };
const FER = "#2b2c30", FER2 = "#191a1e", ACIER = "#6b6e74", LAITON = "#c9a14e", ROUGE = "#9c2f20", VERT = "#27372d", NOIR = "#141416", BOIS_CAB = "#7a3b1f", CREME = "#e2cfa1";
const ECART = 0.72;

// Une paire de roues, sur leur essieu : un seul objet qui tourne.
function essieu(r, o = {}) {
  const F = new Fabrique();
  const { c = FER, rayons = 10, fer = ACIER, large = 0.13, moyeu = 0.1 } = o;
  for (const s of [-1, 1]) {
    F.dans(0, 0, s * ECART);
    tailleRoue(F, r, { c, rayons, fer, large, moyeu });
    // Le boudin : le rebord côté intérieur de la voie.
    F.anneau("fer", r + 0.028, r - 0.03, 0.022, { z: -s * 0.06, c: fer, segs: 40 });
    F.sors();
  }
  F.tube("fer", [[0, 0, -ECART, 0.05], [0, 0, ECART, 0.05]], { c: FER2, cotes: 8, bouts: false });
  const g = F.finir();
  g.userData.vivant = true;
  g.userData.rayon = r;
  return g;
}
const TOURNE = (o, liste) => { liste.push(o); return o; };

// Un bogie à balanciers : les longerons de fer plat en arc, les boîtes d'essieu, le ressort au milieu. Les deux essieux tournent à part.
function bogie(parent, x, roues, o = {}) {
  const { empat = 1.4, r = 0.42, y = r } = o;
  const F = new Fabrique();
  for (const s of [-1, 1]) {
    const z = s * (ECART + 0.2);
    // L'arc de fer, le fer du bas, les colonnes, le ressort en lame.
    F.tube("fer", [[-empat / 2 - 0.18, y + 0.06, z, 0.018], [-empat / 2, y + 0.06, z, 0.018], [-empat / 2 + 0.22, y + 0.3, z, 0.018], [empat / 2 - 0.22, y + 0.3, z, 0.018], [empat / 2, y + 0.06, z, 0.018], [empat / 2 + 0.18, y + 0.06, z, 0.018]], { c: FER, cotes: 4, ecr: 0.5, haut: [0, 0, 1] });
    F.tube("fer", [[-empat / 2 - 0.18, y - 0.04, z, 0.016], [-empat / 2, y - 0.04, z, 0.016], [-empat / 2 + 0.26, y - 0.2, z, 0.016], [empat / 2 - 0.26, y - 0.2, z, 0.016], [empat / 2, y - 0.04, z, 0.016], [empat / 2 + 0.18, y - 0.04, z, 0.016]], { c: FER, cotes: 4, ecr: 0.5, haut: [0, 0, 1] });
    for (const e of [-1, 1]) {
      F.boite("fer", 0.2, 0.2, 0.12, { x: (e * empat) / 2, y, z, c: FER2, ch: 0.015 });
      F.boite("fer", 0.12, 0.04, 0.14, { x: (e * empat) / 2, y: y + 0.125, z, c: FER, ch: 0.006 });
      F.boite("fer", 0.03, 0.5, 0.05, { x: e * 0.3, y: y + 0.05, z, c: FER, ch: 0.004 });
    }
    // Les lames du ressort, au milieu.
    for (let k = 0; k < 4; k += 1) F.boite("fer", 0.42 - k * 0.07, 0.018, 0.09, { y: y + 0.07 + k * 0.022, z, c: k % 2 ? FER : FER2, ch: 0.003 });
    F.tube("fer", lisser([[0, y - 0.17, z, 0.038], [0, y + 0.05, z, 0.032]], 1), { c: ACIER, cotes: 7 });
  }
  // La traverse danseuse, le pivot, les freins. Et ce qui porte la caisse : la crapaudine, les deux lissoirs.
  F.boite("bois", 0.2, 0.15, ECART * 2 + 0.5, { y: y + 0.27, c: "#3a2a1e", fil: "z", ch: 0.012 });
  F.boite("bois", 0.36, 0.34, 1.8, { y: y + 0.48, c: "#2a1d14", fil: "z", ch: 0.02 });
  for (const s of [-1, 1]) F.boite("fer", 0.14, 0.2, 0.14, { y: y + 0.54, z: s * 0.82, c: FER2, ch: 0.012 });
  F.tour("fer", [[0.2, y + 0.62, FER2, true], [0.2, y + 0.72, FER2, true], [0, y + 0.72, FER2]], { segs: 12 });
  for (const e of [-1, 1]) {
    F.boite("fer", 0.05, 0.08, ECART * 2 + 0.3, { x: e * 0.3, y: y - 0.05, c: FER2, fil: "z", ch: 0.006 });
    for (const s of [-1, 1]) F.boite("bois", 0.07, 0.22, 0.09, { x: e * (empat / 2 - r - 0.03), y: y + 0.02, z: s * ECART, c: "#3a2a1e", ch: 0.008 });
  }
  const g = F.finir();
  g.position.set(x, 0, 0);
  parent.add(g);
  for (const e of [-1, 1]) {
    const w = TOURNE(essieu(r, { rayons: 8 }), roues);
    w.position.set(x + (e * empat) / 2, r, 0);
    parent.add(w);
  }
}

// ---------------------------------------------------------------------------------------- la locomotive
export function locomotive() {
  const g = new THREE.Group();
  g.name = "locomotive";
  const roues = [];
  const F = new Fabrique();
  const yB = 2.02, rB = 0.76, xAvB = 2.05, xArB = -1.7;
  // Le châssis : les longerons, le tablier, la poutre avant, la poutre de queue.
  for (const s of [-1, 1]) {
    F.boite("fer", 6.3, 0.14, 0.08, { x: -0.2, y: 1.22, z: s * 0.5, c: FER, ch: 0.01 });
    F.boite("fer", 6.3, 0.05, 0.05, { x: -0.2, y: 0.98, z: s * 0.5, c: FER2, ch: 0.006 });
    for (const x of [-2.2, -0.6, 1.0]) F.boite("fer", 0.07, 0.25, 0.07, { x, y: 1.09, z: s * 0.5, c: FER2, ch: 0.006 });
  }
  F.boite("peint", 0.2, 0.34, 2.3, { x: 3.25, y: 1.12, c: ROUGE, ch: 0.018 });
  F.boite("laiton", 0.03, 0.2, 0.56, { x: 3.36, y: 1.14, c: LAITON, ch: 0.004 });
  // Le chasse-pierres : des lattes rouges qui convergent vers le bas et vers l'avant.
  const pointe = [4.5, 0.2, 0];
  F.tube("fer", [[3.32, 1.0, -1.1, 0.024], [3.32, 1.0, 1.1, 0.024]], { c: FER, cotes: 6 });
  for (let i = 0; i <= 12; i += 1) {
    const z = -1.1 + (i / 12) * 2.2;
    F.poutre("peint", [3.32, 0.98, z], [4.45, 0.2 + Math.abs(z) * 0.05, z * 0.1], 0.05, 0.035, { c: nuance(ROUGE, i % 2 ? 1 : 0.86), ch: 0.006 });
  }
  for (let i = 0; i <= 8; i += 1) {
    const z = -1.1 + (i / 8) * 2.2;
    F.poutre("peint", [3.3, 0.24, z], [4.45, 0.2, z * 0.08], 0.05, 0.05, { c: ROUGE, ch: 0.006 });
    F.poutre("peint", [3.3, 0.24, z], [3.32, 0.98, z], 0.05, 0.05, { c: nuance(ROUGE, 0.9), ch: 0.006 });
  }
  F.boule("fer", 0.05, { x: pointe[0], y: pointe[1] + 0.02, z: 0, c: FER, segs: 6 });
  // L'attelage à l'avant.
  F.boite("fer", 0.34, 0.1, 0.1, { x: 3.46, y: 0.96, c: FER2, ch: 0.01 });

  // La chaudière : la tôle bleuie, ses frettes de laiton, la boîte à fumée noire.
  const profil = [[rB - 0.06, xArB, nuance(VERT, 0.9), true], [rB, xArB + 0.02, VERT, true]];
  for (let x = xArB + 0.5, i = 0; x < xAvB; x += 0.86, i += 1) {
    profil.push([rB, x - 0.04, VERT, true], [rB + 0.012, x - 0.035, LAITON, true], [rB + 0.012, x + 0.035, LAITON, true], [rB, x + 0.04, VERT, true]);
  }
  profil.push([rB, xAvB - 0.02, VERT, true], [rB + 0.03, xAvB, FER2, true], [rB + 0.03, xAvB + 0.06, FER2, true], [rB + 0.01, xAvB + 0.06, NOIR, true], [rB + 0.01, 3.06, NOIR, true], [rB + 0.03, 3.07, FER2, true], [rB + 0.03, 3.1, FER2, true]);
  F.dans(0, yB, 0);
  F.tour("peint", profil, { axe: "x", segs: 32 });
  F.sors();
  // La porte de la boîte à fumée, ronde, ses gonds, son volant.
  F.dans(3.1, yB, 0);
  F.tour("peint", [[0, 0.09, FER2], [0.1, 0.088, FER2], [0.62, 0.05, NOIR], [0.7, 0.02, NOIR, true], [0.74, 0, FER2]], { axe: "x", segs: 32 });
  F.anneau("laiton", 0.71, 0.68, 0.02, { x: 0.045, axe: "x", c: LAITON, segs: 32 });
  F.tube("laiton", lisser([[0.1, 0, -0.16, 0.012], [0.11, 0.05, -0.1, 0.012], [0.11, 0, 0, 0.018], [0.11, -0.05, 0.1, 0.012], [0.1, 0, 0.16, 0.012]], 2), { c: LAITON, cotes: 5 });
  for (const y of [0.3, -0.3]) F.boite("fer", 0.03, 0.05, 0.7, { x: 0.06, y, z: 0.33, c: FER2, ch: 0.004 });
  F.sors();
  // Le numéro, à l'avant, et le foyer.
  F.boite("fer", 2.05, 1.5, 1.26, { x: -2.35, y: 1.85, c: VERT, ch: 0.03 });

  // Le tablier : les passerelles de chaque côté, avec leur liseré jaune.
  for (const s of [-1, 1]) {
    F.boite("peint", 5.6, 0.04, 0.44, { x: 0.3, y: 1.6, z: s * 0.97, c: "#1f1c1a", ch: 0.008 });
    F.boite("laiton", 5.6, 0.02, 0.012, { x: 0.3, y: 1.59, z: s * 1.19, c: LAITON, ch: 0.002 });
    F.boite("fer", 5.6, 0.1, 0.03, { x: 0.3, y: 1.54, z: s * 1.18, c: FER2, ch: 0.004 });
    for (const x of [-1.6, 0, 1.6, 2.7]) F.poutre("fer", [x, 1.58, s * 0.55], [x, 1.58, s * 1.18], 0.04, 0.03, { c: FER2 });
    // La main courante, sur ses colonnettes.
    F.tube("laiton", [[-1.75, 2.42, s * 0.92, 0.012], [2.95, 2.42, s * 0.92, 0.012]], { c: LAITON, cotes: 6 });
    for (const x of [-1.3, -0.1, 1.1, 2.3]) F.poutre("laiton", [x, 2.42, s * 0.92], [x, 2.2, s * 0.74], 0.016, 0.016, { c: LAITON });
    // Les tuyaux de vapeur, et la pompe à eau.
    F.tube("laiton", [[-1.7, 1.72, s * 0.88, 0.024], [2.0, 1.72, s * 0.88, 0.024]], { c: LAITON, cotes: 6 });
    F.tube("fer", [[-1.7, 1.86, s * 0.84, 0.018], [1.9, 1.86, s * 0.84, 0.018]], { c: ACIER, cotes: 6 });
    // Le cylindre : la bonne grosse pièce, gainée, ses couvercles de laiton, le tiroir au-dessus.
    F.dans(2.45, 1.08, s * 1.02);
    F.tour("peint", [[0.0, -0.5, LAITON], [0.26, -0.5, LAITON, true], [0.285, -0.47, LAITON, true], [0.25, -0.46, VERT, true], [0.25, 0.34, VERT, true], [0.285, 0.35, LAITON, true], [0.285, 0.39, LAITON, true], [0.16, 0.42, LAITON], [0, 0.42, LAITON]], { axe: "x", segs: 22 });
    F.boite("peint", 0.76, 0.28, 0.3, { x: -0.05, y: 0.38, z: s * 0.02, c: VERT, ch: 0.03 });
    F.boite("laiton", 0.72, 0.03, 0.31, { x: -0.05, y: 0.53, z: s * 0.02, c: LAITON, ch: 0.004 });
    F.sors();
    // La selle qui porte le cylindre, sous la boîte à fumée.
    F.poutre("fer", [2.45, 1.25, s * 0.5], [2.45, 1.28, s * 0.9], 0.8, 0.28, { c: FER2 });
    // Les glissières de la crosse.
    for (const y of [1.2, 0.96]) F.boite("fer", 1.56, 0.035, 0.06, { x: 1.2, y, z: s * 1.02, c: ACIER, ch: 0.004 });
    F.boite("fer", 0.08, 0.5, 0.08, { x: 0.46, y: 1.05, z: s * 1.02, c: FER, ch: 0.01 });
    // Les boîtes de sable sur les roues : le garde-boue qui couvre les grandes.
    const lig = [];
    for (let i = 0; i <= 18; i += 1) { const a = 0.25 + (i / 18) * (Math.PI - 0.5); lig.push([-1.2 + Math.cos(a) * 1.72, Math.max(1.52, 0.76 + Math.sin(a) * 0.86), s * 0.97]); }
    void lig;
    F.boite("peint", 3.0, 0.03, 0.34, { x: -1.15, y: 1.65, z: s * 0.97, c: nuance("#1f1c1a", 1.2), ch: 0.006 });
  }
  // La cheminée en diamant : le fût, le grand cône, le pare-étincelles, le chapeau.
  F.dans(2.62, yB + rB - 0.03, 0);
  F.tour("peint", [
    [0.3, 0, NOIR, true], [0.32, 0.1, NOIR], [0.2, 0.2, NOIR, true], [0.2, 0.75, NOIR], [0.23, 0.78, FER2, true], [0.23, 0.85, FER2, true], [0.21, 0.86, NOIR, true],
    [0.62, 1.36, NOIR, true], [0.65, 1.38, FER2, true], [0.65, 1.46, FER2, true], [0.6, 1.48, nuance(FER, 1.3), true], [0.42, 1.92, nuance(FER, 1.3), true], [0.42, 1.96, FER2, true], [0.3, 1.97, FER2, true], [0, 1.9, "#000000"],
  ], { axe: "y", segs: 24 });
  F.sors();
  // La grande lanterne : la boîte peinte, le verre, le toit, les ornements de laiton.
  F.dans(2.82, yB + rB + 0.34, 0);
  F.boite("fer", 0.3, 0.14, 0.5, { x: -0.06, y: -0.3, c: FER2, ch: 0.01 });
  F.boite("peint", 0.56, 0.5, 0.56, { c: ROUGE, ch: 0.018 });
  F.boite("lueur", 0.06, 0.4, 0.44, { x: 0.27, c: "#ffd27c", ch: 0.006 });
  F.anneau("laiton", 0.22, 0.19, 0.03, { x: 0.3, axe: "x", c: LAITON, segs: 20 });
  F.boite("laiton", 0.6, 0.03, 0.6, { y: 0.26, c: LAITON, ch: 0.006 });
  F.tour("peint", [[0.3, 0.27, NOIR], [0.16, 0.42, NOIR, true], [0.09, 0.44, NOIR, true], [0.07, 0.56, NOIR, true], [0.12, 0.58, LAITON, true], [0.02, 0.64, LAITON]], { segs: 12 });
  F.sors();
  // Les dômes de laiton : le sable, la vapeur ; la cloche entre les deux, le sifflet derrière.
  const dome = (x, h, r) => F.tour("laiton", [[r + 0.09, yB + rB - 0.12, LAITON, true], [r + 0.06, yB + rB - 0.02, LAITON], [r, yB + rB + 0.06, LAITON, true], [r, yB + rB + h * 0.62, LAITON], [r * 0.82, yB + rB + h * 0.9, LAITON], [r * 0.34, yB + rB + h, LAITON], [0, yB + rB + h + 0.005, LAITON]], { x, segs: 22 });
  dome(0.92, 0.66, 0.33);
  dome(-0.42, 0.84, 0.36);
  F.tour("laiton", [[0.05, yB + rB + 0.84, LAITON], [0.05, yB + rB + 1.0, LAITON, true], [0.07, yB + rB + 1.01, LAITON, true], [0.05, yB + rB + 1.12, LAITON], [0.012, yB + rB + 1.2, LAITON]], { x: -0.42, segs: 10 });
  // Le berceau de la cloche.
  for (const s of [-1, 1]) F.tube("fer", lisser([[1.72, yB + rB - 0.03, s * 0.2, 0.014], [1.72, yB + rB + 0.28, s * 0.2, 0.014], [1.72, yB + rB + 0.5, s * 0.05, 0.014]], 3), { c: FER, cotes: 5 });
  F.tour("laiton", [[0.19, yB + rB + 0.1, LAITON, true], [0.14, yB + rB + 0.14, LAITON], [0.1, yB + rB + 0.27, LAITON], [0.11, yB + rB + 0.34, LAITON], [0.05, yB + rB + 0.4, LAITON], [0, yB + rB + 0.4, LAITON]], { x: 1.72, segs: 16 });

  // La cabine : du bois verni, de grandes fenêtres, un toit arrondi qui déborde.
  const xC = -2.75, lC = 1.94, y0 = 1.62, hC = 2.02, zC = 1.08;
  const bois = BOIS_CAB;
  // Le plancher.
  F.boite("bois", lC + 0.5, 0.06, 2.3, { x: xC, y: y0, c: "#3a2a1e", fil: "x", ch: 0.008 });
  for (const s of [-1, 1]) {
    // Le soubassement, le bandeau, les montants, les fenêtres ouvertes.
    F.boite("bois", lC, 0.96, 0.05, { x: xC, y: y0 + 0.48, z: s * zC, c: bois, ch: 0.008 });
    for (let k = 0; k < 7; k += 1) F.boite("bois", 0.012, 0.92, 0.008, { x: xC - lC / 2 + 0.14 + k * 0.28, y: y0 + 0.48, z: s * (zC + 0.028), c: nuance(bois, 0.56), ch: 0.002, fil: "y" });
    F.boite("laiton", lC, 0.024, 0.06, { x: xC, y: y0 + 0.98, z: s * zC, c: LAITON, ch: 0.004 });
    F.boite("bois", lC, 0.24, 0.05, { x: xC, y: y0 + hC - 0.12, z: s * zC, c: bois, ch: 0.006 });
    for (const x of [-lC / 2 + 0.05, -0.02, lC / 2 - 0.05]) F.boite("bois", 0.1, hC - 0.2, 0.06, { x: xC + x, y: y0 + (hC - 0.2) / 2 + 0.02, z: s * zC, c: nuance(bois, 0.9), ch: 0.008, fil: "y" });
    // La main montoire et le marchepied.
    F.poutre("laiton", [xC - lC / 2 - 0.08, y0 + 1.2, s * (zC + 0.08)], [xC - lC / 2 - 0.08, y0 - 0.2, s * (zC + 0.08)], 0.022, 0.022, { c: LAITON });
    for (const y of [0.82, 0.42]) F.boite("fer", 0.42, 0.03, 0.2, { x: xC - lC / 2 + 0.08, y, z: s * 1.2, c: FER2, ch: 0.004 });
    F.poutre("fer", [xC - lC / 2 + 0.08, 1.56, s * 1.2], [xC - lC / 2 + 0.08, 0.4, s * 1.2], 0.05, 0.016, { c: FER2 });
  }
  // La façade avant de la cabine, autour de la chaudière, et l'arrière ouvert. Le fond de chaudière et ses manettes.
  F.boite("bois", 0.05, 1.0, zC * 2, { x: xC + lC / 2, y: y0 + 0.5, c: bois, fil: "z", ch: 0.006 });
  F.boite("bois", 0.05, 0.3, zC * 2, { x: xC + lC / 2, y: y0 + hC - 0.15, c: bois, fil: "z", ch: 0.006 });
  for (const s of [-1, 1]) F.boite("bois", 0.05, 0.84, 0.28, { x: xC + lC / 2, y: y0 + 1.3, z: s * 0.92, c: bois, ch: 0.006 });
  F.boite("laiton", 0.5, 0.06, 0.06, { x: xC + 0.4, y: y0 + 1.15, z: 0.1, c: LAITON, ch: 0.004 });
  F.tour("laiton", [[0, 0, LAITON], [0.09, 0.005, LAITON], [0.09, 0.05, LAITON, true], [0, 0.05, "#e8e2c8"]], { axe: "x", x: xC + 0.6, y: y0 + 1.3, z: -0.3, segs: 12 });
  // Le toit.
  const lignes = [];
  for (let i = 0; i <= 6; i += 1) {
    const x = xC - lC / 2 - 0.42 + (i / 6) * (lC + 0.84);
    const l = [];
    for (let j = 0; j <= 16; j += 1) {
      const a = (j / 16) * Math.PI;
      l.push([x, y0 + hC + 0.02 + Math.sin(a) * 0.26, -Math.cos(a) * (zC + 0.2)]);
    }
    lignes.push(l);
  }
  F.nappe("peint", lignes, { c: "#22201d", inverse: true });
  F.nappe("peint", lignes.map((l) => l.map(([x, y, z]) => [x, y - 0.02, z])), { c: "#6b4a2c" });
  for (const s of [-1, 1]) F.boite("laiton", lC + 0.84, 0.02, 0.03, { x: xC, y: y0 + hC + 0.03, z: s * (zC + 0.2), c: LAITON, ch: 0.004 });
  // Les vitres.
  for (const s of [-1, 1]) F.boite("noir", lC - 0.2, 0.6, 0.02, { x: xC, y: y0 + hC - 0.56, z: s * zC, c: "#0a0c10", ch: 0 });
  F.finir(g);

  // Le nom, sur le flanc de la cabine, et le numéro.
  const texNom = K.peinture(512, 128, (x, W, H) => {
    x.fillStyle = "#7a3b1f";
    x.fillRect(0, 0, W, H);
    x.strokeStyle = "#e2c26c";
    x.lineWidth = 4;
    x.strokeRect(8, 8, W - 16, H - 16);
    x.fillStyle = "#f0d68a";
    x.font = `700 62px ${K.POLICE}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText("KAF EXPRESS", W / 2, H / 2 + 3);
  });
  const mNom = K.toon("#ffffff", { map: texNom, rugueux: 0.34, encreOk: 0 });
  const pNom = new THREE.PlaneGeometry(1.5, 0.37);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(pNom, mNom);
    m.position.set(xC, y0 + 0.5, s * (zC + 0.032));
    if (s < 0) m.rotation.y = Math.PI;
    g.add(m);
  }

  // Les roues : le bogie de tête (de petites roues), et les deux grandes paires motrices, rouges.
  const RM = 0.8;
  const xM = [-0.05, -1.95];
  for (const x of xM) {
    const w = TOURNE(essieu(RM, { c: ROUGE, rayons: 16, moyeu: 0.14, large: 0.14 }), roues);
    w.position.set(x, RM, 0);
    // Le contrepoids, le maneton.
    const C = new Fabrique();
    for (const s of [-1, 1]) {
      const d = s > 0 ? 0 : Math.PI / 2;
      C.dans(0, 0, s * (ECART + 0.08), 0, 0, d);
      C.nappe("peint", [
        [[Math.cos(2.5) * (RM - 0.08), Math.sin(2.5) * (RM - 0.08), 0], [Math.cos(2.8) * (RM - 0.08), Math.sin(2.8) * (RM - 0.08), 0], [Math.cos(3.14) * (RM - 0.08), Math.sin(3.14) * (RM - 0.08), 0], [Math.cos(3.48) * (RM - 0.08), Math.sin(3.48) * (RM - 0.08), 0], [Math.cos(3.78) * (RM - 0.08), Math.sin(3.78) * (RM - 0.08), 0]],
        [[-0.1, 0.12, 0], [-0.12, 0.06, 0], [-0.13, 0, 0], [-0.12, -0.06, 0], [-0.1, -0.12, 0]],
      ].map((l) => l), { c: ROUGE, inverse: s < 0 });
      C.tour("fer", [[0.046, -0.02, ACIER, true], [0.05, 0.03, ACIER], [0.05, 0.22, ACIER], [0.036, 0.24, ACIER], [0, 0.24, ACIER]], { axe: "z", x: 0.34, segs: 10 });
      C.sors();
    }
    C.finir(w);
    g.add(w);
  }
  bogie(g, 2.55, roues, { empat: 1.15, r: 0.38 });

  // Les bielles, à part : elles bougent avec les roues.
  const B = [];
  for (const s of [-1, 1]) {
    const dec = s > 0 ? 0 : Math.PI / 2;
    const couplage = new Fabrique(), motrice = new Fabrique(), crosse = new Fabrique();
    const z = s * (ECART + 0.27);
    // La bielle d'accouplement : elle relie les deux grandes roues.
    couplage.boite("fer", xM[0] - xM[1] + 0.1, 0.075, 0.034, { x: 0, z, c: ACIER, ch: 0.01 });
    for (const e of [-1, 1]) couplage.tour("fer", [[0, -0.04, ACIER], [0.08, -0.04, ACIER, true], [0.08, 0.04, ACIER, true], [0, 0.04, ACIER]], { axe: "z", x: (e * (xM[0] - xM[1])) / 2, z, segs: 12 });
    // La bielle motrice : de la crosse à la roue de devant.
    motrice.boite("fer", 1.25, 0.085, 0.034, { x: 1.25 / 2, z: z + s * 0.05, c: ACIER, ch: 0.01 });
    motrice.tour("fer", [[0, -0.04, ACIER], [0.09, -0.04, ACIER, true], [0.09, 0.04, ACIER, true], [0, 0.04, ACIER]], { axe: "z", z: z + s * 0.05, segs: 12 });
    // La crosse et sa tige de piston.
    crosse.boite("fer", 0.24, 0.2, 0.08, { z: s * 1.02, c: FER, ch: 0.016 });
    crosse.tube("fer", [[0.1, 0, s * 1.02, 0.024], [1.1, 0, s * 1.02, 0.024]], { c: "#a8acb2", cotes: 8, bouts: false });
    const gC = couplage.finir(), gM = motrice.finir(), gX = crosse.finir();
    for (const o of [gC, gM, gX]) { o.userData.vivant = true; g.add(o); }
    B.push({ gC, gM, gX, dec });
  }
  g.userData = { roues, bielles: B, xM, RM, manivelle: 0.34, longueur: 8.3, avant: 4.5 };
  const yCrosse = 1.08, xPiston = 2.45 - 1.6;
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
  void xPiston;
  g.userData.maj(0);
  return g;
}

// ---------------------------------------------------------------------------------------- le tender
export function tender() {
  const g = new THREE.Group();
  g.name = "tender";
  const roues = [];
  const F = new Fabrique();
  const L = 5.1, y = 1.2, h = 1.1, z = 1.2;
  F.boite("bois", L + 0.2, 0.16, 2.5, { y: y - 0.04, c: "#3a2a1e", fil: "x", ch: 0.012 });
  F.boite("peint", 0.16, 0.34, 2.5, { x: -L / 2 - 0.08, y: y - 0.1, c: ROUGE, ch: 0.014 });
  for (const s of [-1, 1]) {
    F.boite("peint", L, h, 0.05, { y: y + 0.04 + h / 2, z: s * z, c: VERT, ch: 0.01 });
    // Les tôles et leurs rangées de rivets.
    for (let k = 0; k <= 12; k += 1) for (const yy of [y + 0.14, y + h - 0.06]) F.boule("fer", 0.012, { x: -L / 2 + 0.1 + k * ((L - 0.2) / 12), y: yy, z: s * (z + 0.03), c: "#1b2520", segs: 3 });
    F.boite("laiton", L, 0.022, 0.012, { y: y + 0.28, z: s * (z + 0.028), c: LAITON, ch: 0.002 });
    F.boite("laiton", L, 0.022, 0.012, { y: y + h - 0.12, z: s * (z + 0.028), c: LAITON, ch: 0.002 });
    // Le rebord évasé, qui retient le bois.
    F.poutre("peint", [-L / 2, y + 0.04 + h, s * z], [L / 2, y + 0.04 + h, s * z], 0.1, 0.05, { c: "#1d2823" });
    F.boite("fer", 0.34, 0.03, 0.18, { x: 2.0, y: 0.72, z: s * 1.22, c: FER2, ch: 0.004 });
    F.poutre("fer", [2.0, 1.1, s * 1.22], [2.0, 0.72, s * 1.22], 0.05, 0.016, { c: FER2 });
  }
  for (const e of [-1, 1]) F.boite("peint", 0.05, h, z * 2 + 0.05, { x: e * (L / 2), y: y + 0.04 + h / 2, c: VERT, fil: "z", ch: 0.01 });
  // Le pont arrière, côté cabine : plus bas, et la trappe d'eau sur le dessus.
  F.boite("bois", 1.0, 0.06, z * 2, { x: 2.0, y: y + h - 0.1, c: "#42301f", fil: "z", ch: 0.008 });
  F.tour("fer", [[0.28, y + h, FER, true], [0.28, y + h + 0.1, FER, true], [0, y + h + 0.11, FER2]], { x: -1.9, segs: 14 });
  // Les bûches : la provision de bois, soigneusement rangée, rangée par rangée.
  const piles = [];
  for (let c = 0; c < 4; c += 1) {
    for (let i = 0; i < 16 - c * 2; i += 1) {
      const x = -1.5 + ((i + c * 0.5) * 0.25) + ((i * 0.37) % 1) * 0.05;
      const yy = y + h + 0.05 + c * 0.2;
      piles.push([x, yy, 0.095 + ((i * 3 + c) % 5) * 0.008]);
    }
  }
  piles.forEach(([x, yy, r], i) => {
    const lg = 1.05 + ((i * 0.618) % 1) * 0.18;
    const t = nuance("#6e4a2e", 0.76 + ((i * 0.37) % 1) * 0.5);
    for (const s of [-1, 1]) F.tube("bois", [[x, yy, s * 0.02, r], [x + 0.02, yy, s * lg, r * 0.96]], { c: t, cotes: 7, bouts: true, couleurs: [t, nuance("#c79a66", 0.9)] });
  });
  F.finir(g);
  bogie(g, 1.55, roues, { empat: 1.2 });
  bogie(g, -1.55, roues, { empat: 1.2 });
  g.userData = { roues, longueur: L + 0.5 };
  return g;
}

// ---------------------------------------------------------------------------------------- les voitures : la coque commune, le fourgon, la voiture de voyageurs
const LV = 12.4, ZV = 1.36, YP = 1.3, YM = 3.3;
const SEC_TOIT = [[1.48, 0], [1.36, 0.08], [1.14, 0.24], [0.94, 0.38], [0.92, 0.42], [0.92, 0.72], [0.98, 0.74], [0.72, 0.86], [0.38, 0.93], [0, 0.96]];

function toit(F, cle, s, o = {}) {
  const { x0 = -LV / 2 - 0.82, x1 = LV / 2 + 0.82, n = 14, ctoit = "#26231f", cFen = "#7a4a26", interieur = false } = o;
  const lignes = [];
  for (let i = 0; i <= n; i += 1) {
    const x = x0 + ((x1 - x0) * i) / n;
    const u = Math.abs(i / n - 0.5) * 2;
    // Le lanterneau plonge sur les plateformes : le toit « bec de canard ».
    const bec = Math.max(0, (u - 0.86) / 0.14);
    const l = SEC_TOIT.map(([z, y], k) => {
      const yy = k >= 4 ? 0.38 + (y - 0.38) * (1 - bec * 0.92) : y;
      return [x, YM + yy, s * z];
    });
    lignes.push(l);
  }
  F.nappe(cle, lignes, { inverse: (s > 0) !== interieur, couleur: (i, j) => (interieur ? (j >= 4 && j < 6 ? "#a58c5c" : "#c9b283") : (j >= 4 && j < 6 ? cFen : ctoit)) });
}
// Sous la caisse : les longerons, les tirants à contre-fiche, le réservoir, les marchepieds.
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
// Les deux plateformes : le plancher, les grilles, la balustrade de laiton, l'attelage.
function plateformes(F, c) {
  for (const e of [-1, 1]) {
    F.dans((e * (LV + 0.86)) / 2, 0, 0);
    for (let i = 0; i < 9; i += 1) F.boite("bois", 0.84, 0.05, ZV * 2 / 9 - 0.006, { y: YP, z: -ZV + (i + 0.5) * (ZV * 2 / 9), c: nuance("#6b4a2e", 0.9 + ((i * 0.618) % 1) * 0.2), fil: "x", ch: 0.003 });
    F.boite("bois", 0.14, 0.2, ZV * 2 + 0.06, { x: e * 0.46, y: YP - 0.12, c: "#2a1d14", fil: "z", ch: 0.012 });
    // La grille d'extrémité, en deux moitiés, ouverte au milieu pour passer d'une voiture à l'autre.
    for (const s of [-1, 1]) {
      const z0 = s * 0.42, z1 = s * (ZV - 0.02);
      F.tube("laiton", [[e * 0.4, YP + 1.0, z0, 0.015], [e * 0.4, YP + 1.0, z1, 0.015]], { c: LAITON, cotes: 6 });
      F.tube("fer", [[e * 0.4, YP + 0.5, z0, 0.012], [e * 0.4, YP + 0.5, z1, 0.012]], { c: FER, cotes: 5 });
      for (let k = 0; k <= 5; k += 1) {
        const z = z0 + ((z1 - z0) * k) / 5;
        F.tube("fer", [[e * 0.4, YP + 0.03, z, 0.008], [e * 0.4, YP + 1.0, z, 0.008]], { c: FER, cotes: 4, bouts: false });
      }
      // Les rampes des marches : le laiton qu'on prend pour se hisser.
      F.tube("laiton", lisser([[e * 0.4, YP + 1.0, s * (ZV - 0.02), 0.014], [e * 0.4, YP + 0.6, s * (ZV + 0.03), 0.014], [e * 0.4, YP - 0.78, s * (ZV + 0.04), 0.014]], 2), { c: LAITON, cotes: 6 });
      F.tube("laiton", [[-e * 0.38, YP + 1.0, s * (ZV + 0.02), 0.014], [-e * 0.38, YP - 0.78, s * (ZV + 0.03), 0.014]], { c: LAITON, cotes: 6 });
      // Les poteaux du toit.
      F.tube("fer", [[e * 0.4, YP, s * (ZV - 0.02), 0.022], [e * 0.4, YM + 0.08, s * (ZV - 0.02), 0.022]], { c: nuance(c, 0.6), cotes: 7 });
    }
    // Le timon d'attelage.
    F.boite("fer", 0.4, 0.14, 0.14, { x: e * 0.66, y: 0.98, c: FER2, ch: 0.014 });
    F.tube("fer", [[e * 0.4, 1.0, 0, 0.04], [e * 0.86, 0.98, 0, 0.04]], { c: FER, cotes: 7 });
    F.sors();
  }
}
// Le bandeau peint.
function bandeau(g, texte, c, y = YM - 0.17) {
  const tex = K.peinture(1024, 80, (x, W, H) => {
    x.fillStyle = c;
    x.fillRect(0, 0, W, H);
    x.fillStyle = "#e8c871";
    x.font = `700 58px ${K.POLICE}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(texte, W / 2, H / 2 + 2);
  });
  const m = K.toon("#ffffff", { map: tex, rugueux: 0.34, encreOk: 0 });
  const p = new THREE.PlaneGeometry(6.4, 0.5);
  const out = [];
  for (const s of [-1, 1]) {
    const q = new THREE.Mesh(p, m);
    q.position.set(0, y, s * (ZV + 0.034));
    if (s < 0) q.rotation.y = Math.PI;
    g.add(q);
    out.push(q);
  }
  return out;
}
export function fourgon() {
  const g = new THREE.Group();
  g.name = "fourgon";
  const roues = [];
  const F = new Fabrique();
  const c = "#6e2c1c";
  dessous(F);
  plateformes(F, c);
  F.boite("bois", LV, 0.06, ZV * 2, { y: YP, c: "#4a3524", ch: 0.006 });
  for (const s of [-1, 1]) {
    F.boite("bois", LV, YM - YP, 0.05, { y: (YM + YP) / 2, z: s * ZV, c, ch: 0.008 });
    // Les planches debout, les arêtes, la corniche.
    const nb = 72;
    for (let k = 0; k <= nb; k += 1) F.boite("bois", 0.012, YM - YP - 0.42, 0.008, { x: -LV / 2 + 0.08 + (k * (LV - 0.16)) / nb, y: (YP + YM - 0.42) / 2, z: s * (ZV + 0.028), c: nuance(c, 0.5), fil: "y", ch: 0.002 });
    F.boite("laiton", LV, 0.016, 0.012, { y: YP + 0.86, z: s * (ZV + 0.03), c: LAITON, ch: 0.002 });
    // Deux grandes portes à coulisse, leur rail et leur ferrure.
    for (const x of [-2.2, 2.2]) {
      F.boite("bois", 1.5, 1.72, 0.05, { x, y: YP + 0.92, z: s * (ZV + 0.05), c: nuance(c, 0.86), ch: 0.01 });
      F.poutre("bois", [x - 0.72, YP + 0.1, s * (ZV + 0.08)], [x + 0.72, YP + 1.76, s * (ZV + 0.08)], 0.08, 0.016, { c: nuance(c, 0.66) });
      F.boite("fer", 1.56, 0.04, 0.04, { x, y: YP + 1.82, z: s * (ZV + 0.07), c: FER2, ch: 0.004 });
      F.boite("noir", 0.32, 0.24, 0.015, { x, y: YP + 1.44, z: s * (ZV + 0.08), c: "#0c0e12", ch: 0 });
    }
    F.boite("noir", 0.5, 0.42, 0.012, { x: 0, y: YP + 1.3, z: s * (ZV + 0.03), c: "#0c0e12", ch: 0 });
    F.boite("fer", 0.54, 0.44, 0.012, { x: 0, y: YP + 1.3, z: s * (ZV + 0.022), c: nuance(c, 0.5), ch: 0 });
    toit(F, "peint", s);
  }
  for (const e of [-1, 1]) {
    F.boite("bois", 0.05, YM - YP, ZV * 2, { x: e * (LV / 2), y: (YM + YP) / 2, c, fil: "z", ch: 0.008 });
    F.boite("bois", 0.05, 2.1, 0.9, { x: e * (LV / 2 + 0.03), y: YP + 1.05, c: nuance(c, 0.82), ch: 0.008 });
  }
  F.finir(g);
  bandeau(g, "KAF  EXPRESS  ·  MAIL", c);
  bogie(g, 4.2, roues);
  bogie(g, -4.2, roues);
  g.userData = { roues, longueur: LV + 1.72 };
  return g;
}

// La voiture de voyageurs : deux flancs à part (on peut retirer celui qui cache la caméra quand on est dedans), un intérieur tout entier.
export function voiture(numero = 1) {
  const g = new THREE.Group();
  g.name = `voiture-${numero}`;
  const roues = [];
  const c = numero % 2 ? "#3f5a3d" : "#6e2c1c";
  const cFonce = nuance(c, 0.56);
  const F = new Fabrique();     // ce qui reste toujours
  dessous(F);
  plateformes(F, c);
  // Le plancher, le tapis de l'allée.
  for (let i = 0; i < 12; i += 1) F.boite("bois", LV, 0.05, ZV * 2 / 12 - 0.004, { y: YP, z: -ZV + (i + 0.5) * (ZV * 2 / 12), c: nuance("#7a5636", 0.82 + ((i * 0.618) % 1) * 0.24), ch: 0.003 });
  F.boite("mat", LV - 0.2, 0.012, 0.64, { y: YP + 0.032, c: "#6e2428", ch: 0.003 });
  for (const s of [-1, 1]) F.boite("mat", LV - 0.2, 0.013, 0.05, { y: YP + 0.033, z: s * 0.28, c: "#c9a65a", ch: 0.002 });
  // Les fonds : la porte à panneau vitré, les boiseries.
  for (const e of [-1, 1]) {
    F.dans((e * LV) / 2, 0, 0);
    for (const s of [-1, 1]) {
      F.boite("bois", 0.06, YM - YP, ZV - 0.42, { y: (YM + YP) / 2, z: (s * (ZV + 0.42)) / 2, c: nuance("#6b3a20", 1), fil: "y", ch: 0.008 });
      F.boite("bois", 0.015, YM - YP, ZV - 0.42, { x: -e * 0.038, y: (YM + YP) / 2, z: (s * (ZV + 0.42)) / 2, c: "#8a5a30", fil: "y", ch: 0 });
    }
    F.boite("bois", 0.06, 0.4, 0.84, { y: YM - 0.2, c: "#6b3a20", fil: "z", ch: 0.008 });
    // La porte, entrouverte en permanence : c'est par là qu'on passe.
    F.boite("bois", 0.05, 2.1 - 0.4, 0.08, { y: YP + 0.85, z: 0.42, c: "#5a2f18", fil: "y", ch: 0.008 });
    F.boite("bois", 0.05, 2.1 - 0.4, 0.08, { y: YP + 0.85, z: -0.42, c: "#5a2f18", fil: "y", ch: 0.008 });
    F.sors();
  }
  // Le mobilier : douze rangées, deux banquettes de velours rouge, les pieds de fonte, l'accoudoir de laiton. Chaque rangée va avec son flanc : quand on coupe la voiture, elle ne cache plus l'allée.
  const rangs = 11;
  const solidesBancs = [];
  const bancs = (F, s) => {
  for (let r = 0; r < rangs; r += 1) {
    const x = -LV / 2 + 1.05 + (r * (LV - 2.1)) / (rangs - 1);
    {
      const zB = s * 0.9;
      const a = r < rangs / 2 ? 1 : -1;    // Ils se font face au milieu.
      F.dans(x, YP, zB);
      // L'assise, le dossier, les coussins capitonnés.
      F.boite("bois", 0.5, 0.04, 0.84, { y: 0.47, c: "#4a2c18", fil: "z", ch: 0.006 });
      F.boite("mat", 0.46, 0.12, 0.8, { x: a * 0.015, y: 0.54, c: "#7a2428", ch: 0.03 });
      F.boite("bois", 0.05, 0.62, 0.84, { x: -a * 0.25, y: 0.86, rz: a * 0.09, c: "#4a2c18", fil: "z", ch: 0.006 });
      F.boite("mat", 0.09, 0.56, 0.78, { x: -a * 0.2, y: 0.87, rz: a * 0.09, c: "#7a2428", ch: 0.03 });
      for (const q of [-0.26, 0, 0.26]) for (const yq of [0.72, 1.0]) F.boule("laiton", 0.012, { x: -a * (0.15 + (yq - 0.72) * 0.09), y: yq, z: q, c: "#c9a65a", segs: 3 });
      // Les pieds et l'accoudoir côté allée.
      F.tube("fer", [[0, 0.03, -s * 0.38, 0.018], [0, 0.46, -s * 0.38, 0.016]], { c: FER2, cotes: 6 });
      F.boite("fer", 0.34, 0.03, 0.04, { y: 0.03, z: -s * 0.38, c: FER2, ch: 0.006 });
      F.tube("laiton", lisser([[-a * 0.22, 0.62, -s * 0.42, 0.012], [-a * 0.04, 0.72, -s * 0.42, 0.012], [a * 0.18, 0.7, -s * 0.42, 0.012]], 3), { c: LAITON, cotes: 5 });
      F.sors();
      solidesBancs.push({ x, z: zB, a });
    }
  }
  };
  // Le poêle dans un coin, son tuyau ; la fontaine dans l'autre.
  F.tour("fer", [[0.2, YP + 0.05, FER2, true], [0.2, YP + 0.2, FER2, true], [0.27, YP + 0.3, FER], [0.27, YP + 0.8, FER], [0.22, YP + 1.0, FER2, true], [0.08, YP + 1.05, FER2, true], [0.07, YM + 0.9, FER2]], { x: -LV / 2 + 0.42, z: 0.95, segs: 14 });
  F.tour("laiton", [[0.16, YP + 0.05, LAITON, true], [0.16, YP + 0.6, "#8a6a3c"], [0.2, YP + 0.7, LAITON], [0.2, YP + 1.3, LAITON], [0.1, YP + 1.42, LAITON], [0, YP + 1.42, LAITON]], { x: LV / 2 - 0.42, z: -0.95, segs: 12 });
  // Les lampes de plafond, à deux globes.
  const lampes = [];
  for (const x of [-3.4, 0, 3.4]) {
    F.tube("laiton", [[x, YM + 0.62, 0, 0.012], [x, YM + 0.28, 0, 0.012]], { c: LAITON, cotes: 5 });
    F.tube("laiton", [[x, YM + 0.28, -0.26, 0.01], [x, YM + 0.28, 0.26, 0.01]], { c: LAITON, cotes: 5 });
    for (const s of [-1, 1]) {
      F.boule("lueur", 0.07, { x, y: YM + 0.2, z: s * 0.26, c: "#ffe2a8", segs: 7 });
      F.tour("laiton", [[0.016, YM + 0.28, LAITON], [0.05, YM + 0.25, LAITON]], { x, z: s * 0.26, segs: 8 });
    }
    lampes.push({ x, y: YM + 0.1, z: 0 });
  }
  F.finir(g);

  // Les flancs : chacun à part. L'extérieur peint, ses baguettes, ses fenêtres en vrai trou, la boiserie dedans, le filet à bagages, la moitié du toit.
  const flancs = {}, vitres = {}, matsFlanc = {};
  for (const s of [-1, 1]) {
    const M = new Fabrique();
    matsFlanc[s] = nouvellesMatieres();
    bancs(M, s);
    const nf = 12, pasF = (LV - 0.5) / nf;
    const y1 = YP + 0.98, y2 = YM - 0.42;
    // Le soubassement et le bandeau du haut.
    M.boite("bois", LV, y1 - YP, 0.05, { y: (y1 + YP) / 2, z: s * ZV, c, ch: 0.006 });
    M.boite("bois", LV, YM - y2, 0.05, { y: (YM + y2) / 2, z: s * ZV, c, ch: 0.006 });
    M.boite("bois", LV, y1 - YP, 0.016, { y: (y1 + YP) / 2, z: s * (ZV - 0.034), c: "#6b3a20", ch: 0.003 });
    M.boite("bois", LV, YM - y2, 0.016, { y: (YM + y2) / 2, z: s * (ZV - 0.034), c: "#7a4624", ch: 0.003 });
    const nb = 96;
    for (let k = 0; k <= nb; k += 1) M.boite("bois", 0.011, y1 - YP - 0.04, 0.008, { x: -LV / 2 + 0.06 + (k * (LV - 0.12)) / nb, y: (y1 + YP) / 2, z: s * (ZV + 0.028), c: cFonce, fil: "y", ch: 0.0015 });
    M.boite("laiton", LV, 0.016, 0.012, { y: y1 + 0.005, z: s * (ZV + 0.03), c: LAITON, ch: 0.002 });
    M.boite("laiton", LV, 0.016, 0.012, { y: YP + 0.05, z: s * (ZV + 0.03), c: LAITON, ch: 0.002 });
    M.boite("laiton", LV, 0.016, 0.012, { y: y2 - 0.005, z: s * (ZV + 0.03), c: LAITON, ch: 0.002 });
    M.boite("bois", LV, 0.05, 0.08, { y: YM + 0.01, z: s * (ZV + 0.03), c: nuance(c, 0.7), ch: 0.008 });
    const V = new THREE.Group();
    const vg = [];
    for (let i = 0; i <= nf; i += 1) {
      const x = -LV / 2 + 0.25 + i * pasF;
      // Les trumeaux : le bois entre deux fenêtres, ses filets.
      M.boite("bois", 0.28, y2 - y1, 0.05, { x, y: (y1 + y2) / 2, z: s * ZV, c, fil: "y", ch: 0.006 });
      M.boite("bois", 0.28, y2 - y1, 0.016, { x, y: (y1 + y2) / 2, z: s * (ZV - 0.034), c: "#6b3a20", fil: "y", ch: 0.003 });
      M.boite("laiton", 0.014, y2 - y1 - 0.06, 0.01, { x: x - 0.1, y: (y1 + y2) / 2, z: s * (ZV + 0.03), c: LAITON, fil: "y", ch: 0.002 });
      M.boite("laiton", 0.014, y2 - y1 - 0.06, 0.01, { x: x + 0.1, y: (y1 + y2) / 2, z: s * (ZV + 0.03), c: LAITON, fil: "y", ch: 0.002 });
      if (i < nf) {
        const xc = x + pasF / 2, lf = pasF - 0.28;
        // La traverse, le haut en arc, le rideau replié.
        M.boite("bois", lf, 0.05, 0.05, { x: xc, y: y1 + 0.67, z: s * ZV, c: nuance(c, 0.9), ch: 0.006 });
        M.boite("bois", 0.018, y2 - y1, 0.02, { x: xc, y: (y1 + y2) / 2 - 0.005, z: s * ZV, c: nuance(c, 0.7), fil: "y", ch: 0.002 });
        M.boite("tissu", lf * 0.9, 0.08, 0.03, { x: xc, y: y2 - 0.1, z: s * (ZV - 0.05), c: "#8a3b30", ch: 0.008 });
        // Le carreau, à part : on l'enlève quand on est dedans, pour voir défiler le pays.
        const q = new THREE.PlaneGeometry(lf, y2 - y1);
        q.translate(xc, (y1 + y2) / 2, 0);
        if (s < 0) { q.rotateY(Math.PI); q.translate(xc * 2, 0, 0); }
        q.translate(0, 0, s * ZV);
        vg.push(q);
      }
    }
    // Le filet à bagages : deux tringles, quelques valises.
    M.tube("laiton", [[-LV / 2 + 0.3, y2 + 0.05, s * (ZV - 0.3), 0.009], [LV / 2 - 0.3, y2 + 0.05, s * (ZV - 0.3), 0.009]], { c: LAITON, cotes: 5 });
    M.tube("laiton", [[-LV / 2 + 0.3, y2 + 0.07, s * (ZV - 0.06), 0.009], [LV / 2 - 0.3, y2 + 0.07, s * (ZV - 0.06), 0.009]], { c: LAITON, cotes: 5 });
    for (const [x, l, cv] of [[-3.9, 0.56, "#5e3a22"], [-1.2, 0.46, "#3f2c20"], [2.6, 0.62, "#6b4a2e"], [4.4, 0.42, "#51402e"]]) M.boite("cuir", l, 0.22, 0.32, { x: x * s, y: y2 + 0.2, z: s * (ZV - 0.19), c: cv, ch: 0.02 });
    toit(M, "peint", s);
    toit(M, "mat", s, { interieur: true, x0: -LV / 2, x1: LV / 2, n: 4 });
    const groupe = M.finir(null, matsFlanc[s]);
    g.add(groupe);
    // Le verre de 1880 : le même que celui de la ville.
    const mv = new THREE.Mesh(fusion(vg), K.verre("#232a33"));
    V.add(mv);
    g.add(V);
    flancs[s] = groupe;
    vitres[s] = V;
  }
  const noms = bandeau(g, numero % 2 ? "KAF  EXPRESS  ·  ARMADILLO" : "KAF  EXPRESS  ·  MERCER", c === "#3f5a3d" ? "#3f5a3d" : "#6e2c1c");
  bogie(g, 4.4, roues);
  bogie(g, -4.4, roues);
  // Ce qui arrête le perso à bord : les bancs de chaque côté de l'allée.
  const solides = [];
  for (const b of solidesBancs) {
    const zz = b.z, x = b.x;
    solides.push({ poly: [[x - 0.3, zz - 0.46], [x + 0.3, zz - 0.46], [x + 0.3, zz + 0.46], [x - 0.3, zz + 0.46]], y0: 0, y1: YP + 1.3, nom: "banc" });
  }
  // Le poêle et la fontaine.
  solides.push({ poly: [[-LV / 2 + 0.1, 0.65], [-LV / 2 + 0.72, 0.65], [-LV / 2 + 0.72, 1.3], [-LV / 2 + 0.1, 1.3]], y0: 0, y1: YM, nom: "poêle" });
  solides.push({ poly: [[LV / 2 - 0.72, -1.3], [LV / 2 - 0.1, -1.3], [LV / 2 - 0.1, -0.65], [LV / 2 - 0.72, -0.65]], y0: 0, y1: YM, nom: "fontaine" });
  g.userData = {
    roues, longueur: LV + 1.72, flancs, vitres, noms, lampes, solides, YP,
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

/* La rame complète. */
export function creerRame(scene) {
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
