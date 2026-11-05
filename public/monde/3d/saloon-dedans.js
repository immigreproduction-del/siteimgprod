/* Armadillo en 3D — l'intérieur du saloon, au plan du vrai bâtiment : le pan coupé et ses battants, la grande salle à double hauteur, la galerie à balustres tout autour, l'escalier, le long comptoir et son arrière-bar à colonnes, la réserve derrière, la salle de billard dans l'aile, les chambres à l'étage.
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

export function construireSaloon(p) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#150c07");
  const dessous = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), new THREE.MeshBasicMaterial({ color: "#20130c" }));
  dessous.rotation.x = -Math.PI / 2;
  dessous.position.y = -0.2;
  scene.add(dessous);

  const lampes = [], rais = [], occultants = [], solidesL = [], gensDef = [];
  const R = (x1, z1, x2, z2, y0, y1, nom) => solidesL.push({ poly: rectM(Math.min(x1, x2), Math.min(z1, z2), Math.max(x1, x2), Math.max(z1, z2)), y0, y1, nom });
  const bande = (a, b, e, y0, y1, nom) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = (-(b[1] - a[1]) / l) * e * 0.5, nz = ((b[0] - a[0]) / l) * e * 0.5;
    solidesL.push({ poly: [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], y0, y1, nom });
  };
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
  const socle = new Fabrique();    // ce qui ne s'efface jamais : le plancher, le mobilier

  // ---------------------------------------------------------------------------------------- le plancher
  lames(socle, MURS, 0, [0.3, 0.17, 0.09], "x");

  // ---------------------------------------------------------------------------------------- les murs, avec leurs ouvertures
  const FEN_B = { l: 0.76, y0: 1.0, y1: 2.32 }, FEN_H = { l: 0.76, y0: 4.02, y1: 5.08 };
  const TROUS = { 0: [{ u: 11.82, l: 1.0, y0: 0, y1: 2.2, porte: true }, { u: 3.5, ...FEN_H }, { u: 8.5, ...FEN_H }], 1: [], 2: [{ u: 2.21, ...FEN_H }], 3: [{ u: 2.1, ...FEN_B }, { u: 11.28, ...FEN_B }, { u: 2.09, ...FEN_H }, { u: 6.63, ...FEN_H }, { u: 11.28, ...FEN_H }], 4: [{ u: 3.27, l: 1.0, y0: H1, y1: 5.26, porte: true }, { u: 1.2, ...FEN_B }, { u: 5.2, ...FEN_B }], 5: [],
    6: [{ u: 6.48, ...FEN_B }, { u: 2.42, ...FEN_B }, { u: 4.45, l: 1.0, y0: 0, y1: 2.2, porte: true }, { u: 5.66, ...FEN_H }, { u: 2.88, ...FEN_H }],
    7: [{ u: 3.04, l: 1.64, y0: 0, y1: 2.16, porte: true }, { u: 3.0, l: 1.84, y0: H1, y1: 5.34, porte: true }, { u: 5.03, ...FEN_B }, { u: 1.16, ...FEN_B }, { u: 5.06, ...FEN_H }, { u: 1.17, ...FEN_H }],
    8: [{ u: 6.32, ...FEN_B }, { u: 2.66, ...FEN_B }, { u: 9.69, ...FEN_H }, { u: 5.69, ...FEN_H }, { u: 1.44, ...FEN_H }] };
  const BOIS_L = "#5c3620", BOIS_S = "#3a2214";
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
    bande2(0.14, 1.02, (c, d) => panneaux(c, d, BOIS_L));
    bande2(1.02, 1.08, (c, d) => F.boite("bois", L, d - c, 0.07, { x: xm, y: (c + d) / 2, z: 0.03, c: "#7a4a2a", ch: 0.012 }));
    bande2(1.08, 2.92, (c, d) => papierM(c, d, "papierBas", "#ffffff"));
    bande2(2.92, H1, (c, d) => F.boite("bois", L, d - c, 0.1, { x: xm, y: (c + d) / 2, z: 0.05, c: "#4a2c18", ch: 0.018 }));
    bande2(H1, H1 + 0.82, (c, d) => panneaux(c, d, "#54392a"));
    bande2(H1 + 0.82, H1 + 0.88, (c, d) => F.boite("bois", L, d - c, 0.07, { x: xm, y: (c + d) / 2, z: 0.03, c: "#6d4a30", ch: 0.012 }));
    bande2(H1 + 0.88, 5.98, (c, d) => papierM(c, d, "papierHaut", "#ffffff"));
    bande2(5.98, HT, (c, d) => F.boite("bois", L, d - c, 0.12, { x: xm, y: (c + d) / 2, z: 0.06, c: "#3a2214", ch: 0.02 }));
  };
  let legerDuMur = null;
  const mur = (i, a, b, trous, F, yBas = 0, yHaut = HT, dehors = true, deuxFaces = false) => {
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
      for (const x of [x0 - 0.05, x1 + 0.05]) F.boite("bois", 0.1, t.y1 - t.y0 + 0.1, 0.26, { x, y: (t.y0 + t.y1) / 2 + 0.02, z: -0.04, c, fil: "y", ch: 0.01 });
      F.boite("bois", t.l + 0.3, 0.14, 0.28, { x: t.u, y: t.y1 + 0.07, z: -0.04, c, ch: 0.014 });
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
      const pente = 0.9, dec = 0.3;
      const P0 = (u2, yy) => [cx + ca * u2 + nx * 0.06, yy, cz + sa * u2 + nz * 0.06];
      const P1 = (u2, yy) => { const hb = t.y0 > 2 ? H1 : 0; const k = yy - hb; return [cx + ca * (u2 - k * dec) + nx * (0.06 + k * pente), hb + 0.01, cz + sa * (u2 - k * dec) + nz * (0.06 + k * pente)]; };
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
    for (const [y0, y1] of [[yBas, Math.min(H1, yHaut)], [Math.max(H1, yBas), yHaut + 2]]) {
      if (y1 <= y0) continue;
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
    const a = MURS[i], b = MURS[(i + 1) % MURS.length];
    // Vu de l'extérieur, un mur n'est plus là : la caméra voit la pièce, comme dans une maison de poupée.
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const q = nouveau(`mur${i}`, polyMur(a, b), HT + 2, false, { dos: { x: a[0], z: a[1], nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l } });
    legerDuMur = q.legers;
    mur(i, a, b, TROUS[i], q.F);
    legerDuMur = null;
  }
  // La cloison entre la grande salle et l'aile, avec ses deux grands passages, et son passage à l'étage.
  {
    const q = nouveau("cloison", polyMur([5.17, -10.33], [5.17, 6.81]), HT + 2);
    mur(9, [5.17, -10.33], [5.17, 3.55], [{ u: 4.05, l: 2.8, y0: 0, y1: 2.6, porte: true }, { u: 10.1, l: 2.8, y0: 0, y1: 2.6, porte: true }, { u: 9.5, l: 1.4, y0: H1, y1: 5.3, porte: true }], q.F, 0, HT, false, true);
  }

  // ---------------------------------------------------------------------------------------- le long comptoir, l'arrière-bar, la réserve
  const zAB = -9.6;
  const gAB = nouveau("arriere-bar", rectM(-7.97, zAB - 0.3, 5.17, zAB + 0.75), 3.6);
  {
    const F = gAB.F;
    Mo.arriereBar(F, -6.6, 2.7, zAB, { c: "#3b2214" });
    // La cloison derrière lui, jusqu'au plancher de l'étage ; la porte de la réserve à l'est, le passage du barman.
    F.boite("bois", 13.14, H1, 0.12, { x: -1.4, y: H1 / 2, z: zAB - 0.06, c: "#54321d", fil: "y", ch: 0.01 });
    R(-7.97, zAB - 0.12, 3.6, zAB + 0.56, 0, H1, "arrière-bar");
    R(4.5, zAB - 0.12, 5.17, zAB, 0, H1, "cloison de la réserve");
    F.boite("noir", 0.9, 2.2, 0.02, { x: 4.05, y: 1.1, z: zAB - 0.05, c: "#0a0705", ch: 0 });
    F.boite("bois", 1.1, 0.14, 0.2, { x: 4.05, y: 2.27, z: zAB + 0.02, c: "#3b2214", ch: 0.016 });
    // Les grandes lettres dorées au-dessus de l'arrière-bar.
    F.boite("bois", 4.6, 0.62, 0.05, { x: -1.95, y: 3.6, z: zAB + 0.05, c: "#2c1a10", ch: 0.01 });
  }
  // Le miroir et le panneau peint : rendus à part.
  const miroirMat = new THREE.MeshBasicMaterial({ color: "#c9d6d4" });
  const miroir = new THREE.Mesh(new THREE.PlaneGeometry(2.72, 1.42), miroirMat);
  miroir.position.set(-1.95, 1.82, zAB + 0.115);
  scene.add(miroir);
  gAB.legers.push(miroir);
  const enseigne = K.peinture(800, 110, (g, W, H) => {
    g.fillStyle = "#2c1a10";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "#a88638";
    g.font = `700 80px ${K.POLICE}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("BEER · WHISKEY · CARDS", W / 2, H / 2 + 3);
  });
  const nomB = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.6), K.toon("#ffffff", { map: enseigne, rugueux: 0.3, encreOk: 0, garde: 1 }));
  nomB.position.set(-1.95, 3.6, zAB + 0.082);
  scene.add(nomB);
  gAB.legers.push(nomB);
  // Le comptoir, en deux tronçons : on passe au bout, à l'est.
  const zC = -7.7;
  Mo.comptoir(socle, -6.8, 2.5, zC, {});
  R(-6.8, zC - 0.37, 2.5, zC + 0.46, 0, 1.2, "comptoir");
  // Le bout du comptoir, à l'ouest, jusqu'au mur : le barman est chez lui.
  socle.boite("bois", 0.5, 1.12, 1.82, { x: -7.0, y: 0.56, z: -8.7, c: "#4c2d18", fil: "z", ch: 0.012 });
  R(-7.3, -9.6, -6.75, -7.3, 0, 1.2, "comptoir");
  Mo.pompes(socle, -0.5, zC + 0.12);
  Mo.pompes(socle, -5.2, zC + 0.12);
  for (let k = 0; k < 7; k += 1) { Mo.tabouret(socle, -6.1 + k * 1.3, zC + 0.92, {}); }
  // Ce qu'il y a sur le comptoir.
  for (const [x, s] of [[-4.2, 1], [-3.2, 0], [-2.1, 1], [1.2, 0], [2, 1]]) {
    Mo.verre(socle, x, 1.12, zC + 0.16, 0.8);
    if (s) Mo.bout(socle, x + 0.12, 1.12, zC + 0.02, 0.86);
  }
  socle.tour("laiton", [[0.03, 1.12, "#c9a14e"], [0.11, 1.14, "#c9a14e"], [0.09, 1.22, "#c9a14e"], [0.02, 1.26, "#c9a14e"]], { x: -7.0, z: -8.0, segs: 10 });
  // La caisse enregistreuse, sur l'arrière-bar, et quelques tonneaux derrière le comptoir.
  socle.boite("laiton", 0.38, 0.34, 0.3, { x: 1.9, y: 1.26, z: zAB + 0.32, c: "#b08a44", ch: 0.03 });
  socle.boite("laiton", 0.3, 0.1, 0.02, { x: 1.9, y: 1.36, z: zAB + 0.48, c: "#e0c67c", ch: 0.004 });
  // Les crachoirs le long du comptoir.
  for (const x of [-4.5, -1.2, 1.8]) socle.tour("laiton", [[0.09, 0, "#a88a48", true], [0.14, 0.06, "#b89a58"], [0.1, 0.12, "#b89a58"], [0.13, 0.17, "#c9a14e"], [0.1, 0.16, "#2a1c10"], [0, 0.1, "#2a1c10"]], { x, z: zC + 1.08, segs: 12 });
  // La réserve : les caisses et les tonneaux, la trappe de la cave.
  for (const [x, z, y, couche] of [[-7.0, -10.6, 0, 0], [-6.25, -10.6, 0, 0], [-6.6, -10.65, 0.82, 0], [-5.2, -10.7, 0.32, 1], [-3.9, -10.7, 0.32, 1], [-4.55, -10.72, 0.9, 1]]) { Mo.tonneauB(socle, x, y, z, { couche: Boolean(couche), a: couche ? Math.PI / 2 : 0 }); if (!y) R(x - 0.33, z - 0.33, x + 0.33, z + 0.33, 0, 1.6, "tonneau"); }
  for (const [x, z, s, a] of [[-2.6, -10.75, 0.72, 0.1], [-1.75, -10.8, 0.64, -0.2], [-2.2, -10.7, 0.5, 0.4], [-0.6, -10.72, 0.8, 0.05], [0.4, -10.76, 0.66, -0.12]]) {
    const y = x === -2.2 ? 0.72 : 0;
    Mo.caisseB(socle, x, y, z, s, a);
    if (!y) R(x - s / 2, z - s / 2, x + s / 2, z + s / 2, 0, 1.6, "caisse");
  }

  // ---------------------------------------------------------------------------------------- la galerie : un U autour du vide, jusqu'à la porte du balcon
  const gE = [[2.9, -9.95], [5.17, -9.95], [5.17, 1.3], [2.9, 1.3]];
  const gN = [[-7.97, -11.23], [5.17, -11.23], [5.17, -9.95], [-7.97, -9.95]];
  const gO = [[-7.97, -9.95], [-5.7, -9.95], [-5.7, 1.54], [-7.97, 2.09]];
  const gD = [[-7.97, 2.09], [-5.7, 1.54], [-1.84, 5.4], [-3.25, 6.81]];
  const centre = (poly) => [poly.reduce((s, v) => s + v[0], 0) / poly.length, poly.reduce((s, v) => s + v[1], 0) / poly.length];
  const sectionG = (nom, poly, sens) => {
    const q = nouveau(nom, poly, H1 - 0.02, true, { cote: centre(poly) });
    lames(q.F, poly, H1, [0.26, 0.15, 0.08], sens);
    // Le dessous : un plafond de tôle moulurée, couleur crème enfumée.
    const xs = poly.map((v) => v[0]), zs = poly.map((v) => v[1]);
    void xs; void zs;
    const nb = poly.length;
    for (let k = 1; k < nb - 1; k += 1) q.F.quad("mat", [poly[0][0], H1 - 0.06, poly[0][1]], [poly[k + 1][0], H1 - 0.06, poly[k + 1][1]], [poly[k][0], H1 - 0.06, poly[k][1]], [poly[k][0], H1 - 0.06, poly[k][1]], "#7c6a48");
    solidesL.push({ poly, y0: H1 - 0.25, y1: H1, nom: "galerie" });
    return q;
  };
  const qE = sectionG("galerieE", gE, "x"), qN = sectionG("galerieN", gN, "z"), qO = sectionG("galerieO", gO, "x"), qD = sectionG("galerieD", gD, "x");
  // Les grosses poutres de rive, la balustrade, les poteaux qui montent du sol.
  const rive = (q, a, b) => { q.F.poutre("bois", [a[0], H1 - 0.13, a[1]], [b[0], H1 - 0.13, b[1]], 0.2, 0.26, { c: "#4a2c18", ch: 0.02 }); };
  rive(qE, [2.9, 1.3], [2.9, -9.95]);
  rive(qN, [2.9, -9.95], [-5.7, -9.95]);
  rive(qO, [-5.7, -9.95], [-5.7, 1.54]);
  rive(qD, [-5.7, 1.54], [-1.84, 5.4]);
  rive(qD, [-1.84, 5.4], [-3.25, 6.81]);
  rive(qE, [2.9, 1.3], [3.55, 1.3]);
  const balE = [[2.9, 1.3], [2.9, -2.1], [2.9, -5.5], [2.9, -9.95]], balN = [[2.9, -9.95], [-1.4, -9.95], [-5.7, -9.95]], balO = [[-5.7, -9.95], [-5.7, -5.5], [-5.7, -2], [-5.7, 1.54]], balD = [[-5.7, 1.54], [-3.77, 3.47], [-1.84, 5.4], [-3.25, 6.81]];
  const polyBande = (a, b, e) => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * e, nz = ((b[0] - a[0]) / l) * e;
    return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
  };
  [balE, balN, balO, balD].forEach((l) => {
    for (let k = 1; k < l.length; k += 1) {
      const qR = nouveau("balustrade", polyBande(l[k - 1], l[k], 0.16), H1 + 1.2, false, { cote: [(l[k - 1][0] + l[k][0]) / 2, (l[k - 1][1] + l[k][1]) / 2] });
      Mo.balustrade(qR.F, l[k - 1], l[k], H1, { debut: k === 1, fin: true });
      bande(l[k - 1], l[k], 0.14, H1, H1 + 1.2, "balustrade");
    }
  });
  {
    const qR = nouveau("balustrade", polyBande([2.9, 1.3], [3.55, 1.3], 0.16), H1 + 1.2);
    Mo.balustrade(qR.F, [2.9, 1.3], [3.55, 1.3], H1, {});
    bande([2.9, 1.3], [3.55, 1.3], 0.14, H1, H1 + 1.2, "balustrade");
  }
  // Le poteau : du plancher à la rive.
  for (const [x, z, c, q] of [[2.9, 1.3, [[0, -1]], qE], [2.9, -2.1, [[0, 1], [0, -1]], qE], [2.9, -5.5, [[0, 1], [0, -1]], qE], [-5.7, -5.5, [[0, 1], [0, -1]], qO], [-5.7, -2, [[0, 1], [0, -1]], qO], [-5.7, 1.54, [[0, -1], [0.7, 0.7]], qO], [-3.77, 3.47, [[0.7, 0.7], [-0.7, -0.7]], qD], [-1.84, 5.4, [[-0.7, -0.7]], qD]]) {
    Mo.poteau(q.F, x, z, 0, H1 - 0.13, { consoles: c, c: "#6d4326" });
    R(x - 0.13, z - 0.13, x + 0.13, z + 0.13, 0, H1 - 0.2, "poteau");
  }
  // Les fermes tout en haut : trois tirants, le poêle y monte.
  {
    const qF = nouveau("fermes", rectM(-7.97, -11, 5.17, 6.8), 0, false, { auDessus: HT - 0.5 });
    for (const z of [-8.2, -3.4, 1.8]) {
      qF.F.poutre("bois", [-7.97, HT + 0.02, z], [5.17, HT + 0.02, z], 0.2, 0.26, { c: "#3a2214", ch: 0.02 });
      qF.F.boite("bois", 0.14, 0.9, 0.14, { x: -1.4, y: HT + 0.5, z, c: "#3a2214", fil: "y", ch: 0.012 });
    }
  }

  // ---------------------------------------------------------------------------------------- l'escalier : le long de la cloison, côté sud, il monte vers le nord
  const zEs0 = 5.6, zEs1 = 1.3, xEs0 = 3.6, xEs1 = 5.05;
  {
    const marches = Mo.escalier(socle, xEs0, xEs1, zEs0, zEs1, 0, H1, 17, { c: "#6d4326", rampe: false });
    for (const m of marches) solidesL.push({ poly: m.poly, y0: 0, y1: m.h, nom: "marche" });
    const q = nouveau("rampe", polyBande([xEs0 - 0.04, zEs0], [xEs0 - 0.04, zEs1], 0.14), 3.2);
    Mo.escalier(q.F, xEs0, xEs0 + 0.01, zEs0, zEs1, 0, H1, 17, { c: "#6d4326", cotes: [1, 0], marches: false });
    // Sa rampe arrête aussi : on ne saute pas dans le vide sans le vouloir.
    bande([xEs0 - 0.04, zEs0], [xEs0 - 0.04, zEs1], 0.1, 0, H1 + 1.1, "rampe");
    // Le coffrage sous les marches : des lambris, une petite porte.
    q.F.boite("bois", 0.05, 1.0, 3.2, { x: xEs0 - 0.03, y: 0.5, z: 3.1, c: "#54321d", fil: "y", ch: 0.008 });
    solidesL.push({ poly: rectM(xEs1, zEs1, 5.17, zEs0 + 0.3), y0: 0, y1: H1 + 2, nom: "joue de l'escalier" });
  }

  // ---------------------------------------------------------------------------------------- la salle : tables, chaises, poêle, piano sur sa petite estrade, banquettes
  const F = socle;
  const tables = [[-3.5, -3.1, "#2c5a3c", 4], [0.9, -3.6, "#2c5a3c", 4], [-1.5, 1.2, "#6e2428", 4], [1.9, 2.0, "#2c5a3c", 3]];
  const placer = (x, z, n, dec = 0.3) => Array.from({ length: n }, (_, k) => { const a = dec + (k / n) * Math.PI * 2; return [x + Math.cos(a) * 1.02, z + Math.sin(a) * 1.02, a]; });
  tables.forEach(([x, z, tapis, n], i) => {
    F.boite("mat", 3.1, 0.012, 3.1, { x, y: 0.009, z, ry: 0.1 + i * 0.3, c: i % 2 ? "#5a2020" : "#4a2a24", ch: 0.002 });
    Mo.tablePoker(F, x, z, { tapis });
    Mo.surLaTable(F, x, z, { cartes: tapis === "#2c5a3c", joueurs: n, bouteille: i !== 2 });
    placer(x, z, n, 0.3 + i).forEach(([cx, cz, a]) => Mo.chaise(F, cx, cz, -a + Math.PI / 2 + Math.PI));
    R(x - 0.7, z - 0.7, x + 0.7, z + 0.7, 0, 1.6, "table");
    // La lampe au-dessus de la table, sur sa longue tige.
    Mo.lampeSuspendue(F, x, 2.36, z, { abat: "#2d4a3a", haut: 3.6, large: 0.28 });
    lampes.push({ x, y: 1.92, z, r: 5.5, c: [1, 0.72, 0.42], i: 1.9, phase: 3 + i });
  });
  Mo.poeleVentru(F, -1.1, -5.0, { tuyau: 5.2 });
  R(-1.45, -5.35, -0.75, -4.65, 0, 2, "poêle");
  lampes.push({ x: -1.1, y: 0.6, z: -4.5, r: 4, c: [1, 0.46, 0.2], i: 1.3, phase: 6 });
  // L'estrade et le piano, contre le mur du sud.
  F.boite("bois", 1.74, 0.26, 2.2, { x: 2.06, y: 0.13, z: 5.62, c: "#4c2d18", ch: 0.012 });
  for (let k = 0; k < 8; k += 1) F.boite("bois", 0.2, 0.02, 2.18, { x: 1.28 + k * 0.22, y: 0.262, z: 5.62, c: [0.36 + (k % 3) * 0.03, 0.2, 0.1], fil: "z", ch: 0.002 });
  solidesL.push({ poly: rectM(1.2, 4.52, 2.93, 6.72), y0: 0, y1: 0.26, nom: "estrade" });
  Mo.piano(F, 2.1, 6.42, 0, { y: 0.26 });
  R(1.32, 6.05, 2.88, 6.72, 0, 1.7, "piano");
  // Les banquettes et les petites tables, sous la galerie de l'ouest.
  Mo.banquette(F, -7.84, -5.2, -7.84, -7.2, {});
  Mo.banquette(F, -7.84, -1.2, -7.84, -3.6, {});
  R(-7.97, -7.2, -7.3, -5.2, 0, 1.5, "banquette");
  R(-7.97, -3.6, -7.3, -1.2, 0, 1.5, "banquette");
  for (const [x, z] of [[-6.7, -6.2], [-6.7, -2.4]]) {
    Mo.tablePoker(F, x, z, { r: 0.42, tapis: "#4a2c18", c: "#4c2d18" });
    Mo.surLaTable(F, x, z, { cartes: false, joueurs: 2, r: 0.3 });
    R(x - 0.45, z - 0.45, x + 0.45, z + 0.45, 0, 1.5, "table");
  }
  // Un crâne de longhorn, un grand paysage, des affiches : les murs ne sont pas nus.
  const Q = (nom) => groupes.find((g) => g.nom === nom);
  Mo.crane(Q("mur8").F, -7.88, 2.2, -4.0, Math.PI / 2);
  Mo.crane(Q("mur0").F, -1.4, 4.6, -11.17, 0);
  const cadre = (q, x, y, z, ry, tex, W, H, couleur = "#a5823e") => {
    q.F.dans(x, y, z, 0, ry, 0);
    q.F.boite("bois", W + 0.2, H + 0.2, 0.05, { c: couleur, ch: 0.014 });
    q.F.boite("laiton", W + 0.06, H + 0.06, 0.056, { c: "#d0a84e", ch: 0.004 });
    q.F.sors();
    const t = new THREE.Mesh(new THREE.PlaneGeometry(W, H), K.toon("#ffffff", { map: tex, rugueux: 0.4, encreOk: 0, pied: 0, garde: 1 }));
    t.position.set(x + Math.sin(ry) * 0.032, y, z + Math.cos(ry) * 0.032);
    t.rotation.y = ry;
    scene.add(t);
    q.legers.push(t);
  };
  cadre(Q("mur8"), -7.92, 2.0, -7.9, Math.PI / 2, paysage(), 1.6, 0.9);
  cadre(Q("cloison"), 5.1, 1.95, -5.0 - 2.1 + 3.1, -Math.PI / 2, affiche("BILLIARDS", ["La partie", "1 KP", "", "Les queues", "ne se prêtent", "pas."]), 0.5, 0.66);
  cadre(Q("mur8"), -7.92, 1.9, 0.7, Math.PI / 2, affiche("WHISKEY", ["2 KP le verre", "Bière 1 KP", "", "Pas de crédit.", "Pas d'armes", "au comptoir."]), 0.54, 0.72, "#6d4a30");
  cadre(Q("mur6"), -2, 1.9, 6.75, Math.PI, affiche("GRAND BAL", ["Samedi", "à la gare", "", "Orchestre", "et limonade"], "#e8c8a0"), 0.52, 0.68, "#6d4a30");
  cadre(Q("mur6"), 4.4, 1.9, 6.75, Math.PI, affiche("WANTED", ["Dutch", "van der Linde", "", "Mort ou vif", "2 000 KP"]), 0.5, 0.66, "#6d4a30");
  // Les lustres-roues, au milieu du vide.
  for (const [x, z] of [[-1.4, -3.4], [-1.4, 1.8]]) {
    Mo.lustreRoue(F, x, 4.5, z, { r: 1.1, n: 6, chaine: 1.0 });
    lampes.push({ x, y: 4.2, z, r: 15, c: [1, 0.72, 0.42], i: 5.2, phase: 2 });
  }
  // Les lampes au-dessus du comptoir, et les appliques sous la galerie.
  for (const x of [-5.2, -2.8, -0.4, 2]) {
    Mo.lampeSuspendue(F, x, 2.42, zC - 0.1, { abat: "#7a2a24", haut: 3.4, large: 0.2 });
    lampes.push({ x, y: 2.05, z: zC - 0.1, r: 5, c: [1, 0.72, 0.42], i: 1.5, phase: 8 + x });
  }
  for (const [x, z, nx, nz, m] of [[-7.86, -6.2, 1, 0, "mur8"], [-7.86, -2.4, 1, 0, "mur8"], [-7.86, -9, 1, 0, "mur8"], [-1.2, 6.72, 0, -1, "mur6"]]) {
    Mo.applique(Q(m).F, x, 2.35, z, nx, nz);
    lampes.push({ x: x + nx * 0.3, y: 2.45, z: z + nz * 0.3, r: 4.2, c: [1, 0.7, 0.4], i: 1.5, phase: 9 + z });
  }

  // ---------------------------------------------------------------------------------------- l'aile : le billard en bas
  for (const [x, z] of [[8.4, -6.6], [8.4, -1.0]]) {
    Mo.billard(F, x, z, { a: Math.PI / 2 });
    R(x - 0.82, z - 1.46, x + 0.82, z + 1.46, 0, 1.1, "billard");
    for (const dz of [-0.7, 0.7]) Mo.lampeSuspendue(F, x, 1.95, z + dz, { abat: "#25553f", haut: 1.0, large: 0.34 });
    lampes.push({ x, y: 1.6, z, r: 5.5, c: [1, 0.76, 0.46], i: 3.0, phase: 11 + z });
  }
  // Le plancher de l'aile, à part : on l'a déjà. Le râtelier de queues, les banquettes le long du mur.
  F.boite("bois", 1.5, 0.9, 0.04, { x: 11.58, y: 1.6, z: -3.7, ry: Math.PI / 2, c: "#4c2d18", ch: 0.01 });
  for (let k = 0; k < 7; k += 1) F.tube("bois", [[11.53, 0.78, -4.3 + k * 0.2, 0.012], [11.53, 2.05, -4.3 + k * 0.2, 0.007]], { c: "#b58a54", cotes: 5 });
  Mo.banquette(F, 5.3, -10.15, 9.0, -10.15, {});
  R(5.3, -10.33, 9, -9.7, 0, 1.5, "banquette");
  Mo.banquette(F, 6.3, 3.4, 10.4, 3.4, { tissu: "#3f4a3a" });
  R(6.3, 2.95, 10.4, 3.55, 0, 1.5, "banquette");

  // ---------------------------------------------------------------------------------------- l'étage de l'aile : le couloir, trois chambres
  const qA = nouveau("etageAile", rectM(5.17, -10.33, 11.65, 3.55), H1 - 0.02, true);
  {
    const Fa = qA.F;
    lames(Fa, rectM(5.17, -10.33, 11.65, 3.55), H1, [0.3, 0.19, 0.11], "z");
    solidesL.push({ poly: rectM(5.17, -10.33, 11.65, 3.55), y0: H1 - 0.25, y1: H1, nom: "étage" });
    // La cloison du couloir, avec ses trois portes.
    const cloison = (a, b, trous) => {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), th = Math.atan2(-dz, dx);
      const Fa = nouveau("cloisonAile", polyBande(a, b, 0.14), HT, false, { dessusDe: H1 }).F;
      Fa.dans(a[0], 0, a[1], 0, th, 0);
      const us = trous.map((t) => t).sort((p1, p2) => p1 - p2);
      let u = 0;
      const plein = (u0, u1) => {
        if (u1 - u0 < 0.02) return;
        Fa.boite("bois", u1 - u0, HT - H1, 0.12, { x: (u0 + u1) / 2, y: (H1 + HT) / 2, c: "#54392a", fil: "y", ch: 0.006 });
        for (const s of [-1, 1]) {
          Fa.dans(0, 0, s * 0.062, 0, s > 0 ? 0 : Math.PI, 0);
          if (s > 0) revetir(Fa, u0, u1, H1, HT);
          else { Fa.dans(-(u0 + u1), 0, 0); revetir(Fa, u0, u1, H1, HT); Fa.sors(); }
          Fa.sors();
        }
        const ax = a[0] + (dx / L) * u0, az = a[1] + (dz / L) * u0, bx = a[0] + (dx / L) * u1, bz = a[1] + (dz / L) * u1;
        bande([ax, az], [bx, bz], 0.16, H1, HT, "cloison");
      };
      for (const t of us) {
        plein(u, t - 0.48);
        // Le chambranle et la traverse.
        Fa.boite("bois", 1.14, HT - (H1 + 2.2), 0.13, { x: t, y: (H1 + 2.2 + HT) / 2, c: "#54392a", ch: 0.006 });
        for (const q of [-0.53, 0.53]) Fa.boite("bois", 0.1, 2.24, 0.18, { x: t + q, y: H1 + 1.12, c: "#3a2214", fil: "y", ch: 0.01 });
        Fa.boite("bois", 1.16, 0.12, 0.18, { x: t, y: H1 + 2.26, c: "#3a2214", ch: 0.012 });
        u = t + 0.48;
      }
      plein(u, L);
      Fa.sors();
    };
    cloison([7.4, -10.33], [7.4, 1.6], [1.93, 6.43, 10.53]);
    cloison([7.4, -5.7], [11.65, -5.7], []);
    cloison([7.4, -1.2], [11.65, -1.2], []);
    cloison([7.4, 1.6], [11.65, 1.6], []);
    // Les chambres : un lit de fer, une commode et sa cuvette, une chaise, une descente de lit.
    const chambres = [[9.8, -8.0, "#8a3a30"], [9.8, -3.45, "#3f5a6a"], [9.8, 0.2, "#6a5a30"]];
    chambres.forEach(([x, z, couv], i) => {
      const a = i === 2 ? Math.PI / 2 : Math.PI / 2;
      Mo.lit(Fa, x + 0.8, z + (i === 2 ? 0 : -0.4), a, { y: H1, couv });
      Fa.boite("mat", 1.5, 0.012, 1.1, { x: x - 0.4, y: H1 + 0.009, z, c: i === 1 ? "#6a4a3a" : "#7a3a2a", ch: 0.002 });
      R(x - 0.3, z - (i === 2 ? 0.6 : 1), x + 1.9, z + (i === 2 ? 0.6 : 0.2), H1, H1 + 1.2, "lit");
      Mo.commode(Fa, x - 1.2, z + (i === 2 ? -1.0 : -1.85), 0, { y: H1 });
      R(x - 1.72, z + (i === 2 ? -1.26 : -2.1), x - 0.68, z + (i === 2 ? -0.74 : -1.6), H1, H1 + 1.2, "commode");
      Mo.chaise(Fa, x - 1.6, z + 0.8, 0.5, { y: H1 });
      lampes.push({ x: x - 0.6, y: H1 + 1.6, z, r: 4.2, c: [1, 0.7, 0.4], i: 1.3, phase: 14 + i });
      Mo.applique(Fa, 7.48, H1 + 1.5, z + 0.3, 1, 0);
    });
    // Dans la première chambre : le coffre, le râtelier ; on est chez qui connaît la maison.
    Fa.boite("bois", 0.9, 0.5, 0.52, { x: 8.2, y: H1 + 0.25, z: -6.3, c: "#6d4326", ch: 0.02 });
    Fa.boite("fer", 0.92, 0.04, 0.54, { x: 8.2, y: H1 + 0.42, z: -6.3, c: "#2b2c30", ch: 0.004 });
    R(7.75, -6.56, 8.65, -6.04, H1, H1 + 1.2, "coffre");
    // Le palier au bout du couloir : un banc, une lampe, la porte du balcon.
    Mo.banquette(Fa, 10, 1.72, 11.5, 1.72, { y: H1, tissu: "#5a4a30" });
    lampes.push({ x: 6.3, y: H1 + 1.9, z: -4, r: 6, c: [1, 0.7, 0.4], i: 1.6, phase: 18 });
    lampes.push({ x: 6.3, y: H1 + 1.9, z: 2, r: 5, c: [1, 0.7, 0.4], i: 1.3, phase: 19 });
    Mo.applique(Fa, 5.26, H1 + 1.5, -4, 1, 0);
  }
  // Les appliques de la galerie.
  for (const [q, x, z, nx, nz] of [[Q("mur0"), -5, -11.15, 0, 1], [Q("mur0"), 1.5, -11.15, 0, 1], [Q("mur8"), -7.86, -5.7, 1, 0], [Q("mur8"), -7.86, -1.5, 1, 0]]) {
    Mo.applique(q.F, x, H1 + 1.5, z, nx, nz);
    lampes.push({ x: x + nx * 0.3, y: H1 + 1.6, z: z + nz * 0.3, r: 4.8, c: [1, 0.7, 0.4], i: 1.5, phase: 20 + z });
  }

  // ---------------------------------------------------------------------------------------- tout finir
  scene.add(socle.finir(null, { plancher: mPlancher() }));
  for (const q of groupes) {
    const gr = q.F.finir(null, q.mats);
    scene.add(gr);
    occultants.push({ groupe: gr, poly: q.poly, h: q.h, sous: q.sous, dos: q.dos, auDessus: q.auDessus, dessusDe: q.dessusDe, cote: q.cote, opacite: 1, vise: 1, matieres: Object.values(q.mats), legers: q.legers });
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
  const zT = zC + 0.92;
  const qui = [
    // Le barman, le long de son comptoir.
    { g: 2, x: -2, z: -8.65, chemin: [[1.8, -8.65, 5], [-4.5, -8.65, 7], [-1.2, -8.65, 4]], vit: 0.9, face: [0, -7] },
    // Au comptoir.
    { g: 5, x: -4.8, z: zT + 0.2, face: [-4.8, zC] }, { g: 8, x: -2.2, z: zT + 0.22, face: [-2.2, zC] }, { g: 11, x: 0.4, z: zT + 0.2, face: [0.4, zC] }, { g: 13, x: 0.95, z: zT + 0.42, face: [0.4, zT] },
    // Les joueurs, chacun tourné vers sa table.
    ...[[0, 1.0, 0.3, 14], [0, -0.3, 0.98, 17], [0, -0.96, -0.3, 20], [0, 0.3, -0.98, 23], [1, -1, -0.2, 26], [1, 0.9, 0.5, 29], [2, 0.7, 0.7, 32], [2, -0.95, -0.3, 35], [3, 0.2, 1, 46]].map(([t, dx, dz, g]) => ({ g, x: tables[t][0] + dx, z: tables[t][1] + dz, y: assis, face: [tables[t][0], tables[t][1]] })),
    // La serveuse, du comptoir aux tables.
    { g: 38, x: 2.8, z: -6.4, chemin: [[1.6, -5.1, 4], [-1.6, -0.5, 5], [0.4, 0.7, 4], [-5.0, -5.2, 4], [-2.6, -6.2, 3], [2.8, -6.4, 8]], vit: 1.15 },
    // Le pianiste.
    { g: 41, x: 2.1, z: 5.72, y: 0.26 + assis, face: [2.1, 7] },
    // Les joueurs de billard, qui tournent autour de la table.
    { g: 44, x: 7.2, z: -4.9, chemin: [[9.6, -4.9, 6], [9.6, -8.6, 7], [7.2, -8.6, 6], [7.2, -4.9, 5]], vit: 0.8, face: [8.4, -6.6] }, { g: 47, x: 10.2, z: -3.2, face: [8.4, -1] },
    // Un client qui monte à l'étage, s'accoude à la balustrade et redescend.
    { g: 50, x: 3.3, z: 4.8, chemin: [[3.3, 6.1, 0.3], [4.3, 6.1, 0.2], [4.3, 0.9, 0.3], [3.35, -3, 9], [4.3, 0.9, 0.2], [4.3, 6.1, 0.2], [3.3, 6.1, 0.1], [3.3, 4.8, 12]], vit: 1.3 },
    // Là-haut.
    { g: 53, x: -6.15, z: -4, y: H1, chemin: [[-6.15, 0.4, 8], [-6.15, -4, 7]], vit: 0.8, face: [-1, -1] }, { g: 56, x: 0.4, z: -10.4, y: H1, face: [0.4, -5] },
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
    cam.position.set(-1.95, 1.8, zAB + 0.3);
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
