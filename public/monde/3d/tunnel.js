/* Armadillo en 3D — le tunnel de l'éperon et ce qu'on voit en en sortant : le boyau percé dans la roche, ses cadres de bois, ses deux bouches
   taillées dans la paroi, la falaise en vrai relief autour de la sortie, et les culées de pierre du viaduc.
   Comme dans l'intro de RDR1 (et comme la Toltec Tunnel du Denver & Rio Grande, vers 1880) : la voie sort d'un trou brut dans une paroi à pic,
   boisé à l'entrée par de gros cadres, et passe aussitôt sur un pont de chevalets accroché au pied de la falaise.
   Le relief peint (terrain.js) ne sait faire qu'une hauteur par point : une paroi à pic y devient un plan étiré. Ici, autour de la sortie, la paroi
   est faite de vraies couches de roche, les mêmes que celles du relief peint, posées les unes sur les autres : les bancs durs avancent, les tendres
   rentrent, des diaclases verticales découpent le tout en colonnes. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import * as R from "./relief.js";
import { Fabrique } from "./fabrique.js";
import { bandesDeStrates } from "./terrain.js";

const lisse = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mel = (a, b, t) => a + (b - a) * t;
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const sol = (x, z) => R.hauteurPourMaillage(x, z);
const bruit1 = (x) => { const i = Math.floor(x), f = x - i, h = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; return mel(h(i), h(i + 1), f * f * (3 - 2 * f)); };

/* Le gabarit, en mètres au-dessus de l'axe de la voie (le point de sa courbe ; les rails sont 0,25 m plus haut). La rame fait 3,1 m de large
   et 4,9 m de haut au-dessus de ce point (train.js) : le rocher laisse 1,5 m de chaque côté, la voûte 2,7 m au-dessus des toits. */
export const GABARIT = { mur: 3.1, naissance: 4.7, cle: 7.6 };
const G = GABARIT;
// La demi-largeur du trou à la hauteur y : les piédroits, puis la voûte en anse de panier.
const demiLarge = (y, marge = 0) => {
  const m = G.mur + marge, h = G.cle - G.naissance + marge;
  if (y <= G.naissance) return m;
  const k = (y - G.naissance) / h;
  return k >= 1 ? 0 : m * Math.sqrt(1 - k * k);
};

// Un repère sur la voie : le point, la direction (vers la ville), la gauche.
function repereDe(courbe) {
  const L = courbe.getLength();
  return (d) => {
    const u = Math.max(0, Math.min(1, d / L));
    const p = courbe.getPointAt(u), v = courbe.getTangentAt(u);
    const h = Math.hypot(v.x, v.z) || 1;
    return { p, tx: v.x / h, tz: v.z / h, nx: v.z / h, nz: -v.x / h };
  };
}
function distanceSur(courbe, [x, z]) {
  const L = courbe.getLength();
  let m = 1e9, u = 0;
  for (let i = 0; i <= 6000; i += 1) { const p = courbe.getPointAt(i / 6000), e = (p.x - x) ** 2 + (p.z - z) ** 2; if (e < m) { m = e; u = i / 6000; } }
  return u * L;
}

// ---------------------------------------------------------------------------------------- la paroi taillée
/* Une paroi de couches, le long d'une suite de stations (une ligne de pied, à peu près droite) : à chaque station, le point de la ligne,
   la direction du dehors, le bas et le haut de la roche. Chaque couche est une tranche pleine : un front, un dessus, un dessous, des bouts ;
   on ne voit jamais son dos, enfoui dans le relief. trou(y) : la demi-largeur d'une ouverture autour de s = 0 (la bouche du tunnel). */
