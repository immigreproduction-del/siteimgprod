/* Armadillo en 3D — les ombres du soleil. Quatre cartes emboîtées autour du perso : très fine tout près (refaite à chaque image, ce qui bouge y a son ombre),
   de plus en plus large et de moins en moins souvent refaite à mesure qu'on s'éloigne. Une carte vue du ciel dit en plus ce qui est à couvert : sous un auvent, le ciel n'éclaire plus.
   Tout est calé sur la grille de la carte : l'ombre ne frémit pas quand on marche. Les cartes se dessinent au début du passage des matières (three.js ne sait les faire qu'à ce moment-là). */
import * as THREE from "./vendor/three.module.min.js";
import { regrouperLesOmbres } from "./ombres-groupees.js";

/* Ce qui ne porte que son ombre pendant le passage des matières : hors de l'image (couche vide), il revient pour chaque carte (les plantes, dont un
   double ne garde que ce que voit la caméra, voir flore.js). */
export const OMBRE_SEULE = new Set();

const haut = new THREE.Vector3(0, 1, 0);

export function creerOmbres(renderer, scene, qualite = { ombre: 4096 }) {
  const taille = qualite.ombre >= 4096 ? 4096 : 2048;
  /* periode, phase : la carte est refaite quand image % periode === phase. Jamais deux des grandes dans la même image : la deuxième les images paires,
     la troisième et la quatrième des impaires qui ne tombent jamais ensemble. Refaites ensemble, elles faisaient des images de 1,5 ms plus lentes. */
  const defs = [
    { demi: 22, periode: 1, phase: 0, taille },
    { demi: 72, periode: 2, phase: 0, taille },
    { demi: 260, periode: 8, phase: 1, taille },
    { demi: 1500, periode: 32, phase: 5, taille, relief: true },
  ];
  renderer.shadowMap.autoUpdate = false;
  const cartes = defs.map((d) => {
    const l = new THREE.DirectionalLight(0xffffff, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(d.taille, d.taille);
    l.shadow.autoUpdate = false;
    l.shadow.bias = 0;
    l.shadow.normalBias = 0;
    const portee = Math.max(700, d.demi * 2.2);
    Object.assign(l.shadow.camera, { left: -d.demi, right: d.demi, top: d.demi, bottom: -d.demi, near: 1, far: portee * 2 });
    l.shadow.camera.updateProjectionMatrix();
    scene.add(l, l.target);
    return { ...d, l, portee, matrice: new THREE.Matrix4(), texel: (2 * d.demi) / d.taille, prete: false, aFaire: false, dir: new THREE.Vector3() };
  });

  // Vue du ciel : ce qui couvre chaque point. Une seule, assez grande pour la ville, refaite quand on s'éloigne.
  const vueCiel = new THREE.DirectionalLight(0xffffff, 0);
  vueCiel.castShadow = true;
  vueCiel.shadow.mapSize.set(2048, 2048);
  vueCiel.shadow.autoUpdate = false;
  Object.assign(vueCiel.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 1, far: 300 });
  vueCiel.shadow.camera.updateProjectionMatrix();
  scene.add(vueCiel, vueCiel.target);
  const couvert = { l: vueCiel, matrice: new THREE.Matrix4(), cx: 1e9, cz: 1e9, profondeur: 299, ok: false, aFaire: false };

  // Le relief ne porte d'ombre que sur la plus grande carte : tout près, le sol s'ombrerait lui-même pour rien.
  const camGrande = cartes[3].l.shadow.camera;
  const t = scene.getObjectByName("terrain");
  if (t) {
    t.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.userData.ombrePour = (camOmbre) => camOmbre === camGrande;
    });
  }
  /* Ce qui n'a rien à dessiner dans une carte n'y entre pas : three préparerait quand même chacun de ces dessins vides (le programme, les uniformes),
     une cinquantaine par carte (le relief hors de la grande, les plantes hors de la boîte, voir flore.js). Juste avant chaque carte, quand sa caméra
     est placée, chaque objet qui le sait (userData.ombrePour) dit s'il y porte une ombre. */
  const porteurs = [];
  scene.traverse((o) => { if (o.userData.ombrePour) porteurs.push(o); });
  // Le décor qui ne bouge pas porte son ombre en quelques formes fondues (ombres-groupees.js).
  const groupees = regrouperLesOmbres(scene);
  for (const l of [...cartes.map((k) => k.l), vueCiel]) {
    const placer = l.shadow.updateMatrices.bind(l.shadow);
    l.shadow.updateMatrices = (lumiere, vp) => {
      placer(lumiere, vp);
      for (const o of porteurs) o.castShadow = o.userData.ombrePour(l.shadow.camera);
      groupees.avantCarte();
      for (const o of OMBRE_SEULE) o.layers.mask = 1;
    };
  }

  const dir = new THREE.Vector3(), droite = new THREE.Vector3(), dessus = new THREE.Vector3(), c = new THREE.Vector3();
  let image = 0;

  function caler(carte, cx, cy, cz) {
    droite.crossVectors(dir, haut).normalize();
    dessus.crossVectors(droite, dir).normalize();
    c.set(cx, cy, cz);
    const pas = carte.texel * 2;
    const u = Math.round(c.dot(droite) / pas) * pas, v = Math.round(c.dot(dessus) / pas) * pas, w = c.dot(dir);
    c.copy(droite).multiplyScalar(u).addScaledVector(dessus, v).addScaledVector(dir, w);
    carte.l.target.position.copy(c);
    carte.l.position.copy(c).addScaledVector(dir, carte.portee);
    carte.l.updateMatrixWorld();
    carte.l.target.updateMatrixWorld();
  }

  return {
    cartes,
    couvert,
    groupees,
    // Avant le passage des matières : dit ce qui doit être refait.
    preparer(direction, x, y, z) {
      image += 1;
      dir.copy(direction).normalize();
      let travail = false;
      for (let i = 0; i < cartes.length; i += 1) {
        const k = cartes[i];
        // Le soleil qui tourne doucement (l'heure qui passe) attend le tour de chaque carte ; un vrai saut de direction la refait tout de suite.
        if (k.prete && dir.distanceToSquared(k.dir) < 1e-4 && image % k.periode !== k.phase) continue;
        k.dir.copy(dir);
        caler(k, x, y, z);
        k.l.shadow.needsUpdate = true;
        k.aFaire = true;
        travail = true;
      }
      if (Math.hypot(x - couvert.cx, z - couvert.cz) > 40) {
        couvert.cx = Math.round(x / 8) * 8;
        couvert.cz = Math.round(z / 8) * 8;
        vueCiel.target.position.set(couvert.cx, 0, couvert.cz);
        // Presque à la verticale : la vue tombe droit, sans se perdre dans le « haut » de la caméra.
        vueCiel.position.set(couvert.cx + 0.001, 200, couvert.cz + 0.002);
        vueCiel.updateMatrixWorld();
        vueCiel.target.updateMatrixWorld();
        vueCiel.shadow.needsUpdate = true;
        couvert.aFaire = true;
        travail = true;
      }
      if (travail) {
        renderer.shadowMap.needsUpdate = true;
        groupees.avant();
      }
    },
    // Après le passage des matières : les cartes sont faites, on note d'où elles ont été prises.
    finir() {
      groupees.apres();
      for (const k of cartes) {
        if (!k.aFaire) continue;
        k.matrice.copy(k.l.shadow.matrix);
        k.prete = true;
        k.aFaire = false;
      }
      if (couvert.aFaire) {
        couvert.matrice.copy(vueCiel.shadow.matrix);
        couvert.ok = true;
        couvert.aFaire = false;
      }
    },
    // Force tout à se refaire au prochain tour (changement d'heure brusque, retour de dedans).
    oublier() {
      for (const k of cartes) k.prete = false;
      couvert.cx = 1e9;
    },
  };
}
