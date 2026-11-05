/* Armadillo en 3D — la page d'essai : la boucle, le clavier, la caméra, les réglages. On y marche seul, rien n'est envoyé au serveur. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { construire, efface } from "./scene.js";
import { majLumieres, MONDE } from "./pieces.js";
import { creerVie } from "./vie.js";
import { creerCorps, pas, prepare, solSous, RAYON } from "./physique.js";
import { creerPerso, LUMIERE_2D } from "./perso.js";
import { creerCiel, heureDeParis } from "./ciel.js";
import { PIECES, pousseLaPorte, devantLaPorte, sortDeLaPiece, entreeDansLaPiece } from "./interieurs-plan.js";
import { construirePiece } from "./interieurs.js";
import { construireSaloon } from "./saloon-dedans.js";
import { creerRendu, STYLES, QUALITES } from "./rendu.js";
import * as R from "./relief.js";

const parametres = new URLSearchParams(location.search);
const lireReglage = (cle, defaut) => { try { return localStorage.getItem(`armadillo3d-${cle}`) || defaut; } catch { return defaut; } };
const ecrireReglage = (cle, v) => { try { localStorage.setItem(`armadillo3d-${cle}`, v); } catch {} };

// Les enseignes sont peintes avec la police du jeu : on l'attend pour les dessiner.
await document.fonts.load('700 64px "Oswald"').catch(() => {});
const toile = document.querySelector("#monde");
const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.info.autoReset = false;

/* Les vues proposées. Celles marquées « droites » gardent les verticales droites, comme un dessinateur : la caméra reste à l'horizontale et l'image glisse (un objectif à décentrement).
   C'est ce qui rapproche le plus la 3D des illustrations du Kafmonde. */
const CAMERAS = {
  illustration: { nom: "Illustration (verticales droites)", fov: 30, distance: 15.5, tangage: 0.13, droites: true, pied: -0.66, zoom: [7, 34], tangageMax: 0.75, tangageMin: 0.05 },
  cote: { nom: "De côté, comme le jeu 2D", fov: 24, distance: 21, tangage: 0.1, droites: true, pied: -0.68, zoom: [10, 40], lacetFixe: 0, pasLacet: Math.PI / 2, tangageMin: 0.05, tangageMax: 0.4 },
  oblique: { nom: "Vue plongeante 2D (type RPG)", fov: 18, distance: 44, tangage: 0.68, droites: true, pied: -0.25, zoom: [18, 80], tangageMin: 0.3, tangageMax: 1.1 },
  iso: { nom: "Isométrique", fov: 6.5, distance: 150, tangage: 0.62, droites: false, zoom: [70, 280], pasLacet: Math.PI / 4, lacetFixe: Math.PI / 4, tangageMin: 0.5, tangageMax: 0.9 },
  libre: { nom: "Perspective classique", fov: 40, distance: 15, tangage: 0.2, droites: false, zoom: [5, 34], tangageMin: 0.1, tangageMax: 1.2 },
  // À bord du train : la voiture coupée en deux, le pays qui défile derrière ses fenêtres.
  abord: { nom: "À bord", cache: true, fov: 26, distance: 11, tangage: 0.05, droites: true, pied: -0.55, zoom: [7, 22], tangageMin: 0.02, tangageMax: 0.25, pasLacet: Math.PI },
};
let idCamera = parametres.get("camera") || lireReglage("camera", "illustration");
if (!CAMERAS[idCamera]) idCamera = "illustration";
let idStyle = parametres.get("style") || lireReglage("style", "net");
if (!STYLES[idStyle]) idStyle = "net";
let idQualite = parametres.get("qualite") || lireReglage("qualite", "haute");
if (!QUALITES[idQualite]) idQualite = "haute";
const rendu = creerRendu(renderer, idQualite, idStyle);
Object.assign(rendu.GLOB_STYLE, { uDetail: K.GLOB.uDetail, uRelief: K.GLOB.uRelief, uPatine: K.GLOB.uPatine });
K.reglerResolution(idQualite === "basse" ? 512 : idQualite === "ultra" ? 2048 : 1024);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 9000);
const { soleil, ambiance, occultants, leSaloon, leDecor } = construire(scene, QUALITES[idQualite]);
const ciel = creerCiel(scene, soleil, ambiance, QUALITES[idQualite]);
const solides = prepare(P.solides());
solides.relief = R.hauteurFine;

const [dx, dz] = P.versMonde(P.DEPART.x, P.DEPART.y);
const corps = creerCorps(dx, dz);
// On peut quitter la ville et marcher dans le désert, jusqu'à ces limites.
const limites = P.LIMITES;
const perso = creerPerso(scene);
const vie = creerVie(scene, leDecor, solides);
K.trierCouches(scene);

// La caméra : elle tourne autour du perso. lacet 0 = on regarde vers le nord.
const vue = { lacet: P.DEPART.lacet, tangage: CAMERAS[idCamera].tangage, distance: CAMERAS[idCamera].distance, x: dx, y: 0, z: dz, lacetVise: P.DEPART.lacet };
const dessus = parametres.get("vue") === "dessus";
function choisirCamera(id) {
  idCamera = id;
  ecrireReglage("camera", id);
  const c = CAMERAS[id];
  vue.tangage = c.tangage;
  vue.distance = c.distance;
  if (c.lacetFixe !== undefined) vue.lacet = vue.lacetVise = c.lacetFixe;
  camera.fov = c.fov;
  taille();
  marquerReglages();
}

