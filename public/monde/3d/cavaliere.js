/* Armadillo en 3D — la vue « Cavalière (RPG 16 bits) » : ce qui n'appartient qu'à elle. La caméra est à 270 m, au téléobjectif (6,5°) : presque une
   projection parallèle, où les façades restent des rectangles. Trois choses en découlent.
   - La profondeur : avec le plan proche à 50 cm et le perso à 240 m, la carte de profondeur n'a plus que quelques millimètres de finesse là où l'on
     regarde. L'encre cherche les arêtes dans 1/z (rendu.js, arete) avec un seuil de l'ordre de 1/10 000 : le bruit de la profondeur l'atteignait, et les
     joints des planches, les clins, les lettres des enseignes s'allumaient et s'éteignaient d'une image à l'autre dès que l'image glissait. On pose le
     plan proche juste devant ce qu'on peut voir (serrerProfondeur) : la finesse est deux cents fois meilleure.
   - Ce qui passe devant le perso (scene.js, efface) : on le coupe plus tôt (un regard plus large, vers sa tête, et là où il va), et il remonte plus
     tard et plus doucement. Les nombres sont dans REGLAGES_CAVALIERE.
   - Dedans : à 270 m et 6,5°, la caméra habituelle des pièces (13 à 21 m) ne montrait que le perso et deux planches. On garde l'angle et l'échelle du
     dehors ; la pièce apparaît à la place du bâtiment, dont le toit et les murs de devant s'effacent, et le dehors reste autour, voilé. SOLUTIONS_CAVALIERE
     propose plusieurs cadrages (panneau R, touche I, ?cavaliere=). */
import * as THREE from "./vendor/three.module.min.js";
import { plansDe } from "./cadres.js";

/* Les réglages (les curseurs viendront) : on lit .v à chaque usage. */
export const REGLAGES_CAVALIERE = {
  // Ce qui passe devant le perso, dehors.
  marge: { nom: "Marge de part et d'autre du perso (m)", v: 1.4, min: 0, max: 4, pas: 0.1 },
  margeGarde: { nom: "Marge pour rester coupé (m)", v: 2.6, min: 0, max: 6, pas: 0.1 },
  tete: { nom: "Hauteur visée au-dessus des pieds (m)", v: 2.3, min: 1, max: 4, pas: 0.1 },
  anticipe: { nom: "Anticipation dans le sens de la marche (s)", v: 0.8, min: 0, max: 2, pas: 0.05 },
  baisse: { nom: "Durée de la baisse (s)", v: 0.28, min: 0.05, max: 1.5, pas: 0.01 },
  attente: { nom: "Attente avant de remonter (s)", v: 1.1, min: 0, max: 4, pas: 0.05 },
  remonte: { nom: "Durée de la remontée (s)", v: 1.5, min: 0.2, max: 4, pas: 0.05 },
  // La profondeur.
  hautMax: { nom: "Plus haut relief devant le perso, pour le plan proche (m)", v: 60, min: 10, max: 200, pas: 1 },
  hautPiece: { nom: "Plus haut objet d'une pièce, pour le plan proche (m)", v: 14, min: 4, max: 40, pas: 1 },
  // Dedans.
  solution: { nom: "Dedans", v: "poupee", choix: ["poupee", "enplace", "piece", "plongee"] },
  remplir: { nom: "Part de l'écran que prend le bâtiment ouvert", v: 0.8, min: 0.4, max: 1, pas: 0.01 },
  dureeEntree: { nom: "Durée du resserrement en entrant (s)", v: 1.6, min: 0, max: 4, pas: 0.05 },
  suivi: { nom: "Part du pas du perso que suit la caméra, dedans", v: 0.18, min: 0, max: 1, pas: 0.01 },
  pieceMin: { nom: "Plan de la pièce : ce qu'on voit au moins autour d'elle (m)", v: 12, min: 4, max: 30, pas: 0.5 },
  voisins: { nom: "Prise du dehors : on coupe aussi les maisons devant, jusqu'à (m du bâtiment)", v: 9, min: 0, max: 30, pas: 0.5 },
  plongee: { nom: "Plongée de la vue « plan de masse » (rad)", v: 0.98, min: 0.5, max: 1.4, pas: 0.01 },
  voile: { nom: "Voile sur le dehors, près du bâtiment", v: 0.55, min: 0, max: 1, pas: 0.01 },
  voileLoin: { nom: "Voile sur le dehors, au loin", v: 0.86, min: 0, max: 1, pas: 0.01 },
  voileRayon: { nom: "Distance où le voile est au plus fort (m)", v: 16, min: 2, max: 60, pas: 1 },
  gris: { nom: "Le dehors perd sa couleur", v: 0.55, min: 0, max: 1, pas: 0.01 },
  flou: { nom: "Flou du dehors (niveaux)", v: 1.2, min: 0, max: 4, pas: 0.1 },
};
const R = REGLAGES_CAVALIERE;

