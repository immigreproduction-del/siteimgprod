/* Armadillo en 3D — la page d'essai : la boucle, le clavier, la caméra, les réglages. On y marche seul, rien n'est envoyé au serveur. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import * as K from "./kit.js";
import { construire, efface } from "./scene.js";
import { majLumieres, MONDE } from "./pieces.js";
import { creerVie } from "./vie.js";
import { creerCorps, dedans, pas, prepare, solSous, RAYON } from "./physique.js";
import { creerPerso, creerJoueur, LUMIERE_2D } from "./perso.js";
import { creerCiel, heureDeParis } from "./ciel.js";
import { RESEAU, DRAPEAUX, lirePaquet, creerHorloge, creerEmetteur, creerPiste } from "./reseau.js";
import { PIECES, pousseLaPorte, devantLaPorte, sortDeLaPiece, entreeDansLaPiece, tourDe } from "./interieurs-plan.js";
import { construirePiece } from "./interieurs.js";
import { construireSaloon } from "./saloon-dedans.js";
import { creerRendu, STYLES, QUALITES } from "./rendu.js";
import { creerAvantPlans } from "./avantplans.js";
import * as R from "./relief.js";
import { majEau } from "./eau.js";
import { pieceVersVille } from "./portails.js";
import { preparerMemoire, lire, garder, ecrireMemoire } from "./memoire.js";
import { creerEnvies } from "./envies.js";
import { etape as etapeDeFabrique, duKafmonde, finirTravail } from "./etapes.js";
import { lancerAtelierChevaux, attendreChevaux } from "./cheval.js";
import { creerCadreur, ENTREES } from "./cadres.js";
import { creerCamLibre } from "./camlibre.js";
import { creerScenes, CAMERAS_SCENES, TRANSITIONS, REGLAGES_SCENES } from "./scenes.js";
import { creerSons } from "./sons.js";
import { creerReperesPortes, PRESETS_PORTES, appliquerPresetPortes } from "./portes.js";
import { creerCavaliere, REGLAGES_CAVALIERE, SOLUTIONS_CAVALIERE, TRANSITIONS_CAVALIERE, serrerProfondeur } from "./cavaliere.js";
import { creerCurseurs } from "./curseurs.js";
import { lancerPrecalculs, precalcule } from "./precalculs.js";
import { creerOccultation } from "./occultation.js";
import { creerMonture, porter, hauteurSelle, placeDerriere } from "./monture.js";

const parametres = new URLSearchParams(location.search);
const lireReglage = (cle, defaut) => { try { return localStorage.getItem(`armadillo3d-${cle}`) || defaut; } catch { return defaut; } };
const ecrireReglage = (cle, v) => { try { localStorage.setItem(`armadillo3d-${cle}`, v); } catch {} };

// Ouverte dans le Kafmonde, la page fabrique par morceaux, chacun dans un moment sombre du trajet (etapes.js).
// Entre deux morceaux, une fois la scène là : ce qui est déjà fait part à la carte graphique (envoyerCeQuiEstFait).
let entreDeuxMorceaux = null;
const morceau = (nom) => { entreDeuxMorceaux?.(); return etapeDeFabrique(nom); };
/* Venue du Kafmonde, la première permission n'arrive qu'au premier banc de brume, une quarantaine de secondes après la sonnette : ce qui n'est que
   du calcul (le sable, les routes de la grande carte, les nuages, la première fois les hauteurs) se fait pendant ce temps, à part (precalculs.js). */
if (duKafmonde) lancerPrecalculs(["sable", "routes", "nuages", "grille", "anneaux"], QUALITES[parametres.get("qualite") || lireReglage("qualite", "haute")] || QUALITES.haute);
await morceau("module");
// Dans le Kafmonde, l'écran de chargement ne se voit jamais (le cadre reste caché jusqu'à la bascule).
if (duKafmonde) document.querySelector("#chargement")?.remove();
// L'aide de la page d'essai reste rangée à l'arrivée du train fantôme (H la montre).
if (duKafmonde) document.querySelector(".aide")?.classList.add("cachee");
// Les enseignes sont peintes avec la police du jeu : on l'attend pour les dessiner.
await document.fonts.load('700 64px "Oswald"').catch(() => {});
await morceau("rendu");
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
  plans: { nom: "Plans de film (cadres fixes, on coupe)", resume: "Chaque lieu a son cadre composé, comme une planche de décor peinte. La caméra ne suit pas : elle coupe au plan suivant quand on change de lieu.", plans: true, fov: 34, distance: 15.5, tangage: 0.13, droites: true, pied: -0.66, zoom: [7, 34], tangageMin: 0.05, tangageMax: 0.75 },
  profil: { nom: "Profil au téléobjectif (théâtre de papier)", resume: "Tout s'aplatit : les façades deviennent des décors de théâtre, un plan devant l'autre, et la rangée qui nous cache s'efface.", fov: 7.5, distance: 84, tangage: 0.045, droites: true, pied: -0.56, zoom: [40, 150], lacetFixe: 0, pasLacet: Math.PI / 2, tangageMin: 0.02, tangageMax: 0.16, rail: true, coupeRangee: true },
  cavaliere: { nom: "Cavalière (RPG 16 bits)", resume: "Les façades restent des rectangles parfaits vues de face, les toits s'étalent au-dessus : la projection des grands RPG en 2D.", fov: 6.5, distance: 270, tangage: 0.5, droites: true, pied: -0.12, zoom: [120, 430], lacetFixe: 0, pasLacet: Math.PI / 2, tangageMin: 0.3, tangageMax: 1 },
  // Dehors, c'est l'illustration ; dedans, chaque pièce est cadrée comme un décor (cadres.js).
  decor: { nom: "Intérieurs en plan de décor", resume: "Dedans, chaque pièce est cadrée de face comme un décor de théâtre : la caméra reste posée, et ne glisse qu'un peu dans les grandes salles. A et E tournent le décor. Dehors, c'est l'illustration.", decor: true, fov: 30, distance: 15.5, tangage: 0.13, droites: true, pied: -0.66, zoom: [7, 34], tangageMax: 0.75, tangageMin: 0.05 },
  // Dehors, les scènes de la ville, chacune son cadre ; dedans, le plan de décor (scenes.js). P passe de l'une à l'autre.
  ...CAMERAS_SCENES,
  multiplan: { nom: "Multiplan (premiers plans découpés)", resume: "Comme sous la caméra d'un dessin animé : des silhouettes découpées défilent devant l'objectif, plus vite que la scène.", fov: 13, distance: 42, tangage: 0.05, droites: true, pied: -0.5, zoom: [22, 70], lacetFixe: 0, pasLacet: Math.PI / 2, tangageMin: 0.02, tangageMax: 0.2, rail: true, coupeRangee: true, avantPlans: true },
  // À bord du train : la voiture coupée en deux, le pays qui défile derrière ses fenêtres.
  abord: { nom: "À bord", cache: true, fov: 26, distance: 11, tangage: 0.05, droites: true, pied: -0.55, zoom: [7, 22], tangageMin: 0.02, tangageMax: 0.25, pasLacet: Math.PI },
};
/* La vue active, retouchée à la main (curseurs.js, touche K) : par-dessus ce que dit sa ligne de CAMERAS, lu à chaque image. Les scènes du dehors
   ont les leurs (REGLAGES_SCENES), le plan de décor des intérieurs aussi (REGLAGES_DECOR, cadres.js) : ceux-ci valent pour les autres vues
   (l'illustration, de côté, cavalière, plongeante, le dehors de la vue en plan de décor…). À 1 et à 0, la vue est telle quelle. */
const REGLAGES_VUE = {
  focale: { nom: "Autres vues : focale, × de celle de la vue", v: 1, min: 0.5, max: 2, pas: 0.01 },
  recul: { nom: "Autres vues : distance au perso, × (s'ajoute à la molette)", v: 1, min: 0.5, max: 2, pas: 0.01 },
  plongee: { nom: "Autres vues : plongée ajoutée (degrés)", v: 0, min: -15, max: 25, pas: 0.5 },
  pied: { nom: "Autres vues : hauteur du perso dans l'image, ajoutée (−1 en bas, 1 en haut)", v: 0, min: -0.5, max: 0.5, pas: 0.01 },
};
const fovDe = (c) => c.fov * REGLAGES_VUE.focale.v;
let focaleVue = REGLAGES_VUE.focale.v;
/* Les réglages fins (curseurs.js, touche K, panneau R) : tous les REGLAGES_* en curseurs, et les préréglages nommés. Créés avant la ville : ce que
   le navigateur a gardé est repris avant qu'on la construise (certains réglages des routes ne valent qu'au chargement). La copie dit ce qu'on regardait. */
const curseurs = await creerCurseurs({
  extra: { REGLAGES_VUE },
  dire: (titre, texte) => dire(titre, texte),
  contexte: () => ({ camera: idCamera, style: idStyle, qualite: idQualite, meteo: idMeteo, heure: Math.round(heure * 100) / 100, lieu: dedansPiece ? nomPiece.textContent : "dehors" }),
});
// Par défaut : dedans le plan de décor, la caméra que préfère l'utilisateur (2026-11-07) ; dehors, depuis la passe 6, les scènes posées (scenes.js).
// ?camera=libre : la caméra libre de développement (camlibre.js), par-dessus la caméra habituelle ; la perspective classique reste au panneau.
const camLibreDemandee = parametres.get("camera") === "libre";
let idCamera = (!camLibreDemandee && parametres.get("camera")) || lireReglage("camera", "scenes");
// La caméra de bord n'est pas un choix : si l'on a quitté le jeu à bord du train, on revient avec sa caméra habituelle, à pied.
if (!CAMERAS[idCamera] || CAMERAS[idCamera].cache) idCamera = "illustration";
let idStyle = parametres.get("style") || lireReglage("style", "net");
if (!STYLES[idStyle]) idStyle = "net";
let idQualite = parametres.get("qualite") || lireReglage("qualite", "haute");
if (!QUALITES[idQualite]) idQualite = "haute";
const rendu = creerRendu(renderer, idQualite, idStyle);
Object.assign(rendu.GLOB_STYLE, { uDetail: K.GLOB.uDetail, uRelief: K.GLOB.uRelief, uPatine: K.GLOB.uPatine });
K.reglerResolution(idQualite === "basse" ? 512 : idQualite === "ultra" ? 2048 : 1024);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 9000);
/* Les textures montent à la carte graphique au fil de la fabrique, avant chaque morceau : le pilote les envoie (et fait leurs mipmaps) pendant
   qu'on fabrique la suite. Sans cela, la première image les envoyait toutes d'un coup (plus de 170 dans le Kafmonde) et la page attendait qu'il
   ait fini, près d'une seconde d'un seul tenant. Ce sont les mêmes, envoyées plus tôt ; une matière déjà vue n'est plus fouillée. Une fois les
   dessins préparés (compilerEnParallele), on prend aussi celles que les matières n'ont qu'au moment de se préparer (onBeforeCompile : le sol…). */
const envoyerCeQuiEstFait = (() => {
  const envoyees = new WeakSet(), vues = new WeakSet(), preparees = new WeakSet();
  const envoyer = (t) => {
    if (!t?.isTexture || t.isRenderTargetTexture || t.isDepthTexture || t.isFramebufferTexture || envoyees.has(t)) return;
    envoyees.add(t);
    renderer.initTexture(t);
  };
  const fouiller = (o) => { if (o && typeof o === "object") for (const v of Object.values(o)) { envoyer(v); if (v && typeof v === "object") envoyer(v.value); } };
  return (apresCompilation = false) => {
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) {
        if (!m) continue;
        if (!vues.has(m)) {
          vues.add(m);
          fouiller(m);
          fouiller(m.uniforms);
          fouiller(m.userData);
          fouiller(m.userData.g);
        }
        if (apresCompilation && !preparees.has(m)) {
          const u = renderer.properties.get(m).uniforms;
          if (u) { preparees.add(m); fouiller(u); }
        }
      }
    });
    fouiller(K.GLOB);
  };
})();
entreDeuxMorceaux = envoyerCeQuiEstFait;
// Ce que le navigateur a gardé de la dernière visite (memoire.js) : les chevaux, les hauteurs du terrain.
await preparerMemoire({ chevaux: ["./cheval.js", "./fabrique.js"], terrain: ["./relief.js", "./terrain.js"], relief: ["./relief.js"], rochers: ["./relief.js", "./plan.js"] });
// La grille des hauteurs : gardée par le navigateur, ou, la première fois dans le Kafmonde, faite à part pendant le trajet.
{
  const faite = precalcule("grille");
  R.poserGrilleDesHauteurs(lire("relief", "grille") ?? faite);
}
// Les chevaux se fabriquent à part, dans leur atelier (atelier.js), pendant tout le reste.
lancerAtelierChevaux();
const { soleil, ambiance, occultants, leSaloon, leDecor } = await construire(scene, QUALITES[idQualite], morceau);
await morceau("ciel");
const ciel = creerCiel(scene, soleil, ambiance, QUALITES[idQualite]);
await morceau("solides");
const solides = prepare(P.solides());
solides.relief = R.hauteurFine;
// La profondeur de l'eau (le lac, la rivière) : on y entre jusqu'aux genoux, pas plus.
solides.eau = (x, z) => R.niveauEau(x, z) - R.hauteurFine(x, z);

const [dx, dz] = P.versMonde(P.DEPART.x, P.DEPART.y);
const corps = creerCorps(dx, dz);
// On peut quitter la ville et marcher dans le désert, jusqu'à ces limites.
const limites = P.LIMITES;
const perso = creerPerso(scene);
// Les modèles simples des chevaux, venus de leur atelier (on attend sans rien bloquer) ; les fins arriveront en route.
await attendreChevaux(1);
await morceau("vie");
const vie = creerVie(scene, leDecor, solides);
// Le son : ce que fait le train et où l'on écoute, à chaque image, pour le moteur du Kafmonde (sons.js). Venue du Kafmonde, on se tait tant qu'il ne nous montre pas.
const sons = creerSons({ vie, camera, corps, courbe: leDecor.courbe, tunnel: () => leDecor.tunnel?.userData, abord: () => abord, piece: () => dedansPiece, actif: () => !duKafmonde || kafmonde.parti, duKafmonde });
await morceau("avant-plans");
garder("relief", "grille", R.grilleDesHauteurs());
const avantPlans = creerAvantPlans(scene);
// Ce qui est caché derrière la gare, les maisons ou les collines ne se dessine pas (occultation.js). Ce qui coupe une maison (l'effacement) le rend douteux.
const occultation = creerOccultation({ renderer, scene, version: () => { let s = K.GLOB.uTrouP.value.x; for (const o of occultants) s += (o.opacite ?? 1) * 7 + (o.basVu ?? 0); return s; } });
let anime12 = lireReglage("anime12", "0") === "1", cumul12 = 0;
K.trierCouches(scene);