// L'heure : celle de Paris, comme dans le jeu, sauf si on la change avec le curseur ou la touche N.
const curseur = document.querySelector("#heure"), affiche = document.querySelector("#heure-texte");
let heure = parametres.has("h") ? Number(parametres.get("h")) : heureDeParis();
const montrerHeure = () => {
  curseur.value = heure;
  affiche.textContent = `${String(Math.floor(heure)).padStart(2, "0")} h ${String(Math.round((heure % 1) * 60)).padStart(2, "0")}`;
};
curseur.addEventListener("input", () => { heure = Number(curseur.value); montrerHeure(); curseur.blur(); });
montrerHeure();

// Le panneau des réglages : la vue, le style, la qualité.
const panneau = document.querySelector("#reglages");
function liste(titre, options, actuel, choisir) {
  const bloc = document.createElement("div");
  bloc.className = "bloc";
  const h = document.createElement("strong");
  h.textContent = titre;
  bloc.append(h);
  for (const [id, o] of Object.entries(options)) {
    if (o.cache) continue;
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = o.nom;
    b.dataset.id = id;
    b.addEventListener("click", () => { choisir(id); b.blur(); });
    bloc.append(b);
  }
  panneau.append(bloc);
  return bloc;
}
const blocCam = liste("La vue", CAMERAS, idCamera, (id) => choisirCamera(id));
const blocStyle = liste("Le style", STYLES, idStyle, (id) => choisirStyle(id));
const resumeStyle = document.createElement("p");
resumeStyle.className = "resume";
blocStyle.append(resumeStyle);
// Choisir une direction artistique : une courte phrase dit ce qu'elle cherche, et certaines ont leur propre façon de regarder.
const bandeau = document.createElement("div");
bandeau.className = "bandeau-style";
document.body.append(bandeau);
let tBandeau = 0;
function dire(titre, texte) {
  bandeau.innerHTML = "";
  const a = document.createElement("strong"), b = document.createElement("span");
  a.textContent = titre;
  b.textContent = texte || "";
  bandeau.append(a, b);
  bandeau.classList.add("vu");
  clearTimeout(tBandeau);
  tBandeau = setTimeout(() => bandeau.classList.remove("vu"), 4200);
}
let vueAvantStyle = null;
function choisirStyle(id) {
  const s = STYLES[id];
  if (!s) return;
  idStyle = id;
  rendu.regler(id);
  ecrireReglage("style", id);
  if (!dedansPiece) {
    if (s.vue) {
      vueAvantStyle = vueAvantStyle || { tangage: vue.tangage, distance: vue.distance };
      Object.assign(vue, s.vue);
    } else if (vueAvantStyle) {
      Object.assign(vue, vueAvantStyle);
      vueAvantStyle = null;
    }
  }
  dire(s.nom, s.resume);
  marquerReglages();
}
const blocQualite = liste("La qualité", QUALITES, idQualite, (id) => { idQualite = id; rendu.reglerQualite(id); ecrireReglage("qualite", id); taille(); marquerReglages(); });
function marquerReglages() {
  for (const [bloc, id] of [[blocCam, idCamera], [blocStyle, idStyle], [blocQualite, idQualite]]) for (const b of bloc.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === id);
  resumeStyle.textContent = STYLES[idStyle]?.resume || "";
}
document.querySelector("#ouvrir-reglages").addEventListener("click", (e) => { panneau.classList.toggle("ouvert"); e.currentTarget.blur(); });

/* La visite : les plus beaux points de vue, chacun à son heure. T passe au suivant ; on peut ensuite marcher librement, et V montre le même instant dans une autre direction. */
const VISITE = [
  { nom: "La grande rue, le matin", x: 560, y: 350, lacet: 0.15, h: 9.5 },
  { nom: "L'hôtel en fin d'après-midi", x: 470, y: 352, lacet: 0.55, h: 17 },
  { nom: "La gare côté ville", x: 215, y: 300, lacet: -1.57, h: 11 },
  { nom: "Le quai et la voie", x: 60, y: 300, lacet: 1.57, h: 15 },
  { nom: "Le saloon au soir", x: 330, y: 380, lacet: 0, h: 19.6 },
  { nom: "Le désert et la mesa", x: 1015, y: 300, lacet: 1.3, h: 16.5 },
  { nom: "La colonie de saguaros", x: 620, y: 600, lacet: 3.1, h: 18.1 },
  { nom: "Le bureau du shérif au couchant", x: 640, y: 372, lacet: 0.9, h: 20.1 },
  { nom: "La rue sous la lune", x: 470, y: 352, lacet: 0.55, h: 22.5 },
  { nom: "Avant l'aube", x: 610, y: 358, lacet: 3.1, h: 6.6 },
];
let etape = -1;
function visiteSuivante() {
  if (dedansPiece) changerDeMonde("");
  etape = (etape + 1) % VISITE.length;
  const v = VISITE[etape];
  const [wx, wz] = P.versMonde(v.x, v.y);
  corps.x = vue.x = wx;
  corps.z = vue.z = wz;
  corps.y = solSous(solides, wx, wz, 50);
  corps.vx = corps.vz = corps.vy = 0;
  vue.lacet = vue.lacetVise = v.lacet;
  heure = v.h;
  montrerHeure();
  dire(`${etape + 1} / ${VISITE.length} · ${v.nom}`, STYLES[idStyle]?.nom);
}

