/* Armadillo en 3D — les ombres du décor qui ne bouge pas, regroupées. Une maison porte son ombre par quinze ou vingt morceaux (les murs, le toit,
   l'auvent, chaque poteau), le bazar par soixante : autant de dessins dans chaque carte d'ombre, plus de deux cents pour la plus fine, refaite à
   chaque image. Pour une carte d'ombre, seule compte la forme : on fond donc ces morceaux, case de terrain par case de terrain, en une seule forme
   par case, et c'est elle que dessinent les cartes. Les morceaux eux-mêmes restent tels quels pour l'image.
   Rien n'est figé pour autant : à chaque image on vérifie que chaque morceau est toujours à sa place, visible, et qu'il porte toujours une ombre.
   Un morceau qui a bougé (une porte, une enseigne, un chariot) ou qui s'est caché (la coupe d'un bâtiment) quitte sa forme pour de bon et porte
   son ombre lui-même : ses triangles y sont aplatis en un point, sans rien refondre (une case peut peser 300 000 sommets). Les cases se fondent au
   début, une par image ; jusque-là ses morceaux portent leur ombre un par un, comme avant : l'ombre est toujours juste. */
import * as THREE from "./vendor/three.module.min.js";

// Ce qui bouge par nature : rien à y fondre.
const BOUGENT = /^(chevaux|betes|diligence|chariot|locomotive|tender|fourgon|voiture|plantes|pierres|terrain)/;
const CASE = 40;
const COTE_OMBRE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
const avantOmbreParDefaut = THREE.Object3D.prototype.onBeforeShadow;
/* La couche des formes, le temps des cartes : à part de celle de l'image (1), pour qu'une carte puisse les dessiner seules (la part fixe, gardée
   d'une image à l'autre, voir ombres.js) ou tout sauf elles (ce qui bouge, par-dessus). */
export const COUCHE_FIXE = 1 << 29;

// Un morceau dont l'ombre ne dépend que de sa forme : la carte d'ombre le dessine avec la matière de profondeur ordinaire de three.
function fondable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.castShadow || !(o.layers.mask & 1)) return false;
  if (o.customDepthMaterial || o.userData.ombrePour || o.onBeforeShadow !== avantOmbreParDefaut) return false;
  const m = o.material;
  if (!m || Array.isArray(m) || !m.visible) return false;
  if ((m.map && m.alphaTest > 0) || m.alphaMap || m.displacementMap || m.clippingPlanes?.length) return false;
  const g = o.geometry;
  if (!g.attributes.position || g.morphAttributes.position) return false;
  return true;
}

