/* Armadillo en 3D — les chevaux. Une seule peau, tirée d'une anatomie (les masses de la croupe, du garrot, de l'épaule, les tendons, le boulet, le sabot), posée sur un vrai squelette.
   Les pieds ne glissent jamais : chaque sabot suit sa propre trajectoire, et la jambe s'y plie (cinématique inverse). Crinière et queue en mèches, bride, selle ou harnais en vraies pièces. Le pelage est peint par sommet.
   Deux finesses : la belle de près, la légère de loin. Le squelette n'est animé que si on le voit. */
import * as THREE from "./vendor/three.module.min.js";
import { lire, garder, ecrireMemoire } from "./memoire.js";
import * as K from "./kit.js";
import { Fabrique, lisser, peauVolume, fond, creuse, ovoide as ov, fuseau as fu } from "./fabrique.js";

// ---------------------------------------------------------------------------------------- l'anatomie, en mètres : les pieds à y = 0, la tête vers +x
/* Les membres d'un cheval de selle de l'Ouest : des avant-bras musclés qui s'affinent vers un genou plat et large, des canons courts et secs
   (l'os devant, le tendon derrière, aplatis sur les côtés), un boulet bien dessiné avec son ergot, un paturon incliné, un sabot net. */
const jambesAvant = (x, y, z) => {
  let d = fu(x, y, z, 0.625, 1.125, 0.138, 0.49, 0.9, 0.145, 0.085, 0.078);     // le bras, de la pointe de l'épaule au coude
  d = fond(d, ov(x, y, z, 0.432, 0.895, 0.148, 0.05, 0.055, 0.045), 0.04);      // la pointe du coude
  d = fond(d, ov(x, y, z, 0.497, 0.775, 0.148, 0.074, 0.13, 0.062), 0.05);      // l'avant-bras : ses muscles, en haut
  d = fond(d, fu(x, y, z, 0.49, 0.86, 0.146, 0.508, 0.5, 0.134, 0.066, 0.037, 1.12), 0.045);
  d = fond(d, ov(x, y, z, 0.51, 0.455, 0.133, 0.047, 0.052, 0.044), 0.025);     // le genou, plat devant
  d = fond(d, ov(x, y, z, 0.468, 0.468, 0.133, 0.024, 0.032, 0.024), 0.02);     // l'os crochu, derrière le genou
  d = fond(d, fu(x, y, z, 0.513, 0.42, 0.131, 0.511, 0.2, 0.128, 0.03, 0.027, 1.22), 0.018);    // le canon
  d = fond(d, fu(x, y, z, 0.478, 0.4, 0.131, 0.474, 0.19, 0.128, 0.018, 0.021, 1.3), 0.014);    // le tendon derrière
  d = fond(d, ov(x, y, z, 0.502, 0.163, 0.128, 0.05, 0.046, 0.041), 0.018);     // le boulet
  d = fond(d, ov(x, y, z, 0.462, 0.148, 0.128, 0.024, 0.028, 0.024), 0.014);    // l'ergot
  d = fond(d, fu(x, y, z, 0.51, 0.155, 0.128, 0.545, 0.085, 0.128, 0.033, 0.042), 0.012); // le paturon, incliné
  // Le sabot : un cône tronqué, coupé net au sol et en haut.
  const sabot = Math.max(fu(x, y, z, 0.55, 0.092, 0.128, 0.567, 0, 0.128, 0.05, 0.077), -y);
  return fond(d, sabot, 0.006);
};
const jambesArriere = (x, y, z) => {
  let d = ov(x, y, z, -0.52, 0.98, 0.17, 0.22, 0.3, 0.125);                     // la cuisse
  d = fond(d, ov(x, y, z, -0.42, 0.925, 0.185, 0.08, 0.095, 0.078), 0.05);      // le grasset
  d = fond(d, fu(x, y, z, -0.48, 0.9, 0.168, -0.69, 0.575, 0.145, 0.108, 0.046), 0.05); // la jambe (le gigot)
  d = fond(d, ov(x, y, z, -0.6, 0.78, 0.152, 0.075, 0.12, 0.058), 0.05);        // ses muscles, derrière
  d = fond(d, fu(x, y, z, -0.63, 0.81, 0.15, -0.77, 0.595, 0.142, 0.028, 0.02), 0.03);  // la corde du jarret
  d = fond(d, ov(x, y, z, -0.7, 0.535, 0.14, 0.066, 0.072, 0.048), 0.03);       // le jarret
  d = fond(d, ov(x, y, z, -0.772, 0.588, 0.142, 0.03, 0.036, 0.026), 0.022);    // sa pointe
  d = fond(d, fu(x, y, z, -0.692, 0.48, 0.136, -0.661, 0.2, 0.13, 0.032, 0.028, 1.2), 0.02);   // le canon
  d = fond(d, fu(x, y, z, -0.718, 0.47, 0.136, -0.69, 0.19, 0.13, 0.018, 0.021, 1.3), 0.016);  // le tendon
  d = fond(d, ov(x, y, z, -0.664, 0.163, 0.13, 0.05, 0.047, 0.042), 0.018);     // le boulet
  d = fond(d, ov(x, y, z, -0.705, 0.148, 0.13, 0.024, 0.028, 0.024), 0.014);    // l'ergot
  d = fond(d, fu(x, y, z, -0.656, 0.155, 0.13, -0.62, 0.085, 0.13, 0.034, 0.042), 0.012);
  const sabot = Math.max(fu(x, y, z, -0.615, 0.092, 0.13, -0.6, 0, 0.13, 0.05, 0.074), -y);
  return fond(d, sabot, 0.006);
};
/* Le tronc d'un quarter horse : un garrot marqué, un dos court qui plonge à peine, un rein solide, une croupe ronde en deux masses ;
   un coffre profond mais un poitrail étroit entre les bras, des épaules plates et couchées. */
const cheveDuCorps = (x, y, z) => {
  let d = ov(x, y, z, 0.05, 1.165, 0, 0.56, 0.345, 0.278);                      // le coffre
  d = fond(d, ov(x, y, z, 0.5, 1.14, 0, 0.27, 0.3, 0.19), 0.1);                 // le poitrail, étroit
  d = fond(d, ov(x, y, z, -0.08, 1.05, 0, 0.45, 0.24, 0.268), 0.1);             // le ventre
  d = fond(d, ov(x, y, z, -0.5, 1.22, 0, 0.36, 0.33, 0.27), 0.1);               // l'arrière-main
  d = fond(d, ov(x, y, z, -0.47, 1.385, 0.082, 0.3, 0.165, 0.145), 0.09);       // la croupe, en deux masses
  d = fond(d, ov(x, y, z, -0.76, 1.23, 0.092, 0.11, 0.18, 0.1), 0.06);          // la fesse
  d = fond(d, fu(x, y, z, 0.22, 1.385, 0, -0.32, 1.39, 0, 0.135, 0.15, 1.15), 0.09);    // le dos, court
  d = fond(d, fu(x, y, z, 0.06, 1.42, 0, 0.31, 1.5, 0, 0.1, 0.1, 2.4), 0.06);           // le garrot : une arête étroite, le point le plus haut du dos
  d = fond(d, fu(x, y, z, 0.36, 1.43, 0.15, 0.6, 1.19, 0.162, 0.085, 0.075, 2.1), 0.09);   // l'épaule, plate et couchée
  d = fond(d, ov(x, y, z, 0.41, 1.02, 0.17, 0.11, 0.13, 0.075), 0.06);          // le triceps, au-dessus du coude
  d = fond(d, ov(x, y, z, 0.72, 1.065, 0.07, 0.075, 0.125, 0.07), 0.06);        // les pectoraux
  d = fond(d, ov(x, y, z, 0.74, 1.14, 0, 0.055, 0.06, 0.07), 0.06);             // la pointe du poitrail
  // Le creux du flanc, le passage de sangle derrière le coude. Pas de gouttière entre les pectoraux : de face, elle faisait une tache d'encre.
  d = creuse(d, ov(x, y, z, -0.24, 0.98, 0.31, 0.11, 0.09, 0.05), 0.08);
  d = creuse(d, ov(x, y, z, 0.33, 0.86, 0.2, 0.06, 0.05, 0.1), 0.05);
  // Le flanc remonte vers l'arrière : un cheval n'a pas le ventre plat d'un tonneau.
  d = creuse(d, ov(x, y, z, -0.45, 0.82, 0, 0.27, 0.15, 0.34), 0.1);
  return d;
};
/* L'encolure : large à la base, fondue dans les épaules ; rouée sur le dessus (la crête bombe au-dessus de la droite garrot-nuque) ; plus fine à la gorge.
   Aplatie sur les côtés, comme une vraie encolure, et non un tuyau. */
