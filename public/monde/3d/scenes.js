/* Armadillo en 3D — les scènes du dehors. La ville est découpée en lieux, comme les cartes du Kafmonde 2D (le quai, le dispensaire, devant le
   saloon, la grande rue, le shérif, les écuries…), et chacun a son cadre composé, comme le décor d'une pièce (cadres.js) : un angle, une plongée,
   une focale, et la distance qui fait tenir le lieu dans l'image. La caméra reste posée ; elle ne suit le perso qu'un peu, ou glisse sur un rail
   le long de la rue (le travelling). D'un lieu à l'autre, un glissement doux, ou un fondu croisé quand le regard doit trop tourner.
   On regarde toujours vers le nord, plus ou moins (entre l'ouest et l'est) : le sud est toujours vers nous, la ville ne se retourne jamais, et
   d'un lieu à son voisin le regard ne tourne que de quelques dizaines de degrés. Les intérieurs restent au plan de décor (cadres.js).
   Rien ici ne touche à la scène : on pose la caméra, et l'on tient le voile du fondu. */
import * as THREE from "./vendor/three.module.min.js";
import { versMonde, rect, BATIMENTS, GRANGE, CHATEAU, ECHELLE } from "./plan.js";

/* Les nombres qu'on voudra régler (des curseurs viendront) : on lit .v à chaque usage. */
export const REGLAGES_SCENES = {
  duree: { nom: "Durée du glissement d'une scène à l'autre (s)", v: 1.15, min: 0.2, max: 3, pas: 0.05 },
  dureeFondu: { nom: "Durée du fondu croisé (s)", v: 0.7, min: 0.15, max: 2.5, pas: 0.05 },
  transition: { nom: "Transition : 0 glissement, 1 fondu croisé, 2 selon l'angle", v: 2, min: 0, max: 2, pas: 1 },
  angleFondu: { nom: "Au-delà de cet angle, fondu plutôt que glissement (degrés)", v: 70, min: 0, max: 180, pas: 5 },
  trajetFondu: { nom: "Au-delà de ce trajet de la caméra, fondu plutôt que glissement (m)", v: 22, min: 4, max: 80, pas: 1 },
  hysteresis: { nom: "On garde une scène tant qu'on n'en est pas sorti de (m)", v: 2.5, min: 0, max: 8, pas: 0.25 },
  tempsMin: { nom: "Temps passé dans une scène avant d'en changer (s)", v: 0.6, min: 0, max: 3, pas: 0.1 },
  douceur: { nom: "Vivacité du suivi dans une scène", v: 2, min: 0.3, max: 10, pas: 0.1 },
  suivi: { nom: "Part du pas du perso que suit la caméra, de côté", v: 0.16, min: 0, max: 1, pas: 0.02 },
  suiviFond: { nom: "Part du pas du perso que suit la caméra, en profondeur", v: 0.08, min: 0, max: 1, pas: 0.02 },
  rail: { nom: "Travelling : part du pas suivie le long de la rue", v: 1, min: 0, max: 1, pas: 0.05 },
  focale: { nom: "Focale des scènes posées et du travelling (degrés)", v: 24, min: 12, max: 50, pas: 1 },
  focaleTableaux: { nom: "Focale des tableaux (degrés)", v: 32, min: 14, max: 60, pas: 1 },
  plongee: { nom: "Plongée ajoutée à chaque scène (degrés)", v: 0, min: -15, max: 20, pas: 1 },
  plongeeTableaux: { nom: "Plongée des tableaux (degrés)", v: 6, min: 2, max: 30, pas: 1 },
  dMin: { nom: "Distance au plus près (m)", v: 15, min: 6, max: 40, pas: 0.5 },
  dMax: { nom: "Distance au plus loin (m)", v: 30, min: 12, max: 70, pas: 0.5 },
  marge: { nom: "Marge autour du perso, au bord de l'image (part de l'écran)", v: 0.14, min: 0, max: 0.5, pas: 0.01 },
  pied: { nom: "Hauteur du lieu dans l'image (−1 en bas, 1 en haut)", v: -0.22, min: -0.8, max: 0.4, pas: 0.02 },
  dSuivi: { nom: "Hors des lieux : distance de la caméra (m)", v: 24, min: 8, max: 60, pas: 0.5 },
  poteauxPres: { nom: "Un poteau du télégraphe s'efface au premier plan, à moins de cette part de la distance au perso", v: 0.95, min: 0, max: 1, pas: 0.05 },
  poteauxMilieu: { nom: "… et s'il tombe dans cette part du milieu de l'image (0 : jamais, 1 : partout)", v: 0.72, min: 0, max: 1, pas: 0.01 },
};
const R = REGLAGES_SCENES;

/* Les trois façons de regarder la ville, toutes avec les mêmes lieux.
   - posees : le cadre est fixe, la caméra suit à peine (un glissement doux, comme dans les grandes salles) ; c'est l'angle du saloon.
   - travelling : dans les rues, la caméra glisse sur un rail le long de la rue, à hauteur et angle fixes ; ailleurs, les scènes posées.
   - tableaux : chaque lieu est une illustration du Kafmonde 2D, vue presque à hauteur d'homme, qui ne bouge pas ; on passe de l'une à l'autre en fondu. */