const STRATES = [];
function strateEn(y) {
  if (!STRATES.length) STRATES.push(...bandesDeStrates());
  for (const b of STRATES) if (y >= b.y0 && y < b.y1) return b;
  return STRATES[0];
}
function paroi(stations, o = {}) {
  const { trou = null, graine = 7, prof = 4.5, profHaut = 10, coupes = [] } = o;
  const r = hasard(graine);
  const n = stations.length;
  const s0 = stations[0].s, s1 = stations[n - 1].s, pas = (s1 - s0) / (n - 1);
  // Une station n'importe où : on mêle les deux voisines.
  const en = (s) => {
    const f = Math.max(0, Math.min(n - 1, (s - s0) / pas)), i = Math.min(n - 2, Math.floor(f)), t = f - i, a = stations[i], b = stations[i + 1];
    return { x: mel(a.x, b.x, t), z: mel(a.z, b.z, t), ox: mel(a.ox, b.ox, t), oz: mel(a.oz, b.oz, t), bas: mel(a.bas, b.bas, t), haut: mel(a.haut, b.haut, t), recul: mel(a.recul, b.recul, t) };
  };
  // Les diaclases : des colonnes de 2 à 6 m, chacune plus ou moins avancée ; d'une colonne à l'autre, un ressaut net.
  const cols = [];
  for (let s = s0 - 1; s < s1 + 6; ) { const l = 2 + r() * 4; cols.push({ a: s, b: s + l, v: (r() - 0.5) * 1.3, t: 0.93 + r() * 0.12 }); s += l; }
  const colonne = (s) => {
    let i = 0;
    while (i < cols.length - 1 && cols[i].b < s) i += 1;
    const c = cols[i], d = cols[Math.min(cols.length - 1, i + 1)];
    return { v: mel(c.v, d.v, lisse(c.b - 0.35, c.b + 0.35, s)), t: c.t };
  };
  const hwMax = trou ? trou(-10) : 0;
  // Où avance le front d'une couche : les bancs durs devant, les tendres derrière, la colonne, un frémissement propre à la couche.
  const avance = (s, k, dur, st, y) => {
    let e = 0.3 + 1.5 * dur + colonne(s).v + (bruit1(s * 0.45 + k * 7.3) - 0.5) * 0.5;
    // Le pied : les premiers mètres avancent en socle, par-dessus l'éboulis du relief.
    e += 1.8 * (1 - lisse(st.bas + 2.5, st.bas + 7, y)) * (trou ? lisse(hwMax + 0.6, hwMax + 3.2, Math.abs(s)) : 1);
    // Autour de la bouche, la roche a été dressée : un front net, tout près de la voûte.
    if (trou) e = mel(0.9, e, lisse(hwMax + 0.6, hwMax + 3.2, Math.abs(s)));
    return mel(Math.max(0.25, e), -2.6, st.recul);
  };
  // Les tranches : les couches de la roche, plus des coupes à la demande (la voûte), entre le plus bas et le plus haut.
  let yMin = Infinity, yMax = -Infinity;
  for (const st of stations) if (st.haut > st.bas) { yMin = Math.min(yMin, st.bas); yMax = Math.max(yMax, st.haut); }
  if (!(yMax > yMin)) return null;
  const niveaux = new Set([yMin, yMax]);
  if (!STRATES.length) STRATES.push(...bandesDeStrates());
  for (const b of STRATES) for (const y of [b.y0, b.y1]) if (y > yMin && y < yMax) niveaux.add(y);
  for (const y of coupes) if (y > yMin && y < yMax) niveaux.add(y);
  // Une couche tendre trop épaisse se lit mieux en deux bancs.
  const liste = [...niveaux].sort((a, b) => a - b);
  for (let i = 1; i < liste.length; i += 1) if (liste[i] - liste[i - 1] > 7) niveaux.add((liste[i] + liste[i - 1]) / 2);
  const ys = [...niveaux].sort((a, b) => a - b).filter((y, i, t) => i === 0 || y - t[i - 1] > 0.12);

  const pos = [], nor = [], col = [];
  const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3();
  const quad = (a, b, c, d, voulu, couleur) => {
    vA.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    vB.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    vN.crossVectors(vA, vB);
    if (vN.lengthSq() < 1e-6) { vA.set(c[0] - b[0], c[1] - b[1], c[2] - b[2]); vB.set(d[0] - b[0], d[1] - b[1], d[2] - b[2]); vN.crossVectors(vB, vA).negate(); }
    if (vN.lengthSq() < 1e-6) return;
    vN.normalize();
    let pts = [a, b, c, d];
    if (vN.x * voulu[0] + vN.y * voulu[1] + vN.z * voulu[2] < 0) { vN.negate(); pts = [a, d, c, b]; }
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) for (const q of [pts[i], pts[j], pts[k]]) { pos.push(q[0], q[1], q[2]); nor.push(vN.x, vN.y, vN.z); col.push(couleur.r, couleur.g, couleur.b); }
  };
  const cF = new THREE.Color(), cH = new THREE.Color(), cB = new THREE.Color(), cC = new THREE.Color();
  const DESSUS = new THREE.Color("#c99a6c");
  for (let k = 0; k < ys.length - 1; k += 1) {
    const y0 = ys[k], y1 = ys[k + 1], b = strateEn((y0 + y1) / 2);
    // Les morceaux de la tranche : un seul, ou deux de part et d'autre de la bouche.
    const hb = trou ? trou(y0) : 0, ht = trou ? trou(y1) : 0;
    const morceaux = trou && hb > 0.01 ? [-1, 1] : [0];
    for (const cote of morceaux) {
      // Les stations du morceau : le bas et le haut serrés contre le bord de l'ouverture.
      const pts = [];
      for (const st of stations) {
        if (cote === -1 && st.s >= -ht) continue;
        if (cote === 1 && st.s <= ht) continue;
        pts.push({ sb: cote === -1 ? Math.min(st.s, -hb) : cote === 1 ? Math.max(st.s, hb) : st.s, sh: cote === -1 ? Math.min(st.s, -ht) : cote === 1 ? Math.max(st.s, ht) : st.s });
      }
      if (cote === -1) pts.push({ sb: -hb, sh: -ht });
      if (cote === 1) pts.unshift({ sb: hb, sh: ht });
      // Chaque station donne quatre coins : devant en bas, devant en haut, derrière en bas, derrière en haut.
      const coins = pts.map(({ sb, sh }) => {
        const A = en(sb), B = en(sh);
        const ya = Math.max(y0, A.bas), yb = Math.min(y1, B.haut);
        if (!(yb > ya + 0.05) || A.haut <= A.bas) return null;
        const ea = avance(sb, k, b.dur, A, y0), eb = avance(sh, k, b.dur, B, y0);
        const pa = B.haut - yb < 0.01 ? profHaut : prof;
        return {
          fb: [A.x + A.ox * ea, ya, A.z + A.oz * ea], fh: [B.x + B.ox * eb, yb, B.z + B.oz * eb],
          db: [A.x - A.ox * prof, ya, A.z - A.oz * prof], dh: [B.x - B.ox * pa, yb, B.z - B.oz * pa],
          o: [B.ox, 0, B.oz], s: sh, dessus: B.haut - yb < 0.01,
        };
      });
      for (let i = 0; i < coins.length; i += 1) {
        const c = coins[i], p = coins[i - 1], q = coins[i + 1];
        if (!c) continue;
        const t = colonne(c.s).t;
        cF.copy(b.c).multiplyScalar(t);
        cH.copy(c.dessus ? DESSUS : b.c).multiplyScalar(c.dessus ? 0.95 + (t - 1) * 0.5 : t * 1.08);
        cB.copy(b.c).multiplyScalar(t * 0.82);
        cC.copy(b.c).multiplyScalar(t * 0.9);
        const tg = q ? [q.fh[0] - c.fh[0], 0, q.fh[2] - c.fh[2]] : p ? [c.fh[0] - p.fh[0], 0, c.fh[2] - p.fh[2]] : [1, 0, 0];
        // Les bouts : là où la tranche s'arrête (le bord de la bouche, la fin de la paroi, un trou dans le relief).
        if (!p) quad(c.fb, c.fh, c.dh, c.db, [-tg[0], 0, -tg[2]], cC);
        if (!q) { quad(c.fb, c.fh, c.dh, c.db, tg, cC); continue; }
        quad(c.fb, q.fb, q.fh, c.fh, c.o, cF);
        quad(c.fh, q.fh, q.dh, c.dh, [0, 1, 0], cH);
        quad(c.fb, q.fb, q.db, c.db, [0, -1, 0], cB);
      }
    }
  }
  if (!pos.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, matiereRoche());
  m.castShadow = true;
  m.receiveShadow = true;
  m.name = "paroi";
  return m;
}
let roche = null;
const matiereRoche = () => (roche ??= K.toon("#ffffff", { vertexColors: true, rugueux: 0.86, encreOk: 0.75 }));