const encolure = (x, y, z) => {
  // La base est assez fine pour que le collier, qui l'entoure, garde sa taille : c'est l'épaule qui l'élargit, pas l'encolure.
  let d = fu(x, y, z, 0.49, 1.33, 0, 0.78, 1.62, 0, 0.22, 0.16, 1.5);
  d = fond(d, fu(x, y, z, 0.78, 1.62, 0, 1.02, 1.86, 0, 0.16, 0.115, 1.6), 0.08);
  // La crête : elle sort du garrot plus bas que lui (le garrot se détache), monte vite, puis s'arrondit vers la nuque.
  d = fond(d, fu(x, y, z, 0.52, 1.515, 0, 0.66, 1.67, 0, 0.042, 0.07, 2.3), 0.07);
  d = fond(d, fu(x, y, z, 0.66, 1.67, 0, 0.86, 1.81, 0, 0.07, 0.065, 2.3), 0.07);
  d = fond(d, fu(x, y, z, 0.86, 1.81, 0, 1.0, 1.89, 0, 0.065, 0.058, 2.25), 0.06);
  d = fond(d, fu(x, y, z, 1.0, 1.89, 0, 1.14, 1.955, 0, 0.058, 0.05, 2.2), 0.06);
  d = fond(d, fu(x, y, z, 0.765, 1.245, 0, 0.98, 1.67, 0, 0.056, 0.055, 1.6), 0.07);      // la gorge, le dessous : fine là où pose le collier
  return d;
};
/* La tête est dessinée dans son propre repère : X le long du chanfrein, de la nuque vers le bout du nez ; Y vers le front (le dessus) ; z sur le côté.
   C'est un coin : une ganache pleine et ronde, un chanfrein droit, un bout du nez large et épais, des naseaux évasés, un menton.
   La nuque est en TETE, le chanfrein descend de 47° : la commissure (le mors) tombe là où vie.js attache les rênes. */
const TETE = { x: 1.145, y: 2.0, a: -0.82 };
const TU = [Math.cos(TETE.a), Math.sin(TETE.a)], TV = [-Math.sin(TETE.a), Math.cos(TETE.a)];
const enTete = (x, y) => [(x - TETE.x) * TU[0] + (y - TETE.y) * TU[1], (x - TETE.x) * TV[0] + (y - TETE.y) * TV[1]];
const horsTete = (X, Y) => [TETE.x + X * TU[0] + Y * TV[0], TETE.y + X * TU[1] + Y * TV[1]];
/* Dans ce repère : l'œil et le mors (à la commissure).
   L'œil est haut et en arrière : au tiers de la tête depuis la nuque, au bord du front, là où la tête est la plus large. Il saille sur le côté :
   de face, on voit les deux yeux dépasser du contour ; de trois quarts, il est au coin du front, pas au milieu de la joue. */
const OEIL = [0.196, -0.056, 0.11], MORS = [0.47, -0.138, 0.064];
/* La fente de l'œil, dans le repère du cheval : une amande de 5 cm, dont le coin du nez est un peu plus bas que le coin de la tempe
   (la tête descend de 47°, l'œil reste presque à l'horizontale). La paupière du haut monte plus que celle du bas, et culmine en arrière du milieu. */
const AMANDE = { L: 0.0275, haut: 0.0178, bas: 0.0125, a: -0.25 };
const AE = [Math.cos(AMANDE.a), Math.sin(AMANDE.a)], AF = [-Math.sin(AMANDE.a), Math.cos(AMANDE.a)];
// Le bord de l'amande, pour s de -1 (la tempe) à 1 (le nez) : la hauteur de la paupière du haut et celle du bas.
const bordHaut = (s) => AMANDE.haut * (1 - s * s) * (1 - 0.28 * s);
const bordBas = (s) => AMANDE.bas * (1 - s * s) ** 1.1;
const teteBrute = (X, Y, z) => {
  let d = ov(X, Y, z, 0.115, -0.075, 0, 0.15, 0.09, 0.097);                     // le crâne
  d = fond(d, ov(X, Y, z, 0.2, -0.03, 0, 0.12, 0.05, 0.102), 0.05);             // le front, large et plat
  d = fond(d, ov(X, Y, z, 0.19, -0.018, 0.084, 0.046, 0.024, 0.026), 0.03);     // l'arcade, au-dessus de l'œil : le coin du front
  d = fond(d, ov(X, Y, z, 0.2, -0.062, 0.056, 0.058, 0.05, 0.052), 0.05);       // l'orbite : l'œil est sur le côté, mais on le voit de face
  d = fond(d, ov(X, Y, z, 0.15, -0.23, 0, 0.14, 0.13, 0.078), 0.06);            // la ganache
  d = fond(d, ov(X, Y, z, 0.17, -0.22, 0.034, 0.122, 0.115, 0.058), 0.05);      // la joue, ronde
  d = fond(d, fu(X, Y, z, 0.22, -0.055, 0, 0.47, -0.05, 0, 0.062, 0.05, 0.85), 0.06);     // le chanfrein, droit
  d = fond(d, fu(X, Y, z, 0.24, -0.16, 0, 0.47, -0.105, 0, 0.08, 0.05, 1.15), 0.06);      // la mâchoire du haut
  d = fond(d, fu(X, Y, z, 0.2, -0.27, 0, 0.47, -0.158, 0, 0.065, 0.03, 1.25), 0.06);      // la mâchoire du bas
  d = fond(d, ov(X, Y, z, 0.505, -0.085, 0, 0.075, 0.072, 0.07), 0.04);         // le bout du nez, large
  d = fond(d, ov(X, Y, z, 0.535, -0.058, 0.044, 0.035, 0.04, 0.03), 0.02);      // les ailes du nez
  d = fond(d, ov(X, Y, z, 0.543, -0.118, 0, 0.046, 0.036, 0.058), 0.025);       // la lèvre du haut, douce
  d = fond(d, ov(X, Y, z, 0.515, -0.157, 0, 0.045, 0.027, 0.045), 0.02);        // la lèvre du bas
  d = fond(d, ov(X, Y, z, 0.47, -0.172, 0, 0.04, 0.03, 0.037), 0.03);           // le menton
  d = fond(d, fu(X, Y, z, 0.2, -0.125, 0.082, 0.38, -0.115, 0.06, 0.02, 0.012), 0.04);    // la crête de la joue, sous l'œil
  d = creuse(d, ov(X, Y, z, 0.56, -0.062, 0.047, 0.018, 0.027, 0.014), 0.012);  // les naseaux, ouverts
  d = creuse(d, ov(X, Y, z, 0.53, -0.138, 0, 0.065, 0.006, 0.072), 0.008);      // la bouche
  d = creuse(d, ov(X, Y, z, 0.12, -0.015, 0.096, 0.032, 0.022, 0.018), 0.02);   // la salière, au-dessus et en arrière de l'œil
  d = creuse(d, ov(X, Y, z, 0.25, -0.33, 0, 0.13, 0.045, 0.026), 0.03);         // l'auge, entre les ganaches
  return d;
};
// Les oreilles : en feuille, larges au tiers du bas, la pointe un peu rentrée vers l'avant. Dans le repère du cheval.
const oreilles = (x, y, z) => {
  let d = ov(x, y, z, 1.13, 2.04, 0.058, 0.026, 0.05, 0.034);
  d = fond(d, ov(x, y, z, 1.119, 2.093, 0.062, 0.019, 0.048, 0.026), 0.02);
  return fond(d, ov(x, y, z, 1.112, 2.143, 0.062, 0.011, 0.034, 0.015), 0.015);
};
const tete = (x, y, z) => { const [X, Y] = enTete(x, y); return fond(teteBrute(X, Y, z), oreilles(x, y, z), 0.025); };
const dock = (x, y, z) => fu(x, y, z, -0.8, 1.41, 0, -0.93, 1.2, 0, 0.056, 0.036);
// La distance à un segment : chaque partie n'est calculée que si la capsule qui l'englobe est assez près pour compter (bien plus rapide, même peau).
const capsule = (x, y, z, ax, ay, az, bx, by, bz) => fu(x, y, z, ax, ay, az, bx, by, bz, 0, 0);
const toutCheval = (x, y, zz) => {
  const z = Math.abs(zz);
  // Loin du tronc (la tête, le bas des jambes), sa capsule suffit : elle ne fondra avec rien.
  const tronc = capsule(x, y, z, -0.62, 1.2, 0, 0.55, 1.2, 0) - 0.45;
  let d = tronc > 0.3 ? tronc : cheveDuCorps(x, y, z);
  if (x > 0.25 && capsule(x, y, z, 0.56, 1.15, 0.14, 0.54, 0, 0.13) - 0.2 < d + 0.12) d = fond(d, jambesAvant(x, y, z), 0.065);
  if (x < 0.02 && capsule(x, y, z, -0.52, 1.1, 0.16, -0.64, 0, 0.13) - 0.3 < d + 0.12) d = fond(d, jambesArriere(x, y, z), 0.05);
  if (x > 0.12 && capsule(x, y, z, 0.45, 1.35, 0, 1.05, 1.86, 0) - 0.38 < d + 0.15) d = fond(d, encolure(x, y, z), 0.09);
  if (x > 0.82 && Math.hypot(x - 1.212, y - 1.679, z) - 0.5 < d + 0.1) d = fond(d, tete(x, y, z), 0.045);
  if (x < -0.6) d = fond(d, dock(x, y, z), 0.04);
  return d;
};