/* Dedans, en cavalière. Chacune garde l'angle du dehors ; on entre toujours depuis la vue du dehors, telle qu'elle était, et l'on va vers son cadre. */
export const SOLUTIONS_CAVALIERE = {
  poupee: { nom: "Maison de poupée (par défaut)", resume: "Le toit et les murs de devant s'en vont, la pièce apparaît à la place du bâtiment ; puis la caméra se resserre doucement jusqu'à ce que le bâtiment ouvert remplisse l'écran. Le dehors reste autour, voilé." },
  enplace: { nom: "La pièce en place, à l'échelle du dehors", resume: "Rien ne bouge : même échelle, même cadre que dehors. Le bâtiment s'ouvre, la pièce apparaît à sa place, et le dehors s'assombrit tout autour pour qu'on la lise." },
  piece: { nom: "Plan de la pièce, cavalier", resume: "Le cadre se resserre sur la partie du bâtiment où l'on est (la salle, l'arrière-boutique, l'étage), et le dehors s'éteint, comme au théâtre. On passe d'une partie à l'autre par un court travelling." },
  plongee: { nom: "Plan de masse (plongée)", resume: "La caméra monte et plonge sur le bâtiment ouvert : tout le plancher se voit, et les portes sont des trous nets dans le pied des murs." },
};

// Le cadre de la vue cavalière, tel que main.js le pose (placerCamera) : à l'horizontale, l'image glissée ; la cible tombe à la hauteur pied de l'écran.
export function poserCavaliere(cam, cible, lacet, tangage, distance, bascule, pied, W, H) {
  const horiz = Math.cos(tangage) * distance, hautCam = Math.sin(tangage) * distance + 0.35;
  cam.position.set(cible.x - Math.sin(lacet) * horiz, cible.y + hautCam, cible.z + Math.cos(lacet) * horiz);
  const t = Math.tan((cam.fov * Math.PI) / 360);
  const angle = Math.atan2(hautCam, horiz);
  const b = bascule(angle, t, pied);
  cam.lookAt(cible.x, cam.position.y - Math.tan(b) * horiz, cible.z);
  const horizon = pied + Math.tan(angle - b) / t;
  cam.setViewOffset(W, H, 0, (horizon * H) / 2, W, H);
  cam.updateMatrixWorld();
  cam.userData.horizon = horizon;
  cam.userData.basAngle = b + Math.atan((horizon + 1) * t);
  cam.userData.bascule = b;
  return hautCam;
}

/* Le plan proche juste devant ce qu'on peut voir. Le rayon le plus plongeant de l'image (le bas de l'écran, basAngle) touche la hauteur hautMax
   au-dessus du perso le plus tôt ; rien de plus haut ne se dresse devant lui. On compte la profondeur le long de l'axe de l'objectif (incliné de b).
   hautCam : la hauteur de l'objectif au-dessus du perso ; axe : la distance au perso le long de l'axe, qu'on ne dépasse jamais. */
export function serrerProfondeur(camera, hautCam, axe, haut = R.hautMax.v, proche = 0.5, loin = 9000) {
  const bas = Math.max(0.05, camera.userData.basAngle ?? 0.3), b = camera.userData.bascule ?? 0;
  const dy = hautCam - haut;
  let near = proche;
  if (dy > 0) near = Math.max(proche, Math.min(axe * 0.8, 0.9 * dy * (Math.cos(b) / Math.tan(bas) + Math.sin(b))));
  if (Math.abs(camera.near - near) > 1e-3 || camera.far !== loin) { camera.near = near; camera.far = loin; camera.updateProjectionMatrix(); }
}

/* Le dehors autour de la pièce : une prise de vue de la ville, faite dans le fondu en entrant, de là même où la caméra se pose (main.js,
   prendreFondCavalier), le bâtiment coupé à son pied. On la pose sur un grand sol, sous le plancher de la pièce : chaque point de ce sol cherche où
   il tombe sur la prise. Tant que la caméra n'a pas bougé, c'est exact (chaque rayon retombe sur son pixel) ; quand elle se resserre, le sol glisse
   comme un sol, le reste à peu près, sous le voile. */
