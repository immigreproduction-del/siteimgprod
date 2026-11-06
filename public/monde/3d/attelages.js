/* Armadillo en 3D — ce qui roule : la roue d'un vrai charron (moyeu tourné, rayons effilés, jantes assemblées, bandage de fer), la diligence Concord sur ses soupentes de cuir, le chariot de ferme, le chariot bâché, la charrette.
   Les véhicules sont en mètres, l'avant vers +x, le sol à y = 0. Chaque roue reste un objet à part si elle doit tourner. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, lisser, matieres } from "./fabrique.js";

const FER = "#3a3a3c", FER2 = "#25262a";
const nuance = (hex, k) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

// ---------------------------------------------------------------------------------------- la roue : axe z, centre à l'origine de la fabrique
export function tailleRoue(F, r, o = {}) {
  const { c = "#b8862f", rayons = 12, large = 0.075, moyeu = 0.1, fer = FER, lod = 0 } = o;
  const k = (i) => nuance(c, 0.92 + ((i * 0.618) % 1) * 0.16);
  const segs = lod ? 24 : 64;
  // Le bandage, les jantes (une par paire de rayons, le joint se voit).
  F.anneau("fer", r, r - 0.016, large * 0.92, { c: fer, segs });
  const nb = Math.round(rayons / 2);
  F.anneau("peint", r - 0.016, r - 0.072, large * 0.84, { segs, varie: (i) => {
    const pos = (i / segs) * nb;
    const joint = Math.abs(pos - Math.round(pos)) < 0.5 / (segs / nb);
    return joint ? nuance(c, 0.42) : k(Math.floor(pos));
  } });
  // Les rayons, effilés, un peu en coupe : plus épais au moyeu, posés en biais (l'écuanteur).
  for (let i = 0; i < rayons; i += 1) {
    const a = (i / rayons) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const z0 = 0.012, z1 = -0.012;
    const r0 = moyeu * 0.88, r1 = r - 0.06;
    F.tube("peint", [[ca * r0, sa * r0, z0, 0.021], [ca * ((r0 + r1) / 2), sa * ((r0 + r1) / 2), (z0 + z1) / 2, 0.0185], [ca * r1, sa * r1, z1, 0.014]], { c: k(i * 3), cotes: lod ? 4 : 7, ecr: 0.66, bouts: false, haut: [0, 0, 1] });
  }
  // Le moyeu : tourné, ses frettes de fer, le chapeau de l'essieu.
  const q = moyeu, cc = nuance(c, 0.82), f = nuance(fer, 1);
  F.tour("peint", [
    [0.018, -0.15, f], [q * 0.46, -0.15, f, true], [q * 0.58, -0.135, f, true], [q * 0.58, -0.115, f, true], [q * 0.6, -0.11, cc, true], [q * 0.74, -0.075, cc], [q * 0.9, -0.05, cc, true], [q * 0.94, -0.045, f, true], [q * 0.94, -0.03, f, true], [q, -0.025, cc, true], [q * 1.02, 0, cc], [q, 0.025, cc, true], [q * 0.94, 0.03, f, true], [q * 0.94, 0.045, f, true], [q * 0.9, 0.05, cc, true], [q * 0.74, 0.075, cc], [q * 0.6, 0.11, cc, true], [q * 0.58, 0.115, f, true], [q * 0.58, 0.135, f, true], [q * 0.46, 0.15, f, true], [q * 0.3, 0.152, f, true], [q * 0.3, 0.178, f, true], [0.012, 0.18, f],
  ], { axe: "z", segs: lod ? 10 : 20 });
}
function roueObjet(r, o = {}) {
  const F = new Fabrique();
  tailleRoue(F, r, o);
  const g = F.finir();
  g.userData.vivant = true;
  g.userData.rayon = r;
  return g;
}

// ---------------------------------------------------------------------------------------- la diligence
export function diligence() {
  const g = new THREE.Group();
  g.name = "diligence";
  const ROUGE = "#7f2518", ROUGE2 = "#5c1a11", OR = "#d9ad4a", NOIR = "#1d1a18", CUIR = "#2a1c14", PAILLE = "#caa03a";
  const CH = new Fabrique(), C = new Fabrique();     // le châssis, immobile ; la caisse, qui se balance sur ses soupentes
  const yAr = 0.74, yAv = 0.58, xAr = -1.32, xAv = 1.05, voie = 0.86;
  // Le train de roues : les essieux, la flèche, les traverses, les ressorts en C.
  CH.boite("peint", 0.11, 0.1, voie * 2 + 0.1, { x: xAr, y: yAr, c: PAILLE, ch: 0.012 });
  CH.boite("peint", 0.11, 0.1, voie * 2 + 0.1, { x: xAv, y: yAv, c: PAILLE, ch: 0.012 });
  CH.poutre("peint", [xAr - 0.22, yAr + 0.06, 0], [xAv + 0.25, yAv + 0.12, 0], 0.08, 0.1, { c: PAILLE });
  for (const s of [-1, 1]) CH.poutre("peint", [xAr + 0.05, yAr + 0.05, s * 0.5], [xAr + 1.05, yAv + 0.13, 0.03 * s], 0.05, 0.05, { c: PAILLE });
  // Les grandes traverses sur lesquelles s'accrochent les soupentes.
  CH.boite("peint", 0.1, 0.09, 1.34, { x: xAr - 0.2, y: yAr + 0.34, c: PAILLE, ch: 0.012 });
  CH.boite("peint", 0.1, 0.09, 1.34, { x: xAv + 0.08, y: yAv + 0.47, c: PAILLE, ch: 0.012 });
  for (const s of [-1, 1]) {
    CH.poutre("peint", [xAr - 0.2, yAr + 0.04, s * 0.42], [xAr - 0.2, yAr + 0.34, s * 0.6], 0.06, 0.09, { c: PAILLE });
    CH.poutre("peint", [xAv + 0.08, yAv + 0.05, s * 0.42], [xAv + 0.08, yAv + 0.47, s * 0.6], 0.06, 0.09, { c: PAILLE });
    // Les soupentes : plusieurs épaisseurs de cuir, qui plongent sous la caisse. C'est tout le charme de la Concord.
    const pts = lisser([[xAv + 0.1, yAv + 0.51, s * 0.6, 0.03], [xAv - 0.2, yAv + 0.36, s * 0.6, 0.042], [-0.1, 0.84, s * 0.6, 0.048], [xAr + 0.42, 0.88, s * 0.6, 0.042], [xAr - 0.18, yAr + 0.38, s * 0.6, 0.03]], 5);
    CH.tube("cuir", pts, { c: CUIR, cotes: 7, ecr: 0.5, bouts: true, haut: [0, 0, 1] });
    for (const x of [-0.65, 0, 0.55]) CH.boite("fer", 0.05, 0.12, 0.09, { x, y: 0.85, z: s * 0.6, c: FER2, ch: 0.004 });
  }
  // Le timon, le palonnier, les volées.
  CH.poutre("peint", [xAv + 0.28, yAv + 0.11, 0], [xAv + 4.5, 1.02, 0], 0.08, 0.085, { c: PAILLE });
  CH.boite("peint", 0.08, 0.07, 1.25, { x: xAv + 0.58, y: yAv + 0.18, c: PAILLE, ch: 0.012 });
  for (const s of [-1, 1]) CH.poutre("peint", [xAv + 0.55, yAv + 0.19, s * 0.56], [xAv + 0.66, yAv + 0.26, s * 0.3], 0.03, 0.03, { c: "#3a2616" });
  CH.finir(g);

  /* La caisse : un œuf. Sections en super-ellipse le long de x, qui ferment sur les deux bouts. */
  const caisse = new THREE.Group();
  caisse.position.set(0, 0, 0);
  g.add(caisse);
  const XM = 1.1, n = 3.1;
  const yBas = (x) => 0.97 + 0.24 * Math.pow(Math.abs(x) / XM, 2.1) - (x < 0 ? 0.015 : 0);
  const yHaut = (x) => 2.28 - 0.06 * Math.pow(Math.abs(x) / XM, 3);
  const larg = (x) => 0.66 * Math.pow(Math.max(0.0001, 1 - Math.pow(Math.abs(x) / XM, 3.6)), 0.36);
  // Le bord latéral de la coque à la hauteur y : pour poser les fenêtres et les filets sur la surface.
  const coqueZ = (x, y) => {
    const yb = yBas(x), yh = yHaut(x), a = (yh - yb) / 2, yc = (yh + yb) / 2, q = Math.min(0.999, Math.abs((y - yc) / a));
    return larg(x) * Math.pow(1 - Math.pow(q, n), 1 / n);
  };
  const lignes = [];
  const NX = 26, NY = 30;
  for (let i = 0; i <= NX; i += 1) {
    const x = -XM + (i / NX) * 2 * XM;
    const yb = yBas(x), yh = yHaut(x), a = (yh - yb) / 2, yc = (yh + yb) / 2, b = larg(x);
    const l = [];
    for (let j = 0; j < NY; j += 1) {
      const t = (j / NY) * Math.PI * 2, ct = Math.cos(t), st = Math.sin(t);
      l.push([x, yc + Math.sign(st) * Math.pow(Math.abs(st), 2 / n) * a, Math.sign(ct) * Math.pow(Math.abs(ct), 2 / n) * b]);
    }
    lignes.push(l);
  }
  const estDessus = (j) => { const t = (j / NY) * Math.PI * 2; return Math.sin(t) > 0.82; };
  C.nappe("peint", lignes, { boucleJ: true, couleur: (i, j, p) => (p[1] > 2.2 ? NOIR : ROUGE) });
  // Les deux bouts, fermés par une calotte.
  for (const [bout, signe] of [[0, 1], [NX, -1]]) {
    const anneau = lignes[bout], ctr = [anneau[0][0] - signe * 0.03, (yBas(anneau[0][0]) + yHaut(anneau[0][0])) / 2, 0];
    const grille = [anneau, anneau.map((p) => [p[0] - signe * 0.02, ctr[1] + (p[1] - ctr[1]) * 0.5, p[2] * 0.5]), anneau.map(() => ctr)];
    C.nappe("peint", signe > 0 ? grille : grille, { boucleJ: true, c: ROUGE, inverse: signe < 0 });
  }
  void estDessus;
  // Une pièce plaquée sur le flanc : quatre coins, posés à la surface, un peu en avant.
  const plaque = (cle, x0, x1, y0, y1, s, ep, c, nx = 5, ny = 5) => {
    const gr = [];
    for (let i = 0; i <= nx; i += 1) {
      const x = x0 + ((x1 - x0) * i) / nx, l = [];
      for (let j = 0; j <= ny; j += 1) {
        const y = y0 + ((y1 - y0) * j) / ny;
        l.push([x, y, s * (coqueZ(x, y) + ep)]);
      }
      gr.push(l);
    }
    C.nappe(cle, gr, { c, inverse: s > 0 });
  };
  // Un filet sur le flanc : une fine baguette, posée sur la coque.
  const filet = (pts, s, r, c, cle = "laiton") => {
    const q = lisser(pts.map(([x, y]) => [x, y, s * (coqueZ(x, y) + 0.002), r]), 6);
    C.tube(cle, q, { c, cotes: 5, bouts: false });
  };
  for (const s of [-1, 1]) {
    // La portière, au milieu : son encadrement, sa vitre, son filet d'or.
    plaque("peint", -0.44, 0.44, 1.02, 1.56, s, 0.006, ROUGE2);
    // Les trois fenêtres : la vitre sombre, le rideau de cuir roulé au-dessus, le cadre.
    for (const [x0, x1] of [[-0.97, -0.5], [-0.34, 0.34], [0.5, 0.97]]) {
      const y0 = 1.62, y1 = 2.13;
      plaque("noir", x0, x1, y0, y1, s, 0.004, "#0a0908", 3, 3);
      const cadre = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
      for (let k = 1; k < cadre.length; k += 1) filet([cadre[k - 1], cadre[k]], s, 0.016, "#6a2315", "peint");
      // Le rideau roulé.
      const q = lisser([x0 + 0.015, (x0 + x1) / 2, x1 - 0.015].map((x) => [x, y1 - 0.035, s * (coqueZ(x, y1 - 0.035) + 0.03), 0.032]), 4);
      C.tube("cuir", q, { c: "#3a2416", cotes: 8, bouts: true });
    }
    // La poignée de la portière, et les marches de fer.
    filet([[-0.44, 1.02], [0.44, 1.02], [0.44, 1.56], [-0.44, 1.56], [-0.44, 1.02]], s, 0.009, OR);
    filet([[-0.36, 1.1], [0.36, 1.1], [0.36, 1.48], [-0.36, 1.48], [-0.36, 1.1]], s, 0.005, OR);
    C.tube("laiton", [[0.22, 1.42, s * (coqueZ(0.22, 1.42) + 0.03), 0.012], [0.34, 1.42, s * (coqueZ(0.34, 1.42) + 0.03), 0.012]], { c: OR, cotes: 6 });
    C.boite("fer", 0.3, 0.02, 0.2, { x: 0, y: 0.76, z: s * 0.78, c: FER2, ch: 0.004 });
    C.poutre("fer", [0.12, 0.76, s * 0.72], [0.1, 1.08, s * 0.62], 0.02, 0.012, { c: FER2 });
    C.poutre("fer", [-0.12, 0.76, s * 0.72], [-0.1, 1.08, s * 0.62], 0.02, 0.012, { c: FER2 });
    // Les filets qui courent sur la coque, et le bandeau du nom, sous les fenêtres.
    filet([[-1.0, 1.58], [-0.5, 1.59], [0.5, 1.59], [1.0, 1.58]], s, 0.008, OR);
    filet([[-1.04, 2.17], [0, 2.18], [1.04, 2.17]], s, 0.007, OR);
    filet([[-1.0, 1.2], [-0.72, 1.06], [-0.46, 1.03]], s, 0.006, OR);
    filet([[1.0, 1.2], [0.72, 1.06], [0.46, 1.03]], s, 0.006, OR);
    // Les lanternes, de chaque côté de l'avant.
    C.dans(1.02, 2.02, s * 0.56);
    C.boite("fer", 0.14, 0.2, 0.14, { c: NOIR, ch: 0.01 });
    C.boite("laiton", 0.1, 0.13, 0.15, { c: "#f0c674", ch: 0.003 });
    C.tour("fer", [[0.09, 0.1], [0.08, 0.14], [0.04, 0.2], [0.012, 0.25], [0.02, 0.27]], { c: NOIR, segs: 10 });
    C.sors();
    C.poutre("fer", [0.9, 2.02, s * 0.5], [1.0, 2.02, s * 0.56], 0.02, 0.02, { c: FER2 });
  }
  // Le toit : sa galerie de fer, ses bagages, sa bâche.
  const yT = 2.26, xT = 0.9, zT = 0.6;
  C.boite("cuir", 1.92, 0.05, 1.2, { y: yT, c: "#1e1a17", ch: 0.018 });
  const coins = [[-xT, -zT], [xT, -zT], [xT, zT], [-xT, zT], [-xT, -zT]];
  for (let k = 1; k < coins.length; k += 1) {
    const [a, b] = [coins[k - 1], coins[k]];
    C.tube("fer", [[a[0], yT + 0.18, a[1], 0.011], [b[0], yT + 0.18, b[1], 0.011]], { c: FER2, cotes: 6 });
    const nb = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3);
    for (let m = 0; m <= nb; m += 1) {
      const u = m / nb;
      C.tube("fer", [[a[0] + (b[0] - a[0]) * u, yT, a[1] + (b[1] - a[1]) * u, 0.007], [a[0] + (b[0] - a[0]) * u, yT + 0.18, a[1] + (b[1] - a[1]) * u, 0.007]], { c: FER2, cotes: 4, bouts: false });
    }
  }
  C.boite("cuir", 0.72, 0.34, 0.52, { x: -0.42, y: yT + 0.2, z: -0.18, ry: 0.05, c: "#4a2c1a", ch: 0.03 });
  C.boite("bois", 0.56, 0.3, 0.42, { x: 0.3, y: yT + 0.18, z: 0.22, ry: -0.12, c: "#8a5a34", ch: 0.012 });
  for (const x of [0.1, 0.5]) C.boite("fer", 0.03, 0.31, 0.43, { x, y: yT + 0.18, z: 0.22, ry: -0.12, c: FER2, ch: 0.003 });
  C.tube("toile", lisser([[-0.7, yT + 0.1, 0.35, 0.09], [-0.2, yT + 0.11, 0.38, 0.095], [0.05, yT + 0.1, 0.38, 0.09]], 3), { c: "#b09a72", cotes: 9 });
  // La banquette du cocher : son dossier, son repose-pied, le coffre dessous.
  const xB = 1.24;
  C.boite("cuir", 0.5, 0.1, 1.16, { x: xB, y: 2.2, c: "#2a1c14", ch: 0.03 });
  C.boite("peint", 0.08, 0.34, 1.2, { x: xB - 0.26, y: 2.36, rz: 0.1, c: ROUGE2, ch: 0.012 });
  C.boite("peint", 0.56, 0.6, 1.16, { x: xB + 0.02, y: 1.84, c: ROUGE, ch: 0.03 });
  C.boite("peint", 0.5, 0.05, 1.24, { x: xB + 0.5, y: 1.64, rz: -0.36, c: NOIR, ch: 0.01 });
  for (const s of [-1, 1]) {
    C.tube("fer", lisser([[xB - 0.24, 2.48, s * 0.6, 0.012], [xB, 2.5, s * 0.64, 0.012], [xB + 0.26, 2.32, s * 0.64, 0.012]], 3), { c: FER2, cotes: 5 });
    C.poutre("peint", [xB + 0.08, 1.56, s * 0.56], [xB + 0.7, 1.5, s * 0.58], 0.05, 0.04, { c: PAILLE });
  }
  // Le coffre arrière : le cuir tendu sur son cadre, et les sangles.
  C.boite("cuir", 0.62, 0.72, 1.12, { x: -1.38, y: 1.5, c: "#33221a", ch: 0.05 });
  C.boite("peint", 0.7, 0.05, 1.2, { x: -1.42, y: 1.14, c: PAILLE, ch: 0.01 });
  for (const s of [-1, 1]) C.boite("cuir", 0.66, 0.76, 0.05, { x: -1.38, y: 1.5, z: s * 0.3, c: "#1e140e", ch: 0.008 });
  C.poutre("fer", [-1.18, 1.12, -0.52], [-1.05, 1.3, -0.5], 0.02, 0.02, { c: FER2 });
  C.poutre("fer", [-1.18, 1.12, 0.52], [-1.05, 1.3, 0.5], 0.02, 0.02, { c: FER2 });
  C.finir(caisse);
  // Le bandeau peint : le nom de la compagnie, à la feuille d'or, sur les deux flancs.
  const tex = K.peinture(1024, 112, (x, W, H) => {
    x.fillStyle = "#7f2518";
    x.fillRect(0, 0, W, H);
    x.strokeStyle = "#d9ad4a";
    x.lineWidth = 3;
    x.strokeRect(10, 10, W - 20, H - 20);
    x.fillStyle = "#e6c26a";
    x.font = `700 62px ${K.POLICE}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText("KAF  OVERLAND  STAGE  CO.", W / 2, H / 2 + 3);
  });
  const matNom = K.toon("#ffffff", { map: tex, rugueux: 0.34, encreOk: 0 });
  for (const s of [-1, 1]) {
    const G = new THREE.BufferGeometry(), p = [], nrm = [], u = [], idx = [];
    const nx = 14, x0 = -0.92, x1 = 0.92, y0 = 2.18, y1 = 2.255;
    void y0; void y1;
    for (let i = 0; i <= nx; i += 1) {
      const x = x0 + ((x1 - x0) * i) / nx;
      for (const [j, y] of [[0, 1.24], [1, 1.54]]) {
        const zz = s * (coqueZ(x, y) + 0.01);
        p.push(x, y, zz);
        nrm.push(0, 0, s);
        u.push(s > 0 ? i / nx : 1 - i / nx, j);
      }
    }
    for (let i = 0; i < nx; i += 1) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      if (s > 0) idx.push(a, c, d, a, d, b); else idx.push(a, d, c, a, b, d);
    }
    G.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    G.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
    G.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2));
    G.setIndex(idx);
    const m = new THREE.Mesh(G, matNom);
    caisse.add(m);
    // La portière garde sa place : le nom passe de part et d'autre, sous elle, juste au-dessus de la marche.
    m.scale.set(0.82, 0.42, 1);
    m.position.y = 1.22 + 0.42 * -1.24 - 0.02;
  }
  // Les roues : plus grandes derrière.
  const roues = [];
  for (const s of [-1, 1]) {
    for (const [x, r, y] of [[xAr, 0.74, yAr], [xAv, 0.58, yAv]]) {
      const w = roueObjet(r, { c: PAILLE, rayons: r > 0.7 ? 14 : 12, moyeu: 0.11 });
      w.position.set(x, r, s * voie);
      void y;
      g.add(w);
      roues.push(w);
    }
  }
  // La caisse pivote autour de son milieu, sur ses soupentes.
  for (const e of caisse.children) e.position.y = (e.position.y || 0) - 1.15;
  caisse.position.y = 1.15;
  g.userData = { roues, caisse, longueur: 2.4, vivant: true, xAv, xAr };
  return g;
}

// ---------------------------------------------------------------------------------------- un tonneau : debout, le fond en (x, y, z), cerclé de fer
/* Deux fonds, enfoncés de deux centimètres dans le jable : couché et roulé, on voit l'un ou l'autre, et le bois n'a qu'une face (sans le fond du bas,
   on voyait à travers tout le fût, un anneau vide). */
export function tonneau(F = new Fabrique(), x = 0, y = 0, z = 0) {
  F.tour("bois", [
    [0, 0.025, "#513822"], [0.192, 0.025, "#513822", true], [0.2, 0, "#6c4a2c", true], [0.21, 0, "#6c4a2c", true],
    [0.255, 0.12, "#7a5634"], [0.28, 0.32, "#7a5634"], [0.255, 0.54, "#7a5634"], [0.21, 0.67, "#6c4a2c", true],
    [0.2, 0.67, "#6c4a2c", true], [0.192, 0.645, "#513822", true], [0, 0.645, "#513822"],
  ], { x, y, z, segs: 14 });
  for (const yy of [0.1, 0.56]) F.anneau("fer", 0.285 - Math.abs(yy - 0.33) * 0.14, 0.2, 0.03, { x, y: y + yy, z, axe: "y", c: FER2, segs: 16 });
  return F;
}

// ---------------------------------------------------------------------------------------- le chariot de ferme, ou bâché
export function chariot(o = {}) {
  const { bache = false, charge = "bazar", couleur = "#5c7a55", ridelle = "#7c5c3a", roue = "#b0432e", mobile = false, usure = 1, graine = 1 } = o;
  const g = new THREE.Group();
  g.name = bache ? "chariot bâché" : "chariot";
  const F = new Fabrique();
  const L = 3.4, La = 1.16, yP = 1.02, xAr = -1.05, xAv = 1.05, rAr = 0.68, rAv = 0.54, voie = 0.82;
  const P = (x, k = 1) => nuance(x, k);
  // Le train : les essieux, les sellettes, la flèche.
  F.boite("bois", 0.11, 0.11, voie * 2 + 0.1, { x: xAr, y: rAr, c: P(roue, 0.86), fil: "z", ch: 0.012 });
  F.boite("bois", 0.11, 0.11, voie * 2 + 0.1, { x: xAv, y: rAv, c: P(roue, 0.86), fil: "z", ch: 0.012 });
  F.boite("bois", 0.09, yP - rAr - 0.02, 1.08, { x: xAr, y: (yP + rAr) / 2 + 0.03, c: P(roue, 0.8), fil: "z", ch: 0.012 });
  F.boite("bois", 0.1, yP - rAv - 0.02, 1.08, { x: xAv, y: (yP + rAv) / 2 + 0.03, c: P(roue, 0.8), fil: "z", ch: 0.012 });
  F.poutre("bois", [xAr - 0.45, rAr + 0.06, 0], [xAv + 0.14, rAv + 0.1, 0], 0.08, 0.09, { c: P(roue, 0.74) });
  for (const s of [-1, 1]) F.poutre("bois", [xAr, rAr + 0.04, s * 0.5], [xAr + 0.72, rAr + 0.02, 0.04 * s], 0.05, 0.05, { c: P(roue, 0.7) });
  // Le timon, relevé, posé sur son palonnier.
  if (o.timon !== false) {
    F.poutre("bois", [xAv + 0.14, rAv + 0.05, 0], mobile ? [xAv + 3.4, 1.02, 0] : [xAv + 2.5, 0.08, 0.1], 0.07, 0.08, { c: P(roue, 0.74) });
    F.boite("bois", 0.07, 0.06, 1.16, { x: xAv + 0.42, y: rAv + 0.1, c: P(roue, 0.7), fil: "z", ch: 0.01 });
  }
  // La caisse : les planches, leurs joints, les montants de fer, les traverses.
  const yF = yP + 0.06;
  for (let i = 0; i < 6; i += 1) {
    const z = -La / 2 + (i + 0.5) * (La / 6);
    F.boite("bois", L, 0.05, La / 6 - 0.004, { y: yP, z, c: P(ridelle, 0.86 + ((i * 0.618) % 1) * 0.2), fil: "x", ch: 0.004 });
  }
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r += 1) {
      const y = yF + 0.1 + r * 0.205;
      F.boite("bois", L, 0.195, 0.028, { y, z: s * (La / 2 + 0.005), c: P(couleur, (r === 2 ? 1.05 : 0.95) * (0.92 + ((r * 0.37 + s) % 1) * 0.12)), fil: "x", ch: 0.004 });
    }
    F.boite("bois", L + 0.03, 0.03, 0.05, { y: yF + 0.64, z: s * (La / 2 + 0.01), c: P(couleur, 0.62), fil: "x", ch: 0.006 });
    for (const x of [-1.46, -0.72, 0, 0.72, 1.46]) {
      F.boite("fer", 0.036, 0.72, 0.014, { x, y: yF + 0.3, z: s * (La / 2 + 0.024), c: FER2, ch: 0.003 });
      F.boite("fer", 0.024, 0.024, 0.12, { x, y: yF + 0.02, z: s * (La / 2 + 0.05), c: FER2, ch: 0.003 });
    }
  }
  for (const e of [-1, 1]) {
    for (let r = 0; r < 3; r += 1) F.boite("bois", 0.028, 0.195, La + 0.02, { x: e * (L / 2 - 0.01), y: yF + 0.1 + r * 0.205, c: P(couleur, 0.92), fil: "z", ch: 0.004 });
    F.boite("fer", 0.018, 0.018, La + 0.1, { x: e * (L / 2 + 0.01), y: yF + 0.5, c: FER2, ch: 0.002 });
  }
  // Le siège à ressorts du conducteur, sauf sur le chariot bâché de longue route.
  if (!bache) {
    F.boite("bois", 0.42, 0.04, La + 0.06, { x: 0.92, y: yF + 0.72, c: P(ridelle, 0.96), fil: "z", ch: 0.006 });
    F.boite("bois", 0.04, 0.3, La + 0.06, { x: 0.71, y: yF + 0.88, rz: 0.1, c: P(ridelle, 0.86), fil: "z", ch: 0.006 });
    for (const s of [-1, 1]) F.tube("fer", lisser([[0.92, yF + 0.72, s * 0.5, 0.012], [0.88, yF + 0.56, s * 0.55, 0.012], [0.96, yF + 0.42, s * 0.56, 0.012], [0.88, yF + 0.28, s * 0.55, 0.012]], 3), { c: FER2, cotes: 5 });
  }
  // Le chargement.
  const tonneaux = [];
  const h = () => { const s = Math.sin(graine * 91.7 + F.lots.size * 3.1) * 43758.5; return s - Math.floor(s); };
  if (charge === "foin") {
    for (let i = 0; i < 9; i += 1) {
      const c = i % 3, ra = Math.floor(i / 3);
      F.boite("toile", 1.08, 0.46, 0.34, { x: -0.95 + ra * 1.1, y: yF + 0.3 + 0.0, z: -0.37 + c * 0.37, ry: (c - 1) * 0.03, c: P("#c9a553", 0.94 + (i % 2) * 0.1), ch: 0.04 });
    }
    F.boite("toile", 2.9, 0.44, 0.96, { y: yF + 0.72, ry: 0.02, c: P("#d4b264", 1), ch: 0.08 });
  } else if (charge === "tonneaux") {
    // Ceux qu'on décharge (o.tonneauxAPart) ne sont pas taillés dans la caisse : on donne seulement leurs places, un à un ils descendent.
    for (const [x, z] of [[-1.1, -0.28], [-1.1, 0.28], [-0.4, -0.28], [-0.4, 0.28], [0.3, -0.28], [0.3, 0.28]]) {
      if (o.tonneauxAPart) tonneaux.push([x, yF, z]);
      else tonneau(F, x, yF, z);
    }
  } else if (charge === "bazar") {
    F.boite("bois", 0.8, 0.6, 0.75, { x: -0.95, y: yF + 0.3, z: -0.12, ry: 0.08, c: "#a57d4e", ch: 0.012 });
    F.boite("bois", 0.5, 0.4, 0.5, { x: -0.88, y: yF + 0.8, z: -0.1, ry: -0.2, c: "#b08a5a", ch: 0.01 });
    F.tour("bois", [[0.21, 0, "#6c4a2c", true], [0.27, 0.32, "#7a5634"], [0.21, 0.66, "#6c4a2c", true], [0, 0.67, "#513822"]], { x: -0.05, y: yF, z: 0.2, segs: 14 });
    F.boule("toile", 0.2, { x: 0.45, y: yF + 0.17, z: -0.24, sx: 1.5, sy: 0.75, sz: 1, c: "#b9a57c", segs: 7 });
    F.boule("toile", 0.2, { x: 0.45, y: yF + 0.42, z: 0.1, sx: 1.4, sy: 0.7, sz: 1, c: "#c4b28a", segs: 7 });
    F.boite("bois", 0.42, 0.42, 0.36, { x: 0.08, y: yF + 0.22, z: -0.32, ry: 0.3, c: "#8e6840", ch: 0.01 });
  } else if (charge === "planches") {
    for (let i = 0; i < 16; i += 1) F.boite("bois", L + 0.8 + (i % 3) * 0.1, 0.035, 0.2, { x: 0.1, y: yF + 0.04 + Math.floor(i / 5) * 0.04, z: -0.4 + (i % 5) * 0.2, c: P("#b98f5c", 0.92 + (i % 4) * 0.05), fil: "x", ch: 0.003 });
  }
  void h;
  // La bâche : la toile tendue sur ses arceaux, plissée entre eux, qui s'évase aux deux bouts.
  if (bache) {
    const yB = yF + 0.62;
    const ARC = 7;
    const lignes = [];
    for (let i = 0; i <= 40; i += 1) {
      const u = i / 40, x = (u - 0.5) * (L + 0.5);
      const evase = 1 + 0.1 * Math.pow(Math.abs(u - 0.5) * 2, 3);
      const ond = 0.018 * Math.cos(u * Math.PI * 2 * (ARC - 1));
      const l = [];
      for (let j = 0; j <= 22; j += 1) {
        const a = (j / 22) * Math.PI;
        const z = -Math.cos(a) * (La / 2 + 0.055) * evase * (1 + ond * 0.5);
        const y = yB + Math.pow(Math.sin(a), 0.72) * 1.06 * evase * (1 + ond);
        l.push([x, y, z]);
      }
      lignes.push(l);
    }
    const tons = (i, j) => { const k = 0.9 + 0.1 * Math.cos((i / 40) * Math.PI * 2 * (ARC - 1)) + Math.sin(i * 1.7 + j * 0.9) * 0.012; return nuance("#d9cdac", k * usure); };
    F.nappe("tissu", lignes, { couleur: tons, inverse: true });
    // Les fonds : une toile fermée par un cordon, et le trou au milieu.
    for (const [bout, s] of [[0, -1], [40, 1]]) {
      const c = lignes[bout];
      const g2 = [c, c.map((p) => [p[0] - s * 0.1, yB + 0.42 + (p[1] - yB - 0.42) * 0.38, p[2] * 0.38])];
      F.nappe("tissu", g2, { couleur: () => nuance("#c9bd9c", 0.86 * usure), inverse: s > 0 });
    }
    for (let i = 1; i < ARC; i += 1) {
      const x = ((i / ARC) - 0.5) * L;
      const pts = [];
      for (let j = 0; j <= 12; j += 1) {
        const a = (j / 12) * Math.PI;
        pts.push([x, yB + Math.pow(Math.sin(a), 0.72) * 1.0, -Math.cos(a) * (La / 2 + 0.01), 0.012]);
      }
      F.tube("bois", pts, { c: "#6d4a2c", cotes: 5, bouts: false });
    }
    // La cuve et le seau accrochés derrière.
    F.tour("bois", [[0.14, 0, "#6e5238", true], [0.17, 0.3, "#6e5238", true], [0, 0.3, "#3a2a1c"]], { x: -L / 2 - 0.2, y: yF - 0.1, z: 0.2, segs: 12 });
    F.boite("bois", 0.3, 0.36, 0.5, { x: L / 2 + 0.2, y: yF + 0.1, z: -0.1, c: "#7a5636", ch: 0.01 });
  }
  F.finir(g);
  const roues = [];
  const faire = (x, r, s, gr) => {
    if (mobile) {
      const w = roueObjet(r, { c: roue, rayons: gr ? 14 : 12, large: 0.07 });
      w.position.set(x, r, s * voie);
      g.add(w);
      roues.push(w);
    }
  };
  if (mobile) for (const s of [-1, 1]) { faire(xAr, rAr, s, true); faire(xAv, rAv, s, false); }
  else {
    const W = new Fabrique();
    for (const s of [-1, 1]) {
      for (const [x, r, gr] of [[xAr, rAr, true], [xAv, rAv, false]]) {
        W.dans(x, r, s * voie, 0, s < 0 ? Math.PI : 0, (x * 3.1 + s) % 1);
        tailleRoue(W, r, { c: roue, rayons: gr ? 14 : 12, large: 0.07 });
        W.sors();
      }
    }
    W.finir(g);
  }
  g.userData = { roues, longueur: L, xAv, xAr, rAv, rAr, tonneaux };
  return g;
}

// ---------------------------------------------------------------------------------------- la charrette à bras, ou la petite carriole
export function charrette(o = {}) {
  const { couleur = "#8a6a42", roue = "#7c5430", charge = true } = o;
  const g = new THREE.Group();
  const F = new Fabrique();
  const L = 2.3, La = 1.2, y = 0.7;
  for (let i = 0; i < 6; i += 1) F.boite("bois", L, 0.045, La / 6 - 0.006, { y, z: -La / 2 + (i + 0.5) * (La / 6), c: nuance(couleur, 0.86 + ((i * 0.618) % 1) * 0.2), ch: 0.004 });
  for (const s of [-1, 1]) {
    // Les ridelles ajourées : deux lisses, quatre barreaux.
    for (const yy of [y + 0.26, y + 0.52]) F.boite("bois", L, 0.09, 0.04, { y: yy, z: s * (La / 2 - 0.01), c: nuance(couleur, 0.94), ch: 0.006 });
    for (const x of [-1.05, -0.36, 0.36, 1.05]) F.boite("bois", 0.05, 0.6, 0.05, { x, y: y + 0.3, z: s * (La / 2 + 0.02), c: nuance(couleur, 0.74), fil: "y", ch: 0.006 });
    // Le brancard : il prolonge le châssis, jusqu'au sol.
    F.poutre("bois", [-L / 2, y - 0.05, s * 0.44], [L / 2 + 1.25, 0.08, s * 0.38], 0.075, 0.09, { c: nuance(couleur, 0.7) });
    F.boite("bois", 0.08, 0.6, 0.08, { x: -1.0, y: 0.32, z: s * 0.44, c: nuance(couleur, 0.66), fil: "y", ch: 0.008 });
    F.dans(-0.1, 0.6, s * 0.86, 0, s < 0 ? Math.PI : 0, 0.3 * s);
    tailleRoue(F, 0.6, { c: roue, rayons: 12, large: 0.065, moyeu: 0.085 });
    F.sors();
  }
  for (const yy of [y + 0.26, y + 0.52]) F.boite("bois", 0.04, 0.09, La, { x: -L / 2 + 0.02, y: yy, c: nuance(couleur, 0.9), fil: "z", ch: 0.006 });
  F.boite("bois", 0.09, 0.09, 1.86, { x: -0.1, y: 0.6, c: nuance(couleur, 0.62), fil: "z", ch: 0.01 });
  if (charge) {
    F.boite("bois", 0.62, 0.5, 0.6, { x: -0.5, y: y + 0.28, z: -0.2, ry: 0.1, c: "#a57d4e", ch: 0.01 });
    F.boule("toile", 0.22, { x: 0.3, y: y + 0.2, z: 0.18, sx: 1.5, sy: 0.75, sz: 1, c: "#c4b28a", segs: 7 });
    F.boule("toile", 0.22, { x: 0.3, y: y + 0.2, z: -0.25, sx: 1.4, sy: 0.75, sz: 1, c: "#b5a47e", segs: 7 });
  }
  F.finir(g);
  return g;
}
void matieres;
