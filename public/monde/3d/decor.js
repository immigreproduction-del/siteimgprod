/* Armadillo en 3D — tout ce qui n'est pas un bâtiment : le sol et ses routes, la voie ferrée, le télégraphe, le château d'eau, les corrals, la forge, le chantier,
   les chariots ; et autour de la ville, le désert de Cholla Springs : saguaros, sauge, rochers, mesas. Ce qui revient souvent est instancié : un seul appel de dessin pour des centaines d'objets. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { chariot } from "./attelages.js";
import { atelier } from "./pieces.js";
import * as R from "./relief.js";
import { Fabrique } from "./fabrique.js";
import { terrain } from "./terrain.js";
import { flore, pierres } from "./flore.js";
import { environs } from "./environs.js";
import { eau } from "./eau.js";
import { bazar } from "./bazar.js";
import { afficheClouee } from "./affiches.js";

const { versMonde: M, ECHELLE: S, LARGEUR, HAUTEUR } = P;
const C = (poly) => poly.map(([x, y]) => M(x, y));
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- la voie ferrée
// La voie : elle vient de l'est, longe la gare, repart vers le sud-ouest. Sa hauteur est celle de son profil, très adouci : dans le tunnel, sous la roche, elle ne la suit pas.
const courbeDeLaVoie = () => {
  const pts = R.LIGNES.VOIE.map(([x, z]) => new THREE.Vector3(x, R.hauteurVoie(x, z) + 0.1, z));
  const brut = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const n = 360;
  const ech = brut.getSpacedPoints(n).map((p) => { p.y = R.hauteurVoie(p.x, p.z) + 0.1; return p; });
  const lisse = ech.map((p, i) => { let s = 0, c = 0; for (let k = -1; k <= 1; k += 1) { const q = ech[i + k]; if (q) { s += q.y; c += 1; } } return new THREE.Vector3(p.x, s / c, p.z); });
  return new THREE.CatmullRomCurve3(lisse, false, "centripetal");
};
function voie(courbe) {
  const g = new THREE.Group();
  const longueur = courbe.getLength();
  const n = Math.round(longueur / 0.72);
  const bois = K.toon("#7a5636"), acier = K.toon("#5b5659");
  const traverse = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.14, 0.26), bois, n);
  const o = new THREE.Object3D();
  const r = hasard(99);
  for (let i = 0; i < n; i += 1) {
    const u = i / n;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    o.position.set(p.x, p.y + 0.12, p.z);
    o.rotation.y = Math.atan2(v.x, v.z) + (r() - 0.5) * 0.05;
    o.updateMatrix();
    traverse.setMatrixAt(i, o.matrix);
  }
  traverse.receiveShadow = true;
  g.add(traverse);
  // Le ballast : un long ruban en bosse, de cailloux gris.
  const texBallast = K.peinture(256, 256, (t, w, h) => {
    t.fillStyle = "#8b857a";
    t.fillRect(0, 0, w, h);
    const q = hasard(5);
    for (let i = 0; i < 900; i += 1) {
      t.fillStyle = q() > 0.5 ? "rgba(60, 52, 46, 0.5)" : "rgba(214, 206, 190, 0.5)";
      t.fillRect(q() * w, q() * h, 2 + q() * 5, 2 + q() * 4);
    }
  });
  texBallast.wrapS = texBallast.wrapT = THREE.RepeatWrapping;
  const pts = [], uvs = [], idx = [];
  const nn = Math.round(longueur / 3);
  const profil = [[-2.6, -0.1, 0], [-1.6, 0.1, 1.4], [1.6, 0.1, 4.6], [2.6, -0.1, 6]];
  for (let i = 0; i <= nn; i += 1) {
    const u = i / nn;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    for (const [d, y, uu] of profil) {
      pts.push(p.x + v.z * d, p.y + y, p.z - v.x * d);
      uvs.push(uu * 0.5, (u * longueur) / 3);
    }
    if (i < nn && !R.dansPont(p.x, p.z, 1) && !R.dansPont(courbe.getPointAt((i + 1) / nn).x, courbe.getPointAt((i + 1) / nn).z, 1)) for (let k = 0; k < 3; k += 1) {
      const a = i * 4 + k;
      idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const ballast = new THREE.Mesh(geo, K.toon("#ffffff", { garde: 1, pied: 0, map: texBallast, side: THREE.DoubleSide }));
  ballast.receiveShadow = true;
  g.add(ballast);
  // Les rails.
  for (const cote of [-0.72, 0.72]) {
    const rail = [];
    const m = Math.round(longueur / 6);
    for (let i = 0; i <= m; i += 1) {
      const u = i / m;
      const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
      rail.push(new THREE.Vector3(p.x + v.z * cote, p.y + 0.25, p.z - v.x * cote));
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), m * 2, 0.055, 5), acier);
    tube.castShadow = true;
    g.add(tube);
  }
  return g;
}

// ---------------------------------------------------------------------------------------- le tunnel de l'éperon
/* La voie passe sous l'éperon, au nord-est : un boyau taillé dans la roche, boisé de cadres tous les trois mètres, deux bouches.
   À l'est, la bouche s'ouvre dans la falaise ; à l'ouest, au bas du talus. Le terrain s'y entaille juste ce qu'il faut (relief.js). */