export function regrouperLesOmbres(scene) {
  const cases = new Map();
  const morceaux = [];
  for (const racine of scene.children) {
    if (BOUGENT.test(racine.name)) continue;
    racine.traverse((o) => {
      if (!fondable(o)) return;
      const chaine = [];
      for (let p = o; p && p !== scene; p = p.parent) chaine.push(p);
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const c = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
      const cle = `${Math.floor(c.x / CASE)},${Math.floor(c.z / CASE)}`;
      if (!cases.has(cle)) cases.set(cle, { morceaux: [], formes: [], fondue: false });
      const k = cases.get(cle);
      // forme, debut, nb : où sont ses triangles dans la forme de sa case, une fois fondue.
      const m = { o, chaine, mat: Float64Array.from(o.matrixWorld.elements), k, seul: false, forme: null, debut: 0, nb: 0 };
      k.morceaux.push(m);
      morceaux.push(m);
    });
  }
  const listeCases = [...cases.values()];
  const matieres = new Map();
  const matiere = (cote) => {
    if (!matieres.has(cote)) matieres.set(cote, new THREE.MeshBasicMaterial({ side: THREE.FrontSide, shadowSide: cote }));
    return matieres.get(cote);
  };
  let tenues = false;
  // Monte à chaque fois que les formes changent (une case fondue, un morceau sorti) : la part fixe des cartes est alors à refaire.
  let version = 0;

  // Toujours là, visible, à sa place, et porteur d'ombre ?
  const intact = (m) => {
    if (!m.o.castShadow) return false;
    for (const p of m.chaine) if (!p.visible) return false;
    const e = m.o.matrixWorld.elements;
    for (let i = 0; i < 16; i += 1) if (e[i] !== m.mat[i]) return false;
    return true;
  };

  // Le morceau sort de sa forme : ses triangles s'aplatissent en un point, on ne renvoie que ce bout des indices.
  function sortir(m) {
    m.seul = true;
    if (!m.forme || !m.nb) return;
    const I = m.forme.geometry.index;
    I.array.fill(I.array[m.debut], m.debut, m.debut + m.nb);
    I.addUpdateRange(m.debut, m.nb);
    I.needsUpdate = true;
    m.forme = null;
    version += 1;
  }
  function fondre(k) {
    const parCote = new Map();
    for (const m of k.morceaux) {
      if (m.seul) continue;
      const mat = m.o.material, cote = mat.shadowSide ?? COTE_OMBRE[mat.side];
      if (!parCote.has(cote)) parCote.set(cote, []);
      parCote.get(cote).push(m);
    }
    const v = new THREE.Vector3();
    for (const [cote, liste] of parCote) {
      let nv = 0, ni = 0;
      for (const { o } of liste) {
        const g = o.geometry, n = g.index ? g.index.count : g.attributes.position.count;
        nv += g.attributes.position.count;
        ni += Math.max(0, Math.min(n, g.drawRange.start + g.drawRange.count) - g.drawRange.start);
      }
      if (!ni) continue;
      const pos = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
      let bv = 0, bi = 0;
      const morceauxForme = [];
      for (const m of liste) {
        const o = m.o, g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
        for (let i = 0; i < P.count; i += 1) {
          v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
          pos[(bv + i) * 3] = v.x; pos[(bv + i) * 3 + 1] = v.y; pos[(bv + i) * 3 + 2] = v.z;
        }
        const a = g.drawRange.start, b = Math.min(n, a + g.drawRange.count);
        m.debut = bi;
        m.nb = Math.max(0, b - a);
        for (let i = a; i < b; i += 1) idx[bi++] = bv + (I ? I.getX(i) : i);
        bv += P.count;
        morceauxForme.push(m);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setIndex(new THREE.BufferAttribute(idx, 1));
      geo.index.setUsage(THREE.DynamicDrawUsage);
      geo.computeBoundingSphere();
      const f = new THREE.Mesh(geo, matiere(cote));
      f.name = "ombres-groupees";
      f.matrixAutoUpdate = false;
      f.castShadow = true;
      // Hors des cartes d'ombre, la forme n'est sur aucune couche : ni l'image, ni les reflets ne la voient.
      f.layers.mask = 0;
      scene.add(f);
      k.formes.push(f);
      for (const m of morceauxForme) m.forme = f;
    }
    k.fondue = true;
    version += 1;
  }

  return {
    get nbCases() { return listeCases.length; },
    get nbFondues() { return listeCases.filter((k) => k.fondue).length; },
    get version() { return version; },
    get seuls() { return morceaux.filter((m) => m.seul).map((m) => m.chaine.map((p) => p.name).filter(Boolean).reverse().join("/")); },
    // Avant le passage des matières (quand des cartes d'ombre vont se faire) : vérifier, fondre une case au plus, et confier les ombres aux formes.
    avant() {
      if (tenues) this.apres();
      for (const m of morceaux) if (!m.seul && !intact(m)) sortir(m);
      for (const k of listeCases) if (!k.fondue && k.morceaux.some((m) => !m.seul)) { fondre(k); break; }
      for (const m of morceaux) if (!m.seul && m.k.fondue) m.o.castShadow = false;
      tenues = true;
    },
    // Juste avant chaque carte : les formes entrent sur leur couche (la liste de l'image est déjà faite ; ombres.js dit à chaque carte si elle la voit).
    avantCarte() {
      for (const k of listeCases) for (const f of k.formes) f.layers.mask = COUCHE_FIXE;
    },
    // Après le passage des matières : chacun reprend son ombre, les formes ressortent.
    apres() {
      if (!tenues) return;
      for (const m of morceaux) if (!m.seul && m.k.fondue) m.o.castShadow = true;
      for (const k of listeCases) for (const f of k.formes) f.layers.mask = 0;
      tenues = false;
    },
  };
}
