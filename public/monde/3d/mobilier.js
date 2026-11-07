/* Armadillo en 3D — le mobilier, en vraie géométrie : tables de poker, chaises de bistrot, comptoir et arrière-bar, piano, billard, lustre-roue, escalier à balustres, lits de fer. Tout passe par la fabrique : une seule matière par nature, peu d'appels de dessin. */
import { lisser, rgb } from "./fabrique.js";
import * as V from "./vaisselle.js";

const BOIS = "#6d4326", BOIS2 = "#4c2d18", BOIS3 = "#8a5a32", NOYER = "#3b2214", LAITON = "#c9a14e", FER = "#2b2c30", VERT = "#2c5a3c";
const nuance = (hex, k) => { const c = rgb(hex); return [c[0] * k, c[1] * k, c[2] * k]; };
const graine = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------------------------------- les tables
export function tablePoker(F, x, z, o = {}) {
  const { y = 0, r = 0.72, tapis = VERT, c = BOIS } = o;
  F.dans(x, y, z);
  // Le pied central, tourné ; trois griffes.
  F.tour("bois", [[0.05, 0.1, c], [0.09, 0.14, c], [0.05, 0.28, c], [0.075, 0.4, c], [0.05, 0.52, c], [0.1, 0.66, c], [0.14, 0.72, c]], { segs: 10 });
  for (let k = 0; k < 3; k += 1) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    F.tube("bois", lisser([[Math.cos(a) * 0.04, 0.14, Math.sin(a) * 0.04, 0.035], [Math.cos(a) * 0.22, 0.08, Math.sin(a) * 0.22, 0.026], [Math.cos(a) * 0.38, 0.015, Math.sin(a) * 0.38, 0.02]], 2), { c, cotes: 6 });
  }
  // Le plateau, son rebord capitonné, le tapis vert, les creux à jetons.
  F.tour("bois", [[r * 0.92, 0.72, c, true], [r, 0.74, c], [r + 0.015, 0.77, c], [r, 0.795, nuance(c, 1.3), true], [r - 0.05, 0.8, nuance(c, 1.25), true]], { segs: 28 });
  F.tour("mat", [[r - 0.05, 0.795, tapis, true], [0, 0.795, tapis]], { segs: 28 });
  F.sors();
  return F;
}
const jeu = (s, a, b) => a + ((s * 7.31) % 1) * (b - a);
// Ce qui traîne sur une table : les cartes, les jetons, les verres, la bouteille. places : les angles où sont les joueurs (sinon, répartis au hasard).
export function surLaTable(F, x, z, o = {}) {
  const { y = 0.8, cartes = true, joueurs = 4, bouteille = true, r = 0.58, places = null, verres = true } = o;
  const s = graine(x, z);
  F.dans(x, y, z);
  const angles = places || Array.from({ length: joueurs }, (_, k) => (k / joueurs) * Math.PI * 2 + s * 3);
  for (const [k, a] of angles.entries()) {
    const cx = Math.cos(a) * r * 0.72, cz = Math.sin(a) * r * 0.72;
    if (cartes) {
      for (let m = 0; m < 3; m += 1) F.boite("mat", 0.06, 0.003, 0.09, { x: cx + m * 0.025 - 0.02, y: 0.003 + m * 0.002, z: cz, ry: a + m * 0.2, c: "#ede6d4", ch: 0 });
      // Les jetons.
      for (let m = 0; m < 3; m += 1) {
        const hh = 2 + Math.floor(jeu(s + m + k, 0, 5));
        F.tour("peint", [[0.02, 0, ["#a33a2a", "#2f5a7a", "#d8d0ba"][m], true], [0.02, hh * 0.006, ["#a33a2a", "#2f5a7a", "#d8d0ba"][m], true], [0, hh * 0.006, ["#a33a2a", "#2f5a7a", "#d8d0ba"][m]]], { x: cx * 0.72 + Math.cos(a + 1.6) * (m - 1) * 0.05, z: cz * 0.72 + Math.sin(a + 1.6) * (m - 1) * 0.05, segs: 7 });
      }
    }
    // Devant chacun, une chope ou un whisky, l'anse de son côté (verres : false, chacun le pose à part, avec verreDeTable).
    if (verres) verreDe(F, s, cx, cz, a, k);
  }
  if (cartes) for (let m = 0; m < 5; m += 1) F.boite("mat", 0.06, 0.003, 0.09, { x: -0.16 + m * 0.08, y: 0.002, z: 0, c: "#ede6d4", ch: 0 });
  if (bouteille) bout(F, -0.1, 0, 0.13, 0.86, s > 0.5 ? "#3f2a12" : "#20391f");
  F.sors();
}
const verreDe = (F, s, cx, cz, a, k) => {
  if ((k + Math.floor(s * 10)) % 2) chope(F, cx * 1.16, 0, cz * 1.16, 0.55 + jeu(s + k, 0, 0.4), a + 1.4);
  else verre(F, cx * 1.16, 0, cz * 1.16, 0.4 + jeu(s + k, 0, 0.5));
};
// Le verre de la place k (angle a) d'une table en (x, z), le même que surLaTable y pose : à part, il peut partir avec son buveur (saloon-dedans.js).
export function verreDeTable(F, x, z, a, k, o = {}) {
  const { y = 0.8, r = 0.58 } = o;
  F.dans(x, y, z);
  verreDe(F, graine(x, z), Math.cos(a) * r * 0.72, Math.sin(a) * r * 0.72, a, k);
  F.sors();
}
// Les verres et les bouteilles : ceux de la vaisselle du saloon (vaisselle.js), plus grands que nature. whisky, ou niveau : ce qu'il reste dedans (0 : vide).
export const verre = (F, x, y, z, whisky = 0.5) => {
  F.dans(x, y, z);
  V.gobelet(F, F, { niveau: whisky });
  F.sors();
};
export const chope = (F, x, y, z, niveau = 0.8, anse = 0) => {
  F.dans(x, y, z);
  V.chope(F, F, { niveau, anse });
  F.sors();
};
// Une bouteille : s, sa taille (1 : 43 cm) ; c, son verre. La couleur choisit l'étiquette et sa bande, toujours les mêmes pour la même bouteille.
const ETIQUETTES = { "#3f2a12": ["#efe2c0", "#a8322a"], "#20391f": ["#e8dcb4", "#2f4a7a"], "#5a2a14": ["#f0d9a8", "#2a1a10"], "#2a2a40": ["#e9e2cc", "#b08a2a"], "#6b4a1e": ["#efe2c0", "#3a5a2a"], "#172a22": ["#efe6cc", "#a8322a"], "#7a3016": ["#e8dcb4", "#2a1a10"] };
const VERRES_B = { "#3f2a12": "#7a4418", "#20391f": "#2f6a3a", "#5a2a14": "#8a3a1a", "#2a2a40": "#3a4a7a", "#6b4a1e": "#a8701e", "#172a22": "#24543e", "#7a3016": "#9a3c1a" };
export const TEINTES_B = Object.keys(VERRES_B);
export const bout = (F, x, y, z, s = 1, c = "#3f2a12", forme = "haute") => {
  const [etiquette, bande] = ETIQUETTES[c] || ["#efe2c0", "#a8322a"];
  F.dans(x, y, z);
  V.bouteille(F, { s, verre: VERRES_B[c] || c, etiquette, bande, forme });
  F.sors();
};
// ---------------------------------------------------------------------------------------- les sièges
export function chaise(F, x, z, a, o = {}) {
  const { y = 0, c = BOIS3 } = o;
  // Un peu plus grande que nature : à côté de ces personnages tout ronds, une chaise de 45 cm paraît une chaise d'enfant.
  F.dans(x, y, z, 0, a, 0, 1.18);
  /* L'assise ronde, les quatre pieds, le dossier cintré et ses barreaux : une chaise de bistrot, un peu fatiguée.
     Large pour ces persos tout ronds (l'œuf assis fait plus de 60 cm de large) : 57 cm d'assise, un dossier aussi large qu'elle. Le dessus de l'assise reste à 58,5 cm (sieges, envies.js). */
  F.tour("bois", [[0.228, 0.445, c, true], [0.242, 0.468, c], [0.236, 0.484, c, true], [0.2, 0.493, nuance(c, 1.1)], [0, 0.495, nuance(c, 1.1)]], { segs: 18 });
  for (const [dx, dz] of [[0.16, 0.15], [-0.16, 0.15], [0.16, -0.14], [-0.16, -0.14]]) F.tube("bois", [[dx * 0.9, 0.46, dz * 0.9, 0.018], [dx * 1.22, 0, dz * 1.22, 0.014]], { c, cotes: 5 });
  F.tube("bois", [[0.185, 0.16, 0.17, 0.01], [-0.185, 0.16, 0.17, 0.01]], { c, cotes: 4, bouts: false });
  F.tube("bois", [[0.19, 0.18, -0.16, 0.009], [-0.19, 0.18, -0.16, 0.009]], { c, cotes: 4, bouts: false });
  // Le dossier : l'arceau, un bandeau de bois cintré en haut, cinq barreaux.
  F.tube("bois", lisser([[0.2, 0.46, -0.13, 0.014], [0.225, 0.72, -0.2, 0.014], [0.14, 0.9, -0.245, 0.014], [0, 0.94, -0.26, 0.014], [-0.14, 0.9, -0.245, 0.014], [-0.225, 0.72, -0.2, 0.014], [-0.2, 0.46, -0.13, 0.014]], 3), { c: nuance(c, 0.86), cotes: 5 });
  F.tube("bois", lisser([[0.19, 0.77, -0.215, 0.028], [0.1, 0.8, -0.238, 0.032], [0, 0.81, -0.245, 0.032], [-0.1, 0.8, -0.238, 0.032], [-0.19, 0.77, -0.215, 0.028]], 3), { c: nuance(c, 0.94), cotes: 6, ecr: 0.36, haut: [0, 0, 1] });
  for (const q of [-0.12, -0.06, 0, 0.06, 0.12]) F.tube("bois", [[q, 0.49, -0.16, 0.007], [q * 1.05, 0.93 - Math.abs(q) * 0.3, -0.255, 0.007]], { c, cotes: 4, bouts: false });
  F.sors();
}
export function tabouret(F, x, z, o = {}) {
  const { y = 0, c = BOIS } = o;
  F.dans(x, y, z);
  F.tour("mat", [[0.17, 0.68, "#6e2428", true], [0.18, 0.7, "#6e2428"], [0.15, 0.735, "#7a2a2c"], [0, 0.745, "#7a2a2c"]], { segs: 14 });
  F.tour("bois", [[0.03, 0.08, c], [0.05, 0.14, c], [0.03, 0.4, c], [0.045, 0.6, c], [0.1, 0.68, c]], { segs: 8 });
  F.tour("fer", [[0.17, 0, FER, true], [0.17, 0.02, FER], [0.03, 0.08, FER]], { segs: 12 });
  F.anneau("laiton", 0.13, 0.115, 0.012, { y: 0.28, axe: "y", c: LAITON, segs: 14 });
  F.sors();
}
// ---------------------------------------------------------------------------------------- le comptoir : le front à panneaux, le plateau au nez arrondi, la barre de laiton
export function comptoir(F, x0, x1, z, o = {}) {
  const { y = 0, h = 1.12, d = 0.74, c = BOIS, c2 = BOIS2 } = o;
  const L = x1 - x0, xm = (x0 + x1) / 2;
  // Le corps.
  F.boite("bois", L, h - 0.08, d - 0.08, { x: xm, y: y + (h - 0.08) / 2, z, c: c2, ch: 0.01 });
  // Le soubassement, le bandeau, les panneaux en relief du côté de la salle.
  F.boite("bois", L + 0.02, 0.18, d - 0.04, { x: xm, y: y + 0.09, z, c: nuance(c2, 0.8), ch: 0.015 });
  const n = Math.round(L / 0.72);
  for (let k = 0; k < n; k += 1) {
    const px = x0 + ((k + 0.5) * L) / n;
    F.boite("bois", L / n - 0.15, h - 0.5, 0.024, { x: px, y: y + 0.21 + (h - 0.5) / 2, z: z + d / 2 - 0.022, c: nuance(c, 1.08), fil: "y", ch: 0.012 });
    F.boite("bois", L / n - 0.28, h - 0.64, 0.018, { x: px, y: y + 0.21 + (h - 0.5) / 2, z: z + d / 2 - 0.006, c: nuance(c, 0.82), fil: "y", ch: 0.01 });
    F.boite("bois", 0.06, h - 0.36, 0.04, { x: x0 + (k * L) / n, y: y + 0.2 + (h - 0.36) / 2, z: z + d / 2 - 0.01, c: nuance(c, 0.7), fil: "y", ch: 0.01 });
  }
  // Le plateau : épais, verni, nez arrondi.
  const yP = y + h - 0.05;
  F.boite("bois", L + 0.12, 0.07, d + 0.16, { x: xm, y: yP, z: z + 0.02, c: nuance(c, 1.18), ch: 0.024 });
  F.tube("bois", [[x0 - 0.06, yP, z + d / 2 + 0.1, 0.04], [x1 + 0.06, yP, z + d / 2 + 0.1, 0.04]], { c: nuance(c, 1.18), cotes: 10, ecr: 0.85 });
  // La barre de laiton pour le pied, sur ses crochets ; la rampe de cuivre pour la main.
  F.tube("laiton", [[x0, y + 0.2, z + d / 2 + 0.2, 0.021], [x1, y + 0.2, z + d / 2 + 0.2, 0.021]], { c: LAITON, cotes: 8 });
  for (let k = 0; k <= n; k += 1) F.tube("laiton", lisser([[x0 + (k * L) / n, y + 0.26, z + d / 2 - 0.02, 0.01], [x0 + (k * L) / n, y + 0.26, z + d / 2 + 0.14, 0.01], [x0 + (k * L) / n, y + 0.21, z + d / 2 + 0.2, 0.01]], 2), { c: LAITON, cotes: 4, bouts: false });
  // Le pompe à bière, les torchons, le côté du barman : les étagères sous le plateau.
  F.boite("bois", L - 0.1, 0.03, 0.34, { x: xm, y: y + 0.72, z: z - d / 2 - 0.1, c: nuance(c2, 0.86), ch: 0.004 });
  F.boite("bois", L - 0.1, 0.03, 0.34, { x: xm, y: y + 0.36, z: z - d / 2 - 0.1, c: nuance(c2, 0.86), ch: 0.004 });
  return F;
}
// La pompe à bière : trois becs de laiton, trois manches de bois.
export function pompes(F, x, z, y = 1.12) {
  F.boite("laiton", 0.46, 0.06, 0.12, { x, y: y + 0.03, z, c: LAITON, ch: 0.008 });
  for (const k of [-0.15, 0, 0.15]) {
    F.tube("laiton", lisser([[x + k, y + 0.06, z, 0.018], [x + k, y + 0.24, z, 0.016], [x + k, y + 0.3, z + 0.05, 0.012], [x + k, y + 0.24, z + 0.12, 0.01]], 3), { c: LAITON, cotes: 6 });
    F.tour("bois", [[0.01, y + 0.3, "#3a2415"], [0.02, y + 0.38, "#3a2415"], [0.03, y + 0.5, "#6b3a20"], [0.016, y + 0.54, "#6b3a20"]], { x: x + k, z: z - 0.01, segs: 7 });
  }
}
/* L'arrière-bar : la grande pièce de bois sculptée qu'on regarde en buvant. Ses bas d'armoires, ses colonnes, ses trois arcades, le fronton, et devant le miroir, des bouteilles par dizaines. Le miroir lui-même est rendu à part. */
export function arriereBar(F, x0, x1, z, o = {}) {
  const { y = 0, h = 3.02, c = NOYER, c2 = BOIS2 } = o;
  const L = x1 - x0, xm = (x0 + x1) / 2;
  F.boite("bois", L, 1.02, 0.56, { x: xm, y: y + 0.51, z: z + 0.28, c: c2, ch: 0.012 });
  const nb = Math.round(L / 0.8);
  for (let k = 0; k < nb; k += 1) {
    const px = x0 + ((k + 0.5) * L) / nb;
    F.boite("bois", L / nb - 0.08, 0.76, 0.024, { x: px, y: y + 0.5, z: z + 0.565, c: nuance(c, 1.2), fil: "y", ch: 0.012 });
    F.boite("bois", L / nb - 0.22, 0.6, 0.018, { x: px, y: y + 0.5, z: z + 0.58, c: nuance(c, 0.9), fil: "y", ch: 0.01 });
    F.boule("laiton", 0.016, { x: px + (k % 2 ? -1 : 1) * (L / nb / 2 - 0.1), y: y + 0.52, z: z + 0.598, c: LAITON, segs: 4 });
  }
  F.boite("bois", L + 0.08, 0.05, 0.66, { x: xm, y: y + 1.04, z: z + 0.3, c: nuance(c2, 1.5), ch: 0.016 });
  // Le fond, derrière le miroir.
  F.boite("bois", L, h - 1.02, 0.1, { x: xm, y: y + 1.02 + (h - 1.02) / 2, z: z + 0.05, c: nuance(c, 0.86), fil: "y", ch: 0.01 });
  // Les arcades et les colonnes : tournées, posées sur des dés, un chapiteau de laiton.
  const col = 4;
  const pasC = L / (col - 1);
  for (let k = 0; k < col; k += 1) {
    const cx = x0 + k * pasC;
    F.boite("bois", 0.26, 0.2, 0.28, { x: cx, y: y + 1.17, z: z + 0.2, c: c2, ch: 0.02 });
    F.tour("bois", [[0.09, y + 1.27, c, true], [0.105, y + 1.3, c], [0.08, y + 1.38, c], [0.082, y + 2.1, nuance(c, 1.2)], [0.072, y + 2.34, c], [0.1, y + 2.4, c, true], [0.08, y + 2.42, c, true]], { x: cx, z: z + 0.2, segs: 12 });
    F.tour("laiton", [[0.082, y + 2.42, LAITON, true], [0.12, y + 2.5, LAITON], [0.13, y + 2.53, LAITON, true]], { x: cx, z: z + 0.2, segs: 12 });
    F.boite("bois", 0.32, 0.08, 0.32, { x: cx, y: y + 2.57, z: z + 0.2, c, ch: 0.02 });
  }
  // L'entablement, sa corniche, le fronton courbe et sa coquille, tout en haut.
  F.boite("bois", L + 0.3, 0.2, 0.34, { x: xm, y: y + 2.71, z: z + 0.17, c, ch: 0.02 });
  F.boite("bois", L + 0.44, 0.06, 0.42, { x: xm, y: y + 2.84, z: z + 0.2, c: nuance(c, 1.25), ch: 0.024 });
  F.boite("laiton", L + 0.3, 0.018, 0.012, { x: xm, y: y + 2.69, z: z + 0.345, c: LAITON, ch: 0.002 });
  const fr = [];
  for (let k = 0; k <= 12; k += 1) {
    const u = k / 12;
    const yy = y + 2.86 + Math.sin(u * Math.PI) * 0.36;
    fr.push([xm - 1.5 + u * 3, yy, z + 0.17, 0.05]);
  }
  F.tube("bois", fr, { c: nuance(c, 1.1), cotes: 7, ecr: 0.5 });
  F.tour("laiton", [[0, y + 3.26, LAITON], [0.08, y + 3.28, LAITON], [0.05, y + 3.36, LAITON], [0, y + 3.42, LAITON]], { x: xm, z: z + 0.17, segs: 10 });
  // Les étagères, de chaque côté des miroirs ; les bouteilles et les verres, sur le plateau et dessus.
  const coul = ["#3f2a12", "#20391f", "#5a2a14", "#2a2a40", "#6b4a1e", "#172a22", "#7a3016"];
  let n = 0;
  for (let k = 0; k < col - 1; k += 1) {
    const cx = x0 + k * pasC + pasC / 2;
    // Une arcade sur deux : des étagères. Les autres : le miroir. Le plateau bas est partout.
    const etageres = k !== 1;
    for (let lg = 0; lg < (etageres ? 3 : 1); lg += 1) {
      const yy = y + (lg === 0 ? 1.065 : 1.52 + (lg - 1) * 0.48);
      if (lg) F.boite("bois", pasC - 0.3, 0.03, 0.24, { x: cx, y: yy, z: z + 0.2, c: nuance(c, 1.2), ch: 0.006 });
      const m = Math.floor((pasC - 0.5) / 0.135);
      for (let i = 0; i < m; i += 1) {
        const bx = cx - (pasC - 0.5) / 2 + (i + 0.5) * ((pasC - 0.5) / m);
        n += 1;
        const hasardB = graine(bx, yy + n);
        if (hasardB < 0.12) continue;
        const yb = yy + (lg ? 0.016 : 0.0);
        if (hasardB < 0.3) { verre(F, bx, yb, z + 0.2 + (hasardB - 0.2) * 0.3, 0); continue; }
        bout(F, bx, yb, z + 0.19 + (hasardB - 0.5) * 0.08, 0.72 + hasardB * 0.5, coul[Math.floor(hasardB * 7)]);
      }
    }
  }
  return F;
}
// ---------------------------------------------------------------------------------------- l'architecture : poteaux, balustrades, escaliers
export function poteau(F, x, z, y0, y1, o = {}) {
  const { w = 0.2, c = BOIS3, consoles = null } = o;
  const h = y1 - y0;
  F.boite("bois", w, 0.5, w, { x, y: y0 + 0.25, z, c: nuance(c, 0.82), fil: "y", ch: 0.018 });
  F.boite("bois", w * 1.2, 0.06, w * 1.2, { x, y: y0 + 0.03, z, c: nuance(c, 0.6), ch: 0.012 });
  F.tour("bois", [[w * 0.42, y0 + 0.5, c, true], [w * 0.5, y0 + 0.54, c], [w * 0.36, y0 + 0.64, c], [w * 0.4, y0 + h * 0.34, c], [w * 0.36, y0 + h * 0.8, c], [w * 0.52, y0 + h * 0.86, c], [w * 0.36, y0 + h * 0.9, c, true]], { x, z, segs: 10 });
  F.boite("bois", w, y1 - (y0 + h * 0.9), w, { x, y: y0 + h * 0.9 + (y1 - (y0 + h * 0.9)) / 2, z, c: nuance(c, 0.84), fil: "y", ch: 0.018 });
  // Les consoles sous la poutre.
  if (consoles) for (const [dx, dz] of consoles) {
    F.poutre("bois", [x + dx * 0.1, y1 - 0.66, z + dz * 0.1], [x + dx * 0.56, y1 - 0.08, z + dz * 0.56], 0.07, 0.08, { c: nuance(c, 0.86) });
  }
}
// Une balustrade d'un point à l'autre : la main courante, la lisse basse, les balustres tournés.
export function balustrade(F, a, b, y, o = {}) {
  const { h = 1.02, pas = 0.17, c = BOIS3, debut = true, fin = true } = o;
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  const ux = dx / L, uz = dz / L;
  F.poutre("bois", [a[0], y + h, a[1]], [b[0], y + h, b[1]], 0.09, 0.05, { c: nuance(c, 1.15), ch: 0.016 });
  F.poutre("bois", [a[0], y + 0.11, a[1]], [b[0], y + 0.11, b[1]], 0.07, 0.04, { c: nuance(c, 0.9), ch: 0.008 });
  const n = Math.max(1, Math.round(L / pas));
  for (let k = 1; k < n; k += 1) {
    const u = (k / n) * L;
    const x = a[0] + ux * u, z = a[1] + uz * u;
    F.tour("bois", [[0.018, y + 0.13, c], [0.03, y + 0.22, c], [0.016, y + 0.38, c], [0.032, y + 0.56, c], [0.016, y + 0.8, c], [0.024, y + h - 0.04, c]], { x, z, segs: 6 });
  }
  const pilier = (x, z) => {
    F.boite("bois", 0.13, h + 0.1, 0.13, { x, y: y + (h + 0.1) / 2, z, c: nuance(c, 0.92), fil: "y", ch: 0.012 });
    F.tour("bois", [[0.07, y + h + 0.1, c, true], [0.09, y + h + 0.14, c], [0.06, y + h + 0.2, c], [0, y + h + 0.23, c]], { x, z, segs: 8 });
  };
  if (debut) pilier(a[0], a[1]);
  if (fin) pilier(b[0], b[1]);
}
/* Un escalier droit de (x, z0) à (x, z1), de y0 à y1, large de w. n marches. Renvoie la liste de ses marches, pour la physique. */
export function escalier(F, x1, x2, z0, z1, y0, y1, n, o = {}) {
  const { c = BOIS, rampe = true, cotes = [1, 1], marches: avecMarches = true } = o;
  const marches = [];
  const dz = (z1 - z0) / n, dy = (y1 - y0) / n;
  for (let k = 0; k < n; k += 1) {
    const yh = y0 + (k + 1) * dy, za = z0 + k * dz, zb = z0 + (k + 1) * dz;
    const zm = (za + zb) / 2, xm = (x1 + x2) / 2, W = x2 - x1;
    // Le dessus, avec son nez ; la contremarche.
    if (avecMarches) {
      F.boite("bois", W, 0.04, Math.abs(dz) + 0.035, { x: xm, y: yh - 0.02, z: zm + (dz > 0 ? 0.0 : 0), c: nuance(c, 1.08 + ((k * 0.37) % 1) * 0.12), ch: 0.006 });
      F.boite("bois", W - 0.02, dy, 0.02, { x: xm, y: yh - dy / 2 - 0.02, z: za + Math.sign(dz) * 0.0, c: nuance(c, 0.66), ch: 0.002 });
    }
    marches.push({ poly: [[x1, Math.min(za, zb)], [x2, Math.min(za, zb)], [x2, Math.max(za, zb)], [x1, Math.max(za, zb)]], h: yh });
  }
  // Les limons : deux grandes planches inclinées, et ce qui ferme le dessous.
  for (const s of [0, 1]) {
    const x = s ? x2 + 0.03 : x1 - 0.03;
    if (avecMarches) F.poutre("bois", [x, y0 + 0.05, z0], [x, y1 - 0.04, z1], 0.06, 0.26, { c: nuance(c, 0.78) });
    if (rampe && cotes[s]) {
      const pts = [];
      F.poutre("bois", [x, y0 + 0.95, z0], [x, y1 + 0.96, z1], 0.08, 0.05, { c: nuance(c, 1.2), ch: 0.016 });
      for (let k = 0; k < n; k += 1) {
        const za = z0 + (k + 0.5) * dz, yb = y0 + (k + 1) * dy;
        F.tour("bois", [[0.016, yb, c], [0.028, yb + 0.14, c], [0.015, yb + 0.3, c], [0.028, yb + 0.5, c], [0.015, yb + 0.72, c], [0.022, yb + 0.88, c]], { x, z: za, segs: 6 });
        pts.push(za);
      }
      // Le pilier de départ, avec sa boule de laiton.
      F.boite("bois", 0.16, 1.1, 0.16, { x, y: y0 + 0.55, z: z0, c: nuance(c, 0.88), fil: "y", ch: 0.02 });
      F.tour("bois", [[0.09, y0 + 1.1, c, true], [0.11, y0 + 1.14, c], [0.05, y0 + 1.2, c]], { x, z: z0, segs: 10 });
      F.boule("laiton", 0.06, { x, y: y0 + 1.25, z: z0, c: LAITON, segs: 7 });
      F.boite("bois", 0.14, 1.04, 0.14, { x, y: y1 + 0.52, z: z1, c: nuance(c, 0.88), fil: "y", ch: 0.018 });
    }
  }
  return marches;
}
// ---------------------------------------------------------------------------------------- les lumières : le lustre-roue, la lampe à abat-jour, l'applique
export function lustreRoue(F, x, y, z, o = {}) {
  const { r = 1.05, n = 6, chaine = 1.2 } = o;
  F.dans(x, y, z);
  // La roue de chariot, à plat : bandage, jantes, moyeu, rayons.
  F.anneau("fer", r, r - 0.018, 0.07, { axe: "y", c: FER, segs: 44 });
  F.anneau("bois", r - 0.018, r - 0.075, 0.062, { axe: "y", c: BOIS, segs: 44 });
  for (let k = 0; k < n * 2; k += 1) {
    const a = (k / (n * 2)) * Math.PI * 2;
    F.tube("bois", [[Math.cos(a) * 0.09, 0, Math.sin(a) * 0.09, 0.02], [Math.cos(a) * (r - 0.06), 0, Math.sin(a) * (r - 0.06), 0.014]], { c: BOIS, cotes: 5, bouts: false });
  }
  F.tour("bois", [[0.05, -0.08, BOIS], [0.1, -0.05, BOIS], [0.11, 0.05, BOIS], [0.05, 0.09, BOIS]], { segs: 12 });
  // Les chaînes, en quatre brins qui se rejoignent, puis une seule.
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    F.tube("fer", [[Math.cos(a) * r * 0.8, 0.02, Math.sin(a) * r * 0.8, 0.008], [0, 0.72, 0, 0.008]], { c: FER, cotes: 4, bouts: false });
  }
  F.tube("fer", [[0, 0.72, 0, 0.012], [0, 0.72 + chaine, 0, 0.012]], { c: FER, cotes: 4, bouts: false });
  // Les lampes à pétrole : le réservoir, le verre, tout autour.
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2 + 0.26;
    const lx = Math.cos(a) * (r - 0.03), lz = Math.sin(a) * (r - 0.03);
    F.tour("laiton", [[0.02, 0.03, LAITON], [0.058, 0.05, LAITON], [0.06, 0.09, LAITON], [0.024, 0.12, LAITON]], { x: lx, z: lz, segs: 8 });
    F.tour("lueur", [[0.02, 0.12, "#ffe2a8"], [0.032, 0.18, "#fff0c0"], [0.022, 0.24, "#ffe2a8"], [0.018, 0.3, "#ffd490"]], { x: lx, z: lz, segs: 8 });
  }
  F.sors();
}
export function lampeSuspendue(F, x, y, z, o = {}) {
  const { abat = "#2d5a40", haut = 0.8, large = 0.34 } = o;
  F.dans(x, y, z);
  F.tube("fer", [[0, 0.16, 0, 0.008], [0, 0.16 + haut, 0, 0.008]], { c: FER, cotes: 4, bouts: false });
  // L'abat-jour, vert dehors, clair dedans.
  F.tour("peint", [[0.03, 0.16, abat], [large * 0.34, 0.13, abat], [large * 0.86, 0.02, abat], [large, -0.02, abat]], { segs: 16 });
  F.tour("lueur", [[large * 0.96, -0.02, "#7a5a34"], [large * 0.3, 0.1, "#c09a60"]], { segs: 16 });
  F.tour("lueur", [[0, -0.1, "#ffe9b8"], [0.05, -0.05, "#ffe9b8"], [0.03, 0.04, "#ffe9b8"]], { segs: 8 });
  F.anneau("laiton", large + 0.006, large - 0.01, 0.018, { y: -0.02, axe: "y", c: LAITON, segs: 18 });
  F.sors();
}
// L'applique : la plaque de laiton, le bras, le verre. Axe : la direction du mur vers la pièce.
export function applique(F, x, y, z, nx, nz) {
  F.boite("laiton", Math.abs(nz) > 0.5 ? 0.12 : 0.02, 0.24, Math.abs(nz) > 0.5 ? 0.02 : 0.12, { x, y, z, c: LAITON, ch: 0.004 });
  F.tube("laiton", lisser([[x, y - 0.02, z, 0.01], [x + nx * 0.14, y - 0.06, z + nz * 0.14, 0.01], [x + nx * 0.2, y + 0.02, z + nz * 0.2, 0.01]], 3), { c: LAITON, cotes: 5 });
  F.tour("laiton", [[0.02, y + 0.02, LAITON], [0.05, y + 0.05, LAITON], [0.03, y + 0.09, LAITON]], { x: x + nx * 0.2, z: z + nz * 0.2, segs: 8 });
  F.tour("lueur", [[0.024, y + 0.09, "#ffe2a8"], [0.038, y + 0.14, "#fff0c0"], [0.024, y + 0.22, "#ffd490"]], { x: x + nx * 0.2, z: z + nz * 0.2, segs: 8 });
}
// ---------------------------------------------------------------------------------------- les grands meubles
export function piano(F, x, z, a, o = {}) {
  const { y = 0, c = "#311b10" } = o;
  F.dans(x, y, z, 0, a, 0);
  F.boite("bois", 1.56, 1.32, 0.34, { y: 0.66, z: -0.2, c, ch: 0.018 });
  F.boite("bois", 1.5, 0.82, 0.02, { y: 0.92, z: -0.02, c: nuance(c, 1.45), fil: "y", ch: 0.008 });
  for (const s of [-1, 1]) {
    F.boite("bois", 0.5, 0.56, 0.015, { x: s * 0.38, y: 1.02, z: -0.008, c: nuance(c, 1.15), fil: "y", ch: 0.008 });
    // Les bras de bougie.
    F.tube("laiton", lisser([[s * 0.72, 1.02, 0, 0.008], [s * 0.76, 1.0, 0.08, 0.008], [s * 0.76, 1.06, 0.14, 0.008]], 2), { c: LAITON, cotes: 4 });
    F.tour("mat", [[0.012, 1.06, "#ece4cc"], [0.012, 1.16, "#ece4cc"]], { x: s * 0.76, z: 0.14, segs: 6 });
    F.tour("bois", [[0.03, 0, c], [0.05, 0.1, c], [0.04, 0.3, c], [0.055, 0.46, c], [0.05, 0.58, c]], { x: s * 0.68, z: 0.2, segs: 8 });
    F.boite("bois", 0.1, 0.6, 0.52, { x: s * 0.73, y: 0.3, z: 0.02, c, ch: 0.012 });
  }
  // Le clavier : les blanches, les noires.
  F.boite("bois", 1.48, 0.1, 0.34, { y: 0.66, z: 0.11, c, ch: 0.01 });
  F.boite("mat", 1.36, 0.02, 0.15, { y: 0.72, z: 0.19, c: "#ece4cc", ch: 0.002 });
  for (let k = 0; k < 36; k += 1) if (k % 7 !== 2 && k % 7 !== 6) F.boite("mat", 0.018, 0.016, 0.09, { x: -0.66 + k * 0.0375, y: 0.738, z: 0.16, c: "#141210", ch: 0.001 });
  F.boite("bois", 1.5, 0.04, 0.05, { y: 0.8, z: 0.05, c: nuance(c, 1.2), ch: 0.008 });
  F.boite("mat", 0.26, 0.2, 0.012, { y: 0.92, z: 0.015, rx: -0.14, c: "#d8ceb0", ch: 0 });
  // Le napperon, une bouteille, un verre sur le dessus.
  F.boite("tissu", 1.2, 0.01, 0.3, { y: 1.33, z: -0.2, c: "#7a3030", ch: 0 });
  bout(F, -0.5, 1.33, -0.2, 0.85);
  verre(F, -0.32, 1.33, -0.12, 0.6);
  F.sors();
  // Le tabouret tournant.
  const ca = Math.cos(a), sa = Math.sin(a);
  tabouret(F, x + sa * 0.62, z + ca * 0.62, { y, c: "#3a2214" });
}
export function billard(F, x, z, o = {}) {
  const { y = 0, c = "#3f2414", a = 0, L = 2.7, W = 1.46 } = o;
  F.dans(x, y, z, 0, a, 0);
  const hT = 0.8;
  // Le cadre massif, ses bandes, le tapis, les poches.
  F.boite("bois", L + 0.18, 0.2, W + 0.18, { y: hT - 0.1, c, ch: 0.022 });
  F.boite("bois", L + 0.3, 0.09, 0.14, { y: hT + 0.02, z: W / 2 + 0.03, c: nuance(c, 1.25), ch: 0.022 });
  F.boite("bois", L + 0.3, 0.09, 0.14, { y: hT + 0.02, z: -W / 2 - 0.03, c: nuance(c, 1.25), ch: 0.022 });
  F.boite("bois", 0.14, 0.09, W + 0.1, { x: L / 2 + 0.03, y: hT + 0.02, c: nuance(c, 1.25), ch: 0.022, fil: "z" });
  F.boite("bois", 0.14, 0.09, W + 0.1, { x: -L / 2 - 0.03, y: hT + 0.02, c: nuance(c, 1.25), ch: 0.022, fil: "z" });
  F.boite("mat", L - 0.02, 0.02, W - 0.02, { y: hT + 0.002, c: "#24614a", ch: 0.002 });
  for (const s of [-1, 1]) {
    F.boite("mat", L - 0.04, 0.05, 0.05, { y: hT + 0.03, z: s * (W / 2 - 0.03), c: "#1d5340", ch: 0.008 });
    if (s) F.boite("mat", 0.05, 0.05, W - 0.1, { x: s * (L / 2 - 0.03), y: hT + 0.03, c: "#1d5340", ch: 0.008, fil: "z" });
    for (const ex of [-L / 2, 0, L / 2]) {
      F.tour("noir", [[0.075, hT + 0.05, "#120e0a", true], [0.06, hT + 0.0, "#050403"]], { x: ex * 0.98, z: s * (W / 2 - 0.01), segs: 10 });
      F.anneau("laiton", 0.09, 0.07, 0.03, { x: ex * 0.98, y: hT + 0.05, z: s * (W / 2 - 0.01), axe: "y", c: LAITON, segs: 12 });
    }
    // Les pieds, gros et tournés.
    for (const e of [-1, 0, 1]) F.tour("bois", [[0.08, 0, nuance(c, 0.8), true], [0.1, 0.05, c], [0.06, 0.14, c], [0.11, 0.3, c], [0.075, 0.5, c], [0.1, 0.62, c, true]], { x: (e * L) / 2 * 0.86, z: (s * W) / 2 * 0.82, segs: 10 });
  }
  // Les billes, en triangle, une partie en cours ; une queue sur le tapis.
  const bcoul = ["#e8e0c8", "#b02a1e", "#1f3f7a", "#d8a520", "#2a2a2a", "#7a2a7a", "#2e7a3a", "#c85a1e"];
  [[-0.5, 0.1], [0.42, 0.25], [0.5, 0.2], [0.5, 0.3], [0.58, 0.15], [0.58, 0.25], [0.58, 0.35], [-0.1, -0.3]].forEach(([bx, bz], i) => F.boule("peint", 0.03, { x: bx, y: hT + 0.04, z: bz, c: bcoul[i % bcoul.length], segs: 5 }));
  F.tube("bois", [[-1.22, hT + 0.1, 0.42, 0.012], [0.05, hT + 0.05, -0.26, 0.006]], { c: "#b58a54", cotes: 5 });
  F.sors();
}
export function lit(F, x, z, a, o = {}) {
  const { y = 0, drap = "#d9cdb4", couv = "#8a3a30" } = o;
  F.dans(x, y, z, 0, a, 0);
  // Le lit de fer : les deux têtes à barreaux, le sommier, le matelas, l'oreiller, la couverture.
  for (const [e, h] of [[-1, 1.14], [1, 0.8]]) {
    const zz = e * 1.0;
    for (const s of [-1, 1]) F.tube("fer", [[s * 0.5, 0, zz, 0.018], [s * 0.5, h, zz, 0.018]], { c: FER, cotes: 6 });
    F.tube("fer", lisser([[-0.5, h, zz, 0.014], [-0.3, h + 0.08, zz, 0.014], [0, h + 0.11, zz, 0.014], [0.3, h + 0.08, zz, 0.014], [0.5, h, zz, 0.014]], 3), { c: FER, cotes: 5 });
    F.tube("fer", [[-0.5, 0.36, zz, 0.012], [0.5, 0.36, zz, 0.012]], { c: FER, cotes: 5 });
    for (let k = -3; k <= 3; k += 1) F.tube("fer", [[k * 0.13, 0.36, zz, 0.006], [k * 0.13, h + 0.06 - Math.abs(k) * 0.018, zz, 0.006]], { c: FER, cotes: 4, bouts: false });
    F.boule("laiton", 0.03, { x: 0.5, y: h + 0.02, z: zz, c: LAITON, segs: 5 });
    F.boule("laiton", 0.03, { x: -0.5, y: h + 0.02, z: zz, c: LAITON, segs: 5 });
  }
  for (const s of [-1, 1]) F.boite("fer", 0.03, 0.04, 2, { x: s * 0.49, y: 0.32, c: FER, ch: 0.003 });
  F.boite("mat", 0.96, 0.17, 1.94, { y: 0.44, c: drap, ch: 0.05 });
  F.boite("mat", 0.68, 0.11, 0.36, { y: 0.56, z: -0.76, ry: 0.04, c: "#ece6d2", ch: 0.05 });
  F.boite("mat", 1.02, 0.03, 1.32, { y: 0.54, z: 0.28, c: couv, ch: 0.012 });
  for (const s of [-1, 1]) F.boite("mat", 0.02, 0.32, 1.32, { x: s * 0.52, y: 0.39, z: 0.28, c: nuance(couv, 0.86), ch: 0.006 });
  F.boite("mat", 1.03, 0.032, 0.14, { y: 0.545, z: -0.3, c: "#ece6d2", ch: 0.01 });
  F.sors();
}
export function commode(F, x, z, a, o = {}) {
  const { y = 0, c = BOIS3, broc = true } = o;
  F.dans(x, y, z, 0, a, 0);
  F.boite("bois", 0.96, 0.82, 0.46, { y: 0.41, c: nuance(c, 0.86), ch: 0.016 });
  F.boite("bois", 1.02, 0.03, 0.5, { y: 0.84, c: nuance(c, 1.12), ch: 0.008 });
  for (let k = 0; k < 3; k += 1) {
    F.boite("bois", 0.86, 0.21, 0.018, { y: 0.17 + k * 0.245, z: 0.235, c, ch: 0.008 });
    for (const s of [-1, 1]) F.boule("laiton", 0.014, { x: s * 0.24, y: 0.17 + k * 0.245, z: 0.25, c: LAITON, segs: 4 });
  }
  if (broc) {
    // La cuvette, le broc, le petit miroir.
    F.tour("mat", [[0.08, 0.86, "#ece6d8"], [0.17, 0.92, "#ece6d8"], [0.14, 0.91, "#b8c4c0"], [0, 0.89, "#b8c4c0"]], { segs: 14 });
    F.tour("mat", [[0.06, 0.86, "#ece6d8"], [0.08, 0.96, "#ece6d8"], [0.05, 1.06, "#ece6d8"], [0.06, 1.12, "#ece6d8"]], { x: 0.33, segs: 10 });
    F.boite("bois", 0.46, 0.56, 0.03, { y: 1.28, z: -0.19, c: nuance(c, 0.92), ch: 0.01 });
    F.boite("verre", 0.38, 0.48, 0.008, { y: 1.28, z: -0.17, c: "#b8c8c8", ch: 0 });
  }
  F.sors();
}
export function poeleVentru(F, x, z, o = {}) {
  const { y = 0, tuyau = 3.4, fonte = FER } = o;
  F.dans(x, y, z);
  F.boite("fer", 0.72, 0.03, 0.72, { y: 0.015, c: "#4a4034", ch: 0.004 });
  for (let k = 0; k < 4; k += 1) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4; F.tube("fer", lisser([[Math.cos(a) * 0.2, 0.2, Math.sin(a) * 0.2, 0.02], [Math.cos(a) * 0.27, 0.08, Math.sin(a) * 0.27, 0.016], [Math.cos(a) * 0.3, 0.02, Math.sin(a) * 0.3, 0.02]], 2), { c: FER, cotes: 5 }); }
  F.tour("fer", [[0.2, 0.18, fonte, true], [0.28, 0.24, fonte], [0.34, 0.5, fonte], [0.3, 0.76, fonte], [0.34, 0.8, "#4a4a50", true], [0.34, 0.84, "#4a4a50", true], [0.2, 0.86, FER], [0.17, 1, FER], [0.2, 1.06, "#4a4a50", true], [0.08, 1.1, FER, true]], { segs: 16 });
  // La porte rougeoyante, le tuyau.
  F.boite("lueur", 0.14, 0.12, 0.02, { y: 0.48, z: 0.33, c: "#ff8a3a", ch: 0.004 });
  F.boite("fer", 0.2, 0.18, 0.02, { y: 0.48, z: 0.31, c: "#3a3a3e", ch: 0.004 });
  F.tube("fer", [[0, 1.08, 0, 0.078], [0, 1.08 + tuyau, 0, 0.078]], { c: "#33343a", cotes: 10, bouts: false });
  for (let k = 1; k < tuyau / 0.9; k += 1) F.anneau("fer", 0.086, 0.07, 0.02, { y: 1.08 + k * 0.9, axe: "y", c: "#1f2024", segs: 10 });
  F.sors();
}
export function tonneauB(F, x, y, z, o = {}) {
  const { c = "#7a5634", couche = false, a = 0 } = o;
  F.dans(x, y, z, couche ? Math.PI / 2 : 0, a, 0);
  const H = 0.82;
  const y0 = couche ? -H / 2 : 0;
  // Le fond du bas aussi : couché, il se voit.
  F.tour("bois", [[0, y0, "#513822"], [0.22, y0, "#513822", true], [0.26, y0, nuance(c, 0.86), true], [0.32, y0 + 0.2, c], [0.335, y0 + H / 2, c], [0.32, y0 + H - 0.2, c], [0.26, y0 + H, nuance(c, 0.86), true], [0.22, y0 + H + 0.005, "#513822", true], [0, y0 + H + 0.005, "#513822"]], { segs: 18 });
  for (const q of [0.1, 0.28, H - 0.28, H - 0.1]) {
    const r = 0.26 + Math.sin((q / H) * Math.PI) * 0.078;
    F.anneau("fer", r + 0.006, r - 0.006, 0.028, { y: y0 + q, axe: "y", c: FER, segs: 20 });
  }
  F.sors();
}
export function caisseB(F, x, y, z, s = 0.7, a = 0, c = "#a57d4e") {
  F.dans(x, y + s / 2, z, 0, a, 0);
  F.boite("bois", s, s, s, { c: nuance(c, 0.86), ch: 0.006 });
  // Les planches croisées, en vraie épaisseur.
  for (const k of [-1, 1]) {
    F.boite("bois", s + 0.01, 0.07, 0.022, { y: k * (s / 2 - 0.035), z: s / 2 + 0.002, c, ch: 0.004 });
    F.boite("bois", s + 0.01, 0.07, 0.022, { y: k * (s / 2 - 0.035), z: -s / 2 - 0.002, c, ch: 0.004 });
    F.boite("bois", 0.022, 0.07, s + 0.01, { x: k * (s / 2 + 0.002), y: s / 2 - 0.035, c, fil: "z", ch: 0.004 });
    F.boite("bois", 0.07, s + 0.01, 0.022, { x: k * (s / 2 - 0.035), z: s / 2 + 0.002, c, fil: "y", ch: 0.004 });
  }
  F.poutre("bois", [-s / 2 + 0.04, -s / 2 + 0.04, s / 2 + 0.008], [s / 2 - 0.04, s / 2 - 0.04, s / 2 + 0.008], 0.018, 0.07, { c: nuance(c, 1.08), ch: 0.004 });
  F.sors();
}
export function crane(F, x, y, z, a) {
  F.dans(x, y, z, 0, a, 0);
  F.boite("bois", 0.5, 0.56, 0.04, { c: BOIS2, ch: 0.012 });
  F.tour("mat", [[0.035, -0.28, "#d9cfb6"], [0.08, -0.2, "#d9cfb6"], [0.1, -0.02, "#e2d9c2"], [0.12, 0.08, "#e2d9c2"], [0.07, 0.16, "#e2d9c2"]], { z: 0.1, segs: 8 });
  for (const s of [-1, 1]) {
    F.boule("noir", 0.03, { x: s * 0.06, y: 0.06, z: 0.2, c: "#100c08", segs: 4 });
    F.tube("mat", lisser([[s * 0.08, 0.12, 0.1, 0.035], [s * 0.34, 0.14, 0.1, 0.025], [s * 0.6, 0.28, 0.08, 0.016], [s * 0.72, 0.5, 0.05, 0.004]], 3), { c: "#d9cdae", cotes: 6 });
  }
  F.sors();
}
export function banquette(F, x1, z1, x2, z2, o = {}) {
  const { y = 0, c = BOIS2, tissu = "#6e2428" } = o;
  const L = Math.hypot(x2 - x1, z2 - z1);
  const a = Math.atan2(-(z2 - z1), x2 - x1);
  F.dans((x1 + x2) / 2, y, (z1 + z2) / 2, 0, a, 0);
  F.boite("bois", L, 0.38, 0.5, { y: 0.19, c, ch: 0.014 });
  F.boite("mat", L - 0.04, 0.09, 0.48, { y: 0.42, c: tissu, ch: 0.03 });
  F.boite("bois", L, 0.56, 0.05, { y: 0.74, z: -0.25, c, ch: 0.012 });
  const n = Math.max(1, Math.round(L / 0.6));
  for (let k = 0; k < n; k += 1) F.boite("mat", L / n - 0.03, 0.46, 0.07, { x: -L / 2 + ((k + 0.5) * L) / n, y: 0.73, z: -0.2, c: tissu, ch: 0.03 });
  F.sors();
}
