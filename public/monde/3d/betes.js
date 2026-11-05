/* Armadillo en 3D — ce qui bouge sans qu'on y pense : les poules qui picorent et s'écartent, les cochons qui fouillent ou dorment, les chiens qui font leur tournée, les corbeaux sur les poteaux, le linge au vent, l'enseigne qui balance.
   Rien de tout ça n'a besoin de faire le malin : chacun a deux ou trois choses à faire, et les fait à son rythme. Ce qui est loin ne tourne pas. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import * as P from "./plan.js";
import { creerCorps, pas } from "./physique.js";
import { hauteurFine } from "./relief.js";

const M = P.versMonde;
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const SP = new THREE.SphereGeometry(1, 10, 8), CY = new THREE.CylinderGeometry(1, 1, 1, 7), CO = new THREE.ConeGeometry(1, 1, 6), BO = new THREE.BoxGeometry(1, 1, 1);

// Une pièce d'animal : des formes simples, chacune sa couleur, fondues en une seule. [forme, couleur, position, rotation, échelle].
const couleur = new THREE.Color(), mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
function fondre(pieces) {
  const pos = [], nor = [], col = [];
  for (const [g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of pieces) {
    const h = g.toNonIndexed();
    mat4.compose(v1.set(...p), quat.setFromEuler(eul.set(...r)), v2.set(...s));
    h.applyMatrix4(mat4);
    // Une couleur peut être une fonction de la position : la pièce est alors peinte par aplats, un triangle après l'autre (taches, ventre clair, rayures).
    const peint = typeof c === "function";
    if (!peint) couleur.set(c);
    const a = h.attributes.position, n = h.attributes.normal;
    for (let i = 0; i < a.count; i += 1) {
      if (peint && i % 3 === 0) couleur.set(c((a.getX(i) + a.getX(i + 1) + a.getX(i + 2)) / 3, (a.getY(i) + a.getY(i + 1) + a.getY(i + 2)) / 3, (a.getZ(i) + a.getZ(i + 1) + a.getZ(i + 2)) / 3));
      pos.push(a.getX(i), a.getY(i), a.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(couleur.r, couleur.g, couleur.b);
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  G.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  G.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  G.computeBoundingSphere();
  return G;
}
// Pour les bêtes : une boule plus fine (les taches de pelage y tombent plus net), des cylindres à rayons choisis, et un tronçon de membre d'un point à l'autre.
const BL = new THREE.SphereGeometry(1, 16, 12), BF = new THREE.SphereGeometry(1, 32, 22);
const cylindres = new Map();
const cyl = (haut, bas, n = 8) => {
  const k = `${haut}/${bas}/${n}`;
  if (!cylindres.has(k)) cylindres.set(k, new THREE.CylinderGeometry(haut, bas, 1, n));
  return cylindres.get(k);
};
const troncon = (g, c, A, B, z = 0) => {
  const dx = A[0] - B[0], dy = A[1] - B[1];
  return [g, c, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, z], [0, 0, Math.atan2(-dx, dy)], [1, Math.hypot(dx, dy), 1]];
};
// Décale des pièces (et les fonctions de couleur avec elles) : on dessine une tête autour de son centre, puis on la pose au bout du cou.
const decale = (liste, ox, oy) => liste.map(([g, c, [x, y, z], ...reste]) => [g, typeof c === "function" ? (a, b, d) => c(a - ox, b - oy, d) : c, [x + ox, y + oy, z], ...reste]);
const cap = (dx, dz) => Math.atan2(-dz, dx);
const versAngle = (a, b, k) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

export function creerBetes(scene, solides) {
  const r = hasard(7321);
  const mat = K.toon("#ffffff", { vertexColors: true, rugueux: 0.92, encreOk: 0.42 });
  const racine = new THREE.Group();
  racine.name = "betes";
  scene.add(racine);
  const libre = P.libreDe();
  const piece = (geo, parent, ombre = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = ombre;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };

  // ---------------------------------------------------------------- les poules
  // Les plumages : c le corps, p la poitrine, a l'aile, q la queue et le bout des ailes, k la collerette du cou et la tête. 
  const PLUMES = [
    { c: "#ebe3cf", p: "#f5efdf", a: "#d9ceb3", q: "#cbbf9f", k: "#f2e9d3" },                       // la blanche
    { c: "#a24f26", p: "#b8602c", a: "#82401e", q: "#2a2623", k: "#c4732f" },                       // la rousse
    { c: "#33292a", p: "#3e3433", a: "#261f20", q: "#35463e", k: "#3b3131" },                       // la noire aux reflets verts
    { c: "#f0e9d8", p: "#f7f1e2", a: "#e4dac3", q: "#27231f", k: "#2c2824" },                       // l'herminée : collier et queue noirs
    { c: "#9d9b98", p: "#cbc8c2", a: "#7f7c7a", q: "#4d4a49", k: "#b3b0ab" },                       // la grise cendrée
    { c: "#c68b40", p: "#d7a55c", a: "#a06a2e", q: "#2d241c", k: "#d9a257" },                       // la dorée
  ];
  const COQ = { c: "#a24f26", p: "#8f3f1f", a: "#7a3a1c", q: "#1f3c38", k: "#d5983c", coq: true };
  const ROUGE = "#c2312b", JAUNE = "#d9a63a";
  // Une poule en quatre morceaux : le buste (corps, queue relevée, ailes plaquées), la tête au bout du cou (crête, bec, barbillons), deux pattes jaunes, et une aile dépliée pour quand elle s'enfuit.
  const geoPoule = (pl) => {
    const coq = !!pl.coq;
    const buste = [
      [BF, pl.c, [0, 0.2, 0], [0, 0, -0.12], [0.145, 0.115, 0.1]],
      [BL, pl.p, [0.075, 0.2, 0], [0, 0, 0], [0.085, 0.1, 0.082]],
      ...[1, -1].flatMap((s) => [
        [BL, pl.a, [-0.01, 0.215, 0.088 * s], [0, 0, -0.12], [0.1, 0.065, 0.025]],
        [BL, pl.q, [-0.095, 0.205, 0.083 * s], [0, 0, -0.35], [0.05, 0.022, 0.018]],
        [BL, pl.c, [-0.02, 0.15, 0.052 * s], [0, 0, 0], [0.05, 0.05, 0.036]],
      ]),
      ...(coq ? [
        [BL, pl.q, [-0.19, 0.34, 0], [0, 0, -0.55], [0.16, 0.045, 0.014]],
        [BL, pl.q, [-0.215, 0.33, 0.03], [0.15, 0.25, -0.35], [0.14, 0.04, 0.012]],
        [BL, pl.q, [-0.215, 0.33, -0.03], [-0.15, -0.25, -0.35], [0.14, 0.04, 0.012]],
        [BL, pl.k, [-0.12, 0.28, 0], [0, 0, -0.5], [0.07, 0.04, 0.07]],
      ] : [
        [BL, pl.q, [-0.17, 0.285, 0], [0, 0, -0.95], [0.085, 0.028, 0.012]],
        [BL, pl.q, [-0.155, 0.28, 0.026], [0, 0.35, -0.8], [0.075, 0.025, 0.01]],
        [BL, pl.q, [-0.155, 0.28, -0.026], [0, -0.35, -0.8], [0.075, 0.025, 0.01]],
      ]),
    ];
    const tete = [
      troncon(cyl(0.028, 0.04, 10), pl.k, [0.03, 0.09], [-0.005, -0.02]),
      [BL, pl.k, [0.005, 0.01, 0], [0, 0, 0], [0.058, coq ? 0.075 : 0.055, 0.058]],
      [BL, pl.k, [0.05, 0.112, 0], [0, 0, 0], [0.04, 0.043, 0.036]],
      ...[1, -1].flatMap((s) => [
        [BL, ROUGE, [0.062, 0.106, 0.027 * s], [0, 0, 0], [0.022, 0.026, 0.01]],
        [BL, "#e9e3d3", [0.036, 0.096, 0.034 * s], [0, 0, 0], [0.012, 0.014, 0.006]],
        [BL, "#e2a22e", [0.062, 0.12, 0.031 * s], [0, 0, 0], [0.011, 0.011, 0.007]],
        [BL, "#18110d", [0.064, 0.12, 0.036 * s], [0, 0, 0], [0.006, 0.007, 0.005]],
      ]),
      [CO, JAUNE, [0.1, 0.108, 0], [0, 0, -Math.PI / 2], [0.016, 0.036, 0.013]],
      [CO, "#c4902c", [0.094, 0.096, 0], [0, 0, -Math.PI / 2 - 0.12], [0.011, 0.026, 0.01]],
      [BL, ROUGE, [0.043, 0.15, 0], [0, 0, 0], [0.032, 0.012, 0.008]],
      ...[0.026, 0.043, 0.06].map((x, i) => [BL, ROUGE, [x, 0.158 + (coq ? 0.01 : 0), 0], [0, 0, 0], [0.013, (coq ? 0.03 : 0.02) + (i === 1 ? 0.007 : 0), 0.007]]),
      ...[1, -1].map((s) => [BL, ROUGE, [0.076, 0.076, 0.007 * s], [0, 0, 0], [0.01, coq ? 0.03 : 0.022, 0.006]]),
    ];
    const patte = [
      [BL, pl.c, [0, -0.012, 0], [0, 0, 0], [0.045, 0.05, 0.036]],
      [cyl(1, 1, 6), JAUNE, [0, -0.07, 0], [0, 0, 0], [0.0085, 0.1, 0.0085]],
      [BL, JAUNE, [0.028, -0.118, 0], [0, 0, 0], [0.035, 0.007, 0.008]],
      ...[1, -1].map((s) => [BL, JAUNE, [0.02, -0.118, 0.014 * s], [0, -0.5 * s, 0], [0.028, 0.007, 0.007]]),
      [BL, JAUNE, [-0.012, -0.118, 0], [0, 0, 0], [0.016, 0.007, 0.007]],
    ];
    const aile = [
      [BL, pl.a, [-0.09, 0, 0], [0, 0, 0], [0.1, 0.012, 0.042]],
      [BL, pl.q, [-0.19, 0, 0.005], [0, 0.15, 0], [0.055, 0.01, 0.03]],
      [BL, pl.q, [-0.16, 0, -0.025], [0, -0.2, 0], [0.05, 0.01, 0.02]],
    ];
    return { corps: fondre(decale(buste, 0, -0.13)), tete: fondre(tete), patte: fondre(patte), aile: fondre(aile), coq };
  };
  const geosPoules = PLUMES.map(geoPoule);
  const geoCoq = geoPoule(COQ);
  const poules = [];
  const lieuxPoules = P.BAZAR.filter((c) => c.t === "poule").map((c) => [c.x, c.y]).concat([[484, 150], [452, 172], [226, 108], [214, 96]]);
  lieuxPoules.forEach(([px, py], i) => {
    const [x, z] = M(px, py), coq = i === 0 || i === 7, geo = coq ? geoCoq : geosPoules[Math.floor(r() * PLUMES.length)];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = r() * 6.28;
    g.scale.setScalar(coq ? 1.18 : 0.92 + r() * 0.16);
    // Le buste bascule autour de la hanche : tête en bas, queue en l'air, quand elle pique.
    const ct = new THREE.Group();
    ct.position.y = 0.13;
    g.add(ct);
    piece(geo.corps, ct);
    const tete = piece(geo.tete, ct, false);
    tete.position.set(0.1, 0.13, 0);
    const pattes = [1, -1].map((s) => {
      const m = piece(geo.patte, g, false);
      m.position.set(0.01, 0.125, 0.05 * s);
      return m;
    });
    const ailes = [1, -1].map((s) => {
      const m = piece(geo.aile, ct, false);
      m.position.set(0.005, 0.115, 0.092 * s);
      m.visible = false;
      return m;
    });
    racine.add(g);
    poules.push({ g, ct, tete, pattes, ailes, coq, x, z, hx: x, hz: z, a: g.rotation.y, etat: "picore", temps: r() * 4, geste: "pique", gt: 0, gd: 0.5, n: 1, pied: 0, bas: 0, cx: x, cz: z, vu: true, regard: 0, regardVise: 0, ph: r() * 6, nerv: 0, alerte: 0, ailesOuvertes: false });
  });
  const majPoule = (q, dt, t, corps) => {
    const dj = Math.hypot(corps.x - q.x, corps.z - q.z);
    q.g.visible = dj < 70;
    if (dj >= 70) return;
    q.nerv = Math.max(0, q.nerv - dt);
    // Le perso s'approche : d'abord elle se redresse et recule de quelques pas ; s'il insiste, elle file en battant des ailes.
    if (dj < 1.7 && q.etat !== "fuit") {
      q.etat = "fuit";
      q.temps = 0.9 + r() * 0.7;
      q.alerte = 0;
      const a = Math.atan2(q.z - corps.z, q.x - corps.x) + (r() - 0.5) * 1.1;
      q.cx = q.x + Math.cos(a) * 4.5;
      q.cz = q.z + Math.sin(a) * 4.5;
    } else if (dj < 3.5 && q.etat === "picore" && !q.nerv) {
      q.etat = "marche";
      q.alerte = 1;
      q.temps = 1.4 + r() * 0.8;
      q.nerv = 4;
      const a = Math.atan2(q.z - corps.z, q.x - corps.x) + (r() - 0.5);
      q.cx = q.x + Math.cos(a) * 2.4;
      q.cz = q.z + Math.sin(a) * 2.4;
    }
    q.temps -= dt;
    const fuit = q.etat === "fuit";
    let v = 0, y = 0, bas = 0, tz = -0.1, ty = 0;
    if (q.etat === "picore") {
      // Un geste après l'autre : piquer (un à trois coups), gratter du pied puis piquer, guetter la tête haute.
      q.gt += dt;
      if (q.gt >= q.gd) {
        const u = r();
        q.gt = 0;
        if (u < 0.58) { q.geste = "pique"; q.n = 1 + Math.floor(r() * 3); q.gd = q.n * 0.36 + 0.2 + r() * 0.5; } else if (u < 0.78) { q.geste = "gratte"; q.n = 2 + Math.floor(r() * 2); q.pied = r() < 0.5 ? 0 : 1; q.gd = q.n * 0.34 + 0.5; } else { q.geste = "guette"; q.gd = 0.9 + r() * 1.5; q.regardVise = (r() - 0.5) * 1.8; }
      }
      q.pattes[0].rotation.z = q.pattes[1].rotation.z = 0;
      if (q.geste === "pique") {
        const x = q.gt / 0.36;
        bas = x < q.n ? Math.sin(Math.PI * (x % 1)) ** 0.6 : 0;
      } else if (q.geste === "gratte") {
        const x = q.gt / 0.34;
        bas = x < q.n ? 0.4 + 0.1 * Math.sin(x * 6.3) : Math.sin(Math.PI * Math.min(1, (x - q.n) * 2)) ** 0.6;
        if (x < q.n) q.pattes[q.pied].rotation.z = -0.95 * Math.max(0, Math.sin(x * 6.3 + 0.5));
      }
      q.regard += ((q.geste === "guette" ? q.regardVise : 0) - q.regard) * Math.min(1, dt * 8);
      tz = q.geste === "guette" ? 0.12 : -1.25 * bas - 0.1 * (1 - bas);
      ty = q.regard * (1 - bas);
      if (q.temps <= 0) {
        for (let i = 0; i < 6; i += 1) {
          const a = r() * 6.28, d = 1 + r() * 5, x = q.hx + Math.cos(a) * d, z = q.hz + Math.sin(a) * d;
          if (libre(x, z, 0.3)) { q.cx = x; q.cz = z; q.etat = "marche"; q.alerte = 0; q.temps = 6; break; }
        }
        if (q.etat === "picore") q.temps = 2;
      }
    } else {
      v = fuit ? 2.9 : q.alerte ? 1.15 : 0.6;
      const dx = q.cx - q.x, dz = q.cz - q.z, d = Math.hypot(dx, dz) || 1;
      const nx = q.x + (dx / d) * v * dt, nz = q.z + (dz / d) * v * dt;
      if (libre(nx, nz, 0.15)) { q.x = nx; q.z = nz; } else q.temps = Math.min(q.temps, 0.1);
      q.a = versAngle(q.a, cap(dx, dz), Math.min(1, dt * 9));
      q.ph += dt * (fuit ? 26 : v * 34);
      const sn = Math.sin(q.ph);
      // La tête avance et recule à chaque pas ; alertée, elle la tient haute et la tourne vers le perso ; en fuite, elle saute et bat des ailes.
      tz = fuit ? 0.05 + sn * 0.08 : q.alerte ? 0.28 + sn * 0.1 : -0.12 + sn * 0.2;
      if (q.alerte) ty = Math.max(-1, Math.min(1, ((cap(corps.x - q.x, corps.z - q.z) - q.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI));
      y = Math.abs(Math.sin(q.ph * (fuit ? 0.5 : 1))) * (fuit ? 0.09 : 0.012);
      if (d < 0.15 || q.temps <= 0) { q.etat = "picore"; q.alerte = 0; q.temps = 1.5 + r() * 5; q.gt = 0; q.gd = 0.4; }
    }
    // Les pattes et les ailes ne se calculent que de près.
    if (dj < 32) {
      const mv = v > 0, sn = Math.sin(q.ph), cs = Math.cos(q.ph);
      if (mv) {
        q.pattes[0].rotation.z = sn * (fuit ? 0.9 : 0.75);
        q.pattes[1].rotation.z = -sn * (fuit ? 0.9 : 0.75);
        q.pattes[0].position.y = 0.125 + Math.max(0, cs) * 0.012;
        q.pattes[1].position.y = 0.125 + Math.max(0, -cs) * 0.012;
      } else q.pattes[0].position.y = q.pattes[1].position.y = 0.125;
      q.tete.position.x = 0.1 + (mv && !fuit ? sn * 0.018 : 0);
      q.tete.rotation.set(0, ty, tz);
      q.ct.rotation.set(mv && !fuit ? sn * 0.05 : 0, 0, -0.3 * bas + (fuit ? -0.18 : 0) + (q.alerte ? 0.08 : 0));
      q.ct.position.y = 0.13 + (mv ? Math.abs(sn) * 0.008 : 0);
      if (fuit !== q.ailesOuvertes) { q.ailesOuvertes = fuit; for (const a of q.ailes) a.visible = fuit; }
      if (fuit) for (let i = 0; i < 2; i += 1) { const s = i === 0 ? 1 : -1; q.ailes[i].rotation.set(s * Math.sin(t * 34 + q.ph) * 0.55, s * 1.1, 0); }
    }
    q.g.position.set(q.x, hauteurFine(q.x, q.z) + y, q.z);
    q.g.rotation.y = q.a;
  };

  // ---------------------------------------------------------------- les cochons
  const PEAUX = [["#c8927a", "#b57f68"], ["#a8765e", "#946450"], ["#6a4a3a", "#584034"], ["#c8a08a", "#a97c66"]];
  const corpsCochon = PEAUX.map(([a, b]) => fondre([
    [SP, a, [0, 0.42, 0], [0, 0, 0], [0.52, 0.3, 0.3]],
    [SP, b, [-0.1, 0.5, 0], [0, 0, 0], [0.34, 0.2, 0.25]],
    ...[[-0.3, 0.15], [-0.3, -0.15], [0.3, 0.15], [0.3, -0.15]].map(([x, z]) => [BO, b, [x, 0.1, z], [0, 0, 0], [0.09, 0.22, 0.09]]),
    [SP, b, [-0.54, 0.5, 0], [0, 0, 0], [0.04, 0.04, 0.03]],
  ]));
  const teteCochon = PEAUX.map(([a, b]) => fondre([
    [SP, a, [0.17, -0.02, 0], [0, 0, 0], [0.22, 0.19, 0.19]],
    [CY, b, [0.37, -0.05, 0], [0, 0, Math.PI / 2], [0.1, 0.1, 0.095]],
    [CO, b, [0.1, 0.18, 0.11], [0.3, 0, 0], [0.06, 0.13, 0.03]],
    [CO, b, [0.1, 0.18, -0.11], [-0.3, 0, 0], [0.06, 0.13, 0.03]],
    [SP, "#1c1410", [0.27, 0.05, 0.13], [0, 0, 0], [0.018, 0.018, 0.018]],
    [SP, "#1c1410", [0.27, 0.05, -0.13], [0, 0, 0], [0.018, 0.018, 0.018]],
  ]));
  const cochons = [];
  const lieuxC = P.BAZAR.filter((c) => c.t === "cochon");
  const [cxP, czP] = M(lieuxC.reduce((s, c) => s + c.x, 0) / (lieuxC.length || 1), lieuxC.reduce((s, c) => s + c.y, 0) / (lieuxC.length || 1));
  lieuxC.forEach((c, i) => {
    const [x, z] = M(c.x, c.y), k = i % PEAUX.length;
    const g = new THREE.Group();
    const corps = piece(corpsCochon[k], g);
    const tete = piece(teteCochon[k], g, false);
    tete.position.set(0.42, 0.46, 0);
    racine.add(g);
    cochons.push({ g, corps, tete, x, z, a: c.a || 0, etat: i === 2 ? "couche" : "fouille", temps: 3 + r() * 8, cx: x, cz: z, ph: r() * 6, bas: 0 });
  });
  const majCochon = (q, dt, t, corps) => {
    const dj = Math.hypot(corps.x - q.x, corps.z - q.z);
    q.g.visible = dj < 90;
    if (dj >= 90) return;
    q.temps -= dt;
    let bas = 0, roule = 0, bob = 0;
    if (q.etat === "couche") {
      bas = 1;
      roule = 0.32;
      q.tete.rotation.z = -0.2;
      q.corps.scale.y = 1 + Math.sin(t * 1.5 + q.ph) * 0.025;
    } else if (q.etat === "fouille") {
      q.corps.scale.y = 1;
      q.tete.rotation.z = -0.55 + Math.sin(t * 4.2 + q.ph) * 0.14 + Math.max(0, Math.sin(t * 0.7 + q.ph)) * 0.3;
      q.tete.rotation.y = Math.sin(t * 2.3 + q.ph) * 0.15;
    } else {
      q.corps.scale.y = 1;
      const dx = q.cx - q.x, dz = q.cz - q.z, d = Math.hypot(dx, dz) || 1;
      q.x += (dx / d) * 0.42 * dt;
      q.z += (dz / d) * 0.42 * dt;
      q.a = versAngle(q.a, cap(dx, dz), Math.min(1, dt * 2.4));
      q.tete.rotation.z = -0.12 + Math.sin(t * 5) * 0.05;
      q.tete.rotation.y = 0;
      bob = Math.abs(Math.sin(t * 5 + q.ph)) * 0.018;
      if (d < 0.2) q.temps = 0;
    }
    if (q.temps <= 0) {
      const u = r();
      if (u < 0.4) {
        const a = r() * 6.28, d = 0.6 + r() * 2.6;
        q.cx = cxP + Math.cos(a) * d;
        q.cz = czP + Math.sin(a) * d;
        q.etat = "marche";
        q.temps = 16;
      } else if (u < 0.82) { q.etat = "fouille"; q.temps = 4 + r() * 9; } else { q.etat = "couche"; q.temps = 16 + r() * 40; }
    }
    q.bas = (q.bas ?? 0) + (bas - (q.bas ?? 0)) * Math.min(1, dt * 2);
    q.g.position.set(q.x, hauteurFine(q.x, q.z) - q.bas * 0.2 + bob, q.z);
    q.g.rotation.set(roule * q.bas, q.a, 0);
  };

  // ---------------------------------------------------------------- les chiens
  // Un chien de ville : poitrail profond, ventre remonté, garrot, cou, crâne avec son stop et son museau, oreilles qui parlent, langue, queue en deux tronçons,
  // pattes à articulations (épaule et coude devant ; hanche, genou et jarret derrière). Les marques du pelage sont peintes par aplats.
  // Repère : le chien regarde vers +x, le haut est +y. Une rotation en z positive fait avancer une patte qui pend.
  const faireChien = (pal, chaine, sx = 1) => {
    const g = new THREE.Group();
    const b = new THREE.Group();
    g.add(b);
    g.scale.setScalar(sx);
    const { pelage, ventre, museau, patte, chaussette, nez, oreille } = pal;
    const OEIL = "#17110d";
    // Le tronc : poitrail clair, ventre clair, selle plus sombre sur le dos.
    const tronc = (x, y) => (y < 0.345 ? ventre : pelage);
    const troncMesh = piece(fondre([
      [BF, tronc, [0.13, 0.4, 0], [0, 0, 0], [0.18, 0.165, 0.115]],
      [BF, tronc, [-0.01, 0.42, 0], [0, 0, 0], [0.27, 0.125, 0.105]],
      [BF, tronc, [-0.2, 0.4, 0], [0, 0, 0], [0.14, 0.14, 0.11]],
      [BF, pal.selle || tronc, [-0.02, 0.47, 0], [0, 0, 0], [0.3, 0.085, 0.08]],
      ...(pal.poitrail ? [[BL, pal.poitrail, [0.243, 0.375, 0], [0, 0, 0.1], [0.075, 0.105, 0.07]]] : []),
    ]), b);
    // Les pattes : chaque articulation est un groupe qui tourne, la pièce qui la suit pend dessous.
    const geoEpaule = fondre([
      [BL, pelage, [0.005, -0.01, 0], [0, 0, 0], [0.062, 0.085, 0.048]],
      troncon(cyl(0.038, 0.03), pelage, [0, -0.02], [-0.02, -0.15]),
    ]);
    const geoAvantBras = fondre([
      [BL, pelage, [0, 0, 0], [0, 0, 0], [0.03, 0.03, 0.03]],
      troncon(cyl(0.03, 0.022), patte, [0, 0], [0.012, -0.158]),
      [BL, chaussette, [0.03, -0.178, 0], [0, 0, 0], [0.042, 0.024, 0.03]],
    ]);
    const geoCuisse = fondre([
      [BL, pelage, [0.015, -0.07, 0], [0, 0, 0.4], [0.07, 0.115, 0.058]],
      [BL, pelage, [0.062, -0.165, 0], [0, 0, 0], [0.03, 0.03, 0.03]],
    ]);
    const geoJambe = fondre([
      troncon(cyl(0.034, 0.024), pelage, [0, 0], [-0.055, -0.105]),
      [BL, pelage, [-0.055, -0.105, 0], [0, 0, 0], [0.024, 0.024, 0.024]],
    ]);
    const geoPied = fondre([
      troncon(cyl(0.024, 0.019), patte, [0, 0], [0.015, -0.07]),
      [BL, chaussette, [0.03, -0.075, 0], [0, 0, 0], [0.045, 0.02, 0.03]],
    ]);
    const jambe = (x, y, z, haut, bas, pied, genou, jarret) => {
      const a = new THREE.Group();
      a.position.set(x, y, z);
      b.add(a);
      piece(haut, a);
      const k = new THREE.Group();
      k.position.set(...genou);
      a.add(k);
      piece(bas, k);
      let o = null;
      if (pied) {
        o = new THREE.Group();
        o.position.set(...jarret);
        k.add(o);
        piece(pied, o);
      }
      return { a, k, o };
    };
    const jambes = [
      jambe(0.15, 0.352, 0.078, geoEpaule, geoAvantBras, null, [-0.02, -0.15, 0]),
      jambe(0.15, 0.352, -0.078, geoEpaule, geoAvantBras, null, [-0.02, -0.15, 0]),
      jambe(-0.2, 0.37, 0.088, geoCuisse, geoJambe, geoPied, [0.062, -0.165, 0], [-0.055, -0.105, 0]),
      jambe(-0.2, 0.37, -0.088, geoCuisse, geoJambe, geoPied, [0.062, -0.165, 0], [-0.055, -0.105, 0]),
    ];
    // La tête, cou compris, dessinée autour du crâne puis posée au bout du cou. Le groupe tourne à la base du cou.
    const tete = new THREE.Group();
    tete.position.set(0.2, 0.44, 0);
    tete.scale.setScalar(1.1);
    b.add(tete);
    piece(fondre(decale([
      [BL, (x, y) => (y < -0.075 ? ventre : pelage), [-0.09, -0.035, 0], [0, 0, 0.5], [0.13, 0.08, 0.075]],
      [BF, pelage, [0, 0, 0], [0, 0, 0], [0.085, 0.072, 0.07]],
      ...(pal.liste ? [[BL, pal.poitrail, [0.045, 0.062, 0], [0, 0, -0.2], [0.05, 0.012, 0.011]]] : []),
      ...(pal.joue ? [1, -1].map((s) => [BL, pal.joue, [0.03, -0.032, 0.046 * s], [0, 0, 0], [0.05, 0.03, 0.022]]) : []),
      [BL, museau, [0.1, -0.026, 0], [0, 0, -0.08], [0.078, 0.04, 0.04]],
      [BL, ventre, [0.092, -0.062, 0], [0, 0, -0.05], [0.066, 0.021, 0.03]],
      [BL, nez, [0.172, -0.018, 0], [0, 0, 0], [0.017, 0.015, 0.021]],
      ...[1, -1].flatMap((s) => [
        [BL, OEIL, [0.056, 0.026, 0.053 * s], [0, 0, 0], [0.014, 0.016, 0.012]],
        [BL, "#ffffff", [0.065, 0.034, 0.058 * s], [0, 0, 0], [0.005, 0.005, 0.005]],
      ]),
      ...(pal.sourcil ? [1, -1].map((s) => [BL, pal.sourcil, [0.055, 0.056, 0.047 * s], [0, 0, 0], [0.02, 0.012, 0.014]]) : []),
      ...(pal.foulard ? [
        [cyl(1, 1, 10), pal.foulard, [-0.11, -0.045, 0], [0, 0, -1.07], [0.085, 0.035, 0.08]],
        [CO, pal.foulard, [-0.075, -0.105, 0], [0, 0, Math.PI], [0.014, 0.09, 0.075]],
      ] : []),
      ...(pal.collier ? [
        [cyl(1, 1, 10), pal.collier, [-0.11, -0.045, 0], [0, 0, -1.07], [0.083, 0.02, 0.078]],
        [BL, "#d6aa45", [-0.046, -0.095, 0], [0, 0, 0], [0.012, 0.016, 0.006]],
      ] : []),
    ], 0.17, 0.075)), tete);
    // Les oreilles : debout (avec la pointe qui plie) ou pendantes. Chacune tourne à sa base.
    const geoOreille = pal.oreilles === "tombantes"
      ? fondre([[BL, oreille, [-0.01, -0.048, 0], [0, 0, 0.08], [0.032, 0.066, 0.013]]])
      : fondre([[CO, oreille, [0, 0.045, 0], [0, 0, 0], [0.038, 0.09, 0.016]], [CO, oreille, [0.018, 0.088, 0], [0, 0, -1.2], [0.016, 0.03, 0.012]]]);
    const oreilles = [1, -1].map((s) => {
      const o = piece(geoOreille, tete, false);
      o.position.set(0.17 + 0.0, 0.075 + 0.06, 0.05 * s);
      return o;
    });
    const langue = piece(fondre([[BL, "#d96b7c", [0, 0, 0], [0, 0, 0], [0.032, 0.007, 0.014]]]), tete, false);
    langue.position.set(0.17 + 0.13, 0.075 - 0.07, 0);
    langue.visible = false;
    // La queue : deux tronçons ; le premier balaie, le second se courbe.
    const queue = new THREE.Group();
    queue.position.set(-0.31, 0.47, 0);
    b.add(queue);
    piece(fondre([troncon(cyl(0.03, 0.024), pelage, [0.01, 0], [-0.16, -0.01])]), queue, false);
    const queue2 = new THREE.Group();
    queue2.position.set(-0.16, -0.01, 0);
    queue.add(queue2);
    piece(fondre([troncon(cyl(0.024, 0.016), pelage, [0.005, 0], [-0.1, 0]), troncon(cyl(0.016, 0.007), pal.bout || pelage, [-0.1, 0], [-0.18, 0])]), queue2, false);
    racine.add(g);
    const nodes = chaine.map(([x, y]) => M(x, y));
    const [x, z] = nodes[0];
    const corps = creerCorps(x, z);
    corps.y = hauteurFine(x, z);
    return { g, b, tronc: troncMesh, tete, oreilles, langue, queue, queue2, jambes, pal, c: corps, nodes, i: 0, sens: 1, a: 0, etat: "assis", temps: 2 + r() * 6, marche: 0, envie: { x: 0, z: 0, saut: false, course: false, monte: 0 }, tenu: 0, xAv: x, zAv: z, suivi: 0, posture: 0, couche: 0, repu: 0, sx, vit: 0, calme: 0, rang: null, ph: r() * 6.28, flaire: 0 };
  };
  const chiens = [
    // Le roux : chien de ferme, selle brune, poitrail blanc, queue en faucille, foulard rouge.
    faireChien({ pelage: "#b97b45", ventre: "#ecd5a6", selle: "#93602f", poitrail: "#f3e5c6", museau: "#5f4430", nez: "#1f1712", patte: "#b97b45", chaussette: "#f1e3c2", oreille: "#6d4629", foulard: "#b5342b", oreilles: "dressees", queue: "faucille", bout: "#f3e5c6", liste: true },
      [[700, 372], [640, 376], [560, 352], [470, 352], [400, 362], [330, 372], [262, 345], [215, 306]]),
    // Le noir et feu : oreilles pendantes, joues et sourcils feu, collier de cuir avec sa plaque.
    faireChien({ pelage: "#2f2823", ventre: "#2f2823", poitrail: "#eadcc0", museau: "#bc844d", nez: "#14100d", patte: "#bc844d", chaussette: "#bc844d", oreille: "#231d19", joue: "#bc844d", sourcil: "#bc844d", collier: "#6c4a29", oreilles: "tombantes", queue: "droite", bout: "#eadcc0" },
      [[296, 128], [360, 122], [420, 170], [470, 240], [520, 320], [580, 346]], 0.88),
  ];
  // Le perso vu par les chiens : où il est, à quelle vitesse il va, vers où il va. Sert à donner à chaque chien sa place derrière lui.
  const perso = { x: 0, z: 0, v: 0, cap: 0, vu: false };
  const ecart = (a) => ((a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  const suivrePerso = (dt, corps) => {
    if (!perso.vu) { perso.x = corps.x; perso.z = corps.z; perso.vu = true; }
    const dx = corps.x - perso.x, dz = corps.z - perso.z, v = Math.hypot(dx, dz) / Math.max(dt, 0.001);
    perso.x = corps.x;
    perso.z = corps.z;
    if (v > 14) { perso.v = 0; return; }
    perso.v += (v - perso.v) * Math.min(1, dt * 6);
    if (v > 0.7) perso.cap = versAngle(perso.cap, Math.atan2(dz, dx), Math.min(1, dt * 1.6));
  };
  // Chacun sa place : deux chiens se mettent de part et d'autre, derrière le perso, chacun du côté d'où il vient, et gardent leur côté.
  let nSuivants = 0;
  const repartir = () => {
    const sv = chiens.filter((q) => q.etat === "suit");
    if (!sv.length) { nSuivants = 0; return; }
    if (sv.length === nSuivants && sv.every((q) => q.rang !== null)) return;
    if (!nSuivants && perso.v < 0.5) {
      const mx = sv.reduce((s, q) => s + q.c.x, 0) / sv.length, mz = sv.reduce((s, q) => s + q.c.z, 0) / sv.length;
      perso.cap = Math.atan2(perso.z - mz, perso.x - mx);
    }
    nSuivants = sv.length;
    const derriere = perso.cap + Math.PI;
    sv.map((q) => [q, ecart(Math.atan2(q.c.z - perso.z, q.c.x - perso.x) - derriere)]).sort((a, b) => a[1] - b[1]).forEach(([q], i) => { q.rang = i - (sv.length - 1) / 2; });
  };
  const PLACE = 2.3, ECARTE = 1.6, DIST_CHIENS = 1.5;

  const majChien = (q, dt, t, corps) => {
    const dj = Math.hypot(corps.x - q.c.x, corps.z - q.c.z);
    q.g.visible = dj < 110;
    if (dj >= 110 && q.etat !== "trotte") return;
    q.temps -= dt;
    q.repu = Math.max(0, q.repu - dt);
    q.envie.x = q.envie.z = 0;
    q.envie.course = false;
    let vise = null, vit = 0;
    // Quelqu'un passe : il regarde, remue la queue ; une fois sur trois, il vient voir. Mais pas sur les planchers ni les échelles.
    if (q.etat !== "suit" && dj < 6 && !q.repu && corps.y < 1) {
      q.repu = 40;
      if (r() < 0.36) { q.etat = "suit"; q.temps = 14 + r() * 22; q.rang = null; }
    }
    if (q.etat === "suit") {
      if (dj > 34 || q.temps <= 0 || corps.y > 2) { q.etat = "trotte"; q.temps = 30; q.rang = null; } else {
        // Il rejoint sa place derrière le perso ; une fois dessus, il n'en bouge plus tant que le perso reste là.
        const a = perso.cap + Math.PI + (q.rang ?? 0) * ECARTE, px = perso.x + Math.cos(a) * PLACE, pz = perso.z + Math.sin(a) * PLACE;
        const ds = Math.hypot(px - q.c.x, pz - q.c.z);
        if (ds > (perso.v > 0.5 ? 0.5 : 1.4)) {
          vise = [px, pz];
          vit = ds > 8 ? 1 : ds > 4 ? 0.7 : ds > 2 ? 0.5 : 0.34;
        }
      }
    } else if (q.etat === "trotte") {
      const n = q.nodes[q.i];
      vise = n;
      vit = 0.42;
      if (Math.hypot(n[0] - q.c.x, n[1] - q.c.z) < 1.4 || q.temps <= 0) {
        q.i += q.sens;
        if (q.i >= q.nodes.length || q.i < 0) { q.sens = -q.sens; q.i = Math.max(0, Math.min(q.nodes.length - 1, q.i + q.sens * 2)); }
        const u = r();
        if (u < 0.3) { q.etat = "assis"; q.temps = 5 + r() * 14; } else if (u < 0.52) { q.etat = "couche"; q.temps = 12 + r() * 30; } else if (u < 0.7) { q.etat = "debout"; q.temps = 3 + r() * 5; } else q.temps = 30;
        vise = null;
      }
    } else if (q.temps <= 0) { q.etat = "trotte"; q.temps = 30; }
    // Deux chiens trop proches s'écartent ; un chien trop près du perso lui laisse la place. Un chien qui dormait là se lève pour céder.
    let sx = 0, sz = 0;
    for (const o of chiens) {
      if (o === q) continue;
      let dx = q.c.x - o.c.x, dz = q.c.z - o.c.z, d = Math.hypot(dx, dz);
      if (d >= DIST_CHIENS) continue;
      if (d < 0.03) { const a = chiens.indexOf(q) * 2.4 + 1; dx = Math.cos(a); dz = Math.sin(a); d = 1; }
      const f = (1 - Math.min(d, DIST_CHIENS) / DIST_CHIENS) * 1.5;
      sx += (dx / d) * f;
      sz += (dz / d) * f;
    }
    if (q.etat === "suit" && dj < DIST_CHIENS && dj > 0.01) {
      const f = (1 - dj / DIST_CHIENS) * 1.2;
      sx += ((q.c.x - corps.x) / dj) * f;
      sz += ((q.c.z - corps.z) / dj) * f;
    }
    const pousse = Math.hypot(sx, sz);
    if (pousse > 0.2 && (q.etat === "assis" || q.etat === "couche")) { q.etat = "debout"; q.temps = 2.5 + r() * 2; }
    if (vise) {
      const dx = vise[0] - q.c.x, dz = vise[1] - q.c.z, d = Math.hypot(dx, dz) || 1;
      q.envie.x = (dx / d) * vit;
      q.envie.z = (dz / d) * vit;
    }
    if (pousse > 0.05 && q.etat !== "assis" && q.etat !== "couche") {
      q.envie.x += sx;
      q.envie.z += sz;
      const m = Math.hypot(q.envie.x, q.envie.z);
      if (m > 1.2) { q.envie.x *= 1.2 / m; q.envie.z *= 1.2 / m; }
    }
    const em = Math.hypot(q.envie.x, q.envie.z);
    if (em > 0.08) q.a = versAngle(q.a, cap(q.envie.x, q.envie.z), Math.min(1, dt * 6));
    else if (q.etat === "suit" || (q.etat === "debout" && dj < 6)) {
      // À l'arrêt près du perso, il se tourne vers lui, doucement.
      const v = cap(corps.x - q.c.x, corps.z - q.c.z);
      if (Math.abs(ecart(v - q.a)) > 0.7) q.a = versAngle(q.a, v, Math.min(1, dt * 1.8));
    }
    pas(q.c, q.envie, solides, Math.min(dt, 0.05));
    const parcouru = Math.hypot(q.c.x - q.xAv, q.c.z - q.zAv);
    q.xAv = q.c.x;
    q.zAv = q.c.z;
    const vitesse = parcouru / Math.max(dt, 0.001);
    // Coincé contre un mur : il renonce et passe au repère suivant.
    if (vise && vitesse < 0.1) {
      q.tenu += dt;
      if (q.tenu > 1.2) {
        q.tenu = 0;
        if (q.etat === "suit") { q.etat = "assis"; q.temps = 4 + r() * 5; q.rang = null; } else { q.i = Math.max(0, Math.min(q.nodes.length - 1, q.i + q.sens)); q.a += 1; q.c.x += (r() - 0.5) * 0.4; q.c.z += (r() - 0.5) * 0.4; }
      }
    } else q.tenu = 0;
    q.calme = q.etat === "suit" && !vise && em < 0.05 ? q.calme + dt : 0;
    q.vit += (vitesse - q.vit) * Math.min(1, dt * 8);
    q.marche += Math.min(vitesse, 3.2) * dt * 7.2;

    // La posture : debout, assis, couché. On passe de l'une à l'autre sans à-coup. Un chien qui suit et attend s'assoit au bout de quelques secondes.
    const k = Math.min(1, dt * 5);
    q.posture += (((q.etat === "assis" || q.calme > 3.5) ? 1 : 0) - q.posture) * k;
    q.couche += ((q.etat === "couche" ? 1 : 0) - q.couche) * k;
    const pp = q.posture, ll = q.couche, ss = Math.max(0, 1 - pp - ll);
    const bouge = Math.min(1, q.vit * 1.5), A = bouge * ss;
    const os = Math.sin(q.marche);
    const pres = dj < 9;
    // Le tronc : assis, il se redresse en gardant la croupe au sol ; couché, il se pose sur le ventre ; au trot, il tangue et rebondit.
    const th = 0.8 * pp, co = Math.cos(th), si = Math.sin(th);
    q.b.rotation.set(0, os * 0.035 * A, th + Math.sin(q.marche * 2) * 0.025 * A);
    q.b.position.set(-0.2 - (-0.2 * co - 0.27 * si), 0.27 - pp * 0.235 - (-0.2 * si + 0.27 * co) - ll * 0.2 + Math.abs(os) * 0.022 * A, 0);
    q.tronc.scale.y = 1 + Math.sin(t * (pres ? 3.4 : 2.1) + q.ph) * 0.012 * (1 + pp + ll);
    // Les pattes : au trot, en diagonale. Le coude et le genou se plient quand la patte revient ; assis ou couché, chaque articulation prend sa place.
    for (let i = 0; i < 4; i += 1) {
      const j = q.jambes[i], devant = i < 2, ph = q.marche + (i === 0 || i === 3 ? 0 : Math.PI) + (devant ? 0 : 0.35), sn = Math.sin(ph), cs = Math.max(0, Math.cos(ph));
      if (devant) {
        j.a.rotation.z = sn * 0.55 * A - 0.8 * pp + 0.45 * ll;
        j.k.rotation.z = -cs * 0.95 * A + 0.97 * ll;
      } else {
        j.a.rotation.z = sn * 0.5 * A + 0.14 * pp + 0.28 * ll;
        j.k.rotation.z = -cs * 0.8 * A - 1.75 * pp - 1.3 * ll;
        j.o.rotation.z = -cs * 0.9 * A + 2.1 * pp + 2.31 * ll;
      }
    }
    // Il regarde celui qui passe ; il flaire le sol quand il s'arrête ; sa queue et ses oreilles disent le reste.
    q.flaire += (((q.etat === "debout" || (q.etat === "trotte" && bouge < 0.3)) && !pres ? Math.max(0, Math.sin(t * 0.9 + q.ph)) ** 0.6 : 0) - q.flaire) * Math.min(1, dt * 4);
    const veut = pres ? ecart(cap(corps.x - q.c.x, corps.z - q.c.z) - q.a) : Math.sin(t * 0.3 + q.sx) * 0.3 + Math.sin(t * 0.77 + q.ph) * 0.2;
    const bride = Math.max(-1.1, Math.min(1.1, veut));
    q.tete.rotation.y += (bride - q.tete.rotation.y) * Math.min(1, dt * 5);
    const dors = 0.5 + 0.5 * Math.sin(t * 0.07 + q.ph);
    q.tete.rotation.z = ss * (-0.08 - 0.1 * bouge - 0.7 * q.flaire + Math.sin(t * 1.3) * 0.02) - 0.7 * pp + ll * (0.2 - 0.5 * dors * dors);
    q.tete.rotation.x = pres ? Math.sin(t * 0.8 + q.ph) * 0.12 : 0;
    const vif = pres ? 1 : 0;
    q.queue.rotation.y = Math.sin(t * (vif ? 14 : bouge > 0.2 ? 6 : 2) + q.ph) * (vif ? 0.55 : bouge > 0.2 ? 0.2 : 0.1);
    q.queue.rotation.z = ss * (vif ? -0.35 : 0.35 - 0.55 * bouge) - 0.2 * pp + 0.6 * ll;
    q.queue2.rotation.z = (q.pal.queue === "faucille" ? -0.7 : -0.12) * (ss + 0.3 * pp) + Math.sin(t * 5 + q.ph) * 0.06 * vif;
    // Les oreilles : dressées quand on les regarde, couchées au trot, pendantes qui ballottent.
    for (let i = 0; i < 2; i += 1) {
      const s = i === 0 ? 1 : -1, o = q.oreilles[i];
      if (q.pal.oreilles === "tombantes") {
        o.rotation.set(s * (0.32 + (vif ? 0.12 : 0)), 0, 0.1 + Math.sin(q.marche + i) * 0.18 * A + (vif ? -0.25 : 0));
      } else {
        o.rotation.set(s * (0.38 - (vif ? 0.2 : 0)), 0, (vif ? 0.1 : 0.3) + 0.55 * A + 0.15 * ll);
      }
    }
    q.langue.visible = bouge > 0.45 || (q.etat === "suit" && dj < 8);
    if (q.langue.visible) q.langue.scale.set(1, 1 + Math.sin(t * 13) * 0.35, 1);
    q.g.position.set(q.c.x, q.c.yVu ?? q.c.y, q.c.z);
    q.g.rotation.y = q.a;
  };

  // ---------------------------------------------------------------- les corbeaux, sur les poteaux et le faîte de la grange
  const corpsC = fondre([
    [SP, "#1f1d22", [0, 0, 0], [0, 0, 0.14], [0.13, 0.075, 0.07]],
    [SP, "#1f1d22", [0.115, 0.05, 0], [0, 0, 0], [0.052, 0.05, 0.046]],
    [CO, "#2d2a26", [0.175, 0.045, 0], [0, 0, -Math.PI / 2], [0.016, 0.06, 0.014]],
    [BO, "#17151a", [-0.17, -0.03, 0], [0, 0, 0.12], [0.15, 0.012, 0.06]],
    [CY, "#17151a", [0.0, -0.09, 0.025], [0, 0, 0], [0.007, 0.07, 0.007]],
    [CY, "#17151a", [0.0, -0.09, -0.025], [0, 0, 0], [0.007, 0.07, 0.007]],
  ]);
  const aile = fondre([[BO, "#17151a", [0, 0, 0.14], [0, 0, 0], [0.11, 0.01, 0.26]]]);
  const G0 = P.GRANGE;
  const perchoirs = [
    ...P.POTEAUX.map((c) => { const [x, z] = M(c.x, c.y); return [x, P.HAUT_POTEAU + 0.13, z]; }),
    [G0.x0 + 3, G0.hFaite + 0.13, G0.zc], [G0.x0 + 8, G0.hFaite + 0.13, G0.zc], [G0.x1 - 4, G0.hFaite + 0.13, G0.zc],
  ];
  const corbeaux = [0, 2, 3, 5, 7, 9].map((i, n) => {
    const g = new THREE.Group();
    piece(corpsC, g);
    const ailes = [1, -1].map((s) => {
      const m = piece(aile, g);
      m.position.set(0, 0.035, 0.03 * s);
      m.scale.z = s;
      m.visible = false;
      return m;
    });
    g.scale.setScalar(1.25);
    racine.add(g);
    const p = perchoirs[i % perchoirs.length];
    g.position.set(p[0], p[1], p[2]);
    return { g, ailes, p, a: r() * 6.28, vole: false, u: 0, de: p, vers: p, milieu: p, duree: 1, attend: 15 + r() * 90, tourne: 2 + r() * 6, n };
  });
  const majCorbeau = (q, dt, t, corps) => {
    if (q.vole) {
      q.u += dt / q.duree;
      const u = Math.min(1, q.u), i = 1 - u;
      const x = i * i * q.de[0] + 2 * i * u * q.milieu[0] + u * u * q.vers[0];
      const y = i * i * q.de[1] + 2 * i * u * q.milieu[1] + u * u * q.vers[1];
      const z = i * i * q.de[2] + 2 * i * u * q.milieu[2] + u * u * q.vers[2];
      q.a = versAngle(q.a, cap(x - q.g.position.x, z - q.g.position.z), Math.min(1, dt * 5));
      q.g.position.set(x, y, z);
      q.g.rotation.set(0, q.a, 0);
      const bat = Math.sin(t * 15 + q.n) * 0.75 * (u > 0.82 ? 0.6 : 1) + 0.1;
      q.ailes[0].rotation.x = -bat;
      q.ailes[1].rotation.x = bat;
      if (u >= 1) {
        q.vole = false;
        q.p = q.vers;
        for (const a of q.ailes) a.visible = false;
        q.attend = 25 + r() * 120;
      }
      return;
    }
    q.attend -= dt;
    q.tourne -= dt;
    if (q.tourne <= 0) { q.tourne = 1.2 + r() * 6; q.a += (r() - 0.5) * 2.4; q.g.rotation.y = q.a; }
    const dj = Math.hypot(corps.x - q.p[0], corps.z - q.p[2]);
    if (q.attend <= 0 || (dj < 5 && corps.y > q.p[1] - 10)) {
      const libres = perchoirs.filter((p) => p !== q.p && !corbeaux.some((c) => c.p === p || c.vers === p));
      if (!libres.length) { q.attend = 20; return; }
      const v = libres[Math.floor(r() * libres.length)];
      q.de = [q.g.position.x, q.g.position.y, q.g.position.z];
      q.vers = v;
      const L = Math.hypot(v[0] - q.de[0], v[2] - q.de[2]);
      q.milieu = [(q.de[0] + v[0]) / 2 + (r() - 0.5) * L * 0.4, Math.max(q.de[1], v[1]) + 6 + L * 0.1, (q.de[2] + v[2]) / 2 + (r() - 0.5) * L * 0.4];
      q.duree = Math.max(3, L / 8);
      q.u = 0;
      q.vole = true;
      for (const a of q.ailes) a.visible = true;
    }
  };

  // ---------------------------------------------------------------- le vent : le linge, l'enseigne
  const toiles = [], balances = [];
  scene.traverse((o) => {
    if (o.userData.toile) {
      const q = o.geometry.attributes.position;
      o.getWorldPosition(v1);
      toiles.push({ m: o, q, x0: Float32Array.from({ length: q.count }, (_, i) => q.getX(i)), y0: Float32Array.from({ length: q.count }, (_, i) => q.getY(i)), z0: Float32Array.from({ length: q.count }, (_, i) => q.getZ(i)), l: o.geometry.parameters?.width ?? o.userData.toile.l, h: o.geometry.parameters?.height ?? o.userData.toile.h, ph: toiles.length * 1.37, wx: v1.x, wz: v1.z });
    }
    if (o.userData.balance) balances.push({ o, ph: balances.length * 2.1 });
  });
  const vent = (t) => 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 0.31 + Math.sin(t * 0.12) * 2.2)) ** 2;
  const majVent = (t, corps) => {
    const w = vent(t);
    for (const c of toiles) {
      if (Math.hypot(c.wx - corps.x, c.wz - corps.z) > 60) continue;
      for (let i = 0; i < c.q.count; i += 1) {
        const u = c.x0[i] / c.l + 0.5, v = (c.h / 2 - c.y0[i]) / c.h;
        const a = Math.pow(Math.max(0, v), 1.25) * (0.035 + 0.17 * w);
        const s = Math.sin(t * 3.1 + u * 6 + c.ph) + 0.55 * Math.sin(t * 6.7 + u * 13 + c.ph * 2);
        c.q.setZ(i, c.z0[i] + a * s + a * 0.75 * w);
        c.q.setY(i, c.y0[i] + a * a * 0.9 * w);
      }
      c.q.needsUpdate = true;
      c.m.geometry.computeVertexNormals();
    }
    for (const b of balances) b.o.rotation.x = (Math.sin(t * 1.7 + b.ph) * 0.05 + Math.sin(t * 3.3 + b.ph) * 0.012) * (0.35 + w) + 0.04 * w;
  };

  return {
    chiens,
    poules,
    cochons,
    corbeaux,
    maj(dt, now, corps) {
      const t = now / 1000, d = Math.min(dt, 0.1);
      for (const q of poules) majPoule(q, d, t, corps);
      for (const q of cochons) majCochon(q, d, t, corps);
      suivrePerso(d, corps);
      repartir();
      for (const q of chiens) majChien(q, d, t, corps);
      for (const q of corbeaux) majCorbeau(q, d, t, corps);
      majVent(t, corps);
    },
  };
}