export const PROPOSITIONS = {
  posees: { nom: "Scènes posées", resume: "Chaque lieu de la ville a son cadre, comme le décor du saloon : la caméra reste posée et ne suit qu'un peu. D'un lieu à l'autre, elle glisse doucement. P change de proposition." },
  travelling: { nom: "Travelling dans les rues", resume: "Dans les rues, la caméra glisse sur un rail le long de la rue, à hauteur et angle fixes ; ailleurs, les scènes posées. P change de proposition.", rail: true },
  tableaux: { nom: "Tableaux du Kafmonde", resume: "Chaque lieu est une illustration, vue presque à hauteur d'homme, qui ne bouge pas ; on passe de l'une à l'autre en fondu croisé. P change de proposition.", tableau: true },
};
/* Les vues que main.js ajoute à CAMERAS : dehors, les scènes (scenes : la proposition) ; dedans, le plan de décor (decor), comme la vue « decor ». */
export const CAMERAS_SCENES = Object.fromEntries(Object.entries({ posees: "scenes", travelling: "travelling", tableaux: "tableaux" }).map(([p, id]) => [id, {
  nom: `${PROPOSITIONS[p].nom} (dehors comme dedans)`, resume: PROPOSITIONS[p].resume, decor: true, scenes: p,
  fov: 24, distance: 20, tangage: 0.44, droites: true, pied: -0.22, zoom: [7, 34], tangageMax: 0.75, tangageMin: 0.05,
}]));
// Le passage d'une scène à l'autre (R.transition), pour le panneau et ?transition=.
export const TRANSITIONS = {
  glissement: { nom: "Glissement", v: 0, resume: "D'un lieu à l'autre, la caméra glisse doucement, en tournant autour du perso." },
  fondu: { nom: "Fondu croisé", v: 1, resume: "D'un lieu à l'autre, l'image d'avant s'efface sur la nouvelle." },
  angle: { nom: "Selon l'angle", v: 2, resume: "Glissement quand le regard tourne peu, fondu croisé quand il tournerait trop." },
};

/* Le découpage, en pixels du plan (plan.js : x vers l'est, y vers le sud ; un mètre fait 7,4 px).
   zone : où doit être le perso pour que ce soit cette scène (la première qui le contient). sol : ce qu'il faut voir au sol ; haut : jusqu'où
   monte ce qu'il faut voir au fond (les façades, l'enseigne, le château d'eau). lacet : d'où l'on regarde (0 : du sud vers le nord ; π/2 : de
   l'ouest vers l'est). tangage : la plongée (dehors, plus faible qu'au saloon : on garde un peu de ciel). couloir : où la caméra a le droit d'être (une rue, l'air au-dessus
   des voies), pour qu'elle ne se pose pas derrière une façade qu'il faudrait couper. rue : le sens de la rue, pour le travelling. */
const SCENES = [
  {
    /* Le quai, vu de l'autre côté des voies comme la gare du Kafmonde 2D : le perron, l'enseigne, les tonneaux. Il est long : on le longe. Il s'arrête
       avant le château d'eau : vu d'ici, ses pieds remplissaient le cadre et cachaient le perso ; le bout du quai est au dispensaire. */
    id: "quai", nom: "Le quai de gare", lacet: 1.18, tangage: 0.2, haut: 7.5,
    zone: [[40, 40], [190, 40], [190, 186], [136, 186], [136, 358], [92, 358], [92, 560], [40, 560]], sol: rect(62, 170, 180, 352),
    couloir: rect(-200, -200, 60, 700), rue: [0, 1],
  },
  {
    /* Le dispensaire de face, presque comme le dessin du Kafmonde (capture 40) : le porche, les bancs, l'annexe à droite, le château d'eau derrière.
       Le passage du château d'eau, entre la gare et lui, et le bout du quai sont dans la même scène, du même côté : en allant du quai au dispensaire,
       un seul passage (il y en avait deux en une seconde), et le château est toujours derrière le perso, jamais devant. */
    id: "dispensaire", nom: "Le dispensaire et le château d'eau", lacet: -1.25, tangage: 0.3, haut: 9,
    zone: [[92, 358], [136, 358], [136, 352], [176, 352], [176, 430], [268, 430], [268, 524], [168, 524], [168, 432], [92, 432]], sol: rect(125, 362, 215, 545),
    couloir: rect(176, 380, 700, 900),
  },
  {
    // L'allée de la gare : la gare côté rue, son porche et ses marches, la route qui monte vers les écuries.
    id: "allee", nom: "L'allée de la gare", lacet: -0.35, tangage: 0.2, haut: 6,
    zone: [[186, 130], [242, 130], [242, 412], [262, 412], [262, 430], [176, 430], [176, 186], [186, 186]], sol: rect(150, 240, 232, 420),
    couloir: rect(190, 300, 290, 700), rue: [0, -1],
  },
  {
    // Devant le saloon : les battants de face (le pan coupé regarde le carrefour), l'hôtel à droite, la grande rue qui part.
    // Un peu plus de l'ouest qu'en face (0,79) : le poteau du carrefour sortait au milieu de l'image (il s'efface aussi au premier plan) ; la grande rue file mieux derrière.
    id: "saloon", nom: "Devant le saloon", lacet: 0.9, tangage: 0.2, haut: 10,
    zone: [[242, 290], [340, 290], [340, 412], [242, 412]], sol: [[240, 280], [330, 260], [340, 400], [226, 410]],
    couloir: [[150, 300], [300, 300], [300, 700], [150, 700]],
  },
  {
    /* Au travelling, la grande rue est d'un seul tenant : la caméra la longe, plus de biais, les façades du nord en toile de fond. Elle ne peut
       pas la regarder tout à fait de côté : elle serait derrière les maisons du sud, qu'il faudrait couper tout le temps. Sur les
       trottoirs du sud, trop près d'elle, on retrouve les deux plans posés de la rue. */
    id: "grandeRue", nom: "La grande rue", lacet: 1.05, tangage: 0.22, haut: 8, pour: "travelling",
    zone: [[340, 290], [812, 290], [812, 330], [872, 330], [872, 385], [340, 385]], sol: rect(440, 283, 560, 390),
    couloir: [[200, 300], [860, 300], [860, 414], [150, 414], [150, 360], [200, 360]], rue: [1, 0],
  },
  {
    // La grande rue, en deux plans qui regardent vers le bout de la rue : les façades du nord à gauche, le shérif tout au fond.
    id: "rueOuest", nom: "La grande rue, l'hôtel", lacet: 1.38, tangage: 0.2, haut: 8,
    zone: rect(340, 290, 600, 434), sol: rect(340, 296, 600, 420),
    couloir: rect(200, 296, 860, 412),
  },
  {
    id: "rueEst", nom: "La grande rue, le barbier et la poste", lacet: 1.42, tangage: 0.2, haut: 8,
    zone: [[600, 290], [812, 290], [812, 330], [872, 330], [872, 434], [600, 434]], sol: rect(600, 296, 812, 420),
    couloir: rect(200, 296, 860, 412),
  },
  {
    // Le bureau du shérif, au bout de la rue, de face ; la potence à gauche. Plus du sud qu'avant (1,0) : la fausse façade des pompes funèbres occupait le premier plan.
    id: "sherif", nom: "Le bureau du shérif", lacet: 0.65, tangage: 0.2, haut: 7,
    zone: rect(812, 220, 900, 330), sol: rect(830, 240, 890, 310),
    couloir: rect(640, 322, 860, 420),
  },
  {
    // Les écuries : la grange de Shilling & Sons par son pignon, le paddock devant.
    id: "ecuries", nom: "Les écuries", lacet: 0.95, tangage: 0.2, haut: 10,
    zone: [[190, -30], [380, -30], [380, 108], [262, 108], [262, 130], [190, 130]], sol: rect(196, 0, 300, 120),
    couloir: [[40, -200], [232, -200], [232, 300], [186, 300], [186, 180], [40, 180]],
  },
];

