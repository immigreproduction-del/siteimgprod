/* Armadillo en 3D — les chevaux. Une seule peau, tirée d'une anatomie (les masses de la croupe, du garrot, de l'épaule, les tendons, le boulet, le sabot), posée sur un vrai squelette.
   Les pieds ne glissent jamais : chaque sabot suit sa propre trajectoire, et la jambe s'y plie (cinématique inverse). Crinière et queue en mèches, bride, selle ou harnais en vraies pièces. Le pelage est peint par sommet.
   Deux finesses : la belle de près, la légère de loin. Le squelette n'est animé que si on le voit. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, lisser, peauVolume, fond, creuse, ovoide as ov, fuseau as fu } from "./fabrique.js";

// ---------------------------------------------------------------------------------------- l'anatomie, en mètres : les pieds à y = 0, la tête vers +x
const jambesAvant = (x, y, z) => {
  let d = fu(x, y, z, 0.6, 1.12, 0.17, 0.485, 0.9, 0.17, 0.125, 0.098);        // le bras
  d = fond(d, ov(x, y, z, 0.49, 0.78, 0.168, 0.092, 0.17, 0.078), 0.05);        // l'avant-bras, musclé
  d = fond(d, fu(x, y, z, 0.485, 0.9, 0.165, 0.505, 0.54, 0.155, 0.078, 0.042), 0.04);
  d = fond(d, ov(x, y, z, 0.508, 0.5, 0.155, 0.056, 0.062, 0.05), 0.03);        // le genou
  d = fond(d, fu(x, y, z, 0.508, 0.45, 0.155, 0.508, 0.2, 0.155, 0.031, 0.029), 0.02);  // le canon
  d = fond(d, fu(x, y, z, 0.484, 0.43, 0.155, 0.48, 0.19, 0.155, 0.019, 0.021), 0.016); // le tendon derrière
  d = fond(d, ov(x, y, z, 0.5, 0.163, 0.155, 0.048, 0.048, 0.04), 0.02);        // le boulet
  d = fond(d, fu(x, y, z, 0.507, 0.155, 0.155, 0.545, 0.08, 0.155, 0.034, 0.043), 0.014); // le paturon
  // Le sabot : un cône tronqué, coupé net au sol et en haut.
  const sabot = Math.max(fu(x, y, z, 0.55, 0.09, 0.155, 0.566, 0, 0.155, 0.052, 0.079), -y);
  return fond(d, sabot, 0.006);
};
const jambesArriere = (x, y, z) => {
  let d = ov(x, y, z, -0.5, 0.97, 0.175, 0.225, 0.3, 0.128);                    // la cuisse
  d = fond(d, ov(x, y, z, -0.43, 0.91, 0.19, 0.088, 0.1, 0.085), 0.05);         // le grasset
  d = fond(d, fu(x, y, z, -0.48, 0.9, 0.175, -0.68, 0.59, 0.158, 0.112, 0.05), 0.05);   // la jambe
  d = fond(d, fu(x, y, z, -0.62, 0.8, 0.158, -0.765, 0.61, 0.158, 0.03, 0.02), 0.03);   // le tendon d'Achille
  d = fond(d, ov(x, y, z, -0.7, 0.555, 0.158, 0.07, 0.078, 0.05), 0.03);        // le jarret
  d = fond(d, ov(x, y, z, -0.768, 0.6, 0.158, 0.03, 0.036, 0.026), 0.022);      // sa pointe
  d = fond(d, fu(x, y, z, -0.69, 0.5, 0.158, -0.657, 0.2, 0.158, 0.035, 0.03), 0.02);   // le canon
  d = fond(d, fu(x, y, z, -0.712, 0.48, 0.158, -0.68, 0.19, 0.158, 0.019, 0.021), 0.016);
  d = fond(d, ov(x, y, z, -0.664, 0.163, 0.158, 0.049, 0.048, 0.041), 0.02);    // le boulet
  d = fond(d, fu(x, y, z, -0.655, 0.155, 0.158, -0.62, 0.08, 0.158, 0.035, 0.043), 0.014);
  const sabot = Math.max(fu(x, y, z, -0.615, 0.09, 0.158, -0.6, 0, 0.158, 0.052, 0.076), -y);
  return fond(d, sabot, 0.006);
};
const cheveDuCorps = (x, y, z) => {
  let d = ov(x, y, z, 0.1, 1.17, 0, 0.56, 0.335, 0.305);                        // le coffre
  d = fond(d, ov(x, y, z, 0.46, 1.12, 0, 0.3, 0.345, 0.26), 0.09);              // le poitrail
  d = fond(d, ov(x, y, z, -0.04, 1.07, 0, 0.5, 0.25, 0.29), 0.1);               // le ventre
  d = fond(d, ov(x, y, z, -0.5, 1.21, 0, 0.375, 0.335, 0.3), 0.1);              // l'arrière-main
  d = fond(d, ov(x, y, z, -0.47, 1.36, 0.075, 0.3, 0.145, 0.15), 0.09);         // la croupe, en deux masses
  d = fond(d, fu(x, y, z, 0.3, 1.39, 0, -0.32, 1.39, 0, 0.13, 0.15, 1.15), 0.09);       // le dos
  d = fond(d, fu(x, y, z, 0.18, 1.41, 0, 0.47, 1.45, 0, 0.1, 0.075, 1.7), 0.07);        // le garrot
  d = fond(d, ov(x, y, z, 0.46, 1.22, 0.205, 0.17, 0.3, 0.07), 0.06);           // l'épaule
  d = fond(d, ov(x, y, z, 0.71, 1.06, 0.085, 0.095, 0.145, 0.085), 0.05);       // les pectoraux
  d = fond(d, ov(x, y, z, -0.79, 1.2, 0.09, 0.09, 0.16, 0.1), 0.06);            // la fesse
  // Le creux du flanc et la gouttière entre les pectoraux.
  d = creuse(d, ov(x, y, z, -0.2, 0.98, 0.33, 0.11, 0.09, 0.05), 0.08);
  d = creuse(d, ov(x, y, z, 0.8, 1.06, 0, 0.09, 0.14, 0.018), 0.04);
  // Le flanc remonte vers l'arrière : un cheval n'a pas le ventre plat d'un tonneau.
  d = creuse(d, ov(x, y, z, -0.43, 0.82, 0, 0.27, 0.15, 0.34), 0.1);
  return d;
};
const encolure = (x, y, z) => {
  let d = fu(x, y, z, 0.58, 1.3, 0, 1.06, 1.8, 0, 0.238, 0.115, 1.5);
  d = fond(d, fu(x, y, z, 0.45, 1.48, 0, 1.05, 1.95, 0, 0.075, 0.05, 2.2), 0.06);       // le bord supérieur
  d = fond(d, fu(x, y, z, 0.72, 1.14, 0, 1.03, 1.68, 0, 0.09, 0.05, 1.8), 0.07);        // la gorge
  return d;
};
// La tête est un peu raccourcie (un cheval a la tête plus courte qu'on ne la dessine d'instinct) : on la calcule à l'échelle, autour de la nuque.
const TETE_E = 0.935, TETE_X = 1.1, TETE_Y = 1.95;
const teteBrute = (x, y, z) => {
  let d = ov(x, y, z, 1.145, 1.87, 0, 0.15, 0.122, 0.102);                      // le crâne
  d = fond(d, ov(x, y, z, 1.125, 1.755, 0, 0.13, 0.13, 0.085), 0.05);           // la ganache, pleine et ronde au bas de la joue
  d = fond(d, fu(x, y, z, 1.17, 1.88, 0, 1.51, 1.53, 0, 0.083, 0.052, 1.22), 0.05);     // le chanfrein, plus fin vers le nez
  d = fond(d, fu(x, y, z, 1.19, 1.73, 0, 1.46, 1.47, 0, 0.052, 0.044, 1.5), 0.05);      // le dessous de la mâchoire
  d = fond(d, ov(x, y, z, 1.53, 1.49, 0, 0.078, 0.082, 0.07), 0.035);           // le bout du nez
  d = fond(d, ov(x, y, z, 1.53, 1.43, 0, 0.06, 0.034, 0.052), 0.016);           // les lèvres
  d = fond(d, ov(x, y, z, 1.195, 1.885, 0.094, 0.044, 0.032, 0.026), 0.03);     // l'arcade
  d = fond(d, ov(x, y, z, 1.3, 1.69, 0.062, 0.1, 0.045, 0.03), 0.04);           // l'os de la joue, qui court de l'œil vers le nez
  d = fond(d, ov(x, y, z, 1.562, 1.508, 0.05, 0.026, 0.03, 0.02), 0.012);       // les ailes du nez
  d = creuse(d, ov(x, y, z, 1.585, 1.51, 0.052, 0.013, 0.02, 0.011), 0.01);     // les naseaux, ouverts
  d = creuse(d, ov(x, y, z, 1.526, 1.455, 0, 0.06, 0.006, 0.07), 0.01);         // la commissure des lèvres
  // Les oreilles : en feuille, larges au tiers du bas, la pointe un peu rentrée vers l'avant.
  d = fond(d, ov(x, y, z, 1.066, 2.03, 0.058, 0.026, 0.052, 0.036), 0.02);
  d = fond(d, ov(x, y, z, 1.054, 2.085, 0.062, 0.019, 0.05, 0.027), 0.02);
  d = fond(d, ov(x, y, z, 1.046, 2.135, 0.062, 0.011, 0.035, 0.015), 0.015);
  return d;
};
const tete = (x, y, z) => teteBrute(TETE_X + (x - TETE_X) / TETE_E, TETE_Y + (y - TETE_Y) / TETE_E, z / TETE_E) * TETE_E;
const dock = (x, y, z) => fu(x, y, z, -0.8, 1.41, 0, -0.93, 1.2, 0, 0.056, 0.036);
const toutCheval = (x, y, zz) => {
  const z = Math.abs(zz);
  let d = cheveDuCorps(x, y, z);
  if (x > 0.25) d = fond(d, jambesAvant(x, y, z), 0.05);
  if (x < 0.02) d = fond(d, jambesArriere(x, y, z), 0.05);
  if (x > 0.3) d = fond(d, encolure(x, y, z), 0.09);
  if (x > 0.9) d = fond(d, tete(x, y, z), 0.05);
  if (x < -0.6) d = fond(d, dock(x, y, z), 0.04);
  return d;
};

// ---------------------------------------------------------------------------------------- le squelette
const OS = [
  // nom, parent, x, y, z, puis le bout (pour la peau)
  ["racine", null, 0, 1.2, 0, [0.15, 1.2, 0]],
  ["avant", "racine", 0.15, 1.25, 0, [0.55, 1.25, 0]],
  ["arriere", "racine", -0.15, 1.25, 0, [-0.65, 1.25, 0]],
  ["cou0", "avant", 0.62, 1.35, 0, [0.85, 1.62, 0]],
  ["cou1", "cou0", 0.85, 1.62, 0, [1.08, 1.9, 0]],
  ["tete", "cou1", 1.08, 1.9, 0, [1.5, 1.5, 0]],
  ["oreilleG", "tete", 1.07, 1.98, 0.058, [1.04, 2.17, 0.066]],
  ["oreilleD", "tete", 1.07, 1.98, -0.058, [1.04, 2.17, -0.066]],
  ["queue0", "arriere", -0.8, 1.41, 0, [-0.95, 1.14, 0]],
  ["queue1", "queue0", -0.95, 1.14, 0, [-1.0, 0.72, 0]],
  ["queue2", "queue1", -1.0, 0.72, 0, [-0.98, 0.2, 0]],
];
const JOINTS_AV = { E: [0.6, 1.14, 0.17], C: [0.485, 0.9, 0.165], G: [0.508, 0.5, 0.155], B: [0.505, 0.165, 0.155], F: [0.56, 0.02, 0.155] };
const JOINTS_AR = { E: [-0.5, 1.24, 0.17], C: [-0.44, 0.91, 0.175], G: [-0.697, 0.555, 0.158], B: [-0.662, 0.165, 0.158], F: [-0.6, 0.02, 0.158] };
for (const [c, s] of [["G", 1], ["D", -1]]) {
  for (const [l, J, parent] of [["A", JOINTS_AV, "avant"], ["R", JOINTS_AR, "arriere"]]) {
    const p = (q) => [q[0], q[1], q[2] * s];
    OS.push([`E${l}${c}`, parent, ...p(J.E), p(J.C)]);
    OS.push([`C${l}${c}`, `E${l}${c}`, ...p(J.C), p(J.G)]);
    OS.push([`G${l}${c}`, `C${l}${c}`, ...p(J.G), p(J.B)]);
    OS.push([`B${l}${c}`, `G${l}${c}`, ...p(J.B), p(J.F)]);
  }
}
const NUM = Object.fromEntries(OS.map((o, i) => [o[0], i]));

// La distance d'un point à un os, pour répartir la peau.
const dSeg = (x, y, z, o) => {
  const ax = o[2], ay = o[3], az = o[4], [bx, by, bz] = o[5];
  const vx = bx - ax, vy = by - ay, vz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy + (z - az) * vz) / (vx * vx + vy * vy + vz * vz || 1)));
  return Math.hypot(x - ax - vx * t, y - ay - vy * t, z - az - vz * t);
};
const JAMBES = OS.filter((o) => /^[ECGB][AR][GD]$/.test(o[0]));
function poidsDe(x, y, z) {
  const liste = [];
  const cote = z >= 0 ? "G" : "D";
  for (let i = 0; i < OS.length; i += 1) {
    const o = OS[i];
    const n = o[0];
    if (n === "oreilleG" && !(z > 0.02 && y > 1.96)) continue;
    if (n === "oreilleD" && !(z < -0.02 && y > 1.96)) continue;
    if (/^[ECGB][AR]/.test(n) && n[2] !== cote) continue;
    // Le haut d'un membre tire moins sur le tronc que le tronc sur lui.
    let d = dSeg(x, y, z, o);
    if (/^[E][AR]/.test(n)) d *= 1.25;
    if (n === "racine" || n === "avant" || n === "arriere") d = Math.max(0.02, d - 0.18);
    if (n === "cou0" || n === "cou1") d = Math.max(0.01, d - 0.08);
    if (n === "tete") d = Math.max(0.01, d - 0.06);
    liste.push([i, d]);
  }
  liste.sort((a, b) => a[1] - b[1]);
  const q = liste.slice(0, 4).map(([i, d]) => [i, 1 / (d + 0.018) ** 3.5]);
  const s = q.reduce((t, e) => t + e[1], 0);
  return q.map(([i, w]) => [i, w / s]);
}
void JAMBES;

// ---------------------------------------------------------------------------------------- les robes
const dents = (x, y, z, f) => Math.sin(x * f + 1.3 * Math.sin(y * f * 0.7)) * Math.sin(y * f + 1.7 * Math.sin(z * f * 0.8)) * Math.sin(z * f * 1.3 + x * 0.7);
export const ROBES = [
  // bai : le corps rouge-brun, les crins et les bas de jambes noirs.
  { nom: "bai", corps: [0.26, 0.09, 0.033], ventre: 1.3, crins: [0.022, 0.016, 0.014], bas: [0.03, 0.02, 0.017], pattes: 0.46, liste: 0.2, balzanes: [0, 0, 0, 0] },
  // alezan : tout de cuivre, crins plus clairs, une liste et deux balzanes.
  { nom: "alezan", corps: [0.34, 0.125, 0.04], ventre: 1.25, crins: [0.4, 0.2, 0.08], bas: [0.3, 0.11, 0.036], pattes: 0, liste: 1, balzanes: [1, 0, 0, 1] },
  // isabelle : le sable, la raie de mulet, les crins noirs.
  { nom: "isabelle", corps: [0.54, 0.36, 0.17], ventre: 1.18, crins: [0.03, 0.022, 0.02], bas: [0.04, 0.03, 0.025], pattes: 0.42, liste: 0, balzanes: [0, 0, 0, 0], raie: 1 },
  // gris pommelé : un fond gris clair, des pommelures sombres en anneaux, la tête et les bas de jambes plus foncés, les crins presque blancs.
  { nom: "gris", corps: [0.5, 0.5, 0.5], ventre: 1.22, crins: [0.7, 0.68, 0.64], bas: [0.17, 0.165, 0.165], pattes: 0.46, liste: 0, balzanes: [0, 0, 0, 0], pommele: 1 },
  // noir, une balzane.
  { nom: "noir", corps: [0.035, 0.028, 0.026], ventre: 1.6, crins: [0.018, 0.015, 0.014], bas: [0.03, 0.025, 0.024], pattes: 0, liste: 0.4, balzanes: [0, 1, 0, 0] },
  // pie : le cheval de l'Ouest, à grandes plaques.
  { nom: "pie", corps: [0.24, 0.1, 0.035], ventre: 1.15, crins: [0.5, 0.42, 0.3], bas: [0.7, 0.66, 0.58], pattes: 0, liste: 1, balzanes: [1, 1, 1, 1], plaques: 1 },
  // palomino : l'or, les crins presque blancs.
  { nom: "palomino", corps: [0.62, 0.36, 0.1], ventre: 1.15, crins: [0.8, 0.74, 0.58], bas: [0.58, 0.34, 0.1], pattes: 0, liste: 1, balzanes: [0, 0, 1, 0] },
  // rouan : la couleur et des poils blancs mêlés partout, la tête et les bas de jambes restent foncés.
  { nom: "rouan", corps: [0.3, 0.17, 0.13], ventre: 1.2, crins: [0.06, 0.04, 0.03], bas: [0.05, 0.035, 0.03], pattes: 0.44, liste: 0, balzanes: [0, 0, 0, 0], rouan: 1 },
];
const melange = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BLANC = [0.78, 0.74, 0.66];
const pasDouce = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
const hash3 = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
// Un bruit cellulaire : la distance (en cellules) au centre le plus proche, et le rayon propre à cette cellule.
const CELLULES = [];
for (let a = -1; a <= 1; a += 1) for (let b = -1; b <= 1; b += 1) for (let c = -1; c <= 1; c += 1) CELLULES.push([a, b, c]);
const cell = { d: 0, r: 0 };
function cellule(x, y, z, f) {
  const px = x * f, py = y * f, pz = z * f;
  const ix = Math.floor(px), iy = Math.floor(py), iz = Math.floor(pz);
  let m = 9, rayon = 0.5;
  for (const [a, b, c] of CELLULES) {
    const cx = ix + a, cy = iy + b, cz = iz + c;
    const dx = cx + 0.15 + 0.7 * hash3(cx, cy, cz) - px, dy = cy + 0.15 + 0.7 * hash3(cx + 17.3, cy, cz + 5.1) - py, dz = cz + 0.15 + 0.7 * hash3(cx, cy + 9.2, cz + 31.7) - pz;
    const d = dx * dx + dy * dy + dz * dz;
    if (d < m) { m = d; rayon = hash3(cx + 3.7, cy + 1.1, cz + 8.3); }
  }
  cell.d = Math.sqrt(m);
  cell.r = rayon;
}
/* La couleur d'un point de la peau. fin : 1 de près, plus grand de loin (les pommelures grossissent et s'adoucissent, pour ne pas scintiller). */
function couleurPeau(r, x, y, zz, ao, fin = 1) {
  const z = Math.abs(zz);
  const coteG = zz >= 0;
  const devant = x > 0.28, derriere = x < -0.3;
  // Le ton de base, plus soutenu sur le dos, plus clair sous le ventre et à l'intérieur des membres.
  const ventre = pasDouce(1.12, 0.84, y) * (x > -0.45 && x < 0.6 ? 1 : 0.25);
  let c = melange(r.corps, [r.corps[0] * r.ventre, r.corps[1] * r.ventre, r.corps[2] * r.ventre], ventre + pasDouce(0.1, 0, z) * 0.35);
  const dos = pasDouce(1.28, 1.55, y) * (x < 0.5 ? 1 : 0);
  c = melange(c, [c[0] * 0.8, c[1] * 0.78, c[2] * 0.76], dos);
  // Une très légère ondulation de ton : le poil n'est jamais d'un seul aplat.
  const ton = 1 + dents(x, y, zz, 5.5) * 0.045;
  c = [c[0] * ton, c[1] * ton, c[2] * ton];
  if (r.raie) c = melange(c, r.crins, pasDouce(0.035, 0.012, z) * pasDouce(1.34, 1.4, y) * (x < 0.5 ? 1 : 0));
  // Le corps proprement dit : ni les jambes ni la tête ni le haut du cou ne portent les mêmes marques.
  const corps = pasDouce(0.72, 0.98, y) * (1 - pasDouce(0.68, 1.0, x) * 0.6) * (1 - pasDouce(1.0, 1.08, x));
  if (r.pommele) {
    // Le gris pommelé : des anneaux sombres autour de taches plus claires. Plus on est loin, plus les anneaux sont gros et doux.
    const f = 15 / fin;
    cellule(x, y, zz, f);
    const claire = 0.2 + cell.r * 0.2;
    const anneau = pasDouce(claire, claire + 0.26, cell.d);
    cellule(x + 0.37, y + 0.11, zz + 0.23, f * 2.1);
    const fin2 = pasDouce(0.18 + cell.r * 0.12, 0.5, cell.d);
    const force = corps * r.pommele / Math.sqrt(fin);
    c = melange(c, [c[0] * 0.58, c[1] * 0.58, c[2] * 0.6], anneau * 0.85 * force);
    c = melange(c, [c[0] * 1.14, c[1] * 1.14, c[2] * 1.12], (1 - anneau) * 0.55 * force);
    c = melange(c, [c[0] * 0.86, c[1] * 0.86, c[2] * 0.87], fin2 * 0.4 * force);
    // Plus clair sur les flancs et la croupe, plus soutenu vers l'avant et sur le haut du dos.
    c = melange(c, [c[0] * 1.1 + 0.02, c[1] * 1.1 + 0.02, c[2] * 1.1 + 0.02], pasDouce(-0.2, -0.7, x) * 0.5 * corps);
    // La tête et l'encolure sont d'un gris plus profond.
    if (devant) c = melange(c, [c[0] * 0.74, c[1] * 0.74, c[2] * 0.76], pasDouce(0.7, 1.05, x) * 0.7);
  }
  if (r.rouan) {
    // Le rouan : des poils blancs semés dans la couleur, serrés sur le corps, rares à la tête et aux jambes.
    const g = hash3(Math.floor(x * 70), Math.floor(y * 70), Math.floor(zz * 70));
    const blanc = (pasDouce(0.4, 0.85, g) * 0.42 * corps) / fin * (0.8 + 0.2 * Math.sin(y * 11 + x * 5));
    c = melange(c, [0.78, 0.7, 0.62], blanc);
  }
  if (r.plaques) {
    const n = Math.sin(x * 3.1 + 0.7 + Math.sin(y * 4.3) * 0.9) + Math.sin(y * 3.7 + 2.3 + Math.sin(x * 2.7) * 1.2) * 0.8 + (coteG ? 0.2 : -0.1) + dents(x, y, zz, 12) * 0.22;
    c = melange(c, BLANC, pasDouce(0.05, 0.12, n));
  }
  // Les bouts : les bas des jambes.
  if ((devant || derriere) && r.pattes > 0) c = melange(c, r.bas, pasDouce(r.pattes + (derriere ? 0.14 : 0.06), r.pattes - 0.05, y));
  else if (devant || derriere) c = melange(c, r.bas, pasDouce(0.42, 0.3, y));
  // Les balzanes : du blanc au-dessus du sabot, au bord un peu irrégulier.
  const b = r.balzanes[(x > 0 ? 0 : 2) + (coteG ? 0 : 1)];
  if (b && (devant || derriere)) c = melange(c, BLANC, pasDouce(0.33 + Math.sin(x * 40) * 0.02, 0.27, y));
  // Le sabot : de la corne sombre (claire si la jambe est blanche), une couronne un peu plus claire en haut.
  const auSabot = y < 0.098 && (devant || derriere);
  if (auSabot) {
    c = b ? [0.3, 0.22, 0.14] : [0.06, 0.05, 0.045];
    c = melange(c, [c[0] * 1.5 + 0.02, c[1] * 1.5 + 0.02, c[2] * 1.5 + 0.02], pasDouce(0.075, 0.098, y) * 0.6);
  }
  // La tête : la liste, le bout du nez, le dedans des oreilles.
  if (x > 1.03) {
    if (r.liste > 0) {
      const u = (x - 1.1) / 0.45;
      const large = r.liste >= 1 ? 0.016 + (u > 0.75 ? 0.02 : 0) : (u < 0.28 ? 0.024 : -1);
      if (z < large && y > 1.5 - (x - 1.5) * 0.4 && x < 1.55) c = melange(c, BLANC, 1);
    }
    // Le museau plus sombre.
    const nez = pasDouce(1.44, 1.52, x);
    c = melange(c, [0.05, 0.04, 0.04], nez * 0.82);
    // Le tour de l'œil : la paupière et le creux sous l'œil sont plus foncés.
    const oeil = Math.hypot(x - 1.194, (y - 1.842) * 1.1, (z - 0.085) * 0.8);
    c = melange(c, [c[0] * 0.45, c[1] * 0.42, c[2] * 0.42], pasDouce(0.045, 0.024, oeil) * 0.6);
    // Les naseaux, la bouche : de petites ombres nettes.
    if (x > 1.545 && Math.abs(y - 1.508) < 0.024 && z > 0.032) c = [0.008, 0.006, 0.006];
    if (x > 1.45 && y < 1.43 && z < 0.05) c = melange(c, [0.05, 0.04, 0.04], 0.5);
    if (y > 1.99) c = melange(c, [c[0] * 0.5, c[1] * 0.48, c[2] * 0.48], 0.6);
  }
  // Les creux des muscles restent sombres : on les lit sans dépendre de la lumière.
  const k = 0.68 + 0.32 * ao;
  return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
}
// ---------------------------------------------------------------------------------------- crins, bride, selle, harnais : tout ce qui n'est pas de la peau
// Un nombre pseudo-aléatoire stable (0..1) pour une mèche et un usage donnés : le même cheval a toujours les mêmes crins.
const alea = (i, k) => { const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return n - Math.floor(n); };
// Des gris pour la teinte de chaque anneau d'une mèche : la couleur de la robe les multiplie (racine sombre, bout plus clair).
const degrade = (n, a, b, tonalite) => Array.from({ length: n }, (_, k) => { const g = tonalite * (a + (b - a) * (k / (n - 1))); return [g, g, g]; });
function crins(F, projeter, lod, court = false) {
  const grand = lod === 0;
  // La crinière : des mèches plates qui partent de la crête, retombent sur le côté de l'encolure en s'y collant, et se lèvent un peu au bout.
  // Elles se recouvrent comme des tuiles, du garrot à la nuque, avec des longueurs et des teintes qui varient.
  const N = grand ? 56 : 30;
  for (let i = 0; i < N; i += 1) {
    const t = i / (N - 1);
    const cote = i % 8 === 5 ? -1 : 1;
    const L = (0.34 - 0.15 * t) * (0.8 + 0.4 * alea(i, 1)) * (court ? 0.4 + 0.6 * pasDouce(0, 0.5, t) : 1);
    const x = 0.5 + t * 0.55 + (alea(i, 2) - 0.5) * 0.01, y = 1.58 + t * 0.42;
    const h = projeter(x, y + 0.14, 0, 0);
    const ond = (alea(i, 3) - 0.5) * 0.05, dec = 0.012 + alea(i, 4) * 0.014;
    const lar = (grand ? 0.027 : 0.042) * (0.85 + 0.35 * alea(i, 5));
    const brut = [
      [h[0], h[1] + 0.01, 0, 0.0, lar * 0.7],
      [h[0] - 0.02, h[1] - L * 0.2, cote * 0.07, 0.014 + dec * 0.5, lar],
      [h[0] - 0.03 + ond * 0.5, h[1] - L * 0.55, cote * 0.16, 0.022 + dec, lar * 1.05],
      [h[0] - 0.035 + ond, h[1] - L * 0.85, cote * 0.2, 0.024 + dec, lar * 0.85],
      [h[0] - 0.03 + ond * 1.4, h[1] - L, cote * 0.22, 0.03 + dec, lar * 0.22],
    ];
    const pts = brut.map(([bx, by, bz, m, r], k) => (k === 0 ? [bx, by, bz, r] : [...projeter(bx, by, bz, m), r]));
    const lisse = lisser(pts, grand ? 3 : 2);
    F.tube("crin", lisse, { cotes: grand ? 5 : 3, ecr: grand ? 0.42 : 0.6, bouts: false, haut: [0, 0, 1], couleurs: degrade(lisse.length, 0.72, 1.16, 0.82 + 0.34 * alea(i, 6)) });
  }
  // Le toupet : une touffe entre les oreilles, qui retombe sur le front.
  const NT = grand ? 14 : 6;
  for (let i = 0; i < NT; i += 1) {
    const z0 = ((i / (NT - 1)) - 0.5) * 0.085;
    const long = 0.5 + 0.5 * alea(i, 7);
    const lisse = lisser([[1.085, 1.99, z0, 0.013], [1.135, 2.0, z0 * 0.85, 0.016], [1.2, 1.94, z0 * 0.8 + (alea(i, 8) - 0.5) * 0.02, 0.013], [1.25, 1.84 - 0.05 * long, z0 * 0.55, 0.003]], grand ? 2 : 1);
    F.tube("crin", lisse, { cotes: 4, ecr: 0.6, bouts: false, couleurs: degrade(lisse.length, 0.8, 1.12, 0.85 + 0.3 * alea(i, 9)) });
  }
  // La queue : un bouquet fourni qui part du tronçon de la queue, tombe droit, s'évase un peu et finit en pointes inégales.
  const NQ = grand ? 92 : 40;
  for (let i = 0; i < NQ; i += 1) {
    const a = i * 2.399, rr = Math.sqrt((i + 0.5) / NQ);
    const zr = Math.cos(a) * rr, xr = Math.sin(a) * rr;
    const fin = 0.1 + alea(i, 10) * 0.38 + (1 - rr) * 0.12;
    const ph = alea(i, 11) * 6.28, onde = grand ? 0.012 : 0;
    const lisse = lisser([
      [-0.87 + xr * 0.035, 1.34 - rr * 0.05, zr * 0.04, 0.03],
      [-0.96 + xr * 0.05 + Math.sin(ph) * onde, 1.08, zr * 0.07, 0.034],
      [-1.0 + xr * 0.065 + Math.sin(ph + 2) * onde, 0.8, zr * 0.095, 0.032],
      [-1.02 + xr * 0.07 + Math.sin(ph + 4) * onde, 0.52, zr * 0.11, 0.022],
      [-1.015 + xr * 0.07 + Math.sin(ph + 1) * onde, fin, zr * 0.12 + Math.sin(a) * 0.015, 0.003],
    ], grand ? 3 : 1);
    // Le cœur du bouquet est dans l'ombre, l'extérieur accroche la lumière.
    F.tube("crin", lisse, { cotes: grand ? 5 : 3, bouts: false, couleurs: degrade(lisse.length, 0.68, 1.1, (0.6 + 0.5 * rr) * (0.78 + 0.44 * alea(i, 12))) });
  }
}
const CUIR = "#3a2115", CUIR2 = "#5c3a22", BOUCLE = "#b09a68";
function bride(F, projeter, lod, oeilleres = false) {
  const t = 0.0085, ep = 0.45;
  for (const s of [-1, 1]) {
    // La têtière, le montant, la gourmette.
    const montant = [[1.085, 2.015, 0.03], [1.095, 1.93, 0.1], [1.15, 1.76, 0.095], [1.3, 1.6, 0.078], [1.405, 1.495, 0.066]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.008), t]);
    F.tube("cuir", lisser(montant, lod === 0 ? 3 : 1), { c: CUIR, cotes: 5, ecr: ep, bouts: false });
    // Le frontal et la muserolle, par moitié.
    F.tube("cuir", lisser([[1.195, 1.965, 0], [1.17, 1.93, 0.075], [1.125, 1.9, 0.103]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.008), t]), 2), { c: CUIR, cotes: 5, ecr: ep, bouts: false });
    F.tube("cuir", lisser([[1.415, 1.635, 0], [1.42, 1.59, 0.06], [1.38, 1.5, 0.07], [1.33, 1.46, 0]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.008), t]), 3), { c: CUIR, cotes: 5, ecr: ep, bouts: false });
    // La sous-gorge.
    F.tube("cuir", lisser([[1.1, 1.97, 0.095], [1.07, 1.8, 0.09], [1.09, 1.68, 0]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.006), t * 0.8]), 2), { c: CUIR, cotes: 4, ecr: ep, bouts: false });
    // Le mors : un anneau.
    const [bx, by, bz] = projeter(1.42, 1.485, 0.066 * s, 0.012);
    F.dans(bx, by, bz);
    F.tube("fer", lisser([[0, 0.022, 0, 0.0045], [0.022, 0, 0, 0.0045], [0, -0.022, 0, 0.0045], [-0.022, 0, 0, 0.0045], [0, 0.022, 0, 0.0045]], 2), { c: BOUCLE, cotes: 4, bouts: false });
    F.sors();
    // Les œillères : deux petites lentilles de cuir sur la joue, derrière l'œil.
    if (oeilleres) {
      const o = projeter(1.18, 1.84, s * 0.1, 0.01);
      F.boule("cuir", 0.046, { x: o[0], y: o[1], z: o[2] + s * 0.012, c: "#33200f", sx: 1.05, sy: 0.8, sz: 0.3, segs: lod === 0 ? 8 : 4 });
    }
  }
}
// Les rênes : du mors au pommeau, ou jusqu'au garrot.
function renes(F, lod, vers) {
  for (const s of [-1, 1]) {
    F.tube("cuir", lisser([[1.42, 1.485, s * 0.08, 0.007], [1.2, 1.58, s * 0.17, 0.007], [0.9, 1.56, s * 0.2, 0.007], [0.62, 1.52, s * 0.18, 0.007], vers(s)], lod === 0 ? 4 : 2), { c: CUIR, cotes: 4, ecr: 0.5, bouts: false });
  }
}
const couverture = (x, y, zz) => {
  const z = Math.abs(zz);
  const p = cheveDuCorps(x, y, z) - 0.03;
  // Un rectangle souple, qui épouse le dos.
  return Math.max(p, -p - 0.024, Math.abs(x + 0.02) - 0.46, 1.03 - y);
};
// La sellette du cheval attelé : un coussin de cuir qui coiffe le dos et retombe un peu sur les côtes.
const sellette = (x, y, zz) => {
  const z = Math.abs(zz);
  const p = cheveDuCorps(x, y, z) - 0.02;
  // En plan, un rectangle aux coins arrondis.
  const plan = Math.hypot(Math.max(Math.abs(x - 0.11) - 0.08, 0), Math.max(z - 0.14, 0)) - 0.07;
  return Math.max(p, -p - 0.03, plan, 1.34 + z * 0.2 - y);
};
const selleV = (x, y, zz) => {
  const z = Math.abs(zz);
  const peau = cheveDuCorps(x, y, z);
  // Les quartiers de cuir, sur la couverture.
  let d = Math.max(peau - 0.05, -(peau - 0.018), Math.abs(x + 0.02) - 0.31, 1.26 - y);
  // Le siège creux.
  let s = fond(ov(x, y, z, -0.02, 1.6, 0, 0.27, 0.075, 0.145), fu(x, y, z, 0.2, 1.58, 0, 0.26, 1.73, 0, 0.082, 0.05), 0.05);
  s = fond(s, fu(x, y, z, -0.23, 1.6, 0, -0.3, 1.74, 0, 0.1, 0.055, 0.9), 0.05);
  s = creuse(s, ov(x, y, z, -0.04, 1.71, 0, 0.17, 0.075, 0.11), 0.05);
  d = fond(d, s, 0.03);
  // Le pommeau.
  d = fond(d, fu(x, y, z, 0.255, 1.72, 0, 0.27, 1.81, 0, 0.022, 0.021), 0.014);
  d = fond(d, ov(x, y, z, 0.275, 1.825, 0, 0.044, 0.018, 0.04), 0.008);
  return d;
};
function selle(F, projeter, lod, r) {
  const pas = lod === 0 ? 0.017 : 0.032;
  const couv = peauVolume(couverture, [-0.55, 1.0, -0.42], [0.55, 1.68, 0.42], pas);
  ajouterPeau(F, "couv", couv, (x, y, z) => {
    const rayure = Math.abs(((x + 0.46) / 0.92 * 6.5) % 1 - 0.5) < 0.17;
    return rayure ? r.b : r.a;
  });
  const se = peauVolume(selleV, [-0.45, 1.22, -0.42], [0.42, 1.88, 0.42], pas * 0.9);
  ajouterPeau(F, "selle", se, (x, y) => (y > 1.68 ? "#4a2d1a" : y > 1.55 ? "#6b4226" : "#7a4e2c"));
  for (const s of [-1, 1]) {
    // Le quartier, l'étrivière, l'étrier de bois.
    const q = (x, y, z) => [...projeter(x, y, z * s, 0.05)];
    const haut = q(0.02, 1.42, 0.3);
    F.tube("selle", lisser([[...haut, 0.018], [...q(0.02, 1.25, 0.335), 0.03], [...q(0.02, 1.08, 0.34), 0.03]], 3), { c: "#6b4226", cotes: 5, ecr: 0.25, bouts: true, haut: [0, 0, 1] });
    const py = 0.86, pz = s * 0.395;
    F.tube("selle", lisser([[0.02, 1.08, s * 0.37, 0.012], [0.02, 0.96, pz, 0.012], [0.02, py + 0.07, pz, 0.012]], 2), { c: "#4a2d1a", cotes: 4, ecr: 0.5, bouts: false });
    F.tube("bois", lisser([[-0.06, py + 0.06, pz, 0.012], [-0.075, py, pz, 0.015], [-0.05, py - 0.03, pz, 0.017], [0.09, py - 0.03, pz, 0.017], [0.115, py, pz, 0.015], [0.1, py + 0.06, pz, 0.012]], 2), { c: "#7a5636", cotes: 5, bouts: true });
    // La sangle, sous le ventre.
    const sangle = [[0.1, 1.2, 0.32], [0.1, 1.0, 0.28], [0.1, 0.9, 0.16], [0.1, 0.86, 0]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.008), 0.028]);
    F.tube("cuir", lisser(sangle, 3), { c: CUIR2, cotes: 5, ecr: 0.2, bouts: false });
    // Le rouleau derrière le troussequin.
    if (s > 0) F.tube("toile", lisser([[-0.42, 1.59, -0.26, 0.07], [-0.42, 1.59, 0, 0.076], [-0.42, 1.59, 0.26, 0.07]], 3), { c: r.c, cotes: 8, bouts: true });
  }
}
const HARNAIS = "#5a3520", HARNAIS2 = "#7a4a2a", FER = "#34343a", LAITON = "#c0a050";
// Un anneau de laiton posé de champ (terret, anneau de mors) : centre, rayon, grosseur du fil, tourné autour de y.
function anneauLaiton(F, x, y, z, r, fil, ry = 0, cotes = 4) {
  F.dans(x, y, z, 0, ry, 0);
  const pts = [];
  for (let k = 0; k <= 8; k += 1) pts.push([Math.sin((k / 8) * 6.2832) * r, Math.cos((k / 8) * 6.2832) * r, 0, fil]);
  F.tube("laiton", pts, { c: LAITON, cotes, bouts: false });
  F.sors();
}
/* Le collier de trait : un gros boudin de cuir bourré, en œuf (large en bas, étroit sur la nuque), posé à la base de l'encolure et appuyé sur les épaules.
   Ses points sont collés à la peau (projeter) : il épouse le cou. Les attelles, en fer, courent sur son dehors ; elles se rejoignent en haut par une courroie.
   Renvoie le crochet d'attelage de chaque côté, où s'accrochent les traits. */