/* La paroi d'une bouche : une ligne droite en travers de la voie, à la bouche. On cherche, pour chaque pas de côté, où se dresse la roche du relief,
   et l'on pose la paroi taillée juste devant ; autour du trou, la roche dressée avance jusqu'au cadre. sens : 1 à la sortie (vers la ville), -1 à l'entrée. */
function paroiDeBouche(rep, dFace, sens, o) {
  const { p, tx, tz, nx, nz } = rep(dFace);
  const ox = tx * sens, oz = tz * sens, yV = p.y;
  const at = (s, e) => [p.x + nx * s + ox * e, p.z + nz * s + oz * e];
  const st = [];
  for (let s = o.sMin; s <= o.sMax + 1e-6; s += 0.5) {
    let e0 = null;
    for (let e = 3; e >= -24; e -= 0.5) { const [x, z] = at(s, e); if (sol(x, z) > yV + 9) { e0 = e + 0.25; break; } }
    st.push({ s, e0 });
  }
  // On lisse la ligne de pied ; autour de la bouche, elle vient au ras de la face (e = 0).
  const hw = demiLarge(0, 0.3);
  const lis = st.map((a, i) => {
    let m = 0, c = 0;
    for (let j = i - 6; j <= i + 6; j += 1) if (st[j]?.e0 !== null && st[j]?.e0 !== undefined) { m += st[j].e0; c += 1; }
    return c ? m / c : null;
  });
  const stations = st.map(({ s }, i) => {
    let e0 = lis[i] ?? -4;
    e0 = mel(0, Math.min(e0, 2), lisse(hw + 20, hw + 27, Math.abs(s)));
    const [x, z] = at(s, e0);
    // Le bas : le pied de la paroi, ou le sol plus bas devant elle (l'éboulis s'arrête contre la roche taillée).
    let bas = Infinity;
    for (const e of [2.6, 6, 9]) { const [xa, za] = at(s, e0 + e); bas = Math.min(bas, sol(xa, za) - 1.2); }
    // Le haut : le dessus de l'éperon, derrière la paroi ; au-dessus du boyau, on le lit de part et d'autre de la saignée du relief.
    let haut = Infinity;
    for (const sh of Math.abs(s) < 6.5 ? [-6.5, 6.5] : [s]) { const [xd, zd] = at(sh, e0 - 9); haut = Math.min(haut, sol(xd, zd) + 0.25); }
    if (Math.abs(s) < hw + 22) bas = Math.min(bas, yV - 1.2);
    if (lis[i] === null && Math.abs(s) > hw + 2.5) haut = bas - 1;
    const recul = Math.max(lisse(o.sMin + 7, o.sMin, s), lisse(o.sMax - 7, o.sMax, s));
    return { s, x, z, ox, oz, bas, haut, recul };
  });
  const trou = (y) => (y - yV >= G.cle + 0.3 ? 0 : demiLarge(y - yV, 0.3));
  const coupes = [yV + G.naissance, yV + 5.6, yV + 6.4, yV + 7.0, yV + 7.5, yV + G.cle + 0.3];
  return paroi(stations, { trou, graine: o.graine, coupes });
}

