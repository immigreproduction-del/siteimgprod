/* Armadillo en 3D — la page d'essai : la boucle, le clavier, la caméra. On y marche seul, rien n'est envoyé au serveur. */
import * as THREE from "./vendor/three.module.min.js";
import * as P from "./plan.js";
import { construire, efface } from "./scene.js";
import { majLumieres } from "./pieces.js";
import { creerCorps, pas, prepare, solSous } from "./physique.js";
import { creerPerso } from "./perso.js";
import { creerCiel, heureDeParis } from "./ciel.js";

const parametres = new URLSearchParams(location.search);
// Les enseignes sont peintes avec la police du jeu : on l'attend pour les dessiner.
await document.fonts.load('700 64px "Oswald"').catch(() => {});
const toile = document.querySelector("#monde");
const renderer = new THREE.WebGLRenderer({ canvas: toile, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 1400);
const { soleil, ambiance, occultants, leSaloon } = construire(scene);
const ciel = creerCiel(scene, soleil, ambiance);
const solides = prepare(P.solides());

const [dx, dz] = P.versMonde(P.DEPART.x, P.DEPART.y);
const corps = creerCorps(dx, dz);
// On peut marcher jusqu'au bout du plan, pas au-delà : les sorties de la ville viendront plus tard.
const limites = (() => {
  const [minX, minZ] = P.versMonde(0, 0), [maxX, maxZ] = P.versMonde(P.LARGEUR, P.HAUTEUR);
  return { minX, minZ, maxX, maxZ };
})();
const perso = creerPerso(scene);

// La caméra : elle tourne autour du perso. lacet 0 = on regarde vers le nord.
const vue = { lacet: P.DEPART.lacet, tangage: 0.2, distance: 18, x: dx, y: 0, z: dz, lacetVise: P.DEPART.lacet };
const dessus = parametres.get("vue") === "dessus";

// L'heure : celle de Paris, comme dans le jeu, sauf si on la change avec le curseur ou la touche N.
const curseur = document.querySelector("#heure"), affiche = document.querySelector("#heure-texte");
let heure = parametres.has("h") ? Number(parametres.get("h")) : heureDeParis();
const montrerHeure = () => {
  curseur.value = heure;
  affiche.textContent = `${String(Math.floor(heure)).padStart(2, "0")} h ${String(Math.round((heure % 1) * 60)).padStart(2, "0")}`;
};
curseur.addEventListener("input", () => { heure = Number(curseur.value); montrerHeure(); curseur.blur(); });
montrerHeure();

const touches = new Set();
const FLECHES = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "]);
addEventListener("keydown", (e) => {
  if (FLECHES.has(e.key)) e.preventDefault();
  if (e.key.toLowerCase() === "n" && !e.repeat) { heure = (Math.floor(heure) + 3) % 24; montrerHeure(); }
  touches.add(e.key.toLowerCase());
});
addEventListener("keyup", (e) => touches.delete(e.key.toLowerCase()));
addEventListener("blur", () => touches.clear());

let tire = null;
toile.addEventListener("pointerdown", (e) => { tire = { x: e.clientX, y: e.clientY }; toile.setPointerCapture(e.pointerId); });
toile.addEventListener("pointerup", () => { tire = null; });
toile.addEventListener("pointermove", (e) => {
  if (!tire) return;
  vue.lacetVise -= (e.clientX - tire.x) * 0.006;
  vue.tangage = Math.max(0.14, Math.min(1.2, vue.tangage + (e.clientY - tire.y) * 0.004));
  tire = { x: e.clientX, y: e.clientY };
});
toile.addEventListener("wheel", (e) => {
  e.preventDefault();
  vue.distance = Math.max(6, Math.min(34, vue.distance * (e.deltaY > 0 ? 1.08 : 0.92)));
}, { passive: false });

function taille() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener("resize", taille);
taille();

function envie() {
  const tourne = (touches.has("e") ? 1 : 0) - (touches.has("a") || touches.has("q") ? 1 : 0);
  if (tourne) vue.lacetVise += tourne * 0.03;
  const lat = (touches.has("arrowright") ? 1 : 0) - (touches.has("arrowleft") ? 1 : 0);
  const prof = (touches.has("arrowup") ? 1 : 0) - (touches.has("arrowdown") ? 1 : 0);
  const n = Math.hypot(lat, prof) || 1;
  // Devant et à droite, vus de la caméra.
  const sx = Math.sin(vue.lacet), cz = -Math.cos(vue.lacet);
  return {
    x: ((lat * Math.cos(vue.lacet) + prof * sx) / n),
    z: ((lat * Math.sin(vue.lacet) + prof * cz) / n),
    saut: touches.has(" "),
  };
}

function placerCamera(dt) {
  vue.lacet += (vue.lacetVise - vue.lacet) * Math.min(1, dt * 12);
  const lisse = Math.min(1, dt * 7);
  vue.x += (corps.x - vue.x) * lisse;
  vue.z += (corps.z - vue.z) * lisse;
  vue.y += (corps.y - vue.y) * Math.min(1, dt * 4);
  if (dessus) {
    camera.position.set(0, 150, 0.01);
    camera.lookAt(0, 0, 0);
    return;
  }
  const horiz = Math.cos(vue.tangage) * vue.distance;
  camera.position.set(vue.x - Math.sin(vue.lacet) * horiz, vue.y + 1 + Math.sin(vue.tangage) * vue.distance, vue.z + Math.cos(vue.lacet) * horiz);
  camera.lookAt(vue.x, vue.y + 1.1, vue.z);
}

function tic(dt, now) {
  pas(corps, envie(), solides, dt, limites);
  placerCamera(dt);
  if (!dessus) efface(occultants, camera, corps, dt);
  const sol = solSous(solides, corps.x, corps.z, corps.y + 0.01);
  ciel.maj(heure, camera, corps);
  leSaloon.maj(dt, corps, ciel.etat);
  majLumieres(ciel.etat);
  perso.majour(corps, sol, camera, dt, now, ciel.etat.teinte);
  renderer.render(scene, camera);
}

// 60 images par seconde suffisent, même sur un écran plus rapide. Le compteur en bas de l'aide dit ce que ça coûte.
const compteur = document.querySelector("#perf");
let avant = performance.now(), prochaine = avant, images = 0, cumul = 0, depuis = avant;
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
    compteur.textContent = `${Math.round((images * 1000) / (now - depuis))} images/s · ${(cumul / images).toFixed(1)} ms · ${renderer.info.render.calls} dessins`;
    images = 0;
    cumul = 0;
    depuis = now;
  }
}
requestAnimationFrame(image);

// Pour les essais : aller quelque part, tourner la caméra, lire la position.
window.Armadillo3D = {
  corps, vue, solides, occultants, camera, touches, renderer, scene, tic,
  regler(h) { heure = h; montrerHeure(); },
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
};