// La caméra : elle tourne autour du perso. lacet 0 = on regarde vers le nord.
const vue = { lacet: P.DEPART.lacet, tangage: CAMERAS[idCamera].tangage, distance: CAMERAS[idCamera].distance, x: dx, y: 0, z: dz, lacetVise: P.DEPART.lacet };
// Les envies (envies.js) : boire et manger au saloon, s'asseoir, l'abreuvoir. Elles tiennent le perso le temps d'une scène.
const envies = creerEnvies({ scene, perso, corps, vue, camera, solides, dire });
// Les chevaux sellés des barres d'attache se montent (monture.js).
const monture = creerMonture({ corps, chevaux: vie.attaches, person: perso.person });
const dessus = parametres.get("vue") === "dessus";
/* Les plans de film : zx, zy, le lieu qu'il couvre ; x, y, h, d'où on regarde ; vx, vy, ce qu'on regarde ; fov, sa focale ; hz, où tombe l'horizon dans le cadre. Tout en pixels du plan, sauf h. */
const PLANS = [
  { zx: 270, zy: 340, x: 168, y: 432, h: 2.2, vx: 345, vy: 232, fov: 38, hz: -0.42 },
  { zx: 430, zy: 362, x: 620, y: 392, h: 2, vx: 330, vy: 330, fov: 34, hz: -0.46 },
  { zx: 530, zy: 345, x: 665, y: 400, h: 2.1, vx: 455, vy: 272, fov: 34, hz: -0.46 },
  { zx: 650, zy: 365, x: 500, y: 398, h: 2.1, vx: 760, vy: 318, fov: 32, hz: -0.46 },
  { zx: 790, zy: 330, x: 700, y: 388, h: 2.1, vx: 868, vy: 262, fov: 32, hz: -0.46 },
  { zx: 590, zy: 410, x: 510, y: 345, h: 2.2, vx: 640, vy: 445, fov: 34, hz: -0.46 },
  { zx: 205, zy: 300, x: 262, y: 262, h: 2, vx: 166, vy: 320, fov: 38, hz: -0.44 },
  { zx: 60, zy: 310, x: 38, y: 208, h: 1.9, vx: 96, vy: 345, fov: 34, hz: -0.46 },
  { zx: 300, zy: 125, x: 268, y: 172, h: 2, vx: 318, vy: 70, fov: 40, hz: -0.5 },
  { zx: 215, zy: 62, x: 158, y: 110, h: 2, vx: 262, vy: 56, fov: 38, hz: -0.46 },
  { zx: 385, zy: 70, x: 442, y: 118, h: 1.9, vx: 362, vy: 58, fov: 36, hz: -0.46 },
  { zx: 205, zy: 480, x: 256, y: 520, h: 2, vx: 168, vy: 470, fov: 36, hz: -0.44 },
  { zx: 900, zy: 225, x: 835, y: 268, h: 1.9, vx: 918, vy: 200, fov: 36, hz: -0.42 },
  { zx: 930, zy: 530, x: 845, y: 588, h: 2, vx: 950, vy: 525, fov: 36, hz: -0.44 },
  { zx: 140, zy: 0, x: 200, y: 60, h: 1.9, vx: 130, vy: -14, fov: 36, hz: -0.46 },
];
let planActif = null, planPrecedent = null, planHz = 0;
function choisirPlan() {
  let mieux = null, md = 1e9;
  for (const q of PLANS) {
    const [zx, zz] = P.versMonde(q.zx, q.zy);
    let d = Math.hypot(corps.x - zx, corps.z - zz);
    // On ne change pas de plan pour un pas : le plan en cours a un peu d'avance.
    if (q === planActif) d *= 0.8;
    if (d < md) { md = d; mieux = q; }
  }
  return md < 24 ? mieux : null;
}
function choisirCamera(id) {
  idCamera = id;
  const c = CAMERAS[id];
  if (!c.cache) ecrireReglage("camera", id);
  if (c.resume && typeof dire === "function") dire(c.nom, c.resume);
  planActif = null;
  cadreur.oublier();
  scenes.oublier();
  scenes.lever();
  vue.tangage = c.tangage;
  vue.distance = c.distance;
  if (c.lacetFixe !== undefined) vue.lacet = vue.lacetVise = c.lacetFixe;
  camera.fov = fovDe(c);
  // La cavalière serre le plan proche et pose le dehors sous la pièce (cavaliere.js) : les autres vues le retrouvent comme avant.
  if (id !== "cavaliere") { cav.sortir(); cav.fondu.arreter(); camera.near = PROCHE; camera.far = 9000; }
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
  if (!bandeau) return;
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
/* La cadence (panneau R, ?cadence=) : combien d'images par seconde on dessine au plus. Par défaut, comme toujours, celle de l'écran jusqu'à 60.
   À 45 ou 30, la carte graphique et le processeur travaillent d'autant moins, pour qui préfère un PC plus calme ; le monde, lui, ne va ni plus
   vite ni plus lentement (le pas de temps suit). */
const CADENCES = {
  ecran: { nom: "Celle de l'écran, jusqu'à 60 images/s", ips: 60, resume: "Comme toujours." },
  45: { nom: "45 images/s", ips: 45, resume: "Un quart de travail en moins pour le PC, encore fluide." },
  30: { nom: "30 images/s", ips: 30, resume: "Moitié moins de travail pour le PC ; un peu moins fluide." },
};
let idCadence = parametres.get("cadence") || lireReglage("cadence", "ecran");
if (!CADENCES[idCadence]) idCadence = "ecran";
const blocCadence = liste("La cadence", CADENCES, idCadence, (id) => {
  idCadence = id;
  ecrireReglage("cadence", id);
  dire(`La cadence : ${CADENCES[id].nom}`, CADENCES[id].resume);
  for (const b of blocCadence.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === id);
});
for (const b of blocCadence.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === idCadence);
/* Le temps qu'il fait (meteo.js, par ciel.js) : au fil des heures, comme le jour, ou celui qu'on choisit (M, ou le panneau). Il s'installe toujours
   en douceur : quelques minutes au fil des heures, une vingtaine de secondes quand on le choisit. Le jeu dit ce qui arrive, dans le bandeau. */
const TEMPS_CHOIX = { auto: { nom: "Au fil des heures" }, ...Object.fromEntries(Object.entries(ciel.meteo.TEMPS).map(([id, t]) => [id, { nom: t.nom }])) };
let idMeteo = parametres.get("meteo") || lireReglage("meteo", "auto");
if (!TEMPS_CHOIX[idMeteo]) idMeteo = "auto";
ciel.meteo.choisir(idMeteo, true);
ciel.meteo.etat.annoncer = (titre, texte) => dire(titre, texte);
// Ouverte depuis le Kafmonde : « au fil des heures », c'est le climat commun (climat.js), le même temps que dans la gare qu'on vient de quitter.
const DU_CLIMAT = { beau: "beau", nuages: "cumulus", voile: "hauts", canicule: "chaleur", couvert: "couvert", flocons: "couvert", neige: "couvert", bruine: "averse", pluie: "averse", orage: "averse", grele: "averse", foudre: "orage", sable: "vent" };
let climatVu = 0;
function suivreClimat() {
  if (!duKafmonde || idMeteo !== "auto" || performance.now() - climatVu < 2000) return;
  climatVu = performance.now();
  try {
    const Climat = parent !== window && parent.WorldMeteo?.active ? parent.WorldClimat : null;
    const id = Climat && DU_CLIMAT[Climat.a("armagare", Date.now() / 1000).id];
    if (id && id !== ciel.meteo.etat.choix) ciel.meteo.choisir(id);
  } catch {}
}
function choisirMeteo(id) {
  idMeteo = id;
  ciel.meteo.choisir(id);
  ecrireReglage("meteo", id);
  if (id === "auto") dire("Au fil des heures", "Le temps change de lui-même, en quelques minutes, comme le jour.");
  marquerReglages();
}
const blocMeteo = liste("Le temps", TEMPS_CHOIX, idMeteo, (id) => choisirMeteo(id));
/* Dans la vue « Intérieurs en plan de décor », comment on entre dans une chambre que son plan regarde d'ailleurs (cadres.js, ENTREES) :
   dans l'axe de la salle (par défaut), en pivotant doucement, ou par une coupe. B passe de l'une à l'autre. */
let idEntree = parametres.get("entree") || lireReglage("entree", "axe");
if (!ENTREES[idEntree]) idEntree = "axe";
function choisirEntree(id) {
  idEntree = id;
  cadreur.entrer(id);
  ecrireReglage("entree", id);
  dire(`Entrée des chambres : ${ENTREES[id].nom}`, ENTREES[id].resume + (CAMERAS[idCamera].decor ? "" : " (Avec la vue « Intérieurs en plan de décor ».)"));
  marquerReglages();
}
const blocEntree = liste("L'entrée des chambres (plan de décor)", ENTREES, idEntree, (id) => choisirEntree(id));
/* Où sont les portes (portes.js) : le rond jaune au-dessus d'une porte proche, une porte hors champ au bord de l'écran, une porte cachée en jaune
   au travers du mur. Un préréglage (panneau R, ?portes=), « sobre » par défaut ; le détail est dans REGLAGES_PORTES. */
let idPortes = parametres.get("portes") || lireReglage("portes", "sobre");
if (!PRESETS_PORTES[idPortes]) idPortes = "sobre";
appliquerPresetPortes(idPortes);
const blocPortes = liste("Où sont les portes", PRESETS_PORTES, idPortes, (id) => choisirPortes(id));
function choisirPortes(id) {
  idPortes = id;
  appliquerPresetPortes(id);
  ecrireReglage("portes", id);
  dire(`Les portes : ${PRESETS_PORTES[id].nom}`, PRESETS_PORTES[id].resume);
  for (const b of blocPortes.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === id);
}
for (const b of blocPortes.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === idPortes);
/* Les scènes du dehors (scenes.js) : comment on passe d'un lieu à l'autre. ?transition=glissement|fondu|angle. */
let idTransition = parametres.get("transition") || lireReglage("transition", "angle");
if (!TRANSITIONS[idTransition]) idTransition = "angle";
REGLAGES_SCENES.transition.v = TRANSITIONS[idTransition].v;
function choisirTransition(id) {
  idTransition = id;
  REGLAGES_SCENES.transition.v = TRANSITIONS[id].v;
  ecrireReglage("transition", id);
  dire(`D'une scène à l'autre : ${TRANSITIONS[id].nom}`, TRANSITIONS[id].resume + (CAMERAS[idCamera].scenes ? "" : " (Avec les vues « Scènes », « Travelling » ou « Tableaux » : touche P.)"));
  marquerReglages();
}
const blocTransition = liste("D'une scène à l'autre (vues Scènes, P)", TRANSITIONS, idTransition, (id) => choisirTransition(id));
/* Dans la vue cavalière, ce qu'on voit en entrant dans un bâtiment (cavaliere.js, SOLUTIONS_CAVALIERE) : la maison de poupée (par défaut), la pièce
   en place à l'échelle du dehors, le plan de la pièce, le plan de masse. I passe de l'une à l'autre ; ?cavaliere= la choisit. */
const R_CAV = REGLAGES_CAVALIERE.solution;
R_CAV.v = parametres.get("cavaliere") || lireReglage("cavaliere", R_CAV.v);
if (!SOLUTIONS_CAVALIERE[R_CAV.v]) R_CAV.v = "poupee";
const blocCav = liste("Dedans, en vue cavalière", SOLUTIONS_CAVALIERE, R_CAV.v, (id) => choisirSolutionCav(id));
const marquerCav = () => { for (const b of blocCav.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === R_CAV.v); };
marquerCav();
function choisirSolutionCav(id) {
  R_CAV.v = id;
  ecrireReglage("cavaliere", id);
  dire(`Dedans, en cavalière : ${SOLUTIONS_CAVALIERE[id].nom}`, SOLUTIONS_CAVALIERE[id].resume + (idCamera === "cavaliere" ? "" : " (Avec la vue « Cavalière ».)"));
  marquerCav();
}
/* En cavalière, entrer et sortir (cavaliere.js, TRANSITIONS_CAVALIERE) : une seule caméra, qui se resserre sur le bâtiment (par défaut), ou
   l'ancien fondu au noir. ?seuil= la choisit. */
const R_SEUIL = REGLAGES_CAVALIERE.transition;
R_SEUIL.v = parametres.get("seuil") || lireReglage("seuil", R_SEUIL.v);
if (!TRANSITIONS_CAVALIERE[R_SEUIL.v]) R_SEUIL.v = "camera";
const blocSeuil = liste("Entrer, sortir, en vue cavalière", TRANSITIONS_CAVALIERE, R_SEUIL.v, (id) => {
  R_SEUIL.v = id;
  ecrireReglage("seuil", id);
  dire(`En cavalière : ${TRANSITIONS_CAVALIERE[id].nom}`, TRANSITIONS_CAVALIERE[id].resume);
  for (const b of blocSeuil.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === id);
});
for (const b of blocSeuil.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === R_SEUIL.v);
// Les réglages fins (curseurs.js) : K, ou ce bouton. Ce qu'on y a gardé passe par-dessus les choix ci-dessus (les portes).
liste("Réglages fins", { fins: { nom: "Curseurs et préréglages (K)" } }, "", () => { curseurs.basculer(); panneau.classList.remove("ouvert"); });
curseurs.reprendre();
/* Dev : la caméra libre (camlibre.js). L, ou ?camera=libre. Les murs qu'on efface devant le perso restent figés ; X les montre entiers. */
const blocDev = liste("Dev", { libre: { nom: "Caméra libre (L)" } }, "", () => camLibre.basculer());
const camLibre = creerCamLibre({
  camera,
  perso: corps,
  toutMontrer: () => { const r = toutMontrer(dedansPiece ? dedansPiece.occultants : occultants); K.GLOB.uTrouP.value.x = 0; return r; },
  change: (oui) => { touches.clear(); corps.vx = corps.vz = 0; for (const b of blocDev.querySelectorAll("button")) b.classList.toggle("choisi", oui); },
});
if (camLibreDemandee) camLibre.demander();
function marquerReglages() {
  for (const [bloc, id] of [[blocCam, idCamera], [blocStyle, idStyle], [blocQualite, idQualite], [blocMeteo, idMeteo], [blocEntree, idEntree], [blocTransition, idTransition]]) for (const b of bloc.querySelectorAll("button")) b.classList.toggle("choisi", b.dataset.id === id);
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
  if (camLibre.clavier(e, true)) return;
  if (FLECHES.has(e.key)) e.preventDefault();
  const k = e.key.toLowerCase();
  if (!e.repeat) {
    if (k === "n") { heure = (Math.floor(heure) + 3) % 24; montrerHeure(); }
    if (k === "c") { let n = suivant(CAMERAS, idCamera); if (CAMERAS[n].cache) n = suivant(CAMERAS, n); choisirCamera(n); }
    if (k === "g") {
      anime12 = !anime12;
      ecrireReglage("anime12", anime12 ? "1" : "0");
      dire(anime12 ? "Animé à 12 images par seconde" : "Animation fluide", anime12 ? "Les gens, les chevaux, le train bougent comme dans un dessin animé ; la caméra reste fluide." : "Tout bouge à la cadence de l'écran.");
    }
    if (k === "v") choisirStyle(suivant(STYLES, idStyle));
    if (k === "t") visiteSuivante();
    if (k === "r") panneau.classList.toggle("ouvert");
    if (k === "h") document.querySelector(".aide").classList.toggle("cachee");
    if (k === "f" || k === "enter") action();
    if (k === "m") choisirMeteo(suivant(TEMPS_CHOIX, idMeteo));
    if (k === "b") choisirEntree(suivant(ENTREES, idEntree));
    // P : les scènes du dehors, d'une proposition à l'autre (scenes.js).
    if (k === "p") { const ids = Object.keys(CAMERAS_SCENES), i = ids.indexOf(idCamera); choisirCamera(ids[(i + 1) % ids.length]); }
    if (k === "i") choisirSolutionCav(suivant(SOLUTIONS_CAVALIERE, R_CAV.v));
    // K : les réglages fins (curseurs.js). Échap les ferme.
    if (k === "k") curseurs.basculer();
    if (k === "escape") curseurs.fermer();
    // Dans un plan de décor, A et E tournent la pièce d'un quart.
    if (CAMERAS[idCamera].decor && dedansPiece && (k === "a" || k === "q" || k === "e")) cadreur.tourner(k === "e" ? 1 : -1);
    const pasLacet = CAMERAS[idCamera].pasLacet;
    // À bord, tourner la caméra, c'est passer de l'autre côté du train : on ouvre l'autre flanc.
    if (pasLacet && abord && !abord.voyage && (k === "a" || k === "q" || k === "e")) { if (!abord.assis) changerDeCote(); }
    else if (pasLacet && (k === "a" || k === "q")) vue.lacetVise -= pasLacet;
    else if (pasLacet && k === "e") vue.lacetVise += pasLacet;
  }
  touches.add(k);
});
addEventListener("keyup", (e) => { if (!camLibre.clavier(e, false)) touches.delete(e.key.toLowerCase()); });
addEventListener("blur", () => touches.clear());

let tire = null;
toile.addEventListener("pointerdown", (e) => { tire = { x: e.clientX, y: e.clientY }; toile.setPointerCapture(e.pointerId); });
toile.addEventListener("pointerup", () => { tire = null; });
toile.addEventListener("pointermove", (e) => {
  if (!tire) return;
  if (camLibre.actif) { camLibre.glisser(e.clientX - tire.x, e.clientY - tire.y); tire = { x: e.clientX, y: e.clientY }; return; }
  const c = CAMERAS[idCamera];
  if (!c.pasLacet) vue.lacetVise -= (e.clientX - tire.x) * 0.006;
  vue.tangage = Math.max(c.tangageMin, Math.min(c.tangageMax, vue.tangage + (e.clientY - tire.y) * 0.004));
  tire = { x: e.clientX, y: e.clientY };
});
toile.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (camLibre.actif) { camLibre.molette(e.deltaY); return; }
  // Dedans, en cavalière : la molette resserre ou élargit le cadre de la pièce (cavaliere.js).
  if (idCamera === "cavaliere" && dedansPiece) { cav.molette(e.deltaY); return; }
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
  camera.fov = fovDe(CAMERAS[idCamera]);
  camera.updateProjectionMatrix();
}
addEventListener("resize", taille);

// Pendant la caméra libre, le perso ne bouge pas (mais il retombe s'il était en l'air).
const IMMOBILE = { x: 0, z: 0, monte: 0, saut: false, course: false };
function envie(dt = 1 / 60) {
  const pasLacet = CAMERAS[idCamera].pasLacet;
  const tourne = pasLacet ? 0 : (touches.has("e") ? 1 : 0) - (touches.has("a") || touches.has("q") ? 1 : 0);
  // 0,03 par image à 60 images/s : 1,8 radian par seconde, à toute cadence (à 30 images/s, on tournait deux fois moins vite).
  if (tourne) vue.lacetVise += tourne * 1.8 * Math.min(dt, 0.1);
  const lat = (touches.has("arrowright") ? 1 : 0) - (touches.has("arrowleft") ? 1 : 0);
  const prof = (touches.has("arrowup") ? 1 : 0) - (touches.has("arrowdown") ? 1 : 0);
  const n = Math.hypot(lat, prof) || 1;
  // Devant et à droite, vus de la caméra.
  // Dans un plan fixe, les directions restent celles d'avant la coupe tant qu'on n'a pas lâché la touche : on ne fait pas demi-tour malgré soi.
  if (!lat && !prof) vue.lacetC = null;
  if (vue.lacetC === null || vue.lacetC === undefined) vue.lacetC = vue.lacet;
  const base = CAMERAS[idCamera].plans || CAMERAS[idCamera].scenes || (CAMERAS[idCamera].decor && dedansPiece) ? vue.lacetC : vue.lacet;
  const sx = Math.sin(base), cz = -Math.cos(base);
  return envies.tituber({
    x: ((lat * Math.cos(base) + prof * sx) / n),
    z: ((lat * Math.sin(base) + prof * cz) / n),
    monte: prof,
    saut: touches.has(" "),
    course: touches.has("shift"),
  });
}