/* La falaise du nord, le long de la voie à main droite après la sortie : on cherche, de pas en pas le long de la voie, le pied de la paroi,
   et l'on y pose la même roche taillée. Au-delà de la corniche, la falaise s'éloigne de la voie et le relief peint suffit. */
function falaiseDeLaCorniche(rep, dDebut, dFin) {
  const st = [];
  for (let d = dDebut; d <= dFin; d += 0.7) {
    const { p, nx, nz } = rep(d);
    let lat = null;
    for (let l = 8; l <= 60; l += 0.5) {
      const x = p.x - nx * l, z = p.z - nz * l;
      if (sol(x, z) > p.y + 10 && sol(x - nx * 4, z - nz * 4) > p.y + 10) { lat = l; break; }
    }
    st.push({ d, p, nx, nz, lat });
  }
  const stations = st.map((a, i) => {
    let m = 0, c = 0;
    for (let j = i - 7; j <= i + 7; j += 1) if (st[j] && st[j].lat !== null) { m += st[j].lat; c += 1; }
    const { p, nx, nz } = a, lat = c ? m / c - 0.35 : 30;
    const x = p.x - nx * lat, z = p.z - nz * lat;
    let bas = Infinity;
    for (const e of [2.6, 6, 9]) bas = Math.min(bas, sol(p.x - nx * (lat - e), p.z - nz * (lat - e)) - 1.2);
    let haut = sol(p.x - nx * (lat + 6.5), p.z - nz * (lat + 6.5)) + 0.25;
    if (a.lat === null || haut - bas < 5) haut = bas - 1;
    const recul = Math.max(lisse(dDebut + 6, dDebut, a.d), lisse(dFin - 10, dFin, a.d));
    return { s: a.d - dDebut, x, z, ox: nx, oz: nz, bas, haut, recul };
  });
  return paroi(stations, { graine: 23 });
}

// ---------------------------------------------------------------------------------------- le tunnel
/* Le boyau : des piédroits et une voûte taillés dans la roche, bruts de mine ; des cadres de bois tous les trois mètres ; deux bouches dans
   leur paroi taillée, chacune boisée de deux gros cadres et de leur garnissage de planches. Au-dessus du boyau, le relief laisse une saignée
   (relief.js) : un bouchon de roche la ferme. */