function tunnel(courbe) {
  const T = R.TUNNEL;
  if (!T) return null;
  const g = new THREE.Group();
  g.name = "tunnel";
  const L = courbe.getLength();
  const uDe = ([x, z]) => {
    let m = 1e9, u = 0;
    for (let i = 0; i <= 6000; i += 1) { const p = courbe.getPointAt(i / 6000), e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < m) { m = e; u = i / 6000; } }
    return u;
  };
  const dA = uDe(T.a) * L, dB = uDe(T.b) * L;
  const repere = (d) => {
    const u = Math.max(0, Math.min(1, d / L));
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    const h = Math.hypot(v.x, v.z) || 1;
    return { p, vx: v.x / h, vz: v.z / h, nx: v.z / h, nz: -v.x / h };
  };
  // Le boyau : des parois droites, une voûte en plein cintre ; on le voit du dedans.
  const profil = [[2.8, -0.5], [2.8, 4.2]];
  for (let k = 1; k < 10; k += 1) { const a = (k / 10) * Math.PI; profil.push([2.8 * Math.cos(a), 4.2 + 2.3 * Math.sin(a)]); }
  profil.push([-2.8, 4.2], [-2.8, -0.5]);
  const pos = [], nor = [], col = [], idx = [];
  const pasT = 1.5, n = Math.ceil((dB - dA) / pasT);
  for (let i = 0; i <= n; i += 1) {
    const { p, nx, nz } = repere(dA + ((dB - dA) * i) / n);
    for (const [lx, ly] of profil) {
      pos.push(p.x + nx * lx, p.y + 0.15 + ly, p.z + nz * lx);
      // La normale regarde vers l'axe du boyau.
      const cx = -lx, cy = ly > 4.2 ? -(ly - 4.2) : 0, l = Math.hypot(cx, cy) || 1;
      nor.push((nx * cx) / l, cy / l, (nz * cx) / l);
      const t = 0.85 + Math.sin(i * 1.7 + lx * 3.1) * 0.06 + Math.sin(ly * 2.3 + i) * 0.05;
      // Sombre : la lumière du jour n'entre pas loin. On ne la voit grandir qu'aux bouches.
      col.push(0.075 * t, 0.062 * t, 0.052 * t);
    }
    if (i < n) for (let k = 0; k < profil.length - 1; k += 1) {
      const a = i * profil.length + k, b = a + profil.length;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  const boyau = new THREE.Mesh(geo, K.toon("#ffffff", { vertexColors: true, rugueux: 0.9, encreOk: 0.3, side: THREE.DoubleSide }));
  boyau.castShadow = true;
  boyau.receiveShadow = true;
  g.add(boyau);
  // Les cadres de bois, tous les trois mètres ; et les deux bouches : des piédroits de pierre, un linteau de poutres, un fronton de moellons.
  const F = new Fabrique();
  // La pierre du pays : les bouches sont taillées dans la même roche rouge que la falaise, pas maçonnées en gris.
  const BOIS = "#4a3626", POUTRE = "#5e4430", PIERRE = "#9c5636", PIERRE2 = "#7e4430";
  /* Les lanternes du tunnel, accrochées aux cadres : une sur trois à gauche (le côté de la ville, celui où l'on regarde en arrivant),
     une sur trois à droite, décalée. Leur verre brille toujours ; leur lumière, main.js l'allume quand le train les longe. */
  const lanternes = [];
  for (let d = dA + 2, k = 0; d < dB - 1; d += 3, k += 1) {
    const { p, vx, vz, nx, nz } = repere(d);
    const cote = k % 3 === 1 ? 1 : k % 3 === 2 && d > dA + 6 ? -1 : 0;
    // Plus on s'enfonce, plus le bois est noir.
    const fond = Math.min(1, Math.min(d - dA, dB - d) / 14), cb = new THREE.Color(BOIS).lerp(new THREE.Color("#120d09"), fond * 0.8).getStyle();
    F.dans(p.x, p.y + 0.15, p.z, 0, Math.atan2(vx, vz), 0);
    for (const s of [-1, 1]) F.boite("bois", 0.26, 4.3, 0.26, { x: s * 2.55, y: 2.0, c: cb, ch: 0.02 });
    F.boite("bois", 5.4, 0.3, 0.3, { y: 4.25, c: cb, ch: 0.02 });
    for (const s of [-1, 1]) F.poutre("bois", [s * 2.5, 3.6, 0], [s * 1.6, 4.25, 0], 0.18, 0.18, { c: cb });
    if (cote) {
      // Une potence de fer sur le poteau, une cage, son verre.
      const c0 = cote;
      F.boite("fer", 0.3, 0.04, 0.04, { x: c0 * 2.28, y: 3.18, c: "#2a2420", ch: 0 });
      F.boite("fer", 0.04, 0.12, 0.04, { x: c0 * 2.16, y: 3.1, c: "#2a2420", ch: 0 });
      F.boite("fer", 0.24, 0.05, 0.24, { x: c0 * 2.16, y: 3.03, c: "#2a2420", ch: 0.01 });
      F.boite("lueur", 0.16, 0.24, 0.16, { x: c0 * 2.16, y: 2.88, c: "#ffd08a", ch: 0 });
      F.boite("fer", 0.22, 0.04, 0.22, { x: c0 * 2.16, y: 2.74, c: "#2a2420", ch: 0.01 });
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.boite("fer", 0.018, 0.26, 0.018, { x: c0 * 2.16 + a * 0.085, y: 2.88, z: b * 0.085, c: "#2a2420", ch: 0 });
      lanternes.push({ x: p.x + nx * c0 * 1.95, y: p.y + 0.15 + 2.85, z: p.z + nz * c0 * 1.95, d, cote: c0 });
    }
    F.sors();
  }
  for (const [d, sens] of [[dA, -1], [dB, 1]]) {
    const { p, vx, vz } = repere(d);
    F.dans(p.x, p.y + 0.15, p.z, 0, Math.atan2(vx, vz), 0);
    // Le fronton : un mur de moellons autour de la bouche, assez large pour tenir la roche qui l'entoure.
    const z0 = sens * 0.2;
    for (const s of [-1, 1]) {
      F.boite("mat", 4.2, 8.6, 1.6, { x: s * 5.0, y: 3.9, z: z0, c: PIERRE, ch: 0.06 });
      F.boite("mat", 2.6, 4.0, 1.4, { x: s * 8.2, y: 1.6, z: z0 - sens * 0.2, c: PIERRE2, ch: 0.08 });
    }
    F.boite("mat", 6.0, 2.6, 1.6, { y: 7.7, z: z0, c: PIERRE, ch: 0.06 });
    F.boite("mat", 14.4, 0.5, 2.0, { y: 9.15, z: z0, c: PIERRE2, ch: 0.05 });
    // Les joints : quelques assises plus sombres, que l'œil lise des pierres.
    for (let k = 0; k < 5; k += 1) for (const s of [-1, 1]) F.boite("noir", 4.24, 0.05, 0.04, { x: s * 5.0, y: 0.8 + k * 1.6, z: z0 + sens * 0.81, c: "#5a2e20", ch: 0 });
    // Le cadre de la bouche : deux poteaux, un linteau, ses goussets.
    for (const s of [-1, 1]) F.boite("bois", 0.5, 6.1, 0.5, { x: s * 2.85, y: 2.95, z: z0 + sens * 0.6, c: POUTRE, ch: 0.03 });
    F.boite("bois", 6.6, 0.6, 0.6, { y: 6.25, z: z0 + sens * 0.6, c: POUTRE, ch: 0.03 });
    for (const s of [-1, 1]) F.poutre("bois", [s * 2.7, 5.2, z0 + sens * 0.6], [s * 1.6, 6.0, z0 + sens * 0.6], 0.3, 0.3, { c: POUTRE });
    F.sors();
  }
  F.finir(g);
  Object.assign(g.userData, { lanternes, dA, dB });
  return g;
}

// ---------------------------------------------------------------------------------------- le viaduc de la baie
/* Un viaduc de bois, comme ceux de l'Ouest : des palées tous les quatre mètres et demi, deux poteaux droits et deux en fruit,
   un chapeau, une semelle, des croix de Saint-André à chaque étage, en travers et en long ; deux longerons sous les traverses, des garde-corps bas.
   Chaque poteau descend jusqu'au sol, là où il est. */
function viaducs(courbe) {
  if (!R.PONTS.length) return null;
  const g = new THREE.Group();
  g.name = "viaducs";
  const L = courbe.getLength();
  const uDe = ([x, z]) => {
    let m = 1e9, u = 0;
    for (let i = 0; i <= 6000; i += 1) { const p = courbe.getPointAt(i / 6000), e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < m) { m = e; u = i / 6000; } }
    return u;
  };
  const F = new Fabrique();
  const BOIS = "#5d4b3b", BOIS2 = "#4c3d30", BOIS3 = "#6c5846";
  const sol = (x, z) => R.hauteurPourMaillage(x, z);
  for (const P0 of R.PONTS) {
    const dA = uDe(P0.a) * L - 3, dB = uDe(P0.b) * L + 3;
    const n = Math.max(2, Math.round((dB - dA) / 4.6));
    const palees = [];
    for (let k = 0; k <= n; k += 1) {
      const d = dA + ((dB - dA) * k) / n, u = Math.max(0, Math.min(1, d / L));
      const p = courbe.getPointAt(u), v = courbe.getTangentAt(u), h = Math.hypot(v.x, v.z) || 1;
      const tx = v.x / h, tz = v.z / h, nx = tz, nz = -tx;
      const haut = p.y + 0.02;
      // Les quatre poteaux : leur tête sous le chapeau, leur pied au sol (les deux du bord s'écartent en descendant).
      const pieds = [-1, -0.36, 0.36, 1].map((c) => {
        const lt = c * 1.25;
        const prof = haut - sol(p.x + nx * lt, p.z + nz * lt);
        const lb = Math.abs(c) === 1 ? lt + Math.sign(c) * prof * 0.13 : lt;
        const yb = sol(p.x + nx * lb, p.z + nz * lb) - 0.3;
        return { lt, lb, yb };
      });
      const yBas = Math.min(...pieds.map((q) => q.yb));
      if (haut - yBas < 1.2) continue;
      const W = (l, y) => [p.x + nx * l, y, p.z + nz * l];
      for (const q of pieds) F.poutre("bois", W(q.lt, haut - 0.42), W(q.lb, q.yb), 0.3, 0.3, { c: BOIS });
      F.poutre("bois", W(-1.85, haut - 0.27), W(1.85, haut - 0.27), 0.32, 0.36, { c: BOIS2 });
      // Les étages : une moise en travers, une croix.
      const etages = Math.max(1, Math.round((haut - 0.5 - yBas) / 4.2));
      const niveaux = [];
      for (let e = 0; e <= etages; e += 1) niveaux.push(haut - 0.5 - ((haut - 0.5 - yBas) * e) / etages);
      const largeA = (y) => { const f = (haut - 0.42 - y) / Math.max(0.1, haut - 0.42 - yBas); return 1.25 + (pieds[3].lb - 1.25) * f; };
      for (let e = 1; e < niveaux.length; e += 1) {
        const y0 = niveaux[e - 1], y1 = niveaux[e];
        if (Math.min(sol(p.x, p.z), sol(p.x + nx * 1.5, p.z + nz * 1.5), sol(p.x - nx * 1.5, p.z - nz * 1.5)) > y1 + 0.6) break;
        const l0 = largeA(y0), l1 = largeA(y1);
        F.poutre("bois", W(-l1, y1), W(l1, y1), 0.12, 0.26, { c: BOIS3 });
        F.poutre("bois", W(-l0, y0), W(l1, y1), 0.1, 0.22, { c: BOIS3 });
        F.poutre("bois", W(l0, y0), W(-l1, y1), 0.1, 0.22, { c: BOIS3 });
      }
      palees.push({ p, nx, nz, tx, tz, haut, niveaux, largeA, yBas });
    }
    // En long : les longerons sous les rails, les garde-corps, et des croix entre deux palées, de chaque côté, à chaque étage.
    for (let k = 1; k < palees.length; k += 1) {
      const A = palees[k - 1], B = palees[k];
      const WA = (l, y) => [A.p.x + A.nx * l, y, A.p.z + A.nz * l], WB = (l, y) => [B.p.x + B.nx * l, y, B.p.z + B.nz * l];
      for (const l of [-0.72, 0.72]) F.poutre("bois", WA(l, A.haut - 0.06), WB(l, B.haut - 0.06), 0.34, 0.42, { c: BOIS2 });
      for (const l of [-1.62, 1.62]) F.poutre("bois", WA(l, A.haut + 0.22), WB(l, B.haut + 0.22), 0.22, 0.22, { c: BOIS });
      const nE = Math.min(A.niveaux.length, B.niveaux.length);
      for (let e = 1; e < nE; e += 1) {
        const ya0 = A.niveaux[e - 1], ya1 = A.niveaux[e], yb0 = B.niveaux[e - 1], yb1 = B.niveaux[e];
        if (Math.min(ya1, yb1) < Math.max(A.yBas, B.yBas) + 0.4) break;
        for (const c of [-1, 1]) {
          F.poutre("bois", WA(c * A.largeA(ya0), ya0), WB(c * B.largeA(yb1), yb1), 0.1, 0.2, { c: BOIS3 });
          F.poutre("bois", WA(c * A.largeA(ya1), ya1), WB(c * B.largeA(yb0), yb0), 0.1, 0.2, { c: BOIS3 });
        }
      }
    }
  }
  F.finir(g);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

// ---------------------------------------------------------------------------------------- les équipements de la ville
/* L'escalier de la potence : un vrai escalier de charpente, pas des planches posées en l'air. Deux limons de chant, du sable au bord
   de l'estrade, portent les marches ; une contremarche ferme chaque pas ; une rampe de chaque côté, et la garde de l'estrade reprend
   de part et d'autre de l'arrivée. Les marches et leurs hauteurs sont celles du plan (P.POTENCE.marches), celles que l'on monte. */
function escalierPotence(A, hp, groupe) {
  const { m, boite, poutre, plaque } = A;
  const ms = P.POTENCE.marches, n = ms.length;
  const xs = ms[0].poly.map(([x]) => x), x1 = Math.min(...xs), x2 = Math.max(...xs);
  const yHaut = P.POTENCE.poly[2][1], giron = (Math.max(...ms[0].poly.map(([, y]) => y)) - yHaut - 0.1) / n;
  const [wx1, zHaut] = M(x1, yHaut), [wx2] = M(x2, yHaut);
  const g = giron * S, montee = hp / (n + 1), zBas = zHaut + n * g, pente = montee / g;
  const contre = A.bois("#6a4331", { debout: true, nb: 4 });
  for (let k = 0; k < n; k += 1) {
    const s = ms[k], zNez = zBas - k * g;
    A.plancher(C(s.poly), s.h - 0.06, s.h);
    // La contremarche, sous le nez de la marche, du dessus de la précédente (ou du sable) à cette planche.
    const b = boite(wx2 - wx1, montee, 0.03, contre);
    b.position.set((wx1 + wx2) / 2, s.h - 0.06 - montee / 2 + 0.002, zNez - 0.03);
  }
  // Les limons : leur bord haut suit les nez de dix centimètres, le bas descend jusqu'au sable. u : la distance depuis le pied, vers l'estrade.
  const L = n * g, haut = (u) => montee + pente * u + 0.1, bas = (u) => pente * u - 0.26;
  const profil = [[0, 0], [0, haut(0)], [L, Math.min(haut(L), hp + 0.1)], [L, bas(L)], [0.26 / pente, 0]];
  for (const [x, cote] of [[wx1, -1], [wx2, 1]]) {
    const r = new THREE.Group();
    r.position.set(x + (cote < 0 ? -0.07 : 0), 0, zBas);
    r.rotation.y = Math.PI / 2;
    groupe.add(r);
    plaque(profil, 0.07, m.clair, r, 0, m.encre);
    // La rampe : un poteau au pied, un en haut, la main courante entre les deux.
    const xr = x + cote * 0.035;
    boite(0.11, montee + 0.98, 0.11, m.clair).position.set(xr, (montee + 0.98) / 2, zBas - 0.08);
    boite(0.11, hp + 0.95 - bas(L - 0.1), 0.11, m.clair).position.set(xr, (hp + 0.95 + bas(L - 0.1)) / 2, zHaut + 0.08);
    poutre([xr, montee + 0.92, zBas - 0.08], [xr, hp + 0.92, zHaut + 0.08], 0.08, 0.09, m.clair);
    poutre([xr, montee + 0.5, zBas - 0.08], [xr, hp + 0.5, zHaut + 0.08], 0.06, 0.05, m.clair);
  }
  // La garde de l'estrade, de chaque côté de l'arrivée de l'escalier.
  const pc = C(P.POTENCE.poly);
  A.garde(pc[2], [wx2 + 0.06, zHaut], hp, { h: 0.95, style: "plat", pas: 1.2 });
  A.garde([wx1 - 0.06, zHaut], pc[3], hp, { h: 0.95, style: "plat", pas: 1.2 });
}

/* ---------------------------------------------------------------------------------------- la clôture de la voie
   Ce qui empêche de passer la voie (plan.js, BORD_VOIE), et qui se voit : la ligne elle-même, faite clôture. Près de la ville, des poteaux et deux lisses
   de bois, comme le corral de la gare ; au-delà, des piquets et trois fils de fer, comme on en tendait le long des lignes pour garder le bétail
   des rails. Le long des quais, rien que leur bord, chaulé ; aux routes, une barrière fermée et la croix de Saint-André du passage à niveau. */
const RAYON_LISSES = 240;   // jusque-là (en mètres du centre de la ville), des lisses de bois ; au-delà, du fil de fer
function clotureDeLaVoie(A, groupe, fils) {
  const B = P.BORD_VOIE, { boite, poutre, m } = A;
  const lisse = A.bois("#9c7650", { nb: 2 }), piquet = A.uni("#7e6248"), chaux = A.bois("#ddd5c4", { nb: 3 });
  const sol = (x, z) => R.hauteurFine(x, z) - 0.08;
  // Les deux gonds d'une barrière, de part et d'autre de la route, sur la ligne.
  for (const b of B.barrieres) {
    const a0 = B.pts[Math.max(0, b.i - 2)], a1 = B.pts[Math.min(B.pts.length - 1, b.i + 3)], l = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) || 1;
    b.ux = (a1[0] - a0[0]) / l;
    b.uz = (a1[1] - a0[1]) / l;
    b.gonds = [-1, 1].map((s) => { const x = b.x + b.ux * (b.l / 2) * s, z = b.z + b.uz * (b.l / 2) * s; return { x, z, y: sol(x, z) }; });
  }
  const barriereEn = (i) => B.barrieres.find((b) => Math.abs(B.s[i] - b.s) < b.l / 2 + 0.3);
  const gondVers = (b, [x, z]) => { const [g, h] = b.gonds; const p = Math.hypot(g.x - x, g.z - z) < Math.hypot(h.x - x, h.z - z) ? g : h; return [p.x, p.z]; };
  /* Les tronçons à clore : là où la ligne se voit, hors des barrières. Chacun part du coin du quai qu'il quitte, ou du gond de la barrière qui l'interrompt,
     et y finit. */
  const troncons = [];
  let cur = null;
  for (let i = 0; i < B.pts.length; i += 1) {
    const ok = B.vu[i] && !barriereEn(i);
    if (ok && !cur) {
      troncons.push((cur = []));
      if (B.quai[i - 1]) cur.push(B.pts[i - 1]);
      const b = i > 0 && barriereEn(i - 1);
      if (b) cur.push(gondVers(b, B.pts[i]));
      cur.push(B.pts[i]);
    } else if (ok) cur.push(B.pts[i]);
    else if (cur) {
      if (B.quai[i]) cur.push(B.pts[i]);
      const b = barriereEn(i);
      if (b) cur.push(gondVers(b, B.pts[i - 1]));
      cur = null;
    }
  }
  const tire = (i) => { const s = Math.sin(i * 12.9898) * 43758.5453; return s - Math.floor(s); };
  troncons.forEach((t, it) => {
    // Des poteaux à pas régulier le long de la ligne, le premier et le dernier aux bouts.
    let L = 0;
    const cumul = [0];
    for (let k = 1; k < t.length; k += 1) cumul.push((L += Math.hypot(t[k][0] - t[k - 1][0], t[k][1] - t[k - 1][1])));
    if (L < 1) return;
    const [mx, mz] = t[t.length >> 1];
    const bois = Math.hypot(mx, mz) < RAYON_LISSES;
    const n = Math.max(1, Math.round(L / (bois ? 2.6 : 4.6)));
    const poteaux = [];
    for (let k = 0, j = 0; k <= n; k += 1) {
      const u = (k / n) * L;
      while (j < cumul.length - 2 && cumul[j + 1] < u) j += 1;
      const f = (u - cumul[j]) / (cumul[j + 1] - cumul[j] || 1), a = t[j], b = t[j + 1];
      const x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f;
      poteaux.push({ x, z, y: sol(x, z), bout: k === 0 || k === n, rocher: R.dansBloc(x, z, 0.1) });
    }
    poteaux.forEach((p, k) => {
      if (p.rocher) return;
      if (bois) {
        const h = p.bout ? 1.45 : 1.3, e = p.bout ? 0.22 : 0.15;
        const q = boite(e, h, e, m.clair);
        q.position.set(p.x, p.y + h / 2, p.z);
        q.rotation.y = tire(k + it * 101) * 1.2;
      } else {
        // Un piquet sur dix est un poteau de tension, plus gros : c'est lui qui tient les fils.
        const fort = p.bout || k % 10 === 0, h = fort ? 1.35 : 1.22, e = fort ? 0.2 : 0.11;
        const q = boite(e, h, e, piquet, groupe, null);
        q.position.set(p.x, p.y + h / 2, p.z);
        q.rotation.set((tire(k * 3 + it * 101) - 0.5) * 0.06, tire(k + it * 101) * 1.5, (tire(k * 7 + it * 101) - 0.5) * 0.06);
      }
    });
    for (let k = 1; k < poteaux.length; k += 1) {
      const a = poteaux[k - 1], b = poteaux[k];
      if (a.rocher || b.rocher) continue;
      if (bois) for (const y of [0.55, 1.05]) poutre([a.x, a.y + y, a.z], [b.x, b.y + y, b.z], 0.1, 0.05, lisse);
      // Trois fils, à peine tendus.
      else for (const y of [0.42, 0.74, 1.06]) {
        const pa = new THREE.Vector3(a.x, a.y + y, a.z), pb = new THREE.Vector3(b.x, b.y + y, b.z);
        const mi = new THREE.Vector3().lerpVectors(pa, pb, 0.5);
        mi.y -= 0.025;
        fils.push(pa, mi, mi.clone(), pb);
      }
    }
  });

  // Le bord des quais d'Armadillo : une lisse de rive chaulée, au ras des planches. Le perso s'y arrête, la pointe des pieds dessus.
  {
    const [x] = M(66, 0), [, z1] = M(0, 70), [, z2] = M(0, 560);
    boite(0.17, 0.07, z2 - z1, chaux).position.set(x + 0.085, 0.6 + 0.035, (z1 + z2) / 2);
  }

  /* Les passages à niveau : la route traverse la voie, mais la clôture lui oppose une barrière à cinq lisses, en deux vantaux, fermée.
     Côté ville, au bord de la route, la croix de Saint-André du chemin de fer : RAILROAD CROSSING. */
  const tex = K.peinture(512, 128, (g, l, h) => {
    g.fillStyle = "#ece6d6";
    g.fillRect(0, 0, l, h);
    g.strokeStyle = K.ENCRE;
    g.lineWidth = 6;
    for (const y0 of [0, h / 2]) g.strokeRect(3, y0 + 3, l - 6, h / 2 - 6);
    g.fillStyle = "#1c1410";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `700 ${Math.round(h * 0.34)}px ${K.POLICE}`;
    g.fillText("RAILROAD", l / 2, h * 0.26);
    g.fillText("CROSSING", l / 2, h * 0.76);
  });
  const peint = K.toon("#ffffff", { map: tex, garde: 1, pied: 0 });
  for (const b of B.barrieres) {
    if (Math.abs(b.x) > 1460 || Math.abs(b.z) > 1460) continue;
    const { ux, uz, gonds } = b, demi = b.l / 2;
    for (const g of gonds) {
      boite(0.26, 1.75, 0.26, m.clair).position.set(g.x, g.y + 0.875, g.z);
      boite(0.32, 0.08, 0.32, m.clair).position.set(g.x, g.y + 1.79, g.z);
    }
    // Chaque vantail, de son gond au milieu de la route : un montant à chaque bout, cinq lisses, une écharpe en biais. Les deux se touchent, fermés.
    const yM = Math.min(gonds[0].y, gonds[1].y);
    for (const g of gonds) {
      const k1 = 0.17 / demi, k2 = 0.015;
      const ax = g.x + (b.x - g.x) * k1, az = g.z + (b.z - g.z) * k1, cx = b.x + (g.x - b.x) * k2, cz = b.z + (g.z - b.z) * k2;
      for (const [x, z] of [[ax, az], [cx, cz]]) boite(0.12, 1.3, 0.08, lisse, groupe, m.encre).position.set(x, yM + 0.77, z);
      for (let k = 0; k < 5; k += 1) poutre([ax, yM + 0.25 + k * 0.25, az], [cx, yM + 0.25 + k * 0.25, cz], 0.1, 0.045, lisse);
      poutre([ax, yM + 0.3, az], [cx, yM + 1.2, cz], 0.1, 0.05, lisse);
    }
    // La croix, côté ville, au bord de la route.
    const g = gonds[0], cx = g.x - ux * 0.9 + b.nx * 1.4, cz = g.z - uz * 0.9 + b.nz * 1.4, cy = sol(cx, cz);
    boite(0.16, 3.3, 0.16, m.clair).position.set(cx, cy + 1.65, cz);
    const support = new THREE.Group();
    support.position.set(cx + b.nx * 0.11, cy + 2.75, cz + b.nz * 0.11);
    support.rotation.y = Math.atan2(b.nx, b.nz);
    groupe.add(support);
    // Deux planches croisées, l'une sur l'autre ; RAILROAD sur l'une, CROSSING sur l'autre (le haut et le bas de la même peinture), des deux côtés.
    [[0.62, 0], [-0.62, 1]].forEach(([angle, k]) => {
      const z0 = k * 0.06;
      const planche = boite(1.58, 0.28, 0.05, m.clair, support, m.encre);
      planche.position.z = z0;
      planche.rotation.z = angle;
      planche.userData.peint = true;
      for (const face of [1, -1]) {
        const geo = new THREE.PlaneGeometry(1.52, 0.24);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i += 1) uv.setY(i, uv.getY(i) * 0.5 + (k ? 0 : 0.5));
        const p = new THREE.Mesh(geo, peint);
        p.position.z = z0 + face * 0.032;
        p.rotation.set(0, face < 0 ? Math.PI : 0, face < 0 ? -angle : angle);
        p.userData.peint = true;
        support.add(p);
      }
    });
  }
}

