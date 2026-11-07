/* Armadillo en 3D — les envies : ce que le perso fait de ses mains, repris du Kafmonde 2D (bar.js, saloon-carte.js, maps/saloon.js, maps/armagare.js) et rapproché du vrai Armadillo.
   Au saloon, on commande au comptoir : le barman va prendre la bouteille sur l'arrière-bar (la cafetière sur le poêle), verse, fait glisser le verre jusqu'à nous ; on le boit d'un geste, le verre vide reste sur le comptoir jusqu'à ce qu'il le reprenne.
   On s'assoit à une table : la serveuse apporte l'assiette et les couverts, ou le verre. On demande un air au pianiste (l'habituel reprend le sien, le professeur en change : pianistes.js), on prend le tabouret quand il est libre ; on vise le crachoir.
   En ville et dans les autres maisons : on s'assoit sur les bancs et les chaises, on boit à l'abreuvoir, on passe sous le bec du château d'eau.
   Une envie est une petite scène en étapes (voir jouer). Tant qu'elle dure, le module tient le perso, met ses gestes sur le dessin du Kafmonde (le verre en main, la gorgée, l'assise, le buste penché) et anime les objets 3D.
   Ce qui vient du vrai jeu (RDR1, 1911) : le verre au bar à 2 $, servi d'une bouteille d'alcool brun sans étiquette ; cinq ou six verres d'affilée et l'on titube ; le poker dans l'arrière-salle.
   Le reste est inventé, à la manière du Kafmonde : RDR1 ne sert ni bière ni plats, et son barman ne fait pas glisser les verres. Rien n'est payé pour de vrai : les KP de la carte sont ceux de l'ardoise de la salle. */
import * as THREE from "./vendor/three.module.min.js";
import { Fabrique, lisser } from "./fabrique.js";
import { MONDE } from "./pieces.js";
import * as P from "./plan.js";
import { solSous } from "./physique.js";
import * as V from "./vaisselle.js";
import { DOSSIER_CHAISE, DOSSIER_BANC } from "./perso.js";
import { PIANO, majPiano, demanderAir, joueurAuPiano, ouEst, gesteAuPiano } from "./pianistes.js";
import { VIE } from "./directeur.js";

const TAU = Math.PI * 2;
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const doux = (k) => k * k * (3 - 2 * k);
const freine = (k) => 1 - (1 - k) * (1 - k);
const auHasard = (l) => l[Math.floor(Math.random() * l.length)];

/* La carte du comptoir. Les prix sont ceux de l'ardoise du saloon (« WHISKEY 2 KP le verre, Bière 1 KP ») : le whisky à 2, comme les 2 $ du vrai jeu.
   dessin : le verre du Kafmonde, en main (art.js, saloon-carte.js) ; contenant : le verre 3D ; prise : où le barman va le chercher ; ivresse : ce qu'il ajoute (ou retire). */
export const CARTE = [
  { id: "whisky", nom: "Whisky", detail: "Sec. Il n'y a pas de glace à cent lieues.", prix: 2, dessin: "whisky", contenant: "petitVerre", source: "bouteilleBrune", prise: "rye", gorgees: 1, ivresse: 0.36, dit: ["Sec, comme d'habitude.", "Un verre propre. Presque.", "Ça vient."], apres: "Ça brûle, puis ça réchauffe." },
  { id: "biere", nom: "Bière tiède", detail: "Elle a traversé le désert. Au soleil.", prix: 1, dessin: "biere-tiede", contenant: "chope", source: "bouteilleBiere", prise: "biere", gorgees: 3, ivresse: 0.13, dit: ["Elle est tiède. Elle a toujours été tiède.", "Ça vient."], apres: "Tiède. Mais c'est de la bière." },
  { id: "salsepareille", nom: "Salsepareille", detail: "Sans alcool. Le barman te regarde, mais il sert.", prix: 1, dessin: "salsepareille", contenant: "bouteilleSalse", prise: "biere", gorgees: 2, ivresse: -0.06, dit: ["Une salsepareille. Pour toi. Bien.", "Le shérif en boit, tu sais."], apres: "Sucré, et ça pique un peu le nez." },
  { id: "cafe", nom: "Café", detail: "Noir, dans une tasse en fer. Ça remet d'aplomb.", prix: 1, dessin: "cafe-fer", contenant: "tasse", source: "cafetiere", prise: "cafe", gorgees: 2, ivresse: -0.32, dit: ["Il est d'hier. Il est chaud.", "Du café. Enfin, presque."], apres: "Amer. Les yeux s'ouvrent.", emote: 5 },
  { id: "eau", nom: "Verre d'eau", detail: "Gratuit. Le barman a son avis là-dessus.", prix: 0, dessin: "eau-verre", contenant: "verreEau", source: "cruche", prise: "rye", gorgees: 2, ivresse: -0.12, dit: ["L'eau, c'est pour les chevaux.", "De l'eau. Bon."], apres: "De l'eau. Elle a le goût du tonneau." },
  { id: "ragout", nom: "Ragoût de la maison", detail: "Ne demande pas ce qu'il y a dedans. Servi à table.", prix: 3, plat: "ragout", dessin: "ragout", ivresse: -0.15, dit: ["Ne demande pas ce qu'il y a dedans.", "Bon appétit."], apres: "Ça tient au corps." },
  { id: "haricots", nom: "Haricots au lard", detail: "Chauds. C'est déjà ça. Servis à table.", prix: 2, plat: "haricots", dessin: "haricots", ivresse: -0.12, dit: ["Chauds. C'est déjà ça.", "Bon appétit."], apres: "Des haricots. On en mangera encore demain." },
];
const ARTICLE = Object.fromEntries(CARTE.map((a) => [a.id, a]));

/* L'ivresse, de 0 à 2 et plus : un whisky en donne un tiers. Elle redescend d'elle-même, en une demi-minute pour un verre, deux ou trois minutes après cinq.
   Ce qu'elle fait : la caméra tangue doucement (roulis, et un peu de lacet), le fond se trouble autour du perso, et au-delà de trois verres la marche part de travers. */
export function ivresseApres(iv, dt) {
  return Math.max(0, iv - dt * (0.008 + 0.006 * iv));
}
export function vertige(iv, t) {
  const a = Math.pow(Math.min(1, iv / 1.25), 0.8);
  return {
    roulis: a * (0.03 * Math.sin(t * 0.83) + 0.011 * Math.sin(t * 2.07 + 1.3)),
    lacet: a * 0.016 * Math.sin(t * 0.57 + 0.6),
    tangage: a * 0.01 * Math.sin(t * 0.71 + 2.1),
    trouble: borne((iv - 0.15) * 0.3, 0, 0.42),
    titube: borne((iv - 0.95) / 0.9, 0, 1),
  };
}

// ---------------------------------------------------------------------------------------- les objets 3D : un modèle par objet, taillé une fois, cloné à l'usage
const BLEU = "#3f6f9f", EMAIL = "#eef0ea", FERG = "#9aa2a8";
/* Un peu plus grands que nature : à côté de ces personnages tout ronds, et vus de la caméra du jeu, un verre de 7 cm ne fait que trois points. Comme les chaises (mobilier.js).
   Les verres et les bouteilles sont ceux du décor (vaisselle.js), déjà à la taille du jeu : on les taille plus petits d'autant (S_V). */
