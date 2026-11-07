/* Armadillo en 3D — l'étage d'une pièce : le plancher et sa trémie, le vrai escalier, les murs du haut et leurs fenêtres, les cloisons et leurs portes, les meubles.
   Tout ce qui est en haut disparaît quand on est en bas : on voit la pièce où l'on est. Dès qu'on monte, ça revient.
   Les données sont dans interieurs-plan.js (p.etage), ce fichier ne fait que les dessiner. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";
import { Fabrique, nouvellesMatieres } from "./fabrique.js";
import * as Mo from "./mobilier.js";
import { papier, leDehors, lames } from "./saloon-dedans.js";
import { trouEtage, murHaut, marchesEtage, nbMarches } from "./interieurs-plan.js";

const rectM = (x1, z1, x2, z2) => [[x1, z1], [x2, z1], [x2, z2], [x1, z2]];
const bandeM = (a, b, e) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * e, nz = ((b[0] - a[0]) / l) * e;
  return [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
};

function meuble(F, m, H) {
  const { t, x, z, a = 0 } = m;
  if (t === "lit") Mo.lit(F, x, z, a, { y: H, couv: m.couv });
  else if (t === "commode") Mo.commode(F, x, z, a, { y: H });
  else if (t === "chaise") Mo.chaise(F, x, z, a, { y: H });
  else if (t === "caisse") Mo.caisseB(F, x, H, z, m.s ?? 0.75, a);
  else if (t === "tonneau") Mo.tonneauB(F, x, H, z, {});
  else if (t === "poele") Mo.poeleVentru(F, x, z, { y: H, tuyau: 2 });
  else if (t === "table") {
    Mo.tablePoker(F, x, z, { y: H, r: 0.62, tapis: m.tapis ?? "#4a2c18", c: "#4c2d18" });
    Mo.surLaTable(F, x, z, { y: H, cartes: false, joueurs: 2, r: 0.42 });
  } else if (t === "tapis") {
    F.boite("mat", m.w, 0.012, m.d, { x, y: H + 0.009, z, ry: a, c: m.c ?? "#6a3a2a", ch: 0.002 });
    F.boite("mat", m.w - 0.24, 0.013, m.d - 0.24, { x, y: H + 0.01, z, ry: a, c: m.c2 ?? "#4a2a24", ch: 0.002 });
  } else if (t === "bureau") {
    F.dans(x, H, z, 0, a, 0);
    F.boite("bois", 1.7, 0.05, 0.84, { y: 0.8, c: "#6d4326", ch: 0.012 });
    F.boite("bois", 0.5, 0.74, 0.74, { x: -0.56, y: 0.39, c: "#54321d", ch: 0.012 });
    F.boite("bois", 0.5, 0.74, 0.74, { x: 0.56, y: 0.39, c: "#54321d", ch: 0.012 });
    for (const s of [-1, 1]) for (let k = 0; k < 3; k += 1) F.boite("bois", 0.42, 0.2, 0.02, { x: s * 0.56, y: 0.17 + k * 0.23, z: -0.37, c: "#6d4326", ch: 0.006 });
    F.boite("mat", 0.5, 0.012, 0.36, { x: 0.25, y: 0.83, c: "#e0d6bc", ch: 0.002 });
    F.boite("cuir", 0.28, 0.04, 0.2, { x: -0.4, y: 0.845, ry: 0.2, c: "#3a1e12", ch: 0.006 });
    F.sors();
  } else if (t === "armoire") {
    F.dans(x, H, z, 0, a, 0);
    F.boite("bois", 1.2, 2.1, 0.52, { y: 1.05, c: "#4c2d18", fil: "y", ch: 0.018 });
    F.boite("bois", 1.28, 0.08, 0.58, { y: 2.13, c: "#5e3b1f", ch: 0.018 });
    for (const s of [-1, 1]) {
      F.boite("bois", 0.54, 1.82, 0.02, { x: s * 0.29, y: 1.1, z: 0.265, c: "#5e3b1f", fil: "y", ch: 0.006 });
      F.boule("laiton", 0.014, { x: s * 0.06, y: 1.1, z: 0.285, c: "#d8b24e", segs: 4 });
    }
    F.sors();
  } else if (t === "rayons") {
    F.dans(x, H, z, 0, a, 0);
    const W = m.w ?? 2.4;
    for (let k = 0; k < 5; k += 1) F.boite("bois", W, 0.04, 0.42, { y: 0.1 + k * 0.48, c: "#54321d", ch: 0.006 });
    for (const s of [-1, 0, 1]) F.boite("bois", 0.05, 2.1, 0.44, { x: (s * W) / 2, y: 1.05, c: "#3b2214", fil: "y", ch: 0.006 });
    for (let k = 0; k < 4; k += 1) {
      let u = -W / 2 + 0.08, n = k * 5 + 1;
      while (u < W / 2 - 0.12) {
        n = (n * 7 + 3) % 23;
        const l = 0.05 + (n % 3) * 0.02, h2 = 0.26 + (n % 5) * 0.025;
        if (Math.abs(u) > 0.03) F.boite("cuir", l, h2, 0.26, { x: u + l / 2, y: 0.12 + k * 0.48 + h2 / 2, z: 0.02, c: ["#5a2a20", "#3a2a1c", "#2a3a2c", "#6a5230", "#2c2c3a"][n % 5], ch: 0.004 });
        u += l + 0.008;
      }
    }
    F.sors();
  } else if (t === "sacs") {
    for (const [dx, dz, y] of [[-0.3, 0, 0.17], [0.3, 0, 0.17], [0, 0.26, 0.17], [0, -0.1, 0.46]]) F.boule("toile", 0.26, { x: x + dx, y: H + y, z: z + dz, c: "#b5a27c", sx: 1.3, sy: 0.72, sz: 0.86, segs: 9 });
  } else if (t === "coffre") {
    F.boite("bois", 0.9, 0.5, 0.52, { x, y: H + 0.25, z, ry: a, c: "#6d4326", ch: 0.02 });
    F.boite("fer", 0.92, 0.04, 0.54, { x, y: H + 0.42, z, ry: a, c: "#2b2c30", ch: 0.004 });
  } else throw new Error(`meuble d'étage inconnu : ${t}`);
}

/* Ajoute à la pièce ce qu'il y a au-dessus. Renvoie la matière du jour (celle des fenêtres), à régler selon l'heure. */
export function ajouterEtage(p, { scene, occultants, lampes }) {
  const e = p.etage, H = e.h, HM = H + 2.9, { w, d } = p;
  const tP = papier(e.papier[0], e.papier[1]);
  const tJour = leDehors();
  const jour = new THREE.MeshBasicMaterial({ color: "#ffffff", map: tJour });
  const grain = K.grainBois();
  const groupes = [];
  const nouveau = (poly, h, extra = {}) => {
    const q = { F: new Fabrique(), poly, h, mats: nouvellesMatieres(), legers: [], ...extra };
    q.mats.papier = K.toon("#ffffff", { map: tP, vertexColors: true, rugueux: 0.86, encreOk: 0.4, pied: 0, garde: 1 });
    q.mats.plancher = K.toon("#ffffff", { vertexColors: true, map: grain.map, relief: grain.relief, rugueux: 0.46, encreOk: 0.42, pied: 0 });
    groupes.push(q);
    return q;
  };
  const habille = (F, ua, ub, y0, y1) => {
    const L = ub - ua, xm = (ua + ub) / 2;
    if (L < 0.02) return;
    const b = (a, c, fn) => { const y2 = Math.max(a, y0), y3 = Math.min(c, y1); if (y3 - y2 > 0.004) fn(y2, y3); };
    b(H, H + 0.14, (c, g) => F.boite("bois", L, g - c, 0.05, { x: xm, y: (c + g) / 2, z: 0.03, c: "#3a2214", ch: 0.006 }));
    b(H + 0.14, H + 0.92, (c, g) => {
      F.boite("bois", L, g - c, 0.03, { x: xm, y: (c + g) / 2, z: 0.016, c: "#54392a", fil: "y", ch: 0.004 });
      for (let u = Math.ceil(ua / 0.78) * 0.78; u < ub; u += 0.78) F.boite("bois", 0.05, g - c, 0.02, { x: u, y: (c + g) / 2, z: 0.038, c: "#3a2214", fil: "y", ch: 0.004 });
    });
    b(H + 0.92, H + 0.98, (c, g) => F.boite("bois", L, g - c, 0.07, { x: xm, y: (c + g) / 2, z: 0.03, c: "#6d4a30", ch: 0.012 }));
    b(H + 0.98, HM - 0.14, (c, g) => F.quad("papier", [ua, c, 0.012], [ub, c, 0.012], [ub, g, 0.012], [ua, g, 0.012], "#ffffff", [[ua, c], [ub, c], [ub, g], [ua, g]]));
    b(HM - 0.14, HM, (c, g) => F.boite("bois", L, g - c, 0.1, { x: xm, y: (c + g) / 2, z: 0.05, c: "#3a2214", ch: 0.018 }));
  };

  /* ---- Les marches : elles restent quand on est en bas ; on voit où ça monte. Elles sont un escalier qui se coupe (scene.js, efface) : de haut, en
     cavalière, la volée cachait le coin sous le palier (à l'hôtel, le perso qui longe le mur de l'ouest, derrière elle). Elle se coupe à la hanche du
     bas, en gardant ses premières marches ; jamais quand on est dessus ou au pied. */
  const socle = new Fabrique();
  const { esc } = e;
  const n = nbMarches(e);
  const qEsc = nouveau(rectM(Math.min(esc.x1, esc.x2), Math.min(esc.z0, esc.z1), Math.max(esc.x1, esc.x2), Math.max(esc.z0, esc.z1)), H + 0.1, { escalier: true, coupeMin: 0.9 });
  Mo.escalier(qEsc.F, esc.x1, esc.x2, esc.z0, esc.z1, 0, H, n, { c: "#6d4326", rampe: false });
  void marchesEtage;
  (esc.cotes || [1, 1]).forEach((c, s) => {
    if (!c) return;
    const x = s ? esc.x2 + 0.03 : esc.x1 - 0.03;
    const q = nouveau(bandeM([x, esc.z0], [x, esc.z1], 0.14), H + 1.1);
    Mo.escalier(q.F, esc.x1, esc.x2, esc.z0, esc.z1, 0, H, n, { c: "#6d4326", cotes: s ? [0, 1] : [1, 0], marches: false });
  });

  // ---- Le plancher, troué : il porte tout ce qui est en haut.
  const T = trouEtage(p);
  const qP = nouveau(rectM(-w / 2, -d / 2, w / 2, d / 2), H - 0.02, { sous: true });
  const coul = e.plancher ?? [0.3, 0.19, 0.11];
  for (const [x1, z1, x2, z2] of T.morceaux) {
    lames(qP.F, rectM(x1, z1, x2, z2), H, coul, "z");
    qP.F.boite("bois", x2 - x1, 0.22, z2 - z1, { x: (x1 + x2) / 2, y: H - 0.13, z: (z1 + z2) / 2, c: "#3a2616", ch: 0.004 });
  }
  for (const [a, b] of e.gardes || []) Mo.balustrade(qP.F, a, b, H, { debut: true, fin: true });
  /* Une armoire, des rayons : chacun son groupe, qui se coupe à sa base quand il cache le perso (de haut, une armoire de 2 m cache quatre mètres
     de plancher derrière elle) ; une lampe pendue s'en va (efface, o.suspendu). Tous partent avec l'étage quand on est en bas (dessusDe). */
  for (const m of e.meubles) {
    if (m.t !== "armoire" && m.t !== "rayons") { meuble(qP.F, m, H); continue; }
    const [lw, ld] = m.t === "armoire" ? [1.3, 0.6] : [(m.w ?? 2.4) + 0.06, 0.46], a = m.a ?? 0, c = Math.cos(a), s = Math.sin(a);
    const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [m.x + (u * lw * c + v * ld * s) / 2, m.z + (-u * lw * s + v * ld * c) / 2]);
    meuble(nouveau(coins, H + 2.4, { dessusDe: H }).F, m, H);
  }
  for (const [x, z] of e.lampes || []) {
    const qL = nouveau(rectM(x - 0.4, z - 0.4, x + 0.4, z + 0.4), HM + 0.1, { dessusDe: H, suspendu: [H + 2, HM] });
    Mo.lampeSuspendue(qL.F, x, H + 2.25, z, { abat: "#6d4a30", haut: 0.5, large: 0.2 });
    lampes.push({ x, y: H + 1.9, z, r: 6, c: [1, 0.72, 0.42], i: 2.1, phase: 30 + x });
  }

  // ---- Les murs du haut : ils ne sont là que si l'on y est.
  const COTES = [[[-w / 2, -d / 2], [w / 2, -d / 2]], [[w / 2, -d / 2], [w / 2, d / 2]], [[w / 2, d / 2], [-w / 2, d / 2]], [[-w / 2, d / 2], [-w / 2, -d / 2]]];
  COTES.forEach(([a, b], i) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), th = Math.atan2(-dz, dx);
    const nx = -dz / L, nz = dx / L;
    const q = nouveau(bandeM(a, b, 0.4), HM + 2, { dessusDe: H, dos: { x: a[0], z: a[1], nx, nz } });
    const F = q.F;
    /* Les fenêtres de ce mur, et ses portes (sur le balcon) : [mur, place depuis le premier bout, largeur, appui, linteau], l'appui et le linteau
       comptés depuis le plancher du haut, tels que dans la façade (interieurs-plan.js, ouverturesPiece). Sans largeur ni hauteur, une fenêtre ordinaire. */
    const fen = [...(e.fenetres || []).map((f) => [f, false]), ...(e.portes || []).map((f) => [f, true])].filter(([f]) => f[0] === i).sort(([f1], [f2]) => f1[1] - f2[1]);
    F.dans(a[0], 0, a[1], 0, th, 0);
    let u = 0;
    const plein = (ua, ub, y0, y1) => {
      if (y1 - y0 < 0.002 || ub - ua < 0.002) return;
      F.boite("bois", ub - ua, y1 - y0, 0.2, { x: (ua + ub) / 2, y: (y0 + y1) / 2, z: -0.1, c: "#3a2616", fil: "y", ch: 0.002 });
      habille(F, ua, ub, y0, y1);
    };
    for (const [f, porte] of fen) {
      const uf = f[1], LF = f[2] ? f[2] - 0.1 : 0.8, Y0 = porte ? H : H + (f[3] ?? 0.92), Y1 = Math.min(HM - 0.2, H + (f[4] ?? 2.2));
      plein(u, uf - LF / 2, H, HM);
      plein(uf - LF / 2, uf + LF / 2, H, Y0);
      plein(uf - LF / 2, uf + LF / 2, Y1, HM);
      u = uf + LF / 2;
      /* Le chambranle avance d'un centimètre dans le jour, le linteau descend d'autant : posés au ras du mur, leurs faces tombaient pile sur la tranche
         du mur, et les deux se disputaient chaque pixel ; d'une image à l'autre, le cadre grésillait (capture 58). */
      for (const s of [-1, 1]) {
        F.boite("bois", 0.09, Y1 - Y0 + 0.1, 0.26, { x: uf + s * (LF / 2 + 0.035), y: (Y0 + Y1) / 2, z: -0.04, c: "#6d4a30", fil: "y", ch: 0.01 });
        F.boite("mat", 0.2, Y1 - Y0 + 0.2, 0.03, { x: uf + s * (LF / 2 + 0.04), y: (Y0 + Y1) / 2 - 0.02, z: 0.1, c: e.rideau ?? "#7c2a24", ch: 0.012 });
      }
      F.boite("bois", LF + 0.24, 0.12, 0.28, { x: uf, y: Y1 + 0.05, z: -0.04, c: "#6d4a30", ch: 0.014 });
      // Une porte : pas d'appui, un battant plein jusqu'à mi-hauteur, vitré au-dessus. Elle reste fermée : le balcon est dehors.
      const yv = porte ? H + 1.05 : Y0;
      if (porte) {
        F.boite("bois", LF, yv - H, 0.06, { x: uf, y: (H + yv) / 2, z: -0.07, c: "#5c3a22", fil: "y", ch: 0.008 });
        F.boite("bois", LF - 0.2, yv - H - 0.3, 0.02, { x: uf, y: (H + yv) / 2, z: -0.035, c: "#6d4a30", ch: 0.004 });
        F.boite("laiton", 0.05, 0.05, 0.05, { x: uf + LF / 2 - 0.1, y: H + 1.05, z: -0.02, c: "#d8b24e", ch: 0.003 });
      } else F.boite("bois", LF + 0.2, 0.06, 0.3, { x: uf, y: Y0 - 0.02, z: -0.02, c: "#7a5636", ch: 0.012 });
      F.boite("bois", 0.026, Y1 - yv, 0.03, { x: uf, y: (yv + Y1) / 2, z: -0.1, c: "#6d4a30", fil: "y", ch: 0.003 });
      F.boite("bois", LF, 0.026, 0.03, { x: uf, y: (yv + Y1) / 2, z: -0.1, c: "#6d4a30", ch: 0.003 });
      F.boite("laiton", LF + 0.6, 0.02, 0.02, { x: uf, y: Y1 + 0.16, z: 0.1, c: "#b09a68", ch: 0.003 });
      // Le jour, et ce qu'il projette dans la chambre.
      const cx = a[0] + (dx / L) * uf, cz = a[1] + (dz / L) * uf, ym = (yv + Y1) / 2;
      const ge = new THREE.PlaneGeometry(LF + 0.06, Y1 - yv + 0.06);
      const uvs = ge.attributes.uv, u0 = ((i * 0.37 + uf * 0.083) % 0.8) + 0.02;
      for (let k = 0; k < uvs.count; k += 1) uvs.setXY(k, u0 + uvs.getX(k) * ((LF + 0.06) / 11), 0.42 + uvs.getY(k) * ((Y1 - yv + 0.06) / 5.5));
      const pl = new THREE.Mesh(ge, jour);
      pl.position.set(cx - nx * 0.17, ym, cz - nz * 0.17);
      pl.rotation.y = Math.atan2(nx, nz);
      scene.add(pl);
      q.legers.push(pl);
      lampes.push({ x: cx + nx * 0.04, y: ym, z: cz + nz * 0.04, n: [nx, 0, nz], hl: LF / 2, hh: (Y1 - yv) / 2, nx: 2, ny: 2, recul: 2.2, r: 8.5, c: [1, 0.84, 0.6], i: 3.0, phase: -1 });
    }
    plein(u, L, H, HM);
    F.sors();
  });

  // ---- Les cloisons, habillées des deux côtés, avec leurs portes.
  for (const [x1, z1, x2, z2, portes] of e.cloisons || []) {
    const a = [x1, z1], b = [x2, z2];
    const dx = x2 - x1, dz = z2 - z1, L = Math.hypot(dx, dz), th = Math.atan2(-dz, dx);
    const q = nouveau(bandeM(a, b, 0.14), HM, { dessusDe: H });
    const F = q.F;
    F.dans(x1, 0, z1, 0, th, 0);
    const plein = (ua, ub) => {
      if (ub - ua < 0.02) return;
      F.boite("bois", ub - ua, HM - H, 0.1, { x: (ua + ub) / 2, y: (H + HM) / 2, c: "#54392a", fil: "y", ch: 0.004 });
      F.dans(0, 0, 0.05, 0, 0, 0); habille(F, ua, ub, H, HM); F.sors();
      F.dans(0, 0, -0.05, 0, Math.PI, 0); habille(F, -ub, -ua, H, HM); F.sors();
    };
    let u = 0;
    for (const t of [...portes].sort((p1, p2) => p1 - p2)) {
      plein(u, t - 0.5);
      F.boite("bois", 1.0, HM - (H + 2.22), 0.1, { x: t, y: (H + 2.22 + HM) / 2, c: "#54392a", ch: 0.004 });
      for (const s of [-0.52, 0.52]) F.boite("bois", 0.09, 2.26, 0.17, { x: t + s, y: H + 1.13, c: "#3a2214", fil: "y", ch: 0.01 });
      F.boite("bois", 1.14, 0.12, 0.17, { x: t, y: H + 2.27, c: "#3a2214", ch: 0.012 });
      u = t + 0.5;
    }
    plein(u, L);
    F.sors();
  }

  scene.add(socle.finir());
  for (const q of groupes) {
    const gr = q.F.finir(null, q.mats);
    scene.add(gr);
    occultants.push({ groupe: gr, poly: q.poly, h: q.h, sous: q.sous, dos: q.dos, dessusDe: q.dessusDe, escalier: q.escalier, suspendu: q.suspendu, coupeMin: q.coupeMin ?? (q.dessusDe !== undefined ? q.dessusDe + 0.5 : undefined), opacite: 1, vise: 1, matieres: Object.values(q.mats), legers: q.legers });
  }
  void murHaut;
  return { jour, H };
}