export function tunnel(courbe) {
  const T = R.TUNNEL;
  if (!T) return null;
  const g = new THREE.Group();
  g.name = "tunnel";
  const rep = repereDe(courbe);
  const dA = distanceSur(courbe, T.a), dB = distanceSur(courbe, T.b);
  // Les faces des bouches : quatre mètres sous la roche, au fond de la tranchée que le relief creuse à chaque bout.
  const fA = dA + 4, fB = dB - 4;
  const d0 = fA - 0.9, d1 = fB + 0.9;

  // Le boyau.
  const profil = [[G.mur, -0.7], [G.mur, 1.6], [G.mur, 3.2], [G.mur, G.naissance]];
  for (let k = 1; k < 12; k += 1) { const a = (k / 12) * Math.PI; profil.push([G.mur * Math.cos(a), G.naissance + (G.cle - G.naissance) * Math.sin(a)]); }
  profil.push([-G.mur, G.naissance], [-G.mur, 3.2], [-G.mur, 1.6], [-G.mur, -0.7]);
  const np = profil.length;
  const pos = [], col = [], idx = [];
  const pasT = 1.5, nT = Math.ceil((d1 - d0) / pasT);
  const ROCHE = new THREE.Color("#7c4a34"), NOIR = new THREE.Color("#140e0b"), cc = new THREE.Color();
  for (let i = 0; i <= nT; i += 1) {
    const d = d0 + ((d1 - d0) * i) / nT, { p, nx, nz } = rep(d);
    // La roche brute : chaque point sort un peu de la ligne, sauf au ras des bouches, où le bord reste net contre la paroi.
    const bord = Math.min(d - d0, d1 - d) < 0.1 ? 0.3 : 1;
    for (let k = 0; k < np; k += 1) {
      const [lx, ly] = profil[k];
      const ax = lx, ay = ly > G.naissance ? ly - G.naissance : 0, l = Math.hypot(ax, ay) || 1;
      const h = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453, rugo = (h - Math.floor(h)) * 0.24 * bord * (ly < 0 ? 0 : 1);
      const qx = lx + (ax / l) * rugo, qy = ly + (ay / l) * rugo;
      pos.push(p.x + nx * qx, p.y + qy, p.z + nz * qx);
      // La roche rouge au jour, noircie de suie plus loin : le jour n'entre pas loin.
      cc.copy(ROCHE).lerp(NOIR, lisse(0.5, 9, Math.min(d - d0, d1 - d))).multiplyScalar(0.9 + (h - Math.floor(h)) * 0.2);
      col.push(cc.r, cc.g, cc.b);
    }
    if (i < nT) for (let k = 0; k < np - 1; k += 1) {
      const a = i * np + k, b = a + np;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Les normales regardent vers l'axe du boyau : on le voit du dedans.
  {
    const P = geo.attributes.position, N = geo.attributes.normal;
    for (let i = 0; i <= nT; i += 1) {
      const { p, nx, nz } = rep(d0 + ((d1 - d0) * i) / nT);
      for (let k = 0; k < np; k += 1) {
        const j = i * np + k, lx = (P.getX(j) - p.x) * nx + (P.getZ(j) - p.z) * nz, ly = P.getY(j) - p.y - G.naissance;
        const vx = -nx * lx, vy = ly > 0 ? -ly : 0, vz = -nz * lx;
        if (N.getX(j) * vx + N.getY(j) * vy + N.getZ(j) * vz < 0) N.setXYZ(j, -N.getX(j), -N.getY(j), -N.getZ(j));
      }
    }
  }
  const boyau = new THREE.Mesh(geo, K.toon("#ffffff", { vertexColors: true, rugueux: 0.9, encreOk: 0.3, side: THREE.DoubleSide }));
  boyau.castShadow = true;
  boyau.receiveShadow = true;
  g.add(boyau);

  // Le bouchon : au-dessus de la voûte, la saignée du relief est refermée par la roche, jusqu'au dessus de l'éperon.
  {
    const F = [], C = [], I = [];
    const n = Math.ceil((fB - fA) / 3);
    const DESSUS = new THREE.Color("#b98a5e"), FLANC = new THREE.Color("#8e4a33");
    for (let i = 0; i <= n; i += 1) {
      const d = fA + ((fB - fA) * i) / n, { p, nx, nz } = rep(d);
      let h = Infinity;
      for (const l of [-7.5, -5, 5, 7.5]) h = Math.min(h, sol(p.x + nx * l, p.z + nz * l));
      const haut = Math.max(p.y + G.cle + 0.6, h - 0.35), bas = p.y + G.cle + 0.2;
      for (const [l, y, c] of [[-6.5, bas, FLANC], [-6.5, haut, DESSUS], [6.5, haut, DESSUS], [6.5, bas, FLANC]]) { F.push(p.x + nx * l, y, p.z + nz * l); C.push(c.r, c.g, c.b); }
      if (i < n) for (let k = 0; k < 3; k += 1) { const a = i * 4 + k, b = a + 4; I.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const gb = new THREE.BufferGeometry();
    gb.setAttribute("position", new THREE.Float32BufferAttribute(F, 3));
    gb.setAttribute("color", new THREE.Float32BufferAttribute(C, 3));
    gb.setIndex(I);
    gb.computeVertexNormals();
    const bouchon = new THREE.Mesh(gb, K.toon("#ffffff", { vertexColors: true, rugueux: 0.9, encreOk: 0.3, side: THREE.DoubleSide }));
    bouchon.receiveShadow = true;
    bouchon.name = "bouchon";
    g.add(bouchon);
  }

  // Les cadres, les lanternes, les deux bouches boisées.
  const F = new Fabrique();
  const BOIS = "#4a3626", POUTRE = "#5b4130", FER = "#2a2420";
  // Un cadre : deux poteaux sur leur semelle, une voûte de cinq pièces qui épouse la roche, sans rien en travers du passage.
  const cadre = (d, w, cb, gros = false) => {
    const { p, tx, tz } = rep(d);
    F.dans(p.x, p.y, p.z, 0, Math.atan2(tx, tz), 0);
    const lx = G.mur - 0.14 - w / 2, ry = G.cle - G.naissance - 0.18 - w / 2, y0 = G.naissance - 0.1;
    for (const s of [-1, 1]) {
      F.boite("bois", w, y0 + 0.6, w, { x: s * lx, y: (y0 - 0.6) / 2, c: cb, ch: 0.03, fil: "y" });
      F.boite("bois", w + 0.2, 0.22, w + 0.3, { x: s * lx, y: -0.5, c: cb, ch: 0.02 });
    }
    const arc = [];
    for (let k = 0; k <= 5; k += 1) { const a = (k / 5) * Math.PI; arc.push([lx * Math.cos(a), y0 + ry * Math.sin(a)]); }
    for (let k = 0; k < 5; k += 1) F.poutre("bois", [arc[k][0], arc[k][1], 0], [arc[k + 1][0], arc[k + 1][1], 0], w, w * 1.08, { c: cb });
    if (gros) {
      // Les éclisses de fer aux joints de la voûte, et le gros boulon.
      for (let k = 1; k < 5; k += 1) F.boite("fer", 0.3, 0.3, 0.04, { x: arc[k][0] * 0.98, y: arc[k][1] - 0.02, z: w / 2 + 0.02, c: FER, ch: 0.005, rz: (k / 5) * Math.PI - Math.PI / 2 });
      for (const s of [-1, 1]) F.boite("fer", 0.12, 0.12, 0.06, { x: s * lx, y: 2.2, z: w / 2 + 0.03, c: FER, ch: 0.01 });
    }
    F.sors();
    return arc;
  };
  const lanternes = [];
  for (let d = fA + 2, k = 0; d < fB - 3; d += 3, k += 1) {
    const fond = Math.min(1, Math.min(d - fA, fB - d) / 14), cb = new THREE.Color(BOIS).lerp(new THREE.Color("#120d09"), fond * 0.8).getStyle();
    cadre(d, 0.28, cb);
    /* Les lanternes : une sur trois à gauche (le côté de la ville, celui où l'on regarde en arrivant), une sur trois à droite, décalée ; seulement
       sur ce que la voiture longe à l'arrivée. Plus loin derrière elle, rien : le noir. Leur lumière, main.js l'allume quand le train les longe. */
    const cote = d < dB - 72 ? 0 : k % 3 === 1 ? 1 : k % 3 === 2 ? -1 : 0;
    if (cote) {
      const { p, tx, tz, nx, nz } = rep(d);
      F.dans(p.x, p.y, p.z, 0, Math.atan2(tx, tz), 0);
      const xl = cote * 2.2, xp = cote * (G.mur - 0.3);
      F.boite("fer", 0.42, 0.04, 0.04, { x: (xl + xp) / 2, y: 3.18, c: FER, ch: 0 });
      F.boite("fer", 0.04, 0.12, 0.04, { x: xl, y: 3.1, c: FER, ch: 0 });
      F.boite("fer", 0.24, 0.05, 0.24, { x: xl, y: 3.03, c: FER, ch: 0.01 });
      F.boite("lueur", 0.16, 0.24, 0.16, { x: xl, y: 2.88, c: "#ffd08a", ch: 0 });
      F.boite("fer", 0.22, 0.04, 0.22, { x: xl, y: 2.74, c: FER, ch: 0.01 });
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.boite("fer", 0.018, 0.26, 0.018, { x: xl + a * 0.085, y: 2.88, z: b * 0.085, c: FER, ch: 0 });
      F.sors();
      // Dans le repère du cadre, x va vers la gauche du train (n) : la lanterne de gauche (cote 1) est du côté de nx.
      lanternes.push({ x: p.x + nx * cote * 1.95, y: p.y + 2.85, z: p.z + nz * cote * 1.95, d, cote });
    }
  }
  // Les bouches : deux gros cadres, l'un au ras de la paroi, l'autre deux mètres derrière, et entre eux les planches du garnissage, contre la roche.
  for (const [f, sens] of [[fA, -1], [fB, 1]]) {
    const dAvant = f + sens * 0.55, dArriere = f - sens * 2.3;
    const arc = cadre(dAvant, 0.46, POUTRE, true);
    cadre(dArriere, 0.4, POUTRE, true);
    const { p: pa } = rep(dAvant), { p: pb, tx, tz } = rep(dArriere);
    const L = Math.hypot(pa.x - pb.x, pa.z - pb.z), cx = (pa.x + pb.x) / 2, cz = (pa.z + pb.z) / 2;
    F.dans(cx, (pa.y + pb.y) / 2, cz, 0, Math.atan2(tx, tz), 0);
    // Les planches, en long, posées sur l'extrados des cadres, de la naissance d'un côté à celle de l'autre ; et le long des piédroits.
    const ext = arc.map(([x, y]) => { const l = Math.hypot(x, (y - G.naissance + 0.1) * 1.1) || 1; return [x + (x / l) * 0.27, y + ((y - G.naissance + 0.1) / l) * 0.27]; });
    for (let k = 0; k < 5; k += 1) {
      const [x0, y0] = ext[k], [x1, y1] = ext[k + 1];
      for (let j = 0; j < 3; j += 1) {
        const t = (j + 0.5) / 3, x = mel(x0, x1, t), y = mel(y0, y1, t), a = Math.atan2(y1 - y0, x1 - x0);
        F.boite("bois", 0.07, Math.hypot(x1 - x0, y1 - y0) / 3 - 0.03, L + 0.5, { x, y, rz: a - Math.PI / 2, c: j % 2 ? "#4f3a29" : "#57402d", ch: 0, fil: "z" });
      }
    }
    for (const s of [-1, 1]) for (let j = 0; j < 6; j += 1) F.boite("bois", 0.07, 0.7, L + 0.5, { x: s * (G.mur - 0.1), y: 0.45 + j * 0.72, c: j % 2 ? "#4f3a29" : "#57402d", ch: 0, fil: "z" });
    F.sors();
  }
  F.finir(g);

  // Les parois taillées des deux bouches ; et, après la sortie, la falaise le long de la corniche.
  const pB = paroiDeBouche(rep, fB, 1, { sMin: -29, sMax: 40, graine: 11 });
  const pA = paroiDeBouche(rep, fA, -1, { sMin: -30, sMax: 30, graine: 17 });
  const pC = falaiseDeLaCorniche(rep, dB - 2, dB + 190);
  for (const m of [pB, pA, pC]) if (m) g.add(m);
  Object.assign(g.userData, { lanternes, dA, dB });
  return g;
}

// ---------------------------------------------------------------------------------------- les culées du viaduc
/* Une culée de pierre au bout du viaduc, comme on les bâtissait sous les ponts de chevalets : un mur de front en léger fruit, là où la pente
   du bassin est déjà haute ; derrière lui, le remblai qui porte la voie jusqu'à la crête ; de chaque côté,
   un mur en aile qui le retient. Des assises de pierre de taille, la même roche rouge que la falaise ; une sablière de bois sous les longerons.
   palee : la place de la première (ou de la dernière) palée ; sens : vers le pont (1 pour la culée d'avant, -1 pour celle d'après). Retourne où se posent les longerons. */
const angleDe = (vx, vz) => Math.atan2(-vz, vx); // la rotation qui couche l'axe x d'une boîte le long de (vx, vz)
export function culee(F, palee, sens) {
  const { p, tx, tz, nx, nz, haut } = palee;
  const r = hasard(Math.round(Math.abs(p.x * 13 + p.z * 7)) + 5);
  const ux = tx * sens, uz = tz * sens;
  // Le front, à la place de la première palée (la pente y est déjà haute de plus de trois mètres) ; la crête, là où le sol remonte sous la voie.
  const fx = p.x + ux * 0.6, fz = p.z + uz * 0.6;
  let kc = -0.6;
  while (kc < 18 && sol(p.x - ux * kc, p.z - uz * kc) < haut - 0.5) kc += 0.25;
  const dessus = haut - 0.62;
  const PIERRES = ["#b8714f", "#c27f5a", "#a9654a", "#bf7a52", "#ad6a4c", "#c98a63"];
  const assise = 0.62, demi = 3.0;
  const bloc = (cx, cy, cz, l, h, e, ang, c) => F.boite("mat", l, h, e, { x: cx, y: cy, z: cz, ry: ang, c, ch: 0.05 });
  const angF = angleDe(nx, nz);
  // Le front : chaque assise un peu en avant de celle du dessus (le fruit), jusque sous le sol.
  let y = dessus;
  for (let j = 0; j < 40; j += 1, y -= assise) {
    const avance = j * 0.05;
    let s = -demi + (j % 2 ? 0.45 : 0), pose = false;
    while (s < demi - 0.05) {
      const l = Math.min(demi - s, 1.0 + r() * 0.9), m = s + l / 2;
      const x = fx + nx * m + ux * avance, z = fz + nz * m + uz * avance;
      if (sol(x + ux * 0.3, z + uz * 0.3) < y + 0.1) {
        pose = true;
        bloc(x - ux * 0.6, y - assise / 2, z - uz * 0.6, l - 0.04, assise - 0.04, 1.2, angF, PIERRES[Math.floor(r() * PIERRES.length)]);
      }
      s += l;
    }
    if (!pose && j > 1) break;
  }
  // Le remblai, derrière le front, jusqu'à la crête : de la terre tassée sous le ballast.
  const lR = Math.max(1, kc + 0.6 + 0.6), yb = Math.min(sol(fx, fz), sol(p.x - ux * kc, p.z - uz * kc)) - 0.5;
  F.boite("mat", demi * 2 - 0.2, dessus + 0.3 - yb, lR, { x: fx - ux * (lR / 2 + 0.6), y: (dessus + 0.3 + yb) / 2, z: fz - uz * (lR / 2 + 0.6), ry: angF, c: "#8f7a63", ch: 0.08 });
  // Les ailes : de chaque coin du front vers la terre, en biais ; leur pied suit la pente.
  const aile = Math.max(4, kc + 0.6 + 1.5);
  for (const c of [-1, 1]) {
    const ax = fx + nx * c * demi - ux * 0.6, az = fz + nz * c * demi - uz * 0.6;
    const wx = -ux + nx * c * 0.35, wz = -uz + nz * c * 0.35, wl = Math.hypot(wx, wz);
    const dx = wx / wl, dz = wz / wl, ang = angleDe(dx, dz);
    let yy = dessus + 0.15;
    for (let j = 0; j < 40; j += 1, yy -= assise) {
      let s = j % 2 ? 0.4 : 0, pose = false;
      while (s < aile - 0.05) {
        const l = Math.min(aile - s, 1.0 + r() * 0.9), m = s + l / 2;
        const x = ax + dx * m, z = az + dz * m;
        if (sol(x, z) < yy + 0.1) { pose = true; bloc(x, yy - assise / 2, z, l - 0.04, assise - 0.04, 0.9, ang, PIERRES[Math.floor(r() * PIERRES.length)]); }
        s += l;
      }
      if (!pose && j > 0) break;
    }
    // Le chaperon de l'aile.
    F.boite("mat", aile + 0.1, 0.22, 1.05, { x: ax + dx * (aile / 2), y: dessus + 0.4, z: az + dz * (aile / 2), ry: ang, c: "#c27a58", ch: 0.05 });
  }
  // Le chaperon du front et la sablière : les longerons y reposent.
  F.boite("mat", demi * 2 + 0.5, 0.24, 1.5, { x: fx - ux * 0.55, y: dessus + 0.12, z: fz - uz * 0.55, ry: angF, c: "#c27a58", ch: 0.05 });
  F.boite("bois", 4.2, 0.3, 0.4, { x: fx - ux * 0.35, y: dessus + 0.39, z: fz - uz * 0.35, ry: angF, c: "#4c3d30", ch: 0.03 });
  return { x: fx - ux * 0.35, z: fz - uz * 0.35 };
}