// La tasse suit les verres, grossis de 12 % (vaisselle.js).
const GROS = 1.35, S_V = 1 / GROS, TASSE = 1.4 * 1.12;
function tailler(faire) {
  const F = new Fabrique(), L = new Fabrique();
  const dessus = faire(F, L) ?? 0;
  const g = F.finir();
  if (L.lots.size) {
    // Le liquide (ou les mets) à part, l'origine à son fond : on le remplit en l'étirant, on le vide en l'écrasant.
    const l = L.finir();
    l.name = "liquide";
    l.position.y = dessus;
    g.add(l);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}
const liquideTour = (L, r0, r1, h, c, cle = "peint") => L.tour(cle, [[r0, 0, c, true], [r1, h, c, true], [0, h, c]], { segs: 12 });
const MODELES = {
  petitVerre: () => tailler((F, L) => V.gobelet(F, L, { s: S_V })),
  chope: () => tailler((F, L) => V.chope(F, L, { s: S_V })),
  // La tasse de fer émaillé, à la mesure des verres.
  tasse: () => tailler((F, L) => {
    F.dans(0, 0, 0, 0, 0, 0, TASSE);
    L.dans(0, 0, 0, 0, 0, 0, TASSE);
    F.tour("peint", [[0.034, 0, BLEU, true], [0.037, 0.072, BLEU, true], [0.038, 0.078, FERG, true], [0.034, 0.078, FERG, true], [0.031, 0.012, BLEU, true], [0, 0.012, BLEU]], { segs: 14 });
    F.tube("peint", lisser([[0.036, 0.02, 0, 0.006], [0.058, 0.03, 0, 0.006], [0.058, 0.058, 0, 0.006], [0.037, 0.064, 0, 0.006]], 3), { c: BLEU, cotes: 5 });
    for (const [a, h] of [[0.6, 0.03], [2.1, 0.05], [3.6, 0.022], [4.9, 0.056]]) F.boule("peint", 0.004, { x: Math.cos(a) * 0.036, y: h, z: Math.sin(a) * 0.036, c: EMAIL, segs: 4 });
    liquideTour(L, 0.031, 0.033, 0.055, "#2a170c");
    F.sors();
    L.sors();
    return 0.012 * TASSE;
  }),
  verreEau: () => tailler((F, L) => V.grandVerre(F, L, { s: S_V })),
  // La bouteille du barman : du verre brun, une étiquette toute simple (dans le vrai saloon, elle n'en a pas ; ici, elle doit se lire de loin).
  bouteilleBrune: () => tailler((F) => { V.bouteille(F, { s: S_V, verre: "#7a4418", bande: "#5a2a14" }); }),
  bouteilleBiere: () => tailler((F) => { V.bouteille(F, { s: S_V * 0.92, verre: "#3a2c12", bande: "#2f4a7a" }); }),
  bouteilleSalse: () => tailler((F) => { V.bouteille(F, { s: S_V * 0.88, verre: "#7a3e18", etiquette: "#f0e6cc", bande: "#c8392c", bouchon: "#c9cdd1" }); }),
  // La cafetière de fer émaillé bleu, qui reste sur le poêle. Son bec est à l'ouest (x négatif) : elle verse vers le comptoir.
  cafetiere: () => tailler((F) => {
    F.tour("peint", [[0.062, 0, BLEU, true], [0.068, 0.02, BLEU], [0.074, 0.11, BLEU], [0.056, 0.16, BLEU, true], [0.034, 0.17, FERG, true], [0.034, 0.18, FERG], [0.012, 0.19, "#2b2c30"], [0.016, 0.205, "#2b2c30"], [0, 0.207, "#2b2c30"]], { segs: 16 });
    F.tube("peint", [[-0.06, 0.07, 0, 0.012], [-0.1, 0.13, 0, 0.008], [-0.118, 0.15, 0, 0.007]], { c: BLEU, cotes: 6 });
    F.tube("peint", lisser([[0.068, 0.045, 0, 0.008], [0.11, 0.07, 0, 0.008], [0.11, 0.13, 0, 0.008], [0.058, 0.155, 0, 0.008]], 3), { c: "#2b2c30", cotes: 5 });
    for (const [a, h] of [[0.9, 0.05], [2.4, 0.09], [3.9, 0.04], [5.2, 0.12], [1.7, 0.13]]) F.boule("peint", 0.006, { x: Math.cos(a) * 0.072, y: h, z: Math.sin(a) * 0.072, c: EMAIL, segs: 4 });
  }),
  // La cruche de grès de l'eau, épaules brunes.
  cruche: () => tailler((F) => {
    F.tour("mat", [[0.06, 0, "#d8cfb4", true], [0.075, 0.07, "#d8cfb4"], [0.07, 0.15, "#7a4a24"], [0.03, 0.2, "#7a4a24"], [0.026, 0.23, "#7a4a24", true], [0.03, 0.235, "#6a3e1e", true], [0, 0.235, "#3a2414"]], { segs: 14 });
    F.tube("mat", lisser([[0.026, 0.215, 0, 0.009], [0.075, 0.2, 0, 0.009], [0.07, 0.14, 0, 0.009]], 3), { c: "#7a4a24", cotes: 5 });
  }),
  piece: () => tailler((F) => { F.tour("laiton", [[0.02, 0, "#c9a14e", true], [0.02, 0.004, "#e3c46a", true], [0, 0.0045, "#e8cc76"]], { segs: 14 }); }),
  assiette: () => tailler((F) => {
    F.tour("peint", [[0.05, 0, EMAIL, true], [0.1, 0.008, EMAIL], [0.14, 0.024, EMAIL, true], [0.146, 0.027, BLEU, true], [0.136, 0.027, BLEU, true], [0.1, 0.012, EMAIL], [0, 0.01, EMAIL]], { segs: 22 });
  }),
  ragout: () => tailler((F, L) => {
    L.tour("mat", [[0.098, 0, "#5e3016", true], [0.09, 0.016, "#6e3a1c"], [0.06, 0.036, "#7a4220"], [0, 0.044, "#7a4220"]], { segs: 16 });
    for (const [x, z, c] of [[-0.04, 0.02, "#e6b65a"], [0.03, -0.03, "#d9702c"], [0.045, 0.035, "#e6b65a"], [-0.01, -0.05, "#d9702c"], [0.0, 0.0, "#8a4a26"], [-0.055, -0.02, "#e6b65a"]]) L.boule("mat", 0.016, { x, y: 0.03 - Math.hypot(x, z) * 0.18, z, c, segs: 5 });
    return 0.01;
  }),
  haricots: () => tailler((F, L) => {
    L.tour("mat", [[0.1, 0, "#7a2818", true], [0.092, 0.012, "#8e2f1e"], [0.05, 0.026, "#8e2f1e"], [0, 0.03, "#8e2f1e"]], { segs: 16 });
    for (let k = 0; k < 14; k += 1) { const a = k * 2.4, r = 0.02 + ((k * 37) % 7) * 0.01; L.boule("mat", 0.011, { x: Math.cos(a) * r, y: 0.024 - r * 0.12, z: Math.sin(a) * r, c: k % 3 ? "#a23a26" : "#c8583a", sx: 1.4, segs: 4 }); }
    for (const [x, z, a] of [[-0.035, 0.03, 0.4], [0.04, -0.01, -0.7]]) L.boite("mat", 0.05, 0.012, 0.022, { x, y: 0.03, z, ry: a, c: "#e8b8a0", ch: 0.003 });
    return 0.01;
  }),
  pain: () => tailler((F) => { F.boite("mat", 0.085, 0.028, 0.06, { c: "#d8b070", ch: 0.008 }); F.boite("mat", 0.075, 0.004, 0.05, { y: 0.015, c: "#f0dcb0", ch: 0.002 }); }),
  fourchette: () => tailler((F) => {
    F.boite("fer", 0.012, 0.004, 0.13, { z: -0.02, c: "#b9c0c6", ch: 0.001 });
    for (const x of [-0.008, 0, 0.008]) F.boite("fer", 0.003, 0.003, 0.05, { x, z: 0.065, c: "#b9c0c6", ch: 0 });
    F.boite("fer", 0.022, 0.004, 0.012, { z: 0.042, c: "#b9c0c6", ch: 0.001 });
  }),
  couteau: () => tailler((F) => {
    F.boite("bois", 0.014, 0.008, 0.08, { z: -0.05, c: "#3a2214", ch: 0.002 });
    F.boite("fer", 0.016, 0.003, 0.1, { z: 0.04, c: "#c9cfd4", ch: 0.001 });
  }),
  goutteEau: () => tailler((F) => F.boule("peint", 0.014, { c: "#bfe3ea", segs: 5 })),
  goutteBrune: () => tailler((F) => F.boule("peint", 0.011, { c: "#3a2410", segs: 5 })),
  // Un filet qui tombe : un mètre de haut, qu'on étire à la mesure.
  filet: () => tailler((F) => { F.tour("peint", [[0.006, 0, "#c47a22"], [0.006, 1, "#c47a22"]], { segs: 6 }); }),
  filetEau: () => tailler((F) => { F.tour("peint", [[0.13, 0, "#a9d6e2"], [0.1, 0.5, "#c4e6ee"], [0.085, 1, "#d6f0f4"]], { segs: 12 }); }),
};
/* Ce qui verse : où est son bec quand elle est debout (dans son repère, x vers l'ouest négatif), et de combien on la penche pour verser.
   Ce qui reçoit : sa hauteur, son fond, la hauteur du liquide quand il est plein. */
// Mesurés à la première verse : celles de la vaisselle (vaisselle.js), ramenées à la taille du modèle avant qu'on le grossisse.
let mesures = null;
const mesure = (m, k = S_V) => ({ haut: m.haut * k, fond: m.fond * k, liquide: m.liquide * k });
const MESURES = () => (mesures ??= {
  verseurs: { bouteilleBrune: { bec: [0, V.hauteurBouteille("haute", S_V)], pente: 2.05 }, bouteilleBiere: { bec: [0, V.hauteurBouteille("haute", S_V * 0.92)], pente: 2.0 }, cruche: { bec: [-0.026, 0.235], pente: 1.55 }, cafetiere: { bec: [-0.118, 0.15], pente: 0.95 } },
  verres: { petitVerre: mesure(V.GOBELET), chope: mesure(V.CHOPE), tasse: mesure({ haut: 0.078, fond: 0.012, liquide: 0.055 }, TASSE), verreEau: mesure(V.GRAND), bouteilleSalse: { haut: V.hauteurBouteille("haute", S_V * 0.88), fond: 0, liquide: 0 } },
});
const tourne = ([x, y], th) => [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];
const modeles = new Map();
function objet(nom) {
  if (!modeles.has(nom)) modeles.set(nom, MODELES[nom]());
  const g = modeles.get(nom).clone();
  g.scale.setScalar(GROS);
  g.userData.liquide = g.getObjectByName("liquide") || null;
  return g;
}

// Les notes du piano : un dessin d'encre, comme les notes du danseur dans le Kafmonde.
let texNote = null;
function note() {
  if (!texNote) {
    const t = document.createElement("canvas");
    t.width = t.height = 64;
    const g = t.getContext("2d");
    g.font = "900 50px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 6;
    g.strokeStyle = "#f6ead6";
    g.strokeText("♪", 32, 34);
    g.fillStyle = "#241610";
    g.fillText("♪", 32, 34);
    texNote = new THREE.CanvasTexture(t);
    texNote.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texNote, transparent: true, depthWrite: false }));
  s.scale.setScalar(0.34);
  s.layers.set(1);
  return s;
}

/* Les dessins en main qui manquent au Kafmonde 2D : le café de fer et le verre d'eau du saloon, une fourchette et sa bouchée, et une main vide qui tient
   (le barman et la serveuse lèvent le bras ; ce qu'ils portent est en 3D). Les verres eux-mêmes sont ceux de saloon-carte.js. */
let dessinsPrets = false;
function definirDessins() {
  const Art = window.WorldArt;
  if (dessinsPrets || !Art?.defineDrinks) return;
  dessinsPrets = true;
  Art.defineDrinks({
    "cafe-fer": { glass: "enamel", body: BLEU, rim: "#c9cdd1" },
    "eau-verre": { glass: "tumbler", body: "#a6cfd9" },
    bouchee: { glass: "fourchette" },
    rien: { glass: "rien" },
  }, {
    rien() {},
    fourchette(ctx, s, level) {
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = "#1f1226";
      ctx.lineWidth = 1.1;
      ctx.fillStyle = "#c2c9cf";
      ctx.beginPath();
      ctx.roundRect(-0.9, -10, 1.8, 10, 0.9);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2.4, -15.5);
      ctx.lineTo(-2.4, -11.5);
      ctx.quadraticCurveTo(-2.2, -9.6, 0, -9.6);
      ctx.quadraticCurveTo(2.2, -9.6, 2.4, -11.5);
      ctx.lineTo(2.4, -15.5);
      ctx.moveTo(0, -15.5);
      ctx.lineTo(0, -10);
      ctx.lineWidth = 1.3;
      ctx.stroke();
      if (level > 0.05) {
        ctx.fillStyle = "#7a4220";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, -15.6, 3.2, 2.5, 0.2, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e6b65a";
        ctx.beginPath();
        ctx.arc(1.2, -16.4, 1, 0, TAU);
        ctx.fill();
      }
    },
  });
}

