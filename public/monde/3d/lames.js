/* Armadillo en 3D — le bois en vrai. Plus de planches peintes sur un mur plat : chaque planche, chaque clin, chaque bardeau est une pièce de géométrie, avec son épaisseur, sa teinte, son léger défaut.
   C'est ce qui donne le trait de chaque planche sans aucun dessin, l'ombre sous chaque clin, le bord dentelé d'un toit. Tout est écrit d'un coup dans de grands tableaux : pas un objet par planche. */
import * as THREE from "./vendor/three.module.min.js";

function hasard(graine) {
  let g = (Math.floor(graine * 9301) % 2147483646) + 1;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

class Tampon {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  // Un quadrilatère, a b c d dans le sens trigo vu de sa face.
  quad(a, b, c, d, n, uvA, uvB, uvC, uvD, t, t2 = t) {
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let i = 0; i < 6; i += 1) this.n.push(...n);
    this.u.push(...uvA, ...uvB, ...uvC, ...uvA, ...uvC, ...uvD);
    // Une couleur par sommet, les six : a b c a c d.
    this.c.push(t, t, t, t, t, t, t2, t2, t2, t, t, t, t2, t2, t2, t2, t2, t2);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
  get vide() { return this.p.length === 0; }
}
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// Retire d'un intervalle ce qui tombe dans des trous.
function ote(intervalles, a, b) {
  const out = [];
  for (const [x0, x1] of intervalles) {
    if (b <= x0 || a >= x1) { out.push([x0, x1]); continue; }
    if (a > x0) out.push([x0, a]);
    if (b < x1) out.push([b, x1]);
  }
  return out;
}
// Le bord d'un trou à une hauteur donnée : un rectangle, ou une arche.
function largeurTrou(t, y) {
  if (y < t.y0 || y > t.y1) return null;
  if (t.arche) {
    const yc = t.y1 - t.l / 2;
    if (y > yc) {
      const k = Math.sqrt(Math.max(0, (t.l / 2) ** 2 - (y - yc) ** 2));
      return [t.u - k, t.u + k];
    }
  }
  return [t.u - t.l / 2, t.u + t.l / 2];
}
function hauteurDuProfil(profil, u) {
  if (typeof profil === "number") return profil;
  for (let i = 1; i < profil.length; i += 1) {
    const [a, ya] = profil[i - 1], [b, yb] = profil[i];
    if (u >= a && u <= b && b > a) return ya + ((yb - ya) * (u - a)) / (b - a);
  }
  return profil.at(-1)[1];
}

/* Les planches d'un mur, dans le repère du mur : x le long du mur (de -L/2 à L/2), y la hauteur, z sort du mur. l : { sens: "h" | "v", pas, clin }.
   Le mur plat reste derrière : c'est lui qu'on devine dans les joints. */
export function lamesMur(L, y0, haut, trous, l, graine = 1) {
  const r = hasard(graine * 13 + L * 7 + y0 * 3 + 1);
  const T = new Tampon();
  const profil = haut;
  const yMax = typeof haut === "number" ? haut : Math.max(...haut.map((p) => p[1]));
  const coupures = typeof haut === "number" ? [] : haut.map((p) => p[0]);

  if (l.sens === "v") {
    // Des planches debout, côte à côte, chacune sa largeur et sa hauteur, le bas et le haut pas tout à fait alignés.
    let u = -L / 2;
    while (u < L / 2 - 0.02) {
      const w = Math.min(l.pas * (0.82 + r() * 0.36), L / 2 - u);
      const m = u + w / 2;
      const top = Math.min(hauteurDuProfil(profil, m), yMax);
      let inter = [[y0, top]];
      for (const t of trous) {
        // Une planche coupée par une ouverture : on prend le plus large du trou sur toute sa largeur.
        const dedans = u + w > t.u - t.l / 2 && u < t.u + t.l / 2;
        if (dedans) inter = ote(inter, t.y0, t.arche ? t.y1 : t.y1);
      }
      const z = l.prof ?? 0.016 + r() * 0.012;
      const ton = 0.9 + r() * 0.2;
      const dc = 0.007;
      for (const [a, b] of inter) {
        if (b - a < 0.02) continue;
        const vU = r() * 40, vV = r() * 2;
        // La face, et ses deux petits chanfreins : c'est là que le trait se pose.
        const uv = (x, y) => [y + vU, (x - u) + vV];
        const x0 = u, x1 = u + w;
        T.quad([x0 + dc, a, z], [x1 - dc, a, z], [x1 - dc, b, z], [x0 + dc, b, z], [0, 0, 1], uv(x0, a), uv(x1, a), uv(x1, b), uv(x0, b), ton);
        const nG = unit(-0.3, 0, 0.95), nD = unit(0.3, 0, 0.95);
        T.quad([x0, a, 0], [x0 + dc, a, z], [x0 + dc, b, z], [x0, b, 0], nG, uv(x0, a), uv(x0 + dc, a), uv(x0 + dc, b), uv(x0, b), ton * 0.44);
        T.quad([x1 - dc, a, z], [x1, a, 0], [x1, b, 0], [x1 - dc, b, z], nD, uv(x1 - dc, a), uv(x1, a), uv(x1, b), uv(x1 - dc, b), ton * 0.44);
        // Le bout de la planche.
        T.quad([x0 + dc, b, z], [x1 - dc, b, z], [x1, b, 0], [x0, b, 0], [0, 1, 0], uv(x0, b), uv(x1, b), uv(x1, b), uv(x0, b), ton * 1.05);
      }
      u += w;
    }
    return T.vide ? null : T.geo();
  }

  // Des planches couchées, ou des clins qui se recouvrent.
  let y = y0;
  while (y < yMax - 0.01) {
    const pas = l.pas * (0.9 + r() * 0.2);
    const yb = y, yt = Math.min(y + pas, yMax);
    const yc = (yb + yt) / 2;
    let inter = [[-L / 2, L / 2]];
    for (const t of trous) {
      // Pour le trou : le plus large sur la hauteur de la planche (trois coupes suffisent pour une arche).
      for (const yy of [yb + 0.005, yc, yt - 0.005]) {
        const w = largeurTrou(t, yy);
        if (w) inter = ote(inter, w[0], w[1]);
      }
    }
    for (const [ia, ib] of inter) {
      if (ib - ia < 0.03) continue;
      // Une rangée, c'est deux ou trois longueurs mises bout à bout.
      let x = ia;
      while (x < ib - 0.01) {
        let w = 2.2 + r() * 3.4;
        if (ib - x - w < 0.8) w = ib - x;
        const x1 = Math.min(x + w, ib);
        const ton = 0.9 + r() * 0.2 + (r() < 0.06 ? 0.1 : 0);
        const vU = r() * 40, vV = r() * 2;
        const uv = (xx, yy) => [xx + vU, (yy - yb) + vV];
        // On découpe selon le haut du mur (pignon, fausse façade) : plusieurs tronçons à hauteur variable.
        const pts = [x, ...coupures.filter((c) => c > x && c < x1), x1];
        for (let k = 1; k < pts.length; k += 1) {
          let u1 = pts[k - 1], u2 = pts[k];
          if (u2 - u1 < 0.005) continue;
          let t1 = hauteurDuProfil(profil, u1 + 0.001), t2 = hauteurDuProfil(profil, u2 - 0.001);
          if (t1 <= yb && t2 <= yb) continue;
          if (t1 < yb) { u1 += ((yb - t1) / (t2 - t1)) * (u2 - u1); t1 = yb; }
          if (t2 < yb) { u2 -= ((yb - t2) / (t1 - t2)) * (u2 - u1); t2 = yb; }
          const h1 = Math.min(t1, yt), h2 = Math.min(t2, yt);
          if (l.clin) {
            // Le clin : le bas décolle, le haut passe sous le suivant. Son petit plafond fait l'ombre.
            const zB = 0.03 + r() * 0.006, zH = 0.006;
            const pent = pas > 0 ? (zB - zH) / pas : 0;
            const n = unit(0, pent, 1);
            const z1 = zB - ((h1 - yb) / pas) * (zB - zH), z2 = zB - ((h2 - yb) / pas) * (zB - zH);
            const levre = 0.017;
            if (Math.min(h1, h2) > yb + levre * 1.5) {
              const zL = zB - (levre / pas) * (zB - zH);
              T.quad([u1, yb, zB], [u2, yb, zB], [u2, yb + levre, zL], [u1, yb + levre, zL], n, uv(u1, yb), uv(u2, yb), uv(u2, yb + levre), uv(u1, yb + levre), ton * 0.36);
              T.quad([u1, yb + levre, zL], [u2, yb + levre, zL], [u2, h2, z2], [u1, h1, z1], n, uv(u1, yb + levre), uv(u2, yb + levre), uv(u2, h2), uv(u1, h1), ton);
            } else T.quad([u1, yb, zB], [u2, yb, zB], [u2, h2, z2], [u1, h1, z1], n, uv(u1, yb), uv(u2, yb), uv(u2, h2), uv(u1, h1), ton);
            T.quad([u1, yb, 0], [u2, yb, 0], [u2, yb, zB], [u1, yb, zB], [0, -1, 0], uv(u1, yb), uv(u2, yb), uv(u2, yb), uv(u1, yb), ton * 0.7);
          } else {
            const z = 0.016 + r() * 0.012, dc = 0.007;
            const n0 = [0, 0, 1];
            T.quad([u1, yb + dc, z], [u2, yb + dc, z], [u2, h2 - dc, z], [u1, h1 - dc, z], n0, uv(u1, yb), uv(u2, yb), uv(u2, h2), uv(u1, h1), ton);
            T.quad([u1, yb, 0], [u2, yb, 0], [u2, yb + dc, z], [u1, yb + dc, z], unit(0, -0.3, 0.95), uv(u1, yb), uv(u2, yb), uv(u2, yb), uv(u1, yb), ton * 0.4);
            T.quad([u1, h1 - dc, z], [u2, h2 - dc, z], [u2, h2, 0], [u1, h1, 0], unit(0, 0.75, 0.66), uv(u1, h1), uv(u2, h2), uv(u2, h2), uv(u1, h1), ton * 1.04);
          }
        }
        // Le bout : un petit retour qui marque l'aboutement.
        if (x1 < ib - 0.005) {
          const zB = l.clin ? 0.02 : 0.016;
          T.quad([x1, yb, zB], [x1, yb, 0], [x1, yt, 0], [x1, yt, zB * 0.4], [1, 0, 0], uv(x1, yb), uv(x1, yb), uv(x1, yt), uv(x1, yt), ton * 0.8);
        }
        x = x1;
      }
    }
    y += pas;
  }
  return T.vide ? null : T.geo();
}

/* Les lames d'un plancher : un polygone [[x, z], ...], les planches dans le sens dir, à la hauteur y. */
export function lamesPlancher(poly, y, dir, pas = 0.2, graine = 1) {
  const r = hasard(graine * 17 + poly.length + y * 3 + 2);
  const co = Math.cos(dir), si = Math.sin(dir);
  // u : le long des planches ; v : en travers.
  const pts = poly.map(([x, z]) => [x * co + z * si, -x * si + z * co]);
  const vs = pts.map((p) => p[1]);
  const vMin = Math.min(...vs), vMax = Math.max(...vs);
  const T = new Tampon();
  const monde = (u, v, yy) => [u * co - v * si, yy, u * si + v * co];
  let v = vMin;
  while (v < vMax - 0.005) {
    const w = Math.min(pas * (0.85 + r() * 0.3), vMax - v);
    const vm = v + w / 2;
    // Où cette planche entre et sort du polygone.
    const xs = [];
    for (let i = 0; i < pts.length; i += 1) {
      const [ua, va] = pts[i], [ub, vb] = pts[(i + 1) % pts.length];
      if ((va <= vm && vb > vm) || (vb <= vm && va > vm)) xs.push(ua + ((vm - va) / (vb - va)) * (ub - ua));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      let u = xs[k] - (r() * 0.03);
      const fin = xs[k + 1] + r() * 0.03;
      while (u < fin - 0.01) {
        let l = 2.4 + r() * 3.2;
        if (fin - u - l < 0.7) l = fin - u;
        const u1 = Math.min(u + l, fin);
        const ton = 0.88 + r() * 0.24 - (r() < 0.05 ? 0.1 : 0);
        const h = y + 0.006 + r() * 0.0014;
        const dc = 0.007;
        const vU = r() * 40, vV = r() * 2;
        const uv = (uu, vv) => [uu + vU, vv - v + vV];
        const v0 = v, v1 = v + w;
        const nH = [0, 1, 0];
        const q = (a, b, c, d, n, tn) => T.quad(monde(a[0], a[1], a[2]), monde(b[0], b[1], b[2]), monde(c[0], c[1], c[2]), monde(d[0], d[1], d[2]), n, uv(a[0], a[1]), uv(b[0], b[1]), uv(c[0], c[1]), uv(d[0], d[1]), tn);
        // Sens de la face : on regarde vers le haut, donc de u0v1 à u1v1 à u1v0 à u0v0.
        q([u, v1 - dc, h], [u1, v1 - dc, h], [u1, v0 + dc, h], [u, v0 + dc, h], nH, ton);
        const nP = [-si * 0.25, 0.97, co * 0.25], nM = [si * 0.25, 0.97, -co * 0.25];
        q([u, v1, y], [u1, v1, y], [u1, v1 - dc, h], [u, v1 - dc, h], nP, ton * 0.5);
        q([u, v0 + dc, h], [u1, v0 + dc, h], [u1, v0, y], [u, v0, y], nM, ton * 0.5);
        // Le bout de planche.
        q([u1, v1 - dc, h], [u1, v1 - dc, y], [u1, v0 + dc, y], [u1, v0 + dc, h], [co, 0, si], ton * 0.75);
        u = u1;
      }
    }
    v += w;
  }
  return T.vide ? null : T.geo();
}

/* Les bardeaux d'un pan de toit. points : le polygone du pan, en 3D. eave : le sens de la ligne d'égout, s'il est imposé.
   Rangée par rangée depuis le bas, chacun sa largeur, chacun sa teinte, son bas un peu relevé : le bord du toit est dentelé pour de vrai. */
export function bardeaux(points, graine = 1, o = {}) {
  const { exposition = 0.19, relief = 0.028 } = o;
  const P = points.map((p) => new THREE.Vector3(...p));
  const n = new THREE.Vector3();
  for (let i = 1; i < P.length - 1; i += 1) n.add(new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(P[i], P[0]), new THREE.Vector3().subVectors(P[i + 1], P[0])));
  n.normalize();
  if (n.y < 0) n.negate();
  // Le sens de la pente : ce qui monte le plus dans le plan.
  const s = new THREE.Vector3(0, 1, 0).addScaledVector(n, -n.y);
  if (s.lengthSq() < 1e-6) return null;
  s.normalize();
  const e = new THREE.Vector3().crossVectors(s, n).normalize();
  const O = P[0];
  const proj = P.map((p) => { const d = new THREE.Vector3().subVectors(p, O); return [d.dot(e), d.dot(s)]; });
  const vs = proj.map((p) => p[1]);
  const vMin = Math.min(...vs), vMax = Math.max(...vs);
  const r = hasard(graine * 23 + P.length + vMax * 11 + 3);
  const T = new Tampon();
  const monde = (u, v, h) => [O.x + e.x * u + s.x * v + n.x * h, O.y + e.y * u + s.y * v + n.y * h, O.z + e.z * u + s.z * v + n.z * h];
  let v = vMin - 0.03;
  let rang = 0;
  while (v < vMax - 0.02) {
    const vm = Math.max(v + exposition * 0.5, vMin + 0.005);
    const xs = [];
    for (let i = 0; i < proj.length; i += 1) {
      const [ua, va] = proj[i], [ub, vb] = proj[(i + 1) % proj.length];
      if ((va <= vm && vb > vm) || (vb <= vm && va > vm)) xs.push(ua + ((vm - va) / (vb - va)) * (ub - ua));
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      let u = xs[k] - r() * 0.05;
      const fin = xs[k + 1];
      while (u < fin) {
        const w = 0.11 + r() * r() * 0.3;
        const u1 = Math.min(u + w, fin + 0.02);
        const chute = r();
        const ton = chute > 0.92 ? 1.26 + r() * 0.2 : chute < 0.1 ? 0.66 + r() * 0.1 : 0.86 + r() * 0.26;
        const dv = (r() - 0.5) * 0.028;
        const hBas = relief * (0.75 + r() * 0.6);
        const v0 = v + dv, v1 = Math.min(v + exposition * 1.45, vMax + 0.01);
        const gap = 0.006;
        const a0 = u + gap, a1 = u1 - gap;
        const pente = (hBas) / Math.max(v1 - v0, 0.01);
        const nS = new THREE.Vector3().copy(n).addScaledVector(s, pente).normalize();
        const uv = (uu, vv) => [uu * 0.7 + rang * 0.37, vv * 0.7];
        T.quad(monde(a0, v0, hBas), monde(a1, v0, hBas), monde(a1, v1, 0.002), monde(a0, v1, 0.002), [nS.x, nS.y, nS.z], uv(a0, v0), uv(a1, v0), uv(a1, v1), uv(a0, v1), ton);
        // Le bout du bardeau, épais : c'est ce trait d'ombre qui dessine le rang.
        T.quad(monde(a0, v0, 0), monde(a1, v0, 0), monde(a1, v0, hBas), monde(a0, v0, hBas), [-s.x, -s.y, -s.z], uv(a0, v0), uv(a1, v0), uv(a1, v0), uv(a0, v0), ton * 0.62);
        u = u1;
      }
    }
    v += exposition;
    rang += 1;
  }
  return T.vide ? null : T.geo();
}
