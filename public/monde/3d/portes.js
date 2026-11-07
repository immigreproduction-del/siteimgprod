/* Armadillo en 3D — où sont les portes. Dans le Kafmonde 2D, une flèche jaune dit ce qui réagit quand on est devant. Ici, une porte peut être hors
   du cadre, derrière un mur, de l'autre côté d'une maison, ou dans un mur qu'on a coupé : on ne sait plus par où entrer, ni par où sortir. Trois repères,
   dans le style de la flèche du 2D (un rond jaune, cerné d'encre), sobres, qui ne se montrent que quand ils servent :
   - le rappel : en approchant d'une porte qu'on peut passer, le rond jaune et sa flèche ↓ au-dessus du linteau, avec le nom de ce qu'il y a derrière
     (la flèche du 2D, ou presque) ;
   - le bord : une porte proche hors du cadre, un petit rond au bord de l'écran, la flèche tournée vers elle ;
   - le contour : une porte proche cachée par un mur, une maison, un auvent, son cadre en jaune, au travers de ce qui la cache. Il ne se dessine que là
     où la porte est cachée (comme la silhouette du perso, perso.js) : une porte qu'on voit n'a rien de plus.
   Un quatrième, les seuils lumineux (une flaque de lumière chaude devant chaque porte), est là pour qui le veut ; il n'est pas du réglage par défaut.
   Dehors : les portes des pièces qu'on visite (PIECES). Dedans : les sorties vers la rue, et les passages vers les autres pièces (les cloisons des
   boutiques, les chambres des étages, l'aile du saloon). Tout se règle sur la caméra active, quelle qu'elle soit (on projette avec elle). */
import * as THREE from "./vendor/three.module.min.js";
import { plansDe } from "./cadres.js";

/* Les réglages, lus à chaque image (un curseur peut les changer). Les « marche » sont des 0 / 1. */
export const REGLAGES_PORTES = {
  rappel: { nom: "Rappel : le rond jaune au-dessus d'une porte proche (1 marche, 0 arrêt)", v: 1, min: 0, max: 1, pas: 1 },
  bord: { nom: "Bord : une porte proche hors champ, au bord de l'écran (1 marche, 0 arrêt)", v: 1, min: 0, max: 1, pas: 1 },
  contour: { nom: "Contour : une porte cachée par un mur, en jaune au travers (1 marche, 0 arrêt)", v: 1, min: 0, max: 1, pas: 1 },
  seuil: { nom: "Seuils lumineux devant les portes (1 marche, 0 arrêt)", v: 0, min: 0, max: 1, pas: 1 },
  porteeRappel: { nom: "Rappel : à moins de (m)", v: 6, min: 2, max: 15, pas: 0.5 },
  porteeRappelDedans: { nom: "Rappel, dans une pièce : à moins de (m)", v: 13, min: 2, max: 25, pas: 0.5 },
  porteeBord: { nom: "Bord : à moins de (m)", v: 14, min: 4, max: 40, pas: 1 },
  porteeContour: { nom: "Contour : à moins de (m)", v: 24, min: 4, max: 50, pas: 1 },
  nbBord: { nom: "Bord : combien de portes au plus", v: 2, min: 1, max: 6, pas: 1 },
  intensite: { nom: "Intensité des repères", v: 1, min: 0, max: 2, pas: 0.05 },
  trait: { nom: "Contour : épaisseur du trait (pixels)", v: 2, min: 1, max: 5, pas: 0.25 },
  partCachee: { nom: "Contour : part de la porte qui doit être cachée", v: 0.5, min: 0.1, max: 1, pas: 0.05 },
};
/* Les préréglages (panneau R, ?portes=). Par défaut « sobre » : le rappel, le bord et le contour, à courte portée ; deux repères au bord au plus.
   C'est le moins qui réponde aux trois cas (devant, hors champ, caché) ; le contour ne se voit que là où la porte est cachée, le bord que quand
   elle sort du cadre : en marchant dans la grande rue, on n'a d'ordinaire qu'un ou deux repères à l'image. */