function creerFond() {
  const cible = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: false });
  cible.texture.generateMipmaps = true;
  cible.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const U = {
    tVue: { value: cible.texture }, uPV: { value: new THREE.Matrix4() }, uOk: { value: 0 },
    uCentre: { value: new THREE.Vector3() }, uRayon: { value: 8 }, uVoile: { value: new THREE.Vector4() }, uGris: { value: 0.5 }, uFlou: { value: 1 },
  };
  const m = new THREE.MeshBasicMaterial({ color: "#000000" });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = `varying vec3 vP;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>
      vP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = `uniform sampler2D tVue; uniform mat4 uPV; uniform float uOk, uRayon, uGris, uFlou; uniform vec3 uCentre; uniform vec4 uVoile; varying vec3 vP;\n${s.fragmentShader}`.replace("#include <opaque_fragment>", `
      {
        vec4 q = uPV * vec4(vP, 1.0);
        vec2 uv0 = q.xy / max(q.w, 1e-4) * 0.5 + 0.5;
        float hors = max(max(-uv0.x, uv0.x - 1.0), max(-uv0.y, uv0.y - 1.0));
        vec3 c = pow(textureLod(tVue, clamp(uv0, vec2(0.001), vec2(0.999)), uFlou).rgb, vec3(2.2));
        c = mix(c, vec3(dot(c, vec3(0.3, 0.59, 0.11))), uGris);
        // Le voile s'épaissit en s'éloignant du bâtiment : on lit la pièce, on devine la rue, le reste s'éteint.
        float d = max(0.0, length(vP.xz - uCentre.xz) - uRayon);
        float v = mix(uVoile.x, uVoile.y, smoothstep(0.0, uVoile.z, d));
        v = max(v, smoothstep(0.0, 0.04, hors));
        v = mix(1.0, v, uOk);
        outgoingLight = mix(c, vec3(0.032, 0.026, 0.022), v);
      }
      #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => "fond-cavaliere";
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), m);
  mesh.name = "fond-cavaliere";
  mesh.frustumCulled = false;
  return { mesh, U, cible };
}