const M = ([x, y]) => versMonde(x, y);
const dansPoly = (poly, x, z) => {
  let dans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    if ((az > z) !== (bz > z) && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) dans = !dans;
  }
  return dans;
};
// La distance du point au contour (0 dedans).
const horsDe = (poly, x, z) => {
  if (dansPoly(poly, x, z)) return 0;
  let d2 = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i], ex = bx - ax, ez = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    d2 = Math.min(d2, (ax + ex * t - x) ** 2 + (az + ez * t - z) ** 2);
  }
  return Math.sqrt(d2);
};
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const lisse = (u) => u * u * (3 - 2 * u);

const enMetres = (s) => {
  s.zoneM = s.zone.map(M);
  s.solM = s.sol.map(M);
  s.couloirM = s.couloir ? s.couloir.map(M) : null;
};
SCENES.forEach(enMetres);

/* Les volumes de la ville, grossièrement (le toit en pente, le château d'eau) : un glissement qui passerait au travers
   d'une maison se fait en fondu croisé. */
const VOLUMES = [
  // La fausse façade n'est qu'une planche sur le devant : on ne compte que le toit.
  ...BATIMENTS.map((b) => ({ poly: b.poly.map(M), haut: b.h + (b.toit === "pente" ? 3.5 : 0.8) })),
  { poly: [[GRANGE.x0, GRANGE.z0], [GRANGE.x1, GRANGE.z0], [GRANGE.x1, GRANGE.z1], [GRANGE.x0, GRANGE.z1]], haut: GRANGE.hFaite + 0.5 },
  { centre: versMonde(CHATEAU.x, CHATEAU.y), r: CHATEAU.r * ECHELLE + 0.8, haut: CHATEAU.h + 4 },
];
const dansUnVolume = (x, y, z) => VOLUMES.some((o) => y < o.haut && (o.r ? Math.hypot(x - o.centre[0], z - o.centre[1]) < o.r : dansPoly(o.poly, x, z)));

/* bascule : celle de main.js (les caméras droites s'inclinent un peu quand on regarde de haut) ; hauteur : le sol sous un point ;
   poteaux : les poteaux du télégraphe de la grande rue (decor.js), des occultants. */