// ---------------------------------------------------------------------------------------- le squelette
const OS = [
  // nom, parent, x, y, z, puis le bout (pour la peau)
  ["racine", null, 0, 1.2, 0, [0.15, 1.2, 0]],
  ["avant", "racine", 0.15, 1.25, 0, [0.55, 1.25, 0]],
  ["arriere", "racine", -0.15, 1.25, 0, [-0.65, 1.25, 0]],
  // L'os de la tête part du haut de l'encolure, juste derrière la nuque : vie.js prend la bouche à (0.42, -0.42) de lui.
  ["cou0", "avant", 0.56, 1.37, 0, [0.78, 1.67, 0]],
  ["cou1", "cou0", 0.78, 1.67, 0, [0.945, 1.982, 0]],
  ["tete", "cou1", 0.945, 1.982, 0, [1.42, 1.56, 0]],
  ["oreilleG", "tete", 1.13, 2.005, 0.058, [1.11, 2.175, 0.066]],
  ["oreilleD", "tete", 1.13, 2.005, -0.058, [1.11, 2.175, -0.066]],
  ["queue0", "arriere", -0.8, 1.41, 0, [-0.95, 1.14, 0]],
  ["queue1", "queue0", -0.95, 1.14, 0, [-1.0, 0.72, 0]],
  ["queue2", "queue1", -1.0, 0.72, 0, [-0.98, 0.2, 0]],
];
const JOINTS_AV = { E: [0.61, 1.14, 0.142], C: [0.487, 0.885, 0.146], G: [0.51, 0.455, 0.133], B: [0.505, 0.165, 0.128], F: [0.56, 0.02, 0.128] };
const JOINTS_AR = { E: [-0.5, 1.24, 0.165], C: [-0.43, 0.925, 0.175], G: [-0.7, 0.535, 0.14], B: [-0.664, 0.165, 0.13], F: [-0.6, 0.02, 0.13] };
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
    if (n === "oreilleG" && !(z > 0.03 && y > 2.0 && x > 1.06)) continue;
    if (n === "oreilleD" && !(z < -0.03 && y > 2.0 && x > 1.06)) continue;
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
  // Le corps proprement dit : ni les jambes ni la tête ni le haut du cou ne portent les mêmes marques. La tête se reconnaît dans son repère.
  const T = x > 0.82 && y > 1.25 ? enTete(x, y) : null;
  const corps = pasDouce(0.72, 0.98, y) * (1 - pasDouce(0.68, 1.0, x) * 0.6) * (1 - (T ? pasDouce(-0.08, 0, T[0]) : 0));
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
  // La tête, dans son repère : la liste, le bout du nez, le tour de l'œil, les naseaux, le dedans des oreilles.
  if (T && T[0] > -0.06) {
    const [X, Y] = T;
    if (r.liste > 0) {
      // Une liste qui court sur le chanfrein et s'élargit entre les naseaux ; une simple étoile au front si elle est courte.
      const large = r.liste >= 1 ? 0.017 + pasDouce(0.42, 0.52, X) * 0.024 : (X > 0.15 && X < 0.26 ? 0.024 : -1);
      if (z < large && X > 0.12 && Y > -0.06 - pasDouce(0.47, 0.56, X) * 0.07) c = melange(c, BLANC, 1);
    }
    // Le museau plus sombre, la peau fine et sans poil des lèvres et des naseaux.
    c = melange(c, [0.06, 0.045, 0.04], pasDouce(0.455, 0.535, X) * 0.78);
    // Le tour de l'œil : la peau presque nue autour de l'amande est plus foncée, un peu plus large au-dessus (le pli de la paupière).
    const ox = x - CENTRE_OEIL[0], oy = y - CENTRE_OEIL[1], os = (ox * AE[0] + oy * AE[1]) / AMANDE.L, ot = ox * AF[0] + oy * AF[1];
    const oeil = Math.hypot(os * 0.9, ot / (ot > 0 ? AMANDE.haut * 1.25 : AMANDE.bas));
    if (z > 0.05) c = melange(c, [c[0] * 0.45, c[1] * 0.42, c[2] * 0.42], pasDouce(1.75, 1.05, oeil) * 0.55);
    // Les naseaux, la bouche : de petites ombres nettes.
    if (Math.hypot((X - 0.562) / 0.02, (Y + 0.062) / 0.03, (z - 0.047) / 0.017) < 1.15) c = [0.008, 0.006, 0.006];
    if (X > 0.43 && Y < -0.14) c = melange(c, [0.05, 0.04, 0.04], 0.5);
  }
  if (y > 2.02 && z > 0.03 && x > 1.06) c = melange(c, [c[0] * 0.5, c[1] * 0.48, c[2] * 0.48], 0.6);
  // Les creux des muscles restent sombres : on les lit sans dépendre de la lumière. Sur la tête, à peine : ses creux sont petits, ils feraient des taches.
  const surTete = T ? pasDouce(-0.1, 0.02, T[0]) : 0;
  const k = 0.68 + 0.32 * ao + surTete * 0.2 * (1 - ao);
  return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)];
}
// ---------------------------------------------------------------------------------------- crins, bride, selle, harnais : tout ce qui n'est pas de la peau
// Un nombre pseudo-aléatoire stable (0..1) pour une mèche et un usage donnés : le même cheval a toujours les mêmes crins.
const alea = (i, k) => { const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return n - Math.floor(n); };
// Des gris pour la teinte de chaque anneau d'une mèche : la couleur de la robe les multiplie (racine sombre, bout plus clair).
const degrade = (n, a, b, tonalite) => Array.from({ length: n }, (_, k) => { const g = tonalite * (a + (b - a) * (k / (n - 1))); return [g, g, g]; });
function crins(F, projeter, lod, court = false) {
  const grand = lod === 0;
  /* La crinière : des mèches effilées, chacune faite de crins fins qui partent côte à côte d'un bout de la crête et se rejoignent en pointe.
     Elles passent par-dessus la crête, tombent sur le côté gauche de l'encolure en s'y couchant et se recouvrent ; leurs pointes s'en écartent un peu.
     Dessous, une nappe de crins plus larges et plus sombres : de loin, c'est elle qu'on lit, une seule masse ; de près, les mèches. */
  const CRETE = [0.833, 0.553];   // le long de la crête, vers la nuque
  const longueur = (t, a) => (0.37 - 0.16 * t) * (0.76 + 0.48 * a) * (court ? 0.4 + 0.6 * pasDouce(0, 0.5, t) : 1);
  // Le chemin d'une mèche : de la crête (t : 0 au garrot, 1 à la nuque) à sa pointe, sur le côté s. o la décale le long de la crête,
  // à la racine plus qu'à la pointe (les crins d'une mèche se rejoignent) ; couche l'écarte de la peau (les mèches se posent les unes sur les autres).
  // Un point du dessus de la crête. On s'arrête un peu avant la nuque : plus loin, la projection accrochait l'intérieur des oreilles.
  const crete = (t, marge) => projeter(0.4 + t * 0.66, 1.65 + t * 0.35, 0, marge);
  const meche = (t, s, L, recul, o, couche) => {
    const h = crete(t, 0);
    const brut = [
      [0, 0.006, -s * 0.008, 0],
      [-0.008, -0.018, s * 0.06, 0.012],
      [-0.02 - recul * 0.3, -L * 0.32, s * 0.17, 0.013],
      [-0.03 - recul * 0.6, -L * 0.62, s * 0.2, 0.015],
      [-0.04 - recul * 0.85, -L * 0.86, s * 0.22, 0.021],
      [-0.045 - recul, -L, s * 0.24, 0.032],
    ];
    return brut.map(([dx, dy, z, m], k) => {
      const f = (1 - k / 5) ** 1.3 * o, x = h[0] + dx + CRETE[0] * f, y = h[1] + dy + CRETE[1] * f;
      return k === 0 ? [x, y, z] : projeter(x, y, z, m + couche * pasDouce(0, 2, k));
    });
  };
  // La nappe, contre l'encolure.
  const NB = grand ? 18 : 9;
  for (let i = 0; i < NB; i += 1) {
    const t = (i + 0.5) / NB, L = longueur(t, 0.35) * 0.8;
    const R = grand ? [0.016, 0.022, 0.025, 0.021, 0.012, 0.003] : [0.03, 0.04, 0.042, 0.034, 0.018, 0.004];
    const lisse = lisser(meche(t, 1, L, 0.04, 0, -0.005).map((p, k) => [...p, R[k]]), grand ? 3 : 2);
    F.tube("crin", lisse, { cotes: grand ? 4 : 3, ecr: 0.3, bouts: false, haut: [0, 0, 1], couleurs: degrade(lisse.length, 0.55, 0.78, 0.86 + 0.1 * alea(i, 13)) });
  }
  // La racine, le long de la crête : un bourrelet de crins d'où partent les mèches. Vue de l'autre côté, la crête reste nette.
  const racine = [];
  for (let k = 0; k <= 12; k += 1) {
    const t = k / 12, p = crete(t, 0.002);
    racine.push([p[0], p[1], 0.006, (grand ? 0.013 : 0.02) * (1 - 0.25 * t)]);
  }
  const lr = lisser(racine, grand ? 3 : 1);
  F.tube("crin", lr, { cotes: grand ? 6 : 4, ecr: 1.5, bouts: true, haut: [0, 0, 1], couleurs: degrade(lr.length, 0.7, 0.76, 0.9) });
  // Les mèches, du garrot à la nuque, toutes du même côté. Le désordre est dans les crins : un sur cinq s'écarte de sa mèche et file vers la voisine.
  const NM = grand ? 26 : 13, PAR = grand ? 4 : 2;
  const r0 = grand ? 0.0095 : 0.017, RM = [r0 * 0.8, r0, r0 * 1.05, r0 * 0.9, r0 * 0.55, 0.0012];
  for (let m = 0; m < NM; m += 1) {
    const t = Math.min(1, (m + 0.3 + 0.4 * alea(m, 1)) / NM);
    const L = longueur(t, alea(m, 2)), recul = 0.02 + 0.06 * alea(m, 3), ton = 0.82 + 0.3 * alea(m, 4);
    for (let j = 0; j < PAR; j += 1) {
      const q = m * 7 + j;
      const fou = alea(q, 9) < 0.2 ? (alea(q, 10) - 0.5) * 0.06 : 0;
      const o = (j - (PAR - 1) / 2) * (grand ? 0.017 : 0.032) + (alea(q, 5) - 0.5) * 0.008;
      const pts = meche(t, 1, L * (0.9 + 0.2 * alea(q, 6)), recul + (alea(q, 7) - 0.5) * 0.02 + fou, o, 0.003 * (j % 2) + 0.005 * (m % 2));
      const lisse = lisser(pts.map((p, k) => [...p, RM[k]]), grand ? 3 : 2);
      F.tube("crin", lisse, { cotes: grand ? 4 : 3, ecr: 0.5, bouts: false, haut: [0, 0, 1], couleurs: degrade(lisse.length, 0.74, 1.14, ton * (0.92 + 0.16 * alea(q, 8))) });
    }
  }
  // Le toupet : quatre mèches effilées qui partent d'entre les oreilles et retombent sur le front, un peu de côté, de longueurs inégales.
  // La racine est prise sur la nuque, au milieu : projetée de trop près des oreilles, une mèche y grimpait.
  const NT = grand ? 4 : 2, PT = grand ? 4 : 2;
  const nuque = projeter(...horsTete(-0.02, 0.07), 0, 0);
  for (let m = 0; m < NT; m += 1) {
    const zc = (m - (NT - 1) / 2) * (grand ? 0.016 : 0.026), L = [0.2, 0.25, 0.22, 0.16][m % 4], cote = 0.01 + 0.008 * m;
    for (let j = 0; j < PT; j += 1) {
      const o = (j - (PT - 1) / 2) * (grand ? 0.008 : 0.014) + (alea(m * 5 + j, 14) - 0.5) * 0.004;
      const Lj = L * (0.9 + 0.2 * alea(m * 5 + j, 15)), r = grand ? 0.0105 : 0.016;
      const ecart = (alea(m * 5 + j, 16) - 0.5) * 0.02;
      const brut = [[0.01, 0.05, (zc + o) * 0.95, 0.007, r], [Lj * 0.42, 0.04, (zc + o) * 0.8 + cote * 0.4, 0.01, r * 1.05], [Lj * 0.76, 0.04, (zc + o) * 0.75 + cote * 0.8 + ecart * 0.5, 0.012, r * 0.6], [Lj, 0.04, zc * 0.6 + cote + ecart, 0.018, 0.0012]];
      // Une touffe serrée à la racine, qui s'ouvre en descendant sur le front.
      const lisse = lisser([[nuque[0], nuque[1] + 0.004, (zc + o) * 0.6, r * 0.8], ...brut.map(([X, Y, z, mg, rr]) => [...projeter(...horsTete(X, Y), z, mg), rr])], grand ? 3 : 2);
      // À plat sur le front : larges de côté, minces vers le dehors.
      F.tube("crin", lisse, { cotes: grand ? 4 : 3, ecr: 0.5, bouts: false, haut: [TV[0], TV[1], 0], couleurs: degrade(lisse.length, 0.78, 1.12, 0.85 + 0.3 * alea(m * 5 + j, 9)) });
    }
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
/* La bride, dessinée dans le repère de la tête puis collée à la peau : la têtière derrière les oreilles, le montant qui descend sur la joue
   jusqu'au mors, le frontal devant les oreilles, la muserolle autour du nez, la sous-gorge derrière la ganache. */
function bride(F, projeter, lod, oeilleres = false) {
  const t = 0.0085, ep = 0.45;
  const sur = (pts, marge, r) => pts.map(([X, Y, z]) => [...projeter(...horsTete(X, Y), z, marge), r]);
  for (const s of [-1, 1]) {
    // La têtière et le montant.
    F.tube("cuir", lisser(sur([[-0.04, 0.012, 0.03 * s], [-0.012, -0.06, 0.095 * s], [0.06, -0.15, 0.1 * s], [0.2, -0.19, 0.095 * s], [0.36, -0.18, 0.08 * s], [MORS[0] - 0.012, MORS[1], MORS[2] * s]], 0.008, t), lod === 0 ? 3 : 1), { c: CUIR, cotes: 5, ecr: ep, bouts: false });
    // Le frontal et la muserolle, par moitié.
    F.tube("cuir", lisser(sur([[0.035, 0.035, 0], [0.025, 0.02, 0.065 * s], [0.0, -0.035, 0.098 * s]], 0.008, t), 2), { c: CUIR, cotes: 5, ecr: ep, bouts: false });
    F.tube("cuir", lisser(sur([[0.355, 0.03, 0], [0.365, -0.03, 0.08 * s], [0.375, -0.14, 0.078 * s], [0.37, -0.28, 0]], 0.008, t), 3), { c: CUIR, cotes: 5, ecr: ep, bouts: false });
    // La sous-gorge.
    F.tube("cuir", lisser(sur([[-0.035, -0.02, 0.09 * s], [-0.045, -0.16, 0.085 * s], [-0.02, -0.31, 0]], 0.006, t * 0.8), 2), { c: CUIR, cotes: 4, ecr: ep, bouts: false });
    // Le mors : un anneau, à la commissure des lèvres.
    const [bx, by, bz] = projeter(...horsTete(MORS[0], MORS[1]), MORS[2] * s, 0.012);
    F.dans(bx, by, bz, 0, 0, TETE.a + Math.PI / 2);
    F.tube("fer", lisser([[0, 0.022, 0, 0.0045], [0.022, 0, 0, 0.0045], [0, -0.022, 0, 0.0045], [-0.022, 0, 0, 0.0045], [0, 0.022, 0, 0.0045]], 2), { c: BOUCLE, cotes: 4, bouts: false });
    F.sors();
    /* Les œillères d'un cheval de trait : une plaque de cuir carrée aux coins ronds, tenue à 3 cm de la joue par le montant, centrée sur l'œil,
       le bord avant plus écarté que l'arrière (le cheval voit devant lui, pas sur les côtés). Un liseré clair et une rosette de laiton :
       c'est une pièce du harnais, pas une tache sombre sur la tête. Ronde et brune, collée à l'œil, elle se lisait comme un œil énorme. */
    if (oeilleres) {
      // Elle pend presque d'aplomb, à peine inclinée comme la tête : penchée avec le chanfrein, le carré se lisait comme un losange.
      const o = projeter(...horsTete(OEIL[0] - 0.008, OEIL[1] + 0.004), s * OEIL[2], 0.027), rz = TETE.a + 0.6;
      const lw = 0.1, lh = 0.088, ec = 0.009;
      // Le porte-œillère : une courroie qui monte du haut de la plaque au frontal, et la tient écartée.
      const h = [o[0] - Math.sin(rz) * lh * 0.45, o[1] + Math.cos(rz) * lh * 0.45, o[2]];
      const f = projeter(...horsTete(0.012, 0.0), s * 0.09, 0.008);
      F.tube("cuir", lisser([[...h, t * 0.7], [(h[0] + f[0]) / 2, (h[1] + f[1]) / 2, (h[2] + f[2]) / 2 + s * 0.006, t * 0.7], [...f, t * 0.7]], 2), { c: CUIR, cotes: 4, ecr: ep, bouts: false });
      F.dans(o[0], o[1], o[2], 0, 0, rz);
      F.dans(0, 0, 0, 0, -s * 0.26, 0);
      F.boite("cuir", lw, lh, ec, { c: "#23150d", ch: 0.004 });
      if (lod === 0) {
        // Le liseré, sur la face qui regarde dehors : un cadre aux coins ronds.
        const zf = s * (ec / 2 + 0.001), cadre = [];
        const rx = lw / 2 - 0.007, ry = lh / 2 - 0.007, rc = 0.014;
        for (let k = 0; k <= 32; k += 1) {
          const a = (k / 32) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a);
          // Un rectangle aux coins ronds : un cercle de rayon rc, poussé vers chaque coin.
          cadre.push([Math.sign(cx) * (rx - rc) + cx * rc, Math.sign(cy) * (ry - rc) + cy * rc, zf, 0.0028]);
        }
        F.tube("cuir", cadre, { c: "#7a5232", cotes: 4, ecr: 0.6, bouts: false });
        F.boule("laiton", 0.011, { z: s * (ec / 2), c: BOUCLE, sz: 0.4, segs: 6 });
      }
      F.sors();
      F.sors();
    }
  }
}
/* Les yeux : ni globe ni bouton posé sur la tête, mais une amande sombre logée dans l'orbite, qui affleure la peau.
   La lentille épouse la joue : ses bords sont juste sous la peau (le contour de l'œil est donc la coupe nette de la peau, sans couture),
   son milieu bombe de quelques millimètres, comme la cornée. Dessus, le liseré noir des paupières (la peau nue autour de l'œil d'un cheval),
   plus épais en haut, où la paupière fait un pli sous l'arcade ; un petit reflet vers l'avant. De loin, la lentille seule suffit. */
const CENTRE_OEIL = horsTete(OEIL[0], OEIL[1]);
function surAmande(projeter, side, s, t, marge) {
  const x = CENTRE_OEIL[0] + AE[0] * s * AMANDE.L + AF[0] * t, y = CENTRE_OEIL[1] + AE[1] * s * AMANDE.L + AF[1] * t;
  return projeter(x, y, side * OEIL[2], marge);
}
function yeux(F, projeter, lod) {
  const fin = lod === 0;
  // Le maillage grossier de la peau, de loin, s'écarte du volume de plus d'un centimètre : la lentille s'en écarte d'autant.
  const bord = fin ? -0.0015 : 0.003, bombe = fin ? 0.003 : 0.007;
  const ni = fin ? 13 : 5, nj = fin ? 7 : 3;
  const SOMBRE = [0.022, 0.013, 0.01], MILIEU = [0.05, 0.029, 0.018], FOND = [0.15, 0.085, 0.045];
  for (const side of [-1, 1]) {
    const grille = [];
    for (let i = 0; i < ni; i += 1) {
      const s = -0.97 + (1.94 * i) / (ni - 1), ligne = [];
      for (let j = 0; j < nj; j += 1) {
        // De ce côté-ci, on parcourt l'amande de haut en bas : la normale regarde dehors des deux côtés.
        const u = side > 0 ? 1 - (2 * j) / (nj - 1) : -1 + (2 * j) / (nj - 1);
        const t = u >= 0 ? u * bordHaut(s) : u * bordBas(s);
        ligne.push(surAmande(projeter, side, s, t, bord + (bombe - bord) * (1 - s * s) * (1 - u * u)));
      }
      grille.push(ligne);
    }
    // Sombre sous la paupière du haut, un fond brun chaud vers le bas : l'iris qu'on devine dans l'œil d'un cheval.
    F.nappe("oeil", grille, {
      couleur: (i, j) => {
        const u = side > 0 ? 1 - (2 * j) / (nj - 1) : -1 + (2 * j) / (nj - 1);
        return u > 0 ? melange(MILIEU, SOMBRE, u) : melange(MILIEU, FOND, -u * 0.8);
      },
    });
    if (!fin) continue;
    // Les paupières : un liseré noir, plus épais en haut, qui finit en pointe aux deux coins.
    for (const [haut, r0] of [[true, 0.0034], [false, 0.0021]]) {
      const pts = [];
      for (let k = 0; k <= 16; k += 1) {
        const s = -1.04 + (2.08 * k) / 16, sc = Math.max(-1, Math.min(1, s));
        const t = haut ? bordHaut(sc) + 0.0012 : -bordBas(sc) - 0.0008;
        pts.push([...surAmande(projeter, side, s, t, 0.0012), r0 * (0.3 + 0.7 * Math.sin(((k / 16) * Math.PI)) ** 0.6)]);
      }
      F.tube("oeil", pts, { c: "#120a07", cotes: 5, ecr: 0.55, bouts: false });
    }
    // Le reflet : une petite tache claire, en haut vers l'avant.
    const r = surAmande(projeter, side, 0.3, bordHaut(0.3) * 0.42, bombe + 0.0006);
    F.boule("oeil", 0.0031, { x: r[0], y: r[1], z: r[2], c: "#e6ddcc", sx: 1.3, sy: 0.8, sz: 0.3, segs: 4 });
  }
}
// Les rênes : du mors au pommeau, ou jusqu'au garrot.
const BOUCHE = horsTete(MORS[0], MORS[1]);
function renes(F, lod, vers) {
  for (const s of [-1, 1]) {
    F.tube("cuir", lisser([[BOUCHE[0], BOUCHE[1], s * 0.082, 0.007], [1.15, 1.6, s * 0.16, 0.007], [0.9, 1.62, s * 0.18, 0.007], [0.62, 1.6, s * 0.2, 0.007], vers(s)], lod === 0 ? 4 : 2), { c: CUIR, cotes: 4, ecr: 0.5, bouts: false });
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
/* Le collier de trait : un anneau ovale rembourré, serré autour de la base de l'encolure et posé sur les épaules — le haut juste devant le garrot,
   le bas sur la pointe du poitrail, à peine plus large que l'encolure. Devant, le boudin de cuir sombre, rond ; derrière, le corps du collier,
   plus clair et plat, qui appuie sur les épaules. Les attelles le suivent sur les côtés, de leur pointe au-dessus de l'encolure jusqu'au bas ;
   les traits s'y accrochent à la hauteur de la pointe de l'épaule.
   Il est dessiné dans son plan, couché comme l'épaule ; un point qui entrerait dans la peau en est repoussé (dehors).
   Renvoie le crochet d'attelage de chaque côté, où s'accrochent les traits. */
const COL = { x: 0.664, y: 1.405, pente: 0.72, demiH: 0.29, demiL: 0.172, r: 0.046 };
// Un cuir fauve et gras : le boudin brille sur sa face avant, s'assombrit dessous ; le corps, derrière, est d'un brun plus sourd.
const COLLIER = "#462c19", COLLIER_REFLET = "#a8784b", COLLIER_OMBRE = "#2a190d", COLLIER2 = "#5a3920", ATTELLE = "#8a6038";
function collier(F, dehors, lod) {
  const grand = lod === 0;
  const W = [-Math.sin(COL.pente), Math.cos(COL.pente)], Nf = [W[1], -W[0]];
  // Un point du collier : phi fait le tour (0 en haut, sur l'encolure ; PI en bas, sur le poitrail), en œuf étroit en haut.
  // ecart l'éloigne du milieu du boudin dans son plan, avance le pousse vers la tête.
  const P = (phi, ecart = 0, avance = 0, s = 1) => {
    // Le bas est rond et plein (il pose sur le poitrail), le haut serré sur la crête.
    const v = Math.cos(phi), w = Math.sin(phi), ww = v < 0 ? Math.sign(w) * Math.abs(w) ** (1 - 0.45 * v * v) : w;
    const h = COL.demiH * v, l = (COL.demiL - 0.05 * v) * ww;
    // La direction qui s'éloigne du milieu de l'anneau, dans son plan.
    const nh = h / COL.demiH ** 2, nl = l / (COL.demiL ** 2), nn = Math.hypot(nh, nl) || 1;
    const hh = h + (nh / nn) * ecart, ll = l + (nl / nn) * ecart;
    return [COL.x + W[0] * hh + Nf[0] * avance, COL.y + W[1] * hh + Nf[1] * avance, s * ll];
  };
  const N = grand ? 40 : 18;
  // Le boudin : on le pousse hors de la peau là où l'encolure le toucherait ; on garde ces poussées pour tout le reste.
  const pousse = [];
  const boudin = [];
  for (let i = 0; i <= N; i += 1) {
    // Plus mince sur l'encolure, plus plein en bas, où il porte l'effort.
    const phi = (i / N) * Math.PI * 2, r = COL.r * (1 - 0.12 * Math.cos(phi));
    const p = P(phi), q = dehors(p[0], p[1], p[2], r + 0.004);
    pousse.push([q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
    boudin.push([...q, r]);
  }
  const suit = (phi, ecart, avance, s = 1) => {
    const k = ((((phi / (Math.PI * 2)) % 1) + 1) % 1) * N, i = Math.floor(k), f = k - i, a = pousse[i], b = pousse[Math.min(N, i + 1)];
    const p = P(phi, ecart, avance, s);
    return [p[0] + a[0] + (b[0] - a[0]) * f, p[1] + a[1] + (b[1] - a[1]) * f, p[2] + s * (a[2] + (b[2] - a[2]) * f)];
  };
  const lot = F.lot("cuir"), v0 = lot.p.length / 3;
  F.tube("cuir", lisser(boudin, grand ? 2 : 1), { c: COLLIER, cotes: grand ? 10 : 6, bouts: false });
  // Le reflet, peint sur le boudin : une bande claire là où il regarde vers l'avant et un peu vers le haut et le dehors ; le dessous reste dans l'ombre.
  // Il se lit ainsi comme un objet rembourré, rond, et non comme une tache sombre autour du poitrail.
  {
    const base = rgbDe(COLLIER), clair = rgbDe(COLLIER_REFLET), sombre = rgbDe(COLLIER_OMBRE);
    const R = [Nf[0] * 0.78 + W[0] * 0.25, Nf[1] * 0.78 + W[1] * 0.25], Rl = Math.hypot(R[0], R[1], 0.45);
    for (let v = v0; v < lot.p.length / 3; v += 1) {
      const nx = lot.n[v * 3], ny = lot.n[v * 3 + 1], nz = lot.n[v * 3 + 2];
      const d = (nx * R[0] + ny * R[1] + Math.abs(nz) * 0.45) / Rl;
      let c = melange(base, clair, pasDouce(0.62, 0.97, d));
      c = melange(c, sombre, pasDouce(-0.1, -0.6, d) * 0.8);
      lot.c[v * 3] = c[0]; lot.c[v * 3 + 1] = c[1]; lot.c[v * 3 + 2] = c[2];
    }
  }
  // Le corps du collier : une bande plate et plus claire, derrière le boudin, contre les épaules.
  const corps = [];
  for (let i = 0; i <= N; i += 1) {
    const phi = (i / N) * Math.PI * 2;
    corps.push([...suit(phi, -0.004, -0.056), 0.054]);
  }
  F.tube("cuir", lisser(corps, grand ? 2 : 1), { c: COLLIER2, cotes: grand ? 8 : 5, ecr: 0.5, haut: [Nf[0], Nf[1], 0], bouts: false });
  const crochets = [];
  for (const s of [-1, 1]) {
    // L'attelle : une barre qui court dans la gorge entre le boudin et le corps, du haut jusqu'aux deux tiers du bas.
    const a0 = 0.2, a1 = 2.62, n = grand ? 18 : 8;
    const barre = [];
    // Elle dépasse au-dessus de l'encolure, et finit par une boule de laiton.
    const t0 = suit(a0, COL.r * 0.9, -0.02, s);
    barre.push([t0[0] + W[0] * 0.075, t0[1] + W[1] * 0.075, t0[2] - s * 0.012, 0.011]);
    for (let i = 0; i <= n; i += 1) {
      const phi = a0 + ((a1 - a0) * i) / n;
      barre.push([...suit(phi, COL.r * 0.92, -0.022, s), 0.0135]);
    }
    F.tube("fer", lisser(barre, grand ? 2 : 1), { c: ATTELLE, cotes: 5, ecr: 0.75, bouts: true });
    F.boule("laiton", 0.018, { x: barre[0][0] + W[0] * 0.012, y: barre[0][1] + W[1] * 0.012, z: barre[0][2], c: LAITON, segs: grand ? 6 : 4 });
    // Le terret des guides, sur l'attelle, un peu sous la boule.
    if (grand) anneauLaiton(F, t0[0] + W[0] * 0.02, t0[1] + W[1] * 0.02 + 0.005, t0[2] + s * 0.012, 0.019, 0.005, Math.PI / 2);
    // Le crochet de trait, à la hauteur de la pointe de l'épaule : une plaque, un anneau.
    let phiT = Math.PI / 2;
    for (let k = 0; k < 30; k += 1) { const q = suit(phiT, 0, 0, s); phiT += (q[1] - 1.235) * 0.8; }
    const cr = suit(phiT, COL.r + 0.012, -0.02, s);
    F.boite("laiton", 0.05, 0.03, 0.01, { x: cr[0], y: cr[1], z: cr[2], c: LAITON, ch: 0.003, rz: COL.pente, ry: s * 0.25 });
    anneauLaiton(F, cr[0] - 0.02, cr[1] - 0.004, cr[2] + s * 0.012, 0.016, 0.005, s * 0.25 + Math.PI / 2, grand ? 5 : 4);
    crochets.push([cr[0] - 0.034, cr[1] - 0.006, cr[2] + s * 0.014]);
  }
  // La courroie du dessus, d'une attelle à l'autre par-dessus l'encolure ; la courroie du dessous, sous le collier.
  const dessus = [], dessous = [];
  for (let i = -4; i <= 4; i += 1) dessus.push([...suit(i * 0.05, COL.r + 0.006, -0.02), 0.011]);
  for (let i = -4; i <= 4; i += 1) dessous.push([...suit(Math.PI + i * 0.11, COL.r + 0.004, -0.02), 0.01]);
  F.tube("cuir", lisser(dessus, 2), { c: HARNAIS2, cotes: 5, ecr: 0.5, bouts: false });
  F.tube("cuir", lisser(dessous, 2), { c: HARNAIS, cotes: 5, ecr: 0.5, bouts: false });
  return crochets;
}
// Un chemin collé à la peau : on le densifie d'abord, puis chaque point est ramené sur la peau (sinon la sangle traverse les rondeurs en ligne droite).
function collee(projeter, pts, marge, rayon, n = 5) {
  return lisser(pts.map(([x, y, z]) => [x, y, z, rayon]), n).map(([x, y, z, r]) => [...projeter(x, y, z, marge), r]);
}
/* Le harnais d'un cheval attelé : le collier, la sellette sur le dos avec ses terrets, la sous-ventrière, l'avaloire, les traits. Renvoie le terret où passent les guides. */
function harnais(F, projeter, dehors, lod) {
  const crochets = collier(F, dehors, lod);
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
    // Ils frôlent l'épaule et le coude : là où ils y entreraient, on les en écarte.
    const c = crochets[i];
    const trait = lisser([[...c, 0.0145], [0.44, 1.17, s * 0.285, 0.0155], [0.28, 1.1, s * 0.305, 0.0155], [0.1, 1.06, s * 0.315, 0.0155], [-0.9, 0.95, s * 0.32, 0.0135], [-1.45, 0.9, s * 0.3, 0.0125]], 3);
    F.tube("cuir", trait.map(([x, y, z, r], k) => (k && x > -0.6 ? [...dehors(x, y, z, r + 0.008), r] : [x, y, z, r])), { c: HARNAIS, cotes: 5, ecr: 0.72, bouts: false });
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
const cleDe = (lod, tenue, numCouv) => `${lod}-${tenue}-${tenue === "selle" ? numCouv % COUVERTURES.length : 0}`;
// Un modèle à partir de ses tableaux (fabriqué ici, lu dans la mémoire du navigateur, ou reçu de l'atelier).
function versModele(lod, cle, d) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(d.pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(d.nor, 3));
  geo.setAttribute("skinIndex", new THREE.BufferAttribute(d.iOs, 4));
  geo.setAttribute("skinWeight", new THREE.BufferAttribute(d.pOs, 4));
  geo.setIndex(new THREE.BufferAttribute(d.idx, 1));
  const m = { geo, n0: d.n0, total: d.total, teinte: d.teinte, zones: d.zones, ao: d.ao, lod, couleurs: new Map() };
  cacheModeles.set(cle, m);
  return m;
}
// Les cinq couvertures ne changent que des couleurs : la selle de la première, recolorée (avant, chacune était refaite, 0,7 s de plus).
function recolorer(base, cle, k) {
  const de = Object.values(COUVERTURES[0]).map(rgbDe), vers = Object.values(COUVERTURES[k]).map(rgbDe);
  const zones = base.zones.slice();
  for (let v = base.n0; v < base.total; v += 1) {
    if (base.teinte[v] !== 2) continue;
    for (let q = 0; q < 3; q += 1) {
      if (Math.abs(zones[v * 3] - de[q][0]) < 1e-4 && Math.abs(zones[v * 3 + 1] - de[q][1]) < 1e-4 && Math.abs(zones[v * 3 + 2] - de[q][2]) < 1e-4) { zones.set(vers[q], v * 3); break; }
    }
  }
  const m = { ...base, zones, couleurs: new Map() };
  cacheModeles.set(cle, m);
  return m;
}
function modele(lod, tenue, numCouv) {
  const cle = cleDe(lod, tenue, numCouv);
  if (cacheModeles.has(cle)) return cacheModeles.get(cle);
  if (tenue === "selle" && numCouv % COUVERTURES.length) return recolorer(modele(lod, "selle", 0), cle, numCouv % COUVERTURES.length);
  // Déjà fabriqué : lors d'une visite précédente (memoire.js), ou à l'instant par l'atelier.
  const deja = lire("chevaux", cle) || recus.get(cle);
  if (deja) return versModele(lod, cle, deja);
  const brut = fabriquerModele(lod, tenue, numCouv);
  garder("chevaux", cle, brut);
  return versModele(lod, cle, brut);
}

/* L'atelier des chevaux (atelier.js, un Web Worker) : leurs modèles se fabriquent dans un fil à part, pendant que la page fait le reste ;
   ils n'arrêtent plus rien (c'était le plus long : 9 s la première fois). Les modèles simples d'abord (on en a besoin pour poser les chevaux),
   les fins ensuite : en attendant, un cheval montre son modèle simple, même de près. Sans atelier possible, on fabrique ici, comme avant. */
const recus = new Map();
const attentes = new Set();
let atelier = null;
const disponible = (lod, tenue, numCouv) => {
  const cle = cleDe(lod, tenue, tenue === "selle" ? 0 : numCouv);
  return !atelier || cacheModeles.has(cle) || recus.has(cle) || Boolean(lire("chevaux", cle));
};
const LES_MODELES = (finSeul) => (finSeul ? [1] : [1, 0]).flatMap((lod) => ["nue", "attele", "selle"].map((tenue) => ({ lod, tenue, couv: 0 })));
export function lancerAtelierChevaux(qualite = {}) {
  const finSeul = qualite.ombre && qualite.ombre < 2048;
  const liste = LES_MODELES(finSeul).map((q) => ({ ...q, cle: cleDe(q.lod, q.tenue, q.couv), peau: !peauDe(q.lod) })).filter((q) => q.peau || (!cacheModeles.has(q.cle) && !lire("chevaux", q.cle)));
  if (!liste.length || typeof Worker === "undefined") return;
  try {
    atelier = new Worker(new URL("./atelier.js", import.meta.url), { type: "module" });
  } catch { atelier = null; return; }
  atelier.onmessage = (e) => {
    const { cle, r, peau, couleurs, fini } = e.data || {};
    // Tout est arrivé : on le garde pour la prochaine visite.
    if (fini) { setTimeout(ecrireMemoire, 400); return; }
    if (peau !== undefined && couleurs) { peaux.set(peau, couleurs); garder("chevaux", `peau${peau}`, couleurs); return; }
    if (!cle || !r) return;
    recus.set(cle, r);
    garder("chevaux", cle, r);
    for (const a of [...attentes]) if (a.verifier()) attentes.delete(a);
  };
  // L'atelier en panne (un module qui ne se charge pas) : on fabriquera ici ce qui manque.
  atelier.onerror = () => { atelier = null; for (const a of [...attentes]) { a.ok(); attentes.delete(a); } };
  atelier.postMessage(liste);
}
/* Attendre que les modèles d'un niveau soient là (sans rien bloquer : la page continue de tourner). */
export function attendreChevaux(lod, qualite = {}) {
  const finSeul = qualite.ombre && qualite.ombre < 2048;
  const voulus = LES_MODELES(finSeul).filter((q) => q.lod === lod);
  return new Promise((ok) => {
    const a = { ok, verifier: () => { if (voulus.every((q) => disponible(q.lod, q.tenue, q.couv))) { ok(); return true; } return false; } };
    if (!a.verifier()) attentes.add(a);
  });
}

export function fabriquerModele(lod, tenue, numCouv) {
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
    /* Sur la tête, la lumière lit les normales d'un volume simple, comme le font les dessinateurs : un fuseau à section ovale, plus haut que large,
       qui va de la ganache au bout du nez. Les creux sous l'œil, au bord de l'orbite et de la joue, regardaient vers le bas et l'arrière ;
       le toon y coupait l'ombre en taches nettes. La forme ne change pas, seulement son éclairage : le côté de la tête est éclairé d'un seul tenant,
       et seul le dessous de la ganache passe à l'ombre. Le bout du nez, le dessous et les oreilles gardent leurs normales. */
    for (let i = 0; i < n; i += 1) {
      const x = peau.pos[i * 3], y = peau.pos[i * 3 + 1], z = peau.pos[i * 3 + 2];
      if (x < 0.8 || y < 1.2) continue;
      const [X, Y] = enTete(x, y);
      const dy = Y - (-0.17 + (X - 0.15) * 0.25), ay = 0.19 - (X - 0.15) * 0.3, az = 0.12 - (X - 0.15) * 0.15;
      const w = 0.85 * pasDouce(0.0, 0.1, X) * (1 - pasDouce(0.38, 0.47, X)) * pasDouce(-0.2, -0.1, dy / ay * 0.19) * (1 - pasDouce(1.985, 2.03, y));
      if (w <= 0) continue;
      const pY = dy / (ay * ay), pz = z / (az * az), pl = Math.hypot(pY, pz) || 1;
      const px = (pY / pl) * TV[0], py = (pY / pl) * TV[1], qz = pz / pl;
      const nx = peau.nor[i * 3] * (1 - w) + px * w, ny = peau.nor[i * 3 + 1] * (1 - w) + py * w, nz = peau.nor[i * 3 + 2] * (1 - w) + qz * w;
      const nn = Math.hypot(nx, ny, nz) || 1;
      peau.nor[i * 3] = nx / nn; peau.nor[i * 3 + 1] = ny / nn; peau.nor[i * 3 + 2] = nz / nn;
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
  // Écarter de la peau ce qui y entrerait, sans rien changer à ce qui est déjà dehors.
  const dehors = (x, y, z, marge) => (toutCheval(x, y, z) < marge ? projeter(x, y, z, marge) : [x, y, z]);
  const F = new Fabrique();
  // Sous le collier, la crinière reste courte : elle ne passe pas à travers.
  crins(F, projeter, lod, tenue === "attele");
  bride(F, projeter, lod, tenue === "attele");
  if (tenue === "selle") {
    selle(F, projeter, lod, COUVERTURES[numCouv % COUVERTURES.length]);
    renes(F, lod, (s) => [0.27, 1.76, s * 0.03, 0.007]);
  } else if (tenue === "attele") {
    const [tx, ty] = harnais(F, projeter, dehors, lod);
    renes(F, lod, (s) => [tx, ty, s * 0.052, 0.007]);
    F.tube("cuir", lisser([[tx, ty, 0.052, 0.007], [-0.3, ty + 0.14, 0.14, 0.007], [-0.9, ty + 0.08, 0.2, 0.007], [-1.5, ty, 0.16, 0.007]], 2), { c: CUIR, cotes: 4, ecr: 0.5, bouts: false });
  } else {
    renes(F, lod, (s) => [0.92 - s * 0, 1.42, s * 0.2, 0.007]);
  }
  // Les yeux, logés dans l'orbite : voir yeux().
  yeux(F, projeter, lod);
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
  const idx = total > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
  return { pos, nor, iOs, pOs, idx, n0, total, teinte, zones, ao: peau.ao };
}
/* La couleur de la peau ne dépend que de la robe et du niveau (la peau est la même sous tous les harnais) : l'atelier la calcule pour toutes
   les robes (couleursDeLaPeau) et on la garde pour la prochaine visite ; ici, il ne reste que les crins et le harnais. */
export function couleursDeLaPeau(d, lod) {
  const res = {};
  for (const r of ROBES) {
    const col = new Float32Array(d.n0 * 3);
    for (let v = 0; v < d.n0; v += 1) col.set(couleurPeau(r, d.pos[v * 3], d.pos[v * 3 + 1], d.pos[v * 3 + 2], d.ao[v], lod === 0 ? 1 : 2.4), v * 3);
    res[r.nom] = col;
  }
  return res;
}
const peaux = new Map();
const peauDe = (lod) => peaux.get(lod) || lire("chevaux", `peau${lod}`);
function habiller(m, r) {
  if (m.couleurs.has(r.nom)) return m.couleurs.get(r.nom);
  const pos = m.geo.attributes.position.array;
  const col = new Float32Array(m.total * 3);
  const faite = peauDe(m.lod)?.[r.nom];
  const v0 = faite && faite.length === m.n0 * 3 ? (col.set(faite), m.n0) : 0;
  for (let v = v0; v < m.total; v += 1) {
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
  // Les chevaux qui attendent leur modèle fin (il vient de l'atelier) : on le leur accroche dès qu'il est là, deux par image.
  const enAttente = [];
  const maillage = (m, robe, squelette, g, frere = null) => {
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
    // Un modèle qui ne sert qu'à porter l'ombre (voir vivre) ne dessine rien dans l'image, et tout dans les cartes d'ombre.
    s.onBeforeShadow = (r, o, cam, camO, gg) => { gg.userData.compte = gg.drawRange.count; gg.drawRange.count = Infinity; };
    s.onAfterShadow = (r, o, cam, camO, gg) => { gg.drawRange.count = gg.userData.compte; };
    g.add(s);
    /* Le modèle fin arrivé après coup se lie au squelette comme le simple l'a été : sans quoi three recalcule les os à partir de la pose du moment
       (le cheval déjà posé dans la ville), et le simple, qui partage ces os, part ailleurs (son ombre, et lui-même quand on s'éloigne). */
    if (frere) s.bind(squelette, frere.bindMatrix);
    else s.bind(squelette);
    return s;
  };
  const affiner = () => {
    let n = 0;
    for (let i = enAttente.length - 1; i >= 0 && n < 2; i -= 1) {
      const a = enAttente[i];
      if (!disponible(0, a.tenue, a.couv)) continue;
      const fin = maillage(modele(0, a.tenue, a.couv), a.robe, a.squelette, a.g, a.lod[0]);
      fin.visible = false;
      a.lod.unshift(fin);
      enAttente.splice(i, 1);
      n += 1;
    }
  };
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
      // Le modèle fin pas encore arrivé de l'atelier : ce cheval attend avec le simple.
      if (l === 0 && !disponible(0, tenue, o.couv ?? 0)) { enAttente.push({ tenue, couv: o.couv ?? 0, robe, squelette, g, lod }); continue; }
      lod.push(maillage(modele(l, tenue, o.couv ?? 0), robe, squelette, g));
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
        // Le modèle fin (160 000 triangles) seulement tout près : à 28 m, un cheval tient déjà moins de 80 pixels de haut.
        /* L'ombre, elle, vient toujours du modèle simple : dans une carte d'ombre on ne distingue pas les 160 000 triangles des 6 000, et un cheval fin
           en coûtait autant que tout le reste de la carte la plus fine. Tout près, le simple reste donc là, mais ne dessine rien dans l'image. */
        if (lod.length === 2) {
          const fin = d < 28;
          lod[0].visible = fin;
          lod[0].castShadow = false;
          lod[1].geometry.drawRange.count = fin ? 0 : Infinity;
        }
        g.visible = d < 1400;
        if (d > pres && c.vitesse < 0.01) return;
        animer(c, A, dt, t, cx, cz);
      },
    };
    tous.push(c);
    return c;
  };
  return { faire, tous, groupe: racineS, affiner, get enAttente() { return enAttente.length; } };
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
  // Monté (monture.js), il va bien plus vite qu'un cheval qu'on mène : la foulée s'allonge, plutôt que de mouliner.
  const D = trotte ? 2.05 * Math.max(1, v / 4.6) : 1.16 + Math.min(0.14, v * 0.08);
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
  // Au repos, de loin en loin, il piaffe (un antérieur se lève et frappe le sol, deux ou trois fois) ou secoue la tête contre les mouches.
  c.tPiaffe = (c.tPiaffe ?? 6 + Math.random() * 30) - dt;
  if (c.tPiaffe <= 0) {
    c.tPiaffe = 12 + Math.random() * 30;
    if (auRepos && c.repos > 0.8) { if (Math.random() < 0.55) { c.piaffe = 1; c.piedP = Math.random() < 0.5 ? "G" : "D"; c.coups = 2 + Math.floor(Math.random() * 2); } else c.secoue = 1; }
  }
  if (!auRepos) c.piaffe = c.secoue = 0;
  c.piaffe = Math.max(0, (c.piaffe ?? 0) - dt / (0.42 * (c.coups ?? 2)));
  c.secoue = Math.max(0, (c.secoue ?? 0) - dt * 1.1);
  const coup = c.piaffe > 0 ? Math.max(0, Math.sin((1 - c.piaffe) * (c.coups ?? 2) * Math.PI)) : 0;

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
    // Quand il broute, il avance un antérieur, pour descendre le nez jusqu'à l'herbe.
    if (av && (lac === "G") === (c.reposPied === 1)) fx += c.baisse * c.repos * 0.13;
    // Il piaffe : le sabot monte, le genou plie, et il retombe un peu en avant.
    if (av && coup && lac === c.piedP) { fy += 0.11 * coup; fx += 0.05 * coup; flex -= 0.7 * coup; }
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
  // (Sauf celui qu'il porte : monture.js, parQui.)
  if (dPerso < 5 && dPerso > 0.5 && auRepos && !c.parQui) {
    const ang = Math.atan2(-(cz - c.z), cx - c.x) - c.cap;
    vise = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(ang), Math.cos(ang))));
  }
  c.regard += (vise - c.regard) * Math.min(1, dt * 2);
  const hoche = amp * Math.sin(u * 2 + 0.6) * (trotte ? 0.02 : 0.045);
  const tenu = c.tenueCou ?? 0;
  const bouge = auRepos ? Math.sin(t * 0.37 + c.seed) * 0.012 : 0;
  // Pour brouter, l'encolure plonge depuis sa base et la tête se met d'aplomb, le nez vers l'herbe.
  // Il secoue la tête : l'encolure se relève un peu, la tête tourne vite d'un côté et de l'autre.
  const secoue = c.secoue * Math.sin(t * 21), leve = Math.sin(Math.PI * c.secoue) * 0.12;
  A("cou0").rotation.set(secoue * 0.05, c.regard * 0.35 + secoue * 0.06, -c.baisse * 0.85 - hoche * 0.6 + bouge - tenu * 0.1 + leve);
  A("cou1").rotation.set(secoue * 0.06, c.regard * 0.4 + secoue * 0.08, -c.baisse * 0.5 - hoche * 0.4 + bouge - tenu * 0.2);
  A("tete").rotation.set(Math.sin(t * 0.5 + c.seed) * 0.018 * c.repos + secoue * 0.22, c.regard * 0.35 + secoue * 0.1, c.baisse * 0.5 + hoche * 0.7 + tenu * 0.28 + (c.baisse > 0.6 ? Math.sin(t * 6 + c.seed) * 0.02 : 0));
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