/* À bord, rien ne passe entre l'objectif et le perso : un mur de la gare, un poteau télégraphique, un passant du quai, la plateforme
   de la voiture voisine. Le plan proche de la caméra est posé juste devant le flanc ouvert de la voiture, et tout ce qui est plus près
   est coupé net, d'un seul plan droit : la voiture s'ouvre comme une maison de poupée, sans trou autour du perso.
   Le bas de l'image ne voit le sol qu'au-delà de ce plan (la caméra est plus haute que le quai) : on ne coupe jamais plus près que
   l'endroit où le regard le touche, pour ne pas ouvrir un vide sous le train. horiz : la distance à plat entre l'objectif et le perso. */
const PROCHE = camera.near;
const vDevant = new THREE.Vector3();
function regarderABord(horiz) {
  let proche = PROCHE;
  if (abord && !abord.voyage && horiz > 0) {
    const flanc = horiz - (vie.VOITURE.ZV - abord.cote * abord.c.z) - 0.2;
    camera.getWorldDirection(vDevant);
    const n = Math.hypot(vDevant.x, vDevant.z) || 1, C = camera.position;
    let sol = -1e9;
    for (const k of [0.4, 0.7, 1]) sol = Math.max(sol, solSous(solides, C.x + (vDevant.x / n) * (flanc - 0.4) * k, C.z + (vDevant.z / n) * (flanc - 0.4) * k, C.y));
    // Les profondeurs se comptent le long de l'axe de l'objectif, un peu incliné quand on regarde de haut : le haut du flanc est alors le plus près.
    const b = Math.asin(Math.max(-1, Math.min(1, -vDevant.y))), bas = Math.max(0.05, camera.userData.basAngle ?? 0.3);
    const toit = abord.w.g.position.y + vie.VOITURE.YM + 0.6;
    const pFlanc = flanc * Math.cos(b) + Math.min(0, (C.y - toit) * Math.sin(b));
    const touche = ((C.y - sol) / Math.tan(bas) - 0.3) * (Math.cos(bas - b) / Math.cos(bas));
    proche = Math.max(PROCHE, Math.min(pFlanc, touche));
  }
  if (Math.abs(camera.near - proche) > 1e-3) { camera.near = proche; camera.updateProjectionMatrix(); }
}

/* Les caméras droites glissent l'image au lieu d'incliner l'objectif. Vue de haut, le cadre se retrouve loin de l'axe, et ses bords s'étirent :
   une voiture vue d'en haut part en biais, le bas de l'image s'allonge. On mesure cet étirement dans la hauteur du cadre : le rapport entre
   l'endroit le plus étiré et le moins étiré (1/cos² de l'angle à l'axe). Jusqu'à ETIRE0, rien ne change : la rue au tangage habituel, la
   cavalière au téléobjectif (son étirement est égal partout, c'est sa projection). Au-delà, l'objectif s'incline peu à peu, juste assez pour
   que le rapport tende doucement vers ETIRE_MAX ; les verticales ne convergent qu'à peine. phi : l'angle sous l'horizontale du regard vers le
   perso ; t : la demi-ouverture (sa tangente) ; pied : où sont ses pieds à l'écran. Rend l'inclinaison de l'objectif, vers le bas. */
const ETIRE0 = 1.15, ETIRE_MAX = 1.27;
function etirement(phi, b, t, pied) {
  const h = pied + Math.tan(phi - b) / t;
  const bas = Math.atan((1 + h) * t), haut = Math.atan((h - 1) * t);
  const s1 = 1 / Math.cos(bas) ** 2, s2 = 1 / Math.cos(haut) ** 2;
  return Math.max(s1, s2) / (haut < 0 && bas > 0 ? 1 : Math.min(s1, s2));
}
function bascule(phi, t, pied) {
  const r0 = etirement(phi, 0, t, pied);
  if (r0 <= ETIRE0) return 0;
  const vise = ETIRE0 + (ETIRE_MAX - ETIRE0) * (1 - Math.exp(-(r0 - ETIRE0) / (ETIRE_MAX - ETIRE0)));
  // L'étirement baisse à mesure qu'on s'incline, jusqu'au cadre centré sur l'axe : on cherche dans cet intervalle.
  let a = 0, z = Math.max(0, phi - Math.atan(-pied * t));
  if (etirement(phi, z, t, pied) > vise) return z;
  for (let i = 0; i < 22; i += 1) {
    const m = (a + z) / 2;
    if (etirement(phi, m, t, pied) > vise) a = m;
    else z = m;
  }
  return (a + z) / 2;
}
// Les plans de décor des intérieurs (cadres.js) : ils posent la caméra droite comme placerCamera, avec la même bascule.
const cadreur = creerCadreur(bascule);
cadreur.entrer(idEntree);
// Les repères des portes, sur la caméra active (portes.js).
const reperes = creerReperesPortes({ PIECES, sol: (x, z, yMax) => solSous(solides, x, z, yMax), occultants: (piece) => (piece ? piece.occultants : occultants) });
// Les scènes du dehors (scenes.js), avec la même bascule ; leur fondu croisé se pose par-dessus la toile.
const scenes = creerScenes({ bascule, hauteur: R.hauteurFine, poteaux: occultants.filter((o) => o.poteau) });
scenes.preparer(toile);
// Dedans, en vue cavalière (cavaliere.js) : la pièce à la place du bâtiment, le dehors voilé autour.
const cav = creerCavaliere({ fov: CAMERAS.cavaliere.fov, pied: CAMERAS.cavaliere.pied, bascule });
const VISE_CAV = new THREE.Vector3();

/* La part du chemin que la caméra fait en dt, pour une vitesse de rattrapage v (par seconde) : exactement min(1, v·dt) à 60 images/s, et la même
   courbe à toute cadence. Le simple min(1, v·dt) ne l'est pas : le retard sur le perso dépend de la durée de l'image, et quand elle alterne
   (14 et 21 ms sur un écran à 144 Hz), le perso tremble à l'écran de quelques centimètres d'une image à l'autre. */
const rattrape = (v, dt) => 1 - Math.pow(Math.max(0, 1 - v / 60), Math.min(dt, 0.25) * 60);
function placerCamera(dt) {
  camera.userData.bascule = 0;
  vue.lacet += (vue.lacetVise - vue.lacet) * rattrape(12, dt);
  const lisse = rattrape(7, dt);
  vue.x += (corps.x - vue.x) * lisse;
  vue.z += (corps.z - vue.z) * lisse;
  vue.y += ((corps.yVu ?? corps.y) - vue.y) * rattrape(4, dt);
  if (corps.abord) {
    // À bord, la caméra voyage avec le train : elle ne le suit pas, elle est dedans.
    vue.x = corps.x;
    vue.z = corps.z;
    vue.y = corps.y;
    if (abord?.voyage) regarderABord(0);
    if (abord?.voyage) { cameraDeVoyage(dt); return; }
  }
  if (dessus) {
    camera.clearViewOffset();
    camera.position.set(0, Number(parametres.get("haut")) || 150, 0.01);
    camera.lookAt(0, 0, 0);
    return;
  }
  const c = CAMERAS[idCamera];
  // Le plan de film : la caméra est posée. Elle pivote à peine vers le perso, et coupe quand il change de lieu.
  camera.userData.coupeRangee = Boolean(c.coupeRangee) && !dedansPiece;
  // Le plan de décor : dedans, la caméra est posée devant la pièce (cadres.js) ; dehors, elle reprend sa focale et c'est l'illustration.
  if (c.decor && dedansPiece && !corps.abord) {
    cadreur.placer(camera, dedansPiece, corps, vue, dt);
    regarderABord(0);
    return;
  }
  // Les scènes du dehors (scenes.js) : chaque lieu a son cadre.
  if (c.scenes && !dedansPiece && !corps.abord && scenes.placer(camera, corps, vue, dt, c.scenes)) { regarderABord(0); return; }
  if (idCamera === "cavaliere" && dedansPiece && !corps.abord) {
    if (cav.etat.piece !== dedansPiece) cav.adopter(dedansPiece, corps, vue.lacet, vue.dehors);
    cav.placer(camera, dedansPiece, corps, vue, dt);
    if (camLibre.actif) regarderABord(0);
    return;
  }
  // Dehors, la vue en plan de décor reprend sa focale (dedans, c'était celle du décor) ; les autres la reprennent quand le curseur change (REGLAGES_VUE).
  if ((c.decor || focaleVue !== REGLAGES_VUE.focale.v) && camera.fov !== fovDe(c)) { camera.fov = fovDe(c); camera.updateProjectionMatrix(); }
  focaleVue = REGLAGES_VUE.focale.v;
  if (c.plans && !dedansPiece && !corps.abord) {
    const q = choisirPlan();
    if (q) {
      planActif = q;
      const [cx, cz] = P.versMonde(q.x, q.y), [tx, tz] = P.versMonde(q.vx, q.vy);
      const px = tx + (vue.x - tx) * 0.22, pz = tz + (vue.z - tz) * 0.22;
      const yC = R.hauteurFine(cx, cz) + q.h;
      camera.position.set(cx, yC, cz);
      if (camera.fov !== q.fov) { camera.fov = q.fov; camera.updateProjectionMatrix(); }
      camera.lookAt(px, yC, pz);
      const W = innerWidth, H = innerHeight;
      // Si le perso s'approche trop de l'objectif, le cadre remonte juste assez pour garder ses pieds à l'image.
      const fx = Math.sin(vue.lacet), fz = -Math.cos(vue.lacet);
      const profond = Math.max(1.5, (corps.x - cx) * fx + (corps.z - cz) * fz);
      const piedNdc = ((vue.y - yC) / profond) / Math.tan((camera.fov * Math.PI) / 360) + q.hz;
      const hz = q.hz + Math.max(0, -0.8 - piedNdc);
      planHz += (hz - planHz) * Math.min(1, dt * 5);
      if (planPrecedent !== q) { planPrecedent = q; planHz = hz; }
      camera.setViewOffset(W, H, 0, (planHz * H) / 2, W, H);
      camera.userData.horizon = planHz;
      camera.userData.basAngle = undefined;
      vue.lacet = vue.lacetVise = Math.atan2(px - cx, -(pz - cz));
      return;
    }
    planActif = null;
    if (camera.fov !== fovDe(c)) { camera.fov = fovDe(c); camera.updateProjectionMatrix(); }
  }
  // Sur le rail : dans la ville, la caméra de profil garde sa distance à la rue ; le perso monte et descend dans le cadre.
  if (c.rail && !dedansPiece && !corps.abord) {
    const [, zr] = P.versMonde(0, 368), s = Math.abs(Math.sin(vue.lacet));
    const dansVille = corps.x > P.versMonde(170, 0)[0] && corps.x < P.versMonde(880, 0)[0] && corps.z > P.versMonde(0, 240)[1] && corps.z < P.versMonde(0, 500)[1];
    if (s < 0.05 && dansVille) vue.z = zr + (corps.z - zr) * 0.3;
  }
  // Dedans, on regarde de plus haut : les murs du devant s'effacent, et il faut voir le sol de la pièce.
  // Les retouches de la vue (REGLAGES_VUE) : la distance et la plongée, par-dessus la molette et le glisser.
  const RV = REGLAGES_VUE, piedVue = c.pied + RV.pied.v;
  let tangage = vue.tangage + (RV.plongee.v * Math.PI) / 180, recul = vue.distance * RV.recul.v;
  // Le point visé : le perso (vue). En sortant d'une pièce en cavalière, la caméra part de celle de la pièce et s'élargit jusqu'ici (cavaliere.js, dehors).
  let vx = vue.x, vy = vue.y, vz = vue.z;
  if (idCamera === "cavaliere" && !corps.abord) {
    const g = cav.dehors(dt, VISE_CAV.set(vx, vy, vz), recul, tangage);
    if (g) { ({ x: vx, y: vy, z: vz } = g.T); recul = g.D; tangage = g.tg; }
    // Telle qu'elle est posée : en entrant, la caméra de la pièce part d'ici (changerDeMonde, cav.entrer).
    poseCav.T.set(vx, vy, vz);
    poseCav.D = recul;
    poseCav.tg = tangage;
  }
  const horiz = Math.cos(tangage) * recul;
  const hautCam = Math.sin(tangage) * recul + (c.droites ? 0.35 : 1);
  camera.position.set(vx - Math.sin(vue.lacet) * horiz, vy + hautCam, vz + Math.cos(vue.lacet) * horiz);
  if (c.droites) {
    // La caméra reste à l'horizontale, et l'image glisse vers le haut : le perso se retrouve en bas de l'écran, l'horizon bas, les verticales droites.
    // De très haut, elle s'incline un peu (voir bascule) : l'image glisse d'autant moins.
    const tanMoitie = Math.tan((camera.fov * Math.PI) / 360);
    const angle = Math.atan2(hautCam, horiz);
    const b = bascule(angle, tanMoitie, piedVue);
    camera.lookAt(vx, camera.position.y - Math.tan(b) * horiz, vz);
    const horizon = piedVue + Math.tan(angle - b) / tanMoitie;
    const W = innerWidth, H = innerHeight;
    camera.setViewOffset(W, H, 0, (horizon * H) / 2, W, H);
    camera.userData.horizon = horizon;
    camera.userData.basAngle = b + Math.atan((horizon + 1) * tanMoitie);
    camera.userData.bascule = b;
    regarderABord(horiz);
    // En cavalière, le plan proche se pose juste devant ce qu'on peut voir : la profondeur garde sa finesse à 240 m (cavaliere.js).
    if (idCamera === "cavaliere" && !corps.abord && !camLibre.actif) {
      // Une colline, l'éperon du tunnel entre l'objectif et le perso : le plan proche reste devant leur sommet (quelques points du relief, au sol).
      let relief = 0;
      for (let k = 0.15; k < 1; k += 0.1) relief = Math.max(relief, R.hauteurFine(camera.position.x + (vx - camera.position.x) * k, camera.position.z + (vz - camera.position.z) * k) - vy + 25);
      serrerProfondeur(camera, hautCam, horiz, Math.max(REGLAGES_CAVALIERE.hautMax.v, relief));
    }
  } else {
    regarderABord(0);
    if (camera.view && camera.view.enabled) camera.clearViewOffset();
    camera.userData.basAngle = undefined;
    camera.lookAt(vue.x, vue.y + 1.1, vue.z);
  }
}

/* Dedans, dehors. Chaque pièce est une scène à part, construite la première fois qu'on y entre ; le passage se fait dans un court fondu au noir. */
const pieces = new Map();
let dedansPiece = null, porteQuittee = null, passage = 0, enAttente = null, porteVisee = null, oeil = 1, tourPiece = 0;
const voile = document.createElement("div");
voile.className = "voile";
document.body.append(voile);
const nomPiece = document.createElement("div");
nomPiece.className = "nom-piece";
document.body.append(nomPiece);
/* En cavalière, une seule caméra (cavaliere.js, REGLAGES_CAVALIERE.transition) : pas de noir. En entrant, le bâtiment s'ouvre du faîte au pied
   (ouvre), on prend la dernière image de la rue sans le perso (photo), on passe dans la pièce posée à sa place, de la même caméra (bascule), et
   la rue s'efface sur elle (fondu) pendant que la caméra se resserre. En sortant, la dernière image de la pièce, puis la rue, le bâtiment encore
   ouvert, qui se referme pendant que la caméra s'élargit. passageCav : { etape, t, cible, centre : le milieu du bâtiment, dans le monde de la photo }. */
let passageCav = null;
const poseCav = { T: new THREE.Vector3(), D: 270, tg: 0.5 };
function aller(cible) {
  if (passage > 0 || passageCav) return;
  if (idCamera === "cavaliere" && !corps.abord && !camLibre.actif && REGLAGES_CAVALIERE.transition.v === "camera") {
    passageCav = { etape: cible ? "ouvre" : "photo", t: 0, cible, centre: cible ? ouvrirLeBatiment(cible) : cav.etat.centre.clone() };
    return;
  }
  passage = 0.34;
  enAttente = cible;
  voile.classList.add("noir");
}
/* Le bâtiment d'une pièce, en cavalière, et les maisons entre lui et l'objectif, tout près (au shérif, celle du sud) : ce qui s'ouvre en entrant,
   ce que la prise du dehors coupe à son pied. ids : ceux de la pièce (interieurs-plan.js, batiment : le dispensaire et son annexe) ; centre : le
   milieu du bâtiment ; depuis : l'objectif. Une maison n'en est que si elle est devant lui, à moins de REGLAGES_CAVALIERE.voisins de sa façade, et
   qu'elle le recouvre de côté : les voisines, côte à côte dans la rangée, ne le cachent pas (elles partaient toutes, et la rue avec). */
