/* Armadillo en 3D — l'intérieur du saloon, relevé sur le modèle du vrai bâtiment : la grande salle à double hauteur et sa charpente, la galerie en U à parapet plein, l'escalier en L, le bar en C et son arrière-bar à trois arches, la réserve sous la galerie, les deux salles basses et les trois chambres de l'aile.
   Le repère est celui du saloon (S_MURS, plan.js), le plancher à y = 0. Les cinq portes du dehors mènent chacune au bon endroit : les battants, la porte du sud, celle de derrière, et à l'étage celles des deux balcons. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, nouvellesMatieres } from "./fabrique.js";
import * as Mo from "./mobilier.js";
import { creerFigurant } from "./perso.js";
import { prepare, solSous, dedans } from "./physique.js";
import { SALOON } from "./plan.js";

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

/* Tout ce qui suit est relevé sur le modèle du vrai bâtiment : les murs, les ouvertures, la galerie, l'escalier, le bar, l'arrière-bar, la charpente, les chambres. Les cotes y sont celles du modèle, dont le plancher est à 0,44 m : Y() les ramène à notre plancher.
   Le modèle n'a ni meubles ni couleurs : les tables, le piano, le poêle, les chaises, les lits et les teintes sont interprétés. */
const Y = (y) => y - 0.44;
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
  const tPapierBas = papier("#4e1a18", "#6e2e24"), tPapierHaut = papier("#5e5230", "#766838");
  const tDehors = leDehors();
  const jour = new THREE.MeshBasicMaterial({ color: "#ffffff", map: tDehors });
  const mRai = new THREE.MeshBasicMaterial({ color: "#ffdba6", vertexColors: true, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  rais.push(mRai);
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

  const grain = K.grainBois();
  const mPlancher = () => K.toon("#ffffff", { vertexColors: true, map: grain.map, relief: grain.relief, rugueux: 0.3, encreOk: 0.42, pied: 0 });
  // Un groupe qui s'efface d'un bloc, avec ses matières à lui.
  const groupes = [];
  const nouveau = (nom, poly, h, sous = false, extra = {}) => {
    const q = { nom, poly, h, sous, F: new Fabrique(), mats: nouvellesMatieres(), legers: [], ...extra };
    q.mats.plancher = mPlancher();
    q.mats.papierBas = K.toon("#ffffff", { map: tPapierBas, vertexColors: true, rugueux: 0.86, encreOk: 0.4, pied: 0, garde: 1 });
    q.mats.papierHaut = K.toon("#ffffff", { map: tPapierHaut, vertexColors: true, rugueux: 0.86, encreOk: 0.4, pied: 0, garde: 1 });
    groupes.push(q);
    return q;
  };
  const Q = (nom) => groupes.find((g) => g.nom === nom);
  const socle = new Fabrique();    // ce qui ne s'efface jamais : le plancher, le bar, l'escalier, le mobilier
  const centre = (poly) => [poly.reduce((s, v) => s + v[0], 0) / poly.length, poly.reduce((s, v) => s + v[1], 0) / poly.length];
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
    F.boite("bois", 0.2, y1 - Y(3.0), 0.2, { x, y: (Y(3.0) + y1) / 2, z, c, fil: "y", ch: 0.01 });
  };
  const pilastre = (F, x, z, c = B2) => {
    F.boite("bois", 0.2, 0.18, 0.2, { x, y: 0.11, z, c, fil: "y", ch: 0.012 });
    fuseau(F, x, z, PR_PILASTRE, c, 8);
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
  // Un vantail ouvert : le gond en (x, z), il part selon l'angle ry.
  const vantail = (F, x, y, z, ry, l = 1, h = 2.12) => {
    F.dans(x, y, z, 0, ry, 0);
    F.boite("bois", l, h, 0.045, { x: l / 2, y: h / 2, c: "#54321d", fil: "y", ch: 0.006 });
    for (const [yy, hh] of [[h * 0.72, h * 0.34], [h * 0.27, h * 0.36]]) F.boite("bois", l - 0.26, hh, 0.06, { x: l / 2, y: yy, c: "#6a4226", fil: "y", ch: 0.01 });
    F.tour("laiton", [[0.012, -0.03, "#c9a14e"], [0.028, 0, "#c9a14e"], [0.012, 0.03, "#c9a14e"]], { x: l - 0.08, y: h * 0.47, z: 0.05, segs: 8 });
    F.sors();
  };

  // ---------------------------------------------------------------------------------------- le plancher
  lames(socle, MURS, 0, [0.3, 0.17, 0.09], "x");

  // ---------------------------------------------------------------------------------------- les murs, avec leurs ouvertures, telles que sur le modèle
  const FEN_B = { l: 0.8, y0: Y(1.5), y1: Y(2.8) }, FEN_H = { l: 0.8, y0: Y(4.5), y1: Y(5.7) };
  const PORTE_H = (u) => ({ u, l: 1.1, y0: H1, y1: H1 + 2.2, porte: true });
  const TROUS = {
    0: [{ u: 11.82, l: 1.0, y0: 0, y1: 2.2, porte: true }, { u: 11.37, ...FEN_H }],    // au nord, une seule fenêtre haute : le reste est couvert de cadres
    1: [], 2: [{ u: 2.21, ...FEN_H }],
    3: [{ u: 2.1, ...FEN_B }, { u: 11.28, ...FEN_B }, { u: 2.09, ...FEN_H }, { u: 6.63, ...FEN_H }, { u: 11.28, ...FEN_H }],
    4: [{ u: 3.27, l: 1.0, y0: H1, y1: H1 + 2.14, porte: true }], 5: [],
    6: [{ u: 6.48, ...FEN_B }, { u: 2.42, ...FEN_B }, { u: 4.45, l: 1.0, y0: 0, y1: 2.2, porte: true }, { u: 5.66, ...FEN_H }, { u: 2.88, ...FEN_H }],
    7: [{ u: 3.04, l: 1.64, y0: 0, y1: 2.16, porte: true }, { u: 3.0, l: 1.84, y0: H1, y1: 5.34, porte: true }, { u: 5.03, ...FEN_B }, { u: 1.16, ...FEN_B }, { u: 5.06, ...FEN_H }, { u: 1.17, ...FEN_H }],
    8: [{ u: 6.32, ...FEN_B }, { u: 2.66, ...FEN_B }, { u: 9.69, ...FEN_H }, { u: 5.69, ...FEN_H }, { u: 1.44, ...FEN_H }],
  };
  const BOIS_L = "#5c3620", BOIS_S = "#3a2214";
  // Le lambris s'arrête à hauteur de hanche, en bas comme à la galerie ; le papier peint au-dessus, jusqu'à la corniche.
  const revetir = (F, ua, ub, y0, y1) => {
    const L = ub - ua, xm = (ua + ub) / 2;
    if (L < 0.02) return;
    const bande2 = (a, b, fn) => { const c = Math.max(a, y0), d = Math.min(b, y1); if (d - c > 0.004) fn(c, d); };
    const panneaux = (c, d, cc) => {
      F.boite("bois", L, d - c, 0.03, { x: xm, y: (c + d) / 2, z: 0.016, c: cc, fil: "y", ch: 0.004 });
      for (let u = Math.ceil(ua / 0.78) * 0.78; u < ub; u += 0.78) F.boite("bois", 0.05, d - c, 0.02, { x: u, y: (c + d) / 2, z: 0.038, c: BOIS_S, fil: "y", ch: 0.004 });
    };
    const papierM = (c, d, cle, tint) => F.quad(cle, [ua, c, 0.012], [ub, c, 0.012], [ub, d, 0.012], [ua, d, 0.012], tint, [[ua, c], [ub, c], [ub, d], [ua, d]]);
    bande2(0, 0.14, (c, d) => F.boite("bois", L, d - c, 0.05, { x: xm, y: (c + d) / 2, z: 0.03, c: BOIS_S, ch: 0.006 }));
    bande2(0.14, 1.0, (c, d) => panneaux(c, d, BOIS_L));
    bande2(1.0, 1.06, (c, d) => F.boite("bois", L, d - c, 0.07, { x: xm, y: (c + d) / 2, z: 0.03, c: "#7a4a2a", ch: 0.012 }));
    bande2(1.06, 2.92, (c, d) => papierM(c, d, "papierBas", "#ffffff"));
    bande2(2.92, H1, (c, d) => F.boite("bois", L, d - c, 0.1, { x: xm, y: (c + d) / 2, z: 0.05, c: "#4a2c18", ch: 0.018 }));
    bande2(H1, H1 + 0.94, (c, d) => panneaux(c, d, "#54392a"));
    bande2(H1 + 0.94, H1 + 1.0, (c, d) => F.boite("bois", L, d - c, 0.07, { x: xm, y: (c + d) / 2, z: 0.03, c: "#6d4a30", ch: 0.012 }));
    bande2(H1 + 1.0, 5.98, (c, d) => papierM(c, d, "papierHaut", "#ffffff"));
    bande2(5.98, HT, (c, d) => F.boite("bois", L, d - c, 0.12, { x: xm, y: (c + d) / 2, z: 0.06, c: "#3a2214", ch: 0.02 }));
  };
  let legerDuMur = null;
  const mur = (i, a, b, trous, F, yBas = 0, yHaut = HT, dehors = true, deuxFaces = false, solide = true) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), th = Math.atan2(-dz, dx);
    F.dans(a[0], 0, a[1], 0, th, 0);
    // Les tranches verticales entre les ouvertures.
    const bords = new Set([0, L]);
    for (const t of trous) { bords.add(Math.max(0, t.u - t.l / 2)); bords.add(Math.min(L, t.u + t.l / 2)); }
    const u = [...bords].sort((p1, p2) => p1 - p2);
    for (let k = 0; k < u.length - 1; k += 1) {
      const ua = u[k], ub = u[k + 1], m = (ua + ub) / 2;
      const coupes = trous.filter((t) => t.u - t.l / 2 <= m && t.u + t.l / 2 >= m).sort((t1, t2) => t1.y0 - t2.y0);
      let y = yBas;
      const plein = (y0, y1) => {
        if (y1 - y0 < 0.002) return;
        F.boite("bois", ub - ua, y1 - y0, 0.2, { x: m, y: (y0 + y1) / 2, z: -0.1, c: "#3a2616", fil: "y", ch: 0.002 });
        revetir(F, ua, ub, y0, y1);
        if (deuxFaces) { F.dans(0, 0, -0.2, 0, Math.PI, 0); revetir(F, -ub, -ua, y0, y1); F.sors(); }
      };
      for (const t of coupes) { plein(y, t.y0); y = t.y1; }
      plein(y, yHaut);
    }
    // Les cadres des ouvertures, et ce qu'on voit derrière : le jour.
    for (const t of trous) {
      const x0 = t.u - t.l / 2, x1 = t.u + t.l / 2;
      const c = t.porte ? "#4a2c18" : "#6d4a30";
      for (const x of [x0 - 0.05, x1 + 0.05]) F.boite("bois", 0.1, t.y1 - t.y0 + 0.1, 0.26, { x, y: (t.y0 + t.y1) / 2 + 0.02, z: -0.08, c, fil: "y", ch: 0.01 });
      F.boite("bois", t.l + 0.3, 0.14, 0.28, { x: t.u, y: t.y1 + 0.07, z: -0.08, c, ch: 0.014 });
      if (t.y0 > 0.2 && !t.porte) F.boite("bois", t.l + 0.24, 0.07, 0.3, { x: t.u, y: t.y0 - 0.02, z: -0.02, c: "#7a5636", ch: 0.012 });
      if (!t.porte) {
        // Les petits bois, les rideaux de chaque côté.
        F.boite("bois", 0.026, t.y1 - t.y0, 0.03, { x: t.u, y: (t.y0 + t.y1) / 2, z: -0.1, c, fil: "y", ch: 0.003 });
        F.boite("bois", t.l, 0.026, 0.03, { x: t.u, y: (t.y0 + t.y1) / 2, z: -0.1, c, ch: 0.003 });
        for (const s of [-1, 1]) {
          F.boite("mat", 0.2, t.y1 - t.y0 + 0.2, 0.03, { x: t.u + s * (t.l / 2 + 0.03), y: (t.y0 + t.y1) / 2 - 0.02, z: 0.1, c: t.y0 > 2 ? "#5d6a4a" : "#7c2a24", ch: 0.012 });
          for (let q = -1; q <= 1; q += 1) F.boite("mat", 0.018, t.y1 - t.y0 + 0.2, 0.04, { x: t.u + s * (t.l / 2 + 0.03) + q * 0.06, y: (t.y0 + t.y1) / 2 - 0.02, z: 0.104, c: t.y0 > 2 ? "#47523a" : "#5a1e1c", ch: 0.003 });
        }
        F.boite("laiton", t.l + 0.6, 0.02, 0.02, { x: t.u, y: t.y1 + 0.17, z: 0.1, c: "#b09a68", ch: 0.003 });
      }
    }
    F.sors();
    // Le jour derrière les trous, et ce qu'il projette.
    const ca = dx / L, sa = dz / L, nx = -dz / L, nz = dx / L;
    for (const t of dehors ? trous : []) {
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
      if (t.porte) continue;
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
      const mr = new THREE.Mesh(gr, mRai);
      mr.renderOrder = 4;
      scene.add(mr);
    }
    // Ce qui arrête, à chaque niveau, en laissant les portes.
    const ep = 0.32;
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
    }
  };
  const polyMur = (a, b, e = 0.4) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
    return [[a[0] - nx * e, a[1] - nz * e], [b[0] - nx * e, b[1] - nz * e], [b[0] + nx * 0.05, b[1] + nz * 0.05], [a[0] + nx * 0.05, a[1] + nz * 0.05]];
  };
  for (let i = 0; i < MURS.length; i += 1) {
    let a = MURS[i], b = MURS[(i + 1) % MURS.length];
    // Le mur de la salle, à l'est, est dans l'alignement de la cloison de l'aile.
    if (i === 1 || i === 5) { a = [XE, a[1]]; b = [XE, b[1]]; }
    // Vu de l'extérieur, un mur n'est plus là : la caméra voit la pièce, comme dans une maison de poupée.
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const q = nouveau(`mur${i}`, polyMur(a, b), HT + 2, false, { dos: { x: a[0], z: a[1], nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l } });
    legerDuMur = q.legers;
    mur(i, a, b, TROUS[i], q.F);
    legerDuMur = null;
  }
  // La cloison de l'aile : une porte en bas (la salle nord), trois en haut (les chambres).
  const qC = nouveau("cloison", polyMur([XE, -10.33], [XE, 3.55]), HT + 2);
  mur(9, [XE, -10.33], [XE, 3.55], [{ u: 2.33, l: 1.0, y0: 0, y1: 2.2, porte: true }, PORTE_H(2.28), PORTE_H(6.53), PORTE_H(11.58)], qC.F, 0, HT, false, true);
  // La cloison sous la galerie du nord : la réserve est derrière, on y entre par l'est.
  const qCN = nouveau("cloisonN", polyMur([GO, GN], [2.7, GN]), H1);
  mur(10, [GO, GN], [2.7, GN], [], qCN.F, 0, H1 - 0.04, false, true);
  mur(11, [GO, GN], [GO, ZN], [], qCN.F, 0, H1 - 0.04, false, false, false);
  R(GO, ZN, GO + 0.04, GN, 0, 2.86, "cloison");
  const qRes = nouveau("cloisonR", polyMur([2.7, -10.2], [2.7, ZN]), H1);
  mur(12, [2.7, -10.2], [2.7, ZN], [], qRes.F, 0, H1 - 0.04, false, true);
  qRes.F.boite("bois", 0.24, H1 - 2.24, 1.6, { x: 2.6, y: (H1 + 2.2) / 2, z: -9.42, c: "#3a2214", ch: 0.012 });
  qRes.F.boite("bois", 0.12, 2.2, 0.12, { x: 2.6, y: 1.1, z: GN - 0.06, c: "#3a2214", fil: "y", ch: 0.01 });
  // Au rez-de-chaussée de l'aile : entre les deux salles, une seule porte.
  const qB = nouveau("cloisonBas", polyMur([5.24, -4], [11.65, -4]), H1);
  mur(13, [5.24, -4], [11.65, -4], [{ u: 2.31, l: 1.1, y0: 0, y1: 2.2, porte: true }], qB.F, 0, H1 - 0.04, false, true);
  // À l'étage : les chambres du nord et du milieu communiquent ; celle du sud, non.
  const qH1 = nouveau("cloisonH", polyMur([5.24, -5.95], [11.65, -5.95]), HT + 1, false, { dessusDe: H1 });
  mur(14, [5.24, -5.95], [11.65, -5.95], [PORTE_H(1.51)], qH1.F, H1, HT, false, true);
  const qH2 = nouveau("cloisonH", polyMur([5.24, -1.2], [11.65, -1.2]), HT + 1, false, { dessusDe: H1 });
  mur(15, [5.24, -1.2], [11.65, -1.2], [], qH2.F, H1, HT, false, true);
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
    // Sur le comptoir.
    Mo.pompes(F, 1.72, -3.2, 1.17);
    Mo.pompes(F, 1.72, 0.2, 1.17);
    for (const [z, b] of [[-4.6, 1], [-3.9, 0], [-2.5, 1], [-1.5, 0], [-0.9, 1], [0.9, 0], [1.7, 1]]) {
      Mo.verre(F, 1.44, 1.17, z, 0.8);
      if (b) Mo.bout(F, 1.6, 1.17, z + 0.14, 0.86);
    }
    Mo.verre(F, 1.7, 1.17, 5.2, 0.8);
    Mo.bout(F, 1.86, 1.17, 5.4, 0.86);
    // Les tabourets, et les crachoirs au pied du bar.
    for (const z of [-4.9, -3.75, -2.6, -1.45, -0.3, 0.85, 1.95]) Mo.tabouret(F, 0.74, z, {});
    for (const z of [-4.2, -1.1, 1.4]) F.tour("laiton", [[0.09, 0, "#a88a48", true], [0.14, 0.06, "#b89a58"], [0.1, 0.12, "#b89a58"], [0.13, 0.17, "#c9a14e"], [0.1, 0.16, "#2a1c10"], [0, 0.1, "#2a1c10"]], { x: 0.98, z, segs: 12 });
    // Le côté sud, derrière le comptoir : des caisses, un tonneau en perce.
    Mo.tonneauB(F, 4.45, 0, 5.9, {});
    R(4.12, 5.57, 4.78, 6.23, 0, 1.6, "tonneau");
    Mo.tonneauB(F, 3.6, 0, 6.2, {});
    R(3.27, 5.87, 3.93, 6.53, 0, 1.6, "tonneau");
    Mo.caisseB(F, 4.55, 0, 4.7, 0.62, 0.1);
    R(4.24, 4.39, 4.86, 5.01, 0, 1.6, "caisse");
  }

  // ---------------------------------------------------------------------------------------- l'arrière-bar : sur le mur de l'est, trois arches et le long miroir
  const gAB = nouveau("arriere-bar", rectM(4.2, -4.95, XE, 1.55), 2.95);
  const CM = [XE - 0.1, Y(2.26), -1.71];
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
      for (let k = -3; k <= 3; k += 1) if (k) Mo.bout(F, u + k * 0.2, Y(1.95) + 0.02, 0.26, 0.74 + (k & 1) * 0.1);
    }
    // Ce qu'on boit, tout le long.
    for (let u = -4.4; u < 1.2; u += 0.38) {
      if (Math.abs(u + 1.1) < 0.3) continue;
      Mo.bout(F, u, 1.18, 0.3 + ((u * 7) % 0.1), 0.86);
      if (Math.round(u * 10) % 3 === 0) Mo.verre(F, u + 0.12, 1.18, 0.56, 0.8);
    }
    // La caisse enregistreuse, au milieu.
    F.boite("laiton", 0.42, 0.36, 0.34, { x: -1.1, y: 1.36, z: 0.46, c: "#b08a44", ch: 0.03 });
    F.boite("laiton", 0.32, 0.1, 0.02, { x: -1.1, y: 1.46, z: 0.64, c: "#e0c67c", ch: 0.004 });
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
    const q = nouveau(nom, poly, H1 - 0.02, true, { cote: centre(poly) });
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
  // Les poutres de rive, sur le vide.
  const rive = (q, a, b) => q.F.poutre("bois", [a[0], H1 - 0.15, a[1]], [b[0], H1 - 0.15, b[1]], 0.24, 0.3, { c: "#4a2c18", ch: 0.02 });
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
      const q = nouveau("parapet", polyBande(a, b, 0.16), H1 + 1.1, false, { cote: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], siSous: plancher });
      const F = q.F, tm = (t0 + t1) / 2, L = t1 - t0;
      bo(F, "bois", L, 0.15, 0.16, tm, H1 + 0.075, { c: "#4a2c18", ch: 0.012 });
      bo(F, "bois", L, 0.09, 0.14, tm, H1 + 0.955, { c: BD, ch: 0.022 });
      const marques = [t0, ...balus.filter((t) => t > t0 && t < t1).sort((p1, p2) => p1 - p2), t1];
      for (let j = 0; j + 1 < marques.length; j += 1) {
        const m0 = marques[j], m1 = marques[j + 1];
        const a2 = m0 + (j === 0 ? 0.11 : 0.15), b2 = m1 - (j + 2 === marques.length ? 0.11 : 0.15);
        if (b2 - a2 < 0.1) continue;
        const tp = (a2 + b2) / 2, Lp = b2 - a2;
        bo(F, "bois", Lp, 0.76, 0.05, tp, H1 + 0.53, { c: BH, fil: "y", ch: 0.006 });
        if (Lp > 0.34) bo(F, "bois", Lp - 0.18, 0.54, 0.085, tp, H1 + 0.53, { c: "#6a4226", fil: "y", ch: 0.014 });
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
  // Ce qui monte du sol : le pilier isolé, le poteau qui sort du comptoir, les colonnes aux bouts du bar.
  {
    const F = qS.F;
    const x = -0.9, z = GS + 0.02;
    F.boite("bois", 0.42, 0.06, 0.42, { x, y: 0.03, z, c: "#3f2715", ch: 0.012 });
    F.boite("bois", 0.38, Y(1.02) - 0.06, 0.38, { x, y: (Y(1.02) + 0.06) / 2, z, c: BH, fil: "y", ch: 0.018 });
    tronc(F, x, z, Y(1.02), Y(1.1), 0.19, 0.13, BM, false);
    F.boite("bois", 0.26, Y(2.72) - Y(1.1), 0.26, { x, y: (Y(1.1) + Y(2.72)) / 2, z, c: BM, fil: "y", ch: 0.022 });
    tronc(F, x, z, Y(2.72), Y(2.9), 0.13, 0.17, BM, false);
    F.boite("bois", 0.36, Y(3.24) - Y(2.9), 0.36, { x, y: (Y(2.9) + Y(3.24)) / 2, z, c: BH, fil: "y", ch: 0.012 });
    R(x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 2.8, "pilier");
    F.boite("bois", 0.22, H1 - 1.17, 0.22, { x: 1.58, y: (H1 + 1.17) / 2, z: 2.11, c: BM, fil: "y", ch: 0.018 });
    colonne(F, 2.74, 2.02);
    colonne(F, 2.69, 2.66);
    R(2.59, 1.92, 2.84, 2.76, 0, 2.8, "colonne");
    const G = qE.F;
    colonne(G, 2.73, -5.96);
    colonne(G, 2.69, -5.24);
    R(2.59, -6.06, 2.83, -5.14, 0, 2.8, "colonne");
  }

  // ---------------------------------------------------------------------------------------- l'escalier en L : un vol vers le nord, un palier, un long vol vers l'est
  {
    const F = socle;
    const hP = Y(1.35);    // le palier
    const marche = (x0, z0, x1, z1, h, ox, oz) => {
      F.boite("bois", x1 - x0, h - 0.04, z1 - z0, { x: (x0 + x1) / 2, y: (h - 0.04) / 2, z: (z0 + z1) / 2, c: "#3f2715", fil: "y", ch: 0.004 });
      F.boite("bois", x1 - x0 + Math.abs(ox), 0.05, z1 - z0 + Math.abs(oz), { x: (x0 + x1) / 2 + ox / 2, y: h - 0.025, z: (z0 + z1) / 2 + oz / 2, c: BM, fil: ox ? "z" : "x", ch: 0.008 });
      R(x0, z0, x1, z1, 0, h, "marche");
    };
    const zE0 = -5.2, zE1 = -7.42, n1 = 5, d1 = (zE0 - zE1) / n1, r1 = hP / (n1 + 1);
    for (let k = 0; k < n1; k += 1) marche(XO, zE0 - (k + 1) * d1, -5.46, zE0 - k * d1, r1 * (k + 1), 0, 0.03);
    const palier = [[XO, ZN], [-5, ZN], [-5, -8.7], [-5.38, -8.7], [-5.38, zE1], [XO, zE1]];
    prisme(F, "bois", palier, 0, hP - 0.012, "#3f2715");
    lames(F, palier, hP, [0.3, 0.17, 0.09], "x");
    R(XO, -8.7, -5.38, zE1, 0, hP, "palier");
    R(XO, ZN, -5, -8.7, 0, hP, "palier");
    const n2 = 12, d2 = (GO + 5) / n2, r2 = (H1 - hP) / (n2 + 1);
    for (let k = 0; k < n2; k += 1) marche(-5 + k * d2, ZN, -5 + (k + 1) * d2, -8.7, hP + r2 * (k + 1), -0.03, 0);
    // Les limons le long des murs.
    F.poutre("bois", [XO + 0.05, 0.2, zE0], [XO + 0.05, hP + 0.18, zE1], 0.1, 0.26, { c: B2, ch: 0.012 });
    F.poutre("bois", [-5, hP + 0.18, ZN + 0.05], [GO, H1 + 0.16, ZN + 0.05], 0.1, 0.26, { c: B2, ch: 0.012 });

    // Du bas au palier : le premier poteau, le panneau, les fuseaux espacés.
    const A = [-5.38, -5.95], B = [-5.34, zE1], C = [-5.34, -8.6], D2 = [-4.84, -8.63], E = [-2.35, -8.6], G = [-1.44, GN];
    const q1 = nouveau("rampe", polyBande(A, C, 0.2), 2.1, false, { cote: [-5.36, -7.3] });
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
    const q2 = nouveau("rampe2", polyBande([-5.34, -8.62], G, 0.2), H1 + 1.1, false, { cote: [-3.4, -8.62] });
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
    const Xp = -1.73, XF = 1.13, YF = Y(8.8), T = "#2f2013", Tb = "#3a2214";
    const plat = [[XO, ZN], [Xp, ZN], [Xp, ZS], [-3.25, ZS], [XO, 2.09]];
    for (let k = 1; k < plat.length - 1; k += 1) F.quad("bois", [plat[0][0], HT, plat[0][1]], [plat[k][0], HT, plat[k][1]], [plat[k + 1][0], HT, plat[k + 1][1]], [plat[k + 1][0], HT, plat[k + 1][1]], T);
    F.quad("bois", [Xp, HT, ZN], [XF, YF, ZN], [XF, YF, ZS], [Xp, HT, ZS], T);
    F.quad("bois", [XF, YF, ZN], [XE, HT, ZN], [XE, HT, ZS], [XF, YF, ZS], T);
    F.quad("bois", [Xp, HT, ZN + 0.02], [XE, HT, ZN + 0.02], [XF, YF, ZN + 0.02], [XF, YF, ZN + 0.02], "#3a2a1a");
    F.quad("bois", [XE, HT, ZS - 0.02], [Xp, HT, ZS - 0.02], [XF, YF, ZS - 0.02], [XF, YF, ZS - 0.02], "#3a2a1a");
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
    // Le dessous : le plafond des salles du bas, ses poutres et leurs montants.
    Fa.quad("bois", [5.2, H1 - 0.1, -10.33], [11.65, H1 - 0.1, -10.33], [11.65, H1 - 0.1, 3.55], [5.2, H1 - 0.1, 3.55], "#3a2a1a");
    for (const x of [5.32, 6.69, 8.38, 9.91, 11.46]) Fa.poutre("bois", [x, Y(3.4), -10.33], [x, Y(3.4), 3.55], 0.16, 0.16, { c: "#3f2715", ch: 0.014 });
    // Les chambres : un lit de fer, une commode et sa cuvette, une chaise, une descente de lit.
    const chambres = [
      { lit: [9.6, -9.1, 0], z: "#8a3a30", com: [6.4, -10.05], tapis: [8.0, -8.2], chaise: [11.0, -7.0, -0.6], l: [8.4, -8.1], ap: [XE + 0.26, -6.7] },
      { lit: [10.5, -2.2, -Math.PI / 2], z: "#3f5a6a", com: [9.3, -5.62], tapis: [8.2, -3.5], chaise: [6.3, -1.9, 0.8], l: [8.3, -3.6], ap: [XE + 0.26, -2.4] },
      { lit: [10.2, -0.1, 0], z: "#6a5a30", com: [7.2, -0.86], tapis: [8.0, 1.0], chaise: [6.2, 2.8, 2.2], l: [8.2, 0.9], ap: [XE + 0.26, 0] },
    ];
    chambres.forEach((c, i) => {
      Mo.lit(Fa, c.lit[0], c.lit[1], c.lit[2], { y: H1, couv: c.z });
      const lx = c.lit[2] ? 1.1 : 0.56, lz = c.lit[2] ? 0.56 : 1.1;
      R(c.lit[0] - lx, c.lit[1] - lz, c.lit[0] + lx, c.lit[1] + lz, H1, H1 + 1.2, "lit");
      Mo.commode(Fa, c.com[0], c.com[1], 0, { y: H1 });
      R(c.com[0] - 0.52, c.com[1] - 0.26, c.com[0] + 0.52, c.com[1] + 0.26, H1, H1 + 1.2, "commode");
      Fa.boite("mat", 1.7, 0.012, 1.15, { x: c.tapis[0], y: H1 + 0.009, z: c.tapis[1], c: i === 1 ? "#6a4a3a" : "#7a3a2a", ch: 0.002 });
      Mo.chaise(Fa, c.chaise[0], c.chaise[1], c.chaise[2], { y: H1 });
      lampe(c.l[0], H1 + 1.6, c.l[1], 4.6, 1.3, 14 + i);
      Mo.applique(Fa, c.ap[0], H1 + 1.5, c.ap[1], 1, 0);
    });
    // Les portes qui donnent sur la galerie sont ouvertes, contre le mur de la chambre.
    for (const z of [-8.05, -3.8, 1.25]) vantail(qC.F, XE + 0.22, H1, z - 0.55, -0.12, 1.05);
    vantail(qH1.F, 6.2, H1, -5.95 + 0.04, 0.2, 1.05);
    // Dans la chambre du nord : le coffre, au pied du lit.
    Fa.boite("bois", 0.9, 0.5, 0.52, { x: 9.6, y: H1 + 0.25, z: -7.6, c: BM, ch: 0.02 });
    Fa.boite("fer", 0.92, 0.04, 0.54, { x: 9.6, y: H1 + 0.42, z: -7.6, c: "#2b2c30", ch: 0.004 });
    R(9.15, -7.86, 10.05, -7.34, H1, H1 + 1.2, "coffre");
  }

  // ---------------------------------------------------------------------------------------- la salle : le mobilier n'est pas sur le modèle ; il est placé pour le jeu, poker, blackjack et dés
  const F = socle;
  const tables = [[-3.6, -6.3, "#2c5a3c", 4], [-0.6, -3.0, "#2c5a3c", 4], [-4.5, -1.7, "#6e2428", 4], [-1.9, 0.1, "#2c5a3c", 3], [-1.6, 4.0, "#6e2428", 3]];
  const placer = (x, z, n, dec = 0.3) => Array.from({ length: n }, (_, k) => { const a = dec + (k / n) * Math.PI * 2; return [x + Math.cos(a) * 1.02, z + Math.sin(a) * 1.02, a]; });
  tables.forEach(([x, z, tapis, n], i) => {
    F.boite("mat", 3.0, 0.012, 3.0, { x, y: 0.009, z, ry: 0.1 + i * 0.3, c: i % 2 ? "#5a2020" : "#4a2a24", ch: 0.002 });
    Mo.tablePoker(F, x, z, { tapis });
    Mo.surLaTable(F, x, z, { cartes: tapis === "#2c5a3c", joueurs: n, bouteille: i !== 2 });
    placer(x, z, n, 0.3 + i).forEach(([cx, cz, a]) => Mo.chaise(F, cx, cz, -a + Math.PI / 2 + Math.PI));
    R(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0, 1.6, "table");
    // La lampe sur sa longue tige, depuis l'entrait ; sous la galerie, elle est plus courte.
    const sous = z > GS;
    Mo.lampeSuspendue(F, x, 2.2, z, { abat: "#2d4a3a", haut: sous ? 0.72 : HT - 2.46, large: 0.28 });
    lampe(x, 1.8, z, 5.2, 1.8, 3 + i);
  });
  // Le poêle, contre le mur de l'ouest, entre la fenêtre et le pan coupé. Son tuyau longe le mur et s'efface avec lui : il ne barre pas la vue en entrant.
  Mo.poeleVentru(F, -7.25, 1.3, { tuyau: 0.5 });
  R(-7.6, 0.95, -6.9, 1.65, 0, 2, "poêle");
  lampe(-6.9, 0.6, 1.45, 4, 1.3, 6, [1, 0.46, 0.2]);
  {
    const Ft = Q("mur8").F;
    Ft.tube("fer", [[-7.25, 1.58, 1.3, 0.078], [-7.25, HT, 1.3, 0.078]], { c: "#33343a", cotes: 10, bouts: false });
    for (let y = 2.2; y < HT; y += 0.9) Ft.anneau("fer", 0.086, 0.07, 0.02, { x: -7.25, y, z: 1.3, axe: "y", c: "#1f2024", segs: 10 });
  }
  // Le piano contre le mur de l'ouest, entre les deux fenêtres.
  Mo.piano(F, -7.6, -2.4, Math.PI / 2, {});
  R(XO, -3.18, -7.2, -1.62, 0, 1.7, "piano");
  Mo.tabouret(F, -6.92, -2.4, {});
  // Sous la galerie du sud : une banquette, une petite table.
  Mo.banquette(F, -0.3, 6.55, -3.0, 6.55, {});
  R(-3.0, 6.25, -0.3, ZS, 0, 1.5, "banquette");
  Mo.tablePoker(F, -1.65, 5.72, { r: 0.42, tapis: "#4a2c18", c: "#4c2d18" });
  Mo.surLaTable(F, -1.65, 5.72, { cartes: false, joueurs: 2, r: 0.3 });
  R(-2.1, 5.27, -1.2, 6.17, 0, 1.5, "table");
  // Le lustre : suspendu à sa chaîne, au milieu du vide, on le voit de près depuis la galerie.
  Mo.lustreRoue(F, -2.5, 4.42, -3.3, { r: 1.25, n: 8, chaine: HT - 4.42 - 0.72 });
  lampe(-2.5, 4.1, -3.3, 17, 6.4, 2);
  // Au-dessus du bar, trois lampes ; le long des murs, des appliques.
  for (const z of [-4.4, -1.7, 1.0]) {
    Mo.lampeSuspendue(F, 1.62, 2.3, z, { abat: "#7a2a24", haut: HT - 2.56, large: 0.2 });
    lampe(1.62, 1.92, z, 4.8, 1.5, 8 + z);
  }
  for (const [m, x, y, z, nx, nz] of [["mur8", XO + 0.1, 2.35, -6.2, 1, 0], ["mur8", XO + 0.1, 2.35, 0.45, 1, 0], ["mur6", -1.3 + 2.4, 2.35, ZS - 0.1, 0, -1], ["mur5", XE - 0.1, 2.35, 5.2, -1, 0], ["cloisonN", -0.05, 2.5, GN + 0.1, 0, 1], ["mur0", 3.2, 2.35, ZN + 0.1, 0, 1],
    ["mur0", 0.2, H1 + 1.5, ZN + 0.1, 0, 1], ["cloison", XE - 0.1, H1 + 1.5, -6.0, -1, 0], ["cloison", XE - 0.1, H1 + 1.5, -1.4, -1, 0], ["mur6", 0.7, H1 + 1.5, ZS - 0.1, 0, -1], ["mur6", -3.0 + 0.6, H1 + 1.5, ZS - 0.1, 0, -1], ["mur8", XO + 0.1, H1 + 1.5, -5.8, 1, 0], ["mur8", XO + 0.1, H1 + 1.5, -1.6, 1, 0]]) {
    Mo.applique(Q(m).F, x, y, z, nx, nz);
    lampe(x + nx * 0.3, y + 0.1, z + nz * 0.3, 4.6, 1.5, 9 + z);
  }

  // ---------------------------------------------------------------------------------------- l'aile, en bas : le billard au nord, l'arrière-salle au sud. Les réserves.
  {
    Mo.billard(F, 8.45, -7.15, { a: Math.PI / 2 });
    R(7.63, -8.61, 9.27, -5.69, 0, 1.1, "billard");
    for (const dz of [-0.7, 0.7]) Mo.lampeSuspendue(F, 8.45, 1.95, -7.15 + dz, { abat: "#25553f", haut: 0.86, large: 0.34 });
    lampe(8.45, 1.6, -7.15, 5.8, 3.0, 11);
    // Le râtelier de queues, sur le mur de l'est ; la banquette sous le mur du nord.
    F.boite("bois", 1.5, 0.9, 0.04, { x: 11.58, y: 1.6, z: -5.6, ry: Math.PI / 2, c: "#4c2d18", ch: 0.01 });
    for (let k = 0; k < 7; k += 1) F.tube("bois", [[11.53, 0.78, -6.2 + k * 0.2, 0.012], [11.53, 2.05, -6.2 + k * 0.2, 0.007]], { c: "#b58a54", cotes: 5 });
    Mo.banquette(F, 5.6, -10.1, 9.4, -10.1, {});
    R(5.6, -10.33, 9.4, -9.65, 0, 1.5, "banquette");
    vantail(qC.F, XE + 0.22, 0, -8.5, -0.1, 1);
    vantail(qB.F, 7.0, 0, -3.96, -0.15, 1.05);
    // Au sud : une grande table, un poêle, les tonneaux et les caisses qui attendent.
    Mo.tablePoker(F, 7.6, 0.2, { tapis: "#6e2428" });
    Mo.surLaTable(F, 7.6, 0.2, { cartes: false, joueurs: 3 });
    for (const [cx, cz, a] of [[6.6, 0.2, Math.PI / 2], [8.6, 0.2, -Math.PI / 2], [7.6, 1.2, Math.PI]]) Mo.chaise(F, cx, cz, a);
    R(6.9, -0.5, 8.3, 0.9, 0, 1.6, "table");
    Mo.lampeSuspendue(F, 7.6, 1.95, 0.2, { abat: "#2d4a3a", haut: 0.86, large: 0.28 });
    lampe(7.6, 1.6, 0.2, 5.5, 2.2, 12);
    for (const [x, z, y] of [[10.8, 2.8, 0], [10.0, 2.85, 0], [10.4, 2.82, 0.82], [11.1, 1.9, 0]]) { Mo.tonneauB(F, x, y, z, {}); if (!y) R(x - 0.33, z - 0.33, x + 0.33, z + 0.33, 0, 1.6, "tonneau"); }
    for (const [x, z, s, a] of [[10.9, -3.2, 0.72, 0.1], [10.05, -3.3, 0.64, -0.2], [11.0, -2.3, 0.6, 0.3]]) { Mo.caisseB(F, x, 0, z, s, a); R(x - s / 2, z - s / 2, x + s / 2, z + s / 2, 0, 1.6, "caisse"); }
    // La réserve, sous la galerie du nord.
    for (const [x, z, y, c] of [[-1.1, -10.7, 0, 0], [-0.3, -10.7, 0, 0], [-0.7, -10.72, 0.82, 0], [0.7, -10.75, 0.32, 1]]) { Mo.tonneauB(F, x, y, z, { couche: Boolean(c), a: c ? Math.PI / 2 : 0 }); R(x - 0.36, z - 0.36, x + 0.36, z + 0.36, 0, 1.6, "tonneau"); }
    for (const [x, z, s, a, y] of [[-1.1, -9.3, 0.72, 0.1, 0], [1.75, -10.8, 0.72, 0.05, 0], [1.72, -10.76, 0.5, 0.4, 0.72]]) { Mo.caisseB(F, x, y, z, s, a); if (!y) R(x - s / 2, z - s / 2, x + s / 2, z + s / 2, 0, 1.6, "caisse"); }
    lampe(0.6, 2.3, -9.8, 4.5, 1.1, 13);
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
  cadre(Q("mur8"), XO + 0.05, 1.82, -5.28, OUEST, affiche("WANTED", ["Dutch", "van der Linde", "", "Mort ou vif", "2 000 KP"]), 0.69, 0.86, "#6d4a30");
  cadre(qC, XE - 0.04, 2.5, 2.54, EST, tF, 0.62, 0.42);
  cadre(qC, XE - 0.04, 1.685, 2.55, EST, affiche("WHISKEY", ["2 KP le verre", "Bière 1 KP", "", "Pas de crédit.", "Pas d'armes", "au comptoir."]), 0.62, 0.8, "#6d4a30");
  cadre(qC, XE - 0.04, 1.92, 1.72, EST, tV, 0.42, 0.72, "#6d4a30");
  cadre(Q("mur6"), 1.79, 1.705, ZS - 0.05, SUD, affiche("GRAND BAL", ["Samedi", "à la gare", "", "Orchestre", "et limonade"], "#e8c8a0"), 0.62, 0.81, "#6d4a30");
  cadre(gAB, 4.33, 2.34, 0.37, EST, plaque("BEER"), 0.7, 0.3, "#5a3419");
  cadre(gAB, 4.33, 2.34, -3.755, EST, plaque("RYE"), 0.7, 0.3, "#5a3419");
  cadre(Q("mur6"), -1.95, 4.96, ZS - 0.05, SUD, tF, 0.7, 0.5);
  cadre(Q("mur6"), 3.7, 5.01, ZS - 0.05, SUD, tV, 0.5, 0.6);
  cadre(qC, XE - 0.04, 1.88, -9.87, EST, tF, 0.85, 0.6);
  cadre(qCN, -0.05, 1.955, GN + 0.06, 0, tP, 0.8, 0.5);
  cadre(Q("mur0"), -6.815, 3.71, ZN + 0.05, 0, tV, 0.49, 0.64);
  cadre(Q("mur0"), -4.015, 4.31, ZN + 0.05, 0, tF, 0.7, 0.5);
  cadre(gAB, 4.885, 1.85, -1.725, EST, tP, 0.83, 0.5);
  cadre(Q("mur8"), XO + 0.05, 4.6, -5.8 + 2.2, OUEST, tP, 1.2, 0.68);
  cadre(qB, 9.8, 1.8, -3.96, 0, affiche("BILLIARDS", ["La partie", "1 KP", "", "Les queues", "ne se prêtent", "pas."]), 0.5, 0.66, "#6d4a30");
  Mo.crane(Q("mur0").F, 0.9, 4.75, ZN + 0.08, 0);
  Mo.crane(qC.F, XE - 0.08, 4.85, -3.8 + 1.6, -Math.PI / 2);

  // ---------------------------------------------------------------------------------------- tout finir
  scene.add(socle.finir(null, { plancher: mPlancher() }));
  for (const q of groupes) {
    const gr = q.F.finir(null, q.mats);
    scene.add(gr);
    occultants.push({ groupe: gr, poly: q.poly, h: q.h, sous: q.sous, dos: q.dos, auDessus: q.auDessus, dessusDe: q.dessusDe, cote: q.cote, siSous: q.siSous, opacite: 1, vise: 1, matieres: Object.values(q.mats), legers: q.legers });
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
  const assis = 0.16;
  const qui = [
    // Le barman, le long de son comptoir, côté est.
    { g: 2, x: 2.42, z: -1, chemin: [[2.42, 1.7, 5], [2.42, -4.9, 7], [2.42, -1.2, 4]], vit: 0.9, face: [0, -1] },
    // Au comptoir, côté salle.
    { g: 5, x: 0.48, z: -3.75, face: [1.5, -3.75] }, { g: 8, x: 0.48, z: -1.45, face: [1.5, -1.45] }, { g: 11, x: 0.48, z: 0.85, face: [1.5, 0.85] }, { g: 13, x: 0.1, z: 1.2, face: [0.48, 0.85] },
    // Les joueurs, chacun tourné vers sa table.
    ...[[0, 1.0, 0.3, 14], [0, -0.3, 0.98, 17], [0, -0.96, -0.3, 20], [0, 0.3, -0.98, 23], [1, -1, -0.2, 26], [1, 0.9, 0.5, 29], [2, 0.7, 0.7, 32], [2, -0.95, -0.3, 35], [3, 0.2, 1, 46], [4, 0.9, -0.3, 62]].map(([t, dx, dz, g]) => ({ g, x: tables[t][0] + dx, z: tables[t][1] + dz, y: assis, face: [tables[t][0], tables[t][1]] })),
    // La serveuse, du bar aux tables.
    { g: 38, x: 0.3, z: -5.8, chemin: [[-1.8, -5.0, 4], [-5.0, -4.0, 5], [-3.0, -0.3, 4], [-0.6, 1.1, 3], [-3.3, 2.9, 4], [0.3, 3.3, 4], [0.1, -1.4, 3], [0.3, -5.8, 7]], vit: 1.15 },
    // Le pianiste.
    { g: 41, x: -6.9, z: -2.4, y: assis, face: [-8, -2.4] },
    // Les joueurs de billard, autour de la table.
    { g: 44, x: 7.1, z: -5.2, chemin: [[9.8, -5.2, 6], [9.8, -9.1, 7], [7.1, -9.1, 6], [7.1, -5.2, 5]], vit: 0.8, face: [8.45, -7.15] }, { g: 47, x: 10.2, z: -7.2, face: [8.45, -7.15] },
    // Un client qui monte, s'accoude à la galerie et redescend.
    { g: 50, x: -6.5, z: -3.6, chemin: [[-6.5, -8.6, 0.2], [-5.6, -9.9, 0.1], [-1.4, -9.9, 0.2], [0.65, -9.0, 9], [-1.4, -9.9, 0.2], [-5.6, -9.9, 0.1], [-6.5, -8.6, 0.2], [-6.5, -3.6, 12]], vit: 1.25, face: [0.65, -6] },
    // Là-haut.
    { g: 53, x: 3.9, z: -6, y: H1, chemin: [[3.9, 1.2, 8], [3.9, -6.6, 7]], vit: 0.8, face: [0, -3] }, { g: 56, x: -1.14, z: 2.48, y: H1, face: [-1.14, -2] },
  ];
  const gens = qui.map((q) => ({ f: creerFigurant(scene, q.g), ...q, xc: q.x, zc: q.z, yc: q.y ?? 0, etape: 0, attend: Math.random() * 3 }));

  const solides = prepare(solidesL);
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
    lampes, rais, capturer, p, scene, solides, limites, occultants, jour, ambiance: 0.52,
    maj(dt, now, corps, camera) {
      for (const q of gens) {
        let vx = 0, vz = 0;
        if (q.chemin) {
          if (q.attend > 0) q.attend -= dt;
          else {
            const c = q.chemin[q.etape];
            const dx = c[0] - q.xc, dz = c[1] - q.zc, n = Math.hypot(dx, dz);
            if (n < 0.12) { q.attend = c[2] * (0.7 + Math.random() * 0.6); q.etape = (q.etape + 1) % q.chemin.length; }
            else { const v = q.vit ?? 1; vx = (dx / n) * v; vz = (dz / n) * v; q.xc += vx * dt; q.zc += vz * dt; }
          }
        }
        // Le plancher sous ses pieds : il suit les marches de l'escalier.
        const assisLa = q.y !== undefined && !q.chemin;
        const yVise = assisLa ? q.y : solSous(solides, q.xc, q.zc, q.yc + 0.34);
        q.yc += (yVise - q.yc) * Math.min(1, dt * 12);
        // Tous regardent ce qui les occupe, et se tournent quand on s'approche.
        const ex = corps.x - q.xc, ez = corps.z - q.zc;
        const proche = ex * ex + ez * ez < 7 && Math.abs(corps.y - q.yc) < 1;
        const fx = proche ? ex : q.face ? q.face[0] - q.xc : 0, fz = proche ? ez : q.face ? q.face[1] - q.zc : 0;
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
