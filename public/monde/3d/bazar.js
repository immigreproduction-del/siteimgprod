/* Armadillo en 3D — le bazar : tout ce qui traîne dans une ville qui travaille. Tonneaux debout et couchés, sacs, caisses, bidons, charrettes à rayons, ballots de foin, tas de bois.
   C'est ce qui fait la différence entre un décor et un endroit : le plan (P.BAZAR) dit où est chaque chose, ici on dit comment elle est faite. Tout est fondu en quelques appels de dessin. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { atelier } from "./pieces.js";

const { versMonde: M } = P;

function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Un sac de grain : gros en bas, noué en haut, les plis qui tombent du nœud.
function geoSac() {
  const g = new THREE.SphereGeometry(0.31, 14, 12);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const t = (y + 0.31) / 0.62;
    const pli = 1 + Math.sin(a * 7 + y * 6) * 0.05 * t + Math.sin(a * 3) * 0.05;
    const taille = (1.08 - lisse(0.55, 0.95, t) * 0.8) * pli;
    x *= taille * 1.02;
    z *= taille * 0.86;
    y = (t < 0.25 ? 0.05 + t * 0.5 : t * 0.72 + (t > 0.9 ? (t - 0.9) * 1.6 : 0)) - 0.0;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
// Un bidon de lait : le corps, l'épaule, le col, le couvercle.
function geoBidon() {
  const pr = [[0, 0.001], [0, 0.18], [0.03, 0.19], [0.36, 0.19], [0.42, 0.13], [0.47, 0.09], [0.52, 0.09], [0.53, 0.115], [0.56, 0.115], [0.6, 0.06], [0.61, 0.001]];
  return new THREE.LatheGeometry(pr.map(([y, r]) => new THREE.Vector2(r, y)), 12);
}
// Une toile tombée sur quelque chose : ses plis s'ouvrent vers le bas.
function geoBache(w, h, d, graine = 3) {
  const g = new THREE.BoxGeometry(w, h, d, 14, 6, 14);
  const p = g.attributes.position;
  const r = hasard(graine * 37 + 11);
  const a0 = r() * 6, a1 = r() * 6;
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = 1 - (y + h / 2) / h;        // 0 en haut, 1 en bas
    const a = Math.atan2(z / d, x / w);
    const pli = t * (Math.sin(a * 9 + a0) * 0.05 + Math.sin(a * 17 + a1) * 0.025);
    const ouvre = 1 + t * t * 0.09;
    const dessus = y > h / 2 - 1e-3 ? Math.sin(x * 5 + a0) * Math.sin(z * 4 + a1) * 0.02 : 0;
    // Les bords du dessus s'arrondissent.
    const m = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2));
    const bord = y > 0 ? lisse(0.8, 1, m) * 0.05 : 0;
    p.setXYZ(i, x * ouvre + x * pli, y + dessus - bord, z * ouvre + z * pli);
  }
  g.computeVertexNormals();
  return K.uvMetres ? g : g;
}
// La paille : des traits dans tous les sens, plutôt couchés.
let texPaille = null;
function paille() {
  if (texPaille) return texPaille;
  texPaille = K.peinture(512, 512, (t, w, h) => {
    const r = hasard(733);
    t.fillStyle = "#c79a44";
    t.fillRect(0, 0, w, h);
    t.lineCap = "round";
    for (let i = 0; i < 1800; i += 1) {
      const x = r() * w, y = r() * h, a = (r() - 0.5) * 1.1, l = 18 + r() * 44;
      const c = r();
      t.strokeStyle = c > 0.68 ? "rgba(245, 214, 128, 0.7)" : c > 0.3 ? "rgba(190, 142, 58, 0.6)" : "rgba(92, 58, 22, 0.55)";
      t.lineWidth = 1 + r() * 1.6;
      t.beginPath();
      t.moveTo(x, y);
      t.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
      t.stroke();
    }
  });
  texPaille.wrapS = texPaille.wrapT = THREE.RepeatWrapping;
  return texPaille;
}

export function bazar() {
  const groupe = new THREE.Group();
  groupe.name = "bazar";
  const A = atelier(groupe, { texture: "planches", mur: "#8f6236", clair: "#a97a44", plancher: "#9a7043", sombre: "#54392a", toit: "#5e4a3e", base: "#6d4a30", bois: "#7a5636", rampe: "#a97a44" });
  const { m, boite, entre, poutre } = A;
  const toile = K.toon("#d9c8a2"), toileB = K.toon("#c9b48a"), fer = A.uni("#3e3e42"), acier = K.toon("#a9acad"), rouge = A.uni("#a8412c"), bois2 = A.bois("#b5803f", { nb: 4 }), bois3 = A.bois("#8c5a2e", { nb: 3 });
  const sacG = geoSac(), bidonG = geoBidon();

  // Une roue à rayons, dans un plan : la jante, le moyeu, douze rayons.
  const roue = (parent, x, y, z, r, couleur = bois2) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    const jante = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.075, 6, 26), couleur);
    jante.castShadow = true;
    g.add(jante);
    const cercle = new THREE.Mesh(new THREE.TorusGeometry(r + r * 0.05, r * 0.035, 4, 26), fer);
    g.add(cercle);
    const moyeu = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.17, r * 0.2, 0.2, 10), couleur);
    moyeu.rotation.x = Math.PI / 2;
    moyeu.castShadow = true;
    g.add(moyeu);
    for (let k = 0; k < 12; k += 1) {
      const a = (k / 12) * Math.PI * 2;
      const s = boite(r * 0.07, r * 0.92, r * 0.05, couleur, g, null);
      s.position.set(Math.sin(a) * r * 0.54, Math.cos(a) * r * 0.54, 0);
      s.rotation.z = -a;
    }
    return g;
  };

  const TYPES = {
    tonneau: (g) => A.tonneau(0, 0, 0, g),
    couche: (g) => {
      const t = new THREE.Group();
      t.position.set(0, 0.37, 0);
      t.rotation.x = Math.PI / 2;
      g.add(t);
      A.tonneau(0, -0.45, 0, t);
      // Les cales, sinon il roule.
      for (const s of [-1, 1]) boite(0.5, 0.09, 0.1, m.sombre, g, null).position.set(0, 0.045, s * 0.33);
    },
    sac: (g) => {
      const s = new THREE.Mesh(sacG, toile);
      s.castShadow = true;
      g.add(s);
      const lien = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 5, 10), m.sombre);
      lien.rotation.x = Math.PI / 2;
      lien.position.y = 0.61;
      g.add(lien);
    },
    sacs: (g) => {
      for (const [x, y, z, a, s] of [[-0.3, 0, 0.1, 0.4, 1], [0.3, 0, -0.05, 1.8, 1.05], [0.02, 0, -0.42, 3, 0.95], [0, 0.42, -0.08, 0.9, 0.95]]) {
        const q = new THREE.Mesh(sacG, y ? toile : toileB);
        q.position.set(x, y, z);
        q.rotation.y = a;
        q.rotation.z = y ? 0.4 : 0;
        q.scale.setScalar(s);
        q.castShadow = true;
        g.add(q);
      }
    },
    caisse: (g) => A.caisse(0, 0, 0, 0.95, 0, g),
    grandeCaisse: (g) => A.caisse(0, 0, 0, 1.35, 0, g),
    petiteCaisse: (g) => A.caisse(0, 0, 0, 0.62, 0, g),
    table: (g) => {
      const t = new THREE.Mesh(geoBache(1.35, 0.86, 1), toile);
      t.position.y = 0.43;
      t.castShadow = t.receiveShadow = true;
      g.add(t);
    },
    bidon: (g) => {
      const b = new THREE.Mesh(bidonG, acier);
      b.castShadow = true;
      g.add(b);
      for (const s of [-1, 1]) boite(0.03, 0.08, 0.05, fer, g, null).position.set(s * 0.13, 0.5, 0);
    },
    malle: (g) => {
      const b = boite(1, 0.42, 0.58, A.bois("#6e3f2a", { nb: 3 }), g);
      b.position.y = 0.21;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 1, 12, 1, false, 0, Math.PI), A.bois("#6e3f2a", { nb: 3 }));
      c.rotation.z = Math.PI / 2;
      c.rotation.y = 0;
      c.scale.z = 1;
      c.position.y = 0.42;
      c.castShadow = true;
      g.add(c);
      for (const x of [-0.34, 0.34]) boite(0.07, 0.44, 0.6, fer, g, null).position.set(x, 0.21, 0);
      boite(0.1, 0.1, 0.03, A.uni("#c9a24c"), g, null).position.set(0, 0.42, 0.3);
    },
    foin: (g) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.85), K.toon("#ffffff", { map: paille() }));
      b.position.y = 0.35;
      b.castShadow = b.receiveShadow = true;
      g.add(b);
      for (const x of [-0.36, 0.36]) boite(0.04, 0.72, 0.87, m.sombre, g, null).position.set(x, 0.35, 0);
    },
    tas: (g) => {
      // Un tas de ballots, comme sur le dessin : trois dessous, deux dessus.
      for (const [x, y, z, a] of [[-0.85, 0, 0, 0.05], [0.65, 0, 0.05, -0.04], [-0.05, 0.7, 0, 0.1]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.85), K.toon("#ffffff", { map: paille() }));
        b.position.set(x, y + 0.35, z);
        b.rotation.y = a;
        b.castShadow = b.receiveShadow = true;
        g.add(b);
      }
    },
    planches: (g) => {
      const r = hasard(41);
      for (let k = 0; k < 5; k += 1) for (let i = 0; i < 4 - k / 2; i += 1) {
        const p = boite(2.3 + r() * 0.4, 0.07, 0.24, bois2, g, null);
        p.position.set((r() - 0.5) * 0.2, 0.15 + k * 0.08, (i - 1.5) * 0.27 + (r() - 0.5) * 0.04);
        p.rotation.y = (r() - 0.5) * 0.03;
      }
      for (const x of [-0.9, 0.9]) boite(0.12, 0.1, 1.2, m.sombre, g, null).position.set(x, 0.05, 0);
    },
    seau: (g) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.26, 10, 1, true), A.bois("#8c5a2e", { debout: true, nb: 8 }));
      b.position.y = 0.13;
      b.material.side = THREE.DoubleSide;
      g.add(b);
    },
    abreuvoir: (g) => {
      const c = A.bois("#7a5636", { nb: 3 });
      boite(1.9, 0.08, 0.8, c, g).position.set(0, 0.34, 0);
      for (const s of [-1, 1]) {
        boite(1.9, 0.5, 0.07, c, g).position.set(0, 0.45, s * 0.38);
        boite(0.07, 0.5, 0.8, c, g).position.set(s * 0.93, 0.45, 0);
        for (const t of [-0.75, 0.75]) boite(0.1, 0.34, 0.1, m.sombre, g, null).position.set(t, 0.17, s * 0.3);
      }
      const eau = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.7), A.uni("#5f7f83"));
      eau.position.y = 0.58;
      g.add(eau);
    },
    brouette: (g) => {
      const bois = A.bois("#8c5a2e", { nb: 3 });
      boite(0.8, 0.05, 0.5, bois, g).position.set(0.05, 0.42, 0);
      for (const s of [-1, 1]) {
        const c = boite(0.85, 0.24, 0.04, bois, g);
        c.position.set(0.05, 0.54, s * 0.27);
        poutre([-0.62, 0.34, s * 0.2], [0.68, 0.55, s * 0.22], 0.05, 0.05, m.sombre, g, null);
        boite(0.05, 0.36, 0.05, m.sombre, g, null).position.set(0.42, 0.18, s * 0.2);
      }
      const w = roue(g, -0.62, 0.22, 0, 0.22);
      w.scale.z = 0.5;
    },
    charrette: (g) => {
      // La charrette à bras du quai : le plateau, les ridelles ajourées, deux grandes roues, les brancards.
      boite(2.4, 0.09, 1.3, bois2, g).position.set(0, 0.66, 0);
      for (const s of [-1, 1]) {
        for (const y of [0.92, 1.2]) boite(2.4, 0.11, 0.06, bois2, g).position.set(0, y, s * 0.62);
        for (const x of [-1.1, -0.36, 0.36, 1.1]) boite(0.09, 0.72, 0.09, bois3, g).position.set(x, 0.98, s * 0.62);
        roue(g, -0.1, 0.6, s * 0.86, 0.6);
        poutre([1.1, 0.62, s * 0.5], [2.35, 0.08, s * 0.44], 0.1, 0.08, bois3, g);
        boite(0.1, 0.56, 0.1, m.sombre, g, null).position.set(-1, 0.3, s * 0.5);
      }
      for (const y of [0.92, 1.2]) boite(0.06, 0.11, 1.3, bois2, g).position.set(-1.18, y, 0);
      boite(0.1, 0.1, 1.9, m.sombre, g, null).position.set(-0.1, 0.58, 0);
    },
  };
  for (const c of P.BAZAR) {
    const faire = TYPES[c.t];
    if (!faire) continue;
    const g = new THREE.Group();
    const [x, z] = M(c.x, c.y);
    g.position.set(x, c.b || 0, z);
    g.rotation.y = c.a ?? ((c.x * 13.7 + c.y * 7.3) % 6.28);
    groupe.add(g);
    faire(g);
  }
  return K.fusionner(groupe);
}
