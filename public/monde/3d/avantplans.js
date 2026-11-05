/* Armadillo en 3D — le multiplan : ce qu'il y a tout près de l'objectif, comme devant la caméra d'un dessin animé. Des silhouettes découpées, sombres et un peu floues, qui défilent plus vite que le reste.
   Rien de tout ça n'existe dans le monde : c'est posé devant la caméra, à quelques mètres, et ça glisse selon son déplacement. */
import * as THREE from "./vendor/three.module.min.js";
import * as K from "./kit.js";

const NOIR = "#26150c";
const dessins = {
  saguaro(g, W, H) {
    g.lineCap = "round";
    g.strokeStyle = NOIR;
    g.lineWidth = W * 0.13;
    const x = W * 0.5;
    g.beginPath();
    g.moveTo(x, H);
    g.lineTo(x, H * 0.14);
    g.stroke();
    g.lineWidth = W * 0.08;
    g.beginPath();
    g.moveTo(x, H * 0.62);
    g.lineTo(x - W * 0.26, H * 0.6);
    g.quadraticCurveTo(x - W * 0.32, H * 0.6, x - W * 0.32, H * 0.5);
    g.lineTo(x - W * 0.32, H * 0.3);
    g.stroke();
    g.beginPath();
    g.moveTo(x, H * 0.48);
    g.lineTo(x + W * 0.22, H * 0.46);
    g.quadraticCurveTo(x + W * 0.3, H * 0.46, x + W * 0.3, H * 0.36);
    g.lineTo(x + W * 0.3, H * 0.2);
    g.stroke();
  },
  poteau(g, W, H) {
    g.fillStyle = NOIR;
    g.fillRect(W * 0.46, 0, W * 0.08, H);
    g.fillRect(W * 0.2, H * 0.08, W * 0.6, H * 0.03);
    g.fillRect(W * 0.28, H * 0.16, W * 0.44, H * 0.025);
    for (const x of [0.22, 0.34, 0.66, 0.78]) g.fillRect(W * x, H * 0.055, W * 0.02, H * 0.03);
    g.strokeStyle = NOIR;
    g.lineWidth = 3;
    for (const [x, y] of [[0.23, 0.055], [0.77, 0.055], [0.3, 0.135], [0.7, 0.135]]) {
      g.beginPath();
      g.moveTo(x < 0.5 ? 0 : W, H * (y + 0.05));
      g.quadraticCurveTo(W * (x + (x < 0.5 ? -0.1 : 0.1)), H * (y + 0.03), W * x, H * y);
      g.stroke();
    }
  },
  barriere(g, W, H) {
    g.fillStyle = NOIR;
    for (const x of [0.06, 0.48, 0.9]) g.fillRect(W * x, H * 0.2, W * 0.05, H * 0.8);
    g.save();
    g.translate(0, H * 0.34);
    g.rotate(0.012);
    g.fillRect(0, 0, W, H * 0.07);
    g.restore();
    g.save();
    g.translate(0, H * 0.62);
    g.rotate(-0.01);
    g.fillRect(0, 0, W, H * 0.07);
    g.restore();
  },
  herbes(g, W, H) {
    g.strokeStyle = NOIR;
    g.lineCap = "round";
    let n = 5;
    const r = () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
    for (let i = 0; i < 70; i += 1) {
      const x = W * (0.12 + r() * 0.76), h2 = H * (0.3 + r() * 0.68), pente = (r() - 0.5) * W * 0.34;
      g.lineWidth = 2 + r() * 5;
      g.beginPath();
      g.moveTo(x, H);
      g.quadraticCurveTo(x + pente * 0.2, H - h2 * 0.6, x + pente, H - h2);
      g.stroke();
    }
  },
  roue(g, W, H) {
    g.strokeStyle = NOIR;
    const R = Math.min(W, H) * 0.44, cx = W * 0.5, cy = H * 0.52;
    g.lineWidth = R * 0.11;
    g.beginPath();
    g.arc(cx, cy, R, 0, 6.29);
    g.stroke();
    g.lineWidth = R * 0.05;
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * 6.283 + 0.2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      g.stroke();
    }
    g.fillStyle = NOIR;
    g.beginPath();
    g.arc(cx, cy, R * 0.17, 0, 6.29);
    g.fill();
    g.fillRect(cx - W * 0.42, H * 0.92, W * 0.84, H * 0.08);
  },
  tonneaux(g, W, H) {
    g.fillStyle = NOIR;
    const b = (x, y, w, h) => {
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x - w * 0.12, y + h / 2, x, y + h);
      g.lineTo(x + w, y + h);
      g.quadraticCurveTo(x + w * 1.12, y + h / 2, x + w, y);
      g.closePath();
      g.fill();
    };
    b(W * 0.1, H * 0.4, W * 0.36, H * 0.6);
    b(W * 0.52, H * 0.46, W * 0.34, H * 0.54);
    b(W * 0.34, H * 0.02, W * 0.3, H * 0.42);
  },
  auvent(g, W, H) {
    g.fillStyle = NOIR;
    g.fillRect(0, 0, W, H * 0.34);
    for (let x = 0; x < W; x += W / 12) g.fillRect(x + W / 40, H * 0.32, W / 22, H * 0.09);
    g.fillRect(W * 0.1, 0, W * 0.04, H);
    g.fillRect(W * 0.2, H * 0.34, W * 0.018, H * 0.2);
    g.fillRect(W * 0.14, H * 0.5, W * 0.14, H * 0.22);
    g.fillRect(W * 0.76, H * 0.34, W * 0.01, H * 0.22);
    g.beginPath();
    g.moveTo(W * 0.74, H * 0.56);
    g.lineTo(W * 0.8, H * 0.56);
    g.lineTo(W * 0.815, H * 0.7);
    g.lineTo(W * 0.725, H * 0.7);
    g.closePath();
    g.fill();
  },
};
/* hf : sa hauteur, en part du cadre ; r : sa largeur pour une hauteur de 1 ; pos : où il est sur le chemin ; sens : 0 en bas, 1 en haut. */
const POSES = [
  { d: "saguaro", hf: 0.62, r: 0.62, sens: 0, pos: 0, loin: 14 },
  { d: "herbes", hf: 0.2, r: 1.8, sens: 0, pos: 9, loin: 10 },
  { d: "barriere", hf: 0.24, r: 3.4, sens: 0, pos: 17, loin: 11 },
  { d: "tonneaux", hf: 0.27, r: 1.15, sens: 0, pos: 33, loin: 10 },
  { d: "herbes", hf: 0.26, r: 2, sens: 0, pos: 46, loin: 12 },
  { d: "roue", hf: 0.26, r: 1, sens: 0, pos: 58, loin: 10 },
  { d: "auvent", hf: 0.24, r: 3.2, sens: 1, pos: 26, loin: 12 },
  { d: "auvent", hf: 0.2, r: 2.8, sens: 1, pos: 72, loin: 11 },
];
const TOUR = 84;