export const PRESETS_PORTES = {
  sobre: { nom: "Sobre (rappel, bord, contour)", resume: "Le rond jaune au-dessus d'une porte proche ; une porte hors champ, au bord de l'écran ; une porte cachée, son cadre en jaune au travers du mur.", v: { rappel: 1, bord: 1, contour: 1, seuil: 0, porteeRappel: 6, porteeRappelDedans: 13, porteeBord: 14, porteeContour: 24, nbBord: 2, intensite: 1 } },
  appuye: { nom: "Appuyé (tout, plus loin)", resume: "Les mêmes repères, de plus loin et plus marqués, et les seuils lumineux devant chaque porte.", v: { rappel: 1, bord: 1, contour: 1, seuil: 1, porteeRappel: 9, porteeRappelDedans: 18, porteeBord: 24, porteeContour: 36, nbBord: 4, intensite: 1.35 } },
  discret: { nom: "Discret (rappel seul)", resume: "Seulement le rond jaune au-dessus d'une porte, quand on en approche, comme la flèche du Kafmonde.", v: { rappel: 1, bord: 0, contour: 0, seuil: 0, porteeRappel: 5, porteeRappelDedans: 8, porteeBord: 14, porteeContour: 24, nbBord: 2, intensite: 1 } },
  aucun: { nom: "Aucun repère", resume: "Les portes sans repères, comme avant.", v: { rappel: 0, bord: 0, contour: 0, seuil: 0 } },
};
export function appliquerPresetPortes(id) {
  const p = PRESETS_PORTES[id];
  if (!p) return false;
  for (const [k, v] of Object.entries(p.v)) if (REGLAGES_PORTES[k]) REGLAGES_PORTES[k].v = v;
  return true;
}

const JAUNE = "rgba(255, 211, 46, 0.95)", ENCRE = "#1f1226";
const HAUT_PORTE = 2.25;