function batimentEtVoisins(ids, centre, depuis) {
  const batiment = new Set();
  for (const o of occultants) if (!o.garde && !o.sous && o.poly && (ids?.includes(o.id) || dedans(o.poly, centre.x, centre.z))) batiment.add(o);
  // À plat : vers l'objectif (p, la profondeur) et de côté (l), l'étendue du bâtiment et celle de chaque maison.
  const vn = Math.hypot(depuis.x - centre.x, depuis.z - centre.z) || 1, dx = (depuis.x - centre.x) / vn, dz = (depuis.z - centre.z) / vn;
  const etendue = (polys) => {
    const E = { l0: 1e9, l1: -1e9, p0: 1e9, p1: -1e9 };
    for (const poly of polys) for (const [x, z] of poly) {
      const l = -x * dz + z * dx, p = x * dx + z * dz;
      E.l0 = Math.min(E.l0, l); E.l1 = Math.max(E.l1, l); E.p0 = Math.min(E.p0, p); E.p1 = Math.max(E.p1, p);
    }
    return E;
  };
  const B = etendue([...batiment].map((o) => o.poly));
  for (const o of occultants) {
    if (o.garde || o.sous || !o.poly || batiment.has(o)) continue;
    const H = etendue([o.poly]);
    if (H.p0 > B.p1 - 1 && H.p0 - B.p1 < REGLAGES_CAVALIERE.voisins.v && Math.min(B.l1, H.l1) - Math.max(B.l0, H.l0) > 1) batiment.add(o);
  }
  return batiment;
}
const idsDe = (P0, id) => P0.batiment || [id];
/* Avant d'entrer, en cavalière : le bâtiment s'ouvre du faîte au pied, avec ses auvents et les maisons de devant (scene.js, efface, o.force). Il
   reste ouvert tant qu'on est dedans ; en sortant, il se referme (changerDeMonde). Rend son milieu, au sol. */
function ouvrirLeBatiment(cible) {
  const P0 = PIECES[cible], ids = idsDe(P0, cible), e = porteVisee || P0.entrees?.[0] || P0.entree;
  const pts = occultants.filter((o) => !o.garde && !o.sous && o.poly && ids.includes(o.id)).flatMap((o) => o.poly);
  const centre = pts.length ? new THREE.Vector3(pts.reduce((s, q) => s + q[0], 0) / pts.length, corps.y, pts.reduce((s, q) => s + q[1], 0) / pts.length) : new THREE.Vector3(e.x + e.nx * 4, corps.y, e.z + e.nz * 4);
  const ouverts = batimentEtVoisins(ids, centre, camera.position), RC = REGLAGES_CAVALIERE;
  for (const o of occultants) if (ouverts.has(o) || (o.garde && ouverts.has(o.lie))) o.force = { t: 1e9, baisse: RC.ouvre.v, remonte: RC.fermer.v };
  return centre;
}
// Ce qui passe entre la caméra et le perso s'ouvre autour de lui (voir kit.js).
function majTrou() {
  const A = K.GLOB.uTrouA.value, B = K.GLOB.uTrouB.value;
  const y = corps.yVu ?? corps.y;
  A.copy(camera.position);
  B.set(corps.x, y + 0.7, corps.z);
  const L = A.distanceTo(B);
  // Vu de plain-pied, il n'y a pas de plancher à ouvrir : le trou reste serré autour du perso.
  const plonge = (A.y - B.y) / Math.max(L, 0.9);
  const ouverture = 0.6 + 2 * Math.min(1, Math.max(0, (plonge - 0.28) / 0.24));
  K.GLOB.uTrouP.value.set(abord || L < 0.9 ? 0 : 1, 1 - 0.3 / Math.max(L, 0.9), y + 0.1, ouverture);
}
let tempsHors = 0;
const dernierSur = { monde: null, x: 0, y: 0, z: 0 };
function changerDeMonde(cible) {
  // Les scènes du dehors se reposent d'un coup au retour, sans fondu en cours.
  scenes.oublier();
  scenes.lever();
  // Sous l'heure du soleil, on passe d'un monde à l'autre comme dans la vraie vie.
  {
    const j = Math.max(0, Math.min(1, (ciel.etat.hauteur ?? 0) * 3));
    oeil = cible ? 1 - 0.55 * j : 1 + 1.3 * j;
    // Sauf en cavalière : on regarde la ville de loin, on n'y entre pas. Le dehors qu'on voit autour de la pièce ne doit ni s'éteindre ni brûler.
    if (idCamera === "cavaliere") oeil = 1;
  }
  // Le seuil dans la ville : la vue cavalière y accroche la pièce (cavaliere.js).
  const yDehors = corps.y;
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
      // Dans la pièce, on avance dans le sens ln (une pièce ordinaire n'est pas tournée comme la ville), ou à défaut dans celui de la porte.
      const [lnx, lnz] = e.ln || [e.nx, e.nz];
      Object.assign(corps, { x: e.lx + lnx * 1.0, z: e.lz + lnz * 1.0, y: e.ly, yVu: e.ly, solVu: e.ly, solY: e.ly, vx: 0, vy: 0, vz: 0, ox: 0, oz: 0 });
    } else {
      const [x, z] = entreeDansLaPiece(P0);
      Object.assign(corps, { x, z, y: 0, yVu: 0, solVu: 0, solY: 0, vx: 0, vy: 0, vz: 0 });
    }
    vue.dehors = { lacet: vue.lacet, tangage: vue.tangage, distance: vue.distance };
    /* On regarde la pièce du côté d'où l'on regardait le bâtiment : chaque pièce est tournée dans la ville (tourDe), on ramène le regard du dehors dans
       son repère. Le plan de décor se pose sur le quart de tour le plus proche (cadres.js, viser) ; les autres caméras gardent le même regard. Et la touche
       qu'on tient encore mène toujours du même côté : à l'écran, on continue tout droit au lieu de tourner (ou de faire demi-tour, à la banque). */
    tourPiece = porteQuittee ? tourDe(porteQuittee) : 0;
    vue.lacet = vue.lacetVise = vue.dehors.lacet - tourPiece;
    if (vue.lacetC !== null && vue.lacetC !== undefined) vue.lacetC -= tourPiece;
    cadreur.viser(vue.lacet);
    vue.tangage = P0.camera?.tangage ?? 0.5;
    vue.distance = P0.camera?.distance ?? Math.max(13, Math.min(21, Math.max(piece.p.w, piece.p.d) * 1.35));
    perso.mettreDans(piece.scene);
    K.trierCouches(piece.scene);
    cadreur.oublier();
    nomPiece.textContent = PIECES[cible].nom;
    voirDehors(piece);
    /* En cavalière, la pièce se pose à la place du bâtiment, à l'échelle du dehors, et la caméra part de celle du dehors (poseCav). Le dehors
       autour d'elle : la dernière image de la rue (une seule caméra), ou une prise à la première image (après le noir). */
    if (idCamera === "cavaliere" && porteQuittee) cav.entrer(piece, porteQuittee, yDehors, vue.dehors, vue.lacet, { ...poseCav, photo: Boolean(passageCav) });
    lumieresDedans(piece);
  } else {
    // En cavalière, d'une seule caméra : elle part de celle de la pièce, ramenée dans la ville (cavaliere.js, quitter, puis dehors).
    const de = idCamera === "cavaliere" && passageCav ? cav.quitter() : null;
    const depuis = de ? camera.position.clone().applyMatrix4(cav.etat.M) : null;
    if (de) cav.fondu.etat.versIci.copy(cav.etat.M);
    const idQuittee = de ? Object.keys(PIECES).find((k) => PIECES[k] === dedansPiece?.p) : null;
    cav.sortir();
    const e = porteQuittee;
    const [x, z] = devantLaPorte(e);
    const y = solSous(solides, x, z, (e.yMin ?? 0) > 1 ? e.yMin + 2 : 2);
    Object.assign(corps, { x, z, y, yVu: y, solVu: y, solY: y, vx: 0, vy: 0, vz: 0, ox: 0, oz: 0 });
    if (vue.dehors) Object.assign(vue, vue.dehors, { lacetVise: vue.dehors.lacet });
    /* Le bâtiment qu'on quitte se referme : ouvert à la première image (comme on le voyait de dedans), il remonte du pied au faîte pendant que la
       caméra s'élargit. Ce qu'une autre vue avait laissé ouvert se referme aussi. On regarde du côté où l'on regardait dans la pièce. */
    for (const o of occultants) if (o.force) o.force.t = 0;
    if (de) {
      const L = de.L + tourPiece, quart = Math.PI / 2, Lq = Math.round(L / quart) * quart;
      vue.lacet = Math.abs(L - Lq) < 0.01 ? Lq : L;
      vue.lacetVise = Lq;
      const RC = REGLAGES_CAVALIERE, ouverts = batimentEtVoisins(idQuittee ? idsDe(PIECES[idQuittee], idQuittee) : null, de.centre, depuis);
      for (const o of occultants) {
        if (!ouverts.has(o) && !(o.garde && ouverts.has(o.lie))) continue;
        Object.assign(o, { opacite: 0, vise: 0, basVu: undefined, force: { t: RC.fondu.v * 0.6, baisse: 0.01, remonte: RC.fermer.v } });
      }
    }
    // La touche tenue en sortant mène dehors du même côté que dedans.
    if (vue.lacetC !== null && vue.lacetC !== undefined) vue.lacetC += tourPiece;
    tourPiece = 0;
    const quittee = dedansPiece;
    dedansPiece = null;
    perso.mettreDans(scene);
    voirDedans(quittee);
    rendu.oublierOmbres();
    nomPiece.textContent = "";
    majLampesDehors(true);
  }
  vue.x = corps.x;
  vue.y = corps.y;
  vue.z = corps.z;
}

/* Par les portes ouvertes (portails.js) : une prise de vue de l'autre côté, depuis le seuil, avec tout le dessin. En entrant, ce que la pièce voit du
   dehors par ses portes ; en sortant d'une salle, ce que la rue voit d'elle (les battants du saloon). Elle se fait dans le fondu au noir, en une
   dizaine d'images (le temps que l'image se reconstruise), le perso déjà passé de l'autre côté : il n'y figure pas. Ce qui s'efface d'ordinaire
   devant lui (un auvent, un mur de la pièce) est remis le temps de la prise, comme le trou autour de lui. */
// Un grand angle, le regard baissé : il faut voir le plancher juste derrière le seuil, qu'on aperçoit sous des battants.
const camPorte = new THREE.PerspectiveCamera(104, 16 / 9, 0.05, 3000);
function toutMontrer(liste) {
  const coupes = [], vus = [];
  for (const o of liste || []) {
    for (const m of o.matieres || []) { const c = m.userData.g?.coupe; if (c) { coupes.push([c, c.value]); c.value = 1e5; } }
    for (const l of [...(o.legers || []), ...(o.entiers || []).map((q) => q.m)]) { vus.push([l, l.visible]); l.visible = true; }
  }
  return () => { for (const [c, v] of coupes) c.value = v; for (const [l, v] of vus) l.visible = v; };
}
function prendreParLaPorte(sc, etat, q, pos, vise) {
  camPorte.clearViewOffset();
  camPorte.position.copy(pos);
  camPorte.lookAt(vise);
  camPorte.updateMatrixWorld();
  const garde = [K.GLOB.uTrouP.value.x, etat.expoAuto, etat.trouble, avantPlans.groupe.visible];
  K.GLOB.uTrouP.value.x = 0;
  etat.expoAuto = 1;
  etat.trouble = 0;
  avantPlans.groupe.visible = false;
  rendu.oublierOmbres();
  for (let i = 0; i < 10; i += 1) rendu.rendre(sc, camPorte, etat, q.cible);
  rendu.oublierOmbres();
  [K.GLOB.uTrouP.value.x, etat.expoAuto, etat.trouble, avantPlans.groupe.visible] = garde;
  q.U.uOk.value = 1;
}
function voirDehors(piece) {
  if (!piece.portails?.length || idQualite === "basse") return;
  const remettre = toutMontrer(occultants);
  for (const q of piece.portails) {
    const e = q.entree, n = [e.nx, e.nz];
    // Le sol juste devant la porte, dehors : le seuil de la pièce y correspond.
    const yW = solSous(solides, e.x - n[0] * 0.4, e.z - n[1] * 0.4, 6);
    // Un peu devant le seuil, à hauteur de hanche, le regard baissé, vers dehors.
    const pos = new THREE.Vector3(e.x - n[0] * 0.2, yW + 1.15, e.z - n[1] * 0.2);
    prendreParLaPorte(scene, ciel.etat, q, pos, new THREE.Vector3(e.x - n[0] * 10, yW + 1.15 - 4.5, e.z - n[1] * 10));
    q.U.uPV.value.multiplyMatrices(camPorte.projectionMatrix, camPorte.matrixWorldInverse).multiply(pieceVersVille(q.lx, 0, q.lz, q.ln, e.x, yW, e.z, n));
    // Dans la pièce : le sol du dehors au niveau du seuil, et le fond à neuf mètres de la porte.
    q.U.uSol.value = 0;
    q.U.uFond.value.set(-q.ln[0], 0, -q.ln[1], -(q.ln[0] * q.lx + q.ln[1] * q.lz) + 9);
  }
  remettre();
}
function voirDedans(piece) {
  const liste = piece ? MONDE.portails.filter((q) => PIECES[q.piece] === piece.p) : [];
  if (!liste.length || idQualite === "basse") return;
  const remettre = toutMontrer(piece.occultants);
  for (const q of liste) {
    // Dans la salle, juste passé la porte, à hauteur de hanche, le regard baissé, vers le fond.
    const pos = new THREE.Vector3(q.lx + q.ln[0] * 0.3, 1.15, q.lz + q.ln[1] * 0.3);
    prendreParLaPorte(piece.scene, etatDedans, q, pos, new THREE.Vector3(q.lx + q.ln[0] * 10, 1.15 - 4.5, q.lz + q.ln[1] * 10));
    q.U.uPV.value.multiplyMatrices(camPorte.projectionMatrix, camPorte.matrixWorldInverse).multiply(pieceVersVille(q.lx, 0, q.lz, q.ln, q.x, q.y, q.z, q.n).invert());
    // Dans la rue : le plancher de la salle au niveau du seuil, et le fond à sept mètres de la porte.
    q.U.uSol.value = q.y;
    q.U.uFond.value.set(q.n[0], 0, q.n[1], q.n[0] * q.x + q.n[1] * q.z + 7);
  }
  remettre();
}
/* Dedans, en cavalière : le dehors autour de la pièce (cavaliere.js). La caméra posée dans la pièce, ramenée dans la ville, prend la ville avec tout
   le dessin, en une dizaine d'images, comme par les portes. Le bâtiment où l'on est se coupe à son pied (on garde sa base, la pièce y apparaît), ses
   auvents jusqu'aux poteaux ; ce qui était déjà coupé devant le perso le reste. Les lampes de la ville le temps de la prise, puis celles de la pièce. */
const camVille = new THREE.PerspectiveCamera();
function prendreFondCavalier() {
  const q = cav.camDehors(camera, camVille, renderer.domElement.width, renderer.domElement.height);
  if (!q) return;
  const coupes = [], vus = [], batiment = new Set();
  const couper = (o, y) => {
    for (const m of o.matieres || []) { const c = m.userData.g?.coupe; if (c) { coupes.push([c, c.value]); c.value = Math.min(c.value, y); } }
    (o.legers || []).forEach((l, i) => { vus.push([l, l.visible]); if ((o.legersY?.[i] ?? -1e5) > y) l.visible = false; });
    for (const e of o.entiers || []) { vus.push([e.m, e.m.visible]); if (e.y > y) e.m.visible = false; }
  };
  // Au pied du bâtiment, même quand on entre par l'étage (le balcon du saloon) : sinon son rez-de-chaussée et son porche restaient debout sous la pièce.
  const pied = Math.min(q.centre.y, solSous(solides, q.centre.x, q.centre.z, 1.2)) + 0.72;
  /* Le bâtiment (tous ceux de la pièce : le dispensaire et son annexe), et les maisons entre l'objectif et lui, tout près : la prise les voyait
     debout, posées sur le sol autour de la pièce. Elles se coupent aussi à leur pied, avec leurs auvents. */
  const idPiece = dedansPiece ? Object.keys(PIECES).find((k) => PIECES[k] === dedansPiece.p) : null;
  for (const o of batimentEtVoisins(idPiece ? idsDe(PIECES[idPiece], idPiece) : null, q.centre, camVille.position)) { batiment.add(o); couper(o, pied); }
  for (const o of occultants) if (o.garde && batiment.has(o.lie)) couper(o, o.h - 1.3);
  const e = ciel.etat, garde = [K.GLOB.uTrouP.value.x, e.expoAuto, e.trouble, avantPlans.groupe.visible, e.centre];
  K.GLOB.uTrouP.value.x = 0;
  e.expoAuto = 1;
  e.trouble = 0;
  e.centre = q.centre;
  avantPlans.groupe.visible = false;
  rendu.lumieres(listeFixe);
  rendu.oublierOmbres();
  for (let i = 0; i < 10; i += 1) rendu.rendre(scene, camVille, e, q.cible);
  rendu.oublierOmbres();
  [K.GLOB.uTrouP.value.x, e.expoAuto, e.trouble, avantPlans.groupe.visible, e.centre] = garde;
  for (const [c, v] of coupes.reverse()) c.value = v;
  for (const [l, v] of vus.reverse()) l.visible = v;
  cav.priseFaite(camVille);
  if (dedansPiece) lumieresDedans(dedansPiece);
}

