/* Armadillo en 3D — les ombres du soleil. Quatre cartes emboîtées autour du perso : très fine tout près (refaite à chaque image, ce qui bouge y a son ombre),
   de plus en plus large et de moins en moins souvent refaite à mesure qu'on s'éloigne. Une carte vue du ciel dit en plus ce qui est à couvert : sous un auvent, le ciel n'éclaire plus.
   Tout est calé sur la grille de la carte : l'ombre ne frémit pas quand on marche. Les cartes se dessinent au début du passage des matières (three.js ne sait les faire qu'à ce moment-là). */
import * as THREE from "./vendor/three.module.min.js";
import { regrouperLesOmbres, COUCHE_FIXE } from "./ombres-groupees.js";

/* Ce qui ne porte que son ombre pendant le passage des matières : hors de l'image (couche vide), il revient pour chaque carte (les plantes, dont un
   double ne garde que ce que voit la caméra, voir flore.js). */
export const OMBRE_SEULE = new Set();

/* La matière de profondeur des cartes : three.js n'en a qu'une pour tout ce qui n'a pas la sienne. Passant d'une plante (des instances) à un cheval
   (un squelette), puis à une bête ou à un mur, il devait chaque fois chercher un autre programme : calculer tous ses paramètres et sa clé, cinq à six
   fois par image. Ce qui a des instances ou un squelette prend donc sa jumelle, une par sorte, qui garde toujours le même programme ; la matière
   commune ne sert plus qu'au reste. Sauf ce dont la matière découpe sa transparence (une texture et alphaTest, un masque, un relief, une coupe) : three.js
   en fait déjà une copie par matière, on la lui laisse. La jumelle est rendue par l'objet lui-même (customDepthMaterial, qu'il garde s'il en a une). */
const JUMELLES_PROFONDEUR = new Map();
export function jumelleProfondeur(o) {
  const m = o.material, g = o.geometry;
  if (!m || Array.isArray(m) || (m.map && m.alphaTest > 0) || m.alphaMap || (m.displacementMap && m.displacementScale !== 0) || m.clippingPlanes?.length) return undefined;
  if (g?.morphAttributes && (g.morphAttributes.position || g.morphAttributes.normal || g.morphAttributes.color)) return undefined;
  const cle = (o.isSkinnedMesh ? "s" : "") + (o.isInstancedMesh ? "i" + (o.instanceColor ? "c" : "") + (o.morphTexture ? "m" : "") : "");
  let j = JUMELLES_PROFONDEUR.get(cle);
  if (!j) JUMELLES_PROFONDEUR.set(cle, (j = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })));
  return j;
}
for (const C of [THREE.InstancedMesh, THREE.SkinnedMesh]) {
  Object.defineProperty(C.prototype, "customDepthMaterial", {
    configurable: true,
    get() { return this.profondeurPropre ?? jumelleProfondeur(this); },
    set(v) { this.profondeurPropre = v; },
  });
}

/* La boîte d'une carte, telle que three.js lui demande si chaque objet y entre : elle note en plus où tombe ce qui y entre (voir la part fixe). */
class BoiteSuivie extends THREE.Frustum {
  intersectsObject(o) {
    const dedans = super.intersectsObject(o);
    if (dedans && this.suivi) this.suivi(o);
    return dedans;
  }
}

const haut = new THREE.Vector3(0, 1, 0);

