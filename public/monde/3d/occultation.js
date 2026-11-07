/* Armadillo en 3D — ce qui est caché ne se dessine pas. Vue du quai, la gare cache la moitié de la ville : le saloon, le shérif, les pompes, les
   maisons du nord, et derrière les collines les ranchs et la ferme. Ils se dessinaient quand même (plus de 150 appels, 0,5 ms de processeur), et la
   carte graphique les peignait pour rien sous la gare.

   Quand la caméra est posée (les scènes du dehors le sont presque toujours), on prend une fois la profondeur de ce qui ne bouge pas : les maisons
   et le sol. Puis la carte graphique essaie contre elle la boîte de chaque maison (une requête d'occultation, sans rien peindre). Une maison dont
   aucun pixel de la boîte ne passe est entièrement derrière d'autres maisons ou derrière une colline : on ne la dessine plus, tant que la caméra
   ne bouge pas. L'image reste la même, au pixel : ce qui n'est pas dessiné ne se voyait pas.

   Seul ce qui ne bouge pas cache : un train à quai, une calèche, un cheval ne cachent rien ici, ils peuvent partir. Dans le doute, on dessine :
   - la caméra a bougé depuis la prise (de plus de 2 mm, ou d'un dixième de degré, ou le cadre de deux pixels) : on attend qu'elle se pose ;
   - une maison se coupe ou revient (l'effacement devant le perso), le trou autour de lui s'ouvre, le sol fin suit le perso : on reprend ;
   - une porte qui bat sort de la boîte de sa maison : sa maison se dessine.
   La boîte est élargie (25 cm, et un angle de 0,34° autour), et les portes, les plantes, le linge n'y comptent pas pour cacher.
   Sans WebGL 2, ou avec ?occultation=0, rien ne change. */
import * as THREE from "./vendor/three.module.min.js";
import { AVANT_MATIERES } from "./rendu.js";

// La boîte élargie : en mètres, et en angle vu de la caméra (radians).
const MARGE = 0.25, MARGE_ANGLE = 0.006;
// Ce que la caméra peut avoir bougé depuis la prise (en mètres, en radians, et le décalage du cadre en coordonnées d'écran) : bien moins que la marge.
const PAS_MAX = 0.002, ANGLE_MAX = 0.0017, CADRE_MAX = 0.004;
// Combien d'images posées avant de prendre, et pas plus d'une prise par tant d'images (une prise coûte autant qu'une image de maisons).
// Posée : d'une image à l'autre, moins d'un huitième de ce qu'on tolère ; une caméra qui glisse lentement (un travelling) ne déclenche pas de prise pour rien.
const POSEE = 3, ENTRE_PRISES = 30;
// La couche de ce qui cache (les parties fixes des maisons, le sol) et des boîtes essayées.
const COUCHE = 7;

// Une maison qu'on peut cacher : assez de morceaux pour que ça vaille une requête, rien d'instancié ni d'animé par os, presque rien qui bouge, pas plus grande qu'un pâté de maisons.
function compter(o) {
  let n = 0, mobiles = 0, inst = 0;
  o.traverse((c) => {
    if (!c.isMesh || !(c.layers.mask & 1)) return;
    n += 1;
    if (c.matrixAutoUpdate) mobiles += 1;
    if (c.isInstancedMesh || c.isSkinnedMesh) inst += 1;
  });
  return { n, mobiles, inst };
}