/* ---------------------------------------------------------------------------------------- le module
   o : scene (la ville), perso, corps, vue, camera, solides (ceux de la ville), dire (le bandeau de main.js). */
export function creerEnvies(o) {
  const { scene: ville, perso, corps, vue, camera, solides: solidesVille, dire } = o;
  definirDessins();
  const moi = perso.person;
  let monde = null, mondeVu = undefined, lieux = [], lieuProche = null, horloge = 0, ivresse = 0, maintenant = 0;
  const actes = [];
  let tenu = null;          // { x, y, z, regard: [x, z] } : là où l'on tient le perso, et ce qu'il regarde
  let assis = null;         // le siège qu'on occupe
  const geste = { boisson: null, gorgee: -1, niveau: 1, table: false, penche: 0 };
  const armes = new Set();  // les figurants qui ont le bras levé
  let enAttente = null;     // un plat commandé au comptoir, à servir à table
  let cadre = null, avantCadre = null;
  const vides = [];         // ce qui reste sur le comptoir et les tables : { g, x, z, depuis, monde }
  // Les notes qui montent du piano ; qui joue, et quand, c'est pianistes.js (PIANO).
  let piano = { notes: [], prochaine: 0 };

  const sceneDu = () => (monde ? monde.scene : ville);
  const solidesDu = () => (monde ? monde.solides : solidesVille);
  const poser = (g, x, y, z, ry = 0) => { g.position.set(x, y, z); g.rotation.set(0, ry, 0); sceneDu().add(g); return g; };
  const ote = (g) => { if (g?.parent) g.parent.remove(g); };
  const remplir = (g, k) => { const l = g?.userData.liquide; if (l) { l.visible = k > 0.02; l.scale.set(1, Math.max(0.02, k), 1); } };

  // ------------------------------------------------------------------------------------ les bulles : ce que disent le barman, la serveuse, le pianiste
  const bulles = [];
  function bulle(texte, ou, duree = 2.6) {
    const el = document.createElement("div");
    el.className = "bulle-envie";
    el.textContent = texte;
    document.body.append(el);
    // Une seule bulle par personne : la nouvelle remplace l'ancienne.
    for (const b of bulles) if (b.ou === ou) b.fin = 0;
    bulles.push({ el, ou, fin: horloge + duree });
  }
  const vp = new THREE.Vector3();
  function majBulles() {
    for (let i = bulles.length - 1; i >= 0; i -= 1) {
      const b = bulles[i];
      const ou = typeof b.ou === "function" ? b.ou() : b.ou;
      if (horloge > b.fin || !ou) { b.el.remove(); bulles.splice(i, 1); continue; }
      vp.set(ou[0], ou[1], ou[2]).project(camera);
      const vu = vp.z < 1 && Math.abs(vp.x) < 1.1 && Math.abs(vp.y) < 1.1;
      b.el.style.opacity = vu ? String(Math.min(1, (b.fin - horloge) / 0.3)) : "0";
      b.el.style.left = `${((vp.x + 1) / 2) * innerWidth}px`;
      b.el.style.top = `${((1 - vp.y) / 2) * innerHeight}px`;
    }
  }
  const teteDe = (q) => () => (q ? [q.xc, q.yc + 1.45, q.zc] : null);

  // ------------------------------------------------------------------------------------ le menu
  const menuEl = document.createElement("div");
  menuEl.className = "menu-envie";
  menuEl.hidden = true;
  document.body.append(menuEl);
  const menu = { ouvert: false, choix: 0, articles: [], quand: null, boutons: [] };
  // L'icône d'un article : son verre ou son plat, dessiné par le Kafmonde (comme sur la carte du bar en 2D).
  function icone(id) {
    const c = document.createElement("canvas");
    c.width = c.height = 80;
    const g = c.getContext("2d");
    g.scale(3, 3);
    try { window.WorldArt?.drawDrink(g, id, 13.3, 24.5, 1, 0, 1); } catch {}
    return c;
  }
  function ouvrirMenu(titre, sousTitre, articles, quand) {
    menu.ouvert = true;
    menu.choix = 0;
    menu.articles = articles;
    menu.quand = quand;
    menuEl.replaceChildren();
    const tete = document.createElement("div");
    tete.className = "tete";
    const h = document.createElement("strong");
    h.textContent = titre;
    const s = document.createElement("span");
    s.textContent = sousTitre;
    tete.append(h, s);
    const ul = document.createElement("ul");
    menu.boutons = articles.map((a, i) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      const texte = document.createElement("span");
      texte.className = "texte";
      const nom = document.createElement("strong");
      nom.textContent = `${i + 1}. ${a.nom}`;
      const det = document.createElement("small");
      det.textContent = a.detail;
      texte.append(nom, det);
      const prix = document.createElement("span");
      prix.className = "prix";
      prix.textContent = a.prix ? `${a.prix} KP` : "gratuit";
      b.append(icone(a.dessin), texte, prix);
      b.addEventListener("click", () => { menu.choix = i; choisir(); });
      b.addEventListener("pointerenter", () => { menu.choix = i; marquer(); });
      li.append(b);
      ul.append(li);
      return b;
    });
    const pied = document.createElement("small");
    pied.className = "pied";
    pied.textContent = "↑ ↓ choisir · F ou Entrée commander · Échap laisser";
    menuEl.append(tete, ul, pied);
    menuEl.hidden = false;
    marquer();
  }
  function marquer() { menu.boutons.forEach((b, i) => b.classList.toggle("choisi", i === menu.choix)); }
  function fermerMenu() { menu.ouvert = false; menuEl.hidden = true; }
  function choisir() {
    const a = menu.articles[menu.choix], quand = menu.quand;
    fermerMenu();
    if (a && quand) quand(a);
  }

  // Le clavier : le menu prend les flèches et F tant qu'il est ouvert ; assis, une flèche fait se lever ; une envie qui nous tient se lâche à la première flèche.
  const FLECHES = new Set(["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"]);
  addEventListener("keydown", (e) => {
    const k = e.key;
    if (menu.ouvert) {
      if (k === "ArrowDown" || k === "ArrowUp") { menu.choix = (menu.choix + (k === "ArrowDown" ? 1 : -1) + menu.articles.length) % menu.articles.length; marquer(); }
      else if ((k === "Enter" || k.toLowerCase() === "f") && !e.repeat) choisir();
      else if (k === "Escape" || k === "Backspace") fermerMenu();
      else if (/^[1-9]$/.test(k) && Number(k) <= menu.articles.length) { menu.choix = Number(k) - 1; choisir(); }
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    if (FLECHES.has(k) && !e.repeat) lacher();
  }, true);

  // ------------------------------------------------------------------------------------ les scènes : des étapes qui se suivent, chacune une durée ou une condition
  function jouer(nom, etapes, annule = null) {
    const a = { nom, etapes, i: 0, t: 0, parti: false, annule, fini: false };
    actes.push(a);
    return a;
  }
  function derouler(a, dt) {
    let pas = dt;
    while (a.i < a.etapes.length && !a.fini) {
      const e = a.etapes[a.i];
      if (!a.parti) { a.parti = true; a.t = 0; e.debut?.(); }
      a.t += pas;
      pas = 0;
      const k = e.duree ? Math.min(1, a.t / e.duree) : 1;
      e.joue?.(k, dt);
      const fini = e.duree !== undefined ? a.t >= e.duree : e.jusqua ? e.jusqua() : true;
      if (!fini) return;
      e.fin?.();
      a.i += 1;
      a.parti = false;
    }
    a.fini = true;
  }
  const enCours = (nom) => actes.some((a) => a.nom === nom && !a.fini);
  function arreter(nom) {
    for (const a of actes) if (!a.fini && (!nom || a.nom === nom)) { a.fini = true; a.annule?.(); }
  }

  // ------------------------------------------------------------------------------------ tenir le perso, le faire regarder, s'asseoir
  function tenir(x, y, z, regard) { tenu = { x, y, z, regard }; }
  const droiteCamera = new THREE.Vector3();
  function regarder(fx, fz) {
    // Le dessin ne regarde qu'à gauche ou à droite de l'écran : on choisit le côté où se trouve ce qu'il regarde.
    camera.getWorldDirection(droiteCamera);
    const l = fx * -droiteCamera.z + fz * droiteCamera.x;
    if (Math.abs(l) > 0.08) moi.body.d = l > 0 ? 1 : -1;
  }
  // Lâcher : assis, on se lève ; au comptoir, on laisse la commande en plan ; une gorgée en cours, on repose le verre.
  function lacher() {
    if (!tenu) return;
    if (assis) { seLever(); return; }
    arreter("service");
    arreter("boire");
    arreter("geste");
    tenu = null;
    finCadre();
  }
  function asseoir(s, apres = null) {
    arreter("geste");
    // Le sol où l'on était debout : l'ombre y reste quand on s'assoit.
    s.sol = corps.y;
    assis = s;
    // Sur une chaise ou un banc, le dessin passe devant le dossier (perso.js) ; le tabouret du piano n'en a pas.
    corps.dossier = s.dossier ? { fx: s.fx, fz: s.fz, ...s.dossier } : null;
    const de = { x: corps.x, z: corps.z, y: corps.y };
    jouer("asseoir", [{
      duree: 0.28,
      joue: (k) => {
        const kk = doux(k);
        tenir(de.x + (s.x - de.x) * kk, de.y + (s.y - de.y) * kk, de.z + (s.z - de.z) * kk, [s.fx, s.fz]);
      },
      fin: () => { moi.body.sit = true; apres?.(); },
    }]);
    if (s.table && monde?.envies) cadrer(Math.min(vue.distance, 11.5), 0.5);
  }
  function seLever() {
    const s = assis;
    assis = null;
    moi.body.sit = false;
    corps.dossier = null;
    geste.boisson = null;
    geste.penche = 0;
    arreter("table");
    arreter("manger");
    arreter("boire");
    arreter("piano");
    // À une table, on recule ; sur un banc, on fait un pas devant soi.
    const sens = s.table || s.piano ? -1 : 1;
    const x = s.x + s.fx * 0.52 * sens, z = s.z + s.fz * 0.52 * sens;
    const y = solSous(solidesDu(), x, z, s.y);
    Object.assign(corps, { x, z, y, yVu: y, solVu: y, solY: y, vx: 0, vy: 0, vz: 0 });
    tenu = null;
    finCadre();
    // Du tabouret : le piano se tait, le pianiste dont c'est le tour ne tardera pas.
    if (s.piano) joueurAuPiano(false);
    if (s.table) serveuseRepart();
  }

  // Le cadrage d'une envie : la caméra s'approche un peu le temps qu'elle dure, puis revient où elle était.
  function cadrer(distance, tangage, lacet = null) {
    if (!avantCadre) avantCadre = { distance: vue.distance, tangage: vue.tangage };
    cadre = { distance, tangage };
    if (lacet !== null) {
      let e = lacet - vue.lacetVise;
      e = Math.atan2(Math.sin(e), Math.cos(e));
      if (Math.abs(e) > 0.2) vue.lacetVise += e;
    }
  }
  function finCadre() { cadre = null; }
  function majCadre(dt) {
    const k = 1 - Math.exp(-dt * 2.2);
    if (cadre) {
      vue.distance += (cadre.distance - vue.distance) * k;
      vue.tangage += (cadre.tangage - vue.tangage) * k;
    } else if (avantCadre) {
      vue.distance += (avantCadre.distance - vue.distance) * k;
      vue.tangage += (avantCadre.tangage - vue.tangage) * k;
      if (Math.abs(vue.distance - avantCadre.distance) < 0.05) avantCadre = null;
    }
  }

  // ------------------------------------------------------------------------------------ ce qui se passe au saloon
  const S = () => monde?.envies;
  const zServi = (z) => borne(z, S().comptoir.z0, S().comptoir.z1);
  function armer(q, oui) {
    if (!q?.f.person) return;
    if (oui) armes.add(q);
    else { armes.delete(q); q.f.person.drink = null; }
  }
  /* Ce que porte un figurant : au bout de son bras levé, c'est-à-dire du côté de l'écran où regarde son dessin, un peu devant lui ;
     à hauteur de main, ou juste au-dessus du comptoir pour le barman (sa main est plus bas que le plateau). */
  const dirCam = new THREE.Vector3();
  function enMain(q, g, haut = 0.62, minY = 0) {
    const f = q.pilote?.face;
    let ux = 0, uz = 0;
    if (f) { const dx = f[0] - q.xc, dz = f[1] - q.zc, n = Math.hypot(dx, dz) || 1; ux = dx / n; uz = dz / n; }
    camera.getWorldDirection(dirCam);
    const n = Math.hypot(dirCam.x, dirCam.z) || 1, rx = -dirCam.z / n, rz = dirCam.x / n, d = q.f.person?.body.d || 1;
    g.position.set(q.xc + ux * 0.1 + rx * d * 0.34, Math.max(q.yc + haut, minY), q.zc + uz * 0.1 + rz * d * 0.34);
  }
  function mener(q, x, z, face, vit = 1.7) { q.pilote = { x, z, face, vit, la: false }; }
  function liberer(q) { if (q) { q.pilote = null; armer(q, false); } }

  // Le comptoir : la commande. Le barman va chercher de quoi servir, verse, fait glisser ; on attrape, on boit.
  function auComptoir() {
    ouvrirMenu("Saloon d'Armadillo", "Au comptoir", CARTE, (a) => commanderAuComptoir(a));
  }
  function commanderAuComptoir(a) {
    const barman = S().barman;
    if (a.plat) {
      enAttente = a;
      bulle(auHasard(["Assieds-toi. Sally te l'apporte.", "Va t'asseoir, ça arrive."]), teteDe(barman));
      dire(a.nom, "Va t'asseoir à une table : on te l'apporte.");
      return;
    }
    if (a.ivresse > 0.2 && ivresse > 2.2) { bulle(auHasard(["T'as ton compte, l'ami. Un café ?", "Plus pour toi. De l'eau, à la rigueur."]), teteDe(barman), 3); return; }
    servirAuComptoir(a);
  }
  function servirAuComptoir(a) {
    const s = S(), C = s.comptoir, barman = s.barman;
    arreter("debarrasser");
    const zp = zServi(corps.z), xp = corps.x;
    const zPrise = a.prise === "cafe" ? C.cafe[1] : a.prise === "biere" ? C.biere : C.rye;
    const xPrise = a.prise === "cafe" ? C.cafe[0] : C.xEtagere;
    const facePrise = a.prise === "cafe" ? [s.poele.x, s.poele.z] : [6, zPrise];
    let zVerse = zp + borne(borne(zPrise, C.z0, C.z1) - zp, -2.2, 2.2);
    if (Math.abs(zVerse - zp) < 0.5) zVerse = zp;
    // Le contenant : un verre que l'on remplit, ou la bouteille elle-même (la salsepareille se sert bouchée).
    const verseOk = Boolean(a.source);
    const nomSource = a.source || a.contenant;
    let source = null, verre = null, filet = null, piece = null, gardeCafetiere = null;
    tenir(xp, corps.y, corps.z, [1, 0]);
    regarder(1, 0);
    /* On voit le comptoir de face, un peu de côté vers là où le barman va verser, et d'assez haut pour voir le dessus du comptoir par-dessus la tête du perso :
       le verre glisse en travers de l'image. */
    cadrer(Math.min(vue.distance, 7.4), 0.6, Math.PI / 2 + (zVerse < zp ? -0.3 : 0.3));
    const fond = () => { ote(source); ote(verre); ote(filet); ote(piece); if (gardeCafetiere) gardeCafetiere.visible = true; liberer(barman); };
    jouer("service", [
      {
        duree: 0.5,
        debut: () => {
          if (a.prix) piece = poser(objet("piece"), C.xVerre - 0.08, C.yDessus, zp + 0.1);
          bulle(auHasard(a.dit), teteDe(barman));
          mener(barman, xPrise, zPrise, facePrise, 1.9);
        },
      },
      { jusqua: () => barman.pilote?.la },
      {
        duree: 0.45,
        debut: () => {
          if (a.prise === "cafe" && cafetiere) { gardeCafetiere = cafetiere; cafetiere.visible = false; }
          source = objet(nomSource);
          sceneDu().add(source);
          armer(barman, true);
        },
        joue: () => enMain(barman, source, 0.62, C.yDessus + 0.04),
      },
      { debut: () => mener(barman, C.xBarman, zVerse, [0, zVerse], 1.9), joue: () => enMain(barman, source, 0.62, C.yDessus + 0.04), jusqua: () => barman.pilote?.la },
      /* Il pose un verre au fond du comptoir, et verse. La bouteille est à côté du verre (au sud) et se penche vers lui, de profil pour la caméra ; un filet tombe, le verre monte.
         Vue de la salle, d'en haut, la bouteille passe devant le visage du barman : c'est lui qui la tient. */
      ...(verseOk ? [
        {
          duree: 0.35,
          debut: () => { verre = objet(a.contenant); sceneDu().add(verre); remplir(verre, 0); },
          joue: (k) => { verre.position.set(C.xVerse, C.yDessus + 0.12 * (1 - doux(k)), zVerse); enMain(barman, source, 0.62, C.yDessus + 0.04); },
        },
        {
          duree: a.contenant === "tasse" ? 1.8 : 1.55,
          debut: () => {
            filet = objet("filet");
            teinte(filet, { cafe: "#2a170c", eau: "#bfe3ea", biere: "#d9a441" }[a.id] || "#c47a22");
            sceneDu().add(filet);
            filet.visible = false;
            source.userData.main = source.position.clone();
          },
          joue: (k) => {
            /* On part de la main, on penche, ça coule, on redresse. La bouteille tourne autour de son pied, vers le nord (z négatif) :
               on place le pied pour que le bec tombe juste au-dessus du bord du verre. bec : [vers le verre, en haut], dans le repère de la bouteille. */
            const B = MESURES().verseurs[nomSource], R = MESURES().verres[a.contenant], bec = [B.bec[0] * GROS, B.bec[1] * GROS];
            const G = { x: C.xVerse, y: C.yDessus, z: zVerse };
            const aller = doux(borne(k / 0.2, 0, 1)) * (1 - doux(borne((k - 0.88) / 0.12, 0, 1)));
            const pente = doux(borne((k - 0.1) / 0.18, 0, 1)) * (1 - doux(borne((k - 0.78) / 0.14, 0, 1)));
            const th = pente * B.pente;
            const cible = [G.z - 0.006, G.y + R.haut * GROS + 0.035];
            const [bz, by] = tourne(bec, th), [pz, py] = tourne(bec, B.pente);
            const m = source.userData.main;
            // Le pied est placé pour que, tout à fait penchée, le bec tombe au-dessus du verre.
            const pied = [cible[0] - pz, cible[1] - py];
            source.position.set(m.x + (G.x - m.x) * aller, m.y + (pied[1] - m.y) * aller, m.z + (pied[0] - m.z) * aller);
            // Le bec (x négatif du modèle) tourné vers le nord, puis penché vers lui.
            source.rotation.set(-th, -Math.PI / 2, 0, "XYZ");
            const coule = pente > 0.92 && k < 0.8;
            filet.visible = coule;
            const niveau = borne((k - 0.28) / 0.5, 0, 1);
            remplir(verre, niveau);
            if (coule) {
              const y0 = G.y + (R.fond + R.liquide * niveau * 0.92) * GROS;
              const y1 = source.position.y + by;
              filet.position.set(G.x, y0, source.position.z + bz);
              filet.scale.set(GROS, Math.max(0.01, y1 - y0), GROS);
            }
          },
          fin: () => { ote(filet); filet = null; source.rotation.set(0, 0, 0); remplir(verre, 1); },
        },
      ] : [
        { duree: 0.4, debut: () => { verre = source; source = null; }, joue: (k) => { const kk = doux(k), m = verre.position; verre.position.set(m.x + (C.xVerse - m.x) * kk, m.y + (C.yDessus - m.y) * kk, m.z + (zVerse - m.z) * kk); } },
      ]),
      // Il fait glisser le verre jusqu'à nous ; il ralentit et s'arrête juste devant.
      {
        duree: zVerse === zp ? 0.45 : 0.5 + Math.abs(zVerse - zp) / 1.9,
        debut: () => { if (source) enMain(barman, source, 0.62, C.yDessus + 0.04); armer(barman, false); },
        joue: (k) => { const kk = freine(k); verre.position.set(C.xVerse + (C.xVerre - C.xVerse) * kk, C.yDessus, zVerse + (zp - zVerse) * kk); verre.rotation.y = Math.PI + k * 0.6; },
        fin: () => {
          // Le barman ramasse la pièce en passant, et rapporte la bouteille.
          const b = source, p = piece, c = gardeCafetiere;
          source = piece = gardeCafetiere = null;
          ranger(b, p, zp, xPrise, zPrise, facePrise, c);
          boireAuComptoir(a, verre, zp);
          verre = null;
        },
      },
    ], fond);
  }
  // Le barman finit son service : la pièce, puis la bouteille à sa place.
  function ranger(bouteille, piece, zp, xPrise, zPrise, facePrise, cafetiereCachee) {
    const s = S(), C = s.comptoir, barman = s.barman;
    jouer("ranger", [
      { debut: () => { armer(barman, true); mener(barman, C.xBarman, zp, [0, zp], 1.5); }, joue: () => bouteille && enMain(barman, bouteille, 0.62, C.yDessus + 0.04), jusqua: () => barman.pilote?.la },
      { duree: 0.35, fin: () => ote(piece) },
      { debut: () => mener(barman, xPrise, zPrise, facePrise, 1.5), joue: () => bouteille && enMain(barman, bouteille, 0.62, C.yDessus + 0.04), jusqua: () => barman.pilote?.la },
      { duree: 0.35, fin: () => { ote(bouteille); if (cafetiereCachee) cafetiereCachee.visible = true; liberer(barman); } },
    ], () => { ote(bouteille); ote(piece); if (cafetiereCachee) cafetiereCachee.visible = true; liberer(barman); });
  }
  function teinte(g, c) {
    const col = new THREE.Color(c);
    g.traverse((m) => {
      if (!m.isMesh) return;
      const a = m.geometry.attributes.color;
      if (!a) return;
      m.geometry = m.geometry.clone();
      const b = m.geometry.attributes.color;
      for (let i = 0; i < b.count; i += 1) b.setXYZ(i, col.r, col.g, col.b);
    });
  }

  // Boire : on attrape le verre, une gorgée (ou trois), on le repose vide. Le verre vide reste là un moment.
  function boireAuComptoir(a, verre, zp) {
    const C = S().comptoir;
    let g = verre;
    const n = a.gorgees;
    const etapes = [
      { duree: 0.3, fin: () => { g.visible = false; geste.boisson = a.dessin; geste.niveau = 1; geste.gorgee = -1; } },
    ];
    for (let i = 0; i < n; i += 1) {
      etapes.push({ duree: 1.7, joue: (k) => { geste.gorgee = k; geste.niveau = 1 - (i + doux(borne((k - 0.25) / 0.5, 0, 1))) / n; }, fin: () => { geste.gorgee = -1; } });
      if (i + 1 < n) etapes.push({ duree: 1.1 });
    }
    etapes.push({
      duree: 0.35,
      fin: () => {
        geste.boisson = null;
        remplir(g, 0);
        g.visible = true;
        g.position.set(C.xVerre, C.yDessus, zp);
        vides.push({ g, x: C.xVerre, z: zp, depuis: horloge, monde, comptoir: true });
        g = null;
        effet(a);
        tenu = null;
        finCadre();
      },
    });
    jouer("boire", etapes, () => {
      // Lâché en route : on repose le verre tel quel.
      geste.boisson = null;
      if (g) { g.visible = true; g.position.set(C.xVerre, C.yDessus, zp); vides.push({ g, x: C.xVerre, z: zp, depuis: horloge, monde, comptoir: true }); }
      effet(a, 0.5);
    });
  }
  function effet(a, part = 1) {
    ivresse = Math.max(0, ivresse + a.ivresse * part);
    if (a.emote !== undefined) moi.emote = { e: a.emote, at: maintenant, until: maintenant + 1800 };
    else if (a.ivresse > 0.2) moi.emote = { e: 0, at: maintenant, until: maintenant + 1600 };
    const etat = ivresse > 1.6 ? "La salle tangue. Un café, peut-être." : ivresse > 0.95 ? "Le plancher bouge un peu." : ivresse > 0.3 && a.ivresse > 0 ? "Une douce chaleur." : "";
    dire(a.nom, [a.apres, etat].filter(Boolean).join(" "));
  }

  // Le barman passe reprendre les verres vides, quand il n'a rien d'autre à faire.
  function debarrasser() {
    const s = S();
    if (!s || enCours("service") || enCours("ranger") || enCours("debarrasser")) return;
    const v = vides.find((q) => q.monde === monde && q.comptoir && horloge - q.depuis > 32);
    if (!v) return;
    const C = s.comptoir, barman = s.barman;
    jouer("debarrasser", [
      { debut: () => mener(barman, C.xBarman, v.z, [0, v.z], 1.2), jusqua: () => barman.pilote?.la },
      { duree: 0.5, fin: () => { for (const q of vides.filter((w) => w.monde === monde && w.comptoir && Math.abs(w.z - v.z) < 0.7)) { ote(q.g); vides.splice(vides.indexOf(q), 1); } bulle(auHasard(["Un autre ?", "Je reprends ça.", "Essuyer. Toujours essuyer."]), teteDe(barman), 2); } },
      { duree: 0.6, fin: () => liberer(barman) },
    ], () => liberer(barman));
  }

  // À table : la serveuse va au bout du comptoir, prend l'assiette (ou le verre), l'apporte, la pose devant nous.
  function aTable() {
    ouvrirMenu("Saloon d'Armadillo", "À table : Sally vous sert", CARTE, (a) => servirATable(a));
  }
  function placeATable(s) {
    const t = s.table, dx = s.x - t.x, dz = s.z - t.z, n = Math.hypot(dx, dz) || 1;
    const r = t.r * 0.52;
    return { x: t.x + (dx / n) * r, z: t.z + (dz / n) * r, y: t.y, ux: dx / n, uz: dz / n };
  }
  function servirATable(a) {
    const s = S(), sv = s.serveuse, sg = assis;
    if (!sg?.table) return;
    if (a.ivresse > 0.2 && ivresse > 2.2) { bulle("Le patron dit que non. Un café ?", teteDe(sv), 3); return; }
    enAttente = null;
    arreter("table");
    const pl = placeATable(sg);
    // Elle se tient à côté de nous, du côté de la salle.
    const cote = [-pl.uz, pl.ux];
    const debout = { x: sg.x + cote[0] * 0.62 + pl.ux * 0.1, z: sg.z + cote[1] * 0.62 + pl.uz * 0.1 };
    let porte = [];
    const fond = () => { for (const g of porte) ote(g); liberer(sv); };
    jouer("table", [
      { duree: 0.6, debut: () => bulle(auHasard(["J'arrive !", "Tout de suite.", "Ça vient, cowboy."]), teteDe(sv), 2) },
      { debut: () => mener(sv, 0.85, -6.15, [1.48, -5.9], 2.1), jusqua: () => sv.pilote?.la },
      {
        duree: 0.7,
        debut: () => {
          armer(sv, true);
          if (a.plat) {
            const as = objet("assiette"), mets = objet(a.plat), fo = objet("fourchette"), co = objet("couteau");
            porte = [as, mets, fo, co];
            if (a.plat === "ragout") porte.push(objet("pain"));
          } else {
            const v = objet(a.contenant);
            remplir(v, 1);
            porte = [v];
          }
          for (const g of porte) sceneDu().add(g);
        },
        joue: () => porterPlat(sv, porte),
      },
      { debut: () => mener(sv, debout.x, debout.z, [pl.x, pl.z], 1.8), joue: () => porterPlat(sv, porte), jusqua: () => sv.pilote?.la },
      {
        duree: 0.5,
        joue: (k) => {
          // Elle pose : l'assiette descend sur la table, les couverts de part et d'autre.
          const kk = doux(k), ry = Math.atan2(pl.ux, pl.uz);
          const px = -pl.uz, pz = pl.ux;
          porte.forEach((g, i) => {
            const de = g.userData.porte || [g.position.x, g.position.y, g.position.z];
            g.userData.porte = de;
            let x = pl.x, z = pl.z, y = pl.y + (i === 1 ? 0.014 : 0);
            if (i === 2) { x += px * 0.17 * GROS; z += pz * 0.17 * GROS; }
            if (i === 3) { x -= px * 0.17 * GROS; z -= pz * 0.17 * GROS; }
            if (i === 4) { x += (px * 0.07 - pl.ux * 0.15) * GROS; z += (pz * 0.07 - pl.uz * 0.15) * GROS; }
            g.position.set(de[0] + (x - de[0]) * kk, de[1] + (y + (i > 1 ? 0.001 : 0) - de[1]) * kk, de[2] + (z - de[2]) * kk);
            g.rotation.y = ry + (i === 4 ? 0.5 : 0);
          });
        },
        fin: () => {
          bulle(auHasard(a.dit), teteDe(sv), 2.6);
          armer(sv, false);
          for (const g of porte) delete g.userData.porte;
          const servi = porte;
          porte = [];
          if (a.plat) manger(a, servi);
          else boireATable(a, servi[0]);
        },
      },
      { duree: 0.6, fin: () => serveuseRepart() },
    ], fond);
  }
  function porterPlat(q, porte) {
    // Tenus sur la main levée, à hauteur d'épaule : l'assiette et ce qu'il y a dedans, les couverts dessus.
    porte.forEach((g, i) => { enMain(q, g, 0.74); if (i === 1) g.position.y += 0.014; if (i > 1) { g.position.y += 0.03; g.position.x += (i - 3) * 0.03; } });
  }
  function serveuseRepart() { const sv = S()?.serveuse; if (sv?.pilote) liberer(sv); }
  // Manger : une bouchée toutes les trois secondes, la fourchette quitte la table le temps de la porter à la bouche ; l'assiette se vide.
  function manger(a, servi) {
    const [assiette, mets, fourchette] = servi;
    const n = 4;
    const etapes = [{ debut: () => { geste.table = true; geste.boisson = "bouchee"; geste.niveau = 1; geste.gorgee = -1; } }];
    for (let i = 0; i < n; i += 1) {
      etapes.push({ duree: 0.9 });
      etapes.push({
        duree: 1.7,
        joue: (k) => {
          geste.gorgee = k;
          fourchette.visible = k > 0.95;
          const reste = 1 - (i + (k > 0.5 ? 1 : 0)) / n;
          mets.scale.set(0.55 + 0.45 * reste, Math.max(0.05, reste), 0.55 + 0.45 * reste);
          mets.visible = reste > 0.01;
        },
        fin: () => { geste.gorgee = -1; fourchette.visible = true; },
      });
    }
    etapes.push({ duree: 0.4, fin: () => { geste.boisson = null; geste.table = false; fourchette.position.lerp(assiette.position, 0.6); fourchette.position.y += 0.02; effet(a); } });
    for (const g of servi) vides.push({ g, x: g.position.x, z: g.position.z, depuis: horloge, monde, table: true });
    jouer("manger", etapes, () => { geste.boisson = null; geste.table = false; fourchette.visible = true; });
  }
  // Boire à table : le verre attend sur la table, et ne revient en main que le temps d'une gorgée (comme assis dans le Kafmonde).
  function boireATable(a, verre) {
    const n = a.gorgees + 1;
    const etapes = [{ debut: () => { geste.table = true; geste.boisson = a.dessin; geste.niveau = 1; geste.gorgee = -1; } }];
    for (let i = 0; i < n; i += 1) {
      etapes.push({ duree: 1.2 });
      etapes.push({
        duree: 1.7,
        joue: (k) => { geste.gorgee = k; verre.visible = !(k > 0.1 && k < 0.9); geste.niveau = 1 - (i + doux(borne((k - 0.25) / 0.5, 0, 1))) / n; remplir(verre, geste.niveau); },
        fin: () => { geste.gorgee = -1; verre.visible = true; },
      });
    }
    etapes.push({ duree: 0.3, fin: () => { geste.boisson = null; geste.table = false; remplir(verre, 0); effet(a); } });
    vides.push({ g: verre, x: verre.position.x, z: verre.position.z, depuis: horloge, monde, table: true });
    jouer("boire", etapes, () => { geste.boisson = null; geste.table = false; verre.visible = true; });
  }

  /* Le piano (pianistes.js) : on demande un air au pianiste. L'habituel reprend le sien, plus fort ; à la quatrième demande, il va bouder au comptoir,
     et le tabouret est libre. Le professeur passe à l'air suivant et dit lequel. */
  function auPiano() {
    const r = demanderAir(PIANO.ms);
    if (!r) return;
    piano.prochaine = 0;
    bulle(r.texte, teteDe(r.qui === "habituel" ? S().pianiste : S().pianiste2), r.reponse === "chasse" ? 3 : 2.6);
    // Un air repris : les notes repartent de plus belle.
    for (let k = 0; k < 5; k += 1) lancerNote(k * 0.12);
  }
  /* Où sont les deux pianistes, d'après l'état du piano : au piano (et ses mains jouent), en chemin, au comptoir (l'habituel, qui boude), dehors.
     Les chemins vont du tabouret au comptoir (le long du comptoir, jusqu'au trou entre deux buveurs, là où on le voit de loin) et aux battants
     (par l'allée de la serveuse, entre les tables). */
  const CHEMINS = {
    habituel: [[-4.4, -7.45], [-3.5, -6.6], [-0.7, -5.45], [0.15, -4.4], [0.2, -1.0], [0.72, -0.3]],
    second: [[-4.4, -7.45], [-3.7, -6.5], [-3.6, -2.4], [-3.4, 2.6], [-4.86, 4.12]],
  };
  function surChemin(ch, k) {
    let L = 0;
    for (let i = 1; i < ch.length; i += 1) L += Math.hypot(ch[i][0] - ch[i - 1][0], ch[i][1] - ch[i - 1][1]);
    let reste = borne(k, 0, 1) * L;
    for (let i = 1; i < ch.length; i += 1) {
      const l = Math.hypot(ch[i][0] - ch[i - 1][0], ch[i][1] - ch[i - 1][1]);
      if (reste <= l || i === ch.length - 1) { const u = l ? Math.min(1, reste / l) : 1; return [ch[i - 1][0] + (ch[i][0] - ch[i - 1][0]) * u, ch[i - 1][1] + (ch[i][1] - ch[i - 1][1]) * u]; }
      reste -= l;
    }
    return ch[ch.length - 1];
  }
  function placerPianistes() {
    const s = S();
    for (const qui of ["habituel", "second"]) {
      const q = qui === "habituel" ? s.pianiste : s.pianiste2;
      if (!q) continue;
      const o = ouEst(qui), ch = CHEMINS[qui];
      let absent = false;
      q.f.jeu = null;
      if (o.ou === "piano") {
        q.pilote = null;
        q.xc = ch[0][0];
        q.zc = ch[0][1];
        const g = gesteAuPiano(qui, PIANO.ms);
        // Les mains vont au clavier : là où il est, le long du piano (perso.js les place à l'écran, tenues.js les dessine).
        if (g) q.f.jeu = { ...g, clavier: s.piano.touches, long: [1, 0] };
      } else if (o.ou === "marche") {
        // Le long du chemin, de son bout (le tabouret, k = 0) à l'autre ; il regarde où il va.
        const k = o.vers === "piano" ? 1 - o.k : o.k, k2 = o.vers === "piano" ? k - 0.04 : k + 0.04;
        const [x, z] = surChemin(ch, k), [fx, fz] = surChemin(ch, k2);
        q.pilote = { x, z, face: [fx + (fx - x) * 10, fz + (fz - z) * 10], vit: 6, la: false };
      } else if (o.ou === "bar") {
        const [x, z] = ch[ch.length - 1];
        q.pilote = { x, z, face: [x + 1, z], vit: 1.2, la: false };
      } else absent = true;
      // Au comptoir, il boit (saloon-dedans.js lui met le verre en main) ; ailleurs, plus de verre.
      const boit = o.ou === "bar" ? "whisky" : null;
      if (q.boit !== boit) { q.boit = boit; if (!boit) q.f.person.drink = null; }
      if (absent !== Boolean(q.absent)) { q.absent = absent; q.f.montrer(!absent); q.vu = !absent; }
    }
    // Ce qu'ils disent en arrivant au piano : seulement si l'on est là pour l'entendre.
    while (PIANO.dits.length) { const d = PIANO.dits.shift(); bulle(d.texte, teteDe(d.qui === "habituel" ? s.pianiste : s.pianiste2), 2.6); }
  }
  function lancerNote(retard = 0) {
    const s = S();
    if (!s) return;
    const n = note();
    n.userData = { t: -retard, x: s.piano.touches[0] + (Math.random() - 0.5) * 0.9, z: s.piano.touches[1] + 0.1, vie: 2.2 + Math.random() * 0.8, phase: Math.random() * 6 };
    n.visible = false;
    sceneDu().add(n);
    piano.notes.push(n);
  }
  function majNotes(dt) {
    const s = S();
    // Les notes montent tant que quelqu'un joue : l'habituel en fait monter plus (il tape), le perso aussi.
    const qui = s && PIANO.qui;
    if (qui) {
      piano.prochaine -= dt;
      if (piano.prochaine <= 0) { lancerNote(); piano.prochaine = qui === "joueur" ? 0.45 : qui === "habituel" ? 0.7 + 0.5 * Math.random() : 1.3 + Math.random(); }
    }
    for (let i = piano.notes.length - 1; i >= 0; i -= 1) {
      const n = piano.notes[i], u = n.userData;
      u.t += dt;
      if (u.t > u.vie || n.parent !== sceneDu()) { ote(n); n.material.dispose(); piano.notes.splice(i, 1); continue; }
      if (u.t < 0) continue;
      const k = u.t / u.vie;
      n.visible = true;
      n.position.set(u.x + Math.sin(u.t * 2.2 + u.phase) * 0.14, 1.5 + k * 1.4, u.z);
      n.material.opacity = Math.min(1, u.t / 0.3) * (1 - doux(borne((k - 0.6) / 0.4, 0, 1)));
      n.material.rotation = Math.sin(u.t * 3 + u.phase) * 0.25;
    }
  }

  // Le crachoir : on vise. Après quelques verres, on vise moins bien.
  function auCrachoir(c) {
    const [cx, cz, h] = c;
    const de = [corps.x, corps.y + 0.92, corps.z];
    const rate = ivresse > 0.7 && Math.random() < 0.6;
    const vers = rate ? [cx + (Math.random() - 0.5) * 0.7, 0.01, cz + 0.3 + Math.random() * 0.3] : [cx, h - 0.02, cz];
    let g = null;
    tenir(corps.x, corps.y, corps.z, [cx - corps.x, cz - corps.z]);
    regarder(cx - corps.x, cz - corps.z);
    jouer("geste", [
      { duree: 0.35 },
      { duree: 0.55, debut: () => { g = objet("goutteBrune"); sceneDu().add(g); }, joue: (k) => g.position.set(de[0] + (vers[0] - de[0]) * k, de[1] + (vers[1] - de[1]) * k + Math.sin(Math.PI * k) * 0.35, de[2] + (vers[2] - de[2]) * k) },
      { duree: 0.2, fin: () => { ote(g); bulle(rate ? "Raté." : "Ding !", [cx, h + 0.35, cz], 1.4); tenu = null; } },
    ], () => { ote(g); tenu = null; });
  }

  // ------------------------------------------------------------------------------------ dehors : l'abreuvoir, le bec du château d'eau
  function aLAbreuvoir(ab) {
    const vx = ab.cx - corps.x, vz = ab.cz - corps.z;
    const gouttes = [];
    tenir(corps.x, corps.y, corps.z, [vx, vz]);
    regarder(vx, vz);
    const cote = moi.body.d || 1;
    jouer("geste", [
      { duree: 0.45, joue: (k) => { geste.penche = cote * 0.62 * doux(k); } },
      {
        duree: 1.6,
        debut: () => {
          // On se penche, on boit dans le creux des mains : l'eau éclabousse.
          for (let i = 0; i < 9; i += 1) { const g = objet("goutteEau"); g.userData = { t: -i * 0.14, vx: (Math.random() - 0.5) * 0.8, vz: (Math.random() - 0.5) * 0.8, vy: 1.1 + Math.random() * 0.8 }; g.visible = false; sceneDu().add(g); gouttes.push(g); }
        },
        joue: (k, dt) => {
          const bx = corps.x + vx * 0.55 / (Math.hypot(vx, vz) || 1), bz = corps.z + vz * 0.55 / (Math.hypot(vx, vz) || 1);
          for (const g of gouttes) {
            const u = g.userData;
            u.t += dt;
            if (u.t < 0) continue;
            g.visible = u.t < 0.55;
            g.position.set(bx + u.vx * u.t, ab.y + u.vy * u.t - 4.9 * u.t * u.t, bz + u.vz * u.t);
            if (u.t > 0.6) { u.t = -Math.random() * 0.2; }
          }
          geste.penche = cote * (0.62 + Math.sin(k * 14) * 0.05);
        },
        fin: () => { for (const g of gouttes) ote(g); },
      },
      { duree: 0.4, joue: (k) => { geste.penche = cote * 0.62 * (1 - doux(k)); }, fin: () => { geste.penche = 0; tenu = null; ivresse = Math.max(0, ivresse - 0.1); dire("L'abreuvoir", auHasard(["Glou. Tiède, mais ça passe.", "De l'eau. Presque propre.", "Le cheval d'à côté te regarde boire.", "L'eau, c'est pour les chevaux. Ils partageront."])); } },
    ], () => { for (const g of gouttes) ote(g); geste.penche = 0; tenu = null; });
  }
  function sousLeBec(b) {
    let colonne = null;
    const gouttes = [];
    tenir(b.x + 0.05, b.y, b.z + 0.05, [1, 0]);
    jouer("geste", [
      { duree: 0.3, debut: () => bulle("Tu tires la chaîne…", [b.x, b.y + 1.6, b.z], 1.2) },
      {
        duree: 2.4,
        debut: () => {
          colonne = objet("filetEau");
          poser(colonne, b.x, b.y, b.z);
          for (let i = 0; i < 12; i += 1) { const g = objet("goutteEau"); g.userData = { t: -i * 0.1, a: Math.random() * TAU, v: 0.8 + Math.random() * 0.9, vy: 1 + Math.random() }; sceneDu().add(g); gouttes.push(g); }
        },
        joue: (k, dt) => {
          // L'eau tombe du bec : la colonne s'allonge, éclabousse en bas, puis se tarit.
          const descend = borne(k / 0.12, 0, 1), tarit = borne((k - 0.82) / 0.18, 0, 1);
          const haut = b.yBec - b.y;
          // Elle descend du bec jusqu'au sol ; en se tarissant, elle s'amincit et sa queue tombe.
          colonne.scale.set(1 - tarit * 0.7, haut * descend * (1 - tarit) + 0.001, 1 - tarit * 0.7);
          colonne.position.y = b.yBec - haut * descend;
          for (const g of gouttes) {
            const u = g.userData;
            u.t += dt;
            g.visible = u.t > 0 && descend >= 1 && tarit < 0.8;
            if (u.t > 0.5) u.t = 0;
            g.position.set(b.x + Math.cos(u.a) * u.v * u.t, b.y + 0.05 + u.vy * u.t - 4.9 * u.t * u.t, b.z + Math.sin(u.a) * u.v * u.t);
          }
        },
        fin: () => { ote(colonne); for (const g of gouttes) ote(g); },
      },
      { duree: 0.2, fin: () => { tenu = null; const avant = ivresse; ivresse = 0; dire("Sous le bec du château d'eau", avant > 0.3 ? "L'eau des locomotives, froide. Ça dessoûle d'un coup." : "L'eau des locomotives, froide. Trempé, mais au frais."); moi.emote = { e: 5, at: maintenant, until: maintenant + 1500 }; } },
    ], () => { ote(colonne); for (const g of gouttes) ote(g); tenu = null; });
  }

  // ------------------------------------------------------------------------------------ les lieux d'envie du monde où l'on est
  const racineDe = (o) => { while (o.parent) o = o.parent; return o; };
  const vA = new THREE.Vector3(), vB = new THREE.Vector3();
  let abreuvoirs = null, bec = null;
  function dresserLieux() {
    const out = [];
    const racine = sceneDu();
    racine.updateMatrixWorld(true);
    // Les bancs et les chaises posés par l'atelier (pieces.js), dans ce monde-ci.
    for (const s of MONDE.sieges) {
      if (racineDe(s.parent) !== racine) continue;
      if (s.type === "banc") {
        s.parent.localToWorld(vA.set(s.a[0], s.y, s.a[1]));
        s.parent.localToWorld(vB.set(s.b[0], s.y, s.b[1]));
        const nx = -(vB.z - vA.z), nz = vB.x - vA.x, n = Math.hypot(nx, nz) || 1;
        out.push({ type: "banc", ax: vA.x, az: vA.z, bx: vB.x, bz: vB.z, y: vA.y, fx: nx / n, fz: nz / n });
      } else {
        s.parent.localToWorld(vA.set(s.x, s.y, s.z));
        s.parent.localToWorld(vB.set(s.x + Math.sin(s.a), s.y, s.z + Math.cos(s.a)));
        out.push({ type: "chaise", x: vA.x, z: vA.z, y: vA.y, fx: vB.x - vA.x, fz: vB.z - vA.z });
      }
    }
    // Les chaises du saloon, ses tables, le comptoir, le piano, les crachoirs.
    const s = S();
    if (s) {
      for (const c of s.sieges) if (!c.pris) out.push({ type: "chaise", x: c.x, z: c.z, y: c.y, fx: Math.sin(c.a), fz: Math.cos(c.a), table: c.table });
      out.push({ type: "comptoir" });
      out.push({ type: "piano" });
      for (const c of s.crachoirs) out.push({ type: "crachoir", c });
    }
    if (!monde) {
      if (!abreuvoirs) {
        // Les abreuvoirs : ceux que le plan connaît (devant les barres d'attache, le paddock, le saloon, les cours).
        abreuvoirs = solidesVille.filter((q) => q.nom?.startsWith("abreuvoir")).map((q) => {
          let long = 0, ux = 1, uz = 0;
          for (let i = 0; i < q.poly.length; i += 1) {
            const a = q.poly[i], b = q.poly[(i + 1) % q.poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (l > long) { long = l; ux = (b[0] - a[0]) / l; uz = (b[1] - a[1]) / l; }
          }
          const cx = q.poly.reduce((t, p) => t + p[0], 0) / q.poly.length, cz = q.poly.reduce((t, p) => t + p[1], 0) / q.poly.length;
          return { cx, cz, ux, uz, long, poly: q.poly, y: Math.min(q.y1, 0.7) - 0.02 };
        });
        // Le bec verseur du château d'eau, tourné vers la voie (decor.js) : on tire sa chaîne, on se met dessous.
        const [x, z] = P.versMonde(P.CHATEAU.x, P.CHATEAU.y), r = P.CHATEAU.r * P.ECHELLE;
        const bx = x - r - 2.5;
        bec = { x: bx, z, y: solSous(solidesVille, bx, z, 3), yBec: P.CHATEAU.pied + 4.6 - 0.9 };
      }
      for (const a of abreuvoirs) out.push({ type: "abreuvoir", a });
      out.push({ type: "bec", b: bec });
    }
    return out;
  }
  // Le plus proche de ce qui est à portée : sa distance, ce qu'on lit, ce que fait F.
  function examiner(l) {
    const x = corps.x, z = corps.z;
    switch (l.type) {
      case "chaise": {
        const d = Math.hypot(l.x - x, l.z - z);
        if (d > 0.78 || Math.abs(corps.y - (l.y - 0.58)) > 0.5) return null;
        return { d, texte: "F pour t'asseoir", faire: () => asseoir({ x: l.x, z: l.z, y: l.y, fx: l.fx, fz: l.fz, table: l.table, dossier: DOSSIER_CHAISE }, l.table && enAttente && !l.table.poker ? () => servirATable(enAttente) : l.table?.poker ? () => poker() : null) };
      }
      case "banc": {
        const ux = l.bx - l.ax, uz = l.bz - l.az, L = Math.hypot(ux, uz);
        const t = borne(((x - l.ax) * ux + (z - l.az) * uz) / (L * L), 0.22 / L, 1 - 0.22 / L);
        const px = l.ax + ux * t, pz = l.az + uz * t;
        const d = Math.hypot(px - x, pz - z);
        if (d > 0.75 || Math.abs(corps.y - (l.y - 0.45)) > 0.5) return null;
        return { d, texte: "F pour t'asseoir sur le banc", faire: () => asseoir({ x: px, z: pz, y: l.y, fx: l.fx, fz: l.fz, dossier: DOSSIER_BANC }) };
      }
      case "comptoir": {
        const C = S().comptoir;
        if (x < 0.2 || x > 1.08 || z < C.z0 - 0.25 || z > C.z1 + 0.25 || corps.y > 0.3) return null;
        return { d: Math.abs(x - C.xClient) * 0.5, texte: "F pour commander au bar", faire: auComptoir };
      }
      case "piano": {
        const p = S().piano;
        const d = Math.hypot(p.x - x, p.z + 0.35 - z);
        if (d > 1.1 || corps.y > 0.3) return null;
        // Quelqu'un joue : on lui demande un air. Le tabouret libre (personne ne vient ni ne s'en va) : on s'y assoit, et l'on joue.
        if (PIANO.qui && PIANO.qui !== "joueur") return { d, texte: PIANO.qui === "habituel" ? "F pour lui demander un autre air" : "F pour demander un air", faire: auPiano };
        if (!PIANO.qui && !PIANO.vient) return { d, texte: "F pour t'asseoir au piano", faire: () => asseoir({ x: p.x, z: p.z, y: p.y, fx: 0, fz: -1, piano: true }, () => joueurAuPiano(true)) };
        return null;
      }
      case "crachoir": {
        const [cx, cz] = l.c;
        const d = Math.hypot(cx - x, cz - z);
        if (d > 0.85 || d < 0.3 || corps.y > 0.3) return null;
        return { d: d + 0.3, texte: "F pour viser le crachoir", faire: () => auCrachoir(l.c) };
      }
      case "abreuvoir": {
        const a = l.a;
        const rx = x - a.cx, rz = z - a.cz;
        const le = rx * a.ux + rz * a.uz, tr = rx * -a.uz + rz * a.ux;
        if (Math.abs(le) > a.long / 2 + 0.2 || Math.abs(tr) > 1.0 || corps.y > 0.6) return null;
        return { d: Math.abs(tr) * 0.6, texte: "F pour boire à l'abreuvoir", faire: () => aLAbreuvoir({ ...a, cx: a.cx + a.ux * le, cz: a.cz + a.uz * le }) };
      }
      case "bec": {
        const b = l.b;
        const d = Math.hypot(b.x - x, b.z - z);
        if (d > 1.5 || Math.abs(corps.y - b.y) > 0.6) return null;
        return { d, texte: "F pour tirer la chaîne du château d'eau", faire: () => sousLeBec(b) };
      }
    }
    return null;
  }
  // Au poker de l'arrière-salle, une main perdue d'avance : on joue, on perd.
  function poker() {
    jouer("table", [
      { duree: 1.2, debut: () => bulle("Assieds-toi. La mise est de 1 KP.", [8.45, 1.6, -0.2], 2) },
      { duree: 2.4, debut: () => bulle(auHasard(["Full aux valets. Tu as perdu, de toute façon.", "Tu paies pour voir ? Non. Tu paies.", "Ne regarde pas mes manches."]), [8.45, 1.6, -0.2], 2.6) },
    ]);
  }

  // ------------------------------------------------------------------------------------ chaque image
  let cafetiere = null;
  function preparerMonde() {
    lieux = dresserLieux();
    cafetiere = null;
    const s = S();
    if (s) {
      // La cafetière sur le poêle : elle y est toujours, le barman la prend pour servir le café.
      cafetiere = poser(objet("cafetiere"), s.poele.x - 0.05, s.poele.y, s.poele.z - 0.1, 0.4);
      piano = { notes: [], prochaine: 0.5 };
    }
  }
  function changeDeMonde() {
    arreter();
    fermerMenu();
    actes.length = 0;
    tenu = null;
    if (assis) { if (assis.piano) joueurAuPiano(false); assis = null; moi.body.sit = false; corps.dossier = null; }
    geste.boisson = null;
    geste.table = false;
    geste.penche = 0;
    cadre = null;
    avantCadre = null;
    for (const q of armes) if (q.f.person) q.f.person.drink = null;
    armes.clear();
    for (const b of bulles) b.fin = 0;
    for (const n of piano.notes) ote(n);
    piano.notes = [];
    enAttente = null;
    if (mondeVu) { for (const q of ["barman", "serveuse", "pianiste", "pianiste2"]) if (mondeVu.envies?.[q]) mondeVu.envies[q].pilote = null; }
    mondeVu = monde;
    preparerMonde();
  }

  // Ce que montre le dessin : le verre en main et sa gorgée (art.js : la gorgée est réglée par l'heure du verre), le buste penché.
  function appliquerGeste(now) {
    if (!geste.boisson) {
      if (moi.drink?.envie) moi.drink = null;
      moi.tabled = false;
    } else {
      const s = geste.gorgee >= 0 && geste.gorgee <= 1 ? 6.8 + 1.7 * geste.gorgee : 3;
      const at = now - s * 1000;
      const f = (1 - geste.niveau) / 0.9;
      moi.drink = { i: V.enMain(geste.boisson), at, until: f > 0.001 ? at + (s * 1000) / Math.min(1, f) : now + 1e9, ready: 0, envie: true };
      moi.tabled = geste.table;
    }
    moi.windLean = geste.penche || 0;
    for (const q of armes) if (q.f.person) q.f.person.drink = { i: "rien", at: now - 1000, until: now + 1e9, ready: 0 };
  }

  return {
    // L'ivresse, pour les essais.
    get ivresse() { return ivresse; },
    set ivresse(v) { ivresse = Math.max(0, v); },
    get actes() { return actes.filter((a) => !a.fini).map((a) => a.nom); },
    get assis() { return assis; },
    get menuOuvert() { return menu.ouvert; },
    get lieu() { return lieuProche?.texte || ""; },
    commander(id) { const a = ARTICLE[id]; if (!a) return false; if (assis?.table) servirATable(a); else if (S()) commanderAuComptoir(a); return true; },
    choisirDansMenu(i) { if (!menu.ouvert) return false; menu.choix = i; choisir(); return true; },
    // F : ce qui est à portée. Assis à table, F commande.
    action() {
      if (menu.ouvert) { choisir(); return true; }
      if (assis?.table && !assis.table.poker && S() && !enCours("table") && !enCours("manger") && !enCours("boire")) { aTable(); return true; }
      if (tenu || actes.some((a) => !a.fini && ["service", "boire", "geste", "asseoir"].includes(a.nom))) return Boolean(tenu);
      if (lieuProche) { lieuProche.faire(); return true; }
      return false;
    },
    // Ce que dit l'invite : null quand l'envie n'a rien à dire (main.js garde alors les siennes), "" pour la cacher.
    invite() {
      if (menu.ouvert) return "";
      if (assis) return assis.table && !assis.table.poker && S() && !enCours("table") && !enCours("manger") && !enCours("boire") ? "F pour commander · une flèche pour te lever" : "Une flèche pour te lever";
      if (enCours("service")) return "Le barman attrape la bouteille…";
      if (tenu) return "";
      return lieuProche?.texte ?? null;
    },
    // La marche d'après quelques verres : elle part de travers, sans jamais faire tomber.
    tituber(e) {
      const v = vertige(ivresse, horloge);
      if (!v.titube || (!e.x && !e.z)) return e;
      const a = v.titube * (0.55 * Math.sin(horloge * 1.7) + 0.25 * Math.sin(horloge * 4.1 + 1));
      const c = Math.cos(a), s = Math.sin(a), k = 1 - 0.18 * v.titube;
      return { ...e, x: (e.x * c - e.z * s) * k, z: (e.x * s + e.z * c) * k, course: e.course && v.titube < 0.5 };
    },
    // Tenu par une envie : le perso ne marche pas, il est là où la scène le met.
    tient() {
      if (!tenu) return false;
      Object.assign(corps, { x: tenu.x, z: tenu.z, y: tenu.y, yVu: tenu.y, solVu: assis ? assis.sol : corps.solVu, solY: tenu.y, vx: 0, vy: 0, vz: 0, sol: true });
      return true;
    },
    // Après la caméra : les scènes avancent, les objets suivent, la vue tangue si l'on a bu. etat : ce que lit le rendu (le trouble).
    maj(dt, now, mondeActuel, etat) {
      horloge += dt;
      maintenant = now;
      // Le piano du saloon vit aussi quand on n'y est pas : ses pianistes vont et viennent, ses airs se suivent (pianistes.js).
      majPiano(dt, performance.timeOrigin + now, VIE.heure);
      monde = mondeActuel || null;
      if (monde !== mondeVu) changeDeMonde();
      for (const a of actes) if (!a.fini) derouler(a, dt);
      for (let i = actes.length - 1; i >= 0; i -= 1) if (actes[i].fini) actes.splice(i, 1);
      if (tenu?.regard) regarder(tenu.regard[0], tenu.regard[1]);
      // Ce qui est à portée de main.
      lieuProche = null;
      if (!tenu && !menu.ouvert) {
        let md = 1e9;
        for (const l of lieux) {
          const r = examiner(l);
          if (r && r.d < md) { md = r.d; lieuProche = r; }
        }
      }
      if (S()) { placerPianistes(); majNotes(dt); if (Math.random() < dt) debarrasser(); }
      appliquerGeste(now);
      majCadre(dt);
      majBulles();
      // L'ivresse retombe ; tant qu'elle dure, la caméra tangue et le fond se trouble.
      ivresse = ivresseApres(ivresse, dt);
      const v = vertige(ivresse, horloge);
      if (v.roulis || v.lacet) {
        camera.rotateY(v.lacet);
        camera.rotateX(v.tangage);
        camera.rotateZ(v.roulis);
        camera.updateMatrixWorld();
      }
      if (etat) etat.trouble = v.trouble;
    },
  };
}
