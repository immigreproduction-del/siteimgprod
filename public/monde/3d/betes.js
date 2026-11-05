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
    couleur.set(c);
    const a = h.attributes.position, n = h.attributes.normal;
    for (let i = 0; i < a.count; i += 1) {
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
  const PLUMES = [["#d9c7a1", "#c4ae84", "#a58a60"], ["#8b5a33", "#6f4526", "#2c2420"], ["#3a2f28", "#2a221d", "#4c5a44"], ["#e6e0d0", "#cfc8b6", "#b5ae9c"]];
  const corpsPoule = PLUMES.map(([a, b, c]) => fondre([
    [SP, a, [0, 0.2, 0], [0, 0, 0], [0.155, 0.115, 0.1]],
    [SP, b, [-0.015, 0.215, 0.085], [0, 0, 0.12], [0.095, 0.06, 0.02]],
    [SP, b, [-0.015, 0.215, -0.085], [0, 0, 0.12], [0.095, 0.06, 0.02]],
    [CO, c, [-0.165, 0.29, 0], [0, 0, 0.75], [0.065, 0.17, 0.04]],
    [CY, "#c28a2c", [0.01, 0.055, 0.04], [0, 0, 0], [0.008, 0.11, 0.008]],
    [CY, "#c28a2c", [0.01, 0.055, -0.04], [0, 0, 0], [0.008, 0.11, 0.008]],
  ]));
  const tetePoule = PLUMES.map(([a]) => fondre([
    [CY, a, [0.02, 0.04, 0], [0, 0, -0.4], [0.036, 0.1, 0.036]],
    [SP, a, [0.05, 0.11, 0], [0, 0, 0], [0.05, 0.05, 0.044]],
    [CO, "#c28a2c", [0.105, 0.105, 0], [0, 0, -Math.PI / 2], [0.016, 0.045, 0.016]],
    [SP, "#a8312a", [0.05, 0.165, 0], [0, 0, 0], [0.032, 0.022, 0.012]],
    [SP, "#a8312a", [0.078, 0.07, 0], [0, 0, 0], [0.012, 0.02, 0.012]],
  ]));
  const poules = [];
  const lieuxPoules = P.BAZAR.filter((c) => c.t === "poule").map((c) => [c.x, c.y]).concat([[484, 150], [452, 172], [226, 108], [214, 96]]);
  for (const [px, py] of lieuxPoules) {
    const [x, z] = M(px, py), k = Math.floor(r() * PLUMES.length);
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = r() * 6.28;
    piece(corpsPoule[k], g);
    const tete = piece(tetePoule[k], g, false);
    tete.position.set(0.12, 0.24, 0);
    racine.add(g);
    poules.push({ g, tete, x, z, hx: x, hz: z, a: g.rotation.y, etat: "picore", temps: r() * 4, pique: r(), bas: 0, cx: x, cz: z, vu: true, regard: 0, regardVise: 0 });
  }
  const majPoule = (q, dt, t, corps) => {
    const dj = Math.hypot(corps.x - q.x, corps.z - q.z);
    q.g.visible = dj < 70;
    if (dj >= 70) return;
    if (dj < 1.7 && q.etat !== "fuit") {
      q.etat = "fuit";
      q.temps = 0.7 + r() * 0.6;
      const a = Math.atan2(q.z - corps.z, q.x - corps.x) + (r() - 0.5) * 1.1;
      q.cx = q.x + Math.cos(a) * 4;
      q.cz = q.z + Math.sin(a) * 4;
    }
    q.temps -= dt;
    let v = 0, y = 0;
    if (q.etat === "picore") {
      q.pique -= dt;
      if (q.pique <= 0) { q.pique = 0.4 + r() * 1.3; q.bas = 1; q.regardVise = (r() - 0.5) * 1.2; }
      q.bas = Math.max(0, q.bas - dt * 5.5);
      q.regard += (q.regardVise - q.regard) * Math.min(1, dt * 9);
      q.tete.rotation.set(0, q.regard * (1 - q.bas), -1.3 * Math.sin(Math.PI * q.bas));
      if (q.temps <= 0) {
        for (let i = 0; i < 6; i += 1) {
          const a = r() * 6.28, d = 1 + r() * 5, x = q.hx + Math.cos(a) * d, z = q.hz + Math.sin(a) * d;
          if (libre(x, z, 0.3)) { q.cx = x; q.cz = z; q.etat = "marche"; q.temps = 6; break; }
        }
        if (q.etat === "picore") q.temps = 2;
      }
    } else {
      const fuit = q.etat === "fuit";
      v = fuit ? 2.7 : 0.6;
      const dx = q.cx - q.x, dz = q.cz - q.z, d = Math.hypot(dx, dz) || 1;
      const nx = q.x + (dx / d) * v * dt, nz = q.z + (dz / d) * v * dt;
      if (libre(nx, nz, 0.15)) { q.x = nx; q.z = nz; } else q.temps = Math.min(q.temps, 0.1);
      q.a = versAngle(q.a, cap(dx, dz), Math.min(1, dt * 9));
      // La tête qui avance et recule à chaque pas ; quand elle court, elle saute un peu.
      q.tete.rotation.set(0, 0, -0.12 + Math.sin(t * (fuit ? 17 : 9)) * (fuit ? 0.1 : 0.24));
      y = Math.abs(Math.sin(t * (fuit ? 15 : 9))) * (fuit ? 0.07 : 0.012);
      if (d < 0.15 || q.temps <= 0) { q.etat = "picore"; q.temps = 1.5 + r() * 5; }
    }
    q.g.position.set(q.x, hauteurFine(q.x, q.z) + y, q.z);
    q.g.rotation.y = q.a;
    q.g.rotation.x = v ? Math.sin(t * 9) * 0.05 : 0;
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
  const faireChien = (c, cMuseau, cOreille, chaine, sx = 1) => {
    const g = new THREE.Group();
    const b = new THREE.Group();
    g.add(b);
    g.scale.setScalar(sx);
    piece(fondre([
      [SP, c, [0, 0.37, 0], [0, 0, 0], [0.3, 0.125, 0.105]],
      [SP, c, [0.17, 0.39, 0], [0, 0, 0], [0.145, 0.14, 0.11]],
      [SP, c, [-0.18, 0.39, 0], [0, 0, 0], [0.12, 0.115, 0.1]],
    ]), b);
    const geoPatte = fondre([[CY, c, [0, -0.13, 0], [0, 0, 0], [0.026, 0.26, 0.026]], [SP, cMuseau, [0.012, -0.26, 0], [0, 0, 0], [0.034, 0.018, 0.026]]]);
    const pattes = [[0.2, 0.07], [0.2, -0.07], [-0.2, 0.07], [-0.2, -0.07]].map(([x, z]) => {
      const m = piece(geoPatte, b);
      m.position.set(x, 0.3, z);
      return m;
    });
    const tete = piece(fondre([
      [CY, c, [0.04, 0.04, 0], [0, 0, -0.75], [0.052, 0.17, 0.052]],
      [SP, c, [0.11, 0.11, 0], [0, 0, 0], [0.085, 0.07, 0.066]],
      [SP, cMuseau, [0.195, 0.09, 0], [0, 0, -0.1], [0.07, 0.033, 0.033]],
      [SP, "#17110d", [0.262, 0.1, 0], [0, 0, 0], [0.016, 0.014, 0.014]],
      [CO, cOreille, [0.07, 0.175, 0.05], [0.25, 0, 0.3], [0.03, 0.085, 0.018]],
      [CO, cOreille, [0.07, 0.175, -0.05], [-0.25, 0, 0.3], [0.03, 0.085, 0.018]],
      [SP, "#17110d", [0.165, 0.135, 0.05], [0, 0, 0], [0.012, 0.012, 0.012]],
      [SP, "#17110d", [0.165, 0.135, -0.05], [0, 0, 0], [0.012, 0.012, 0.012]],
    ]), b, false);
    tete.position.set(0.27, 0.45, 0);
    const queue = piece(fondre([[CY, c, [-0.08, 0.09, 0], [0, 0, 0.75], [0.018, 0.25, 0.018]]]), b, false);
    queue.position.set(-0.28, 0.44, 0);
    racine.add(g);
    const nodes = chaine.map(([x, y]) => M(x, y));
    const [x, z] = nodes[0];
    const corps = creerCorps(x, z);
    corps.y = hauteurFine(x, z);
    return { g, b, pattes, tete, queue, c: corps, nodes, i: 0, sens: 1, a: 0, etat: "assis", temps: 2 + r() * 6, marche: 0, envie: { x: 0, z: 0, saut: false, course: false, monte: 0 }, tenu: 0, xAv: x, zAv: z, suivi: 0, posture: 0, couche: 0, repu: 0, sx };
  };
  const chiens = [
    faireChien("#a8794e", "#5d4634", "#6e4b30", [[700, 372], [640, 376], [560, 352], [470, 352], [400, 362], [330, 372], [262, 345], [215, 306]]),
    faireChien("#3f352d", "#c8b28e", "#2a231e", [[296, 128], [360, 122], [420, 170], [470, 240], [520, 320], [580, 346]], 0.88),
  ];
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
    if ((q.etat === "assis" || q.etat === "couche" || q.etat === "trotte") && dj < 6 && !q.repu && corps.y < 1) {
      q.repu = 40;
      if (r() < 0.36) { q.etat = "suit"; q.temps = 14 + r() * 22; }
    }
    if (q.etat === "suit") {
      const d = dj;
      if (d > 34 || q.temps <= 0 || corps.y > 2) { q.etat = "trotte"; q.temps = 30; } else if (d > 2.6) {
        vise = [corps.x, corps.z];
        vit = d > 7 ? 1 : d > 4 ? 0.62 : 0.38;
      }
    } else if (q.etat === "trotte") {
      const n = q.nodes[q.i];
      vise = n;
      vit = 0.42;
      if (Math.hypot(n[0] - q.c.x, n[1] - q.c.z) < 1.4 || q.temps <= 0) {
        q.i += q.sens;
        if (q.i >= q.nodes.length || q.i < 0) { q.sens = -q.sens; q.i = Math.max(0, Math.min(q.nodes.length - 1, q.i + q.sens * 2)); }
        const u = r();
        if (u < 0.34) { q.etat = "assis"; q.temps = 5 + r() * 14; } else if (u < 0.58) { q.etat = "couche"; q.temps = 12 + r() * 30; } else q.temps = 30;
        vise = null;
      }
    } else if (q.temps <= 0) { q.etat = "trotte"; q.temps = 30; }
    if (vise) {
      const dx = vise[0] - q.c.x, dz = vise[1] - q.c.z, d = Math.hypot(dx, dz) || 1;
      q.envie.x = (dx / d) * vit;
      q.envie.z = (dz / d) * vit;
      q.a = versAngle(q.a, cap(dx, dz), Math.min(1, dt * 6));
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
        if (q.etat === "suit") { q.etat = "assis"; q.temps = 4 + r() * 5; } else { q.i = Math.max(0, Math.min(q.nodes.length - 1, q.i + q.sens)); q.a += 1; q.c.x += (r() - 0.5) * 0.4; q.c.z += (r() - 0.5) * 0.4; }
      }
    } else q.tenu = 0;
    q.marche += vitesse * dt * 5.2;
    // La posture : debout, assis, couché. On passe de l'une à l'autre sans à-coup.
    const k = Math.min(1, dt * 5);
    q.posture += ((q.etat === "assis" ? 1 : 0) - q.posture) * k;
    q.couche += ((q.etat === "couche" ? 1 : 0) - q.couche) * k;
    const bouge = Math.min(1, vitesse * 1.5);
    const os = Math.sin(q.marche);
    q.pattes[0].rotation.z = os * 0.75 * bouge - q.couche * 1.45;
    q.pattes[1].rotation.z = -os * 0.75 * bouge - q.couche * 1.45;
    q.pattes[2].rotation.z = -os * 0.75 * bouge - q.posture * 1.25 + q.couche * 1.45;
    q.pattes[3].rotation.z = os * 0.75 * bouge - q.posture * 1.25 + q.couche * 1.45;
    q.b.rotation.z = q.posture * 0.5;
    q.b.position.y = -q.posture * 0.075 - q.couche * 0.26 + Math.abs(os) * 0.018 * bouge;
    q.b.position.x = -q.posture * 0.06;
    // Il regarde celui qui passe ; sa queue dit le reste.
    const pres = dj < 9;
    const veut = pres ? ((Math.atan2(-(corps.z - q.c.z), corps.x - q.c.x) - q.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI : Math.sin(t * 0.3 + q.sx) * 0.3;
    const bride = Math.max(-1.1, Math.min(1.1, veut));
    q.tete.rotation.y += (bride - q.tete.rotation.y) * Math.min(1, dt * 5);
    q.tete.rotation.z = -q.posture * 0.5 - q.couche * 0.42 + Math.sin(t * 1.3) * 0.02 - bouge * 0.12;
    q.queue.rotation.y = Math.sin(t * (pres ? 15 : bouge ? 7 : 2)) * (pres ? 0.6 : bouge ? 0.22 : 0.08);
    q.queue.rotation.z = pres ? 0.3 : -q.couche * 0.7 - q.posture * 0.5;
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
      for (const q of chiens) majChien(q, d, t, corps);
      for (const q of corbeaux) majCorbeau(q, d, t, corps);
      majVent(t, corps);
    },
  };
}
