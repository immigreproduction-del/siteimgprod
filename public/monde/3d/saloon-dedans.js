/* Armadillo en 3D — l'intérieur du saloon, relevé sur le modèle du vrai bâtiment et agencé d'après une visite filmée du jeu : la grande salle à double hauteur et sa charpente, la galerie en U à médaillons, son coin salon et ses trophées, l'escalier en L et son tapis, le piano dans son angle, le bar en C et son arrière-bar à trois arches, la salle de bain sous la galerie ; dans l'aile, la réserve en planches, la chambre du barman, la salle de poker ; à l'étage, trois chambres.
   Le repère est celui du saloon (S_MURS, plan.js), le plancher à y = 0. Les cinq portes du dehors mènent chacune au bon endroit : les battants, la porte du sud, celle de derrière, et à l'étage celles des deux balcons. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, nouvellesMatieres } from "./fabrique.js";
import * as Mo from "./mobilier.js";
import * as V from "./vaisselle.js";
import { creerFigurant, DOSSIER_CHAISE, regardPassant } from "./perso.js";
import { prepare, solSous, dedans } from "./physique.js";
import { SALOON } from "./plan.js";
import { VIE, REGLAGES_VIE } from "./directeur.js";

export const H1 = 3.12, HT = 6.2;    // le plancher de l'étage, le haut des murs
const D = SALOON.m;
const MURS = D.murs;
const rectM = (x1, z1, x2, z2) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];

// Le papier peint : un damas sombre, peint une fois, qui se répète.
export const papier = (fond, motif) => {
  const t = K.peinture(512, 512, (g, W) => {
    g.fillStyle = fond;
    g.fillRect(0, 0, W, W);
    g.fillStyle = motif;
    const fleur = (cx, cy, s) => {
      g.save();
      g.translate(cx, cy);
      g.scale(s, s);
      for (let k = 0; k < 2; k += 1) {
        g.beginPath();
        g.moveTo(0, -56);
        g.bezierCurveTo(30, -44, 30, -14, 0, 0);
        g.bezierCurveTo(-30, -14, -30, -44, 0, -56);
        g.fill();
        g.scale(1, -1);
      }
      for (const q of [-1, 1]) {
        g.beginPath();
        g.moveTo(0, 0);
        g.bezierCurveTo(q * 22, -18, q * 52, -14, q * 58, 6);
        g.bezierCurveTo(q * 40, 2, q * 18, 12, 0, 0);
        g.fill();
        g.beginPath();
        g.arc(q * 34, 26, 7, 0, 6.28);
        g.fill();
        g.arc(q * 34, -32, 5, 0, 6.28);
        g.fill();
      }
      g.restore();
    };
    fleur(128, 128, 1);
    fleur(384, 384, 1);
    fleur(384, 128, 0.62);
    fleur(128, 384, 0.62);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 0.82, 1 / 0.82);
  return t;
};

// Ce qu'on voit par les fenêtres : la rue et le désert, à contre-jour, un peu brûlés.
export const leDehors = () => K.peinture(2048, 1024, (g, W, H) => {
  const c = g.createLinearGradient(0, 0, 0, H * 0.72);
  c.addColorStop(0, "#8fb6cf");
  c.addColorStop(0.7, "#e4dcc4");
  c.addColorStop(1, "#f7e7c6");
  g.fillStyle = c;
  g.fillRect(0, 0, W, H);
  g.filter = "blur(3px)";
  g.fillStyle = "#c9a07a";
  g.beginPath();
  g.moveTo(0, H * 0.72);
  for (const [x, y] of [[160, 0.6], [330, 0.6], [420, 0.7], [760, 0.71], [860, 0.56], [1110, 0.55], [1200, 0.7], [1560, 0.72], [1680, 0.62], [1880, 0.61], [2048, 0.7]]) g.lineTo(x, H * y);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fill();
  g.fillStyle = "#dcbd90";
  g.fillRect(0, H * 0.74, W, H * 0.3);
  // Les façades d'en face.
  for (const [x, l, h, teinte] of [[90, 240, 0.28, "#a8835e"], [470, 300, 0.2, "#8f6c4c"], [1010, 260, 0.3, "#b08c64"], [1420, 200, 0.2, "#97704e"], [1760, 240, 0.26, "#a27c58"]]) {
    g.fillStyle = teinte;
    g.fillRect(x, H * (0.74 - h), l, H * h);
    g.fillStyle = "#5a4230";
    g.fillRect(x - 8, H * (0.74 - h * 0.42), l + 16, 10);
    for (let k = 0; k < 3; k += 1) g.fillRect(x + 30 + k * (l - 80) * 0.5, H * (0.74 - h * 0.86), 26, H * h * 0.3);
  }
  g.filter = "none";
});
// Un tableau : un paysage dans un grand cadre doré, ou une affiche.
const paysage = () => K.peinture(640, 360, (g, W, H) => {
  const c = g.createLinearGradient(0, 0, 0, H);
  c.addColorStop(0, "#5d8fb0");
  c.addColorStop(0.55, "#f0c78c");
  c.addColorStop(0.62, "#d8884a");
  c.addColorStop(1, "#8c4a26");
  g.fillStyle = c;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#a04e2a";
  g.beginPath();
  g.moveTo(0, 230);
  g.lineTo(90, 150);
  g.lineTo(190, 150);
  g.lineTo(240, 215);
  g.lineTo(380, 225);
  g.lineTo(430, 130);
  g.lineTo(560, 130);
  g.lineTo(620, 220);
  g.lineTo(W, 235);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fill();
  g.fillStyle = "#7c3a20";
  g.fillRect(0, 262, W, 100);
  g.fillStyle = "#3a5a3a";
  for (const [x, y, s] of [[80, 280, 1], [530, 300, 1.3], [320, 310, 0.7]]) {
    g.fillRect(x - 5 * s, y - 50 * s, 10 * s, 60 * s);
    g.fillRect(x - 22 * s, y - 34 * s, 8 * s, 22 * s);
    g.fillRect(x - 22 * s, y - 18 * s, 22 * s, 7 * s);
    g.fillRect(x + 14 * s, y - 42 * s, 8 * s, 26 * s);
    g.fillRect(x, y - 22 * s, 22 * s, 7 * s);
  }
});
const affiche = (titre, lignes, fond = "#e6d8b6", encre = "#2a1a10") => K.peinture(320, 420, (g, W, H) => {
  g.fillStyle = fond;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = encre;
  g.lineWidth = 5;
  g.strokeRect(10, 10, W - 20, H - 20);
  g.fillStyle = encre;
  g.textAlign = "center";
  g.font = `700 54px ${K.POLICE}`;
  g.fillText(titre, W / 2, 80);
  g.font = `400 30px ${K.POLICE}`;
  lignes.forEach((l, i) => g.fillText(l, W / 2, 140 + i * 42));
});

// Un plancher : des lames coupées juste sur le contour, leurs joints dessinés dans le plan.
export const lames = (Fb, poly, y, c, sens = "x") => {
    const P = sens === "x" ? poly : poly.map(([x, z]) => [z, x]);
    const LL = 0.2, n = P.length;
    const vs = P.map((q) => q[1]);
    const v0 = Math.min(...vs), v1 = Math.max(...vs);
    const coupes = (v) => {
      const out = [];
      for (let i = 0; i < n; i += 1) {
        const a = P[i], b = P[(i + 1) % n];
        if (a[1] > v !== b[1] > v) out.push(a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]));
      }
      return out.sort((p, q) => p - q);
    };
    const pose = (ua, ub, ud, uc, va, vb, couleur, yy) => {
      const P3 = (u, v) => (sens === "x" ? [u, yy, v] : [v, yy, u]);
      const q = [P3(ua, va), P3(ub, vb), P3(uc, vb), P3(ud, va)];
      const U = [[ua, va], [ub, vb], [uc, vb], [ud, va]];
      const cc = [couleur[0] * 1.6, couleur[1] * 1.6, couleur[2] * 1.6];
      if (sens === "x") Fb.quad("plancher", q[0], q[1], q[2], q[3], cc, U);
      else Fb.quad("plancher", q[0], q[3], q[2], q[1], cc, [U[0], U[3], U[2], U[1]]);
    };
    let r = 0;
    const JOINT = 0.012, sombre = [c[0] * 0.42, c[1] * 0.4, c[2] * 0.38];
    for (let v = v0; v < v1 - 0.01; v += LL, r += 1) {
      const va = v + JOINT, vb = Math.min(v + LL, v1), vm = (va + vb) / 2;
      const M = coupes(vm);
      let A = coupes(va), B = coupes(vb - 0.001), Z = coupes(v + 0.001);
      if (A.length !== M.length) A = M;
      if (B.length !== M.length) B = M;
      if (Z.length !== M.length) Z = A;
      for (let i = 0; i + 1 < M.length; i += 2) {
        pose(Z[i], A[i], Z[i + 1], A[i + 1], v, va, sombre, y);
        const pas = 2.9 + ((r * 0.61) % 1) * 1.4, dec = ((r * 0.37) % 1) * pas;
        const uMin = Math.min(A[i], B[i]), uMax = Math.max(A[i + 1], B[i + 1]);
        for (let u = Math.floor((uMin - dec) / pas) * pas + dec, k = 0; u < uMax; u += pas, k += 1) {
          const a0 = Math.max(A[i], u + 0.006), a1 = Math.min(A[i + 1], u + pas - 0.006);
          const b0 = Math.max(B[i], u + 0.006), b1 = Math.min(B[i + 1], u + pas - 0.006);
          if (a1 <= a0 && b1 <= b0) continue;
          const hasard = ((Math.sin(r * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1;
          const t = 0.8 + hasard * 0.34;
          pose(a0, b0, Math.max(a0, a1), Math.max(b0, b1), va, vb, [c[0] * t, c[1] * t * (0.97 + hasard * 0.05), c[2] * t], y);
          const j = u + pas;
          if (j > uMin && j < uMax) pose(Math.min(A[i + 1], Math.max(A[i], j - 0.006)), Math.min(B[i + 1], Math.max(B[i], j - 0.006)), Math.max(A[i], Math.min(A[i + 1], j + 0.006)), Math.max(B[i], Math.min(B[i + 1], j + 0.006)), va, vb, sombre, y);
        }
      }
    }
  };

// Les panneaux du parapet : sombres, un médaillon doré et sa rosace.
const medaillon = () => K.peinture(256, 180, (g, W, H) => {
  g.fillStyle = "#2c231b";
  g.fillRect(0, 0, W, H);
  g.strokeStyle = "#4a3a28";
  g.lineWidth = 6;
  g.strokeRect(9, 9, W - 18, H - 18);
  const cx = W / 2, cy = H / 2, R = H * 0.36;
  g.strokeStyle = "#b79a58";
  g.lineWidth = 5;
  g.beginPath();
  g.arc(cx, cy, R, 0, 6.3);
  g.stroke();
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(cx, cy, R * 0.84, 0, 6.3);
  g.stroke();
  for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * 6.283, x = cx + Math.cos(a) * R * 0.34, y = cy + Math.sin(a) * R * 0.34;
    g.fillStyle = "#b79a58";
    g.beginPath();
    g.arc(x, y, R * 0.27, 0, 6.3);
    g.fill();
    g.fillStyle = "#2c231b";
    g.beginPath();
    g.arc(x, y, R * 0.12, 0, 6.3);
    g.fill();
  }
});
// Le tapis de l'escalier et de la galerie : clair, semé de losanges sombres.
const motifTapis = () => {
  const t = K.peinture(256, 256, (g, W) => {
    const fond = "#8d8068", c = W / 4;
    g.fillStyle = fond;
    g.fillRect(0, 0, W, W);
    const los = (x, y, r, teinte) => { g.fillStyle = teinte; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); g.fill(); };
    for (let i = 0; i < 5; i += 1) for (let j = 0; j < 5; j += 1) {
      los(i * c + c / 2, j * c + c / 2, c * 0.46, "#2a1714");
      los(i * c + c / 2, j * c + c / 2, c * 0.32, "#642a24");
      los(i * c + c / 2, j * c + c / 2, c * 0.12, fond);
      los(i * c, j * c, c * 0.1, "#2a1714");
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
// Le panneau de l'arche du milieu : une toile chaude, drapée.
const toileChaude = () => K.peinture(480, 320, (g, W, H) => {
  const c = g.createLinearGradient(0, 0, W, H);
  c.addColorStop(0, "#4a2414");
  c.addColorStop(1, "#8a4a24");
  g.fillStyle = c;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#7a2420";
  g.beginPath();
  g.moveTo(30, H - 30);
  g.quadraticCurveTo(110, H - 120, 240, H - 96);
  g.quadraticCurveTo(360, H - 74, W - 30, H - 118);
  g.lineTo(W - 30, H - 30);
  g.closePath();
  g.fill();
  g.fillStyle = "#e4c8a0";
  g.beginPath();
  g.moveTo(90, H - 118);
  g.quadraticCurveTo(190, H - 190, 300, H - 132);
  g.quadraticCurveTo(370, H - 104, 410, H - 118);
  g.quadraticCurveTo(300, H - 86, 90, H - 118);
  g.fill();
  g.beginPath();
  g.arc(92, H - 136, 22, 0, 6.3);
  g.fill();
});
// L'affiche du mur de l'ouest : un cavalier, sur fond bleu nuit.
const cavalier = () => K.peinture(300, 400, (g, W, H) => {
  g.fillStyle = "#2c3548";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#c8c0a4";
  g.font = `700 34px ${K.POLICE}`;
  g.textAlign = "center";
  g.fillText("RODEO", W / 2, 50);
  g.fillText("ARMADILLO", W / 2, H - 28, W - 30);
  g.fillStyle = "#c8c0a4";
  g.beginPath();
  g.ellipse(150, 220, 70, 34, -0.2, 0, 6.3);
  g.fill();
  g.beginPath();
  g.moveTo(205, 195);
  g.lineTo(250, 140);
  g.lineTo(268, 158);
  g.lineTo(226, 220);
  g.closePath();
  g.fill();
  for (const [x0, x1] of [[100, 76], [122, 118], [178, 196], [200, 232]]) g.fillRect(Math.min(x0, x1), 236, Math.abs(x1 - x0) + 12, 76);
  g.beginPath();
  g.moveTo(84, 200);
  g.quadraticCurveTo(44, 214, 52, 268);
  g.lineTo(66, 262);
  g.quadraticCurveTo(66, 228, 96, 216);
  g.closePath();
  g.fill();
  g.fillRect(138, 118, 26, 74);
  g.beginPath();
  g.arc(151, 100, 18, 0, 6.3);
  g.fill();
  g.fillRect(126, 84, 50, 7);
});
// Le tableau d'affichage, à côté de la fenêtre du sud.
const affichage = () => K.peinture(400, 340, (g, W, H) => {
  g.fillStyle = "#6a5236";
  g.fillRect(0, 0, W, H);
  for (const [x, y, w, h, c] of [[24, 22, 120, 150, "#d9cfb2"], [162, 34, 96, 118, "#c8ba96"], [278, 18, 100, 138, "#e0d6ba"], [40, 190, 150, 124, "#cfc4a4"], [212, 176, 158, 138, "#d9cfb2"]]) {
    g.fillStyle = c;
    g.fillRect(x, y, w, h);
    g.fillStyle = "#3a2c1c";
    g.font = `700 22px ${K.POLICE}`;
    g.fillText("ARMADILLO", x + 8, y + 26, w - 16);
    for (let k = 0; k < 4; k += 1) g.fillRect(x + 10, y + 42 + k * 18, w - 20 - (k % 3) * 12, 5);
  }
});

// Un portrait dans son ovale, et un autre paysage : les cadres ne montrent pas tous la même chose.
const portrait = () => K.peinture(300, 400, (g, W, H) => {
  g.fillStyle = "#2a1c12";
  g.fillRect(0, 0, W, H);
  const c = g.createRadialGradient(W / 2, H * 0.42, 20, W / 2, H * 0.42, H * 0.55);
  c.addColorStop(0, "#c8a878");
  c.addColorStop(1, "#5a3e24");
  g.fillStyle = c;
  g.beginPath();
  g.ellipse(W / 2, H / 2, W * 0.42, H * 0.44, 0, 0, 6.3);
  g.fill();
  g.fillStyle = "#2e1c12";
  g.beginPath();
  g.ellipse(W / 2, H * 0.36, W * 0.17, H * 0.15, 0, 0, 6.3);
  g.fill();
  g.beginPath();
  g.moveTo(W * 0.2, H * 0.86);
  g.quadraticCurveTo(W * 0.24, H * 0.52, W / 2, H * 0.5);
  g.quadraticCurveTo(W * 0.76, H * 0.52, W * 0.8, H * 0.86);
  g.closePath();
  g.fill();
  g.fillStyle = "#dcb890";
  g.beginPath();
  g.ellipse(W / 2, H * 0.38, W * 0.115, H * 0.11, 0, 0, 6.3);
  g.fill();
});
const falaises = () => K.peinture(640, 400, (g, W, H) => {
  const c = g.createLinearGradient(0, 0, 0, H);
  c.addColorStop(0, "#d9a066");
  c.addColorStop(0.5, "#e8c48e");
  c.addColorStop(1, "#6a4426");
  g.fillStyle = c;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#8a4a2a";
  g.beginPath();
  g.moveTo(0, 270);
  for (const [x, y] of [[80, 262], [110, 120], [230, 112], [260, 250], [410, 262], [440, 170], [540, 164], [570, 256], [640, 268]]) g.lineTo(x, y);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.fill();
  g.fillStyle = "#5a3018";
  g.fillRect(0, 300, W, 100);
});

/* Les murs, les ouvertures, la galerie, l'escalier, le bar, l'arrière-bar, la charpente et les cloisons sont relevés sur le modèle du vrai bâtiment. Ses cotes ont leur plancher à 0,44 m : Y() les ramène au nôtre.
   Le modèle n'a ni meubles ni couleurs. Leur place et leurs teintes viennent d'une visite filmée du jeu (voir l'historique du dépôt), lue sur des images très sombres : les teintes restent à peu près, et la chambre du barman, qu'on ne voit pas, est imaginée. */
const Y = (y) => y - 0.44;
/* Une matière transparente à deux faces (un rai de lumière) : three la dessine en deux fois, le dos puis la face, et recalcule son programme avant
   chacune (needsUpdate). Dix-neuf rais au saloon : trente-huit recalculs à chaque image, le tiers de ce que coûte la pièce au processeur. Ici, deux
   matières, l'une pour le dos, l'autre pour la face, et chaque géométrie en deux groupes (geoDosPuisFace) : three les range l'un après l'autre,
   dans cet ordre. Les mêmes dessins, dans le même ordre, avec les mêmes programmes : la même image, au pixel près, sans rien recalculer. */