/* Les reflets des vitres : une prise de vue de la ville tout autour, depuis le carrefour, refaite quand l'heure a changé. Ce n'est pas exact, mais une vitre ondulée de 1880 ne l'est pas non plus. */
const cibleReflets = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
const prise = new THREE.CubeCamera(1, 3000, cibleReflets);
prise.children.forEach((c) => c.layers.enable(2));
prise.position.set(-20, 2.2, 3);
scene.add(prise);
let heureReflets = -100, faceReflet = 6, prete = false, meteoReflets = 0;
const domeCiel = () => scene.getObjectByName("ciel");
function majReflets(h) {
  if (idQualite === "basse" || dedansPiece) return;
  if (faceReflet >= 6) {
    // L'heure a tourné, ou le temps (un ciel qui se couvre, la poussière) : les vitres doivent le voir aussi.
    const m = ciel.meteo.etat.p, temps = m.gris + m.pous + m.couv * 0.5 + m.orage;
    if (Math.abs(h - heureReflets) < 0.4 && Math.abs(temps - meteoReflets) < 0.15) return;
    heureReflets = h;
    meteoReflets = temps;
    faceReflet = 0;
  }
  // Une face par image, pour ne jamais faire hoqueter le jeu, la première fois aussi : les reflets ne s'allument qu'une fois les six faces faites.
  const dome = domeCiel();
  const gardeDome = dome ? dome.position.clone() : null;
  if (dome) dome.position.copy(prise.position);
  K.GLOB.uCapture.value = 1;
  K.GLOB.uCapSoleil.value.copy(ciel.etat.soleilL);
  K.GLOB.uCapCiel.value.copy(ciel.etat.ambCiel);
  renderer.autoClear = true;
  prise.updateMatrixWorld(true);
  renderer.setRenderTarget(cibleReflets, faceReflet);
  renderer.render(scene, prise.children[faceReflet]);
  renderer.setRenderTarget(null);
  faceReflet += 1;
  if (!prete && faceReflet >= 6) {
    prete = true;
    K.GLOB.tEnv.value = cibleReflets.texture;
    K.GLOB.uEnvOk.value = 1;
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
/* Le tunnel de l'éperon, vu de la voiture : le jour n'y entre pas (le ciel n'éclaire plus, le soleil non plus), seules brillent les lanternes
   de ses cadres (decor.js). e.tunnel : 0 dehors, 1 au fond ; il grandit sur les douze premiers mètres et retombe sur les quinze derniers. */
const doux01 = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
function lumiereDuTunnel(e) {
  const tun = leDecor.tunnel?.userData;
  e.tunnel = 0;
  if (!tun || !abord) return;
  const dc = vie.train.d + abord.w.d;
  const k = doux01((dc - tun.dA - 2) / 12) * (1 - doux01((dc - tun.dB + 15) / 16));
  e.tunnel = k;
  if (k <= 0) return;
  const f = 1 - 0.95 * k;
  e.ambCiel.multiplyScalar(f);
  e.ambSol.multiplyScalar(f);
  e.rebond.multiplyScalar(f);
  e.soleilL.multiplyScalar(1 - k);
}
function lampesDuTunnel(e) {
  const tun = leDecor.tunnel?.userData;
  if (!tun || !(e.tunnel > 0.01)) return [];
  const c = camera.position;
  return tun.lanternes.filter((l) => (l.x - c.x) ** 2 + (l.z - c.z) ** 2 < 1600).map((l) => ({ x: l.x, y: l.y, z: l.z, r: 8, c: [1, 0.64, 0.32], i: 6.5, phase: l.d }));
}
/* L'encre du train fantôme (rendu.lavis) : à l'arrivée du Kafmonde, la voiture n'est d'abord qu'un dessin pâle, comme le train fantôme du
   quai. Chaque lanterne qu'on longe y laisse un peu de couleur ; au sortir du tunnel, le jour la lave pour de bon, en partant de la bouche.
   Au retour, c'est l'inverse : la couleur se retire vers le milieu, il ne reste que l'encre, puis le noir. */
const encre = { k: 0, vise: 0, lave: -1, r: 0, cx: 1.05, cy: 0.55, retour: -1 };
const BOUCHE = new THREE.Vector3();
function encreDuTunnel(w, t) {
  const tun = leDecor.tunnel?.userData;
  if (!tun || (encre.k <= 0.001 && encre.lave < 0)) return;
  const dCam = t.d + w.d - 4.1;
  const gauche = tun.lanternes.filter((l) => l.cote === 1);
  const passees = gauche.filter((l) => l.d < dCam + 1.5).length;
  encre.vise = Math.min(encre.vise, 1 - (0.45 * passees) / Math.max(1, gauche.length));
  if (encre.lave < 0 && dCam > tun.dB - 3) {
    encre.lave = 0;
    // Le lavis part de la bouche, devant nous : là où elle tombe à l'écran, ramenée au bord.
    const { p } = surVoie(tun.dB);
    BOUCHE.set(p.x, p.y + 3, p.z).project(camera);
    const devant = BOUCHE.z < 1;
    encre.cx = devant ? Math.max(-0.15, Math.min(1.15, BOUCHE.x * 0.5 + 0.5)) : 1.1;
    encre.cy = devant ? Math.max(0.2, Math.min(0.8, BOUCHE.y * 0.5 + 0.5)) : 0.55;
  }
}
function majEncre(dt) {
  if (encre.retour >= 0) {
    encre.retour += dt;
    encre.k = doux01(encre.retour / 1.4);
    encre.r = Math.max(0, 2.4 - encre.retour * 1.5);
    encre.cx = 0.5;
    encre.cy = 0.5;
    rendu.lavis(encre.k, encre.cx, encre.cy, encre.r, 0);
    return;
  }
  if (encre.lave >= 0) {
    encre.lave += dt;
    encre.r = encre.lave * 1.6;
    if (encre.r > 2.8) Object.assign(encre, { k: 0, vise: 0, lave: -1, r: 0 });
  } else encre.k += (encre.vise - encre.k) * Math.min(1, dt * 2.2);
  rendu.lavis(encre.k, encre.cx, encre.cy, encre.lave >= 0 ? encre.r : 0);
}
function majLampesMobiles() {
  const e = ciel.etat;
  const tunnel = lampesDuTunnel(e);
  if (e.lampes < 0.02 && !tunnel.length) return;
  // Dans le tunnel, la voiture allume ses lampes, même en plein jour.
  const nuit = e.lampes >= 0.02;
  // (La nuit aussi, elles restent basses tant que la voiture n'est qu'un dessin : l'encre doit se voir.)
  const eV = nuit && encre.k > 0.01 && e.tunnel > 0 ? { lampes: e.lampes * (1 - 0.8 * encre.k * e.tunnel) } : e;
  const liste = nuit ? [...listeFixe, ...vie.lampesMobiles(eV), ...vie.gens.lampes(e), ...tunnel] : [...vie.lampesMobiles({ lampes: 0.2 * e.tunnel }), ...tunnel];
  const d2 = (l) => (l.x - corps.x) ** 2 + (l.z - corps.z) ** 2;
  rendu.lumieres(liste.filter((l) => d2(l) < 90000));
  // Les dessins prennent la lumière de tous côtés : le phare, qui n'éclaire que devant lui, les aurait allumés jusque derrière la machine.
  LUMIERE_2D.lampes = liste.filter((l) => d2(l) < 2500 && l.i > 0.01 && !l.cone);
}
function lumieresDedans(piece) {
  // Le jour entre par les fenêtres selon l'heure ; le soir, ce sont les lampes.
  const e = ciel.etat;
  // Par temps couvert ou sous l'averse, les fenêtres laissent entrer moins de jour (e.clarte, ciel.js).
  const jour = Math.max(0, Math.min(1, e.hauteur * 5)) * (e.clarte ?? 1);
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
function changerDeCote() {
  const ud = abord.w.g.userData;
  ud.couper(0);
  abord.cote = -abord.cote;
  ud.couper(abord.cote);
}
/* S'asseoir dans le train, comme au saloon : F près d'une banquette libre. Tout se passe en coordonnées de voiture, le train emmène
   le perso assis. La place est toujours du côté qu'on voit : si elle est du côté de la caméra (le flanc ouvert, ses banquettes effacées),
   la caméra passe de l'autre côté du train. Une flèche relève le perso, dans l'allée. */
function siegeABord() {
  if (!abord || abord.assis || abord.voyage) return null;
  const c = abord.c;
  let mieux = null, md = 0.5;
  for (const p of vie.PLACES) {
    if (p.pris || Math.abs(p.z - c.z) > 0.95) continue;
    // À égalité, la banquette d'en face plutôt que celle du côté de la caméra : on ne fait pas tourner la vue pour rien.
    const d = Math.abs(p.x - 0.1 - c.x) + (p.s === abord.cote ? 0.12 : 0);
    if (d < md) { md = d; mieux = p; }
  }
  return mieux;
}
function asseoirABord(p) {
  if (p.s === abord.cote) changerDeCote();
  abord.assis = { p, t: 0, de: { x: abord.c.x, z: abord.c.z } };
}
const vRegard = new THREE.Vector3();
function assisABord(dt) {
  const a = abord.assis, c = abord.c, p = a.p;
  a.t = Math.min(1, a.t + dt / 0.28);
  const k = a.t * a.t * (3 - 2 * a.t);
  c.x = a.de.x + (p.x - a.de.x) * k;
  c.z = a.de.z + (p.zDessin - a.de.z) * k;
  c.yVu = c.y + (p.y - c.y) * k;
  c.vx = c.vz = 0;
  const moi = perso.person.body;
  moi.sit = a.t >= 1;
  // Il regarde vers l'avant de la voiture, à gauche ou à droite de l'écran.
  camera.getWorldDirection(vRegard);
  const fx = Math.cos(abord.w.yaw), fz = -Math.sin(abord.w.yaw), l = fx * -vRegard.z + fz * vRegard.x;
  if (Math.abs(l) > 0.05) moi.d = l > 0 ? 1 : -1;
  if (a.t >= 1 && ["arrowleft", "arrowright", "arrowup", "arrowdown"].some((t) => touches.has(t))) seLeverABord();
}
function seLeverABord() {
  const p = abord.assis.p, c = abord.c;
  abord.assis = null;
  perso.person.body.sit = false;
  c.x = p.x;
  c.z = 0;
  c.yVu = c.y;
}
function descendre() {
  if (abord.assis) seLeverABord();
  const { w, c } = abord;
  const lv = vie.VOITURE.LV;
  // Par le marchepied le plus proche, du côté du quai.
  const ex = c.x >= 0 ? 1 : -1;
  const t = vie.train;
  const gare = t.arrets[t.cible];
  let meilleur = 1;
  if (gare) {
    const [ax, , az] = versMondeVoiture(w, ex * (lv / 2 + 0.43), 0, 4), [bx, , bz] = versMondeVoiture(w, ex * (lv / 2 + 0.43), 0, -4);
    const ya = solSous(solides, ax, az, w.g.position.y + 3), yb = solSous(solides, bx, bz, w.g.position.y + 3);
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
/* L'arrivée en train se finit seule. Le train s'arrête ; on reste un instant sur le quai, avec la caméra posée là pour l'entrée en gare ;
   puis John sort par la plateforme au bout de sa voiture, descend le marchepied du côté du quai et s'en écarte d'un pas, comme les voyageurs
   (gens.js : au pied du marchepied, puis sur le quai). Tout se fait dans le repère de la voiture ; la caméra, elle, ne bouge pas, elle le suit
   des yeux. Une fois à terre, la main lui revient, et la caméra glisse de son plan fixe jusqu'à la sienne (fondreCamera) : pas de coupe. */
const DESCENTE_ATTENTE = 1.6, DESCENTE_PAS = 2.2, DESCENTE_MARCHE = 1.1, FONDU = 2.4;
function cheminDeDescente() {
  const { w, c } = abord;
  const lv = vie.VOITURE.LV, zv = vie.VOITURE.ZV, yp = w.g.userData.YP + 0.03;
  // Par la plateforme la plus proche, du côté où le sol est le plus haut : le quai.
  const ex = c.x >= 0 ? 1 : -1, xP = ex * (lv / 2 + 0.43);
  const [ax, , az] = versMondeVoiture(w, xP, 0, 4), [bx, , bz] = versMondeVoiture(w, xP, 0, -4);
  const s = solSous(solides, ax, az, w.g.position.y + 3) >= solSous(solides, bx, bz, w.g.position.y + 3) ? 1 : -1;
  const [qx, , qz] = versMondeVoiture(w, xP, 0, s * 2.9);
  const yQ = solSous(solides, qx, qz, w.g.position.y + 1.6) - w.g.position.y;
  return [
    { x: c.x, y: yp, z: c.z },
    { x: xP, y: yp, z: 0 },
    { x: xP, y: yp, z: s * (zv + 0.3) },
    { x: xP, y: yQ, z: s * 2.05, v: DESCENTE_MARCHE },
    { x: xP, y: yQ, z: s * 2.9 },
  ];
}
function descendreSeul(dt) {
  const d = abord.voyage.descente, c = abord.c;
  d.t += dt;
  c.temps = (c.temps ?? 0) + dt;
  c.vx = c.vz = 0;
  if (d.t < DESCENTE_ATTENTE) return;
  d.chemin ??= cheminDeDescente();
  const ch = d.chemin;
  // Sur la plateforme, on laisse descendre d'abord le voyageur qui est déjà sur le marchepied ou à son pied (gens.js) : on ne lui marche pas dessus.
  const cede = () => {
    if (d.i !== 1 || d.u > 0 || (d.cede = (d.cede ?? 0) + dt) > 5) return false;
    const [px, , pz] = versMondeVoiture(abord.w, ch[3].x, 0, ch[3].z), [qx, , qz] = versMondeVoiture(abord.w, ch[4].x, 0, ch[4].z);
    return vie.gens.liste.some((g) => !g.cache && (Math.hypot(g.x - px, g.z - pz) < 1.6 || Math.hypot(g.x - qx, g.z - qz) < 1.6));
  };
  // On avance le long du chemin, segment après segment ; la marche du marchepied est plus lente.
  let reste = dt;
  const x0 = c.x, z0 = c.z;
  while (reste > 0 && d.i < ch.length - 1) {
    if (cede()) break;
    const a = ch[d.i], b = ch[d.i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1e-3;
    const v = b.v ?? DESCENTE_PAS;
    const u = Math.min(1, d.u + (reste * v) / l);
    // Ce segment fini, il reste un peu de temps pour le suivant ; sinon, l'image est finie (pas de reste d'arrondi qui tourne en rond).
    reste = u >= 1 ? reste - ((1 - d.u) * l) / v : 0;
    d.u = u;
    c.x = a.x + (b.x - a.x) * u;
    c.z = a.z + (b.z - a.z) * u;
    c.y = c.yVu = a.y + (b.y - a.y) * (b.v ? u * u * (3 - 2 * u) : u);
    if (u >= 1) { d.i += 1; d.u = 0; }
  }
  if (dt > 0) { c.vx = (c.x - x0) / dt; c.vz = (c.z - z0) / dt; }
  if (d.i >= ch.length - 1) finirLaDescente();
}
let fondu = null;
function finirLaDescente() {
  const { w, c } = abord;
  // La caméra telle qu'on l'a vue : le fondu part d'ici.
  fondu = { t: 0, p: camera.position.clone(), q: camera.quaternion.clone(), fov: camera.fov, fovVrai: null };
  const [x, , z] = versMondeVoiture(w, c.x, c.y, c.z);
  w.g.userData.couper(0);
  abord = null;
  corps.abord = null;
  const y = solSous(solides, x, z, corps.y + 1);
  Object.assign(corps, { x, z, y, vx: 0, vy: 0, vz: 0, yVu: y, solVu: y, solY: y, sol: true });
  const a = cameraAvantTrain ?? { id: idCamera, tangage: vue.tangage, distance: vue.distance };
  choisirCamera(a.id);
  vue.tangage = a.tangage;
  vue.distance = a.distance;
  // La caméra de jeu regarde dans le même sens que le plan du quai : le fondu avance vers John au lieu de tourner autour de lui.
  const C = CAMERAS[idCamera];
  let l = Math.atan2(x - fondu.p.x, -(z - fondu.p.z));
  if (C.pasLacet) l = (C.lacetFixe ?? 0) + Math.round((l - (C.lacetFixe ?? 0)) / C.pasLacet) * C.pasLacet;
  vue.lacet = vue.lacetVise = l;
  vue.lacetC = null;
  cameraAvantTrain = null;
  vue.x = x; vue.y = y; vue.z = z;
}
// Du plan fixe à la caméra de jeu : chaque image, la caméra de jeu se place, et l'on s'en rapproche peu à peu depuis le plan de départ.
const QFONDU = new THREE.Quaternion();
function fondreCamera(dt) {
  if (!fondu) return;
  if (abord || dedansPiece || passage > 0) { fondu = null; return; }
  fondu.t += dt;
  // La focale que veut la caméra de jeu (tic la lui a rendue avant qu'elle se place : elle cadre avec).
  fondu.fovVrai = camera.fov;
  const u = Math.min(1, fondu.t / FONDU);
  if (u >= 1) {
    camera.fov = fondu.fovVrai;
    camera.updateProjectionMatrix();
    fondu = null;
    return;
  }
  const k = u * u * u * (u * (u * 6 - 15) + 10);
  camera.position.lerpVectors(fondu.p, camera.position, k);
  QFONDU.copy(camera.quaternion);
  camera.quaternion.copy(fondu.q).slerp(QFONDU, k);
  camera.fov = fondu.fov + (fondu.fovVrai - fondu.fov) * k;
  if (camera.view?.enabled) camera.view.offsetY *= k;
  if (camera.userData.horizon) camera.userData.horizon *= k;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
function action() {
  if (abord) {
    if (abord.voyage?.descente) return;
    if (abord.assis) return;
    const p = siegeABord();
    if (p) { asseoirABord(p); return; }
    if (vie.train.etat === "arret") descendre();
    else dire("Le train roule", "On descend à la prochaine gare.");
    return;
  }
  if (monture.cheval || monture.derriere) { monture.descendre(); return; }
  if (envies.action()) return;
  if (dedansPiece) return;
  { const c = chevalVise(); if (c?.derriere) { monture.monterDerriere(c.cheval); return; } if (c) { monture.monter(c.cheval); return; } }
  const p = porteProche();
  if (p && vie.train.etat === "arret") monter(p);
}
// Le cheval que F monterait : le plus proche, libre (on le mène) ou mené par un autre (on monte derrière lui).
function chevalVise() {
  const libre = monture.proche(), autre = monture.procheDerriere();
  const d = (h) => (h ? Math.hypot(h.x - corps.x, h.z - corps.z) : Infinity);
  if (!libre && !autre) return null;
  return d(autre?.cheval) < d(libre) ? { cheval: autre.cheval, nom: autre.nom, derriere: true } : { cheval: libre };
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
  // Assis, le perso est sur la banquette ; son ombre reste au plancher.
  corps.solVu = abord.assis ? y : yv;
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
  if (abord.voyage?.descente) { descendreSeul(dt); return; }
  if (abord.assis) { assisABord(dt); return; }
  const { w, c } = abord;
  const e = envie(dt);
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
    if (abord.voyage?.descente) { inviter(""); return; }
    // Venu du Kafmonde, le train qui repart d'Armadillo y ramène.
    // Assis, ou devant une banquette libre : F assoit, une flèche relève ; on descend par les portes, au bout de la voiture.
    const siege = abord.assis ? "Une flèche pour te lever" : siegeABord() ? "F pour t'asseoir" : "";
    // Le trajet du Kafmonde (l'arrivée comme le retour) ne dit pas le prochain arrêt : seulement ce qui se joue à bord.
    if (duKafmonde && (kafmonde.retour || t.etat !== "arret")) inviter(siege);
    else if (t.etat === "arret") inviter(siege ? `${t.gare} — ${siege} · aux portes, F pour descendre` : `${t.gare} — F pour descendre · ← → pour marcher${duKafmonde && t.cible === 0 ? " · rester à bord : retour au Kafmonde" : ""}`);
    else inviter(siege ? `${siege} · ${t.arrets[t.cible] ? `prochain arrêt : ${t.arrets[t.cible].nom}` : "en route"}` : t.arrets[t.cible] ? `Prochain arrêt : ${t.arrets[t.cible].nom}` : "En route");
    return;
  }
  if (monture.cheval) { inviter("F pour descendre de cheval · Maj pour galoper"); return; }
  if (monture.derriere) { inviter("F pour descendre de cheval"); return; }
  { const t = envies.invite(); if (t !== null) { inviter(t); return; } }
  if (dedansPiece) { inviter(""); return; }
  { const c = chevalVise(); if (c) { inviter(!c.derriere ? "F pour monter à cheval" : c.nom ? `F pour monter derrière ${c.nom}` : "F pour monter derrière lui"); return; } }
  const p = t.present ? porteProche() : null;
  if (p && t.etat === "arret") { inviter(duKafmonde ? "F pour monter à bord · le train ramène au Kafmonde" : "F pour monter à bord"); return; }
  if (corps.echelle) { inviter("↑ ↓ pour grimper · Espace pour sauter"); return; }
  for (const e of P.ECHELLES) if ((corps.x - e.x) ** 2 + (corps.z - e.z) ** 2 < 2.2 && corps.y < e.y1 - 0.5) { inviter("Pousse vers l'échelle pour grimper"); return; }
  inviter("");
}
/* Le Kafmonde. Cette page peut s'ouvrir dans le Kafmonde 2D, dans un cadre par-dessus sa page : c'est le train fantôme de la gare
   d'Armadillo (maps/armagare.js). Elle se fait alors en cachette, derrière un voile noir, le train déjà posé dans le tunnel ; quand
   tout est prêt et dessiné, elle le dit (armadillo3d:pret), le Kafmonde la montre, et le train ne part qu'à son signal
   (armadillo3d:partir) : on sort du noir avec lui. Pour rentrer : rester à bord quand il quitte Armadillo, ou y remonter. Un peu
   après la gare, le noir revient et l'on rend la main (armadillo3d:retour) ; le Kafmonde nous redépose sur son quai. Ouverte
   seule (un lien, Win+R), la page ne voit rien de tout ça. */
const kafmonde = { parti: false, retour: false };
const versKafmonde = (type, d = {}) => { try { window.parent.postMessage({ type: `armadillo3d:${type}`, ...d }, location.origin); } catch {} };
/* Les autres voyageurs, par la connexion déjà ouverte de la gare 2D (le serveur relaie, rien de plus) : le réseau est dans reseau.js. On
   envoie notre état (armadillo3d:position, au rythme de RESEAU.envoiMs en marchant) ; on reçoit le leur (armadillo3d:autre, avec l'heure du
   serveur), qu'on montre un peu dans le passé, entre deux instantanés. */
const voyageurs3d = new Map();
const horloge3d = creerHorloge(), emetteur3d = creerEmetteur();
const reseau3d = { lieu: "dehors", adieu: false };
const monEtat3d = () => {
  const b = perso.person.body;
  const f = (corps.sol ? DRAPEAUX.sol : 0) | (corps.echelle ? DRAPEAUX.echelle : 0) | (b.sit ? DRAPEAUX.assis : 0) | (b.dance ? DRAPEAUX.danse : 0) | (monture.cheval || monture.derriere ? DRAPEAUX.cheval : 0) | (monture.derriere ? DRAPEAUX.derriere : 0);
  return { x: corps.x, y: corps.y, z: corps.z, vx: corps.vx, vy: corps.vy, vz: corps.vz, l: reseau3d.lieu, f, c: monture.indice };
};
const envoyer3d = (p) => { if (p) versKafmonde("position", { etat: p }); };
addEventListener("message", (e) => {
  if (!duKafmonde || e.origin !== location.origin || e.source !== window.parent || e.data?.type !== "armadillo3d:autre") return;
  const { id, look, nom, at } = e.data, p = lirePaquet(e.data.etat);
  if (typeof id !== "string" || !id || id.length > 64 || !p || !Number.isFinite(at) || at <= 0) return;
  const now = performance.now();
  horloge3d.noter(now, at);
  let v = voyageurs3d.get(id);
  // Son dernier mot : il quitte Armadillo, on le retire tout de suite.
  if (p.parti) { if (v) { laisserSonCheval(v); v.dessin.detruire(); voyageurs3d.delete(id); } return; }
  if (!v) {
    if (voyageurs3d.size >= RESEAU.joueursMax) return;
    // creerJoueur le pose dehors (scene) : on le note, pour l'en retirer s'il est ailleurs.
    v = { dessin: creerJoueur(scene, { id, look }), corps: creerCorps(p.x, p.z), piste: creerPiste(), scene, nom: "" };
    voyageurs3d.set(id, v);
  }
  if (look && [look.c, look.e, look.h].every(Number.isInteger)) v.dessin.person.look = look;
  if (typeof nom === "string" && nom.length <= 40 && nom !== v.nom) { v.nom = nom; v.dessin.nommer?.(nom); }
  // Un nouveau venu (ou revenu) ne nous voit pas encore : on se montre sans attendre le battement.
  if (v.piste.ajouter(p, at, now, horloge3d) === "reprise" || !v.vu) { v.vu = true; emetteur3d.repondre(now); }
  v.recu = now;
});
// Page cachée, plus d'images : seul ce battement nous garde présents chez les autres.
if (duKafmonde) setInterval(() => {
  if (document.hidden && kafmonde.parti && !kafmonde.retour) envoyer3d(emetteur3d.etat(monEtat3d(), performance.now(), true));
}, RESEAU.battementMs);
// Un cavalier qui descend (ou s'en va) : son cheval reste où il l'a laissé, à l'arrêt.
function laisserSonCheval(v) {
  if (v.derriere) { if (v.derriere.passager === v) v.derriere.passager = null; v.derriere = null; }
  if (!v.cheval) return;
  if (v.cheval.parQui === v) { v.cheval.parQui = null; v.cheval.vitesse = 0; }
  v.cheval = null;
}
function majVoyageurs3d(dt, now, monde, sol, ciel) {
  if (!duKafmonde || !kafmonde.parti) return;
  const lieu = monde ? Object.keys(PIECES).find((k) => PIECES[k] === monde.p) || "" : "dehors";
  reseau3d.lieu = abord ? "train" : lieu;
  // On repart (le train, le logo) : un dernier mot, pour que les autres nous retirent aussitôt plutôt qu'au bout de RESEAU.absentMs.
  if (kafmonde.retour) { if (!reseau3d.adieu) { reseau3d.adieu = true; envoyer3d(emetteur3d.parti(now)); } }
  else envoyer3d(emetteur3d.etat(monEtat3d(), now));
  for (const [id, v] of voyageurs3d) {
    if (now - v.recu > RESEAU.absentMs) { laisserSonCheval(v); v.dessin.detruire(); voyageurs3d.delete(id); continue; }
    const r = v.piste.lire(now, horloge3d);
    const s = monde ? monde.scene : scene;
    if (!r || r.l !== lieu || abord) { if (v.scene) v.dessin.retirer(); v.scene = null; laisserSonCheval(v); continue; }
    if (v.scene !== s) { v.dessin.mettreDans(s); v.scene = s; }
    // Le corps suit ce que dit la piste ; la vitesse est celle du mouvement montré, l'animation de marche colle.
    const b = v.corps, etaitAuSol = b.sol, vyAvant = b.vy;
    b.x = r.x; b.y = r.y; b.z = r.z; b.vx = r.vx; b.vy = r.vy; b.vz = r.vz;
    b.sol = Boolean(r.f & DRAPEAUX.sol); b.echelle = r.f & DRAPEAUX.echelle ? true : null; b.temps += dt;
    // Le saut et l'atterrissage, comme physique.js les note pour le nôtre (perso.js en fait la pose).
    if (!r.saute && etaitAuSol && !b.sol && !b.echelle && b.vy > 0.5) b.saute = b.temps;
    if (!r.saute && !etaitAuSol && b.sol && vyAvant < -2) { b.atterri = b.temps; b.chute = -vyAvant; }
    v.dessin.person.body.sit = Boolean(r.f & DRAPEAUX.assis);
    v.dessin.person.body.dance = Boolean(r.f & DRAPEAUX.danse);
    // En selle : le même cheval, de la même barre, part sous lui ; le dessin est assis dessus.
    const h = r.f & DRAPEAUX.cheval && !monde ? vie.attaches[r.c] : null;
    const aDeux = Boolean(h && r.f & DRAPEAUX.derriere);
    // À deux, derrière un cavalier : posé sur la croupe du cheval tel qu'on le voit ici (son cavalier et lui ne glissent pas l'un sur l'autre).
    if (aDeux) [b.x, b.z] = placeDerriere(h);
    b.solVu = solSous(monde ? monde.solides : solides, b.x, b.z, b.y + 0.01);
    if (aDeux ? h !== v.derriere || v.cheval : h !== v.cheval || v.derriere) laisserSonCheval(v);
    if (aDeux) {
      v.derriere = h;
      if (!h.passager) h.passager = v;
      b.yVu = hauteurSelle(h, b.solVu) + 0.04;
      v.dessin.person.body.sit = true;
    } else if (h && (!h.parQui || h.parQui === v)) {
      v.cheval = h;
      h.parQui = v;
      porter(h, b, dt);
      b.yVu = hauteurSelle(h, b.solVu);
      v.dessin.person.body.sit = true;
    } else b.yVu = undefined;
    v.dessin.majour(b, b.solVu, camera, dt, now, ciel?.teinte ?? 1, ciel);
  }
}
if (duKafmonde) voile.style.background = "#040309";
/* La reprise : tant qu'on est ici, on note où (dehors, les pieds sur quelque chose) ; déconnecté ou rechargé, le Kafmonde nous y renvoie
   (maps/armagare.js) et l'on y reprend. Le train du retour (ou le logo) l'oublie, là-bas. */
const REPRISE = "armadillo3d-reprise";
if (duKafmonde) setInterval(() => {
  if (!kafmonde.parti || kafmonde.retour || abord || dedansPiece || !corps.sol) return;
  try { localStorage.setItem(REPRISE, JSON.stringify({ x: Math.round(corps.x * 100) / 100, z: Math.round(corps.z * 100) / 100, at: Date.now() })); } catch {}
}, 2000);
function placerReprise() {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(REPRISE) || "null"); } catch {}
  const L = P.LIMITES;
  const ok = v && Number.isFinite(v.x) && Number.isFinite(v.z) && (!L || (v.x > L.minX && v.x < L.maxX && v.z > L.minZ && v.z < L.maxZ));
  // Sans position gardée : sur le quai de la gare, devant le perron.
  const [x, z] = ok ? [v.x, v.z] : P.versMonde(70, 300);
  corps.x = vue.x = x;
  corps.z = vue.z = z;
  corps.y = solSous(solides, x, z, 50);
  corps.vx = corps.vz = corps.vy = 0;
}
function attendreLeKafmonde() {
  addEventListener("message", (e) => {
    if (e.source !== window.parent || e.origin !== location.origin || e.data?.type !== "armadillo3d:partir" || kafmonde.parti) return;
    kafmonde.parti = true;
    leverLeVoile();
  });
  // Tout est fabriqué, posé et déjà dessiné une fois (preparerLArrivee) : quelques images, et l'on se dit prête.
  let n = 0;
  const pret = () => { if ((n += 1) < 3) requestAnimationFrame(pret); else { finirTravail(); versKafmonde("pret"); } };
  requestAnimationFrame(pret);
}
function suivreKafmonde() {
  if (!duKafmonde || !kafmonde.parti || kafmonde.retour || !abord) return;
  const t = vie.train, armadillo = t.arrets[0];
  if (t.etat !== "roule" || t.cible < 1 || t.d < armadillo.d + 140) return;
  kafmonde.retour = true;
  // À l'envers de l'arrivée : la couleur se retire, l'encre reste, puis le noir ; le Kafmonde reprend la main dans son tunnel.
  encre.retour = 0;
  setTimeout(() => { voile.classList.add("moyen"); voile.classList.add("noir"); }, 1900);
  setTimeout(() => versKafmonde("retour"), 3300);
}
/* Dans le Kafmonde, la page est un lieu sous son interface (l'en-tête, le tchat, les panneaux, maps/armagare.js), à la place de sa toile.
   Ses raccourcis à lui (Entrée parler, M le plan, 0 à 9 la danse et les smileys, Échap fermer) lui reviennent ; le menu du bar (envies.js),
   ouvert, garde les siens (il passe avant). On lui dit où l'on est (le nom du lieu dans son en-tête) et qu'on joue (pas de dodo, l'XP
   compte) ; son logo nous fait rentrer comme le train ; et ce que fait son perso, le nôtre le fait ici : ce qu'on dit au tchat (une
   bulle), les smileys, les gestes, la danse. Bouger y met fin, comme au Kafmonde. */
const moiKaf = { bulle: null, fin: 0, raf: 0, actifA: 0, lieu: "" };
const vMoi = new THREE.Vector3();
const SIENNES = (e) => e.key === "Enter" || e.key === "Escape" || /^[0-9]$/.test(e.key) || e.key === "m" || e.key === "M";
function direMoi(texte, ms) {
  moiKaf.bulle?.remove();
  const el = (moiKaf.bulle = document.createElement("div"));
  el.className = "bulle-envie bulle-moi";
  el.textContent = texte;
  el.style.opacity = "0";
  document.body.append(el);
  moiKaf.fin = performance.now() + Math.max(2500, Math.min(12000, ms || 4000));
  cancelAnimationFrame(moiKaf.raf);
  const suivre = () => {
    const now = performance.now();
    if (now > moiKaf.fin || moiKaf.bulle !== el) { el.remove(); if (moiKaf.bulle === el) moiKaf.bulle = null; return; }
    // Au-dessus de la tête du dessin, grandi comme lui (perso.js, grandir) dans les vues aux verticales droites.
    const y = corps.yVu ?? corps.y, b = camera.userData.bascule || 0, C = camera.position;
    const phi = Math.atan2(C.y - y - 0.65, Math.hypot(C.x - corps.x, C.z - corps.z));
    const k = b ? Math.min(3, Math.cos(phi - b) / Math.max(0.05, Math.cos(phi))) : 1;
    vMoi.set(corps.x, y + ((window.WorldArt?.topOf?.(perso.person) || 55) + 6) * 0.0178 * k, corps.z).project(camera);
    const vu = vMoi.z < 1 && Math.abs(vMoi.x) < 1.1 && Math.abs(vMoi.y) < 1.1 && !corps.abord?.voyage;
    el.style.opacity = vu ? String(Math.min(1, (moiKaf.fin - now) / 300)) : "0";
    el.style.left = `${((vMoi.x + 1) / 2) * innerWidth}px`;
    el.style.top = `${((1 - vMoi.y) / 2) * innerHeight}px`;
    moiKaf.raf = requestAnimationFrame(suivre);
  };
  suivre();
}
function moiDuKafmonde(d) {
  const p = perso.person, now = performance.now();
  if (typeof d.dire === "string" && d.dire) direMoi(d.dire, d.ms);
  if (Number.isInteger(d.mimique)) p.emote = { e: d.mimique, at: now, until: now + 600000 };
  if (Number.isInteger(d.geste)) p.gesture = { g: d.geste, to: "", at: now, until: now + Math.min(6000, d.gesteMs || 1500) };
  if (typeof d.danse === "boolean") p.body.dance = d.danse;
}
if (duKafmonde) {
  document.documentElement.classList.add("dans-kafmonde");
  addEventListener("keydown", (e) => {
    if (!kafmonde.parti) return;
    const p = perso.person, now = performance.now();
    // On bouge : le smiley et la danse s'arrêtent, ici et au Kafmonde ; et l'on est éveillé.
    const bouge = e.key.startsWith("Arrow") || e.key === " ";
    const finit = bouge && (p.emote || p.body.dance);
    if (finit) { p.emote = null; p.body.dance = false; }
    if (finit || now - moiKaf.actifA > 4000) { moiKaf.actifA = now; versKafmonde("actif", { bouge }); }
    if (e.ctrlKey || e.metaKey || e.altKey || !SIENNES(e)) return;
    // Échap ferme d'abord la caméra libre de dev : elle est à nous, pas au Kafmonde.
    if (e.key === "Escape" && camLibre.actif) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === "Escape") { panneau.classList.remove("ouvert"); curseurs.fermer(); }
    versKafmonde("touche", { key: e.key, code: e.code, repeat: e.repeat, shiftKey: e.shiftKey });
  }, true);
  // Un clic ici est un clic à côté de ses panneaux : il les ferme, comme un clic sur sa toile (armadillo3d:clic).
  addEventListener("pointerdown", () => {
    if (!kafmonde.parti) return;
    versKafmonde("clic");
    if (performance.now() - moiKaf.actifA > 4000) { moiKaf.actifA = performance.now(); versKafmonde("actif", { bouge: false }); }
  }, true);
  setInterval(() => {
    if (!kafmonde.parti) return;
    const nom = abord ? "Armadillo · à bord du train" : nomPiece.textContent ? `Armadillo · ${nomPiece.textContent}` : "Armadillo";
    if (nom !== moiKaf.lieu) { moiKaf.lieu = nom; versKafmonde("lieu", { nom }); }
  }, 250);
  addEventListener("message", (e) => {
    if (e.source !== window.parent || e.origin !== location.origin || !kafmonde.parti) return;
    const d = e.data || {};
    if (d.type === "armadillo3d:moi") moiDuKafmonde(d);
    else if (d.type === "armadillo3d:rentrer" && !kafmonde.retour) {
      // Le logo : comme le train qui repart, la couleur se retire, puis le noir, et le Kafmonde reprend la main sur son quai.
      kafmonde.retour = true;
      encre.retour = 0;
      setTimeout(() => voile.classList.add("moyen", "noir"), 600);
      setTimeout(() => versKafmonde("retour"), 1900);
    }
  });
}
/* Les dessins (les programmes de la carte graphique) se préparent en parallèle, dans le pilote, sans arrêter la page : sans cela, la première
   image les prépare tous d'un coup (plus de 3 s la première fois). Pour n'en oublier aucun, on fait d'abord une image « à blanc » : three.js
   passe partout où il dessinerait (les cartes d'ombre, chaque passe de l'image), mais rien n'est dessiné ; on note seulement quoi, avec quoi
   et dans quel cadre. Puis on prépare tout cela, plus tout le monde, même ce qu'on ne voit pas encore (les lointains, les intérieurs), avec
   les lumières de chaque couche. On attend que le pilote ait fini : la page, elle, continue de tourner. */
async function compilerEnParallele(o = {}) {
  const vraiDessin = renderer.renderBufferDirect, vraiRendu = renderer.render;
  const vus = new Map(), copies = new Map(), derniers = new Map();
  let enCours = null;
  /* three.js dessine les cartes d'ombre avant de compter les lumières de la passe : elles voient encore celles de la passe d'avant sur la même
     scène (au jour, celle du ciel, sans lumière), mais savent déjà qu'il y a des ombres. Une couche où il n'y a aucune lumière tient lieu de « rien encore ». */
  const SANS = 1 << 30;
  renderer.render = function (s, c) {
    const avant = enCours;
    enCours = { s, masque: c.layers.mask, ombres: derniers.get(s) ?? SANS };
    derniers.set(s, c.layers.mask);
    try { return vraiRendu.call(this, s, c); } finally { enCours = avant; }
  };
  renderer.renderBufferDirect = function (cam, s, geo, mat, obj) {
    // La matière des cartes d'ombre est une seule pour beaucoup d'objets : three.js la retouche à chacun (face, transparence découpée). On en garde une copie par réglage.
    if (mat !== obj.material && (mat.isMeshDepthMaterial || mat.isMeshDistanceMaterial)) {
      const k = `${mat.uuid}:${mat.side}:${mat.alphaTest > 0}:${mat.map?.uuid}:${mat.alphaMap?.uuid}:${!!mat.displacementMap}`;
      if (!copies.has(k)) copies.set(k, mat.clone());
      mat = copies.get(k);
    }
    const c = enCours || { s: scene, masque: 1, ombres: SANS }, ecran = renderer.getRenderTarget() === null;
    const k = s ? `${s.uuid}:${c.masque}:${ecran}` : `ombre:${c.s.uuid}:${c.ombres}:${c.masque}`;
    let g = vus.get(k);
    if (!g) vus.set(k, (g = s ? { sc: s, masque: c.masque, ecran, liste: new Map() } : { sc: c.s, masque: c.ombres, ombreDe: c.masque, ecran, liste: new Map() }));
    let m = g.liste.get(obj);
    if (!m) g.liste.set(obj, (m = new Set()));
    m.add(mat);
  };
  /* Venue du Kafmonde, la première image est dans le tunnel, ses lanternes allumées : l'image à blanc en allume une devant l'objectif, pour que les
     passes des lampes (leurs volumes, leurs ombres, leurs halos) se préparent avec le reste. Sinon, la première image les préparait d'un coup,
     page arrêtée. On l'éteint ensuite : la première vraie image allume les siennes. */
  if (o.lampes) rendu.lumieres([{ x: camera.position.x, y: camera.position.y, z: camera.position.z, r: 8, c: [1, 0.64, 0.32], i: 1 }]);
  try { rendu.rendre(scene, camera, o.lampes ? { ...ciel.etat, lampes: 1, tunnel: 1 } : ciel.etat); } catch (e) { console.warn("image à blanc", e); }
  finally { renderer.renderBufferDirect = vraiDessin; renderer.render = vraiRendu; }
  if (o.lampes) rendu.lumieres([]);
  rendu.oublierOmbres();
  // Les reflets des vitres (majReflets) voient la ville et le ciel ensemble, avec le soleil : une couche de plus à préparer.
  if (![...vus.values()].some((g) => g.sc === scene && g.masque === 5)) vus.set("reflets", { sc: scene, masque: 5, ecran: false, liste: new Map() });
  const cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const cam = new THREE.PerspectiveCamera();
  // Pour les cartes d'ombre : une lumière qui n'en est pas une (three.js ne la compte pas), mais qui porte ombre.
  const porteOmbre = { isLight: true, castShadow: true, layers: { test: () => true } };
  for (const g of vus.values()) {
    await morceau("compilation-suite");
    cam.layers.mask = g.masque;
    const objets = [];
    for (const [o, mats] of g.liste) for (const m of mats) { if (m === o.material) objets.push(o); else { const p = Object.create(o); p.material = m; objets.push(p); } }
    let cadre = g.sc;
    if (g.ombreDe === undefined && g.sc === scene) scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.layers.test(cam.layers)) objets.push(o); });
    if (g.ombreDe !== undefined) {
      const sc = g.sc;
      cadre = { traverseVisible(f) { sc.traverseVisible((o) => { if (o.isLight) f(o); }); f(porteOmbre); } };
    }
    renderer.setRenderTarget(g.ecran ? null : cible);
    try { renderer.compile({ traverse: (f) => objets.forEach(f), traverseVisible() {} }, cam, cadre); } catch (e) { console.warn("compilation", e); }
  }
  renderer.setRenderTarget(null);
  cible.dispose();
  // Pendant que le pilote prépare les dessins, il envoie aussi ce qu'ils lisent et qui n'était pas encore parti.
  envoyerCeQuiEstFait(true);
  performance.mark("a3d:compilation-attente");
  const t0 = performance.now();
  while (!renderer.info.programs.every((p) => p.isReady()) && performance.now() - t0 < 30000) await new Promise((ok) => setTimeout(ok, 16));
}
/* Venue du Kafmonde : on se pose dans le tunnel, puis l'on dessine d'avance, jamais montré, ce qu'on verra en sortant et en ville : chaque
   dessin se prépare à sa première image (c'est long, la première fois), et ce sera fait dans un moment sombre du trajet, pas au grand jour. */
