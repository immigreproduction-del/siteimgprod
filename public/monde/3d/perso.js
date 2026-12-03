/* Armadillo en 3D — le perso reste en 2D : c'est le dessin du Kafmonde (art.js, persos.js), peint à chaque image sur une
   toile, elle-même posée debout dans la 3D et toujours tournée vers la caméra. */
import * as THREE from "./vendor/three.module.min.js";
import { MARCHE, RAYON, SAUT } from "./physique.js";
import { GLOB } from "./kit.js";
import { marquerMobile } from "./rendu.js";
import { TENUES, tenueDe, dessinerHabille } from "./tenues.js";
import { textureDeToile } from "./toiles.js";

/* Ce que le décor dit aux dessins : la carte d'ombre la plus fine qui les couvre, la teinte de l'ombre, les lampes proches. */
export const LUMIERE_2D = { tOmbre: { value: null }, mOmbre: { value: new THREE.Matrix4() }, ton: { value: new THREE.Color(1, 1, 1) }, ok: { value: 0 }, lampes: [] };
function eclairerDessin(mat) {
  const uLampe = { value: new THREE.Color(0, 0, 0) };
  mat.userData.uLampe = uLampe;
  mat.onBeforeCompile = (s) => {
    s.uniforms.tOmbreS = LUMIERE_2D.tOmbre;
    s.uniforms.mOmbreS = LUMIERE_2D.mOmbre;
    s.uniforms.uTonS = LUMIERE_2D.ton;
    s.uniforms.uOkS = LUMIERE_2D.ok;
    s.uniforms.uLampeS = uLampe;
    s.vertexShader = `varying vec3 vMondeS;\n${s.vertexShader}`.replace("#include <project_vertex>", `#include <project_vertex>\n vMondeS = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    s.fragmentShader = `#include <packing>
      uniform sampler2D tOmbreS; uniform mat4 mOmbreS; uniform vec3 uTonS, uLampeS; uniform float uOkS; varying vec3 vMondeS;
      ${s.fragmentShader}`.replace("#include <opaque_fragment>", `
      {
        float litS = 1.0;
        if (uOkS > 0.5) {
          vec4 cS = mOmbreS * vec4(vMondeS, 1.0);
          vec3 qS = cS.xyz / cS.w;
          if (qS.x > 0.002 && qS.x < 0.998 && qS.y > 0.002 && qS.y < 0.998 && qS.z < 1.0) {
            litS = 0.0;
            for (int k = 0; k < 4; k++) {
              vec2 oS = vec2(k < 2 ? -0.00018 : 0.00018, (k == 0 || k == 2) ? -0.00018 : 0.00018);
              litS += step(qS.z - 0.0007, unpackRGBAToDepth(texture2D(tOmbreS, qS.xy + oS)));
            }
            litS *= 0.25;
          }
        }
        outgoingLight *= mix(uTonS, vec3(1.0), litS);
        outgoingLight += outgoingLight * uLampeS;
      }
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => "dessin-eclaire";
  return mat;
}
// La lueur des lampes à cet endroit, à la même loi que dans le rendu. Un dessin n'a pas d'orientation : il prend tout.
function lueurEn(x, y, z, sortie) {
  sortie.setRGB(0, 0, 0);
  for (const l of LUMIERE_2D.lampes) {
    const dx = l.x - x, dy = l.y - y - 0.6, dz = l.z - z;
    const d2 = dx * dx + dy * dy + dz * dz;
    const r = l.r;
    if (d2 > r * r) continue;
    const k1 = 1 - d2 / (r * r);
    const f = (k1 * k1 * l.i * 0.55) / (1.9 + d2 * 0.42);
    const c = l.c;
    sortie.r += c[0] * f;
    sortie.g += c[1] * f;
    sortie.b += c[2] * f;
  }
  const m = Math.max(sortie.r, sortie.g, sortie.b);
  if (m > 0.2) sortie.multiplyScalar((0.2 + 0.12 * (1 - Math.exp(-(m - 0.2) / 0.5))) / m);
}

/* Une caméra « droite » regarde à l'horizontale : un dessin debout est parallèle à l'image, il y garde ses proportions. Vue de haut, elle
   s'incline un peu (main.js, bascule) et le verrait tassé : vu sous le regard phi (sous l'horizontale), sa hauteur à l'écran ne fait plus
   que cos(phi) / cos(phi - bascule) de sa largeur. On l'allonge d'autant, depuis les pieds : il reste le même dessin qu'avant. */
function grandir(camera, x, y, z) {
  const b = camera.userData.bascule || 0;
  if (!b) return 1;
  const C = camera.position, phi = Math.atan2(C.y - y - 0.65, Math.hypot(C.x - x, C.z - z));
  return Math.min(3, Math.cos(phi - b) / Math.max(0.05, Math.cos(phi)));
}

/* Assis : le perso est un dessin plat, la chaise est en 3D. Vu de derrière la chaise, son dossier passait devant le ventre du dessin (capture 48),
   et le dessin, avancé vers la caméra pour ne pas être coupé par un montant de porte, s'éloignait de la table. Assis, on ne l'avance plus :
   il reste sur l'assise, un peu vers la table, et c'est sa profondeur seule qu'on rapproche de la caméra, juste de quoi passer devant le dossier,
   en le rapetissant d'autant pour qu'à l'écran rien ne bouge. Vu de face, la table reste devant lui et cache ses jambes, comme il se doit.
   dossier : { fx, fz } où l'on regarde, dos (à combien derrière le milieu de l'assise passe le dossier, 0 : pas de dossier), large (sa demi-largeur), avance (vers la table). */
export const DOSSIER_CHAISE = { dos: 0.31, large: 0.27, avance: 0.07 };
// Le banc des trottoirs (pieces.js) : son dossier, deux planches à 16 cm derrière l'assise.
export const DOSSIER_BANC = { dos: 0.19, large: 0.3, avance: 0 };
function reculAssis(d, x, z, C) {
  if (!d.dos) return 0.05;
  const cx = C.x - x, cz = C.z - z, n = Math.hypot(cx, cz) || 1;
  const cos = (cx * d.fx + cz * d.fz) / n, sin = Math.abs(cx * d.fz - cz * d.fx) / n;
  // Le point du dossier le plus proche de la caméra, compté le long du regard ; de côté, le dossier est à côté du dessin : la moitié de sa largeur suffit.
  return Math.min(0.62, Math.max(0.05, (d.large || 0) * 0.5 * sin - (d.dos + (d.avance || 0)) * cos + 0.07));
}
// Rapproche le dessin de la caméra de d mètres, sur le rayon qui va de l'objectif à lui, et le rapetisse d'autant : même image, autre profondeur.
function versObjectif(plan, C, d) {
  const D = plan.position.distanceTo(C);
  if (D < d + 0.4) return;
  const k = (D - d) / D;
  plan.position.lerpVectors(C, plan.position, k);
  plan.scale.x *= k;
  plan.scale.y *= k;
}

/* Quand le perso passe près de quelqu'un. Le dessin est plat : se tourner vers lui, c'est le basculer tout entier d'un bord à l'autre, et cela se voit
   de loin. Avant, tous ceux qui ne marchaient pas le faisaient dès qu'on approchait à 2,5 m (au saloon, à 2,6 m), et se retournaient en le laissant :
   deux bascules par personne et par passage. Maintenant, la plupart continuent ce qu'ils font. On décide une fois par passage, en arrivant à 3,2 m :
   - qui est occupé (il marche, parle, travaille, dort, joue) ou nous tourne le dos ne fait rien ;
   - les autres le suivent parfois des yeux, sans bouger (les pupilles du dessin, anim.gazeX) ;
   - quelques-uns se tournent vraiment, d'autant plus volontiers qu'ils nous faisaient déjà à peu près face (alors le dessin ne bascule pas, ou à peine).
   Cela vient après un temps (0,4 à 1,3 s), dure un moment (1,8 à 3,6 s), puis il revient à ce qu'il regardait. On l'oublie au-delà de 5,5 m.
   r : son état, gardé d'un passage à l'autre ; (ex, ez) : de lui au perso, d leur distance ; (fx, fz) : ce qu'il regarde.
   Rend 2 : il se tourne vers le perso ; 1 : il le suit des yeux ; 0 : rien. */
export const REGARD = { voit: 3.2, oublie: 5.5, yeux: 0.32 };
export function regardPassant(r, ex, ez, d, fx, fz, occupe, dt) {
  if (d > REGARD.oublie) { r.passe = false; r.mode = 0; return 0; }
  if (!r.passe && d < REGARD.voit) {
    r.passe = true;
    r.mode = 0;
    const nf = Math.hypot(fx, fz), cos = nf > 1e-3 && d > 1e-3 ? (fx * ex + fz * ez) / (nf * d) : 0;
    // Dans son dos (au-delà d'un quart de tour et un peu), il ne nous voit pas.
    if (!occupe && cos > -0.25) {
      const u = Math.random(), seTourne = 0.05 + 0.25 * Math.max(0, cos);
      r.mode = u < seTourne ? 2 : u < seTourne + REGARD.yeux ? 1 : 0;
      r.attente = 0.4 + Math.random() * 0.9;
      r.t = 1.8 + Math.random() * 1.8;
    }
  }
  if (!r.mode) return 0;
  if (occupe) { r.mode = 0; return 0; }
  if (r.attente > 0) { r.attente -= dt; return 0; }
  r.t -= dt;
  if (r.t <= 0) r.mode = 0;
  return r.mode;
}

const COTE = 400;                 // la toile, en pixels
const ZOOM = 2.6;                 // pixels de toile par pixel du jeu 2D
const PIEDS = 24;                 // marge sous les pieds, en pixels de toile
const METRES_PAR_PIXEL = 0.0178;  // un pixel du jeu 2D, en mètres : le perso fait environ 1,3 m, un peu plus de la moitié d'une porte, comme sur les dessins du Kafmonde

// Le perso garde l'apparence qu'on lui a choisie au Kafmonde. Un nouveau venu, qui n'en a pas : un œuf d'une couleur au hasard, coiffé d'un chapeau de cowboy.
function apparence() {
  try {
    const look = JSON.parse(localStorage.getItem("monde-look") || "null");
    if (look && [look.c, look.e, look.h].every(Number.isInteger)) return { look, tenue: {} };
  } catch {}
  return { look: { c: Math.floor(Math.random() * window.WorldArt.COLORS.length), e: 0, h: 0 }, tenue: { cowboy: "sable" } };
}

/* ---------------------------------------------------------------------------------------- ce que disent les gens
   Une bulle comme celles du saloon (envies.js), au-dessus de la tête. Elle suit la tête à chaque image (majBulles, appelé avec le perso) ;
   elle s'efface à son heure, dès que celui qui parle n'est plus dans le monde du perso (il est dehors et l'on entre dans une pièce, ou l'inverse),
   ou s'il n'est plus tenu à jour depuis une seconde. */
const bulles = new Set();
const vb = new THREE.Vector3();
function majBulles(camera, now, monde) {
  for (const b of bulles) {
    if (now > b.fin || b.monde !== monde || now - b.f.vuA > 1000) { b.el.remove(); bulles.delete(b); continue; }
    vb.set(b.f.tete[0], b.f.tete[1], b.f.tete[2]).project(camera);
    const vu = vb.z < 1 && Math.abs(vb.x) < 1.1 && Math.abs(vb.y) < 1.1;
    b.el.style.opacity = vu ? String(Math.min(1, (b.fin - now) / 300)) : "0";
    b.el.style.left = `${((vb.x + 1) / 2) * innerWidth}px`;
    b.el.style.top = `${((1 - vb.y) / 2) * innerHeight}px`;
  }
}

const ANIM = () => ({ walk: 0, climb: 0, blinkAt: performance.now() + 2000 + Math.random() * 3000, blinkUntil: 0, turn: 1, breath: Math.random() * 3, still: 0, gazeX: 0, gazeY: 0 });
const TOILE_FIG = 256, ZOOM_FIG = TOILE_FIG / (COTE / ZOOM), PIEDS_FIG = (PIEDS / COTE) * TOILE_FIG;
let tourDeToile = 0;
/* Un passant : le dessin du Kafmonde, avec l'apparence de son rôle (qui : un nom de TENUES, ou une tenue), sinon une apparence tirée de sa graine.
   Toile dessinée six fois par seconde, et seulement quand il est assez près. */
// Le ciel du moment : le perso le reçoit à chaque image, les figurants s'en servent pour leur ombre.
let cielCourant = null;
export function creerFigurant(scene, graine, qui = null) {
  const tenue = (typeof qui === "string" ? TENUES[qui] : qui) || tenueDe(graine);
  const A = window.WorldArt;
  const toile = document.createElement("canvas");
  toile.width = toile.height = TOILE_FIG;
  const ctx = toile.getContext("2d");
  // Envoyée à la carte par toiles.js : droit en sRGB, chaque envoi coûtait plus d'une milliseconde.
  const texture = textureDeToile(toile);
  const taille = (COTE / ZOOM) * METRES_PAR_PIXEL;
  /* forceSinglePass : ce qui est transparent et a deux faces, three le dessine deux fois (le dos, puis la face), en recalculant son programme à
     chaque fois. Un dessin est plat, on n'en voit jamais qu'un côté : une seule fois suffit, l'image est la même. */
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille), eclairerDessin(new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, forceSinglePass: true })));
  plan.renderOrder = 2;
  scene.add(plan);
  // Il marche : la reconstruction de l'image le suit (rendu.js, MOBILES). Son ombre, non : ils sont des dizaines, et elle se voit peu.
  marquerMobile(plan, { dessin: true });
  const ombre = new THREE.Mesh(new THREE.CircleGeometry(0.4, 14), new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.25, depthWrite: false }));
  ombre.rotation.x = -Math.PI / 2;
  ombre.renderOrder = 1;
  scene.add(ombre);
  // Son ombre : son dessin couché au sol, comme celle du perso.
  const ombreDessin = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille), new THREE.MeshBasicMaterial({ map: texture, color: "#000000", transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, alphaTest: 0.04 }));
  ombreDessin.renderOrder = 1;
  ombreDessin.matrixAutoUpdate = false;
  ombreDessin.frustumCulled = false;
  ombreDessin.visible = false;
  scene.add(ombreDessin);
  const decale = taille / 2 - (PIEDS_FIG / TOILE_FIG) * taille;
  const body = window.WorldPhysics.create({ x: 0, y: 0 });
  body.ground = {};
  const person = {
    id: `figurant-${graine}`, name: "", avatar: "", xp: 0, drink: null, body, offsetX: 0, offsetY: 0,
    look: { e: 0, h: 0, ...tenue.look },
    anim: ANIM(), bubbles: [], emote: null, joinedAt: performance.now(),
  };
  const vd = new THREE.Vector3();
  let compte = (tourDeToile += 1) * 3;
  let dessine = false, posture = "";
  return {
    // Son dessin : une envie (envies.js) lui met une bouteille en main, le fait applaudir.
    person,
    tenue,
    // Le haut de sa tête dans le monde (pour sa bulle), et quand on l'a tenu à jour pour la dernière fois.
    tete: [0, 0, 0], vuA: -1e9,
    // Il dit quelque chose : une bulle au-dessus de lui, ms millisecondes. Une seule à la fois.
    dire(texte, now, ms = 2800) {
      for (const b of bulles) if (b.f === this) { b.el.remove(); bulles.delete(b); }
      const el = document.createElement("div");
      el.className = "bulle-envie";
      el.textContent = texte;
      el.style.opacity = "0";
      document.body.append(el);
      bulles.add({ el, f: this, fin: now + ms, monde: scene });
    },
    /* Ce que les gens font en plus de marcher (gens.js) : fondu de 0 (pas là) à 1, assis (sur un banc ou par terre), appui (le poteau [x, z] contre lequel il s'adosse),
       solY (le sol sous un assis, pour son ombre), lanterne (la ronde du soir : il la tient allumée). geste (« wave » : la main levée) et mimique (un smiley du Kafmonde : 1 rire, 4 clin d'œil, 9 dodo ; -1 pour rien) durent ms millisecondes. */
    fondu: 1, assis: false, appui: null, solY: null, lanterne: false,
    // oeil : [x, z], ce qu'il suit des yeux sans tourner la tête (le perso qui passe, voir regardPassant) ; null : il regarde devant lui.
    oeil: null,
    // Le siège où il est assis, s'il a un dossier : voir DOSSIER_CHAISE.
    dossier: null,
    /* jeu : il est au piano et joue (pianistes.js, gesteAuPiano, plus clavier : [x, z] le milieu des touches, long : leur sens) ; sa toile est alors
       redessinée une image sur deux, pour que les mains tombent sur les notes.
       objet : ce qu'il a en main (OBJETS, tenues.js : un balai, un seau, un télégramme…). penche : [x, z], le vent qu'il prend (sa force, de 0 à 1, dans sa direction) :
       il se penche dedans, par crans, pour que la toile ne soit pas redessinée à chaque souffle (voir gens.js). */
    objet: null, penche: null, jeu: null,
    geste(nom, now, ms) { const g = window.WorldGestes?.LIST.findIndex((l) => l?.id === nom) ?? -1; person.gesture = g >= 0 ? { g, at: now, until: now + ms } : null; },
    mimique(e, now, ms) { person.emote = e >= 0 ? { e, at: now, until: now + ms } : null; },
    montrer(oui) {
      plan.visible = oui;
      ombre.visible = oui;
      if (!oui) {
        ombreDessin.visible = false;
        for (const b of bulles) if (b.f === this) { b.el.remove(); bulles.delete(b); }
      }
    },
    cacher() { this.montrer(false); },
    maj(x, y, z, vx, vz, camera, now, dt, teinte, pres = true, faceX = 0, faceZ = 0) {
      const { anim } = person;
      if (!plan.visible) { plan.visible = true; ombre.visible = true; }
      const dos = this.assis ? this.dossier : null;
      if (dos) { x += dos.fx * (dos.avance || 0); z += dos.fz * (dos.avance || 0); }
      // Assis, adossé (penché vers le poteau, de son côté à l'écran) : la toile est redessinée tout de suite quand la posture change.
      body.sit = this.assis;
      person.windLean = 0;
      if (this.appui) {
        camera.getWorldDirection(vd);
        const cote = (this.appui[0] - x) * -vd.z + (this.appui[1] - z) * vd.x;
        person.windLean = Math.sign(cote) * 0.09;
      } else if (this.penche && !this.assis) {
        camera.getWorldDirection(vd);
        const lat = this.penche[0] * -vd.z + this.penche[1] * vd.x;
        person.windLean = -Math.round(lat * 2) * 0.035;
      }
      const p = `${this.assis}${person.windLean}${this.objet}`;
      if (p !== posture) { posture = p; dessine = false; }
      const vitesse = Math.hypot(vx, vz);
      body.vx = (vitesse / MARCHE) * 250;
      body.vy = 0;
      camera.getWorldDirection(vd);
      const lat = vx * -vd.z + vz * vd.x;
      if (Math.abs(lat) > 0.2) body.d = lat > 0 ? 1 : -1;
      else if (vitesse < 0.1 && (faceX || faceZ)) {
        // Immobile : il regarde vers ce qui l'occupe.
        const lf = faceX * -vd.z + faceZ * vd.x;
        if (Math.abs(lf) > 0.05) body.d = lf > 0 ? 1 : -1;
      }
      // Les pupilles glissent vers ce qu'il suit des yeux, du côté de l'écran où c'est, et reviennent au milieu. La toile se redessine à son rythme.
      const yeux = this.oeil ? Math.sign((this.oeil[0] - x) * -vd.z + (this.oeil[1] - z) * vd.x) * 0.9 : 0;
      anim.gazeX += (yeux - anim.gazeX) * Math.min(1, dt * 6);
      anim.walk += body.vx * dt * 0.052;
      anim.turn += (body.d - anim.turn) * Math.min(1, dt * 10);
      anim.breath += dt;
      if (now > anim.blinkAt) { anim.blinkUntil = now + 130; anim.blinkAt = now + 1800 + Math.random() * 4200; }
      compte += 1;
      const jeu = this.jeu;
      if (jeu) {
        // Le clavier vu d'ici : pour chaque main, de combien sa touche est à côté de lui sur l'écran (en pixels du jeu 2D), et si elle est derrière lui.
        const rx = -vd.z, rz = vd.x;
        jeu.ecran = jeu.mains.map((m) => {
          const ex = jeu.clavier[0] + jeu.long[0] * m.x * 0.55 - x, ez = jeu.clavier[1] + jeu.long[1] * m.x * 0.55 - z;
          return { dx: (ex * rx + ez * rz) / METRES_PAR_PIXEL, derriere: (ex * vd.x + ez * vd.z) / Math.max(0.1, Math.hypot(ex, ez)) };
        });
      }
      if ((pres && compte % (jeu ? 2 : 10) === 0) || !dessine) {
        dessine = true;
        ctx.clearRect(0, 0, TOILE_FIG, TOILE_FIG);
        ctx.save();
        ctx.translate(TOILE_FIG / 2, TOILE_FIG - PIEDS_FIG);
        ctx.scale(ZOOM_FIG, ZOOM_FIG);
        dessinerHabille(ctx, person, tenue, now, this.lanterne, this.objet, jeu);
        ctx.restore();
        texture.needsUpdate = true;
      }
      plan.material.color.setScalar(teinte);
      lueurEn(x, y, z, plan.material.userData.uLampe.value);
      {
        // Trop près de l'objectif, ou juste entre lui et le perso : il s'allège plutôt que de boucher l'image.
        const C = camera.position, B = GLOB.uTrouB.value, Pt = GLOB.uTrouP.value;
        const wx = x - C.x, wy = y + 0.65 - C.y, wz = z - C.z;
        const vx2 = B.x - C.x, vy2 = B.y - C.y, vz2 = B.z - C.z;
        const t = (wx * vx2 + wy * vy2 + wz * vz2) / (vx2 * vx2 + vy2 * vy2 + vz2 * vz2 || 1);
        let vise = 1;
        if (Pt.x > 0.5 && t > 0 && t < Pt.y) {
          const dd = Math.hypot(wx - vx2 * t, wy - vy2 * t, wz - vz2 * t);
          vise = 0.28 + 0.72 * Math.min(1, Math.max(0, (dd - 0.55) / 0.5));
        }
        vise = Math.min(vise, 0.1 + 0.9 * Math.min(1, Math.max(0, (Math.hypot(wx, wy, wz) - 1.1) / 1.2)));
        // Il passe une porte : il s'efface ou apparaît, sans délai (le fondu est déjà doux).
        plan.material.opacity += (vise - plan.material.opacity) * Math.min(1, dt * 9);
        if (this.fondu < 1) plan.material.opacity = Math.min(plan.material.opacity, this.fondu);
        ombre.material.opacity = 0.25 * this.fondu;
      }
      const a = Math.atan2(camera.position.x - x, camera.position.z - z);
      const k = grandir(camera, x, y, z);
      plan.scale.set(1, k, 1);
      if (dos) {
        plan.position.set(x, y + decale * k, z);
        versObjectif(plan, camera.position, reculAssis(dos, x, z, camera.position));
      } else plan.position.set(x + Math.sin(a) * RAYON, y + decale * k, z + Math.cos(a) * RAYON);
      plan.rotation.y = a;
      this.vuA = now;
      this.tete[0] = x; this.tete[1] = y + ((A.topOf(person) || 55) + 6) * METRES_PAR_PIXEL * k; this.tete[2] = z;
      const sol = this.solY ?? y;
      ombre.position.set(x, sol + 0.03, z);
      const c = cielCourant;
      if (c && (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 < 8100) {
        let sx = c.ombreX, sz = c.ombreZ;
        const long = Math.hypot(sx, sz);
        if (long > 3.4) { sx *= 3.4 / long; sz *= 3.4 / long; }
        const l = Math.hypot(sx, sz) || 1;
        const rx = -sz / l, rz = sx / l;
        ombreDessin.matrix.set(
          rx, sx, 0, x + sx * decale,
          0, 0, 0, sol + 0.035,
          rz, sz, 0, z + sz * decale,
          0, 0, 0, 1,
        );
        ombreDessin.matrixWorldNeedsUpdate = true;
        ombreDessin.material.opacity = 0.42 * c.forceOmbre * this.fondu;
        ombreDessin.visible = true;
      } else ombreDessin.visible = false;
    },
  };
}