export function dosPuisFace(mat) {
  const dos = mat.clone(), face = mat.clone();
  dos.side = THREE.BackSide;
  face.side = THREE.FrontSide;
  return [dos, face];
}
export function geoDosPuisFace(geo) {
  geo.clearGroups();
  geo.addGroup(0, Infinity, 0);
  geo.addGroup(0, Infinity, 1);
  return geo;
}
const H_CAILLEBOTIS = 0.4;    // l'estrade du barman : à 40 cm, le comptoir ne lui arrive plus qu'à la taille
const XO = -7.97, ZN = -11.23, ZS = 6.81;    // les murs de la salle ; à l'est, la cloison de l'aile
const XE = 5.04;
const GX = 2.73, GN = -8.61, GS = 2.03, GO = -1.65;    // les bords de la galerie autour du vide, et où le 2e vol arrive
const prof = (l) => l.map(([r, y]) => [r, Y(y)]);
const PR_COLONNE = prof([[0.05, 0.76], [0.09, 1.0], [0.05, 1.24], [0.09, 1.3], [0.09, 1.46], [0.1, 1.68], [0.06, 1.94], [0.08, 2.4], [0.06, 2.86]]);
const PR_PILASTRE = prof([[0.05, 0.74], [0.09, 0.98], [0.05, 1.2], [0.085, 1.28], [0.085, 1.42]]);
const B1 = "#452612", B2 = "#5a3419", BD = "#6f4424", BS = "#2f1a0d", BM = "#6d4326", BH = "#54321d";