async function preparerLArrivee() {
  await morceau("train");
  arriverEnTrain({ retenu: true });
  await morceau("compilation");
  await compilerEnParallele({ lampes: true });
  await morceau("vue-tunnel");
  tic(1 / 60, performance.now());
  const t = vie.train, dT = t.dTunnel ?? t.arrets[0].d - 1100;
  const [qx, qz] = P.versMonde(70, 300), deck = P.BATIMENTS.find((b) => b.id === "gare").deckH;
  const bouche = surVoie(dT).p;
  const apercus = [
    ["sortie", bordDeVoie(dT + 95, 14, 1.0), [bouche.x, bouche.y + 3, bouche.z], 46],
    ["pays", bordDeVoie(dT + 705, 48, 10, -1), [0, 4, 0], 40],
    ["quai", [qx, deck + 1.5, qz], [0, 3, 0], 50],
  ];
  for (const [nom, pos, vise, fov] of apercus) {
    await morceau(`apercu-${nom}`);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.position.set(...pos);
    camera.lookAt(...vise);
    camera.updateMatrixWorld();
    rendu.rendre(scene, camera, ciel.etat);
  }
  await morceau("reflets");
  for (let i = 0; i < 6; i += 1) majReflets(heure);
  await morceau("vue-tunnel-2");
  tic(1 / 60, performance.now());
  // Ce qu'on a fabriqué, gardé pour la prochaine fois, ici aussi dans le noir.
  await morceau("memoire");
  ecrireMemoire();
}
/* L'arrivée du Kafmonde : on est dans une voiture, dans le noir du tunnel de l'éperon, au nord-est. Le monde a eu le temps de se faire derrière le voile.
   La lumière grandit au bout du tunnel ; on sort au jour, on longe le pays, la ville se découvre par les fenêtres de gauche. À la gare, la caméra reprend sa place. */
