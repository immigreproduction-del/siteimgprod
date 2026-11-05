/* Armadillo en 3D — les chevaux. Plus d'assemblage de fuseaux : l'animal est décrit par ses volumes (des masses qui se fondent les unes dans les autres), puis on en tire une seule peau, lisse, une fois au chargement.
   Quatre morceaux qui bougent : le tronc, l'encolure avec la tête, la queue, et les jambes en deux segments (le genou plie). Tout est instancié. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";

// ---------------------------------------------------------------------------------------- les volumes
const lm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / rx, py / ry, pz / rz);
  return k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
};
const cone = (x, y, z, ax, ay, az, bx, by, bz, ra, rb, ecrZ = 1) => {
  const wz = (z - az) * ecrZ, bzz = (bz - az) * ecrZ;
  const px = x - ax, py = y - ay, vx = bx - ax, vy = by - ay;
  const L2 = vx * vx + vy * vy + bzz * bzz;
  const t = Math.max(0, Math.min(1, (px * vx + py * vy + wz * bzz) / (L2 || 1)));
  return Math.hypot(px - vx * t, py - vy * t, wz - bzz * t) - (ra + (rb - ra) * t);
};

// La peau : les surfaces de Naive Surface Nets. Un sommet par case traversée, des quads entre elles ; la normale vient directement du volume.
function peau(sdf, min, max, pas, couleur) {
  const nx = Math.ceil((max[0] - min[0]) / pas) + 1, ny = Math.ceil((max[1] - min[1]) / pas) + 1, nz = Math.ceil((max[2] - min[2]) / pas) + 1;
  const V = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + j * nx + k * nx * ny;
  for (let k = 0; k < nz; k += 1) for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) V[id(i, j, k)] = sdf(min[0] + i * pas, min[1] + j * pas, min[2] + k * pas);
  const cases = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], nor = [], col = [], idx = [];
  const COINS = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const ARETES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    for (const [a, b] of ARETES) {
      const A = COINS[a], B = COINS[b];
      const va = V[id(i + A[0], j + A[1], k + A[2])], vb = V[id(i + B[0], j + B[1], k + B[2])];
      if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += A[0] + (B[0] - A[0]) * t;
      sy += A[1] + (B[1] - A[1]) * t;
      sz += A[2] + (B[2] - A[2]) * t;
      c += 1;
    }
    if (!c) continue;
    const x = min[0] + (i + sx / c) * pas, y = min[1] + (j + sy / c) * pas, z = min[2] + (k + sz / c) * pas;
    cases[id(i, j, k)] = pos.length / 3;
    pos.push(x, y, z);
    const e = pas * 0.5;
    const gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    nor.push(gx / l, gy / l, gz / l);
    const q = couleur(x, y, z);
    col.push(q, q, q);
  }
  const quad = (a, b, c, d, retourne) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (retourne) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const v0 = V[id(i, j, k)];
    const s0 = v0 < 0;
    if (s0 !== (V[id(i + 1, j, k)] < 0)) quad(cases[id(i, j - 1, k - 1)], cases[id(i, j, k - 1)], cases[id(i, j, k)], cases[id(i, j - 1, k)], !s0);
    if (s0 !== (V[id(i, j + 1, k)] < 0)) quad(cases[id(i - 1, j, k - 1)], cases[id(i - 1, j, k)], cases[id(i, j, k)], cases[id(i, j, k - 1)], !s0);
    if (s0 !== (V[id(i, j, k + 1)] < 0)) quad(cases[id(i - 1, j - 1, k)], cases[id(i, j - 1, k)], cases[id(i, j, k)], cases[id(i - 1, j, k)], !s0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------------------------------- l'animal, en mètres, au repos : les pieds à y = 0, la tête vers +x
const K_DOUX = 0.09;
const corpsSDF = (x, y, zz) => {
  const z = Math.abs(zz);
  let d = ell(x, y, z, 0, 1.16, 0, 0.62, 0.34, 0.29); // le ventre
  d = lm(d, ell(x, y, z, 0.47, 1.14, 0, 0.3, 0.36, 0.26), K_DOUX); // le poitrail
  d = lm(d, ell(x, y, z, -0.5, 1.2, 0, 0.36, 0.34, 0.285), K_DOUX); // la croupe
  d = lm(d, cone(x, y, z, 0.2, 1.42, 0, 0.56, 1.46, 0, 0.1, 0.13), K_DOUX); // le garrot
  d = lm(d, ell(x, y, z, 0.54, 1.0, 0.13, 0.16, 0.3, 0.1), 0.07); // l'épaule
  d = lm(d, ell(x, y, z, -0.6, 1.02, 0.145, 0.22, 0.33, 0.115), 0.07); // la cuisse
  return d;
};
const encolureSDF = (x, y, zz) => {
  const z = Math.abs(zz);
  let d = cone(x, y, z, 0.62, 1.36, 0, 1.02, 1.92, 0, 0.255, 0.105, 1.45); // l'encolure, aplatie
  d = lm(d, ell(x, y, z, 1.08, 2.0, 0, 0.16, 0.12, 0.095), 0.06); // le crâne
  d = lm(d, ell(x, y, z, 1.14, 1.86, 0, 0.13, 0.1, 0.075), 0.05); // la ganache
  d = lm(d, cone(x, y, z, 1.12, 1.96, 0, 1.46, 1.72, 0, 0.1, 0.058), 0.04); // le chanfrein
  d = lm(d, ell(x, y, z, 1.47, 1.7, 0, 0.078, 0.07, 0.062), 0.03); // le bout du nez
  d = lm(d, cone(x, y, z, 1.04, 2.08, 0.06, 1.0, 2.27, 0.066, 0.034, 0.006), 0.015); // l'oreille
  // La crinière : une crête qui suit l'encolure, et le toupet.
  const ond = Math.sin(y * 34) * 0.012;
  d = lm(d, cone(x + ond, y, z, 0.6, 1.62, 0, 1.0, 2.13, 0, 0.056, 0.042, 2.4), 0.022);
  d = lm(d, cone(x, y, z, 1.04, 2.13, 0, 1.2, 1.99, 0, 0.04, 0.012, 1.7), 0.02);
  return d;
};
const estCriniere = (x, y, z) => {
  const az = Math.abs(z);
  const d = cone(x, y, az, 0.6, 1.62, 0, 1.0, 2.13, 0, 0.056, 0.042, 2.4);
  return d < 0.014 || cone(x, y, az, 1.04, 2.13, 0, 1.2, 1.99, 0, 0.04, 0.012, 1.7) < 0.008;
};
const queueSDF = (x, y, z) => {
  let d = cone(x, y, z, -0.84, 1.4, 0, -1.0, 1.2, 0, 0.05, 0.075);
  d = lm(d, cone(x, y, z, -1.0, 1.2, 0, -1.08, 0.78, 0.01, 0.075, 0.075), 0.05);
  d = lm(d, cone(x, y, z, -1.08, 0.78, 0.01, -1.05, 0.34, -0.02, 0.075, 0.012), 0.05);
  return d;
};
// Les jambes : le haut, puis le bas, chacun depuis son articulation (y = 0).
const hautAvant = (x, y, z) => lm(cone(x, y, z, 0, 0.08, 0, 0.0, -0.42, 0, 0.11, 0.055), ell(x, y, z, 0, -0.45, 0, 0.066, 0.075, 0.058), 0.03);
const basAvant = (x, y, z) => {
  let d = cone(x, y, z, 0, 0.02, 0, 0.005, -0.33, 0, 0.044, 0.036);
  d = lm(d, ell(x, y, z, 0.006, -0.35, 0, 0.056, 0.055, 0.05), 0.02); // le boulet
  d = lm(d, cone(x, y, z, 0.006, -0.35, 0, 0.04, -0.45, 0, 0.04, 0.05), 0.012); // le paturon
  return lm(d, cone(x, y, z, 0.044, -0.47, 0, 0.056, -0.515, 0, 0.066, 0.082), 0.008); // le sabot
};
const hautArriere = (x, y, z) => lm(cone(x, y, z, 0.02, 0.08, 0, -0.1, -0.4, 0, 0.13, 0.06), ell(x, y, z, -0.12, -0.44, 0, 0.078, 0.08, 0.055), 0.04);
const basArriere = (x, y, z) => {
  let d = cone(x, y, z, 0, 0.02, 0, 0.05, -0.38, 0, 0.048, 0.037);
  d = lm(d, ell(x, y, z, 0.055, -0.4, 0, 0.056, 0.055, 0.05), 0.02);
  d = lm(d, cone(x, y, z, 0.055, -0.4, 0, 0.09, -0.49, 0, 0.04, 0.05), 0.012);
  return lm(d, cone(x, y, z, 0.094, -0.51, 0, 0.108, -0.555, 0, 0.066, 0.082), 0.008);
};
// La selle : une couverture et un siège, posés sur le dos.
const selleSDF = (x, y, zz) => {
  const z = Math.abs(zz);
  // On reprend le dessus du tronc, un peu gonflé, et on ne garde qu'une bande : c'est la couverture.
  const peauT = corpsSDF(x, y, zz) - 0.022;
  const bande = Math.max(Math.abs(x - 0.02) - 0.34, 0.92 - y);
  let d = Math.max(peauT, bande);
  const siege = lm(ell(x, y, z, 0, 1.53, 0, 0.26, 0.075, 0.15), cone(x, y, z, 0.24, 1.54, 0, 0.29, 1.65, 0, 0.055, 0.04), 0.04);
  d = lm(d, lm(siege, cone(x, y, z, -0.24, 1.55, 0, -0.29, 1.64, 0, 0.06, 0.05), 0.04), 0.02);
  return d;
};

// ---------------------------------------------------------------------------------------- le troupeau
export function creerChevaux(scene, n) {
  const debut = performance.now();
  const peauTronc = peau(corpsSDF, [-1, 0.68, -0.42], [1, 1.72, 0.42], 0.03, (x, y) => {
    // Le ventre plus clair, le dos plus soutenu.
    return 0.82 + 0.22 * Math.max(0, Math.min(1, (1.3 - y) / 0.5));
  });
  const peauEncolure = peau(encolureSDF, [0.36, 1.1, -0.34], [1.62, 2.34, 0.34], 0.026, (x, y, z) => {
    if (estCriniere(x, y, z)) return 0.22;
    // Le bout du nez sombre.
    if (x > 1.34 && y < 1.82) return 0.46;
    return 0.86 + 0.1 * Math.max(0, Math.min(1, (x - 0.8) * 2));
  });
  const peauQueue = peau(queueSDF, [-1.24, 0.24, -0.16], [-0.74, 1.52, 0.16], 0.03, () => 0.22);
  const cheville = (bout) => (x, y) => (y < bout + 0.08 ? 0.12 : y < bout + 0.24 ? 0.5 : 1);
  const hA = peau(hautAvant, [-0.2, -0.56, -0.16], [0.2, 0.22, 0.16], 0.022, () => 0.95);
  const bA = peau(basAvant, [-0.1, -0.56, -0.12], [0.2, 0.08, 0.12], 0.016, cheville(-0.52));
  const hR = peau(hautArriere, [-0.26, -0.56, -0.18], [0.2, 0.24, 0.18], 0.022, () => 0.95);
  const bR = peau(basArriere, [-0.1, -0.6, -0.12], [0.24, 0.08, 0.12], 0.016, cheville(-0.56));
  const peauSelle = peau(selleSDF, [-0.42, 0.9, -0.4], [0.42, 1.72, 0.4], 0.024, (x, y) => (y > 1.47 ? 0.32 : (Math.abs(x % 0.16) < 0.03 ? 1 : 0.68)));
  void debut;

  const mat = K.toon("#ffffff", { vertexColors: true, pied: 0, rugueux: 0.55 });
  const faire = (geo, nb) => {
    const m = new THREE.InstancedMesh(geo, mat, nb);
    m.frustumCulled = false;
    m.castShadow = true;
    m.receiveShadow = true;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    return m;
  };
  const iT = faire(peauTronc, n), iE = faire(peauEncolure, n), iQ = faire(peauQueue, n);
  const iHA = faire(hA, n * 2), iBA = faire(bA, n * 2), iHR = faire(hR, n * 2), iBR = faire(bR, n * 2), iS = faire(peauSelle, n);
  const g = new THREE.Group();
  g.name = "chevaux";
  g.add(iT, iE, iQ, iHA, iBA, iHR, iBR, iS);
  scene.add(g);
  const robes = ["#7a4a2e", "#54392a", "#a87744", "#d3c4a4", "#3f3028", "#8f5f3a", "#b98a58", "#6b4630"];
  const couvertures = ["#a33a2a", "#2f5a66", "#c79a3a", "#6a3f6a", "#3f6a48"];
  const coul = new THREE.Color();
  for (let i = 0; i < n; i += 1) {
    coul.set(robes[i % robes.length]);
    iT.setColorAt(i, coul);
    iE.setColorAt(i, coul);
    iQ.setColorAt(i, coul);
    for (let k = 0; k < 2; k += 1) {
      iHA.setColorAt(i * 2 + k, coul);
      iBA.setColorAt(i * 2 + k, coul);
      iHR.setColorAt(i * 2 + k, coul);
      iBR.setColorAt(i * 2 + k, coul);
    }
    coul.set(couvertures[i % couvertures.length]);
    iS.setColorAt(i, coul);
  }
  const O = new THREE.Object3D(), A = new THREE.Object3D();
  const m1 = new THREE.Matrix4();
  const place = (inst, k, px, py, pz, rx, ry, rz, parent) => {
    A.position.set(px, py, pz);
    A.rotation.set(rx, ry, rz);
    A.scale.setScalar(1);
    A.updateMatrix();
    m1.multiplyMatrices(parent, A.matrix);
    inst.setMatrixAt(k, m1);
    return m1;
  };
  const m2 = new THREE.Matrix4();
  const m3 = new THREE.Matrix4();
  const etats = [];
  const poser = (i, x, y, z, a, phase = 0, ampl = 0, t = 0) => {
    etats[i] = { x, y, z, a, phase, ampl };
    const vit = ampl;
    O.position.set(x, y + Math.abs(Math.sin(phase * 2)) * vit * 0.06, z);
    O.rotation.set(0, a, Math.sin(phase * 2) * vit * 0.025);
    O.scale.setScalar(0.88);
    O.updateMatrix();
    iT.setMatrixAt(i, O.matrix);
    const m = O.matrix;
    // Le repos : l'animal respire, baisse et relève la tête, chasse les mouches. Chacun à son rythme.
    const lent = vit < 0.05 ? 1 : 0;
    const tete = lent * (Math.sin(t * 0.42 + i * 1.7) * 0.05 + Math.max(0, Math.sin(t * 0.13 + i * 2.3) - 0.72) * 1.2) - vit * Math.sin(phase * 2) * 0.05;
    A.position.set(0.62, 1.36, 0);
    A.rotation.set(0, Math.sin(t * 0.27 + i) * 0.06 * lent, -tete);
    A.scale.setScalar(1);
    A.updateMatrix();
    A.matrix.multiply(m2.makeTranslation(-0.62, -1.36, 0));
    m1.multiplyMatrices(m, A.matrix);
    iE.setMatrixAt(i, m1);
    A.position.set(-0.84, 1.4, 0);
    A.rotation.set(Math.sin(t * 1.9 + i * 3.1) * 0.05, Math.sin(t * 1.1 + i * 2.1) * (0.16 + Math.max(0, Math.sin(t * 0.31 + i)) * 0.5), 0);
    A.updateMatrix();
    A.matrix.multiply(m2.makeTranslation(0.84, -1.4, 0));
    m1.multiplyMatrices(m, A.matrix);
    iQ.setMatrixAt(i, m1);
    if (i % 2 === 0) iS.setMatrixAt(i, m);
    else { m1.makeScale(0, 0, 0); m1.setPosition(x, -5, z); iS.setMatrixAt(i, m1); }
    // Les jambes. Marche à quatre temps ; en repos, un postérieur se relâche de temps en temps.
    for (let k = 0; k < 2; k += 1) {
      const s = k ? -1 : 1;
      const dep = k ? Math.PI : 0;
      // L'avant.
      const swA = Math.sin(phase + dep);
      const liftA = Math.max(0, Math.sin(phase + dep + 1.25));
      m3.copy(place(iHA, i * 2 + k, 0.54, 0.98, s * 0.15, 0, 0, swA * vit * 0.42, m));
      place(iBA, i * 2 + k, 0, -0.46, 0, 0, 0, -liftA * vit * 1.1, m3);
      // L'arrière, décalé d'un quart de tour.
      const swR = Math.sin(phase + dep + Math.PI * 1.5);
      const liftR = Math.max(0, Math.sin(phase + dep + Math.PI * 1.5 + 1.25));
      const repos = k === 0 && vit < 0.05 ? Math.max(0, Math.sin(t * 0.17 + i * 1.9) - 0.4) * 0.25 : 0;
      m3.copy(place(iHR, i * 2 + k, -0.6, 1.0, s * 0.155, 0, 0, swR * vit * 0.36 + repos * 0.5, m));
      place(iBR, i * 2 + k, -0.115, -0.44, 0, 0, 0, -liftR * vit * 0.9 - repos * 1.2, m3);
    }
    for (const q of [iT, iE, iQ, iS, iHA, iBA, iHR, iBR]) q.instanceMatrix.needsUpdate = true;
  };
  return {
    poser,
    // Ceux qui attendent à la barre vivent aussi.
    vivre(t, cx, cz, nbFixes) {
      for (let i = 0; i < nbFixes; i += 1) {
        const e = etats[i];
        if (!e) continue;
        if (Math.hypot(e.x - cx, e.z - cz) < 90) poser(i, e.x, e.y, e.z, e.a, 0, 0, t);
      }
    },
  };
}