export function construireSaloon(p) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#150c07");
  const dessous = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshBasicMaterial({ color: "#20130c" }));
  dessous.rotation.x = -Math.PI / 2;
  dessous.position.y = -0.2;
  scene.add(dessous);

  const lampes = [], rais = [], occultants = [], solidesL = [];
  const R = (x1, z1, x2, z2, y0, y1, nom) => solidesL.push({ poly: rectM(Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2)), y0, y1, nom });
  const bande = (a, b, e, y0, y1, nom) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * e * 0.5, nz = ((b[0] - a[0]) / l) * e * 0.5;
    solidesL.push({ poly: [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y0, y1, nom });
  };
  const lampe = (x, y, z, r, i, phase, c = [1, 0.7, 0.4]) => lampes.push({ x, y, z, r, c, i, phase });
  // Une chaise : on peut monter dessus. Le dessus de son assise, une empreinte à sa mesure.
  // Chacune est notée dans sieges, avec la table qu'elle regarde : on peut s'y asseoir (voir envies.js). Le dossier est à l'arrière : on regarde vers (sin a, cos a).
  const sieges = [];
  const chaiseS = (F, x, z, a, o = {}) => {
    const y = o.y ?? 0;
    Mo.chaise(F, x, z, a, o);
    R(x - 0.25, z - 0.25, x + 0.25, z + 0.25, y, y + 0.585, "chaise");
    sieges.push({ x, z, y: y + 0.585, a, table: o.table || null });
  };
  const tVert = papier("#7d7d52", "#5c5e3a"), tRouge = papier("#5a1c1a", "#7a2e28"), tMed = medaillon(), tTapis = motifTapis();
  const mTapis = () => K.toon("#ffffff", { map: tTapis, vertexColors: true, rugueux: 0.92, encreOk: 0.25, pied: 0, garde: 1 });
  const tDehors = leDehors();
  const jour = new THREE.MeshBasicMaterial({ color: "#ffffff", map: tDehors });
  const mRai = new THREE.MeshBasicMaterial({ color: "#ffdba6", vertexColors: true, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  mRai.userData.fort = 0.07;
  mRai.vertexColors = false;
  mRai.map = K.peinture(64, 64, (g, W, H) => {
    const im = g.createImageData(W, H);
    for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
      const u = (x + 0.5) / W, v = (y + 0.5) / H;
      const k = Math.pow(Math.sin(Math.PI * u), 1.4) * Math.pow(Math.sin(Math.PI * Math.min(1, v * 0.56 + 0.44)), 1.1) * Math.min(1, v * 6);
      const q = (y * W + x) * 4, n = Math.round(k * 255);
      im.data[q] = n; im.data[q + 1] = n; im.data[q + 2] = n; im.data[q + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  });
  mRai.map.flipY = false;
  // Le dos, puis la face (dosPuisFace) : ce sont elles que l'heure règle (main.js, lumieresDedans).
  const mRais = dosPuisFace(mRai);
  rais.push(...mRais);

  const grain = K.grainBois();
  const mPlancher = () => K.toon("#ffffff", { vertexColors: true, map: grain.map, relief: grain.relief, rugueux: 0.3, encreOk: 0.42, pied: 0 });
  // Un groupe qui s'efface d'un bloc, avec ses matières à lui.
  const groupes = [];
  const nouveau = (nom, poly, h, sous = false, extra = {}) => {
    const q = { nom, poly, h, sous, F: new Fabrique(), mats: nouvellesMatieres(), legers: [], ...extra };
    q.mats.plancher = mPlancher();
    q.mats.papierVert = K.toon("#ffffff", { map: tVert, vertexColors: true, rugueux: 0.86, encreOk: 0.4, pied: 0, garde: 1 });
    q.mats.papierRouge = K.toon("#ffffff", { map: tRouge, vertexColors: true, rugueux: 0.86, encreOk: 0.4, pied: 0, garde: 1 });
    q.mats.medaillon = K.toon("#ffffff", { map: tMed, vertexColors: true, rugueux: 0.5, encreOk: 0.3, pied: 0, garde: 1 });
    q.mats.tapis = mTapis();
    groupes.push(q);
    return q;
  };
  const Q = (nom) => groupes.find((g) => g.nom === nom);
  const socle = new Fabrique();    // ce qui ne s'efface jamais : le plancher, le bar, l'escalier, le mobilier
  const polyBande = (a, b, e) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * e, nz = ((b[0] - a[0]) / l) * e;
    return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
  };

  // ---------------------------------------------------------------------------------------- les pièces de menuiserie
  const aire = (P) => P.reduce((s, q, i) => { const r = P[(i + 1) % P.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0);
  // Un contour au sol, monté de y0 à y1 : le dessus du bar, ses retours arrondis.
  const prisme = (F, cle, poly, y0, y1, c, o = {}) => {
    const P = aire(poly) > 0 ? [...poly].reverse() : poly;
    const { dessus = c, fil = "x" } = o;
    for (let i = 0; i < P.length; i += 1) {
      const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      F.quad(cle, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], c, [[0, 0], [L, 0], [L, y1 - y0], [0, y1 - y0]]);
    }
    const tri = THREE.ShapeUtils.triangulateShape(P.map((q) => new THREE.Vector2(q[0], q[1])), []);
    const uv = (q) => (fil === "x" ? [q[0], q[1]] : [q[1], q[0]]);
    for (const [i, j, k] of tri) {
      let A = P[i], B = P[j], C = P[k];
      if ((B[1] - A[1]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[1] - A[1]) < 0) [B, C] = [C, B];
      F.quad(cle, [A[0], y1, A[1]], [B[0], y1, B[1]], [C[0], y1, C[1]], [C[0], y1, C[1]], dessus, [uv(A), uv(B), uv(C), uv(C)]);
    }
  };
  const arc = (c, r, a0, a1, n = 8) => Array.from({ length: n + 1 }, (_, k) => { const t = a0 + ((a1 - a0) * k) / n; return [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]; });
  // Un bloc carré qui s'évase ou se resserre : les chapiteaux.
  const tronc = (F, x, z, y0, y1, r0, r1, c, plat = true) => {
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < 4; i += 1) {
      const a = P[(i + 1) % 4], b = P[i];
      F.quad("bois", [x + a[0] * r0, y0, z + a[1] * r0], [x + b[0] * r0, y0, z + b[1] * r0], [x + b[0] * r1, y1, z + b[1] * r1], [x + a[0] * r1, y1, z + a[1] * r1], c);
    }
    if (plat) F.quad("bois", [x - r1, y1, z - r1], [x - r1, y1, z + r1], [x + r1, y1, z + r1], [x + r1, y1, z - r1], c);
  };
  const fuseau = (F, x, z, pts, c, segs = 10) => F.tour("bois", pts.map(([r, y]) => [r, y, c]), { x, z, segs });
  // La colonne du bout du bar : base carrée, deux renflements, chapiteau jusque sous la poutre.
  const colonne = (F, x, z, y1 = Y(3.24), c = BM) => {
    F.boite("bois", 0.2, 0.2, 0.2, { x, y: 0.1, z, c, fil: "y", ch: 0.012 });
    fuseau(F, x, z, PR_COLONNE, c);
    tronc(F, x, z, Y(2.86), Y(3.0), 0.06, 0.1, c);
    F.boite("bois", 0.22, 0.16, 0.22, { x, y: Y(2.96), z, c: "#a89a78", ch: 0.02 });
    F.boite("bois", 0.2, y1 - Y(3.0), 0.2, { x, y: (Y(3.0) + y1) / 2, z, c, fil: "y", ch: 0.01 });
  };
  const pilastre = (F, x, z, c = B2) => {
    F.boite("bois", 0.2, 0.18, 0.2, { x, y: 0.11, z, c, fil: "y", ch: 0.012 });
    fuseau(F, x, z, PR_PILASTRE, c, 8);
    F.boite("bois", 0.2, 0.15, 0.2, { x, y: 0.9, z, c: "#a89a78", ch: 0.014 });
  };
  // Un poteau de rampe : bloc, col, renflement, chapiteau évasé. Il se déforme selon sa hauteur.
  const poteauR = (F, x, z, y0, y1, c = BM) => {
    const h = y1 - y0, t = (k) => y0 + h * k;
    tronc(F, x, z, t(0), t(0.25), 0.11, 0.09, c, false);
    fuseau(F, x, z, [[0.09, t(0.25)], [0.04, t(0.31)], [0.12, t(0.56)], [0.08, t(0.79)], [0.05, t(0.84)]], c, 10);
    tronc(F, x, z, t(0.84), t(0.98), 0.06, 0.12, c, false);
    F.boite("bois", 0.25, h * 0.03, 0.25, { x, y: t(0.985), z, c, ch: 0.006 });
  };
  const fuseauR = (F, x, z, yb, yt, c = BM) => fuseau(F, x, z, [[0.02, yb], [0.02, yb + 0.06], [0.055, yb + (yt - yb) * 0.2], [0.018, yt - 0.06], [0.04, yt]], c, 7);
  // Un panneau dont le haut suit la pente d'un vol d'escalier. Vu des deux côtés.
  const pente = (F, a, b, ya, yb, c = BH) => {
    F.quad("bois", [a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], yb, b[1]], [a[0], ya, a[1]], c);
    F.quad("bois", [b[0], 0, b[1]], [a[0], 0, a[1]], [a[0], ya, a[1]], [b[0], yb, b[1]], c);
    F.poutre("bois", [a[0], ya, a[1]], [b[0], yb, b[1]], 0.12, 0.12, { c: B2, ch: 0.012 });
  };
  // Les arcades de l'arrière-bar, dans le repère du mur : u le long, y en hauteur, w vers la salle.
  const arcade = (F, u0, u1, yN, yT, b, wf, wb, c, cB) => {
    const a = (u1 - u0) / 2, uc = (u0 + u1) / 2, n = 18;
    const pt = (k, ex = 0) => { const t = Math.PI - (Math.PI * k) / n; return [uc + (a + ex) * Math.cos(t), yN + (b + ex) * Math.sin(t)]; };
    for (let k = 0; k < n; k += 1) {
      const [p1, q1] = pt(k), [p2, q2] = pt(k + 1);
      F.quad("bois", [p1, q1, wf], [p2, q2, wf], [p2, yT, wf], [p1, yT, wf], c);
      F.quad("bois", [p1, q1, wf], [p1, q1, wb], [p2, q2, wb], [p2, q2, wf], nuance2(c, 0.72));
      const [r1, s1] = pt(k, 0.075), [r2, s2] = pt(k + 1, 0.075);
      F.quad("bois", [p1, q1, wf + 0.018], [p2, q2, wf + 0.018], [r2, s2, wf + 0.018], [r1, s1, wf + 0.018], cB);
    }
  };
  const nuance2 = (c, k) => { const q = new THREE.Color(c); return [q.r * k, q.g * k, q.b * k]; };
  // Un siège capitonné à dossier cintré, le dos à -z ; L : sa largeur.
  const siege = (F, x, z, ry, L, o = {}) => {
    const { y = 0, tissu = "#6e2428", capiton = "#3e1216", bois = "#2a1410", haut = 0.46, prof = 0.76 } = o;
    const demi = L / 2, zd = -prof / 2 + 0.07;
    const crete = (u) => 0.5 + haut * Math.pow(Math.max(0, 1 - (u / demi) ** 2), 0.55);
    F.dans(x, y, z, 0, ry, 0);
    for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) F.tube("bois", [[sx * (demi - 0.05), 0, sz * (prof / 2 - 0.05), 0.014], [sx * (demi - 0.07), 0.12, sz * (prof / 2 - 0.07), 0.028], [sx * (demi - 0.07), 0.22, sz * (prof / 2 - 0.07), 0.032]], { c: bois, cotes: 6 });
    F.boite("bois", L - 0.03, 0.09, prof - 0.05, { y: 0.24, c: bois, ch: 0.02 });
    F.boite("mat", L - 0.08, 0.13, prof - 0.08, { y: 0.35, z: 0.03, c: tissu, ch: 0.05 });
    const n = Math.max(8, Math.round(L / 0.07));
    const crete3 = [];
    for (let k = 0; k < n; k += 1) {
      const u0 = -demi + 0.04 + (k / n) * (L - 0.08), u1 = -demi + 0.04 + ((k + 1) / n) * (L - 0.08), m = (u0 + u1) / 2, h = crete(m);
      F.boite("mat", u1 - u0 + 0.002, h - 0.34, 0.12, { x: m, y: (h + 0.34) / 2, z: zd, c: tissu, ch: 0.002 });
      F.boite("bois", u1 - u0 + 0.002, h - 0.3, 0.05, { x: m, y: (h + 0.3) / 2, z: zd - 0.07, c: bois, ch: 0.004 });
      crete3.push([m, h + 0.01, zd, 0.022]);
    }
    F.tube("bois", crete3, { c: bois, cotes: 5 });
    // Les capitons.
    for (let r = 0; r < 5; r += 1) for (let u = -demi + 0.12 + (r % 2) * 0.09; u < demi - 0.08; u += 0.18) {
      const yc = 0.5 + r * 0.095;
      if (yc < crete(u) - 0.05) F.boite("mat", 0.022, 0.022, 0.012, { x: u, y: yc, z: zd + 0.062, c: capiton, ch: 0.004 });
    }
    // Les accoudoirs roulés.
    for (const s of [-1, 1]) {
      const xa = s * (demi - 0.05);
      F.tube("mat", [[xa, 0.56, prof / 2 - 0.04, 0.055], [xa, 0.58, 0, 0.055], [xa, 0.66, zd, 0.045]], { c: tissu, cotes: 7 });
      F.boite("mat", 0.07, 0.2, prof - 0.2, { x: xa, y: 0.44, z: 0.02, c: tissu, ch: 0.02 });
      F.boite("bois", 0.05, 0.3, 0.05, { x: xa, y: 0.42, z: prof / 2 - 0.05, c: bois, ch: 0.012 });
    }
    F.sors();
  };
  // Un canapé entre deux points : il regarde à gauche du sens a → b.
  const canape = (F, x1, z1, x2, z2, o = {}) => {
    const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz);
    siege(F, (x1 + x2) / 2, (z1 + z2) / 2, Math.atan2(dz / L, dx / L), L, o);
  };
  const fauteuil = (F, x, z, a, o = {}) => siege(F, x, z, a, 0.74, { tissu: "#7f7c4c", capiton: "#b5b08a", bois: "#3a2214", haut: 0.62, prof: 0.72, ...o });
  // Le lit des chambres : étroit, deux têtes de bois. La tête est à -z.
  const litBois = (F, x, z, a, o = {}) => {
    const { y = 0, couv = "#6f7a84" } = o;
    F.dans(x, y, z, 0, a, 0);
    F.boite("bois", 0.86, 0.16, 1.98, { y: 0.3, c: "#3f2715", ch: 0.012 });
    for (const [zz, h] of [[-1, 1.0], [1, 0.52]]) F.boite("bois", 0.92, h, 0.05, { y: h / 2, z: zz, c: "#3a2214", fil: "y", ch: 0.008 });
    F.boite("toile", 0.8, 0.14, 1.86, { y: 0.45, c: "#b9b3a0", ch: 0.04 });
    F.boite("mat", 0.84, 0.06, 1.2, { y: 0.53, z: 0.3, c: couv, ch: 0.03 });
    F.boite("toile", 0.62, 0.1, 0.34, { y: 0.57, z: -0.72, c: "#d9d3c0", ch: 0.04 });
    F.sors();
  };
  // Une ramure de bois de cerf, clouée. Dans le repère du mur : +z vers la pièce.
  const ramure = (F, x, y, z, ry, k = 1) => {
    const os = "#d9cfb6";
    F.dans(x, y, z, 0, ry, 0);
    F.boite("bois", 0.18 * k, 0.24 * k, 0.03, { z: 0.015, c: "#3a2214", ch: 0.008 });
    F.boite("mat", 0.1 * k, 0.18 * k, 0.08 * k, { z: 0.06 * k, y: -0.02 * k, c: os, ch: 0.02 });
    for (const s of [-1, 1]) {
      const T = (px, py, pz, r) => [px * s * k, py * k, pz * k, r * k];
      F.tube("mat", [T(0.04, 0.05, 0.06, 0.018), T(0.2, 0.16, 0.08, 0.016), T(0.36, 0.3, 0.1, 0.013), T(0.42, 0.5, 0.1, 0.007)], { c: os, cotes: 5 });
      F.tube("mat", [T(0.14, 0.12, 0.08, 0.012), T(0.16, 0.3, 0.1, 0.005)], { c: os, cotes: 4 });
      F.tube("mat", [T(0.28, 0.23, 0.09, 0.01), T(0.26, 0.42, 0.12, 0.004)], { c: os, cotes: 4 });
    }
    F.sors();
  };
  // Une tête de cerf naturalisée, sur sa plaque.
  const teteCerf = (F, x, y, z, ry) => {
    const poil = "#4a3424";
    F.dans(x, y, z, 0, ry, 0);
    F.boite("bois", 0.32, 0.42, 0.03, { z: 0.015, c: "#3a2214", ch: 0.01 });
    F.boite("mat", 0.2, 0.28, 0.24, { y: -0.04, z: 0.14, rx: 0.5, c: poil, ch: 0.05 });
    F.boite("mat", 0.16, 0.16, 0.26, { y: 0.02, z: 0.3, rx: 0.35, c: poil, ch: 0.05 });
    F.boite("noir", 0.06, 0.05, 0.03, { y: -0.04, z: 0.43, c: "#14100c", ch: 0.01 });
    for (const s of [-1, 1]) F.boite("mat", 0.12, 0.05, 0.03, { x: s * 0.13, y: 0.1, z: 0.2, rz: s * 0.4, c: poil, ch: 0.01 });
    F.sors();
    ramure(F, x + Math.sin(ry) * 0.16, y + 0.06, z + Math.cos(ry) * 0.16, ry, 0.82);
  };
  // Le lustre : un plateau rouge, une couronne de bois de cerf, des bougies, sa chaîne jusqu'au plafond.
  const lustreBois = (F, x, y, z, r, yHaut) => {
    const os = "#d9cfb6", bois = "#7a2c1c";
    F.dans(x, y, z);
    F.tour("bois", [[0.03, -0.1, bois], [0.36, -0.08, bois], [0.4, 0.02, bois], [0.14, 0.07, bois], [0.03, 0.09, bois]], { segs: 18 });
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2 + 0.2, c = Math.cos(a), s = Math.sin(a);
      const P = (d, h, e) => [c * d - s * e, h, s * d + c * e];
      F.tube("mat", [[...P(0.32, 0.02, 0), 0.046], [...P(r * 0.6, 0.05, 0.05), 0.036], [...P(r * 0.86, 0.24, 0.02), 0.024], [...P(r, 0.56, -0.05), 0.01]], { c: os, cotes: 6 });
      F.tube("mat", [[...P(r * 0.5, 0.05, 0.04), 0.022], [...P(r * 0.56, 0.36, 0.1), 0.008]], { c: os, cotes: 5 });
      F.tube("mat", [[...P(r * 0.74, 0.14, 0.03), 0.018], [...P(r * 0.72, 0.42, -0.06), 0.007]], { c: os, cotes: 5 });
      if (k % 2 === 0) {
        const [lx, ly, lz] = P(r * 0.6, 0.07, 0.05);
        F.tour("lueur", [[0.016, ly, "#e8dcc0"], [0.016, ly + 0.09, "#e8dcc0"], [0.02, ly + 0.1, "#ffe2a8"], [0.004, ly + 0.17, "#fff0c0"]], { x: lx, z: lz, segs: 6 });
      }
    }
    for (let k = 0; k < 4; k += 1) { const a = (k / 4) * Math.PI * 2 + 0.4; F.tube("fer", [[Math.cos(a) * 0.32, 0.03, Math.sin(a) * 0.32, 0.008], [0, 0.72, 0, 0.008]], { c: "#26262a", cotes: 4, bouts: false }); }
    F.tube("fer", [[0, 0.72, 0, 0.012], [0, yHaut - y, 0, 0.012]], { c: "#26262a", cotes: 4, bouts: false });
    F.sors();
  };
  // Une petite lampe à pétrole, posée sur un meuble.
  const lampeTable = (F, x, y, z, r = 4.4, i = 1.5) => {
    F.tour("laiton", [[0.055, y, "#b89a58"], [0.06, y + 0.02, "#b89a58"], [0.02, y + 0.07, "#b89a58"], [0.048, y + 0.12, "#c9a14e"], [0.02, y + 0.16, "#c9a14e"]], { x, z, segs: 8 });
    F.tour("lueur", [[0.02, y + 0.16, "#ffe2a8"], [0.042, y + 0.22, "#fff0c0"], [0.018, y + 0.33, "#ffd490"]], { x, z, segs: 14 });
    lampe(x, y + 0.3, z, r, i, 5 + x);
  };
  // Un tapis : sa bordure sombre, son motif. y : le plancher sous lui.
  const tapisRect = (F, x0, z0, x1, z1, y, b = 0.1) => {
    F.boite("mat", x1 - x0, 0.006, z1 - z0, { x: (x0 + x1) / 2, y: y + 0.004, z: (z0 + z1) / 2, c: "#2a1714", ch: 0.001 });
    const a = x0 + b, c = x1 - b, d = z0 + b, e = z1 - b, yy = y + 0.009;
    F.quad("tapis", [a, yy, d], [a, yy, e], [c, yy, e], [c, yy, d], "#ffffff", [[a * 2, d * 2], [a * 2, e * 2], [c * 2, e * 2], [c * 2, d * 2]]);
  };
  // Un vantail ouvert : le gond en (x, z), il part selon l'angle ry.
  const vantail = (F, x, y, z, ry, l = 1, h = 2.12) => {
    F.dans(x, y, z, 0, ry, 0);
    F.boite("bois", l, h, 0.045, { x: l / 2, y: h / 2, c: "#3f4856", fil: "y", ch: 0.006 });
    for (const [yy, hh] of [[h * 0.8, h * 0.2], [h * 0.52, h * 0.26], [h * 0.2, h * 0.28]]) for (const s of [0.28, 0.72]) F.boite("bois", l * 0.34, hh, 0.06, { x: l * s, y: yy, c: "#56606e", fil: "y", ch: 0.01 });
    F.tour("laiton", [[0.012, -0.03, "#c9a14e"], [0.028, 0, "#c9a14e"], [0.012, 0.03, "#c9a14e"]], { x: l - 0.08, y: h * 0.47, z: 0.05, segs: 8 });
    F.sors();
    // Une porte ouverte arrête comme une autre.
    bande([x, z], [x + Math.cos(ry) * l, z - Math.sin(ry) * l], 0.07, y, y + h, "porte");
  };

  // ---------------------------------------------------------------------------------------- le plancher
  lames(socle, MURS, 0, [0.3, 0.17, 0.09], "x");

  // ---------------------------------------------------------------------------------------- les murs, avec leurs ouvertures, telles que sur le modèle
  const FEN_B = { l: 0.8, y0: Y(1.5), y1: Y(2.8) }, FEN_H = { l: 0.8, y0: Y(4.5), y1: Y(5.7) };
  const PORTE_H = (u) => ({ u, l: 1.1, y0: H1, y1: H1 + 2.2, porte: true });
  const TROUS = {
    0: [{ u: 11.82, l: 1.0, y0: 0, y1: 2.2, porte: true, ferme: true }, { u: 11.37, ...FEN_H }],    // au nord, une seule fenêtre haute : le reste est couvert de cadres
    1: [], 2: [{ u: 2.21, ...FEN_H }, { u: 2.21, ...FEN_B, cloue: true }],
    3: [{ u: 2.1, ...FEN_B }, { u: 11.28, ...FEN_B, cloue: true }, { u: 2.09, ...FEN_H }, { u: 6.63, ...FEN_H }, { u: 11.28, ...FEN_H }],
    4: [{ u: 3.27, l: 1.0, y0: H1, y1: H1 + 2.14, porte: true, ferme: true }], 5: [],
    6: [{ u: 6.48, ...FEN_B }, { u: 2.42, ...FEN_B }, { u: 4.45, l: 1.0, y0: 0, y1: 2.2, porte: true, ferme: true }, { u: 5.66, ...FEN_H }, { u: 2.88, ...FEN_H }],
    7: [{ u: 3.04, l: 1.64, y0: 0, y1: 2.16, porte: true }, { u: 3.0, l: 1.84, y0: H1, y1: 5.34, porte: true, ferme: true }, { u: 5.03, ...FEN_B }, { u: 1.16, ...FEN_B }, { u: 5.06, ...FEN_H }, { u: 1.17, ...FEN_H }],
    8: [{ u: 6.32, ...FEN_B }, { u: 2.66, ...FEN_B }, { u: 9.69, ...FEN_H }, { u: 5.69, ...FEN_H }, { u: 1.44, ...FEN_H }],
  };
  const BOIS_L = "#4a3222", BOIS_S = "#2f1c10";
  /* L'habillage d'un mur : « vert » et « rouge », un lambris et un papier peint ; « platre », un lambris et un enduit ; « planches », des planches claires posées à l'horizontale, sans lambris ; « verticales », des lattes ; « ouest », le papier jusqu'à une corniche à hauteur de galerie, de grosses planches sombres au-dessus.
     st : un nom, ou une fonction (u, niveau) -> nom, où niveau vaut 0 en bas, 1 à l'étage. */
  const revetir = (F, ua, ub, y0, y1, st = "vert", um = (ua + ub) / 2) => {
    const L = ub - ua, xm = (ua + ub) / 2;
    if (L < 0.02) return;
    const sBas = typeof st === "function" ? st(um, 0) : st, sHaut = typeof st === "function" ? st(um, 1) : st;
    const bande2 = (a, b, fn) => { const c = Math.max(a, y0), d = Math.min(b, y1); if (d - c > 0.004) fn(c, d); };
    const panneaux = (c, d, cc) => {
      F.boite("bois", L, d - c, 0.03, { x: xm, y: (c + d) / 2, z: 0.016, c: cc, fil: "y", ch: 0.004 });
      for (let u = Math.ceil(ua / 0.24) * 0.24; u < ub; u += 0.24) F.quad("bois", [u - 0.008, c, 0.033], [u + 0.008, c, 0.033], [u + 0.008, d, 0.033], [u - 0.008, d, 0.033], BOIS_S);
    };
    const planches = (c, d, teinte) => {
      for (let k = Math.floor(c / 0.21); k * 0.21 < d; k += 1) {
        const a = Math.max(c, k * 0.21), b = Math.min(d, (k + 1) * 0.21);
        if (b - a < 0.004) continue;
        const v = 0.84 + (((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1) * 0.3;
        F.boite("bois", L, b - a - 0.008, 0.03, { x: xm, y: (a + b) / 2, z: 0.016, c: [teinte[0] * v, teinte[1] * v, teinte[2] * v], ch: 0.002 });
      }
    };
    const remplir = (c, d, s) => {
      const papierM = (cle) => F.quad(cle, [ua, c, 0.012], [ub, c, 0.012], [ub, d, 0.012], [ua, d, 0.012], "#ffffff", [[ua, c], [ub, c], [ub, d], [ua, d]]);
      if (s === "vert" || s === "ouest") papierM("papierVert");
      else if (s === "rouge") papierM("papierRouge");
      else if (s === "platre") F.quad("mat", [ua, c, 0.012], [ub, c, 0.012], [ub, d, 0.012], [ua, d, 0.012], "#a39d88");
      else if (s === "verticales") panneaux(c, d, "#3f2a1a");
      else planches(c, d, s === "sombres" ? [0.17, 0.115, 0.075] : [0.2, 0.155, 0.1]);
    };
    const lambris = (s) => s !== "planches" && s !== "verticales";
    const plat = (c, d, e, cc) => F.boite("bois", L, d - c, e, { x: xm, y: (c + d) / 2, z: e / 2 + 0.005, c: cc, ch: 0.01 });
    bande2(0, 0.14, (c, d) => plat(c, d, 0.05, BOIS_S));
    if (lambris(sBas)) {
      bande2(0.14, 1.0, (c, d) => panneaux(c, d, BOIS_L));
      bande2(1.0, 1.06, (c, d) => plat(c, d, 0.07, "#6a4226"));
      bande2(1.06, 2.92, (c, d) => remplir(c, d, sBas));
    } else bande2(0.14, 2.92, (c, d) => remplir(c, d, sBas));
    if (sBas === "ouest") {
      bande2(2.92, H1 + 0.94, (c, d) => remplir(c, d, "vert"));
      bande2(H1 + 0.94, H1 + 1.0, (c, d) => plat(c, d, 0.12, "#4a2c18"));
      bande2(H1 + 1.0, 5.98, (c, d) => remplir(c, d, "sombres"));
    } else {
      bande2(2.92, H1 - 0.01, (c, d) => plat(c, d, 0.1, "#4a2c18"));
      if (lambris(sHaut)) {
        bande2(H1, H1 + 0.94, (c, d) => panneaux(c, d, BOIS_L));
        bande2(H1 + 0.94, H1 + 1.0, (c, d) => plat(c, d, 0.07, "#6a4226"));
        bande2(H1 + 1.0, 5.98, (c, d) => remplir(c, d, sHaut));
      } else bande2(H1, 5.98, (c, d) => remplir(c, d, sHaut));
    }
    bande2(5.98, HT, (c, d) => plat(c, d, 0.12, "#3a2214"));
  };
  let legerDuMur = null;
  // Les portes ouvertes d'un mur du dedans à l'autre : portes.js les montre quand elles sont hors champ ou cachées.
  const passages = [];
  // st : { a, b, coupes } — l'habillage de chaque face, et où il change.
  const mur = (i, a, b, trous, F, yBas = 0, yHaut = HT, dehors = true, deuxFaces = false, solide = true, st = {}) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), th = Math.atan2(-dz, dx);
    if (!dehors) for (const t of trous) if (t.porte && !t.ferme) passages.push({ x: a[0] + (dx / L) * t.u, y: t.y0, z: a[1] + (dz / L) * t.u, nx: -dz / L, nz: dx / L, l: t.l, h: t.y1 - t.y0 });
    F.dans(a[0], 0, a[1], 0, th, 0);
    // Les tranches verticales entre les ouvertures.
    const bords = new Set([0, L]);
    for (const t of trous) { bords.add(Math.max(0, t.u - t.l / 2)); bords.add(Math.min(L, t.u + t.l / 2)); }
    for (const c of st.coupes || []) bords.add(c);
    const u = [...bords].sort((p1, p2) => p1 - p2);
    for (let k = 0; k < u.length - 1; k += 1) {
      const ua = u[k], ub = u[k + 1], m = (ua + ub) / 2;
      const coupes = trous.filter((t) => t.u - t.l / 2 <= m && t.u + t.l / 2 >= m).sort((t1, t2) => t1.y0 - t2.y0);
      let y = yBas;
      const plein = (y0, y1) => {
        if (y1 - y0 < 0.002) return;
        F.boite("bois", ub - ua, y1 - y0, 0.2, { x: m, y: (y0 + y1) / 2, z: -0.1, c: "#3a2616", fil: "y", ch: 0.002 });
        revetir(F, ua, ub, y0, y1, st.a, m);
        if (deuxFaces) { F.dans(0, 0, -0.2, 0, Math.PI, 0); revetir(F, -ub, -ua, y0, y1, st.b, m); F.sors(); }
      };
      for (const t of coupes) { plein(y, t.y0); y = t.y1; }
      plein(y, yHaut);
    }
    // Les cadres des ouvertures, et ce qu'on voit derrière : le jour.
    for (const t of trous) {
      const x0 = t.u - t.l / 2, x1 = t.u + t.l / 2;
      const c = t.porte ? "#2f2018" : "#3a281a";
      // Le chambranle avance d'un centimètre dans le trou, le linteau descend d'autant : au ras, leurs faces tombaient pile sur la tranche du mur et grésillaient.
      for (const x of [x0 - 0.04, x1 + 0.04]) F.boite("bois", 0.1, t.y1 - t.y0 + 0.1, 0.26, { x, y: (t.y0 + t.y1) / 2 + 0.02, z: -0.08, c, fil: "y", ch: 0.01 });
      F.boite("bois", t.l + 0.3, 0.14, 0.28, { x: t.u, y: t.y1 + 0.06, z: -0.08, c, ch: 0.014 });
      if (t.y0 > 0.2 && !t.porte) F.boite("bois", t.l + 0.24, 0.07, 0.3, { x: t.u, y: t.y0 - 0.02, z: -0.02, c, ch: 0.012 });
      if (!t.porte) {
        // Les petits bois ; des planches clouées, là où il ne faut pas voir la partie.
        F.boite("bois", 0.026, t.y1 - t.y0, 0.03, { x: t.u, y: (t.y0 + t.y1) / 2, z: -0.1, c, fil: "y", ch: 0.003 });
        F.boite("bois", t.l, 0.026, 0.03, { x: t.u, y: (t.y0 + t.y1) / 2, z: -0.1, c, ch: 0.003 });
        if (t.cloue) for (const [dy, rz] of [[0.42, 0.14], [0.08, -0.2], [-0.3, 0.1]]) F.boite("bois", t.l + 0.24, 0.15, 0.03, { x: t.u, y: (t.y0 + t.y1) / 2 + dy, z: 0.03, rz, c: "#4e3c28", ch: 0.008 });
      }
      // Une porte fermée : bleu ardoise, à panneaux. On la pousse en marchant dessus.
      if (t.ferme) {
        const n = t.l > 1.5 ? 2 : 1, lv = t.l / n, h = t.y1 - t.y0;
        for (let v = 0; v < n; v += 1) {
          const xv = x0 + lv * (v + 0.5);
          F.boite("bois", lv - 0.01, h, 0.05, { x: xv, y: t.y0 + h / 2, z: -0.13, c: "#3f4856", fil: "y", ch: 0.006 });
          for (const [fy, fh] of [[0.84, 0.18], [0.56, 0.26], [0.2, 0.28]]) for (const s of [-0.24, 0.24]) F.boite("bois", lv * 0.36, h * fh, 0.05, { x: xv + s * lv, y: t.y0 + h * fy, z: -0.1, c: "#56606e", fil: "y", ch: 0.01 });
        }
        F.tour("laiton", [[0.012, -0.03, "#c9a14e"], [0.028, 0, "#c9a14e"], [0.012, 0.03, "#c9a14e"]], { x: x1 - 0.1, y: t.y0 + h * 0.47, z: -0.07, segs: 8 });
      }
    }
    F.sors();
    // Le jour derrière les trous, et ce qu'il projette.
    const ca = dx / L, sa = dz / L, nx = -dz / L, nz = dx / L;
    for (const t of dehors ? trous.filter((t2) => !t2.ferme) : []) {
      const cx = a[0] + ca * t.u, cz = a[1] + sa * t.u, ym = (t.y0 + t.y1) / 2;
      const ge = new THREE.PlaneGeometry(t.l + 0.06, t.y1 - t.y0 + 0.06);
      {
        // Chaque ouverture regarde un autre bout du dehors ; plus elle est haute, plus elle voit de ciel.
        const uvs = ge.attributes.uv, u0 = ((i * 0.37 + t.u * 0.083) % 0.8) + 0.02, v00 = 0.2 + (ym / 6.2) * 0.42;
        for (let k = 0; k < uvs.count; k += 1) uvs.setXY(k, u0 + uvs.getX(k) * ((t.l + 0.06) / 11), v00 + uvs.getY(k) * ((t.y1 - t.y0 + 0.06) / 5.5));
      }
      const pl = new THREE.Mesh(ge, jour);
      pl.position.set(cx - nx * 0.17, ym, cz - nz * 0.17);
      pl.rotation.y = Math.atan2(nx, nz);
      pl.userData.jour = true;
      scene.add(pl);
      legerDuMur?.push(pl);
      if (t.porte || t.cloue) continue;
      lampes.push({ x: cx + nx * 0.04, y: ym, z: cz + nz * 0.04, n: [nx, 0, nz], hl: t.l / 2, hh: (t.y1 - t.y0) / 2, nx: 2, ny: 2, recul: 2.2, r: 8.5, c: [1, 0.84, 0.6], i: 3.1, phase: -1 });
      // Le rai dans la poussière.
      const pente2 = 0.9, dec = 0.3;
      const P0 = (u2, yy) => [cx + ca * u2 + nx * 0.06, yy, cz + sa * u2 + nz * 0.06];
      const P1 = (u2, yy) => { const hb = t.y0 > 2 ? H1 : 0; const k = yy - hb; return [cx + ca * (u2 - k * dec) + nx * (0.06 + k * pente2), hb + 0.01, cz + sa * (u2 - k * dec) + nz * (0.06 + k * pente2)]; };
      const tri = [], uv = [];
      for (const f of [0.15, 0.5, 0.85]) {
        const yy = t.y0 + f * (t.y1 - t.y0), a0 = P0(-t.l / 2 - 0.1, yy), b0 = P0(t.l / 2 + 0.1, yy), c0 = P1(t.l / 2 + 0.1, yy), d0 = P1(-t.l / 2 - 0.1, yy);
        tri.push(...a0, ...b0, ...c0, ...a0, ...c0, ...d0);
        uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      }
      const gr = new THREE.BufferGeometry();
      gr.setAttribute("position", new THREE.Float32BufferAttribute(tri, 3));
      gr.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      gr.computeVertexNormals();
      const mr = new THREE.Mesh(geoDosPuisFace(gr), mRais);
      mr.renderOrder = 4;
      scene.add(mr);
    }
    // Ce qui arrête, à chaque niveau, en laissant les portes.
    const ep = dehors ? 2 : 0.32;
    const seg = (ua, ub, y0, y1) => {
      if (ub - ua < 0.02) return;
      const ax = a[0] + ca * ua, az = a[1] + sa * ua, bx = a[0] + ca * ub, bz = a[1] + sa * ub;
      solidesL.push({ poly: [[ax - nx * ep, az - nz * ep], [bx - nx * ep, bz - nz * ep], [bx, bz], [ax, az]], y0, y1, nom: `mur ${i}` });
    };
    const niveaux = [];
    if (solide && yBas < H1) niveaux.push([yBas, Math.min(H1, yHaut)]);
    if (solide && yHaut > H1) niveaux.push([Math.max(H1, yBas), yHaut + 2]);
    for (const [y0, y1] of niveaux) {
      const po = trous.filter((t) => t.porte && t.y0 < y1 && t.y1 > y0).sort((t1, t2) => t1.u - t2.u);
      let uu = 0;
      for (const t of po) { seg(uu, t.u - t.l / 2, y0, y1); uu = t.u + t.l / 2; }
      seg(uu, L, y0, y1);
      // Au-dessus d'une porte, le mur continue : on ne passe pas par le linteau en sautant du comptoir.
      for (const t of po) if (t.y1 < y1 - 0.02) seg(t.u - t.l / 2, t.u + t.l / 2, t.y1, y1);
    }
  };
  const polyMur = (a, b, e = 0.4) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    return [[a[0] - nx * e, a[1] - nz * e], [b[0] - nx * e, b[1] - nz * e], [b[0] + nx * 0.05, b[1] + nz * 0.05], [a[0] + nx * 0.05, a[1] + nz * 0.05]];
  };
  // Qui habille quoi. La salle est en papier vert ; au-dessus du vide, à l'ouest et au nord, ce sont de grosses planches ; dans l'aile, la réserve en planches, la salle de poker en rouge, les chambres enduites.
  const X84 = 8.4;
  const HABIT = {
    0: { a: (u) => (u < GO - XO ? "ouest" : "vert"), coupes: [GO - XO] },
    2: { a: (u, n) => (n ? "platre" : u < X84 - 5.17 ? "planches" : "vert"), coupes: [X84 - 5.17] },
    3: { a: (u, n) => (n ? "platre" : u < 6.33 ? "vert" : "rouge"), coupes: [6.33] },
    4: { a: (u, n) => (n ? "platre" : "rouge") },
    8: { a: "ouest" },
  };
  for (let i = 0; i < MURS.length; i += 1) {
    let a = MURS[i], b = MURS[(i + 1) % MURS.length];
    // Le mur de la salle, à l'est, est dans l'alignement de la cloison de l'aile.
    if (i === 1 || i === 5) { a = [XE, a[1]]; b = [XE, b[1]]; }
    // Vu de l'extérieur, un mur n'est plus là : la caméra voit la pièce, comme dans une maison de poupée.
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const q = nouveau(`mur${i}`, polyMur(a, b), HT + 2, false, { dos: { x: a[0], z: a[1], nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l } });
    legerDuMur = q.legers;
    mur(i, a, b, TROUS[i], q.F, 0, HT, true, false, true, HABIT[i]);
    legerDuMur = null;
  }
  // La cloison de l'aile : une porte en bas (la réserve), trois en haut (les chambres). Derrière l'arrière-bar, des lattes.
  const qC = nouveau("cloison", polyMur([XE, -10.33], [XE, 3.55]), HT + 2);
  mur(9, [XE, -10.33], [XE, 3.55], [{ u: 2.33, l: 1.0, y0: 0, y1: 2.2, porte: true }, PORTE_H(2.28), PORTE_H(6.53), PORTE_H(11.58)], qC.F, 0, HT, false, true, true, {
    a: (u, n) => (!n && u > 4.33 ? "verticales" : "vert"),
    b: (u, n) => (n ? "platre" : u < 6.33 ? "planches" : "rouge"),
    coupes: [4.33, 6.33],
  });
  // La cloison sous la galerie du nord : la salle de bain est derrière, on y entre par l'est.
  const qCN = nouveau("cloisonN", polyMur([GO, GN], [2.7, GN]), H1);
  mur(10, [GO, GN], [2.7, GN], [], qCN.F, 0, H1 - 0.04, false, true);
  // Le mur du fond est sous les dernières marches : il ne doit pas les barrer.
  const qCO = nouveau("cloisonO", polyMur([GO, GN], [GO, ZN]), H1);
  mur(11, [GO, GN], [GO, ZN], [], qCO.F, 0, H1 - 0.04, false, false, false);
  R(GO, ZN, GO + 0.04, GN, 0, 2.86, "cloison");
  const qRes = nouveau("cloisonR", polyMur([2.7, -10.2], [2.7, ZN]), H1);
  mur(12, [2.7, -10.2], [2.7, ZN], [], qRes.F, 0, H1 - 0.04, false, true);
  qRes.F.boite("bois", 0.24, H1 - 2.24, 1.6, { x: 2.6, y: (H1 + 2.2) / 2, z: -9.42, c: "#3a2214", ch: 0.012 });
  qRes.F.boite("bois", 0.12, 2.2, 0.12, { x: 2.6, y: 1.1, z: GN - 0.06, c: "#3a2214", fil: "y", ch: 0.01 });
  vantail(qRes.F, 2.58, 0, -10.16, Math.PI / 2 + 0.28, 1.05);
  // Au rez-de-chaussée de l'aile : la réserve à l'ouest, avec trois portes ; la chambre du barman à l'est ; le poker au sud.
  const qB = nouveau("cloisonBas", polyMur([5.24, -4], [11.65, -4]), H1);
  mur(13, [5.24, -4], [11.65, -4], [{ u: 2.32, l: 1.0, y0: 0, y1: 2.2, porte: true }], qB.F, 0, H1 - 0.04, false, true, true, { a: "rouge", b: (u) => (u < X84 - 5.24 ? "planches" : "vert"), coupes: [X84 - 5.24] });
  const qB2 = nouveau("cloisonBas2", polyMur([X84, -4.03], [X84, -10.33]), H1);
  mur(16, [X84, -4.03], [X84, -10.33], [{ u: 4.0, l: 1.05, y0: 0, y1: 2.2, porte: true }], qB2.F, 0, H1 - 0.04, false, true, true, { a: "vert", b: "planches" });
  // Les montants de la réserve et du poker, à l'aplomb des poutres.
  for (const x of [6.69, 8.38, 9.91]) {
    Q("mur2").F.boite("bois", 0.12, H1 - 0.1, 0.07, { x, y: (H1 - 0.1) / 2, z: -10.3, c: "#2f2018", fil: "y", ch: 0.01 });
    if (x !== 8.38) qB.F.boite("bois", 0.12, H1 - 0.1, 0.07, { x, y: (H1 - 0.1) / 2, z: -4.04 - 0.2, c: "#2f2018", fil: "y", ch: 0.01 });
  }
  // À l'étage : les chambres du nord et du milieu communiquent ; celle du sud, non.
  const qH1 = nouveau("cloisonH", polyMur([5.24, -5.95], [11.65, -5.95]), HT + 1, false, { dessusDe: H1 });
  mur(14, [5.24, -5.95], [11.65, -5.95], [PORTE_H(1.51)], qH1.F, H1, HT, false, true, true, { a: "platre", b: "platre" });
  const qH2 = nouveau("cloisonH", polyMur([5.24, -1.2], [11.65, -1.2]), HT + 1, false, { dessusDe: H1 });
  mur(15, [5.24, -1.2], [11.65, -1.2], [], qH2.F, H1, HT, false, true, true, { a: "platre", b: "platre" });
  // Les fins montants qui rythment les murs, à l'aplomb des fermes.
  for (const z of [-6, -1.4]) Q("mur8").F.boite("bois", 0.05, HT - 1.06, 0.06, { x: XO + 0.04, y: (HT + 1.06) / 2, z, c: "#3f2715", fil: "y", ch: 0.008 });
  for (const z of [-6, -1.4]) qC.F.boite("bois", 0.05, HT - H1, 0.06, { x: XE - 0.04, y: (HT + H1) / 2, z, c: "#3f2715", fil: "y", ch: 0.008 });

  // ---------------------------------------------------------------------------------------- le bar : il court du nord au sud, en C ouvert vers l'est
  {
    const F = socle;
    const cN = [1.48, -5.64], cS = [1.48, 2.48];
    const contour = (r, xFin, xDos, retour) => [[xFin, cN[1] - r], ...arc(cN, r, -Math.PI / 2, -Math.PI), ...arc(cS, r, Math.PI, Math.PI / 2), [xFin, cS[1] + r], [xFin, cS[1] + r - retour], [xDos, cS[1] + r - retour], [xDos, cN[1] - r + retour], [xFin, cN[1] - r + retour]];
    prisme(F, "bois", contour(0.22, 2.72, 1.9, 0.26), 0, 0.12, BS, { fil: "z" });
    prisme(F, "bois", contour(0.19, 2.72, 1.93, 0.2), 0.12, 0.94, B1, { fil: "z" });
    prisme(F, "bois", contour(0.25, 2.74, 1.95, 0.27), 0.94, 1.0, B2, { fil: "z" });
    prisme(F, "bois", contour(0.33, 2.75, 2.0, 0.35), 1.0, 1.17, BD, { fil: "z" });
    const PIL = [-5.34, -3.82, -2.33, -0.84, 0.65, 2.16];
    for (const z of PIL) pilastre(F, 1.29, z);
    // Entre les pilastres, de grands panneaux moulurés.
    for (let k = 0; k + 1 < PIL.length; k += 1) {
      const a = PIL[k] + 0.13, b = PIL[k + 1] - 0.13, m = (a + b) / 2;
      F.boite("bois", 0.03, 0.72, b - a, { x: 1.281, y: 0.53, z: m, c: B2, fil: "y", ch: 0.006 });
      F.boite("bois", 0.05, 0.52, b - a - 0.2, { x: 1.27, y: 0.53, z: m, c: "#67401f", fil: "y", ch: 0.016 });
    }
    // Le repose-pied de laiton, qui suit le contour, et ses supports.
    const pieds = [[1.48, cN[1] - 0.36], ...arc(cN, 0.36, -Math.PI / 2, -Math.PI, 6).slice(1), ...arc(cS, 0.36, Math.PI, Math.PI / 2, 6)];
    F.tube("laiton", pieds.map(([x, z]) => [x, 0.16, z, 0.02]), { c: "#c9a14e", cotes: 7 });
    for (let z = -5.3; z < 2.4; z += 0.97) F.boite("laiton", 0.16, 0.05, 0.03, { x: 1.2, y: 0.14, z, c: "#a88a48", ch: 0.006 });
    // Le côté du barman : une planche, des bouteilles.
    F.boite("bois", 0.26, 0.04, 7.6, { x: 2.06, y: 0.64, z: -1.6, c: B1, fil: "z", ch: 0.006 });
    for (let z = -5.2; z < 2.1; z += 0.61) { Mo.bout(F, 2.06, 0.66, z, 0.72); Mo.verre(F, 2.1, 0.66, z + 0.28, 0.72); }
    R(1.15, -5.97, 2.0, 2.81, 0, 1.2, "comptoir");
    R(2.0, -5.97, 2.75, -5.62, 0, 1.2, "comptoir");
    R(2.0, 2.46, 2.75, 2.81, 0, 1.2, "comptoir");
    // Le comptoir du sud, jusqu'au mur.
    const rS = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
    prisme(F, "bois", rS(1.42, 2.24, 4.12, ZS), 0, 0.12, BS, { fil: "z" });
    prisme(F, "bois", rS(1.46, 2.2, 4.12, ZS), 0.12, 0.94, B1, { fil: "z" });
    prisme(F, "bois", rS(1.42, 2.24, 4.12, ZS), 0.94, 1.0, B2, { fil: "z" });
    prisme(F, "bois", rS(1.38, 2.28, 4.12, ZS), 1.0, 1.17, BD, { fil: "z" });
    const PS2 = [4.3, 5.41, 6.62];
    for (const z of PS2) pilastre(F, 1.48, z);
    for (let k = 0; k + 1 < PS2.length; k += 1) {
      const a = PS2[k] + 0.13, b = PS2[k + 1] - 0.13;
      F.boite("bois", 0.03, 0.72, b - a, { x: 1.45, y: 0.53, z: (a + b) / 2, c: B2, fil: "y", ch: 0.006 });
      F.boite("bois", 0.05, 0.52, b - a - 0.2, { x: 1.44, y: 0.53, z: (a + b) / 2, c: "#67401f", fil: "y", ch: 0.016 });
    }
    F.tube("laiton", [[1.33, 0.16, 4.12, 0.02], [1.33, 0.16, ZS - 0.03, 0.02]], { c: "#c9a14e", cotes: 7 });
    R(1.38, 4.12, 2.28, ZS, 0, 1.2, "comptoir");
    // Le passage du barman : l'abattant relevé, contre le bout du comptoir.
    F.boite("bois", 0.9, 1.29, 0.05, { x: 1.83, y: 1.17 + 0.645, z: 4.09, c: BD, fil: "y", ch: 0.01 });
    F.boite("fer", 0.02, 0.6, 0.02, { x: 1.46, y: 1.5, z: 4.14, c: "#2b2c30", ch: 0.003 });
    // Sur le comptoir, peu de choses : des verres, des bouteilles, deux lampes. Devant ceux qui boivent au comptoir (les gens, plus bas), leur bouteille.
    for (const [z, quoi, b, c] of [[-4.6, "chope", 0], [-3.95, "", 1, "#3f2a12"], [-2.55, "verre", 1, "#6b4a1e"], [-1.62, "", 1, "#20391f"], [-0.9, "chope", 0], [0.72, "", 1, "#5a2a14"], [1.7, "verre", 1, "#3f2a12"]]) {
      if (quoi === "chope") Mo.chope(F, 1.44, 1.17, z, 0.3, 0.5);
      if (quoi === "verre") Mo.verre(F, 1.44, 1.17, z, 0.8);
      if (b) Mo.bout(F, 1.62, 1.17, z + 0.14, 0.86, c);
    }
    Mo.bout(F, 1.5, 1.17, -5.65, 1);
    Mo.bout(F, 1.66, 1.17, -5.5, 0.9, "#7a3016", "trapue");
    Mo.verre(F, 1.7, 1.17, 5.2, 0.8);
    Mo.bout(F, 1.86, 1.17, 5.4, 0.86, "#2a2a40");
    lampeTable(F, 1.72, 1.17, -3.2);
    lampeTable(F, 1.72, 1.17, 0.2);
    // Pas de tabourets : on boit debout. Au pied du bar, deux crachoirs.
    for (const z of [-5.0, 2.0]) F.tour("laiton", [[0.09, 0, "#a88a48", true], [0.14, 0.06, "#b89a58"], [0.1, 0.12, "#b89a58"], [0.13, 0.17, "#c9a14e"], [0.1, 0.16, "#2a1c10"], [0, 0.1, "#2a1c10"]], { x: 0.94, z, segs: 12 });
    // Le poêle de fonte, derrière le comptoir du sud : son tuyau monte à travers la galerie.
    Mo.poeleVentru(F, 3.5, 4.5, { tuyau: 0.5, fonte: "#3a4450" });
    R(3.15, 4.15, 3.85, 4.85, 0, 2, "poêle");
    lampe(3.2, 0.6, 4.5, 4, 1.3, 6, [1, 0.46, 0.2]);
    // Un tonneau au bout du bar, au nord.
    Mo.tonneauB(F, 4.5, 0, -5.5, {});
    R(4.17, -5.83, 4.83, -5.17, 0, 0.84, "tonneau");
    /* Le caillebotis du barman : l'estrade de lattes des vrais bars, derrière le comptoir. Un coffrage sombre, un cadre de bois clair, des lattes en travers ; la marche est au sud, dans le passage de l'abattant.
       Le perso fait moins d'un mètre : sans cela, le comptoir (1,17 m) cache le barman en entier. */
    {
      const HB = H_CAILLEBOTIS, xa = 1.95, xb = 4.15, za = -5.58, zb = 2.9, ep = 0.05, c = 0.08;
      const cx = (xa + xb) / 2, cz = (za + zb) / 2, w = xb - xa, d = zb - za;
      F.boite("bois", w - 0.04, HB - ep, d - 0.04, { x: cx, y: (HB - ep) / 2, z: cz, c: "#3a2312", fil: "y", ch: 0.008 });
      for (const s of [-1, 1]) {
        F.boite("bois", w, ep, c, { x: cx, y: HB - ep / 2, z: cz + (s * (d - c)) / 2, c: "#9a6a38", ch: 0.008 });
        F.boite("bois", c, ep, d - 2 * c, { x: cx + (s * (w - c)) / 2, y: HB - ep / 2, z: cz, c: "#9a6a38", fil: "z", ch: 0.008 });
      }
      const n = Math.round((d - 2 * c) / 0.16), pas = (d - 2 * c) / n;
      for (let k = 0; k < n; k += 1) F.boite("bois", w - 2 * c, ep - 0.012, pas - 0.014, { x: cx, y: HB - 0.012 - (ep - 0.012) / 2, z: za + c + (k + 0.5) * pas, c: k % 2 ? "#7d5129" : "#8a5a30", fil: "x", ch: 0.004 });
      R(xa, za, xb, zb, 0, HB, "caillebotis");
      // La marche : on la monte sans sauter, puis l'estrade.
      const mx1 = 2.9, mx2 = 3.7, mz2 = zb + 0.45;
      F.boite("bois", mx2 - mx1 - 0.02, HB / 2 - 0.04, mz2 - zb - 0.02, { x: (mx1 + mx2) / 2, y: (HB / 2 - 0.04) / 2, z: (zb + mz2) / 2, c: "#3a2312", fil: "y", ch: 0.008 });
      F.boite("bois", mx2 - mx1, 0.04, mz2 - zb, { x: (mx1 + mx2) / 2, y: HB / 2 - 0.02, z: (zb + mz2) / 2, c: "#9a6a38", ch: 0.008 });
      R(mx1, zb, mx2, mz2, 0, HB / 2, "marche");
    }
    // Le côté sud, derrière le comptoir : des caisses, un tonneau en perce.
    Mo.tonneauB(F, 4.45, 0, 5.9, {});
    R(4.12, 5.57, 4.78, 6.23, 0, 0.84, "tonneau");
    Mo.tonneauB(F, 3.6, 0, 6.2, {});
    R(3.27, 5.87, 3.93, 6.53, 0, 0.84, "tonneau");
    Mo.caisseB(F, 4.55, 0, 4.7, 0.62, 0.1);
    R(4.24, 4.39, 4.86, 5.01, 0, 0.66, "caisse");
  }

  // ---------------------------------------------------------------------------------------- l'arrière-bar : sur le mur de l'est, trois arches et le long miroir
  const gAB = nouveau("arriere-bar", rectM(4.2, -4.95, XE, 1.55), 2.95);
  const CM = [XE - 0.112, Y(2.26), -1.71];
  {
    const F = gAB.F;
    F.dans(XE, 0, 0, 0, -Math.PI / 2, 0);
    const U0 = -4.86, U1 = 1.48, L = U1 - U0, UM = (U0 + U1) / 2;
    F.boite("bois", L, 0.12, 0.72, { x: UM, y: 0.06, z: 0.36, c: BS, ch: 0.008 });
    F.boite("bois", L, 0.89, 0.66, { x: UM, y: 0.565, z: 0.33, c: B1, ch: 0.006 });
    [-4.27, -3.62, -2.75, -2.1, -1.25, -0.6, 0.24, 0.89].forEach((u, k) => {
      F.boite("bois", 0.6, 0.66, 0.03, { x: u, y: 0.545, z: 0.67, c: B2, fil: "y", ch: 0.006 });
      F.boite("bois", 0.42, 0.46, 0.022, { x: u, y: 0.545, z: 0.69, c: "#6b3f20", fil: "y", ch: 0.008 });
      F.boite("laiton", 0.018, 0.13, 0.022, { x: u + (k % 2 ? -0.24 : 0.24), y: 0.62, z: 0.7, c: "#c9a14e", ch: 0.004 });
    });
    for (const u of [-4.69, -3.18, -1.68, -0.18, 1.32]) pilastre(F, u, 0.68);
    F.boite("bois", L + 0.1, 0.17, 0.84, { x: UM, y: 1.095, z: 0.4, c: BD, ch: 0.022 });
    F.boite("bois", L, 1.7, 0.1, { x: UM, y: 1.18 + 0.85, z: 0.05, c: B1, ch: 0.004 });
    // Les colonnes qui portent les arches : par paires, devant et contre le miroir.
    for (const u of [U0 + 0.26, -2.94, -0.52, U1 - 0.26]) {
      for (const w of [0.55, 0.14]) {
        F.boite("bois", 0.16, 0.1, 0.16, { x: u, y: 1.23, z: w, c: B2, ch: 0.01 });
        fuseau(F, u, w, [[0.04, 1.28], [0.085, 1.42], [0.045, 1.6], [0.04, 1.66]], B2, 8);
        tronc(F, u, w, 1.66, 1.76, 0.05, 0.09, B2, false);
      }
      F.boite("bois", 0.4, 0.09, 0.74, { x: u, y: 1.805, z: 0.36, c: BD, ch: 0.012 });
    }
    // Les trois arches. Leur dessous est profond : le miroir est loin derrière.
    arcade(F, -4.6, -2.94, 1.85, 2.78, 0.3, 0.74, 0.12, B1, BD);
    arcade(F, -2.94, -0.52, 1.85, 2.78, 0.66, 0.74, 0.12, B1, BD);
    arcade(F, -0.52, 1.22, 1.85, 2.78, 0.3, 0.74, 0.12, B1, BD);
    F.boite("bois", 0.28, 1.6, 0.66, { x: U0 + 0.13, y: 1.98, z: 0.41, c: B1, fil: "y", ch: 0.008 });
    F.boite("bois", 0.28, 1.6, 0.66, { x: U1 - 0.13, y: 1.98, z: 0.41, c: B1, fil: "y", ch: 0.008 });
    F.boite("bois", L + 0.22, 0.09, 0.9, { x: UM, y: 2.825, z: 0.44, c: BD, ch: 0.018 });
    F.boite("bois", L + 0.06, 0.05, 0.82, { x: UM, y: 2.755, z: 0.42, c: B2, ch: 0.008 });
    // Les tablettes et leurs séparations, sous les petites arches.
    for (const [u, s] of [[-3.75, -3.77], [0.34, 0.42]]) {
      F.boite("bois", 1.5, 0.035, 0.3, { x: u, y: Y(1.95), z: 0.26, c: BD, ch: 0.006 });
      F.boite("bois", 0.04, Y(2.61) - Y(1.55), 0.3, { x: s, y: (Y(1.55) + Y(2.61)) / 2, z: 0.26, c: B2, fil: "y", ch: 0.006 });
      for (let k = -3; k <= 3; k += 1) if (k) Mo.bout(F, u + k * 0.2, Y(1.95) + 0.02, 0.26, 0.74 + (k & 1) * 0.1, Mo.TEINTES_B[(k + 3 + (u > 0 ? 3 : 0)) % Mo.TEINTES_B.length], k === 2 || k === -3 ? "trapue" : "haute");
    }
    // Ce qu'on boit, tout le long : des bouteilles de toutes les couleurs, une fiole de temps en temps, des verres propres.
    let nb = 0;
    for (let u = -4.4; u < 1.2; u += 0.38) {
      if (Math.abs(u + 1) < 0.34) continue;
      nb += 1;
      Mo.bout(F, u, 1.18, 0.3 + ((u * 7) % 0.1), 0.86, Mo.TEINTES_B[(nb * 3) % Mo.TEINTES_B.length], nb % 4 === 2 ? "trapue" : "haute");
      if (Math.round(u * 10) % 3 === 0) Mo.verre(F, u + 0.15, 1.18, 0.58, 0);
    }
    // La caisse enregistreuse, sous l'arche du milieu, à droite de la toile : grosse et ouvragée.
    F.boite("laiton", 0.5, 0.14, 0.44, { x: -1, y: 1.25, z: 0.44, c: "#8e6f36", ch: 0.02 });
    F.boite("laiton", 0.46, 0.26, 0.36, { x: -1, y: 1.45, z: 0.42, c: "#b08a44", ch: 0.025 });
    F.boite("laiton", 0.4, 0.2, 0.16, { x: -1, y: 1.66, z: 0.36, c: "#b08a44", ch: 0.02 });
    F.boite("laiton", 0.28, 0.07, 0.02, { x: -1, y: 1.68, z: 0.45, c: "#f0e2b4", ch: 0.003 });
    F.boite("laiton", 0.3, 0.07, 0.1, { x: -1, y: 1.8, z: 0.36, c: "#c9a14e", ch: 0.02 });
    for (let r = 0; r < 4; r += 1) for (let k = 0; k < 7; k += 1) F.boite("toile", 0.024, 0.024, 0.012, { x: -1.18 + k * 0.06, y: 1.38 + r * 0.05, z: 0.605, c: "#e8e0c8", ch: 0.003 });
    F.sors();
    R(4.3, -4.86, XE, 1.48, 0, 2.85, "arrière-bar");
  }
  const miroirMat = new THREE.MeshBasicMaterial({ color: "#c9d6d4" });
  const miroir = new THREE.Mesh(new THREE.PlaneGeometry(5.84, Y(2.97) - Y(1.55)), miroirMat);
  miroir.position.set(...CM);
  miroir.rotation.y = -Math.PI / 2;
  scene.add(miroir);
  gAB.legers.push(miroir);
  lampe(3.95, 2.25, -3.6, 4, 1.3, 7);
  lampe(3.95, 2.25, 0.2, 4, 1.3, 7.5);

  // ---------------------------------------------------------------------------------------- la galerie : un U au nord, à l'est, au sud ; pas de galerie à l'ouest
  const gN = rectM(GO, ZN, XE, GN), gE = rectM(GX, GN, XE, GS);
  const gS = [[XO, GS], [XE, GS], [XE, ZS], [-3.25, ZS], [XO, 2.09]];
  const sectionG = (nom, poly, sens) => {
    const q = nouveau(nom, poly, H1 - 0.02, true);
    lames(q.F, poly, H1, [0.26, 0.15, 0.08], sens);
    for (let k = 1; k < poly.length - 1; k += 1) q.F.quad("bois", [poly[0][0], H1 - 0.12, poly[0][1]], [poly[k][0], H1 - 0.12, poly[k][1]], [poly[k + 1][0], H1 - 0.12, poly[k + 1][1]], [poly[k + 1][0], H1 - 0.12, poly[k + 1][1]], "#33200f");
    solidesL.push({ poly, y0: H1 - 0.25, y1: H1, nom: "galerie" });
    return q;
  };
  const qN = sectionG("galerieN", gN, "z"), qE = sectionG("galerieE", gE, "x"), qS = sectionG("galerieS", gS, "z");
  // Les solives, qu'on voit d'en bas.
  const solive = (q, a, b) => q.F.poutre("bois", [a[0], H1 - 0.2, a[1]], [b[0], H1 - 0.2, b[1]], 0.1, 0.16, { c: "#3f2715", ch: 0.01 });
  for (let x = GO + 0.3; x < XE; x += 0.68) solive(qN, [x, ZN], [x, GN]);
  for (let z = GN + 0.3; z < GS; z += 0.68) solive(qE, [GX, z], [XE, z]);
  for (let x = XO + 0.3; x < XE; x += 0.68) solive(qS, [x, GS], [x, Math.min(ZS, x + 10.06)]);
  // Les tapis : le long du mur du nord, puis tout le long de la galerie de l'est.
  tapisRect(qN.F, GO, -10.6, 3.2, -9.1, H1);
  tapisRect(qN.F, 3.2, -10.6, 4.7, GN, H1);
  tapisRect(qE.F, 3.2, GN, 4.7, 1.7, H1);
  // Le tuyau du poêle : il monte, file sous la galerie jusqu'au mur du sud, traverse le plancher et rejoint le pignon près de l'angle.
  qS.F.tube("fer", [[3.5, 1.58, 4.5, 0.05], [3.5, 2.5, 4.5, 0.045], [3.6, 2.66, 4.76, 0.045], [4, 2.78, 6.1, 0.045], [4.05, 2.86, 6.33, 0.045], [4.05, 3.2, 6.33, 0.045]], { c: "#39424e", cotes: 8, bouts: false });
  Q("mur6").F.tube("fer", [[4.05, 3.12, 6.33, 0.042], [4.05, 5.2, 6.33, 0.042], [4.14, 5.42, 6.33, 0.042], [4.14, HT + 0.9, 6.33, 0.042]], { c: "#39424e", cotes: 8, bouts: false });
  R(3.93, 6.21, 4.17, 6.45, H1, H1 + 2, "tuyau");
  // Le coin salon, au sud de la galerie : deux canapés rouges, un guéridon, un fauteuil vert.
  canape(qS.F, 4.6, 5.2, 4.6, 3.0, { y: H1 });
  R(4.2, 3.0, XE, 5.2, H1, H1 + 0.5, "canapé");
  canape(qS.F, 3.2, 6.38, 1.1, 6.38, { y: H1 });
  R(1.1, 5.98, 3.2, ZS, H1, H1 + 0.5, "canapé");
  Mo.tablePoker(qS.F, 4.6, 6.2, { y: H1, r: 0.3, tapis: "#3a2214", c: "#3a2214" });
  R(4.3, 5.9, 4.9, 6.5, H1, H1 + 0.78, "guéridon");
  lampeTable(qS.F, 4.6, H1 + 0.78, 6.2);
  fauteuil(qS.F, 0.1, 6.3, Math.PI - 0.3, { y: H1 });
  R(-0.26, 5.94, 0.46, 6.66, H1, H1 + 0.5, "fauteuil");
  // Les poutres de rive, sur le vide.
  const rive = (q, a, b) => q.F.poutre("bois", [a[0], H1 - 0.16, a[1]], [b[0], H1 - 0.16, b[1]], 0.24, 0.3, { c: "#4a2c18", ch: 0.02 });
  rive(qS, [XO, GS], [GX, GS]);
  rive(qE, [GX, GS], [GX, GN]);
  rive(qN, [GX, GN], [GO, GN]);
  // Le parapet : une lisse, de larges panneaux pleins, une main courante ; des poteaux à chapiteau, et à mi-travée une paire de balustres.
  const parapet = (axe, fixe, postes, balus, plancher) => {
    const pt = (t) => (axe === "x" ? [t, fixe] : [fixe, t]);
    const bo = (F, cle, l, h, e, t, y, o) => F.boite(cle, axe === "x" ? l : e, h, axe === "x" ? e : l, { x: axe === "x" ? t : fixe, y, z: axe === "x" ? fixe : t, ...o, fil: axe === "x" ? (o?.fil ?? "x") : (o?.fil ?? "z") });
    for (let k = 0; k + 1 < postes.length; k += 1) {
      const t0 = Math.min(postes[k], postes[k + 1]), t1 = Math.max(postes[k], postes[k + 1]);
      const a = pt(t0), b = pt(t1);
      const q = nouveau("parapet", polyBande(a, b, 0.16), H1 + 1.1, false, { siSous: plancher });
      const F = q.F, tm = (t0 + t1) / 2, L = t1 - t0;
      bo(F, "bois", L, 0.15, 0.16, tm, H1 + 0.075, { c: "#4a2c18", ch: 0.012 });
      bo(F, "bois", L, 0.09, 0.14, tm, H1 + 0.955, { c: BD, ch: 0.022 });
      const marques = [t0, ...balus.filter((t) => t > t0 && t < t1).sort((p1, p2) => p1 - p2), t1];
      for (let j = 0; j + 1 < marques.length; j += 1) {
        const m0 = marques[j], m1 = marques[j + 1];
        const a2 = m0 + (j === 0 ? 0.11 : 0.15), b2 = m1 - (j + 2 === marques.length ? 0.11 : 0.15);
        if (b2 - a2 < 0.1) continue;
        const tp = (a2 + b2) / 2, Lp = b2 - a2;
        const aMedaillon = axe === "x" && fixe === GS;
        bo(F, "bois", Lp, 0.76, 0.05, tp, H1 + 0.53, { c: aMedaillon ? "#2c231b" : "#3b2a1a", fil: "y", ch: 0.006 });
        if (!aMedaillon) for (let t = a2 + 0.11; t < b2 - 0.05; t += 0.11) bo(F, "bois", 0.012, 0.74, 0.06, t, H1 + 0.53, { c: "#1c130c", fil: "y", ch: 0.001 });
        // La travée du sud : sur chaque face, le médaillon doré.
        if (aMedaillon && Lp > 0.34) {
          const t0m = a2 + 0.02, t1m = b2 - 0.02, yb = H1 + 0.17, yh = H1 + 0.89, UV = [[0, 0], [1, 0], [1, 1], [0, 1]], UV2 = [[0, 0], [0, 1], [1, 1], [1, 0]];
          if (axe === "x") {
            F.quad("medaillon", [t0m, yb, fixe + 0.028], [t1m, yb, fixe + 0.028], [t1m, yh, fixe + 0.028], [t0m, yh, fixe + 0.028], "#ffffff", UV);
            F.quad("medaillon", [t1m, yb, fixe - 0.028], [t0m, yb, fixe - 0.028], [t0m, yh, fixe - 0.028], [t1m, yh, fixe - 0.028], "#ffffff", UV);
          } else {
            F.quad("medaillon", [fixe + 0.028, yb, t0m], [fixe + 0.028, yh, t0m], [fixe + 0.028, yh, t1m], [fixe + 0.028, yb, t1m], "#ffffff", UV2);
            F.quad("medaillon", [fixe - 0.028, yb, t0m], [fixe - 0.028, yb, t1m], [fixe - 0.028, yh, t1m], [fixe - 0.028, yh, t0m], "#ffffff", UV);
          }
        }
      }
      for (const t of balus.filter((t2) => t2 > t0 && t2 < t1)) for (const s of [-0.07, 0.07]) {
        const [x, z] = pt(t + s);
        F.boite("bois", 0.09, 0.2, 0.09, { x, y: H1 + 0.25, z, c: BM, fil: "y", ch: 0.008 });
        fuseau(F, x, z, [[0.025, H1 + 0.35], [0.055, H1 + 0.44], [0.02, H1 + 0.84], [0.04, H1 + 0.91]], BM, 7);
      }
      bande(a, b, 0.14, H1, H1 + 1.2, "garde-corps");
    }
    // Les poteaux, une seule fois chacun, dans la travée d'à côté.
    postes.forEach((t, k) => {
      if (t === XO) return;
      const [x, z] = pt(t);
      const q = groupes.filter((g) => g.nom === "parapet").at(-(postes.length - 1) + Math.min(k, postes.length - 2));
      poteauR(q.F, x, z, H1 - 0.04, H1 + 1.02);
    });
  };
  parapet("z", GX, [GN, -5.96, -3.28, -0.57, GS], [-7.35, -4.68, -1.92, 0.67], gE);
  parapet("x", GS, [XO, -7.46, -4.91, -2.36, 0.16, GX], [-6.24, -3.69, -1.14, 1.42], gS);
  parapet("x", GN, [-1.44, GX], [-0.05, 1.36], gN);
  /* Ce qui monte du sol : le pilier isolé, le poteau qui sort du comptoir, les colonnes aux bouts du bar. Chacun son groupe, qui se coupe à sa
     base quand il cache le perso (scene.js, efface) : de haut, en cavalière, le pilier le fendait en deux de la tête aux pieds. */
  {
    const x = -0.9, z = GS + 0.02;
    const F = nouveau("pilier", rectM(x - 0.22, z - 0.22, x + 0.22, z + 0.22), Y(3.24) + 0.1).F;
    F.boite("bois", 0.42, 0.06, 0.42, { x, y: 0.03, z, c: "#3f2715", ch: 0.012 });
    F.boite("bois", 0.38, Y(1.02) - 0.06, 0.38, { x, y: (Y(1.02) + 0.06) / 2, z, c: BH, fil: "y", ch: 0.018 });
    tronc(F, x, z, Y(1.02), Y(1.1), 0.19, 0.13, BM, false);
    F.boite("bois", 0.26, Y(2.72) - Y(1.1), 0.26, { x, y: (Y(1.1) + Y(2.72)) / 2, z, c: BM, fil: "y", ch: 0.022 });
    tronc(F, x, z, Y(2.72), Y(2.9), 0.13, 0.17, "#a89a78", false);
    F.boite("bois", 0.36, Y(3.24) - Y(2.9), 0.36, { x, y: (Y(2.9) + Y(3.24)) / 2, z, c: "#a89a78", fil: "y", ch: 0.012 });
    R(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 2.8, "pilier");
    nouveau("poteau", rectM(1.45, 1.98, 1.71, 2.24), H1).F.boite("bois", 0.22, H1 - 1.17, 0.22, { x: 1.58, y: (H1 + 1.17) / 2, z: 2.11, c: BM, fil: "y", ch: 0.018 });
    const C = nouveau("colonne", rectM(2.59, 1.92, 2.84, 2.76), Y(3.24) + 0.1).F;
    colonne(C, 2.74, 2.02);
    colonne(C, 2.69, 2.66);
    R(2.59, 1.92, 2.84, 2.76, 0, 2.8, "colonne");
    const G = nouveau("colonne", rectM(2.59, -6.06, 2.83, -5.14), Y(3.24) + 0.1).F;
    colonne(G, 2.73, -5.96);
    colonne(G, 2.69, -5.24);
    R(2.59, -6.06, 2.83, -5.14, 0, 2.8, "colonne");
  }

  // ---------------------------------------------------------------------------------------- l'escalier en L : un vol vers le nord, un palier, un long vol vers l'est
  {
    /* Les marches sont posées sur un massif plein : qui passe derrière, dans le couloir et la salle de bain sous la galerie, s'y devinait en
       fantôme. L'escalier a donc son groupe, qui se coupe à la hanche du rez-de-chaussée quand il cache le perso resté en bas (scene.js, o.escalier). */
    const qEsc = nouveau("escalier", [[XO, -5.2], [-5.4, -5.2], [-5.4, -8.59], [GO, -8.59], [GO, ZN], [XO, ZN]], H1 + 0.1, false, { escalier: true, coupeMin: Y(1.35) + 0.06 });
    const F = qEsc.F;
    const hP = Y(1.35);    // le palier
    const marche = (x0, z0, x1, z1, h, ox, oz, r) => {
      F.boite("bois", x1 - x0, h - 0.04, z1 - z0, { x: (x0 + x1) / 2, y: (h - 0.04) / 2, z: (z0 + z1) / 2, c: "#3f2715", fil: "y", ch: 0.004 });
      F.boite("bois", x1 - x0 + Math.abs(ox), 0.05, z1 - z0 + Math.abs(oz), { x: (x0 + x1) / 2 + ox / 2, y: h - 0.025, z: (z0 + z1) / 2 + oz / 2, c: BM, fil: ox ? "z" : "x", ch: 0.008 });
      R(x0, z0, x1, z1, 0, h, "marche");
      // Le tapis monte les marches : sur le dessus, et sur le devant.
      const yt = h + 0.004, yb = h - r;
      if (oz) {
        const A = -7.35, B = -5.85, zf = z1 + oz + 0.002;
        F.quad("tapis", [A, yt, z0], [A, yt, zf], [B, yt, zf], [B, yt, z0], "#ffffff", [[A * 2, z0 * 2], [A * 2, zf * 2], [B * 2, zf * 2], [B * 2, z0 * 2]]);
        F.quad("tapis", [A, yb, zf], [B, yb, zf], [B, yt, zf], [A, yt, zf], "#d8d8d8", [[A * 2, 0], [B * 2, 0], [B * 2, r * 2], [A * 2, r * 2]]);
      } else {
        const A = -10.6, B = -9.1, xf = x0 + ox - 0.002;
        F.quad("tapis", [xf, yt, A], [xf, yt, B], [x1, yt, B], [x1, yt, A], "#ffffff", [[xf * 2, A * 2], [xf * 2, B * 2], [x1 * 2, B * 2], [x1 * 2, A * 2]]);
        F.quad("tapis", [xf, yb, A], [xf, yb, B], [xf, yt, B], [xf, yt, A], "#d8d8d8", [[0, A * 2], [0, B * 2], [r * 2, B * 2], [r * 2, A * 2]]);
      }
    };
    const zE0 = -5.2, zE1 = -7.42, n1 = 5, d1 = (zE0 - zE1) / n1, r1 = hP / (n1 + 1);
    for (let k = 0; k < n1; k += 1) marche(XO, zE0 - (k + 1) * d1, -5.46, zE0 - k * d1, r1 * (k + 1), 0, 0.03, r1);
    const palier = [[XO, ZN], [-5, ZN], [-5, -8.59], [-5.38, -8.59], [-5.38, zE1], [XO, zE1]];
    prisme(F, "bois", palier, 0, hP - 0.012, "#3f2715");
    lames(F, palier, hP, [0.3, 0.17, 0.09], "x");
    tapisRect(F, -7.35, -10.6, -5.85, zE1, hP);
    tapisRect(F, -5.85, -10.6, -5, -9.1, hP);
    R(XO, -8.7, -5.38, zE1, 0, hP, "palier");
    R(XO, ZN, -5, -8.7, 0, hP, "palier");
    const n2 = 12, d2 = (GO + 5) / n2, r2 = (H1 - hP) / (n2 + 1);
    for (let k = 0; k < n2; k += 1) marche(-5 + k * d2, ZN, -5 + (k + 1) * d2, -8.59, hP + r2 * (k + 1), -0.03, 0, r2);
    // Les limons le long des murs.
    F.poutre("bois", [XO + 0.05, 0.2, zE0], [XO + 0.05, hP + 0.18, zE1], 0.1, 0.26, { c: B2, ch: 0.012 });
    F.poutre("bois", [-5, hP + 0.18, ZN + 0.05], [GO, H1 + 0.16, ZN + 0.05], 0.1, 0.26, { c: B2, ch: 0.012 });

    // Du bas au palier : le premier poteau, le panneau, les fuseaux espacés.
    const A = [-5.38, -5.95], B = [-5.34, zE1], C = [-5.34, -8.6], D2 = [-4.84, -8.63], E = [-2.35, -8.6], G = [-1.44, GN];
    // Les rampes sont ajourées : une porte derrière elles n'est pas cachée (portes.js).
    const q1 = nouveau("rampe", polyBande(A, C, 0.2), 2.1, false, { ajoure: true });
    const haut1 = (z) => r1 * ((zE0 - z) / d1) + 0.08;
    pente(q1.F, A, B, haut1(A[1]), haut1(B[1]));
    q1.F.boite("bois", 0.05, hP + 0.06, C[1] - B[1] < 0 ? B[1] - C[1] : 0.01, { x: -5.34, y: (hP + 0.06) / 2, z: (B[1] + C[1]) / 2, c: BH, fil: "y", ch: 0.006 });
    poteauR(q1.F, A[0], A[1], 0, Y(1.5));
    poteauR(q1.F, B[0], B[1], 0, Y(2.4));
    poteauR(q1.F, C[0], C[1], 0, Y(2.4));
    q1.F.poutre("bois", [A[0], Y(1.5) - 0.03, A[1]], [B[0], Y(2.4) - 0.1, B[1]], 0.08, 0.09, { c: BD, ch: 0.014 });
    q1.F.poutre("bois", [B[0], Y(2.4) - 0.1, B[1]], [C[0], Y(2.4) - 0.1, C[1]], 0.08, 0.09, { c: BD, ch: 0.014 });
    q1.F.poutre("bois", [C[0], Y(2.4) - 0.1, C[1]], [D2[0], Y(2.4) - 0.1, D2[1]], 0.08, 0.09, { c: BD, ch: 0.014 });
    for (const t of [0.26, 0.5, 0.74]) { const z = A[1] + (B[1] - A[1]) * t, x = A[0] + (B[0] - A[0]) * t; fuseauR(q1.F, x, z, haut1(z) + 0.05, Y(1.5) + (Y(2.4) - Y(1.5) - 0.07) * t - 0.04); }
    for (const t of [0.25, 0.5, 0.75]) fuseauR(q1.F, -5.34, B[1] + (C[1] - B[1]) * t, hP + 0.06, Y(2.4) - 0.14);
    fuseauR(q1.F, -5.09, -8.615, hP + 0.06, Y(2.4) - 0.14);
    bande(A, B, 0.12, 0, 2.1, "rampe");
    bande(B, C, 0.12, 0, 2.1, "rampe");
    bande(C, D2, 0.12, 0, 2.1, "rampe");
    // Le long vol : un mur plein dessous, une longue rampe à fuseaux espacés, un poteau juste avant l'arrivée.
    const q2 = nouveau("rampe2", polyBande([-5.34, -8.62], G, 0.2), H1 + 1.1, false, { ajoure: true });
    const haut2 = (x) => hP + r2 * Math.max(0, Math.min(n2, (x + 5) / d2)) + 0.1;
    pente(q2.F, [-5.34, -8.62], D2, hP + 0.06, haut2(D2[0]));
    pente(q2.F, D2, [GO, GN], haut2(D2[0]), haut2(GO));
    q2.F.boite("bois", GO + 5.34, 1.03, 0.05, { x: (GO - 5.34) / 2, y: 0.515, z: -8.6, c: BOIS_L, fil: "y", ch: 0.006 });
    poteauR(q2.F, D2[0], D2[1], 0, Y(2.4));
    poteauR(q2.F, E[0], E[1], haut2(E[0]) - 0.06, Y(3.94));
    const yR0 = Y(2.4) - 0.1, yR1 = Y(3.94) - 0.08;
    q2.F.poutre("bois", [D2[0], yR0, D2[1]], [E[0], yR1, E[1]], 0.08, 0.09, { c: BD, ch: 0.014 });
    q2.F.poutre("bois", [E[0], yR1, E[1]], [G[0], H1 + 0.96, G[1]], 0.08, 0.09, { c: BD, ch: 0.014 });
    for (let k = 1; k < 5; k += 1) {
      const t = k / 5, x = D2[0] + (E[0] - D2[0]) * t;
      fuseauR(q2.F, x, -8.62, haut2(x) + 0.06, yR0 + (yR1 - yR0) * t - 0.05);
    }
    bande(D2, G, 0.14, 0, H1 + 1.2, "rampe");
  }

  // ---------------------------------------------------------------------------------------- la charpente : plat à l'ouest, pignon à l'est, trois fermes
  {
    const qF = nouveau("charpente", rectM(XO, ZN, XE, ZS), 0, false, { auDessus: HT - 0.5 });
    const F = qF.F;
    const Xp = -1.73, XF = 1.13, YF = Y(8.8), T = "#4a4034", Tb = "#2f2018";
    const plat = [[XO, ZN], [Xp, ZN], [Xp, ZS], [-3.25, ZS], [XO, 2.09]];
    for (let k = 1; k < plat.length - 1; k += 1) F.quad("bois", [plat[0][0], HT, plat[0][1]], [plat[k][0], HT, plat[k][1]], [plat[k + 1][0], HT, plat[k + 1][1]], [plat[k + 1][0], HT, plat[k + 1][1]], T);
    F.quad("bois", [Xp, HT, ZN], [XF, YF, ZN], [XF, YF, ZS], [Xp, HT, ZS], T);
    F.quad("bois", [XF, YF, ZN], [XE, HT, ZN], [XE, HT, ZS], [XF, YF, ZS], T);
    F.quad("bois", [Xp, HT, ZN + 0.02], [XE, HT, ZN + 0.02], [XF, YF, ZN + 0.02], [XF, YF, ZN + 0.02], "#7d7a62");
    F.quad("bois", [XE, HT, ZS - 0.02], [Xp, HT, ZS - 0.02], [XF, YF, ZS - 0.02], [XF, YF, ZS - 0.02], "#7d7a62");
    for (let y = HT + 0.24; y < YF; y += 0.24) for (const z of [ZN + 0.03, ZS - 0.03]) { const k = (y - HT) / (YF - HT), x0 = Xp + (XF - Xp) * k, x1 = XE - (XE - XF) * k; F.boite("bois", x1 - x0, 0.012, 0.02, { x: (x0 + x1) / 2, y, z, c: "#5a5844", ch: 0.002 }); }
    // Le lattis du plat, les pannes du pignon.
    for (let z = ZN + 0.4; z < ZS; z += 0.74) { const x0 = z > 2.09 ? z - 10.06 : XO; F.boite("bois", Xp - x0, 0.05, 0.1, { x: (x0 + Xp) / 2, y: HT - 0.03, z, c: Tb, ch: 0.006 }); }
    for (const [x, y] of [[-0.3, HT + (YF - HT) * 0.5], [XF, YF - 0.05], [3.08, HT + (YF - HT) * 0.5]]) F.poutre("bois", [x, y - 0.06, ZN], [x, y - 0.06, ZS], 0.14, 0.16, { c: Tb, ch: 0.014 });
    // Les fermes : l'entrait d'un mur à l'autre, le poinçon, les arbalétriers, les contrefiches, les liens contre les murs.
    for (const z of [-6, -1.4, 3.4]) {
      F.poutre("bois", [XO, HT - 0.15, z], [XE, HT - 0.15, z], 0.2, 0.26, { c: Tb, ch: 0.02 });
      F.boite("bois", 0.18, YF - HT + 0.1, 0.18, { x: XF, y: (HT + YF - 0.1) / 2, z, c: Tb, fil: "y", ch: 0.014 });
      F.poutre("bois", [Xp, HT - 0.03, z], [XF, YF - 0.1, z], 0.16, 0.2, { c: Tb, ch: 0.016 });
      F.poutre("bois", [XE, HT - 0.03, z], [XF, YF - 0.1, z], 0.16, 0.2, { c: Tb, ch: 0.016 });
      F.poutre("bois", [XF, HT, z], [-0.3, HT + (YF - HT) * 0.48, z], 0.12, 0.14, { c: Tb, ch: 0.012 });
      F.poutre("bois", [XF, HT, z], [3.08, HT + (YF - HT) * 0.48, z], 0.12, 0.14, { c: Tb, ch: 0.012 });
      F.poutre("bois", [XO + 0.05, HT - 0.95, z], [XO + 0.85, HT - 0.2, z], 0.12, 0.14, { c: Tb, ch: 0.012 });
      F.poutre("bois", [XE - 0.05, HT - 0.95, z], [XE - 0.85, HT - 0.2, z], 0.12, 0.14, { c: Tb, ch: 0.012 });
    }
    // L'aile : un plafond bas, à l'étage, sur ses poutres.
    const qP = nouveau("plafondAile", rectM(5.2, -10.33, 11.65, 3.55), 0, false, { auDessus: HT - 0.5 });
    qP.F.quad("bois", [5.2, HT - 0.08, -10.33], [11.65, HT - 0.08, -10.33], [11.65, HT - 0.08, 3.55], [5.2, HT - 0.08, 3.55], T);
    for (const x of [5.32, 7.31, 9.46, 11.48]) qP.F.poutre("bois", [x, HT - 0.18, -10.33], [x, HT - 0.18, 3.55], 0.16, 0.18, { c: Tb, ch: 0.014 });
  }

  // ---------------------------------------------------------------------------------------- l'aile, en haut : trois chambres
  const qA = nouveau("etageAile", rectM(5.2, -10.33, 11.65, 3.55), H1 - 0.02, true);
  {
    const Fa = qA.F;
    lames(Fa, rectM(5.2, -10.33, 11.65, 3.55), H1, [0.3, 0.19, 0.11], "z");
    solidesL.push({ poly: rectM(5.2, -10.33, 11.65, 3.55), y0: H1 - 0.25, y1: H1, nom: "étage" });
    // Le dessous : le plafond des salles du bas, ses poutres.
    Fa.quad("bois", [5.2, H1 - 0.1, -10.33], [11.65, H1 - 0.1, -10.33], [11.65, H1 - 0.1, 3.55], [5.2, H1 - 0.1, 3.55], "#4a4034");
    for (const x of [5.32, 6.69, 8.38, 9.91, 11.46]) Fa.poutre("bois", [x, Y(3.4), -10.33], [x, Y(3.4), 3.55], 0.16, 0.16, { c: "#2f2018", ch: 0.014 });
    // Nord : deux lits étroits, une petite table, un tapis.
    litBois(Fa, 10.55, -9.5, -Math.PI / 2, { y: H1 });
    R(9.5, -9.96, 11.6, -9.04, H1, H1 + 0.56, "lit");
    litBois(Fa, 10.55, -6.9, -Math.PI / 2, { y: H1, couv: "#7a6a4a" });
    R(9.5, -7.36, 11.6, -6.44, H1, H1 + 0.56, "lit");
    Mo.tablePoker(Fa, 11.15, -8.2, { y: H1, r: 0.3, tapis: "#3a2214", c: "#3a2214" });
    R(10.85, -8.5, 11.45, -7.9, H1, H1 + 0.78, "table");
    Fa.boite("mat", 2.4, 0.012, 1.8, { x: 8.3, y: H1 + 0.009, z: -8.2, c: "#4a2a24", ch: 0.002 });
    lampe(8.4, H1 + 1.6, -8.1, 4.6, 1.3, 14);
    Mo.applique(Fa, XE + 0.26, H1 + 1.5, -6.7, 1, 0);
    // Milieu : pareil, les lits en équerre.
    litBois(Fa, 8.2, -1.72, Math.PI / 2, { y: H1 });
    R(7.15, -2.18, 9.25, -1.26, H1, H1 + 0.56, "lit");
    Mo.tablePoker(Fa, 9.65, -1.75, { y: H1, r: 0.3, tapis: "#3a2214", c: "#3a2214" });
    R(9.35, -2.05, 9.95, -1.45, H1, H1 + 0.78, "table");
    litBois(Fa, 10.95, -2.6, 0, { y: H1, couv: "#7a6a4a" });
    R(10.49, -3.65, 11.41, -1.55, H1, H1 + 0.56, "lit");
    Fa.boite("mat", 2.4, 0.012, 1.8, { x: 8.3, y: H1 + 0.009, z: -3.9, c: "#3f2a22", ch: 0.002 });
    lampe(8.3, H1 + 1.6, -3.6, 4.6, 1.3, 15);
    Mo.applique(Fa, XE + 0.26, H1 + 1.5, -2.4, 1, 0);
    // Sud, sur le balcon : la chambre qu'on peut louer. Un lit de fer, une commode, un coffre.
    Mo.lit(Fa, 10.2, -0.1, 0, { y: H1, couv: "#6a5a30" });
    R(9.64, -1.2, 10.76, 1.0, H1, H1 + 0.56, "lit");
    Mo.commode(Fa, 7.2, -0.86, 0, { y: H1 });
    R(6.68, -1.12, 7.72, -0.6, H1, H1 + 1.0, "commode");
    Fa.boite("mat", 1.7, 0.012, 1.15, { x: 8.0, y: H1 + 0.009, z: 1.0, c: "#7a3a2a", ch: 0.002 });
    chaiseS(Fa, 6.2, 2.8, 2.2, { y: H1 });
    Fa.boite("bois", 0.9, 0.5, 0.52, { x: 10.6, y: H1 + 0.25, z: 2.9, c: BM, ch: 0.02 });
    Fa.boite("fer", 0.92, 0.04, 0.54, { x: 10.6, y: H1 + 0.42, z: 2.9, c: "#2b2c30", ch: 0.004 });
    R(10.15, 2.64, 11.05, 3.16, H1, H1 + 0.52, "coffre");
    lampe(8.2, H1 + 1.6, 0.9, 4.6, 1.3, 16);
    Mo.applique(Fa, XE + 0.26, H1 + 1.5, 0, 1, 0);
    // Les portes qui donnent sur la galerie sont ouvertes, contre le mur de la chambre.
    for (const z of [-8.05, -3.8, 1.25]) vantail(qC.F, XE + 0.22, H1, z - 0.55, -0.12, 1.05);
    vantail(qH1.F, 6.2, H1, -5.95 + 0.04, -Math.PI / 2 + 0.16, 1.05);
  }

  // ---------------------------------------------------------------------------------------- la salle : trois tables de bois, sans tapis ; le poker est dans l'arrière-salle
  const F = socle;
  // x, z, le nombre de chaises, l'angle de la première.
  const tables = [[-2.2, -3.4, 4, 0.3], [-5.1, -0.5, 4, 0.5]];
  /* Ceux qui y sont attablés (voir les gens, plus bas) : la table, leur chaise (son rang autour de la table), leur graine. Leur verre est posé devant eux.
     Chacun assis sur une vraie chaise : avant, trois chaises par table pour trois clients posés entre elles, debout, à 24 cm du sol. Il reste une chaise libre à chaque table. */
  const attables = [[0, 0, 14], [0, 2, 20], [0, 3, 23], [1, 2, 26], [1, 0, 29]];
  // Les chaises autour d'une table ronde : rapprochées (97 cm du centre au lieu de 1,02 m), l'assise glisse un peu sous le plateau, comme une chaise qu'on a tirée pour s'asseoir.
  const placer = (x, z, n, dec = 0.3) => Array.from({ length: n }, (_, k) => { const a = dec + (k / n) * Math.PI * 2; return [x + Math.cos(a) * 0.97, z + Math.sin(a) * 0.97, a]; });
  const chaisesDe = tables.map(([x, z, n, dec]) => placer(x, z, n, dec));
  tables.forEach(([x, z], i) => {
    Mo.tablePoker(F, x, z, { tapis: "#3a2214", c: "#2f1a0d" });
    // Les verres des attablés sont posés à part (plus bas) : ils s'en vont avec leur buveur.
    Mo.surLaTable(F, x, z, { cartes: false, places: attables.filter((q) => q[0] === i).map((q) => chaisesDe[i][q[1]][2]), bouteille: true, verres: false });
    chaisesDe[i].forEach(([cx, cz, a]) => chaiseS(F, cx, cz, -a + Math.PI / 2 + Math.PI, { table: { x, z, y: 0.8, r: 0.72 } }));
    R(x - 0.6, z - 0.6, x + 0.6, z + 0.6, 0, 0.78, "table");
    lampeTable(F, x + 0.18, 0.76, z - 0.12, 5.2, 1.7);
  });
  // La troisième, carrée, sous la galerie du sud, devant la fenêtre.
  {
    const x = -1.8, z = 4.2;
    F.boite("bois", 0.96, 0.05, 0.96, { x, y: 0.74, z, c: "#3a2214", ch: 0.012 });
    for (const [dx, dz] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) F.boite("bois", 0.06, 0.72, 0.06, { x: x + dx, y: 0.36, z: z + dz, c: "#2f1a0d", fil: "y", ch: 0.008 });
    chaiseS(F, x - 0.72, z, Math.PI / 2, { table: { x, z, y: 0.77, r: 0.48 } });
    chaiseS(F, x + 0.72, z, -Math.PI / 2, { table: { x, z, y: 0.77, r: 0.48 } });
    R(x - 0.5, z - 0.5, x + 0.5, z + 0.5, 0, 0.77, "table");
    Mo.bout(F, x - 0.04, 0.77, z + 0.12, 0.86, "#20391f");
    lampeTable(F, x + 0.22, 0.77, z - 0.2);
  }
  // Un tabouret oublié contre le mur de l'ouest.
  Mo.tabouret(F, -7.3, -1.7, {});
  R(-7.47, -1.87, -7.13, -1.53, 0, 0.75, "tabouret");
  // Le piano dans l'angle de l'escalier, le dos au mur du long vol : il fait presque face aux battants.
  Mo.piano(F, -4.4, -8.13, 0, {});
  R(-5.2, -8.5, -3.6, -7.83, 0, 1.33, "piano");
  Mo.tabouret(F, -4.4, -7.45, {});
  R(-4.57, -7.62, -4.23, -7.28, 0, 0.75, "tabouret");
  F.boite("toile", 0.38, 0.27, 0.006, { x: -4.4, y: 1.0, z: -8.118, rx: -0.08, c: "#d8cfb4", ch: 0.001 });
  // Sous le long vol, contre le mur : un fauteuil rouge.
  fauteuil(F, -2.6, -8.16, 0, { tissu: "#5a1c20", capiton: "#3a1014", bois: "#2a1410" });
  R(-3, -8.52, -2.2, -7.8, 0, 0.5, "fauteuil");
  // Au bout du bar, un crachoir et un chapeau de paille tombé là ; plus loin, un autre crachoir renversé.
  {
    const crachoir = [[0.08, 0, "#1f1c18", true], [0.12, 0.05, "#26221c"], [0.09, 0.12, "#26221c"], [0.11, 0.16, "#2e2a22"], [0.08, 0.155, "#100e0a"], [0, 0.1, "#100e0a"]];
    F.tour("fer", crachoir, { x: 0.72, z: 3.05, segs: 12 });
    F.dans(0.94, 0.03, 3.12, 0.1, 0.4, -0.06);
    F.tour("toile", [[0.2, 0, "#a88e50", true], [0.19, 0.012, "#d0b878"], [0.1, 0.022, "#c2a866"], [0.095, 0.08, "#c2a866"], [0.06, 0.105, "#b49a58"], [0, 0.11, "#b49a58"]], { segs: 14 });
    F.sors();
    F.dans(-0.75, 0.11, 2.5, 0, 0.6, Math.PI / 2);
    F.tour("fer", crachoir.map(([r, y, c, a]) => [r, y - 0.08, c, a]), { segs: 12 });
    F.sors();
  }
  // Le plancher de la salle n'est pas neuf : des taches sombres, surtout devant le bar, autour des tables et sur le passage. Elles assombrissent ce qui est dessous, sans rien cacher.
  {
    const Lx = XE - XO, Lz = ZS - ZN, E = 56;
    const t = K.peinture(Math.round(Lx * E), Math.round(Lz * E), (g, W, H) => {
      let s = 7;
      const h = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, W, H);
      // Lame par lame, l'usure n'est pas la même.
      for (let z = 0; z < H; z += 0.2 * E) for (let x = 0; x < W;) {
        const l = (0.8 + h() * 3) * E;
        g.fillStyle = `rgba(58,36,22,${(h() * h() * 0.26).toFixed(3)})`;
        g.fillRect(x, z, l, 0.2 * E);
        x += l;
      }
      const tache = (mx, mz, r, a) => {
        const px = (mx - XO) * E, pz = (mz - ZN) * E;
        g.save();
        g.translate(px, pz);
        g.scale(1.5, 0.75);
        const d = g.createRadialGradient(0, 0, 0, 0, 0, r * E);
        d.addColorStop(0, `rgba(46,28,18,${a})`);
        d.addColorStop(0.6, `rgba(46,28,18,${a * 0.55})`);
        d.addColorStop(1, "rgba(46,28,18,0)");
        g.fillStyle = d;
        g.beginPath();
        g.arc(0, 0, r * E, 0, 6.3);
        g.fill();
        g.restore();
      };
      for (let k = 0; k < 54; k += 1) tache(-0.6 + h() * 1.7, -6 + h() * 9.2, 0.22 + h() * 0.55, 0.14 + h() * 0.22);
      for (const [cx, cz, n] of [[-2.2, -3.4, 16], [-5.1, -0.5, 16], [-1.8, 4.2, 9]]) for (let k = 0; k < n; k += 1) tache(cx + (h() - 0.5) * 3, cz + (h() - 0.5) * 3, 0.18 + h() * 0.45, 0.1 + h() * 0.2);
      for (let k = 0; k < 18; k += 1) tache(-1.9 + (h() - 0.5) * 1.8, 5.4 - h() * 7.5, 0.25 + h() * 0.45, 0.08 + h() * 0.14);
      for (let k = 0; k < 40; k += 1) tache(XO + h() * Lx, ZN + h() * Lz, 0.15 + h() * 0.5, 0.05 + h() * 0.13);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(Lx, Lz), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.rotation.x = -Math.PI / 2;
    m.position.set((XO + XE) / 2, 0.006, (ZN + ZS) / 2);
    m.renderOrder = -10;
    scene.add(m);
  }
  lampeTable(F, -3.85, 1.32, -8.26, 4.4, 1.4);
  // Le lustre : une couronne de bois de cerf sur sa chaîne, au milieu du vide. On le voit de près depuis la galerie.
  lustreBois(F, -2.5, 4.42, -3.3, 1.2, HT);
  lampe(-2.5, 4.3, -3.3, 18, 8.4, 2);
  for (const [m, x, y, z, nx, nz] of [["mur8", XO + 0.1, 2.35, -6.2, 1, 0], ["mur8", XO + 0.1, 2.35, 0.45, 1, 0], ["mur6", -1.3 + 2.4, 2.35, ZS - 0.1, 0, -1], ["mur5", XE - 0.1, 2.35, 5.2, -1, 0], ["cloisonN", -0.05, 2.5, GN + 0.1, 0, 1], ["mur0", 3.2, 2.35, ZN + 0.1, 0, 1],
    ["mur0", 0.2, H1 + 1.5, ZN + 0.1, 0, 1], ["cloison", XE - 0.1, H1 + 1.5, -6.0, -1, 0], ["cloison", XE - 0.1, H1 + 1.5, -1.4, -1, 0], ["mur6", 0.7, H1 + 1.5, ZS - 0.1, 0, -1], ["mur6", -3.0 + 0.6, H1 + 1.5, ZS - 0.1, 0, -1]]) {
    Mo.applique(Q(m).F, x, y, z, nx, nz);
    lampe(x + nx * 0.3, y + 0.1, z + nz * 0.3, 4.6, 1.5, 9 + z);
  }

  // ---------------------------------------------------------------------------------------- l'aile, en bas
  {
    // Derrière le bar, la réserve en planches : des tonneaux, une tablette, une peau clouée. Sa fenêtre est condamnée.
    Mo.tonneauB(F, 5.72, 0, -9.82, {});
    R(5.39, -10.15, 6.05, -9.49, 0, 0.84, "tonneau");
    Mo.tonneauB(F, 5.72, 0, -4.68, {});
    R(5.39, -5.01, 6.05, -4.35, 0, 0.84, "tonneau");
    qC.F.boite("bois", 0.3, 0.04, 1.3, { x: XE + 0.34, y: 1.5, z: -6.1, c: "#3a2214", ch: 0.006 });
    for (const z of [-6.5, -5.7]) qC.F.boite("bois", 0.26, 0.2, 0.04, { x: XE + 0.33, y: 1.38, z, c: "#2f1a0d", ch: 0.006 });
    qB.F.boite("mat", 0.9, 0.5, 0.03, { x: 6.1, y: 1.75, z: -4.28, rz: 0.04, c: "#7c6a4a", ch: 0.012 });
    qB.F.boite("mat", 0.4, 0.04, 0.03, { x: 6.1, y: 2.04, z: -4.27, c: "#3a2214", ch: 0.004 });
    lampe(6.6, 2.3, -7.2, 5, 1.2, 11);
    // Les portes de la réserve sont ouvertes.
    vantail(qC.F, XE + 0.22, 0, -8.5, -0.1, 1);
    vantail(qB.F, 7.06, 0, -4.24, Math.PI / 2 + 0.2, 1.0);
    vantail(qB2.F, X84 - 0.22, 0, -8.55, Math.PI + 0.12, 1.05);
    // La chambre du barman : on ne la voit pas dans la visite ; c'est une chambre simple, imaginée.
    Mo.lit(F, 10.7, -9.1, 0, { couv: "#5a3a2a" });
    R(10.14, -10.2, 11.26, -8.0, 0, 0.56, "lit");
    Mo.commode(F, 9.5, -4.5, Math.PI, {});
    R(8.98, -4.76, 10.02, -4.24, 0, 1.0, "commode");
    F.boite("mat", 1.8, 0.012, 1.3, { x: 10, y: 0.009, z: -6.4, c: "#4a2a24", ch: 0.002 });
    chaiseS(F, 9.2, -8.8, 1.2);
    lampe(10, 2.1, -6.6, 4.8, 1.3, 12);
    // Le poker : papier rouge, un grand tapis, la table verte ; des canapés autour pour ceux qui attendent.
    F.boite("mat", 4.2, 0.012, 4.4, { x: 8.45, y: 0.009, z: -0.2, c: "#33201c", ch: 0.002 });
    F.boite("mat", 3.8, 0.014, 4.0, { x: 8.45, y: 0.011, z: -0.2, c: "#4a2a24", ch: 0.002 });
    Mo.tablePoker(F, 8.45, -0.2, { tapis: "#1f4f3c" });
    Mo.surLaTable(F, 8.45, -0.2, { cartes: true, places: placer(8.45, -0.2, 5, 0.5).map((q) => q[2]), bouteille: true, verres: false });
    placer(8.45, -0.2, 5, 0.5).forEach(([cx, cz, a]) => chaiseS(F, cx, cz, -a + Math.PI / 2 + Math.PI, { table: { x: 8.45, z: -0.2, y: 0.8, r: 0.72, poker: true } }));
    R(7.85, -0.8, 9.05, 0.4, 0, 0.78, "table");
    Mo.lampeSuspendue(F, 8.45, 1.95, -0.2, { abat: "#2d4a3a", haut: 0.86, large: 0.34 });
    lampe(8.45, 1.6, -0.2, 5.8, 3.0, 13);
    canape(F, 5.66, -1.4, 5.66, 1.6, {});
    R(5.24, -1.4, 6.06, 1.6, 0, 0.5, "canapé");
    canape(F, 9.2, 2.92, 6.9, 2.92, {});
    R(6.9, 2.52, 9.2, 3.55, 0, 0.5, "canapé");
    fauteuil(F, 10.75, 2.75, Math.PI + 0.5, {});
    R(10.4, 2.4, 11.1, 3.1, 0, 0.5, "fauteuil");
    Mo.tablePoker(F, 11.15, 1.85, { r: 0.28, tapis: "#3a2214", c: "#3a2214" });
    R(10.87, 1.57, 11.43, 2.13, 0, 0.78, "guéridon");
    // Le portemanteau, le banc sous la fenêtre condamnée, le buffet.
    F.tube("bois", [[9.85, 0, 3.1, 0.03], [9.85, 1.85, 3.1, 0.022]], { c: "#2f1a0d", cotes: 6 });
    for (let k = 0; k < 4; k += 1) { const a = k * 1.57 + 0.4; F.tube("bois", [[9.85, 1.6, 3.1, 0.012], [9.85 + Math.cos(a) * 0.2, 1.74, 3.1 + Math.sin(a) * 0.2, 0.008]], { c: "#2f1a0d", cotes: 4 }); }
    Mo.tabouret(F, 11.2, -0.6, {});
    F.boite("bois", 0.5, 1.5, 1.2, { x: 11.3, y: 0.75, z: -2.9, c: "#3a2214", fil: "y", ch: 0.016 });
    R(11.05, -3.5, 11.65, -2.3, 0, 1.6, "buffet");
    for (let k = 0; k < 4; k += 1) Mo.bout(F, 11.2, 1.5, -3.3 + k * 0.26, 0.8);
    // La salle de bain, sous la galerie du nord : le tub, le panier, la table de toilette, l'armoire, les cabinets à réservoir haut.
    F.tour("toile", [[0.05, 0.02, "#b8b6a4"], [0.34, 0.05, "#c9c7b4"], [0.44, 0.34, "#c9c7b4"], [0.46, 0.5, "#d8d6c4"], [0.42, 0.52, "#c4c2b0"], [0.3, 0.2, "#b4b2a0"], [0, 0.12, "#a8a694"]], { x: 0.9, z: -9.26, segs: 18 });
    F.boite("toile", 0.74, 0.34, 0.1, { x: 0.9, y: 0.62, z: -8.92, rx: -0.2, c: "#d0cebc", ch: 0.04 });
    R(0.46, -9.7, 1.34, -8.82, 0, 0.54, "baignoire");
    F.tour("mat", [[0.12, 0.01, "#6a4e30"], [0.22, 0.04, "#7a5c3a"], [0.26, 0.24, "#7a5c3a"], [0.2, 0.22, "#3a2a1a"], [0, 0.06, "#3a2a1a"]], { x: 0.1, z: -9.2, segs: 12 });
    F.boite("bois", 0.5, 0.05, 0.42, { x: -1.3, y: 0.86, z: -10.86, c: "#3a2214", ch: 0.008 });
    for (const [dx, dz] of [[-0.2, -0.16], [0.2, -0.16], [-0.2, 0.16], [0.2, 0.16]]) F.boite("bois", 0.04, 0.86, 0.04, { x: -1.3 + dx, y: 0.43, z: -10.86 + dz, c: "#2f1a0d", fil: "y", ch: 0.006 });
    F.tour("toile", [[0.03, 0.885, "#d8d6c4"], [0.16, 0.92, "#d8d6c4"], [0.17, 0.95, "#e4e2d0"]], { x: -1.3, z: -10.86, segs: 12 });
    F.boite("bois", 0.46, 0.5, 0.03, { x: -1.3, y: 1.42, z: -11.08, c: "#2f1a0d", ch: 0.008 });
    F.boite("laiton", 0.38, 0.42, 0.012, { x: -1.3, y: 1.42, z: -11.06, c: "#c8d0d0", ch: 0.002 });
    R(-1.56, -11.1, -1.04, -10.65, 0, 1.2, "toilette");
    F.boite("bois", 0.5, 1.1, 0.9, { x: -1.3, y: 0.55, z: -9.6, c: "#3a2214", fil: "y", ch: 0.014 });
    R(-1.55, -10.05, -1.05, -9.15, 0, 1.3, "armoire");
    F.boite("bois", 1.0, 0.04, 0.26, { x: 2.0, y: 1.7, z: -8.96, c: "#3a2214", ch: 0.006 });
    Mo.bout(F, 1.8, 1.72, -8.96, 0.7);
    F.boite("bois", 0.44, 0.42, 0.5, { x: 1.2, y: 0.21, z: -10.92, c: "#3a2214", ch: 0.02 });
    F.boite("bois", 0.42, 0.04, 0.44, { x: 1.2, y: 0.44, z: -10.9, c: "#54321d", ch: 0.012 });
    F.boite("bois", 0.56, 0.26, 0.22, { x: 1.2, y: 2.22, z: -11.08, c: "#3a2214", ch: 0.012 });
    F.tube("fer", [[1.2, 2.1, -11.1, 0.016], [1.2, 0.44, -11.12, 0.016]], { c: "#33343a", cotes: 6, bouts: false });
    F.tube("fer", [[1.42, 2.12, -11.02, 0.004], [1.42, 1.5, -11.02, 0.004]], { c: "#26262a", cotes: 4, bouts: false });
    R(0.98, -11.2, 1.42, -10.67, 0, 1.2, "cabinets");
    lampe(0.4, 2.3, -9.9, 4.8, 1.4, 17);
    Mo.applique(qCN.F, 0.4, 2.3, GN - 0.28, 0, -1);
  }

  // ---------------------------------------------------------------------------------------- les cadres, aux emplacements du modèle
  const cadre = (q, x, y, z, ry, tex, W, H, couleur = "#a5823e") => {
    q.F.dans(x, y, z, 0, ry, 0);
    q.F.boite("bois", W + 0.14, H + 0.14, 0.05, { c: couleur, ch: 0.014 });
    q.F.boite("laiton", W + 0.04, H + 0.04, 0.056, { c: "#d0a84e", ch: 0.004 });
    q.F.sors();
    const t = new THREE.Mesh(new THREE.PlaneGeometry(W, H), K.toon("#ffffff", { map: tex, rugueux: 0.4, encreOk: 0, pied: 0, garde: 1 }));
    t.position.set(x + Math.sin(ry) * 0.032, y, z + Math.cos(ry) * 0.032);
    t.rotation.y = ry;
    scene.add(t);
    q.legers.push(t);
  };
  const tP = paysage(), tF = falaises(), tV = portrait();
  const EST = -Math.PI / 2, OUEST = Math.PI / 2, SUD = Math.PI;
  const plaque = (texte) => K.peinture(420, 180, (g, W, H) => {
    g.fillStyle = "#2c1a10";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#c29a48";
    g.font = `700 92px ${K.POLICE}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(texte, W / 2, H / 2 + 4);
  });
  cadre(Q("mur5"), XE - 0.04, 1.92, 3.82, EST, tV, 0.64, 0.9);
  cadre(Q("mur8"), XO + 0.05, 1.82, -5.28, OUEST, tF, 0.69, 0.5, "#6d4a30");
  cadre(Q("mur8"), XO + 0.05, 1.86, -6.3, OUEST, cavalier(), 0.5, 0.66, "#6d4a30");
  cadre(qC, XE - 0.04, 2.5, 2.54, EST, tF, 0.62, 0.42);
  cadre(qC, XE - 0.04, 1.685, 2.55, EST, affiche("WHISKEY", ["2 KP le verre", "Bière 1 KP", "", "Pas de crédit.", "Pas d'armes", "au comptoir."]), 0.62, 0.8, "#6d4a30");
  cadre(qC, XE - 0.04, 1.92, 1.72, EST, tV, 0.42, 0.72, "#6d4a30");
  cadre(Q("mur6"), 1.79, 1.705, ZS - 0.05, SUD, affiche("GRAND BAL", ["Samedi", "à la gare", "", "Orchestre", "et limonade"], "#e8c8a0"), 0.62, 0.81, "#6d4a30");
  cadre(Q("mur6"), -2.5, 1.75, ZS - 0.05, SUD, affichage(), 0.86, 0.72, "#3a2214");
  cadre(gAB, 4.33, 2.34, 0.37, EST, plaque("BEER"), 0.7, 0.3, "#5a3419");
  cadre(gAB, 4.33, 2.34, -3.755, EST, plaque("RYE"), 0.7, 0.3, "#5a3419");
  cadre(Q("mur6"), -1.95, 4.96, ZS - 0.05, SUD, tF, 0.7, 0.5);
  cadre(Q("mur6"), 3.7, 5.01, ZS - 0.05, SUD, tP, 0.7, 0.5);
  cadre(qC, XE - 0.04, 1.88, -9.87, EST, tF, 0.85, 0.6);
  cadre(qCN, -0.05, 1.955, GN + 0.06, 0, tP, 0.8, 0.5);
  cadre(Q("mur0"), -6.815, 3.71, ZN + 0.05, 0, tV, 0.49, 0.64);
  cadre(Q("mur0"), -4.015, 4.31, ZN + 0.05, 0, tF, 0.7, 0.5);
  cadre(gAB, 4.885, 1.85, -1.725, EST, toileChaude(), 0.83, 0.56);
  cadre(qB2, X84 - 0.26, 1.8, -5.9, EST, tP, 0.7, 0.42, "#3a2214");
  // Les trophées : des ramures sur les grosses planches de l'ouest, des têtes de cerf sur la galerie.
  ramure(Q("mur8").F, XO + 0.05, 5.0, -5.2, OUEST, 1.3);
  ramure(Q("mur8").F, XO + 0.05, 5.0, -0.9, OUEST, 1.3);
  ramure(Q("mur8").F, XO + 0.05, 5.1, 0.1, OUEST, 1.1);
  Mo.crane(Q("mur8").F, XO + 0.08, 4.42, -1.0, Math.PI / 2);
  teteCerf(Q("mur8").F, XO + 0.05, 5.05, -9.2, OUEST);
  Mo.crane(Q("mur0").F, 1.4, 4.8, ZN + 0.06, 0);
  teteCerf(Q("mur0").F, -0.1, 4.8, ZN + 0.05, 0);
  ramure(Q("mur0").F, -1.25, 4.9, ZN + 0.05, 0, 1);
  ramure(qC.F, XE - 0.05, 4.8, -1.3, EST, 0.9);
  teteCerf(qC.F, XE - 0.05, 4.8, -6.0 + 0.4, EST);
  teteCerf(Q("mur6").F, 0.92, 4.85, ZS - 0.05, SUD);
  Mo.crane(qC.F, XE - 0.08, 2.32, -5.35, -Math.PI / 2);

  // ---------------------------------------------------------------------------------------- tout finir
  scene.add(socle.finir(null, { plancher: mPlancher(), tapis: mTapis() }));
  for (const q of groupes) {
    const gr = q.F.finir(null, q.mats);
    scene.add(gr);
    occultants.push({ groupe: gr, poly: q.poly, h: q.h, sous: q.sous, dos: q.dos, auDessus: q.auDessus, dessusDe: q.dessusDe, siSous: q.siSous, escalier: q.escalier, ajoure: q.ajoure, coupeMin: q.coupeMin ?? (q.dessusDe !== undefined ? q.dessusDe + 0.5 : undefined), opacite: 1, vise: 1, matieres: Object.values(q.mats), legers: q.legers });
  }

  // ---------------------------------------------------------------------------------------- les battants
  const pivots = [];
  {
    const po = D.portes.battants, dx = Math.SQRT1_2, dz = Math.SQRT1_2, lf = 0.8;
    const faire = (s) => {
      const gond = new THREE.Group();
      // Le long du mur : s = 1 à l'est, -1 à l'ouest.
      gond.position.set(po.x + s * dx * 0.82, 0, po.z + s * dz * 0.82);
      gond.rotation.y = -Math.PI / 4;
      const Fb = new Fabrique();
      Fb.boite("bois", lf, 1.06, 0.03, { x: -s * lf / 2, y: 1.36, c: "#7a4e2a", fil: "y", ch: 0.008 });
      for (let k = 0; k < 8; k += 1) Fb.boite("bois", lf - 0.14, 0.05, 0.05, { x: -s * lf / 2, y: 1.02 + k * 0.095, rx: 0.5, c: "#8f6236", ch: 0.004 });
      Fb.boite("bois", lf, 0.1, 0.04, { x: -s * lf / 2, y: 0.84, c: "#5e3b1f", ch: 0.008 });
      Fb.boite("bois", lf, 0.14, 0.04, { x: -s * lf / 2, y: 1.84, c: "#5e3b1f", ch: 0.008 });
      Fb.finir(gond);
      scene.add(gond);
      Q("mur7").legers.push(gond);
      pivots.push({ gond, s, angle: 0, v: 0, base: gond.rotation.y });
    };
    faire(1);
    faire(-1);
  }

  // ---------------------------------------------------------------------------------------- les gens
  /* Les clients assis le sont pour de bon : la pose assise du Kafmonde, sur le dessus de l'assise, tournés vers la table, le dessin devant le dossier (perso.js).
     Avant, ils étaient debout, montés de 24 cm, entre les chaises : on les voyait plantés derrière un dossier. */
  const SUR_CHAISE = 0.585;
  // Sur la chaise d'une table ronde (placer) : on regarde le centre de la table.
  const aTable = (g, [x, z, a], [tx, tz]) => ({ g, x, z, y: SUR_CHAISE, face: [tx, tz], dossier: { fx: -Math.cos(a), fz: -Math.sin(a), ...DOSSIER_CHAISE } });
  // qui : ceux du saloon du Kafmonde 2D, avec leur apparence (tenues.js).
  const qui = [
    // Le barman, le long de son comptoir, côté est.
    { g: 2, qui: "le barman", x: 3.3, z: -1, y: H_CAILLEBOTIS, chemin: [[3.3, 1.7, 5], [3.3, -4.9, 7], [3.3, -1.2, 4]], vit: 0.9, face: [0, -1] },
    // Au comptoir, debout.
    { g: 5, x: 0.72, z: -3.75, face: [1.5, -3.75] }, { g: 8, x: 0.72, z: -1.45, face: [1.5, -1.45] }, { g: 11, x: 0.72, z: 0.85, face: [1.5, 0.85] }, { g: 13, x: 0.32, z: 1.2, face: [0.72, 0.85] },
    // Aux tables de la salle.
    ...attables.map((e) => { const [t, k, g] = e, c = chaisesDe[t][k]; return { ...aTable(g, c, tables[t]), verre: (F) => Mo.verreDeTable(F, tables[t][0], tables[t][1], c[2], attables.filter((q) => q[0] === t).indexOf(e)) }; }),
    { g: 17, x: -2.52, z: 4.2, y: SUR_CHAISE, face: [-1.8, 4.2], dossier: { fx: 1, fz: 0, ...DOSSIER_CHAISE }, verre: (F) => Mo.verre(F, -2.1, 0.77, 4.26, 0.7) },
    { g: 32, x: -1.08, z: 4.2, y: SUR_CHAISE, face: [-1.8, 4.2], dossier: { fx: -1, fz: 0, ...DOSSIER_CHAISE }, verre: (F) => Mo.chope(F, -1.52, 0.77, 4.3, 0.6, -0.4) },
    // La serveuse, du bar aux tables. Elle contourne la table du nord : tout droit, elle passait au travers du client assis à l'est.
    { g: 38, qui: "la serveuse", x: 0.2, z: -6.2, chemin: [[-0.2, -5.4, 2], [-0.6, -2.6, 0], [-2.2, -1.5, 4], [-3.6, -2.4, 4], [-3.4, 2.9, 4], [-0.2, 3.3, 3], [0.2, -1.4, 3], [0.2, -6.2, 7]], vit: 1.15 },
    // Les deux pianistes, sur le même tabouret (sans dossier), chacun à son tour (pianistes.js) : l'habituel, et le professeur.
    { g: 41, qui: "le pianiste", x: -4.4, z: -7.45, y: 0.745, face: [-4.4, -9], dossier: { fx: 0, fz: -1, dos: 0 } },
    { g: 42, qui: "le professeur", x: -4.4, z: -7.45, y: 0.745, face: [-4.4, -9], dossier: { fx: 0, fz: -1, dos: 0 } },
    // Les joueurs de poker, dans l'arrière-salle.
    ...placer(8.45, -0.2, 5, 0.5).slice(0, 4).map((c, k) => ({ ...aTable(44 + k * 3, c, [8.45, -0.2]), verre: (F) => Mo.verreDeTable(F, 8.45, -0.2, c[2], k) })),
    // Un client qui monte, s'accoude à la galerie et redescend.
    { g: 50, x: -6.5, z: -3.6, chemin: [[-6.5, -8.6, 0.2], [-5.6, -9.9, 0.1], [-1.4, -9.9, 0.2], [0.65, -9.0, 9], [-1.4, -9.9, 0.2], [-5.6, -9.9, 0.1], [-6.5, -8.6, 0.2], [-6.5, -3.6, 12]], vit: 1.25, face: [0.65, -6] },
    // Là-haut : un tour sur la galerie, quelqu'un à la balustrade, quelqu'un au salon.
    { g: 53, x: 3.9, z: -6, y: H1, chemin: [[3.9, 1.2, 8], [3.9, -6.6, 7]], vit: 0.8, face: [0, -3] }, { g: 56, x: -1.14, z: 2.48, y: H1, face: [-1.14, -2] }, { g: 59, x: 2.1, z: 6.3, y: H1 + 0.42, face: [2.1, 3], dossier: { fx: 0, fz: -1, dos: 0.36, large: 0.2 } },
  ];
  const gens = qui.map((q) => ({ f: creerFigurant(scene, q.g, q.qui), ...q, xc: q.x, zc: q.z, yc: q.y ?? 0, etape: 0, attend: Math.random() * 3 }));
  for (const q of gens) if (q.dossier) { q.f.assis = true; q.f.dossier = q.dossier; q.f.solY = q.y > H1 - 0.5 ? H1 : 0; }
  /* Ceux qui boivent au comptoir ont leur verre en main : le dessin du Kafmonde (saloon-carte.js), une gorgée toutes les neuf secondes, pas tous en même temps.
     Le verre se vide en quatre minutes, puis on le leur remplit. Ceux qui sont attablés ont le leur posé devant eux (surLaTable). */
  const BOISSONS = { 5: "whisky", 8: "biere-tiede", 11: "whisky", 13: "biere-tiede" };
  for (const q of gens) if (BOISSONS[q.g]) q.boit = BOISSONS[q.g];
  const boire = (q, now) => {
    const p = q.f.person, d = p.drink;
    if (d && now < d.until) return;
    const at = now - (d ? 0 : (q.g % 9) * 1000 + 30000 * Math.random());
    p.drink = { i: V.enMain(q.boit), at, until: at + 240000, ready: 0 };
  };
  // Une chaise où un client est déjà installé n'est pas libre.
  const chaisesPrises = () => { for (const s of sieges) s.pris = gens.some((q) => !q.absent && !q.chemin && Math.abs(q.yc - (s.y - 0.585)) < 0.6 && Math.hypot(q.x - s.x, q.z - s.z) < 0.55); };
  chaisesPrises();
  /* La salle se remplit avec l'heure (REGLAGES_VIE, directeur.js) : quelques habitués le matin, du monde l'après-midi, salle comble le soir, presque vide
     au petit jour. Ceux qui servent, ceux qui vont et viennent restent ; les autres viennent dans un ordre toujours le même (on retrouve les mêmes têtes). */
  const clients = gens.filter((q) => !q.qui && !q.chemin);
  clients.forEach((q, i) => { q.rang = ((q.g * 7919) % 97) + i * 0.001; });
  clients.sort((a, b) => a.rang - b.rang).forEach((q, i) => { q.rang = i; });
  /* Le verre de chaque attablé, posé à part : quand un client s'en va, son verre restait sur la table. Ils sont dessinés d'un bloc, dans l'ordre où
     les clients viennent (rang) ; quand la salle se vide, on raccourcit le dessin (drawRange) au lieu d'ajouter un objet par verre. */
  const Fv = new Fabrique(), bornes = [new Map()];
  for (const q of [...clients].sort((a, b) => a.rang - b.rang)) { q.verre?.(Fv); bornes.push(new Map([...Fv.lots].map(([k, l]) => [k, l.i.length]))); }
  const verresAttables = Fv.finir();
  scene.add(verresAttables);
  const affluence = (h) => (h >= 6 && h < 11 ? REGLAGES_VIE.saloonMatin.v : h >= 11 && h < 17 ? REGLAGES_VIE.saloonJour.v : h >= 2 && h < 6 ? 0.2 : 1);
  let presents = -1;
  const remplir = () => {
    const n = Math.round(affluence(VIE.heure) * clients.length);
    if (n === presents) return;
    presents = n;
    for (const q of clients) { q.absent = q.rang >= n; if (q.absent) { q.f.montrer(false); q.vu = false; } }
    for (const m of verresAttables.children) m.geometry.setDrawRange(0, bornes[n]?.get(m.name) ?? 0);
    chaisesPrises();
  };
  /* Ce que les envies du saloon ont besoin de savoir (envies.js) : où l'on s'accoude au comptoir, où le barman sert et où il prend la bouteille, le poêle et sa cafetière,
     les chaises, le piano et les crachoirs ; et qui sert. Le comptoir court du nord au sud : le client à l'ouest (x = 0,72), le verre posé au bord (x = 1,4), le barman sur son estrade.
     Le barman sert à plus d'un mètre du bord de son côté : plus près, le plateau du comptoir (85 cm de profondeur) cacherait son visage. Il verse devant lui, pose le verre au fond du plateau, le fait glisser. */
  const envies = {
    comptoir: { xClient: 0.72, xVerre: 1.4, xVerse: 1.9, yDessus: 1.17, xBarman: 3.1, xEtagere: 3.92, z0: -5.15, z1: 2.25, cafe: [3.5, 3.82], rye: -3.75, biere: 0.37 },
    poele: { x: 3.5, y: 1.0, z: 4.5 },
    sieges, piano: { x: -4.4, z: -7.45, y: 0.75, touches: [-4.4, -7.95] }, crachoirs: [[0.94, -5.0, 0.17], [0.94, 2.0, 0.17], [0.72, 3.05, 0.16]],
    barman: gens.find((q) => q.g === 2), serveuse: gens.find((q) => q.g === 38), pianiste: gens.find((q) => q.g === 41), pianiste2: gens.find((q) => q.g === 42),
  };

  // Les murs en dernier : c'est eux qui ont le dernier mot quand un meuble nous pousse.
  // Les murs en dernier : ils ont le dernier mot sur ce qu'un meuble aurait poussé. Et on ne marche pas sur leur haut.
  const sommet = (s) => (s.y1 >= HT - 0.3 ? { ...s, y1: s.y1 + 30 } : s);
  const solides = prepare([...solidesL.filter((s) => !s.nom?.startsWith("mur")), ...solidesL.filter((s) => s.nom?.startsWith("mur"))].map(sommet));
  const limites = { minX: -14, maxX: 14, minZ: -14, maxZ: 12 };
  // Le miroir : une prise de vue de la salle, depuis lui-même.
  let pris = false;
  const capturer = (renderer) => {
    if (pris) return;
    pris = true;
    const cible = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
    const cam = new THREE.CubeCamera(0.1, 80, cible);
    cam.position.set(CM[0] - 0.3, CM[1], CM[2]);
    scene.add(cam);
    miroir.visible = false;
    cam.update(renderer, scene);
    miroir.visible = true;
    scene.remove(cam);
    miroirMat.envMap = cible.texture;
    miroirMat.reflectivity = 0.9;
    miroirMat.needsUpdate = true;
  };
  return {
    lampes, rais, capturer, p, scene, solides, limites, occultants, jour, ambiance: 0.52, contour: MURS, envies, passages,
    // L'escalier en L, comme un passage (portes.js) : au pied du premier vol, vers la galerie ; en haut du second, vers la salle.
    escaliers: [
      { x: (XO - 5.46) / 2, y: 0, z: -4.85, nx: 0, nz: -1, l: 2.4, nom: "Galerie" },
      { x: GO + 0.35, y: H1, z: (ZN - 8.59) / 2, nx: -1, nz: 0, l: 2.5, nom: "Salle" },
    ],
    maj(dt, now, corps, camera) {
      remplir();
      for (const q of gens) {
        if (q.absent) continue;
        if (q.boit) boire(q, now);
        let vx = 0, vz = 0;
        if (q.pilote) {
          // Mené par une envie (envies.js) : le barman qui va chercher la bouteille, la serveuse qui porte l'assiette. Tout droit, puis il attend là.
          const c = q.pilote, dx = c.x - q.xc, dz = c.z - q.zc, n = Math.hypot(dx, dz);
          c.la = n < 0.04;
          if (!c.la) { const v = Math.min(c.vit ?? 1.6, n / Math.max(dt, 1e-3)); vx = (dx / n) * v; vz = (dz / n) * v; q.xc += vx * dt; q.zc += vz * dt; }
        } else if (q.chemin) {
          if (q.attend > 0) q.attend -= dt;
          else {
            const c = q.chemin[q.etape];
            const dx = c[0] - q.xc, dz = c[1] - q.zc, n = Math.hypot(dx, dz);
            if (n < 0.12) { q.attend = c[2] * (0.7 + Math.random() * 0.6); q.etape = (q.etape + 1) % q.chemin.length; }
            else { const v = q.vit ?? 1; vx = (dx / n) * v; vz = (dz / n) * v; q.xc += vx * dt; q.zc += vz * dt; }
          }
        }
        // Le plancher sous ses pieds : il suit les marches de l'escalier.
        const assisLa = q.y !== undefined && !q.chemin && !q.pilote;
        // Un pianiste qui se lève marche debout ; rassis, il reprend la pose.
        if (q.dossier) q.f.assis = !q.pilote;
        const yVise = assisLa ? q.y : solSous(solides, q.xc, q.zc, q.yc + 0.34);
        q.yc += (yVise - q.yc) * Math.min(1, dt * 12);
        /* Tous regardent ce qui les occupe. Quand on passe, la plupart continuent ; certains nous suivent des yeux, quelques-uns se tournent
           (perso.js, regardPassant). Celui qu'une envie mène, celui qui marche, le pianiste, ne lèvent pas le nez. */
        const ex = corps.x - q.xc, ez = corps.z - q.zc;
        const memeEtage = Math.abs(corps.y - q.yc) < 1;
        const occupe = Boolean(q.pilote || vx || vz) || q === envies.pianiste || q === envies.pianiste2;
        const fx0 = q.face ? q.face[0] - q.xc : 0, fz0 = q.face ? q.face[1] - q.zc : 0;
        const regard = regardPassant(q.regardP ||= {}, ex, ez, memeEtage ? Math.hypot(ex, ez) : 1e9, fx0, fz0, occupe, dt);
        q.f.oeil = regard === 1 ? [corps.x, corps.z] : null;
        const vers = q.pilote?.face || (regard === 2 ? [corps.x, corps.z] : q.face);
        const fx = vers ? vers[0] - q.xc : 0, fz = vers ? vers[1] - q.zc : 0;
        const sur = q.yc > 2 ? occultants.find((o) => o.sous && dedans(o.poly, q.xc, q.zc)) : null;
        const vu = !(sur && sur.opacite < 0.5);
        if (vu !== q.vu) { q.f.montrer(vu); q.vu = vu; }
        if (vu) q.f.maj(q.xc, q.yc, q.zc, vx, vz, camera, now, dt, 1, true, fx, fz);
      }
      const po = D.portes.battants;
      for (const b of pivots) {
        const pres = Math.hypot(corps.x - po.x, corps.z - po.z) < 1.6 && corps.y < 1;
        b.v += (((pres ? 1.25 : 0) - b.angle) * 46 - b.v * 3.4) * dt;
        b.angle += b.v * dt;
        b.gond.rotation.y = b.base + b.s * b.angle;
      }
    },
  };
}