function arriverEnTrain(o = {}) {
  const t = vie.train;
  t.etat = "roule";
  t.cible = 0;
  t.present = true;
  const w = t.rame.vehicules[3];
  const tun = leDecor.tunnel?.userData;
  /* La rame est déjà dans le tunnel, toute entière, du noir derrière elle : la locomotive à 25 m de la bouche ouest, la voiture à 63 m. Par la
     fenêtre, rien que la paroi et ses lanternes. Compté depuis la sortie : le trajet jusqu'à la gare dure ce qu'il a toujours duré. */
  t.d = tun && t.dTunnel !== null && t.dTunnel !== undefined ? t.dTunnel - 25.2 : t.arrets[0].d - 420;
  t.v = 5.5;
  vie.maj(1 / 60, performance.now(), corps, camera, ciel.etat, innerHeight);
  monter({ w, ex: 1 });
  abord.c.x = -4.9;
  abord.c.z = 0;
  abord.voyage = { t: 0, plans: montage(), i: 0 };
  // L'encre du train fantôme ; l'œil fait au noir (le jour, au bout, éblouira).
  Object.assign(encre, { k: 1, vise: 1, lave: -1, r: 0, retour: -1 });
  oeil = 1.9;
  // On regarde à gauche : les voyageurs assis de ce côté-là sont là.
  abord.cote = 1;
  w.g.userData.couper(0);
  voile.classList.add("noir");
  // Venu du Kafmonde : le train reste dans le noir du tunnel jusqu'à son signal (voir plus bas, le Kafmonde).
  t.retenu = Boolean(o.retenu);
  if (!t.retenu) leverLeVoile();
}
function leverLeVoile() {
  // Retenu, il était à l'arrêt : il repart à l'allure de l'arrivée, comme s'il n'avait jamais cessé de rouler.
  if (vie.train.retenu) vie.train.v = 5.5;
  vie.train.retenu = false;
  // On est déjà dans le noir du tunnel, à l'encre : le voile se lève tout de suite, en douceur.
  setTimeout(() => { voile.classList.add("moyen"); voile.classList.remove("noir"); }, 150);
  setTimeout(() => voile.classList.remove("moyen"), 1600);
}
/* L'arrivée est montée comme l'intro de RDR1 : une suite de plans, coupés sec. Dans le tunnel, la caméra longe la voiture et regarde le jour
   grandir au bout ; au jour, elle attend le train couchée dans les herbes, le regarde passer ; puis les roues motrices, au ras des traverses ;
   la fenêtre de John ; un grand plan de côté, le train dans le pays, la ville derrière ; de nouveau la fenêtre, la ville qui vient ; enfin le
   quai, où le train entre et s'arrête. Chaque plan dure tant que la locomotive n'a pas passé sa borne (sa distance le long de la voie). */