const touches = new Set();
const FLECHES = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "]);
const suivant = (table, id) => { const k = Object.keys(table); return k[(k.indexOf(id) + 1) % k.length]; };
addEventListener("keydown", (e) => {
  if (FLECHES.has(e.key)) e.preventDefault();
  const k = e.key.toLowerCase();
  if (!e.repeat) {
    if (k === "n") { heure = (Math.floor(heure) + 3) % 24; montrerHeure(); }
    if (k === "c") choisirCamera(suivant(CAMERAS, idCamera));
    if (k === "v") choisirStyle(suivant(STYLES, idStyle));
    if (k === "t") visiteSuivante();
    if (k === "r") panneau.classList.toggle("ouvert");
    if (k === "h") document.querySelector(".aide").classList.toggle("cachee");
    if (k === "f" || k === "enter") action();
    const pasLacet = CAMERAS[idCamera].pasLacet;
    if (pasLacet && (k === "a" || k === "q")) vue.lacetVise -= pasLacet;
    if (pasLacet && k === "e") vue.lacetVise += pasLacet;
  }
  touches.add(k);
});
addEventListener("keyup", (e) => touches.delete(e.key.toLowerCase()));
addEventListener("blur", () => touches.clear());

let tire = null;
toile.addEventListener("pointerdown", (e) => { tire = { x: e.clientX, y: e.clientY }; toile.setPointerCapture(e.pointerId); });
toile.addEventListener("pointerup", () => { tire = null; });
toile.addEventListener("pointermove", (e) => {
  if (!tire) return;
  const c = CAMERAS[idCamera];
  if (!c.pasLacet) vue.lacetVise -= (e.clientX - tire.x) * 0.006;
  vue.tangage = Math.max(c.tangageMin, Math.min(c.tangageMax, vue.tangage + (e.clientY - tire.y) * 0.004));
  tire = { x: e.clientX, y: e.clientY };
});
toile.addEventListener("wheel", (e) => {
  e.preventDefault();
  const [a, b] = CAMERAS[idCamera].zoom;
  vue.distance = Math.max(a, Math.min(dedansPiece ? Math.min(b, 28) : b, vue.distance * (e.deltaY > 0 ? 1.08 : 0.92)));
}, { passive: false });

// La finesse de l'image s'adapte toute seule si la machine peine : le dessin reste le même, un peu moins net.
let finesse = 1;
function taille() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(w, h, false);
  rendu.redim(w * renderer.getPixelRatio() * finesse, h * renderer.getPixelRatio() * finesse);
  camera.aspect = w / h;
  camera.fov = CAMERAS[idCamera].fov;
  camera.updateProjectionMatrix();
}
addEventListener("resize", taille);

function envie() {
  const pasLacet = CAMERAS[idCamera].pasLacet;
  const tourne = pasLacet ? 0 : (touches.has("e") ? 1 : 0) - (touches.has("a") || touches.has("q") ? 1 : 0);
  if (tourne) vue.lacetVise += tourne * 0.03;
  const lat = (touches.has("arrowright") ? 1 : 0) - (touches.has("arrowleft") ? 1 : 0);
  const prof = (touches.has("arrowup") ? 1 : 0) - (touches.has("arrowdown") ? 1 : 0);
  const n = Math.hypot(lat, prof) || 1;
  // Devant et à droite, vus de la caméra.
  const sx = Math.sin(vue.lacet), cz = -Math.cos(vue.lacet);
  return {
    x: ((lat * Math.cos(vue.lacet) + prof * sx) / n),
    z: ((lat * Math.sin(vue.lacet) + prof * cz) / n),
    monte: prof,
    saut: touches.has(" "),
    course: touches.has("shift"),
  };
}

function placerCamera(dt) {
  vue.lacet += (vue.lacetVise - vue.lacet) * Math.min(1, dt * 12);
  const lisse = Math.min(1, dt * 7);
  vue.x += (corps.x - vue.x) * lisse;
  vue.z += (corps.z - vue.z) * lisse;
  vue.y += ((corps.yVu ?? corps.y) - vue.y) * Math.min(1, dt * 4);
  if (corps.abord) {
    // À bord, la caméra voyage avec le train : elle ne le suit pas, elle est dedans.
    vue.x = corps.x;
    vue.z = corps.z;
    vue.y = corps.y;
  }
  if (dessus) {
    camera.clearViewOffset();
    camera.position.set(0, Number(parametres.get("haut")) || 150, 0.01);
    camera.lookAt(0, 0, 0);
    return;
  }
  const c = CAMERAS[idCamera];
  // Dedans, on regarde de plus haut : les murs du devant s'effacent, et il faut voir le sol de la pièce.
  const horiz = Math.cos(vue.tangage) * vue.distance;
  const hautCam = Math.sin(vue.tangage) * vue.distance + (c.droites ? 0.35 : 1);
  camera.position.set(vue.x - Math.sin(vue.lacet) * horiz, vue.y + hautCam, vue.z + Math.cos(vue.lacet) * horiz);
  if (c.droites) {
    // La caméra reste à l'horizontale, et l'image glisse vers le haut : le perso se retrouve en bas de l'écran, l'horizon bas, les verticales droites.
    camera.lookAt(vue.x, camera.position.y, vue.z);
    const tanMoitie = Math.tan((camera.fov * Math.PI) / 360);
    const angle = Math.atan2(hautCam, horiz);
    const horizon = c.pied + Math.tan(angle) / tanMoitie;
    const W = innerWidth, H = innerHeight;
    camera.setViewOffset(W, H, 0, (horizon * H) / 2, W, H);
    camera.userData.basAngle = Math.atan((horizon + 1) * tanMoitie);
  } else {
    if (camera.view && camera.view.enabled) camera.clearViewOffset();
    camera.userData.basAngle = undefined;
    camera.lookAt(vue.x, vue.y + 1.1, vue.z);
  }
}