export function creerOccultation({ renderer, scene, version = () => 0 }) {
  const gl = renderer.getContext();
  if (typeof WebGL2RenderingContext === "undefined" || !(gl instanceof WebGL2RenderingContext)) return null;
  if (new URLSearchParams(location.search).get("occultation") === "0") return null;

  const vide = new THREE.Scene();
  const geoBoite = new THREE.BoxGeometry(1, 1, 1);
  geoBoite.computeBoundingSphere();
  const matBoite = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
  const libres = [];
  const prendreRequete = () => libres.pop() || gl.createQuery();
  // La profondeur de ce qui ne bouge pas, à la définition des matières (une toile d'un octet, qu'on ne peint jamais) : les mêmes pixels, les mêmes jours entre les maisons.
  let cible = null;

  let candidats = [], terrain = [], image = 0, nEnfants = -1, prochainChoix = 0, posee = 0, aFaire = null, actif = false;
  // La prise en cours : son numéro, la caméra et sa pose, l'état de l'effacement et du sol, l'image où elle a été faite.
  const prise = { n: 0, img: -1e9, cam: null, pose: new Float64Array(9), vers: NaN, sol: NaN };
  const ici = new Float64Array(9), derniere = new Float64Array(9);
  const stats = { candidats: 0, caches: 0, appelsEvites: 0, prises: 0 };
  const pos = new THREE.Vector3(), boite = new THREE.Box3(), centre = new THREE.Vector3(), taille = new THREE.Vector3(), tailleImage = new THREE.Vector2();

  function choisir() {
    for (const e of candidats) { vide.remove(e.p); e.o.traverse((c) => { if (c.isMesh) c.layers.disable(COUCHE); }); }
    candidats = [];
    const essayer = (o, profondeur) => {
      if (o.isMesh || !o.children.length) return;
      const { n, mobiles, inst } = compter(o);
      if (n < 6) return;
      boite.setFromObject(o);
      boite.getSize(taille);
      if (!inst && mobiles <= n * 0.2 && Math.max(taille.x, taille.y, taille.z) <= 120) {
        const p = new THREE.Mesh(geoBoite, matBoite);
        p.matrixAutoUpdate = false;
        p.layers.set(COUCHE);
        const e = { o, p, n, mobiles: mobiles > 0, boite: boite.clone(), large: boite.clone(), file: [], res: -1, resPrise: -1, vis: true, cachePar: false, q: null };
        p.onBeforeRender = () => { e.q = prendreRequete(); gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, e.q); };
        p.onAfterRender = () => { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); e.file.push([e.q, prise.n]); e.q = null; };
        // Ce qui cache : les parties fixes de la maison (pas ses portes, ni ce qui est transparent).
        o.traverse((c) => { if (c.isMesh && !c.matrixAutoUpdate && (c.layers.mask & 1) && !c.material?.transparent) c.layers.enable(COUCHE); });
        candidats.push(e);
        vide.add(p);
        return;
      }
      if (profondeur < 2) for (const c of o.children) essayer(c, profondeur + 1);
    };
    for (const c of scene.children) essayer(c, 1);
    // Le sol cache aussi (les collines devant les ranchs).
    terrain = [];
    scene.getObjectByName("terrain")?.traverse((c) => { if (c.isMesh) { c.layers.enable(COUCHE); terrain.push(c); } });
    stats.candidats = candidats.length;
    prise.n += 1;
    prise.cam = null;
  }
  // Le sol fin qui suit le perso change de forme quand il est refait.
  const etatSol = () => { let s = 0; for (const m of terrain) s += m.geometry.attributes.position.version * 3 + (m.visible ? 1 : 0); return s; };

  const noterPose = (camera, out) => {
    const me = camera.matrixWorld.elements, pe = camera.projectionMatrix.elements;
    const l = Math.hypot(me[8], me[9], me[10]) || 1;
    out[0] = me[12]; out[1] = me[13]; out[2] = me[14];
    out[3] = me[8] / l; out[4] = me[9] / l; out[5] = me[10] / l;
    out[6] = pe[0] * pe[5]; out[7] = pe[8]; out[8] = pe[9];
  };
  const pres = (a, b, k = 1) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) <= PAS_MAX * k && a[3] * b[3] + a[4] * b[4] + a[5] * b[5] >= Math.cos(ANGLE_MAX * k)
    && Math.abs(a[6] / b[6] - 1) < 1e-4 && Math.abs(a[7] - b[7]) < CADRE_MAX && Math.abs(a[8] - b[8]) < CADRE_MAX;

  // La prise : la profondeur de ce qui ne bouge pas, puis la boîte de chaque maison contre elle.
  function prendre(camera) {
    const g = renderer.getRenderTarget();
    if (g) tailleImage.set(g.width, g.height);
    else renderer.getDrawingBufferSize(tailleImage);
    if (!cible || cible.width !== tailleImage.x || cible.height !== tailleImage.y) {
      cible?.dispose();
      cible = new THREE.WebGLRenderTarget(tailleImage.x, tailleImage.y, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: false });
    }
    prise.n += 1;
    prise.img = image;
    prise.cam = camera;
    prise.vers = version();
    prise.sol = etatSol();
    noterPose(camera, prise.pose);
    camera.getWorldPosition(pos);
    for (const e of candidats) {
      e.res = -1;
      if (e.mobiles) e.boite.setFromObject(e.o);
      e.boite.getCenter(centre);
      e.large.copy(e.boite).expandByScalar(MARGE + MARGE_ANGLE * centre.distanceTo(pos));
      // La caméra dans la boîte : la maison se voit sûrement.
      e.p.visible = e.o.visible && !e.large.containsPoint(pos);
      if (!e.p.visible) continue;
      e.large.getCenter(e.p.position);
      e.large.getSize(e.p.scale);
      e.p.updateMatrix();
      e.p.matrixWorld.copy(e.p.matrix);
    }
    // Les ombres ne se refont pas ici, quoi qu'en dise leur gestion (ombres.js) : elles sont faites pour l'image.
    const avantCible = renderer.getRenderTarget(), masque = camera.layers.mask, fond = scene.background, couleur = renderer.state.buffers.color, ombres = renderer.shadowMap.enabled;
    renderer.setRenderTarget(cible);
    renderer.state.buffers.depth.setMask(true);
    renderer.clear(false, true, false);
    renderer.shadowMap.enabled = false;
    camera.layers.set(COUCHE);
    scene.background = null;
    couleur.setMask(false);
    couleur.setLocked(true);
    try {
      renderer.render(scene, camera);
      renderer.render(vide, camera);
    } finally {
      couleur.setLocked(false);
      couleur.setMask(true);
      renderer.shadowMap.enabled = ombres;
      scene.background = fond;
      camera.layers.mask = masque;
      renderer.setRenderTarget(avantCible);
    }
    stats.prises += 1;
  }

  const crochet = {
    avant(sc, pv, marge, camera) {
      actif = false;
      if (sc !== scene || !camera) return;
      actif = true;
      image += 1;
      if (scene.children.length !== nEnfants && image >= prochainChoix) { nEnfants = scene.children.length; prochainChoix = image + 300; choisir(); }
      noterPose(camera, ici);
      posee = pres(ici, derniere, 1 / 8) ? posee + 1 : 0;
      derniere.set(ici);
      // Les réponses arrivées ; celles d'une prise périmée ne servent plus.
      for (const e of candidats) {
        while (e.file.length && gl.getQueryParameter(e.file[0][0], gl.QUERY_RESULT_AVAILABLE)) {
          const [q, n] = e.file.shift();
          if (n === prise.n) { e.res = gl.getQueryParameter(q, gl.QUERY_RESULT) ? 1 : 0; e.resPrise = n; }
          libres.push(q);
        }
      }
      // La prise vaut-elle encore ? Même caméra, presque même pose, même effacement, même sol.
      const vaut = prise.cam === camera && pres(ici, prise.pose) && prise.vers === version() && prise.sol === etatSol();
      stats.caches = 0;
      stats.appelsEvites = 0;
      for (const e of candidats) {
        e.vis = e.o.visible;
        if (!vaut || e.res !== 0 || e.resPrise !== prise.n || !e.vis) continue;
        // Une porte qui bat ne doit pas sortir de la boîte essayée.
        if (e.mobiles) { boite.setFromObject(e.o); if (!e.large.containsBox(boite)) continue; }
        e.o.visible = false;
        e.cachePar = true;
        stats.caches += 1;
        stats.appelsEvites += e.n;
      }
      // Une nouvelle prise quand la caméra s'est posée ailleurs.
      aFaire = !vaut && posee >= POSEE && image - prise.img >= ENTRE_PRISES && candidats.length ? camera : null;
    },
    apres() {
      if (!actif) return;
      actif = false;
      for (const e of candidats) if (e.cachePar) { e.o.visible = e.vis; e.cachePar = false; }
      if (aFaire) { const c = aFaire; aFaire = null; prendre(c); }
    },
  };
  AVANT_MATIERES.add(crochet);
  // Pour le banc : où en est chaque maison (sa réponse, et ~ si elle vient d'une autre prise).
  const detail = () => candidats.map((e) => `${e.o.name}:${e.res}${e.resPrise === prise.n ? "" : "~"}`).join(" ");
  return { stats, detail, get candidats() { return candidats.map((e) => e.o.name); }, arreter() { AVANT_MATIERES.delete(crochet); }, rechoisir() { nEnfants = -1; prochainChoix = 0; } };
}