function collier(F, projeter, lod) {
  const grand = lod === 0;
  const N = grand ? 30 : 16;
  // Un point du collier : phi fait le tour (0 = le haut, sur la nuque), k élargit, marge est la distance à la peau.
  const P = (phi, marge, k = 1, s = 1) => {
    const v = Math.cos(phi), w = Math.sin(phi);
    return projeter(0.672 - 0.125 * v, 1.265 + 0.3 * v, s * w * (0.172 - 0.05 * v) * k, marge);
  };
  const boudin = [];
  for (let i = 0; i <= N; i += 1) {
    const phi = (i / N) * Math.PI * 2, v = Math.cos(phi);
    // Plus gros en bas, sur le poitrail, où il porte l'effort ; plus mince sur la nuque.
    boudin.push([...P(phi, 0.052), 0.06 - 0.011 * v]);
  }
  F.tube("cuir", lisser(boudin, grand ? 2 : 1), { c: HARNAIS, cotes: grand ? 10 : 6, bouts: false });
  // La couture du boudin, une fine ligne claire sur le devant.
  if (grand) {
    const couture = [];
    for (let i = 0; i <= N; i += 1) {
      const phi = (i / N) * Math.PI * 2;
      couture.push([...P(phi, 0.106, 0.97), 0.0048]);
    }
    F.tube("cuir", lisser(couture, 2), { c: HARNAIS2, cotes: 4, bouts: false });
  }
  const crochets = [];
  for (const s of [-1, 1]) {
    // L'attelle : une barre de fer qui suit le dehors du collier, du haut jusqu'au bas du boudin.
    const a0 = 0.16, a1 = Math.PI - 0.32, n = grand ? 16 : 8;
    const barre = [];
    for (let i = 0; i <= n; i += 1) {
      const phi = a0 + ((a1 - a0) * i) / n;
      barre.push([...P(phi, 0.118, 1, s), 0.0135]);
    }
    F.tube("fer", lisser(barre, grand ? 2 : 1), { c: FER, cotes: 5, ecr: 0.7, bouts: true });
    // Le sommet : une boule de laiton et le terret des guides.
    const haut = P(a0 - 0.05, 0.122, 1, s);
    F.boule("laiton", 0.02, { x: haut[0], y: haut[1] + 0.006, z: haut[2], c: LAITON, segs: grand ? 6 : 4 });
    if (grand) anneauLaiton(F, haut[0] + 0.005, haut[1] + 0.045, haut[2], 0.02, 0.0055, Math.PI / 2);
    // Le crochet de trait, à mi-hauteur, là où le collier est le plus large.
    const cr = P(1.95, 0.122, 1, s);
    F.boule("laiton", 0.019, { x: cr[0], y: cr[1], z: cr[2], c: LAITON, segs: grand ? 6 : 4 });
    F.tube("laiton", [[cr[0] - 0.004, cr[1], cr[2], 0.007], [cr[0] + 0.012, cr[1] - 0.02, cr[2] + s * 0.012, 0.007], [cr[0] - 0.01, cr[1] - 0.038, cr[2] + s * 0.016, 0.006]], { c: LAITON, cotes: 4, bouts: true });
    crochets.push([cr[0] - 0.01, cr[1] - 0.034, cr[2] + s * 0.016]);
  }
  // La courroie du dessus, d'une attelle à l'autre par-dessus l'encolure, et la chaîne du dessous.
  const dessus = [];
  for (let i = -5; i <= 5; i += 1) dessus.push([...P(i * 0.045, 0.082, 1, 1), 0.013]);
  F.tube("cuir", lisser(dessus, 2), { c: HARNAIS2, cotes: 5, ecr: 0.55, bouts: false });
  const dessous = [];
  for (let i = -4; i <= 4; i += 1) dessous.push([...P(Math.PI + i * 0.05, 0.112, 1, 1), 0.01]);
  F.tube("fer", lisser(dessous, 2), { c: FER, cotes: 4, bouts: false });
  return crochets;
}
// Un chemin collé à la peau : on le densifie d'abord, puis chaque point est ramené sur la peau (sinon la sangle traverse les rondeurs en ligne droite).
function collee(projeter, pts, marge, rayon, n = 5) {
  return lisser(pts.map(([x, y, z]) => [x, y, z, rayon]), n).map(([x, y, z, r]) => [...projeter(x, y, z, marge), r]);
}
/* Le harnais d'un cheval attelé : le collier, la sellette sur le dos avec ses terrets, la sous-ventrière, l'avaloire, les traits. Renvoie le terret où passent les guides. */
function harnais(F, projeter, lod) {
  const crochets = collier(F, projeter, lod);
  const haut = projeter(0.12, 1.7, 0, 0)[1];
  // La sellette : un coussin de cuir sur le dos, plus large que la dossière, qui porte les terrets.
  const pas = lod === 0 ? 0.02 : 0.035;
  const sel = peauVolume(sellette, [-0.12, 1.3, -0.3], [0.34, 1.7, 0.3], pas);
  ajouterPeau(F, "cuir", sel, (x, y) => (y > haut - 0.02 ? HARNAIS2 : HARNAIS));
  for (const s of [-1, 1]) {
    anneauLaiton(F, 0.13, haut + 0.062, s * 0.052, 0.027, 0.0065, Math.PI / 2, lod === 0 ? 5 : 4);
    F.tube("laiton", [[0.13, haut + 0.015, s * 0.052, 0.012], [0.13, haut + 0.04, s * 0.052, 0.01]], { c: LAITON, cotes: 5, bouts: true });
  }
  for (let i = 0; i < 2; i += 1) {
    const s = i ? 1 : -1;
    // Les traits : du crochet du collier jusqu'à la voiture, tendus le long du flanc.
    const c = crochets[i];
    F.tube("cuir", lisser([[...c, 0.0145], [0.35, 1.07, s * 0.31, 0.0155], [0.1, 1.04, s * 0.335, 0.0155], [-0.9, 0.94, s * 0.335, 0.0135], [-1.45, 0.9, s * 0.3, 0.0125]], 3), { c: HARNAIS, cotes: 5, ecr: 0.72, bouts: false });
    // La sous-ventrière : une sangle plate qui descend du flanc de la sellette et passe sous le ventre.
    const sous = collee(projeter, [[0.14, 1.44, 0.2], [0.14, 1.3, 0.3], [0.14, 1.04, 0.29], [0.14, 0.88, 0.1], [0.14, 0.855, 0]].map(([x, y, z]) => [x, y, z * s]), 0.012, 0.027);
    F.tube("cuir", sous, { c: HARNAIS, cotes: 5, ecr: 0.2, bouts: false });
    const bq = projeter(0.14, 1.17, 0.31 * s, 0.02);
    F.boite("laiton", 0.03, 0.036, 0.008, { x: bq[0], y: bq[1], z: bq[2], c: LAITON, ch: 0.002, ry: s * 0.3 });
    // L'avaloire, autour de la croupe, retenue à la sellette par une croupière.
    const av = collee(projeter, [[-0.84, 1.1, 0], [-0.76, 1.1, 0.26], [-0.44, 1.14, 0.32], [-0.2, 1.1, 0.31]].map(([x, y, z]) => [x, y, z * s]), 0.013, 0.025);
    F.tube("cuir", av, { c: HARNAIS, cotes: 5, ecr: 0.3, bouts: false });
    const ch = collee(projeter, [[-0.5, 1.2, 0.3], [-0.5, 1.52, 0.12], [-0.42, 1.565, 0]].map(([x, y, z]) => [x, y, z * s]), 0.01, 0.017);
    F.tube("cuir", ch, { c: HARNAIS, cotes: 4, ecr: 0.4, bouts: false });
  }
  // La dossière, le long de la colonne, de la sellette à la croupière.
  F.tube("cuir", lisser([[0.3, 1.57, 0], [0.14, 1.535, 0], [-0.2, 1.545, 0], [-0.5, 1.575, 0], [-0.78, 1.46, 0], [-0.84, 1.38, 0]].map(([x, y, z]) => [...projeter(x, y, z, 0.01), 0.019]), lod === 0 ? 4 : 2), { c: HARNAIS, cotes: 5, ecr: 0.3, bouts: false });
  return [0.13, haut + 0.065];
}
function ajouterPeau(F, cle, sortie, couleur) {
  const l = F.lot(cle);
  const base = l.p.length / 3;
  const { pos, nor, idx } = sortie;
  for (let i = 0; i < pos.length; i += 3) {
    const c = couleur(pos[i], pos[i + 1], pos[i + 2]);
    F.sommet(l, pos[i], pos[i + 1], pos[i + 2], nor[i], nor[i + 1], nor[i + 2], Array.isArray(c) ? c : rgbDe(c));
  }
  for (const k of idx) l.i.push(base + k);
}
const cc = new THREE.Color();
const rgbDe = (h) => { cc.set(h); return [cc.r, cc.g, cc.b]; };