/* Dedans, dehors. Chaque pièce est une scène à part, construite la première fois qu'on y entre ; le passage se fait dans un court fondu au noir. */
const pieces = new Map();
let dedansPiece = null, porteQuittee = null, passage = 0, enAttente = null, porteVisee = null, oeil = 1;
const voile = document.createElement("div");
voile.className = "voile";
document.body.append(voile);
const nomPiece = document.createElement("div");
nomPiece.className = "nom-piece";
document.body.append(nomPiece);
function aller(cible) {
  if (passage > 0) return;
  passage = 0.34;
  enAttente = cible;
  voile.classList.add("noir");
}
function changerDeMonde(cible) {
  // Sous l'heure du soleil, on passe d'un monde à l'autre comme dans la vraie vie.
  {
    const j = Math.max(0, Math.min(1, (ciel.etat.hauteur ?? 0) * 3));
    oeil = cible ? 1 - 0.55 * j : 1 + 1.3 * j;
  }
  if (cible) {
    const P0 = PIECES[cible];
    const piece = pieces.get(cible) || pieces.set(cible, P0.surMesure ? construireSaloon(P0) : construirePiece(P0)).get(cible);
    K.trierCouches(piece.scene);
    porteQuittee = P0.entree;
    dedansPiece = piece;
    if (P0.entrees) {
      // Par la porte qu'on a poussée, et à son étage.
      const e = porteVisee || P0.entrees[0];
      porteQuittee = e;
      Object.assign(corps, { x: e.lx + e.nx * 1.0, z: e.lz + e.nz * 1.0, y: e.ly, yVu: e.ly, solVu: e.ly, solY: e.ly, vx: 0, vy: 0, vz: 0, ox: 0, oz: 0 });
    } else {
      const [x, z] = entreeDansLaPiece(P0);
      Object.assign(corps, { x, z, y: 0, yVu: 0, solVu: 0, solY: 0, vx: 0, vy: 0, vz: 0 });
    }
    vue.dehors = { lacet: vue.lacet, tangage: vue.tangage, distance: vue.distance };
    vue.lacet = vue.lacetVise = 0;
    vue.tangage = P0.camera?.tangage ?? 0.5;
    vue.distance = P0.camera?.distance ?? Math.max(13, Math.min(21, Math.max(piece.p.w, piece.p.d) * 1.35));
    perso.mettreDans(piece.scene);
    K.trierCouches(piece.scene);
    nomPiece.textContent = PIECES[cible].nom;
    lumieresDedans(piece);
  } else {
    const e = porteQuittee;
    const [x, z] = devantLaPorte(e);
    const y = solSous(solides, x, z, (e.yMin ?? 0) > 1 ? e.yMin + 2 : 2);
    Object.assign(corps, { x, z, y, yVu: y, solVu: y, solY: y, vx: 0, vy: 0, vz: 0, ox: 0, oz: 0 });
    if (vue.dehors) Object.assign(vue, vue.dehors, { lacetVise: vue.dehors.lacet });
    dedansPiece = null;
    perso.mettreDans(scene);
    rendu.oublierOmbres();
    nomPiece.textContent = "";
    majLampesDehors(true);
  }
  vue.x = corps.x;
  vue.y = corps.y;
  vue.z = corps.z;
}

/* Les reflets des vitres : une prise de vue de la ville tout autour, depuis le carrefour, refaite quand l'heure a changé. Ce n'est pas exact, mais une vitre ondulée de 1880 ne l'est pas non plus. */
const cibleReflets = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
const prise = new THREE.CubeCamera(1, 3000, cibleReflets);
prise.children.forEach((c) => c.layers.enable(2));
prise.position.set(-20, 2.2, 3);
scene.add(prise);
let heureReflets = -100, faceReflet = 6, prete = false;
const domeCiel = () => scene.getObjectByName("ciel");
function majReflets(h) {
  if (idQualite === "basse" || dedansPiece) return;
  if (faceReflet >= 6) {
    if (Math.abs(h - heureReflets) < 0.4) return;
    heureReflets = h;
    faceReflet = 0;
  }
  // Une face par image, pour ne jamais faire hoqueter le jeu. La toute première fois, tout d'un coup.
  const dome = domeCiel();
  const gardeDome = dome ? dome.position.clone() : null;
  if (dome) dome.position.copy(prise.position);
  K.GLOB.uCapture.value = 1;
  K.GLOB.uCapSoleil.value.copy(ciel.etat.soleilL);
  K.GLOB.uCapCiel.value.copy(ciel.etat.ambCiel);
  renderer.autoClear = true;
  if (!prete) {
    prise.update(renderer, scene);
    prete = true;
    faceReflet = 6;
    K.GLOB.tEnv.value = cibleReflets.texture;
    K.GLOB.uEnvOk.value = 1;
  } else {
    prise.updateMatrixWorld(true);
    renderer.setRenderTarget(cibleReflets, faceReflet);
    renderer.render(scene, prise.children[faceReflet]);
    renderer.setRenderTarget(null);
    faceReflet += 1;
  }
  K.GLOB.uCapture.value = 0;
  if (dome) dome.position.copy(gardeDome);
}