export function creerOmbres(renderer, scene, qualite = { ombre: 4096 }) {
  const taille = qualite.ombre >= 4096 ? 4096 : 2048;
  /* periode, phase : la carte est refaite quand image % periode === phase. Jamais deux des grandes dans la même image : la deuxième les images paires,
     la troisième et la quatrième des impaires qui ne tombent jamais ensemble. Refaites ensemble, elles faisaient des images de 1,5 ms plus lentes.
     fixe : la carte garde à part ce qui ne bouge pas (voir plus bas). */
  const defs = [
    { demi: 22, periode: 1, phase: 0, taille, fixe: true },
    { demi: 72, periode: 2, phase: 0, taille, fixe: true },
    { demi: 260, periode: 8, phase: 1, taille },
    { demi: 1500, periode: 32, phase: 5, taille, relief: true },
  ];
  renderer.shadowMap.autoUpdate = false;
  /* La part fixe des deux cartes fines, refaites le plus souvent : ce qui ne bouge pas (les formes fondues d'ombres-groupees.js, les plantes et les
     pierres, l'essentiel des triangles) est dessiné seul dans une carte à part, une « lumière » qui précède la vraie et ne se refait que si la carte a
     bougé (le soleil, son cadre) ou si ce qu'elle porte a changé (une case fondue, un morceau sorti de sa forme, les plantes rangées à nouveau).
     La vraie carte en reçoit la copie, couleur et profondeur, texel pour texel ; puis ce qui bouge s'y dessine par-dessus, comme avant : chaque texel
     garde ce qui est le plus près du soleil, la carte est la même au bit près. D'une image à l'autre, on ne recopie même que là où ce qui bouge était
     passé la fois d'avant (la boîte de la carte note où tombe chaque objet qu'elle laisse entrer). Le cadre suit le perso : en marchant, il bouge
     presque à chaque image ; la carte se fait alors d'un coup, comme avant, et la part fixe attend qu'il se pose (le même cadre deux fois de suite). */
  const nouvelleLumiere = (d) => {
    const l = new THREE.DirectionalLight(0xffffff, 0);
    l.castShadow = true;
    l.shadow.mapSize.set(d.taille, d.taille);
    l.shadow.autoUpdate = false;
    l.shadow.bias = 0;
    l.shadow.normalBias = 0;
    return l;
  };
  const cartes = defs.map((d) => {
    // La lumière de la part fixe entre dans la scène juste avant la sienne : three.js dessine les cartes dans l'ordre des lumières.
    const lf = d.fixe ? nouvelleLumiere(d) : null;
    if (lf) scene.add(lf, lf.target);
    const l = nouvelleLumiere(d);
    const portee = Math.max(700, d.demi * 2.2);
    for (const x of lf ? [l, lf] : [l]) {
      Object.assign(x.shadow.camera, { left: -d.demi, right: d.demi, top: d.demi, bottom: -d.demi, near: 1, far: portee * 2 });
      x.shadow.camera.updateProjectionMatrix();
    }
    scene.add(l, l.target);
    /* fixe : la lumière de la part fixe ; contenu : ce qu'elle porte (où était la carte, le soleil, la version des formes et des plantes) ; avant : la
       même chose, la fois d'avant. mode : comment se fait la carte cette fois-ci (« plein » : tout d'un coup ; « copie » : la part fixe, puis ce qui bouge ;
       « refaire » : la part fixe se refait d'abord). complet : la vraie carte ne diffère de la part fixe qu'aux rectangles notés (taches). */
    let fixe = null;
    if (lf) {
      l.shadow._frustum = new BoiteSuivie();
      const etat = () => ({ p: new THREE.Vector3(1e9, 0, 0), dir: new THREE.Vector3(), formes: -1, plantes: -1 });
      fixe = { l: lf, ok: false, contenu: etat(), avant: etat(), mode: "plein", complet: false, taches: [], nouvelles: [], attendus: 0, appels: 0 };
    }
    return { ...d, l, portee, matrice: new THREE.Matrix4(), texel: (2 * d.demi) / d.taille, prete: false, aFaire: false, dir: new THREE.Vector3(), fixe };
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
  /* Les plantes et les pierres (OMBRE_SEULE, flore.js) sont de la part fixe : elles ne bougent que quand on les range à nouveau autour du perso
     (userData.version), qu'on les cache ou qu'on les montre. Leur version monte alors. */
  const plantes = porteurs.filter((o) => o.isInstancedMesh), connues = new Set(plantes);
  const empreinte = [];
  let versionPlantes = 0;
  function suivrePlantes() {
    let change = false;
    plantes.forEach((o, i) => {
      let vis = 1, p = o;
      for (; p.parent; p = p.parent) if (!p.visible) vis = 0;
      if (!o.visible || p !== scene) vis = 0;
      const v = [o.userData.version ?? 0, o.count, vis];
      for (let j = 0; j < 3; j += 1) if (empreinte[i * 3 + j] !== v[j]) { empreinte[i * 3 + j] = v[j]; change = true; }
    });
    if (change) versionPlantes += 1;
  }

  /* Ce que voit chaque carte : three.js choisit ce qu'il dessine dans une carte selon les couches de la caméra de l'image (celle du passage des
     matières). On les règle donc juste avant chaque carte, et on les rend après : la part fixe (COUCHE_FIXE) et le reste (la couche de l'image). */
  let vu = null, masqueVu = 1;
  const gl = renderer.getContext();
  const info = renderer.info.render;
  // La copie de la part fixe dans la vraie carte : couleur et profondeur, texel pour texel, sur tout ou sur des rectangles [x0, y0, x1, y1].
  function copier(de, vers, rects) {
    const st = renderer.state, P = renderer.properties;
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(de).__webglFramebuffer);
    st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.get(vers).__webglFramebuffer);
    st.buffers.color.setMask(true);
    st.buffers.depth.setMask(true);
    // La couleur, puis la profondeur : ensemble, la copie prenait cinq fois plus de temps (ANGLE, sous Direct3D 11).
    for (const bits of [gl.COLOR_BUFFER_BIT, gl.DEPTH_BUFFER_BIT]) {
      if (!rects) gl.blitFramebuffer(0, 0, de.width, de.height, 0, 0, vers.width, vers.height, bits, gl.NEAREST);
      else for (const [x0, y0, x1, y1] of rects) gl.blitFramebuffer(x0, y0, x1, y1, x0, y0, x1, y1, bits, gl.NEAREST);
    }
    st.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
  }
  /* Ce que three.js efface en prenant une carte pour cible : rien, pour une carte qu'on ne fait que retoucher (la part fixe y est déjà, sauf là où
     ce qui bouge était passé). */
  const garder = new Set();
  const effacer = renderer.clear;
  renderer.clear = function (...a) {
    const cible = this.getRenderTarget();
    if (cible && garder.delete(cible)) return;
    return effacer.apply(this, a);
  };
  /* Où tombe un objet qui entre dans la carte k (ce qui bouge, la part fixe étant dessinée à part) : la boule qui l'englobe, élargie (un cheval tend
     le cou, un rien dépasse), vue du soleil, en texels de la carte, deux de marge. Et le nombre de dessins qu'il fera. */
  const v = new THREE.Vector3();
  const noter = (k) => (o) => {
    const f = k.fixe, s = o.boundingSphere ?? o.geometry.boundingSphere;
    const r = s.radius * o.matrixWorld.getMaxScaleOnAxis() * 1.25 + 0.3;
    v.copy(s.center).applyMatrix4(o.matrixWorld).applyMatrix4(k.l.shadow.matrix);
    const T = k.taille, ru = (r / (2 * k.demi)) * T;
    const x0 = Math.max(0, Math.floor(v.x * T - ru) - 2), x1 = Math.min(T, Math.ceil(v.x * T + ru) + 2);
    const y0 = Math.max(0, Math.floor(v.y * T - ru) - 2), y1 = Math.min(T, Math.ceil(v.y * T + ru) + 2);
    if (x1 > x0 && y1 > y0) f.nouvelles.push([x0, y0, x1, y1]);
    f.attendus += Array.isArray(o.material) ? Math.max(1, o.geometry.groups.length) : 1;
  };
  // Les rectangles d'une carte : trop nombreux, un seul qui les englobe tous.
  const ranger = (liste) => {
    if (liste.length <= 24) return liste;
    const u = [Infinity, Infinity, 0, 0];
    for (const [x0, y0, x1, y1] of liste) { u[0] = Math.min(u[0], x0); u[1] = Math.min(u[1], y0); u[2] = Math.max(u[2], x1); u[3] = Math.max(u[3], y1); }
    return [u];
  };
  // La carte en cours de retouche : à sa fin (la carte suivante, ou la fin des cartes), on garde où ce qui bouge est passé.
  let enCours = null, cartesFaites = 0;
  const clore = () => {
    if (!enCours) return;
    const f = enCours.fixe;
    enCours.l.shadow._frustum.suivi = null;
    // Plus de dessins que d'objets notés : quelque chose a échappé à la boîte (un objet hors du tri par cadre). La prochaine fois, tout se recopie.
    f.complet = info.calls - f.appels <= f.attendus;
    f.taches = ranger(f.nouvelles);
    f.nouvelles = [];
    enCours = null;
  };
  const avantCarte = (l, voit) => {
    const placer = l.shadow.updateMatrices.bind(l.shadow);
    l.shadow.updateMatrices = (lumiere, vp) => {
      clore();
      cartesFaites += 1;
      placer(lumiere, vp);
      for (const o of porteurs) o.castShadow = o.userData.ombrePour(l.shadow.camera);
      groupees.avantCarte();
      for (const o of OMBRE_SEULE) o.layers.mask = COUCHE_FIXE;
      if (vu) vu.layers.mask = voit();
    };
  };
  for (const k of cartes) {
    if (k.fixe) avantCarte(k.fixe.l, () => COUCHE_FIXE);
    avantCarte(k.l, () => {
      const f = k.fixe;
      if (!f || f.mode === "plein" || !f.l.shadow.map) {
        if (f) f.complet = false;
        return masqueVu | COUCHE_FIXE;
      }
      /* Une plante qu'on ne suivait pas encore (une liste faite après coup) : la part fixe ne l'a peut-être pas. On la suit désormais, et cette
         fois la carte se fait d'un coup, comme avant (effacée : rien de la fois d'avant n'y reste). */
      let neuve = false;
      for (const o of OMBRE_SEULE) if (!connues.has(o)) { connues.add(o); plantes.push(o); neuve = true; }
      if (neuve) {
        versionPlantes += 1;
        f.ok = f.complet = false;
        effacer.call(renderer);
        return masqueVu | COUCHE_FIXE;
      }
      // La part fixe : partout si la carte vient d'ailleurs, sinon là seulement où ce qui bouge était passé.
      copier(f.l.shadow.map, k.l.shadow.map, f.mode === "copie" && f.complet ? f.taches : null);
      f.attendus = 0;
      f.appels = info.calls;
      f.nouvelles = [];
      k.l.shadow._frustum.suivi = noter(k);
      enCours = k;
      return masqueVu;
    });
  }
  avantCarte(vueCiel, () => masqueVu | COUCHE_FIXE);
  /* Toutes les cartes se font dans cet appel : on y lit la caméra de l'image, et on lui rend ses couches après. Chaque passage de la scène y passe
     (le ciel, avant les matières, n'a aucune carte à faire) : ce qu'il ne faut pas effacer attend celui qui fait vraiment les cartes. */
  const dessinerLesCartes = renderer.shadowMap.render;
  renderer.shadowMap.render = function (lumieres, sc, camera) {
    vu = camera;
    masqueVu = camera.layers.mask;
    const avant = cartesFaites;
    try { return dessinerLesCartes.call(this, lumieres, sc, camera); } finally {
      clore();
      camera.layers.mask = masqueVu;
      vu = null;
      if (cartesFaites !== avant) garder.clear();
    }
  };

  const dir = new THREE.Vector3(), droite = new THREE.Vector3(), dessus = new THREE.Vector3(), c = new THREE.Vector3();
  let image = 0;
  // Pour les mesures : combien de cartes fines se sont faites de chaque façon.
  const compte = { plein: 0, copie: 0, refaire: 0, toute: 0 };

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
  const pareil = (a, b) => a.p.equals(b.p) && a.dir.equals(b.dir) && a.formes === b.formes && a.plantes === b.plantes;
  const noterEtat = (e, k) => { e.p.copy(k.l.position); e.dir.copy(k.dir); e.formes = groupees.version; e.plantes = versionPlantes; };
  // Comment se fait la carte k cette fois-ci : sa part fixe est-elle bonne, à refaire, ou attend-elle que tout se pose ?
  const ici = { p: new THREE.Vector3(), dir: new THREE.Vector3(), formes: 0, plantes: 0 };
  function choisir(k) {
    const f = k.fixe;
    noterEtat(ici, k);
    const bonne = f.ok && pareil(ici, f.contenu), pose = pareil(ici, f.avant);
    noterEtat(f.avant, k);
    if (!api.cache) f.mode = "plein";
    else if (bonne) f.mode = "copie";
    else if (pose) {
      f.mode = "refaire";
      f.l.position.copy(k.l.position);
      f.l.target.position.copy(k.l.target.position);
      f.l.updateMatrixWorld();
      f.l.target.updateMatrixWorld();
      f.l.shadow.needsUpdate = true;
      f.ok = true;
      noterEtat(f.contenu, k);
    } else f.mode = "plein";
    if (f.mode === "copie" && f.complet) garder.add(k.l.shadow.map);
    compte[f.mode] += 1;
    if (f.mode !== "plein" && !(f.mode === "copie" && f.complet)) compte.toute += 1;
  }

  const api = {
    cartes,
    couvert,
    groupees,
    compte,
    // La part fixe gardée d'une image à l'autre (false : chaque carte se fait d'un coup, comme avant ; pour comparer).
    cache: true,
    // Avant le passage des matières : dit ce qui doit être refait.
    preparer(direction, x, y, z) {
      image += 1;
      dir.copy(direction).normalize();
      garder.clear();
      let travail = false;
      const aChoisir = [];
      for (let i = 0; i < cartes.length; i += 1) {
        const k = cartes[i];
        // Le soleil qui tourne doucement (l'heure qui passe) attend le tour de chaque carte ; un vrai saut de direction la refait tout de suite.
        if (k.prete && dir.distanceToSquared(k.dir) < 1e-4 && image % k.periode !== k.phase) continue;
        k.dir.copy(dir);
        caler(k, x, y, z);
        k.l.shadow.needsUpdate = true;
        k.aFaire = true;
        travail = true;
        if (k.fixe) aChoisir.push(k);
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
        // Les formes et les plantes d'abord (une case qui se fond, un morceau qui sort, des plantes rangées) : la part fixe se juge sur cette image.
        groupees.avant();
        suivrePlantes();
        for (const k of aChoisir) choisir(k);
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
      for (const k of cartes) {
        k.prete = false;
        if (k.fixe) k.fixe.ok = k.fixe.complet = false;
      }
      couvert.cx = 1e9;
    },
  };
  return api;
}