// Le point est-il dans le contour ?
const dansPoly = (poly, x, z) => {
  let d = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    if ((az > z) !== (bz > z) && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) d = !d;
  }
  return d;
};
// L'objectif incliné droit sur la cible (elle tombe à la hauteur p de l'écran sans décentrement).
const incline = (phi, t, p) => phi - Math.atan(-p * t);
const doux = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/* La caméra des pièces en cavalière. fov, pied : ceux de la vue (main.js, CAMERAS.cavaliere) ; bascule : celle de main.js. */
export function creerCavaliere({ fov, pied, bascule }) {
  const essai = new THREE.PerspectiveCamera(fov, 1, 1, 9000);
  const v = new THREE.Vector3();
  const fond = creerFond();
  const caches = new Map();
  const etat = {
    piece: null, M: new THREE.Matrix4(), Minv: new THREE.Matrix4(), dehors: null, t: 0, zoom: 1, pret: false,
    T: new THREE.Vector3(), D: 270, L: 0, tangage: 0.5, plan: null, prise: null, aPrendre: false, centre: new THREE.Vector3(), rayon: 6,
  };

  // Les plans de la pièce (cadres.js) au niveau du perso : celui où il est, et tous ceux du même plancher (le bâtiment entier, à cet étage).
  function plans(piece, corps) {
    piece.plansDecor ??= plansDe(piece.p);
    const liste = piece.plansDecor, y = corps.solVu ?? corps.y;
    const sol = (q) => q.y ?? q.yBas ?? 0;
    const ok = (q, m) => dansPoly(q.poly, corps.x, corps.z) && (q.yMin === undefined || y >= q.yMin - m) && (q.yMax === undefined || y <= q.yMax + m);
    let ici = etat.plan && liste.includes(etat.plan) && ok(etat.plan, 0.6) ? etat.plan : liste.find((q) => ok(q, 0)) || etat.plan || liste[0];
    if (!liste.includes(ici)) ici = liste[0];
    etat.plan = ici;
    const niveau = liste.filter((q) => Math.abs(sol(q) - sol(ici)) < 0.5 || (q.y === null && sol(ici) <= (q.yHaut ?? 0) + 0.5));
    return { ici, niveau, sol: sol(ici) };
  }

  /* Le cadre qui fait tenir ces plans : le point visé (au milieu) et la distance où ils remplissent la part `remplir` de l'écran.
     On cherche la distance par dichotomie, puis on recentre, et l'on recommence. */
  /* o.basc : une autre bascule (le plan de masse incline l'objectif) ; o.mur : la hauteur des murs qu'il faut voir en entier (sinon toute) ;
     o.remplir : une autre part de l'écran ; o.min : un carré de ce côté, au moins, autour du milieu (une petite chambre ne remplit pas l'écran à elle
     seule : le perso y devenait énorme, et l'on ne savait plus où l'on était). */
  function cadrer(liste, sol, L, tg, aspect, o = {}) {
    const remplir = o.remplir ?? R.remplir.v, basc = o.basc || bascule;
    const cle = `${liste.map((q) => q.nom).join(",")}:${sol.toFixed(1)}:${L.toFixed(3)}:${tg.toFixed(3)}:${aspect.toFixed(2)}:${remplir}:${o.mur ?? ""}:${o.basc ? "b" : ""}:${o.min ?? ""}`;
    if (caches.has(cle)) return caches.get(cle);
    const points = [];
    let cx = 0, cz = 0, n = 0;
    for (const q of liste) {
      const haut = o.mur ?? Math.min(4.5, Math.max(2.5, (q.haut ?? sol + 3.2) - sol));
      for (const [x, z] of q.poly) { points.push([x, sol, z], [x, sol + haut, z]); cx += x; cz += z; n += 1; }
    }
    if (o.min) {
      const m = o.min / 2, mx = cx / n, mz = cz / n;
      for (const [x, z] of [[mx - m, mz - m], [mx + m, mz - m], [mx + m, mz + m], [mx - m, mz + m]]) points.push([x, sol, z], [x, sol + (o.mur ?? 2.5), z]);
    }
    essai.fov = fov;
    essai.aspect = aspect;
    essai.updateProjectionMatrix();
    const W = 1000 * aspect, H = 1000, T = new THREE.Vector3(cx / n, sol, cz / n);
    const fx = Math.sin(L), fz = -Math.cos(L), rx = Math.cos(L), rz = Math.sin(L);
    const boite = (D) => {
      poserCavaliere(essai, T, L, tg, D, basc, pied, W, H);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const p of points) { v.set(p[0], p[1], p[2]).project(essai); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      return { x0, x1, y0, y1 };
    };
    let D = 270;
    const t = Math.tan((fov * Math.PI) / 360);
    for (let tour = 0; tour < 4; tour += 1) {
      let a = Math.log(5), z = Math.log(3000);
      for (let i = 0; i < 26; i += 1) { const m = (a + z) / 2, b = boite(Math.exp(m)); if (b.x0 >= -remplir && b.x1 <= remplir && b.y0 >= -remplir && b.y1 <= remplir) z = m; else a = m; }
      D = Math.exp(z);
      const b = boite(D), mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2;
      // Un écart à l'écran, ramené en mètres au sol : de côté tel quel, en profondeur allongé par la plongée.
      const zv = D * Math.cos(tg - (essai.userData.bascule ?? 0));
      T.x += rx * mx * zv * t * aspect + (fx * my * zv * t) / Math.max(0.3, Math.sin(tg));
      T.z += rz * mx * zv * t * aspect + (fz * my * zv * t) / Math.max(0.3, Math.sin(tg));
    }
    let r = 0;
    for (const q of liste) for (const [x, z] of q.poly) r = Math.max(r, Math.hypot(x - T.x, z - T.z));
    const c = { T: T.clone(), D, rayon: r };
    caches.set(cle, c);
    return c;
  }

  return {
    etat,
    fond,
    /* En entrant. piece : la pièce construite ; e : la porte poussée ; yDehors : où était le perso dans la ville (le seuil) ; dehors : la vue du dehors
       (lacet, tangage, distance), déjà ramenée dans la pièce par main.js pour le lacet. */
    entrer(piece, e, yDehors, dehors, lacet) {
      const [lnx, lnz] = e.ln || [e.nx, e.nz];
      const phi = Math.atan2(e.nx, e.nz) - Math.atan2(lnx, lnz);
      etat.M.makeTranslation(e.x, yDehors, e.z).multiply(new THREE.Matrix4().makeRotationY(phi)).multiply(new THREE.Matrix4().makeTranslation(-e.lx, -(e.ly ?? 0), -e.lz));
      etat.Minv.copy(etat.M).invert();
      etat.piece = piece;
      etat.dehors = { tangage: dehors.tangage, distance: dehors.distance };
      etat.L = lacet;
      etat.t = 0;
      etat.zoom = 1;
      etat.pret = false;
      etat.plan = null;
      etat.prise = null;
      etat.aPrendre = true;
      fond.U.uOk.value = 0;
      piece.scene.add(fond.mesh);
      // Sous le plancher, mais au-dessus du sol sombre qui entoure chaque pièce (à -13 cm).
      fond.mesh.position.y = (e.ly ?? 0) - 0.07;
    },
    sortir() {
      fond.mesh.removeFromParent();
      etat.piece = null;
      etat.prise = null;
      fond.U.uOk.value = 0;
    },
    // La vue cavalière choisie alors qu'on est déjà dedans : on part de la pièce telle quelle, à l'échelle du dehors qu'on avait.
    adopter(piece, corps, lacet, dehors) {
      etat.piece = piece;
      etat.dehors = { tangage: dehors?.tangage ?? 0.5, distance: dehors?.distance ?? 270 };
      etat.L = lacet;
      etat.t = 0;
      etat.zoom = 1;
      etat.pret = false;
      etat.aPrendre = true;
      etat.prise = null;
      fond.U.uOk.value = 0;
      if (fond.mesh.parent !== piece.scene) piece.scene.add(fond.mesh);
    },
    molette(dy) { etat.zoom = Math.max(0.45, Math.min(2.6, etat.zoom * (dy > 0 ? 1.08 : 0.92))); },
    /* Poser la caméra pour cette image. vue : celle de main.js ; on tient à jour son lacet, sa plongée, sa distance (pour l'effacement des murs et
       les commandes). Le lacet suit vue.lacetVise (A et E tournent d'un quart). */
    placer(camera, piece, corps, vue, dt) {
      const sol0 = plans(piece, corps);
      const id = SOLUTIONS_CAVALIERE[R.solution.v] ? R.solution.v : "poupee";
      const aspect = camera.aspect;
      // Le lacet : un quart de tour à la fois, sans hâte. Tant qu'il tourne, le dehors pris d'un autre côté n'est plus juste : on l'éteint.
      etat.L += Math.atan2(Math.sin(vue.lacetVise - etat.L), Math.cos(vue.lacetVise - etat.L)) * Math.min(1, dt * 6);
      const tourne = Math.abs(Math.atan2(Math.sin(vue.lacetVise - etat.L), Math.cos(vue.lacetVise - etat.L))) > 0.002;
      if (!tourne && etat.prise && Math.abs(etat.prise.L - etat.L) > 0.01) etat.aPrendre = true;
      const tg0 = etat.dehors?.tangage ?? 0.5;
      const tg = id === "plongee" ? R.plongee.v : tg0;
      const tout = cadrer(sol0.niveau, sol0.sol, etat.L, tg0, aspect);
      // La pièce en place : l'échelle du dehors, centrée sur le bâtiment.
      const D0 = etat.dehors?.distance ?? 270;
      let c, D;
      if (id === "enplace") { c = tout; D = D0; }
      // Le plan de la pièce : la partie où l'on est, cadrée serré (le haut des murs du fond peut sortir du cadre), et qui suit davantage le perso.
      else if (id === "piece") { c = cadrer([sol0.ici], sol0.sol, etat.L, tg0, aspect, { mur: 2.2, remplir: 0.94, min: R.pieceMin.v }); D = c.D; }
      // Le plan de masse : l'objectif s'incline vers le bâtiment (au téléobjectif, les verticales ne convergent pas), sinon le cadre décentré s'étire.
      else if (id === "plongee") { c = cadrer(sol0.niveau, sol0.sol, etat.L, tg, aspect, { basc: incline }); D = c.D; }
      else { c = tout; D = c.D; }
      D *= etat.zoom;
      // Le perso entraîne un peu le cadre.
      const k = id === "piece" ? Math.max(R.suivi.v, 0.4) : R.suivi.v;
      const Tx = c.T.x + (corps.x - c.T.x) * k, Tz = c.T.z + (corps.z - c.T.z) * k, Ty = sol0.sol;
      etat.t += dt;
      if (!etat.pret) {
        // On part du cadre du dehors, tel quel : visé sur le perso, à la même distance. Pas de saut à l'image.
        etat.T.set(corps.x, Ty, corps.z);
        etat.D = D0;
        etat.tangage = tg0;
        etat.pret = true;
      }
      // En entrant : de la vue du dehors au cadre choisi, en douceur, après un court temps où l'on voit le bâtiment s'ouvrir.
      const entree = R.dureeEntree.v;
      const u = entree > 0 ? doux((etat.t - 0.35) / entree) : 1;
      const kk = etat.t < 0.35 + entree ? (u >= 1 ? 1 : Math.min(1, dt * (0.6 + 5 * u))) : Math.min(1, dt * 2.4);
      if (etat.t >= 0.35) {
        etat.T.x += (Tx - etat.T.x) * kk;
        etat.T.y += (Ty - etat.T.y) * Math.min(1, dt * 2);
        etat.T.z += (Tz - etat.T.z) * kk;
        etat.D *= Math.exp((Math.log(D) - Math.log(etat.D)) * kk);
        etat.tangage += (tg - etat.tangage) * kk;
      }
      if (camera.fov !== fov) camera.fov = fov;
      // En montant vers le plan de masse, l'objectif passe peu à peu de l'horizontale (la cavalière) à l'inclinaison.
      const w = id === "plongee" && Math.abs(tg - tg0) > 1e-3 ? Math.max(0, Math.min(1, (etat.tangage - tg0) / (tg - tg0))) : 0;
      const basc = w > 0 ? (phi, t, p) => { const a = bascule(phi, t, p); return a + (incline(phi, t, p) - a) * w; } : bascule;
      const hautCam = poserCavaliere(camera, etat.T, etat.L, etat.tangage, etat.D, basc, pied, innerWidth, innerHeight);
      serrerProfondeur(camera, hautCam, etat.D * Math.cos(etat.tangage), R.hautPiece.v);
      vue.lacet = etat.L;
      vue.tangage = etat.tangage;
      vue.distance = etat.D;
      // Le voile : centré sur le bâtiment, plus épais pour le plan de la pièce (le théâtre), et tout noir s'il n'y a pas encore de prise.
      etat.centre.copy(tout.T);
      fond.U.uCentre.value.copy(tout.T);
      fond.U.uRayon.value = tout.rayon * 0.85;
      // En entrant, la ville est d'abord là telle qu'on la voyait, puis le voile tombe : on comprend qu'on est entré dans ce bâtiment-là.
      const noir = id === "piece" ? 1 : 0, vk = doux(etat.t / 0.9);
      fond.U.uVoile.value.set((R.voile.v + (1 - R.voile.v) * noir) * vk, (R.voileLoin.v + (1 - R.voileLoin.v) * noir) * vk, R.voileRayon.v, 0);
      fond.U.uGris.value = R.gris.v * vk;
      fond.U.uFlou.value = R.flou.v;
      const voulu = etat.prise && !tourne && Math.abs(etat.prise.L - etat.L) < 0.01 ? 1 : 0;
      fond.U.uOk.value += (voulu - fond.U.uOk.value) * Math.min(1, dt * (voulu ? 3 : 10));
      if (!dt && voulu) fond.U.uOk.value = 1;
    },
    /* La prise du dehors : la caméra telle qu'elle est posée dans la pièce, ramenée dans la ville. main.js rend la ville avec, dans fond.cible,
       puis appelle priseFaite. Rend null s'il n'y a rien à prendre. */
    camDehors(camera, camVille, W, H) {
      if (!etat.aPrendre || !etat.piece) return null;
      if (fond.cible.width !== W || fond.cible.height !== H) fond.cible.setSize(W, H);
      camVille.copy(camera);
      camVille.matrixWorld.multiplyMatrices(etat.M, camera.matrixWorld);
      camVille.matrixWorld.decompose(camVille.position, camVille.quaternion, camVille.scale);
      camVille.updateMatrixWorld(true);
      return { cible: fond.cible, centre: v.copy(etat.centre).applyMatrix4(etat.M).clone(), M: etat.M, rayon: fond.U.uRayon.value / 0.85 };
    },
    priseFaite(camVille) {
      camVille.updateMatrixWorld(true);
      // La première prise en entrant se montre d'un coup (la ville est là, puis se voile) ; après un quart de tour, elle revient en fondu.
      if (!etat.prise) fond.U.uOk.value = 1;
      fond.U.uPV.value.multiplyMatrices(camVille.projectionMatrix, camVille.matrixWorldInverse).multiply(etat.M);
      etat.prise = { L: etat.L };
      etat.aPrendre = false;
    },
  };
}