// Les lumières locales dehors : les lanternes, et les fenêtres allumées qui projettent leur forme devant elles.
let dernierLampes = -1, dernierFen = -1, dernierX = 1e9, dernierZ = 1e9;
function majLampesDehors(forcer = false) {
  const e = ciel.etat;
  const bouge = Math.hypot(corps.x - dernierX, corps.z - dernierZ) > 15;
  if (!forcer && !bouge && Math.abs(e.lampes - dernierLampes) < 0.02 && Math.abs(e.fenetres - dernierFen) < 0.02) return;
  dernierLampes = e.lampes;
  dernierFen = e.fenetres;
  dernierX = corps.x;
  dernierZ = corps.z;
  const liste = [];
  MONDE.lanternes.forEach((l, i) => { liste.push({ x: l.x, y: l.y, z: l.z, r: 12, c: [1, 0.62, 0.3], i: 4.4 * e.lampes, phase: (i % 17) + 1 }); });
  if (e.fenetres > 0.01) {
    MONDE.fenetres.forEach((f, i) => {
      // Une fenêtre sur cinq est éteinte, comme dans le verre.
      if ((i * 7) % 5 === 0) return;
      liste.push({ ...f, r: 9, c: [1, 0.7, 0.4], i: 2.1 * e.fenetres, phase: 0, recul: 1.1 });
    });
  }
  // Seules les plus proches comptent : on ne dépense rien pour les fenêtres de l'autre bout du pays.
  const d2 = (l) => (l.x - corps.x) ** 2 + (l.z - corps.z) ** 2;
  if (liste.length > 200) liste.sort((a, b) => d2(a) - d2(b)).length = 200;
  listeFixe = liste;
  rendu.lumieres(liste);
  LUMIERE_2D.lampes = liste.filter((l) => d2(l) < 2500 && l.i > 0.01);
}
// Ce qui se déplace et éclaire : le train, la diligence, le shérif et sa lanterne.
let listeFixe = [];
function majLampesMobiles() {
  const e = ciel.etat;
  if (e.lampes < 0.02) return;
  const liste = [...listeFixe, ...vie.lampesMobiles(e), ...vie.gens.lampes(e)];
  const d2 = (l) => (l.x - corps.x) ** 2 + (l.z - corps.z) ** 2;
  rendu.lumieres(liste.filter((l) => d2(l) < 90000));
  LUMIERE_2D.lampes = liste.filter((l) => d2(l) < 2500 && l.i > 0.01);
}
function lumieresDedans(piece) {
  // Le jour entre par les fenêtres selon l'heure ; le soir, ce sont les lampes.
  const e = ciel.etat;
  const jour = Math.max(0, Math.min(1, e.hauteur * 5));
  const dore = 1 - Math.min(1, Math.max(0, (e.hauteur - 0.05) / 0.4));
  const liste = (piece.lampes || []).map((l) => (l.phase === -1 ? { ...l, i: l.i * jour, c: [1, 0.86 - dore * 0.18, 0.66 - dore * 0.34] } : { ...l, i: l.i * (1 + e.nuit * 0.25) }));
  rendu.lumieres(liste);
  LUMIERE_2D.lampes = liste.filter((l) => l.i > 0.01 && l.phase !== -1).map((l) => ({ ...l, c: Array.isArray(l.c) ? l.c : [l.c.r, l.c.g, l.c.b] }));
  for (const m of piece.rais || []) m.opacity = (m.userData.fort ?? 0.03) * jour;
  if (piece.jour) piece.jour.color.setRGB(0.05 + 1.0 * jour, 0.06 + 1.0 * jour, 0.1 + 0.98 * jour);
  etatDedans.ambCiel.setRGB(0.66, 0.56, 0.46).multiplyScalar(piece.ambiance ?? 1);
  etatDedans.ambSol.setRGB(0.4, 0.31, 0.24).multiplyScalar(piece.ambiance ?? 1);
  K.GLOB.uCapture.value = 1;
  K.GLOB.uCapCiel.value.setRGB(0.7, 0.58, 0.44);
  K.GLOB.uCapSoleil.value.setRGB(0, 0, 0);
  renderer.autoClear = true;
  piece.capturer?.(renderer);
  K.GLOB.uCapture.value = 0;
}

const etatDedans = { temps: 0, jour: 0, nuit: 0, nuages: 0, dehors: false, soleilDir: new THREE.Vector3(0, 1, 0), soleilC: new THREE.Color("#ffd8a0"), soleilL: new THREE.Color(0, 0, 0), ambCiel: new THREE.Color(0.66, 0.56, 0.46), ambSol: new THREE.Color(0.4, 0.31, 0.24), rebond: new THREE.Color(0, 0, 0), brume: new THREE.Color("#000"), brumeC: new THREE.Color("#000"), loin: 0, lampes: 1, bloom: 0.5, focus: 15, bandeNette: 0.25 };