// ---------------------------------------------------------------------------------------- la construction, une fois pour toutes
const cacheModeles = new Map();
const TENUES = { nue: "licol", selle: "selle", attele: "harnais" };
const COUVERTURES = [{ a: "#a33a2a", b: "#d9b67a", c: "#6b5a44" }, { a: "#2f5a66", b: "#c9b78e", c: "#7a6a4a" }, { a: "#6a3f30", b: "#a59a70", c: "#5a4a38" }, { a: "#3f6a48", b: "#d8c9a0", c: "#6a5238" }, { a: "#8a5a2a", b: "#3a2a20", c: "#7a6a54" }];
function modele(lod, tenue, numCouv) {
  const cle = `${lod}-${tenue}-${tenue === "selle" ? numCouv : 0}`;
  if (cacheModeles.has(cle)) return cacheModeles.get(cle);
  const pas = lod === 0 ? 0.0135 : 0.034;
  let peau = cacheModeles.get(`peau${lod}`);
  if (!peau) {
    peau = peauVolume(toutCheval, [-1.02, -0.02, -0.46], [1.66, 2.25, 0.46], pas);
    // L'ombre des creux : on regarde si le volume est là, un peu plus loin le long de la normale.
    const n = peau.pos.length / 3;
    peau.ao = new Float32Array(n);
    for (let i = 0; i < n; i += 1) {
      const x = peau.pos[i * 3], y = peau.pos[i * 3 + 1], z = peau.pos[i * 3 + 2], nx = peau.nor[i * 3], ny = peau.nor[i * 3 + 1], nz = peau.nor[i * 3 + 2];
      // Le volume n'est pas une vraie distance (il va plus vite ou plus lentement selon l'endroit) : on compare à sa pente, sinon de larges bandes sombres apparaissent sur les flancs.
      const pente = Math.max(0.35, (toutCheval(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01) - toutCheval(x - nx * 0.01, y - ny * 0.01, z - nz * 0.01)) / 0.02);
      const a = Math.max(0, toutCheval(x + nx * 0.04, y + ny * 0.04, z + nz * 0.04)) / (0.04 * pente);
      const b = Math.max(0, toutCheval(x + nx * 0.12, y + ny * 0.12, z + nz * 0.12)) / (0.12 * pente);
      peau.ao[i] = Math.min(1, a * 0.5 + b * 0.5);
    }
    cacheModeles.set(`peau${lod}`, peau);
  }
  // Coller une pièce à la peau : on descend le long de la pente du volume.
  const projeter = (x, y, z, marge = 0.008) => {
    let p = [x, y, z];
    for (let i = 0; i < 6; i += 1) {
      const d = toutCheval(...p) - marge;
      const e = 0.01;
      const gx = toutCheval(p[0] + e, p[1], p[2]) - toutCheval(p[0] - e, p[1], p[2]), gy = toutCheval(p[0], p[1] + e, p[2]) - toutCheval(p[0], p[1] - e, p[2]), gz = toutCheval(p[0], p[1], p[2] + e) - toutCheval(p[0], p[1], p[2] - e);
      const g = Math.hypot(gx, gy, gz) || 1;
      p = [p[0] - (gx / g) * d, p[1] - (gy / g) * d, p[2] - (gz / g) * d];
    }
    return p;
  };
  const F = new Fabrique();
  // Sous le collier, la crinière reste courte : elle ne passe pas à travers.
  crins(F, projeter, lod, tenue === "attele");
  bride(F, projeter, lod, tenue === "attele");
  if (tenue === "selle") {
    selle(F, projeter, lod, COUVERTURES[numCouv % COUVERTURES.length]);
    renes(F, lod, (s) => [0.27, 1.76, s * 0.03, 0.007]);
  } else if (tenue === "attele") {
    const [tx, ty] = harnais(F, projeter, lod);
    renes(F, lod, (s) => [tx, ty, s * 0.052, 0.007]);
    F.tube("cuir", lisser([[tx, ty, 0.052, 0.007], [-0.3, ty + 0.14, 0.14, 0.007], [-0.9, ty + 0.08, 0.2, 0.007], [-1.5, ty, 0.16, 0.007]], 2), { c: CUIR, cotes: 4, ecr: 0.5, bouts: false });
  } else {
    renes(F, lod, (s) => [0.92 - s * 0, 1.42, s * 0.2, 0.007]);
  }
  // Les yeux : un globe brun foncé légèrement saillant, une pupille horizontale, un reflet ; la paupière est peinte sur la peau tout autour.
  for (const s of [-1, 1]) {
    const p = projeter(1.194, 1.842, s * 0.084, 0.004);
    const sg = lod === 0 ? 8 : 4;
    F.boule("oeil", 0.027, { x: p[0], y: p[1], z: p[2], c: "#2a160c", sx: 1.1, sy: 0.92, sz: 0.62, segs: sg });
    F.boule("oeil", 0.017, { x: p[0] + 0.002, y: p[1] - 0.001, z: p[2] + s * 0.007, c: "#060403", sx: 1.15, sy: 0.8, sz: 0.5, segs: sg });
    F.boule("oeil", 0.0075, { x: p[0] + 0.01, y: p[1] + 0.011, z: p[2] + s * 0.014, c: "#f2f0ea", segs: 3 });
  }
  // On rassemble : la peau, puis le reste. Chaque sommet reçoit ses os.
  const n0 = peau.pos.length / 3;
  let total = n0;
  const lots = [...F.lots.entries()].filter(([, l]) => l.i.length);
  for (const [, l] of lots) total += l.p.length / 3;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), iOs = new Uint16Array(total * 4), pOs = new Float32Array(total * 4), teinte = new Uint8Array(total), zones = new Float32Array(total * 3);
  pos.set(peau.pos);
  nor.set(peau.nor);
  let ici = n0;
  const indices = [...peau.idx];
  // zones : 0 la peau ; 1 le crin ; 2 une couleur fixe. Pour la couleur fixe, on la garde telle quelle.
  for (const [cle, l] of lots) {
    const zone = cle === "crin" ? 1 : 2;
    pos.set(l.p, ici * 3);
    nor.set(l.n, ici * 3);
    for (let v = 0; v < l.p.length / 3; v += 1) {
      teinte[ici + v] = zone;
      zones[(ici + v) * 3] = l.c[v * 3];
      zones[(ici + v) * 3 + 1] = l.c[v * 3 + 1];
      zones[(ici + v) * 3 + 2] = l.c[v * 3 + 2];
    }
    for (const k of l.i) indices.push(ici + k);
    ici += l.p.length / 3;
  }
  for (let v = 0; v < total; v += 1) {
    const q = poidsDe(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
    for (let k = 0; k < 4; k += 1) {
      iOs[v * 4 + k] = q[k] ? q[k][0] : 0;
      pOs[v * 4 + k] = q[k] ? q[k][1] : 0;
    }
  }
  // La queue, les crins, la bride suivent leur os sans se partager avec le reste du corps.
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(iOs, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(pOs, 4));
  geo.setIndex(total > 65535 ? new THREE.BufferAttribute(new Uint32Array(indices), 1) : new THREE.BufferAttribute(new Uint16Array(indices), 1));
  const m = { geo, n0, total, teinte, zones, ao: peau.ao, lod, couleurs: new Map() };
  cacheModeles.set(cle, m);
  return m;
}
function habiller(m, r) {
  if (m.couleurs.has(r.nom)) return m.couleurs.get(r.nom);
  const pos = m.geo.attributes.position.array;
  const col = new Float32Array(m.total * 3);
  for (let v = 0; v < m.total; v += 1) {
    let c;
    if (v < m.n0) c = couleurPeau(r, pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], m.ao[v], m.lod === 0 ? 1 : 2.4);
    else if (m.teinte[v] === 1) {
      // Les crins : la couleur de la robe, multipliée par le gris de la mèche (sa teinte propre, plus sombre à la racine).
      const t = m.zones[v * 3];
      c = [Math.min(1, r.crins[0] * t), Math.min(1, r.crins[1] * t), Math.min(1, r.crins[2] * t)];
    } else c = [m.zones[v * 3], m.zones[v * 3 + 1], m.zones[v * 3 + 2]];
    col[v * 3] = c[0];
    col[v * 3 + 1] = c[1];
    col[v * 3 + 2] = c[2];
  }
  const a = new THREE.BufferAttribute(col, 3);
  m.couleurs.set(r.nom, a);
  return a;
}