function equipements() {
  const groupe = new THREE.Group();
  groupe.name = "equipements";
  const A = atelier(groupe, { texture: "planches", mur: "#6a4331", clair: "#8f6236", plancher: "#9a7043", sombre: "#54392a", toit: "#5e4a3e", base: "#6d4a30", bois: "#6f5234", rampe: "#8f6236" });
  const { m, boite, entre, poutre } = A;
  const fer = A.uni("#3f3f44");
  const pierre = A.uni("#8f8378");

  // Une échelle entre deux hauteurs.
  const echelle = (x, z, y0, y1, dx, dz) => {
    const nx = -dz, nz = dx;
    for (const s of [-1, 1]) boite(0.07, y1 - y0, 0.07, m.clair).position.set(x + nx * 0.22 * s, (y0 + y1) / 2, z + nz * 0.22 * s);
    for (let y = y0 + 0.3; y < y1; y += 0.38) entre([x + nx * -0.25, z + nz * -0.25], [x + nx * 0.25, z + nz * 0.25], y, 0.05, 0.05, m.clair, groupe, m.encre, 0.006);
  };

  // Un réservoir : ses jambes, ses croix, sa cuve de douves et ses cercles, son chapeau.
  const reservoir = ({ x: px, y: py, r: rp, pied }, hPied, hCuve, cuveC, bec) => {
    const [x, z] = M(px, py);
    const r = rp * S;
    const j = r * 0.7;
    const coins = [[-j, -j], [j, -j], [j, j], [-j, j]];
    const haut = pied + hPied;
    for (const [dx, dz] of coins) {
      poutre([x + dx * 1.25, pied, z + dz * 1.25], [x + dx, haut, z + dz], 0.46, 0.46, m.clair);
      boite(0.55, 0.28, 0.55, pierre).position.set(x + dx * 1.25, pied + 0.14, z + dz * 1.25);
    }
    for (let k = 0; k < 4; k += 1) {
      const [ax, az] = coins[k], [bx, bz] = coins[(k + 1) % 4];
      const f = (d, t) => d * (1.25 - 0.25 * t);
      for (const [t0, t1] of [[0.05, 0.5], [0.5, 0.95]]) {
        const y0 = pied + hPied * t0, y1 = pied + hPied * t1;
        poutre([x + f(ax, t0), y0, z + f(az, t0)], [x + f(bx, t1), y1, z + f(bz, t1)], 0.28, 0.14, m.clair);
        poutre([x + f(bx, t0), y0, z + f(bz, t0)], [x + f(ax, t1), y1, z + f(az, t1)], 0.28, 0.14, m.clair);
        poutre([x + f(ax, t1), y1, z + f(az, t1)], [x + f(bx, t1), y1, z + f(bz, t1)], 0.3, 0.18, m.clair);
      }
    }
    // Le plancher sous la cuve, la cuve, les cercles.
    const plancher = new THREE.Mesh(new THREE.BoxGeometry(j * 2 + 1.5, 0.32, j * 2 + 1.5), m.plancher);
    plancher.position.set(x, haut + 0.02, z);
    for (const s of [-1, 1]) {
      entre([x - j - 0.75, z + s * (j + 0.75)], [x + j + 0.75, z + s * (j + 0.75)], haut - 0.42, 0.28, 0.2, m.clair);
      entre([x + s * (j + 0.75), z - j - 0.75], [x + s * (j + 0.75), z + j + 0.75], haut - 0.42, 0.28, 0.2, m.clair);
    }
    plancher.castShadow = true;
    K.encrer(plancher, m.encre, 0.02);
    groupe.add(plancher);
    const geo = new THREE.CylinderGeometry(r, r * 1.03, hCuve, 20, 1, true);
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r, uv.getY(i) * hCuve);
    const cuve = new THREE.Mesh(geo, A.bois(cuveC, { debout: true, nb: 14 }));
    cuve.position.set(x, haut + 0.14 + hCuve / 2, z);
    cuve.castShadow = true;
    groupe.add(cuve);
    for (let k = 0; k < 4; k += 1) {
      const cercle = new THREE.Mesh(new THREE.TorusGeometry(r + 0.03, 0.035, 5, 28), fer);
      cercle.rotation.x = Math.PI / 2;
      cercle.position.set(x, haut + 0.4 + (k * (hCuve - 0.5)) / 3, z);
      groupe.add(cercle);
    }
    const chapeau = new THREE.Mesh(new THREE.ConeGeometry(r * 1.14, r * 0.55, 20), m.toit);
    chapeau.position.set(x, haut + 0.14 + hCuve + (r * 0.55) / 2, z);
    chapeau.castShadow = true;
    K.encrer(chapeau, m.encre, 0.03);
    groupe.add(chapeau);
    const boule = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), fer);
    boule.position.set(x, haut + 0.14 + hCuve + r * 0.55 + 0.04, z);
    groupe.add(boule);
    // La coursive et sa balustrade, et l'échelle pour y monter. Il y a de quoi voir toute la ville.
    if (bec) {
      const C = P.COURSIVE, d = C.demi;
      const pl = new THREE.Mesh(new THREE.BoxGeometry(d * 2, 0.14, d * 2), m.plancher);
      pl.position.set(x, C.y - 0.07, z);
      pl.castShadow = true;
      groupe.add(pl);
      for (const [dx, dz] of [[-d, -d], [d, -d], [d, d], [-d, d], [0, -d], [-d, 0], [0, d], [d, -0.42], [d, 0.42]]) {
        boite(0.09, 1.05, 0.09, m.clair).position.set(x + dx, C.y + 0.52, z + dz);
        if (Math.abs(dx) + Math.abs(dz) >= d * 2 - 0.5) poutre([x + dx, C.y - 0.9, z + dz], [x + dx * 0.72, C.y - 0.1, z + dz * 0.72], 0.12, 0.12, m.clair);
      }
      const liss = (a, b) => { for (const y of [0.52, 1.02]) entre(a, b, C.y + y, 0.06, 0.07, m.clair); };
      liss([x - d, z - d], [x + d, z - d]);
      liss([x - d, z + d], [x + d, z + d]);
      liss([x - d, z - d], [x - d, z + d]);
      liss([x + d, z - d], [x + d, z - 0.42]);
      liss([x + d, z + 0.42], [x + d, z + d]);
      echelle(x + d + 0.24, z, 0, C.y + 0.95, 1, 0);
      // Deux contrefiches qui tiennent l'échelle.
      for (const y of [1.6, 3.6]) poutre([x + d + 0.24, y, z], [x + j, y + 0.3, z], 0.07, 0.07, m.clair);
    }
    if (bec) {
      // Le bec verseur vers la voie.
      poutre([x - r, haut + hCuve * 0.35, z], [x - r - 2.5, haut - 0.3, z], 0.26, 0.26, m.clair);
      boite(0.3, 0.6, 0.3, fer).position.set(x - r - 2.5, haut - 0.6, z);
      entre([x - r, z + 0.3], [x - r - 2.2, z + 0.3], haut + hCuve * 0.6, 0.05, 0.05, fer, groupe, null);
      /* L'avis de recherche du 2D (la gare du Kafmonde le pend à ce bec) : ici cloué à hauteur d'yeux sur la jambe du coin qui regarde la ville,
         sur sa face est. Il suit la jambe : sa place se calcule d'après elle, et il penche avec elle.
         Il est grand (70 cm de large, son panneau déborde de la jambe) : à 46 cm, comme sur un mur, il se perdait sur une si grosse charpente. */
      const yA = 1.8, t = yA / hPied, f = j * (1.25 - 0.25 * t), penche = Math.atan2(0.25 * j, hPied);
      const support = new THREE.Group(), jambe = new THREE.Group();
      support.position.set(x + f + 0.235, pied + yA, z + f);
      support.rotation.y = Math.PI / 2;
      jambe.rotation.set(-penche, 0, -penche);
      support.add(jambe);
      groupe.add(support);
      afficheClouee(jambe, { quoi: "kp", x: 0, y: 0, z: 0, l: 0.7, penche: 0.015 });
    }
  };
  reservoir(P.CHATEAU, 4.6, 3.9, "#a36f3a", true);
  reservoir(P.CITERNE, 3.4, 2.6, "#8a6240", false);

  // Une barrière de poteaux et de deux lisses.
  const barriere = (pts, h = 1.15, pas = 2.6) => {
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1], b = pts[i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const n = Math.max(1, Math.round(L / pas));
      for (let k = 0; k <= n; k += 1) {
        const t = k / n;
        const p = boite(0.15, h + 0.1, 0.15, m.clair, groupe, m.encre, 0.01);
        p.position.set(a[0] + (b[0] - a[0]) * t, (h + 0.1) / 2, a[1] + (b[1] - a[1]) * t);
        p.rotation.y = k * 0.6;
      }
      for (const y of [h * 0.48, h * 0.86]) entre(a, b, y, 0.09, 0.05, m.clair);
    }
  };
  const corral = P.MURETS.find((x) => x.nom === "clôture de la gare");
  barriere(C(corral.points));
  barriere(C(P.MURETS.find((x) => x.nom === "porcherie").points));

  // Le paddock de la grange, et sa barrière laissée ouverte.
  for (const mu of P.MURETS.filter((x) => x.nom === "paddock")) barriere(C(mu.points));
  {
    const [gx, gz] = M(...P.BARRIERE_PADDOCK[0]), [hx, hz] = M(...P.BARRIERE_PADDOCK[1]);
    entre([gx, gz], [hx, hz], 0.52, 0.08, 0.05, m.clair);
    entre([gx, gz], [hx, hz], 0.98, 0.08, 0.05, m.clair);
    entre([gx, gz + 0.1], [hx, hz - 0.1], 0.3, 0.07, 0.05, m.clair);
    boite(0.13, 1.16, 0.13, m.clair).position.set(hx, 0.58, hz);
  }
  // Un abreuvoir dans le paddock, la grange le regarde.
  {
    const [ax, az] = M(236, 34);
    A.abreuvoir(ax, 0, az, 0, { l: 2.3, w: 0.7, h: 0.55, couleur: "#5c3f27" });
  }

  // Le chantier : là où le plan a son grand muret. Une maison neuve monte : ses fondations, sa charpente, ses échafaudages, son bois empilé.
  const pierres = K.briques("#b0a18c");
  const fond = P.MURETS.find((x) => x.nom === "ruine");
  const pts = C(fond.points);
  for (let i = 1; i < pts.length; i += 1) entre(pts[i - 1], pts[i], 0, fond.h, fond.e * S, pierres, groupe, m.encre, 0.015);
  const sol2 = C(P.RUINE);
  A.plancher(sol2, 0, 0.14, 0.78);
  for (let i = 0; i < pts.length; i += 1) {
    const [x, z] = pts[i];
    boite(0.24, 4.2, 0.24, A.bois("#c49a62", { nb: 2 })).position.set(x, fond.h + 2.1, z);
    if (i > 0) {
      entre(pts[i - 1], pts[i], fond.h + 4.1, 0.22, 0.2, A.bois("#c49a62", { nb: 2 }));
      entre(pts[i - 1], pts[i], fond.h + 1, 0.12, 0.1, A.bois("#c49a62", { nb: 2 }));
      const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      for (let k = 1; k < L / 2.2; k += 1) {
        const t = (k * 2.2) / L;
        boite(0.11, 4.1, 0.11, A.bois("#c49a62", { nb: 2 })).position.set(pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, fond.h + 2.05, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t);
      }
    }
  }
  // Une première moitié de chevrons.
  const [cx, cz] = M(960, 570);
  for (const [px, py] of [[930, 497], [982, 547], [1047, 578], [980, 647], [937, 603]]) {
    const [x, z] = M(px, py);
    poutre([x, fond.h + 4.2, z], [cx, fond.h + 7, cz], 0.17, 0.1, A.bois("#c49a62", { nb: 2 }));
  }
  // L'échafaudage sur le côté.
  const [ex, ez] = M(925, 480);
  for (const [dx, dz] of [[0, 0], [2.4, 2.2], [-1.2, 1.3], [1.2, 3.5]]) boite(0.13, 5.2, 0.13, m.clair).position.set(ex + dx, 2.6, ez + dz);
  entre([ex - 1.2, ez + 1.3], [ex + 1.2, ez + 3.5], 2.7, 0.08, 0.76, m.plancher);
  entre([ex, ez], [ex + 2.4, ez + 2.2], 2.7, 0.08, 0.76, m.plancher);
  echelle(ex - 1.6, ez + 1.9, 0, 3.4, 0.7, 0.7);
  // Le bois empilé.
  const [lx, lz] = M(900, 470);
  const clair = A.bois("#c49a62", { nb: 2 });
  for (let e = 0; e < 4; e += 1) for (let k = 0; k < 4 - e; k += 1) {
    const b = boite(3.6, 0.13, 0.26, clair, groupe, m.encre, 0.008);
    b.position.set(lx, 0.09 + e * 0.14, lz + k * 0.3 + e * 0.15);
    b.rotation.y = 0.05 * ((k * 3) % 3 - 1);
  }

  // La potence, sur sa petite estrade à l'écart, avec ses marches.
  const hp = P.POTENCE.h;
  A.plancher(C(P.POTENCE.poly), hp - 0.14, hp);
  const pc = C(P.POTENCE.poly);
  for (const [x, z] of pc) boite(0.26, hp, 0.26, m.clair).position.set(x, hp / 2, z);
  for (let i = 0; i < 4; i += 1) {
    const a = pc[i], b = pc[(i + 1) % 4];
    entre(a, b, 0.1, hp - 0.2, 0.06, A.bois("#6a4331", { debout: true, nb: 9 }));
    entre(a, b, hp, 0.1, 0.1, m.clair);
    if (i !== 2) A.garde(a, b, hp, { h: 0.95, style: "plat", pas: 1.2 });
  }
  escalierPotence(A, hp, groupe);
  const [px, pz] = M(915, 199);
  for (const a of [-1.8, 1.8]) boite(0.26, 3.6, 0.26, m.clair).position.set(px + a, hp + 1.8, pz);
  boite(4.4, 0.26, 0.26, m.clair).position.set(px, hp + 3.6, pz);
  for (const s of [-1, 1]) poutre([px + s * 1.8, hp + 2.8, pz], [px + s * 0.95, hp + 3.55, pz], 0.14, 0.1, m.clair);
  // Une planche peinte : la justice du Kafmonde ne pend personne, elle amuse.
  A.panneau([px - 0.9, pz], [px + 0.9, pz], hp + 2.8, hp + 3.42, "JUSTICE", { fond: "#e4d6b4", taille: 0.62 });

  // Les estrades du fond de la rue du sud : un quai de chargement, avec ses caisses.
  for (const e of P.ESTRADES) {
    A.plancher(C(e.poly), 0, e.h, 0);
    for (const [x, z] of C(e.poly)) boite(0.3, e.h + 0.02, 0.3, pierre).position.set(x, e.h / 2, z);
    const [cx2, cz2] = M(e.poly[0][0] + 12, e.poly[0][1] + 15);
    A.caisse(cx2, e.h, cz2, 0.9, 0.2);
    A.caisse(cx2 + 1.1, e.h, cz2 + 0.3, 0.7, 0.5);
    if (e.h > 0.5) A.tonneau(cx2 + 2.2, e.h, cz2 - 0.3);
  }
  // La plateforme du docteur, et son chargement.
  A.plancher(C(P.PLATEFORME.poly), 0.02, P.PLATEFORME.h, 0);
  for (const [x, z] of C(P.PLATEFORME.poly)) boite(0.34, 0.34, 0.34, pierre).position.set(x, 0.17, z);
  for (const [px2, py2, s, a] of [[165, 560, 1, 0.1], [156, 562, 0.8, 0.4], [168, 572, 0.9, 0.2]]) A.caisse(M(px2, py2)[0], P.PLATEFORME.h, M(px2, py2)[1], s, a);

  // Les chariots : chacun a son métier.
  const SORTES = [{ charge: "foin", couleur: "#6f8a62", roue: "#b0432e" }, { bache: true, charge: "", couleur: "#7c6a4c", roue: "#7c5430" }, { charge: "bazar", couleur: "#6b7f8c", roue: "#b8862f" }];
  P.CHARIOTS.forEach((c, i) => {
    const g = chariot(SORTES[i % SORTES.length]);
    const [x, z] = M(c.x, c.y);
    g.position.set(x, R.hauteur(x, z), z);
    g.rotation.y = -c.a;
    groupe.add(g);
  });

  // Les barres d'attache, et un abreuvoir à côté de chacune.
  for (const b of P.BARRES) {
    const [a, c] = C(b.points);
    for (const p of [a, c]) A.boite(0.16, 1.1, 0.16, m.clair).position.set(p[0], 0.55, p[1]);
    entre(a, c, 0.98, 0.11, 0.1, m.clair);
    if (b.auge === false) continue;
    const ux = c[0] - a[0], uz = c[1] - a[1], L = Math.hypot(ux, uz);
    const [tx, tz] = [c[0] + (ux / L) * 1.3, c[1] + (uz / L) * 1.3];
    A.abreuvoir(tx, 0, tz, -Math.atan2(uz, ux), { l: 1.5, w: 0.6, h: 0.5, couleur: "#5c3f27" });
  }

  // Les poteaux du télégraphe de la grande rue, et ceux qui suivent la voie, reliés par leurs fils.
  const fils = [];
  const poteauTelegraphe = (x, z, a) => {
    const g = new THREE.Group();
    // Le pied sur le vrai sol, un peu enfoncé : la grille de hauteur() lisse les talus de la voie, et le poteau flottait au-dessus.
    const y0 = Math.min(R.hauteur(x, z), R.solSous(x, z, 0.15)) - 0.05;
    g.position.set(x, y0, z);
    g.rotation.y = a;
    groupe.add(g);
    const h = P.HAUT_POTEAU;
    const f = new THREE.Mesh(POTEAU_GEO, m.clair);
    f.position.y = h / 2;
    f.castShadow = true;
    K.encrer(f, m.encre, 0.018);
    g.add(f);
    for (const [y, l] of [[h - 0.5, 2.1], [h - 1.1, 1.6]]) {
      boite(l, 0.14, 0.14, m.clair, g, m.encre, 0.01).position.y = y;
      for (const s of [-1, 1]) {
        poutre([0, y - 0.65, 0], [s * l * 0.33, y - 0.05, 0], 0.05, 0.05, fer, g, null);
        for (const d of [0.47, 0.9]) {
          if (d * l / 2 < 0.2) continue;
          const iso = new THREE.Mesh(ISOLATEUR, A.uni("#6fa39a"));
          iso.position.set((s * d * l) / 2, y + 0.14, 0);
          g.add(iso);
        }
      }
    }
    const o2 = (dx, y) => new THREE.Vector3(x + Math.cos(a) * dx, y0 + y, z - Math.sin(a) * dx);
    return [-0.94, 0.94].map((d) => o2(d, h - 0.3)).concat([-0.72, 0.72].map((d) => o2(d, h - 0.9)));
  };
  const relie = (ancres) => {
    for (let i = 1; i < ancres.length; i += 1) {
      for (let k = 0; k < ancres[i].length; k += 1) {
        const a = ancres[i - 1][k], b = ancres[i][k];
        const n = 8, L = a.distanceTo(b);
        for (let s = 0; s < n; s += 1) {
          const pt = (t) => new THREE.Vector3().lerpVectors(a, b, t).setY(a.y + (b.y - a.y) * t - (1 - (2 * t - 1) ** 2) * L * 0.018);
          fils.push(pt(s / n), pt((s + 1) / n));
        }
      }
    }
  };
  // Dans la grande rue : du haut de chaque rangée vers l'autre, dans l'ordre où elles vont.
  const rue = P.POTEAUX.map((p) => {
    const [x, z] = M(p.x, p.y);
    return poteauTelegraphe(x, z, 0);
  });
  relie(rue);
  // Le long de la voie.
  const courbe = courbeDeLaVoie();
  const lignes = [];
  const n = Math.round(courbe.getLength() / 42);
  for (let i = 1; i < n; i += 1) {
    const u = i / n;
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    const x = p.x - v.z * 5.5, z = p.z + v.x * 5.5;
    lignes.push(poteauTelegraphe(x, z, Math.atan2(v.x, v.z) + Math.PI / 2));
  }
  let tronçon = [];
  for (const a of lignes) {
    if (a) tronçon.push(a);
    else { relie(tronçon); tronçon = []; }
  }
  relie(tronçon);
  // La clôture de la voie : ses fils de fer vont avec ceux du télégraphe.
  clotureDeLaVoie(A, groupe, fils);
  const lignesFils = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(fils), new THREE.LineBasicMaterial({ color: "#2b1d16", transparent: true, opacity: 0.6 }));
  lignesFils.userData.vivant = true;

  K.fusionner(groupe);
  groupe.add(lignesFils);
  return groupe;
}
const POTEAU_GEO = new THREE.CylinderGeometry(0.1, 0.13, P.HAUT_POTEAU, 7);
{
  const uv = POTEAU_GEO.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 0.7, uv.getY(i) * P.HAUT_POTEAU);
}
const ISOLATEUR = new THREE.CylinderGeometry(0.035, 0.05, 0.12, 6);