/* ---- À bord du train. Le perso marche dans le repère de la voiture ; c'est le train qui l'emmène à travers le vrai pays. La voiture est coupée du côté de la caméra, comme une maison de poupée. */
const invite = document.createElement("div");
invite.className = "invite";
document.body.append(invite);
let texteInvite = "";
function inviter(t) {
  if (t === texteInvite) return;
  texteInvite = t;
  invite.textContent = t;
  invite.classList.toggle("vu", Boolean(t));
}
let abord = null, cameraAvantTrain = null, gareVue = "";
const solidesVoiture = new Map();
function solidesDe(w) {
  if (!solidesVoiture.has(w)) {
    const s = prepare(w.g.userData.solides);
    s.relief = () => w.g.userData.YP + 0.03;
    solidesVoiture.set(w, s);
  }
  return solidesVoiture.get(w);
}
function versMondeVoiture(w, lx, ly, lz) {
  const c = Math.cos(w.yaw), s = Math.sin(w.yaw);
  return [w.g.position.x + c * lx + s * lz, w.g.position.y + ly + Math.sin(w.pente) * lx, w.g.position.z - s * lx + c * lz];
}
// La porte la plus proche : celle d'une voiture de voyageurs, à portée du perso.
function porteProche() {
  const t = vie.train;
  if (!t.present) return null;
  let mieux = null, md = 5;
  for (const w of t.rame.vehicules) {
    if (w.type !== "voiture") continue;
    const lv = vie.VOITURE.LV;
    for (const ex of [1, -1]) for (const s of [1, -1]) {
      const [x, , z] = versMondeVoiture(w, ex * (lv / 2 + 0.43), 0, s * (vie.VOITURE.ZV + 0.3));
      const d = Math.hypot(x - corps.x, z - corps.z);
      if (d < md) { md = d; mieux = { w, ex, s, d }; }
    }
  }
  return md < 2.3 ? mieux : null;
}
function monter(p) {
  const { w, ex } = p;
  const lv = vie.VOITURE.LV, ud = w.g.userData;
  const c = creerCorps(ex * (lv / 2 + 0.3), 0);
  c.y = c.yVu = c.solVu = ud.YP + 0.03;
  c.solY = c.y;
  const cote = camera.position ? (() => {
    // Du côté où se trouve déjà la caméra : on ne la fait pas sauter de l'autre côté du train.
    const dz = -Math.sin(w.yaw) * 0;
    void dz;
    const lz = Math.sin(w.yaw) * (camera.position.x - w.g.position.x) + Math.cos(w.yaw) * (camera.position.z - w.g.position.z);
    return lz >= 0 ? 1 : -1;
  })() : 1;
  abord = { w, c, cote };
  corps.abord = abord;
  corps.vx = corps.vz = 0;
  cameraAvantTrain = { id: idCamera, tangage: vue.tangage, distance: vue.distance, lacet: vue.lacetVise };
  choisirCamera("abord");
  ud.couper(cote);
  nomPiece.textContent = "";
  gareVue = vie.train.gare;
  majAbordMonde();
  vue.lacet = vue.lacetVise = -w.yaw + (cote < 0 ? Math.PI : 0);
  vue.x = corps.x; vue.y = corps.y; vue.z = corps.z;
}
function descendre() {
  const { w, c } = abord;
  const lv = vie.VOITURE.LV;
  // Par le marchepied le plus proche, du côté du quai.
  const ex = c.x >= 0 ? 1 : -1;
  const t = vie.train;
  const gare = t.arrets[t.cible];
  let meilleur = 1;
  if (gare) {
    const [ax, , az] = versMondeVoiture(w, ex * (lv / 2 + 0.43), 0, 4), [bx, , bz] = versMondeVoiture(w, ex * (lv / 2 + 0.43), 0, -4);
    const ya = solSous(solides, ax, az, 3), yb = solSous(solides, bx, bz, 3);
    meilleur = ya >= yb ? 1 : -1;
  }
  const [x, , z] = versMondeVoiture(w, ex * (lv / 2 + 0.43), 0, meilleur * (vie.VOITURE.ZV + 1.05));
  w.g.userData.couper(0);
  abord = null;
  corps.abord = null;
  const y = solSous(solides, x, z, w.g.position.y + 1.6);
  Object.assign(corps, { x, z, y, vx: 0, vy: 0, vz: 0, yVu: y, solVu: y, sol: true });
  if (cameraAvantTrain) {
    const a = cameraAvantTrain;
    choisirCamera(a.id);
    vue.tangage = a.tangage;
    vue.distance = a.distance;
    vue.lacet = vue.lacetVise = Math.atan2(-Math.sin(0), 1) * 0 + a.lacet;
    cameraAvantTrain = null;
  }
  vue.x = x; vue.y = y; vue.z = z;
}
function action() {
  if (abord) {
    if (vie.train.etat === "arret") descendre();
    else dire("Le train roule", "On descend à la prochaine gare.");
    return;
  }
  if (dedansPiece) return;
  const p = porteProche();
  if (p && vie.train.etat === "arret") monter(p);
}
// Du repère de la voiture à la ville : à chaque image, après que le train a bougé.
function majAbordMonde() {
  const { w, c } = abord;
  const [x, y, z] = versMondeVoiture(w, c.x, c.y, c.z);
  corps.x = x;
  corps.y = y;
  corps.z = z;
  const [, yv] = versMondeVoiture(w, c.x, c.yVu ?? c.y, c.z);
  corps.yVu = yv;
  corps.solVu = yv;
  corps.sol = true;
  corps.temps = c.temps;
  const cy = Math.cos(w.yaw), sy = Math.sin(w.yaw);
  corps.vx = c.vx * cy + c.vz * sy;
  corps.vz = -c.vx * sy + c.vz * cy;
  // La caméra reste du même côté du train, même dans les courbes.
  const cible = -w.yaw + (abord.cote < 0 ? Math.PI : 0);
  let e = cible - vue.lacetVise;
  e = Math.atan2(Math.sin(e), Math.cos(e));
  vue.lacetVise += e;
  vue.lacet = vue.lacetVise;
}
function pasAbord(dt) {
  const { w, c } = abord;
  const e = envie();
  const cy = Math.cos(w.yaw), sy = Math.sin(w.yaw);
  const local = { x: e.x * cy - e.z * sy, z: e.x * sy + e.z * cy, saut: e.saut, course: e.course };
  const ud = w.g.userData;
  pas(c, local, solidesDe(w), dt, ud.limites);
  // D'une voiture à l'autre : on passe par les plateformes.
  const t = vie.train.rame.vehicules;
  const i = t.indexOf(w);
  const passe = (autre, nx) => {
    ud.couper(0);
    abord.w = autre;
    c.x = nx;
    autre.g.userData.couper(abord.cote);
  };
  if (local.x > 0.3 && c.x >= ud.limites.maxX - 0.02 && t[i - 1]?.type === "voiture") passe(t[i - 1], t[i - 1].g.userData.limites.minX + 0.06);
  else if (local.x < -0.3 && c.x <= ud.limites.minX + 0.02 && t[i + 1]?.type === "voiture") passe(t[i + 1], t[i + 1].g.userData.limites.maxX - 0.06);
}
// Ce que dit le jeu au bon moment : montez, descendez, ici on grimpe.
function majInvite() {
  const t = vie.train;
  if (abord) {
    if (t.etat === "arret") inviter(`${t.gare} — F pour descendre · ← → pour marcher`);
    else inviter(t.arrets[t.cible] ? `Prochain arrêt : ${t.arrets[t.cible].nom}` : "En route");
    return;
  }
  if (dedansPiece) { inviter(""); return; }
  const p = t.present ? porteProche() : null;
  if (p && t.etat === "arret") { inviter("F pour monter à bord"); return; }
  if (corps.echelle) { inviter("↑ ↓ pour grimper · Espace pour sauter"); return; }
  for (const e of P.ECHELLES) if ((corps.x - e.x) ** 2 + (corps.z - e.z) ** 2 < 2.2 && corps.y < e.y1 - 0.5) { inviter("Pousse vers l'échelle pour grimper"); return; }
  inviter("");
}
// Pour le jour où le Kafmonde mènera ici : on arrive en train, dans une voiture, à l'approche de la gare.
function arriverEnTrain() {
  const t = vie.train;
  t.etat = "roule";
  t.cible = 0;
  t.present = true;
  t.d = t.arrets[0].d - 420;
  t.v = 14;
  vie.maj(1 / 60, performance.now(), corps, camera, ciel.etat, innerHeight);
  monter({ w: t.rame.vehicules[3], ex: 1 });
  abord.c.x = 0;
  abord.c.z = 0;
}