// Le style, posé une fois : le rond jaune du Kafmonde, cerné d'encre, qui flotte.
function poserStyle() {
  if (document.getElementById("style-portes")) return;
  const s = document.createElement("style");
  s.id = "style-portes";
  s.textContent = `
    .repere-porte { position: fixed; left: 0; top: 0; pointer-events: none; opacity: 0; transition: opacity 0.25s ease; will-change: transform, opacity; z-index: 3; }
    .repere-porte.vu { opacity: var(--a, 1); }
    .repere-porte .rond { position: absolute; left: -13px; top: -13px; width: 26px; height: 26px; border-radius: 50%; background: ${JAUNE}; border: 2.5px solid ${ENCRE}; box-sizing: border-box; box-shadow: 0 2px 6px rgba(0,0,0,.35); }
    .repere-porte .rond svg { position: absolute; left: 50%; top: 50%; width: 14px; height: 14px; margin: -7px 0 0 -7px; overflow: visible; }
    .repere-porte .nom { position: absolute; left: 0; bottom: 18px; transform: translateX(-50%); color: #fff; font: 700 12px/1 var(--k-police, system-ui, sans-serif); white-space: nowrap;
      text-shadow: -1.5px 0 ${ENCRE}, 1.5px 0 ${ENCRE}, 0 -1.5px ${ENCRE}, 0 1.5px ${ENCRE}, -1px -1px ${ENCRE}, 1px 1px ${ENCRE}, -1px 1px ${ENCRE}, 1px -1px ${ENCRE}; }
    .repere-porte.rappel .flotte { animation: repere-flotte 1.05s ease-in-out infinite; }
    @keyframes repere-flotte { 0%, 100% { transform: translateY(-4px); } 50% { transform: translateY(4px); } }
    .repere-porte.bord .rond { left: -10px; top: -10px; width: 20px; height: 20px; border-width: 2px; }
    .repere-porte.bord .rond svg { width: 11px; height: 11px; margin: -5.5px 0 0 -5.5px; }
    .repere-porte.bord .nom { bottom: auto; top: 13px; font-size: 11px; }
  `;
  document.head.append(s);
}
// La flèche ↓ du Kafmonde : un trait et sa pointe, à l'encre.
const FLECHE = `<svg viewBox="-7 -7 14 14"><path d="M0 -6 L0 5 M-5 0 L0 6 L5 0" fill="none" stroke="${ENCRE}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function element(genre) {
  const el = document.createElement("div");
  el.className = `repere-porte ${genre}`;
  el.innerHTML = `<div class="flotte"><div class="rond">${FLECHE}</div><div class="nom"></div></div>`;
  document.body.append(el);
  return { el, nom: el.querySelector(".nom"), fleche: el.querySelector("svg"), vu: false, texte: "" };
}
function montrer(r, vu, x = 0, y = 0, texte = "", a = 1) {
  if (vu) r.el.style.setProperty("--a", a.toFixed(2));
  if (vu) r.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  if (vu !== r.vu) { r.vu = vu; r.el.classList.toggle("vu", vu); }
  if (vu && texte !== r.texte) { r.texte = texte; r.nom.textContent = texte; }
}

/* Le cadre d'une porte, en jaune, qui ne se dessine que là où elle est cachée (depthFunc : plus loin que ce qui est déjà peint), comme la silhouette du
   perso. Un trait net (les montants, le linteau), d'épaisseur constante à l'écran, doublé d'un filet d'encre à l'intérieur pour se lire sur un mur
   clair ; rien dedans : un fond teinté et un halo faisaient, sous un auvent, un panneau jaune pâle qu'on prenait pour un défaut. Plus léger vers le
   seuil. Il est posé un peu en avant de la porte, du côté de la caméra : une porte qu'on voit le cache, il disparaît. */
const geoPorte = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
function matContour() {
  return new THREE.ShaderMaterial({
    uniforms: { uTaille: { value: new THREE.Vector2(1, 2) }, uA: { value: 0 }, uTrait: { value: REGLAGES_PORTES.trait.v } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec2 uTaille; uniform float uA, uTrait; varying vec2 vUv;
      void main() {
        vec2 m = vUv * uTaille;
        // La distance au bord le plus proche (les montants, le linteau), en mètres puis en pixels.
        float d = min(min(m.x, uTaille.x - m.x), uTaille.y - m.y);
        float px = d / max(fwidth(d), 1e-5);
        float trait = 1.0 - smoothstep(uTrait - 0.5, uTrait + 0.5, px);
        float encre = (1.0 - smoothstep(uTrait + 0.9, uTrait + 1.9, px)) * (1.0 - trait);
        float a = max(trait, encre * 0.8) * mix(0.4, 1.0, smoothstep(0.0, 0.7, m.y));
        if (a < 0.01) discard;
        gl_FragColor = vec4(mix(vec3(0.12, 0.07, 0.15), vec3(1.0, 0.83, 0.18), trait), a * uA);
      }`,
    transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide,
  });
}

/* Une porte vraiment cachée ? Le contour ne dit rien quand elle se voit à peine moins bien (le bord d'un auvent sur le haut du chambranle, une rampe
   à fuseaux) : on regarde neuf points de la porte, et l'on compte ceux qu'un occultant cache. Un auvent, un plancher (garde, sous) cachent par leur
   dessus ; un bâtiment, un mur, par leur volume ; une balustrade, une rampe ajourée ne cachent rien ; ce qui est déjà coupé non plus. */