// ---------------------------------------------------------------------------------------- l'animation
const TROT = 2.35;       // au-delà de cette vitesse (m/s), il trotte
const ANG_REPOS = (J) => ({ r1: Math.atan2(J.G[1] - J.C[1], J.G[0] - J.C[0]), r2: Math.atan2(J.B[1] - J.G[1], J.B[0] - J.G[0]), a: Math.hypot(J.G[0] - J.C[0], J.G[1] - J.C[1]), b: Math.hypot(J.B[0] - J.G[0], J.B[1] - J.G[1]) });
const R_AV = ANG_REPOS(JOINTS_AV), R_AR = ANG_REPOS(JOINTS_AR);
const lisse01 = (t) => t * t * (3 - 2 * t);

export function creerTroupeau(scene, qualite = {}) {
  const mat = K.toon("#ffffff", { vertexColors: true, pied: 0.55, rugueux: 0.42, encreOk: 0.42 });
  mat.userData.g.pied.value = 0.5;
  const racineS = new THREE.Group();
  racineS.name = "chevaux";
  scene.add(racineS);
  const finSeul = qualite.ombre && qualite.ombre < 2048;
  const tous = [];
  const faire = (o = {}) => {
    const robe = ROBES[(o.robe ?? 0) % ROBES.length], tenue = o.tenue ?? "selle", e = o.echelle ?? 0.9;
    const g = new THREE.Group();
    g.scale.setScalar(e);
    racineS.add(g);
    // Le squelette.
    const os = OS.map((d) => {
      const b = new THREE.Bone();
      b.name = d[0];
      return b;
    });
    OS.forEach((d, i) => {
      const p = d[1] ? OS[NUM[d[1]]] : null;
      os[i].position.set(d[2] - (p ? p[2] : 0), d[3] - (p ? p[3] : 0), d[4] - (p ? p[4] : 0));
      if (p) os[NUM[d[1]]].add(os[i]);
    });
    for (const b of os) b.userData.x0 = b.position.x;
    g.add(os[0]);
    g.updateMatrixWorld(true);
    const squelette = new THREE.Skeleton(os);
    const lod = [];
    for (const l of finSeul ? [1] : [0, 1]) {
      const m = modele(l, tenue, o.couv ?? 0);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", m.geo.attributes.position);
      geo.setAttribute("normal", m.geo.attributes.normal);
      geo.setAttribute("skinIndex", m.geo.attributes.skinIndex);
      geo.setAttribute("skinWeight", m.geo.attributes.skinWeight);
      geo.setAttribute("color", habiller(m, robe));
      geo.setIndex(m.geo.index);
      const s = new THREE.SkinnedMesh(geo, mat);
      // Une sphère fixe qui l'englobe : le calcul exact parcourrait tous les sommets.
      s.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.2, 1, 0), 2);
      s.castShadow = true;
      s.receiveShadow = true;
      g.add(s);
      s.bind(squelette);
      lod.push(s);
    }
    if (lod.length === 2) lod[0].visible = false;
    const A = (n) => os[NUM[n]];
    const c = {
      groupe: g, os: A, x: 0, y: 0, z: 0, cap: 0, vitesse: 0, cycle: Math.random(), robe, tenue, echelle: e, vu: true,
      // Ce qu'il fait au repos : quel postérieur est relâché, la tête basse, les oreilles, la queue. Chacun à son rythme.
      seed: Math.random() * 100, reposPied: Math.random() < 0.5 ? 0 : 1, repos: 0, baisse: 0, baisseVise: 0, tTete: 2 + Math.random() * 6, tMouche: Math.random() * 5, mouche: 0, oreille: 0, tOreille: 1 + Math.random() * 4,
      mange: o.mange || false, regard: 0, regardVise: 0, avecDe: 0, tourneTete: 0,
      poser(x, y, z, cap) { c.x = x; c.y = y; c.z = z; c.cap = cap; g.position.set(x, y, z); g.rotation.y = cap; },
      vivre(dt, t, cx, cz, pres = 80) {
        const d = Math.hypot(c.x - cx, c.z - cz);
        if (lod.length === 2) { const fin = d < 42; lod[0].visible = fin; lod[1].visible = !fin; }
        g.visible = d < 1400;
        if (d > pres && c.vitesse < 0.01) return;
        animer(c, A, dt, t, cx, cz);
      },
    };
    tous.push(c);
    return c;
  };
  return { faire, tous, groupe: racineS };
}

