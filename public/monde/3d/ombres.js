/* Armadillo en 3D — les ombres du soleil. Quatre cartes emboîtées autour du perso : très fine tout près (refaite à chaque image, ce qui bouge y a son ombre),
   de plus en plus large et de moins en moins souvent refaite à mesure qu'on s'éloigne. Une carte vue du ciel dit en plus ce qui est à couvert : sous un auvent, le ciel n'éclaire plus.
   Tout est calé sur la grille de la carte : l'ombre ne frémit pas quand on marche. Les cartes se dessinent au début du passage des matières (three.js ne sait les faire qu'à ce moment-là). */
import * as THREE from "./vendor/three.module.min.js";

const haut = new THREE.Vector3(0, 1, 0);

export function creerOmbres(renderer, scene, qualite = { ombre: 4096 }) {
  const taille = qualite.ombre >= 4096 ? 4096 : 2048;
  const defs = [
    { demi: 22, periode: 1, taille },
    { demi: 72, periode: 2, taille },
    { demi: 260, periode: 7, taille },
    { demi: 1500, periode: 31, taille, relief: true },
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
    return { ...d, l, portee, matrice: new THREE.Matrix4(), texel: (2 * d.demi) / d.taille, prete: false, aFaire: false };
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
      o.onBeforeShadow = (r, ob, cam, camOmbre, geo) => { if (camOmbre !== camGrande) { geo.userData.compte = geo.drawRange.count; geo.drawRange.count = 0; } };
      o.onAfterShadow = (r, ob, cam, camOmbre, geo) => { if (camOmbre !== camGrande) geo.drawRange.count = geo.userData.compte; };
    });
  }

  const dir = new THREE.Vector3(), droite = new THREE.Vector3(), dessus = new THREE.Vector3(), c = new THREE.Vector3();
  const avant = new THREE.Vector3(0, 0, 0);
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
    // Avant le passage des matières : dit ce qui doit être refait.
    preparer(direction, x, y, z) {
      image += 1;
      dir.copy(direction).normalize();
      const aTourne = dir.distanceToSquared(avant) > 4e-6;
      if (aTourne) avant.copy(dir);
      let travail = false;
      for (let i = 0; i < cartes.length; i += 1) {
        const k = cartes[i];
        if (k.prete && !aTourne && (image + i) % k.periode !== 0) continue;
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
      if (travail) renderer.shadowMap.needsUpdate = true;
    },
    // Après le passage des matières : les cartes sont faites, on note d'où elles ont été prises.
    finir() {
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
