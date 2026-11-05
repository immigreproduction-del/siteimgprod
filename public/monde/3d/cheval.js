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
  return d;
};
const encolure = (x, y, z) => {
  let d = fu(x, y, z, 0.58, 1.3, 0, 1.06, 1.8, 0, 0.255, 0.118, 1.5);
  d = fond(d, fu(x, y, z, 0.45, 1.48, 0, 1.05, 1.95, 0, 0.075, 0.05, 2.2), 0.06);       // le bord supérieur
  d = fond(d, fu(x, y, z, 0.72, 1.14, 0, 1.03, 1.68, 0, 0.09, 0.05, 1.8), 0.07);        // la gorge
  return d;
};
const tete = (x, y, z) => {
  let d = ov(x, y, z, 1.145, 1.87, 0, 0.15, 0.122, 0.102);                      // le crâne
  d = fond(d, ov(x, y, z, 1.13, 1.76, 0, 0.125, 0.12, 0.078), 0.05);            // la ganache, plate
  d = fond(d, fu(x, y, z, 1.17, 1.88, 0, 1.51, 1.53, 0, 0.083, 0.056, 1.22), 0.05);     // le chanfrein
  d = fond(d, fu(x, y, z, 1.18, 1.73, 0, 1.46, 1.48, 0, 0.05, 0.046, 1.5), 0.05);       // le dessous de la mâchoire
  d = fond(d, ov(x, y, z, 1.53, 1.495, 0, 0.078, 0.08, 0.068), 0.035);          // le bout du nez
  d = fond(d, ov(x, y, z, 1.53, 1.435, 0, 0.058, 0.032, 0.05), 0.016);          // les lèvres
  d = fond(d, ov(x, y, z, 1.195, 1.88, 0.092, 0.042, 0.03, 0.024), 0.03);       // l'arcade
  d = fond(d, ov(x, y, z, 1.56, 1.505, 0.046, 0.024, 0.026, 0.016), 0.012);     // les naseaux
  d = creuse(d, ov(x, y, z, 1.581, 1.505, 0.05, 0.012, 0.016, 0.009), 0.01);
  // Les oreilles.
  d = fond(d, fu(x, y, z, 1.075, 1.98, 0.058, 1.04, 2.17, 0.066, 0.032, 0.004, 1.2), 0.016);
  return d;
};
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
  // gris pommelé : les taches rondes, plus clair vers le ventre.
  { nom: "gris", corps: [0.42, 0.42, 0.42], ventre: 1.35, crins: [0.62, 0.6, 0.56], bas: [0.13, 0.12, 0.12], pattes: 0.4, liste: 0, balzanes: [0, 0, 0, 0], pommele: 1 },
  // noir, une balzane.
  { nom: "noir", corps: [0.035, 0.028, 0.026], ventre: 1.6, crins: [0.018, 0.015, 0.014], bas: [0.03, 0.025, 0.024], pattes: 0, liste: 0.4, balzanes: [0, 1, 0, 0] },
  // pie : le cheval de l'Ouest, à grandes plaques.
  { nom: "pie", corps: [0.24, 0.1, 0.035], ventre: 1.15, crins: [0.5, 0.42, 0.3], bas: [0.7, 0.66, 0.58], pattes: 0, liste: 1, balzanes: [1, 1, 1, 1], plaques: 1 },
  // palomino : l'or, les crins presque blancs.
  { nom: "palomino", corps: [0.62, 0.36, 0.1], ventre: 1.15, crins: [0.8, 0.74, 0.58], bas: [0.58, 0.34, 0.1], pattes: 0, liste: 1, balzanes: [0, 0, 1, 0] },
  // rouan : la couleur et le blanc mêlés.
  { nom: "rouan", corps: [0.34, 0.2, 0.15], ventre: 1.2, crins: [0.06, 0.04, 0.03], bas: [0.05, 0.035, 0.03], pattes: 0.44, liste: 0, balzanes: [0, 0, 0, 0], pommele: 0.4 },
];
const melange = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const BLANC = [0.78, 0.74, 0.66];
const pasDouce = (a, b, t) => { const k = Math.max(0, Math.min(1, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
function couleurPeau(r, x, y, zz, ao) {
  const z = Math.abs(zz);
  const coteG = zz >= 0;
  // Le ton de base, plus soutenu sur le dos, plus clair sous le ventre et à l'intérieur des membres.
  const ventre = pasDouce(1.0, 0.8, y) * (x > -0.45 && x < 0.6 ? 1 : 0.25);
  let c = melange(r.corps, [r.corps[0] * r.ventre, r.corps[1] * r.ventre, r.corps[2] * r.ventre], ventre + pasDouce(0.1, 0, z) * 0.35);
  const dos = pasDouce(1.28, 1.55, y) * (x < 0.5 ? 1 : 0);
  c = melange(c, [c[0] * 0.78, c[1] * 0.76, c[2] * 0.74], dos);
  if (r.raie) c = melange(c, r.crins, pasDouce(0.035, 0.012, z) * pasDouce(1.34, 1.4, y) * (x < 0.5 ? 1 : 0));
  if (r.pommele) {
    const n = dents(x, y, zz, 26) * 0.5 + dents(x + 1, y, zz, 47) * 0.5;
    const claire = pasDouce(0.02, 0.3, n) * pasDouce(0.72, 1.1, y) * r.pommele;
    c = melange(c, [c[0] * 1.8 + 0.1, c[1] * 1.8 + 0.1, c[2] * 1.8 + 0.09], claire);
  }
  if (r.plaques) {
    const n = Math.sin(x * 3.1 + 0.7 + Math.sin(y * 4.3) * 0.9) + Math.sin(y * 3.7 + 2.3 + Math.sin(x * 2.7) * 1.2) * 0.8 + (coteG ? 0.2 : -0.1) + dents(x, y, zz, 12) * 0.22;
    c = melange(c, BLANC, pasDouce(0.05, 0.12, n));
  }
  // Les bouts : les bas des jambes.
  const jambeAv = x > 0.28, jambeAr = x < -0.3;
  if ((jambeAv || jambeAr) && r.pattes > 0) c = melange(c, r.bas, pasDouce(r.pattes + (jambeAr ? 0.14 : 0.06), r.pattes - 0.05, y));
  else if (jambeAv || jambeAr) c = melange(c, r.bas, pasDouce(0.42, 0.3, y));
  // Les balzanes.
  const b = r.balzanes[(x > 0 ? 0 : 2) + (coteG ? 0 : 1)];
  if (b) c = melange(c, BLANC, pasDouce(0.33 + Math.sin(x * 40) * 0.02, 0.27, y));
  // Le sabot.
  const auSabot = y < 0.095 && (jambeAv || jambeAr);
  if (auSabot) c = b ? [0.28, 0.2, 0.12] : [0.05, 0.04, 0.035];
  // La tête : la liste, le bout du nez, le dedans des oreilles.
  if (x > 1.05) {
    if (r.liste > 0) {
      const u = (x - 1.1) / 0.45;
      const large = r.liste >= 1 ? 0.016 + (u > 0.75 ? 0.02 : 0) : (u < 0.28 ? 0.024 : -1);
      if (z < large && y > 1.5 - (x - 1.5) * 0.4 && x < 1.55) c = melange(c, BLANC, 1);
    }
    const nez = pasDouce(1.46, 1.54, x);
    c = melange(c, [0.05, 0.04, 0.04], nez * 0.86);
    if (x > 1.55 && Math.abs(y - 1.505) < 0.022 && z > 0.03) c = [0.008, 0.006, 0.006];
    if (y > 2.0) c = melange(c, [c[0] * 0.5, c[1] * 0.48, c[2] * 0.48], 0.6);
  }
  // Les creux des muscles restent sombres : on les lit sans dépendre de la lumière.
  const k = 0.62 + 0.38 * ao;
  return [c[0] * k, c[1] * k, c[2] * k];
}

// ---------------------------------------------------------------------------------------- crins, bride, selle, harnais : tout ce qui n'est pas de la peau
function crins(F, lod) {
  const n = lod === 0 ? 1 : 0.45;
  // La crinière : des mèches qui partent de la crête et tombent d'un côté, plus longues vers le garrot.
  const N = Math.round(82 * n);
  for (let i = 0; i < N; i += 1) {
    const t = i / (N - 1);
    const x = 0.5 + t * 0.56, y = 1.545 + t * 0.44 + Math.sin(t * 3.14) * 0.012;
    const cote = i % 7 === 0 ? -1 : 1;
    const L = (0.24 + (1 - t) * 0.12) * (0.82 + ((i * 0.618) % 1) * 0.36);
    const r0 = (lod === 0 ? 0.026 : 0.036) * (0.8 + ((i * 0.37) % 1) * 0.5);
    // Elles restent bien posées sur l'encolure, qui s'élargit vers le garrot : enfoncées dedans, elles ne sortaient qu'une sur trois et faisaient des rayures.
    const large = 0.102 + (1 - t) * 0.062;
    const ond = ((i * 0.77) % 1) * 0.03;
    const pts = lisser([
      [x - 0.012, y - 0.012, 0, r0 * 0.75],
      [x + 0.012, y + 0.018, cote * 0.032, r0],
      [x + 0.03 - t * 0.02, y - L * 0.32, cote * (large * 0.98 + ond), r0 * 1.3],
      [x + 0.04 - t * 0.04, y - L * 0.72, cote * (large * 1.28 + ond), r0 * 1],
      [x + 0.05 - t * 0.06, y - L, cote * (large * 1.42 + ond * 1.4), r0 * 0.15],
    ], lod === 0 ? 2 : 1);
    F.tube("crin", pts, { cotes: lod === 0 ? 4 : 3, ecr: 0.55, bouts: false });
  }
  // Le toupet.
  for (let i = 0; i < 12 * n; i += 1) {
    const u = i / 11;
    const z0 = (u - 0.5) * 0.09;
    F.tube("crin", lisser([[1.09, 1.99, z0, 0.012], [1.135, 2.0, z0 * 0.8, 0.014], [1.2, 1.93, z0 * 0.8 + (i % 2 ? 0.01 : -0.01), 0.011], [1.26, 1.8 + ((i * 0.7) % 1) * 0.04, z0 * 0.5, 0.002]], lod === 0 ? 2 : 1), { cotes: 3, ecr: 0.6, bouts: false });
  }
  // La queue : un bouquet qui s'évase en bas.
  const NQ = Math.round(74 * n);
  for (let i = 0; i < NQ; i += 1) {
    const a = i * 2.399, r = Math.sqrt((i + 0.5) / NQ);
    const zr = Math.cos(a) * r, xr = Math.sin(a) * r;
    const fin = 0.2 + ((i * 0.618) % 1) * 0.25;
    F.tube("crin", lisser([
      [-0.88 + xr * 0.03, 1.32 - r * 0.06, zr * 0.03, 0.026],
      [-0.965 + xr * 0.04, 1.08, zr * 0.045, 0.03],
      [-1.0 + xr * 0.07, 0.82, zr * 0.075, 0.029],
      [-1.015 + xr * 0.1, 0.55, zr * 0.105, 0.02],
      [-1.01 + xr * 0.12, fin, zr * 0.11 + Math.sin(a) * 0.02, 0.003],
    ], lod === 0 ? 3 : 1), { cotes: lod === 0 ? 4 : 3, bouts: false });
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
    if (oeilleres) F.boite("cuir", 0.1, 0.075, 0.008, { x: 1.2, y: 1.835, z: s * 0.128, rx: s * 0.2, c: CUIR, ch: 0.002 });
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
function harnais(F, projeter, lod) {
  for (const s of [-1, 1]) {
    // Le collier, autour de la base de l'encolure.
    const collier = [];
    for (let k = 0; k <= 16; k += 1) {
      const a = (k / 16) * Math.PI;
      const x = 0.68 + Math.sin(a) * 0.06 - Math.cos(a) * 0.1, y = 1.27 + Math.cos(a) * 0.34, z = Math.sin(a) * 0.225;
      collier.push([x, y, z * s, 0.05 - Math.sin(a * 2) * 0.006]);
    }
    F.tube("cuir", collier, { c: "#3b2418", cotes: 8, bouts: false });
    const attelle = collier.map(([x, y, z], k) => [x + 0.022, y + (k < 4 ? 0.04 : 0), z * 1.08, 0.014]);
    F.tube("laiton", attelle.filter((_, k) => k % 2 === 0), { c: "#9a7f4a", cotes: 5, bouts: true });
    // Les traits : du collier vers l'arrière, tendus.
    F.tube("cuir", [[0.66, 1.1, s * 0.27, 0.014], [0.1, 1.04, s * 0.33, 0.014], [-0.9, 0.94, s * 0.33, 0.012], [-1.45, 0.9, s * 0.3, 0.012]], { c: CUIR, cotes: 4, ecr: 0.5, bouts: false });
    // La sellette et la sous-ventrière.
    const sous = [[0.14, 1.45, 0.13], [0.14, 1.25, 0.31], [0.14, 1.0, 0.28], [0.14, 0.88, 0]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.01), 0.024]);
    F.tube("cuir", lisser(sous, 3), { c: CUIR, cotes: 4, ecr: 0.25, bouts: false });
    // L'avaloire, autour de la croupe.
    const av = [[-0.84, 1.1, 0], [-0.74, 1.1, 0.27], [-0.42, 1.14, 0.32], [-0.2, 1.08, 0.31]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.01), 0.022]);
    F.tube("cuir", lisser(av, 3), { c: CUIR, cotes: 4, ecr: 0.3, bouts: false });
    const ch = [[-0.56, 1.32, 0.3], [-0.5, 1.54, 0.12], [-0.42, 1.565, 0]].map(([x, y, z]) => [...projeter(x, y, z * s, 0.008), 0.016]);
    F.tube("cuir", lisser(ch, 3), { c: CUIR, cotes: 4, ecr: 0.4, bouts: false });
  }
  // La dossière, le long de la colonne.
  F.tube("cuir", lisser([[0.34, 1.57, 0], [0.14, 1.535, 0], [-0.2, 1.545, 0], [-0.5, 1.575, 0], [-0.78, 1.46, 0], [-0.84, 1.38, 0]].map(([x, y, z]) => [...projeter(x, y, z, 0.008), 0.018]), lod === 0 ? 4 : 2), { c: CUIR, cotes: 4, ecr: 0.3, bouts: false });
  F.boite("cuir", 0.2, 0.05, 0.3, { x: 0.14, y: 1.555, c: "#3a2418", ch: 0.01 });
  for (const s of [-1, 1]) F.tube("laiton", lisser([[0.14, 1.6, s * 0.05, 0.012], [0.14, 1.635, s * 0.05, 0.012]], 1), { c: BOUCLE, cotes: 5 });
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
      const a = Math.max(0, toutCheval(x + nx * 0.04, y + ny * 0.04, z + nz * 0.04)) / 0.04;
      const b = Math.max(0, toutCheval(x + nx * 0.12, y + ny * 0.12, z + nz * 0.12)) / 0.12;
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
  crins(F, lod);
  bride(F, projeter, lod, tenue === "attele");
  if (tenue === "selle") {
    selle(F, projeter, lod, COUVERTURES[numCouv % COUVERTURES.length]);
    renes(F, lod, (s) => [0.27, 1.76, s * 0.03, 0.007]);
  } else if (tenue === "attele") {
    harnais(F, projeter, lod);
    renes(F, lod, (s) => [0.14, 1.64, s * 0.05, 0.007]);
    F.tube("cuir", lisser([[0.14, 1.64, 0.05, 0.007], [-0.3, 1.78, 0.14, 0.007], [-0.9, 1.72, 0.2, 0.007], [-1.5, 1.64, 0.16, 0.007]], 2), { c: CUIR, cotes: 4, ecr: 0.5, bouts: false });
  } else {
    renes(F, lod, (s) => [0.92 - s * 0, 1.42, s * 0.2, 0.007]);
  }
  // Les yeux : sombres et brillants. Deux demi-boules, sous l'arcade.
  for (const s of [-1, 1]) {
    const p = projeter(1.2, 1.835, s * 0.09, 0.0);
    F.boule("oeil", 0.024, { x: p[0], y: p[1], z: p[2], c: "#050403", sx: 1.15, segs: lod === 0 ? 8 : 4 });
    F.boule("oeil", 0.0065, { x: p[0] + 0.012, y: p[1] + 0.012, z: p[2] + s * 0.02, c: "#e8e6e0", segs: 3 });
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
  const m = { geo, n0, total, teinte, zones, ao: peau.ao, couleurs: new Map() };
  cacheModeles.set(cle, m);
  return m;
}
function habiller(m, r) {
  if (m.couleurs.has(r.nom)) return m.couleurs.get(r.nom);
  const pos = m.geo.attributes.position.array;
  const col = new Float32Array(m.total * 3);
  for (let v = 0; v < m.total; v += 1) {
    let c;
    if (v < m.n0) c = couleurPeau(r, pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], m.ao[v]);
    else if (m.teinte[v] === 1) {
      const n = Math.sin(v * 12.9898) * 43758.5453;
      const t = 0.72 + (n - Math.floor(n)) * 0.56;
      c = [r.crins[0] * t, r.crins[1] * t, r.crins[2] * t];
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