const PLIAGE = { x: 0, y: 0 };
function deuxOs(ox, oy, tx, ty, a, b, sens) {
  // La cinématique inverse, dans le plan : renvoie l'articulation du milieu.
  let dx = tx - ox, dy = ty - oy;
  let D = Math.hypot(dx, dy);
  const M = (a + b) * 0.998;
  if (D > M) { dx *= M / D; dy *= M / D; D = M; }
  const cosA = Math.max(-1, Math.min(1, (a * a + D * D - b * b) / (2 * a * D)));
  const A = Math.atan2(dy, dx) + sens * Math.acos(cosA);
  PLIAGE.x = ox + Math.cos(A) * a;
  PLIAGE.y = oy + Math.sin(A) * a;
  return A;
}
const ROTZ = (x, a) => { x.rotation.z = a; };
function animer(c, A, dt, t, cx, cz) {
  const v = c.vitesse / c.echelle;       // la vitesse dans ses unités à lui
  const trotte = v > TROT;
  // Le pas à quatre temps, le trot à deux. D : la longueur d'une foulée.
  const D = trotte ? 2.05 : 1.16 + Math.min(0.14, v * 0.08);
  const S = trotte ? 0.46 : 0.64;
  c.cycle = (c.cycle + (v * dt) / D) % 1;
  const amp = Math.min(1, v / 0.35);
  const haut = trotte ? 0.2 : 0.14;
  const L = ((S * D) / 2) * amp;
  const phases = trotte ? { AG: 0, RD: 0, AD: 0.5, RG: 0.5 } : { RG: 0, AG: 0.25, RD: 0.5, AD: 0.75 };
  // Le corps : il monte et descend, roule un peu, tangue.
  const u = c.cycle * Math.PI * 2;
  const ond = trotte ? Math.sin(u * 2) : Math.sin(u * 2 + 0.5);
  const dY = amp * (trotte ? 0.024 : 0.012) * ond;
  const tang = amp * (trotte ? 0.012 : 0.008) * Math.cos(u * 2);
  const roul = amp * (trotte ? 0.012 : 0.02) * Math.sin(u);
  // Le repos : un postérieur relâché, le corps qui penche un peu de ce côté.
  const auRepos = amp < 0.04;
  c.repos += ((auRepos ? 1 : 0) - c.repos) * Math.min(1, dt * 1.6);
  const relache = c.repos * (0.75 + 0.25 * Math.sin(t * 0.21 + c.seed));
  if (auRepos && Math.sin(t * 0.09 + c.seed * 3) > 0.985) c.reposPied = Math.sin(t * 0.09 + c.seed * 3 + 1) > 0 ? 0 : 1;
  const respire = Math.sin(t * 1.4 + c.seed) * 0.0035;
  const R = A("racine");
  const cote = c.reposPied ? 1 : -1;
  R.position.set(0, 1.2 + dY + respire - relache * 0.012, cote * relache * 0.008);
  R.rotation.set(roul + cote * relache * 0.018, 0, tang);
  const pencheAv = -0.012 * Math.sin(u * 2 + 1) * amp, pencheAr = 0.012 * Math.sin(u * 2 + 1) * amp;
  A("avant").rotation.z = pencheAv;
  A("arriere").rotation.z = pencheAr + relache * 0.006;

  for (const [k, J, Ra, lac, sens] of [["AG", JOINTS_AV, R_AV, "G", 1], ["AD", JOINTS_AV, R_AV, "D", 1], ["RG", JOINTS_AR, R_AR, "G", -1], ["RD", JOINTS_AR, R_AR, "D", -1]]) {
    const av = k[0] === "A";
    const nom = (n) => `${n}${av ? "A" : "R"}${lac}`;
    const p = (c.cycle + phases[k]) % 1;
    // La trajectoire du boulet, relative au corps. Debout : il recule, au sol. En l'air : il revient, il monte.
    let fx, fy, flex = 0;
    if (p < S) {
      const q = p / S;
      fx = L * (1 - 2 * q);
      fy = 0;
      // En fin d'appui, le talon se lève.
      flex = -0.14 * Math.max(0, (q - 0.75) / 0.25) * amp;
    } else {
      const q = (p - S) / (1 - S), e = lisse01(q);
      fx = L * (2 * e - 1);
      fy = haut * Math.sin(q * Math.PI) ** (av ? 0.9 : 1.1) * amp;
      flex = -Math.sin(q * Math.PI) * (av ? 1.05 : 0.8) * amp;
    }
    // Le postérieur relâché : pointe du sabot au sol, boulet en avant.
    const seRelache = !av && ((c.reposPied === 0) === (lac === "G"));
    if (seRelache) { fx = fx + relache * 0.15; fy += relache * 0.07; flex += -relache * 0.9; }
    // Le pied arrière se pose sous le ventre : c'est de là qu'un cheval pousse.
    fx += (av ? 0.02 : 0.11) * amp;
    const pieds = J.B;
    const dx0 = R.position.y - 1.2;
    // L'épaule ou la hanche suit la foulée, sans tout faire : le reste est plié par la jambe.
    const prop = p < S ? 1 - 2 * (p / S) : 2 * lisse01((p - S) / (1 - S)) - 1;
    const tE = (av ? 0.46 : 0.26) * prop * amp;
    // L'omoplate glisse aussi : la jambe s'allonge bien au-delà de ses os.
    const glisse = (av ? 0.1 : 0.03) * prop * amp;
    const osE = A(nom("E"));
    osE.position.x = osE.userData.x0 + glisse;
    const ox = glisse + J.E[0] + Math.cos(Math.atan2(J.C[1] - J.E[1], J.C[0] - J.E[0]) + tE) * Math.hypot(J.C[0] - J.E[0], J.C[1] - J.E[1]);
    const oy = J.E[1] + Math.sin(Math.atan2(J.C[1] - J.E[1], J.C[0] - J.E[0]) + tE) * Math.hypot(J.C[0] - J.E[0], J.C[1] - J.E[1]) + dx0;
    const tx = pieds[0] + fx, ty = pieds[1] + fy;
    // Le genou plie vers l'avant, le jarret vers l'arrière.
    const a1 = deuxOs(ox, oy, tx, ty, Ra.a, Ra.b, av ? 1 : -1);
    const a2 = Math.atan2(ty - PLIAGE.y, tx - PLIAGE.x);
    // De ces angles absolus aux angles de chaque os (ils s'ajoutent le long de la chaîne).
    const base = av ? pencheAv : pencheAr;
    const absE = tang + base + tE;
    ROTZ(A(nom("E")), tE);
    const r1 = a1 - Ra.r1;
    const absC = r1;
    ROTZ(A(nom("C")), absC - absE);
    const r2 = a2 - Ra.r2;
    ROTZ(A(nom("G")), r2 - absC);
    ROTZ(A(nom("B")), flex - r2);
  }
  // La tête : à la marche elle hoche, au repos elle vit sa vie.
  c.tTete -= dt;
  if (c.tTete <= 0) {
    c.tTete = 4 + Math.random() * 11;
    const r = Math.random();
    c.baisseVise = !auRepos ? 0 : c.mange ? (r < 0.75 ? 1 : 0.2) : (r < 0.25 ? 0.7 : r < 0.6 ? 0.25 : 0);
    c.regardVise = auRepos ? (Math.random() - 0.5) * 0.9 : 0;
  }
  if (!auRepos && c.baisseVise > 0) c.baisseVise = 0;
  c.baisse += (c.baisseVise - c.baisse) * Math.min(1, dt * 1.4);
  // Le perso passe tout près : il tourne la tête vers lui.
  const dPerso = Math.hypot(c.x - cx, c.z - cz);
  let vise = c.regardVise;
  if (dPerso < 5 && auRepos) {
    const ang = Math.atan2(-(cz - c.z), cx - c.x) - c.cap;
    vise = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(ang), Math.cos(ang))));
  }
  c.regard += (vise - c.regard) * Math.min(1, dt * 2);
  const hoche = amp * Math.sin(u * 2 + 0.6) * (trotte ? 0.02 : 0.045);
  const tenu = c.tenueCou ?? 0;
  const bouge = auRepos ? Math.sin(t * 0.37 + c.seed) * 0.012 : 0;
  A("cou0").rotation.set(0, c.regard * 0.35, -c.baisse * 0.62 - hoche * 0.6 + bouge - tenu * 0.1);
  A("cou1").rotation.set(0, c.regard * 0.4, -c.baisse * 0.52 - hoche * 0.4 + bouge - tenu * 0.2);
  A("tete").rotation.set(Math.sin(t * 0.5 + c.seed) * 0.018 * c.repos, c.regard * 0.35, c.baisse * 0.28 + hoche * 0.7 + tenu * 0.28 + (c.baisse > 0.6 ? Math.sin(t * 6 + c.seed) * 0.02 : 0));
  // Les oreilles, indépendantes, et la queue qui chasse les mouches.
  c.tOreille -= dt;
  if (c.tOreille <= 0) { c.tOreille = 0.8 + Math.random() * 5; c.oreille = Math.floor(Math.random() * 3); }
  const eo = 0.3 * Math.max(0, Math.sin(c.tOreille * 3.5));
  A("oreilleG").rotation.set(0, 0, c.oreille === 1 ? eo : 0.06);
  A("oreilleD").rotation.set(0, 0, c.oreille === 2 ? eo : 0.06);
  c.tMouche -= dt;
  if (c.tMouche <= 0) { c.tMouche = 3 + Math.random() * 9; c.mouche = 1; }
  c.mouche = Math.max(0, c.mouche - dt * 0.85);
  const fouette = Math.sin(t * 7.5 + c.seed) * c.mouche * 0.55;
  const balance = Math.sin(u) * amp * 0.12;
  A("queue0").rotation.set(fouette * 0.3, fouette * 0.6 + balance, 0.02 + (trotte ? 0.1 : 0.02) * amp);
  A("queue1").rotation.set(fouette * 0.3, fouette * 0.65 + balance * 0.8, (trotte ? 0.1 : 0.03) * amp);
  A("queue2").rotation.set(0, fouette * 0.7 + balance * 0.6, 0);
}
