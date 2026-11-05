/* Armadillo en 3D — ce qui fait que la ville respire : les lanternes du soir, les fumées, la poussière, les boules d'herbe, les vautours, les nuages,
   les chevaux aux barres d'attache, les passants, la diligence et le train. Tout est partagé autant que possible : une seule réserve de bouffées, des instances, peu d'appels de dessin. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { atelier, MONDE } from "./pieces.js";
import { creerFigurant } from "./perso.js";
import { solSous } from "./physique.js";

const M = P.versMonde;
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}

// ---------------------------------------------------------------------------------------- les bouffées : fumée, vapeur, poussière, dans une seule réserve
function creerBouffees(scene, n = 420) {
  const pos = new Float32Array(n * 3), taille = new Float32Array(n), alpha = new Float32Array(n), teinte = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("taille", new THREE.BufferAttribute(taille, 1));
  geo.setAttribute("alpha", new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute("teinte", new THREE.BufferAttribute(teinte, 3));
  const uniforms = { echelle: { value: 600 }, jour: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `attribute float taille; attribute float alpha; attribute vec3 teinte; uniform float echelle; varying float a; varying vec3 c;
      void main(){ a = alpha; c = teinte; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = taille * echelle / -mv.z; gl_Position = projectionMatrix * mv; }`,
    // Une bouffée de dessin animé : un disque plein, un trait sombre au bord, un côté plus clair.
    fragmentShader: `varying float a; varying vec3 c; uniform float jour;
      void main(){ vec2 p = gl_PointCoord - 0.5; float r = length(p); if (r > 0.5 || a < 0.01) discard;
        float bord = smoothstep(0.42, 0.47, r) * step(0.5, a); float reflet = smoothstep(0.1, -0.25, p.x + p.y);
        vec3 couleur = mix(c * (0.84 + 0.16 * reflet), c * 0.5, bord) * jour;
        gl_FragColor = vec4(couleur, a * (1.0 - smoothstep(0.47, 0.5, r))); }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  scene.add(points);
  const liste = Array.from({ length: n }, () => ({ vie: 0, duree: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t0: 1, t1: 1, a: 1 }));
  let ici = 0;
  return {
    emettre(x, y, z, o = {}) {
      const b = liste[ici];
      const i = ici;
      ici = (ici + 1) % n;
      Object.assign(b, { vie: o.duree ?? 3, duree: o.duree ?? 3, x, y, z, vx: o.vx ?? 0, vy: o.vy ?? 0.8, vz: o.vz ?? 0, t0: o.t0 ?? 0.3, t1: o.t1 ?? 1.3, a: o.a ?? 0.85 });
      const c = o.c ?? [0.86, 0.84, 0.8];
      teinte[i * 3] = c[0];
      teinte[i * 3 + 1] = c[1];
      teinte[i * 3 + 2] = c[2];
    },
    maj(dt, hauteurEcran, jour) {
      uniforms.echelle.value = hauteurEcran / (2 * Math.tan((40 * Math.PI) / 360));
      uniforms.jour.value = jour;
      for (let i = 0; i < n; i += 1) {
        const b = liste[i];
        if (b.vie <= 0) { if (alpha[i] !== 0) alpha[i] = 0; continue; }
        b.vie -= dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const t = 1 - b.vie / b.duree;
        pos[i * 3] = b.x;
        pos[i * 3 + 1] = b.y;
        pos[i * 3 + 2] = b.z;
        taille[i] = (b.t0 + (b.t1 - b.t0) * t) * (t > 0.72 ? (1 - t) / 0.28 : 1);
        alpha[i] = b.a;
      }
      geo.attributes.position.needsUpdate = geo.attributes.taille.needsUpdate = geo.attributes.alpha.needsUpdate = geo.attributes.teinte.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------------------- les chevaux
// Un cheval en deux formes instanciées : le corps (avec tête et queue), et une jambe qu'on pose quatre fois.
function assemble(parts) {
  const pos = [], nor = [], uv = [];
  for (const p of parts) {
    const b = p.index ? p.toNonIndexed() : p;
    pos.push(...b.attributes.position.array);
    nor.push(...b.attributes.normal.array);
    uv.push(...b.attributes.uv.array);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
// Un fuseau entre deux points : rayon de départ, rayon d'arrivée.
function fuseau(a, b, r1, r2, faces = 7) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const d = new THREE.Vector3().subVectors(B, A), L = d.length();
  const g = new THREE.CylinderGeometry(r2, r1, L, faces, 1);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyQuaternion(q);
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}
function boule(x, y, z, rx, ry, rz) {
  const g = new THREE.SphereGeometry(1, 9, 6);
  g.scale(rx, ry, rz);
  g.translate(x, y, z);
  return g;
}
function creerChevaux(scene, n) {
  const encre = K.encre();
  const corps = assemble([
    boule(0, 1.28, 0, 0.82, 0.37, 0.31), // le tronc
    boule(-0.56, 1.3, 0, 0.36, 0.42, 0.32), // la croupe
    boule(0.54, 1.3, 0, 0.32, 0.4, 0.3), // le poitrail
    fuseau([0.62, 1.42, 0], [1.08, 2, 0], 0.25, 0.14), // l'encolure
    boule(1.2, 2.03, 0, 0.24, 0.15, 0.13), // le crâne
    fuseau([1.28, 2.0, 0], [1.6, 1.82, 0], 0.13, 0.085), // le chanfrein
    fuseau([1.12, 2.14, 0.07], [1.08, 2.32, 0.08], 0.05, 0.01, 4), fuseau([1.12, 2.14, -0.07], [1.08, 2.32, -0.08], 0.05, 0.01, 4), // les oreilles
    fuseau([0.72, 1.58, 0], [1.08, 2.16, 0], 0.08, 0.06, 4), // la crinière
    fuseau([-0.9, 1.5, 0], [-1.2, 1.1, 0], 0.08, 0.1, 5), fuseau([-1.2, 1.1, 0], [-1.2, 0.68, 0], 0.1, 0.03, 5), // la queue
  ]);
  const jambe = assemble([fuseau([0, 0.1, 0], [0, -0.48, 0], 0.14, 0.07, 6), fuseau([0, -0.48, 0], [0.02, -0.92, 0], 0.068, 0.06, 6), fuseau([0.02, -0.9, 0], [0.04, -1.03, 0], 0.08, 0.1, 6)]);
  const matC = K.toon("#ffffff"), matJ = K.toon("#ffffff");
  const iC = new THREE.InstancedMesh(corps, matC, n), iJ = new THREE.InstancedMesh(jambe, matJ, n * 4);
  iC.frustumCulled = iJ.frustumCulled = false;
  iC.castShadow = iJ.castShadow = true;
  const g = new THREE.Group();
  g.add(iC, iJ);
  scene.add(g);
  K.encrerInstances(iC, encre, 0.02).frustumCulled = false;
  K.encrerInstances(iJ, encre, 0.03).frustumCulled = false;
  const robes = ["#7a4a2e", "#54392a", "#a87744", "#d3c4a4", "#3f3028", "#8f5f3a", "#b98a58", "#6b4630"];
  const coul = new THREE.Color();
  for (let i = 0; i < n; i += 1) {
    coul.set(robes[i % robes.length]);
    iC.setColorAt(i, coul);
    for (let k = 0; k < 4; k += 1) iJ.setColorAt(i * 4 + k, coul);
  }
  const o = new THREE.Object3D(), lp = new THREE.Object3D();
  const haut = 1.05;
  const POSES = [[0.58, 0.18], [0.58, -0.18], [-0.6, 0.18], [-0.6, -0.18]];
  return {
    // Le pose : position, cap (0 = vers +x), phase de marche, amplitude.
    poser(i, x, y, z, a, phase = 0, ampl = 0) {
      o.position.set(x, y + Math.abs(Math.sin(phase * 2)) * ampl * 0.1, z);
      o.rotation.set(0, a, Math.sin(phase * 2) * ampl * 0.04);
      o.updateMatrix();
      iC.setMatrixAt(i, o.matrix);
      POSES.forEach(([dx, dz], k) => {
        const decale = k === 0 || k === 3 ? 0 : Math.PI;
        lp.position.set(dx, haut, dz);
        lp.rotation.set(0, 0, Math.sin(phase + decale) * ampl * 0.55);
        lp.updateMatrix();
        lp.matrix.premultiply(o.matrix);
        iJ.setMatrixAt(i * 4 + k, lp.matrix);
      });
      iC.instanceMatrix.needsUpdate = iJ.instanceMatrix.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------------------------------- la diligence
function creerDiligence(scene) {
  const g = new THREE.Group();
  g.name = "diligence";
  const A = atelier(g, { texture: "planches", mur: "#8e3425", clair: "#e0b64e", plancher: "#7e5a38", sombre: "#2f2318", toit: "#3f3028", base: "#54392a", bois: "#54392a" });
  const { m, boite, entre, poutre } = A;
  const caisse = A.bois("#8e3425", { nb: 5 });
  boite(2.2, 1.2, 1.3, caisse, g, m.encre, 0.02).position.set(0, 1.75, 0);
  boite(2.3, 0.1, 1.4, m.clair, g).position.set(0, 2.38, 0);
  boite(2.3, 0.08, 1.38, m.clair, g).position.set(0, 1.15, 0);
  for (const s of [-1, 1]) {
    // Les fenêtres et la porte, de chaque côté.
    boite(0.56, 0.5, 0.03, A.noir, g, null).position.set(-0.5, 2, s * 0.66);
    boite(0.56, 0.5, 0.03, A.noir, g, null).position.set(0.5, 2, s * 0.66);
    boite(0.1, 1.1, 0.04, m.clair, g, null).position.set(0, 1.75, s * 0.67);
    boite(0.1, 0.1, 0.06, A.uni("#e0b64e"), g, null).position.set(0.02, 1.7, s * 0.69);
  }
  // Le siège du cocher, le coffre arrière, les malles sur le toit.
  boite(0.7, 0.08, 1.3, m.plancher, g).position.set(1.35, 2.15, 0);
  boite(0.08, 0.5, 1.3, m.plancher, g).position.set(1.03, 2.4, 0);
  poutre([1.15, 1.2, 0], [1.75, 2.1, 0], 0.5, 0.9, caisse, g);
  poutre([-1.15, 1.25, 0], [-1.75, 1.8, 0], 0.6, 1.1, A.bois("#2f2318", { nb: 3 }), g);
  A.caisse(-0.4, 2.42, 0.05, 0.6, 0.15, g);
  A.boite(0.8, 0.36, 0.5, A.bois("#6e3f2a", { nb: 2 }), g).position.set(0.42, 2.6, 0);
  for (const s of [-1, 1]) {
    entre([-1.1, s * 0.72], [1.1, s * 0.72], 2.42, 0.1, 0.04, m.clair, g);
    // Le châssis.
    poutre([-1.5, 0.95, s * 0.4], [1.8, 0.95, s * 0.4], 0.08, 0.07, A.bois("#6f4a2e", { nb: 2 }), g, null);
  }
  poutre([1.8, 0.75, 0], [4.6, 0.8, 0], 0.06, 0.06, A.bois("#6f4a2e", { nb: 2 }), g, null);
  K.fusionner(g);
  // Les roues tournent : à part.
  const j = new THREE.TorusGeometry(0.62, 0.05, 6, 22);
  const rouge = A.uni("#e0b64e");
  const roues = [];
  const faire = (x, z, r) => {
    const roue = new THREE.Group();
    roue.position.set(x, r, z);
    roue.scale.setScalar(r / 0.65);
    roue.userData.vivant = true;
    const piece = new THREE.Mesh(j, rouge);
    roue.add(piece);
    for (let k = 0; k < 6; k += 1) {
      const s = new THREE.Mesh(RAYON, rouge);
      s.rotation.z = (k / 6) * Math.PI;
      roue.add(s);
    }
    g.add(roue);
    roues.push(roue);
  };
  for (const s of [-1, 1]) { faire(-1.05, s * 0.86, 0.72); faire(1.2, s * 0.86, 0.56); }
  scene.add(g);
  return { g, roues };
}
const RAYON = new THREE.BoxGeometry(0.05, 1.22, 0.05);

// ---------------------------------------------------------------------------------------- le train
function creerTrain(scene) {
  const wagon = (nom) => {
    const g = new THREE.Group();
    g.name = nom;
    scene.add(g);
    return g;
  };
  // La locomotive : la chaudière, la cheminée, le dôme, la cabine, le chasse-pierres.
  const loco = wagon("locomotive");
  const A = atelier(loco, { texture: "planches", mur: "#2f3a33", clair: "#c9a24a", plancher: "#54392a", sombre: "#2a211a", toit: "#2a211a", base: "#2a211a", bois: "#54392a" });
  const { boite, m } = A;
  const fer = A.uni("#2f3a33"), rouge = A.uni("#b0432e"), laiton = A.uni("#d8b24e");
  const cyl = (r1, r2, h, x, y, z, mat, axeX = true) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 14), mat);
    if (axeX) c.rotation.z = Math.PI / 2;
    c.position.set(x, y, z);
    c.castShadow = true;
    K.encrer(c, m.encre, 0.022);
    loco.add(c);
    return c;
  };
  cyl(0.72, 0.72, 4.2, 0.6, 1.95, 0, fer);
  for (const x of [-1.2, 0, 1.2, 2.45]) cyl(0.75, 0.75, 0.1, x, 1.95, 0, laiton);
  cyl(0.74, 0.74, 0.3, 2.75, 1.95, 0, rouge);
  cyl(0.3, 0.2, 1, 2.2, 3, 0, fer, false);
  cyl(0.46, 0.3, 0.42, 2.2, 3.58, 0, fer, false);
  cyl(0.28, 0.36, 0.5, 0.8, 2.86, 0, laiton, false);
  cyl(0.18, 0.2, 0.34, -0.4, 2.78, 0, laiton, false);
  const phare = boite(0.46, 0.46, 0.46, laiton);
  phare.position.set(2.86, 2.86, 0);
  // La cabine.
  boite(1.7, 1.8, 2, A.bois("#a2432f", { nb: 6 }), loco).position.set(-2.05, 2.5, 0);
  boite(2.1, 0.12, 2.3, m.sombre, loco).position.set(-2.05, 3.46, 0);
  for (const s of [-1, 1]) boite(0.7, 0.7, 0.03, A.noir, loco, null).position.set(-2.05, 2.8, s * 1.01);
  // Le plateau et le chasse-pierres.
  boite(6.4, 0.2, 2, m.sombre, loco).position.set(0, 1.02, 0);
  const [nx] = [3.4];
  const chasse = new THREE.Mesh(new THREE.ConeGeometry(1.06, 1.3, 4), rouge);
  chasse.rotation.set(0, Math.PI / 4, -Math.PI / 2);
  chasse.scale.set(1, 1, 0.8);
  chasse.position.set(nx + 0.42, 0.72, 0);
  K.encrer(chasse, m.encre, 0.03);
  loco.add(chasse);
  // Son nom.
  A.panneau([-2.86, 1.03], [-1.26, 1.03], 2.16, 2.52, "KAF EXPRESS", { deuxFaces: false, fond: "#a2432f", couleur: "#f2e2b6", taille: 0.72, cadre: false, parent: loco, mats: m });
  A.panneau([-1.26, -1.03], [-2.86, -1.03], 2.16, 2.52, "KAF EXPRESS", { deuxFaces: false, fond: "#a2432f", couleur: "#f2e2b6", taille: 0.72, cadre: false, parent: loco, mats: m });
  // Le tender.
  const tender = wagon("tender");
  const T = atelier(tender, { texture: "planches", mur: "#2f3a33", clair: "#c9a24a", plancher: "#54392a", sombre: "#2a211a", toit: "#2a211a", base: "#2a211a", bois: "#54392a" });
  T.boite(3.4, 1.2, 2, T.bois("#2f3a33", { nb: 5 }), tender).position.set(0, 1.75, 0);
  T.boite(3.4, 0.2, 2, T.m.sombre, tender).position.set(0, 1.02, 0);
  T.boite(3.1, 0.4, 1.8, T.uni("#1e1a1a"), tender).position.set(0, 2.42, 0);
  // Les voitures : vertes et crème, avec leurs fenêtres allumées le soir.
  const voitures = [];
  for (let n = 0; n < 3; n += 1) {
    const v = wagon(`voiture-${n}`);
    const W = atelier(v, { texture: "clins", mur: n === 1 ? "#a2432f" : "#5d7a4f", clair: "#e0cfa8", plancher: "#54392a", sombre: "#2a211a", toit: "#3f3028", base: "#2a211a", bois: "#54392a" });
    const L = 9.4;
    const ctr = [[-L / 2, -1.15], [L / 2, -1.15], [L / 2, 1.15], [-L / 2, 1.15]];
    const ouv = [];
    for (const u of [-3.4, -2.2, -1, 0.2, 1.4, 2.6, 3.7]) for (const i of [0, 2]) ouv.push({ i, u, l: 0.72, y0: 2.05, y1: 2.8, type: "fenetre", nx: 0, ny: 0 });
    // Le corps est posé à hauteur de plateau.
    const haut = new THREE.Group();
    haut.position.y = 0;
    v.add(haut);
    W.volume({ contour: ctr, h: 3.3, base: 0, poteaux: 0.1, ouvertures: ouv, ceinture: [1.84, 1.98], frise: [3.08, 3.22], parent: haut });
    W.boite(L, 1.15, 2.22, W.m.mur, v, null).position.set(0, 1.55, 0);
    W.boite(L + 1, 0.2, 2.1, W.m.sombre, v).position.set(0, 1.02, 0);
    W.carreau([[-L / 2 - 0.6, 3.3, -1.3], [L / 2 + 0.6, 3.3, -1.3], [L / 2 + 0.6, 3.72, 0], [-L / 2 - 0.6, 3.72, 0]], W.m.toit, v);
    W.carreau([[L / 2 + 0.6, 3.3, 1.3], [-L / 2 - 0.6, 3.3, 1.3], [-L / 2 - 0.6, 3.72, 0], [L / 2 + 0.6, 3.72, 0]], W.m.toit, v);
    W.panneau([-2.2, 1.17], [2.2, 1.17], 1.25, 1.75, "KAF EXPRESS", { deuxFaces: false, fond: W.c.mur, couleur: "#f2e2b6", cadre: false, taille: 0.78, parent: v, mats: W.m });
    W.panneau([2.2, -1.17], [-2.2, -1.17], 1.25, 1.75, "KAF EXPRESS", { deuxFaces: false, fond: W.c.mur, couleur: "#f2e2b6", cadre: false, taille: 0.78, parent: v, mats: W.m });
    voitures.push({ g: v, A: W, L });
  }
  // Les roues rouges, partout : une forme, instanciée, tournant avec le train.
  const liste = [loco, tender, ...voitures.map((v) => v.g)];
  for (const g of liste) K.fusionner(g);
  const essieux = [[loco, [-1.9, 0, 1.5, 2.55]], [tender, [-1.1, 1.1]], ...voitures.map((v) => [v.g, [-3.2, -2.1, 2.1, 3.2]])];
  const rouleaux = [];
  const matRoue = K.toon("#b0432e");
  const encre = K.encre();
  const geoR = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 12);
  geoR.rotateX(Math.PI / 2);
  for (const [g, xs] of essieux) {
    for (const x of xs) for (const s of [-0.72, 0.72]) {
      const r = new THREE.Mesh(geoR, matRoue);
      r.position.set(x, 0.92, s);
      r.scale.setScalar(g === loco && x < 1.5 ? 1.5 : 1);
      r.position.y = 0.42 + 0.5 * r.scale.x;
      r.userData.vivant = true;
      K.encrer(r, encre, 0.02);
      g.add(r);
      rouleaux.push(r);
    }
  }
  // Longueurs depuis le nez de la locomotive, pour les poser sur la courbe.
  const rame = [
    { g: loco, d: 0 },
    { g: tender, d: -5.8 },
    { g: voitures[0].g, d: -13.2 },
    { g: voitures[1].g, d: -23.8 },
    { g: voitures[2].g, d: -34.4 },
  ];
  return { rame, rouleaux, cheminee: loco };
}

// ---------------------------------------------------------------------------------------- l'ensemble
export function creerVie(scene, decor, solides) {
  const { courbe, rotor } = decor;
  const bouffees = creerBouffees(scene);
  const r = hasard(4807);

  // ---- Les lanternes : un seul nuage de points pour tous les halos, quelques vraies lumières aux endroits qui comptent.
  const halos = new THREE.BufferGeometry().setFromPoints(MONDE.lanternes);
  const texHalo = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const d = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    d.addColorStop(0, "rgba(255, 214, 140, 1)");
    d.addColorStop(0.25, "rgba(255, 190, 110, 0.55)");
    d.addColorStop(1, "rgba(255, 160, 80, 0)");
    g.fillStyle = d;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const matHalo = new THREE.PointsMaterial({ map: texHalo, size: 3.4, sizeAttenuation: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, fog: false });
  const pointsHalo = new THREE.Points(halos, matHalo);
  pointsHalo.renderOrder = 4;
  pointsHalo.frustumCulled = false;
  scene.add(pointsHalo);
  const lumieres = [];
  // Les lanternes les plus utiles, une par coin de la ville.
  const place = [[345, 322], [590, 408], [505, 305], [860, 272], [183, 300], [190, 478], [445, 405]];
  for (const [px, py] of place) {
    const pl = new THREE.PointLight("#ffbe73", 0, 15, 1.6);
    const [x, z] = M(px, py);
    pl.position.set(x, 3, z);
    scene.add(pl);
    lumieres.push(pl);
  }

  // ---- Les nuages : des silhouettes plates, très haut, qui dérivent.
  const texNuage = K.peinture(512, 200, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const q = hasard(61);
    const blobs = Array.from({ length: 11 }, (_, i) => [50 + (i / 10) * (w - 100), h * 0.62 - q() * h * 0.28 * Math.sin((i / 10) * Math.PI), 26 + q() * 34 * Math.sin((i / 10) * Math.PI + 0.25)]);
    g.fillStyle = "#b8a0a0";
    for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x, y + 7, rr + 3, 0, Math.PI * 2); g.fill(); }
    g.fillRect(40, h * 0.62, w - 80, 14);
    g.fillStyle = "#fbf1de";
    for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
    g.fillRect(44, h * 0.56, w - 88, 12);
  });
  const matNuage = new THREE.MeshBasicMaterial({ map: texNuage, transparent: true, fog: false, depthWrite: false, alphaTest: 0.02 });
  const nuages = [];
  for (let i = 0; i < 11; i += 1) {
    const n = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.39), matNuage);
    const a = r() * Math.PI * 2, d = 760 + r() * 280;
    const taille = 170 + r() * 240;
    n.scale.set(taille, taille, 1);
    n.position.set(Math.cos(a) * d, 130 + r() * 170, Math.sin(a) * d);
    n.renderOrder = -7;
    scene.add(n);
    nuages.push(n);
  }

  // ---- Les boules d'herbe qui roulent dans la rue et le désert.
  const geoBoule = (() => {
    const pos = [], nor = [], uv = [];
    for (let i = 0; i < 12; i += 1) {
      const t = new THREE.TorusGeometry(0.38 + r() * 0.1, 0.022, 3, 9).toNonIndexed();
      t.rotateX(r() * 3.14);
      t.rotateY(r() * 3.14);
      pos.push(...t.attributes.position.array);
      nor.push(...t.attributes.normal.array);
      uv.push(...t.attributes.uv.array);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    return g;
  })();
  const roulantes = [[[880, 345], [180, 380]], [[860, 395], [200, 340]], [[213, 130], [214, 590]], [[1050, 60], [840, 130]], [[420, 610], [720, 598]]].map(([a, b], i) => {
    const m = new THREE.Mesh(geoBoule, K.toon("#9c7a44"));
    m.castShadow = true;
    scene.add(m);
    return { m, a: M(...a), b: M(...b), t: (i * 0.23) % 1, v: 2.4 + i * 0.5, sp: 2.2 };
  });

  // ---- Les vautours, qui tournent très haut au-dessus de la ville et du désert.
  const geoVol = (() => {
    const s = new THREE.Shape([[0, 1.1], [0.32, 0.25], [2.1, 0.35], [2.6, 0.05], [1.6, -0.12], [0.3, -0.25], [0.15, -0.9], [-0.15, -0.9], [-0.3, -0.25], [-1.6, -0.12], [-2.6, 0.05], [-2.1, 0.35], [-0.32, 0.25]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ShapeGeometry(s);
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  const vols = new THREE.InstancedMesh(geoVol, new THREE.MeshBasicMaterial({ color: "#2b1d16", side: THREE.DoubleSide }), 7);
  vols.frustumCulled = false;
  scene.add(vols);
  const cercles = Array.from({ length: 7 }, (_, i) => ({ x: i < 3 ? 30 + r() * 30 : -80 + r() * 160, z: i < 3 ? -30 + r() * 20 : -60 + r() * 120, R: 22 + r() * 34, h: 44 + r() * 30, v: (0.13 + r() * 0.1) * (i % 2 ? 1 : -1), t: r() * 6.28 }));
  const oV = new THREE.Object3D();

  // ---- Les chevaux : aux barres d'attache, au corral, et les quatre de la diligence (les derniers).
  const fixes = [];
  for (const b of P.BARRES) {
    const [[ax, ay], [bx, by]] = b.points;
    const [x1, z1] = M(ax, ay), [x2, z2] = M(bx, by);
    const nx = -(z2 - z1), nz = x2 - x1, n = Math.hypot(nx, nz);
    b.chevaux.forEach((t) => {
      const px = x1 + (x2 - x1) * t, pz = z1 + (z2 - z1) * t;
      // Le cheval a le nez contre la barre.
      fixes.push({ x: px + (b.cote * nx / n) * 1.5, z: pz + (b.cote * nz / n) * 1.5, a: Math.atan2(b.cote * nz, -b.cote * nx) + Math.PI });
    });
  }
  for (const [px, py, a] of [[108, 120, 0.6], [128, 150, 2.4], [116, 175, 4.1], [134, 90, 5.3], [300, 75, 1.2]]) {
    const [x, z] = M(px, py);
    fixes.push({ x, z, a });
  }
  const NCOCHE = 4;
  const chevaux = creerChevaux(scene, fixes.length + NCOCHE);
  fixes.forEach((c, i) => chevaux.poser(i, c.x, 0, c.z, c.a));

  // ---- La diligence : elle vient de l'est, traverse la grande rue, repart au nord. Elle s'arrête devant le perso plutôt que de l'écraser.
  const dili = creerDiligence(scene);
  const chemin = new THREE.CatmullRomCurve3([[1400, -90], [1080, 42], [930, 90], [828, 150], [835, 300], [800, 362], [500, 368], [260, 366], [215, 330], [195, 150], [150, 0], [105, -160]].map(([x, y]) => { const [wx, wz] = M(x, y); return new THREE.Vector3(wx, 0, wz); }), false, "catmullrom", 0.3);
  const longueurChemin = chemin.getLength();
  let dT = 0.12;
  let vitesseDili = 7.4;
  const cocher = creerFigurant(scene, 3);
  const VA = new THREE.Vector3(), VB = new THREE.Vector3();

  // ---- Le train : il arrive du nord, s'arrête à la gare, repart vers le sud, et revient une autre fois.
  const train = creerTrain(scene);
  const LVOIE = courbe.getLength();
  // Le nez de la locomotive s'arrête au bout du quai.
  let uArret = 0.5;
  {
    const [, cible] = M(0, 415);
    let mieux = 1e9;
    for (let i = 0; i <= 400; i += 1) {
      const p = courbe.getPointAt(i / 400);
      const e = Math.abs(p.z - cible);
      if (e < mieux) { mieux = e; uArret = i / 400; }
    }
  }
  const CYCLE = 150;
  let tTrain = 118;
  const distTrain = (t) => {
    // De -100 m avant le bout de la voie, vers l'arrêt, puis repart.
    const dArret = uArret * LVOIE;
    const dDebut = 0, V = 15;
    const tArrive = 8 + (dArret - dDebut) / V; // le temps de venir à pleine vitesse
    if (t < 8) return dDebut;
    if (t < tArrive - 4) return dDebut + V * (t - 8);
    if (t < tArrive + 4) {
      // On ralentit en douceur jusqu'à l'arrêt.
      const k = (tArrive + 4 - t) / 8;
      return dArret - (V * 4) * k * k;
    }
    if (t < tArrive + 26) return dArret;
    const k = t - (tArrive + 26);
    return dArret + 0.8 * k * k + (k > 18 ? 0 : 0);
  };

  // ---- Les passants.
  const trajets = [
    { p: [[470, 292], [780, 292]], pause: 4 },
    { p: [[770, 292], [560, 292], [560, 350], [600, 423], [740, 423]], pause: 6 },
    { p: [[545, 423], [640, 423]], pause: 7 },
    { p: [[405, 424], [450, 424], [490, 468]], pause: 5 },
    { p: [[175, 280], [175, 350]], pause: 8 },
    { p: [[120, 250], [120, 400]], pause: 6 },
    { p: [[178, 455], [178, 505]], pause: 9 },
    { p: [[860, 262], [860, 300], [850, 350], [870, 355]], pause: 6 },
    { p: [[272, 352], [310, 340], [355, 308]], pause: 5 },
    { p: [[290, 80], [320, 88], [300, 90]], pause: 5 },
    { p: [[272, 455], [272, 420], [340, 423]], pause: 6 },
    { p: [[960, 500], [905, 490], [895, 465]], pause: 9 },
  ];
  const passants = trajets.map((t, i) => {
    const pts = t.p.map(([x, y]) => M(x, y));
    return { f: creerFigurant(scene, 10 + i * 7), pts, pause: t.pause, i: 0, sens: 1, x: pts[0][0], z: pts[0][1], attend: r() * t.pause, vit: 1.5 + r() * 0.5, vx: 0, vz: 0 };
  });

  // Où s'élèvent les fumées : pas toutes à la fois, juste celles qui se voient.
  const fumees = MONDE.fumees.slice();
  let aFumer = 0, tFumee = 0;
  let tPoussiere = 0, tPas = 0;
  const qq = hasard(321);
  const couleurFumee = [0.9, 0.88, 0.84], couleurVapeur = [0.96, 0.96, 0.94], couleurPoussiere = [0.86, 0.68, 0.48];

  return {
    // Pour les essais : à quel moment du passage du train, et où en est la diligence (0 à 1).
    regler(o) { if (o.train !== undefined) tTrain = o.train; if (o.diligence !== undefined) dT = o.diligence; },
    maj(dt, now, corps, camera, etat, hauteurEcran) {
      const jour = 0.35 + 0.65 * etat.teinte;

      // Les lumières du soir.
      matHalo.opacity = etat.lampes * 0.72;
      for (let i = 0; i < lumieres.length; i += 1) lumieres[i].intensity = etat.lampes * (20 + Math.sin(now * 0.004 + i * 2) * 2);
      matNuage.color.setScalar(1 - etat.nuit * 0.76);

      // Les nuages dérivent et restent tournés vers nous.
      for (const n of nuages) {
        n.position.x += dt * 1.3;
        if (n.position.x > 1100) n.position.x = -1100;
        n.lookAt(camera.position);
      }

      // Le moulin.
      rotor.rotation.z += dt * 0.9;

      // Les fumées de la ville.
      tFumee -= dt;
      if (tFumee <= 0 && fumees.length) {
        tFumee = 0.36;
        aFumer = (aFumer + 1) % fumees.length;
        const f = fumees[aFumer];
        bouffees.emettre(f.x, f.y, f.z, { duree: 5, vx: 0.5 + qq() * 0.3, vy: 0.9 + qq() * 0.3, vz: qq() * 0.2 - 0.1, t0: 0.25, t1: 1.4, a: 0.7, c: couleurFumee });
      }

      // La poussière que soulève le vent dans la grande rue.
      tPoussiere -= dt;
      if (tPoussiere <= 0) {
        tPoussiere = 0.25;
        const cx = corps.x + (qq() - 0.5) * 60, cz = corps.z + (qq() - 0.5) * 50;
        bouffees.emettre(cx, 0.15 + qq() * 0.2, cz, { duree: 2.4, vx: -2.6 - qq() * 1.5, vy: 0.08, vz: 0.3, t0: 0.18, t1: 0.9, a: 0.3, c: couleurPoussiere });
      }
      // Sous les pieds du perso.
      const vit = Math.hypot(corps.vx, corps.vz);
      tPas -= dt;
      if (corps.sol && vit > 3 && tPas <= 0 && corps.y < 0.05) {
        tPas = 0.22;
        bouffees.emettre(corps.x + (qq() - 0.5) * 0.3, 0.12, corps.z + (qq() - 0.5) * 0.3, { duree: 0.8, vy: 0.3, t0: 0.14, t1: 0.5, a: 0.5, c: couleurPoussiere });
      }

      // Les boules d'herbe.
      for (const b of roulantes) {
        b.t += (dt * b.v) / Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]);
        if (b.t > 1) b.t = 0;
        const x = b.a[0] + (b.b[0] - b.a[0]) * b.t, z = b.a[1] + (b.b[1] - b.a[1]) * b.t;
        const bond = Math.abs(Math.sin(now * 0.0025 * b.sp + b.a[0])) * 0.45;
        b.m.position.set(x, 0.42 + bond, z);
        b.m.rotation.z -= dt * b.v * 2.2;
        b.m.rotation.x += dt * 0.6;
        const fond = Math.min(1, b.t * 12, (1 - b.t) * 12);
        b.m.scale.setScalar(Math.max(0.01, fond));
      }

      // Les vautours.
      cercles.forEach((c, i) => {
        c.t += c.v * dt;
        const x = c.x + Math.cos(c.t) * c.R, z = c.z + Math.sin(c.t) * c.R;
        oV.position.set(x, c.h + Math.sin(c.t * 2.1) * 1.4, z);
        oV.rotation.set(0, 0, 0);
        oV.rotateY(-c.t - (c.v > 0 ? 0 : Math.PI));
        oV.rotateZ(c.v > 0 ? 0.25 : -0.25);
        oV.scale.set(1, 1, 1);
        oV.updateMatrix();
        vols.setMatrixAt(i, oV.matrix);
      });
      vols.instanceMatrix.needsUpdate = true;

      // La diligence.
      {
        chemin.getPointAt(dT, VA);
        chemin.getTangentAt(dT, VB);
        const devant = (corps.x - VA.x - VB.x * 7) ** 2 + (corps.z - VA.z - VB.z * 7) ** 2;
        const cible = devant < 25 ? 0 : 7.4;
        vitesseDili += (cible - vitesseDili) * Math.min(1, dt * 2.2);
        dT += (vitesseDili * dt) / longueurChemin;
        if (dT >= 1) dT = 0;
        const a = -Math.atan2(VB.z, VB.x);
        dili.g.position.set(VA.x, 0, VA.z);
        dili.g.rotation.y = a;
        for (const roue of dili.roues) roue.rotation.z -= (vitesseDili * dt) / 0.65;
        const phase = (dT * longueurChemin) / 1.15;
        const decale = [[5.3, 0.65], [5.3, -0.65], [8, 0.65], [8, -0.65]];
        decale.forEach(([d, l], k) => {
          const u = Math.min(0.9999, dT + d / longueurChemin);
          const q = chemin.getPointAt(u), t = chemin.getTangentAt(u);
          chevaux.poser(fixes.length + k, q.x + t.z * l, 0, q.z - t.x * l, -Math.atan2(t.z, t.x), phase + k, vitesseDili / 7.4);
        });
        // Le cocher sur son siège, et la poussière derrière la diligence.
        cocher.maj(VA.x + VB.x * 1.35, 2.2, VA.z + VB.z * 1.35, 0, 0, camera, now, dt, etat.teinte, false);
        if (vitesseDili > 2 && Math.random() < dt * 9) {
          bouffees.emettre(VA.x - VB.x * 2, 0.2, VA.z - VB.z * 2, { duree: 2, vx: -VB.x * 0.6, vy: 0.4, vz: -VB.z * 0.6, t0: 0.5, t1: 1.9, a: 0.42, c: couleurPoussiere });
        }
      }

      // Le train.
      {
        tTrain += dt;
        if (tTrain > CYCLE) tTrain = 0;
        const d = distTrain(tTrain);
        const present = tTrain > 8 && d < LVOIE - 4;
        const vite = present && d !== distTrain(tTrain - 0.2);
        const dPrec = distTrain(Math.max(0, tTrain - 0.05));
        const vitesse = (d - dPrec) / 0.05;
        for (const w of train.rame) {
          const dw = d + w.d;
          w.g.visible = present && dw > 0 && dw < LVOIE;
          if (!w.g.visible) continue;
          const u = dw / LVOIE;
          const p = courbe.getPointAt(u), t = courbe.getTangentAt(u);
          w.g.position.set(p.x, 0.0, p.z);
          w.g.rotation.y = -Math.atan2(t.z, t.x);
        }
        for (const ru of train.rouleaux) ru.rotation.z -= (vitesse * dt) / 0.6;
        if (present) {
          const p = train.cheminee;
          if (p.visible && Math.random() < dt * (vite ? 26 : 5)) {
            const t = courbe.getTangentAt(d / LVOIE);
            const x = p.position.x + t.x * 2.2, z = p.position.z + t.z * 2.2;
            bouffees.emettre(x, 3.9, z, { duree: vite ? 3.4 : 5, vx: -t.x * vitesse * 0.4 + 0.3, vy: 1.7, vz: -t.z * vitesse * 0.4, t0: 0.5, t1: 3, a: 0.9, c: couleurVapeur });
          }
        }
      }

      // Les passants.
      for (const q of passants) {
        const vue = (q.x - corps.x) ** 2 + (q.z - corps.z) ** 2 < 6400;
        if (q.attend > 0) {
          q.attend -= dt;
          q.vx = q.vz = 0;
        } else {
          const cible = q.pts[q.i];
          const dx = cible[0] - q.x, dz = cible[1] - q.z, d = Math.hypot(dx, dz);
          if (d < 0.2) {
            if (q.i + q.sens >= q.pts.length || q.i + q.sens < 0) { q.sens *= -1; q.attend = q.pause * (0.6 + qq() * 0.8); }
            q.i += q.sens;
          } else {
            q.vx = (dx / d) * q.vit;
            q.vz = (dz / d) * q.vit;
            q.x += q.vx * dt;
            q.z += q.vz * dt;
          }
        }
        const y = vue ? solSous(solides, q.x, q.z, 5) : 0;
        q.f.maj(q.x, y, q.z, q.vx, q.vz, camera, now, dt, etat.teinte, vue);
      }

      bouffees.maj(dt, hauteurEcran, jour);
    },
  };
}