export async function decor(scene, qualite, etape = () => null) {
  // Chaque morceau attend son tour (etapes.js) : ouverte dans le Kafmonde, la page ne fabrique que dans ses moments sombres.
  await etape("voie");
  const courbe = courbeDeLaVoie();
  await etape("terrain");
  const sol = terrain(qualite);
  await etape("rails");
  scene.add(sol, K.fusionner(voie(courbe)), equipements());
  await etape("tunnel");
  const leTunnel = tunnel(courbe);
  if (leTunnel) scene.add(leTunnel);
  await etape("viaducs");
  const lesViaducs = viaducs(courbe);
  if (lesViaducs) scene.add(lesViaducs);
  const libre = P.libreDe();
  await etape("bazar");
  scene.add(bazar());
  await etape("flore");
  const plantes = flore(libre, qualite);
  await etape("pierres");
  const cailloux = pierres(libre, qualite);
  scene.add(plantes.inst, cailloux);
  const majFlore = plantes.maj;
  plantes.maj = (t, corps) => { majFlore(t, corps); if (corps) cailloux.userData.maj(corps); };
  await etape("environs");
  const loin = environs();
  await etape("eau");
  scene.add(loin.groupe, eau());
  return { courbe, rotor: loin.rotor, plantes, sol, occultants: loin.occultants, tunnel: leTunnel };
}