function tic(dt, now) {
  if (passage > 0) {
    passage -= dt;
    if (enAttente !== null && passage < 0.17) {
      changerDeMonde(enAttente || null);
      enAttente = null;
      voile.classList.remove("noir");
    }
  }
  const monde = dedansPiece;
  if (abord) pasAbord(dt);
  else pas(corps, envie(), monde ? monde.solides : solides, dt, monde ? monde.limites : limites, monde ? monde.echelles : P.ECHELLES);
  placerCamera(dt);
  majInvite();
  if (monde) {
    efface(monde.occultants, camera, corps, dt);
    const sol = solSous(monde.solides, corps.x, corps.z, corps.y + 0.01);
    monde.maj(dt, now, corps, camera, 1);
    LUMIERE_2D.ok.value = 0;
    perso.majour(corps, sol, camera, dt, now, 1, null);
    {
      const s = sortDeLaPiece(monde.p, corps);
      if (s) { if (s !== true) porteQuittee = s; aller(""); }
    }
    etatDedans.temps += dt;
    etatDedans.focus = vue.distance;
    oeil += (1 - oeil) * Math.min(1, dt * 1.3);
    etatDedans.expoAuto = oeil;
    rendu.rendre(monde.scene, camera, etatDedans);
    return;
  }
  if (!abord) {
    trouve: for (const id in PIECES) {
      const P0 = PIECES[id];
      for (const e of P0.entrees || [P0.entree]) {
        if ((e.yMin === undefined || (corps.y >= e.yMin && corps.y <= e.yMax)) && pousseLaPorte(e, corps)) { porteVisee = e; aller(id); break trouve; }
      }
    }
  }
  if (!dessus) efface(occultants, camera, corps, dt);
  const sol = solSous(solides, corps.x, corps.z, corps.y + 0.01);
  ciel.regler(rendu.style);
  ciel.maj(heure, camera, dt);
  const e = ciel.etat;
  e.heure = heure;
  K.GLOB.uSoleilDirG.value.copy(e.soleilDir);
  K.GLOB.uSoleilCG.value.copy(e.soleilC);
  majReflets(heure);
  leSaloon.maj(dt, corps, e);
  majLumieres(e);
  majLampesDehors();
  leDecor.plantes.maj(now / 1000, corps);
  leDecor.sol.userData.maj(corps.x, corps.z);
  vie.maj(dt, now, corps, camera, e, innerHeight);
  if (abord) {
    majAbordMonde();
    placerCamera(0);
    if (vie.train.bouclage) {
      vie.train.bouclage = false;
      rendu.oublierOmbres();
      dire("Quelques heures plus tard…", "Le train revient vers Armadillo.");
    }
    if (vie.train.gare && vie.train.gare !== gareVue) dire(vie.train.gare, "F pour descendre.");
    gareVue = vie.train.gare;
    // Les lampes de la voiture voyagent avec elle.
  }
  majLampesMobiles();
  {
    const U = vie.bouffees.uniforms;
    U.tProfS.value = rendu.profondeurDecor;
    U.uResS.value.set(...rendu.tailleImage);
    U.uNF.value.set(camera.near, camera.far);
  }
  perso.majour(corps, sol, camera, dt, now, e.teinte, e);
  // L'ombre qui tombe sur les dessins : la deuxième carte du soleil, assez large pour tous ceux qu'on voit de près.
  {
    const carte = rendu.ombres?.cartes[1];
    const tex = carte?.l.shadow.map?.texture;
    LUMIERE_2D.ok.value = tex && carte.prete ? 1 : 0;
    if (tex) { LUMIERE_2D.tOmbre.value = tex; LUMIERE_2D.mOmbre.value.copy(carte.matrice); }
    // Le ton de l'ombre : ce qui reste quand le soleil ne vient plus. Le ciel seul, rapporté à la lumière totale.
    const lu = e.ambCiel.r * 0.3 + e.ambCiel.g * 0.59 + e.ambCiel.b * 0.11, so = (e.soleilL.r * 0.3 + e.soleilL.g * 0.59 + e.soleilL.b * 0.11) * Math.max(0.3, e.dirOmbre.y);
    const q = Math.max(0.62, Math.min(1, (lu * 1.9) / Math.max(0.001, lu + so)));
    LUMIERE_2D.ton.value.setRGB(q * 0.94, q * 0.97, Math.min(1, q * 1.14));
  }
  e.centre = corps;
  e.focus = vue.distance;
  oeil += (1 - oeil) * Math.min(1, dt * 1.6);
  e.expoAuto = oeil;
  rendu.rendre(scene, camera, e);
}

