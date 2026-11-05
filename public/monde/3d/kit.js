/* Armadillo en 3D — le kit de la région : les matières dessinées en code (planches, tuiles, sable) et les contours d'encre.
   Tous les bâtiments d'Armadillo puiseront ici : c'est ce qui les fera se ressembler, sans image.
   Les textures se répètent en mètres : uvMetres donne aux boîtes des coordonnées en mètres, comme ExtrudeGeometry. */
import * as THREE from "./vendor/three.module.min.js";

export const ENCRE = "#241610";

// Les ombres tranchées du dessin animé : trois tons seulement.
const degrade = (() => {
  const t = new THREE.DataTexture(new Uint8Array([120, 190, 255]), 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();

export const toon = (couleur, opts = {}) => new THREE.MeshToonMaterial({ color: couleur, gradientMap: degrade, ...opts });
export const encre = () => new THREE.MeshBasicMaterial({ color: ENCRE, side: THREE.BackSide });

// Un hasard qui donne le même dessin à chaque chargement.
function hasard(graine) {
  let g = graine;
  return () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
}
const eclaircir = (hex, k) => {
  const c = new THREE.Color(hex);
  c.offsetHSL(0, 0, k);
  return `#${c.getHexString()}`;
};

const caches = new Map();
function texture(cle, largeurM, hauteurM, dessine) {
  if (caches.has(cle)) return caches.get(cle);
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  dessine(c.getContext("2d"), 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / largeurM, 1 / hauteurM);
  t.anisotropy = 8;
  caches.set(cle, t);
  return t;
}

// Des planches : les joints à l'encre, un ton par planche, du fil dans le bois, quelques clous.
function texturePlanches(base, debout, nb) {
  return texture(`planches-${base}-${debout}-${nb}`, debout ? 2 : 4, debout ? 4 : 2, (g, n) => {
    const r = hasard(base.length * 977 + nb * 131 + (debout ? 7 : 3));
    const pas = n / nb;
    if (debout) { g.translate(n, 0); g.rotate(Math.PI / 2); }
    for (let i = 0; i < nb; i += 1) {
      g.fillStyle = eclaircir(base, (r() - 0.5) * 0.07);
      g.fillRect(0, i * pas, n, pas);
      g.strokeStyle = "rgba(30, 15, 8, 0.2)";
      g.lineWidth = 1.5;
      for (let k = 0; k < 5; k += 1) {
        const y = i * pas + r() * pas, x = r() * n;
        g.beginPath();
        g.moveTo(x, y);
        g.bezierCurveTo(x + 40, y + 3, x + 90, y - 3, x + 60 + r() * 130, y + (r() - 0.5) * 4);
        g.stroke();
      }
      g.fillStyle = "rgba(255, 235, 200, 0.12)";
      g.fillRect(0, i * pas + 2, n, 2);
      g.fillStyle = ENCRE;
      g.fillRect(0, i * pas - 1.5, n, 3);
      const coupe = r() * n;
      g.fillRect(coupe, i * pas, 3, pas);
      g.fillStyle = "rgba(25, 12, 6, 0.75)";
      for (const dx of [8, -8]) {
        g.beginPath();
        g.arc(coupe + dx, i * pas + pas * 0.3, 2, 0, Math.PI * 2);
        g.arc(coupe + dx, i * pas + pas * 0.72, 2, 0, Math.PI * 2);
        g.fill();
      }
    }
  });
}

export const planches = (base, { debout = false, nb = 8 } = {}) => toon("#ffffff", { map: texturePlanches(base, debout, nb) });

// Des clins : des planches qui se recouvrent, l'ombre sous chacune. La façade bleue, la blanche, la verte.
function textureClins(base, nb) {
  return texture(`clins-${base}-${nb}`, 3, 2, (g, n) => {
    const r = hasard(base.length * 613 + nb * 37);
    const pas = n / nb;
    for (let i = 0; i < nb; i += 1) {
      const dessus = i * pas;
      g.fillStyle = eclaircir(base, (r() - 0.5) * 0.05);
      g.fillRect(0, dessus, n, pas);
      const d = g.createLinearGradient(0, dessus, 0, dessus + pas);
      d.addColorStop(0, "rgba(255, 240, 215, 0.14)");
      d.addColorStop(0.75, "rgba(0, 0, 0, 0)");
      d.addColorStop(1, "rgba(25, 12, 8, 0.32)");
      g.fillStyle = d;
      g.fillRect(0, dessus, n, pas);
      g.strokeStyle = "rgba(30, 15, 8, 0.14)";
      g.lineWidth = 1.2;
      for (let k = 0; k < 3; k += 1) {
        const y = dessus + r() * pas, x = r() * n;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 40 + r() * 120, y + (r() - 0.5) * 3);
        g.stroke();
      }
      g.fillStyle = ENCRE;
      g.fillRect(0, dessus + pas - 2, n, 2.5);
      g.fillRect(r() * n, dessus, 2.5, pas);
      // La peinture écaillée.
      g.fillStyle = "rgba(95, 62, 38, 0.3)";
      for (let k = 0; k < 2; k += 1) g.fillRect(r() * n, dessus + r() * pas * 0.7, 8 + r() * 36, 2 + r() * 4);
    }
  });
}
export const clins = (base, { nb = 10 } = {}) => toon("#ffffff", { map: textureClins(base, nb) });

// Des briques : un rang sur deux décalé, le mortier à l'encre pâle.
export const briques = (base) => toon("#ffffff", {
  map: texture(`briques-${base}`, 1.6, 1.2, (g, n) => {
    const r = hasard(base.length * 271);
    const rangs = 16, cols = 8, h = n / rangs, w = n / cols;
    g.fillStyle = "#5a4a3c";
    g.fillRect(0, 0, n, n);
    for (let y = 0; y < rangs; y += 1) {
      for (let x = -1; x < cols + 1; x += 1) {
        g.fillStyle = eclaircir(base, (r() - 0.5) * 0.11);
        g.fillRect(x * w + (y % 2) * w / 2 + 1.5, y * h + 1.5, w - 3, h - 3);
      }
    }
  }),
});

// De l'enduit : une pâte claire, fissurée, qui tombe par plaques.
export const enduit = (base) => toon("#ffffff", {
  map: texture(`enduit-${base}`, 4, 4, (g, n) => {
    const r = hasard(base.length * 449);
    g.fillStyle = base;
    g.fillRect(0, 0, n, n);
    for (let k = 0; k < 40; k += 1) {
      g.fillStyle = `rgba(${r() > 0.5 ? "255, 245, 225" : "70, 45, 30"}, ${0.03 + r() * 0.07})`;
      g.beginPath();
      g.ellipse(r() * n, r() * n, 12 + r() * 60, 8 + r() * 34, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = "rgba(45, 28, 18, 0.55)";
    g.lineWidth = 1.5;
    for (let k = 0; k < 4; k += 1) {
      let x = r() * n, y = r() * n;
      g.beginPath();
      g.moveTo(x, y);
      for (let s = 0; s < 6; s += 1) { x += (r() - 0.5) * 34; y += r() * 26; g.lineTo(x, y); }
      g.stroke();
    }
    // Là où l'enduit est tombé, la brique apparaît.
    for (let k = 0; k < 1; k += 1) {
      const x = r() * n, y = r() * n, w = 28 + r() * 30, h = 16 + r() * 16;
      g.fillStyle = "#94603f";
      g.fillRect(x, y, w, h);
      g.strokeStyle = ENCRE;
      g.lineWidth = 1.5;
      g.strokeRect(x, y, w, h);
      g.beginPath();
      for (let yy = y + 7; yy < y + h; yy += 7) { g.moveTo(x, yy); g.lineTo(x + w, yy); }
      g.stroke();
    }
  }),
});

export const tuiles = (base) => toon("#ffffff", {
  map: texture(`tuiles-${base}`, 2.4, 2.4, (g, n) => {
    const r = hasard(991);
    const rangs = 8, cols = 7, h = n / rangs, w = n / cols;
    for (let y = 0; y < rangs; y += 1) {
      for (let x = -1; x < cols + 1; x += 1) {
        const px = x * w + (y % 2) * w / 2;
        g.fillStyle = eclaircir(base, (r() - 0.5) * 0.1);
        g.fillRect(px, y * h, w, h);
        g.strokeStyle = ENCRE;
        g.lineWidth = 2.5;
        g.strokeRect(px, y * h, w, h);
      }
    }
  }),
});

export const sable = () => toon("#ffffff", {
  map: texture("sable", 9, 9, (g, n) => {
    const r = hasard(4242);
    g.fillStyle = "#e6be82";
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 90; i += 1) {
      g.fillStyle = r() > 0.5 ? "rgba(255, 228, 170, 0.5)" : "rgba(186, 136, 84, 0.42)";
      g.beginPath();
      g.ellipse(r() * n, r() * n, 3 + r() * 26, 2 + r() * 8, r() * 3, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 70; i += 1) {
      g.fillStyle = "rgba(92, 62, 40, 0.65)";
      g.fillRect(r() * n, r() * n, 2 + r() * 2, 2 + r() * 2);
    }
  }),
});

// Donne à une boîte des coordonnées de texture en mètres (les planches gardent leur taille, quelle que soit la boîte).
export function uvMetres(geo, w, h, d) {
  const uv = geo.attributes.uv;
  const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f += 1) {
    for (let v = 0; v < 4; v += 1) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * faces[f][0], uv.getY(i) * faces[f][1]);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

// Le contour d'encre : la même forme un peu plus grande, retournée et toute sombre, autour de l'objet.
function grossie(geo, e) {
  const g = geo.clone();
  g.computeBoundingBox();
  const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3());
  g.translate(-c.x, -c.y, -c.z);
  g.scale(1 + 2 * e / Math.max(t.x, 1e-3), 1 + 2 * e / Math.max(t.y, 1e-3), 1 + 2 * e / Math.max(t.z, 1e-3));
  g.translate(c.x, c.y, c.z);
  return g;
}
const grossies = new WeakMap();
function grossieCache(geo, e) {
  let parE = grossies.get(geo);
  if (!parE) grossies.set(geo, (parE = new Map()));
  if (!parE.has(e)) parE.set(e, grossie(geo, e));
  return parE.get(e);
}
export function encrer(mesh, matEncre, e = 0.035) {
  const contour = new THREE.Mesh(grossieCache(mesh.geometry, e), matEncre);
  mesh.add(contour);
  return mesh;
}
export function encrerInstances(inst, matEncre, e = 0.02) {
  const contour = new THREE.InstancedMesh(grossie(inst.geometry, e), matEncre, inst.count);
  contour.instanceMatrix = inst.instanceMatrix;
  inst.parent.add(contour);
  return contour;
}

// Ce qui ne bouge pas n'a pas besoin d'être mille objets : on fond tout ce qui partage une matière en un seul, ce qui évite au
// processeur mille appels de dessin par image. Restent à part : les instances, ce qui est marqué userData.vivant (ce qui s'anime)
// et l'auvent du groupe, qui s'efface seul et se fusionne de son côté.
const ATTRIBUTS = [["position", 3], ["normal", 3], ["uv", 2]];
export function fusionner(racine) {
  racine.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(racine.matrixWorld).invert();
  const relatif = new THREE.Matrix4();
  const lots = new Map(), retires = [];
  const visite = (o) => {
    if (o === racine.userData.auvent || o.userData.vivant) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material)) {
      const cle = [o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join();
      if (!lots.has(cle)) lots.set(cle, { exemple: o, geos: [] });
      const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      if (!geo.attributes.normal) geo.computeVertexNormals();
      geo.applyMatrix4(relatif.multiplyMatrices(inverse, o.matrixWorld));
      lots.get(cle).geos.push(geo);
      retires.push(o);
    }
    o.children.forEach(visite);
  };
  racine.children.forEach(visite);
  for (const o of retires) o.parent?.remove(o);
  for (const { exemple, geos } of lots.values()) {
    const total = geos.reduce((n, g) => n + g.attributes.position.count, 0);
    const geo = new THREE.BufferGeometry();
    for (const [nom, taille] of ATTRIBUTS) {
      const valeurs = new Float32Array(total * taille);
      let ici = 0;
      for (const g of geos) {
        const a = g.attributes[nom];
        if (a) for (let i = 0; i < a.count; i += 1) for (let k = 0; k < taille; k += 1) valeurs[ici + i * taille + k] = a.array[i * a.itemSize + k];
        ici += g.attributes.position.count * taille;
      }
      geo.setAttribute(nom, new THREE.BufferAttribute(valeurs, taille));
    }
    const m = new THREE.Mesh(geo, exemple.material);
    m.castShadow = exemple.castShadow;
    m.receiveShadow = exemple.receiveShadow;
    m.renderOrder = exemple.renderOrder;
    m.matrixAutoUpdate = false;
    racine.add(m);
  }
  // Les groupes vidés par la fusion ne servent plus à rien.
  const vide = (o) => {
    for (const c of [...o.children]) vide(c);
    if (o !== racine && o.isGroup && o.children.length === 0 && !o.userData.vivant && o !== racine.userData.auvent) o.parent?.remove(o);
  };
  vide(racine);
  return racine;
}

// Une lueur douce autour d'une lampe, pour la nuit.
export function lueur(couleur, taille) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const d = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  d.addColorStop(0, couleur);
  d.addColorStop(1, "rgba(255, 180, 90, 0)");
  g.fillStyle = d;
  g.fillRect(0, 0, 128, 128);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
  s.scale.setScalar(taille);
  return s;
}

// Du texte peint, sur une planche ou sur une affiche.
export function peinture(largeurPx, hauteurPx, dessine) {
  const c = document.createElement("canvas");
  c.width = largeurPx;
  c.height = hauteurPx;
  dessine(c.getContext("2d"), largeurPx, hauteurPx);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export const POLICE = '"Oswald", Impact, "Arial Narrow", sans-serif';