export function creerScenes({ bascule, hauteur = () => 0, poteaux = [] }) {
  const essai = new THREE.PerspectiveCamera(24, 1, 0.5, 9000);
  const v = new THREE.Vector3(), T = new THREE.Vector3();
  const caches = new Map();
  // L'état de la caméra (T le point visé, L le lacet, tg la plongée, D la distance, fov la focale), la scène en cours, la transition en cours.
  const etat = { scene: null, depuis: 0, pret: false, T: new THREE.Vector3(), L: 0, tg: 0.45, D: 20, fov: 24, glisse: null, fondu: null, vu: -1, x: 0, z: 0, gr: 0, gf: 0, ty: 0 };
  const voile = { toile: null, ctx: null, prendre: false, t: 0, duree: 1 };

  /* Poser la caméra droite (comme cadres.js, poser) : à l'horizontale, l'image glissée vers le haut ; de très haut, elle s'incline à peine. */
  function poser(cam, cible, L, tg, D, W, H) {
    const horiz = Math.cos(tg) * D, hautCam = Math.sin(tg) * D + 0.35;
    cam.position.set(cible.x - Math.sin(L) * horiz, cible.y + hautCam, cible.z + Math.cos(L) * horiz);
    const t = Math.tan((cam.fov * Math.PI) / 360);
    const a = Math.atan2(hautCam, horiz);
    const pied = R.pied.v;
    const b = bascule(a, t, pied);
    cam.lookAt(cible.x, cam.position.y - Math.tan(b) * horiz, cible.z);
    const horizon = pied + Math.tan(a - b) / t;
    cam.setViewOffset(W, H, 0, (horizon * H) / 2, W, H);
    cam.updateMatrixWorld();
    cam.userData.horizon = horizon;
    cam.userData.basAngle = b + Math.atan((horizon + 1) * t);
    cam.userData.bascule = b;
  }

  const prop = (id) => PROPOSITIONS[id] || PROPOSITIONS.posees;
  // Le regard d'une scène pour une proposition : son lacet, sa plongée, sa focale.
  function regard(s, idProp) {
    const p = prop(idProp);
    // Aux tableaux, presque à hauteur d'homme ; un lieu qu'il faut voir de plus haut (le dispensaire, derrière le Feed & Seed) garde un peu de sa plongée.
    if (p.tableau) return { L: s.lacet, tg: Math.max((R.plongeeTableaux.v * Math.PI) / 180, s.tangage - 0.08), fov: R.focaleTableaux.v };
    return { L: s.lacet, tg: Math.max(0.05, s.tangage + (R.plongee.v * Math.PI) / 180), fov: R.focale.v };
  }

  /* Cadrer une scène : la distance la plus courte qui fait tout tenir (le sol à voir, et le haut de ce qui est au fond), et le point visé qui
     centre l'ensemble, comme cadres.js. La caméra reste dans son couloir : sinon on se rapproche. Si le lieu ne tient pas, on note de combien la
     caméra pourra glisser de chaque côté pour suivre le perso. */
  function cadrer(s, idProp, aspect) {
    const { L, tg, fov } = regard(s, idProp);
    const fx = Math.sin(L), fz = -Math.cos(L), rx = Math.cos(L), rz = Math.sin(L);
    const cx = s.solM.reduce((a, q) => a + q[0], 0) / s.solM.length, cz = s.solM.reduce((a, q) => a + q[1], 0) / s.solM.length;
    const y0 = hauteur(cx, cz);
    const points = [];
    for (const [x, z] of s.solM) {
      points.push([x, y0, z]);
      if ((x - cx) * fx + (z - cz) * fz > -1) points.push([x, y0 + s.haut, z]);
    }
    essai.aspect = aspect;
    essai.fov = fov;
    essai.updateProjectionMatrix();
    const W = 1000 * aspect, H = 1000, MX = 0.95, MB = -0.92, MH = 0.72;
    const boite = (D) => {
      poser(essai, T, L, tg, D, W, H);
      let x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9, derriere = false;
      for (const p of points) {
        // Un point derrière l'objectif ne tient pas, et ne compte pas pour recentrer (sa projection est retournée).
        if (v.set(p[0], p[1], p[2]).applyMatrix4(essai.matrixWorldInverse).z > -1) { derriere = true; continue; }
        v.set(p[0], p[1], p[2]).project(essai);
        x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); ya = Math.min(ya, v.y); yb = Math.max(yb, v.y);
      }
      return { x0, x1, y0: ya, y1: yb, derriere };
    };
    const tient = (b) => !b.derriere && b.x0 >= -MX && b.x1 <= MX && b.y0 >= MB && b.y1 <= MH;
    const dansCouloir = () => (!s.couloirM || dansPoly(s.couloirM, essai.position.x, essai.position.z)) && !dansUnVolume(essai.position.x, essai.position.y, essai.position.z);
    const t = Math.tan((fov * Math.PI) / 360);
    T.set(cx, y0, cz);
    let D = R.dMin.v;
    for (let tour = 0; tour < 4; tour += 1) {
      let a = 3, z = 120;
      for (let i = 0; i < 24; i += 1) { const m = (a + z) / 2; if (tient(boite(m))) z = m; else a = m; }
      D = Math.max(R.dMin.v, Math.min(R.dMax.v, z));
      const b = boite(D);
      const mx = Math.max(-1.5, Math.min(1.5, (b.x0 + b.x1) / 2)), my = Math.max(-1.5, Math.min(1.5, (b.y0 + b.y1) / 2 - (MH + MB) / 2));
      T.x += rx * mx * D * t * aspect + fx * my * D * t / Math.max(0.3, Math.sin(tg));
      T.z += rz * mx * D * t * aspect + fz * my * D * t / Math.max(0.3, Math.sin(tg));
    }
    // Le couloir : si la caméra sort de la rue (ou se pose dans une maison), on se rapproche (au plus près, dMin) ; le lieu ne tient plus, la caméra suivra davantage.
    boite(D);
    if (!dansCouloir()) {
      let a = Math.min(R.dMin.v, D), z = D;
      boite(a);
      if (dansCouloir()) {
        for (let i = 0; i < 20; i += 1) { const m = (a + z) / 2; boite(m); if (dansCouloir()) a = m; else z = m; }
        D = a;
      }
    }
    const b = boite(D);
    const debordX = Math.max(0, Math.max(b.x1 - MX, -MX - b.x0) * D * t * aspect);
    const debordY = Math.max(0, Math.max(b.y1 - MH, MB - b.y0) * D * t / Math.max(0.3, Math.sin(tg)));
    let r0 = 1e9, r1 = -1e9, f0 = 1e9, f1 = -1e9;
    for (const [x, z] of s.solM) {
      const r = (x - T.x) * rx + (z - T.z) * rz, f = (x - T.x) * fx + (z - T.z) * fz;
      r0 = Math.min(r0, r); r1 = Math.max(r1, r); f0 = Math.min(f0, f); f1 = Math.max(f1, f);
    }
    // Le rail : le sens de la rue, ramené au repère de l'écran (r : de côté, f : en profondeur), et jusqu'où il va de part et d'autre.
    let rail = null;
    if (s.rue) {
      const [ux0, uz0] = s.rue, n = Math.hypot(ux0, uz0), ux = ux0 / n, uz = uz0 / n;
      let a0 = 1e9, a1 = -1e9;
      for (const [x, z] of s.zoneM) { const a = (x - T.x) * ux + (z - T.z) * uz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); }
      rail = { ux, uz, a0, a1 };
    }
    return {
      L, tg, D, fov, T: T.clone(), rx, rz, fx, fz, rail,
      limR: Math.max(0.5, debordX), limF: Math.max(0.4, debordY),
      demiR: Math.max(1, (r1 - r0) / 2), demiF: Math.max(1, (f1 - f0) / 2), debordX, debordY,
    };
  }
  function cadre(s, idProp, aspect) {
    const cle = `${s.id}:${idProp}:${aspect.toFixed(2)}:${R.focale.v}:${R.focaleTableaux.v}:${R.plongee.v}:${R.plongeeTableaux.v}:${R.dMin.v}:${R.dMax.v}:${R.pied.v}`;
    let c = caches.get(cle);
    if (!c) { c = cadrer(s, idProp, aspect); caches.set(cle, c); }
    return c;
  }

  // La scène du perso : celle en cours tant qu'on n'en est pas franchement sorti, et qu'on y est resté un moment ; sinon la première qui le contient.
  const pourQui = (q, idProp) => (!q.pour || q.pour === idProp) && q.sauf !== idProp;
  function sceneDu(x, z, idProp) {
    const s = etat.scene && pourQui(etat.scene, idProp) ? etat.scene : null;
    if (s && horsDe(s.zoneM, x, z) <= R.hysteresis.v) return s;
    if (s && etat.depuis < R.tempsMin.v && horsDe(s.zoneM, x, z) <= R.hysteresis.v + 4) return s;
    return SCENES.find((q) => pourQui(q, idProp) && dansPoly(q.zoneM, x, z)) || null;
  }

  /* Le point visé dans une scène, le perso à (x, z) : celui du cadre, glissé d'une part de son chemin depuis le milieu, dans les limites du lieu.
     Au travelling, dans une rue, la caméra le suit tout du long. On garde la caméra dans son couloir, et le perso dans l'image. */
  function viser(s, c, idProp, corps, aspect) {
    const p = prop(idProp);
    const pr = (corps.x - c.T.x) * c.rx + (corps.z - c.T.z) * c.rz, pf = (corps.x - c.T.x) * c.fx + (corps.z - c.T.z) * c.fz;
    const kR = p.tableau ? 0.04 : Math.min(1, R.suivi.v + c.debordX / c.demiR), kF = p.tableau ? 0.02 : Math.min(1, R.suiviFond.v + c.debordY / c.demiF);
    let gr = Math.max(-c.limR, Math.min(c.limR, pr * kR)), gf = Math.max(-c.limF, Math.min(c.limF, pf * kF));
    // Ce qui ne se réduit pas pour rester dans le couloir : le chemin le long du rail.
    let fr = 0, ff = 0;
    if (p.rail && c.rail && !p.tableau) {
      // Le long de la rue : la part du chemin que règle R.rail, jusqu'au bout du rail ; en travers, comme ailleurs.
      const { ux, uz, a0, a1 } = c.rail;
      const a = Math.max(a0, Math.min(a1, (corps.x - c.T.x) * ux + (corps.z - c.T.z) * uz)) * R.rail.v;
      const travers = (corps.x - c.T.x) * -uz + (corps.z - c.T.z) * ux;
      const tr = travers * Math.min(1, R.suiviFond.v + 0.1);
      fr = ux * a * c.rx + uz * a * c.rz;
      ff = ux * a * c.fx + uz * a * c.fz;
      gr = -uz * tr * c.rx + ux * tr * c.rz;
      gf = -uz * tr * c.fx + ux * tr * c.fz;
    }
    const ty = hauteur(c.T.x, c.T.z) + Math.max(0, (corps.solVu ?? corps.y) - hauteur(corps.x, corps.z)) * 0.5;
    const pos = (k) => T.set(c.T.x + c.rx * (fr + gr * k), ty, c.T.z + c.rz * (fr + gr * k)).addScaledVector(v.set(c.fx, 0, c.fz), ff + gf * k);
    // Le couloir : on réduit le glissement tant que la caméra en sortirait.
    // La caméra est libre là où elle est dans son couloir, et hors des maisons.
    const hc = Math.sin(c.tg) * c.D + 0.35;
    const libre = (x, y, z) => (!s.couloirM || dansPoly(s.couloirM, x, z)) && !dansUnVolume(x, y, z);
    {
      const horiz = Math.cos(c.tg) * c.D, sx = Math.sin(c.L) * horiz, sz = Math.cos(c.L) * horiz;
      const ok = (k) => { pos(k); return libre(T.x - sx, T.y + hc, T.z + sz); };
      if (!ok(1)) {
        let a = 0, z = 1;
        for (let i = 0; i < 12; i += 1) { const m = (a + z) / 2; if (ok(m)) a = m; else z = m; }
        gr *= a; gf *= a;
      }
    }
    gr += fr; gf += ff; fr = ff = 0;
    /* Le perso dans l'image : s'il en sort (un bout de quai, le fond de la scène), la caméra le rattrape juste assez, de côté puis en profondeur. */
    essai.aspect = aspect;
    essai.fov = c.fov;
    essai.updateProjectionMatrix();
    const m = 1 - R.marge.v, yP = corps.yVu ?? corps.y;
    const gr0 = gr, gf0 = gf;
    for (let i = 0; i < 10; i += 1) {
      pos(1);
      poser(essai, T, c.L, c.tg, c.D, 1000 * aspect, 1000);
      // Derrière l'objectif (le bout d'un long quai, vu des tableaux qui ne suivent presque pas) : on le reprend en plein milieu.
      if (v.set(corps.x, yP + 0.8, corps.z).applyMatrix4(essai.matrixWorldInverse).z > -1) { gr = pr; gf = pf; continue; }
      v.set(corps.x, yP + 0.8, corps.z).project(essai);
      const ex = v.x > m ? v.x - m : v.x < -m ? v.x + m : 0;
      const pieds = v.set(corps.x, yP, corps.z).project(essai).y, tete = v.set(corps.x, yP + 1.6, corps.z).project(essai).y;
      const ey = tete > m ? tete - m : pieds < -m ? pieds + m : 0;
      if (!ex && !ey) break;
      const t = Math.tan((c.fov * Math.PI) / 360);
      gr += ex * c.D * t * aspect;
      gf += (ey * c.D * t) / Math.max(0.3, Math.sin(c.tg));
      // Jamais plus loin que le perso lui-même : un cadre qui s'emballerait partirait dans le désert.
      gr = Math.max(gr0 - c.D, Math.min(gr0 + c.D, gr));
      gf = Math.max(gf0 - c.D, Math.min(gf0 + c.D, gf));
    }
    /* Rattraper le perso ne fait pas sortir la caméra de son couloir (elle serait dans une maison, ou derrière) : on rattrape moins. Tout au
       bord de la rue, sous l'auvent d'en face, il descend un peu dans la marge. */
    if (gr !== gr0 || gf !== gf0) {
      const horiz = Math.cos(c.tg) * c.D, sx = Math.sin(c.L) * horiz, sz = Math.cos(c.L) * horiz;
      const g1r = gr, g1f = gf;
      const ok = (k) => { gr = gr0 + (g1r - gr0) * k; gf = gf0 + (g1f - gf0) * k; pos(1); return libre(T.x - sx, T.y + hc, T.z + sz); };
      if (!ok(1)) {
        let a = 0, z = 1;
        for (let i = 0; i < 12; i += 1) { const k = (a + z) / 2; if (ok(k)) a = k; else z = k; }
        ok(a);
      }
    }
    /* En dernier recours (un coin de la scène où la caméra ne peut pas reculer sans entrer dans une maison) : elle s'avance vers le point visé,
       jusqu'à ce que le perso soit à l'image. */
    let D = c.D;
    const vu = (d) => {
      pos(1);
      poser(essai, T, c.L, c.tg, d, 1000 * aspect, 1000);
      if (v.set(corps.x, yP + 0.8, corps.z).applyMatrix4(essai.matrixWorldInverse).z > -1) return false;
      v.set(corps.x, yP + 0.8, corps.z).project(essai);
      const bord = 1 - R.marge.v / 2;
      return Math.abs(v.x) <= bord && Math.abs(v.y) <= bord;
    };
    if (!vu(D)) for (let k = 0.9; k >= 0.45; k -= 0.09) if (vu(c.D * k)) { D = c.D * k; break; }
    pos(1);
    T.D = D;
    return T;
  }

  /* Hors des lieux (le désert, derrière les maisons) : la caméra suit le perso tout du long, du dernier angle qu'on avait. */
  function suivre(corps, idProp) {
    const p = prop(idProp);
    const L = etat.scene ? etat.scene.lacet : etat.L;
    return {
      T: T.set(corps.x, (corps.yVu ?? corps.y), corps.z), L,
      tg: p.tableau ? (R.plongeeTableaux.v * Math.PI) / 180 : Math.max(0.05, 0.44 + (R.plongee.v * Math.PI) / 180),
      D: R.dSuivi.v, fov: p.tableau ? R.focaleTableaux.v : R.focale.v,
    };
  }

  /* Le glissement d'ici jusqu'à vise passerait-il au travers d'une maison, ou derrière ? On regarde où serait l'objectif à quelques instants du trajet. */
  function traverse(vise) {
    // Un long trajet au-dessus d'une ville serrée finit toujours par frôler un toit : au-delà de R.trajetFondu, on ne glisse pas.
    const oeil = (T0, L, tg, D) => [T0.x - Math.sin(L) * Math.cos(tg) * D, T0.z + Math.cos(L) * Math.cos(tg) * D];
    const [ax, az] = oeil(etat.T, etat.L, etat.tg, etat.D), [bx, bz] = oeil(vise.T, vise.L, vise.tg, vise.D);
    if (Math.hypot(bx - ax, bz - az) > R.trajetFondu.v) return true;
    for (let i = 1; i < 10; i += 1) {
      const u = lisse(i / 10);
      const L = etat.L + angle(vise.L - etat.L) * u, tg = etat.tg + (vise.tg - etat.tg) * u, D = etat.D + (vise.D - etat.D) * u;
      const tx = etat.T.x + (vise.T.x - etat.T.x) * u, tz = etat.T.z + (vise.T.z - etat.T.z) * u, ty = etat.T.y + (vise.T.y - etat.T.y) * u;
      const h = Math.cos(tg) * D, cx = tx - Math.sin(L) * h, cy = ty + Math.sin(tg) * D + 0.35, cz = tz + Math.cos(L) * h;
      // L'objectif dans une maison, ou une maison entre lui et ce qu'il regarde (elle se couperait sous nos yeux).
      for (const k of [0, 0.2, 0.4, 0.6]) if (dansUnVolume(cx + (tx - cx) * k, cy + (ty + 1 - cy) * k, cz + (tz - cz) * k)) return true;
    }
    return false;
  }

  // Le fondu croisé : la dernière image de la scène d'avant, posée par-dessus, qui s'efface. Une toile à côté de celle du jeu.
  function preparerVoile(toile) {
    if (voile.toile || !toile?.parentNode) return;
    const c = document.createElement("canvas");
    c.className = "fondu-scenes";
    Object.assign(c.style, { position: getComputedStyle(toile).position === "fixed" ? "fixed" : "absolute", left: "0", top: "0", width: "100%", height: "100%", pointerEvents: "none", opacity: "0", display: "none" });
    toile.after(c);
    voile.toile = c;
    voile.ctx = c.getContext("2d");
  }

  /* Les poteaux du télégraphe tombaient au milieu des cadres (l'allée, devant le saloon) : celui qui est planté devant le perso (plus près de
     l'objectif que lui), et pas au bord de l'image, s'efface comme une maison qui cache le perso (scene.js, efface, o.premierPlan) : coupé à
     hauteur de hanche, on garde son pied. Tout près de l'objectif, même au bord de l'image (un tronc qui barre le côté du cadre).
     Ceux du fond, et ceux qui encadrent l'image de plus loin, restent. */
  function premierPlan(camera, corps) {
    if (!poteaux.length) return;
    camera.updateMatrixWorld();
    const dP = Math.hypot(corps.x - camera.position.x, corps.z - camera.position.z), m = R.poteauxMilieu.v;
    for (const o of poteaux) {
      const [cx, cz] = o.centre ??= [o.poly.reduce((a, q) => a + q[0], 0) / o.poly.length, o.poly.reduce((a, q) => a + q[1], 0) / o.poly.length];
      const d = Math.hypot(cx - camera.position.x, cz - camera.position.z);
      let pres = false;
      if (d < dP * R.poteauxPres.v) {
        v.set(cx, hauteur(cx, cz) + 3, cz).applyMatrix4(camera.matrixWorldInverse);
        if (v.z < 0) { v.set(cx, hauteur(cx, cz) + 3, cz).project(camera); pres = Math.abs(v.x) < (d < dP * 0.45 ? 1.05 : m); }
      }
      o.premierPlan = pres;
    }
  }
  const rendrePoteaux = () => { for (const o of poteaux) o.premierPlan = false; };

  return {
    etat,
    SCENES,
    // Oublier où l'on en était : la prochaine image se pose d'un coup (en sortant d'une pièce, en changeant de vue). Les poteaux reviennent.
    oublier() { etat.pret = false; etat.glisse = null; etat.scene = null; rendrePoteaux(); },
    // La scène où est le perso (pour le bandeau, les essais).
    get scene() { return etat.scene; },
    /* Poser la caméra pour cette image. Rend false si elle n'a rien posé (on laisse faire main.js). */
    placer(camera, corps, vue, dt, idProp, now = performance.now()) {
      const aspect = camera.aspect;
      // Un saut (la visite, la sortie d'une pièce, un essai), ou une longue absence : on se pose d'un coup, sans glisser.
      const saut = Math.hypot(corps.x - etat.x, corps.z - etat.z) > 6 || now - etat.vu > 600;
      etat.x = corps.x; etat.z = corps.z; etat.vu = now;
      if (saut) etat.pret = false;
      const avant = etat.scene;
      const s = sceneDu(corps.x, corps.z, idProp);
      etat.depuis = s === avant ? etat.depuis + dt : 0;
      etat.scene = s;
      let vise;
      if (s) {
        const c = cadre(s, idProp, aspect);
        const t = viser(s, c, idProp, corps, aspect);
        vise = { T: t, L: c.L, tg: c.tg, D: t.D, fov: c.fov };
      } else vise = suivre(corps, idProp);
      if (!etat.pret) {
        etat.T.copy(vise.T); etat.L = vise.L; etat.tg = vise.tg; etat.D = vise.D; etat.fov = vise.fov;
        etat.pret = true;
        etat.glisse = null;
      } else {
        if (s !== avant) {
          // On change de lieu : un glissement, ou un fondu croisé si le regard doit trop tourner (ou si on l'a choisi, ou aux tableaux).
          const tourne = Math.abs(angle(vise.L - etat.L)) * (180 / Math.PI);
          const mode = R.transition.v;
          const fondre = prop(idProp).tableau || mode === 1 || (mode === 2 && (tourne > R.angleFondu.v || traverse(vise)));
          if (fondre && voile.ctx) {
            voile.prendre = true;
            etat.glisse = null;
            // L'image d'avant reste à l'écran le temps de la photographier (apresImage) ; on se pose à la suivante.
            etat.fondu = { attente: true };
          } else etat.glisse = { t: 0, T: etat.T.clone(), L: etat.L, tg: etat.tg, D: etat.D, fov: etat.fov };
        }
        // Rien ne bouge pour cette image : la photo sera celle de la scène qu'on quitte. Si personne ne l'a prise, on se pose quand même.
        if (etat.fondu?.attente && (etat.fondu.n = (etat.fondu.n || 0) + 1) > 2) etat.fondu = { pose: true };
        if (etat.fondu?.attente) {
          // (on attend la photo)
        } else if (etat.fondu?.pose) {
          etat.T.copy(vise.T); etat.L = vise.L; etat.tg = vise.tg; etat.D = vise.D; etat.fov = vise.fov;
          etat.fondu = null;
        } else if (etat.glisse) {
          // Le glissement : de là où l'on était à là où il faut être (qui bouge avec le perso), en douceur, en un temps donné.
          const g = etat.glisse;
          g.t += dt;
          const u = lisse(Math.min(1, g.t / Math.max(0.05, R.duree.v)));
          etat.T.lerpVectors(g.T, vise.T, u);
          etat.L = g.L + angle(vise.L - g.L) * u;
          etat.tg = g.tg + (vise.tg - g.tg) * u;
          etat.D = g.D + (vise.D - g.D) * u;
          etat.fov = g.fov + (vise.fov - g.fov) * u;
          if (u >= 1) etat.glisse = null;
        } else {
          // Dans un lieu, la caméra glisse sans hâte vers son point.
          const k = Math.min(1, dt * R.douceur.v);
          etat.T.lerp(vise.T, k);
          etat.L += angle(vise.L - etat.L) * k;
          etat.tg += (vise.tg - etat.tg) * k;
          etat.D += (vise.D - etat.D) * k;
          etat.fov += (vise.fov - etat.fov) * k;
        }
      }
      // Le voile du fondu s'efface.
      if (voile.toile && voile.t > 0) {
        voile.t = Math.max(0, voile.t - dt / Math.max(0.05, R.dureeFondu.v));
        voile.toile.style.opacity = String(lisse(voile.t));
        if (voile.t === 0) voile.toile.style.display = "none";
      }
      if (Math.abs(camera.fov - etat.fov) > 1e-4) { camera.fov = etat.fov; camera.updateProjectionMatrix(); }
      poser(camera, etat.T, etat.L, etat.tg, etat.D, innerWidth, innerHeight);
      camera.userData.coupeRangee = false;
      vue.lacet = vue.lacetVise = etat.L;
      vue.tangage = etat.tg;
      vue.distance = camera.position.distanceTo(v.set(corps.x, corps.yVu ?? corps.y, corps.z));
      premierPlan(camera, corps);
      return true;
    },
    /* Après l'image : si un fondu attend, on photographie l'image qu'on quitte, et la suivante se pose sur la nouvelle scène. */
    apresImage(toile) {
      if (!voile.prendre) return;
      voile.prendre = false;
      preparerVoile(toile);
      if (!voile.ctx) { if (etat.fondu) etat.fondu = { pose: true }; return; }
      if (voile.toile.width !== toile.width || voile.toile.height !== toile.height) { voile.toile.width = toile.width; voile.toile.height = toile.height; }
      voile.ctx.drawImage(toile, 0, 0);
      voile.t = 1;
      voile.toile.style.opacity = "1";
      voile.toile.style.display = "block";
      if (etat.fondu) etat.fondu = { pose: true };
    },
    // Pour les essais (et les curseurs à venir) : changer une scène, puis recadrer.
    retoucher(id, champs) { const s = SCENES.find((q) => q.id === id); if (s) { Object.assign(s, champs); enMetres(s); } caches.clear(); etat.pret = false; },
    // Le voile doit exister avant le premier fondu : main.js donne la toile du jeu dès le départ.
    preparer(toile) { preparerVoile(toile); },
    // Le voile disparaît (on entre dans une pièce, on change de vue).
    lever() { voile.t = 0; voile.prendre = false; etat.fondu = null; if (voile.toile) { voile.toile.style.opacity = "0"; voile.toile.style.display = "none"; } },
  };
}