export function creerAvantPlans(scene) {
  const textures = {};
  const tex = (nom) => {
    if (textures[nom]) return textures[nom];
    const t = K.peinture(512, 512, (g, W, H) => {
      g.clearRect(0, 0, W, H);
      g.filter = "blur(2.2px)";
      dessins[nom](g, W, H);
      g.filter = "none";
    });
    textures[nom] = t;
    return t;
  };
  const groupe = new THREE.Group();
  groupe.visible = false;
  const pieces = POSES.map((p) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(p.d), transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    m.frustumCulled = false;
    m.renderOrder = 40;
    groupe.add(m);
    return { ...p, m };
  });
  scene.add(groupe);
  const droite = new THREE.Vector3(), haut = new THREE.Vector3(), avant = new THREE.Vector3(), Q = new THREE.Vector3();
  return {
    groupe,
    /* Sur la caméra de ce moment : ils se placent en bas (ou en haut) du cadre, et défilent selon qu'elle glisse. */
    maj(camera, actif, etat) {
      groupe.visible = actif;
      if (!actif) return;
      camera.matrixWorld.extractBasis(droite, haut, avant);
      avant.negate();
      const glisse = camera.position.dot(droite);
      const tanM = Math.tan((camera.fov * Math.PI) / 360), horizon = camera.userData.horizon ?? 0;
      const aspect = camera.aspect;
      // La silhouette prend un peu de la lumière du moment : le contre-jour ne reste pas noir la nuit tombée.
      const k = etat ? 0.55 + 0.45 * Math.min(1, (etat.hauteur ?? 0.5) * 4) : 1;
      for (const p of pieces) {
        const hCadre = 2 * p.loin * tanM;
        const hP = p.hf * hCadre, wP = hP * p.r;
        const large = p.loin * tanM * aspect;
        const span = TOUR * (p.loin / 12);
        let u = ((p.pos * (p.loin / 12) - glisse) % span + span) % span;
        u -= span / 2;
        const montre = Math.abs(u) < large + wP;
        p.m.visible = montre;
        if (!montre) continue;
        const yBord = p.sens ? (1 - horizon) * p.loin * tanM : (-1 - horizon) * p.loin * tanM;
        const yc = p.sens ? yBord - hP / 2 + hCadre * 0.02 : yBord + hP / 2 - hCadre * 0.025;
        Q.copy(camera.position).addScaledVector(avant, p.loin).addScaledVector(droite, u).addScaledVector(haut, yc);
        p.m.position.copy(Q);
        p.m.quaternion.copy(camera.quaternion);
        p.m.scale.set(wP, hP, 1);
        p.m.material.color.setScalar(k);
      }
    },
  };
}