function traverse(poly, ax, ay, az, bx, by, bz, h) {
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [cx, cz] = poly[j], [dx, dz] = poly[i];
    const d = (bx - ax) * (dz - cz) - (bz - az) * (dx - cx);
    if (Math.abs(d) < 1e-9) continue;
    const t = ((cx - ax) * (dz - cz) - (cz - az) * (dx - cx)) / d;
    const u = ((cx - ax) * (bz - az) - (cz - az) * (bx - ax)) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1 && ay + (by - ay) * t < h) return true;
  }
  return false;
}
function boiteDe(o) {
  if (o.boitePortes) return o.boitePortes;
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const [x, z] of o.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return (o.boitePortes = [x0, x1, z0, z1]);
}
function cachePar(o, C, P) {
  if (!o.poly || o.siSous || o.ajoure || o.auDessus !== undefined || (o.opacite ?? 1) < 0.98) return false;
  const [x0, x1, z0, z1] = boiteDe(o);
  if (Math.max(C.x, P.x) < x0 || Math.min(C.x, P.x) > x1 || Math.max(C.z, P.z) < z0 || Math.min(C.z, P.z) > z1) return false;
  if (o.sous || o.garde) {
    const y = o.h - 0.2, t = (y - C.y) / (P.y - C.y || 1e-6);
    return t > 0 && t < 1 && dansPoly(o.poly, C.x + (P.x - C.x) * t, C.z + (P.z - C.z) * t);
  }
  // Le bâtiment de la porte (son contour prend souvent le porche) : il ne la cache que vue de derrière, ce que partCachee sait déjà.
  if (dansPoly(o.poly, P.x, P.z)) return false;
  return traverse(o.poly, C.x, C.y, C.z, P.x, P.y, P.z, o.h);
}
const sonde = new THREE.Vector3();
function partCachee(d, C, occultants, cote, dehors) {
  // Dehors, une porte qu'on voit de derrière son bâtiment : toute cachée. (Dedans, son mur est coupé quand on est derrière lui.)
  if (dehors && !d.passage && cote > 0) return 1;
  let n = 0;
  const rx = d.nz, rz = -d.nx;
  for (const u of [-0.3, 0, 0.3]) for (const v of [0.3, 0.55, 0.8]) {
    // Du côté de la caméra, à 35 cm du mur : hors de son épaisseur, devant le chambranle.
    sonde.set(d.x + rx * u * d.l + d.nx * 0.35 * cote, d.y + v * d.h, d.z + rz * u * d.l + d.nz * 0.35 * cote);
    for (const o of occultants) if (cachePar(o, C, sonde)) { n += 1; break; }
  }
  return n / 9;
}
// Le seuil : une flaque de lumière chaude, au sol, devant la porte (des deux côtés pour un passage).
function matSeuil() {
  return new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform float uA; varying vec2 vUv;
      void main() {
        vec2 q = (vUv - 0.5) * 2.0;
        float a = (1.0 - smoothstep(0.2, 1.0, length(q * vec2(0.85, 1.0)))) * 0.45;
        gl_FragColor = vec4(vec3(1.0, 0.78, 0.36) * a * uA, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

/* Une porte : x, y (son seuil), z ; nx, nz : vers où l'on pousse pour la passer (pour un passage, un des deux sens) ; l : sa largeur ; h : sa hauteur ;
   nom : ce qu'il y a derrière (ou une fonction du côté où l'on est) ; passage : on la passe dans les deux sens. */
function porte(o) { return { h: HAUT_PORTE, passage: false, ...o, contour: null, seuil: null, d: 1e9 }; }
const capital = (t) => (t ? t[0].toUpperCase() + t.slice(1) : "");
function dansPoly(poly, x, z) {
  let dans = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    if ((az > z) !== (bz > z) && x < ((ax - bx) * (z - bz)) / (az - bz) + bx) dans = !dans;
  }
  return dans;
}

/* Les portes d'une pièce : ses sorties, et ses passages vers ses autres parties. */
function portesDePiece(piece) {
  const p = piece.p, liste = [];
  // Les sorties vers la rue (ou le balcon) : on les passe vers le dehors.
  if (p.entrees) for (const e of p.entrees) {
    const [lnx, lnz] = e.ln || [e.nx, e.nz];
    liste.push(porte({ x: e.lx, y: e.ly ?? 0, z: e.lz, nx: -lnx, nz: -lnz, l: e.l, nom: (e.ly ?? 0) > 1 ? "Balcon" : "Sortie" }));
  } else liste.push(porte({ x: p.u, y: 0, z: p.d / 2, nx: 0, nz: 1, l: p.largeurPorte || 1.2, nom: "Sortie" }));
  // Les passages entre les parties d'une boutique : les trous entre deux cloisons sur la même ligne.
  const cl = (p.meubles || []).filter((m) => m.t === "cloison").map((m) => {
    const q = (m.q || 0) % 2, w = m.w || 1;
    return q ? { ligne: m.x, a: m.z - w / 2, b: m.z + w / 2, q } : { ligne: m.z, a: m.x - w / 2, b: m.x + w / 2, q };
  });
  for (const c of cl) {
    // Le bout de cloison suivant sur la même ligne.
    const suite = cl.filter((k) => k !== c && k.q === c.q && Math.abs(k.ligne - c.ligne) < 0.05 && k.a > c.b - 0.01).sort((k1, k2) => k1.a - k2.a)[0];
    if (!suite || suite.a - c.b < 0.5 || suite.a - c.b > 2.6) continue;
    const m = (c.b + suite.a) / 2, l = suite.a - c.b;
    liste.push(porte(c.q ? { x: c.ligne, y: 0, z: m, nx: 1, nz: 0, l, passage: true } : { x: m, y: 0, z: c.ligne, nx: 0, nz: 1, l, passage: true }));
  }
  // Les portes des cloisons de l'étage (les chambres) : un mètre de large, au plancher du haut.
  const e = p.etage;
  /* Leur nom : « Chambre » du côté où il y a un lit, « Couloir » de l'autre (l'hôtel) ; les deux plans de l'étage n'en ont pas (« haut »). nomsEtage[0] :
     ce qu'il y a du côté où l'on pousse (n), [1] : de l'autre. */
  const lits = (e?.meubles || []).filter((m) => m.t === "lit");
  const nomCote = (x, z, nx, nz) => (lits.some((m) => Math.hypot(m.x - x, m.z - z) < 12 && (m.x - x) * nx + (m.z - z) * nz > 0.3) ? "Chambre" : "Couloir");
  for (const [x1, z1, x2, z2, places] of e?.cloisons || []) {
    const L = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / L, uz = (z2 - z1) / L;
    for (const t of places || []) {
      const x = x1 + ux * t, z = z1 + uz * t;
      liste.push(porte({ x, y: e.h, z, nx: -uz, nz: ux, l: 1, h: 2.1, passage: true, nomsEtage: [nomCote(x, z, -uz, ux), nomCote(x, z, uz, -ux)] }));
    }
  }
  /* Les escaliers sont des passages aussi : un repère au pied (vers l'étage), un en haut (vers le bas). Pas de cadre à dessiner : seulement le rond.
     Ceux du saloon viennent de saloon-dedans.js (escaliers). */
  if (e?.esc) {
    const s = e.esc, sens = Math.sign(s.z1 - s.z0) || 1, x = (s.x1 + s.x2) / 2, l = Math.abs(s.x2 - s.x1);
    liste.push(porte({ x, y: 0, z: s.z0 - sens * 0.3, nx: 0, nz: sens, l, h: 1.4, escalier: true, nom: "Étage" }));
    liste.push(porte({ x, y: e.h, z: s.z1 + sens * 0.3, nx: 0, nz: -sens, l, h: 1.4, escalier: true, nom: "En bas" }));
  }
  for (const q of piece.escaliers || []) liste.push(porte({ h: 1.4, ...q, escalier: true }));
  // Le saloon : ses portes intérieures ouvertes, relevées en construisant ses murs (saloon-dedans.js, passages).
  for (const q of piece.passages || []) liste.push(porte({ x: q.x, y: q.y, z: q.z, nx: q.nx, nz: q.nz, l: q.l, h: Math.min(2.25, q.h || 2.2), passage: true }));
  /* De chaque côté d'une porte, le plan (cadres.js) où l'on est : une porte ne se montre que du plan qui y mène (de la galerie du saloon, les portes des
     chambres, pas celle qui va d'une chambre à l'autre). Le nom d'un passage : le plan de l'autre côté, s'il en a un qui parle (pas « bas », « haut », « pièce »). */
  const plans = (piece.plansDecor ??= plansDe(p));
  for (const d of liste) {
    const planEn = (s) => planOu(plans, d.x + d.nx * 1.2 * s, d.y + 0.5, d.z + d.nz * 1.2 * s);
    d.cotes = d.passage ? [planEn(1), planEn(-1)] : [null, planEn(-1)];
    if (d.passage) d.noms = d.cotes.map((q, i) => (q && !["piece", "bas", "haut"].includes(q.nom) ? capital(q.nom) : d.nomsEtage?.[i] || ""));
  }
  return liste;
}
function planOu(plans, x, y, z) {
  return plans.find((k) => dansPoly(k.poly, x, z) && (k.yMin === undefined || y >= k.yMin) && (k.yMax === undefined || y <= k.yMax) && (k.y === undefined || k.y === null || Math.abs(k.y - y) < 2)) || null;
}

/* PIECES : les pièces (interieurs-plan.js) ; sol(x, z, yMax) : le sol de la ville sous un point. */
/* occultants() : ce qui peut cacher une porte, là où l'on est (dehors, ou la pièce). */
export function creerReperesPortes({ PIECES, sol, occultants = () => [] }) {
  poserStyle();
  const dehors = [];
  for (const [id, P0] of Object.entries(PIECES)) {
    for (const e of P0.entrees || [P0.entree]) {
      const haut = (e.yMin ?? 0) > 1;
      const y = sol(e.x - e.nx * 0.5, e.z - e.nz * 0.5, haut ? e.yMin + 1.5 : 2);
      dehors.push(porte({ x: e.x, y, z: e.z, nx: e.nx, nz: e.nz, l: e.l || 1.2, h: Math.max(HAUT_PORTE, Math.min(2.6, (e.l || 1.2) * 1.2)), nom: P0.nom, id }));
    }
  }
  const rappels = [element("rappel"), element("rappel"), element("rappel")];
  const bords = Array.from({ length: 6 }, () => element("bord"));
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  const R = REGLAGES_PORTES;
  let scenePosee = null;

  // Les cadres et les seuils, posés dans la scène de ces portes la première fois qu'on y passe.
  function poser(scene, liste) {
    for (const d of liste) {
      if (d.contour) continue;
      const m = new THREE.Mesh(geoPorte, matContour());
      m.material.uniforms.uTaille.value.set(d.l, d.h);
      m.scale.set(d.l, d.h, 1);
      m.rotation.y = Math.atan2(d.nx, d.nz);
      m.renderOrder = 6;
      m.layers.set(1);
      m.visible = false;
      m.frustumCulled = false;
      m.name = "repere-porte";
      scene.add(m);
      d.contour = m;
      const s = new THREE.Mesh(new THREE.PlaneGeometry(d.l + 1.2, d.passage ? 2.6 : 1.6), matSeuil());
      s.rotation.set(-Math.PI / 2, 0, Math.atan2(d.nx, d.nz));
      // Dehors, devant la porte ; un passage, des deux côtés.
      const avance = d.passage ? 0 : -0.75;
      s.position.set(d.x + d.nx * avance, d.y + 0.03, d.z + d.nz * avance);
      s.renderOrder = 5;
      s.layers.set(1);
      s.visible = false;
      scene.add(s);
      d.seuil = s;
    }
  }

  function cacherTout(liste) {
    for (const r of rappels) montrer(r, false);
    for (const r of bords) montrer(r, false);
    for (const d of liste || []) { if (d.contour) d.contour.visible = false; if (d.seuil) d.seuil.visible = false; }
  }
  let derniere = null, avant = performance.now(), tour = 0;

  return {
    dehors,
    /* À chaque image, après la caméra : camera, la caméra active (quelle qu'elle soit) ; corps, le perso ; piece : la pièce où il est (null : dehors) ;
       scene : celle qu'on dessine ; actif : faux pendant un passage au noir, à bord du train, au montage de l'arrivée. */
    maj(camera, corps, piece, scene, actif = true) {
      const liste = piece ? (piece.portesReperes ??= portesDePiece(piece)) : dehors;
      if (derniere && derniere !== liste) cacherTout(derniere);
      derniere = liste;
      if (!actif) { cacherTout(liste); return; }
      if (scenePosee !== scene || !liste[0]?.contour) { poser(scene, liste); scenePosee = scene; }
      const I = R.intensite.v, W = innerWidth, H = innerHeight;
      const yP = corps.yVu ?? corps.y;
      const now = performance.now(), dt = Math.min(0.1, (now - avant) / 1000);
      avant = now;
      // On ne regarde ce qui cache chaque porte qu'une image sur trois (à tour de rôle) : le contour vient en un quart de seconde, ça ne se voit pas.
      tour = (tour + 1) % 3;
      const occ = occultants(piece) || [];
      // Les distances, et le côté de la caméra.
      for (const d of liste) d.d = Math.hypot(corps.x - d.x, corps.z - d.z) + Math.max(0, Math.abs(yP - d.y) - 1) * 3;
      const C = camera.position;
      camera.updateMatrixWorld();
      const vus = [];
      // Dedans : le plan où est le perso ; on ne montre que les portes qui en partent.
      const ici = piece ? planOu(piece.plansDecor, corps.x, yP + 0.5, corps.z) : null;
      for (const d of liste) {
        if (ici && d.cotes && (d.cotes[0] || d.cotes[1]) && !d.cotes.includes(ici)) { d.contour.visible = false; d.seuil.visible = false; continue; }
        // Le contour : en avant de la porte, du côté de la caméra.
        const cx = C.x - d.x, cz = C.z - d.z, face = (cx * d.nx + cz * d.nz) / (Math.hypot(cx, cz) || 1), cote = face > 0 ? 1 : -1;
        const pc = R.porteeContour.v, k = Math.min(1, Math.max(0, (pc - d.d) / Math.max(1, pc * 0.3)));
        /* Tout contre la porte, on la voit : pas de contour sous le perso. Vue de profil, une porte n'est qu'un trait : son contour, une baguette jaune qui
           ne dit rien ; il s'efface. */
        const fondu = k * Math.min(1, Math.max(0, (d.d - 1.2) / 1.5)) * Math.min(1, Math.max(0, (Math.abs(face) - 0.25) / 0.3));
        // Vraiment cachée (partCachee) : le contour vient et s'en va en un quart de seconde ; un escalier n'a pas de cadre.
        const cachee = !d.escalier && R.contour.v > 0.5 && fondu > 0.01 && (d.partC = (tour + d.d * 7) % 3 < 1 || d.partC === undefined ? partCachee(d, C, occ, cote, !piece) : d.partC) >= R.partCachee.v * (d.vuCache > 0.5 ? 0.7 : 1);
        d.vuCache = Math.max(0, Math.min(1, (d.vuCache || 0) + (cachee ? dt : -dt) * 4));
        d.contour.visible = d.vuCache > 0.01;
        if (d.contour.visible) {
          // En avant de l'épaisseur du mur et du chambranle : une porte qu'on voit le cache tout entier.
          d.contour.position.set(d.x + d.nx * 0.32 * cote, d.y, d.z + d.nz * 0.32 * cote);
          d.contour.material.uniforms.uA.value = fondu * d.vuCache * I;
          d.contour.material.uniforms.uTrait.value = R.trait.v;
        }
        d.seuil.visible = R.seuil.v > 0.5 && k > 0.01 && !d.escalier;
        if (d.seuil.visible) d.seuil.material.uniforms.uA.value = k * I;
        if (Math.abs(yP - d.y) > 2.4) continue;
        // Où tombe la porte à l'écran (le milieu de son linteau), et si elle est derrière nous.
        v.set(d.x, d.y + d.h * 0.6, d.z);
        w.copy(v).applyMatrix4(camera.matrixWorldInverse);
        const derriere = w.z > -camera.near;
        v.project(camera);
        const dansCadre = !derriere && Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.9;
        vus.push({ d, x: v.x, y: v.y, derriere, dansCadre });
      }
      // Le rappel : les deux portes les plus proches, dans le cadre, à portée. Le nom : ce qu'il y a de l'autre côté.
      vus.sort((a, b) => a.d.d - b.d.d);
      let n = 0;
      // Dedans, la pièce tient dans le cadre : ses sorties se montrent de plus loin, pour qu'on les voie d'un coup d'œil (jusqu'à trois).
      const porteeR = piece ? R.porteeRappelDedans.v : R.porteeRappel.v, nbR = piece ? 3 : 2;
      for (const q of vus) {
        if (n >= nbR) break;
        if (R.rappel.v < 0.5 || q.d.d > porteeR || !q.dansCadre) continue;
        const d = q.d;
        /* Au-dessus du linteau ; mais dedans, une porte dont le mur est entre la caméra et la pièce est dans un mur coupé (scene.js, efface) : le linteau
           n'y est plus, le rond flotterait au milieu de la pièce. Il se pose alors à hauteur de hanche, sur le seuil. */
        const coupe = piece && (camera.position.x - d.x) * d.nx + (camera.position.z - d.z) * d.nz > 0 && !d.passage && !d.escalier;
        v.set(d.x, d.y + (coupe ? 1.1 : d.h + 0.55), d.z).project(camera);
        let nom = d.nom || "";
        if (d.noms) nom = d.noms[(corps.x - d.x) * d.nx + (corps.z - d.z) * d.nz > 0 ? 1 : 0];
        montrer(rappels[n], true, ((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H, nom, Math.min(1, I));
        n += 1;
      }
      for (; n < rappels.length; n += 1) montrer(rappels[n], false);
      // Le bord : les portes à portée hors du cadre, les plus proches d'abord ; au bord de l'écran, la flèche vers elles.
      n = 0;
      const nb = Math.min(bords.length, Math.round(R.nbBord.v));
      for (const q of vus) {
        if (n >= nb) break;
        if (R.bord.v < 0.5 || q.d.d > R.porteeBord.v || q.dansCadre) continue;
        let x = q.x, y = q.y;
        if (q.derriere) { x = -x; y = -y; if (Math.hypot(x, y) < 1e-3) y = -1; }
        // Vers le bord, depuis le milieu de l'écran, à 34 px du bord (en haut, sous le nom de la pièce et l'heure).
        const mx = 1 - 34 / (W / 2), my = 1 - 34 / (H / 2), myh = 1 - 74 / (H / 2);
        const s = 1 / Math.max(Math.abs(x) / mx, y > 0 ? y / myh : -y / my, 1e-6);
        const ex = x * s, ey = y * s;
        const px = ((ex + 1) / 2) * W, py = ((1 - ey) / 2) * H;
        const angle = Math.atan2(-ey, ex) * (180 / Math.PI) - 90;
        const r = bords[n];
        r.fleche.style.transform = `rotate(${angle.toFixed(0)}deg)`;
        let nom = q.d.nom || "";
        if (q.d.noms) nom = q.d.noms[(corps.x - q.d.x) * q.d.nx + (corps.z - q.d.z) * q.d.nz > 0 ? 1 : 0];
        montrer(r, true, px, py, nom, Math.min(1, 0.85 * I * Math.min(1, (R.porteeBord.v - q.d.d) / 3)));
        n += 1;
      }
      for (; n < bords.length; n += 1) montrer(bords[n], false);
    },
  };
}