// 60 images par seconde suffisent, même sur un écran plus rapide. Le compteur en bas de l'aide dit ce que ça coûte.
const compteur = document.querySelector("#perf");
let avant = performance.now(), prochaine = avant, images = 0, cumul = 0, depuis = avant, lent = 0, aise = 0;
function image(now) {
  requestAnimationFrame(image);
  if (now < prochaine - 1) return;
  prochaine = Math.max(prochaine + 1000 / 60, now);
  const dt = Math.min(0.05, (now - avant) / 1000);
  avant = now;
  const debut = performance.now();
  tic(dt, now);
  cumul += performance.now() - debut;
  images += 1;
  if (now - depuis >= 1000) {
    compteur.textContent = `${Math.round((images * 1000) / (now - depuis))} images/s · ${(cumul / images).toFixed(1)} ms · ${renderer.info.render.calls} dessins · ${Math.round(renderer.info.render.triangles / 1000)} k tri.`;
    // Trois secondes de suite sous 40 images/s : on baisse d'un cran. Dix secondes bien à l'aise : on remonte.
    const ips = (images * 1000) / (now - depuis);
    if (!document.hidden && document.hasFocus()) {
      lent = ips < 40 ? lent + 1 : 0;
      aise = ips > 57 && cumul / images < 9 ? aise + 1 : 0;
      if (lent >= 3 && finesse > 0.6) { finesse = Math.max(0.6, finesse - 0.1); lent = 0; aise = 0; taille(); }
      if (aise >= 10 && finesse < 1) { finesse = Math.min(1, finesse + 0.1); lent = 0; aise = 0; taille(); }
    }
    images = 0;
    cumul = 0;
    depuis = now;
  }
}

taille();
choisirCamera(idCamera);
marquerReglages();
requestAnimationFrame(image);

// Pour les essais : aller quelque part, tourner la caméra, lire la position.
{
  // Le voile de chargement se lève une fois la première image dessinée.
  const ecran = document.querySelector("#chargement");
  const tempsCharge = performance.now();
  setTimeout(() => ecran?.remove(), 9000);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ecran?.classList.add("fini");
    setTimeout(() => ecran?.remove(), 700);
    window.Armadillo3D.tempsChargement = tempsCharge;
  }));
}
if (parametres.get("arrivee") === "train") setTimeout(arriverEnTrain, 200);
window.Armadillo3D = {
  arriverEnTrain, monter, descendre, action, get abord() { return abord; }, corps, vue, solides, occultants, camera, touches, renderer, scene, tic, vie, rendu, ciel, entrer: changerDeMonde, get dedans() { return dedansPiece; }, choisirCamera, CAMERAS,
  regler(h) { heure = h; montrerHeure(); },
  style(id) { idStyle = id; rendu.regler(id); marquerReglages(); },
  // Avance le temps sans attendre l'écran (un onglet caché ne dessine presque plus).
  avancer(secondes) {
    for (let t = 0; t < secondes; t += 1 / 30) tic(1 / 30, performance.now());
  },
  aller(x, y) {
    const [wx, wz] = P.versMonde(x, y);
    corps.x = vue.x = wx;
    corps.z = vue.z = wz;
    corps.y = solSous(solides, wx, wz, 50);
    corps.vx = corps.vz = corps.vy = 0;
  },
  allerM(wx, wz) {
    corps.x = vue.x = wx;
    corps.z = vue.z = wz;
    corps.y = solSous(solides, wx, wz, 50);
    corps.vx = corps.vz = corps.vy = 0;
  },
  // Ce que coûte vraiment une image : le processeur, puis la carte graphique (on attend qu'elle ait fini).
  mesurer(n = 30) {
    const gl = renderer.getContext();
    const px = new Uint8Array(4);
    const debut = performance.now();
    for (let i = 0; i < n; i += 1) {
      tic(1 / 60, performance.now());
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    }
    const ms = (performance.now() - debut) / n;
    return { ms: Number(ms.toFixed(1)), fps: Math.round(1000 / ms), dessins: renderer.info.render.calls, triangles: renderer.info.render.triangles, w: renderer.domElement.width, h: renderer.domElement.height };
  },
};