/* La silhouette d'un joueur : quand un poteau, un meuble, une rampe, une voiture le cache, on le devine au travers, en clair. Elle ne se dessine que là où
   il est caché (depthFunc : plus loin que ce qui est déjà peint). C'est une ombre chinoise : un aplat clair et son contour, sans les yeux ni la bouche.
   Avec tout son dessin à demi effacé, on croyait voir au travers de ce qui le cache : derrière la diligence, la caisse et les roues semblaient de verre.
   Elle est à tout joueur, le nôtre comme ceux des autres (creerPerso, creerJoueur) : rien n'est à faire de plus pour un joueur ajouté plus tard.
   Les figurants n'en ont pas : ils sont des dizaines, souvent derrière un étal ou une voiture, et la ville se remplirait de fantômes ; la silhouette
   dit « c'est un joueur ». Pour nous, les murs et les auvents s'abaissent devant le perso (scene.js, efface) : elle ne sert que derrière ce qui reste.
   Pour un autre joueur rien ne s'abaisse : on le devine aussi derrière une façade, ce qui aide à se retrouver. */
function silhouetteDe(plan, texture) {
  const mat = new THREE.MeshBasicMaterial({ map: texture, color: "#efe2cc", transparent: true, opacity: 0.5, alphaTest: 0.02, depthWrite: false, depthFunc: THREE.GreaterDepth, side: THREE.DoubleSide, forceSinglePass: true });
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", `
      // La forme seule : l'alpha du dessin. Le contour, là où un voisin à six pixels de toile est déjà dehors.
      float dansF = step(0.35, texture2D(map, vMapUv).a);
      vec2 pas = vec2(6.0 / ${COTE.toFixed(1)});
      float voisins = min(min(texture2D(map, vMapUv + vec2(pas.x, 0.0)).a, texture2D(map, vMapUv - vec2(pas.x, 0.0)).a), min(texture2D(map, vMapUv + vec2(0.0, pas.y)).a, texture2D(map, vMapUv - vec2(0.0, pas.y)).a));
      float bord = dansF * (1.0 - step(0.35, voisins));
      diffuseColor = vec4(mix(diffuse, vec3(0.14, 0.1, 0.07), bord), dansF * mix(opacity * 0.5, min(1.0, opacity * 1.8), bord));
    `);
  };
  // Tous les joueurs partagent le même programme : la même clé.
  mat.customProgramCacheKey = () => "silhouette-joueur";
  const silhouette = new THREE.Mesh(plan.geometry, mat);
  silhouette.renderOrder = 3;
  silhouette.layers.set(1);
  silhouette.name = "silhouette";
  plan.add(silhouette);
  return silhouette;
}

/* Un joueur : le nôtre (sans options), ou un autre (creerJoueur). o.id : le sien au Kafmonde ; o.look, o.tenue : son apparence (sinon la nôtre,
   gardée au Kafmonde). Seul le nôtre mène les bulles des figurants et dit le ciel aux dessins. */
export function creerPerso(scene, o = {}) {
  const local = !o.id;
  const toile = document.createElement("canvas");
  toile.width = toile.height = COTE;
  const ctx = toile.getContext("2d");
  const texture = textureDeToile(toile);
  const taille = (COTE / ZOOM) * METRES_PAR_PIXEL;
  const plan = new THREE.Mesh(
    new THREE.PlaneGeometry(taille, taille),
    eclairerDessin(new THREE.MeshBasicMaterial({ map: texture, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, forceSinglePass: true })),
  );
  plan.renderOrder = 2;
  const decale = taille / 2 - (PIEDS / COTE) * taille;
  scene.add(plan);
  // Sa silhouette, derrière ce qui le cache (silhouetteDe) : celle de tout joueur.
  const silhouette = silhouetteDe(plan, texture);

  const ombre = new THREE.Mesh(
    new THREE.CircleGeometry(0.34, 20),
    new THREE.MeshBasicMaterial({ color: "#2a1508", transparent: true, opacity: 0.3, depthWrite: false }),
  );
  ombre.rotation.x = -Math.PI / 2;
  ombre.renderOrder = 1;
  scene.add(ombre);
  // Sa vraie ombre : le dessin lui-même, couché au sol dans le sens du soleil. Il marche, son ombre aussi.
  const ombreDessin = new THREE.Mesh(new THREE.PlaneGeometry(taille, taille), new THREE.MeshBasicMaterial({ map: texture, color: "#000000", transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, alphaTest: 0.04 }));
  ombreDessin.renderOrder = 1;
  ombreDessin.matrixAutoUpdate = false;
  ombreDessin.frustumCulled = false;
  scene.add(ombreDessin);
  /* Caméra posée, c'est lui qui bouge le plus : la reconstruction de l'image le suit (rendu.js, MOBILES), au lieu de le laisser traîner
     derrière lui. Ses ombres ne font que glisser sur le sol : on ne garde là que peu de l'image d'avant. */
  marquerMobile(plan, { dessin: true });
  marquerMobile(ombre, { voile: true, dessin: true });
  marquerMobile(ombreDessin, { voile: true, dessin: true });

  const body = window.WorldPhysics.create({ x: 0, y: 0 });
  const { look, tenue } = o.look ? { look: { e: 0, h: 0, ...o.look }, tenue: o.tenue || {} } : apparence();
  const person = {
    id: o.id || "moi", joueur: true, name: "", avatar: "", look, xp: 0, drink: null, body, offsetX: 0, offsetY: 0,
    anim: { walk: 0, climb: 0, blinkAt: performance.now() + 2000, blinkUntil: 0, turn: 1, breath: 0, still: 0, gazeX: 0, gazeY: 0 },
    bubbles: [], emote: null, joinedAt: performance.now(),
  };
  const droite = new THREE.Vector3();
  let tour = 0;
  let etiquette = null, nomAffiche = "";
  const retirerEtiquette = () => {
    if (!etiquette) return;
    etiquette.parent?.remove(etiquette);
    etiquette.geometry.dispose();
    etiquette.material.map?.dispose();
    etiquette.material.dispose();
    etiquette = null;
  };

  return {
    person,
    silhouette,
    // Passer d'une scène à l'autre : dehors, ou dans une pièce.
    mettreDans(s) {
      s.add(plan, ombre, ombreDessin);
      if (etiquette) s.add(etiquette);
      // Resté hors de toute scène un moment (un autre joueur, dans une autre pièce), le rendu l'a oublié de ses mobiles : on le lui redit.
      marquerMobile(plan, { dessin: true });
      marquerMobile(ombre, { voile: true, dessin: true });
      marquerMobile(ombreDessin, { voile: true, dessin: true });
      marquerMobile(etiquette);
    },
    // Un autre joueur s'en va (il quitte Armadillo) : on le retire de sa scène.
    retirer() { for (const m of [plan, ombre, ombreDessin, etiquette]) m?.parent?.remove(m); },
    // Le nom au-dessus de sa tête (les autres joueurs seulement) ; vide, il disparaît. Même nom : rien à refaire.
    nommer(nom) {
      if (local) return;
      let t = typeof nom === "string" ? nom.replace(/\s+/g, " ").trim() : "";
      if (t.length > 18) t = `${t.slice(0, 17)}…`;
      if (t === nomAffiche) return;
      nomAffiche = t;
      if (!t) { retirerEtiquette(); return; }
      const echelle = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
      const police = `600 ${13 * echelle}px "Inter", system-ui, -apple-system, "Segoe UI", sans-serif`;
      const mesure = document.createElement("canvas").getContext("2d");
      mesure.font = police;
      const marge = 5 * echelle;
      const w = Math.ceil(mesure.measureText(t).width + marge * 2), h = Math.ceil(13 * echelle * 1.5 + marge);
      const toileN = document.createElement("canvas");
      toileN.width = w;
      toileN.height = h;
      const c = toileN.getContext("2d");
      c.font = police;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.lineWidth = 3.5 * echelle;
      c.strokeStyle = "rgba(30, 20, 40, .85)";
      c.strokeText(t, w / 2, h / 2);
      c.fillStyle = "#f4eef8";
      c.fillText(t, w / 2, h / 2);
      // Une nouvelle texture à chaque nom (la taille change : une texture déjà envoyée ne peut pas grandir).
      const tex = new THREE.CanvasTexture(toileN);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = false;
      tex.minFilter = tex.magFilter = THREE.LinearFilter;
      if (!etiquette) {
        // Testé contre le décor (pas de nom à travers un mur), sans y écrire ; devant le dessin et sa silhouette.
        etiquette = new THREE.Mesh(
          new THREE.PlaneGeometry(1, 1),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true }),
        );
        etiquette.renderOrder = 4;
        etiquette.name = "nom";
        etiquette.castShadow = etiquette.receiveShadow = false;
        etiquette.frustumCulled = false;
        etiquette.visible = false;
        plan.parent?.add(etiquette);
        // Le nom suit un perso qui marche : sans ses vitesses, il bavait derrière lui quand la caméra ne bouge pas.
        marquerMobile(etiquette);
      } else {
        etiquette.material.map?.dispose();
        etiquette.material.map = tex;
        etiquette.material.needsUpdate = true;
      }
      etiquette.userData.ratio = w / h;
    },
    detruire() {
      for (const m of [plan, ombre, ombreDessin]) { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); }
      retirerEtiquette();
      silhouette.material.dispose();
      texture.dispose();
    },
    majour(corps, sol, camera, dt, now, teinte = 1, ciel = null) {
      const { anim } = person;
      /* Pendant le montage de l'arrivée, la caméra est dehors et le perso dans la voiture : sa silhouette passait à travers la caisse,
         et on croyait voir un passant dans le train. Là, on ne le devine pas au travers ; on le voit par les fenêtres, ou pas du tout. */
      silhouette.visible = !corps.abord?.voyage;
      // Ce que le dessin attend : la vitesse dans ses unités à lui (250 px/s pour la marche, 930 pour le saut).
      const vitesse = Math.hypot(corps.vx, corps.vz);
      body.vx = (vitesse / MARCHE) * 250;
      body.vy = (corps.vy / SAUT) * -930;
      body.climb = Boolean(corps.echelle);
      body.ground = corps.sol || corps.echelle ? {} : null;
      if (corps.echelle) { anim.climb += Math.abs(body.vy) * dt * 0.06; body.vy = (corps.vy / SAUT) * -930; }
      body.time = corps.temps;
      body.jumped = corps.saute;
      body.landed = corps.atterri;
      body.landSpeed = corps.chute * 140;
      // Le perso regarde à gauche ou à droite de l'écran, selon son déplacement vu de la caméra.
      camera.getWorldDirection(droite);
      const rx = -droite.z, rz = droite.x;
      const lateral = corps.vx * rx + corps.vz * rz;
      if (Math.abs(lateral) > 0.3) body.d = lateral > 0 ? 1 : -1;
      anim.walk += corps.sol ? (body.vx * dt * 0.052) : 0;
      if (vitesse < 0.1 && corps.sol) anim.walk += (Math.round(anim.walk / Math.PI) * Math.PI - anim.walk) * Math.min(1, dt * 12);
      anim.turn += (body.d - anim.turn) * Math.min(1, dt * 14);
      anim.breath += dt;
      if (now > anim.blinkAt) {
        anim.blinkUntil = now + 130;
        anim.blinkAt = now + (Math.random() < 0.22 ? 260 : 1800 + Math.random() * 4200);
      }

      // Redessiner la toile et la renvoyer à la carte graphique coûte cher : une image sur deux suffit à l'œil, le déplacement reste fluide.
      tour += 1;
      if (tour % 2) {
        ctx.clearRect(0, 0, COTE, COTE);
        ctx.save();
        ctx.translate(COTE / 2, COTE - PIEDS);
        ctx.scale(ZOOM, ZOOM);
        dessinerHabille(ctx, person, tenue, now);
        ctx.restore();
        texture.needsUpdate = true;
      }

      plan.material.color.setScalar(teinte);
      lueurEn(corps.x, corps.y, corps.z, plan.material.userData.uLampe.value);
      // Le dessin est plat : on l'avance jusqu'au bord du corps, côté caméra, pour qu'un montant de porte ne le coupe pas en deux.
      const versCamera = Math.atan2(camera.position.x - corps.x, camera.position.z - corps.z);
      // Assis sur une chaise (corps.dossier, posé par envies.js) : sur l'assise, devant le dossier (voir DOSSIER_CHAISE).
      const dos = body.sit ? corps.dossier : null;
      const yv = corps.yVu ?? corps.y, xv = corps.x + (corps.ox || 0) + (dos ? dos.fx * (dos.avance || 0) : 0), zv = corps.z + (corps.oz || 0) + (dos ? dos.fz * (dos.avance || 0) : 0);
      const k = grandir(camera, xv, yv, zv);
      plan.scale.set(1, k, 1);
      if (dos) {
        plan.position.set(xv, yv + decale * k, zv);
        versObjectif(plan, camera.position, reculAssis(dos, xv, zv, camera.position));
      } else plan.position.set(xv + Math.sin(versCamera) * RAYON, yv + decale * k, zv + Math.cos(versCamera) * RAYON);
      plan.rotation.y = versCamera;
      if (local) {
        cielCourant = ciel || null;
        if (bulles.size) majBulles(camera, now, plan.parent);
      }
      const solV = corps.solVu ?? sol;
      ombre.position.set(xv, solV + 0.03, zv);
      const haut = Math.max(0, yv - solV);
      ombre.material.opacity = Math.max(0.08, 0.28 - haut * 0.12);
      ombre.scale.setScalar(Math.max(0.6, 1 - haut * 0.15));
      if (ciel) {
        // x : la largeur du dessin, en travers de l'ombre ; y : sa hauteur, couchée dans le sens de l'ombre.
        let sx = ciel.ombreX, sz = ciel.ombreZ;
        const long = Math.hypot(sx, sz);
        if (long > 3.4) { sx *= 3.4 / long; sz *= 3.4 / long; }
        const l = Math.hypot(sx, sz) || 1;
        const rx = -sz / l, rz = sx / l;
        const fx = xv + sx * haut, fz = zv + sz * haut;
        ombreDessin.matrix.set(
          rx, sx, 0, fx + sx * decale,
          0, 0, 0, solV + 0.035,
          rz, sz, 0, fz + sz * decale,
          0, 0, 0, 1,
        );
        ombreDessin.matrixWorldNeedsUpdate = true;
        ombreDessin.material.opacity = 0.42 * ciel.forceOmbre * Math.max(0.2, 1 - haut * 0.3);
        ombreDessin.visible = true;
      } else ombreDessin.visible = false;
      if (etiquette) {
        // Au-dessus de la tête (un peu plus de 1,3 m, étiré comme le dessin), face à l'écran ; taille à peu près constante à l'écran, bornée.
        const dx = camera.position.x - xv, dy = camera.position.y - (yv + 1.5 * k), dz = camera.position.z - zv;
        const dist = Math.hypot(dx, dy, dz);
        const h = Math.min(0.8, Math.max(0.2, dist * 0.05));
        // Plein jusqu'à 24 m, plus rien à 38 m ; s'efface aussi quand la caméra est tout contre (moins de 2,2 m, rien à 1,2 m).
        const fondu = Math.min(1, Math.max(0, (38 - dist) / 14)) * Math.min(1, Math.max(0, (dist - 1.2) / 1));
        etiquette.visible = fondu > 0.02 && !corps.abord?.voyage;
        if (etiquette.visible) {
          etiquette.scale.set(h * etiquette.userData.ratio, h, 1);
          etiquette.position.set(plan.position.x, yv + 1.38 * k + 0.1 + h / 2, plan.position.z);
          etiquette.quaternion.copy(camera.quaternion);
          etiquette.material.opacity = fondu;
          // La nuit, le nom s'assombrit un peu avec le décor, sans jamais devenir illisible.
          etiquette.material.color.setScalar(0.6 + 0.4 * Math.min(1, teinte));
        }
      }
    },
  };
}

/* Un autre joueur, venu du Kafmonde : le même dessin que le nôtre, avec son apparence, et sa silhouette derrière ce qui le cache. On le mène comme
   le nôtre : majour(corps, sol, camera, dt, now, teinte, ciel), avec un corps { x, y, z, vx, vy, vz, sol } tenu à jour par le réseau.
   Il faut l'avoir mis dans la scène où il est (mettreDans). */
export const creerJoueur = (scene, o) => creerPerso(scene, { ...o, id: o?.id || `joueur-${Math.random().toString(36).slice(2, 8)}` });