const surVoie = (d) => {
  const L = leDecor.courbe.getLength(), u = Math.max(0, Math.min(1, d / L));
  const p = leDecor.courbe.getPointAt(u), v = leDecor.courbe.getTangentAt(u), h = Math.hypot(v.x, v.z) || 1;
  // g : vers la gauche du train qui arrive (la ville est de ce côté-là).
  return { p, gx: v.z / h, gz: -v.x / h };
};
// Un point au bord de la voie, à l'écart donné, du côté voulu (1 : à gauche, -1 : à droite, 0 : là où le terrain est le plus bas), à la hauteur donnée au-dessus du sol.
function bordDeVoie(d, ecart, haut, cote = 0) {
  const { p, gx, gz } = surVoie(d);
  const c = [1, -1].map((s) => { const x = p.x + gx * ecart * s, z = p.z + gz * ecart * s; return [x, R.hauteurFine(x, z), z]; });
  const [x, y, z] = cote === 1 ? c[0] : cote === -1 ? c[1] : c[0][1] <= c[1][1] ? c[0] : c[1];
  return [x, Math.max(y, p.y) + haut, z];
}
function montage() {
  const t = vie.train, dA = t.arrets[0].d, dT = t.dTunnel ?? dA - 1100;
  const sortie = dT - abord.w.d + 4;
  // Sur le quai, devant le perron du hall, près du bord des planches : la voie à gauche, les caisses dans le dos.
  const [qx, qz] = P.versMonde(70, 300), deck = P.BATIMENTS.find((b) => b.id === "gare").deckH;
  // La voie longe le quai en ligne droite : la locomotive passe devant la caméra quand il lui reste ce bout-là avant son arrêt.
  const [, zArret] = P.versMonde(51, 548);
  return [
    // Assis à la fenêtre, dans le noir du tunnel, les lanternes qui passent ; on reste jusqu'à ce que le jour ait lavé l'encre.
    { jusque: sortie + 26, plan: "assis" },
    { jusque: dT + 190, plan: "fixe", pos: bordDeVoie(dT + 95, 14, 1.0), fov: 46 },
    { jusque: dT + 268, plan: "roues" },
    { jusque: dT + 560, plan: "fenetre" },
    { jusque: dT + 722, plan: "fixe", pos: bordDeVoie(dT + 705, 48, 10, -1), fov: 40 },
    { jusque: dA - 60, plan: "fenetre" },
    { jusque: Infinity, plan: "fixe", pos: [qx, deck + 1.5, qz], fov: 50, quai: dA - (zArret - qz) },
  ];
}
const VISEE = new THREE.Vector3();
function cameraDeVoyage(dt = 1 / 60) {
  const { w } = abord, ud = w.g.userData, v = abord.voyage, t = vie.train;
  while (v.plans && v.i < v.plans.length - 1 && t.d > v.plans[v.i].jusque) { v.i += 1; v.vise = null; }
  const plan = v.plans?.[v.i] ?? { plan: "fenetre" };
  camera.clearViewOffset();
  const fov = v.descente?.fov ?? plan.fov ?? 58;
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  const loco = t.rame.vehicules[0];
  if (v.descente) {
    // On descend (descendreSeul) : la caméra reste où le train l'a laissée et suit John des yeux, de la voiture au quai.
    const d = v.descente;
    camera.position.copy(d.pos);
    VISEE.set(corps.x, (corps.yVu ?? corps.y) + 1.1, corps.z);
    d.vise.lerp(VISEE, 1 - Math.exp(-dt * 1.8));
    camera.lookAt(d.vise);
  } else if (plan.plan === "tunnel") {
    // Dehors, contre le flanc gauche de la voiture, à hauteur du toit : le train file vers la lumière du bout.
    camera.position.set(...versMondeVoiture(w, 2.2, ud.YP + 2.1, -2.15));
    camera.lookAt(...versMondeVoiture(w, 60, ud.YP + 1.5, -1.5));
  } else if (plan.plan === "roues") {
    // Au ras des traverses, contre la locomotive : les roues motrices et leurs bielles, le ballast qui défile.
    camera.position.set(...versMondeVoiture(loco, -5.2, 0.75, -2.05));
    camera.lookAt(...versMondeVoiture(loco, 4, 0.95, -1.05));
  } else if (plan.plan === "fixe") {
    /* La caméra est posée ; elle tourne doucement pour suivre la locomotive. Sur le quai, une fois la locomotive passée devant elle,
       elle revient vers la voiture de John : c'est elle qu'on regarde quand le train s'arrête. */
    camera.position.set(...plan.pos);
    const suivi = plan.quai && t.d > plan.quai - 2 ? w : loco;
    const cx = suivi.g.position.x, cy = suivi.g.position.y + 2, cz = suivi.g.position.z;
    if (!v.vise) v.vise = new THREE.Vector3(cx, cy, cz);
    v.vise.lerp(VISEE.set(cx, cy, cz), Math.min(1, dt * 2.5));
    camera.lookAt(v.vise);
  } else {
    // Assis côté fenêtre, à gauche : les yeux à la hauteur des vitres, l'horizon au milieu ; un voyageur un peu plus loin sur la même banquette.
    const cahot = plan.plan === "assis" ? Math.sin(performance.now() * 0.0083) * 0.006 + Math.sin(performance.now() * 0.0191) * 0.003 : 0;
    camera.position.set(...versMondeVoiture(w, -4.1, ud.YP + 1.2 + cahot, -0.42));
    camera.lookAt(...versMondeVoiture(w, 1.4, ud.YP + 1.26, -7.2));
    if (plan.plan === "assis") encreDuTunnel(w, t);
  }
  camera.userData.horizon = 0;
  camera.userData.basAngle = undefined;
  // À la gare, on descend tout seul (descendreSeul) : la caméra garde son plan, et regarde désormais John.
  if (vie.train.etat === "arret" && !v.descente) {
    camera.getWorldDirection(VISEE);
    v.descente = { t: 0, i: 0, u: 0, pos: camera.position.clone(), fov: camera.fov, vise: v.vise?.clone() ?? camera.position.clone().addScaledVector(VISEE, 12) };
  }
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
  // En cavalière, d'une seule caméra (aller) : le bâtiment s'est ouvert, on prend la rue sans le perso ; la photo faite, on passe.
  if (passageCav) {
    passageCav.t += dt;
    if (passageCav.etape === "bascule") { passageCav.etape = "fondu"; changerDeMonde(passageCav.cible || null); }
    else if (passageCav.etape === "ouvre" && passageCav.t >= REGLAGES_CAVALIERE.ouvre.v + 0.05) { passageCav.etape = "photo"; perso.retirer(); }
  }
  const monde = dedansPiece;
  // Pendant que le bâtiment s'ouvre, le perso attend à la porte.
  const retenu = camLibre.actif || (passageCav && passageCav.etape !== "fondu");
  if (abord) pasAbord(dt);
  // À deux, derrière un autre : c'est lui qui mène, on suit son cheval.
  else if (monture.derriere) monture.suivre(dt, (x, z) => solSous(monde ? monde.solides : solides, x, z, corps.y + 0.6));
  else if (!envies.tient()) pas(corps, retenu ? IMMOBILE : envie(dt), monde ? monde.solides : solides, dt, monde ? monde.limites : limites, monde ? monde.echelles : P.ECHELLES);
  if (monture.cheval) monture.maj(dt, solSous(monde ? monde.solides : solides, corps.x, corps.z, corps.y + 0.01));
  if (fondu?.fovVrai) camera.fov = fondu.fovVrai;
  camLibre.avant();
  placerCamera(dt);
  fondreCamera(dt);
  camLibre.placer(dt);
  // L'image d'avant s'efface en suivant la caméra (cavaliere.js, creerFondu) ; le passage est fini quand elle n'est plus là.
  cav.fondu.maj(camera, toile, dt, REGLAGES_CAVALIERE.fondu.v);
  if (passageCav?.etape === "fondu" && !cav.fondu.etat.actif) passageCav = null;
  envies.maj(dt, now, monde, monde ? etatDedans : ciel.etat);
  majInvite();
  suivreKafmonde();
  majTrou();
  // La caméra libre : pas de trou autour du perso, et les murs restent comme elle les a trouvés (camlibre.js).
  if (camLibre.fige) K.GLOB.uTrouP.value.x = 0;
  if (monde) {
    // Dedans, la vue reste ouverte : les murs se coupent à la hanche du plancher que regarde le plan, et ne remontent qu'en douceur (scene.js).
    // En cavalière, la pièce s'ouvre d'un coup en entrant : le toit et les murs de devant sont déjà partis à la première image.
    const ouvrir = idCamera === "cavaliere" && cav.etat.t < 0.05 ? 5 : dt;
    const RC = REGLAGES_CAVALIERE, vu = idCamera === "cavaliere" ? { socle: RC.socle.v, arret: RC.arret.v } : null;
    if (!camLibre.fige) efface(monde.occultants, camera, corps, ouvrir, { interieur: true, base: cadreur.base(monde, corps), ...vu });
    const sol = solSous(monde.solides, corps.x, corps.z, corps.y + 0.01);
    monde.maj(dt, now, corps, camera, 1);
    LUMIERE_2D.ok.value = 0;
    perso.majour(corps, sol, camera, dt, now, 1, null);
    majVoyageurs3d(dt, now, monde, sol, null);
    {
      const s = sortDeLaPiece(monde.p, corps);
      if (s) { if (s !== true) porteQuittee = s; aller(""); }
      else {
        /* Le filet : si malgré tout on se retrouve hors de la pièce sans être passé par une porte, ou sous le plancher, on revient au dernier endroit sûr.
           On laisse une demi-seconde : on est dehors un court instant juste avant de franchir vraiment une porte. */
        const P0 = monde.p;
        const hors = corps.y < -1.5 || (monde.contour ? !dedans(monde.contour, corps.x, corps.z) : Math.abs(corps.x) > P0.w / 2 + 0.2 || Math.abs(corps.z) > P0.d / 2 + 0.2);
        if (!hors) {
          tempsHors = 0;
          if (corps.sol) { dernierSur.monde = monde; dernierSur.x = corps.x; dernierSur.y = corps.y; dernierSur.z = corps.z; }
        } else if ((tempsHors += dt) > 0.5 && dernierSur.monde === monde) {
          Object.assign(corps, { x: dernierSur.x, y: dernierSur.y, z: dernierSur.z, yVu: dernierSur.y, solVu: dernierSur.y, solY: dernierSur.y, vx: 0, vy: 0, vz: 0 });
          tempsHors = 0;
        }
      }
    }
    etatDedans.temps += dt;
    etatDedans.focus = vue.distance;
    oeil += (1 - oeil) * Math.min(1, dt * 1.3);
    etatDedans.expoAuto = oeil;
    sons.maj(dt);
    reperes.maj(camera, corps, monde, monde.scene, passage <= 0 && !passageCav);
    // En cavalière : la prise du dehors, en entrant ou quand la vue a tourné (cavaliere.js).
    if (idCamera === "cavaliere" && cav.etat.aPrendre && !camLibre.actif) prendreFondCavalier();
    rendu.rendre(monde.scene, camera, etatDedans);
    photoCav();
    return;
  }
  // À cheval, on n'entre nulle part : on descend d'abord.
  if (!abord && !monture.cheval && !monture.derriere) {
    trouve: for (const id in PIECES) {
      const P0 = PIECES[id];
      for (const e of P0.entrees || [P0.entree]) {
        if ((e.yMin === undefined || (corps.y >= e.yMin && corps.y <= e.yMax)) && pousseLaPorte(e, corps)) { porteVisee = e; aller(id); break trouve; }
      }
    }
  }
  // En cavalière, ce qui passe devant le perso se coupe plus tôt et remonte plus tard (REGLAGES_CAVALIERE).
  if (!dessus && !camLibre.fige) efface(occultants, camera, corps, dt, idCamera === "cavaliere" && !abord ? { cav: REGLAGES_CAVALIERE } : undefined);
  const sol = solSous(solides, corps.x, corps.z, corps.y + 0.01);
  ciel.regler(rendu.style);
  suivreClimat();
  ciel.maj(heure, camera, dt);
  if (duKafmonde) window.kafRain = ciel.meteo.etat.pluie;
  const e = ciel.etat;
  e.heure = heure;
  lumiereDuTunnel(e);
  K.GLOB.uSoleilDirG.value.copy(e.soleilDir);
  K.GLOB.uSoleilCG.value.copy(e.soleilC);
  // Le ciel que reflètent les vitres (K.verre) : celui du dôme à cette heure, et non plus celui de midi, toute la nuit.
  K.GLOB.uCielHaut.value.copy(ciel.uniforms.c1.value);
  K.GLOB.uCielBas.value.copy(ciel.uniforms.c3.value);
  majReflets(heure);
  majEau(now / 1000, ciel.uniforms, e);
  leSaloon.maj(dt, corps, e, vie.gens.liste);
  majLumieres(e);
  majLampesDehors();
  if (!abord?.voyage) leDecor.plantes.maj(now / 1000, corps);
  leDecor.sol.userData.maj(corps.x, corps.z);
  if (anime12) {
    // Le monde s'anime à douze images par seconde, comme un dessin animé ; le regard, lui, reste fluide.
    cumul12 += dt;
    if (cumul12 >= 1 / 12) { vie.maj(cumul12, now, corps, camera, e, innerHeight); cumul12 = 0; }
  } else vie.maj(dt, now, corps, camera, e, innerHeight);
  vie.troupeau.affiner();
  avantPlans.maj(camera, Boolean(CAMERAS[idCamera].avantPlans) && !corps.abord, ciel.etat);
  if (abord) {
    majAbordMonde();
    placerCamera(0);
    if (camLibre.fige) camLibre.placer(0);
    // Pendant le montage de l'arrivée, la caméra est posée loin du perso : les plantes et les pierres se règlent sur elle, une fois placée pour l'image.
    if (abord.voyage) leDecor.plantes.maj(now / 1000, camera.position);
    if (vie.train.bouclage) {
      vie.train.bouclage = false;
      rendu.oublierOmbres();
      dire("Quelques heures plus tard…", "Le train revient vers Armadillo.");
    }
    // À l'arrivée, on descend tout seul : le nom de la gare suffit.
    if (vie.train.gare && vie.train.gare !== gareVue) dire(vie.train.gare, abord?.voyage ? "" : "F pour descendre.");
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
  majVoyageurs3d(dt, now, null, sol, e);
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
  // L'œil se fait au noir du tunnel ; au sortir, il lui faut un moment pour se refaire au jour : on est ébloui.
  const viseOeil = 1 + 0.9 * (e.tunnel || 0);
  oeil += (viseOeil - oeil) * Math.min(1, dt * (viseOeil > oeil ? 1.6 : 0.6));
  e.expoAuto = oeil;
  majEncre(dt);
  sons.maj(dt);
  reperes.maj(camera, corps, null, scene, passage <= 0 && !passageCav && !abord && !dessus);
  rendu.rendre(scene, camera, e);
  scenes.apresImage(toile);
  photoCav();
}
// En cavalière, d'une seule caméra : la dernière image d'avant, juste rendue, va dans le fondu (aller, cavaliere.js).
function photoCav() {
  if (passageCav?.etape !== "photo") return;
  cav.fondu.photographier(toile, camera, passageCav.centre);
  passageCav.etape = "bascule";
}

// 60 images par seconde suffisent, même sur un écran plus rapide (ou moins : la cadence, panneau R). Le compteur en bas de l'aide dit ce que ça coûte.
const compteur = document.querySelector("#perf");
let avant = performance.now(), prochaine = avant, images = 0, cumul = 0, depuis = avant, lent = 0, aise = 0;
/* Le rythme de l'écran : la durée d'un rafraîchissement, lue sur les appels de requestAnimationFrame (une image manquée, deux fois plus longue,
   n'y compte pas). Sur un écran à 75, 90, 144 ou 165 Hz, garder 60 images/s en sautant un rafraîchissement de temps en temps les espaçait
   de façon inégale (à 144 Hz : 21, 14, 21, 14 ms…) : tout ce qui bouge avançait par à-coups, le perso le premier. On garde donc une image tous
   les n rafraîchissements, n choisi pour tomber près de la cadence voulue (75 Hz : chacun ; 144 Hz : un sur deux, 72 images/s ; 165 Hz : un sur
   trois, 55) ; si aucun n ne tombe assez près (45 images/s sur un écran à 60 Hz), on garde l'ancienne façon. */
let periodeEcran = 1000 / 60, rafPrec = 0;
function imagesParRafraichissement(ips) {
  const hz = 1000 / periodeEcran;
  for (let n = 1; n <= 8; n += 1) if (hz / n <= ips * 1.25 && hz / n >= ips * 0.74) return n;
  return 0;
}
function image(now) {
  requestAnimationFrame(image);
  const dRaf = now - rafPrec;
  rafPrec = now;
  if (dRaf > 1.5 && dRaf < periodeEcran * 1.5) periodeEcran += (dRaf - periodeEcran) * 0.05;
  if (duKafmonde && departTrain && !kafmonde.parti) { avant = now; return; }
  const ipsVise = Math.min(CADENCES[idCadence].ips, duKafmonde ? (window.parent.kafLimit || Infinity) : Infinity);
  const n = imagesParRafraichissement(ipsVise);
  if (n) {
    // À un demi-rafraîchissement près : les instants de requestAnimationFrame tombent sur ceux de l'écran.
    if (now < prochaine - periodeEcran * 0.5) return;
    prochaine = now + n * periodeEcran;
  } else {
    if (now < prochaine - 1) return;
    prochaine = Math.max(prochaine + 1000 / ipsVise, now);
  }
  // Jusqu'à 10 images/s, le jeu garde son allure (au-delà, il ralentit plutôt que de faire des bonds). Avant, c'était dès 20 images/s.
  const dt = Math.min(0.1, (now - avant) / 1000);
  avant = now;
  const debut = performance.now();
  tic(dt, now);
  cumul += performance.now() - debut;
  images += 1;
  if (now - depuis >= 1000) {
    compteur.textContent = `${Math.round((images * 1000) / (now - depuis))} images/s · ${(cumul / images).toFixed(1)} ms · ${renderer.info.render.calls} dessins · ${Math.round(renderer.info.render.triangles / 1000)} k tri.`;
    // Trois secondes de suite sous 40 images/s : on baisse d'un cran. Dix secondes bien à l'aise : on remonte. (À une cadence plus basse, les mêmes parts de ce qu'on vise.)
    const ips = (images * 1000) / (now - depuis);
    // Ce qu'on vise vraiment : la cadence calée sur l'écran (45 à 90 Hz), sinon celle qu'on a choisie ; jamais plus (72 à 144 Hz ne doit pas faire baisser la finesse).
    const ipsCible = n ? Math.min(ipsVise, 1000 / (n * periodeEcran)) : ipsVise;
    if (!document.hidden && document.hasFocus()) {
      lent = ips < (40 * ipsCible) / 60 ? lent + 1 : 0;
      aise = ips > (57 * ipsCible) / 60 && cumul / images < 9 ? aise + 1 : 0;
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
const departTrain = parametres.get("depart") === "train-fantome";
// Revenue sans avoir repris le train (maps/armagare.js, la reprise) : à pied, là où l'on était.
const reprise = duKafmonde && parametres.get("depart") === "reprise";
if (reprise) placerReprise();
if (duKafmonde && departTrain) await preparerLArrivee();
else { await morceau("compilation"); await compilerEnParallele(); }
await morceau("premiere-image");
requestAnimationFrame(image);

// Pour les essais : aller quelque part, tourner la caméra, lire la position.
{
  // Le voile de chargement se lève une fois la première image dessinée.
  const ecran = document.querySelector("#chargement");
  const tempsCharge = performance.now();
  setTimeout(() => ecran?.remove(), 9000);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    performance.mark("a3d:premiere-image-vue");
    // Ce qu'on a fabriqué, gardé pour la prochaine fois : une fois le monde montré, sans le ralentir.
    if (!duKafmonde) setTimeout(ecrireMemoire, 2500);
    ecran?.classList.add("fini");
    setTimeout(() => ecran?.remove(), 700);
    window.Armadillo3D.tempsChargement = tempsCharge;
  }));
}
/* L'arrivée en train est cachée : ni bouton, ni touche. Seul ce paramètre la lance (le Kafmonde le passera quand on prendra le train fantôme),
   ou Armadillo3D.arriverEnTrain() pour l'essayer. Sans lui, on arrive à pied, comme toujours. */
if (departTrain) {
  if (duKafmonde) attendreLeKafmonde();
  else setTimeout(arriverEnTrain, 200);
}
if (reprise) { voile.classList.add("noir"); attendreLeKafmonde(); }
window.Armadillo3D = {
  arriverEnTrain, monter, descendre, action, monture, voyageurs: voyageurs3d, envies, encre, camLibre, get abord() { return abord; }, corps, vue, solides, occultants, camera, touches, renderer, scene, tic, vie, rendu, ciel, entrer: changerDeMonde, get dedans() { return dedansPiece; }, choisirCamera, CAMERAS, scenes, REGLAGES_SCENES,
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
window.Armadillo3D.sons = sons;
window.Armadillo3D.curseurs = curseurs;
window.Armadillo3D.occultation = occultation;
window.Armadillo3D.cavaliere = { cav, REGLAGES: REGLAGES_CAVALIERE, prendre: prendreFondCavalier, get passage() { return passageCav; } };
